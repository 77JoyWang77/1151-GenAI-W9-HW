/* B-tree of order M：插入（溢位分裂）、刪除（借或合併）、搜尋
 * order M = 每個節點最多 M 個子節點、M − 1 個 key；
 * 根以外的節點至少 ⌈M/2⌉ 個子節點（⌈M/2⌉ − 1 個 key）。
 * 編譯：gcc -std=c99 -Wall -Wextra b-tree.c
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXM 8                    /* 程式支援的最大 order */

typedef struct BNode {
    int n;                        /* 目前的 key 數 */
    int leaf;                     /* 1 = 葉節點 */
    int key[MAXM];                /* 多留一格，暫放溢位的第 M 個 key */
    struct BNode *child[MAXM + 1];
} BNode;

int M = 3;                        /* order */
int upRight = 0;                  /* 偶數 M 分裂時：0 = 上推左中位，1 = 上推右中位 */
int useSucc = 0;                  /* 刪內部 key：0 = 前驅（左子樹最大），1 = 後繼 */
int leftFirst = 1;                /* 借 key 時先看左兄弟 */

#define MAXKEY (M - 1)
#define MINKEY ((M + 1) / 2 - 1)  /* ⌈M/2⌉ − 1 */

BNode *newNode(int leaf) {
    BNode *x = calloc(1, sizeof(BNode));
    if (x == NULL) exit(1);
    x->leaf = leaf;
    return x;
}

/* 搜尋：每個節點在 key 之間找到該往哪個子樹走 */
BNode *search(BNode *x, int k, int *pos) {
    while (x != NULL) {
        int i = 0;
        while (i < x->n && k > x->key[i]) i++;
        if (i < x->n && k == x->key[i]) { *pos = i; return x; }
        x = x->leaf ? NULL : x->child[i];   /* 走第 i 個子樹 */
    }
    return NULL;
}

/* 把 k 放進 x 的第 i 格，r 是 k 右邊的子節點 */
void insertAt(BNode *x, int i, int k, BNode *r) {
    for (int j = x->n; j > i; j--) {
        x->key[j] = x->key[j - 1];
        x->child[j + 1] = x->child[j];
    }
    x->key[i] = k;
    x->child[i + 1] = r;
    x->n++;
}

/* x 有 M 個 key（溢位）：中間的 key 上推，右半邊搬到新節點 */
void split(BNode *x, int *up, BNode **right) {
    int mid = upRight ? M / 2 : (M - 1) / 2;    /* 預設上推第 ⌈M/2⌉ 個 key */
    BNode *r = newNode(x->leaf);
    r->n = x->n - mid - 1;
    for (int j = 0; j < r->n; j++) r->key[j] = x->key[mid + 1 + j];
    for (int j = 0; j <= r->n; j++) r->child[j] = x->child[mid + 1 + j];
    *up = x->key[mid];
    x->n = mid;                                 /* 左半邊留在原節點 */
    *right = r;
}

/* 在 x 的子樹插入 k；x 分裂時回傳 1，並傳回上推的 key 與新的右節點 */
int insertRec(BNode *x, int k, int *up, BNode **right) {
    int i = 0;
    while (i < x->n && k > x->key[i]) i++;
    if (x->leaf) {
        insertAt(x, i, k, NULL);                /* 新 key 一定放在葉子 */
    } else {
        int upKey;
        BNode *r;
        if (!insertRec(x->child[i], k, &upKey, &r)) return 0;
        insertAt(x, i, upKey, r);               /* 子節點分裂：接住上推的 key */
    }
    if (x->n <= MAXKEY) return 0;               /* 沒有溢位，結束 */
    split(x, up, right);
    return 1;
}

BNode *insert(BNode *root, int k) {
    int pos, up;
    BNode *r;
    if (root == NULL) {
        root = newNode(1);
        root->key[0] = k;
        root->n = 1;
        return root;
    }
    if (search(root, k, &pos) != NULL) return root;   /* 已存在 */
    if (insertRec(root, k, &up, &r)) {                 /* 根分裂：樹長高一層 */
        BNode *s = newNode(0);
        s->key[0] = up;
        s->n = 1;
        s->child[0] = root;
        s->child[1] = r;
        root = s;
    }
    return root;
}

/* 拿掉 x 的第 i 個 key 和它右邊的子指標 */
void removeAt(BNode *x, int i) {
    for (int j = i; j < x->n - 1; j++) {
        x->key[j] = x->key[j + 1];
        x->child[j + 1] = x->child[j + 2];
    }
    x->n--;
}

/* 向左兄弟借：父節點的分隔 key 下來，左兄弟最大的 key 上去 */
void borrowLeft(BNode *p, int i) {
    BNode *c = p->child[i], *L = p->child[i - 1];
    for (int j = c->n; j > 0; j--) c->key[j] = c->key[j - 1];
    for (int j = c->n + 1; j > 0; j--) c->child[j] = c->child[j - 1];
    c->key[0] = p->key[i - 1];
    c->child[0] = L->child[L->n];
    c->n++;
    p->key[i - 1] = L->key[L->n - 1];
    L->n--;
}

/* 向右兄弟借：父節點的分隔 key 下來，右兄弟最小的 key 上去 */
void borrowRight(BNode *p, int i) {
    BNode *c = p->child[i], *R = p->child[i + 1];
    c->key[c->n] = p->key[i];
    c->child[c->n + 1] = R->child[0];
    c->n++;
    p->key[i] = R->key[0];
    for (int j = 0; j < R->n - 1; j++) R->key[j] = R->key[j + 1];
    for (int j = 0; j < R->n; j++) R->child[j] = R->child[j + 1];
    R->n--;
}

/* 合併 child[i]、分隔 key[i]、child[i + 1] 成一個節點 */
void merge(BNode *p, int i) {
    BNode *A = p->child[i], *B = p->child[i + 1];
    A->key[A->n] = p->key[i];                   /* 分隔 key 拉下來 */
    for (int j = 0; j < B->n; j++) A->key[A->n + 1 + j] = B->key[j];
    for (int j = 0; j <= B->n; j++) A->child[A->n + 1 + j] = B->child[j];
    A->n += B->n + 1;
    free(B);
    removeAt(p, i);                             /* 父節點少一個 key */
}

/* p 的第 i 個子節點 key 不足：先借，借不到才合併 */
void fixChild(BNode *p, int i) {
    BNode *L = i > 0 ? p->child[i - 1] : NULL;
    BNode *R = i < p->n ? p->child[i + 1] : NULL;
    if (L && L->n > MINKEY && (leftFirst || !R || R->n <= MINKEY)) borrowLeft(p, i);
    else if (R && R->n > MINKEY) borrowRight(p, i);
    else if (L && (leftFirst || !R)) merge(p, i - 1);   /* 和左兄弟合併 */
    else merge(p, i);                                   /* 和右兄弟合併 */
}

/* 從 x 的子樹刪除 k；回傳 x 是否 key 不足（underflow） */
int deleteRec(BNode *x, int k) {
    int i = 0;
    while (i < x->n && k > x->key[i]) i++;
    if (x->leaf) {
        removeAt(x, i);                         /* 葉子：直接拿掉 */
        return x->n < MINKEY;
    }
    if (i < x->n && x->key[i] == k) {           /* 內部節點：找替代的 key */
        if (!useSucc) {                         /* 前驅 = 左子樹最大 */
            BNode *q = x->child[i];
            while (!q->leaf) q = q->child[q->n];
            k = x->key[i] = q->key[q->n - 1];
        } else {                                /* 後繼 = 右子樹最小 */
            BNode *q = x->child[i + 1];
            while (!q->leaf) q = q->child[0];
            k = x->key[i] = q->key[0];
            i++;
        }
    }
    if (deleteRec(x->child[i], k)) fixChild(x, i);
    return x->n < MINKEY;
}

BNode *delete(BNode *root, int k) {
    int pos;
    if (root == NULL || search(root, k, &pos) == NULL) return root;  /* 找不到 */
    deleteRec(root, k);
    if (root->n == 0) {                         /* 根被借光或合併光 */
        BNode *old = root;
        root = root->leaf ? NULL : root->child[0];   /* 樹變矮一層 */
        free(old);
    }
    return root;
}

/* ---------- 以下為測試用 ---------- */

/* 依層序印成字串，例如 "[20] / [10] [35 45]" */
void toStr(BNode *root, char *out) {
    BNode *q[256];
    int lv[256], head = 0, tail = 0, cur = 0;
    out[0] = '\0';
    if (root == NULL) { strcat(out, "(empty)"); return; }
    q[tail] = root; lv[tail++] = 0;
    while (head < tail) {
        BNode *x = q[head];
        int l = lv[head++];
        char buf[64];
        if (l != cur) { strcat(out, " /"); cur = l; }
        strcat(out, out[0] ? " [" : "[");
        for (int j = 0; j < x->n; j++) {
            sprintf(buf, j ? " %d" : "%d", x->key[j]);
            strcat(out, buf);
        }
        strcat(out, "]");
        if (!x->leaf)
            for (int j = 0; j <= x->n; j++) { q[tail] = x->child[j]; lv[tail++] = l + 1; }
    }
}

/* 檢查 B-tree 性質，回傳樹高（葉子層數），不合法回傳 -1 */
int check(BNode *x, int isRoot, int lo, int hi) {
    if (x->n > MAXKEY || (!isRoot && x->n < MINKEY) || x->n < 1) return -1;
    for (int j = 0; j < x->n; j++) {
        if (x->key[j] <= lo || x->key[j] >= hi) return -1;
        if (j && x->key[j] <= x->key[j - 1]) return -1;
    }
    if (x->leaf) return 1;
    int h = -2;
    for (int j = 0; j <= x->n; j++) {
        int a = j ? x->key[j - 1] : lo, b = j < x->n ? x->key[j] : hi;
        int hj = check(x->child[j], 0, a, b);
        if (hj < 0 || (h != -2 && hj != h)) return -1;
        h = hj;
    }
    return h + 1;
}

void freeTree(BNode *x) {
    if (x == NULL) return;
    if (!x->leaf)
        for (int j = 0; j <= x->n; j++) freeTree(x->child[j]);
    free(x);
}

int fails = 0;
void expect(BNode *root, const char *want) {
    char s[1024];
    toStr(root, s);
    int ok = strcmp(s, want) == 0 && (root == NULL || check(root, 1, -100000, 100000) > 0);
    printf("%s  %s\n", ok ? "OK  " : "FAIL", s);
    if (!ok) { printf("      want %s\n", want); fails++; }
}

BNode *build(const int *a, int n) {
    BNode *root = NULL;
    for (int i = 0; i < n; i++) root = insert(root, a[i]);
    return root;
}

/* 直接造出指定的節點（測試用），kids 為 NULL 表示葉子 */
BNode *mk(int n, const int *keys, BNode **kids) {
    BNode *x = newNode(kids == NULL);
    x->n = n;
    for (int j = 0; j < n; j++) x->key[j] = keys[j];
    if (kids)
        for (int j = 0; j <= n; j++) x->child[j] = kids[j];
    return x;
}

int main(void) {
    BNode *root;

    /* 1. order 3（2-3 樹）依序插入 11 個 key */
    M = 3;
    int a1[] = {80, 40, 20, 100, 60, 30, 50, 70, 10, 25, 35};
    root = build(a1, 11);
    expect(root, "[30 60] / [20] [40] [80] / [10] [25] [35] [50] [70] [100]");
    freeTree(root);

    /* 2. order 3 刪除 70, 10, 60, 95：先借、借不到才合併 */
    {
        int r[] = {50, 80}, l1[] = {10, 20}, l2[] = {60, 70}, l3[] = {90, 95};
        BNode *k[] = {mk(2, l1, NULL), mk(2, l2, NULL), mk(2, l3, NULL)};
        root = mk(2, r, k);
        int d[] = {70, 10, 60, 95};
        for (int i = 0; i < 4; i++) root = delete(root, d[i]);
        expect(root, "[50] / [20] [80 90]");
        freeTree(root);
    }

    /* 3. order 4：插入溢位一路分裂到根，再刪除連鎖合併到根 */
    M = 4;
    {
        int r[] = {20, 35}, l1[] = {10, 15}, l2[] = {25, 30}, l3[] = {40, 45, 50};
        BNode *k[] = {mk(2, l1, NULL), mk(2, l2, NULL), mk(3, l3, NULL)};
        root = mk(2, r, k);
        int a[] = {62, 5, 85, 12};
        for (int i = 0; i < 4; i++) root = insert(root, a[i]);
        expect(root, "[20] / [10] [35 45] / [5] [12 15] [25 30] [40] [50 62 85]");
        int d[] = {5, 50, 62, 85, 10};
        for (int i = 0; i < 5; i++) root = delete(root, d[i]);
        expect(root, "[20 35] / [12 15] [25 30] [40 45]");
        freeTree(root);
    }

    /* 4. minimum degree t = 3（order 6） */
    M = 6;
    int a4[] = {5, 6, 4, 2, 1, 7, 8, 10};
    root = build(a4, 8);
    expect(root, "[4] / [1 2] [5 6 7 8 10]");
    root = insert(root, 9);
    expect(root, "[4 7] / [1 2] [5 6] [8 9 10]");
    freeTree(root);

    /* 5. 隨機壓力測試：各種 order 與選項，每步都檢查性質 */
    srand(7);
    for (int t = 0; t < 400; t++) {
        M = 3 + t % 6;
        upRight = (t / 6) % 2; useSucc = (t / 12) % 2; leftFirst = (t / 24) % 2;
        int in[200] = {0}, cnt = 0;
        root = NULL;
        for (int s = 0; s < 300; s++) {
            int k = rand() % 120;
            if (rand() % 3) { root = insert(root, k); if (!in[k]) { in[k] = 1; cnt++; } }
            else { root = delete(root, k); if (in[k]) { in[k] = 0; cnt--; } }
            if (root && check(root, 1, -1, 1000) < 0) { printf("FAIL random t=%d\n", t); fails++; break; }
            if (!root && cnt) { printf("FAIL empty t=%d\n", t); fails++; break; }
        }
        freeTree(root);
    }
    upRight = 0; useSucc = 0; leftFirst = 1;

    printf("%s\n", fails ? "SOME TESTS FAILED" : "all tests passed");
    return fails != 0;
}
