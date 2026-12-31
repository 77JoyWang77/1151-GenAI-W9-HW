/* External Sorting and Selection Trees 外部排序與選擇樹
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined external-sorting.c
 */
#include <stdio.h>
#include <limits.h>

#define MAXK 8          /* 最多幾路合併 */
#define MAXLEN 16       /* 每條 run 最多幾筆 */
#define INF INT_MAX     /* run 用完時的開頭：比任何資料都大 */

/* ---------- pass 數與 I/O 次數 ---------- */
/* m 條 run 做 k 路合併要幾趟：最小的 p 使 k^p >= m */
int mergePasses(long m, long k) {
    int p = 0;
    long cover = 1;            /* 合併 p 趟最多能處理幾條 run */
    while (cover < m) { cover *= k; p++; }
    return p;
}

/* 檔案 b 個 block：產生 run 讀寫一次，之後每趟合併再讀寫一次 */
long totalBlockIO(long b, long m, long k) {
    return 2 * b * (1 + mergePasses(m, k));
}

/* ---------- 選擇樹共用的資料 ---------- */
int P;                    /* 葉子數：>= k 的最小 2 的冪，多出來的葉子當成空 run */
int key[MAXK];            /* 每條 run 目前的開頭（用完設為 INF） */
int run[MAXK][MAXLEN], len[MAXK], pos[MAXK];

/* a、b 是 run 編號；開頭比較小的贏，一樣大時編號小的贏 */
int better(int a, int b) {
    if (key[a] != key[b]) return key[a] < key[b] ? a : b;
    return a < b ? a : b;
}

/* run r 輸出一筆後，換上下一筆 */
void advance(int r) {
    pos[r]++;
    key[r] = pos[r] < len[r] ? run[r][pos[r]] : INF;
}

/* ---------- Winner Tree 勝者樹 ---------- */
int win[2 * MAXK];        /* win[i]：節點 i 的勝者是哪一條 run；葉子 P + r 就是 run r */

void buildWinner(void) {
    for (int r = 0; r < P; r++) win[P + r] = r;
    for (int i = P - 1; i >= 1; i--)               /* 由下往上，共 P - 1 次比較 */
        win[i] = better(win[2 * i], win[2 * i + 1]);
}

void replayWinner(int r) {                         /* run r 的開頭換了：沿路和兄弟重比 */
    for (int i = (P + r) / 2; i >= 1; i /= 2)
        win[i] = better(win[2 * i], win[2 * i + 1]);
}

/* ---------- Loser Tree 敗者樹 ---------- */
int los[MAXK];            /* los[i]：節點 i 的敗者；los[0]：總冠軍 */

void buildLoser(void) {
    int w[2 * MAXK];                               /* 建立時暫存每個節點的勝者 */
    for (int r = 0; r < P; r++) w[P + r] = r;
    for (int i = P - 1; i >= 1; i--) {
        int a = w[2 * i], b = w[2 * i + 1];
        w[i] = better(a, b);
        los[i] = (w[i] == a) ? b : a;              /* 輸的留在節點裡 */
    }
    los[0] = w[1];
}

void replayLoser(int r) {                          /* r 是剛輸出的冠軍，開頭已換新 */
    int cur = r;
    for (int i = (P + r) / 2; i >= 1; i /= 2) {
        if (better(los[i], cur) == los[i]) {       /* 節點裡的敗者反而比較小 */
            int t = los[i];
            los[i] = cur;                          /* 新來的輸了，留下來 */
            cur = t;                               /* 原本的敗者繼續往上比 */
        }
    }
    los[0] = cur;
}

/* ---------- k 路合併 ---------- */
int kwayMerge(int k, int out[], int useLoser) {
    P = 1;
    while (P < k) P *= 2;
    for (int r = 0; r < P; r++) {
        pos[r] = 0;
        key[r] = (r < k && len[r] > 0) ? run[r][0] : INF;
    }
    if (useLoser) buildLoser(); else buildWinner();
    int n = 0;
    for (;;) {
        int r = useLoser ? los[0] : win[1];        /* 冠軍所在的 run */
        if (key[r] == INF) break;                  /* 冠軍是 INF：全部用完 */
        out[n++] = key[r];
        advance(r);
        if (useLoser) replayLoser(r); else replayWinner(r);
    }
    return n;
}

/* ---------- Replacement Selection 替換選擇 ---------- */
#define MAXM 8
#define EMPTY 1000000     /* 空格的 run 編號：比任何 run 都大，永遠不會被選到 */

/* 記憶體 M 格；out[] 依序是輸出的資料，runOf[i] 是第 i 筆屬於第幾條 run；回傳 run 數 */
int replacementSelection(const int in[], int n, int M, int out[], int runOf[]) {
    int mem[MAXM], tag[MAXM], next = 0, left = 0, cnt = 0, cur = 0;
    for (int i = 0; i < M; i++) {                  /* 先把記憶體裝滿 */
        if (next < n) { mem[i] = in[next++]; tag[i] = 0; left++; }
        else tag[i] = EMPTY;
    }
    while (left > 0) {
        int best = -1;
        for (int i = 0; i < M; i++)                /* 先比 run 編號，再比 key */
            if (tag[i] != EMPTY && (best < 0 || tag[i] < tag[best] ||
                (tag[i] == tag[best] && mem[i] < mem[best])))
                best = i;
        cur = tag[best];                           /* 記憶體裡只剩下一條的：換新 run */
        out[cnt] = mem[best];
        runOf[cnt] = cur;
        cnt++;
        int last = mem[best];
        if (next < n) {                            /* 讀進一筆，補到空出來的格子 */
            mem[best] = in[next++];
            tag[best] = (mem[best] < last) ? cur + 1 : cur;  /* 比剛輸出的小，只能等下一條 */
        } else {
            tag[best] = EMPTY;                     /* 輸入讀完，這格空下來 */
            left--;
        }
    }
    return cnt ? cur + 1 : 0;
}

/* ---------- 最佳合併樹：每次合併 k 條最短的 ---------- */
long optimalMergeCost(const long lens[], int m, int k) {
    long a[64];
    int n = 0;
    for (int i = 0; i < m; i++) a[n++] = lens[i];
    while ((n - 1) % (k - 1) != 0) a[n++] = 0;     /* 補長度 0 的虛擬 run */
    long cost = 0;
    while (n > 1) {
        long sum = 0;
        for (int t = 0; t < k; t++) {              /* 取出最短的一條，共 k 次 */
            int mi = 0;
            for (int i = 1; i < n; i++) if (a[i] < a[mi]) mi = i;
            sum += a[mi];
            a[mi] = a[--n];
        }
        cost += sum;                               /* 這次合併要搬 sum 筆 */
        a[n++] = sum;
    }
    return cost;
}

/* ================= 測試 ================= */
static int checkSorted(const int a[], int n) {
    for (int i = 1; i < n; i++) if (a[i - 1] > a[i]) return 0;
    return 1;
}

static void loadRuns(int k, const int data[][MAXLEN], const int lens[]) {
    for (int r = 0; r < k; r++) {
        len[r] = lens[r];
        for (int j = 0; j < lens[r]; j++) run[r][j] = data[r][j];
    }
}

static void printArr(const char *name, const int a[], int n) {
    printf("%s:", name);
    for (int i = 0; i < n; i++) printf(" %d", a[i]);
    printf("\n");
}

int main(void) {
    /* pass 數 */
    printf("passes(8,2)=%d passes(8,4)=%d passes(200,5)=%d passes(50,7)=%d passes(25,7)=%d\n",
           mergePasses(8, 2), mergePasses(8, 4), mergePasses(200, 5), mergePasses(50, 7), mergePasses(25, 7));
    printf("IO(8000 blocks, 50 runs, 7-way)=%ld  IO(8000, 25, 7)=%ld\n",
           totalBlockIO(8000, 50, 7), totalBlockIO(8000, 25, 7));
    for (int k = 2; k <= 64; k *= 2)
        printf("m=64 k=%d passes=%d\n", k, mergePasses(64, k));

    /* 8 路合併的範例（頁面圖 3、圖 4） */
    const int ex[8][MAXLEN] = {{12, 31, 47}, {25, 28, 60}, {7, 19, 52}, {40, 44, 71},
                               {18, 23, 35}, {33, 66, 80}, {9, 14, 58}, {27, 39, 41}};
    const int exl[8] = {3, 3, 3, 3, 3, 3, 3, 3};
    int o1[128], o2[128];
    loadRuns(8, ex, exl);
    P = 8;
    for (int r = 0; r < 8; r++) { pos[r] = 0; key[r] = run[r][0]; }
    buildWinner();
    printf("winner tree:");
    for (int i = 1; i < 8; i++) printf(" w[%d]=R%d(%d)", i, win[i], key[win[i]]);
    printf("\n");
    buildLoser();
    printf("loser tree:");
    for (int i = 0; i < 8; i++) printf(" l[%d]=R%d(%d)", i, los[i], key[los[i]]);
    printf("\n");
    int n1 = kwayMerge(8, o1, 0), n2 = kwayMerge(8, o2, 1);
    printArr("winner merge", o1, n1);
    printArr("loser  merge", o2, n2);
    int same = n1 == n2;
    for (int i = 0; same && i < n1; i++) same = o1[i] == o2[i];
    printf("sorted=%d same=%d n=%d\n", checkSorted(o1, n1), same, n1);

    /* 題目 ds-external-sorting-03：4 條 run 的敗者樹 */
    const int q3[4][MAXLEN] = {{15, 30, 42}, {8, 22, 50}, {19, 26, 33}, {11, 37, 45}};
    const int q3l[4] = {3, 3, 3, 3};
    loadRuns(4, q3, q3l);
    P = 4;
    for (int r = 0; r < 4; r++) { pos[r] = 0; key[r] = run[r][0]; }
    buildLoser();
    printf("q3 loser:");
    for (int i = 0; i < 4; i++) printf(" l[%d]=R%d(%d)", i, los[i], key[los[i]]);
    printf("\n");
    for (int t = 0; t < 2; t++) {
        int r = los[0];
        printf("  output %d from R%d;", key[r], r);
        advance(r);
        replayLoser(r);
        for (int i = 0; i < 4; i++) printf(" l[%d]=R%d(%d)", i, los[i], key[los[i]]);
        printf("\n");
    }

    /* k 不是 2 的冪、run 長度不一、有空 run */
    const int ex2[5][MAXLEN] = {{5, 9}, {1, 2, 3, 4}, {0}, {6}, {2, 2, 8}};
    const int ex2l[5] = {2, 4, 0, 1, 3};
    loadRuns(5, ex2, ex2l);
    n1 = kwayMerge(5, o1, 0);
    n2 = kwayMerge(5, o2, 1);
    printArr("k=5 winner", o1, n1);
    printArr("k=5 loser ", o2, n2);

    /* 替換選擇 */
    int in1[] = {35, 12, 48, 20, 9, 61, 27, 5, 40, 18, 70, 22};
    int out[64], ro[64];
    int nr = replacementSelection(in1, 12, 3, out, ro);
    printf("RS M=3 runs=%d:", nr);
    for (int i = 0; i < 12; i++) printf(" %d[%d]", out[i], ro[i] + 1);
    printf("\n");
    int in2[] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};
    nr = replacementSelection(in2, 10, 3, out, ro);
    printf("RS sorted runs=%d\n", nr);
    int in3[] = {10, 9, 8, 7, 6, 5, 4, 3, 2, 1};
    nr = replacementSelection(in3, 10, 3, out, ro);
    printf("RS reversed runs=%d:", nr);
    for (int i = 0; i < 10; i++) printf(" %d[%d]", out[i], ro[i] + 1);
    printf("\n");
    int q5[] = {42, 17, 63, 25, 8, 51, 30, 12, 70, 44, 3, 58};
    nr = replacementSelection(q5, 12, 3, out, ro);
    printf("q5 M=3 runs=%d:", nr);
    for (int i = 0; i < 12; i++) printf(" %d[%d]", out[i], ro[i] + 1);
    printf("\n");

    /* 最佳合併樹 */
    const long L1[] = {2, 3, 5, 7, 9, 13};
    printf("optimal 2-way {2,3,5,7,9,13} = %ld\n", optimalMergeCost(L1, 6, 2));
    const long L2[] = {2, 3, 5, 7, 9, 11, 13, 15};
    printf("optimal 3-way {2,3,5,7,9,11,13,15} = %ld\n", optimalMergeCost(L2, 8, 3));
    printf("optimal 2-way same = %ld\n", optimalMergeCost(L2, 8, 2));
    return 0;
}
