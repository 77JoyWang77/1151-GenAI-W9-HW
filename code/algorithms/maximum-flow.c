/* Maximum Flow（最大流）完整程式：Edmonds-Karp、最小割、各種轉換
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined maximum-flow.c */
#include <stdio.h>
#include <string.h>
#include <assert.h>

#define MAXV 32
#define INF 1000000000

int n;                        /* 頂點數，編號 0 ~ n-1 */
int cap[MAXV][MAXV];          /* cap[u][v]：邊 u→v 的容量（沒有邊就是 0） */
int flow[MAXV][MAXV];         /* flow[u][v]：u→v 的淨流量，維持 flow[v][u] == -flow[u][v] */
char name[MAXV][8];           /* 頂點名稱，只用來印出路徑 */

void initGraph(int vn) {
  n = vn;
  memset(cap, 0, sizeof cap);
  memset(flow, 0, sizeof flow);
  for (int v = 0; v < n; v++) sprintf(name[v], "%d", v);
}

void addEdge(int u, int v, int c) {
  cap[u][v] += c;             /* 只記容量；反向邊不用另外建，residual() 會算出來 */
}

/* 殘餘容量：正向還能送 cap - flow；反向邊 cap = 0、flow 為負，算出來就是可退回的量 */
int residual(int u, int v) {
  return cap[u][v] - flow[u][v];
}

/* BFS：在殘餘網路上找一條邊數最少的 s→t 路徑，parent[] 記錄路徑 */
int bfs(int s, int t, int parent[]) {
  int queue[MAXV], head = 0, tail = 0;
  for (int v = 0; v < n; v++) parent[v] = -1;
  parent[s] = s;
  queue[tail++] = s;
  while (head < tail) {
    int u = queue[head++];
    for (int v = 0; v < n; v++)
      if (parent[v] == -1 && residual(u, v) > 0) {   /* 還有殘餘容量才走得過去 */
        parent[v] = u;
        if (v == t) return 1;                         /* 找到 t 就可以停 */
        queue[tail++] = v;
      }
  }
  return 0;                                           /* t 走不到：已經是最大流 */
}

void printPath(int s, int t, const int parent[], int b) {
  int path[MAXV], k = 0;
  for (int v = t; v != s; v = parent[v]) path[k++] = v;
  printf("  增廣路徑 %s", name[s]);
  while (k > 0) printf("→%s", name[path[--k]]);
  printf("，瓶頸 %d\n", b);
}

int edmondsKarp(int s, int t) {
  int parent[MAXV], total = 0;
  while (bfs(s, t, parent)) {
    int b = INF;
    for (int v = t; v != s; v = parent[v])           /* 沿路徑找最小的殘餘容量 */
      if (residual(parent[v], v) < b) b = residual(parent[v], v);
    for (int v = t; v != s; v = parent[v]) {
      flow[parent[v]][v] += b;                        /* 正向加 b */
      flow[v][parent[v]] -= b;                        /* 反向減 b：之後可以退回 */
    }
    total += b;
    printPath(s, t, parent, b);
  }
  return total;
}

/* 最大流算完後：殘餘網路上 s 走得到的點 = S，其餘 = T；回傳割的容量 */
int minCut(int s, int inS[]) {
  int queue[MAXV], head = 0, tail = 0, c = 0;
  for (int v = 0; v < n; v++) inS[v] = 0;
  inS[s] = 1;
  queue[tail++] = s;
  while (head < tail) {
    int u = queue[head++];
    for (int v = 0; v < n; v++)
      if (!inS[v] && residual(u, v) > 0) {
        inS[v] = 1;
        queue[tail++] = v;
      }
  }
  for (int u = 0; u < n; u++)                         /* 只算 S→T 方向的邊 */
    for (int v = 0; v < n; v++)
      if (inS[u] && !inS[v]) c += cap[u][v];
  return c;
}

/* 檢查流的兩個條件：容量限制、流量守恆 */
int isValidFlow(int s, int t) {
  for (int u = 0; u < n; u++)
    for (int v = 0; v < n; v++)
      if (flow[u][v] > cap[u][v]) return 0;           /* 超過容量 */
  for (int v = 0; v < n; v++) {
    if (v == s || v == t) continue;
    int net = 0;
    for (int u = 0; u < n; u++) net += flow[u][v];    /* 流入 - 流出（skew symmetry 讓兩者合成一個和） */
    if (net != 0) return 0;
  }
  return 1;
}

/* 多源多匯：加超級源點 S、超級匯點 T，S→每個源點、每個匯點→T 容量 ∞ */
int multiSourceSink(const int src[], int ns, const int snk[], int nt) {
  int S = n, T = n + 1;
  n += 2;
  strcpy(name[S], "S"); strcpy(name[T], "T");
  for (int i = 0; i < ns; i++) addEdge(S, src[i], INF);
  for (int i = 0; i < nt; i++) addEdge(snk[i], T, INF);
  return edmondsKarp(S, T);
}

/* 點容量：v 拆成 v_in = v、v_out = v + vn，中間一條容量 vcap[v] 的邊 */
int splitVertex(int vn, int ue[][3], int m, const int vcap[], int s, int t) {
  initGraph(2 * vn);
  for (int v = 0; v < vn; v++) { sprintf(name[v], "%di", v); sprintf(name[v + vn], "%do", v); }
  for (int v = 0; v < vn; v++)
    addEdge(v, v + vn, vcap[v]);                      /* v_in → v_out：最多讓 vcap[v] 流過 */
  for (int i = 0; i < m; i++)
    addEdge(ue[i][0] + vn, ue[i][1], ue[i][2]);       /* 原邊 u→v 改成 u_out → v_in */
  return edmondsKarp(s + vn, t);                      /* 從 s_out 出發、到 t_in 為止 */
}

void setNames(const char *s) {                        /* 一個字元一個頂點名稱 */
  for (int v = 0; v < n && s[v]; v++) { name[v][0] = s[v]; name[v][1] = '\0'; }
}

int main(void) {
  int inS[MAXV];

  /* 1. 頁面上的範例圖（頂點順序 s a b c d t），第 4 條增廣路徑會用到反向邊 b→a */
  printf("[範例圖]\n");
  initGraph(6); setNames("sabcdt");
  int s = 0, a = 1, b = 2, c = 3, d = 4, t = 5;
  addEdge(s, a, 3);  addEdge(s, c, 16); addEdge(a, b, 16); addEdge(c, d, 5);
  addEdge(b, t, 8);  addEdge(d, t, 11); addEdge(a, d, 14); addEdge(c, b, 13);
  int f = edmondsKarp(s, t);
  int cut = minCut(s, inS);
  printf("  最大流 %d，最小割容量 %d，S = {", f, cut);
  for (int v = 0; v < n; v++) if (inS[v]) printf(" %s", name[v]);
  printf(" }\n");
  assert(f == 16 && cut == 16 && isValidFlow(s, t));
  assert(inS[s] && inS[b] && inS[c] && !inS[a] && !inS[d] && !inS[t]);

  /* 2. 經典 FF 最壞例子：C = 1000，Edmonds-Karp 只要 2 次增廣 */
  printf("[FF 最壞例子，C = 1000]\n");
  initGraph(4); setNames("sabt");
  addEdge(0, 1, 1000); addEdge(0, 2, 1000); addEdge(1, 2, 1);
  addEdge(1, 3, 1000); addEdge(2, 3, 1000);
  f = edmondsKarp(0, 3);
  assert(f == 2000);

  /* 3. 有反平行邊（2→1 和 1→2 都有）的小圖：flow[][] 的寫法照樣正確 */
  printf("[反平行邊]\n");
  initGraph(4); setNames("sabt");
  addEdge(0, 1, 5); addEdge(0, 2, 3); addEdge(1, 2, 4); addEdge(2, 1, 2);
  addEdge(1, 3, 3); addEdge(2, 3, 6);
  f = edmondsKarp(0, 3);
  cut = minCut(0, inS);
  printf("  最大流 %d，最小割容量 %d\n", f, cut);
  assert(f == 8 && cut == 8 && isValidFlow(0, 3));

  /* 4. 多源多匯：源點 0、1，匯點 4、5 */
  printf("[多源多匯]\n");
  initGraph(6);
  addEdge(0, 2, 7); addEdge(1, 2, 4); addEdge(1, 3, 6);
  addEdge(2, 4, 5); addEdge(2, 3, 3); addEdge(3, 5, 8); addEdge(3, 4, 2);
  int src[] = {0, 1}, snk[] = {4, 5};
  f = multiSourceSink(src, 2, snk, 2);
  printf("  最大流 %d\n", f);
  assert(f == 14);

  /* 5. 點容量：s=0, t=3；中間點 1、2 各最多通過 4、3 */
  printf("[點容量（拆點）]\n");
  int ue[][3] = {{0, 1, 10}, {0, 2, 10}, {1, 2, 5}, {1, 3, 10}, {2, 3, 10}};
  int vcap[] = {INF, 4, 3, INF};
  f = splitVertex(4, ue, 5, vcap, 0, 3);
  printf("  最大流 %d\n", f);
  assert(f == 7);

  printf("all tests passed\n");
  return 0;
}
