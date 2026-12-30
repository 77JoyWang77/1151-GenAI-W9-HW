/* Modular Exponentiation and RSA（模指數與 RSA）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined modular-exponentiation.c
 * 所有模數 n 都假設 < 2^31，兩個 < n 的數相乘 < 2^62，不會超出 long long。
 */
#include <stdio.h>
#include <assert.h>

/* Euclid：gcd(a, b) = gcd(b, a mod b) */
long long euclid(long long a, long long b) {
  if (b == 0) return a;
  return euclid(b, a % b);
}

/* Extended Euclid：回傳 d = gcd(a, b)，並求出 x、y 使 d = a x + b y */
long long extEuclid(long long a, long long b, long long *x, long long *y) {
  if (b == 0) {                          /* gcd(a, 0) = a = a·1 + 0·0 */
    *x = 1; *y = 0;
    return a;
  }
  long long x1, y1;
  long long d = extEuclid(b, a % b, &x1, &y1);  /* d = b x1 + (a mod b) y1 */
  *x = y1;                               /* a mod b = a − ⌊a/b⌋ b，代入整理 */
  *y = x1 - (a / b) * y1;
  return d;
}

/* 模反元素：a x ≡ 1 (mod n)；gcd(a, n) ≠ 1 時不存在，回傳 -1 */
long long modInverse(long long a, long long n) {
  long long x, y;
  long long d = extEuclid(a % n, n, &x, &y);
  if (d != 1) return -1;
  return (x % n + n) % n;                /* x 可能是負的，調整到 0..n-1 */
}

/* 直接連乘：b − 1 次乘法，b 是 β 位元時要 2^β 量級的時間 */
long long modExpNaive(long long a, long long b, long long n) {
  long long d = 1 % n;
  for (long long i = 0; i < b; i++)
    d = d * (a % n) % n;
  return d;
}

/* Repeated squaring，由左到右：從最高位元往下掃，d = a^c mod n，c 是已讀過的位元 */
long long modExpL2R(long long a, long long b, long long n) {
  if (b == 0) return 1 % n;
  int k = 62;
  while (((b >> k) & 1) == 0) k--;       /* k = 最高位元的位置，b 有 k + 1 個位元 */
  long long d = a % n;                   /* 讀完最高位元：c = 1 */
  for (int i = k - 1; i >= 0; i--) {
    d = d * d % n;                       /* 平方：c 變成 2c */
    if ((b >> i) & 1)
      d = d * (a % n) % n;               /* 位元是 1：c 變成 2c + 1 */
  }
  return d;
}

/* Repeated squaring，由右到左：r · base^e 永遠等於 a^b (mod n) */
long long modExpR2L(long long a, long long b, long long n) {
  long long r = 1 % n, base = a % n, e = b;
  while (e > 0) {
    if (e & 1) r = r * base % n;         /* 最低位元是 1：把 base 乘進答案 */
    base = base * base % n;              /* base 從 a^(2^i) 變成 a^(2^(i+1)) */
    e >>= 1;                             /* 丟掉最低位元 */
  }
  return r;
}

typedef struct { long long n, e; } PublicKey;   /* 公開 */
typedef struct { long long n, d; } PrivateKey;  /* 只有本人知道 */

/* RSA 產生金鑰：p、q 是相異質數，e 要和 φ(n) 互質 */
int rsaKeygen(long long p, long long q, long long e, PublicKey *pub, PrivateKey *priv) {
  long long n = p * q, phi = (p - 1) * (q - 1);
  if (euclid(e, phi) != 1) return 0;     /* e 不合格：沒有反元素 */
  long long d = modInverse(e, phi);      /* e d ≡ 1 (mod φ(n)) */
  pub->n = n;  pub->e = e;
  priv->n = n; priv->d = d;
  return 1;
}

long long rsaEncrypt(long long m, PublicKey pub)   { return modExpL2R(m, pub.e, pub.n); }
long long rsaDecrypt(long long c, PrivateKey priv) { return modExpL2R(c, priv.d, priv.n); }

/* Miller–Rabin 的一次測試：回傳 1 代表 a 證明了 n 是合數（n 為奇數且 > 2） */
int witness(long long a, long long n) {
  long long u = n - 1;
  int t = 0;
  while (u % 2 == 0) { u /= 2; t++; }    /* n − 1 = 2^t · u，u 是奇數 */
  long long x = modExpR2L(a, u, n);
  for (int i = 0; i < t; i++) {
    long long y = x * x % n;
    if (y == 1 && x != 1 && x != n - 1)
      return 1;                          /* 找到 1 的非平凡平方根：n 一定是合數 */
    x = y;
  }
  return x != 1;                         /* a^(n−1) ≢ 1：Fermat 測試就不通過 */
}

/* ---------- 測試 ---------- */
static int popcount(long long b) { int c = 0; while (b) { c += (int)(b & 1); b >>= 1; } return c; }
static int bits(long long b) { int c = 0; while (b) { c++; b >>= 1; } return c; }

int main(void) {
  /* gcd 與 extended Euclid */
  assert(euclid(161, 28) == 7);
  long long x, y, d;
  d = extEuclid(161, 28, &x, &y);
  printf("extEuclid(161, 28) = %lld, x = %lld, y = %lld\n", d, x, y);
  assert(d == 7 && 161 * x + 28 * y == 7);
  d = extEuclid(55, 101, &x, &y);
  printf("extEuclid(55, 101) = %lld, x = %lld, y = %lld\n", d, x, y);
  assert(modInverse(55, 101) == 90);
  assert(modInverse(6, 15) == -1);
  for (long long a = 1; a < 200; a++)
    for (long long n = 2; n < 200; n++) {
      long long inv = modInverse(a, n);
      if (euclid(a, n) == 1) assert(inv >= 0 && inv < n && a * inv % n == 1 % n);
      else assert(inv == -1);
    }

  /* 三種模指數結果一致 */
  for (long long n = 1; n < 60; n++)
    for (long long a = 0; a < 70; a++)
      for (long long b = 0; b < 300; b++) {
        long long r = modExpNaive(a, b, n);
        assert(modExpL2R(a, b, n) == r);
        assert(modExpR2L(a, b, n) == r);
      }
  printf("5^117 mod 19 = %lld\n", modExpL2R(5, 117, 19));
  printf("3^200 mod 1000 = %lld\n", modExpL2R(3, 200, 1000));
  printf("b = 117: bits = %d, ones = %d\n", bits(117), popcount(117));

  /* RSA 小例子：p = 17, q = 23, e = 3 */
  PublicKey pub; PrivateKey priv;
  assert(rsaKeygen(17, 23, 3, &pub, &priv));
  printf("RSA n = %lld, e = %lld, d = %lld\n", pub.n, pub.e, priv.d);
  long long c = rsaEncrypt(65, pub);
  printf("encrypt 65 -> %lld, decrypt -> %lld\n", c, rsaDecrypt(c, priv));
  for (long long m = 0; m < pub.n; m++) assert(rsaDecrypt(rsaEncrypt(m, pub), priv) == m);
  assert(!rsaKeygen(17, 23, 11, &pub, &priv));   /* gcd(11, 352) = 11 */

  /* Miller–Rabin：561 = 3·11·17 是 Carmichael 數 */
  assert(modExpR2L(2, 560, 561) == 1);          /* Fermat 測試騙過了 */
  assert(witness(2, 561) == 1);                  /* Miller–Rabin 抓得到 */
  for (long long n = 3; n < 3000; n += 2) {
    int prime = 1;
    for (long long k = 3; k * k <= n; k += 2) if (n % k == 0) prime = 0;
    for (long long a = 2; a < n && a < 40; a++)
      if (prime) assert(witness(a, n) == 0);     /* 質數永遠不會被判成合數 */
  }
  printf("all tests passed\n");
  return 0;
}
