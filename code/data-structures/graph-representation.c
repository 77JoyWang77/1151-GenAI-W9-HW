/* Graph Representation（圖的表示法）完整程式：編譯驗證用
 * gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined graph-representation.c
 * 內容：相鄰矩陣、上三角壓縮、相鄰串列、反相鄰串列、十字鏈結串列、
 *       相鄰多重串列、sequential 表示、加權圖、邊串列
 */
#include <stdio.h>
#include <stdlib.h>
#include <assert.h>
#include <limits.h>

#define MAXV 20
#define MAXE 100
#define INF INT_MAX                      /* 加權矩陣中「沒有邊」 */

/* ===================== 相鄰矩陣 ===================== */
int n;                                   /* 頂點數，編號 0 ~ n-1 */
int adj[MAXV][MAXV];                     /* adj[u][v] = 1 表示有邊 (u, v) */

void addEdgeMatrix(int u, int v, int directed) {
  adj[u][v] = 1;
  if (!directed) adj[v][u] = 1;          /* 無向圖：對稱位置也要設 */
}

int degreeMatrix(int v) {                /* 無向圖的度數 = 第 v 列的和，O(n) */
  int d = 0;
  for (int j = 0; j < n; j++) d += adj[v][j];
  return d;
}

int outDegreeMatrix(int v) {             /* 有向圖：列和 = 出度 */
  int d = 0;
  for (int j = 0; j < n; j++) d += adj[v][j];
  return d;
}

int inDegreeMatrix(int v) {              /* 有向圖：行和 = 入度 */
  int d = 0;
  for (int i = 0; i < n; i++) d += adj[i][v];
  return d;
}

int edgeCountMatrix(int directed) {      /* 算邊數：一定要看完 n * n 格，O(n^2) */
  int sum = 0;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) sum += adj[i][j];
  return directed ? sum : sum / 2;       /* 無向邊被算了兩次 */
}

/* ===== 無向圖只存上三角（不含對角線）：共 n(n-1)/2 格 ===== */
int tri[MAXV * (MAXV - 1) / 2];

int triIndex(int i, int j) {             /* 要求 i < j；以列為主存上三角 */
  return i * n - i * (i + 1) / 2 + (j - i - 1);
}

int triAdjacent(int u, int v) {
  if (u == v) return 0;                  /* 簡單圖沒有自迴圈 */
  if (u > v) { int t = u; u = v; v = t; }   /* (u, v) 和 (v, u) 是同一格 */
  return tri[triIndex(u, v)];
}

/* ===================== 相鄰串列 ===================== */
typedef struct Node {
  int vertex;                            /* 相鄰的頂點 */
  struct Node *link;                     /* 同一條串列的下一個節點 */
} Node;

Node *head[MAXV];                        /* head[v]：v 的相鄰串列（頭節點陣列） */
Node *inv[MAXV];                         /* inv[v]：反相鄰串列，記「誰指向 v」 */

Node *newNode(int v) {
  Node *p = malloc(sizeof(Node));
  if (p == NULL) exit(1);
  p->vertex = v;
  p->link = NULL;
  return p;
}

void insertFront(Node **list, int v) {   /* 插在前端：O(1)，但串列順序和輸入相反 */
  Node *p = newNode(v);
  p->link = *list;
  *list = p;
}

void insertSorted(Node **list, int v) {  /* 依編號由小到大：O(deg)，考題最常用的順序 */
  Node *p = newNode(v);
  while (*list != NULL && (*list)->vertex < v)
    list = &(*list)->link;
  p->link = *list;
  *list = p;
}

void addEdgeList(int u, int v, int directed) {
  insertSorted(&head[u], v);
  if (!directed) insertSorted(&head[v], u);   /* 無向邊兩端各一個節點：共 2e 個 */
}

int degreeList(int v) {                  /* 度數（有向圖是出度）：走過整條串列，O(deg v) */
  int d = 0;
  for (Node *p = head[v]; p != NULL; p = p->link) d++;
  return d;
}

int isAdjacentMatrix(int u, int v) {     /* 相鄰矩陣：一格就知道，O(1) */
  return adj[u][v];
}

int isAdjacentList(int u, int v) {       /* 相鄰串列：沿 u 的串列找 v，O(deg u) */
  for (Node *p = head[u]; p != NULL; p = p->link)
    if (p->vertex == v) return 1;
  return 0;
}

int inDegreeList(int v) {                /* 只有相鄰串列時求入度：要看遍所有串列，O(n + e) */
  int d = 0;
  for (int u = 0; u < n; u++)
    for (Node *p = head[u]; p != NULL; p = p->link)
      if (p->vertex == v) d++;
  return d;
}

void buildInverse(void) {                /* 反相鄰串列：每條 u -> v 在 inv[v] 放一個 u */
  for (int u = 0; u < n; u++)
    for (Node *p = head[u]; p != NULL; p = p->link)
      insertSorted(&inv[p->vertex], u);
}

int isAdjacentInverse(int u, int v) {   /* 有向邊 u -> v：在 inv[v] 裡找 u */
  for (Node *p = inv[v]; p != NULL; p = p->link)
    if (p->vertex == u) return 1;
  return 0;
}

int inDegreeInverse(int v) {             /* 有了反相鄰串列，入度就是 inv[v] 的長度 */
  int d = 0;
  for (Node *p = inv[v]; p != NULL; p = p->link) d++;
  return d;
}

void freeList(Node **list) {
  while (*list != NULL) {
    Node *p = *list;
    *list = p->link;
    free(p);
  }
}

/* ============ 十字鏈結串列（orthogonal list，有向圖） ============ */
typedef struct ArcNode {
  int tail, head;                        /* 這條弧是 tail -> head */
  struct ArcNode *tlink;                 /* 下一條「同樣從 tail 出發」的弧（出邊串列） */
  struct ArcNode *hlink;                 /* 下一條「同樣指向 head」的弧（入邊串列） */
} ArcNode;

typedef struct {
  ArcNode *firstOut;                     /* 第一條出邊 */
  ArcNode *firstIn;                      /* 第一條入邊 */
} VexNode;

VexNode olist[MAXV];

void addArc(int u, int v) {              /* 一條弧只有一個節點，同時掛進兩條串列 */
  ArcNode *a = malloc(sizeof(ArcNode));
  if (a == NULL) exit(1);
  a->tail = u;
  a->head = v;
  a->tlink = olist[u].firstOut;          /* 插在 u 的出邊串列前端 */
  olist[u].firstOut = a;
  a->hlink = olist[v].firstIn;           /* 插在 v 的入邊串列前端 */
  olist[v].firstIn = a;
}

int outDegreeOrtho(int v) {
  int d = 0;
  for (ArcNode *a = olist[v].firstOut; a != NULL; a = a->tlink) d++;
  return d;
}

int inDegreeOrtho(int v) {
  int d = 0;
  for (ArcNode *a = olist[v].firstIn; a != NULL; a = a->hlink) d++;
  return d;
}

void freeOrtho(void) {                   /* 每條弧只在出邊串列釋放一次 */
  for (int v = 0; v < n; v++) {
    ArcNode *a = olist[v].firstOut;
    while (a != NULL) {
      ArcNode *next = a->tlink;
      free(a);
      a = next;
    }
    olist[v].firstOut = olist[v].firstIn = NULL;
  }
}

/* ============ 相鄰多重串列（adjacency multilist，無向圖） ============ */
typedef struct Edge {
  int mark;                              /* 這條邊處理過了沒 */
  int vertex1, vertex2;                  /* 邊的兩個端點 */
  struct Edge *link1;                    /* vertex1 的下一條邊 */
  struct Edge *link2;                    /* vertex2 的下一條邊 */
} Edge;

Edge *mhead[MAXV];                       /* mhead[v]：v 的第一條邊 */
Edge *mlast[MAXV];                       /* 建立時用：v 目前的最後一條邊 */

void linkAfter(int v, Edge *e) {         /* 把 e 接到 v 的串列尾端 */
  if (mlast[v] == NULL) mhead[v] = e;
  else if (mlast[v]->vertex1 == v) mlast[v]->link1 = e;   /* v 在舊邊的哪一端，就改哪一個 link */
  else mlast[v]->link2 = e;
  mlast[v] = e;
}

Edge *addEdgeMulti(int u, int v) {       /* 每條邊只有一個節點 */
  Edge *e = malloc(sizeof(Edge));
  if (e == NULL) exit(1);
  e->mark = 0;
  e->vertex1 = u;
  e->vertex2 = v;
  e->link1 = e->link2 = NULL;
  linkAfter(u, e);
  linkAfter(v, e);
  return e;
}

int neighborsMulti(int v, int out[]) {   /* 列出 v 的鄰居：v 是哪一端，就走哪一個 link */
  int k = 0;
  for (Edge *e = mhead[v]; e != NULL; ) {
    if (e->vertex1 == v) {
      out[k++] = e->vertex2;
      e = e->link1;
    } else {
      out[k++] = e->vertex1;
      e = e->link2;
    }
  }
  return k;
}

int countEdgesMulti(void) {              /* 用 mark 讓每條邊只算一次 */
  int cnt = 0;
  for (int v = 0; v < n; v++)
    for (Edge *e = mhead[v]; e != NULL; e = (e->vertex1 == v) ? e->link1 : e->link2)
      if (!e->mark) {
        e->mark = 1;
        cnt++;
      }
  return cnt;
}

/* ============ Sequential 表示：把相鄰串列壓成一維陣列 ============ */
int node[MAXV + 1 + 2 * MAXE];

int buildSequential(void) {              /* 回傳用掉的格數 n + 1 + (串列節點總數) */
  int pos = n + 1;                       /* node[0..n] 放起始位置，鄰居從 node[n+1] 開始 */
  for (int v = 0; v < n; v++) {
    node[v] = pos;
    for (Node *p = head[v]; p != NULL; p = p->link) node[pos++] = p->vertex;
  }
  node[n] = pos;                         /* 哨兵：最後一個頂點的結尾 */
  return pos;
}

int degreeSequential(int v) {            /* 度數 = 下一個頂點的起點 - 自己的起點 */
  return node[v + 1] - node[v];
}

int isAdjacentSequential(int u, int v) {
  for (int k = node[u]; k < node[u + 1]; k++)
    if (node[k] == v) return 1;
  return 0;
}

int inDegreeSequential(int v) {          /* 有向圖求入度：掃過所有鄰居格，O(e) */
  int d = 0;
  for (int k = n + 1; k < node[n]; k++)
    if (node[k] == v) d++;
  return d;
}

/* ===================== 加權圖 ===================== */
int cost[MAXV][MAXV];                    /* cost[u][v]：權重；沒有邊為 INF，對角線為 0 */

typedef struct WNode {
  int vertex;
  int weight;                            /* 邊的權重放在串列節點裡 */
  struct WNode *link;
} WNode;

WNode *whead[MAXV];

void initCost(void) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) cost[i][j] = (i == j) ? 0 : INF;
}

void addWeighted(int u, int v, int w, int directed) {
  WNode *p = malloc(sizeof(WNode));
  if (p == NULL) exit(1);
  cost[u][v] = w;                        /* 矩陣的格子直接存權重 */
  p->vertex = v;
  p->weight = w;                         /* 串列節點多一個 weight 欄位 */
  p->link = whead[u];                    /* 插在 u 的串列前端 */
  whead[u] = p;
  if (!directed) addWeighted(v, u, w, 1);   /* 無向：反方向再加一次 */
}

/* ===================== 邊串列 ===================== */
typedef struct {
  int u, v, w;                           /* 一條邊：兩端點與權重 */
} EdgeRec;

EdgeRec elist[MAXE];
int e;                                   /* 邊數 */

int totalWeight(void) {                  /* 邊串列：一次掃過所有邊，O(e) */
  int s = 0;
  for (int k = 0; k < e; k++) s += elist[k].w;
  return s;
}

/* ===================== 測試 ===================== */
void clearAll(void) {
  for (int i = 0; i < MAXV; i++) {
    freeList(&head[i]);
    freeList(&inv[i]);
    mhead[i] = mlast[i] = NULL;
    for (int j = 0; j < MAXV; j++) adj[i][j] = 0;
  }
}

void printLists(Node **lists, const char *name) {
  for (int v = 0; v < n; v++) {
    printf("  %s[%d]:", name, v);
    for (Node *p = lists[v]; p != NULL; p = p->link) printf(" -> %d", p->vertex);
    printf("\n");
  }
}

int main(void) {
  /* ---- 無向範例圖：5 個頂點、6 條邊 ---- */
  int U[] = {0, 0, 0, 1, 2, 3}, V[] = {1, 2, 3, 2, 3, 4};
  int m = 6;
  n = 5;
  for (int k = 0; k < m; k++) {
    addEdgeMatrix(U[k], V[k], 0);
    addEdgeList(U[k], V[k], 0);
  }
  printf("無向圖相鄰矩陣：\n");
  for (int i = 0; i < n; i++) {
    printf("  ");
    for (int j = 0; j < n; j++) printf("%d ", adj[i][j]);
    printf("| deg %d\n", degreeMatrix(i));
  }
  printLists(head, "head");
  int expDeg[] = {3, 2, 3, 3, 1};
  int nodes = 0;
  for (int v = 0; v < n; v++) {
    assert(degreeMatrix(v) == expDeg[v]);
    assert(degreeList(v) == expDeg[v]);
    nodes += degreeList(v);
    for (int j = 0; j < n; j++) assert(adj[v][j] == adj[j][v]);
  }
  assert(nodes == 2 * m);                /* 無向圖有 2e 個串列節點 */
  assert(edgeCountMatrix(0) == m);
  assert(isAdjacentMatrix(1, 2) && isAdjacentList(1, 2) && !isAdjacentList(1, 4));

  /* 上三角壓縮 */
  for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++) tri[triIndex(i, j)] = adj[i][j];
  assert(triIndex(0, 1) == 0 && triIndex(n - 2, n - 1) == n * (n - 1) / 2 - 1);
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) assert(triAdjacent(i, j) == adj[i][j]);
  printf("上三角共 %d 格，(1,3) 存在 tri[%d]\n", n * (n - 1) / 2, triIndex(1, 3));

  /* sequential */
  int used = buildSequential();
  printf("sequential node[]（%d 格）：", used);
  for (int k = 0; k < used; k++) printf("%d ", node[k]);
  printf("\n");
  assert(used == n + 1 + 2 * m);
  for (int v = 0; v < n; v++) assert(degreeSequential(v) == expDeg[v]);
  assert(isAdjacentSequential(3, 4) && !isAdjacentSequential(4, 0));

  /* 相鄰多重串列 */
  Edge *made[MAXE];
  for (int k = 0; k < m; k++) made[k] = addEdgeMulti(U[k], V[k]);
  printf("多重串列各頂點的鄰居：\n");
  for (int v = 0; v < n; v++) {
    int out[MAXV], k = neighborsMulti(v, out);
    assert(k == expDeg[v]);
    printf("  %d:", v);
    for (int i = 0; i < k; i++) printf(" %d", out[i]);
    printf("\n");
  }
  assert(countEdgesMulti() == m);
  for (int k = 0; k < m; k++) free(made[k]);   /* 每條邊只有一個節點，釋放一次 */
  clearAll();

  /* ---- 有向範例圖：4 個頂點、6 條弧 ---- */
  int A[] = {0, 0, 1, 2, 3, 3}, B[] = {1, 2, 2, 3, 0, 1};
  m = 6;
  n = 4;
  for (int k = 0; k < m; k++) {
    addEdgeMatrix(A[k], B[k], 1);
    addEdgeList(A[k], B[k], 1);
    addArc(A[k], B[k]);
  }
  buildInverse();
  printf("有向圖：\n");
  printLists(head, "head");
  printLists(inv, "inv");
  int expOut[] = {2, 1, 1, 2}, expIn[] = {1, 2, 2, 1};
  for (int v = 0; v < n; v++) {
    assert(outDegreeMatrix(v) == expOut[v] && inDegreeMatrix(v) == expIn[v]);
    assert(degreeList(v) == expOut[v] && inDegreeList(v) == expIn[v]);
    assert(inDegreeInverse(v) == expIn[v]);
    for (int w = 0; w < n; w++) assert(isAdjacentInverse(v, w) == adj[v][w]);
    assert(outDegreeOrtho(v) == expOut[v] && inDegreeOrtho(v) == expIn[v]);
    printf("  %d: out %d, in %d\n", v, expOut[v], expIn[v]);
  }
  assert(edgeCountMatrix(1) == m);
  assert(buildSequential() == n + 1 + m);       /* 有向圖：n + 1 + e 格 */
  for (int v = 0; v < n; v++) assert(inDegreeSequential(v) == expIn[v]);
  freeOrtho();
  clearAll();

  /* ---- 加權圖與邊串列 ---- */
  n = 4;
  initCost();
  int P[] = {0, 0, 1, 1, 2}, Q[] = {1, 2, 2, 3, 3}, Wt[] = {4, 1, 2, 6, 5};
  e = 5;
  for (int k = 0; k < e; k++) {
    addWeighted(P[k], Q[k], Wt[k], 0);
    elist[k] = (EdgeRec){P[k], Q[k], Wt[k]};
  }
  assert(cost[2][1] == 2 && cost[0][3] == INF && cost[3][3] == 0);
  assert(totalWeight() == 18);
  printf("加權圖總權重 %d，0 的第一個鄰居是 %d（權重 %d）\n", totalWeight(), whead[0]->vertex, whead[0]->weight);
  for (int v = 0; v < n; v++) {
    while (whead[v] != NULL) {
      WNode *p = whead[v];
      whead[v] = p->link;
      free(p);
    }
  }
  printf("all tests passed\n");
  return 0;
}
