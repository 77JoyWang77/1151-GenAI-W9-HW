/* Rules of Inference and Proof Methods（推論規則與證明方法）完整程式
   (1) 用真值表檢查論證是否有效，無效時找出反例列
   (2) 檢查推論鏈的每一步是否符合某條推論規則
   (3) 把前提與「結論的否定」化成 CNF，用 resolution 反駁法自動推出空子句
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined proof-methods.c */
#include <stdio.h>
#include <string.h>

/* ---------- 語法樹 ---------- */
enum { VAR, NOT, AND, OR, IMP, IFF };
enum { MP, MT, HS, DS, ADD, SIMP, CONJ, RES };   /* 八條推論規則 */

typedef struct {
  int op;          /* VAR、NOT、AND …… */
  int var;         /* VAR：0..3 代表 p q r s */
  int l, r;        /* 左右子樹在 node[] 裡的位置（NOT 只用 l） */
} Node;

#define MAXN 512
Node node[MAXN];
int nn;                        /* 已經用掉幾個節點 */
int pos[4], nvar;              /* pos[字母] = 它是真值表的第幾個變數；nvar = 變數個數 */

const char *src;               /* 正在剖析的字串 */
int at;                        /* 目前讀到第幾個字元 */
const char *err;               /* 錯誤訊息；NULL 表示沒有錯 */

/* ---------- 剖析器：優先順序（高 → 低）~  &  |  ->  <->；-> 從右結合 ---------- */
void skip(void) { while (src[at] == ' ') at++; }

int eat(const char *tok) {     /* 下一個符號是 tok 就吃掉它，回傳 1 */
  skip();
  int n = strlen(tok);
  if (strncmp(src + at, tok, n) == 0) { at += n; return 1; }
  return 0;
}

int fail(const char *msg) { if (!err) err = msg; return -1; }

int mk(int op, int var, int l, int r) {
  if (nn >= MAXN) return fail("公式太長");
  node[nn] = (Node){ op, var, l, r };
  return nn++;
}

int parseIff(void);

int parseAtom(void) {
  skip();
  char c = src[at];
  if (c >= 'p' && c <= 's') { at++; return mk(VAR, c - 'p', -1, -1); }
  if (c == '(') {
    at++;
    int k = parseIff();
    if (k < 0) return -1;
    if (!eat(")")) return fail("少了右括號 )");
    return k;
  }
  return fail("這裡需要變數 p q r s 或左括號");
}

int parseNot(void) {
  if (eat("~")) { int k = parseNot(); return k < 0 ? -1 : mk(NOT, 0, k, -1); }
  return parseAtom();
}

int parseAnd(void) {
  int k = parseNot();
  while (k >= 0 && eat("&")) { int r = parseNot(); k = r < 0 ? -1 : mk(AND, 0, k, r); }
  return k;
}

int parseOr(void) {
  int k = parseAnd();
  while (k >= 0 && eat("|")) { int r = parseAnd(); k = r < 0 ? -1 : mk(OR, 0, k, r); }
  return k;
}

int parseImp(void) {           /* p -> q -> r 讀成 p -> (q -> r) */
  int k = parseOr();
  if (k >= 0 && eat("->")) { int r = parseImp(); k = r < 0 ? -1 : mk(IMP, 0, k, r); }
  return k;
}

int parseIff(void) {
  int k = parseImp();
  while (k >= 0 && eat("<->")) { int r = parseImp(); k = r < 0 ? -1 : mk(IFF, 0, k, r); }
  return k;
}

int parse(const char *s) {     /* 回傳語法樹的根；失敗回傳 -1 */
  src = s; at = 0; err = NULL;
  int k = parseIff();
  skip();
  if (k >= 0 && src[at] != '\0') return fail("多出了符號");
  return k;
}

/* 記下出現過的變數，決定真值表的欄位順序（p q r s） */
void collect(int k, int used[]) {
  if (k < 0) return;
  if (node[k].op == VAR) used[node[k].var] = 1;
  collect(node[k].l, used);
  collect(node[k].r, used);
}

void setVars(int used[]) {
  nvar = 0;
  for (int v = 0; v < 4; v++) pos[v] = used[v] ? nvar++ : -1;
}

/* ---------- (1) 真值表檢查有效性 ---------- */
int eval(int k, int row) {
  Node *t = &node[k];
  switch (t->op) {
  case VAR: return (row >> (nvar - 1 - pos[t->var])) & 1;
  case NOT: return !eval(t->l, row);
  case AND: return eval(t->l, row) && eval(t->r, row);
  case OR:  return eval(t->l, row) || eval(t->r, row);
  case IMP: return !eval(t->l, row) || eval(t->r, row);
  case IFF: return eval(t->l, row) == eval(t->r, row);
  }
  return 0;
}

int valid(const int prem[], int k, int concl) {   /* 回傳反例那一列；-1 表示有效 */
  for (int row = (1 << nvar) - 1; row >= 0; row--) {   /* 第一列全 T */
    int all = 1;
    for (int i = 0; i < k && all; i++)
      all = eval(prem[i], row);                   /* 有一個前提為 F，這列不用看 */
    if (all && !eval(concl, row)) return row;     /* 前提全真、結論卻假：反例 */
  }
  return -1;                                      /* 找不到反例：論證有效 */
}

/* ---------- (2) 檢查一步推論符合哪條規則 ---------- */
int same(int a, int b) {       /* 兩棵語法樹完全相同 */
  if (a < 0 || b < 0) return a == b;
  Node *x = &node[a], *y = &node[b];
  if (x->op != y->op) return 0;
  if (x->op == VAR) return x->var == y->var;
  return same(x->l, y->l) && same(x->r, y->r);
}

int isNot(int a, int b) { return node[a].op == NOT && same(node[a].l, b); }   /* a 就是 ¬b */

int follows(int rule, int a, int b, int c) {    /* 由第 a、b 行能否推出 c */
  Node *A = &node[a], *B = &node[b < 0 ? a : b], *C = &node[c];
  switch (rule) {
  case MP:   /* p → q, p ⊢ q */
    return A->op == IMP && same(A->l, b) && same(A->r, c);
  case MT:   /* p → q, ¬q ⊢ ¬p */
    return A->op == IMP && isNot(b, A->r) && isNot(c, A->l);
  case HS:   /* p → q, q → r ⊢ p → r */
    return A->op == IMP && B->op == IMP && C->op == IMP
        && same(A->r, B->l) && same(C->l, A->l) && same(C->r, B->r);
  case DS:   /* p ∨ q, ¬p ⊢ q */
    return A->op == OR && ((isNot(b, A->l) && same(c, A->r)) || (isNot(b, A->r) && same(c, A->l)));
  case ADD:  /* p ⊢ p ∨ q */
    return C->op == OR && (same(C->l, a) || same(C->r, a));
  case SIMP: /* p ∧ q ⊢ p */
    return A->op == AND && (same(A->l, c) || same(A->r, c));
  case CONJ: /* p, q ⊢ p ∧ q */
    return C->op == AND && same(C->l, a) && same(C->r, b);
  case RES:  /* p ∨ q, ¬p ∨ r ⊢ q ∨ r */
    return A->op == OR && B->op == OR && C->op == OR
        && isNot(B->l, A->l) && same(C->l, A->r) && same(C->r, B->r);
  }
  return 0;
}

/* ---------- (3) CNF 與 resolution ---------- */
/* 子句 = 一串文字的 ∨；用兩個位元遮罩表示：P 的第 v 位 = 有正文字，N 的第 v 位 = 有 ¬ */
typedef struct { unsigned char P, N; int from1, from2; } Clause;
#define MAXC 64
typedef struct { Clause c[MAXC]; int k; } Set;

void add(Set *s, Clause x) {   /* 加入子句：丟掉恆真子句（同時有 v 和 ¬v）與重複 */
  if (x.P & x.N) return;
  for (int i = 0; i < s->k; i++) if (s->c[i].P == x.P && s->c[i].N == x.N) return;
  if (s->k < MAXC) s->c[s->k++] = x;
}

Set join(Set a, Set b) {       /* a ∧ b：子句集合直接合併 */
  for (int i = 0; i < b.k; i++) add(&a, b.c[i]);
  return a;
}

Set cross(Set a, Set b) {      /* a ∨ b：分配律，每對子句合成一個 */
  Set s = { .k = 0 };
  for (int i = 0; i < a.k; i++)
    for (int j = 0; j < b.k; j++)
      add(&s, (Clause){ a.c[i].P | b.c[j].P, a.c[i].N | b.c[j].N, -1, -1 });
  return s;
}

Set cnf(int k, int sign) {     /* sign = 1：k 本身的 CNF；sign = 0：¬k 的 CNF */
  Node *t = &node[k];
  Set s = { .k = 0 };
  switch (t->op) {
  case VAR:
    add(&s, (Clause){ sign ? 1 << t->var : 0, sign ? 0 : 1 << t->var, -1, -1 });
    return s;
  case NOT: return cnf(t->l, !sign);                        /* 否定往內推 */
  case AND: return sign ? join(cnf(t->l, 1), cnf(t->r, 1))  /* ¬(a ∧ b) ≡ ¬a ∨ ¬b */
                        : cross(cnf(t->l, 0), cnf(t->r, 0));
  case OR:  return sign ? cross(cnf(t->l, 1), cnf(t->r, 1)) /* ¬(a ∨ b) ≡ ¬a ∧ ¬b */
                        : join(cnf(t->l, 0), cnf(t->r, 0));
  case IMP: return sign ? cross(cnf(t->l, 0), cnf(t->r, 1)) /* a → b ≡ ¬a ∨ b */
                        : join(cnf(t->l, 1), cnf(t->r, 0));
  case IFF: return sign ? join(cross(cnf(t->l, 0), cnf(t->r, 1)), cross(cnf(t->r, 0), cnf(t->l, 1)))
                        : cross(join(cnf(t->l, 1), cnf(t->r, 0)), join(cnf(t->l, 0), cnf(t->r, 1)));
  }
  return s;
}

#define MAXL 128
Clause cl[MAXL];               /* 所有子句：先放前提與 ¬結論的 CNF，再放推出來的 */
int ncl;

int seen(Clause x) {
  for (int i = 0; i < ncl; i++) if (cl[i].P == x.P && cl[i].N == x.N) return 1;
  return 0;
}

int resolution(void) {         /* 回傳空子句的位置；-1 表示推不出矛盾 */
  for (int j = 1; j < ncl; j++)                    /* 每個子句和它前面的逐一配對 */
    for (int i = 0; i < j; i++) {
      unsigned char comp = (cl[i].P & cl[j].N) | (cl[i].N & cl[j].P);   /* 互補的變數 */
      if (comp == 0 || (comp & (comp - 1))) continue;  /* 沒有互補，或不只一對：跳過 */
      Clause r = { (cl[i].P | cl[j].P) & ~comp, (cl[i].N | cl[j].N) & ~comp, i, j };
      if (seen(r)) continue;                       /* 已經推過了 */
      if (ncl >= MAXL) return -1;
      cl[ncl++] = r;
      if (r.P == 0 && r.N == 0) return ncl - 1;    /* 空子句 □：前提 ∧ ¬結論 矛盾 */
    }
  return -1;                                       /* 所有配對都試完：沒有矛盾 */
}

/* ---------- 輸出與測試 ---------- */
void show(Clause x, char *out) {
  out[0] = '\0';
  for (int v = 0; v < 4; v++) {
    if (!((x.P | x.N) >> v & 1)) continue;
    if (out[0]) strcat(out, " | ");
    if (x.N >> v & 1) strcat(out, "~");
    char s[2] = { (char)('p' + v), '\0' };
    strcat(out, s);
  }
  if (!out[0]) strcpy(out, "[]");
}

void printLine(int i) {
  char buf[64];
  show(cl[i], buf);
  if (cl[i].from1 < 0) printf("  %2d. %-16s 輸入\n", i + 1, buf);
  else printf("  %2d. %-16s 由 %d、%d\n", i + 1, buf, cl[i].from1 + 1, cl[i].from2 + 1);
}

typedef struct { const char *prem[4]; int k; const char *concl; } Arg;

int check(Arg a) {             /* 真值表 + resolution，兩種方法的結論要一致 */
  int p[4], used[4] = { 0 }, c;
  nn = 0;
  for (int i = 0; i < a.k; i++) { p[i] = parse(a.prem[i]); if (p[i] < 0) return -2; collect(p[i], used); }
  c = parse(a.concl);
  if (c < 0) return -2;
  collect(c, used);
  setVars(used);
  int row = valid(p, a.k, c);
  ncl = 0;
  Set s = { .k = 0 };
  for (int i = 0; i < a.k; i++) s = join(s, cnf(p[i], 1));   /* 每個前提的 CNF */
  s = join(s, cnf(c, 0));                                    /* 再加上 ¬結論 */
  for (int i = 0; i < s.k; i++) if (!seen(s.c[i])) cl[ncl++] = s.c[i];
  int e = resolution();
  printf("前提");
  for (int i = 0; i < a.k; i++) printf(" [%s]", a.prem[i]);
  printf(" 結論 [%s]：真值表%s", a.concl, row < 0 ? "有效" : "無效");
  if (row >= 0) {
    printf("（反例");
    for (int v = 0; v < 4; v++) if (pos[v] >= 0) printf(" %c=%c", 'p' + v, (row >> (nvar - 1 - pos[v])) & 1 ? 'T' : 'F');
    printf("）");
  }
  printf("，resolution %s（%d 個子句）\n", e >= 0 ? "推出空子句" : "沒有矛盾", ncl);
  if ((row < 0) != (e >= 0)) { printf("  兩種方法不一致！\n"); return -3; }
  return row < 0;
}

int main(void) {
  Arg A[] = {
    { { "p -> q", "p" }, 2, "q" },
    { { "p -> q", "q -> r", "~r" }, 3, "~p" },
    { { "~p & q", "r -> p", "~r -> s" }, 3, "s" },
    { { "p | q", "~p" }, 2, "q | r" },
    { { "p | q", "~p | r" }, 2, "q | r" },
    { { "p -> q", "q" }, 2, "p" },                  /* 肯定後件：無效 */
    { { "p -> q", "~p" }, 2, "~q" },                /* 否定前件：無效 */
    { { "p & ~p" }, 1, "q" },                       /* 前提矛盾：空虛地有效 */
    { { "p -> q", "~p -> q" }, 2, "q" },            /* 分情況證明 */
    { { "p <-> q", "q | r", "~r" }, 3, "p" },
  };
  int n = sizeof A / sizeof A[0], bad = 0;
  for (int i = 0; i < n; i++) if (check(A[i]) == -3) bad++;

  /* 印出一個 resolution 推導 */
  printf("\n例：p -> q, q -> r, ~r 推出 ~p 的子句：\n");
  check(A[1]);
  for (int i = 0; i < ncl; i++) printLine(i);

  /* 檢查推論鏈：每一行 = 公式、規則、引用的行（從 1 開始；-1 表示前提） */
  struct { const char *f; int rule, a, b; } chain[] = {
    { "~p & q", -1, 0, 0 }, { "~p", SIMP, 1, 0 }, { "r -> p", -1, 0, 0 },
    { "~r", MT, 3, 2 }, { "~r -> s", -1, 0, 0 }, { "s", MP, 5, 4 },
  };
  int line[8];
  const char *name[] = { "MP", "MT", "HS", "DS", "ADD", "SIMP", "CONJ", "RES" };
  nn = 0;
  printf("\n推論鏈檢查：\n");
  for (int i = 0; i < 6; i++) {
    line[i] = parse(chain[i].f);
    if (chain[i].rule < 0) { printf("  %d. %-10s 前提\n", i + 1, chain[i].f); continue; }
    int a = line[chain[i].a - 1], b = chain[i].b ? line[chain[i].b - 1] : -1;
    int ok = follows(chain[i].rule, a, b, line[i]);
    printf("  %d. %-10s %s（%d%s%.0d） %s\n", i + 1, chain[i].f, name[chain[i].rule], chain[i].a,
           chain[i].b ? "、" : "", chain[i].b, ok ? "正確" : "錯誤");
    if (!ok) bad++;
  }
  /* 故意寫錯：由 p → q 和 q 推 p（肯定後件）不符合 MP */
  int f1 = parse("p -> q"), f2 = parse("q"), f3 = parse("p");
  printf("  肯定後件當成 MP：%s\n", follows(MP, f1, f2, f3) ? "通過（錯）" : "不通過（正確）");
  if (follows(MP, f1, f2, f3)) bad++;
  int g1 = parse("p | q"), g2 = parse("~p | r"), g3 = parse("q | r");
  printf("  Resolution：%s\n", follows(RES, g1, g2, g3) ? "正確" : "錯誤");
  int h1 = parse("p"), h2 = parse("p | s");
  printf("  Addition：%s\n", follows(ADD, h1, -1, h2) ? "正確" : "錯誤");

  if (parse("p -> ") < 0) printf("\n剖析錯誤測試：%s\n", err);
  printf("%s\n", bad ? "有錯誤" : "全部檢查通過");
  return bad != 0;
}
