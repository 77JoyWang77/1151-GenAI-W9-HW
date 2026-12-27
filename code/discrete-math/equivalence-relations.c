/* Equivalence Relations 等價關係與分割
 * R[i][j] = 1 表示 (i, j) ∈ R，元素編號 0 ~ n-1。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined equivalence-relations.c
 */
#include <stdio.h>
#include <string.h>

#define N 8

int n;            /* 集合大小 */
int R[N][N];      /* 關係矩陣 */
int cls[N];       /* cls[i] = i 所在等價類的編號 */

/* ---------- 三個性質 ---------- */
int isReflexive(void) {
  for (int i = 0; i < n; i++)
    if (!R[i][i]) return 0;                      /* 少了 (i, i) */
  return 1;
}

int isSymmetric(void) {
  for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
      if (R[i][j] != R[j][i]) return 0;          /* 只有單向 */
  return 1;
}

int isTransitive(void) {
  for (int a = 0; a < n; a++)
    for (int b = 0; b < n; b++)
      if (R[a][b])
        for (int c = 0; c < n; c++)
          if (R[b][c] && !R[a][c]) return 0;     /* a → b → c，卻沒有 a → c */
  return 1;
}

int isEquivalence(void) {
  return isReflexive() && isSymmetric() && isTransitive();
}

/* ---------- 等價關係 → 分割：替每個元素標上等價類編號 ---------- */
int findClasses(void) {
  int k = 0;                                     /* 目前有幾個等價類 */
  for (int i = 0; i < n; i++) cls[i] = -1;
  for (int i = 0; i < n; i++) {
    if (cls[i] != -1) continue;                  /* 已經歸到某一類 */
    for (int j = 0; j < n; j++)
      if (R[i][j]) cls[j] = k;                   /* [i] = { j | i R j } */
    k++;                                         /* i 是新一類的代表 */
  }
  return k;
}

/* ---------- 分割 → 等價關係：同一塊的兩個元素才有關係 ---------- */
int partitionToRelation(void) {
  int pairs = 0;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) {
      R[i][j] = (cls[i] == cls[j]);
      pairs += R[i][j];                          /* 每塊大小 s 貢獻 s² 對 */
    }
  return pairs;
}

/* ---------- 計數：Stirling 第二類數 S(n, k) 與 Bell 數 ---------- */
long long S[N + 1][N + 1], B[N + 1];

void buildStirling(int maxN) {
  memset(S, 0, sizeof S);
  S[0][0] = 1;
  for (int m = 1; m <= maxN; m++)
    for (int k = 1; k <= m; k++)
      S[m][k] = k * S[m - 1][k] + S[m - 1][k - 1];   /* 加入舊的 k 塊之一，或自成一塊 */
  for (int m = 0; m <= maxN; m++) {
    B[m] = 0;
    for (int k = 0; k <= m; k++) B[m] += S[m][k];     /* Bell 數 = 這一列的和 */
  }
}

long long C(int a, int b) {
  long long r = 1;
  for (int i = 1; i <= b; i++) r = r * (a - b + i) / i;
  return r;
}

long long bellByBinomial(int m) {               /* B(m+1) = Σ C(m, k) B(k) */
  long long b[N + 1];
  b[0] = 1;
  for (int t = 0; t < m; t++) {
    b[t + 1] = 0;
    for (int k = 0; k <= t; k++)
      b[t + 1] += C(t, k) * b[k];                /* 和新元素同塊的另外 t − k 個怎麼選 */
  }
  return b[m];
}

/* ---------- 等價閉包：自反 → 對稱 → 遞移（Warshall） ---------- */
void equivalenceClosure(void) {
  for (int i = 0; i < n; i++) R[i][i] = 1;                 /* 自反 */
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (R[i][j]) R[j][i] = 1;                            /* 對稱 */
  for (int k = 0; k < n; k++)
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++)
        if (R[i][k] && R[k][j]) R[i][j] = 1;               /* 遞移 */
}

/* ===================== 以下是測試 ===================== */
static void setPairs(int size, const int (*p)[2], int cnt) {
  n = size;
  memset(R, 0, sizeof R);
  for (int t = 0; t < cnt; t++) R[p[t][0] - 1][p[t][1] - 1] = 1;
}

static void printClasses(int k) {
  for (int c = 0; c < k; c++) {
    printf(" {");
    int first = 1;
    for (int i = 0; i < n; i++)
      if (cls[i] == c) { printf(first ? "%d" : ", %d", i + 1); first = 0; }
    printf("}");
  }
  printf("\n");
}

static void report(const char *name) {
  int r = isReflexive(), s = isSymmetric(), t = isTransitive();
  printf("%-26s 自反 %d 對稱 %d 遞移 %d → %s", name, r, s, t, (r && s && t) ? "等價，分割：" : "不是等價關係\n");
  if (r && s && t) printClasses(findClasses());
}

/* 窮舉 n 元素上的全部 2^(n²) 個關係，數等價關係與各類數 */
static void enumerate(int size) {
  n = size;
  long long total = 0, byK[N + 1] = {0}, onlyRS = 0, onlyRT = 0, onlyST = 0;
  unsigned long long all = 1ULL << (n * n);
  for (unsigned long long m = 0; m < all; m++) {
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) R[i][j] = (int)(m >> (i * n + j) & 1);
    int r = isReflexive(), s = isSymmetric(), t = isTransitive();
    if (r && s && t) { total++; byK[findClasses()]++; }
    onlyRS += r && s && !t;
    onlyRT += r && !s && t;
    onlyST += !r && s && t;
  }
  printf("n = %d：等價關係 %lld 個（Bell %lld）", n, total, B[n]);
  for (int k = 1; k <= n; k++) printf("  S(%d,%d) 列舉 %lld / 公式 %lld", n, k, byK[k], S[n][k]);
  printf("\n        自反對稱不遞移 %lld、自反遞移不對稱 %lld、對稱遞移不自反 %lld\n", onlyRS, onlyRT, onlyST);
}

/* 數 n 元素上 |R| = target 的等價關係：枚舉每個元素的類別編號（限制成 restricted growth string） */
static long long cntPairs[N * N + 1];
static void rgs(int i, int k) {
  if (i == n) { cntPairs[partitionToRelation()]++; return; }
  for (int c = 0; c <= k; c++) { cls[i] = c; rgs(i + 1, c == k ? k + 1 : k); }
}

int main(void) {
  buildStirling(N);
  printf("Bell:");
  for (int m = 0; m <= N; m++) printf(" B%d=%lld", m, B[m]);
  printf("\n二項式遞迴:");
  for (int m = 0; m <= N; m++) printf(" %lld", bellByBinomial(m));
  printf("\n");
  for (int m = 1; m <= 7; m++) {
    printf("S(%d,·):", m);
    for (int k = 1; k <= m; k++) printf(" %lld", S[m][k]);
    printf("\n");
  }

  /* 示範：{1..6} 上 mod 3 同餘 */
  n = 6;
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) R[i][j] = ((i + 1) % 3 == (j + 1) % 3);
  report("mod 3 on {1..6}");

  /* 只差一個性質的反例 */
  const int notRefl[][2] = {{1, 1}, {1, 2}, {2, 1}, {2, 2}};
  setPairs(3, notRefl, 4); report("缺 (3,3)");
  const int notSym[][2] = {{1, 1}, {2, 2}, {3, 3}, {1, 2}};
  setPairs(3, notSym, 4); report("只有 (1,2) 單向");
  const int notTrans[][2] = {{1, 1}, {2, 2}, {3, 3}, {1, 2}, {2, 1}, {2, 3}, {3, 2}};
  setPairs(3, notTrans, 7); report("1~2、2~3 沒有 1~3");

  /* 動畫示範：{1..6} 上的關係 */
  const int demo[][2] = {{1, 1}, {2, 2}, {3, 3}, {4, 4}, {5, 5}, {6, 6}, {1, 4}, {4, 1}, {2, 5}, {5, 2}, {2, 6}, {6, 2}, {5, 6}, {6, 5}};
  setPairs(6, demo, 14); report("動畫示範");

  /* 考古題 nycu-112-math-8-2：分割 {a} {b,c,d} */
  n = 4; cls[0] = 0; cls[1] = cls[2] = cls[3] = 1;
  printf("{a}{b,c,d} 的序對數 = %d\n", partitionToRelation());

  /* 考古題 ncu-112-math-2、4 的矩陣 */
  const int A6[][2] = {{1, 6}, {2, 3}, {2, 4}, {2, 5}, {3, 4}, {3, 5}, {4, 4}, {4, 5}, {6, 6}};
  setPairs(6, A6, 9);
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) if (R[i][j]) R[j][i] = 1;
  report("ncu112 對稱閉包");
  for (int i = 0; i < n; i++) R[i][i] = 1;
  report("ncu112 對稱+自反閉包");

  /* 等價閉包：{1..5} 上 (1,2) (2,3) (4,5) */
  const int gen[][2] = {{1, 2}, {2, 3}, {4, 5}};
  setPairs(5, gen, 3); equivalenceClosure();
  int pc = 0;
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) pc += R[i][j];
  report("等價閉包 (1,2)(2,3)(4,5)");
  printf("  閉包序對數 %d\n", pc);

  /* 先做遞移、再做對稱會出錯：{1,2,3} 上 (1,2),(3,2) */
  const int bad[][2] = {{1, 2}, {3, 2}};
  setPairs(3, bad, 2);
  for (int i = 0; i < n; i++) R[i][i] = 1;
  for (int k = 0; k < n; k++) for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) if (R[i][k] && R[k][j]) R[i][j] = 1;
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) if (R[i][j]) R[j][i] = 1;
  report("先遞移後對稱");

  /* mod 7 ∩ mod 13 = mod 91；mod 7 ∪ mod 13 的遞移反例 */
  int okInter = 1;
  for (int x = 0; x < 300; x++) for (int y = 0; y < 300; y++) {
    int r = (x - y) % 7 == 0, s = (x - y) % 13 == 0;
    if ((r && s) != ((x - y) % 91 == 0)) okInter = 0;
  }
  printf("mod7∩mod13 = mod91（0..299 檢查）: %s\n", okInter ? "OK" : "錯");
  printf("0~7 (mod 7) %d、7~20 (mod 13) %d、0~20 任一 %d\n", 7 % 7 == 0, 13 % 13 == 0, (20 % 7 == 0) || (20 % 13 == 0));

  /* mod 2 ∩ mod 3 = mod 6 on {0..11}：細分 */
  int okRef = 1;
  for (int x = 0; x < 12; x++) for (int y = 0; y < 12; y++)
    if ((((x - y) % 2 == 0) && ((x - y) % 3 == 0)) != ((x - y) % 6 == 0)) okRef = 0;
  printf("mod2∩mod3 = mod6: %s\n", okRef ? "OK" : "錯");

  /* 窮舉驗算 Bell 與 S(n,k) */
  buildStirling(N);
  for (int m = 1; m <= 4; m++) enumerate(m);

  /* |R| 的分布：n = 4、5 */
  for (int m = 4; m <= 5; m++) {
    n = m; memset(cntPairs, 0, sizeof cntPairs); rgs(0, 0);
    printf("n = %d 的 |R| 分布:", m);
    for (int p = 0; p <= m * m; p++) if (cntPairs[p]) printf(" |R|=%d:%lld", p, cntPairs[p]);
    printf("\n");
  }
  return 0;
}
