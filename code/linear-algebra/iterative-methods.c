/* Numerical Linear Algebra（數值線性代數）
 * 範數、條件數、Jacobi／Gauss–Seidel／SOR 迭代、power method。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined iterative-methods.c -lm
 */
#include <stdio.h>
#include <math.h>

#define MAXN 4
#define JACOBI 0
#define GAUSS_SEIDEL 1

int n;   /* 目前的矩陣大小 */

/* ---------- 向量範數 ---------- */
double vecNorm1(const double x[]) {     /* Σ|x_i| */
  double s = 0;
  for (int i = 0; i < n; i++) s += fabs(x[i]);
  return s;
}

double vecNorm2(const double x[]) {     /* √(Σ x_i²) */
  double s = 0;
  for (int i = 0; i < n; i++) s += x[i] * x[i];
  return sqrt(s);
}

double vecNormInf(const double x[]) {   /* max |x_i| */
  double m = 0;
  for (int i = 0; i < n; i++) if (fabs(x[i]) > m) m = fabs(x[i]);
  return m;
}

/* ---------- 矩陣範數 ---------- */
double matNorm1(double A[MAXN][MAXN]) {     /* 每一行（column）的絕對值和，取最大 */
  double m = 0;
  for (int j = 0; j < n; j++) {
    double s = 0;
    for (int i = 0; i < n; i++) s += fabs(A[i][j]);
    if (s > m) m = s;
  }
  return m;
}

double matNormInf(double A[MAXN][MAXN]) {   /* 每一列（row）的絕對值和，取最大 */
  double m = 0;
  for (int i = 0; i < n; i++) {
    double s = 0;
    for (int j = 0; j < n; j++) s += fabs(A[i][j]);
    if (s > m) m = s;
  }
  return m;
}

double matNormF(double A[MAXN][MAXN]) {     /* √(Σ a_ij²)，不是誘導範數 */
  double s = 0;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) s += A[i][j] * A[i][j];
  return sqrt(s);
}

/* ---------- 條件數（2×2，用公式求反矩陣） ---------- */
double cond2x2Inf(double A[MAXN][MAXN]) {   /* κ∞(A) = ‖A‖∞ · ‖A⁻¹‖∞ */
  double det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  double B[MAXN][MAXN] = { { A[1][1] / det, -A[0][1] / det },
                           { -A[1][0] / det, A[0][0] / det } };   /* A⁻¹ = adj(A) / det */
  return matNormInf(A) * matNormInf(B);
}

void solve2x2(double A[MAXN][MAXN], const double b[], double x[]) {   /* Cramer 法則 */
  double det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  x[0] = (b[0] * A[1][1] - A[0][1] * b[1]) / det;
  x[1] = (A[0][0] * b[1] - b[0] * A[1][0]) / det;
}

/* ---------- 迭代法 ---------- */
void matVec(double A[MAXN][MAXN], const double x[], double y[]) {   /* y = A x */
  for (int i = 0; i < n; i++) {
    y[i] = 0;
    for (int j = 0; j < n; j++) y[i] += A[i][j] * x[j];
  }
}

double residual(double A[MAXN][MAXN], const double b[], const double x[]) {   /* ‖b − Ax‖₂ */
  double Ax[MAXN], r[MAXN];
  matVec(A, x, Ax);
  for (int i = 0; i < n; i++) r[i] = b[i] - Ax[i];
  return vecNorm2(r);
}

int isStrictlyDiagDominant(double A[MAXN][MAXN]) {   /* 每一列 |a_ii| > Σ_{j≠i} |a_ij| */
  for (int i = 0; i < n; i++) {
    double s = 0;
    for (int j = 0; j < n; j++) if (j != i) s += fabs(A[i][j]);
    if (fabs(A[i][i]) <= s) return 0;
  }
  return 1;
}

void jacobiStep(double A[MAXN][MAXN], const double b[], const double x[], double xnew[]) {
  for (int i = 0; i < n; i++) {
    double s = b[i];
    for (int j = 0; j < n; j++)
      if (j != i) s -= A[i][j] * x[j];          /* 全部用舊的 x^(k) */
    xnew[i] = s / A[i][i];                      /* 寫進另一個陣列，舊值整輪都不變 */
  }
}

void gaussSeidelStep(double A[MAXN][MAXN], const double b[], double x[]) {
  for (int i = 0; i < n; i++) {
    double s = b[i];
    for (int j = 0; j < n; j++)
      if (j != i) s -= A[i][j] * x[j];          /* j < i 的 x[j] 已經是這一輪的新值 */
    x[i] = s / A[i][i];                         /* 直接覆蓋：算完馬上給下一個分量用 */
  }
}

void sorStep(double A[MAXN][MAXN], const double b[], double x[], double omega) {
  for (int i = 0; i < n; i++) {
    double s = b[i];
    for (int j = 0; j < n; j++)
      if (j != i) s -= A[i][j] * x[j];
    x[i] = (1 - omega) * x[i] + omega * s / A[i][i];   /* omega = 1 就是 Gauss–Seidel */
  }
}

/* 回傳收斂所需的迭代次數；-k 表示第 k 次發散；0 表示 maxIter 次內沒收斂 */
int solveIter(double A[MAXN][MAXN], const double b[], double x[], int method, double tol, int maxIter) {
  double xnew[MAXN];
  for (int k = 1; k <= maxIter; k++) {
    if (method == JACOBI) {
      jacobiStep(A, b, x, xnew);
      for (int i = 0; i < n; i++) x[i] = xnew[i];
    } else {
      gaussSeidelStep(A, b, x);
    }
    double r = residual(A, b, x);
    if (r < tol) return k;                      /* 殘差夠小就停 */
    if (!(r < 1e8)) return -k;                  /* 越來越大（或 NaN）：發散 */
  }
  return 0;
}

/* ---------- Power method ---------- */
double rayleigh(double A[MAXN][MAXN], const double x[]) {   /* xᵀAx / xᵀx */
  double Ax[MAXN], num = 0, den = 0;
  matVec(A, x, Ax);
  for (int i = 0; i < n; i++) { num += x[i] * Ax[i]; den += x[i] * x[i]; }
  return num / den;
}

double powerMethod(double A[MAXN][MAXN], double x[], int maxIter, double tol, int *iters) {
  double y[MAXN], lambda = 0;
  for (int k = 1; k <= maxIter; k++) {
    matVec(A, x, y);                            /* y = A x_k */
    int p = 0;
    for (int i = 1; i < n; i++) if (fabs(y[i]) > fabs(y[p])) p = i;
    double s = y[p];                            /* 絕對值最大的分量（帶正負號）就是 λ₁ 的估計 */
    if (s == 0) { *iters = k; return 0; }       /* A x = 0：x₀ 剛好落在零空間 */
    for (int i = 0; i < n; i++) x[i] = y[i] / s;   /* 正規化：最大的分量變成 1，避免溢位 */
    *iters = k;
    if (fabs(s - lambda) < tol) return s;       /* 估計值不再變動就停 */
    lambda = s;
  }
  return lambda;
}

/* ---------- 測試 ---------- */
static void setA(double A[MAXN][MAXN], int size, const double *v) {
  n = size;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) A[i][j] = v[i * n + j];
}

static void traceIter(const char *name, double A[MAXN][MAXN], const double b[], int method, int steps) {
  double x[MAXN] = {0}, xnew[MAXN];
  printf("%s trace (x0 = 0)\n", name);
  for (int k = 1; k <= steps; k++) {
    if (method == JACOBI) { jacobiStep(A, b, x, xnew); for (int i = 0; i < n; i++) x[i] = xnew[i]; }
    else gaussSeidelStep(A, b, x);
    printf("  k=%2d x=(", k);
    for (int i = 0; i < n; i++) printf("%s%.6f", i ? ", " : "", x[i]);
    printf(")  ||r||2=%.6g\n", residual(A, b, x));
  }
}

int main(void) {
  double A[MAXN][MAXN], b[MAXN], x[MAXN];

  /* 浮點誤差 */
  printf("0.1 + 0.2 == 0.3 ? %s (diff = %.3g)\n", 0.1 + 0.2 == 0.3 ? "yes" : "no", 0.1 + 0.2 - 0.3);

  /* 範數 */
  n = 3;
  double v[MAXN] = {3, -4, 1};
  printf("x=(3,-4,1): ||x||1=%g ||x||2=%.6f ||x||inf=%g\n", vecNorm1(v), vecNorm2(v), vecNormInf(v));
  setA(A, 2, (double[]){1, -2, 3, 4});
  printf("A=[1 -2;3 4]: ||A||1=%g ||A||inf=%g ||A||F=%.6f\n", matNorm1(A), matNormInf(A), matNormF(A));

  /* 病態矩陣 */
  setA(A, 2, (double[]){1, 1, 1, 1.0001});
  double b1[MAXN] = {2, 2.0001}, b2[MAXN] = {2, 2.0002};
  solve2x2(A, b1, x); printf("ill: b=(2,2.0001) -> x=(%.6f, %.6f)\n", x[0], x[1]);
  solve2x2(A, b2, x); printf("ill: b=(2,2.0002) -> x=(%.6f, %.6f)\n", x[0], x[1]);
  printf("ill: kappa_inf = %.4f\n", cond2x2Inf(A));
  setA(A, 2, (double[]){0.001, 0, 0, 0.001});
  printf("0.001 I: det=%g kappa_inf=%g\n", A[0][0] * A[1][1], cond2x2Inf(A));

  /* 2×2 手算例 */
  setA(A, 2, (double[]){3, 1, 1, 2});
  b[0] = 4; b[1] = 3;
  printf("2x2 SDD? %d\n", isStrictlyDiagDominant(A));
  traceIter("Jacobi", A, b, JACOBI, 7);
  traceIter("Gauss-Seidel", A, b, GAUSS_SEIDEL, 7);

  /* 3×3 三對角例：x* = (1, 2, 3) */
  setA(A, 3, (double[]){4, -1, 0, -1, 4, -1, 0, -1, 4});
  b[0] = 2; b[1] = 4; b[2] = 10;
  for (int m = 0; m < 2; m++) {
    for (int i = 0; i < n; i++) x[i] = 0;
    int k = solveIter(A, b, x, m, 1e-4, 50);
    printf("tridiag %s: %d iterations, x=(%.6f, %.6f, %.6f)\n", m ? "GS" : "Jacobi", k, x[0], x[1], x[2]);
  }
  traceIter("Jacobi", A, b, JACOBI, 2);
  traceIter("Gauss-Seidel", A, b, GAUSS_SEIDEL, 2);
  for (int w = 0; w < 4; w++) {
    double omega[4] = {1.0, 1.03, 1.1, 1.3};
    for (int i = 0; i < n; i++) x[i] = 0;
    int k = 0;
    for (k = 1; k <= 50; k++) { sorStep(A, b, x, omega[w]); if (residual(A, b, x) < 1e-4) break; }
    printf("SOR omega=%.2f: %d iterations\n", omega[w], k);
  }

  /* Jacobi 收斂、Gauss–Seidel 發散 */
  setA(A, 3, (double[]){1, 2, -2, 1, 1, 1, 2, 2, 1});
  b[0] = 1; b[1] = 3; b[2] = 5;                 /* x* = (1, 1, 1) */
  for (int m = 0; m < 2; m++) {
    for (int i = 0; i < n; i++) x[i] = 0;
    int k = solveIter(A, b, x, m, 1e-4, 50);
    printf("[1 2 -2;1 1 1;2 2 1] %s: %d\n", m ? "GS" : "Jacobi", k);
  }

  /* 不是對角優勢：發散；換列後收斂 */
  setA(A, 2, (double[]){1, 2, 3, 1});
  b[0] = 3; b[1] = 4;                            /* x* = (1, 1) */
  for (int m = 0; m < 2; m++) {
    for (int i = 0; i < n; i++) x[i] = 0;
    printf("[1 2;3 1] %s: %d\n", m ? "GS" : "Jacobi", solveIter(A, b, x, m, 1e-4, 50));
  }
  setA(A, 2, (double[]){3, 1, 1, 2});
  b[0] = 4; b[1] = 3;
  for (int m = 0; m < 2; m++) {
    for (int i = 0; i < n; i++) x[i] = 0;
    printf("swapped [3 1;1 2] %s: %d\n", m ? "GS" : "Jacobi", solveIter(A, b, x, m, 1e-4, 50));
  }

  /* Power method */
  setA(A, 2, (double[]){2, 1, 1, 2});
  x[0] = 1; x[1] = 0;
  for (int k = 1; k <= 6; k++) {
    int it;
    double s = powerMethod(A, x, 1, 0, &it);
    printf("power k=%d scale=%.6f x=(%.6f, %.6f) rayleigh=%.6f\n", k, s, x[0], x[1], rayleigh(A, x));
  }
  setA(A, 2, (double[]){4, 1, 2, 3});
  x[0] = 1; x[1] = 0;
  int it;
  double lam = powerMethod(A, x, 50, 1e-6, &it);
  printf("power [4 1;2 3]: lambda=%.6f after %d iterations, x=(%.6f, %.6f)\n", lam, it, x[0], x[1]);
  setA(A, 2, (double[]){0, 1, 1, 0});
  x[0] = 1; x[1] = 0;
  for (int k = 1; k <= 3; k++) {
    double s = powerMethod(A, x, 1, 0, &it);
    printf("power [0 1;1 0] k=%d scale=%g x=(%g, %g)\n", k, s, x[0], x[1]);
  }
  return 0;
}
