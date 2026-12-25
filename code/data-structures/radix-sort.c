/* Radix & Counting Sort（基數與計數排序）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined radix-sort.c
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ---------- Counting sort：key 是 0..k-1 的整數 ---------- */
void countingSort(int a[], int n, int k) {
  int *count = calloc(k, sizeof(int));          /* count[v]：值 v 出現幾次 */
  int *b = malloc(n * sizeof(int));             /* 輸出陣列 */
  for (int i = 0; i < n; i++) count[a[i]]++;    /* 1. 計數 */
  for (int v = 1; v < k; v++) count[v] += count[v - 1];   /* 2. 累加：count[v] = 值 ≤ v 的個數 */
  for (int i = n - 1; i >= 0; i--) {            /* 3. 由後往前放：保持穩定 */
    count[a[i]]--;
    b[count[a[i]]] = a[i];
  }
  for (int i = 0; i < n; i++) a[i] = b[i];      /* 4. 複製回 a */
  free(count);
  free(b);
}

/* ---------- LSD radix sort（每一位用 counting sort） ---------- */
void countSortByDigit(int a[], int n, int exp, int r) {
  int *count = calloc(r, sizeof(int));
  int *b = malloc(n * sizeof(int));
  for (int i = 0; i < n; i++) count[a[i] / exp % r]++;
  for (int v = 1; v < r; v++) count[v] += count[v - 1];
  for (int i = n - 1; i >= 0; i--) b[--count[a[i] / exp % r]] = a[i];
  for (int i = 0; i < n; i++) a[i] = b[i];
  free(count);
  free(b);
}

void radixSortLSD(int a[], int n, int r, int d) {
  int exp = 1;                                  /* r^0, r^1, ...：目前這一位的權重 */
  for (int pass = 0; pass < d; pass++, exp *= r)
    countSortByDigit(a, n, exp, r);             /* 從最低位往最高位，每一位都要穩定 */
}

/* ---------- LSD radix sort（bucket 版：分配、收集） ---------- */
void radixSortBins(int a[], int n, int r, int d) {
  int *bin = malloc(r * n * sizeof(int));       /* bin[b * n + j]：第 b 個 bucket 的第 j 個 */
  int *size = malloc(r * sizeof(int));
  int exp = 1;
  for (int pass = 0; pass < d; pass++, exp *= r) {
    for (int b = 0; b < r; b++) size[b] = 0;    /* 清空所有 bucket */
    for (int i = 0; i < n; i++) {               /* 分配：由左到右，放到 bucket 的尾端 */
      int b = a[i] / exp % r;
      bin[b * n + size[b]++] = a[i];
    }
    int k = 0;
    for (int b = 0; b < r; b++)                 /* 收集：bucket 0 到 r-1 依序倒回 a */
      for (int j = 0; j < size[b]; j++) a[k++] = bin[b * n + j];
  }
  free(bin);
  free(size);
}

/* ---------- 位元版：b 位元的 key 每次取 g 個位元（基數 2^g） ---------- */
void radixSortBits(unsigned a[], int n, int bits, int g) {
  int r = 1 << g;
  unsigned mask = (unsigned)r - 1;
  int *count = malloc(r * sizeof(int));
  unsigned *b = malloc(n * sizeof(unsigned));
  for (int shift = 0; shift < bits; shift += g) {   /* 共 ⌈bits / g⌉ 趟 */
    memset(count, 0, r * sizeof(int));
    for (int i = 0; i < n; i++) count[(a[i] >> shift) & mask]++;
    for (int v = 1; v < r; v++) count[v] += count[v - 1];
    for (int i = n - 1; i >= 0; i--) b[--count[(a[i] >> shift) & mask]] = a[i];
    memcpy(a, b, n * sizeof(unsigned));
  }
  free(count);
  free(b);
}

/* ---------- MSD radix sort：先看最高位，再遞迴排每個 bucket ---------- */
void msdRadix(int a[], int b[], int lo, int hi, int exp, int r) {
  if (hi - lo < 1 || exp == 0) return;          /* 0 或 1 個元素、或位數用完 */
  int *count = calloc(r + 1, sizeof(int));
  for (int i = lo; i <= hi; i++) count[a[i] / exp % r + 1]++;
  for (int v = 1; v <= r; v++) count[v] += count[v - 1];   /* count[v]：bucket v 的起點 */
  for (int i = lo; i <= hi; i++) b[lo + count[a[i] / exp % r]++] = a[i];
  for (int i = lo; i <= hi; i++) a[i] = b[i];
  /* 現在 count[v] 是 bucket v 的終點（下一個 bucket 的起點） */
  for (int v = 0; v < r; v++) {
    int s = lo + (v == 0 ? 0 : count[v - 1]), e = lo + count[v] - 1;
    msdRadix(a, b, s, e, exp / r, r);           /* 每個 bucket 各自看下一位 */
  }
  free(count);
}

/* ---------- 測試 ---------- */
static int digits(int x, int r) {
  int d = 1;
  while (x >= r) { x /= r; d++; }
  return d;
}

static void print(const char *tag, const int a[], int n) {
  printf("%s", tag);
  for (int i = 0; i < n; i++) printf(" %d", a[i]);
  printf("\n");
}

static int sorted(const int a[], int n) {
  for (int i = 1; i < n; i++)
    if (a[i - 1] > a[i]) return 0;
  return 1;
}

int main(void) {
  int c[] = {3, 1, 4, 1, 5, 0, 3, 2};
  int nc = sizeof c / sizeof c[0];
  countingSort(c, nc, 6);
  print("counting :", c, nc);

  int x[] = {329, 457, 657, 839, 436, 720, 355};
  int nx = sizeof x / sizeof x[0];
  int y[7], z[7], w[7], t[7];
  memcpy(y, x, sizeof x);
  memcpy(z, x, sizeof x);
  memcpy(w, x, sizeof x);
  radixSortLSD(y, nx, 10, 3);
  print("LSD      :", y, nx);
  radixSortBins(z, nx, 10, 3);
  print("bins     :", z, nx);
  msdRadix(w, t, 0, nx - 1, 100, 10);
  print("MSD      :", w, nx);

  unsigned u[] = {0xBEEFu, 0x1234u, 0x00FFu, 0xABCDu, 0x1000u, 0x0FFFu};
  int nu = sizeof u / sizeof u[0];
  radixSortBits(u, nu, 16, 4);
  printf("bits     :");
  for (int i = 0; i < nu; i++) printf(" %04X", u[i]);
  printf("\n");

  /* 隨機測試：四種做法都要和排好的結果一致 */
  srand(7);
  for (int round = 0; round < 200; round++) {
    int n = 1 + rand() % 50, a[50], p[50], q[50], s[50], tmp[50];
    int r = (round % 3 == 0) ? 10 : (round % 3 == 1 ? 4 : 16), mx = 0;
    for (int i = 0; i < n; i++) {
      a[i] = rand() % 5000;
      if (a[i] > mx) mx = a[i];
    }
    int d = digits(mx, r), top = 1;
    for (int i = 1; i < d; i++) top *= r;
    memcpy(p, a, n * sizeof(int));
    memcpy(q, a, n * sizeof(int));
    memcpy(s, a, n * sizeof(int));
    radixSortLSD(a, n, r, d);
    radixSortBins(p, n, r, d);
    msdRadix(q, tmp, 0, n - 1, top, r);
    countingSort(s, n, mx + 1);
    if (!sorted(a, n) || memcmp(a, p, n * sizeof(int)) || memcmp(a, q, n * sizeof(int)) || memcmp(a, s, n * sizeof(int))) {
      printf("mismatch at round %d\n", round);
      return 1;
    }
  }
  printf("random tests ok\n");
  return 0;
}
