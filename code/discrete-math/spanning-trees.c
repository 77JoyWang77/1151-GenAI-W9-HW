/* spanning-trees.c：樹與生成樹
   - isTree()：連通且邊數 n − 1
   - buildLaplacian() / det() / spanningTreeCount()：Matrix-Tree Theorem
   - countByEnumeration()：暴力列舉 n − 1 條邊，驗算生成樹個數
   - pruferEncode() / pruferDecode()：Prüfer 序列
   - treesWithDegrees()：指定度數的有標號樹個數
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined spanning-trees.c */
#include <stdio.h>
#include <string.h>

#define N 10                                   /* 頂點編號 1..n，n ≤ 9 */
int n;
int g[N][N];                                   /* 相鄰矩陣（簡單圖） */

void clearGraph(int vertices) { n = vertices; memset(g, 0, sizeof g); }
void addEdge(int u, int v) { g[u][v] = g[v][u] = 1; }

/* ---------- 判斷是不是樹 ---------- */
int seen[N];
void dfs(int v) {
  seen[v] = 1;
  for (int u = 1; u <= n; u++)
    if (g[v][u] && !seen[u]) dfs(u);
}

int edgeCount(void) {
  int e = 0;
  for (int u = 1; u <= n; u++)
    for (int v = u + 1; v <= n; v++) e += g[u][v];
  return e;
}

int isTree(void) {                             /* 等價定義：連通 + 邊數 n − 1 */
  if (edgeCount() != n - 1) return 0;
  memset(seen, 0, sizeof seen);
  dfs(1);
  for (int v = 1; v <= n; v++)
    if (!seen[v]) return 0;                    /* 有點走不到：不連通 */
  return 1;
}

/* ---------- Matrix-Tree Theorem ---------- */
long long L[N][N];
void buildLaplacian(void) {                    /* L = D − A */
  for (int u = 1; u <= n; u++) {
    L[u][u] = 0;
    for (int v = 1; v <= n; v++)
      if (v != u) {
        L[u][v] = -g[u][v];                    /* 相鄰就填 −1 */
        L[u][u] += g[u][v];                    /* 對角線累加成度數 */
      }
  }
}

long long det(long long a[N][N], int m) {      /* Bareiss 整數消去：每次除法都整除 */
  long long prev = 1;
  int sign = 1;
  for (int k = 0; k < m - 1; k++) {
    if (a[k][k] == 0) {                        /* 主元是 0：往下找一列交換 */
      int r = k + 1;
      while (r < m && a[r][k] == 0) r++;
      if (r == m) return 0;                    /* 這一行往下全是 0：行列式為 0 */
      for (int j = 0; j < m; j++) { long long t = a[k][j]; a[k][j] = a[r][j]; a[r][j] = t; }
      sign = -sign;                            /* 交換兩列，行列式變號 */
    }
    for (int i = k + 1; i < m; i++) {
      for (int j = k + 1; j < m; j++)
        a[i][j] = (a[k][k] * a[i][j] - a[i][k] * a[k][j]) / prev;
      a[i][k] = 0;
    }
    prev = a[k][k];
  }
  return sign * a[m - 1][m - 1];
}

long long spanningTreeCount(int skip) {        /* 刪掉第 skip 列與第 skip 行，取行列式 */
  long long a[N][N];
  int r = 0;
  if (n == 1) return 1;                        /* 單一頂點：唯一的生成樹就是它自己 */
  buildLaplacian();
  for (int u = 1; u <= n; u++) {
    if (u == skip) continue;
    int c = 0;
    for (int v = 1; v <= n; v++)
      if (v != skip) a[r][c++] = L[u][v];
    r++;
  }
  return det(a, n - 1);
}

/* ---------- 暴力列舉（驗算用） ---------- */
int eu[N * N], ev[N * N], ne;                  /* 邊列表 */
void listEdges(void) {
  ne = 0;
  for (int u = 1; u <= n; u++)
    for (int v = u + 1; v <= n; v++)
      if (g[u][v]) { eu[ne] = u; ev[ne] = v; ne++; }
}

int parent[N];
int findRoot(int x) { while (parent[x] != x) x = parent[x]; return x; }

int isSpanningTree(const int pick[]) {         /* pick 裡是 n − 1 條邊的編號 */
  for (int v = 1; v <= n; v++) parent[v] = v;
  for (int i = 0; i < n - 1; i++) {
    int a = findRoot(eu[pick[i]]), b = findRoot(ev[pick[i]]);
    if (a == b) return 0;                      /* 兩端已經連通：這條邊會成環 */
    parent[a] = b;
  }
  return 1;                                    /* n − 1 條邊都沒成環 ⇒ 是生成樹 */
}

long long countByEnumeration(int pick[], int k, int from) {   /* 從 ne 條邊挑 n − 1 條 */
  if (k == n - 1) return isSpanningTree(pick);
  long long total = 0;
  for (int i = from; i < ne; i++) {
    pick[k] = i;
    total += countByEnumeration(pick, k + 1, i + 1);
  }
  return total;
}

/* ---------- Prüfer 序列 ---------- */
int pruferEncode(int seq[]) {                  /* 回傳長度 n − 2；做完 g 只剩最後一條邊 */
  int deg[N], len = 0;
  for (int v = 1; v <= n; v++) {
    deg[v] = 0;
    for (int u = 1; u <= n; u++) deg[v] += g[v][u];
  }
  for (int step = 0; step < n - 2; step++) {
    int leaf = 1;
    while (deg[leaf] != 1) leaf++;             /* 編號最小的葉子 */
    int nb = 1;
    while (!g[leaf][nb]) nb++;                 /* 葉子唯一的鄰居 */
    seq[len++] = nb;                           /* 記下鄰居，不是葉子本身 */
    g[leaf][nb] = g[nb][leaf] = 0;             /* 拔掉這片葉子 */
    deg[leaf] = 0;
    deg[nb]--;
  }
  return len;
}

void pruferDecode(const int seq[], int len) {  /* 長度 len 的序列 → n = len + 2 個點的樹 */
  int deg[N];
  clearGraph(len + 2);
  for (int v = 1; v <= n; v++) deg[v] = 1;
  for (int i = 0; i < len; i++) deg[seq[i]]++; /* 出現 k 次的點，度數是 k + 1 */
  for (int i = 0; i < len; i++) {
    int leaf = 1;
    while (deg[leaf] != 1) leaf++;             /* 目前編號最小的葉子 */
    addEdge(leaf, seq[i]);
    deg[leaf]--;                               /* 葉子接好了，之後不再出現 */
    deg[seq[i]]--;                             /* seq[i] 少一個待接的位置 */
  }
  int u = 1;
  while (deg[u] != 1) u++;
  int v = u + 1;
  while (deg[v] != 1) v++;
  addEdge(u, v);                               /* 最後剩兩個點，連起來 */
}

/* ---------- 指定度數的樹有幾棵 ---------- */
long long choose(int a, int b) {
  long long c = 1;
  for (int j = 1; j <= b; j++) c = c * (a - b + j) / j;
  return c;
}

long long treesWithDegrees(const int d[], int m) {   /* (m − 2)! / Π (d_i − 1)! */
  int sum = 0, rem = m - 2;
  long long r = 1;
  for (int i = 0; i < m; i++) {
    if (d[i] < 1) return 0;
    sum += d[i];
  }
  if (sum != 2 * (m - 1)) return 0;            /* 度數和必須是 2(n − 1) */
  for (int i = 0; i < m; i++) {
    r *= choose(rem, d[i] - 1);                /* 從剩下的位置挑 d_i − 1 格放頂點 i */
    rem -= d[i] - 1;
  }
  return r;
}

/* ---------- 測試 ---------- */
void complete(int k) {
  clearGraph(k);
  for (int u = 1; u <= k; u++)
    for (int v = u + 1; v <= k; v++) addEdge(u, v);
}

void report(const char *name) {
  int pick[N];
  long long a = spanningTreeCount(n), b = spanningTreeCount(1);
  listEdges();
  long long c = countByEnumeration(pick, 0, 0);
  printf("%-22s n=%d e=%2d  cofactor(n)=%lld cofactor(1)=%lld enum=%lld %s\n",
         name, n, edgeCount(), a, b, c, (a == b && b == c) ? "OK" : "MISMATCH");
}

int main(void) {
  /* 樹的判斷 */
  clearGraph(7);
  addEdge(1, 3); addEdge(2, 3); addEdge(3, 4); addEdge(4, 5); addEdge(4, 6); addEdge(6, 7);
  printf("example tree isTree = %d\n", isTree());
  addEdge(1, 2);
  printf("add edge 1-2 isTree = %d (cycle)\n", isTree());

  /* 生成樹個數 */
  for (int k = 2; k <= 6; k++) { char s[16]; complete(k); sprintf(s, "K%d", k); report(s); }
  clearGraph(7);
  for (int i = 1; i <= 7; i++) addEdge(i, i % 7 + 1);
  report("C7");
  clearGraph(5);
  for (int i = 1; i <= 2; i++) for (int j = 3; j <= 5; j++) addEdge(i, j);
  report("K2,3");
  clearGraph(6);
  for (int i = 1; i <= 3; i++) for (int j = 4; j <= 6; j++) addEdge(i, j);
  report("K3,3");
  complete(4); g[1][2] = g[2][1] = 0;
  report("K4 - e");
  clearGraph(5);
  addEdge(1, 2); addEdge(2, 3); addEdge(3, 1); addEdge(3, 4); addEdge(4, 5); addEdge(5, 3);
  report("bowtie");
  clearGraph(5);
  for (int i = 1; i <= 4; i++) { addEdge(i, i % 4 + 1); addEdge(i, 5); }
  report("wheel W4");
  clearGraph(8);                               /* dumbbell：K3 與 K5 用一條橋相連 */
  for (int u = 1; u <= 3; u++) for (int v = u + 1; v <= 3; v++) addEdge(u, v);
  for (int u = 4; u <= 8; u++) for (int v = u + 1; v <= 8; v++) addEdge(u, v);
  addEdge(3, 4);
  report("dumbbell(3,5)");
  clearGraph(5);                               /* K4 加一點 c 連到相鄰的兩點 */
  complete(4); n = 5; addEdge(5, 1); addEdge(5, 2);
  report("K4 + corner");
  clearGraph(8);                               /* Q3 */
  for (int u = 0; u < 8; u++)
    for (int b = 0; b < 3; b++) { int v = u ^ (1 << b); if (u < v) addEdge(u + 1, v + 1); }
  report("Q3");
  clearGraph(6);                               /* 不連通：兩個三角形 */
  addEdge(1, 2); addEdge(2, 3); addEdge(3, 1); addEdge(4, 5); addEdge(5, 6); addEdge(6, 4);
  report("two triangles");

  /* Prüfer */
  int seq[N], len;
  clearGraph(7);
  addEdge(1, 3); addEdge(2, 3); addEdge(3, 4); addEdge(4, 5); addEdge(4, 6); addEdge(6, 7);
  len = pruferEncode(seq);
  printf("encode:");
  for (int i = 0; i < len; i++) printf(" %d", seq[i]);
  printf("\n");
  pruferDecode(seq, len);
  printf("decode back:");
  for (int u = 1; u <= n; u++) for (int v = u + 1; v <= n; v++) if (g[u][v]) printf(" %d-%d", u, v);
  printf("  isTree=%d\n", isTree());
  int s2[] = {4, 4, 4, 5, 6, 6};
  pruferDecode(s2, 6);
  printf("decode 4 4 4 5 6 6:");
  for (int u = 1; u <= n; u++) for (int v = u + 1; v <= n; v++) if (g[u][v]) printf(" %d-%d", u, v);
  printf("\n");

  /* 指定度數 */
  int d1[] = {1, 3, 1, 3, 2, 1, 1, 3, 1, 3};
  int d2[] = {1, 3, 1, 3, 2, 1, 1, 3, 1, 2};
  int d3[] = {1, 3, 1, 3, 1, 1, 1, 3, 1, 3};
  printf("degrees sum19 -> %lld, one 3->2 -> %lld, the 2->1 -> %lld\n",
         treesWithDegrees(d1, 10), treesWithDegrees(d2, 10), treesWithDegrees(d3, 10));
  int star[] = {6, 1, 1, 1, 1, 1, 1};
  printf("star on 7 vertices -> %lld\n", treesWithDegrees(star, 7));
  return 0;
}
