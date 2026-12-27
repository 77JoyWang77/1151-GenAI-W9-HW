/* Connectivity（連通性）
 * 連通元件、割點與橋、點連通度 κ、邊連通度 λ、強連通與弱連通、A^k 數 walk
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined connectivity.c
 */
#include <stdio.h>
#include <string.h>

#define N 12
int g[N][N];                                   /* 相鄰矩陣：g[u][v] = u 到 v 的邊數 */
int n;                                         /* 頂點數，編號 0..n-1 */
int out[N];                                    /* out[v] = 1：v 暫時被拿掉 */
int comp[N];                                   /* comp[v] = v 屬於第幾個連通元件（從 1 起算） */

void reset(int vertices) {
  n = vertices;
  memset(g, 0, sizeof g);
  memset(out, 0, sizeof out);
}

void addEdge(int u, int v) { g[u][v]++; g[v][u]++; }   /* 無向邊 */
void addArc(int u, int v) { g[u][v]++; }               /* 有向邊 u → v */

/* ---------- 連通元件：從每個還沒標記的點做一次 DFS ---------- */
void dfs(int v, int c) {
  comp[v] = c;
  for (int u = 0; u < n; u++)
    if (g[v][u] && !out[u] && !comp[u]) dfs(u, c);   /* 有邊、沒被拿掉、還沒走過 */
}

int components(void) {                         /* 回傳連通元件的個數（不算被拿掉的點） */
  int count = 0;
  memset(comp, 0, sizeof comp);
  for (int v = 0; v < n; v++)
    if (!out[v] && !comp[v]) dfs(v, ++count);  /* 新的起點 = 新的元件 */
  return count;
}

/* ---------- 割點與橋：拿掉看看，元件數有沒有變多 ---------- */
int isCutVertex(int v) {
  int before = components();
  out[v] = 1;
  int after = components();
  out[v] = 0;
  return after > before;
}

int isBridge(int u, int v) {                   /* 假設 u、v 之間有邊 */
  int before = components();
  g[u][v]--; g[v][u]--;                        /* 暫時拿掉一條 u–v 邊（重邊只拿一條） */
  int after = components();
  g[u][v]++; g[v][u]++;
  return after > before;
}

/* ---------- κ(G)：最少拿掉幾個點，圖就不連通 ---------- */
int tryRemove(int from, int k) {               /* 從 from 之後再挑 k 個點拿掉，能不能弄斷？ */
  if (k == 0) return components() > 1;
  for (int v = from; v < n; v++) {
    out[v] = 1;
    int ok = tryRemove(v + 1, k - 1);
    out[v] = 0;
    if (ok) return 1;
  }
  return 0;
}

int kappa(void) {
  for (int k = 0; k < n - 1; k++)              /* 由小到大試：拿掉 k 個點 */
    if (tryRemove(0, k)) return k;
  return n - 1;                                /* 完全圖：拿到只剩一點都還連通 */
}

/* ---------- λ(G)：最少拿掉幾條邊，圖就不連通 ---------- */
int lambda(void) {                             /* 枚舉切法 (S, V − S)，數跨過去的邊 */
  int best = -1;
  for (int S = 1; S < (1 << n) - 1; S++) {
    if (!(S & 1)) continue;                    /* 固定頂點 0 在 S：同一個切法只算一次 */
    int cross = 0;
    for (int u = 0; u < n; u++)
      for (int v = 0; v < n; v++)
        if ((S >> u & 1) && !(S >> v & 1)) cross += g[u][v];
    if (best < 0 || cross < best) best = cross;
  }
  return best < 0 ? 0 : best;
}

int minDegree(void) {                          /* δ(G) */
  int best = -1;
  for (int v = 0; v < n; v++) {
    int d = 0;
    for (int u = 0; u < n; u++) d += g[v][u];
    if (best < 0 || d < best) best = d;
  }
  return best;
}

/* ---------- 有向圖：強連通與弱連通 ---------- */
void reach(int s, int mode, int seen[N]) {     /* mode 0：順向，1：逆向，2：忽略方向 */
  seen[s] = 1;
  for (int u = 0; u < n; u++) {
    int e = mode == 0 ? g[s][u] : mode == 1 ? g[u][s] : g[s][u] + g[u][s];
    if (e && !seen[u]) reach(u, mode, seen);
  }
}

int stronglyConnected(void) {                  /* 0 走得到所有點，而且所有點走得到 0 */
  int fwd[N] = {0}, back[N] = {0};
  reach(0, 0, fwd);
  reach(0, 1, back);
  for (int v = 0; v < n; v++)
    if (!fwd[v] || !back[v]) return 0;
  return 1;
}

int weaklyConnected(void) {                    /* 把邊當成無向邊之後連通 */
  int seen[N] = {0};
  reach(0, 2, seen);
  for (int v = 0; v < n; v++)
    if (!seen[v]) return 0;
  return 1;
}

/* ---------- A^k 數 walk：只算第 s 列 ---------- */
void walksFrom(int s, int k, long long cnt[N]) {   /* cnt[v] = (A^k)[s][v] */
  long long nxt[N];
  for (int v = 0; v < n; v++) cnt[v] = (v == s);   /* 長度 0：只有站在原地這一種 */
  for (int step = 1; step <= k; step++) {
    for (int v = 0; v < n; v++) {
      nxt[v] = 0;
      for (int u = 0; u < n; u++)
        nxt[v] += cnt[u] * g[u][v];            /* 最後一步走 u → v */
    }
    memcpy(cnt, nxt, sizeof nxt);
  }
}

/* ---------- 測試 ---------- */
static void listCuts(const char *name) {
  printf("%s: components=%d  cut vertices:", name, components());
  for (int v = 0; v < n; v++) if (isCutVertex(v)) printf(" %c", 'a' + v);
  printf("  bridges:");
  for (int u = 0; u < n; u++)
    for (int v = u + 1; v < n; v++)
      if (g[u][v] && isBridge(u, v)) printf(" %c%c", 'a' + u, 'a' + v);
  printf("\n");
}

static void klm(const char *name) {
  printf("%s: kappa=%d lambda=%d delta=%d\n", name, kappa(), lambda(), minDegree());
}

static void edges(const char *list) {          /* "ab bc" 形式 */
  for (const char *p = list; *p; ) {
    if (*p == ' ') { p++; continue; }
    addEdge(p[0] - 'a', p[1] - 'a');
    p += 2;
  }
}

int main(void) {
  long long cnt[N];

  /* ncu-113-math-14：割點 b、c、e；橋 ab、ce */
  reset(8); edges("ab bc bd cd ce ef fg eg eh gh");
  listCuts("ncu-113-14");

  /* ncu-114-math-19：κ = 2、λ = 3、δ = 3 */
  reset(7); edges("ab ag af bg bc gf cd cf ce df de ef");
  klm("ncu-114-19");

  /* 兩個 K4 用兩條邊接起來：κ = 1 < λ = 2 < δ = 3 */
  reset(8); edges("ab ac ad bc bd cd ef eg eh fg fh gh ae be");
  klm("two-K4"); listCuts("two-K4");

  /* 兩個三角形接一條橋 vs C6 加一條對角線（度數序列相同） */
  reset(6); edges("ab bc ca de ef fd cd"); klm("tri-bridge-tri"); listCuts("tri-bridge-tri");
  reset(6); edges("ab bc cd de ef fa ad"); klm("C6+chord"); listCuts("C6+chord");

  /* 特殊圖的 κ、λ、δ */
  reset(5); for (int i = 0; i < 5; i++) for (int j = i + 1; j < 5; j++) addEdge(i, j); klm("K5");
  reset(6); for (int i = 0; i < 6; i++) addEdge(i, (i + 1) % 6); klm("C6");
  reset(6); for (int i = 0; i < 5; i++) addEdge(i, i + 1); klm("P6");
  reset(5); for (int i = 0; i < 2; i++) for (int j = 2; j < 5; j++) addEdge(i, j); klm("K2,3");
  reset(7); for (int i = 0; i < 3; i++) for (int j = 3; j < 7; j++) addEdge(i, j); klm("K3,4");
  reset(8); for (int v = 0; v < 8; v++) for (int b = 0; b < 3; b++) if (v < (v ^ (1 << b))) addEdge(v, v ^ (1 << b)); klm("Q3");
  reset(6); for (int i = 1; i <= 5; i++) { addEdge(0, i); addEdge(i, i % 5 + 1); } klm("W5");
  reset(10); for (int i = 0; i < 5; i++) { addEdge(i, (i + 1) % 5); addEdge(i, i + 5); addEdge(5 + i, 5 + (i + 2) % 5); } klm("Petersen");
  reset(1); klm("K1");

  /* ncu-110-math-5：b→a、a→e、a→d、e→b、e→d、d→b、b→c、d→c（a..e = 0..4） */
  reset(5);
  addArc(1, 0); addArc(0, 4); addArc(0, 3); addArc(4, 1); addArc(4, 3); addArc(3, 1); addArc(1, 2); addArc(3, 2);
  printf("ncu-110-5: strong=%d weak=%d\n", stronglyConnected(), weaklyConnected());
  addArc(2, 0);                                /* 補一條 c → a 就強連通 */
  printf("ncu-110-5 + c->a: strong=%d weak=%d\n", stronglyConnected(), weaklyConnected());

  /* ccu-114-math-8-b：K5 長度 6 的 walk：相異兩點 819、回到自己 820 */
  reset(5); for (int i = 0; i < 5; i++) for (int j = i + 1; j < 5; j++) addEdge(i, j);
  walksFrom(0, 6, cnt);
  printf("K5 length 6 from a: to a=%lld to b=%lld\n", cnt[0], cnt[1]);
  reset(4); for (int i = 0; i < 4; i++) for (int j = i + 1; j < 4; j++) addEdge(i, j);
  walksFrom(0, 5, cnt); printf("K4 length 5: to a=%lld to b=%lld\n", cnt[0], cnt[1]);
  walksFrom(0, 4, cnt); printf("K4 length 4: to a=%lld to b=%lld\n", cnt[0], cnt[1]);
  return 0;
}
