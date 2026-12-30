/* Sparse Matrices and Polynomials（稀疏矩陣與多項式）
   - 多項式：只存非零項的 padd()、pmult()，以及 Horner 求值
   - 稀疏矩陣：三元組表示、簡單轉置、快速轉置、矩陣乘法、空間比較、CSR
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined sparse-matrix.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAX_POLY 100             /* 一個多項式最多幾個非零項 */
#define MAX_TERMS 101            /* 三元組陣列大小：第 0 列放資訊，最多 100 個非零元素 */
#define MAX_DIM 20               /* 列數、行數的上限 */

/* ===================== 多項式 ===================== */

typedef struct {
  int coef;                      /* 係數（不為 0） */
  int expon;                     /* 次方；陣列中由大到小排 */
} Term;

/* d = a + b，回傳 d 的項數；a 有 na 項、b 有 nb 項 */
int padd(const Term a[], int na, const Term b[], int nb, Term d[]) {
  int i = 0, j = 0, k = 0;
  while (i < na && j < nb) {
    if (a[i].expon > b[j].expon) {           /* a 的次方大：搬 a[i] */
      d[k++] = a[i++];
    } else if (a[i].expon < b[j].expon) {    /* b 的次方大：搬 b[j] */
      d[k++] = b[j++];
    } else {                                 /* 次方相同：係數相加 */
      int sum = a[i].coef + b[j].coef;
      if (sum != 0) {                        /* 相消成 0 就不存 */
        d[k].coef = sum;
        d[k].expon = a[i].expon;
        k++;
      }
      i++;
      j++;
    }
  }
  while (i < na) d[k++] = a[i++];            /* 其中一邊用完，另一邊直接接上 */
  while (j < nb) d[k++] = b[j++];
  return k;
}

/* d = a × b：a 的每一項乘上整個 b，再用 padd 加進結果；回傳 d 的項數 */
int pmult(const Term a[], int na, const Term b[], int nb, Term d[]) {
  Term temp[MAX_POLY], sum[MAX_POLY];
  int nd = 0;
  for (int i = 0; i < na; i++) {
    for (int j = 0; j < nb; j++) {           /* temp = a[i] × b，次方仍由大到小 */
      temp[j].coef = a[i].coef * b[j].coef;
      temp[j].expon = a[i].expon + b[j].expon;
    }
    nd = padd(d, nd, temp, nb, sum);         /* sum = d + temp */
    memcpy(d, sum, nd * sizeof(Term));
  }
  return nd;
}

/* Horner 法：a[0..k-1] 是係數（a[i] 是 x^i 的係數），回傳 A(x) mod p */
long hornerMod(const long a[], int k, long x, long p) {
  long v = 0;
  for (int i = k - 1; i >= 0; i--)
    v = (v * x + a[i]) % p;                  /* 每一步：乘 x 再加下一個係數 */
  return v;
}

/* 在 x = 0, 1, ..., p-1 各求一次值：p 個點、每點 Θ(k)，共 Θ(kp) */
void evalAll(const long a[], int k, long p, long b[]) {
  for (long j = 0; j < p; j++)
    b[j] = hornerMod(a, k, j, p);
}

/* ===================== 稀疏矩陣：三元組 ===================== */

typedef struct {
  int row, col, value;
} Triple;
/* a[0].row = 列數、a[0].col = 行數、a[0].value = 非零個數；
   a[1..t] 依 (row, col) 由小到大排（row-major） */

/* 簡單轉置：對每一行 c 掃一遍所有非零元素，O(cols · terms) */
void transpose(const Triple a[], Triple b[]) {
  int n = a[0].value;
  b[0].row = a[0].col;                       /* 列數、行數對調 */
  b[0].col = a[0].row;
  b[0].value = n;
  if (n > 0) {
    int k = 1;                               /* b 的下一個空位 */
    for (int c = 0; c < a[0].col; c++)       /* 依 a 的行號 c 由小到大 */
      for (int i = 1; i <= n; i++)
        if (a[i].col == c) {                 /* 找到第 c 行的元素 */
          b[k].row = c;
          b[k].col = a[i].row;
          b[k].value = a[i].value;
          k++;
        }
  }
}

/* 快速轉置：先數每一行有幾個，再算每一行在 b 的起點，O(cols + terms) */
void fastTranspose(const Triple a[], Triple b[]) {
  int rowTerms[MAX_DIM], startingPos[MAX_DIM];
  int numCols = a[0].col, n = a[0].value;
  b[0].row = numCols;
  b[0].col = a[0].row;
  b[0].value = n;
  if (n > 0) {
    for (int c = 0; c < numCols; c++) rowTerms[c] = 0;
    for (int i = 1; i <= n; i++) rowTerms[a[i].col]++;   /* a 第 c 行有幾個 = b 第 c 列有幾個 */
    startingPos[0] = 1;                                  /* b[0] 是資訊列，從 1 開始放 */
    for (int c = 1; c < numCols; c++)
      startingPos[c] = startingPos[c - 1] + rowTerms[c - 1];
    for (int i = 1; i <= n; i++) {
      int j = startingPos[a[i].col]++;                   /* 放進該列目前的空位，空位往後移 */
      b[j].row = a[i].col;
      b[j].col = a[i].row;
      b[j].value = a[i].value;
    }
  }
}

/* rs[r] = 第 r 列第一個元素的位置，rs[rows] = terms + 1；O(rows + terms) */
void rowStart(const Triple a[], int rs[]) {
  int rows = a[0].row, n = a[0].value, i = 1;
  for (int r = 0; r <= rows; r++) {
    while (i <= n && a[i].row < r) i++;
    rs[r] = i;
  }
}

/* d = a × b。先把 b 轉置：b 的第 c 行變成 bt 的第 c 列，
   a 的第 r 列和 bt 的第 c 列都依行號排好，用兩個指標對齊行號做內積 */
int mmult(const Triple a[], const Triple b[], Triple d[]) {
  Triple bt[MAX_TERMS];
  int ra[MAX_DIM + 1], rb[MAX_DIM + 1];
  if (a[0].col != b[0].row) return -1;       /* 維度不合，不能相乘 */
  fastTranspose(b, bt);
  rowStart(a, ra);
  rowStart(bt, rb);
  int k = 0;                                 /* d 目前有幾個非零 */
  for (int r = 0; r < a[0].row; r++)
    for (int c = 0; c < b[0].col; c++) {
      int i = ra[r], j = rb[c], sum = 0;
      while (i < ra[r + 1] && j < rb[c + 1]) {
        if (a[i].col < bt[j].col) i++;
        else if (a[i].col > bt[j].col) j++;
        else sum += a[i++].value * bt[j++].value;   /* 行號相同才相乘 */
      }
      if (sum != 0) {
        if (++k >= MAX_TERMS) return -1;     /* 結果太多，放不下 */
        d[k].row = r;
        d[k].col = c;
        d[k].value = sum;
      }
    }
  d[0].row = a[0].row;
  d[0].col = b[0].col;
  d[0].value = k;
  return k;
}

/* 三元組比二維陣列省嗎？idx：列號、行號各佔幾 bytes；val：值佔幾 bytes */
int tripleSaves(long m, long n, long t, long idx, long val) {
  long dense = m * n * val;
  long triple = (t + 1) * (2 * idx + val);   /* t 個元素再加第 0 列的資訊列 */
  return triple < dense;
}

/* 三元組（row-major）轉成 CSR：第 r 列的元素在 rowPtr[r] .. rowPtr[r+1]-1 */
void toCSR(const Triple a[], int rowPtr[], int colIdx[], int val[]) {
  int rows = a[0].row, n = a[0].value;
  for (int r = 0; r <= rows; r++) rowPtr[r] = 0;
  for (int i = 1; i <= n; i++) rowPtr[a[i].row + 1]++;       /* 先數每列幾個 */
  for (int r = 0; r < rows; r++) rowPtr[r + 1] += rowPtr[r];  /* 前綴和 */
  for (int i = 1; i <= n; i++) {
    colIdx[i - 1] = a[i].col;
    val[i - 1] = a[i].value;
  }
}

/* ===================== 測試 ===================== */

static int failures = 0;
#define CHECK(c) do { if (!(c)) { printf("FAIL line %d: %s\n", __LINE__, #c); failures++; } } while (0)

/* 二維陣列 → 三元組（測試用） */
static void fromDense(int m, int n, int mat[MAX_DIM][MAX_DIM], Triple a[]) {
  int k = 0;
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++)
      if (mat[i][j] != 0) {
        k++;
        a[k].row = i; a[k].col = j; a[k].value = mat[i][j];
      }
  a[0].row = m; a[0].col = n; a[0].value = k;
}

static int sameTriples(const Triple a[], const Triple b[]) {
  for (int i = 0; i <= a[0].value; i++)
    if (a[i].row != b[i].row || a[i].col != b[i].col || a[i].value != b[i].value) return 0;
  return 1;
}

static void printTriples(const char *name, const Triple a[]) {
  printf("%s:", name);
  for (int i = 0; i <= a[0].value; i++) printf(" (%d,%d,%d)", a[i].row, a[i].col, a[i].value);
  printf("\n");
}

static void printPoly(const char *name, const Term a[], int n) {
  printf("%s:", name);
  for (int i = 0; i < n; i++) printf(" %+dx^%d", a[i].coef, a[i].expon);
  printf("\n");
}

/* 稀疏多項式 → 係數陣列（測試用） */
static void toDense(const Term a[], int n, long c[], int len) {
  for (int i = 0; i < len; i++) c[i] = 0;
  for (int i = 0; i < n; i++) c[a[i].expon] += a[i].coef;
}

static int randPoly(Term a[], int maxTerms, int maxExp) {
  int n = 0;
  for (int e = maxExp; e >= 0 && n < maxTerms; e--)
    if (rand() % 3 == 0) { a[n].coef = rand() % 19 - 9; if (a[n].coef == 0) a[n].coef = 1; a[n].expon = e; n++; }
  return n;
}

int main(void) {
  /* ---- 多項式加法：頁面上的例子 ---- */
  Term A[] = {{5, 7}, {3, 4}, {-2, 1}, {6, 0}};
  Term B[] = {{4, 9}, {1, 7}, {-3, 4}, {7, 1}};
  Term D[MAX_POLY];
  int nd = padd(A, 4, B, 4, D);
  printPoly("A + B", D, nd);
  CHECK(nd == 4 && D[0].expon == 9 && D[1].coef == 6 && D[2].coef == 5 && D[3].coef == 6);

  /* ---- 多項式乘法：頁面上的例子 ---- */
  Term P[] = {{2, 3}, {1, 1}}, Q[] = {{3, 2}, {-1, 0}};
  nd = pmult(P, 2, Q, 2, D);
  printPoly("(2x^3 + x)(3x^2 - 1)", D, nd);

  /* ---- 隨機測試：padd、pmult 和係數陣列做法比對 ---- */
  srand(12345);
  for (int it = 0; it < 2000; it++) {
    Term a[MAX_POLY], b[MAX_POLY], d[MAX_POLY];
    int na = randPoly(a, 8, 20), nb = randPoly(b, 8, 20);
    long ca[64], cb[64], cd[64], want[64];
    toDense(a, na, ca, 64); toDense(b, nb, cb, 64);
    int n1 = padd(a, na, b, nb, d);
    toDense(d, n1, cd, 64);
    for (int e = 0; e < 64; e++) CHECK(cd[e] == ca[e] + cb[e]);
    for (int x = 0; x + 1 < n1; x++) CHECK(d[x].expon > d[x + 1].expon && d[x].coef != 0);
    int n2 = pmult(a, na, b, nb, d);
    for (int e = 0; e < 64; e++) want[e] = 0;
    for (int x = 0; x < 64; x++) for (int y = 0; x + y < 64; y++) want[x + y] += ca[x] * cb[y];
    toDense(d, n2, cd, 64);
    for (int e = 0; e < 64; e++) CHECK(cd[e] == want[e]);
    CHECK(n2 <= na * nb);
  }

  /* ---- Horner：A(x) = 2 + 0x + 3x^2 + x^3 在 x = 2、mod 7 ---- */
  long ca[] = {2, 0, 3, 1};
  CHECK(hornerMod(ca, 4, 2, 7) == (2 + 3 * 4 + 8) % 7);
  printf("horner(2 + 3x^2 + x^3, x=2) mod 7 = %ld\n", hornerMod(ca, 4, 2, 7));
  /* p = 5、k = 3：125 個係數向量對應到 125 個不同的點值向量（1-1） */
  {
    long seen[125][5]; int cnt = 0, maxEq = 0;
    for (int v = 0; v < 125; v++) {
      long a[3] = {v % 5, v / 5 % 5, v / 25};
      evalAll(a, 3, 5, seen[cnt++]);
    }
    for (int x = 0; x < 125; x++)
      for (int y = x + 1; y < 125; y++) {
        int eq = 0;
        for (int j = 0; j < 5; j++) eq += seen[x][j] == seen[y][j];
        CHECK(eq < 5);
        if (eq > maxEq) maxEq = eq;
      }
    printf("p=5,k=3: distinct vectors agree on at most %d points\n", maxEq);
  }

  /* ---- 稀疏矩陣：頁面上的 5 × 6 例子 ---- */
  int M[MAX_DIM][MAX_DIM] = {
    {0, 0, 7, 0, 0, -2},
    {4, 0, 0, 0, 0, 0},
    {0, 0, 0, 9, 0, 0},
    {0, 5, 0, 0, 0, 3},
    {0, 0, -6, 8, 0, 0},
  };
  Triple a[MAX_TERMS], b1[MAX_TERMS], b2[MAX_TERMS];
  fromDense(5, 6, M, a);
  printTriples("a", a);
  transpose(a, b1);
  fastTranspose(a, b2);
  printTriples("b", b2);
  CHECK(sameTriples(b1, b2));
  {
    int rp[MAX_DIM + 1], ci[MAX_TERMS], vv[MAX_TERMS];
    toCSR(a, rp, ci, vv);
    printf("CSR rowPtr:");
    for (int r = 0; r <= 5; r++) printf(" %d", rp[r]);
    printf("\n");
    CHECK(rp[5] == a[0].value);
  }

  /* ---- 隨機測試：兩種轉置、乘法都和二維陣列做法比對 ---- */
  for (int it = 0; it < 3000; it++) {
    int m = rand() % 7 + 1, n = rand() % 7 + 1, p = rand() % 7 + 1;
    int X[MAX_DIM][MAX_DIM] = {{0}}, Y[MAX_DIM][MAX_DIM] = {{0}}, XT[MAX_DIM][MAX_DIM] = {{0}}, Z[MAX_DIM][MAX_DIM] = {{0}};
    for (int i = 0; i < m; i++) for (int j = 0; j < n; j++) if (rand() % 3 == 0) X[i][j] = rand() % 9 - 4;
    for (int i = 0; i < n; i++) for (int j = 0; j < p; j++) if (rand() % 3 == 0) Y[i][j] = rand() % 9 - 4;
    for (int i = 0; i < m; i++) for (int j = 0; j < n; j++) XT[j][i] = X[i][j];
    for (int i = 0; i < m; i++) for (int j = 0; j < p; j++) for (int k = 0; k < n; k++) Z[i][j] += X[i][k] * Y[k][j];
    Triple x[MAX_TERMS], y[MAX_TERMS], xt[MAX_TERMS], t1[MAX_TERMS], t2[MAX_TERMS], z[MAX_TERMS], d[MAX_TERMS];
    fromDense(m, n, X, x); fromDense(n, p, Y, y); fromDense(n, m, XT, xt); fromDense(m, p, Z, z);
    transpose(x, t1); fastTranspose(x, t2);
    CHECK(sameTriples(t1, xt)); CHECK(sameTriples(t2, xt));
    CHECK(mmult(x, y, d) == z[0].value);
    CHECK(sameTriples(d, z));
  }
  {
    Triple x[MAX_TERMS], y[MAX_TERMS], d[MAX_TERMS];
    int X[MAX_DIM][MAX_DIM] = {{0}};
    fromDense(2, 3, X, x); fromDense(2, 3, X, y);
    CHECK(mmult(x, y, d) == -1);              /* 2×3 乘 2×3：維度不合 */
  }

  /* ---- 空間門檻 ---- */
  CHECK(tripleSaves(100, 100, 3332, 4, 4) == 1);   /* 3 × 3333 = 9999 < 10000 */
  CHECK(tripleSaves(100, 100, 3333, 4, 4) == 0);
  CHECK(tripleSaves(100, 100, 1999, 2, 8) == 1);   /* 12 × 2000 = 24000 < 80000 */

  printf(failures ? "%d FAILURES\n" : "all tests passed\n", failures);
  return failures != 0;
}
