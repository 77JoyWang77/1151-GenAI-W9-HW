/* os-structures.c — System Calls and OS Structures 系統呼叫與作業系統結構
 * 1. system call 分類表：API 名稱 → 類別、POSIX 與 Win32 對照
 * 2. policy 與 mechanism 分離：同一個 dispatch 機制，換不同的挑選政策
 * 3. loadable module：執行檔格式 handler 的註冊表（像 Linux 的 binfmt），exec 時逐一嘗試
 * 4. kernel 的 intrusive linked list 與 container_of
 * 5. 同一個 read() 在 monolithic、layered、microkernel 下的成本（模式切換、訊息、層間呼叫）
 * 6. trap-and-emulate：guest kernel 在 user mode 執行特權指令時由 VMM 模擬
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined os-structures.c
 */
#include <stdio.h>
#include <string.h>
#include <stddef.h>

/* ===================== 1. system call 分類表 ===================== */
enum Cat { PROC, FILEM, DEV, INFO, COMM, PROT, LIB };
const char *CAT_NAME[] = { "行程控制", "檔案管理", "裝置管理", "資訊維護", "通訊", "保護", "不是 system call" };

typedef struct { const char *name; enum Cat cat; const char *posix; const char *win32; } SysEntry;

const SysEntry TABLE[] = {
  { "fork",     PROC,  "fork()",       "CreateProcess()" },
  { "exec",     PROC,  "execve()",     "CreateProcess()" },
  { "exit",     PROC,  "exit()",       "ExitProcess()" },
  { "wait",     PROC,  "wait()",       "WaitForSingleObject()" },
  { "kill",     PROC,  "kill()",       "TerminateProcess()" },
  { "brk",      PROC,  "brk()",        "VirtualAlloc()" },
  { "open",     FILEM, "open()",       "CreateFile()" },
  { "read",     FILEM, "read()",       "ReadFile()" },
  { "write",    FILEM, "write()",      "WriteFile()" },
  { "close",    FILEM, "close()",      "CloseHandle()" },
  { "lseek",    FILEM, "lseek()",      "SetFilePointer()" },
  { "unlink",   FILEM, "unlink()",     "DeleteFile()" },
  { "ioctl",    DEV,   "ioctl()",      "DeviceIoControl()" },
  { "getpid",   INFO,  "getpid()",     "GetCurrentProcessId()" },
  { "alarm",    INFO,  "alarm()",      "SetTimer()" },
  { "sleep",    INFO,  "sleep()",      "Sleep()" },
  { "pipe",     COMM,  "pipe()",       "CreatePipe()" },
  { "shm_open", COMM,  "shm_open()",   "CreateFileMapping()" },
  { "shmget",   COMM,  "shmget()",     "CreateFileMapping()" },
  { "mmap",     COMM,  "mmap()",       "MapViewOfFile()" },
  { "chmod",    PROT,  "chmod()",      "SetFileSecurity()" },
  { "umask",    PROT,  "umask()",      "InitializeSecurityDescriptor()" },
  { "chown",    PROT,  "chown()",      "SetSecurityDescriptorGroup()" },
  { "printf",   LIB,   "printf()",     "（C 函式庫，內部呼叫 write）" },
  { "malloc",   LIB,   "malloc()",     "（C 函式庫，不夠時才呼叫 brk/mmap）" },
  { "strlen",   LIB,   "strlen()",     "（純函式庫，不進 kernel）" },
};
const int NTABLE = (int)(sizeof TABLE / sizeof TABLE[0]);

const SysEntry *classify(const char *name) {
  for (int i = 0; i < NTABLE; i++)          /* 依名稱查表 */
    if (strcmp(TABLE[i].name, name) == 0)
      return &TABLE[i];
  return NULL;                               /* 查不到：不在表中 */
}

/* ===================== 2. policy 與 mechanism 分離 ===================== */
typedef struct { int pid, priority, arrival; } Task;
typedef int (*Policy)(const Task *q, int n);   /* 政策：決定「選誰」 */

int fcfsPolicy(const Task *q, int n) {           /* 最早到的先 */
  int best = 0;
  for (int i = 1; i < n; i++)
    if (q[i].arrival < q[best].arrival) best = i;
  return best;
}

int priorityPolicy(const Task *q, int n) {       /* 數字小的優先權高 */
  int best = 0;
  for (int i = 1; i < n; i++)
    if (q[i].priority < q[best].priority) best = i;
  return best;
}

int dispatch(Task *q, int *n, Policy pick) {     /* 機制：「怎麼換」，不管選誰 */
  int k = pick(q, *n);                           /* 問政策要選哪一個 */
  int pid = q[k].pid;
  q[k] = q[--*n];                                /* 從 ready queue 移除 */
  return pid;                                    /* 接著做 context switch（省略） */
}

/* ===================== 3. loadable module：執行檔格式 handler ===================== */
typedef struct BinFmt {
  const char *name;
  int (*load)(const unsigned char *head);      /* 認得這種格式就載入並回傳 1 */
  struct BinFmt *next;
} BinFmt;

BinFmt *formats = NULL;                          /* kernel 裡的格式串列 */

void registerFormat(BinFmt *f) {                 /* 模組載入（insmod）時呼叫 */
  f->next = formats;
  formats = f;
}

void unregisterFormat(BinFmt *f) {               /* 模組明確卸載（rmmod）時才呼叫 */
  for (BinFmt **p = &formats; *p; p = &(*p)->next)
    if (*p == f) { *p = f->next; return; }
}

const char *execBinary(const unsigned char *head) {
  for (BinFmt *f = formats; f; f = f->next)      /* 逐一嘗試每個已註冊的格式 */
    if (f->load(head)) return f->name;
  return NULL;                                   /* 沒有人認得：-ENOEXEC */
}

int elfLoad(const unsigned char *h) { return h[0] == 0x7f && h[1] == 'E' && h[2] == 'L' && h[3] == 'F'; }
int scriptLoad(const unsigned char *h) { return h[0] == '#' && h[1] == '!'; }

/* ===================== 4. intrusive linked list ===================== */
typedef struct list { struct list *next; } list;
typedef struct item { int val; list links; } item;

#define container_of(ptr, type, member) ((type *)((char *)(ptr) - offsetof(type, member)))

int sumList(list *head) {
  int s = 0;
  for (list *p = head->next; p; p = p->next)
    s += container_of(p, item, links)->val;      /* 由 link 的位址減回物件開頭 */
  return s;
}

/* ===================== 5. 三種結構下一次 read() 的成本 ===================== */
typedef struct { int modeSwitch, msgs, calls, ctxSwitch; } Cost;

void trapIn(Cost *c)  { c->modeSwitch++; }      /* user → kernel */
void trapOut(Cost *c) { c->modeSwitch++; }      /* kernel → user */

/* monolithic：kernel 內部都是普通函式呼叫 */
void monoDriver(Cost *c) { c->calls++; }         /* 對磁碟控制器下命令 */
void monoFs(Cost *c, int cached) {
  c->calls++;                                    /* 檔案系統：先查 buffer cache */
  if (!cached) monoDriver(c);                    /* 沒命中才叫 driver */
}
Cost monoRead(int cached) {
  Cost c = { 0, 0, 0, 0 };
  trapIn(&c);                                    /* syscall 進 kernel */
  c.calls++;                                     /* system-call interface → sys_read */
  monoFs(&c, cached);
  trapOut(&c);                                   /* 回傳，回 user */
  return c;
}
Cost monoGetpid(void) {
  Cost c = { 0, 0, 0, 0 };
  trapIn(&c);
  c.calls++;                                     /* sys_getpid：直接讀 PCB */
  trapOut(&c);
  return c;
}

/* layered：L5 使用者、L4 檔案系統、L3 I/O 緩衝、L2 記憶體、L1 CPU 排程、L0 硬體 */
#define TOP 5
Cost layeredRead(int target) {                   /* target：最低要用到哪一層 */
  Cost c = { 0, 0, 0, 0 };
  trapIn(&c);
  for (int k = TOP - 1; k >= target && k >= 1; k--)
    c.calls++;                                   /* 每層只能呼叫下一層：一層一層往下 */
  trapOut(&c);
  return c;
}

/* microkernel：檔案系統、driver 都是 user space 的 server，靠 kernel 轉送訊息 */
void sendMsg(Cost *c) {
  c->modeSwitch += 2;                            /* 送出：user → kernel；遞送：kernel → 對方 user */
  c->msgs++;
  c->ctxSwitch++;                                /* 換到接收的那個 process 執行 */
}
Cost microRead(int cached) {
  Cost c = { 0, 0, 0, 0 };
  sendMsg(&c);                                   /* app → file server：請求 */
  if (!cached) {
    sendMsg(&c);                                 /* file server → disk driver */
    sendMsg(&c);                                 /* disk driver → file server：資料好了 */
  }
  sendMsg(&c);                                   /* file server → app：回覆 */
  return c;
}
Cost microGetpid(void) {                         /* 行程資訊由 microkernel 自己維護時 */
  Cost c = { 0, 0, 0, 0 };
  trapIn(&c);                                    /* kernel call，不必找 server */
  trapOut(&c);
  return c;
}

/* ===================== 6. trap-and-emulate ===================== */
enum Vmode { VUSER, VKERNEL };
typedef struct { enum Vmode vmode; int ifl; int traps; } Vcpu;

void vmmEmulateCli(Vcpu *v) {
  if (v->vmode == VKERNEL) v->ifl = 0;           /* guest 以為自己在 kernel mode：替它改「虛擬」的 IF */
  v->traps++;                                    /* 每次模擬都要進出 VMM 一次 */
}

void guestCli(Vcpu *v) {                         /* guest kernel 執行 cli（實際上 CPU 在 user mode） */
  vmmEmulateCli(v);                              /* 特權指令在 user mode → trap 給 VMM */
}

/* ===================== 7. nested page table 的二維走表 ===================== */
int nestedWalk(int n, int m) {                   /* guest n 層、host m 層，沒有 TLB 與快取 */
  int acc = 0;
  for (int i = 0; i < n; i++)
    acc += m + 1;                                /* guest 每層表的位址是 guest 實體位址：先走 host m 層，再讀該層 1 次 */
  return acc + m;                                /* 最後拿到資料的 guest 實體位址，還要再走 host m 層 */
}

/* ===================== 測試 ===================== */
static void printCost(const char *name, Cost c) {
  printf("  %-26s 模式切換 %d、訊息 %d、層間呼叫 %d、context switch %d\n", name, c.modeSwitch, c.msgs, c.calls, c.ctxSwitch);
}

int main(void) {
  printf("== 1. system call 分類 ==\n");
  const char *ask[] = { "fork", "ioctl", "getpid", "kill", "chmod", "shmget", "wait", "mmap", "printf", "socket" };
  for (int i = 0; i < 10; i++) {
    const SysEntry *e = classify(ask[i]);
    if (e) printf("  %-8s → %-10s POSIX %-11s Win32 %s\n", ask[i], CAT_NAME[e->cat], e->posix, e->win32);
    else printf("  %-8s → 不在表中\n", ask[i]);
  }

  printf("== 2. policy 與 mechanism ==\n");
  Task a[] = { { 1, 3, 0 }, { 2, 1, 2 }, { 3, 2, 1 } }, b[3];
  int n = 3;
  memcpy(b, a, sizeof a);
  printf("  FCFS：");
  while (n) printf(" P%d", dispatch(a, &n, fcfsPolicy));
  n = 3;
  printf("\n  Priority：");
  while (n) printf(" P%d", dispatch(b, &n, priorityPolicy));
  printf("\n");

  printf("== 3. loadable module ==\n");
  BinFmt elf = { "elf", elfLoad, NULL }, script = { "script", scriptLoad, NULL };
  const unsigned char elfHead[] = { 0x7f, 'E', 'L', 'F' }, shHead[] = { '#', '!', '/', 'b' };
  registerFormat(&elf);
  printf("  只有 elf：#! 檔 → %s\n", execBinary(shHead) ? execBinary(shHead) : "ENOEXEC");
  registerFormat(&script);
  printf("  載入 script 模組後：#! 檔 → %s，ELF 檔 → %s\n", execBinary(shHead), execBinary(elfHead));
  unregisterFormat(&script);
  printf("  rmmod 之後：#! 檔 → %s\n", execBinary(shHead) ? execBinary(shHead) : "ENOEXEC");

  printf("== 4. intrusive list ==\n");
  item x = { 10, { NULL } }, y = { 20, { NULL } }, z = { 30, { NULL } };
  list head = { &x.links };
  x.links.next = &y.links;
  y.links.next = &z.links;
  printf("  sum = %d，links 在 item 裡的位移 = %zu bytes\n", sumList(&head), offsetof(item, links));

  printf("== 5. 一次 read() 的成本 ==\n");
  printCost("monolithic（讀磁碟）", monoRead(0));
  printCost("monolithic（快取命中）", monoRead(1));
  printCost("monolithic（getpid）", monoGetpid());
  printCost("layered（讀磁碟，到 L1）", layeredRead(1));
  printCost("layered（快取命中，到 L3）", layeredRead(3));
  printCost("layered（getpid，到 L1）", layeredRead(1));
  printCost("microkernel（讀磁碟）", microRead(0));
  printCost("microkernel（快取命中）", microRead(1));
  printCost("microkernel（getpid）", microGetpid());

  printf("== 6. trap-and-emulate ==\n");
  Vcpu v = { VKERNEL, 1, 0 };
  for (int i = 0; i < 3; i++) guestCli(&v);
  printf("  guest 執行 3 次 cli：trap %d 次，虛擬 IF = %d\n", v.traps, v.ifl);

  printf("== 7. nested page table ==\n");
  int nm[][2] = { { 4, 4 }, { 4, 3 }, { 3, 3 }, { 2, 2 }, { 3, 2 }, { 2, 3 } };
  for (int i = 0; i < 6; i++)
    printf("  guest %d 層、host %d 層：%d 次記憶體存取\n", nm[i][0], nm[i][1], nestedWalk(nm[i][0], nm[i][1]));
  return 0;
}
