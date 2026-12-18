/* Inner Products and Projections（內積與投影）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出 */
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

void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}
void printVec(const char *name, const Frac v[], int n) {
  printf("%s = (", name);
  for (int i = 0; i < n; i++) { printFrac(v[i]); printf(i + 1 < n ? ", " : ")\n"); }
}

#define MAXN 6

/* ---------- ℝⁿ 的標準內積 x·y = x₁y₁ + ⋯ + xₙyₙ ---------- */
Frac dot(const Frac x[], const Frac y[], int n) {
  Frac s = frac(0, 1);
  for (int i = 0; i < n; i++) s = fadd(s, fmul(x[i], y[i]));
  return s;
}

/* ---------- 投影到向量 a：c = (a·b)/(a·a)，p = c·a，e = b − p；a = 0 時回傳 0 ---------- */
int projOnto(const Frac a[], const Frac b[], int n, Frac *c, Frac p[], Frac e[]) {
  Frac ab = dot(a, b, n);                      /* a·b：b 在 a 方向上有多少 */
  Frac aa = dot(a, a, n);                      /* a·a = ‖a‖²：用來把 a 的長度除掉 */
  if (isZero(aa)) return 0;                    /* a = 0 沒有方向，投影無定義 */
  *c = fdiv(ab, aa);                           /* p 是 a 的幾倍 */
  for (int i = 0; i < n; i++) {
    p[i] = fmul(*c, a[i]);                     /* 投影 p 落在 a 所在的直線上 */
    e[i] = fsub(b[i], p[i]);                   /* 誤差 e = b − p，會和 a 垂直 */
  }
  return 1;
}

/* ---------- 投影到 span{u1, u2}（u1 ⟂ u2）：各方向的投影相加；不正交時回傳 0 ---------- */
int projPlane(const Frac u1[], const Frac u2[], const Frac b[], int n, Frac p[], Frac e[]) {
  Frac c1, c2, p1[MAXN], p2[MAXN], tmp[MAXN];
  if (!isZero(dot(u1, u2, n))) return 0;       /* 不正交：逐方向相加會算錯 */
  if (!projOnto(u1, b, n, &c1, p1, tmp)) return 0;
  if (!projOnto(u2, b, n, &c2, p2, tmp)) return 0;
  for (int i = 0; i < n; i++) {
    p[i] = fadd(p1[i], p2[i]);                 /* p = c1·u1 + c2·u2 */
    e[i] = fsub(b[i], p[i]);                   /* e 同時垂直於 u1 和 u2 */
  }
  return 1;
}

/* ---------- 函數空間：⟨f, g⟩ = ∫₋₁¹ f(x)g(x) dx，f、g 是多項式（係數由低次到高次） ---------- */
Frac polyInner(const Frac f[], int nf, const Frac g[], int ng) {
  Frac s = frac(0, 1);
  for (int i = 0; i < nf; i++)
    for (int j = 0; j < ng; j++) {
      int k = i + j;                           /* xⁱ·xʲ = xᵏ */
      if (k % 2 == 1) continue;                /* 奇函數在 [−1, 1] 積分為 0 */
      s = fadd(s, fmul(fmul(f[i], g[j]), frac(2, k + 1)));   /* ∫₋₁¹ xᵏ dx = 2/(k+1) */
    }
  return s;
}

/* ---------- 檢查 ℝ² 上的一個式子是不是內積：在整數格點上找反例 ---------- */
typedef long long (*IP)(const int u[2], const int v[2]);
#define R 9                                    /* 測試向量的分量範圍 −9..9 */
int G[(2 * R + 1) * (2 * R + 1)][2], NG;       /* 非零格點，依 |x| + |y| 由小到大排 */
int NS;                                        /* 前 NS 個：|x| + |y| ≤ 2，給線性檢查用 */

void buildGrid(void) {
  NG = 0;
  for (int s = 1; s <= 2 * R; s++) {
    if (s == 3) NS = NG;
    for (int x = R; x >= -R; x--) {
      int r = s - abs(x);
      if (r < 0 || r > R) continue;
      G[NG][0] = x; G[NG][1] = r; NG++;
      if (r > 0) { G[NG][0] = x; G[NG][1] = -r; NG++; }
    }
  }
}

int checkSymmetric(IP ip, int bad[2][2]) {
  for (int i = 0; i < NG; i++)
    for (int j = 0; j < NG; j++)
      if (ip(G[i], G[j]) != ip(G[j], G[i])) {  /* ⟨u, v⟩ ≠ ⟨v, u⟩ */
        bad[0][0] = G[i][0]; bad[0][1] = G[i][1];
        bad[1][0] = G[j][0]; bad[1][1] = G[j][1];
        return 0;
      }
  return 1;
}

int checkLinear(IP ip, int bad[3][2], int *k) {
  const int ks[2] = { -1, 2 };
  for (int i = 0; i < NS; i++)
    for (int j = 0; j < NS; j++) {
      for (int t = 0; t < 2; t++) {            /* 純量倍：⟨ku, v⟩ = k⟨u, v⟩ */
        int ku[2] = { ks[t] * G[i][0], ks[t] * G[i][1] };
        if (ip(ku, G[j]) != ks[t] * ip(G[i], G[j])) {
          *k = ks[t];
          bad[0][0] = G[i][0]; bad[0][1] = G[i][1];
          bad[1][0] = G[j][0]; bad[1][1] = G[j][1];
          return 0;
        }
      }
      for (int l = 0; l < NS; l++) {           /* 加法：⟨u + w, v⟩ = ⟨u, v⟩ + ⟨w, v⟩ */
        int s[2] = { G[i][0] + G[l][0], G[i][1] + G[l][1] };
        if (ip(s, G[j]) != ip(G[i], G[j]) + ip(G[l], G[j])) {
          *k = 0;
          bad[0][0] = G[i][0]; bad[0][1] = G[i][1];
          bad[1][0] = G[j][0]; bad[1][1] = G[j][1];
          bad[2][0] = G[l][0]; bad[2][1] = G[l][1];
          return 0;
        }
      }
    }
  return 1;
}

int checkPositive(IP ip, int bad[2]) {
  const int z[2] = { 0, 0 };
  if (ip(z, z) != 0) { bad[0] = 0; bad[1] = 0; return 0; }   /* ⟨0, 0⟩ 必須是 0 */
  for (int i = 0; i < NG; i++)
    if (ip(G[i], G[i]) <= 0) {                 /* u ≠ 0 卻 ⟨u, u⟩ ≤ 0 */
      bad[0] = G[i][0]; bad[1] = G[i][1];
      return 0;
    }
  return 1;
}

/* ⟨u, v⟩ = uᵀMv（M 是 2×2 整數矩陣） */
int M[2][2];
long long matIP(const int u[2], const int v[2]) {
  long long s = 0;
  for (int i = 0; i < 2; i++)
    for (int j = 0; j < 2; j++) s += (long long)u[i] * M[i][j] * v[j];
  return s;
}

/* ---------- 測試用的幾個式子 ---------- */
long long ipMinus(const int u[2], const int v[2]) { return (long long)u[0] * v[0] - (long long)u[1] * v[1]; }
long long ipAbs(const int u[2], const int v[2]) { return llabs((long long)u[0] * v[0]) + llabs((long long)u[1] * v[1]); }
long long ipPlus1(const int u[2], const int v[2]) { return (long long)u[0] * v[0] + (long long)u[1] * v[1] + 1; }

void report(const char *name, IP ip) {
  int b2[2][2], b3[3][2], b1[2], k;
  printf("%s: ", name);
  if (checkSymmetric(ip, b2)) printf("對稱 OK; ");
  else printf("不對稱 u=(%d,%d) v=(%d,%d); ", b2[0][0], b2[0][1], b2[1][0], b2[1][1]);
  if (checkLinear(ip, b3, &k)) printf("線性 OK; ");
  else printf("不線性 k=%d u=(%d,%d) v=(%d,%d); ", k, b3[0][0], b3[0][1], b3[1][0], b3[1][1]);
  if (checkPositive(ip, b1)) printf("正定 OK\n");
  else printf("不正定 u=(%d,%d)\n", b1[0], b1[1]);
}

int main(void) {
  Frac c, p[MAXN], e[MAXN];

  /* 1. 投影到向量：a = (2, 1)、b = (1, 3) → c = 1，p = (2, 1)，e = (−1, 2) */
  Frac a2[2] = { frac(2, 1), frac(1, 1) }, b2[2] = { frac(1, 1), frac(3, 1) };
  projOnto(a2, b2, 2, &c, p, e);
  printf("c = "); printFrac(c); printf("\n");
  printVec("p", p, 2); printVec("e", e, 2);
  printf("e·a = "); printFrac(dot(e, a2, 2)); printf("\n");

  /* 2. 三維：a = (2, 1, 2)、b = (1, 2, 2) → c = 8/9 */
  Frac a3[3] = { frac(2, 1), frac(1, 1), frac(2, 1) }, b3[3] = { frac(1, 1), frac(2, 1), frac(2, 1) };
  projOnto(a3, b3, 3, &c, p, e);
  printf("c = "); printFrac(c); printf("\n");
  printVec("p", p, 3); printVec("e", e, 3);
  printf("e·a = "); printFrac(dot(e, a3, 3)); printf("\n");

  /* 3. 投影到平面：u1 = (−1, 0, 1)、u2 = (2, 1, 2)、y = (12, −1, 2) → (11, 3, 1) */
  Frac u1[3] = { frac(-1, 1), frac(0, 1), frac(1, 1) }, u2[3] = { frac(2, 1), frac(1, 1), frac(2, 1) };
  Frac y[3] = { frac(12, 1), frac(-1, 1), frac(2, 1) };
  if (projPlane(u1, u2, y, 3, p, e)) { printVec("p", p, 3); printVec("e", e, 3); }

  /* 4. 不正交的反例：u1 = (1, 0, 0)、u2 = (1, 1, 0) */
  Frac w1[3] = { frac(1, 1), frac(0, 1), frac(0, 1) }, w2[3] = { frac(1, 1), frac(1, 1), frac(0, 1) };
  Frac bb[3] = { frac(0, 1), frac(1, 1), frac(1, 1) };
  printf("projPlane(不正交) = %d\n", projPlane(w1, w2, bb, 3, p, e));

  /* 5. 四維：投影到 span{(1,1,1,1), (1,−1,1,−1)}，b = (1, 2, 3, 4) → (2, 3, 2, 3) */
  Frac v1[4] = { frac(1, 1), frac(1, 1), frac(1, 1), frac(1, 1) };
  Frac v2[4] = { frac(1, 1), frac(-1, 1), frac(1, 1), frac(-1, 1) };
  Frac b4[4] = { frac(1, 1), frac(2, 1), frac(3, 1), frac(4, 1) };
  if (projPlane(v1, v2, b4, 4, p, e)) { printVec("p", p, 4); printVec("e", e, 4); }

  /* 6. 函數空間：x² 投影到 span{1, x}（[−1, 1]） → 1/3，‖e‖² = 8/45 */
  Frac one[1] = { frac(1, 1) }, xx[2] = { frac(0, 1), frac(1, 1) }, x2[3] = { frac(0, 1), frac(0, 1), frac(1, 1) };
  Frac c0 = fdiv(polyInner(x2, 3, one, 1), polyInner(one, 1, one, 1));
  Frac c1 = fdiv(polyInner(x2, 3, xx, 2), polyInner(xx, 2, xx, 2));
  printf("x² ≈ "); printFrac(c0); printf(" + "); printFrac(c1); printf("x\n");
  Frac err[3] = { fsub(frac(0, 1), c0), fsub(frac(0, 1), c1), frac(1, 1) };
  printf("‖e‖² = "); printFrac(polyInner(err, 3, err, 3)); printf("\n");

  /* 7. 內積檢查器 */
  buildGrid();
  printf("NG = %d, NS = %d\n", NG, NS);
  report("u1v1 - u2v2", ipMinus);
  report("|u1v1| + |u2v2|", ipAbs);
  report("u·v + 1", ipPlus1);
  int Ms[4][4] = { { 2, 0, 0, 3 }, { 1, 1, 0, 1 }, { 0, 1, 1, 0 }, { 1, 2, 2, 3 } };
  for (int t = 0; t < 4; t++) {
    M[0][0] = Ms[t][0]; M[0][1] = Ms[t][1]; M[1][0] = Ms[t][2]; M[1][1] = Ms[t][3];
    char name[40];
    snprintf(name, sizeof name, "M = [%d %d; %d %d]", M[0][0], M[0][1], M[1][0], M[1][1]);
    report(name, matIP);
  }
  return 0;
}
