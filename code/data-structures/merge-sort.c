/* Merge Sort（合併排序）完整程式：top-down、bottom-up、natural merge sort、
   linked list 版、計算逆序數。編譯：gcc -std=c99 -Wall -Wextra merge-sort.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

long cmpCount = 0;                             /* 累計 key 比較次數 */

/* 把排好的 a[lo..mid] 和 a[mid+1..hi] 合併成一段 */
void merge(int a[], int tmp[], int lo, int mid, int hi) {
  int i = lo, j = mid + 1, k = lo;
  while (i <= mid && j <= hi) {                /* 兩邊都還有元素才要比較 */
    cmpCount++;
    if (a[i] <= a[j]) tmp[k++] = a[i++];       /* 相等先拿左邊：穩定 */
    else tmp[k++] = a[j++];
  }
  while (i <= mid) tmp[k++] = a[i++];          /* 左邊剩下的直接搬 */
  while (j <= hi) tmp[k++] = a[j++];           /* 右邊剩下的直接搬 */
  for (k = lo; k <= hi; k++) a[k] = tmp[k];    /* 搬回原陣列 */
}

/* top-down：對半切、遞迴排好兩半，再合併 */
void mergeSort(int a[], int tmp[], int lo, int hi) {
  if (lo >= hi) return;                        /* 0 或 1 個元素：已排好 */
  int mid = (lo + hi) / 2;                     /* 左半多一個（或一樣多） */
  mergeSort(a, tmp, lo, mid);
  mergeSort(a, tmp, mid + 1, hi);
  merge(a, tmp, lo, mid, hi);
}

int min(int x, int y) { return x < y ? x : y; }

/* bottom-up：run 長度 1、2、4…，每一輪把相鄰兩個 run 合併 */
void mergeSortBU(int a[], int tmp[], int n) {
  for (int len = 1; len < n; len *= 2)         /* 每一輪 run 長度加倍 */
    for (int lo = 0; lo + len < n; lo += 2 * len)   /* 右邊那個 run 存在才合併 */
      merge(a, tmp, lo, lo + len - 1, min(lo + 2 * len - 1, n - 1));
}

/* natural merge sort：先找出輸入中本來就遞增的 run，再兩兩合併 */
void naturalMergeSort(int a[], int tmp[], int n) {
  int *start = malloc((n + 1) * sizeof(int));  /* run 的起點，最後放 n 當結尾 */
  int runs = 0;
  for (int k = 0; k < n; k++)
    if (k == 0 || a[k - 1] > a[k]) start[runs++] = k;   /* 變小了：新 run 開始 */
  start[runs] = n;
  while (runs > 1) {                           /* 每一輪 run 數約減半 */
    int m = 0;
    for (int r = 0; r < runs; r += 2) {
      if (r + 1 < runs) merge(a, tmp, start[r], start[r + 1] - 1, start[r + 2] - 1);
      start[m++] = start[r];                   /* 合併後的 run 從 start[r] 開始 */
    }
    start[m] = n;
    runs = m;
  }
  free(start);
}

/* ---------- linked list 版：只改指標，不需要暫存陣列 ---------- */
typedef struct Node {
  int key;
  struct Node *next;
} Node;

Node *mergeLists(Node *x, Node *y) {
  Node head, *tail = &head;                    /* 假的頭節點，省去特判 */
  while (x && y) {
    cmpCount++;
    if (x->key <= y->key) { tail->next = x; x = x->next; }
    else { tail->next = y; y = y->next; }
    tail = tail->next;
  }
  tail->next = x ? x : y;                      /* 剩下的整串直接接上 */
  return head.next;
}

Node *listMergeSort(Node *h) {
  if (!h || !h->next) return h;
  Node *slow = h, *fast = h->next;             /* 快慢指標找中點 */
  while (fast && fast->next) { slow = slow->next; fast = fast->next->next; }
  Node *right = slow->next;
  slow->next = NULL;                           /* 從中間切斷 */
  return mergeLists(listMergeSort(h), listMergeSort(right));
}

/* ---------- 計算逆序數：merge 時順便數 ---------- */
long countInv(int a[], int tmp[], int lo, int hi) {
  if (lo >= hi) return 0;
  int mid = (lo + hi) / 2;
  long inv = countInv(a, tmp, lo, mid) + countInv(a, tmp, mid + 1, hi);
  int i = lo, j = mid + 1, k = lo;
  while (i <= mid && j <= hi) {
    if (a[i] <= a[j]) tmp[k++] = a[i++];
    else { inv += mid - i + 1; tmp[k++] = a[j++]; }   /* a[j] 比左邊剩下的都小 */
  }
  while (i <= mid) tmp[k++] = a[i++];
  while (j <= hi) tmp[k++] = a[j++];
  for (k = lo; k <= hi; k++) a[k] = tmp[k];
  return inv;
}

/* ====================== 測試 ====================== */
static void print(const char *tag, int a[], int n) {
  printf("%s", tag);
  for (int k = 0; k < n; k++) printf(" %d", a[k]);
  printf("\n");
}

static int sorted(int a[], int n) {
  for (int k = 1; k < n; k++) if (a[k - 1] > a[k]) return 0;
  return 1;
}

static long bruteInv(int a[], int n) {
  long c = 0;
  for (int x = 0; x < n; x++) for (int y = x + 1; y < n; y++) if (a[x] > a[y]) c++;
  return c;
}

int main(void) {
  int demo[] = {38, 27, 43, 3, 9, 82, 10, 15};
  int n = 8, a[16], tmp[16];

  memcpy(a, demo, sizeof demo); cmpCount = 0;
  mergeSort(a, tmp, 0, n - 1);
  print("top-down :", a, n); printf("  comparisons = %ld\n", cmpCount);

  memcpy(a, demo, sizeof demo); cmpCount = 0;
  mergeSortBU(a, tmp, n);
  print("bottom-up:", a, n); printf("  comparisons = %ld\n", cmpCount);

  int nat[] = {3, 8, 12, 5, 7, 1, 4, 9, 2, 6};
  memcpy(a, nat, sizeof nat); cmpCount = 0;
  naturalMergeSort(a, tmp, 10);
  print("natural  :", a, 10); printf("  comparisons = %ld\n", cmpCount);

  int inv[] = {5, 2, 8, 1, 9, 3, 7, 4};
  memcpy(a, inv, sizeof inv);
  long c = countInv(a, tmp, 0, 7);
  printf("inversions of 5 2 8 1 9 3 7 4 = %ld (brute %ld)\n", c, bruteInv(inv, 8));

  /* linked list */
  Node pool[8], *h = NULL;
  for (int k = 7; k >= 0; k--) { pool[k].key = demo[k]; pool[k].next = h; h = &pool[k]; }
  cmpCount = 0;
  h = listMergeSort(h);
  printf("list     :");
  for (Node *p = h; p; p = p->next) printf(" %d", p->key);
  printf("\n  comparisons = %ld\n", cmpCount);

  /* 隨機測試：四種做法都要排對，逆序數要和暴力法一致 */
  srand(7);
  for (int t = 0; t < 2000; t++) {
    int m = rand() % 16, b[16], ref[16];
    for (int k = 0; k < m; k++) b[k] = rand() % 10;
    memcpy(ref, b, sizeof b);
    long bi = bruteInv(ref, m);
    memcpy(a, ref, sizeof ref); if (m) mergeSort(a, tmp, 0, m - 1); if (!sorted(a, m)) return 1;
    memcpy(a, ref, sizeof ref); mergeSortBU(a, tmp, m); if (!sorted(a, m)) return 2;
    memcpy(a, ref, sizeof ref); if (m) naturalMergeSort(a, tmp, m); if (!sorted(a, m)) return 3;
    memcpy(a, ref, sizeof ref); if (m && countInv(a, tmp, 0, m - 1) != bi) return 4;
    Node P[16], *L = NULL;
    for (int k = m - 1; k >= 0; k--) { P[k].key = ref[k]; P[k].next = L; L = &P[k]; }
    L = listMergeSort(L);
    for (int k = 0; L; L = L->next, k++) { b[k] = L->key; }
    if (!sorted(b, m)) return 5;
  }
  printf("random tests passed\n");
  return 0;
}
