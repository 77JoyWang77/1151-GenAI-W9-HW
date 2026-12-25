/* Articulation Points & Biconnected Components（關節點與雙連通元件）完整程式：
   只用來編譯驗證，頁面上的片段都從這裡取出 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXV 20
#define MAXE 60
#define MIN2(a, b) ((a) < (b) ? (a) : (b))

typedef struct Node {
  int v;                                 /* 相鄰的頂點編號 */
  struct Node *next;
} Node;

int n;                                   /* 頂點數，編號 0 ~ n-1 */
Node *list[MAXV];                        /* 相鄰串列，依編號由小到大 */
int dfn[MAXV];                           /* DFS 拜訪順序，從 1 開始；0 表示還沒拜訪 */
int low[MAXV];                           /* 從 u 的子樹最多走一條 back edge 能到的最小 dfn */
int num;                                 /* 目前發到第幾號 dfn */
int isAP[MAXV];                          /* isAP[u] = 1：u 是關節點 */
int stackU[MAXE], stackW[MAXE], top = -1;   /* bicon() 用的邊 stack */
int nComp;                               /* 找到幾個雙連通元件 */

/* ---------- 建圖：串列依編號由小到大排好（考題常說「編號小的先走」） ---------- */
void insertSorted(int v, int w) {
  Node **pp = &list[v];
  while (*pp != NULL && (*pp)->v < w) pp = &(*pp)->next;
  Node *p = malloc(sizeof(Node));
  p->v = w;
  p->next = *pp;
  *pp = p;
}

void addEdge(int u, int v) {             /* 無向圖：兩邊都要記 */
  insertSorted(u, v);
  insertSorted(v, u);
}

void freeGraph(void) {
  for (int v = 0; v < MAXV; v++) {
    while (list[v] != NULL) {
      Node *p = list[v];
      list[v] = p->next;
      free(p);
    }
  }
}

void reset(void) {
  for (int i = 0; i < n; i++) dfn[i] = low[i] = isAP[i] = 0;
  num = 0;
  top = -1;
  nComp = 0;
}

/* ---------- 只求關節點與 bridge：dfn、low 一次 DFS 算完 ---------- */
void dfnlow(int u, int v) {              /* v：u 在 DFS 樹上的父節點，根傳 -1 */
  int children = 0;
  dfn[u] = low[u] = ++num;
  for (Node *p = list[u]; p != NULL; p = p->next) {
    int w = p->v;
    if (dfn[w] == 0) {                   /* (u, w) 是 tree edge，w 是 u 的子節點 */
      children++;
      dfnlow(w, u);
      low[u] = MIN2(low[u], low[w]);     /* 子節點爬得到的，u 也爬得到 */
      if (v != -1 && low[w] >= dfn[u])   /* w 的子樹爬不到 u 的上面 */
        isAP[u] = 1;
      if (low[w] > dfn[u])               /* 連 u 都爬不回來：(u, w) 是 bridge */
        printf("bridge (%d, %d)\n", u, w);
    } else if (w != v)                   /* 走過的頂點且不是父節點：back edge */
      low[u] = MIN2(low[u], dfn[w]);
  }
  if (v == -1 && children >= 2)          /* 根：有兩個以上子節點才是關節點 */
    isAP[u] = 1;
}

/* ---------- 邊 stack ---------- */
void push(int u, int w) {
  top++;
  stackU[top] = u;
  stackW[top] = w;
}

void pop(int *u, int *w) {
  *u = stackU[top];
  *w = stackW[top];
  top--;
}

/* ---------- 雙連通元件：同一次 DFS，把邊放進 stack，在 u 隔開子樹時整批 pop ---------- */
void bicon(int u, int v) {               /* v：u 在 DFS 樹上的父節點，根傳 -1 */
  int children = 0;
  dfn[u] = low[u] = ++num;
  for (Node *p = list[u]; p != NULL; p = p->next) {
    int w = p->v;
    if (w == v) continue;                /* 回到父節點的那條是 tree edge 本身，不是 back edge */
    if (dfn[w] == 0) {                   /* (u, w) 是 tree edge */
      push(u, w);
      children++;
      bicon(w, u);
      low[u] = MIN2(low[u], low[w]);
      if (low[w] >= dfn[u]) {            /* w 的子樹只能經過 u 才到得了外面 */
        if (v != -1) isAP[u] = 1;        /* 根另外判斷 */
        if (low[w] > dfn[u]) printf("bridge (%d, %d)\n", u, w);
        int x, y;
        printf("component:");
        do {                             /* pop 到 (u, w) 為止，這些邊是一個元件 */
          pop(&x, &y);
          printf(" (%d,%d)", x, y);
        } while (!(x == u && y == w));
        printf("\n");
        nComp++;
      }
    } else if (dfn[w] < dfn[u]) {        /* 往祖先的 back edge；另一頭來的同一條邊不再 push */
      push(u, w);
      low[u] = MIN2(low[u], dfn[w]);
    }
  }
  if (v == -1 && children >= 2)          /* 根：有兩個以上子節點才是關節點 */
    isAP[u] = 1;
}

/* ---------- 暴力驗算：拿掉頂點 x 之後，還剩幾個連通塊 ---------- */
int seen[MAXV];
void flood(int u, int x) {
  seen[u] = 1;
  for (Node *p = list[u]; p != NULL; p = p->next)
    if (p->v != x && !seen[p->v]) flood(p->v, x);
}

int pieces(int x) {
  int c = 0;
  memset(seen, 0, sizeof(seen));
  for (int i = 0; i < n; i++)
    if (i != x && !seen[i]) {
      c++;
      flood(i, x);
    }
  return c;
}

void printTable(const char *name) {
  printf("v   :");
  for (int i = 0; i < n; i++) printf(" %2d", i);
  printf("\ndfn :");
  for (int i = 0; i < n; i++) printf(" %2d", dfn[i]);
  printf("\nlow :");
  for (int i = 0; i < n; i++) printf(" %2d", low[i]);
  printf("\n%s AP:", name);
  for (int i = 0; i < n; i++) if (isAP[i]) printf(" %d", i);
  printf("\n");
}

int check(void) {                        /* isAP[] 是否和暴力法一致 */
  int base = pieces(-1), ok = 1;
  for (int x = 0; x < n; x++) {
    int ap = pieces(x) > base;
    if (ap != isAP[x]) {
      printf("  mismatch at %d\n", x);
      ok = 0;
    }
  }
  return ok;
}

void run(const char *title, int nv, const int (*e)[2], int ne, int start) {
  n = nv;
  for (int i = 0; i < ne; i++) addEdge(e[i][0], e[i][1]);
  printf("==== %s ====\n", title);
  reset();
  dfnlow(start, -1);
  for (int i = 0; i < n; i++) if (dfn[i] == 0) dfnlow(i, -1);
  printTable("dfnlow");
  int ok1 = check();
  reset();
  bicon(start, -1);
  for (int i = 0; i < n; i++) if (dfn[i] == 0) bicon(i, -1);
  printTable("bicon ");
  int ok2 = check();
  printf("components = %d, brute-force check: %s\n\n", nComp, ok1 && ok2 ? "OK" : "FAIL");
  freeGraph();
}

int main(void) {
  /* 頁面範例圖：10 個頂點、12 條邊，從 0 開始 */
  const int g1[][2] = {{0, 1}, {0, 2}, {1, 2}, {1, 3}, {3, 4}, {3, 5}, {4, 5},
                       {4, 6}, {6, 7}, {6, 8}, {7, 8}, {0, 9}};
  run("demo", 10, g1, 12, 0);

  /* 字母題 A=0, B=1, ...：A 起點、字母小的先走 */
  const int g2[][2] = {{0, 1}, {0, 3}, {0, 2}, {1, 3}, {1, 4}, {3, 4}, {2, 5}, {2, 6}, {5, 6}};
  run("letters-7", 7, g2, 9, 0);

  const int g3[][2] = {{0, 1}, {0, 3}, {1, 3}, {3, 2}, {2, 6}, {2, 5}, {6, 5},
                       {5, 4}, {4, 7}, {4, 8}, {7, 8}};
  run("letters-9", 9, g3, 11, 0);

  /* 非連通、含孤立邊與樹 */
  const int g4[][2] = {{0, 1}, {1, 2}, {1, 3}, {4, 5}, {5, 6}, {6, 4}};
  run("forest", 7, g4, 6, 0);
  return 0;
}
