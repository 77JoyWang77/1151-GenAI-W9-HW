/* Functions（函數：一對一、映成）
 * 有限集合 A = {0, 1, ..., m-1}、B = {0, 1, ..., n-1}，函數 f: A → B 存成陣列 f[i] = f(i)。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined functions.c -o functions
 */
#include <stdio.h>
#include <string.h>

#define MAXN 8

/* ---------- 判斷：是不是函數、一對一、映成 ---------- */

/* rel[i][j] = 1 表示 (i, j) 在關係裡 */
int isFunction(int m, int n, int rel[MAXN][MAXN]) {
  for (int i = 0; i < m; i++) {
    int cnt = 0;                                 /* i 有幾個像 */
    for (int j = 0; j < n; j++) cnt += rel[i][j];
    if (cnt != 1) return 0;                      /* 沒有像，或像不只一個：不是函數 */
  }
  return 1;                                      /* 每個 i 恰好一個像 */
}

int isInjective(int m, const int f[]) {
  int hit[MAXN] = {0};                           /* hit[j]：j 是否已經被打到 */
  for (int i = 0; i < m; i++) {
    if (hit[f[i]]) return 0;                     /* f(i) 早就被別人打過：兩個元素同一個像 */
    hit[f[i]] = 1;
  }
  return 1;
}

int isSurjective(int m, int n, const int f[]) {
  int hit[MAXN] = {0};
  for (int i = 0; i < m; i++) hit[f[i]] = 1;     /* 把每個像標起來 */
  for (int j = 0; j < n; j++)
    if (!hit[j]) return 0;                       /* j 沒有被任何元素打到 */
  return 1;
}

/* ---------- 合成與反函數 ---------- */

void compose(int m, const int f[], const int g[], int h[]) {
  for (int i = 0; i < m; i++)
    h[i] = g[f[i]];                              /* (g∘f)(i) = g(f(i))：先做 f 再做 g */
}

int inverse(int m, int n, const int f[], int finv[]) {
  if (m != n || !isInjective(m, f)) return 0;   /* 不是雙射：沒有反函數 */
  for (int i = 0; i < m; i++)
    finv[f[i]] = i;                              /* 把每支箭頭反過來 */
  return 1;
}

/* ---------- 像與原像（集合用位元表示：第 i 位是 1 表示 i 在集合裡） ---------- */

unsigned image(int m, const int f[], unsigned S) {
  unsigned r = 0;
  for (int i = 0; i < m; i++)
    if (S >> i & 1u) r |= 1u << f[i];            /* i 在 S 裡，就把 f(i) 放進 f(S) */
  return r;
}

unsigned preimage(int m, const int f[], unsigned T) {
  unsigned r = 0;
  for (int i = 0; i < m; i++)
    if (T >> f[i] & 1u) r |= 1u << i;            /* f(i) 落在 T 裡，i 就屬於 f⁻¹(T) */
  return r;
}

/* ---------- Floor 與 Ceiling：整數除法 ---------- */

int floorDiv(int a, int b) {                     /* ⌊a / b⌋，b > 0 */
  int q = a / b;                                 /* C 的 / 是「向 0 截斷」 */
  if (a % b != 0 && a < 0) q--;                  /* 負數而且除不盡：再往下一格 */
  return q;
}

int ceilDiv(int a, int b) {                      /* ⌈a / b⌉ = −⌊−a / b⌋ */
  return -floorDiv(-a, b);
}

/* ---------- 計數：|A| = m、|B| = n ---------- */

long long power(long long b, int e) {
  long long r = 1;
  while (e-- > 0) r *= b;
  return r;
}

long long binom(int n, int k) {
  long long r = 1;
  for (int i = 1; i <= k; i++) r = r * (n - k + i) / i;
  return r;
}

long long countAll(int m, int n) {
  return power(n, m);                            /* 每個元素各自有 n 種選擇：n^m */
}

long long countInjective(int m, int n) {
  long long r = 1;
  for (int k = 0; k < m; k++) r *= n - k;        /* n(n-1)...(n-m+1)；m > n 時乘到 0 */
  return r;
}

long long countSurjective(int m, int n) {
  long long r = 0;
  for (int k = 0; k <= n; k++)                   /* 排容：扣掉「某 k 個值沒被打到」 */
    r += (k % 2 ? -1 : 1) * binom(n, k) * power(n - k, m);
  return r;
}

/* ---------- 驗算 ---------- */

/* 把 0..n^m-1 的編號 code 轉成函數 f（n 進位的每一位就是一個像） */
static void decode(long long code, int m, int n, int f[]) {
  for (int i = 0; i < m; i++) { f[i] = (int)(code % n); code /= n; }
}

static int bruteCount(int m, int n, long long *inj, long long *sur, long long *bij) {
  int f[MAXN];
  long long total = power(n, m);
  *inj = *sur = *bij = 0;
  for (long long c = 0; c < total; c++) {
    decode(c, m, n, f);
    int a = isInjective(m, f), b = isSurjective(m, n, f);
    *inj += a; *sur += b; *bij += a && b;
  }
  return (int)total;
}

/* 驗證像與原像的性質（對所有函數、所有子集合） */
static int checkImageLaws(int m, int n) {
  int f[MAXN], bad = 0;
  long long total = power(n, m);
  for (long long c = 0; c < total; c++) {
    decode(c, m, n, f);
    int inj = isInjective(m, f), sur = isSurjective(m, n, f);
    int eqCap = 1, eqBack = 1, eqForth = 1;
    for (unsigned S = 0; S < (1u << m); S++) {
      for (unsigned T = 0; T < (1u << m); T++) {
        unsigned l = image(m, f, S & T), r = image(m, f, S) & image(m, f, T);
        if (l & ~r) bad++;                       /* f(S∩T) ⊆ f(S)∩f(T) 一定成立 */
        if (l != r) eqCap = 0;
        if (image(m, f, S | T) != (image(m, f, S) | image(m, f, T))) bad++;
      }
      unsigned back = preimage(m, f, image(m, f, S));
      if (S & ~back) bad++;                      /* S ⊆ f⁻¹(f(S)) */
      if (back != S) eqBack = 0;
    }
    for (unsigned T = 0; T < (1u << n); T++) {
      unsigned forth = image(m, f, preimage(m, f, T));
      if (forth & ~T) bad++;                     /* f(f⁻¹(T)) ⊆ T */
      if (forth != T) eqForth = 0;
      for (unsigned U = 0; U < (1u << n); U++)
        if (preimage(m, f, T & U) != (preimage(m, f, T) & preimage(m, f, U))) bad++;
    }
    if (eqCap != inj || eqBack != inj || eqForth != sur) bad++;  /* 等號 ⇔ 一對一 / 映成 */
  }
  return bad;
}

/* 驗證合成的推論：g∘f 一對一 ⇒ f 一對一；g∘f 映成 ⇒ g 映成 */
static int checkComposeLaws(int a, int b, int c) {
  int f[MAXN], g[MAXN], h[MAXN], bad = 0;
  for (long long x = 0; x < power(b, a); x++)
    for (long long y = 0; y < power(c, b); y++) {
      decode(x, a, b, f); decode(y, b, c, g);
      compose(a, f, g, h);
      if (isInjective(a, h) && !isInjective(a, f)) bad++;
      if (isSurjective(a, c, h) && !isSurjective(b, c, g)) bad++;
      if (isInjective(a, f) && isInjective(b, g) && !isInjective(a, h)) bad++;
      if (isSurjective(a, b, f) && isSurjective(b, c, g) && !isSurjective(a, c, h)) bad++;
    }
  return bad;
}

int main(void) {
  /* 1. 計數公式 vs 暴力列舉 */
  int bad = 0;
  for (int m = 1; m <= 6; m++)
    for (int n = 1; n <= 5; n++) {
      long long inj, sur, bij;
      int total = bruteCount(m, n, &inj, &sur, &bij);
      if (total != countAll(m, n) || inj != countInjective(m, n) || sur != countSurjective(m, n)) bad++;
      if (bij != (m == n ? countInjective(n, n) : 0)) bad++;
    }
  printf("count formulas vs brute force: %s\n", bad ? "MISMATCH" : "ok");
  printf("|A|=3,|B|=4: all=%lld inj=%lld onto=%lld\n", countAll(3, 4), countInjective(3, 4), countSurjective(3, 4));
  printf("|A|=4,|B|=3: all=%lld inj=%lld onto=%lld\n", countAll(4, 3), countInjective(4, 3), countSurjective(4, 3));
  printf("|A|=5,|B|=3: onto=%lld (S(5,3)=%lld)\n", countSurjective(5, 3), countSurjective(5, 3) / 6);
  printf("|A|=8,|B|=3: all=%lld inj=%lld onto=%lld\n", countAll(8, 3), countInjective(8, 3), countSurjective(8, 3));
  printf("|A|=9,|B|=3: onto=%lld\n", countSurjective(9, 3));

  /* 2. 判斷一個關係 */
  int rel[MAXN][MAXN];
  memset(rel, 0, sizeof rel);
  rel[0][0] = rel[1][2] = rel[2][2] = 1;         /* 0→a, 1→c, 2→c */
  int f[MAXN] = {0, 2, 2};
  printf("isFunction=%d injective=%d surjective=%d\n", isFunction(3, 3, rel), isInjective(3, f), isSurjective(3, 3, f));
  rel[1][1] = 1;                                 /* 1 多了一個像 b */
  printf("after adding (1,b): isFunction=%d\n", isFunction(3, 3, rel));

  /* 3. 合成與反函數 */
  int p[MAXN] = {1, 2, 0}, q[MAXN] = {0, 0, 1}, h[MAXN], inv[MAXN];
  compose(3, p, q, h);
  printf("g∘f = [%d %d %d]\n", h[0], h[1], h[2]);
  if (inverse(3, 3, p, inv)) printf("f^-1 = [%d %d %d]\n", inv[0], inv[1], inv[2]);
  printf("inverse of q exists? %d\n", inverse(3, 3, q, inv));
  printf("compose laws (all small f, g): %s\n",
         checkComposeLaws(3, 3, 3) + checkComposeLaws(2, 3, 2) + checkComposeLaws(3, 2, 3) + checkComposeLaws(1, 2, 1) ? "BROKEN" : "ok");

  /* 4. 像與原像 */
  printf("image/preimage laws: %s\n", checkImageLaws(3, 3) + checkImageLaws(3, 2) + checkImageLaws(2, 3) ? "BROKEN" : "ok");

  /* 5. floor / ceiling */
  printf("floorDiv(7,2)=%d floorDiv(-7,2)=%d ceilDiv(7,2)=%d ceilDiv(-7,2)=%d  (C: -7/2=%d)\n",
         floorDiv(7, 2), floorDiv(-7, 2), ceilDiv(7, 2), ceilDiv(-7, 2), -7 / 2);
  int s = 0;
  for (int k = 1; k <= 50; k++) { int r = 0; while ((r + 1) * (r + 1) <= k) r++; s += r; }
  printf("sum floor(sqrt k), k=1..50 = %d\n", s);
  return 0;
}
