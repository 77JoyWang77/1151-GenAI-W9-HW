/* Flynn's Taxonomy and Multithreading（Flynn 分類與硬體多執行緒）完整程式
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined flynn-taxonomy.c */
#include <stdio.h>
#include <string.h>

/* ===================== 1. SIMD：lane 數與 mask ===================== */

/* 一個 SIMD 暫存器可以放幾個元素（lane 數） */
int lanes(int regBits, int elemBits) {
  return regBits / elemBits;
}

/* if (x[i] > 0) y[i] = y[i] + x[i]; 的 SIMD 寫法：
   先算出 mask，每個 lane 都做加法，mask 為 0 的 lane 不寫回 */
int maskedAdd(int y[], const int x[], int n) {
  int written = 0;
  for (int i = 0; i < n; i++) {        /* 真的 SIMD 時，這 n 個 lane 同時做 */
    int mask = x[i] > 0;               /* 比較指令產生 mask 暫存器 */
    int sum = y[i] + x[i];             /* 所有 lane 都算，不管條件 */
    if (mask) { y[i] = sum; written++; }   /* 只有 mask = 1 的 lane 寫回 */
  }
  return written;
}

/* ===================== 2. issue slot 模擬器 ===================== */

#define MAXT 4          /* 最多幾個 thread */
#define MAXG 16         /* 每個 thread 最多幾組指令 */
#define MAXW 8          /* 最寬幾個 issue slot */
#define MAXC 64         /* 最多模擬幾個 cycle */
#define EMPTY  -1       /* 這個槽沒用到 */
#define SWITCH -2       /* coarse-grained 切換 thread、清空管線的 cycle */

enum { SUPERSCALAR, FINE, COARSE, SMT };

/* 一個 thread 的指令流："2 2 0 0 1 3" 代表：這個 cycle 能發 2 條、下個 cycle 2 條、
   接著停 2 個 cycle（等 cache miss 之類）、再 1 條、再 3 條。
   存成「組」：第 g 組有 k[g] 條，前面要先等 gap[g] 個 cycle */
typedef struct { int n; int k[MAXG]; int gap[MAXG]; } Thread;

typedef struct {
  int next;    /* 下一組的編號；== n 代表做完了 */
  int left;    /* 下一組還剩幾條沒發 */
  int ready;   /* 下一組最早可以發的 cycle */
} State;

int parseStream(const char *s, Thread *t) {
  int gap = 0, v, used;
  t->n = 0;
  while (sscanf(s, "%d%n", &v, &used) == 1) {
    s += used;
    if (v < 0) return 0;
    if (v == 0) { gap++; continue; }            /* 0：這個 cycle 停住 */
    if (t->n == MAXG) return 0;
    t->k[t->n] = v; t->gap[t->n] = gap; t->n++;
    gap = 0;                                    /* 結尾的 0 不影響結果，直接忽略 */
  }
  return t->n > 0;
}

static int isDone(const State *st, const Thread *th) { return st->next >= th->n; }

/* thread 在 cycle 發出最多 room 條；整組發完就排好下一組最早的 cycle */
static int issue(State *st, const Thread *th, int room, int cycle) {
  int k = st->left < room ? st->left : room;
  st->left -= k;
  if (st->left == 0) {
    st->next++;
    if (st->next < th->n) {
      st->left = th->k[st->next];
      st->ready = cycle + 1 + th->gap[st->next];   /* 停頓的 cycle 照真實時間經過 */
    }
  }
  return k;
}

/* 回傳總 cycle 數；grid[c][s] = cycle c+1 的第 s 個槽給了哪個 thread */
int simulate(const Thread th[], int nt, int width, int mode, int switchCost,
             int fixedRR, int grid[][MAXW]) {
  State st[MAXT];
  for (int t = 0; t < nt; t++) {
    st[t].next = 0; st[t].left = th[t].k[0]; st[t].ready = 1 + th[t].gap[0];
  }
  int cycle = 0, cur = 0, last = nt - 1, penalty = 0, done = 0;
  while (!done && cycle < MAXC) {
    cycle++;
    int *row = grid[cycle - 1], used = 0;
    for (int s = 0; s < width; s++) row[s] = EMPTY;

    if (mode == SUPERSCALAR) {                    /* 一次只有一個 thread，做完才換下一個 */
      if (isDone(&st[cur], &th[cur])) {
        cur++;
        st[cur].ready = cycle + th[cur].gap[0];   /* 下一個 thread 現在才開始 */
      }
      if (st[cur].ready <= cycle) {
        int k = issue(&st[cur], &th[cur], width, cycle);
        while (k--) row[used++] = cur;
      }
    } else if (mode == FINE) {                    /* 每個 cycle 換一個 thread */
      for (int i = 1; i <= nt; i++) {
        int u = (last + i) % nt;
        if (isDone(&st[u], &th[u])) continue;
        if (!fixedRR && st[u].ready > cycle) continue;   /* 跳過正在停頓的 thread */
        last = u;
        if (st[u].ready <= cycle) {
          int k = issue(&st[u], &th[u], width, cycle);
          while (k--) row[used++] = u;
        }
        break;
      }
    } else if (mode == COARSE) {                  /* 遇到長停頓才換 thread */
      if (penalty > 0) {
        penalty--;
        for (int s = 0; s < width; s++) row[s] = SWITCH;
      } else if (!isDone(&st[cur], &th[cur]) && st[cur].ready <= cycle) {
        int k = issue(&st[cur], &th[cur], width, cycle);
        while (k--) row[used++] = cur;
      } else if (isDone(&st[cur], &th[cur]) || st[cur].ready - cycle > switchCost) {
        for (int i = 1; i < nt; i++) {            /* 找切過去後就能發的 thread */
          int u = (cur + i) % nt;
          if (isDone(&st[u], &th[u]) || st[u].ready > cycle + switchCost) continue;
          cur = u;
          if (switchCost == 0) {
            int k = issue(&st[u], &th[u], width, cycle);
            while (k--) row[used++] = u;
          } else {
            penalty = switchCost - 1;             /* 清空管線：這個 cycle 起共 switchCost 個 cycle */
            for (int s = 0; s < width; s++) row[s] = SWITCH;
          }
          break;
        }
      }
    } else {                                      /* SMT：同一個 cycle 多個 thread 一起發 */
      int start = (cycle - 1) % nt;               /* 優先順序每個 cycle 輪換，比較公平 */
      for (int i = 0; i < nt && used < width; i++) {
        int u = (start + i) % nt;
        if (isDone(&st[u], &th[u]) || st[u].ready > cycle) continue;
        int k = issue(&st[u], &th[u], width - used, cycle);
        while (k--) row[used++] = u;
      }
    }

    done = 1;
    for (int t = 0; t < nt; t++)
      if (!isDone(&st[t], &th[t])) done = 0;
  }
  return cycle;
}

/* 統計：用掉的槽、垂直浪費（整個 cycle 都空）、水平浪費（cycle 有用但沒填滿） */
void slotStats(int grid[][MAXW], int cycles, int width, int *used, int *vert, int *horiz) {
  *used = *vert = *horiz = 0;
  for (int c = 0; c < cycles; c++) {
    int u = 0;
    for (int s = 0; s < width; s++) if (grid[c][s] >= 0) u++;
    *used += u;
    if (u == 0) *vert += width;
    else *horiz += width - u;
  }
}

/* ===================== 3. 要幾個 thread 才能填滿管線 ===================== */

/* 單發射、固定輪流（每個 cycle 換下一個 thread）：
   同一個 thread 相隔 dist 道指令的相依，實際相隔 dist × N 個 cycle，要 ≥ latency */
int minThreadsFixed(const int dist[], const int lat[], int m) {
  int need = 1;
  for (int i = 0; i < m; i++) {
    int n = (lat[i] + dist[i] - 1) / dist[i];     /* ceil(lat / dist) */
    if (n > need) need = n;
  }
  return need;
}

/* 單發射、停住才換：每個 thread 一圈要 loop 個 cycle，其中能連續發 run 道；
   其他 thread 要補滿剩下的 loop - run 個 cycle */
int minThreadsOnStall(int loop, int run) {
  return (loop + run - 1) / run;                  /* ceil(loop / run)，包含自己 */
}

/* ===================== 測試 ===================== */

static const char *NAME[] = { "superscalar", "fine", "coarse", "SMT" };

static void show(int grid[][MAXW], int cycles, int width) {
  for (int c = 0; c < cycles; c++) {
    printf("  %2d |", c + 1);
    for (int s = 0; s < width; s++) {
      int g = grid[c][s];
      putchar(g == EMPTY ? '.' : g == SWITCH ? 'x' : 'A' + g);
    }
    putchar('\n');
  }
}

static void runAll(const char *title, const char *const *src, int nt, int width, int sw, int verbose) {
  Thread th[MAXT];
  int grid[MAXC][MAXW];
  printf("== %s（%d-issue，%d 個 thread，切換成本 %d）\n", title, width, nt, sw);
  for (int t = 0; t < nt; t++) {
    if (!parseStream(src[t], &th[t])) { printf("bad input\n"); return; }
    printf("  %c: %s\n", 'A' + t, src[t]);
  }
  for (int mode = SUPERSCALAR; mode <= SMT; mode++) {
    for (int fx = 0; fx <= (mode == FINE); fx++) {
      int c = simulate(th, nt, width, mode, sw, fx, grid);
      int used, vert, horiz;
      slotStats(grid, c, width, &used, &vert, &horiz);
      printf("%-11s%s cycles=%2d used=%2d vert=%2d horiz=%2d util=%.1f%% IPC=%.2f\n",
             NAME[mode], fx ? "(fixed)" : "       ", c, used, vert, horiz,
             100.0 * used / (c * width), (double)used / c);
      if (verbose) show(grid, c, width);
    }
  }
}

int main(void) {
  /* SIMD */
  printf("lanes(128, 32) = %d, lanes(256, 64) = %d, lanes(512, 16) = %d\n",
         lanes(128, 32), lanes(256, 64), lanes(512, 16));
  int y[8] = { 1, 2, 3, 4, 5, 6, 7, 8 }, x[8] = { 3, -1, 0, 2, -5, 4, 1, -2 };
  int w = maskedAdd(y, x, 8);
  printf("maskedAdd: written=%d y =", w);
  for (int i = 0; i < 8; i++) printf(" %d", y[i]);
  printf("\n");

  /* issue slot：動畫預設例子 */
  const char *demo[] = { "3 1 0 0 0 0 2 1", "2 2 1 0 0 0 0 3", "1 3 0 0 0 0 0 2" };
  runAll("預設例子", demo, 3, 4, 2, 1);
  const char *demo2[] = { "4 0 0 0 0 0 0 4", "1 1 1 1 1 1" };
  runAll("長停頓：coarse 的好時機", demo2, 2, 4, 2, 0);
  const char *demo3[] = { "1 1 1 1 1 1", "1 1 1 1 1 1", "1 1 1 1 1 1", "1 1 1 1 1 1" };
  runAll("每條都只有 1 條：SMT 的強項", demo3, 4, 4, 1, 0);
  const char *demo4[] = { "2 0 2 0 2 0 2", "2 0 2 0 2 0 2" };
  runAll("短停頓：coarse 不切", demo4, 2, 4, 2, 0);

  /* 題庫 co-flynn-taxonomy 的 issue slot 題 */
  const char *q1[] = { "3 0 0 1 2", "1 2 0 0 2" };
  runAll("題目：A、B 兩個 thread", q1, 2, 4, 1, 1);
  const char *q2[] = { "2 0 0 0 0 0 0 0 2 2", "3 3 0 0 0 0 0 0 0 1" };
  runAll("題目：coarse 切換成本", q2, 2, 4, 3, 0);
  runAll("題目：coarse 切換成本 0", q2, 2, 4, 0, 0);

  /* 要幾個 thread */
  int d1[] = { 2, 3 }, l1[] = { 50, 50 };
  printf("fixed RR（load 50，距離 2、3）：%d 個\n", minThreadsFixed(d1, l1, 2));
  printf("on stall（一圈 54、連續 6）：%d 個\n", minThreadsOnStall(54, 6));
  int d2[] = { 2, 3, 4 }, l2[] = { 13, 13, 6 };
  printf("fixed RR（load 13、fadd 6）：%d 個；on stall（15, 4）：%d 個\n",
         minThreadsFixed(d2, l2, 3), minThreadsOnStall(15, 4));
  /* 原創題：load 20、相隔 1、4 道；一圈 21 個 cycle 可連續 5 道 */
  int d3[] = { 1, 4 }, l3[] = { 8, 20 };
  printf("原創題 fixed：%d 個；on stall（loop 24, run 5）：%d 個\n",
         minThreadsFixed(d3, l3, 2), minThreadsOnStall(24, 5));
  return 0;
}
