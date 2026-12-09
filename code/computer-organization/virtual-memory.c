/* Virtual Memory and TLB（虛擬記憶體與 TLB）
 * 1. vmFields()：虛擬位址切成 VPN / page offset、VPN 再切成 TLB tag / index，
 *    實體位址切成 cache tag / index / offset，判斷能不能做 VIPT
 * 2. access()：小型系統的模擬（TLB 2 格全關聯 LRU、單層頁表、4 個 frame、直接映射快取）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined virtual-memory.c
 */
#include <stdio.h>

int log2i(long x) {
  int k = 0;
  while ((1L << k) < x) k++;
  return k;
}

/* ---------- 1. 位址欄位與 VIPT 判斷 ---------- */
typedef struct {
  int vaBits, paBits;          /* 虛擬、實體位址位元數 */
  long pageBytes;              /* 頁大小 */
  int tlbEntries, tlbWays;     /* TLB 格數、關聯度（tlbWays == tlbEntries 為全關聯） */
  long cacheBytes, blockBytes; /* 快取資料容量、區塊大小 */
  int cacheWays;               /* 快取關聯度 */
} Config;

int vmFields(Config c, long va, long ppn) {
  int offset = log2i(c.pageBytes);                  /* page offset 位元數 */
  long vpn = va >> offset;                          /* 虛擬頁號：offset 以上的位元 */
  long pageOff = va & (c.pageBytes - 1);            /* 頁內位移，轉換前後不變 */
  int tlbIndexBits = log2i(c.tlbEntries / c.tlbWays);
  long tlbIndex = vpn & ((1L << tlbIndexBits) - 1); /* VPN 的低位元選 TLB set */
  long tlbTag = vpn >> tlbIndexBits;                /* VPN 其餘位元當 TLB tag */
  long pa = (ppn << offset) | pageOff;              /* TLB 給出 PPN，接上原本的 offset */
  int blockOff = log2i(c.blockBytes);
  int indexBits = log2i(c.cacheBytes / c.blockBytes / c.cacheWays);
  long cIndex = (pa >> blockOff) & ((1L << indexBits) - 1);
  long cTag = pa >> (blockOff + indexBits);
  int over = indexBits + blockOff - offset;         /* cache index 超出 page offset 幾位 */
  printf("VA 0x%lX：VPN 0x%lX（%d 位）| offset 0x%lX（%d 位）\n", va, vpn, c.vaBits - offset, pageOff, offset);
  printf("  TLB：tag 0x%lX（%d 位）| index %ld（%d 位）\n", tlbTag, c.vaBits - offset - tlbIndexBits, tlbIndex, tlbIndexBits);
  printf("  PA 0x%lX：cache tag 0x%lX（%d 位）| index %ld（%d 位）| offset %d 位\n",
         pa, cTag, c.paBits - indexBits - blockOff, cIndex, indexBits, blockOff);
  if (over <= 0) printf("  index + offset = %d ≤ %d：可以 VIPT\n", indexBits + blockOff, offset);
  else printf("  index + offset = %d > %d：有 %d 位 index 來自 VPN，會有 synonym\n", indexBits + blockOff, offset, over);
  return over;
}

/* ---------- 2. TLB + 頁表 + 快取 模擬 ---------- */
#define PAGE 512          /* 頁大小 512 B：offset 9 位 */
#define VPAGES 8          /* 虛擬位址 12 位 → 8 個虛擬頁 */
#define FRAMES 4          /* 實體位址 11 位 → 4 個 frame */
#define TLBN 2            /* TLB 2 格、全關聯、LRU（故意做小，才看得到 TLB 被擠掉） */
#define BLOCK 32          /* 快取區塊 32 B */
#define LINES 8           /* 直接映射 8 格 → 快取 256 B */
enum { TLB_HIT = 1, PAGE_FAULT = 2, CACHE_HIT = 4 };

struct { int valid, ppn; } pt[VPAGES];
struct { int valid, vpn, ppn, lastUsed; } tlb[TLBN];
struct { int valid, tag; } cache[LINES];
int frameOwner[FRAMES], frameUsed[FRAMES], now;

int tlbLookup(int vpn) {
  for (int i = 0; i < TLBN; i++)
    if (tlb[i].valid && tlb[i].vpn == vpn) {
      tlb[i].lastUsed = now;
      return tlb[i].ppn;
    }
  return -1;
}

void tlbInsert(int vpn, int ppn) {
  int v = 0;                         /* 先找空格，沒有空格就換掉最久沒用的 */
  for (int i = 0; i < TLBN; i++) {
    if (!tlb[i].valid) { v = i; break; }
    if (tlb[i].lastUsed < tlb[v].lastUsed) v = i;
  }
  tlb[v].valid = 1; tlb[v].vpn = vpn; tlb[v].ppn = ppn; tlb[v].lastUsed = now;
}

/* OS 的 page fault 處理：找空 frame，沒有就換掉最久沒用的 frame */
void pageFault(int vpn) {
  int f = 0;
  for (int i = 0; i < FRAMES; i++) {
    if (frameOwner[i] < 0) { f = i; break; }
    if (frameUsed[i] < frameUsed[f]) f = i;
  }
  int old = frameOwner[f];
  if (old >= 0) {
    pt[old].valid = 0;                               /* 被換出的頁改成不在記憶體 */
    for (int i = 0; i < TLBN; i++)                   /* 它的 TLB entry 也要作廢 */
      if (tlb[i].valid && tlb[i].vpn == old) tlb[i].valid = 0;
    for (int i = 0; i < LINES; i++)                  /* 這個 frame 的快取區塊也作廢 */
      if (cache[i].valid && cache[i].tag * LINES * BLOCK / PAGE == f) cache[i].valid = 0;
  }
  frameOwner[f] = vpn;
  pt[vpn].valid = 1;
  pt[vpn].ppn = f;
}

int access(int va) {
  int vpn = va / PAGE, off = va % PAGE;
  int r = 0;
  now++;
  int ppn = tlbLookup(vpn);                 /* 1. 先查 TLB */
  if (ppn >= 0) r |= TLB_HIT;
  else {
    if (!pt[vpn].valid) {                   /* 2. 頁不在記憶體：page fault */
      r |= PAGE_FAULT;
      pageFault(vpn);                       /* 交給 OS：載入這一頁、更新頁表 */
    }
    ppn = pt[vpn].ppn;                      /* 3. 讀頁表拿 PPN */
    tlbInsert(vpn, ppn);                    /* 填回 TLB，滿了換掉 LRU */
  }
  frameUsed[ppn] = now;
  int pa = ppn * PAGE + off;                /* 4. 實體位址 = PPN 接上 offset */
  int block = pa / BLOCK, idx = block % LINES, tag = block / LINES;
  if (cache[idx].valid && cache[idx].tag == tag) r |= CACHE_HIT;
  else { cache[idx].valid = 1; cache[idx].tag = tag; }   /* 5. 用實體位址查快取 */
  return r;
}

void resetSim(void) {
  /* 頁表：VPN 0→F1、2→F3、4→F0，其餘在磁碟；F2 空著 */
  int init[VPAGES] = {1, -1, 3, -1, 0, -1, -1, -1};
  now = 0;
  for (int f = 0; f < FRAMES; f++) { frameOwner[f] = -1; frameUsed[f] = 0; }
  for (int v = 0; v < VPAGES; v++) {
    pt[v].valid = init[v] >= 0;
    pt[v].ppn = init[v] >= 0 ? init[v] : 0;
    if (init[v] >= 0) frameOwner[init[v]] = v;
  }
  for (int i = 0; i < TLBN; i++) tlb[i].valid = 0;
  tlbInsert(2, 3);                           /* TLB 一開始有 VPN 2、4 */
  tlbInsert(4, 0);
  for (int i = 0; i < LINES; i++) cache[i].valid = 0;
}

void runTrace(const int *t, int n) {
  resetSim();
  for (int k = 0; k < n; k++) {
    int r = access(t[k]);
    int pa = pt[t[k] / PAGE].ppn * PAGE + t[k] % PAGE;
    printf("  VA 0x%03X → PA 0x%03X：TLB %-4s 頁表 %-10s cache %s\n", t[k], pa,
           r & TLB_HIT ? "hit" : "miss", r & TLB_HIT ? "（不用查）" : r & PAGE_FAULT ? "page fault" : "hit",
           r & CACHE_HIT ? "hit" : "miss");
  }
}

int main(void) {
  /* 預設例子：32 位 VA、30 位 PA、4 KiB 頁、64 格 4-way TLB、32 KiB 4-way 快取、64 B 區塊 */
  Config a = {32, 30, 4096, 64, 4, 32768, 64, 4};
  vmFields(a, 0x12345678L, 0x2ABCCL);
  Config b = {32, 30, 4096, 64, 4, 32768, 64, 8};
  vmFields(b, 0x12345678L, 0x2ABCCL);

  /* 考古題驗算 */
  printf("[ntu-111-hardware-14] 4 KiB 頁、16 KiB 快取、32 B 區塊：");
  for (int w = 1; w <= 16; w *= 2) {
    Config c = {32, 32, 4096, 64, 64, 16384, 32, w};
    int indexBits = log2i(c.cacheBytes / c.blockBytes / w);
    printf("%d-way %s  ", w, indexBits + 5 <= 12 ? "可以" : "不行");
  }
  printf("\n[nycu-115-hardware-18] 8-way 最大 %ld KB；2^18 快取最少 %ld 路；2^15 直接映射頁至少 2^15\n",
         8L * 8192 / 1024, (1L << 18) / (1L << 13));
  printf("[ntu-114-hardware-15] 256 set、8 B 區塊、1 KiB 頁：%d 位 index 來自 VPN\n", 8 + 3 - 10);
  printf("[ncu-114-hardware-4] 32 位 VA、8 KB 頁：2^%d 個 PTE\n", 32 - log2i(8192));

  /* 原創題驗算 */
  Config q1 = {40, 36, 8192, 64, 4, 32768, 64, 4};
  printf("[co-virtual-memory-04] TLB set %d、index %d、tag %d 位；reach %ld KiB\n", 64 / 4, log2i(16),
         40 - 13 - log2i(16), 64L * 8192 / 1024);
  vmFields(q1, 0x12345L, 0x1L);
  Config q2 = {32, 32, 4096, 16, 16, 32768, 64, 4};
  printf("[co-virtual-memory-05]\n");
  vmFields(q2, 0x00403A7CL, 0x1F2L);
  printf("[co-virtual-memory-06] 4 KiB 頁 8-way 最大 %ld KiB；64 KiB 最少 %ld 路\n", 4L * 8, 65536L / 4096);
  Config q3 = {32, 32, 4096, 64, 64, 65536, 64, 1};
  printf("[co-virtual-memory-09] 同一實體區塊可能在 %d 個 set\n", 1 << vmFields(q3, 0x1000L, 0x5L));

  /* 模擬：預設追蹤（動畫與 co-virtual-memory-07 使用同一串） */
  int t1[] = {0x4A0, 0x4A8, 0x010, 0x8F0, 0x4B0, 0x3C0, 0x3C8, 0xE40};
  printf("[預設追蹤]\n");
  runTrace(t1, 8);
  return 0;
}
