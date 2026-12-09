/* Basic Counting Principles（計數基本原理）
   - countStrings：乘法原理，一格一格數選擇
   - countOne / countRule：加法原理（不同長度）、減法原理（或、至少一個）
   - bruteStrings：暴力列舉所有字串，驗算上面的公式
   - countFunctions / countInjections / countRelations：函數與關係的個數
   - nthDigitOfEvens：依位數分段（加法原理）找第 pos 位
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined counting-basics.c */
#include <stdio.h>
#include <string.h>

/* ---------- 1. 乘法原理：一格一格數選擇 ---------- */
/* 長度 n、字元 0..k-1；first、last = 指定的頭尾字元（-1 表示不限）；
   distinct = 1 表示字元不可重複；ban = 不准出現的字元（-1 表示沒有） */
long long countStrings(int n, int k, int first, int last, int distinct, int ban) {
  int avail = k - (ban >= 0);                    /* 可以用的字元數 */
  int fixedPos = 0, used = 0;                    /* 指定了幾格、指定的字元用掉幾個 */
  long long total = 1;
  if (n == 1 && last >= 0) {                     /* 長度 1：頭和尾是同一格 */
    if (first >= 0 && first != last) return 0;
    first = last; last = -1;
  }
  if ((first >= 0 && first == ban) || (last >= 0 && last == ban)) return 0;
  if (first >= 0) { fixedPos++; used++; }        /* 指定的格子只有 1 種選擇 */
  if (last >= 0) {
    if (distinct && last == first) return 0;     /* 不重複卻要求頭尾相同 */
    fixedPos++;
    if (last != first) used++;
  }
  for (int i = 0; i < n - fixedPos; i++) {       /* 其餘的格子一格一格乘 */
    int c = distinct ? avail - used - i : avail; /* 不重複：每填一格少一種 */
    if (c <= 0) return 0;
    total *= c;
  }
  return total;
}

/* ---------- 2. 加法原理與減法原理 ---------- */
/* 「開頭是 first 或 結尾是 last」：|A ∪ B| = |A| + |B| − |A ∩ B| */
long long countOne(int n, int k, int first, int last, int orMode, int distinct, int ban) {
  if (orMode && first >= 0 && last >= 0)
    return countStrings(n, k, first, -1, distinct, ban)
         + countStrings(n, k, -1, last, distinct, ban)
         - countStrings(n, k, first, last, distinct, ban);   /* 兩個都成立的被算了兩次 */
  return countStrings(n, k, first, last, distinct, ban);
}

/* 長度 lo..hi、至少出現一次 need（-1 表示不要求） */
long long countRule(int lo, int hi, int k, int first, int last, int orMode, int distinct, int need) {
  long long sum = 0;
  for (int n = lo; n <= hi; n++) {               /* 加法原理：長度不同的字串互斥 */
    long long all = countOne(n, k, first, last, orMode, distinct, -1);
    long long none = need >= 0 ? countOne(n, k, first, last, orMode, distinct, need) : 0;
    sum += all - none;                           /* 至少一個 = 全部 − 一個都沒有 */
  }
  return sum;
}

/* ---------- 3. 暴力列舉：驗算 ---------- */
int satisfies(const int s[], int n, int first, int last, int orMode, int distinct, int need) {
  int a = first < 0 || s[0] == first, b = last < 0 || s[n - 1] == last;
  int has = need < 0;
  if (first >= 0 && last >= 0 && orMode) { if (!(a || b)) return 0; }
  else if (!(a && b)) return 0;
  for (int i = 0; i < n; i++) {
    if (s[i] == need) has = 1;
    for (int j = 0; distinct && j < i; j++)
      if (s[j] == s[i]) return 0;
  }
  return has;
}

long long bruteStrings(int lo, int hi, int k, int first, int last, int orMode, int distinct, int need) {
  long long cnt = 0;
  int s[16];
  for (int n = lo; n <= hi; n++) {
    memset(s, 0, sizeof s);
    for (;;) {                                   /* 像里程表一樣列出 k^n 個字串 */
      cnt += satisfies(s, n, first, last, orMode, distinct, need);
      int p = n - 1;
      while (p >= 0 && s[p] == k - 1) s[p--] = 0;
      if (p < 0) break;
      s[p]++;
    }
  }
  return cnt;
}

/* ---------- 4. 函數與關係的個數 ---------- */
long long ipow(long long b, int e) {
  long long r = 1;
  while (e-- > 0) r *= b;
  return r;
}

/* A → B 的函數：A 的 a 個元素各自挑一個像，|B|^|A| */
long long countFunctions(int a, int b) {
  return ipow(b, a);
}

/* 一對一函數：第 1 個元素 b 種、第 2 個 b − 1 種……，a > b 時是 0 */
long long countInjections(int a, int b) {
  long long r = 1;
  for (int i = 0; i < a; i++) r *= (b - i > 0) ? b - i : 0;
  return r;
}

/* A 到 B 的二元關係 = A × B 的子集：每個有序對選或不選 */
long long countRelations(int a, int b) {
  return ipow(2, a * b);
}

/* 暴力列出所有函數（f[i] = 第 i 個元素的像），數一對一、映成 */
void bruteFunctions(int a, int b, long long *all, long long *inj, long long *onto) {
  int f[8] = {0};
  *all = *inj = *onto = 0;
  for (;;) {
    int hit[8] = {0}, distinctImg = 0;
    for (int i = 0; i < a; i++)
      if (!hit[f[i]]++) distinctImg++;
    (*all)++;
    if (distinctImg == a) (*inj)++;
    if (distinctImg == b) (*onto)++;
    int p = a - 1;
    while (p >= 0 && f[p] == b - 1) f[p--] = 0;
    if (p < 0) break;
    f[p]++;
  }
}

/* ---------- 5. 依位數分段：0 2 4 6 8 10 12 … 串起來的第 pos 位 ---------- */
int nthDigitOfEvens(long long pos) {
  long long digits = 1, cnt = 5, start = 0;      /* 1 位數的偶數 0, 2, 4, 6, 8：5 個 */
  char buf[32];
  while (pos > digits * cnt) {                   /* 這一段整段跳過（加法原理累加） */
    pos -= digits * cnt;
    digits++;
    start = (start == 0) ? 10 : start * 10;      /* d 位數從 10^(d−1) 開始 */
    cnt = 9 * start / 2;                         /* d 位數共 9·10^(d−1) 個，一半是偶數 */
  }
  long long num = start + 2 * ((pos - 1) / digits);
  sprintf(buf, "%lld", num);
  return buf[(pos - 1) % digits] - '0';
}

int main(void) {
  int fails = 0;
  /* 字串計數：所有小參數組合都和暴力列舉比對 */
  for (int k = 1; k <= 4; k++)
    for (int lo = 1; lo <= 4; lo++)
      for (int hi = lo; hi <= lo + 1; hi++)
        for (int fi = -1; fi < k; fi++)
          for (int la = -1; la < k; la++)
            for (int orm = 0; orm <= 1; orm++)
              for (int d = 0; d <= 1; d++)
                for (int nd = -1; nd < k; nd++) {
                  long long x = countRule(lo, hi, k, fi, la, orm, d, nd);
                  long long y = bruteStrings(lo, hi, k, fi, la, orm, d, nd);
                  if (x != y) {
                    fails++;
                    printf("FAIL k=%d n=%d..%d first=%d last=%d or=%d distinct=%d need=%d: %lld vs %lld\n",
                           k, lo, hi, fi, la, orm, d, nd, x, y);
                  }
                }
  printf("strings: %s\n", fails ? "mismatch" : "all match brute force");

  /* 經典例子 */
  printf("8 位、只用 0-9、至少一個 7：%lld\n", countRule(8, 8, 10, -1, -1, 0, 0, 7));
  printf("長度 4 bit string，開頭 1 或結尾 0：%lld\n", countRule(4, 4, 2, 1, 0, 1, 0, -1));
  printf("26 個字母，長度 3、不重複：%lld\n", countRule(3, 3, 26, -1, -1, 0, 1, -1));

  /* 函數 */
  for (int a = 1; a <= 5; a++)
    for (int b = 1; b <= 4; b++) {
      long long all, inj, onto;
      bruteFunctions(a, b, &all, &inj, &onto);
      if (all != countFunctions(a, b) || inj != countInjections(a, b)) {
        fails++;
        printf("FAIL functions a=%d b=%d\n", a, b);
      }
    }
  printf("|A| = 8, |B| = 3：函數 %lld 個、一對一 %lld 個\n", countFunctions(8, 3), countInjections(8, 3));
  printf("|A| = 3, |B| = 5：一對一 %lld 個\n", countInjections(3, 5));
  printf("{A,B,C,D} 到 {1..5} 的關係：%lld 個\n", countRelations(4, 5));

  /* 依位數分段 */
  {
    char s[4096] = "";
    for (int v = 0, len = 0; len < 4000; v += 2) len += sprintf(s + len, "%d", v);
    for (long long p = 1; p <= 4000; p++)
      if (nthDigitOfEvens(p) != s[p - 1] - '0') { fails++; printf("FAIL digit %lld\n", p); break; }
    printf("0246810… 第 13 位 = %d，第 1000 位 = %d\n", nthDigitOfEvens(13), nthDigitOfEvens(1000));
  }
  printf("%s\n", fails ? "SOME CHECKS FAILED" : "all checks passed");
  return fails != 0;
}
