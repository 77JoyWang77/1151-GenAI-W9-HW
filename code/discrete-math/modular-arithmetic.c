/* Divisibility and Modular Arithmetic（整除與同餘）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined modular-arithmetic.c
 * 內容：除法演算法（餘數非負）、試除法與質因數分解、因數個數與因數和、φ(n)、
 *       9 與 11 的倍數判別、快速冪、擴展歐幾里得與模反元素、線性同餘式、
 *       中國剩餘定理（互質構造、非互質合併）、階
 */
#include <stdio.h>
#include <stdlib.h>

#define CHECK(c) do { if (!(c)) { printf("FAIL line %d: %s\n", __LINE__, #c); exit(1); } } while (0)

/* d | a：存在整數 k 使 a = d k（d ≠ 0） */
int divides(long long d, long long a) {
  return d != 0 && a % d == 0;
}

/* 除法演算法：a = d q + r，0 <= r < |d|（數學上的餘數一定非負） */
void divAlg(long long a, long long d, long long *q, long long *r) {
  *q = a / d;                            /* C 的 / 向 0 截斷 */
  *r = a % d;                            /* C 的 % 和被除數 a 同號，可能是負的 */
  if (*r < 0) {                          /* 調整成 0 <= r < |d| */
    if (d > 0) { *r += d; *q -= 1; }
    else       { *r -= d; *q += 1; }
  }
}

/* a mod m（m > 0），結果一定落在 0..m-1 */
long long mod(long long a, long long m) {
  return ((a % m) + m) % m;
}

/* 試除法：只要試到 √n */
int isPrime(long long n) {
  if (n < 2) return 0;
  for (long long d = 2; d * d <= n; d++)
    if (n % d == 0) return 0;            /* 找到不超過 √n 的因數 */
  return 1;
}

/* 質因數分解 n = p[0]^e[0] × p[1]^e[1] × …，回傳相異質因數個數 */
int factorize(long long n, long long p[], int e[]) {
  int k = 0;
  for (long long d = 2; d * d <= n; d++) {
    if (n % d) continue;
    p[k] = d; e[k] = 0;
    while (n % d == 0) { n /= d; e[k]++; }
    k++;
  }
  if (n > 1) { p[k] = n; e[k] = 1; k++; } /* 剩下的 > 1 一定是質數 */
  return k;
}

/* 因數個數 τ(n) = ∏(e_i + 1) */
long long numDivisors(long long n) {
  long long p[64], t = 1;
  int e[64], k = factorize(n, p, e);
  for (int i = 0; i < k; i++) t *= e[i] + 1;
  return t;
}

/* 因數和 σ(n) = ∏(1 + p + p^2 + … + p^e) */
long long sumDivisors(long long n) {
  long long p[64], s = 1;
  int e[64], k = factorize(n, p, e);
  for (int i = 0; i < k; i++) {
    long long term = 1, pk = 1;
    for (int j = 1; j <= e[i]; j++) { pk *= p[i]; term += pk; }
    s *= term;
  }
  return s;
}

/* Euler φ(n) = n ∏(1 − 1/p) */
long long phi(long long n) {
  long long p[64], r = n;
  int e[64], k = factorize(n, p, e);
  for (int i = 0; i < k; i++) r = r / p[i] * (p[i] - 1);
  return r;
}

/* 9 的倍數判別：10 ≡ 1 (mod 9)，所以 n ≡ 各位數字和 */
int mod9(const char *digits) {
  int s = 0;
  for (int i = 0; digits[i]; i++) s += digits[i] - '0';
  return s % 9;
}

/* 11 的倍數判別：10 ≡ −1 (mod 11)，從個位起 + − + − 交錯相加 */
int mod11(const char *digits) {
  int n = 0, s = 0;
  while (digits[n]) n++;
  for (int i = n - 1, sign = 1; i >= 0; i--, sign = -sign)
    s += sign * (digits[i] - '0');
  return (int)mod(s, 11);
}

/* 快速冪（平方乘法）：a^n mod m，O(log n) 次乘法 */
long long powmod(long long a, long long n, long long m) {
  long long result = 1 % m;
  a = mod(a, m);
  while (n > 0) {
    if (n & 1) result = result * a % m;  /* 這一位是 1：乘入 a^(2^k) */
    a = a * a % m;                       /* 底數平方：a^(2^k) → a^(2^(k+1)) */
    n >>= 1;                             /* 看下一個二進位位元 */
  }
  return result;
}

/* 擴展歐幾里得：回傳 g = gcd(a, b)，並求出 x、y 使 a x + b y = g */
long long extgcd(long long a, long long b, long long *x, long long *y) {
  long long r0 = a, r1 = b, s0 = 1, s1 = 0, t0 = 0, t1 = 1;
  while (r1 != 0) {
    long long q = r0 / r1, t;
    t = r0 - q * r1; r0 = r1; r1 = t;    /* 輾轉相除：r(i+1) = r(i-1) − q r(i) */
    t = s0 - q * s1; s0 = s1; s1 = t;    /* 係數照同樣的式子更新 */
    t = t0 - q * t1; t0 = t1; t1 = t;
  }
  *x = s0; *y = t0;
  return r0;
}

/* 模反元素：a x ≡ 1 (mod m)，不存在時回傳 -1 */
long long modinv(long long a, long long m) {
  long long x, y;
  long long g = extgcd(mod(a, m), m, &x, &y);
  if (g != 1) return -1;                 /* gcd(a, m) ≠ 1：沒有反元素 */
  return mod(x, m);                      /* x 可能是負的，取 mod 拉回 0..m-1 */
}

/* 線性同餘式 a x ≡ b (mod m)：回傳解的個數（0 或 d 個），解放在 sol[] */
int solveLinear(long long a, long long b, long long m, long long sol[]) {
  long long x, y;
  long long d = extgcd(mod(a, m), m, &x, &y);
  if (mod(b, d) != 0) return 0;          /* d 不整除 b：無解 */
  long long m2 = m / d;
  long long x0 = mod(mod(x, m2) * mod(b / d, m2), m2); /* (a/d) x ≡ b/d (mod m/d) */
  for (long long k = 0; k < d; k++) sol[k] = x0 + k * m2;   /* 共 d 個解，間隔 m/d */
  return (int)d;
}

/* 中國剩餘定理（模數兩兩互質）：x ≡ a[i] (mod m[i])，回傳 0..M-1 的唯一解 */
long long crt(int n, const long long a[], const long long m[], long long *Mout) {
  long long M = 1, x = 0;
  for (int i = 0; i < n; i++) M *= m[i];
  for (int i = 0; i < n; i++) {
    long long Mi = M / m[i];             /* 其他模數的乘積 */
    long long yi = modinv(Mi, m[i]);     /* Mi yi ≡ 1 (mod m[i]) */
    x = (x + mod(a[i], m[i]) * Mi % M * yi) % M;  /* 這一項 mod m[i] 是 a[i]，mod 其他 m[j] 是 0 */
  }
  *Mout = M;
  return x;
}

/* 非互質也能用：把 x ≡ a1 (mod m1) 和 x ≡ a2 (mod m2) 合併成 x ≡ a (mod lcm)，無解回傳 0 */
int crtMerge(long long a1, long long m1, long long a2, long long m2, long long *a, long long *m) {
  long long p, q;
  long long g = extgcd(m1, m2, &p, &q);  /* m1 p + m2 q = g */
  if (mod(a2 - a1, g) != 0) return 0;    /* g 不整除 a2 − a1：兩條互相矛盾 */
  long long L = m1 / g * m2;             /* lcm(m1, m2) */
  long long t = mod(mod((a2 - a1) / g, m2 / g) * mod(p, m2 / g), m2 / g); /* m1 t ≡ a2 − a1 (mod m2) */
  *a = mod(a1 + m1 * t, L);
  *m = L;
  return 1;
}

/* 階：最小的 k ≥ 1 使 a^k ≡ 1 (mod m)，gcd(a, m) ≠ 1 時回傳 0 */
long long order(long long a, long long m) {
  long long x, y;
  if (extgcd(mod(a, m), m, &x, &y) != 1) return 0;
  long long v = mod(a, m), k = 1;
  while (v != 1 % m) { v = v * mod(a, m) % m; k++; }
  return k;
}

static long long gcdll(long long a, long long b) {
  while (b) { long long t = a % b; a = b; b = t; }
  return a < 0 ? -a : a;
}

int main(void) {
  /* 1. 除法演算法：r 一定在 0..|d|-1，且 a = d q + r */
  for (long long a = -60; a <= 60; a++)
    for (long long d = -9; d <= 9; d++) {
      if (d == 0) continue;
      long long q, r;
      divAlg(a, d, &q, &r);
      CHECK(a == d * q + r && r >= 0 && r < llabs(d));
    }
  long long q, r;
  divAlg(-17, 5, &q, &r);
  CHECK(q == -4 && r == 3);
  CHECK(-17 / 5 == -3 && -17 % 5 == -2);  /* C 的結果 */
  CHECK(mod(-17, 5) == 3 && mod(-7, 3) == 2);
  printf("-17 = 5 * %lld + %lld；C: -17 / 5 = %d, -17 %% 5 = %d\n", q, r, -17 / 5, -17 % 5);

  /* 2. 整除性質：a|b 且 a|c ⇒ a|(mb + nc) */
  for (int a = 1; a <= 12; a++)
    for (int b = -(30 / a) * a; b <= 30; b += a)
      for (int c = -(30 / a) * a; c <= 30; c += a)
        for (int m = -3; m <= 3; m++)
          for (int n = -3; n <= 3; n++) CHECK(divides(a, m * b + n * c));

  /* 3. 質數、分解、τ、σ、φ：和暴力比對 */
  for (long long n = 1; n <= 2000; n++) {
    long long t = 0, s = 0, f = 0;
    for (long long d = 1; d <= n; d++) {
      if (n % d == 0) { t++; s += d; }
      if (gcdll(d, n) == 1) f++;
    }
    CHECK(numDivisors(n) == t && sumDivisors(n) == s && phi(n) == f);
    CHECK(isPrime(n) == (t == 2));
  }
  printf("tau(360) = %lld, sigma(360) = %lld, phi(90) = %lld, phi(100) = %lld\n",
         numDivisors(360), sumDivisors(360), phi(90), phi(100));
  CHECK(numDivisors(360) == 24 && sumDivisors(360) == 1170 && phi(90) == 24);

  /* 4. 9 與 11 的判別 */
  CHECK(mod9("918273645") == 918273645 % 9 && mod11("918273645") == 918273645 % 11);
  printf("918273645 mod 9 = %d, mod 11 = %d\n", mod9("918273645"), mod11("918273645"));

  /* 5. 快速冪 = 逐次相乘；Euler 降指數 */
  for (long long m = 1; m <= 60; m++)
    for (long long a = -5; a <= 20; a++)
      for (long long n = 0; n <= 70; n++) {
        long long v = 1 % m;
        for (long long i = 0; i < n; i++) v = v * mod(a, m) % m;
        CHECK(powmod(a, n, m) == v);
        if (m > 1 && gcdll(a, m) == 1) CHECK(powmod(a, n % phi(m), m) == v);
      }
  CHECK(powmod(3, 8, 7) == 2 && powmod(2, 20, 13) == 9 && powmod(9, 7776, 11) == 9);
  CHECK(powmod(2, 100, 7) == 2 && powmod(7, 2026, 10) == 9);
  printf("3^8 mod 7 = %lld, 2^20 mod 13 = %lld, 9^7776 mod 11 = %lld, 2^100 mod 7 = %lld\n",
         powmod(3, 8, 7), powmod(2, 20, 13), powmod(9, 7776, 11), powmod(2, 100, 7));

  /* 6. 擴展歐幾里得、反元素 */
  for (long long a = -40; a <= 40; a++)
    for (long long b = 1; b <= 40; b++) {
      long long x, y, g = extgcd(a, b, &x, &y);
      CHECK(a * x + b * y == g && llabs(g) == gcdll(a, b));
      long long inv = modinv(a, b);
      if (b > 1 && gcdll(a, b) == 1) CHECK(inv >= 0 && mod(a * inv, b) == 1);
      if (gcdll(a, b) != 1) CHECK(inv == -1);
    }
  CHECK(modinv(23, 82) == 25 && modinv(7, 26) == 15);
  printf("23^-1 mod 82 = %lld, 7^-1 mod 26 = %lld\n", modinv(23, 82), modinv(7, 26));

  /* 7. 線性同餘式：和暴力比對 */
  long long sol[64];
  for (long long m = 2; m <= 30; m++)
    for (long long a = 0; a < m; a++)
      for (long long b = 0; b < m; b++) {
        int k = solveLinear(a, b, m, sol), cnt = 0;
        for (long long x = 0; x < m; x++) if (mod(a * x - b, m) == 0) cnt++;
        CHECK(k == cnt);
        for (int i = 0; i < k; i++) CHECK(sol[i] >= 0 && sol[i] < m && mod(a * sol[i] - b, m) == 0);
      }
  int k = solveLinear(6, 4, 10, sol);
  printf("6x = 4 (mod 10): %d 個解 %lld, %lld\n", k, sol[0], sol[1]);

  /* 8. 中國剩餘定理 */
  long long A[3] = {2, 3, 2}, Mm[3] = {3, 5, 7}, M;
  long long x = crt(3, A, Mm, &M);
  CHECK(x == 23 && M == 105);
  printf("x = 2 (3), 3 (5), 2 (7) => x = %lld (mod %lld)\n", x, M);
  for (long long m1 = 2; m1 <= 15; m1++)
    for (long long m2 = 2; m2 <= 15; m2++)
      for (long long a1 = 0; a1 < m1; a1++)
        for (long long a2 = 0; a2 < m2; a2++) {
          long long ra, rm;
          int ok = crtMerge(a1, m1, a2, m2, &ra, &rm);
          long long L = m1 / gcdll(m1, m2) * m2, found = -1;
          for (long long t = 0; t < L; t++) if (t % m1 == a1 && t % m2 == a2) { found = t; break; }
          CHECK(ok == (found >= 0));
          if (ok) CHECK(ra == found && rm == L);
          if (gcdll(m1, m2) == 1) {
            long long aa[2] = {a1, a2}, mm[2] = {m1, m2}, MM;
            CHECK(crt(2, aa, mm, &MM) == found);
          }
        }
  long long ra, rm;
  CHECK(crtMerge(1, 4, 3, 6, &ra, &rm) && ra == 9 && rm == 12);
  CHECK(!crtMerge(1, 4, 2, 6, &ra, &rm));

  /* 9. 階 */
  CHECK(order(2, 13) == 12 && order(2, 31) == 5 && order(2, 7) == 3);
  printf("ord_13(2) = %lld, ord_31(2) = %lld\n", order(2, 13), order(2, 31));

  printf("All tests passed.\n");
  return 0;
}
