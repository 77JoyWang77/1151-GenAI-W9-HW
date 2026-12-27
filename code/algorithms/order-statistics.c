/* Order Statistics 順序統計量與選擇演算法
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined order-statistics.c -o os
 * 內容：同時找最小與最大（成對比較）、錦標賽法找第二小、
 *       RANDOMIZED-SELECT、SELECT（median of medians）、前 k 小
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXN 1024

static void swap(int *x, int *y) { int t = *x; *x = *y; *y = t; }

/* ---------- 同時找最小與最大：每對只比 3 次 ---------- */
void minMax(const int a[], int n, int *mn, int *mx, long *cmp) {
  int i;
  if (n % 2 == 1) {                     /* n 奇數：第一個同時當 min 和 max */
    *mn = *mx = a[0];
    i = 1;
  } else {                              /* n 偶數：前兩個比 1 次決定初值 */
    (*cmp)++;
    if (a[0] < a[1]) { *mn = a[0]; *mx = a[1]; }
    else             { *mn = a[1]; *mx = a[0]; }
    i = 2;
  }
  for (; i + 1 < n; i += 2) {           /* 剩下的兩兩一組 */
    int small = a[i], big = a[i + 1];
    (*cmp)++;
    if (small > big) swap(&small, &big); /* 第 1 次：組內先比 */
    (*cmp)++;
    if (small < *mn) *mn = small;       /* 第 2 次：小的只和 min 比 */
    (*cmp)++;
    if (big > *mx) *mx = big;           /* 第 3 次：大的只和 max 比 */
  }
}

/* 對照：直接做法，先找 min 再找 max，共 2(n - 1) 次 */
void minMaxNaive(const int a[], int n, int *mn, int *mx, long *cmp) {
  *mn = *mx = a[0];
  for (int i = 1; i < n; i++) {
    (*cmp)++;
    if (a[i] < *mn) *mn = a[i];         /* 每個元素和 min 比一次 */
    (*cmp)++;
    if (a[i] > *mx) *mx = a[i];         /* 再和 max 比一次 */
  }
}

/* ---------- 錦標賽法找第二小：n + ceil(lg n) - 2 次 ---------- */
/* beat[w] 記錄「直接輸給 w 的人」；第二小一定直接輸給冠軍 */
int secondSmallest(const int a[], int n, long *cmp) {
  static int beat[MAXN][16], nb[MAXN];
  int alive[MAXN], m = n;
  for (int k = 0; k < n; k++) { alive[k] = k; nb[k] = 0; }
  while (m > 1) {                       /* 一輪：兩兩比賽，勝者晉級 */
    int next = 0;
    for (int k = 0; k + 1 < m; k += 2) {
      int p = alive[k], q = alive[k + 1];
      (*cmp)++;
      int w = a[p] < a[q] ? p : q, l = (w == p) ? q : p;
      beat[w][nb[w]++] = l;
      alive[next++] = w;
    }
    if (m % 2 == 1) alive[next++] = alive[m - 1];   /* 落單的直接晉級 */
    m = next;
  }
  int champ = alive[0], second = beat[champ][0];
  for (int k = 1; k < nb[champ]; k++) { /* 冠軍打敗過的人裡找最小 */
    (*cmp)++;
    if (a[beat[champ][k]] < a[second]) second = beat[champ][k];
  }
  return a[second];
}

/* ---------- Lomuto partition（pivot 已放在 a[hi]） ---------- */
int partition(int a[], int lo, int hi, long *cmp) {
  int pivot = a[hi], i = lo - 1;
  for (int j = lo; j < hi; j++) {
    (*cmp)++;
    if (a[j] <= pivot) swap(&a[++i], &a[j]);
  }
  swap(&a[i + 1], &a[hi]);
  return i + 1;
}

/* ---------- RANDOMIZED-SELECT：期望 Θ(n)、最壞 Θ(n²) ---------- */
int randomizedSelect(int a[], int lo, int hi, int i, long *cmp) {
  if (lo == hi) return a[lo];
  swap(&a[lo + rand() % (hi - lo + 1)], &a[hi]);   /* 隨機 pivot */
  int q = partition(a, lo, hi, cmp);
  int k = q - lo + 1;                   /* pivot 是這段的第 k 小 */
  if (i == k) return a[q];
  if (i < k) return randomizedSelect(a, lo, q - 1, i, cmp);
  return randomizedSelect(a, q + 1, hi, i - k, cmp);
}

/* ---------- SELECT（median of medians）：最壞 Θ(n) ---------- */
void insertionSort(int a[], int lo, int hi, long *cmp) {
  for (int j = lo + 1; j <= hi; j++) {
    int key = a[j], k = j - 1;
    while (k >= lo && ((*cmp)++, a[k] > key)) { a[k + 1] = a[k]; k--; }
    a[k + 1] = key;
  }
}

int select(int a[], int lo, int hi, int i, long *cmp) {   /* 第 i 小，i 從 1 開始 */
  int n = hi - lo + 1;
  if (n <= 5) {                         /* 基底：直接排序 */
    insertionSort(a, lo, hi, cmp);
    return a[lo + i - 1];
  }
  int m = 0;                            /* m = ceil(n/5) 組 */
  for (int g = lo; g <= hi; g += 5) {
    int end = g + 4 <= hi ? g + 4 : hi;
    insertionSort(a, g, end, cmp);      /* 每組排序，O(1) */
    swap(&a[lo + m], &a[(g + end) / 2]);  /* 組中位數搬到前面 */
    m++;
  }
  int x = select(a, lo, lo + m - 1, (m + 1) / 2, cmp);   /* 中位數的中位數 */
  int p = lo;
  while (a[p] != x) p++;                /* 找到 x，換到最右邊當 pivot */
  swap(&a[p], &a[hi]);
  int q = partition(a, lo, hi, cmp);
  int k = q - lo + 1;                   /* x 是這段的第 k 小 */
  if (i == k) return x;
  if (i < k) return select(a, lo, q - 1, i, cmp);        /* 只遞迴一邊 */
  return select(a, q + 1, hi, i - k, cmp);
}

/* ---------- 應用：前 k 小並排好，O(n + k log k) ---------- */
void kSmallest(int a[], int n, int k, long *cmp) {
  int x = select(a, 0, n - 1, k, cmp);  /* 第 k 小，O(n) */
  int p = 0;
  while (a[p] != x) p++;
  swap(&a[p], &a[n - 1]);
  partition(a, 0, n - 1, cmp);          /* a[0..k-1] 就是最小的 k 個 */
  insertionSort(a, 0, k - 1, cmp);      /* 頁面上說 O(k log k)：換成 merge sort 即可 */
}

/* ================= 測試 ================= */
static int cmpInt(const void *p, const void *q) { return *(const int *)p - *(const int *)q; }

static int ceilLg(int n) { int c = 0; while ((1 << c) < n) c++; return c; }

int main(void) {
  int demo[] = {12, 3, 25, 8, 17, 30, 1, 22, 9, 14, 27, 6, 19, 4, 11, 28, 15, 2, 21, 7, 16};
  int n = (int)(sizeof demo / sizeof demo[0]);
  int fails = 0;

  /* minMax 的比較次數 = ceil(3n/2) - 2 */
  for (int len = 1; len <= 40; len++) {
    int b[64], mn, mx; long c = 0;
    for (int k = 0; k < len; k++) b[k] = (k * 37 + 11) % 101;
    minMax(b, len, &mn, &mx, &c);
    int emn = b[0], emx = b[0];
    for (int k = 1; k < len; k++) { if (b[k] < emn) emn = b[k]; if (b[k] > emx) emx = b[k]; }
    long expect = (3 * len + 1) / 2 - 2;
    if (len == 1) expect = 0;
    if (mn != emn || mx != emx || c != expect) { printf("minMax fail n=%d c=%ld\n", len, c); fails++; }
    c = 0; minMaxNaive(b, len, &mn, &mx, &c);
    if (mn != emn || mx != emx || c != 2L * (len - 1)) { printf("naive fail n=%d\n", len); fails++; }
  }
  printf("minMax n=10: %d, n=9: %d, n=100: %d (直接做 2(n-1) = 18, 16, 198)\n",
         (3 * 10 + 1) / 2 - 2, (3 * 9 + 1) / 2 - 2, (3 * 100 + 1) / 2 - 2);

  /* secondSmallest 的比較次數 = n + ceil(lg n) - 2（最壞），且答案正確 */
  for (int len = 2; len <= 64; len++) {
    int b[64], s[64]; long c = 0, worst = 0;
    for (int t = 0; t < 30; t++) {
      for (int k = 0; k < len; k++) b[k] = (k * 53 + t * 17 + 5) % 997;
      memcpy(s, b, sizeof(int) * len);
      qsort(s, len, sizeof(int), cmpInt);
      c = 0;
      int got = secondSmallest(b, len, &c);
      if (got != s[1]) { printf("second fail n=%d\n", len); fails++; }
      if (c > worst) worst = c;
    }
    if (worst > len + ceilLg(len) - 2) { printf("second cmp n=%d worst=%ld\n", len, worst); fails++; }
  }
  printf("secondSmallest 上界 n=16: %d, n=10: %d, n=1000: %d\n",
         16 + ceilLg(16) - 2, 10 + ceilLg(10) - 2, 1000 + ceilLg(1000) - 2);

  /* select 與 randomizedSelect：每個 i 都對 */
  int sorted[64];
  memcpy(sorted, demo, sizeof demo);
  qsort(sorted, n, sizeof(int), cmpInt);
  srand(7);
  for (int i = 1; i <= n; i++) {
    int b[64]; long c1 = 0, c2 = 0;
    memcpy(b, demo, sizeof demo);
    int x1 = select(b, 0, n - 1, i, &c1);
    memcpy(b, demo, sizeof demo);
    int x2 = randomizedSelect(b, 0, n - 1, i, &c2);
    if (x1 != sorted[i - 1] || x2 != sorted[i - 1]) { printf("select fail i=%d\n", i); fails++; }
  }
  { int b[64]; long c = 0; memcpy(b, demo, sizeof demo);
    int med = select(b, 0, n - 1, 11, &c);
    printf("select demo n=%d i=11: %d, 比較 %ld 次\n", n, med, c); }

  /* 大一點的隨機測試，並觀察 select 比較次數 / n */
  static int big[MAXN], bs[MAXN];
  for (int t = 0; t < 20; t++) {
    int len = 200 + t * 40;
    for (int k = 0; k < len; k++) big[k] = k * 7 + 3;
    for (int k = len - 1; k > 0; k--) { int r = rand() % (k + 1); swap(&big[k], &big[r]); }
    memcpy(bs, big, sizeof(int) * len);
    qsort(bs, len, sizeof(int), cmpInt);
    int i = 1 + rand() % len; long c = 0;
    int x = select(big, 0, len - 1, i, &c);
    if (x != bs[i - 1]) { printf("big select fail\n"); fails++; }
    if (t == 19) printf("select n=%d：比較 %ld 次（約 %.1f n）\n", len, c, (double)c / len);
  }

  /* kSmallest */
  { int b[64]; long c = 0; memcpy(b, demo, sizeof demo);
    kSmallest(b, n, 6, &c);
    printf("前 6 小：");
    for (int k = 0; k < 6; k++) { printf("%d ", b[k]); if (b[k] != sorted[k]) fails++; }
    printf("\n"); }

  printf(fails ? "FAILED %d\n" : "all tests passed\n", fails);
  return fails != 0;
}
