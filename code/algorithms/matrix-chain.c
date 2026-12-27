/* Matrix-Chain Multiplication（矩陣鏈乘法）
   A_i 是 p[i-1] x p[i]（i = 1..n），求 A_1 A_2 ... A_n 最少要幾次純量乘法、要怎麼加括號。
   m[i][j] = 0                                                         （i == j）
   m[i][j] = min over i <= k < j of ( m[i][k] + m[k+1][j] + p[i-1]*p[k]*p[j] )
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined matrix-chain.c */
#include <stdio.h>
#include <limits.h>
#include <assert.h>

#define MAXN 20
#define INF LONG_MAX                           /* 代表「還沒算」或「無限大」 */

long m[MAXN + 1][MAXN + 1];                    /* m[i][j]：A_i..A_j 的最少乘法次數 */
int s[MAXN + 1][MAXN + 1];                     /* s[i][j]：最佳解最外層在 A_k 和 A_k+1 之間切開 */
long calls;                                    /* 統計函式被呼叫幾次 */

/* ---------- Bottom-up：依鏈長 l 由短到長填表，Θ(n^3) ---------- */
long matrixChainOrder(const int p[], int n) {
  for (int i = 1; i <= n; i++) m[i][i] = 0;    /* 只有一個矩陣：不用乘 */
  for (int l = 2; l <= n; l++)                 /* l：鏈長 */
    for (int i = 1; i <= n - l + 1; i++) {
      int j = i + l - 1;
      m[i][j] = INF;
      for (int k = i; k < j; k++) {            /* 在 A_k 和 A_k+1 之間切開 */
        long q = m[i][k] + m[k + 1][j] + (long)p[i - 1] * p[k] * p[j];
        if (q < m[i][j]) {
          m[i][j] = q;
          s[i][j] = k;                         /* 記下最佳切點 */
        }
      }
    }
  return m[1][n];
}

/* ---------- 依 s 表遞迴印出最佳括號 ---------- */
void printOptimalParens(int i, int j) {
  if (i == j) {
    printf("A%d", i);
    return;
  }
  printf("(");
  printOptimalParens(i, s[i][j]);              /* 左半 A_i..A_k */
  printOptimalParens(s[i][j] + 1, j);          /* 右半 A_k+1..A_j */
  printf(")");
}

/* ---------- Top-down：記憶化遞迴，Θ(n^3) ---------- */
long lookupChain(const int p[], int i, int j) {
  calls++;
  if (m[i][j] != INF) return m[i][j];          /* 算過了，直接查表 */
  if (i == j) m[i][j] = 0;
  else
    for (int k = i; k < j; k++) {
      long q = lookupChain(p, i, k) + lookupChain(p, k + 1, j)
               + (long)p[i - 1] * p[k] * p[j];
      if (q < m[i][j]) {
        m[i][j] = q;
        s[i][j] = k;
      }
    }
  return m[i][j];
}
long memoizedMatrixChain(const int p[], int n) {
  for (int i = 1; i <= n; i++)
    for (int j = i; j <= n; j++) m[i][j] = INF;   /* INF 表示還沒算過 */
  return lookupChain(p, 1, n);
}

/* ---------- 暴力遞迴：不存表，指數時間 ---------- */
long recursiveChain(const int p[], int i, int j) {
  calls++;
  if (i == j) return 0;
  long best = INF;
  for (int k = i; k < j; k++) {
    long q = recursiveChain(p, i, k) + recursiveChain(p, k + 1, j)
             + (long)p[i - 1] * p[k] * p[j];
    if (q < best) best = q;
  }
  return best;
}

/* ---------- 括號方式個數 P(n) = Catalan 數 C(n-1) ---------- */
long countParens(int n) {
  long P[MAXN + 1];
  P[1] = 1;                                    /* 一個矩陣：只有一種 */
  for (int x = 2; x <= n; x++) {
    P[x] = 0;
    for (int k = 1; k < x; k++) P[x] += P[k] * P[x - k];   /* 最外層切在第 k 個之後 */
  }
  return P[n];
}

/* ---------- 對照：從左到右依序相乘 ((A1 A2) A3) ... ---------- */
long leftToRight(const int p[], int n) {
  long cost = 0;
  for (int k = 2; k <= n; k++) cost += (long)p[0] * p[k - 1] * p[k];
  return cost;
}

/* 內層迴圈（試一個 k）總共執行幾次：用來驗證 (n^3 - n) / 6 */
long innerCount(int n) {
  long c = 0;
  for (int l = 2; l <= n; l++)
    for (int i = 1; i <= n - l + 1; i++) c += l - 1;
  return c;
}

static void run(const char *name, const int p[], int n) {
  long a = matrixChainOrder(p, n);
  printf("%s: n = %d, min = %ld, 由左到右 = %ld, 最佳括號 = ", name, n, a, leftToRight(p, n));
  printOptimalParens(1, n);
  printf("\n");
  for (int l = 2; l <= n; l++)
    for (int i = 1; i <= n - l + 1; i++)
      printf("  m[%d][%d] = %ld, s = %d\n", i, i + l - 1, m[i][i + l - 1], s[i][i + l - 1]);
  calls = 0;
  long b = memoizedMatrixChain(p, n);
  long mc = calls;
  calls = 0;
  long c = recursiveChain(p, 1, n);
  printf("  memo = %ld（%ld 次呼叫），暴力 = %ld（%ld 次呼叫）\n", b, mc, c, calls);
  assert(a == b && b == c);
  assert(mc == 1 + ((long)n * n * n - n) / 3);
}

int main(void) {
  int p0[] = {4, 40, 5, 50};                   /* 3 個矩陣：兩種括號差 10 倍 */
  run("三個矩陣", p0, 3);
  assert(m[1][3] == 1800 && leftToRight(p0, 3) == 1800);

  int p1[] = {10, 15, 12, 3, 6};               /* 頁面主例子 */
  run("主例子", p1, 4);
  assert(m[1][4] == 1170 && s[1][4] == 3 && s[1][3] == 1);

  int p2[] = {13, 12, 30, 15, 18};             /* 中央 113 */
  run("ncu-113", p2, 4);
  assert(m[1][4] == 11250);

  int p3[] = {30, 35, 15, 5, 10, 20, 25};      /* 台大 111 */
  run("ntu-111", p3, 6);
  assert(m[2][5] == 7125);

  int p4[] = {3, 50, 5, 12, 6, 10, 1};         /* 成大 113：神經網路 */
  run("ncku-113", p4, 6);
  assert(m[1][6] == 592);

  int p5[] = {1, 2, 3, 10};                    /* 切在最小維度的反例 */
  run("最小維度反例", p5, 3);
  assert(m[1][3] == 36);

  for (int n = 1; n <= 10; n++)
    printf("P(%d) = %ld, inner(%d) = %ld\n", n, countParens(n), n, innerCount(n));
  assert(countParens(5) == 14 && countParens(6) == 42 && countParens(10) == 4862);
  for (int n = 1; n <= 15; n++) assert(innerCount(n) == ((long)n * n * n - n) / 6);
  printf("all tests passed\n");
  return 0;
}
