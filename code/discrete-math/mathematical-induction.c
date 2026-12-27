/* Mathematical and Structural Induction（數學歸納法與結構歸納法）
 * 這個檔案只用來編譯驗證，頁面上的片段與動畫右側的程式碼都從這裡取出。
 * gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined mathematical-induction.c
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ---------- 1. 骨牌：用程式「一張一張推倒」 ---------- */
typedef struct {
  const char *name;
  long long (*first)(int n0);              /* 基底：直接算出 n0 時的量 */
  long long (*next)(int k, long long v);   /* 歸納步：由 k 的量算出 k+1 的量 */
  int (*holds)(int n, long long v);        /* 檢查 P(n) 是否成立 */
} Prop;

int induct(const Prop *P, int n0, int N) {
  long long v = P->first(n0);                /* 基底：直接算 */
  if (!P->holds(n0, v)) return n0;           /* 基底不成立：第一張骨牌就沒倒 */
  for (int k = n0; k < N; k++) {             /* 每一圈：已知 P(k)，推 P(k+1) */
    v = P->next(k, v);                       /* 由第 k 項算第 k+1 項 */
    if (!P->holds(k + 1, v)) return k + 1;   /* 骨牌鏈斷在 k+1 */
  }
  return -1;                                 /* n0..N 全部倒下 */
}

/* 1 + 2 + ... + n = n(n+1)/2 */
long long sumFirst(int n0) {
  long long s = 0;
  for (int i = 1; i <= n0; i++) s += i;
  return s;
}
long long sumNext(int k, long long v) { return v + (k + 1); }      /* S(k+1) = S(k) + (k+1) */
int sumHolds(int n, long long v) { return v == (long long)n * (n + 1) / 2; }

/* 1² + 2² + ... + n² = n(n+1)(2n+1)/6 */
long long sqFirst(int n0) {
  long long s = 0;
  for (int i = 1; i <= n0; i++) s += (long long)i * i;
  return s;
}
long long sqNext(int k, long long v) { return v + (long long)(k + 1) * (k + 1); }
int sqHolds(int n, long long v) { return v == (long long)n * (n + 1) * (2 * n + 1) / 6; }

/* 2^n > n² */
long long powFirst(int n0) { return 1LL << n0; }
long long powNext(int k, long long v) { (void)k; return 2 * v; }   /* 2^(k+1) = 2·2^k */
int powHolds(int n, long long v) { return v > (long long)n * n; }

/* n! > 2^n */
long long factFirst(int n0) {
  long long f = 1;
  for (int i = 2; i <= n0; i++) f *= i;
  return f;
}
long long factNext(int k, long long v) { return v * (k + 1); }     /* (k+1)! = (k+1)·k! */
int factHolds(int n, long long v) { return v > (1LL << n); }

/* 7 | 2^(3n) − 1：只記 2^(3n) mod 7 */
long long sevenFirst(int n0) {
  long long r = 1;
  for (int i = 0; i < n0; i++) r = r * 8 % 7;
  return r;
}
long long sevenNext(int k, long long v) { (void)k; return v * 8 % 7; }  /* 2^(3k+3) = 8·2^(3k) */
int sevenHolds(int n, long long v) { (void)n; return (v - 1) % 7 == 0; }

/* 6 | n³ − n */
long long cubeFirst(int n0) { return (long long)n0 * n0 * n0 - n0; }
long long cubeNext(int k, long long v) { return v + 3LL * k * (k + 1); } /* (k+1)³−(k+1) = (k³−k) + 3k(k+1) */
int cubeHolds(int n, long long v) { (void)n; return v % 6 == 0; }

/* 郵票 4、5：弱歸納版本，由 k 的湊法 (x 張 4, y 張 5) 改出 k+1 的湊法 */
int stampNext(int *x, int *y) {
  if (*x > 0) { (*x)--; (*y)++; return 1; }      /* 情況 1：拿掉一張 4、換成一張 5 */
  if (*y >= 3) { *y -= 3; *x += 4; return 1; }   /* 情況 2：三張 5（15）換成四張 4（16） */
  return 0;                                      /* 沒有 4、5 又少於三張：推不下去 */
}

int stampChain(int n0, int x, int y, int N) {
  if (4 * x + 5 * y != n0) return n0;            /* 基底給的湊法要真的等於 n0 */
  for (int k = n0; k < N; k++)
    if (!stampNext(&x, &y)) return k + 1;        /* 骨牌鏈斷在 k+1 */
  return -1;
}

/* ---------- 2. 強歸納：用 a、b 湊出 n ---------- */
/* reach[m] = m 能不能寫成 a·x + b·y（x, y ≥ 0）；連續 a 個都可以之後就全部可以 */
int frobenius(int a, int b, int reach[], int maxM) {
  int run = 0;
  reach[0] = 1;
  for (int m = 1; m <= maxM; m++) {
    reach[m] = (m >= a && reach[m - a]) || (m >= b && reach[m - b]);
    run = reach[m] ? run + 1 : 0;
    if (run == a) return m - a;          /* m−a+1 .. m 連續 a 個：最大湊不出的是 m − a */
  }
  return -1;                             /* gcd(a, b) > 1：永遠湊不滿 a 個 */
}

/* 依強歸納的證明構造 n = a·x + b·y；F 是最大湊不出的金額 */
int express(int n, int a, int b, int F, int *x, int *y) {
  if (n <= F + a) {                                /* 基底：F+1..F+a（以及更小的）直接找 */
    for (int j = 0; b * j <= n; j++)
      if ((n - b * j) % a == 0) { *x = (n - b * j) / a; *y = j; return 1; }
    return 0;                                      /* 湊不出 */
  }
  if (!express(n - a, a, b, F, x, y)) return 0;    /* 強歸納：用 P(n − a)，n − a ≥ F + 1 */
  (*x)++;                                          /* 再加一張 a */
  return 1;
}

/* 每個 n ≥ 2 都是質數的乘積：強歸納（n = d·(n/d)，兩個因數都比 n 小） */
int factorPrint(int n) {
  for (int d = 2; (long long)d * d <= n; d++)
    if (n % d == 0)                                /* n 是合數：拆成兩個較小的數 */
      return factorPrint(d) + factorPrint(n / d);  /* 兩邊都用歸納假設 */
  printf("%d ", n);                                /* 基底：n 本身是質數 */
  return 1;                                        /* 回傳質因數個數 */
}

/* ---------- 3. 遞迴定義與結構歸納 ---------- */
typedef struct Node {
  struct Node *left, *right;
} Node;

/* 遞迴定義的函數：照樹的遞迴定義寫，證明時也照同樣的分情況 */
int nodes(const Node *t) {
  if (t == NULL) return 0;                          /* 基底：空樹 */
  return 1 + nodes(t->left) + nodes(t->right);      /* 遞迴步：根 + 兩棵子樹 */
}

int height(const Node *t) {
  if (t == NULL) return -1;                         /* 空樹高度 −1，單一節點高度 0 */
  int hl = height(t->left), hr = height(t->right);
  return 1 + (hl > hr ? hl : hr);
}

/* 括號字串：B → ε | (B) | BB。檢查「左右個數相等、每個前綴左 ≥ 右」 */
int balanced(const char *s) {
  int depth = 0;
  for (int i = 0; s[i] != '\0'; i++) {
    depth += (s[i] == '(') ? 1 : -1;
    if (depth < 0) return 0;                        /* 某個前綴右括號比較多 */
  }
  return depth == 0;                                /* 全部左右個數相等 */
}

/* 字串反轉的遞迴定義：ε^R = ε，(wa)^R = a w^R */
void reverseRec(const char *w, int len, char *out) {
  if (len == 0) { out[0] = '\0'; return; }          /* 基底：空字串 */
  out[0] = w[len - 1];                              /* 最後一個字元 a 放最前面 */
  reverseRec(w, len - 1, out + 1);                  /* 後面接 w^R */
}

/* ---------- 4. 迴圈不變量：歸納法證明程式正確 ---------- */
long long sumTo(int n) {
  long long s = 0;
  int i = 0;
  /* 不變量：每次檢查條件時 s = 1 + 2 + ... + i = i(i+1)/2 */
  while (i < n) {
    i++;
    s += i;                                         /* 維持：s 加上新的 i */
  }
  return s;                                         /* 結束時 i = n，所以 s = n(n+1)/2 */
}

/* ---------- 測試 ---------- */
static Node pool[4096];
static int used;

static Node *randomTree(int n) {                    /* n 個節點的隨機二元樹 */
  if (n == 0) return NULL;
  Node *t = &pool[used++];
  int l = rand() % n;
  t->left = randomTree(l);
  t->right = randomTree(n - 1 - l);
  return t;
}

static int leaves(const Node *t) {
  if (t == NULL) return 0;
  if (!t->left && !t->right) return 1;
  return leaves(t->left) + leaves(t->right);
}

static int isFull(const Node *t) {                  /* 每個節點 0 或 2 個子節點 */
  if (t == NULL) return 1;
  if ((t->left == NULL) != (t->right == NULL)) return 0;
  return isFull(t->left) && isFull(t->right);
}

static Node *randomFull(int internal) {             /* internal 個內部節點的滿二元樹 */
  Node *t = &pool[used++];
  if (internal == 0) { t->left = t->right = NULL; return t; }
  int l = rand() % internal;
  t->left = randomFull(l);
  t->right = randomFull(internal - 1 - l);
  return t;
}

int main(void) {
  const Prop props[] = {
    {"1+...+n = n(n+1)/2", sumFirst, sumNext, sumHolds},
    {"1^2+...+n^2 = n(n+1)(2n+1)/6", sqFirst, sqNext, sqHolds},
    {"2^n > n^2", powFirst, powNext, powHolds},
    {"n! > 2^n", factFirst, factNext, factHolds},
    {"7 | 2^(3n) - 1", sevenFirst, sevenNext, sevenHolds},
    {"6 | n^3 - n", cubeFirst, cubeNext, cubeHolds},
  };
  printf("== 骨牌（n0 -> 第一張沒倒的骨牌，-1 表示到 20 都倒）\n");
  for (int p = 0; p < 6; p++) {
    printf("%-32s", props[p].name);
    for (int n0 = 0; n0 <= 6; n0++) printf(" n0=%d:%3d", n0, induct(&props[p], n0, 20));
    printf("\n");
  }
  printf("郵票 4,5：n0=12 (3,0) -> %d；n0=8 (2,0) -> %d\n", stampChain(12, 3, 0, 60), stampChain(8, 2, 0, 60));

  printf("== 強歸納：Frobenius\n");
  int reach[512];
  int pairs[][2] = {{4, 5}, {5, 7}, {3, 8}, {3, 5}, {4, 6}, {9, 10}};
  for (int i = 0; i < 6; i++) {
    int a = pairs[i][0], b = pairs[i][1];
    int F = frobenius(a, b, reach, 500);
    printf("a=%d b=%d F=%d (ab-a-b=%d)", a, b, F, a * b - a - b);
    if (F >= 0) {
      int bad = 0;
      for (int n = F + 1; n <= 300; n++) {
        int x, y;
        if (!express(n, a, b, F, &x, &y) || a * x + b * y != n || x < 0 || y < 0) bad++;
      }
      int x, y;
      printf(" express(F)=%d bad=%d", express(F, a, b, F, &x, &y), bad);
      if (express(100, a, b, F, &x, &y)) printf(" 100=%d*%d+%d*%d", a, x, b, y);
    }
    printf("\n");
  }
  printf("60 的質因數：");
  int c = factorPrint(60);
  printf("(%d 個)\n", c);

  printf("== 結構歸納\n");
  srand(7);
  int bad = 0;
  for (int it = 0; it < 2000; it++) {
    used = 0;
    Node *t = randomTree(rand() % 60);
    int n = nodes(t), h = height(t);
    if (n > (1 << (h + 1)) - 1) bad++;
  }
  printf("隨機二元樹 n <= 2^(h+1)-1 違反次數：%d\n", bad);
  bad = 0;
  for (int it = 0; it < 2000; it++) {
    used = 0;
    int in = rand() % 40;
    Node *t = randomFull(in);
    if (!isFull(t) || leaves(t) != in + 1 || nodes(t) != 2 * in + 1) bad++;
  }
  printf("滿二元樹 leaves = internal + 1 違反次數：%d\n", bad);
  const char *tests[] = {"", "()", "(())()", "())(", "((()", ")("};
  for (int i = 0; i < 6; i++) printf("balanced(\"%s\") = %d\n", tests[i], balanced(tests[i]));
  char out[64];
  reverseRec("induction", 9, out);
  printf("reverse(induction) = %s，長度 %zu\n", out, strlen(out));

  printf("== 迴圈不變量\n");
  for (int n = 0; n <= 5; n++) printf("sumTo(%d) = %lld\n", n, sumTo(n));
  return 0;
}
