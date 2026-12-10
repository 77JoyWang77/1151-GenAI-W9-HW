/* Permutations, Combinations and Binomial Coefficients（排列、組合與二項式係數）
 * 公式版本和暴力列舉互相驗算。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined permutations-combinations.c
 */
#include <stdio.h>
#include <string.h>

#define MAXN 21

/* ---------- 排列 ---------- */
long long perm(int n, int r) {
  long long p = 1;
  if (r < 0 || r > n) return 0;
  for (int i = 0; i < r; i++) p *= n - i;        /* n(n-1)...(n-r+1)，共 r 個因數 */
  return p;
}

long long binom(int n, int k) {
  long long c = 1;
  if (k < 0 || k > n) return 0;
  if (k > n - k) k = n - k;                      /* C(n,k) = C(n,n-k)，取小的算 */
  for (int i = 1; i <= k; i++)
    c = c * (n - k + i) / i;                     /* 每一步都是整數：C(n-k+i, i) */
  return c;
}

long long power(long long b, int e) {
  long long r = 1;
  while (e-- > 0) r *= b;
  return r;
}

long long factorial(int n) {
  return perm(n, n);
}

/* 有相同元素的排列：n!/(n1! n2! ... nm!)，用連乘的組合數避免溢位 */
long long multisetPerm(const int cnt[], int m) {
  long long ways = 1;
  int placed = 0;
  for (int i = 0; i < m; i++) {
    placed += cnt[i];
    ways *= binom(placed, cnt[i]);               /* 第 i 種字母挑位置 */
  }
  return ways;
}

/* 環狀排列：n 個不同的東西選 r 個圍成一圈；flip = 1 表示翻面算同一種（項鍊） */
long long circular(int n, int r, int flip) {
  if (r <= 0 || r > n) return 0;
  long long c = perm(n, r) / r;                  /* 每一圈被 r 個起點各算一次 */
  if (flip && r >= 3) c /= 2;                    /* 順時針、逆時針是同一條項鍊 */
  return c;
}

/* ---------- 重複組合（stars and bars） ---------- */
long long multichoose(int n, int r) {           /* n 種東西可重複地取 r 個 */
  if (n == 0) return r == 0;
  return binom(n + r - 1, r);                    /* r 顆星、n-1 根棒 */
}

/* x1 + ... + xk = total，xi >= low[i] 的整數解個數 */
long long solutions(int k, int total, const int low[]) {
  for (int i = 0; i < k; i++) total -= low[i];   /* 先把下限發下去 */
  if (total < 0) return 0;
  return multichoose(k, total);
}

/* 直線上 n 個位置選 k 個、兩兩不相鄰 */
long long nonAdjLine(int n, int k) {
  return binom(n - k + 1, k);                    /* 先放 n-k 個沒選的，k 個插進 n-k+1 個空隙 */
}

/* 圓周上 n 個位置選 k 個、兩兩不相鄰（k >= 1） */
long long nonAdjCircle(int n, int k) {
  if (k == 1) return n;
  if (n - k < k) return 0;
  return n * binom(n - k - 1, k - 1) / k;        /* 固定一個被選的點，剩下變直線；再除以 k */
}

/* 格子路徑：不越過對角線的路徑數 = Catalan 數 */
long long catalan(int n) {
  return binom(2 * n, n) - binom(2 * n, n + 1);  /* 全部 − 壞路徑（反射後一一對應） */
}

/* ---------- 分組：Stirling 數與分割數 ---------- */
long long S2[MAXN][MAXN];                        /* 第二類 Stirling 數 S(n,k) */
long long Pk[MAXN][MAXN];                        /* n 分成最多 k 個部分的分割數 */

void buildTables(void) {
  memset(S2, 0, sizeof S2);
  memset(Pk, 0, sizeof Pk);
  S2[0][0] = 1;
  for (int n = 1; n < MAXN; n++)
    for (int k = 1; k <= n; k++)
      S2[n][k] = k * S2[n - 1][k] + S2[n - 1][k - 1];   /* 第 n 個球：加入舊組或自成一組 */
  for (int k = 0; k < MAXN; k++) Pk[0][k] = 1;
  for (int n = 1; n < MAXN; n++)
    for (int k = 1; k < MAXN; k++)
      Pk[n][k] = Pk[n][k - 1] + (n >= k ? Pk[n - k][k] : 0);  /* 少於 k 部分 + 恰好 k 部分 */
}

/* n 個球放進 k 個箱子：球是否相同、箱子是否相同、箱子可不可以空 */
long long distribute(int n, int k, int ballsSame, int boxesSame, int allowEmpty) {
  long long sum = 0;
  if (!ballsSame && !boxesSame) {
    if (allowEmpty) return power(k, n);          /* 每個球各自挑箱子：k^n */
    return factorial(k) * S2[n][k];              /* 先分成 k 組，再把組排給箱子 */
  }
  if (!ballsSame && boxesSame) {
    if (!allowEmpty) return S2[n][k];            /* 分成恰好 k 個非空的組 */
    for (int j = 0; j <= k; j++) sum += S2[n][j];/* 用到幾個箱子分情況 */
    return sum;
  }
  if (ballsSame && !boxesSame) {
    if (allowEmpty) return binom(n + k - 1, k - 1);   /* stars and bars */
    return binom(n - 1, k - 1);                  /* 先每箱發一個，或在 n-1 個空隙插 k-1 根棒 */
  }
  if (allowEmpty) return Pk[n][k];               /* 分割數：最多 k 個部分 */
  return n >= k ? Pk[n - k][k] : 0;              /* 先每箱發一個，剩下的最多 k 個部分 */
}

/* ---------- Pascal 三角形與恆等式 ---------- */
void pascal(int rows, long long C[][MAXN]) {
  for (int n = 0; n < rows; n++) {
    C[n][0] = C[n][n] = 1;                       /* 兩邊都是 1 */
    for (int k = 1; k < n; k++)
      C[n][k] = C[n - 1][k - 1] + C[n - 1][k];   /* Pascal 規則：上一列左上 + 正上 */
  }
}

long long hockeyStick(long long C[][MAXN], int m, int n) {
  long long sum = 0;
  for (int k = m; k <= n; k++) sum += C[k][m];   /* 沿著同一條斜線往下加 */
  return sum;                                    /* 等於 C[n+1][m+1]：棒頭在右下 */
}

long long rowSum(long long C[][MAXN], int n, long long *alt) {
  long long s = 0;
  *alt = 0;
  for (int k = 0; k <= n; k++) {
    s += C[n][k];                                /* 子集依大小分類，全部加起來 */
    *alt += (k % 2 ? -1 : 1) * C[n][k];          /* 偶數大小 − 奇數大小 */
  }
  return s;                                      /* 2^n；alt 在 n >= 1 時是 0，n = 0 時是 1 */
}

/* ===================== 以下為暴力列舉驗算 ===================== */
static int fails = 0;
static void expect(const char *what, long long got, long long want) {
  if (got != want) { printf("FAIL %s: got %lld want %lld\n", what, got, want); fails++; }
}

/* 列舉 n 個球放 k 個箱子的所有函數 f，依情況正規化後去重 */
static long long bruteDistribute(int n, int k, int ballsSame, int boxesSame, int allowEmpty) {
  static long long seen[400000];
  int nseen = 0;
  int f[MAXN];
  long long total = power(k, n);
  for (long long code = 0; code < total; code++) {
    long long c = code;
    int cnt[MAXN] = {0};
    for (int i = 0; i < n; i++) { f[i] = (int)(c % k); c /= k; cnt[f[i]]++; }
    if (!allowEmpty) {
      int ok = 1;
      for (int j = 0; j < k; j++) if (!cnt[j]) ok = 0;
      if (!ok) continue;
    }
    long long key = 0;
    if (!ballsSame && !boxesSame) key = code;
    else if (!ballsSame && boxesSame) {          /* 依第一次出現的順序重新編號 */
      int map[MAXN], next = 0;
      for (int j = 0; j < k; j++) map[j] = -1;
      for (int i = 0; i < n; i++) {
        if (map[f[i]] < 0) map[f[i]] = next++;
        key = key * k + map[f[i]];
      }
    } else if (ballsSame && !boxesSame) {        /* 只看每箱幾個 */
      for (int j = 0; j < k; j++) key = key * (n + 1) + cnt[j];
    } else {                                     /* 每箱個數排序後 */
      for (int a = 0; a < k; a++)
        for (int b = a + 1; b < k; b++)
          if (cnt[b] > cnt[a]) { int t = cnt[a]; cnt[a] = cnt[b]; cnt[b] = t; }
      for (int j = 0; j < k; j++) key = key * (n + 1) + cnt[j];
    }
    int dup = 0;
    for (int s = 0; s < nseen && !dup; s++) if (seen[s] == key) dup = 1;
    if (!dup) seen[nseen++] = key;
  }
  return nseen;
}

int main(void) {
  long long C[MAXN][MAXN];
  buildTables();
  pascal(MAXN, C);

  /* 排列與組合 */
  expect("P(26,3)", perm(26, 3), 15600);
  expect("C(10,3)", binom(10, 3), 120);
  for (int n = 0; n < MAXN; n++)
    for (int k = 0; k <= n; k++) expect("binom vs pascal", binom(n, k), C[n][k]);
  { int m[] = {1, 4, 4, 2}; expect("MISSISSIPPI", multisetPerm(m, 4), 34650); }
  { int m[] = {3, 1, 2}; expect("BANANA", multisetPerm(m, 3), 60); }
  expect("circle 6", circular(6, 6, 0), 120);
  expect("necklace 6", circular(6, 6, 1), 60);
  expect("circle P(6,4)/4", circular(6, 4, 0), 90);

  /* 整數解 */
  { int low[5] = {0, 0, 0, 0, 0}; expect("x1..x4 <= 7 (slack)", solutions(5, 7, low), 330); }
  { int low[3] = {1, 1, 1}; expect("positive x1+x2+x3=7", solutions(3, 7, low), 15); }
  { int low[4] = {2, 3, 0, 1}; expect("lower bounds", solutions(4, 20, low), 680); }
  expect("x1..x12<=6 mod 11", multichoose(13, 6) % 11, 7);
  {                                              /* 暴力：x1+x2+x3+x4 <= 7 */
    long long cnt = 0;
    for (int a = 0; a <= 7; a++) for (int b = 0; b <= 7; b++)
      for (int c = 0; c <= 7; c++) for (int d = 0; d <= 7; d++) if (a + b + c + d <= 7) cnt++;
    expect("brute <= 7", cnt, 330);
  }

  /* 分球入箱：8 種情況全部和暴力列舉比對 */
  for (int n = 1; n <= 7; n++)
    for (int k = 1; k <= 4; k++)
      for (int mask = 0; mask < 8; mask++) {
        int bs = mask & 1, xs = (mask >> 1) & 1, em = (mask >> 2) & 1;
        expect("distribute", distribute(n, k, bs, xs, em), bruteDistribute(n, k, bs, xs, em));
      }
  expect("S(8,3)", S2[8][3], 966);
  expect("8 tasks 3 identical servers", distribute(8, 3, 0, 1, 1), 1094);

  /* 不相鄰、Catalan */
  expect("nonAdjCircle quadrilateral n=10", nonAdjCircle(10, 4), 25);
  expect("nonAdjLine 20 choose 3", nonAdjLine(20, 3), 816);
  expect("nonAdjCircle 20 choose 3", nonAdjCircle(20, 3), 800);
  expect("catalan 5", catalan(5), 42);

  /* 恆等式 */
  for (int n = 0; n < MAXN - 1; n++)
    for (int m = 0; m <= n; m++) expect("hockey", hockeyStick(C, m, n), C[n + 1][m + 1]);
  { long long alt0; expect("row 0", rowSum(C, 0, &alt0), 1); expect("alt 0", alt0, 1); }
  for (int n = 1; n < MAXN; n++) {
    long long alt, s = rowSum(C, n, &alt), sq = 0;
    for (int k = 0; k <= n; k++) sq += C[n][k] * C[n][k];
    expect("row sum", s, power(2, n));
    expect("alternating", alt, 0);
    if (2 * n < MAXN) expect("vandermonde", sq, C[2 * n][n]);
  }

  printf("C(10,4) = %lld, S(8,3) = %lld, catalan(5) = %lld\n", binom(10, 4), S2[8][3], catalan(5));
  printf("%s\n", fails ? "SOME TESTS FAILED" : "all tests passed");
  return fails != 0;
}
