/* Orthogonal Subspaces（正交子空間與四大子空間）
   用分數精確計算：
   - complement()：把 W 的基底當列排成矩陣，W⊥ 就是它的零空間
   - isOrthogonal()：兩個子空間正交 ⇔ 基底兩兩內積為 0
   - split()：x = x_r + x_n，x_n 是 x 在 span{N} 上的投影（解 Gram 方程組）
   並驗證 N(A) = C(A^T)⊥、N(A^T) = C(A)⊥、維度相加、Fredholm 有解條件、最小範數解。 */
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

void printVec(const char *name, const Frac v[], int n) {
  printf("  %s = (", name);
  for (int j = 0; j < n; j++) { printFrac(v[j]); printf(j + 1 < n ? ", " : ")\n"); }
}

#define MAXN 6

/* 化成 RREF（原地），回傳 rank；pivotCol[k] 是第 k 個 pivot 所在的行 */
int rref(Frac a[][MAXN], int m, int n, int pivotCol[]) {
  int r = 0;
  for (int c = 0; c < n && r < m; c++) {
    int p = r;
    while (p < m && isZero(a[p][c])) p++;
    if (p == m) continue;                      /* 沒有 pivot：x_c 是自由變數 */
    for (int j = 0; j < n; j++) { Frac t = a[r][j]; a[r][j] = a[p][j]; a[p][j] = t; }
    Frac piv = a[r][c];
    for (int j = 0; j < n; j++) a[r][j] = fdiv(a[r][j], piv);
    for (int i = 0; i < m; i++)
      if (i != r && !isZero(a[i][c])) {
        Frac f = a[i][c];
        for (int j = 0; j < n; j++) a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));
      }
    pivotCol[r++] = c;
  }
  return r;
}

Frac dot(const Frac u[], const Frac v[], int n) {
  Frac s = mk(0, 1);
  for (int i = 0; i < n; i++) s = fadd(s, fmul(u[i], v[i]));
  return s;
}

/* N(A) 的基底：化成 RREF 後，自由變數輪流設 1（A 不會被改動） */
int nullBasis(Frac A[][MAXN], int m, int n, Frac basis[][MAXN]) {
  Frac a[MAXN][MAXN];
  int pivotCol[MAXN], isPivot[MAXN] = {0}, k = 0;
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) a[i][j] = A[i][j];
  int r = rref(a, m, n, pivotCol);
  for (int i = 0; i < r; i++) isPivot[pivotCol[i]] = 1;
  for (int f = 0; f < n; f++) {
    if (isPivot[f]) continue;
    for (int j = 0; j < n; j++) basis[k][j] = mk(0, 1);
    basis[k][f] = mk(1, 1);                    /* 自由變數 x_f = 1 */
    for (int i = 0; i < r; i++) basis[k][pivotCol[i]] = fneg(a[i][f]);
    k++;
  }
  return k;                                    /* dim N(A) = n − rank */
}

/* W⊥：W 的基底 w1..wk 當成矩陣的列，x ⊥ W ⇔ 每個 wi·x = 0 ⇔ x 在零空間裡 */
int complement(Frac W[][MAXN], int k, int n, Frac perp[][MAXN]) {
  return nullBasis(W, k, n, perp);             /* dim W⊥ = n − dim W */
}

/* 兩個子空間正交 ⇔ 基底兩兩內積為 0（內積是線性的，基底垂直就整個垂直） */
int isOrthogonal(Frac V[][MAXN], int p, Frac W[][MAXN], int q, int n) {
  for (int i = 0; i < p; i++)
    for (int j = 0; j < q; j++)
      if (!isZero(dot(V[i], W[j], n))) return 0;   /* 有一對不垂直就不正交 */
  return 1;
}

/* 解 k×k 方程組 G c = rhs（高斯消去），G 不可逆時回傳 0 */
int solve(Frac G[][MAXN], Frac rhs[], int k, Frac c[]) {
  Frac a[MAXN][MAXN];
  int pc[MAXN];
  for (int i = 0; i < k; i++) {
    for (int j = 0; j < k; j++) a[i][j] = G[i][j];
    a[i][k] = rhs[i];
  }
  if (rref(a, k, k + 1, pc) < k || pc[k - 1] != k - 1) return 0;
  for (int i = 0; i < k; i++) c[i] = a[i][k];
  return 1;
}

/* x = x_r + x_n：x_n 是 x 在 span{N[0..k-1]} 上的正交投影，x_r = x − x_n 和每個 N[j] 垂直 */
int split(const Frac x[], Frac N[][MAXN], int k, int n, Frac xr[], Frac xn[]) {
  Frac G[MAXN][MAXN], rhs[MAXN], c[MAXN];
  for (int i = 0; i < k; i++) {
    for (int j = 0; j < k; j++) G[i][j] = dot(N[i], N[j], n);   /* Gram 矩陣 */
    rhs[i] = dot(N[i], x, n);
  }
  if (k > 0 && !solve(G, rhs, k, c)) return 0;
  for (int t = 0; t < n; t++) {
    xn[t] = mk(0, 1);
    for (int j = 0; j < k; j++) xn[t] = fadd(xn[t], fmul(c[j], N[j][t]));
    xr[t] = fsub(x[t], xn[t]);                 /* 剩下的部分落在 span{N} 的正交補 */
  }
  return 1;
}

/* ---------------- 以下是測試用的輔助函式 ---------------- */

/* 列空間基底：RREF 的非零列 */
int rowBasis(Frac A[][MAXN], int m, int n, Frac basis[][MAXN]) {
  Frac a[MAXN][MAXN];
  int pc[MAXN];
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) a[i][j] = A[i][j];
  int r = rref(a, m, n, pc);
  for (int i = 0; i < r; i++)
    for (int j = 0; j < n; j++) basis[i][j] = a[i][j];
  return r;
}

void transpose(Frac A[][MAXN], int m, int n, Frac T[][MAXN]) {
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) T[j][i] = A[i][j];
}

void load(Frac A[][MAXN], int m, int n, const long long M[][MAXN]) {
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) A[i][j] = mk(M[i][j], 1);
}

int errors = 0;
void check(int ok, const char *what) {
  if (!ok) { printf("  ERROR: %s\n", what); errors++; }
}

/* 四大子空間：基底、維度、兩組正交關係 */
void fourSubspaces(const char *name, int m, int n, const long long M[][MAXN]) {
  Frac A[MAXN][MAXN], T[MAXN][MAXN], R[MAXN][MAXN], N[MAXN][MAXN], C[MAXN][MAXN], L[MAXN][MAXN];
  load(A, m, n, M);
  transpose(A, m, n, T);
  int r = rowBasis(A, m, n, R), k = nullBasis(A, m, n, N);
  int rc = rowBasis(T, n, m, C), kl = nullBasis(T, n, m, L);
  printf("== %s (%d x %d), rank %d ==\n", name, m, n, r);
  for (int i = 0; i < r; i++) printVec("row", R[i], n);
  for (int i = 0; i < k; i++) printVec("null", N[i], n);
  for (int i = 0; i < rc; i++) printVec("col", C[i], m);
  for (int i = 0; i < kl; i++) printVec("leftnull", L[i], m);
  printf("  dims: C(A^T)=%d N(A)=%d C(A)=%d N(A^T)=%d\n", r, k, rc, kl);
  check(r + k == n, "dim C(A^T) + dim N(A) != n");
  check(rc + kl == m, "dim C(A) + dim N(A^T) != m");
  check(r == rc, "row rank != column rank");
  check(isOrthogonal(R, r, N, k, n), "C(A^T) not orthogonal to N(A)");
  check(isOrthogonal(C, rc, L, kl, m), "C(A) not orthogonal to N(A^T)");
  /* complement(列空間) 應該和 N(A) 維度相同，而且兩組基底互相表示 */
  Frac P[MAXN][MAXN];
  int kp = complement(R, r, n, P);
  check(kp == k, "dim C(A^T)perp != dim N(A)");
  for (int i = 0; i < kp; i++) {               /* 每個 complement 向量都滿足 A x = 0 */
    for (int a = 0; a < m; a++) check(isZero(dot(A[a], P[i], n)), "complement vector not in N(A)");
  }
}

int main(void) {
  /* 1. 四大子空間 */
  const long long A1[MAXN][MAXN] = { {1, 2, 0, 1}, {2, 4, 1, 4}, {3, 6, 1, 5} };
  const long long A2[MAXN][MAXN] = { {1, 2}, {2, 4} };
  const long long A3[MAXN][MAXN] = { {1, 1, 0}, {0, 1, 1} };
  const long long A4[MAXN][MAXN] = { {1, 0, -1}, {2, 1, 0}, {3, 1, -1} };
  fourSubspaces("A1", 3, 4, A1);
  fourSubspaces("A2", 2, 2, A2);
  fourSubspaces("A3", 2, 3, A3);
  fourSubspaces("A4", 3, 3, A4);

  /* 2. 求 W⊥：W = span{(1,2,0,1), (0,1,1,-1)} ⊂ R^4 */
  {
    const long long Wm[MAXN][MAXN] = { {1, 2, 0, 1}, {0, 1, 1, -1} };
    Frac W[MAXN][MAXN], P[MAXN][MAXN], Q[MAXN][MAXN];
    load(W, 2, 4, Wm);
    int k = complement(W, 2, 4, P);
    printf("== W perp in R^4 ==\n");
    for (int i = 0; i < k; i++) printVec("perp", P[i], 4);
    check(k == 2, "dim W perp != 2");
    check(isOrthogonal(W, 2, P, k, 4), "W not orthogonal to W perp");
    int kk = complement(P, k, 4, Q);           /* (W⊥)⊥ 應該回到 W：維度 2，且 W 的向量都在裡面 */
    check(kk == 2, "dim (W perp) perp != 2");
    Frac M[MAXN][MAXN], Z[MAXN][MAXN];
    for (int i = 0; i < 2; i++) for (int j = 0; j < 4; j++) { M[i][j] = Q[i][j]; M[i + 2][j] = W[i][j]; }
    check(rowBasis(M, 4, 4, Z) == 2, "(W perp) perp != W");
  }

  /* 3. 正交分解 w = u + v，u ∈ U、v ∈ U⊥（U 由三個向量張成，U⊥ 一維） */
  {
    const long long Um[MAXN][MAXN] = { {1, -1, -1, 1}, {1, 2, -3, 2}, {3, 3, 0, -2} };
    const long long wm[1][MAXN] = { {10, 0, 8, 2} };
    Frac U[MAXN][MAXN], P[MAXN][MAXN], w[MAXN], u[MAXN], v[MAXN];
    load(U, 3, 4, Um);
    for (int j = 0; j < 4; j++) w[j] = mk(wm[0][j], 1);
    int k = complement(U, 3, 4, P);
    printf("== w = u + v ==\n");
    printVec("Uperp", P[0], 4);
    check(k == 1, "dim U perp != 1");
    check(split(w, P, k, 4, u, v), "split failed");   /* v = 投影到 U⊥，u = w − v */
    printVec("u (in U)", u, 4);
    printVec("v (in Uperp)", v, 4);
    const long long ue[4] = {8, -2, 2, -4}, ve[4] = {2, 2, 6, 6};
    for (int j = 0; j < 4; j++) check(u[j].n == ue[j] && u[j].d == 1 && v[j].n == ve[j] && v[j].d == 1, "w split wrong");
  }

  /* 4. 拆 x = x_r + x_n（A1，x = (1,1,1,1)），A x_r = A x，且 x_r 是 A z = A x 的最小範數解 */
  {
    Frac A[MAXN][MAXN], N[MAXN][MAXN], x[MAXN], xr[MAXN], xn[MAXN], R[MAXN][MAXN];
    load(A, 3, 4, A1);
    for (int j = 0; j < 4; j++) x[j] = mk(1, 1);
    int k = nullBasis(A, 3, 4, N);
    check(split(x, N, k, 4, xr, xn), "split x failed");
    printf("== x = x_r + x_n (A1) ==\n");
    printVec("x_r", xr, 4);
    printVec("x_n", xn, 4);
    for (int i = 0; i < 3; i++) check(feq(dot(A[i], xr, 4), dot(A[i], x, 4)), "A x_r != A x");
    for (int i = 0; i < 3; i++) check(isZero(dot(A[i], xn, 4)), "A x_n != 0");
    int r = rowBasis(A, 3, 4, R);              /* x_r 在列空間：加進列空間基底後 rank 不變 */
    for (int j = 0; j < 4; j++) R[r][j] = xr[j];
    Frac Z[MAXN][MAXN];
    check(rowBasis(R, r + 1, 4, Z) == r, "x_r not in row space");
    /* 最小範數：x_r + t·v1 的長度平方 ≥ ‖x_r‖²（在幾個 t 試） */
    Frac base = dot(xr, xr, 4);
    for (int t = -3; t <= 3; t++) {
      Frac y[MAXN];
      for (int j = 0; j < 4; j++) y[j] = fadd(xr[j], fmul(mk(t, 2), N[0][j]));
      Frac d = fsub(dot(y, y, 4), base);
      check(d.n >= 0, "x_r not minimum norm");
    }
    printf("  ||x_r||^2 = "); printFrac(base); printf("\n");
  }

  /* 5. Fredholm：A1 x = b 有解 ⇔ b ⊥ N(A^T) */
  {
    Frac A[MAXN][MAXN], T[MAXN][MAXN], L[MAXN][MAXN];
    load(A, 3, 4, A1);
    transpose(A, 3, 4, T);
    int kl = nullBasis(T, 4, 3, L);
    const long long bs[3][3] = { {1, 1, 2}, {1, 0, 0}, {2, 3, 5} };
    printf("== Fredholm (A1) ==\n");
    printVec("y", L[0], 3);
    for (int s = 0; s < 3; s++) {
      Frac b[MAXN], Aug[MAXN][MAXN], Z[MAXN][MAXN];
      for (int i = 0; i < 3; i++) b[i] = mk(bs[s][i], 1);
      for (int i = 0; i < 3; i++) { for (int j = 0; j < 4; j++) Aug[i][j] = A[i][j]; Aug[i][4] = b[i]; }
      int solvable = rowBasis(Aug, 3, 5, Z) == 2;
      int perp = 1;
      for (int t = 0; t < kl; t++) if (!isZero(dot(L[t], b, 3))) perp = 0;
      printf("  b = (%lld, %lld, %lld): y.b = ", bs[s][0], bs[s][1], bs[s][2]);
      printFrac(dot(L[0], b, 3));
      printf(", solvable = %d\n", solvable);
      check(solvable == perp, "Fredholm mismatch");
    }
  }

  /* 6. 投影到 N(A)（5 維）：b 的 N(A) 分量 */
  {
    const long long Am[MAXN][MAXN] = { {1, 2, 1, 0, 0}, {2, 5, 1, 1, 0}, {3, 7, 2, 2, -2}, {4, 9, 3, -1, 4} };
    Frac A[MAXN][MAXN], N[MAXN][MAXN], b[MAXN], xr[MAXN], xn[MAXN];
    load(A, 4, 5, Am);
    const long long bm[5] = {-3, -2, 1, 2, 1};
    for (int j = 0; j < 5; j++) b[j] = mk(bm[j], 1);
    int k = nullBasis(A, 4, 5, N);
    check(split(b, N, k, 5, xr, xn), "split b failed");
    printf("== proj onto N(A), 4x5 ==\n");
    printVec("proj", xn, 5);
    const long long pe[5] = {-2, 0, 2, 2, 1};
    for (int j = 0; j < 5; j++) check(xn[j].n == pe[j] && xn[j].d == 1, "proj N(A) wrong");
  }

  /* 7. 投影到 C(A)（A 是 4x5、rank 3）：扣掉左零空間方向 */
  {
    const long long Am[MAXN][MAXN] = { {1, -1, 1, 3, 2}, {1, 1, -1, -4, 1}, {-1, 1, 1, 2, -2}, {1, 1, 1, 1, 1} };
    Frac A[MAXN][MAXN], T[MAXN][MAXN], L[MAXN][MAXN], b[MAXN], c[MAXN], e[MAXN];
    load(A, 4, 5, Am);
    transpose(A, 4, 5, T);
    int kl = nullBasis(T, 5, 4, L);
    for (int j = 0; j < 4; j++) b[j] = mk(j + 1, 1);
    check(kl == 1, "dim N(A^T) != 1");
    check(split(b, L, kl, 4, c, e), "split b (C(A)) failed");
    printf("== proj onto C(A), 4x5 ==\n");
    printVec("c", c, 4);
    check(feq(c[0], mk(1, 2)) && feq(c[1], mk(3, 2)) && feq(c[2], mk(5, 2)) && feq(c[3], mk(9, 2)), "proj C(A) wrong");
  }

  printf(errors ? "FAILED\n" : "all checks passed\n");
  return errors ? 1 : 0;
}
