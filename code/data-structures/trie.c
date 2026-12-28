/* Trie 字典樹：字串 trie（陣列子節點／鏈結子節點）、數位搜尋樹、
   compressed binary trie、Patricia 的完整程式（編譯驗證用）
   gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined trie.c && ./a.out */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ===================== 第一部分：字串 trie（陣列子節點） ===================== */
#define SIGMA 26                     /* 字母表大小 |Σ|：只收小寫英文 */

typedef struct TrieNode {
    struct TrieNode *child[SIGMA];   /* child[c - 'a']，NULL 代表沒有這個字元 */
    int isEnd;                       /* 1 = 有一個字在這個節點結束 */
} TrieNode;

TrieNode *newNode(void) {
    TrieNode *p = calloc(1, sizeof(TrieNode));   /* 26 個指標全部是 NULL */
    if (p == NULL) exit(1);
    return p;
}

void insert(TrieNode *root, const char *w) {
    TrieNode *p = root;
    for (int i = 0; w[i] != '\0'; i++) {
        int c = w[i] - 'a';
        if (p->child[c] == NULL)
            p->child[c] = newNode();     /* 沒有這條路：開一個新節點 */
        p = p->child[c];                 /* 有就沿用：共用前綴 */
    }
    p->isEnd = 1;                        /* 標記：有一個字在這裡結束 */
}

/* 沿著 s 一個字元一個字元往下走，回傳最後到達的節點；路斷了回傳 NULL */
TrieNode *walk(TrieNode *root, const char *s) {
    TrieNode *p = root;
    for (int i = 0; s[i] != '\0'; i++) {
        p = p->child[s[i] - 'a'];
        if (p == NULL) return NULL;      /* 沒有這個字元的子節點 */
    }
    return p;
}

int search(TrieNode *root, const char *w) {
    TrieNode *p = walk(root, w);
    return p != NULL && p->isEnd;        /* 路要走得完，而且要有結束標記 */
}

int startsWith(TrieNode *root, const char *pre) {
    return walk(root, pre) != NULL;      /* 只要路走得完就好，不看結束標記 */
}

/* 前序走訪：先看自己是不是字尾，再依 a → z 拜訪子節點，印出的字就是字典序 */
void collect(TrieNode *p, char buf[], int depth) {
    if (p->isEnd) {
        buf[depth] = '\0';
        printf(" %s", buf);
    }
    for (int c = 0; c < SIGMA; c++)
        if (p->child[c] != NULL) {
            buf[depth] = (char)('a' + c);
            collect(p->child[c], buf, depth + 1);
        }
}

/* 自動完成：列出所有以 pre 開頭的字 */
void listPrefix(TrieNode *root, const char *pre) {
    char buf[64];
    TrieNode *p = walk(root, pre);
    if (p == NULL) return;               /* 沒有任何字以 pre 開頭 */
    strcpy(buf, pre);
    collect(p, buf, (int)strlen(pre));
}

int hasChild(const TrieNode *p) {
    for (int c = 0; c < SIGMA; c++)
        if (p->child[c] != NULL) return 1;
    return 0;
}

/* 刪除 w；回傳 1 代表 p 已經沒有用、被釋放了，父節點要把指標清成 NULL */
int removeRec(TrieNode *p, const char *w, int depth) {
    if (w[depth] == '\0') {
        p->isEnd = 0;                    /* 走到字尾：先拿掉結束標記 */
    } else {
        int c = w[depth] - 'a';
        if (p->child[c] == NULL) return 0;          /* 路斷了：這個字不在 trie 裡 */
        if (removeRec(p->child[c], w, depth + 1))
            p->child[c] = NULL;                     /* 子節點被清掉了 */
    }
    if (depth > 0 && !p->isEnd && !hasChild(p)) {   /* 不是別的字的字尾、也沒有小孩 */
        free(p);
        return 1;                                   /* 往回清：告訴父節點 */
    }
    return 0;
}

int countNodes(const TrieNode *p) {
    int n = 1;
    for (int c = 0; c < SIGMA; c++)
        if (p->child[c] != NULL) n += countNodes(p->child[c]);
    return n;
}

/* 壓縮後的節點數：一條「不是字尾、只有一個小孩」的鏈會併成一個節點 */
int countCompressed(const TrieNode *p, int isRoot) {
    int kids = 0, n = 0;
    const TrieNode *only = NULL;
    for (int c = 0; c < SIGMA; c++)
        if (p->child[c] != NULL) { kids++; only = p->child[c]; }
    if (!isRoot && !p->isEnd && kids == 1)
        return countCompressed(only, 0);            /* 和唯一的小孩併在一起，自己不算 */
    for (int c = 0; c < SIGMA; c++)
        if (p->child[c] != NULL) n += countCompressed(p->child[c], 0);
    return n + 1;
}

void freeTrie(TrieNode *p) {
    for (int c = 0; c < SIGMA; c++)
        if (p->child[c] != NULL) freeTrie(p->child[c]);
    free(p);
}

/* ===================== 字串 trie（鏈結子節點：first-child / next-sibling） ===================== */
typedef struct LNode {
    char ch;                 /* 這個節點代表的字元 */
    int isEnd;
    struct LNode *child;     /* 第一個子節點 */
    struct LNode *next;      /* 下一個兄弟（依字元由小到大） */
} LNode;

LNode *newL(char ch) {
    LNode *p = calloc(1, sizeof(LNode));
    if (p == NULL) exit(1);
    p->ch = ch;
    return p;
}

void insertL(LNode *root, const char *w) {
    LNode *p = root;
    for (int i = 0; w[i] != '\0'; i++) {
        LNode **pp = &p->child;
        while (*pp != NULL && (*pp)->ch < w[i]) pp = &(*pp)->next;   /* 在兄弟串列裡找 */
        if (*pp == NULL || (*pp)->ch != w[i]) {
            LNode *q = newL(w[i]);
            q->next = *pp;               /* 依字元順序插進兄弟串列 */
            *pp = q;
        }
        p = *pp;
    }
    p->isEnd = 1;
}

int searchL(const LNode *root, const char *w) {
    const LNode *p = root;
    for (int i = 0; w[i] != '\0'; i++) {
        p = p->child;
        while (p != NULL && p->ch != w[i]) p = p->next;   /* 最多看 |Σ| 個兄弟 */
        if (p == NULL) return 0;
    }
    return p->isEnd;
}

void freeL(LNode *p) {
    while (p != NULL) {
        LNode *nx = p->next;
        freeL(p->child);
        free(p);
        p = nx;
    }
}

/* ===================== 第二部分：二進位 key ===================== */
#define KEYLEN 8                     /* key 最多 7 個 bit，加上 '\0' */

int bit(const char *k, int i) { return k[i - 1] - '0'; }   /* 第 i 個 bit，最左邊是第 1 個 */

/* ---------- Digital Search Tree：每個節點都放一個 key ---------- */
typedef struct DNode {
    char key[KEYLEN];
    struct DNode *left, *right;
} DNode;

DNode *newD(const char *k) {
    DNode *p = calloc(1, sizeof(DNode));
    if (p == NULL) exit(1);
    strcpy(p->key, k);
    return p;
}

DNode *dstInsert(DNode *root, const char *k) {
    DNode **pp = &root;
    int d = 1;
    while (*pp != NULL) {
        if (strcmp((*pp)->key, k) == 0) return root;     /* 已存在 */
        pp = bit(k, d) ? &(*pp)->right : &(*pp)->left;  /* 第 d 層看第 d 個 bit */
        d++;
    }
    *pp = newD(k);                                     /* 走到空位就放進去 */
    return root;
}

DNode *dstSearch(DNode *t, const char *k) {
    for (int d = 1; t != NULL; d++) {
        if (strcmp(t->key, k) == 0) return t;          /* 每個節點都比一次整個 key */
        t = bit(k, d) ? t->right : t->left;
    }
    return NULL;
}

/* 刪除 k：不是葉子時，拿它子樹裡任何一個葉子的 key 來補位 */
DNode *dstDelete(DNode *root, const char *k) {
    DNode **pp = &root;
    int d = 1;
    while (*pp != NULL && strcmp((*pp)->key, k) != 0) {
        pp = bit(k, d) ? &(*pp)->right : &(*pp)->left;
        d++;
    }
    if (*pp == NULL) return root;                  /* 找不到 */
    DNode *x = *pp, **lp = pp;
    while ((*lp)->left != NULL || (*lp)->right != NULL)     /* 往下找一個葉子 */
        lp = (*lp)->left != NULL ? &(*lp)->left : &(*lp)->right;
    DNode *leaf = *lp;
    if (leaf != x) strcpy(x->key, leaf->key);      /* 子樹裡的 key 前幾個 bit 都符合 x 的位置 */
    *lp = NULL;
    free(leaf);
    return root;
}

void freeD(DNode *p) {
    if (p == NULL) return;
    freeD(p->left);
    freeD(p->right);
    free(p);
}

/* ---------- Compressed Binary Trie：branch node 只放在真的會分岔的 bit ---------- */
typedef struct CNode {
    int bitNumber;              /* branch node：這裡看第幾個 bit；element node 為 0 */
    char key[KEYLEN];           /* element node 才有 key */
    struct CNode *left, *right;
} CNode;

CNode *newC(int b, const char *k) {
    CNode *p = calloc(1, sizeof(CNode));
    if (p == NULL) exit(1);
    p->bitNumber = b;
    if (k != NULL) strcpy(p->key, k);
    return p;
}

CNode *cSearch(CNode *t, const char *k) {
    while (t != NULL && t->bitNumber > 0)          /* branch node：看第 bitNumber 個 bit */
        t = bit(k, t->bitNumber) ? t->right : t->left;
    if (t != NULL && strcmp(t->key, k) == 0) return t;   /* 到 element node 才比一次 key */
    return NULL;
}

int sameBit(char keys[][KEYLEN], int n, int b) {
    for (int i = 1; i < n; i++)
        if (bit(keys[i], b) != bit(keys[0], b)) return 0;
    return 1;
}

/* keys 已經由小到大排好；from 之前的 bit 大家都一樣 */
CNode *buildCompressed(char keys[][KEYLEN], int n, int from) {
    if (n == 1) return newC(0, keys[0]);           /* 只剩一個 key：element node */
    int b = from;
    while (sameBit(keys, n, b)) b++;               /* 跳過大家都一樣的 bit：這就是「壓縮」 */
    int m = 0;
    while (bit(keys[m], b) == 0) m++;              /* 第 b 個 bit 是 0 的排在前面 */
    CNode *x = newC(b, NULL);
    x->left = buildCompressed(keys, m, b + 1);
    x->right = buildCompressed(keys + m, n - m, b + 1);
    return x;
}

/* 一般（未壓縮）binary trie 的 branch node 數：每一層 bit 都要一個，直到剩一個 key */
int binaryTrieBranches(char keys[][KEYLEN], int n, int b) {
    if (n <= 1) return 0;
    int m = 0;
    while (m < n && bit(keys[m], b) == 0) m++;
    return 1 + binaryTrieBranches(keys, m, b + 1) + binaryTrieBranches(keys + m, n - m, b + 1);
}

void bfsBits(CNode *root) {
    CNode *queue[64];
    int head = 0, tail = 0;
    queue[tail++] = root;
    while (head < tail) {
        CNode *x = queue[head++];
        if (x->bitNumber == 0) continue;           /* element node 不列 */
        printf(" %d", x->bitNumber);
        queue[tail++] = x->left;                   /* 左先右後 */
        queue[tail++] = x->right;
    }
}

void freeC(CNode *p) {
    if (p == NULL) return;
    freeC(p->left);
    freeC(p->right);
    free(p);
}

/* ---------- Patricia：每個節點同時是 branch node 和 element node ---------- */
typedef struct PNode {
    int bitNumber;              /* 這個節點要看第幾個 bit；header 為 0 */
    char key[KEYLEN];
    struct PNode *left, *right;
} PNode;

PNode *newP(const char *k, int b) {
    PNode *p = calloc(1, sizeof(PNode));
    if (p == NULL) exit(1);
    strcpy(p->key, k);
    p->bitNumber = b;
    return p;
}

/* t 是 header；回傳搜尋停下來的節點，呼叫的人還要再比一次 key */
PNode *patSearch(PNode *t, const char *k) {
    if (t == NULL) return NULL;
    PNode *p = t, *q = t->left;
    while (q->bitNumber > p->bitNumber) {          /* bit number 變大：還在往下走 */
        p = q;
        q = bit(k, q->bitNumber) ? q->right : q->left;
    }
    return q;                                      /* 沒變大：碰到回指，停下來 */
}

int firstDiff(const char *a, const char *b) {
    int i = 1;
    while (bit(a, i) == bit(b, i)) i++;
    return i;                                      /* 第一個不同的 bit */
}

void patInsert(PNode **t, const char *k) {
    if (*t == NULL) {                              /* 空樹：header 放第一個 key */
        *t = newP(k, 0);
        (*t)->left = *t;
        return;
    }
    PNode *last = patSearch(*t, k);
    if (strcmp(last->key, k) == 0) return;         /* 已存在 */
    int i = firstDiff(k, last->key);               /* 新節點要看的 bit */
    PNode *p = *t, *q = (*t)->left;
    while (q->bitNumber > p->bitNumber && q->bitNumber < i) {
        p = q;                                     /* 停在 bit number ≥ i 或回指的地方 */
        q = bit(k, q->bitNumber) ? q->right : q->left;
    }
    PNode *z = newP(k, i);
    if (bit(k, i)) { z->left = q; z->right = z; }  /* 第 i bit 是 1：自己在右邊 */
    else { z->left = z; z->right = q; }            /* 第 i bit 是 0：自己在左邊 */
    if (p == *t) p->left = z;                      /* header 只用 left */
    else if (bit(k, p->bitNumber)) p->right = z;
    else p->left = z;
}

/* 把 from 裡指向 old 的那個指標改成 now */
void repoint(PNode *from, PNode *old, PNode *now) {
    if (from->left == old) from->left = now;
    else from->right = now;
}

void patDelete(PNode **t, const char *k) {
    if (*t == NULL) return;
    PNode *x = NULL, *y = *t, *q = (*t)->left;     /* x 是 y 的父節點，y 是最後一個節點 */
    while (q->bitNumber > y->bitNumber) {
        x = y;
        y = q;
        q = bit(k, q->bitNumber) ? q->right : q->left;
    }
    if (strcmp(q->key, k) != 0) return;            /* 找不到 */
    if (x == NULL) {                               /* 只剩 header 一個節點 */
        free(*t);
        *t = NULL;
        return;
    }
    /* y 裡沒有被這次搜尋用到的那個指標 */
    PNode *other = (y->bitNumber > 0 && bit(k, y->bitNumber)) ? y->left : y->right;
    if (q == y) {                                  /* 情況一：k 所在的節點有指向自己的指標 */
        repoint(x, y, other);                      /* 直接拿掉，父節點接到另一個指標 */
        free(y);
        return;
    }
    /* 情況二：把 y 的 key 搬進 q，再拿掉 y */
    if (other != y) {                              /* 找出回指 y 的節點，改成回指 q */
        PNode *a = y, *b = other;
        while (b->bitNumber > a->bitNumber) {
            a = b;
            b = bit(y->key, b->bitNumber) ? b->right : b->left;
        }
        repoint(a, y, q);
    }
    strcpy(q->key, y->key);
    repoint(x, y, other == y ? q : other);
    free(y);
}

/* 印出每個節點的兩個指標（括號裡是 bit number） */
void patShow(PNode *p, PNode *h) {
    if (p == h) {
        printf("  %s(0) .left -> %s\n", h->key, h->left->key);
        if (h->left->bitNumber > 0) patShow(h->left, h);
        return;
    }
    printf("  %s(%d) .left -> %s  .right -> %s\n", p->key, p->bitNumber, p->left->key, p->right->key);
    if (p->left->bitNumber > p->bitNumber) patShow(p->left, h);
    if (p->right->bitNumber > p->bitNumber) patShow(p->right, h);
}

int patCount(PNode *p, PNode *h) {
    if (p == h) return 1 + (h->left->bitNumber > 0 ? patCount(h->left, h) : 0);
    int n = 1;
    if (p->left->bitNumber > p->bitNumber) n += patCount(p->left, h);
    if (p->right->bitNumber > p->bitNumber) n += patCount(p->right, h);
    return n;
}

void freeP(PNode *p, PNode *h) {
    if (p == h) {
        if (h->left->bitNumber > 0) freeP(h->left, h);
        free(h);
        return;
    }
    if (p->left->bitNumber > p->bitNumber) freeP(p->left, h);
    if (p->right->bitNumber > p->bitNumber) freeP(p->right, h);
    free(p);
}

/* ===================== 測試 ===================== */
static int cmpKey(const void *a, const void *b) { return strcmp(a, b); }

void stringTrieDemo(const char *title, const char *words[], int n) {
    TrieNode *root = newNode();
    LNode *lroot = newL(' ');
    char buf[64];
    int len = 0;
    for (int i = 0; i < n; i++) {
        insert(root, words[i]);
        insertL(lroot, words[i]);
        len += (int)strlen(words[i]);
    }
    printf("[%s] %d 個字、總長 %d：一般 trie %d 個節點（含 root），壓縮後 %d 個\n",
           title, n, len, countNodes(root), countCompressed(root, 1));
    printf("  前序走訪（字典序）：");
    collect(root, buf, 0);
    printf("\n");
    for (int i = 0; i < n; i++)
        if (!search(root, words[i]) || !searchL(lroot, words[i])) printf("  錯誤：找不到 %s\n", words[i]);
    freeTrie(root);
    freeL(lroot);
}

int main(void) {
    /* ---- 字串 trie ---- */
    const char *demo[] = {"cat", "car", "card", "care", "dog", "do"};
    stringTrieDemo("頁面示範", demo, 6);
    const char *q1[] = {"tea", "ten", "to", "inn", "in", "i"};
    stringTrieDemo("練習 1", q1, 6);
    const char *q2[] = {"abc", "abd", "abde", "b", "bcd", "bce"};
    stringTrieDemo("練習 2", q2, 6);
    const char *q3[] = {"romane", "romanus", "romulus", "rubens", "ruber", "rubicon", "rubicundus"};
    stringTrieDemo("練習 3（radix）", q3, 7);
    const char *q4[] = {"bear", "bell", "bid", "bull", "buy", "sell", "stock", "stop"};
    stringTrieDemo("練習 4", q4, 8);

    TrieNode *root = newNode();
    for (int i = 0; i < 6; i++) insert(root, demo[i]);
    printf("search(ca)=%d startsWith(ca)=%d search(card)=%d search(cards)=%d\n",
           search(root, "ca"), startsWith(root, "ca"), search(root, "card"), search(root, "cards"));
    printf("prefix car:");
    listPrefix(root, "car");
    printf("\nprefix d:");
    listPrefix(root, "d");
    printf("\n");
    removeRec(root, "card", 0);
    printf("刪 card 後：%d 個節點，search(car)=%d\n", countNodes(root), search(root, "car"));
    removeRec(root, "do", 0);
    printf("刪 do 後：%d 個節點，search(dog)=%d\n", countNodes(root), search(root, "dog"));
    removeRec(root, "dog", 0);
    printf("刪 dog 後：%d 個節點，startsWith(d)=%d\n", countNodes(root), startsWith(root, "d"));
    removeRec(root, "xyz", 0);
    removeRec(root, "ca", 0);
    printf("刪不存在的 xyz、ca 後：%d 個節點\n", countNodes(root));
    freeTrie(root);

    /* ---- 數位搜尋樹（ncku-115-software-i-1） ---- */
    char k7[7][KEYLEN] = {"000001", "000010", "000011", "001111", "100000", "101011", "111110"};
    DNode *d = NULL;
    for (int i = 0; i < 7; i++) d = dstInsert(d, k7[i]);
    printf("DST 搜尋 001111 的路徑：");
    {
        DNode *t = d;
        for (int dep = 1; t != NULL; dep++) {
            printf("%s ", t->key);
            if (strcmp(t->key, "001111") == 0) break;
            t = bit("001111", dep) ? t->right : t->left;
        }
    }
    printf("找到=%d\n", dstSearch(d, "001111") != NULL);
    freeD(d);

    /* ---- compressed binary trie（ncku-115-software-i-2） ---- */
    qsort(k7, 7, KEYLEN, cmpKey);
    CNode *c = buildCompressed(k7, 7, 1);
    printf("compressed binary trie 的 BFS bitNumber：");
    bfsBits(c);
    printf("；一般 binary trie 有 %d 個 branch node\n", binaryTrieBranches(k7, 7, 1));
    freeC(c);

    /* ---- Patricia（ncku-111-software-6）：原圖是 1000、0010 ---- */
    PNode *h = NULL;
    const char *p111[] = {"1000", "0010", "1001", "1100", "0000", "0001"};
    for (int i = 0; i < 6; i++) patInsert(&h, p111[i]);
    printf("Patricia（111 成大）：\n");
    patShow(h, h);
    freeP(h, h);
    char k111b[6][KEYLEN] = {"1000", "0010", "1001", "1100", "0000", "0001"};
    qsort(k111b, 6, KEYLEN, cmpKey);
    c = buildCompressed(k111b, 6, 1);
    printf("  對應 compressed binary trie 的 BFS bitNumber：");
    bfsBits(c);
    printf("\n");
    freeC(c);

    /* ---- Patricia（ncku-112-software-9）：先照原圖建出來，再插 0110、刪 1100 ---- */
    h = NULL;
    const char *p112[] = {"0001", "1101", "1001", "0011", "1000", "1100"};
    for (int i = 0; i < 6; i++) patInsert(&h, p112[i]);
    printf("Patricia（112 成大）原圖：\n");
    patShow(h, h);
    patInsert(&h, "0110");
    patDelete(&h, "1100");
    printf("插 0110、刪 1100 後：\n");
    patShow(h, h);
    freeP(h, h);

    /* ---- 練習題用的 Patricia ---- */
    h = NULL;
    const char *pq[] = {"0101", "1100", "0011", "1110", "0100"};
    for (int i = 0; i < 5; i++) patInsert(&h, pq[i]);
    printf("Patricia（練習）：\n");
    patShow(h, h);
    patDelete(&h, "0101");
    printf("刪 header 的 0101 後：\n");
    patShow(h, h);
    freeP(h, h);

    /* ---- 隨機測試 Patricia 的插入與刪除 ---- */
    srand(7);
    int bad = 0;
    for (int round = 0; round < 3000; round++) {
        int in[16] = {0};
        h = NULL;
        for (int op = 0; op < 40; op++) {
            int v = rand() % 16;
            char k[KEYLEN];
            for (int b = 0; b < 4; b++) k[b] = (char)('0' + ((v >> (3 - b)) & 1));
            k[4] = '\0';
            if (rand() % 3) { patInsert(&h, k); in[v] = 1; }
            else { patDelete(&h, k); in[v] = 0; }
            for (int u = 0; u < 16; u++) {
                char s[KEYLEN];
                for (int b = 0; b < 4; b++) s[b] = (char)('0' + ((u >> (3 - b)) & 1));
                s[4] = '\0';
                PNode *r = patSearch(h, s);
                int got = r != NULL && strcmp(r->key, s) == 0;
                if (got != in[u]) bad++;
            }
            int cnt = 0;
            for (int u = 0; u < 16; u++) cnt += in[u];
            if (h != NULL && patCount(h, h) != cnt) bad++;
        }
        if (h != NULL) freeP(h, h);
    }
    printf("Patricia 隨機測試錯誤數：%d\n", bad);

    /* ---- 隨機測試 DST 的插入與刪除、compressed trie 的搜尋 ---- */
    bad = 0;
    for (int round = 0; round < 3000; round++) {
        int in[32] = {0};
        DNode *t = NULL;
        for (int op = 0; op < 40; op++) {
            int v = rand() % 32;
            char k[KEYLEN];
            for (int b = 0; b < 5; b++) k[b] = (char)('0' + ((v >> (4 - b)) & 1));
            k[5] = '\0';
            if (rand() % 3) { t = dstInsert(t, k); in[v] = 1; }
            else { t = dstDelete(t, k); in[v] = 0; }
            char set[32][KEYLEN];
            int n = 0;
            for (int u = 0; u < 32; u++) {
                char s[KEYLEN];
                for (int b = 0; b < 5; b++) s[b] = (char)('0' + ((u >> (4 - b)) & 1));
                s[5] = '\0';
                if ((dstSearch(t, s) != NULL) != in[u]) bad++;
                if (in[u]) strcpy(set[n++], s);
            }
            if (n > 0) {
                CNode *ct = buildCompressed(set, n, 1);
                for (int u = 0; u < 32; u++) {
                    char s[KEYLEN];
                    for (int b = 0; b < 5; b++) s[b] = (char)('0' + ((u >> (4 - b)) & 1));
                    s[5] = '\0';
                    if ((cSearch(ct, s) != NULL) != in[u]) bad++;
                }
                freeC(ct);
            }
        }
        freeD(t);
    }
    printf("DST／compressed trie 隨機測試錯誤數：%d\n", bad);
    return 0;
}
