/* Partial Orderings（偏序與 Hasse 圖）
 * 關係用 0/1 矩陣表示：R[i][j] = 1 表示 i ≼ j。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined partial-orders.c
 */
#include <stdio.h>
#include <string.h>

#define N 16
int n;                                           /* 元素個數，編號 0..n-1 */
int R[N][N];                                     /* R[i][j] = 1 表示 i ≼ j */
int val[N];                                      /* 元素代表的數字（整除的例子用） */

/* ---------- 偏序的三個條件 ---------- */
int isReflexive(void) {
  for (int i = 0; i < n; i++)
    if (!R[i][i]) return 0;                      /* 少了 (i, i) */
  return 1;
}

int isAntisymmetric(void) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (i != j && R[i][j] && R[j][i]) return 0;  /* i ≼ j 且 j ≼ i，卻 i ≠ j */
  return 1;
}

int isTransitive(void) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (R[i][j])
        for (int k = 0; k < n; k++)
          if (R[j][k] && !R[i][k]) return 0;     /* i ≼ j ≼ k，卻沒有 i ≼ k */
  return 1;
}

int isPartialOrder(void) {
  return isReflexive() && isAntisymmetric() && isTransitive();
}

/* ---------- Hasse 圖：只畫覆蓋關係 ---------- */
int covers(int i, int j) {                       /* j 覆蓋 i：i ≺ j 且中間沒有別的元素 */
  if (i == j || !R[i][j]) return 0;              /* 自反邊、不相關的對都不畫 */
  for (int k = 0; k < n; k++)
    if (k != i && k != j && R[i][k] && R[k][j])
      return 0;                                  /* i ≼ k ≼ j：可由遞移推得，不畫 */
  return 1;
}

/* ---------- 極大、極小、最大、最小 ---------- */
int isMinimal(int x) {
  for (int y = 0; y < n; y++)
    if (y != x && R[y][x]) return 0;             /* 有元素比 x 小 */
  return 1;
}

int isMaximal(int x) {
  for (int y = 0; y < n; y++)
    if (y != x && R[x][y]) return 0;             /* 有元素比 x 大 */
  return 1;
}

int isLeast(int x) {
  for (int y = 0; y < n; y++)
    if (!R[x][y]) return 0;                      /* 有元素不在 x 之上（比 x 小或不可比較） */
  return 1;
}

int isGreatest(int x) {
  for (int y = 0; y < n; y++)
    if (!R[y][x]) return 0;                      /* 有元素不在 x 之下 */
  return 1;
}

/* ---------- 最小上界、最大下界 ---------- */
int lub(int a, int b) {                          /* 沒有就回傳 -1 */
  int ub[N], m = 0;
  for (int x = 0; x < n; x++)
    if (R[a][x] && R[b][x]) ub[m++] = x;         /* x 是 a、b 的共同上界 */
  for (int i = 0; i < m; i++) {
    int ok = 1;
    for (int j = 0; j < m; j++)
      if (!R[ub[i]][ub[j]]) ok = 0;              /* ub[i] 要 ≼ 每一個上界 */
    if (ok) return ub[i];
  }
  return -1;                                     /* 沒有上界，或上界中沒有最小的 */
}

int glb(int a, int b) {                          /* 沒有就回傳 -1 */
  int lb[N], m = 0;
  for (int x = 0; x < n; x++)
    if (R[x][a] && R[x][b]) lb[m++] = x;         /* x 是 a、b 的共同下界 */
  for (int i = 0; i < m; i++) {
    int ok = 1;
    for (int j = 0; j < m; j++)
      if (!R[lb[j]][lb[i]]) ok = 0;              /* 每一個下界都要 ≼ lb[i] */
    if (ok) return lb[i];
  }
  return -1;
}

int isLattice(void) {                            /* 任兩元素都要有 lub 和 glb */
  for (int a = 0; a < n; a++)
    for (int b = a + 1; b < n; b++)
      if (lub(a, b) < 0 || glb(a, b) < 0) return 0;
  return 1;
}

/* ---------- 拓樸排序：每次拿一個還沒輸出的極小元素 ---------- */
void topoSort(int out[]) {
  int done[N] = {0};
  for (int t = 0; t < n; t++) {
    int pick = -1;
    for (int x = 0; x < n && pick < 0; x++) {
      if (done[x]) continue;
      int minimal = 1;
      for (int y = 0; y < n; y++)
        if (!done[y] && y != x && R[y][x]) minimal = 0;  /* 還有比 x 小的沒輸出 */
      if (minimal) pick = x;
    }
    done[pick] = 1;                              /* 偏序沒有環，一定找得到 */
    out[t] = pick;
  }
}

/* 線性延伸（拓樸排序結果）的個數：f[S] = 先輸出集合 S 的排法數 */
long long f[1 << N];
long long countLinearExtensions(void) {
  memset(f, 0, sizeof f);
  f[0] = 1;
  for (int S = 0; S < (1 << n); S++) {
    if (!f[S]) continue;
    for (int x = 0; x < n; x++) {
      if (S >> x & 1) continue;
      int ok = 1;
      for (int y = 0; y < n; y++)
        if (y != x && R[y][x] && !(S >> y & 1)) ok = 0;  /* x 的前面還有元素沒排 */
      if (ok) f[S | 1 << x] += f[S];             /* 下一個排 x */
    }
  }
  return f[(1 << n) - 1];
}

/* ---------- 測試 ---------- */
void divisibility(const int *a, int m) {         /* 建立 (a, |) */
  n = m;
  for (int i = 0; i < n; i++) val[i] = a[i];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) R[i][j] = (a[j] % a[i] == 0);
}

void report(const char *name) {
  int out[N];
  printf("== %s ==\n", name);
  printf("reflexive %d, antisymmetric %d, transitive %d\n", isReflexive(), isAntisymmetric(), isTransitive());
  if (!isPartialOrder()) { printf("not a partial order\n"); return; }
  printf("Hasse edges:");
  int e = 0;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (covers(i, j)) { printf(" %d-%d", val[i], val[j]); e++; }
  printf("  (%d)\nminimal:", e);
  for (int x = 0; x < n; x++) if (isMinimal(x)) printf(" %d", val[x]);
  printf("  maximal:");
  for (int x = 0; x < n; x++) if (isMaximal(x)) printf(" %d", val[x]);
  printf("  least:");
  for (int x = 0; x < n; x++) if (isLeast(x)) printf(" %d", val[x]);
  printf("  greatest:");
  for (int x = 0; x < n; x++) if (isGreatest(x)) printf(" %d", val[x]);
  printf("\nlattice %d, linear extensions %lld\ntopo:", isLattice(), countLinearExtensions());
  topoSort(out);
  for (int t = 0; t < n; t++) printf(" %d", val[out[t]]);
  printf("\n");
}

int main(void) {
  int d12[] = {1, 2, 3, 4, 6, 12};
  divisibility(d12, 6); report("divisors of 12");
  int d24[] = {1, 2, 3, 4, 6, 8, 12, 24};
  divisibility(d24, 8); report("divisors of 24");
  int s29[] = {2, 3, 4, 5, 6, 7, 8, 9};
  divisibility(s29, 8); report("2..9");
  int d36[] = {1, 2, 3, 4, 6, 9, 12, 18, 36};
  divisibility(d36, 9); report("divisors of 36");
  printf("lub(4,6)=%d glb(4,6)=%d\n", val[lub(3, 4)], val[glb(3, 4)]);

  /* 3×3 格子（兩條 3 元鏈的乘積）：線性延伸應為 42 */
  n = 9;
  for (int i = 0; i < 9; i++) {
    val[i] = i;
    for (int j = 0; j < 9; j++) R[i][j] = (i / 3 <= j / 3 && i % 3 <= j % 3);
  }
  report("3x3 grid");

  /* 不反對稱：(1,2)、(2,1) */
  n = 3;
  memset(R, 0, sizeof R);
  for (int i = 0; i < 3; i++) { val[i] = i + 1; R[i][i] = 1; }
  R[0][1] = R[1][0] = 1;
  report("not antisymmetric");
  return 0;
}
