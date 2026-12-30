/* Bipartite Matching and Stable Matching（二分圖匹配與穩定匹配）
 * - 增廣路徑法（Kuhn / Hungarian 的 DFS 版）求二分圖最大匹配，O(VE)
 * - König 定理：由最大匹配建出同樣大小的最小點覆蓋
 * - Gale–Shapley 穩定匹配（提出方最佳），O(n^2)
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined bipartite-matching.c
 */
#include <stdio.h>
#include <string.h>

#define MAXN 16
#define MAXP 8

/* ---------- 二分圖：左邊 0..nl-1，右邊 0..nr-1 ---------- */
int nl, nr;
int adj[MAXN][MAXN];          /* adj[u][v] = 1：左點 u 和右點 v 之間有邊 */
int matchL[MAXN];             /* matchL[u]：左點 u 配到的右點，-1 表示 free */
int matchR[MAXN];             /* matchR[v]：右點 v 配到的左點，-1 表示 free */
int visited[MAXN];            /* 這一輪 DFS 看過的右點 */

int tryKuhn(int u) {
  for (int v = 0; v < nr; v++) {
    if (!adj[u][v] || visited[v]) continue;
    visited[v] = 1;
    if (matchR[v] == -1 || tryKuhn(matchR[v])) {   /* v 是 free，或 v 的舊伴侶能改配別人 */
      matchL[u] = v;                               /* 沿增廣路徑翻轉：u–v 變成匹配邊 */
      matchR[v] = u;
      return 1;
    }
  }
  return 0;                                        /* 從 u 出發找不到增廣路徑 */
}

int maxMatching(void) {
  int size = 0;
  for (int u = 0; u < nl; u++) matchL[u] = -1;
  for (int v = 0; v < nr; v++) matchR[v] = -1;
  for (int u = 0; u < nl; u++) {
    for (int v = 0; v < nr; v++) visited[v] = 0;  /* 每個左點重新開始一輪 DFS */
    if (tryKuhn(u)) size++;                        /* 找到增廣路徑，匹配多 1 */
  }
  return size;
}

/* ---------- König：從 free 左點沿交錯路徑走得到的點記為 Z ---------- */
int inZL[MAXN], inZR[MAXN];

void alternate(int u) {
  inZL[u] = 1;
  for (int v = 0; v < nr; v++)
    if (adj[u][v] && matchL[u] != v && !inZR[v]) { /* 左 → 右只走非匹配邊 */
      inZR[v] = 1;
      if (matchR[v] != -1) alternate(matchR[v]);   /* 右 → 左只走匹配邊 */
    }
}

int konigCover(int coverL[], int coverR[]) {
  int c = 0;
  for (int u = 0; u < nl; u++) inZL[u] = 0;
  for (int v = 0; v < nr; v++) inZR[v] = 0;
  for (int u = 0; u < nl; u++)
    if (matchL[u] == -1) alternate(u);             /* 從每個 free 左點出發 */
  for (int u = 0; u < nl; u++) { coverL[u] = !inZL[u]; c += coverL[u]; }  /* L 裡不在 Z 的 */
  for (int v = 0; v < nr; v++) { coverR[v] = inZR[v]; c += coverR[v]; }   /* R 裡在 Z 的 */
  return c;                                        /* 一定等於最大匹配的大小 */
}

/* ---------- 穩定匹配：n 個提出方、n 個接受方 ---------- */
int n;
int pref[MAXP][MAXP];         /* pref[m][k]：提出方 m 的第 k 志願 */
int wpref[MAXP][MAXP];        /* wpref[w][k]：接受方 w 的第 k 志願 */
int rnk[MAXP][MAXP];          /* rnk[w][m]：m 在 w 心中的名次，越小越喜歡 */
int wife[MAXP], husband[MAXP], nxt[MAXP];

int galeShapley(void) {
  int freeQ[MAXP], head = 0, cnt = 0, proposals = 0;  /* 單身提出方的環狀佇列 */
  for (int w = 0; w < n; w++)
    for (int k = 0; k < n; k++) rnk[w][wpref[w][k]] = k;   /* 先建名次表，比較變 O(1) */
  for (int m = 0; m < n; m++) { wife[m] = -1; nxt[m] = 0; freeQ[cnt++] = m; }
  for (int w = 0; w < n; w++) husband[w] = -1;
  while (cnt > 0) {
    int m = freeQ[head];                           /* 取出一個單身的提出方 */
    head = (head + 1) % n; cnt--;
    int w = pref[m][nxt[m]++];                   /* 向還沒提過的最高志願提出 */
    proposals++;
    if (husband[w] == -1) {                        /* w 單身：暫時接受 */
      husband[w] = m; wife[m] = w;
    } else if (rnk[w][m] < rnk[w][husband[w]]) {   /* w 比較喜歡 m：換人 */
      int old = husband[w];
      wife[old] = -1;                              /* 被拋棄的人恢復單身 */
      freeQ[(head + cnt++) % n] = old;
      husband[w] = m; wife[m] = w;
    } else {
      freeQ[(head + cnt++) % n] = m;               /* 被拒絕，下次找下一個志願 */
    }
  }
  return proposals;
}

int isStable(void) {
  for (int m = 0; m < n; m++)
    for (int k = 0; pref[m][k] != wife[m]; k++) {  /* m 比現任更喜歡的每個 w */
      int w = pref[m][k];
      if (rnk[w][m] < rnk[w][husband[w]]) return 0;  /* w 也比較喜歡 m：blocking pair */
    }
  return 1;
}

/* ---------- 測試 ---------- */
static int bruteMax(void) {   /* 窮舉所有邊子集（只用在小圖） */
  int E[64][2], m = 0, best = 0;
  for (int u = 0; u < nl; u++)
    for (int v = 0; v < nr; v++)
      if (adj[u][v]) { E[m][0] = u; E[m][1] = v; m++; }
  for (long s = 0; s < (1L << m); s++) {
    int usedL = 0, usedR = 0, ok = 1, c = 0;
    for (int i = 0; i < m && ok; i++)
      if (s >> i & 1) {
        if ((usedL >> E[i][0] & 1) || (usedR >> E[i][1] & 1)) ok = 0;
        usedL |= 1 << E[i][0]; usedR |= 1 << E[i][1]; c++;
      }
    if (ok && c > best) best = c;
  }
  return best;
}

static void loadGraph(int l, int r, const char *edges) {
  nl = l; nr = r;
  memset(adj, 0, sizeof adj);
  for (const char *p = edges; *p; p += 2) adj[p[0] - '0'][p[1] - '0'] = 1;
}

static void testGraph(const char *name, int l, int r, const char *edges) {
  int cl[MAXN], cr[MAXN];
  loadGraph(l, r, edges);
  int m = maxMatching();
  int c = konigCover(cl, cr);
  int ok = 1;
  for (int u = 0; u < nl; u++)
    for (int v = 0; v < nr; v++)
      if (adj[u][v] && !cl[u] && !cr[v]) ok = 0;    /* 覆蓋要蓋到每條邊 */
  printf("%-12s max matching = %d (brute %d), cover = %d, cover ok = %d\n",
         name, m, bruteMax(), c, ok);
  printf("             matching:");
  for (int u = 0; u < nl; u++)
    if (matchL[u] != -1) printf(" L%d-R%d", u + 1, matchL[u] + 1);
  printf("\n             cover:");
  for (int u = 0; u < nl; u++) if (cl[u]) printf(" L%d", u + 1);
  for (int v = 0; v < nr; v++) if (cr[v]) printf(" R%d", v + 1);
  printf("\n");
}

static void loadPref(int k, const char *const P[], const char *const Q[]) {
  n = k;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) { pref[i][j] = P[i][j] - 'a'; wpref[i][j] = Q[i][j] - 'A'; }
}

static void testGS(const char *name, int k, const char *const P[], const char *const Q[]) {
  loadPref(k, P, Q);
  int p = galeShapley();
  printf("%-12s proposals = %d, stable = %d, matching:", name, p, isStable());
  for (int m = 0; m < n; m++) printf(" %c-%c", 'A' + m, 'a' + wife[m]);
  printf("\n");
}

int main(void) {
  /* 頁面範例：左 1..4、右 a..d（數字 0 起算） */
  testGraph("page-demo", 4, 4, "00011011122233");
  /* 陽明交大 112 第 21 題：u1..u4、v1..v4 */
  testGraph("nycu-112-21", 4, 4, "0210111213222332");
  /* 臺大 115 第 7 題：W1..W3、T1..T3 */
  testGraph("ntu-115-7", 3, 3, "0001102122");
  /* 中正 114 第 6 題：L1..L5、R1..R4 */
  testGraph("ccu-114-6", 5, 4, "0010122122233242");
  /* Hall 條件不成立的例子 */
  testGraph("hall-fail", 4, 4, "0010202130313233");

  const char *P1[] = { "abc", "bac", "abc" };
  const char *Q1[] = { "BAC", "ABC", "ABC" };
  testGS("page-demo", 3, P1, Q1);
  {
    /* 角色互換：原本的接受方改當提出方（a:B>A>C、b:A>B>C、c:A>B>C），結果不同 */
    const char *P[] = { "bac", "abc", "abc" };
    const char *Q[] = { "ABC", "BAC", "ABC" };
    testGS("swap-roles", 3, P, Q);
  }
  const char *P3[] = { "abcd", "bacd", "abcd", "cabd" };
  const char *Q3[] = { "DCBA", "ABCD", "BADC", "ABCD" };
  testGS("trace-4", 4, P3, Q3);
  const char *P4[] = { "abcde", "abcde", "abcde", "abcde", "abcde" };
  const char *Q4[] = { "EDCBA", "EDCBA", "EDCBA", "EDCBA", "EDCBA" };
  testGS("worst-5", 5, P4, Q4);
  return 0;
}
