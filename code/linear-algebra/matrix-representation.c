/* Matrix Representations（線性變換的矩陣表示）
   用分數精確計算：
   - coordinates()    ：解 [C | w] 求 w 在基底 C 下的座標 [w]_C
   - matrixRep()      ：T(x) = Ax，求 [T]_{C<-B}：第 j 行 = [T(b_j)]_C
   - changeBasis2()   ：2×2 算子換基底，P = [b1 b2]、[T]_B = P⁻¹AP
   - operatorMatrix() ：多項式空間、矩陣空間上的線性算子，對任意基底求矩陣
     （微分、x·p′、p(x+1)、α p″ + β p′ + γ p + δ x p′、轉置、AX − XA） */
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

Frac F(long long n) { return mk(n, 1); }
Frac fadd(Frac x, Frac y) { return mk(x.n * y.d + y.n * x.d, x.d * y.d); }
Frac fsub(Frac x, Frac y) { return mk(x.n * y.d - y.n * x.d, x.d * y.d); }
Frac fmul(Frac x, Frac y) { return mk(x.n * y.n, x.d * y.d); }
Frac fdiv(Frac x, Frac y) { return mk(x.n * y.d, x.d * y.n); }
int isZero(Frac x) { return x.n == 0; }

void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}

#define MAXN 4                                 /* 最多 4 維：R^4、P3、M2x2 */

void printMat(const char *name, int m, int n, Frac M[][MAXN]) {
  printf("%s =\n", name);
  for (int i = 0; i < m; i++) {
    printf("  [");
    for (int j = 0; j < n; j++) { printf(" "); printFrac(M[i][j]); }
    printf(" ]\n");
  }
}

/* w 在基底 C = {c1..cn}（C 的第 j 行是 c_j）下的座標：解 [C | w]；C 不可逆回傳 0 */
int coordinates(int n, Frac C[][MAXN], Frac w[], Frac c[]) {
  Frac a[MAXN][MAXN + 1];
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) a[i][j] = C[i][j];
    a[i][n] = w[i];                            /* 增廣矩陣 [C | w] */
  }
  for (int col = 0; col < n; col++) {
    int p = col;
    while (p < n && isZero(a[p][col])) p++;
    if (p == n) return 0;                      /* 沒有 pivot：c_j 相依，不是基底 */
    for (int j = 0; j <= n; j++) { Frac t = a[col][j]; a[col][j] = a[p][j]; a[p][j] = t; }
    Frac piv = a[col][col];
    for (int j = 0; j <= n; j++) a[col][j] = fdiv(a[col][j], piv);
    for (int i = 0; i < n; i++)
      if (i != col && !isZero(a[i][col])) {
        Frac f = a[i][col];
        for (int j = 0; j <= n; j++) a[i][j] = fsub(a[i][j], fmul(f, a[col][j]));
      }
  }
  for (int i = 0; i < n; i++) c[i] = a[i][n];  /* RREF 後最後一行就是座標 */
  return 1;
}

/* 轉移矩陣 P_{B<-B'}：第 j 行 = [b'_j]_B，等於把 [B | B'] 化成 [I | P_{B<-B'}]，也就是 B⁻¹B' */
int transitionMatrix(int n, Frac B[][MAXN], Frac Bp[][MAXN], Frac P[][MAXN]) {
  for (int j = 0; j < n; j++) {
    Frac w[MAXN], c[MAXN];
    for (int i = 0; i < n; i++) w[i] = Bp[i][j];   /* 新基底的第 j 個向量（標準座標） */
    if (!coordinates(n, B, w, c)) return 0;    /* 寫成舊基底 B 的座標 */
    for (int i = 0; i < n; i++) P[i][j] = c[i];
  }
  return 1;
}

/* T(x) = Ax（A 是 m×n），B 是 R^n 的基底、C 是 R^m 的基底：[T]_{C<-B} 的第 j 行 = [T(b_j)]_C */
int matrixRep(int m, int n, Frac A[][MAXN], Frac B[][MAXN], Frac C[][MAXN], Frac M[][MAXN]) {
  for (int j = 0; j < n; j++) {
    Frac w[MAXN], c[MAXN];
    for (int i = 0; i < m; i++) {              /* w = T(b_j) = A b_j */
      w[i] = F(0);
      for (int k = 0; k < n; k++) w[i] = fadd(w[i], fmul(A[i][k], B[k][j]));
    }
    if (!coordinates(m, C, w, c)) return 0;    /* 把 T(b_j) 寫成 C 的線性組合 */
    for (int i = 0; i < m; i++) M[i][j] = c[i];    /* 座標直立放進第 j 行 */
  }
  return 1;
}

/* 2×2 算子：標準矩陣 A，新基底 B = {b1, b2}。P = [b1 b2]，[T]_B = P⁻¹ A P */
int changeBasis2(Frac A[2][2], Frac b1[2], Frac b2[2], Frac P[2][2], Frac Pinv[2][2], Frac TB[2][2]) {
  P[0][0] = b1[0]; P[0][1] = b2[0];            /* P 的行 = 新基底在標準座標下的寫法 */
  P[1][0] = b1[1]; P[1][1] = b2[1];
  Frac dp = fsub(fmul(P[0][0], P[1][1]), fmul(P[0][1], P[1][0]));
  if (isZero(dp)) return 0;                    /* b1, b2 共線：不是基底 */
  Pinv[0][0] = fdiv(P[1][1], dp);  Pinv[0][1] = fdiv(fsub(F(0), P[0][1]), dp);   /* (1/det)[d −b; −c a] */
  Pinv[1][0] = fdiv(fsub(F(0), P[1][0]), dp);  Pinv[1][1] = fdiv(P[0][0], dp);
  Frac AP[2][2];                               /* AP 的第 j 行 = T(b_j)，還是標準座標 */
  for (int i = 0; i < 2; i++)
    for (int j = 0; j < 2; j++) AP[i][j] = fadd(fmul(A[i][0], P[0][j]), fmul(A[i][1], P[1][j]));
  for (int i = 0; i < 2; i++)                  /* 再乘 P⁻¹：把 T(b_j) 換成 B 座標 */
    for (int j = 0; j < 2; j++) TB[i][j] = fadd(fmul(Pinv[i][0], AP[0][j]), fmul(Pinv[i][1], AP[1][j]));
  return 1;
}

/* [v]_B = P⁻¹ v，再用 [T(v)]_B = [T]_B [v]_B；換回標準座標 P [T(v)]_B 應該等於 Av */
void coordsAndImage(Frac Pinv[2][2], Frac TB[2][2], Frac v[2], Frac vB[2], Frac TvB[2]) {
  for (int i = 0; i < 2; i++) vB[i] = fadd(fmul(Pinv[i][0], v[0]), fmul(Pinv[i][1], v[1]));     /* [v]_B */
  for (int i = 0; i < 2; i++) TvB[i] = fadd(fmul(TB[i][0], vB[0]), fmul(TB[i][1], vB[1]));      /* [T(v)]_B */
}

/* ---------- 多項式空間 P_{n-1}：p = a0 + a1 x + … 存成係數陣列 ---------- */
typedef void (*LinOp)(int n, const Frac in[], Frac out[]);

void deriv(int n, const Frac p[], Frac out[]) {           /* D(p) = p′ */
  for (int k = 0; k < n; k++) out[k] = (k + 1 < n) ? fmul(F(k + 1), p[k + 1]) : F(0);
}

void xDeriv(int n, const Frac p[], Frac out[]) {          /* x·p′(x)：x^k ↦ k x^k */
  for (int k = 0; k < n; k++) out[k] = fmul(F(k), p[k]);
}

void shift1(int n, const Frac p[], Frac out[]) {          /* p(x) ↦ p(x + 1) */
  for (int k = 0; k < n; k++) out[k] = F(0);
  for (int k = 0; k < n; k++) {                /* (x + 1)^k = Σ C(k, i) x^i */
    long long binom = 1;
    for (int i = 0; i <= k; i++) {
      out[i] = fadd(out[i], fmul(F(binom), p[k]));
      binom = binom * (k - i) / (i + 1);
    }
  }
}

Frac coefA, coefB, coefC, coefD;              /* T(p) = α p″ + β p′ + γ p + δ x p′ 的四個係數 */
void combo(int n, const Frac p[], Frac out[]) {
  Frac d1[MAXN], d2[MAXN], xd[MAXN];
  deriv(n, p, d1); deriv(n, d1, d2); xDeriv(n, p, xd);
  for (int k = 0; k < n; k++)
    out[k] = fadd(fadd(fmul(coefA, d2[k]), fmul(coefB, d1[k])), fadd(fmul(coefC, p[k]), fmul(coefD, xd[k])));
}

/* ---------- 矩陣空間 M2x2：[a b; c d] 存成 (a, b, c, d)，標準基底 E11, E12, E21, E22 ---------- */
void transpose2(int n, const Frac X[], Frac out[]) {      /* X ↦ Xᵀ：b、c 對調 */
  (void)n;
  out[0] = X[0]; out[1] = X[2]; out[2] = X[1]; out[3] = X[3];
}

Frac gA[2][2];                                 /* AX − XA 裡固定的 A */
void commutator(int n, const Frac X[], Frac out[]) {      /* X ↦ AX − XA */
  (void)n;
  for (int i = 0; i < 2; i++)
    for (int j = 0; j < 2; j++) {
      Frac s = F(0);
      for (int k = 0; k < 2; k++)
        s = fadd(s, fsub(fmul(gA[i][k], X[2 * k + j]), fmul(X[2 * i + k], gA[k][j])));
      out[2 * i + j] = s;
    }
}

/* 線性算子 T: V → V（dim V = n），基底 Bs 的第 j 行是 b_j 的標準座標（係數）。
   矩陣的第 j 行 = [T(b_j)]_B；Bs = I 時就是標準基底，[T(e_j)] 直接是係數 */
int operatorMatrix(int n, LinOp T, Frac Bs[][MAXN], Frac M[][MAXN]) {
  for (int j = 0; j < n; j++) {
    Frac b[MAXN], tb[MAXN], c[MAXN];
    for (int i = 0; i < n; i++) b[i] = Bs[i][j];   /* 取出第 j 個基底向量 */
    T(n, b, tb);                               /* 算 T(b_j)，結果是標準座標 */
    if (!coordinates(n, Bs, tb, c)) return 0;  /* 換成 B 座標 */
    for (int i = 0; i < n; i++) M[i][j] = c[i];
  }
  return 1;
}

/* 輔助：整數陣列 → 分數矩陣 */
void load(int m, int n, const int *src, Frac M[][MAXN]) {
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) M[i][j] = F(src[i * n + j]);
}

void identity(int n, Frac M[][MAXN]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) M[i][j] = F(i == j);
}

int main(void) {
  Frac A[MAXN][MAXN], B[MAXN][MAXN], C[MAXN][MAXN], M[MAXN][MAXN], I[MAXN][MAXN];

  /* 1. L: R² → R³，L(x, y) = (5x − 3y, x + y, −3x + 2y)，B1 = {(1,2),(1,1)}、B2 = {(1,2,1),(0,0,1),(1,1,2)} */
  int a1[] = { 5, -3, 1, 1, -3, 2 }, b1[] = { 1, 1, 2, 1 }, c1[] = { 1, 0, 1, 2, 0, 1, 1, 1, 2 };
  load(3, 2, a1, A); load(2, 2, b1, B); load(3, 3, c1, C);
  if (matrixRep(3, 2, A, B, C, M)) printMat("[L]_{B2<-B1}", 3, 2, M);

  /* 2. L(x, y) = (2x − 2y, 3x − 4y, −7x)，B1 = {(1,1),(−1,1)}、B2 = {(1,−1,0),(0,1,0),(1,0,−1)} */
  int a2[] = { 2, -2, 3, -4, -7, 0 }, b2[] = { 1, -1, 1, 1 }, c2[] = { 1, 0, 1, -1, 1, 0, 0, 0, -1 };
  load(3, 2, a2, A); load(2, 2, b2, B); load(3, 3, c2, C);
  if (matrixRep(3, 2, A, B, C, M)) {
    printMat("[L]_{B2<-B1}", 3, 2, M);
    Frac s = F(0);
    for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) s = fadd(s, M[i][j]);
    printf("  sum = "); printFrac(s); printf("\n");
  }

  /* 3. 3×3 算子換到基底 {(1,1,0),(0,1,1),(1,2,2)}：B = P⁻¹AP（用 matrixRep，C = B） */
  int a3[] = { 1, 3, 1, 2, 5, -4, 1, -2, 2 }, p3[] = { 1, 0, 1, 1, 1, 2, 0, 1, 2 };
  load(3, 3, a3, A); load(3, 3, p3, B);
  if (matrixRep(3, 3, A, B, B, M)) printMat("P^-1 A P", 3, 3, M);

  /* 4. 2×2 換基底：A = [2 1; 1 2]，B = {(1,1),(1,−1)} → 對角 */
  Frac A2[2][2] = { { F(2), F(1) }, { F(1), F(2) } }, v1[2] = { F(1), F(1) }, v2[2] = { F(1), F(-1) };
  Frac P[2][2], Pinv[2][2], TB[2][2];
  if (changeBasis2(A2, v1, v2, P, Pinv, TB))
    printf("[T]_B = [%lld/%lld %lld/%lld; %lld/%lld %lld/%lld]\n", TB[0][0].n, TB[0][0].d, TB[0][1].n, TB[0][1].d,
           TB[1][0].n, TB[1][0].d, TB[1][1].n, TB[1][1].d);
  Frac A3[2][2] = { { F(1), F(1) }, { F(0), F(1) } }, w1[2] = { F(2), F(1) }, w2[2] = { F(1), F(1) };
  if (changeBasis2(A3, w1, w2, P, Pinv, TB))
    printf("shear [T]_B = [%lld/%lld %lld/%lld; %lld/%lld %lld/%lld]\n", TB[0][0].n, TB[0][0].d, TB[0][1].n, TB[0][1].d,
           TB[1][0].n, TB[1][0].d, TB[1][1].n, TB[1][1].d);
  Frac v[2] = { F(1), F(2) }, vB[2], TvB[2];
  coordsAndImage(Pinv, TB, v, vB, TvB);
  printf("[v]_B = (%lld/%lld, %lld/%lld), [T(v)]_B = (%lld/%lld, %lld/%lld)\n", vB[0].n, vB[0].d, vB[1].n, vB[1].d,
         TvB[0].n, TvB[0].d, TvB[1].n, TvB[1].d);
  Frac bad[2] = { F(2), F(2) };
  printf("collinear basis -> %d\n", changeBasis2(A2, v1, bad, P, Pinv, TB));

  /* 5. 多項式空間（標準基底 {1, x, x²}） */
  identity(3, I);
  if (operatorMatrix(3, deriv, I, M)) printMat("[D] in P2", 3, 3, M);
  if (operatorMatrix(3, xDeriv, I, M)) printMat("[x p'] in P2", 3, 3, M);
  if (operatorMatrix(3, shift1, I, M)) printMat("[p(x+1)] in P2", 3, 3, M);
  coefA = F(1); coefB = F(2); coefC = F(-1); coefD = F(0);       /* f″ + 2f′ − f */
  if (operatorMatrix(3, combo, I, M)) printMat("[f''+2f'-f]", 3, 3, M);

  /* 6. (x + 1)p′ 在 {1, x, x²} 與 {1, x+1, (x+1)²} 下 */
  coefA = F(0); coefB = F(1); coefC = F(0); coefD = F(1);
  if (operatorMatrix(3, combo, I, M)) printMat("[(x+1)p'] std", 3, 3, M);
  int s3[] = { 1, 1, 1, 0, 1, 2, 0, 0, 1 };     /* 行：1、x + 1、(x + 1)² 的係數 */
  load(3, 3, s3, B);
  if (operatorMatrix(3, combo, B, M)) printMat("[(x+1)p'] in {1,x+1,(x+1)^2}", 3, 3, M);

  /* 7. 矩陣空間 M2x2 */
  identity(4, I);
  if (operatorMatrix(4, transpose2, I, M)) printMat("[transpose]", 4, 4, M);
  gA[0][0] = F(1); gA[0][1] = F(1); gA[1][0] = F(0); gA[1][1] = F(1);
  if (operatorMatrix(4, commutator, I, M)) printMat("[AX - XA], A = [1 1; 0 1]", 4, 4, M);

  /* 8. 轉移矩陣：B = {(1,1),(1,2)}、B' = {(2,1),(1,0)} → P_{B<-B'} = [3 2; -1 -1] */
  int tb[] = { 1, 1, 1, 2 }, tbp[] = { 2, 1, 1, 0 };
  load(2, 2, tb, B); load(2, 2, tbp, C);
  if (transitionMatrix(2, B, C, M)) printMat("P_{B<-B'}", 2, 2, M);
  /* 多項式：B = {(t-1)², t-1, 1} 的係數當行，求 P_{B<-E}（E = {1, t, t²}） */
  int pb[] = { 1, -1, 1, -2, 1, 0, 1, 0, 0 };
  load(3, 3, pb, B); identity(3, I);
  if (transitionMatrix(3, B, I, M)) printMat("P_{B<-E}", 3, 3, M);

  /* 9. 基底相依時應回報失敗 */
  int bd[] = { 1, 2, 2, 4 };
  load(2, 2, bd, B);
  Frac w[2] = { F(1), F(0) }, c[2];
  printf("dependent basis -> %d\n", coordinates(2, B, w, c));
  return 0;
}
