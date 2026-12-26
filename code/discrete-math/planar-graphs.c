/* Planar Graphs（平面圖）完整程式：只用來編譯驗證，頁面上的片段都從這裡取出 */
#include <stdio.h>
#include <string.h>

#define N 12
int g[N][N];                                   /* g[u][v] = 1：u、v 相鄰（簡單圖） */
int n;                                         /* 頂點數，編號 0..n-1 */

int edgeCount(void) {
  int e = 0;
  for (int u = 0; u < n; u++)
    for (int v = u + 1; v < n; v++) e += g[u][v];
  return e;
}

int degree(int v) {
  int d = 0;
  for (int u = 0; u < n; u++) d += g[v][u];
  return d;
}

/* ---------- 連通分量個數 k ---------- */
int seen[N];
void dfs(int v) {
  seen[v] = 1;
  for (int u = 0; u < n; u++)
    if (g[v][u] && !seen[u]) dfs(u);
}

int components(void) {
  int k = 0;
  memset(seen, 0, sizeof seen);
  for (int v = 0; v < n; v++)
    if (!seen[v]) { k++; dfs(v); }
  return k;
}

/* ---------- 有沒有三角形、girth（最短 cycle 長度） ---------- */
int hasTriangle(void) {
  for (int a = 0; a < n; a++)
    for (int b = a + 1; b < n; b++)
      if (g[a][b])
        for (int c = b + 1; c < n; c++)
          if (g[a][c] && g[b][c]) return 1;    /* a、b、c 兩兩相鄰 */
  return 0;
}

int girth(void) {                              /* 沒有 cycle（森林）回傳 0 */
  int best = 0, dist[N], par[N], q[N];
  for (int s = 0; s < n; s++) {                /* 從每個點做 BFS */
    int head = 0, tail = 0;
    for (int v = 0; v < n; v++) dist[v] = -1;
    dist[s] = 0; par[s] = -1; q[tail++] = s;
    while (head < tail) {
      int x = q[head++];
      for (int y = 0; y < n; y++) {
        if (!g[x][y]) continue;
        if (dist[y] < 0) { dist[y] = dist[x] + 1; par[y] = x; q[tail++] = y; }
        else if (par[x] != y) {                /* 非樹邊：圍出一個長度 ≤ dist[x]+dist[y]+1 的 cycle */
          int len = dist[x] + dist[y] + 1;
          if (best == 0 || len < best) best = len;
        }
      }
    }
  }
  return best;
}

/* ---------- 邊數上界：違反就一定不是平面圖 ---------- */
/* 回傳 0：違反上界，一定不是平面圖；1：不等式判不出來 */
int edgeBoundTest(void) {
  int v = n, e = edgeCount();
  if (v < 3) return 1;                         /* v < 3 時上界不適用（也一定是平面圖） */
  if (e > 3 * v - 6) return 0;                 /* 簡單平面圖：e ≤ 3v − 6 */
  if (!hasTriangle() && e > 2 * v - 4) return 0;   /* 沒有三角形：e ≤ 2v − 4 */
  return 1;
}

int girthBoundTest(void) {                     /* girth g ≥ 3：e ≤ g(v − 2) / (g − 2) */
  int v = n, e = edgeCount(), gg = girth();
  if (v < 3 || gg == 0) return 1;              /* 森林一定是平面圖 */
  return e * (gg - 2) <= gg * (v - 2);         /* 兩邊同乘 g − 2，避免小數 */
}

/* ---------- Kuratowski：找 K5 或 K3,3 的細分（subdivision） ---------- */
int isBranch[N], inner[N];                     /* inner[v] = 1：v 已被某條路徑當中間點用掉 */
int pa[10], pb[10], np;                        /* 要接起來的分支點對 */
int route[10][N], rlen[10];                    /* 找到的路徑（只用來印出來） */

int linkPair(int k);
int walk(int x, int t, int k) {                /* 第 k 條路徑目前走到 x，目標 t */
  route[k][rlen[k]++] = x;
  if (g[x][t]) {                               /* 直接連到目標：這條路徑完成 */
    route[k][rlen[k]] = t;
    if (linkPair(k + 1)) return 1;
  }
  for (int y = 0; y < n; y++)
    if (g[x][y] && !isBranch[y] && !inner[y]) {    /* 中間點不能是分支點、不能和別的路徑共用 */
      inner[y] = 1;
      if (walk(y, t, k)) return 1;
      inner[y] = 0;
    }
  rlen[k]--;
  return 0;
}

int linkPair(int k) {                          /* 依序替第 k 對分支點找路徑 */
  if (k == np) return 1;                       /* 每一對都接上了：找到細分 */
  rlen[k] = 0;
  return walk(pa[k], pb[k], k);
}

int tryBranches(const int A[], int na, const int B[], int nb) {
  memset(isBranch, 0, sizeof isBranch);
  memset(inner, 0, sizeof inner);
  np = 0;
  for (int i = 0; i < na; i++) isBranch[A[i]] = 1;
  for (int j = 0; j < nb; j++) isBranch[B[j]] = 1;
  if (nb == 0) {                               /* K5：A 裡的 5 點兩兩相連 */
    for (int i = 0; i < na; i++)
      for (int j = i + 1; j < na; j++) { pa[np] = A[i]; pb[np] = A[j]; np++; }
  } else {                                     /* K3,3：A 的每一點連到 B 的每一點 */
    for (int i = 0; i < na; i++)
      for (int j = 0; j < nb; j++) { pa[np] = A[i]; pb[np] = B[j]; np++; }
  }
  return linkPair(0);
}

int found5[5], found33[6];
int hasK5Subdivision(void) {                   /* 分支點度數至少 4 */
  int s[5];
  for (s[0] = 0; s[0] < n; s[0]++) for (s[1] = s[0] + 1; s[1] < n; s[1]++)
  for (s[2] = s[1] + 1; s[2] < n; s[2]++) for (s[3] = s[2] + 1; s[3] < n; s[3]++)
  for (s[4] = s[3] + 1; s[4] < n; s[4]++) {
    int ok = 1;
    for (int i = 0; i < 5; i++) if (degree(s[i]) < 4) ok = 0;
    if (ok && tryBranches(s, 5, s, 0)) { memcpy(found5, s, sizeof s); return 1; }
  }
  return 0;
}

int hasK33Subdivision(void) {                  /* 分支點度數至少 3 */
  int s[6];
  for (s[0] = 0; s[0] < n; s[0]++) for (s[1] = s[0] + 1; s[1] < n; s[1]++)
  for (s[2] = s[1] + 1; s[2] < n; s[2]++) for (s[3] = s[2] + 1; s[3] < n; s[3]++)
  for (s[4] = s[3] + 1; s[4] < n; s[4]++) for (s[5] = s[4] + 1; s[5] < n; s[5]++) {
    int ok = 1;
    for (int i = 0; i < 6; i++) if (degree(s[i]) < 3) ok = 0;
    if (!ok) continue;
    for (int m = 0; m < 32; m++) {             /* s[0] 固定在 A，其餘 5 點選 2 個進 A */
      int A[3], B[3], na = 1, nb = 0;
      A[0] = s[0];
      for (int i = 1; i < 6; i++) {
        if ((m >> (i - 1)) & 1) { if (na < 3) A[na++] = s[i]; else { na = 9; break; } }
        else { if (nb < 3) B[nb++] = s[i]; else { nb = 9; break; } }
      }
      if (na != 3 || nb != 3) continue;
      if (tryBranches(A, 3, B, 3)) {
        memcpy(found33, A, sizeof A); memcpy(found33 + 3, B, sizeof B);
        return 1;
      }
    }
  }
  return 0;
}

/* ---------- 判斷流程：先用邊數上界，判不出來再找 Kuratowski 子圖 ---------- */
int planarCheck(void) {                        /* 1：平面圖，0：不是 */
  int v = n, e = edgeCount();
  if (v < 3) return 1;                         /* 1、2 個點一定畫得出來 */
  if (e > 3 * v - 6) return 0;                 /* 違反 e ≤ 3v − 6 */
  if (!hasTriangle() && e > 2 * v - 4) return 0;   /* 沒有三角形卻違反 e ≤ 2v − 4 */
  if (hasK5Subdivision() || hasK33Subdivision()) return 0;   /* Kuratowski 定理 */
  return 1;                                    /* 沒有 K5、K3,3 細分 ⇔ 平面圖 */
}

/* ---------- Euler 公式：已知平面嵌入的每個面度數，驗算 ---------- */
int eulerCheck(int f, const int fdeg[], int k) {
  int sum = 0, e = edgeCount();
  for (int i = 0; i < f; i++) sum += fdeg[i];  /* 每條邊的兩側各算一次（橋的兩側是同一個面） */
  if (sum != 2 * e) return 0;                  /* 面度數總和 = 2e */
  return n - e + f == k + 1;                   /* 連通時 k = 1：v − e + f = 2 */
}

int facesByEuler(void) {                       /* 不用畫圖：f = e − v + k + 1 */
  return edgeCount() - n + components() + 1;
}

/* ---------- 測試 ---------- */
void reset(int nv) { n = nv; memset(g, 0, sizeof g); }
void add(int u, int v) { g[u][v] = g[v][u] = 1; }
void addStr(const char *s) {                   /* "AB BC CA" 這種格式 */
  for (; *s; s++)
    if (s[0] >= 'A' && s[0] <= 'Z' && s[1] >= 'A' && s[1] <= 'Z') { add(s[0] - 'A', s[1] - 'A'); s++; }
}

void report(const char *name) {
  int e = edgeCount();
  printf("%-10s v=%2d e=%2d k=%d tri=%d girth=%d 3v-6=%3d 2v-4=%3d bound=%d girthBound=%d",
         name, n, e, components(), hasTriangle(), girth(), 3 * n - 6, 2 * n - 4, edgeBoundTest(), girthBoundTest());
  int p = planarCheck();
  printf(" planar=%d", p);
  if (!p && edgeBoundTest()) {
    if (hasK5Subdivision()) {
      printf(" K5:");
      for (int i = 0; i < 5; i++) printf("%c", 'A' + found5[i]);
    } else if (hasK33Subdivision()) {
      printf(" K33:");
      for (int i = 0; i < 6; i++) printf("%c%s", 'A' + found33[i], i == 2 ? "|" : "");
      for (int k = 0; k < np; k++) {
        printf(" ");
        for (int i = 0; i <= rlen[k]; i++) printf("%c", 'A' + route[k][i]);
      }
    }
  }
  if (p) printf(" faces=%d", facesByEuler());
  printf("\n");
}

int main(void) {
  reset(4); addStr("AB AC AD BC BD CD"); report("K4");
  {
    int fd[4] = {3, 3, 3, 3};
    printf("K4 eulerCheck=%d\n", eulerCheck(4, fd, 1));
  }
  reset(5); addStr("AB AC AD AE BC BD BE CD CE DE"); report("K5");
  reset(6); addStr("AD AE AF BD BE BF CD CE CF"); report("K3,3");
  reset(5); addStr("AC AD AE BC BD BE"); report("K2,3");
  reset(10); addStr("AB BC CD DE EA AF BG CH DI EJ FH HJ JG GI IF"); report("Petersen");
  reset(8); addStr("AB BC CD DA EF FG GH HE AE BF CG DH"); report("Q3");
  {
    int fd[6] = {4, 4, 4, 4, 4, 4};
    printf("Q3 eulerCheck=%d\n", eulerCheck(6, fd, 1));
  }
  /* 中正 113-8 的圖：a..h = A..H */
  reset(8); addStr("AB AC AD AG BC BE BH CD CE CF DE DF EF DG GF GH FH EH"); report("ccu113-8");
  /* 有橋的例子：三角形 ABC + 橋 CD + 三角形 DEF */
  reset(6); addStr("AB BC CA CD DE EF FD"); report("bridge");
  {
    int fd[3] = {3, 3, 8};                     /* 兩個三角形內部 + 外面（橋的兩側都算） */
    printf("bridge eulerCheck=%d\n", eulerCheck(3, fd, 1));
  }
  /* 兩個連通分量：K4 + 三角形 */
  reset(7); addStr("AB AC AD BC BD CD EF FG GE"); report("K4+C3");
  {
    int fd[5] = {3, 3, 3, 3, 3};               /* K4 三個內面 + 三角形內面 + 共用的外面（K4 外圈 3 + 三角形 3 = 6） */
    int fd2[5] = {3, 3, 3, 3, 6};
    printf("K4+C3 eulerCheck(wrong)=%d eulerCheck=%d\n", eulerCheck(5, fd, 2), eulerCheck(5, fd2, 2));
  }
  /* K3,4 與刪點 */
  reset(7); addStr("AD AE AF AG BD BE BF BG CD CE CF CG"); report("K3,4");
  /* 輪圖 W5、K2,5 */
  reset(6); addStr("AB AC AD AE AF BC CD DE EF FB"); report("W5");
  reset(7); addStr("AC AD AE AF AG BC BD BE BF BG"); report("K2,5");
  return 0;
}
