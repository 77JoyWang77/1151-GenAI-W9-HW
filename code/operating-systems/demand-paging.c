/* Demand Paging（需求分頁與有效存取時間）完整程式
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined demand-paging.c */
#include <stdio.h>
#include <string.h>

#define MAXPAGES 256
#define MAXFRAMES 256

typedef struct {
  int valid;        /* 1：這一頁在記憶體裡；0：不在（或不合法） */
  int dirty;        /* 1：載入之後被寫過，換出時要寫回磁碟 */
  int frame;        /* valid 時放在第幾個 frame */
} PTE;

PTE pageTable[MAXPAGES];
int numPages;                 /* 行程合法的頁數（超過就是非法位址） */
int numFrames;                /* 分給這個行程的 frame 數 */
int frameOwner[MAXFRAMES];    /* 每個 frame 目前放哪一頁，-1 表示空的 */
int nextVictim;               /* 示範用：輪流挑 victim（最早載入的先走） */
int faults, diskReads, diskWrites;

/* 開始時一頁都不載入：pure demand paging */
void setup(int pages, int frames) {
  numPages = pages;
  numFrames = frames;
  for (int i = 0; i < pages; i++) {
    pageTable[i].valid = 0;
    pageTable[i].dirty = 0;
    pageTable[i].frame = -1;
  }
  for (int f = 0; f < frames; f++) frameOwner[f] = -1;
  nextVictim = 0;
  faults = diskReads = diskWrites = 0;
}

int findFreeFrame(void) {
  for (int f = 0; f < numFrames; f++)
    if (frameOwner[f] < 0) return f;
  return -1;                                /* 沒有空的 frame */
}

/* 選 victim 是替換演算法的工作，這裡只用最簡單的輪流挑 */
int victimFrame(void) {
  int f = nextVictim;
  nextVictim = (nextVictim + 1) % numFrames;
  return f;
}

int evict(void) {
  int f = victimFrame();                    /* 挑一個 frame 讓出來 */
  int v = frameOwner[f];
  if (pageTable[v].dirty) diskWrites++;     /* 被改過：先寫回磁碟 */
  pageTable[v].valid = 0;                   /* 舊頁改回 invalid */
  pageTable[v].dirty = 0;
  return f;
}

/* 存取第 page 頁；write = 1 表示寫入。回傳 frame 號，非法位址回傳 -1 */
int access(int page, int write) {
  if (page < 0 || page >= numPages) return -1;    /* 非法位址：終止行程 */
  if (!pageTable[page].valid) {                    /* valid = 0：MMU trap 給 OS */
    faults++;
    int f = findFreeFrame();                       /* 先找空的 frame */
    if (f < 0) f = evict();                        /* 沒有空的：換出一頁 */
    diskReads++;                                   /* 從 backing store 讀入（行程等待 I/O） */
    frameOwner[f] = page;
    pageTable[page].frame = f;
    pageTable[page].valid = 1;                     /* 更新頁表：valid = 1 */
    pageTable[page].dirty = 0;
    /* 回到 user mode，重新執行剛才那條指令 */
  }
  if (write) pageTable[page].dirty = 1;            /* 寫入時硬體設 dirty bit */
  return pageTable[page].frame;
}

/* ---------- 有效存取時間 ---------- */

/* 只考慮 page fault：p 是 fault 機率，fault 時間以 ms 給 */
double eatFault(double memNs, double faultMs, double p) {
  double faultNs = faultMs * 1e6;                  /* 1 ms = 1,000,000 ns */
  return (1 - p) * memNs + p * faultNs;
}

/* 要求變慢不超過 slowdown（例如 0.1 = 10%），p 最多多少 */
double maxFaultRate(double memNs, double faultMs, double slowdown) {
  double faultNs = faultMs * 1e6;
  /* (1 - p) m + p F <= (1 + s) m  →  p <= s m / (F - m) */
  return slowdown * memNs / (faultNs - memNs);
}

/* victim 有 dirtyRatio 的機率被改過，要多一次寫回 */
double faultService(double cleanMs, double dirtyMs, double dirtyRatio) {
  return (1 - dirtyRatio) * cleanMs + dirtyRatio * dirtyMs;
}

/* TLB + page fault：沒有 fault 時用 TLB 的 EAT，fault 時付整個 fault 時間 */
double eatTlbFault(double h, double tlbNs, double memNs, double p, double faultMs) {
  double noFault = h * (tlbNs + memNs) + (1 - h) * (tlbNs + 2 * memNs);
  return (1 - p) * noFault + p * faultMs * 1e6;
}

/* ---------- Copy-on-Write ---------- */

typedef struct {
  int frame;
  int writable;     /* 0：唯讀，寫入會觸發 protection fault */
} CowPTE;

int refCount[MAXFRAMES];      /* 每個 frame 被幾個行程共用 */
int nextFree;                 /* 下一個可用的 frame */
int cowFaults, cowCopies;

/* fork：child 抄一份頁表，指向同樣的 frame，雙方都改成唯讀 */
void cowFork(CowPTE *parent, CowPTE *child, int n) {
  for (int i = 0; i < n; i++) {
    parent[i].writable = 0;
    child[i] = parent[i];
    refCount[parent[i].frame]++;
  }
}

void cowWrite(CowPTE *pt, int page) {
  if (pt[page].writable) return;          /* 已經是自己的：直接寫 */
  cowFaults++;                            /* 寫唯讀頁：trap 給 OS */
  int f = pt[page].frame;
  if (refCount[f] == 1) {                 /* 只剩自己在用：不用複製 */
    pt[page].writable = 1;
    return;
  }
  int nf = nextFree++;                    /* 配一個新 frame，複製內容 */
  cowCopies++;
  refCount[f]--;
  refCount[nf] = 1;
  pt[page].frame = nf;
  pt[page].writable = 1;
}

/* ---------- 區域性：二維陣列兩種走法的 page fault 數 ---------- */
long arrayFaults(int n, int intsPerPage, int frames, int rowFirst) {
  setup(n * n / intsPerPage, frames);
  for (int a = 0; a < n; a++)
    for (int b = 0; b < n; b++) {
      int i = rowFirst ? a : b, j = rowFirst ? b : a;
      access((i * n + j) / intsPerPage, 1);   /* A[i][j] = 0 */
    }
  return faults;
}

int main(void) {
  /* 動畫的預設例子：8 頁、合法 6 頁、3 個 frame，w 表示寫入 */
  int ref[] = {0, 2, 0, 5, 3, 1, 0, 7};
  int wr[]  = {0, 1, 0, 0, 0, 0, 0, 0};
  setup(6, 3);
  for (int k = 0; k < 8; k++) {
    int f = access(ref[k], wr[k]);
    printf("頁 %d%s → %d（faults %d、讀 %d、寫回 %d）\n", ref[k], wr[k] ? "w" : "", f, faults, diskReads, diskWrites);
  }

  /* EAT */
  printf("ncku-112-hardware-4(3)：EAT = %.5f ns\n", eatFault(100, 15, 0.0000004));
  printf("講解例：m=200 F=8ms p=0.001 → %.1f ns，慢 %.1f 倍\n", eatFault(200, 8, 0.001), eatFault(200, 8, 0.001) / 200);
  double pm = maxFaultRate(200, 8, 0.1);
  printf("慢 < 10%%：p < %.6e（每 %.0f 次存取 1 次）\n", pm, 1 / pm);
  double pts[] = {0, 1e-6, 1e-5, 1e-4, 1e-3};
  for (int i = 0; i < 5; i++) printf("  p=%g：EAT %.1f ns\n", pts[i], eatFault(200, 8, pts[i]));

  /* 題目驗算 */
  printf("os-demand-paging-03：EAT = %.1f ns（%.2f 倍）\n", eatFault(200, 8, 0.001), eatFault(200, 8, 0.001) / 200);
  double p286 = maxFaultRate(200, 8, 0.1);
  printf("os-demand-paging-04：p < %.6e，每 %.0f 次一次\n", p286, 1 / p286);
  double s287 = faultService(8, 20, 0.7);
  double p287 = maxFaultRate(100, s287, 1.0);
  printf("os-demand-paging-05：service = %.1f ms，EAT<=200 → p <= %.6e（每 %.0f 次）\n", s287, p287, 1 / p287);
  printf("os-demand-paging-05 比較：沒有 dirty bit 每次都寫回 = %.1f ms → p <= %.6e\n", 20.0, maxFaultRate(100, 20, 1.0));
  printf("os-demand-paging-06：列優先 %ld、行優先 %ld\n", arrayFaults(256, 256, 1, 1), arrayFaults(256, 256, 1, 0));
  printf("os-demand-paging-06（10 frames）：列優先 %ld、行優先 %ld\n", arrayFaults(256, 256, 10, 1), arrayFaults(256, 256, 10, 0));
  double e289 = eatTlbFault(0.9, 20, 100, 1e-6, 10);
  printf("os-demand-paging-07：noFault = %.1f，EAT = %.5f ns\n", 0.9 * 120 + 0.1 * 220, e289);
  printf("os-demand-paging-07：EAT <= 135 → p <= %.6e\n", (135.0 - 130.0) / (10e6 - 130.0));
  printf("講解 TLB+fault：h=0.98 t=10 m=100 p=1e-6 F=8ms → %.3f ns\n", eatTlbFault(0.98, 10, 100, 1e-6, 8));

  /* COW：parent 8 頁 */
  CowPTE par[8], chi[8];
  memset(refCount, 0, sizeof refCount);
  for (int i = 0; i < 8; i++) { par[i].frame = i; par[i].writable = 1; refCount[i] = 1; }
  nextFree = 8;
  cowFaults = cowCopies = 0;
  cowFork(par, chi, 8);
  cowWrite(chi, 3);
  cowWrite(chi, 3);
  cowWrite(chi, 5);
  cowWrite(par, 3);
  printf("os-demand-paging-08：COW faults %d、複製 %d 頁；parent 頁 3 在 frame %d、child 頁 3 在 frame %d\n",
         cowFaults, cowCopies, par[3].frame, chi[3].frame);
  return 0;
}
