/* Activity Networks（活動網路）：AOV 的拓撲排序、AOE 的關鍵路徑
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined activity-network.c
 */
#include <stdio.h>
#include <stdlib.h>

#define MAXV 20

typedef struct Node {         /* 相鄰串列的一個節點：一條邊 u -> vertex */
  int vertex;
  int dur;                    /* AOE 的活動時間；AOV 用不到 */
  struct Node *link;
} Node;

typedef struct {
  int count;                  /* in-degree：有幾個直接前置工作 */
  Node *link;
} Head;

Head g[MAXV];
int n;
int ee[MAXV], le[MAXV];       /* 事件最早、最晚發生時間 */

void initGraph(int vertices) {
  n = vertices;
  for (int v = 0; v < n; v++) { g[v].count = 0; g[v].link = NULL; }
}

void addEdge(int u, int v, int dur) {
  Node *p = malloc(sizeof(Node)), **pp = &g[u].link;
  p->vertex = v; p->dur = dur; p->link = NULL;
  while (*pp) pp = &(*pp)->link;          /* 接在串列尾端，保持輸入順序 */
  *pp = p;
  g[v].count++;                           /* v 多一個前置工作 */
}

void freeGraph(void) {
  for (int v = 0; v < n; v++)
    while (g[v].link) { Node *p = g[v].link; g[v].link = p->link; free(p); }
}

/* Kahn：反覆取出 in-degree 為 0 的頂點；useStack = 0 用 queue，1 用 stack */
int topoSort(int order[], int useStack) {
  int indeg[MAXV], box[MAXV], front = 0, top = 0, cnt = 0;
  for (int v = 0; v < n; v++) indeg[v] = g[v].count;
  for (int v = 0; v < n; v++)
    if (indeg[v] == 0) box[top++] = v;    /* 沒有前置工作，可以先做 */
  while (front < top) {                   /* stack 版 front 一直是 0 */
    int u = useStack ? box[--top] : box[front++];
    order[cnt++] = u;                     /* 輸出 u，等於把 u 和它的出邊刪掉 */
    for (Node *p = g[u].link; p; p = p->link)
      if (--indeg[p->vertex] == 0)        /* 最後一個前置工作也做完了 */
        box[top++] = p->vertex;
  }
  return cnt == n;                        /* 不到 n 個：剩下的頂點卡在環上 */
}

/* DFS 版：頂點「結束」時放到結果的最前面，得到結束時間由大到小的順序 */
void dfsTopo(int u, int visited[], int order[], int *pos) {
  visited[u] = 1;
  for (Node *p = g[u].link; p; p = p->link)
    if (!visited[p->vertex]) dfsTopo(p->vertex, visited, order, pos);
  order[--*pos] = u;                      /* u 的後繼都已排好，u 放在它們前面 */
}

void topoDFS(int order[]) {
  int visited[MAXV] = {0}, pos = n;
  for (int v = 0; v < n; v++)
    if (!visited[v]) dfsTopo(v, visited, order, &pos);
}

/* AOE：回傳專案最短完成時間；有環時回傳 -1 */
int criticalPath(int order[]) {
  if (!topoSort(order, 0)) return -1;     /* 有環：不是合法的 AOE network */
  for (int v = 0; v < n; v++) ee[v] = 0;
  for (int i = 0; i < n; i++) {           /* 前向：照拓撲順序，取最大 */
    int u = order[i];
    for (Node *p = g[u].link; p; p = p->link)
      if (ee[u] + p->dur > ee[p->vertex]) ee[p->vertex] = ee[u] + p->dur;
  }
  int finish = 0;
  for (int v = 0; v < n; v++)
    if (ee[v] > finish) finish = ee[v];   /* 最晚的事件 = 專案完成 */
  for (int v = 0; v < n; v++) le[v] = finish;
  for (int i = n - 1; i >= 0; i--) {      /* 後向：照拓撲順序反過來，取最小 */
    int u = order[i];
    for (Node *p = g[u].link; p; p = p->link)
      if (le[p->vertex] - p->dur < le[u]) le[u] = le[p->vertex] - p->dur;
  }
  return finish;
}

/* 列出每個活動 <u, v> 的 e、l、slack；slack = 0 的是 critical activity */
void listActivities(void) {
  int k = 0;
  for (int u = 0; u < n; u++)
    for (Node *p = g[u].link; p; p = p->link) {
      int e = ee[u];                      /* 最早開始：起點事件一發生就能開始 */
      int l = le[p->vertex] - p->dur;     /* 最晚開始：不拖到終點事件的最晚時間 */
      printf("  a%-2d <%d,%d> dur=%d e=%d l=%d slack=%d%s\n", ++k, u, p->vertex,
             p->dur, e, l, l - e, l == e ? "  critical" : "");
    }
}

/* ---------------- 測試 ---------------- */
static void printOrder(const char *name, const int a[], int cnt) {
  printf("%s:", name);
  for (int i = 0; i < cnt; i++) printf(" %d", a[i]);
  printf("\n");
}

typedef struct { int u, v, w; } E3;

static void build(int vertices, const E3 *es, int m) {
  initGraph(vertices);
  for (int i = 0; i < m; i++) addEdge(es[i].u, es[i].v, es[i].w);
}

static void runAOE(const char *title, int vertices, const E3 *es, int m) {
  int order[MAXV];
  build(vertices, es, m);
  printf("== %s ==\n", title);
  int t = criticalPath(order);
  if (t < 0) { printf("  有環\n"); freeGraph(); return; }
  printf("  finish = %d\n  ee:", t);
  for (int v = 0; v < n; v++) printf(" %d", ee[v]);
  printf("\n  le:");
  for (int v = 0; v < n; v++) printf(" %d", le[v]);
  printf("\n");
  listActivities();
  freeGraph();
}

int main(void) {
  int order[MAXV];

  /* AOV 範例 */
  E3 aov[] = {{3,0,0},{3,1,0},{5,1,0},{5,2,0},{0,4,0},{1,4,0},{1,6,0},{2,6,0}};
  build(7, aov, 8);
  printf("== AOV ==\n");
  if (topoSort(order, 0)) printOrder("queue", order, n);
  if (topoSort(order, 1)) printOrder("stack", order, n);
  topoDFS(order); printOrder("dfs  ", order, n);
  freeGraph();

  /* 有環 */
  E3 cyc[] = {{0,1,0},{1,2,0},{2,3,0},{3,1,0},{0,4,0}};
  build(5, cyc, 5);
  printf("cycle: topoSort = %d\n", topoSort(order, 0));
  freeGraph();

  /* AOE 範例 */
  E3 aoe[] = {{0,1,3},{0,2,5},{0,3,2},{1,4,6},{2,4,3},{2,5,4},{3,5,5},
              {4,6,4},{4,7,5},{5,6,2},{5,7,6},{6,7,3}};
  runAOE("AOE", 8, aoe, 12);

  /* 考古題驗算：中央 110 */
  E3 n110[] = {{0,1,5},{0,2,4},{0,3,5},{1,4,2},{2,4,3},{3,5,2},{4,6,9},{4,7,7},
               {5,7,5},{6,8,2},{7,8,5}};
  runAOE("ncu-110", 9, n110, 11);
  return 0;
}
