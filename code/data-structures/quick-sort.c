/* Quick Sort（快速排序）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出 */
#include <stdio.h>
#include <stdlib.h>
#include <limits.h>

void swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }

/* ---------- 雙指標版：a[left] 當 pivot，i、j 由兩端往內掃 ---------- */
/* 前提：a[right + 1] 存在而且 ≥ pivot（最外層呼叫時放一個 INT_MAX 當哨兵） */
int partition(int a[], int left, int right) {
  int pivot = a[left];                         /* 第一個元素當 pivot */
  int i = left, j = right + 1;
  do {
    do i++; while (a[i] < pivot);              /* i 往右找 ≥ pivot 的 */
    do j--; while (a[j] > pivot);              /* j 往左找 ≤ pivot 的 */
    if (i < j) swap(&a[i], &a[j]);             /* 還沒交錯：兩個放錯邊的互換 */
  } while (i < j);
  swap(&a[left], &a[j]);                       /* 交錯了：pivot 和 a[j] 交換，歸位 */
  return j;                                    /* pivot 最後的位置 */
}

void quickSort(int a[], int left, int right) {
  if (left < right) {                          /* 至少 2 個元素才要分割 */
    int p = partition(a, left, right);
    quickSort(a, left, p - 1);                 /* 左右兩段都不含 pivot */
    quickSort(a, p + 1, right);
  }
}

/* ---------- Lomuto 版：a[hi] 當 pivot，一個指標往右掃 ---------- */
int lomutoPartition(int a[], int lo, int hi) {
  int pivot = a[hi];                           /* 最後一個元素當 pivot */
  int i = lo - 1;                              /* a[lo..i] 是「≤ pivot 區」 */
  for (int j = lo; j < hi; j++)
    if (a[j] <= pivot) {                       /* 找到小的：小於區多一格 */
      i++;
      swap(&a[i], &a[j]);
    }
  swap(&a[i + 1], &a[hi]);                     /* pivot 放到小於區後面 */
  return i + 1;
}

void quickSortLomuto(int a[], int lo, int hi) {
  if (lo < hi) {
    int p = lomutoPartition(a, lo, hi);
    quickSortLomuto(a, lo, p - 1);
    quickSortLomuto(a, p + 1, hi);
  }
}

/* ---------- Hoare 原版：回傳分界 j，pivot 不一定歸位 ---------- */
int hoarePartition(int a[], int lo, int hi) {
  int pivot = a[lo];
  int i = lo - 1, j = hi + 1;
  while (1) {
    do j--; while (a[j] > pivot);
    do i++; while (a[i] < pivot);
    if (i < j) swap(&a[i], &a[j]);
    else return j;                             /* a[lo..j] ≤ pivot ≤ a[j+1..hi] */
  }
}

void quickSortHoare(int a[], int lo, int hi) {
  if (lo < hi) {
    int p = hoarePartition(a, lo, hi);
    quickSortHoare(a, lo, p);                  /* 左段要含 p */
    quickSortHoare(a, p + 1, hi);
  }
}

/* ---------- pivot 選擇：第一個、最後一個、三數中位數 ---------- */
int medianIndex(int a[], int x, int y, int z) {   /* 三個位置中，值排在中間的那個 */
  if ((a[x] <= a[y] && a[y] <= a[z]) || (a[z] <= a[y] && a[y] <= a[x])) return y;
  if ((a[y] <= a[x] && a[x] <= a[z]) || (a[z] <= a[x] && a[x] <= a[y])) return x;
  return z;
}

int pickPivot(int a[], int lo, int hi, int rule) {  /* rule：0 第一個、1 最後一個、2 三數中位數 */
  if (rule == 0) return lo;
  if (rule == 1) return hi;
  return medianIndex(a, lo, (lo + hi) / 2, hi);
}

/* 選好的 pivot 先換到該寫法要的位置，partition 本身完全不用改 */
void quickSortRule(int a[], int left, int right, int rule) {
  if (left < right) {
    swap(&a[left], &a[pickPivot(a, left, right, rule)]);   /* 換到 a[left] */
    int p = partition(a, left, right);
    quickSortRule(a, left, p - 1, rule);
    quickSortRule(a, p + 1, right, rule);
  }
}

void quickSortLomutoRule(int a[], int lo, int hi, int rule) {
  if (lo < hi) {
    swap(&a[hi], &a[pickPivot(a, lo, hi, rule)]);         /* 換到 a[hi] */
    int p = lomutoPartition(a, lo, hi);
    quickSortLomutoRule(a, lo, p - 1, rule);
    quickSortLomutoRule(a, p + 1, hi, rule);
  }
}

void quickSortHoareRule(int a[], int lo, int hi, int rule) {
  if (lo < hi) {
    swap(&a[lo], &a[pickPivot(a, lo, hi, rule)]);         /* 換到 a[lo] */
    int p = hoarePartition(a, lo, hi);
    quickSortHoareRule(a, lo, p, rule);
    quickSortHoareRule(a, p + 1, hi, rule);
  }
}

/* ---------- 先遞迴小的一邊：堆疊深度 O(log n) ---------- */
void quickSortSmallFirst(int a[], int left, int right) {
  while (left < right) {
    int p = partition(a, left, right);
    if (p - left < right - p) {                /* 左段比較小 */
      quickSortSmallFirst(a, left, p - 1);     /* 小的遞迴 */
      left = p + 1;                            /* 大的用迴圈接著做 */
    } else {
      quickSortSmallFirst(a, p + 1, right);
      right = p - 1;
    }
  }
}

/* ---------- 小陣列改用 insertion sort ---------- */
#define CUTOFF 10
void insertionSort(int a[], int left, int right) {
  for (int i = left + 1; i <= right; i++) {
    int x = a[i], j = i - 1;
    while (j >= left && a[j] > x) { a[j + 1] = a[j]; j--; }
    a[j + 1] = x;
  }
}

void hybridSort(int a[], int left, int right) {
  if (right - left + 1 <= CUTOFF) {            /* 10 個以下：insertion sort 比較快 */
    insertionSort(a, left, right);
    return;
  }
  int p = partition(a, left, right);
  hybridSort(a, left, p - 1);
  hybridSort(a, p + 1, right);
}

/* ---------- Quickselect：第 k 小，只往一邊走 ---------- */
int quickSelect(int a[], int left, int right, int k) {   /* k 從 1 開始 */
  while (left < right) {
    int p = partition(a, left, right);
    int rank = p - left + 1;                   /* pivot 是這一段的第 rank 小 */
    if (k == rank) return a[p];
    if (k < rank) right = p - 1;               /* 答案在左段 */
    else { k -= rank; left = p + 1; }          /* 答案在右段，k 要扣掉左邊的個數 */
  }
  return a[left];
}

/* ====================== 以下是測試 ====================== */
static void print(const char *tag, int a[], int n) {
  printf("%s", tag);
  for (int i = 0; i < n; i++) printf(" %d", a[i]);
  printf("\n");
}

static int sorted(int a[], int n) {
  for (int i = 1; i < n; i++) if (a[i - 1] > a[i]) return 0;
  return 1;
}

static void copy(int d[], const int s[], int n) { for (int i = 0; i < n; i++) d[i] = s[i]; }

static int cmpInt(const void *x, const void *y) { int a = *(const int *)x, b = *(const int *)y; return (a > b) - (a < b); }

int main(void) {
  int b[16];
  /* 第一回合（考古題常見的雙指標寫法） */
  int e1[] = {52, 21, 40, 88, 33, 57, 46, 71};
  copy(b, e1, 8); b[8] = INT_MAX; partition(b, 0, 7); print("two-pointer first pass:", b, 8);
  int e2[] = {26, 5, 37, 1, 61, 11, 59, 15, 48, 19};
  copy(b, e2, 10); b[10] = INT_MAX; partition(b, 0, 9); print("two-pointer first pass:", b, 10);
  copy(b, e2, 10); lomutoPartition(b, 0, 9); print("lomuto first pass:", b, 10);
  copy(b, e2, 10); printf("hoare split j = %d,", hoarePartition(b, 0, 9)); print("", b, 10);
  copy(b, e2, 10); b[10] = INT_MAX; quickSort(b, 0, 9); print("quickSort:", b, 10);

  /* 隨機測試：每一種寫法都要排對 */
  srand(7);
  for (int t = 0; t < 3000; t++) {
    int n = 1 + rand() % 14, a[16], c[16], ref[16];
    for (int i = 0; i < n; i++) a[i] = rand() % (t % 3 == 0 ? 4 : 50);
    copy(ref, a, n); qsort(ref, n, sizeof(int), cmpInt);
    void (*plain[])(int[], int, int) = {quickSort, quickSortLomuto, quickSortHoare, quickSortSmallFirst, hybridSort};
    for (int v = 0; v < 5; v++) {
      copy(c, a, n); c[n] = INT_MAX;
      plain[v](c, 0, n - 1);
      if (!sorted(c, n)) { printf("FAIL plain %d\n", v); return 1; }
    }
    for (int rule = 0; rule < 3; rule++) {
      copy(c, a, n); c[n] = INT_MAX; quickSortRule(c, 0, n - 1, rule);
      if (!sorted(c, n)) { printf("FAIL rule %d\n", rule); return 1; }
      copy(c, a, n); quickSortLomutoRule(c, 0, n - 1, rule);
      if (!sorted(c, n)) { printf("FAIL lomuto rule %d\n", rule); return 1; }
      copy(c, a, n); quickSortHoareRule(c, 0, n - 1, rule);
      if (!sorted(c, n)) { printf("FAIL hoare rule %d\n", rule); return 1; }
    }
    for (int k = 1; k <= n; k++) {
      copy(c, a, n); c[n] = INT_MAX;
      if (quickSelect(c, 0, n - 1, k) != ref[k - 1]) { printf("FAIL select\n"); return 1; }
    }
  }
  /* 長陣列：hybridSort 與 quickSortSmallFirst */
  static int big[2001];
  for (int i = 0; i < 2000; i++) big[i] = rand() % 1000;
  big[2000] = INT_MAX;
  hybridSort(big, 0, 1999);
  printf("hybrid sorted: %d\n", sorted(big, 2000));
  for (int i = 0; i < 2000; i++) big[i] = i;   /* 已排序：最差情況，但堆疊深度只有 O(log n) */
  quickSortSmallFirst(big, 0, 1999);
  printf("small-first sorted: %d\n", sorted(big, 2000));
  int e3[] = {9, 7, 15, 6, 11, 4, 22, 119};
  copy(b, e3, 8); b[8] = INT_MAX;
  printf("3rd smallest of e3 = %d\n", quickSelect(b, 0, 7, 3));
  printf("all tests passed\n");
  return 0;
}
