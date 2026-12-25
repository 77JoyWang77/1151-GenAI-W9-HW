/* Shortest Path 最短路徑（資料結構版）
 * - dijkstra()：相鄰矩陣版，O(n^2)，記錄 dist[] 與 pred[]
 * - printPath()：用 pred[] 還原路徑
 * - bellmanFord()：邊列表版，可處理負邊、偵測負環
 * - floyd()：所有點對最短路徑，A^k 矩陣，O(n^3)
 * - closure()：Warshall 遞移閉包 A+ 與 A*
 * - bfsShortest()：無權圖用 BFS
 * - dagShortest()：DAG 依拓撲順序 relax
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined shortest-path.c
 */
#include <stdio.h>

#define MAXV 10
#define INF 1000000000                   /* 代表沒有邊；比較前先檢查，避免相加溢位 */

int n;                                   /* 頂點數 */
int cost[MAXV][MAXV];                    /* 相鄰矩陣：cost[i][i] = 0，沒有邊是 INF */
int dist[MAXV], pred[MAXV], found[MAXV];

void initGraph(int nv) {
  n = nv;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) cost[i][j] = (i == j) ? 0 : INF;
}

void addEdge(int u, int v, int w) { cost[u][v] = w; }  /* 有向邊 u -> v */

/* 在 S 外（found[] == 0）找 dist 最小的頂點；同分取編號小的；都到不了回傳 -1 */
int choose(void) {
  int u = -1;
  for (int w = 0; w < n; w++)
    if (!found[w] && dist[w] < INF && (u == -1 || dist[w] < dist[u])) u = w;
  return u;
}

void dijkstra(int s) {
  for (int i = 0; i < n; i++) {
    dist[i] = cost[s][i];                /* 一開始只能直接走一條邊 */
    pred[i] = (i != s && cost[s][i] < INF) ? s : -1;
    found[i] = 0;
  }
  found[s] = 1;                          /* 起點先放進 S */
  for (int i = 0; i < n - 1; i++) {
    int u = choose();                    /* S 外 dist 最小的頂點：O(n) */
    if (u == -1) break;                  /* 剩下的頂點都到不了 */
    found[u] = 1;                        /* dist[u] 確定，u 加入 S */
    for (int w = 0; w < n; w++)          /* 掃 u 那一列，relax u 的出邊：O(n) */
      if (!found[w] && cost[u][w] < INF && dist[u] + cost[u][w] < dist[w]) {
        dist[w] = dist[u] + cost[u][w];
        pred[w] = u;                     /* 記下是從 u 走過來的 */
      }
  }
}

/* 沿 pred[] 從終點倒推回起點，遞迴到底再印，順序就是正的 */
void printPath(int s, int t) {
  if (t == s) { printf("%d", s); return; }
  if (pred[t] == -1) { printf("（到不了）"); return; }
  printPath(s, pred[t]);
  printf(" -> %d", t);
}

/* Bellman-Ford：邊列表 eu[k] -> ev[k]，權重 ew[k]；回傳 0 表示有負環 */
int eu[64], ev[64], ew[64], m;
int bellmanFord(int s) {
  for (int i = 0; i < n; i++) { dist[i] = INF; pred[i] = -1; }
  dist[s] = 0;
  for (int r = 1; r <= n - 1; r++)       /* n-1 輪，每輪 relax 所有邊 */
    for (int k = 0; k < m; k++)
      if (dist[eu[k]] < INF && dist[eu[k]] + ew[k] < dist[ev[k]]) {
        dist[ev[k]] = dist[eu[k]] + ew[k];
        pred[ev[k]] = eu[k];
      }
  for (int k = 0; k < m; k++)            /* 第 n 輪還能變小：有負環 */
    if (dist[eu[k]] < INF && dist[eu[k]] + ew[k] < dist[ev[k]]) return 0;
  return 1;
}

int a[MAXV][MAXV], p[MAXV][MAXV];        /* a：距離矩陣 A^k；p[i][j]：i 到 j 路徑上 j 的前一站 */

void floyd(void) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      a[i][j] = cost[i][j];              /* A^-1：只能直接走一條邊 */
      p[i][j] = (i != j && cost[i][j] < INF) ? i : -1;
    }
  for (int k = 0; k < n; k++)            /* 第 k 輪：允許經過 0..k 當中繼點 */
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++)
        if (a[i][k] < INF && a[k][j] < INF && a[i][k] + a[k][j] < a[i][j]) {
          a[i][j] = a[i][k] + a[k][j];   /* 經過 k 比較短 */
          p[i][j] = p[k][j];             /* j 的前一站改成 k 到 j 那段的前一站 */
        }
}

void printPathFW(int i, int j) {
  if (i == j) { printf("%d", i); return; }
  if (p[i][j] == -1) { printf("（到不了）"); return; }
  printPathFW(i, p[i][j]);
  printf(" -> %d", j);
}

int adj[MAXV][MAXV], t[MAXV][MAXV];      /* adj：0/1 相鄰矩陣（對角線 0）；t：閉包 */

/* star = 0 求 A+（遞移閉包），star = 1 求 A*（反身遞移閉包） */
void closure(int star) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) t[i][j] = adj[i][j];
  for (int k = 0; k < n; k++)
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++)
        t[i][j] = t[i][j] || (t[i][k] && t[k][j]);  /* i 到得了 k、k 到得了 j */
  if (star)
    for (int i = 0; i < n; i++) t[i][i] = 1;        /* A* 再加上長度 0 的路徑 */
}

/* 無權圖：BFS 第一次碰到 v 時的層數就是最短邊數 */
void bfsShortest(int s) {
  int q[MAXV], front = 0, rear = 0;
  for (int i = 0; i < n; i++) { dist[i] = INF; pred[i] = -1; }
  dist[s] = 0;
  q[rear++] = s;
  while (front < rear) {
    int u = q[front++];
    for (int v = 0; v < n; v++)
      if (u != v && cost[u][v] < INF && dist[v] == INF) {  /* 第一次碰到才設定 */
        dist[v] = dist[u] + 1;
        pred[v] = u;
        q[rear++] = v;
      }
  }
}

/* DAG：先求拓撲順序（Kahn，in-degree 為 0 的先出），再依序 relax 出邊；負邊也可以 */
int dagShortest(int s) {
  int indeg[MAXV] = {0}, order[MAXV], cnt = 0, q[MAXV], front = 0, rear = 0;
  for (int u = 0; u < n; u++)
    for (int v = 0; v < n; v++)
      if (u != v && cost[u][v] < INF) indeg[v]++;
  for (int v = 0; v < n; v++) if (indeg[v] == 0) q[rear++] = v;
  while (front < rear) {
    int u = q[front++];
    order[cnt++] = u;
    for (int v = 0; v < n; v++)
      if (u != v && cost[u][v] < INF && --indeg[v] == 0) q[rear++] = v;
  }
  if (cnt < n) return 0;                 /* 有環，不是 DAG */
  for (int i = 0; i < n; i++) { dist[i] = INF; pred[i] = -1; }
  dist[s] = 0;
  for (int k = 0; k < n; k++) {          /* 照拓撲順序，每個頂點只處理一次 */
    int u = order[k];
    if (dist[u] == INF) continue;        /* 排在起點前面或到不了 */
    for (int v = 0; v < n; v++)
      if (u != v && cost[u][v] < INF && dist[u] + cost[u][v] < dist[v]) {
        dist[v] = dist[u] + cost[u][v];
        pred[v] = u;
      }
  }
  return 1;
}

static void printDist(const char *tag) {
  printf("%s", tag);
  for (int i = 0; i < n; i++) {
    if (dist[i] >= INF) printf(" ∞");
    else printf(" %d", dist[i]);
  }
  printf("\n");
}

static void printMatrix(int mat[MAXV][MAXV]) {
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) {
      if (mat[i][j] >= INF) printf("   ∞");
      else printf("%4d", mat[i][j]);
    }
    printf("\n");
  }
}

int main(void) {
  /* 範例圖 G1：6 個頂點的有向圖 */
  initGraph(6);
  addEdge(0, 1, 7); addEdge(0, 2, 2); addEdge(2, 1, 3); addEdge(1, 3, 2);
  addEdge(2, 3, 8); addEdge(2, 4, 6); addEdge(4, 3, 1); addEdge(3, 5, 3);
  addEdge(4, 5, 7); addEdge(5, 1, 1);
  dijkstra(0);
  printDist("Dijkstra dist:");
  printf("pred:");
  for (int i = 0; i < n; i++) printf(" %d", pred[i]);
  printf("\n");
  for (int v = 1; v < n; v++) { printf("0 到 %d：", v); printPath(0, v); printf("\n"); }

  bfsShortest(0);
  printDist("BFS 邊數:");

  /* 同一張圖用 Bellman-Ford 驗算 */
  m = 0;
  for (int u = 0; u < n; u++)
    for (int v = 0; v < n; v++)
      if (u != v && cost[u][v] < INF) { eu[m] = u; ev[m] = v; ew[m] = cost[u][v]; m++; }
  printf("Bellman-Ford 無負環：%d\n", bellmanFord(0));
  printDist("BF dist:");

  /* Floyd 範例 G2：4 個頂點 */
  initGraph(4);
  addEdge(0, 2, 8); addEdge(0, 3, 7); addEdge(1, 0, 1); addEdge(1, 2, 5);
  addEdge(2, 0, 4); addEdge(2, 3, 1); addEdge(3, 1, 5);
  floyd();
  printf("Floyd A^3:\n");
  printMatrix(a);
  printf("0 到 1：");
  printPathFW(0, 1);
  printf("\n");

  /* 遞移閉包：0->1, 1->2, 2->3, 3->1, 3->4 */
  initGraph(5);
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) adj[i][j] = 0;
  adj[0][1] = adj[1][2] = adj[2][3] = adj[3][1] = adj[3][4] = 1;
  closure(0);
  printf("A+:\n");
  printMatrix(t);
  closure(1);
  printf("A*:\n");
  printMatrix(t);

  /* DAG（含負邊）：0->1 4, 0->2 2, 2->1 -3, 1->3 2, 2->3 6, 3->4 1, 1->4 7 */
  initGraph(5);
  addEdge(0, 1, 4); addEdge(0, 2, 2); addEdge(2, 1, -3); addEdge(1, 3, 2);
  addEdge(2, 3, 6); addEdge(3, 4, 1); addEdge(1, 4, 7);
  printf("DAG：%d\n", dagShortest(0));
  printDist("DAG dist:");
  return 0;
}
