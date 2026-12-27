/* Protection and Access Matrix（保護與存取矩陣）
 * 存取矩陣與其操作（存取、switch、copy、owner、control），
 * 以及四種實作：global table、ACL、capability list、lock-key。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined protection.c
 */
#include <stdio.h>
#include <string.h>

#define ND 3                 /* domain 數：D1 D2 D3 */
#define NF 4                 /* 一般物件數：F1 F2 F3 P（印表機） */
#define NO (NF + ND)         /* domain 本身也是物件（switch、control 用） */

enum { R = 1, W = 2, X = 4, PR = 8, OWNER = 16, SWITCH = 32, CONTROL = 64 };
#define COPY(r) ((unsigned)(r) << 8)    /* r*：可以把 r 複製給別的 domain */

unsigned A[ND][NO];          /* access matrix：A[i][j] = access(Di, Oj) */

/* ---------- 存取矩陣的基本檢查 ---------- */
int allowed(int d, int o, unsigned right) {
  return (A[d][o] & right) == right;    /* 格子裡有這個權利才允許 */
}

int switchDomain(int *cur, int target) {
  if (!allowed(*cur, NF + target, SWITCH)) return 0;   /* 要有 switch 權 */
  *cur = target;                        /* 之後用 Dtarget 那一列的權利 */
  return 1;
}

/* ---------- 修改矩陣：copy、owner、control ---------- */
enum { LIMITED, PROPAGATE, TRANSFER };
int copyRight(int from, int to, int o, unsigned r, int mode) {
  if (!allowed(from, o, COPY(r))) return 0;            /* 來源格要有 r* */
  if (mode == LIMITED) A[to][o] |= r;                  /* 只給 r，不能再往下傳 */
  else A[to][o] |= r | COPY(r);                        /* 連 * 一起給 */
  if (mode == TRANSFER) A[from][o] &= ~(r | COPY(r));  /* 轉移：來源失去這個權利 */
  return 1;
}

int ownerSet(int d, int o, int target, unsigned rights, int add) {
  if (!allowed(d, o, OWNER)) return 0;                 /* 要是這個物件的 owner */
  if (add) A[target][o] |= rights;                     /* 同一欄裡任意加權 */
  else A[target][o] &= ~(rights | COPY(rights));       /* 或拿掉權利（連 * 一起） */
  return 1;
}

int controlRemove(int d, int target, int o, unsigned rights) {
  if (!allowed(d, NF + target, CONTROL)) return 0;     /* 要對 Dtarget 有 control */
  A[target][o] &= ~(rights | COPY(rights));            /* 只能拿掉 Dtarget 列的權利 */
  return 1;
}

/* ---------- 實作一：global table（一串 <domain, object, rights>） ---------- */
typedef struct { int d, o; unsigned rights; } Triple;

int buildGlobal(Triple t[]) {
  int n = 0;
  for (int d = 0; d < ND; d++)
    for (int o = 0; o < NO; o++)
      if (A[d][o]) { t[n].d = d; t[n].o = o; t[n].rights = A[d][o]; n++; }
  return n;                             /* 空格不存，只存非空的格子 */
}

int globalCheck(const Triple t[], int n, int d, int o, unsigned right) {
  for (int i = 0; i < n; i++)
    if (t[i].d == d && t[i].o == o) return (t[i].rights & right) == right;
  return 0;
}

/* ---------- 實作二、三：ACL（依欄切）與 capability list（依列切） ---------- */
typedef struct { int who; unsigned rights; } Entry;   /* ACL：who = domain；C-list：who = 物件 */

int buildACL(int o, Entry acl[]) {
  int n = 0;
  for (int d = 0; d < ND; d++)
    if (A[d][o]) { acl[n].who = d; acl[n].rights = A[d][o]; n++; }
  return n;
}

int buildCList(int d, Entry cl[]) {
  int n = 0;
  for (int o = 0; o < NO; o++)
    if (A[d][o]) { cl[n].who = o; cl[n].rights = A[d][o]; n++; }
  return n;
}

int aclCheck(const Entry acl[], int n, int d, unsigned right, int *steps) {
  for (int i = 0; i < n; i++) {         /* 從物件的 ACL 找這個 domain */
    (*steps)++;
    if (acl[i].who == d) return (acl[i].rights & right) == right;
  }
  return 0;                             /* 串列裡沒有這個 domain：拒絕 */
}

int capCheck(const Entry cl[], int n, int o, unsigned right, int *steps) {
  for (int i = 0; i < n; i++) {         /* 從 domain 的 capability list 找這個物件 */
    (*steps)++;
    if (cl[i].who == o) return (cl[i].rights & right) == right;
  }
  return 0;                             /* 手上沒有這個物件的 capability：拒絕 */
}

/* ---------- 實作四：lock-key ---------- */
#define MAXL 4
typedef struct { unsigned lock[MAXL]; unsigned rights[MAXL]; int n; } LockList;

int lockKeyCheck(const LockList *obj, const unsigned keys[], int nk, unsigned right) {
  for (int i = 0; i < obj->n; i++)      /* 物件上的每一把 lock */
    for (int k = 0; k < nk; k++)        /* 和 domain 手上的每一把 key 比對 */
      if (keys[k] == obj->lock[i] && (obj->rights[i] & right) == right) return 1;
  return 0;
}

/* ---------- 測試 ---------- */
static const char *ONAME[NO] = { "F1", "F2", "F3", "P", "D1", "D2", "D3" };

static void rightsStr(unsigned v, char *s) {
  static const unsigned bit[7] = { OWNER, R, W, X, PR, SWITCH, CONTROL };
  static const char nm[7] = { 'o', 'r', 'w', 'x', 'p', 's', 'c' };
  int k = 0;
  for (int b = 0; b < 7; b++)
    if (v & bit[b]) {
      if (k) s[k++] = ' ';
      s[k++] = nm[b];
      if (v & COPY(bit[b])) s[k++] = '*';
    }
  s[k] = '\0';
}

static void printMatrix(void) {
  char buf[32];
  printf("     ");
  for (int o = 0; o < NO; o++) printf("%-9s", ONAME[o]);
  printf("\n");
  for (int d = 0; d < ND; d++) {
    printf("D%d   ", d + 1);
    for (int o = 0; o < NO; o++) { rightsStr(A[d][o], buf); printf("%-9s", buf); }
    printf("\n");
  }
}

static void reset(void) {
  memset(A, 0, sizeof A);
  A[0][0] = OWNER | R | COPY(R) | W;    /* D1：F1 owner r* w */
  A[0][1] = R;                          /* D1：F2 r */
  A[0][NF + 1] = SWITCH;                /* D1 可以切到 D2 */
  A[1][1] = R | W | COPY(W);            /* D2：F2 r w* */
  A[1][2] = X;                          /* D2：F3 x */
  A[1][3] = PR;                         /* D2：P print */
  A[1][NF + 2] = SWITCH | CONTROL;      /* D2 可以切到 D3，也能控制 D3 */
  A[2][2] = OWNER | R;                  /* D3：F3 owner r */
  A[2][3] = PR;                         /* D3：P print */
}

int main(void) {
  reset();
  printMatrix();

  /* 基本檢查 */
  printf("D1 read F2: %d\n", allowed(0, 1, R));         /* 1 */
  printf("D3 write F1: %d\n", allowed(2, 0, W));        /* 0 */
  int cur = 0, ok;
  ok = switchDomain(&cur, 1);
  printf("D1 switch D2: %d (cur = D%d)\n", ok, cur + 1);                    /* 1，D2 */
  ok = switchDomain(&cur, 0);
  printf("D2 switch D1: %d (cur = D%d)\n", ok, cur + 1);                    /* 0，仍 D2 */

  /* copy 的三種模式：D1 把 read 給 D3（F1 欄） */
  printf("copy limited: %d\n", copyRight(0, 2, 0, R, LIMITED));
  printf("D3 copy read F1 -> D2: %d\n", copyRight(2, 1, 0, R, LIMITED));     /* 0：D3 只有 r 沒有 r* */
  reset();
  ok = copyRight(0, 2, 0, R, PROPAGATE);
  printf("copy propagate: %d, then D3 -> D2: %d\n", ok, copyRight(2, 1, 0, R, LIMITED));  /* 1, 1 */
  reset();
  ok = copyRight(0, 2, 0, R, TRANSFER);
  printf("transfer: %d, D1 read F1 after: %d\n", ok, allowed(0, 0, R));    /* 1, 0 */
  reset();

  /* owner 與 control */
  printf("D3 owner +write F3 to D1: %d\n", ownerSet(2, 2, 0, W, 1));          /* 1 */
  printf("D1 owner +write F3 to D2: %d\n", ownerSet(0, 2, 1, W, 1));          /* 0：D1 不是 F3 的 owner */
  printf("D2 control -print P from D3: %d\n", controlRemove(1, 2, 3, PR));    /* 1 */
  printf("D3 print P after: %d\n", allowed(2, 3, PR));                        /* 0 */
  printf("D1 control -read F2 from D2: %d\n", controlRemove(0, 1, 1, R));     /* 0 */
  printMatrix();
  reset();

  /* 四種實作查同一件事：D2 能不能 write F2？D3 能不能 read F1？ */
  Triple t[ND * NO];
  int nt = buildGlobal(t);
  printf("global table: %d entries (matrix has %d cells)\n", nt, ND * NO);    /* 10, 21 */
  printf("global D2 write F2: %d, D3 read F1: %d\n",
         globalCheck(t, nt, 1, 1, W), globalCheck(t, nt, 2, 0, R));           /* 1, 0 */

  Entry acl[ND], cl[NO];
  int steps = 0, na = buildACL(1, acl);
  ok = aclCheck(acl, na, 1, W, &steps);
  printf("ACL(F2) has %d entries; D2 write: %d after %d steps\n", na, ok, steps);      /* 2; 1, 2 */
  steps = 0;
  na = buildACL(0, acl);
  ok = aclCheck(acl, na, 2, R, &steps);
  printf("ACL(F1) has %d entries; D3 read: %d after %d steps\n", na, ok, steps);       /* 1; 0, 1 */
  steps = 0;
  int nc = buildCList(1, cl);
  ok = capCheck(cl, nc, 1, W, &steps);
  printf("C-list(D2) has %d entries; F2 write: %d after %d steps\n", nc, ok, steps);   /* 4; 1, 1 */
  steps = 0;
  nc = buildCList(2, cl);
  ok = capCheck(cl, nc, 0, R, &steps);
  printf("C-list(D3) has %d entries; F1 read: %d after %d steps\n", nc, ok, steps);   /* 2; 0, 2 */

  /* lock-key：F1 有兩把 lock，換掉 lock 就撤銷了所有持有舊 key 的 domain */
  LockList f1 = { { 0x5A, 0x3C }, { R | W, R }, 2 };
  unsigned keysD1[] = { 0x5A }, keysD3[] = { 0x3C, 0x77 };
  printf("lock-key D1 write F1: %d, D3 read F1: %d, D3 write F1: %d\n",
         lockKeyCheck(&f1, keysD1, 1, W), lockKeyCheck(&f1, keysD3, 2, R),
         lockKeyCheck(&f1, keysD3, 2, W));                                    /* 1, 1, 0 */
  f1.lock[1] = 0x99;                    /* 撤銷：換掉第二把 lock */
  printf("after changing lock: D3 read F1: %d\n", lockKeyCheck(&f1, keysD3, 2, R));   /* 0 */
  return 0;
}
