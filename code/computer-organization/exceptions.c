/* Exceptions（例外處理）：MIPS 五級管線中的例外模擬
 * - takeException()：硬體在例外發生時做的事（EPC、Cause、PC 改成 handler 位址）
 * - simulate()：逐週期模擬管線，偵測例外、flush、抓 handler；
 *   兩種處理時機：偵測到就處理（TAKE_AT_DETECT）、記錄到 MEM 才依序處理（TAKE_AT_MEM）
 * - multicycleExceptionState()：多週期 datapath 的例外狀態要送出的控制訊號
 * - handlerAddress()：單一入口（MIPS）與 vectored interrupt 的 handler 位址
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined exceptions.c
 */
#include <stdio.h>
#include <string.h>

#define N 6                        /* 程式有 6 條指令 */
#define MAXC 16                    /* 最多模擬 16 個週期 */
#define HANDLER 0x80000180u        /* MIPS 的例外處理程式入口 */

typedef enum { NONE, IF_PF, UNDEF, OVF, MEM_PF } ExcType;
typedef enum { TAKE_AT_DETECT, TAKE_AT_MEM } Mode;

static const char *STAGE[] = { "", "IF", "ID", "EX", "MEM", "WB" };
static const int DETECT_STAGE[] = { 0, 1, 2, 3, 4 };   /* 每種例外在哪一級偵測到 */
static const char *EXC_NAME[] = { "", "指令 page fault", "未定義指令", "算術溢位", "資料 page fault" };

typedef struct { const char *text; unsigned pc; int arith, mem, store; } Inst;
static const Inst prog[N + 1] = {
  { "", 0, 0, 0, 0 },
  { "lw  $t0, 0($a0)",   0x60, 0, 1, 0 },
  { "add $t1, $a1, $a2", 0x64, 1, 0, 0 },
  { "sub $t2, $t1, $a3", 0x68, 1, 0, 0 },
  { "sw  $t2, 4($a0)",   0x6C, 0, 1, 1 },
  { "or  $t3, $a1, $a2", 0x70, 0, 0, 0 },
  { "and $t4, $t3, $a3", 0x74, 0, 0, 0 },
};

typedef struct { int k; ExcType t; } Exc;                 /* 第 k 條指令會發生 t */
typedef struct { unsigned EPC, Cause, PC; } CP0;
typedef struct { int cycle, k; ExcType t; unsigned epc, cause; } Taken;

/* MIPS Cause 暫存器的 ExcCode 欄位（第 2～6 位元） */
unsigned excCode(ExcType t, int store) {
  switch (t) {
  case IF_PF:  return 2;                    /* TLBL：抓指令時 TLB 找不到 */
  case MEM_PF: return store ? 3 : 2;        /* TLBS（store）／TLBL（load） */
  case UNDEF:  return 10;                   /* RI：保留（未定義）指令 */
  case OVF:    return 12;                   /* Ov：算術溢位 */
  default:     return 0;
  }
}

/* 硬體在處理例外的那個週期做的三件事 */
void takeException(CP0 *cp0, unsigned pcPlus4, ExcType t, int store) {
  cp0->EPC = pcPlus4;                       /* 管線裡跟著指令走的是 PC + 4，handler 要再減 4 */
  cp0->Cause = excCode(t, store) << 2;      /* 記錄原因，ExcCode 放在第 2～6 位元 */
  cp0->PC = HANDLER;                        /* 下一個週期從 handler 的第一條開始抓 */
}

int canHappen(int k, ExcType t) {
  if (t == OVF) return prog[k].arith;       /* 只有 add、sub 這類會檢查溢位 */
  if (t == MEM_PF) return prog[k].mem;      /* 只有 lw、sw 會存取資料記憶體 */
  return t == IF_PF || t == UNDEF;
}

typedef struct {
  int flushAt[N + 1];                       /* 第 k 條在第幾週期被 flush（0 = 沒被 flush） */
  int fetched[N + 1];                       /* 第 k 條有沒有被抓進來 */
  int hFetch[4], hFlush[4], nh;             /* handler 指令：抓進來的週期、被 flush 的週期 */
  Taken taken[4];
  int ntaken;
  int lastCycle;
} Trace;

int simulate(Mode m, const Exc *e, int ne, Trace *tr, CP0 *cp0) {
  ExcType pending[N + 1] = { NONE };
  int fetchProg = 1;                        /* IF 還在照順序抓程式的指令 */
  memset(tr, 0, sizeof *tr);
  for (int c = 1; c <= MAXC; c++) {
    if (fetchProg && c <= N) tr->fetched[c] = 1;      /* 第 c 條在第 c 週期進入 IF */
    int take = 0;
    ExcType tt = NONE;
    for (int k = 1; k <= N; k++) {                    /* 由最早的指令往後找 */
      int s = c - k + 1;
      if (!tr->fetched[k] || tr->flushAt[k] || s < 1 || s > 5) continue;
      for (int i = 0; i < ne; i++)
        if (e[i].k == k && DETECT_STAGE[e[i].t] == s && pending[k] == NONE)
          pending[k] = e[i].t;                        /* 偵測到：先記在管線暫存器裡 */
      if (pending[k] == NONE) continue;
      if (!take && (m == TAKE_AT_DETECT || s == 4)) { take = k; tt = pending[k]; }  /* 最早的優先 */
    }
    if (take) {
      for (int k = take; k <= N; k++)                 /* 出錯的指令和它後面的全部 flush */
        if (tr->fetched[k] && !tr->flushAt[k]) tr->flushAt[k] = c;
      for (int h = 0; h < tr->nh; h++)                /* 已經抓進來的 handler 指令也要丟掉 */
        if (!tr->hFlush[h] && c - tr->hFetch[h] < 5) tr->hFlush[h] = c;
      takeException(cp0, prog[take].pc + 4, tt, prog[take].store);
      Taken *t = &tr->taken[tr->ntaken++];
      t->cycle = c; t->k = take; t->t = tt; t->epc = cp0->EPC; t->cause = cp0->Cause;
      fetchProg = 0;
      tr->nh = 0;                                     /* handler 從頭重新抓 */
    } else if (!fetchProg && tr->nh < 2) {
      tr->hFetch[tr->nh] = c; tr->hFlush[tr->nh] = 0; tr->nh++;
    }
    if (!fetchProg && tr->nh == 2 && c >= tr->hFetch[1]) {
      int busy = 0;                                   /* 前面的指令都寫回了才停止模擬 */
      for (int k = 1; k <= N; k++)
        if (tr->fetched[k] && !tr->flushAt[k] && k + 4 > c) busy = 1;
      if (!busy) { tr->lastCycle = c; break; }
    }
    if (tr->ntaken == 4) { tr->lastCycle = c; break; }
  }
  if (!tr->lastCycle) tr->lastCycle = MAXC;
  return tr->ntaken;
}

/* 多週期 datapath：例外狀態要送出的控制訊號 */
typedef struct { int IntCause, CauseWrite, ALUSrcA, ALUSrcB, ALUOp, EPCWrite, PCWrite, PCSource; } McCtrl;
McCtrl multicycleExceptionState(ExcType t) {
  McCtrl c = { 0, 0, 0, 0, 0, 0, 0, 0 };
  c.IntCause = (t == OVF) ? 1 : 0;          /* 選要寫進 Cause 的值：0 = 未定義指令、1 = 溢位 */
  c.CauseWrite = 1;
  c.ALUSrcA = 0;                            /* ALU 第一個輸入選 PC */
  c.ALUSrcB = 1;                            /* 第二個輸入選常數 4 */
  c.ALUOp = 1;                              /* 做減法：PC 在第 1 步已經 +4，減回來才是出錯指令 */
  c.EPCWrite = 1;
  c.PCWrite = 1;
  c.PCSource = 3;                           /* PC 多路選擇器的第 4 個輸入：常數 handler 位址 */
  return c;
}

/* 單一入口：一律跳 HANDLER，由 handler 讀 Cause 分流；vectored：每種原因有自己的入口 */
unsigned handlerAddress(int vectored, unsigned code) {
  if (!vectored) return HANDLER;
  return 0x80000000u + code * 0x20u;        /* 例：每個入口相隔 32 bytes（8 條指令） */
}

static void printTrace(const char *title, Mode m, const Exc *e, int ne) {
  Trace tr;
  CP0 cp0 = { 0, 0, 0 };
  simulate(m, e, ne, &tr, &cp0);
  printf("== %s（%s）\n", title, m == TAKE_AT_DETECT ? "偵測到就處理" : "記錄到 MEM 才處理");
  for (int k = 1; k <= N; k++) {
    if (!tr.fetched[k]) continue;
    printf("  I%d %-18s", k, prog[k].text);
    for (int c = 1; c <= tr.lastCycle; c++) {
      int s = c - k + 1;
      if (s < 1 || s > 5) printf(" %-6s", ".");
      else if (tr.flushAt[k] && c == tr.flushAt[k]) printf(" %-3sx  ", STAGE[s]);
      else if (tr.flushAt[k] && c > tr.flushAt[k]) printf(" %-6s", "bub");
      else printf(" %-6s", STAGE[s]);
    }
    printf("\n");
  }
  for (int h = 0; h < tr.nh; h++) {
    printf("  H%d %-18s", h + 1, h ? "mfc0 $k1, $14" : "mfc0 $k0, $13");
    for (int c = 1; c <= tr.lastCycle; c++) {
      int s = c - tr.hFetch[h] + 1;
      printf(" %-6s", (s < 1 || s > 5) ? "." : STAGE[s]);
    }
    printf("\n");
  }
  for (int i = 0; i < tr.ntaken; i++) {
    Taken *t = &tr.taken[i];
    printf("  週期 %d 處理 I%d 的%s（%s 偵測）：EPC = 0x%X、Cause = 0x%X（ExcCode %u）\n",
           t->cycle, t->k, EXC_NAME[t->t], STAGE[DETECT_STAGE[t->t]], t->epc, t->cause, t->cause >> 2);
  }
  if (tr.ntaken > 1) printf("  注意：處理了 %d 次，第一次存的 EPC 被覆寫了\n", tr.ntaken);
  printf("  handler 第一條在週期 %d 進入 IF，畫到週期 %d\n", tr.hFetch[0], tr.lastCycle);
}

/* MIPS 例外處理程式的骨架（組語，放在 0x80000180；只用保留給 OS 的 $k0、$k1，不必先存）
@@handler-begin
handler:                        # 0x80000180：所有例外都從這裡進來
  mfc0  $k0, $13                # $k0 = Cause（協同處理器 0 的第 13 號暫存器）
  andi  $k0, $k0, 0x7C          # 只留 ExcCode × 4（第 2～6 位元）
  addi  $k0, $k0, -48           # ExcCode 12（Ov）× 4 = 48
  beq   $k0, $zero, ovf         # 是溢位：去 ovf
  # ……其他原因（page fault、syscall）依序比較、處理
resume:                         # 可以修正的例外（page fault）處理完之後
  mfc0  $k1, $14                # $k1 = EPC（本頁的管線存的是 PC + 4）
  addi  $k1, $k1, -4            # 減 4：回到出錯的那條重新執行（syscall 不減，回下一條）
  mtc0  $k1, $14
  eret                          # PC ← EPC，回到 user mode
ovf:                            # 溢位不能「修好再重做」：回報錯誤、終止程式
@@handler-end
*/

int main(void) {
  Exc a[] = { { 3, OVF } };
  printTrace("I3 sub 在 EX 溢位", TAKE_AT_DETECT, a, 1);
  Exc b[] = { { 2, OVF }, { 3, UNDEF } };
  printTrace("同一週期：I2 溢位（EX）、I3 未定義（ID）", TAKE_AT_DETECT, b, 2);
  Exc c[] = { { 1, MEM_PF }, { 3, IF_PF } };
  printTrace("時間顛倒：I1 資料 page fault（MEM）、I3 指令 page fault（IF）", TAKE_AT_DETECT, c, 2);
  printTrace("時間顛倒：I1 資料 page fault（MEM）、I3 指令 page fault（IF）", TAKE_AT_MEM, c, 2);
  Exc f[] = { { 1, MEM_PF }, { 2, IF_PF } };
  printTrace("時間顛倒：I1 資料 page fault（MEM）、I2 指令 page fault（IF）", TAKE_AT_DETECT, f, 2);
  Exc d[] = { { 4, MEM_PF } };
  printTrace("I4 sw 在 MEM page fault", TAKE_AT_DETECT, d, 1);
  printTrace("I3 sub 在 EX 溢位", TAKE_AT_MEM, a, 1);

  printf("canHappen(I1 lw, OVF) = %d、canHappen(I2 add, MEM_PF) = %d\n", canHappen(1, OVF), canHappen(2, MEM_PF));
  McCtrl u = multicycleExceptionState(UNDEF), o = multicycleExceptionState(OVF);
  printf("多週期 未定義：IntCause=%d CauseWrite=%d ALUSrcA=%d ALUSrcB=%d ALUOp=%d EPCWrite=%d PCWrite=%d PCSource=%d\n",
         u.IntCause, u.CauseWrite, u.ALUSrcA, u.ALUSrcB, u.ALUOp, u.EPCWrite, u.PCWrite, u.PCSource);
  printf("多週期 溢位：IntCause=%d（其餘相同）\n", o.IntCause);
  printf("單一入口 0x%X；vectored：溢位 0x%X、未定義 0x%X\n", handlerAddress(0, 12), handlerAddress(1, 12), handlerAddress(1, 10));
  return 0;
}
