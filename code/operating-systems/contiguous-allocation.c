/* Contiguous Allocation, Fragmentation and Segmentation（連續配置、碎片與分段）
   完整程式：只用來編譯驗證，頁面上的片段與動畫右側程式碼都從這裡取出。
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined contiguous-allocation.c */
#include <stdio.h>

/* ---------- 1. relocation／limit 暫存器（MMU 最簡單的形式） ---------- */
int relocReg = 5000;   /* relocation register：行程在實體記憶體的起點 */
int limitReg = 1200;   /* limit register：行程邏輯位址空間的大小 */

int mmuTranslate(int logical) {
  if (logical < 0 || logical >= limitReg)
    return -1;                       /* 越界：trap 給作業系統 */
  return logical + relocReg;         /* 實體位址 = 邏輯位址 + relocation */
}

/* ---------- 2. 動態配置：空洞串列與四種策略 ---------- */
#define MAXB 32
typedef struct {
  int start, size;
  int owner;                         /* 0 = 空洞，-1 = 原本就被占用，k = 行程 Pk */
} Block;

Block mem[MAXB];                     /* 依位址排序的區塊 */
int nb = 0;
int lastPos = 0;                     /* next fit：上次配置結束的位置 */

enum { FIRST, BEST, WORST, NEXT };

int pickHole(int size, int strategy) {
  int pick = -1;
  if (strategy == NEXT) {            /* 從上次停下的地方往後找，繞一圈 */
    int s = 0;
    while (s < nb && mem[s].start + mem[s].size <= lastPos) s++;
    for (int k = 0; k < nb; k++) {
      int i = (s + k) % nb;
      if (mem[i].owner == 0 && mem[i].size >= size) return i;
    }
    return -1;
  }
  for (int i = 0; i < nb; i++) {
    if (mem[i].owner != 0 || mem[i].size < size) continue;  /* 不是空洞或太小 */
    if (strategy == FIRST) return i;                         /* 第一個夠大的就用 */
    if (pick < 0
        || (strategy == BEST && mem[i].size < mem[pick].size)    /* 最小的夠大空洞 */
        || (strategy == WORST && mem[i].size > mem[pick].size))  /* 最大的空洞 */
      pick = i;
  }
  return pick;
}

int allocate(int pid, int size, int strategy) {
  int i = pickHole(size, strategy);
  if (i < 0) return -1;              /* 沒有夠大的空洞：配置失敗 */
  if (mem[i].size > size) {          /* 切開：前段給行程，後段仍是空洞 */
    for (int j = nb; j > i + 1; j--) mem[j] = mem[j - 1];
    mem[i + 1].start = mem[i].start + size;
    mem[i + 1].size = mem[i].size - size;
    mem[i + 1].owner = 0;
    nb++;
  }
  mem[i].size = size;
  mem[i].owner = pid;
  lastPos = mem[i].start + size;
  return mem[i].start;
}

void removeAt(int i) {
  for (int j = i; j < nb - 1; j++) mem[j] = mem[j + 1];
  nb--;
}

void freeBlock(int pid) {
  for (int i = 0; i < nb; i++) {
    if (mem[i].owner != pid) continue;
    mem[i].owner = 0;                                /* 變回空洞 */
    if (i + 1 < nb && mem[i + 1].owner == 0) {       /* 和後面的空洞合併 */
      mem[i].size += mem[i + 1].size;
      removeAt(i + 1);
    }
    if (i > 0 && mem[i - 1].owner == 0) {            /* 和前面的空洞合併 */
      mem[i - 1].size += mem[i].size;
      removeAt(i);
    }
    return;
  }
}

/* 外部碎片：空洞總量夠，但沒有一個空洞夠大 */
void holeStats(int *total, int *largest) {
  *total = *largest = 0;
  for (int i = 0; i < nb; i++)
    if (mem[i].owner == 0) {
      *total += mem[i].size;
      if (mem[i].size > *largest) *largest = mem[i].size;
    }
}

/* 建立「空洞、占用、空洞、占用……」的記憶體，占用區每塊 50 */
void setupHoles(const int *holes, int n) {
  nb = 0; lastPos = 0;
  int addr = 0;
  for (int k = 0; k < n; k++) {
    mem[nb++] = (Block){addr, holes[k], 0};
    addr += holes[k];
    if (k < n - 1) { mem[nb++] = (Block){addr, 50, -1}; addr += 50; }
  }
}

/* ---------- 3. compaction：把行程往低位址搬，空洞合成一大塊 ---------- */
int compact(void) {
  int addr = 0, moved = 0, k = 0, freeTotal = 0;
  for (int i = 0; i < nb; i++) if (mem[i].owner == 0) freeTotal += mem[i].size;
  for (int i = 0; i < nb; i++) {
    if (mem[i].owner == 0) continue;
    if (mem[i].start != addr) moved += mem[i].size;  /* 要複製的資料量 */
    mem[k] = mem[i];
    mem[k].start = addr;
    addr += mem[k].size;
    k++;
  }
  nb = k;
  if (freeTotal > 0) mem[nb++] = (Block){addr, freeTotal, 0};
  return moved;
}

/* ---------- 4. segmentation：segment table 的 base／limit ---------- */
typedef struct { int base, limit; } Seg;
Seg segTable[8] = { {1200, 500}, {3000, 200}, {600, 300}, {2000, 800}, {4200, 150} };
int segCount = 5;                    /* STLR：segment table 的長度 */

int segTranslate(int s, int d) {
  if (s >= segCount) return -1;      /* segment 編號超出 STLR：trap */
  if (d >= segTable[s].limit)
    return -1;                       /* offset 越界：trap（segmentation fault） */
  return segTable[s].base + d;       /* 實體位址 = base + d（是相加，不是接起來） */
}

/* ---------- 5. buddy system：大小向上取到 2 的次方 ---------- */
int buddySize(int req) {
  int sz = 1;
  while (sz < req) sz <<= 1;         /* 29 KB → 32 KB */
  return sz;
}

/* ---------- 測試 ---------- */
static const char *NAME[] = {"first", "best", "worst", "next"};

static void dump(void) {
  for (int i = 0; i < nb; i++) {
    if (mem[i].owner == 0) printf("[hole %d]", mem[i].size);
    else if (mem[i].owner < 0) printf("[used %d]", mem[i].size);
    else printf("[P%d %d]", mem[i].owner, mem[i].size);
  }
  printf("\n");
}

static void runSeq(const int *holes, int nh, const int *req, int nr, int strategy) {
  setupHoles(holes, nh);
  printf("%-5s fit:", NAME[strategy]);
  int pid = 0;
  for (int k = 0; k < nr; k++) {
    if (req[k] < 0) { freeBlock(-req[k]); printf(" free(P%d)", -req[k]); continue; }
    pid++;
    int a = allocate(pid, req[k], strategy);
    if (a < 0) {
      int t, l; holeStats(&t, &l);
      printf(" P%d(%d)=FAIL[total %d, largest %d]", pid, req[k], t, l);
    } else printf(" P%d(%d)@%d", pid, req[k], a);
  }
  printf("\n  ");
  dump();
}

int main(void) {
  /* relocation／limit */
  printf("mmu: 730 -> %d, 1200 -> %d, 0 -> %d\n", mmuTranslate(730), mmuTranslate(1200), mmuTranslate(0));

  /* 動畫的預設例子：4 個空洞、5 個請求，中間釋放 P1 */
  int holes[] = {450, 150, 350, 200};
  int req[] = {280, 200, 110, -1, 140, 360};
  for (int s = FIRST; s <= NEXT; s++) runSeq(holes, 4, req, 6, s);

  /* best fit 也會輸：留下太多小洞 */
  int holes2[] = {350, 250, 250};
  int req2[] = {140, 120, 250, 230};
  for (int s = FIRST; s <= NEXT; s++) runSeq(holes2, 3, req2, 4, s);

  /* 釋放時和前後空洞合併 */
  int holes3[] = {300, 200};
  int req3[] = {100, 100, -1, -2, 250};
  runSeq(holes3, 2, req3, 5, FIRST);

  /* compaction */
  setupHoles(holes, 4);
  allocate(1, 280, FIRST); allocate(2, 200, FIRST); allocate(3, 110, FIRST);
  int t, l; holeStats(&t, &l);
  printf("before compact: total %d largest %d\n  ", t, l); dump();
  int moved = compact();
  holeStats(&t, &l);
  printf("after compact: moved %d, total %d largest %d\n  ", moved, t, l); dump();

  /* segmentation */
  int sd[][2] = {{0, 430}, {1, 250}, {2, 99}, {3, 800}, {4, 120}, {5, 10}};
  for (int k = 0; k < 6; k++)
    printf("seg <%d,%d> -> %d\n", sd[k][0], sd[k][1], segTranslate(sd[k][0], sd[k][1]));

  /* buddy */
  printf("buddy: 29->%d 33->%d 64->%d 100->%d\n", buddySize(29), buddySize(33), buddySize(64), buddySize(100));
  return 0;
}
