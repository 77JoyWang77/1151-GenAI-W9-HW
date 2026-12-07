/* AVL Tree（AVL 樹）：插入、刪除（左子樹最大／右子樹最小）、四種旋轉
 * 高度慣例：空樹高度 0，只有一個節點高度 1。
 * 平衡因子 BF = 左子樹高 - 右子樹高，AVL 要求每個節點 |BF| <= 1。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined avl-tree.c
 */
#include <stdio.h>
#include <stdlib.h>

typedef struct Node {
  int key;
  int height;                     /* 以這個節點為根的子樹高度（葉子 = 1） */
  struct Node *left, *right;
} Node;

int rotCount = 0;                 /* 統計旋轉次數（測試用） */

int height(Node *t) { return t == NULL ? 0 : t->height; }

int balanceFactor(Node *t) { return height(t->left) - height(t->right); }

void updateHeight(Node *t) {
  int hl = height(t->left), hr = height(t->right);
  t->height = (hl > hr ? hl : hr) + 1;
}

Node *rotateRight(Node *a) {      /* 左子 b 轉上來（LL 用） */
  Node *b = a->left;
  rotCount++;
  a->left = b->right;             /* b 的右子樹改掛到 a 的左邊 */
  b->right = a;                   /* a 變成 b 的右子 */
  updateHeight(a);                /* 先更新變低的 a，再更新 b */
  updateHeight(b);
  return b;                       /* b 是這棵子樹的新根 */
}

Node *rotateLeft(Node *a) {       /* 右子 b 轉上來（RR 用） */
  Node *b = a->right;
  rotCount++;
  a->right = b->left;             /* b 的左子樹改掛到 a 的右邊 */
  b->left = a;                    /* a 變成 b 的左子 */
  updateHeight(a);
  updateHeight(b);
  return b;
}

Node *rebalance(Node *t) {
  updateHeight(t);
  int bf = balanceFactor(t);
  if (bf > 1) {                                /* 左邊太高 */
    if (balanceFactor(t->left) < 0)            /* LR：先對左子左旋，變成 LL */
      t->left = rotateLeft(t->left);
    return rotateRight(t);                     /* LL：對 t 右旋 */
  }
  if (bf < -1) {                               /* 右邊太高 */
    if (balanceFactor(t->right) > 0)           /* RL：先對右子右旋，變成 RR */
      t->right = rotateRight(t->right);
    return rotateLeft(t);                      /* RR：對 t 左旋 */
  }
  return t;                                    /* |BF| <= 1，不用動 */
}

Node *insert(Node *t, int key) {
  if (t == NULL) {                             /* 找到空位：新節點一定是葉子 */
    Node *n = malloc(sizeof(Node));
    if (n == NULL) exit(1);
    n->key = key;
    n->height = 1;
    n->left = n->right = NULL;
    return n;
  }
  if (key < t->key) t->left = insert(t->left, key);
  else if (key > t->key) t->right = insert(t->right, key);
  else return t;                               /* 重複的 key 不插入 */
  return rebalance(t);                         /* 遞迴返回時一路往上檢查 */
}

Node *deleteNode(Node *t, int key) {
  if (t == NULL) return NULL;                  /* 找不到，什麼都不做 */
  if (key < t->key) t->left = deleteNode(t->left, key);
  else if (key > t->key) t->right = deleteNode(t->right, key);
  else if (t->left != NULL && t->right != NULL) {
    Node *s = t->left;                         /* 左子樹最大（中序前驅） */
    while (s->right != NULL) s = s->right;
    t->key = s->key;                           /* 複製前驅的值 */
    t->left = deleteNode(t->left, s->key);     /* 再到左子樹刪掉前驅 */
  } else {
    Node *child = t->left != NULL ? t->left : t->right;
    free(t);                                   /* 最多一個子節點：子節點頂上來 */
    return child;
  }
  return rebalance(t);                         /* 返回途中每一層都要檢查 */
}

Node *deleteSucc(Node *t, int key) {
  if (t == NULL) return NULL;
  if (key < t->key) t->left = deleteSucc(t->left, key);
  else if (key > t->key) t->right = deleteSucc(t->right, key);
  else if (t->left != NULL && t->right != NULL) {
    Node *s = t->right;                        /* 右子樹最小（中序後繼） */
    while (s->left != NULL) s = s->left;
    t->key = s->key;                           /* 複製後繼的值 */
    t->right = deleteSucc(t->right, s->key);   /* 再到右子樹刪掉後繼 */
  } else {
    Node *child = t->left != NULL ? t->left : t->right;
    free(t);
    return child;
  }
  return rebalance(t);
}

/* 高度 h 的 AVL 樹最少節點數：N(0)=0、N(1)=1、N(h)=N(h-1)+N(h-2)+1 */
long minNodes(int h) {
  if (h <= 0) return 0;
  if (h == 1) return 1;
  long a = 0, b = 1, c = 0;                    /* a = N(h-2)，b = N(h-1) */
  for (int i = 2; i <= h; i++) {
    c = b + a + 1;
    a = b;
    b = c;
  }
  return c;
}

/* ---------------- 以下是測試用 ---------------- */

/* 檢查 BST 順序、height 欄位、|BF| <= 1；回傳高度，不合法回傳 -1 */
int checkAVL(Node *t, long lo, long hi) {
  if (t == NULL) return 0;
  if (t->key <= lo || t->key >= hi) return -1;
  int hl = checkAVL(t->left, lo, t->key);
  int hr = checkAVL(t->right, t->key, hi);
  if (hl < 0 || hr < 0) return -1;
  if (hl - hr > 1 || hr - hl > 1) return -1;
  int h = (hl > hr ? hl : hr) + 1;
  if (t->height != h) return -1;
  return h;
}

int countNodes(Node *t) { return t == NULL ? 0 : 1 + countNodes(t->left) + countNodes(t->right); }

void freeTree(Node *t) {
  if (t == NULL) return;
  freeTree(t->left);
  freeTree(t->right);
  free(t);
}

/* 印成 key(左, 右) 的形式 */
void show(Node *t) {
  if (t == NULL) { printf("-"); return; }
  printf("%d", t->key);
  if (t->left == NULL && t->right == NULL) return;
  printf("(");
  show(t->left);
  printf(", ");
  show(t->right);
  printf(")");
}

Node *build(const int *a, int n) {
  Node *t = NULL;
  for (int i = 0; i < n; i++) t = insert(t, a[i]);
  return t;
}

/* 建一棵高度 h、節點數最少的 AVL 樹（Fibonacci tree），key 依中序從 *next 開始編 */
Node *fibTree(int h, int *next) {
  if (h <= 0) return NULL;
  Node *t = malloc(sizeof(Node));
  if (t == NULL) exit(1);
  t->left = fibTree(h - 1, next);              /* 左邊高 h-1，右邊高 h-2 */
  t->key = (*next)++;
  t->right = fibTree(h - 2, next);
  updateHeight(t);
  return t;
}

int main(void) {
  /* 1. 經典序列 */
  int s1[] = {1, 2, 3, 4, 5, 6, 7};
  int s2[] = {4, 5, 6, 1, 2, 3, 7};
  int s3[] = {100, 80, 60, 40, 50, 65, 70, 75, 64};
  int s4[] = {30, 10, 20};                     /* LR */
  int s5[] = {10, 30, 20};                     /* RL */
  int *seqs[] = {s1, s2, s3, s4, s5};
  int lens[] = {7, 7, 9, 3, 3};
  for (int k = 0; k < 5; k++) {
    rotCount = 0;
    Node *t = build(seqs[k], lens[k]);
    printf("seq%d: ", k + 1);
    show(t);
    printf("  rotations=%d valid=%d\n", rotCount, checkAVL(t, -1000000, 1000000) >= 0);
    freeTree(t);
  }

  /* 2. 最少節點數與 Fibonacci：N(h) = F(h+2) - 1 */
  long f[60];
  f[0] = 0; f[1] = 1;
  for (int i = 2; i < 60; i++) f[i] = f[i - 1] + f[i - 2];
  printf("h N(h):");
  for (int h = 1; h <= 10; h++) {
    printf(" %ld", minNodes(h));
    if (minNodes(h) != f[h + 2] - 1) { printf("\nFIB MISMATCH\n"); return 1; }
  }
  printf("\n");
  for (int h = 1; h <= 12; h++) {
    int next = 1;
    Node *t = fibTree(h, &next);
    if (checkAVL(t, -1000000, 1000000) != h || countNodes(t) != minNodes(h)) { printf("FIBTREE FAIL %d\n", h); return 1; }
    freeTree(t);
  }

  /* 3. 大量隨機操作：每次操作後檢查 AVL 性質，並和 present[] 比對 */
  srand(12345);
  enum { KEYS = 600, OPS = 60000 };
  static int present[KEYS];
  Node *t = NULL;
  int n = 0, maxInsRot = 0, maxDelRot = 0;
  for (int i = 0; i < OPS; i++) {
    int key = rand() % KEYS, op = rand() % 3;
    rotCount = 0;
    if (op < 2) {
      t = insert(t, key);
      if (!present[key]) { present[key] = 1; n++; }
      if (rotCount > maxInsRot) maxInsRot = rotCount;
    } else {
      t = (i % 2) ? deleteNode(t, key) : deleteSucc(t, key);
      if (present[key]) { present[key] = 0; n--; }
      if (rotCount > maxDelRot) maxDelRot = rotCount;
    }
    int h = checkAVL(t, -1, KEYS);
    if (h < 0 || countNodes(t) != n) { printf("FAIL at op %d\n", i); return 1; }
    if (n < minNodes(h)) { printf("HEIGHT BOUND FAIL\n"); return 1; }  /* n >= N(h) */
  }
  printf("random: %d ops ok, final n=%d h=%d, max rotations insert=%d delete=%d\n",
         OPS, n, height(t), maxInsRot, maxDelRot);
  freeTree(t);

  /* 4. 刪除會一路旋轉：Fibonacci tree 刪掉右側最淺處的葉子 */
  for (int h = 4; h <= 8; h++) {
    int next = 1;
    Node *ft = fibTree(h, &next);
    Node *x = ft;                              /* 往右走到底，刪掉那個節點 */
    while (x->right != NULL) x = x->right;
    rotCount = 0;
    ft = deleteNode(ft, x->key);
    printf("fib h=%d n=%ld delete %d: rotations=%d valid=%d\n", h, minNodes(h), next - 1,
           rotCount, checkAVL(ft, -1000000, 1000000) >= 0);
    freeTree(ft);
  }
  return 0;
}
