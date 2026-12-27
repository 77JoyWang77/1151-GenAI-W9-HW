/* Two's Complement and Overflow（二補數與溢位）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined twos-complement-overflow.c
 * n 位元的資料一律存在 unsigned 的低 n 位，用位元運算模擬硬體，避免有號數溢位的未定義行為。
 */
#include <stdio.h>
#include <stdint.h>
#include <assert.h>

/* ---------- 三種表示法：十進位 → n 位元 ---------- */
unsigned toSignMag(int x, int n) {
  unsigned mag = (unsigned)(x < 0 ? -x : x);           /* 先取絕對值 */
  return x < 0 ? (1u << (n - 1)) | mag : mag;          /* 負數：最高位放 1 */
}

unsigned toOnes(int x, int n) {
  unsigned mask = (1u << n) - 1;
  return x < 0 ? ~(unsigned)(-x) & mask : (unsigned)x; /* 負數：|x| 每一位取反 */
}

unsigned toTwos(int x, int n) {
  unsigned mask = (1u << n) - 1;
  return x < 0 ? (~(unsigned)(-x) + 1) & mask : (unsigned)x; /* 取反再加 1 */
}

/* ---------- 三種表示法：n 位元 → 十進位 ---------- */
int fromSignMag(unsigned u, int n) {
  int mag = (int)(u & ((1u << (n - 1)) - 1));          /* 去掉符號位，剩下的是絕對值 */
  return (u >> (n - 1)) & 1u ? -mag : mag;
}

int fromOnes(unsigned u, int n) {
  unsigned mask = (1u << n) - 1;
  return (u >> (n - 1)) & 1u ? -(int)(~u & mask) : (int)u; /* 負數：取反得到絕對值 */
}

int fromTwos(unsigned u, int n) {
  return (u >> (n - 1)) & 1u ? (int)u - (1 << n) : (int)u; /* MSB 的權重是 -2^(n-1) */
}

/* ---------- 符號延伸與零延伸 ---------- */
unsigned signExtend(unsigned u, int n, int m) {
  unsigned sign = (u >> (n - 1)) & 1u;
  unsigned high = ((1u << m) - 1) & ~((1u << n) - 1);  /* 第 n ~ m-1 位 */
  return sign ? u | high : u;                          /* 把符號位元複製到所有高位 */
}

unsigned zeroExtend(unsigned u, int n) {
  return u & ((1u << n) - 1);                          /* 高位一律補 0 */
}

/* ---------- 漣波加減法：逐位做全加器 ---------- */
typedef struct { unsigned sum, carry, overflow; } AddResult;

AddResult addSub(unsigned a, unsigned b, int sub, int n) {
  AddResult r = {0, 0, 0};
  unsigned c = (unsigned)sub;                          /* 減法：CarryIn = 1（+1） */
  unsigned cinMsb = 0;
  for (int i = 0; i < n; i++) {
    unsigned ai = (a >> i) & 1u;
    unsigned bi = ((b >> i) & 1u) ^ (unsigned)sub;     /* 減法：B 每一位反相 */
    if (i == n - 1) cinMsb = c;                        /* 記下進入最高位的進位 */
    unsigned s = ai ^ bi ^ c;                          /* 全加器的和 */
    c = (ai & bi) | (ai & c) | (bi & c);               /* 全加器的進位 */
    r.sum |= s << i;
  }
  r.carry = c;                                         /* 最高位送出的 CarryOut */
  r.overflow = cinMsb ^ c;                             /* 有號溢位：C_in XOR C_out */
  return r;
}

/* ---------- 一補數加法：end-around carry ---------- */
unsigned onesAdd(unsigned a, unsigned b, int n) {
  unsigned mask = (1u << n) - 1;
  unsigned s = a + b;
  if (s > mask) s = (s & mask) + 1;                    /* 最高位的進位要加回最低位 */
  return s & mask;
}

/* ---------- 32 位元的溢位偵測（軟體版） ---------- */
int addOverflowSigned(int32_t a, int32_t b) {
  uint32_t ua = (uint32_t)a, ub = (uint32_t)b, s = ua + ub; /* 用無號加，不會有未定義行為 */
  return (int)((~(ua ^ ub) & (ua ^ s)) >> 31);              /* a、b 同號，且和的符號不同 */
}

int subOverflowSigned(int32_t a, int32_t b) {
  uint32_t ua = (uint32_t)a, ub = (uint32_t)b, d = ua - ub;
  return (int)(((ua ^ ub) & (ua ^ d)) >> 31);               /* a、b 異號，且差和 a 的符號不同 */
}

int addCarryUnsigned(uint32_t a, uint32_t b) {
  return a + b < a;                                         /* 繞回來就會比 a 小：CarryOut = 1 */
}

int addCarryUnsignedNor(uint32_t a, uint32_t b) {
  uint32_t notA = ~a;                                       /* nor $t3, $t1, $zero：2^32 - 1 - a */
  return notA < b;                                          /* sltu：b > 2^32 - 1 - a 就溢位 */
}

/* ---------- 飽和運算 ---------- */
int8_t satAdd8(int8_t a, int8_t b) {
  int s = a + b;                                       /* 先用 int 算，不會溢位 */
  if (s > INT8_MAX) return INT8_MAX;                   /* 正溢位：停在 127 */
  if (s < INT8_MIN) return INT8_MIN;                   /* 負溢位：停在 -128 */
  return (int8_t)s;
}

uint8_t satAddU8(uint8_t a, uint8_t b) {
  unsigned s = (unsigned)a + b;
  return s > UINT8_MAX ? UINT8_MAX : (uint8_t)s;       /* 超過 255 就停在 255 */
}

/* ---------- 位移與乘除 2 的次方 ---------- */
int sllOverflow(unsigned u, int k, int n) {
  unsigned top = (u >> (n - 1 - k)) & ((1u << (k + 1)) - 1);  /* 被移出的 k 位加上新的符號位 */
  return !(top == 0 || top == (1u << (k + 1)) - 1);           /* 不是全 0 或全 1 就溢位 */
}

int divPow2(int x, int k) {
  int bias = x < 0 ? (1 << k) - 1 : 0;                 /* 負數先加 2^k - 1 */
  return (x + bias) >> k;                              /* 算術右移，結果往 0 取整，和 x / 2^k 相同 */
}

/* ---------- 1-bit ALU 串成 n-bit ALU ---------- */
typedef struct { unsigned ainvert, binvert, carryIn; int op; } Ctrl; /* op：0 AND、1 OR、2 加法、3 Less */

unsigned alu(unsigned a, unsigned b, Ctrl k, int n, int *zero, int *ovf) {
  unsigned res = 0, c = k.carryIn, set = 0;            /* 標準接法：CarryIn 和 Binvert 接在一起 */
  for (int i = 0; i < n; i++) {
    unsigned ai = ((a >> i) & 1u) ^ k.ainvert;
    unsigned bi = ((b >> i) & 1u) ^ k.binvert;
    unsigned sum = ai ^ bi ^ c;
    unsigned cout = (ai & bi) | (ai & c) | (bi & c);
    unsigned out = k.op == 0 ? (ai & bi) : k.op == 1 ? (ai | bi) : k.op == 2 ? sum : 0;
    if (i == n - 1) { set = sum; *ovf = (int)(c ^ cout); }  /* MSB：Set 取加法器的和，不是 CarryOut */
    c = cout;
    res |= out << i;
  }
  if (k.op == 3) res = set;                            /* Less0 = Set，其他位的 Less 接 0 */
  *zero = (res == 0);                                  /* 所有 Result 經 NOR 得到 Zero */
  return res;
}

/* ---------- 測試 ---------- */
static void printBits(unsigned u, int n) {
  for (int i = n - 1; i >= 0; i--) putchar((u >> i) & 1u ? '1' : '0');
}

int main(void) {
  /* 1. 三種表示法來回轉換：n = 4~8 全部範圍 */
  for (int n = 4; n <= 8; n++) {
    int hi = (1 << (n - 1)) - 1;
    for (int x = -hi - 1; x <= hi; x++) {
      assert(fromTwos(toTwos(x, n), n) == x);
      if (x >= -hi) {
        assert(fromSignMag(toSignMag(x, n), n) == x);
        assert(fromOnes(toOnes(x, n), n) == x);
      }
    }
  }
  /* 4 位元的 16 種 pattern 在四種解讀下的值（圖 1） */
  printf("pattern  unsigned  sign-mag  ones  twos\n");
  for (unsigned u = 0; u < 16; u++) {
    printBits(u, 4);
    printf("  %8u  %8d  %4d  %4d\n", u, fromSignMag(u, 4), fromOnes(u, 4), fromTwos(u, 4));
  }
  printf("-13 (8-bit): SM=0x%02X ones=0x%02X twos=0x%02X\n", toSignMag(-13, 8), toOnes(-13, 8), toTwos(-13, 8));
  printf("1011: SM=%d ones=%d twos=%d\n", fromSignMag(0xB, 4), fromOnes(0xB, 4), fromTwos(0xB, 4));

  /* 2. 符號延伸保持數值不變 */
  for (int n = 4; n <= 8; n++)
    for (unsigned u = 0; u < (1u << n); u++)
      assert(fromTwos(signExtend(u, n, 16), 16) == fromTwos(u, n));
  printf("signExtend(0xF3, 8, 16) = 0x%04X, zeroExtend = 0x%04X\n", signExtend(0xF3, 8, 16), zeroExtend(0xF3, 8));

  /* 3. addSub 的 carry、overflow 和真正的數學結果比對（n = 4~8 全部組合） */
  for (int n = 4; n <= 8; n++) {
    unsigned M = 1u << n;
    for (unsigned a = 0; a < M; a++)
      for (unsigned b = 0; b < M; b++)
        for (int sub = 0; sub <= 1; sub++) {
          AddResult r = addSub(a, b, sub, n);
          int sa = fromTwos(a, n), sb = fromTwos(b, n);
          int exact = sub ? sa - sb : sa + sb;
          int lo = -(1 << (n - 1)), hi = (1 << (n - 1)) - 1;
          assert(r.sum == (sub ? (a - b) & (M - 1) : (a + b) & (M - 1)));
          assert((int)r.overflow == (exact < lo || exact > hi));
          /* 無號：加法 CarryOut = 1 代表超過 2^n - 1；減法 CarryOut = 0 代表借位（a < b） */
          assert(sub ? (r.carry == (a >= b)) : (r.carry == (a + b >= M)));
        }
  }
  /* 4 位元 256 組 (A, B) 中，有號溢位與 CarryOut 的組數 */
  int nOvf = 0, nCarry = 0, nBoth = 0;
  for (unsigned a = 0; a < 16; a++)
    for (unsigned b = 0; b < 16; b++) {
      AddResult r = addSub(a, b, 0, 4);
      nOvf += (int)r.overflow; nCarry += (int)r.carry; nBoth += (int)(r.overflow & r.carry);
    }
  printf("4-bit add: overflow pairs=%d carry pairs=%d both=%d\n", nOvf, nCarry, nBoth);

  /* 頁面與題目用到的例子 */
  unsigned ex[][3] = { {0x7, 0x1, 0}, {0xF, 0x1, 0}, {0x8, 0xF, 0}, {0x5, 0xD, 0}, {0x6, 0x3, 0},
                       {0x50, 0xB0, 1}, {0x7, 0x8, 1}, {0x3, 0x5, 1}, {0xC, 0xC, 0}, {0x9, 0xA, 0} };
  for (unsigned i = 0; i < sizeof ex / sizeof ex[0]; i++) {
    int n = ex[i][0] > 0xF || ex[i][1] > 0xF ? 8 : 4;
    AddResult r = addSub(ex[i][0], ex[i][1], (int)ex[i][2], n);
    printBits(ex[i][0], n); printf(ex[i][2] ? " - " : " + "); printBits(ex[i][1], n);
    printf(" = "); printBits(r.sum, n);
    printf("  C=%u V=%u  (signed %d %c %d -> %d)\n", r.carry, r.overflow, fromTwos(ex[i][0], n),
           ex[i][2] ? '-' : '+', fromTwos(ex[i][1], n), fromTwos(r.sum, n));
  }

  /* 4. 一補數的 end-around carry */
  assert(fromOnes(onesAdd(toOnes(-3, 4), toOnes(5, 4), 4), 4) == 2);
  assert(fromOnes(onesAdd(toOnes(-2, 4), toOnes(-4, 4), 4), 4) == -6);
  printf("ones: -3 + 5 = %d\n", fromOnes(onesAdd(toOnes(-3, 4), toOnes(5, 4), 4), 4));

  /* 5. 32 位元溢位偵測 */
  assert(addOverflowSigned(INT32_MAX, 1) && !addOverflowSigned(INT32_MAX, -1));
  assert(addOverflowSigned(INT32_MIN, -1) && !addOverflowSigned(-5, 3));
  assert(subOverflowSigned(INT32_MIN, 1) && subOverflowSigned(0, INT32_MIN) && !subOverflowSigned(-1, INT32_MIN));
  uint32_t samples[] = {0u, 1u, 2u, 0x7FFFFFFFu, 0x80000000u, 0xFFFFFFFEu, 0xFFFFFFFFu, 12345u};
  for (int i = 0; i < 8; i++)
    for (int j = 0; j < 8; j++) {
      uint64_t s = (uint64_t)samples[i] + samples[j];
      assert(addCarryUnsigned(samples[i], samples[j]) == (s > 0xFFFFFFFFu));
      assert(addCarryUnsignedNor(samples[i], samples[j]) == (s > 0xFFFFFFFFu));
    }

  /* 6. 飽和運算 */
  assert(satAdd8(100, 50) == 127 && satAdd8(-100, -50) == -128 && satAdd8(100, -50) == 50);
  assert(satAddU8(200, 100) == 255 && satAddU8(20, 30) == 50);
  printf("sat: 100+50=%d, wrap=%d; u8 200+100=%u, wrap=%u\n", satAdd8(100, 50),
         fromTwos((100u + 50u) & 0xFFu, 8), satAddU8(200, 100), (200u + 100u) & 0xFFu);

  /* 7. 位移：左移溢位、算術右移與除法 */
  for (int n = 4; n <= 8; n++)
    for (unsigned u = 0; u < (1u << n); u++)
      for (int k = 1; k < n - 1; k++) {
        int v = fromTwos(u, n) * (1 << k);
        int fits = v >= -(1 << (n - 1)) && v <= (1 << (n - 1)) - 1;
        assert(sllOverflow(u, k, n) == !fits);
      }
  for (int x = -40; x <= 40; x++)
    for (int k = 1; k <= 3; k++) assert(divPow2(x, k) == x / (1 << k));
  printf("-5 >> 2 = %d, -5 / 4 = %d, divPow2(-5, 2) = %d\n", -5 >> 2, -5 / 4, divPow2(-5, 2));
  printf("-7 >> 1 = %d, -7 / 2 = %d, divPow2(-7, 1) = %d\n", -7 >> 1, -7 / 2, divPow2(-7, 1));

  /* 8. ALU：減法、slt、NAND、Zero；4 位元所有組合 */
  for (unsigned a = 0; a < 16; a++)
    for (unsigned b = 0; b < 16; b++) {
      int z, v, sa = fromTwos(a, 4), sb = fromTwos(b, 4);
      Ctrl sub = {0, 1, 1, 2}, slt = {0, 1, 1, 3}, nand = {1, 1, 0, 1}, nor = {1, 1, 0, 0};
      Ctrl aMinusBMinus1 = {0, 1, 0, 2}, bMinusA = {1, 0, 1, 2}, bMinusAMinus1 = {1, 0, 0, 2}, bltA = {1, 0, 1, 3};
      assert(alu(a, b, sub, 4, &z, &v) == ((a - b) & 0xFu) && z == (a == b));
      unsigned s = alu(a, b, slt, 4, &z, &v);
      assert((s ^ (unsigned)v) == (unsigned)(sa < sb));   /* 修正版 slt：Set XOR Overflow */
      if (!v) assert(s == (unsigned)(sa < sb));            /* 沒溢位時 Set 就是答案 */
      assert(alu(a, b, nand, 4, &z, &v) == (~(a & b) & 0xFu));
      assert(alu(a, b, nor, 4, &z, &v) == (~(a | b) & 0xFu));
      assert(alu(a, b, aMinusBMinus1, 4, &z, &v) == ((a - b - 1) & 0xFu));   /* a + ~b */
      assert(alu(a, b, bMinusA, 4, &z, &v) == ((b - a) & 0xFu));             /* ~a + b + 1 */
      assert(alu(a, b, bMinusAMinus1, 4, &z, &v) == ((b - a - 1) & 0xFu));   /* ~a + b */
      s = alu(a, b, bltA, 4, &z, &v);
      assert((s ^ (unsigned)v) == (unsigned)(sa > sb));   /* 算 b - a 取 Set：a > b */
    }
  {
    int z, v;
    Ctrl slt = {0, 1, 1, 3};
    unsigned s = alu(0x7, 0x8, slt, 4, &z, &v);
    printf("slt 7 < -8 ? Set=%u V=%d corrected=%u\n", s, v, s ^ (unsigned)v);
  }
  printf("all tests passed\n");
  return 0;
}
