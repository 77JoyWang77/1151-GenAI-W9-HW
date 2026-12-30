/* Computer Networks 計算機網路：考古題用到的幾個計算與流程
   - 子網路：prefix → mask、網路位址、廣播位址、是否同網段
   - ARP：決定下一跳、查快取、廣播 request、收到 reply 就更新快取（spoofing 的成因）
   - DNS：local DNS server 從 root 開始的反覆式查詢
   - IPv4 分段：每片長度與 fragment offset
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined computer-networks.c */
#include <stdio.h>
#include <string.h>

/* ---------- IPv4 位址：32 bit 無號整數 ---------- */
unsigned ip4(unsigned a, unsigned b, unsigned c, unsigned d) {
  return (a << 24) | (b << 16) | (c << 8) | d;
}

void ipStr(unsigned ip, char *buf) {
  sprintf(buf, "%u.%u.%u.%u", ip >> 24, (ip >> 16) & 255, (ip >> 8) & 255, ip & 255);
}

/* /24 → 255.255.255.0：前 prefix 個 bit 是 1 */
unsigned prefixToMask(int prefix) {
  if (prefix == 0) return 0;
  return 0xFFFFFFFFu << (32 - prefix);
}

unsigned networkOf(unsigned ip, unsigned mask)   { return ip & mask; }   /* host 部分清成 0 */
unsigned broadcastOf(unsigned ip, unsigned mask) { return ip | ~mask; }  /* host 部分全設 1 */

/* 目的端在同一個子網路嗎？兩邊和 mask 做 AND，網路部分相同才是 */
int sameSubnet(unsigned a, unsigned b, unsigned mask) {
  return (a & mask) == (b & mask);
}

/* 決定要 ARP 誰：同網段問目的端本人，否則問預設閘道 */
unsigned nextHop(unsigned dst, unsigned self, unsigned mask, unsigned gateway) {
  if (sameSubnet(dst, self, mask)) return dst;
  return gateway;                                /* 封包交給路由器轉出去 */
}

/* ---------- ARP ---------- */
#define ARP_SIZE 8
typedef struct { unsigned ip; char mac[18]; int valid; } ArpEntry;
ArpEntry arpCache[ARP_SIZE];

typedef struct { const char *name; unsigned ip; const char *mac; } Host;
#define NHOST 4
Host lan[NHOST];
unsigned MY_IP, MASK, GATEWAY;
int requests = 0;                                /* 送了幾次廣播（測試用） */

const char *arpLookup(unsigned ip) {
  for (int i = 0; i < ARP_SIZE; i++)
    if (arpCache[i].valid && arpCache[i].ip == ip) return arpCache[i].mac;  /* 命中 */
  return NULL;
}

/* 收到 ARP reply：不驗證是誰送的，直接寫進快取（ARP spoofing 就是利用這點） */
void arpUpdate(unsigned ip, const char *mac) {
  int slot = -1;
  for (int i = 0; i < ARP_SIZE; i++)
    if (arpCache[i].valid && arpCache[i].ip == ip) { slot = i; break; }     /* 已有：覆蓋 */
  for (int i = 0; slot < 0 && i < ARP_SIZE; i++)
    if (!arpCache[i].valid) slot = i;                                       /* 找空位 */
  if (slot < 0) slot = 0;                        /* 滿了：簡化成蓋掉第 0 筆 */
  arpCache[slot].ip = ip;
  strcpy(arpCache[slot].mac, mac);
  arpCache[slot].valid = 1;
}

/* ARP request 的目的 MAC 是 FF:FF:FF:FF:FF:FF，區網上每台都會收到 */
void broadcastRequest(unsigned target) {
  requests++;
  for (int i = 0; i < NHOST; i++)
    if (lan[i].ip == target)                     /* 只有 IP 相符的那台回覆 */
      arpUpdate(lan[i].ip, lan[i].mac);          /* reply 是 unicast，直接回給詢問者 */
}

/* 要送 IP 封包到 dst：先找出下一跳的 MAC，快取沒有就廣播 ARP request */
const char *resolveMac(unsigned dst) {
  unsigned hop = nextHop(dst, MY_IP, MASK, GATEWAY);
  const char *mac = arpLookup(hop);
  if (mac != NULL) return mac;                   /* 快取命中，不用問 */
  broadcastRequest(hop);
  return arpLookup(hop);                         /* 沒人回就是 NULL：送不出去 */
}

/* ---------- DNS ---------- */
#define NAME_LEN 64
typedef struct { const char *name; unsigned ip; } ARecord;
#define NREC 4
ARecord zoneData[NREC];                          /* authoritative server 上的資料（示意） */
typedef struct { char name[NAME_LEN]; unsigned ip; int valid; } DnsCacheEntry;
DnsCacheEntry dnsCache[8];

typedef struct { int isAnswer; int found; unsigned ip; char nextZone[NAME_LEN]; } Reply;

/* 去掉最左邊一個 label："www.ncu.edu.tw" → "ncu.edu.tw"，只剩一個 label 時回傳 "." */
const char *parentOf(const char *name) {
  const char *dot = strchr(name, '.');
  return dot ? dot + 1 : ".";
}

/* 負責 zone 的伺服器怎麼回答 name：
   name 直接屬於這個 zone → 查自己的資料回答；否則回 referral，叫你去問下一層 */
Reply askServer(const char *zone, const char *name) {
  Reply r = { 0, 0, 0, "" };
  if (strcmp(parentOf(name), zone) == 0) {       /* 我就是 authoritative server */
    r.isAnswer = 1;
    for (int i = 0; i < NREC; i++)
      if (strcmp(zoneData[i].name, name) == 0) { r.found = 1; r.ip = zoneData[i].ip; }
    return r;                                    /* found = 0 就是 NXDOMAIN（沒有這個名稱） */
  }
  const char *p = name;                          /* 找出「zone 往下多一個 label」的子 zone */
  while (strcmp(parentOf(p), zone) != 0) p = parentOf(p);
  strcpy(r.nextZone, p);
  return r;
}

int dnsCacheLookup(const char *name, unsigned *ip) {
  for (int i = 0; i < 8; i++)
    if (dnsCache[i].valid && strcmp(dnsCache[i].name, name) == 0) { *ip = dnsCache[i].ip; return 1; }
  return 0;
}

void dnsCacheStore(const char *name, unsigned ip) {
  for (int i = 0; i < 8; i++)
    if (!dnsCache[i].valid) { strcpy(dnsCache[i].name, name); dnsCache[i].ip = ip; dnsCache[i].valid = 1; return; }
}

/* 反覆式（iterative）查詢：local DNS server 從 root 開始，一層一層往下問；
   回傳問了幾台伺服器，找不到名稱回傳 -1 */
int resolveIterative(const char *name, unsigned *ip) {
  char zone[NAME_LEN] = ".";                     /* 從 root 開始 */
  int queries = 0;
  if (dnsCacheLookup(name, ip)) return 0;        /* 快取命中：一台都不用問 */
  for (;;) {
    Reply r = askServer(zone, name);             /* 問負責 zone 的伺服器 */
    queries++;
    if (r.isAnswer) {
      if (!r.found) return -1;                   /* NXDOMAIN */
      *ip = r.ip;
      dnsCacheStore(name, r.ip);                 /* 記起來，下次直接回答 */
      return queries;
    }
    strcpy(zone, r.nextZone);                    /* referral：往下一層問 */
  }
}

/* ---------- IPv4 分段 ---------- */
typedef struct { int len, offset, mf; } Frag;

/* 資料切成每片最多 (mtu − hdr) byte，除了最後一片都要是 8 的倍數；
   offset 以 8 byte 為單位，mf = 1 表示後面還有片段 */
int fragment(int total, int mtu, int hdr, Frag out[]) {
  int data = total - hdr;                        /* 真正要切的是資料部分 */
  int per = (mtu - hdr) / 8 * 8;                 /* 每片資料量，往下取 8 的倍數 */
  int n = 0, off = 0;
  while (data > 0) {
    int len = data > per ? per : data;
    out[n].len = len + hdr;                      /* 每一片都要自己的 IP header */
    out[n].offset = off / 8;
    out[n].mf = data > len;
    n++;
    off += len;
    data -= len;
  }
  return n;
}

/* ---------- 測試 ---------- */
int fails = 0;
#define CHECK(c) do { if (!(c)) { printf("FAIL line %d: %s\n", __LINE__, #c); fails++; } } while (0)

void setupLan(void) {
  memset(arpCache, 0, sizeof arpCache);
  MY_IP = ip4(192, 168, 1, 10); MASK = prefixToMask(24); GATEWAY = ip4(192, 168, 1, 1);
  lan[0] = (Host){ "A", ip4(192, 168, 1, 10), "AA:AA:AA:AA:AA:10" };
  lan[1] = (Host){ "B", ip4(192, 168, 1, 20), "BB:BB:BB:BB:BB:20" };
  lan[2] = (Host){ "R", ip4(192, 168, 1, 1),  "11:11:11:11:11:01" };
  lan[3] = (Host){ "M", ip4(192, 168, 1, 66), "66:66:66:66:66:66" };
  requests = 0;
}

int main(void) {
  char buf[20];

  /* 子網路 */
  unsigned m = prefixToMask(26), h = ip4(172, 16, 5, 77);
  ipStr(m, buf);                     printf("/26 mask = %s\n", buf);               CHECK(strcmp(buf, "255.255.255.192") == 0);
  ipStr(networkOf(h, m), buf);       printf("network of 172.16.5.77/26 = %s\n", buf); CHECK(strcmp(buf, "172.16.5.64") == 0);
  ipStr(broadcastOf(h, m), buf);     printf("broadcast = %s\n", buf);              CHECK(strcmp(buf, "172.16.5.127") == 0);
  CHECK(sameSubnet(ip4(172, 16, 5, 77), ip4(172, 16, 5, 100), m));
  CHECK(!sameSubnet(ip4(172, 16, 5, 77), ip4(172, 16, 5, 130), m));
  printf("hosts in /26 = %u\n", (~m) - 1);   CHECK((~m) - 1 == 62);
  CHECK(prefixToMask(0) == 0 && prefixToMask(32) == 0xFFFFFFFFu);
  /* 練習題：192.168.10.130/25 → 網路 192.168.10.128、廣播 192.168.10.255、可用 126 台 */
  ipStr(networkOf(ip4(192, 168, 10, 130), prefixToMask(25)), buf); printf("192.168.10.130/25 network = %s\n", buf);
  CHECK(strcmp(buf, "192.168.10.128") == 0);
  printf("hosts in /25 = %u\n", (~prefixToMask(25)) - 1);
  CHECK((~prefixToMask(25)) - 1 == 126);

  /* ARP：同網段、快取命中、不同網段走 gateway、找不到 */
  setupLan();
  const char *mac = resolveMac(ip4(192, 168, 1, 20));
  printf("B -> %s (requests=%d)\n", mac, requests);  CHECK(mac && strcmp(mac, "BB:BB:BB:BB:BB:20") == 0 && requests == 1);
  mac = resolveMac(ip4(192, 168, 1, 20));
  CHECK(mac && requests == 1);                       /* 第二次命中快取，不再廣播 */
  mac = resolveMac(ip4(203, 0, 113, 5));
  printf("203.0.113.5 -> %s (gateway)\n", mac);    CHECK(mac && strcmp(mac, "11:11:11:11:11:01") == 0 && requests == 2);
  mac = resolveMac(ip4(192, 168, 1, 99));
  CHECK(mac == NULL && requests == 3);               /* 沒有這台：沒有 reply */
  /* ARP spoofing：攻擊者 M 主動送假的 reply「192.168.1.1 is at 66:66…」 */
  arpUpdate(GATEWAY, "66:66:66:66:66:66");
  mac = resolveMac(ip4(203, 0, 113, 5));
  printf("after spoofing, gateway -> %s\n", mac);  CHECK(strcmp(mac, "66:66:66:66:66:66") == 0 && requests == 3);

  /* DNS */
  zoneData[0] = (ARecord){ "www.ncu.edu.tw", ip4(203, 0, 113, 10) };
  zoneData[1] = (ARecord){ "www.example.com", ip4(198, 51, 100, 7) };
  zoneData[2] = (ARecord){ "example.com", ip4(198, 51, 100, 8) };
  zoneData[3] = (ARecord){ "www.cs.ncu.edu.tw", ip4(203, 0, 113, 30) };
  unsigned ip = 0;
  int q = resolveIterative("www.ncu.edu.tw", &ip);
  ipStr(ip, buf); printf("www.ncu.edu.tw -> %s, %d queries\n", buf, q);  CHECK(q == 4 && ip == ip4(203, 0, 113, 10));
  q = resolveIterative("www.ncu.edu.tw", &ip);      CHECK(q == 0);   /* 快取 */
  q = resolveIterative("www.example.com", &ip);     printf("www.example.com: %d queries\n", q); CHECK(q == 3);
  q = resolveIterative("example.com", &ip);         printf("example.com: %d queries\n", q);     CHECK(q == 2);
  q = resolveIterative("ftp.ncu.edu.tw", &ip);      printf("ftp.ncu.edu.tw: %d\n", q);         CHECK(q == -1);
  CHECK(strcmp(parentOf("tw"), ".") == 0);
  /* 練習題：www.cs.ncu.edu.tw，快取是空的 → root、tw、edu.tw、ncu.edu.tw、cs.ncu.edu.tw 共 5 台 */
  q = resolveIterative("www.cs.ncu.edu.tw", &ip);   printf("www.cs.ncu.edu.tw: %d queries\n", q); CHECK(q == 5);

  /* IPv4 分段：4000 byte、MTU 1500、header 20 */
  Frag f[16];
  int n = fragment(4000, 1500, 20, f);
  for (int i = 0; i < n; i++) printf("frag %d: len %d offset %d MF %d\n", i, f[i].len, f[i].offset, f[i].mf);
  CHECK(n == 3 && f[0].len == 1500 && f[1].offset == 185 && f[2].len == 1040 && f[2].offset == 370 && !f[2].mf);
  /* 練習題：2400 byte、MTU 820、header 20 → 資料 2380，每片 800 */
  n = fragment(2400, 820, 20, f);
  for (int i = 0; i < n; i++) printf("frag %d: len %d offset %d MF %d\n", i, f[i].len, f[i].offset, f[i].mf);
  CHECK(n == 3 && f[2].len == 800 && f[2].offset == 200);
  /* MTU − header 不是 8 的倍數：MTU 1006 → 每片 984 */
  n = fragment(2020, 1006, 20, f);
  for (int i = 0; i < n; i++) printf("frag %d: len %d offset %d MF %d\n", i, f[i].len, f[i].offset, f[i].mf);
  CHECK(n == 3 && f[0].len == 1004 && f[1].offset == 123 && f[2].len == 52);

  printf(fails ? "%d FAILED\n" : "all tests passed\n", fails);
  return fails != 0;
}
