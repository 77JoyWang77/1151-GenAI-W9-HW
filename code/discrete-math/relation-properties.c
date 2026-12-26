/* Relations and Their Properties 關係與其性質
 * R[i][j] = 1 表示 (i, j) ∈ R，元素編號 0 ~ n-1。
 * 編譯：gcc -std=c99 -Wall -Wextra relation-properties.c
 */
#include <stdio.h>
#include <string.h>

#define N 6

int n;            /* 集合大小 */
int R[N][N];      /* 關係矩陣 */

/* ---------- 五種性質 ---------- */
int isReflexive(void) {
  for (int i = 0; i < n; i++)
    if (!R[i][i]) return 0;                      /* 對角線有 0：少了 (i, i) */
  return 1;
}

int isIrreflexive(void) {
  for (int i = 0; i < n; i++)
    if (R[i][i]) return 0;                       /* 對角線有 1：有 (i, i) */
  return 1;
}

int isSymmetric(void) {
  for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
      if (R[i][j] != R[j][i]) return 0;          /* M 和 Mᵀ 這一格不同 */
  return 1;
}

int isAntisymmetric(void) {
  for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
      if (R[i][j] && R[j][i]) return 0;          /* i ≠ j 卻一來一回 */
  return 1;
}

int isAsymmetric(void) {
  return isAntisymmetric() && isIrreflexive();   /* 非對稱 = 反對稱 + 反自反 */
}

int isTransitive(void) {
  for (int a = 0; a < n; a++)
    for (int b = 0; b < n; b++)
      if (R[a][b])
        for (int c = 0; c < n; c++)
          if (R[b][c] && !R[a][c]) return 0;     /* a → b → c，卻沒有 a → c */
  return 1;
}

/* ---------- 運算 ---------- */
/* 布林矩陣乘法：C = A ⊙ B，C[i][j] = OR_k (A[i][k] AND B[k][j]) */
void boolProduct(int A[][N], int B[][N], int C[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      C[i][j] = 0;
      for (int k = 0; k < n && !C[i][j]; k++)
        if (A[i][k] && B[k][j]) C[i][j] = 1;     /* 找到中繼點 k：i → k → j */
    }
}

/* 合成 S ∘ R：先走 R 再走 S，矩陣是 M_R ⊙ M_S（順序和寫法相反） */
void compose(int MR[][N], int MS[][N], int out[][N]) {
  boolProduct(MR, MS, out);
}

/* 反關係 R⁻¹：(a, b) ∈ R ⇔ (b, a) ∈ R⁻¹，矩陣轉置 */
void inverse(int out[][N]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      out[j][i] = R[i][j];
}

/* R 遞移 ⇔ R² ⊆ R：M ⊙ M 的每個 1 都要在 M 裡 */
int isTransitiveBySquare(void) {
  int R2[N][N];
  boolProduct(R, R, R2);
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (R2[i][j] && !R[i][j]) return 0;        /* 走兩步到得了，一步卻到不了 */
  return 1;
}

/* ---------- 驗算：列舉 n 元素集合上所有 2^(n²) 個關係 ---------- */
static long long pw(long long b, int e) { long long r = 1; while (e--) r *= b; return r; }

static void load(unsigned long long mask) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      R[i][j] = (int)(mask >> (i * n + j) & 1);
}

static void enumerateAll(int size) {
  n = size;
  long long cnt[9] = {0};
  unsigned long long total = 1ULL << (n * n);
  for (unsigned long long m = 0; m < total; m++) {
    load(m);
    int rf = isReflexive(), ir = isIrreflexive(), sy = isSymmetric();
    int an = isAntisymmetric(), as = isAsymmetric(), tr = isTransitive();
    if (tr != isTransitiveBySquare()) printf("  [錯] 兩種遞移判斷不一致\n");
    cnt[0] += rf; cnt[1] += ir; cnt[2] += sy; cnt[3] += an; cnt[4] += as; cnt[5] += tr;
    cnt[6] += rf && sy;
    cnt[7] += sy && an;
    cnt[8] += !rf && !ir;
  }
  int d = n * (n - 1) / 2;
  long long f[9] = {
    pw(2, n * (n - 1)), pw(2, n * (n - 1)), pw(2, n * (n + 1) / 2),
    pw(2, n) * pw(3, d), pw(3, d), -1, pw(2, d), pw(2, n),
    pw(2, n * n) - 2 * pw(2, n * (n - 1)),
  };
  const char *name[9] = { "reflexive", "irreflexive", "symmetric", "antisymmetric", "asymmetric",
                          "transitive", "reflexive & symmetric", "symmetric & antisymmetric", "既不自反也不反自反" };
  printf("n = %d，共 %llu 個關係\n", n, total);
  for (int k = 0; k < 9; k++) {
    if (f[k] < 0) printf("  %-28s %lld（沒有封閉公式）\n", name[k], cnt[k]);
    else printf("  %-28s %lld，公式 %lld %s\n", name[k], cnt[k], f[k], cnt[k] == f[k] ? "OK" : "不符");
  }
}

static void printM(int M[][N]) {
  for (int i = 0; i < n; i++) {
    printf("   ");
    for (int j = 0; j < n; j++) printf(" %d", M[i][j]);
    printf("\n");
  }
}

int main(void) {
  /* 例：A = {1, 2, 3, 4}，R = {(1,1), (1,2), (2,3), (3,3), (4,4)} */
  n = 4;
  memset(R, 0, sizeof R);
  int pairs[][2] = { {1, 1}, {1, 2}, {2, 3}, {3, 3}, {4, 4} };
  for (int k = 0; k < 5; k++) R[pairs[k][0] - 1][pairs[k][1] - 1] = 1;
  printf("reflexive=%d irreflexive=%d symmetric=%d antisymmetric=%d asymmetric=%d transitive=%d\n",
         isReflexive(), isIrreflexive(), isSymmetric(), isAntisymmetric(), isAsymmetric(), isTransitive());
  int R2[N][N], Ri[N][N];
  boolProduct(R, R, R2);
  printf("R ⊙ R =\n");
  printM(R2);
  inverse(Ri);
  printf("R⁻¹ =\n");
  printM(Ri);

  /* 合成的順序：R = {(1,2), (2,3)}，S = {(2,1), (3,1)}（在 {1,2,3} 上） */
  n = 3;
  int MR[N][N] = {{0}}, MS[N][N] = {{0}}, SR[N][N], RS[N][N];
  MR[0][1] = MR[1][2] = 1;
  MS[1][0] = MS[2][0] = 1;
  compose(MR, MS, SR);   /* S ∘ R */
  compose(MS, MR, RS);   /* R ∘ S */
  printf("S∘R =\n");
  printM(SR);
  printf("R∘S =\n");
  printM(RS);

  for (int s = 1; s <= 4; s++) enumerateAll(s);
  return 0;
}
