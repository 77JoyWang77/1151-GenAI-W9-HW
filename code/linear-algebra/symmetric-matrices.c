/* Symmetric Matrices（對稱矩陣與譜定理）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出
   流程：檢查對稱 → 特徵值 → 每個特徵空間求基底 → 同一特徵空間內 Gram–Schmidt 正交化 →
         記下長度平方 s（單位化 = 除以 √s）→ 驗算 QᵀAQ = Λ → 譜分解 A = Σ λ q qᵀ、Rayleigh 商
   單位化會出現 √s，所以 Q 存成「整數向量 w 和 s = w·w」，Q 的第 j 行 = w_j / √s_j，全程分數精確計算 */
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

/* ---------- λ 的多項式：c[k] 是 λ^k 的係數 ---------- */
typedef struct { int deg; Frac c[MAXN + 1]; } Poly;

Poly pzero(void) {
  Poly p; p.deg = 0;
  for (int k = 0; k <= MAXN; k++) p.c[k] = frac(0, 1);
  return p;
}
Poly ptrim(Poly p) {                           /* 去掉最高次的 0 係數 */
  while (p.deg > 0 && isZero(p.c[p.deg])) p.deg--;
  return p;
}
Poly padd(Poly a, Poly b) {
  Poly r = pzero(); r.deg = a.deg > b.deg ? a.deg : b.deg;
  for (int k = 0; k <= r.deg; k++) r.c[k] = fadd(k <= a.deg ? a.c[k] : frac(0, 1), k <= b.deg ? b.c[k] : frac(0, 1));
  return ptrim(r);
}
Poly psub(Poly a, Poly b) {
  for (int k = 0; k <= b.deg; k++) b.c[k] = fneg(b.c[k]);
  return padd(a, b);
}
Poly pmul(Poly a, Poly b) {
  Poly r = pzero(); r.deg = a.deg + b.deg;
  for (int i = 0; i <= a.deg; i++)
    for (int j = 0; j <= b.deg; j++) r.c[i + j] = fadd(r.c[i + j], fmul(a.c[i], b.c[j]));
  return ptrim(r);
}
Frac peval(Poly p, Frac x) {                   /* Horner 法代入 λ = x */
  Frac s = frac(0, 1);
  for (int k = p.deg; k >= 0; k--) s = fadd(fmul(s, x), p.c[k]);
  return s;
}

/* ---------- 特徵多項式：把 det(A − λI) 當成 λ 的多項式展開 ---------- */
Poly entry(Frac A[MAXN][MAXN], int i, int j) {   /* A − λI 的 (i, j) 元素：對角線是 a_ii − λ */
  Poly p = pzero();
  p.c[0] = A[i][j];
  if (i == j) { p.deg = 1; p.c[1] = frac(-1, 1); }
  return p;
}

Poly charPoly(Frac A[MAXN][MAXN]) {           /* 回傳 det(A − λI) */
  if (n == 2)                                  /* (a − λ)(d − λ) − bc */
    return psub(pmul(entry(A, 0, 0), entry(A, 1, 1)), pmul(entry(A, 0, 1), entry(A, 1, 0)));
  Poly p = pzero();
  for (int j = 0; j < 3; j++) {                /* 沿第 1 列餘因子展開，符號 + − + */
    int c1 = (j == 0) ? 1 : 0, c2 = (j == 2) ? 1 : 2;   /* 刪掉第 1 列、第 j 行後剩下的兩行 */
    Poly minor = psub(pmul(entry(A, 1, c1), entry(A, 2, c2)), pmul(entry(A, 1, c2), entry(A, 2, c1)));
    Poly term = pmul(entry(A, 0, j), minor);
    p = (j == 1) ? psub(p, term) : padd(p, term);
  }
  return p;
}

/* ---------- 有理根定理：根若是 p/q（最簡），p 整除常數項、q 整除最高次係數 ---------- */
int rationalRoot(Poly p, Frac *root) {         /* 找到回傳 1，找不到（剩下無理根或複數根）回傳 0 */
  long long L = 1, a[MAXN + 1];
  for (int k = 0; k <= p.deg; k++) L = L / gcdll(L, p.c[k].d) * p.c[k].d;   /* 分母的最小公倍數 */
  for (int k = 0; k <= p.deg; k++) a[k] = p.c[k].n * (L / p.c[k].d);         /* 通分成整數係數 */
  if (a[0] == 0) { *root = frac(0, 1); return 1; }                            /* 常數項是 0：λ = 0 是根 */
  long long a0 = llabs(a[0]), an = llabs(a[p.deg]);
  for (long long q = 1; q <= an; q++) {
    if (an % q) continue;
    for (long long pp = 1; pp <= a0; pp++) {
      if (a0 % pp) continue;
      for (int s = 1; s >= -1; s -= 2) {       /* 先試 +p/q 再試 −p/q */
        Frac r = frac(s * pp, q);
        if (isZero(peval(p, r))) { *root = r; return 1; }
      }
    }
  }
  return 0;
}

Poly deflate(Poly p, Frac r) {                 /* 綜合除法：p(λ) = (λ − r)·q(λ)，回傳 q */
  Poly q = pzero(); q.deg = p.deg - 1;
  Frac carry = frac(0, 1);
  for (int k = p.deg; k >= 1; k--) {
    carry = fadd(fmul(carry, r), p.c[k]);
    q.c[k - 1] = carry;
  }
  return q;
}

int eigenvalues(Poly p, Frac lam[], int alg[], Poly *rest) {   /* 回傳相異特徵值個數 */
  int k = 0;
  Frac r;
  while (p.deg > 0 && rationalRoot(p, &r)) {
    if (k > 0 && feq(lam[k - 1], r)) alg[k - 1]++;   /* 同一個根再出現：代數重數 +1 */
    else { lam[k] = r; alg[k] = 1; k++; }
    p = deflate(p, r);
  }
  *rest = p;                                   /* rest.deg > 0：剩下的因式沒有有理根 */
  return k;
}

/* ---------- RREF：和高斯消去法同一套列運算 ---------- */
int rref(Frac B[MAXN][MAXN], int pivcol[]) {   /* 化成 RREF，回傳 rank；pivcol[i] 是第 i 個 pivot 所在的行 */
  int r = 0;
  for (int c = 0; c < n && r < n; c++) {
    int p = r;
    while (p < n && isZero(B[p][c])) p++;
    if (p == n) continue;                      /* 這一行沒有 pivot：對應自由變數 */
    for (int j = 0; j < n; j++) { Frac t = B[r][j]; B[r][j] = B[p][j]; B[p][j] = t; }
    Frac piv = B[r][c];
    for (int j = 0; j < n; j++) B[r][j] = fdiv(B[r][j], piv);
    for (int i = 0; i < n; i++)
      if (i != r && !isZero(B[i][c])) {
        Frac f = B[i][c];
        for (int j = 0; j < n; j++) B[i][j] = fsub(B[i][j], fmul(f, B[r][j]));
      }
    pivcol[r++] = c;
  }
  return r;
}

void toInteger(Frac v[MAXN]) {                 /* 把向量乘上正數倍，化成互質的整數（方向不變） */
  long long L = 1, g = 0;
  for (int j = 0; j < n; j++) L = L / gcdll(L, v[j].d) * v[j].d;
  for (int j = 0; j < n; j++) { v[j] = fmul(v[j], frac(L, 1)); g = g ? gcdll(g, v[j].n) : llabs(v[j].n); }
  if (g > 1) for (int j = 0; j < n; j++) v[j] = frac(v[j].n, g);
}

/* ---------- 特徵空間 = Null(A − λI)：每個自由變數給一個基底向量 ---------- */
int eigenspace(Frac A[MAXN][MAXN], Frac lam, Frac basis[MAXN][MAXN]) {   /* 回傳幾何重數 dim E_λ */
  Frac B[MAXN][MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) B[i][j] = (i == j) ? fsub(A[i][j], lam) : A[i][j];   /* B = A − λI */
  int pivcol[MAXN], isPiv[MAXN] = { 0 };
  int r = rref(B, pivcol);
  for (int i = 0; i < r; i++) isPiv[pivcol[i]] = 1;
  int dim = 0;
  for (int f = 0; f < n; f++) {
    if (isPiv[f]) continue;                    /* 只有自由變數那一行會產生基底向量 */
    for (int j = 0; j < n; j++) basis[dim][j] = frac(j == f, 1);   /* x_f = 1，其他自由變數 = 0 */
    for (int i = 0; i < r; i++) basis[dim][pivcol[i]] = fneg(B[i][f]);   /* pivot 變數 = −(那一列在第 f 行的數) */
    toInteger(basis[dim]);
    dim++;
  }
  return dim;                                  /* = n − rank(A − λI) */
}


/* ---------- 內積與矩陣乘向量 ---------- */
Frac dot(Frac x[MAXN], Frac y[MAXN]) {         /* x·y = Σ x_i y_i */
  Frac s = frac(0, 1);
  for (int i = 0; i < n; i++) s = fadd(s, fmul(x[i], y[i]));
  return s;
}
void matVec(Frac A[MAXN][MAXN], Frac x[MAXN], Frac y[MAXN]) {   /* y = Ax */
  for (int i = 0; i < n; i++) {
    y[i] = frac(0, 1);
    for (int j = 0; j < n; j++) y[i] = fadd(y[i], fmul(A[i][j], x[j]));
  }
}

int isSymmetric(Frac A[MAXN][MAXN]) {          /* Aᵀ = A：對角線兩側對稱位置相等 */
  for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
      if (!feq(A[i][j], A[j][i])) return 0;
  return 1;
}

/* ---------- 正交對角化：Q 的第 j 行 = w[j] / √s[j]，Λ 的第 j 個對角元素 = lam[j] ---------- */
int orthoDiag(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN]) {   /* 成功回傳 1 */
  Frac ev[MAXN], basis[MAXN][MAXN];
  int alg[MAXN], col = 0;
  Poly rest;
  if (!isSymmetric(A)) return 0;               /* 不對稱就不可能正交對角化 */
  int k = eigenvalues(charPoly(A), ev, alg, &rest);
  if (rest.deg > 0) return -1;                 /* 有無理特徵值：這裡只處理有理特徵值 */
  for (int t = 0; t < k; t++) {
    int g = eigenspace(A, ev[t], basis);       /* 對稱矩陣保證 g == alg[t]（譜定理） */
    for (int a = 0; a < g; a++, col++) {
      Frac v[MAXN];
      for (int i = 0; i < n; i++) v[i] = basis[a][i];
      for (int b = col - a; b < col; b++) {    /* Gram–Schmidt：只扣掉「同一個特徵空間」裡已做好的向量 */
        Frac c = fdiv(dot(basis[a], w[b]), s[b]);   /* 投影係數 (v·w_b)/(w_b·w_b) */
        for (int i = 0; i < n; i++) v[i] = fsub(v[i], fmul(c, w[b][i]));
      }
      toInteger(v);                            /* 只改長度不改方向，化成互質整數比較好看 */
      for (int i = 0; i < n; i++) w[col][i] = v[i];
      s[col] = dot(v, v);                      /* 長度平方：單位化就是除以 √s */
      lam[col] = ev[t];
    }
  }
  return 1;                                    /* 不同特徵空間的 w 自動正交，不用再做 */
}

int checkQtAQ(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN]) {   /* 驗算 QᵀAQ = Λ */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      Frac Aw[MAXN];
      matVec(A, w[j], Aw);
      Frac num = dot(w[i], Aw);                /* (QᵀAQ)_ij = w_iᵀ A w_j / √(s_i s_j) */
      if (i != j && (!isZero(num) || !isZero(dot(w[i], w[j])))) return 0;   /* 非對角是 0，而且各行互相正交 */
      if (i == j && !feq(fdiv(num, s[i]), lam[i])) return 0;                  /* 對角 = w_iᵀAw_i / s_i = λ_i */
    }
  return 1;
}

/* ---------- 譜分解：A = Σ λ_j q_j q_jᵀ，q_j q_jᵀ = w_j w_jᵀ / s_j 全是有理數 ---------- */
void projector(Frac w[MAXN], Frac s, Frac P[MAXN][MAXN]) {   /* P = q qᵀ：投影到 q 方向的矩陣 */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) P[i][j] = fdiv(fmul(w[i], w[j]), s);
}
void spectralSum(Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN], Frac S[MAXN][MAXN]) {   /* S = Σ λ_j q_j q_jᵀ */
  Frac P[MAXN][MAXN];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) S[i][j] = frac(0, 1);
  for (int t = 0; t < n; t++) {
    projector(w[t], s[t], P);
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) S[i][j] = fadd(S[i][j], fmul(lam[t], P[i][j]));
  }
}

/* ---------- Rayleigh 商：R(x) = xᵀAx / xᵀx，一定介於最小與最大特徵值之間 ---------- */
Frac rayleigh(Frac A[MAXN][MAXN], Frac x[MAXN]) {   /* x ≠ 0 */
  Frac Ax[MAXN];
  matVec(A, x, Ax);                            /* 先算 Ax */
  return fdiv(dot(x, Ax), dot(x, x));          /* xᵀ(Ax) / xᵀx */
}

/* ================= 以下是測試 ================= */
int failures = 0;

void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n); else printf("%lld/%lld", x.n, x.d);
}

void analyze(const char *name, int size, long long M[MAXN][MAXN], long long den) {
  Frac A[MAXN][MAXN], w[MAXN][MAXN], s[MAXN], lam[MAXN], S[MAXN][MAXN];
  n = size;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) A[i][j] = frac(M[i][j], den);
  printf("== %s ==\n", name);
  int r = orthoDiag(A, w, s, lam);
  if (r == 0) { printf("  not symmetric\n"); return; }
  if (r < 0) { printf("  irrational eigenvalues\n"); return; }
  for (int j = 0; j < n; j++) {
    printf("  lambda = "); printFrac(lam[j]); printf(", w = (");
    for (int i = 0; i < n; i++) { printFrac(w[j][i]); printf(i + 1 < n ? ", " : ")"); }
    printf(", s = "); printFrac(s[j]); printf("\n");
  }
  if (!checkQtAQ(A, w, s, lam)) { printf("  [QtAQ != Lambda]\n"); failures++; }
  spectralSum(w, s, lam, S);
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (!feq(S[i][j], A[i][j])) { printf("  [spectral sum != A]\n"); failures++; i = j = n; }
  /* Rayleigh 商：在每個 q_j 上等於 λ_j；隨便取幾個向量都夾在 λ_min、λ_max 之間 */
  Frac lo = lam[0], hi = lam[0];
  for (int j = 0; j < n; j++) {
    if (!feq(rayleigh(A, w[j]), lam[j])) { printf("  [R(q) != lambda]\n"); failures++; }
    if (fsub(lam[j], lo).n < 0) lo = lam[j];
    if (fsub(lam[j], hi).n > 0) hi = lam[j];
  }
  for (int a = -2; a <= 2; a++)
    for (int b = -2; b <= 2; b++)
      for (int c = -2; c <= 2; c++) {
        Frac x[MAXN] = { frac(a, 1), frac(b, 1), frac(c, 1) };
        if (n == 2 && c != 0) continue;
        if (isZero(dot(x, x))) continue;
        Frac R = rayleigh(A, x);
        if (fsub(R, lo).n < 0 || fsub(hi, R).n < 0) { printf("  [Rayleigh out of range]\n"); failures++; }
      }
  printf("  QtAQ = Lambda, spectral sum = A, Rayleigh in [");
  printFrac(lo); printf(", "); printFrac(hi); printf("]\n");
}

int main(void) {
  long long rep[MAXN][MAXN] = { { 1, 2, 2 }, { 2, 1, 2 }, { 2, 2, 1 } };          /* 頁面主例：5、−1（二重） */
  long long q123[MAXN][MAXN] = { { 1, -1, 2 }, { -1, 1, 2 }, { 2, 2, 2 } };       /* ncu-112-math-20：相異特徵值 */
  long long ex2[MAXN][MAXN] = { { 2, 1 }, { 1, 2 } };                             /* 譜分解例子：3、1 */
  long long ell[MAXN][MAXN] = { { 5, 2 }, { 2, 2 } };                             /* 橢圓例子：6、1 */
  long long q97[MAXN][MAXN] = { { 6, 12 }, { 12, -1 } };                          /* nycu-114-math-8 二次式 */
  long long q113[MAXN][MAXN] = { { 3, 4 }, { 4, 9 } };                            /* ncu-111-math-20 */
  long long orth[MAXN][MAXN] = { { 1, 1, 0 }, { 1, 1, 0 }, { 0, 0, 2 } };         /* 重根但 RREF 基底已正交 */
  long long q210[MAXN][MAXN] = { { 5, -2, -4 }, { -2, 8, -2 }, { -4, -2, 5 } };   /* 原創題 */
  long long q211[MAXN][MAXN] = { { 5, 4 }, { 4, 5 } };
  long long q215[MAXN][MAXN] = { { 2, 1, 1 }, { 1, 2, 1 }, { 1, 1, 2 } };
  long long nonsym[MAXN][MAXN] = { { 4, 1 }, { 2, 3 } };
  long long fib[MAXN][MAXN] = { { 1, 1 }, { 1, 0 } };
  long long scal[MAXN][MAXN] = { { 2, 0, 0 }, { 0, 2, 0 }, { 0, 0, 2 } };
  analyze("repeated root [1 2 2; 2 1 2; 2 2 1]", 3, rep, 1);
  analyze("ncu-112-math-20", 3, q123, 1);
  analyze("[2 1; 1 2]", 2, ex2, 1);
  analyze("[5 2; 2 2]", 2, ell, 1);
  analyze("nycu-114-math-8 [6 12; 12 -1]", 2, q97, 1);
  analyze("ncu-111-math-20 [3 4; 4 9]", 2, q113, 1);
  analyze("already orthogonal basis", 3, orth, 1);
  analyze("la-symmetric-matrices-04", 3, q210, 1);
  analyze("la-symmetric-matrices-05", 2, q211, 1);
  analyze("la-symmetric-matrices-09", 3, q215, 1);
  analyze("2I", 3, scal, 1);
  analyze("half [1 2 2; 2 1 2; 2 2 1]/2", 3, rep, 2);
  analyze("non-symmetric", 2, nonsym, 1);
  analyze("fibonacci", 2, fib, 1);
  printf("%s (%d failures)\n", failures ? "FAILED" : "ALL OK", failures);
  return failures != 0;
}
