/* C 語言與資料結構程式基礎：頁面上的片段與動畫程式碼都從這個檔案取出
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined c-cpp-programming.c
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <limits.h>

/* ===================== 1. 指標與陣列 ===================== */

void pointerBasics(void) {
  int a[5] = {10, 20, 30, 40, 50};
  int *p = a;                          /* 陣列名稱當值用 = &a[0] */
  printf("%d %d %d\n", a[2], *(a + 2), p[2]);   /* 同一格的三種寫法：30 30 30 */
  printf("%d\n", *p + 3);              /* 先取值再加：10 + 3 = 13 */
  printf("%d\n", *(p + 3));            /* 先移 3 格再取值：40 */
  printf("%d\n", (int)(&a[4] - p));    /* 指標相減 = 差幾個元素：4 */
}

size_t sizeInFunc(int *arr) {          /* 寫成 int arr[] 也一樣，arr 其實是指標 */
  return sizeof(arr);                  /* 只得到指標的大小 */
}

void sizeofDemo(void) {
  int a[10] = {0};
  int *p = a;
  printf("%zu %zu\n", sizeof(a), sizeof(p));      /* 40 8：整個陣列 vs 一個指標 */
  printf("%zu\n", sizeof(a) / sizeof(a[0]));      /* 10：元素個數，只在宣告陣列的地方有效 */
  printf("%zu\n", sizeInFunc(a));                 /* 8：傳進函式後只剩指標 */
}

int sumByPointer(int *a, int n) {
  int *p = a;
  int sum = 0;
  while (p < a + n) {                  /* a + n 是最後一格的下一格 */
    sum += *p;
    p++;                               /* 往後一個 int，不是 1 byte */
  }
  return sum;
}

void rowPointer(void) {
  int num[2][3] = { {6, 5, 4}, {3, 2, 1} };
  int (*p)[3];                         /* p 指向「3 個 int 的陣列」，p++ 跳一整列 */
  for (p = num; p < num + 2; p++)
    (*p)[2] = 0;                       /* 每一列的第 3 個改成 0 */
  for (int i = 0; i < 2; i++)
    printf("%d %d %d\n", num[i][0], num[i][1], num[i][2]);
}

/* ===================== 2. 字串 ===================== */

void stringBasics(void) {
  char s[] = "hello";                  /* 陣列：6 格（含 '\0'），內容可以改 */
  const char *t = "hello";             /* 指向字串常數：內容不能改 */
  s[0] = 'H';
  printf("%s %s\n", s, t);
  printf("%zu %zu\n", sizeof(s), strlen(s));      /* 6 5：sizeof 含 '\0'，strlen 不含 */
}

size_t myStrlen(const char *s) {
  const char *p = s;
  while (*p != '\0')
    p++;
  return p - s;                        /* 走了幾格就是長度 */
}

char *myStrcpy(char *dst, const char *src) {
  char *d = dst;
  while ((*d++ = *src++) != '\0')      /* 連 '\0' 一起複製，dst 要夠大 */
    ;
  return dst;
}

int myStrcmp(const char *a, const char *b) {
  while (*a != '\0' && *a == *b) {
    a++;
    b++;
  }
  return (unsigned char)*a - (unsigned char)*b;   /* 負、0、正 */
}

void reverseStr(char *str) {
  char *end = str;
  char temp;
  if (str) {
    while (*end)
      ++end;                           /* end 走到 '\0' */
    --end;                             /* 退回最後一個字元 */
    while (str < end) {
      temp = *str;
      *str++ = *end;
      *end-- = temp;
    }
  }
}

char *myStrdup(const char *s) {
  char *p = malloc(strlen(s) + 1);     /* +1 放 '\0' */
  if (p != NULL)
    strcpy(p, s);
  return p;                            /* 呼叫端用完要 free */
}

/* ===================== 3. struct 與自我參考結構 ===================== */

typedef struct {
  char name[20];
  int score;
} Student;

void structDemo(void) {
  Student s = {"Amy", 90};
  Student *sp = &s;
  sp->score += 5;                      /* 等同 (*sp).score += 5 */
  printf("%s %d %d\n", s.name, s.score, (*sp).score);
}

typedef struct node {
  int data;
  struct node *next;                   /* 指向同型別的結構：自我參考 */
} Node;

Node *buildList(int *v, int n) {
  Node *head = NULL;
  for (int i = n - 1; i >= 0; i--) {
    Node *p = malloc(sizeof(Node));
    p->data = v[i];
    p->next = head;
    head = p;
  }
  return head;
}

void freeList(Node *head) {
  while (head != NULL) {
    Node *next = head->next;           /* 先記住下一個 */
    free(head);
    head = next;
  }
}

#if 0
/* ---- 錯誤示範：只放在這裡說明，不編譯 ---- */
void freeHeadOnly(Node *head) {
  free(head);                          /* 只放掉第一個，其他節點沒人指著：memory leak */
}

void freeListWrong(Node *head) {
  while (head != NULL) {
    free(head);
    head = head->next;                 /* head 已經 free，再讀它：dangling pointer */
  }
}

void leakDemo(void) {
  int *p = malloc(sizeof(int));
  p = malloc(sizeof(int));             /* 第一塊沒有人指著了：memory leak */
  free(p);
}

void danglingDemo(void) {
  int *p = malloc(sizeof(int));
  int *q = p;
  free(p);
  *q = 5;                              /* q 是 dangling pointer：寫入已釋放的記憶體 */
  free(q);                             /* 同一塊 free 兩次：double free */
}
#endif

/* ===================== 4. 動態記憶體 ===================== */

void mallocDemo(int n) {
  int *a = malloc(n * sizeof(int));    /* 內容是垃圾值 */
  int *b = calloc(n, sizeof(int));     /* 全部清成 0 */
  if (a == NULL || b == NULL) {
    free(a);
    free(b);
    return;
  }
  for (int i = 0; i < n; i++)
    a[i] = i * i;
  printf("%d %d\n", a[n - 1], b[n - 1]);
  free(a);
  free(b);
  a = NULL;                            /* free 後設成 NULL，避免 dangling pointer */
  b = NULL;
}

/* ===================== 5. const 與指標 ===================== */

void constDemo(int a, int b) {
  const int *p1 = &a;                  /* 不能透過 p1 改內容，p1 可以改指別處 */
  int *const p2 = &b;                  /* p2 不能改指別處，可以透過 p2 改內容 */
  /* *p1 = 5;   編譯錯誤：p1 指向 const int */
  /* p2 = &a;   編譯錯誤：p2 是 const 指標 */
  p1 = &b;                             /* 合法：改 p1 自己 */
  *p2 *= 2;                            /* 合法：透過 p2 改 b */
  printf("%d %d %d\n", a, b, *p1);
}

/* ===================== 6. 傳值與傳址 ===================== */

void swapByValue(int x, int y) {
  int t = x;                           /* x、y 是 a、b 的複本 */
  x = y;
  y = t;
}

void swapByAddress(int *x, int *y) {
  int t = *x;                          /* x、y 存的是 a、b 的位址 */
  *x = *y;
  *y = t;
}

void swapDemo(int a, int b) {
  swapByValue(a, b);
  printf("%d %d\n", a, b);             /* 沒換：只換了複本 */
  swapByAddress(&a, &b);
  printf("%d %d\n", a, b);             /* 換了 */
}

void insertFront(Node **head, int x) {
  Node *p = malloc(sizeof(Node));
  p->data = x;
  p->next = *head;
  *head = p;                           /* 改到呼叫端的 head */
}

/* ===================== 7. static 區域變數 ===================== */

int counter(void) {
  static int count = 0;                /* 只在程式開始時初始化一次 */
  int local = 0;                       /* 每次呼叫都重新變成 0 */
  count++;
  local++;
  return count * 10 + local;
}

/* ===================== 8. 位元運算與數值表示 ===================== */

int lowbit(int x) {
  return x & -x;                       /* 只留最右邊的 1 */
}

int clearLowest(int x) {
  return x & (x - 1);                  /* 把最右邊的 1 清掉 */
}

int countOnes(unsigned x) {
  int c = 0;
  while (x != 0) {
    x &= x - 1;                        /* 每圈清掉一個 1 */
    c++;
  }
  return c;
}

int isPowerOfTwo(int x) {
  return x > 0 && (x & (x - 1)) == 0;  /* 2 的次方只有一個 1 */
}

long long power(long long a, int b) {
  long long c = 1;
  for (; b > 0; b >>= 1) {             /* 每次看 b 的最低位元 */
    if (b & 1)
      c *= a;
    a *= a;
  }
  return c;
}

void formatDemo(void) {
  int n = 025;                         /* 0 開頭是八進位：2 * 8 + 5 = 21 */
  printf("%d %o %x %X\n", n, n, n, n); /* 21 25 15 15 */
  printf("%#o %#x\n", n, n);           /* 025 0x15 */
  printf("%d %X\n", 250, 250);         /* 250 FA */
  printf("%c %d\n", 'A' + 2, 'A');     /* C 65 */
  printf("%d\n", -8 >> 1);             /* 有號右移：gcc 補符號位元，-4 */
}

/* ===================== 9. 寫小程式 ===================== */

int reverseInt(int x) {
  long long r = 0;
  while (x != 0) {
    r = r * 10 + x % 10;               /* 取最後一位接到尾巴 */
    x /= 10;
  }
  if (r < INT_MIN || r > INT_MAX)
    return 0;
  return (int)r;
}

int largestFactor(int n) {
  int f = n - 1;
  while (n % f != 0)                   /* 不整除就繼續往下找 */
    f--;
  return f;
}

/* ===================== 測試 ===================== */

int main(void) {
  pointerBasics();
  sizeofDemo();
  int v[] = {3, 1, 4, 1, 5};
  printf("sum = %d\n", sumByPointer(v, 5));
  rowPointer();

  stringBasics();
  char buf[16];
  myStrcpy(buf, "data");
  printf("%zu %s %d %d\n", myStrlen(buf), buf, myStrcmp("abc", "abd") < 0, myStrcmp("abc", "abc"));
  char s[] = "13579";
  reverseStr(s);
  printf("%s %d\n", s, atoi(s) % 10);
  char *d = myStrdup("copy");
  printf("%s\n", d);
  free(d);

  structDemo();
  Node *head = buildList(v, 3);
  insertFront(&head, 9);
  for (Node *p = head; p != NULL; p = p->next)
    printf("%d ", p->data);
  printf("\n");
  freeList(head);

  mallocDemo(4);
  constDemo(10, 20);
  swapDemo(3, 7);

  int c1 = counter();
  int c2 = counter();
  int c3 = counter();
  printf("%d %d %d\n", c1, c2, c3);

  printf("%d %d %d %d %d\n", lowbit(48), clearLowest(48), countOnes(0xF0u), isPowerOfTwo(64), isPowerOfTwo(48));
  printf("%lld\n", power(2, 13));
  formatDemo();

  printf("%d %d %d %d\n", reverseInt(123), reverseInt(-123), reverseInt(120), reverseInt(1534236469));
  printf("%d %d\n", largestFactor(24), largestFactor(13));
  return 0;
}
