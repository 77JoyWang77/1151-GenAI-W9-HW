/* Interrupts and Dual-Mode Operation（中斷與雙重模式）
 * 用 C 模擬一顆有 mode bit、interrupt vector、timer 的 CPU：
 *   - user 程式執行 system call、遇到 timer／disk 中斷、除以零、執行特權指令
 *   - 硬體自動保存狀態、切到 kernel mode、查 interrupt vector、由 handler 處理、iret 回去
 *   - 另外有 base/limit 記憶體保護檢查與 timer 計數器
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined os-basics.c
 */
#include <stdio.h>
#include <string.h>

enum { KERNEL = 0, USER = 1 };                 /* mode bit：0 = kernel、1 = user */
enum { V_DIVZERO = 0, V_PROT = 13, V_TIMER = 32, V_DISK = 46, V_SYSCALL = 128, NVEC = 256 };
enum Op { ADD, DIV, SYSCALL, HLT, CLI, SETTIMER, READCLK, LOADMEM, END };
enum { SYS_WRITE = 1, SYS_GETPID = 39, NSYS = 64, ENOSYS = 38 };

typedef struct { enum Op op; long a; } Instr;
typedef struct { int pc; int mode; int ifl; long rax, rdi, rsi, rdx; } Regs;
typedef struct { Regs ctx; int alive; int pid; const Instr *prog; } PCB;
typedef void (*Handler)(void);
typedef long (*SysFn)(long, long, long);

Regs cpu;                                      /* CPU 目前的暫存器（含 PC 與 mode bit） */
Regs kstack[8];                                /* kernel stack：保存被打斷時的狀態 */
int ksp;
Handler vector[NVEC];                          /* interrupt vector：編號 → handler */
SysFn sysTable[NSYS];                          /* system call table：編號 → 服務函式 */
PCB proc[2];
int cur;                                       /* 目前在 CPU 上的 process */
int timerCount, quantum = 3;                   /* timer 計數器與每次重新載入的值 */
int diskIrq;                                   /* 裝置拉起 interrupt-request line */
int switchOnTimer = 1;                         /* timer 到期時要不要換 process */
long base = 1000, limit = 500;                 /* 目前 process 的合法位址：[base, base+limit) */
char outBuf[64];
int outLen;

/* ---------- 特權指令：只有 kernel mode 能執行 ---------- */
int isPrivileged(enum Op op) {
  return op == HLT || op == CLI || op == SETTIMER;   /* 停機、關中斷、設定 timer */
}

/* ---------- 記憶體保護：每次存取都由硬體檢查 ---------- */
int addrLegal(long addr) {
  return addr >= base && addr < base + limit;       /* 超出範圍 → trap 給 OS */
}

/* ---------- 硬體：發生中斷、trap 或例外時 CPU 自動做的事 ---------- */
void raiseTrap(int vec) {
  kstack[ksp++] = cpu;               /* 1. 保存 PC、mode bit 等狀態到 kernel stack */
  cpu.mode = KERNEL;                 /* 2. mode bit 設成 0：切到 kernel mode */
  cpu.ifl = 0;                       /* 3. 暫時關掉 maskable 中斷 */
  vector[vec]();                     /* 4. 查 interrupt vector，跳到對應的 handler */
  if (proc[cur].alive) cpu = kstack[--ksp];   /* 5. iret：還原 PC 與 mode bit，回 user */
  else ksp--;                        /* process 已被終止：不回去，丟掉保存的狀態 */
}

void killCurrent(const char *why) {
  printf("  OS 終止 P%d：%s\n", proc[cur].pid, why);
  proc[cur].alive = 0;
}

/* ---------- 各種 handler（kernel mode 下執行） ---------- */
void divZeroHandler(void) { killCurrent("除以零（例外）"); }
void protHandler(void) { killCurrent("user mode 執行特權指令或存取非法位址"); }

void diskHandler(void) {
  diskIrq = 0;                       /* 回應裝置、清掉中斷原因 */
  printf("  disk ISR：資料讀完，喚醒等待的 process\n");
}

void contextSwitch(void) {           /* 換另一個 process：改掉 iret 要還原的狀態 */
  proc[cur].ctx = kstack[ksp - 1];
  cur = 1 - cur;
  kstack[ksp - 1] = proc[cur].ctx;
}

void timerHandler(void) {
  timerCount = quantum;              /* 重新載入計數器 */
  if (switchOnTimer && proc[1 - cur].alive) contextSwitch();
}

void syscallHandler(void) {
  Regs *u = &kstack[ksp - 1];        /* user 的暫存器保存在 kernel stack 上 */
  long n = u->rax;                   /* rax = system call 編號 */
  if (n < 0 || n >= NSYS || !sysTable[n]) { u->rax = -ENOSYS; return; }
  u->rax = sysTable[n](u->rdi, u->rsi, u->rdx);   /* 回傳值放回 rax */
}

long sysWrite(long fd, long buf, long count) {
  if (fd != 1 || !addrLegal(buf) || !addrLegal(buf + count - 1)) return -14;  /* 先檢查 user 給的位址 */
  int n = (int)count;
  if (outLen + n > (int)sizeof outBuf - 1) n = (int)sizeof outBuf - 1 - outLen;  /* 可能寫少於 count */
  for (int i = 0; i < n; i++) outBuf[outLen++] = 'a' + (char)((buf + i) % 26);
  return n;
}

long sysGetpid(long a, long b, long c) { (void)a; (void)b; (void)c; return proc[cur].pid; }

/* ---------- CPU 執行一條 user 指令 ---------- */
void cpuStep(void) {
  Instr in = proc[cur].prog[cpu.pc];
  if (isPrivileged(in.op) && cpu.mode == USER) {    /* 硬體檢查 mode bit */
    raiseTrap(V_PROT);                              /* 不執行，改成 trap 給 OS */
    return;
  }
  cpu.pc++;                                         /* PC 先指向下一條 */
  switch (in.op) {
    case ADD: cpu.rax += in.a; break;
    case DIV:
      if (in.a == 0) { cpu.pc--; raiseTrap(V_DIVZERO); return; }   /* fault：PC 留在這條 */
      cpu.rax /= in.a; break;
    case SYSCALL: cpu.rax = in.a; raiseTrap(V_SYSCALL); break;     /* trap：回到下一條 */
    case LOADMEM: if (!addrLegal(in.a)) { cpu.pc--; raiseTrap(V_PROT); return; } break;
    default: break;
  }
  if (!proc[cur].alive) return;
  if (--timerCount == 0) raiseTrap(V_TIMER);        /* 指令邊界檢查中斷 */
  else if (diskIrq && cpu.ifl) raiseTrap(V_DISK);
}

/* ---------- 測試 ---------- */
void boot(void) {
  memset(vector, 0, sizeof vector);
  vector[V_DIVZERO] = divZeroHandler;
  vector[V_PROT] = protHandler;
  vector[V_TIMER] = timerHandler;
  vector[V_DISK] = diskHandler;
  vector[V_SYSCALL] = syscallHandler;
  sysTable[SYS_WRITE] = sysWrite;
  sysTable[SYS_GETPID] = sysGetpid;
  ksp = 0; outLen = 0; diskIrq = 0;
  timerCount = quantum;
}

void startProcs(const Instr *p0, const Instr *p1) {
  Regs r = { 0, USER, 1, 0, 0, 0, 0 };
  proc[0] = (PCB){ r, 1, 100, p0 };
  proc[1] = (PCB){ r, p1 != NULL, 200, p1 };
  cur = 0;
  cpu = proc[0].ctx;
}

int run(int maxSteps) {
  int steps = 0;
  while (steps < maxSteps && proc[cur].alive && proc[cur].prog[cpu.pc].op != END) {
    cpuStep();
    steps++;
  }
  return steps;
}

int fails;
#define CHECK(c) do { if (!(c)) { printf("FAIL line %d: %s\n", __LINE__, #c); fails++; } } while (0)

int main(void) {
  /* 1. system call：write(1, 1010, 5)，回傳寫出的 byte 數 */
  boot(); quantum = 100; timerCount = quantum;
  Instr p1[] = { { ADD, 2 }, { SYSCALL, SYS_WRITE }, { ADD, 1 }, { END, 0 } };
  startProcs(p1, NULL);
  cpu.rdi = 1; cpu.rsi = 1010; cpu.rdx = 5;
  run(10);
  CHECK(cpu.mode == USER && cpu.pc == 3 && cpu.rax == 6 && outLen == 5 && ksp == 0);
  printf("write 回傳 5，之後 add 1 → rax = %ld\n", cpu.rax);

  /* 2. 不存在的 system call 編號 → -ENOSYS */
  boot(); quantum = 100; timerCount = quantum;
  Instr p2[] = { { SYSCALL, 50 }, { END, 0 } };
  startProcs(p2, NULL);
  run(5);
  CHECK(cpu.rax == -ENOSYS && cpu.mode == USER);

  /* 3. 非法的 buffer 位址：kernel 檢查後回傳錯誤，不會幫忙寫 */
  boot(); quantum = 100; timerCount = quantum;
  startProcs(p2, NULL);
  Instr p3[] = { { SYSCALL, SYS_WRITE }, { END, 0 } };
  proc[0].prog = p3;
  cpu.rdi = 1; cpu.rsi = 1498; cpu.rdx = 5;   /* 1498..1502 超出 [1000, 1500) */
  run(5);
  CHECK(cpu.rax == -14 && outLen == 0);

  /* 4. 除以零：例外 → 終止 */
  boot(); quantum = 100; timerCount = quantum;
  Instr p4[] = { { ADD, 4 }, { DIV, 0 }, { ADD, 1 }, { END, 0 } };
  startProcs(p4, NULL);
  run(10);
  CHECK(!proc[0].alive && ksp == 0 && cpu.mode == KERNEL);

  /* 5. user mode 執行特權指令（HLT）→ trap 13 → 終止，HLT 沒有被執行 */
  boot(); quantum = 100; timerCount = quantum;
  Instr p5[] = { { READCLK, 0 }, { HLT, 0 }, { END, 0 } };
  startProcs(p5, NULL);
  run(10);
  CHECK(!proc[0].alive);

  /* 6. kernel mode 執行特權指令 → 直接執行 */
  CHECK(isPrivileged(CLI) && isPrivileged(SETTIMER) && !isPrivileged(READCLK) && !isPrivileged(SYSCALL));

  /* 7. timer：quantum = 3，每 3 條指令中斷一次並換 process */
  boot(); quantum = 3; timerCount = quantum; switchOnTimer = 1;
  Instr a[] = { { ADD, 1 }, { ADD, 1 }, { ADD, 1 }, { ADD, 1 }, { ADD, 1 }, { END, 0 } };
  Instr b[] = { { ADD, 10 }, { ADD, 10 }, { ADD, 10 }, { ADD, 10 }, { END, 0 } };
  startProcs(a, b);
  run(3);
  CHECK(cur == 1 && cpu.pc == 0 && proc[0].ctx.pc == 3 && proc[0].ctx.rax == 3);
  run(3);
  CHECK(cur == 0 && cpu.pc == 3 && cpu.rax == 3 && proc[1].ctx.rax == 30);
  printf("timer：P100 跑 3 條後換 P200，P200 跑 3 條後換回 P100（PC = %d）\n", cpu.pc);

  /* 8. timer 到期但不換 process：回到原來的 process */
  boot(); quantum = 2; timerCount = quantum; switchOnTimer = 0;
  startProcs(a, b);
  run(4);
  CHECK(cur == 0 && cpu.pc == 4 && cpu.mode == USER);

  /* 9. disk 中斷：在指令邊界處理，回到下一條 */
  boot(); quantum = 100; timerCount = quantum; switchOnTimer = 1;
  startProcs(a, NULL);
  run(1);
  diskIrq = 1;
  run(1);
  CHECK(diskIrq == 0 && cpu.pc == 2 && cpu.mode == USER);

  /* 10. 存取非法位址 → 硬體 trap → 終止 */
  boot(); quantum = 100; timerCount = quantum;
  Instr p10[] = { { LOADMEM, 1200 }, { LOADMEM, 1500 }, { END, 0 } };
  startProcs(p10, NULL);
  run(5);
  CHECK(!proc[0].alive);

  /* 11. write 可能寫少於 count：輸出緩衝只剩 3 格 */
  boot(); quantum = 100; timerCount = quantum;
  startProcs(p3, NULL);
  outLen = (int)sizeof outBuf - 1 - 3;
  cpu.rdi = 1; cpu.rsi = 1000; cpu.rdx = 10;
  run(5);
  CHECK(cpu.rax == 3);

  printf(fails ? "%d 項失敗\n" : "全部通過\n", fails);
  return fails != 0;
}
