/* =====================================================================
   Substitution and Recursion-Tree Methods（代入法與遞迴樹）
   - 代入法：數值檢查猜測 T(n) <= c*g(n) - d
   - 迭代法：T(n) = a*T(n-1) + g(n)、河內塔
   - 不平衡遞迴樹：逐層加總、最短與最長路徑
   - 變數代換：T(n) = 2T(sqrt n) + lg n
   - Akra-Bazzi：解 a1^p + a2^p = 1
   編譯：gcc -std=c99 -Wall -Wextra -O2 recurrence-methods.c -lm
   ===================================================================== */
#include <stdio.h>
#include <math.h>
#include <string.h>

/* ---------- 代入法：T(n) = 2T(floor(n/2)) + 1，T(1) = 1 ---------- */
#define N 1048576
static double T1[N + 1];

void buildHalf(void) {
  T1[1] = 1;
  for (long n = 2; n <= N; n++)
    T1[n] = 2 * T1[n / 2] + 1;             /* 照遞迴式由小往大填 */
}

/* 檢查 T(n) <= c*n - d 對 n0..N 是否都成立，回傳第一個反例（0 表示全部成立） */
long checkGuess(double c, double d, long n0) {
  for (long n = n0; n <= N; n++)
    if (T1[n] > c * n - d) return n;
  return 0;
}

/* ---------- 迭代法：河內塔的搬動次數 ---------- */
long moves;
void hanoi(int n, char x, char y, char z) {
  if (n <= 1) { moves++; return; }       /* 只剩一個盤子：直接搬 */
  hanoi(n - 1, x, z, y);                 /* n-1 個從 x 搬到 z */
  moves++;                               /* 最大的從 x 搬到 y */
  hanoi(n - 1, z, y, x);                 /* n-1 個從 z 搬到 y */
}

/* T(n) = a*T(n-1) + g(n)，T(1) = 1：一步一步往回代 */
double iterate(int n, double a, double (*g)(int)) {
  double t = 1;                          /* T(1) */
  for (int m = 2; m <= n; m++)
    t = a * t + g(m);                    /* T(m) = a*T(m-1) + g(m) */
  return t;
}
double gOne(int m) { (void)m; return 1; }
double gLin(int m) { return m; }
double gLog(int m) { return log2(m); }

/* ---------- 不平衡遞迴樹：T(n) = T(a1*n) + T(a2*n) + n^k ---------- */
#define MAXD 64
double levelCost[MAXD];   /* levelCost[d]：第 d 層所有內部節點的成本總和 */
long levelNodes[MAXD];    /* 第 d 層的內部節點數 */
long leaves;              /* 葉子數：大小 < 1 的子問題，每片成本 1 */
int minLeaf = MAXD, maxLeaf = 0;   /* 最淺、最深的葉子在第幾層 */

void buildTree(double n, int d, double a1, double a2, double k) {
  if (n < 1) {                           /* 子問題小於 1：葉子，成本 Θ(1) */
    leaves++;
    if (d < minLeaf) minLeaf = d;
    if (d > maxLeaf) maxLeaf = d;
    return;
  }
  levelNodes[d]++;
  levelCost[d] += pow(n, k);             /* 這個節點自己做 f(n) = n^k */
  buildTree(a1 * n, d + 1, a1, a2, k);   /* 小的那一塊：最快縮到底 */
  buildTree(a2 * n, d + 1, a1, a2, k);   /* 大的那一塊：最長的路徑在這邊 */
}

double treeRatio(double a1, double a2, double k) {
  double r = pow(a1, k) + pow(a2, k);    /* 層還是滿的時候，下一層是這一層的 r 倍 */
  if (fabs(r - 1) < 1e-9)
    printf("r = 1：每層 <= n^k，層數在 log_{1/a1} n 和 log_{1/a2} n 之間 → Θ(n^k lg n)\n");
  else if (r < 1)
    printf("r < 1：每層成本等比遞減，總和 <= n^k / (1 - r) → Θ(n^k)\n");
  else
    printf("r > 1：越往下越重，用 Akra-Bazzi 求指數 p\n");
  return r;
}

/* Akra-Bazzi：解 a1^p + a2^p = 1（左邊隨 p 遞減，用二分法） */
double akraP(double a1, double a2) {
  double lo = -10, hi = 10;
  for (int it = 0; it < 200; it++) {
    double mid = (lo + hi) / 2;
    if (pow(a1, mid) + pow(a2, mid) > 1) lo = mid;   /* 和太大：p 要再大 */
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/* 整數版不平衡遞迴：T(n) = T(floor(n/p)) + T(floor(q*n/r)) + n，T(0) = T(1) = 1 */
static double TU[N + 1];
void buildUnbalanced(int p, int q, int r) {
  TU[0] = TU[1] = 1;
  for (long n = 2; n <= N; n++)
    TU[n] = TU[n / p] + TU[q * n / r] + n;
}

/* ---------- 變數代換：T(n) = 2T(sqrt n) + lg n，n <= 2 時 T(n) = 1 ---------- */
double Tsqrt(double n) {
  if (n <= 2) return 1;
  return 2 * Tsqrt(sqrt(n)) + log2(n);
}

/* 同一個遞迴改寫成 S(m) = T(2^m) = 2S(m/2) + m */
double S(double m) {
  if (m <= 1) return 1;
  return 2 * S(m / 2) + m;
}

/* ---------- 歷史遞迴：T(n) = n + Σ_{k=1}^{n-1} T(k)，T(1) = 1 ---------- */
double history(int n) {
  double sum = 0, t = 1;                 /* sum = T(1) + ... + T(m-1) */
  for (int m = 2; m <= n; m++) {
    sum += t;
    t = m + sum;
  }
  return t;
}

int main(void) {
  /* 1. 代入法：數值上 T(n) <= 2n 成立，但歸納法證不出來；T(n) <= 2n - 1 才證得出來 */
  buildHalf();
  printf("== 代入法：T(n) = 2T(n/2) + 1 ==\n");
  printf("T(1024) = %.0f，T(1000) = %.0f\n", T1[1024], T1[1000]);
  printf("T(n) <= 2n   反例：%ld（0 表示全部成立）\n", checkGuess(2, 0, 1));
  printf("T(n) <= 2n-1 反例：%ld\n", checkGuess(2, 1, 1));
  printf("T(n) <= 1.5n 反例：%ld\n", checkGuess(1.5, 0, 1));
  /* 歸納步：假設 T(n/2) <= c(n/2)，得 T(n) <= cn + 1，多出 1 */
  for (long n = 2; n <= 16; n *= 2)
    printf("  n=%ld：假設 c=2 → 上界 2*(c*n/2)+1 = %.0f > c*n = %.0f\n", n, 2 * (2.0 * n / 2) + 1, 2.0 * n);

  /* 2. 河內塔 */
  printf("== 河內塔 ==\n");
  for (int n = 1; n <= 20; n += (n < 4 ? 1 : 8)) {
    moves = 0;
    hanoi(n, 'A', 'B', 'C');
    printf("n=%d moves=%ld 2^n-1=%ld\n", n, moves, (1L << n) - 1);
  }

  /* 3. 迭代法 */
  printf("== 迭代法 ==\n");
  int ns[] = {10, 100, 1000, 10000};
  for (int i = 0; i < 4; i++) {
    int n = ns[i];
    printf("n=%5d  T(n-1)+1: %.0f  T(n-1)+n: %.0f (/n^2=%.4f)  T(n-1)+lg n: /(n lg n)=%.4f\n",
           n, iterate(n, 1, gOne), iterate(n, 1, gLin), iterate(n, 1, gLin) / ((double)n * n),
           iterate(n, 1, gLog) / (n * log2(n)));
  }
  for (int n = 5; n <= 30; n += 5)
    printf("2T(n-1)+1 n=%d: %.0f  2T(n-1)+n: %.0f (2^(n+1)-n-2 = %.0f)\n",
           n, iterate(n, 2, gOne), iterate(n, 2, gLin), pow(2, n + 1) - n - 2);
  for (int n = 2; n <= 8; n++) printf("history(%d) = %.0f ", n, history(n));
  printf("\n");

  /* 4. 不平衡遞迴樹 */
  printf("== 不平衡遞迴樹 n=81, 1/3, 2/3 ==\n");
  memset(levelCost, 0, sizeof levelCost);
  buildTree(81, 0, 1.0 / 3, 2.0 / 3, 1);
  for (int d = 0; d < maxLeaf; d++)
    if (levelNodes[d]) printf("  第 %d 層：%ld 個，成本 %.2f\n", d, levelNodes[d], levelCost[d]);
  printf("  葉子 %ld 片，最淺第 %d 層，最深第 %d 層\n", leaves, minLeaf, maxLeaf);
  treeRatio(1.0 / 3, 2.0 / 3, 1);
  treeRatio(1.0 / 6, 7.0 / 9, 1);
  treeRatio(1.0 / 2, 3.0 / 4, 1);
  printf("p(1/2,1/3) = %.4f  p(1/2,3/4) = %.4f  p(1/3,2/3) = %.4f\n",
         akraP(0.5, 1.0 / 3), akraP(0.5, 0.75), akraP(1.0 / 3, 2.0 / 3));

  int cfg[][3] = {{3, 2, 3}, {4, 3, 4}, {6, 7, 9}, {5, 7, 10}};
  const char *name[] = {"T(n/3)+T(2n/3)+n  /(n lg n)", "T(n/4)+T(3n/4)+n  /(n lg n)",
                        "T(n/6)+T(7n/9)+n  /n", "T(n/5)+T(7n/10)+n /n"};
  for (int c = 0; c < 4; c++) {
    buildUnbalanced(cfg[c][0], cfg[c][1], cfg[c][2]);
    printf("%s：", name[c]);
    for (long n = 1024; n <= N; n *= 32)
      printf(" n=%ld %.4f", n, c < 2 ? TU[n] / (n * log2(n)) : TU[n] / n);
    printf("\n");
  }

  /* 5. 變數代換 */
  printf("== 變數代換 ==\n");
  double es[] = {16, 64, 256, 512};
  for (int i = 0; i < 4; i++) {
    double n = pow(2, es[i]);
    printf("n=2^%.0f T=%.1f S(lg n)=%.1f  /(lg n lg lg n)=%.4f\n",
           es[i], Tsqrt(n), S(es[i]), Tsqrt(n) / (es[i] * log2(es[i])));
  }
  return 0;
}
