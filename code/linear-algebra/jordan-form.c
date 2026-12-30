/* Jordan Canonical Form（Jordan 標準式）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出
   內容：特徵多項式與整數特徵值 → 每個 λ 的 rank(A − λI)^k → 各大小 block 的個數 → 組出 J、最小多項式
         → 廣義特徵向量鏈與 P（驗證 P⁻¹AP = J）→ J_k(λ)^m 的二項式公式 */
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
int feq(Frac x, Frac y) { return x.n == y.n && x.d == y.d; }

#define MAXN 4
int n;                                         /* 矩陣大小：2～4 */
typedef Frac Mat[MAXN][MAXN];

void matCopy(Mat A, Mat B) {                   /* B = A */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) B[i][j] = A[i][j];
}
void matMul(Mat X, Mat Y, Mat Z) {             /* Z = XY（Z 可以和 X、Y 是同一個） */
  Mat T;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      T[i][j] = frac(0, 1);
      for (int k = 0; k < n; k++) T[i][j] = fadd(T[i][j], fmul(X[i][k], Y[k][j]));
    }
  matCopy(T, Z);
}
void shift(Mat A, Frac lam, Mat B) {           /* B = A − λI */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) B[i][j] = (i == j) ? fsub(A[i][j], lam) : A[i][j];
}

int rankOf(Mat A) {                            /* 列梯形化數 pivot（不改 A） */
  Mat M;
  matCopy(A, M);
  int r = 0;
  for (int c = 0; c < n && r < n; c++) {
    int p = r;
    while (p < n && isZero(M[p][c])) p++;
    if (p == n) continue;                      /* 這一行沒有 pivot */
    for (int j = 0; j < n; j++) { Frac t = M[r][j]; M[r][j] = M[p][j]; M[p][j] = t; }
    for (int i = r + 1; i < n; i++) {
      Frac f = fdiv(M[i][c], M[r][c]);
      for (int j = 0; j < n; j++) M[i][j] = fsub(M[i][j], fmul(f, M[r][j]));
    }
    r++;
  }
  return r;
}

/* ---------- 特徵多項式 det(xI − A)：Faddeev–LeVerrier，c[k] 是 x^k 的係數 ---------- */
void charPoly(Mat A, Frac c[]) {
  Mat M, T;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) M[i][j] = frac(0, 1);
  c[n] = frac(1, 1);
  for (int k = 1; k <= n; k++) {               /* M_k = A·M_{k−1} + c_{n−k+1}·I，c_{n−k} = −tr(A·M_k)/k */
    matMul(A, M, M);
    for (int i = 0; i < n; i++) M[i][i] = fadd(M[i][i], c[n - k + 1]);
    matMul(A, M, T);
    Frac tr = frac(0, 1);
    for (int i = 0; i < n; i++) tr = fadd(tr, T[i][i]);
    c[n - k] = fdiv(tr, frac(-k, 1));
  }
}

int intEigen(Frac c[], long long lam[], int mult[]) {   /* 整數根與重數；全是整數根時回傳相異根個數，否則回傳 −1 */
  Frac p[MAXN + 1];
  int deg = n, cnt = 0;
  for (int k = 0; k <= n; k++) p[k] = c[k];
  while (deg > 0) {
    long long a0 = p[0].n < 0 ? -p[0].n : p[0].n, root = 0;
    int ok = isZero(p[0]);                     /* 常數項 0：x = 0 是根 */
    for (long long q = 1; !ok && q <= a0; q++) {
      if (a0 % q) continue;                    /* 整數根一定整除常數項 */
      for (int s = -1; s <= 1 && !ok; s += 2) {
        Frac v = frac(0, 1);
        for (int k = deg; k >= 0; k--) v = fadd(fmul(v, frac(s * q, 1)), p[k]);
        if (isZero(v)) { ok = 1; root = s * q; }
      }
    }
    if (!ok) return -1;                        /* 剩下的因式沒有整數根 */
    Frac q[MAXN + 1], carry = frac(0, 1);      /* 綜合除法：除掉 (x − root) */
    for (int k = deg; k >= 1; k--) { carry = fadd(fmul(carry, frac(root, 1)), p[k]); q[k - 1] = carry; }
    for (int k = 0; k < deg; k++) p[k] = q[k];
    deg--;
    int t = 0;
    while (t < cnt && lam[t] != root) t++;
    if (t == cnt) { lam[cnt] = root; mult[cnt] = 0; cnt++; }
    mult[t]++;                                 /* 同一個根再除一次：重數加 1 */
  }
  return cnt;
}

/* ---------- Jordan 結構：由 rank(A − λI)^k 算出每種大小的 block 有幾個 ---------- */
int jordanStructure(Mat A, Frac lam, int alg, int blocks[]) {   /* blocks[k] = 大小剛好 k 的 block 數；回傳最大 block */
  Mat B, P;
  int r[MAXN + 2], k = 0;
  shift(A, lam, B);                            /* B = A − λI */
  r[0] = n;                                    /* (A − λI)^0 = I，rank n */
  matCopy(B, P);
  do {
    k++;
    r[k] = rankOf(P);                          /* r[k] = rank(A − λI)^k */
    matMul(P, B, P);
  } while (r[k] != n - alg);                   /* 降到 n − 代數重數 就不會再降 */
  r[k + 1] = r[k];
  for (int s = 1; s <= k; s++)                 /* 大小 ≥ s 的個數 = r[s−1] − r[s]，相減得剛好 s */
    blocks[s] = (r[s - 1] - r[s]) - (r[s] - r[s + 1]);
  return k;                                    /* 最大 block = 最小多項式中 (x − λ) 的次方 */
}

void buildJordan(int cnt, long long lam[], int blocks[][MAXN + 1], int top[], Mat J) {   /* 依 λ、block 由大到小排成 J */
  int pos = 0;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) J[i][j] = frac(0, 1);
  for (int t = 0; t < cnt; t++)
    for (int s = top[t]; s >= 1; s--)
      for (int b = 0; b < blocks[t][s]; b++) {
        for (int i = 0; i < s; i++) {
          J[pos + i][pos + i] = frac(lam[t], 1);             /* 對角線放 λ */
          if (i + 1 < s) J[pos + i][pos + i + 1] = frac(1, 1);   /* 正上方一條 1 */
        }
        pos += s;
      }
}

int jordanForm(Mat A, Mat J, long long lam[], int mult[], int top[], int blocks[][MAXN + 1]) {   /* 回傳相異特徵值個數 */
  Frac c[MAXN + 1];
  charPoly(A, c);                              /* det(xI − A) */
  int cnt = intEigen(c, lam, mult);            /* 特徵值與代數重數 */
  if (cnt < 0) return -1;                      /* 有非整數特徵值：這裡不處理 */
  for (int t = 0; t < cnt; t++)                /* 每個 λ 分開算，互不影響 */
    top[t] = jordanStructure(A, frac(lam[t], 1), mult[t], blocks[t]);
  buildJordan(cnt, lam, blocks, top, J);       /* 每個 λ 的 block 由大到小排上對角線 */
  return cnt;
}

/* ---------- 廣義特徵向量鏈：v → (A − λI)v → … → 特徵向量 ---------- */
int nullBasis(Mat B, Frac basis[][MAXN]) {     /* N(B) 的一組基底（RREF 的自由變數），回傳維度 */
  Mat R;
  int piv[MAXN], r = 0, d = 0;
  matCopy(B, R);
  for (int c = 0; c < n && r < n; c++) {
    int p = r;
    while (p < n && isZero(R[p][c])) p++;
    if (p == n) continue;
    for (int j = 0; j < n; j++) { Frac t = R[r][j]; R[r][j] = R[p][j]; R[p][j] = t; }
    Frac pv = R[r][c];
    for (int j = 0; j < n; j++) R[r][j] = fdiv(R[r][j], pv);
    for (int i = 0; i < n; i++)
      if (i != r && !isZero(R[i][c])) {
        Frac f = R[i][c];
        for (int j = 0; j < n; j++) R[i][j] = fsub(R[i][j], fmul(f, R[r][j]));
      }
    piv[r++] = c;
  }
  for (int f = 0; f < n; f++) {
    int isPiv = 0;
    for (int i = 0; i < r; i++) if (piv[i] == f) isPiv = 1;
    if (isPiv) continue;
    for (int j = 0; j < n; j++) basis[d][j] = frac(j == f ? 1 : 0, 1);   /* 自由變數 x_f = 1 */
    for (int i = 0; i < r; i++) basis[d][piv[i]] = fsub(frac(0, 1), R[i][f]);
    d++;
  }
  return d;
}

void matVec(Mat B, Frac v[], Frac w[]) {       /* w = Bv */
  for (int i = 0; i < n; i++) {
    w[i] = frac(0, 1);
    for (int j = 0; j < n; j++) w[i] = fadd(w[i], fmul(B[i][j], v[j]));
  }
}

int independent(Frac cols[][MAXN], int m) {    /* cols[0..m−1] 線性獨立回傳 1 */
  Mat M;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) M[i][j] = (j < m) ? cols[j][i] : frac(0, 1);
  return rankOf(M) == m;
}

int jordanChains(Mat A, Frac lam, int top, int blocks[], Frac cols[][MAXN], int start) {   /* 把 λ 的鏈依序填進 P 的行 cols[] */
  Mat B, Bk;
  Frac cand[MAXN][MAXN];
  int m = start;
  shift(A, lam, B);
  for (int s = top; s >= 1; s--) {             /* 長的鏈先選 */
    matCopy(B, Bk);
    for (int t = 1; t < s; t++) matMul(Bk, B, Bk);   /* Bk = (A − λI)^s */
    int d = nullBasis(Bk, cand), got = 0;
    for (int c = 0; c < d && got < blocks[s]; c++) {
      Frac chain[MAXN][MAXN];
      for (int j = 0; j < n; j++) chain[s - 1][j] = cand[c][j];   /* 鏈頂 v：(A − λI)^s v = 0 */
      for (int t = s - 1; t >= 1; t--) matVec(B, chain[t], chain[t - 1]);   /* 往下乘 (A − λI) */
      for (int t = 0; t < s; t++)
        for (int j = 0; j < n; j++) cols[m + t][j] = chain[t][j];
      if (!independent(cols, m + s)) continue;   /* 鏈底是 0 或和已選的相依：換下一個候選 */
      m += s;
      got++;
    }
  }
  return m;                                    /* 下一個空的行 */
}

/* ---------- 應用：J_k(λ)^m 的二項式展開 ---------- */
long long binom(long long m, int j) {          /* C(m, j)，j > m 時是 0 */
  long long c = 1;
  if (j > m) return 0;
  for (int i = 0; i < j; i++) c = c * (m - i) / (i + 1);
  return c;
}

void jordanBlockPow(long long lam, int k, long long m, long long R[MAXN][MAXN]) {   /* R = J_k(λ)^m */
  for (int i = 0; i < k; i++)
    for (int j = 0; j < k; j++) {
      int d = j - i;                           /* 第 d 條上對角線來自 N^d 項 */
      long long p = 1;
      if (d < 0 || d > m) { R[i][j] = 0; continue; }
      for (long long t = 0; t < m - d; t++) p *= lam;   /* λ^(m−d) */
      R[i][j] = binom(m, d) * p;               /* (λI + N)^m = Σ C(m, d) λ^(m−d) N^d */
    }
}

/* =================================================================== */
void printMat(const char *name, Mat M) {
  printf("%s =\n", name);
  for (int i = 0; i < n; i++) {
    printf("  [");
    for (int j = 0; j < n; j++) {
      if (M[i][j].d == 1) printf(" %4lld", M[i][j].n);
      else printf(" %lld/%lld", M[i][j].n, M[i][j].d);
    }
    printf(" ]\n");
  }
}

int inverse(Mat P, Mat Q) {                    /* [P | I] → [I | P⁻¹]，不可逆回傳 0 */
  Frac M[MAXN][2 * MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < 2 * n; j++) M[i][j] = (j < n) ? P[i][j] : frac(j - n == i ? 1 : 0, 1);
  for (int c = 0; c < n; c++) {
    int p = c;
    while (p < n && isZero(M[p][c])) p++;
    if (p == n) return 0;
    for (int j = 0; j < 2 * n; j++) { Frac t = M[c][j]; M[c][j] = M[p][j]; M[p][j] = t; }
    Frac pv = M[c][c];
    for (int j = 0; j < 2 * n; j++) M[c][j] = fdiv(M[c][j], pv);
    for (int i = 0; i < n; i++)
      if (i != c && !isZero(M[i][c])) {
        Frac f = M[i][c];
        for (int j = 0; j < 2 * n; j++) M[i][j] = fsub(M[i][j], fmul(f, M[c][j]));
      }
  }
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) Q[i][j] = M[i][j + n];
  return 1;
}

int failures = 0;

void analyse(int size, const long long *a, const char *title) {
  Mat A, J, Pm, Pi, T;
  Frac c[MAXN + 1], cols[MAXN][MAXN];
  long long lam[MAXN];
  int mult[MAXN], blocks[MAXN][MAXN + 1] = { { 0 } }, top[MAXN];
  n = size;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) A[i][j] = frac(a[i * n + j], 1);
  printf("==== %s ====\n", title);
  printMat("A", A);
  charPoly(A, c);
  printf("det(xI − A) 的係數（由 x^n 到常數）：");
  for (int k = n; k >= 0; k--) printf(" %lld", c[k].n);
  printf("\n");
  int cnt = jordanForm(A, J, lam, mult, top, blocks);
  if (cnt < 0) { printf("有非整數的特徵值，略過\n\n"); return; }
  printf("最小多項式 m(x) =");
  for (int t = 0; t < cnt; t++) printf(" (x − %lld)^%d", lam[t], top[t]);
  printf("\n");
  for (int t = 0; t < cnt; t++) {
    printf("λ = %lld：代數重數 %d，blocks：", lam[t], mult[t]);
    for (int s = top[t]; s >= 1; s--) for (int b = 0; b < blocks[t][s]; b++) printf(" %d", s);
    printf("\n");
  }
  printMat("J", J);
  int m = 0;
  for (int t = 0; t < cnt; t++) m = jordanChains(A, frac(lam[t], 1), top[t], blocks[t], cols, m);
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) Pm[i][j] = cols[j][i];
  printMat("P（行 = 鏈，特徵向量在前）", Pm);
  if (m != n || !inverse(Pm, Pi)) { printf("P 不可逆！\n"); failures++; return; }
  matMul(Pi, A, T);
  matMul(T, Pm, T);
  int ok = 1;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) if (!feq(T[i][j], J[i][j])) ok = 0;
  printf("驗證 P⁻¹AP = J：%s\n\n", ok ? "正確" : "錯誤");
  if (!ok) failures++;
}

int main(void) {
  /* 2×2：二重根、只有一個特徵向量 */
  long long a1[] = { 3, 1, -1, 1 };
  analyse(2, a1, "2×2 不可對角化 [3 1; -1 1]");
  /* 3×3：一個 3×3 block */
  long long a2[] = { 2, 1, 0, 0, 2, 1, 0, 0, 2 };
  analyse(3, a2, "J3(2)");
  long long a3[] = { 1, 1, 0, -1, 3, 0, -1, 1, 2 };
  analyse(3, a3, "3×3 λ = 2 三重根，2 + 1");
  long long a4[] = { 2, 1, -1, -1, 4, -1, -2, 2, 1 };
  analyse(3, a4, "3×3 (x−1)(x−3)^2 可對角化");
  long long a5[] = { 1, 2, -1, -2, 5, -1, -2, 2, 1 };
  analyse(3, a5, "3×3 (x−1)(x−3)^2 不可對角化");
  long long a6[] = { 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0 };
  analyse(4, a6, "4×4 冪零 J4(0)");
  long long a7[] = { 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0 };
  analyse(4, a7, "4×4 冪零 J2 ⊕ J2");
  long long a8[] = { 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0 };
  analyse(4, a8, "4×4 冪零 J3 ⊕ J1");
  long long a9[] = { 5, 4, 2, 1, 0, 1, -1, -1, -1, -1, 3, 0, 1, 1, -1, 2 };
  analyse(4, a9, "4×4 混合");
  long long a10[] = { 1, 1, 0, 1 };
  analyse(2, a10, "[1 1; 0 1]");
  long long a12[] = { 1, 1, 0, -1, 1, 1, 0, 1, 1 };
  analyse(3, a12, "3×3 單一 block J3(1)");
  long long a13[] = { 3, 1, -1, 0, 2, 0, 1, 1, 1 };
  analyse(3, a13, "3×3 λ = 2，2 + 1（另一例）");
  long long a14[] = { 5, -1, 4, 1 };
  analyse(2, a14, "2×2 [5 -1; 4 1]");
  long long a15[] = { 0, 2, -2, 1, -1, 2, -1, 1, -1, 1, 0, 1, -1, 2, -2, 2 };
  analyse(4, a15, "4×4 λ = 1，2 + 2");
  long long a16[] = { 1, 1, 0, 0, 1, 0, 2, -1, 0, 0, 1, 0, -1, 2, -2, 2 };
  analyse(4, a16, "4×4 λ = 1，3 + 1");
  long long a17[] = { 1, 2, -2, 1, 0, 2, 0, 0, 3, -3, 5, -3, 5, -4, 4, -3 };
  analyse(4, a17, "4×4 λ = 2（2 + 1）與 −1");
  long long a11[] = { 0, -1, 1, 0 };
  analyse(2, a11, "旋轉（特徵值 ±i）");

  /* J_k(λ)^m 公式和直接連乘比對 */
  n = 3;
  Mat Jb, Pw;
  long long R[MAXN][MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) Jb[i][j] = frac(i == j ? 2 : (j == i + 1 ? 1 : 0), 1);
  matCopy(Jb, Pw);
  for (long long m = 2; m <= 8; m++) {
    matMul(Pw, Jb, Pw);
    jordanBlockPow(2, 3, m, R);
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) if (Pw[i][j].n != R[i][j] || Pw[i][j].d != 1) failures++;
  }
  jordanBlockPow(2, 3, 5, R);
  printf("J3(2)^5 = [%lld %lld %lld; %lld %lld %lld; %lld %lld %lld]\n", R[0][0], R[0][1], R[0][2], R[1][0], R[1][1], R[1][2], R[2][0], R[2][1], R[2][2]);
  printf("%s\n", failures ? "有錯誤" : "全部驗證通過");
  return failures != 0;
}
