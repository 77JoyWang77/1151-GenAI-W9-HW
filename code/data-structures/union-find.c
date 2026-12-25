/* Set Representation (Union-Find) 集合表示法
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined union-find.c
 */
#include <stdio.h>

#define MAXN 100

int parent[MAXN];                        /* parent[i] < 0：i 是根；否則是 i 的父節點 */
int n;

void initSets(int size) {
  n = size;
  for (int i = 0; i < n; i++)
    parent[i] = -1;                      /* 一開始每個元素自成一個集合，自己就是根 */
}

/* ---------- simple find / simple union ---------- */
int simpleFind(int i) {
  while (parent[i] >= 0)                 /* 沿著 parent 往上走，直到負數（根） */
    i = parent[i];
  return i;
}

void simpleUnion(int i, int j) {         /* i、j 都是根：j 整棵接到 i 底下 */
  parent[j] = i;
}

/* ---------- weighting rule：union by size ---------- */
void unionBySize(int i, int j) {         /* i、j 都是根，parent[根] = -(節點數) */
  if (parent[i] > parent[j]) {           /* i 的節點比較少：交換，讓 i 是大的那棵 */
    int t = i; i = j; j = t;
  }
  parent[i] += parent[j];                /* 新的根 i 記錄合併後的節點總數 */
  parent[j] = i;                         /* 小的（或一樣大的）j 接到 i 底下 */
}

/* ---------- union by height（rank） ---------- */
void unionByHeight(int i, int j) {       /* i、j 都是根，parent[根] = -(高度) */
  if (parent[i] > parent[j]) {           /* i 比較矮：交換，讓 i 是高的那棵 */
    int t = i; i = j; j = t;
  }
  if (parent[i] == parent[j])            /* 一樣高：接上去之後高度 +1 */
    parent[i]--;
  parent[j] = i;                         /* 矮的（或一樣高的）j 接到 i 底下 */
}

/* ---------- collapsing rule（path compression） ---------- */
int collapsingFind(int i) {
  int root = i;
  while (parent[root] >= 0)              /* 第一趟：先找到根 */
    root = parent[root];
  while (i != root) {                    /* 第二趟：路上每個節點直接改指向根 */
    int next = parent[i];
    parent[i] = root;
    i = next;
  }
  return root;
}

int findRec(int i) {                     /* 遞迴版：回程時順便把 parent 設成根 */
  if (parent[i] < 0)
    return i;
  return parent[i] = findRec(parent[i]);
}

int findHalving(int i) {                 /* path halving：每個節點改指向祖父，一趟完成 */
  while (parent[i] >= 0) {
    if (parent[parent[i]] >= 0)
      parent[i] = parent[parent[i]];
    i = parent[i];
  }
  return i;
}

/* ---------- U(a, b)：先找兩個根，不同集合才合併 ---------- */
int unionSets(int a, int b, int (*find)(int), void (*link)(int, int)) {
  int ra = find(a), rb = find(b);
  if (ra == rb)                          /* 已在同一集合：什麼都不做 */
    return 0;
  link(ra, rb);
  return 1;
}

/* ---------- 應用：數集合（連通元件）個數 ---------- */
int countSets(void) {
  int c = 0;
  for (int i = 0; i < n; i++)
    if (parent[i] < 0)                   /* 一個根代表一個集合 */
      c++;
  return c;
}

/* ---------- 應用：等式／不等式限制能否同時成立 ---------- */
typedef struct { int a, b, equal; } Constraint;

int satisfiable(int vars, Constraint c[], int m) {
  initSets(vars);
  for (int k = 0; k < m; k++)            /* 第一輪：所有 a = b 合併成同一個等價類 */
    if (c[k].equal)
      unionSets(c[k].a, c[k].b, collapsingFind, unionBySize);
  for (int k = 0; k < m; k++)            /* 第二輪：a != b 卻在同一類 → 矛盾 */
    if (!c[k].equal && collapsingFind(c[k].a) == collapsingFind(c[k].b))
      return 0;
  return 1;
}

/* ---------- 測試 ---------- */
static void show(const char *msg) {
  printf("%-22s", msg);
  for (int i = 0; i < n; i++)
    printf("%4d", parent[i]);
  printf("\n");
}

static int heightOf(int i) {             /* 從 i 往上數到根的層數（根算第 1 層） */
  int h = 1;
  while (parent[i] >= 0) { i = parent[i]; h++; }
  return h;
}

static int maxHeight(void) {
  int h = 0;
  for (int i = 0; i < n; i++)
    if (heightOf(i) > h) h = heightOf(i);
  return h;
}

int main(void) {
  /* 1. simple union 退化成鏈：U(1,0) U(2,1) ... 每次把舊的根接到新的元素底下 */
  initSets(6);
  for (int i = 1; i < 6; i++)
    simpleUnion(i, i - 1);
  show("simple chain");
  printf("  find(0) 要走 %d 層\n", heightOf(0));

  /* 2. 頁面例子：union by size，n = 8 */
  initSets(8);
  int ops[][2] = { {0, 1}, {2, 3}, {4, 5}, {6, 7}, {0, 2}, {4, 6}, {0, 4} };
  for (int k = 0; k < 7; k++) {
    char msg[32];
    unionSets(ops[k][0], ops[k][1], simpleFind, unionBySize);
    sprintf(msg, "size U(%d,%d)", ops[k][0], ops[k][1]);
    show(msg);
  }
  printf("  樹高 %d（log2(8)+1 = 4）\n", maxHeight());
  collapsingFind(7);
  show("collapsingFind(7)");

  /* 3. union by height 相同序列 */
  initSets(8);
  for (int k = 0; k < 7; k++)
    unionSets(ops[k][0], ops[k][1], simpleFind, unionByHeight);
  show("height same ops");

  /* 4. 三種 find 在同一條鏈上的差別：鏈 5 -> 4 -> 3 -> 2 -> 1 -> 0（根 0） */
  initSets(6);
  for (int i = 1; i < 6; i++) parent[i] = i - 1;
  collapsingFind(5);
  show("chain collapsing(5)");
  initSets(6);
  for (int i = 1; i < 6; i++) parent[i] = i - 1;
  findRec(5);
  show("chain findRec(5)");
  initSets(6);
  for (int i = 1; i < 6; i++) parent[i] = i - 1;
  findHalving(5);
  show("chain halving(5)");

  /* 5. 數集合 */
  initSets(7);
  unionSets(0, 1, collapsingFind, unionBySize);
  unionSets(2, 3, collapsingFind, unionBySize);
  unionSets(1, 3, collapsingFind, unionBySize);
  unionSets(5, 6, collapsingFind, unionBySize);
  show("count demo");
  printf("  集合數 %d\n", countSets());

  /* 6. 限制滿足：x0=x1, x1=x2, x2=x3, x0!=x3 → 無解；去掉 x2=x3 → 有解 */
  Constraint c1[] = { {0, 1, 1}, {1, 2, 1}, {2, 3, 1}, {0, 3, 0} };
  Constraint c2[] = { {0, 1, 1}, {1, 2, 1}, {0, 3, 0} };
  printf("satisfiable c1 = %d, c2 = %d\n", satisfiable(4, c1, 4), satisfiable(4, c2, 3));
  return 0;
}
