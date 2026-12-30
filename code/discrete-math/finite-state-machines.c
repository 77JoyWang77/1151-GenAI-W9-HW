/* Languages, Grammars and Finite-State Machines 語言、文法與有限狀態機
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined finite-state-machines.c
 * 內容：Mealy／Moore 機、DFA 執行、計數、NFA 子集構造、DFA 化簡
 */
#include <stdio.h>
#include <string.h>

#define MAXS 16   /* 最多狀態數（4 個 NFA 狀態的子集構造最多 2^4 = 16 個） */

/* ---------- 有輸出的有限狀態機 ---------- */
typedef struct {
  int n, k;               /* 狀態數、輸入字母個數（輸入是 '0'～'k-1'） */
  int next[MAXS][3];      /* next[s][x]：在 s 讀到 x 之後的狀態 */
  int out[MAXS][3];       /* out[s][x]：這次轉移的輸出 */
} Mealy;

void mealyRun(const Mealy *m, const char *in, char *outStr) {
  int s = 0;                                   /* 起始狀態 s0 */
  int i;
  for (i = 0; in[i] != '\0'; i++) {
    int x = in[i] - '0';
    outStr[i] = (char)('0' + m->out[s][x]);    /* 輸出看「目前狀態＋這個輸入」 */
    s = m->next[s][x];
  }
  outStr[i] = '\0';                            /* 輸入 n 個字元，輸出 n 個 */
}

typedef struct {
  int n;
  int next[MAXS][2];      /* next[s][c]：在 s 讀到 c 之後的狀態 */
  int out[MAXS];          /* out[s]：狀態 s 的輸出（只和狀態有關） */
} Moore;

void mooreRun(const Moore *m, const char *in, char *outStr) {
  int s = 0;
  int i;
  outStr[0] = (char)('0' + m->out[s]);         /* 起始狀態先輸出一次 */
  for (i = 0; in[i] != '\0'; i++) {
    s = m->next[s][in[i] - '0'];
    outStr[i + 1] = (char)('0' + m->out[s]);   /* 輸出只看走到的新狀態 */
  }
  outStr[i + 1] = '\0';                        /* 輸入 n 個字元，輸出 n + 1 個 */
}

/* ---------- DFA ---------- */
typedef struct {
  int n;                  /* 狀態數，編號 0..n-1，起始狀態是 0 */
  int delta[MAXS][2];     /* delta[s][c]：在 s 讀到 c 之後的狀態 */
  int accept[MAXS];       /* accept[s] = 1：s 是接受狀態 */
} DFA;

int dfaRun(const DFA *m, const char *w) {
  int s = 0;                                   /* 從起始狀態 s0 出發 */
  for (int i = 0; w[i] != '\0'; i++) {
    int c = w[i] - '0';                        /* 字元 '0'／'1' 轉成 0／1 */
    s = m->delta[s][c];                        /* 照轉移表走一步 */
  }
  return m->accept[s];                         /* 讀完停在接受狀態才接受 */
}

/* 長度 len 的字串中，從 s0 出發停在 target 的有幾個 */
long long countToState(const DFA *m, int len, int target) {
  long long cnt[MAXS] = {0}, nxt[MAXS];
  cnt[0] = 1;                                  /* 長度 0：只有空字串，停在 s0 */
  for (int k = 0; k < len; k++) {
    for (int s = 0; s < m->n; s++) nxt[s] = 0;
    for (int s = 0; s < m->n; s++)
      for (int c = 0; c < 2; c++)
        nxt[m->delta[s][c]] += cnt[s];         /* 停在 s 的字串後面接上 c */
    for (int s = 0; s < m->n; s++) cnt[s] = nxt[s];
  }
  return cnt[target];
}

/* ---------- NFA 與子集構造 ---------- */
typedef struct {
  int n;                  /* 狀態數（≤ 4） */
  unsigned move[MAXS][2]; /* move[s][c]：讀 c 可以到的狀態集合（位元遮罩） */
  unsigned start;         /* 起始狀態集合 */
  unsigned accept;        /* 接受狀態集合 */
} NFA;

unsigned stepSet(const NFA *a, unsigned T, int c) {
  unsigned U = 0;
  for (int s = 0; s < a->n; s++)
    if (T & (1u << s)) U |= a->move[s][c];     /* T 裡每個狀態能到的都收進來 */
  return U;
}

int subsetConstruct(const NFA *a, DFA *d, unsigned set[]) {
  int cnt = 0;
  set[cnt++] = a->start;                       /* DFA 起始狀態 = NFA 的起始集合 */
  for (int i = 0; i < cnt; i++) {              /* 依序處理還沒填轉移的 DFA 狀態 */
    for (int c = 0; c < 2; c++) {
      unsigned U = stepSet(a, set[i], c);
      int j = 0;
      while (j < cnt && set[j] != U) j++;      /* 這個集合出現過了嗎？ */
      if (j == cnt) set[cnt++] = U;            /* 沒有：它成為新的 DFA 狀態 */
      d->delta[i][c] = j;
    }
    d->accept[i] = (set[i] & a->accept) != 0;  /* 含任一個 NFA 接受狀態就接受 */
  }
  d->n = cnt;
  return cnt;
}

/* ---------- DFA 化簡：partition refinement ---------- */
int minimize(const DFA *m, int cls[]) {
  int groups = 0, seen[2] = {0, 0};
  for (int s = 0; s < m->n; s++) {
    cls[s] = m->accept[s];                     /* 0-等價：接受／不接受兩組 */
    if (!seen[cls[s]]) { seen[cls[s]] = 1; groups++; }
  }
  for (;;) {
    int nc[MAXS], g = 0;
    for (int s = 0; s < m->n; s++) {
      nc[s] = -1;
      for (int t = 0; t < s && nc[s] < 0; t++)
        if (cls[t] == cls[s] && cls[m->delta[t][0]] == cls[m->delta[s][0]]
                             && cls[m->delta[t][1]] == cls[m->delta[s][1]])
          nc[s] = nc[t];                       /* 同組、讀 0 和讀 1 也到同組：留在一起 */
      if (nc[s] < 0) nc[s] = g++;              /* 和前面都分得開：開新的一組 */
    }
    memcpy(cls, nc, sizeof(int) * m->n);
    if (g == groups) return g;                 /* 組數不再增加：k-等價 = (k+1)-等價 */
    groups = g;
  }
}

/* ---------- 測試 ---------- */
static int fails = 0;
static void expectStr(const char *name, const char *got, const char *want) {
  if (strcmp(got, want) != 0) { printf("FAIL %s: got %s want %s\n", name, got, want); fails++; }
  else printf("ok   %s = %s\n", name, got);
}
static void expectInt(const char *name, long long got, long long want) {
  if (got != want) { printf("FAIL %s: got %lld want %lld\n", name, got, want); fails++; }
  else printf("ok   %s = %lld\n", name, got);
}

int main(void) {
  char buf[64];

  /* 成大 113：至少三個 1 的 Mealy 機，輸入字母 {0,1,2} */
  Mealy three = { 4, 3,
    { {0, 1, 0}, {1, 2, 1}, {2, 3, 2}, {3, 3, 3} },
    { {0, 0, 0}, {0, 0, 0}, {0, 1, 0}, {1, 1, 1} } };
  mealyRun(&three, "1021012", buf);
  expectStr("mealy >=3 ones 1021012", buf, "0000011");

  /* 連續兩個 1 偵測：Mealy 2 狀態、Moore 3 狀態 */
  Mealy m11 = { 2, 2, { {0, 1}, {0, 1} }, { {0, 0}, {0, 1} } };
  Moore q11 = { 3, { {0, 1}, {0, 2}, {0, 2} }, {0, 0, 1} };
  mealyRun(&m11, "0110111", buf);
  expectStr("mealy 11 0110111", buf, "0010011");
  mooreRun(&q11, "0110111", buf);
  expectStr("moore 11 0110111", buf, "00010011");

  /* DFA：以 01 結尾 */
  DFA end01 = { 3, { {1, 0}, {1, 2}, {1, 0} }, {0, 0, 1} };
  expectInt("end01 0101", dfaRun(&end01, "0101"), 1);
  expectInt("end01 0110", dfaRun(&end01, "0110"), 0);
  expectInt("end01 empty", dfaRun(&end01, ""), 0);

  /* DFA：二進位數可被 3 整除，狀態 = 目前的值 mod 3 */
  DFA mod3 = { 3, { {0, 1}, {2, 0}, {1, 2} }, {1, 0, 0} };
  expectInt("mod3 110 (6)", dfaRun(&mod3, "110"), 1);
  expectInt("mod3 1101 (13)", dfaRun(&mod3, "1101"), 0);

  /* 成大 114：讀 1 前進一格的 4 狀態環，回到 s0 的字串數 */
  DFA ring4 = { 4, { {0, 1}, {1, 2}, {2, 3}, {3, 0} }, {1, 0, 0, 0} };
  expectInt("ring4 len 8", countToState(&ring4, 8, 0), 72);
  expectInt("ring4 len 12", countToState(&ring4, 12, 0), 992);
  DFA ring3 = { 3, { {0, 1}, {1, 2}, {2, 0} }, {1, 0, 0} };
  expectInt("ring3 len 6", countToState(&ring3, 6, 0), 22);

  /* NFA：以 01 結尾 → DFA 3 個狀態 */
  unsigned set[MAXS];
  DFA d;
  NFA nEnd01 = { 3, { {0x3, 0x1}, {0x0, 0x4}, {0x0, 0x0} }, 0x1, 0x4 };
  expectInt("subset end01 states", subsetConstruct(&nEnd01, &d, set), 3);
  expectInt("subset end01 0101", dfaRun(&d, "0101"), 1);
  /* NFA：倒數第 2 個是 1 → 4 個；倒數第 3 個是 1 → 8 個 */
  NFA nSecond = { 3, { {0x1, 0x3}, {0x4, 0x4}, {0x0, 0x0} }, 0x1, 0x4 };
  expectInt("subset 2nd-last states", subsetConstruct(&nSecond, &d, set), 4);
  NFA nThird = { 4, { {0x1, 0x3}, {0x4, 0x4}, {0x8, 0x8}, {0x0, 0x0} }, 0x1, 0x8 };
  expectInt("subset 3rd-last states", subsetConstruct(&nThird, &d, set), 8);
  int cls[MAXS];
  expectInt("3rd-last minimal", minimize(&d, cls), 8);
  /* 中山 111：{0,1}*{11} ∪ {0,1}*{01} 的 NFA → DFA 3 個狀態 */
  NFA nSysu = { 3, { {0x3, 0x3}, {0x0, 0x4}, {0x0, 0x0} }, 0x1, 0x4 };
  expectInt("subset nsysu states", subsetConstruct(&nSysu, &d, set), 3);
  expectInt("nsysu minimal", minimize(&d, cls), 3);

  /* 化簡：A B C D E（以 011 結尾的冗餘 DFA）→ 4 個狀態，A、C 等價 */
  DFA red = { 5, { {1, 2}, {1, 3}, {1, 2}, {1, 4}, {1, 2} }, {0, 0, 0, 0, 1} };
  expectInt("minimize 5->4", minimize(&red, cls), 4);
  expectInt("A ~ C", cls[0] == cls[2], 1);
  /* 練習題：6 狀態 DFA 化簡 */
  DFA q7 = { 6, { {1, 2}, {3, 4}, {4, 3}, {5, 5}, {5, 5}, {5, 5} }, {0, 0, 0, 1, 1, 0} };
  expectInt("q7 minimal", minimize(&q7, cls), 4);

  printf(fails ? "%d FAILED\n" : "all passed\n", fails);
  return fails != 0;
}
