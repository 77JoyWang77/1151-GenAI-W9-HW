/* Interprocess Communication 行程間通訊
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined ipc.c -o ipc
 * 內容：
 *   1. 共享記憶體上的 bounded buffer（in/out 版：最多放 BUFFER_SIZE - 1 個）
 *   2. 用 count 的版本，以及 count++ / count-- 交錯造成的 race condition
 *   3. POSIX shared memory：shm_open + ftruncate + mmap
 *   4. ordinary pipe：父寫子讀、EOF；dup2 接到 stdin/stdout（像 shell 的 |）
 *   5. named pipe（FIFO）：mkfifo
 */
#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <fcntl.h>
#include <unistd.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <sys/types.h>
#include <sys/wait.h>

/* ---------- 1. bounded buffer（放在共享記憶體裡） ---------- */
#define BUFFER_SIZE 5

typedef struct {
  volatile int buffer[BUFFER_SIZE];
  volatile int in;              /* 下一個空位 */
  volatile int out;             /* 第一個有資料的位置 */
  volatile int count;           /* count 版才用：目前有幾個 */
} shared_t;

shared_t *sh;                   /* 指向兩個行程都看得到的那塊記憶體 */

void producer(int next_produced) {
  while (((sh->in + 1) % BUFFER_SIZE) == sh->out)
    ;                           /* 滿了：什麼都不做，一直等 */
  sh->buffer[sh->in] = next_produced;
  sh->in = (sh->in + 1) % BUFFER_SIZE;
}

int consumer(void) {
  while (sh->in == sh->out)
    ;                           /* 空了：什麼都不做，一直等 */
  int next_consumed = sh->buffer[sh->out];
  sh->out = (sh->out + 1) % BUFFER_SIZE;
  return next_consumed;
}

/* ---------- 2. count 版：BUFFER_SIZE 格都能用，但 count 是共享變數 ---------- */
void producer_count(int next_produced) {
  while (sh->count == BUFFER_SIZE)
    ;                           /* 滿了 */
  sh->buffer[sh->in] = next_produced;
  sh->in = (sh->in + 1) % BUFFER_SIZE;
  sh->count++;                  /* 不是原子操作！ */
}

int consumer_count(void) {
  while (sh->count == 0)
    ;                           /* 空了 */
  int next_consumed = sh->buffer[sh->out];
  sh->out = (sh->out + 1) % BUFFER_SIZE;
  sh->count--;                  /* 不是原子操作！ */
  return next_consumed;
}

/* count++ 和 count-- 在機器層級各是三條指令；order 由 'P'、'C' 組成，
   依序讓 producer 或 consumer 執行下一條，回傳最後的 count */
int race(int count, const char *order) {
  int register1 = 0, register2 = 0, p = 0, c = 0;
  for (const char *s = order; *s; s++) {
    if (*s == 'P') {
      if (p == 0) register1 = count;              /* P1: register1 = count */
      else if (p == 1) register1 = register1 + 1; /* P2: register1 = register1 + 1 */
      else count = register1;                     /* P3: count = register1 */
      p++;
    } else {
      if (c == 0) register2 = count;              /* C1: register2 = count */
      else if (c == 1) register2 = register2 - 1; /* C2: register2 = register2 - 1 */
      else count = register2;                     /* C3: count = register2 */
      c++;
    }
  }
  return count;
}

/* ---------- 3. POSIX shared memory ---------- */
shared_t *create_shared(const char *name) {
  int fd = shm_open(name, O_CREAT | O_RDWR, 0666);     /* 建立共享記憶體物件 */
  if (fd == -1) return NULL;
  if (ftruncate(fd, sizeof(shared_t)) == -1) return NULL;  /* 設定大小 */
  void *p = mmap(NULL, sizeof(shared_t), PROT_READ | PROT_WRITE,
                 MAP_SHARED, fd, 0);                    /* 映射進自己的位址空間 */
  close(fd);                    /* 映射建好後 fd 就可以關了 */
  return p == MAP_FAILED ? NULL : (shared_t *)p;
}

/* parent 當 producer、child 當 consumer，透過共享記憶體傳 n 個數字 */
int shm_demo(int n) {
  const char *name = "/ipc_demo_buffer";
  sh = create_shared(name);
  if (sh == NULL) return -1;
  sh->in = sh->out = sh->count = 0;
  pid_t pid = fork();
  if (pid < 0) return -1;
  if (pid == 0) {                       /* child：consumer */
    int sum = 0;
    for (int i = 0; i < n; i++) sum += consumer();
    _exit(sum == n * (n + 1) / 2 ? 0 : 1);
  }
  for (int i = 1; i <= n; i++) producer(i);   /* parent：producer */
  int status;
  waitpid(pid, &status, 0);
  munmap((void *)sh, sizeof(shared_t));
  shm_unlink(name);                     /* 刪掉名字，最後一個人 unmap 後才真的釋放 */
  return WIFEXITED(status) ? WEXITSTATUS(status) : -1;
}

/* ---------- 4. ordinary pipe ---------- */
int pipe_demo(const char *msg) {
  int fd[2];
  char buf[64];
  if (pipe(fd) == -1) return -1;        /* fd[0] 讀端、fd[1] 寫端 */
  pid_t pid = fork();
  if (pid < 0) return -1;
  if (pid > 0) {                        /* parent：寫 */
    close(fd[0]);                       /* 關掉用不到的讀端 */
    write(fd[1], msg, strlen(msg));
    close(fd[1]);                       /* 寫完就關：reader 才讀得到 EOF */
    wait(NULL);
  } else {                              /* child：讀 */
    close(fd[1]);                       /* 關掉用不到的寫端 */
    ssize_t n;
    while ((n = read(fd[0], buf, sizeof buf - 1)) > 0) {
      buf[n] = '\0';
      printf("child 讀到 %zd bytes：%s\n", n, buf);
    }
    printf("read 回傳 0：寫端全關了，EOF\n");
    close(fd[0]);
    fflush(stdout);
    _exit(0);
  }
  return 0;
}

/* 像 shell 的「echo hello pipe | 父行程」：child 的 stdout、parent 的 stdin 都接到 pipe */
int pipe_redirect(char *line, int size) {
  int saved = dup(STDIN_FILENO);        /* 測試用：先保存原本的 stdin */
  int fd[2];
  if (pipe(fd) == -1) return -1;
  pid_t pid = fork();
  if (pid < 0) return -1;
  if (pid == 0) {                       /* child */
    close(fd[0]);
    dup2(fd[1], STDOUT_FILENO);         /* fd 1 改成指向 pipe 的寫端 */
    close(fd[1]);                       /* 原本的 fd[1] 用不到了 */
    execlp("echo", "echo", "hello", "pipe", (char *)NULL);
    _exit(127);                         /* exec 失敗才會走到這裡 */
  }
  close(fd[1]);                         /* parent 不寫：一定要關，否則讀不到 EOF */
  dup2(fd[0], STDIN_FILENO);            /* fd 0 改成指向 pipe 的讀端 */
  close(fd[0]);
  if (fgets(line, size, stdin) == NULL) line[0] = '\0';
  wait(NULL);
  dup2(saved, STDIN_FILENO);            /* 測試用：還原 stdin */
  close(saved);
  clearerr(stdin);
  return 0;
}

/* ---------- 5. named pipe（FIFO） ---------- */
int fifo_demo(void) {
  const char *path = "/tmp/ipc_demo_fifo";
  unlink(path);
  if (mkfifo(path, 0666) == -1) return -1;    /* 在檔案系統建立一個有名字的 pipe */
  pid_t pid = fork();
  if (pid < 0) return -1;
  if (pid == 0) {                             /* 寫的一方：任何有權限的行程都能 open */
    int wfd = open(path, O_WRONLY);           /* 會等到有人用讀的方式 open */
    write(wfd, "via fifo", 8);
    close(wfd);
    _exit(0);
  }
  int rfd = open(path, O_RDONLY);
  char buf[16] = {0};
  ssize_t n = read(rfd, buf, sizeof buf - 1);
  close(rfd);
  wait(NULL);
  unlink(path);                               /* FIFO 不會自己消失，要刪掉 */
  return (n == 8 && strcmp(buf, "via fifo") == 0) ? 0 : 1;
}

/* ---------- 測試 ---------- */
int main(void) {
  /* 1. 單一行程裡模擬 bounded buffer 的滿與空 */
  static shared_t local;
  sh = &local;
  for (int i = 1; i <= BUFFER_SIZE - 1; i++) producer(i);
  printf("in/out 版放了 %d 個後：in=%d out=%d，滿了（(in+1)%%%d == out）：%s\n",
         BUFFER_SIZE - 1, sh->in, sh->out, BUFFER_SIZE,
         ((sh->in + 1) % BUFFER_SIZE) == sh->out ? "是" : "否");
  int a = consumer(), b = consumer();
  printf("取出 %d %d 後 in=%d out=%d\n", a, b, sh->in, sh->out);

  sh->in = sh->out = sh->count = 0;
  for (int i = 1; i <= BUFFER_SIZE; i++) producer_count(i);
  printf("count 版可以放滿 %d 個：count=%d in=%d out=%d\n", BUFFER_SIZE, sh->count, sh->in, sh->out);

  /* 2. race：count = 5，producer 和 consumer 各做一次，正確答案是 5 */
  const char *orders[] = { "PPPCCC", "PPCCPC", "PCPCCP", "CCPPPC" };
  for (int i = 0; i < 4; i++)
    printf("交錯 %s：count = %d\n", orders[i], race(5, orders[i]));

  /* 3. 跨行程：shared memory 上的 producer / consumer */
  printf("shm_demo(20)：%s\n", shm_demo(20) == 0 ? "child 收到 1..20，總和正確" : "失敗");

  /* 4. pipe */
  fflush(stdout);
  pipe_demo("hello");
  char line[64];
  pipe_redirect(line, sizeof line);
  printf("parent 從 stdin 讀到：%s", line);

  /* 5. FIFO */
  printf("fifo_demo：%s\n", fifo_demo() == 0 ? "成功" : "失敗");
  return 0;
}
