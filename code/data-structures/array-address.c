/* Array Address & Special Matrices 陣列位址與特殊矩陣：完整程式（編譯驗證用） */
#include <stdio.h>
#include <stdlib.h>

/* ---------- 一維陣列 ---------- */
/* A[l..u]，每個元素 w bytes，A[l] 在 alpha */
long addr1D(long alpha, int w, int l, int i) {
  return alpha + (long)(i - l) * w;    /* 前面有 i - l 個元素 */
}

/* ---------- 二維陣列 ---------- */
/* A[l1..u1][l2..u2]，以列為主（row-major）；不需要 u1 */
long rowMajor2D(long alpha, int w, int l1, int l2, int u2, int i, int j) {
  int n2 = u2 - l2 + 1;                /* 每一列有幾個元素 */
  long before = (long)(i - l1) * n2;   /* 前面有 i - l1 整列 */
  before += j - l2;                    /* 同一列前面還有 j - l2 個 */
  return alpha + before * w;
}

/* A[l1..u1][l2..u2]，以行為主（column-major）；不需要 u2 */
long colMajor2D(long alpha, int w, int l1, int u1, int l2, int i, int j) {
  int n1 = u1 - l1 + 1;                /* 每一行有幾個元素 */
  long before = (long)(j - l2) * n1;   /* 前面有 j - l2 整行 */
  before += i - l1;                    /* 同一行前面還有 i - l1 個 */
  return alpha + before * w;
}

/* ---------- 三維與 n 維 ---------- */
/* A[l1..u1][l2..u2][l3..u3]，row-major：最右邊的下標變得最快；不需要 u1 */
long rowMajor3D(long alpha, int w, int l1, int l2, int u2, int l3, int u3,
                int i, int j, int k) {
  int n2 = u2 - l2 + 1, n3 = u3 - l3 + 1;
  long before = (long)(i - l1) * n2 * n3;  /* 前面有 i - l1 整頁 */
  before += (long)(j - l2) * n3;           /* 這一頁前面有 j - l2 整列 */
  before += k - l3;                        /* 這一列前面還有 k - l3 個 */
  return alpha + before * w;
}

/* column-major：最左邊的下標變得最快；不需要 u3 */
long colMajor3D(long alpha, int w, int l1, int u1, int l2, int u2, int l3,
                int i, int j, int k) {
  int n1 = u1 - l1 + 1, n2 = u2 - l2 + 1;
  long before = (long)(k - l3) * n1 * n2;  /* 前面有 k - l3 整片 */
  before += (long)(j - l2) * n1;           /* 這一片前面有 j - l2 整行 */
  before += i - l1;                        /* 這一行前面還有 i - l1 個 */
  return alpha + before * w;
}

/* n 維 row-major：lo[d]..hi[d] 是第 d 維的範圍，idx[d] 是下標 */
long rowMajorND(long alpha, int w, int n, const int lo[], const int hi[], const int idx[]) {
  long off = 0;
  for (int d = 0; d < n; d++)
    off = off * (hi[d] - lo[d] + 1) + (idx[d] - lo[d]);   /* 先乘這一維的大小，再加偏移 */
  return alpha + off * w;
}

/* ---------- 特殊矩陣：A[1..n][1..n] 壓進一維陣列 b[0..] ---------- */
/* 回傳 (i, j) 在 b[] 裡的索引 = 它前面存了幾個元素 */

/* 下三角（i >= j），以列為主 */
int lowerRow(int i, int j) {
  int before = i * (i - 1) / 2;        /* 第 1 ~ i-1 列共 1 + 2 + ... + (i-1) 個 */
  return before + (j - 1);             /* 這一列前面還有 j - 1 個 */
}

/* 下三角（i >= j），以行為主 */
int lowerCol(int n, int i, int j) {
  int before = (j - 1) * n - (j - 1) * (j - 2) / 2;   /* 第 1 ~ j-1 行共 n + (n-1) + ... 個 */
  return before + (i - j);             /* 這一行從 (j, j) 開始，前面還有 i - j 個 */
}

/* 上三角（i <= j），以列為主 */
int upperRow(int n, int i, int j) {
  int before = (i - 1) * n - (i - 1) * (i - 2) / 2;   /* 第 1 ~ i-1 列共 n + (n-1) + ... 個 */
  return before + (j - i);             /* 這一列從 (i, i) 開始，前面還有 j - i 個 */
}

/* 上三角（i <= j），以行為主 */
int upperCol(int i, int j) {
  int before = j * (j - 1) / 2;        /* 第 1 ~ j-1 行共 1 + 2 + ... + (j-1) 個 */
  return before + (i - 1);             /* 這一行前面還有 i - 1 個 */
}

/* 三對角（|i - j| <= 1），以列為主，共 3n - 2 個 */
int triRow(int i, int j) {
  int before = (i == 1) ? 0 : 3 * i - 4;   /* 第 1 列 2 個，第 2 ~ i-1 列各 3 個 */
  int first = (i == 1) ? 1 : i - 1;        /* 這一列第一個存的是第 first 行 */
  return before + (j - first);             /* 化簡後就是 2i + j - 3 */
}

/* 三對角，以行為主（把 triRow 的 i、j 對調） */
int triCol(int i, int j) {
  return i + 2 * j - 3;
}

/* 讀取下三角矩陣：上三角的部分一律是 0，不必存 */
int lowerGet(const int b[], int i, int j) {
  if (i < j) return 0;
  return b[lowerRow(i, j)];
}

/* 對稱矩陣只存下三角：要讀上三角的 (i, j) 時，改讀 (j, i) */
int symGet(const int b[], int i, int j) {
  if (i < j) { int t = i; i = j; j = t; }
  return b[lowerRow(i, j)];
}

/* 讀取三對角矩陣：帶狀以外都是 0 */
int triGet(const int b[], int i, int j) {
  if (abs(i - j) > 1) return 0;
  return b[triRow(i, j)];
}

/* ---------- C 語言：二維陣列與指標 ---------- */
void pointerDemo(void) {
  int arr[5][5];
  for (int i = 0; i < 5; i++)
    for (int j = 0; j < 5; j++)
      arr[i][j] = 10 * i + j;            /* 值就是「列號、行號」，方便看出取到哪一格 */
  int a = *(*arr + 17);                  /* *arr 指向 arr[0][0]，往後 17 個 int */
  int b = (*(arr + 3))[2];               /* arr + 3 跳過 3 整列，再取第 2 個 */
  int c = *(*(arr + 3) + 2);             /* 和 b 一樣，只是把 [2] 寫成 *( + 2) */
  int d = (*arr + 3)[2];                 /* *arr + 3 指向 arr[0][3]，再往後 2 個是 arr[1][0] */
  printf("%d %d %d %d\n", a, b, c, d);   /* 32 32 32 10 */
}

/* ---------- 測試 ---------- */
static int fails = 0;
static void expect(long got, long want, const char *what) {
  if (got != want) { printf("FAIL %s: got %ld, want %ld\n", what, got, want); fails++; }
}

/* 用「真的排一遍」的方式驗證特殊矩陣的公式 */
static void bruteSpecial(int n) {
  int kLR = 0, kUR = 0, kT = 0;
  for (int i = 1; i <= n; i++)
    for (int j = 1; j <= n; j++) {
      if (i >= j) expect(lowerRow(i, j), kLR++, "lowerRow");
      if (i <= j) expect(upperRow(n, i, j), kUR++, "upperRow");
      if (abs(i - j) <= 1) { expect(triRow(i, j), kT, "triRow"); expect(2 * i + j - 3, kT, "tri 2i+j-3"); kT++; }
    }
  int kLC = 0, kUC = 0, kTC = 0;
  for (int j = 1; j <= n; j++)
    for (int i = 1; i <= n; i++) {
      if (i >= j) expect(lowerCol(n, i, j), kLC++, "lowerCol");
      if (i <= j) expect(upperCol(i, j), kUC++, "upperCol");
      if (abs(i - j) <= 1) expect(triCol(i, j), kTC++, "triCol");
    }
  expect(kLR, n * (n + 1) / 2, "lower count");
  expect(kT, n == 1 ? 1 : 3 * n - 2, "tri count");
}

/* 用「真的排一遍」驗證二維、三維公式 */
static void bruteDense(void) {
  int l1 = -3, u1 = 4, l2 = 2, u2 = 7, k = 0;
  for (int i = l1; i <= u1; i++)
    for (int j = l2; j <= u2; j++) expect(rowMajor2D(0, 1, l1, l2, u2, i, j), k++, "row2D");
  k = 0;
  for (int j = l2; j <= u2; j++)
    for (int i = l1; i <= u1; i++) expect(colMajor2D(0, 1, l1, u1, l2, i, j), k++, "col2D");
  int lo[3] = {1, 0, 2}, hi[3] = {3, 4, 6};
  k = 0;
  for (int i = 1; i <= 3; i++)
    for (int j = 0; j <= 4; j++)
      for (int m = 2; m <= 6; m++) {
        int idx[3] = {i, j, m};
        expect(rowMajor3D(0, 1, 1, 0, 4, 2, 6, i, j, m), k, "row3D");
        expect(rowMajorND(0, 1, 3, lo, hi, idx), k, "rowND");
        k++;
      }
  k = 0;
  for (int m = 2; m <= 6; m++)
    for (int j = 0; j <= 4; j++)
      for (int i = 1; i <= 3; i++) expect(colMajor3D(0, 1, 1, 3, 0, 4, 2, i, j, m), k++, "col3D");
}

int main(void) {
  for (int n = 1; n <= 9; n++) bruteSpecial(n);
  bruteDense();

  /* 頁面上的例子與練習題答案 */
  expect(addr1D(100, 4, 0, 5), 120, "1D int a[10], a[5]");
  expect(addr1D(1000, 4, 3, 10), 1028, "1D A[3..10], A[10]");
  expect(rowMajor2D(100, 4, 1, 1, 4, 3, 2), 136, "fig A[1..3][1..4] row (3,2)");
  expect(colMajor2D(100, 4, 1, 3, 1, 3, 2), 120, "fig A[1..3][1..4] col (3,2)");
  expect(rowMajor2D(1000, 2, -2, 3, 9, 1, 5), 1000 + (3 * 7 + 2) * 2, "A[-2..4][3..9] row (1,5)");
  expect(colMajor2D(1000, 2, -2, 4, 3, 1, 5), 1000 + (2 * 7 + 3) * 2, "A[-2..4][3..9] col (1,5)");
  /* Q01 */ expect(rowMajor2D(1000, 4, 1, 1, 8, 3, 5), 1080, "Q01 row");
  /* Q01 */ expect(colMajor2D(1000, 4, 1, 5, 1, 3, 5), 1088, "Q01 col");
  /* Q04 */ expect(colMajor2D(2000, 8, -3, 4, 2, 1, 5), 2224, "Q04");
  /* Q04 */ expect(colMajor2D(2000, 8, -3, 4, 2, 4, 7), 2376, "Q04 last");
  /* Q05 */ expect(rowMajor2D(1000, 4, 1, 1, 15, 2, 3), 1068, "Q05 a");
  /* Q05 */ expect(rowMajor2D(1000, 4, 1, 1, 15, 5, 7), 1264, "Q05 b");
  /* Q05 */ expect(rowMajor2D(1000, 4, 1, 1, 15, 8, 10), 1456, "Q05 c");
  /* Q07 */ expect(rowMajor3D(500, 4, 1, 0, 4, 2, 6, 2, 3, 4), 668, "Q07 row");
  /* Q07 */ expect(colMajor3D(500, 4, 1, 3, 0, 4, 2, 2, 3, 4), 660, "Q07 col");
  /* 頁面三維例子 A[1..2][1..3][1..4] */
  expect(rowMajor3D(0, 1, 1, 1, 3, 1, 4, 2, 3, 1), 20, "3D row (2,3,1)");
  expect(colMajor3D(0, 1, 1, 2, 1, 3, 1, 2, 3, 1), 5, "3D col (2,3,1)");
  /* Q08：8 x 10、w = 4，A[2][3] = 1092、A[4][1] = 1164 */
  expect(rowMajor2D(1000, 4, 0, 0, 9, 2, 3), 1092, "Q08 a");
  expect(rowMajor2D(1000, 4, 0, 0, 9, 4, 1), 1164, "Q08 b");
  expect(colMajor2D(0, 4, 0, 7, 0, 4, 1) - colMajor2D(0, 4, 0, 7, 0, 2, 3), -56, "Q08 col diff");
  expect(rowMajor2D(1000, 4, 0, 0, 9, 7, 9), 1316, "Q08 c");
  /* Q06 */ expect(lowerCol(6, 5, 3), 13, "Q06 col");
  /* Q06 */ expect(lowerRow(5, 3), 12, "Q06 row");
  /* Q09 */ expect(3000 + 4L * triRow(30, 31), 3352, "Q09 a");
  /* Q09 */ expect(3000 + 4L * triRow(50, 49), 3584, "Q09 b");
  /* Q10 */ expect(2L * upperRow(100, 40, 60), 6358, "Q10 b");
  /* 頁面例子：n = 4 */
  expect(lowerRow(4, 2), 7, "lowerRow(4,2)");
  expect(lowerCol(4, 4, 2), 6, "lowerCol(4,4,2)");
  expect(upperRow(4, 2, 4), 6, "upperRow(4,2,4)");
  expect(upperCol(2, 4), 7, "upperCol(2,4)");
  expect(triRow(3, 4), 7, "triRow(3,4)");

  int b[10] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};   /* 4 x 4 下三角／對稱矩陣 */
  expect(lowerGet(b, 2, 4), 0, "lowerGet upper part");
  expect(symGet(b, 2, 4), symGet(b, 4, 2), "symGet");
  expect(symGet(b, 4, 2), 8, "symGet(4,2)");
  int t[10] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};   /* 4 x 4 三對角，3n - 2 = 10 */
  expect(triGet(t, 1, 3), 0, "triGet out of band");
  expect(triGet(t, 4, 4), 10, "triGet(4,4)");

  pointerDemo();
  printf(fails ? "%d FAILED\n" : "all tests passed\n", fails);
  return fails != 0;
}
