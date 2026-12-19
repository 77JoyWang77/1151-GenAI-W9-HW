/* file-allocation.c：檔案配置方法（contiguous / linked / FAT / indexed / inode）與空閒空間管理
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined file-allocation.c -o fa && ./fa
 * 磁碟用陣列模擬；diskReads 計算「讀了幾個磁碟 block」。 */
#include <stdio.h>
#include <string.h>

#define NBLK 32           /* 模擬磁碟：32 個 block */
#define NIL  (-1)         /* 串列結尾 */

static int diskReads = 0;

/* ---------- Contiguous：起點 + k，直接算 ---------- */
int contigBlock(int start, int length, int k) {
  if (k < 0 || k >= length) return NIL;   /* 超出檔案範圍 */
  diskReads++;                            /* 只讀目標那一塊 */
  return start + k;
}

/* ---------- Linked：每個 block 的最後存「下一塊」的編號 ---------- */
int nextPtr[NBLK];                        /* nextPtr[b]：block b 裡存的指標 */

int linkedBlock(int start, int k) {
  int b = start;
  for (int i = 0; i < k; i++) {
    if (b == NIL) return NIL;
    diskReads++;                          /* 讀進 block b 才知道下一塊在哪 */
    b = nextPtr[b];
  }
  if (b != NIL) diskReads++;              /* 讀目標那一塊 */
  return b;
}

/* ---------- FAT：指標集中成一張表，常駐記憶體 ---------- */
int fat[NBLK];                            /* fat[b]：b 的下一塊；NIL 代表檔尾 */

int fatBlock(int start, int k) {
  int b = start;
  for (int i = 0; i < k && b != NIL; i++)
    b = fat[b];                           /* 查表在記憶體，不用讀磁碟 */
  if (b != NIL) diskReads++;              /* 只讀目標那一塊 */
  return b;
}

/* ---------- Indexed：一個 index block 存所有 data block 的編號 ---------- */
int indexedBlock(const int index[], int nEntries, int k) {
  if (k < 0 || k >= nEntries) return NIL;
  diskReads++;                            /* 第 1 次：讀 index block */
  int b = index[k];                       /* 第 k 項就是第 k 塊的位置 */
  diskReads++;                            /* 第 2 次：讀 data block */
  return b;
}

/* ---------- inode：direct + single / double / triple indirect ---------- */
typedef struct {
  long long B;     /* block 大小（bytes） */
  long long p;     /* 指標大小（bytes） */
  long long D;     /* direct 指標個數 */
} Inode;

long long maxFileSize(Inode f) {
  long long N = f.B / f.p;                /* 一個 index block 放幾個指標 */
  long long blocks = f.D + N + N * N + N * N * N;
  return blocks * f.B;
}

/* 回傳存取 offset 那個 byte 要讀幾個磁碟 block（inode 已在記憶體） */
int inodeLookup(Inode f, long long offset, int path[3]) {
  long long N = f.B / f.p;
  long long n = offset / f.B;             /* 第幾個邏輯 block */
  if (n < f.D) return 1;                  /* direct：直接讀 data block */
  n -= f.D;
  long long span = N;                     /* 這一層能涵蓋幾個 block */
  for (int level = 1; level <= 3; level++) {
    if (n < span) {
      for (int i = level - 1; i >= 0; i--) {
        path[i] = (int)(n % N);           /* 每層 index block 裡的第幾項 */
        n /= N;
      }
      return level + 1;                   /* level 個 index block + 1 個 data block */
    }
    n -= span;                            /* 跳過這一層，換下一層 */
    span *= N;
  }
  return -1;                              /* 超過最大檔案大小 */
}

/* ---------- 空閒空間：bit vector（1 = 空閒） ---------- */
int firstFree(const unsigned int map[], int words) {
  for (int w = 0; w < words; w++) {
    if (map[w] == 0) continue;            /* 整個 word 都被用掉，跳過 32 塊 */
    for (int bit = 0; bit < 32; bit++)
      if (map[w] & (1u << bit))
        return w * 32 + bit;              /* 區塊編號 = word 數 × 32 + 位移 */
  }
  return NIL;                             /* 沒有空 block */
}

long long bitmapBytes(long long diskBytes, long long blockBytes) {
  long long nBlocks = diskBytes / blockBytes;   /* 每個 block 一個 bit */
  return nBlocks / 8;
}

/* ---------- 測試 ---------- */
static int check(const char *name, long long got, long long want) {
  printf("%-34s %lld %s\n", name, got, got == want ? "OK" : "WRONG");
  return got == want ? 0 : 1;
}

int main(void) {
  int bad = 0;

  /* contiguous：start 7、長度 5，第 3 塊在 10，讀 1 塊 */
  diskReads = 0;
  bad += check("contiguous block k=3", contigBlock(7, 5, 3), 10);
  bad += check("contiguous reads", diskReads, 1);
  bad += check("contiguous out of range", contigBlock(7, 5, 5), NIL);

  /* linked：9 -> 16 -> 1 -> 10 -> 25 */
  int chain[] = {9, 16, 1, 10, 25};
  for (int i = 0; i < NBLK; i++) nextPtr[i] = fat[i] = NIL;
  for (int i = 0; i < 4; i++) nextPtr[chain[i]] = fat[chain[i]] = chain[i + 1];
  diskReads = 0;
  bad += check("linked block k=3", linkedBlock(9, 3), 10);
  bad += check("linked reads (k+1)", diskReads, 4);
  diskReads = 0;
  bad += check("linked past end", linkedBlock(9, 7), NIL);
  diskReads = 0;
  bad += check("FAT block k=3", fatBlock(9, 3), 10);
  bad += check("FAT disk reads", diskReads, 1);

  /* indexed */
  int idx[] = {9, 16, 1, 10, 25};
  diskReads = 0;
  bad += check("indexed block k=4", indexedBlock(idx, 5, 4), 25);
  bad += check("indexed reads", diskReads, 2);

  /* inode：4 KB block、4 B 指標、12 direct */
  Inode u = {4096, 4, 12};
  int path[3] = {0, 0, 0};
  bad += check("max size 4K/4/12 (bytes)", maxFileSize(u), (12LL + 1024 + 1048576 + 1073741824LL) * 4096);
  bad += check("offset 40000 -> direct", inodeLookup(u, 40000, path), 1);
  bad += check("offset 49152 -> single", inodeLookup(u, 49152, path), 2);
  bad += check("  single index", path[0], 0);
  bad += check("offset 8MB -> double", inodeLookup(u, 8LL << 20, path), 3);
  /* 8 MB = block 2048；2048 - 12 - 1024 = 1012 → [0][1012] */
  bad += check("  double idx0", path[0], 0);
  bad += check("  double idx1", path[1], 1012);
  bad += check("offset 5GB -> triple", inodeLookup(u, 5LL << 30, path), 4);
  bad += check("beyond max", inodeLookup(u, maxFileSize(u), path), -1);

  /* 考古題：8 KB block、8 B 指標、10 direct + 三層 → data block 數 */
  Inode v = {8192, 8, 10};
  bad += check("nsysu-111 max blocks", maxFileSize(v) / 8192, 1074791434LL);
  Inode w = {4096, 8, 12};
  bad += check("ccu-110 max bytes", maxFileSize(w), 550831702016LL);

  /* bit vector */
  unsigned int map[3] = {0u, 0u, 0x00000010u};
  bad += check("first free block", firstFree(map, 3), 68);
  unsigned int full[2] = {0u, 0u};
  bad += check("no free block", firstFree(full, 2), NIL);
  bad += check("bitmap of 1TB / 4KB (bytes)", bitmapBytes(1LL << 40, 4096), 32LL << 20);

  printf(bad ? "%d FAILED\n" : "all passed\n", bad);
  return bad != 0;
}
