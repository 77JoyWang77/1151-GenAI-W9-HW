/* string-automata.c：字串比對自動機、Rabin–Karp、Boyer–Moore、Horspool
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined string-automata.c
 * 陣列從 0 起算：程式的 P[q] 就是講解裡的第 q+1 個字元，P_q = P[0..q-1]。 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXM 32
#define MAXSIG 8

/* ---------- 字串比對自動機 ---------- */
int sigmaIndex(const char *sigma, char c) {          /* c 是字母表的第幾個字元，不在表內回傳 -1 */
  const char *p = (c == '\0') ? NULL : strchr(sigma, c);
  return p ? (int)(p - sigma) : -1;
}

int isSuffix(const char *P, int k, int q, char a) {  /* P_k 是不是 P_q a 的後綴 */
  if (k == 0) return 1;                              /* 空字串是任何字串的後綴 */
  if (P[k - 1] != a) return 0;                       /* P_k 的最後一個字元要是 a */
  for (int i = 0; i < k - 1; i++)                    /* 其餘 k-1 個字元對齊 P_q 的最後 k-1 個 */
    if (P[i] != P[q - k + 1 + i]) return 0;
  return 1;
}

void buildNaive(const char *P, int m, const char *sigma, int delta[][MAXSIG]) {
  int s = (int)strlen(sigma);
  for (int q = 0; q <= m; q++)
    for (int c = 0; c < s; c++) {
      int k = (m < q + 1) ? m : q + 1;               /* 最長只可能是 min(m, q+1) */
      while (!isSuffix(P, k, q, sigma[c]))
        k--;                                         /* 由長往短試，k = 0 一定成立 */
      delta[q][c] = k;
    }
}

void prefixFunction(const char *P, int m, int pi[]) { /* pi[q]：P_q 的最長真前綴＝後綴長度 */
  int k = 0;
  pi[0] = 0; pi[1] = 0;
  for (int q = 2; q <= m; q++) {
    while (k > 0 && P[k] != P[q - 1]) k = pi[k];
    if (P[k] == P[q - 1]) k++;
    pi[q] = k;
  }
}

void buildFast(const char *P, int m, const char *sigma, int delta[][MAXSIG]) {
  int s = (int)strlen(sigma), pi[MAXM + 1];
  prefixFunction(P, m, pi);
  for (int q = 0; q <= m; q++)
    for (int c = 0; c < s; c++) {
      if (q < m && P[q] == sigma[c]) delta[q][c] = q + 1;  /* 下一個字元對上：前進一格 */
      else if (q == 0) delta[q][c] = 0;                    /* 狀態 0 對不上：留在 0 */
      else delta[q][c] = delta[pi[q]][c];                  /* 對不上：抄 π[q] 那一列 */
    }
}

int automatonMatch(const char *T, const char *sigma, int delta[][MAXSIG], int m, int out[]) {
  int q = 0, cnt = 0;
  for (int i = 0; T[i] != '\0'; i++) {
    int c = sigmaIndex(sigma, T[i]);
    q = (c < 0) ? 0 : delta[q][c];                   /* 每個字元恰好走一步 */
    if (q == m) out[cnt++] = i - m + 1;              /* 到達狀態 m：位移 i-m+1 是一個出現位置 */
  }
  return cnt;
}

/* ---------- Rabin–Karp（字元是數字 0～9） ---------- */
int rabinKarp(const char *T, const char *P, int d, int q, int out[], int *spurious) {
  int n = (int)strlen(T), m = (int)strlen(P), cnt = 0;
  long long h = 1, p = 0, t = 0;
  *spurious = 0;
  if (m == 0 || m > n) return 0;
  for (int i = 0; i < m - 1; i++) h = h * d % q;    /* h = d^(m-1) mod q */
  for (int i = 0; i < m; i++) {                      /* Horner 法算 p 和 t0 */
    p = (d * p + (P[i] - '0')) % q;
    t = (d * t + (T[i] - '0')) % q;
  }
  for (int s = 0; s <= n - m; s++) {
    if (p == t) {                                    /* 雜湊相同才逐字確認 */
      if (strncmp(T + s, P, m) == 0) out[cnt++] = s;
      else (*spurious)++;                            /* 雜湊相同、字串不同：spurious hit */
    }
    if (s < n - m)                                   /* 滾動：去掉最高位，補上新的最低位 */
      t = (d * (t - (T[s] - '0') * h % q + q) + (T[s + m] - '0')) % q;
  }
  return cnt;
}

/* ---------- Boyer–Moore ---------- */
void lastOccurrence(const char *P, int m, int last[]) {
  for (int c = 0; c < 256; c++) last[c] = -1;      /* 沒出現過的字元：-1 */
  for (int j = 0; j < m; j++)
    last[(unsigned char)P[j]] = j;                   /* 越後面越晚寫入，留下最後一次出現的位置 */
}

void goodSuffix(const char *P, int m, int gs[]) {   /* gs[j]：P[j..m-1] 已對上、P[j-1] 失配時的位移 */
  int bpos[MAXM + 2], i = m, j = m + 1;
  for (int k = 0; k <= m; k++) gs[k] = 0;
  bpos[i] = j;
  while (i > 0) {                                    /* 情況 1：已對上的後綴在 P 裡另外出現 */
    while (j <= m && P[i - 1] != P[j - 1]) {
      if (gs[j] == 0) gs[j] = j - i;
      j = bpos[j];
    }
    i--; j--;
    bpos[i] = j;
  }
  j = bpos[0];
  for (i = 0; i <= m; i++) {                         /* 情況 2：只剩它的一段後綴是 P 的前綴 */
    if (gs[i] == 0) gs[i] = j;
    if (i == j) j = bpos[j];
  }
}

int boyerMoore(const char *T, const char *P, int out[], int *cmp) {
  int n = (int)strlen(T), m = (int)strlen(P), last[256], gs[MAXM + 1], cnt = 0, s = 0;
  lastOccurrence(P, m, last);
  goodSuffix(P, m, gs);
  *cmp = 0;
  while (s <= n - m) {
    int j = m - 1;
    while (j >= 0) {                                 /* 由右往左比 */
      (*cmp)++;
      if (P[j] != T[s + j]) break;
      j--;
    }
    if (j < 0) { out[cnt++] = s; s += gs[0]; }       /* 整個對上：用好後綴規則找下一個 */
    else {
      int bc = j - last[(unsigned char)T[s + j]];   /* 壞字元規則，可能 <= 0 */
      int good = gs[j + 1];                          /* 好後綴規則，至少 1 */
      s += (bc > good) ? bc : good;                  /* 兩個規則取大的 */
    }
  }
  return cnt;
}

int horspool(const char *T, const char *P, int out[], int *cmp) {
  int n = (int)strlen(T), m = (int)strlen(P), shift[256], cnt = 0, s = 0;
  for (int c = 0; c < 256; c++) shift[c] = m;       /* 沒出現在 P[0..m-2]：整段跳過 */
  for (int j = 0; j < m - 1; j++)
    shift[(unsigned char)P[j]] = m - 1 - j;          /* 到最後一格的距離，不含最後一個字元 */
  *cmp = 0;
  while (s <= n - m) {
    int j = m - 1;
    while (j >= 0) {
      (*cmp)++;
      if (P[j] != T[s + j]) break;
      j--;
    }
    if (j < 0) out[cnt++] = s;
    s += shift[(unsigned char)T[s + m - 1]];         /* 只看視窗最後一格對到的文字字元 */
  }
  return cnt;
}

/* ---------- 測試 ---------- */
int bruteForce(const char *T, const char *P, int out[], int *cmp) {
  int n = (int)strlen(T), m = (int)strlen(P), cnt = 0;
  *cmp = 0;
  for (int s = 0; s <= n - m; s++) {
    int j = 0;
    while (j < m) { (*cmp)++; if (P[j] != T[s + j]) break; j++; }
    if (j == m) out[cnt++] = s;
  }
  return cnt;
}

static void printTable(const char *P, const char *sigma, int delta[][MAXSIG]) {
  int m = (int)strlen(P), s = (int)strlen(sigma);
  printf("P = %s\n  q :", P);
  for (int q = 0; q <= m; q++) printf("%3d", q);
  printf("\n");
  for (int c = 0; c < s; c++) {
    printf("  %c :", sigma[c]);
    for (int q = 0; q <= m; q++) printf("%3d", delta[q][c]);
    printf("\n");
  }
}

static int sameList(const int *a, int na, const int *b, int nb) {
  if (na != nb) return 0;
  for (int i = 0; i < na; i++) if (a[i] != b[i]) return 0;
  return 1;
}

int main(void) {
  int d1[MAXM + 1][MAXSIG] = {{0}}, d2[MAXM + 1][MAXSIG] = {{0}}, out[64], out2[64], c1, c2, sp;

  /* 1. 頁面上的例子 */
  const char *pats[] = { "abaab", "aab", "abba", "AABAAABAAC" };
  const char *sigs[] = { "ab", "ab", "ab", "ABC" };
  for (int k = 0; k < 4; k++) {
    int m = (int)strlen(pats[k]);
    buildNaive(pats[k], m, sigs[k], d1);
    buildFast(pats[k], m, sigs[k], d2);
    printTable(pats[k], sigs[k], d2);
    for (int q = 0; q <= m; q++)
      for (int c = 0; c < (int)strlen(sigs[k]); c++)
        if (d1[q][c] != d2[q][c]) { printf("buildNaive / buildFast 不一致\n"); return 1; }
  }
  buildFast("abaab", 5, "ab", d1);
  int cnt = automatonMatch("abaabaabab", "ab", d1, 5, out);
  printf("automaton abaab in abaabaabab:");
  for (int i = 0; i < cnt; i++) printf(" %d", out[i]);
  printf("\n");

  cnt = rabinKarp("2531415926535", "26", 10, 11, out, &sp);
  printf("RK: %d match, %d spurious\n", cnt, sp);

  /* 2. 隨機測試：四種演算法和暴力法的結果要一致 */
  srand(12345);
  for (int iter = 0; iter < 20000; iter++) {
    char T[40], P[12], D[40], Q[12];
    int n = 1 + rand() % 30, m = 1 + rand() % 6, s = 2 + rand() % 2;
    for (int i = 0; i < n; i++) { T[i] = (char)('a' + rand() % s); D[i] = (char)('0' + rand() % 3); }
    for (int i = 0; i < m; i++) { P[i] = (char)('a' + rand() % s); Q[i] = (char)('0' + rand() % 3); }
    T[n] = P[m] = D[n] = Q[m] = '\0';
    const char *sigma = (s == 2) ? "ab" : "abc";
    int nb = bruteForce(T, P, out, &c1);
    buildNaive(P, m, sigma, d1);
    buildFast(P, m, sigma, d2);
    if (memcmp(d1, d2, sizeof d1[0] * (m + 1)) != 0) { printf("build 不一致 %s\n", P); return 1; }
    int na = automatonMatch(T, sigma, d2, m, out2);
    if (!sameList(out, nb, out2, na)) { printf("automaton 錯 %s %s\n", T, P); return 1; }
    na = boyerMoore(T, P, out2, &c2);
    if (!sameList(out, nb, out2, na)) { printf("BM 錯 %s %s\n", T, P); return 1; }
    na = horspool(T, P, out2, &c2);
    if (!sameList(out, nb, out2, na)) { printf("Horspool 錯 %s %s\n", T, P); return 1; }
    nb = bruteForce(D, Q, out, &c1);
    na = rabinKarp(D, Q, 10, 7, out2, &sp);
    if (!sameList(out, nb, out2, na)) { printf("RK 錯 %s %s\n", D, Q); return 1; }
  }
  printf("random tests passed\n");
  return 0;
}
