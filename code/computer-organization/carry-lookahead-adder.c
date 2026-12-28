/* Carry-Lookahead Adder（前瞻進位加法器）
 * 漣波進位、4 位元前瞻進位單元、16 位元兩層 CLA、carry-select、carry-skip，
 * 以及 gate delay 模型。編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined
 */
#include <stdio.h>
#include <stdlib.h>

/* ---------- 漣波進位：每一位一個全加器 ---------- */
unsigned rippleAdd(unsigned a, unsigned b, unsigned c0, int n, unsigned *cout) {
  unsigned sum = 0, c = c0;
  for (int i = 0; i < n; i++) {
    unsigned ai = (a >> i) & 1u, bi = (b >> i) & 1u;
    sum |= (ai ^ bi ^ c) << i;                 /* s(i) = a ⊕ b ⊕ c(i) */
    c = (ai & bi) | (ai & c) | (bi & c);       /* c(i+1)：AND-OR 兩層，2 個 gate delay */
  }
  *cout = c;
  return sum;
}

/* ---------- 4 位元前瞻進位單元 ---------- */
void cla4(const unsigned g[4], const unsigned p[4], unsigned c0,
          unsigned c[5], unsigned *G, unsigned *P) {
  c[0] = c0;
  c[1] = g[0] | (p[0] & c0);
  c[2] = g[1] | (p[1] & g[0]) | (p[1] & p[0] & c0);
  c[3] = g[2] | (p[2] & g[1]) | (p[2] & p[1] & g[0]) | (p[2] & p[1] & p[0] & c0);
  c[4] = g[3] | (p[3] & g[2]) | (p[3] & p[2] & g[1]) | (p[3] & p[2] & p[1] & g[0])
       | (p[3] & p[2] & p[1] & p[0] & c0);
  *P = p[3] & p[2] & p[1] & p[0];                          /* 4 位都 propagate，c0 才傳得出去 */
  *G = g[3] | (p[3] & g[2]) | (p[3] & p[2] & g[1]) | (p[3] & p[2] & p[1] & g[0]);
}

/* ---------- 4 位元 CLA 加法器 ---------- */
unsigned claAdd4(unsigned a, unsigned b, unsigned c0, unsigned *cout) {
  unsigned g[4], p[4], c[5], G, P, sum = 0;
  for (int i = 0; i < 4; i++) {                            /* t1：4 組 g、p 同時算 */
    g[i] = (a >> i) & (b >> i) & 1u;
    p[i] = ((a >> i) | (b >> i)) & 1u;
  }
  cla4(g, p, c0, c, &G, &P);                               /* t3：c1～c4 同時算出 */
  for (int i = 0; i < 4; i++)
    sum |= (((a >> i) ^ (b >> i) ^ c[i]) & 1u) << i;       /* t4：s(i) = a ⊕ b ⊕ c(i) */
  *cout = c[4];
  return sum;
}

/* ---------- 兩層 CLA（n = 8、12、16：每 4 位一組，最多 4 組） ---------- */
unsigned claTwoLevel(unsigned a, unsigned b, unsigned c0, int n, unsigned *cout) {
  unsigned g[16], p[16], c[17], Gk[4] = {0}, Pk[4] = {0}, cg[5], t[5], sum = 0, unusedG, unusedP;
  int m = n / 4;                                           /* 組數 */
  for (int i = 0; i < n; i++) {                            /* 第 1 個 gate delay：所有 g、p 同時算 */
    unsigned ai = (a >> i) & 1u, bi = (b >> i) & 1u;
    g[i] = ai & bi;                                        /* generate：自己就會產生進位 */
    p[i] = ai | bi;                                        /* propagate：進位進來就傳出去 */
  }
  for (int k = 0; k < m; k++)                              /* 第一層：每組的 G、P（和進位無關） */
    cla4(&g[4 * k], &p[4 * k], 0, t, &Gk[k], &Pk[k]);
  cla4(Gk, Pk, c0, cg, &unusedG, &unusedP);                /* 第二層：c4、c8、c12、c16 */
  for (int k = 0; k < m; k++) {                            /* 回到第一層：用 c(4k) 算組內進位 */
    cla4(&g[4 * k], &p[4 * k], cg[k], t, &unusedG, &unusedP);
    for (int j = 0; j < 4; j++) c[4 * k + j] = t[j];
  }
  c[n] = cg[m];
  for (int i = 0; i < n; i++)
    sum |= (((a >> i) ^ (b >> i) ^ c[i]) & 1u) << i;       /* s(i) = a ⊕ b ⊕ c(i) */
  *cout = c[n];
  return sum;
}

/* ---------- gate delay 模型 ---------- */
void claDelay(int L, int *tCout, int *tSum) {
  int tG = 1, tP = 1;                       /* 第 0 層：g、p 各 1 個 gate delay */
  for (int k = 1; k < L; k++) {             /* 往上一層：G 多 2（AND-OR）、P 多 1（AND） */
    tG = (tG > tP ? tG : tP) + 2;
    tP = tP + 1;
  }
  int tc = tG + 2;                          /* 最上層：c = G + P·c0 這類式子，再 2 層 */
  *tCout = tc;
  for (int k = 1; k < L; k++) tc += 2;      /* 往下一層：拿上層的進位再算一次組內進位 */
  *tSum = tc + 1;                           /* s(i) = (a ⊕ b) ⊕ c(i)，a ⊕ b 早就算好 */
}

/* ---------- Carry-select ---------- */
unsigned carrySelect(unsigned a, unsigned b, unsigned c0, int n, unsigned *cout) {
  int h = n / 2;
  unsigned mask = (1u << h) - 1, cLo, cHi0, cHi1;
  unsigned lo  = rippleAdd(a & mask, b & mask, c0, h, &cLo);
  unsigned hi0 = rippleAdd(a >> h, b >> h, 0, n - h, &cHi0);  /* 先假設進位是 0 */
  unsigned hi1 = rippleAdd(a >> h, b >> h, 1, n - h, &cHi1);  /* 同時假設進位是 1 */
  *cout = cLo ? cHi1 : cHi0;                                 /* mux：低半部的進位到了才選 */
  return lo | ((cLo ? hi1 : hi0) << h);
}

/* ---------- Carry-skip ---------- */
unsigned carrySkip(unsigned a, unsigned b, unsigned c0, int n, int k, unsigned *cout) {
  unsigned sum = 0, c = c0;
  for (int base = 0; base < n; base += k) {
    int w = n - base < k ? n - base : k;
    unsigned m = (1u << w) - 1, allP = 1, cb;
    for (int i = base; i < base + w; i++)
      allP &= ((a >> i) ^ (b >> i)) & 1u;                    /* 區塊 P：每一位都要 a ⊕ b = 1 */
    sum |= rippleAdd((a >> base) & m, (b >> base) & m, c, w, &cb) << base;
    c = allP ? c : cb;                                       /* 全部 propagate：進位直接跳過 */
  }
  *cout = c;
  return sum;
}

/* ===================== 以下只用來驗證 ===================== */

/* 用 OR 版 propagate 做 skip（錯誤示範）：a = b = 1 的位元也算 propagate */
static unsigned skipWithOr(unsigned a, unsigned b, unsigned c0, int n, int k) {
  unsigned c = c0, cb;
  for (int base = 0; base < n; base += k) {
    unsigned m = (1u << k) - 1, allP = 1;
    for (int i = base; i < base + k; i++) allP &= ((a >> i) | (b >> i)) & 1u;
    rippleAdd((a >> base) & m, (b >> base) & m, c, k, &cb);
    c = allP ? c : cb;
  }
  return c;
}

/* 逐訊號模擬 16 位元兩層 CLA 每個進位出現的時間（和 claDelay 的公式互相驗證） */
static void cla16Times(int tc[17]) {
  int tGP = 1, tGk = 3, tc0 = 0;
  tc[0] = tc0;
  int top[5];
  top[0] = tc0;
  for (int k = 1; k <= 4; k++) top[k] = (tGk > tc0 ? tGk : tc0) + 2;   /* 第二層：G、P 3 之後再 2 */
  for (int k = 0; k < 4; k++) {
    tc[4 * k] = top[k];
    for (int j = 1; j < 4; j++) tc[4 * k + j] = (tGP > top[k] ? tGP : top[k]) + 2;
  }
  tc[16] = top[4];
}

static unsigned rnd16(void) { return ((unsigned)rand() << 8 ^ (unsigned)rand()) & 0xFFFFu; }

int main(void) {
  int bad = 0;
  /* 1. 8 位元全部組合：ripple、carry-select、carry-skip 都要等於 a + b */
  for (unsigned a = 0; a < 256; a++)
    for (unsigned b = 0; b < 256; b++)
      for (unsigned c0 = 0; c0 < 2; c0++) {
        unsigned want = a + b + c0, co, s;
        s = rippleAdd(a, b, c0, 8, &co);
        if ((s | co << 8) != want) bad++;
        s = carrySelect(a, b, c0, 8, &co);
        if ((s | co << 8) != want) bad++;
        s = carrySkip(a, b, c0, 8, 4, &co);
        if ((s | co << 8) != want) bad++;
        s = carrySkip(a, b, c0, 8, 3, &co);
        if ((s | co << 8) != want) bad++;
      }
  /* 2a. 4 位元 CLA：全部組合 */
  for (unsigned a = 0; a < 16; a++)
    for (unsigned b = 0; b < 16; b++)
      for (unsigned c0 = 0; c0 < 2; c0++) {
        unsigned co, s = claAdd4(a, b, c0, &co);
        if ((s | co << 4) != a + b + c0) bad++;
      }
  /* 2. 兩層 CLA：8 位元全部組合；16 位元隨機 200000 組 + 邊界；12 位元隨機 */
  for (unsigned a = 0; a < 256; a++)
    for (unsigned b = 0; b < 256; b++) {
      unsigned co, s = claTwoLevel(a, b, a & 1u, 8, &co);
      if ((s | co << 8) != a + b + (a & 1u)) bad++;
    }
  srand(12345);
  for (int k = 0; k < 200000; k++) {
    unsigned a = rnd16(), b = rnd16(), c0 = (unsigned)(k & 1), co;
    if (k == 0) { a = 0xFFFF; b = 0x0001; c0 = 0; }
    if (k == 1) { a = 0xFFFF; b = 0xFFFF; c0 = 1; }
    unsigned s = claTwoLevel(a, b, c0, 16, &co);
    if ((s | co << 16) != a + b + c0) bad++;
    unsigned a12 = a & 0xFFFu, b12 = b & 0xFFFu;
    s = claTwoLevel(a12, b12, c0, 12, &co);
    if ((s | co << 12) != a12 + b12 + c0) bad++;
  }
  printf("adder mismatches: %d\n", bad);

  /* 3. 範例：0x5A3C + 0x37E9 */
  unsigned co, s = claTwoLevel(0x5A3C, 0x37E9, 0, 16, &co);
  printf("0x5A3C + 0x37E9 = 0x%04X, cout = %u\n", s, co);

  /* 4. 延遲：ripple 2n，CLA 各層 */
  for (int L = 1; L <= 3; L++) {
    int tc, ts, n = 1 << (2 * L);
    claDelay(L, &tc, &ts);
    printf("CLA %2d bits (L=%d): c(n) at %d, slowest sum at %d; ripple c(n) at %d, sum at %d\n",
           n, L, tc, ts, 2 * n, 2 * n - 1);
  }
  int tc[17], mx = 0;
  cla16Times(tc);
  printf("16-bit carry times:");
  for (int i = 0; i <= 16; i++) { printf(" c%d=%d", i, tc[i]); if (tc[i] > mx) mx = tc[i]; }
  printf("\nmax internal carry %d\n", mx);

  /* 5. 單層 CLA 的 gate 數：c(i) 要 i 個 AND、1 個 (i+1) 輸入 OR */
  int ns[] = {4, 8, 16, 32};
  for (int k = 0; k < 4; k++) {
    int n = ns[k], ands = 0;
    for (int i = 1; i <= n; i++) ands += i;
    printf("single-level CLA n=%2d: AND=%3d OR=%2d max fan-in=%d (+ g,p: %d gates)\n", n, ands, n, n + 1, 2 * n);
  }

  /* 6. carry-skip 用 OR 版 propagate 會出錯的組合數（4 位元一塊、8 位元） */
  int wrong = 0;
  for (unsigned a = 0; a < 256; a++)
    for (unsigned b = 0; b < 256; b++)
      for (unsigned c0 = 0; c0 < 2; c0++)
        if (skipWithOr(a, b, c0, 8, 4) != ((a + b + c0) >> 8)) wrong++;
  printf("skip with OR-propagate wrong carry-out: %d / 131072\n", wrong);

  /* 7. 4 位元例子 1011 + 0110 的 g、p、c */
  unsigned g[4], p[4], c[5], G, P;
  for (int i = 0; i < 4; i++) { g[i] = (0xBu >> i) & (0x6u >> i) & 1u; p[i] = ((0xBu >> i) | (0x6u >> i)) & 1u; }
  cla4(g, p, 0, c, &G, &P);
  printf("1011+0110: c1..c4 = %u%u%u%u, G=%u P=%u\n", c[1], c[2], c[3], c[4], G, P);
  return bad != 0;
}
