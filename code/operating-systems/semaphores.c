/* =====================================================================
   Mutex Locks and Semaphores 互斥鎖與號誌
   1. mutex lock 的定義（acquire / release）
   2. semaphore：busy waiting 版、block 版（值可以是負的）
   3. 模擬器：多個 process 依指定順序執行 wait / signal / print，
      偵測死結、窮舉所有可能輸出（和網頁動畫的模型相同）
   4. POSIX：sem_t 規定先後順序、counting semaphore 管理資源池
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined semaphores.c
   ===================================================================== */
#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <stdbool.h>
#include <string.h>
#include <pthread.h>
#include <semaphore.h>

/* ---------- 1. mutex lock：定義（busy waiting 寫法） ---------- */
bool available = true;           /* true：鎖是空的 */

void acquire(void) {
  while (!available)
    ;                            /* 拿不到就一直轉 */
  available = false;             /* 整個 acquire 必須不可分割 */
}

void release(void) {
  available = true;
}

/* ---------- 2a. semaphore：busy waiting 版 ---------- */
void wait_busy(int *S) {
  while (*S <= 0)
    ;                            /* 沒有資源就一直轉 */
  (*S)--;
}

void signal_busy(int *S) {
  (*S)++;
}

/* ---------- 2b. semaphore：block 版 ---------- */
#define NPROC 8
enum { READY, BLOCKED, DONE };

typedef struct {
  int value;                     /* 負數時 = 正在等的 process 數 */
  int list[NPROC];               /* waiting queue（FIFO） */
  int head, tail;
} semaphore;

int current;                     /* 目前在 CPU 上執行的 process */
int state[NPROC];

void block(void) {
  state[current] = BLOCKED;      /* 進 waiting，讓出 CPU */
}

void wakeup(int p) {
  state[p] = READY;              /* 移回 ready queue */
}

void wait(semaphore *S) {
  S->value--;
  if (S->value < 0) {
    S->list[S->tail] = current;  /* 把自己排進這個號誌的 queue */
    S->tail = (S->tail + 1) % NPROC;
    block();
  }
}

void signal(semaphore *S) {
  S->value++;
  if (S->value <= 0) {           /* 加完還 ≤ 0：有人在等 */
    int p = S->list[S->head];    /* 叫醒排最久的那個 */
    S->head = (S->head + 1) % NPROC;
    wakeup(p);
  }
}

/* ---------- 常見用法（給頁面的例子，模擬器用相同的程式） ---------- */
semaphore mutex = {1, {0}, 0, 0};   /* 互斥：初值 1 */
semaphore synch = {0, {0}, 0, 0};   /* 排序：初值 0 */
semaphore S = {1, {0}, 0, 0}, Q = {1, {0}, 0, 0};

void use_mutex(void) {
  wait(&mutex);
  /* critical section */
  signal(&mutex);
}

void p1_first(void) {
  printf("S1\n");                /* S1 */
  signal(&synch);                /* 通知：S1 做完了 */
}

void p2_second(void) {
  wait(&synch);                  /* S1 還沒做完就睡 */
  printf("S2\n");                /* S2 */
}

void deadlock_p0(void) {
  wait(&S);
  wait(&Q);
  /* ... */
  signal(&S);
  signal(&Q);
}

void deadlock_p1(void) {
  wait(&Q);                      /* 和 P0 順序相反 */
  wait(&S);
  /* ... */
  signal(&Q);
  signal(&S);
}

/* ---------- 3. 模擬器 ---------- */
enum { OP_WAIT, OP_SIGNAL, OP_PRINT };
typedef struct { int op; int sem; char ch; } instr;

#define MAXI 10
#define MAXS 4
typedef struct {
  int nproc, nsem;
  int init[MAXS];
  int len[NPROC];
  instr prog[NPROC][MAXI];
} program;

semaphore sem[MAXS];
int pc[NPROC];
char out[64];
int outlen;

void reset(const program *P) {
  for (int s = 0; s < P->nsem; s++) {
    sem[s].value = P->init[s];
    sem[s].head = sem[s].tail = 0;
  }
  for (int i = 0; i < P->nproc; i++) {
    pc[i] = 0;
    state[i] = P->len[i] ? READY : DONE;
  }
  outlen = 0;
  out[0] = '\0';
}

/* process i 執行一條敘述；被 block 或已結束回傳 false */
bool step(const program *P, int i) {
  if (state[i] != READY) return false;
  const instr *in = &P->prog[i][pc[i]];
  current = i;
  pc[i]++;                       /* 被 block 的 wait 醒來後從下一條繼續 */
  if (in->op == OP_WAIT) wait(&sem[in->sem]);
  else if (in->op == OP_SIGNAL) signal(&sem[in->sem]);
  else { out[outlen++] = in->ch; out[outlen] = '\0'; }
  if (state[i] == READY && pc[i] == P->len[i]) state[i] = DONE;
  return true;
}

/* 0：還有人能跑；1：全部做完；2：死結（沒做完的人全被 block） */
int status(const program *P) {
  bool alldone = true;
  for (int i = 0; i < P->nproc; i++) {
    if (state[i] == READY) return 0;
    if (state[i] != DONE) alldone = false;
  }
  return alldone ? 1 : 2;
}

/* 窮舉所有交錯：收集做完時的輸出，並記錄能不能走到死結 */
char outs[64][64];
int nouts;
bool deadlock_reachable;

void explore(const program *P) {
  int st = status(P);
  if (st == 1) {
    for (int k = 0; k < nouts; k++)
      if (strcmp(outs[k], out) == 0) return;
    if (nouts < 64) strcpy(outs[nouts++], out);
    return;
  }
  if (st == 2) { deadlock_reachable = true; return; }
  for (int i = 0; i < P->nproc; i++) {
    if (state[i] != READY) continue;
    semaphore s0[MAXS];
    int pc0[NPROC], st0[NPROC], len0 = outlen;
    memcpy(s0, sem, sizeof sem);
    memcpy(pc0, pc, sizeof pc);
    memcpy(st0, state, sizeof state);
    step(P, i);
    explore(P);
    memcpy(sem, s0, sizeof sem);
    memcpy(pc, pc0, sizeof pc);
    memcpy(state, st0, sizeof state);
    outlen = len0;
    out[outlen] = '\0';
  }
}

void report(const char *name, const program *P) {
  nouts = 0;
  deadlock_reachable = false;
  reset(P);
  explore(P);
  printf("%s：可能輸出", name);
  for (int k = 0; k < nouts; k++) printf(" %s", outs[k]);
  printf("；%s死結\n", deadlock_reachable ? "可能" : "不會");
}

/* 依指定順序執行（順序裡的 process 被 block 就略過） */
void run(const char *name, const program *P, const char *order) {
  reset(P);
  for (const char *c = order; *c; c++)
    if (*c >= '0' && *c <= '9') step(P, *c - '0');
  printf("%s 順序 %s：輸出 %s，號誌值", name, order, out);
  for (int s = 0; s < P->nsem; s++) printf(" %d", sem[s].value);
  int st = status(P);
  printf("，%s\n", st == 1 ? "全部完成" : st == 2 ? "死結" : "未完成");
}

#define W(s) {OP_WAIT, s, 0}
#define V(s) {OP_SIGNAL, s, 0}
#define O(c) {OP_PRINT, 0, c}

/* ---------- 4. POSIX ---------- */
sem_t s12;                       /* S1 做完才能做 S2：初值 0 */

void *t1(void *arg) {
  (void)arg;
  printf("S1\n");
  sem_post(&s12);                /* signal */
  return NULL;
}

void *t2(void *arg) {
  (void)arg;
  sem_wait(&s12);                /* wait：S1 還沒做完就睡 */
  printf("S2\n");
  return NULL;
}

sem_t pool;                      /* 連線池：初值 = 連線數 */
pthread_mutex_t lk = PTHREAD_MUTEX_INITIALIZER;
int inuse, maxuse;

void *worker(void *arg) {
  (void)arg;
  sem_wait(&pool);               /* 拿一條連線，沒有就睡 */
  pthread_mutex_lock(&lk);
  if (++inuse > maxuse) maxuse = inuse;
  pthread_mutex_unlock(&lk);
  /* 使用連線 */
  pthread_mutex_lock(&lk);
  inuse--;
  pthread_mutex_unlock(&lk);
  sem_post(&pool);               /* 歸還 */
  return NULL;
}

int main(void) {
  /* mutex 與 busy waiting 版（單執行緒下只確認語意） */
  acquire();
  printf("acquire 後 available = %d\n", available);
  release();
  int cnt = 4;                   /* 連線池 4 條 */
  wait_busy(&cnt);
  wait_busy(&cnt);
  signal_busy(&cnt);
  printf("連線池：4 − 2 + 1 = %d\n", cnt);

  /* block 版：三個 process 等同一個號誌 */
  semaphore t = {0, {0}, 0, 0};
  for (int i = 0; i < 3; i++) { state[i] = READY; current = i; wait(&t); }
  printf("三人 wait 後 value = %d（三人在等）\n", t.value);
  current = 3; state[3] = READY;
  signal(&t);
  printf("一次 signal 後 value = %d，被叫醒的是 P%d\n", t.value, state[0] == READY ? 0 : -1);

  /* 例子函式 */
  current = 0; state[0] = READY;
  use_mutex();
  p1_first();
  p2_second();
  printf("mutex = %d, synch = %d\n", mutex.value, synch.value);
  deadlock_p0();
  deadlock_p1();
  printf("單獨依序執行不會卡：S = %d, Q = %d\n", S.value, Q.value);

  /* 模擬器 */
  program dl = {2, 2, {1, 1}, {5, 5},
    {{W(0), W(1), O('A'), V(0), V(1)}, {W(1), W(0), O('B'), V(1), V(0)}}};
  run("交叉 wait", &dl, "0101");
  run("交叉 wait", &dl, "0000011111");
  report("交叉 wait", &dl);

  program mx = {2, 1, {1}, {4, 4},
    {{W(0), O('a'), O('b'), V(0)}, {W(0), O('c'), O('d'), V(0)}}};
  report("互斥 mutex=1", &mx);
  run("互斥 mutex=1", &mx, "0101010");

  program pre = {3, 3, {0, 0, 0}, {3, 3, 4},
    {{O('1'), V(0), V(1)}, {W(0), O('2'), V(2)}, {W(1), O('3'), W(2), O('4')}}};
  report("precedence", &pre);

  program nosig = {2, 1, {1}, {2, 3},
    {{W(0), O('A')}, {W(0), O('B'), V(0)}}};
  report("漏 signal", &nosig);

  program pool3 = {3, 1, {2}, {3, 3, 3},
    {{W(0), O('a'), V(0)}, {W(0), O('b'), V(0)}, {W(0), O('c'), V(0)}}};
  run("資源池 2", &pool3, "0121");

  /* POSIX */
  pthread_t a, b, w[6];
  sem_init(&s12, 0, 0);
  pthread_create(&b, NULL, t2, NULL);
  pthread_create(&a, NULL, t1, NULL);
  pthread_join(a, NULL);
  pthread_join(b, NULL);
  sem_destroy(&s12);

  sem_init(&pool, 0, 2);
  for (int i = 0; i < 6; i++) pthread_create(&w[i], NULL, worker, NULL);
  for (int i = 0; i < 6; i++) pthread_join(w[i], NULL);
  printf("同時使用的連線數最多 %d（≤ 2）\n", maxuse);
  sem_destroy(&pool);
  return 0;
}
