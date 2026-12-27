/* Topological Sort（拓撲排序）：DFS 的時間戳、邊的分類、依 finish time 排序，
   以及 DAG 上的最短／最長路徑、路徑計數、拓撲順序的唯一性與個數。
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined topological-sort.c */
#include <stdio.h>
#include <string.h>

#define MAXV 26
#define INF 1000000000L

enum { WHITE, GRAY, BLACK };             /* 白：沒走過；灰：在遞迴堆疊上；黑：已完成 */

int n;                                   /* 頂點 0..n-1，印成 a, b, c, ... */
int adj[MAXV][MAXV], deg[MAXV];          /* 相鄰串列（依加入順序） */
int has[MAXV][MAXV];                     /* has[u][v]：有沒有邊 (u,v) */
long w[MAXV][MAXV];                      /* 邊權（DAG 最短／最長路徑用） */

int color[MAXV], d[MAXV], f[MAXV], parent[MAXV], timer, hasCycle;
char kind[MAXV][MAXV];                   /* 邊的分類：T tree、B back、F forward、C cross */

typedef struct ListNode {
  int v;
  struct ListNode *next;
} ListNode;
ListNode pool[MAXV], *head;              /* 輸出串列：每個頂點剛好一個節點 */

void addEdge(int u, int v, long wt) {
  adj[u][deg[u]++] = v;
  has[u][v] = 1;
  w[u][v] = wt;
}

void insertFront(int u) {
  pool[u].v = u;
  pool[u].next = head;                   /* O(1)：接在目前串列的最前面 */
  head = &pool[u];
}

void dfsVisit(int u) {
  color[u] = GRAY;                       /* u 進入遞迴堆疊 */
  d[u] = ++timer;                        /* discovery time */
  for (int i = 0; i < deg[u]; i++) {
    int v = adj[u][i];
    if (color[v] == WHITE) {             /* tree edge：第一次發現 v */
      kind[u][v] = 'T';
      parent[v] = u;
      dfsVisit(v);
    } else if (color[v] == GRAY) {       /* back edge：v 還在堆疊上，有環 */
      kind[u][v] = 'B';
      hasCycle = 1;
    } else if (d[u] < d[v]) {            /* forward edge：v 是已完成的子孫 */
      kind[u][v] = 'F';
    } else {                             /* cross edge：v 在另一棵已完成的子樹 */
      kind[u][v] = 'C';
    }
  }
  color[u] = BLACK;
  f[u] = ++timer;                        /* finish time：u 的子孫都處理完了 */
  insertFront(u);                        /* 完成就插到輸出串列最前面 */
}

int topologicalSort(void) {
  timer = 0;
  hasCycle = 0;
  head = NULL;
  for (int u = 0; u < n; u++) {
    color[u] = WHITE;
    parent[u] = -1;
  }
  for (int u = 0; u < n; u++)            /* 每個還沒走過的頂點開一棵 DFS 樹 */
    if (color[u] == WHITE) dfsVisit(u);
  return !hasCycle;                      /* 有 back edge 就沒有拓撲順序 */
}

void dagShortest(int s, long dist[]) {
  for (int v = 0; v < n; v++) dist[v] = INF;
  dist[s] = 0;
  for (ListNode *p = head; p; p = p->next) {    /* 照拓撲順序處理每個頂點 */
    int u = p->v;
    if (dist[u] == INF) continue;               /* s 走不到 u */
    for (int i = 0; i < deg[u]; i++) {
      int v = adj[u][i];
      if (dist[u] + w[u][v] < dist[v]) dist[v] = dist[u] + w[u][v];   /* relax */
    }
  }
}

void dagLongest(int s, long dist[]) {
  for (int v = 0; v < n; v++) dist[v] = -INF;
  dist[s] = 0;
  for (ListNode *p = head; p; p = p->next) {    /* 同樣的順序，只把 min 換成 max */
    int u = p->v;
    if (dist[u] == -INF) continue;
    for (int i = 0; i < deg[u]; i++) {
      int v = adj[u][i];
      if (dist[u] + w[u][v] > dist[v]) dist[v] = dist[u] + w[u][v];
    }
  }
}

long countPaths(int s, int t) {
  long cnt[MAXV] = {0};
  cnt[s] = 1;
  for (ListNode *p = head; p; p = p->next) {    /* 算到 u 時，所有進入 u 的邊都加過了 */
    int u = p->v;
    for (int i = 0; i < deg[u]; i++)
      cnt[adj[u][i]] += cnt[u];                 /* s 到 u 的每條路徑接上 (u,v) */
  }
  return cnt[t];
}

int isUniqueOrder(void) {                /* 唯一 ⇔ 相鄰兩點都有邊（Hamilton 路徑） */
  for (ListNode *p = head; p && p->next; p = p->next)
    if (!has[p->v][p->next->v]) return 0;   /* 這兩點可以對調 */
  return 1;
}

long countTopoOrders(void) {             /* dp[S]：先排好集合 S 的方法數，O(2^V · V) */
  static long dp[1 << 16];
  int pre[16] = {0};
  for (int u = 0; u < n; u++)
    for (int i = 0; i < deg[u]; i++) pre[adj[u][i]] |= 1 << u;
  memset(dp, 0, sizeof(long) * (1u << n));
  dp[0] = 1;
  for (int S = 0; S < (1 << n); S++) {
    if (!dp[S]) continue;
    for (int v = 0; v < n; v++)          /* v 的前置點都在 S 裡，v 就可以排下一個 */
      if (!(S >> v & 1) && (pre[v] & S) == pre[v]) dp[S | 1 << v] += dp[S];
  }
  return dp[(1 << n) - 1];
}

/* ---------------- 測試 ---------------- */

void reset(int nv) {
  n = nv;
  memset(deg, 0, sizeof deg);
  memset(has, 0, sizeof has);
  memset(kind, 0, sizeof kind);
}

void edges(const char *s) {              /* "ab ad bc" 代表 a>b a>d b>c，權重 1 */
  for (; s[0] && s[1]; s += (s[2] ? 3 : 2)) addEdge(s[0] - 'a', s[1] - 'a', 1);
}

void report(const char *title) {
  int ok = topologicalSort();
  printf("== %s\n", title);
  for (int u = 0; u < n; u++) printf("  %c d=%2d f=%2d\n", 'a' + u, d[u], f[u]);
  printf("  edges:");
  for (int u = 0; u < n; u++)
    for (int i = 0; i < deg[u]; i++) printf(" %c%c:%c", 'a' + u, 'a' + adj[u][i], kind[u][adj[u][i]]);
  printf("\n  %s", ok ? "topological order:" : "cycle found; finish order reversed:");
  for (ListNode *p = head; p; p = p->next) printf(" %c", 'a' + p->v);
  printf("\n");
  if (ok) {                              /* 驗證：每條邊 (u,v) 都有 f[v] < f[u] */
    for (int u = 0; u < n; u++)
      for (int i = 0; i < deg[u]; i++)
        if (f[adj[u][i]] >= f[u]) printf("  ERROR edge %c%c\n", 'a' + u, 'a' + adj[u][i]);
    printf("  unique=%d  #orders=%ld\n", isUniqueOrder(), countTopoOrders());
  }
}

int main(void) {
  /* 主例子：8 個頂點、11 條邊的 DAG（含 tree、forward、cross edge） */
  reset(8);
  edges("ab ad bc be cf de ef af gd gh hf");
  report("main DAG");

  /* 加一條 f>b：b → c → f → b 成環，DFS 在 f 看到灰色的 b */
  reset(8);
  edges("ab ad bc be cf de ef af gd gh hf fb");
  report("main DAG + f>b (cycle)");

  /* 唯一的拓撲順序：a → b → c → d 是 Hamilton 路徑 */
  reset(4);
  edges("ab bc cd ac bd");
  report("unique order");

  /* DAG 最短／最長路徑與路徑計數：s=a, b, c, d, e, t=f */
  reset(6);
  addEdge(0, 1, 2); addEdge(0, 2, 6); addEdge(1, 2, 3); addEdge(1, 3, 7);
  addEdge(2, 3, -2); addEdge(2, 4, 4); addEdge(3, 5, 3); addEdge(4, 5, 1); addEdge(3, 4, 2);
  topologicalSort();
  long sd[MAXV], ld[MAXV];
  dagShortest(0, sd);
  dagLongest(0, ld);
  printf("== weighted DAG\n  order:");
  for (ListNode *p = head; p; p = p->next) printf(" %c", 'a' + p->v);
  printf("\n");
  for (int v = 0; v < n; v++) printf("  %c shortest=%ld longest=%ld\n", 'a' + v, sd[v], ld[v]);
  printf("  paths a->f = %ld\n", countPaths(0, 5));
  return 0;
}
