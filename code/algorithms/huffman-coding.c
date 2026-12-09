/* Huffman Coding（霍夫曼編碼）完整程式
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined huffman-coding.c
   內容：用 min-heap 建 Huffman tree、產生編碼表（左 0 右 1）、編碼與解碼、
         總位元數的兩種算法、已排序輸入的兩個 queue O(n) 版、k 元 Huffman（補虛擬字元） */
#include <stdio.h>
#include <string.h>

#define MAXN 64
#define MAXNODE (2 * MAXN)

typedef struct {
  char ch;          /* 葉節點的字元；內部節點為 0 */
  long freq;        /* 頻率（內部節點 = 兩個子樹頻率和） */
  int left, right;  /* 子節點在 pool 的索引，-1 表示沒有 */
} Node;

Node pool[MAXNODE];
int poolSize = 0;

int newNode(char ch, long freq, int left, int right) {
  pool[poolSize].ch = ch;
  pool[poolSize].freq = freq;
  pool[poolSize].left = left;
  pool[poolSize].right = right;
  return poolSize++;
}

/* ---------- min-heap：存 pool 的索引，依 freq 比較 ---------- */
int heap[MAXNODE + 1];   /* heap[1..heapSize]，1-based */
int heapSize = 0;

/* 頻率小的優先；同頻率時先建立的（索引小）優先，讓結果固定 */
int less(int a, int b) {
  if (pool[a].freq != pool[b].freq) return pool[a].freq < pool[b].freq;
  return a < b;
}

void heapPush(int x) {
  int i = ++heapSize;
  while (i > 1 && less(x, heap[i / 2])) {   /* 比父節點小就往上浮 */
    heap[i] = heap[i / 2];
    i /= 2;
  }
  heap[i] = x;
}

int heapPop(void) {
  int top = heap[1], last = heap[heapSize--];
  int i = 1;
  while (2 * i <= heapSize) {               /* 最後一個補到根，往下沉 */
    int c = 2 * i;
    if (c + 1 <= heapSize && less(heap[c + 1], heap[c])) c++;
    if (!less(heap[c], last)) break;
    heap[i] = heap[c];
    i = c;
  }
  heap[i] = last;
  return top;
}

/* 建 Huffman tree：n 個字元進 heap，做 n - 1 次「取兩個最小、合併、放回」 */
int huffman(const char ch[], const long freq[], int n) {
  poolSize = heapSize = 0;
  for (int i = 0; i < n; i++)
    heapPush(newNode(ch[i], freq[i], -1, -1));   /* 逐一插入 O(n log n)；也可以 build-heap O(n) */
  for (int k = 1; k < n; k++) {                  /* n - 1 次合併 */
    int x = heapPop();                           /* 最小的 → 左子（碼字補 0） */
    int y = heapPop();                           /* 第二小的 → 右子（碼字補 1） */
    heapPush(newNode(0, pool[x].freq + pool[y].freq, x, y));
  }
  return heapPop();                              /* 剩下的唯一一棵樹就是根 */
}

/* ---------- 編碼表：從根往下走，左 0 右 1 ---------- */
char code[256][MAXN + 1];

void assignCodes(int v, char buf[], int depth) {
  if (pool[v].left == -1) {                      /* 葉節點：路徑就是碼字 */
    buf[depth] = '\0';
    strcpy(code[(unsigned char)pool[v].ch], depth ? buf : "0");   /* 只有一種字元時給它 "0" */
    return;
  }
  buf[depth] = '0'; assignCodes(pool[v].left, buf, depth + 1);
  buf[depth] = '1'; assignCodes(pool[v].right, buf, depth + 1);
}

/* 總位元數，算法一：Σ freq × 碼長（加權外部路徑長） */
long totalBits(const char ch[], const long freq[], int n) {
  long sum = 0;
  for (int i = 0; i < n; i++)
    sum += freq[i] * (long)strlen(code[(unsigned char)ch[i]]);
  return sum;
}

/* 總位元數，算法二：所有內部節點的頻率和（每次合併的和加起來） */
long internalSum(void) {
  long sum = 0;
  for (int v = 0; v < poolSize; v++)
    if (pool[v].left != -1) sum += pool[v].freq;
  return sum;
}

/* 固定長度編碼：n 種字元需要 ⌈lg n⌉ bits */
int fixedLen(int n) {
  int b = 0;
  while ((1 << b) < n) b++;
  return b ? b : 1;
}

/* ---------- 解碼：從根出發，0 往左、1 往右，走到葉子輸出字元再回到根 ---------- */
int decode(int root, const char *bits, char out[]) {
  int v = root, len = 0;
  for (const char *p = bits; *p; p++) {
    v = (*p == '0') ? pool[v].left : pool[v].right;
    if (pool[v].left == -1) {                    /* 到葉子：一個字元解完 */
      out[len++] = pool[v].ch;
      v = root;
    }
  }
  out[len] = '\0';
  return v == root;                              /* 停在根才表示最後一個碼字完整 */
}

/* ---------- 輸入已依頻率排序：兩個 queue，O(n) ---------- */
/* q1 放原始字元（已排序），q2 放合併出來的節點（產生的順序本來就遞增） */
int pickMin(const int q1[], int *h1, int t1, const int q2[], int *h2, int t2) {
  if (*h2 >= t2 || (*h1 < t1 && pool[q1[*h1]].freq <= pool[q2[*h2]].freq))
    return q1[(*h1)++];
  return q2[(*h2)++];
}

int huffmanSorted(const char ch[], const long freq[], int n) {
  int q1[MAXN], q2[MAXN], h1 = 0, t1 = 0, h2 = 0, t2 = 0;
  poolSize = 0;
  for (int i = 0; i < n; i++) q1[t1++] = newNode(ch[i], freq[i], -1, -1);
  for (int k = 1; k < n; k++) {
    int x = pickMin(q1, &h1, t1, q2, &h2, t2);
    int y = pickMin(q1, &h1, t1, q2, &h2, t2);
    q2[t2++] = newNode(0, pool[x].freq + pool[y].freq, x, y);
  }
  return q2[t2 - 1];
}

/* ---------- k 元 Huffman：補 0 頻率的虛擬字元，直到 (n - 1) 是 (k - 1) 的倍數 ---------- */
int dummyCount(int n, int k) {
  return (k - 1 - (n - 1) % (k - 1)) % (k - 1);
}

/* 回傳總成本（Σ freq × 深度）；只算數值，不保留樹 */
long karyCost(const long freq[], int n, int k) {
  long a[MAXN + 8];
  int m = 0;
  long cost = 0;
  for (int i = 0; i < n; i++) a[m++] = freq[i];
  for (int d = dummyCount(n, k); d > 0; d--) a[m++] = 0;   /* 虛擬字元 */
  while (m > 1) {
    long s = 0;
    for (int t = 0; t < k; t++) {               /* 取 k 個最小（選擇法，示範用） */
      int mi = 0;
      for (int j = 1; j < m; j++) if (a[j] < a[mi]) mi = j;
      s += a[mi];
      a[mi] = a[--m];
    }
    cost += s;                                   /* 每個內部節點的權重都算一次 */
    a[m++] = s;
  }
  return cost;
}

/* ---------- 測試 ---------- */
void printTable(const char ch[], const long freq[], int n) {
  for (int i = 0; i < n; i++)
    printf("  %c  freq=%-3ld code=%s\n", ch[i], freq[i], code[(unsigned char)ch[i]]);
}

int check(const char *name, long got, long want) {
  printf("%-28s %ld (expect %ld) %s\n", name, got, want, got == want ? "OK" : "FAIL");
  return got == want;
}

int main(void) {
  int ok = 1;
  char buf[MAXN + 1], out[256];

  /* 例 1：頁面上的主要例子 */
  const char c1[] = { 'A', 'B', 'C', 'D', 'E', 'F' };
  const long f1[] = { 30, 8, 12, 25, 15, 10 };
  int r1 = huffman(c1, f1, 6);
  assignCodes(r1, buf, 0);
  printTable(c1, f1, 6);
  ok &= check("ex1 total bits", totalBits(c1, f1, 6), 245);
  ok &= check("ex1 internal sum", internalSum(), 245);
  ok &= check("ex1 fixed bits", 100L * fixedLen(6), 300);
  ok &= decode(r1, "11000101", out);
  printf("decode 11000101 -> %s\n", out);
  ok &= (strcmp(out, "ABE") == 0);

  /* 例 2：ncku-110-software-2，總位元數 284 */
  const char c2[] = { 'A', 'L', 'G', 'O', 'R', 'I', 'T', 'H', 'M' };
  const long f2[] = { 12, 3, 13, 23, 1, 5, 16, 21, 6 };
  int r2 = huffman(c2, f2, 9);
  assignCodes(r2, buf, 0);
  ok &= check("ncku-110 total bits", totalBits(c2, f2, 9), 284);
  ok &= check("ncku-110 internal sum", internalSum(), 284);

  /* 例 3：ncu-113-software-19，加權總長 275 */
  const char c3[] = { 'a', 'b', 'c', 'd', 'e' };
  const long f3[] = { 25, 20, 10, 20, 50 };
  int r3 = huffman(c3, f3, 5);
  assignCodes(r3, buf, 0);
  ok &= check("ncu-113 total", totalBits(c3, f3, 5), 275);

  /* 例 4：已排序輸入用兩個 queue，結果要和 heap 版成本相同 */
  const char c4[] = { 'B', 'F', 'C', 'E', 'D', 'A' };
  const long f4[] = { 8, 10, 12, 15, 25, 30 };
  huffmanSorted(c4, f4, 6);
  ok &= check("two-queue internal sum", internalSum(), 245);

  /* 例 5：三元 Huffman，6 個字元要補 1 個虛擬字元 */
  const long f5[] = { 5, 1, 1, 1, 1, 1 };
  ok &= check("ternary dummies (n=6)", dummyCount(6, 3), 1);
  ok &= check("ternary cost", karyCost(f5, 6, 3), 15);
  ok &= check("binary via kary", karyCost(f1, 6, 2), 245);

  /* 例 6：只有一種字元 */
  const char c6[] = { 'z' };
  const long f6[] = { 7 };
  int r6 = huffman(c6, f6, 1);
  assignCodes(r6, buf, 0);
  printf("single char code = %s\n", code['z']);

  printf(ok ? "ALL OK\n" : "SOMETHING FAILED\n");
  return ok ? 0 : 1;
}
