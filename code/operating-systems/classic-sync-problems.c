/* Classic Synchronization Problems 經典同步問題
 * 編譯：gcc -std=c99 -Wall -Wextra -pthread classic-sync-problems.c
 *       另加 -fsanitize=address,undefined 或 -fsanitize=thread 各跑一次
 * sem_wait = wait = P，sem_post = signal = V
 */
#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <semaphore.h>
#include <stdio.h>
#include <stdlib.h>

/* ---------- 檢查用：記錄誰在臨界區，違反互斥就直接結束 ---------- */
static pthread_mutex_t chk = PTHREAD_MUTEX_INITIALIZER;
static int readers_in, writers_in, max_readers_in;
static int violations;

static void check_enter(int is_writer) {
  pthread_mutex_lock(&chk);
  if (is_writer) writers_in++; else readers_in++;
  if (readers_in > max_readers_in) max_readers_in = readers_in;
  if (writers_in > 1 || (writers_in == 1 && readers_in > 0)) violations++;
  pthread_mutex_unlock(&chk);
}

static void check_leave(int is_writer) {
  pthread_mutex_lock(&chk);
  if (is_writer) writers_in--; else readers_in--;
  pthread_mutex_unlock(&chk);
}

/* ======================= 1. Bounded Buffer ======================= */
#define N 4                      /* buffer 有 N 格 */
#define ITEMS 1000               /* 每個 producer 生產的數量 */

int buffer[N];
int in = 0, out = 0;             /* 下一個放入／取出的位置 */
sem_t empty;                     /* 空格數，初值 N */
sem_t full;                      /* 有東西的格數，初值 0 */
sem_t mutex;                     /* 保護 buffer、in、out，初值 1 */

long consumed_sum;               /* 檢查用：消費掉的 item 總和 */

int produce_item(int id, int k) { return id * ITEMS + k; }
void consume_item(int item) { consumed_sum += item; }

void *producer(void *arg) {
  int id = *(int *)arg;
  for (int k = 0; k < ITEMS; k++) {
    int item = produce_item(id, k);  /* 生產 item */
    sem_wait(&empty);                /* 等空格：沒有空格就睡 */
    sem_wait(&mutex);                /* 拿鎖 */
    buffer[in] = item;               /* 放進 buffer */
    in = (in + 1) % N;
    sem_post(&mutex);                /* 放鎖 */
    sem_post(&full);                 /* 多一格有東西 */
  }
  return NULL;
}

static pthread_mutex_t sum_lock = PTHREAD_MUTEX_INITIALIZER;

void *consumer(void *arg) {
  int count = *(int *)arg;
  for (int k = 0; k < count; k++) {
    sem_wait(&full);                 /* 等有東西：buffer 空就睡 */
    sem_wait(&mutex);                /* 拿鎖 */
    int item = buffer[out];          /* 從 buffer 取出 */
    out = (out + 1) % N;
    sem_post(&mutex);                /* 放鎖 */
    sem_post(&empty);                /* 多一個空格 */
    pthread_mutex_lock(&sum_lock);
    consume_item(item);              /* 消費 item */
    pthread_mutex_unlock(&sum_lock);
  }
  return NULL;
}

/* 錯誤版（不要用）：consumer 先拿鎖再等 full。
 * buffer 空時拿著 mutex 睡在 full 上，producer 拿不到 mutex 放不了東西 → deadlock */
void *consumer_wrong(void *arg) {
  int count = *(int *)arg;
  for (int k = 0; k < count; k++) {
    sem_wait(&mutex);                /* 錯：先拿鎖 */
    sem_wait(&full);                 /* 拿著鎖去睡 */
    int item = buffer[out];          /* 從 buffer 取出 */
    out = (out + 1) % N;
    sem_post(&mutex);                /* 放鎖 */
    sem_post(&empty);                /* 多一個空格 */
    consume_item(item);              /* 消費 item */
  }
  return NULL;
}

/* 錯誤版（不要用）：producer 先拿鎖再等 empty。
 * buffer 滿時拿著 mutex 睡在 empty 上，consumer 拿不到 mutex 取不了東西 → deadlock */
void *producer_wrong(void *arg) {
  int id = *(int *)arg;
  for (int k = 0; k < ITEMS; k++) {
    int item = produce_item(id, k);  /* 生產 item */
    sem_wait(&mutex);                /* 錯：先拿鎖 */
    sem_wait(&empty);                /* 拿著鎖去睡 */
    buffer[in] = item;               /* 放進 buffer */
    in = (in + 1) % N;
    sem_post(&mutex);                /* 放鎖 */
    sem_post(&full);                 /* 多一格有東西 */
  }
  return NULL;
}

/* ======================= 2. Readers–Writers ======================= */
#define ROUNDS 300

sem_t rw_mutex;                  /* reader 群和 writer 共用，初值 1 */
int read_count = 0;              /* 正在讀的 reader 數 */
sem_t w_mutex;                   /* 第二類：保護 write_count，初值 1 */
sem_t read_try;                  /* 第二類：有 writer 在等就擋住新 reader，初值 1 */
int write_count = 0;             /* 第二類：在等或在寫的 writer 數 */
int shared_data = 0;

void read_data(void) { check_enter(0); (void)shared_data; check_leave(0); }
void write_data(void) { check_enter(1); shared_data++; check_leave(1); }

/* 第一類（讀者優先）：只要還有 reader 在讀，新 reader 就能直接進來 */
void *reader(void *arg) {
  (void)arg;
  for (int k = 0; k < ROUNDS; k++) {
    sem_wait(&mutex);                /* 保護 read_count */
    read_count++;
    if (read_count == 1)             /* 第一個 reader */
      sem_wait(&rw_mutex);           /* 代表所有 reader 把 writer 擋在外面 */
    sem_post(&mutex);
    read_data();                     /* 讀資料：可以好幾個 reader 一起讀 */
    sem_wait(&mutex);
    read_count--;
    if (read_count == 0)             /* 最後一個離開的 reader */
      sem_post(&rw_mutex);           /* 放 writer 進來 */
    sem_post(&mutex);
  }
  return NULL;
}

void *writer(void *arg) {
  (void)arg;
  for (int k = 0; k < ROUNDS; k++) {
    sem_wait(&rw_mutex);             /* 一次只能一個 writer，而且不能有 reader */
    write_data();                    /* 寫資料 */
    sem_post(&rw_mutex);
  }
  return NULL;
}

/* 第二類（寫者優先）：有 writer 在等，新來的 reader 就要排在後面 */
void *reader2(void *arg) {
  (void)arg;
  for (int k = 0; k < ROUNDS; k++) {
    sem_wait(&read_try);             /* writer 在等時這裡會被擋住 */
    sem_wait(&mutex);
    read_count++;
    if (read_count == 1)
      sem_wait(&rw_mutex);
    sem_post(&mutex);
    sem_post(&read_try);
    read_data();                     /* 讀資料 */
    sem_wait(&mutex);
    read_count--;
    if (read_count == 0)
      sem_post(&rw_mutex);
    sem_post(&mutex);
  }
  return NULL;
}

void *writer2(void *arg) {
  (void)arg;
  for (int k = 0; k < ROUNDS; k++) {
    sem_wait(&w_mutex);
    write_count++;
    if (write_count == 1)            /* 第一個來的 writer */
      sem_wait(&read_try);           /* 關門：新 reader 進不來 */
    sem_post(&w_mutex);
    sem_wait(&rw_mutex);             /* 等已經在讀的 reader 讀完 */
    write_data();                    /* 寫資料 */
    sem_post(&rw_mutex);
    sem_wait(&w_mutex);
    write_count--;
    if (write_count == 0)            /* 最後一個 writer */
      sem_post(&read_try);           /* 開門 */
    sem_post(&w_mutex);
  }
  return NULL;
}

/* ===================== 3. Dining Philosophers ===================== */
#define PHIL 5
#define MEALS 200

sem_t chop[PHIL];                /* 每支筷子一個號誌，初值 1 */
sem_t room;                      /* 最多 PHIL-1 人上桌，初值 4 */
int eaten[PHIL];

void eat(int i) { eaten[i]++; }

/* 錯誤版（不要用）：大家都先拿左邊再拿右邊。
 * 5 人同時拿起左邊的筷子，每個人都等右邊 → circular wait → deadlock */
void *philosopher_naive(void *arg) {
  int i = *(int *)arg;
  int left = i, right = (i + 1) % PHIL;
  for (int k = 0; k < MEALS; k++) {
    /* 思考 */
    sem_wait(&chop[left]);           /* 拿左邊 */
    sem_wait(&chop[right]);          /* 拿右邊 */
    eat(i);                          /* 吃飯 */
    sem_post(&chop[left]);
    sem_post(&chop[right]);
  }
  return NULL;
}

/* 解法一：最多 4 人同時上桌，5 支筷子分給 4 人，一定有人拿到兩支 */
void *philosopher_room(void *arg) {
  int i = *(int *)arg;
  int left = i, right = (i + 1) % PHIL;
  for (int k = 0; k < MEALS; k++) {
    /* 思考 */
    sem_wait(&room);                 /* 上桌：已經 4 人就等 */
    sem_wait(&chop[left]);           /* 拿左邊 */
    sem_wait(&chop[right]);          /* 拿右邊 */
    eat(i);                          /* 吃飯 */
    sem_post(&chop[left]);
    sem_post(&chop[right]);
    sem_post(&room);                 /* 離桌 */
  }
  return NULL;
}

/* 解法二：奇數號先左後右，偶數號先右後左，打破循環等待 */
void *philosopher_asym(void *arg) {
  int i = *(int *)arg;
  int left = i, right = (i + 1) % PHIL;
  int first = (i % 2 == 1) ? left : right;
  int second = (i % 2 == 1) ? right : left;
  for (int k = 0; k < MEALS; k++) {
    /* 思考 */
    sem_wait(&chop[first]);          /* 奇數號先拿左、偶數號先拿右 */
    sem_wait(&chop[second]);
    eat(i);                          /* 吃飯 */
    sem_post(&chop[first]);
    sem_post(&chop[second]);
  }
  return NULL;
}

/* 解法三：monitor（用 mutex + condition variable 實作）。
 * 兩支筷子「一次拿」：只有左右鄰居都沒在吃，才把自己設成 EATING */
enum { THINKING, HUNGRY, EATING } state[PHIL];
pthread_mutex_t mon = PTHREAD_MUTEX_INITIALIZER;  /* monitor 的鎖：一次只有一人在 monitor 裡 */
pthread_cond_t self[PHIL];                        /* 每位哲學家一個 condition */

void test(int i) {
  if (state[(i + PHIL - 1) % PHIL] != EATING &&   /* 左鄰沒在吃 */
      state[i] == HUNGRY &&                       /* 自己餓了 */
      state[(i + 1) % PHIL] != EATING) {          /* 右鄰沒在吃 */
    state[i] = EATING;
    pthread_cond_signal(&self[i]);                /* 若 i 在等，叫醒它 */
  }
}

void pickup(int i) {
  pthread_mutex_lock(&mon);
  state[i] = HUNGRY;
  test(i);                                        /* 自己試試看 */
  while (state[i] != EATING)                      /* 還沒輪到就睡 */
    pthread_cond_wait(&self[i], &mon);
  pthread_mutex_unlock(&mon);
}

void putdown(int i) {
  pthread_mutex_lock(&mon);
  state[i] = THINKING;
  test((i + PHIL - 1) % PHIL);                    /* 幫左鄰檢查 */
  test((i + 1) % PHIL);                           /* 幫右鄰檢查 */
  pthread_mutex_unlock(&mon);
}

int eating_now, max_eating;
void *philosopher_monitor(void *arg) {
  int i = *(int *)arg;
  for (int k = 0; k < MEALS; k++) {
    pickup(i);
    pthread_mutex_lock(&chk);
    if (++eating_now > max_eating) max_eating = eating_now;
    pthread_mutex_unlock(&chk);
    eat(i);                          /* 吃飯 */
    pthread_mutex_lock(&chk);
    eating_now--;
    pthread_mutex_unlock(&chk);
    putdown(i);
  }
  return NULL;
}

/* ====================== 4. Sleeping Barber ====================== */
#define CHAIRS 3
#define CUSTOMERS 40

sem_t customers;                 /* 在等的客人數，初值 0：理髮師睡在這裡 */
sem_t barber;                    /* 理髮師叫下一位，初值 0：客人睡在這裡 */
sem_t seats;                     /* 保護 waiting，初值 1 */
int waiting = 0;                 /* 坐在等候椅上的客人數 */
int served, turned_away, closing;

void *barber_thread(void *arg) {
  (void)arg;
  while (1) {
    sem_wait(&customers);            /* 沒客人就睡覺 */
    sem_wait(&seats);
    if (closing && waiting == 0) { sem_post(&seats); break; }
    waiting--;                       /* 叫一位客人離開等候椅 */
    sem_post(&barber);               /* 理髮師準備好了 */
    sem_post(&seats);
    served++;                        /* 剪頭髮 */
  }
  return NULL;
}

void *customer_thread(void *arg) {
  (void)arg;
  sem_wait(&seats);
  if (waiting < CHAIRS) {            /* 還有空椅子 */
    waiting++;
    sem_post(&customers);            /* 叫醒（或通知）理髮師 */
    sem_post(&seats);
    sem_wait(&barber);               /* 等理髮師叫到自己 */
  } else {
    turned_away++;                   /* 椅子滿了，直接離開 */
    sem_post(&seats);
  }
  return NULL;
}

/* ================= 5. 執行順序：Rendezvous 與 Barrier ================= */
sem_t a_arrived, b_arrived;      /* 初值都是 0 */
int a1_done, b1_done, order_ok = 1;

void *thread_a(void *arg) {
  (void)arg;
  a1_done = 1;                       /* a1 */
  sem_post(&a_arrived);              /* 先通知「我到了」 */
  sem_wait(&b_arrived);              /* 再等對方 */
  if (!b1_done) order_ok = 0;        /* a2：此時 b1 一定做完了 */
  return NULL;
}

void *thread_b(void *arg) {
  (void)arg;
  b1_done = 1;                       /* b1 */
  sem_post(&b_arrived);
  sem_wait(&a_arrived);
  if (!a1_done) order_ok = 0;        /* b2 */
  return NULL;
}

#define NT 5
int count = 0;                   /* 已經到達 barrier 的 thread 數 */
sem_t bmutex;                    /* 保護 count，初值 1 */
sem_t turnstile;                 /* 閘門，初值 0 */
int before[NT], after_ok = 1;

void barrier_wait(void) {
  sem_wait(&bmutex);
  count++;
  if (count == NT)                   /* 最後一個到的 */
    for (int k = 0; k < NT; k++)
      sem_post(&turnstile);          /* 一次放 NT 個人過去 */
  sem_post(&bmutex);
  sem_wait(&turnstile);              /* 還沒到齊就在這裡等 */
}

void *worker(void *arg) {
  int id = *(int *)arg;
  before[id] = 1;                    /* 第一階段 */
  barrier_wait();
  for (int k = 0; k < NT; k++)       /* 第二階段：每個人的第一階段都做完了 */
    if (!before[k]) after_ok = 0;
  return NULL;
}

/* ============================ main ============================ */
static void run(void *(*fn)(void *), int n, int *args) {
  pthread_t t[8];
  for (int k = 0; k < n; k++) pthread_create(&t[k], NULL, fn, &args[k]);
  for (int k = 0; k < n; k++) pthread_join(t[k], NULL);
}

static void run_rw(void *(*rd)(void *), void *(*wr)(void *), const char *name) {
  pthread_t t[6];
  sem_init(&rw_mutex, 0, 1);
  sem_init(&mutex, 0, 1);
  sem_init(&w_mutex, 0, 1);
  sem_init(&read_try, 0, 1);
  read_count = write_count = 0;
  shared_data = 0; violations = 0; max_readers_in = 0;
  for (int k = 0; k < 4; k++) pthread_create(&t[k], NULL, rd, NULL);
  for (int k = 4; k < 6; k++) pthread_create(&t[k], NULL, wr, NULL);
  for (int k = 0; k < 6; k++) pthread_join(t[k], NULL);
  printf("%s：4 readers × %d 次、2 writers × %d 次，寫入 %d 次，互斥違規 %d 次，同時最多 %d 個 reader\n",
         name, ROUNDS, ROUNDS, shared_data, violations, max_readers_in);
}

int main(void) {
  int ids[PHIL] = {0, 1, 2, 3, 4};

  /* 1. bounded buffer：2 producers、2 consumers */
  sem_init(&empty, 0, N);
  sem_init(&full, 0, 0);
  sem_init(&mutex, 0, 1);
  {
    pthread_t p[2], c[2];
    int pid[2] = {0, 1}, cnt[2] = {ITEMS, ITEMS};
    for (int k = 0; k < 2; k++) pthread_create(&p[k], NULL, producer, &pid[k]);
    for (int k = 0; k < 2; k++) pthread_create(&c[k], NULL, consumer, &cnt[k]);
    for (int k = 0; k < 2; k++) { pthread_join(p[k], NULL); pthread_join(c[k], NULL); }
  }
  long expect = 0;
  for (int id = 0; id < 2; id++)
    for (int k = 0; k < ITEMS; k++) expect += produce_item(id, k);
  int e, f;
  sem_getvalue(&empty, &e);
  sem_getvalue(&full, &f);
  printf("bounded buffer：N = %d，消費總和 %ld（應為 %ld），結束時 empty = %d、full = %d\n",
         N, consumed_sum, expect, e, f);
  if (consumed_sum != expect || e != N || f != 0) return 1;

  /* 2. readers–writers 兩種版本 */
  run_rw(reader, writer, "第一類 readers-writers");
  if (violations) return 1;
  run_rw(reader2, writer2, "第二類 readers-writers");
  if (violations) return 1;

  /* 3. dining philosophers 三種不會死結的解法 */
  for (int k = 0; k < PHIL; k++) sem_init(&chop[k], 0, 1);
  sem_init(&room, 0, PHIL - 1);
  run(philosopher_room, PHIL, ids);
  run(philosopher_asym, PHIL, ids);
  for (int k = 0; k < PHIL; k++) { state[k] = THINKING; pthread_cond_init(&self[k], NULL); }
  run(philosopher_monitor, PHIL, ids);
  printf("dining philosophers：三種解法各吃 %d 輪，每人共吃", MEALS);
  for (int k = 0; k < PHIL; k++) printf(" %d", eaten[k]);
  printf(" 次；monitor 版同時最多 %d 人在吃\n", max_eating);
  for (int k = 0; k < PHIL; k++) if (eaten[k] != 3 * MEALS) return 1;
  if (max_eating > PHIL / 2) return 1;

  /* 4. sleeping barber */
  sem_init(&customers, 0, 0);
  sem_init(&barber, 0, 0);
  sem_init(&seats, 0, 1);
  {
    pthread_t b, c[CUSTOMERS];
    pthread_create(&b, NULL, barber_thread, NULL);
    for (int k = 0; k < CUSTOMERS; k++) pthread_create(&c[k], NULL, customer_thread, NULL);
    for (int k = 0; k < CUSTOMERS; k++) pthread_join(c[k], NULL);
    sem_wait(&seats);
    closing = 1;
    sem_post(&seats);
    sem_post(&customers);            /* 叫醒理髮師讓它下班 */
    pthread_join(b, NULL);
  }
  printf("sleeping barber：%d 位客人，剪了 %d 位、%d 位因為椅子滿了離開\n", CUSTOMERS, served, turned_away);
  if (served + turned_away != CUSTOMERS) return 1;

  /* 5. rendezvous 與 barrier */
  sem_init(&a_arrived, 0, 0);
  sem_init(&b_arrived, 0, 0);
  {
    pthread_t a, b;
    pthread_create(&a, NULL, thread_a, NULL);
    pthread_create(&b, NULL, thread_b, NULL);
    pthread_join(a, NULL);
    pthread_join(b, NULL);
  }
  sem_init(&bmutex, 0, 1);
  sem_init(&turnstile, 0, 0);
  run(worker, NT, ids);
  printf("rendezvous：a2、b2 都在 a1、b1 之後 %s；barrier：%d 個 thread 第二階段都看到全員完成 %s\n",
         order_ok ? "成立" : "失敗", NT, after_ok ? "成立" : "失敗");
  if (!order_ok || !after_ok) return 1;
  puts("all tests passed");
  return 0;
}
