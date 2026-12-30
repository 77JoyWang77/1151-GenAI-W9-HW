/* Procedure Calls and the Stack 程序呼叫與堆疊
 * - C 版的 fact、fib、sumTo、sum6、diffsq、twice：MIPS 組語片段的對照，並用計數器量遞迴深度與 stack 用量
 * - 下方每個 @asm 區塊是頁面上的 MIPS 組語片段（MIPS 無法用 gcc 驗證，另用模擬器逐條執行核對結果與 stack 內容）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined procedure-calls.c
 */
#include <stdio.h>

/* ---------------------------------------------------------------------
 * @asm leaf
diffsq:                      # int diffsq(int a, int b)：leaf，只用 $t
  add  $t0, $a0, $a1         # $t0 = a + b
  sub  $t1, $a0, $a1         # $t1 = a - b
  mul  $v0, $t0, $t1         # 回傳值放 $v0
  jr   $ra                   # 回到呼叫者
 * @end
 *
 * @asm leaf-s
diffsq_s:                    # 同一個函式改用 $s0
  addi $sp, $sp, -4          # 開 1 個 word
  sw   $s0, 0($sp)           # $s0 是 callee-saved：先替呼叫者存
  add  $s0, $a0, $a1
  sub  $t1, $a0, $a1
  mul  $v0, $s0, $t1
  lw   $s0, 0($sp)           # 還原 $s0
  addi $sp, $sp, 4           # 收回 stack
  jr   $ra
 * @end
 *
 * @asm nonleaf
twice:                       # int twice(int a, int b) { return 2 * diffsq(a, b); }
  addi $sp, $sp, -4
  sw   $ra, 0($sp)           # 等一下 jal 會蓋掉 $ra，先存
  jal  diffsq                # $ra = 下一條的位址；a、b 原封不動留在 $a0、$a1
  add  $v0, $v0, $v0         # 2 * diffsq(a, b)
  lw   $ra, 0($sp)           # 取回自己的返回位址
  addi $sp, $sp, 4
  jr   $ra
 * @end
 *
 * @asm push-pop
  addi $sp, $sp, -8          # push：先把 $sp 往低位址挪 2 個 word
  sw   $s0, 4($sp)           # 再把值寫進新挪出來的位置
  sw   $s1, 0($sp)
  lw   $s1, 0($sp)           # pop：先讀回來
  lw   $s0, 4($sp)
  addi $sp, $sp, 8           # 再把 $sp 移回去
 * @end
 *
 * @asm fact
main:
  jal  fact                  # 呼叫前已把 n 放進 $a0
  add  $s0, $v0, $zero       # 回傳值在 $v0
fact:                        # int fact(int n)
  addi $sp, $sp, -8          # 開 2 個 word 的 frame
  sw   $ra, 4($sp)           # 存返回位址（等一下 jal 會蓋掉 $ra）
  sw   $a0, 0($sp)           # 存 n（呼叫回來後還要拿來乘）
  slti $t0, $a0, 2           # $t0 = (n < 2)
  beq  $t0, $zero, fact_rec  # n >= 2 才遞迴
  addi $v0, $zero, 1         # base case：回傳 1
  j    fact_done
fact_rec:
  addi $a0, $a0, -1          # 引數改成 n - 1
  jal  fact                  # $v0 = fact(n - 1)
  lw   $a0, 0($sp)           # 取回自己的 n
  mul  $v0, $a0, $v0         # n * fact(n - 1)
fact_done:
  lw   $ra, 4($sp)           # 取回返回位址
  addi $sp, $sp, 8           # 收回 frame
  jr   $ra                   # 回到呼叫者
 * @end
 *
 * @asm fib
main:
  jal  fib                   # 呼叫前已把 n 放進 $a0
  add  $s1, $v0, $zero       # 回傳值在 $v0
fib:                         # int fib(int n)
  addi $sp, $sp, -12         # 開 3 個 word 的 frame
  sw   $ra, 8($sp)           # 存返回位址
  sw   $s0, 4($sp)           # 等一下要用 $s0，先替呼叫者存
  sw   $a0, 0($sp)           # 存 n（第二次呼叫還要用）
  slti $t0, $a0, 2           # $t0 = (n < 2)
  beq  $t0, $zero, fib_rec   # n >= 2 才遞迴
  add  $v0, $a0, $zero       # base case：回傳 n
  j    fib_done
fib_rec:
  addi $a0, $a0, -1
  jal  fib                   # $v0 = fib(n - 1)
  add  $s0, $v0, $zero       # 放進 $s0：下一次呼叫後保證不變
  lw   $a0, 0($sp)           # 取回 n
  addi $a0, $a0, -2
  jal  fib                   # $v0 = fib(n - 2)
  add  $v0, $v0, $s0         # fib(n - 1) + fib(n - 2)
fib_done:
  lw   $s0, 4($sp)           # 還原呼叫者的 $s0
  lw   $ra, 8($sp)
  addi $sp, $sp, 12
  jr   $ra
 * @end
 *
 * @asm args6
caller6:                     # return sum6(1, 2, 3, 4, 5, 6);
  addi $sp, $sp, -12         # $ra 加上 2 個放不進暫存器的參數
  sw   $ra, 8($sp)
  addi $t0, $zero, 6
  sw   $t0, 4($sp)           # 第 6 個參數 f
  addi $t0, $zero, 5
  sw   $t0, 0($sp)           # 第 5 個參數 e：在 callee 看到的 0($sp)
  addi $a0, $zero, 1         # 前 4 個參數照樣走 $a0～$a3
  addi $a1, $zero, 2
  addi $a2, $zero, 3
  addi $a3, $zero, 4
  jal  sum6
  lw   $ra, 8($sp)
  addi $sp, $sp, 12
  jr   $ra
sum6:                        # leaf，沒有動 $sp
  add  $v0, $a0, $a1
  add  $v0, $v0, $a2
  add  $v0, $v0, $a3
  lw   $t0, 0($sp)           # 第 5 個參數 e
  add  $v0, $v0, $t0
  lw   $t0, 4($sp)           # 第 6 個參數 f
  add  $v0, $v0, $t0
  jr   $ra
 * @end
 *
 * @asm tail-before
sum:                         # int sum(int n, int acc)：一般寫法
  addi $sp, $sp, -4
  sw   $ra, 0($sp)
  bne  $a0, $zero, sum_rec   # n != 0 才遞迴
  add  $v0, $a1, $zero       # n == 0：回傳 acc
  j    sum_ret
sum_rec:
  add  $a1, $a1, $a0         # acc + n
  addi $a0, $a0, -1          # n - 1
  jal  sum
sum_ret:
  lw   $ra, 0($sp)
  addi $sp, $sp, 4
  jr   $ra
 * @end
 *
 * @asm tail-after
sumt:                        # tail call 最佳化後
  bne  $a0, $zero, sumt_rec
  add  $v0, $a1, $zero       # n == 0：回傳 acc
  jr   $ra                   # 直接回到最原始的呼叫者
sumt_rec:
  add  $a1, $a1, $a0
  addi $a0, $a0, -1
  j    sumt                  # 用 j 不用 jal：$ra 不變，也不開新 frame
 * @end
 * ------------------------------------------------------------------- */

/* 量遞迴：depth 是目前同時存在的 frame 數，maxDepth 是最深的時候 */
static int depth = 0, maxDepth = 0, calls = 0;

static void enter(void) {
  calls++;
  depth++;
  if (depth > maxDepth) maxDepth = depth;
}

int fact(int n) {
  enter();
  int r = (n < 2) ? 1 : n * fact(n - 1);
  depth--;
  return r;
}

int fib(int n) {
  enter();
  int r = (n < 2) ? n : fib(n - 1) + fib(n - 2);
  depth--;
  return r;
}

int sumTo(int n, int acc) {                /* tail recursion：遞迴呼叫是最後一件事 */
  if (n == 0) return acc;
  return sumTo(n - 1, acc + n);
}

int sum6(int a, int b, int c, int d, int e, int f) {
  return a + b + c + d + e + f;
}

int diffsq(int a, int b) { return (a + b) * (a - b); }
int twice(int a, int b) { return 2 * diffsq(a, b); }

/* 最深時 stack 用了幾個 byte：每層 frame 一樣大時 = 最大深度 × 每層 frame 大小 */
int stackBytes(int maxDepthOfCalls, int frameBytes) {
  return maxDepthOfCalls * frameBytes;
}

static void reset(void) { depth = maxDepth = calls = 0; }

int main(void) {
  for (int n = 0; n <= 6; n++) {
    reset();
    int v = fact(n);
    printf("fact(%d) = %4d  calls = %d  maxDepth = %d  stack = %3d bytes\n",
           n, v, calls, maxDepth, stackBytes(maxDepth, 8));
  }
  for (int n = 0; n <= 6; n++) {
    reset();
    int v = fib(n);
    printf("fib(%d)  = %4d  calls = %2d maxDepth = %d  stack = %3d bytes\n",
           n, v, calls, maxDepth, stackBytes(maxDepth, 12));
  }
  printf("sumTo(10, 0) = %d\n", sumTo(10, 0));
  printf("sum6(1..6) = %d\n", sum6(1, 2, 3, 4, 5, 6));
  printf("diffsq(7, 3) = %d  twice(7, 3) = %d\n", diffsq(7, 3), twice(7, 3));
  return 0;
}
