/* Security（安全）主題的完整程式：只用來編譯驗證，頁面片段從這裡原封不動取出。
   1. 用陣列模擬 stack frame，觀察 strcpy 溢位、canary 偵測（不寫真正有漏洞的程式）
   2. RSA 小數字：產生金鑰、加密解密、簽章驗證
   3. 加 salt 的密碼雜湊（玩具雜湊函數，只示範流程，不可用在真正的系統）
   gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined security.c */
#include <stdio.h>
#include <string.h>

/* ===================== 1. 模擬 stack frame ===================== */
#define BUF_SIZE 8
#define CANARY   0x5A3C9E17u   /* 每次執行隨機產生；這裡固定方便驗證 */
#define SAVED_FP 0xBFFFF6F8u   /* 呼叫者（main）的 frame pointer */
#define RET_ADDR 0x08048456u   /* 回到 main 的下一條指令 */
#define ARG_PTR  0xBFFFF820u   /* 參數 str 指向的位址 */
#define MAXF     24
enum { RET_OK, FP_BROKEN, HIJACKED, SMASHED };

typedef struct {
  unsigned char mem[MAXF];   /* mem[0] 是低位址：buffer 從這裡開始往高位址寫 */
  int useCanary;
  int canaryOff, fpOff, retOff, argOff, top;
} Frame;

static void putWord(unsigned char *p, unsigned v) {      /* little-endian：低位元組放低位址 */
  for (int k = 0; k < 4; k++) p[k] = (unsigned char)(v >> (8 * k));
}
static unsigned getWord(const unsigned char *p) {
  return (unsigned)p[0] | (unsigned)p[1] << 8 | (unsigned)p[2] << 16 | (unsigned)p[3] << 24;
}

/* 呼叫 vulnerable(str) 時的 stack frame（低位址 → 高位址）：
   buffer[8] | canary（有開保護才有） | saved fp | return address | 參數 str */
void pushFrame(Frame *f, int useCanary) {
  int off = BUF_SIZE;
  memset(f->mem, 0xCC, sizeof f->mem);       /* buffer 裡原本是殘留的垃圾值 */
  f->useCanary = useCanary;
  f->canaryOff = -1;
  if (useCanary) { f->canaryOff = off; putWord(f->mem + off, CANARY); off += 4; }
  f->fpOff = off;  putWord(f->mem + off, SAVED_FP); off += 4;
  f->retOff = off; putWord(f->mem + off, RET_ADDR); off += 4;
  f->argOff = off; putWord(f->mem + off, ARG_PTR);  off += 4;
  f->top = off;
}

/* strcpy(buffer, str)：一直複製到 '\0'（含），完全不看 buffer 有多大 */
int copyUnsafe(Frame *f, const char *str) {
  int i = 0;
  for (;;) {
    if (i >= f->top) return -1;              /* 超出模擬範圍（真的程式會繼續往上蓋） */
    f->mem[i] = (unsigned char)str[i];       /* 第 i 個 byte 寫到 buffer 起點 + i */
    if (str[i] == '\0') return i + 1;        /* 連 '\0' 共寫了 i + 1 個 byte */
    i++;
  }
}

/* 有長度檢查的版本：最多寫 BUF_SIZE − 1 個字元，最後一定補 '\0'（像 snprintf） */
int copyBounded(Frame *f, const char *str) {
  int i = 0;
  while (i < BUF_SIZE - 1 && str[i] != '\0') {
    f->mem[i] = (unsigned char)str[i];
    i++;
  }
  f->mem[i] = '\0';                          /* 超過的部分直接截掉 */
  return i + 1;
}

/* epilogue：return 前先檢查 canary，再取出 return address 跳回去 */
int returnFrom(const Frame *f, unsigned *jumpTo) {
  if (f->useCanary && getWord(f->mem + f->canaryOff) != CANARY)
    return SMASHED;                          /* __stack_chk_fail：直接終止程式 */
  *jumpTo = getWord(f->mem + f->retOff);
  if (*jumpTo != RET_ADDR) return HIJACKED;  /* 跳到攻擊者寫進去的位址 */
  if (getWord(f->mem + f->fpOff) != SAVED_FP) return FP_BROKEN;  /* 回得去，但呼叫者的 frame 壞了 */
  return RET_OK;
}

/* ===================== 2. RSA（小數字示範） ===================== */
/* 平方乘法：算 b^e mod m（詳細推導見離散數學的同餘頁） */
long modPow(long b, long e, long m) {
  long r = 1;
  b %= m;
  while (e > 0) {
    if (e & 1) r = r * b % m;                /* 這個 bit 是 1：乘進答案 */
    b = b * b % m;                           /* 底數平方 */
    e >>= 1;
  }
  return r;
}

/* 擴展歐幾里得求 e 在 mod phi 下的反元素；不互質時回傳 -1 */
long modInverse(long e, long phi) {
  long r0 = phi, r1 = e % phi, t0 = 0, t1 = 1;
  while (r1 != 0) {
    long q = r0 / r1, tmp;
    tmp = r0 - q * r1; r0 = r1; r1 = tmp;
    tmp = t0 - q * t1; t0 = t1; t1 = tmp;
  }
  if (r0 != 1) return -1;                    /* gcd(e, phi) ≠ 1，e 不能用 */
  return (t0 % phi + phi) % phi;
}

typedef struct { long n, e; } PublicKey;     /* 公開給所有人 */
typedef struct { long n, d; } PrivateKey;    /* 只有本人知道 */

/* 產生金鑰：n = pq、phi = (p−1)(q−1)、d = e^(−1) mod phi */
int rsaKeygen(long p, long q, long e, PublicKey *pub, PrivateKey *priv) {
  long n = p * q, phi = (p - 1) * (q - 1);
  long d = modInverse(e, phi);
  if (d < 0) return 0;
  pub->n = n;  pub->e = e;
  priv->n = n; priv->d = d;
  return 1;
}

/* 保密：用「收件人」的公鑰加密，只有收件人的私鑰解得開 */
long rsaEncrypt(long m, PublicKey pub)   { return modPow(m, pub.e, pub.n); }
long rsaDecrypt(long c, PrivateKey priv) { return modPow(c, priv.d, priv.n); }

/* 簽章：用「寄件人」的私鑰簽，任何人都能用寄件人的公鑰驗證 */
long rsaSign(long h, PrivateKey priv)    { return modPow(h, priv.d, priv.n); }
int rsaVerify(long h, long s, PublicKey pub) { return modPow(s, pub.e, pub.n) == h; }

/* ===================== 3. 加 salt 的密碼雜湊 ===================== */
/* 玩具雜湊（FNV-1a 32-bit）：只示範流程。真正的系統要用 bcrypt、scrypt、Argon2 這類刻意算很慢的函數 */
unsigned toyHash(const char *s) {
  unsigned h = 2166136261u;
  for (; *s; s++) { h ^= (unsigned char)*s; h *= 16777619u; }
  return h;
}

typedef struct { char user[16]; char salt[8]; unsigned hash; } PwEntry;

/* 設定密碼：存 salt 與 hash(salt + 密碼)，不存密碼本身 */
void setPassword(PwEntry *e, const char *user, const char *salt, const char *pw) {
  char buf[64];
  snprintf(e->user, sizeof e->user, "%s", user);
  snprintf(e->salt, sizeof e->salt, "%s", salt);
  snprintf(buf, sizeof buf, "%s%s", salt, pw);
  e->hash = toyHash(buf);
}

/* 登入：用同一個 salt 重算一次，比對 hash */
int checkPassword(const PwEntry *e, const char *pw) {
  char buf[64];
  snprintf(buf, sizeof buf, "%s%s", e->salt, pw);
  return toyHash(buf) == e->hash;
}

/* ===================== 測試 ===================== */
static const char *RES[] = { "正常返回", "saved fp 被改：返回後呼叫者的 frame 壞掉", "return address 被改：控制流程被劫持", "canary 被改：偵測到 stack smashing，終止程式" };

static void runCase(const char *s, int canary, int bounded) {
  Frame f;
  unsigned to = 0;
  pushFrame(&f, canary);
  int w = bounded ? copyBounded(&f, s) : copyUnsafe(&f, s);
  int r = returnFrom(&f, &to);
  unsigned ret = getWord(f.mem + f.retOff);   /* 先存到變數，不在同一個 printf 裡呼叫函式 */
  printf("  %-26s canary=%d %s 寫了 %2d byte → %s（ret=0x%08X）\n",
         s, canary, bounded ? "bounded" : "strcpy ", w, RES[r], ret);
}

int main(void) {
  printf("[1] stack frame 模擬（buffer %d byte）\n", BUF_SIZE);
  const char *cases[] = { "hello", "ABCDEFG", "ABCDEFGH", "AAAAAAAAAAAA", "AAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAAA" };
  for (int i = 0; i < 6; i++) { runCase(cases[i], 0, 0); runCase(cases[i], 1, 0); }
  runCase("AAAAAAAAAAAAAAAAAAA", 0, 1);
  { /* 用 \x 寫入指定的 return address：8 byte buffer + 4 byte fp 之後就是 ret */
    Frame f; unsigned to = 0;
    pushFrame(&f, 0);
    copyUnsafe(&f, "AAAAAAAABBBB\x10\x20\x40\x01");
    int r = returnFrom(&f, &to);
    printf("  注入位址：%s → 跳到 0x%08X\n", RES[r], to);
  }

  { /* 練習題：14 個字元、沒有 canary */
    Frame f; unsigned to = 0;
    pushFrame(&f, 0);
    int w = copyUnsafe(&f, "ABCDEFGHIJKLMN");
    unsigned fp = getWord(f.mem + f.fpOff);
    int r = returnFrom(&f, &to);
    printf("  ABCDEFGHIJKLMN：寫 %d byte，fp=0x%08X，ret=0x%08X，%s\n", w, fp, to, RES[r]);
  }

  printf("[2] RSA\n");
  PublicKey pubA, pubB; PrivateKey privA, privB;
  rsaKeygen(5, 11, 3, &pubA, &privA);        /* Alice：n = 55, d = 27 */
  rsaKeygen(7, 13, 5, &pubB, &privB);        /* Bob：n = 91, d = 29 */
  printf("  Alice n=%ld e=%ld d=%ld；Bob n=%ld e=%ld d=%ld\n", pubA.n, pubA.e, privA.d, pubB.n, pubB.e, privB.d);
  long c = rsaEncrypt(42, pubB);
  printf("  M=42 用 Bob 公鑰加密 C=%ld，Bob 解密=%ld\n", c, rsaDecrypt(c, privB));
  long s = rsaSign(9, privA);
  printf("  Alice 簽 H=9 → S=%ld，驗證=%d，H 被改成 10 驗證=%d\n", s, rsaVerify(9, s, pubA), rsaVerify(10, s, pubA));
  printf("  d(p=61,q=53,e=17)=%ld，d(p=3,q=11,e=7)=%ld，e=6 phi=40 → %ld\n",
         modInverse(17, 60 * 52), modInverse(7, 20), modInverse(6, 40));
  printf("  p=3,q=11,e=7：M=4 → C=%ld\n", modPow(4, 7, 33));
  printf("  p=61,q=53,e=17：M=65 → C=%ld → %ld\n", modPow(65, 17, 3233), modPow(modPow(65, 17, 3233), 2753, 3233));

  {
    PublicKey pub; PrivateKey priv;
    rsaKeygen(61, 53, 17, &pub, &priv);
    long sg = rsaSign(65, priv);
    printf("  p=61,q=53,e=17：Alice 簽 H=65 → S=%ld，驗證 S^e=%ld\n", sg, modPow(sg, 17, 3233));
  }
  printf("  salt 12 bit、字典 10^6 個字：要預先算 %ld 個 hash\n", (1L << 12) * 1000000L);

  printf("[3] salt\n");
  PwEntry a, b;
  setPassword(&a, "alice", "x7", "123456");
  setPassword(&b, "bob", "Q2", "123456");
  printf("  同一個密碼 123456：alice hash=%08X，bob hash=%08X\n", a.hash, b.hash);
  printf("  alice 輸入 123456 → %d，輸入 654321 → %d\n", checkPassword(&a, "123456"), checkPassword(&a, "654321"));
  return 0;
}
