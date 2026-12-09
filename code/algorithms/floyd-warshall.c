/* Floyd-Warshall 演算法：所有點對最短路徑、路徑重建、負環偵測、遞移閉包
   頂點在程式內部用 0..n-1，印出時加 1（對應頁面上的 1..n）。
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined floyd-warshall.c */
#include <stdio.h>

#define MAXN 10
#define INF 1000000000   /* 代表 ∞：沒有邊、或還不知道怎麼走到 */
#define NIL -1           /* 沒有前一站 */

int n;
int w[MAXN][MAXN];       /* 輸入的邊權矩陣 W：沒有邊是 INF */
int d[MAXN][MAXN];       /* 距離矩陣 D：就地從 D(0) 更新到 D(n) */
int pi[MAXN][MAXN];      /* 前驅矩陣 Π：i 到 j 的最短路徑上，j 的前一站 */
int t[MAXN][MAXN];       /* 遞移閉包 T：1 表示 i 走得到 j */

void initFW(void) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      d[i][j] = (i == j) ? 0 : w[i][j];                 /* D(0) = W，對角線 0 */
      pi[i][j] = (i != j && w[i][j] != INF) ? i : NIL;  /* 有邊 i→j：j 的前一站是 i */
    }
}

void floydWarshall(void) {
  for (int k = 0; k < n; k++)              /* 第 k 輪：多允許 k 當中繼點 */
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++)
        if (d[i][k] != INF && d[k][j] != INF &&
            d[i][k] + d[k][j] < d[i][j]) { /* 先到 k 再到 j 比較短 */
          d[i][j] = d[i][k] + d[k][j];
          pi[i][j] = pi[k][j];             /* j 的前一站改成 k⇝j 那段的前一站 */
        }
}

int hasNegCycle(void) {
  for (int i = 0; i < n; i++)
    if (d[i][i] < 0) return 1;             /* 對角線變負：i 在某個負環上 */
  return 0;
}

void printPath(int i, int j) {
  if (i == j) printf("%d", i + 1);
  else if (pi[i][j] == NIL) printf("（%d 走不到 %d）", i + 1, j + 1);
  else {
    printPath(i, pi[i][j]);                /* 先印 i 到 j 的前一站 */
    printf(" → %d", j + 1);
  }
}

void transitiveClosure(void) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      t[i][j] = (w[i][j] != INF);          /* T(0)：有邊 i→j 才是 1 */
  for (int k = 0; k < n; k++)
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++)
        t[i][j] = t[i][j] || (t[i][k] && t[k][j]);   /* 經過 k 也走得到 */
}

void floydWrongOrder(void) {               /* 錯誤示範：k 放在最內層 */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      for (int k = 0; k < n; k++)
        if (d[i][k] != INF && d[k][j] != INF && d[i][k] + d[k][j] < d[i][j])
          d[i][j] = d[i][k] + d[k][j];
}

/* ---------------- 測試 ---------------- */
static void setGraph(int nn, int m, const int e[][3]) {
  n = nn;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) w[i][j] = INF;
  for (int k = 0; k < m; k++) w[e[k][0] - 1][e[k][1] - 1] = e[k][2];
}

static void printD(const char *title) {
  printf("%s\n", title);
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) {
      if (d[i][j] == INF) printf("   ∞");
      else printf("%4d", d[i][j]);
    }
    printf("\n");
  }
}

static int fails = 0;
static void expect(int cond, const char *msg) {
  if (!cond) { printf("FAIL: %s\n", msg); fails++; }
}

int main(void) {
  /* 頁面上的例子：1→2 4, 2→3 −2, 2→4 6, 3→4 3, 3→1 7, 4→1 2 */
  const int ex[][3] = {{1, 2, 4}, {2, 3, -2}, {2, 4, 6}, {3, 4, 3}, {3, 1, 7}, {4, 1, 2}};
  setGraph(4, 6, ex);
  initFW();
  printD("D(0)");
  floydWarshall();
  printD("D(4)");
  const int ans[4][4] = {{0, 4, 2, 5}, {3, 0, -2, 1}, {5, 9, 0, 3}, {2, 6, 4, 0}};
  for (int i = 0; i < 4; i++)
    for (int j = 0; j < 4; j++) expect(d[i][j] == ans[i][j], "例子 D(4)");
  expect(!hasNegCycle(), "例子沒有負環");
  printf("3 到 2 的路徑：");
  printPath(2, 1);
  printf("\n");
  expect(pi[2][1] == 0 && pi[2][0] == 3 && pi[2][3] == 2, "例子 Π 第 3 列");

  /* 成大 110：各點到 5 的距離總和 = −13 */
  const int nk[][3] = {{2, 1, 1}, {3, 2, 2}, {4, 1, -4}, {2, 4, 2}, {1, 5, -1},
                       {5, 2, 7}, {4, 5, 3}, {6, 2, 5}, {6, 3, 10}, {3, 6, -8}};
  setGraph(6, 10, nk);
  initFW();
  floydWarshall();
  int sum = 0;
  for (int i = 0; i < 6; i++)
    if (i != 4) sum += d[i][4];
  printf("成大 110：總和 = %d\n", sum);
  expect(sum == -13, "成大 110 總和");

  /* 成大 115：A=1, B=2, C=3, D=4；D 到 B 最短 2，路徑 D→A→C→B */
  const int sat[][3] = {{1, 2, 10}, {1, 3, -5}, {3, 2, 4}, {2, 4, 5}, {4, 3, 2}, {4, 1, 3}};
  setGraph(4, 6, sat);
  initFW();
  floydWarshall();
  printf("成大 115：d(D,B) = %d，路徑 ", d[3][1]);
  printPath(3, 1);
  printf("\n");
  expect(d[3][1] == 2 && pi[3][1] == 2 && pi[3][2] == 0, "成大 115");

  /* 負環：1→2 1, 2→3 −4, 3→1 2（環總和 −1） */
  const int neg[][3] = {{1, 2, 1}, {2, 3, -4}, {3, 1, 2}, {3, 4, 5}};
  setGraph(4, 4, neg);
  initFW();
  floydWarshall();
  printD("負環 D(4)");
  expect(hasNegCycle(), "負環要偵測到");
  expect(d[3][3] == 0, "4 不在環上，d44 = 0");

  /* 遞移閉包 */
  const int tc[][3] = {{1, 2, 1}, {2, 3, 1}, {3, 1, 1}, {3, 4, 1}};
  setGraph(4, 4, tc);
  transitiveClosure();
  printf("遞移閉包：\n");
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) printf("%d ", t[i][j]);
    printf("\n");
  }
  for (int i = 0; i < 3; i++)
    for (int j = 0; j < 4; j++) expect(t[i][j] == 1, "1..3 走得到所有點");
  for (int j = 0; j < 4; j++) expect(t[3][j] == 0, "4 沒有出邊");

  /* 錯誤的迴圈順序：鏈 1→4→3→2 */
  const int ch[][3] = {{1, 4, 2}, {4, 3, 1}, {3, 2, 3}};
  setGraph(4, 3, ch);
  initFW();
  floydWrongOrder();
  printf("k 放最內層：d(1,2) = %s\n", d[0][1] == INF ? "∞（錯）" : "有值");
  expect(d[0][1] == INF, "錯誤順序算不出 1→2");
  initFW();
  floydWarshall();
  expect(d[0][1] == 6, "正確順序 d(1,2) = 6");

  printf(fails ? "有 %d 項失敗\n" : "全部通過\n", fails);
  return fails != 0;
}
