/* RAID：parity（XOR）、重建、小寫入、各等級的配置、RAID 6 的 P+Q、0+1 與 1+0、MTTDL
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined raid.c -o raid */
#include <stdio.h>

#define MAXD 8
typedef unsigned char Block;             /* 示範用：一個 block 只有 4 bits（0～15） */

enum { RAID0, RAID1, RAID4, RAID5, RAID6, RAID10 };

/* 印出 4 bits，例如 11 → 1011 */
void printBits(Block b) {
  for (int i = 3; i >= 0; i--) putchar((b >> i) & 1 ? '1' : '0');
}

/* parity = 同一個 stripe 所有資料 block 的 XOR */
Block parityOf(const Block data[], int k) {
  Block p = 0;
  for (int i = 0; i < k; i++) p ^= data[i];
  return p;
}

/* 一個 block 遺失：把同一 stripe 其他所有 block（含 parity）XOR 起來就是它 */
Block rebuild(const Block stripe[], int n, int lost) {
  Block x = 0;
  for (int i = 0; i < n; i++)
    if (i != lost) x ^= stripe[i];
  return x;
}

/* 小寫入（read-modify-write）：只改一個資料 block，不必讀整個 stripe */
int smallWrite(Block *data, Block *parity, Block newData) {
  int io = 0;
  Block oldData = *data;     io++;       /* 1. 讀舊資料 */
  Block oldParity = *parity; io++;       /* 2. 讀舊 parity */
  Block newParity = oldParity ^ oldData ^ newData;   /* 3. 算新 parity（不用 I/O） */
  *data = newData;           io++;       /* 4. 寫新資料 */
  *parity = newParity;       io++;       /* 5. 寫新 parity */
  return io;                             /* 4 次 I/O，牽涉 2 顆磁碟 */
}

/* parity 放在哪顆磁碟：RAID 4 固定最後一顆，RAID 5／6 每個 stripe 往前輪一顆 */
int parityDisk(int level, int s, int n) {
  if (level == RAID4) return n - 1;
  return (n - 1) - s % n;
}

/* RAID 6 的 Q 放在 P 的下一顆（超過最後一顆就繞回第 0 顆） */
int qDisk(int s, int n) {
  return (parityDisk(RAID6, s, n) + 1) % n;
}

/* 第 b 個資料 block 放在第幾個 stripe、哪顆磁碟（有鏡像的回傳第一份） */
void locate(int level, int n, int b, int *stripe, int *disk) {
  int k;                                   /* 每個 stripe 有幾個資料 block */
  if (level == RAID0) k = n;
  else if (level == RAID1) k = 1;
  else if (level == RAID10) k = n / 2;
  else if (level == RAID6) k = n - 2;
  else k = n - 1;                          /* RAID 4、5 */
  *stripe = b / k;
  int j = b % k;                           /* 它是這個 stripe 的第幾個資料 block */
  if (level == RAID0) { *disk = j; return; }
  if (level == RAID1) { *disk = 0; return; }      /* 每顆都有一份 */
  if (level == RAID10) { *disk = 2 * j; return; } /* 鏡像組 j 的第一顆 */
  int p = parityDisk(level, *stripe, n);
  int q = level == RAID6 ? qDisk(*stripe, n) : -1;
  for (int d = 0; d < n; d++) {            /* 依序跳過 parity（和 Q）那幾顆 */
    if (d == p || d == q) continue;
    if (j-- == 0) { *disk = d; return; }
  }
}

/* 鏡像：壞掉的磁碟 d 從同一組裡還活著的另一顆複製；-1 表示整組都壞了 */
int mirrorSource(int level, int n, int d, const int failed[]) {
  if (level == RAID10) return failed[d ^ 1] ? -1 : (d ^ 1);   /* 一組只有兩顆 */
  for (int i = 1; i < n; i++)                                 /* RAID 1：任一份都行 */
    if (!failed[(d + i) % n]) return (d + i) % n;
  return -1;
}

/* 可用容量佔總容量的比例 */
double usableRatio(int level, int n) {
  switch (level) {
    case RAID0: return 1.0;
    case RAID1: return 1.0 / n;
    case RAID10: return 0.5;
    case RAID6: return (double)(n - 2) / n;
    default: return (double)(n - 1) / n;   /* RAID 4、5 */
  }
}

/* 「不管壞哪幾顆都保證不掉資料」的最多故障數 */
int tolerate(int level, int n) {
  switch (level) {
    case RAID0: return 0;
    case RAID1: return n - 1;
    case RAID6: return 2;
    default: return 1;                     /* RAID 4、5、1+0 */
  }
}

/* RAID 1+0：磁碟 (0,1)、(2,3)… 各是一組鏡像，再把各組 stripe 起來
   只要沒有任何一組兩顆都壞，資料就還在 */
int survives10(int n, const int failed[]) {
  for (int d = 0; d < n; d += 2)
    if (failed[d] && failed[d + 1]) return 0;
  return 1;
}

/* RAID 0+1：前一半、後一半各做一組 RAID 0，兩組互為鏡像
   一組只要壞一顆就整組不能用，所以至少要有一組完全沒壞 */
int survives01(int n, const int failed[]) {
  int bad0 = 0, bad1 = 0;
  for (int d = 0; d < n / 2; d++) bad0 |= failed[d];
  for (int d = n / 2; d < n; d++) bad1 |= failed[d];
  return !bad0 || !bad1;
}

/* GF(2^4) 乘法（模 x^4 + x + 1）：RAID 6 的 Q 用的不是普通乘法 */
Block gfMul(Block a, Block b) {
  Block r = 0;
  while (b) {
    if (b & 1) r ^= a;                     /* 加法就是 XOR */
    b >>= 1;
    a = (Block)(a << 1);
    if (a & 0x10) a ^= 0x13;               /* 超過 4 bits 就減掉（XOR）模數 */
  }
  return r;
}

/* GF(2^4) 的反元素：16 個元素直接找 */
Block gfInv(Block a) {
  for (Block b = 1; b < 16; b++)
    if (gfMul(a, b) == 1) return b;
  return 0;
}

/* Q = g^0·D0 ⊕ g^1·D1 ⊕ g^2·D2 ⊕ …（g = 2）：每個資料 block 乘上不同的係數 */
Block qOf(const Block data[], int k) {
  Block q = 0, g = 1;
  for (int i = 0; i < k; i++) {
    q ^= gfMul(g, data[i]);
    g = gfMul(g, 2);
  }
  return q;
}

/* RAID 6 小寫入：資料、P、Q 各讀一次、寫一次，共 6 次 I/O */
int smallWrite6(Block *data, Block *p, Block *q, int j, Block newData) {
  int io = 0;
  Block oldData = *data; io++;             /* 讀舊資料、舊 P、舊 Q */
  Block oldP = *p;       io++;
  Block oldQ = *q;       io++;
  Block delta = oldData ^ newData;         /* 資料改了哪些位元 */
  Block g = 1;
  for (int i = 0; i < j; i++) g = gfMul(g, 2);   /* 第 j 個資料 block 的係數 g^j */
  *data = newData;              io++;
  *p = oldP ^ delta;            io++;
  *q = oldQ ^ gfMul(g, delta);  io++;
  return io;
}

/* RAID 6：資料 x 和 P 一起壞了，只剩 Q 可用 */
Block rebuildWithQ(const Block data[], int k, int x, Block Q) {
  Block rest = Q, g = 1, gx = 1;
  for (int i = 0; i < k; i++) {
    if (i == x) gx = g;
    else rest ^= gfMul(g, data[i]);        /* 扣掉其他資料的貢獻，剩 gx·Dx */
    g = gfMul(g, 2);
  }
  return gfMul(rest, gfInv(gx));
}

/* RAID 6：兩個資料 block x、y 同時遺失，用 P、Q 兩個方程式解兩個未知數 */
void rebuildTwo(Block data[], int k, int x, int y, Block P, Block Q) {
  Block px = P, qx = Q, gx = 1, gy = 1, g = 1;
  for (int i = 0; i < k; i++) {
    if (i == x) gx = g;
    else if (i == y) gy = g;
    else { px ^= data[i]; qx ^= gfMul(g, data[i]); }
    g = gfMul(g, 2);
  }
  /* px = Dx ⊕ Dy，qx = gx·Dx ⊕ gy·Dy → Dx = (qx ⊕ gy·px) / (gx ⊕ gy) */
  data[x] = gfMul(qx ^ gfMul(gy, px), gfInv(gx ^ gy));
  data[y] = px ^ data[x];
}

/* n 顆磁碟裡「任何一顆」壞掉的平均時間 */
double arrayMttf(double mttf, int n) {
  return mttf / n;
}

/* 兩顆鏡像：一顆壞了、修好（MTTR）之前另一顆也壞，才會掉資料 */
double mirrorMttdl(double mttf, double mttr) {
  return mttf * mttf / (2 * mttr);
}

/* RAID 5（n 顆）：任一顆壞了之後，修好之前其餘 n − 1 顆再壞一顆就掉資料 */
double raid5Mttdl(double mttf, double mttr, int n) {
  return mttf * mttf / (n * (n - 1) * mttr);
}

static int fails = 0;
static void expect(int ok, const char *what) {
  if (!ok) { fails++; printf("  [錯] %s\n", what); }
}

int main(void) {
  /* 1. parity 與重建 */
  Block st[4] = { 11, 6, 12, 0 };          /* 1011 0110 1100 + parity */
  st[3] = parityOf(st, 3);
  printf("parity = "); printBits(st[3]); printf("\n");
  expect(st[3] == 1, "1011^0110^1100 = 0001");
  for (int lost = 0; lost < 4; lost++) {
    Block keep = st[lost];
    expect(rebuild(st, 4, lost) == keep, "rebuild");
  }

  /* 2. 小寫入：新 parity 要等於整個 stripe 重算的結果 */
  Block d1 = st[1], p = st[3];
  int io = smallWrite(&d1, &p, 10);
  Block chk[3] = { st[0], 10, st[2] };
  printf("small write: io=%d new parity=", io); printBits(p); printf("\n");
  expect(io == 4 && p == parityOf(chk, 3), "small write parity");

  /* 3. 配置：RAID 5 四顆，parity 依序在 Disk 3、2、1、0 */
  for (int s = 0; s < 4; s++) printf("RAID5 stripe %d parity on disk %d\n", s, parityDisk(RAID5, s, 4));
  int sNo, dNo;
  locate(RAID5, 4, 4, &sNo, &dNo);
  printf("RAID5 n=4 block 4 -> stripe %d disk %d\n", sNo, dNo);
  expect(sNo == 1 && dNo == 1, "RAID5 block 4");
  locate(RAID5, 4, 5, &sNo, &dNo);
  expect(sNo == 1 && dNo == 3, "RAID5 block 5 skips parity disk 2");
  locate(RAID6, 5, 4, &sNo, &dNo);
  printf("RAID6 n=5 block 4 -> stripe %d disk %d (P %d, Q %d)\n", sNo, dNo, parityDisk(RAID6, 1, 5), qDisk(1, 5));
  locate(RAID10, 6, 4, &sNo, &dNo);
  printf("RAID10 n=6 block 4 -> stripe %d disk %d/%d\n", sNo, dNo, dNo + 1);

  /* 4. 容量與容忍數 */
  printf("RAID5 4x1TB usable %.0f TB, tolerate %d\n", 4 * usableRatio(RAID5, 4), tolerate(RAID5, 4));
  printf("RAID6 6x2TB usable %.0f TB, tolerate %d\n", 12 * usableRatio(RAID6, 6), tolerate(RAID6, 6));

  /* 5. 兩顆故障：0+1 與 1+0 各有幾種壞法還活著 */
  for (int n = 4; n <= 8; n += 4) {
    int ok10 = 0, ok01 = 0, total = 0;
    for (int a = 0; a < n; a++)
      for (int b = a + 1; b < n; b++) {
        int f[MAXD] = { 0 };
        f[a] = f[b] = 1;
        total++;
        ok10 += survives10(n, f);
        ok01 += survives01(n, f);
      }
    printf("n=%d two failures: 1+0 survives %d/%d, 0+1 survives %d/%d\n", n, ok10, total, ok01, total);
  }
  {
    int f[MAXD] = { 1, 1, 1, 1, 0, 0, 0, 0 };   /* 0+1、8 顆：壞的全在同一組 */
    expect(survives01(8, f), "0+1 one whole set failed");
    int g2[MAXD] = { 1, 0, 1, 0, 1, 0, 1, 0 };  /* 1+0、8 顆：每組各壞一顆 */
    expect(survives10(8, g2), "1+0 one per pair");
  }
  {
    int f[MAXD] = { 0, 1, 0, 0 };
    expect(mirrorSource(RAID10, 4, 1, f) == 0, "mirror partner");
    int g3[MAXD] = { 1, 1, 0 };
    expect(mirrorSource(RAID1, 3, 0, g3) == 2, "RAID1 any copy");
  }

  /* 6. RAID 6：Q、小寫入、兩顆遺失的重建（全部組合都試） */
  Block dd[3] = { 11, 6, 12 };
  Block P = parityOf(dd, 3), Q = qOf(dd, 3);
  printf("RAID6 P="); printBits(P); printf(" Q="); printBits(Q); printf("\n");
  int bad6 = 0;
  for (int x = 0; x < 3; x++)
    for (int y = x + 1; y < 3; y++) {
      Block t[3] = { dd[0], dd[1], dd[2] };
      t[x] = t[y] = 0;
      rebuildTwo(t, 3, x, y, P, Q);
      bad6 += t[0] != dd[0] || t[1] != dd[1] || t[2] != dd[2];
    }
  for (int x = 0; x < 3; x++) bad6 += rebuildWithQ(dd, 3, x, Q) != dd[x];
  expect(bad6 == 0, "RAID6 rebuild");
  {
    Block e[3] = { 11, 6, 12 }, pp = P, qq = Q;
    int io6 = smallWrite6(&e[2], &pp, &qq, 2, 5);
    expect(io6 == 6 && pp == parityOf(e, 3) && qq == qOf(e, 3), "RAID6 small write");
  }
  /* 每一種 4-bit 資料組合都試一次兩顆重建 */
  for (int a = 0; a < 16; a++)
    for (int b = 0; b < 16; b++)
      for (int c = 0; c < 16; c++) {
        Block v[3] = { (Block)a, (Block)b, (Block)c }, t[3] = { 0, 0, (Block)c };
        rebuildTwo(t, 3, 0, 1, parityOf(v, 3), qOf(v, 3));
        if (t[0] != a || t[1] != b) bad6++;
      }
  expect(bad6 == 0, "RAID6 exhaustive");

  /* 7. 可靠度 */
  printf("100 disks MTTF 100000h -> array %.0f h (%.1f days)\n", arrayMttf(100000, 100), arrayMttf(100000, 100) / 24);
  double m = mirrorMttdl(100000, 10);
  printf("mirror MTTDL = %.3g h = %.0f years\n", m, m / 8760);
  double r5 = raid5Mttdl(100000, 10, 5);
  printf("RAID5 n=5 MTTDL = %.3g h = %.0f years\n", r5, r5 / 8760);

  printf(fails ? "FAILED %d\n" : "all ok\n", fails);
  return fails != 0;
}
