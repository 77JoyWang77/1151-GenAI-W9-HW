/* Rod Cutting（切鋼條問題）
   長度 n 的鋼條切成整數長度的幾段來賣，長度 i 的一段賣 p[i]，求最大收益 r(n)。
   r(0) = 0，r(n) = max over 1 <= i <= n of ( p[i] + r(n - i) )
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined rod-cutting.c */
#include <stdio.h>
#include <stdlib.h>

#define MAXN 20
#define MAXK 20
#define NEG (-1000000)                         /* 代表「不可能」的 −∞ */

long calls;                                    /* 統計函式被呼叫幾次 */

/* ---------- 暴力遞迴：Θ(2^n) ---------- */
int cutRod(const int p[], int n) {
  calls++;
  if (n == 0) return 0;                        /* 長度 0：沒得賣 */
  int q = NEG;
  for (int i = 1; i <= n; i++) {               /* 第一段切 i，剩下 n - i 遞迴 */
    int t = p[i] + cutRod(p, n - i);
    if (t > q) q = t;
  }
  return q;
}

/* ---------- Top-down：記憶化遞迴，Θ(n^2) ---------- */
int memo[MAXN + 1];
int memoAux(const int p[], int n) {
  calls++;
  if (memo[n] >= 0) return memo[n];            /* 算過了，直接查表 */
  int q;
  if (n == 0) q = 0;
  else {
    q = NEG;
    for (int i = 1; i <= n; i++) {
      int t = p[i] + memoAux(p, n - i);
      if (t > q) q = t;
    }
  }
  memo[n] = q;                                 /* 第一次算完就存起來 */
  return q;
}
int memoCutRod(const int p[], int n) {
  for (int j = 0; j <= n; j++) memo[j] = -1;   /* -1 表示還沒算過 */
  return memoAux(p, n);
}

/* ---------- Bottom-up：由短到長填 r[]，同時記錄 s[] ---------- */
int bottomUpCutRod(const int p[], int n, int r[], int s[]) {
  r[0] = 0;
  for (int j = 1; j <= n; j++) {               /* 長度由短到長 */
    int q = NEG;
    for (int i = 1; i <= j; i++)               /* 枚舉第一段長度 i */
      if (p[i] + r[j - i] > q) {
        q = p[i] + r[j - i];
        s[j] = i;                              /* 記下最佳的第一段長度 */
      }
    r[j] = q;
  }
  return r[n];
}

/* 依 s[] 重建切法：先切 s[n]，剩下 n - s[n] 再查 s[] */
void printCutRod(const int s[], int n) {
  while (n > 0) {
    printf("%d ", s[n]);
    n -= s[n];
  }
  printf("\n");
}

/* ---------- 變形：每切一刀要付成本 c ---------- */
int cutRodCost(const int p[], int n, int c, int r[], int s[]) {
  r[0] = 0;
  for (int j = 1; j <= n; j++) {
    int q = p[j];                              /* 整根不切：不用付成本 */
    s[j] = j;
    for (int i = 1; i < j; i++)                /* 第一段 i < j：切一刀，付 c */
      if (p[i] + r[j - i] - c > q) {
        q = p[i] + r[j - i] - c;
        s[j] = i;
      }
    r[j] = q;
  }
  return r[n];
}

/* ---------- 變形：最多切成 k 段 ---------- */
int R[MAXK + 1][MAXN + 1];
int cutRodPieces(const int p[], int n, int k) {
  R[0][0] = 0;
  for (int j = 1; j <= n; j++) R[0][j] = NEG;  /* 0 段湊不出正的長度 */
  for (int t = 1; t <= k; t++)
    for (int j = 0; j <= n; j++) {
      R[t][j] = R[t - 1][j];                   /* 最多 t − 1 段就夠 */
      for (int i = 1; i <= j; i++)             /* 第一段 i，剩下最多 t − 1 段 */
        if (R[t - 1][j - i] != NEG && p[i] + R[t - 1][j - i] > R[t][j])
          R[t][j] = p[i] + R[t - 1][j - i];
    }
  return R[k][n];
}

/* ---------- 變形：每段長度最多 L ---------- */
int cutRodMaxLen(const int p[], int n, int L, int r[]) {
  r[0] = 0;
  for (int j = 1; j <= n; j++) {
    r[j] = NEG;
    for (int i = 1; i <= j && i <= L; i++)     /* 第一段只能 1..min(j, L) */
      if (p[i] + r[j - i] > r[j]) r[j] = p[i] + r[j - i];
  }
  return r[n];
}

/* ---------- 錯誤的貪婪：每次切「單位長度價格」最高的一段 ---------- */
int greedyDensity(const int p[], int n) {
  int total = 0;
  while (n > 0) {
    int best = 1;
    for (int i = 2; i <= n; i++)
      if (p[i] * best > p[best] * i) best = i; /* 交叉相乘比較 p[i]/i，避免浮點 */
    total += p[best];
    n -= best;
  }
  return total;
}

/* ===================== 以下為測試 ===================== */

/* 暴力枚舉：長度 n 有 n − 1 個可切點，每個切或不切，共 2^(n−1) 種 */
int bruteForce(const int p[], int n, int c, int maxPieces, int maxLen) {
  int best = NEG;
  for (long mask = 0; mask < (1L << (n - 1)); mask++) {
    int total = 0, start = 0, pieces = 0, ok = 1;
    for (int pos = 1; pos <= n; pos++)
      if (pos == n || (mask >> (pos - 1) & 1)) {
        int len = pos - start;
        if (len > maxLen) ok = 0;
        total += p[len];
        if (pos < n) total -= c;
        pieces++;
        start = pos;
      }
    if (pieces > maxPieces) ok = 0;
    if (ok && total > best) best = total;
  }
  return best;
}

int main(void) {
  int p[MAXN + 1] = {0, 2, 6, 12, 15, 19, 22, 26, 29};
  int n = 8, r[MAXN + 1], s[MAXN + 1];

  printf("bottom-up r(8) = %d\n", bottomUpCutRod(p, n, r, s));
  printf("r[]:");
  for (int j = 0; j <= n; j++) printf(" %d", r[j]);
  printf("\ns[]:");
  for (int j = 1; j <= n; j++) printf(" %d", s[j]);
  printf("\n切法：");
  printCutRod(s, n);

  calls = 0;
  int naive = cutRod(p, n);                    /* 先算完再印，避免參數求值順序的問題 */
  printf("暴力遞迴 = %d，呼叫 %ld 次\n", naive, calls);
  calls = 0;
  int top = memoCutRod(p, n);
  printf("memo = %d，呼叫 %ld 次\n", top, calls);
  printf("貪婪 = %d\n", greedyDensity(p, n));
  printf("每刀成本 2：%d\n", cutRodCost(p, n, 2, r, s));
  printf("最多 2 段：%d\n", cutRodPieces(p, n, 2));
  printf("每段最長 2：%d\n", cutRodMaxLen(p, n, 2, r));

  /* 隨機測試：所有做法都要和暴力枚舉一致，呼叫次數符合公式 */
  srand(12345);
  int bad = 0;
  for (int test = 0; test < 3000; test++) {
    int m = 1 + rand() % 12, q[MAXN + 1], c = rand() % 4;
    q[0] = 0;
    for (int i = 1; i <= m; i++) q[i] = rand() % 30;
    int k = 1 + rand() % m, L = 1 + rand() % m;
    int want = bruteForce(q, m, 0, m, m);
    calls = 0;
    if (cutRod(q, m) != want || calls != (1L << m)) bad++;
    calls = 0;
    if (memoCutRod(q, m) != want || calls != (long)m * (m + 1) / 2 + 1) bad++;
    if (bottomUpCutRod(q, m, r, s) != want) bad++;
    int sum = 0, len = m;                      /* 重建出來的切法總收益要等於 r(m) */
    while (len > 0) { sum += q[s[len]]; len -= s[len]; }
    if (sum != want) bad++;
    if (cutRodCost(q, m, c, r, s) != bruteForce(q, m, c, m, m)) bad++;
    if (cutRodPieces(q, m, k) != bruteForce(q, m, 0, k, m)) bad++;
    if (cutRodMaxLen(q, m, L, r) != bruteForce(q, m, 0, m, L)) bad++;
    if (greedyDensity(q, m) > want) bad++;
  }
  printf("隨機測試錯誤數：%d\n", bad);
  return bad != 0;
}
