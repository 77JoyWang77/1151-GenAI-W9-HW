/* Classic Divide-and-Conquer Problems 分治法經典問題
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined maximum-subarray.c -o msa
 * 內容：maximum subarray（暴力、分治、Kadane）、分治找最大最小、
 *       closest pair of points、Karatsuba 整數乘法、Strassen 的 7 個乘積
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ================= Maximum Subarray ================= */
typedef struct { int lo, hi; long sum; } Result;   /* 子陣列 a[lo..hi] 與它的和 */

/* 暴力：枚舉每個起點 i，往右累加，Θ(n²) */
Result maxSubarrayBrute(const int a[], int n) {
  Result best = { 0, 0, a[0] };
  for (int i = 0; i < n; i++) {
    long s = 0;
    for (int j = i; j < n; j++) {
      s += a[j];                        /* s = a[i] + ... + a[j]，不用重算 */
      if (s > best.sum) { best.lo = i; best.hi = j; best.sum = s; }
    }
  }
  return best;
}

/* 跨過中點的最大和：一定包含 a[mid] 和 a[mid+1]，兩邊各自往外掃，Θ(n) */
Result maxCrossing(const int a[], int lo, int mid, int hi) {
  long s = 0, leftSum = a[mid];
  int maxLeft = mid;
  for (int i = mid; i >= lo; i--) {     /* 從 mid 往左：找 a[i..mid] 的最大和 */
    s += a[i];
    if (s > leftSum) { leftSum = s; maxLeft = i; }
  }
  s = 0;
  long rightSum = a[mid + 1];
  int maxRight = mid + 1;
  for (int j = mid + 1; j <= hi; j++) { /* 從 mid+1 往右：找 a[mid+1..j] 的最大和 */
    s += a[j];
    if (s > rightSum) { rightSum = s; maxRight = j; }
  }
  Result r = { maxLeft, maxRight, leftSum + rightSum };
  return r;
}

/* 分治：答案只可能在左半、右半、或跨過中點，T(n) = 2T(n/2) + Θ(n) */
Result maxSubarrayDC(const int a[], int lo, int hi) {
  if (lo == hi) {                       /* 只有一個元素：它自己就是答案 */
    Result r = { lo, hi, a[lo] };
    return r;
  }
  int mid = (lo + hi) / 2;
  Result L = maxSubarrayDC(a, lo, mid);
  Result R = maxSubarrayDC(a, mid + 1, hi);
  Result C = maxCrossing(a, lo, mid, hi);
  if (L.sum >= R.sum && L.sum >= C.sum) return L;
  if (R.sum >= L.sum && R.sum >= C.sum) return R;
  return C;
}

/* Kadane：cur = 以 a[i] 結尾的最大和，前面的和是負的就丟掉，Θ(n) */
Result kadane(const int a[], int n) {
  Result best = { 0, 0, a[0] };
  long cur = a[0];
  int start = 0;
  for (int i = 1; i < n; i++) {
    if (cur < 0) { cur = a[i]; start = i; }   /* 前綴是負的：從 a[i] 重新開始 */
    else cur += a[i];                         /* 否則接在後面 */
    if (cur > best.sum) { best.lo = start; best.hi = i; best.sum = cur; }
  }
  return best;
}

/* ================= 分治同時找最大最小 ================= */
/* T(n) = 2T(n/2) + 2，T(2) = 1，T(1) = 0 → n 是 2 的冪次時 3n/2 − 2 次比較 */
void minMaxDC(const int a[], int lo, int hi, int *mn, int *mx, long *cmp) {
  if (lo == hi) { *mn = *mx = a[lo]; return; }
  if (hi == lo + 1) {                   /* 兩個元素：比 1 次 */
    (*cmp)++;
    if (a[lo] < a[hi]) { *mn = a[lo]; *mx = a[hi]; }
    else               { *mn = a[hi]; *mx = a[lo]; }
    return;
  }
  int mid = (lo + hi) / 2, mn1, mx1, mn2, mx2;
  minMaxDC(a, lo, mid, &mn1, &mx1, cmp);
  minMaxDC(a, mid + 1, hi, &mn2, &mx2, cmp);
  (*cmp)++;
  *mn = mn1 < mn2 ? mn1 : mn2;          /* 合併：最小和最小比 */
  (*cmp)++;
  *mx = mx1 > mx2 ? mx1 : mx2;          /* 最大和最大比 */
}

/* ================= Closest Pair of Points ================= */
typedef struct { int x, y; } Point;

long dist2(Point p, Point q) {          /* 距離的平方，全程用整數，不必開根號 */
  long dx = p.x - q.x, dy = p.y - q.y;
  return dx * dx + dy * dy;
}

static int cmpX(const void *p, const void *q) {
  const Point *a = p, *b = q;
  return a->x != b->x ? a->x - b->x : a->y - b->y;
}

/* p[lo..hi] 已依 x 排序；回傳最近距離的平方，結束時 p[lo..hi] 依 y 排好（像 merge sort） */
long closestRec(Point p[], Point tmp[], int lo, int hi) {
  int n = hi - lo + 1;
  if (n <= 3) {                         /* 小問題：兩兩比較 */
    long best = -1;
    for (int i = lo; i <= hi; i++)
      for (int j = i + 1; j <= hi; j++)
        if (best < 0 || dist2(p[i], p[j]) < best) best = dist2(p[i], p[j]);
    for (int i = lo + 1; i <= hi; i++)  /* 依 y 排好，讓上一層合併 */
      for (int j = i; j > lo && p[j - 1].y > p[j].y; j--) {
        Point t = p[j]; p[j] = p[j - 1]; p[j - 1] = t;
      }
    return best < 0 ? 0x7fffffffL : best;
  }
  int mid = (lo + hi) / 2;
  int midX = p[mid].x;                  /* 分割線 x = midX */
  long dl = closestRec(p, tmp, lo, mid);
  long dr = closestRec(p, tmp, mid + 1, hi);
  long d = dl < dr ? dl : dr;           /* δ² = min(δL², δR²) */
  int i = lo, j = mid + 1, k = lo;      /* 兩半依 y 合併 */
  while (i <= mid && j <= hi) tmp[k++] = p[i].y <= p[j].y ? p[i++] : p[j++];
  while (i <= mid) tmp[k++] = p[i++];
  while (j <= hi) tmp[k++] = p[j++];
  memcpy(p + lo, tmp + lo, n * sizeof(Point));
  int m = 0;
  for (i = lo; i <= hi; i++) {          /* 帶狀區：|x − midX| < δ，依 y 排好 */
    long dx = p[i].x - midX;
    if (dx * dx < d) tmp[m++] = p[i];
  }
  for (i = 0; i < m; i++)               /* 每點只和 y 差 < δ 的後面幾點比（最多 7 個） */
    for (j = i + 1; j < m && (long)(tmp[j].y - tmp[i].y) * (tmp[j].y - tmp[i].y) < d; j++)
      if (dist2(tmp[i], tmp[j]) < d) d = dist2(tmp[i], tmp[j]);
  return d;
}

long closestPair(Point p[], int n) {
  Point *tmp = malloc(n * sizeof(Point));
  qsort(p, n, sizeof(Point), cmpX);     /* 先依 x 排序一次：Θ(n log n) */
  long d = closestRec(p, tmp, 0, n - 1);
  free(tmp);
  return d;
}

long closestBrute(const Point p[], int n) {
  long best = 0x7fffffffL;
  for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
      if (dist2(p[i], p[j]) < best) best = dist2(p[i], p[j]);
  return best;
}

/* ================= Karatsuba 整數乘法 ================= */
static long mulCount;                   /* 數「一位數 × 一位數」做了幾次 */

static int digits(long long v) { int d = 1; while (v >= 10) { v /= 10; d++; } return d; }

long long karatsuba(long long x, long long y) {
  if (x < 10 || y < 10) { mulCount++; return x * y; }   /* 有一個是一位數：直接乘 */
  int n = digits(x) > digits(y) ? digits(x) : digits(y);
  int m = n / 2;
  long long p = 1;
  for (int i = 0; i < m; i++) p *= 10;  /* p = 10^m */
  long long a = x / p, b = x % p;       /* x = a·10^m + b */
  long long c = y / p, d = y % p;       /* y = c·10^m + d */
  long long ac = karatsuba(a, c);
  long long bd = karatsuba(b, d);
  long long mid = karatsuba(a + b, c + d) - ac - bd;   /* = ad + bc，只多一次乘法 */
  return ac * p * p + mid * p + bd;     /* 乘 10^m 只是移位，不算乘法 */
}

/* ================= Strassen：2×2 的 7 個乘積 ================= */
void strassen2x2(const long A[2][2], const long B[2][2], long C[2][2]) {
  long m1 = (A[0][0] + A[1][1]) * (B[0][0] + B[1][1]);
  long m2 = (A[1][0] + A[1][1]) * B[0][0];
  long m3 = A[0][0] * (B[0][1] - B[1][1]);
  long m4 = A[1][1] * (B[1][0] - B[0][0]);
  long m5 = (A[0][0] + A[0][1]) * B[1][1];
  long m6 = (A[1][0] - A[0][0]) * (B[0][0] + B[0][1]);
  long m7 = (A[0][1] - A[1][1]) * (B[1][0] + B[1][1]);
  C[0][0] = m1 + m4 - m5 + m7;
  C[0][1] = m3 + m5;
  C[1][0] = m2 + m4;
  C[1][1] = m1 - m2 + m3 + m6;
}

/* ================= 測試 ================= */
static unsigned rngState = 12345;
static int rnd(int k) { rngState = rngState * 1103515245u + 12345u; return (int)((rngState >> 8) % (unsigned)k); }

int main(void) {
  int a[] = { 13, -3, -25, 20, -3, -16, -23, 18, 20, -7, 12, -5, -22, 15, -4, 7 };
  int n = sizeof a / sizeof a[0];
  Result b = maxSubarrayBrute(a, n), d = maxSubarrayDC(a, 0, n - 1), k = kadane(a, n);
  printf("brute  a[%d..%d] = %ld\n", b.lo, b.hi, b.sum);
  printf("dc     a[%d..%d] = %ld\n", d.lo, d.hi, d.sum);
  printf("kadane a[%d..%d] = %ld\n", k.lo, k.hi, k.sum);

  int neg[] = { -8, -3, -6, -2, -5, -4 };
  Result nb = maxSubarrayDC(neg, 0, 5), nk = kadane(neg, 6);
  printf("all negative: dc %ld (a[%d]), kadane %ld (a[%d])\n", nb.sum, nb.lo, nk.sum, nk.lo);

  for (int t = 0; t < 2000; t++) {      /* 隨機比對三種做法 */
    int m = 1 + rnd(20), v[20];
    for (int i = 0; i < m; i++) v[i] = rnd(41) - 20;
    long s1 = maxSubarrayBrute(v, m).sum, s2 = maxSubarrayDC(v, 0, m - 1).sum, s3 = kadane(v, m).sum;
    if (s1 != s2 || s1 != s3) { printf("MISMATCH\n"); return 1; }
  }
  printf("maximum subarray: 2000 random tests ok\n");

  int sizes[] = { 2, 4, 8, 16, 1024 };
  int *big = malloc(1024 * sizeof(int));
  for (int i = 0; i < 1024; i++) big[i] = rnd(100000);
  for (int s = 0; s < 5; s++) {
    long cmp = 0; int mn, mx;
    minMaxDC(big, 0, sizes[s] - 1, &mn, &mx, &cmp);
    printf("minMaxDC n = %4d: %ld comparisons (3n/2 - 2 = %d)\n", sizes[s], cmp, 3 * sizes[s] / 2 - 2);
  }
  for (int s = 1; s <= 10; s++) {
    long cmp = 0; int mn, mx;
    minMaxDC(big, 0, s - 1, &mn, &mx, &cmp);
    printf("  n=%d:%ld", s, cmp);
  }
  printf("\n");
  free(big);

  Point pts[] = { {2, 3}, {12, 10}, {5, 1}, {3, 4}, {12, 4}, {20, 7}, {17, 11}, {8, 6}, {15, 2}, {24, 9}, {10, 13}, {19, 8} };
  int np = sizeof pts / sizeof pts[0];
  long bf = closestBrute(pts, np);
  printf("closest pair d^2 = %ld (brute %ld)\n", closestPair(pts, np), bf);
  for (int t = 0; t < 2000; t++) {
    int m = 2 + rnd(30);
    Point q[32];
    for (int i = 0; i < m; i++) { q[i].x = rnd(31); q[i].y = rnd(16); }
    long e = closestBrute(q, m);
    if (closestPair(q, m) != e) { printf("CP MISMATCH\n"); return 1; }
  }
  printf("closest pair: 2000 random tests ok\n");

  long long x = 1234, y = 5678;
  mulCount = 0;
  long long kr = karatsuba(x, y);
  printf("karatsuba %lld x %lld = %lld (expect %lld), %ld one-digit mults\n", x, y, kr, x * y, mulCount);
  mulCount = 0;
  kr = karatsuba(12345678LL, 87654321LL);
  printf("karatsuba 8-digit = %lld (expect %lld), %ld one-digit mults\n", kr, 12345678LL * 87654321LL, mulCount);

  long A[2][2] = { {1, 3}, {7, 5} }, B[2][2] = { {6, 8}, {4, 2} }, C[2][2];
  strassen2x2(A, B, C);
  printf("strassen: [%ld %ld; %ld %ld] (expect [%ld %ld; %ld %ld])\n", C[0][0], C[0][1], C[1][0], C[1][1],
         A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1],
         A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]);
  return 0;
}
