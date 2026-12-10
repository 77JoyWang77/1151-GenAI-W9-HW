/* Row Space, Column Space and Rank（列空間、行空間與秩）
   用分數精確計算：化成 RREF → rank、行空間基底、列空間基底、零空間基底，
   並驗證 rank + nullity = n、rank(A) = rank(A^T)、A v = 0。 */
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

Frac fsub(Frac x, Frac y) { return mk(x.n * y.d - y.n * x.d, x.d * y.d); }
Frac fmul(Frac x, Frac y) { return mk(x.n * y.n, x.d * y.d); }
Frac fdiv(Frac x, Frac y) { return mk(x.n * y.d, x.d * y.n); }
Frac fneg(Frac x) { return mk(-x.n, x.d); }
int isZero(Frac x) { return x.n == 0; }

void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}

#define MAXR 5
#define MAXC 5
Frac a[MAXR][MAXC];                            /* 工作矩陣：會被化成 RREF */
int m, n;                                      /* m 列、n 行 */

void swapRows(int r1, int r2) {
  for (int j = 0; j < n; j++) { Frac t = a[r1][j]; a[r1][j] = a[r2][j]; a[r2][j] = t; }
}

int rref(int pivotCol[]) {                     /* 回傳 rank；pivotCol[k] 是第 k 個 pivot 所在的行 */
  int r = 0;
  for (int c = 0; c < n && r < m; c++) {
    int p = r;
    while (p < m && isZero(a[p][c])) p++;      /* 往下找第一個非零的當 pivot */
    if (p == m) continue;                      /* 這一行沒有 pivot：x_c 是自由變數 */
    if (p != r) swapRows(r, p);                /* 列交換：把 pivot 換到第 r 列 */
    Frac piv = a[r][c];
    for (int j = 0; j < n; j++) a[r][j] = fdiv(a[r][j], piv);   /* pivot 變成 1 */
    for (int i = 0; i < m; i++)                /* 把同一行其他列消成 0 */
      if (i != r && !isZero(a[i][c])) {
        Frac f = a[i][c];
        for (int j = 0; j < n; j++) a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));
      }
    pivotCol[r++] = c;
  }
  return r;
}

/* 行空間 C(A) 的基底：回到「原矩陣」A 取 pivot 所在的行 */
void colBasis(Frac A[][MAXC], int rank, int pivotCol[]) {
  for (int k = 0; k < rank; k++) {
    int c = pivotCol[k];                       /* 原矩陣的第 c 行，不是 RREF 的第 c 行 */
    printf("  c%d = (", c + 1);
    for (int i = 0; i < m; i++) { printFrac(A[i][c]); printf(i + 1 < m ? ", " : ")\n"); }
  }
}

/* 列空間 C(A^T) 的基底：RREF 的非零列（前 rank 列） */
void rowBasis(int rank) {
  for (int i = 0; i < rank; i++) {             /* 列運算不改變列空間，RREF 的列可以直接用 */
    printf("  r%d = (", i + 1);
    for (int j = 0; j < n; j++) { printFrac(a[i][j]); printf(j + 1 < n ? ", " : ")\n"); }
  }
}

/* 零空間 N(A) 的基底：每個自由變數輪流設 1、其他自由變數設 0 */
int nullBasis(int rank, int pivotCol[], Frac basis[][MAXC]) {
  int isPivot[MAXC] = {0}, k = 0;
  for (int i = 0; i < rank; i++) isPivot[pivotCol[i]] = 1;
  for (int f = 0; f < n; f++) {
    if (isPivot[f]) continue;                  /* 只處理自由變數 */
    for (int j = 0; j < n; j++) basis[k][j] = mk(0, 1);
    basis[k][f] = mk(1, 1);                    /* 自由變數 x_f = 1，其他自由變數 = 0 */
    for (int i = 0; i < rank; i++)             /* 第 i 列：x_pivot + a[i][f] x_f = 0 */
      basis[k][pivotCol[i]] = fneg(a[i][f]);
    k++;
  }
  return k;                                    /* nullity = 自由變數個數 */
}

/* 把 A 複製到工作矩陣（transpose = 1 時放 A^T），回傳 rank */
int rankOf(Frac A[][MAXC], int rows, int cols, int transpose) {
  int pc[MAXC];
  m = transpose ? cols : rows;
  n = transpose ? rows : cols;
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) a[i][j] = transpose ? A[j][i] : A[i][j];
  return rref(pc);
}

int analyze(const char *name, int rows, int cols, const long long M[][MAXC]) {
  Frac A[MAXR][MAXC], basis[MAXC][MAXC];
  int pivotCol[MAXC], errors = 0;
  for (int i = 0; i < rows; i++)
    for (int j = 0; j < cols; j++) A[i][j] = mk(M[i][j], 1);

  printf("== %s (%d x %d) ==\n", name, rows, cols);
  m = rows; n = cols;
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) a[i][j] = A[i][j];
  int rank = rref(pivotCol);
  printf("rank = %d\nC(A) basis:\n", rank);
  colBasis(A, rank, pivotCol);
  printf("C(A^T) basis:\n");
  rowBasis(rank);
  int nullity = nullBasis(rank, pivotCol, basis);
  printf("N(A) basis (nullity = %d):\n", nullity);
  for (int k = 0; k < nullity; k++) {
    printf("  v%d = (", k + 1);
    for (int j = 0; j < n; j++) { printFrac(basis[k][j]); printf(j + 1 < n ? ", " : ")\n"); }
    for (int i = 0; i < rows; i++) {           /* 驗算 A v = 0（用原矩陣） */
      Frac s = mk(0, 1);
      for (int j = 0; j < cols; j++) s = fsub(s, fmul(A[i][j], basis[k][j]));
      if (!isZero(s)) { printf("  ERROR: A v%d != 0\n", k + 1); errors++; }
    }
  }
  if (rank + nullity != cols) { printf("  ERROR: rank + nullity != n\n"); errors++; }
  int rankT = rankOf(A, rows, cols, 1);
  if (rankT != rank) { printf("  ERROR: rank(A^T) = %d\n", rankT); errors++; }
  printf("dim C(A) = %d, dim N(A) = %d, dim C(A^T) = %d, dim N(A^T) = %d\n",
         rank, nullity, rankT, rows - rankT);
  printf("rank + nullity = %d + %d = %d = n\n\n", rank, nullity, rank + nullity);
  return errors;
}

int main(void) {
  const long long A1[MAXR][MAXC] = {             /* 3x4，rank 2：有兩個自由變數 */
    {1, 2, 0, 1}, {2, 4, 1, 4}, {3, 6, 1, 5}
  };
  const long long A2[MAXR][MAXC] = {             /* 4x5（考古題的零空間題） */
    {1, 1, 3, 1, 6}, {2, -1, 0, 1, -1}, {-3, 2, 1, -2, 1}, {4, 1, 6, 1, 3}
  };
  const long long A3[MAXR][MAXC] = {             /* 第一行全 0：需要跳過、列交換 */
    {0, 2, 4, 2}, {0, 1, 2, 3}, {0, 3, 6, 1}
  };
  const long long A4[MAXR][MAXC] = {             /* 3x3 可逆：nullity = 0 */
    {2, 1, 1}, {1, 3, 2}, {1, 0, 0}
  };
  int errors = 0;
  errors += analyze("A1", 3, 4, A1);
  errors += analyze("A2", 4, 5, A2);
  errors += analyze("A3", 3, 4, A3);
  errors += analyze("A4", 3, 3, A4);
  printf(errors ? "FAILED\n" : "all checks passed\n");
  return errors ? 1 : 0;
}
