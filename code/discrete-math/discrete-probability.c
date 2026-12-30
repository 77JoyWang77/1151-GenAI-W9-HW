/* Discrete Probability（離散機率）：分數精確計算
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined discrete-probability.c
 */
#include <stdio.h>

typedef struct { long long num, den; } Frac;   /* 分數 num/den，den > 0、已約分 */

long long gcdll(long long a, long long b) {
  if (a < 0) a = -a;
  if (b < 0) b = -b;
  while (b != 0) { long long t = a % b; a = b; b = t; }
  return a;
}

Frac frac(long long num, long long den) {
  Frac f;
  long long g = gcdll(num, den);
  if (g == 0) g = 1;
  if (den < 0) { num = -num; den = -den; }
  f.num = num / g;
  f.den = den / g;
  return f;
}

Frac fadd(Frac a, Frac b) { return frac(a.num * b.den + b.num * a.den, a.den * b.den); }
Frac fmul(Frac a, Frac b) { return frac(a.num * b.num, a.den * b.den); }

/* ---------- 等機率模型：擲 n 顆骰子點數和為 s 的方法數 ---------- */
long long diceSumWays(int n, int s) {
  long long ways[21][121] = {0};                 /* ways[i][t]：擲 i 顆、和為 t 的方法數（n ≤ 20） */
  ways[0][0] = 1;
  for (int i = 1; i <= n; i++)
    for (int t = i; t <= 6 * i; t++)
      for (int f = 1; f <= 6 && f <= t; f++)     /* 第 i 顆擲出 f 點 */
        ways[i][t] += ways[i - 1][t - f];
  return (s < 0 || s > 120) ? 0 : ways[n][s];
}

Frac diceSumProb(int n, int s) {
  long long total = 1;
  for (int i = 0; i < n; i++) total *= 6;        /* 樣本空間 6^n 個結果，等機率 */
  return frac(diceSumWays(n, s), total);
}

/* ---------- 二項分布：n 次獨立試驗、每次成功機率 p，恰好 k 次成功 ---------- */
long long binom(int n, int k) {
  if (k < 0 || k > n) return 0;
  long long c = 1;
  for (int i = 1; i <= k; i++) c = c * (n - k + i) / i;   /* 每一步都整除 */
  return c;
}

Frac binomialPmf(int n, int k, Frac p) {
  Frac q = frac(p.den - p.num, p.den);           /* 失敗機率 1 − p */
  Frac r = frac(binom(n, k), 1);
  for (int i = 0; i < k; i++) r = fmul(r, p);
  for (int i = 0; i < n - k; i++) r = fmul(r, q);
  return r;
}

/* ---------- 貝氏定理：10000 人裡有 d 人有病，敏感度 se%、特異度 sp% ---------- */
Frac bayesPosterior(int d, int se, int sp) {
  long long tp = (long long)d * se;              /* 有病且陽性（人數 × 100） */
  long long fp = (long long)(10000 - d) * (100 - sp);  /* 沒病卻陽性（人數 × 100） */
  if (tp + fp == 0) return frac(0, 1);           /* 沒有人陽性：條件機率沒有定義 */
  return frac(tp, tp + fp);                      /* P(有病 | 陽性) = 有病陽性 / 全部陽性 */
}

/* ---------- 指示變數：隨機排列的固定點數期望值 ---------- */
Frac expectedFixedPoints(int n) {
  Frac e = frac(0, 1);
  for (int i = 1; i <= n; i++)
    e = fadd(e, frac(1, n));                     /* E[X_i] = P(第 i 人拿到自己的) = 1/n */
  return e;                                      /* 線性性：E[X] = Σ E[X_i] */
}

/* 窮舉 n! 個排列，加總所有排列的固定點數（用來對照期望值） */
long long fixedPointTotal(int perm[], int used[], int pos, int n) {
  if (pos == n) {
    long long fixed = 0;
    for (int i = 0; i < n; i++)
      if (perm[i] == i) fixed++;
    return fixed;
  }
  long long sum = 0;
  for (int v = 0; v < n; v++) {
    if (used[v]) continue;
    used[v] = 1; perm[pos] = v;
    sum += fixedPointTotal(perm, used, pos + 1, n);
    used[v] = 0;
  }
  return sum;
}

/* ---------- 指示變數：k 個人、一年 d 天，生日相同的配對數期望值 ---------- */
Frac expectedBirthdayPairs(int k, int d) {
  Frac e = frac(0, 1);
  for (int j = 2; j <= k; j++)                   /* 第 j 人和前面 j − 1 人各成一對 */
    e = fadd(e, frac(j - 1, d));                 /* 每一對同天的機率 1/d */
  return e;                                      /* 合計 C(k, 2) / d */
}

double birthdayAtLeastOne(int k, int d) {
  double allDiff = 1.0;
  for (int i = 0; i < k; i++)
    allDiff *= (double)(d - i) / d;              /* 第 i + 1 人避開前 i 人的生日 */
  return 1.0 - allDiff;                          /* 補集：至少兩人同天 */
}

/* 窮舉 d^k 種生日組合，加總每種組合的同天配對數 */
long long pairCountTotal(int day[], int pos, int k, int d) {
  if (pos == k) {
    long long pairs = 0;
    for (int i = 0; i < k; i++)
      for (int j = i + 1; j < k; j++)
        if (day[i] == day[j]) pairs++;
    return pairs;
  }
  long long sum = 0;
  for (int v = 0; v < d; v++) {
    day[pos] = v;
    sum += pairCountTotal(day, pos + 1, k, d);
  }
  return sum;
}

static void show(const char *name, Frac f) {
  printf("%-34s = %lld/%lld (%.6f)\n", name, f.num, f.den, (double)f.num / f.den);
}

int main(void) {
  /* 等機率模型（考古題：5 次和 15、11 次和 35） */
  show("P(5 dice sum 15)", diceSumProb(5, 15));
  show("P(11 dice sum 35)", diceSumProb(11, 35));
  show("P(2 dice sum 7)", diceSumProb(2, 7));

  /* 二項分布 */
  show("P(Bin(5,1/2) = 3)", binomialPmf(5, 3, frac(1, 2)));
  show("P(Bin(8,1/2) = 4)", binomialPmf(8, 4, frac(1, 2)));

  /* 貝氏：盛行率 1%、敏感度 99%、特異度 95% */
  show("P(D|+) 100/10000, 99, 95", bayesPosterior(100, 99, 95));
  show("P(D|+) 100/10000, 99, 99", bayesPosterior(100, 99, 99));
  show("P(D|+) 50/10000, 98, 97", bayesPosterior(50, 98, 97));
  show("P(D|+) 0/10000, 99, 100", bayesPosterior(0, 99, 100));

  /* 固定點：期望值 vs 窮舉 */
  for (int n = 1; n <= 7; n++) {
    int perm[8], used[8] = {0};
    long long total = fixedPointTotal(perm, used, 0, n), fact = 1;
    for (int i = 2; i <= n; i++) fact *= i;
    Frac e = expectedFixedPoints(n), avg = frac(total, fact);
    printf("n=%d  E=%lld/%lld  exhaustive=%lld/%lld\n", n, e.num, e.den, avg.num, avg.den);
  }

  /* 生日配對：期望值 vs 窮舉 */
  {
    int day[6];
    long long total = pairCountTotal(day, 0, 4, 10), cases = 10000;
    Frac e = expectedBirthdayPairs(4, 10), avg = frac(total, cases);
    printf("k=4 d=10  E=%lld/%lld  exhaustive=%lld/%lld\n", e.num, e.den, avg.num, avg.den);
  }
  show("E[pairs] k=23 d=365", expectedBirthdayPairs(23, 365));
  show("E[pairs] k=30 d=365", expectedBirthdayPairs(30, 365));
  printf("P(shared) k=22: %.4f  k=23: %.4f  k=30: %.4f\n",
         birthdayAtLeastOne(22, 365), birthdayAtLeastOne(23, 365), birthdayAtLeastOne(30, 365));
  return 0;
}
