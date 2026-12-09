/* Dijkstra 演算法：單源最短路徑（邊權必須 >= 0）
 * 陣列版 O(V^2)、binary heap 版 O((V+E) log V)、印出路徑、數最短路徑條數
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined dijkstra.c
 */
#include <stdio.h>

#define MAXV 64
#define MAXE 512
#define INF 1000000000

int n;                    /* 頂點數 */
int w[MAXV][MAXV];        /* 相鄰矩陣：w[u][v] = INF 表示沒有邊 */
int d[MAXV];              /* d[v]：目前找到 s 到 v 的距離 */
int pi[MAXV];             /* pi[v]：路徑上 v 的前一個頂點，-1 表示沒有 */
int done[MAXV];           /* done[v] = 1：v 已在集合 S 裡，d[v] 確定 */
int order[MAXV], cntOrder; /* 取出（加入 S）的順序 */
const char *name = "SABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!";

void initGraph(int N) {
  n = N;
  for (int u = 0; u < n; u++)
    for (int v = 0; v < n; v++) w[u][v] = INF;
}

/* ---------- 陣列版：每次掃一遍找 d 最小，O(V^2) ---------- */
void dijkstra(int s) {
  for (int v = 0; v < n; v++) {
    d[v] = INF;
    pi[v] = -1;
    done[v] = 0;
  }
  d[s] = 0;
  cntOrder = 0;
  for (int k = 0; k < n; k++) {
    int u = -1;
    for (int v = 0; v < n; v++)            /* 在 S 外找 d 最小的頂點（平手取編號小的） */
      if (!done[v] && d[v] != INF && (u == -1 || d[v] < d[u])) u = v;
    if (u == -1) break;                    /* 剩下的頂點都走不到 */
    done[u] = 1;                           /* u 加入 S：d[u] 就是最短距離 */
    order[cntOrder++] = u;
    for (int v = 0; v < n; v++)            /* relax u 的每一條出邊 */
      if (w[u][v] != INF && !done[v] && d[u] + w[u][v] < d[v]) {
        d[v] = d[u] + w[u][v];
        pi[v] = u;
      }
  }
}

/* ---------- binary heap 版：相鄰串列 + 可 decrease-key 的 min-heap ---------- */
int head[MAXV], nxt[MAXE], to[MAXE], wt[MAXE], m;   /* 相鄰串列（用陣列存） */
int heap[MAXV], hsize;    /* heap[1..hsize] 存頂點，依 d 排成 min-heap */
int where[MAXV];          /* where[v]：v 在 heap 裡的位置，0 表示不在 heap 裡 */

void initList(int N) {
  n = N;
  m = 0;
  for (int v = 0; v < n; v++) head[v] = -1;
}

void addEdge(int u, int v, int c) {
  to[m] = v; wt[m] = c; nxt[m] = head[u]; head[u] = m++;
}

void swapNode(int i, int j) {
  int t = heap[i]; heap[i] = heap[j]; heap[j] = t;
  where[heap[i]] = i;
  where[heap[j]] = j;
}

void siftUp(int i) {                       /* 比父節點小就往上換 */
  while (i > 1 && d[heap[i]] < d[heap[i / 2]]) {
    swapNode(i, i / 2);
    i /= 2;
  }
}

void siftDown(int i) {                     /* 比較小的孩子大就往下換 */
  for (;;) {
    int c = 2 * i;
    if (c > hsize) break;
    if (c + 1 <= hsize && d[heap[c + 1]] < d[heap[c]]) c++;
    if (d[heap[c]] >= d[heap[i]]) break;
    swapNode(i, c);
    i = c;
  }
}

void heapInsert(int v) {                   /* O(log V) */
  heap[++hsize] = v;
  where[v] = hsize;
  siftUp(hsize);
}

int extractMin(void) {                     /* O(log V)：取根，最後一個補上來往下沉 */
  int u = heap[1];
  swapNode(1, hsize);
  hsize--;
  where[u] = 0;
  if (hsize > 0) siftDown(1);
  return u;
}

void decreaseKey(int v) {                  /* d[v] 剛變小：只可能往上浮，O(log V) */
  siftUp(where[v]);
}

void dijkstraHeap(int s) {
  for (int v = 0; v < n; v++) {
    d[v] = INF;
    pi[v] = -1;
    done[v] = 0;
    where[v] = 0;
  }
  hsize = 0;
  cntOrder = 0;
  d[s] = 0;
  heapInsert(s);
  while (hsize > 0) {
    int u = extractMin();                  /* 共 V 次 */
    done[u] = 1;
    order[cntOrder++] = u;
    for (int e = head[u]; e != -1; e = nxt[e]) {   /* 每條邊只看一次：共 E 次 */
      int v = to[e];
      if (!done[v] && d[u] + wt[e] < d[v]) {
        d[v] = d[u] + wt[e];
        pi[v] = u;
        if (where[v] == 0) heapInsert(v);  /* 第一次發現 v：放進 heap */
        else decreaseKey(v);               /* 已在 heap 裡：往上調整 */
      }
    }
  }
}

/* ---------- 印出路徑：沿 pi 走回 s，遞迴倒過來印 ---------- */
void printPath(int s, int v) {
  if (v == s) {
    printf("%c", name[s]);
  } else if (pi[v] == -1) {
    printf("（走不到）");
  } else {
    printPath(s, pi[v]);
    printf(" -> %c", name[v]);
  }
}

/* ---------- 最短路徑條數（邊權必須 > 0）：依取出順序，cnt[v] 累加所有「剛好等長」的前一點 ---------- */
long long cnt[MAXV];
void countPaths(int s) {
  dijkstra(s);                             /* 先求 d 與取出順序 */
  for (int v = 0; v < n; v++) cnt[v] = 0;
  cnt[s] = 1;
  for (int k = 0; k < cntOrder; k++) {     /* 依 d 由小到大處理 */
    int u = order[k];
    for (int v = 0; v < n; v++)
      if (w[u][v] != INF && d[u] + w[u][v] == d[v])
        cnt[v] += cnt[u];                  /* 經過 u 的最短路徑也到得了 v */
  }
}

/* ---------- 測試 ---------- */
void show(const char *title) {
  printf("%s\n  取出順序：", title);
  for (int k = 0; k < cntOrder; k++) printf("%c ", name[order[k]]);
  printf("\n");
  for (int v = 0; v < n; v++) {
    printf("  %c: d = ", name[v]);
    if (d[v] == INF) printf("INF");
    else printf("%d", d[v]);
    printf("  path = ");
    printPath(0, v);
    printf("\n");
  }
}

void loadMatrix(int N, int E, const int a[][3], int undirected) {
  initGraph(N);
  for (int k = 0; k < E; k++) {
    w[a[k][0]][a[k][1]] = a[k][2];
    if (undirected) w[a[k][1]][a[k][0]] = a[k][2];
  }
}

void loadList(int N, int E, const int a[][3], int undirected) {
  initList(N);
  for (int k = 0; k < E; k++) {
    addEdge(a[k][0], a[k][1], a[k][2]);
    if (undirected) addEdge(a[k][1], a[k][0], a[k][2]);
  }
}

int main(void) {
  /* 頁面的追蹤例子：S=0, A=1, B=2, C=3, D=4, E=5 */
  const int g1[][3] = {{0,1,10},{0,2,3},{0,3,8},{2,1,4},{2,3,2},{1,4,2},{3,4,7},{3,5,4},{4,5,1},{2,5,9}};
  loadMatrix(6, 10, g1, 0);
  dijkstra(0);
  show("[陣列版] 頁面例子");
  int dArr[MAXV];
  for (int v = 0; v < n; v++) dArr[v] = d[v];
  loadList(6, 10, g1, 0);
  dijkstraHeap(0);
  show("[heap 版] 頁面例子");
  int same = 1;
  for (int v = 0; v < n; v++) if (d[v] != dArr[v]) same = 0;
  printf("  兩種實作的 d 相同：%s\n", same ? "是" : "否");

  /* 負邊反例：S>A:1 S>B:4 A>C:2 B>A:-4 C>D:1 */
  const int g2[][3] = {{0,1,1},{0,2,4},{1,3,2},{2,1,-4},{3,4,1}};
  loadMatrix(5, 5, g2, 0);
  dijkstra(0);
  show("[陣列版] 負邊反例（Dijkstra 會算錯：真正 A=0, C=2, D=3）");

  /* 格點：進入每格的成本當作邊權（4x5，S 在 (0,0)，T 在 (3,4) 成本 0） */
  const int cost[4][5] = {{0,4,5,9,8},{7,9,8,6,9},{3,2,4,1,5},{6,5,6,7,0}};
  initList(20);
  for (int r = 0; r < 4; r++)
    for (int c = 0; c < 5; c++) {
      int u = r * 5 + c;
      if (c + 1 < 5) addEdge(u, u + 1, cost[r][c + 1]);
      if (r + 1 < 4) addEdge(u, u + 5, cost[r + 1][c]);
      if (r > 0) addEdge(u, u - 5, cost[r - 1][c]);
      if (c > 0) addEdge(u, u - 1, cost[r][c - 1]);
    }
  dijkstraHeap(0);
  printf("[heap 版] 格點 S 到 T 的最小成本 = %d\n", d[19]);

  /* 最短路徑條數 */
  const int g3[][3] = {{0,1,1},{0,2,2},{1,2,1},{1,3,3},{2,3,2},{2,4,4},{3,4,1}};
  loadMatrix(5, 7, g3, 1);
  countPaths(0);
  printf("[條數] 無向圖：");
  for (int v = 0; v < n; v++) printf("%c d=%d cnt=%lld  ", name[v], d[v], cnt[v]);
  printf("\n");
  return 0;
}
