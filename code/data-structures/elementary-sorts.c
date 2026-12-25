/* Insertion / Selection / Bubble / Shell Sort（基本排序與謝爾排序）完整程式：
   只用來編譯驗證，頁面上的片段都從這裡取出 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

void swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }

/* ---------- Insertion Sort：把 a[i] 插進前面已排好的 a[0..i-1] ---------- */
void insertionSort(int a[], int n) {
  for (int i = 1; i < n; i++) {                /* 第 i 回合：處理 a[i] */
    int key = a[i];                            /* 先拿起來，空出一格 */
    int j = i - 1;
    while (j >= 0 && a[j] > key) {             /* 比 key 大的往右搬一格 */
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;                            /* 放進空出來的位置 */
  }
}

/* ---------- Selection Sort：每回合選出最小的，放到最前面 ---------- */
void selectionSort(int a[], int n) {
  for (int i = 0; i < n - 1; i++) {            /* 第 i+1 回合：決定 a[i] */
    int min = i;
    for (int j = i + 1; j < n; j++)            /* 在 a[i..n-1] 找最小值的位置 */
      if (a[j] < a[min]) min = j;
    if (min != i) swap(&a[i], &a[min]);        /* 一回合最多交換一次 */
  }
}

/* ---------- Bubble Sort：相鄰比較，大的往後冒；flag 版沒交換就提早結束 ---------- */
void bubbleSort(int a[], int n) {
  for (int i = n - 1; i > 0; i--) {            /* 這回合把最大的冒到 a[i] */
    int swapped = 0;
    for (int j = 0; j < i; j++)
      if (a[j] > a[j + 1]) {                   /* 相鄰兩個順序反了：交換 */
        swap(&a[j], &a[j + 1]);
        swapped = 1;
      }
    if (!swapped) break;                       /* 整回合沒交換：已經排好 */
  }
}

void bubbleSortPlain(int a[], int n) {         /* 沒有 flag：固定跑 n-1 回合 */
  for (int i = n - 1; i > 0; i--)
    for (int j = 0; j < i; j++)
      if (a[j] > a[j + 1]) swap(&a[j], &a[j + 1]);
}

/* ---------- Shell Sort：先對「間隔 gap」的子序列做 insertion sort，gap 逐漸縮到 1 ---------- */
void shellSort(int a[], int n) {
  for (int gap = n / 2; gap > 0; gap /= 2)     /* gap：n/2, n/4, …, 1 */
    for (int i = gap; i < n; i++) {            /* a[i] 插進自己那一組 */
      int key = a[i];
      int j = i - gap;
      while (j >= 0 && a[j] > key) {           /* 同組、比 key 大的往後搬 gap 格 */
        a[j + gap] = a[j];
        j -= gap;
      }
      a[j + gap] = key;
    }
}

void shellSortKnuth(int a[], int n) {
  int h = 1;
  while (h < n / 3) h = 3 * h + 1;             /* 1, 4, 13, 40, …：長到 n/3 左右為止 */
  for (; h > 0; h /= 3)                        /* 例如 13 → 4 → 1（整數除法） */
    for (int i = h; i < n; i++) {
      int key = a[i];
      int j = i - h;
      while (j >= 0 && a[j] > key) {
        a[j + h] = a[j];
        j -= h;
      }
      a[j + h] = key;
    }
}

/* ===================== 以下是測試用：計數版與驗算 ===================== */
static long cmpc, movc;                        /* 比較次數、交換或搬移次數 */

static void insCount(int a[], int n) {
  for (int i = 1; i < n; i++) {
    int key = a[i], j = i - 1;
    while (j >= 0 && (cmpc++, a[j] > key)) { a[j + 1] = a[j]; movc++; j--; }
    a[j + 1] = key;
  }
}
static void selCount(int a[], int n) {
  for (int i = 0; i < n - 1; i++) {
    int min = i;
    for (int j = i + 1; j < n; j++) { cmpc++; if (a[j] < a[min]) min = j; }
    if (min != i) { swap(&a[i], &a[min]); movc++; }
  }
}
static int bubCount(int a[], int n, int flag) {   /* 回傳回合數 */
  int passes = 0;
  for (int i = n - 1; i > 0; i--) {
    int swapped = 0; passes++;
    for (int j = 0; j < i; j++) { cmpc++; if (a[j] > a[j + 1]) { swap(&a[j], &a[j + 1]); movc++; swapped = 1; } }
    if (flag && !swapped) break;
  }
  return passes;
}
static void shellCount(int a[], int n, const int gaps[], int k, int show) {
  for (int g = 0; g < k; g++) {
    int gap = gaps[g];
    for (int i = gap; i < n; i++) {
      int key = a[i], j = i - gap;
      while (j >= 0 && (cmpc++, a[j] > key)) { a[j + gap] = a[j]; movc++; j -= gap; }
      a[j + gap] = key;
    }
    if (show) { printf("  after gap %d:", gap); for (int t = 0; t < n; t++) printf(" %d", a[t]); printf("\n"); }
  }
}
static long inversions(const int a[], int n) {
  long c = 0;
  for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) if (a[i] > a[j]) c++;
  return c;
}
static int sorted(const int a[], int n) { for (int i = 1; i < n; i++) if (a[i - 1] > a[i]) return 0; return 1; }
static void print(const char *s, const int a[], int n) { printf("%s", s); for (int i = 0; i < n; i++) printf(" %d", a[i]); printf("\n"); }

static void report(const char *name, const int src[], int n) {
  int b[32];
  printf("== %s  (n=%d, inversions=%ld)\n", name, n, inversions(src, n));
  memcpy(b, src, n * sizeof(int)); cmpc = movc = 0; insCount(b, n);
  printf("  insertion: cmp=%ld moves=%ld\n", cmpc, movc);
  memcpy(b, src, n * sizeof(int)); cmpc = movc = 0; selCount(b, n);
  printf("  selection: cmp=%ld swaps=%ld\n", cmpc, movc);
  memcpy(b, src, n * sizeof(int)); cmpc = movc = 0; int p = bubCount(b, n, 1);
  printf("  bubble(flag): passes=%d cmp=%ld swaps=%ld\n", p, cmpc, movc);
  memcpy(b, src, n * sizeof(int)); cmpc = movc = 0; p = bubCount(b, n, 0);
  printf("  bubble(plain): passes=%d cmp=%ld swaps=%ld\n", p, cmpc, movc);
  int gaps[8], k = 0;
  for (int g = n / 2; g > 0; g /= 2) gaps[k++] = g;
  memcpy(b, src, n * sizeof(int)); cmpc = movc = 0; shellCount(b, n, gaps, k, 0);
  printf("  shell(n/2): cmp=%ld moves=%ld\n", cmpc, movc);
}

int main(void) {
  int e1[] = {45, 20, 70, 15, 60, 35, 90, 50};
  int b[32];
  report("e1", e1, 8);

  /* 每回合追蹤（頁面上的例子） */
  memcpy(b, e1, sizeof e1);
  for (int i = 1; i < 8; i++) {
    int key = b[i], j = i - 1;
    while (j >= 0 && b[j] > key) { b[j + 1] = b[j]; j--; }
    b[j + 1] = key;
    printf("ins pass %d:", i); for (int t = 0; t < 8; t++) printf(" %d", b[t]); printf("\n");
  }
  memcpy(b, e1, sizeof e1);
  for (int i = 0; i < 7; i++) {
    int min = i;
    for (int j = i + 1; j < 8; j++) if (b[j] < b[min]) min = j;
    if (min != i) swap(&b[i], &b[min]);
    printf("sel pass %d:", i + 1); for (int t = 0; t < 8; t++) printf(" %d", b[t]); printf("\n");
  }
  memcpy(b, e1, sizeof e1);
  for (int i = 7; i > 0; i--) {
    int sw = 0;
    for (int j = 0; j < i; j++) if (b[j] > b[j + 1]) { swap(&b[j], &b[j + 1]); sw = 1; }
    printf("bub pass %d:", 8 - i); for (int t = 0; t < 8; t++) printf(" %d", b[t]); printf("\n");
    if (!sw) break;
  }
  {
    int s[] = {45, 20, 70, 15, 60, 35, 90, 50, 10, 30};
    int g[] = {5, 2, 1};
    memcpy(b, s, sizeof s); cmpc = movc = 0;
    printf("shell n/2 on s:\n"); shellCount(b, 10, g, 3, 1);
    printf("  cmp=%ld moves=%ld\n", cmpc, movc);
    int gk[] = {4, 1};
    memcpy(b, s, sizeof s); cmpc = movc = 0;
    printf("shell knuth on s:\n"); shellCount(b, 10, gk, 2, 1);
    printf("  cmp=%ld moves=%ld\n", cmpc, movc);
  }
  int rabbit[] = {2, 3, 4, 5, 6, 7, 8, 1}, turtle[] = {8, 1, 2, 3, 4, 5, 6, 7};
  report("small-at-end (2..8,1)", rabbit, 8);
  report("big-at-front (8,1..7)", turtle, 8);
  int sortedIn[] = {1, 2, 3, 4, 5, 6, 7, 8}, rev[] = {8, 7, 6, 5, 4, 3, 2, 1};
  report("sorted", sortedIn, 8);
  report("reversed", rev, 8);

  /* 隨機測試：每一種寫法都要排對 */
  srand(11);
  for (int t = 0; t < 3000; t++) {
    int n = 1 + rand() % 20, a[24], c[24];
    for (int i = 0; i < n; i++) a[i] = rand() % (t % 3 == 0 ? 4 : 60);
    void (*fs[])(int[], int) = {insertionSort, selectionSort, bubbleSort, bubbleSortPlain, shellSort, shellSortKnuth};
    for (int v = 0; v < 6; v++) {
      memcpy(c, a, n * sizeof(int));
      fs[v](c, n);
      if (!sorted(c, n)) { printf("FAIL %d\n", v); return 1; }
    }
    /* insertion 的搬移次數、bubble 的交換次數都等於逆序數 */
    long inv = inversions(a, n);
    memcpy(c, a, n * sizeof(int)); cmpc = movc = 0; insCount(c, n);
    if (movc != inv) { printf("FAIL ins inv\n"); return 1; }
    memcpy(c, a, n * sizeof(int)); cmpc = movc = 0; bubCount(c, n, 1);
    if (movc != inv) { printf("FAIL bub inv\n"); return 1; }
  }
  int big[1000];
  for (int i = 0; i < 1000; i++) big[i] = rand() % 5000;
  shellSortKnuth(big, 1000);
  print("knuth first 5:", big, 5);
  printf("knuth big sorted: %d\n", sorted(big, 1000));
  printf("all tests passed\n");
  return 0;
}
