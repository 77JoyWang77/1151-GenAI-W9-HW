/* Closures and Warshall's Algorithm（閉包與 Warshall 演算法）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined closures.c
 * 元素編號 0..n-1，畫面上顯示成 1..n；R[i][j] = 1 表示 (i+1, j+1) ∈ R。
 */
#include <stdio.h>
#include <string.h>

#define N 10
int n;                                   /* 集合大小 */
long long bitOps;                        /* 計算位元運算（AND、OR）的次數 */

void copyM(int D[][N], int S[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) D[i][j] = S[i][j];
}

int countOnes(int M[][N]) {
  int c = 0;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) c += M[i][j];
  return c;
}

/* ---------- 自反閉包 R ∪ Δ、對稱閉包 R ∪ R⁻¹ ---------- */
void reflexiveClosure(int M[][N]) {
  for (int i = 0; i < n; i++)
    M[i][i] = 1;                         /* 補上對角線 (i, i) */
}

void symmetricClosure(int M[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (M[i][j]) M[j][i] = 1;          /* 有 (i, j) 就補 (j, i) */
}

/* ---------- 遞移閉包：R ∪ R² ∪ … ∪ Rⁿ（布林矩陣乘法） ---------- */
void boolProduct(int A[][N], int B[][N], int C[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      int v = 0;
      for (int k = 0; k < n; k++) {
        v = v || (A[i][k] && B[k][j]);   /* 第 i 列 AND 第 j 行，再 OR 起來 */
        bitOps += (k == 0) ? 1 : 2;      /* 第一項只有 AND，之後每項 AND + OR */
      }
      C[i][j] = v;
    }
}

void closureByPowers(int M[][N], int T[][N]) {
  int P[N][N], Q[N][N];
  copyM(P, M);                           /* P = M_R（R¹） */
  copyM(T, M);                           /* T = 目前的聯集 */
  for (int p = 2; p <= n; p++) {
    boolProduct(P, M, Q);                /* Q = P ⊙ M_R，也就是 R^p */
    copyM(P, Q);
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) {
        T[i][j] = T[i][j] || P[i][j];    /* 聯集：T = T ∨ R^p */
        bitOps++;
      }
  }
}

/* ---------- Warshall：W0 = M_R，逐一允許 v_k 當中間點 ---------- */
void warshall(int W[][N]) {
  for (int k = 0; k < n; k++)            /* 開放第 k 個點當中間點 */
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) {
        W[i][j] = W[i][j] || (W[i][k] && W[k][j]);  /* 不經過 k，或 i ⇝ k ⇝ j */
        bitOps += 2;
      }
}

/* 錯誤示範：把 k 放在最內層（i, j, k），每格只看一次 */
void warshallWrongOrder(int W[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      for (int k = 0; k < n; k++)
        W[i][j] = W[i][j] || (W[i][k] && W[k][j]);
}

/* ---------- 測試 ---------- */
void setRel(int M[][N], int size, const int (*ps)[2], int cnt) {
  n = size;
  memset(M, 0, sizeof(int) * N * N);
  for (int t = 0; t < cnt; t++) M[ps[t][0] - 1][ps[t][1] - 1] = 1;
}

void setRows(int M[][N], int size, const char *rows[]) {
  n = size;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) M[i][j] = rows[i][j] - '0';
}

void printM(const char *name, int M[][N]) {
  printf("%s (|R| = %d)\n", name, countOnes(M));
  for (int i = 0; i < n; i++) {
    printf("  ");
    for (int j = 0; j < n; j++) printf("%d ", M[i][j]);
    printf("\n");
  }
}

int sameM(int A[][N], int B[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (A[i][j] != B[i][j]) return 0;
  return 1;
}

int isTransitive(int M[][N]) {
  for (int a = 0; a < n; a++)
    for (int b = 0; b < n; b++)
      for (int c = 0; c < n; c++)
        if (M[a][b] && M[b][c] && !M[a][c]) return 0;
  return 1;
}

int isSymmetric(int M[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (M[i][j] != M[j][i]) return 0;
  return 1;
}

int isAntisymmetric(int M[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (i != j && M[i][j] && M[j][i]) return 0;
  return 1;
}

/* Warshall 逐步印出每一輪新增的 1 */
void traceWarshall(int M[][N]) {
  int W[N][N];
  copyM(W, M);
  for (int k = 0; k < n; k++) {
    printf("  W%d 新增：", k + 1);
    int any = 0;
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++)
        if (!W[i][j] && W[i][k] && W[k][j]) { printf("(%d,%d) ", i + 1, j + 1); any = 1; }
    if (!any) printf("（無）");
    printf("\n");
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) W[i][j] = W[i][j] || (W[i][k] && W[k][j]);
  }
  printM("  Wn", W);
}

/* 最小的 k 使 R ∪ … ∪ R^k = R* */
int smallestK(int M[][N]) {
  int T[N][N], U[N][N], P[N][N], Q[N][N];
  copyM(T, M); warshall(T);
  copyM(U, M); copyM(P, M);
  for (int k = 1; k <= n; k++) {
    if (sameM(U, T)) return k;
    boolProduct(P, M, Q); copyM(P, Q);
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) U[i][j] = U[i][j] || P[i][j];
  }
  return -1;
}

int main(void) {
  int M[N][N], A[N][N], B[N][N];

  /* 頁面主例：A = {1,2,3,4}，R = {(1,2),(2,3),(3,1),(4,2)} */
  const int ex[][2] = {{1, 2}, {2, 3}, {3, 1}, {4, 2}};
  setRel(M, 4, ex, 4);
  printf("== 頁面主例 ==\n");
  copyM(A, M); reflexiveClosure(A); printM("r(R)", A);
  copyM(A, M); symmetricClosure(A); printM("s(R)", A);
  traceWarshall(M);
  bitOps = 0; copyM(A, M); warshall(A); printf("  Warshall 位元運算 %lld 次\n", bitOps);
  bitOps = 0; closureByPowers(M, B); printf("  乘冪法位元運算 %lld 次，結果相同：%d\n", bitOps, sameM(A, B));
  { int P[N][N], Q[N][N]; copyM(P, M);
    for (int p = 2; p <= n; p++) { boolProduct(P, M, Q); copyM(P, Q); printf("  R^%d", p); printM("", P); } }

  /* 中央 112：自反要補 4 個、對稱要補 7 個、遞移 0 個 */
  const char *r112[] = {"000001", "001110", "000110", "000110", "000000", "000001"};
  setRows(M, 6, r112);
  printf("== 中央 112 ==\n");
  copyM(A, M); reflexiveClosure(A); printf("  自反補 %d\n", countOnes(A) - countOnes(M));
  copyM(A, M); symmetricClosure(A); printf("  對稱補 %d\n", countOnes(A) - countOnes(M));
  copyM(A, M); warshall(A); printf("  遞移補 %d\n", countOnes(A) - countOnes(M));
  copyM(A, M); symmetricClosure(A); reflexiveClosure(A); printf("  s+r 閉包遞移：%d\n", isTransitive(A));
  copyM(A, M); reflexiveClosure(A); symmetricClosure(A); warshall(A); printf("  等價閉包 |R| = %d\n", countOnes(A));

  /* 中央 114：遞移閉包只多 (6,1)，仍不對稱、仍反對稱 */
  const char *r114[] = {"100010", "111111", "101110", "000110", "000010", "001111"};
  setRows(M, 6, r114);
  copyM(A, M); warshall(A);
  printf("== 中央 114 ==\n  遞移補 %d，(6,1)=%d，對稱 %d，反對稱 %d\n",
         countOnes(A) - countOnes(M), A[5][0], isSymmetric(A), isAntisymmetric(A));

  /* 陽明交大 114：補成偏序最少加 10 對 = 反身遞移閉包 */
  const int ny[][2] = {{1, 2}, {2, 3}, {3, 4}, {4, 5}, {1, 5}};
  setRel(M, 5, ny, 5);
  copyM(A, M); reflexiveClosure(A); warshall(A);
  printf("== 陽明交大 114 ==\n  反身遞移閉包補 %d，反對稱 %d\n", countOnes(A) - countOnes(M), isAntisymmetric(A));

  /* 原創題 01：R = {(1,2),(2,3),(3,3),(4,1)} */
  const int q1[][2] = {{1, 2}, {2, 3}, {3, 3}, {4, 1}};
  setRel(M, 4, q1, 4);
  printf("== 原創 01 ==\n");
  copyM(A, M); reflexiveClosure(A); printM("r(R)", A);
  copyM(A, M); symmetricClosure(A); printM("s(R)", A);
  copyM(A, M); warshall(A); printM("t(R)", A);

  /* 原創題：Warshall 追蹤 R = {(1,2),(2,1),(2,3),(3,4)} */
  const int q4[][2] = {{1, 2}, {2, 1}, {2, 3}, {3, 4}};
  setRel(M, 4, q4, 4);
  printf("== 原創 追蹤 ==\n");
  traceWarshall(M);

  /* 原創題：R = {(1,2),(2,3),(3,4),(4,1),(4,5)}，最小 k 與 |R*| */
  const int q5[][2] = {{1, 2}, {2, 3}, {3, 4}, {4, 1}, {4, 5}};
  setRel(M, 5, q5, 5);
  copyM(A, M); warshall(A);
  printf("== 原創 最小 k ==\n  k = %d，|R*| = %d\n", smallestK(M), countOnes(A));

  /* 原創題：閉包順序 R = {(1,2),(3,2),(3,4)} */
  const int q6[][2] = {{1, 2}, {3, 2}, {3, 4}};
  setRel(M, 4, q6, 3);
  copyM(A, M); warshall(A); symmetricClosure(A);
  printf("== 原創 順序 ==\n  s(t(R)) |R| = %d，遞移 %d\n", countOnes(A), isTransitive(A));
  copyM(A, M); symmetricClosure(A); warshall(A);
  printf("  t(s(R)) |R| = %d，遞移 %d\n", countOnes(A), isTransitive(A));

  /* 原創題：n = 10 的位元運算次數 */
  n = 10;
  memset(M, 0, sizeof M);
  bitOps = 0; closureByPowers(M, B); printf("== n = 10 ==\n  乘冪法 %lld 次", bitOps);
  bitOps = 0; copyM(A, M); warshall(A); printf("，Warshall %lld 次\n", bitOps);

  /* 原創題：k 放最內層的反例 1→2→3→1 */
  const int cyc[][2] = {{1, 2}, {2, 3}, {3, 1}};
  setRel(M, 3, cyc, 3);
  copyM(A, M); warshallWrongOrder(A);
  copyM(B, M); warshall(B);
  printf("== 迴圈順序 ==\n");
  printM("i,j,k 順序", A);
  printM("k,i,j 順序", B);

  /* n 個點的環：(1,1) 要走到 Rⁿ 才出現，所以 Rⁿ 不能省 */
  for (int size = 2; size <= 6; size++) {
    setRel(M, size, cyc, 0);
    for (int i = 0; i < size; i++) M[i][(i + 1) % size] = 1;
    printf("  %d-環 最小 k = %d\n", size, smallestK(M));
  }
  return 0;
}
