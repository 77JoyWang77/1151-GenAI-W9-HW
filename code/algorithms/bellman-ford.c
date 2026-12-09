/* Bellman-Ford 演算法：單源最短路徑（允許負權重邊）、偵測與找出負環、差分約束
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined bellman-ford.c
 */
#include <stdio.h>

#define MAXV 16
#define MAXE 64
#define INF 1000000000

typedef struct { int u, v, w; } Edge;

int n, m;                 /* 頂點數、邊數 */
Edge e[MAXE];             /* 邊串列：每一輪都照這個順序 relax */
int d[MAXV];              /* d[v]：目前找到 s 到 v 的距離（最短距離的上界） */
int pi[MAXV];             /* pi[v]：路徑上 v 的前一個頂點，-1 表示沒有 */
int passes;               /* 實際跑了幾輪 */
const char *name = "SABCDEFGHIJKLMNO";   /* 印出時頂點 0, 1, 2, … 叫 S, A, B, … */

void initSingleSource(int s) {
  for (int v = 0; v < n; v++) {
    d[v] = INF;           /* 還不知道怎麼走到 v */
    pi[v] = -1;
  }
  d[s] = 0;               /* 起點到自己距離 0 */
}

int relax(int u, int v, int w) {
  if (d[u] != INF && d[u] + w < d[v]) {   /* 先到 u 再走 (u,v) 比較近 */
    d[v] = d[u] + w;
    pi[v] = u;
    return 1;
  }
  return 0;               /* d[u] = ∞ 時不能 relax：∞ 加負數還是 ∞ */
}

int bellmanFord(int s) {
  initSingleSource(s);
  passes = 0;
  for (int i = 1; i <= n - 1; i++) {      /* 最多 |V|-1 輪 */
    int changed = 0;
    for (int j = 0; j < m; j++)           /* 每一輪照順序 relax 每一條邊 */
      if (relax(e[j].u, e[j].v, e[j].w)) changed = 1;
    passes = i;
    if (!changed) break;                  /* 整輪沒有更新：之後也不會再變，提前停止 */
  }
  for (int j = 0; j < m; j++)             /* 第 |V| 輪：還能變小就代表有負環 */
    if (d[e[j].u] != INF && d[e[j].u] + e[j].w < d[e[j].v])
      return 0;
  return 1;                               /* 沒有負環，d[] 就是最短距離 */
}

/* 在 bellmanFord() 回傳 0 之後呼叫：把一個負環的頂點依前進方向放進 cyc[]，回傳環長 */
int findNegCycle(int cyc[]) {
  int x = -1;
  for (int j = 0; j < m && x == -1; j++)
    if (d[e[j].u] != INF && d[e[j].u] + e[j].w < d[e[j].v]) {
      pi[e[j].v] = e[j].u;                /* 這條邊還能 relax：記下前驅 */
      x = e[j].v;
    }
  if (x == -1) return 0;                  /* 沒有負環 */
  for (int i = 0; i < n; i++) x = pi[x];  /* 沿 pi 往回走 |V| 步，一定已經走進環裡 */
  int k = 0, y = x;
  do {                                    /* 從 x 繞一圈回到 x，收集環上的頂點 */
    cyc[k++] = y;
    y = pi[y];
  } while (y != x);
  for (int i = 0; i < k / 2; i++) {       /* pi 是往回指的，倒過來才是前進方向 */
    int t = cyc[i]; cyc[i] = cyc[k - 1 - i]; cyc[k - 1 - i] = t;
  }
  return k;
}

/* 差分約束：x[a[k]] - x[b[k]] <= c[k]（k = 0..K-1，變數 x[1..N]）。有解回傳 1，解放在 x[] */
int solveDifference(int N, int K, const int a[], const int b[], const int c[], int x[]) {
  n = N + 1;
  m = 0;
  for (int k = 0; k < K; k++)
    e[m++] = (Edge){b[k], a[k], c[k]};    /* x_a - x_b <= c  →  邊 b → a，權重 c */
  for (int i = 1; i <= N; i++)
    e[m++] = (Edge){0, i, 0};             /* 虛擬源點 v0 連到每個變數，權重 0 */
  if (!bellmanFord(0)) return 0;          /* 有負環：無解 */
  for (int i = 1; i <= N; i++) x[i] = d[i];
  return 1;
}

/* ---------------- 以下是測試 ---------------- */
void setGraph(int nv, int ne, const Edge *g) {
  n = nv;
  m = ne;
  for (int j = 0; j < ne; j++) e[j] = g[j];
}

void printDist(void) {
  for (int v = 0; v < n; v++) {
    if (d[v] == INF) printf(" %c:∞/-", name[v]);
    else printf(" %c:%d/%c", name[v], d[v], pi[v] < 0 ? '-' : name[pi[v]]);
  }
  printf("\n");
}

/* 逐輪印出 d/pi（照邊的順序，和頁面上的追蹤表一致） */
void trace(int s) {
  initSingleSource(s);
  printf("  init:");
  printDist();
  for (int i = 1; i <= n - 1; i++) {
    int changed = 0;
    for (int j = 0; j < m; j++)
      if (relax(e[j].u, e[j].v, e[j].w)) changed = 1;
    printf("  第%d輪:", i);
    printDist();
    if (!changed) break;
  }
}

int main(void) {
  enum { S, A, B, C, D, E, F, G };

  /* 1. 頁面範例：8 條邊，照這個順序 relax */
  Edge ex[] = { {A, C, 2}, {C, D, 3}, {B, A, -3}, {S, A, 5},
                {S, B, 4}, {B, D, 7}, {D, B, -1}, {A, D, 6} };
  setGraph(5, 8, ex);
  printf("[範例] 逐輪 d/pi：\n");
  trace(S);
  int ok = bellmanFord(S);
  printf("  無負環=%d 跑了 %d 輪\n", ok, passes);

  /* 2. 順序好（拓樸順序）與順序壞（倒過來） */
  Edge good[] = { {S, A, 2}, {S, C, 6}, {A, B, -1}, {A, D, 5}, {B, C, 3}, {C, D, -2} };
  Edge bad[6];
  for (int j = 0; j < 6; j++) bad[j] = good[5 - j];
  setGraph(5, 6, good);
  bellmanFord(S);
  printf("[順序好] 跑了 %d 輪:", passes);
  printDist();
  setGraph(5, 6, bad);
  bellmanFord(S);
  printf("[順序壞] 跑了 %d 輪:", passes);
  printDist();

  /* 3. 負環：A → B → C → A 權重 2 - 6 + 1 = -3 */
  Edge neg[] = { {S, A, 3}, {A, B, 2}, {B, C, -6}, {C, A, 1}, {C, D, 2}, {S, D, 4} };
  setGraph(5, 6, neg);
  ok = bellmanFord(S);
  printf("[負環] 無負環=%d 第%d輪後:", ok, passes);
  printDist();
  int cyc[MAXV], k = findNegCycle(cyc);
  printf("  負環：");
  for (int i = 0; i < k; i++) printf("%c → ", name[cyc[i]]);
  printf("%c\n", name[cyc[0]]);

  /* 4. 考古題：A→B 2, B→D 1, A→C -4, C→B 3（頂點 0..3 = A..D） */
  name = "ABCD";
  Edge q169[] = { {0, 1, 2}, {1, 3, 1}, {0, 2, -4}, {2, 1, 3} };
  setGraph(4, 4, q169);
  printf("[nycu-113-software-ii-2]\n");
  trace(0);

  /* 5. 考古題：字典序 AB, AD, BC, BF, CA, CD, CE, CF, DG, EG, FG, SA, SB */
  name = "SABCDEFG";
  Edge q180[] = { {A, B, 4}, {A, D, 11}, {B, C, 8}, {B, F, 11}, {C, A, 3}, {C, D, 2}, {C, E, 5},
                  {C, F, 1}, {D, G, 2}, {E, G, 1}, {F, G, 9}, {S, A, 3}, {S, B, 6} };
  setGraph(8, 13, q180);
  bellmanFord(S);
  printf("[nycu-115-software-1] 跑了 %d 輪（最後一輪沒有更新）:", passes);
  printDist();

  /* 6. 差分約束（考古題 ncku-111-software-16、ncku-113-software-15、nycu-111-software-32） */
  int x[MAXV];
  int a1[] = {1, 2, 4, 3, 5, 4, 1, 5}, b1[] = {3, 3, 5, 4, 1, 2, 2, 3}, c1[] = {1, -4, 2, 7, 5, 10, 2, -1};
  ok = solveDifference(5, 8, a1, b1, c1, x);
  printf("[ncku-111-software-16] 有解=%d x = (%d, %d, %d, %d, %d)\n", ok, x[1], x[2], x[3], x[4], x[5]);
  int c2[] = {1, 4, -2, 4, 3, -7, -2, 1};
  ok = solveDifference(5, 8, a1, b1, c2, x);
  printf("[ncku-113-software-15] 有解=%d x = (%d, %d, %d, %d, %d)\n", ok, x[1], x[2], x[3], x[4], x[5]);

  /* 7. 頁面的差分約束例子：x1-x2<=3, x2-x3<=-2, x3-x1<=-2（環總和 -1 → 無解），把 -2 改成 -1 就有解 */
  int a3[] = {1, 2, 3}, b3[] = {2, 3, 1}, c3[] = {3, -2, -2};
  ok = solveDifference(3, 3, a3, b3, c3, x);
  printf("[無解例] 有解=%d", ok);
  name = "0123";
  k = findNegCycle(cyc);
  printf(" 負環：");
  for (int i = 0; i < k; i++) printf("v%c → ", name[cyc[i]]);
  printf("v%c\n", name[cyc[0]]);
  c3[2] = -1;
  ok = solveDifference(3, 3, a3, b3, c3, x);
  printf("[有解例] 有解=%d x = (%d, %d, %d)\n", ok, x[1], x[2], x[3]);
  return 0;
}
