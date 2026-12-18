/* Deadlock Characterization and Prevention（死結的條件與預防）
 * - 資源配置圖（RAG）：Inst / Alloc / Req
 * - hasCycle()：DFS 找環（每種資源只有一個 instance 時，有環 = 死結）
 * - reduce()：圖歸約（有多個 instance 時，用它判斷誰真的死結）
 * - followsOrder()：檢查取得資源的順序是否遵守資源編號（破壞 circular wait）
 * - minResources()：保證不會死結的最少資源數
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined deadlock-characterization.c
 */
#include <stdio.h>
#include <string.h>

#define MAXP 8
#define MAXR 8

int n, m;                      /* 行程數、資源種類數 */
int Inst[MAXR];                /* 每種資源有幾個 instance */
int Alloc[MAXP][MAXR];         /* assignment edge：Rj -> Pi 的數量 */
int Req[MAXP][MAXR];           /* request edge：Pi -> Rj 的數量 */

/* ---------- 單一 instance：在 RAG 上用 DFS 找環 ---------- */
/* 節點編號：0..n-1 是行程 P，n..n+m-1 是資源 R */
int color[MAXP + MAXR];        /* 0 = 還沒走過，1 = 在目前的路徑上，2 = 走完了 */

int dfs(int u) {
  color[u] = 1;
  for (int v = 0; v < n + m; v++) {
    int edge = u < n ? (v >= n && Req[u][v - n] > 0)   /* P -> R：請求邊 */
                     : (v < n && Alloc[v][u - n] > 0); /* R -> P：配置邊 */
    if (!edge) continue;
    if (color[v] == 1) return 1;          /* 走回目前路徑上的點：有環 */
    if (color[v] == 0 && dfs(v)) return 1;
  }
  color[u] = 2;                           /* 從 u 出發找不到環 */
  return 0;
}

int hasCycle(void) {
  memset(color, 0, sizeof color);
  for (int u = 0; u < n + m; u++)
    if (color[u] == 0 && dfs(u)) return 1;
  return 0;
}

/* ---------- 多個 instance：圖歸約 ---------- */
/* 回傳死結的行程數；dead[i] = 1 代表 Pi 永遠等不到 */
int reduce(int dead[]) {
  int Work[MAXR], Finish[MAXP], changed = 1, cnt = 0;
  for (int j = 0; j < m; j++) {
    Work[j] = Inst[j];
    for (int i = 0; i < n; i++) Work[j] -= Alloc[i][j];   /* 空著的 instance */
  }
  for (int i = 0; i < n; i++) Finish[i] = 0;
  while (changed) {                       /* 一整輪都沒人能完成才停 */
    changed = 0;
    for (int i = 0; i < n; i++) {
      if (Finish[i]) continue;
      int ok = 1;
      for (int j = 0; j < m; j++)
        if (Req[i][j] > Work[j]) ok = 0;  /* 有一項請求滿足不了 */
      if (ok) {                           /* 請求都給得起：它會跑完並歸還 */
        for (int j = 0; j < m; j++) Work[j] += Alloc[i][j];
        Finish[i] = 1;
        changed = 1;
      }
    }
  }
  for (int i = 0; i < n; i++) { dead[i] = !Finish[i]; cnt += dead[i]; }
  return cnt;
}

/* ---------- 預防：資源排序 ---------- */
/* seq[] 是一個行程「持有期間」依序取得的資源編號；回傳第一個違規的位置，全部遵守回傳 -1 */
int followsOrder(const int seq[], int len) {
  int top = -1;                    /* 目前手上編號最大的資源 */
  for (int k = 0; k < len; k++) {
    if (seq[k] <= top) return k;   /* 編號沒有比手上的大：違反順序 */
    top = seq[k];
  }
  return -1;
}

/* 依編號取鎖：不管呼叫端傳入的順序，一律先拿編號小的 */
void acquire(int r) { printf("  acquire R%d\n", r); }
void lockBoth(int a, int b) {
  int lo = a < b ? a : b, hi = a < b ? b : a;
  acquire(lo);
  acquire(hi);
}

/* ---------- 保證不會死結的最少資源數（只有一種資源） ---------- */
/* k[i]：Pi 最多同時要幾個 */
int minResources(const int k[], int cnt) {
  int sum = 0;
  for (int i = 0; i < cnt; i++) sum += k[i] - 1;   /* 最壞：每人都卡在 k[i] - 1 個 */
  return sum + 1;                                  /* 再多 1 個，就一定有人做得完 */
}

/* ---------- 測試 ---------- */
static void clearGraph(int np, int nr) {
  n = np; m = nr;
  memset(Alloc, 0, sizeof Alloc);
  memset(Req, 0, sizeof Req);
}

static void report(const char *name) {
  int dead[MAXP];
  int c = hasCycle(), d = reduce(dead);
  printf("%s：%s，", name, c ? "有環" : "沒有環");
  if (d == 0) printf("沒有死結\n");
  else {
    printf("死結的行程：");
    for (int i = 0; i < n; i++) if (dead[i]) printf("P%d ", i + 1);
    printf("\n");
  }
}

int main(void) {
  /* 例一：R1、R2 各 1 個。P1 持有 R1 要 R2，P2 持有 R2 要 R1 */
  clearGraph(2, 2); Inst[0] = 1; Inst[1] = 1;
  Alloc[0][0] = 1; Req[0][1] = 1;
  Alloc[1][1] = 1; Req[1][0] = 1;
  report("例一（單一 instance）");

  /* 例二：R1 有 2 個、R2 有 1 個。P1 持有 R1 要 R2，P2 持有 R2 要 R1，P3 持有 R1 不再要 */
  clearGraph(3, 2); Inst[0] = 2; Inst[1] = 1;
  Alloc[0][0] = 1; Req[0][1] = 1;
  Alloc[1][1] = 1; Req[1][0] = 1;
  Alloc[2][0] = 1;
  report("例二（有環沒死結）");

  /* 例三：同例二，但 P3 也在等 R2 */
  Req[2][1] = 1;
  report("例三（有環且死結）");

  /* 例四：沒有環 */
  clearGraph(3, 2); Inst[0] = 1; Inst[1] = 1;
  Alloc[0][0] = 1; Req[1][0] = 1; Alloc[1][1] = 1; Req[2][1] = 1;
  report("例四（一條鏈）");

  /* 資源排序 */
  int s1[] = {1, 3, 4}, s2[] = {2, 4, 1};
  printf("取得順序 R1 R3 R4：%s\n", followsOrder(s1, 3) < 0 ? "遵守" : "違反");
  printf("取得順序 R2 R4 R1：第 %d 次取得違反\n", followsOrder(s2, 3) + 1);
  printf("lockBoth(5, 2)：\n");
  lockBoth(5, 2);

  /* 最少資源數 */
  int k1[] = {3, 3, 3, 3}, k2[] = {2, 3, 4};
  printf("4 個行程各要 3 個：至少 %d 個\n", minResources(k1, 4));
  printf("最多要 2、3、4 個：至少 %d 個\n", minResources(k2, 3));
  return 0;
}
