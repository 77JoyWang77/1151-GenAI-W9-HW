/* Binary Search（二分搜尋）
 * 經典寫法（閉區間 [l, r]、半開區間 [l, r)、遞迴）、找第一個／最後一個、
 * lower_bound／upper_bound、二分插入排序、在單調條件上二分（peak、整數平方根）。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined binary-search.c
 */
#include <stdio.h>
#include <stdlib.h>

/* ---------- 經典寫法：閉區間 [l, r] ---------- */
int binarySearch(const int a[], int n, int x) {
  int l = 0, r = n - 1;                       /* 搜尋範圍 a[l..r]，兩端都包含 */
  while (l <= r) {                            /* l > r 時範圍才是空的 */
    int mid = l + (r - l) / 2;                /* 不寫 (l + r) / 2，避免溢位 */
    if (a[mid] == x) return mid;              /* 找到 */
    else if (a[mid] < x) l = mid + 1;         /* x 只可能在右半邊 */
    else r = mid - 1;                         /* x 只可能在左半邊 */
  }
  return -1;                                  /* 範圍空了：找不到 */
}

/* ---------- 半開區間 [l, r) ---------- */
int binarySearchHalfOpen(const int a[], int n, int x) {
  int l = 0, r = n;                           /* 搜尋範圍 a[l..r-1]，r 不包含 */
  while (l < r) {                             /* l == r 時範圍就空了 */
    int mid = l + (r - l) / 2;
    if (a[mid] == x) return mid;
    else if (a[mid] < x) l = mid + 1;
    else r = mid;                             /* r 本來就不包含，mid 被排除 */
  }
  return -1;
}

/* ---------- 遞迴寫法（閉區間） ---------- */
int binarySearchRec(const int a[], int l, int r, int x) {
  if (l > r) return -1;                       /* 範圍空了 */
  int mid = l + (r - l) / 2;
  if (a[mid] == x) return mid;
  if (a[mid] < x) return binarySearchRec(a, mid + 1, r, x);   /* 尾遞迴：右半邊 */
  return binarySearchRec(a, l, mid - 1, x);                   /* 尾遞迴：左半邊 */
}

/* ---------- 有重複元素：找第一個／最後一個（閉區間） ---------- */
int firstOccurrence(const int a[], int n, int x) {
  int l = 0, r = n - 1, ans = -1;
  while (l <= r) {
    int mid = l + (r - l) / 2;
    if (a[mid] == x) { ans = mid; r = mid - 1; }   /* 先記下，再往左找更前面的 */
    else if (a[mid] < x) l = mid + 1;
    else r = mid - 1;
  }
  return ans;
}

int lastOccurrence(const int a[], int n, int x) {
  int l = 0, r = n - 1, ans = -1;
  while (l <= r) {
    int mid = l + (r - l) / 2;
    if (a[mid] == x) { ans = mid; l = mid + 1; }   /* 先記下，再往右找更後面的 */
    else if (a[mid] < x) l = mid + 1;
    else r = mid - 1;
  }
  return ans;
}

/* ---------- 有重複元素：找第一個／最後一個（半開區間） ---------- */
int firstOccurrenceHalfOpen(const int a[], int n, int x) {
  int l = 0, r = n;
  while (l < r) {                             /* 先找第一個 >= x 的位置 */
    int mid = l + (r - l) / 2;
    if (a[mid] < x) l = mid + 1;
    else r = mid;
  }
  return (l < n && a[l] == x) ? l : -1;       /* 再看那個位置是不是 x */
}

int lastOccurrenceHalfOpen(const int a[], int n, int x) {
  int l = 0, r = n;
  while (l < r) {                             /* 先找第一個 > x 的位置 */
    int mid = l + (r - l) / 2;
    if (a[mid] <= x) l = mid + 1;
    else r = mid;
  }
  return (l > 0 && a[l - 1] == x) ? l - 1 : -1;   /* 它的前一格是不是 x */
}

/* ---------- lower_bound／upper_bound（半開區間） ---------- */
int lowerBound(const int a[], int n, int x) {     /* 第一個 >= x 的位置 */
  int l = 0, r = n;                           /* 答案在 0..n，n 代表「全部都 < x」 */
  while (l < r) {
    int mid = l + (r - l) / 2;
    if (a[mid] < x) l = mid + 1;              /* a[mid] 太小，答案在 mid 右邊 */
    else r = mid;                             /* a[mid] >= x，mid 可能就是答案 */
  }
  return l;                                   /* l == r，就是答案 */
}

int upperBound(const int a[], int n, int x) {     /* 第一個 > x 的位置 */
  int l = 0, r = n;
  while (l < r) {
    int mid = l + (r - l) / 2;
    if (a[mid] <= x) l = mid + 1;             /* 等於 x 也要往右跳過 */
    else r = mid;                             /* a[mid] > x，mid 可能就是答案 */
  }
  return l;
}

/* ---------- lower_bound／upper_bound（閉區間） ---------- */
int lowerBoundClosed(const int a[], int n, int x) {
  int l = 0, r = n - 1;
  while (l <= r) {
    int mid = l + (r - l) / 2;
    if (a[mid] < x) l = mid + 1;
    else r = mid - 1;                         /* a[mid] >= x：答案是 mid 或更左邊 */
  }
  return l;                                   /* 結束時 l == r + 1，就是第一個 >= x */
}

int upperBoundClosed(const int a[], int n, int x) {
  int l = 0, r = n - 1;
  while (l <= r) {
    int mid = l + (r - l) / 2;
    if (a[mid] <= x) l = mid + 1;
    else r = mid - 1;                         /* a[mid] > x：答案是 mid 或更左邊 */
  }
  return l;                                   /* 第一個 > x */
}

/* ---------- 二分插入排序 ---------- */
void binaryInsertionSort(int a[], int n) {
  for (int i = 1; i < n; i++) {
    int key = a[i];
    int l = 0, r = i;                         /* 在 a[0..i-1] 找插入位置，答案在 0..i */
    while (l < r) {                           /* 找第一個 > key 的位置（相等的放後面，保持穩定） */
      int mid = l + (r - l) / 2;
      if (a[mid] <= key) l = mid + 1;
      else r = mid;
    }
    for (int j = i; j > l; j--) a[j] = a[j - 1];   /* 搬移次數沒有變少，仍是 O(n^2) */
    a[l] = key;
  }
}

/* ---------- 在單調條件上二分 ---------- */
int findPeak(const int a[], int n) {         /* 回傳某個 peak 的索引，兩端外面視為 -∞ */
  int lo = 0, hi = n - 1;
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] < a[mid + 1]) lo = mid + 1;    /* 右邊比較高：右半邊一定有 peak */
    else hi = mid;                            /* a[mid] >= a[mid+1]：[lo, mid] 一定有 peak */
  }
  return lo;
}

int floorSqrt(int x) {                       /* 最大的 k 使 k * k <= x（x >= 0） */
  int lo = 0, hi = x;
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2 + 1;         /* 中點偏右（一定 > lo），否則 lo = mid 會死迴圈 */
    if (mid <= x / mid) lo = mid;             /* mid * mid <= x，用除法避免溢位 */
    else hi = mid - 1;
  }
  return lo;
}

/* ===================== 測試 ===================== */
static int lin_first(const int a[], int n, int x) { for (int i = 0; i < n; i++) if (a[i] == x) return i; return -1; }
static int lin_last(const int a[], int n, int x) { for (int i = n - 1; i >= 0; i--) if (a[i] == x) return i; return -1; }
static int lin_lower(const int a[], int n, int x) { int i = 0; while (i < n && a[i] < x) i++; return i; }
static int lin_upper(const int a[], int n, int x) { int i = 0; while (i < n && a[i] <= x) i++; return i; }
static int cmp_int(const void *p, const void *q) { int u = *(const int *)p, v = *(const int *)q; return (u > v) - (u < v); }

int main(void) {
  int fails = 0;
  srand(12345);
  for (int t = 0; t < 3000; t++) {
    int n = rand() % 17, a[20], b[20];
    for (int i = 0; i < n; i++) a[i] = rand() % 12;
    for (int i = 0; i < n; i++) b[i] = a[i];
    binaryInsertionSort(b, n);
    qsort(a, n, sizeof a[0], cmp_int);
    for (int i = 0; i < n; i++) if (a[i] != b[i]) fails++;
    for (int x = -1; x <= 12; x++) {
      int f = lin_first(a, n, x), l = lin_last(a, n, x);
      int r1 = binarySearch(a, n, x), r2 = binarySearchHalfOpen(a, n, x), r3 = binarySearchRec(a, 0, n - 1, x);
      if ((f < 0) != (r1 < 0) || (r1 >= 0 && a[r1] != x)) fails++;
      if ((f < 0) != (r2 < 0) || (r2 >= 0 && a[r2] != x)) fails++;
      if ((f < 0) != (r3 < 0) || (r3 >= 0 && a[r3] != x)) fails++;
      if (firstOccurrence(a, n, x) != f || firstOccurrenceHalfOpen(a, n, x) != f) fails++;
      if (lastOccurrence(a, n, x) != l || lastOccurrenceHalfOpen(a, n, x) != l) fails++;
      if (lowerBound(a, n, x) != lin_lower(a, n, x) || lowerBoundClosed(a, n, x) != lin_lower(a, n, x)) fails++;
      if (upperBound(a, n, x) != lin_upper(a, n, x) || upperBoundClosed(a, n, x) != lin_upper(a, n, x)) fails++;
    }
    if (n > 0) {
      int c[20];
      for (int i = 0; i < n; i++) c[i] = rand() % 10;
      int p = findPeak(c, n);
      int left = p == 0 || c[p] >= c[p - 1], right = p == n - 1 || c[p] >= c[p + 1];
      if (!left || !right) fails++;
    }
  }
  for (int x = 0; x <= 100000; x++) {
    int k = floorSqrt(x);
    if (!((long long)k * k <= x && (long long)(k + 1) * (k + 1) > x)) fails++;
  }
  if (floorSqrt(2147483647) != 46340) fails++;

  int a[] = {2, 4, 6, 8, 10, 12, 14, 16};
  printf("binarySearch(10) = %d\n", binarySearch(a, 8, 10));
  int d[] = {1, 3, 3, 3, 5, 7};
  printf("lower(3) = %d, upper(3) = %d, first = %d, last = %d\n",
         lowerBound(d, 6, 3), upperBound(d, 6, 3), firstOccurrence(d, 6, 3), lastOccurrence(d, 6, 3));
  int s[] = {6, 7, 4, 3, 2, 1, 4, 5};
  printf("findPeak = %d (value %d)\n", findPeak(s, 8), s[findPeak(s, 8)]);
  printf("floorSqrt(99) = %d\n", floorSqrt(99));
  printf("%s (%d fails)\n", fails ? "FAILED" : "all tests passed", fails);
  return fails != 0;
}
