/* Divide-and-Conquer Recurrences（分治遞迴式）
 * f(n) = a f(n/b) + c n^d，n = b^k：
 *   - dcRec()     照遞迴式直接算
 *   - dcLevels()  逐層加總（第 i 層有 a^i 個大小 n/b^i 的子問題）
 *   - dcClosed()  代換 n = b^k 後的精確閉合式
 *   - cmpMaster() 離散版 master theorem：比較 a 與 b^d
 *   - maxMin()    同時找最大與最小值，驗證比較次數 3n/2 − 2
 *   - mergeWorst() n 不是 2 的冪時的 merge sort 最差比較次數
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined divide-and-conquer-recurrences.c -lm
 */
#include <stdio.h>
#include <stdlib.h>

typedef struct { long long p, q; } Frac;

static long long gcdll(long long a, long long b) {
  if (a < 0) a = -a;
  if (b < 0) b = -b;
  while (b) { long long t = a % b; a = b; b = t; }
  return a;
}
static Frac F(long long p, long long q) {
  if (q < 0) { p = -p; q = -q; }
  long long g = gcdll(p, q);
  if (g == 0) g = 1;
  Frac r = { p / g, q / g };
  return r;
}
static Frac fadd(Frac x, Frac y) { return F(x.p * y.q + y.p * x.q, x.q * y.q); }
static Frac fsub(Frac x, Frac y) { return F(x.p * y.q - y.p * x.q, x.q * y.q); }
static Frac fmul(Frac x, Frac y) { return F(x.p * y.p, x.q * y.q); }
static Frac fdiv(Frac x, Frac y) { return F(x.p * y.q, x.q * y.p); }

long long ipow(long long x, int e) {
  long long r = 1;
  while (e-- > 0) r *= x;
  return r;
}

/* f(n) = a f(n/b) + c n^d，初值給在 n = b^m：f(b^m) = f0 */
typedef struct { int a, b, c, d, m; long long f0; } DC;

long long dcRec(const DC *R, long long n) {
  if (n == ipow(R->b, R->m)) return R->f0;            /* 初值 */
  return R->a * dcRec(R, n / R->b) + R->c * ipow(n, R->d);
}

long long dcLevels(const DC *R, int k) {
  long long n = ipow(R->b, k), total = 0;
  for (int i = 0; i < k - R->m; i++) {                 /* 第 i 層：a^i 個大小 n/b^i 的子問題 */
    long long cnt = ipow(R->a, i), size = n / ipow(R->b, i);
    total += cnt * R->c * ipow(size, R->d);            /* 這一層的非遞迴成本 */
  }
  total += ipow(R->a, k - R->m) * R->f0;               /* 最底層：a^(k-m) 個初值 */
  return total;
}

void dcClosed(const DC *R, Frac *A, Frac *B) {
  long long r = ipow(R->b, R->d);                      /* 令 t_k = f(b^k)：t_k = a t_(k-1) + c r^k */
  if (R->a != r) {                                     /* t_k = A a^k + B r^k */
    *B = F(R->c * r, r - R->a);                        /* 特解 B r^k 代入：B = c r / (r − a) */
    *A = fdiv(fsub(F(R->f0, 1), fmul(*B, F(ipow(r, R->m), 1))), F(ipow(R->a, R->m), 1));
  } else {                                             /* a = r：t_k = (A + c k) r^k */
    *B = F(R->c, 1);
    *A = fsub(F(R->f0, ipow(r, R->m)), F((long long)R->c * R->m, 1));
  }
}

Frac closedAt(const DC *R, int k) {
  Frac A, B;
  long long r = ipow(R->b, R->d);
  dcClosed(R, &A, &B);
  if (R->a != r) return fadd(fmul(A, F(ipow(R->a, k), 1)), fmul(B, F(ipow(r, k), 1)));
  return fmul(fadd(A, fmul(B, F(k, 1))), F(ipow(r, k), 1));
}

int cmpMaster(int a, int b, int d) {
  long long r = ipow(b, d);                            /* 每往下一層，該層成本乘上 a / b^d */
  if (a < r) return -1;                                /* 遞減：樹根主導，Θ(n^d) */
  if (a == r) return 0;                                /* 每層一樣：Θ(n^d log n) */
  return 1;                                            /* 遞增：最底層主導，Θ(n^(log_b a)) */
}

int cmpCount = 0;

void maxMin(const int *A, int lo, int hi, int *mx, int *mn) {
  if (hi - lo == 1) {                                  /* 只剩兩個數：比 1 次 */
    cmpCount++;
    if (A[lo] > A[hi]) { *mx = A[lo]; *mn = A[hi]; }
    else { *mx = A[hi]; *mn = A[lo]; }
    return;
  }
  int mid = (lo + hi) / 2, M1, m1, M2, m2;
  maxMin(A, lo, mid, &M1, &m1);                        /* 左半 */
  maxMin(A, mid + 1, hi, &M2, &m2);                    /* 右半 */
  cmpCount += 2;                                       /* 最大的比 1 次、最小的比 1 次 */
  *mx = M1 > M2 ? M1 : M2;
  *mn = m1 < m2 ? m1 : m2;
}

long long mergeWorst(long long n) {
  if (n == 1) return 0;                                /* 一個元素不用比 */
  return mergeWorst((n + 1) / 2) + mergeWorst(n / 2) + n - 1;   /* ⌈n/2⌉ + ⌊n/2⌋，合併最多比 n − 1 次 */
}

/* 測試用：n 不是 2 的冪時，對半切（⌈n/2⌉、⌊n/2⌋）的 max-min 比較次數 */
static long long maxMinCount(long long n) {
  if (n == 1) return 0;
  if (n == 2) return 1;
  return maxMinCount((n + 1) / 2) + maxMinCount(n / 2) + 2;
}

static int ceilLog2(long long n) { int L = 0; while ((1LL << L) < n) L++; return L; }

static int check(const DC *R, int kmax) {
  for (int k = R->m; k <= kmax; k++) {
    long long n = ipow(R->b, k), x = dcRec(R, n), y = dcLevels(R, k);
    Frac z = closedAt(R, k);
    if (x != y || z.q != 1 || z.p != x) {
      printf("  mismatch a=%d b=%d c=%d d=%d m=%d f0=%lld k=%d: %lld %lld %lld/%lld\n",
             R->a, R->b, R->c, R->d, R->m, R->f0, k, x, y, z.p, z.q);
      return 0;
    }
  }
  return 1;
}

int main(void) {
  /* 1. 三種算法在大量參數上一致 */
  int ok = 1, cnt = 0;
  for (int a = 1; a <= 9; a++)
    for (int b = 2; b <= 5; b++)
      for (int d = 0; d <= 2; d++)
        for (int m = 0; m <= 1; m++)
          for (int f0 = -3; f0 <= 3; f0 += 3) {
            DC R = { a, b, 2, d, m, f0 };
            int kmax = 6;
            while (kmax > m && (double)ipow(b, kmax) * ipow(b, kmax * d) * 9 * ipow(a, 6) > 4e15) kmax--;
            ok &= check(&R, kmax); cnt++;
          }
  printf("dcRec == dcLevels == closed: %s (%d 組參數)\n", ok ? "OK" : "FAIL", cnt);

  /* 2. 頁面上的例子 */
  DC e1 = { 2, 2, 1, 1, 0, 1 };   /* f(n) = 2f(n/2) + n, f(1) = 1 */
  DC e2 = { 3, 2, 1, 1, 0, 1 };   /* f(n) = 3f(n/2) + n, f(1) = 1 */
  DC e3 = { 2, 2, 2, 0, 1, 1 };   /* T(n) = 2T(n/2) + 2, T(2) = 1 */
  DC e4 = { 3, 2, 1, 0, 0, 1 };   /* a_n = 3a_(n/2) + 1, a_1 = 1 */
  DC e5 = { 1, 2, 2, 0, 0, 0 };   /* 二分搜尋 f(n) = f(n/2) + 2, f(1) = 0 */
  DC e6 = { 7, 2, 18, 2, 0, 1 };  /* Strassen 型 7f(n/2) + 18n^2 */
  DC *E[] = { &e1, &e2, &e3, &e4, &e5, &e6 };
  for (int i = 0; i < 6; i++) {
    Frac A, B; dcClosed(E[i], &A, &B);
    printf("例 %d：A = %lld/%lld, B = %lld/%lld；", i + 1, A.p, A.q, B.p, B.q);
    for (int k = E[i]->m; k <= 5; k++) printf(" f(%lld)=%lld", ipow(E[i]->b, k), dcRec(E[i], ipow(E[i]->b, k)));
    printf("\n");
  }
  /* 錯的初值：max-min 若寫 T(1) = 0 */
  DC bad = { 2, 2, 2, 0, 0, 0 };
  printf("T(1)=0 當初值：T(8) = %lld（正確 3*8/2-2 = 10）\n", dcRec(&bad, 8));

  /* 3. maxMin 的比較次數 */
  int arr[64];
  srand(7);
  for (int n = 2; n <= 64; n *= 2) {
    for (int i = 0; i < n; i++) arr[i] = rand() % 1000;
    int mx, mn; cmpCount = 0;
    maxMin(arr, 0, n - 1, &mx, &mn);
    int rmx = arr[0], rmn = arr[0];
    for (int i = 1; i < n; i++) { if (arr[i] > rmx) rmx = arr[i]; if (arr[i] < rmn) rmn = arr[i]; }
    printf("maxMin n=%2d：比較 %d 次（3n/2-2 = %d）%s\n", n, cmpCount, 3 * n / 2 - 2,
           (mx == rmx && mn == rmn && cmpCount == 3 * n / 2 - 2) ? "OK" : "FAIL");
  }

  /* 4. merge sort 最差比較次數：精確式與上界 */
  int okm = 1;
  for (long long n = 1; n <= 2000; n++) {
    int L = ceilLog2(n);
    long long w = mergeWorst(n);
    if (w != n * L - (1LL << L) + 1 || w > n * L) okm = 0;
  }
  printf("mergeWorst(n) = n*ceil(lg n) - 2^ceil(lg n) + 1 且 <= n*ceil(lg n)（n<=2000）：%s\n", okm ? "OK" : "FAIL");
  printf("mergeWorst: 5->%lld 6->%lld 7->%lld 8->%lld 100->%lld\n", mergeWorst(5), mergeWorst(6), mergeWorst(7), mergeWorst(8), mergeWorst(100));

  printf("maxMinCount: n=3->%lld n=5->%lld n=6->%lld n=7->%lld（3n/2-2 對 n=6 是 7）\n", maxMinCount(3), maxMinCount(5), maxMinCount(6), maxMinCount(7));

  /* 5. master 比較 */
  printf("cmpMaster(2,2,1)=%d (3,2,1)=%d (1,2,0)=%d (7,2,2)=%d (4,2,2)=%d (3,9,1)=%d\n",
         cmpMaster(2, 2, 1), cmpMaster(3, 2, 1), cmpMaster(1, 2, 0), cmpMaster(7, 2, 2), cmpMaster(4, 2, 2), cmpMaster(3, 9, 1));

  /* 6. 原創題驗算 */
  DC q2 = { 1, 3, 2, 0, 0, 5 };   printf("Q f(n)=f(n/3)+2,f(1)=5: f(81)=%lld\n", dcRec(&q2, 81));
  DC q3 = { 3, 2, 1, 1, 0, 1 };   printf("Q 3f(n/2)+n: f(16)=%lld\n", dcRec(&q3, 16));
  DC q4 = { 4, 2, 1, 2, 0, 1 };   printf("Q 4f(n/2)+n^2: f(8)=%lld\n", dcRec(&q4, 8));
  DC q7 = { 3, 3, 4, 0, 1, 3 };   printf("Q 3T(n/3)+4,T(3)=3: T(9)=%lld T(27)=%lld T(81)=%lld\n", dcRec(&q7, 9), dcRec(&q7, 27), dcRec(&q7, 81));
  {
    long long f = 1;               /* f(n) = 2f(n/4) + sqrt(n)，f(1) = 1，n = 4^k */
    for (int k = 1; k <= 4; k++) { f = 2 * f + (1LL << k); printf("  2f(n/4)+sqrt n: f(%lld)=%lld\n", ipow(4, k), f); }
  }
  {
    long long t = 1, s = 1;        /* T(n)=2T(n-1)+1 與 T(n)=2T(n/2)+1，T(1)=1 */
    for (int n = 2; n <= 16; n++) t = 2 * t + 1;
    for (int n = 2; n <= 16; n *= 2) s = 2 * s + 1;
    printf("Hanoi 型 T(16)=%lld；分治型 T(16)=%lld\n", t, s);
  }
  return 0;
}
