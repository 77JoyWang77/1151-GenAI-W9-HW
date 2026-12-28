/* Similarity（相似矩陣）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出
   內容：相似不變量（trace、det、rank、特徵多項式、rank(A − λI)）→ 判斷 2×2、3×3 是否相似 → 計算 S⁻¹AS */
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

#define MAXN 3
int n;                                         /* 矩陣大小：2 或 3 */

/* ---------- 基本量：trace、det、rank ---------- */
Frac trace(Frac A[MAXN][MAXN]) {               /* 對角線和 */
  Frac s = frac(0, 1);
  for (int i = 0; i < n; i++) s = fadd(s, A[i][i]);
  return s;
}

int rowReduce(Frac M[MAXN][MAXN], Frac *detOut) {   /* 列梯形化（會改 M），回傳 rank；detOut 收到行列式 */
  Frac d = frac(1, 1);
  int r = 0;
  for (int c = 0; c < n && r < n; c++) {
    int p = r;
    while (p < n && isZero(M[p][c])) p++;
    if (p == n) { d = frac(0, 1); continue; }  /* 這一行沒有 pivot：rank 少 1，det = 0 */
    if (p != r) {
      for (int j = 0; j < n; j++) { Frac t = M[r][j]; M[r][j] = M[p][j]; M[p][j] = t; }
      d = fneg(d);                             /* 列交換：行列式變號 */
    }
    d = fmul(d, M[r][c]);                      /* 行列式 = pivot 連乘（再乘交換的正負號） */
    for (int i = r + 1; i < n; i++) {
      Frac f = fdiv(M[i][c], M[r][c]);
      for (int j = 0; j < n; j++) M[i][j] = fsub(M[i][j], fmul(f, M[r][j]));
    }
    r++;
  }
  if (detOut) *detOut = d;
  return r;
}

Frac det(Frac A[MAXN][MAXN]) {
  Frac M[MAXN][MAXN], d;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) M[i][j] = A[i][j];
  rowReduce(M, &d);
  return d;
}

int rankShift(Frac A[MAXN][MAXN], Frac lam) {  /* rank(A − λI)；λ = 0 時就是 rank(A) */
  Frac M[MAXN][MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) M[i][j] = (i == j) ? fsub(A[i][j], lam) : A[i][j];
  return rowReduce(M, NULL);
}

/* ---------- λ 的多項式：c[k] 是 λ^k 的係數 ---------- */
typedef struct { int deg; Frac c[MAXN + 1]; } Poly;

Poly pzero(void) {
  Poly p; p.deg = 0;
  for (int k = 0; k <= MAXN; k++) p.c[k] = frac(0, 1);
  return p;
}
int peq(Poly a, Poly b) {
  if (a.deg != b.deg) return 0;
  for (int k = 0; k <= a.deg; k++)
    if (!feq(a.c[k], b.c[k])) return 0;
  return 1;
}

/* 特徵多項式 det(λI − A) = λⁿ − (tr A)λⁿ⁻¹ + … + (−1)ⁿ det A，係數全是相似不變量 */
Poly charPoly(Frac A[MAXN][MAXN]) {
  Poly p = pzero();
  p.deg = n;
  p.c[n] = frac(1, 1);
  p.c[n - 1] = fneg(trace(A));
  if (n == 3) {                                /* λ 的係數 = 三個 2×2 主子式的和 */
    Frac m = frac(0, 1);
    for (int i = 0; i < 3; i++)
      for (int j = i + 1; j < 3; j++)
        m = fadd(m, fsub(fmul(A[i][i], A[j][j]), fmul(A[i][j], A[j][i])));
    p.c[1] = m;
  }
  p.c[0] = (n % 2) ? fneg(det(A)) : det(A);
  return p;
}

Poly pderiv(Poly p) {                          /* p′(λ) */
  Poly q = pzero();
  q.deg = p.deg > 0 ? p.deg - 1 : 0;
  for (int k = 1; k <= p.deg; k++) q.c[k - 1] = fmul(p.c[k], frac(k, 1));
  return q;
}

int pIsZero(Poly p) { return p.deg == 0 && isZero(p.c[0]); }

Poly pmod(Poly a, Poly b) {                    /* a 除以 b 的餘式（b 不是零多項式） */
  while (!pIsZero(a) && a.deg >= b.deg) {
    Frac f = fdiv(a.c[a.deg], b.c[b.deg]);
    int s = a.deg - b.deg;
    for (int k = 0; k <= b.deg; k++) a.c[k + s] = fsub(a.c[k + s], fmul(f, b.c[k]));
    while (a.deg > 0 && isZero(a.c[a.deg])) a.deg--;
    if (a.deg == 0 && isZero(a.c[0])) break;
  }
  return a;
}

Poly pgcd(Poly a, Poly b) {                    /* 輾轉相除，最後化成首項係數 1 */
  while (!pIsZero(b)) { Poly r = pmod(a, b); a = b; b = r; }
  Frac lead = a.c[a.deg];
  for (int k = 0; k <= a.deg; k++) a.c[k] = fdiv(a.c[k], lead);
  return a;
}

/* gcd(p, p′) 的根就是 p 的重根。n ≤ 3 時重根只有一個值：
   二重根 r → gcd = λ − r；三重根 r → gcd = (λ − r)² = λ² − 2rλ + r² */
Frac repeatedRoot(Poly g) {
  if (g.deg == 1) return fneg(g.c[0]);
  return fdiv(g.c[1], frac(-2, 1));
}

/* ---------- 判斷 A、B（n ≤ 3）是否相似：不變量由粗到細，一個不同就不相似 ---------- */
int isSimilar(Frac A[MAXN][MAXN], Frac B[MAXN][MAXN]) {   /* 相似回傳 1 */
  Frac zero = frac(0, 1);
  if (!feq(trace(A), trace(B))) return 0;      /* trace 不同 */
  if (!feq(det(A), det(B))) return 0;          /* det 不同 */
  if (rankShift(A, zero) != rankShift(B, zero)) return 0;   /* rank 不同 */
  Poly p = charPoly(A), q = charPoly(B);
  if (!peq(p, q)) return 0;                    /* 特徵多項式不同 */
  Poly g = pgcd(p, pderiv(p));                 /* 重根 = gcd(p, p′) 的根 */
  if (g.deg == 0) return 1;                    /* 沒有重根：n 個相異特徵值，A、B 都相似於同一個 D */
  Frac r = repeatedRoot(g);                    /* 重根一定是有理數 */
  if (rankShift(A, r) != rankShift(B, r)) return 0;   /* 重根的幾何重數 n − rank(A − rI) 不同 */
  return 1;                                    /* n ≤ 3：特徵多項式 + 重根的幾何重數決定 Jordan 結構 */
}

/* ---------- 矩陣乘法、反矩陣、相似變換 ---------- */
void matMul(Frac X[MAXN][MAXN], Frac Y[MAXN][MAXN], Frac Z[MAXN][MAXN]) {
  Frac T[MAXN][MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      T[i][j] = frac(0, 1);
      for (int k = 0; k < n; k++) T[i][j] = fadd(T[i][j], fmul(X[i][k], Y[k][j]));
    }
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) Z[i][j] = T[i][j];
}

int inverse(Frac P[MAXN][MAXN], Frac inv[MAXN][MAXN]) {   /* [P | I] → [I | P⁻¹]，不可逆回傳 0 */
  Frac M[MAXN][2 * MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < 2 * n; j++) M[i][j] = (j < n) ? P[i][j] : frac(j - n == i, 1);
  for (int c = 0; c < n; c++) {
    int p = c;
    while (p < n && isZero(M[p][c])) p++;
    if (p == n) return 0;                      /* 這一行找不到 pivot：P 不可逆 */
    for (int j = 0; j < 2 * n; j++) { Frac t = M[c][j]; M[c][j] = M[p][j]; M[p][j] = t; }
    Frac piv = M[c][c];
    for (int j = 0; j < 2 * n; j++) M[c][j] = fdiv(M[c][j], piv);
    for (int i = 0; i < n; i++)
      if (i != c && !isZero(M[i][c])) {
        Frac f = M[i][c];
        for (int j = 0; j < 2 * n; j++) M[i][j] = fsub(M[i][j], fmul(f, M[c][j]));
      }
  }
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) inv[i][j] = M[i][n + j];
  return 1;
}

int similarTransform(Frac A[MAXN][MAXN], Frac S[MAXN][MAXN], Frac B[MAXN][MAXN]) {   /* B = S⁻¹AS */
  Frac Si[MAXN][MAXN], T[MAXN][MAXN];
  if (!inverse(S, Si)) return 0;               /* S 一定要可逆 */
  matMul(Si, A, T);                            /* T = S⁻¹A */
  matMul(T, S, B);                             /* B = (S⁻¹A)S */
  return 1;
}

int sameInvariants(Frac A[MAXN][MAXN], Frac B[MAXN][MAXN]) {   /* 驗證 trace、det、rank、特徵多項式都沒變 */
  Frac zero = frac(0, 1);
  int t = feq(trace(A), trace(B)) && feq(det(A), det(B));
  int r = rankShift(A, zero) == rankShift(B, zero);
  return t && r && peq(charPoly(A), charPoly(B));
}

/* ---------- 輸出與測試 ---------- */
void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}
void printMat(const char *name, Frac M[MAXN][MAXN]) {
  printf("  %s = [", name);
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) { printFrac(M[i][j]); if (j + 1 < n) printf(" "); }
    if (i + 1 < n) printf("; ");
  }
  printf("]\n");
}
void printPoly(Poly p) {
  printf("  p(x) =");
  for (int k = p.deg; k >= 0; k--) { printf(" "); printFrac(p.c[k]); printf("x^%d", k); }
  printf("\n");
}

int failures = 0;

void load(Frac M[MAXN][MAXN], long long a[MAXN][MAXN]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) M[i][j] = frac(a[i][j], 1);
}

void testPair(const char *name, int size, long long a[MAXN][MAXN], long long b[MAXN][MAXN], int expect) {
  Frac A[MAXN][MAXN], B[MAXN][MAXN];
  n = size;
  load(A, a); load(B, b);
  int got = isSimilar(A, B);
  printf("== %s: %s ==\n", name, got ? "similar" : "NOT similar");
  printPoly(charPoly(A)); printPoly(charPoly(B));
  if (got != expect) { printf("  [expected %d]\n", expect); failures++; }
}

void testTransform(const char *name, int size, long long a[MAXN][MAXN], long long s[MAXN][MAXN], long long expectB[MAXN][MAXN]) {
  Frac A[MAXN][MAXN], S[MAXN][MAXN], B[MAXN][MAXN];
  n = size;
  load(A, a); load(S, s);
  printf("== %s ==\n", name);
  if (!similarTransform(A, S, B)) { printf("  S singular\n"); if (expectB) failures++; return; }
  printMat("S^-1 A S", B);
  if (!isSimilar(A, B)) { printf("  [S^-1AS should be similar to A]\n"); failures++; }
  if (!sameInvariants(A, B)) { printf("  [invariant changed]\n"); failures++; }
  if (expectB)
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++)
        if (!feq(B[i][j], frac(expectB[i][j], 1))) { printf("  [entry (%d,%d) wrong]\n", i, j); failures++; }
}

int main(void) {
  /* 2×2 */
  long long jor[MAXN][MAXN] = { { 1, 1 }, { 0, 1 } }, id2[MAXN][MAXN] = { { 1, 0 }, { 0, 1 } };
  long long u[MAXN][MAXN] = { { 1, 2 }, { 0, 3 } }, l[MAXN][MAXN] = { { 1, 0 }, { 2, 3 } };
  long long d13[MAXN][MAXN] = { { 1, 0 }, { 0, 3 } };
  long long t1[MAXN][MAXN] = { { 2, 1 }, { 0, 2 } }, t2[MAXN][MAXN] = { { 3, 1 }, { -1, 1 } };   /* 都是二重根 2、缺陷 */
  long long r1[MAXN][MAXN] = { { 0, -1 }, { 1, 0 } }, r2[MAXN][MAXN] = { { 1, -2 }, { 1, -1 } };  /* 特徵值 ±i */
  long long e1[MAXN][MAXN] = { { 1, 2 }, { 3, 4 } }, e2[MAXN][MAXN] = { { 4, 3 }, { 2, 1 } };     /* trace 同、det 同 → 相似 */
  long long g1[MAXN][MAXN] = { { 2, 0 }, { 0, 3 } }, g2[MAXN][MAXN] = { { 1, 0 }, { 0, 4 } };     /* trace 同、det 不同 */
  /* 3×3 */
  long long diag123[MAXN][MAXN] = { { 1, 0, 0 }, { 0, 2, 0 }, { 0, 0, 3 } };
  long long rot6[MAXN][MAXN] = { { 6, 0, 0 }, { 0, 0, -1 }, { 0, 1, 0 } };   /* trace 6、det 6，特徵多項式不同 */
  long long j21[MAXN][MAXN] = { { 2, 1, 0 }, { 0, 2, 0 }, { 0, 0, 5 } };
  long long j21b[MAXN][MAXN] = { { 2, 0, 0 }, { 0, 5, 0 }, { 1, 0, 2 } };    /* 同一個 Jordan 結構、元素位置不同 */
  long long d225[MAXN][MAXN] = { { 2, 0, 0 }, { 0, 2, 0 }, { 0, 0, 5 } };
  long long n3[MAXN][MAXN] = { { 0, 1, 0 }, { 0, 0, 1 }, { 0, 0, 0 } }, n21[MAXN][MAXN] = { { 0, 1, 0 }, { 0, 0, 0 }, { 0, 0, 0 } };
  long long z3[MAXN][MAXN] = { { 0 } };
  long long n3b[MAXN][MAXN] = { { 0, 2, 3 }, { 0, 0, 4 }, { 0, 0, 0 } };     /* 嚴格上三角、超對角線非零 → J3 */
  long long n21b[MAXN][MAXN] = { { 0, 0, 3 }, { 0, 0, 0 }, { 0, 0, 0 } };    /* rank 1 冪零 → J2 ⊕ J1 */
  long long qa[MAXN][MAXN] = { { 2, 1, -1 }, { -1, 4, -1 }, { -2, 2, 1 } };  /* 特徵值 3, 3, 1，可對角化 */
  long long qb[MAXN][MAXN] = { { 1, 2, -1 }, { -2, 5, -1 }, { -2, 2, 1 } };  /* 特徵值 3, 3, 1，缺陷 */
  long long d331[MAXN][MAXN] = { { 3, 0, 0 }, { 0, 3, 0 }, { 0, 0, 1 } };
  long long j331[MAXN][MAXN] = { { 3, 1, 0 }, { 0, 3, 0 }, { 0, 0, 1 } };

  testPair("[1 1;0 1] vs I", 2, jor, id2, 0);
  testPair("[1 2;0 3] vs [1 0;2 3]", 2, u, l, 1);
  testPair("[1 2;0 3] vs diag(1,3)", 2, u, d13, 1);
  testPair("[2 1;0 2] vs [3 1;-1 1]", 2, t1, t2, 1);
  testPair("rotation vs [1 -2;1 -1]", 2, r1, r2, 1);
  testPair("[1 2;3 4] vs [4 3;2 1]", 2, e1, e2, 1);
  testPair("diag(2,3) vs diag(1,4)", 2, g1, g2, 0);
  testPair("diag(1,2,3) vs 6+rotation", 3, diag123, rot6, 0);
  testPair("J2(2)+5 vs permuted", 3, j21, j21b, 1);
  testPair("J2(2)+5 vs diag(2,2,5)", 3, j21, d225, 0);
  testPair("N3 vs N21", 3, n3, n21, 0);
  testPair("N21 vs 0", 3, n21, z3, 0);
  testPair("N3 vs strictly upper", 3, n3, n3b, 1);
  testPair("N21 vs rank-1 nilpotent", 3, n21, n21b, 1);
  testPair("qa vs diag(3,3,1)", 3, qa, d331, 1);
  testPair("qb vs J2(3)+1", 3, qb, j331, 1);
  testPair("qa vs qb", 3, qa, qb, 0);

  /* B = S⁻¹AS：頁面主例與動畫示範 */
  long long s1[MAXN][MAXN] = { { 1, 1 }, { 1, 2 } };
  long long a1[MAXN][MAXN] = { { 4, 1 }, { 2, 3 } };
  long long b1[MAXN][MAXN] = { { 5, 4 }, { 0, 2 } };
  testTransform("[4 1;2 3] by S=[1 1;1 2]", 2, a1, s1, b1);
  long long sUL[MAXN][MAXN] = { { 2, 1 }, { 1, 1 } };                         /* S = PQ⁻¹ 的例子 */
  long long ul[MAXN][MAXN] = { { 1, 0 }, { 2, 3 } };
  testTransform("[1 2;0 3] by S=[2 1;1 1]", 2, u, sUL, ul);
  long long a3[MAXN][MAXN] = { { 2, 1, 0 }, { 0, 2, 0 }, { 0, 0, 5 } };
  long long s3[MAXN][MAXN] = { { 1, 1, 0 }, { 0, 1, 1 }, { 1, 0, 1 } };
  testTransform("J2(2)+5 by 3x3 S", 3, a3, s3, NULL);
  long long sing[MAXN][MAXN] = { { 1, 2 }, { 2, 4 } };
  {
    Frac A[MAXN][MAXN], S[MAXN][MAXN], B[MAXN][MAXN];
    n = 2; load(A, a1); load(S, sing);
    if (similarTransform(A, S, B)) { printf("[singular S accepted]\n"); failures++; }
  }

  printf("%s (%d failures)\n", failures ? "FAILED" : "ALL OK", failures);
  return failures != 0;
}
