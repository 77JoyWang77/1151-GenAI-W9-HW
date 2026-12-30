/* Cayley–Hamilton Theorem（Cayley–Hamilton 定理與矩陣函數）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出
   內容：特徵多項式 → 逐項驗證 p(A) = 0 → 用 p(A) = 0 求 A⁻¹ → f(λ) 除以 p(λ) 取餘式降次 →
         最小多項式 → 用特徵值插值算 Aᵏ（含重根的導數條件） */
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
Frac fneg(Frac x) { return frac(-x.n, x.d); }
int isZero(Frac x) { return x.n == 0; }
int feq(Frac x, Frac y) { return x.n == y.n && x.d == y.d; }
Frac fpow(Frac x, int k) {                     /* x^k，k ≥ 0 */
  Frac r = frac(1, 1);
  for (int i = 0; i < k; i++) r = fmul(r, x);
  return r;
}

#define MAXN 3
#define MAXDEG 64
int n;                                         /* 矩陣大小：2 或 3 */
typedef Frac Mat[MAXN][MAXN];

/* ---------- 矩陣基本運算（允許輸出和輸入是同一個矩陣） ---------- */
void matIdentity(Mat R, Frac s) {              /* R = sI */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) R[i][j] = (i == j) ? s : frac(0, 1);
}
void matMul(Mat A, Mat B, Mat C) {             /* C = AB */
  Mat T;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      T[i][j] = frac(0, 1);
      for (int k = 0; k < n; k++) T[i][j] = fadd(T[i][j], fmul(A[i][k], B[k][j]));
    }
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) C[i][j] = T[i][j];
}
void matAddScaled(Mat R, Frac s, Mat B) {      /* R ← R + s·B */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) R[i][j] = fadd(R[i][j], fmul(s, B[i][j]));
}
int matIsZero(Mat A) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (!isZero(A[i][j])) return 0;
  return 1;
}
int matEq(Mat A, Mat B) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (!feq(A[i][j], B[i][j])) return 0;
  return 1;
}
void matPrint(const char *name, Mat A) {
  printf("%s =\n", name);
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) {
      if (A[i][j].d == 1) printf(" %8lld", A[i][j].n);
      else printf(" %5lld/%-2lld", A[i][j].n, A[i][j].d);
    }
    printf("\n");
  }
}
void polyPrint(const char *name, Frac c[], int deg) {
  printf("%s =", name);
  for (int k = deg; k >= 0; k--) {
    if (isZero(c[k]) && deg > 0) continue;
    if (c[k].d == 1) printf(" %+lld", c[k].n);
    else printf(" %+lld/%lld", c[k].n, c[k].d);
    if (k > 0) printf("x^%d", k);
  }
  printf("\n");
}

/* ---------- 特徵多項式 p(λ) = det(λI − A)：首項係數 1，c[k] 是 λ^k 的係數 ---------- */
void charPoly(Mat A, Frac c[]) {
  Frac tr = frac(0, 1);
  for (int i = 0; i < n; i++) tr = fadd(tr, A[i][i]);
  if (n == 2) {                                /* λ² − (tr A)λ + det A */
    c[2] = frac(1, 1);
    c[1] = fneg(tr);
    c[0] = fsub(fmul(A[0][0], A[1][1]), fmul(A[0][1], A[1][0]));
    return;
  }
  Frac m2 = frac(0, 1);                        /* 三個 2×2 主子式的和 */
  for (int i = 0; i < 3; i++)
    for (int j = i + 1; j < 3; j++) m2 = fadd(m2, fsub(fmul(A[i][i], A[j][j]), fmul(A[i][j], A[j][i])));
  Frac det = frac(0, 1);                       /* 沿第 1 列餘因子展開 */
  for (int j = 0; j < 3; j++) {
    int c1 = (j == 0) ? 1 : 0, c2 = (j == 2) ? 1 : 2;
    Frac minor = fsub(fmul(A[1][c1], A[2][c2]), fmul(A[1][c2], A[2][c1]));
    det = (j == 1) ? fsub(det, fmul(A[0][j], minor)) : fadd(det, fmul(A[0][j], minor));
  }
  c[3] = frac(1, 1);                           /* λ³ − (tr A)λ² + (主子式和)λ − det A */
  c[2] = fneg(tr);
  c[1] = m2;
  c[0] = fneg(det);
}

/* ---------- 代入矩陣：f(A) = c[0]I + c[1]A + … + c[deg]A^deg，逐項累加 ---------- */
void polyOfMatrix(Frac c[], int deg, Mat A, Mat R) {
  Mat P;
  matIdentity(P, frac(1, 1));                  /* P = A⁰ = I */
  matIdentity(R, c[0]);                        /* R = c[0]I */
  for (int k = 1; k <= deg; k++) {
    matMul(P, A, P);                           /* P = A^k（每輪多乘一個 A） */
    if (!isZero(c[k])) matAddScaled(R, c[k], P);   /* R ← R + c[k]A^k */
  }
}

int verifyCH(Mat A) {                          /* Cayley–Hamilton：p(A) 一定是零矩陣 */
  Frac c[MAXN + 1];
  Mat Z;
  charPoly(A, c);
  polyOfMatrix(c, n, A, Z);
  return matIsZero(Z);
}

/* ---------- 長除法：f(λ) = q(λ)p(λ) + r(λ)，p 的首項係數是 1 ---------- */
void polyMod(Frac f[], int fdeg, Frac p[], int pdeg, Frac q[], Frac r[]) {
  for (int k = 0; k <= fdeg; k++) { r[k] = f[k]; q[k] = frac(0, 1); }   /* r 先放「還沒除完的部分」 */
  for (int k = fdeg; k >= pdeg; k--) {         /* 每一輪消掉目前的最高次項 λ^k */
    Frac t = r[k];
    if (isZero(t)) continue;
    q[k - pdeg] = t;                           /* 商多一項 t·λ^(k − pdeg) */
    for (int j = 0; j <= pdeg; j++)            /* 減掉 t·λ^(k − pdeg)·p(λ) */
      r[k - pdeg + j] = fsub(r[k - pdeg + j], fmul(t, p[j]));
  }
}                                              /* 結束時 r 只剩 λ^0 ～ λ^(pdeg − 1) 可能不是 0 */

void reduceByCH(Frac f[], int fdeg, Mat A, Mat R) {   /* f(A) = r(A)：只要代入次數 < n 的餘式 */
  Frac c[MAXN + 1], q[MAXDEG + 1], r[MAXDEG + 1];
  charPoly(A, c);
  if (fdeg < n) { polyOfMatrix(f, fdeg, A, R); return; }   /* 次數已經比 n 小，不用除 */
  polyMod(f, fdeg, c, n, q, r);
  polyOfMatrix(r, n - 1, A, R);                /* p(A) = 0，所以 q(A)p(A) 這部分整個消失 */
}

/* ---------- 用 p(A) = 0 求反矩陣 ---------- */
int inverseByCH(Mat A, Mat inv) {              /* 不可逆回傳 0 */
  Frac c[MAXN + 1], g[MAXN];
  charPoly(A, c);
  if (isZero(c[0])) return 0;                  /* c[0] = (−1)ⁿ det A = 0：A 不可逆 */
  for (int k = 0; k < n; k++) g[k] = c[k + 1]; /* g(λ) = (p(λ) − c[0]) / λ，所以 A·g(A) = −c[0]I */
  polyOfMatrix(g, n - 1, A, inv);
  Frac s = fdiv(frac(-1, 1), c[0]);
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) inv[i][j] = fmul(inv[i][j], s);   /* A⁻¹ = −g(A) / c[0] */
  return 1;
}

/* ---------- 最小多項式：找最小的 d 使 I, A, …, A^d 線性相依 ---------- */
int combo(Frac V[][MAXN * MAXN], int d, Frac x[]) {   /* 解 Σ x[k]V[k] = −V[d]（k < d），有解回傳 1 */
  int rows = n * n, r = 0, piv[MAXN + 1];
  Frac M[MAXN * MAXN][MAXN + 2];
  for (int i = 0; i < rows; i++) {
    for (int k = 0; k < d; k++) M[i][k] = V[k][i];
    M[i][d] = fneg(V[d][i]);                   /* 增廣行：−A^d */
  }
  for (int c = 0; c < d && r < rows; c++) {    /* 高斯–喬登消去 */
    int p = r;
    while (p < rows && isZero(M[p][c])) p++;
    if (p == rows) continue;
    for (int j = 0; j <= d; j++) { Frac t = M[r][j]; M[r][j] = M[p][j]; M[p][j] = t; }
    Frac pv = M[r][c];
    for (int j = 0; j <= d; j++) M[r][j] = fdiv(M[r][j], pv);
    for (int i = 0; i < rows; i++)
      if (i != r && !isZero(M[i][c])) {
        Frac f = M[i][c];
        for (int j = 0; j <= d; j++) M[i][j] = fsub(M[i][j], fmul(f, M[r][j]));
      }
    piv[r++] = c;
  }
  for (int i = r; i < rows; i++)
    if (!isZero(M[i][d])) return 0;            /* 出現 0 = 非零：A^d 不是前面的組合 */
  for (int k = 0; k < d; k++) x[k] = frac(0, 1);
  for (int i = 0; i < r; i++) x[piv[i]] = M[i][d];
  return 1;
}

int minimalPoly(Mat A, Frac m[]) {             /* 回傳最小多項式的次數 d，m[d] = 1 */
  Frac V[MAXN + 1][MAXN * MAXN];               /* V[k] = A^k 攤平成長度 n² 的向量 */
  Mat P;
  matIdentity(P, frac(1, 1));
  for (int d = 0; d <= n; d++) {
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) V[d][i * n + j] = P[i][j];
    if (combo(V, d, m)) { m[d] = frac(1, 1); return d; }   /* A^d + m[d−1]A^(d−1) + … + m[0]I = 0 */
    matMul(P, A, P);
  }
  return -1;                                   /* 不會發生：Cayley–Hamilton 保證 d ≤ n */
}

/* ---------- 2×2 用特徵值插值：A^k = aA + bI ---------- */
void powByInterp(Mat A, Frac l1, Frac l2, int k, Mat R) {
  Frac a, b;
  if (!feq(l1, l2))                            /* 相異根：r(λ₁) = λ₁^k、r(λ₂) = λ₂^k 兩式相減 */
    a = fdiv(fsub(fpow(l1, k), fpow(l2, k)), fsub(l1, l2));
  else                                         /* 重根：改用導數條件 r′(λ₁) = kλ₁^(k−1) */
    a = fmul(frac(k, 1), fpow(l1, k - 1));
  b = fsub(fpow(l1, k), fmul(a, l1));          /* 由 r(λ₁) = aλ₁ + b = λ₁^k 求 b */
  matIdentity(R, b);
  matAddScaled(R, a, A);                       /* R = aA + bI */
}

/* ---------- 測試 ---------- */
void setMat(Mat A, int m, const int *v) {
  n = m;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) A[i][j] = frac(v[i * n + j], 1);
}
void monomial(Frac f[], int k) {               /* f(λ) = λ^k */
  for (int i = 0; i <= k; i++) f[i] = frac(i == k, 1);
}
int fails = 0;
void check(const char *what, int ok) {
  printf("[%s] %s\n", ok ? "OK" : "FAIL", what);
  if (!ok) fails++;
}

int main(void) {
  Mat A, R, S, T, inv;
  Frac c[MAXN + 1], f[MAXDEG + 1], q[MAXDEG + 1], r[MAXDEG + 1], m[MAXN + 1];

  /* 例 1：A = [4 1; 2 3]，p = λ² − 7λ + 10 */
  int a1[] = { 4, 1, 2, 3 };
  setMat(A, 2, a1);
  charPoly(A, c);
  polyPrint("p", c, 2);
  check("p(λ) = λ² − 7λ + 10", feq(c[1], frac(-7, 1)) && feq(c[0], frac(10, 1)));
  check("p(A) = 0", verifyCH(A));
  check("A⁻¹ 存在", inverseByCH(A, inv));
  matPrint("A^-1", inv);
  matMul(A, inv, T); matIdentity(S, frac(1, 1));
  check("A·A⁻¹ = I", matEq(T, S));
  monomial(f, 5);
  reduceByCH(f, 5, A, R);
  polyMod(f, 5, c, 2, q, r);
  polyPrint("x^5 mod p", r, 1);
  check("λ⁵ 除以 p 的餘式 = 1031λ − 2030", feq(r[1], frac(1031, 1)) && feq(r[0], frac(-2030, 1)));
  polyOfMatrix(f, 5, A, S);
  matPrint("A^5", R);
  check("A⁵：餘式法 = 直接連乘", matEq(R, S));
  powByInterp(A, frac(5, 1), frac(2, 1), 5, T);
  check("A⁵：插值法（相異根）= 直接連乘", matEq(T, S));

  /* 例 2：ncu-114-math-3，A = [−2 −6; 1 3]，f = x¹⁰ − x⁵ + 1 → f(A) = I */
  int a2[] = { -2, -6, 1, 3 };
  setMat(A, 2, a2);
  for (int i = 0; i <= 10; i++) f[i] = frac(0, 1);
  f[10] = frac(1, 1); f[5] = frac(-1, 1); f[0] = frac(1, 1);
  reduceByCH(f, 10, A, R);
  polyOfMatrix(f, 10, A, S);
  matPrint("f(A)", R);
  matIdentity(T, frac(1, 1));
  check("A¹⁰ − A⁵ + I = I（A² = A）", matEq(R, T) && matEq(S, T));
  check("[−2 −6; 1 3] 不可逆", !inverseByCH(A, inv));

  /* 例 3：重根 A = [3 1; −1 1]，p = (λ − 2)²，A¹⁰ = 10·2⁹A − 9·2¹⁰I */
  int a3[] = { 3, 1, -1, 1 };
  setMat(A, 2, a3);
  monomial(f, 10);
  polyOfMatrix(f, 10, A, S);
  powByInterp(A, frac(2, 1), frac(2, 1), 10, T);
  reduceByCH(f, 10, A, R);
  matPrint("A^10", S);
  check("A¹⁰：插值法（重根、導數條件）= 直接連乘", matEq(T, S) && matEq(R, S));

  /* 例 4：3×3，ncu-113-math-6 的 A，B = A³ − 20A² + 92A − 120I */
  int a4[] = { 5, 2, 2, 3, 6, 3, 6, 6, 9 };
  setMat(A, 3, a4);
  charPoly(A, c);
  polyPrint("p", c, 3);
  check("p(λ) = λ³ − 20λ² + 93λ − 126", feq(c[2], frac(-20, 1)) && feq(c[1], frac(93, 1)) && feq(c[0], frac(-126, 1)));
  check("p(A) = 0（3×3）", verifyCH(A));
  Frac b4[] = { frac(-120, 1), frac(92, 1), frac(-20, 1), frac(1, 1) };
  polyOfMatrix(b4, 3, A, R);
  matPrint("B", R);
  check("B = 6I − A（f − p = −λ + 6）", feq(R[0][0], frac(1, 1)) && feq(R[0][1], frac(-2, 1)) && feq(R[2][2], frac(-3, 1)));
  check("A⁻¹ 存在（3×3）", inverseByCH(A, inv));
  matMul(inv, A, T); matIdentity(S, frac(1, 1));
  check("A⁻¹A = I（3×3）", matEq(T, S));
  monomial(f, 6);
  reduceByCH(f, 6, A, R);
  polyOfMatrix(f, 6, A, S);
  check("A⁶：餘式法 = 直接連乘（3×3）", matEq(R, S));

  /* 例 5：ntu-111-math-8，x² + 4x + 6 的 companion matrix，(A + 3I)⁻¹ = −(A + I)/3 */
  int a5[] = { 0, -6, 1, -4 };
  setMat(A, 2, a5);
  T[0][0] = fadd(A[0][0], frac(3, 1)); T[0][1] = A[0][1]; T[1][0] = A[1][0]; T[1][1] = fadd(A[1][1], frac(3, 1));
  inverseByCH(T, inv);
  matIdentity(S, frac(-1, 3)); matAddScaled(S, frac(-1, 3), A);
  check("(A + 3I)⁻¹ = −(1/3)A − (1/3)I", matEq(inv, S));

  /* 例 6：ntu-113-math-9，s(x) 除以 x⁴ − 2x² + 1 的餘式是 −1 */
  Frac p6[] = { frac(1, 1), frac(0, 1), frac(-2, 1), frac(0, 1), frac(1, 1) };
  Frac s6[] = { frac(0, 1), frac(-2, 1), frac(-1, 1), frac(4, 1), frac(-1, 1), frac(-2, 1), frac(1, 1) };
  polyMod(s6, 6, p6, 4, q, r);
  polyPrint("s mod f_T", r, 3);
  check("餘式 = −1", feq(r[0], frac(-1, 1)) && isZero(r[1]) && isZero(r[2]) && isZero(r[3]));

  /* 例 7：最小多項式 */
  int d1[] = { 2, 0, 0, 0, 2, 0, 0, 0, 3 };
  setMat(A, 3, d1);
  int d = minimalPoly(A, m);
  polyPrint("m(diag(2,2,3))", m, d);
  check("diag(2, 2, 3)：m = λ² − 5λ + 6（無重根，可對角化）", d == 2 && feq(m[1], frac(-5, 1)) && feq(m[0], frac(6, 1)));
  int d2[] = { 2, 1, 0, 0, 2, 0, 0, 0, 3 };
  setMat(A, 3, d2);
  d = minimalPoly(A, m);
  polyPrint("m(J)", m, d);
  check("[2 1 0; 0 2 0; 0 0 3]：m = p = (λ − 2)²(λ − 3)", d == 3 && feq(m[2], frac(-7, 1)) && feq(m[1], frac(16, 1)) && feq(m[0], frac(-12, 1)));
  int d3[] = { 2, 0, 0, 0, 2, 0, 0, 0, 2 };
  setMat(A, 3, d3);
  d = minimalPoly(A, m);
  check("2I：m = λ − 2", d == 1 && feq(m[0], frac(-2, 1)));
  int d4[] = { 5, 2, 2, 3, 6, 3, 6, 6, 9 };
  setMat(A, 3, d4);
  d = minimalPoly(A, m);
  polyPrint("m(ncu-113 A)", m, d);
  check("ncu-113 的 A：m = (λ − 3)(λ − 14) = λ² − 17λ + 42", d == 2 && feq(m[1], frac(-17, 1)) && feq(m[0], frac(42, 1)));

  if (fails) printf("\n%d check(s) FAILED\n", fails);
  else printf("\nAll checks passed\n");
  return fails != 0;
}
