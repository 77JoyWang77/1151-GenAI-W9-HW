/* Least Squares Problems（最小平方法）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出 */
#include <stdio.h>
#include <stdlib.h>

/* ---------- 精確分數：分子分母都是整數，永遠約到最簡、分母為正 ---------- */
typedef struct { long long n, d; } Frac;

long long gcdll(long long a, long long b) {
  if (a < 0) a = -a;
  if (b < 0) b = -b;
  while (b) { long long t = a % b; a = b; b = t; }
  return a ? a : 1;
}

Frac frac(long long n, long long d) {          /* 建立分數並約分 */
  if (d < 0) { n = -n; d = -d; }
  long long g = gcdll(n, d);
  Frac f = { n / g, d / g };
  return f;
}
Frac fadd(Frac x, Frac y) { return frac(x.n * y.d + y.n * x.d, x.d * y.d); }
Frac fsub(Frac x, Frac y) { return frac(x.n * y.d - y.n * x.d, x.d * y.d); }
Frac fmul(Frac x, Frac y) { return frac(x.n * y.n, x.d * y.d); }
Frac fdiv(Frac x, Frac y) { return frac(x.n * y.d, x.d * y.n); }   /* 呼叫前要確定 y 不是 0 */
int isZero(Frac x) { return x.n == 0; }

#define MAXM 8                                 /* 最多 8 個資料點（方程式） */
#define MAXN 4                                 /* 最多 4 個未知數 */
Frac A[MAXM][MAXN], b[MAXM];                   /* 超定方程組 Ax = b（m > n） */
Frac N[MAXN][MAXN + 1];                        /* 正規方程式的增廣矩陣 [AᵀA | Aᵀb] */

/* ---------- 資料點 → A、b：第 j 行放 t 的 j 次方（n = 2 直線、n = 3 拋物線） ---------- */
void buildPoly(const Frac t[], const Frac y[], int m, int n) {
  for (int i = 0; i < m; i++) {
    Frac p = frac(1, 1);                       /* t_i 的 0 次方 = 1：常數項那一行 */
    for (int j = 0; j < n; j++) { A[i][j] = p; p = fmul(p, t[i]); }
    b[i] = y[i];                               /* 右邊放觀測值 y_i */
  }
}

/* ---------- 正規方程式：N = [AᵀA | Aᵀb] ---------- */
void normalEquations(int m, int n) {
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) {
      Frac s = frac(0, 1);
      for (int k = 0; k < m; k++) s = fadd(s, fmul(A[k][i], A[k][j]));   /* 第 i 行 · 第 j 行 */
      N[i][j] = s;
    }
    Frac s = frac(0, 1);
    for (int k = 0; k < m; k++) s = fadd(s, fmul(A[k][i], b[k]));       /* 第 i 行 · b */
    N[i][n] = s;
  }
}

/* ---------- 解 AᵀA x̂ = Aᵀb（Gauss–Jordan）：唯一解回傳 1，AᵀA 不可逆回傳 0 ---------- */
int solveNormal(int n, Frac x[]) {
  int r = 0;
  for (int c = 0; c < n; c++) {
    int p = r;
    while (p < n && isZero(N[p][c])) p++;      /* 找 pivot */
    if (p == n) continue;                      /* 沒有 pivot：AᵀA 不可逆 */
    for (int j = 0; j <= n; j++) { Frac t = N[r][j]; N[r][j] = N[p][j]; N[p][j] = t; }
    Frac piv = N[r][c];
    for (int j = 0; j <= n; j++) N[r][j] = fdiv(N[r][j], piv);
    for (int i = 0; i < n; i++)
      if (i != r && !isZero(N[i][c])) {
        Frac f = N[i][c];
        for (int j = 0; j <= n; j++) N[i][j] = fsub(N[i][j], fmul(f, N[r][j]));
      }
    r++;
  }
  if (r < n) return 0;                         /* A 的行線性相依：最小平方解有無限多個 */
  for (int i = 0; i < n; i++) x[i] = N[i][n];
  return 1;
}

/* ---------- 投影 p = Ax̂、殘差 e = b − p，回傳誤差平方和 ‖e‖² ---------- */
Frac residual(int m, int n, const Frac x[], Frac p[], Frac e[]) {
  Frac sse = frac(0, 1);
  for (int i = 0; i < m; i++) {
    Frac s = frac(0, 1);
    for (int j = 0; j < n; j++) s = fadd(s, fmul(A[i][j], x[j]));
    p[i] = s;                                  /* 擬合值：b 投影到 C(A) 的第 i 個分量 */
    e[i] = fsub(b[i], s);                      /* 殘差：垂直於 C(A) */
    sse = fadd(sse, fmul(e[i], e[i]));
  }
  return sse;
}

/* ---------- 投影矩陣 P = A(AᵀA)⁻¹Aᵀ：第 j 行 = 把 b = e_j 投影 ---------- */
int projMatrix(int m, int n, Frac P[MAXM][MAXM]) {
  Frac x[MAXN], p[MAXM], e[MAXM];
  for (int j = 0; j < m; j++) {
    for (int i = 0; i < m; i++) b[i] = frac(i == j, 1);
    normalEquations(m, n);
    if (!solveNormal(n, x)) return 0;
    residual(m, n, x, p, e);
    for (int i = 0; i < m; i++) P[i][j] = p[i];
  }
  return 1;
}

/* ===================== 以下只用來測試 ===================== */
void printFrac(Frac x) {
  char buf[48];
  if (x.d == 1) snprintf(buf, sizeof buf, "%lld", x.n);
  else snprintf(buf, sizeof buf, "%lld/%lld", x.n, x.d);
  printf("%8s", buf);
}

void printVec(const char *name, const Frac v[], int k) {
  printf("%s =", name);
  for (int i = 0; i < k; i++) printFrac(v[i]);
  printf("\n");
}

int sameFrac(Frac x, Frac y) { return x.n == y.n && x.d == y.d; }

/* 從整數陣列載入 A、b（一般的超定方程組，不是多項式擬合） */
void loadAb(int m, int n, const int *a, const int *bb) {
  for (int i = 0; i < m; i++) {
    for (int j = 0; j < n; j++) A[i][j] = frac(a[i * n + j], 1);
    b[i] = frac(bb[i], 1);
  }
}

/* 檢查 Aᵀe = 0：殘差和 A 的每一行垂直 */
int checkOrth(int m, int n, const Frac e[]) {
  for (int j = 0; j < n; j++) {
    Frac s = frac(0, 1);
    for (int i = 0; i < m; i++) s = fadd(s, fmul(A[i][j], e[i]));
    if (!isZero(s)) return 0;
  }
  return 1;
}

void report(const char *name, int m, int n) {
  Frac x[MAXN], p[MAXM], e[MAXM];
  normalEquations(m, n);
  printf("===== %s =====\n", name);
  for (int i = 0; i < n; i++) {
    printf("[AtA | Atb] row %d:", i + 1);
    for (int j = 0; j <= n; j++) printFrac(N[i][j]);
    printf("\n");
  }
  if (!solveNormal(n, x)) { printf("AtA singular: infinitely many LS solutions\n"); return; }
  Frac sse = residual(m, n, x, p, e);
  printVec("x^", x, n);
  printVec("p ", p, m);
  printVec("e ", e, m);
  printf("SSE = "); printFrac(sse); printf("   A^T e = 0 ? %s\n", checkOrth(m, n, e) ? "yes" : "NO");
}

void fitPoints(const char *name, int m, int n, const int *tv, const int *yv) {
  Frac t[MAXM], y[MAXM];
  for (int i = 0; i < m; i++) { t[i] = frac(tv[i], 1); y[i] = frac(yv[i], 1); }
  buildPoly(t, y, m, n);
  report(name, m, n);
}

int main(void) {
  /* 頁面主例：直線擬合 (0,1) (1,3) (2,4) (3,4) → y = 3/2 + t，SSE = 1 */
  { int t[] = {0, 1, 2, 3}, y[] = {1, 3, 4, 4}; fitPoints("page line fit", 4, 2, t, y); }
  /* 同一組資料改成拋物線 */
  { int t[] = {0, 1, 2, 3}, y[] = {1, 3, 4, 4}; fitPoints("page parabola fit", 4, 3, t, y); }
  /* 三點例子：(0,1) (1,1) (2,4) */
  { int t[] = {0, 1, 2}, y[] = {1, 1, 4}; fitPoints("three points line", 3, 2, t, y); }
  /* 共線：SSE = 0 */
  { int t[] = {-1, 0, 1, 2}, y[] = {-1, 1, 3, 5}; fitPoints("collinear", 4, 2, t, y); }
  /* t 全相同：AᵀA 不可逆 */
  { int t[] = {2, 2, 2}, y[] = {1, 3, 5}; fitPoints("same t", 3, 2, t, y); }
  /* ncu-113-math-10：t = (0,1,3,4), v = (0,2,2,5) 拋物線 */
  { int t[] = {0, 1, 3, 4}, y[] = {0, 2, 2, 5}; fitPoints("ncu-113-math-10 parabola", 4, 3, t, y); }
  /* nycu-113-math-8：(0,20) (1,0) (2,0) (3,0) 拋物線，‖e‖² = 20 */
  { int t[] = {0, 1, 2, 3}, y[] = {20, 0, 0, 0}; fitPoints("nycu-113-math-8 parabola", 4, 3, t, y); }
  /* nycu-110-math-9-c：X = [2 0; -1 1; 0 2], Y = (-1, 0, 1) */
  { int a[] = {2, 0, -1, 1, 0, 2}, bb[] = {-1, 0, 1}; loadAb(3, 2, a, bb); report("nycu-110-math-9-c", 3, 2); }
  /* ncu-111-math-14 第二部分 */
  { int a[] = {1, 1, 1, 2, 1, 2, 1, 0, -2, 0, 1, 2}, bb[] = {4, 7, 3, 4}; loadAb(4, 3, a, bb); report("ncu-111-math-14", 4, 3); }
  /* ncu-112-math-19 */
  { int a[] = {1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0}, bb[] = {4, -1, 0, 1}; loadAb(4, 3, a, bb); report("ncu-112-math-19", 4, 3); }
  /* nycu-112-math-1-3：投影到全 1 向量 = 平均值 */
  { int a[] = {1, 1, 1, 1}, bb[] = {1, 8, 9, 6}; loadAb(4, 1, a, bb); report("nycu-112-math-1-3 mean", 4, 1); }
  /* ntu-115-math-8：rank 1，AᵀA 不可逆 */
  { int a[] = {1, 1, 1, 1, 0, 0}, bb[] = {1, 0, 1}; loadAb(3, 2, a, bb); report("ntu-115-math-8 rank-deficient", 3, 2); }

  /* 投影矩陣：主例的 A（4×2），驗證 P² = P、Pᵀ = P、trace P = 2 */
  {
    int t[] = {0, 1, 2, 3}, y[] = {1, 3, 4, 4};
    Frac tt[MAXM], yy[MAXM], P[MAXM][MAXM];
    for (int i = 0; i < 4; i++) { tt[i] = frac(t[i], 1); yy[i] = frac(y[i], 1); }
    buildPoly(tt, yy, 4, 2);
    if (projMatrix(4, 2, P)) {
      int sym = 1, idem = 1;
      Frac tr = frac(0, 1);
      printf("===== projection matrix P (page A) =====\n");
      for (int i = 0; i < 4; i++) {
        for (int j = 0; j < 4; j++) {
          printFrac(P[i][j]);
          if (!sameFrac(P[i][j], P[j][i])) sym = 0;
          Frac s = frac(0, 1);
          for (int k = 0; k < 4; k++) s = fadd(s, fmul(P[i][k], P[k][j]));
          if (!sameFrac(s, P[i][j])) idem = 0;
        }
        tr = fadd(tr, P[i][i]);
        printf("\n");
      }
      printf("P^T = P ? %s   P^2 = P ? %s   trace = ", sym ? "yes" : "NO", idem ? "yes" : "NO");
      printFrac(tr); printf("\n");
    }
  }
  return 0;
}
