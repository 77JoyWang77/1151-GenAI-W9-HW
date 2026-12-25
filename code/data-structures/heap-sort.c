/* Heap Sort（堆積排序）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出 */
#include <stdio.h>
#include <stdlib.h>

void swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }

/* ---------- 往下沉：a[1..size] 中，把 a[i] 沉到正確位置 ---------- */
void siftDown(int a[], int i, int size) {
  while (2 * i <= size) {                      /* 還有子節點就繼續 */
    int c = 2 * i;                             /* 先假設左子比較大 */
    if (c + 1 <= size && a[c + 1] > a[c]) c++; /* 右子更大就改選右子 */
    if (a[i] >= a[c]) break;                   /* 比兩個子節點都大，停 */
    swap(&a[i], &a[c]);
    i = c;
  }
}

/* ---------- 第一階段：由下往上建 max heap，O(n) ---------- */
void buildHeap(int a[], int n) {
  for (int i = n / 2; i >= 1; i--)             /* 從最後一個內部節點往前 */
    siftDown(a, i, n);
}

/* ---------- Heap sort：a[1..n] 排成遞增 ---------- */
void heapSort(int a[], int n) {
  buildHeap(a, n);                             /* 第一階段：建 max heap */
  for (int i = n; i >= 2; i--) {               /* 第二階段：n - 1 回合 */
    swap(&a[1], &a[i]);                        /* 最大值換到 heap 的最後一格 */
    siftDown(a, 1, i - 1);                     /* heap 縮成 a[1..i-1]，根往下沉 */
  }
}

/* ---------- 另一種建法：逐一插入（往上浮），O(n log n) ---------- */
void buildHeapByInsert(int a[], int n) {
  for (int k = 2; k <= n; k++) {               /* a[1..k-1] 已是 heap，把 a[k] 插進去 */
    int i = k;
    while (i > 1 && a[i] > a[i / 2]) {         /* 比父節點大就往上換 */
      swap(&a[i], &a[i / 2]);
      i /= 2;
    }
  }
}

void heapSortByInsert(int a[], int n) {
  buildHeapByInsert(a, n);                     /* 改用逐一插入建 heap */
  for (int i = n; i >= 2; i--) {
    swap(&a[1], &a[i]);
    siftDown(a, 1, i - 1);
  }
}

/* ---------- 索引從 0 開始的寫法：a[0..n-1] ---------- */
void siftDown0(int a[], int i, int size) {     /* size 是 heap 的元素個數 */
  while (2 * i + 1 < size) {                   /* 左子 2i + 1 還在 heap 裡 */
    int c = 2 * i + 1;
    if (c + 1 < size && a[c + 1] > a[c]) c++;  /* 右子 2i + 2 */
    if (a[i] >= a[c]) break;
    swap(&a[i], &a[c]);
    i = c;
  }
}

void heapSort0(int a[], int n) {
  for (int i = n / 2 - 1; i >= 0; i--)         /* 最後一個內部節點是 n/2 - 1 */
    siftDown0(a, i, n);
  for (int i = n - 1; i >= 1; i--) {
    swap(&a[0], &a[i]);
    siftDown0(a, 0, i);                        /* heap 剩 a[0..i-1]，共 i 個 */
  }
}

/* ======================= 以下只用來測試 ======================= */
void print(const char *tag, int a[], int lo, int hi) {
  printf("%s", tag);
  for (int k = lo; k <= hi; k++) printf("%d ", a[k]);
  printf("\n");
}

int isSorted(int a[], int lo, int hi) {
  for (int k = lo; k < hi; k++) if (a[k] > a[k + 1]) return 0;
  return 1;
}

/* 印出每回合結束的陣列（和頁面上的追蹤表對照） */
void trace(const int *src, int n, int byInsert) {
  int a[32];
  for (int k = 1; k <= n; k++) a[k] = src[k - 1];
  if (byInsert) buildHeapByInsert(a, n); else buildHeap(a, n);
  print(byInsert ? "逐一插入建好：" : "由下往上建好：", a, 1, n);
  for (int i = n; i >= 2; i--) {
    swap(&a[1], &a[i]);
    siftDown(a, 1, i - 1);
    printf("第 %2d 回合：", n - i + 1);
    print("", a, 1, n);
  }
}

int main(void) {
  int ex1[] = {5, 13, 2, 25, 7, 17, 20, 8, 4};
  int ex2[] = {45, 83, 7, 61, 12, 99, 44, 77, 14, 29};
  int ex3[] = {14, 4, 19, 2, 18, 7, 17, 9, 16, 13};
  int ex4[] = {26, 5, 77, 1, 61, 11, 59, 15, 48, 19};
  trace(ex1, 9, 0);
  trace(ex2, 10, 0);
  trace(ex2, 10, 1);
  trace(ex3, 10, 0);
  trace(ex4, 10, 0);

  /* 隨機測試：1 起算、0 起算、逐一插入三種寫法都要排好 */
  srand(7);
  for (int t = 0; t < 2000; t++) {
    int n = 1 + rand() % 20, a[32], b[32], c[32];
    for (int k = 0; k < n; k++) {
      a[k + 1] = rand() % 30;
      b[k] = a[k + 1];
      c[k + 1] = a[k + 1];
    }
    heapSort(a, n);
    heapSort0(b, n);
    heapSortByInsert(c, n);
    if (!isSorted(a, 1, n) || !isSorted(b, 0, n - 1) || !isSorted(c, 1, n)) {
      printf("錯誤：n = %d\n", n);
      return 1;
    }
    for (int k = 0; k < n; k++)
      if (a[k + 1] != b[k] || a[k + 1] != c[k + 1]) { printf("結果不一致\n"); return 1; }
  }
  printf("隨機測試 2000 組通過\n");
  return 0;
}
