/* Systems of Linear Differential Equations（線性微分方程組）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出
   內容：2×2 的 x′ = Ax：特徵值分三種情況 → 特徵向量 → 用初值 x(0) 解係數 → 原點的類型與穩定性；
         e^{At} 的封閉式（和冪級數比對）、高階 ODE 轉成 companion matrix */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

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
double fval(Frac x) { return (double)x.n / (double)x.d; }

long long isqrtll(long long x) {               /* ⌊√x⌋，x ≥ 0 */
  long long r = (long long)sqrt((double)x);
  while (r * r > x) r--;
  while ((r + 1) * (r + 1) <= x) r++;
  return r;
}

/* ---------- 特徵值：det(A − λI) = λ² − (tr A)λ + det A = 0 ---------- */
typedef struct {
  int kind;                                    /* 0 相異實根（整數）、1 相異實根（無理數）、2 重根、3 複數根 */
  long long tr, det, disc;
  long long l1, l2;                            /* kind 0：兩個特徵值；kind 2：l1 = l2 = 重根 */
} Eig;

Eig eigen2(long long A[2][2]) {
  Eig e;
  e.tr = A[0][0] + A[1][1];
  e.det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  e.disc = e.tr * e.tr - 4 * e.det;            /* 判別式決定是哪一種情況 */
  e.l1 = e.l2 = 0;
  if (e.disc > 0) {
    long long s = isqrtll(e.disc);
    if (s * s == e.disc) { e.kind = 0; e.l1 = (e.tr + s) / 2; e.l2 = (e.tr - s) / 2; }   /* 整數矩陣的有理特徵值一定是整數 */
    else e.kind = 1;                           /* λ = (tr ± √disc)/2 是無理數 */
  } else if (e.disc == 0) {
    e.kind = 2; e.l1 = e.l2 = e.tr / 2;        /* disc = 0 ⇒ tr² = 4det，tr 是偶數 */
  } else e.kind = 3;                           /* λ = α ± βi，α = tr/2，β = √(−disc)/2 */
  return e;
}

void eigvec2(long long A[2][2], long long lam, long long v[2]) {   /* 解 (A − λI)v = 0，λ 是整數特徵值 */
  long long a = A[0][0] - lam, b = A[0][1], c = A[1][0], d = A[1][1] - lam;
  if (a != 0 || b != 0) { v[0] = b; v[1] = -a; }   /* 第 1 列 (a, b) 不全為 0：取 v = (b, −a)，a·b + b·(−a) = 0 */
  else if (c != 0 || d != 0) { v[0] = d; v[1] = -c; }   /* 第 1 列全 0：改用第 2 列 */
  else { v[0] = 1; v[1] = 0; }                 /* A − λI = 0：每個方向都是特徵向量 */
  long long g = gcdll(v[0], v[1]);
  v[0] /= g; v[1] /= g;
  if (v[0] < 0 || (v[0] == 0 && v[1] < 0)) { v[0] = -v[0]; v[1] = -v[1]; }   /* 約分並讓第一個非零分量為正 */
}

int solveCoef(long long v1[2], long long v2[2], long long x0[2], Frac c[2]) {   /* 解 c₁v₁ + c₂v₂ = x(0)（Cramer） */
  long long D = v1[0] * v2[1] - v2[0] * v1[1]; /* det P，P = [v₁ v₂] */
  if (D == 0) return 0;                        /* v₁、v₂ 平行：特徵向量不夠，不能這樣寫 */
  c[0] = frac(x0[0] * v2[1] - v2[0] * x0[1], D);
  c[1] = frac(v1[0] * x0[1] - x0[0] * v1[1], D);
  return 1;                                    /* x(t) = c₁e^{λ₁t}v₁ + c₂e^{λ₂t}v₂ */
}

void repeatedCoef(long long A[2][2], long long lam, long long x0[2], long long w[2]) {   /* 重根：x(t) = e^{λt}(x₀ + t·w) */
  w[0] = (A[0][0] - lam) * x0[0] + A[0][1] * x0[1];   /* w = (A − λI)x₀：由 x′(0) = Ax₀ = λx₀ + w 得到 */
  w[1] = A[1][0] * x0[0] + (A[1][1] - lam) * x0[1];
}

void complexCoef(long long A[2][2], long long x0[2], Frac w[2]) {   /* 複數根：x(t) = e^{αt}[cos βt·x₀ + (sin βt / β)·w] */
  Frac al = frac(A[0][0] + A[1][1], 2);        /* α = tr/2 */
  Frac x = frac(x0[0], 1), y = frac(x0[1], 1);
  w[0] = fadd(fmul(fsub(frac(A[0][0], 1), al), x), fmul(frac(A[0][1], 1), y));   /* w = (A − αI)x₀：由 x′(0) = Ax₀ = αx₀ + w 得到 */
  w[1] = fadd(fmul(frac(A[1][0], 1), x), fmul(fsub(frac(A[1][1], 1), al), y));
}

const char *phaseType(Eig e) {                 /* 原點（平衡點）的類型與穩定性 */
  if (e.det < 0) return "鞍點（不穩定）";      /* det = λ₁λ₂ < 0：一正一負的實特徵值 */
  if (e.det == 0) return "退化：有特徵值 0，一整條直線都是平衡點";
  if (e.disc < 0) {                            /* 複數根：繞著原點轉 */
    if (e.tr < 0) return "穩定螺旋（漸近穩定）";
    if (e.tr > 0) return "不穩定螺旋";
    return "中心（有界，但不趨近 0）";          /* 純虛數特徵值：週期解 */
  }
  if (e.disc == 0) return e.tr < 0 ? "穩定的重根節點（漸近穩定）" : "不穩定的重根節點";
  if (e.tr < 0) return "穩定節點（漸近穩定）"; /* 兩個實根都 < 0 */
  return "不穩定節點";                         /* 兩個實根都 > 0 */
}

/* ---------- e^{At}：2×2 的封閉式，和冪級數比對 ---------- */
void expAt(double A[2][2], double t, double R[2][2]) {   /* e^{At} = e^{αt}[f(t)·I + g(t)·(A − αI)] */
  double al = (A[0][0] + A[1][1]) / 2;         /* α = tr/2 */
  double dl = (A[0][0] - al) * (A[0][0] - al) + A[0][1] * A[1][0];   /* N = A − αI 滿足 N² = dl·I，dl = disc/4 */
  double f, g;
  if (dl > 1e-12) { double m = sqrt(dl); f = cosh(m * t); g = sinh(m * t) / m; }        /* 相異實根 α ± m */
  else if (dl < -1e-12) { double m = sqrt(-dl); f = cos(m * t); g = sin(m * t) / m; }  /* 複數根 α ± mi */
  else { f = 1; g = t; }                       /* 重根：N² = 0，級數只剩 I + tN */
  double s = exp(al * t);
  for (int i = 0; i < 2; i++)
    for (int j = 0; j < 2; j++)
      R[i][j] = s * ((i == j) * f + g * (A[i][j] - (i == j) * al));
}

void expSeries(double A[2][2], double t, double R[2][2]) {   /* 直接加 Σ (At)^k / k!，用來對答案 */
  double T[2][2] = { { 1, 0 }, { 0, 1 } }, U[2][2];   /* T = (At)^k / k! */
  for (int i = 0; i < 2; i++)
    for (int j = 0; j < 2; j++) R[i][j] = T[i][j];
  for (int k = 1; k <= 80; k++) {
    for (int i = 0; i < 2; i++)
      for (int j = 0; j < 2; j++) U[i][j] = (T[i][0] * A[0][j] + T[i][1] * A[1][j]) * t / k;
    for (int i = 0; i < 2; i++)
      for (int j = 0; j < 2; j++) { T[i][j] = U[i][j]; R[i][j] += T[i][j]; }
  }
}

/* ---------- 高階 ODE → 一階系統 ---------- */
#define MAXN 4
void companion(int n, long long a[], long long C[MAXN][MAXN]) {   /* y⁽ⁿ⁾ + a_{n−1}y⁽ⁿ⁻¹⁾ + ⋯ + a₀y = 0，x = (y, y′, …, y⁽ⁿ⁻¹⁾) */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) C[i][j] = (j == i + 1);   /* 前 n − 1 列：x_i′ = x_{i+1}（下一階導數） */
  for (int j = 0; j < n; j++) C[n - 1][j] = -a[j];        /* 最後一列：y⁽ⁿ⁾ = −a₀y − a₁y′ − ⋯ − a_{n−1}y⁽ⁿ⁻¹⁾ */
}

/* ---------- 測試 ---------- */
void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}

int fails = 0;
void check(int ok, const char *what) {
  if (!ok) { printf("  !! 失敗：%s\n", what); fails++; }
}

/* 用精確解在 t 的值和 e^{At}x₀ 比對，並檢查 x′ ≈ Ax（中央差分） */
void exactX(long long A[2][2], long long x0[2], double t, double x[2]) {
  Eig e = eigen2(A);
  if (e.kind == 0) {
    long long v1[2], v2[2];
    Frac c[2];
    eigvec2(A, e.l1, v1); eigvec2(A, e.l2, v2);
    if (!solveCoef(v1, v2, x0, c)) { x[0] = x[1] = NAN; return; }
    for (int i = 0; i < 2; i++) x[i] = fval(c[0]) * exp(e.l1 * t) * v1[i] + fval(c[1]) * exp(e.l2 * t) * v2[i];
  } else if (e.kind == 2) {
    long long w[2];
    repeatedCoef(A, e.l1, x0, w);
    for (int i = 0; i < 2; i++) x[i] = exp(e.l1 * t) * (x0[i] + t * w[i]);
  } else if (e.kind == 3) {
    Frac w[2];
    complexCoef(A, x0, w);
    double al = e.tr / 2.0, be = sqrt((double)-e.disc) / 2;
    for (int i = 0; i < 2; i++) x[i] = exp(al * t) * (cos(be * t) * x0[i] + sin(be * t) / be * fval(w[i]));
  } else {
    double Ad[2][2] = { { (double)A[0][0], (double)A[0][1] }, { (double)A[1][0], (double)A[1][1] } }, R[2][2];
    expAt(Ad, t, R);
    for (int i = 0; i < 2; i++) x[i] = R[i][0] * x0[0] + R[i][1] * x0[1];
  }
}

void runCase(const char *name, long long A[2][2], long long x0[2]) {
  Eig e = eigen2(A);
  printf("%s  A = [%lld %lld; %lld %lld]  x0 = (%lld, %lld)\n", name, A[0][0], A[0][1], A[1][0], A[1][1], x0[0], x0[1]);
  printf("  tr = %lld, det = %lld, disc = %lld, kind = %d → %s\n", e.tr, e.det, e.disc, e.kind, phaseType(e));
  if (e.kind == 0) {
    long long v1[2], v2[2];
    Frac c[2];
    eigvec2(A, e.l1, v1); eigvec2(A, e.l2, v2);
    printf("  λ1 = %lld, v1 = (%lld, %lld); λ2 = %lld, v2 = (%lld, %lld)\n", e.l1, v1[0], v1[1], e.l2, v2[0], v2[1]);
    if (solveCoef(v1, v2, x0, c)) { printf("  c1 = "); printFrac(c[0]); printf(", c2 = "); printFrac(c[1]); printf("\n"); }
  } else if (e.kind == 2) {
    long long w[2];
    repeatedCoef(A, e.l1, x0, w);
    printf("  λ = %lld（重根），x(t) = e^(%lldt)[(%lld, %lld) + t(%lld, %lld)]\n", e.l1, e.l1, x0[0], x0[1], w[0], w[1]);
  } else if (e.kind == 3) {
    Frac w[2];
    complexCoef(A, x0, w);
    printf("  α = %g, β² = %g, w = (A − αI)x0 = (", e.tr / 2.0, -e.disc / 4.0);
    printFrac(w[0]); printf(", "); printFrac(w[1]); printf(")\n");
  }
  double Ad[2][2] = { { (double)A[0][0], (double)A[0][1] }, { (double)A[1][0], (double)A[1][1] } };
  double ts[] = { -0.7, 0, 0.3, 1, 2.5 };
  double worst = 0;
  for (int k = 0; k < 5; k++) {
    double R[2][2], S[2][2], x[2], xp[2], xm[2];
    expAt(Ad, ts[k], R); expSeries(Ad, ts[k], S);
    for (int i = 0; i < 2; i++)
      for (int j = 0; j < 2; j++) {
        double rel = fabs(R[i][j] - S[i][j]) / (1 + fabs(S[i][j]));
        if (rel > worst) worst = rel;
      }
    exactX(A, x0, ts[k], x);
    for (int i = 0; i < 2; i++) {
      double ex = R[i][0] * x0[0] + R[i][1] * x0[1];
      double rel = fabs(ex - x[i]) / (1 + fabs(ex));
      if (rel > worst) worst = rel;
    }
    double h = 1e-5;
    exactX(A, x0, ts[k] + h, xp); exactX(A, x0, ts[k] - h, xm);
    for (int i = 0; i < 2; i++) {
      double d = (xp[i] - xm[i]) / (2 * h), ax = Ad[i][0] * x[0] + Ad[i][1] * x[1];
      double rel = fabs(d - ax) / (1 + fabs(ax));
      if (rel > 1e-5) check(0, "x′ = Ax");
    }
  }
  printf("  封閉式 vs 級數 vs 精確解，最大相對誤差 %.2e\n", worst);
  check(worst < 1e-9, "e^{At} 封閉式");
}

int main(void) {
  long long A1[2][2] = { { -2, 1 }, { 1, -2 } }, x1[2] = { 3, 1 };   /* 正文例子：穩定節點 */
  long long A2[2][2] = { { 1, 1 }, { 4, 1 } }, x2[2] = { 2, 0 };     /* 鞍點 */
  long long A3[2][2] = { { 3, 1 }, { -1, 1 } }, x3[2] = { 1, 0 };    /* 重根（不可對角化） */
  long long A4[2][2] = { { 0, 1 }, { -5, -2 } }, x4[2] = { 1, 0 };   /* y″ + 2y′ + 5y = 0：穩定螺旋 */
  long long A5[2][2] = { { 0, 1 }, { -1, 0 } }, x5[2] = { 1, 0 };    /* 中心 */
  long long A6[2][2] = { { 2, 0 }, { 0, 2 } }, x6[2] = { 1, 2 };     /* A = 2I：每個方向都是特徵向量 */
  long long A7[2][2] = { { 1, 1 }, { 1, 0 } }, x7[2] = { 1, 0 };     /* 無理特徵值 */
  long long A8[2][2] = { { 1, 2 }, { 2, 4 } }, x8[2] = { 1, 1 };     /* det = 0 */
  long long A9[2][2] = { { -1, -4 }, { 1, -1 } }, x9[2] = { 2, 0 };  /* 練習題：螺旋 */
  long long A10[2][2] = { { -3, 1 }, { -1, -1 } }, x10[2] = { 0, 1 };   /* 練習題：重根 */
  runCase("例1", A1, x1);
  runCase("例2", A2, x2);
  runCase("例3", A3, x3);
  runCase("例4", A4, x4);
  runCase("例5", A5, x5);
  runCase("例6", A6, x6);
  runCase("例7", A7, x7);
  runCase("例8", A8, x8);
  runCase("例9", A9, x9);
  runCase("例10", A10, x10);

  /* 精確值檢查 */
  { long long v[2]; Frac c[2]; long long u[2];
    eigvec2(A1, -1, v); check(v[0] == 1 && v[1] == 1, "例1 v1");
    eigvec2(A1, -3, u); check(u[0] == 1 && u[1] == -1, "例1 v2");
    solveCoef(v, u, x1, c); check(c[0].n == 2 && c[0].d == 1 && c[1].n == 1 && c[1].d == 1, "例1 c"); }
  { long long w[2]; repeatedCoef(A3, 2, x3, w); check(w[0] == 1 && w[1] == -1, "例3 w"); }
  { Frac w[2]; complexCoef(A4, x4, w); check(w[0].n == 1 && w[0].d == 1 && w[1].n == -5 && w[1].d == 1, "例4 w"); }

  /* e^{A+B} ≠ e^A e^B：A = [0 1; 0 0]、B = [0 0; 1 0] */
  double A[2][2] = { { 0, 1 }, { 0, 0 } }, B[2][2] = { { 0, 0 }, { 1, 0 } }, S[2][2] = { { 0, 1 }, { 1, 0 } };
  double eA[2][2], eB[2][2], eS[2][2], P[2][2];
  expAt(A, 1, eA); expAt(B, 1, eB); expAt(S, 1, eS);
  for (int i = 0; i < 2; i++)
    for (int j = 0; j < 2; j++) P[i][j] = eA[i][0] * eB[0][j] + eA[i][1] * eB[1][j];
  printf("e^A e^B = [%.4f %.4f; %.4f %.4f]\n", P[0][0], P[0][1], P[1][0], P[1][1]);
  printf("e^(A+B) = [%.4f %.4f; %.4f %.4f]\n", eS[0][0], eS[0][1], eS[1][0], eS[1][1]);
  check(fabs(P[0][0] - 2) < 1e-12 && fabs(eS[0][0] - cosh(1.0)) < 1e-12, "e^{A+B} 反例");

  /* companion matrix：y″ + 2y′ + 5y = 0 與 y‴ − 6y″ + 11y′ − 6y = 0 */
  long long a2[2] = { 5, 2 }, a3[3] = { -6, 11, -6 }, C[MAXN][MAXN];
  companion(2, a2, C);
  check(C[0][0] == 0 && C[0][1] == 1 && C[1][0] == -5 && C[1][1] == -2, "companion 2 階");
  companion(3, a3, C);
  printf("companion(y‴ − 6y″ + 11y′ − 6y) =\n");
  for (int i = 0; i < 3; i++) printf("  %3lld %3lld %3lld\n", C[i][0], C[i][1], C[i][2]);
  check(C[2][0] == 6 && C[2][1] == -11 && C[2][2] == 6, "companion 3 階");

  printf(fails ? "有 %d 項失敗\n" : "全部通過\n", fails);
  return fails != 0;
}
