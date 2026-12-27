/* Inclusion–Exclusion（排容原理）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined inclusion-exclusion.c -o ie
 * 內容：
 *   1. 二項式係數、gcd / lcm
 *   2. 整除計數：區間 [lo, hi] 中被 d1, …, dk 至少一個整除的個數（逐層加減）
 *   3. 映成函數個數、第二類 Stirling 數
 *   4. 錯排 D_n：排容公式與遞迴
 *   5. 有上限的整數解 x1 + … + xk = n，0 ≤ xi ≤ c
 *   6. Euler φ(n)、用排容數質數
 *   main() 用暴力列舉驗算每一個公式
 */
#include <stdio.h>
#include <string.h>

/* ---------- 1. 基本工具 ---------- */
long long binom(int n, int k) {
  long long r = 1;
  if (k < 0 || n < 0 || k > n) return 0;
  for (int i = 1; i <= k; i++) r = r * (n - k + i) / i;   /* 每一步都整除 */
  return r;
}

long long gcdll(long long a, long long b) {
  while (b != 0) { long long t = a % b; a = b; b = t; }
  return a;
}

long long lcmll(long long a, long long b) { return a / gcdll(a, b) * b; }

int popcount(int x) {
  int c = 0;
  for (; x; x >>= 1) c += x & 1;
  return c;
}

/* ---------- 2. 整除計數 ---------- */
/* [lo, hi] 中 d 的倍數個數（lo ≥ 1）：1～hi 的倍數扣掉 1～(lo − 1) 的倍數 */
long long countDiv(long long lo, long long hi, long long d) {
  return hi / d - (lo - 1) / d;
}

/* [lo, hi] 中被 d[0..k−1] 至少一個整除的個數：第 r 層是所有 r 個集合的交集 */
long long unionDivisible(long long lo, long long hi, const long long d[], int k) {
  long long total = 0;
  for (int r = 1; r <= k; r++) {                  /* 第 r 層：r 個集合的交集 */
    int sign = (r % 2 == 1) ? 1 : -1;             /* 奇數層加、偶數層減 */
    for (int mask = 1; mask < (1 << k); mask++) {
      if (popcount(mask) != r) continue;
      long long L = 1;
      for (int i = 0; i < k; i++)
        if (mask & (1 << i)) L = lcmll(L, d[i]);  /* 同時被整除 ⇔ 被 lcm 整除 */
      total += sign * countDiv(lo, hi, L);
    }
  }
  return total;
}

/* 都不被整除的個數：補集形式 */
long long noneDivisible(long long lo, long long hi, const long long d[], int k) {
  return (hi - lo + 1) - unionDivisible(lo, hi, d, k);
}

/* ---------- 3. 映成函數 ---------- */
/* |A| = m 映成到 |B| = n：扣掉「某些值沒被打到」 */
long long onto(int m, int n) {
  long long total = 0, p;
  for (int k = 0; k <= n; k++) {                  /* k 個指定的值沒被打到 */
    p = 1;
    for (int i = 0; i < m; i++) p *= (n - k);     /* 剩下 n − k 個值任意選：(n − k)^m */
    total += (k % 2 == 0 ? 1 : -1) * binom(n, k) * p;
  }
  return total;
}

/* 第二類 Stirling 數：映成函數的值沒有編號，除以 n! */
long long stirling2(int m, int n) {
  long long f = 1;
  for (int i = 2; i <= n; i++) f *= i;
  return onto(m, n) / f;
}

/* ---------- 4. 錯排 ---------- */
/* 排容：D_n = Σ (−1)^k C(n, k)(n − k)! */
long long derangeIE(int n) {
  long long total = 0, fact[21];
  fact[0] = 1;
  for (int i = 1; i <= n; i++) fact[i] = fact[i - 1] * i;
  for (int k = 0; k <= n; k++)                    /* k 個指定的位置放回原位 */
    total += (k % 2 == 0 ? 1 : -1) * binom(n, k) * fact[n - k];
  return total;
}

/* 遞迴：D_n = (n − 1)(D_{n−1} + D_{n−2})，D_1 = 0、D_2 = 1 */
long long derangeRec(int n) {
  long long a = 1, b = 0, c;                      /* a = D_0，b = D_1 */
  if (n == 0) return 1;
  for (int i = 2; i <= n; i++) {
    c = (i - 1) * (b + a);
    a = b; b = c;
  }
  return b;
}

/* ---------- 5. 有上限的整數解 ---------- */
/* x1 + … + xk = n，0 ≤ xi ≤ c：扣掉「某些 xi ≥ c + 1」 */
long long boundedSolutions(int k, int n, int c) {
  long long total = 0;
  for (int j = 0; j <= k; j++) {                  /* j 個指定的變數超過上限 */
    int rest = n - j * (c + 1);                   /* 先各發 c + 1 個給它們 */
    if (rest < 0) break;
    total += (j % 2 == 0 ? 1 : -1) * binom(k, j) * binom(rest + k - 1, k - 1);
  }
  return total;
}

/* ---------- 6. Euler φ 與質數 ---------- */
/* φ(n)：1～n 中不被 n 的任何質因數整除的個數 */
long long phiIE(long long n) {
  long long p[16], m = n;
  int k = 0;
  for (long long q = 2; q * q <= m; q++)
    if (m % q == 0) { p[k++] = q; while (m % q == 0) m /= q; }
  if (m > 1) p[k++] = m;                          /* 剩下的大質因數 */
  return noneDivisible(1, n, p, k);
}

/* 2～N 的質數個數：不被 √N 以內質數整除的數，加回那些質數本身、扣掉 1 */
long long primesIE(long long N) {
  long long p[16];
  int k = 0;
  for (long long q = 2; q * q <= N; q++) {
    int isPrime = 1;
    for (int i = 0; i < k; i++) if (q % p[i] == 0) isPrime = 0;
    if (isPrime) p[k++] = q;
  }
  return noneDivisible(1, N, p, k) + k - 1;
}

/* ---------- 暴力驗算 ---------- */
static long long bruteUnion(long long lo, long long hi, const long long d[], int k) {
  long long c = 0;
  for (long long x = lo; x <= hi; x++) {
    int hit = 0;
    for (int i = 0; i < k; i++) if (x % d[i] == 0) hit = 1;
    c += hit;
  }
  return c;
}

static long long bruteOnto(int m, int n) {
  int f[12];
  long long c = 0, total = 1;
  for (int i = 0; i < m; i++) total *= n;
  for (long long code = 0; code < total; code++) {
    long long t = code;
    int seen = 0;
    for (int i = 0; i < m; i++) { f[i] = (int)(t % n); t /= n; seen |= 1 << f[i]; }
    if (seen == (1 << n) - 1) c++;
  }
  return c;
}

static int perm[10], used[10];
static long long bruteDerange(int pos, int n) {
  long long c = 0;
  if (pos == n) return 1;
  for (int v = 0; v < n; v++) {
    if (used[v] || v == pos) continue;
    used[v] = 1; perm[pos] = v;
    c += bruteDerange(pos + 1, n);
    used[v] = 0;
  }
  return c;
}

static long long bruteBounded(int k, int n, int c) {
  if (k == 0) return n == 0;
  long long s = 0;
  for (int v = 0; v <= c && v <= n; v++) s += bruteBounded(k - 1, n - v, c);
  return s;
}

static long long brutePhi(long long n) {
  long long c = 0;
  for (long long x = 1; x <= n; x++) c += gcdll(x, n) == 1;
  return c;
}

static long long brutePrimes(long long N) {
  long long c = 0;
  for (long long x = 2; x <= N; x++) {
    int ok = 1;
    for (long long q = 2; q * q <= x; q++) if (x % q == 0) { ok = 0; break; }
    c += ok;
  }
  return c;
}

/* 長度 10、含五個連續 1 或五個連續 0 */
static int hasRun(int s, int len, int bit) {
  int run = 0;
  for (int i = 0; i < len; i++) {
    run = (((s >> i) & 1) == bit) ? run + 1 : 0;
    if (run >= 5) return 1;
  }
  return 0;
}

int main(void) {
  int fail = 0;
  /* 考古題：1000～5000 不被 4、5、6 整除 */
  long long d1[] = {4, 5, 6};
  long long a1 = noneDivisible(1000, 5000, d1, 3);
  printf("1000..5000 none of 4,5,6 = %lld (brute %lld)\n", a1, 4001 - bruteUnion(1000, 5000, d1, 3));
  fail |= a1 != 2132;
  /* 考古題：100～999 被 3、5、7 至少一個整除 */
  long long d2[] = {3, 5, 7};
  long long a2 = unionDivisible(100, 999, d2, 3);
  printf("100..999 any of 3,5,7 = %lld (brute %lld)\n", a2, bruteUnion(100, 999, d2, 3));
  fail |= a2 != 488;
  /* 四個集合 */
  long long d3[] = {2, 3, 5, 7};
  printf("1..1000 any of 2,3,5,7 = %lld (brute %lld)\n", unionDivisible(1, 1000, d3, 4), bruteUnion(1, 1000, d3, 4));
  fail |= unionDivisible(1, 1000, d3, 4) != bruteUnion(1, 1000, d3, 4);
  printf("1..100 any of 2,3,5 = %lld; none = %lld\n", unionDivisible(1, 100, d3, 3), noneDivisible(1, 100, d3, 3));
  /* 隨機檢查整除公式 */
  for (long long lo = 1; lo <= 30; lo += 7)
    for (long long hi = lo; hi <= 400; hi += 37) {
      long long dd[] = {4, 6, 9, 10};
      for (int k = 1; k <= 4; k++) fail |= unionDivisible(lo, hi, dd, k) != bruteUnion(lo, hi, dd, k);
    }

  /* 映成 */
  for (int m = 1; m <= 9; m++)
    for (int n = 1; n <= 5; n++) fail |= onto(m, n) != bruteOnto(m, n);
  printf("onto(9,3) = %lld, C(8,3)*onto = %lld, S(9,3) = %lld, onto(8,3) = %lld, S(8,3) = %lld\n",
         onto(9, 3), binom(8, 3) * onto(9, 3), stirling2(9, 3), onto(8, 3), stirling2(8, 3));
  printf("onto(5,3) = %lld onto(6,4) = %lld onto(7,3) = %lld onto(4,4) = %lld onto(3,4) = %lld\n",
         onto(5, 3), onto(6, 4), onto(7, 3), onto(4, 4), onto(3, 4));

  /* 錯排 */
  for (int n = 0; n <= 9; n++) {
    memset(used, 0, sizeof used);
    long long b = bruteDerange(0, n);
    printf("D_%d = %lld (rec %lld, brute %lld)\n", n, derangeIE(n), derangeRec(n), b);
    fail |= derangeIE(n) != b || derangeRec(n) != b;
  }
  for (int n = 10; n <= 20; n++) fail |= derangeIE(n) != derangeRec(n);

  /* 有上限的整數解 */
  for (int k = 1; k <= 5; k++)
    for (int n = 0; n <= 25; n++)
      for (int c = 0; c <= 8; c++) fail |= boundedSolutions(k, n, c) != bruteBounded(k, n, c);
  printf("bounded(5,36,8) = %lld (brute %lld)\n", boundedSolutions(5, 36, 8), bruteBounded(5, 36, 8));
  fail |= boundedSolutions(5, 36, 8) != 70;
  printf("bounded(3,10,4) = %lld bounded(4,12,5) = %lld bounded(3,15,6) = %lld bounded(4,10,3) = %lld\n",
         boundedSolutions(3, 10, 4), boundedSolutions(4, 12, 5), boundedSolutions(3, 15, 6), boundedSolutions(4, 10, 3));

  /* φ 與質數 */
  for (long long n = 1; n <= 500; n++) fail |= phiIE(n) != brutePhi(n);
  printf("phi(90) = %lld phi(100) = %lld phi(360) = %lld phi(1001) = %lld\n", phiIE(90), phiIE(100), phiIE(360), phiIE(1001));
  for (long long N = 2; N <= 300; N++) fail |= primesIE(N) != brutePrimes(N);
  printf("primes<=100 = %lld primes<=120 = %lld primes<=200 = %lld\n", primesIE(100), primesIE(120), primesIE(200));

  /* 字串：五個連續 1 或五個連續 0 */
  int cnt = 0, c1 = 0, both = 0;
  for (int s = 0; s < 1024; s++) {
    int x = hasRun(s, 10, 1), y = hasRun(s, 10, 0);
    cnt += x || y; c1 += x; both += x && y;
  }
  printf("bit strings: |A| = %d, |A and B| = %d, union = %d\n", c1, both, cnt);
  fail |= cnt != 222;

  printf(fail ? "SOME CHECK FAILED\n" : "all checks ok\n");
  return fail;
}
