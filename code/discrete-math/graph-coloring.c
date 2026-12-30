/* Graph Coloring 圖的著色：greedy、Welsh–Powell、回溯求 χ(G)、chromatic polynomial（刪除收縮）
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined graph-coloring.c */
#include <stdio.h>
#include <string.h>

#define N 10                                   /* 最多頂點數 */

int n;                                         /* 頂點編號 0..n-1，印出時 +1 */
int adj[N][N];

void addEdge(int u, int v) { adj[u][v] = adj[v][u] = 1; }

int degree(int v) {
  int d = 0;
  for (int u = 0; u < n; u++) d += adj[v][u];
  return d;
}

int isProper(const int color[]) {              /* 每條邊兩端顏色都不同 */
  for (int u = 0; u < n; u++)
    for (int v = u + 1; v < n; v++)
      if (adj[u][v] && color[u] == color[v]) return 0;
  return 1;
}

/* ---------- greedy：照順序，每點給最小可用的顏色 ---------- */
int greedyColor(const int order[], int color[]) {
  int used[N + 2], maxc = 0;
  for (int v = 0; v < n; v++) color[v] = 0;    /* 0 = 還沒著色 */
  for (int i = 0; i < n; i++) {
    int v = order[i];
    for (int c = 1; c <= n + 1; c++) used[c] = 0;
    for (int u = 0; u < n; u++)
      if (adj[v][u] && color[u]) used[color[u]] = 1;   /* 已著色的鄰居用掉的顏色 */
    int c = 1;
    while (used[c]) c++;                       /* 最小可用顏色，最多 deg(v) + 1 */
    color[v] = c;
    if (c > maxc) maxc = c;
  }
  return maxc;                                 /* 這個順序用了幾種顏色 */
}

void welshPowellOrder(int order[]) {           /* 度數遞減；同度數照編號（穩定排序） */
  for (int i = 0; i < n; i++) order[i] = i;
  for (int i = 1; i < n; i++) {
    int v = order[i], j = i - 1;
    while (j >= 0 && degree(order[j]) < degree(v)) { order[j + 1] = order[j]; j--; }
    order[j + 1] = v;
  }
}

/* ---------- 回溯：求最少顏色數 χ(G) ---------- */
int col[N];

int tryColor(int v, int k) {                   /* 替 v..n-1 著色，只能用 1..k */
  if (v == n) return 1;
  for (int c = 1; c <= k; c++) {
    int ok = 1;
    for (int u = 0; u < v; u++)
      if (adj[v][u] && col[u] == c) { ok = 0; break; }
    if (!ok) continue;
    col[v] = c;
    if (tryColor(v + 1, k)) return 1;
  }
  return 0;                                    /* k 色不夠 */
}

int chromaticNumber(void) {
  int k = 1;
  while (!tryColor(0, k)) k++;                 /* 第一個塗得出來的 k 就是 χ(G) */
  return k;
}

/* ---------- chromatic polynomial：P(G) = P(G − e) − P(G / e) ---------- */
typedef struct { int alive[N]; int a[N][N]; } Graph;
typedef long long Poly[N + 1];                 /* p[i] 是 k^i 的係數 */

int aliveCount(const Graph *g) {
  int c = 0;
  for (int v = 0; v < N; v++) c += g->alive[v];
  return c;
}

int edgeCount(const Graph *g) {
  int m = 0;
  for (int u = 0; u < N; u++)
    for (int v = u + 1; v < N; v++) m += g->a[u][v];
  return m;
}

void dfsMark(const Graph *g, int v, int seen[]) {
  seen[v] = 1;
  for (int u = 0; u < N; u++)
    if (g->a[v][u] && !seen[u]) dfsMark(g, u, seen);
}

int components(const Graph *g) {
  int seen[N] = {0}, c = 0;
  for (int v = 0; v < N; v++)
    if (g->alive[v] && !seen[v]) { dfsMark(g, v, seen); c++; }
  return c;
}

int isBridge(const Graph *g, int u, int v) {   /* 拿掉 uv 之後 u、v 不連通 */
  Graph t = *g;
  int seen[N] = {0};
  t.a[u][v] = t.a[v][u] = 0;
  dfsMark(&t, u, seen);
  return !seen[v];
}

void pickEdge(const Graph *g, int *pu, int *pv) {   /* 編號最小、不是橋的邊（在某個 cycle 上） */
  for (int u = 0; u < N; u++)
    for (int v = u + 1; v < N; v++)
      if (g->a[u][v] && !isBridge(g, u, v)) { *pu = u; *pv = v; return; }
}

void contract(Graph *g, int u, int v) {        /* 把 v 併進 u：v 的鄰居改接到 u，重邊只留一條 */
  for (int w = 0; w < N; w++)
    if (g->a[v][w] && w != u) g->a[u][w] = g->a[w][u] = 1;
  for (int w = 0; w < N; w++) g->a[v][w] = g->a[w][v] = 0;
  g->a[u][u] = 0;
  g->alive[v] = 0;
}

void mulLinear(Poly p, long long c) {          /* p ← p · (k − c) */
  for (int i = N; i >= 1; i--) p[i] = p[i - 1] - c * p[i];
  p[0] = -c * p[0];
}

void completePoly(Poly p, int v) {             /* K_v：k(k − 1)(k − 2)…(k − v + 1) */
  memset(p, 0, sizeof(Poly));
  p[0] = 1;
  for (int i = 0; i < v; i++) mulLinear(p, i);
}

void forestPoly(Poly p, int v, int c) {        /* c 棵樹、共 v 點的森林：k^c (k − 1)^(v − c) */
  memset(p, 0, sizeof(Poly));
  p[0] = 1;
  for (int i = 0; i < c; i++) mulLinear(p, 0);
  for (int i = 0; i < v - c; i++) mulLinear(p, 1);
}

void chromPoly(const Graph *g, Poly p) {
  int v = aliveCount(g), m = edgeCount(g);
  if (m == v * (v - 1) / 2) { completePoly(p, v); return; }    /* 完全圖（含單一頂點） */
  int c = components(g);
  if (m == v - c) { forestPoly(p, v, c); return; }              /* 森林：沒有 cycle */
  int u = 0, w = 0;
  pickEdge(g, &u, &w);
  Graph del = *g, con = *g;
  del.a[u][w] = del.a[w][u] = 0;                                /* G − e：刪掉這條邊 */
  contract(&con, u, w);                                         /* G / e：兩端縮成一點 */
  Poly p1, p2;
  chromPoly(&del, p1);
  chromPoly(&con, p2);
  for (int i = 0; i <= N; i++) p[i] = p1[i] - p2[i];           /* P(G) = P(G − e) − P(G / e) */
}

long long evalPoly(const Poly p, long long k) { /* Horner 法代入 k */
  long long s = 0;
  for (int i = N; i >= 0; i--) s = s * k + p[i];
  return s;
}

/* ---------- 測試 ---------- */
int fails = 0;
#define CHECK(cond, msg) do { if (!(cond)) { printf("FAIL: %s\n", msg); fails++; } else printf("ok   %s\n", msg); } while (0)

void setGraph(int vn, const char *edges) {     /* edges 例："12 23 31"，頂點用 1～9、0 代表 10 */
  n = vn;
  memset(adj, 0, sizeof adj);
  for (const char *s = edges; s[0] && s[1]; s += 3) {
    int u = s[0] == '0' ? 9 : s[0] - '1', v = s[1] == '0' ? 9 : s[1] - '1';
    addEdge(u, v);
    if (!s[2]) break;
  }
}

void toGraph(Graph *g) {
  memset(g, 0, sizeof *g);
  for (int v = 0; v < n; v++) g->alive[v] = 1;
  for (int u = 0; u < n; u++)
    for (int v = 0; v < n; v++) g->a[u][v] = adj[u][v];
}

void printPoly(const Poly p) {
  int first = 1;
  for (int i = N; i >= 0; i--) {
    if (!p[i]) continue;
    long long c = p[i];
    printf("%s", c < 0 ? (first ? "-" : " - ") : (first ? "" : " + "));
    if (c < 0) c = -c;
    if (c != 1 || i == 0) printf("%lld", c);
    if (i >= 1) printf("k");
    if (i >= 2) printf("^%d", i);
    first = 0;
  }
  printf("\n");
}

void polyOf(int vn, const char *edges, Poly p) {
  Graph g;
  setGraph(vn, edges);
  toGraph(&g);
  chromPoly(&g, p);
}

int main(void) {
  Poly p;
  char msg[160];
  int order[N], color[N];

  /* 常見圖的 chromatic polynomial：和公式比對 k = 0..6 */
  struct { const char *name; int vn; const char *e; int type; } T[] = {
    { "C4", 4, "12 23 34 41", 1 }, { "C5", 5, "12 23 34 45 51", 1 }, { "C6", 6, "12 23 34 45 56 61", 1 },
    { "K4", 4, "12 13 14 23 24 34", 2 }, { "K5", 5, "12 13 14 15 23 24 25 34 35 45", 2 },
    { "P5 tree", 5, "12 23 34 45", 3 }, { "star K1,4", 5, "12 13 14 15", 3 },
  };
  for (int t = 0; t < 7; t++) {
    polyOf(T[t].vn, T[t].e, p);
    printf("P(%s) = ", T[t].name); printPoly(p);
    int ok = 1;
    for (long long k = 0; k <= 6; k++) {
      long long want = 1, vn = T[t].vn;
      if (T[t].type == 1) {                    /* C_n：(k−1)^n + (−1)^n (k−1) */
        long long q = 1; for (int i = 0; i < vn; i++) q *= k - 1;
        want = q + ((vn % 2) ? -(k - 1) : (k - 1));
      } else if (T[t].type == 2) {             /* K_n：遞降階乘 */
        for (int i = 0; i < vn; i++) want *= k - i;
      } else {                                 /* 樹：k(k−1)^(n−1) */
        want = k; for (int i = 1; i < vn; i++) want *= k - 1;
      }
      if (evalPoly(p, k) != want) ok = 0;
    }
    sprintf(msg, "%s matches formula for k=0..6", T[t].name);
    CHECK(ok, msg);
    int m = 0; for (int u = 0; u < n; u++) for (int v = u + 1; v < n; v++) m += adj[u][v];
    sprintf(msg, "%s: leading 1, k^(n-1) coeff = -m, constant 0", T[t].name);
    CHECK(p[n] == 1 && p[n - 1] == -m && p[0] == 0, msg);
  }

  /* 考古題 G3：K4 加一個葉子 */
  polyOf(5, "12 13 14 23 24 34 25", p);
  printf("P(K4+leaf) = "); printPoly(p);
  CHECK(evalPoly(p, 3) == 0 && evalPoly(p, 4) == 72 && evalPoly(p, 5) == 480, "K4+leaf: P(3)=0, P(4)=72, P(5)=480");

  /* 動畫預設圖：鑽石 K4 − e、W4、三角形加尾巴、C4 加弦 */
  polyOf(4, "12 13 23 24 34", p); printf("P(diamond) = "); printPoly(p);
  CHECK(evalPoly(p, 3) == 6 && evalPoly(p, 4) == 48, "diamond: P(3)=6, P(4)=48");
  polyOf(5, "12 23 34 41 15 25 35 45", p); printf("P(W4) = "); printPoly(p);
  CHECK(evalPoly(p, 2) == 0 && evalPoly(p, 3) == 6, "W4: P(2)=0, P(3)=6");
  polyOf(6, "12 23 34 45 51 16 26 36 46 56", p); printf("P(W5) = "); printPoly(p);
  CHECK(evalPoly(p, 3) == 0 && evalPoly(p, 4) == 120, "W5: P(3)=0, P(4)=120");

  /* χ(G)：回溯 */
  setGraph(10, "12 23 34 45 51 16 27 38 49 50 68 80 07 79 96");   /* Petersen：外圈 1-5、內圈五角星 6-0 */
  CHECK(chromaticNumber() == 3, "Petersen chi = 3");
  {
    Graph g; toGraph(&g); chromPoly(&g, p);
    printf("P(Petersen) = "); printPoly(p);
    CHECK(evalPoly(p, 3) == 120, "Petersen: 120 proper 3-colorings");
  }
  setGraph(6, "12 23 34 45 51 16 26 36 46 56");
  CHECK(chromaticNumber() == 4, "W5 chi = 4");
  setGraph(7, "12 23 34 45 56 61 17 27 37 47 57 67");
  CHECK(chromaticNumber() == 3, "W6 chi = 3");

  /* greedy：冠狀圖（1-4 與 5-8，i 和 j+4 相鄰當 i != j） */
  setGraph(8, "16 17 18 25 27 28 35 36 38 45 46 47");
  int bad[8] = {0, 4, 1, 5, 2, 6, 3, 7};
  int k1 = greedyColor(bad, color);
  CHECK(k1 == 4 && isProper(color), "crown, order 1 5 2 6 3 7 4 8: greedy uses 4");
  welshPowellOrder(order);
  int k2 = greedyColor(order, color);
  CHECK(k2 == 2 && isProper(color), "crown, Welsh-Powell: 2 colors");
  CHECK(chromaticNumber() == 2, "crown chi = 2");

  /* 考試排程例子：7 門課 */
  setGraph(7, "12 13 14 23 25 34 36 45 47 56 67");
  for (int i = 0; i < n; i++) order[i] = i;
  int k3 = greedyColor(order, color);
  printf("exam schedule greedy(1..7) uses %d: ", k3);
  for (int v = 0; v < n; v++) printf("%d ", color[v]);
  printf("\n");
  welshPowellOrder(order);
  int k4 = greedyColor(order, color);
  printf("exam schedule WP order: ");
  for (int i = 0; i < n; i++) printf("%d ", order[i] + 1);
  printf("uses %d, chi = %d\n", k4, chromaticNumber());
  CHECK(isProper(color), "exam schedule coloring proper");

  printf(fails ? "%d FAILED\n" : "ALL PASSED\n", fails);
  return fails != 0;
}
