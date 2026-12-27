/* Leftist Tree（左傾樹）完整程式：min HBLT、max HBLT、min WBLT
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined leftist-tree.c */
#include <stdio.h>
#include <stdlib.h>

/* ===== min HBLT（height-biased leftist tree） ===== */
typedef struct Node {
  int key;
  int s;                                     /* shortest(x)：到最近外部節點的節點數 */
  struct Node *left, *right;
} Node;

int sval(Node *t) { return t ? t->s : 0; }   /* 外部節點（NULL）的 s = 0 */

Node *newNode(int key) {
  Node *t = malloc(sizeof(Node));
  if (t == NULL) { printf("Out of memory\n"); exit(1); }
  t->key = key;
  t->s = 1;                                  /* 兩個子節點都是外部節點 */
  t->left = t->right = NULL;
  return t;
}

Node *meld(Node *a, Node *b) {
  if (a == NULL) return b;
  if (b == NULL) return a;
  if (b->key < a->key) {                     /* 讓 a 是根比較小的那棵 */
    Node *t = a; a = b; b = t;
  }
  a->right = meld(a->right, b);              /* 沿右路徑往下合併 */
  if (sval(a->left) < sval(a->right)) {      /* 右邊變長了就左右交換 */
    Node *t = a->left; a->left = a->right; a->right = t;
  }
  a->s = sval(a->right) + 1;                 /* 右子一定是比較短的那邊 */
  return a;
}

void insert(Node **root, int key) {
  *root = meld(*root, newNode(key));         /* 新節點當成一棵單節點的樹 */
}

int deleteMin(Node **root) {
  Node *old = *root;
  if (old == NULL) { printf("Tree Empty\n"); exit(1); }
  int key = old->key;                        /* 最小值一定在根 */
  *root = meld(old->left, old->right);       /* 左右兩棵子樹合併 */
  free(old);
  return key;
}

/* n 個單節點樹放進佇列，每次取出前兩棵 meld 後放回尾端：O(n) */
Node *initialize(int a[], int n) {
  if (n == 0) return NULL;
  Node **q = malloc(sizeof(Node *) * n);
  if (q == NULL) { printf("Out of memory\n"); exit(1); }
  for (int i = 0; i < n; i++) q[i] = newNode(a[i]);
  int head = 0, cnt = n;                     /* 環狀佇列：從 head 開始的 cnt 棵 */
  while (cnt > 1) {
    Node *x = q[head], *y = q[(head + 1) % n];
    head = (head + 2) % n;
    q[(head + cnt - 2) % n] = meld(x, y);    /* 合併結果放到尾端 */
    cnt--;
  }
  Node *root = q[head];
  free(q);
  return root;
}

/* ===== max HBLT：只有比較的方向相反 ===== */
Node *meldMax(Node *a, Node *b) {
  if (a == NULL) return b;
  if (b == NULL) return a;
  if (b->key > a->key) {                     /* 讓 a 是根比較大的那棵 */
    Node *t = a; a = b; b = t;
  }
  a->right = meldMax(a->right, b);           /* 沿右路徑往下合併 */
  if (sval(a->left) < sval(a->right)) {      /* 右邊變長了就左右交換 */
    Node *t = a->left; a->left = a->right; a->right = t;
  }
  a->s = sval(a->right) + 1;                 /* 右子一定是比較短的那邊 */
  return a;
}

/* ===== min WBLT（weight-biased leftist tree） ===== */
typedef struct WNode {
  int key;
  int w;                                     /* w(x)：子樹的內部節點數 */
  struct WNode *left, *right;
} WNode;

int wval(WNode *t) { return t ? t->w : 0; }

WNode *meldW(WNode *a, WNode *b) {
  if (a == NULL) return b;
  if (b == NULL) return a;
  if (b->key < a->key) {                     /* 讓 a 是根比較小的那棵 */
    WNode *t = a; a = b; b = t;
  }
  a->right = meldW(a->right, b);
  if (wval(a->left) < wval(a->right)) {      /* 右邊比較重就左右交換 */
    WNode *t = a->left; a->left = a->right; a->right = t;
  }
  a->w = wval(a->left) + wval(a->right) + 1;
  return a;
}

/* ===== 以下是測試用 ===== */
WNode *newW(int key) {
  WNode *t = malloc(sizeof(WNode));
  if (t == NULL) exit(1);
  t->key = key; t->w = 1; t->left = t->right = NULL;
  return t;
}

void freeTree(Node *t) { if (t) { freeTree(t->left); freeTree(t->right); free(t); } }
void freeW(WNode *t) { if (t) { freeW(t->left); freeW(t->right); free(t); } }

int countNodes(Node *t) { return t ? 1 + countNodes(t->left) + countNodes(t->right) : 0; }
int rightPath(Node *t) { int k = 0; while (t) { k++; t = t->right; } return k; }

/* 檢查 s 值正確、leftist 性質、heap 性質（dir = 1 表示 min，-1 表示 max） */
int checkH(Node *t, int dir) {
  if (t == NULL) return 1;
  if (!checkH(t->left, dir) || !checkH(t->right, dir)) return 0;
  int sl = sval(t->left), sr = sval(t->right);
  if (sl < sr) return 0;
  if (t->s != sr + 1) return 0;
  if (t->left && dir * (t->left->key - t->key) < 0) return 0;
  if (t->right && dir * (t->right->key - t->key) < 0) return 0;
  return 1;
}

int checkW(WNode *t) {
  if (t == NULL) return 1;
  if (!checkW(t->left) || !checkW(t->right)) return 0;
  if (wval(t->left) < wval(t->right)) return 0;
  if (t->w != wval(t->left) + wval(t->right) + 1) return 0;
  if (t->left && t->left->key < t->key) return 0;
  if (t->right && t->right->key < t->key) return 0;
  int k = 0;
  for (WNode *p = t; p; p = p->right) k++;
  if ((1 << k) - 1 > t->w) return 0;           /* 右路徑長 k ≤ log2(w + 1) */
  return 1;
}

void show(Node *t, int depth, char tag) {
  if (t == NULL) return;
  for (int i = 0; i < depth; i++) printf("  ");
  printf("%c:%d(s=%d)\n", tag, t->key, t->s);
  show(t->left, depth + 1, 'L');
  show(t->right, depth + 1, 'R');
}

Node *mk(int key, Node *l, Node *r) {        /* 手動建樹（題目給的樹） */
  Node *t = newNode(key);
  t->left = l; t->right = r;
  t->s = sval(r) + 1;
  return t;
}

int main(void) {
  /* 頁面例子：meld 兩棵 min HBLT */
  Node *A = mk(2, mk(7, mk(11, NULL, NULL), mk(9, NULL, NULL)), mk(5, mk(8, NULL, NULL), NULL));
  Node *B = mk(3, mk(6, mk(10, NULL, NULL), NULL), mk(4, NULL, NULL));
  Node *M = meld(A, B);
  printf("meld example (s(root)=%d, n=%d):\n", M->s, countNodes(M));
  show(M, 0, 'R');
  printf("deleteMin = %d\n", deleteMin(&M));
  show(M, 0, 'R');
  freeTree(M);

  /* 頁面例子：依序 insert */
  int seq[] = {5, 9, 3, 7, 1, 8, 6};
  Node *T = NULL;
  for (int i = 0; i < 7; i++) {
    insert(&T, seq[i]);
    printf("after insert %d:\n", seq[i]);
    show(T, 1, 'R');
  }
  printf("deleteMin = %d\n", deleteMin(&T));
  show(T, 1, 'R');
  freeTree(T);

  /* 隨機測試：min / max HBLT、WBLT、initialize */
  srand(12345);
  for (int round = 0; round < 300; round++) {
    int n = rand() % 60;
    Node *h = NULL, *hx = NULL; WNode *w = NULL;
    int a[64];
    for (int i = 0; i < n; i++) {
      a[i] = rand() % 100;
      insert(&h, a[i]);
      hx = meldMax(hx, newNode(a[i]));
      w = meldW(w, newW(a[i]));
      if (!checkH(h, 1) || !checkH(hx, -1) || !checkW(w)) { printf("FAIL insert\n"); return 1; }
      int c = countNodes(h);
      if ((1 << rightPath(h)) - 1 > c) { printf("FAIL bound\n"); return 1; }
    }
    Node *g = initialize(a, n);
    if (!checkH(g, 1) || countNodes(g) != n) { printf("FAIL init\n"); return 1; }
    int prev = -1;
    for (int i = 0; i < n; i++) {
      int k = deleteMin(&h);
      if (k < prev || !checkH(h, 1)) { printf("FAIL delete\n"); return 1; }
      if (deleteMin(&g) != k) { printf("FAIL init order\n"); return 1; }
      prev = k;
    }
    freeTree(hx); freeW(w);
  }
  printf("random tests passed\n");
  return 0;
}
