/* Compiling, Assembling, and Linking 編譯、組譯與連結
 * - expandPseudo()：把 MIPS 虛擬指令展開成真正的指令（用 $at 暫存中間結果）
 * - pass1() / pass2()：兩階段組譯，先建 symbol table，再解決 forward reference
 * - linkObjs()：合併兩個目的檔、決定各段起點、依 relocation 表修正 j / jal 與 lw / sw 的 $gp 位移
 * - lazy procedure linkage：用函式指標的間接表模擬「第一次呼叫才解析」
 * - 下方每個 @asm 區塊是頁面上的 MIPS 組語片段（無法用 gcc 驗證，linkObjs() 用它們的機器碼做測試）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined translating-programs.c
 */
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <stdlib.h>

/* ---------------------------------------------------------------------
 * @asm obj-a
# main.o（A）：位址都從 0 開始，還不知道會被放在哪裡
main:  lw   $a0, 0($gp)       # 0x00  $a0 = X（X 在 A 的 data）
       jal  0                 # 0x04  呼叫 sum（在 B，位址未知）
       beq  $v0, $zero, 1     # 0x08  結果是 0 就跳過下一條（PC-relative）
       sw   $v0, 0($gp)       # 0x0C  total = $v0（total 在 B）
       j    0                 # 0x10  跳到 exit（在 B）
 * @end
 *
 * @asm obj-b
# sum.o（B）
sum:   lw   $t0, 0($gp)       # 0x00  $t0 = total
       add  $v0, $t0, $a0     # 0x04  回傳 total + n
       jr   $ra               # 0x08
exit:  addi $v0, $zero, 10    # 0x0C  系統呼叫 10：結束程式
       syscall                # 0x10
 * @end
 *
 * @asm linked
# a.out：text 從 0x00400000、data 從 0x10000000，$gp = 0x10008000
0x00400000  lw   $a0, -32768($gp)   # X     = 0x10000000 - 0x10008000
0x00400004  jal  0x00400014         # sum   = 0x00400000 + 0x14
0x00400008  beq  $v0, $zero, 1      # PC-relative：不用改
0x0040000C  sw   $v0, -32764($gp)   # total = 0x10000004 - 0x10008000
0x00400010  j    0x00400020         # exit  = 0x00400014 + 0x0C
0x00400014  lw   $t0, -32764($gp)   # total
0x00400018  add  $v0, $t0, $a0
0x0040001C  jr   $ra
0x00400020  addi $v0, $zero, 10
0x00400024  syscall
 * @end
 *
 * @asm two-pass
       add  $t0, $zero, $zero  # 0x00
loop:  beq  $t0, $a1, done     # 0x04  done 還沒出現：forward reference
       addi $t0, $t0, 1        # 0x08
       j    loop               # 0x0C
done:  jr   $ra                # 0x10
 * @end
 *
 * @asm far-branch
       beq  $s0, $s1, Far      # Far 超出 ±2^15 條指令
# 組譯器改寫成：
       bne  $s0, $s1, Next     # 條件反過來，只跳過下一條
       j    Far                # 由 j 負責遠跳
Next:
 * @end
 * --------------------------------------------------------------------- */

/* ===================== 虛擬指令展開 ===================== */
/* 回傳展開後的真正指令數；out 每格放一條指令文字 */
int expandPseudo(const char *op, const char *a, const char *b, const char *c, char out[][40]) {
  int n = 0;
  if (strcmp(op, "move") == 0) {                       /* move a, b */
    sprintf(out[n++], "add  %s, $zero, %s", a, b);
  } else if (strcmp(op, "li") == 0) {                  /* li a, 常數 */
    long v = strtol(b, NULL, 0);
    uint32_t u = (uint32_t)v, hi = u >> 16, lo = u & 0xFFFF;
    if (v >= -32768 && v <= 32767)                     /* 16 位元有號數：一條 addi */
      sprintf(out[n++], "addi %s, $zero, %ld", a, v);
    else if (hi == 0)                                  /* 0x8000～0xFFFF：ori 是零延伸 */
      sprintf(out[n++], "ori  %s, $zero, 0x%04X", a, (unsigned)lo);
    else {                                             /* 需要 32 位元：lui + ori */
      sprintf(out[n++], "lui  %s, 0x%04X", a, (unsigned)hi);
      if (lo) sprintf(out[n++], "ori  %s, %s, 0x%04X", a, a, (unsigned)lo);
    }
  } else if (strcmp(op, "la") == 0) {                  /* la a, label：位址要等連結才知道 */
    sprintf(out[n++], "lui  $at, %%hi(%s)", b);
    sprintf(out[n++], "ori  %s, $at, %%lo(%s)", a, b);
  } else if (strcmp(op, "blt") == 0 || strcmp(op, "bge") == 0) {
    sprintf(out[n++], "slt  $at, %s, %s", a, b);       /* $at = (a < b) */
    sprintf(out[n++], "%s  $at, $zero, %s", op[1] == 'l' ? "bne" : "beq", c);
  } else if (strcmp(op, "bgt") == 0 || strcmp(op, "ble") == 0) {
    sprintf(out[n++], "slt  $at, %s, %s", b, a);       /* $at = (b < a) */
    sprintf(out[n++], "%s  $at, $zero, %s", op[1] == 'g' ? "bne" : "beq", c);
  }
  return n;                                            /* 0：不是虛擬指令 */
}

/* ===================== 兩階段組譯 ===================== */
typedef struct { const char *label, *op, *target; } Line;
typedef struct { const char *name; uint32_t addr; } Entry;

int pass1(const Line *prog, int n, Entry *tab) {       /* 第一階段：只記 label 的位址 */
  int k = 0;
  for (int i = 0; i < n; i++)
    if (prog[i].label) {
      tab[k].name = prog[i].label;
      tab[k++].addr = 4u * (uint32_t)i;                /* 每條指令 4 bytes */
    }
  return k;
}

int lookup(const Entry *tab, int k, const char *name) {
  for (int i = 0; i < k; i++)
    if (strcmp(tab[i].name, name) == 0) return (int)tab[i].addr;
  return -1;                                           /* 不在本檔：外部符號，留給 linker */
}

int pass2Offset(const Entry *tab, int k, int pc, const char *target) {
  int addr = lookup(tab, k, target);                   /* 第二階段：label 都知道了 */
  return (addr - (pc + 4)) / 4;                        /* beq / bne 的 16 位 offset */
}

/* ===================== 指令編碼 ===================== */
enum { REG_ZERO = 0, REG_V0 = 2, REG_A0 = 4, REG_T0 = 8, REG_GP = 28, REG_RA = 31 };
uint32_t encR(int rs, int rt, int rd, int funct) {
  return (uint32_t)rs << 21 | (uint32_t)rt << 16 | (uint32_t)rd << 11 | (uint32_t)funct;
}
uint32_t encI(int op, int rs, int rt, int imm) {
  return (uint32_t)op << 26 | (uint32_t)rs << 21 | (uint32_t)rt << 16 | ((uint32_t)imm & 0xFFFF);
}
uint32_t encJ(int op, uint32_t target) { return (uint32_t)op << 26 | ((target >> 2) & 0x03FFFFFF); }

/* ===================== 目的檔與連結 ===================== */
enum { SEG_TEXT, SEG_DATA, SEG_UNDEF };
enum { R_JUMP, R_GP16 };                               /* j/jal 的 26 位、lw/sw 的 $gp 位移 */
typedef struct { const char *name; int seg; uint32_t off; } Symbol;
typedef struct { uint32_t off; int kind; const char *sym; } Reloc;
typedef struct {
  const char *name;
  uint32_t textSize, dataSize;                         /* object file header */
  uint32_t text[8], data[4];                           /* text segment、data segment */
  Symbol sym[8]; int nsym;                             /* symbol table（含未定義的外部符號） */
  Reloc rel[8]; int nrel;                              /* relocation information */
  uint32_t textBase, dataBase;                         /* 由 linker 決定 */
} Obj;

#define UNDEF 0xFFFFFFFFu
uint32_t symAddr(Obj *objs[], int n, const char *name) {
  for (int i = 0; i < n; i++)
    for (int k = 0; k < objs[i]->nsym; k++) {
      Symbol *s = &objs[i]->sym[k];
      if (s->seg != SEG_UNDEF && strcmp(s->name, name) == 0)
        return (s->seg == SEG_TEXT ? objs[i]->textBase : objs[i]->dataBase) + s->off;
    }
  return UNDEF;                                        /* 每個檔都沒定義 */
}

int linkObjs(Obj *objs[], int n, uint32_t textStart, uint32_t dataStart,
         uint32_t text[], uint32_t data[], uint32_t *gp) {
  uint32_t t = textStart, d = dataStart;
  for (int i = 0; i < n; i++) {                        /* 1. 依序決定各檔各段的起點 */
    objs[i]->textBase = t; t += objs[i]->textSize;
    objs[i]->dataBase = d; d += objs[i]->dataSize;
  }
  *gp = dataStart + 0x8000;                            /* $gp 指在 data 起點往上 32 KB */
  for (int i = 0; i < n; i++) {                        /* 2. 合併：各段照順序接起來 */
    Obj *o = objs[i];
    memcpy(&text[(o->textBase - textStart) / 4], o->text, o->textSize);
    memcpy(&data[(o->dataBase - dataStart) / 4], o->data, o->dataSize);
  }
  for (int i = 0; i < n; i++) {                        /* 3. 重定位：只改 relocation 表列出的指令 */
    Obj *o = objs[i];
    for (int k = 0; k < o->nrel; k++) {
      Reloc *r = &o->rel[k];
      uint32_t addr = symAddr(objs, n, r->sym);        /* 查所有檔案的 symbol table */
      if (addr == UNDEF) return -1;                    /* undefined reference：連結失敗 */
      uint32_t pc = o->textBase + r->off;              /* 這條指令最後的位址 */
      uint32_t *ins = &text[(pc - textStart) / 4];
      if (r->kind == R_JUMP) {                         /* j / jal：填 26 位 word address */
        if ((addr ^ (pc + 4)) & 0xF0000000) return -2; /* 不在同一個 256 MB 區塊 */
        *ins = (*ins & 0xFC000000) | ((addr >> 2) & 0x03FFFFFF);
      } else {                                         /* lw / sw：填相對 $gp 的位移 */
        int32_t off = (int32_t)(addr - *gp);
        if (off < -32768 || off > 32767) return -3;    /* 16 位元放不下 */
        *ins = (*ins & 0xFFFF0000) | ((uint32_t)off & 0xFFFF);
      }
    }
  }
  return (int)((t - textStart) / 4);                   /* 執行檔的指令數 */
}

/* ===================== Lazy procedure linkage ===================== */
int resolverCalls = 0;
int libSum(int x) { return x + 10; }                   /* 共享函式庫裡真正的程式 */
int resolveSum(int x);
int (*stubTable[1])(int) = { resolveSum };             /* 間接表：一開始指向 resolver */
int resolveSum(int x) {
  resolverCalls++;                                     /* 找到 libSum 的位址（只做一次） */
  stubTable[0] = libSum;                               /* 回填間接表 */
  return libSum(x);
}

/* ===================== 測試 ===================== */
static int fails = 0;
static void check(int ok, const char *what) {
  printf("%s %s\n", ok ? "[ok]  " : "[FAIL]", what);
  if (!ok) fails++;
}

static Obj makeA(void) {
  Obj a = { .name = "main.o", .textSize = 0x14, .dataSize = 0x4 };
  a.text[0] = encI(35, REG_GP, REG_A0, 0);             /* lw  $a0, 0($gp)    X */
  a.text[1] = encJ(3, 0);                              /* jal 0              sum */
  a.text[2] = encI(4, REG_V0, REG_ZERO, 1);            /* beq $v0, $zero, 1 */
  a.text[3] = encI(43, REG_GP, REG_V0, 0);             /* sw  $v0, 0($gp)    total */
  a.text[4] = encJ(2, 0);                              /* j   0              exit */
  a.data[0] = 5;                                       /* X = 5 */
  Symbol s[] = { {"main", SEG_TEXT, 0}, {"X", SEG_DATA, 0},
                 {"sum", SEG_UNDEF, 0}, {"total", SEG_UNDEF, 0}, {"exit", SEG_UNDEF, 0} };
  Reloc r[] = { {0x00, R_GP16, "X"}, {0x04, R_JUMP, "sum"}, {0x0C, R_GP16, "total"}, {0x10, R_JUMP, "exit"} };
  memcpy(a.sym, s, sizeof s); a.nsym = 5;
  memcpy(a.rel, r, sizeof r); a.nrel = 4;
  return a;
}

static Obj makeB(void) {
  Obj b = { .name = "sum.o", .textSize = 0x14, .dataSize = 0x4 };
  b.text[0] = encI(35, REG_GP, REG_T0, 0);             /* lw   $t0, 0($gp)   total */
  b.text[1] = encR(REG_T0, REG_A0, REG_V0, 32);        /* add  $v0, $t0, $a0 */
  b.text[2] = encR(REG_RA, 0, 0, 8);                   /* jr   $ra */
  b.text[3] = encI(8, REG_ZERO, REG_V0, 10);           /* addi $v0, $zero, 10 */
  b.text[4] = 12;                                      /* syscall */
  b.data[0] = 10;                                      /* total = 10 */
  Symbol s[] = { {"sum", SEG_TEXT, 0}, {"exit", SEG_TEXT, 0x0C}, {"total", SEG_DATA, 0} };
  Reloc r[] = { {0x00, R_GP16, "total"} };
  memcpy(b.sym, s, sizeof s); b.nsym = 3;
  memcpy(b.rel, r, sizeof r); b.nrel = 1;
  return b;
}

static void dump(const char *title, uint32_t base, const uint32_t *text, int n) {
  printf("%s\n", title);
  for (int i = 0; i < n; i++) printf("  0x%08X  %08X\n", (unsigned)(base + 4u * (unsigned)i), (unsigned)text[i]);
}

int main(void) {
  /* ---- 虛擬指令 ---- */
  char out[4][40];
  int n = expandPseudo("move", "$t0", "$s1", NULL, out);
  check(n == 1 && strcmp(out[0], "add  $t0, $zero, $s1") == 0, "move -> add");
  n = expandPseudo("li", "$t0", "0x12345678", NULL, out);
  check(n == 2 && strcmp(out[0], "lui  $t0, 0x1234") == 0 && strcmp(out[1], "ori  $t0, $t0, 0x5678") == 0, "li 32-bit -> lui+ori");
  n = expandPseudo("li", "$t0", "-5", NULL, out);
  check(n == 1 && strcmp(out[0], "addi $t0, $zero, -5") == 0, "li small -> addi");
  n = expandPseudo("li", "$t0", "0xABCD", NULL, out);
  check(n == 1 && strcmp(out[0], "ori  $t0, $zero, 0xABCD") == 0, "li 0xABCD -> ori");
  n = expandPseudo("li", "$t0", "0x00050000", NULL, out);
  check(n == 1 && strcmp(out[0], "lui  $t0, 0x0005") == 0, "li 0x50000 -> lui only");
  n = expandPseudo("blt", "$s0", "$s1", "L", out);
  check(n == 2 && strcmp(out[0], "slt  $at, $s0, $s1") == 0 && strcmp(out[1], "bne  $at, $zero, L") == 0, "blt");
  n = expandPseudo("bge", "$s0", "$s1", "L", out);
  check(n == 2 && strcmp(out[1], "beq  $at, $zero, L") == 0, "bge");
  n = expandPseudo("bgt", "$s0", "$s1", "L", out);
  check(n == 2 && strcmp(out[0], "slt  $at, $s1, $s0") == 0 && strcmp(out[1], "bne  $at, $zero, L") == 0, "bgt");
  n = expandPseudo("ble", "$s0", "$s1", "L", out);
  check(n == 2 && strcmp(out[0], "slt  $at, $s1, $s0") == 0 && strcmp(out[1], "beq  $at, $zero, L") == 0, "ble");
  n = expandPseudo("la", "$a0", "X", NULL, out);
  check(n == 2 && strcmp(out[0], "lui  $at, %hi(X)") == 0, "la");
  check(expandPseudo("add", "$t0", "$t1", "$t2", out) == 0, "add is not pseudo");

  /* ---- 兩階段組譯 ---- */
  Line prog[] = { {NULL, "add", NULL}, {"loop", "beq", "done"}, {NULL, "addi", NULL},
                  {NULL, "j", "loop"}, {"done", "jr", NULL} };
  Entry tab[8];
  int k = pass1(prog, 5, tab);
  check(k == 2 && lookup(tab, k, "loop") == 0x04 && lookup(tab, k, "done") == 0x10, "pass1 symbol table");
  check(pass2Offset(tab, k, 0x04, "done") == 2, "beq done offset = 2");
  check(lookup(tab, k, "printf") == -1, "external symbol not in table");

  /* ---- 連結：A -> B ---- */
  Obj a = makeA(), b = makeB();
  Obj *objs[] = { &a, &b };
  uint32_t text[16] = {0}, data[8] = {0}, gp;
  n = linkObjs(objs, 2, 0x00400000, 0x10000000, text, data, &gp);
  dump("a.out (A -> B)", 0x00400000, text, n);
  check(n == 10 && gp == 0x10008000, "10 instructions, gp = 0x10008000");
  check(text[0] == encI(35, REG_GP, REG_A0, -32768), "lw X -> -32768($gp)");
  check(text[1] == encJ(3, 0x00400014) && text[1] == 0x0C100005, "jal sum -> 0x0C100005");
  check(text[2] == encI(4, REG_V0, REG_ZERO, 1), "beq unchanged");
  check(text[3] == encI(43, REG_GP, REG_V0, -32764), "sw total -> -32764($gp)");
  check(text[4] == encJ(2, 0x00400020) && text[4] == 0x08100008, "j exit -> 0x08100008");
  check(text[5] == encI(35, REG_GP, REG_T0, -32764), "B: lw total -> -32764($gp)");
  check(data[0] == 5 && data[1] == 10, "data: X then total");
  printf("  text[0]=%08X text[3]=%08X text[5]=%08X\n", (unsigned)text[0], (unsigned)text[3], (unsigned)text[5]);

  /* ---- 連結：B -> A（順序不同，位址跟著變） ---- */
  Obj a2 = makeA(), b2 = makeB();
  Obj *objs2[] = { &b2, &a2 };
  uint32_t text2[16] = {0}, data2[8] = {0}, gp2;
  n = linkObjs(objs2, 2, 0x00400000, 0x10000000, text2, data2, &gp2);
  dump("a.out (B -> A)", 0x00400000, text2, n);
  check(a2.textBase == 0x00400014 && b2.dataBase == 0x10000000, "B first: A text at 0x00400014");
  check(text2[6] == encJ(3, 0x00400000), "A's jal sum -> 0x00400000");
  check(text2[9] == encJ(2, 0x0040000C), "A's j exit -> 0x0040000C");
  check(text2[5] == encI(35, REG_GP, REG_A0, -32764), "A's lw X -> -32764($gp)");

  /* ---- 少了 B：undefined reference ---- */
  Obj a3 = makeA();
  Obj *only[] = { &a3 };
  check(linkObjs(only, 1, 0x00400000, 0x10000000, text, data, &gp) == -1, "missing sum -> undefined reference");

  /* ---- lazy linkage ---- */
  int s = 0;
  for (int i = 0; i < 5; i++) s += stubTable[0](i);   /* 呼叫 5 次 */
  check(s == 60 && resolverCalls == 1, "lazy: resolver runs once for 5 calls");

  printf(fails ? "\n%d FAILED\n" : "\nall passed\n", fails);
  return fails != 0;
}
