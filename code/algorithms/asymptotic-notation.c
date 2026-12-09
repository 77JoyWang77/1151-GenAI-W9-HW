/* 漸近符號：用程式驗證 O、Ω、Θ、o、ω 的判斷
 * 編譯：gcc -std=c99 -Wall -Wextra -O2 asymptotic-notation.c -lm
 */
#include <stdio.h>
#include <math.h>

#define NB 10          /* 基底個數 */
#define MAXX 256       /* 取樣點 n = 2^x 的 x 上限 */
#define EPS 1e-9

/* ---------- 1. 用「lg f 的主項」判斷成長速度 ----------
 * 把 lg f(n) 寫成下列基底的線性組合（常數項丟掉），基底由快到慢排好：
 *   0: n lg n   1: n   2: √n   3: lg² n   4: lg n·lg lg n   5: lg n
 *   6: √(lg n)  7: lg lg n   8: lg lg lg n   9: lg(lg* n)
 * 例如 n² → lg = 2 lg n → {5: 2}；n! → n lg n − 1.44n + 0.5 lg n → {0: 1, 1: −1.44, 5: 0.5}
 */
typedef struct {
  const char *name;
  double t[NB];        /* lg f(n) 在各基底的係數 */
} Growth;

int classify(const double tf[NB], const double tg[NB]) {
  for (int k = 0; k < NB; k++) {
    double d = tf[k] - tg[k];                    /* lg f − lg g 在這個基底的係數 */
    if (fabs(d) > EPS) return d > 0 ? 1 : -1;    /* 主項係數 > 0：差 → +∞，f = ω(g)；< 0：f = o(g) */
  }
  return 0;                                      /* 只差常數：f/g 夾在兩個正常數之間，Θ */
}

/* 依成長速度由慢到快排序（插入排序，比較用 classify） */
void sortByGrowth(Growth a[], int m) {
  for (int i = 1; i < m; i++) {
    Growth key = a[i];
    int j = i - 1;
    while (j >= 0 && classify(a[j].t, key.t) > 0) {  /* a[j] 長得比 key 快：往右挪 */
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;                              /* 停在第一個不比 key 快的函數後面 */
  }
}

/* ---------- 2. 從比值表找 c 與 n0 ----------
 * lr[x] = lg(f(n)/g(n))，n = 2^x，x = 2..X（從 n = 4 開始取樣，lg lg n 這類函數才是正的）。
 */
int findStart(const double lr[], int X, double lo, double hi) {
  int x0 = X + 1;
  for (int x = X; x >= 2; x--) {                 /* 從右往左找，遇到第一個不合的點就停 */
    if (lr[x] < lo || lr[x] > hi) break;
    x0 = x;
  }
  return x0;                                     /* x ≥ x0 的取樣點都滿足 lo ≤ lr[x] ≤ hi */
}

/* kind：−1 表示 f = o(g)、0 表示 Θ、1 表示 ω（由極限或主項判斷而來） */
void boundOf(const double lr[], int X, int kind) {
  if (kind < 0) {                                /* f/g → 0：取 c = 1，找 f ≤ g 開始一直成立的 n0 */
    int x0 = findStart(lr, X, -INFINITY, 0);
    printf("  f = O(g)：c = 1，n0 = 2^%d\n", x0);
  } else if (kind > 0) {                         /* f/g → ∞：取 c = 1，找 f ≥ g 開始一直成立的 n0 */
    int x0 = findStart(lr, X, 0, INFINITY);
    printf("  f = Ω(g)：c = 1，n0 = 2^%d\n", x0);
  } else {                                       /* f/g → L：從 n0 起夾在 L/2 與 2L 之間 */
    double L = lr[X];
    int x0 = findStart(lr, X, L - 1, L + 1);
    double lo = L, hi = L;
    for (int x = x0; x <= X; x++) {
      if (lr[x] < lo) lo = lr[x];
      if (lr[x] > hi) hi = lr[x];
    }
    printf("  f = Θ(g)：c1 = %.4g，c2 = %.4g，n0 = 2^%d\n", pow(2, lo), pow(2, hi), x0);
  }
}

/* ---------- 3. 幾個 lg f(n) 的數值（x = lg n） ---------- */
double lgPoly(double x) { return log2(3 * pow(2, 2 * x) + 10 * pow(2, x)); }  /* 3n² + 10n */
double lgSq(double x) { return 2 * x; }                                      /* n² */
double lgLog(double x) { return log2(x); }                                   /* lg n */
double lgRoot10(double x) { return 0.1 * x; }                                /* n^0.1 */
double lgFact(double x) {                                                    /* lg(n!)，Stirling */
  double n = pow(2, x);
  return n * x - n * log2(exp(1)) + 0.5 * log2(2 * acos(-1) * n) + log2(1 + 1 / (12 * n));
}
double lgNn(double x) { return pow(2, x) * x; }                              /* n^n */

void ratioTable(const char *title, double (*f)(double), double (*g)(double), int X, int kind) {
  double lr[MAXX + 1];
  printf("%s\n", title);
  for (int x = 2; x <= X; x++) lr[x] = f(x) - g(x);   /* 對數座標下相減就是相除 */
  for (int x = 4; x <= X; x *= 2) printf("  n = 2^%-3d lg(f/g) = %.4f\n", x, lr[x]);
  boundOf(lr, X, kind);
}

/* ---------- 4. 程式片段的執行次數 ---------- */
long long nestedDependent(int n) {   /* 內圈跑 i 次 */
  long long cnt = 0;
  for (int i = 1; i <= n; i++)
    for (int j = 1; j <= i; j++)
      cnt++;
  return cnt;                        /* 1 + 2 + … + n = n(n+1)/2 = Θ(n²) */
}

long long doubling(int n) {          /* i 每次乘 2 */
  long long cnt = 0;
  for (int i = 1; i <= n; i *= 2)
    cnt++;
  return cnt;                        /* ⌊lg n⌋ + 1 = Θ(lg n) */
}

long long harmonic(int n) {          /* 內圈每次跳 i 格 */
  long long cnt = 0;
  for (int i = 1; i <= n; i++)
    for (int j = i; j <= n; j += i)
      cnt++;
  return cnt;                        /* Σ ⌊n/i⌋ ≈ n·H_n = Θ(n lg n) */
}

long long geometricInner(int n) {    /* 外圈乘 2，內圈跑 i 次 */
  long long cnt = 0;
  for (int i = 1; i <= n; i *= 2)
    for (int j = 0; j < i; j++)
      cnt++;
  return cnt;                        /* 1 + 2 + 4 + … ≤ 2n = Θ(n)，不是 n lg n */
}

long long sqrtLoop(int n) {          /* 條件是 i*i ≤ n */
  long long cnt = 0;
  for (long long i = 1; i * i <= n; i++)
    cnt++;
  return cnt;                        /* ⌊√n⌋ = Θ(√n) */
}

long long logInner(int n) {          /* 外圈 n 次，內圈乘 2 */
  long long cnt = 0;
  for (int i = 1; i <= n; i++)
    for (int j = 1; j < i; j *= 2)
      cnt++;
  return cnt;                        /* Σ ⌈lg i⌉ = Θ(lg n!) = Θ(n lg n) */
}

/* lg* n：要取幾次 lg 才會 ≤ 1 */
int lgStar(double n) {
  int k = 0;
  while (n > 1) {
    n = log2(n);
    k++;
  }
  return k;
}

int main(void) {
  /* 1. 主項判斷與排序 */
  Growth fs[] = {
    {"n^n", {1, 0, 0, 0, 0, 0, 0, 0, 0, 0}},
    {"lg n", {0, 0, 0, 0, 0, 0, 0, 1, 0, 0}},
    {"2^n", {0, 1, 0, 0, 0, 0, 0, 0, 0, 0}},
    {"n lg n", {0, 0, 0, 0, 0, 1, 0, 1, 0, 0}},
    {"n!", {1, -1.4427, 0, 0, 0, 0.5, 0, 0, 0, 0}},
    {"n^(lg n)", {0, 0, 0, 1, 0, 0, 0, 0, 0, 0}},
    {"√n", {0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0}},
    {"lg* n", {0, 0, 0, 0, 0, 0, 0, 0, 0, 1}},
    {"n^(1/lg n)", {0, 0, 0, 0, 0, 0, 0, 0, 0, 0}},
    {"2^√(2 lg n)", {0, 0, 0, 0, 0, 0, 1.4142, 0, 0, 0}},
    {"(lg n)^(lg n)", {0, 0, 0, 0, 1, 0, 0, 0, 0, 0}},
    {"4^n", {0, 2, 0, 0, 0, 0, 0, 0, 0, 0}},
  };
  int m = sizeof fs / sizeof fs[0];
  sortByGrowth(fs, m);
  printf("由慢到快：");
  for (int i = 0; i < m; i++) printf("%s%s", fs[i].name, i + 1 < m ? " < " : "\n");

  /* 2. 比值表找 c、n0 */
  ratioTable("3n²+10n vs n²", lgPoly, lgSq, 64, 0);
  ratioTable("lg n vs n^0.1", lgLog, lgRoot10, 64, -1);
  ratioTable("n! vs n^n", lgFact, lgNn, 32, -1);

  /* 3. 3n² + 10n ≤ 4n² 對 n ≥ 10 成立；n = 9 時不成立 */
  for (long long n = 9; n <= 12; n++)
    printf("n = %lld：3n²+10n = %lld，4n² = %lld\n", n, 3 * n * n + 10 * n, 4 * n * n);

  /* 4. 迴圈次數與比值 */
  int ns[] = {1000, 10000, 100000};
  for (int k = 0; k < 3; k++) {
    int n = ns[k];
    double lgn = log2(n);
    printf("n = %d：dep %lld (/n² = %.4f)  dbl %lld (/lg n = %.4f)  harm %lld (/n lg n = %.4f)\n",
           n, nestedDependent(n), nestedDependent(n) / ((double)n * n), doubling(n), doubling(n) / lgn,
           harmonic(n), harmonic(n) / (n * lgn));
    printf("          geo %lld (/n = %.4f)  sqrt %lld (/√n = %.4f)  logIn %lld (/n lg n = %.4f)\n",
           geometricInner(n), geometricInner(n) / (double)n, sqrtLoop(n), sqrtLoop(n) / sqrt(n),
           logInner(n), logInner(n) / (n * lgn));
  }

  /* 5. lg* */
  double xs[] = {2, 4, 16, 65536, 1e300};
  for (int k = 0; k < 5; k++) printf("lg*(%g) = %d\n", xs[k], lgStar(xs[k]));
  return 0;
}
