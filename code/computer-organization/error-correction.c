/* Hamming Code（漢明碼）：parity、編碼、syndrome、SEC 與 SEC/DED 解碼
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined error-correction.c */
#include <stdio.h>
#include <string.h>

#define MAXN 80   /* 碼字最長的位置數（含整體同位元） */

/* 偶同位：bits[0..n-1] 有奇數個 1 時回傳 1，偶數個回傳 0 */
int parityOf(const int bits[], int n) {
  int p = 0;
  for (int i = 0; i < n; i++)
    p ^= bits[i];                           /* XOR 累加 = 1 的個數 mod 2 */
  return p;
}

/* d 個資料位元要幾個 check bit：最小的 p 使 2^p >= d + p + 1 */
int checkBitsNeeded(int d) {
  int p = 0;
  while ((1 << p) < d + p + 1)
    p++;
  return p;
}

/* 編碼：code[1..n] 是碼字（code[0] 不用），回傳 n = d + p */
int hammingEncode(const int data[], int d, int code[]) {
  int n = d + checkBitsNeeded(d), k = 0;
  for (int pos = 1; pos <= n; pos++)        /* 資料依序放進非 2 的冪次位置 */
    code[pos] = (pos & (pos - 1)) == 0 ? 0 : data[k++];
  for (int c = 1; c <= n; c <<= 1) {        /* check bit 放在 1, 2, 4, 8… */
    int par = 0;
    for (int pos = c + 1; pos <= n; pos++)
      if (pos & c)                          /* 位置的二進位含 c 這一位 */
        par ^= code[pos];
    code[c] = par;                          /* 讓這一組變成偶數個 1 */
  }
  return n;
}

/* SEC/DED：整體同位元 P 放在 code[n + 1]，讓 code[1..n+1] 共有偶數個 1 */
void addOverallParity(int code[], int n) {
  code[n + 1] = parityOf(code + 1, n);
}

/* syndrome：重算每一組（含 check bit 自己），奇數個 1 的組把 c 加進來 */
int hammingSyndrome(const int code[], int n) {
  int s = 0;
  for (int c = 1; c <= n; c <<= 1) {
    int par = 0;
    for (int pos = c; pos <= n; pos++)
      if (pos & c)
        par ^= code[pos];
    if (par)                                /* 這一組檢查失敗 */
      s |= c;
  }
  return s;                                 /* 0 = 每一組都通過 */
}

/* 只有 SEC：syndrome 不是 0 就把那一位翻回來（兩個錯時會改錯位置） */
int secCorrect(int code[], int n) {
  int s = hammingSyndrome(code, n);
  if (s != 0 && s <= n)                     /* s > n：指到不存在的位置 */
    code[s] ^= 1;
  return s;
}

enum { NO_ERROR, SINGLE_FIXED, DOUBLE_ERROR };

/* SEC/DED 解碼：*where 回傳被更正的位置（n + 1 代表 P 自己錯） */
int secdedDecode(int code[], int n, int *where) {
  int s = hammingSyndrome(code, n);
  int all = parityOf(code + 1, n + 1);      /* 含 P 的整體檢查，1 = 奇數個 1 */
  *where = 0;
  if (s == 0 && all == 0)
    return NO_ERROR;                        /* 全部通過：沒有錯 */
  if (all == 1) {                           /* 奇數個錯：當成單一錯 */
    *where = s == 0 ? n + 1 : s;            /* s = 0：錯的是 P 本身 */
    code[*where] ^= 1;
    return SINGLE_FIXED;
  }
  return DOUBLE_ERROR;                      /* s != 0 但整體偶數：兩個錯，不能修 */
}

/* 兩個字串的 Hamming distance：對應位置不同的個數 */
int hammingDistance(const char *a, const char *b) {
  int d = 0;
  for (int i = 0; a[i] && b[i]; i++)
    if (a[i] != b[i])
      d++;
  return d;
}

/* ---------------- 以下是測試 ---------------- */

static void parse(const char *s, int out[], int *len) {
  *len = 0;
  for (int i = 0; s[i]; i++)
    if (s[i] == '0' || s[i] == '1')
      out[(*len)++] = s[i] - '0';
}

static void show(const char *tag, const int code[], int from, int to) {
  printf("%s", tag);
  for (int i = from; i <= to; i++)
    printf("%d", code[i]);
  printf("\n");
}

/* 讀進一個 1-based 的碼字（字串由左到右是位置 1, 2, …） */
static int load(const char *s, int code[]) {
  int tmp[MAXN], len;
  parse(s, tmp, &len);
  memset(code, 0, sizeof(int) * MAXN);
  for (int i = 0; i < len; i++)
    code[i + 1] = tmp[i];
  return len;
}

static const char *kind(int r) {
  return r == NO_ERROR ? "no error" : r == SINGLE_FIXED ? "single (fixed)" : "double";
}

static void encodeCase(const char *dataStr) {
  int data[MAXN], d, code[MAXN] = {0};
  parse(dataStr, data, &d);
  int n = hammingEncode(data, d, code);
  addOverallParity(code, n);
  printf("data %s (d=%d, p=%d, n=%d): ", dataStr, d, checkBitsNeeded(d), n);
  show("", code, 1, n + 1);
}

static void secdedCase(const char *recv) {
  int code[MAXN], where;
  int len = load(recv, code);
  int n = len - 1;
  int s = hammingSyndrome(code, n);
  int all = parityOf(code + 1, n + 1);
  int r = secdedDecode(code, n, &where);
  printf("SEC/DED %s: syndrome=%d overall=%d -> %s at %d -> ", recv, s, all, kind(r), where);
  show("", code, 1, n + 1);
}

static void secCase(const char *recv) {
  int code[MAXN];
  int n = load(recv, code);
  int s = secCorrect(code, n);
  printf("SEC %s: syndrome=%d -> ", recv, s);
  show("", code, 1, n);
}

int main(void) {
  /* parity */
  int bits[8] = {1, 1, 0, 1, 0, 0, 1, 0};
  printf("parity of 11010010 = %d\n", parityOf(bits, 8));
  int b2[7] = {1, 1, 0, 1, 0, 0, 1};
  printf("parity of 1101001 = %d\n", parityOf(b2, 7));

  /* check bit 數 */
  int ds[] = {1, 4, 5, 8, 11, 12, 16, 26, 27, 32, 57, 64, 120, 128};
  for (int i = 0; i < (int)(sizeof ds / sizeof ds[0]); i++) {
    int p = checkBitsNeeded(ds[i]);
    printf("d=%3d p=%d SECDED=%d overhead SECDED=%.1f%%\n", ds[i], p, p + 1, 100.0 * (p + 1) / ds[i]);
  }

  /* 編碼例子 */
  encodeCase("1011");
  encodeCase("0110");
  encodeCase("10011010");
  encodeCase("11001110");
  encodeCase("01101");
  encodeCase("10110011101");

  /* 考古題 nycu-113-hardware-20 */
  secdedCase("10101110");   /* 只看前 7 位用 SEC */
  secCase("1010111");
  secdedCase("01000101");
  secdedCase("10010011");

  /* 頁面與原創題的解碼例子 */
  secCase("0110011");       /* 1011 的碼字，無錯 */
  secCase("0110111");       /* 第 5 位錯 */
  secCase("011110011010");  /* 11001110 的碼字第 10 位錯 */
  secCase("0010111");       /* 1011 的碼字第 2、5 位錯：SEC 改錯第 7 位 */
  secdedCase("00101110");   /* 同上加 P：SEC/DED 偵測到雙錯 */
  secdedCase("01100110");   /* 1011 + P，無錯 */
  secdedCase("01101110");   /* 第 5 位錯 */
  secdedCase("01100111");   /* P 錯 */
  secdedCase("11100111");   /* 第 1 位、P 錯 */
  secdedCase("01110100");   /* 第 4、7 位錯 */

  /* (7,4) 碼字兩兩最小距離 */
  int minD = 99, minD8 = 99;
  char cw[16][9];
  for (int v = 0; v < 16; v++) {
    int data[4] = {(v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1}, code[MAXN] = {0};
    hammingEncode(data, 4, code);
    addOverallParity(code, 7);
    for (int i = 1; i <= 8; i++)
      cw[v][i - 1] = (char)('0' + code[i]);
    cw[v][8] = '\0';
  }
  for (int a = 0; a < 16; a++)
    for (int b = a + 1; b < 16; b++) {
      char x[8], y[8];
      memcpy(x, cw[a], 7); x[7] = '\0';
      memcpy(y, cw[b], 7); y[7] = '\0';
      int d7 = hammingDistance(x, y), d8 = hammingDistance(cw[a], cw[b]);
      if (d7 < minD) minD = d7;
      if (d8 < minD8) minD8 = d8;
    }
  printf("min distance (7,4)=%d, with P=%d\n", minD, minD8);
  printf("dist(10110,11011)=%d\n", hammingDistance("10110", "11011"));
  printf("dist(0010110,1011010)=%d\n", hammingDistance("0010110", "1011010"));
  return 0;
}
