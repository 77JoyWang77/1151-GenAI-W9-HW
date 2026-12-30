/* boolean-functions.c：布林函數、函數完備集、邏輯閘與卡諾圖化簡
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined boolean-functions.c */
#include <stdio.h>
#include <string.h>

#define MAXN 4
#define MAXM (1 << MAXN)          /* 4 個變數最多 16 個 minterm */
#define MAXPI 81                  /* 4 個變數最多 3^4 個乘積項 */

/* ---------- 只用 NAND 做出 NOT、AND、OR ---------- */
int nand(int x, int y) { return !(x && y); }
int notN(int x) { return nand(x, x); }                            /* x' = (x · x)' */
int andN(int x, int y) { return nand(nand(x, y), nand(x, y)); }   /* xy = ((xy)')' */
int orN(int x, int y) { return nand(nand(x, x), nand(y, y)); }    /* x + y = (x' · y')' */

/* ---------- 只用 NOR 做出 NOT、OR、AND（上面的對偶） ---------- */
int nor(int x, int y) { return !(x || y); }
int notR(int x) { return nor(x, x); }                             /* x' = (x + x)' */
int orR(int x, int y) { return nor(nor(x, y), nor(x, y)); }       /* x + y = ((x + y)')' */
int andR(int x, int y) { return nor(nor(x, x), nor(y, y)); }      /* xy = (x' + y')' */

/* ---------- 半加器與全加器 ---------- */
void halfAdder(int x, int y, int *s, int *c) {
  *s = x ^ y;                     /* 和：兩個不同才是 1 */
  *c = x & y;                     /* 進位：兩個都是 1 */
}

void fullAdder(int x, int y, int cin, int *s, int *cout) {
  int s1, c1, c2;
  halfAdder(x, y, &s1, &c1);      /* 先加 x + y */
  halfAdder(s1, cin, s, &c2);     /* 再加上 cin */
  *cout = c1 | c2;                /* 兩個半加器最多只有一個會進位 */
}

/* ---------- 真值表：f[m] 是第 m 列的值（m 的二進位就是 A B C D） ---------- */
/* 自對偶：f^d(x1, …, xn) = [f(x1', …, xn')]'，f = f^d 就是 self-dual */
int isSelfDual(int n, const int f[]) {
  int all = (1 << n) - 1;
  for (int m = 0; m < (1 << n); m++)
    if (f[m] == f[all ^ m]) return 0;   /* 輸入全部取反，輸出也要取反 */
  return 1;
}

int bits(int x) {
  int c = 0;
  for (; x; x &= x - 1) c++;            /* 每次消掉最低位的 1 */
  return c;
}

/* 對稱函數：值只和「有幾個輸入是 1」有關，和是哪幾個無關 */
int isSymmetric(int n, const int f[]) {
  for (int m = 0; m < (1 << n); m++)
    for (int t = 0; t < m; t++)
      if (bits(m) == bits(t) && f[m] != f[t]) return 0;
  return 1;
}

/* 窮舉 n 個變數的全部 2^(2^n) 個函數，數出滿足 test 的有幾個 */
long countFunctions(int n, int (*test)(int, const int[])) {
  int rows = 1 << n, f[MAXM];
  long cnt = 0;
  for (long code = 0; code < (1L << rows); code++) {
    for (int m = 0; m < rows; m++) f[m] = (int)(code >> m & 1);
    if (test(n, f)) cnt++;
  }
  return cnt;
}

/* ---------- 卡諾圖化簡 ---------- */
/* 乘積項（K-map 上的一個群組）：care 是有出現的變數，val 是它們的值 */
typedef struct { int care, val; } Cube;

/* minterm m 在這個群組裡嗎：有出現的變數值都要對 */
int covers(Cube c, int m) { return (m & c.care) == c.val; }

/* 群組裡沒有 0（1 或 don't care 都可以）就是 implicant */
int isImplicant(Cube c, int n, const int f[]) {
  for (int m = 0; m < (1 << n); m++)
    if (covers(c, m) && f[m] == 0) return 0;
  return 1;
}

int hasOne(Cube c, int n, const int f[]) {
  for (int m = 0; m < (1 << n); m++)
    if (covers(c, m) && f[m] == 1) return 1;
  return 0;
}

/* 拿掉任何一個 literal（群組擴大一倍）都會碰到 0，才是 prime implicant */
int isPrime(Cube c, int n, const int f[]) {
  for (int b = 0; b < n; b++)
    if (c.care >> b & 1) {
      Cube big = { c.care & ~(1 << b), c.val & ~(1 << b) };
      if (isImplicant(big, n, f)) return 0;   /* 還能再擴大 */
    }
  return 1;
}

/* 由大群組到小群組，列出所有 prime implicant（只蓋到 don't care 的不要） */
int findPrimes(int n, const int f[], Cube pi[]) {
  int k = 0;
  for (int lit = 0; lit <= n; lit++)          /* literal 越少 = 群組越大 */
    for (int care = 0; care < (1 << n); care++) {
      if (bits(care) != lit) continue;
      int val = 0;
      do {
        Cube c = { care, val };
        if (isImplicant(c, n, f) && hasOne(c, n, f) && isPrime(c, n, f)) pi[k++] = c;
        val = (val - care) & care;            /* 下一個 care 的子集合 */
      } while (val != 0);
    }
  return k;
}

/* 某個 1 只被一個 prime implicant 蓋到，那個 PI 就是 essential */
int essential(int n, const int f[], const Cube pi[], int k, int chosen[]) {
  int cnt = 0;
  for (int i = 0; i < k; i++) chosen[i] = 0;
  for (int m = 0; m < (1 << n); m++) {
    if (f[m] != 1) continue;                  /* don't care 不用蓋 */
    int who = -1, c = 0;
    for (int i = 0; i < k; i++)
      if (covers(pi[i], m)) { who = i; c++; }
    if (c == 1 && !chosen[who]) { chosen[who] = 1; cnt++; }
  }
  return cnt;
}

/* 回傳第一個還沒被選中的 PI 蓋到的 1；全部蓋好回傳 -1 */
int uncovered(int n, const int f[], const Cube pi[], int k, const int chosen[]) {
  for (int m = 0; m < (1 << n); m++) {
    if (f[m] != 1) continue;
    int ok = 0;
    for (int i = 0; i < k; i++)
      if (chosen[i] && covers(pi[i], m)) ok = 1;
    if (!ok) return m;
  }
  return -1;
}

static int bestCnt, bestLit, best[MAXPI];

/* 剩下的 1：找「項數最少，再來 literal 最少」的 PI 組合 */
void search(int n, const int f[], const Cube pi[], int k, int chosen[], int cnt, int lit) {
  if (cnt > bestCnt || (cnt == bestCnt && lit >= bestLit)) return;   /* 不會更好，剪掉 */
  int m = uncovered(n, f, pi, k, chosen);
  if (m < 0) {                                /* 全部蓋好：記下目前最好的答案 */
    bestCnt = cnt; bestLit = lit;
    memcpy(best, chosen, sizeof(int) * k);
    return;
  }
  for (int i = 0; i < k; i++)
    if (!chosen[i] && covers(pi[i], m)) {     /* m 總要有人蓋：逐一試 */
      chosen[i] = 1;
      search(n, f, pi, k, chosen, cnt + 1, lit + bits(pi[i].care));
      chosen[i] = 0;
    }
}

/* 最簡 SOP：回傳 PI 個數，sel[i] = 1 表示第 i 個 PI 被選中 */
int minimize(int n, const int f[], Cube pi[], int *k, int sel[]) {
  int chosen[MAXPI];
  *k = findPrimes(n, f, pi);
  essential(n, f, pi, *k, chosen);
  int cnt = 0, lit = 0;
  for (int i = 0; i < *k; i++)
    if (chosen[i]) { cnt++; lit += bits(pi[i].care); }
  bestCnt = *k + 1; bestLit = 0;
  search(n, f, pi, *k, chosen, cnt, lit);
  memcpy(sel, best, sizeof(int) * (*k));
  return bestCnt;
}

/* 把乘積項寫成 A'BD 這種形式（變數 A 是最高位） */
void termStr(Cube c, int n, char *out) {
  int p = 0;
  if (c.care == 0) { strcpy(out, "1"); return; }
  for (int i = 0; i < n; i++) {
    int b = n - 1 - i;
    if (!(c.care >> b & 1)) continue;
    out[p++] = (char)('A' + i);
    if (!(c.val >> b & 1)) out[p++] = '\'';
  }
  out[p] = '\0';
}

/* 算出 SOP 在每一列的值，和原函數比對（don't care 的列不用比） */
int verify(int n, const int f[], const Cube pi[], int k, const int sel[]) {
  for (int m = 0; m < (1 << n); m++) {
    int v = 0;
    for (int i = 0; i < k; i++)
      if (sel[i] && covers(pi[i], m)) v = 1;
    if (f[m] != 2 && v != f[m]) return 0;
  }
  return 1;
}

/* POS：0 和 1 對調（don't care 不變），化簡出 F' 的 SOP，再用 De Morgan 得到 F 的 POS */
void complementTable(int n, const int f[], int g[]) {
  for (int m = 0; m < (1 << n); m++) g[m] = f[m] == 2 ? 2 : !f[m];
}

/* F' 的乘積項 A'BD 取補數變成 F 的和項 (A + B' + D') */
void sumStr(Cube c, int n, char *out) {
  int p = 0;
  if (c.care == 0) { strcpy(out, "0"); return; }
  out[p++] = '(';
  for (int i = 0; i < n; i++) {
    int b = n - 1 - i;
    if (!(c.care >> b & 1)) continue;
    if (p > 1) { out[p++] = ' '; out[p++] = '+'; out[p++] = ' '; }
    out[p++] = (char)('A' + i);
    if (c.val >> b & 1) out[p++] = '\'';    /* F' 裡是原變數，F 裡就要取反 */
  }
  out[p++] = ')';
  out[p] = '\0';
}

/* ---------- 測試 ---------- */
static int fails = 0;
static void check(int ok, const char *what) {
  if (!ok) { printf("FAIL: %s\n", what); fails++; }
}

static void kmap(int n, const int *ms, int nm, const int *ds, int nd) {
  int f[MAXM] = { 0 }, sel[MAXPI], k;
  Cube pi[MAXPI];
  char buf[16];
  for (int i = 0; i < nm; i++) f[ms[i]] = 1;
  for (int i = 0; i < nd; i++) f[ds[i]] = 2;
  int cnt = minimize(n, f, pi, &k, sel);
  int ess[MAXPI];
  essential(n, f, pi, k, ess);
  printf("n=%d PI:", n);
  for (int i = 0; i < k; i++) {
    termStr(pi[i], n, buf);
    printf(" %s%s", buf, ess[i] ? "*" : "");
  }
  printf("  =>  F =");
  int first = 1;
  for (int i = 0; i < k; i++)
    if (sel[i]) {
      termStr(pi[i], n, buf);
      printf("%s%s", first ? " " : " + ", buf);
      first = 0;
    }
  if (first) printf(" 0");
  printf("  (%d 項)\n", cnt);
  check(verify(n, f, pi, k, sel), "SOP 和原函數相同");
}

int main(void) {
  for (int x = 0; x <= 1; x++)
    for (int y = 0; y <= 1; y++) {
      check(notN(x) == !x && andN(x, y) == (x && y) && orN(x, y) == (x || y), "NAND 完備");
      check(notR(x) == !x && andR(x, y) == (x && y) && orR(x, y) == (x || y), "NOR 完備");
      for (int c = 0; c <= 1; c++) {
        int s, co;
        fullAdder(x, y, c, &s, &co);
        check(s + 2 * co == x + y + c, "全加器");
      }
    }
  for (int n = 1; n <= 4; n++)
    printf("n=%d：函數 %ld 個，self-dual %ld 個，對稱 %ld 個\n", n,
           1L << (1 << n), countFunctions(n, isSelfDual), countFunctions(n, isSymmetric));

  int a[] = { 0, 2, 5, 7, 8, 10, 13, 15 };
  kmap(4, a, 8, NULL, 0);
  int b[] = { 1, 3, 7, 11, 15 }, bd[] = { 0, 2, 5 };
  kmap(4, b, 5, bd, 3);
  int c[] = { 0, 1, 2, 5, 6, 7 };
  kmap(3, c, 6, NULL, 0);
  int d[] = { 0, 1, 2, 3 };
  kmap(2, d, 4, NULL, 0);
  kmap(3, NULL, 0, NULL, 0);
  int e[] = { 0, 4, 5, 7, 8, 9, 13, 15 };
  kmap(4, e, 8, NULL, 0);
  {                                           /* POS：m(0,4,5,7,8,9,13,15) 圈 0 */
    int f[MAXM] = { 0 }, g[MAXM], sel[MAXPI], k;
    Cube pi[MAXPI];
    char buf[32];
    for (int i = 0; i < 8; i++) f[e[i]] = 1;
    complementTable(4, f, g);
    minimize(4, g, pi, &k, sel);
    printf("POS: F =");
    for (int i = 0; i < k; i++)
      if (sel[i]) { sumStr(pi[i], 4, buf); printf(" %s", buf); }
    printf("\n");
    check(verify(4, g, pi, k, sel), "POS");
  }
  printf(fails ? "有錯誤\n" : "全部通過\n");
  return fails != 0;
}
