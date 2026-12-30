/* Binomial Heap（二項式堆積）完整程式：每次合併版與延後合併版
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined binomial-heap.c */
#include <stdio.h>
#include <stdlib.h>
#include <limits.h>

#define MAXDEG 32

typedef struct Node {
  int key;
  int degree;                                 /* 孩子數，B_k 的根 degree = k */
  struct Node *parent;
  struct Node *child;                         /* 最左（degree 最大）的孩子 */
  struct Node *sibling;                       /* 右邊的兄弟；在 root list 裡是下一棵樹 */
} Node;

Node *newNode(int key) {
  Node *x = malloc(sizeof(Node));
  if (x == NULL) { printf("Out of memory\n"); exit(1); }
  x->key = key;
  x->degree = 0;
  x->parent = x->child = x->sibling = NULL;
  return x;
}

/* 兩棵 degree 相同的樹合成一棵：根比較大的接到根比較小的底下 */
Node *link(Node *a, Node *b) {
  if (b->key < a->key) { Node *t = a; a = b; b = t; }
  b->parent = a;
  b->sibling = a->child;                      /* b 成為 a 最左邊的孩子 */
  a->child = b;
  a->degree++;                                /* B_k + B_k = B_(k+1) */
  return a;
}

/* ===== 每次合併版：root list 依 degree 遞增，每種 degree 最多一棵 ===== */

/* 像二進位加法：同一個 degree 最多三棵（a 的、b 的、進位） */
Node *heapUnion(Node *a, Node *b) {
  Node *head = NULL, **tail = &head, *carry = NULL;
  while (a != NULL || b != NULL || carry != NULL) {
    int k = INT_MAX;                          /* 這一輪處理的 degree（目前最小的） */
    if (a != NULL && a->degree < k) k = a->degree;
    if (b != NULL && b->degree < k) k = b->degree;
    if (carry != NULL && carry->degree < k) k = carry->degree;
    Node *t[3];
    int c = 0;
    if (a != NULL && a->degree == k) { t[c++] = a; a = a->sibling; }
    if (b != NULL && b->degree == k) { t[c++] = b; b = b->sibling; }
    if (carry != NULL) { t[c++] = carry; carry = NULL; }
    if (c == 1) {                             /* 1：直接放進結果，沒有進位 */
      *tail = t[0]; t[0]->sibling = NULL; tail = &t[0]->sibling;
    } else if (c == 2) {                      /* 1 + 1 = 10：link 成 B_(k+1) 當進位 */
      carry = link(t[0], t[1]);
    } else {                                  /* 1 + 1 + 1 = 11：留下進位那棵，另兩棵 link */
      *tail = t[2]; t[2]->sibling = NULL; tail = &t[2]->sibling;
      carry = link(t[0], t[1]);
    }
  }
  return head;
}

void insert(Node **h, int key) {
  *h = heapUnion(*h, newNode(key));           /* 新節點是一棵 B_0 */
}

Node *findMin(Node *h) {                      /* 最小值一定在某個根上 */
  Node *m = h;
  for (Node *x = h; x != NULL; x = x->sibling)
    if (x->key < m->key) m = x;
  return m;
}

int extractMin(Node **h) {
  if (*h == NULL) { printf("Heap Empty\n"); exit(1); }
  Node *m = findMin(*h), *prev = NULL;
  for (Node *x = *h; x != m; x = x->sibling) prev = x;
  if (prev == NULL) *h = m->sibling;          /* 把 m 從 root list 拿掉 */
  else prev->sibling = m->sibling;
  Node *rev = NULL;                           /* m 的孩子 B_(k-1)…B_0 反轉成 B_0…B_(k-1) */
  for (Node *c = m->child; c != NULL; ) {
    Node *next = c->sibling;
    c->parent = NULL;
    c->sibling = rev;
    rev = c;
    c = next;
  }
  int key = m->key;
  free(m);
  *h = heapUnion(*h, rev);                    /* 孩子們本身就是一個 binomial heap */
  return key;
}

void decreaseKey(Node *x, int k) {
  if (k > x->key) { printf("new key is greater\n"); return; }
  x->key = k;
  Node *y = x->parent;
  while (y != NULL && x->key < y->key) {      /* 比父節點小就交換 key，往上浮 */
    int t = x->key; x->key = y->key; y->key = t;
    x = y;
    y = x->parent;
  }
}

void deleteNode(Node **h, Node *x) {
  decreaseKey(x, INT_MIN);                    /* 先變成 −∞，浮到根 */
  extractMin(h);                              /* 再當成最小值拿掉 */
}

/* ===== 延後合併版：insert 只串進 root list，delete-min 才合併 ===== */

typedef struct {
  Node *head, *tail;                          /* root list：任意順序、degree 可以重複 */
  Node *min;                                  /* 指向最小的根 */
} LazyHeap;

void append(LazyHeap *h, Node *x) {           /* 接到 root list 尾端，O(1) */
  x->sibling = NULL;
  if (h->head == NULL) h->head = x;
  else h->tail->sibling = x;
  h->tail = x;
  if (h->min == NULL || x->key < h->min->key) h->min = x;
}

void lazyInsert(LazyHeap *h, int key) {
  append(h, newNode(key));                    /* 不做任何合併 */
}

void consolidate(LazyHeap *h) {               /* 同 degree 的樹兩兩合併 */
  Node *table[MAXDEG] = { NULL };             /* table[d]：目前 degree 為 d 的那棵 */
  Node *x = h->head;
  while (x != NULL) {
    Node *next = x->sibling;
    while (table[x->degree] != NULL) {        /* 已有同 degree 的樹：link，degree + 1 */
      Node *o = table[x->degree];
      table[x->degree] = NULL;
      x = link(o, x);
    }
    table[x->degree] = x;
    x = next;
  }
  h->head = h->tail = h->min = NULL;          /* 依 degree 遞增重建 root list */
  for (int d = 0; d < MAXDEG; d++)
    if (table[d] != NULL) append(h, table[d]);
}

int lazyDeleteMin(LazyHeap *h) {
  Node *m = h->min, *prev = NULL;
  if (m == NULL) { printf("Heap Empty\n"); exit(1); }
  for (Node *x = h->head; x != m; x = x->sibling) prev = x;
  if (prev == NULL) h->head = m->sibling;     /* 把 m 從 root list 拿掉 */
  else prev->sibling = m->sibling;
  if (h->tail == m) h->tail = prev;
  Node *rev = NULL;                           /* 孩子反轉成 degree 遞增 */
  for (Node *c = m->child; c != NULL; ) {
    Node *next = c->sibling;
    c->parent = NULL;
    c->sibling = rev;
    rev = c;
    c = next;
  }
  int key = m->key;
  free(m);
  h->min = NULL;
  Node *rest = h->head;                       /* 剩下的根和孩子們排成一條 */
  h->head = h->tail = NULL;
  while (rest != NULL) { Node *n = rest->sibling; append(h, rest); rest = n; }
  while (rev != NULL) { Node *n = rev->sibling; append(h, rev); rev = n; }
  consolidate(h);
  return key;
}

/* ===== 以下只用來測試與驗算 ===== */

void printTree(Node *t) {                     /* 印成 key(孩子, 孩子, …) */
  printf("%d", t->key);
  if (t->child == NULL) return;
  printf("(");
  for (Node *c = t->child; c != NULL; c = c->sibling) {
    printTree(c);
    if (c->sibling != NULL) printf(",");
  }
  printf(")");
}

void printHeap(const char *tag, Node *h) {
  printf("%s:", tag);
  for (Node *x = h; x != NULL; x = x->sibling) { printf(" B%d=", x->degree); printTree(x); }
  printf("\n");
}

void freeTree(Node *t) {
  while (t != NULL) { Node *n = t->sibling; freeTree(t->child); free(t); t = n; }
}

int count(Node *t) {
  int s = 0;
  for (; t != NULL; t = t->sibling) s += 1 + count(t->child);
  return s;
}

int checkTree(Node *t, int deg) {             /* 檢查 B_k 形狀與 min tree 性質 */
  int d = deg - 1, ok = 1;
  for (Node *c = t->child; c != NULL; c = c->sibling, d--) {
    if (c->degree != d || c->key < t->key || c->parent != t) ok = 0;
    ok = ok && checkTree(c, d);
  }
  return ok && d == -1 && t->degree == deg;
}

int checkHeap(Node *h) {                      /* degree 嚴格遞增 */
  int last = -1;
  for (Node *x = h; x != NULL; x = x->sibling) {
    if (x->degree <= last || x->parent != NULL || !checkTree(x, x->degree)) return 0;
    last = x->degree;
  }
  return 1;
}

Node *search(Node *t, int key) {
  for (; t != NULL; t = t->sibling) {
    if (t->key == key) return t;
    Node *r = search(t->child, key);
    if (r != NULL) return r;
  }
  return NULL;
}

int level(Node *t, int key, int lv) {         /* 節點所在層（根為第 1 層），找不到回傳 0 */
  for (; t != NULL; t = t->sibling) {
    if (t->key == key) return lv;
    int r = level(t->child, key, lv + 1);
    if (r) return r;
  }
  return 0;
}

int main(void) {
  /* 1. 頁面上的例子：依序 insert 10, 20, 30, 40, 50, 60, 70, 5, 4, 15, 16 */
  int a[] = { 10, 20, 30, 40, 50, 60, 70, 5, 4, 15, 16 };
  Node *h = NULL;
  for (int i = 0; i < 11; i++) insert(&h, a[i]);
  printHeap("eager 11 inserts", h);
  for (int i = 1; i <= 3; i++) {
    int k = extractMin(&h);
    printf("extractMin #%d = %d, level(50) = %d, ", i, k, level(h, 50, 1));
    printHeap("heap", h);
  }
  freeTree(h);

  /* 2. 延後合併版：同樣 11 個 key */
  LazyHeap L = { NULL, NULL, NULL };
  for (int i = 0; i < 11; i++) lazyInsert(&L, a[i]);
  printHeap("lazy 11 inserts", L.head);
  for (int i = 1; i <= 3; i++) {
    int k = lazyDeleteMin(&L);
    printf("lazyDeleteMin #%d = %d, level(50) = %d, ", i, k, level(L.head, 50, 1));
    printHeap("heap", L.head);
  }
  freeTree(L.head);

  /* 3. 練習題：insert 7, 3, 9, 1, 8, 2, 6 後 extractMin 兩次 */
  int b[] = { 7, 3, 9, 1, 8, 2, 6 };
  h = NULL;
  for (int i = 0; i < 7; i++) insert(&h, b[i]);
  printHeap("q: 7 inserts", h);
  extractMin(&h); printHeap("q: after 1 extract", h);
  extractMin(&h); printHeap("q: after 2 extract", h);
  freeTree(h);

  /* 4. 練習題：decrease-key 與 delete */
  int c[] = { 12, 25, 18, 40, 30, 33, 50, 45 };
  h = NULL;
  for (int i = 0; i < 8; i++) insert(&h, c[i]);
  printHeap("q: 8 inserts", h);
  decreaseKey(search(h, 45), 10); printHeap("q: 45 -> 10", h);
  deleteNode(&h, search(h, 30)); printHeap("q: delete 30", h);
  freeTree(h);

  /* 5. 練習題：延後合併 insert 9, 4, 7, 1, 8, 3, 6, 2, 5 後 delete-min */
  int d[] = { 9, 4, 7, 1, 8, 3, 6, 2, 5 };
  LazyHeap M = { NULL, NULL, NULL };
  for (int i = 0; i < 9; i++) lazyInsert(&M, d[i]);
  lazyDeleteMin(&M); printHeap("q: lazy 9 then deleteMin", M.head);
  lazyDeleteMin(&M); printHeap("q: lazy deleteMin again", M.head);
  freeTree(M.head);

  /* 6. 隨機測試：和排序結果比較，並檢查結構 */
  srand(7);
  int bad = 0;
  for (int round = 0; round < 300; round++) {
    Node *e = NULL;
    LazyHeap z = { NULL, NULL, NULL };
    int n = rand() % 60 + 1, cnt[200] = { 0 };
    for (int i = 0; i < n; i++) { int k = rand() % 200; cnt[k]++; insert(&e, k); lazyInsert(&z, k); }
    if (!checkHeap(e) || count(e) != n) bad++;
    int expect = 0;
    for (int i = 0; i < n; i++) {
      while (cnt[expect] == 0) expect++;
      cnt[expect]--;
      if (extractMin(&e) != expect || lazyDeleteMin(&z) != expect) bad++;
      if (!checkHeap(e) || !checkHeap(z.head)) bad++;
    }
  }
  printf("random tests: %s\n", bad ? "FAIL" : "OK");

  /* 7. n 次 insert 的 link 總數 = n − (n 的二進位中 1 的個數) */
  h = NULL;
  for (int i = 0; i < 1000; i++) insert(&h, i);
  int trees = 0;
  for (Node *x = h; x != NULL; x = x->sibling) trees++;
  printf("1000 inserts: %d trees, links = %d\n", trees, 1000 - trees);
  freeTree(h);

  /* 8. 練習題：union 兩個 heap（degree 2 有三棵） */
  int e1[] = { 5, 11, 2, 8, 14 }, e2[] = { 9, 3, 12, 6, 1, 10, 7 };
  Node *p = NULL, *q = NULL;
  for (int i = 0; i < 5; i++) insert(&p, e1[i]);
  for (int i = 0; i < 7; i++) insert(&q, e2[i]);
  printHeap("q: H", p); printHeap("q: H'", q);
  p = heapUnion(p, q); printHeap("q: union", p);
  freeTree(p);

  /* 9. 延後合併：insert 1000 個後第一次 delete-min 做幾次 link */
  LazyHeap Z = { NULL, NULL, NULL };
  for (int i = 0; i < 1000; i++) lazyInsert(&Z, i);
  lazyDeleteMin(&Z);
  trees = 0;
  for (Node *x = Z.head; x != NULL; x = x->sibling) trees++;
  printf("lazy 1000 inserts + deleteMin: %d trees, links = %d\n", trees, 999 - trees);
  freeTree(Z.head);
  return 0;
}
