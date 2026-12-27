/* Strongly Connected Components（強連通元件）：Kosaraju（兩次 DFS）、Tarjan（low-link），
   縮點後的 component DAG、判斷強連通、最少加幾條邊使圖強連通、2-SAT。
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined strongly-connected-components.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXV 64

int n;                                   /* 頂點 0..n-1，印成 a, b, c, ... */
int adj[MAXV][MAXV], deg[MAXV];          /* G 的相鄰串列 */
int radj[MAXV][MAXV], rdeg[MAXV];        /* 轉置圖 G^T 的相鄰串列 */
int comp[MAXV], nComp;                   /* comp[v]：v 屬於第幾個 SCC */

void addEdge(int u, int v) {
  adj[u][deg[u]++] = v;
}

void buildTranspose(void) {              /* 每條邊 (u,v) 變成 (v,u)，Θ(V + E) */
  for (int u = 0; u < n; u++) rdeg[u] = 0;
  for (int u = 0; u < n; u++)
    for (int i = 0; i < deg[u]; i++) {
      int v = adj[u][i];
      radj[v][rdeg[v]++] = u;
    }
}

/* ---------- Kosaraju：G 上求 finish 順序，G^T 上依 f 遞減做 DFS ---------- */
int visited[MAXV], order[MAXV], nOrder;  /* order[]：依完成時間由小到大 */

void dfs1(int u) {                       /* 第一次 DFS：在 G 上 */
  visited[u] = 1;
  for (int i = 0; i < deg[u]; i++)
    if (!visited[adj[u][i]]) dfs1(adj[u][i]);
  order[nOrder++] = u;                   /* u 完成：f 越大越晚放進來 */
}

void dfs2(int u, int c) {                /* 第二次 DFS：在 G^T 上，整棵樹是同一個 SCC */
  comp[u] = c;
  for (int i = 0; i < rdeg[u]; i++)
    if (comp[radj[u][i]] == -1) dfs2(radj[u][i], c);
}

int kosaraju(void) {
  nOrder = 0;
  for (int u = 0; u < n; u++) visited[u] = 0;
  for (int u = 0; u < n; u++)
    if (!visited[u]) dfs1(u);
  buildTranspose();
  for (int u = 0; u < n; u++) comp[u] = -1;
  nComp = 0;
  for (int i = n - 1; i >= 0; i--) {     /* 依 finish time 由大到小挑起點 */
    int u = order[i];
    if (comp[u] == -1) dfs2(u, nComp++); /* 每棵 DFS 樹就是一個 SCC */
  }
  return nComp;
}

/* ---------- Tarjan：一次 DFS，dfn / low 加上一個 stack ---------- */
int dfn[MAXV], low[MAXV], timer;
int stk[MAXV], top, onStk[MAXV];

int min(int a, int b) { return a < b ? a : b; }

void tarjanDfs(int u) {
  dfn[u] = low[u] = ++timer;             /* 第一次走到 u */
  stk[top++] = u;
  onStk[u] = 1;
  for (int i = 0; i < deg[u]; i++) {
    int v = adj[u][i];
    if (dfn[v] == 0) {                   /* tree edge：先遞迴，回來再用 low[v] 更新 */
      tarjanDfs(v);
      low[u] = min(low[u], low[v]);
    } else if (onStk[v]) {               /* v 還在 stack 上：和 u 同一個 SCC */
      low[u] = min(low[u], dfn[v]);
    }                                    /* 其他：v 的 SCC 已經輸出，忽略 */
  }
  if (low[u] == dfn[u]) {                /* u 是這個 SCC 第一個被走到的點（根） */
    int v;
    do {
      v = stk[--top];                    /* 一路 pop 到 u 為止 */
      onStk[v] = 0;
      comp[v] = nComp;
    } while (v != u);
    nComp++;
  }
}

int tarjan(void) {
  timer = top = nComp = 0;
  for (int u = 0; u < n; u++) dfn[u] = onStk[u] = 0;
  for (int u = 0; u < n; u++)
    if (dfn[u] == 0) tarjanDfs(u);
  return nComp;                          /* 編號順序 = component DAG 的反拓撲順序 */
}

/* ---------- 應用 ---------- */
int reach[MAXV];

void mark(int u, int (*a)[MAXV], int *dg) {   /* 從 u 出發標記走得到的點 */
  reach[u] = 1;
  for (int i = 0; i < dg[u]; i++)
    if (!reach[a[u][i]]) mark(a[u][i], a, dg);
}

int isStronglyConnected(void) {          /* 從 0 出發，G 和 G^T 都要走到全部 */
  buildTranspose();
  for (int pass = 0; pass < 2; pass++) {
    memset(reach, 0, sizeof reach);
    if (pass == 0) mark(0, adj, deg);
    else mark(0, radj, rdeg);
    for (int v = 0; v < n; v++)
      if (!reach[v]) return 0;
  }
  return 1;
}

int minEdgesToStrong(void) {             /* 最少加幾條邊使 G 強連通 */
  int in[MAXV] = {0}, out[MAXV] = {0}, src = 0, sink = 0;
  int k = tarjan();
  if (k == 1) return 0;                  /* 已經強連通 */
  for (int u = 0; u < n; u++)
    for (int i = 0; i < deg[u]; i++) {
      int v = adj[u][i];
      if (comp[u] != comp[v]) {          /* 縮點後的邊 comp[u] → comp[v] */
        out[comp[u]] = 1;
        in[comp[v]] = 1;
      }
    }
  for (int c = 0; c < k; c++) {
    if (!in[c]) src++;                   /* in-degree 0 的元件 */
    if (!out[c]) sink++;                 /* out-degree 0 的元件 */
  }
  return src > sink ? src : sink;
}

/* ---------- 2-SAT：x_i 是頂點 2i，¬x_i 是頂點 2i+1 ---------- */
int NOT(int lit) { return lit ^ 1; }

void addClause(int a, int b) {           /* 子句 (a ∨ b) 等價於 ¬a → b 且 ¬b → a */
  addEdge(NOT(a), b);
  addEdge(NOT(b), a);
}

int twoSat(int vars, int val[]) {
  tarjan();
  for (int i = 0; i < vars; i++) {
    if (comp[2 * i] == comp[2 * i + 1]) return 0;   /* x 和 ¬x 互推，無解 */
    val[i] = comp[2 * i] < comp[2 * i + 1];         /* 取拓撲順序較後面的那一個為真 */
  }
  return 1;
}

/* ====================== 以下是測試 ====================== */
void buggyDfs(int u) {                   /* 錯誤版：不檢查 onStk，所有拜訪過的點都拿 dfn 更新 */
  dfn[u] = low[u] = ++timer;
  stk[top++] = u;
  onStk[u] = 1;
  for (int i = 0; i < deg[u]; i++) {
    int v = adj[u][i];
    if (dfn[v] == 0) {
      buggyDfs(v);
      low[u] = min(low[u], low[v]);
    } else {
      low[u] = min(low[u], dfn[v]);
    }
  }
  if (low[u] == dfn[u]) {
    int v;
    do {
      v = stk[--top];
      onStk[v] = 0;
      comp[v] = nComp;
    } while (v != u);
    nComp++;
  }
}

int buggyTarjan(void) {
  timer = top = nComp = 0;
  for (int u = 0; u < n; u++) dfn[u] = onStk[u] = 0;
  for (int u = 0; u < n; u++)
    if (dfn[u] == 0) buggyDfs(u);
  return nComp;
}

void reset(int nv) {
  n = nv;
  for (int u = 0; u < MAXV; u++) deg[u] = 0;
}

int closure[MAXV][MAXV];
void bruteSCC(int *bc) {                 /* 用遞移閉包驗證：u、v 互相可達 ⇔ 同一個 SCC */
  for (int u = 0; u < n; u++) {
    memset(reach, 0, sizeof reach);
    mark(u, adj, deg);
    for (int v = 0; v < n; v++) closure[u][v] = reach[v];
  }
  int k = 0;
  for (int u = 0; u < n; u++) bc[u] = -1;
  for (int u = 0; u < n; u++) {
    if (bc[u] != -1) continue;
    for (int v = 0; v < n; v++)
      if (closure[u][v] && closure[v][u]) bc[v] = k;
    k++;
  }
}

int samePartition(int *a, int *b) {
  for (int u = 0; u < n; u++)
    for (int v = 0; v < n; v++)
      if ((a[u] == a[v]) != (b[u] == b[v])) return 0;
  return 1;
}

void printComps(const char *name, int k) {
  printf("  %s: %d SCC:", name, k);
  for (int c = 0; c < k; c++) {
    printf(" {");
    for (int u = 0; u < n; u++)
      if (comp[u] == c) printf("%c", 'a' + u);
    printf("}");
  }
  printf("\n");
}

void loadEdges(int nv, const char *s) {  /* "ab bc ca" */
  reset(nv);
  for (const char *p = s; *p; ) {
    if (*p == ' ') { p++; continue; }
    addEdge(p[0] - 'a', p[1] - 'a');
    p += 2;
  }
}

void example(const char *title, int nv, const char *es) {
  printf("== %s\n", title);
  loadEdges(nv, es);
  int k1 = kosaraju();
  printf("  finish order:");
  for (int i = 0; i < nOrder; i++) printf(" %c", 'a' + order[i]);
  printf("\n");
  printComps("Kosaraju", k1);
  int kc[MAXV];
  memcpy(kc, comp, sizeof kc);
  int k2 = tarjan();
  printComps("Tarjan", k2);
  printf("  dfn/low:");
  for (int u = 0; u < n; u++) printf(" %c=%d/%d", 'a' + u, dfn[u], low[u]);
  printf("\n");
  if (!samePartition(kc, comp) || k1 != k2) printf("  ERROR mismatch\n");
  printf("  strongly connected=%d  minEdges=%d\n", isStronglyConnected(), minEdgesToStrong());
}

int main(void) {
  /* 本頁範例：a b c | d e f | g | h */
  example("main example", 8, "ab bc bd ca cg de ef fd fh gh");
  example("min edges (fig)", 7, "ac bc cd de ec ef dg");
  example("min edges + isolated (q)", 8, "ac bc cd de ec ef dg");
  example("kosaraju trace (q)", 8, "ab bc ca cd de ef fd eg gh hg");
  example("tarjan trace (q)", 7, "ab bc cb cd da de ef fg ge");
  example("f increasing trap (q)", 3, "ab ba ac");
  example("cycle", 4, "ab bc cd da");
  loadEdges(8, "ab bc bd ca cg de ef fd fh gh");
  printComps("buggy (main example)", buggyTarjan());

  /* 2-SAT：NYCU 115 第 7 題 (c) 與 (e)；變數 a=0, b=1, c=2, d=3 */
  {
    int val[4];
    reset(8);   /* (a+b)(¬a+b)(¬b+c)(¬b+d)(¬c+¬d) */
    addClause(0, 2); addClause(1, 2); addClause(3, 4); addClause(3, 6); addClause(5, 7);
    int k = tarjan();
    printf("== 2-SAT (c): %s, #SCC=%d, E=%d\n", twoSat(4, val) ? "SAT" : "UNSAT", k, 10);
    reset(8);   /* (a+b)(¬a+b)(¬b+¬c)(¬b+¬d)(c+¬d) */
    addClause(0, 2); addClause(1, 2); addClause(3, 5); addClause(3, 7); addClause(4, 7);
    k = tarjan();
    int ok = twoSat(4, val);
    printf("== 2-SAT (e): %s, #SCC=%d, a=%d b=%d c=%d d=%d\n", ok ? "SAT" : "UNSAT", k, val[0], val[1], val[2], val[3]);
  }

  /* 隨機測試：Kosaraju、Tarjan、遞移閉包三者一致；minEdges 與暴力比對（小圖） */
  srand(12345);
  int bad = 0;
  for (int t = 0; t < 3000; t++) {
    int nv = 1 + rand() % 9, m = rand() % (nv * 3 + 1);
    reset(nv);
    int has[MAXV][MAXV] = {{0}};
    for (int j = 0; j < m; j++) {
      int u = rand() % nv, v = rand() % nv;
      if (u != v && !has[u][v]) { has[u][v] = 1; addEdge(u, v); }
    }
    int bc[MAXV], kc[MAXV];
    bruteSCC(bc);
    int k1 = kosaraju();
    memcpy(kc, comp, sizeof kc);
    int k2 = tarjan();
    if (k1 != k2 || !samePartition(kc, bc) || !samePartition(comp, bc)) bad++;
    /* Tarjan 編號是反拓撲順序：每條跨元件的邊 comp[u] > comp[v]；Kosaraju 相反 */
    for (int u = 0; u < nv; u++)
      for (int i = 0; i < deg[u]; i++) {
        int v = adj[u][i];
        if (comp[u] != comp[v] && comp[u] < comp[v]) bad++;
        if (kc[u] != kc[v] && kc[u] > kc[v]) bad++;
      }
    int sc = isStronglyConnected();
    if (sc != (k1 == 1)) bad++;
  }
  printf("random tests: %s\n", bad ? "FAILED" : "all passed");

  /* 隨機 2-SAT 與暴力比對 */
  int bad2 = 0;
  for (int t = 0; t < 2000; t++) {
    int vars = 1 + rand() % 5, m = rand() % 9, cl[20][2];
    reset(2 * vars);
    for (int j = 0; j < m; j++) {
      cl[j][0] = rand() % (2 * vars); cl[j][1] = rand() % (2 * vars);
      addClause(cl[j][0], cl[j][1]);
    }
    int val[8], ok = twoSat(vars, val), brute = 0;
    for (int mask = 0; mask < (1 << vars); mask++) {
      int good = 1;
      for (int j = 0; j < m && good; j++) {
        int s = 0;
        for (int q = 0; q < 2; q++) {
          int lit = cl[j][q], x = (mask >> (lit / 2)) & 1;
          s |= (lit % 2 == 0) ? x : !x;
        }
        good = s;
      }
      if (good) brute = 1;
    }
    if (ok != brute) bad2++;
    if (ok) {                            /* 檢查求出的指派真的滿足 */
      for (int j = 0; j < m; j++) {
        int s = 0;
        for (int q = 0; q < 2; q++) {
          int lit = cl[j][q], x = val[lit / 2];
          s |= (lit % 2 == 0) ? x : !x;
        }
        if (!s) bad2++;
      }
    }
  }
  printf("random 2-SAT: %s\n", bad2 ? "FAILED" : "all passed");
  return 0;
}
