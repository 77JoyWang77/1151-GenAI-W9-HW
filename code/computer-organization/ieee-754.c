/* IEEE 754 Floating Point（IEEE 754 浮點數）
 * 任意格式（半精度、單精度、雙精度、自訂位數）的編碼與解碼、
 * round to nearest even、浮點加法（對齊、相加、正規化、捨入）與乘法，
 * 並用 memcpy 取出硬體真正存的位元來驗證。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined ieee-754.c -lm
 */
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <math.h>
#include <stdlib.h>

/* ---------- 格式：exponent 幾位、fraction 幾位 ---------- */
typedef struct { int ebits, fbits; } Format;
static const Format HALF = {5, 10}, SINGLE = {8, 23}, DOUBLE = {11, 52};

/* ---------- 用 memcpy 取出 float / double 的原始位元 ---------- */
uint32_t floatBits(float f) {
  uint32_t u;
  memcpy(&u, &f, sizeof u);          /* 不做數值轉換，原封不動複製 4 個 bytes */
  return u;
}

uint64_t doubleBits(double d) {
  uint64_t u;
  memcpy(&u, &d, sizeof u);
  return u;
}

float bitsToFloat(uint32_t u) {
  float f;
  memcpy(&f, &u, sizeof f);
  return f;
}

/* ---------- 解碼：位元 → 數值 ---------- */
double decode(uint64_t u, Format F) {
  int bias = (1 << (F.ebits - 1)) - 1;               /* 2^(k-1) - 1：單精度 127 */
  uint64_t expAll1 = (1ull << F.ebits) - 1;
  uint64_t s = (u >> (F.ebits + F.fbits)) & 1;       /* 最高位是 sign */
  uint64_t e = (u >> F.fbits) & expAll1;             /* 中間 ebits 位是 exponent */
  uint64_t f = u & ((1ull << F.fbits) - 1);          /* 最低 fbits 位是 fraction */
  double sg = s ? -1.0 : 1.0;
  if (e == expAll1) return f ? NAN : sg * INFINITY;  /* 指數全 1：∞ 或 NaN */
  if (e == 0)                                        /* 指數全 0：±0 或 denormal */
    return sg * ldexp((double)f, 1 - bias - F.fbits);            /* 0.f × 2^(1-bias) */
  return sg * ldexp((double)(f | 1ull << F.fbits), (int)e - bias - F.fbits); /* 1.f × 2^(e-bias) */
}

const char *kindOf(uint64_t u, Format F) {
  uint64_t expAll1 = (1ull << F.ebits) - 1;
  uint64_t e = (u >> F.fbits) & expAll1, f = u & ((1ull << F.fbits) - 1);
  if (e == expAll1) return f ? "NaN" : "infinity";
  if (e == 0) return f ? "denormal" : "zero";
  return "normal";
}

/* ---------- 編碼：數值 → 位元（round to nearest even） ---------- */
uint64_t encode(double x, Format F) {
  int bias = (1 << (F.ebits - 1)) - 1;
  uint64_t expAll1 = (1ull << F.ebits) - 1;
  uint64_t sign = signbit(x) ? 1 : 0;                /* -0.0 的 sign 也是 1 */
  uint64_t signBit = sign << (F.ebits + F.fbits);
  if (isnan(x)) return signBit | expAll1 << F.fbits | 1ull << (F.fbits - 1);  /* quiet NaN */
  if (isinf(x)) return signBit | expAll1 << F.fbits;                          /* ±∞ */
  x = fabs(x);
  if (x == 0.0) return signBit;                      /* +0 或 -0：全部是 0 */
  int E;
  frexp(x, &E);
  E -= 1;                                            /* x = 1.xxx × 2^E */
  if (E < 1 - bias) E = 1 - bias;                    /* 比最小 normal 小：denormal，指數固定 1 - bias */
  double s = ldexp(x, F.fbits + 2 - E);              /* 小數點後取 fbits 位，再多留 G、R 兩位 */
  uint64_t t = (uint64_t)s;
  int sticky = (s != (double)t);                     /* R 後面還有沒有 1 */
  uint64_t sig = t >> 2;                             /* 含隱藏位的 significand */
  int g = (int)(t >> 1 & 1), r = (int)(t & 1);
  if (g && (r || sticky || (sig & 1))) sig++;        /* round to nearest even */
  if (sig >> (F.fbits + 1)) { sig >>= 1; E++; }      /* 進位成 10.000…，重新正規化 */
  if (E > bias) return signBit | expAll1 << F.fbits; /* 超過最大的指數：溢位成 ∞ */
  uint64_t expField = (sig >> F.fbits) ? (uint64_t)(E + bias) : 0;  /* 沒有隱藏位 → denormal */
  return signBit | expField << F.fbits | (sig & ((1ull << F.fbits) - 1));
}

/* ---------- 浮點加法：對齊 → 相加 → 正規化 → 捨入（只處理有限數） ---------- */
uint64_t fpAdd(uint64_t a, uint64_t b, Format F) {
  int fb = F.fbits, sh = F.ebits + F.fbits;
  uint64_t expAll1 = (1ull << F.ebits) - 1, hidden = 1ull << fb;
  uint64_t sa = a >> sh & 1, sb = b >> sh & 1;
  int ea = (int)(a >> fb & expAll1), eb = (int)(b >> fb & expAll1);
  uint64_t ma = a & (hidden - 1), mb = b & (hidden - 1);
  if (ea) ma |= hidden; else ea = 1;                 /* normal 補回隱藏的 1；denormal 指數當 1 */
  if (eb) mb |= hidden; else eb = 1;
  ma <<= 3; mb <<= 3;                                /* 後面多留 G、R、S 三位 */
  if (ea < eb || (ea == eb && ma < mb)) {            /* 讓 a 是絕對值較大的那個 */
    uint64_t t = sa; sa = sb; sb = t;
    t = ma; ma = mb; mb = t;
    int te = ea; ea = eb; eb = te;
  }
  int d = ea - eb;                                   /* 1. 對齊：指數小的往右移 d 位 */
  if (d > fb + 3) mb = (mb != 0);                    /*    全部移出去，只留下 sticky */
  else if (d > 0) mb = (mb >> d) | ((mb & ((1ull << d) - 1)) != 0);  /* 移出去的 OR 進 sticky */
  uint64_t m = (sa == sb) ? ma + mb : ma - mb;       /* 2. 同號相加、異號相減 */
  if (m == 0) return (sa & sb) << sh;                /*    x - x = +0（兩個 -0 相加才是 -0） */
  int e = ea;
  if (m >> (fb + 4)) { m = (m >> 1) | (m & 1); e++; }   /* 3. 正規化：進位成 1x.xxx → 右移 1 */
  while (!(m >> (fb + 3)) && e > 1) { m <<= 1; e--; }   /*    開頭是 0 → 左移，最多到 denormal */
  uint64_t sig = m >> 3;
  int g = (int)(m >> 2 & 1), r = (int)(m >> 1 & 1), s = (int)(m & 1);
  if (g && (r || s || (sig & 1))) sig++;             /* 4. round to nearest even */
  if (sig >> (fb + 1)) { sig >>= 1; e++; }           /*    捨入又進位 → 再右移 1 */
  if (e >= (int)expAll1) return sa << sh | expAll1 << fb;   /* 5. 指數超出範圍：溢位成 ∞ */
  uint64_t expField = (sig & hidden) ? (uint64_t)e : 0;     /*    沒有隱藏位 → denormal */
  return sa << sh | expField << fb | (sig & (hidden - 1));
}

/* ---------- 浮點乘法（單精度，只處理 normal 的輸入與結果） ---------- */
uint32_t fpMul(uint32_t a, uint32_t b) {
  uint32_t sign = (a >> 31) ^ (b >> 31);                    /* 1. 符號：XOR */
  int e = (int)(a >> 23 & 0xFF) + (int)(b >> 23 & 0xFF) - 127;  /* 2. 指數相加，多加的 bias 減掉 */
  uint64_t p = (uint64_t)((a & 0x7FFFFFu) | 0x800000u)
             * ((b & 0x7FFFFFu) | 0x800000u);               /* 3. 24 位 × 24 位 = 48 位 */
  if (p >> 47) e++; else p <<= 1;                           /* 4. 乘積在 [1, 4)：≥ 2 時指數 +1 */
  uint64_t sig = p >> 24;                                   /*    取最高 24 位 */
  int g = (int)(p >> 23 & 1), rs = (p & 0x7FFFFFu) != 0;    /*    下一位是 G，其餘 OR 成 sticky */
  if (g && (rs || (sig & 1))) sig++;                        /* 5. round to nearest even */
  if (sig >> 24) { sig >>= 1; e++; }
  if (e >= 255) return sign << 31 | 0x7F800000u;            /* 溢位 → ∞ */
  if (e <= 0) return sign << 31;                            /* 簡化：太小直接當 0 */
  return sign << 31 | (uint32_t)e << 23 | (uint32_t)(sig & 0x7FFFFFu);
}

/* ---------- 測試 ---------- */
static int fails = 0;
static void check(int ok, const char *what) {
  if (!ok) { printf("FAIL: %s\n", what); fails++; }
}

static uint32_t rnd32(void) {
  return (uint32_t)(rand() & 0xFFFF) << 16 | (uint32_t)(rand() & 0xFFFF);
}

static void show(const char *label, double x, Format F) {
  uint64_t u = encode(x, F);
  int w = (1 + F.ebits + F.fbits) / 4;
  printf("%-22s -> 0x%0*llX  (%s, 存進去的值 %.17g)\n", label, w,
         (unsigned long long)u, kindOf(u, F), decode(u, F));
}

int main(void) {
  /* 1. 題目常見的編碼 */
  show("-0.75 單精度", -0.75, SINGLE);
  show("3.125 單精度", 3.125, SINGLE);
  show("-13.25 單精度", -13.25, SINGLE);
  show("0.1 單精度", 0.1, SINGLE);
  show("-5.0 半精度", -5.0, HALF);
  show("+2.5 半精度", 2.5, HALF);
  show("-0.75 雙精度", -0.75, DOUBLE);
  show("1.625*2^-130 單精度", ldexp(1.625, -130), SINGLE);
  show("16777217 單精度", 16777217.0, SINGLE);
  show("16777219 單精度", 16777219.0, SINGLE);
  show("1e39 單精度", 1e39, SINGLE);
  show("70000 半精度", 70000.0, HALF);
  show("65519 半精度", 65519.0, HALF);
  show("-0.0 單精度", -0.0, SINGLE);
  check(encode(-0.75, SINGLE) == 0xBF400000u, "-0.75");
  check(encode(3.125, SINGLE) == 0x40480000u, "3.125");
  check(encode(-5.0, HALF) == 0xC500u && encode(2.5, HALF) == 0x4100u, "half -5, 2.5");
  check(encode(ldexp(1.625, -130), SINGLE) == 0x000D0000u, "denormal 1.101 x 2^-130");

  /* 2. 解碼 */
  printf("0xBF600000 = %g\n", decode(0xBF600000u, SINGLE));
  printf("最小 denormal = %g = 2^%d\n", decode(1, SINGLE), -149);
  printf("最小 normal   = %g\n", decode(0x00800000u, SINGLE));
  printf("最大 normal   = %.9g\n", decode(0x7F7FFFFFu, SINGLE));
  printf("半精度最大    = %g，最小 denormal = %g\n", decode(0x7BFFu, HALF), decode(1, HALF));
  check(decode(1, SINGLE) == ldexp(1.0, -149), "min denormal");
  check(decode(0x00800000u, SINGLE) == ldexp(1.0, -126), "min normal");

  /* 3. 自己的 encode / decode 和硬體（memcpy 取出的位元）比對 */
  srand(754);
  for (int i = 0; i < 200000; i++) {
    uint32_t u = rnd32();
    float f = bitsToFloat(u);
    if (isnan(f)) continue;
    check(decode(u, SINGLE) == (double)f, "decode == 硬體");
    check(encode((double)f, SINGLE) == u, "encode(decode(u)) == u");
    double d = ldexp((double)rnd32() / 4294967296.0 + 0.5, (rand() % 300) - 150);
    if (rand() & 1) d = -d;
    check(encode(d, SINGLE) == floatBits((float)d), "encode == (float)d");
    check(encode(d, DOUBLE) == doubleBits(d), "encode 雙精度 == 硬體");
  }

  /* 4. fpAdd、fpMul 和硬體的 float 運算比對 */
  for (int i = 0; i < 300000; i++) {
    uint32_t a = rnd32(), b = rnd32();
    if (i % 3 == 0) b = (b & 0x807FFFFFu) | ((a >> 23 & 0xFF) + (uint32_t)(rand() % 5) - 2) % 255 << 23;
    float fa = bitsToFloat(a), fb = bitsToFloat(b);
    if (!isfinite(fa) || !isfinite(fb)) continue;
    float sum = fa + fb;
    check(fpAdd(a, b, SINGLE) == floatBits(sum), "fpAdd == 硬體");
    uint32_t ea = a >> 23 & 0xFF, eb = b >> 23 & 0xFF;
    float prod = fa * fb;
    if (ea && eb && fpclassify(prod) == FP_NORMAL)
      check(fpMul(a, b) == floatBits(prod), "fpMul == 硬體");
  }
  for (uint32_t a = 0; a < 0x7C00u; a += 7)          /* 半精度：兩數和在 double 裡是精確的，再捨入一次 */
    for (uint32_t b = 0; b < 0x10000u; b += 251) {
      if ((b & 0x7C00u) == 0x7C00u) continue;
      double exact = decode(a, HALF) + decode(b, HALF);
      uint64_t want = encode(exact, HALF);
      if (exact == 0.0) want = ((a & b) >> 15) << 15;
      check(fpAdd(a, b, HALF) == want, "fpAdd 半精度");
    }

  /* 5. 加法步驟的例子 */
  uint64_t r = fpAdd(encode(0.5, SINGLE), encode(-0.4375, SINGLE), SINGLE);
  printf("0.5 + (-0.4375) = %g (0x%08llX)\n", decode(r, SINGLE), (unsigned long long)r);
  r = fpAdd(encode(16777216.0, SINGLE), encode(1.0, SINGLE), SINGLE);
  printf("2^24 + 1 = %.0f\n", decode(r, SINGLE));
  r = fpAdd(encode(16777216.0, SINGLE), encode(3.0, SINGLE), SINGLE);
  printf("2^24 + 3 = %.0f\n", decode(r, SINGLE));
  r = fpAdd(encode(1.75, SINGLE), encode(1.75, SINGLE), SINGLE);
  printf("1.75 + 1.75 = %g\n", decode(r, SINGLE));
  printf("3.0 * -0.375 = %g\n", (double)bitsToFloat(fpMul(floatBits(3.0f), floatBits(-0.375f))));

  /* 6. 沒有結合律、加總順序 */
  float big = 1.5e38f, one = 1.0f;
  float left = (-big + big) + one, right = -big + (big + one);
  printf("(-1.5e38 + 1.5e38) + 1 = %g，-1.5e38 + (1.5e38 + 1) = %g\n", left, right);
  check(left == 1.0f && right == 0.0f, "結合律");
  float s1 = 0.0f, s2 = 0.0f;
  for (int i = 0; i < 1000000; i++) s1 += 0.1f;      /* 由前往後累加 */
  for (int k = 0; k < 1000; k++) {                   /* 先加成 1000 個小和再合起來 */
    float part = 0.0f;
    for (int i = 0; i < 1000; i++) part += 0.1f;
    s2 += part;
  }
  printf("一百萬個 0.1f：直接累加 %.1f，分段累加 %.1f（真正 100000）\n", s1, s2);

  printf(fails ? "有 %d 項失敗\n" : "全部通過\n", fails);
  return fails != 0;
}
