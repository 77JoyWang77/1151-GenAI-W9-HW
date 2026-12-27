/* B+ 樹：搜尋、範圍查詢、插入（葉子複製上去、內部節點移上去）、刪除（借與合併）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined b-plus-tree.c
 */
#include <stdio.h>
#include <stdlib.h>

#define MAXM 8                    /* 程式支援的最大 order */

typedef struct BPNode {
    int n;                        /* 目前的 key 數 */
    int leaf;                     /* 1 = 葉節點（資料都在這一層） */
    int key[MAXM];                /* 多留一格，暫放溢位的第 M 個 key */
    struct BPNode *child[MAXM + 1];   /* 內部節點的子指標 */
    struct BPNode *next;          /* 葉節點：指向右邊的葉子 */
} BPNode;

int M = 4;                        /* order：內部節點最多 M 個子 */
int leafLeftMore = 1;             /* 葉子分裂：1 = 左半留 ⌈M/2⌉ 個，0 = 左半留 ⌊M/2⌋ 個 */
int upRight = 0;                  /* 內部節點分裂（偶數 M）：0 = 上推左中位，1 = 右中位 */
int updateIndex = 0;              /* 刪除後：0 = 內部的路標保留，1 = 換成後繼 */
int leftFirst = 1;                /* 借或合併時先看左兄弟 */

#define MAXKEY (M - 1)            /* 內部節點與葉子最多 M − 1 個 key */
#define MIN_LEAF (M / 2)          /* 葉子至少 ⌈(M − 1)/2⌉ 個 key */
#define MIN_INNER ((M + 1) / 2 - 1)   /* 內部節點至少 ⌈M/2⌉ − 1 個 key（⌈M/2⌉ 個子） */

BPNode *newNode(int leaf) {
    BPNode *x = calloc(1, sizeof(BPNode));
    if (x == NULL) { perror("calloc"); exit(1); }
    x->leaf = leaf;
    return x;
}

/* ---------- 搜尋 ---------- */

/* 從根走到 k 應該在的葉子：k ≥ key[i] 就往右（右子樹放 ≥ key 的值） */
BPNode *findLeaf(BPNode *x, int k) {
    while (!x->leaf) {
        int i = 0;
        while (i < x->n && k >= x->key[i]) i++;
        x = x->child[i];
    }
    return x;
}

int search(BPNode *root, int k) {
    if (root == NULL) return 0;
    BPNode *leaf = findLeaf(root, k);        /* 內部節點看到 k 也不停，一定走到葉子 */
    for (int i = 0; i < leaf->n; i++)
        if (leaf->key[i] == k) return 1;
    return 0;
}

/* 範圍查詢 [a, b]：先找到 a 所在的葉子，再沿著 next 往右掃 */
int rangeQuery(BPNode *root, int a, int b, int out[]) {
    int cnt = 0;
    if (root == NULL) return 0;
    BPNode *leaf = findLeaf(root, a);
    while (leaf != NULL) {
        for (int i = 0; i < leaf->n; i++) {
            if (leaf->key[i] > b) return cnt;    /* 超過 b，後面都更大 */
            if (leaf->key[i] >= a) out[cnt++] = leaf->key[i];
        }
        leaf = leaf->next;                       /* 走到右邊的葉子 */
    }
    return cnt;
}

/* ---------- 插入 ---------- */

/* 把 k 放進 x 的第 i 格，r 是 k 右邊的子節點 */
void insertAt(BPNode *x, int i, int k, BPNode *r) {
    for (int j = x->n; j > i; j--) {
        x->key[j] = x->key[j - 1];
        x->child[j + 1] = x->child[j];
    }
    x->key[i] = k;
    x->child[i + 1] = r;
    x->n++;
}

/* 葉子有 M 個 key（溢位）：右半搬到新葉子，右半的第一個 key「複製」上去 */
void splitLeaf(BPNode *x, int *up, BPNode **right) {
    int keep = leafLeftMore ? (M + 1) / 2 : M / 2;   /* 左半留幾個 */
    BPNode *r = newNode(1);
    r->n = x->n - keep;
    for (int j = 0; j < r->n; j++) r->key[j] = x->key[keep + j];
    x->n = keep;
    r->next = x->next;                  /* 新葉子接進鏈結串列 */
    x->next = r;
    *up = r->key[0];                    /* 複製：右葉仍保留這個 key */
    *right = r;
}

/* 內部節點有 M 個 key（溢位）：中間的 key「移」上去，下面不再保留 */
void splitInner(BPNode *x, int *up, BPNode **right) {
    int mid = upRight ? M / 2 : (M - 1) / 2;    /* 預設上推第 ⌈M/2⌉ 個 key */
    BPNode *r = newNode(0);
    r->n = x->n - mid - 1;
    for (int j = 0; j < r->n; j++) r->key[j] = x->key[mid + 1 + j];
    for (int j = 0; j <= r->n; j++) r->child[j] = x->child[mid + 1 + j];
    *up = x->key[mid];
    x->n = mid;                         /* key[mid] 不在左半，也不在右半 */
    *right = r;
}

/* 在 x 的子樹插入 k；x 分裂時回傳 1，並傳回上推的 key 與新的右節點 */
int insertRec(BPNode *x, int k, int *up, BPNode **right) {
    int i = 0;
    if (x->leaf) {
        while (i < x->n && k > x->key[i]) i++;
        insertAt(x, i, k, NULL);                /* 新 key 一定放在葉子 */
        if (x->n <= MAXKEY) return 0;
        splitLeaf(x, up, right);
        return 1;
    }
    while (i < x->n && k >= x->key[i]) i++;
    int upKey;
    BPNode *r;
    if (!insertRec(x->child[i], k, &upKey, &r)) return 0;
    insertAt(x, i, upKey, r);                   /* 子節點分裂：接住上來的 key */
    if (x->n <= MAXKEY) return 0;
    splitInner(x, up, right);
    return 1;
}

BPNode *insert(BPNode *root, int k) {
    int up;
    BPNode *r;
    if (root == NULL) {
        root = newNode(1);
        root->key[0] = k;
        root->n = 1;
        return root;
    }
    if (search(root, k)) return root;                  /* 已存在 */
    if (insertRec(root, k, &up, &r)) {                 /* 根分裂：樹長高一層 */
        BPNode *s = newNode(0);
        s->key[0] = up;
        s->n = 1;
        s->child[0] = root;
        s->child[1] = r;
        root = s;
    }
    return root;
}

/* ---------- 刪除 ---------- */

/* 拿掉 x 的第 i 個 key 和它右邊的子指標 */
void removeAt(BPNode *x, int i) {
    for (int j = i; j < x->n - 1; j++) {
        x->key[j] = x->key[j + 1];
        x->child[j + 1] = x->child[j + 2];
    }
    x->n--;
}

/* 葉子向左兄弟借：左兄弟最大的 key 搬過來，分隔 key 改成自己的新最小值 */
void leafBorrowLeft(BPNode *p, int i) {
    BPNode *c = p->child[i], *L = p->child[i - 1];
    for (int j = c->n; j > 0; j--) c->key[j] = c->key[j - 1];
    c->key[0] = L->key[L->n - 1];
    c->n++;
    L->n--;
    p->key[i - 1] = c->key[0];
}

/* 葉子向右兄弟借：右兄弟最小的 key 搬過來，分隔 key 改成右兄弟的新最小值 */
void leafBorrowRight(BPNode *p, int i) {
    BPNode *c = p->child[i], *R = p->child[i + 1];
    c->key[c->n] = R->key[0];
    c->n++;
    for (int j = 0; j < R->n - 1; j++) R->key[j] = R->key[j + 1];
    R->n--;
    p->key[i] = R->key[0];
}

/* 合併相鄰葉子 child[i]、child[i + 1]：分隔 key 直接刪掉，不拉下來 */
void leafMerge(BPNode *p, int i) {
    BPNode *A = p->child[i], *B = p->child[i + 1];
    for (int j = 0; j < B->n; j++) A->key[A->n + j] = B->key[j];
    A->n += B->n;
    A->next = B->next;                          /* 鏈結串列跳過 B */
    free(B);
    removeAt(p, i);                             /* 父節點少一個 key */
}

/* 內部節點向左兄弟借（rotation）：分隔 key 下來，左兄弟最大的 key 上去 */
void innerBorrowLeft(BPNode *p, int i) {
    BPNode *c = p->child[i], *L = p->child[i - 1];
    for (int j = c->n; j > 0; j--) c->key[j] = c->key[j - 1];
    for (int j = c->n + 1; j > 0; j--) c->child[j] = c->child[j - 1];
    c->key[0] = p->key[i - 1];
    c->child[0] = L->child[L->n];
    c->n++;
    p->key[i - 1] = L->key[L->n - 1];
    L->n--;
}

/* 內部節點向右兄弟借（rotation）：分隔 key 下來，右兄弟最小的 key 上去 */
void innerBorrowRight(BPNode *p, int i) {
    BPNode *c = p->child[i], *R = p->child[i + 1];
    c->key[c->n] = p->key[i];
    c->child[c->n + 1] = R->child[0];
    c->n++;
    p->key[i] = R->key[0];
    for (int j = 0; j < R->n - 1; j++) R->key[j] = R->key[j + 1];
    for (int j = 0; j < R->n; j++) R->child[j] = R->child[j + 1];
    R->n--;
}

/* 合併內部節點 child[i]、分隔 key[i]、child[i + 1]：分隔 key 拉下來 */
void innerMerge(BPNode *p, int i) {
    BPNode *A = p->child[i], *B = p->child[i + 1];
    A->key[A->n] = p->key[i];
    for (int j = 0; j < B->n; j++) A->key[A->n + 1 + j] = B->key[j];
    for (int j = 0; j <= B->n; j++) A->child[A->n + 1 + j] = B->child[j];
    A->n += B->n + 1;
    free(B);
    removeAt(p, i);
}

/* p 的第 i 個子節點 key 不足：先借，借不到才合併 */
void fixChild(BPNode *p, int i) {
    BPNode *c = p->child[i];
    int min = c->leaf ? MIN_LEAF : MIN_INNER;
    BPNode *L = i > 0 ? p->child[i - 1] : NULL;
    BPNode *R = i < p->n ? p->child[i + 1] : NULL;
    int canL = L && L->n > min, canR = R && R->n > min;
    if (canL && (leftFirst || !canR)) {
        if (c->leaf) leafBorrowLeft(p, i); else innerBorrowLeft(p, i);
    } else if (canR) {
        if (c->leaf) leafBorrowRight(p, i); else innerBorrowRight(p, i);
    } else {
        int j = (L && (leftFirst || !R)) ? i - 1 : i;    /* 和左或右兄弟合併 */
        if (c->leaf) leafMerge(p, j); else innerMerge(p, j);
    }
}

/* 從 x 的子樹刪除 k；回傳 x 是否 key 不足（underflow） */
int deleteRec(BPNode *x, int k) {
    int i = 0;
    if (x->leaf) {
        while (x->key[i] != k) i++;
        removeAt(x, i);                         /* 資料只在葉子：直接拿掉 */
        return x->n < MIN_LEAF;
    }
    while (i < x->n && k >= x->key[i]) i++;
    if (deleteRec(x->child[i], k)) fixChild(x, i);
    return x->n < MIN_INNER;
}

/* 把等於 k 的路標換成它右子樹的最小 key（updateIndex = 1 時才做） */
void replaceIndex(BPNode *x, int k) {
    while (x != NULL && !x->leaf) {
        int i = 0;
        while (i < x->n && k >= x->key[i]) i++;
        if (i > 0 && x->key[i - 1] == k) {
            BPNode *q = x->child[i];
            while (!q->leaf) q = q->child[0];
            x->key[i - 1] = q->key[0];          /* 右子樹最小 = k 的後繼 */
        }
        x = x->child[i];
    }
}

BPNode *delete(BPNode *root, int k) {
    if (!search(root, k)) return root;          /* 找不到 */
    deleteRec(root, k);
    if (root->n == 0) {                         /* 根被合併光 */
        BPNode *old = root;
        root = root->leaf ? NULL : root->child[0];   /* 樹變矮一層 */
        free(old);
    }
    if (updateIndex) replaceIndex(root, k);
    return root;
}

/* ---------- 容量計算 ---------- */

/* 一個 block 的內部節點：m 個指標 + (m − 1) 個 key ≤ block */
int innerFanout(int block, int keySize, int ptrSize) {
    return (block + keySize) / (keySize + ptrSize);
}

/* 一個 block 的葉子：L 筆（key + 記錄指標）+ 1 個 next 指標 ≤ block */
int leafCapacity(int block, int keySize, int recPtrSize, int ptrSize) {
    return (block - ptrSize) / (keySize + recPtrSize);
}

/* ---------- 測試用：印出、檢查、釋放 ---------- */

int height(BPNode *x) { return x == NULL ? 0 : 1 + (x->leaf ? 0 : height(x->child[0])); }

void printLevel(BPNode *x, int d) {
    if (d == 0) {
        printf("[");
        for (int i = 0; i < x->n; i++) printf(i ? " %d" : "%d", x->key[i]);
        printf("] ");
        return;
    }
    for (int i = 0; i <= x->n; i++) printLevel(x->child[i], d - 1);
}

void printTree(const char *msg, BPNode *root) {
    printf("%-14s", msg);
    if (root == NULL) { printf("（空樹）\n"); return; }
    int h = height(root);
    for (int d = 0; d < h; d++) {
        if (d) printf("/ ");
        printLevel(root, d);
    }
    printf("\n");
}

/* 檢查 B+ 樹的所有性質，回傳葉子數；不合法就結束程式 */
void bad(const char *why) { printf("錯誤：%s\n", why); exit(1); }
int checkRec(BPNode *x, int isRoot, int lo, int hi, int depth, int *leafDepth, BPNode **prevLeaf) {
    for (int i = 0; i + 1 < x->n; i++) if (x->key[i] >= x->key[i + 1]) bad("key 沒有遞增");
    for (int i = 0; i < x->n; i++) if (x->key[i] < lo || x->key[i] >= hi) bad("key 超出範圍");
    if (x->n > MAXKEY) bad("key 太多");
    if (x->leaf) {
        if (!isRoot && x->n < MIN_LEAF) bad("葉子 key 太少");
        if (*leafDepth < 0) *leafDepth = depth;
        else if (*leafDepth != depth) bad("葉子不同層");
        if (*prevLeaf != NULL && (*prevLeaf)->next != x) bad("葉子鏈結錯誤");
        *prevLeaf = x;
        return 1;
    }
    if (x->n < (isRoot ? 1 : MIN_INNER)) bad("內部節點 key 太少");
    int cnt = 0;
    for (int i = 0; i <= x->n; i++)
        cnt += checkRec(x->child[i], 0, i ? x->key[i - 1] : lo, i < x->n ? x->key[i] : hi,
                        depth + 1, leafDepth, prevLeaf);
    return cnt;
}
void check(BPNode *root) {
    int ld = -1;
    BPNode *prev = NULL;
    if (root == NULL) return;
    checkRec(root, 1, -1000000, 1000000, 0, &ld, &prev);
    if (prev->next != NULL) bad("最右葉子的 next 不是 NULL");
}

void freeTree(BPNode *x) {
    if (x == NULL) return;
    if (!x->leaf) for (int i = 0; i <= x->n; i++) freeTree(x->child[i]);
    free(x);
}

/* 隨機插入、刪除，和一個「有沒有這個 key」的陣列比對 */
void randomTest(void) {
    static int has[200];
    unsigned seed = 12345;
    for (M = 3; M <= 6; M++)
        for (int opt = 0; opt < 16; opt++) {
            leafLeftMore = opt & 1; upRight = (opt >> 1) & 1;
            updateIndex = (opt >> 2) & 1; leftFirst = (opt >> 3) & 1;
            BPNode *root = NULL;
            for (int i = 0; i < 200; i++) has[i] = 0;
            for (int step = 0; step < 3000; step++) {
                seed = seed * 1103515245u + 12345u;
                int k = (int)((seed >> 8) % 200);
                if ((seed >> 20) % 3) { root = insert(root, k); has[k] = 1; }
                else { root = delete(root, k); has[k] = 0; }
                check(root);
                for (int q = 0; q < 200; q += 37) if (search(root, q) != has[q]) bad("搜尋結果不對");
            }
            int out[200], c = rangeQuery(root, 50, 120, out), want = 0;
            for (int q = 50; q <= 120; q++) want += has[q];
            if (c != want) bad("範圍查詢筆數不對");
            freeTree(root);
        }
    M = 4; leafLeftMore = 1; upRight = 0; updateIndex = 0; leftFirst = 1;
    printf("隨機測試：order 3～6 × 16 種規則組合，各 3000 次操作，全部通過\n");
}

int main(void) {
    BPNode *root = NULL;
    int keys[] = {10, 20, 30, 40, 50, 60, 70, 80, 25, 35};
    int out[64];

    M = 4;
    for (int i = 0; i < 10; i++) {
        root = insert(root, keys[i]);
        check(root);
    }
    printTree("插入後", root);
    int c = rangeQuery(root, 22, 55, out);
    printf("range [22, 55]：");
    for (int i = 0; i < c; i++) printf("%d ", out[i]);
    printf("（%d 筆）\n", c);
    printf("search 30 = %d，search 33 = %d\n", search(root, 30), search(root, 33));

    int del[] = {40, 10, 20, 80, 70};
    for (int i = 0; i < 5; i++) {
        char msg[32];
        root = delete(root, del[i]);
        check(root);
        snprintf(msg, sizeof msg, "刪除 %d 後", del[i]);
        printTree(msg, root);
    }
    freeTree(root);

    printf("block 4096、key 8、指標 8：內部 fan-out = %d，葉子容量 = %d\n",
           innerFanout(4096, 8, 8), leafCapacity(4096, 8, 8, 8));
    randomTest();
    return 0;
}
