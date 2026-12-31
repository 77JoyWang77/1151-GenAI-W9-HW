/* Backtracking and Branch-and-Bound（回溯與分支限界）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined backtracking-branch-and-bound.c -o bb
 */
#include <stdio.h>
#include <stdlib.h>

#define MAXN 16

/* ===================== N-Queens ===================== */
int col[MAXN + 1];                    /* col[k]：第 k 列的皇后放在第幾行 */
long tries;                           /* 統計：呼叫 place() 幾次 */

/* 第 k 列放在第 c 行，會不會被前 k − 1 列的皇后吃到 */
int place(int k, int c) {
  tries++;
  for (int i = 1; i < k; i++)
    if (col[i] == c || abs(col[i] - c) == abs(i - k))  /* 同一行，或同一條斜線 */
      return 0;
  return 1;
}

/* 找第一組解：成功回傳 1 */
int solveQueens(int k, int n) {
  for (int c = 1; c <= n; c++) {
    if (place(k, c)) {                /* 可行：放下去，往下一列 */
      col[k] = c;
      if (k == n) return 1;           /* n 個都放好：找到解 */
      if (solveQueens(k + 1, n)) return 1;
    }                                 /* 不可行，或下面無解：試下一行 */
  }
  return 0;                           /* 這一列每一行都不行：回溯到上一列 */
}

/* 找全部解：回傳解的個數 */
int countQueens(int k, int n) {
  int count = 0;
  for (int c = 1; c <= n; c++)
    if (place(k, c)) {
      col[k] = c;
      count += (k == n) ? 1 : countQueens(k + 1, n);
    }
  return count;
}

/* ===================== Sum of Subsets ===================== */
int sw[MAXN + 1], sx[MAXN + 1], sn, M;  /* sw[1..sn] 由小到大排好，目標和 M */
long calls;                             /* 統計：狀態空間樹上走過幾個節點 */

void printSubset(int last) {
  printf("  {");
  for (int i = 1; i <= last; i++)
    if (sx[i]) printf(" %d", sw[i]);
  printf(" }\n");
}

/* 決定第 k 個要不要拿；s：已選的和，r：sw[k..sn] 的和 */
void sumOfSubsets(int k, int s, int r) {
  calls++;
  if (s == M) { printSubset(k - 1); return; }        /* 剛好湊到 M：後面都不拿 */
  if (k > sn || s + r < M || s + sw[k] > M) return;  /* 剪枝：全拿也不夠，或最小的都放不下 */
  sx[k] = 1; sumOfSubsets(k + 1, s + sw[k], r - sw[k]);  /* 拿 sw[k] */
  sx[k] = 0; sumOfSubsets(k + 1, s, r - sw[k]);          /* 不拿 sw[k] */
}

/* ===================== m-Coloring ===================== */
int G[MAXN + 1][MAXN + 1], color[MAXN + 1], nv, m;

/* 點 v 塗顏色 c，會不會和已經塗好的鄰居同色 */
int isSafe(int v, int c) {
  for (int u = 1; u < v; u++)
    if (G[v][u] && color[u] == c) return 0;
  return 1;
}

/* 依序替點 v, v+1, ..., nv 著色，回傳合法著色的方法數 */
int mColoring(int v) {
  if (v > nv) return 1;               /* 每個點都塗好了：一種合法著色 */
  int count = 0;
  for (int c = 1; c <= m; c++)
    if (isSafe(v, c)) {               /* 和鄰居不同色才往下 */
      color[v] = c;
      count += mColoring(v + 1);
    }
  return count;
}

/* ===================== 0/1 Knapsack：Branch-and-Bound ===================== */
typedef struct { int level, profit, weight; unsigned set; double bound; } Node;
enum { FIFO, LIFO, BEST };
int kn, KW, kp[MAXN + 1], kw[MAXN + 1];  /* 物品已依 kp/kw 由大到小排好 */
Node live[1 << 12];                       /* live nodes：還沒展開的節點 */
int nlive;
long generated;                           /* 統計：產生了幾個節點 */

/* 上界：從第 level+1 個開始依序裝，裝不下的那個切一部分（分數背包） */
double bound(Node u) {
  double b = u.profit;
  int w = u.weight, j = u.level + 1;
  while (j <= kn && w + kw[j] <= KW) { w += kw[j]; b += kp[j]; j++; }  /* 整個裝得下 */
  if (j <= kn) b += (double)(KW - w) * kp[j] / kw[j];               /* 切一部分 */
  return b;
}

/* 從 live nodes 取出下一個要展開的節點（E-node） */
Node pick(int strategy) {
  int k = 0;                                        /* FIFO：最早加入的 */
  if (strategy == LIFO) k = nlive - 1;              /* LIFO：最後加入的 */
  if (strategy == BEST)                             /* best-first：bound 最大的 */
    for (int i = 1; i < nlive; i++)
      if (live[i].bound > live[k].bound) k = i;
  Node u = live[k];
  for (int i = k; i < nlive - 1; i++) live[i] = live[i + 1];
  nlive--;
  return u;
}

int knapsackBB(int strategy, unsigned *bestSet) {
  int best = 0;
  Node root = {0, 0, 0, 0u, 0.0};
  root.bound = bound(root);
  nlive = 0;
  live[nlive++] = root;
  generated = 1;
  *bestSet = 0u;
  while (nlive > 0) {
    Node u = pick(strategy);
    if (u.bound <= best || u.level == kn) continue;  /* 取出時再檢查：best 可能已經變大 */
    for (int take = 1; take >= 0; take--) {          /* 先產生「拿」，再產生「不拿」 */
      int j = u.level + 1;
      Node v = {j, u.profit + take * kp[j], u.weight + take * kw[j], u.set | (take ? 1u << j : 0u), 0.0};
      generated++;
      if (v.weight > KW) continue;                   /* 超重：不可行，剪掉 */
      if (v.profit > best) { best = v.profit; *bestSet = v.set; }  /* 更好的可行解 */
      v.bound = bound(v);
      if (v.bound > best) live[nlive++] = v;         /* 還有機會超過 best 才留下 */
    }
  }
  return best;
}

/* 驗算用：窮舉 2^n 種組合 */
int knapsackBrute(void) {
  int best = 0;
  for (unsigned s = 0; s < (1u << kn); s++) {
    int p = 0, w = 0;
    for (int j = 1; j <= kn; j++)
      if (s & (1u << (j - 1))) { p += kp[j]; w += kw[j]; }
    if (w <= KW && p > best) best = p;
  }
  return best;
}

int main(void) {
  /* N-Queens：第一組解要試幾次、全部解有幾組 */
  printf("N-Queens\n");
  for (int n = 4; n <= 8; n++) {
    tries = 0;
    solveQueens(1, n);
    long first = tries;
    printf("  n = %d  first = (", n);
    for (int k = 1; k <= n; k++) printf("%d%s", col[k], k < n ? "," : ")");
    tries = 0;
    int all = countQueens(1, n);
    printf("  tries to first = %ld, solutions = %d, tries for all = %ld\n", first, all, tries);
  }

  /* Sum of Subsets：w = {3, 5, 6, 7}，M = 15 */
  printf("Sum of Subsets (3 5 6 7, M = 15)\n");
  int ws[] = {3, 5, 6, 7};
  sn = 4; M = 15;
  int total = 0;
  for (int i = 1; i <= sn; i++) { sw[i] = ws[i - 1]; total += sw[i]; }
  calls = 0;
  sumOfSubsets(1, 0, total);
  printf("  nodes visited = %ld (full tree has %d)\n", calls, (1 << (sn + 1)) - 1);

  /* m-Coloring：5 個點，邊 1-2 1-3 2-3 2-4 3-5 4-5 */
  printf("m-Coloring\n");
  int edges[][2] = {{1, 2}, {1, 3}, {2, 3}, {2, 4}, {3, 5}, {4, 5}};
  nv = 5;
  for (int i = 0; i < 6; i++) G[edges[i][0]][edges[i][1]] = G[edges[i][1]][edges[i][0]] = 1;
  for (m = 2; m <= 3; m++) printf("  m = %d: %d colorings\n", m, mColoring(1));

  /* 0/1 Knapsack B&B：(p, w) = (30,2) (40,5) (35,5) (18,3)，W = 10 */
  printf("Knapsack B&B\n");
  int P[] = {30, 40, 35, 18}, Wt[] = {2, 5, 5, 3};
  kn = 4; KW = 10;
  for (int j = 1; j <= kn; j++) { kp[j] = P[j - 1]; kw[j] = Wt[j - 1]; }
  Node r = {0, 0, 0, 0u, 0.0};
  printf("  root bound = %.2f\n", bound(r));
  const char *name[] = {"FIFO", "LIFO", "BEST"};
  for (int s = FIFO; s <= BEST; s++) {
    unsigned set;
    int best = knapsackBB(s, &set);
    printf("  %s: best = %d, generated = %ld, items =", name[s], best, generated);
    for (int j = 1; j <= kn; j++) if (set & (1u << j)) printf(" %d", j);
    printf("\n");
  }
  printf("  brute force = %d\n", knapsackBrute());
  return 0;
}
