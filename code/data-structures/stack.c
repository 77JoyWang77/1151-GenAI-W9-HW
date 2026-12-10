#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>

/* ===== 1. 陣列實作的整數堆疊 ===== */
#define MAX 6                          /* 堆疊大小（示範用） */
#define EXPR_MAX 100                   /* 運算式最大長度 */
int stack[MAX];
int top = -1;                         /* -1 表示空堆疊 */

int isEmpty(void) { return top == -1; }
int isFull(void)  { return top == MAX - 1; }

void push(int x) {
  if (isFull()) { printf("Stack Overflow\n"); exit(1); }
  stack[++top] = x;                   /* 先把 top 加 1，再放入 */
}

int pop(void) {
  if (isEmpty()) { printf("Stack Underflow\n"); exit(1); }
  return stack[top--];                /* 先取出，再把 top 減 1 */
}

int peek(void) {
  if (isEmpty()) { printf("Stack Underflow\n"); exit(1); }
  return stack[top];
}

/* ===== 2. 鏈結串列實作的堆疊 ===== */
typedef struct Node {
  int data;
  struct Node *next;                  /* 指向下面那個節點 */
} Node;

Node *ltop = NULL;                    /* NULL 表示空堆疊 */

void lpush(int x) {
  Node *p = malloc(sizeof(Node));
  p->data = x;
  p->next = ltop;                     /* 新節點接在最上面 */
  ltop = p;
}

int lpop(void) {
  if (ltop == NULL) { printf("Stack Underflow\n"); exit(1); }
  Node *p = ltop;
  int x = p->data;
  ltop = p->next;                     /* top 往下移一個 */
  free(p);
  return x;
}

/* ===== 3. 中序轉後序（isp / icp） ===== */
/* 運算元為單一字母或數字；'#' 代表 eos，放在運算子堆疊底 */
int isp(char c) {                     /* 在堆疊裡的優先權 */
  switch (c) {
    case '(': return 0;
    case '+': case '-': return 12;
    case '*': case '/': case '%': return 13;
    case '^': return 14;
    default:  return 0;               /* '#'（eos） */
  }
}

int icp(char c) {                     /* 剛讀入時的優先權 */
  switch (c) {
    case '(': return 20;
    case '+': case '-': return 12;
    case '*': case '/': case '%': return 13;
    case '^': return 15;              /* 右結合：icp > isp */
    default:  return 0;
  }
}

void infixToPostfix(const char *in, char *out) {
  char ops[EXPR_MAX];                 /* 運算子堆疊 */
  int otop = 0, k = 0;
  ops[0] = '#';                       /* 堆疊底放 eos */
  for (int i = 0; in[i] != '\0'; i++) {
    char t = in[i];
    if (isalnum((unsigned char)t)) {
      out[k++] = t;                   /* 運算元直接輸出 */
    } else if (t == ')') {
      while (ops[otop] != '(') out[k++] = ops[otop--];
      otop--;                         /* 丟掉 '(' */
    } else {
      while (isp(ops[otop]) >= icp(t)) out[k++] = ops[otop--];
      ops[++otop] = t;
    }
  }
  while (ops[otop] != '#') out[k++] = ops[otop--];
  out[k] = '\0';
}

/* ===== 4. 後序式求值（運算元為一位數字） ===== */
int evalPostfix(const char *post) {
  top = -1;                           /* 重用上面的整數堆疊 */
  for (int i = 0; post[i] != '\0'; i++) {
    char t = post[i];
    if (isdigit((unsigned char)t)) {
      push(t - '0');
    } else {
      int b = pop();                  /* 先 pop 的是右運算元 */
      int a = pop();
      switch (t) {
        case '+': push(a + b); break;
        case '-': push(a - b); break;
        case '*': push(a * b); break;
        case '/': push(a / b); break;
        case '%': push(a % b); break;
      }
    }
  }
  return pop();
}

/* ===== 5. 兩個堆疊共用一個陣列：S0 從左往右長，S1 從右往左長 ===== */
#define TWO_MAX 8
int two[TWO_MAX];
int t0 = -1, t1 = TWO_MAX;            /* 兩個 top 各自從兩端外面開始 */

void push2(int s, int x) {
  if (t0 + 1 == t1) { printf("Stack Overflow\n"); exit(1); } /* 兩個 top 相鄰：整個陣列用完了 */
  if (s == 0) two[++t0] = x;          /* S0 往右長 */
  else two[--t1] = x;                 /* S1 往左長 */
}

int pop2(int s) {
  if (s == 0) {
    if (t0 == -1) { printf("Stack Underflow\n"); exit(1); }
    return two[t0--];
  }
  if (t1 == TWO_MAX) { printf("Stack Underflow\n"); exit(1); }
  return two[t1++];
}

/* ===== 6. 多重堆疊：一個陣列放 NSTK 個堆疊 ===== */
#define MEM 12                         /* 共用陣列大小（示範用） */
#define NSTK 3                         /* 堆疊個數 */
int memory[MEM];
int boundary[NSTK + 1];               /* boundary[i]：堆疊 i 底部的前一格；boundary[NSTK] = MEM - 1 */
int mtop[NSTK];                       /* mtop[i]：堆疊 i 的頂端；mtop[i] == boundary[i] 表示空 */

void initStacks(void) {
  for (int i = 0; i < NSTK; i++)
    mtop[i] = boundary[i] = MEM / NSTK * i - 1;  /* 等分：堆疊 i 從 (MEM/NSTK)*i 開始 */
  boundary[NSTK] = MEM - 1;
}

int shiftFor(int i) {                 /* 堆疊 i 滿了：向有空位的鄰居借一格，成功回傳 1 */
  for (int j = i + 1; j < NSTK; j++)  /* 先往右找第一個有空位的堆疊 j */
    if (mtop[j] < boundary[j + 1]) {
      for (int k = mtop[j]; k > boundary[i + 1]; k--) memory[k + 1] = memory[k]; /* i+1..j 整段右移一格 */
      for (int k = i + 1; k <= j; k++) { boundary[k]++; mtop[k]++; }
      return 1;
    }
  for (int j = i - 1; j >= 0; j--)    /* 右邊都滿了，再往左找 */
    if (mtop[j] < boundary[j + 1]) {
      for (int k = boundary[j + 1] + 1; k <= mtop[i]; k++) memory[k - 1] = memory[k]; /* j+1..i 整段左移一格 */
      for (int k = j + 1; k <= i; k++) { boundary[k]--; mtop[k]--; }
      return 1;
    }
  return 0;                           /* 所有堆疊都滿了 */
}

void mpush(int i, int x) {
  if (mtop[i] == boundary[i + 1] && !shiftFor(i)) { printf("Memory Full\n"); exit(1); }
  memory[++mtop[i]] = x;
}

int mpop(int i) {
  if (mtop[i] == boundary[i]) { printf("Stack %d Underflow\n", i); exit(1); }
  return memory[mtop[i]--];
}

void printStacks(void) {
  for (int i = 0; i < NSTK; i++) {
    printf("  S%d [b=%2d t=%2d]:", i, boundary[i], mtop[i]);
    for (int k = boundary[i] + 1; k <= mtop[i]; k++) printf(" %d", memory[k]);
    printf("\n");
  }
}

/* ===== 7. 迷宮：用堆疊回溯 ===== */
#define MR 5                           /* 迷宮列數 */
#define MC 6                           /* 迷宮行數 */
int maze[MR + 2][MC + 2] = {          /* 1 是牆、0 可走；外圍多一圈牆，不用檢查邊界 */
  {1, 1, 1, 1, 1, 1, 1, 1},
  {1, 0, 0, 1, 0, 0, 0, 1},
  {1, 1, 0, 1, 0, 1, 0, 1},
  {1, 0, 0, 0, 0, 1, 0, 1},
  {1, 0, 1, 1, 0, 1, 0, 1},
  {1, 0, 1, 1, 1, 1, 0, 1},
  {1, 1, 1, 1, 1, 1, 1, 1},
};
int mark[MR + 2][MC + 2];             /* 走過的格子標 1，避免繞圈 */
typedef struct { int r, c, dir; } Step;  /* dir：下一個要試的方向 */
Step path[MR * MC];                    /* 每格最多進堆疊一次 */
int ptop = -1;
const int dr[4] = {0, 1, 0, -1}, dc[4] = {1, 0, -1, 0};  /* 東、南、西、北 */

int solveMaze(int er, int ec) {        /* 從 (1,1) 走到 (er,ec)；找到回傳 1，path[0..ptop] 就是路徑 */
  ptop = 0;
  path[0] = (Step){1, 1, 0};
  mark[1][1] = 1;
  while (ptop >= 0) {
    Step *cur = &path[ptop];
    if (cur->r == er && cur->c == ec) return 1;   /* 到終點：堆疊由底到頂就是路徑 */
    if (cur->dir < 4) {
      int nr = cur->r + dr[cur->dir], nc = cur->c + dc[cur->dir];
      cur->dir++;                                  /* 之後退回這格時，接著試下一個方向 */
      if (!maze[nr][nc] && !mark[nr][nc]) {
        mark[nr][nc] = 1;                          /* 先標記再 push */
        path[++ptop] = (Step){nr, nc, 0};
      }
    } else {
      ptop--;                                      /* 四個方向都試過：死路，pop 退回上一格 */
    }
  }
  return 0;                                        /* 堆疊空了：沒有路 */
}

int main(void) {
  /* 陣列堆疊 */
  push(3); push(8); push(5);
  printf("peek = %d\n", peek());                /* 5 */
  printf("pop  = %d\n", pop());                 /* 5 */
  printf("pop  = %d\n", pop());                 /* 8 */

  /* 鏈結堆疊 */
  lpush(1); lpush(2); lpush(3);
  int x1 = lpop(), x2 = lpop(), x3 = lpop();    /* 分開寫，保證由左到右 pop */
  printf("lpop = %d %d %d\n", x1, x2, x3);      /* 3 2 1 */

  /* 中序轉後序 */
  const char *tests[] = { "a+b*c", "a*(b+c)*d", "a/b-c+d*e-a*c", "2^3^2" };
  char out[EXPR_MAX];
  for (int i = 0; i < 4; i++) {
    infixToPostfix(tests[i], out);
    printf("%-15s -> %s\n", tests[i], out);
  }

  /* 後序式求值 */
  printf("623+-382/+* = %d\n", evalPostfix("623+-382/+*"));   /* 7 */

  /* 兩個堆疊共用陣列 */
  for (int i = 1; i <= 5; i++) push2(0, i);
  for (int i = 6; i <= 8; i++) push2(1, i);
  int y1 = pop2(1), y0 = pop2(0);
  printf("two: t0=%d t1=%d pop2(1)=%d pop2(0)=%d\n", t0, t1, y1, y0);  /* 8 5 */

  /* 多重堆疊：S0 塞滿後向 S1 借位 */
  initStacks();
  for (int x = 1; x <= 4; x++) mpush(0, x);
  mpush(1, 10);
  printf("after init pushes:\n");
  printStacks();
  mpush(0, 5);                                    /* S0 滿了，S1 整段右移一格 */
  printf("after mpush(0,5):\n");
  printStacks();
  for (int x = 20; x <= 23; x++) mpush(2, x);
  mpush(2, 24);                                   /* S2 滿了，右邊沒有堆疊，往左向 S1 借 */
  printf("after S2 pushes:\n");
  printStacks();
  int z = mpop(2);
  printf("mpop(2)=%d\n", z);

  /* 迷宮 */
  if (solveMaze(MR, MC)) {
    printf("maze path (%d steps):", ptop);
    for (int k = 0; k <= ptop; k++) printf(" (%d,%d)", path[k].r, path[k].c);
    printf("\n");
  } else printf("no path\n");
  return 0;
}
