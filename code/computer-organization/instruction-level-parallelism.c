/* Instruction-Level Parallelism（指令層級平行）
 * 1. 相依分類：RAW（true）、WAR / WAW（name）
 * 2. MIPS 雙發射靜態排程：一個 ALU/branch 槽 + 一個 load/store 槽
 * 3. loop unrolling + register renaming
 * 4. 動態排程：Tomasulo + reorder buffer（簡化版）逐 cycle 模擬
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined instruction-level-parallelism.c
 */
#include <stdio.h>
#include <string.h>

#define MAXN 32
#define NONE (-1)

typedef enum { ALU, LOAD, STORE, BRANCH } Kind;

typedef struct {
  char op[8];
  Kind kind;
  int dst;        /* 寫入的暫存器，NONE 表示不寫 */
  int src[2];     /* 讀的暫存器；lw/sw 的 base 放 src[0]，sw 要存的資料放 src[1] */
  int imm;        /* lw/sw 的位移、addi 的立即值 */
  int lat;        /* 動態排程用：執行要幾個 cycle */
} Inst;

static const char *NAME[32] = {
  "zero", "at", "v0", "v1", "a0", "a1", "a2", "a3", "t0", "t1", "t2", "t3", "t4", "t5", "t6", "t7",
  "s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "t8", "t9", "k0", "k1", "gp", "sp", "fp", "ra"};

enum { T0 = 8, T1, T2, T3, T4, T5, T6, T7, S0 = 16, S1, S2, S3, S4, S5, T9 = 25 };

static Inst R(const char *op, int d, int a, int b) {
  Inst x = {"", ALU, d, {a, b}, 0, 1};
  strcpy(x.op, op);
  if (strcmp(op, "mul") == 0) x.lat = 3;
  return x;
}
static Inst I(const char *op, int d, int a, int imm) {
  Inst x = {"", ALU, d, {a, NONE}, imm, 1};
  strcpy(x.op, op);
  return x;
}
static Inst LW(int d, int off, int base) { Inst x = {"lw", LOAD, d, {base, NONE}, off, 2}; return x; }
static Inst SW(int v, int off, int base) { Inst x = {"sw", STORE, NONE, {base, v}, off, 1}; return x; }
static Inst BNE(int a, int b) { Inst x = {"bne", BRANCH, NONE, {a, b}, 0, 1}; return x; }

static void show(const Inst *x, char *buf) {
  if (x->kind == LOAD) sprintf(buf, "lw $%s,%d($%s)", NAME[x->dst], x->imm, NAME[x->src[0]]);
  else if (x->kind == STORE) sprintf(buf, "sw $%s,%d($%s)", NAME[x->src[1]], x->imm, NAME[x->src[0]]);
  else if (x->kind == BRANCH) sprintf(buf, "bne $%s,$%s,Loop", NAME[x->src[0]], NAME[x->src[1]]);
  else if (x->src[1] == NONE) sprintf(buf, "%s $%s,$%s,%d", x->op, NAME[x->dst], NAME[x->src[0]], x->imm);
  else sprintf(buf, "%s $%s,$%s,$%s", x->op, NAME[x->dst], NAME[x->src[0]], NAME[x->src[1]]);
}

static int reads(const Inst *x, int r) { return r > 0 && (x->src[0] == r || x->src[1] == r); }

/* ---------- 1. 相依分類 ---------- */
/* i 在前、j 在後：回傳 bit0 = RAW、bit1 = WAR、bit2 = WAW */
int depKind(const Inst *in, int i, int j) {
  int k = 0;
  const Inst *a = &in[i], *b = &in[j];
  if (a->dst > 0 && reads(b, a->dst)) {
    int newest = 1;                              /* 中間沒有人又寫過同一個暫存器 */
    for (int m = i + 1; m < j; m++) if (in[m].dst == a->dst) newest = 0;
    if (newest) k |= 1;                          /* RAW：true dependence */
  }
  if (b->dst > 0 && reads(a, b->dst)) k |= 2;    /* WAR：anti-dependence */
  if (a->dst > 0 && a->dst == b->dst) k |= 4;    /* WAW：output dependence */
  return k;
}

/* ---------- 2. 雙發射靜態排程 ---------- */
int ptrUpdate(const Inst *in, int n) {           /* 找出 addi $b,$b,imm（每圈移動指標），沒有回傳 NONE */
  int p = NONE, cnt = 0;
  for (int i = 0; i < n; i++)
    if (in[i].kind == ALU && in[i].src[1] == NONE && in[i].dst > 0 && in[i].dst == in[i].src[0]) { p = i; cnt++; }
  return cnt == 1 ? p : NONE;
}

/* i 在前、j 在後：j 至少要比 i 晚幾個 cycle；NONE 表示沒有限制 */
int edge(const Inst *in, int n, int i, int j) {
  const Inst *a = &in[i], *b = &in[j];
  int p = ptrUpdate(in, n), w = NONE;
  if (b->kind == BRANCH) w = 0;                                /* 分支一定放在最後一個 packet */
  if (p != NONE && (i == p || j == p)) {                       /* 指標更新和 lw/sw 的 base：改位移就好 */
    const Inst *m = (i == p) ? b : a;
    if ((m->kind == LOAD || m->kind == STORE) && m->src[0] == in[p].dst
        && m->src[1] != in[p].dst && m->dst != in[p].dst) return w;
  }
  int k = depKind(in, i, j);
  if (k & 1) w = a->kind == LOAD ? 2 : 1;                      /* RAW：ALU 結果隔 1、lw 結果隔 2 */
  else if (k & 4) w = w > 1 ? w : 1;                           /* WAW：要晚一個 cycle 寫 */
  else if ((k & 2) && w < 0) w = 0;                            /* WAR：同一個 packet 可以（先讀後寫） */
  int memA = a->kind == LOAD || a->kind == STORE, memB = b->kind == LOAD || b->kind == STORE;
  if (memA && memB && (a->kind == STORE || b->kind == STORE)) {
    int ea = a->imm, eb = b->imm;                              /* 同一個 base 才能比位移 */
    if (p != NONE && a->src[0] == in[p].dst) { if (i > p) ea += in[p].imm; if (j > p) eb += in[p].imm; }
    if (a->src[0] != b->src[0] || ea == eb) w = w > 1 ? w : 1; /* 可能是同一個位址：保持順序 */
  }
  return w;
}

int height[MAXN];
void computeHeight(const Inst *in, int n) {      /* 到迴圈結束的最長延遲：越大越該先排 */
  for (int i = n - 1; i >= 0; i--) {
    height[i] = 0;
    for (int j = i + 1; j < n; j++) {
      int w = edge(in, n, i, j);
      if (w != NONE && w + height[j] > height[i]) height[i] = w + height[j];
    }
  }
}

int ready(const Inst *in, int n, int j, int c, const int *cyc) {
  for (int i = 0; i < j; i++) {
    int w = edge(in, n, i, j);
    if (w == NONE) continue;
    if (cyc[i] == 0 || cyc[i] + w > c) return 0;   /* 前面有相依的指令還沒排，或延遲還沒過 */
  }
  return 1;
}

int pickSlot(const Inst *in, int n, int c, const int *cyc, int isMem) {
  int best = NONE;
  for (int j = 0; j < n; j++) {
    int mem = in[j].kind == LOAD || in[j].kind == STORE;
    if (cyc[j] || mem != isMem || !ready(in, n, j, c, cyc)) continue;
    if (best == NONE || height[j] > height[best]) best = j;      /* 同高度取原本順序較前的 */
  }
  return best;
}

int schedule(const Inst *in, int n, int slot[][2], int *cyc) {
  int done = 0, c = 0;
  computeHeight(in, n);
  memset(cyc, 0, sizeof(int) * n);
  while (done < n) {
    c++;
    int m = pickSlot(in, n, c, cyc, 1);             /* 先填 load/store 槽 */
    if (m != NONE) { cyc[m] = c; done++; }
    int a = pickSlot(in, n, c, cyc, 0);             /* 再填 ALU/branch 槽 */
    if (a != NONE) { cyc[a] = c; done++; }
    slot[c][0] = a;
    slot[c][1] = m;
  }
  return c;
}

int newOffset(const Inst *in, int n, int j, const int *cyc) {   /* 搬過指標更新後的位移 */
  int p = ptrUpdate(in, n), off = in[j].imm;
  if (p == NONE || (in[j].kind != LOAD && in[j].kind != STORE) || in[j].src[0] != in[p].dst) return off;
  int before = j < p, after = cyc[j] > cyc[p];      /* 原本看到舊值？排完後看到新值？ */
  if (before && after) off -= in[p].imm;
  if (!before && !after) off += in[p].imm;
  return off;
}

/* ---------- 3. loop unrolling + register renaming ---------- */
int unroll(const Inst *body, int n, int k, int rename, Inst *out) {
  int p = ptrUpdate(body, n), m = 0;
  int used[32] = {0}, local[32] = {0}, seen[32] = {0};
  for (int i = 0; i < n; i++) {
    for (int s = 0; s < 2; s++) if (body[i].src[s] > 0) { used[body[i].src[s]] = 1; seen[body[i].src[s]] = 1; }
    if (body[i].dst > 0) {
      if (!seen[body[i].dst] && i != p) local[body[i].dst] = 1;   /* 先寫後讀：這一圈自己的暫存值 */
      used[body[i].dst] = seen[body[i].dst] = 1;
    }
  }
  int next = T0;
  for (int t = 0; t < k; t++) {
    int map[32];
    for (int r = 0; r < 32; r++) map[r] = r;
    if (rename && t > 0)
      for (int r = 0; r < 32; r++) if (local[r]) {
        while (next <= T9 && used[next]) next++;                 /* 從 $t0 往上找沒用過的（到 $t9） */
        if (next > T9) return NONE;                              /* 暫存器不夠用 */
        map[r] = next; used[next] = 1;
      }
    for (int i = 0; i < n; i++) {
      if (i == p || body[i].kind == BRANCH) continue;
      Inst x = body[i];
      if (x.dst > 0) x.dst = map[x.dst];
      for (int s = 0; s < 2; s++) if (x.src[s] > 0) x.src[s] = map[x.src[s]];
      if (p != NONE && (x.kind == LOAD || x.kind == STORE) && x.src[0] == body[p].dst)
        x.imm += (t + (i > p)) * body[p].imm;                    /* 第 t 份要看到指標往前 t 步 */
      out[m++] = x;
    }
  }
  if (p != NONE) { out[m] = body[p]; out[m].imm = k * body[p].imm; m++; }
  for (int i = 0; i < n; i++) if (body[i].kind == BRANCH) out[m++] = body[i];
  return m;
}

/* ---------- 4. 動態排程：Tomasulo + ROB ---------- */
typedef struct { int issue, exS, exE, wb, commit; } Times;

int tomasulo(const Inst *in, int n, Times *t) {
  int busy[32];                    /* register status：哪一個 ROB 項目會寫這個暫存器 */
  int cdb[256] = {0};              /* 每個 cycle 的 CDB 是否已被佔用（只有一條） */
  for (int r = 0; r < 32; r++) busy[r] = NONE;
  int last = 0;
  for (int j = 0; j < n; j++) {
    t[j].issue = j + 1;                                   /* 依序發出，一個 cycle 一條 */
    int start = t[j].issue + 1;
    for (int s = 0; s < 2; s++) {
      int r = in[j].src[s], q = r > 0 ? busy[r] : NONE;
      if (q != NONE && t[q].wb + 1 > start) start = t[q].wb + 1;   /* 等 CDB 廣播後下一個 cycle */
    }
    t[j].exS = start;
    t[j].exE = start + in[j].lat - 1;
    if (in[j].kind == STORE) t[j].wb = NONE;              /* sw 不寫暫存器，不用 CDB */
    else {
      int w = t[j].exE + 1;
      while (cdb[w]) w++;                                 /* CDB 被較早的指令用了：等下一個 cycle */
      cdb[w] = 1;
      t[j].wb = w;
    }
    if (in[j].dst > 0) busy[in[j].dst] = j;               /* rename：之後讀這個暫存器的都等 ROB j */
    int ok = (t[j].wb == NONE ? t[j].exE : t[j].wb) + 1;
    t[j].commit = ok > last + 1 ? ok : last + 1;          /* 依序 commit，一個 cycle 一條 */
    last = t[j].commit;
  }
  return last;
}

/* ---------- 測試 ---------- */
static void printSchedule(const char *title, const Inst *in, int n) {
  int slot[64][2], cyc[MAXN];
  char a[32], b[32];
  int c = schedule(in, n, slot, cyc);
  printf("== %s：%d 條、%d cycles、IPC = %.2f\n", title, n, c, (double)n / c);
  for (int k = 1; k <= c; k++) {
    Inst x;
    strcpy(a, "nop"); strcpy(b, "nop");
    if (slot[k][0] != NONE) show(&in[slot[k][0]], a);
    if (slot[k][1] != NONE) { x = in[slot[k][1]]; x.imm = newOffset(in, n, slot[k][1], cyc); show(&x, b); }
    printf("  %2d | %-20s | %s\n", k, a, b);
  }
}

int main(void) {
  /* Loop: lw $t0,0($s1); addu $t0,$t0,$s2; sw $t0,0($s1); addi $s1,$s1,-4; bne $s1,$zero,Loop */
  Inst body[] = {LW(T0, 0, S1), R("addu", T0, T0, S2), SW(T0, 0, S1), I("addi", S1, S1, -4), BNE(S1, 0)};
  int n = 5;
  printSchedule("原本的迴圈", body, n);

  Inst u[MAXN];
  int m = unroll(body, n, 4, 1, u);
  printSchedule("展開 4 次 + renaming", u, m);
  m = unroll(body, n, 4, 0, u);
  printSchedule("展開 4 次、不 renaming", u, m);

  /* 累加：sum 是 loop-carried，不能 rename */
  Inst acc[] = {LW(T0, 0, S1), R("addu", S2, S2, T0), I("addi", S1, S1, -4), BNE(S1, 0)};
  printSchedule("累加迴圈", acc, 4);
  m = unroll(acc, 4, 2, 1, u);
  printSchedule("累加迴圈展開 2 次", u, m);

  /* 相依分類 */
  Inst d[] = {R("add", T1, T2, T3), R("sub", T2, T1, T4), R("or", T1, T5, T6)};
  printf("== 相依：I1->I2 = %d、I1->I3 = %d、I2->I3 = %d（1 RAW、2 WAR、4 WAW）\n",
         depKind(d, 0, 1), depKind(d, 0, 2), depKind(d, 1, 2));

  /* 動態排程 */
  Inst o[] = {LW(T0, 0, S0), R("mul", T1, T0, S1), R("sub", T0, S4, S5), R("mul", T2, T0, S2),
              R("add", T3, T1, T2), SW(T3, 4, S0)};
  Times t[6];
  char s[32];
  int total = tomasulo(o, 6, t);
  printf("== Tomasulo + ROB：%d cycles\n", total);
  for (int j = 0; j < 6; j++) {
    show(&o[j], s);
    printf("  %-20s issue %2d  EX %2d-%2d  WB %2d  commit %2d\n", s, t[j].issue, t[j].exS, t[j].exE, t[j].wb, t[j].commit);
  }
  return 0;
}
