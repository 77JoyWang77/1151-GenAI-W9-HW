/* Quadratic Forms and Positive Definite Matrices（二次型與正定矩陣）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出
   判斷對稱矩陣的正定性，四種方法互相對照：
     1. leading principal minors（Sylvester 判別）  2. 不換列消去的 pivot（同時得到 LDLᵀ）
     3. 所有 principal minors（半正定要用這個）      4. 特徵值的正負個數（特徵多項式係數變號）
   再加上 Cholesky 分解 A = RᵀR（要開根號，用 double）與 xᵀAx = 1 的圖形分類。分數部分全程精確計算 */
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
Frac fdiv(Frac x, Frac y) { return frac(x.n * y.d, x.d * y.n); }   /* 呼叫前要確定 y 不是 0 */
int isZero(Frac x) { return x.n == 0; }
int sgn(Frac x) { return (x.n > 0) - (x.n < 0); }
int feq(Frac x, Frac y) { return x.n == y.n && x.d == y.d; }
double fval(Frac x) { return (double)x.n / (double)x.d; }

#define MAXN 3
int n;                                         /* 矩陣大小：2 或 3 */

enum { POS_DEF, POS_SEMI, NEG_DEF, NEG_SEMI, INDEFINITE, UNKNOWN };
const char *NAME[] = { "正定", "半正定", "負定", "半負定", "不定", "無法判斷" };

/* ---------- 二次型 ---------- */
Frac quadForm(Frac A[MAXN][MAXN], Frac x[MAXN]) {   /* q(x) = xᵀAx = Σᵢ Σⱼ aᵢⱼ xᵢ xⱼ */
  Frac s = frac(0, 1);
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) s = fadd(s, fmul(fmul(x[i], A[i][j]), x[j]));
  return s;
}

void formMatrix(Frac c[MAXN][MAXN], Frac A[MAXN][MAXN]) {   /* c[i][i]：xᵢ² 的係數；c[i][j]（i < j）：xᵢxⱼ 的係數 */
  for (int i = 0; i < n; i++) {
    A[i][i] = c[i][i];                         /* 平方項直接放對角線 */
    for (int j = i + 1; j < n; j++)
      A[i][j] = A[j][i] = fdiv(c[i][j], frac(2, 1));   /* 交叉項平分到兩個對稱位置 */
  }
}

void symPart(Frac M[MAXN][MAXN], Frac A[MAXN][MAXN]) {   /* A = (M + Mᵀ)/2：xᵀMx = xᵀAx */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) A[i][j] = fdiv(fadd(M[i][j], M[j][i]), frac(2, 1));
}

/* ---------- 方法 1：leading principal minors ---------- */
Frac minorDet(Frac A[MAXN][MAXN], const int idx[], int k) {   /* 列、行都取 idx[0..k-1] 的子矩陣行列式 */
  if (k == 1) return A[idx[0]][idx[0]];
  if (k == 2) return fsub(fmul(A[idx[0]][idx[0]], A[idx[1]][idx[1]]), fmul(A[idx[0]][idx[1]], A[idx[1]][idx[0]]));
  Frac s = frac(0, 1);
  for (int j = 0; j < 3; j++) {                /* 3×3：沿第一列餘因子展開 */
    int c1 = idx[(j + 1) % 3], c2 = idx[(j + 2) % 3];
    Frac cof = fsub(fmul(A[idx[1]][c1], A[idx[2]][c2]), fmul(A[idx[1]][c2], A[idx[2]][c1]));
    s = fadd(s, fmul(A[idx[0]][idx[j]], cof));   /* 循環取 c1、c2，符號自動正確 */
  }
  return s;
}

void leadingMinors(Frac A[MAXN][MAXN], Frac D[MAXN]) {   /* D[k-1] = 左上角 k×k 的行列式 */
  const int idx[MAXN] = { 0, 1, 2 };
  for (int k = 1; k <= n; k++) D[k - 1] = minorDet(A, idx, k);
}

int sylvester(Frac D[MAXN]) {                  /* 只看 leading minors 能下的結論 */
  int allPos = 1, alternate = 1;
  for (int k = 0; k < n; k++) {
    if (isZero(D[k])) return UNKNOWN;          /* 有 0 就不能下結論（可能半定，也可能不定） */
    if (sgn(D[k]) < 0) allPos = 0;
    if (sgn(D[k]) != (k % 2 == 0 ? -1 : 1)) alternate = 0;   /* 負定：D₁ < 0、D₂ > 0、D₃ < 0 */
  }
  if (allPos) return POS_DEF;
  if (alternate) return NEG_DEF;
  return INDEFINITE;                           /* 都不是 0、又不符合兩種型態 ⇒ 不定 */
}

/* ---------- 方法 2：不換列的高斯消去 ⇒ pivot 與 A = LDLᵀ ---------- */
int ldlt(Frac A[MAXN][MAXN], Frac L[MAXN][MAXN], Frac p[MAXN]) {   /* 回傳成功的 pivot 個數 */
  Frac U[MAXN][MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) { U[i][j] = A[i][j]; L[i][j] = frac(i == j, 1); }
  for (int k = 0; k < n; k++) {
    if (isZero(U[k][k])) return k;             /* 0 pivot：不換列就做不下去，換列會破壞對稱 */
    p[k] = U[k][k];
    for (int i = k + 1; i < n; i++) {
      L[i][k] = fdiv(U[i][k], U[k][k]);        /* 乘數 lᵢₖ，也是 L 的元素 */
      for (int j = k; j < n; j++) U[i][j] = fsub(U[i][j], fmul(L[i][k], U[k][j]));
    }
  }
  return n;                                    /* p[k] = D_{k+1} / D_k：pivot 全正 ⟺ leading minors 全正 */
}

/* ---------- 方法 3：所有 principal minors（2ⁿ − 1 個） ---------- */
int semiTest(Frac A[MAXN][MAXN]) {             /* bit 1：半正定，bit 2：半負定 */
  int psd = 1, nsd = 1;
  for (int mask = 1; mask < (1 << n); mask++) {
    int idx[MAXN], k = 0;
    for (int i = 0; i < n; i++)
      if (mask >> i & 1) idx[k++] = i;         /* 列與行取同一組 index */
    int s = sgn(minorDet(A, idx, k));
    if (s < 0) psd = 0;                        /* 半正定：每個 principal minor ≥ 0 */
    if (s * (k % 2 ? -1 : 1) < 0) nsd = 0;     /* 半負定：k 階的乘上 (−1)ᵏ 後 ≥ 0 */
  }
  return psd | nsd << 1;
}

/* ---------- 方法 4：特徵值的正負個數（不用解方程式） ---------- */
void eigenSigns(Frac A[MAXN][MAXN], int *pos, int *neg, int *zero) {
  Frac E[MAXN + 1];                            /* E[k] = 所有 k 階 principal minors 的和 */
  for (int k = 0; k <= n; k++) E[k] = frac(k == 0, 1);
  for (int mask = 1; mask < (1 << n); mask++) {
    int idx[MAXN], k = 0;
    for (int i = 0; i < n; i++)
      if (mask >> i & 1) idx[k++] = i;
    E[k] = fadd(E[k], minorDet(A, idx, k));
  }
  /* det(λI − A) = λⁿ − E₁λⁿ⁻¹ + E₂λⁿ⁻² − ⋯，根全是實數時，係數變號數 = 正根個數 */
  int last = 1, lastNeg = 1;
  *pos = *neg = 0;
  for (int k = 1; k <= n; k++) {
    if (isZero(E[k])) continue;
    int s = sgn(E[k]) * (k % 2 ? -1 : 1);      /* λ^{n−k} 的係數是 (−1)ᵏ E_k */
    if (s != last) (*pos)++;
    last = s;
    if (sgn(E[k]) != lastNeg) (*neg)++;        /* 代 −λ：係數變成 E_k（同號），變號數 = 負根個數 */
    lastNeg = sgn(E[k]);
  }
  *zero = n - *pos - *neg;
}

int classify(int pos, int neg, int zero) {
  if (neg == 0 && zero == 0) return POS_DEF;
  if (pos == 0 && zero == 0) return NEG_DEF;
  if (neg == 0) return POS_SEMI;               /* 零矩陣同時是半正定與半負定，這裡回報半正定 */
  if (pos == 0) return NEG_SEMI;
  return INDEFINITE;
}

/* ---------- Cholesky：A = RᵀR，R 是對角線為正的上三角 ---------- */
int cholesky(double A[MAXN][MAXN], double R[MAXN][MAXN]) {   /* 不是正定就回傳 0 */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) R[i][j] = 0;
  for (int j = 0; j < n; j++) {
    double s = A[j][j];
    for (int k = 0; k < j; k++) s -= R[k][j] * R[k][j];
    if (s <= 1e-12) return 0;                  /* 要開根號的數必須 > 0，否則 A 不是正定 */
    R[j][j] = sqrt(s);                         /* r_jj = √(a_jj − Σ r_kj²) */
    for (int i = j + 1; i < n; i++) {
      double t = A[j][i];
      for (int k = 0; k < j; k++) t -= R[k][j] * R[k][i];
      R[j][i] = t / R[j][j];                   /* r_ji = (a_ji − Σ r_kj r_ki) / r_jj */
    }
  }
  return 1;
}

/* ---------- xᵀAx = 1 的圖形（n = 2） ---------- */
const char *conicType(Frac A[MAXN][MAXN]) {
  int pos, neg, zero;
  eigenSigns(A, &pos, &neg, &zero);
  if (pos == 2) return "橢圓";                /* λ₁, λ₂ > 0：λ₁y₁² + λ₂y₂² = 1 */
  if (pos == 1 && neg == 1) return "雙曲線";   /* 一正一負 */
  if (pos == 1) return "兩條平行線";          /* λ₁ > 0、λ₂ = 0：y₁ = ±1/√λ₁ */
  return "空集合";                            /* 沒有正特徵值：xᵀAx ≤ 0 */
}

/* ===================== 以下是測試，頁面上不顯示 ===================== */
void load(Frac A[MAXN][MAXN], const long long *v, int size) {
  n = size;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) A[i][j] = frac(v[i * n + j], 1);
}

/* Jacobi 旋轉法求對稱矩陣的特徵值（double），只用來驗算 eigenSigns */
void jacobiEig(Frac A[MAXN][MAXN], double ev[MAXN]) {
  double a[MAXN][MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) a[i][j] = fval(A[i][j]);
  for (int sweep = 0; sweep < 100; sweep++)
    for (int p = 0; p < n; p++)
      for (int q = p + 1; q < n; q++) {
        if (fabs(a[p][q]) < 1e-15) continue;
        double th = 0.5 * atan2(2 * a[p][q], a[q][q] - a[p][p]);
        double c = cos(th), s = sin(th);
        for (int k = 0; k < n; k++) {
          double akp = a[k][p], akq = a[k][q];
          a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq;
        }
        for (int k = 0; k < n; k++) {
          double apk = a[p][k], aqk = a[q][k];
          a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk;
        }
      }
  for (int i = 0; i < n; i++) ev[i] = a[i][i];
}

int fails = 0;
void check(int cond, const char *msg) {
  if (!cond) { printf("FAIL: %s\n", msg); fails++; }
}

void report(const char *title, const long long *v, int size) {
  Frac A[MAXN][MAXN], D[MAXN], L[MAXN][MAXN], p[MAXN];
  load(A, v, size);
  leadingMinors(A, D);
  int np = ldlt(A, L, p), st = semiTest(A), pos, neg, zero;
  eigenSigns(A, &pos, &neg, &zero);
  double ev[MAXN];
  jacobiEig(A, ev);
  printf("%s\n  leading minors:", title);
  for (int k = 0; k < n; k++) printf(" %lld/%lld", D[k].n, D[k].d);
  printf("  → Sylvester: %s\n  pivots (%d):", NAME[sylvester(D)], np);
  for (int k = 0; k < np; k++) printf(" %lld/%lld", p[k].n, p[k].d);
  printf("\n  L:");
  for (int i = 0; i < n; i++)
    for (int j = 0; j < i; j++) printf(" l%d%d=%lld/%lld", i + 1, j + 1, L[i][j].n, L[i][j].d);
  printf("\n  all principal minors: %s%s\n", st & 1 ? "PSD " : "", st & 2 ? "NSD" : "");
  printf("  eigen signs +%d −%d 0×%d → %s ; numeric:", pos, neg, zero, NAME[classify(pos, neg, zero)]);
  for (int k = 0; k < n; k++) printf(" %.4f", ev[k]);
  double Ad[MAXN][MAXN], R[MAXN][MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) Ad[i][j] = fval(A[i][j]);
  if (cholesky(Ad, R)) {
    printf("\n  Cholesky R:");
    for (int i = 0; i < n; i++) { printf(" ["); for (int j = 0; j < n; j++) printf(" %.4f", R[i][j]); printf(" ]"); }
  } else printf("\n  Cholesky: 失敗（不是正定）");
  if (n == 2) printf("\n  xᵀAx = 1：%s", conicType(A));
  printf("\n");
}

/* 全面交叉驗證：所有元素在 [-R, R] 的 2×2、3×3 對稱整數矩陣 */
void crossCheck(int size, int Rg) {
  Frac A[MAXN][MAXN], D[MAXN], L[MAXN][MAXN], p[MAXN];
  int pairs[6][2], m = 0, cnt = 0, counts[6] = { 0 };
  n = size;
  for (int i = 0; i < n; i++)
    for (int j = i; j < n; j++) { pairs[m][0] = i; pairs[m][1] = j; m++; }
  int total = 1;
  for (int k = 0; k < m; k++) total *= 2 * Rg + 1;
  for (int code = 0; code < total; code++) {
    int c = code;
    for (int k = 0; k < m; k++) {
      int v = c % (2 * Rg + 1) - Rg; c /= 2 * Rg + 1;
      A[pairs[k][0]][pairs[k][1]] = A[pairs[k][1]][pairs[k][0]] = frac(v, 1);
    }
    int pos, neg, zero;
    eigenSigns(A, &pos, &neg, &zero);
    int cls = classify(pos, neg, zero);
    counts[cls]++;
    double ev[MAXN];
    jacobiEig(A, ev);
    int np2 = 0, nn2 = 0, nz2 = 0;
    for (int k = 0; k < n; k++) { if (ev[k] > 1e-9) np2++; else if (ev[k] < -1e-9) nn2++; else nz2++; }
    check(np2 == pos && nn2 == neg && nz2 == zero, "eigenSigns 和數值特徵值不一致");
    leadingMinors(A, D);
    int sy = sylvester(D);
    if (sy != UNKNOWN) check(sy == cls, "Sylvester 和特徵值結論不一致");
    if (cls == POS_DEF || cls == NEG_DEF) check(sy == cls, "定矩陣卻沒被 Sylvester 判出");
    int np = ldlt(A, L, p), allPosPiv = (np == n);
    for (int k = 0; k < np; k++) if (sgn(p[k]) <= 0) allPosPiv = 0;
    check(allPosPiv == (cls == POS_DEF), "pivot 全正 ⟺ 正定 不成立");
    if (np == n)                               /* pivot = D_k / D_{k−1} */
      for (int k = 0; k < n; k++) check(feq(p[k], k ? fdiv(D[k], D[k - 1]) : D[0]), "pivot ≠ D_k/D_{k-1}");
    int st = semiTest(A);
    check(((st & 1) != 0) == (neg == 0), "所有主子式 ≥ 0 ⟺ 半正定 不成立");
    check(((st & 2) != 0) == (pos == 0), "半負定判別不成立");
    double Ad[MAXN][MAXN], Rm[MAXN][MAXN];
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) Ad[i][j] = fval(A[i][j]);
    int ch = cholesky(Ad, Rm);
    check(ch == (cls == POS_DEF), "Cholesky 成功 ⟺ 正定 不成立");
    if (ch)                                    /* RᵀR = A */
      for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++) {
          double s = 0;
          for (int k = 0; k < n; k++) s += Rm[k][i] * Rm[k][j];
          check(fabs(s - Ad[i][j]) < 1e-9, "RᵀR ≠ A");
        }
    /* 定義：在整數格點上檢查 xᵀAx 的正負 */
    int sawNeg = 0, sawPos = 0, sawZero = 0;
    Frac x[MAXN];
    for (int t = 0; t < 125; t++) {
      int u = t, nz = 0;
      for (int k = 0; k < n; k++) { int v = u % 5 - 2; u /= 5; x[k] = frac(v, 1); nz |= v != 0; }
      if (!nz || (n == 2 && t >= 25)) continue;
      int s = sgn(quadForm(A, x));
      sawNeg |= s < 0; sawPos |= s > 0; sawZero |= s == 0;
    }
    if (cls == POS_DEF) check(!sawNeg && !sawZero, "正定卻有 xᵀAx ≤ 0");
    if (cls == POS_SEMI) check(!sawNeg, "半正定卻有 xᵀAx < 0");
    if (cls == INDEFINITE) check(sawNeg && sawPos, "不定卻沒找到正負兩種值（格點太小）");
    cnt++;
  }
  printf("crossCheck %d×%d, 元素 [-%d,%d]：%d 個矩陣；正定 %d、半正定 %d、負定 %d、半負定 %d、不定 %d\n",
         size, size, Rg, Rg, cnt, counts[0], counts[1], counts[2], counts[3], counts[4]);
}

int main(void) {
  const long long tri[] = { 2, -1, 0, -1, 2, -1, 0, -1, 2 };
  const long long m1[] = { 1, 1, 0, 1, 5, 1, 0, 1, 4 };          /* 陽明交大 112 的二次部分 */
  const long long chol[] = { 9, 3, -6, 3, 4, 1, -6, 1, 7 };      /* 陽明交大 113：半正定 */
  const long long trap[] = { 1, 1, 0, 1, 1, 0, 0, 0, -1 };       /* leading minors 1, 0, 0 卻不是半正定 */
  const long long ex3[] = { 4, 2, -2, 2, 5, -4, -2, -4, 6 };     /* Cholesky 範例 */
  const long long ex2[] = { 5, 2, 2, 2 };
  const long long hyp[] = { 6, 12, 12, -1 };
  const long long par[] = { 1, -2, -2, 4 };
  const long long nd[] = { -3, 1, 1, -2 };
  const long long allpos[] = { 1, 2, 2, 1 };
  const long long trap2[] = { 0, 0, 0, -1 };
  const long long zero2[] = { 0, 0, 0, 0 };
  report("[2 -1 0; -1 2 -1; 0 -1 2]", tri, 3);
  report("[1 1 0; 1 5 1; 0 1 4]", m1, 3);
  report("[9 3 -6; 3 4 1; -6 1 7]", chol, 3);
  report("[1 1 0; 1 1 0; 0 0 -1]", trap, 3);
  report("[4 2 -2; 2 5 -4; -2 -4 6]", ex3, 3);
  report("[5 2; 2 2]", ex2, 2);
  report("[6 12; 12 -1]", hyp, 2);
  report("[1 -2; -2 4]", par, 2);
  report("[-3 1; 1 -2]", nd, 2);
  report("[1 2; 2 1]", allpos, 2);
  report("[0 0; 0 -1]", trap2, 2);
  report("[0 0; 0 0]", zero2, 2);

  /* 二次式 → 矩陣：6x² + 24xy − y²、x₁² + 5x₂² + 4x₃² + 2x₁x₂ + 2x₂x₃ */
  Frac c[MAXN][MAXN], A[MAXN][MAXN], M[MAXN][MAXN], x[MAXN];
  n = 2;
  c[0][0] = frac(6, 1); c[0][1] = frac(24, 1); c[1][1] = frac(-1, 1);
  formMatrix(c, A);
  check(feq(A[0][1], frac(12, 1)) && feq(A[1][0], frac(12, 1)), "交叉項平分");
  x[0] = frac(2, 1); x[1] = frac(-1, 1);
  check(feq(quadForm(A, x), frac(6 * 4 - 48 - 1, 1)), "quadForm");
  /* 不對稱的 M 和它的對稱部分給出同一個二次型 */
  M[0][0] = frac(1, 1); M[0][1] = frac(5, 1); M[1][0] = frac(-1, 1); M[1][1] = frac(3, 1);
  symPart(M, A);
  check(feq(A[0][1], frac(2, 1)), "symPart");
  for (int a = -3; a <= 3; a++)
    for (int b = -3; b <= 3; b++) {
      x[0] = frac(a, 1); x[1] = frac(b, 1);
      check(feq(quadForm(M, x), quadForm(A, x)), "xᵀMx = xᵀ((M+Mᵀ)/2)x");
    }

  crossCheck(2, 3);
  crossCheck(3, 2);
  if (fails) printf("有 %d 個檢查失敗\n", fails);
  else printf("全部檢查通過\n");
  return fails != 0;
}
