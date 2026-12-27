/* Counting Sort and Bucket Sort 計數排序與桶排序：演算法科的分析觀點
 * - bucketSort()：[0, 1) 的實數分到 n 個 bucket，各自 insertion sort，再依序串接
 * - radixCost() / chooseRadixBits()：b 位元整數每趟取 r 位元時的成本與最佳 r
 * - main()：正確性測試、均勻與偏斜分布下 Σ n_i² 的平均、radix 成本表
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined linear-time-sorting.c -lm
 */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

/* x 屬於第幾個 bucket：⌊n·x⌋；浮點誤差讓 n·x 算成 n 時，放進最後一個 */
int bucketOf(double x, int n) {
  int k = (int)(n * x);
  return k < n ? k : n - 1;
}

/* 對 a[lo..hi-1] 做 insertion sort，cmp 累計比較次數 */
void insertionSortRange(double a[], int lo, int hi, long *cmp) {
  for (int i = lo + 1; i < hi; i++) {
    double key = a[i];
    int j = i - 1;
    while (j >= lo) {
      (*cmp)++;                              /* 比一次 a[j] 和 key */
      if (a[j] <= key) break;                /* 相等不往後挪，所以穩定 */
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
}

/* 輸入是 [0, 1) 的 n 個實數；bucket i 收 [i/n, (i+1)/n) 的值 */
void bucketSort(double a[], int n, long *cmp) {
  int *start = calloc(n + 1, sizeof(int));   /* bucket i 佔 b[start[i] .. start[i+1]-1] */
  int *next = malloc(sizeof(int) * n);
  double *b = malloc(sizeof(double) * n);
  for (int i = 0; i < n; i++)
    start[bucketOf(a[i], n) + 1]++;          /* 先數每個 bucket 有幾個 */
  for (int i = 0; i < n; i++)
    start[i + 1] += start[i];                /* 累加成每個 bucket 的起點 */
  for (int i = 0; i < n; i++)
    next[i] = start[i];
  for (int i = 0; i < n; i++) {              /* 分配：接在自己 bucket 的尾端 */
    int bi = bucketOf(a[i], n);
    b[next[bi]++] = a[i];
  }
  for (int i = 0; i < n; i++)                /* 每個 bucket 各自 insertion sort */
    insertionSortRange(b, start[i], start[i + 1], cmp);
  for (int i = 0; i < n; i++)                /* bucket 0, 1, ..., n-1 依序串起來 */
    a[i] = b[i];
  free(start);
  free(next);
  free(b);
}

/* n 個 b 位元整數，每趟取 r 位元（基數 2^r）：⌈b/r⌉ 趟 × 每趟 n + 2^r */
double radixCost(double n, int b, int r) {
  int passes = (b + r - 1) / r;
  return passes * (n + pow(2.0, r));
}

/* 分析用的選法：b < ⌊lg n⌋ 時一趟做完（r = b），否則 r = ⌊lg n⌋ */
int chooseRadixBits(double n, int b) {
  int lg = (int)floor(log2(n));
  if (lg < 1) lg = 1;
  return b < lg ? b : lg;
}

/* ---------------- 以下是測試 ---------------- */

static unsigned long long rngState = 88172645463325252ULL;
static double uniform01(void) {                /* xorshift64*，回傳 [0, 1) */
  rngState ^= rngState >> 12;
  rngState ^= rngState << 25;
  rngState ^= rngState >> 27;
  return (double)((rngState * 2685821657736338717ULL) >> 11) / 9007199254740992.0;
}

static int isSorted(const double a[], int n) {
  for (int i = 1; i < n; i++)
    if (a[i - 1] > a[i]) return 0;
  return 1;
}

static long sumSquares(const double a[], int n) {
  int *cnt = calloc(n, sizeof(int));
  long s = 0;
  for (int i = 0; i < n; i++) cnt[bucketOf(a[i], n)]++;
  for (int i = 0; i < n; i++) s += (long)cnt[i] * cnt[i];
  free(cnt);
  return s;
}

/* 跑 trials 次，回傳 Σ n_i² 與比較次數的平均；skew = 1 時 x = u³ */
static void experiment(int n, int trials, int skew, double *avgSq, double *avgCmp) {
  double *a = malloc(sizeof(double) * n);
  double sq = 0, cm = 0;
  for (int t = 0; t < trials; t++) {
    for (int i = 0; i < n; i++) {
      double u = uniform01();
      a[i] = skew ? u * u * u : u;
    }
    sq += sumSquares(a, n);
    long cmp = 0;
    bucketSort(a, n, &cmp);
    if (!isSorted(a, n)) printf("ERROR: not sorted\n");
    cm += cmp;
  }
  *avgSq = sq / trials;
  *avgCmp = cm / trials;
  free(a);
}

int main(void) {
  /* 1. 頁面上的例子 */
  double ex[] = {0.42, 0.07, 0.91, 0.39, 0.58, 0.35, 0.86, 0.14, 0.81, 0.33};
  int n = 10;
  printf("example sum n_i^2 = %ld\n", sumSquares(ex, n));
  long cmp = 0;
  bucketSort(ex, n, &cmp);
  printf("sorted:");
  for (int i = 0; i < n; i++) printf(" %.2f", ex[i]);
  printf("\ncomparisons = %ld, sorted = %d\n", cmp, isSorted(ex, n));

  /* 全部擠在同一個 bucket：最壞情況 */
  double bad[] = {0.09, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03, 0.02, 0.01, 0.00};
  cmp = 0;
  printf("bad sum n_i^2 = %ld\n", sumSquares(bad, n));
  bucketSort(bad, n, &cmp);
  printf("bad comparisons = %ld (n(n-1)/2 = %d), sorted = %d\n", cmp, n * (n - 1) / 2, isSorted(bad, n));

  /* 邊界：n = 1、接近 1 的值 */
  double one[] = {0.5};
  cmp = 0;
  bucketSort(one, 1, &cmp);
  double edge[] = {0.9999999999999999, 0.0, 0.5};
  cmp = 0;
  bucketSort(edge, 3, &cmp);
  printf("edge sorted = %d, bucketOf(0.9999999999999999, 3) = %d\n", isSorted(edge, 3), bucketOf(0.9999999999999999, 3));

  /* 2. 均勻與偏斜分布：平均 Σ n_i² 對照 2n − 1 */
  int ns[] = {10, 100, 1000};
  for (int k = 0; k < 3; k++) {
    double sqU, cmU, sqS, cmS;
    experiment(ns[k], 2000, 0, &sqU, &cmU);
    experiment(ns[k], 2000, 1, &sqS, &cmS);
    printf("n=%4d uniform: avg sum=%.2f (2n-1=%d) cmp=%.2f | skew u^3: avg sum=%.2f cmp=%.2f\n",
           ns[k], sqU, 2 * ns[k] - 1, cmU, sqS, cmS);
  }

  /* 3. radix sort：b 位元、每趟 r 位元的成本 */
  double nn = 1 << 16;
  int b = 64;
  printf("n = 2^16, b = 64\n");
  for (int r = 1; r <= 24; r++)
    printf("  r=%2d passes=%2d cost=%.0f\n", r, (b + r - 1) / r, radixCost(nn, b, r));
  printf("chooseRadixBits(2^16, 64) = %d, (2^16, 8) = %d, (2^20, 64) = %d\n",
         chooseRadixBits(nn, 64), chooseRadixBits(nn, 8), chooseRadixBits(1 << 20, 64));
  return 0;
}
