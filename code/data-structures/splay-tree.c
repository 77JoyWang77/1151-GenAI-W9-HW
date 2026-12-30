/* Splay Tree（伸展樹）：bottom-up splay（zig / zig-zig / zig-zag）、search、insert、
 * delete（splay 後合併左右子樹；另一種寫法：BST 刪除後 splay 父節點），
 * 以及對照用的「單純 rotate-to-root」。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined splay-tree.c -lm
 */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

typedef struct Node {
  int key;
  struct Node *left, *right, *parent;
} Node;

Node *root = NULL;
long rotCount = 0;                /* 統計旋轉次數（測試用） */

void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */
  Node *p = x->parent, *g = p->parent;
  rotCount++;
  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */
    p->left = x->right;
    if (x->right != NULL) x->right->parent = p;
    x->right = p;
  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */
    p->right = x->left;
    if (x->left != NULL) x->left->parent = p;
    x->left = p;
  }
  p->parent = x;
  x->parent = g;
  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */
  else if (g->left == p) g->left = x;
  else g->right = x;
}

void splay(Node *x) {             /* 把 x 轉到根 */
  while (x->parent != NULL) {
    Node *p = x->parent, *g = p->parent;
    if (g == NULL) {                              /* zig：父節點就是根 */
      rotate(x);
    } else if ((x == p->left) == (p == g->left)) { /* zig-zig：x、p 同一邊 */
      rotate(p);                                  /* 先轉父節點（p 升到 g 的位置） */
      rotate(x);                                  /* 再轉 x */
    } else {                                      /* zig-zag：x、p 不同邊 */
      rotate(x);                                  /* x 連續往上轉兩次 */
      rotate(x);
    }
  }
}

void rotateToRoot(Node *x) {      /* 對照組：每次只把 x 往上轉一層，直到根 */
  while (x->parent != NULL) rotate(x);
}

Node *search(int key) {
  Node *t = root, *last = NULL;
  while (t != NULL && t->key != key) {
    last = t;
    t = key < t->key ? t->left : t->right;
  }
  if (t != NULL) splay(t);                /* 找到：把它轉到根 */
  else if (last != NULL) splay(last);     /* 找不到：把最後走到的節點轉到根 */
  return t;
}

void insert(int key) {
  Node *t = root, *par = NULL;
  while (t != NULL) {
    if (key == t->key) { splay(t); return; }   /* 已存在：不插入，只把它轉到根 */
    par = t;
    t = key < t->key ? t->left : t->right;
  }
  Node *n = malloc(sizeof(Node));
  if (n == NULL) exit(1);
  n->key = key;
  n->left = n->right = NULL;
  n->parent = par;
  if (par == NULL) root = n;
  else if (key < par->key) par->left = n;
  else par->right = n;
  splay(n);                                    /* 新節點轉到根 */
}

void deleteKey(int key) {
  Node *x = search(key);                  /* 找到的話 x 已經被轉到根 */
  if (x == NULL) return;                  /* 找不到，不刪 */
  Node *L = x->left, *R = x->right;
  free(x);                                /* 拿掉根，剩下 L、R 兩棵樹 */
  if (L == NULL) {                        /* 沒有左子樹：R 直接當整棵樹 */
    root = R;
    if (R != NULL) R->parent = NULL;
    return;
  }
  L->parent = NULL;
  root = L;                               /* 先只看左子樹 L */
  Node *m = L;
  while (m->right != NULL) m = m->right;  /* L 的最大值 */
  splay(m);                               /* 轉到 L 的根後，m 一定沒有右子 */
  m->right = R;                           /* 把 R 接在 m 的右邊 */
  if (R != NULL) R->parent = m;
}

void deleteBST(int key) {                 /* 另一種寫法：照 BST 刪除，再 splay 被拿掉節點的父節點 */
  Node *t = root, *last = NULL;
  while (t != NULL && t->key != key) {
    last = t;
    t = key < t->key ? t->left : t->right;
  }
  if (t == NULL) {                        /* 找不到：把最後走到的節點轉到根 */
    if (last != NULL) splay(last);
    return;
  }
  if (t->left != NULL && t->right != NULL) {   /* 兩個子節點：用左子樹最大取代 */
    Node *s = t->left;
    while (s->right != NULL) s = s->right;
    t->key = s->key;
    t = s;                                     /* 改成拿掉 s（它最多只有左子） */
  }
  Node *child = t->left != NULL ? t->left : t->right;
  Node *p = t->parent;
  if (child != NULL) child->parent = p;
  if (p == NULL) root = child;
  else if (p->left == t) p->left = child;
  else p->right = child;
  free(t);
  if (p != NULL) splay(p);                     /* 被拿掉節點的父節點轉到根 */
}

/* ---------------- 以下是測試用 ---------------- */
void freeTree(Node *t) {
  if (t == NULL) return;
  freeTree(t->left);
  freeTree(t->right);
  free(t);
}

void reset(void) { freeTree(root); root = NULL; }

void show(Node *t) {              /* 印成 key(左, 右)，葉子只印 key，空樹印 - */
  if (t == NULL) { printf("-"); return; }
  if (t->left == NULL && t->right == NULL) { printf("%d", t->key); return; }
  printf("%d(", t->key);
  show(t->left);
  printf(", ");
  show(t->right);
  printf(")");
}

int height(Node *t) {             /* 只有一個節點時高度 1 */
  if (t == NULL) return 0;
  int a = height(t->left), b = height(t->right);
  return (a > b ? a : b) + 1;
}

int depthOf(int key) {            /* 根的深度 = 0；回傳 -1 表示不在樹中 */
  int d = 0;
  for (Node *t = root; t != NULL; t = key < t->key ? t->left : t->right, d++)
    if (t->key == key) return d;
  return -1;
}

int countNodes(Node *t) { return t == NULL ? 0 : 1 + countNodes(t->left) + countNodes(t->right); }

int valid(Node *t, Node *par, long lo, long hi) {  /* BST 性質與 parent 指標 */
  if (t == NULL) return 1;
  if (t->parent != par || t->key <= lo || t->key >= hi) return 0;
  return valid(t->left, t, lo, t->key) && valid(t->right, t, t->key, hi);
}

double phi(Node *t, int *size) {  /* 位能 Φ = Σ log2 size(x)；順便回傳子樹大小 */
  if (t == NULL) { *size = 0; return 0; }
  int a, b;
  double s = phi(t->left, &a) + phi(t->right, &b);
  *size = a + b + 1;
  return s + log2((double)*size);
}

double potential(void) { int s; return phi(root, &s); }

void build(const int *a, int n) { reset(); for (int i = 0; i < n; i++) insert(a[i]); }

void plantRec(Node **slot, Node *par, int key) {   /* 照 BST 規則放入，不做 splay */
  if (*slot == NULL) {
    Node *n = malloc(sizeof(Node));
    if (n == NULL) exit(1);
    n->key = key; n->left = n->right = NULL; n->parent = par;
    *slot = n;
    return;
  }
  if (key < (*slot)->key) plantRec(&(*slot)->left, *slot, key);
  else plantRec(&(*slot)->right, *slot, key);
}

void plant(const int *a, int n) { reset(); for (int i = 0; i < n; i++) plantRec(&root, NULL, a[i]); }

Node *findNode(int key) {
  Node *t = root;
  while (t != NULL && t->key != key) t = key < t->key ? t->left : t->right;
  return t;
}

#define SHOW(msg) do { printf("%-34s ", msg); show(root); printf("   h=%d\n", height(root)); } while (0)

int main(void) {
  /* 1. 遞增插入 1..7：每次插入都只是一次 zig，結果是一條往左的鏈 */
  int asc[] = {1, 2, 3, 4, 5, 6, 7};
  rotCount = 0;
  build(asc, 7);
  printf("insert 1..7 rotations=%ld\n", rotCount);
  SHOW("insert 1..7:");
  rotCount = 0;
  search(1);
  SHOW("then search(1) [splay]:");
  printf("  rotations=%ld\n", rotCount);
  build(asc, 7);
  rotateToRoot(findNode(1));
  SHOW("then 1 rotate-to-root:");

  /* 1b. 同一棵 15 個點的鏈，比較兩種做法 */
  int asc15[15];
  for (int i = 0; i < 15; i++) asc15[i] = i + 1;
  build(asc15, 15);
  search(1);
  SHOW("1..15 then search(1) [splay]:");
  build(asc15, 15);
  rotateToRoot(findNode(1));
  SHOW("1..15 then 1 rotate-to-root:");

  /* 2. 頁面上的例子與題目 */
  int ex[] = {50, 30, 70, 20, 40, 60, 80, 10, 25};
  plant(ex, 9);
  SHOW("plant ex:");
  search(25);
  SHOW("search(25):");
  search(65);
  SHOW("then search(65) miss:");
  deleteKey(50);
  SHOW("then delete(50) join:");

  int q4[] = {10, 20, 30, 40, 50};
  build(q4, 5);
  SHOW("q: insert 10,20,30,40,50:");
  search(10);
  SHOW("   then search(10):");

  int q5[] = {40, 20, 60, 10, 30, 50, 70, 5, 15};
  build(q5, 9);
  SHOW("q: insert 40,20,60,10,30,50,70,5,15:");

  int q6[] = {60, 30, 90, 20, 40, 80, 100, 35, 45};
  plant(q6, 9);
  SHOW("q6 plant:");
  search(35);
  SHOW("q6 search(35):");
  plant(q6, 9);
  deleteKey(40);
  SHOW("q6 delete(40) join:");
  plant(q6, 9);
  deleteBST(40);
  SHOW("q6 delete(40) BST+splay parent:");
  plant(q6, 9);
  deleteKey(60);
  SHOW("q6 delete(60) join:");
  plant(q6, 9);
  deleteBST(60);
  SHOW("q6 delete(60) BST+splay parent:");

  /* 3. 位能：遞增插入 1..7 後 search(1) 的 Φ 變化 */
  build(asc, 7);
  double before = potential();
  rotCount = 0;
  search(1);
  double after = potential();
  printf("phi chain7=%.4f after=%.4f actual rot=%ld amortized=%.4f bound 3*(log2 7 - 0)+1=%.4f\n",
         before, after, rotCount, rotCount + after - before, 3 * log2(7.0) + 1);

  /* 4. 存取 1, 2, ..., n（從遞增插入得到的鏈開始）：splay vs rotate-to-root 的總旋轉次數 */
  for (int n = 10; n <= 1000; n *= 10) {
    for (int mode = 0; mode < 2; mode++) {
      reset();
      for (int i = 1; i <= n; i++) insert(i);  /* 一條往左的鏈 */
      rotCount = 0;
      for (int i = 1; i <= n; i++) {
        Node *x = findNode(i);
        if (mode == 0) splay(x); else rotateToRoot(x);
      }
      printf("n=%d access 1..n %s: rotations=%ld (n-1)+n(n-1)/2=%d\n", n,
             mode == 0 ? "splay        " : "rotate-to-root", rotCount, (n - 1) + n * (n - 1) / 2);
    }
  }

  /* 5. 大量隨機操作：每次檢查 BST 性質、parent 指標、節點數 */
  srand(2026);
  enum { KEYS = 500, OPS = 60000 };
  static int present[KEYS];
  int n = 0;
  reset();
  for (int i = 0; i < OPS; i++) {
    int key = rand() % KEYS, op = rand() % 4;
    if (op < 2) { insert(key); if (!present[key]) { present[key] = 1; n++; } if (root->key != key) { printf("INSERT ROOT FAIL\n"); return 1; } }
    else if (op == 2) { Node *x = search(key); if ((x != NULL) != present[key] || (x && root != x)) { printf("SEARCH FAIL\n"); return 1; } }
    else { if (i % 2) deleteKey(key); else deleteBST(key); if (present[key]) { present[key] = 0; n--; } }
    if (!valid(root, NULL, -1, KEYS) || countNodes(root) != n) { printf("FAIL at op %d\n", i); return 1; }
  }
  printf("random: %d ops ok, final n=%d h=%d\n", OPS, n, height(root));
  reset();
  return 0;
}
