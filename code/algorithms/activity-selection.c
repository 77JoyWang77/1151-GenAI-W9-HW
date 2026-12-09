/* Activity Selection（活動選擇問題）完整程式
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined activity-selection.c
   內容：最早結束的貪婪法（迭代版、遞迴版）、各種貪婪準則的通用版、
         帶權活動選擇（DP + 二分搜尋 p(j)）、最少教室數，並用暴力枚舉子集驗算 */
#include <stdio.h>
#include <stdlib.h>

#define MAXN 16

typedef struct {
  char name;   /* 活動名稱 A、B、C… */
  int s, f;    /* 佔用半開區間 [s, f) */
  int w;       /* 權重（帶權版才用） */
} Act;

/* 兩個活動相容：一個結束時另一個才開始（[1,4) 和 [4,6) 相接，不算重疊） */
int compatible(Act x, Act y) {
  return x.s >= y.f || y.s >= x.f;
}

int byFinish(const void *p, const void *q) {
  const Act *x = p, *y = q;
  if (x->f != y->f) return x->f - y->f;
  return x->s - y->s;
}

/* 迭代版：依結束時間排序後，由左到右掃一次 */
int greedySelect(Act a[], int n, int sel[]) {
  qsort(a, n, sizeof(Act), byFinish);   /* 依結束時間排序：O(n log n) */
  int cnt = 0, last = -1;               /* last：最後一個選進來的活動 */
  for (int i = 0; i < n; i++) {
    if (last == -1 || a[i].s >= a[last].f) {   /* 在上一個選的活動結束後才開始 */
      sel[cnt++] = i;
      last = i;
    }                                   /* 否則和 a[last] 重疊，跳過 */
  }
  return cnt;
}

/* 遞迴版（a 已依結束時間排序）：剛選了 a[k]，從 k + 1 開始找第一個相容的 */
int recSelect(const Act a[], int k, int n, int sel[], int cnt) {
  int m = k + 1;
  while (m < n && a[m].s < a[k].f)      /* 和 a[k] 重疊，跳過 */
    m++;
  if (m >= n) return cnt;               /* 後面沒有相容的活動了 */
  sel[cnt++] = m;
  return recSelect(a, m, n, sel, cnt);
}
/* 呼叫方式：sel[0] = 0; cnt = recSelect(a, 0, n, sel, 1);（第一個結束的一定選） */

/* ---------- 各種貪婪準則：每次從「還沒被排除」的活動中挑 key 最小的 ---------- */
enum { EARLIEST_FINISH, EARLIEST_START, SHORTEST, FEWEST_CONFLICTS, LATEST_START, LATEST_FINISH };

int key(const Act a[], const int alive[], int n, int i, int rule) {
  switch (rule) {
  case EARLIEST_FINISH: return a[i].f;
  case EARLIEST_START:  return a[i].s;
  case SHORTEST:        return a[i].f - a[i].s;
  case LATEST_START:    return -a[i].s;   /* 取最大 = 取負號後最小 */
  case LATEST_FINISH:   return -a[i].f;
  default: {                            /* FEWEST_CONFLICTS：和多少個剩下的活動重疊 */
    int c = 0;
    for (int j = 0; j < n; j++)
      if (j != i && alive[j] && !compatible(a[i], a[j])) c++;
    return c;
  }
  }
}

int genericGreedy(const Act a[], int n, int rule, int sel[]) {
  int alive[MAXN], cnt = 0;
  for (int i = 0; i < n; i++) alive[i] = 1;
  for (;;) {
    int best = -1;
    for (int i = 0; i < n; i++)         /* 挑 key 最小的；平手取編號小的 */
      if (alive[i] && (best == -1 || key(a, alive, n, i, rule) < key(a, alive, n, best, rule)))
        best = i;
    if (best == -1) break;              /* 沒有剩下的活動 */
    sel[cnt++] = best;
    alive[best] = 0;
    for (int i = 0; i < n; i++)         /* 排除和 best 重疊的活動 */
      if (alive[i] && !compatible(a[i], a[best])) alive[i] = 0;
  }
  return cnt;
}

/* ---------- 帶權活動選擇（weighted interval scheduling） ---------- */
/* a[1..n] 已依結束時間排序；p(j)：f_i <= s_j 的最大 i（i < j），沒有就是 0 */
int computeP(const Act a[], int j) {
  int lo = 1, hi = j - 1, ans = 0;      /* f 已排序，可以二分搜尋 */
  while (lo <= hi) {
    int mid = (lo + hi) / 2;
    if (a[mid].f <= a[j].s) { ans = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  return ans;
}

/* M[j]：只考慮前 j 個活動時的最大總權重 */
int weightedSchedule(const Act a[], int n, int p[], int M[]) {
  M[0] = 0;
  for (int j = 1; j <= n; j++) {
    p[j] = computeP(a, j);
    int take = a[j].w + M[p[j]];        /* 選 j：前面只剩 1..p(j) 可以用 */
    int skip = M[j - 1];                /* 不選 j */
    M[j] = take > skip ? take : skip;
  }
  return M[n];
}

/* 從 M 表倒推選了哪些活動（印出時是由後往前） */
void findSolution(const Act a[], const int p[], const int M[], int j) {
  while (j > 0) {
    if (a[j].w + M[p[j]] >= M[j - 1]) { /* 選 j 比較好（平手也選） */
      printf("%c ", a[j].name);
      j = p[j];
    } else {
      j = j - 1;
    }
  }
}

/* ---------- 最少教室數（interval partitioning） ---------- */
int cmpInt(const void *p, const void *q) {
  return *(const int *)p - *(const int *)q;
}

/* 開始、結束時間各自排序，掃描時間軸：同時進行的活動數最大值 = 最少教室數 */
int minRooms(const Act a[], int n) {
  int st[MAXN], fi[MAXN], rooms = 0, best = 0, j = 0;
  for (int i = 0; i < n; i++) { st[i] = a[i].s; fi[i] = a[i].f; }
  qsort(st, n, sizeof(int), cmpInt);
  qsort(fi, n, sizeof(int), cmpInt);
  for (int i = 0; i < n; i++) {
    while (j < n && fi[j] <= st[i]) {   /* 在這個開始時間之前結束的，教室空出來 */
      rooms--;
      j++;
    }
    rooms++;                            /* 新活動佔一間 */
    if (rooms > best) best = rooms;
  }
  return best;
}

/* ---------- 暴力驗算：枚舉所有子集 ---------- */
int bruteMax(const Act a[], int n, int weighted) {
  int best = 0;
  for (int mask = 0; mask < (1 << n); mask++) {
    int ok = 1, val = 0;
    for (int i = 0; i < n && ok; i++) {
      if (!(mask >> i & 1)) continue;
      val += weighted ? a[i].w : 1;
      for (int j = i + 1; j < n; j++)
        if ((mask >> j & 1) && !compatible(a[i], a[j])) { ok = 0; break; }
    }
    if (ok && val > best) best = val;
  }
  return best;
}

int bruteDepth(const Act a[], int n) {  /* 每個時間點有幾個活動同時進行，取最大 */
  int best = 0;
  for (int t = 0; t < 64; t++) {
    int c = 0;
    for (int i = 0; i < n; i++) if (a[i].s <= t && t < a[i].f) c++;
    if (c > best) best = c;
  }
  return best;
}

void randomActs(Act a[], int n) {
  for (int i = 0; i < n; i++) {
    a[i].name = (char)('A' + i);
    a[i].s = rand() % 20;
    a[i].f = a[i].s + 1 + rand() % 8;
    a[i].w = 1 + rand() % 9;
  }
}

void printActs(const char *title, const Act a[], int n) {
  printf("%s：", title);
  for (int i = 0; i < n; i++) printf("%c[%d,%d) ", a[i].name, a[i].s, a[i].f);
  printf("\n");
}

static const char *RULE[] = { "最早結束", "最早開始", "最短", "最少衝突", "最晚開始", "最晚結束" };

void runRules(const char *title, const Act in[], int n) {
  int sel[MAXN];
  printActs(title, in, n);
  printf("  暴力最佳：%d 個\n", bruteMax(in, n, 0));
  for (int r = 0; r <= LATEST_FINISH; r++) {
    int c = genericGreedy(in, n, r, sel);
    printf("  %s：%d 個 {", RULE[r], c);
    for (int k = 0; k < c; k++) printf(" %c", in[sel[k]].name);
    printf(" }\n");
  }
}

int main(void) {
  /* 頁面上的例子：9 個活動 */
  Act ex[] = { {'A', 4, 7, 0}, {'B', 0, 3, 0}, {'C', 2, 5, 0}, {'D', 6, 9, 0}, {'E', 1, 8, 0},
               {'F', 8, 11, 0}, {'G', 3, 4, 0}, {'H', 9, 12, 0}, {'I', 5, 10, 0} };
  int n = 9, sel[MAXN];
  runRules("例子", ex, n);
  Act b[MAXN];
  for (int i = 0; i < n; i++) b[i] = ex[i];
  int c = greedySelect(b, n, sel);
  printActs("依結束時間排序", b, n);
  printf("迭代版選了 %d 個：", c);
  for (int k = 0; k < c; k++) printf("%c ", b[sel[k]].name);
  sel[0] = 0;
  c = recSelect(b, 0, n, sel, 1);
  printf("\n遞迴版選了 %d 個：", c);
  for (int k = 0; k < c; k++) printf("%c ", b[sel[k]].name);
  printf("\n最少教室數 = %d（最大重疊深度 %d）\n\n", minRooms(ex, n), bruteDepth(ex, n));

  /* 反例 */
  Act cs[] = { {'A', 0, 9, 0}, {'B', 1, 3, 0}, {'C', 4, 6, 0}, {'D', 6, 8, 0} };
  runRules("最早開始的反例", cs, 4);
  Act cl[] = { {'A', 0, 5, 0}, {'B', 4, 7, 0}, {'C', 6, 11, 0} };
  runRules("最短的反例", cl, 3);
  Act cc[] = { {'A', 0, 2, 0}, {'B', 2, 4, 0}, {'C', 4, 6, 0}, {'D', 6, 8, 0},
               {'E', 1, 3, 0}, {'F', 1, 3, 0}, {'G', 1, 3, 0}, {'H', 3, 5, 0},
               {'I', 5, 7, 0}, {'J', 5, 7, 0}, {'K', 5, 7, 0} };
  runRules("最少衝突的反例", cc, 11);

  /* 帶權版的例子（已依結束時間排序，a[0] 不用） */
  Act w[] = { {' ', 0, 0, 0}, {'B', 0, 3, 2}, {'D', 1, 5, 4}, {'F', 4, 6, 4}, {'A', 2, 8, 7},
              {'C', 6, 9, 2}, {'E', 7, 11, 5} };
  int p[MAXN], M[MAXN], wn = 6;
  int best = weightedSchedule(w, wn, p, M);
  printf("\n帶權版：\n j  : ");
  for (int j = 0; j <= wn; j++) printf("%3d", j);
  printf("\n p(j): ");
  for (int j = 1; j <= wn; j++) printf("%3d", p[j]);
  printf("\n M[j]: ");
  for (int j = 0; j <= wn; j++) printf("%3d", M[j]);
  printf("\n最大總權重 %d（暴力 %d），選了：", best, bruteMax(w + 1, wn, 1));
  findSolution(w, p, M, wn);
  printf("\n");

  /* 隨機測試：貪婪 vs 暴力 */
  srand(12345);
  int bad[6] = { 0 }, badW = 0, badR = 0, tests = 3000;
  for (int t = 0; t < tests; t++) {
    Act a[MAXN], s2[MAXN + 1];
    int m = 1 + rand() % 10;
    randomActs(a, m);
    int opt = bruteMax(a, m, 0);
    for (int r = 0; r <= LATEST_FINISH; r++)
      if (genericGreedy(a, m, r, sel) != opt) bad[r]++;
    for (int i = 0; i < m; i++) b[i] = a[i];
    if (greedySelect(b, m, sel) != opt) bad[0] += 100;
    sel[0] = 0;
    if (recSelect(b, 0, m, sel, 1) != opt) bad[0] += 100;
    for (int i = 0; i < m; i++) s2[i + 1] = b[i];
    if (weightedSchedule(s2, m, p, M) != bruteMax(a, m, 1)) badW++;
    if (minRooms(a, m) != bruteDepth(a, m)) badR++;
  }
  printf("\n隨機 %d 組，和暴力不同的組數：", tests);
  for (int r = 0; r <= LATEST_FINISH; r++) printf("%s %d、", RULE[r], bad[r]);
  printf("帶權 DP %d、教室數 %d\n", badW, badR);
  return 0;
}
