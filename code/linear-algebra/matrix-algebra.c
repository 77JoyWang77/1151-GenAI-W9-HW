/* Matrix Algebra（矩陣運算與性質）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出 */
#include <stdio.h>
#include <string.h>

#define MAXN 4
typedef struct { int r, c; long long a[MAXN][MAXN]; } Mat;   /* r×c 的整數矩陣 */

long long mulCount;                              /* 累計做了幾次純量乘法 */

Mat zeros(int r, int c) {
  Mat Z;
  memset(&Z, 0, sizeof Z);
  Z.r = r; Z.c = c;
  return Z;
}

Mat identity(int n) {
  Mat I = zeros(n, n);
  for (int i = 0; i < n; i++) I.a[i][i] = 1;
  return I;
}

Mat load(int r, int c, const int *v) {           /* 依列讀入 r×c 個數 */
  Mat M = zeros(r, c);
  for (int i = 0; i < r; i++)
    for (int j = 0; j < c; j++) M.a[i][j] = v[i * c + j];
  return M;
}

int sameMat(Mat X, Mat Y) {
  if (X.r != Y.r || X.c != Y.c) return 0;
  for (int i = 0; i < X.r; i++)
    for (int j = 0; j < X.c; j++)
      if (X.a[i][j] != Y.a[i][j]) return 0;
  return 1;
}

int isZeroMat(Mat X) { return sameMat(X, zeros(X.r, X.c)); }

void printMat(const char *name, Mat M) {
  printf("%s (%dx%d) =\n", name, M.r, M.c);
  for (int i = 0; i < M.r; i++) {
    printf("  [");
    for (int j = 0; j < M.c; j++) printf(" %4lld", M.a[i][j]);
    printf(" ]\n");
  }
}

/* ---------- 加法、純量乘法 ---------- */
Mat add(Mat X, Mat Y) {                          /* 同樣大小才能相加：逐格相加 */
  Mat Z = zeros(X.r, X.c);
  for (int i = 0; i < X.r; i++)
    for (int j = 0; j < X.c; j++) Z.a[i][j] = X.a[i][j] + Y.a[i][j];
  return Z;
}

Mat scale(long long s, Mat X) {                  /* 每一格乘以 s */
  Mat Z = zeros(X.r, X.c);
  for (int i = 0; i < X.r; i++)
    for (int j = 0; j < X.c; j++) Z.a[i][j] = s * X.a[i][j];
  return Z;
}

/* ---------- 乘法的三種觀點（前提：A.c == B.r） ---------- */
Mat mulInner(Mat A, Mat B) {                     /* 列 × 行：c_ij = (A 第 i 列) · (B 第 j 行) */
  Mat C = zeros(A.r, B.c);
  for (int i = 0; i < A.r; i++)
    for (int j = 0; j < B.c; j++) {
      long long s = 0;
      for (int k = 0; k < A.c; k++) { s += A.a[i][k] * B.a[k][j]; mulCount++; }
      C.a[i][j] = s;
    }
  return C;
}

Mat mulColumn(Mat A, Mat B) {                    /* 行觀點：C 第 j 行 = Σ_k b_kj · (A 第 k 行) */
  Mat C = zeros(A.r, B.c);
  for (int j = 0; j < B.c; j++)
    for (int k = 0; k < A.c; k++)                /* 把 A 第 k 行乘上 b_kj，加進 C 第 j 行 */
      for (int i = 0; i < A.r; i++) { C.a[i][j] += B.a[k][j] * A.a[i][k]; mulCount++; }
  return C;
}

Mat mulOuter(Mat A, Mat B) {                     /* 外積和：C = Σ_k (A 第 k 行)(B 第 k 列) */
  Mat C = zeros(A.r, B.c);
  for (int k = 0; k < A.c; k++)                  /* 第 k 項是 r×c 的 rank 1 矩陣 */
    for (int i = 0; i < A.r; i++)
      for (int j = 0; j < B.c; j++) { C.a[i][j] += A.a[i][k] * B.a[k][j]; mulCount++; }
  return C;
}

/* ---------- 轉置、對稱、反對稱、跡 ---------- */
Mat transpose(Mat A) {                           /* (Aᵀ)_ij = a_ji，r×c 變成 c×r */
  Mat T = zeros(A.c, A.r);
  for (int i = 0; i < A.r; i++)
    for (int j = 0; j < A.c; j++) T.a[j][i] = A.a[i][j];
  return T;
}

int isSymmetric(Mat A) { return A.r == A.c && sameMat(A, transpose(A)); }
int isSkew(Mat A) { return A.r == A.c && sameMat(transpose(A), scale(-1, A)); }

void symSkewTwice(Mat A, Mat *S2, Mat *K2) {     /* 2A = (A + Aᵀ) + (A − Aᵀ)，先存兩倍避免分數 */
  Mat T = transpose(A);
  *S2 = add(A, T);                               /* 對稱部分的 2 倍 */
  *K2 = add(A, scale(-1, T));                    /* 反對稱部分的 2 倍 */
}

long long trace(Mat A) {                         /* 對角線元素的和（只對方陣定義） */
  long long t = 0;
  for (int i = 0; i < A.r; i++) t += A.a[i][i];
  return t;
}

/* ---------- 特殊矩陣 ---------- */
int isUpper(Mat A) {                             /* 對角線以下全是 0 */
  for (int i = 0; i < A.r; i++)
    for (int j = 0; j < i; j++)
      if (A.a[i][j] != 0) return 0;
  return 1;
}

int isLower(Mat A) { return isUpper(transpose(A)); }

int nilpotentIndex(Mat A) {                      /* 最小的 k 使 A^k = 0；n×n 冪零時 k ≤ n，找不到回傳 0 */
  Mat P = A;
  for (int k = 1; k <= A.r; k++) {
    if (isZeroMat(P)) return k;
    P = mulInner(P, A);
  }
  return 0;
}

int isIdempotent(Mat A) { return sameMat(mulInner(A, A), A); }

/* ---------- 矩陣多項式：Horner 法 ---------- */
Mat polyEval(const long long *coef, int deg, Mat A) {   /* coef[0] + coef[1]A + … + coef[deg]A^deg */
  Mat P = scale(coef[deg], identity(A.r));
  for (int t = deg - 1; t >= 0; t--)
    P = add(mulInner(P, A), scale(coef[t], identity(A.r)));   /* P ← P·A + coef[t]·I */
  return P;
}

Mat power(Mat A, int e) {
  Mat P = identity(A.r);
  while (e-- > 0) P = mulInner(P, A);
  return P;
}

/* ---------- 運算次數 ---------- */
long long mulCost(long long m, long long n, long long p) {   /* m×n 乘 n×p：mp 格，每格 n 次乘法 */
  return m * n * p;
}

long long chainLeft(long long d0, long long d1, long long d2, long long d3) {    /* (AB)C */
  return mulCost(d0, d1, d2) + mulCost(d0, d2, d3);
}

long long chainRight(long long d0, long long d1, long long d2, long long d3) {   /* A(BC) */
  return mulCost(d1, d2, d3) + mulCost(d0, d1, d3);
}

/* ====================================================================== */
static int fails = 0;
static void expect(const char *what, int ok) {
  printf("%-52s %s\n", what, ok ? "ok" : "FAIL");
  if (!ok) fails++;
}

int main(void) {
  /* 動畫的示範：3×3 乘 3×3 與 2×4 乘 4×2 */
  int a3[] = {1, 2, 0,  0, 1, 3,  2, -1, 1};
  int b3[] = {2, 1, 0,  1, 0, 1,  0, 2, 1};
  Mat A = load(3, 3, a3), B = load(3, 3, b3);
  mulCount = 0; Mat C1 = mulInner(A, B);  long long c1 = mulCount;
  mulCount = 0; Mat C2 = mulColumn(A, B); long long c2 = mulCount;
  mulCount = 0; Mat C3 = mulOuter(A, B);  long long c3 = mulCount;
  printMat("A", A); printMat("B", B); printMat("AB", C1);
  expect("三種觀點結果相同", sameMat(C1, C2) && sameMat(C2, C3));
  expect("三種觀點都做 mnp = 27 次乘法", c1 == 27 && c2 == 27 && c3 == 27);
  Mat BA = mulInner(B, A);
  printMat("BA", BA);
  expect("示範矩陣 AB != BA", !sameMat(C1, BA));
  expect("tr(AB) = tr(BA)", trace(C1) == trace(BA));
  printf("tr(AB) = %lld, tr(A)tr(B) = %lld\n", trace(C1), trace(A) * trace(B));

  int p24[] = {1, 0, 2, -1,  3, 1, 0, 2};
  int q42[] = {2, 1,  0, 3,  1, -1,  4, 0};
  Mat P = load(2, 4, p24), Q = load(4, 2, q42);
  mulCount = 0; Mat PQ = mulOuter(P, Q);
  printMat("PQ (2x4 * 4x2)", PQ);
  expect("2x4 * 4x2 做 2*4*2 = 16 次乘法", mulCount == 16);
  Mat QP = mulInner(Q, P);
  printMat("QP (4x2 * 2x4)", QP);
  expect("tr(PQ) = tr(QP)（大小不同也成立）", trace(PQ) == trace(QP));

  /* 不可交換、AB = 0、消去律 */
  int x2[] = {1, 1,  0, 0}, y2[] = {1, 0,  1, 0};
  Mat X = load(2, 2, x2), Y = load(2, 2, y2);
  printMat("XY", mulInner(X, Y)); printMat("YX", mulInner(Y, X));
  int z1[] = {1, 1,  1, 1}, z2[] = {1, -1,  -1, 1};
  Mat Z1 = load(2, 2, z1), Z2 = load(2, 2, z2);
  expect("[1 1;1 1][1 -1;-1 1] = 0", isZeroMat(mulInner(Z1, Z2)));
  int f2a[] = {1, 1,  2, 2}, f2b[] = {1, 0,  -1, 0};          /* 圖：AB = 0 但 BA != 0 */
  Mat F2A = load(2, 2, f2a), F2B = load(2, 2, f2b);
  expect("[1 1;2 2][1 0;-1 0] = 0", isZeroMat(mulInner(F2A, F2B)));
  printMat("BA（圖）", mulInner(F2B, F2A));
  int n2[] = {0, 1,  0, 0};
  Mat N2 = load(2, 2, n2);
  expect("N = [0 1;0 0] 不是 0 但 N^2 = 0", !isZeroMat(N2) && isZeroMat(mulInner(N2, N2)));
  int cb[] = {1, 2,  3, 4}, cc[] = {2, 3,  2, 3};    /* A = [1 1;1 1]：AB = AC 但 B != C */
  Mat CB = load(2, 2, cb), CC = load(2, 2, cc);
  printMat("Z1*CB", mulInner(Z1, CB)); printMat("Z1*CC", mulInner(Z1, CC));
  expect("消去律不成立：Z1*CB = Z1*CC 但 CB != CC", sameMat(mulInner(Z1, CB), mulInner(Z1, CC)) && !sameMat(CB, CC));
  /* (A + B)^2 展開 */
  Mat S = add(A, B);
  Mat lhs = mulInner(S, S);
  Mat rhs = add(add(mulInner(A, A), scale(2, mulInner(A, B))), mulInner(B, B));
  Mat rhs2 = add(add(mulInner(A, A), add(mulInner(A, B), mulInner(B, A))), mulInner(B, B));
  expect("(A+B)^2 != A^2 + 2AB + B^2", !sameMat(lhs, rhs));
  expect("(A+B)^2 = A^2 + AB + BA + B^2", sameMat(lhs, rhs2));

  /* 轉置 */
  expect("(AB)^T = B^T A^T", sameMat(transpose(C1), mulInner(transpose(B), transpose(A))));
  expect("(AB)^T != A^T B^T（這個例子）", !sameMat(transpose(C1), mulInner(transpose(A), transpose(B))));
  expect("(PQ)^T = Q^T P^T（非方陣）", sameMat(transpose(PQ), mulInner(transpose(Q), transpose(P))));
  expect("P^T P 對稱（4x4）", isSymmetric(mulInner(transpose(P), P)));
  expect("P P^T 對稱（2x2）", isSymmetric(mulInner(P, transpose(P))));
  printMat("P^T P", mulInner(transpose(P), P)); printMat("P P^T", mulInner(P, transpose(P)));
  long long sq = 0;
  for (int i = 0; i < P.r; i++) for (int j = 0; j < P.c; j++) sq += P.a[i][j] * P.a[i][j];
  expect("tr(P^T P) = 所有元素平方和", trace(mulInner(transpose(P), P)) == sq);

  /* 對稱 + 反對稱分解（本頁例子） */
  int d3[] = {1, 4, -2,  0, 3, 5,  6, -1, 2};
  Mat D = load(3, 3, d3), S2, K2;
  symSkewTwice(D, &S2, &K2);
  printMat("2S", S2); printMat("2K", K2);
  expect("2S 對稱、2K 反對稱、2S + 2K = 2A", isSymmetric(S2) && isSkew(K2) && sameMat(add(S2, K2), scale(2, D)));
  int k3[] = {0, 2, -1,  -2, 0, 4,  1, -4, 0};
  Mat Ks = load(3, 3, k3);
  expect("反對稱矩陣對角線為 0、tr = 0", isSkew(Ks) && trace(Ks) == 0);
  /* 對稱乘對稱不一定對稱 */
  int s1[] = {1, 2,  2, 3}, s2[] = {0, 1,  1, 0};
  Mat Sa = load(2, 2, s1), Sb = load(2, 2, s2);
  printMat("SaSb", mulInner(Sa, Sb));
  expect("對稱 x 對稱不一定對稱", !isSymmetric(mulInner(Sa, Sb)));

  /* 分塊乘法：4x4 拆成 2x2 區塊，逐塊相乘結果相同 */
  int m4[] = {1, 2, 0, 1,  0, 1, 1, 0,  2, 0, 1, 1,  1, 1, 0, 2};
  int n4[] = {1, 0, 2, 1,  0, 1, 1, 0,  1, 1, 0, 2,  2, 0, 1, 1};
  Mat M4 = load(4, 4, m4), N4 = load(4, 4, n4), full = mulInner(M4, N4), blk = zeros(4, 4);
  for (int bi = 0; bi < 2; bi++)
    for (int bj = 0; bj < 2; bj++)
      for (int bk = 0; bk < 2; bk++) {
        Mat X1 = zeros(2, 2), Y1 = zeros(2, 2);
        for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) {
          X1.a[i][j] = M4.a[2 * bi + i][2 * bk + j];
          Y1.a[i][j] = N4.a[2 * bk + i][2 * bj + j];
        }
        Mat XY = mulInner(X1, Y1);
        for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) blk.a[2 * bi + i][2 * bj + j] += XY.a[i][j];
      }
  expect("分塊乘法 = 一般乘法", sameMat(full, blk));
  printMat("M4*N4", full);

  /* 三角矩陣 */
  int l1[] = {1, 0, 0,  2, 3, 0,  -1, 4, 2}, l2[] = {2, 0, 0,  1, -1, 0,  3, 5, 1};
  Mat L1 = load(3, 3, l1), L2 = load(3, 3, l2), LL = mulInner(L1, L2);
  printMat("L1*L2", LL);
  expect("下三角 x 下三角 = 下三角", isLower(LL));
  expect("對角線 = 對角線相乘", LL.a[0][0] == 2 && LL.a[1][1] == -3 && LL.a[2][2] == 2);
  expect("L^T 是上三角", isUpper(transpose(L1)));

  /* 冪零與冪等 */
  int n3[] = {0, 1, 2,  0, 0, 3,  0, 0, 0};
  Mat N3 = load(3, 3, n3);
  printf("嚴格上三角 N3 的冪零指數 = %d\n", nilpotentIndex(N3));
  expect("嚴格上三角 3x3：N^3 = 0", nilpotentIndex(N3) == 3);
  Mat INv = add(identity(3), add(N3, mulInner(N3, N3)));       /* I + N + N^2 */
  expect("(I - N)(I + N + N^2) = I", sameMat(mulInner(add(identity(3), scale(-1, N3)), INv), identity(3)));
  int e2[] = {1, 1,  0, 0};
  Mat E2 = load(2, 2, e2);
  expect("[1 1;0 0] 冪等", isIdempotent(E2));
  expect("I - P 也冪等", isIdempotent(add(identity(2), scale(-1, E2))));
  expect("P(I - P) = 0", isZeroMat(mulInner(E2, add(identity(2), scale(-1, E2)))));
  printf("tr([1 1;0 0]) = %lld（冪等矩陣 tr = rank）\n", trace(E2));

  /* 矩陣多項式：A = [1 2; 3 4]，p(x) = x^2 - 5x - 2 → p(A) = 0 */
  int pa[] = {1, 2,  3, 4};
  Mat PA = load(2, 2, pa);
  long long pc[] = {-2, -5, 1};
  printMat("p(A) = A^2 - 5A - 2I", polyEval(pc, 2, PA));
  expect("p(A) = 0（x^2 - (tr)x + det）", isZeroMat(polyEval(pc, 2, PA)));
  long long qc[] = {3, 0, -2, 1};                                /* x^3 - 2x^2 + 3 */
  Mat q1 = polyEval(qc, 3, PA);
  Mat q2 = add(add(power(PA, 3), scale(-2, power(PA, 2))), scale(3, identity(2)));
  printMat("q(A) = A^3 - 2A^2 + 3I", q1);
  expect("Horner = 直接展開", sameMat(q1, q2));
  int rot[] = {0, -1,  1, 0};
  Mat R = load(2, 2, rot);
  expect("[0 -1;1 0]^2 = -I", sameMat(mulInner(R, R), scale(-1, identity(2))));
  int r2[] = {2, -5,  1, -2};                                     /* a = 2, b = -5, c = 1: a^2 + bc = -1 */
  expect("[2 -5;1 -2]^2 = -I", sameMat(mulInner(load(2, 2, r2), load(2, 2, r2)), scale(-1, identity(2))));
  /* (x - 1)(x - 2) 因式分解可以直接代入 */
  Mat f1 = mulInner(add(PA, scale(-1, identity(2))), add(PA, scale(-2, identity(2))));
  long long fc[] = {2, -3, 1};
  expect("(A - I)(A - 2I) = A^2 - 3A + 2I", sameMat(f1, polyEval(fc, 2, PA)));

  /* 運算次數：連乘的順序 */
  printf("10x30 * 30x5 * 5x60：(AB)C = %lld，A(BC) = %lld\n", chainLeft(10, 30, 5, 60), chainRight(10, 30, 5, 60));
  expect("(AB)C = 4500", chainLeft(10, 30, 5, 60) == 4500);
  expect("A(BC) = 27000", chainRight(10, 30, 5, 60) == 27000);

  /* 旋轉 90° 與對 x 軸鏡射：順序不同結果不同 */
  int rr[] = {0, -1,  1, 0}, ff[] = {1, 0,  0, -1};
  Mat RR = load(2, 2, rr), FF = load(2, 2, ff);
  printMat("R*F（先鏡射再旋轉）", mulInner(RR, FF)); printMat("F*R（先旋轉再鏡射）", mulInner(FF, RR));
  expect("RF != FR", !sameMat(mulInner(RR, FF), mulInner(FF, RR)));

  /* ===== 練習題驗算 ===== */
  /* 01：2x3、3x4、4x2 兩種括號 */
  printf("Q01 (AB)C = %lld，A(BC) = %lld\n", chainLeft(2, 3, 4, 2), chainRight(2, 3, 4, 2));
  /* 04：X = [1 1;0 0]、Y = [1 0;1 0] 的反例 */
  printMat("Q04 (XY)^T", transpose(mulInner(X, Y))); printMat("Q04 X^T Y^T", mulInner(transpose(X), transpose(Y)));
  printMat("Q04 (XY)^2", power(mulInner(X, Y), 2)); printMat("Q04 X^2 Y^2", mulInner(power(X, 2), power(Y, 2)));
  /* 02：A = [1 2;3 4]、B = [0 1;1 0] */
  int q2b[] = {0, 1,  1, 0};
  printMat("Q02 AB", mulInner(PA, load(2, 2, q2b))); printMat("Q02 BA", mulInner(load(2, 2, q2b), PA));
  /* 03：A = [1 2 0;0 1 3]、x = (2, -1, 1) */
  int q3a[] = {1, 2, 0,  0, 1, 3}, q3x[] = {2, -1, 1};
  printMat("Q03 Ax", mulColumn(load(2, 3, q3a), load(3, 1, q3x)));
  /* 05：A = [1 2;2 4]，B = [2s 2t; -s -t] */
  int q5a[] = {1, 2,  2, 4}, q5b[] = {2, 0,  -1, 0};
  expect("Q05 AB = 0", isZeroMat(mulInner(load(2, 2, q5a), load(2, 2, q5b))));
  printMat("Q05 BA", mulInner(load(2, 2, q5b), load(2, 2, q5a)));
  /* 07：M = [I 0; C I]，M^5 = [I 0; 5C I] */
  int q7[] = {1, 0, 0, 0,  0, 1, 0, 0,  2, 1, 1, 0,  -1, 3, 0, 1};
  printMat("Q07 M^5", power(load(4, 4, q7), 5));
  /* 08：20x40, 40x5, 5x30；u v^T w，n = 1000 */
  printf("Q08 (AB)C = %lld，A(BC) = %lld\n", chainLeft(20, 40, 5, 30), chainRight(20, 40, 5, 30));
  printf("Q08 (u v^T) w = %lld，u (v^T w) = %lld\n", mulCost(1000, 1, 1000) + mulCost(1000, 1000, 1), mulCost(1, 1000, 1) + mulCost(1000, 1, 1));
  /* 12：A = 2I + N，A^5 */
  int q12[] = {2, 1, 0,  0, 2, 1,  0, 0, 2};
  printMat("Q12 A^5", power(load(3, 3, q12), 5));
  /* 09：(A) A^2 = A 且可逆 ⇒ A = I；(C) A^2 = 0 不推 A = 0 已由 N2 驗證 */
  /* 06：A = [2 -1 3;5 0 1;-1 7 4] 的對稱＋反對稱分解 */
  int q6[] = {2, -1, 3,  5, 0, 1,  -1, 7, 4};
  Mat Q6 = load(3, 3, q6), Q6S, Q6K;
  symSkewTwice(Q6, &Q6S, &Q6K);
  printMat("Q06 2S", Q6S); printMat("Q06 2K", Q6K);

  printf("%s\n", fails ? "SOME CHECKS FAILED" : "all checks ok");
  return fails != 0;
}
