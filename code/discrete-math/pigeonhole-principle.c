/* Pigeonhole Principle（鴿籠原理）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined pigeonhole-principle.c
 * 內容：廣義形式與反推、配對題、奇數部分（整除）、前綴和（連續一段和被 n 整除）、
 *       Erdős–Szekeres 標記法、R(3,3) = 6 的窮舉驗證
 */
#include <stdio.h>
#include <stdlib.h>

#define MAXV 1000
#define MAXN 1000
#define MAXR 8

/* 廣義鴿籠：n 個物品放進 k 個籠子，至少一籠有 ⌈n/k⌉ 個 */
int ceilDiv(int n, int k) {
  return (n + k - 1) / k;
}

/* 反推：保證某一籠至少 r 個，最少要放幾個 */
int minGuarantee(int k, int r) {
  return k * (r - 1) + 1;
}

/* 最壞情況：輪流平均放，回傳第一次有籠子湊滿 r 個時放了幾個 */
int worstCase(int k, int r, int cnt[]) {
  int n = 0;
  for (int i = 0; i < k; i++) cnt[i] = 0;
  while (1) {
    int c = n % k;                       /* 對手策略：放進目前最少的籠子 */
    cnt[c]++;
    n++;
    if (cnt[c] == r) return n;           /* 被迫出現 r 個 */
  }
}

/* 從 1..m 選數，保證至少 p 對和為 s，最少要選幾個（p 超過配對數時回傳 -1） */
int minForPairs(int m, int s, int p) {
  int pairs = 0, single = 0;
  for (int x = 1; x <= m; x++) {
    int y = s - x;
    if (y >= 1 && y <= m && y != x) {
      if (x < y) pairs++;                /* {x, y} 是一個籠子 */
    } else {
      single++;                          /* 配不到的數：最壞情況先全拿 */
    }
  }
  if (p > pairs) return -1;
  return single + pairs + p;             /* 每組先拿一個，之後每多拿一個多一對 */
}

/* 奇數部分：x = 2^k · m，回傳 m */
int oddPart(int x) {
  while (x % 2 == 0) x /= 2;
  return x;
}

/* 從選出的數中找出「一數整除另一數」的一對：奇數部分相同就是同一個籠子 */
int findDivisible(const int a[], int len, int *x, int *y) {
  static int seen[MAXV + 1];             /* seen[m]：已選的數中奇數部分為 m 的那一個 */
  for (int i = 0; i <= MAXV; i++) seen[i] = 0;
  for (int i = 0; i < len; i++) {
    int m = oddPart(a[i]);
    if (seen[m]) { *x = seen[m]; *y = a[i]; return 1; }
    seen[m] = a[i];
  }
  return 0;
}

/* 任意 n 個整數，找連續一段 a[from..to] 的和被 n 整除 */
int zeroSumBlock(const int a[], int n, int *from, int *to) {
  static int first[MAXN];                /* first[r]：前綴和 ≡ r 第一次出現在哪 */
  long long s = 0;
  for (int r = 0; r < n; r++) first[r] = -2;
  first[0] = -1;                         /* 空前綴的和是 0 */
  for (int j = 0; j < n; j++) {
    s += a[j];
    int r = (int)(((s % n) + n) % n);
    if (first[r] != -2) { *from = first[r] + 1; *to = j; return 1; }
    first[r] = j;
  }
  return 0;                              /* 不會發生：n + 1 個前綴和只有 n 種餘數 */
}

/* inc[i]、dec[i]：以 a[i] 結尾的最長遞增、遞減子序列長度；pi、pd 記前一個元素 */
void esLabels(const int a[], int m, int inc[], int dec[], int pi[], int pd[]) {
  for (int i = 0; i < m; i++) {
    inc[i] = dec[i] = 1;
    pi[i] = pd[i] = -1;
    for (int j = 0; j < i; j++) {
      if (a[j] < a[i] && inc[j] + 1 > inc[i]) { inc[i] = inc[j] + 1; pi[i] = j; }
      if (a[j] > a[i] && dec[j] + 1 > dec[i]) { dec[i] = dec[j] + 1; pd[i] = j; }
    }
  }
}

/* 從 end 沿著 prev 往回走，取出子序列的位置（回傳長度，out 由前往後） */
int esTrace(const int prev[], int end, int out[]) {
  int len = 0;
  for (int i = end; i != -1; i = prev[i]) len++;
  int k = len;
  for (int i = end; i != -1; i = prev[i]) out[--k] = i;
  return len;
}

/* K_n 的邊塗兩色（color[i][j] 為 0 或 1），有沒有單色三角形 */
int hasMonoTriangle(int n, int color[][MAXR]) {
  for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
      for (int k = j + 1; k < n; k++)
        if (color[i][j] == color[j][k] && color[j][k] == color[i][k]) return 1;
  return 0;
}

/* ------------------------------ 測試 ------------------------------ */
static int fails = 0;
#define CHECK(c) do { if (!(c)) { printf("FAIL line %d: %s\n", __LINE__, #c); fails++; } } while (0)

/* 暴力：從 1..m 選 t 個數，最少的「和為 s 的對數」 */
static int minPairsBrute(int m, int s, int t) {
  int best = 1 << 30;
  for (int mask = 0; mask < (1 << m); mask++) {
    if (__builtin_popcount((unsigned)mask) != t) continue;
    int c = 0;
    for (int x = 1; x <= m; x++)
      for (int y = x + 1; y <= m; y++)
        if (x + y == s && (mask >> (x - 1) & 1) && (mask >> (y - 1) & 1)) c++;
    if (c < best) best = c;
  }
  return best;
}

static int nextPerm(int a[], int n) {
  int i = n - 2;
  while (i >= 0 && a[i] >= a[i + 1]) i--;
  if (i < 0) return 0;
  int j = n - 1;
  while (a[j] <= a[i]) j--;
  int t = a[i]; a[i] = a[j]; a[j] = t;
  for (int l = i + 1, r = n - 1; l < r; l++, r--) { t = a[l]; a[l] = a[r]; a[r] = t; }
  return 1;
}

static int longestMono(const int a[], int m) {
  int inc[64], dec[64], pi[64], pd[64], best = 0;
  esLabels(a, m, inc, dec, pi, pd);
  for (int i = 0; i < m; i++) {
    if (inc[i] > best) best = inc[i];
    if (dec[i] > best) best = dec[i];
  }
  return best;
}

int main(void) {
  /* 1. 廣義形式與反推：最壞情況模擬 = 公式 */
  int cnt[64];
  for (int k = 1; k <= 12; k++)
    for (int r = 1; r <= 8; r++) {
      CHECK(worstCase(k, r, cnt) == minGuarantee(k, r));
      CHECK(ceilDiv(minGuarantee(k, r), k) == r);          /* 剛好保證 r 個 */
      if (minGuarantee(k, r) > 1) CHECK(ceilDiv(minGuarantee(k, r) - 1, k) == r - 1);
    }
  printf("ceil(37/12) = %d, minGuarantee(5, 3) = %d, minGuarantee(7, 15) = %d\n",
         ceilDiv(37, 12), minGuarantee(5, 3), minGuarantee(7, 15));

  /* 2. 配對題：公式 = 暴力 */
  for (int m = 2; m <= 12; m++)
    for (int s = 3; s <= 2 * m; s++)
      for (int p = 1; p <= 3; p++) {
        int f = minForPairs(m, s, p);
        if (f < 0) continue;
        CHECK(minPairsBrute(m, s, f) >= p);
        CHECK(minPairsBrute(m, s, f - 1) < p);
      }
  printf("pairs: (10,11,3) = %d, (12,13,3) = %d, (12,15,3) = %d\n",
         minForPairs(10, 11, 3), minForPairs(12, 13, 3), minForPairs(12, 15, 3));

  /* 3. 1..2n 選 n+1 個必有整除：n ≤ 8 窮舉所有選法 */
  for (int n = 1; n <= 8; n++)
    for (int mask = 0; mask < (1 << (2 * n)); mask++) {
      if (__builtin_popcount((unsigned)mask) != n + 1) continue;
      int a[20], len = 0, x, y;
      for (int v = 1; v <= 2 * n; v++) if (mask >> (v - 1) & 1) a[len++] = v;
      CHECK(findDivisible(a, len, &x, &y) && (y % x == 0 || x % y == 0));
    }
  {
    int a[] = {7, 9, 10, 11, 12, 13, 14, 15, 16, 4}, x = 0, y = 0;
    findDivisible(a, 10, &x, &y);
    printf("divisible pair in {7,9,...,16,4}: %d | %d\n", x, y);
  }

  /* 4. 前綴和：隨機測試 */
  srand(7);
  for (int t = 0; t < 2000; t++) {
    int n = 1 + rand() % 30, a[30], from, to;
    for (int i = 0; i < n; i++) a[i] = rand() % 201 - 100;
    CHECK(zeroSumBlock(a, n, &from, &to));
    long long s = 0;
    for (int i = from; i <= to; i++) s += a[i];
    CHECK(s % n == 0);
  }
  {
    int a[] = {2, 4, 6, 1, 3, 5, 2}, from, to;
    zeroSumBlock(a, 7, &from, &to);
    printf("zeroSumBlock(2 4 6 1 3 5 2): a[%d..%d]\n", from, to);
  }

  /* 5. Erdős–Szekeres：n = 2（5 個數）窮舉、標籤兩兩不同；n = 3 隨機 */
  {
    int a[5] = {1, 2, 3, 4, 5};
    do {
      int inc[5], dec[5], pi[5], pd[5];
      esLabels(a, 5, inc, dec, pi, pd);
      for (int i = 0; i < 5; i++)
        for (int j = i + 1; j < 5; j++) CHECK(inc[i] != inc[j] || dec[i] != dec[j]);
      CHECK(longestMono(a, 5) >= 3);
    } while (nextPerm(a, 5));
    int b[4] = {1, 2, 3, 4}, okFour = 0;                  /* 4 = 2² 個不保證 */
    do { if (longestMono(b, 4) < 3) okFour = 1; } while (nextPerm(b, 4));
    CHECK(okFour);
    for (int t = 0; t < 20000; t++) {
      int c[10];
      for (int i = 0; i < 10; i++) c[i] = i + 1;
      for (int i = 9; i > 0; i--) { int j = rand() % (i + 1), x = c[i]; c[i] = c[j]; c[j] = x; }
      CHECK(longestMono(c, 10) >= 4);
    }
    int tight[] = {3, 2, 1, 6, 5, 4, 9, 8, 7};             /* 9 = 3² 個，最長只有 3 */
    CHECK(longestMono(tight, 9) == 3);
    int s[] = {5, 2, 8, 6, 3, 9, 1, 7, 4, 10}, inc[10], dec[10], pi[10], pd[10], out[10];
    esLabels(s, 10, inc, dec, pi, pd);
    printf("labels:");
    for (int i = 0; i < 10; i++) printf(" %d(%d,%d)", s[i], inc[i], dec[i]);
    int len = esTrace(pi, 9, out);
    printf("\nincreasing ending at 10:");
    for (int i = 0; i < len; i++) printf(" %d", s[out[i]]);
    printf("\n");
  }

  /* 6. R(3,3) = 6：K6 的 2^15 種著色都有單色三角形；K5 的五邊形著色沒有 */
  {
    int color[MAXR][MAXR], all = 1;
    for (int mask = 0; mask < (1 << 15); mask++) {
      int b = 0;
      for (int i = 0; i < 6; i++)
        for (int j = i + 1; j < 6; j++) { color[i][j] = color[j][i] = mask >> b & 1; b++; }
      if (!hasMonoTriangle(6, color)) all = 0;
    }
    CHECK(all);
    for (int i = 0; i < 5; i++)
      for (int j = 0; j < 5; j++) {
        int d = abs(i - j);
        color[i][j] = (d == 1 || d == 4);                  /* 1 = 相鄰（認識） */
      }
    CHECK(!hasMonoTriangle(5, color));
    printf("R(3,3): every 2-coloring of K6 has a mono triangle = %d\n", all);
  }

  printf(fails ? "%d FAILED\n" : "all tests passed\n", fails);
  return fails != 0;
}
