/* Monitors（監視器）
 * 1. Mesa 語意（signal-and-continue）：pthread mutex + condition variable 寫的 bounded buffer monitor
 * 2. 用 semaphore 實作 Hoare 語意（signal-and-wait）的 monitor：mutex、next、next_count、x_sem、x_count
 * 3. conditional wait：ResourceAllocator，宣告使用時間最短的先拿到資源
 * 4. condition variable 沒有記憶：一定要搭配共享的條件
 * 編譯：gcc -std=c99 -Wall -Wextra -pthread monitors.c
 */
#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <semaphore.h>
#include <stdio.h>
#include <time.h>

#define N 4                                  /* buffer 容量 */

/* ===================== 1. Mesa 語意的 bounded buffer ===================== */
int buffer[N];
int in = 0, out = 0, count = 0;              /* monitor 的共享變數 */
pthread_mutex_t mon = PTHREAD_MUTEX_INITIALIZER;  /* 一次只讓一個 thread 在 monitor 裡 */
pthread_cond_t notFull = PTHREAD_COND_INITIALIZER;
pthread_cond_t notEmpty = PTHREAD_COND_INITIALIZER;

void insert(int item) {
  pthread_mutex_lock(&mon);                  /* 進入 monitor */
  while (count == N)                         /* 滿了就等；醒來要重新檢查 */
    pthread_cond_wait(&notFull, &mon);       /* 睡著時放開 mon，醒來時重新拿回 */
  buffer[in] = item;
  in = (in + 1) % N;
  count++;
  pthread_cond_signal(&notEmpty);            /* 叫醒一個在等的 consumer */
  pthread_mutex_unlock(&mon);                /* 離開 monitor */
}

int remove_item(void) {
  pthread_mutex_lock(&mon);                  /* 進入 monitor */
  while (count == 0)                         /* 空了就等；醒來要重新檢查 */
    pthread_cond_wait(&notEmpty, &mon);
  int item = buffer[out];
  out = (out + 1) % N;
  count--;
  pthread_cond_signal(&notFull);             /* 叫醒一個在等的 producer */
  pthread_mutex_unlock(&mon);                /* 離開 monitor */
  return item;
}

/* 錯誤示範：Mesa 語意下用 if，被叫醒後不重新檢查 */
void insert_if(int item) {
  pthread_mutex_lock(&mon);                  /* 進入 monitor */
  if (count == N)                            /* 錯：醒來時 buffer 可能又滿了 */
    pthread_cond_wait(&notFull, &mon);
  buffer[in] = item;
  in = (in + 1) % N;
  count++;
  pthread_cond_signal(&notEmpty);            /* 叫醒一個在等的 consumer */
  pthread_mutex_unlock(&mon);                /* 離開 monitor */
}

int remove_item_if(void) {
  pthread_mutex_lock(&mon);                  /* 進入 monitor */
  if (count == 0)                            /* 錯：醒來時 buffer 可能又空了 */
    pthread_cond_wait(&notEmpty, &mon);
  int item = buffer[out];
  out = (out + 1) % N;
  count--;
  pthread_cond_signal(&notFull);             /* 叫醒一個在等的 producer */
  pthread_mutex_unlock(&mon);                /* 離開 monitor */
  return item;
}

/* ============ 2. 用 semaphore 實作 Hoare（signal-and-wait）monitor ============ */
typedef struct {
  sem_t mutex;                               /* 進入 monitor 的鎖，初值 1 */
  sem_t next;                                /* signal 之後讓位的人睡在這裡，初值 0 */
  int next_count;                            /* 在 next 上等的人數 */
} monitor_t;

typedef struct {
  sem_t x_sem;                               /* 在 condition x 上 wait 的人睡在這裡，初值 0 */
  int x_count;                               /* 在 x 上等的人數 */
} condition_t;

void mon_init(monitor_t *m) {
  sem_init(&m->mutex, 0, 1);
  sem_init(&m->next, 0, 0);
  m->next_count = 0;
}

void cond_init(condition_t *x) {
  sem_init(&x->x_sem, 0, 0);
  x->x_count = 0;
}

void mon_enter(monitor_t *m) {
  sem_wait(&m->mutex);                       /* 一次只有一個人進得來 */
}

void mon_leave(monitor_t *m) {
  if (m->next_count > 0)
    sem_post(&m->next);                      /* 先讓 signal 後讓位的人回來 */
  else
    sem_post(&m->mutex);                     /* 沒有的話才開放給 entry queue */
}

void x_wait(monitor_t *m, condition_t *x) {
  x->x_count++;
  if (m->next_count > 0)
    sem_post(&m->next);                      /* 先讓 signal 後讓位的人回來 */
  else
    sem_post(&m->mutex);                     /* 沒有的話才開放給 entry queue */
  sem_wait(&x->x_sem);                       /* 睡在 x 上，等別人 x_signal */
  x->x_count--;
}

void x_signal(monitor_t *m, condition_t *x) {
  if (x->x_count > 0) {                      /* 沒人在等：什麼都不做 */
    m->next_count++;
    sem_post(&x->x_sem);                     /* 把 monitor 直接交給被叫醒的人 */
    sem_wait(&m->next);                      /* 自己到 next 等它離開或 wait */
    m->next_count--;
  }
}

monitor_t hm;
condition_t h_notFull, h_notEmpty;
int hbuf[N];
int hin = 0, hout = 0, hcount = 0;

void hoare_insert(int item) {
  mon_enter(&hm);                            /* 進入 monitor */
  if (hcount == N)                           /* Hoare：醒來時條件一定成立，if 就夠 */
    x_wait(&hm, &h_notFull);
  hbuf[hin] = item;
  hin = (hin + 1) % N;
  hcount++;
  x_signal(&hm, &h_notEmpty);                /* 有人在等就立刻把 monitor 交給它 */
  mon_leave(&hm);                            /* 離開 monitor */
}

int hoare_remove(void) {
  mon_enter(&hm);                            /* 進入 monitor */
  if (hcount == 0)                           /* Hoare：醒來時條件一定成立，if 就夠 */
    x_wait(&hm, &h_notEmpty);
  int item = hbuf[hout];
  hout = (hout + 1) % N;
  hcount--;
  x_signal(&hm, &h_notFull);                 /* 有人在等就立刻把 monitor 交給它 */
  mon_leave(&hm);                            /* 離開 monitor */
  return item;
}

/* ============== 3. conditional wait：ResourceAllocator ============== */
#define MAXW 16
pthread_mutex_t ra = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t ra_x = PTHREAD_COND_INITIALIZER;
int busy = 0;                                /* 資源是否有人在用 */
int wtime[MAXW], nwait = 0;                  /* 正在等的人宣告的使用時間 */

int min_wait(void) {
  int m = wtime[0];
  for (int k = 1; k < nwait; k++)
    if (wtime[k] < m) m = wtime[k];
  return m;
}

void drop_wait(int time) {
  for (int k = 0; k < nwait; k++)
    if (wtime[k] == time) { wtime[k] = wtime[--nwait]; return; }
}

void acquire(int time) {
  pthread_mutex_lock(&ra);
  wtime[nwait++] = time;                     /* 相當於 x.wait(time)：登記優先權 */
  while (busy || time != min_wait())         /* 還有人在用、或自己不是最小的，就等 */
    pthread_cond_wait(&ra_x, &ra);
  drop_wait(time);
  busy = 1;
  pthread_mutex_unlock(&ra);
}

void release(void) {
  pthread_mutex_lock(&ra);
  busy = 0;
  pthread_cond_broadcast(&ra_x);             /* 全部叫醒，讓 time 最小的人自己認領 */
  pthread_mutex_unlock(&ra);
}

/* ============== 4. condition variable 沒有記憶 ============== */
int ready = 0;                               /* 共享的條件：signal 的「記憶」放在這裡 */
pthread_mutex_t rm = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t ready_cv = PTHREAD_COND_INITIALIZER;

void set_ready(void) {
  pthread_mutex_lock(&rm);
  ready = 1;                                 /* 先改條件 */
  pthread_cond_signal(&ready_cv);            /* 沒人在等也沒關係，ready 已經記住了 */
  pthread_mutex_unlock(&rm);
}

void wait_ready(void) {
  pthread_mutex_lock(&rm);
  while (!ready)                             /* 條件已成立就根本不睡 */
    pthread_cond_wait(&ready_cv, &rm);
  pthread_mutex_unlock(&rm);
}

/* ============================== 測試 ============================== */
#define NP 3
#define NC 3
#define ITEMS 3000                           /* 每個 producer 放幾個 */

long consumed[2][NC];                        /* [0] Mesa、[1] Hoare：每個 consumer 拿到的總和 */

typedef struct { int id, hoare; } arg_t;

void *producer(void *p) {
  arg_t *a = p;
  for (int k = 1; k <= ITEMS; k++) {
    int item = a->id * 100000 + k;
    if (a->hoare) hoare_insert(item);
    else insert(item);
  }
  return NULL;
}

void *consumer(void *p) {
  arg_t *a = p;
  for (int k = 0; k < NP * ITEMS / NC; k++)
    consumed[a->hoare][a->id] += a->hoare ? hoare_remove() : remove_item();
  return NULL;
}

int run_buffer(int hoare) {
  pthread_t tp[NP], tc[NC];
  arg_t ap[NP], ac[NC];
  for (int i = 0; i < NP; i++) {
    ap[i] = (arg_t){ i, hoare };
    pthread_create(&tp[i], NULL, producer, &ap[i]);
  }
  for (int i = 0; i < NC; i++) {
    ac[i] = (arg_t){ i, hoare };
    pthread_create(&tc[i], NULL, consumer, &ac[i]);
  }
  for (int i = 0; i < NP; i++) pthread_join(tp[i], NULL);
  for (int i = 0; i < NC; i++) pthread_join(tc[i], NULL);
  long want = 0, got = 0;
  for (int i = 0; i < NP; i++)
    for (int k = 1; k <= ITEMS; k++) want += i * 100000L + k;
  for (int i = 0; i < NC; i++) got += consumed[hoare][i];
  int left = hoare ? hcount : count;
  printf("%s：放入總和 %ld，取出總和 %ld，最後 count = %d → %s\n",
         hoare ? "Hoare（semaphore 實作）" : "Mesa（pthread）", want, got, left,
         want == got && left == 0 ? "正確" : "錯誤");
  return want == got && left == 0;
}

int order[MAXW], norder = 0;
pthread_mutex_t om = PTHREAD_MUTEX_INITIALIZER;

void *ra_user(void *p) {
  int t = *(int *)p;
  acquire(t);
  pthread_mutex_lock(&om);
  order[norder++] = t;                       /* 記錄拿到資源的順序 */
  pthread_mutex_unlock(&om);
  release();
  return NULL;
}

int run_allocator(void) {
  int times[] = { 5, 1, 4, 2, 3 }, nt = 5;
  pthread_t th[5];
  acquire(0);                                /* main 先佔住資源，讓其他人都排隊 */
  for (int i = 0; i < nt; i++) pthread_create(&th[i], NULL, ra_user, &times[i]);
  for (;;) {                                 /* 等到 5 個人都在等 */
    pthread_mutex_lock(&ra);
    int w = nwait;
    pthread_mutex_unlock(&ra);
    if (w == nt) break;
    struct timespec ts = { 0, 1000000 };
    nanosleep(&ts, NULL);
  }
  release();
  for (int i = 0; i < nt; i++) pthread_join(th[i], NULL);
  int ok = 1;
  printf("ResourceAllocator：宣告時間 5 1 4 2 3，拿到資源的順序");
  for (int i = 0; i < norder; i++) {
    printf(" %d", order[i]);
    if (i > 0 && order[i] < order[i - 1]) ok = 0;
  }
  printf(" → %s\n", ok && norder == nt ? "time 小的先拿，正確" : "錯誤");
  return ok && norder == nt;
}

int main(void) {
  int ok = 1;
  ok &= run_buffer(0);

  mon_init(&hm);
  cond_init(&h_notFull);
  cond_init(&h_notEmpty);
  ok &= run_buffer(1);

  insert(7);                                 /* 單一 thread 時 if 版不會出事：buffer 不空就不等 */
  int v = remove_item_if();
  insert_if(8);
  int w = remove_item();
  printf("if 版（單一 thread）：拿到 %d、%d\n", v, w);
  ok &= v == 7 && w == 8;

  ok &= run_allocator();

  set_ready();                               /* 先通知、後等待：靠 ready 記住，不會睡死 */
  wait_ready();
  printf("先 set_ready 再 wait_ready：沒有卡住，ready = %d\n", ready);

  printf(ok ? "全部測試通過\n" : "有測試失敗\n");
  return ok ? 0 : 1;
}
