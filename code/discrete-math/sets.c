/* Sets and Set Operations 集合與集合運算
 * 用位元字串表示有限全集的子集：第 i 個位元 = 1 ⇔ 全集的第 i 個元素在集合裡。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined sets.c -o sets
 */
#include <stdio.h>
#include <string.h>

typedef unsigned int Set;               /* 全集最多 31 個元素（n < 32） */

int contains(Set a, int i) {
  return (a >> i) & 1;                  /* 看第 i 個位元 */
}

Set setUnion(Set a, Set b) {
  return a | b;                         /* 聯集：有一個是 1 就是 1（OR） */
}

Set setInter(Set a, Set b) {
  return a & b;                         /* 交集：兩個都是 1 才是 1（AND） */
}

Set setDiff(Set a, Set b) {
  return a & ~b;                        /* 差集：在 A 而且不在 B */
}

Set setXor(Set a, Set b) {
  return a ^ b;                         /* 對稱差：剛好一個是 1（XOR） */
}

Set setComp(Set a, int n) {
  Set all = (1u << n) - 1;              /* 全集 U：低 n 個位元都是 1 */
  return ~a & all;                      /* 補集：翻轉後只留 U 範圍內的位元 */
}

int isSubset(Set a, Set b) {
  return (a & ~b) == 0;                 /* A ⊆ B ⇔ A − B = ∅ */
}

int cardinality(Set a) {
  int c = 0;
  for (; a; a &= a - 1) c++;            /* 每次消掉最低位的 1 */
  return c;
}

/* ---------- 冪集合：列出 A 的所有子集 ---------- */
int powerSet(Set a, Set out[]) {
  int cnt = 0;
  Set s = a;
  while (1) {
    out[cnt++] = s;                     /* s 只用到 a 有的位元，一定是 a 的子集 */
    if (s == 0) break;                  /* ∅ 也是子集，放完就結束 */
    s = (s - 1) & a;                    /* 下一個比較小的子集 */
  }
  return cnt;                           /* 一定等於 2^|a| */
}

/* ---------- 笛卡兒積：所有 (a, b) 序對 ---------- */
int product(const int a[], int na, const int b[], int nb, int out[][2]) {
  int cnt = 0;
  for (int i = 0; i < na; i++)          /* 第一個分量從 A 選 */
    for (int j = 0; j < nb; j++) {      /* 第二個分量從 B 選 */
      out[cnt][0] = a[i];
      out[cnt][1] = b[j];
      cnt++;
    }
  return cnt;                           /* |A × B| = |A| · |B| */
}

/* ---------- Membership table：逐列比較兩個運算式 ---------- */
/* f、g 讀入 in[i]（第 i 個集合「在 = 1／不在 = 0」），回傳元素在不在運算結果裡 */
int sameByTable(int k, int (*f)(const int in[]), int (*g)(const int in[]), int *badRow) {
  int in[8];
  for (int row = (1 << k) - 1; row >= 0; row--) {   /* 由全 1 到全 0，共 2^k 列 */
    for (int i = 0; i < k; i++)
      in[i] = (row >> (k - 1 - i)) & 1;             /* 這一列第 i 個集合是 1 還是 0 */
    if (f(in) != g(in)) {                           /* 有一列不同 → 兩式不相等 */
      *badRow = row;                                /* 這一列就是反例所在的區域 */
      return 0;
    }
  }
  return 1;                                         /* 每一列都相同 → 兩式相等 */
}

/* ---------- 輸出 ---------- */
void printSet(Set a, const char *name[], int n) {
  int first = 1;
  printf("{");
  for (int i = 0; i < n; i++)
    if (contains(a, i)) {
      printf(first ? "%s" : ", %s", name[i]);
      first = 0;
    }
  printf("}");
}

void printBits(Set a, int n) {
  for (int i = 0; i < n; i++) putchar(contains(a, i) ? '1' : '0');  /* 第 1 個元素寫在最左邊 */
}

/* ===================== 測試 ===================== */
static int fails = 0;
static void expect(int cond, const char *msg) {
  if (!cond) { printf("FAIL: %s\n", msg); fails++; }
}

/* membership table 用的運算式：in[0] = A, in[1] = B, in[2] = C */
static int deMorganL(const int x[]) { return !(x[0] || x[1]); }          /* (A ∪ B)ᶜ */
static int deMorganR(const int x[]) { return !x[0] && !x[1]; }           /* Aᶜ ∩ Bᶜ */
static int distL(const int x[]) { return x[0] || (x[1] && x[2]); }       /* A ∪ (B ∩ C) */
static int distR(const int x[]) { return (x[0] || x[1]) && (x[0] || x[2]); }
static int diffL(const int x[]) { return (x[0] && !x[1]) && !x[2]; }     /* (A − B) − C */
static int diffR(const int x[]) { return x[0] && !(x[1] && !x[2]); }     /* A − (B − C) */

/* 把 0..7 的位元字串轉成集合 */
static Set S(const char *bits) {
  Set s = 0;
  for (int i = 0; bits[i]; i++) if (bits[i] == '1') s |= 1u << i;
  return s;
}

/* Ackermann 編碼：遺傳有限集合 ↔ 非負整數，集合 x 的第 i 個位元 = 1 ⇔ 編碼 i 的集合 ∈ x */
static unsigned long long hfPower(unsigned long long a) {   /* P(a)：a 的每個子集（submask）都是一個元素 */
  unsigned long long r = 0, s = a;
  while (1) { r |= 1ull << s; if (s == 0) break; s = (s - 1) & a; }
  return r;
}

int main(void) {
  const char *U8[] = {"1", "2", "3", "4", "5", "6", "7", "8", "9", "10"};
  int n = 8;

  /* 例子：U = {1..8}，A = {1,2,3,4}，B = {3,4,5,6}，C = {2,4,6,8}（原創題 02） */
  Set A = S("11110000"), B = S("00111100"), C = S("01010101");
  printf("A ∪ B = "); printSet(setUnion(A, B), U8, n); printf("\n");
  printf("A ∩ B = "); printSet(setInter(A, B), U8, n); printf("\n");
  printf("A − B = "); printSet(setDiff(A, B), U8, n); printf("\n");
  printf("A ⊕ B = "); printSet(setXor(A, B), U8, n); printf("\n");
  printf("Aᶜ    = "); printSet(setComp(A, n), U8, n); printf("\n");
  printf("(A ∪ B) − C = "); printSet(setDiff(setUnion(A, B), C), U8, n); printf("\n");
  expect(setUnion(A, B) == S("11111100"), "A ∪ B");
  expect(setInter(A, B) == S("00110000"), "A ∩ B");
  expect(setDiff(A, B) == S("11000000") && setDiff(B, A) == S("00001100"), "A − B, B − A");
  expect(setXor(A, B) == S("11001100"), "A ⊕ B");
  expect(setComp(A, n) == S("00001111"), "Aᶜ");
  expect(setDiff(setUnion(A, B), C) == S("10101000"), "(A ∪ B) − C = {1,3,5}");
  expect(isSubset(setInter(A, B), A) && !isSubset(A, B), "isSubset");

  /* 原創題 04：U = {1..10}，A = 奇數，B = {x ≤ 5} */
  {
    Set a = S("1010101010"), b = S("1111100000");
    printf("Q04: A∪B="); printBits(setUnion(a, b), 10);
    printf(" A∩B="); printBits(setInter(a, b), 10);
    printf(" A⊕B="); printBits(setXor(a, b), 10);
    printf(" Aᶜ="); printBits(setComp(a, 10), 10);
    printf(" B−A="); printBits(setDiff(b, a), 10); printf("\n");
    expect(setUnion(a, b) == S("1111101010") && setInter(a, b) == S("1010100000"), "Q04 ∪ ∩");
    expect(setXor(a, b) == S("0101001010") && setComp(a, 10) == S("0101010101"), "Q04 ⊕ ᶜ");
    expect(setDiff(b, a) == S("0101000000"), "Q04 B − A");
  }

  /* 冪集合與笛卡兒積 */
  {
    Set out[1 << 8];
    int c = powerSet(S("1101"), out);
    printf("P({1,2,4}) 有 %d 個子集：", c);
    for (int i = 0; i < c; i++) { printSet(out[i], U8, 4); printf(i + 1 < c ? " " : "\n"); }
    expect(c == 8, "|P(A)| = 2^3");
    expect(powerSet(0, out) == 1 && out[0] == 0, "P(∅) = {∅}");
    for (Set s = 0; s < 64; s++) expect(powerSet(s, out) == (1 << cardinality(s)), "|P(A)| = 2^|A|");
    int a[] = {1, 2, 3}, b[] = {10, 20}, pr[6][2];
    expect(product(a, 3, b, 2, pr) == 6 && pr[1][0] == 1 && pr[1][1] == 20, "|A × B| = 6");
    expect(product(a, 3, b, 0, pr) == 0, "A × ∅ = ∅");
    /* 成大 111：a = |P(A)| = 16，b = |A × B| = 8，c = |P(∅)| = 1 → 2^c + b + a = 26 */
    int pa = powerSet(S("1111"), out), pb = product(a, 2, b, 2, pr) * 2, pc = powerSet(0, out);
    printf("成大 111：2^%d + %d + %d = %d\n", pc, pb, pa, (1 << pc) + pb + pa);
    expect((1 << pc) + pb + pa == 26, "ncku-111-3");
  }

  /* 集合恆等式：在 3 個元素的全集上暴力檢查所有 (A, B, C)，共 8^3 = 512 組 */
  {
    int m = 3, ok = 1;
    Set u = setComp(0, m);
    for (Set x = 0; x <= u; x++)
      for (Set y = 0; y <= u; y++)
        for (Set z = 0; z <= u; z++) {
          ok &= setComp(setUnion(x, y), m) == setInter(setComp(x, m), setComp(y, m));   /* De Morgan */
          ok &= setComp(setInter(x, y), m) == setUnion(setComp(x, m), setComp(y, m));
          ok &= setUnion(x, setInter(y, z)) == setInter(setUnion(x, y), setUnion(x, z)); /* 分配律 */
          ok &= setInter(x, setUnion(y, z)) == setUnion(setInter(x, y), setInter(x, z));
          ok &= setUnion(x, setInter(x, y)) == x && setInter(x, setUnion(x, y)) == x;    /* 吸收律 */
          ok &= setDiff(x, y) == setInter(x, setComp(y, m));                             /* 差集改寫 */
          ok &= setXor(x, y) == setUnion(setDiff(x, y), setDiff(y, x));                  /* 對稱差 */
          ok &= setXor(x, y) == setDiff(setUnion(x, y), setInter(x, y));
          ok &= setXor(setXor(x, y), z) == setXor(x, setXor(y, z));                      /* ⊕ 結合律 */
          ok &= setDiff(x, setUnion(y, z)) == setInter(setDiff(x, y), setDiff(x, z));    /* 原創題 05 */
          ok &= setUnion(setUnion(setInter(x, y), setDiff(x, y)), setDiff(y, x)) == setUnion(x, y); /* 07 */
          ok &= isSubset(setDiff(setDiff(x, y), z), setDiff(x, setDiff(y, z)));          /* 06：左 ⊆ 右 */
          ok &= (isSubset(x, y) == (setInter(x, y) == x)) && (isSubset(x, y) == (setUnion(x, y) == y));
          if (setXor(x, y) == setXor(x, z)) ok &= (y == z);                              /* 原創題 12 */
          if (setUnion(x, y) == setUnion(x, z) && setInter(x, y) == setInter(x, z)) ok &= (y == z); /* 14(b) */
          if (setDiff(x, y) == setDiff(y, x)) ok &= (x == y);                            /* 11(D) */
        }
    expect(ok, "set identities");
    /* 06 的反例：A = C = {1}、B = ∅ */
    expect(setDiff(setDiff(1, 0), 1) == 0 && setDiff(1, setDiff(0, 1)) == 1, "Q06 counterexample");
    /* 14(a) 的反例：A = {1}、B = {1}、C = ∅ */
    expect(setUnion(1, 1) == setUnion(1, 0) && 1 != 0, "Q14(a) counterexample");
  }

  /* membership table */
  {
    int bad = -1;
    expect(sameByTable(2, deMorganL, deMorganR, &bad), "De Morgan table");
    expect(sameByTable(3, distL, distR, &bad), "distributive table");
    expect(!sameByTable(3, diffL, diffR, &bad) && bad == 7, "(A−B)−C vs A−(B−C): 第一個不同的列是 A=B=C=1");
    printf("(A − B) − C 與 A − (B − C) 在 A=%d B=%d C=%d 這一列不同\n", (bad >> 2) & 1, (bad >> 1) & 1, bad & 1);
  }

  /* 原創題 10：U = {1..5} 的子集有序對 (A, B) */
  {
    int sub = 0, disj = 0, cover = 0, meet = 0, m = 5;
    Set u = setComp(0, m);
    for (Set x = 0; x <= u; x++)
      for (Set y = 0; y <= u; y++) {
        sub += isSubset(x, y);
        disj += setInter(x, y) == 0;
        cover += setUnion(x, y) == u;
        meet += setInter(x, y) != 0;
      }
    printf("Q10: A⊆B %d, A∩B=∅ %d, A∪B=U %d, A∩B≠∅ %d\n", sub, disj, cover, meet);
    expect(sub == 243 && disj == 243 && cover == 243 && meet == 781, "Q10");
  }

  /* 原創題 11：P(A ∩ B) = P(A) ∩ P(B) 恆成立；P(A ∪ B) = P(A) ∪ P(B) 不一定 */
  {
    int m = 3, interOk = 1, unionFail = 0;
    Set u = setComp(0, m);
    for (Set x = 0; x <= u; x++)
      for (Set y = 0; y <= u; y++)
        for (Set s = 0; s <= u; s++) {          /* s ∈ P(X) ⇔ s ⊆ X */
          interOk &= isSubset(s, setInter(x, y)) == (isSubset(s, x) && isSubset(s, y));
          if (isSubset(s, setUnion(x, y)) != (isSubset(s, x) || isSubset(s, y))) unionFail = 1;
        }
    expect(interOk && unionFail, "Q11 (A)(B)");
    /* (F) (A − B) ∪ B = A 不一定：A = ∅、B = {1} 時等於 {1} */
    expect(setUnion(setDiff(0, 1), 1) == 1, "Q11 (F) counterexample");
    /* (E) A × B = B × A 但 A ≠ B：A = ∅、B = {1}，兩邊都是 ∅ */
    int e[1] = {0}, one[1] = {1}, pr[1][2];
    expect(product(e, 0, one, 1, pr) == 0 && product(one, 1, e, 0, pr) == 0, "Q11 (E) counterexample");
    /* 原創題 09：|A × B| = 6，|P(A × B)| = 2^6 = 64 */
    Set out[64];
    expect(powerSet(setComp(0, 6), out) == 64, "Q09 |P(A × B)| = 64");
  }

  /* 原創題 13 與成大 114：用 Ackermann 編碼驗算巢狀集合 */
  {
    unsigned long long E = 0, oneE = 1ull << E;                /* ∅ = 0，{∅} = 1 */
    unsigned long long A13 = (1ull << E) | (1ull << oneE);      /* A = {∅, {∅}} = 3 */
    unsigned long long PA = hfPower(A13);                       /* {∅, {∅}, {{∅}}, {∅, {∅}}} = 15 */
    printf("Q13: A = %llu, P(A) = %llu, A ∩ P(A) = %llu, A − P(A) = %llu\n", A13, PA, A13 & PA, A13 & ~PA);
    expect(PA == 15 && (A13 & PA) == A13 && (A13 & ~PA) == 0, "Q13");
    expect(((PA >> oneE) & 1) && ((PA >> (1ull << oneE)) & 1), "Q13: {∅} ∈ P(A)、{{∅}} ∈ P(A)");
    expect(hfPower(0) == 1 && hfPower(hfPower(0)) == 3 && hfPower(3) == 15, "P(∅), P(P(∅)), P(P(P(∅)))");
    int c = 0;
    for (unsigned long long t = hfPower(hfPower(hfPower(0))); t; t &= t - 1) c++;
    expect(c == 4, "Q03 |P(P(P(∅)))| = 4");
    /* 成大 114：S = {1, 2, 3, 4, 5, {6, 7}} 有 6 個元素 → |P(S)| = 64 */
    Set out[64];
    expect(powerSet(S("111111"), out) == 64, "ncku-114-3");
  }

  printf(fails ? "%d test(s) failed\n" : "all tests passed\n", fails);
  return fails != 0;
}
