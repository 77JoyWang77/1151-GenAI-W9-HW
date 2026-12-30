/* String Pattern Matching (KMP) 字串比對：完整程式（編譯驗證用） */
#include <stdio.h>
#include <string.h>
#include <assert.h>

#define MAXM 64

/* 暴力比對：找出 p 在 t 中所有出現的位置，回傳個數 */
int bruteForceAll(const char *t, const char *p, int pos[]) {
  int n = strlen(t), m = strlen(p), cnt = 0;
  for (int s = 0; s + m <= n; s++) {     /* s：pattern 對齊在 t 的第 s 格 */
    int j = 0;
    while (j < m && t[s + j] == p[j])    /* 從頭一個一個比 */
      j++;
    if (j == m)
      pos[cnt++] = s;                    /* 整段相符 */
  }                                      /* 失敗時 s 只加 1，t 的位置倒退回 s + 1 */
  return cnt;
}

/* pi[i] = p[0..i] 最長「相等真前綴與後綴」的長度 */
void computePi(const char *p, int m, int pi[]) {
  pi[0] = 0;                             /* 只有一個字元時沒有真前綴 */
  int k = 0;                             /* k：前一格的答案 pi[i - 1] */
  for (int i = 1; i < m; i++) {
    while (k > 0 && p[k] != p[i])
      k = pi[k - 1];                     /* 接不上：退到次長的相等前後綴 */
    if (p[k] == p[i])
      k++;                               /* 接得上：長度加 1 */
    pi[i] = k;
  }
}

/* f[j] = p[0..j] 最長相等真前綴後綴的「最後一個位置」，沒有則為 -1 */
void computeFailure(const char *p, int m, int f[]) {
  f[0] = -1;
  for (int j = 1; j < m; j++) {
    int i = f[j - 1];                    /* 前一格的答案 */
    while (i >= 0 && p[i + 1] != p[j])
      i = f[i];                          /* 接不上：退到次長的 */
    if (p[i + 1] == p[j])
      f[j] = i + 1;
    else
      f[j] = -1;                         /* 退到底還是不同 */
  }
}

/* next[j]：在 p[j] 比對失敗時，下一個要拿來比的 pattern 位置（-1 代表 t 往前一格） */
void computeNext(const int pi[], int m, int next[]) {
  next[0] = -1;
  for (int j = 1; j < m; j++)
    next[j] = pi[j - 1];                 /* 前 j 個字元的最長相等前後綴長度 */
}

/* nextval：退過去要比的字元如果和 p[j] 一樣，一定又失敗，直接再退一次 */
void computeNextval(const char *p, const int next[], int m, int nv[]) {
  nv[0] = -1;
  for (int j = 1; j < m; j++) {
    int k = next[j];
    if (p[k] == p[j])
      nv[j] = nv[k];                     /* 字元相同：沿用 k 的退法 */
    else
      nv[j] = k;
  }
}

/* KMP 比對（pi 版）：找出所有出現的位置，回傳個數 */
int kmpSearch(const char *t, const char *p, const int pi[], int pos[]) {
  int n = strlen(t), m = strlen(p), cnt = 0;
  int k = 0;                             /* k：pattern 已經相符的長度 */
  for (int i = 0; i < n; i++) {          /* i 只往前走，不倒退 */
    while (k > 0 && p[k] != t[i])
      k = pi[k - 1];                     /* 失敗：pattern 往右滑，保留 pi[k-1] 個 */
    if (p[k] == t[i])
      k++;
    if (k == m) {
      pos[cnt++] = i - m + 1;            /* 找到一個 */
      k = pi[k - 1];                     /* 繼續找下一個（允許重疊） */
    }
  }
  return cnt;
}

/* KMP 比對（next 版）：回傳第一次出現的位置，找不到回傳 -1；nx 可以是 next 或 nextval */
int kmpNext(const char *t, const char *p, const int nx[]) {
  int n = strlen(t), m = strlen(p), i = 0, j = 0;
  while (i < n && j < m) {
    if (j == -1 || t[i] == p[j]) {
      i++;                               /* 相符（或 j 退到 -1）：兩邊都往前 */
      j++;
    } else
      j = nx[j];                         /* 失敗：只動 j，i 不動 */
  }
  return j == m ? i - m : -1;
}

/* 最短週期 p：s[i] = s[i + p] 對所有合法的 i 成立；m 是 p 的倍數時 s 由長度 p 的單位重複而成 */
int shortestPeriod(int m, const int pi[]) {
  return m - pi[m - 1];
}

/* ---------- 測試 ---------- */
static void show(const char *name, const int a[], int m) {
  printf("%-8s", name);
  for (int i = 0; i < m; i++) printf("%3d", a[i]);
  printf("\n");
}

int main(void) {
  int pi[MAXM], f[MAXM], nx[MAXM], nv[MAXM], pos[MAXM], pos2[MAXM];
  const char *pats[] = { "abaabcac", "ababaca", "aaaab", "wuwvwuuv", "acacabacacabacacac",
                         "AAABAAAABAAAB", "ABACABACABACABAD", "abcabcab" };
  for (int q = 0; q < 8; q++) {
    const char *p = pats[q];
    int m = strlen(p);
    computePi(p, m, pi);
    computeFailure(p, m, f);
    computeNext(pi, m, nx);
    computeNextval(p, nx, m, nv);
    printf("P = %s\n", p);
    show("pi", pi, m); show("f", f, m); show("next", nx, m); show("nextval", nv, m);
    for (int i = 0; i < m; i++) assert(f[i] == pi[i] - 1);   /* 兩種定義只差 1 */
    printf("period = %d\n\n", shortestPeriod(m, pi));
  }
  const char *T = "abababcabababcab", *P = "ababcab";
  int m = strlen(P);
  computePi(P, m, pi);
  computeNext(pi, m, nx);
  computeNextval(P, nx, m, nv);
  int c1 = kmpSearch(T, P, pi, pos), c2 = bruteForceAll(T, P, pos2);
  assert(c1 == c2);
  for (int i = 0; i < c1; i++) { assert(pos[i] == pos2[i]); printf("found at %d\n", pos[i]); }
  assert(kmpNext(T, P, nx) == pos[0] && kmpNext(T, P, nv) == pos[0]);
  assert(kmpNext("aaaa", "ab", nx) == -1);
  const char *T2 = "aaaaaa", *P2 = "aa";
  computePi(P2, 2, pi);
  assert(kmpSearch(T2, P2, pi, pos) == 5 && bruteForceAll(T2, P2, pos2) == 5);   /* 重疊也要算 */
  printf("all tests passed\n");
  return 0;
}
