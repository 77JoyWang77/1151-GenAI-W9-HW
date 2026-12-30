/* Optimal Binary Search Tree（最佳二元搜尋樹）
   keys k_1 < k_2 < ... < k_n，搜尋 k_i 的權重 p[i]（成功），落在 d_i 的權重 q[i]（失敗，i = 0..n）。
   權重用整數：機率就乘 100（0.15 -> 15），只有頻率的題目 q 全部填 0，全程整數運算、沒有誤差。
   期望成本 = Σ (depth(k_i)+1)·p[i] + Σ (depth(d_i)+1)·q[i]
   e[i][i-1] = q[i-1]
   e[i][j]   = min over i <= r <= j of ( e[i][r-1] + e[r+1][j] ) + w[i][j]
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined optimal-bst.c */
#include <stdio.h>
#include <stdlib.h>
#include <limits.h>
#include <assert.h>

#define MAXN 20

int e[MAXN + 2][MAXN + 1];                     /* e[i][j]：k_i..k_j（含 d_(i-1)..d_j）的最小成本 */
int w[MAXN + 2][MAXN + 1];                     /* w[i][j]：這段所有 p、q 的總和 */
int root[MAXN + 1][MAXN + 1];                  /* root[i][j]：這段最佳子樹的根 */
long tries;                                    /* 統計內層迴圈試了幾個 r */

/* ---------- Bottom-up：依區間長度 l 由短到長填表，Θ(n^3) ---------- */
int optimalBST(const int p[], const int q[], int n) {
  for (int i = 1; i <= n + 1; i++) {
    e[i][i - 1] = q[i - 1];                    /* 空子樹：只剩虛擬鍵 d_(i-1) */
    w[i][i - 1] = q[i - 1];
  }
  for (int l = 1; l <= n; l++)                 /* l：這段有幾個 key */
    for (int i = 1; i <= n - l + 1; i++) {
      int j = i + l - 1;
      e[i][j] = INT_MAX;
      w[i][j] = w[i][j - 1] + p[j] + q[j];
      for (int r = i; r <= j; r++) {           /* 試每個 key 當根 */
        tries++;
        int t = e[i][r - 1] + e[r + 1][j] + w[i][j];
        if (t < e[i][j]) {
          e[i][j] = t;
          root[i][j] = r;                      /* 記下最佳的根 */
        }
      }
    }
  return e[1][n];
}

/* ---------- Knuth 最佳化：r 只試 root[i][j-1]..root[i+1][j]，Θ(n^2) ---------- */
int knuthOBST(const int p[], const int q[], int n) {
  for (int i = 1; i <= n + 1; i++) {
    e[i][i - 1] = q[i - 1];
    w[i][i - 1] = q[i - 1];
  }
  for (int l = 1; l <= n; l++)
    for (int i = 1; i <= n - l + 1; i++) {
      int j = i + l - 1;
      e[i][j] = INT_MAX;
      w[i][j] = w[i][j - 1] + p[j] + q[j];
      int lo = (l == 1) ? i : root[i][j - 1];  /* 根的範圍：左右兩個較短區間的根之間 */
      int hi = (l == 1) ? j : root[i + 1][j];
      for (int r = lo; r <= hi; r++) {
        tries++;
        int t = e[i][r - 1] + e[r + 1][j] + w[i][j];
        if (t < e[i][j]) {
          e[i][j] = t;
          root[i][j] = r;
        }
      }
    }
  return e[1][n];
}

/* ---------- 依 root 表重建：印出每個節點是誰的左／右孩子 ---------- */
void printOBST(int i, int j, int parent, const char *side) {
  if (j < i) {                                 /* 空區間：虛擬鍵 d_j */
    printf("d%d 是 k%d 的%s孩子\n", j, parent, side);
    return;
  }
  int r = root[i][j];
  if (parent == 0) printf("k%d 是根\n", r);
  else printf("k%d 是 k%d 的%s孩子\n", r, parent, side);
  printOBST(i, r - 1, r, "左");                /* 左子樹：k_i..k_(r-1) */
  printOBST(r + 1, j, r, "右");                /* 右子樹：k_(r+1)..k_j */
}

/* ---------- 以下只用來驗證 ---------- */

/* 照定義算：依 root 表建出的樹，每個節點 (深度+1) × 權重 加總 */
int treeCost(const int p[], const int q[], int i, int j, int depth) {
  if (j < i) return (depth + 1) * q[j];
  int r = root[i][j];
  return (depth + 1) * p[r] + treeCost(p, q, i, r - 1, depth + 1) + treeCost(p, q, r + 1, j, depth + 1);
}

/* 貪婪法：每段都挑權重最大的 key 當根（平手取左邊的），回傳成本 */
int greedyCost(const int p[], const int q[], int i, int j, int depth) {
  if (j < i) return (depth + 1) * q[j];
  int r = i;
  for (int k = i + 1; k <= j; k++)
    if (p[k] > p[r]) r = k;
  return (depth + 1) * p[r] + greedyCost(p, q, i, r - 1, depth + 1) + greedyCost(p, q, r + 1, j, depth + 1);
}

/* 暴力：不存表的遞迴，枚舉所有 BST（Catalan 數棵），只給小 n 驗算 */
int bruteForce(const int p[], const int q[], int i, int j) {
  if (j < i) return q[j];
  int sum = q[i - 1], best = INT_MAX;
  for (int k = i; k <= j; k++) sum += p[k] + q[k];
  for (int r = i; r <= j; r++) {
    int t = bruteForce(p, q, i, r - 1) + bruteForce(p, q, r + 1, j) + sum;
    if (t < best) best = t;
  }
  return best;
}

int main(void) {
  /* 主例子：p = 0.25 0.10 0.05 0.20，q = 0.05 0.10 0.10 0.10 0.05（乘 100） */
  int p1[] = {0, 25, 10, 5, 20}, q1[] = {5, 10, 10, 10, 5};
  tries = 0;
  int c1 = optimalBST(p1, q1, 4);
  printf("主例子：e[1][4] = %d（%.2f），root = k%d，試了 %ld 個 r\n", c1, c1 / 100.0, root[1][4], tries);
  assert(c1 == 255 && root[1][4] == 2);
  assert(e[1][3] == 175 && e[2][4] == 170 && w[1][4] == 100);
  assert(treeCost(p1, q1, 1, 4, 0) == c1);
  printOBST(1, 4, 0, "");
  printf("貪婪法（最大的當根）：%d\n", greedyCost(p1, q1, 1, 4, 0));
  assert(greedyCost(p1, q1, 1, 4, 0) == 280);

  /* 只有頻率、沒有失敗權重：q 全部 0 */
  int p2[] = {0, 5, 4, 4}, q2[] = {0, 0, 0, 0};
  int c2 = optimalBST(p2, q2, 3);
  printf("頻率 5 4 4：最佳 %d（根 k%d），貪婪 %d\n", c2, root[1][3], greedyCost(p2, q2, 1, 3, 0));
  assert(c2 == 22 && root[1][3] == 2 && greedyCost(p2, q2, 1, 3, 0) == 25);

  int p3[] = {0, 4, 9, 1, 6, 8, 7}, q3[] = {0, 0, 0, 0, 0, 0, 0};
  int c3 = optimalBST(p3, q3, 6);
  printf("頻率 4 9 1 6 8 7：最佳 %d（根 k%d）\n", c3, root[1][6]);
  assert(c3 == 74 && root[1][6] == 5);
  printOBST(1, 6, 0, "");

  /* 隨機測試：Θ(n^3)、Knuth、暴力三者一致，重建的樹成本也一致 */
  srand(7);
  for (int t = 0; t < 3000; t++) {
    int n = 1 + rand() % 8, p[MAXN + 1], q[MAXN + 1];
    for (int k = 0; k <= n; k++) {
      p[k] = (k == 0) ? 0 : rand() % 30;
      q[k] = (t % 3 == 0) ? 0 : rand() % 30;   /* 三分之一只有頻率 */
    }
    int a = optimalBST(p, q, n);
    assert(treeCost(p, q, 1, n, 0) == a);
    assert(greedyCost(p, q, 1, n, 0) >= a);
    int b = knuthOBST(p, q, n);
    assert(treeCost(p, q, 1, n, 0) == b);
    assert(a == b);
    if (n <= 7) assert(bruteForce(p, q, 1, n) == a);
  }

  /* 內層迴圈次數：Θ(n^3) 版是 n(n+1)(n+2)/6，Knuth 版只有 O(n^2) */
  for (int n = 5; n <= 20; n += 5) {
    int p[MAXN + 1], q[MAXN + 1];
    for (int k = 0; k <= n; k++) { p[k] = (k == 0) ? 0 : 1 + rand() % 50; q[k] = 1 + rand() % 50; }
    tries = 0; optimalBST(p, q, n);
    long full = tries;
    assert(full == (long)n * (n + 1) * (n + 2) / 6);
    tries = 0; knuthOBST(p, q, n);
    printf("n = %2d：Θ(n^3) 版試 %4ld 個 r，Knuth 版試 %3ld 個\n", n, full, tries);
    assert(tries <= 3L * n * n);
  }
  printf("全部測試通過\n");
  return 0;
}
