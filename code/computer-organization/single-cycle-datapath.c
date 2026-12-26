/* Single-Cycle Datapath 單一週期資料路徑
 * MIPS 子集：add、sub、and、or、slt、lw、sw、beq、j
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined single-cycle-datapath.c
 */
#include <stdio.h>
#include <stdint.h>
#include <string.h>

#define X (-1)                 /* don't care：0 或 1 都不影響結果 */
#define NSIG 8                 /* 1 位元的控制訊號個數（不含 2 位元的 ALUOp） */

enum { R_TYPE = 0x00, LW = 0x23, SW = 0x2b, BEQ = 0x04, J = 0x02 };

typedef struct {
  int regDst, aluSrc, memtoReg, regWrite, memRead, memWrite, branch, jump;
  int aluOp;                   /* 2 位元：00 加、01 減、10 看 funct */
} Ctrl;

const char *SIG_NAME[NSIG] = {"RegDst", "ALUSrc", "MemtoReg", "RegWrite",
                              "MemRead", "MemWrite", "Branch", "Jump"};

/* 主控制單元：只看 opcode，是純組合邏輯 */
Ctrl mainControl(int op) {
  Ctrl c = {0, 0, 0, 0, 0, 0, 0, 0, 0};
  switch (op) {
  /*                RegDst ALUSrc MemtoReg RegWrite MemRead MemWrite Branch Jump ALUOp */
  case R_TYPE: c = (Ctrl){1, 0, 0, 1, 0, 0, 0, 0, 2}; break;
  case LW:     c = (Ctrl){0, 1, 1, 1, 1, 0, 0, 0, 0}; break;
  case SW:     c = (Ctrl){X, 1, X, 0, 0, 1, 0, 0, 0}; break;
  case BEQ:    c = (Ctrl){X, 0, X, 0, 0, 0, 1, 0, 1}; break;
  case J:      c = (Ctrl){X, X, X, 0, 0, 0, 0, 1, X}; break;
  }
  return c;
}

/* ALU control：ALUOp（來自主控制）+ funct（指令最低 6 位元）→ 4 位元 ALU 控制碼 */
int aluControl(int aluOp, int funct) {
  if (aluOp == 0) return 2;             /* 0010 add：lw / sw 算位址 */
  if (aluOp == 1) return 6;             /* 0110 sub：beq 相減看是不是 0 */
  switch (funct) {                      /* ALUOp = 10：R-type，由 funct 決定 */
  case 0x20: return 2;                  /* add → 0010 */
  case 0x22: return 6;                  /* sub → 0110 */
  case 0x24: return 0;                  /* and → 0000 */
  case 0x25: return 1;                  /* or  → 0001 */
  case 0x2a: return 7;                  /* slt → 0111 */
  }
  return -1;                            /* 不支援的 funct */
}

int32_t alu(int ctl, int32_t a, int32_t b, int *zero) {
  int32_t r = 0;
  switch (ctl) {
  case 0: r = a & b; break;
  case 1: r = a | b; break;
  case 2: r = (int32_t)((uint32_t)a + (uint32_t)b); break;
  case 6: r = (int32_t)((uint32_t)a - (uint32_t)b); break;
  case 7: r = a < b; break;
  }
  *zero = (r == 0);                     /* beq 用 Zero 判斷 rs == rt */
  return r;
}

typedef struct {
  uint32_t pc;
  int32_t reg[32];
  uint32_t imem[64];                    /* 指令記憶體（只讀） */
  int32_t dmem[64];                     /* 資料記憶體 */
} CPU;

/* 故障注入：stuckSig 號控制訊號卡在 stuckVal（-1 表示正常） */
int stuckSig = -1, stuckVal = 0;

int *field(Ctrl *c, int k) {
  int *f[NSIG] = {&c->regDst, &c->aluSrc, &c->memtoReg, &c->regWrite,
                  &c->memRead, &c->memWrite, &c->branch, &c->jump};
  return f[k];
}

#define MUX(sel, in1, in0) ((sel) == 1 ? (in1) : (in0))   /* 2 選 1 多工器；X 當成 0 */

/* 一個時脈週期做完一條指令 */
void step(CPU *m) {
  uint32_t inst = m->imem[(m->pc / 4) % 64];       /* 用 PC 讀指令記憶體 */
  uint32_t pc4 = m->pc + 4;                        /* PC + 4 加法器 */
  int op = inst >> 26, rs = (inst >> 21) & 31, rt = (inst >> 16) & 31;
  int rd = (inst >> 11) & 31, funct = inst & 63;
  int32_t imm = (int16_t)(inst & 0xffff);          /* 符號延伸 16 → 32 位元 */
  Ctrl c = mainControl(op);                        /* 主控制單元解碼 opcode */
  if (stuckSig >= 0) *field(&c, stuckSig) = stuckVal;
  int32_t a = m->reg[rs], b = m->reg[rt];          /* 讀暫存器檔（兩個讀取埠） */
  int32_t aluB = MUX(c.aluSrc, imm, b);            /* ALUSrc mux：rt 或立即值 */
  int zero;
  int32_t res = alu(aluControl(c.aluOp, funct), a, aluB, &zero);
  int32_t rdata = 0;
  if (c.memRead) rdata = m->dmem[((uint32_t)res / 4) % 64];   /* 讀資料記憶體 */
  if (c.memWrite) m->dmem[((uint32_t)res / 4) % 64] = b;      /* 寫資料記憶體 */
  int wreg = MUX(c.regDst, rd, rt);                /* RegDst mux：寫回 rd 或 rt */
  int32_t wdata = MUX(c.memtoReg, rdata, res);     /* MemtoReg mux：記憶體或 ALU */
  if (c.regWrite == 1 && wreg != 0) m->reg[wreg] = wdata;
  uint32_t btarget = pc4 + ((uint32_t)imm << 2);   /* 分支目標 = PC+4 + imm×4 */
  uint32_t jtarget = (pc4 & 0xf0000000u) | ((inst & 0x03ffffffu) << 2);
  uint32_t next = MUX(c.branch & zero, btarget, pc4);   /* PCSrc = Branch AND Zero */
  m->pc = MUX(c.jump, jtarget, next);              /* Jump mux；時脈邊緣才寫進 PC */
}

/* ---------- 時脈週期：每類指令的延遲 ---------- */
typedef struct { int im, reg, ctl, se, sh, add, mux, alu, dm, setup; } Delay;

static int mx(int a, int b) { return a > b ? a : b; }

/* 從時脈邊緣起，op 這條指令的結果寫進狀態元件前要等多久（只算它用到的路徑） */
int instDelay(const Delay *d, int op) {
  int tIns = d->im;                                /* 指令從指令記憶體讀出 */
  int tCtl = tIns + d->ctl;                        /* 控制訊號（含 ALU control）穩定 */
  int tRs = tIns + d->reg, tImm = tIns + d->se;    /* 讀暫存器與符號延伸同時進行 */
  int tB = mx(op == LW || op == SW ? tImm : tRs, tCtl) + d->mux;   /* ALUSrc mux */
  int tAlu = mx(tRs, tB) + d->alu;
  int tPc4 = d->add;                               /* PC + 4 一開始就能算 */
  int tPcNext = mx(tPc4, tCtl) + 2 * d->mux;       /* 經過 PCSrc、Jump 兩個 mux */
  switch (op) {
  case R_TYPE: return mx(mx(tAlu, tCtl) + d->mux, tPcNext) + d->setup;
  case LW:     return mx(mx(tAlu + d->dm, tCtl) + d->mux, tPcNext) + d->setup;
  case SW:     return mx(tAlu + d->dm, tPcNext + d->setup);   /* 寫記憶體在 dm 內完成 */
  case BEQ: {
    int tTarget = mx(tImm + d->sh, tPc4) + d->add;            /* 分支目標加法器 */
    return mx(mx(tAlu, tTarget), tCtl) + 2 * d->mux + d->setup;
  }
  case J:      return mx(mx(tIns + d->sh, tPc4), tCtl) + d->mux + d->setup;
  }
  return 0;
}

/* ---------- 以下為測試 ---------- */
uint32_t encR(int rs, int rt, int rd, int funct) { return (uint32_t)(rs << 21 | rt << 16 | rd << 11 | funct); }
uint32_t encI(int op, int rs, int rt, int imm) { return (uint32_t)op << 26 | (uint32_t)(rs << 21 | rt << 16) | ((uint32_t)imm & 0xffff); }
uint32_t encJ(uint32_t addr) { return (uint32_t)J << 26 | ((addr >> 2) & 0x03ffffff); }

static int fails = 0;
#define CHECK(cond) do { if (!(cond)) { printf("FAIL line %d: %s\n", __LINE__, #cond); fails++; } } while (0)

void reset(CPU *m) { memset(m, 0, sizeof *m); m->pc = 0; }

/* 跑一個小程式，檢查每條指令的結果 */
void testProgram(void) {
  CPU m; reset(&m);
  m.dmem[0] = 5; m.dmem[1] = 7;
  uint32_t prog[] = {
    encI(LW, 0, 8, 0),          /* 0  lw  $t0, 0($zero)   $t0 = 5 */
    encI(LW, 0, 9, 4),          /* 4  lw  $t1, 4($zero)   $t1 = 7 */
    encR(8, 9, 10, 0x20),       /* 8  add $t2, $t0, $t1   12 */
    encR(9, 8, 11, 0x22),       /* 12 sub $t3, $t1, $t0   2 */
    encR(8, 9, 12, 0x2a),       /* 16 slt $t4, $t0, $t1   1 */
    encR(8, 9, 13, 0x24),       /* 20 and $t5, $t0, $t1   5 & 7 = 5 */
    encR(8, 9, 14, 0x25),       /* 24 or  $t6, $t0, $t1   5 | 7 = 7 */
    encI(SW, 0, 10, 8),         /* 28 sw  $t2, 8($zero)   mem[2] = 12 */
    encI(BEQ, 12, 0, 5),        /* 32 beq $t4, $zero, +5  不跳（$t4 = 1） */
    encI(BEQ, 8, 13, 1),        /* 36 beq $t0, $t5, +1    跳到 44 */
    encR(0, 0, 15, 0x20),       /* 40 (被跳過) */
    encJ(52),                   /* 44 j 52 */
    encR(0, 0, 15, 0x20),       /* 48 (被跳過) */
    encR(10, 11, 16, 0x22),     /* 52 sub $s0, $t2, $t3   10 */
  };
  int n = sizeof prog / sizeof prog[0];
  for (int i = 0; i < n; i++) m.imem[i] = prog[i];
  for (int k = 0; k < 12; k++) step(&m);    /* 12 條實際執行的指令 */
  CHECK(m.reg[8] == 5 && m.reg[9] == 7 && m.reg[10] == 12 && m.reg[11] == 2);
  CHECK(m.reg[12] == 1 && m.reg[13] == 5 && m.reg[14] == 7 && m.dmem[2] == 12);
  CHECK(m.reg[15] == 0 && m.reg[16] == 10 && m.pc == 56);
  printf("程式執行：$t2=%d $t3=%d $t4=%d mem[2]=%d $s0=%d PC=%u\n",
         m.reg[10], m.reg[11], m.reg[12], m.dmem[2], m.reg[16], m.pc);
}

void printTables(void) {
  int ops[5] = {R_TYPE, LW, SW, BEQ, J};
  const char *nm[5] = {"R-type", "lw", "sw", "beq", "j"};
  printf("\n%-7s", "");
  for (int k = 0; k < NSIG; k++) printf("%-9s", SIG_NAME[k]);
  printf("ALUOp\n");
  for (int i = 0; i < 5; i++) {
    Ctrl c = mainControl(ops[i]);
    printf("%-7s", nm[i]);
    for (int k = 0; k < NSIG; k++) {
      int v = *field(&c, k);
      printf("%-9s", v == X ? "X" : v ? "1" : "0");
    }
    printf("%s\n", c.aluOp == X ? "XX" : c.aluOp == 2 ? "10" : c.aluOp == 1 ? "01" : "00");
  }
  int f[5] = {0x20, 0x22, 0x24, 0x25, 0x2a};
  CHECK(aluControl(0, 0x22) == 2 && aluControl(1, 0x25) == 6);
  for (int i = 0; i < 5; i++) printf("ALUOp=10 funct=0x%02x -> %d\n", f[i], aluControl(2, f[i]));
  CHECK(aluControl(2, 0x2a) == 7 && aluControl(2, 0x24) == 0 && aluControl(2, 0x00) == -1);
  int z; CHECK(alu(7, -3, 2, &z) == 1 && z == 0);
  CHECK(alu(6, 4, 4, &z) == 0 && z == 1);
}

void testDelay(void) {
  Delay d = {250, 120, 60, 30, 5, 100, 25, 180, 300, 20};
  int ops[5] = {R_TYPE, LW, SW, BEQ, J};
  const char *nm[5] = {"R-type", "lw", "sw", "beq", "j"};
  int worst = 0;
  printf("\n各類指令延遲（ps）：");
  for (int i = 0; i < 5; i++) {
    int t = instDelay(&d, ops[i]);
    worst = mx(worst, t);
    printf("%s=%d ", nm[i], t);
  }
  printf("→ 時脈週期 %d ps\n", worst);
  CHECK(instDelay(&d, LW) == 895 && instDelay(&d, R_TYPE) == 620);
  CHECK(instDelay(&d, SW) == 850 && instDelay(&d, BEQ) == 645 && instDelay(&d, J) == 355);
  Delay e = {200, 100, 0, 0, 0, 0, 0, 200, 200, 0};      /* 只給五大元件時 */
  CHECK(instDelay(&e, LW) == 700 && instDelay(&e, R_TYPE) == 500);
}

/* 對 op 這類指令跑一組資料，回傳 1 表示故障會讓結果和正常不同 */
int runCase(uint32_t inst, int32_t vs, int32_t vt, int32_t memv, int sig, int val) {
  CPU g, f;
  reset(&g);
  g.pc = 8;                              /* 指令放在位址 8，beq 可以跳 */
  g.imem[2] = inst;
  for (int i = 1; i < 32; i++) g.reg[i] = 1000 + i;   /* 每個暫存器的值都不同，避免巧合遮蔽 */
  g.reg[8] = vs; g.reg[9] = vt;          /* rs = $t0、rt = $t1 */
  for (int i = 0; i < 64; i++) g.dmem[i] = memv + i;
  f = g;
  stuckSig = -1; step(&g);
  stuckSig = sig; stuckVal = val; step(&f);
  stuckSig = -1;
  return memcmp(&g, &f, sizeof g) != 0;
}

/* 每個控制訊號卡 0 / 卡 1，哪些指令會出錯（用兩組資料：結果為 0 與不為 0） */
void testStuck(void) {
  const char *nm[5] = {"R", "lw", "sw", "beq", "j"};
  uint32_t ins[5] = {encR(8, 9, 10, 0x22), encI(LW, 8, 10, 4), encI(SW, 8, 9, 4),
                     encI(BEQ, 8, 9, 3), encJ(0x00400028)};
  printf("\nstuck-at 會出錯的指令：\n");
  int table[NSIG][2];
  for (int k = 0; k < NSIG; k++)
    for (int v = 0; v < 2; v++) {
      int mask = 0;
      for (int i = 0; i < 5; i++)
        if (runCase(ins[i], 6, 6, 100, k, v) || runCase(ins[i], 12, 5, 100, k, v) ||
            runCase(ins[i], -4, 4, 100, k, v))
          mask |= 1 << i;
      table[k][v] = mask;
      printf("%-8s=%d :", SIG_NAME[k], v);
      for (int i = 0; i < 5; i++) if (mask >> i & 1) printf(" %s", nm[i]);
      printf("\n");
    }
  CHECK(table[0][0] == 1 && table[0][1] == 2);           /* RegDst：0 害 R，1 害 lw */
  CHECK(table[1][0] == 6 && table[1][1] == 9);           /* ALUSrc：0 害 lw/sw，1 害 R/beq */
  CHECK(table[2][0] == 2 && table[2][1] == 1);           /* MemtoReg：0 害 lw，1 害 R */
  CHECK(table[3][0] == 3 && table[3][1] == 28);          /* RegWrite：1 害 sw、beq、j */
  CHECK(table[4][0] == 2 && table[4][1] == 0);           /* MemRead 卡 1 功能上不出錯 */
  CHECK(table[5][0] == 4 && table[5][1] == 27);          /* MemWrite 卡 1：除了 sw 都出錯 */
  CHECK(table[6][0] == 8 && table[6][1] == 7);           /* Branch 卡 1：結果為 0 時誤跳 */
  CHECK(table[7][0] == 16 && table[7][1] == 15);
  /* 單一資料測試可能被遮蔽：Branch 卡 1 只有 ALU 結果為 0 才會誤跳 */
  CHECK(runCase(ins[0], 12, 5, 100, 6, 1) == 0 && runCase(ins[0], 6, 6, 100, 6, 1) == 1);
}

int main(void) {
  testProgram();
  printTables();
  testDelay();
  testStuck();
  printf(fails ? "\n%d 個檢查失敗\n" : "\n全部檢查通過\n", fails);
  return fails != 0;
}
