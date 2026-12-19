/* Addressing Modes（定址模式）
 * - operand()：依定址模式算出有效位址 EA、讀出運算元，並數記憶體存取次數
 * - branchTarget() / jumpTarget()：MIPS 的 PC-relative 與 pseudodirect 目標位址
 * - branchReach()：k 位元有號 offset 能跳的範圍
 * - addrBits()：要分辨多少個「可定址單位」需要幾個位元
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined addressing-modes.c
 */
#include <stdio.h>
#include <stdint.h>
#include <string.h>

#define MEM 32                      /* 小型記憶體：以 word 定址，位址 0～31 */

typedef enum {
  M_IMM,        /* Immediate：LOAD R1, #A        運算元 = A           */
  M_REG,        /* Register：LOAD R1, Rk         運算元 = Rk          */
  M_DIRECT,     /* Direct：LOAD R1, A            EA = A               */
  M_INDIRECT,   /* Indirect：LOAD R1, @A         EA = M[A]            */
  M_REG_IND,    /* Register indirect：(Rk)       EA = Rk              */
  M_DISP,       /* Displacement：A(Rk)           EA = Rk + A          */
  M_INDEXED,    /* Indexed：(Rk+Rx)              EA = Rk + Rx         */
  M_RELATIVE,   /* PC-relative：A(PC)            EA = PC + A          */
  M_AUTOINC,    /* Auto-increment：(Rk)+         EA = Rk，之後 Rk + 1 */
  M_AUTODEC     /* Auto-decrement：-(Rk)         Rk − 1，EA = Rk      */
} Mode;

typedef struct {
  int R[8];                         /* 通用暫存器 R0～R7 */
  int pc;                           /* 已經指向下一條指令 */
  int mem[MEM];
} Cpu;

typedef struct {
  Mode mode;
  int r;                            /* 暫存器欄位（base 或運算元所在的暫存器） */
  int x;                            /* 第二個暫存器（indexed 的 index） */
  int a;                            /* 指令裡的位址 / 常數欄位 A */
} Operand;

/* 回傳 1 表示成功；*val 是運算元，*ea 是有效位址（沒有 EA 時為 -1），
   *acc 是「取得運算元」用掉的記憶體存取次數（不含取指令） */
int operand(Cpu *c, Operand o, int *val, int *ea, int *acc) {
  *ea = -1; *acc = 0;
  switch (o.mode) {
  case M_IMM:      *val = o.a;          return 1;  /* 運算元就在指令裡 */
  case M_REG:      *val = c->R[o.r];    return 1;  /* 運算元在暫存器，不碰記憶體 */
  case M_DIRECT:   *ea = o.a;                       break;  /* 位址就寫在指令裡 */
  case M_INDIRECT:
    if (o.a < 0 || o.a >= MEM) return 0;
    *ea = c->mem[o.a]; (*acc)++;                    break;  /* 先讀 M[A] 才拿到 EA */
  case M_REG_IND:  *ea = c->R[o.r];                 break;  /* 暫存器裡放的是位址 */
  case M_DISP:     *ea = c->R[o.r] + o.a;           break;  /* base + 位移 */
  case M_INDEXED:  *ea = c->R[o.r] + c->R[o.x];     break;  /* base + index */
  case M_RELATIVE: *ea = c->pc + o.a;               break;  /* 以 PC 為基準 */
  case M_AUTOINC:  *ea = c->R[o.r]; c->R[o.r] += 1; break;  /* 先用，再加 1 */
  case M_AUTODEC:  c->R[o.r] -= 1; *ea = c->R[o.r]; break;  /* 先減 1，再用 */
  }
  if (*ea < 0 || *ea >= MEM) return 0;
  *val = c->mem[*ea]; (*acc)++;                    /* 讀出運算元 M[EA] */
  return 1;
}

/* MIPS beq / bne：PC-relative，基準是 PC + 4，offset 以 word 計 */
uint32_t branchTarget(uint32_t pc, int16_t offset) {
  return pc + 4 + (uint32_t)((int32_t)offset * 4);
}

/* MIPS j / jal：pseudodirect，(PC + 4) 高 4 位 ‖ 26 位 address ‖ 00 */
uint32_t jumpTarget(uint32_t pc, uint32_t addr26) {
  return ((pc + 4) & 0xF0000000u) | ((addr26 & 0x03FFFFFFu) << 2);
}

/* k 位元有號 offset、每單位 unit bytes：相對基準能跳的 bytes 範圍 */
void branchReach(int k, int unit, long long *lo, long long *hi) {
  *lo = -(1LL << (k - 1)) * unit;        /* −2^(k−1) 個單位 */
  *hi = ((1LL << (k - 1)) - 1) * unit;   /* 2^(k−1) − 1 個單位 */
}

/* 記憶體 memBytes bytes、每個可定址單位 unit bytes，位址至少要幾 bits */
int addrBits(unsigned long long memBytes, unsigned long long unit) {
  unsigned long long n = memBytes / unit;  /* 可定址單位的個數 */
  int b = 0;
  while ((1ULL << b) < n) b++;             /* 最小的 b 使 2^b ≥ n */
  return b;
}

/* ------------------------------ 測試 ------------------------------ */
static const char *NAME[] = { "immediate", "register", "direct", "indirect", "register indirect",
                              "displacement", "indexed", "relative", "auto-increment", "auto-decrement" };

static void initCpu(Cpu *c) {
  /* 動畫的預設資料：位址 10～21 */
  static const int init[12] = { 17, 13, 20, 16, 15, 11, 19, 12, 21, 10, 18, 14 };
  memset(c, 0, sizeof *c);
  for (int i = 0; i < 12; i++) c->mem[10 + i] = init[i];
  c->R[2] = 14; c->R[3] = 3; c->pc = 9;
}

int main(void) {
  Cpu c;
  Operand tests[] = {
    { M_IMM, 0, 0, 12 }, { M_REG, 2, 0, 0 }, { M_DIRECT, 0, 0, 12 }, { M_INDIRECT, 0, 0, 12 },
    { M_REG_IND, 2, 0, 0 }, { M_DISP, 2, 0, 2 }, { M_INDEXED, 2, 3, 0 }, { M_RELATIVE, 0, 0, 2 },
    { M_AUTOINC, 2, 0, 0 }, { M_AUTODEC, 2, 0, 0 },
  };
  printf("%-18s %4s %4s %4s %4s\n", "mode", "EA", "val", "acc", "R2");
  for (size_t i = 0; i < sizeof tests / sizeof tests[0]; i++) {
    int v, ea, acc;
    initCpu(&c);
    if (!operand(&c, tests[i], &v, &ea, &acc)) { printf("%-18s out of range\n", NAME[tests[i].mode]); continue; }
    printf("%-18s %4d %4d %4d %4d\n", NAME[tests[i].mode], ea, v, acc, c.R[2]);
  }

  /* 越界：EA 不在記憶體裡 */
  initCpu(&c);
  int v, ea, acc;
  Operand bad = { M_DISP, 2, 0, 100 };
  printf("disp 100(R2) ok=%d\n", operand(&c, bad, &v, &ea, &acc));

  /* 連續兩次 auto-increment：像 pop 一樣依序讀出 */
  initCpu(&c);
  Operand inc = { M_AUTOINC, 2, 0, 0 };
  operand(&c, inc, &v, &ea, &acc); printf("pop1 %d ", v);
  operand(&c, inc, &v, &ea, &acc); printf("pop2 %d R2=%d\n", v, c.R[2]);

  /* MIPS 目標位址 */
  printf("beq 0x00400010 off 5  -> 0x%08X\n", branchTarget(0x00400010u, 5));
  printf("beq 0x00400020 off -5 -> 0x%08X\n", branchTarget(0x00400020u, -5));
  printf("j   0x88004010 addr 0x2001001 -> 0x%08X\n", jumpTarget(0x88004010u, 0x2001001u));
  printf("j   0xAB05FF84 max -> 0x%08X\n", jumpTarget(0xAB05FF84u, 0x03FFFFFFu));

  long long lo, hi;
  branchReach(16, 4, &lo, &hi); printf("MIPS beq   : %lld ~ %lld bytes\n", lo, hi);
  branchReach(12, 2, &lo, &hi); printf("RISC-V beq : %lld ~ %lld bytes\n", lo, hi);  /* 12 位元、單位 2 bytes */
  branchReach(20, 2, &lo, &hi); printf("RISC-V jal : %lld ~ %lld bytes\n", lo, hi);

  printf("128MB, 8B word -> %d bits\n", addrBits(128ULL << 20, 8));
  printf("4GB, byte      -> %d bits\n", addrBits(4ULL << 30, 1));
  printf("4GB, 4B word   -> %d bits\n", addrBits(4ULL << 30, 4));
  return 0;
}
