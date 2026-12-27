/* =====================================================================
   Probabilistic Analysis and Randomized Algorithms（機率分析與隨機化演算法）
   - randomizedQuicksort：隨機選 pivot 的 quicksort（Lomuto partition），計算比較次數
   - hireAssistant：hiring problem，計算雇用次數
   - fisherYates / naiveShuffle：正確與錯誤的隨機排列
   - randomizedSelect：期望 O(n) 找第 k 小
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined randomized-quicksort.c -lm
   ===================================================================== */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

#define MAXN 64

void swap(int *x, int *y) { int t = *x; *x = *y; *y = t; }

/* 回傳 lo..hi 之間均勻的整數（rand() % m 有一點點偏差，教學用可忽略） */
int randomRange(int lo, int hi) {
  return lo + rand() % (hi - lo + 1);
}

/* ---------- Randomized Quicksort ---------- */
int randomizedPartition(int a[], int lo, int hi, long *cmp) {
  int r = randomRange(lo, hi);          /* 隨機挑一個位置當 pivot */
  swap(&a[r], &a[hi]);                  /* 換到最右邊，之後照 Lomuto 做 */
  int pivot = a[hi], i = lo - 1;        /* a[lo..i] 是 ≤ pivot 區 */
  for (int j = lo; j < hi; j++) {
    (*cmp)++;                           /* 每個元素只和 pivot 比一次 */
    if (a[j] <= pivot) {
      i++;
      swap(&a[i], &a[j]);
    }
  }
  swap(&a[i + 1], &a[hi]);              /* pivot 歸位 */
  return i + 1;
}

void randomizedQuicksort(int a[], int lo, int hi, long *cmp) {
  if (lo < hi) {
    int p = randomizedPartition(a, lo, hi, cmp);
    randomizedQuicksort(a, lo, p - 1, cmp);
    randomizedQuicksort(a, p + 1, hi, cmp);
  }
}

/* 期望比較次數（n 個相異元素）：Σ 2/(j−i+1) = 2(n+1)H(n) − 4n */
double harmonic(int n) {
  double h = 0;
  for (int k = 1; k <= n; k++) h += 1.0 / k;
  return h;
}

double expectedComparisons(int n) {
  return 2.0 * (n + 1) * harmonic(n) - 4.0 * n;
}

/* ---------- Hiring Problem ---------- */
int hireAssistant(const int quality[], int n) {
  int best = 0, hires = 0;              /* best = 0：一開始沒有人（虛擬的最差候選人） */
  for (int i = 0; i < n; i++) {
    if (quality[i] > best) {            /* 比目前雇用的人好 → 雇用（指示變數 X_i = 1） */
      best = quality[i];
      hires++;
    }
  }
  return hires;
}

/* ---------- 隨機排列 ---------- */
void fisherYates(int a[], int n) {
  for (int i = 0; i < n; i++) {
    int r = randomRange(i, n - 1);      /* 只從還沒定案的 a[i..n−1] 挑 */
    swap(&a[i], &a[r]);
  }
}

void naiveShuffle(int a[], int n) {     /* 錯誤示範：每個位置都和「任意」位置交換 */
  for (int i = 0; i < n; i++) {
    int r = randomRange(0, n - 1);      /* n^n 種結果，不是 n! 的倍數 → 不均勻 */
    swap(&a[i], &a[r]);
  }
}

/* ---------- Randomized Select：第 k 小（k 從 1 開始） ---------- */
int randomizedSelect(int a[], int lo, int hi, int k, long *cmp) {
  if (lo == hi) return a[lo];
  int p = randomizedPartition(a, lo, hi, cmp);
  int rank = p - lo + 1;                /* pivot 是這段的第 rank 小 */
  if (k == rank) return a[p];
  if (k < rank) return randomizedSelect(a, lo, p - 1, k, cmp);
  return randomizedSelect(a, p + 1, hi, k - rank, cmp);
}

/* =====================================================================
   以下為測試
   ===================================================================== */
static int isSorted(const int a[], int n) {
  for (int i = 1; i < n; i++) if (a[i - 1] > a[i]) return 0;
  return 1;
}

static int cmpInt(const void *x, const void *y) {
  int a = *(const int *)x, b = *(const int *)y;
  return (a > b) - (a < b);
}

/* 依序列舉 naiveShuffle / fisherYates 在 n = 3 時所有亂數結果，數每種排列出現幾次 */
static int permIndex(const int a[]) {   /* 3 個元素的排列編號 0..5（字典序） */
  static const int P[6][3] = { {1,2,3}, {1,3,2}, {2,1,3}, {2,3,1}, {3,1,2}, {3,2,1} };
  for (int k = 0; k < 6; k++)
    if (a[0] == P[k][0] && a[1] == P[k][1] && a[2] == P[k][2]) return k;
  return -1;
}

static void enumerateShuffles(void) {
  int naive[6] = {0}, fy[6] = {0};
  for (int r0 = 0; r0 < 3; r0++)
    for (int r1 = 0; r1 < 3; r1++)
      for (int r2 = 0; r2 < 3; r2++) {
        int a[3] = {1, 2, 3};
        int r[3] = {r0, r1, r2};
        for (int i = 0; i < 3; i++) swap(&a[i], &a[r[i]]);
        naive[permIndex(a)]++;
      }
  for (int r0 = 0; r0 < 3; r0++)
    for (int r1 = 1; r1 < 3; r1++) {
      int a[3] = {1, 2, 3};
      swap(&a[0], &a[r0]);
      swap(&a[1], &a[r1]);
      fy[permIndex(a)]++;               /* i = 2 時只能和自己換 */
    }
  printf("n = 3 的排列 123 132 213 231 312 321\n");
  printf("  naive（共 27 種）：");
  for (int k = 0; k < 6; k++) printf(" %d", naive[k]);
  printf("\n  Fisher-Yates（共 6 種）：");
  for (int k = 0; k < 6; k++) printf(" %d", fy[k]);
  printf("\n");
}

/* 列舉 n 個相異元素的所有隨機 pivot 選擇，算出精確的期望比較次數（遞迴式） */
static double exactExpected(int n) {
  double E[MAXN + 1];
  E[0] = E[1] = 0;
  for (int m = 2; m <= n; m++) {
    double s = 0;
    for (int k = 1; k <= m; k++) s += E[k - 1] + E[m - k];
    E[m] = (m - 1) + s / m;             /* E[C(m)] = m − 1 + (1/m) Σ (E[C(k−1)] + E[C(m−k)]) */
  }
  return E[n];
}

int main(void) {
  srand(12345);

  /* 1. 排序正確性 + 比較次數平均 */
  int ns[] = {4, 8, 10, 50};
  for (int t = 0; t < 4; t++) {
    int n = ns[t];
    double total = 0;
    long worst = 0;
    const int RUNS = 20000;
    for (int run = 0; run < RUNS; run++) {
      int a[MAXN], b[MAXN];
      for (int i = 0; i < n; i++) a[i] = b[i] = i + 1;   /* 已排序的輸入：固定 pivot 的最壞情況 */
      long cmp = 0;
      randomizedQuicksort(a, 0, n - 1, &cmp);
      if (!isSorted(a, n) || memcmp(a, b, sizeof(int) * n) != 0) { printf("排序錯誤\n"); return 1; }
      total += cmp;
      if (cmp > worst) worst = cmp;
    }
    printf("n = %2d：平均比較 %.3f，公式 2(n+1)H(n) − 4n = %.3f，遞迴式 %.3f，最多 %ld（最壞 %d）\n",
           n, total / RUNS, expectedComparisons(n), exactExpected(n), worst, n * (n - 1) / 2);
  }
  printf("1.39 n log2 n（n = 1000）= %.0f，公式 = %.0f\n", 1.386 * 1000 * log2(1000.0), expectedComparisons(1000));

  /* 2. 有重複元素：Lomuto 全部相同時一定是最壞 */
  {
    int a[8] = {5, 5, 5, 5, 5, 5, 5, 5};
    long cmp = 0;
    randomizedQuicksort(a, 0, 7, &cmp);
    printf("全部相同 n = 8：比較 %ld 次（= n(n−1)/2 = 28）\n", cmp);
  }

  /* 3. 最壞情況機率 2^(n−1)/n! */
  for (int n = 5; n <= 20; n += 5) {
    double p = 1;
    for (int m = 2; m <= n; m++) p *= 2.0 / m;
    printf("n = %2d：比較次數 = n(n−1)/2 的機率 %.3g\n", n, p);
  }

  /* 4. Hiring problem */
  {
    int n = 10, q[MAXN];
    double total = 0;
    const int RUNS = 100000;
    for (int run = 0; run < RUNS; run++) {
      for (int i = 0; i < n; i++) q[i] = i + 1;
      fisherYates(q, n);
      total += hireAssistant(q, n);
    }
    printf("hiring n = 10：平均雇用 %.4f，H(10) = %.4f\n", total / RUNS, harmonic(10));
    int inc[5] = {1, 2, 3, 4, 5}, dec[5] = {5, 4, 3, 2, 1}, ex[8] = {3, 1, 5, 2, 7, 4, 8, 6};
    printf("遞增 → %d 次，遞減 → %d 次，3 1 5 2 7 4 8 6 → %d 次\n",
           hireAssistant(inc, 5), hireAssistant(dec, 5), hireAssistant(ex, 8));
    printf("H(1000) = %.4f，ln 1000 = %.4f\n", harmonic(1000), log(1000.0));
  }

  /* 5. 隨機排列 */
  enumerateShuffles();
  {
    int a[5] = {1, 2, 3, 4, 5}, b[5] = {1, 2, 3, 4, 5};
    fisherYates(a, 5);
    naiveShuffle(b, 5);
    qsort(a, 5, sizeof(int), cmpInt);
    qsort(b, 5, sizeof(int), cmpInt);
    printf("洗牌後仍是 1..5 的排列：%s\n", (a[0] == 1 && a[4] == 5 && b[0] == 1 && b[4] == 5) ? "是" : "否");
  }

  /* 6. Randomized select */
  {
    int n = 10;
    for (int k = 1; k <= n; k++) {
      int a[10] = {38, 81, 22, 48, 13, 69, 93, 14, 45, 58}, s[10];
      memcpy(s, a, sizeof a);
      qsort(s, n, sizeof(int), cmpInt);
      long cmp = 0;
      int v = randomizedSelect(a, 0, n - 1, k, &cmp);
      if (v != s[k - 1]) { printf("select 錯誤\n"); return 1; }
    }
    printf("randomizedSelect：k = 1..10 全部正確\n");
  }

  /* 7. 生日問題 */
  {
    double pNo = 1;
    int k = 0;
    while (pNo > 0.5) { pNo *= (365.0 - k) / 365.0; k++; }
    printf("生日問題：%d 人時至少兩人同天的機率 = %.4f\n", k, 1 - pNo);
    printf("k = 28：期望同天的配對數 = %.4f\n", 28.0 * 27 / (2 * 365));
  }
  return 0;
}
