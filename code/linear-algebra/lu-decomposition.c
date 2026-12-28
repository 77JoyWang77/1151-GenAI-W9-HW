/* LU Decomposition（LU 分解）完整程式：只用來編譯驗證，頁面上的片段與動畫右側程式碼都從這裡取出 */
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
int absLess(Frac x, Frac y) { return llabs(x.n) * y.d < llabs(y.n) * x.d; }   /* |x| < |y| */

#define MAXN 4
int n;                                         /* 矩陣大小 n×n */

/* ---------- A = LU（不換列）：消去時的乘數直接填進 L ---------- */
int luDecompose(Frac A[MAXN][MAXN], Frac L[MAXN][MAXN], Frac U[MAXN][MAXN]) {   /* 成功回傳 1 */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      U[i][j] = A[i][j];                       /* U 從 A 開始，一路消成上三角 */
      L[i][j] = frac(i == j, 1);               /* L 從 I 開始，對角線固定是 1 */
    }
  for (int k = 0; k < n - 1; k++) {
    if (isZero(U[k][k])) return 0;             /* pivot 是 0：不換列就做不下去 */
    for (int i = k + 1; i < n; i++) {
      Frac l = fdiv(U[i][k], U[k][k]);         /* 乘數 l_ik = U_ik / U_kk */
      L[i][k] = l;                             /* 乘數原封不動填進 L 的 (i, k) */
      U[i][k] = frac(0, 1);                    /* 這一格被消成 0 */
      for (int j = k + 1; j < n; j++)
        U[i][j] = fsub(U[i][j], fmul(l, U[k][j]));   /* R_i ← R_i − l_ik · R_k */
    }
  }
  return 1;                                    /* U[n-1][n-1] 可以是 0（A 奇異但 LU 仍存在） */
}

/* ---------- PA = LU：pivot 是 0（或不夠大）時換列，P 記錄列的順序 ---------- */
void swapRow(Frac M[MAXN][MAXN], int r1, int r2, int cols) {
  for (int j = 0; j < cols; j++) { Frac t = M[r1][j]; M[r1][j] = M[r2][j]; M[r2][j] = t; }
}

int pluDecompose(Frac A[MAXN][MAXN], int partial, int perm[MAXN], Frac L[MAXN][MAXN], Frac U[MAXN][MAXN]) {
  int swaps = 0;                               /* 回傳換列次數，det P = (−1)^swaps */
  for (int i = 0; i < n; i++) {
    perm[i] = i;                               /* P 的第 i 列是 I 的第 perm[i] 列 */
    for (int j = 0; j < n; j++) { U[i][j] = A[i][j]; L[i][j] = frac(0, 1); }
  }
  for (int k = 0; k < n; k++) {
    int p = k;
    if (partial) {                             /* partial pivoting：挑絕對值最大的 */
      for (int i = k + 1; i < n; i++)
        if (absLess(U[p][k], U[i][k])) p = i;
    } else {                                   /* 手算：0 pivot 才換，換成下面第一個非零的 */
      while (p < n && isZero(U[p][k])) p++;
      if (p == n) p = k;
    }
    if (isZero(U[p][k])) continue;             /* 這一行往下全是 0：不用消，U[k][k] = 0（A 奇異） */
    if (p != k) {
      swapRow(U, k, p, n);                     /* U 整列交換 */
      swapRow(L, k, p, k);                     /* L 只換已經算好的前 k 行乘數 */
      int t = perm[k]; perm[k] = perm[p]; perm[p] = t;
      swaps++;
    }
    for (int i = k + 1; i < n; i++) {
      Frac l = fdiv(U[i][k], U[k][k]);         /* 乘數 l_ik */
      L[i][k] = l;
      U[i][k] = frac(0, 1);
      for (int j = k + 1; j < n; j++)
        U[i][j] = fsub(U[i][j], fmul(l, U[k][j]));
    }
  }
  for (int i = 0; i < n; i++) L[i][i] = frac(1, 1);   /* 最後補上 L 的對角線 1 */
  return swaps;
}

/* ---------- 解 Ax = b：先 Ly = b（前代），再 Ux = y（回代） ---------- */
void forwardSub(Frac L[MAXN][MAXN], Frac b[MAXN], Frac y[MAXN]) {   /* 由上往下 */
  for (int i = 0; i < n; i++) {
    Frac s = b[i];
    for (int j = 0; j < i; j++) s = fsub(s, fmul(L[i][j], y[j]));   /* 減掉已知的 y_j */
    y[i] = s;                                  /* L 的對角線是 1，不用除 */
  }
}

void backSub(Frac U[MAXN][MAXN], Frac y[MAXN], Frac x[MAXN]) {      /* 由下往上 */
  for (int i = n - 1; i >= 0; i--) {
    Frac s = y[i];
    for (int j = i + 1; j < n; j++) s = fsub(s, fmul(U[i][j], x[j]));   /* 減掉已知的 x_j */
    x[i] = fdiv(s, U[i][i]);                   /* 呼叫前要確定 U 的對角線沒有 0 */
  }
}

/* ---------- LDU：把 U 的對角線（pivot）提出來 ---------- */
void toLDU(Frac U[MAXN][MAXN], Frac D[MAXN], Frac V[MAXN][MAXN]) {   /* U = D·V，V 是單位上三角 */
  for (int i = 0; i < n; i++) {
    D[i] = U[i][i];                            /* D 的對角線就是 pivot */
    for (int j = 0; j < n; j++)
      V[i][j] = j < i ? frac(0, 1) : fdiv(U[i][j], D[i]);   /* 第 i 列除以 pivot */
  }
}

/* ---------- det A：PA = LU ⇒ det A = (−1)^swaps · (U 的對角線乘積) ---------- */
Frac detFromLU(Frac U[MAXN][MAXN], int swaps) {
  Frac d = frac(swaps % 2 ? -1 : 1, 1);
  for (int i = 0; i < n; i++) d = fmul(d, U[i][i]);
  return d;
}

/* ---------- 三對角矩陣：L、U 都只有兩條對角線，O(n) 就做完 ---------- */
#define MAXT 200
int triLU(int size, Frac a[MAXT], Frac d[MAXT], Frac c[MAXT], Frac l[MAXT], Frac u[MAXT]) {
  /* a[i]：第 i 列主對角左邊那格；d[i]：主對角；c[i]：主對角右邊那格 */
  u[0] = d[0];
  for (int i = 1; i < size; i++) {
    if (isZero(u[i - 1])) return 0;            /* pivot 是 0：不換列做不下去 */
    l[i] = fdiv(a[i], u[i - 1]);               /* 每一列只有一個乘數要算 */
    u[i] = fsub(d[i], fmul(l[i], c[i - 1]));   /* 上對角 c 不會變，只更新主對角 */
  }
  return 1;
}

/* ---------- 運算量：乘除法次數 ---------- */
long long countLU(long long size) {            /* 分解一次 */
  long long cnt = 0;
  for (long long k = 0; k < size - 1; k++)
    cnt += (size - k - 1) * (1 + (size - k - 1));   /* 下面每列：1 次除法求乘數 + (n−k−1) 次乘法 */
  return cnt;
}
long long countSolve(long long size) {         /* 每個 b：前代 + 回代 */
  long long cnt = 0;
  for (long long i = 0; i < size; i++) cnt += i;          /* 前代：第 i 列用到 i 個已知 y */
  for (long long i = 0; i < size; i++) cnt += (size - 1 - i) + 1;   /* 回代：乘法 + 1 次除法 */
  return cnt;
}
long long countFlopsLU(long long size) {       /* 加減乘除全部算（flops） */
  long long cnt = 0;
  for (long long k = 0; k < size - 1; k++)
    cnt += (size - k - 1) * (1 + 2 * (size - k - 1));
  return cnt;
}

/* ===================== 以下為測試（不顯示在頁面上） ===================== */
void loadM(Frac M[MAXN][MAXN], const int *v) {
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) M[i][j] = frac(v[i * n + j], 1);
}
void printF(Frac x) { if (x.d == 1) printf("%lld", x.n); else printf("%lld/%lld", x.n, x.d); }
void printM(const char *name, Frac M[MAXN][MAXN]) {
  printf("%s =\n", name);
  for (int i = 0; i < n; i++) { printf("  "); for (int j = 0; j < n; j++) { printF(M[i][j]); printf("\t"); } printf("\n"); }
}
void printV(const char *name, Frac v[MAXN]) {
  printf("%s = (", name);
  for (int i = 0; i < n; i++) { printF(v[i]); printf(i < n - 1 ? ", " : ")\n"); }
}
void mul(Frac X[MAXN][MAXN], Frac Y[MAXN][MAXN], Frac Z[MAXN][MAXN]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      Frac s = frac(0, 1);
      for (int k = 0; k < n; k++) s = fadd(s, fmul(X[i][k], Y[k][j]));
      Z[i][j] = s;
    }
}
int same(Frac X[MAXN][MAXN], Frac Y[MAXN][MAXN]) {
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) if (X[i][j].n != Y[i][j].n || X[i][j].d != Y[i][j].d) return 0;
  return 1;
}
/* 遞迴餘因子展開求 k 階 leading principal minor（只用來驗證） */
Frac detK(Frac M[MAXN][MAXN], int k) {
  if (k == 1) return M[0][0];
  Frac s = frac(0, 1);
  for (int c = 0; c < k; c++) {
    Frac sub[MAXN][MAXN];
    for (int i = 1; i < k; i++) for (int j = 0, jj = 0; j < k; j++) if (j != c) sub[i - 1][jj++] = M[i][j];
    Frac t = fmul(M[0][c], detK(sub, k - 1));
    s = c % 2 ? fsub(s, t) : fadd(s, t);
  }
  return s;
}
void testLU(const char *name, int size, const int *v) {
  Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN], LU[MAXN][MAXN];
  n = size; loadM(A, v);
  printf("== %s\n", name);
  int ok = luDecompose(A, L, U);
  printf("leading minors:");
  for (int k = 1; k <= n; k++) { printf(" "); printF(detK(A, k)); }
  printf("\n");
  if (!ok) { printf("LU（不換列）失敗：遇到 0 pivot\n"); return; }
  printM("L", L); printM("U", U);
  mul(L, U, LU);
  printf("LU == A ? %s\n", same(LU, A) ? "yes" : "NO");
  for (int k = 1; k <= n; k++) { printf("pivot u%d%d = ", k, k); printF(U[k - 1][k - 1]); printf("\n"); }
}
void testPLU(const char *name, int size, const int *v, int partial) {
  Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN], LU[MAXN][MAXN], PA[MAXN][MAXN];
  int perm[MAXN];
  n = size; loadM(A, v);
  int s = pluDecompose(A, partial, perm, L, U);
  printf("== %s（%s）swaps = %d\n", name, partial ? "partial pivoting" : "0 pivot 才換", s);
  printf("perm:"); for (int i = 0; i < n; i++) printf(" %d", perm[i] + 1); printf("\n");
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) PA[i][j] = A[perm[i]][j];
  printM("L", L); printM("U", U);
  mul(L, U, LU);
  printf("PA == LU ? %s\n", same(LU, PA) ? "yes" : "NO");
  printf("det A = "); printF(detFromLU(U, s)); printf("（餘因子："); printF(detK(A, n)); printf("）\n");
}

int main(void) {
  /* 頁面主例 */
  int ex[] = {2, 1, -1, 4, 5, -3, -2, 5, 3};
  testLU("主例 3x3", 3, ex);
  {
    Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN], D[MAXN], V[MAXN][MAXN], b[MAXN], y[MAXN], x[MAXN];
    n = 3; loadM(A, ex); luDecompose(A, L, U);
    int bv[] = {-1, -7, -1};
    for (int i = 0; i < n; i++) b[i] = frac(bv[i], 1);
    forwardSub(L, b, y); backSub(U, y, x);
    printV("y", y); printV("x", x);
    int bv2[] = {2, 6, 6};                     /* 第二個 b：同一組 L、U 再解一次 */
    for (int i = 0; i < n; i++) b[i] = frac(bv2[i], 1);
    forwardSub(L, b, y); backSub(U, y, x);
    printV("y2", y); printV("x2", x);
    toLDU(U, D, V); printV("D", D); printM("V", V);
    /* L⁻¹ = E32 E31 E21：交叉項 */
    Frac E21[MAXN][MAXN], E31[MAXN][MAXN], E32[MAXN][MAXN], T[MAXN][MAXN], Linv[MAXN][MAXN], C[MAXN][MAXN];
    int I3[] = {1, 0, 0, 0, 1, 0, 0, 0, 1};
    loadM(E21, I3); loadM(E31, I3); loadM(E32, I3);
    E21[1][0] = frac(-2, 1); E31[2][0] = frac(1, 1); E32[2][1] = frac(-2, 1);
    mul(E32, E31, T); mul(T, E21, Linv); printM("L^-1 = E32 E31 E21", Linv);
    mul(L, Linv, C); printf("L * Linv == I ? %s\n", same(C, (loadM(T, I3), T)) ? "yes" : "NO");
    printf("det A = "); printF(detFromLU(U, 0)); printf("\n");
  }
  /* 存在性的例子 */
  int sw[] = {0, 1, 1, 1};
  testLU("[0 1; 1 1]", 2, sw);
  int mid[] = {1, 2, 3, 2, 4, 5, 1, 3, 4};
  testLU("中途 0 pivot", 3, mid);
  testPLU("中途 0 pivot", 3, mid, 0);
  int sing[] = {1, 2, 3, 2, 5, 7, 3, 7, 10};   /* 奇異，但 Δ1、Δ2 ≠ 0：LU 仍存在 */
  testLU("奇異但有 LU", 3, sing);
  int nonuniq[] = {0, 1, 0, 1};               /* [0 1; 0 1]：LU 有無限多組 */
  testLU("[0 1; 0 1]", 2, nonuniq);
  {
    Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN], LU[MAXN][MAXN];
    n = 2; loadM(A, nonuniq);
    for (int l = -2; l <= 2; l++) {
      int Lv[] = {1, 0, l, 1}, Uv[] = {0, 1, 0, 1 - l};
      loadM(L, Lv); loadM(U, Uv); mul(L, U, LU);
      printf("l = %d: LU == A ? %s\n", l, same(LU, A) ? "yes" : "NO");
    }
  }
  /* 對稱 → LDLᵀ */
  int sym[] = {4, 2, 2, 2, 5, 3, 2, 3, 6};    /* 對稱正定：D = (4, 4, 4) */
  testLU("對稱 3x3", 3, sym);
  {
    Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN], D[MAXN], V[MAXN][MAXN];
    n = 3; loadM(A, sym); luDecompose(A, L, U); toLDU(U, D, V);
    printV("D(sym)", D); printM("V(sym)（應等於 L^T）", V); printM("L(sym)", L);
  }
  /* PA = LU 的例子 */
  int pex[] = {0, 2, 1, 1, 1, 1, 2, 1, 3};
  testPLU("PA=LU 例", 3, pex, 0);
  testPLU("PA=LU 例", 3, pex, 1);
  int p4[] = {1, 1, 0, 2, 2, 2, 1, 3, 1, 3, 2, 1, 0, 2, 1, 4};
  testPLU("4x4", 4, p4, 0);
  testLU("4x4", 4, p4);
  /* 原創題用 */
  int q1[] = {3, 1, 2, 6, 4, 5, -3, 1, 2};
  testLU("q1", 3, q1);
  int q2[] = {1, 2, 1, 2, 4, 3, 1, 1, 1};
  testLU("q2", 3, q2);
  testPLU("q2", 3, q2, 0);
  int q4[] = {2, 4, -2, 1, 3, 0, 4, 7, 1, 2, 7, 3, -2, -4, 3, 4};
  n = 4;
  testLU("q4 4x4", 4, q4);
  {
    Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN], b[MAXN], y[MAXN], x[MAXN];
    n = 3; loadM(A, q1); luDecompose(A, L, U);
    int bv[] = {6, 12, 0};
    for (int i = 0; i < n; i++) b[i] = frac(bv[i], 1);
    forwardSub(L, b, y); backSub(U, y, x); printV("q1 y", y); printV("q1 x", x);
  }
  int q6[] = {2, -2, 4, -2, 5, -1, 4, -1, 6};
  testLU("q6 對稱", 3, q6);
  {
    Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN], D[MAXN], V[MAXN][MAXN];
    n = 3; loadM(A, q6); luDecompose(A, L, U); toLDU(U, D, V); printV("q6 D", D); printM("q6 V", V);
  }
  /* q8：[1 a 0; a 1 a; 0 a 1] 的 leading minors，a = 1、1/2 時 */
  {
    Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN];
    long long as[][2] = {{1, 1}, {-1, 1}, {1, 2}, {0, 1}, {2, 1}};
    n = 3;
    for (int t = 0; t < 5; t++) {
      Frac a = frac(as[t][0], as[t][1]);
      for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) A[i][j] = frac(i == j, 1);
      A[0][1] = A[1][0] = A[1][2] = A[2][1] = a;
      printf("q8 a = "); printF(a); printf(": minors "); for (int k = 1; k <= 3; k++) { printF(detK(A, k)); printf(" "); }
      int ok = luDecompose(A, L, U);
      printf(" LU %s", ok ? "ok" : "fail");
      if (ok) { printf(" pivots "); for (int i = 0; i < 3; i++) { printF(U[i][i]); printf(" "); } }
      printf("\n");
    }
  }
  /* q9：n = 1000、50 個 b */
  {
    long long s = 1000, k = 50;
    printf("q9: LU=%lld inverse=%lld elim each=%lld\n", countLU(s) + k * countSolve(s), s * s * s + k * s * s, k * (s * s * s / 3 + s * s - s / 3));
  }
  /* q2（2×2）、q1 選項、q10 的 E 乘積 */
  int t2[] = {2, 3, 4, 7};
  testLU("la-02", 2, t2);
  {
    Frac A[MAXN][MAXN], L[MAXN][MAXN], U[MAXN][MAXN], b[MAXN], y[MAXN], x[MAXN];
    n = 2; loadM(A, t2); luDecompose(A, L, U);
    b[0] = frac(5, 1); b[1] = frac(11, 1);
    forwardSub(L, b, y); backSub(U, y, x); printV("la-02 y", y); printV("la-02 x", x);
  }
  int c1[] = {0, 2, 3, 1}, c2[] = {0, 1, 1, 0}, c3[] = {2, 1, 6, 3}, c4[] = {0, -1, 4, 2};
  testLU("la-01 A", 2, c1); testLU("la-01 B", 2, c2); testLU("la-01 C", 2, c3); testLU("la-01 D", 2, c4);
  {
    Frac E21[MAXN][MAXN], E31[MAXN][MAXN], E32[MAXN][MAXN], T[MAXN][MAXN], Linv[MAXN][MAXN], L[MAXN][MAXN], C[MAXN][MAXN];
    int I3[] = {1, 0, 0, 0, 1, 0, 0, 0, 1};
    n = 3; loadM(E21, I3); loadM(E31, I3); loadM(E32, I3);
    E21[1][0] = frac(-3, 1); E31[2][0] = frac(2, 1); E32[2][1] = frac(-4, 1);
    mul(E32, E31, T); mul(T, E21, Linv); printM("la-10 L^-1", Linv);
    int Lv[] = {1, 0, 0, 3, 1, 0, -2, 4, 1};
    loadM(L, Lv); mul(L, Linv, C); printM("la-10 L*Linv", C);
  }
  /* 三對角 2,-1：n = 197 */
  {
    static Frac a[MAXT], d[MAXT], c[MAXT], l[MAXT], u[MAXT];
    int size = 197;
    for (int i = 0; i < size; i++) { a[i] = frac(-1, 1); d[i] = frac(2, 1); c[i] = frac(-1, 1); }
    triLU(size, a, d, c, l, u);
    Frac det = frac(1, 1);
    for (int i = 0; i < size; i++) det = fmul(det, u[i]);
    printf("tri: u1..u4 = "); for (int i = 0; i < 4; i++) { printF(u[i]); printf(" "); }
    printf(" l2..l4 = "); for (int i = 1; i < 4; i++) { printF(l[i]); printf(" "); }
    printf(" u197 = "); printF(u[size - 1]); printf(" det = "); printF(det); printf("\n");
    for (int i = 0; i < 4; i++) { a[i] = frac(1, 1); c[i] = frac(1, 1); }
    d[0] = frac(2, 1); d[1] = frac(3, 1); d[2] = frac(3, 1); d[3] = frac(3, 1);
    triLU(4, a, d, c, l, u);
    printf("tri q: u = "); for (int i = 0; i < 4; i++) { printF(u[i]); printf(" "); }
    printf(" l = "); for (int i = 1; i < 4; i++) { printF(l[i]); printf(" "); } printf("\n");
  }
  /* 運算量 */
  long long ns[] = {3, 10, 100, 1000};
  for (int t = 0; t < 4; t++) {
    long long s = ns[t];
    printf("n=%lld: LU=%lld (n^3-n)/3=%lld  solve=%lld n^2=%lld  flops=%lld  2n^3/3=%.0f\n",
           s, countLU(s), (s * s * s - s) / 3, countSolve(s), s * s, countFlopsLU(s), 2.0 * s * s * s / 3);
  }
  {
    long long s = 100, k = 100;
    printf("k=100,n=100: LU once=%lld  inverse(n^3+kn^2)=%lld  elim each=%lld\n",
           countLU(s) + k * countSolve(s), s * s * s + k * s * s, k * (s * s * s / 3 + s * s - s / 3));
    s = 1000; k = 1;
    printf("k=1,n=1000: LU=%lld inverse=%lld\n", countLU(s) + countSolve(s), s * s * s + s * s);
  }
  return 0;
}
