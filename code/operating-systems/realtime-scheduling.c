/* Multiprocessor and Real-Time Scheduling：RM 與 EDF 模擬、可排程性判斷、最差回應時間
 * 編譯：gcc -std=c99 -Wall -Wextra realtime-scheduling.c -lm
 * 模型：週期性任務都在時間 0 同時釋放、deadline = 週期、單一 CPU、可搶先、忽略切換成本
 */
#include <stdio.h>
#include <math.h>

#define MAXN 4
#define TMAX 2400
enum { RM, EDF };

typedef struct {
  int t, p;            /* 每次執行時間 t、週期 p（deadline = 下一次釋放） */
  int remain;          /* 目前這個 job 還要跑多久 */
  int deadline;        /* 目前這個 job 的絕對 deadline */
} Task;

Task task[MAXN];
int n;
int gantt[TMAX];       /* gantt[now] = 在 [now, now+1) 執行的任務，-1 表示閒置 */

int gcd(int a, int b) { while (b) { int r = a % b; a = b; b = r; } return a; }

int hyperperiod(void) {                     /* 所有週期的最小公倍數：之後排程會重複 */
  int l = 1;
  for (int i = 0; i < n; i++) l = l / gcd(l, task[i].p) * task[i].p;
  return l;
}

double utilization(void) {                  /* U = Σ t / p */
  double u = 0;
  for (int i = 0; i < n; i++) u += (double)task[i].t / task[i].p;
  return u;
}

double rmBound(int k) {                     /* RM 的充分條件上限 k(2^(1/k) − 1) */
  return k * (pow(2.0, 1.0 / k) - 1);
}

/* 每個時間單位挑一個 job：RM 看週期（固定），EDF 看絕對 deadline（動態）；平手挑編號小的 */
int pick(int alg) {
  int best = -1;
  for (int i = 0; i < n; i++) {
    if (task[i].remain == 0) continue;      /* 這個任務目前沒有待做的 job */
    if (best == -1) { best = i; continue; }
    if (alg == RM ? task[i].p < task[best].p
                  : task[i].deadline < task[best].deadline) best = i;
  }
  return best;
}

int schedule(int alg, int len) {            /* 模擬 [0, len)，回傳 deadline miss 次數 */
  int miss = 0;
  for (int i = 0; i < n; i++) task[i].remain = 0;
  for (int now = 0; now < len; now++) {
    for (int i = 0; i < n; i++) {
      if (now % task[i].p != 0) continue;   /* 不是任務 i 的釋放時間 */
      if (task[i].remain > 0) {             /* 上一個 job 到 deadline 還沒做完 */
        miss++;
        printf("  t=%d: T%d 錯過 deadline（還差 %d）\n", now, i + 1, task[i].remain);
      }
      task[i].remain = task[i].t;           /* 釋放新的 job（沒做完的舊 job 直接丟棄） */
      task[i].deadline = now + task[i].p;
    }
    int i = pick(alg);
    gantt[now] = i;
    if (i != -1) task[i].remain--;          /* 跑一個時間單位；被更急的 job 搶走就換人 */
  }
  for (int i = 0; i < n; i++)
    if (task[i].remain > 0) miss++;         /* len 是所有週期的公倍數：每個 job 的 deadline 都已到 */
  return miss;
}

int ceilDiv(int a, int b) { return (a + b - 1) / b; }

/* 固定優先權（RM）下任務 i 的最差回應時間：R = t_i + Σ ⌈R / p_j⌉ · t_j（j 比 i 優先）
 * 反覆代入直到不變；超過 deadline（= p_i）回傳 -1 */
int responseTime(int i) {
  int r = task[i].t, prev = 0;
  while (r != prev) {
    prev = r;
    r = task[i].t;
    for (int j = 0; j < n; j++)
      if (task[j].p < task[i].p || (task[j].p == task[i].p && j < i))
        r += ceilDiv(prev, task[j].p) * task[j].t;   /* 這段時間內 j 會搶幾次 */
    if (r > task[i].p) return -1;
  }
  return r;
}

void printGantt(int len) {
  for (int now = 0; now < len; now++) {
    if (gantt[now] == -1) putchar('.');
    else putchar('1' + gantt[now]);
  }
  putchar('\n');
}

void run(const char *name, int k, const int tp[][2]) {
  n = k;
  for (int i = 0; i < n; i++) { task[i].t = tp[i][0]; task[i].p = tp[i][1]; }
  int len = hyperperiod();
  double u = utilization();
  printf("== %s：U = %.4f，RM 上限 %.4f，LCM = %d\n", name, u, rmBound(n), len);
  for (int alg = RM; alg <= EDF; alg++) {
    printf(" %s：\n", alg == RM ? "RM" : "EDF");
    int m = schedule(alg, len);
    if (len <= 80) { printf("  "); printGantt(len); }
    printf("  miss = %d\n", m);
  }
  for (int i = 0; i < n; i++) printf("  RM 最差回應時間 T%d = %d\n", i + 1, responseTime(i));
}

int main(void) {
  const int a[][2] = { {2, 5}, {4, 7} };                    /* RM 失敗、EDF 成功 */
  const int b[][2] = { {20, 50}, {30, 100}, {90, 300} };    /* U = 1，週期互為倍數 */
  const int c[][2] = { {10, 30}, {10, 70}, {20, 100} };     /* 最差回應時間 */
  const int d[][2] = { {25, 50}, {35, 80} };                /* U ≈ 0.94，RM 在 80 失敗 */
  const int e[][2] = { {1, 4}, {2, 6}, {3, 12} };           /* U = 0.833，超過 RM 上限 0.780 但 RM 仍可排 */
  run("A", 2, a);
  run("B", 3, b);
  run("C", 3, c);
  run("D", 2, d);
  run("E", 3, e);
  for (int k = 1; k <= 6; k++) printf("rmBound(%d) = %.4f\n", k, rmBound(k));
  printf("ln 2 = %.4f\n", log(2.0));
  return 0;
}
