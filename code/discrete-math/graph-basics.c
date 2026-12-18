/* Graph Terminology, Representation and Isomorphism（圖的術語、表示與同構）
 * 握手定理、Havel–Hakimi、二分圖判定、A^k 數走法、同構檢查
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined graph-basics.c
 */
#include <stdio.h>
#include <string.h>

#define N 8
int g[N][N];                                   /* 相鄰矩陣：g[u][v] = u、v 之間的邊數 */
int n;                                         /* 頂點數，編號 0..n-1 */

void addEdge(int u, int v) {
  g[u][v]++;
  if (u != v) g[v][u]++;                       /* 無向圖：對稱；迴圈只記一次 */
}

int degree(int v) {
  int d = 0;
  for (int u = 0; u < n; u++) d += g[v][u];
  return d + g[v][v];                          /* 迴圈（loop）貢獻 2 度，對角線再加一次 */
}

int edgeCount(void) {
  int sum = 0;
  for (int v = 0; v < n; v++) sum += degree(v);
  return sum / 2;                              /* 握手定理：度數和 = 2|E| */
}

/* ---------- Havel–Hakimi：度數序列能不能是簡單圖 ---------- */
void sortDesc(int d[], int len) {              /* 插入排序，由大到小 */
  for (int i = 1; i < len; i++) {
    int x = d[i], j = i - 1;
    while (j >= 0 && d[j] < x) { d[j + 1] = d[j]; j--; }
    d[j + 1] = x;
  }
}

int havelHakimi(int d[], int len) {            /* 會改動 d；回傳 1 = graphic */
  while (1) {
    sortDesc(d, len);
    if (d[0] == 0) return 1;                   /* 全部歸零：成功 */
    int k = d[0];
    if (k > len - 1) return 0;                 /* 後面不夠 k 個點可以連 */
    d[0] = 0;
    for (int i = 1; i <= k; i++)
      if (--d[i] < 0) return 0;                /* 減成負數：不可能 */
  }
}

/* ---------- 二分圖判定：BFS 兩色著色 ---------- */
int color[N];

int isBipartite(void) {
  int q[N], head, tail;
  for (int v = 0; v < n; v++) color[v] = -1;
  for (int s = 0; s < n; s++) {
    if (color[s] != -1) continue;              /* 每個連通分量各做一次 */
    color[s] = 0; head = tail = 0; q[tail++] = s;
    while (head < tail) {
      int v = q[head++];
      for (int u = 0; u < n; u++) {
        if (!g[v][u]) continue;
        if (color[u] == -1) { color[u] = 1 - color[v]; q[tail++] = u; }
        else if (color[u] == color[v]) return 0;   /* 同色相鄰：有奇圈 */
      }
    }
  }
  return 1;
}

/* ---------- 相鄰矩陣的次方：A^k[i][j] = 長度 k 的走法數 ---------- */
void matMul(int a[N][N], int b[N][N], int c[N][N]) {
  int t[N][N];
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      t[i][j] = 0;
      for (int m = 0; m < n; m++) t[i][j] += a[i][m] * b[m][j];
    }
  memcpy(c, t, sizeof t);
}

void walks(int k, int out[N][N]) {             /* out = A^k，k >= 1 */
  memcpy(out, g, sizeof g);
  for (int s = 2; s <= k; s++) matMul(out, g, out);
}

/* ---------- 同構：先比不變量，再回溯搜尋對應 ---------- */
int h[N][N];                                   /* 第二張圖（簡單圖），頂點數同為 n */
int f[N], usedH[N];                            /* f[v] = G 的 v 對到 H 的哪個點 */

int degH(int v) {
  int d = 0;
  for (int u = 0; u < n; u++) d += h[v][u];
  return d;
}

int sameDegreeSeq(void) {
  int a[N], b[N];
  for (int v = 0; v < n; v++) { a[v] = degree(v); b[v] = degH(v); }
  sortDesc(a, n); sortDesc(b, n);
  return memcmp(a, b, n * sizeof(int)) == 0;
}

int extend(int k) {                            /* f[0..k-1] 已決定，現在決定 f[k] */
  if (k == n) return 1;
  for (int x = 0; x < n; x++) {
    if (usedH[x] || degree(k) != degH(x)) continue;   /* 度數不同不可能對應 */
    int ok = 1;
    for (int j = 0; j < k && ok; j++)
      if (g[k][j] != h[x][f[j]]) ok = 0;       /* 相鄰關係要完全保持 */
    if (!ok) continue;
    f[k] = x; usedH[x] = 1;
    if (extend(k + 1)) return 1;
    usedH[x] = 0;                              /* 退回，試下一個 */
  }
  return 0;
}

int isomorphic(void) {
  if (!sameDegreeSeq()) return 0;              /* 不變量不同：直接不同構 */
  memset(usedH, 0, sizeof usedH);
  return extend(0);
}

/* ---------- 測試 ---------- */
void clearG(int size) { n = size; memset(g, 0, sizeof g); memset(h, 0, sizeof h); }
void addH(int u, int v) { h[u][v] = h[v][u] = 1; }

int main(void) {
  /* 1. 偽圖：0-1 兩條重邊、1 有迴圈、1-2 */
  clearG(3);
  addEdge(0, 1); addEdge(0, 1); addEdge(1, 1); addEdge(1, 2);
  printf("deg: %d %d %d, |E| = %d\n", degree(0), degree(1), degree(2), edgeCount());

  /* 2. Havel–Hakimi */
  int s1[] = {3, 3, 2, 2, 2, 2}, s2[] = {5, 4, 3, 2, 1, 0}, s3[] = {4, 4, 3, 3, 2, 2}, s4[] = {5, 5, 4, 3, 2, 1};
  printf("HH: %d %d %d %d\n", havelHakimi(s1, 6), havelHakimi(s2, 6), havelHakimi(s3, 6), havelHakimi(s4, 6));

  /* 3. 二分圖：C6 是、C5 不是 */
  clearG(6);
  for (int i = 0; i < 6; i++) addEdge(i, (i + 1) % 6);
  int b6 = isBipartite();
  clearG(5);
  for (int i = 0; i < 5; i++) addEdge(i, (i + 1) % 5);
  printf("bipartite C6 = %d, C5 = %d\n", b6, isBipartite());

  /* 4. A^k：K4 去掉 1-3 這條邊 */
  int A[N][N];
  clearG(4);
  addEdge(0, 1); addEdge(0, 2); addEdge(0, 3); addEdge(1, 2); addEdge(2, 3);
  walks(2, A);
  printf("A^2[0][0] = %d, A^2[1][3] = %d\n", A[0][0], A[1][3]);
  walks(3, A);
  printf("A^3[0][1] = %d, trace/6 = %d\n", A[0][1], (A[0][0] + A[1][1] + A[2][2] + A[3][3]) / 6);

  /* 5. 同構：C6 與兩個三角形，度數序列相同但不同構 */
  clearG(6);
  for (int i = 0; i < 6; i++) addEdge(i, (i + 1) % 6);
  addH(0, 1); addH(1, 2); addH(2, 0); addH(3, 4); addH(4, 5); addH(5, 3);
  printf("C6 ~ 2K3 ? %d\n", isomorphic());
  /* 路徑 0-1-2-3 與 打亂編號的路徑 2-0-3-1 */
  clearG(4);
  addEdge(0, 1); addEdge(1, 2); addEdge(2, 3);
  addH(2, 0); addH(0, 3); addH(3, 1);
  int iso = isomorphic();
  printf("P4 ~ P4' ? %d  f = %d %d %d %d\n", iso, f[0], f[1], f[2], f[3]);
  return 0;
}
