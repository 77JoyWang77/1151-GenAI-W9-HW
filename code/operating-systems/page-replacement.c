/* Page Replacement 分頁替換演算法
 * FIFO、OPT、LRU（計數器、stack）、Second-chance（clock）、
 * Enhanced second-chance、LFU／MFU，回傳 page fault 次數。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined page-replacement.c
 */
#include <stdio.h>

#define MAXF 8      /* 最多幾個 frame */
#define EMPTY -1    /* 空的 frame */

/* 在前 n 個 frame 裡找 page：找到回傳 frame 編號，沒找到回傳 -1 */
int findPage(const int frame[], int n, int page) {
  for (int i = 0; i < n; i++)
    if (frame[i] == page) return i;
  return -1;
}

/* FIFO：換掉最早載入的頁；next 繞圈指向「最早載入」的 frame */
int fifo(const int ref[], int len, int n) {
  int frame[MAXF], next = 0, faults = 0;
  for (int i = 0; i < n; i++) frame[i] = EMPTY;
  for (int t = 0; t < len; t++) {
    if (findPage(frame, n, ref[t]) >= 0) continue;   /* hit：什麼都不用改 */
    faults++;
    frame[next] = ref[t];                  /* 空的 frame 也照順序填 */
    next = (next + 1) % n;                 /* 下一個最早載入的 */
  }
  return faults;
}

/* 從 t+1 往後找 page 下一次被用到的位置；不會再用到回傳 len */
int nextUse(const int ref[], int len, int t, int page) {
  for (int k = t + 1; k < len; k++)
    if (ref[k] == page) return k;
  return len;
}

/* OPT：換掉「最晚才會再用到」的頁；平手（都不再用）時換最早載入的 */
int optimal(const int ref[], int len, int n) {
  int frame[MAXF], loaded[MAXF], used = 0, faults = 0;
  for (int t = 0; t < len; t++) {
    if (findPage(frame, used, ref[t]) >= 0) continue;
    faults++;
    int v = used;
    if (used < n) used++;                  /* 還有空的 frame */
    else {
      int far = -1;
      for (int i = 0; i < n; i++) {
        int nu = nextUse(ref, len, t, frame[i]);   /* 往後看 */
        if (nu > far || (nu == far && loaded[i] < loaded[v])) { far = nu; v = i; }
      }
    }
    frame[v] = ref[t];
    loaded[v] = t;
  }
  return faults;
}

/* LRU（計數器版）：每次存取把時間記在 last[]，換掉時間最小的 */
int lruCounter(const int ref[], int len, int n) {
  int frame[MAXF], last[MAXF], used = 0, faults = 0;
  for (int t = 0; t < len; t++) {
    int i = findPage(frame, used, ref[t]);
    if (i < 0) {
      faults++;
      if (used < n) i = used++;
      else {
        i = 0;
        for (int k = 1; k < n; k++)
          if (last[k] < last[i]) i = k;    /* 最久沒用的 */
      }
      frame[i] = ref[t];
    }
    last[i] = t;                           /* hit 或載入都更新時間 */
  }
  return faults;
}

/* LRU（stack 版）：stack[0] 最近用過，stack[size-1] 最久沒用 */
int lruStack(const int ref[], int len, int n) {
  int stack[MAXF], size = 0, faults = 0;
  for (int t = 0; t < len; t++) {
    int i = findPage(stack, size, ref[t]);
    if (i < 0) {
      faults++;
      if (size < n) size++;
      i = size - 1;                        /* 滿了就蓋掉底部（最久沒用） */
    }
    for (; i > 0; i--) stack[i] = stack[i - 1];   /* 它上面的都往下一格 */
    stack[0] = ref[t];                     /* 放到頂端 */
  }
  return faults;
}

/* Second-chance（clock）：hand 繞圈，R = 1 的清成 0、再給一次機會 */
int secondChance(const int ref[], int len, int n) {
  int frame[MAXF], refBit[MAXF], hand = 0, faults = 0;
  for (int i = 0; i < n; i++) { frame[i] = EMPTY; refBit[i] = 0; }
  for (int t = 0; t < len; t++) {
    int i = findPage(frame, n, ref[t]);
    if (i >= 0) { refBit[i] = 1; continue; }   /* hit：硬體把 R 設 1，hand 不動 */
    faults++;
    while (frame[hand] != EMPTY && refBit[hand] == 1) {
      refBit[hand] = 0;                    /* 第二次機會：清 R、跳過 */
      hand = (hand + 1) % n;
    }
    frame[hand] = ref[t];                  /* R = 0 的頁被換掉（或填空 frame） */
    refBit[hand] = 1;                      /* 這次存取也會設 R */
    hand = (hand + 1) % n;
  }
  return faults;
}

/* Enhanced second-chance：依 (R, M) 分四類，(0,0) 最先換；
   write[t] = 1 表示第 t 次是寫入；*diskWrites 累計寫回次數 */
int enhancedSecondChance(const int ref[], const int write[], int len, int n, int *diskWrites) {
  int frame[MAXF], r[MAXF], m[MAXF], hand = 0, used = 0, faults = 0;
  for (int t = 0; t < len; t++) {
    int i = findPage(frame, used, ref[t]);
    if (i < 0) {
      faults++;
      if (used < n) i = used++;
      else {
        i = -1;
        while (i < 0) {
          for (int k = 0; k < n && i < 0; k++) {   /* 第 1 輪：找 (0,0)，不改 bit */
            int q = (hand + k) % n;
            if (!r[q] && !m[q]) i = q;
          }
          for (int k = 0; k < n && i < 0; k++) {   /* 第 2 輪：找 (0,1)，沿路清 R */
            int q = (hand + k) % n;
            if (!r[q] && m[q]) i = q;
            else r[q] = 0;
          }
        }
        if (m[i]) (*diskWrites)++;         /* dirty：換出前要寫回 */
      }
      frame[i] = ref[t];
      m[i] = 0;
      hand = (i + 1) % n;
    }
    r[i] = 1;                              /* 硬體：存取設 R */
    if (write[t]) m[i] = 1;                /* 硬體：寫入設 M */
  }
  return faults;
}

/* LFU / MFU：cnt 記錄頁載入後被用了幾次；most = 0 換最少的（LFU），
   most = 1 換最多的（MFU）；次數平手換最早載入的 */
int countBased(const int ref[], int len, int n, int most) {
  int frame[MAXF], cnt[MAXF], loaded[MAXF], used = 0, faults = 0;
  for (int t = 0; t < len; t++) {
    int i = findPage(frame, used, ref[t]);
    if (i >= 0) { cnt[i]++; continue; }
    faults++;
    if (used < n) i = used++;
    else {
      i = 0;
      for (int k = 1; k < n; k++) {
        int better = most ? cnt[k] > cnt[i] : cnt[k] < cnt[i];
        if (better || (cnt[k] == cnt[i] && loaded[k] < loaded[i])) i = k;
      }
    }
    frame[i] = ref[t];
    cnt[i] = 1;
    loaded[i] = t;
  }
  return faults;
}

/* ---------- 測試 ---------- */
static int failed = 0;
static void expect(const char *name, int got, int want) {
  printf("%-34s %3d %s\n", name, got, got == want ? "OK" : "WRONG");
  if (got != want) failed++;
}

int main(void) {
  /* 頁面上的主例子：12 次存取、3 個 frame */
  int a[] = {2, 4, 1, 2, 3, 2, 4, 5, 2, 5, 3, 2};
  int la = sizeof a / sizeof a[0];
  expect("main example FIFO", fifo(a, la, 3), 9);
  expect("main example OPT", optimal(a, la, 3), 5);
  expect("main example LRU counter", lruCounter(a, la, 3), 7);
  expect("main example LRU stack", lruStack(a, la, 3), 7);
  expect("main example second-chance", secondChance(a, la, 3), 8);

  /* Belady's anomaly：FIFO 3 frames 9 次、4 frames 10 次 */
  int b[] = {1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5};
  int lb = sizeof b / sizeof b[0];
  printf("frames  FIFO  LRU  OPT  clock\n");
  for (int n = 1; n <= 6; n++)
    printf("%6d %5d %4d %4d %6d\n", n, fifo(b, lb, n), lruCounter(b, lb, n),
           optimal(b, lb, n), secondChance(b, lb, n));
  expect("Belady FIFO 3 frames", fifo(b, lb, 3), 9);
  expect("Belady FIFO 4 frames", fifo(b, lb, 4), 10);
  expect("Belady LRU 3 frames", lruStack(b, lb, 3), 10);
  expect("Belady LRU 4 frames", lruStack(b, lb, 4), 8);

  /* 考古題驗算 */
  int c[] = {7, 2, 3, 1, 2, 5, 3, 4, 6, 7, 7, 1, 0, 5, 4, 6, 2, 3, 0, 1};
  int lc = sizeof c / sizeof c[0];
  expect("ncu-113 LRU", lruCounter(c, lc, 3), 18);
  expect("ncu-113 FIFO", fifo(c, lc, 3), 17);
  expect("ncu-113 OPT", optimal(c, lc, 3), 13);
  int d[] = {1, 5, 4, 6, 4, 1, 5, 4, 1, 6, 2, 3, 1, 6};
  int ld = sizeof d / sizeof d[0];
  expect("ncu-111 FIFO", fifo(d, ld, 3), 12);
  expect("ncu-111 LRU", lruStack(d, ld, 3), 11);
  expect("ncu-111 OPT", optimal(d, ld, 3), 8);

  /* Enhanced second-chance：w 表示寫入 */
  int e[] = {1, 2, 3, 1, 4, 2, 5, 3, 1, 4};
  int ew[] = {0, 1, 0, 0, 0, 1, 0, 1, 0, 0};
  int wr = 0;
  expect("enhanced second-chance faults", enhancedSecondChance(e, ew, 10, 3, &wr), 8);
  expect("enhanced second-chance writes", wr, 1);
  expect("LFU", countBased(a, la, 3, 0), 7);
  expect("MFU", countBased(a, la, 3, 1), 9);
  return failed ? 1 : 0;
}
