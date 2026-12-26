/* Cache Coherence 快取一致性：snooping（MSI／MESI／MOESI／Dragon）、directory、
   false sharing 判斷、sequential consistency 窮舉
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined cache-coherence.c */
#include <stdio.h>
#include <string.h>

#define MAXP 4
typedef enum { I, S, E, O, M, SM } State;           /* Dragon 的 Sc 用 S 表示 */
static const char *NAME[] = { "I", "S", "E", "O", "M", "Sm" };
typedef enum { MSI, MESI, MOESI, DRAGON } Protocol;

State st[MAXP];                 /* 每個快取裡「這一個 block」的狀態 */
int nproc = 3;
Protocol proto = MSI;
int busTx, invals, flushes, c2c, updates;            /* bus 交易、作廢、寫回記憶體、快取提供資料、更新 */
int supplier;                   /* 這次資料由哪個快取提供，-1 = 記憶體 */

int othersHave(int p) {
  for (int q = 0; q < nproc; q++) if (q != p && st[q] != I) return 1;
  return 0;
}

/* ---------- 監聽端：看到別人送出 BusRd（要讀） ---------- */
void snoopBusRd(int p) {
  for (int q = 0; q < nproc; q++) {
    if (q == p) continue;
    switch (st[q]) {
      case M:                                         /* 最新值只在我這裡 */
        supplier = q; c2c++;
        if (proto == MOESI) st[q] = O;                /* 不寫回，改當擁有者 */
        else if (proto == DRAGON) st[q] = SM;
        else { flushes++; st[q] = S; }                /* MSI／MESI：flush 寫回並降成 S */
        break;
      case O: case SM:                                /* 擁有者繼續負責提供資料 */
        supplier = q; c2c++;
        break;
      case E:                                         /* 乾淨，記憶體提供即可 */
        st[q] = S;
        break;
      default:                                        /* S、I：不用動 */
        break;
    }
  }
}

/* ---------- 監聽端：看到別人送出 BusRdX／BusUpgr（要寫） ---------- */
void snoopInvalidate(int p, int needData) {
  for (int q = 0; q < nproc; q++) {
    if (q == p || st[q] == I) continue;
    if (needData && (st[q] == M || st[q] == O)) {     /* BusRdX：擁有者把最新值交出去 */
      supplier = q; c2c++;
      if (proto != MOESI) flushes++;                  /* MSI／MESI 同時寫回記憶體 */
    }
    st[q] = I;                                        /* 其他副本全部作廢 */
    invals++;
  }
}

/* ---------- 請求端：自己的處理器讀（PrRd） ---------- */
void prRead(int p) {
  supplier = -1;
  if (st[p] != I) return;                             /* S、E、O、M、Sm 都是 read hit */
  busTx++;                                            /* read miss：送出 BusRd */
  int shared = othersHave(p);                         /* 其他快取拉起 shared 訊號線 */
  snoopBusRd(p);
  st[p] = (proto != MSI && !shared) ? E : S;          /* 沒人有副本就拿 E（MSI 沒有 E） */
}

/* ---------- 請求端：自己的處理器寫（PrWr），write-invalidate ---------- */
void prWrite(int p) {
  supplier = -1;
  if (st[p] == M) return;                             /* write hit，不必通知別人 */
  if (st[p] == E) { st[p] = M; return; }              /* 獨占：悄悄升成 M，不上 bus */
  busTx++;                                            /* I：BusRdX；S、O：BusUpgr */
  snoopInvalidate(p, st[p] == I);                     /* 只有 I 需要對方送資料 */
  st[p] = M;
}

/* ---------- 請求端：Dragon（write-update）的寫入 ---------- */
void dragonWrite(int p) {
  supplier = -1;
  if (st[p] == I) {                                   /* write miss：先用 BusRd 讀進來 */
    busTx++;
    int shared = othersHave(p);
    snoopBusRd(p);
    st[p] = shared ? S : E;
  }
  if (st[p] == E || st[p] == M) { st[p] = M; return; } /* 只有自己有：直接寫，不上 bus */
  busTx++;                                            /* Sc／Sm：廣播 BusUpd，把新值送出去 */
  for (int q = 0; q < nproc; q++) {
    if (q == p || st[q] == I) continue;
    if (st[q] == SM) st[q] = S;                       /* 原本的擁有者讓位成 Sc */
    updates++;                                        /* 其他副本直接改成新值，不作廢 */
  }
  st[p] = othersHave(p) ? SM : M;                     /* 寫的人成為新的擁有者 */
}

void access(int p, int isWrite) {
  if (!isWrite) prRead(p);
  else if (proto == DRAGON) dragonWrite(p);
  else prWrite(p);
}

/* 記憶體裡的值是不是最新：只要有 M、O、Sm 就不是 */
int memoryFresh(void) {
  for (int q = 0; q < nproc; q++) if (st[q] == M || st[q] == O || st[q] == SM) return 0;
  return 1;
}

void runTrace(const char *title, Protocol pr, int n, const char *ops) {
  proto = pr; nproc = n;
  for (int q = 0; q < MAXP; q++) st[q] = I;
  busTx = invals = flushes = c2c = updates = 0;
  printf("%s\n", title);
  for (const char *s = ops; *s; ) {                   /* 格式："0R 1W 2R" */
    int p = s[0] - '0', w = (s[1] == 'W');
    int tx0 = busTx;
    access(p, w);
    printf("  P%d %c :", p, w ? 'W' : 'R');
    for (int q = 0; q < nproc; q++) printf(" %-2s", NAME[st[q]]);
    if (busTx == tx0) printf("  bus+0  src=-\n");
    else if (supplier < 0) printf("  bus+%d  src=mem\n", busTx - tx0);
    else printf("  bus+%d  src=P%d\n", busTx - tx0, supplier);
    s += 2;
    while (*s == ' ') s++;
  }
  printf("  bus=%d inval=%d flush=%d c2c=%d update=%d memFresh=%d\n\n",
         busTx, invals, flushes, c2c, updates, memoryFresh());
}

/* ===================== Directory ===================== */
typedef enum { UNCACHED, SHARED, EXCL } DirState;
DirState dState;
unsigned presence;              /* 第 i 個 bit = 1：處理器 i 有副本 */
int msgs;                       /* 網路上的訊息數 */

int popcount(unsigned x) { int c = 0; while (x) { c += x & 1u; x >>= 1; } return c; }

/* 讀 miss：請求 → home；若有擁有者，home 向它要資料（擁有者寫回 home）再回覆 */
void dirRead(int p) {
  if (presence >> p & 1u) return;                     /* 自己已有副本：hit */
  msgs++;                                             /* read miss 請求 → home */
  if (dState == EXCL) msgs += 2;                      /* fetch → 擁有者，擁有者寫回 → home */
  msgs++;                                             /* data reply → 請求者 */
  presence |= 1u << p;
  dState = SHARED;
}

/* 寫：請求 → home；home 只送 invalidate 給 presence bit 為 1 的其他處理器，各回一個 ack */
void dirWrite(int p) {
  if (dState == EXCL && presence == (1u << p)) return; /* 自己已獨占：hit */
  msgs++;                                             /* write miss／upgrade 請求 → home */
  unsigned others = presence & ~(1u << p);
  if (dState == EXCL) msgs += 2;                      /* fetch/invalidate → 擁有者，擁有者交回資料 */
  else msgs += 2 * popcount(others);                  /* 每個共享者：invalidate + ack */
  msgs++;                                             /* data／grant reply → 請求者 */
  presence = 1u << p;
  dState = EXCL;
}

/* 目錄的儲存成本：每個 block 要 n 個 presence bit + 狀態位元，相對於資料位元的比例 */
double dirOverhead(int nprocs, int blockBytes, int stateBits) {
  return (double)(nprocs + stateBits) / (blockBytes * 8);
}

/* ===================== False sharing 判斷 ===================== */
unsigned blockOf(unsigned addr, unsigned blockBytes) { return addr / blockBytes; }

/* 兩個不同位址的變數，被兩個處理器分別寫入時會不會 false sharing */
int falseSharing(unsigned a, unsigned b, unsigned blockBytes) {
  return a != b && blockOf(a, blockBytes) == blockOf(b, blockBytes);
}

/* ===================== Sequential consistency 窮舉 ===================== */
/* 每個處理器兩條：先 store 自己的變數 = 1，再 load 下一個處理器的變數 */
int scSeen[8];
void scExplore(int pc[], int n, int mem[], int reg[]) {
  int done = 1;
  for (int i = 0; i < n; i++) {
    if (pc[i] == 2) continue;
    done = 0;
    int saved = reg[i];
    if (pc[i] == 0) mem[i] = 1;                       /* ST 自己的變數 */
    else reg[i] = mem[(i + 1) % n];                   /* LD 下一個人的變數 */
    pc[i]++;
    scExplore(pc, n, mem, reg);
    pc[i]--;
    if (pc[i] == 0) mem[i] = 0; else reg[i] = saved;  /* 還原，換別人先走 */
  }
  if (done) {
    int key = 0;
    for (int i = 0; i < n; i++) key |= reg[i] << i;
    scSeen[key] = 1;
  }
}

int main(void) {
  /* 頁面上的追蹤例：三核心 P0 R、P1 R、P0 W、P2 R、P1 W、P0 R */
  const char *ex = "0R 1R 0W 2R 1W 0R";
  runTrace("MSI", MSI, 3, ex);
  runTrace("MESI", MESI, 3, ex);
  runTrace("MOESI", MOESI, 3, ex);
  runTrace("Dragon", DRAGON, 3, ex);
  /* 私有資料先讀後寫 */
  runTrace("MSI private", MSI, 2, "0R 0W 0R 0W");
  runTrace("MESI private", MESI, 2, "0R 0W 0R 0W");
  /* 生產者／消費者：invalidate vs update */
  runTrace("MSI prodcons", MSI, 2, "1R 0W 1R 0W 1R 0W 1R");
  runTrace("Dragon prodcons", DRAGON, 2, "1R 0W 1R 0W 1R 0W 1R");
  /* 同一核心連續寫：update 的壞情況 */
  runTrace("MESI writes", MESI, 2, "0R 1R 0W 0W 0W 0W");
  runTrace("Dragon writes", DRAGON, 2, "0R 1R 0W 0W 0W 0W");
  /* 題目用 */
  runTrace("Q MSI", MSI, 3, "0R 1W 2R 0W 1R");
  runTrace("Q MESI", MESI, 3, "0R 1W 2R 0W 1R");
  runTrace("Q MOESI", MOESI, 3, "0R 1W 2R 0W 1R");
  runTrace("Q2 MSI", MSI, 2, "0R 0W 1R 1W 0R");
  runTrace("Q2 MESI", MESI, 2, "0R 0W 1R 1W 0R");
  runTrace("Q3 MOESI", MOESI, 3, "0W 1R 2R 1W 0R");
  runTrace("Q3 MESI", MESI, 3, "0W 1R 2R 1W 0R");

  /* directory：4 個處理器，P0 R、P1 R、P2 R、P3 W、P0 R */
  dState = UNCACHED; presence = 0; msgs = 0;
  int seq[][2] = { {0, 0}, {1, 0}, {2, 0}, {3, 1}, {0, 0} };
  for (int k = 0; k < 5; k++) {
    int m0 = msgs;
    if (seq[k][1]) dirWrite(seq[k][0]); else dirRead(seq[k][0]);
    printf("dir P%d %c : +%d msgs, presence=0x%X state=%d\n", seq[k][0], seq[k][1] ? 'W' : 'R', msgs - m0, presence, dState);
  }
  printf("dir total msgs = %d\n", msgs);
  printf("overhead 64p/64B = %.4f, 256p/64B = %.4f, 16p/32B = %.4f\n",
         dirOverhead(64, 64, 2), dirOverhead(256, 64, 2), dirOverhead(16, 32, 2));

  /* false sharing：ntu 型位址判斷 */
  printf("fs 0x1000/0x1004 64B: %d, 0x1000/0x1040: %d, 0xA970/0xA960 32B: %d, 16B: %d\n",
         falseSharing(0x1000, 0x1004, 64), falseSharing(0x1000, 0x1040, 64),
         falseSharing(0xA970, 0xA960, 32), falseSharing(0xA970, 0xA960, 16));

  /* SC：3 個處理器，列出可能的 (R0, R1, R2) */
  int pc[3] = { 0, 0, 0 }, mem[3] = { 0, 0, 0 }, reg[3] = { 0, 0, 0 };
  memset(scSeen, 0, sizeof scSeen);
  scExplore(pc, 3, mem, reg);
  printf("SC outcomes (R0 R1 R2):");
  for (int k = 0; k < 8; k++) if (scSeen[k]) printf(" %d%d%d", k & 1, k >> 1 & 1, k >> 2 & 1);
  printf("\n");
  return 0;
}
