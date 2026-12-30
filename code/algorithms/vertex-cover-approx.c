/* Approximation Algorithms（近似演算法）
 * - approxVertexCover()：任選一條沒被蓋到的邊，兩端都加入（2-近似）
 * - maxDegreeCover()：每次挑度數最大的點（看起來聰明，但沒有常數近似比）
 * - greedySetCover()：每次挑能新蓋最多元素的集合（H(d) 近似）
 * - approxTSPTour()：MST + 前序走訪（三角不等式成立時 2-近似）
 * main() 用窮舉的最佳解驗證近似比。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined vertex-cover-approx.c -lm
 */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

#define MAXN 16
#define INF 1e18

typedef struct { int u, v; } Edge;

/* ---------- Vertex Cover：2-近似 ---------- */
int approxVertexCover(int n, const Edge e[], int m, int inC[]) {
  int size = 0;
  for (int v = 0; v < n; v++) inC[v] = 0;
  for (int i = 0; i < m; i++) {               /* 依序找還沒被蓋到的邊 */
    int u = e[i].u, v = e[i].v;
    if (inC[u] || inC[v]) continue;           /* 已被蓋到：等於已經刪掉 */
    inC[u] = inC[v] = 1;                      /* 兩端都加入覆蓋 */
    size += 2;                                /* 和 u、v 相鄰的邊之後都會被跳過 */
  }
  return size;
}

/* ---------- Vertex Cover：挑度數最大的點（不是常數近似） ---------- */
int maxDegreeCover(int n, const Edge e[], int m, int inC[]) {
  int alive[64], left = m, size = 0;
  for (int v = 0; v < n; v++) inC[v] = 0;
  for (int i = 0; i < m; i++) alive[i] = 1;
  while (left > 0) {
    int deg[MAXN] = {0}, best = 0;
    for (int i = 0; i < m; i++)
      if (alive[i]) { deg[e[i].u]++; deg[e[i].v]++; }
    for (int v = 1; v < n; v++)
      if (deg[v] > deg[best]) best = v;      /* 度數最大的點（同分取編號小的） */
    inC[best] = 1;
    size++;
    for (int i = 0; i < m; i++)               /* 刪掉 best 蓋到的邊 */
      if (alive[i] && (e[i].u == best || e[i].v == best)) { alive[i] = 0; left--; }
  }
  return size;
}

/* 窮舉最小 vertex cover（只用來驗證，n ≤ 16） */
int optimalVertexCover(int n, const Edge e[], int m) {
  int best = n;
  for (int s = 0; s < (1 << n); s++) {
    int ok = 1, cnt = 0;
    for (int i = 0; i < m && ok; i++)
      ok = (s >> e[i].u & 1) || (s >> e[i].v & 1);
    if (!ok) continue;
    for (int v = 0; v < n; v++) cnt += s >> v & 1;
    if (cnt < best) best = cnt;
  }
  return best;
}

/* ---------- Set Cover：greedy ---------- */
int popcount(unsigned x) {
  int c = 0;
  for (; x; x &= x - 1) c++;
  return c;
}

int greedySetCover(unsigned universe, const unsigned S[], int k, int pick[]) {
  unsigned U = universe;                      /* U：還沒被蓋到的元素（位元集合） */
  int cnt = 0;
  while (U) {
    int best = -1, bestGain = 0;
    for (int i = 0; i < k; i++) {
      int gain = popcount(S[i] & U);          /* 這個集合能新蓋幾個 */
      if (gain > bestGain) { best = i; bestGain = gain; }
    }
    if (best < 0) return -1;                  /* 剩下的元素沒有集合蓋得到 */
    pick[cnt++] = best;
    U &= ~S[best];
  }
  return cnt;
}

/* 窮舉最少要幾個集合（只用來驗證） */
int optimalSetCover(unsigned universe, const unsigned S[], int k) {
  int best = k + 1;
  for (int s = 0; s < (1 << k); s++) {
    unsigned cov = 0;
    for (int i = 0; i < k; i++)
      if (s >> i & 1) cov |= S[i];
    if ((cov & universe) == universe && popcount((unsigned)s) < best) best = popcount((unsigned)s);
  }
  return best;
}

/* ---------- Metric TSP：MST + 前序走訪 ---------- */
void primMST(int n, double w[][MAXN], int parent[]) {
  double key[MAXN];
  int inT[MAXN];
  for (int v = 0; v < n; v++) { key[v] = INF; inT[v] = 0; parent[v] = -1; }
  key[0] = 0;
  for (int k = 0; k < n; k++) {
    int u = -1;
    for (int v = 0; v < n; v++)               /* 挑 key 最小、還不在樹上的點 */
      if (!inT[v] && (u < 0 || key[v] < key[u])) u = v;
    inT[u] = 1;                               /* 邊 (parent[u], u) 加入 MST */
    for (int v = 0; v < n; v++)               /* 用 u 更新其他點的 key */
      if (!inT[v] && w[u][v] < key[v]) { key[v] = w[u][v]; parent[v] = u; }
  }
}

void preorder(int u, int n, const int parent[], int tour[], int *len) {
  tour[(*len)++] = u;                         /* 第一次到達 u 才記下來 */
  for (int v = 0; v < n; v++)                 /* 子節點依編號由小到大 */
    if (parent[v] == u) preorder(v, n, parent, tour, len);
}

double approxTSPTour(int n, double w[][MAXN], int tour[]) {
  int parent[MAXN], len = 0;
  primMST(n, w, parent);                      /* (1) 以 0 為根建 MST */
  preorder(0, n, parent, tour, &len);         /* (2) 前序走訪，重複的點直接跳過 */
  double c = 0;
  for (int i = 0; i < n; i++)                 /* (3) 依序連起來，最後回到起點 */
    c += w[tour[i]][tour[(i + 1) % n]];
  return c;
}

/* 窮舉最短巡迴（固定起點 0，只用來驗證，n ≤ 9） */
double bestRest(int n, double w[][MAXN], int cur, int used, int cnt) {
  if (cnt == n) return w[cur][0];
  double best = INF;
  for (int v = 1; v < n; v++)
    if (!(used >> v & 1)) {
      double c = w[cur][v] + bestRest(n, w, v, used | 1 << v, cnt + 1);
      if (c < best) best = c;
    }
  return best;
}

double optimalTour(int n, double w[][MAXN]) {
  return bestRest(n, w, 0, 1, 1);
}

void buildEuclid(int n, const int px[], const int py[], double w[][MAXN]) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      double dx = px[i] - px[j], dy = py[i] - py[j];
      w[i][j] = sqrt(dx * dx + dy * dy);
    }
}

/* ---------- 測試 ---------- */
void showCover(const char *name, int n, const Edge e[], int m) {
  int c1[MAXN], c2[MAXN];
  int a = approxVertexCover(n, e, m, c1), g = maxDegreeCover(n, e, m, c2), o = optimalVertexCover(n, e, m);
  printf("%-8s approx = %d  maxDeg = %d  opt = %d  C = {", name, a, g, o);
  for (int v = 0; v < n; v++)
    if (c1[v]) printf(" %d", v);
  printf(" }\n");
}

unsigned rng = 12345;
int rnd(int k) { rng = rng * 1103515245u + 12345u; return (int)((rng >> 16) % (unsigned)k); }

int main(void) {
  /* 頁面上的例子 */
  Edge demo[] = {{0,1},{0,2},{1,3},{2,3},{3,4},{4,5},{4,6},{5,6}};
  Edge spider[] = {{0,1},{1,2},{0,3},{3,4},{0,5},{5,6}};
  Edge one[] = {{0,1}};
  Edge k33[] = {{0,3},{0,4},{0,5},{1,3},{1,4},{1,5},{2,3},{2,4},{2,5}};
  showCover("demo", 7, demo, 8);
  showCover("spider", 7, spider, 6);
  showCover("edge", 2, one, 1);
  showCover("K3,3", 6, k33, 9);

  /* 隨機圖：近似解一定 ≤ 2 × 最佳 */
  double worst = 0;
  for (int t = 0; t < 3000; t++) {
    int n = 2 + rnd(9), m = 0, inC[MAXN];
    Edge e[64];
    for (int u = 0; u < n; u++)
      for (int v = u + 1; v < n; v++)
        if (rnd(100) < 35) e[m++] = (Edge){u, v};
    for (int i = m - 1; i > 0; i--) { int j = rnd(i + 1); Edge x = e[i]; e[i] = e[j]; e[j] = x; }
    if (m == 0) continue;
    int a = approxVertexCover(n, e, m, inC), o = optimalVertexCover(n, e, m);
    if (a > 2 * o) { printf("ratio broken!\n"); return 1; }
    if ((double)a / o > worst) worst = (double)a / o;
  }
  printf("random VC: worst approx/opt = %.2f\n", worst);

  /* Set cover 的例子：X = {1..6} */
  unsigned S[] = {0x0E /* {1,2,3} */, 0x70 /* {4,5,6} */, 0x36 /* {1,2,4,5} */};
  int pick[8];
  int g = greedySetCover(0x7E, S, 3, pick);
  printf("set cover: greedy = %d (", g);
  for (int i = 0; i < g; i++) printf(" S%d", pick[i] + 1);
  printf(" )  opt = %d\n", optimalSetCover(0x7E, S, 3));

  /* Metric TSP 的例子 */
  int px[] = {0, 2, 4, 1, 3, 0, 4}, py[] = {0, 0, 1, 2, 3, 4, 4}, tour[MAXN], parent[MAXN];
  double w[MAXN][MAXN];
  buildEuclid(7, px, py, w);
  primMST(7, w, parent);
  double mst = 0;
  for (int v = 1; v < 7; v++) mst += w[v][parent[v]];
  double c = approxTSPTour(7, w, tour), opt = optimalTour(7, w);
  printf("TSP: MST = %.2f  tour =", mst);
  for (int i = 0; i < 7; i++) printf(" %d", tour[i]);
  printf("  length = %.2f  opt = %.2f  ratio = %.3f\n", c, opt, c / opt);

  /* 隨機點：近似巡迴一定 ≤ 2 × 最佳 */
  worst = 0;
  for (int t = 0; t < 400; t++) {
    int n = 3 + rnd(6);
    int qx[MAXN], qy[MAXN];
    for (int i = 0; i < n; i++) { qx[i] = rnd(11); qy[i] = rnd(11); }
    buildEuclid(n, qx, qy, w);
    double a = approxTSPTour(n, w, tour), o = optimalTour(n, w);
    if (o > 0 && a > 2 * o + 1e-9) { printf("TSP ratio broken!\n"); return 1; }
    if (o > 0 && a / o > worst) worst = a / o;
  }
  printf("random TSP: worst approx/opt = %.3f\n", worst);
  return 0;
}
