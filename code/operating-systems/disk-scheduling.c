/* Disk Scheduling（磁碟排程）：六種演算法的服務順序與磁頭總移動距離，以及存取時間計算
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined disk-scheduling.c -o ds
 */
#include <stdio.h>
#include <stdlib.h>

#define MAXQ 32

/* 磁頭狀態：目前所在磁柱與累計移動距離 */
typedef struct {
  int pos;
  int total;
} Arm;

/* 把磁頭移到磁柱 c，移動距離算進 total */
void moveTo(Arm *a, int c) {
  a->total += abs(c - a->pos);
  a->pos = c;
}

/* 複製一份請求並由小到大排序（插入排序，請求數很少） */
void sortedCopy(const int req[], int n, int s[]) {
  for (int i = 0; i < n; i++) {
    int v = req[i], j = i - 1;
    while (j >= 0 && s[j] > v) { s[j + 1] = s[j]; j--; }
    s[j + 1] = v;
  }
}

/* 回傳第一個 >= head 的位置 m：s[0..m-1] 在磁頭下方，s[m..n-1] 在磁頭或上方 */
int splitAt(const int s[], int n, int head) {
  int m = 0;
  while (m < n && s[m] < head) m++;
  return m;
}

/* FCFS：照到達順序服務，不管遠近 */
int fcfs(int head, const int req[], int n, int order[]) {
  Arm arm = { head, 0 };
  for (int i = 0; i < n; i++) {
    moveTo(&arm, req[i]);                /* 佇列裡的下一個 */
    order[i] = req[i];
  }
  return arm.total;
}

/* SSTF：每次挑離磁頭最近的請求；距離平手時挑沿目前方向的 */
int sstf(int head, int up, const int req[], int n, int order[]) {
  Arm arm = { head, 0 };
  int done[MAXQ] = { 0 };
  for (int k = 0; k < n; k++) {
    int best = -1;
    for (int i = 0; i < n; i++) {
      if (done[i]) continue;
      if (best < 0) { best = i; continue; }
      int d = abs(req[i] - arm.pos), bd = abs(req[best] - arm.pos);
      if (d < bd || (d == bd && (up ? req[i] > req[best] : req[i] < req[best])))
        best = i;                        /* 更近，或一樣近但在前進方向上 */
    }
    done[best] = 1;
    if (req[best] != arm.pos) up = req[best] > arm.pos;   /* 記下這次往哪走 */
    moveTo(&arm, req[best]);
    order[k] = req[best];
  }
  return arm.total;
}

/* SCAN（電梯）：沿目前方向服務到磁碟盡頭，再反向；maxCyl 是最大磁柱編號 */
int scan(int head, int up, int maxCyl, const int req[], int n, int order[]) {
  int s[MAXQ], k = 0;
  Arm arm = { head, 0 };
  sortedCopy(req, n, s);
  if (up) {
    int m = splitAt(s, n, head);         /* s[m..] 在前方 */
    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    if (m > 0) moveTo(&arm, maxCyl);     /* 背後還有請求：先走到盡頭 */
    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }
  } else {
    int m = splitAt(s, n, head + 1);     /* s[..m-1] 在前方（<= head） */
    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    if (m < n) moveTo(&arm, 0);          /* 背後還有請求：先走到磁柱 0 */
    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }
  }
  return arm.total;
}

/* LOOK：和 SCAN 一樣來回掃，但只走到最遠的請求就回頭 */
int look(int head, int up, const int req[], int n, int order[]) {
  int s[MAXQ], k = 0;
  Arm arm = { head, 0 };
  sortedCopy(req, n, s);
  if (up) {
    int m = splitAt(s, n, head);
    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }   /* 直接回頭 */
  } else {
    int m = splitAt(s, n, head + 1);
    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }        /* 直接回頭 */
  }
  return arm.total;
}

/* C-SCAN：只在一個方向服務；到盡頭後跳回另一端，繼續同方向
   countJump = 1：回程算進移動距離；0：不算 */
int cscan(int head, int up, int maxCyl, const int req[], int n, int order[], int countJump) {
  int s[MAXQ], k = 0;
  Arm arm = { head, 0 };
  sortedCopy(req, n, s);
  if (up) {
    int m = splitAt(s, n, head);
    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    if (m > 0) {
      moveTo(&arm, maxCyl);              /* 走到盡頭 */
      if (countJump) moveTo(&arm, 0);    /* 回程：一路回到磁柱 0，途中不服務 */
      else arm.pos = 0;
      for (int i = 0; i < m; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }       /* 繼續往大 */
    }
  } else {
    int m = splitAt(s, n, head + 1);
    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    if (m < n) {
      moveTo(&arm, 0);
      if (countJump) moveTo(&arm, maxCyl);
      else arm.pos = maxCyl;
      for (int i = n - 1; i >= m; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }  /* 繼續往小 */
    }
  }
  return arm.total;
}

/* C-LOOK：C-SCAN 不走到盡頭的版本；服務完前方最遠的請求，直接跳到另一側最遠的請求 */
int clook(int head, int up, const int req[], int n, int order[], int countJump) {
  int s[MAXQ], k = 0;
  Arm arm = { head, 0 };
  sortedCopy(req, n, s);
  if (up) {
    int m = splitAt(s, n, head);
    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    if (m > 0) {
      if (countJump) moveTo(&arm, s[0]); /* 回程：跳到最小的請求 */
      else arm.pos = s[0];
      for (int i = 0; i < m; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    }
  } else {
    int m = splitAt(s, n, head + 1);
    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    if (m < n) {
      if (countJump) moveTo(&arm, s[n - 1]);
      else arm.pos = s[n - 1];
      for (int i = n - 1; i >= m; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }
    }
  }
  return arm.total;
}

/* 一次隨機存取的平均時間（ms）= 平均 seek + 平均旋轉延遲（半圈）+ 傳輸 */
double accessTimeMs(double seekMs, int rpm, double kb, double mbPerSec) {
  double rotation = 60000.0 / rpm;       /* 轉一圈要幾 ms */
  double latency = rotation / 2;         /* 平均要等半圈 */
  double transfer = kb / 1024.0 / mbPerSec * 1000.0;
  return seekMs + latency + transfer;
}

/* ---------------- 測試 ---------------- */
static void show(const char *name, int total, const int order[], int n) {
  printf("%-7s total=%5d  order:", name, total);
  for (int i = 0; i < n; i++) printf(" %d", order[i]);
  printf("\n");
}

static void runAll(const char *title, int head, int up, int maxCyl, const int req[], int n) {
  int o[MAXQ];
  printf("== %s (head=%d, %s, 0..%d)\n", title, head, up ? "up" : "down", maxCyl);
  show("FCFS", fcfs(head, req, n, o), o, n);
  show("SSTF", sstf(head, up, req, n, o), o, n);
  show("SCAN", scan(head, up, maxCyl, req, n, o), o, n);
  show("C-SCAN", cscan(head, up, maxCyl, req, n, o, 1), o, n);
  show("C-SCAN'", cscan(head, up, maxCyl, req, n, o, 0), o, n);
  show("LOOK", look(head, up, req, n, o), o, n);
  show("C-LOOK", clook(head, up, req, n, o, 1), o, n);
  show("C-LOOK'", clook(head, up, req, n, o, 0), o, n);
}

int main(void) {
  int page[] = { 82, 170, 43, 140, 24, 16, 190 };
  runAll("page example", 50, 1, 199, page, 7);
  runAll("page example down", 50, 0, 199, page, 7);

  int nsysu[] = { 50, 500, 225, 825, 350, 550, 400, 600, 100 };
  runAll("nsysu-110", 175, 1, 1000, nsysu, 9);

  int nycu[] = { 120, 25, 5, 11, 80, 185, 90, 85 };
  runAll("nycu-110", 88, 1, 199, nycu, 8);

  int ccu[] = { 107, 651, 488, 957, 60, 771, 1020 };
  runAll("ccu-112", 107, 1, 1023, ccu, 7);

  int behind[] = { 30, 60, 10 };
  runAll("all behind", 100, 1, 199, behind, 3);

  int tie[] = { 40, 60, 75 };
  runAll("sstf tie", 50, 0, 199, tie, 3);

  printf("access 7200rpm seek 9ms 4KB 100MB/s = %.3f ms\n", accessTimeMs(9, 7200, 4, 100));
  printf("rotation 10000rpm = %.1f ms\n", 60000.0 / 10000);
  return 0;
}
