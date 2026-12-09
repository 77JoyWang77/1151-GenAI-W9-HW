/* Generating Functions（生成函數）：多項式乘法取係數、廣義二項式、整數分割、用生成函數解遞迴
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined generating-functions.c -o gf
 */
#include <stdio.h>
#include <string.h>

#define MAXR 64

typedef struct { long long p, q; } Frac;   /* 分數 p/q，q > 0 */

long long gcdll(long long a, long long b) {
  if (a < 0) a = -a;
  if (b < 0) b = -b;
  while (b) { long long t = a % b; a = b; b = t; }
  return a;
}

Frac mkFrac(long long p, long long q) {
  Frac f;
  long long g;
  if (q < 0) { p = -p; q = -q; }
  g = gcdll(p, q);
  if (g == 0) g = 1;
  f.p = p / g; f.q = q / g;
  return f;
}

/* ---------- 1. 多項式乘法 = 係數的卷積 ---------- */
void polyMul(const long long a[], const long long b[], long long c[], int R) {
  long long t[MAXR + 1] = {0};
  for (int i = 0; i <= R; i++) {
    if (a[i] == 0) continue;
    for (int j = 0; i + j <= R; j++)
      t[i + j] += a[i] * b[j];                   /* x^i · x^j = x^(i+j) */
  }
  for (int k = 0; k <= R; k++) c[k] = t[k];       /* 只保留到 x^R */
}

/* 每個變數一個因式：allow[i][v] = 1 代表第 i 個變數可以「貢獻」v */
long long countSolutions(int m, int allow[][MAXR + 1], int R) {
  long long prod[MAXR + 1] = {1};                 /* 一開始是常數 1 */
  for (int i = 0; i < m; i++) {
    long long f[MAXR + 1];
    for (int v = 0; v <= R; v++) f[v] = allow[i][v];
    polyMul(prod, f, prod, R);                    /* 乘上第 i 個因式 */
  }
  return prod[R];                                 /* x^R 的係數 = 解的個數 */
}

/* 暴力法：一個變數一個變數試，用來驗算 countSolutions */
long long bruteSolutions(int m, int allow[][MAXR + 1], int R, int i) {
  long long cnt = 0;
  if (i == m) return R == 0;
  for (int v = 0; v <= R; v++)
    if (allow[i][v]) cnt += bruteSolutions(m, allow, R - v, i + 1);
  return cnt;
}

/* ---------- 2. 常用係數 ---------- */
long long binom(long long n, long long k) {
  long long r = 1;
  if (k < 0 || k > n) return 0;
  for (long long i = 1; i <= k; i++) r = r * (n - k + i) / i;   /* 每一步都整除 */
  return r;
}

/* 1/(1 − x)^n 的 x^k 係數：重複組合 C(n + k − 1, k) */
long long coefInvPow(int n, int k) {
  return binom(n + k - 1, k);
}

/* 廣義二項式係數 C(u, k) = u(u−1)…(u−k+1)/k!，u = un/ud 可以是負數或分數 */
Frac extBinom(long long un, long long ud, int k) {
  Frac r = mkFrac(1, 1);
  for (int i = 0; i < k; i++) {
    Frac t = mkFrac(un - i * ud, ud * (i + 1));  /* 乘上 (u − i)/(i + 1) */
    r = mkFrac(r.p * t.p, r.q * t.q);
  }
  return r;
}

/* ---------- 3. 整數分割 ---------- */
/* 乘上 1/(1 − x^k) = 1 + x^k + x^(2k) + …：由小到大累加，k 這個部分可以用任意次 */
void mulGeom(long long a[], int k, int R) {
  for (int n = k; n <= R; n++) a[n] += a[n - k];
}

/* 乘上 (1 + x^k)：k 這個部分最多用一次，要由大到小更新，避免同一項用兩次 */
void mulOnePlus(long long a[], int k, int R) {
  for (int n = R; n >= k; n--) a[n] += a[n - k];
}

void partitionCounts(int R, long long distinct[], long long odd[]) {
  for (int n = 0; n <= R; n++) distinct[n] = odd[n] = (n == 0);
  for (int k = 1; k <= R; k++) {
    mulOnePlus(distinct, k, R);                  /* Π (1 + x^k)：相異部分 */
    if (k % 2 == 1) mulGeom(odd, k, R);          /* Π 1/(1 − x^k)，k 奇數：奇數部分 */
  }
}

/* 暴力法：列舉每個部分 ≤ maxPart 的分割（非遞增），檢查 distinct / odd */
long long brutePart(int n, int maxPart, int needDistinct, int needOdd) {
  long long cnt = 0;
  if (n == 0) return 1;
  for (int p = (maxPart < n ? maxPart : n); p >= 1; p--) {
    if (needOdd && p % 2 == 0) continue;
    cnt += brutePart(n - p, needDistinct ? p - 1 : p, needDistinct, needOdd);
  }
  return cnt;
}

/* ---------- 4. 用生成函數解遞迴 ---------- */
/* a_n = c1 a_{n−1} + … + ck a_{n−k}（n ≥ k）：G(x) = P(x) / Q(x) */
void recGF(int k, const long long c[], const long long init[], long long P[], long long Q[]) {
  Q[0] = 1;
  for (int i = 1; i <= k; i++) Q[i] = -c[i];      /* Q(x) = 1 − c1 x − … − ck x^k */
  for (int j = 0; j < k; j++) {                   /* P 只剩前 k 項：P_j = a_j − Σ c_i a_{j−i} */
    P[j] = init[j];
    for (int i = 1; i <= j; i++) P[j] -= c[i] * init[j - i];
  }
}

/* 冪級數除法：P(x)/Q(x) 的前 N 項（Q[0] = 1）；比較 Q·G = P 兩邊 x^n 的係數 */
void seriesDiv(const long long P[], int np, const long long Q[], int nq, long long a[], int N) {
  for (int n = 0; n < N; n++) {
    long long v = n < np ? P[n] : 0;
    for (int i = 1; i < nq && i <= n; i++) v -= Q[i] * a[n - i];
    a[n] = v;
  }
}

/* (P0 + P1 x) / ((1 − r1 x)(1 − r2 x))，r1 ≠ r2：掩蓋法求 A/(1 − r1 x) + B/(1 − r2 x) */
void partial2(const long long P[], long long r1, long long r2, Frac *A, Frac *B) {
  *A = mkFrac(P[0] * r1 + P[1], r1 - r2);         /* 蓋住 (1 − r1 x)，代 x = 1/r1 */
  *B = mkFrac(P[0] * r2 + P[1], r2 - r1);         /* 蓋住 (1 − r2 x)，代 x = 1/r2 */
}

/* 重根 (P0 + P1 x) / (1 − r x)^2 = A/(1 − r x) + B/(1 − r x)^2 */
void partialRep(const long long P[], long long r, Frac *A, Frac *B) {
  *A = mkFrac(-P[1], r);                          /* 比較 x 的係數：−A r = P1 */
  *B = mkFrac(P[0] * r + P[1], r);                /* 比較常數項：A + B = P0 */
}

/* 照遞迴直接算，用來和生成函數的展開比對 */
void recurTerms(int k, const long long c[], const long long init[], long long a[], int N) {
  for (int n = 0; n < N; n++) {
    if (n < k) { a[n] = init[n]; continue; }
    a[n] = 0;
    for (int i = 1; i <= k; i++) a[n] += c[i] * a[n - i];
  }
}

/* ---------- 測試 ---------- */
static int fails = 0;
static void expect(int ok, const char *msg) {
  if (!ok) { printf("FAIL: %s\n", msg); fails++; }
}

static void setRange(int row[], int lo, int hi, int step, int coef, int R) {
  for (int v = 0; v <= R; v++) row[v] = 0;
  for (int x = lo; x <= hi && coef * x <= R; x += step) row[coef * x] = 1;
}

int main(void) {
  static int allow[8][MAXR + 1];
  int R;

  /* x1 + 2x2 + x3 = 17，2 ≤ x1 ≤ 5、3 ≤ x2 ≤ 6、4 ≤ x3 ≤ 7 → 8 */
  R = 17;
  setRange(allow[0], 2, 5, 1, 1, R);
  setRange(allow[1], 3, 6, 1, 2, R);
  setRange(allow[2], 4, 7, 1, 1, R);
  printf("x1+2x2+x3=17: %lld (brute %lld)\n", countSolutions(3, allow, R), bruteSolutions(3, allow, R, 0));
  expect(countSolutions(3, allow, R) == 8, "ncku-114-math-2");

  /* x1 ≥ 2、1 ≤ x2 ≤ 5、0 ≤ x3 ≤ 3：a_0..a_12 */
  printf("a_k:");
  for (R = 0; R <= 12; R++) {
    setRange(allow[0], 2, R, 1, 1, R);
    setRange(allow[1], 1, 5, 1, 1, R);
    setRange(allow[2], 0, 3, 1, 1, R);
    printf(" %lld", countSolutions(3, allow, R));
    expect(countSolutions(3, allow, R) == bruteSolutions(3, allow, R, 0), "nycu-110-math-5");
  }
  printf("\n");

  /* 頁面例子：x1 + x2 + x3 = 10，0 ≤ xi ≤ 4 → 6 */
  R = 10;
  for (int i = 0; i < 3; i++) setRange(allow[i], 0, 4, 1, 1, R);
  printf("x1+x2+x3=10, xi<=4: %lld\n", countSolutions(3, allow, R));
  expect(countSolutions(3, allow, R) == 6, "page ex");

  /* 1/(1 − x)^n 係數 = 重複組合 */
  for (int n = 1; n <= 5; n++)
    for (int k = 0; k <= 10; k++) {
      R = k;
      for (int i = 0; i < n; i++) setRange(allow[i], 0, k, 1, 1, R);
      expect(countSolutions(n, allow, R) == coefInvPow(n, k), "C(n+k-1,k)");
    }

  /* √(1 + x)：1, 1/2, −1/8, 1/16, −5/128 */
  printf("sqrt(1+x):");
  for (int k = 0; k <= 5; k++) { Frac f = extBinom(1, 2, k); printf(" %lld/%lld", f.p, f.q); }
  printf("\n");
  expect(extBinom(1, 2, 4).p == -5 && extBinom(1, 2, 4).q == 128, "ncku-113-math-2");
  /* (1 + x)^(−3)：C(−3, k) = (−1)^k C(k + 2, 2) */
  for (int k = 0; k <= 8; k++) {
    Frac f = extBinom(-3, 1, k);
    expect(f.q == 1 && f.p == (k % 2 ? -1 : 1) * binom(k + 2, 2), "(1+x)^-3");
  }

  /* 分割：相異部分 = 奇數部分 */
  {
    long long d[31], o[31];
    partitionCounts(30, d, o);
    printf("distinct/odd:");
    for (int n = 0; n <= 12; n++) printf(" %lld", d[n]);
    printf("\n");
    for (int n = 0; n <= 30; n++) {
      expect(d[n] == o[n], "Euler");
      expect(d[n] == brutePart(n, n, 1, 0), "distinct brute");
      expect(o[n] == brutePart(n, n, 0, 1), "odd brute");
    }
  }

  /* 遞迴：a_n = a_{n−1} + 6 a_{n−2}，a0 = 1、a1 = 8 */
  {
    long long c[3] = {0, 1, 6}, init[2] = {1, 8}, P[2], Q[3], g[10], it[10];
    Frac A, B;
    recGF(2, c, init, P, Q);
    seriesDiv(P, 2, Q, 3, g, 10);
    recurTerms(2, c, init, it, 10);
    partial2(P, 3, -2, &A, &B);
    printf("P = %lld + %lldx, A = %lld/%lld, B = %lld/%lld\n", P[0], P[1], A.p, A.q, B.p, B.q);
    for (int n = 0; n < 10; n++) {
      long long p3 = 1, pm2 = 1;
      for (int i = 0; i < n; i++) { p3 *= 3; pm2 *= -2; }
      expect(g[n] == it[n], "seriesDiv");
      expect(A.q == 1 && B.q == 1 && A.p * p3 + B.p * pm2 == it[n], "closed form");
    }
  }

  /* 重根：a_n = 4a_{n−1} − 4a_{n−2}，a0 = 1、a1 = 6 → (2n + 1)·2^n */
  {
    long long c[3] = {0, 4, -4}, init[2] = {1, 6}, P[2], Q[3], it[10];
    Frac A, B;
    recGF(2, c, init, P, Q);
    partialRep(P, 2, &A, &B);
    recurTerms(2, c, init, it, 10);
    for (int n = 0; n < 10; n++) {
      long long p2 = 1LL << n;
      expect(A.q == 1 && B.q == 1 && A.p * p2 + B.p * (n + 1) * p2 == it[n], "repeated root");
    }
  }

  /* 河內塔 a_n = 3a_{n−1} − 2a_{n−2}，a0 = 0、a1 = 1（等價於 2a_{n−1} + 1）→ 2^n − 1 */
  {
    long long c[3] = {0, 3, -2}, init[2] = {0, 1}, P[2], Q[3], g[12];
    recGF(2, c, init, P, Q);
    seriesDiv(P, 2, Q, 3, g, 12);
    for (int n = 0; n < 12; n++) expect(g[n] == (1LL << n) - 1, "hanoi");
  }

  if (fails == 0) printf("all tests passed\n");
  return fails != 0;
}
