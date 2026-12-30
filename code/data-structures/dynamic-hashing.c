/* Dynamic Hashing（動態雜湊）：extendible hashing 與 linear hashing
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined dynamic-hashing.c */
#include <stdio.h>
#include <stdlib.h>

/* ===================== Extendible Hashing ===================== */
#define BITS 6                                 /* hash 值固定 6 個 bit（0～63） */
#define MAXD 6                                 /* global depth 最多 6，directory 最多 64 格 */
#define MAXCAP 4

int CAP = 2;                                   /* 每個 bucket 最多放幾個 key */
int useHigh = 0;                               /* 0：用後 d 個 bit（預設）；1：用前 d 個 bit */

typedef struct {
  int localDepth;                              /* 這個 bucket 裡的 key「共同的 bit 數」 */
  int count;
  int keys[MAXCAP];
} Bucket;

int globalDepth = 1;                           /* directory 用幾個 bit 定址，共 2^globalDepth 格 */
Bucket *dir[1 << MAXD];

int dirIndex(int h) {                          /* hash 值 → directory 的第幾格 */
  if (useHigh) return h >> (BITS - globalDepth);           /* 前 d 個 bit */
  return h & ((1 << globalDepth) - 1);                     /* 後 d 個 bit */
}

/* 第 j 個定址 bit（j = 0 是最先用的那個）：決定分裂後 key 去哪一邊 */
int addrBit(int h, int j) {
  return useHigh ? (h >> (BITS - 1 - j)) & 1 : (h >> j) & 1;
}

/* directory 第 i 格的第 j 個定址 bit：決定分裂後這格改指哪個 bucket */
int entryBit(int i, int j) {
  return useHigh ? (i >> (globalDepth - 1 - j)) & 1 : (i >> j) & 1;
}

Bucket *newBucket(int depth) {
  Bucket *b = malloc(sizeof(Bucket));
  b->localDepth = depth;
  b->count = 0;
  return b;
}

void extInit(void) {
  globalDepth = 1;
  dir[0] = newBucket(1);
  dir[1] = newBucket(1);
}

void doubleDir(void) {                         /* directory 加倍：每個 bucket 被兩倍的格子指到 */
  int n = 1 << globalDepth;
  if (useHigh) {
    for (int i = n - 1; i >= 0; i--) {         /* 前 d bit：第 i 格變成 2i、2i+1 兩格 */
      dir[2 * i + 1] = dir[i];
      dir[2 * i] = dir[i];
    }
  } else {
    for (int i = 0; i < n; i++)                /* 後 d bit：上半部複製一份到下半部 */
      dir[i + n] = dir[i];
  }
  globalDepth++;
}

void splitBucket(Bucket *b) {                  /* 前提：b->localDepth < globalDepth */
  int j = b->localDepth;                       /* 用第 j 個定址 bit 把 key 分成兩邊 */
  Bucket *nb = newBucket(j + 1);
  b->localDepth = j + 1;
  int keep = 0;
  for (int t = 0; t < b->count; t++) {
    int k = b->keys[t];
    if (addrBit(k, j)) nb->keys[nb->count++] = k;
    else b->keys[keep++] = k;
  }
  b->count = keep;
  for (int i = 0; i < (1 << globalDepth); i++) /* 原本指向 b、而且第 j 個 bit 是 1 的格子改指 nb */
    if (dir[i] == b && entryBit(i, j)) dir[i] = nb;
}

int extSearch(int k) {                         /* 找到回傳 1：只看一個 bucket */
  Bucket *b = dir[dirIndex(k)];
  for (int t = 0; t < b->count; t++)
    if (b->keys[t] == k) return 1;
  return 0;
}

int extInsert(int k) {                         /* 成功回傳 1；directory 會超過上限回傳 0 */
  if (extSearch(k)) return 1;                  /* 已經在表裡 */
  while (1) {
    Bucket *b = dir[dirIndex(k)];
    if (b->count < CAP) {                      /* 有空位：直接放 */
      b->keys[b->count++] = k;
      return 1;
    }
    if (b->localDepth == globalDepth) {        /* 只有一格指向 b：先把 directory 加倍 */
      if (globalDepth == MAXD) return 0;
      doubleDir();
    }
    splitBucket(b);                            /* local depth < global depth：分裂 b */
  }                                            /* 分完可能還是全擠在同一邊，回頭再試 */
}

Bucket *buddyOf(int i, Bucket *b) {            /* b 的「兄弟」：最後一個區分 bit 相反的 bucket */
  int j = b->localDepth - 1;
  int flip = useHigh ? 1 << (globalDepth - 1 - j) : 1 << j;
  return dir[i ^ flip];
}

int extDelete(int k) {                         /* 刪除成功回傳 1 */
  int i = dirIndex(k);
  Bucket *b = dir[i];
  int t = 0;
  while (t < b->count && b->keys[t] != k) t++;
  if (t == b->count) return 0;
  b->keys[t] = b->keys[--b->count];
  while (b->localDepth > 1) {                  /* 能合併就合併（這裡規定 local depth 至少 1） */
    Bucket *s = buddyOf(i, b);
    if (s->localDepth != b->localDepth || s->count + b->count > CAP) break;
    for (int u = 0; u < s->count; u++) b->keys[b->count++] = s->keys[u];
    for (int u = 0; u < (1 << globalDepth); u++)
      if (dir[u] == s) dir[u] = b;
    free(s);
    b->localDepth--;
  }
  int canShrink = 1;                           /* 所有 local depth 都 < global depth 才能減半 */
  while (globalDepth > 1 && canShrink) {
    for (int u = 0; u < (1 << globalDepth); u++)
      if (dir[u]->localDepth == globalDepth) canShrink = 0;
    if (!canShrink) break;
    int n = 1 << (globalDepth - 1);
    if (useHigh)
      for (int u = 0; u < n; u++) dir[u] = dir[2 * u];   /* 2u、2u+1 本來就指向同一個 */
    globalDepth--;                             /* 後 d bit：下半部本來就是上半部的複本 */
  }
  return 1;
}

/* ===================== Linear Hashing ===================== */
#define N0 4                                   /* 一開始有 4 個 bucket */
#define MAXB 64
#define MAXK 64

int LCAP = 2;                                  /* 主 bucket 容量，超過的部分放在 overflow chain */
int level = 0, nextSplit = 0, nBuckets = N0;
int lkeys[MAXB][MAXK], lcount[MAXB];

int hLevel(int k, int lv) { return k % (N0 << lv); }       /* h_lv(k) = k mod (N0 · 2^lv) */

int lhAddr(int k) {
  int a = hLevel(k, level);
  if (a < nextSplit) a = hLevel(k, level + 1);             /* 已經分裂過的 bucket：多看一個 bit */
  return a;
}

void lhSplit(void) {                           /* 分裂 split pointer 指的那一個，不一定是溢位的那個 */
  int old = nextSplit, img = nextSplit + (N0 << level);
  int keep = 0;
  for (int t = 0; t < lcount[old]; t++) {
    int k = lkeys[old][t];
    if (hLevel(k, level + 1) == img) lkeys[img][lcount[img]++] = k;
    else lkeys[old][keep++] = k;
  }
  lcount[old] = keep;
  nBuckets++;
  nextSplit++;
  if (nextSplit == (N0 << level)) {            /* 這一輪全部分裂完：level 加 1，指標回到 0 */
    level++;
    nextSplit = 0;
  }
}

int lhSearch(int k) {
  int a = lhAddr(k);
  for (int t = 0; t < lcount[a]; t++)
    if (lkeys[a][t] == k) return 1;
  return 0;
}

void lhInsert(int k) {
  if (lhSearch(k)) return;
  int a = lhAddr(k);
  int overflow = lcount[a] >= LCAP;            /* 主 bucket 已滿：這個 key 進 overflow chain */
  lkeys[a][lcount[a]++] = k;
  if (overflow && nBuckets < MAXB) lhSplit();  /* 觸發一次分裂 */
}

/* ===================== 測試 ===================== */
static void bin(int h, char *s) {
  for (int j = 0; j < BITS; j++) s[j] = (h >> (BITS - 1 - j)) & 1 ? '1' : '0';
  s[BITS] = '\0';
}

void extPrint(void) {
  char s[BITS + 1];
  printf("  global depth = %d\n", globalDepth);
  for (int i = 0; i < (1 << globalDepth); i++) {
    int first = 1;                             /* 每個 bucket 只在第一個指到它的格子印內容 */
    for (int u = 0; u < i; u++) if (dir[u] == dir[i]) first = 0;
    printf("  dir[%2d] -> L=%d {", i, dir[i]->localDepth);
    for (int t = 0; t < dir[i]->count; t++) { bin(dir[i]->keys[t], s); printf(" %d(%s)", dir[i]->keys[t], s); }
    printf(" }%s\n", first ? "" : "  (同上)");
  }
}

int extCheck(void) {                           /* 不變量：指向 bucket b 的格子恰有 2^(D-L) 個，key 都找得到 */
  int nb = 0;
  for (int i = 0; i < (1 << globalDepth); i++) {
    Bucket *b = dir[i];
    int cnt = 0, first = 1;
    for (int u = 0; u < (1 << globalDepth); u++) if (dir[u] == b) { cnt++; if (u < i) first = 0; }
    if (cnt != 1 << (globalDepth - b->localDepth)) return -1;
    for (int t = 0; t < b->count; t++) if (dirIndex(b->keys[t]) != i && dir[dirIndex(b->keys[t])] != b) return -1;
    if (first) nb++;
  }
  return nb;                                   /* 回傳 bucket 數 */
}

void extFree(void) {
  for (int i = 0; i < (1 << globalDepth); i++) {
    int first = 1;
    for (int u = 0; u < i; u++) if (dir[u] == dir[i]) first = 0;
    if (first) free(dir[i]);
  }
}

void extRun(const char *name, int cap, int high, const int *ks, int n) {
  CAP = cap; useHigh = high;
  extInit();
  printf("== %s (CAP=%d, %s bits) ==\n", name, cap, high ? "high" : "low");
  for (int i = 0; i < n; i++) {
    int ok = extInsert(ks[i]);
    printf("insert %d%s -> D=%d buckets=%d\n", ks[i], ok ? "" : " FAIL", globalDepth, extCheck());
  }
  extPrint();
  for (int i = 0; i < n; i++) if (!extSearch(ks[i])) printf("  MISSING %d\n", ks[i]);
}

void lhPrint(void) {
  printf("  level=%d next=%d buckets=%d\n", level, nextSplit, nBuckets);
  for (int a = 0; a < nBuckets; a++) {
    printf("  B%-2d:", a);
    for (int t = 0; t < lcount[a]; t++) printf(" %s%d", t == LCAP ? "| " : "", lkeys[a][t]);
    printf("\n");
  }
}

void lhRun(const char *name, int cap, const int *ks, int n) {
  LCAP = cap; level = 0; nextSplit = 0; nBuckets = N0;
  for (int a = 0; a < MAXB; a++) lcount[a] = 0;
  printf("== linear %s (CAP=%d) ==\n", name, cap);
  for (int i = 0; i < n; i++) {
    lhInsert(ks[i]);
    printf("insert %d -> level=%d next=%d buckets=%d\n", ks[i], level, nextSplit, nBuckets);
  }
  lhPrint();
  for (int i = 0; i < n; i++) if (!lhSearch(ks[i])) printf("  MISSING %d\n", ks[i]);
}

int main(int argc, char **argv) {
  /* 頁面的例子：CAP = 2，後 d 個 bit */
  int page[] = {44, 9, 22, 6, 13, 61, 28};
  extRun("page", 2, 0, page, 7);
  int del[] = {13, 61};
  for (int i = 0; i < 2; i++) {
    extDelete(del[i]);
    printf("delete %d -> D=%d buckets=%d\n", del[i], globalDepth, extCheck());
  }
  extPrint();
  extFree();
  extRun("page-high", 2, 1, page, 7);
  extFree();

  /* 指令列：./a.out ext <cap> <high> k1 k2 ...  或  ./a.out lin <cap> k1 k2 ... */
  if (argc >= 4 && argv[1][0] == 'e') {
    int ks[64], n = 0;
    for (int i = 4; i < argc && n < 64; i++) ks[n++] = atoi(argv[i]);
    extRun("cli", atoi(argv[2]), atoi(argv[3]), ks, n);
    extFree();
  } else if (argc >= 3 && argv[1][0] == 'l') {
    int ks[64], n = 0;
    for (int i = 3; i < argc && n < 64; i++) ks[n++] = atoi(argv[i]);
    lhRun("cli", atoi(argv[2]), ks, n);
  } else {
    int lin[] = {8, 13, 5, 21, 30, 17, 2, 34, 11, 19};
    lhRun("page", 2, lin, 10);
  }
  return 0;
}
