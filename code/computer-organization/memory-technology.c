/* Memory Technology（記憶體技術）完整程式
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined memory-technology.c
   內容：DRAM refresh 佔用率、DRAM 存取（row buffer 命中／未命中、open-page／close-page）、
         DDR 頻寬計算，main() 用來驗算頁面上的例子與練習題。 */
#include <stdio.h>

/* ---------- 1. Refresh 佔用率 ---------- */
/* 在一個 refresh 間隔內，每個 row 都要 refresh 一次，每次佔用資源 busyNs 奈秒。
   rows 是「共用這個資源」的 row 數：算 command bus 時是同一個 channel 的 row 數，
   算 bank 時只算這個 bank 自己的 row 數。 */
double refreshUtil(long rows, double busyNs, double intervalMs) {
  double busy = rows * busyNs;            /* 一個間隔內被 refresh 佔用的時間（ns） */
  return busy / (intervalMs * 1e6);       /* 除以間隔長度（ms 換成 ns） */
}

/* ---------- 2. DRAM 存取：row buffer ---------- */
#define BANKS 4          /* bank 數 */
#define COLS 8           /* 每個 row 的 column 數 */
#define NO_ROW (-1)      /* row buffer 是空的（已經 precharge） */

typedef struct { int rp, rcd, cas; } Timing;       /* precharge、RAS→CAS、CAS 延遲（cycle） */
enum { HIT, EMPTY, CONFLICT };                     /* 命中、row buffer 空、row 衝突 */
typedef struct { int bank, row, col, kind, cycles; } Access;

Access dramAccess(int openRow[], unsigned addr, int openPage, Timing t) {
  Access a;
  a.col  = addr % COLS;                            /* 低位元：column */
  a.bank = (addr / COLS) % BANKS;                  /* 中間位元：bank */
  a.row  = addr / (COLS * BANKS);                  /* 高位元：row */
  a.cycles = 0;
  if (openRow[a.bank] == a.row) {                  /* row buffer 裡就是這個 row */
    a.kind = HIT;
    a.cycles = t.cas;                              /* 只要送 CAS 選 column */
  } else {
    a.kind = EMPTY;
    if (openRow[a.bank] != NO_ROW) {               /* 開著別的 row：row 衝突 */
      a.kind = CONFLICT;
      a.cycles += t.rp;                            /* 先 precharge，把舊 row 寫回並關掉 */
    }
    a.cycles += t.rcd;                             /* RAS：把整個 row 讀進 row buffer */
    a.cycles += t.cas;                             /* CAS：從 row buffer 選出 column */
    openRow[a.bank] = a.row;
  }
  if (!openPage)                                   /* close-page：用完立刻 precharge */
    openRow[a.bank] = NO_ROW;
  return a;
}

/* 依序服務一串位址（一次一個，不考慮不同 bank 的重疊），回傳總 cycle 數 */
int runSequence(const unsigned addrs[], int n, int openPage, Timing t, int verbose) {
  int openRow[BANKS];
  for (int i = 0; i < BANKS; i++) openRow[i] = NO_ROW;
  int total = 0;
  for (int i = 0; i < n; i++) {
    Access a = dramAccess(openRow, addrs[i], openPage, t);
    total += a.cycles;
    if (verbose) {
      const char *kind[] = { "hit", "empty", "conflict" };
      printf("  addr %3u -> bank %d row %d col %d  %-8s +%d = %d\n",
             addrs[i], a.bank, a.row, a.col, kind[a.kind], a.cycles, total);
    }
  }
  return total;
}

/* ---------- 3. 頻寬 ---------- */
/* 頻寬（GB/s）= 匯流排寬度（bytes）× 時脈（MHz）× 每個時脈傳幾次 */
double bandwidthGBs(int busBits, double clockMHz, int transfersPerClock) {
  double bytesPerTransfer = busBits / 8.0;
  double transfersPerSec = clockMHz * 1e6 * transfersPerClock;   /* MT/s × 10^6 */
  return bytesPerTransfer * transfersPerSec / 1e9;
}

/* ---------- 4. open-page 和 close-page 的損益平衡點 ---------- */
/* open-page：命中 h 只付 CAS，其餘都是衝突（precharge + RAS + CAS）
   close-page：每次都是 RAS + CAS */
double openPageAvg(double h, Timing t) { return h * t.cas + (1 - h) * (t.rp + t.rcd + t.cas); }
double closePageAvg(Timing t) { return t.rcd + t.cas; }
double breakEvenHitRate(Timing t) { return (double)t.rp / (t.rp + t.rcd); }

int main(void) {
  /* --- refresh：中山 112 第 2 題 --- */
  long rows112 = 4L * 2 * 8 * 32 * 1024;                  /* channel × rank × bank × row = 2^21 */
  long refreshes = rows112 * (long)(1024 / 64);           /* 1.024 s 內每個 row refresh 16 次 */
  printf("nsysu112 total refreshes = %ld (2^25 = %ld)\n", refreshes, 1L << 25);
  printf("nsysu112 bus util per channel = %.4f%%\n", 100 * refreshUtil(rows112 / 4, 5, 64));
  printf("nsysu112 bank util = %.4f%%\n", 100 * refreshUtil(32 * 1024, 40, 64));

  /* --- refresh：中山 114 第 1 題 --- */
  double old114 = refreshUtil(8L * 65536, 5, 64);
  double ratio = (0.3 * 4 + 0.7 * 1) / 4;                 /* 256 ms 內平均每 row refresh 次數 ÷ 4 */
  printf("nsysu114 old = %.4f%%, new = %.4f%%, reduction = %.1f%%\n",
         100 * old114, 100 * old114 * ratio, 100 * (1 - ratio));

  /* --- 頁面例子：refresh 計算（每 channel 16 bank × 64K row，32 ms，bus 4 ns，bank 50 ns） --- */
  printf("q07 bus = %.4f%%, bank = %.4f%%\n",
         100 * refreshUtil(16L * 65536, 4, 32), 100 * refreshUtil(65536, 50, 32));
  printf("q07 16ms: bus = %.4f%%, bank = %.4f%%\n",
         100 * refreshUtil(16L * 65536, 4, 16), 100 * refreshUtil(65536, 50, 16));
  double r07 = (0.25 * 4 + 0.75 * 1) / 4;                 /* 128 ms 內平均次數 ÷ 原本 4 次 */
  printf("q07 retention: new/old = %.4f, reduction = %.2f%%, new = %.4f%%\n",
         r07, 100 * (1 - r07), 100 * refreshUtil(16L * 65536, 4, 32) * r07);
  printf("page example: 8 bank x 32K row, 64 ms, 5 ns -> %.4f%%\n", 100 * refreshUtil(8L * 32768, 5, 64));

  /* --- 動畫的示範與快捷例子（CL 2、tRCD 3、tRP 3） --- */
  Timing viz = { 3, 3, 2 };
  unsigned demo[] = { 0, 1, 2, 40, 128, 3, 41 };
  unsigned seq[] = { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9 };
  unsigned ping[] = { 0, 128, 1, 129, 2, 130 };
  printf("demo open:\n");
  int dOpen = runSequence(demo, 7, 1, viz, 1);
  int dClose = runSequence(demo, 7, 0, viz, 0);
  printf("demo open = %d, close = %d\n", dOpen, dClose);
  printf("seq  open = %d, close = %d\n", runSequence(seq, 10, 1, viz, 0), runSequence(seq, 10, 0, viz, 0));
  printf("ping open = %d, close = %d\n", runSequence(ping, 6, 1, viz, 0), runSequence(ping, 6, 0, viz, 0));

  /* --- 練習題：追蹤（CL 3、tRCD 3、tRP 3） --- */
  Timing q = { 3, 3, 3 };
  unsigned q04[] = { 8, 9, 40, 10, 12, 72, 13 };
  printf("q04 open:\n");
  int qOpen = runSequence(q04, 7, 1, q, 1);
  printf("q04 close:\n");
  int qClose = runSequence(q04, 7, 0, q, 1);
  printf("q04 open = %d, close = %d\n", qOpen, qClose);

  /* --- 頻寬 --- */
  printf("DDR4-3200 x64 = %.1f GB/s\n", bandwidthGBs(64, 1600, 2));
  printf("SDR 200 MHz x64 = %.1f GB/s\n", bandwidthGBs(64, 200, 1));
  printf("DDR4-2400 x64 x2ch = %.1f GB/s\n", 2 * bandwidthGBs(64, 1200, 2));
  printf("64B on DDR4-2400: %d transfers, %.3f ns\n", 64 / 8, (64 / 8) / 2.0 / 1200e6 * 1e9);
  printf("64B on DDR4-3200: %.3f ns\n", (64 / 8) / 2.0 / 1600e6 * 1e9);

  /* --- 損益平衡（15 ns、15 ns、15 ns） --- */
  Timing ns = { 15, 15, 15 };
  printf("break-even h = %.2f, open(0.7) = %.1f ns, close = %.1f ns, open(0.4) = %.1f ns\n",
         breakEvenHitRate(ns), openPageAvg(0.7, ns), closePageAvg(ns), openPageAvg(0.4, ns));

  /* --- 組織：8 個 x8 晶片、8 bank、64K row、1K column --- */
  unsigned long long chipBits = 8ULL * 65536 * 1024 * 8;
  printf("chip = %llu MiB, rank = %llu GiB, row buffer per rank = %d KiB\n",
         chipBits / 8 / (1 << 20), chipBits * 8 / 8 / (1ULL << 30), 1024 * 8 / 1024);
  return 0;
}
