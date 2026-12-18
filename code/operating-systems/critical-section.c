/* critical-section.c — The Critical-Section Problem 臨界區問題
 *
 * 第一部分：頁面上的各種進入／離開臨界區的寫法（兩個 process 的軟體嘗試、
 *           Peterson's solution、test_and_set、compare_and_swap、有限等待版 CAS）。
 * 第二部分：狀態空間搜尋（窮舉所有交錯），驗證每種寫法是否滿足
 *           mutual exclusion、progress、bounded waiting，並找出最短反例。
 *           也模擬 store buffer（TSO），驗證 Peterson 在現代處理器上會失效。
 *
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined critical-section.c
 */
#include <setjmp.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ================================================================
   第一部分：各種寫法（每個 process 都是一個無窮迴圈）
   ================================================================ */
#define N 3                    /* 有限等待版 CAS 的 process 數 */

bool flag[2] = {false, false}; /* flag[i]：P_i 想進入臨界區 */
int turn = 0;                  /* 輪到誰 */
bool lock = false;             /* test_and_set 用的鎖 */
int busy = 0;                  /* compare_and_swap 用的鎖：0 空、1 有人拿著 */
bool waiting[N];               /* 有限等待版：waiting[i] 表示 P_i 在排隊 */

/* 單獨執行時用來跳出無窮迴圈 */
static jmp_buf back;
static int rounds, maxRounds, inCS;

void critical_section(int i) {
  inCS++;
  if (inCS > 1) printf("  !! P%d 進入時已經有人在臨界區\n", i);
  inCS--;
}

void remainder_section(int i) {
  (void)i;
  if (++rounds == maxRounds) longjmp(back, 1);
}

/* 嘗試 1：只用 turn（strict alternation，嚴格輪流） */
void turn_only(int i) {
  int j = 1 - i;
  while (true) {
    while (turn != i)
      ;                        /* 不是我的回合就等 */
    critical_section(i);
    turn = j;                  /* 用完換對方 */
    remainder_section(i);
  }
}

/* 嘗試 2：只用 flag，先看再設 */
void flag_check_then_set(int i) {
  int j = 1 - i;
  while (true) {
    while (flag[j])
      ;                        /* 對方想進就等 */
    flag[i] = true;            /* 看完才舉手：中間可能被插隊 */
    critical_section(i);
    flag[i] = false;
    remainder_section(i);
  }
}

/* 嘗試 3：flag 先設再看 */
void flag_set_then_check(int i) {
  int j = 1 - i;
  while (true) {
    flag[i] = true;            /* 先舉手 */
    while (flag[j])
      ;                        /* 對方也舉手就等 */
    critical_section(i);
    flag[i] = false;
    remainder_section(i);
  }
}

/* 嘗試 4：turn 設成自己 */
void turn_self(int i) {
  int j = 1 - i;
  while (true) {
    turn = i;                  /* 宣告輪到自己 */
    while (turn == j)
      ;
    critical_section(i);
    turn = j;
    remainder_section(i);
  }
}

/* Peterson's solution */
void peterson(int i) {
  int j = 1 - i;
  while (true) {
    flag[i] = true;            /* 我想進去 */
    turn = j;                  /* 但先禮讓對方 */
    while (flag[j] && turn == j)
      ;                        /* 對方也想進、而且輪到對方，才等 */
    critical_section(i);
    flag[i] = false;           /* 離開：不再想進 */
    remainder_section(i);
  }
}

/* Peterson 加上 memory barrier：在會重排 store/load 的處理器上才正確 */
void peterson_fenced(int i) {
  int j = 1 - i;
  while (true) {
    flag[i] = true;
    turn = j;
    __sync_synchronize();      /* memory barrier：前面的 store 都被看見，才往下讀 */
    while (flag[j] && turn == j)
      ;
    critical_section(i);
    __sync_synchronize();      /* 臨界區內的寫入先完成，才放手 */
    flag[i] = false;
    remainder_section(i);
  }
}

/* test_and_set 的語意：回傳舊值，並把 *target 設成 true（硬體一條指令完成） */
bool test_and_set(bool *target) {
  bool rv = *target;
  *target = true;
  return rv;
}

void tas_lock(int i) {
  while (true) {
    while (test_and_set(&lock))
      ;                        /* 換回來是 true：別人拿著，繼續轉 */
    critical_section(i);
    lock = false;              /* 放鎖 */
    remainder_section(i);
  }
}

/* compare_and_swap 的語意：*value 等於 expected 才換成 new_value；一律回傳舊值 */
int compare_and_swap(int *value, int expected, int new_value) {
  int temp = *value;
  if (*value == expected)
    *value = new_value;
  return temp;
}

void cas_lock(int i) {
  while (true) {
    while (compare_and_swap(&busy, 0, 1) != 0)
      ;                        /* 舊值不是 0：鎖被拿走了 */
    critical_section(i);
    busy = 0;
    remainder_section(i);
  }
}

/* 用 compare_and_swap 滿足 bounded waiting：離開時把鎖直接交給下一個在等的人 */
void cas_bounded(int i) {
  while (true) {
    waiting[i] = true;
    int key = 1;
    while (waiting[i] && key == 1)
      key = compare_and_swap(&busy, 0, 1);
    waiting[i] = false;
    critical_section(i);
    int j = (i + 1) % N;
    while ((j != i) && !waiting[j])
      j = (j + 1) % N;         /* 依 i+1, i+2, … 的順序找下一個在等的人 */
    if (j == i)
      busy = 0;                /* 沒人在等：放鎖 */
    else
      waiting[j] = false;      /* 鎖直接交給 P_j，busy 保持 1 */
    remainder_section(i);
  }
}

/* 單獨執行一種寫法 k 輪（另一個 process 不存在），確認程式本身能跑 */
typedef void (*Proc)(int);
static void solo(const char *name, Proc f, int k) {
  flag[0] = flag[1] = false; turn = 0; lock = false; busy = 0;
  memset(waiting, 0, sizeof waiting);
  rounds = 0; maxRounds = k;
  if (setjmp(back) == 0) f(0);
  printf("  %-22s P0 單獨跑了 %d 輪\n", name, rounds);
}

/* ================================================================
   第二部分：狀態空間搜尋
   把每個 process 拆成一條一條敘述（pc），一次只讓一個 process 走一條。
   從「大家都在 remainder section」出發，窮舉所有交錯。
   ================================================================ */
enum { TURN_ONLY, FLAG_CHECK, FLAG_SET, TURN_SELF, PETERSON, PETERSON_TURN_I,
       PETERSON_SWAP, PETERSON_NOFLAG, TAS, CAS_BOUNDED, CAS_BAD, PETERSON_TSO, PETERSON_TSO_FENCE, NALG };
static const char *ALG[NALG] = {
  "只用 turn", "只用 flag（先看再設）", "flag 先設再看", "turn 設成自己", "Peterson",
  "Peterson 寫錯：turn = i", "Peterson 對調兩行", "Peterson 只看 turn", "test_and_set", "有限等待版 CAS (n=3)", "交棒時也放鎖 (n=3)",
  "Peterson + store buffer", "Peterson + store buffer + fence" };
/*                        TO FC FS TS PE PI PS PN TA CB CX PT PF */
static const int NP[]  = { 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 2, 2 };   /* process 數 */
static const int CS[]  = { 1, 2, 2, 2, 3, 3, 3, 3, 1, 5, 5, 3, 4 };   /* 臨界區的 pc */
static const int REM[] = { 3, 4, 4, 4, 5, 5, 5, 5, 3, 10, 10, 5, 6 };  /* remainder 的 pc */
static const int REQ[] = { 0, 0, 1, 1, 1, 1, 2, 1, 0, 1, 1, 1, 1 };   /* 「已提出要求」從這個 pc 起算 */

typedef struct {
  int pc[N], key[N], j[N];
  bool flag[N];                /* 兩個 process 時是 flag[]；CAS 版當 waiting[] */
  int turn, busy;
  bool lock;
  int buf[2][3], nbuf[2];      /* store buffer：1 = flag:=true，2 = flag:=false，3 = turn:=j */
} St;

static uint64_t enc(const St *s) {
  uint64_t k = 0;
  for (int p = 0; p < N; p++) k = (k << 4) | (uint64_t)s->pc[p];
  for (int p = 0; p < N; p++) k = (k << 1) | (uint64_t)s->key[p];
  for (int p = 0; p < N; p++) k = (k << 2) | (uint64_t)s->j[p];
  for (int p = 0; p < N; p++) k = (k << 1) | (uint64_t)s->flag[p];
  k = (k << 2) | (uint64_t)s->turn;
  k = (k << 1) | (uint64_t)s->busy;
  k = (k << 1) | (uint64_t)s->lock;
  for (int p = 0; p < 2; p++) {
    k = (k << 2) | (uint64_t)s->nbuf[p];
    for (int e = 0; e < 3; e++) k = (k << 2) | (uint64_t)s->buf[p][e];
  }
  return k;
}

static St dec(uint64_t k) {
  St s;
  for (int p = 1; p >= 0; p--) {
    for (int e = 2; e >= 0; e--) { s.buf[p][e] = (int)(k & 3); k >>= 2; }
    s.nbuf[p] = (int)(k & 3); k >>= 2;
  }
  s.lock = k & 1; k >>= 1;
  s.busy = (int)(k & 1); k >>= 1;
  s.turn = (int)(k & 3); k >>= 2;
  for (int p = N - 1; p >= 0; p--) { s.flag[p] = k & 1; k >>= 1; }
  for (int p = N - 1; p >= 0; p--) { s.j[p] = (int)(k & 3); k >>= 2; }
  for (int p = N - 1; p >= 0; p--) { s.key[p] = (int)(k & 1); k >>= 1; }
  for (int p = N - 1; p >= 0; p--) { s.pc[p] = (int)(k & 15); k >>= 4; }
  return s;
}

/* store buffer：寫入先排隊；讀取先看自己的 buffer，沒有才讀記憶體 */
static void tsoStore(St *s, int i, int what) { s->buf[i][s->nbuf[i]++] = what; }
static bool tsoFlag(const St *s, int i, int who) {
  if (who == i)
    for (int e = s->nbuf[i] - 1; e >= 0; e--)
      if (s->buf[i][e] != 3) return s->buf[i][e] == 1;
  return s->flag[who];
}
static int tsoTurn(const St *s, int i) {
  for (int e = s->nbuf[i] - 1; e >= 0; e--)
    if (s->buf[i][e] == 3) return 1 - i;
  return s->turn;
}
static void tsoFlush(St *s, int i) {   /* buffer 最舊的一筆寫進記憶體 */
  int w = s->buf[i][0];
  if (w == 1 || w == 2) s->flag[i] = (w == 1); else s->turn = 1 - i;
  for (int e = 0; e + 1 < s->nbuf[i]; e++) s->buf[i][e] = s->buf[i][e + 1];
  s->buf[i][--s->nbuf[i]] = 0;
}

/* process i 走一條敘述；回傳 1 表示原地 busy wait（狀態不變） */
static int step(int alg, St *s, int i) {
  int j = 1 - i, pc = s->pc[i];
  if (pc == REM[alg]) { s->pc[i] = 0; return 0; }          /* 離開 remainder：想進入了 */
  if (pc == CS[alg]) { s->pc[i] = pc + 1; return 0; }      /* 臨界區做完 */
  switch (alg) {
  case TURN_ONLY:
    if (pc == 0) { if (s->turn != i) return 1; }
    else if (pc == 2) s->turn = j;
    break;
  case FLAG_CHECK:
    if (pc == 0) { if (s->flag[j]) return 1; }
    else if (pc == 1) s->flag[i] = true;
    else if (pc == 3) s->flag[i] = false;
    break;
  case FLAG_SET:
    if (pc == 0) s->flag[i] = true;
    else if (pc == 1) { if (s->flag[j]) return 1; }
    else if (pc == 3) s->flag[i] = false;
    break;
  case TURN_SELF:
    if (pc == 0) s->turn = i;
    else if (pc == 1) { if (s->turn == j) return 1; }
    else if (pc == 3) s->turn = j;
    break;
  case PETERSON: case PETERSON_TURN_I: case PETERSON_SWAP: case PETERSON_NOFLAG: {
    int tv = alg == PETERSON_TURN_I ? i : j;
    if (pc == 0) { if (alg == PETERSON_SWAP) s->turn = tv; else s->flag[i] = true; }
    else if (pc == 1) { if (alg == PETERSON_SWAP) s->flag[i] = true; else s->turn = tv; }
    else if (pc == 2) { if ((alg == PETERSON_NOFLAG || s->flag[j]) && s->turn == j) return 1; }
    else if (pc == 4) s->flag[i] = false;
    break;
  }
  case TAS:
    if (pc == 0) { if (test_and_set(&s->lock)) return 1; }
    else if (pc == 2) s->lock = false;
    break;
  case CAS_BOUNDED: case CAS_BAD:          /* CAS_BAD：交棒時還把 busy 設回 0（錯誤寫法） */
    switch (pc) {
    case 0: s->flag[i] = true; break;                                   /* waiting[i] = true */
    case 1: s->key[i] = 1; break;
    case 2: s->pc[i] = (s->flag[i] && s->key[i] == 1) ? 3 : 4; return 0;
    case 3: s->key[i] = compare_and_swap(&s->busy, 0, 1); s->pc[i] = 2; return 0;
    case 4: s->flag[i] = false; break;
    case 6: s->j[i] = (i + 1) % N; break;
    case 7: s->pc[i] = (s->j[i] != i && !s->flag[s->j[i]]) ? 8 : 9; return 0;
    case 8: s->j[i] = (s->j[i] + 1) % N; s->pc[i] = 7; return 0;
    case 9:
      if (s->j[i] == i || alg == CAS_BAD) s->busy = 0;
      if (s->j[i] != i) s->flag[s->j[i]] = false;
      break;
    }
    break;
  case PETERSON_TSO: case PETERSON_TSO_FENCE: {
    int f = alg == PETERSON_TSO_FENCE;                 /* fence 版：pc 2 是 fence */
    if ((pc == 0 || pc == 1 || pc == 4 + f) && s->nbuf[i] == 3) return 1;   /* buffer 滿了：等清出空位 */
    if (pc == 0) tsoStore(s, i, 1);
    else if (pc == 1) tsoStore(s, i, 3);
    else if (f && pc == 2) { if (s->nbuf[i] > 0) return 1; }   /* buffer 沒清空不能過 fence */
    else if (pc == 2 + f) { if (tsoFlag(s, i, j) && tsoTurn(s, i) == j) return 1; }
    else if (pc == 4 + f) tsoStore(s, i, 2);
    break;
  }
  }
  s->pc[i] = pc + 1;
  return 0;
}

/* 一步「移動」m：m < np 是 process m 走一條敘述；m >= np 是 process m-np 的 store buffer 清出一筆 */
static int nMoves(int alg) { return (alg == PETERSON_TSO || alg == PETERSON_TSO_FENCE) ? 4 : NP[alg]; }
static int mover(int alg, int m) { return m % NP[alg]; }
static int doMove(int alg, St *s, int m) {   /* 回傳 1：狀態沒變（busy wait 或不能做） */
  if (m >= NP[alg]) {
    if (s->nbuf[m - NP[alg]] == 0) return 1;
    tsoFlush(s, m - NP[alg]);
    return 0;
  }
  return step(alg, s, m);
}

/* ---------- 狀態表 ---------- */
#define MAXS (1 << 21)
#define HBITS 23
#define HSZ (1 << HBITS)
static uint64_t keys[MAXS];
static int par[MAXS], pmv[MAXS], nS;
static int hidx[HSZ];

static int find(uint64_t k) {
  uint64_t h = (k * 0x9E3779B97F4A7C15ULL) >> (64 - HBITS);
  while (hidx[h] >= 0 && keys[hidx[h]] != k) h = (h + 1) & (HSZ - 1);
  return (int)h;
}
static int add(uint64_t k, int p, int m) {
  int h = find(k);
  if (hidx[h] >= 0) return hidx[h];
  if (nS == MAXS) { fprintf(stderr, "狀態太多\n"); exit(1); }
  keys[nS] = k; par[nS] = p; pmv[nS] = m; hidx[h] = nS;
  return nS++;
}

/* 每個狀態的後繼：succ[u][m]，-1 表示這一步讓狀態不變（busy wait） */
static int (*succ)[4];

static void explore(int alg) {
  memset(hidx, -1, sizeof hidx);
  nS = 0;
  St s0;
  memset(&s0, 0, sizeof s0);
  for (int p = 0; p < N; p++) s0.pc[p] = p < NP[alg] ? REM[alg] : 0;
  add(enc(&s0), -1, -1);
  for (int u = 0; u < nS; u++) {                        /* BFS：par[] 給出最短路徑 */
    for (int m = 0; m < nMoves(alg); m++) {
      St s = dec(keys[u]);
      if (doMove(alg, &s, m)) { succ[u][m] = -1; continue; }
      succ[u][m] = add(enc(&s), u, m);
    }
  }
}

static int nIn(int alg, int u, int pc) {
  St s = dec(keys[u]);
  int c = 0;
  for (int p = 0; p < NP[alg]; p++) c += s.pc[p] == pc;
  return c;
}

static void pathStr(int alg, int u, char *out) {
  int seq[256], n = 0;
  for (int v = u; par[v] >= 0; v = par[v]) seq[n++] = pmv[v];
  out[0] = 0;
  for (int k = n - 1; k >= 0; k--) {
    char t[8];
    if (seq[k] >= NP[alg]) sprintf(t, "F%d ", seq[k] - NP[alg]); else sprintf(t, "%d ", seq[k]);
    strcat(out, t);
  }
}

/* ---------- 1. mutual exclusion ---------- */
static int checkME(int alg, char *cex) {
  for (int u = 0; u < nS; u++)
    if (nIn(alg, u, CS[alg]) >= 2) { pathStr(alg, u, cex); return 0; }
  return 1;
}

/* ---------- 2. progress ----------
   只讓「不在 remainder」的 process 走（在 remainder 的人不想進，也不參與決定）。
   沒人在臨界區、有人在 entry section，卻再也走不到「有人進臨界區」→ 違反 progress。 */
static int *canReach;
static int checkProgress(int alg, char *cex, int *dead) {
  int *q = malloc(sizeof(int) * (size_t)nS), qh = 0, qt = 0;
  for (int u = 0; u < nS; u++) {
    canReach[u] = nIn(alg, u, CS[alg]) > 0;
    if (canReach[u]) q[qt++] = u;
  }
  while (qh < qt) {                                     /* 反向 BFS（直接掃所有邊） */
    qh = qt;
    for (int u = 0; u < nS; u++) {
      if (canReach[u]) continue;
      St s = dec(keys[u]);
      for (int m = 0; m < nMoves(alg); m++) {
        if (s.pc[mover(alg, m)] == REM[alg]) continue;
        int v = succ[u][m];
        if (v >= 0 && canReach[v]) { canReach[u] = 1; q[qt++] = u; break; }
      }
    }
  }
  free(q);
  for (int u = 0; u < nS; u++) {
    if (canReach[u]) continue;
    St s = dec(keys[u]);
    int want = 0;
    for (int p = 0; p < NP[alg]; p++) want |= s.pc[p] < CS[alg];
    if (!want) continue;
    *dead = 1;                                          /* 每個能動的人都只能原地等 = deadlock */
    for (int m = 0; m < nMoves(alg); m++)
      if (s.pc[mover(alg, m)] != REM[alg] && succ[u][m] >= 0) *dead = 0;
    pathStr(alg, u, cex);
    return 0;
  }
  return 1;
}

/* ---------- 3. bounded waiting ----------
   只看 P_i 已提出要求、還沒進臨界區（REQ <= pc_i < CS）的狀態。
   若有一個迴圈：P_i 一直在等（迴圈裡 P_i 也有在跑），別人卻一再進入臨界區 → 無限等待。
   沒有這種迴圈時，算出 P_i 最多要等別人進入幾次。 */
static int *comp, *low, *num, *stk, *onst, *best, nComp;
static int inR(int alg, int u, int i) {
  St s = dec(keys[u]);
  return s.pc[i] >= REQ[alg] && s.pc[i] < CS[alg];
}
static void tarjan(int alg, int i, int root) {         /* 用顯式堆疊的 Tarjan SCC */
  static int cs[MAXS], cm[MAXS], counter = 0;
  int top = 0, sp = 0;
  if (num[root] >= 0) return;
  cs[top] = root; cm[top] = 0; top++;
  num[root] = low[root] = counter++; stk[sp++] = root; onst[root] = 1;
  while (top) {
    int u = cs[top - 1];
    if (cm[top - 1] < nMoves(alg)) {
      int m = cm[top - 1]++;
      int v = succ[u][m];
      if (v < 0 || !inR(alg, v, i)) continue;
      if (num[v] < 0) {
        num[v] = low[v] = counter++; stk[sp++] = v; onst[v] = 1;
        cs[top] = v; cm[top] = 0; top++;
      } else if (onst[v] && num[v] < low[u]) low[u] = num[v];
    } else {
      top--;
      if (top && low[u] < low[cs[top - 1]]) low[cs[top - 1]] = low[u];
      if (low[u] == num[u]) {
        int w;
        do { w = stk[--sp]; onst[w] = 0; comp[w] = nComp; } while (w != u);
        nComp++;
      }
    }
  }
}
static int enters(int alg, int u, int v, int i, int m) {  /* 這一步是別人進入臨界區 */
  int p = mover(alg, m);
  (void)u;
  return p != i && m < NP[alg] && dec(keys[v]).pc[p] == CS[alg];
}
static int longest(int alg, int i) {                    /* 縮點後的 DAG 上算最長路徑（權重 = 別人進入次數） */
  int *order = malloc(sizeof(int) * (size_t)nS), *start = calloc((size_t)nComp + 1, sizeof(int)), b = 0;
  for (int u = 0; u < nS; u++) if (comp[u] >= 0) start[comp[u] + 1]++;
  for (int c = 0; c < nComp; c++) start[c + 1] += start[c];
  int *fill = malloc(sizeof(int) * ((size_t)nComp + 1));
  memcpy(fill, start, sizeof(int) * ((size_t)nComp + 1));
  for (int u = 0; u < nS; u++) if (comp[u] >= 0) order[fill[comp[u]]++] = u;
  for (int c = 0; c < nComp; c++) {                     /* Tarjan 先產生的 SCC 在下游 */
    int bc = 0;
    for (int k = start[c]; k < start[c + 1]; k++) {
      int u = order[k];
      for (int m = 0; m < nMoves(alg); m++) {
        int v = succ[u][m];
        if (v < 0 || !inR(alg, v, i) || comp[v] == c) continue;
        int w = enters(alg, u, v, i, m) + best[comp[v]];
        if (w > bc) bc = w;
      }
    }
    best[c] = bc;
    if (bc > b) b = bc;
  }
  free(order); free(start); free(fill);
  return b;
}
/* 在同一個 SCC 裡找一個從 u 出發、回到 u 的迴圈：先讓別人進臨界區，再讓 P_i 至少走一步 */
static int bfsIn(int alg, int i, int from, int to, int needI, int *seq) {
  /* 在 comp 內從 from 走到 to（needI：路上要有 P_i 的一步，可以是原地 spin），回傳步數 */
  /* BFS 的狀態 = (節點, 是否已經走過 P_i 的一步)，用 2*u + flag 編號 */
  static int pv2[2 * MAXS], pm2[2 * MAXS], seen2[2 * MAXS];
  int *q = malloc(sizeof(int) * (size_t)nS * 2), qh = 0, qt = 0;
  int c = comp[from], found = -1;
  for (int u = 0; u < 2 * nS; u++) seen2[u] = 0;
  int st = 2 * from + (needI ? 0 : 1);
  seen2[st] = 1; pv2[st] = -1; q[qt++] = st;
  while (qh < qt && found < 0) {
    int x = q[qh++], u = x / 2, f = x % 2;
    St s = dec(keys[u]);
    for (int m = 0; m < nMoves(alg); m++) {
      int v = succ[u][m], isI = mover(alg, m) == i && m < NP[alg];
      if (v < 0) { if (!(isI && s.pc[i] < CS[alg])) continue; v = u; }   /* P_i 原地 spin */
      if (comp[v] != c) continue;
      int y = 2 * v + (f | isI);
      if (seen2[y]) continue;
      seen2[y] = 1; pv2[y] = x; pm2[y] = m; q[qt++] = y;
      if (v == to && (f | isI)) { found = y; break; }
    }
  }
  int n = 0;
  if (found >= 0) for (int y = found; pv2[y] >= 0; y = pv2[y]) seq[n++] = pm2[y];
  free(q);
  for (int a = 0, b = n - 1; a < b; a++, b--) { int t = seq[a]; seq[a] = seq[b]; seq[b] = t; }
  return n;
}
static void loopStr(int alg, int i, int u, char *out) {
  int seq[512], n = 0, v = -1, m0 = -1;
  for (int m = 0; m < nMoves(alg); m++) {               /* 先走一步「別人進臨界區」 */
    int w = succ[u][m];
    if (w >= 0 && comp[w] == comp[u] && enters(alg, u, w, i, m)) { v = w; m0 = m; break; }
  }
  seq[n++] = m0;
  n += bfsIn(alg, i, v, u, 1, seq + n);
  out[0] = 0;
  for (int k = 0; k < n; k++) { char t[8]; sprintf(t, "%d ", seq[k]); strcat(out, t); }
}
static int checkBW(int alg, int i, char *cex, int *bound) {
  for (int u = 0; u < nS; u++) { num[u] = -1; onst[u] = 0; comp[u] = -1; best[u] = -1; }
  nComp = 0;
  for (int u = 0; u < nS; u++) if (inR(alg, u, i)) tarjan(alg, i, u);
  int *hasE = calloc((size_t)nComp + 1, sizeof(int)), *hasI = calloc((size_t)nComp + 1, sizeof(int));
  int *eu = malloc(sizeof(int) * ((size_t)nComp + 1));
  for (int u = 0; u < nS; u++) {
    if (!inR(alg, u, i)) continue;
    St s = dec(keys[u]);
    for (int m = 0; m < nMoves(alg); m++) {
      int v = succ[u][m];
      if (mover(alg, m) == i && m < NP[alg] && s.pc[i] < CS[alg] && v < 0) hasI[comp[u]] = 1;  /* 原地 spin */
      if (v < 0 || !inR(alg, v, i) || comp[v] != comp[u]) continue;
      if (mover(alg, m) == i) hasI[comp[u]] = 1;
      if (enters(alg, u, v, i, m) && !hasE[comp[u]]) { hasE[comp[u]] = 1; eu[comp[u]] = u; }
    }
  }
  int bad = -1;
  for (int c = 0; c < nComp; c++) if (hasE[c] && hasI[c]) { bad = c; break; }
  if (bad >= 0) {                                       /* 反例：走到 u，之後在迴圈裡一直繞 */
    pathStr(alg, eu[bad], cex);
    strcat(cex, "，迴圈 ");
    loopStr(alg, i, eu[bad], cex + strlen(cex));
    free(hasE); free(hasI); free(eu);
    return 0;
  }
  *bound = 0;
  for (int c = 0; c < nComp; c++) if (hasE[c]) *bound = -1;   /* 只有不公平排程才會無限（不該發生） */
  if (*bound == 0)
    *bound = longest(alg, i);
  free(hasE); free(hasI); free(eu);
  return 1;
}

int main(void) {
  printf("== 第一部分：每種寫法單獨跑（沒有對手時都能進出臨界區）==\n");
  solo("turn_only", turn_only, 1);          /* 第 2 輪就會卡住：turn 已經交給不存在的 P1 */
  solo("flag_check_then_set", flag_check_then_set, 3);
  solo("flag_set_then_check", flag_set_then_check, 3);
  solo("turn_self", turn_self, 3);
  solo("peterson", peterson, 3);
  solo("peterson_fenced", peterson_fenced, 3);
  solo("tas_lock", tas_lock, 3);
  solo("cas_lock", cas_lock, 3);
  solo("cas_bounded", cas_bounded, 3);

  bool t = false;
  printf("test_and_set: 第一次回傳 %d，第二次回傳 %d\n", test_and_set(&t), test_and_set(&t));
  int v = 0;
  int r1 = compare_and_swap(&v, 0, 1);
  int r2 = compare_and_swap(&v, 0, 1);
  printf("compare_and_swap: 回傳 %d（v 變 1），再一次回傳 %d（v 仍是 %d）\n", r1, r2, v);

  printf("\n== 第二部分：窮舉所有交錯（數字 = 哪個 process 走一條敘述，F0 = P0 的 store buffer 清出一筆）==\n");
  succ = malloc(sizeof(*succ) * MAXS);
  canReach = malloc(sizeof(int) * MAXS);
  comp = malloc(sizeof(int) * MAXS); low = malloc(sizeof(int) * MAXS); num = malloc(sizeof(int) * MAXS);
  stk = malloc(sizeof(int) * MAXS); onst = malloc(sizeof(int) * MAXS); best = malloc(sizeof(int) * MAXS);
  for (int alg = 0; alg < NALG; alg++) {
    char cex[2048];
    explore(alg);
    printf("\n[%s] 可達狀態 %d 個\n", ALG[alg], nS);
    if (checkME(alg, cex)) printf("  mutual exclusion：滿足\n");
    else printf("  mutual exclusion：違反，最短反例 %s\n", cex);
    if (alg >= PETERSON_TSO || alg == CAS_BAD) continue;   /* 這幾種只看互斥 */
    int dead = 0;
    if (checkProgress(alg, cex, &dead)) printf("  progress：滿足\n");
    else printf("  progress：違反，最短反例 %s（%s）\n", cex, dead ? "停下時想進的人都卡在 while" : "之後還能走幾步，但進不了臨界區");
    for (int i = 0; i < NP[alg]; i++) {
      int bound = 0;
      if (checkBW(alg, i, cex, &bound)) printf("  bounded waiting（P%d）：滿足，最多等別人進入 %d 次\n", i, bound);
      else printf("  bounded waiting（P%d）：違反，走到 %s 之後可以無限繞圈\n", i, cex);
      if (NP[alg] == 2) break;                          /* 兩個 process 對稱，看 P0 就好 */
    }
  }
  free(succ); free(canReach); free(comp); free(low); free(num); free(stk); free(onst); free(best);
  return 0;
}
