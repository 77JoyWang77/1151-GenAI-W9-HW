/* Distributed Systems 分散式系統與檔案系統：RPC 去重、DFS 快取、stateless 讀取、Lamport 時鐘
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined distributed-systems.c */
#include <stdio.h>
#include <string.h>

/* ===== 1. RPC：server 用序號去重（at most once） ===== */
#define LOG_MAX 16
typedef struct { int seq; int result; } Done;   /* 已處理過的請求與當時的結果 */
static Done done_log[LOG_MAX];
static int done_n = 0;
static int balance = 1000;
static int exec_count = 0;                      /* withdraw 真正執行了幾次 */

int withdraw(int amount) {
  exec_count++;
  balance -= amount;
  return balance;
}

int server_handle(int seq, int amount, int dedup) {
  if (dedup) {
    for (int i = 0; i < done_n; i++)
      if (done_log[i].seq == seq)
        return done_log[i].result;  /* 重複的請求：不再執行，回傳上次的結果 */
  }
  int r = withdraw(amount);         /* 真正執行（不能重做的操作） */
  if (dedup && done_n < LOG_MAX) {
    done_log[done_n].seq = seq;     /* 記下這個序號已經處理過 */
    done_log[done_n].result = r;
    done_n++;
  }
  return r;
}

/* pattern 的每個字元是一次嘗試的結果：
   'Q' 請求遺失、'R' 回覆遺失、'O' 請求和回覆都送到 */
int client_call(int seq, int amount, const char *pattern, int dedup) {
  for (const char *p = pattern; *p; p++) {
    if (*p == 'Q') continue;                    /* server 沒收到，逾時重送 */
    int r = server_handle(seq, amount, dedup);  /* server 收到並處理 */
    if (*p == 'R') continue;                    /* 回覆遺失，逾時重送同一個 seq */
    return r;                                   /* 收到回覆（ACK）：呼叫完成 */
  }
  return -1;                                    /* 重送次數用完：回報失敗 */
}

void rpc_reset(int start) {
  balance = start;
  exec_count = 0;
  done_n = 0;
}

/* ===== 2. DFS 的 client 快取：write-through 與 delayed write ===== */
typedef struct { int val; int ver; } Server;              /* server 上的正本 */
typedef struct { int valid; int val; int ver; int dirty; } Cache;  /* client 的快取 */

int dfs_read(Cache *c, Server *s, int validate) {
  if (!c->valid) {                    /* 沒有快取：向 server 取 */
    c->val = s->val; c->ver = s->ver;
    c->valid = 1; c->dirty = 0;
  } else if (validate && !c->dirty && c->ver != s->ver) {
    c->val = s->val; c->ver = s->ver; /* 版本過期：重新取 */
  }
  return c->val;                      /* 不驗證時可能讀到舊資料 */
}

void dfs_write(Cache *c, Server *s, int val, int write_through) {
  c->val = val; c->valid = 1;
  if (write_through) {                /* 立刻寫回 server */
    s->val = val; s->ver++;
    c->ver = s->ver; c->dirty = 0;
  } else {
    c->dirty = 1;                     /* delayed write：先留在快取 */
  }
}

void dfs_close(Cache *c, Server *s) {
  if (c->valid && c->dirty) {         /* 關檔（或被逐出）時才寫回 */
    s->val = c->val; s->ver++;
    c->ver = s->ver; c->dirty = 0;
  }
}

/* ===== 3. Stateless server：每個請求自己帶齊資訊 ===== */
typedef struct {
  int handle;     /* 檔案代號（不是 server 記住的 open-file 編號） */
  int offset;     /* 從哪裡讀：由 client 自己記 */
  int count;      /* 讀幾個 byte */
} ReadReq;

static const char *files[] = { "hello, distributed world" };

int stateless_read(ReadReq q, char *out) {
  const char *f = files[q.handle];
  int len = (int)strlen(f);
  if (q.offset >= len) return 0;
  int n = q.count;
  if (q.offset + n > len) n = len - q.offset;
  memcpy(out, f + q.offset, (size_t)n);  /* 同一個請求做幾次結果都一樣（idempotent） */
  return n;
}

/* ===== 4. Lamport logical clock ===== */
int lc_local(int *clock) {            /* 本地事件：時鐘加 1 */
  return ++*clock;
}

int lc_send(int *clock) {             /* 送訊息：加 1，訊息帶著這個時間 */
  return ++*clock;
}

int lc_receive(int *clock, int msg_time) {  /* 收訊息：取較大者再加 1 */
  if (msg_time > *clock) *clock = msg_time;
  return ++*clock;
}

/* ---------- 測試 ---------- */
static void rpc_case(const char *pattern, int dedup, int start, int amount) {
  rpc_reset(start);
  int r = client_call(1, amount, pattern, dedup);
  printf("RPC %-6s dedup=%d: 回傳 %d，執行 %d 次，餘額 %d\n", pattern, dedup, r, exec_count, balance);
}

int main(void) {
  /* RPC */
  rpc_case("RRO", 0, 1000, 100);
  rpc_case("RRO", 1, 1000, 100);
  rpc_case("QRO", 0, 500, 200);   /* 原創題 os-distributed-systems-05 */
  rpc_case("QRO", 1, 500, 200);
  rpc_case("QQQ", 1, 500, 200);
  rpc_case("RRR", 1, 500, 200);

  /* DFS 快取：原創題 os-distributed-systems-04
     f = 1；A 讀、B 讀、A 寫 2、B 讀、A close、B 讀 */
  for (int wt = 1; wt >= 0; wt--) {
    for (int v = 0; v <= 1; v++) {
      Server s = { 1, 1 };
      Cache a = { 0, 0, 0, 0 }, b = { 0, 0, 0, 0 };
      int r1 = dfs_read(&a, &s, v), r2 = dfs_read(&b, &s, v);
      dfs_write(&a, &s, 2, wt);
      int r3 = dfs_read(&b, &s, v);
      dfs_close(&a, &s);
      int r4 = dfs_read(&b, &s, v);
      printf("DFS write_through=%d validate=%d: A=%d B=%d B=%d B=%d server=%d ver=%d\n",
             wt, v, r1, r2, r3, r4, s.val, s.ver);
    }
  }

  /* stateless 讀取：同一個請求重送兩次，結果相同 */
  char buf[32];
  ReadReq q = { 0, 7, 11 };
  int n1 = stateless_read(q, buf); buf[n1] = '\0';
  printf("stateless read: \"%s\"", buf);
  int n2 = stateless_read(q, buf); buf[n2] = '\0';
  printf(" 重送: \"%s\"\n", buf);

  /* Lamport：原創題 os-distributed-systems-07
     P1: a(本地) b(送 m1 給 P2) c(收 m3)
     P2: d(本地) e(收 m1) f(送 m2 給 P3) g(本地)
     P3: h(本地) i(本地) j(收 m2) k(送 m3 給 P1) */
  int c1 = 0, c2 = 0, c3 = 0;
  int a = lc_local(&c1);
  int b = lc_send(&c1);              /* m1 */
  int d = lc_local(&c2);
  int e = lc_receive(&c2, b);
  int f = lc_send(&c2);              /* m2 */
  int g = lc_local(&c2);
  int h = lc_local(&c3);
  int i = lc_local(&c3);
  int j = lc_receive(&c3, f);
  int k = lc_send(&c3);              /* m3 */
  int c = lc_receive(&c1, k);
  printf("Lamport: a=%d b=%d c=%d | d=%d e=%d f=%d g=%d | h=%d i=%d j=%d k=%d\n",
         a, b, c, d, e, f, g, h, i, j, k);

  /* 分散式互斥的訊息數：原創題 os-distributed-systems-09（n = 5，每個 process 各進一次 CS） */
  int n = 5;
  int central = 3;               /* request、reply、release */
  int fully = 2 * (n - 1);       /* 向其他 n−1 個送 request，等 n−1 個 reply */
  printf("mutex n=%d: centralized %d/次 共 %d；fully distributed %d/次 共 %d\n",
         n, central, central * n, fully, fully * n);
  return 0;
}
