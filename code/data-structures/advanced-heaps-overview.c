/* advanced-heaps-overview.c
 * 進階堆積：min-max heap、symmetric min-max heap（SMMH）、skew heap、Fibonacci heap
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined advanced-heaps-overview.c
 */
#include <stdio.h>
#include <stdlib.h>

#define MAX 64

static void swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }

/* ===================== Min-Max Heap ===================== */
int h[MAX + 1];                        /* h[1..n]，第 1 層（根）是 min 層 */
int n = 0;

int isMinLevel(int i) {                /* 第 1、3、5… 層是 min 層 */
  int lv = 1;
  while (i > 1) { i /= 2; lv++; }
  return lv % 2 == 1;
}

void verifyMin(int i) {                /* 沿 min 層的祖先（i / 4）往上 */
  while (i / 4 >= 1 && h[i] < h[i / 4]) {
    swap(&h[i], &h[i / 4]);
    i /= 4;
  }
}

void verifyMax(int i) {                /* 沿 max 層的祖先（i / 4）往上 */
  while (i / 4 >= 1 && h[i] > h[i / 4]) {
    swap(&h[i], &h[i / 4]);
    i /= 4;
  }
}

void mmInsert(int x) {
  if (n == MAX) { printf("Heap Full\n"); exit(1); }
  h[++n] = x;                          /* 先放在最後一個位置 */
  int i = n, p = n / 2;
  if (p == 0) return;                  /* 第一個元素直接當根 */
  if (isMinLevel(p)) {                 /* 父節點在 min 層 */
    if (h[i] < h[p]) { swap(&h[i], &h[p]); verifyMin(p); }
    else verifyMax(i);
  } else {                             /* 父節點在 max 層 */
    if (h[i] > h[p]) { swap(&h[i], &h[p]); verifyMax(p); }
    else verifyMin(i);
  }
}

/* i 的子節點與孫節點中，最小（wantMin = 1）或最大（wantMin = 0）的位置 */
int pickDesc(int i, int wantMin) {
  int c[6] = {2 * i, 2 * i + 1, 4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3};
  int best = c[0];
  for (int k = 1; k < 6 && c[k] <= n; k++)
    if (wantMin ? h[c[k]] < h[best] : h[c[k]] > h[best]) best = c[k];
  return best;
}

void trickleDownMin(int i) {
  while (2 * i <= n) {                 /* 還有子節點 */
    int m = pickDesc(i, 1);
    if (h[m] >= h[i]) break;           /* 子孫都不比它小，停 */
    swap(&h[m], &h[i]);
    if (m < 4 * i) break;              /* m 是子節點（max 層的葉子），停 */
    if (h[m] > h[m / 2]) swap(&h[m], &h[m / 2]);  /* 換下去的值比 max 層的父節點大 */
    i = m;                             /* m 是孫節點，繼續往下 */
  }
}

void trickleDownMax(int i) {
  while (2 * i <= n) {
    int m = pickDesc(i, 0);
    if (h[m] <= h[i]) break;           /* 子孫都不比它大，停 */
    swap(&h[m], &h[i]);
    if (m < 4 * i) break;
    if (h[m] < h[m / 2]) swap(&h[m], &h[m / 2]);  /* 換下去的值比 min 層的父節點小 */
    i = m;
  }
}

int deleteMin(void) {
  if (n == 0) { printf("Heap Empty\n"); exit(1); }
  int top = h[1];                      /* 最小值在根 */
  h[1] = h[n--];                       /* 最後一個移到根 */
  if (n > 0) trickleDownMin(1);
  return top;
}

int deleteMax(void) {
  if (n == 0) { printf("Heap Empty\n"); exit(1); }
  int m = 1;                           /* 只有一個元素時最大值就是根 */
  if (n >= 2) m = (n >= 3 && h[3] > h[2]) ? 3 : 2;  /* 否則在根的兩個子節點之一 */
  int top = h[m];
  h[m] = h[n--];
  if (m <= n) trickleDownMax(m);
  return top;
}

/* ---- 驗證用：每個 min 層節點 ≤ 子孫、max 層節點 ≥ 子孫 ---- */
static int mmValid(void) {
  for (int i = 2; i <= n; i++)
    for (int a = i / 2; a >= 1; a /= 2)
      if (isMinLevel(a) ? h[i] < h[a] : h[i] > h[a]) return 0;
  return 1;
}

/* ===================== Symmetric Min-Max Heap ===================== */
int s[MAX + 2];                        /* s[1] 是空的根，元素放在 s[2..sn] */
int sn = 1;

void smmhInsert(int x) {
  if (sn == MAX + 1) { printf("Heap Full\n"); exit(1); }
  int i = ++sn;                        /* 新位置 */
  if (i % 2 == 1 && x < s[i - 1]) {    /* P1：比左兄弟小就交換 */
    s[i] = s[i - 1];
    i--;
  }
  for (int g = i / 4; g >= 1; g = i / 4) {   /* g 是祖父 */
    if (x < s[2 * g]) {                /* P2：比祖父的左子小，往上換 */
      s[i] = s[2 * g];
      i = 2 * g;
    } else if (x > s[2 * g + 1]) {     /* P3：比祖父的右子大，往上換 */
      s[i] = s[2 * g + 1];
      i = 2 * g + 1;
    } else break;
  }
  s[i] = x;
}

static int smmhValid(void) {
  for (int i = 3; i <= sn; i += 2)
    if (s[i - 1] > s[i]) return 0;     /* P1 */
  for (int i = 4; i <= sn; i++) {
    int g = i / 4;
    if (s[2 * g] > s[i]) return 0;     /* P2 */
    if (2 * g + 1 <= sn && s[2 * g + 1] < s[i]) return 0;   /* P3 */
  }
  return 1;
}

/* ===================== Skew Heap ===================== */
typedef struct SNode {
  int key;
  struct SNode *left, *right;
} SNode;

SNode *skewMeld(SNode *a, SNode *b) {
  if (a == NULL) return b;
  if (b == NULL) return a;
  if (b->key < a->key) { SNode *t = a; a = b; b = t; }   /* a 的根比較小 */
  a->right = skewMeld(a->right, b);    /* 右子樹和 b 合併 */
  SNode *t = a->left; a->left = a->right; a->right = t;  /* 無條件交換左右 */
  return a;
}

SNode *skewInsert(SNode *root, int key) {
  SNode *p = malloc(sizeof(SNode));
  p->key = key; p->left = p->right = NULL;
  return skewMeld(root, p);
}

SNode *skewDeleteMin(SNode *root, int *out) {
  SNode *l = root->left, *r = root->right;
  *out = root->key;
  free(root);
  return skewMeld(l, r);
}

static void skewFree(SNode *t) { if (t) { skewFree(t->left); skewFree(t->right); free(t); } }
static void skewPrint(SNode *t) {
  if (!t) { printf("-"); return; }
  printf("%d(", t->key); skewPrint(t->left); printf(","); skewPrint(t->right); printf(")");
}

/* ===================== Fibonacci Heap ===================== */
typedef struct FNode {
  int key, degree;
  int mark;                            /* ChildCut：失去過一個孩子了嗎 */
  struct FNode *parent, *child, *left, *right;   /* 兄弟串成雙向環狀串列 */
} FNode;

FNode *minRoot = NULL;                 /* 指向 root list 中最小的根 */
int fnum = 0;

static void listAdd(FNode **head, FNode *x) {    /* 把 x 加進環狀串列 */
  if (*head == NULL) { *head = x; x->left = x->right = x; return; }
  x->right = (*head)->right; x->left = *head;
  (*head)->right->left = x; (*head)->right = x;
}

static void listRemove(FNode **head, FNode *x) { /* 把 x 從環狀串列拿掉 */
  if (x->right == x) *head = NULL;
  else {
    x->left->right = x->right; x->right->left = x->left;
    if (*head == x) *head = x->right;
  }
  x->left = x->right = x;
}

FNode *fibInsert(int key) {            /* O(1)：直接放進 root list */
  FNode *x = calloc(1, sizeof(FNode));
  x->key = key;
  listAdd(&minRoot, x);
  if (x->key < minRoot->key) minRoot = x;
  fnum++;
  return x;
}

static void link(FNode *y, FNode *x) { /* y 變成 x 的孩子（x->key <= y->key） */
  listRemove(&minRoot, y);
  listAdd(&x->child, y);
  y->parent = x; y->mark = 0;
  x->degree++;
}

static void consolidate(void) {        /* 把 degree 相同的樹兩兩合併 */
  FNode *A[32] = {NULL}, *roots[MAX * 2];
  int cnt = 0;
  FNode *w = minRoot;
  do { roots[cnt++] = w; w = w->right; } while (w != minRoot);
  for (int k = 0; k < cnt; k++) {
    FNode *x = roots[k];
    int d = x->degree;
    while (A[d] != NULL) {
      FNode *y = A[d];
      if (y->key < x->key) { FNode *t = x; x = y; y = t; }
      link(y, x);
      A[d++] = NULL;
    }
    A[d] = x;
  }
  minRoot = NULL;
  for (int d = 0; d < 32; d++)
    if (A[d] != NULL && (minRoot == NULL || A[d]->key < minRoot->key)) minRoot = A[d];
}

static void addChildrenToRoots(FNode *z) {
  while (z->child != NULL) {
    FNode *c = z->child;
    listRemove(&z->child, c);
    c->parent = NULL; c->mark = 0;
    listAdd(&minRoot, c);
  }
  z->degree = 0;
}

int fibDeleteMin(void) {
  FNode *z = minRoot;
  int key = z->key;
  addChildrenToRoots(z);               /* 孩子全部升上 root list */
  if (z->right == z) minRoot = NULL;
  else {
    listRemove(&minRoot, z);
    consolidate();
  }
  free(z);
  fnum--;
  return key;
}

void cut(FNode *x, FNode *y) {         /* 把 x 從父節點 y 剪下，放到 root list */
  listRemove(&y->child, x);
  y->degree--;
  listAdd(&minRoot, x);
  x->parent = NULL;
  x->mark = 0;
}

void cascadingCut(FNode *y) {
  FNode *z = y->parent;
  if (z != NULL) {                     /* 根不用管 */
    if (y->mark == 0) y->mark = 1;     /* 第一次失去孩子：只做標記 */
    else {                             /* 第二次：自己也被剪下，往上繼續 */
      cut(y, z);
      cascadingCut(z);
    }
  }
}

void decreaseKey(FNode *x, int k) {
  if (k > x->key) { printf("error\n"); return; }
  x->key = k;
  FNode *y = x->parent;
  if (y != NULL && x->key < y->key) {  /* 比父節點小才違反 heap 性質 */
    cut(x, y);
    cascadingCut(y);
  }
  if (x->key < minRoot->key) minRoot = x;
}

void fibDelete(FNode *x) {             /* 任意刪除：不做合併 */
  if (x == minRoot) { fibDeleteMin(); return; }
  FNode *y = x->parent;
  addChildrenToRoots(x);
  if (y != NULL) {
    listRemove(&y->child, x);
    y->degree--;
    cascadingCut(y);
  } else listRemove(&minRoot, x);
  free(x);
  fnum--;
}

/* ---- 測試輔助 ---- */
static void fibPrintTree(FNode *x) {
  printf("%d%s", x->key, x->mark ? "*" : "");
  if (x->child) {
    printf("(");
    FNode *c = x->child;
    do { fibPrintTree(c); c = c->right; if (c != x->child) printf(" "); } while (c != x->child);
    printf(")");
  }
}
static int fibPrintRoots(void) {
  int t = 0;
  if (!minRoot) { printf("(empty)\n"); return 0; }
  FNode *w = minRoot;
  do { fibPrintTree(w); printf("  "); t++; w = w->right; } while (w != minRoot);
  printf("| trees = %d, min = %d\n", t, minRoot->key);
  return t;
}
static void fibFreeAll(void) { while (minRoot) fibDeleteMin(); }

static void mmPrint(const char *tag) {
  printf("%s:", tag);
  for (int i = 1; i <= n; i++) printf(" %d", h[i]);
  printf("\n");
}

int main(void) {
  /* ---- min-max heap：示範序列 ---- */
  int demo[] = {20, 5, 40, 12, 9, 35, 50, 7, 30, 15, 2, 45};
  for (int k = 0; k < 12; k++) mmInsert(demo[k]);
  mmPrint("min-max insert");
  printf("valid = %d\n", mmValid());
  printf("deleteMin = %d\n", deleteMin()); mmPrint("after deleteMin");
  printf("deleteMax = %d\n", deleteMax()); mmPrint("after deleteMax");
  printf("valid = %d\n", mmValid());

  /* ---- min-max heap：亂數壓力測試 ---- */
  srand(7);
  for (int round = 0; round < 2000; round++) {
    n = 0;
    int m = 1 + rand() % 40, cnt[100] = {0};
    for (int k = 0; k < m; k++) { int v = rand() % 100; cnt[v]++; mmInsert(v); if (!mmValid()) { printf("bad insert\n"); return 1; } }
    int lo = 0, hi = 99;
    while (n > 0) {
      if (rand() % 2) {
        while (cnt[lo] == 0) lo++;
        int v = deleteMin();
        if (v != lo) { printf("bad min\n"); return 1; }
        cnt[v]--;
      } else {
        while (cnt[hi] == 0) hi--;
        int v = deleteMax();
        if (v != hi) { printf("bad max\n"); return 1; }
        cnt[v]--;
      }
      if (!mmValid()) { printf("bad delete\n"); return 1; }
    }
  }
  printf("min-max random tests ok\n");

  /* ---- SMMH ---- */
  int sd[] = {20, 5, 10, 18, 4, 22, 11, 32, 21};
  for (int k = 0; k < 9; k++) smmhInsert(sd[k]);
  printf("SMMH:");
  for (int i = 2; i <= sn; i++) printf(" %d", s[i]);
  printf("  valid = %d\n", smmhValid());
  for (int round = 0; round < 2000; round++) {
    sn = 1;
    int m = 1 + rand() % 50;
    for (int k = 0; k < m; k++) { smmhInsert(rand() % 100); if (!smmhValid()) { printf("bad smmh\n"); return 1; } }
  }
  printf("SMMH random tests ok\n");

  /* ---- Skew heap ---- */
  SNode *sk = NULL;
  int kd[] = {5, 9, 3, 7, 1, 8, 6};
  for (int k = 0; k < 7; k++) sk = skewInsert(sk, kd[k]);
  printf("skew: "); skewPrint(sk); printf("\n");
  int out;
  sk = skewDeleteMin(sk, &out);
  printf("skew deleteMin = %d: ", out); skewPrint(sk); printf("\n");
  skewFree(sk);

  /* ---- Fibonacci heap：decrease-key 與 cascading cut ---- */
  FNode *nd[16];
  int fk[] = {3, 10, 7, 20, 15, 25, 30, 12};
  for (int k = 0; k < 8; k++) nd[k] = fibInsert(fk[k]);
  FNode *dummy = fibInsert(1);
  fibDeleteMin();                      /* 觸發合併，變成一棵 B3 */
  (void)dummy;
  fibPrintRoots();
  decreaseKey(nd[6], 5);               /* 30 → 5：剪下 30，父節點 12 第一次失去孩子，標記 */
  fibPrintRoots();
  decreaseKey(nd[4], 1);               /* 15 → 1：剪下 15，12 已標記 → 12 也被剪（cascading cut） */
  fibPrintRoots();
  printf("deleteMin = %d\n", fibDeleteMin());
  fibPrintRoots();
  fibFreeAll();
  return 0;
}
