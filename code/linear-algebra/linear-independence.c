/* Linear Independence（線性獨立）
   用分數精確計算：
   - rref()          ：把向量當成「行」排成 n×k 矩陣 A，化成 RREF（解 Ac = 0）
   - findRelation()  ：rank < k 時取一個自由變數 = 1，讀出非零的係數 c，得到 c1v1 + ... + ckvk = 0
   - detPoly()       ：向量含參數 k 時，用第一列餘因子展開算出 det A(k)（k 的多項式）
   - rationalRoots() ：用有理根定理找出 det A(k) = 0 的有理根（使向量相依的 k）
   - 變換題：{u+v, v+w, w+u} 的獨立性 = 係數矩陣的 det 是否為 0 */
#include <stdio.h>
#include <stdlib.h>

typedef struct { long long n, d; } Frac;       /* 分數 n/d，d > 0 且已約分 */

long long gcdll(long long a, long long b) {
  if (a < 0) a = -a;
  if (b < 0) b = -b;
  while (b) { long long t = a % b; a = b; b = t; }
  return a ? a : 1;
}

Frac mk(long long n, long long d) {
  if (d < 0) { n = -n; d = -d; }
  long long g = gcdll(n, d);
  Frac f = { n / g, d / g };
  return f;
}

Frac fadd(Frac x, Frac y) { return mk(x.n * y.d + y.n * x.d, x.d * y.d); }
Frac fsub(Frac x, Frac y) { return mk(x.n * y.d - y.n * x.d, x.d * y.d); }
Frac fmul(Frac x, Frac y) { return mk(x.n * y.n, x.d * y.d); }
Frac fdiv(Frac x, Frac y) { return mk(x.n * y.d, x.d * y.n); }
Frac fneg(Frac x) { return mk(-x.n, x.d); }
int isZero(Frac x) { return x.n == 0; }

void printFrac(Frac x) {
  if (x.d == 1) printf("%lld", x.n);
  else printf("%lld/%lld", x.n, x.d);
}

#define MAXN 5                                 /* 向量最多 5 個分量 */
#define MAXK 5                                 /* 最多 5 個向量 */

void swapRows(Frac a[][MAXK], int k, int r1, int r2) {
  for (int j = 0; j < k; j++) { Frac t = a[r1][j]; a[r1][j] = a[r2][j]; a[r2][j] = t; }
}

/* A = [v1 ... vk]（向量當成行，n×k），化成 RREF；回傳 rank，pivotCol[] 記下 pivot 所在的行 */
int rref(int n, int k, Frac a[][MAXK], int pivotCol[]) {
  int r = 0;
  for (int c = 0; c < k && r < n; c++) {
    int p = r;
    while (p < n && isZero(a[p][c])) p++;      /* 這一行往下找非零 */
    if (p == n) continue;                      /* 找不到：c_(c+1) 是自由變數 */
    if (p != r) swapRows(a, k, r, p);          /* 列交換：把 pivot 換到第 r 列 */
    Frac piv = a[r][c];
    for (int j = 0; j < k; j++) a[r][j] = fdiv(a[r][j], piv);   /* pivot 變成 1 */
    for (int i = 0; i < n; i++)                /* 同一行其他列都消成 0 */
      if (i != r && !isZero(a[i][c])) {
        Frac f = a[i][c];
        for (int j = 0; j < k; j++) a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));
      }
    pivotCol[r++] = c;                         /* c_(c+1) 是 pivot 變數 */
  }
  return r;
}

/* 解 Ac = 0：獨立回傳 0；相依回傳 1，並在 c[] 放一組非零解（第一個自由變數設 1） */
int findRelation(int n, int k, Frac V[][MAXK], Frac c[]) {
  Frac a[MAXN][MAXK];
  int pc[MAXK], isPivot[MAXK] = {0};
  for (int i = 0; i < n; i++)
    for (int j = 0; j < k; j++) a[i][j] = V[i][j];
  int r = rref(n, k, a, pc);
  if (r == k) return 0;                        /* 每一行都有 pivot：只有 c = 0，線性獨立 */
  for (int t = 0; t < r; t++) isPivot[pc[t]] = 1;
  int f = 0;
  while (isPivot[f]) f++;                      /* 第一個自由變數 */
  for (int j = 0; j < k; j++) c[j] = mk(0, 1); /* 其他自由變數設 0 */
  c[f] = mk(1, 1);                             /* 自由變數 c_f = 1 */
  for (int t = 0; t < r; t++) c[pc[t]] = fneg(a[t][f]);   /* 第 t 列：c_p + a[t][f]·c_f = 0 */
  return 1;
}

/* ---------- 含參數 k：多項式 p(k) = c[0] + c[1]k + ... ---------- */
#define MAXD 7                                 /* 3×3、每格最多 k² → det 最多 6 次 */
typedef struct { Frac c[MAXD]; } Poly;

Poly pzero(void) { Poly p; for (int i = 0; i < MAXD; i++) p.c[i] = mk(0, 1); return p; }
Poly padd(Poly x, Poly y) { for (int i = 0; i < MAXD; i++) x.c[i] = fadd(x.c[i], y.c[i]); return x; }
Poly psub(Poly x, Poly y) { for (int i = 0; i < MAXD; i++) x.c[i] = fsub(x.c[i], y.c[i]); return x; }
Poly pmul(Poly x, Poly y) {
  Poly z = pzero();
  for (int i = 0; i < MAXD; i++)
    for (int j = 0; i + j < MAXD; j++) z.c[i + j] = fadd(z.c[i + j], fmul(x.c[i], y.c[j]));
  return z;
}
Frac peval(Poly p, Frac k) {
  Frac s = mk(0, 1);
  for (int i = MAXD - 1; i >= 0; i--) s = fadd(fmul(s, k), p.c[i]);   /* Horner */
  return s;
}
int pdeg(Poly p) { int d = MAXD - 1; while (d >= 0 && isZero(p.c[d])) d--; return d; }

/* det A(k)：n = 2 直接 ad − bc；n = 3 沿第一列餘因子展開，正負號 + − + */
Poly detPoly(int n, Poly M[][3]) {
  if (n == 2) return psub(pmul(M[0][0], M[1][1]), pmul(M[0][1], M[1][0]));
  Poly det = pzero();
  for (int j = 0; j < 3; j++) {
    int c1 = j == 0 ? 1 : 0, c2 = j == 2 ? 1 : 2;           /* 刪掉第 1 列、第 j 行後剩下的兩行 */
    Poly minor = psub(pmul(M[1][c1], M[2][c2]), pmul(M[1][c2], M[2][c1]));
    Poly term = pmul(M[0][j], minor);
    det = (j % 2 == 0) ? padd(det, term) : psub(det, term);  /* 餘因子正負號 (−1)^(1+j) */
  }
  return det;
}

/* 有理根定理：先把係數通分成整數，根 = ±(常數項因數)/(領導係數因數)；回傳根的個數 */
int rationalRoots(Poly p, Frac roots[], int mult[]) {
  int d = pdeg(p), cnt = 0;
  if (d <= 0) return 0;                        /* 常數：det ≡ 0（永遠相依）或 ≠ 0（永遠獨立） */
  while (pdeg(p) > 0 && isZero(p.c[0])) {      /* k = 0 是根：先除掉 k */
    for (int i = 0; i + 1 < MAXD; i++) p.c[i] = p.c[i + 1];
    p.c[MAXD - 1] = mk(0, 1);
    if (cnt == 0 || !isZero(roots[cnt - 1])) { roots[cnt] = mk(0, 1); mult[cnt++] = 0; }
    mult[cnt - 1]++;
  }
  d = pdeg(p);
  long long L = 1;
  for (int i = 0; i <= d; i++) L = L / gcdll(L, p.c[i].d) * p.c[i].d;   /* 分母的最小公倍數 */
  long long a0 = llabs(p.c[0].n * (L / p.c[0].d)), ad = llabs(p.c[d].n * (L / p.c[d].d));
  for (long long q = 1; q <= ad; q++) {
    if (ad % q) continue;
    for (long long s = 1; s <= a0; s++) {
      if (a0 % s) continue;
      for (int sg = 1; sg >= -1; sg -= 2) {
        Frac x = mk(sg * s, q);
        int dup = 0;
        for (int t = 0; t < cnt; t++) if (roots[t].n == x.n && roots[t].d == x.d) dup = 1;
        if (dup || !isZero(peval(p, x))) continue;
        int m = 0;
        while (pdeg(p) > 0 && isZero(peval(p, x))) {           /* 綜合除法除掉 (k − x)，數重根 */
          Poly qt = pzero();
          Frac carry = mk(0, 1);
          for (int i = pdeg(p); i >= 1; i--) { carry = fadd(p.c[i], fmul(carry, x)); qt.c[i - 1] = carry; }
          p = qt;
          m++;
        }
        roots[cnt] = x;
        mult[cnt++] = m;
      }
    }
  }
  return cnt;
}

/* ---------- 測試 ---------- */
void report(const char *name, int n, int k, Frac V[][MAXK]) {
  Frac c[MAXK];
  printf("%s: ", name);
  if (!findRelation(n, k, V, c)) { printf("independent\n"); return; }
  printf("dependent, relation:");
  for (int j = 0; j < k; j++) { printf(" "); printFrac(c[j]); printf("*v%d", j + 1); }
  printf(" = 0   check:");
  for (int i = 0; i < n; i++) {               /* 驗算 Σ c_j v_j = 0 */
    Frac s = mk(0, 1);
    for (int j = 0; j < k; j++) s = fadd(s, fmul(c[j], V[i][j]));
    printf(" ");
    printFrac(s);
  }
  printf("\n");
}

/* 每格 = a + b k + e k² */
Poly lin(long long a, long long b, long long e) { Poly p = pzero(); p.c[0] = mk(a, 1); p.c[1] = mk(b, 1); p.c[2] = mk(e, 1); return p; }

void paramReport(const char *name, int n, Poly M[][3]) {
  Poly d = detPoly(n, M);
  Frac roots[MAXD];
  int mult[MAXD];
  printf("%s: det =", name);
  for (int i = pdeg(d); i >= 0; i--) { printf(" "); printFrac(d.c[i]); printf("k^%d", i); }
  if (pdeg(d) < 0) printf(" 0 (always dependent)");
  int r = rationalRoots(d, roots, mult);
  printf("  rational roots:");
  for (int t = 0; t < r; t++) { printf(" "); printFrac(roots[t]); printf("(x%d)", mult[t]); }
  printf("\n");
}

int main(void) {
  /* 每個陣列的「行」是一個向量 */
  Frac A[MAXN][MAXK] = { { mk(1, 1), mk(2, 1), mk(0, 1) },          /* v1 = (1,0,2), v2 = (2,1,3), v3 = (0,1,-1) */
                         { mk(0, 1), mk(1, 1), mk(1, 1) },
                         { mk(2, 1), mk(3, 1), mk(-1, 1) } };
  report("R3 dependent", 3, 3, A);
  Frac B[MAXN][MAXK] = { { mk(1, 1), mk(0, 1), mk(1, 1) },          /* (1,1,0), (0,1,1), (1,0,1) */
                         { mk(1, 1), mk(1, 1), mk(0, 1) },
                         { mk(0, 1), mk(1, 1), mk(1, 1) } };
  report("R3 independent", 3, 3, B);
  Frac C[MAXN][MAXK] = { { mk(1, 2), mk(1, 1), mk(0, 1) },          /* (1/2,1,0,1), (1,2,1,3), (0,0,1,1) */
                         { mk(1, 1), mk(2, 1), mk(0, 1) },
                         { mk(0, 1), mk(1, 1), mk(1, 1) },
                         { mk(1, 1), mk(3, 1), mk(1, 1) } };
  report("R4 fractions", 4, 3, C);
  Frac D[MAXN][MAXK] = { { mk(1, 1), mk(3, 1), mk(2, 1) },          /* R2 中 3 個向量一定相依 */
                         { mk(2, 1), mk(1, 1), mk(-1, 1) } };
  report("R2 three vectors", 2, 3, D);

  Poly P[3][3] = { { lin(1, 0, 0), lin(1, 0, 0), lin(0, 1, 0) },    /* (1,1,k), (1,k,1), (k,1,1) 當成行 */
                   { lin(1, 0, 0), lin(0, 1, 0), lin(1, 0, 0) },
                   { lin(0, 1, 0), lin(1, 0, 0), lin(1, 0, 0) } };
  paramReport("(1,1,k),(1,k,1),(k,1,1)", 3, P);
  Poly Q[3][3] = { { lin(0, 1, 0), lin(1, 0, 0), lin(0, 0, 0) },    /* (k,1,0), (1,k,1), (0,1,k)：k(k² − 2) */
                   { lin(1, 0, 0), lin(0, 1, 0), lin(1, 0, 0) },
                   { lin(0, 0, 0), lin(1, 0, 0), lin(0, 1, 0) } };
  paramReport("(k,1,0),(1,k,1),(0,1,k)", 3, Q);
  Poly R[3][3] = { { lin(0, 1, 0), lin(8, 0, 0) },                  /* (k,2), (8,k)：k² − 16 */
                   { lin(2, 0, 0), lin(0, 1, 0) } };
  paramReport("(k,2),(8,k)", 2, R);

  /* {u+v, v+w, w+u}：新向量 = [u v w]·C，C 的行是係數；u,v,w 獨立時，新向量獨立 ⇔ det C ≠ 0 */
  Frac T1[MAXN][MAXK] = { { mk(1, 1), mk(0, 1), mk(1, 1) }, { mk(1, 1), mk(1, 1), mk(0, 1) }, { mk(0, 1), mk(1, 1), mk(1, 1) } };
  report("{u+v, v+w, w+u}", 3, 3, T1);
  Frac T2[MAXN][MAXK] = { { mk(1, 1), mk(0, 1), mk(-1, 1) }, { mk(-1, 1), mk(1, 1), mk(0, 1) }, { mk(0, 1), mk(-1, 1), mk(1, 1) } };
  report("{u-v, v-w, w-u}", 3, 3, T2);
  return 0;
}
