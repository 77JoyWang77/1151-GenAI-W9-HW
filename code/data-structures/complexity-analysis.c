/* Complexity Analysis 複雜度分析：完整程式（只用來編譯驗證）
   gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined complexity-analysis.c -lm */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

#define MAX_N 100
#define MAX_C 10

/* ---------- 空間複雜度 ---------- */
double average3(double a, double b, double c) {
  return (a + b + c) / 3.0;          /* 只用固定幾個變數：S_P = 0 */
}

int sum(const int list[], int n) {
  int total = 0;
  for (int i = 0; i < n; i++)
    total += list[i];
  return total;                      /* 陣列只傳位址：S_P = 0 */
}

int rsum(const int list[], int n) {
  if (n == 0) return 0;              /* 走到底：深度 n + 1 */
  return rsum(list, n - 1) + list[n - 1];
}

/* ---------- 程式步驟計數：插入 count ---------- */
long long count = 0;                 /* 全域計數器 */

int sumCount(const int list[], int n) {
  int total = 0;
  count++;                           /* total = 0 */
  for (int i = 0; i < n; i++) {
    count++;                         /* for 的判斷（成立的那 n 次） */
    total += list[i];
    count++;                         /* total += list[i] */
  }
  count++;                           /* for 最後一次判斷（不成立） */
  count++;                           /* return */
  return total;
}

int rsumCount(const int list[], int n) {
  count++;                           /* if 判斷 */
  if (n == 0) {
    count++;                         /* return 0 */
    return 0;
  }
  count++;                           /* return rsum(...) + list[n - 1] */
  return rsumCount(list, n - 1) + list[n - 1];
}

void addMatrix(int a[][MAX_C], int b[][MAX_C], int c[][MAX_C], int rows, int cols) {
  for (int i = 0; i < rows; i++)
    for (int j = 0; j < cols; j++)
      c[i][j] = a[i][j] + b[i][j];
}

/* ---------- 逐行數迴圈：x = x + 1 執行幾次 ---------- */
long long doubleLoop(int n) {
  long long x = 0;
  for (int i = 1; i <= n; i++)
    for (int j = 1; j <= n; j++)
      x = x + 1;
  return x;                          /* n * n */
}

long long triangleLoop(int n) {
  long long x = 0;
  for (int i = 1; i <= n; i++)
    for (int j = 1; j <= i; j++)
      x = x + 1;
  return x;                          /* 1 + 2 + ... + n = n(n+1)/2 */
}

long long doublingLoop(int n) {
  long long x = 0;
  for (int i = 1; i <= n; i *= 2)
    x = x + 1;
  return x;                          /* floor(lg n) + 1 */
}

long long nestedLogLoop(int n) {
  long long x = 0;
  for (int i = 1; i <= n; i++)
    for (int j = 1; j <= n; j *= 2)
      x = x + 1;
  return x;                          /* n * (floor(lg n) + 1) */
}

long long tripleLoop(int n) {
  long long x = 0;
  for (int i = 1; i <= n; i++)
    for (int j = 1; j <= i; j++)
      for (int k = 1; k <= j; k++)
        x = x + 1;
  return x;                          /* n(n+1)(n+2)/6 */
}

int digitCount(long long n) {
  int cnt = 0;
  while (n > 0) {                    /* 每輪去掉最後一位 */
    n /= 10;
    cnt++;
  }
  return cnt;                        /* floor(log10 n) + 1（n >= 1） */
}

/* ---------- 最好、最差、平均情況 ---------- */
int seqSearch(const int a[], int n, int x) {
  for (int i = 0; i < n; i++)
    if (a[i] == x) return i;         /* 比了 i + 1 次 */
  return -1;                         /* 比了 n 次 */
}

int findMax(const int a[], int n, int *updates) {
  int max = a[0];
  *updates = 0;
  for (int i = 1; i < n; i++)
    if (a[i] > max) {                /* 比較固定 n - 1 次 */
      max = a[i];                    /* 更新次數看資料順序 */
      (*updates)++;
    }
  return max;
}

/* ---------- 測試 ---------- */
static int ilog2(int n) { int k = 0; while (n > 1) { n /= 2; k++; } return k; }

static int failures = 0;
static void expect(const char *name, long long got, long long want) {
  if (got != want) { printf("FAIL %s: got %lld want %lld\n", name, got, want); failures++; }
}

/* 枚舉 n! 種排列，算 findMax 的平均更新次數 */
static long long totalUpdates, perms;
static void permute(int a[], int k, int n) {
  if (k == n) {
    int u;
    findMax(a, n, &u);
    totalUpdates += u;
    perms++;
    return;
  }
  for (int i = k; i < n; i++) {
    int t = a[k]; a[k] = a[i]; a[i] = t;
    permute(a, k + 1, n);
    t = a[k]; a[k] = a[i]; a[i] = t;
  }
}

int main(void) {
  int list[MAX_N];
  for (int i = 0; i < MAX_N; i++) list[i] = i + 1;

  printf("average3 = %.2f\n", average3(1, 2, 6));
  expect("sum", sum(list, 10), 55);
  expect("rsum", rsum(list, 10), 55);

  for (int n = 0; n <= 20; n++) {
    count = 0; sumCount(list, n);  expect("sumCount 2n+3", count, 2LL * n + 3);
    count = 0; rsumCount(list, n); expect("rsumCount 2n+2", count, 2LL * n + 2);
  }
  printf("sumCount(n=10) = %d, rsumCount(n=10) = %d\n", 2 * 10 + 3, 2 * 10 + 2);

  static int a[MAX_C][MAX_C], b[MAX_C][MAX_C], c[MAX_C][MAX_C];
  for (int i = 0; i < 3; i++) for (int j = 0; j < 4; j++) { a[i][j] = i; b[i][j] = j; }
  addMatrix(a, b, c, 3, 4);
  expect("addMatrix", c[2][3], 5);

  for (int n = 1; n <= 300; n++) {
    long long nn = n;
    expect("doubleLoop", doubleLoop(n), nn * nn);
    expect("triangleLoop", triangleLoop(n), nn * (nn + 1) / 2);
    expect("doublingLoop", doublingLoop(n), ilog2(n) + 1);
    expect("nestedLogLoop", nestedLogLoop(n), nn * (ilog2(n) + 1));
    if (n <= 120) expect("tripleLoop", tripleLoop(n), nn * (nn + 1) * (nn + 2) / 6);
  }
  printf("n=10: double %lld, triangle %lld, doubling %lld, nestedLog %lld, triple %lld\n",
         doubleLoop(10), triangleLoop(10), doublingLoop(10), nestedLogLoop(10), tripleLoop(10));
  expect("digitCount", digitCount(12321), 5);
  expect("digitCount 1e6", digitCount(1000000), 7);

  /* 循序搜尋：成功時平均 (n+1)/2 次比較 */
  int n = 10, s = 0;
  for (int i = 0; i < n; i++) s += seqSearch(list, n, list[i]) + 1;
  printf("seqSearch n=10: total %d, average %.1f\n", s, (double)s / n);
  expect("seqSearch total", s, n * (n + 1) / 2);
  expect("seqSearch miss", seqSearch(list, n, -5), -1);

  /* findMax：平均更新次數 = H_n - 1 */
  for (int m = 1; m <= 7; m++) {
    int p[8];
    for (int i = 0; i < m; i++) p[i] = i;
    totalUpdates = 0; perms = 0;
    permute(p, 0, m);
    double h = 0; for (int i = 1; i <= m; i++) h += 1.0 / i;
    double avg = (double)totalUpdates / perms;
    if (fabs(avg - (h - 1)) > 1e-9) { printf("FAIL findMax avg m=%d\n", m); failures++; }
    if (m == 4) printf("findMax n=4: total %lld over %lld perms, avg %.4f (H_4-1 = %.4f)\n", totalUpdates, perms, avg, h - 1);
  }

  printf(failures ? "%d failures\n" : "all tests passed\n", failures);
  return failures != 0;
}
