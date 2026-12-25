/* Sorting Summary and Lower Bound（排序總整理與下界）
 * - insertionSort / mergeSort：用來畫決策樹的兩種比較排序（每次比較 = 決策樹的一個節點）
 * - minComparisons：比較式排序最壞情況至少要比幾次 = ⌈log2 n!⌉
 * - 穩定排序的應用：多鍵排序（先排次要鍵，再用穩定排序排主要鍵）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined sorting-summary.c
 */
#include <stdio.h>
#include <string.h>

static long cmpCount = 0;                      /* 統計比較次數（驗證決策樹高度用） */
static int less(int x, int y) { cmpCount++; return x < y; }

void insertionSort(int a[], int n) {
  for (int i = 1; i < n; i++) {
    int key = a[i], j = i - 1;
    while (j >= 0 && less(key, a[j])) {        /* 決策樹節點：key < a[j] ? */
      a[j + 1] = a[j];                         /* 是：a[j] 往右挪，繼續往左比 */
      j--;
    }
    a[j + 1] = key;                            /* 否：key 放在 a[j] 後面 */
  }
}

void merge(int a[], int tmp[], int lo, int mid, int hi) {
  int i = lo, j = mid + 1, k = lo;
  while (i <= mid && j <= hi) {
    if (less(a[j], a[i])) tmp[k++] = a[j++];   /* 決策樹節點：a[j] < a[i] ? */
    else tmp[k++] = a[i++];                    /* 相等時取左邊的：保持穩定 */
  }
  while (i <= mid) tmp[k++] = a[i++];          /* 剩下的直接搬，不用再比 */
  while (j <= hi) tmp[k++] = a[j++];
  for (k = lo; k <= hi; k++) a[k] = tmp[k];
}

void mergeSort(int a[], int tmp[], int lo, int hi) {
  if (lo >= hi) return;
  int mid = (lo + hi) / 2;
  mergeSort(a, tmp, lo, mid);
  mergeSort(a, tmp, mid + 1, hi);
  merge(a, tmp, lo, mid, hi);
}

/* 決策樹至少要有 n! 片葉子，高度 h 必須滿足 2^h ≥ n!，最小的 h 就是 ⌈log2 n!⌉ */
int minComparisons(int n) {                    /* n ≤ 20，n! 不會超過 unsigned long long */
  unsigned long long fact = 1, leaves = 1;
  int h = 0;
  for (int k = 2; k <= n; k++) fact *= k;
  while (leaves < fact) {                      /* 高度 h 的二元樹最多 2^h 片葉子 */
    leaves *= 2;
    h++;
  }
  return h;
}

/* ---------- 穩定性的用途：多鍵排序 ---------- */
typedef struct { char name[8]; int cls; int score; } Student;

void stableSortByScore(Student s[], int n) {   /* 依分數由高到低，insertion sort（穩定） */
  for (int i = 1; i < n; i++) {
    Student key = s[i];
    int j = i - 1;
    while (j >= 0 && s[j].score < key.score) { /* 嚴格小於才往後挪：同分不越過 */
      s[j + 1] = s[j];
      j--;
    }
    s[j + 1] = key;
  }
}

void stableSortByClass(Student s[], int n) {   /* 依班級由小到大，同樣是穩定的 insertion sort */
  for (int i = 1; i < n; i++) {
    Student key = s[i];
    int j = i - 1;
    while (j >= 0 && s[j].cls > key.cls) {
      s[j + 1] = s[j];
      j--;
    }
    s[j + 1] = key;
  }
}

void sortByClassThenScore(Student s[], int n) {
  stableSortByScore(s, n);                     /* 先排次要鍵：分數 */
  stableSortByClass(s, n);                     /* 再排主要鍵：班級（穩定，同班保持分數順序） */
}

/* ---------- 測試：枚舉所有排列，最壞比較次數 = 決策樹高度 ---------- */
static int nextPerm(int p[], int n) {
  int i = n - 2;
  while (i >= 0 && p[i] >= p[i + 1]) i--;
  if (i < 0) return 0;
  int j = n - 1;
  while (p[j] <= p[i]) j--;
  int t = p[i]; p[i] = p[j]; p[j] = t;
  for (int l = i + 1, r = n - 1; l < r; l++, r--) { t = p[l]; p[l] = p[r]; p[r] = t; }
  return 1;
}

static int isSorted(const int a[], int n) {
  for (int i = 1; i < n; i++) if (a[i - 1] > a[i]) return 0;
  return 1;
}

int main(void) {
  printf(" n  n!     ceil(log2 n!)  insertion(worst/avg)  merge(worst/avg)\n");
  for (int n = 2; n <= 8; n++) {
    int p[8], a[8], tmp[8];
    long perms = 0, insW = 0, insSum = 0, merW = 0, merSum = 0;
    for (int i = 0; i < n; i++) p[i] = i + 1;
    do {
      memcpy(a, p, sizeof(int) * n); cmpCount = 0; insertionSort(a, n);
      if (!isSorted(a, n)) { printf("insertion error\n"); return 1; }
      if (cmpCount > insW) insW = cmpCount;
      insSum += cmpCount;
      memcpy(a, p, sizeof(int) * n); cmpCount = 0; mergeSort(a, tmp, 0, n - 1);
      if (!isSorted(a, n)) { printf("merge error\n"); return 1; }
      if (cmpCount > merW) merW = cmpCount;
      merSum += cmpCount;
      perms++;
    } while (nextPerm(p, n));
    printf("%2d %6ld %8d %12ld / %6.3f %10ld / %6.3f\n", n, perms, minComparisons(n),
           insW, (double)insSum / perms, merW, (double)merSum / perms);
  }

  Student s[] = { {"Amy", 2, 85}, {"Ben", 1, 90}, {"Cat", 2, 92}, {"Dan", 1, 85}, {"Eve", 2, 90}, {"Fay", 1, 92} };
  int n = sizeof(s) / sizeof(s[0]);
  sortByClassThenScore(s, n);
  printf("class then score:");
  for (int i = 0; i < n; i++) printf(" %s(%d,%d)", s[i].name, s[i].cls, s[i].score);
  printf("\n");
  return 0;
}
