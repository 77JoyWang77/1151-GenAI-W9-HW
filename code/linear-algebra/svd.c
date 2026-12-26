/* Singular Value Decomposition（奇異值分解）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出
   流程：G = AᵀA → G 的特徵值 λ（由大到小）與特徵空間 → 同一特徵空間內 Gram–Schmidt 得到 V 的行 →
         σ = √λ、u = Av/σ → U 不夠 m 行時用 N(Aᵀ) 補齊 → 驗算 UΣVᵀ = A；
         另外有 pseudo-inverse A⁺、低秩近似 A_k、範數，以及 2×2 的幾何（單位圓 → 橢圓）
   單位化會出現根號，所以 V 的第 j 行存成「整數向量 w_j 和 s_j = w_j·w_j」（v_j = w_j / √s_j），
   U 的第 j 行存成「整數向量 z_j 和 t_j = z_j·z_j」（u_j = z_j / √t_j），σ_j² = λ_j，全程分數精確計算 */
#include <stdio.h>
#include <stdlib.h>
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
Frac fneg(Frac x) { return frac(-x.n, x.d); }
int isZero(Frac x) { return x.n == 0; }
int feq(Frac x, Frac y) { return x.n == y.n && x.d == y.d; }
int fless(Frac x, Frac y) { return x.n * y.d < y.n * x.d; }   /* x < y（分母都是正的） */

long long isqrtll(long long v) {               /* 完全平方回傳平方根，否則回傳 -1 */
  if (v < 0) return -1;
  long long r = (long long)llround(sqrt((double)v));
  while (r * r > v) r--;
  while ((r + 1) * (r + 1) <= v) r++;
  return r * r == v ? r : -1;
}
Frac ratSqrt(Frac x, int *ok) {                /* 有理數的平方根：分子分母都是完全平方才是有理數 */
  long long a = isqrtll(x.n), b = isqrtll(x.d);
  *ok = (a >= 0 && b >= 0);
  return *ok ? frac(a, b) : frac(0, 1);
}

#define MAXN 3
int m, n;                                      /* A 是 m×n，m、n ≤ 3 */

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

Poly entry(Frac G[MAXN][MAXN], int i, int j) {   /* G − λI 的 (i, j) 元素：對角線是 g_ii − λ */
  Poly p = pzero();
  p.c[0] = G[i][j];
  if (i == j) { p.deg = 1; p.c[1] = frac(-1, 1); }
  return p;
}
Poly charPoly(Frac G[MAXN][MAXN], int k) {     /* det(G − λI)，G 是 k×k（k = 1、2、3） */
  if (k == 1) return entry(G, 0, 0);
  if (k == 2) return psub(pmul(entry(G, 0, 0), entry(G, 1, 1)), pmul(entry(G, 0, 1), entry(G, 1, 0)));
  Poly p = pzero();
  for (int j = 0; j < 3; j++) {                /* 沿第 1 列餘因子展開，符號 + − + */
    int c1 = (j == 0) ? 1 : 0, c2 = (j == 2) ? 1 : 2;
    Poly minor = psub(pmul(entry(G, 1, c1), entry(G, 2, c2)), pmul(entry(G, 1, c2), entry(G, 2, c1)));
    Poly term = pmul(entry(G, 0, j), minor);
    p = (j == 1) ? psub(p, term) : padd(p, term);
  }
  return p;
}

/* ---------- 有理根定理：G 是整數矩陣時，有理特徵值一定是整數 ---------- */
int rationalRoot(Poly p, Frac *root) {         /* 找到回傳 1，找不到回傳 0 */
  long long L = 1, a[MAXN + 1];
  for (int k = 0; k <= p.deg; k++) L = L / gcdll(L, p.c[k].d) * p.c[k].d;
  for (int k = 0; k <= p.deg; k++) a[k] = p.c[k].n * (L / p.c[k].d);
  if (a[0] == 0) { *root = frac(0, 1); return 1; }
  long long a0 = llabs(a[0]), an = llabs(a[p.deg]);
  for (long long q = 1; q <= an; q++) {
    if (an % q) continue;
    for (long long pp = 1; pp <= a0; pp++) {
      if (a0 % pp) continue;
      for (int s = 1; s >= -1; s -= 2) {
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
int eigenvalues(Poly p, Frac lam[], int alg[], Poly *rest) {   /* 回傳相異特徵值個數，由大到小排好 */
  int k = 0;
  Frac r;
  while (p.deg > 0 && rationalRoot(p, &r)) {
    int i = 0;
    while (i < k && !feq(lam[i], r)) i++;
    if (i < k) alg[i]++;                       /* 同一個根再出現：重數 +1 */
    else { lam[k] = r; alg[k] = 1; k++; }
    p = deflate(p, r);
  }
  for (int i = 1; i < k; i++)                  /* 插入排序：由大到小，σ₁ ≥ σ₂ ≥ … */
    for (int j = i; j > 0 && fless(lam[j - 1], lam[j]); j--) {
      Frac t = lam[j]; lam[j] = lam[j - 1]; lam[j - 1] = t;
      int a = alg[j]; alg[j] = alg[j - 1]; alg[j - 1] = a;
    }
  *rest = p;                                   /* rest.deg > 0：剩下的因式沒有有理根 */
  return k;
}

/* ---------- 向量工具（長度 len） ---------- */
Frac dot(Frac x[MAXN], Frac y[MAXN], int len) {   /* x·y = Σ x_i y_i */
  Frac s = frac(0, 1);
  for (int i = 0; i < len; i++) s = fadd(s, fmul(x[i], y[i]));
  return s;
}
void toInteger(Frac v[MAXN], int len) {        /* 乘上正數倍，化成互質的整數（方向不變） */
  long long L = 1, g = 0;
  for (int j = 0; j < len; j++) L = L / gcdll(L, v[j].d) * v[j].d;
  for (int j = 0; j < len; j++) { v[j] = fmul(v[j], frac(L, 1)); g = g ? gcdll(g, v[j].n) : llabs(v[j].n); }
  if (g > 1) for (int j = 0; j < len; j++) v[j] = frac(v[j].n, g);
}

/* ---------- RREF 與零空間：B 是 rows×cols ---------- */
int rref(Frac B[MAXN][MAXN], int rows, int cols, int pivcol[]) {   /* 回傳 rank */
  int r = 0;
  for (int c = 0; c < cols && r < rows; c++) {
    int p = r;
    while (p < rows && isZero(B[p][c])) p++;
    if (p == rows) continue;                   /* 這一行沒有 pivot：自由變數 */
    for (int j = 0; j < cols; j++) { Frac t = B[r][j]; B[r][j] = B[p][j]; B[p][j] = t; }
    Frac piv = B[r][c];
    for (int j = 0; j < cols; j++) B[r][j] = fdiv(B[r][j], piv);
    for (int i = 0; i < rows; i++)
      if (i != r && !isZero(B[i][c])) {
        Frac f = B[i][c];
        for (int j = 0; j < cols; j++) B[i][j] = fsub(B[i][j], fmul(f, B[r][j]));
      }
    pivcol[r++] = c;
  }
  return r;
}
int nullSpace(Frac B[MAXN][MAXN], int rows, int cols, Frac basis[MAXN][MAXN]) {   /* 回傳 dim N(B) */
  int pivcol[MAXN], isPiv[MAXN] = { 0 };
  int r = rref(B, rows, cols, pivcol), dim = 0;
  for (int i = 0; i < r; i++) isPiv[pivcol[i]] = 1;
  for (int f = 0; f < cols; f++) {
    if (isPiv[f]) continue;                    /* 每個自由變數輪流設 1，得到一個基底向量 */
    for (int j = 0; j < cols; j++) basis[dim][j] = frac(j == f, 1);
    for (int i = 0; i < r; i++) basis[dim][pivcol[i]] = fneg(B[i][f]);
    toInteger(basis[dim], cols);
    int lead = 0;
    while (isZero(basis[dim][lead])) lead++;
    if (basis[dim][lead].n < 0)                /* 第一個非零分量取正，答案比較好看（方向反過來仍是基底） */
      for (int j = 0; j < cols; j++) basis[dim][j] = fneg(basis[dim][j]);
    dim++;
  }
  return dim;                                  /* = cols − rank */
}

/* 把 vec[from..to) 依序做 Gram–Schmidt（只扣掉這一段裡前面的向量），化成整數並記下長度平方 */
void gramSchmidt(Frac vec[MAXN][MAXN], Frac len2[MAXN], int from, int to, int len) {
  for (int a = from; a < to; a++) {
    Frac v[MAXN];
    for (int i = 0; i < len; i++) v[i] = vec[a][i];
    for (int b = from; b < a; b++) {           /* 扣掉在前面每個向量上的投影 (v·w_b / w_b·w_b) w_b */
      Frac c = fdiv(dot(vec[a], vec[b], len), len2[b]);
      for (int i = 0; i < len; i++) v[i] = fsub(v[i], fmul(c, vec[b][i]));
    }
    toInteger(v, len);
    for (int i = 0; i < len; i++) vec[a][i] = v[i];
    len2[a] = dot(v, v, len);                  /* 單位化 = 除以 √len2 */
  }
}

void gram(Frac A[MAXN][MAXN], Frac G[MAXN][MAXN]) {   /* G = AᵀA（n×n）：G_ij = 第 i 行 · 第 j 行 */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      G[i][j] = frac(0, 1);
      for (int k = 0; k < m; k++) G[i][j] = fadd(G[i][j], fmul(A[k][i], A[k][j]));
    }
}
void matVecA(Frac A[MAXN][MAXN], Frac x[MAXN], Frac y[MAXN]) {   /* y = Ax：x 有 n 個分量、y 有 m 個 */
  for (int i = 0; i < m; i++) {
    y[i] = frac(0, 1);
    for (int j = 0; j < n; j++) y[i] = fadd(y[i], fmul(A[i][j], x[j]));
  }
}

/* ---------- SVD：v_j = w_j / √s_j、σ_j = √lam_j、u_j = z_j / √t_j；回傳 rank，有無理奇異值回傳 -1 ---------- */
int svd(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN], Frac z[MAXN][MAXN], Frac t[MAXN]) {
  Frac G[MAXN][MAXN], B[MAXN][MAXN], ev[MAXN], basis[MAXN][MAXN];
  int alg[MAXN], col = 0, r = 0;
  Poly rest;
  gram(A, G);                                  /* 第 1 步：G = AᵀA，n×n 對稱、半正定 */
  int k = eigenvalues(charPoly(G, n), ev, alg, &rest);   /* 第 2 步：特徵值 λ₁ ≥ λ₂ ≥ … ≥ 0 */
  if (rest.deg > 0) return -1;                 /* 有無理特徵值：這裡只處理有理的情形 */
  for (int e = 0; e < k; e++) {                /* 第 3 步：每個特徵空間的單位正交基底 → V 的行 */
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) B[i][j] = (i == j) ? fsub(G[i][j], ev[e]) : G[i][j];   /* G − λI */
    int g = nullSpace(B, n, n, basis);         /* 對稱矩陣保證 g = 重數 */
    for (int a = 0; a < g; a++) {
      for (int i = 0; i < n; i++) w[col + a][i] = basis[a][i];
      lam[col + a] = ev[e];
    }
    gramSchmidt(w, s, col, col + g, n);        /* 重根時要在特徵空間裡正交化 */
    col += g;
  }
  for (int j = 0; j < n && !isZero(lam[j]); j++, r++) {   /* 第 4、5 步：σ = √λ，u = Av / σ */
    matVecA(A, w[j], z[j]);                    /* Aw 的方向就是 u 的方向（σ > 0 不改方向） */
    toInteger(z[j], m);
    t[j] = dot(z[j], z[j], m);
  }
  for (int i = 0; i < n; i++)                  /* 第 6 步：r < m 時用 N(Aᵀ) 補齊 U */
    for (int j = 0; j < m; j++) B[i][j] = A[j][i];
  int g = nullSpace(B, n, m, basis);           /* dim N(Aᵀ) = m − r */
  for (int a = 0; a < g; a++)
    for (int i = 0; i < m; i++) z[r + a][i] = basis[a][i];
  gramSchmidt(z, t, r, r + g, m);
  return r;                                    /* rank = 非零奇異值的個數 */
}

/* ---------- 驗算：UᵀU = I、VᵀV = I、Σ σ_j u_j v_jᵀ = A（不用開根號） ---------- */
int checkSVD(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN], Frac z[MAXN][MAXN], Frac t[MAXN], int r) {
  Frac S[MAXN][MAXN];
  for (int i = 0; i < n; i++)                  /* V、U 的行兩兩正交 */
    for (int j = i + 1; j < n; j++) if (!isZero(dot(w[i], w[j], n))) return 0;
  for (int i = 0; i < m; i++)
    for (int j = i + 1; j < m; j++) if (!isZero(dot(z[i], z[j], m))) return 0;
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) S[i][j] = frac(0, 1);
  for (int k = 0; k < r; k++) {
    int ok;                                    /* σ u vᵀ = √(λ / (t s)) · z wᵀ，根號裡一定是完全平方 */
    Frac c = ratSqrt(fdiv(lam[k], fmul(t[k], s[k])), &ok);
    if (!ok) return 0;
    for (int i = 0; i < m; i++)
      for (int j = 0; j < n; j++) S[i][j] = fadd(S[i][j], fmul(c, fmul(z[k][i], w[k][j])));
  }
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) if (!feq(S[i][j], A[i][j])) return 0;
  return 1;
}

/* ---------- 應用：pseudo-inverse、低秩近似 ---------- */
void pinv(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN], int r, Frac P[MAXN][MAXN]) {
  Frac Aw[MAXN];                               /* A⁺ = Σ v_j u_jᵀ / σ_j = Σ w_j (A w_j)ᵀ / (λ_j s_j)，n×m */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < m; j++) P[i][j] = frac(0, 1);
  for (int k = 0; k < r; k++) {
    matVecA(A, w[k], Aw);
    Frac c = fdiv(frac(1, 1), fmul(lam[k], s[k]));
    for (int i = 0; i < n; i++)
      for (int j = 0; j < m; j++) P[i][j] = fadd(P[i][j], fmul(c, fmul(w[k][i], Aw[j])));
  }
}
void lowRank(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], int k, Frac Ak[MAXN][MAXN]) {
  Frac Aw[MAXN];                               /* A_k = Σ_{j<k} σ_j u_j v_jᵀ = Σ (A w_j) w_jᵀ / s_j */
  for (int i = 0; i < m; i++)
    for (int j = 0; j < n; j++) Ak[i][j] = frac(0, 1);
  for (int c = 0; c < k; c++) {
    matVecA(A, w[c], Aw);
    for (int i = 0; i < m; i++)
      for (int j = 0; j < n; j++) Ak[i][j] = fadd(Ak[i][j], fdiv(fmul(Aw[i], w[c][j]), s[c]));
  }
}

/* ---------- 2×2 的幾何：x → Vᵀx（轉）→ ΣVᵀx（拉）→ UΣVᵀx（轉），結果就是 Ax ---------- */
void svdApply2(double U[2][2], double sig[2], double V[2][2], double x[2], double y[2]) {
  double a[2], b[2];
  for (int i = 0; i < 2; i++) a[i] = V[0][i] * x[0] + V[1][i] * x[1];   /* a = Vᵀx：x 在 v₁、v₂ 方向的座標 */
  for (int i = 0; i < 2; i++) b[i] = sig[i] * a[i];                     /* b = Σa：沿座標軸拉伸 σᵢ 倍 */
  for (int i = 0; i < 2; i++) y[i] = U[i][0] * b[0] + U[i][1] * b[1];   /* y = Ub：轉到 u₁、u₂ 方向 */
}

/* ================================ 測試 ================================ */
Frac A[MAXN][MAXN], W[MAXN][MAXN], Sw[MAXN], L[MAXN], Z[MAXN][MAXN], T[MAXN];
int fails = 0;

void prf(Frac x) { if (x.d == 1) printf("%lld", x.n); else printf("%lld/%lld", x.n, x.d); }
void load(int mm, int nn, const long long *v) {
  m = mm; n = nn;
  for (int i = 0; i < MAXN; i++)
    for (int j = 0; j < MAXN; j++) A[i][j] = frac(i < m && j < n ? v[i * n + j] : 0, 1);
  for (int i = 0; i < MAXN; i++) { L[i] = frac(0, 1); Sw[i] = frac(1, 1); T[i] = frac(1, 1); }
}
void expect(int cond, const char *msg) { if (!cond) { printf("  FAIL: %s\n", msg); fails++; } }

int run(const char *name, int mm, int nn, const long long *v, const long long *lamExp) {
  load(mm, nn, v);
  int r = svd(A, W, Sw, L, Z, T);
  printf("%s (%dx%d): rank %d, λ =", name, m, n, r);
  for (int j = 0; j < n; j++) { printf(" "); prf(L[j]); }
  printf("\n  V 的行 w/√s:");
  for (int j = 0; j < n; j++) { printf(" ("); for (int i = 0; i < n; i++) { prf(W[j][i]); printf(i + 1 < n ? "," : ""); } printf(")/√"); prf(Sw[j]); }
  printf("\n  U 的行 z/√t:");
  for (int j = 0; j < m; j++) { printf(" ("); for (int i = 0; i < m; i++) { prf(Z[j][i]); printf(i + 1 < m ? "," : ""); } printf(")/√"); prf(T[j]); }
  printf("\n");
  if (r < 0) return r;
  expect(checkSVD(A, W, Sw, L, Z, T, r), "UΣVᵀ = A");
  for (int j = 0; j < n; j++) expect(feq(L[j], frac(lamExp[j], 1)), "λ 不符");
  return r;
}
void printMat(const char *name, Frac M[MAXN][MAXN], int rows, int cols) {
  printf("  %s = [", name);
  for (int i = 0; i < rows; i++) { for (int j = 0; j < cols; j++) { prf(M[i][j]); printf(j + 1 < cols ? " " : ""); } printf(i + 1 < rows ? "; " : "]\n"); }
}

int main(void) {
  Frac P[MAXN][MAXN], Ak[MAXN][MAXN];
  /* 頁面例子：3×2 */
  long long e1[] = { 1, 1, 0, 1, 1, 0 }, l1[] = { 3, 1 };
  run("page 3x2", 3, 2, e1, l1);
  expect(feq(T[2], frac(3, 1)) && feq(Z[2][0], frac(1, 1)), "u3 = (1,−1,−1)/√3");
  /* 頁面例子：2×2，σ = 3、2 */
  long long e2[] = { 2, -1, 2, 2 }, l2[] = { 9, 4 };
  run("page 2x2", 2, 2, e2, l2);
  lowRank(A, W, Sw, 1, Ak); printMat("A1", Ak, 2, 2);
  expect(feq(Ak[0][0], frac(6, 5)) && feq(Ak[1][0], frac(12, 5)), "A1 = [6 3; 12 6]/5");
  pinv(A, W, Sw, L, 2, P); printMat("A+ (= A^-1)", P, 2, 2);
  expect(feq(P[0][0], frac(1, 3)) && feq(P[0][1], frac(1, 6)) && feq(P[1][0], frac(-1, 3)), "A^-1 = [2 1; -2 2]/6");
  /* rank 1：A = x yᵀ，x = (1,2,2)、y = (1,−1) */
  long long e3[] = { 1, -1, 2, -2, 2, -2 }, l3[] = { 18, 0 };
  int r3 = run("rank1 3x2", 3, 2, e3, l3);
  pinv(A, W, Sw, L, r3, P); printMat("A+", P, 2, 3);
  expect(feq(P[0][0], frac(1, 18)) && feq(P[1][2], frac(-1, 9)), "A+ = (1,−1)(1,2,2)/18");
  /* 對稱不定：特徵值 2、−3，奇異值 3、2 */
  long long e4[] = { 1, 2, 2, -2 }, l4[] = { 9, 4 };
  run("sym indefinite", 2, 2, e4, l4);
  /* 考古題 */
  long long q1[] = { 2, -2, 2, 2, 1, -1 }, lq1[] = { 10, 8 };
  run("nycu-115-math-4", 3, 2, q1, lq1);
  long long q2[] = { 6, 2, 2, -2, 6, 2 }, lq2[] = { 48, 40, 0 };
  run("nycu-111-math-9", 2, 3, q2, lq2);
  long long q3[] = { 2, -2, 1, -4, -8, -8 }, lq3[] = { 144, 9, 0 };
  run("ccu-115-math-7", 2, 3, q3, lq3);
  lowRank(A, W, Sw, 1, Ak); printMat("A1", Ak, 2, 3);
  expect(isZero(Ak[0][0]) && feq(Ak[1][1], frac(-8, 1)), "A1 = [0 0 0; −4 −8 −8]");
  long long q4[] = { 10, 5, -11, 2, -2, 14 }, lq4[] = { 225, 225 };
  run("ncku-110-math-5-b", 3, 2, q4, lq4);
  pinv(A, W, Sw, L, 2, P); printMat("A+", P, 2, 3);
  expect(feq(P[0][1], frac(-11, 225)) && feq(P[1][2], frac(14, 225)), "A+ = Aᵀ/225");
  long long q5[] = { 1, 1, 1, 1, 0, 0 }, lq5[] = { 4, 0 };
  int r5 = run("ntu-115-math-8", 3, 2, q5, lq5);
  pinv(A, W, Sw, L, r5, P);
  Frac b5[3] = { frac(1, 1), frac(0, 1), frac(1, 1) }, x5[2];
  for (int i = 0; i < 2; i++) { x5[i] = frac(0, 1); for (int j = 0; j < 3; j++) x5[i] = fadd(x5[i], fmul(P[i][j], b5[j])); }
  printf("  A+b = ("); prf(x5[0]); printf(", "); prf(x5[1]); printf(")\n");
  expect(feq(x5[0], frac(1, 4)) && feq(x5[1], frac(1, 4)), "x+ = (1/4, 1/4)");
  long long q6[] = { 8, 6, 9, -12 }, lq6[] = { 225, 100 };
  run("ncu-114-math-8 (e)", 2, 2, q6, lq6);
  /* 邊界：零矩陣、1 個非零元素、無理奇異值 */
  long long z0[] = { 0, 0, 0, 0 }, lz0[] = { 0, 0 };
  expect(run("zero", 2, 2, z0, lz0) == 0, "zero rank 0");
  long long e7[] = { 1, 1, 0, 1 };
  expect(run("irrational", 2, 2, e7, l2) == -1, "irrational -> -1");
  /* 原創題驗算 */
  long long o1[] = { 3, 0, 4, 0 }, lo1[] = { 25, 0 };      /* rank 1，σ = 5 */
  run("orig 2x2 rank1", 2, 2, o1, lo1);
  long long o2[] = { 1, 2, 2, 1 }, lo2[] = { 9, 1 };       /* 對稱，特徵值 3、−1 → σ = 3、1 */
  run("orig sym", 2, 2, o2, lo2);
  long long o3[] = { 1, 0, 1, 0, 1, 1 }, lo3[] = { 3, 1, 0 };   /* 2×3 */
  run("orig 2x3", 2, 3, o3, lo3);
  long long o4[] = { 2, 1, -2, 4, 2, -4 }, lo4[] = { 45, 0, 0 };   /* rank 1 的 2×3：(1,2)(2,1,−2)ᵀ */
  run("orig 2x3 rank1", 2, 3, o4, lo4);
  long long o5[] = { 3, 4, 0, 0 }, lo5[] = { 25, 0 };      /* 條件數：奇異 → 無限大 */
  run("orig singular", 2, 2, o5, lo5);
  /* 幾何：UΣVᵀx 和 Ax 一致（[2 −1; 2 2]，v₁ = (2,1)/√5、v₂ = (−1,2)/√5，u₁ = (1,2)/√5、u₂ = (−2,1)/√5） */
  double r5d = sqrt(5.0);
  double Vd[2][2] = { { 2 / r5d, -1 / r5d }, { 1 / r5d, 2 / r5d } }, Ud[2][2] = { { 1 / r5d, -2 / r5d }, { 2 / r5d, 1 / r5d } }, sg[2] = { 3, 2 };
  for (int k = 0; k < 12; k++) {
    double th = k * 3.14159265358979 / 6, x[2] = { cos(th), sin(th) }, y[2];
    svdApply2(Ud, sg, Vd, x, y);
    expect(fabs(y[0] - (2 * x[0] - x[1])) < 1e-12 && fabs(y[1] - (2 * x[0] + 2 * x[1])) < 1e-12, "UΣVᵀx = Ax");
  }
  printf(fails ? "%d FAIL\n" : "all ok\n", fails);
  return fails != 0;
}
