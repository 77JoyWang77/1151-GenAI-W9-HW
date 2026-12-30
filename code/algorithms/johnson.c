/* Johnson 演算法：所有點對最短路徑（允許負邊，能偵測負環）
 * 加新點 s → Bellman-Ford 求 h → 重新賦權 ŵ = w + h(u) - h(v) >= 0
 * → 每個起點跑一次 Dijkstra（binary heap）→ 換回原權重
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined johnson.c
 */
#include <stdio.h>

#define MAXV 32
#define MAXE 256
#define INF 1000000000

typedef struct { int u, v, w; } Edge;

int n, m;                 /* 頂點 0..n-1，邊 e[0..m-1] */
Edge e[MAXE];
int h[MAXV + 1];          /* h[v] = δ(s, v)，s 是新加的點 n */
int wh[MAXE];             /* wh[j]：第 j 條邊重新賦權後的權重 ŵ */
int head[MAXV], nxt[MAXE];   /* 相鄰串列（存邊的編號），給 Dijkstra 用 */
int dh[MAXV], done[MAXV];    /* dh[v]：在 ŵ 上從起點到 v 的距離 */
int D[MAXV][MAXV];        /* 答案：D[u][v] = δ(u, v)（原權重） */

/* ---------- 第 1 步：加新點 s，跑 Bellman-Ford 求 h ---------- */
int bellmanFordH(void) {
  Edge g[MAXE + MAXV];
  int s = n, mg = 0;
  for (int v = 0; v < n; v++)
    g[mg++] = (Edge){s, v, 0};            /* 新點 s 連到每個點，權重 0 */
  for (int j = 0; j < m; j++)
    g[mg++] = e[j];                       /* 再接上原本的邊 */
  for (int v = 0; v <= n; v++) h[v] = INF;
  h[s] = 0;
  for (int i = 1; i <= n; i++)            /* 共 n+1 個點，最多 n 輪 */
    for (int j = 0; j < mg; j++)
      if (h[g[j].u] != INF && h[g[j].u] + g[j].w < h[g[j].v])
        h[g[j].v] = h[g[j].u] + g[j].w;
  for (int j = 0; j < mg; j++)            /* 還能變小：有負環 */
    if (h[g[j].u] + g[j].w < h[g[j].v]) return 0;
  return 1;
}

/* ---------- 第 2 步：重新賦權 ---------- */
void reweight(void) {
  for (int j = 0; j < m; j++)
    wh[j] = e[j].w + h[e[j].u] - h[e[j].v];   /* 三角不等式保證 >= 0 */
}

/* ---------- 第 3 步：在 ŵ 上跑 Dijkstra（lazy 刪除的 binary heap） ---------- */
typedef struct { int key, v; } Item;
Item heap[MAXE + 2];
int hn;

void push(int key, int v) {               /* 放到最後，往上浮：O(log E) */
  int i = ++hn;
  while (i > 1 && heap[i / 2].key > key) {
    heap[i] = heap[i / 2];
    i /= 2;
  }
  heap[i] = (Item){key, v};
}

Item pop(void) {                          /* 取根，最後一個補上來往下沉 */
  Item top = heap[1], last = heap[hn--];
  int i = 1;
  for (;;) {
    int c = 2 * i;
    if (c > hn) break;
    if (c + 1 <= hn && heap[c + 1].key < heap[c].key) c++;
    if (heap[c].key >= last.key) break;
    heap[i] = heap[c];
    i = c;
  }
  heap[i] = last;
  return top;
}

void dijkstra(int src) {
  for (int v = 0; v < n; v++) {
    dh[v] = INF;
    done[v] = 0;
  }
  dh[src] = 0;
  hn = 0;
  push(0, src);
  while (hn > 0) {
    int u = pop().v;
    if (done[u]) continue;                /* 舊的紀錄：u 早就定案了，跳過 */
    done[u] = 1;
    for (int j = head[u]; j != -1; j = nxt[j]) {
      int v = e[j].v;
      if (!done[v] && dh[u] + wh[j] < dh[v]) {   /* ŵ >= 0，Dijkstra 才是對的 */
        dh[v] = dh[u] + wh[j];
        push(dh[v], v);
      }
    }
  }
}

/* ---------- 整個 Johnson：回傳 0 表示有負環 ---------- */
int johnson(void) {
  if (!bellmanFordH()) return 0;          /* 有負環：最短路徑沒有定義 */
  reweight();
  for (int v = 0; v < n; v++) head[v] = -1;
  for (int j = 0; j < m; j++) {
    nxt[j] = head[e[j].u];
    head[e[j].u] = j;
  }
  for (int u = 0; u < n; u++) {           /* 每個點當起點各跑一次 */
    dijkstra(u);
    for (int v = 0; v < n; v++)           /* 換回原權重：d = dh - h(u) + h(v) */
      D[u][v] = (dh[v] == INF) ? INF : dh[v] - h[u] + h[v];
  }
  return 1;
}

/* ---------- 測試：和 Floyd-Warshall 對答案 ---------- */
int F[MAXV][MAXV];
int floydCheck(void) {
  for (int u = 0; u < n; u++)
    for (int v = 0; v < n; v++) F[u][v] = (u == v) ? 0 : INF;
  for (int j = 0; j < m; j++)
    if (e[j].w < F[e[j].u][e[j].v]) F[e[j].u][e[j].v] = e[j].w;
  for (int k = 0; k < n; k++)
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++)
        if (F[i][k] != INF && F[k][j] != INF && F[i][k] + F[k][j] < F[i][j])
          F[i][j] = F[i][k] + F[k][j];
  for (int u = 0; u < n; u++)
    for (int v = 0; v < n; v++)
      if (F[u][v] != D[u][v]) return 0;
  return 1;
}

void load(int N, int M, const int a[][3]) {
  n = N;
  m = M;
  for (int j = 0; j < m; j++) e[j] = (Edge){a[j][0], a[j][1], a[j][2]};
}

void run(const char *title, const char *names, int N, int M, const int a[][3]) {
  load(N, M, a);
  printf("== %s ==\n", title);
  if (!johnson()) {
    printf("  有負環\n");
    return;
  }
  printf("  h:");
  for (int v = 0; v < n; v++) printf(" %c=%d", names[v], h[v]);
  printf("\n  w -> w^:");
  for (int j = 0; j < m; j++)
    printf(" %c%c:%d->%d", names[e[j].u], names[e[j].v], e[j].w, wh[j]);
  printf("\n");
  for (int u = 0; u < n; u++) {
    printf("  %c:", names[u]);
    for (int v = 0; v < n; v++) {
      if (D[u][v] == INF) printf("   INF");
      else printf(" %5d", D[u][v]);
    }
    printf("\n");
  }
  printf("  和 Floyd-Warshall 一致：%s\n", floydCheck() ? "是" : "否");
}

int main(void) {
  /* 頁面範例：A=0 B=1 C=2 D=3 E=4 */
  const int g1[][3] = {{0,1,4},{0,2,2},{1,3,-3},{2,1,-1},{2,4,5},{3,4,2},{4,0,1}};
  run("頁面範例", "ABCDE", 5, 7, g1);
  /* 負環：A->B->C->A = 1 - 3 + 1 = -1 */
  const int g2[][3] = {{0,1,1},{1,2,-3},{2,0,1},{2,3,2}};
  run("有負環", "ABCD", 4, 4, g2);
  /* 走不到的點：D 沒有入邊 */
  const int g3[][3] = {{0,1,-2},{1,2,3},{3,0,5}};
  run("有走不到的點", "ABCD", 4, 3, g3);
  /* 全部非負：h 全為 0，ŵ = w */
  const int g4[][3] = {{0,1,3},{1,2,1},{0,2,5},{2,0,2}};
  run("全部非負", "ABC", 3, 4, g4);
  return 0;
}
