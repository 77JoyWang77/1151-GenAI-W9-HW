/* clustering.c — Clustering 分群演算法
 * 1. k-means（Lloyd 演算法）：指派、更新輪流做到沒有點換群；初始化可選前 k 點或 k-means++
 * 2. 凝聚式階層分群：single / complete / average linkage
 * 3. single-linkage k 群 = Kruskal 加邊到剩 k 個元件就停（max-spacing k-clustering）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined clustering.c -lm
 */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

#define MAXN 32

typedef struct { double x, y; } Point;

double dist2(Point a, Point b) {             /* 距離平方：比大小不用開根號 */
  double dx = a.x - b.x, dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/* ---------- k-means ---------- */

int assignStep(const Point p[], int n, const Point c[], int k, int label[]) {
  int changed = 0;
  for (int i = 0; i < n; i++) {
    int best = 0;
    for (int j = 1; j < k; j++)
      if (dist2(p[i], c[j]) < dist2(p[i], c[best])) best = j;   /* 平手留給編號小的中心 */
    if (label[i] != best) { label[i] = best; changed++; }
  }
  return changed;                            /* 這一輪有幾個點換群 */
}

void updateStep(const Point p[], int n, Point c[], int k, const int label[]) {
  for (int j = 0; j < k; j++) {
    double sx = 0, sy = 0;
    int cnt = 0;
    for (int i = 0; i < n; i++)
      if (label[i] == j) { sx += p[i].x; sy += p[i].y; cnt++; }
    if (cnt > 0) { c[j].x = sx / cnt; c[j].y = sy / cnt; }   /* 中心移到成員平均；空群留在原地 */
  }
}

double sse(const Point p[], int n, const Point c[], const int label[]) {
  double s = 0;
  for (int i = 0; i < n; i++) s += dist2(p[i], c[label[i]]);
  return s;                                  /* 目標函數：每點到所屬中心的距離平方和 */
}

void initPlusPlus(const Point p[], int n, Point c[], int k) {
  double d[MAXN];
  c[0] = p[rand() % n];                      /* 第一個中心：均勻隨機挑一個點 */
  for (int j = 1; j < k; j++) {
    double total = 0;
    for (int i = 0; i < n; i++) {
      d[i] = dist2(p[i], c[0]);
      for (int t = 1; t < j; t++)
        if (dist2(p[i], c[t]) < d[i]) d[i] = dist2(p[i], c[t]);
      total += d[i];                         /* d[i] = D(x)^2：到最近的已選中心的距離平方 */
    }
    double r = (double)rand() / RAND_MAX * total;
    int pick = n - 1;
    for (int i = 0; i < n; i++) {
      if (d[i] > 0 && r <= d[i]) { pick = i; break; }   /* 被挑中的機率 = D(x)^2 / total */
      r -= d[i];
    }
    c[j] = p[pick];
  }
}

int kmeans(const Point p[], int n, Point c[], int k, int label[], int usePP, int maxIter) {
  if (usePP) initPlusPlus(p, n, c, k);
  else for (int j = 0; j < k; j++) c[j] = p[j];         /* 預設：前 k 個點當初始中心 */
  for (int i = 0; i < n; i++) label[i] = -1;
  for (int it = 1; it <= maxIter; it++) {
    if (assignStep(p, n, c, k, label) == 0) return it;  /* 沒有點換群：收斂 */
    updateStep(p, n, c, k, label);
  }
  return maxIter;
}

/* ---------- 凝聚式階層分群 ---------- */

enum { SINGLE, COMPLETE, AVERAGE };

void agglomerative(double D[][MAXN], int n, int k, int linkage, int label[]) {
  int alive[MAXN], size[MAXN];
  for (int i = 0; i < n; i++) { alive[i] = 1; size[i] = 1; label[i] = i; }
  for (int groups = n; groups > k; groups--) {
    int a = -1, b = -1;
    for (int i = 0; i < n; i++)              /* 找距離最近的一對群：O(n^2) */
      for (int j = i + 1; j < n; j++)
        if (alive[i] && alive[j] && (a < 0 || D[i][j] < D[a][b])) { a = i; b = j; }
    printf("    合併群 %c 與群 %c，距離 %.2f\n", 'a' + a, 'a' + b, D[a][b]);
    for (int t = 0; t < n; t++) {            /* 更新新群（編號 a）到其他群 t 的距離 */
      if (!alive[t] || t == a || t == b) continue;
      double d;
      if (linkage == SINGLE) d = fmin(D[a][t], D[b][t]);          /* 最近的一對 */
      else if (linkage == COMPLETE) d = fmax(D[a][t], D[b][t]);   /* 最遠的一對 */
      else d = (size[a] * D[a][t] + size[b] * D[b][t]) / (size[a] + size[b]);   /* 所有配對的平均 */
      D[a][t] = D[t][a] = d;
    }
    size[a] += size[b];
    alive[b] = 0;
    for (int i = 0; i < n; i++)
      if (label[i] == b) label[i] = a;       /* b 的成員併入 a */
  }
}

/* ---------- Kruskal 停在 k 群 ---------- */

typedef struct { int u, v; double w; } Edge;
int parent[MAXN];

int find(int x) {
  return parent[x] == x ? x : (parent[x] = find(parent[x]));   /* 路徑壓縮 */
}

int cmpEdge(const void *a, const void *b) {
  double d = ((const Edge *)a)->w - ((const Edge *)b)->w;
  return (d > 0) - (d < 0);
}

double kClustering(const Point p[], int n, int k, int label[]) {
  static Edge e[MAXN * MAXN];
  int m = 0, groups = n;
  double spacing = 0;
  for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
      e[m++] = (Edge){ i, j, sqrt(dist2(p[i], p[j])) };
  qsort(e, m, sizeof(Edge), cmpEdge);        /* 所有點對的距離由小到大 */
  for (int i = 0; i < n; i++) parent[i] = i;
  for (int t = 0; t < m; t++) {
    int ru = find(e[t].u), rv = find(e[t].v);
    if (ru == rv) continue;                  /* 已在同一群：加了會成環，跳過 */
    if (groups == k) { spacing = e[t].w; break; }   /* 已剩 k 群：這條就是群間最短距離 */
    parent[ru] = rv;                         /* 合併兩群 */
    groups--;
  }
  for (int i = 0; i < n; i++) label[i] = find(i);
  return spacing;
}

/* ---------- 測試 ---------- */

static void printKmeans(const char *title, const Point p[], int n, int k, int usePP) {
  Point c[MAXN];
  int label[MAXN];
  int it = kmeans(p, n, c, k, label, usePP, 50);
  printf("%s：第 %d 輪收斂，SSE = %.2f\n", title, it, sse(p, n, c, label));
  for (int j = 0; j < k; j++) {
    printf("  C%d = (%.2f, %.2f)：", j + 1, c[j].x, c[j].y);
    for (int i = 0; i < n; i++)
      if (label[i] == j) printf(" (%g,%g)", p[i].x, p[i].y);
    printf("\n");
  }
}

int main(void) {
  /* 三團：前 3 點兩點在左下團、一點在右下團，跑 5 輪才分對 */
  Point blobs[] = { {3, 3}, {5, 2}, {22, 3}, {6, 5}, {4, 6}, {25, 2}, {26, 5},
                    {23, 6}, {12, 13}, {15, 12}, {16, 15}, {13, 16} };
  printKmeans("三團（前 3 點當初始中心）", blobs, 12, 3, 0);
  /* 同樣 12 點換個順序：初始中心兩個在左下團，停在 SSE 450 的局部最佳 */
  Point blobsBad[] = { {3, 3}, {5, 2}, {12, 13}, {6, 5}, {4, 6}, {22, 3}, {25, 2},
                       {26, 5}, {23, 6}, {15, 12}, {16, 15}, {13, 16} };
  printKmeans("三團（壞的初始）", blobsBad, 12, 3, 0);
  /* 1 維：局部最佳 SSE 196，比 {1..10},{25} 的 77.5 差 */
  Point line[] = { {1, 0}, {2, 0}, {3, 0}, {8, 0}, {9, 0}, {10, 0}, {25, 0} };
  printKmeans("1 維 7 點", line, 7, 2, 0);

  /* 壞的初始：前兩點一上一下，會停在上下切的局部最佳 */
  Point bad[] = { {3, 3}, {4, 14}, {5, 4}, {3, 15}, {26, 3}, {28, 4}, {27, 14}, {25, 15} };
  printKmeans("壞的初始（上下切）", bad, 8, 2, 0);
  Point good[] = { {3, 3}, {26, 3}, {5, 4}, {3, 15}, {4, 14}, {28, 4}, {27, 14}, {25, 15} };
  printKmeans("好的初始（左右切）", good, 8, 2, 0);

  srand(7);
  printKmeans("k-means++ 初始化", bad, 8, 2, 1);

  /* 空群：中心留在原地 */
  Point dup[] = { {0, 0}, {1, 0}, {10, 0}, {11, 0} };
  printKmeans("k = 4（每點一群）", dup, 4, 4, 0);

  /* 階層式分群：5 個點的距離矩陣 */
  double D0[5][5] = { {0, 3, 2, 5, 1}, {3, 0, 4, 6, 8}, {2, 4, 0, 10, 9},
                      {5, 6, 10, 0, 7}, {1, 8, 9, 7, 0} };
  const char *name[] = { "single", "complete", "average" };
  for (int L = SINGLE; L <= AVERAGE; L++) {
    double D[MAXN][MAXN];
    int label[MAXN];
    for (int i = 0; i < 5; i++)
      for (int j = 0; j < 5; j++) D[i][j] = D0[i][j];
    printf("%s linkage：\n", name[L]);
    agglomerative(D, 5, 1, L, label);
    for (int i = 0; i < 5; i++)
      for (int j = 0; j < 5; j++) D[i][j] = D0[i][j];
    agglomerative(D, 5, 2, L, label);
    printf("  分成 2 群：");
    for (int i = 0; i < 5; i++) printf(" %c→%c", 'a' + i, 'a' + label[i]);
    printf("\n");
  }

  /* Kruskal 停在 k 群 */
  Point pts[] = { {2, 2}, {4, 3}, {3, 5}, {9, 4}, {11, 5}, {10, 2}, {17, 9}, {19, 8} };
  for (int k = 1; k <= 4; k++) {
    int label[MAXN];
    double s = kClustering(pts, 8, k, label);
    printf("Kruskal k = %d：spacing = %.3f，", k, s);
    for (int i = 0; i < 8; i++) printf(" %d", label[i]);
    printf("\n");
  }
  return 0;
}
