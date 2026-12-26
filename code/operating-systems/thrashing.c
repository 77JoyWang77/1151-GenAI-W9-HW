/* Frame Allocation and Thrashing 頁框配置與 Thrashing
 * 最少 frame 數、equal／proportional allocation、working set、
 * working-set 控制（D > m 時暫停行程）、PFF、二維陣列走訪的 page fault 數。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined thrashing.c
 */
#include <stdio.h>

#define MAXP 16      /* 最多幾個行程 */
#define MAXPG 100    /* 頁號範圍 0～99 */
#define MAXF 1024    /* 最多幾個 frame */

/* 一條指令最少要幾個 frame：指令本身佔 instrPages 頁，
   每個運算元直接定址 1 頁、間接定址 2 頁（指標一頁、資料一頁） */
int minFrames(int instrPages, int operands, int indirect) {
  return instrPages + operands * (indirect ? 2 : 1);
}

/* Equal allocation：m 個 frame 平分給 n 個行程，除不盡的留在 free-frame pool */
int equalAlloc(int n, int m, int a[]) {
  for (int i = 0; i < n; i++) a[i] = m / n;
  return m % n;                             /* 剩下幾個沒分出去 */
}

/* Proportional allocation：a[i] = s[i] / S × m 無條件捨去，
   捨去後剩下的 frame 依小數部分由大到小各補 1 個 */
void proportionalAlloc(const int s[], int n, int m, int a[]) {
  long S = 0, rem[MAXP];
  int used = 0;
  for (int i = 0; i < n; i++) S += s[i];
  for (int i = 0; i < n; i++) {
    a[i] = (int)((long)s[i] * m / S);       /* 整數部分 */
    rem[i] = (long)s[i] * m % S;            /* 小數部分 × S，用整數比大小 */
    used += a[i];
  }
  for (int left = m - used; left > 0; left--) {
    int best = 0;
    for (int i = 1; i < n; i++)
      if (rem[i] > rem[best]) best = i;     /* 小數部分最大的先補 */
    a[best]++;
    rem[best] = -1;                         /* 每個行程最多補一次 */
  }
}

/* WS(t)：從第 t 次參考（0 起算）往回看 delta 次，含第 t 次本身；
   用到的不同頁由小到大放進 ws[]，回傳 WSS */
int workingSet(const int ref[], int t, int delta, int ws[]) {
  int seen[MAXPG] = {0}, wss = 0;
  int from = t - delta + 1;
  if (from < 0) from = 0;                   /* 剛開始時視窗還沒滿 */
  for (int k = from; k <= t; k++) seen[ref[k]] = 1;
  for (int p = 0; p < MAXPG; p++)
    if (seen[p]) ws[wss++] = p;
  return wss;
}

/* working-set 控制：總需求 D = ΣWSS；D > m 就從最後一個（優先權最低）開始暫停，
   直到 D ≤ m。active[i] = 1 表示繼續執行；回傳還在執行的行程數 */
int wsControl(const int wss[], int n, int m, int active[]) {
  int D = 0, run = n;
  for (int i = 0; i < n; i++) { active[i] = 1; D += wss[i]; }
  while (D > m && run > 0) {
    run--;
    active[run] = 0;                        /* suspend：換出它的頁，frame 還給系統 */
    D -= wss[run];
  }
  return run;
}

/* Page-fault frequency：fault rate 超過上限多給 1 個 frame，低於下限收回 1 個 */
int pffAdjust(double rate, int frames, double lower, double upper) {
  if (rate > upper) return frames + 1;      /* fault 太多：frame 不夠（沒有空的就暫停某行程） */
  if (rate < lower && frames > 1) return frames - 1;   /* fault 太少：frame 給太多了 */
  return frames;
}

/* LRU 存取一頁：命中更新時間；沒命中就放進空 frame 或換掉最久沒用的。fault 回傳 1 */
int lruAccess(long frame[], long last[], int *used, int n, long page, long now) {
  for (int i = 0; i < *used; i++)
    if (frame[i] == page) { last[i] = now; return 0; }
  int v = 0;
  if (*used < n) v = (*used)++;
  else
    for (int i = 1; i < n; i++)
      if (last[i] < last[v]) v = i;         /* 最久沒用的 */
  frame[v] = page;
  last[v] = now;
  return 1;
}

/* A[rows][cols] 以 row-major 存放、從頁的開頭開始，每個元素 elem bytes。
   用 frames 個 frame（LRU）把整個陣列走一遍，rowMajor = 1 逐列、0 逐行，回傳 fault 數 */
long arrayFaults(int rows, int cols, int elem, int pageSize, int frames, int rowMajor) {
  long frame[MAXF], last[MAXF], faults = 0, now = 0;
  int used = 0;
  int outer = rowMajor ? rows : cols, inner = rowMajor ? cols : rows;
  for (int x = 0; x < outer; x++)
    for (int y = 0; y < inner; y++) {
      int i = rowMajor ? x : y, j = rowMajor ? y : x;
      long page = ((long)i * cols + j) * elem / pageSize;   /* A[i][j] 在第幾頁 */
      faults += lruAccess(frame, last, &used, frames, page, now++);
    }
  return faults;
}

/* TLB reach：TLB 一次能涵蓋的記憶體 = entry 數 × 頁大小 */
long tlbReach(int entries, long pageSize) {
  return entries * pageSize;
}

static void printAlloc(const char *name, const int a[], int n) {
  printf("%s:", name);
  for (int i = 0; i < n; i++) printf(" %d", a[i]);
  printf("\n");
}

int main(void) {
  /* 最少 frame 數 */
  printf("minFrames ADD A,B,C = %d, ADD (A),(B),(C) = %d\n",
         minFrames(1, 3, 0), minFrames(1, 3, 1));

  /* 配置 */
  int a[MAXP];
  int left = equalAlloc(3, 50, a);
  printAlloc("equal m=50 n=3", a, 3);
  printf("  left in pool = %d\n", left);
  int s1[] = {20, 45, 85};
  proportionalAlloc(s1, 3, 50, a);
  printAlloc("proportional s=20,45,85 m=50", a, 3);
  int s2[] = {16, 112};
  proportionalAlloc(s2, 2, 64, a);
  printAlloc("proportional s=16,112 m=64", a, 2);

  /* working set */
  int ref[] = {1, 2, 1, 5, 7, 7, 7, 7, 5, 1, 3, 4, 4, 4, 3, 4, 3, 4, 4, 4};
  int len = (int)(sizeof ref / sizeof ref[0]), ws[MAXPG];
  printf("WSS (delta=5):");
  for (int t = 0; t < len; t++) printf(" %d", workingSet(ref, t, 5, ws));
  printf("\n");
  int wss = workingSet(ref, 9, 5, ws);
  printf("WS(t=10) =");
  for (int k = 0; k < wss; k++) printf(" %d", ws[k]);
  printf("\n");

  /* working-set 控制 */
  int need[] = {5, 7, 4, 6}, active[MAXP];
  int run = wsControl(need, 4, 20, active);
  printf("wsControl m=20: run=%d active=%d%d%d%d\n", run, active[0], active[1], active[2], active[3]);

  /* PFF */
  printf("PFF: %d %d %d\n", pffAdjust(0.12, 10, 0.02, 0.10),
         pffAdjust(0.01, 10, 0.02, 0.10), pffAdjust(0.05, 10, 0.02, 0.10));

  /* 二維陣列：一列一頁、128 frame */
  printf("256x256 int(2B) page 512B 128 frames: row=%ld col=%ld\n",
         arrayFaults(256, 256, 2, 512, 128, 1), arrayFaults(256, 256, 2, 512, 128, 0));
  /* 一頁放兩列 */
  printf("64x64 int(4B) page 512B 4 frames: row=%ld col=%ld\n",
         arrayFaults(64, 64, 4, 512, 4, 1), arrayFaults(64, 64, 4, 512, 4, 0));
  printf("TLB reach 64 x 4KB = %ld KB, 64 x 2MB = %ld MB\n",
         tlbReach(64, 4096) / 1024, tlbReach(64, 2L << 20) >> 20);
  return 0;
}
