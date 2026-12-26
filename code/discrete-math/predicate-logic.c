/* Predicates and Quantifiers（述詞與量詞）完整程式
   在有限論域上逐一代值判斷 ∀、∃、∃!、巢狀量詞的真假並找出反例或見證；
   把 ¬ 推進量詞內；暴力檢查量詞的分配律與量詞順序
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined predicate-logic.c */
#include <stdio.h>

/* ---------- 論域與述詞 ---------- */
enum { ALL, SOME };            /* ALL = ∀、SOME = ∃ */

#define MAXD 8
int D[MAXD], n;                /* 論域 D[0..n-1] */

typedef int (*Pred1)(int x);           /* 一個變數的述詞 P(x) */
typedef int (*Pred2)(int x, int y);    /* 兩個變數的述詞 Q(x, y) */

int isEven(int x) { return x % 2 == 0; }
int isPos(int x) { return x > 0; }
int sqEq(int x) { return x * x == x; }               /* x² = x */
int isPrime(int x) {
  if (x < 2) return 0;
  for (int d = 2; d * d <= x; d++)
    if (x % d == 0) return 0;
  return 1;
}
int le(int x, int y) { return x <= y; }
int lt(int x, int y) { return x < y; }
int sumEqDiff(int x, int y) { return x + y == x - y; }   /* x + y = x − y ⇔ y = 0 */
int sumZero(int x, int y) { return x + y == 0; }

/* ---------- 單一量詞：逐一代值 ---------- */
/* 回傳真假；*wit 記下決定結果的那個 x（∀ 的反例或 ∃ 的見證） */
int quant1(int q, Pred1 P, int *wit) {
  for (int i = 0; i < n; i++) {
    int v = P(D[i]);
    if (q == ALL && !v) { *wit = D[i]; return 0; }   /* ∀：一個反例就為假 */
    if (q == SOME && v) { *wit = D[i]; return 1; }   /* ∃：一個見證就為真 */
  }
  return q == ALL;             /* 跑完：∀ 沒有反例為真，∃ 沒有見證為假 */
}

/* ∃!x P(x)：恰好一個 x 使 P(x) 為真 */
int existsUnique(Pred1 P, int *wit) {
  int cnt = 0;
  for (int i = 0; i < n; i++)
    if (P(D[i]) && ++cnt == 1) *wit = D[i];   /* 記下第一個 */
  return cnt == 1;             /* 0 個或 2 個以上都為假 */
}

/* ---------- 巢狀量詞：外層每個值都跑一次內層 ---------- */
/* yFirst = 0：外層是 x、內層是 y；yFirst = 1：外層是 y、內層是 x */
int inner(int q, Pred2 Q, int u, int yFirst, int *wit) {
  for (int j = 0; j < n; j++) {
    int v = yFirst ? Q(D[j], u) : Q(u, D[j]);
    if (q == ALL && !v) { *wit = D[j]; return 0; }
    if (q == SOME && v) { *wit = D[j]; return 1; }
  }
  return q == ALL;
}

int quant2(int qo, int qi, Pred2 Q, int yFirst, int *wo, int *wi) {
  for (int i = 0; i < n; i++) {
    int v = inner(qi, Q, D[i], yFirst, wi);   /* 固定外層變數 = D[i] */
    if (qo == ALL && !v) { *wo = D[i]; return 0; }
    if (qo == SOME && v) { *wo = D[i]; return 1; }
  }
  return qo == ALL;
}

/* ---------- 把 ¬ 推進量詞內 ---------- */
enum { ATOM, NOT, AND, OR, IMP, FORALL, EXISTS };

typedef struct {
  int op;
  char v;                      /* FORALL / EXISTS：量化的變數；ATOM：述詞名稱 */
  int l, r;                    /* 子式在 fm[] 裡的位置 */
} Fm;

#define MAXF 64
Fm fm[MAXF];
int nf;

int mkf(int op, char v, int l, int r) {
  fm[nf] = (Fm){ op, v, l, r };
  return nf++;
}

/* 回傳和 ¬fm[k] 等價、而且 ¬ 只出現在述詞前面的式子 */
int neg(int k) {
  Fm f = fm[k];
  switch (f.op) {
  case FORALL: return mkf(EXISTS, f.v, neg(f.l), -1);   /* ¬∀x φ ≡ ∃x ¬φ */
  case EXISTS: return mkf(FORALL, f.v, neg(f.l), -1);   /* ¬∃x φ ≡ ∀x ¬φ */
  case AND:    return mkf(OR, 0, neg(f.l), neg(f.r));   /* De Morgan */
  case OR:     return mkf(AND, 0, neg(f.l), neg(f.r));  /* De Morgan */
  case IMP:    return mkf(AND, 0, f.l, neg(f.r));       /* ¬(p → q) ≡ p ∧ ¬q */
  case NOT:    return f.l;                              /* ¬¬φ ≡ φ */
  case ATOM:   return mkf(NOT, 0, k, -1);               /* 推到底了 */
  }
  return -1;
}

void show(int k) {
  Fm f = fm[k];
  switch (f.op) {
  case ATOM: printf("%c(x)", f.v); break;
  case NOT: printf("~"); show(f.l); break;
  case FORALL: printf("A%c ", f.v); show(f.l); break;
  case EXISTS: printf("E%c ", f.v); show(f.l); break;
  default:
    printf("(");
    show(f.l);
    printf(f.op == AND ? " & " : f.op == OR ? " | " : " -> ");
    show(f.r);
    printf(")");
  }
}

/* ---------- 暴力檢查分配律：述詞 = 論域的子集合（真值集合） ---------- */
/* 論域 {0, …, m-1}，P、Q 用 bitmask 表示，第 i 位 = 1 代表 P(i) 為真 */
int allOf(unsigned s, int m) { return s == (1u << m) - 1; }   /* ∀x：真值集合 = 整個論域 */
int anyOf(unsigned s) { return s != 0; }                     /* ∃x：真值集合不是空集合 */

void checkLaws(int m) {
  int lr[4] = { 0 }, rl[4] = { 0 };     /* 左推不到右、右推不到左的反例數 */
  for (unsigned P = 0; P < (1u << m); P++)
    for (unsigned Q = 0; Q < (1u << m); Q++) {
      int a[4] = { allOf(P & Q, m), allOf(P | Q, m), anyOf(P & Q), anyOf(P | Q) };
      int b[4] = { allOf(P, m) && allOf(Q, m), allOf(P, m) || allOf(Q, m),
                   anyOf(P) && anyOf(Q), anyOf(P) || anyOf(Q) };
      for (int t = 0; t < 4; t++) {
        if (a[t] && !b[t]) lr[t]++;
        if (b[t] && !a[t]) rl[t]++;
      }
    }
  const char *name[4] = { "Ax(P&Q) vs AxP & AxQ", "Ax(P|Q) vs AxP | AxQ",
                          "Ex(P&Q) vs ExP & ExQ", "Ex(P|Q) vs ExP | ExQ" };
  for (int t = 0; t < 4; t++)
    printf("  %s: 左真右假 %d 組, 右真左假 %d 組\n", name[t], lr[t], rl[t]);
}

/* 論域 {0,…,m-1} 上的所有二元述詞（m*m 位元），數 ∀x∃y 與 ∃y∀x 各有幾個為真 */
void countOrder(int m) {
  int ae = 0, ea = 0, bad = 0;
  for (unsigned R = 0; R < (1u << (m * m)); R++) {
    int a = 1, e = 0;
    for (int x = 0; x < m; x++) {           /* ∀x∃y R(x,y) */
      int ok = 0;
      for (int y = 0; y < m; y++) ok |= (R >> (x * m + y)) & 1;
      a &= ok;
    }
    for (int y = 0; y < m; y++) {           /* ∃y∀x R(x,y) */
      int ok = 1;
      for (int x = 0; x < m; x++) ok &= (R >> (x * m + y)) & 1;
      e |= ok;
    }
    ae += a; ea += e;
    if (e && !a) bad++;                     /* ∃y∀x 真但 ∀x∃y 假：應該是 0 */
  }
  printf("  m=%d: 共 %u 個述詞, AxEy 真 %d 個, EyAx 真 %d 個, 只有 AxEy 真 %d 個, 反方向反例 %d 個\n",
         m, 1u << (m * m), ae, ea, ae - ea, bad);
}

/* ---------- 測試 ---------- */
void setDomain(const int *a, int k) {
  n = k;
  for (int i = 0; i < k; i++) D[i] = a[i];
}

int main(void) {
  int w = 0, w2 = 0;
  const int d1[] = { 1, 2, 3, 4 };
  setDomain(d1, 4);
  printf("論域 {1,2,3,4}\n");
  printf("  Ax even(x) = %d", quant1(ALL, isEven, &w)); printf("（反例 %d）\n", w);
  printf("  Ex even(x) = %d", quant1(SOME, isEven, &w)); printf("（見證 %d）\n", w);
  printf("  Ax x>0 = %d\n", quant1(ALL, isPos, &w));
  printf("  E!x x*x=x = %d", existsUnique(sqEq, &w)); printf("（%d）\n", w);
  printf("  E!x prime(x) = %d\n", existsUnique(isPrime, &w));
  printf("  AxEy x<=y = %d\n", quant2(ALL, SOME, le, 0, &w, &w2));
  printf("  EyAx x<=y = %d", quant2(SOME, ALL, le, 1, &w, &w2)); printf("（y = %d）\n", w);
  printf("  AxEy x<y = %d", quant2(ALL, SOME, lt, 0, &w, &w2)); printf("（反例 x = %d）\n", w);
  printf("  ExAy x<=y = %d", quant2(SOME, ALL, le, 0, &w, &w2)); printf("（x = %d）\n", w);

  const int d2[] = { -2, -1, 0, 1, 2 };
  setDomain(d2, 5);
  printf("論域 {-2,...,2}，Q(x,y): x+y = x-y\n");
  printf("  ExEy=%d AxEy=%d EyAx=%d AyEx=%d AxAy=%d\n",
         quant2(SOME, SOME, sumEqDiff, 0, &w, &w2), quant2(ALL, SOME, sumEqDiff, 0, &w, &w2),
         quant2(SOME, ALL, sumEqDiff, 1, &w, &w2), quant2(ALL, SOME, sumEqDiff, 1, &w, &w2),
         quant2(ALL, ALL, sumEqDiff, 0, &w, &w2));
  printf("  AxEy x+y=0 = %d, EyAx x+y=0 = %d\n",
         quant2(ALL, SOME, sumZero, 0, &w, &w2), quant2(SOME, ALL, sumZero, 1, &w, &w2));

  /* ¬ Ax Ey (P(x) -> Q(x)) */
  nf = 0;
  int p = mkf(ATOM, 'P', -1, -1), q = mkf(ATOM, 'Q', -1, -1);
  int f = mkf(FORALL, 'x', mkf(EXISTS, 'y', mkf(IMP, 0, p, q), -1), -1);
  printf("~("); show(f); printf(") => "); show(neg(f)); printf("\n");
  int g = mkf(EXISTS, 'x', mkf(AND, 0, p, mkf(NOT, 0, q, -1)), -1);
  printf("~("); show(g); printf(") => "); show(neg(g)); printf("\n");

  printf("分配律（論域大小 3）\n");
  checkLaws(3);
  printf("量詞順序\n");
  countOrder(2);
  countOrder(3);
  return 0;
}
