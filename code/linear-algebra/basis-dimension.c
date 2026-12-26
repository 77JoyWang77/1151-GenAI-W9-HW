/* Basis and Dimension（基底與維度）
   用分數精確計算：
   - pivotColumns()：向量排成「行」化成 RREF，pivot 行 = 要保留的向量
   - pickBasis()    ：從生成集挑出基底，並把多餘的向量寫成基底的線性組合
   - extendBasis()  ：把向量接上 e1..em 再挑 pivot，擴充成 R^m 的基底
   - coordinates()  ：解 [B | x] 求座標（基底下的座標唯一）
   - intersectBasis()：解 U a = W b 求 U ∩ W 的基底，驗證 dim(U+W) = dimU + dimW − dim(U∩W) */
#include <stdio.h>
#include <stdlib.h>

typedef struct { long long n, d; } Frac;       /* 分數 n/d，d > 0 且已約分 */

long long gcdll(long long a, long long b) {
  if (a < 0) a = -a;
  if (b < 0) b = -b;
  while (b) { long long t = a % b; a = b; b = t; }
  return a ? a : 1;
}

Frac mk(long long n, long long d) {
  if (d < 0) { n = -n; d = -d; }
  long long g = gcdll(n, d);
  Frac f = { n / g, d / g };
  return f;
}

Frac fadd(Frac x, Frac y) { return mk(x.n * y.d + y.n * x.d, x.d * y.d); }
Frac fsub(Frac x, Frac y) { return mk(x.n * y.d - y.n * x.d, x.d * y.d); }
Frac fmul(Frac x, Frac y) { return mk(x.n * y.n, x.d * y.d); }
Frac fdiv(Frac x, Frac y) { return mk(x.n * y.d, x.d * y.n); }
Frac fneg(Frac x) { return mk(-x.n, x.d); }
int isZero(Frac x) { return x.n == 0; }
int feq(Frac x, Frac y) { return x.n == y.n && x.d == y.d; }

void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}

#define MAXR 5                                 /* 向量最多 5 個分量（R^5） */
#define MAXK 10                                /* 最多 10 行：5 個向量 + e1..e5 */

void swapRows(Frac a[][MAXK], int k, int r1, int r2) {
  for (int j = 0; j < k; j++) { Frac t = a[r1][j]; a[r1][j] = a[r2][j]; a[r2][j] = t; }
}

/* 把向量當成「行」排成 m×k 矩陣，化成 RREF；回傳 rank，pivotCol[] 記下 pivot 所在的行 */
int pivotColumns(int m, int k, Frac a[][MAXK], int pivotCol[]) {
  int r = 0;
  for (int c = 0; c < k && r < m; c++) {
    int p = r;
    while (p < m && isZero(a[p][c])) p++;      /* 往下找非零：找不到代表 v_c 在前面向量的 span 裡 */
    if (p == m) continue;                      /* 不是 pivot 行：v_c 是多餘的，捨去 */
    if (p != r) swapRows(a, k, r, p);          /* 列交換：把 pivot 換到第 r 列 */
    Frac piv = a[r][c];
    for (int j = 0; j < k; j++) a[r][j] = fdiv(a[r][j], piv);   /* pivot 變成 1 */
    for (int i = 0; i < m; i++)                /* 同一行其他列都消成 0 */
      if (i != r && !isZero(a[i][c])) {
        Frac f = a[i][c];
        for (int j = 0; j < k; j++) a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));
      }
    pivotCol[r++] = c;                         /* v_c 不在前面的 span 裡：保留 */
  }
  return r;
}

/* 複製一份再化簡（原向量 V 不能動，基底要從它取），回傳 rank；R 是化簡後的 RREF */
int reduceCopy(int m, int k, Frac V[][MAXK], int pivotCol[], Frac R[][MAXK]) {
  for (int i = 0; i < m; i++)
    for (int j = 0; j < k; j++) R[i][j] = V[i][j];
  return pivotColumns(m, k, R, pivotCol);
}

/* 從生成集 {v1..vk} 挑出基底：取「原向量」中 pivot 所在的那幾個 */
int pickBasis(int m, int k, Frac V[][MAXK], int pivotCol[]) {
  Frac a[MAXR][MAXK];
  int r = reduceCopy(m, k, V, pivotCol, a);
  printf("  basis = {");
  for (int t = 0; t < r; t++) printf(t ? ", v%d" : "v%d", pivotCol[t] + 1);
  printf("}, dim span = %d\n", r);
  int isPivot[MAXK] = {0};
  for (int t = 0; t < r; t++) isPivot[pivotCol[t]] = 1;
  for (int c = 0; c < k; c++) {
    if (isPivot[c]) continue;                  /* 非 pivot 行：RREF 這一行的數字就是組合係數 */
    printf("  v%d = ", c + 1);
    for (int t = 0; t < r; t++) {
      printf(t ? " + (" : "(");
      printFrac(a[t][c]);
      printf(")v%d", pivotCol[t] + 1);
    }
    if (r == 0) printf("0");
    printf("\n");
  }
  return r;
}

/* 把 v1..vk 擴充成 R^m 的基底：在後面接上 e1..em，再挑 pivot 行 */
int extendBasis(int m, int k, Frac V[][MAXK], int pivotCol[]) {
  Frac a[MAXR][MAXK];
  for (int i = 0; i < m; i++) {
    for (int j = 0; j < k; j++) a[i][j] = V[i][j];             /* 先放原本的向量 */
    for (int j = 0; j < m; j++) a[i][k + j] = mk(i == j, 1);   /* 再接上標準基底 e1..em */
  }
  return pivotColumns(m, k + m, a, pivotCol);  /* e1..em 本身就生成 R^m，所以結果一定是 m 個 */
}

/* x 對基底 B = {b1..bk}（m×k，行獨立）的座標：解 [B | x]；x 不在 span 裡回傳 0 */
int coordinates(int m, int k, Frac B[][MAXK], Frac x[], Frac c[]) {
  Frac a[MAXR][MAXK];
  int pc[MAXK];
  for (int i = 0; i < m; i++) {
    for (int j = 0; j < k; j++) a[i][j] = B[i][j];
    a[i][k] = x[i];                            /* 增廣行 */
  }
  int r = pivotColumns(m, k + 1, a, pc);
  if (r > 0 && pc[r - 1] == k) return 0;       /* 增廣行有 pivot：0 = 1，x 不在 span(B) */
  for (int t = 0; t < k; t++) c[t] = a[t][k];  /* B 的行獨立 → pivot 在第 0..k-1 行，第 t 列讀出 c_t */
  return 1;
}

/* U ∩ W 的基底：U a = W b ⇔ [U | −W](a; b) = 0，零空間的每個解給出交集裡的向量 U a */
int intersectBasis(int m, int p, Frac U[][MAXK], int q, Frac W[][MAXK], Frac out[][MAXK]) {
  Frac a[MAXR][MAXK], cand[MAXR][MAXK], R[MAXR][MAXK];
  int pc[MAXK], isPivot[MAXK] = {0}, cnt = 0, sel[MAXK];
  for (int i = 0; i < m; i++) {
    for (int j = 0; j < p; j++) a[i][j] = U[i][j];
    for (int j = 0; j < q; j++) a[i][p + j] = fneg(W[i][j]);
  }
  int r = pivotColumns(m, p + q, a, pc);
  for (int t = 0; t < r; t++) isPivot[pc[t]] = 1;
  for (int f = 0; f < p + q; f++) {
    if (isPivot[f]) continue;                  /* 每個自由變數輪流設 1 */
    Frac coef[MAXK];
    for (int j = 0; j < p + q; j++) coef[j] = mk(0, 1);
    coef[f] = mk(1, 1);
    for (int t = 0; t < r; t++) coef[pc[t]] = fneg(a[t][f]);
    for (int i = 0; i < m; i++) {              /* 交集裡的向量 = U a（只用前 p 個係數） */
      Frac s = mk(0, 1);
      for (int j = 0; j < p; j++) s = fadd(s, fmul(U[i][j], coef[j]));
      cand[i][cnt] = s;
    }
    cnt++;
  }
  int d = reduceCopy(m, cnt, cand, sel, R);    /* U 或 W 本身相依時會出現零向量或重複，再挑一次 pivot */
  for (int t = 0; t < d; t++)
    for (int i = 0; i < m; i++) out[i][t] = cand[i][sel[t]];
  return d;
}

/* ===================== 測試 ===================== */
void loadCols(int m, int k, const long long M[][MAXK], Frac V[][MAXK]) {
  for (int i = 0; i < m; i++)
    for (int j = 0; j < k; j++) V[i][j] = mk(M[i][j], 1);
}

void printCol(int m, Frac V[][MAXK], int c) {
  printf("(");
  for (int i = 0; i < m; i++) { printFrac(V[i][c]); printf(i + 1 < m ? ", " : ")"); }
}

int rankOfCols(int m, int k, Frac V[][MAXK]) {
  Frac R[MAXR][MAXK];
  int pc[MAXK];
  return reduceCopy(m, k, V, pc, R);
}

int main(void) {
  int errors = 0, pc[MAXK];
  Frac V[MAXR][MAXK];

  /* 1. 從生成集挑基底：v2 = -v1、v3 = v1 + 2v4（行 = 向量） */
  const long long S1[MAXR][MAXK] = { {1, -1, 1, 0}, {0, 0, 2, 1}, {2, -2, 6, 2} };
  printf("== pick basis (R^3, 4 vectors) ==\n");
  loadCols(3, 4, S1, V);
  int r = pickBasis(3, 4, V, pc);
  if (r != 2 || pc[0] != 0 || pc[1] != 2) { printf("ERROR pick\n"); errors++; }

  /* 2. 擴充成 R^3 的基底 */
  printf("== extend {v1, v3} to R^3 ==\n");
  Frac B2[MAXR][MAXK];
  for (int i = 0; i < 3; i++) { B2[i][0] = V[i][0]; B2[i][1] = V[i][2]; }
  r = extendBasis(3, 2, B2, pc);
  printf("  kept columns:");
  for (int t = 0; t < r; t++) { if (pc[t] < 2) printf(" u%d", pc[t] + 1); else printf(" e%d", pc[t] - 1); }
  printf("\n");
  if (r != 3 || pc[0] != 0 || pc[1] != 1 || pc[2] != 2) { printf("ERROR extend\n"); errors++; }

  /* 3. P4 的多項式（係數 t^4, t^3, t^2, t, 1 排成行） */
  const long long S3[MAXR][MAXK] = { {1, 1, 2, 1}, {0, 0, 1, 1}, {1, 1, 0, -1}, {2, 2, 1, -1}, {1, 2, 2, 0} };
  printf("== polynomials in P4 ==\n");
  loadCols(5, 4, S3, V);
  r = pickBasis(5, 4, V, pc);
  if (r != 3) { printf("ERROR poly\n"); errors++; }

  /* 4. 座標：B = {(1,1,0), (0,1,1), (1,0,1)}，x = (2,3,5) */
  const long long SB[MAXR][MAXK] = { {1, 0, 1}, {1, 1, 0}, {0, 1, 1} };
  Frac x[MAXR] = { mk(2, 1), mk(3, 1), mk(5, 1) }, c[MAXK];
  loadCols(3, 3, SB, V);
  printf("== coordinates ==\n  [x]_B = (");
  if (!coordinates(3, 3, V, x, c)) { printf("ERROR coord\n"); errors++; }
  for (int t = 0; t < 3; t++) { printFrac(c[t]); printf(t < 2 ? ", " : ")\n"); }
  for (int i = 0; i < 3; i++) {                /* 驗算 B c = x */
    Frac s = mk(0, 1);
    for (int j = 0; j < 3; j++) s = fadd(s, fmul(V[i][j], c[j]));
    if (!feq(s, x[i])) { printf("ERROR Bc != x\n"); errors++; }
  }

  /* 5. U ∩ W（R^5，各 4 個生成向量，真正維度 2、2，和 3 → 交集 1） */
  const long long SU[MAXR][MAXK] = { {1, 1, 2, 2}, {3, 4, 3, 4}, {-2, -3, -1, -2}, {2, 4, -2, 0}, {3, 2, 9, 8} };
  const long long SW[MAXR][MAXK] = { {1, 1, 2, 2}, {3, 5, 5, 7}, {0, -6, 3, -3}, {2, 6, 2, 6}, {1, 3, 1, 3} };
  Frac U[MAXR][MAXK], W[MAXR][MAXK], UW[MAXR][MAXK], I[MAXR][MAXK];
  loadCols(5, 4, SU, U);
  loadCols(5, 4, SW, W);
  for (int i = 0; i < 5; i++)
    for (int j = 0; j < 4; j++) { UW[i][j] = U[i][j]; UW[i][4 + j] = W[i][j]; }
  int dU = rankOfCols(5, 4, U), dW = rankOfCols(5, 4, W), dS = rankOfCols(5, 8, UW);
  int dI = intersectBasis(5, 4, U, 4, W, I);
  printf("== U cap W ==\n  dimU = %d, dimW = %d, dim(U+W) = %d, dim(U cap W) = %d\n", dU, dW, dS, dI);
  for (int t = 0; t < dI; t++) { printf("  w%d = ", t + 1); printCol(5, I, t); printf("\n"); }
  if (dU + dW - dI != dS) { printf("ERROR dimension formula\n"); errors++; }
  for (int t = 0; t < dI; t++) {               /* 交集向量要同時在 U、W 裡 */
    Frac Ut[MAXR][MAXK], Wt[MAXR][MAXK];
    for (int i = 0; i < 5; i++) {
      for (int j = 0; j < 4; j++) { Ut[i][j] = U[i][j]; Wt[i][j] = W[i][j]; }
      Ut[i][4] = I[i][t]; Wt[i][4] = I[i][t];
    }
    if (rankOfCols(5, 5, Ut) != dU || rankOfCols(5, 5, Wt) != dW) { printf("ERROR not in both\n"); errors++; }
  }

  /* 6. R^3 中兩個平面：交集是一條直線 */
  const long long P1[MAXR][MAXK] = { {1, 0}, {0, 1}, {0, 0} };   /* z = 0 */
  const long long P2[MAXR][MAXK] = { {1, 0}, {0, 0}, {0, 1} };   /* y = 0 */
  loadCols(3, 2, P1, U);
  loadCols(3, 2, P2, W);
  dI = intersectBasis(3, 2, U, 2, W, I);
  printf("== two planes in R^3 ==\n  dim = %d, basis ", dI);
  printCol(3, I, 0);
  printf("\n");
  if (dI != 1) { printf("ERROR planes\n"); errors++; }

  printf(errors ? "FAILED\n" : "all checks passed\n");
  return errors ? 1 : 0;
}
