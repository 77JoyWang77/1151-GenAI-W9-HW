/* Amortized Analysis 攤銷分析：三個經典例子
 *   1. multipop stack（PUSH / POP / MULTIPOP）
 *   2. k-bit binary counter（INCREMENT，以及會讓均攤失效的 DECREMENT）
 *   3. dynamic table（滿了擴張、太空了收縮）
 * 每個操作都回傳或累計「實際成本」，main() 用三種方法驗證均攤上界。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined amortized-analysis.c
 */
#include <stdio.h>
#include <stdlib.h>

/* ================= 1. multipop stack ================= */
#define MAXS 1024
int S[MAXS], top = -1;
long cost = 0;                  /* 實際成本：每推入或彈出一個元素算 1 */

void push(int x) {
  S[++top] = x;
  cost += 1;
}

int pop(void) {
  if (top < 0) return -1;       /* 空 stack：不做事，成本 0 */
  cost += 1;
  return S[top--];
}

void multipop(int k) {
  while (top >= 0 && k > 0) {   /* 最多彈出 min(k, s) 個 */
    pop();
    k--;
  }
}

/* ================= 2. binary counter ================= */
#define K 16
int A[K];                       /* A[0] 是最低位 */

int increment(void) {           /* 回傳這次翻轉了幾個位元（實際成本） */
  int i = 0, flips = 0;
  while (i < K && A[i] == 1) {  /* 尾端連續的 1 全部變 0 */
    A[i] = 0;
    i++; flips++;
  }
  if (i < K) {                  /* 第一個 0 變 1（全 1 時溢位歸零） */
    A[i] = 1;
    flips++;
  }
  return flips;
}

int decrement(void) {           /* 對稱：尾端連續的 0 全部變 1，第一個 1 變 0 */
  int i = 0, flips = 0;
  while (i < K && A[i] == 0) {
    A[i] = 1;
    i++; flips++;
  }
  if (i < K) {
    A[i] = 0;
    flips++;
  }
  return flips;
}

int ones(void) {                /* 位能 Φ = 計數器裡 1 的個數 */
  int b = 0;
  for (int i = 0; i < K; i++) b += A[i];
  return b;
}

/* ================= 3. dynamic table ================= */
typedef struct {
  int *data;
  int num, size;                /* num：元素個數；size：容量 */
} Table;

int growMode = 0;               /* 0：×2（預設）  1：×1.5  2：+4（錯誤示範） */
int shrinkAtHalf = 0;           /* 1：錯誤示範「剩一半就縮」 */

int nextSize(int s) {
  if (growMode == 1) return s + (s + 1) / 2;        /* ⌈1.5·s⌉ */
  if (growMode == 2) return s + 4;                  /* 每次只多 4 格 */
  return 2 * s;
}

int tooEmpty(const Table *T) {
  if (shrinkAtHalf) return 2 * T->num <= T->size;   /* 剩一半就縮：會抖動 */
  return 4 * T->num < T->size;                      /* 不到 1/4 才縮（正確做法） */
}

void resize(Table *T, int newSize) {
  int *d = malloc(sizeof(int) * newSize);
  for (int i = 0; i < T->num; i++) d[i] = T->data[i];   /* 搬 num 個元素 */
  free(T->data);
  T->data = d;
  T->size = newSize;
}

int tableInsert(Table *T, int x) {   /* 回傳實際成本：放入 1 + 搬移的元素數 */
  int c = 1;
  if (T->size == 0) {
    resize(T, 1);                    /* 空表：配置 1 格 */
  } else if (T->num == T->size) {    /* 滿了：擴張，舊的 num 個都要搬 */
    c += T->num;
    resize(T, nextSize(T->size));
  }
  T->data[T->num++] = x;
  return c;
}

int tableDelete(Table *T) {          /* 刪掉最後一個，回傳實際成本 */
  if (T->num == 0) return 0;
  T->num--;
  int c = 1;
  if (T->size > 1 && tooEmpty(T)) {  /* 太空了：容量減半，剩下的 num 個要搬 */
    c += T->num;
    resize(T, T->size / 2);
  }
  return c;
}

/* 位能（×2 擴張、1/4 收縮）：α ≥ 1/2 時 2·num − size，否則 size/2 − num；乘 2 避免小數 */
int phi2(const Table *T) {
  if (2 * T->num >= T->size) return 2 * (2 * T->num - T->size);
  return T->size - 2 * T->num;
}

/* ================= 測試與驗證 ================= */
static unsigned rng = 12345u;
static int rnd(int m) { rng = rng * 1103515245u + 12345u; return (int)((rng >> 16) % (unsigned)m); }

int main(void) {
  int bad = 0;

  /* --- multipop：會計法每個 PUSH 收 2，credit = stack 大小，永不為負 --- */
  {
    long charged = 0;
    for (int t = 0; t < 200000; t++) {
      int op = rnd(3);
      if (op == 0 && top + 1 < MAXS) { push(t); charged += 2; }
      else if (op == 1) pop();
      else multipop(rnd(8));
      if (charged - cost != top + 1) bad++;          /* credit 恰好 = 元素個數 */
      if (charged < cost) bad++;
    }
    printf("multipop: actual=%ld charged=%ld size=%d\n", cost, charged, top + 1);
    /* 頁面例子：PUSH×4, POP, MULTIPOP(2), PUSH×3, MULTIPOP(10) */
    top = -1; cost = 0;
    for (int i = 0; i < 4; i++) push(i);
    pop(); multipop(2);
    for (int i = 0; i < 3; i++) push(i);
    multipop(10);
    printf("example: total actual cost=%ld over 10 ops\n", cost);
  }

  /* --- binary counter：n 次 INCREMENT 翻轉總數 < 2n；ĉ = c + ΔΦ = 2 --- */
  {
    long total = 0;
    for (int n = 1; n <= 1000; n++) {
      int before = ones();
      int c = increment();
      total += c;
      if (c + ones() - before != 2) bad++;
      if (total >= 2L * n) bad++;
    }
    printf("counter: 1000 increments, flips=%ld (< 2000)\n", total);
    for (int i = 0; i < K; i++) A[i] = 0;
    long t16 = 0;
    for (int n = 0; n < 16; n++) t16 += increment();
    printf("counter: 16 increments, flips=%ld\n", t16);
    /* DECREMENT 會失效：從 0111..1 開始交替 INC / DEC，每次都翻 K 個 */
    for (int i = 0; i < K - 1; i++) A[i] = 1;
    A[K - 1] = 0;
    long alt = 0;
    for (int r = 0; r < 10; r++) { alt += increment(); alt += decrement(); }
    printf("counter: 20 alternating ops from 0111..1, flips=%ld (= 20*K)\n", alt);
    for (int i = 0; i < K; i++) A[i] = 0;
  }

  /* --- dynamic table（×2、1/4 收縮）：insert ĉ ≤ 3、delete ĉ ≤ 2 --- */
  {
    Table T = { NULL, 0, 0 };
    long total = 0;
    int ops = 0;
    for (int t = 0; t < 100000; t++) {
      int p0 = phi2(&T);
      int ins = rnd(10) < 6 || T.num == 0;
      int c = ins ? tableInsert(&T, t) : tableDelete(&T);
      int hat2 = 2 * c + phi2(&T) - p0;              /* 2ĉ */
      if (ins && hat2 > 6) bad++;
      if (!ins && hat2 > 4) bad++;
      if (phi2(&T) < 0) bad++;
      total += c; ops++;
    }
    printf("table x2 random: ops=%d total=%ld avg=%.3f\n", ops, total, (double)total / ops);
    free(T.data);

    /* 17 次插入：總成本 = 17 + (1 + 2 + 4 + 8 + 16) */
    Table U = { NULL, 0, 0 };
    long s17 = 0;
    for (int i = 0; i < 17; i++) s17 += tableInsert(&U, i);
    printf("table x2: 17 inserts total=%ld size=%d\n", s17, U.size);
    free(U.data);

    /* 擴張倍率 1.5、+4 的比較 */
    for (int m = 0; m < 3; m++) {
      growMode = m;
      Table V = { NULL, 0, 0 };
      long s = 0;
      double worst = 0;
      for (int i = 1; i <= 4096; i++) {
        s += tableInsert(&V, i);
        if ((double)s / i > worst && i >= 16) worst = (double)s / i;
      }
      printf("growMode %d: 4096 inserts total=%ld avg=%.3f max avg(i>=16)=%.3f\n", m, s, (double)s / 4096, worst);
      free(V.data);
    }
    growMode = 0;

    /* 抖動：插到 9 個（容量 16），再交替 D, I 20 次 */
    for (int h = 0; h < 2; h++) {
      shrinkAtHalf = h;
      Table W = { NULL, 0, 0 };
      for (int i = 0; i < 8; i++) tableInsert(&W, i);
      long s = 0;
      for (int r = 0; r < 10; r++) { s += tableInsert(&W, r); s += tableDelete(&W); }
      printf("shrinkAtHalf=%d: 20 alternating ops cost=%ld\n", h, s);
      free(W.data);
    }
    shrinkAtHalf = 0;
  }

  printf(bad ? "FAILED %d\n" : "all checks ok\n", bad);
  return bad != 0;
}
