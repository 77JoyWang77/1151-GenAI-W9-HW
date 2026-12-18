/* Gram–Schmidt and QR（Gram–Schmidt 正交化與 QR 分解）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出 */
#include <stdio.h>
#include <math.h>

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
double fval(Frac x) { return (double)x.n / (double)x.d; }

#define MAXM 6                                 /* 向量最多 6 維 */
#define MAXN 4                                 /* 最多 4 個向量（A 最多 4 行） */
Frac A[MAXM][MAXN];                            /* 輸入：第 k 行是 a_k */
Frac V[MAXM][MAXN];                            /* 輸出：第 k 行是正交化後的 v_k（還沒單位化） */
Frac mu[MAXN][MAXN];                           /* mu[j][k] = a_k·v_j / v_j·v_j：投影係數 */
Frac s[MAXN];                                  /* s[k] = ‖v_k‖²，單位化時要開根號 */

/* ---------- 精確版 Gram–Schmidt：只做正交化，不開根號，全部是分數 ---------- */
int gramSchmidt(int m, int n) {
  int rank = 0;
  for (int k = 0; k < n; k++) {
    for (int i = 0; i < m; i++) V[i][k] = A[i][k];      /* v_k 先複製 a_k */
    for (int j = 0; j < k; j++) {
      mu[j][k] = frac(0, 1);
      if (isZero(s[j])) continue;                       /* v_j = 0（相依）：沒有方向可投影，跳過 */
      Frac d = frac(0, 1);
      for (int i = 0; i < m; i++) d = fadd(d, fmul(A[i][k], V[i][j]));   /* a_k · v_j */
      mu[j][k] = fdiv(d, s[j]);                         /* 係數 = a_k·v_j / v_j·v_j */
      for (int i = 0; i < m; i++) V[i][k] = fsub(V[i][k], fmul(mu[j][k], V[i][j]));   /* 扣掉 a_k 在 v_j 方向的投影 */
    }
    s[k] = frac(0, 1);
    for (int i = 0; i < m; i++) s[k] = fadd(s[k], fmul(V[i][k], V[i][k]));   /* s_k = ‖v_k‖² */
    if (isZero(s[k])) continue;                         /* v_k = 0：a_k 落在前面向量的 span 裡，捨去 */
    rank++;                                             /* 單位化：q_k = v_k / √s_k，r_kk = √s_k */
  }
  return rank;
}

/* ---------- 浮點數版 QR：古典 Gram–Schmidt（classical GS） ---------- */
double Ad[MAXM][MAXN], Q[MAXM][MAXN], R[MAXN][MAXN];

int qrClassical(int m, int n) {
  for (int k = 0; k < n; k++) {
    for (int i = 0; i < m; i++) Q[i][k] = Ad[i][k];     /* 從 a_k 出發 */
    for (int j = 0; j < k; j++) {
      R[j][k] = 0;
      for (int i = 0; i < m; i++) R[j][k] += Q[i][j] * Ad[i][k];   /* r_jk = q_j · a_k（用原本的 a_k） */
      for (int i = 0; i < m; i++) Q[i][k] -= R[j][k] * Q[i][j];
    }
    for (int j = k + 1; j < n; j++) R[j][k] = 0;        /* 對角線以下都是 0：上三角 */
    double len = 0;
    for (int i = 0; i < m; i++) len += Q[i][k] * Q[i][k];
    len = sqrt(len);
    if (len < 1e-12) return 0;                          /* 行相依：r_kk = 0，R 不可逆 */
    R[k][k] = len;                                      /* 對角線 = 扣完投影後的長度，一定是正的 */
    for (int i = 0; i < m; i++) Q[i][k] /= len;         /* q_k = v_k / ‖v_k‖ */
  }
  return 1;
}

/* ---------- 浮點數版 QR：修正 Gram–Schmidt（modified GS） ---------- */
int qrModified(int m, int n) {
  for (int k = 0; k < n; k++)
    for (int i = 0; i < m; i++) Q[i][k] = Ad[i][k];
  for (int k = 0; k < n; k++) {
    double len = 0;
    for (int i = 0; i < m; i++) len += Q[i][k] * Q[i][k];
    len = sqrt(len);
    if (len < 1e-12) return 0;
    R[k][k] = len;
    for (int i = 0; i < m; i++) Q[i][k] /= len;         /* q_k 一定下來 */
    for (int j = k + 1; j < n; j++) {                   /* 立刻從後面每一行扣掉 q_k 方向 */
      R[k][j] = 0;
      for (int i = 0; i < m; i++) R[k][j] += Q[i][k] * Q[i][j];   /* 用「已經扣過前面方向」的向量算內積 */
      for (int i = 0; i < m; i++) Q[i][j] -= R[k][j] * Q[i][k];
      R[j][k] = 0;
    }
  }
  return 1;
}

/* ---------- 用 QR 解最小平方：R x̂ = Qᵀb，由下往上回代 ---------- */
void solveQR(int m, int n, const double b[], double x[]) {
  double c[MAXN];
  for (int j = 0; j < n; j++) {
    c[j] = 0;
    for (int i = 0; i < m; i++) c[j] += Q[i][j] * b[i];   /* c = Qᵀb */
  }
  for (int j = n - 1; j >= 0; j--) {
    double t = c[j];
    for (int k = j + 1; k < n; k++) t -= R[j][k] * x[k];
    x[j] = t / R[j][j];                                 /* r_jj > 0，一定能除 */
  }
}

/* ---------- 測試用的小工具 ---------- */
void loadInt(int m, int n, const int a[][MAXN]) {
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) { A[i][j] = frac(a[i][j], 1); Ad[i][j] = a[i][j]; }
}

void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}

void printExact(int m, int n) {
  for (int k = 0; k < n; k++) {
    printf("  v%d = (", k + 1);
    for (int i = 0; i < m; i++) { printFrac(V[i][k]); printf(i + 1 < m ? ", " : ")"); }
    printf("  |v|^2 = "); printFrac(s[k]);
    if (k > 0) {
      printf("  mu =");
      for (int j = 0; j < k; j++) { printf(" "); printFrac(mu[j][k]); }
    }
    printf("\n");
  }
}

double orthLoss(int m, int n) {                        /* max |QᵀQ − I|：失去正交性的程度 */
  double worst = 0;
  for (int a = 0; a < n; a++)
    for (int b = 0; b < n; b++) {
      double t = 0;
      for (int i = 0; i < m; i++) t += Q[i][a] * Q[i][b];
      t -= (a == b);
      if (fabs(t) > worst) worst = fabs(t);
    }
  return worst;
}

int main(void) {
  /* 1. ncu-112-math-17 的三個向量（排成行） */
  const int e1[MAXM][MAXN] = { {1, 1, 1}, {1, 1, 2}, {1, 2, -4}, {1, 4, -3} };
  loadInt(4, 3, e1);
  printf("ex1 rank = %d\n", gramSchmidt(4, 3));
  printExact(4, 3);

  /* 2. nycu-111-math-6-b：第 3 行相依，出現零向量 */
  const int e2[MAXM][MAXN] = { {1, 4, -2, 2}, {2, 1, 3, 2}, {-1, 0, -2, 0}, {0, 1, -1, 8} };
  loadInt(4, 4, e2);
  printf("ex2 rank = %d\n", gramSchmidt(4, 4));
  printExact(4, 4);

  /* 3. 本頁例子：a1 = (1,1,0)、a2 = (1,0,1)、a3 = (0,1,1) */
  const int e3[MAXM][MAXN] = { {1, 1, 0}, {1, 0, 1}, {0, 1, 1} };
  loadInt(3, 3, e3);
  printf("ex3 rank = %d\n", gramSchmidt(3, 3));
  printExact(3, 3);

  /* 4. ncku-110-math-5-a：QR + 最小平方 */
  const int e4[MAXM][MAXN] = { {1, 1, 1}, {1, 1, 0}, {-1, 0, 1}, {0, 0, 1} };
  loadInt(4, 3, e4);
  if (qrClassical(4, 3)) {
    double bb[4] = { 1, 2, 3, 4 }, x[3];
    printf("ex4 R diag = %.4f %.4f %.4f\n", R[0][0], R[1][1], R[2][2]);
    solveQR(4, 3, bb, x);
    printf("ex4 xhat = %.4f %.4f %.4f\n", x[0], x[1], x[2]);
  }

  /* 5. 本頁 QR 例子：a1 = (1,2,2)、a2 = (4,5,2)，b = (1,2,3) */
  const int e5[MAXM][MAXN] = { {1, 4}, {2, 5}, {2, 2} };
  loadInt(3, 2, e5);
  if (qrClassical(3, 2)) {
    double bb[3] = { 1, 2, 3 }, x[2];
    printf("ex5 R = [%.4f %.4f; 0 %.4f]\n", R[0][0], R[0][1], R[1][1]);
    solveQR(3, 2, bb, x);
    printf("ex5 xhat = %.6f %.6f\n", x[0], x[1]);
  }

  /* 6. 數值穩定性：三行幾乎相同的矩陣（Läuchli 型，ε = 1e-8） */
  double eps = 1e-8;
  for (int i = 0; i < 4; i++)
    for (int j = 0; j < 3; j++) Ad[i][j] = (i == 0) ? 1.0 : (i == j + 1 ? eps : 0.0);
  qrClassical(4, 3);
  printf("classical loss = %.3e\n", orthLoss(4, 3));
  qrModified(4, 3);
  printf("modified  loss = %.3e\n", orthLoss(4, 3));
  return 0;
}
