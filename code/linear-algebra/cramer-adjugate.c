/* Cramer's Rule and Adjugate（Cramer 法則與伴隨矩陣）
 * - cofactor()：餘因子 C_ij = (−1)^(i+j) M_ij
 * - adjugate()：伴隨矩陣 adj(A) = Cᵀ
 * - inverseByAdj()：A⁻¹ = adj(A) / det A
 * - cramer()：x_i = det(A_i) / det A
 * - 驗證 adj 的性質：det(adj A)、adj(adj A)、adj(AB)、rank(adj A)
 * - 運算量：Cramer（兩種算 det 的方式）vs 高斯消去
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined cramer-adjugate.c
 */
#include <stdio.h>
#include <stdlib.h>

#define MAXN 5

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
int feq(Frac x, Frac y) { return x.n == y.n && x.d == y.d; }

void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}

void load(int size, const int *v, Frac A[MAXN][MAXN]) {
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) A[i][j] = frac(v[i * size + j], 1);
}

void printMat(const char *name, Frac A[MAXN][MAXN], int size) {
  printf("%s =\n", name);
  for (int i = 0; i < size; i++) {
    printf("  [");
    for (int j = 0; j < size; j++) { printf(" "); printFrac(A[i][j]); }
    printf(" ]\n");
  }
}

int matEq(Frac A[MAXN][MAXN], Frac B[MAXN][MAXN], int size) {
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++)
      if (!feq(A[i][j], B[i][j])) return 0;
  return 1;
}

void matMul(Frac A[MAXN][MAXN], Frac B[MAXN][MAXN], int size, Frac P[MAXN][MAXN]) {
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) {
      Frac s = frac(0, 1);
      for (int k = 0; k < size; k++) s = fadd(s, fmul(A[i][k], B[k][j]));
      P[i][j] = s;
    }
}

/* ---------- 行列式（沿第 1 列餘因子展開） ---------- */
void minorOf(Frac A[MAXN][MAXN], int size, int r, int c, Frac M[MAXN][MAXN]) {
  for (int i = 0, mi = 0; i < size; i++) {     /* 刪掉第 r 列、第 c 行 */
    if (i == r) continue;
    for (int j = 0, mj = 0; j < size; j++) {
      if (j == c) continue;
      M[mi][mj++] = A[i][j];
    }
    mi++;
  }
}

Frac det(Frac A[MAXN][MAXN], int size) {
  if (size == 1) return A[0][0];
  Frac d = frac(0, 1);
  for (int c = 0; c < size; c++) {
    Frac M[MAXN][MAXN];
    minorOf(A, size, 0, c, M);
    Frac term = fmul(A[0][c], det(M, size - 1));
    d = (c % 2 == 0) ? fadd(d, term) : fsub(d, term);
  }
  return d;
}

/* ---------- 伴隨矩陣與反矩陣 ---------- */
Frac cofactor(Frac A[MAXN][MAXN], int size, int i, int j) {
  if (size == 1) return frac(1, 1);              /* 1×1 的慣例：adj([a]) = [1] */
  Frac M[MAXN][MAXN];
  minorOf(A, size, i, j, M);                     /* 劃掉第 i 列、第 j 行 */
  Frac m = det(M, size - 1);                     /* 子行列式 M_ij */
  return (i + j) % 2 ? fmul(frac(-1, 1), m) : m; /* C_ij = (−1)^(i+j) M_ij */
}

void adjugate(Frac A[MAXN][MAXN], int size, Frac adj[MAXN][MAXN]) {
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++)
      adj[j][i] = cofactor(A, size, i, j);       /* 轉置：C_ij 放到 (j, i) */
}

int inverseByAdj(Frac A[MAXN][MAXN], int size, Frac inv[MAXN][MAXN]) {
  Frac adj[MAXN][MAXN];
  adjugate(A, size, adj);
  Frac d = frac(0, 1);
  for (int j = 0; j < size; j++)                 /* det A = 第 1 列 × 自己的餘因子 */
    d = fadd(d, fmul(A[0][j], adj[j][0]));
  if (isZero(d)) return 0;                       /* det A = 0：沒有反矩陣 */
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++)
      inv[i][j] = fdiv(adj[i][j], d);            /* A⁻¹ = adj(A) / det A */
  return 1;
}

/* ---------- Cramer 法則 ---------- */
int cramer(Frac A[MAXN][MAXN], Frac b[MAXN], int size, Frac x[MAXN]) {
  Frac d = det(A, size);
  if (isZero(d)) return 0;                       /* det A = 0：Cramer 不適用 */
  for (int i = 0; i < size; i++) {
    Frac Ai[MAXN][MAXN];
    for (int r = 0; r < size; r++)
      for (int c = 0; c < size; c++)
        Ai[r][c] = (c == i) ? b[r] : A[r][c];    /* 把第 i 行換成 b */
    x[i] = fdiv(det(Ai, size), d);               /* x_i = det(A_i) / det A */
  }
  return 1;
}

/* ---------- 秩（驗證 rank(adj A) 用） ---------- */
int rankOf(Frac A[MAXN][MAXN], int size) {
  Frac U[MAXN][MAXN];
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) U[i][j] = A[i][j];
  int r = 0;
  for (int c = 0; c < size && r < size; c++) {
    int p = r;
    while (p < size && isZero(U[p][c])) p++;
    if (p == size) continue;
    for (int j = 0; j < size; j++) { Frac t = U[p][j]; U[p][j] = U[r][j]; U[r][j] = t; }
    for (int i = r + 1; i < size; i++) {
      Frac f = fdiv(U[i][c], U[r][c]);
      for (int j = c; j < size; j++) U[i][j] = fsub(U[i][j], fmul(f, U[r][j]));
    }
    r++;
  }
  return r;
}

/* ---------- 運算量（乘除法次數） ---------- */
long long detCofactorOps(long long n) {          /* 餘因子展開：T(n) = n(T(n−1) + 1)，T(1) = 0 */
  return n == 1 ? 0 : n * (detCofactorOps(n - 1) + 1);
}
long long detElimOps(long long n) {              /* 化上三角 (n³ − n)/3，再乘對角線 n − 1 次 */
  long long cnt = 0;
  for (long long k = 1; k < n; k++) cnt += (n - k) * (n - k + 1);   /* 第 k 行：n−k 列各 1 除 + n−k 乘 */
  return cnt + (n - 1);
}
long long cramerOps(long long n, int byElim) {   /* n + 1 個行列式，再做 n 次除法 */
  return (n + 1) * (byElim ? detElimOps(n) : detCofactorOps(n)) + n;
}
long long gaussOps(long long n) {                /* 增廣矩陣消去＋回代：n³/3 + n² − n/3 */
  long long cnt = 0;
  for (long long k = 1; k < n; k++) cnt += (n - k) * (n - k + 2);   /* n−k 列各 1 除 + (n−k+1) 乘（含 b） */
  for (long long i = 1; i <= n; i++) cnt += i;                      /* 回代：第 i 個未知數 i 次乘除 */
  return cnt;
}

/* ===================================================================== */
static int fails = 0;
#define CHECK(cond, msg) do { if (!(cond)) { printf("FAIL: %s\n", msg); fails++; } } while (0)

Frac fpow(Frac x, int k) { Frac r = frac(1, 1); while (k-- > 0) r = fmul(r, x); return r; }

void scaleMat(Frac A[MAXN][MAXN], int size, Frac c, Frac B[MAXN][MAXN]) {
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) B[i][j] = fmul(c, A[i][j]);
}

/* 對一個矩陣檢查所有性質 */
void checkProps(Frac A[MAXN][MAXN], Frac B[MAXN][MAXN], int size) {
  Frac adj[MAXN][MAXN], P[MAXN][MAXN], adj2[MAXN][MAXN], T[MAXN][MAXN];
  Frac d = det(A, size);
  adjugate(A, size, adj);
  /* A·adj(A) = adj(A)·A = det(A) I */
  matMul(A, adj, size, P);
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) CHECK(feq(P[i][j], i == j ? d : frac(0, 1)), "A adj A = det I");
  matMul(adj, A, size, P);
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) CHECK(feq(P[i][j], i == j ? d : frac(0, 1)), "adj A A = det I");
  /* det(adj A) = (det A)^(n−1) */
  CHECK(feq(det(adj, size), fpow(d, size - 1)), "det adj");
  /* adj(adj A) = (det A)^(n−2) A（n ≥ 2） */
  if (size >= 2) {
    adjugate(adj, size, adj2);
    scaleMat(A, size, fpow(d, size - 2), T);
    CHECK(matEq(adj2, T, size), "adj adj");
  }
  /* adj(cA) = c^(n−1) adj(A)，c = 3 */
  scaleMat(A, size, frac(3, 1), T);
  adjugate(T, size, adj2);
  scaleMat(adj, size, fpow(frac(3, 1), size - 1), T);
  CHECK(matEq(adj2, T, size), "adj cA");
  /* adj(Aᵀ) = adj(A)ᵀ */
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) T[i][j] = A[j][i];
  adjugate(T, size, adj2);
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) CHECK(feq(adj2[i][j], adj[j][i]), "adj transpose");
  /* adj(AB) = adj(B) adj(A)（含奇異） */
  Frac AB[MAXN][MAXN], adjB[MAXN][MAXN], R[MAXN][MAXN];
  matMul(A, B, size, AB);
  adjugate(AB, size, adj2);
  adjugate(B, size, adjB);
  matMul(adjB, adj, size, R);
  CHECK(matEq(adj2, R, size), "adj AB");
  /* rank(adj A)：n、1、0 */
  int r = rankOf(A, size), ra = rankOf(adj, size);
  int expect = (r == size) ? size : (r == size - 1) ? 1 : 0;
  if (size == 1) expect = 1;
  CHECK(ra == expect, "rank adj");
  /* 整數矩陣：A⁻¹ 是整數矩陣 ⇔ det = ±1 */
  Frac inv[MAXN][MAXN];
  if (inverseByAdj(A, size, inv)) {
    int allInt = 1;
    for (int i = 0; i < size; i++)
      for (int j = 0; j < size; j++) if (inv[i][j].d != 1) allInt = 0;
    CHECK(allInt == (d.d == 1 && (d.n == 1 || d.n == -1)), "integer inverse");
    matMul(A, inv, size, P);
    for (int i = 0; i < size; i++)
      for (int j = 0; j < size; j++) CHECK(feq(P[i][j], frac(i == j, 1)), "A inv = I");
  } else {
    CHECK(isZero(d), "inverse fails only when det = 0");
  }
  /* Cramer 和 A⁻¹b 一致 */
  Frac b[MAXN], x[MAXN];
  for (int i = 0; i < size; i++) b[i] = frac(i * 2 - 1, 1);
  if (cramer(A, b, size, x)) {
    for (int i = 0; i < size; i++) {
      Frac s = frac(0, 1);
      for (int k = 0; k < size; k++) s = fadd(s, fmul(A[i][k], x[k]));
      CHECK(feq(s, b[i]), "cramer Ax = b");
    }
  }
}

void randomMat(Frac A[MAXN][MAXN], int size, int targetRank) {
  /* 用 rank 個隨機列的整數組合產生指定秩的矩陣 */
  int base[MAXN][MAXN];
  for (int i = 0; i < targetRank; i++)
    for (int j = 0; j < size; j++) base[i][j] = rand() % 7 - 3;
  for (int i = 0; i < size; i++)
    for (int j = 0; j < size; j++) {
      if (i < targetRank) { A[i][j] = frac(base[i][j], 1); continue; }
      long long s = 0;
      for (int k = 0; k < targetRank; k++) s += (long long)((i + k) % 3 - 1) * base[k][j];
      A[i][j] = frac(s, 1);
    }
}

int main(void) {
  Frac A[MAXN][MAXN], adj[MAXN][MAXN], inv[MAXN][MAXN], P[MAXN][MAXN];

  /* ---- 頁面主例：A = [1 2 3; 1 0 1; 2 2 1] ---- */
  int a3[] = { 1, 2, 3, 1, 0, 1, 2, 2, 1 };
  load(3, a3, A);
  printf("det A = "); printFrac(det(A, 3)); printf("\n");
  printf("cofactors C:\n");
  for (int i = 0; i < 3; i++) {
    for (int j = 0; j < 3; j++) { printf(" "); printFrac(cofactor(A, 3, i, j)); }
    printf("\n");
  }
  adjugate(A, 3, adj);
  printMat("adj A", adj, 3);
  matMul(A, adj, 3, P);
  printMat("A adj A", P, 3);
  /* 非對角線：第 1 列 × 第 2 列的餘因子 */
  Frac off = frac(0, 1);
  for (int j = 0; j < 3; j++) off = fadd(off, fmul(A[0][j], cofactor(A, 3, 1, j)));
  printf("row1 . C(row2) = "); printFrac(off); printf("\n");
  inverseByAdj(A, 3, inv);
  printMat("A^-1", inv, 3);
  CHECK(feq(det(A, 3), frac(6, 1)), "main det");

  /* Cramer 主例：b = [5, 3, 2]，解 x = (1, −1, 2) */
  Frac b[MAXN], x[MAXN];
  b[0] = frac(5, 1); b[1] = frac(3, 1); b[2] = frac(2, 1);
  cramer(A, b, 3, x);
  printf("Cramer x =");
  for (int i = 0; i < 3; i++) { printf(" "); printFrac(x[i]); }
  printf("\n");
  for (int i = 0; i < 3; i++) {
    Frac Ai[MAXN][MAXN];
    for (int r = 0; r < 3; r++) for (int c = 0; c < 3; c++) Ai[r][c] = (c == i) ? b[r] : A[r][c];
    printf("  det(A_%d) = ", i + 1); printFrac(det(Ai, 3)); printf("\n");
  }
  CHECK(feq(x[0], frac(1, 1)) && feq(x[1], frac(-1, 1)) && feq(x[2], frac(2, 1)), "cramer main");

  /* 2×2 公式：A = [4 3; 1 2] */
  int a2[] = { 4, 3, 1, 2 };
  load(2, a2, A);
  adjugate(A, 2, adj);
  printMat("adj [4 3; 1 2]", adj, 2);

  /* 整數反矩陣例：A = [2 1 0; 3 2 1; 1 1 2]，det = 1 */
  int ai[] = { 2, 1, 0, 3, 2, 1, 1, 1, 2 };
  load(3, ai, A);
  printf("det = "); printFrac(det(A, 3)); printf("\n");
  inverseByAdj(A, 3, inv);
  printMat("integer inverse", inv, 3);

  /* rank 例子 */
  int r2[] = { 1, 2, 1, 2, 4, 3, 3, 6, 4 };   /* rank 2 */
  load(3, r2, A);
  adjugate(A, 3, adj);
  printf("rank A = %d, rank adj = %d\n", rankOf(A, 3), rankOf(adj, 3));
  printMat("adj (rank 2)", adj, 3);
  int r1[] = { 1, 2, 3, 2, 4, 6, 1, 2, 3 };   /* rank 1 */
  load(3, r1, A);
  adjugate(A, 3, adj);
  printf("rank A = %d, rank adj = %d\n", rankOf(A, 3), rankOf(adj, 3));

  /* 幾何例：a1 = (3, 1), a2 = (1, 2), b = (5, 5) → x = (1, 2) */
  int g[] = { 3, 1, 1, 2 };
  load(2, g, A);
  b[0] = frac(5, 1); b[1] = frac(5, 1);
  cramer(A, b, 2, x);
  printf("geometry x = "); printFrac(x[0]); printf(", "); printFrac(x[1]); printf("\n");

  /* ---- 練習題驗算 ---- */
  /* Q1：A = [4 3; 1 2] → A⁻¹ = adj/5、adj(adj A) = A */
  load(2, a2, A);
  adjugate(A, 2, adj);
  Frac adj2[MAXN][MAXN];
  adjugate(adj, 2, adj2);
  CHECK(matEq(adj2, A, 2), "Q1 adj adj = A for 2x2");
  inverseByAdj(A, 2, inv);
  printMat("Q1 inverse", inv, 2);

  /* Q2：A = [2 1 3; 0 1 4; 1 2 1]，(A⁻¹)_23 = C_32 / det */
  int q2[] = { 2, 1, 3, 0, 1, 4, 1, 2, 1 };
  load(3, q2, A);
  printf("Q2 det = "); printFrac(det(A, 3));
  printf(", C32 = "); printFrac(cofactor(A, 3, 2, 1));
  printf(", C23 = "); printFrac(cofactor(A, 3, 1, 2));
  inverseByAdj(A, 3, inv);
  printf(", (A^-1)_23 = "); printFrac(inv[1][2]); printf("\n");

  /* Q4：A = [1 0 2; 2 1 0; 0 3 1] */
  int q4[] = { 1, 0, 2, 2, 1, 0, 0, 3, 1 };
  load(3, q4, A);
  printf("Q4 det = "); printFrac(det(A, 3)); printf("\n");
  adjugate(A, 3, adj);
  printMat("Q4 adj", adj, 3);
  inverseByAdj(A, 3, inv);
  printMat("Q4 inv", inv, 3);

  /* Q5：x + y + z = 6, 2x + k y + z = 7, x + 2y + 3z = 14；k = 1..4 時用 Cramer 求 y */
  for (int k = -2; k <= 4; k++) {
    int q5[] = { 1, 1, 1, 2, k, 1, 1, 2, 3 };
    load(3, q5, A);
    b[0] = frac(6, 1); b[1] = frac(7, 1); b[2] = frac(14, 1);
    printf("Q5 k=%d det=", k); printFrac(det(A, 3));
    if (cramer(A, b, 3, x)) {
      printf(" x="); printFrac(x[0]); printf(" y="); printFrac(x[1]); printf(" z="); printFrac(x[2]);
    }
    printf("\n");
  }
  /* Q5 一般式：det A = 2k − 3? det(A_2) 用 k 表示（k 不出現在 A_2） */
  {
    int q5[] = { 1, 1, 1, 2, 0, 1, 1, 2, 3 };
    load(3, q5, A);
    Frac A2[MAXN][MAXN];
    for (int r = 0; r < 3; r++) for (int c = 0; c < 3; c++) A2[r][c] = A[r][c];
    A2[0][1] = frac(6, 1); A2[1][1] = frac(7, 1); A2[2][1] = frac(14, 1);
    printf("Q5 det(A2) = "); printFrac(det(A2, 3)); printf("\n");
  }
  /* Q5(c)：k 讓 det = 0 時，方程組有沒有解 → rank 比較 */
  {
    /* det = 2k − 3 → k = 3/2：乘 2 變整數列 [2 2 2 | 12]、[4 3 2 | 14]、[2 4 6 | 28] */
    Frac M[MAXN][MAXN], Aug[MAXN][MAXN];
    int m[] = { 2, 2, 2, 4, 3, 2, 2, 4, 6 };
    load(3, m, M);
    int aug[] = { 2, 2, 2, 12, 4, 3, 2, 14, 2, 4, 6, 28, 0, 0, 0, 0 };
    load(4, aug, Aug);
    printf("Q5 k=3/2 det = "); printFrac(det(M, 3));
    printf(", rank A = %d, rank [A|b] = %d\n", rankOf(M, 3), rankOf(Aug, 4));
  }

  /* Q6：4×4，det A = 3 */
  printf("Q6 det(adj A) = 3^3 = 27, adj(adj A) = 3^2 A = 9A, det(2 adj A) = 2^4 * 27 = %d, det(adj(A^-1)) = 1/27\n", 16 * 27);
  {
    int q6[] = { 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 3 };
    load(4, q6, A);
    adjugate(A, 4, adj);
    printf("  check det(adj) = "); printFrac(det(adj, 4));
    scaleMat(adj, 4, frac(2, 1), P);
    printf(", det(2 adj) = "); printFrac(det(P, 4));
    Frac ai4[MAXN][MAXN], adjInv[MAXN][MAXN];
    inverseByAdj(A, 4, ai4);
    adjugate(ai4, 4, adjInv);
    printf(", det(adj A^-1) = "); printFrac(det(adjInv, 4));
    Frac a2m[MAXN][MAXN];
    adjugate(adj, 4, a2m);
    scaleMat(A, 4, frac(9, 1), P);
    printf(", adj adj = 9A ? %d\n", matEq(a2m, P, 4));
  }

  /* Q8：rank(adj) 例子：4×4 rank 3、rank 2 */
  {
    int q8a[] = { 1, 2, 0, 1, 0, 1, 1, 0, 1, 3, 1, 1, 2, 1, 0, 3 };   /* R3 = R1 + R2 → rank 3 */
    load(4, q8a, A);
    adjugate(A, 4, adj);
    printf("Q8a rank A = %d, rank adj = %d\n", rankOf(A, 4), rankOf(adj, 4));
    printMat("Q8a adj", adj, 4);
  }

  /* Q3：x + y + z = 1, 2, 3 → det A 與每個 det(A_i) 都是 0，但方程組無解 */
  {
    int q3[] = { 1, 1, 1, 1, 1, 1, 1, 1, 1 };
    load(3, q3, A);
    b[0] = frac(1, 1); b[1] = frac(2, 1); b[2] = frac(3, 1);
    printf("Q3 det = "); printFrac(det(A, 3));
    for (int i = 0; i < 3; i++) {
      Frac Ai[MAXN][MAXN];
      for (int r = 0; r < 3; r++) for (int c = 0; c < 3; c++) Ai[r][c] = (c == i) ? b[r] : A[r][c];
      printf(", det A%d = ", i + 1); printFrac(det(Ai, 3));
    }
    Frac Aug[MAXN][MAXN];
    int aug[] = { 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 3, 0, 0, 0, 0 };
    load(4, aug, Aug);
    printf(", rank A = %d, rank [A|b] = %d\n", rankOf(A, 3), rankOf(Aug, 4));
  }

  /* ---- 隨機測試：所有性質 ---- */
  srand(12345);
  int tests = 0;
  for (int size = 1; size <= 4; size++)
    for (int rk = 0; rk <= size; rk++)
      for (int t = 0; t < 40; t++) {
        Frac B[MAXN][MAXN];
        randomMat(A, size, rk);
        randomMat(B, size, (t % (size + 1)));
        checkProps(A, B, size);
        tests++;
      }
  printf("random tests: %d\n", tests);

  /* ---- 運算量 ---- */
  long long ns[] = { 2, 3, 4, 5, 10, 20, 100 };
  for (int k = 0; k < 7; k++) {
    long long n = ns[k];
    printf("n=%lld  gauss=%lld  det(elim)=%lld  cramer(elim)=%lld", n, gaussOps(n), detElimOps(n), cramerOps(n, 1));
    if (n <= 15) printf("  det(cof)=%lld  cramer(cof)=%lld", detCofactorOps(n), cramerOps(n, 0));
    printf("\n");
    /* 公式驗證：detElim = (n³ − n)/3 + n − 1；gauss = n³/3 + n² − n/3 */
    CHECK(detElimOps(n) == (n * n * n - n) / 3 + n - 1, "detElim formula");
    CHECK(3 * gaussOps(n) == n * n * n + 3 * n * n - n, "gauss formula");
  }

  printf(fails ? "SOME CHECKS FAILED (%d)\n" : "all checks passed\n", fails);
  return fails != 0;
}
