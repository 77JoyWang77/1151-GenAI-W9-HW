/* Loop Invariants and Correctness 迴圈不變量與正確性
 * 每個函式的註解寫出它的前置條件、後置條件、迴圈不變量與 variant（遞減量）。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined loop-invariant.c
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void swap(int *x, int *y) {
  int t = *x;
  *x = *y;
  *y = t;
}

/* 找最大值：前置 n >= 1；後置 回傳 max(a[0..n-1]) */
int findMax(const int a[], int n) {
  int best = a[0];
  for (int i = 1; i < n; i++) {   /* 不變量：best = max(a[0..i-1]) */
    if (a[i] > best)
      best = a[i];
  }
  return best;                    /* 結束時 i = n：best = max(a[0..n-1]) */
}

/* Insertion sort：後置 a[0..n-1] 由小到大，且是原本那些元素 */
void insertionSort(int a[], int n) {
  for (int i = 1; i < n; i++) {   /* 不變量：a[0..i-1] 已排序，且是原本的前 i 個元素 */
    int key = a[i];
    int j = i - 1;
    while (j >= 0 && a[j] > key) {  /* 內圈：a[j+1..i] 都 > key */
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
}

/* 錯誤版：上界少了一格，最後一個元素沒有被插入 */
void insertionSortBuggy(int a[], int n) {
  for (int i = 1; i < n - 1; i++) {   /* 錯：結束時 i = n - 1，不變量只保證 a[0..n-2] */
    int key = a[i];
    int j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
}

/* 二分搜尋（閉區間）：前置 a 已排序；後置 回傳 x 的位置，不存在回傳 -1 */
int binarySearch(const int a[], int n, int x) {
  int lo = 0, hi = n - 1;
  while (lo <= hi) {              /* 不變量：x 若在 a 裡，一定在 a[lo..hi]；variant：hi - lo + 1 */
    int mid = lo + (hi - lo) / 2;
    if (a[mid] == x)
      return mid;
    else if (a[mid] < x)
      lo = mid + 1;                 /* a[lo..mid] 都 < x，可以丟掉 */
    else
      hi = mid - 1;                 /* a[mid..hi] 都 > x，可以丟掉 */
  }
  return -1;                      /* lo > hi：範圍空了，x 不在陣列裡 */
}

/* 錯誤版：hi = mid 沒有丟掉 mid，lo == hi 時範圍不再變小，死迴圈 */
int binarySearchBuggy(const int a[], int n, int x) {
  int lo = 0, hi = n - 1;
  while (lo <= hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] == x)
      return mid;
    else if (a[mid] < x)
      lo = mid + 1;
    else
      hi = mid;                     /* 錯：不變量仍成立，但 variant 可能不變 */
  }
  return -1;
}

/* Lomuto partition：pivot = a[hi]；後置 a[lo..p-1] <= a[p] < a[p+1..hi] */
int lomutoPartition(int a[], int lo, int hi) {
  int pivot = a[hi];
  int i = lo - 1;                 /* a[lo..i] 是 <= pivot 區，一開始是空的 */
  for (int j = lo; j < hi; j++) { /* 不變量：a[lo..i] <= pivot、a[i+1..j-1] > pivot、a[hi] = pivot */
    if (a[j] <= pivot) {
      i++;
      swap(&a[i], &a[j]);
    }
  }
  swap(&a[i + 1], &a[hi]);        /* 結束時 j = hi：把 pivot 放到兩區中間 */
  return i + 1;
}

/* 錯誤版：i 從 lo 開始，等於沒檢查就宣稱 a[lo] <= pivot */
int lomutoPartitionBuggy(int a[], int lo, int hi) {
  int pivot = a[hi];
  int i = lo;                     /* 錯：初始化時不變量就不成立 */
  for (int j = lo + 1; j < hi; j++) {
    if (a[j] <= pivot) {
      i++;
      swap(&a[i], &a[j]);
    }
  }
  swap(&a[i + 1], &a[hi]);
  return i + 1;
}

/* Euclid gcd：前置 a >= 0、b >= 0、不同時為 0；後置 回傳 gcd(a0, b0) */
int gcd(int a, int b) {
  while (b != 0) {                /* 不變量：gcd(a, b) = gcd(a0, b0)；variant：b */
    int r = a % b;
    a = b;
    b = r;
  }
  return a;                       /* b = 0：gcd(a, 0) = a */
}

/* Horner 求值：c[0] + c[1]x + ... + c[n]x^n */
long horner(const int c[], int n, long x) {
  long y = 0;
  for (int i = n; i >= 0; i--)    /* 不變量：y = c[i+1] + c[i+2]x + ... + c[n]x^(n-i-1) */
    y = y * x + c[i];
  return y;                       /* 結束時 i = -1：y = c[0] + c[1]x + ... + c[n]x^n */
}

/* 遞迴快速冪：對 n 做強歸納 */
long powerRec(long x, int n) {
  if (n == 0)
    return 1;                     /* 基底：x^0 = 1 */
  long half = powerRec(x, n / 2); /* n/2 < n：歸納假設保證 half = x^(n/2) */
  if (n % 2 == 0)
    return half * half;
  return half * half * x;
}

/* ---------------- 以下只用來測試 ---------------- */
static int isSorted(const int a[], int n) {
  for (int i = 1; i < n; i++)
    if (a[i - 1] > a[i]) return 0;
  return 1;
}

static int cmpInt(const void *p, const void *q) {
  int x = *(const int *)p, y = *(const int *)q;
  return (x > y) - (x < y);
}

static int sameMultiset(const int a[], const int b[], int n) {
  int *s = malloc(sizeof(int) * (size_t)n), *t = malloc(sizeof(int) * (size_t)n);
  memcpy(s, a, sizeof(int) * (size_t)n);
  memcpy(t, b, sizeof(int) * (size_t)n);
  qsort(s, (size_t)n, sizeof(int), cmpInt);
  qsort(t, (size_t)n, sizeof(int), cmpInt);
  int ok = memcmp(s, t, sizeof(int) * (size_t)n) == 0;
  free(s);
  free(t);
  return ok;
}

static int gcdSlow(int a, int b) {
  int g = 1;
  int m = a > b ? a : b;
  for (int d = 1; d <= m; d++)
    if (a % d == 0 && b % d == 0) g = d;
  return g;
}

static void printArr(const char *tag, const int a[], int n) {
  printf("%s", tag);
  for (int i = 0; i < n; i++) printf(" %d", a[i]);
  printf("\n");
}

int main(void) {
  int fails = 0;
  srand(12345);
  /* 隨機測試 insertionSort、findMax、binarySearch、lomutoPartition */
  for (int t = 0; t < 2000; t++) {
    int n = 1 + rand() % 12, a[12], b[12];
    for (int k = 0; k < n; k++) a[k] = rand() % 20 - 5;
    int m = a[0];
    for (int k = 1; k < n; k++) if (a[k] > m) m = a[k];
    if (findMax(a, n) != m) fails++;
    memcpy(b, a, sizeof a);
    int lo = 0, hi = n - 1;
    int p = lomutoPartition(b, lo, hi);
    for (int k = lo; k < p; k++) if (b[k] > b[p]) fails++;
    for (int k = p + 1; k <= hi; k++) if (b[k] <= b[p]) fails++;
    if (!sameMultiset(a, b, n)) fails++;
    memcpy(b, a, sizeof a);
    insertionSort(b, n);
    if (!isSorted(b, n) || !sameMultiset(a, b, n)) fails++;
    for (int x = -7; x <= 16; x++) {
      int r = binarySearch(b, n, x), present = 0;
      for (int k = 0; k < n; k++) if (b[k] == x) present = 1;
      if (present ? (r < 0 || b[r] != x) : (r != -1)) fails++;
    }
  }
  for (int a = 0; a <= 60; a++)
    for (int b = 0; b <= 60; b++)
      if ((a || b) && gcd(a, b) != gcdSlow(a, b)) fails++;
  printf("random tests: %s\n", fails ? "FAIL" : "all passed");

  /* 示範：錯誤版各壞在哪裡 */
  int s[] = {5, 2, 4, 6, 1, 3};
  insertionSortBuggy(s, 6);
  printArr("insertionSortBuggy:", s, 6);          /* 最後的 3 沒被插入 */
  int u[] = {1, 3, 5, 7, 9, 11, 13};
  printf("binarySearchBuggy(7) = %d\n", binarySearchBuggy(u, 7, 7));   /* 剛好找到就會停 */
  int v[] = {8, 3, 6, 1, 5};
  int pb = lomutoPartitionBuggy(v, 0, 4);
  printArr("lomutoPartitionBuggy:", v, 5);         /* 8 留在 pivot 左邊 */
  printf("  pivot index %d\n", pb);
  int w[] = {8, 3, 6, 1, 5};
  int pw = lomutoPartition(w, 0, 4);
  printArr("lomutoPartition:", w, 5);
  printf("  pivot index %d\n", pw);
  int c[] = {5, -3, 0, 2};                         /* 5 - 3x + 2x^3 */
  printf("horner(x=3) = %ld\n", horner(c, 3, 3));  /* 5 - 9 + 54 = 50 */
  printf("gcd(252, 198) = %d\n", gcd(252, 198));
  printf("powerRec(3, 13) = %ld\n", powerRec(3, 13));
  return fails != 0;
}
