/* Cardinality of Sets（集合的基數與可數性）
 * 把「可數」的證明寫成真的能跑的列舉程式：
 *   intAt      ：ℕ → ℤ 的雙射 0, 1, −1, 2, −2, …
 *   pairCantor ：ℕ × ℕ → ℕ 的 Cantor 配對函數 π(m, n)，unpairCantor 是它的反函數
 *   diagIndex  ：ℤ⁺ × ℤ⁺ 從 1 開始編號的版本（考古題常見寫法）
 *   ratAt      ：正有理數沿對角線列舉、跳過非最簡分數，第 k 個是誰
 *   strAt      ：{0,1}* 依長度、再依字典序列舉，第 n 個字串
 *   cantorDiag ：Cantor 對角線法，由一張「列表」造出不在列表裡的小數
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined cardinality.c
 */
#include <stdio.h>
#include <string.h>

/* ---------- ℤ 可數：0, 1, −1, 2, −2, … ---------- */
long intAt(long n) {
  if (n % 2 == 1) return (n + 1) / 2;    /* 奇數位置放正數 */
  return -(n / 2);                       /* 偶數位置放 0 與負數 */
}

long intIndex(long z) {
  if (z > 0) return 2 * z - 1;
  return -2 * z;
}

/* ---------- ℕ × ℕ 可數：Cantor 配對函數 ---------- */
long pairCantor(long m, long n) {
  long w = m + n;                        /* 第 w 條對角線 */
  return w * (w + 1) / 2 + n;            /* 前面 w 條共 w(w+1)/2 個點 */
}

void unpairCantor(long z, long *m, long *n) {
  long w = 0;
  while ((w + 1) * (w + 2) / 2 <= z) w++; /* 找最大的 w 使 w(w+1)/2 ≤ z */
  *n = z - w * (w + 1) / 2;
  *m = w - *n;
}

/* 考古題版本：(x, y) ∈ ℤ⁺ × ℤ⁺，(1,1) → 1，同一條對角線 x 由小到大 */
long diagIndex(long x, long y) {
  long s = x + y;
  return (s - 2) * (s - 1) / 2 + x;
}

/* ---------- ℚ⁺ 可數：對角線列舉、跳過非最簡分數 ---------- */
int gcd(int a, int b) {
  while (b != 0) { int t = a % b; a = b; b = t; }
  return a;
}

void ratAt(int k, int *p, int *q) {
  int cnt = 0;
  for (int s = 2; ; s++) {               /* 第 s 條對角線：p + q = s */
    for (int a = 1; a < s; a++) {        /* p 由小到大 */
      int b = s - a;
      if (gcd(a, b) != 1) continue;      /* 2/2、2/4 這類重複的值跳過 */
      if (++cnt == k) { *p = a; *q = b; return; }
    }
  }
}

/* ---------- {0,1}* 可數：先比長度，再比字典序 ---------- */
void strAt(long n, char out[]) {
  long v = n + 1;                        /* n + 1 寫成二進位，拿掉最高位的 1 */
  int len = 0;
  while ((v >> (len + 1)) > 0) len++;
  for (int i = 0; i < len; i++)
    out[i] = (char)('0' + ((v >> (len - 1 - i)) & 1));
  out[len] = '\0';
}

/* ---------- (0,1) 不可數：Cantor 對角線法 ---------- */
#define MAXD 16
void cantorDiag(char rows[][MAXD + 1], int k, char out[]) {
  for (int i = 0; i < k; i++) {
    char d = rows[i][i];                 /* 第 i 列的第 i 位 */
    out[i] = (d != '5') ? '5' : '4';     /* 只用 4、5，避開 0.0999… = 0.1 的問題 */
  }
  out[k] = '\0';
}

/* ---------- 測試 ---------- */
int main(void) {
  int ok = 1;

  /* intAt 與 intIndex 互為反函數 */
  printf("ℤ: ");
  for (long n = 0; n < 9; n++) printf("%ld ", intAt(n));
  printf("\n");
  for (long n = 0; n < 1000; n++) if (intIndex(intAt(n)) != n) ok = 0;
  printf("intAt(10) = %ld, intIndex(-7) = %ld, intIndex(7) = %ld\n", intAt(10), intIndex(-7), intIndex(7));

  /* pairCantor 是雙射（在前 5000 個值上檢查：每個 z 恰好一組 (m,n)） */
  for (long z = 0; z < 5000; z++) {
    long m, n;
    unpairCantor(z, &m, &n);
    if (m < 0 || n < 0 || pairCantor(m, n) != z) ok = 0;
  }
  long m, n;
  unpairCantor(100, &m, &n);
  printf("pi(3,4) = %ld, pi^-1(100) = (%ld,%ld)\n", pairCantor(3, 4), m, n);

  /* 考古題：哪一個 (x,y) 對到 465 */
  for (long x = 1; x <= 40; x++)
    for (long y = 1; y <= 40; y++)
      if (diagIndex(x, y) == 465) printf("diagIndex(%ld,%ld) = 465\n", x, y);
  printf("diagIndex(3,2) = %ld, diagIndex(4,1) = %ld\n", diagIndex(3, 2), diagIndex(4, 1));

  /* ℚ⁺ 前 20 個 */
  printf("Q+: ");
  for (int k = 1; k <= 20; k++) {
    int p, q;
    ratAt(k, &p, &q);
    printf("%d/%d ", p, q);
  }
  printf("\n");

  /* {0,1}* 前 10 個（第 0 個是空字串 ε） */
  char buf[64];
  printf("strings: ");
  for (long i = 0; i < 10; i++) { strAt(i, buf); printf("[%s] ", buf); }
  printf("\n");

  /* 對角線法：新數和每一列至少在對角線那一位不同 */
  char rows[8][MAXD + 1] = {
    "14159265", "50000000", "71828182", "33333333",
    "41421356", "12345678", "55555555", "98765432"
  };
  char d[MAXD + 1];
  cantorDiag(rows, 8, d);
  printf("diagonal number: 0.%s\n", d);
  for (int i = 0; i < 8; i++) if (d[i] == rows[i][i]) ok = 0;

  printf("%s\n", ok ? "all ok" : "FAILED");
  return ok ? 0 : 1;
}
