/* ISA Design：同一個運算式在四種運算元架構下的指令序列、指令數、記憶體存取次數與程式大小
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined isa-design.c */
#include <stdio.h>
#include <stdarg.h>
#include <string.h>
#include <ctype.h>

/* 編碼假設：opcode 8 bits、記憶體位址 16 bits、暫存器編號 4 bits（16 個暫存器）、資料 32 bits */
#define OPC  8
#define ADDR 16
#define REG  4

typedef struct Node {
  char op;                 /* '+'、'-'、'*'；0 表示這是變數 */
  char var;                /* 變數名稱（A～Z） */
  struct Node *l, *r;
} Node;

typedef struct {
  char text[16][24];       /* 產生的指令 */
  int n;                   /* 指令數 */
  int mem;                 /* 資料記憶體存取次數（不含取指令） */
  int bits;                /* 程式大小（bits） */
  int temps;               /* 累加器架構用到的暫存位置 T1、T2… */
} Prog;

static const char *opName(char op) {
  return op == '+' ? "ADD" : op == '-' ? "SUB" : "MUL";
}

/* 加一道指令：mem 是這道指令讀寫資料記憶體的次數，bits 是它的長度 */
static void emit(Prog *p, int mem, int bits, const char *fmt, ...) {
  va_list ap;
  va_start(ap, fmt);
  vsnprintf(p->text[p->n++], sizeof p->text[0], fmt, ap);
  va_end(ap);
  p->mem += mem;
  p->bits += bits;
}

/* ---------- 運算式剖析：dest = expr，expr 只有 + - * ( ) 和單一大寫字母 ---------- */
static Node pool[16];
static int used;
static const char *s;

static Node *leaf(char v) { Node *n = &pool[used++]; n->op = 0; n->var = v; n->l = n->r = NULL; return n; }
static Node *bin(char op, Node *l, Node *r) { Node *n = &pool[used++]; n->op = op; n->var = 0; n->l = l; n->r = r; return n; }
static Node *expr(void);
static Node *factor(void) {
  if (*s == '(') { s++; Node *n = expr(); s++; return n; }
  return leaf(*s++);
}
static Node *term(void) {
  Node *n = factor();
  while (*s == '*') { s++; n = bin('*', n, factor()); }
  return n;
}
static Node *expr(void) {
  Node *n = term();
  while (*s == '+' || *s == '-') { char op = *s++; n = bin(op, n, term()); }
  return n;
}

/* ---------- 1. Stack（0-address）：運算元都在堆疊頂端 ---------- */
void genStack(Prog *p, const Node *n) {
  if (!n->op) {                                     /* 變數：從記憶體推上堆疊 */
    emit(p, 1, OPC + ADDR, "PUSH %c", n->var);
    return;
  }
  genStack(p, n->l);                                /* 後序：先左運算元 */
  genStack(p, n->r);                                /* 再右運算元 */
  emit(p, 0, OPC, "%s", opName(n->op));             /* 彈出兩個、算完推回：不碰記憶體 */
}

/* ---------- 2. Accumulator（1-address）：一個運算元固定是 ACC ---------- */
void genAcc(Prog *p, const Node *n) {
  if (!n->op) {                                     /* 變數：載入 ACC */
    emit(p, 1, OPC + ADDR, "LOAD %c", n->var);
    return;
  }
  if (!n->r->op) {                                  /* 右邊是變數：ACC op M[右] */
    genAcc(p, n->l);
    emit(p, 1, OPC + ADDR, "%s %c", opName(n->op), n->r->var);
  } else if (!n->l->op && n->op != '-') {           /* 左邊是變數且可交換：先算右邊 */
    genAcc(p, n->r);
    emit(p, 1, OPC + ADDR, "%s %c", opName(n->op), n->l->var);
  } else {                                          /* 兩邊都是運算式：ACC 只有一個 */
    int t = ++p->temps;
    genAcc(p, n->r);
    emit(p, 1, OPC + ADDR, "STORE T%d", t);         /* 右邊的結果先存到記憶體 */
    genAcc(p, n->l);
    emit(p, 1, OPC + ADDR, "%s T%d", opName(n->op), t);
  }
}

/* ---------- 3. Register-memory（2-address）：ALU 指令可以有一個記憶體運算元 ---------- */
void genRegMem(Prog *p, const Node *n, int k) {     /* 結果放在 Rk */
  if (!n->op) {
    emit(p, 1, OPC + REG + ADDR, "LOAD R%d, %c", k, n->var);  /* 變數：載入 Rk */
    return;
  }
  if (!n->r->op) {                                  /* 右邊是變數：Rk ← Rk op M[右] */
    genRegMem(p, n->l, k);
    emit(p, 1, OPC + REG + ADDR, "%s R%d, %c", opName(n->op), k, n->r->var);
  } else if (!n->l->op && n->op != '-') {           /* 左邊是變數且可交換 */
    genRegMem(p, n->r, k);
    emit(p, 1, OPC + REG + ADDR, "%s R%d, %c", opName(n->op), k, n->l->var);
  } else {                                          /* 兩邊都是運算式：多用一個暫存器 */
    genRegMem(p, n->l, k);
    genRegMem(p, n->r, k + 1);
    emit(p, 0, OPC + 2 * REG, "%s R%d, R%d", opName(n->op), k, k + 1);
  }
}

/* ---------- 4. Load-store（3-address）：只有 LOAD / STORE 碰記憶體 ---------- */
void genLoadStore(Prog *p, const Node *n, int k) {  /* 結果放在 Rk */
  if (!n->op) {
    emit(p, 1, OPC + REG + ADDR, "LOAD R%d, %c", k, n->var);  /* 只有 LOAD 能讀記憶體 */
    return;
  }
  genLoadStore(p, n->l, k);
  genLoadStore(p, n->r, k + 1);
  emit(p, 0, OPC + 3 * REG, "%s R%d, R%d, R%d", opName(n->op), k, k, k + 1);
}

/* 四種架構各自產生「dest = expr」 */
void compileAll(char dest, const Node *root, Prog prog[4]) {
  memset(prog, 0, 4 * sizeof(Prog));
  genStack(&prog[0], root);
  emit(&prog[0], 1, OPC + ADDR, "POP %c", dest);
  genAcc(&prog[1], root);
  emit(&prog[1], 1, OPC + ADDR, "STORE %c", dest);
  genRegMem(&prog[2], root, 1);
  emit(&prog[2], 1, OPC + REG + ADDR, "STORE R1, %c", dest);
  genLoadStore(&prog[3], root, 1);
  emit(&prog[3], 1, OPC + REG + ADDR, "STORE R1, %c", dest);
}

/* ---------- 驗證用：執行產生的程式，確認四種架構算出同一個值 ---------- */
static int memv[128];                               /* 記憶體：以變數名稱當位址 */
static int apply(const char *op, int a, int b) {
  return !strcmp(op, "ADD") ? a + b : !strcmp(op, "SUB") ? a - b : a * b;
}
static int addrOf(const char *t) { return t[0] == 'T' ? 'a' + (t[1] - '0') : t[0]; }

static void run(const Prog *p, int arch) {
  int st[16], sp = 0, acc = 0, R[16] = { 0 };
  for (int i = 0; i < p->n; i++) {
    char op[8] = "", a[8] = "", b[8] = "", c[8] = "";
    sscanf(p->text[i], "%7s %7[^,], %7[^,], %7s", op, a, b, c);
    if (arch == 0) {
      if (!strcmp(op, "PUSH")) st[sp++] = memv[addrOf(a)];
      else if (!strcmp(op, "POP")) memv[addrOf(a)] = st[--sp];
      else { int y = st[--sp], x = st[--sp]; st[sp++] = apply(op, x, y); }
    } else if (arch == 1) {
      if (!strcmp(op, "LOAD")) acc = memv[addrOf(a)];
      else if (!strcmp(op, "STORE")) memv[addrOf(a)] = acc;
      else acc = apply(op, acc, memv[addrOf(a)]);
    } else {
      int k = a[0] == 'R' ? a[1] - '0' : 0;
      if (!strcmp(op, "LOAD")) R[k] = memv[addrOf(b)];
      else if (!strcmp(op, "STORE")) memv[addrOf(b)] = R[k];
      else if (c[0]) R[k] = apply(op, R[b[1] - '0'], R[c[1] - '0']);
      else R[k] = apply(op, R[k], b[0] == 'R' ? R[b[1] - '0'] : memv[addrOf(b)]);
    }
  }
}

/* ---------- Endianness：看這台機器怎麼把一個 word 放進記憶體 ---------- */
int isLittleEndian(void) {
  unsigned int x = 1;
  return *(unsigned char *)&x == 1;                 /* 最低位址的 byte 是不是最低位的 0x01 */
}

void printBytes(unsigned int x) {
  unsigned char *b = (unsigned char *)&x;
  for (size_t i = 0; i < sizeof x; i++)
    printf("addr+%zu: %02X\n", i, b[i]);           /* 依位址由低到高印出每個 byte */
}

int main(void) {
  const char *tests[] = { "C=A+B", "D=(A+B)*C", "X=(A+B)*(C+D)", "X=A-(B-(C-D))", "X=A*B+C*D",
                          "X=A-B*C", "X=(A-B)*(C-D)", "A=A+B", "X=(A+B)*(C-D)" };
  const char *names[] = { "Stack", "Accumulator", "Register-memory", "Load-store" };
  for (size_t t = 0; t < sizeof tests / sizeof tests[0]; t++) {
    Prog prog[4];
    used = 0;
    s = tests[t] + 2;
    Node *root = expr();
    compileAll(tests[t][0], root, prog);
    printf("== %s ==\n", tests[t]);
    int want = 0;
    for (int a = 0; a < 4; a++) {
      memset(memv, 0, sizeof memv);
      memv['A'] = 2; memv['B'] = 3; memv['C'] = 4; memv['D'] = 5;
      run(&prog[a], a);
      if (a == 0) want = memv[(int)tests[t][0]];
      printf("%-16s IC=%d  data=%d  code=%3d bits  traffic=%3d bits  result=%d%s\n", names[a], prog[a].n,
             prog[a].mem, prog[a].bits, prog[a].bits + 32 * prog[a].mem, memv[(int)tests[t][0]],
             memv[(int)tests[t][0]] == want ? "" : "  MISMATCH");
      for (int i = 0; i < prog[a].n; i++) printf("    %s\n", prog[a].text[i]);
    }
  }
  printf("little endian: %d\n", isLittleEndian());
  printBytes(0x12345678u);
  return 0;
}
