/* =====================================================================
   Rules of Inference and Proof Methods（推論規則與證明方法）主題的視覺化
   - argument-check : 輸入前提與結論，兩種模式
       (1) 真值表檢查：逐列計算，前提全真的列高亮，看結論是否也為真
       (2) 推論鏈：內建例題用預先寫好的推導（每步標規則與引用行），
           自訂輸入或「Resolution」按鈕則化成 CNF 後用 resolution 自動推導
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/proof-methods.c 原封不動取出（.work/extract.py）
  const CODE = {
    "valid": [
      "int valid(const int prem[], int k, int concl) {   /* 回傳反例那一列；-1 表示有效 */",
      "  for (int row = (1 << nvar) - 1; row >= 0; row--) {   /* 第一列全 T */",
      "    int all = 1;",
      "    for (int i = 0; i < k && all; i++)",
      "      all = eval(prem[i], row);                   /* 有一個前提為 F，這列不用看 */",
      "    if (all && !eval(concl, row)) return row;     /* 前提全真、結論卻假：反例 */",
      "  }",
      "  return -1;                                      /* 找不到反例：論證有效 */",
      "}"
    ],
    "follows": [
      "int follows(int rule, int a, int b, int c) {    /* 由第 a、b 行能否推出 c */",
      "  Node *A = &node[a], *B = &node[b < 0 ? a : b], *C = &node[c];",
      "  switch (rule) {",
      "  case MP:   /* p → q, p ⊢ q */",
      "    return A->op == IMP && same(A->l, b) && same(A->r, c);",
      "  case MT:   /* p → q, ¬q ⊢ ¬p */",
      "    return A->op == IMP && isNot(b, A->r) && isNot(c, A->l);",
      "  case HS:   /* p → q, q → r ⊢ p → r */",
      "    return A->op == IMP && B->op == IMP && C->op == IMP",
      "        && same(A->r, B->l) && same(C->l, A->l) && same(C->r, B->r);",
      "  case DS:   /* p ∨ q, ¬p ⊢ q */",
      "    return A->op == OR && ((isNot(b, A->l) && same(c, A->r)) || (isNot(b, A->r) && same(c, A->l)));",
      "  case ADD:  /* p ⊢ p ∨ q */",
      "    return C->op == OR && (same(C->l, a) || same(C->r, a));",
      "  case SIMP: /* p ∧ q ⊢ p */",
      "    return A->op == AND && (same(A->l, c) || same(A->r, c));",
      "  case CONJ: /* p, q ⊢ p ∧ q */",
      "    return C->op == AND && same(C->l, a) && same(C->r, b);",
      "  case RES:  /* p ∨ q, ¬p ∨ r ⊢ q ∨ r */",
      "    return A->op == OR && B->op == OR && C->op == OR",
      "        && isNot(B->l, A->l) && same(C->l, A->r) && same(C->r, B->r);",
      "  }",
      "  return 0;",
      "}"
    ],
    "resolution": [
      "int resolution(void) {         /* 回傳空子句的位置；-1 表示推不出矛盾 */",
      "  for (int j = 1; j < ncl; j++)                    /* 每個子句和它前面的逐一配對 */",
      "    for (int i = 0; i < j; i++) {",
      "      unsigned char comp = (cl[i].P & cl[j].N) | (cl[i].N & cl[j].P);   /* 互補的變數 */",
      "      if (comp == 0 || (comp & (comp - 1))) continue;  /* 沒有互補，或不只一對：跳過 */",
      "      Clause r = { (cl[i].P | cl[j].P) & ~comp, (cl[i].N | cl[j].N) & ~comp, i, j };",
      "      if (seen(r)) continue;                       /* 已經推過了 */",
      "      if (ncl >= MAXL) return -1;",
      "      cl[ncl++] = r;",
      "      if (r.P == 0 && r.N == 0) return ncl - 1;    /* 空子句 □：前提 ∧ ¬結論 矛盾 */",
      "    }",
      "  return -1;                                       /* 所有配對都試完：沒有矛盾 */",
      "}"
    ],
    "cnf": [
      "Set cnf(int k, int sign) {     /* sign = 1：k 本身的 CNF；sign = 0：¬k 的 CNF */",
      "  Node *t = &node[k];",
      "  Set s = { .k = 0 };",
      "  switch (t->op) {",
      "  case VAR:",
      "    add(&s, (Clause){ sign ? 1 << t->var : 0, sign ? 0 : 1 << t->var, -1, -1 });",
      "    return s;",
      "  case NOT: return cnf(t->l, !sign);                        /* 否定往內推 */",
      "  case AND: return sign ? join(cnf(t->l, 1), cnf(t->r, 1))  /* ¬(a ∧ b) ≡ ¬a ∨ ¬b */",
      "                        : cross(cnf(t->l, 0), cnf(t->r, 0));",
      "  case OR:  return sign ? cross(cnf(t->l, 1), cnf(t->r, 1)) /* ¬(a ∨ b) ≡ ¬a ∧ ¬b */",
      "                        : join(cnf(t->l, 0), cnf(t->r, 0));",
      "  case IMP: return sign ? cross(cnf(t->l, 0), cnf(t->r, 1)) /* a → b ≡ ¬a ∨ b */",
      "                        : join(cnf(t->l, 1), cnf(t->r, 0));",
      "  case IFF: return sign ? join(cross(cnf(t->l, 0), cnf(t->r, 1)), cross(cnf(t->r, 0), cnf(t->l, 1)))",
      "                        : cross(join(cnf(t->l, 1), cnf(t->r, 0)), join(cnf(t->l, 0), cnf(t->r, 1)));",
      "  }",
      "  return s;",
      "}"
    ]
  };
  const CODE_RES = CODE.cnf.concat([""], CODE.resolution);
  const ln = (code, s) => code.findIndex((l) => l.includes(s)) + 1;

  // ---------------------------------------------------------------
  // 剖析器：和 C 程式相同的優先順序 ~ > & > | > -> > <->（-> 從右結合）
  // ---------------------------------------------------------------
  const PREC = { iff: 1, imp: 2, or: 3, and: 4, not: 5, var: 6 };
  const SYM = { not: "¬", and: " ∧ ", or: " ∨ ", imp: " → ", iff: " ↔ " };
  const VARS = ["p", "q", "r", "s"];

  function tokenize(s) {
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === " ") { i++; continue; }
      let t = null, len = 1;
      if (s.substr(i, 3) === "<->") { t = "iff"; len = 3; }
      else if (s.substr(i, 2) === "->") { t = "imp"; len = 2; }
      else if (c === "↔") t = "iff";
      else if (c === "→") t = "imp";
      else if (c === "~" || c === "!" || c === "¬") t = "not";
      else if (c === "&" || c === "∧") t = "and";
      else if (c === "|" || c === "∨") t = "or";
      else if (c === "(" || c === ")") t = c;
      else if (VARS.includes(c)) t = "var";
      else {
        let hint = "只能用 p q r s、~ & | -> <-> 和括號";
        if (/[a-zA-Z]/.test(c)) hint = `變數只能用 p、q、r、s 四個小寫字母（「${c}」不行）`;
        else if (c === "-" || c === "<") hint = "箭頭要寫成 -> 或 <->";
        else if (c === "^" || c === "⊕") hint = "這裡不支援 ⊕，請改寫成 (p | q) & ~(p & q)";
        else if (c === "+" || c === "*") hint = "且用 &、或用 |，不用 + 和 *";
        throw { pos: i, msg: hint };
      }
      toks.push({ t, v: c, pos: i });
      i += len;
    }
    toks.push({ t: "end", pos: s.length });
    return toks;
  }

  function parse(s) {
    const toks = tokenize(s);
    let k = 0;
    const peek = () => toks[k];
    const fail = (msg) => { throw { pos: peek().pos, msg }; };
    function atom() {
      const t = peek();
      if (t.t === "var") { k++; return { op: "var", v: t.v }; }
      if (t.t === "(") {
        k++;
        const e = iff();
        if (peek().t !== ")") fail("少了右括號 )");
        k++;
        return e;
      }
      if (t.t === "end") fail("式子還沒結束，這裡需要一個變數或左括號");
      if (t.t === ")") fail("括號裡是空的，或前面少了一個變數");
      fail("這裡需要變數 p q r s 或左括號（運算子兩邊都要有東西）");
    }
    function not() {
      if (peek().t === "not") { k++; return { op: "not", l: not() }; }
      return atom();
    }
    const level = (op, next) => function () {
      let e = next();
      while (peek().t === op) { k++; e = { op, l: e, r: next() }; }
      return e;
    };
    const and = level("and", not), or = level("or", and);
    function imp() {
      const e = or();
      if (peek().t === "imp") { k++; return { op: "imp", l: e, r: imp() }; }
      return e;
    }
    const iff = level("iff", imp);
    const e = iff();
    if (peek().t !== "end") fail(peek().t === ")" ? "多了一個右括號 )" : "這裡多出了一個符號（兩個變數之間少了運算子？）");
    return e;
  }

  // 只加必要的括號
  function show(e) {
    if (e.op === "var") return e.v;
    const p = PREC[e.op];
    if (e.op === "not") {
      const c = show(e.l);
      return "¬" + (PREC[e.l.op] < p ? "(" + c + ")" : c);
    }
    const pl = PREC[e.l.op], pr = PREC[e.r.op];
    const lp = pl < p || (pl === p && e.op === "imp"), rp = pr < p || (pr === p && e.op !== "imp");
    const L = show(e.l), R = show(e.r);
    return (lp ? "(" + L + ")" : L) + SYM[e.op] + (rp ? "(" + R + ")" : R);
  }

  function evalNode(e, env) {
    switch (e.op) {
      case "var": return env[e.v];
      case "not": return !evalNode(e.l, env);
      case "and": return evalNode(e.l, env) && evalNode(e.r, env);
      case "or": return evalNode(e.l, env) || evalNode(e.r, env);
      case "imp": return !evalNode(e.l, env) || evalNode(e.r, env);
      case "iff": return evalNode(e.l, env) === evalNode(e.r, env);
    }
    return false;
  }

  function collect(e, set) {
    if (!e) return set;
    if (e.op === "var") set.add(e.v);
    collect(e.l, set); collect(e.r, set);
    return set;
  }

  // ---------- 推論規則（和 C 的 follows() 相同）----------
  const same = (a, b) => {
    if (!a || !b) return a === b;
    if (a.op !== b.op) return false;
    if (a.op === "var") return a.v === b.v;
    return same(a.l, b.l) && same(a.r, b.r);
  };
  const isNot = (a, b) => a.op === "not" && same(a.l, b);
  function follows(rule, A, B, C) {
    switch (rule) {
      case "MP": return A.op === "imp" && same(A.l, B) && same(A.r, C);
      case "MT": return A.op === "imp" && isNot(B, A.r) && isNot(C, A.l);
      case "HS": return A.op === "imp" && B.op === "imp" && C.op === "imp" && same(A.r, B.l) && same(C.l, A.l) && same(C.r, B.r);
      case "DS": return A.op === "or" && ((isNot(B, A.l) && same(C, A.r)) || (isNot(B, A.r) && same(C, A.l)));
      case "ADD": return C.op === "or" && (same(C.l, A) || same(C.r, A));
      case "SIMP": return A.op === "and" && (same(A.l, C) || same(A.r, C));
      case "CONJ": return C.op === "and" && same(C.l, A) && same(C.r, B);
      case "RES": return A.op === "or" && B.op === "or" && C.op === "or" && isNot(B.l, A.l) && same(C.l, A.r) && same(C.r, B.r);
    }
    return false;
  }
  const RULE = {
    MP: "Modus Ponens", MT: "Modus Tollens", HS: "Hypothetical Syllogism", DS: "Disjunctive Syllogism",
    ADD: "Addition", SIMP: "Simplification", CONJ: "Conjunction", RES: "Resolution",
  };
  function whyRule(rule, A, B, C) {
    const a = esc(show(A)), b = B ? esc(show(B)) : "", c = esc(show(C));
    switch (rule) {
      case "MP": return `有 ${a}，而且前件 ${b} 成立，所以後件 <b>${c}</b> 成立（Modus Ponens：p → q, p ⊢ q）。`;
      case "MT": return `有 ${a}，但後件被否定（${b}），所以前件也不成立：<b>${c}</b>（Modus Tollens：p → q, ¬q ⊢ ¬p）。`;
      case "HS": return `${a} 的後件正好是 ${b} 的前件，把兩個條件句接起來得到 <b>${c}</b>（Hypothetical Syllogism）。`;
      case "DS": return `${a} 至少一個成立，${b} 排除了其中一個，剩下的 <b>${c}</b> 一定成立（Disjunctive Syllogism）。`;
      case "ADD": return `${a} 已經成立，「${a} 或任何東西」當然也成立：<b>${c}</b>（Addition）。`;
      case "SIMP": return `${a} 是「且」，兩邊都成立，取出其中一邊 <b>${c}</b>（Simplification）。`;
      case "CONJ": return `${a} 和 ${b} 都已成立，合起來寫成 <b>${c}</b>（Conjunction）。`;
      case "RES": return `${a} 和 ${b} 有一對互補文字，不管它是真是假，剩下的兩邊至少一個成立：<b>${c}</b>（Resolution）。`;
    }
    return "";
  }

  // ---------- CNF 與 resolution（和 C 的 cnf()、resolution() 相同）----------
  const bit = (v) => 1 << VARS.indexOf(v);
  function addCl(s, x) {
    if (x.P & x.N) return s;                                // 恆真子句
    if (s.some((y) => y.P === x.P && y.N === x.N)) return s; // 重複
    if (s.length >= 64) throw { big: true };
    s.push(x);
    return s;
  }
  const join = (a, b) => b.reduce((s, x) => addCl(s, x), a.slice());
  const cross = (a, b) => {
    const s = [];
    a.forEach((x) => b.forEach((y) => addCl(s, { P: x.P | y.P, N: x.N | y.N })));
    return s;
  };
  function cnf(e, sign) {
    switch (e.op) {
      case "var": return [sign ? { P: bit(e.v), N: 0 } : { P: 0, N: bit(e.v) }];
      case "not": return cnf(e.l, !sign);
      case "and": return sign ? join(cnf(e.l, 1), cnf(e.r, 1)) : cross(cnf(e.l, 0), cnf(e.r, 0));
      case "or": return sign ? cross(cnf(e.l, 1), cnf(e.r, 1)) : join(cnf(e.l, 0), cnf(e.r, 0));
      case "imp": return sign ? cross(cnf(e.l, 0), cnf(e.r, 1)) : join(cnf(e.l, 1), cnf(e.r, 0));
      case "iff": return sign
        ? join(cross(cnf(e.l, 0), cnf(e.r, 1)), cross(cnf(e.r, 0), cnf(e.l, 1)))
        : cross(join(cnf(e.l, 1), cnf(e.r, 0)), join(cnf(e.l, 0), cnf(e.r, 1)));
    }
    return [];
  }
  function showCl(x) {
    const lits = [];
    VARS.forEach((v, i) => {
      if (x.N >> i & 1) lits.push("¬" + v);
      else if (x.P >> i & 1) lits.push(v);
    });
    return lits.length ? lits.join(" ∨ ") : "□（空子句）";
  }
  // 回傳 { cl, empty }：cl 是所有子句（含推出來的），empty 是空子句位置或 -1
  function resolution(cl) {
    for (let j = 1; j < cl.length; j++)
      for (let i = 0; i < j; i++) {
        const comp = (cl[i].P & cl[j].N) | (cl[i].N & cl[j].P);
        if (comp === 0 || (comp & (comp - 1))) continue;
        const r = { P: (cl[i].P | cl[j].P) & ~comp, N: (cl[i].N | cl[j].N) & ~comp, from: [i, j], comp };
        if (cl.some((y) => y.P === r.P && y.N === r.N)) continue;
        if (cl.length >= 128) return { cl, empty: -1 };
        cl.push(r);
        if (r.P === 0 && r.N === 0) return { cl, empty: cl.length - 1 };
      }
    return { cl, empty: -1 };
  }

  // ---------- 內建例題（推論鏈預先寫好；null 表示是謬誤，推不出來）----------
  const PRESETS = [
    { name: "MP", prem: ["p -> q", "p"], concl: "q",
      steps: [["p -> q"], ["p"], ["q", "MP", 1, 2]] },
    { name: "HS + MT", prem: ["p -> q", "q -> r", "~r"], concl: "~p",
      steps: [["p -> q"], ["q -> r"], ["p -> r", "HS", 1, 2], ["~r"], ["~p", "MT", 3, 4]] },
    { name: "Simp + MT + MP", prem: ["~p & q", "r -> p", "~r -> s"], concl: "s",
      steps: [["~p & q"], ["~p", "SIMP", 1], ["r -> p"], ["~r", "MT", 3, 2], ["~r -> s"], ["s", "MP", 5, 4]] },
    { name: "DS + Add", prem: ["p | q", "~p"], concl: "q | r",
      steps: [["p | q"], ["~p"], ["q", "DS", 1, 2], ["q | r", "ADD", 3]] },
    { name: "MP + Conj", prem: ["p -> q", "p -> r", "p"], concl: "q & r",
      steps: [["p -> q"], ["p -> r"], ["p"], ["q", "MP", 1, 3], ["r", "MP", 2, 3], ["q & r", "CONJ", 4, 5]] },
    { name: "Resolution 規則", prem: ["p | q", "~p | r"], concl: "q | r",
      steps: [["p | q"], ["~p | r"], ["q | r", "RES", 1, 2]] },
    { name: "肯定後件（謬誤）", prem: ["p -> q", "q"], concl: "p", steps: null },
    { name: "否定前件（謬誤）", prem: ["p -> q", "~p"], concl: "~q", steps: null },
  ];
  // 載入時自我檢查：每個預先寫好的步驟都要符合規則
  PRESETS.forEach((P) => (P.steps || []).forEach((s) => {
    if (!s[1]) return;
    const A = parse(P.steps[s[2] - 1][0]), B = s[3] ? parse(P.steps[s[3] - 1][0]) : null;
    if (!follows(s[1], A, B, parse(s[0]))) console.error("推導有誤：", P.name, s);
  }));
  const keyOf = (prem, concl) => prem.map(show).join(" , ") + " ⊢ " + show(concl);

  const TF = (b) => (b ? "T" : "F");

  register("argument-check", function (root) {
    const W = 680;
    const player = new Player(root, {
      title: "Argument Checker 論證檢查",
      width: W, height: 420, code: CODE.valid, wide: true,
      legend: [["active", "代入的值／前提為 F"], ["compare", "前提全真的列／引用的行"], ["new", "剛推出的行"], ["found", "結論成立"], ["removed", "反例"]],
    });

    let lastMode = "table";

    // =========== 模式 1：真值表 ===========
    function runTable(prem, concl) {
      player.setCode(CODE.valid);
      const L = {
        loop: ln(CODE.valid, "for (int row"), all: ln(CODE.valid, "all = eval(prem[i], row)"),
        test: ln(CODE.valid, "if (all && !eval(concl, row))"), ok: ln(CODE.valid, "return -1;"),
      };
      const set = new Set();
      prem.forEach((e) => collect(e, set));
      collect(concl, set);
      const V = VARS.filter((v) => set.has(v)), rows = 1 << V.length;
      const k = prem.length;
      const texts = prem.map(show).concat([show(concl)]);
      // 欄：變數、P1..Pk、結論、判斷
      const cw = (t) => Math.max(46, t.length * 9.2 + 18);
      let cols = V.map((v) => ({ text: v, w: 34, kind: "var" }))
        .concat(texts.map((t, i) => ({ text: t, w: cw(t), kind: i < k ? "prem" : "concl" })))
        .concat([{ text: "這一列", w: 84, kind: "judge" }]);
      const total = () => cols.reduce((s, c) => s + c.w + 6, 0) + 10 + 12;
      let legendLines = [];
      if (total() > W - 16) {   // 公式太長：欄名改成 P1…、C，完整式子寫在上方
        cols = cols.map((c, i) => c.kind === "prem" ? Object.assign({}, c, { text: "P" + (i - V.length + 1), w: 46 })
          : c.kind === "concl" ? Object.assign({}, c, { text: "C", w: 46 }) : c);
        legendLines = texts.map((t, i) => (i < k ? `P${i + 1}：` : "C：") + t);
      }
      let x = 8;
      const xs = cols.map((c, i) => {
        if (c.kind === "concl" || c.kind === "judge" || (c.kind === "prem" && cols[i - 1].kind === "var")) x += 6;
        const cx = x + c.w / 2; x += c.w + 6; return cx;
      });
      const shift = Math.max(0, (W - x) / 2);
      for (let i = 0; i < xs.length; i++) xs[i] += shift;
      const top = 16 + legendLines.length * 20;
      const yHead = top + 34;
      const step = rows <= 4 ? 46 : rows <= 8 ? 34 : 24, ch = step - 6;
      const cy = (r) => yHead + 38 + r * step;
      const H = cy(rows - 1) + ch / 2 + 46;
      player.resize(W, H);
      const pc = cols.findIndex((c) => c.kind === "prem"), cc = cols.findIndex((c) => c.kind === "concl"), jc = cols.length - 1;

      const envOf = (r) => {
        const bits = rows - 1 - r, env = {};
        V.forEach((v, i) => (env[v] = ((bits >> (V.length - 1 - i)) & 1) === 1));
        return env;
      };
      const cell = {}, st = {};
      function frame(caption, line, opt = {}) {
        const nodes = [], labels = [];
        legendLines.forEach((t, i) => labels.push({ id: "lg" + i, x: 12, y: 14 + i * 20, text: t, anchor: "start" }));
        if (k) labels.push({ id: "gp", x: (xs[pc] + xs[pc + k - 1]) / 2, y: top + 6, text: "前提", cls: "title" });
        labels.push({ id: "gc", x: xs[cc], y: top + 6, text: "結論", cls: "title" });
        cols.forEach((c, j) => {
          nodes.push({ id: "h" + j, label: c.text, shape: "box", x: xs[j], y: yHead, w: c.w, h: 30, state: c.kind === "var" || c.kind === "judge" ? "muted" : "default" });
          for (let r = 0; r < rows; r++) {
            const v = cell[r + "," + j];
            const s = (opt.cur === r && c.kind === "var") ? "active" : st[r + "," + j] || (v === undefined ? "ghost" : "default");
            nodes.push({ id: `c${r}_${j}`, label: v === undefined ? "" : v, shape: "box", x: xs[j], y: cy(r), w: c.w, h: ch, state: s });
          }
        });
        if (opt.info) labels.push({ id: "info", x: W / 2, y: H - 20, text: opt.info, cls: opt.infoCls || "strong" });
        return { nodes, labels, edges: [], caption, line };
      }

      const r = new Recorder();
      r.push(frame(`${V.length} 個變數 → 2<sup>${V.length}</sup> = <b>${rows}</b> 列。論證<b>有效</b>的意思是：只要前提全為 T，結論就一定是 T。所以一列一列檢查，專找「前提全真、結論卻是 F」的<b>反例列</b>；${k ? "" : "沒有前提時每一列都算「前提全真」，等於檢查結論是不是恆真式；"}找不到反例就是有效。`, L.loop));
      const bad = [];
      let good = 0;
      for (let row = 0; row < rows; row++) {
        const env = envOf(row);
        V.forEach((v, j) => (cell[row + "," + j] = TF(env[v])));
        const pv = prem.map((e) => evalNode(e, env)), cv = evalNode(concl, env);
        pv.forEach((b, i) => (cell[row + "," + (pc + i)] = TF(b)));
        cell[row + "," + cc] = TF(cv);
        const assign = V.map((v) => `${v} = ${TF(env[v])}`).join("、");
        const all = pv.every(Boolean);
        if (!all) {
          pv.forEach((b, i) => { if (!b) st[row + "," + (pc + i)] = "active"; });
          cell[row + "," + jc] = "略過";
          st[row + "," + jc] = "muted";
          const fs = pv.map((b, i) => (b ? null : `P${i + 1}`)).filter(Boolean).join("、");
          r.push(frame(`第 ${row + 1} 列（${assign}）：${fs} = F，前提沒有全真。前提有假時不管結論是什麼都不違反有效性，<b>略過</b>。`, L.all, { cur: row }));
        } else {
          pv.forEach((b, i) => (st[row + "," + (pc + i)] = "compare"));
          st[row + "," + cc] = cv ? "found" : "removed";
          cell[row + "," + jc] = cv ? "成立" : "反例";
          st[row + "," + jc] = cv ? "found" : "removed";
          if (cv) good++; else bad.push(assign);
          r.push(frame(cv
            ? `第 ${row + 1} 列（${assign}）：${k ? "前提全為 T（藍色）" : "沒有前提"}，結論 ${esc(texts[k])} 也是 T，這一列<b>沒有問題</b>。`
            : `第 ${row + 1} 列（${assign}）：${k ? "前提全為 T" : "沒有前提"}，結論 ${esc(texts[k])} 卻是 <b>F</b>，這就是<b>反例</b>！C 程式找到第一個反例就 return；動畫繼續填完，讓你看到所有反例。`, L.test, { cur: row }));
        }
      }
      if (!bad.length) {
        r.push(frame(good
          ? `檢查完 ${rows} 列：前提全真的有 ${good} 列（藍色），每一列的結論都是 T，找不到反例，論證<b>有效</b>（valid）。注意「有效」只保證形式正確：前提若在現實中是假的，結論不一定為真。`
          : `檢查完 ${rows} 列：<b>沒有任何一列</b>讓前提全真（前提互相矛盾），所以不可能出現反例，論證「空虛地」有效。從矛盾的前提可以推出任何結論。`,
          L.ok, { info: good ? `有效：${good} 列前提全真，結論都為 T` : "有效（前提矛盾，空虛成立）", infoCls: "ok" }));
      } else {
        r.push(frame(`共有 ${bad.length} 列反例（紅色），論證<b>無效</b>（invalid）。只要舉出一列反例就足以說明無效，例如 ${bad[0]}。`,
          L.test, { info: `無效：反例 ${bad[0]}`, infoCls: "warn" }));
      }
      return r.frames;
    }

    // =========== 模式 2：推論鏈（共用的畫面）===========
    const XN = 30, XF = 52 + 155 + 8, XR = 52 + 8 + 310 + 8 + 135, WF = 310, WR = 270;
    function chainFrame(lines, caption, line, opt = {}) {
      const nodes = [], labels = [];
      const hd = [["#", XN, 44], ["式子", XF, WF], ["理由", XR, WR]];
      hd.forEach(([t, x, w], j) => nodes.push({ id: "hd" + j, label: t, shape: "box", x, y: 26, w, h: 28, state: "muted" }));
      lines.forEach((L, i) => {
        const y = 66 + i * 30, s = (opt.st && opt.st[i]) || L.st || "default";
        nodes.push({ id: "n" + i, label: String(i + 1), shape: "box", x: XN, y, w: 44, h: 26, state: s === "default" ? "muted" : s });
        nodes.push({ id: "f" + i, label: L.f, shape: "box", x: XF, y, w: WF, h: 26, state: s });
        nodes.push({ id: "r" + i, label: L.why, shape: "box", x: XR, y, w: WR, h: 26, state: s === "new" || s === "found" ? s : "default" });
      });
      if (opt.info) labels.push({ id: "info", x: W / 2, y: 66 + Math.max(lines.length, 1) * 30 + 6, text: opt.info, cls: opt.infoCls || "strong" });
      return { nodes, labels, edges: [], caption, line };
    }
    const fitChain = (n) => player.resize(W, 66 + Math.max(n, 3) * 30 + 34);

    // 預先寫好的推導
    function runChain(P) {
      player.setCode(CODE.follows);
      const lines = [], r = new Recorder();
      fitChain(P.steps.length);
      const goal = esc(show(parse(P.concl)));
      r.push(chainFrame(lines, `目標：由 ${P.prem.length} 個前提推出 <b>${goal}</b>。正式的推導每一行都寫「編號、式子、理由」，理由只能是「前提」或「某條推論規則（引用的行號）」，這樣每一步都能被機械式地檢查。`, null));
      P.steps.forEach((s, i) => {
        const f = parse(s[0]);
        lines.forEach((L) => (L.st = "default"));
        if (!s[1]) {
          lines.push({ f: show(f), why: "前提", st: "active" });
          r.push(chainFrame(lines, `第 ${i + 1} 行：把前提 <b>${esc(show(f))}</b> 寫下來。前提可以在需要時才寫出來，不一定要一開始全部列完。`, null));
          lines[i].st = "default";
          return;
        }
        const A = parse(P.steps[s[2] - 1][0]), B = s[3] ? parse(P.steps[s[3] - 1][0]) : null;
        const refs = s[3] ? `${s[2]}、${s[3]}` : `${s[2]}`;
        lines.push({ f: show(f), why: `${RULE[s[1]]}（${refs}）`, st: "new" });
        const stx = {};
        stx[s[2] - 1] = "compare";
        if (s[3]) stx[s[3] - 1] = "compare";
        const ok = follows(s[1], A, B, f);
        const cl = ln(CODE.follows, `case ${s[1]}:`);
        const last = i === P.steps.length - 1;
        if (last) lines[i].st = "found";
        r.push(chainFrame(lines, `第 ${i + 1} 行：引用第 ${refs} 行。${whyRule(s[1], A, B, f)}${ok ? "" : "（規則不符！）"}${last ? `這一行就是結論，<b>推導完成</b>。` : ""}`, [cl, cl + 1], { st: stx }));
      });
      const used = P.steps.filter((s) => s[1]).map((s) => RULE[s[1]]);
      lines.forEach((L, i) => (L.st = i === lines.length - 1 ? "found" : "default"));
      r.push(chainFrame(lines, `共 ${lines.length} 行：${P.prem.length} 行前提、${used.length} 行推出來的（${[...new Set(used)].join("、")}）。每一行都只用到前面已經有的行，所以前提全真時，每一行都為真，最後一行的結論也為真。`, null, { info: `由前提推出 ${show(parse(P.concl))}`, infoCls: "ok" }));
      return r.frames;
    }

    // resolution 自動推導
    function runResolution(prem, concl, note) {
      player.setCode(CODE_RES);
      const forms = prem.map((e, i) => ({ e, sign: 1, why: `前提 P${i + 1}` })).concat([{ e: concl, sign: 0, why: "否定結論（反證）" }]);
      // 先算子句，確認畫面放得下
      const cl = [], src = [];
      let dupNote = [];
      forms.forEach((F, fi) => {
        const cs = cnf(F.e, F.sign);
        F.cls = [];
        cs.forEach((x) => {
          const d = cl.findIndex((y) => y.P === x.P && y.N === x.N);
          if (d >= 0) { dupNote.push(fi); return; }
          F.cls.push(cl.length);
          cl.push(Object.assign({ from: null }, x));
          src.push(fi);
        });
      });
      const nInit = cl.length;
      const res = resolution(cl);
      // 只留下推出空子句用到的子句
      const used = new Set();
      if (res.empty >= 0) (function mark(i) { if (used.has(i)) return; used.add(i); if (cl[i].from) cl[i].from.forEach(mark); })(res.empty);
      const derived = [...used].filter((i) => i >= nInit).sort((a, b) => a - b);
      const total = forms.length + nInit + derived.length;
      if (total > 20) return null;
      fitChain(total);
      const L = {
        loop: ln(CODE_RES, "for (int j = 1; j < ncl; j++)"), make: ln(CODE_RES, "Clause r = {"), push: ln(CODE_RES, "cl[ncl++] = r;"),
        empty: ln(CODE_RES, "if (r.P == 0 && r.N == 0)"), none: ln(CODE_RES, "所有配對都試完"),
      };
      const opLine = { var: ln(CODE_RES, "case VAR:"), not: ln(CODE_RES, "case NOT:"), and: ln(CODE_RES, "case AND:"), or: ln(CODE_RES, "case OR:"), imp: ln(CODE_RES, "case IMP:"), iff: ln(CODE_RES, "case IFF:") };
      const lines = [], rowOf = {}, r = new Recorder();
      const reset = () => lines.forEach((x) => (x.st = "default"));
      r.push(chainFrame(lines, `${note ? note + "<br>" : ""}<b>Resolution 反駁法</b>：要證「前提 ⇒ 結論」，改證「前提 ∧ ¬結論」矛盾。先把每個式子化成 CNF（一堆子句的 ∧），再反覆挑兩個有互補文字（v 與 ¬v）的子句消去它；推出<b>空子句 □</b> 就是矛盾。`, null));
      forms.forEach((F, fi) => {
        reset();
        const shown = F.sign ? show(F.e) : F.e.op === "not" ? show(F.e.l) : show({ op: "not", l: F.e });   // ¬¬p 直接寫成 p
        lines.push({ f: shown, why: F.why, st: "active" });
        F.line = lines.length - 1;
      });
      r.push(chainFrame(lines, `寫下 ${prem.length} 個前提，再加上<b>結論的否定</b> ${esc(lines[lines.length - 1].f)}。如果這 ${forms.length} 個式子不可能同時成立，原論證就有效。`, null));
      // 每種最外層連接詞的化法說明
      function hint(F) {
        const e = F.sign ? F.e : F.e.op === "not" ? F.e.l : null;
        if (!e) return "結論的否定：用 De Morgan 把 ¬ 推到變數前（¬(a ∧ b) ≡ ¬a ∨ ¬b、¬(a ∨ b) ≡ ¬a ∧ ¬b、¬(a → b) ≡ a ∧ ¬b）。";
        return { var: "本來就是單一文字。", not: e.op === "not" && e.l.op === "var" ? "本來就是單一文字。" : "用 De Morgan 把 ¬ 推到變數前。",
          and: "∧ 的兩邊各自成為子句。", or: "∨ 對 ∧ 用分配律，兩邊的子句兩兩合併。",
          imp: "先把 a → b 改寫成 ¬a ∨ b。", iff: "先拆成 (a → b) ∧ (b → a)，再各自改寫。" }[e.op];
      }
      forms.forEach((F, fi) => {
        reset();
        F.cls.forEach((ci) => { rowOf[ci] = lines.length; lines.push({ f: showCl(cl[ci]), why: `由 ${F.line + 1} 化成 CNF`, st: "new" }); });
        const stx = { [F.line]: "compare" };
        const dup = dupNote.includes(fi) ? "（有子句和前面重複，不再列出）" : "";
        const what = F.cls.length === 0
          ? `${esc(lines[F.line].f)} 是恆真式，化成 CNF 後沒有任何子句（不提供資訊）${dup}。`
          : `${esc(lines[F.line].f)} 化成 ${F.cls.map((ci) => esc(showCl(cl[ci]))).join("、")}，共 ${F.cls.length} 個子句${dup}。${hint(F)}`;
        r.push(chainFrame(lines, `第 ${F.line + 1} 行化成 CNF：${what}`, F.sign ? opLine[F.e.op] : opLine.not, { st: stx }));
      });
      if (res.empty < 0) {
        reset();
        const nNew = res.cl.length - nInit;
        // 用真值表找一組讓前提全真、結論假的值
        const set = new Set(); prem.forEach((e) => collect(e, set)); collect(concl, set);
        const V = VARS.filter((v) => set.has(v));
        let ex = "";
        for (let m = (1 << V.length) - 1; m >= 0 && !ex; m--) {
          const env = {}; V.forEach((v, i) => (env[v] = ((m >> (V.length - 1 - i)) & 1) === 1));
          if (prem.every((e) => evalNode(e, env)) && !evalNode(concl, env)) ex = V.map((v) => `${v} = ${TF(env[v])}`).join("、");
        }
        r.push(chainFrame(lines, `所有子句兩兩配對都試完（另外推出 ${nNew} 個新子句），始終沒有出現空子句 □，表示前提 ∧ ¬結論<b>可以同時成立</b>，論證<b>無效</b>。例如 ${ex} 時前提全真、結論為假（按「真值表檢查」可以看到這一列）。`, L.none, { info: "推不出 □：論證無效", infoCls: "warn" }));
        return r.frames;
      }
      derived.forEach((ci) => {
        reset();
        const [a, b] = cl[ci].from, v = VARS[Math.log2(cl[ci].comp)];
        const isEmpty = cl[ci].P === 0 && cl[ci].N === 0;
        rowOf[ci] = lines.length;
        lines.push({ f: showCl(cl[ci]), why: `Resolution（${rowOf[a] + 1}、${rowOf[b] + 1}）`, st: isEmpty ? "found" : "new" });
        const has = (x) => (x.P & cl[ci].comp ? v : "¬" + v);
        const stx = { [rowOf[a]]: "compare", [rowOf[b]]: "compare" };
        r.push(chainFrame(lines, `第 ${rowOf[a] + 1} 行有 ${has(cl[a])}、第 ${rowOf[b] + 1} 行有 ${has(cl[b])}，互補：${v} 不管真假，另一邊剩下的文字至少一個要成立，消去 ${v} 得到 <b>${esc(showCl(cl[ci]))}</b>。${isEmpty ? "兩個子句剛好是 v 和 ¬v，什麼都不剩：<b>矛盾</b>！" : ""}`, isEmpty ? L.empty : [L.make, L.push], { st: stx }));
      });
      reset();
      lines[lines.length - 1].st = "found";
      const tried = res.cl.length - nInit;
      r.push(chainFrame(lines, `推出空子句 □：前提和「結論的否定」不可能同時成立，所以只要前提全真，結論就為真，論證<b>有效</b>。程式實際推出 ${tried} 個新子句，這裡只列出推出 □ 用到的 ${derived.length} 個。`, L.empty, { info: "推出 □：論證有效", infoCls: "ok" }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inP = ui.input(player, { placeholder: "前提，用逗號分隔", value: "p -> q, q -> r, ~r", width: 210 });
    const inC = ui.input(player, { placeholder: "結論", value: "~p", width: 90 });
    function bad(el, msg) {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.resize(W, 200);
      player.load([{ nodes: [], edges: [], labels: [{ id: "e", x: W / 2, y: 100, text: "輸入有誤，請看下方說明", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    function parseOne(s, el, name) {
      try { return parse(s); }
      catch (e) {
        if (!e || e.pos === undefined) throw e;
        const where = e.pos >= s.length ? "結尾" : `第 ${e.pos + 1} 個字元`;
        const shown = esc(s.slice(0, e.pos)) + "<b>" + (e.pos < s.length ? esc(s[e.pos]) : "（結尾）") + "</b>" + esc(s.slice(e.pos + 1));
        bad(el, `${name}的${where}有問題：${esc(e.msg)}。<br><code>${shown}</code>`);
        return null;
      }
    }
    function read() {
      const parts = inP.value.split(/[,，;；]/).map((x) => x.trim()).filter((x) => x);
      if (parts.length > 4) { bad(inP, "前提最多 4 個（用逗號分隔），畫面放不下更多欄。"); return null; }
      const prem = [];
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].length > 30) { bad(inP, `前提 P${i + 1} 太長（最多 30 個字元）。`); return null; }
        const e = parseOne(parts[i], inP, `前提 P${i + 1} `);
        if (!e) return null;
        prem.push(e);
      }
      const cs = inC.value.trim();
      if (!cs) { bad(inC, "請輸入結論，例如 <code>~p</code>。前提可以留空（等於檢查結論是不是恆真式）。"); return null; }
      if (cs.length > 30) { bad(inC, "結論太長（最多 30 個字元）。"); return null; }
      const concl = parseOne(cs, inC, "結論");
      if (!concl) return null;
      return { prem, concl };
    }
    function go(mode) {
      lastMode = mode;
      const a = read();
      if (!a) return;
      if (mode === "table") {
        const f = runTable(a.prem, a.concl);
        return player.load(f);
      }
      const key = keyOf(a.prem, a.concl);
      const P = PRESETS.find((x) => x.steps && keyOf(x.prem.map(parse), parse(x.concl)) === key);
      if (mode === "chain" && P) return player.load(runChain(P));
      let f;
      try {
        f = runResolution(a.prem, a.concl, mode === "chain" ? "這組前提沒有預先寫好的推導，改用 resolution 自動推導。" : "");
      } catch (e) {
        if (!e || !e.big) throw e;
        f = null;
      }
      if (!f) return bad(inP, "化成 CNF 之後子句太多，畫面放不下。請把式子拆短一點，或改用「真值表檢查」。");
      player.load(f);
    }
    ui.button(player, "真值表檢查", () => go("table"));
    ui.button(player, "推論鏈", () => go("chain"));
    ui.button(player, "自動 Resolution", () => go("res"));
    PRESETS.forEach((P) => ui.button(player, P.name, () => {
      inP.value = P.prem.join(", "); inC.value = P.concl;
      go(lastMode === "table" ? "table" : P.steps ? "chain" : "res");
    }, "ghost"));
    [inP, inC].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go(lastMode)));

    const demo = runTable(["p -> q", "q -> r", "~r"].map(parse), parse("~p"));
    demo[0].caption = iconHTML("play") + " 按播放看示範：前提 p → q、q → r、¬r，結論 ¬p。真值表模式逐列計算，前提全真的列標藍，看結論是否也為 T。按「推論鏈」看同一題用 Hypothetical Syllogism 和 Modus Tollens 一步步推出來；下方按鈕是內建例題（含兩個常見謬誤）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h) => ({ id, label, shape: "box", x, y, w, h: h || 32, state: st || "default" });

  // 圖 1：有效 vs 健全
  figure("proof-methods-valid-sound", () => {
    const nodes = [
      box("h1", "形式有效（valid）", 270, 30, 260, "muted", 30), box("h2", "形式無效（invalid）", 560, 30, 260, "muted", 30),
      box("v1", "前提全真", 70, 100, 110, "muted", 30), box("v2", "有前提為假", 70, 210, 110, "muted", 30),
      box("a", "健全（sound）", 270, 88, 260, "found", 36), box("b", "有效但不健全", 270, 198, 260, "compare", 36),
      box("c", "無效", 560, 88, 260, "removed", 36), box("d", "無效", 560, 198, 260, "removed", 36),
    ];
    const labels = [
      { id: "a2", x: 270, y: 128, text: "結論一定為真" },
      { id: "b2", x: 270, y: 238, text: "結論可能真也可能假" },
      { id: "c2", x: 560, y: 128, text: "結論碰巧真，也不算證明" },
      { id: "d2", x: 560, y: 238, text: "什麼都保證不了" },
      { id: "n1", x: 360, y: 280, text: "有效只看形式：前提全真時，結論不可能為假", cls: "strong" },
    ];
    return { width: 720, height: 300, nodes, labels, edges: [] };
  });

  // 圖 2：Modus Ponens 與兩種謬誤的真值表比較
  figure("proof-methods-mp-fallacy", () => {
    const rowsV = [[1, 1], [1, 0], [0, 1], [0, 0]];
    const heads = ["p", "q", "p → q", "MP：p→q, p ∴ q", "肯定後件：p→q, q ∴ p", "否定前件：p→q, ¬p ∴ ¬q"];
    const Wd = [40, 40, 70, 180, 210, 226];
    let x = 14;
    const xs = Wd.map((w) => { const c = x + w / 2; x += w + 8; return c; });
    const nodes = [];
    heads.forEach((h, j) => nodes.push(box("h" + j, h, xs[j], 30, Wd[j], j < 3 ? "muted" : "default", 30)));
    const args = [
      (p, q) => [p && (!p || q), q],     // 前提全真？結論
      (p, q) => [q && (!p || q), p],
      (p, q) => [!p && (!p || q), !q],
    ];
    rowsV.forEach(([p, q], i) => {
      const y = 76 + i * 40;
      [p, q, !p || q].forEach((v, j) => nodes.push(box(`c${i}_${j}`, v ? "T" : "F", xs[j], y, Wd[j], "default", 30)));
      args.forEach((fn, k) => {
        const [all, c] = fn(!!p, !!q);
        nodes.push(box(`a${i}_${k}`, !all ? "前提有 F，略過" : c ? "前提全真，結論 T" : "前提全真，結論 F", xs[3 + k], y, Wd[3 + k], !all ? "muted" : c ? "found" : "removed", 30));
      });
    });
    const labels = [
      { id: "l1", x: xs[3], y: 252, text: "沒有反例：有效", cls: "ok" },
      { id: "l2", x: xs[4], y: 252, text: "第 3 列是反例：無效", cls: "warn" },
      { id: "l3", x: xs[5], y: 252, text: "第 3 列是反例：無效", cls: "warn" },
    ];
    return { width: 830, height: 272, nodes, labels, edges: [] };
  });

  // 圖 3：resolution 反駁樹
  figure("proof-methods-resolution-tree", () => {
    const nodes = [
      box("c1", "¬p ∨ q", 80, 40, 100, "default"), box("c4", "p", 210, 40, 70, "active"),
      box("c2", "¬q ∨ r", 340, 40, 100, "default"), box("c3", "¬r", 470, 40, 70, "default"),
      box("q", "q", 145, 140, 70, "new"), box("nq", "¬q", 405, 140, 70, "new"),
      box("e", "□", 275, 240, 70, "found"),
    ];
    const edges = [["c1", "q"], ["c4", "q"], ["c2", "nq"], ["c3", "nq"], ["q", "e"], ["nq", "e"]].map(([f, t]) => ({ from: f, to: t, directed: true }));
    const labels = [
      { id: "t1", x: 145, y: 92, text: "消去 p" }, { id: "t2", x: 405, y: 92, text: "消去 r" },
      { id: "t3", x: 275, y: 192, text: "消去 q" },
      { id: "s1", x: 210, y: 12, text: "¬結論", cls: "title" },
      { id: "s2", x: 560, y: 140, text: "前提：p→q、q→r、¬r", anchor: "start" },
      { id: "s3", x: 560, y: 166, text: "結論：¬p", anchor: "start" },
      { id: "s4", x: 560, y: 240, text: "推出空子句：矛盾", cls: "ok", anchor: "start" },
    ];
    return { width: 760, height: 270, nodes, edges, labels };
  });

  // 圖 4：依命題的形式選證明方法
  figure("proof-methods-strategy", () => {
    const L = 150, R = 520;
    const forms = [["f1", "p → q", 75], ["f2", "¬p 或「p 不可能」", 150], ["f3", "∃x P(x)", 215], ["f4", "∀x P(x) 為假", 280], ["f5", "p ↔ q", 345]];
    const meths = [["m1", "直接證明：設 p，推出 q", 20], ["m2", "對偶法：設 ¬q，推出 ¬p", 75], ["m3", "反證法：設 p ∧ ¬q，推出矛盾", 130],
      ["m4", "構造或非構造存在證明", 215], ["m5", "舉一個反例", 280], ["m6", "證 p → q 與 q → p", 345]];
    const nodes = forms.map(([id, t, y]) => box(id, t, L, y + 12, 200, "compare", 34))
      .concat(meths.map(([id, t, y]) => box(id, t, R, y + 12, 300, "default", 34)));
    const edges = [["f1", "m1"], ["f1", "m2"], ["f1", "m3"], ["f2", "m3"], ["f3", "m4"], ["f4", "m5"], ["f5", "m6"]].map(([f, t]) => ({ from: f, to: t, directed: true }));
    const labels = [{ id: "t1", x: L, y: 400, text: "要證的形式", cls: "title" }, { id: "t2", x: R, y: 400, text: "常用方法", cls: "title" }];
    return { width: 700, height: 418, nodes, edges, labels };
  });

  // 圖 5：√2^√2 的非構造性存在證明
  figure("proof-methods-sqrt2-cases", () => {
    const nodes = [
      box("q", "√2^√2 是有理數嗎？", 330, 36, 220, "compare", 36),
      box("y", "是：取 a = b = √2", 150, 130, 230, "found", 36),
      box("n", "否：取 a = √2^√2、b = √2", 510, 130, 270, "found", 36),
      box("y2", "a^b = √2^√2 有理", 150, 210, 230, "default", 32),
      box("n2", "a^b = √2^2 = 2 有理", 510, 210, 270, "default", 32),
    ];
    const edges = [["q", "y"], ["q", "n"], ["y", "y2"], ["n", "n2"]].map(([f, t]) => ({ from: f, to: t, directed: true }));
    const labels = [{ id: "c", x: 330, y: 268, text: "兩種情況都找到無理數 a、b 使 a^b 有理，但不知道是哪一種", cls: "strong" }];
    return { width: 680, height: 290, nodes, edges, labels };
  });
})();
