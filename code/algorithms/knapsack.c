/* 0/1 Knapsack（0/1 背包問題）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined knapsack.c -o knapsack
 */
#include <stdio.h>
#include <stdlib.h>
#include <limits.h>

#define MAXN 32
#define MAXW 1000
#define NEG (INT_MIN / 2)          /* 代表「不可能」，除以 2 讓 NEG + v 不會溢位 */

int K[MAXN + 1][MAXW + 1];         /* K[i][w]：只考慮前 i 個物品、容量 w 的最大價值 */

/* 二維表：由下而上填 K[i][w] */
int knapsack(int n, const int wt[], const int val[], int W) {
  for (int w = 0; w <= W; w++) K[0][w] = 0;    /* 沒有物品可拿，價值 0 */
  for (int i = 1; i <= n; i++)
    for (int w = 0; w <= W; w++) {
      K[i][w] = K[i - 1][w];                   /* 不拿第 i 個：正上方 */
      if (wt[i] <= w && K[i - 1][w - wt[i]] + val[i] > K[i][w])
        K[i][w] = K[i - 1][w - wt[i]] + val[i]; /* 拿第 i 個：上一列往左 wt[i] 格 + val[i] */
    }
  return K[n][W];
}

/* 回溯：從 K[n][W] 往上走，值變了就代表拿了第 i 個 */
void traceback(int n, const int wt[], int W, int take[]) {
  int w = W;
  for (int i = n; i >= 1; i--) {
    if (K[i][w] != K[i - 1][w]) {              /* 和正上方不同：一定拿了第 i 個 */
      take[i] = 1;
      w -= wt[i];
    } else {
      take[i] = 0;                             /* 一樣：不拿也能達到，就當作沒拿 */
    }
  }
}

/* 一維陣列：w 一定要由大到小 */
int knapsack1D(int n, const int wt[], const int val[], int W) {
  int dp[MAXW + 1] = {0};
  for (int i = 1; i <= n; i++)
    for (int w = W; w >= wt[i]; w--)           /* 由大到小：dp[w - wt[i]] 還是上一輪的值 */
      if (dp[w - wt[i]] + val[i] > dp[w])
        dp[w] = dp[w - wt[i]] + val[i];
  return dp[W];
}

/* 無限背包：每種物品可以拿很多次 → w 由小到大 */
int knapsackUnbounded(int n, const int wt[], const int val[], int W) {
  int dp[MAXW + 1] = {0};
  for (int i = 1; i <= n; i++)
    for (int w = wt[i]; w <= W; w++)           /* 由小到大：dp[w - wt[i]] 可能已經拿過第 i 個 */
      if (dp[w - wt[i]] + val[i] > dp[w])
        dp[w] = dp[w - wt[i]] + val[i];
  return dp[W];
}

/* 恰好裝滿：初值只有 dp[0] = 0，其他都是「不可能」 */
int knapsackExact(int n, const int wt[], const int val[], int W) {
  int dp[MAXW + 1];
  dp[0] = 0;
  for (int w = 1; w <= W; w++) dp[w] = NEG;    /* 容量 w 還湊不出來 */
  for (int i = 1; i <= n; i++)
    for (int w = W; w >= wt[i]; w--)
      if (dp[w - wt[i]] != NEG && dp[w - wt[i]] + val[i] > dp[w])
        dp[w] = dp[w - wt[i]] + val[i];
  return dp[W];                                /* NEG 表示無法剛好裝滿 */
}

/* Subset sum：能不能選出一些數，總和恰好是 T */
int subsetSum(int n, const int a[], int T) {
  int can[MAXW + 1] = {0};
  can[0] = 1;                                  /* 什麼都不選，總和 0 */
  for (int i = 1; i <= n; i++)
    for (int t = T; t >= a[i]; t--)
      if (can[t - a[i]]) can[t] = 1;
  return can[T];
}

/* 分數背包：依單位價值 val/wt 由大到小拿，最後一個可以只拿一部分 */
double fractionalKnapsack(int n, const int wt[], const int val[], int W) {
  int idx[MAXN + 1];
  for (int i = 1; i <= n; i++) idx[i] = i;
  for (int i = 2; i <= n; i++) {               /* 插入排序；交叉相乘比較 val/wt，避免浮點誤差 */
    int x = idx[i], j = i - 1;
    while (j >= 1 && val[idx[j]] * wt[x] < val[x] * wt[idx[j]]) {
      idx[j + 1] = idx[j];
      j--;
    }
    idx[j + 1] = x;
  }
  double total = 0;
  int room = W;                                /* 背包剩下的容量 */
  for (int k = 1; k <= n && room > 0; k++) {
    int i = idx[k];
    if (wt[i] <= room) {                       /* 整個放得下：整個拿 */
      total += val[i];
      room -= wt[i];
    } else {                                   /* 放不下：切下 room / wt[i] 那一部分 */
      total += (double)val[i] * room / wt[i];
      room = 0;
    }
  }
  return total;
}

/* 驗算用：枚舉 2^n 個子集 */
int bruteForce(int n, const int wt[], const int val[], int W) {
  int best = 0;
  for (int mask = 0; mask < (1 << n); mask++) {
    int sw = 0, sv = 0;
    for (int i = 1; i <= n; i++)
      if (mask & (1 << (i - 1))) { sw += wt[i]; sv += val[i]; }
    if (sw <= W && sv > best) best = sv;
  }
  return best;
}

static int fails = 0;
static void check(int ok, const char *what) {
  if (!ok) { printf("FAIL: %s\n", what); fails++; }
}

int main(void) {
  /* 例 1：講解用的例子（索引從 1 開始） */
  int wt1[] = {0, 1, 3, 4, 5}, val1[] = {0, 3, 7, 10, 12};
  int best = knapsack(4, wt1, val1, 7);
  printf("example: best = %d\n", best);
  for (int i = 0; i <= 4; i++) {
    for (int w = 0; w <= 7; w++) printf("%3d", K[i][w]);
    printf("\n");
  }
  int take[MAXN + 1];
  traceback(4, wt1, 7, take);
  printf("take:");
  for (int i = 1; i <= 4; i++) if (take[i]) printf(" %d", i);
  printf("\n");
  check(best == 17, "example best");
  check(knapsack1D(4, wt1, val1, 7) == 17, "example 1D");
  printf("unbounded (= 1D wrong direction): %d\n", knapsackUnbounded(4, wt1, val1, 7));
  printf("fractional: %.4f\n", fractionalKnapsack(4, wt1, val1, 7));

  /* 例 2：greedy 反例 W = 5：(1,6) (2,10) (3,12) */
  int wt2[] = {0, 1, 2, 3}, val2[] = {0, 6, 10, 12};
  printf("counter: 0/1 = %d, fractional = %.2f\n", knapsack(3, wt2, val2, 5), fractionalKnapsack(3, wt2, val2, 5));
  check(knapsack(3, wt2, val2, 5) == 22, "counter 0/1");

  /* 例 3：NYCU 112 第 25 題 */
  int wt3[] = {0, 4, 2, 3}, val3[] = {0, 20, 8, 14};
  check(knapsack(3, wt3, val3, 5) == 22, "nycu 25");

  /* 例 4：NTU 114 無限背包 */
  int wt4[] = {0, 3, 4, 7, 8, 9}, val4[] = {0, 4, 5, 10, 11, 12};
  printf("unbounded ntu: %d\n", knapsackUnbounded(5, wt4, val4, 17));
  check(knapsackUnbounded(5, wt4, val4, 17) == 24, "ntu unbounded");

  /* 例 5：NTU 111 分數背包 */
  int wt5[] = {0, 4, 2, 8, 5, 5, 8}, val5[] = {0, 3, 8, 16, 7, 9, 20};
  printf("fractional ntu: %.2f\n", fractionalKnapsack(6, wt5, val5, 20));

  /* 例 6：恰好裝滿與 subset sum */
  int wt6[] = {0, 3, 5, 6}, val6[] = {0, 4, 7, 8};
  printf("exact W=8: %d, exact W=7: %s\n", knapsackExact(3, wt6, val6, 8),
         knapsackExact(3, wt6, val6, 7) == NEG ? "impossible" : "ok");
  int a[] = {0, 3, 34, 4, 12, 5, 2};
  printf("subset sum 9: %d, 30: %d\n", subsetSum(6, a, 9), subsetSum(6, a, 30));

  /* 隨機測試：二維、一維都要和暴力枚舉一致 */
  srand(12345);
  for (int t = 0; t < 2000; t++) {
    int n = 1 + rand() % 8, W = rand() % 30, wt[MAXN + 1], val[MAXN + 1];
    for (int i = 1; i <= n; i++) { wt[i] = 1 + rand() % 12; val[i] = 1 + rand() % 20; }
    int bf = bruteForce(n, wt, val, W);
    check(knapsack(n, wt, val, W) == bf, "random 2D");
    check(knapsack1D(n, wt, val, W) == bf, "random 1D");
    traceback(n, wt, W, take);
    int sw = 0, sv = 0;
    for (int i = 1; i <= n; i++) if (take[i]) { sw += wt[i]; sv += val[i]; }
    check(sw <= W && sv == bf, "random traceback");
    check(fractionalKnapsack(n, wt, val, W) >= bf - 1e-9, "fractional >= 0/1");
  }
  printf(fails ? "%d checks failed\n" : "all checks passed\n", fails);
  return fails != 0;
}
