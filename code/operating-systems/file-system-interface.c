/* File-System Interface 檔案系統介面與目錄結構
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined file-system-interface.c
 * 第一部分在暫存目錄裡實際呼叫 open / read / write / lseek / link / unlink / symlink / stat；
 * 第二部分是頁面動畫用的兩個模擬器：迷你目錄樹（inode＋目錄項）與兩層 open-file table。
 */
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>

/* ===================== 第一部分：真的 system call ===================== */

static char tmpdir[] = "/tmp/fsiXXXXXX";
static char F[128], G[128], S[128];

static void showFile(const char *label, const char *p) {
  char buf[64] = {0};
  int fd = open(p, O_RDONLY);
  ssize_t n = fd >= 0 ? read(fd, buf, sizeof buf - 1) : -1;
  if (fd >= 0) close(fd);
  printf("%s: \"%s\" (%zd bytes)\n", label, n > 0 ? buf : "", n);
}

static void put(const char *p, const char *s) {
  int fd = open(p, O_WRONLY | O_CREAT | O_TRUNC, 0644);
  if (write(fd, s, strlen(s)) < 0) perror("write");
  close(fd);
}

/* cat 的骨架：read 回傳實際讀到幾個 byte，讀到檔尾回傳 0 */
void catLike(const char *path) {
  char buf[4096];
  ssize_t n;
  int fd = open(path, O_RDONLY);                  /* 0、1、2 已被占用，拿到最小可用的 3 */
  printf("open -> %d\n", fd);
  while ((n = read(fd, buf, sizeof buf)) > 0) {
    printf("read -> %zd\n", n);
    if (write(1, buf, n) != n) break;             /* fd 1 = 標準輸出 */
  }
  printf("read -> %zd (EOF)\n", n);
  close(fd);
}

/* 兩次 open()：各有自己的 open-file 項目與 offset，後寫的蓋掉先寫的 */
void twoOpens(const char *path) {
  int a = open(path, O_WRONLY | O_CREAT | O_TRUNC, 0644);
  int b = open(path, O_WRONLY);
  if (write(a, "AAAA", 4) != 4) perror("write"); /* a 的 offset：0 → 4 */
  if (write(b, "BB", 2) != 2) perror("write");   /* b 的 offset 還是 0：蓋掉前兩個 A */
  close(a);
  close(b);
}

/* fork() 之後：child 繼承同一個 open-file 項目，offset 共用 */
void forkShare(const char *path) {
  int fd = open(path, O_WRONLY | O_CREAT | O_TRUNC, 0644);
  if (fork() == 0) {
    if (write(fd, "AAAA", 4) != 4) perror("write"); /* child 寫完，共用的 offset 變成 4 */
    _exit(0);
  }
  wait(NULL);
  if (write(fd, "BB", 2) != 2) perror("write");  /* parent 從 offset 4 接著寫 */
  close(fd);
}

/* lseek 改的是 offset；之後的 read 從新位置開始 */
void seekDemo(const char *path) {
  char buf[8] = {0};
  int fd = open(path, O_RDONLY);                  /* 檔案內容是 "0123456789" */
  ssize_t n1 = read(fd, buf, 4);                  /* 讀 "0123"，offset 0 → 4 */
  off_t pos = lseek(fd, 2, SEEK_CUR);             /* 從目前位置再往後 2：offset 6 */
  ssize_t n2 = read(fd, buf, 3);                  /* 讀 "678"，offset 6 → 9 */
  ssize_t n3 = read(fd, buf + 3, 5);              /* 只剩 1 byte "9"，回傳 1 */
  printf("n1=%zd pos=%ld n2=%zd n3=%zd buf=%s\n", n1, (long)pos, n2, n3, buf);
  close(fd);
}

/* hard link 與 symbolic link：看 inode 編號與 link count */
void linkDemo(void) {
  struct stat sf, sg, ss;
  put(F, "hello\n");
  link(F, G);                                     /* hard link：g 和 f 是同一個 inode */
  symlink(F, S);                                  /* symlink：s 是新的 inode，內容是 f 的路徑 */
  stat(F, &sf);
  stat(G, &sg);
  lstat(S, &ss);                                  /* lstat 看 symlink 本身，不跟過去 */
  printf("f nlink=%ld, g same inode=%s, s same inode=%s, s size=%ld\n", (long)sf.st_nlink,
         sf.st_ino == sg.st_ino ? "yes" : "no", sf.st_ino == ss.st_ino ? "yes" : "no", (long)ss.st_size);
  unlink(F);                                      /* rm f：只刪掉一個名字，nlink 2 → 1 */
  stat(G, &sg);
  printf("after rm f: g nlink=%ld\n", (long)sg.st_nlink);
  showFile("cat g", G);                           /* 資料還在：g 仍指向那個 inode */
  int fd = open(S, O_RDONLY);                     /* s 存的路徑已經不存在：dangling */
  printf("open s -> %d (%s)\n", fd, fd < 0 ? strerror(errno) : "ok");
  if (fd >= 0) close(fd);
}

/* 檔案開著時被 unlink：名字消失，但資料要等最後一個 close 才釋放 */
void unlinkWhileOpen(void) {
  char buf[8] = {0};
  struct stat st;
  put(F, "data");
  int fd = open(F, O_RDONLY);
  unlink(F);                                      /* 目錄項刪掉了，nlink 變 0 */
  fstat(fd, &st);
  printf("name exists=%s nlink=%ld\n", access(F, F_OK) == 0 ? "yes" : "no", (long)st.st_nlink);
  ssize_t n = read(fd, buf, sizeof buf - 1);      /* 還開著，照樣讀得到 */
  printf("read -> %zd \"%s\"\n", n, buf);
  close(fd);                                      /* open count 也歸零，這時才真的釋放 */
}

/* ===================== 權限、存取方式（純計算） ===================== */

/* mode 的低 9 個位元 → "rwxr-x---" */
void permString(int mode, char out[10]) {
  const char *rwx = "rwx";
  for (int i = 0; i < 9; i++)
    out[i] = (mode >> (8 - i)) & 1 ? rwx[i % 3] : '-';
  out[9] = '\0';
}

/* UNIX 權限檢查：owner → group → others，只用「第一個符合」的那組位元 */
int canAccess(int mode, int fuid, int fgid, int uid, int gid, int want) { /* want：4 讀、2 寫、1 執行 */
  int bits;
  if (uid == fuid)
    bits = (mode >> 6) & 7;                       /* 是 owner：就算 group 位元比較寬也不看 */
  else if (gid == fgid)
    bits = (mode >> 3) & 7;
  else
    bits = mode & 7;
  return (bits & want) == want;
}

/* direct access：第 n 筆固定長度記錄在第幾個 block、block 內的哪個位置 */
void recordLocation(long n, long recSize, long blkSize, long *blk, long *off) {
  long byte = n * recSize;                        /* 記錄從 0 開始編號 */
  *blk = byte / blkSize;
  *off = byte % blkSize;
}

/* ===================== 第二部分：迷你目錄樹（動畫 dir-tree） ===================== */

#define NINODE 16
#define NENT 6
enum { FREE, DIR_T, FILE_T, SYMLINK_T };
struct dent { char name[12]; int ino; };          /* 目錄項：名字 → inode 編號 */
struct inode {
  int type, nlink;                                /* nlink：有幾個目錄項指向它 */
  int n;
  struct dent e[NENT];                            /* 目錄才用：目錄內容 */
  char target[40];                                /* symlink 才用：存的是路徑字串 */
};
struct inode it[NINODE];                          /* it[0] 是根目錄 / */

int ialloc(int type) {
  for (int i = 1; i < NINODE; i++)
    if (it[i].type == FREE) {
      memset(&it[i], 0, sizeof it[i]);
      it[i].type = type;
      return i;
    }
  return -1;
}

int dirlookup(int dir, const char *name) {
  for (int k = 0; k < it[dir].n; k++)
    if (strcmp(it[dir].e[k].name, name) == 0) return it[dir].e[k].ino;
  return -1;
}

/* 路徑解析：從根目錄一段一段找；follow = 最後一段是 symlink 時要不要跟過去 */
int namei(const char *path, int follow, int depth) {
  if (depth > 8) return -2;                       /* 跟了太多層 symlink，可能有環（ELOOP） */
  int cur = 0;                                    /* 只處理絕對路徑：從 / 開始 */
  const char *p = path;
  while (*p == '/') p++;
  while (*p) {
    char comp[12];
    int len = 0;
    while (*p && *p != '/' && len < 11) comp[len++] = *p++;
    comp[len] = '\0';
    while (*p == '/') p++;
    if (it[cur].type != DIR_T) return -1;         /* 中間這段不是目錄（ENOTDIR） */
    int next = dirlookup(cur, comp);              /* 讀目錄內容，找這個名字 */
    if (next < 0) return -1;                      /* 找不到（ENOENT） */
    if (it[next].type == SYMLINK_T && (follow || *p)) {
      next = namei(it[next].target, 1, depth + 1); /* symlink：改去解析它存的路徑 */
      if (next < 0) return next;                  /* 目標不存在：dangling */
    }
    cur = next;
  }
  return cur;
}

/* 把路徑拆成「父目錄的 inode」和「最後一段名字」 */
int parentOf(const char *path, char name[12]) {
  const char *slash = strrchr(path, '/');
  char dir[64];
  size_t n = (size_t)(slash - path);
  if (n > 63) n = 63;
  memcpy(dir, path, n);
  dir[n] = '\0';
  strncpy(name, slash + 1, 11);
  name[11] = '\0';
  return namei(dir, 1, 0);
}

int addEntry(int dir, const char *name, int ino) {
  if (it[dir].type != DIR_T || it[dir].n == NENT || dirlookup(dir, name) >= 0) return -1;
  strcpy(it[dir].e[it[dir].n].name, name);
  it[dir].e[it[dir].n++].ino = ino;
  it[ino].nlink++;                                /* 多一個名字指向它 */
  return 0;
}

void removeEntry(int dir, int k) {
  it[dir].e[k] = it[dir].e[--it[dir].n];          /* 用最後一項補位 */
}

/* mkdir 與 touch：配一個新的 inode，在父目錄加一個目錄項 */
int fs_create(const char *path, int type) {
  char name[12];
  int dir = parentOf(path, name);
  if (dir < 0 || name[0] == '\0' || dirlookup(dir, name) >= 0) return -1;
  int ino = ialloc(type);
  if (ino < 0) return -1;
  if (addEntry(dir, name, ino) < 0) {             /* 父目錄已滿或不是目錄：把 inode 還回去 */
    it[ino].type = FREE;
    return -1;
  }
  if (type == DIR_T) {
    it[ino].nlink++;                              /* 新目錄自己的 "." */
    it[dir].nlink++;                              /* 新目錄的 ".." 指回父目錄 */
  }
  return ino;
}

/* ln old new：hard link，新名字指向同一個 inode */
int fs_link(const char *old, const char *newp) {
  char name[12];
  int ino = namei(old, 0, 0);
  if (ino < 0 || it[ino].type == DIR_T) return -1; /* 不准 hard link 到目錄：避免產生環 */
  int dir = parentOf(newp, name);
  if (dir < 0) return -1;
  return addEntry(dir, name, ino);                /* nlink + 1，沒有新的 inode */
}

/* ln -s target new：symbolic link，配一個新 inode 存路徑字串 */
int fs_symlink(const char *target, const char *newp) {
  char name[12];
  int dir = parentOf(newp, name);
  if (dir < 0 || dirlookup(dir, name) >= 0) return -1;
  int ino = ialloc(SYMLINK_T);
  if (ino < 0) return -1;
  strncpy(it[ino].target, target, 39);            /* 只存字串，不檢查目標存不存在 */
  if (addEntry(dir, name, ino) < 0) {
    it[ino].type = FREE;
    return -1;
  }
  return ino;
}

/* rm（unlink）：刪掉一個目錄項；nlink 歸零才釋放 inode */
int fs_unlink(const char *path) {
  char name[12];
  int dir = parentOf(path, name);
  if (dir < 0) return -1;
  int k = 0;
  while (k < it[dir].n && strcmp(it[dir].e[k].name, name) != 0) k++;
  if (k == it[dir].n) return -1;                  /* 沒有這個名字 */
  int ino = it[dir].e[k].ino;
  if (it[ino].type == DIR_T && it[ino].n > 0) return -1; /* 非空目錄不能刪 */
  removeEntry(dir, k);
  it[ino].nlink--;
  if (it[ino].type == DIR_T) {
    it[ino].nlink--;                              /* 自己的 "." 也不見了 */
    it[dir].nlink--;                              /* 它的 ".." 不再指向父目錄 */
  }
  if (it[ino].nlink == 0) it[ino].type = FREE;    /* 沒有名字指向它（也沒人開著）才釋放 */
  return 0;
}

/* mv old new（同一個檔案系統）：加新目錄項、刪舊目錄項，資料不動 */
int fs_rename(const char *old, const char *newp) {
  char name[12];
  int ino = namei(old, 0, 0);
  if (ino < 0 || it[ino].type == DIR_T) return -1; /* 這個模擬只搬檔案 */
  int dir = parentOf(newp, name);
  if (dir < 0 || addEntry(dir, name, ino) < 0) return -1;
  return fs_unlink(old);                          /* nlink 先 +1 再 −1，最後不變 */
}

void fs_init(void) {
  memset(it, 0, sizeof it);
  it[0].type = DIR_T;
  it[0].nlink = 2;                                /* 根目錄的 "." 和 ".." 都指向自己 */
}

static void dumpTree(int dir, int depth) {
  for (int k = 0; k < it[dir].n; k++) {
    int i = it[dir].e[k].ino;
    printf("%*s%s [i%d %s nlink=%d%s%s]\n", depth * 2 + 2, "", it[dir].e[k].name, i,
           it[i].type == DIR_T ? "dir" : it[i].type == FILE_T ? "file" : "symlink", it[i].nlink,
           it[i].type == SYMLINK_T ? " -> " : "", it[i].type == SYMLINK_T ? it[i].target : "");
    if (it[i].type == DIR_T) dumpTree(i, depth + 1);
  }
}

/* ===================== 第二部分：open-file table（動畫 open-file-table） ===================== */

#define NPROC 3
#define NFD 6
#define NFILE 6
#define TTY (-2)                                  /* fd 0、1、2：終端機 */
struct ofile { int ino, offset, refs; };          /* system-wide：每次 open() 一項，offset 在這裡 */
struct ofile ftab[NFILE];
int fdt[NPROC][NFD];                              /* per-process fd 表：存 ftab 的索引，-1 = 空 */
int icount[NINODE];                               /* in-memory inode 的 open count */
int fsize[NINODE];

int sys_open(int p, int ino) {
  int f = 0, fd = 0;
  while (f < NFILE && ftab[f].refs > 0) f++;      /* 找一個空的 open-file 項目 */
  while (fd < NFD && fdt[p][fd] != -1) fd++;      /* 最小可用的 fd */
  if (f == NFILE || fd == NFD) return -1;
  ftab[f].ino = ino;
  ftab[f].offset = 0;                             /* 每次 open 都有自己的 offset，從 0 開始 */
  ftab[f].refs = 1;
  fdt[p][fd] = f;
  icount[ino]++;                                  /* 這個檔案又多一個人開著 */
  return fd;
}

int sys_read(int p, int fd, int n) {
  struct ofile *o = &ftab[fdt[p][fd]];
  int left = fsize[o->ino] - o->offset;
  if (left < 0) left = 0;                         /* lseek 到檔尾之後：沒有東西可讀 */
  if (n > left) n = left;                         /* 到檔尾就回傳 0 */
  o->offset += n;
  return n;
}

int sys_write(int p, int fd, int n) {
  struct ofile *o = &ftab[fdt[p][fd]];
  o->offset += n;
  if (o->offset > fsize[o->ino]) fsize[o->ino] = o->offset; /* 寫過檔尾，檔案變大 */
  return n;
}

int sys_lseek(int p, int fd, int off) {
  ftab[fdt[p][fd]].offset = off;                  /* 只改 offset，不碰磁碟 */
  return off;
}

int sys_dup(int p, int fd) {
  int nfd = 0;
  while (nfd < NFD && fdt[p][nfd] != -1) nfd++;
  if (nfd == NFD) return -1;
  fdt[p][nfd] = fdt[p][fd];                       /* 指向同一個 open-file 項目 */
  if (fdt[p][fd] >= 0) ftab[fdt[p][fd]].refs++;
  return nfd;
}

void sys_fork(int parent, int child) {
  for (int fd = 0; fd < NFD; fd++) {
    fdt[child][fd] = fdt[parent][fd];             /* 複製 fd 表，指向同樣的項目 */
    if (fdt[child][fd] >= 0) ftab[fdt[child][fd]].refs++; /* 所以 offset 共用 */
  }
}

int sys_close(int p, int fd) {
  int f = fdt[p][fd];
  fdt[p][fd] = -1;
  if (f >= 0 && --ftab[f].refs == 0)              /* 最後一個指向它的 fd 關掉了 */
    icount[ftab[f].ino]--;                        /* open count 歸零時 inode 才能移出記憶體 */
  return 0;
}

void oft_init(void) {
  memset(ftab, 0, sizeof ftab);
  memset(icount, 0, sizeof icount);
  for (int p = 0; p < NPROC; p++)
    for (int fd = 0; fd < NFD; fd++) fdt[p][fd] = fd < 3 && p < 2 ? TTY : -1;
  fsize[0] = 10;                                  /* 檔案 f：10 bytes */
  fsize[1] = 5;                                   /* 檔案 g：5 bytes */
}

static void dumpOft(const char *tag) {
  printf("[%s]", tag);
  for (int f = 0; f < NFILE; f++)
    if (ftab[f].refs) printf(" ftab%d{%c off=%d refs=%d}", f, "fg"[ftab[f].ino], ftab[f].offset, ftab[f].refs);
  printf(" | open count f=%d g=%d | size f=%d g=%d\n", icount[0], icount[1], fsize[0], fsize[1]);
}

int main(void) {
  if (!mkdtemp(tmpdir)) return 1;
  snprintf(F, sizeof F, "%s/f", tmpdir);
  snprintf(G, sizeof G, "%s/g", tmpdir);
  snprintf(S, sizeof S, "%s/s", tmpdir);

  puts("== catLike ==");
  put(F, "helloworld\n");
  fflush(stdout);
  catLike(F);

  puts("== twoOpens / forkShare ==");
  twoOpens(F);
  showFile("twoOpens", F);
  fflush(stdout);
  forkShare(F);
  showFile("forkShare", F);

  puts("== seekDemo ==");
  put(F, "0123456789");
  seekDemo(F);
  unlink(F);

  puts("== linkDemo ==");
  linkDemo();
  unlink(G);
  unlink(S);

  puts("== unlinkWhileOpen ==");
  unlinkWhileOpen();

  puts("== chmod ==");
  char ps[10];
  put(F, "x");
  chmod(F, 0754);
  struct stat st;
  stat(F, &st);
  permString(st.st_mode & 0777, ps);
  printf("chmod 754 -> %s\n", ps);
  permString(0640, ps);
  printf("0640 -> %s\n", ps);
  unlink(F);
  rmdir(tmpdir);
  /* owner 是 1000、group 是 50；mode 0460：owner r--、group rw- */
  printf("owner(1000,50) write 0460 -> %d\n", canAccess(0460, 1000, 50, 1000, 50, 2));
  printf("group(1001,50) write 0460 -> %d\n", canAccess(0460, 1000, 50, 1001, 50, 2));
  printf("other(1002,60) read 0754 -> %d, exec -> %d\n", canAccess(0754, 1000, 50, 1002, 60, 4), canAccess(0754, 1000, 50, 1002, 60, 1));

  puts("== recordLocation ==");
  long blk, off;
  recordLocation(1000, 128, 4096, &blk, &off);
  printf("record 1000 (128B, 4KB block) -> block %ld offset %ld\n", blk, off);

  puts("== dir-tree ==");
  fs_init();
  fs_create("/home", DIR_T);
  fs_create("/home/amy", DIR_T);
  fs_create("/home/amy/a.txt", FILE_T);
  fs_create("/tmp", DIR_T);
  printf("ln -> %d\n", fs_link("/home/amy/a.txt", "/tmp/b"));
  printf("ln -s -> %d\n", fs_symlink("/home/amy/a.txt", "/tmp/s"));
  printf("ln dir -> %d (expect -1)\n", fs_link("/home", "/tmp/h"));
  dumpTree(0, 0);
  printf("root nlink=%d home nlink=%d\n", it[0].nlink, it[namei("/home", 1, 0)].nlink);
  printf("namei /tmp/s -> i%d (a.txt is i%d)\n", namei("/tmp/s", 1, 0), namei("/home/amy/a.txt", 1, 0));
  printf("rm a.txt -> %d\n", fs_unlink("/home/amy/a.txt"));
  printf("namei /tmp/s -> %d (dangling)\n", namei("/tmp/s", 1, 0));
  printf("b nlink=%d\n", it[namei("/tmp/b", 1, 0)].nlink);
  printf("rm /home -> %d (not empty)\n", fs_unlink("/home"));
  printf("mv /tmp/b /home/amy/c -> %d\n", fs_rename("/tmp/b", "/home/amy/c"));
  fs_symlink("/tmp/l2", "/tmp/l1");
  fs_symlink("/tmp/l1", "/tmp/l2");
  printf("namei /tmp/l1 -> %d (ELOOP=-2)\n", namei("/tmp/l1", 1, 0));
  int r1 = fs_unlink("/home/amy/c");
  int r2 = fs_unlink("/tmp/s");
  int r3 = fs_unlink("/home/amy");
  printf("rm c -> %d, rm s -> %d, rmdir amy -> %d; home nlink=%d\n", r1, r2, r3, it[namei("/home", 1, 0)].nlink);
  dumpTree(0, 0);

  puts("== open-file table ==");
  oft_init();
  int a = sys_open(0, 0), b = sys_open(1, 0);
  sys_write(0, a, 4);
  sys_write(1, b, 2);
  printf("A fd=%d B fd=%d\n", a, b);
  dumpOft("two opens");
  oft_init();
  a = sys_open(0, 0);
  sys_fork(0, 2);
  sys_write(2, a, 4);
  sys_write(0, a, 2);
  dumpOft("fork share");
  sys_close(0, a);
  dumpOft("A close");
  sys_close(2, a);
  dumpOft("C close");
  oft_init();
  a = sys_open(0, 0);
  int d = sys_dup(0, a);
  int n1 = sys_read(0, a, 4);
  int n2 = sys_read(0, d, 4);                     /* 共用 offset：接著從 4 讀 */
  int n3 = sys_read(0, a, 4096);                  /* 只剩 2 bytes */
  int n4 = sys_read(0, a, 4096);                  /* 檔尾：0 */
  printf("dup -> %d, reads %d %d %d %d\n", d, n1, n2, n3, n4);
  sys_lseek(0, d, 0);
  dumpOft("dup+lseek");
  return 0;
}
