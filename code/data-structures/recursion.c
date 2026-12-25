/* Recursion（遞迴）：本頁所有程式片段與驗算
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined recursion.c */
#include <stdio.h>
#include <string.h>

/* ---------- 階乘 ---------- */
int fact(int n) {
  if (n <= 1) return 1;                          /* base case：不再呼叫自己 */
  return n * fact(n - 1);                        /* 遞迴呼叫：問題變小（n-1） */
}

/* ---------- Fibonacci ---------- */
int fib(int n) {
  if (n <= 1) return n;                          /* fib(0) = 0, fib(1) = 1 */
  return fib(n - 1) + fib(n - 2);                /* 兩個遞迴呼叫：先算完 fib(n-1) 才算 fib(n-2) */
}

/* ---------- 印在呼叫前 / 呼叫後 ---------- */
void printDown(int n) {
  if (n == 0) return;
  printf("%d ", n);                              /* 呼叫前印：往下走的時候就印 */
  printDown(n - 1);
}

void printUp(int n) {
  if (n == 0) return;
  printUp(n - 1);
  printf("%d ", n);                              /* 呼叫後印：返回的時候才印 */
}

void prePost(int n) {
  if (n == 0) return;
  printf("%d ", n);                              /* 呼叫前印 */
  prePost(n - 1);
  printf("%d ", n);                              /* 呼叫後印 */
}

/* ---------- 兩次遞迴呼叫，中間印 ---------- */
void twice(int n) {
  if (n <= 0) return;
  twice(n - 1);
  printf("%d ", n);                              /* 第一個呼叫整個做完才印 */
  twice(n - 2);
}

/* ---------- static 變數：所有呼叫共用 ---------- */
int sumStatic(int n) {
  static int calls = 0;                          /* 只初始化一次，不會每次呼叫都歸零 */
  calls++;
  if (n == 0) return calls;
  return n + sumStatic(n - 1);
}

/* ---------- 河內塔 ---------- */
void hanoi(int n, char from, char via, char to) {
  if (n == 1) {                                  /* base case：只剩一個盤子，直接搬 */
    printf("%c->%c ", from, to);
    return;
  }
  hanoi(n - 1, from, to, via);                   /* ① 上面 n-1 個先搬到 via */
  printf("%c->%c ", from, to);                   /* ② 最大的盤子搬到 to */
  hanoi(n - 1, via, from, to);                   /* ③ n-1 個從 via 搬到 to */
}

/* ---------- Ackermann 函數 ---------- */
int ack(int m, int n) {
  if (m == 0) return n + 1;
  if (n == 0) return ack(m - 1, 1);
  return ack(m - 1, ack(m, n - 1));              /* 先算內層 ack(m, n-1)，結果當外層的參數 */
}

/* ---------- GCD：輾轉相除法 ---------- */
int gcd(int a, int b) {
  if (b == 0) return a;
  return gcd(b, a % b);                          /* 尾遞迴：呼叫完直接回傳，沒有待做的事 */
}

int gcdIter(int a, int b) {
  while (b != 0) {                               /* 尾遞迴 → 迴圈：改參數、跳回開頭 */
    int r = a % b;
    a = b;
    b = r;
  }
  return a;
}

/* ---------- 尾遞迴與迴圈版階乘 ---------- */
int factTail(int n, int acc) {
  if (n <= 1) return acc;
  return factTail(n - 1, acc * n);               /* 乘法先做完，最後一步只剩呼叫 */
}

int factIter(int n) {
  int acc = 1;
  while (n > 1) {                                /* factTail 的參數變化寫成迴圈 */
    acc = acc * n;
    n = n - 1;
  }
  return acc;
}

/* ---------- 產生排列（swap 版） ---------- */
void swapc(char *x, char *y) { char t = *x; *x = *y; *y = t; }

void perm(char a[], int k, int m) {
  if (k == m) {                                  /* a[0..m] 都排好了，印出來 */
    printf("%.*s\n", m + 1, a);
    return;
  }
  for (int i = k; i <= m; i++) {
    swapc(&a[k], &a[i]);                         /* 讓 a[i] 當第 k 個 */
    perm(a, k + 1, m);                           /* 排後面的 a[k+1..m] */
    swapc(&a[k], &a[i]);                         /* 換回來，下一輪才從原本的順序出發 */
  }
}

/* ---------- 用 stack 模擬遞迴 ---------- */
void printUpIter(int n) {
  int st[100], top = -1;
  while (n > 0) st[++top] = n--;                 /* 往下走：只 push，還不能印 */
  while (top >= 0) printf("%d ", st[top--]);     /* 返回：pop 一個印一個 */
}

typedef struct { int n; char from, via, to; int stage; } Frame;  /* 自己做的 activation record */

void hanoiIter(int n, char from, char via, char to) {
  Frame st[64];
  int top = -1;
  st[++top] = (Frame){ n, from, via, to, 0 };    /* stage 0：剛進來 */
  while (top >= 0) {
    Frame *f = &st[top];
    if (f->n == 1) {                             /* base case：搬完就 pop */
      printf("%c->%c ", f->from, f->to);
      top--;
    } else if (f->stage == 0) {                  /* 做 ①：記下「回來要做 ②」再 push */
      f->stage = 1;
      st[top + 1] = (Frame){ f->n - 1, f->from, f->to, f->via, 0 };
      top++;
    } else if (f->stage == 1) {                  /* ① 回來了：做 ②，再 push ③ */
      printf("%c->%c ", f->from, f->to);
      f->stage = 2;
      st[top + 1] = (Frame){ f->n - 1, f->via, f->from, f->to, 0 };
      top++;
    } else {                                     /* ③ 也回來了：這層結束，pop */
      top--;
    }
  }
}

/* ---------- Memoization ---------- */
long long memo[91];                              /* 0 表示還沒算過 */

long long fibMemo(int n) {
  if (n <= 1) return n;
  if (memo[n] != 0) return memo[n];              /* 算過就直接查表 */
  memo[n] = fibMemo(n - 1) + fibMemo(n - 2);
  return memo[n];
}

/* ---------- 驗算：呼叫次數與最大深度 ---------- */
static long calls, depth, maxDepth;
static int fibCount(int n) {
  calls++; depth++; if (depth > maxDepth) maxDepth = depth;
  int r = (n <= 1) ? n : fibCount(n - 1) + fibCount(n - 2);
  depth--;
  return r;
}
static void hanoiCount(int n) {
  calls++; depth++; if (depth > maxDepth) maxDepth = depth;
  if (n > 1) { hanoiCount(n - 1); hanoiCount(n - 1); }
  depth--;
}
static int ackCount(int m, int n) {
  calls++; depth++; if (depth > maxDepth) maxDepth = depth;
  int r;
  if (m == 0) r = n + 1;
  else if (n == 0) r = ackCount(m - 1, 1);
  else r = ackCount(m - 1, ackCount(m, n - 1));
  depth--;
  return r;
}

int main(void) {
  printf("fact(4) = %d, fact(5) = %d\n", fact(4), fact(5));
  printf("fib(0..10):");
  for (int i = 0; i <= 10; i++) printf(" %d", fib(i));
  printf("\n");
  for (int n = 0; n <= 20; n++) {                 /* 呼叫次數 = 2F(n+1) - 1，最大深度 = max(n,1) */
    calls = depth = maxDepth = 0;
    fibCount(n);
    if (calls != 2L * fib(n + 1) - 1) printf("fib calls mismatch at %d\n", n);
    if (n <= 6) printf("fib(%d): calls=%ld maxDepth=%ld\n", n, calls, maxDepth);
  }
  printf("printDown(3): "); printDown(3); printf("\n");
  printf("printUp(3):   "); printUp(3); printf("\n");
  printf("prePost(3):   "); prePost(3); printf("\n");
  printf("twice(3):     "); twice(3); printf("\n");
  printf("twice(4):     "); twice(4); printf("\n");
  printf("sumStatic(3) = %d\n", sumStatic(3));
  printf("hanoi(3): "); hanoi(3, 'A', 'B', 'C'); printf("\n");
  printf("hanoiIter(3): "); hanoiIter(3, 'A', 'B', 'C'); printf("\n");
  printf("hanoi(4): "); hanoi(4, 'A', 'B', 'C'); printf("\n");
  for (int n = 1; n <= 10; n++) {
    calls = depth = maxDepth = 0;
    hanoiCount(n);
    if (calls != (1L << n) - 1) printf("hanoi calls mismatch at %d\n", n);
  }
  for (int m = 0; m <= 3; m++) {
    printf("ack(%d, n):", m);
    for (int n = 0; n <= 4; n++) {
      calls = depth = maxDepth = 0;
      int v = ackCount(m, n);
      if (v != ack(m, n)) printf("ack mismatch\n");
      printf(" %d[c%ld,d%ld]", v, calls, maxDepth);
    }
    printf("\n");
  }
  printf("gcd(21,12) = %d, gcdIter(21,12) = %d, gcd(12,21) = %d\n", gcd(21, 12), gcdIter(21, 12), gcd(12, 21));
  printf("factTail(5,1) = %d, factIter(5) = %d\n", factTail(5, 1), factIter(5));
  char s[] = "abcd";
  printf("perm(abc):\n"); perm(s, 0, 2);
  printf("printUpIter(3): "); printUpIter(3); printf("\n");
  printf("fibMemo(50) = %lld\n", fibMemo(50));
  return 0;
}
