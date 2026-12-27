/* Multiplication and Division Hardware 乘法與除法硬體
 * 用 n 位元（n ≤ 15）的暫存器模擬：第一版乘法器、改良版乘法器、Booth（radix-2、radix-4）、
 * restoring 與 non-restoring 除法、有號除法的符號規則、MIPS mult 的溢位檢查。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined booth-multiplication.c
 */
#include <stdio.h>
#include <stdint.h>
#include <stdlib.h>

/* 把 bits 位元的 pattern 解讀成二補數 */
static int32_t toSigned(uint32_t u, int bits) {
  return ((u >> (bits - 1)) & 1u) ? (int32_t)((int64_t)u - ((int64_t)1 << bits)) : (int32_t)u;
}

/* ---------- 第一版乘法器：2n 位元的 Multiplicand、ALU、Product ---------- */
uint32_t mulV1(uint32_t mcand, uint32_t mplier, int n, int *adds) {
  uint32_t mask2 = (1u << (2 * n)) - 1;
  uint32_t product = 0;                       /* 2n 位元，一開始是 0 */
  *adds = 0;
  for (int i = 0; i < n; i++) {               /* 重複 n 次 */
    if (mplier & 1u) {                        /* 1. 檢查 Multiplier 最低位 */
      product = (product + mcand) & mask2;    /* 1a. Product += Multiplicand（2n 位元加法） */
      (*adds)++;
    }
    mcand = (mcand << 1) & mask2;             /* 2. Multiplicand 左移 1 位 */
    mplier >>= 1;                             /* 3. Multiplier 右移 1 位 */
  }
  return product;
}

/* ---------- 改良版乘法器：n 位元 Multiplicand 與 ALU，Multiplier 放 Product 右半 ---------- */
uint32_t mulImproved(uint32_t mcand, uint32_t mplier, int n) {
  uint32_t maskN = (1u << n) - 1;
  uint32_t hi = 0, lo = mplier & maskN;       /* Product：左半清 0，右半放 Multiplier */
  for (int i = 0; i < n; i++) {
    uint32_t carry = 0;
    if (lo & 1u) {                            /* 看 Product 最右邊那一位 */
      hi += mcand;                            /* 左半 + Multiplicand（n 位元 ALU） */
      carry = hi >> n;                        /* ALU 的進位，右移時補進最左邊 */
      hi &= maskN;
    }
    lo = (lo >> 1) | ((hi & 1u) << (n - 1));  /* Product 整個右移 1 位 */
    hi = (hi >> 1) | (carry << (n - 1));
  }
  return (hi << n) | lo;                      /* 2n 位元乘積 */
}

/* ---------- Booth 演算法：A、Q、Q-1 三個暫存器 ---------- */
int32_t booth(int32_t m, int32_t q, int n, int *adds, int *subs) {
  uint32_t mask = (1u << n) - 1, sign = 1u << (n - 1);
  uint32_t M = (uint32_t)m & mask;
  uint32_t A = 0, Q = (uint32_t)q & mask, Q_1 = 0;  /* A 清 0，Q 放乘數，Q-1 補 0 */
  *adds = *subs = 0;
  for (int i = 0; i < n; i++) {
    uint32_t pair = ((Q & 1u) << 1) | Q_1;          /* 看 (Q0, Q-1) */
    if (pair == 2u) {                               /* 10：一串 1 的開頭 */
      A = (A - M) & mask; (*subs)++;                /*     A = A - M */
    } else if (pair == 1u) {                        /* 01：一串 1 的結尾 */
      A = (A + M) & mask; (*adds)++;                /*     A = A + M */
    }                                               /* 00、11：不加不減 */
    Q_1 = Q & 1u;                                   /* A、Q、Q-1 一起算術右移 1 位 */
    Q = (Q >> 1) | ((A & 1u) << (n - 1));
    A = (A >> 1) | (A & sign);                      /* A 的符號位複製一份 */
  }
  return toSigned((A << n) | Q, 2 * n);             /* 2n 位元乘積 = A:Q */
}

/* ---------- Radix-4（modified）Booth：一次看三位、處理兩位 ---------- */
int32_t booth4(int32_t m, int32_t q, int n, int *ops) {
  static const int digit[8] = {0, 1, 1, 2, -2, -1, -1, 0};  /* (Q[i+1], Q[i], Q[i-1]) → 倍數 */
  uint32_t Q = ((uint32_t)q & ((1u << n) - 1)) << 1;        /* 最右邊補 Q-1 = 0；n 為偶數 */
  int64_t product = 0;
  *ops = 0;
  for (int i = 0; i < n; i += 2) {
    int d = digit[(Q >> i) & 7u];                           /* 三位一組查表：0、±M、±2M */
    if (d != 0) (*ops)++;
    product += (int64_t)d * m * ((int64_t)1 << i);          /* 加上 d × M × 4^(i/2) */
  }
  return (int32_t)product;
}

/* ---------- Restoring division：A（n+1 位元）、Q（n 位元）、M ---------- */
void restoringDiv(uint32_t dividend, uint32_t divisor, int n,
                  uint32_t *quo, uint32_t *rem, int *adds, int *subs) {
  uint32_t maskN = (1u << n) - 1;
  int32_t A = 0, M = (int32_t)divisor;          /* A 多 1 位當符號，判斷夠不夠減 */
  uint32_t Q = dividend & maskN;                /* Q 一開始放被除數 */
  *adds = *subs = 0;
  for (int i = 0; i < n; i++) {
    A = A * 2 + (int32_t)((Q >> (n - 1)) & 1u); /* 1. A:Q 一起左移 1 位 */
    Q = (Q << 1) & maskN;
    A -= M; (*subs)++;                          /* 2. 試減：A = A - M */
    if (A < 0) {                                /* 3a. 不夠減：商 0 */
      A += M; (*adds)++;                        /*     加回去還原 */
    } else {
      Q |= 1u;                                  /* 3b. 夠減：商 1 */
    }
  }
  *quo = Q; *rem = (uint32_t)A;                 /* Q 是商，A 是餘數 */
}

/* ---------- Non-restoring division：負的時候不還原，下一輪改用加 ---------- */
void nonRestoringDiv(uint32_t dividend, uint32_t divisor, int n,
                     uint32_t *quo, uint32_t *rem, int *adds, int *subs) {
  uint32_t maskN = (1u << n) - 1;
  int32_t A = 0, M = (int32_t)divisor;
  uint32_t Q = dividend & maskN;
  *adds = *subs = 0;
  for (int i = 0; i < n; i++) {
    int wasNeg = A < 0;                         /* 記下上一輪結束時 A 的正負 */
    A = A * 2 + (int32_t)((Q >> (n - 1)) & 1u); /* 1. A:Q 一起左移 1 位 */
    Q = (Q << 1) & maskN;
    if (wasNeg) {
      A += M; (*adds)++;                        /* 2a. 上一輪是負的：A = A + M */
    } else {
      A -= M; (*subs)++;                        /* 2b. 上一輪 ≥ 0：A = A - M */
    }
    if (A >= 0) Q |= 1u;                        /* 3. A ≥ 0 商 1，否則商 0 */
  }
  if (A < 0) {                                  /* 4. 最後 A 是負的：加回一次 */
    A += M; (*adds)++;
  }
  *quo = Q; *rem = (uint32_t)A;
}

/* ---------- 第一版除法器：2n 位元 Divisor 從左半開始右移，做 n+1 輪 ---------- */
void divV1(uint32_t dividend, uint32_t divisor, int n, int restoring,
           uint32_t *quo, int *adds, int *subs) {
  int64_t rem = dividend, div = (int64_t)divisor << n;
  uint32_t q = 0;
  int neg = 0;
  *adds = *subs = 0;
  for (int i = 0; i <= n; i++) {
    if (!restoring && neg) { rem += div; (*adds)++; }
    else { rem -= div; (*subs)++; }
    neg = rem < 0;
    if (restoring && neg) { rem += div; (*adds)++; neg = 0; q <<= 1; }
    else q = (q << 1) | (uint32_t)!neg;
    div >>= 1;
  }
  *quo = q;
}

/* ---------- 有號除法：先做無號除法，再補符號 ---------- */
void signedDiv(int32_t a, int32_t b, int n, int32_t *q, int32_t *r) {
  uint32_t ua = a < 0 ? (uint32_t)-a : (uint32_t)a;  /* 先取絕對值 */
  uint32_t ub = b < 0 ? (uint32_t)-b : (uint32_t)b;
  uint32_t uq, ur;
  int adds, subs;
  restoringDiv(ua, ub, n, &uq, &ur, &adds, &subs);   /* 無號除法 */
  *q = (a < 0) != (b < 0) ? -(int32_t)uq : (int32_t)uq; /* 商：兩數異號就是負的 */
  *r = a < 0 ? -(int32_t)ur : (int32_t)ur;           /* 餘數：和被除數同號 */
}

/* ---------- MIPS mult / multu 之後，軟體檢查 32 位元結果有沒有溢位 ---------- */
int multOverflow(int32_t a, int32_t b) {
  uint64_t p = (uint64_t)((int64_t)a * b);           /* mult：64 位元乘積放進 Hi:Lo */
  uint32_t hi = (uint32_t)(p >> 32), lo = (uint32_t)p;
  return hi != ((lo >> 31) ? 0xFFFFFFFFu : 0u);      /* Hi 必須全是 Lo 的符號位 */
}

int multuOverflow(uint32_t a, uint32_t b) {
  uint64_t p = (uint64_t)a * b;                      /* multu：無號乘積 */
  return (uint32_t)(p >> 32) != 0u;                  /* Hi 不是 0 就放不進 32 位元 */
}

int main(void) {
  int bad = 0;
  for (int n = 4; n <= 8; n++) {
    int lo = -(1 << (n - 1)), hi = (1 << (n - 1)) - 1, top = (1 << n) - 1;
    for (int a = 0; a <= top; a++)
      for (int b = 0; b <= top; b++) {
        int adds;
        if (mulV1((uint32_t)a, (uint32_t)b, n, &adds) != (uint32_t)(a * b)) bad++;
        if (mulImproved((uint32_t)a, (uint32_t)b, n) != (uint32_t)(a * b)) bad++;
        if (b == 0) continue;
        uint32_t q, r; int ad, sb;
        restoringDiv((uint32_t)a, (uint32_t)b, n, &q, &r, &ad, &sb);
        if (q != (uint32_t)(a / b) || r != (uint32_t)(a % b)) bad++;
        nonRestoringDiv((uint32_t)a, (uint32_t)b, n, &q, &r, &ad, &sb);
        if (q != (uint32_t)(a / b) || r != (uint32_t)(a % b)) bad++;
        divV1((uint32_t)a, (uint32_t)b, n, 1, &q, &ad, &sb);
        if (q != (uint32_t)(a / b)) bad++;
        divV1((uint32_t)a, (uint32_t)b, n, 0, &q, &ad, &sb);
        if (q != (uint32_t)(a / b)) bad++;
      }
    int boothMinFail = 0;
    for (int m = lo; m <= hi; m++)
      for (int q = lo; q <= hi; q++) {
        int ad, sb, ops;
        int32_t p = booth(m, q, n, &ad, &sb);
        if (p != m * q) { if (m == lo) boothMinFail++; else bad++; }
        if (n % 2 == 0 && booth4(m, q, n, &ops) != m * q) bad++;
        if (q != 0 && !(m == lo && q == -1)) {
          int32_t sq, sr;
          signedDiv(m, q, n, &sq, &sr);
          if (sq != m / q || sr != m % q) bad++;        /* C99 的 / 和 % 也是往 0 取整 */
        }
      }
    printf("n = %d：Booth 在被乘數 = %d 時錯 %d 組（n 位元的 A 放不下 -M）\n", n, lo, boothMinFail);
  }
  /* 考古題與頁面例子 */
  int ad, sb, ops;
  int32_t p;
  uint32_t q, r;
  printf("改良版 5-bit 00101 x 00011 = %u\n", mulImproved(5, 3, 5));
  p = booth(2, -3, 4, &ad, &sb);               /* 先算完再印，避免同一個 printf 裡的求值順序問題 */
  printf("Booth 4-bit 2 x (-3) = %d（加 %d、減 %d）\n", p, ad, sb);
  p = booth(5, 9, 5, &ad, &sb);
  printf("Booth 5-bit 5 x 9 = %d（加 %d、減 %d）\n", p, ad, sb);
  p = booth(3, 0x55, 8, &ad, &sb);
  printf("Booth 8-bit 3 x 01010101 = %d（加 %d、減 %d）\n", p, ad, sb);
  p = booth4(13, -7, 8, &ops);
  printf("Radix-4 8-bit 13 x (-7) = %d（%d 次加減）\n", p, ops);
  restoringDiv(7, 2, 4, &q, &r, &ad, &sb);
  printf("Restoring 4-bit 7 / 2 = %u ... %u（加 %d、減 %d）\n", q, r, ad, sb);
  nonRestoringDiv(7, 2, 4, &q, &r, &ad, &sb);
  printf("Non-restoring 4-bit 7 / 2 = %u ... %u（加 %d、減 %d）\n", q, r, ad, sb);
  divV1(7, 2, 4, 1, &q, &ad, &sb);
  printf("第一版 restoring 7 / 2 = %u（加 %d、減 %d）\n", q, ad, sb);
  divV1(7, 2, 4, 0, &q, &ad, &sb);
  printf("第一版 non-restoring 7 / 2 = %u（加 %d、減 %d）\n", q, ad, sb);
  int32_t sq, sr;
  signedDiv(-7, 2, 8, &sq, &sr);
  printf("-7 / 2 = %d ... %d\n", sq, sr);
  signedDiv(7, -2, 8, &sq, &sr);
  printf("7 / -2 = %d ... %d\n", sq, sr);
  printf("mult 65536 x 32768 溢位 = %d；mult -65536 x 32768 溢位 = %d\n",
         multOverflow(65536, 32768), multOverflow(-65536, 32768));
  printf("multu 65536 x 65535 溢位 = %d；65536 x 65536 溢位 = %d\n",
         multuOverflow(65536u, 65535u), multuOverflow(65536u, 65536u));
  printf(bad ? "FAIL：%d 組錯誤\n" : "全部正確（%d 組錯誤）\n", bad);
  return bad != 0;
}
