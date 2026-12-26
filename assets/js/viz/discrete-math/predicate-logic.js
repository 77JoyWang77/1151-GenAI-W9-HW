/* =====================================================================
   Predicates and Quantifiers（述詞與量詞）主題的視覺化
   - quantifier-eval : 有限論域上逐一代值，判斷 ∀ / ∃ / ∃! / 巢狀量詞的真假，找出反例或見證
   - negation-push   : 把 ¬ 一步一步推進量詞與連接詞裡面
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/predicate-logic.c 原封不動取出
  const CODE = {
    "quant1": [
      "int quant1(int q, Pred1 P, int *wit) {",
      "  for (int i = 0; i < n; i++) {",
      "    int v = P(D[i]);",
      "    if (q == ALL && !v) { *wit = D[i]; return 0; }   /* ∀：一個反例就為假 */",
      "    if (q == SOME && v) { *wit = D[i]; return 1; }   /* ∃：一個見證就為真 */",
      "  }",
      "  return q == ALL;             /* 跑完：∀ 沒有反例為真，∃ 沒有見證為假 */",
      "}"
    ],
    "unique": [
      "int existsUnique(Pred1 P, int *wit) {",
      "  int cnt = 0;",
      "  for (int i = 0; i < n; i++)",
      "    if (P(D[i]) && ++cnt == 1) *wit = D[i];   /* 記下第一個 */",
      "  return cnt == 1;             /* 0 個或 2 個以上都為假 */",
      "}"
    ],
    "inner": [
      "int inner(int q, Pred2 Q, int u, int yFirst, int *wit) {",
      "  for (int j = 0; j < n; j++) {",
      "    int v = yFirst ? Q(D[j], u) : Q(u, D[j]);",
      "    if (q == ALL && !v) { *wit = D[j]; return 0; }",
      "    if (q == SOME && v) { *wit = D[j]; return 1; }",
      "  }",
      "  return q == ALL;",
      "}"
    ],
    "quant2": [
      "int quant2(int qo, int qi, Pred2 Q, int yFirst, int *wo, int *wi) {",
      "  for (int i = 0; i < n; i++) {",
      "    int v = inner(qi, Q, D[i], yFirst, wi);   /* 固定外層變數 = D[i] */",
      "    if (qo == ALL && !v) { *wo = D[i]; return 0; }",
      "    if (qo == SOME && v) { *wo = D[i]; return 1; }",
      "  }",
      "  return qo == ALL;",
      "}"
    ],
    "neg": [
      "int neg(int k) {",
      "  Fm f = fm[k];",
      "  switch (f.op) {",
      "  case FORALL: return mkf(EXISTS, f.v, neg(f.l), -1);   /* ¬∀x φ ≡ ∃x ¬φ */",
      "  case EXISTS: return mkf(FORALL, f.v, neg(f.l), -1);   /* ¬∃x φ ≡ ∀x ¬φ */",
      "  case AND:    return mkf(OR, 0, neg(f.l), neg(f.r));   /* De Morgan */",
      "  case OR:     return mkf(AND, 0, neg(f.l), neg(f.r));  /* De Morgan */",
      "  case IMP:    return mkf(AND, 0, f.l, neg(f.r));       /* ¬(p → q) ≡ p ∧ ¬q */",
      "  case NOT:    return f.l;                              /* ¬¬φ ≡ φ */",
      "  case ATOM:   return mkf(NOT, 0, k, -1);               /* 推到底了 */",
      "  }",
      "  return -1;",
      "}"
    ]
  };
  const CODE_NEST = CODE.inner.concat([""], CODE.quant2);
  const ln = (code, s) => code.findIndex((l) => l.includes(s)) + 1;
  const TF = (b) => (b ? "T" : "F");
  const par = (v) => (v < 0 ? `(${v})` : String(v));

  // ---------------------------------------------------------------
  // 述詞選單
  // ---------------------------------------------------------------
  const P1 = {
    even: { text: "x 是偶數", f: (x) => x % 2 === 0, show: (x) => `${x} 是偶數` },
    pos: { text: "x > 0", f: (x) => x > 0, show: (x) => `${x} > 0` },
    sq: { text: "x² = x", f: (x) => x * x === x, show: (x) => `${par(x)}² = ${x * x}，${x * x === x ? "等於" : "不等於"} ${x}` },
    prime: { text: "x 是質數", f: (x) => { if (x < 2) return false; for (let d = 2; d * d <= x; d++) if (x % d === 0) return false; return true; }, show: (x) => `${x} 是質數` },
    lt3: { text: "x < 3", f: (x) => x < 3, show: (x) => `${x} < 3` },
  };
  const P2 = {
    le: { text: "x ≤ y", f: (x, y) => x <= y, show: (x, y) => `${x} ≤ ${y}` },
    lt: { text: "x < y", f: (x, y) => x < y, show: (x, y) => `${x} < ${y}` },
    sed: { text: "x + y = x − y", f: (x, y) => x + y === x - y, show: (x, y) => `${x} + ${par(y)} = ${x + y}，${x} − ${par(y)} = ${x - y}` },
    sz: { text: "x + y = 0", f: (x, y) => x + y === 0, show: (x, y) => `${x} + ${par(y)} = ${x + y}` },
    eq: { text: "x = y", f: (x, y) => x === y, show: (x, y) => `${x} = ${y}` },
  };
  // 式子選單：q = 量詞序列；outer = 外層變數名稱
  const FORMS = {
    A: { text: "∀x P(x)", q: ["A"] },
    E: { text: "∃x P(x)", q: ["E"] },
    U: { text: "∃!x P(x)", q: ["U"] },
    AA: { text: "∀x∀y Q(x, y)", q: ["A", "A"], outer: "x" },
    AE: { text: "∀x∃y Q(x, y)", q: ["A", "E"], outer: "x" },
    EA: { text: "∃x∀y Q(x, y)", q: ["E", "A"], outer: "x" },
    EE: { text: "∃x∃y Q(x, y)", q: ["E", "E"], outer: "x" },
    yAE: { text: "∀y∃x Q(x, y)", q: ["A", "E"], outer: "y" },
    yEA: { text: "∃y∀x Q(x, y)", q: ["E", "A"], outer: "y" },
  };
  const QS = { A: "∀", E: "∃", U: "∃!" };

  function select(player, items, value, label) {
    const el = document.createElement("select");
    el.className = "vinput";
    el.setAttribute("aria-label", label);
    items.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; el.appendChild(o); });
    el.value = value;
    player.toolbar.appendChild(el);
    return el;
  }

  // =================================================================
  // 動畫 1：逐一代值
  // =================================================================
  register("quantifier-eval", function (root) {
    const W = 640;
    const player = new Player(root, {
      title: "Quantifier Evaluation 量詞逐一代值", wide: true,
      width: W, height: 300, code: CODE.quant1,
      legend: [["compare", "正在代值"], ["visited", "算過，為 T"], ["found", "見證／成立"], ["removed", "反例／不成立"], ["ghost", "短路，不用算"]],
    });

    // ---------- 單一量詞 ----------
    function runOne(fk, pk, dom) {
      const form = FORMS[fk], P = P1[pk], q = form.q[0];
      const code = q === "U" ? CODE.unique : CODE.quant1;
      player.setCode(code);
      player.resize(W, 300);
      const n = dom.length, step = Math.min(84, 520 / n), x0 = 130 + step / 2;
      const X = (i) => x0 + i * step, bw = Math.min(64, step - 10);
      const val = new Array(n).fill(null), st = new Array(n).fill(null);
      const head = `${form.text}，P(x)：${P.text}`, domTxt = `論域 D = {${dom.join(", ")}}`;
      function frame(caption, line, opt = {}) {
        const nodes = [], labels = [], pointers = [];
        labels.push({ id: "t1", x: 16, y: 22, text: head, cls: "strong", anchor: "start" });
        labels.push({ id: "t2", x: 16, y: 48, text: domTxt, anchor: "start" });
        labels.push({ id: "hx", x: 110, y: 110, text: "x", cls: "strong", anchor: "end" });
        labels.push({ id: "hp", x: 110, y: 170, text: "P(x)", cls: "strong", anchor: "end" });
        dom.forEach((v, i) => {
          nodes.push({ id: "x" + i, label: String(v), shape: "box", x: X(i), y: 110, w: bw, h: 36, state: opt.cur === i ? "compare" : "muted" });
          nodes.push({ id: "p" + i, label: val[i] === null ? "" : TF(val[i]), shape: "box", x: X(i), y: 170, w: bw, h: 36,
            state: st[i] || (val[i] === null ? "ghost" : val[i] ? "visited" : "default") });
        });
        if (opt.cur !== undefined) pointers.push({ id: "ptr", label: "i", target: "x" + opt.cur, dir: "up" });
        if (opt.count !== undefined) labels.push({ id: "cnt", x: 16, y: 225, text: `目前 P(x) 為真的個數 cnt = ${opt.count}`, anchor: "start" });
        if (opt.info) labels.push({ id: "info", x: W / 2, y: 262, text: opt.info, cls: opt.infoCls || "strong", anchor: "middle" });
        return { nodes, labels, pointers, edges: [], caption, line };
      }
      const r = new Recorder();
      const L = q === "U"
        ? { loop: ln(code, "for (int i = 0"), test: ln(code, "if (P(D[i])"), ret: ln(code, "return cnt == 1") }
        : { loop: ln(code, "for (int i = 0"), test: ln(code, "int v = P(D[i])"), all: ln(code, "if (q == ALL"), some: ln(code, "if (q == SOME"), ret: ln(code, "return q == ALL") };
      const intro = {
        A: `∀x P(x)：論域裡<b>每一個</b> x 都要讓 P(x) 為真。逐一代值，只要碰到<b>一個反例</b>就可以停下來說「假」。`,
        E: `∃x P(x)：論域裡<b>至少一個</b> x 讓 P(x) 為真。逐一代值，只要碰到<b>一個見證</b>就可以停下來說「真」。`,
        U: `∃!x P(x)：<b>恰好一個</b> x 讓 P(x) 為真。要數完整個論域：0 個或 2 個以上都為假。`,
      }[q];
      r.push(frame(intro + `論域有 ${n} 個元素。`, L.loop, q === "U" ? { count: 0 } : {}));
      let cnt = 0, first = null;
      for (let i = 0; i < n; i++) {
        const v = !!P.f(dom[i]);
        val[i] = v;
        const why = `P(${dom[i]})：${esc(P.show(dom[i]))} → <b>${TF(v)}</b>`;
        if (q === "U") {
          if (v) { cnt++; if (cnt === 1) first = i; }
          st[i] = v ? (cnt === 1 ? "found" : "removed") : null;
          const more = v ? (cnt === 1 ? "，第一個為真的，記下來當候選。" : `，已經是第 ${cnt} 個為真的了，「唯一」不成立（C 程式仍然數完）。`) : "。";
          r.push(frame(`x = ${dom[i]}：${why}${more}`, L.test, { cur: i, count: cnt }));
          continue;
        }
        if (q === "A" && !v) {
          st[i] = "removed";
          r.push(frame(`x = ${dom[i]}：${why}。找到<b>反例</b> x = ${dom[i]}，∀x P(x) 為假，後面不用再看。`, L.all, { cur: i, info: `∀x P(x) 為假，反例 x = ${dom[i]}`, infoCls: "warn" }));
          r.push(frame(`結論：∀x P(x) 為<b>假</b>。要推翻「全部」只需要<b>一個</b>反例；灰色虛線格是短路後不用算的值。`, L.all, { info: `∀x P(x) 為假，反例 x = ${dom[i]}`, infoCls: "warn" }));
          return r.frames;
        }
        if (q === "E" && v) {
          st[i] = "found";
          r.push(frame(`x = ${dom[i]}：${why}。找到<b>見證</b> x = ${dom[i]}，∃x P(x) 為真，後面不用再看。`, L.some, { cur: i, info: `∃x P(x) 為真，見證 x = ${dom[i]}`, infoCls: "ok" }));
          r.push(frame(`結論：∃x P(x) 為<b>真</b>。要證明「存在」只需要<b>一個</b>例子；灰色虛線格是短路後不用算的值。`, L.some, { info: `∃x P(x) 為真，見證 x = ${dom[i]}`, infoCls: "ok" }));
          return r.frames;
        }
        r.push(frame(`x = ${dom[i]}：${why}。${q === "A" ? "不是反例，繼續檢查下一個。" : "不是見證，繼續找下一個。"}`, L.test, { cur: i }));
      }
      if (q === "U") {
        const ok = cnt === 1;
        const info = ok ? `∃!x P(x) 為真，唯一的 x = ${dom[first]}` : `∃!x P(x) 為假，有 ${cnt} 個 x 使 P(x) 為真`;
        const why = ok ? `恰好 1 個（x = ${dom[first]}），所以 ∃!x P(x) 為<b>真</b>。` : cnt === 0 ? `一個都沒有，連 ∃x P(x) 都不成立，∃! 當然為<b>假</b>。` : `有 ${cnt} 個（紅色是第 2 個以後），∃x P(x) 雖然為真，但 ∃!x P(x) 為<b>假</b>。`;
        r.push(frame(`數完整個論域：cnt = ${cnt}。${why}`, L.ret, { count: cnt, info, infoCls: ok ? "ok" : "warn" }));
      } else if (q === "A") {
        dom.forEach((_, i) => (st[i] = "found"));
        r.push(frame(`${n} 個 x 全部檢查完都沒有反例，所以 ∀x P(x) 為<b>真</b>。注意：∀ 要為真，非得把論域<b>全部</b>看完不可。`, L.ret, { info: "∀x P(x) 為真（沒有反例）", infoCls: "ok" }));
      } else {
        dom.forEach((_, i) => (st[i] = "removed"));
        r.push(frame(`${n} 個 x 全部找完都沒有見證，所以 ∃x P(x) 為<b>假</b>，也就是 ∀x ¬P(x) 為真。`, L.ret, { info: "∃x P(x) 為假（找不到見證）", infoCls: "warn" }));
      }
      return r.frames;
    }

    // ---------- 巢狀量詞 ----------
    function runTwo(fk, pk, dom) {
      const form = FORMS[fk], Q = P2[pk];
      const [qo, qi] = form.q, ov = form.outer, iv = ov === "x" ? "y" : "x";
      const code = CODE_NEST;
      player.setCode(code);
      const n = dom.length, cellW = 56, gap = 8, rowH = 44;
      const cx = (j) => 176 + j * (cellW + gap), cy = (i) => 120 + i * rowH;
      const resX = cx(n - 1) + cellW / 2 + 60;
      const H = cy(n - 1) + 100;
      player.resize(W, H);
      const cell = {}, cst = {}, rowRes = new Array(n).fill(null), rowSt = new Array(n).fill(null);
      const Qv = (o, i) => (ov === "x" ? Q.f(o, i) : Q.f(i, o));
      const Qs = (o, i) => (ov === "x" ? Q.show(o, i) : Q.show(i, o));
      const Qname = (o, i) => (ov === "x" ? `Q(${o}, ${i})` : `Q(${i}, ${o})`);
      const innerTxt = `${QS[qi]}${iv}`, outerTxt = `${QS[qo]}${ov}`;
      const head = `${form.text}，Q(x, y)：${Q.text}`, domTxt = `論域 D = {${dom.join(", ")}}（x、y 都在 D 裡）`;
      function frame(caption, line, opt = {}) {
        const nodes = [], labels = [], pointers = [];
        labels.push({ id: "t1", x: 16, y: 22, text: head, cls: "strong", anchor: "start" });
        labels.push({ id: "t2", x: 16, y: 48, text: domTxt, anchor: "start" });
        labels.push({ id: "corner", x: 90, y: 82, text: `${ov} ＼ ${iv}`, cls: "strong" });
        labels.push({ id: "rh", x: resX, y: 82, text: `${innerTxt} 結果`, cls: "strong" });
        dom.forEach((v, j) => nodes.push({ id: "ch" + j, label: `${iv}=${v}`, shape: "box", x: cx(j), y: 82, w: cellW, h: 30, state: opt.curJ === j ? "compare" : "muted" }));
        dom.forEach((o, i) => {
          nodes.push({ id: "rh" + i, label: `${ov}=${o}`, shape: "box", x: 90, y: cy(i), w: 70, h: 34, state: opt.curI === i ? "compare" : rowSt[i] && opt.final ? rowSt[i] : "muted" });
          dom.forEach((_, j) => {
            const k = i + "," + j, v = cell[k];
            nodes.push({ id: `c${i}_${j}`, label: v === undefined ? "" : TF(v), shape: "box", x: cx(j), y: cy(i), w: cellW, h: 34,
              state: (opt.curI === i && opt.curJ === j) ? "compare" : cst[k] || (v === undefined ? "ghost" : v ? "visited" : "default") });
          });
          nodes.push({ id: "r" + i, label: rowRes[i] === null ? "" : TF(rowRes[i]), shape: "box", x: resX, y: cy(i), w: 64, h: 34,
            state: rowSt[i] || (rowRes[i] === null ? "ghost" : "default") });
        });
        if (opt.curI !== undefined) pointers.push({ id: "pi", label: ov, target: "rh" + opt.curI, dir: "left" });
        if (opt.info) labels.push({ id: "info", x: W / 2, y: H - 30, text: opt.info, cls: opt.infoCls || "strong", anchor: "middle" });
        return { nodes, labels, pointers, edges: [], caption, line };
      }
      const L = {
        oloop: ln(code, "for (int i = 0"), call: ln(code, "int v = inner("), oall: ln(code, "if (qo == ALL"), osome: ln(code, "if (qo == SOME"), oret: ln(code, "return qo == ALL"),
        iloop: ln(code, "for (int j = 0"), ival: ln(code, "int v = yFirst"), iall: ln(code, "if (q == ALL"), isome: ln(code, "if (q == SOME"), iret: ln(code, "return q == ALL;"),
      };
      const detail = n <= 4;
      const r = new Recorder();
      const readOuter = qo === "A" ? `每一個 ${ov}` : `至少一個 ${ov}`;
      const readInner = qi === "A" ? `所有 ${iv} 都讓 Q 為真` : `找得到一個 ${iv} 讓 Q 為真`;
      let tip = "";
      if (qo !== qi) tip = qo === "A" ? `內層的 ${iv} <b>可以隨 ${ov} 改變</b>，每一列各找各的。` : `外層先固定<b>一個</b> ${ov}，這一個要對所有 ${iv} 都通用。`;
      r.push(frame(`由外往內讀：${outerTxt} ${innerTxt}「${readOuter}，都要${readInner}」。表格一列是一個 ${ov}，每一列先跑內層 ${innerTxt}，得到右邊的結果，再由外層 ${outerTxt} 判斷整句。${tip}${detail ? "" : "論域比較大，每一列一次算完。"}`, L.oloop));
      for (let i = 0; i < n; i++) {
        const o = dom[i];
        let res = qi === "A", stop = -1;
        const seenT = [];
        for (let j = 0; j < n; j++) {
          const v = !!Qv(o, dom[j]);
          cell[i + "," + j] = v;
          seenT.push(`${iv}=${dom[j]}:${TF(v)}`);
          const decide = (qi === "A" && !v) || (qi === "E" && v);
          if (decide) { res = qi === "E"; stop = j; cst[i + "," + j] = qi === "E" ? "found" : "removed"; }
          if (detail) {
            const why = `${Qname(o, dom[j])}：${esc(Qs(o, dom[j]))} → <b>${TF(v)}</b>`;
            if (decide) r.push(frame(`${ov} = ${o}，${iv} = ${dom[j]}：${why}。${qi === "E" ? `找到見證 ${iv} = ${dom[j]}，內層 ∃${iv} 成立，這一列不用再看。` : `出現反例 ${iv} = ${dom[j]}，內層 ∀${iv} 不成立，這一列不用再看。`}`, qi === "E" ? L.isome : L.iall, { curI: i, curJ: j }));
            else r.push(frame(`${ov} = ${o}，${iv} = ${dom[j]}：${why}。${qi === "E" ? "還不是見證，繼續找。" : "沒有違反，繼續檢查。"}`, L.ival, { curI: i, curJ: j }));
          }
          if (decide) break;
        }
        rowRes[i] = res;
        rowSt[i] = res ? "found" : "removed";
        const innerWhy = stop >= 0
          ? (qi === "E" ? `${iv} = ${dom[stop]} 讓 Q 為真（見證）` : `${iv} = ${dom[stop]} 讓 Q 為假（反例）`)
          : (qi === "E" ? `所有 ${iv} 都讓 Q 為假，找不到見證` : `所有 ${iv} 都讓 Q 為真`);
        const rowLine = stop >= 0 ? (qi === "E" ? L.isome : L.iall) : L.iret;
        const outerDecide = (qo === "A" && !res) || (qo === "E" && res);
        let cap = `${ov} = ${o} 這一列${detail ? "" : `（${seenT.join("、")}）`}：${innerWhy}，所以 ${innerTxt} Q 為 <b>${TF(res)}</b>。`;
        if (outerDecide) {
          cap += qo === "A" ? ` 外層 ∀${ov} 遇到不成立的列，<b>${ov} = ${o} 就是反例</b>，整句為假。` : ` 外層 ∃${ov} 找到成立的列，<b>${ov} = ${o} 就是見證</b>，整句為真。`;
          r.push(frame(cap, qo === "A" ? L.oall : L.osome, { curI: i }));
          const info = qo === "A" ? `${form.text} 為假，反例 ${ov} = ${o}` : `${form.text} 為真，見證 ${ov} = ${o}`;
          const sum = qo === "A"
            ? `結論：${form.text} 為<b>假</b>。${qi === "E" ? `當 ${ov} = ${o} 時，不管 ${iv} 取什麼都不行。` : `${ov} = ${o} 搭配 ${iv} = ${dom[stop]} 讓 Q 為假。`}`
            : `結論：${form.text} 為<b>真</b>。${qi === "A" ? `${ov} = ${o} 這一個值對所有 ${iv} 都成立（整列都是 T）。` : `${ov} = ${o}、${iv} = ${dom[stop]} 就是一組見證。`}`;
          r.push(frame(sum + " 灰色虛線格是短路後不用算的值。", qo === "A" ? L.oall : L.osome, { info, infoCls: qo === "A" ? "warn" : "ok", final: true }));
          return r.frames;
        }
        cap += qo === "A" ? ` 外層 ∀${ov} 還沒遇到反例，換下一個 ${ov}。` : ` 外層 ∃${ov} 還沒找到見證，換下一個 ${ov}。`;
        r.push(frame(cap, rowLine, { curI: i }));
      }
      const ok = qo === "A";
      const sum = ok
        ? `每一列的 ${innerTxt} 都成立，${form.text} 為<b>真</b>。${qi === "E" ? `注意每一列的見證${iv}可以不一樣，這正是 ∀${ov}∃${iv} 和 ∃${iv}∀${ov} 的差別。` : ""}`
        : `沒有任何一列的 ${innerTxt} 成立，${form.text} 為<b>假</b>。${qi === "A" ? `換句話說，找不到一個 ${ov} 對所有 ${iv} 都通用（沒有整列都是 T 的列）。` : ""}`;
      r.push(frame(sum, L.oret, { info: `${form.text} 為${ok ? "真" : "假"}`, infoCls: ok ? "ok" : "warn", final: true }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inD = ui.input(player, { placeholder: "論域，例如 1 2 3 4", value: "1 2 3 4", width: 130 });
    const selF = select(player, Object.keys(FORMS).map((k) => [k, FORMS[k].text]), "AE", "式子");
    const selP = select(player, [], "", "述詞");
    function fillPreds(keep) {
      const two = FORMS[selF.value].q.length === 2, list = two ? P2 : P1;
      const old = selP.value;
      selP.innerHTML = "";
      Object.keys(list).forEach((k) => { const o = document.createElement("option"); o.value = k; o.textContent = (two ? "Q(x, y)：" : "P(x)：") + list[k].text; selP.appendChild(o); });
      if (keep && list[keep]) selP.value = keep;
      else if (list[old]) selP.value = old;
    }
    fillPreds("lt");
    const errFrame = (msg) => ({ nodes: [], edges: [], labels: [{ id: "e", x: W / 2, y: 120, text: "輸入有誤", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null });
    function readDomain() {
      const s = inD.value.trim();
      const bad = (msg) => { inD.classList.add("is-error"); setTimeout(() => inD.classList.remove("is-error"), 700); player.resize(W, 300); player.load([errFrame(msg)], { autoplay: false }); return null; };
      if (!s) return bad("請輸入論域，例如 <code>1 2 3 4</code>（用空白或逗號分隔的整數）。");
      const parts = s.replace(/[{}]/g, " ").split(/[,，、\s]+/).filter((t) => t !== "");
      if (!parts.length) return bad("論域不能是空集合：空論域上 ∀ 一律為真、∃ 一律為假，考題通常假設論域非空。");
      const bads = parts.filter((t) => !/^-?\d+$/.test(t));
      if (bads.length) return bad(`「${esc(bads[0])}」不是整數。論域只能放 −9 到 20 的整數。`);
      const nums = parts.map(Number);
      if (nums.some((v) => v < -9 || v > 20)) return bad("每個元素要在 −9 到 20 之間，數字太大格子放不下。");
      if (new Set(nums).size !== nums.length) return bad("論域是集合，元素不能重複。");
      if (nums.length > 6) return bad(`論域最多 6 個元素（你輸入了 ${nums.length} 個），巢狀量詞要畫 n × n 的表格。`);
      return nums;
    }
    function go() {
      const dom = readDomain();
      if (!dom) return;
      const fk = selF.value;
      player.load(FORMS[fk].q.length === 2 ? runTwo(fk, selP.value, dom) : runOne(fk, selP.value, dom));
    }
    ui.button(player, "逐一代值", go);
    selF.addEventListener("change", () => fillPreds());
    inD.addEventListener("keydown", (e) => e.key === "Enter" && go());
    const PRESETS = {
      "∀ 找反例": ["1 2 3 4", "A", "even"],
      "換論域": ["2 4 6", "A", "even"],
      "∃! 恰好一個": ["0 1 2 3", "U", "sq"],
      "∀x∃y x<y": ["1 2 3 4", "AE", "lt"],
      "∃y∀x x≤y": ["1 2 3 4", "yEA", "le"],
      "x+y=x−y（考古題）": ["-2 -1 0 1 2", "yEA", "sed"],
      "∀x∃y 對、∃y∀x 錯": ["-1 0 1", "yEA", "sz"],
    };
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => {
      const [d, f, p] = PRESETS[k];
      inD.value = d; selF.value = f; fillPreds(p); go();
    }, "ghost"));

    const demo = runTwo("AE", "lt", [1, 2, 3, 4]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：論域 {1, 2, 3, 4} 上的 ∀x∃y (x < y)。每一列固定一個 x 去找比它大的 y，x = 4 那一列找不到，所以整句為假。也可以換式子、換述詞、改論域再按「逐一代值」。";
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫 2：把 ¬ 推進去
  // =================================================================
  // 語法：A x / ∀x 全稱、E x / ∃x 存在、~ ¬、& ∧、| ∨、-> →；述詞是 A、E 以外的大寫字母，可帶參數 P(x, y)
  const PREC = { imp: 1, or: 2, and: 3, not: 4, all: 4, ex: 4, atom: 5 };

  function tokenize(s) {
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === " ") { i++; continue; }
      const t0 = i;
      if (s.substr(i, 2) === "->") { toks.push({ t: "imp", pos: t0 }); i += 2; continue; }
      if (c === "→") { toks.push({ t: "imp", pos: t0 }); i++; continue; }
      if (c === "~" || c === "!" || c === "¬") { toks.push({ t: "not", pos: t0 }); i++; continue; }
      if (c === "&" || c === "∧") { toks.push({ t: "and", pos: t0 }); i++; continue; }
      if (c === "|" || c === "∨") { toks.push({ t: "or", pos: t0 }); i++; continue; }
      if (c === "(" || c === ")" || c === ",") { toks.push({ t: c, pos: t0 }); i++; continue; }
      if (c === "A" || c === "E" || c === "∀" || c === "∃") {
        let j = i + 1;
        while (s[j] === " ") j++;
        if (!/[a-z]/.test(s[j] || "")) throw { pos: j, msg: `量詞 ${c} 後面要接一個小寫變數，例如 ${c === "A" || c === "∀" ? "Ax" : "Ey"}（A、E 保留給量詞，不能當述詞名稱）` };
        toks.push({ t: c === "A" || c === "∀" ? "all" : "ex", v: s[j], pos: t0 });
        i = j + 1; continue;
      }
      if (/[A-Z]/.test(c)) { toks.push({ t: "pred", v: c, pos: t0 }); i++; continue; }
      if (/[a-z]/.test(c)) { toks.push({ t: "var", v: c, pos: t0 }); i++; continue; }
      let hint = "只能用 A x、E x（或 ∀ ∃）、~ & | ->、述詞 P(x, y) 和括號";
      if (c === "-" || c === "<") hint = "箭頭要寫成 ->（這裡不支援 ↔）";
      throw { pos: i, msg: hint };
    }
    toks.push({ t: "end", pos: s.length });
    return toks;
  }

  function parseF(s) {
    const toks = tokenize(s);
    let k = 0;
    const peek = () => toks[k];
    const fail = (msg) => { throw { pos: peek().pos, msg }; };
    function unary() {
      const t = peek();
      if (t.t === "not") { k++; return { op: "not", l: unary() }; }
      if (t.t === "all" || t.t === "ex") { k++; return { op: t.t, v: t.v, l: unary() }; }
      if (t.t === "pred") {
        k++;
        const args = [];
        if (peek().t === "(") {
          k++;
          for (;;) {
            if (peek().t !== "var") fail("述詞的參數要是小寫變數，例如 P(x, y)");
            args.push(peek().v); k++;
            if (peek().t === ",") { k++; continue; }
            if (peek().t === ")") { k++; break; }
            fail("參數之間用逗號分隔，最後要有右括號 )");
          }
        }
        return { op: "atom", v: t.v, args };
      }
      if (t.t === "(") {
        k++;
        const e = imp();
        if (peek().t !== ")") fail("少了右括號 )");
        k++;
        return e;
      }
      if (t.t === "var") fail("小寫字母只能當變數，述詞要用大寫字母，例如 P(x)");
      if (t.t === "end") fail("式子還沒結束，這裡需要述詞、量詞或左括號");
      fail("這裡需要述詞、量詞、~ 或左括號（運算子兩邊都要有東西）");
    }
    const level = (op, next) => function () {
      let e = next();
      while (peek().t === op) { k++; e = { op, l: e, r: next() }; }
      return e;
    };
    const and = level("and", unary), or = level("or", and);
    function imp() {
      const e = or();
      if (peek().t === "imp") { k++; return { op: "imp", l: e, r: imp() }; }
      return e;
    }
    const e = imp();
    if (peek().t !== "end") fail(peek().t === ")" ? "多了一個右括號 )" : "這裡多出了一個符號（兩個式子之間少了運算子？）");
    return e;
  }

  // 依優先順序只加必要的括號；mark = 要框起來的子式（用 ⟦ ⟧ 標出目前要改寫的地方）
  function showF(e, mark) {
    let s;
    if (e.op === "atom") s = e.v + (e.args.length ? "(" + e.args.join(", ") + ")" : "");
    else if (e.op === "not" || e.op === "all" || e.op === "ex") {
      const pre = e.op === "not" ? "¬" : (e.op === "all" ? "∀" : "∃") + e.v;
      const c = showF(e.l, mark);
      const needP = PREC[e.l.op] < PREC.not;
      // 量詞後面接的不是另一個量詞時空一格（∀x∃y P(x, y)、∃x ¬P(x)），比較好讀
      const sp = e.op !== "not" && e.l.op !== "all" && e.l.op !== "ex" ? " " : "";
      s = pre + sp + (needP ? "(" + c + ")" : c);
    } else {
      const sym = { and: " ∧ ", or: " ∨ ", imp: " → " }[e.op];
      const p = PREC[e.op], pl = PREC[e.l.op], pr = PREC[e.r.op];
      const lp = pl < p || (pl === p && e.op === "imp"), rp = pr < p || (pr === p && e.op !== "imp");
      const L = showF(e.l, mark), R = showF(e.r, mark);
      s = (lp ? "(" + L + ")" : L) + sym + (rp ? "(" + R + ")" : R);
    }
    return e === mark ? "⟦" + s + "⟧" : s;
  }

  // 找出第一個（前序）可以改寫的 ¬：它的子式不是述詞
  function findRedex(e, parent, key) {
    if (!e) return null;
    if (e.op === "not" && e.l.op !== "atom") return { node: e, parent, key };
    if (e.op === "atom") return null;
    return findRedex(e.l, e, "l") || findRedex(e.r, e, "r");
  }
  const clone = (e) => JSON.parse(JSON.stringify(e));

  register("negation-push", function (root) {
    const W = 840;
    const player = new Player(root, {
      title: "Negation Push 把否定推進去", wide: true,
      width: W, height: 300, code: CODE.neg,
      legend: [["compare", "這一步改寫後的式子"], ["visited", "前面的步驟"], ["found", "完成：¬ 只在述詞前"]],
    });
    const RULE = {
      all: { name: "¬∀x φ ≡ ∃x ¬φ", line: "case FORALL:", why: (e) => `¬ 碰到 ∀${e.v}：「不是每個 ${e.v} 都…」＝「有某個 ${e.v} 不…」，∀ 換成 ∃，¬ 往裡面走。` },
      ex: { name: "¬∃x φ ≡ ∀x ¬φ", line: "case EXISTS:", why: (e) => `¬ 碰到 ∃${e.v}：「不存在 ${e.v} 使…」＝「每個 ${e.v} 都不…」，∃ 換成 ∀，¬ 往裡面走。` },
      and: { name: "De Morgan：¬(p ∧ q) ≡ ¬p ∨ ¬q", line: "case AND:", why: () => "¬ 碰到 ∧：De Morgan，兩邊各加 ¬，∧ 換成 ∨。" },
      or: { name: "De Morgan：¬(p ∨ q) ≡ ¬p ∧ ¬q", line: "case OR:", why: () => "¬ 碰到 ∨：De Morgan，兩邊各加 ¬，∨ 換成 ∧。" },
      imp: { name: "¬(p → q) ≡ p ∧ ¬q", line: "case IMP:", why: () => "¬ 碰到 →：p → q 只在「p 真、q 假」時為假，所以它的否定是 p ∧ ¬q。前件 p <b>不加</b> ¬，→ 變成 ∧。" },
      not: { name: "雙重否定：¬¬φ ≡ φ", line: "case NOT:", why: () => "兩個 ¬ 相消。" },
    };
    const LINE_H = 46, TOP = 70;
    function run(f) {
      let cur = { op: "not", l: clone(f) };
      const hist = [{ text: showF(cur), rule: "要否定的式子" }];
      const r = new Recorder();
      const code = CODE.neg;
      function frame(caption, line, opt = {}) {
        const H = TOP + hist.length * LINE_H + 70;
        const nodes = [], labels = [];
        labels.push({ id: "h", x: 16, y: 26, text: `目標：把 ¬ 一路推到述詞前面（共 ${opt.total ?? "?"} 步）`, cls: "strong", anchor: "start" });
        hist.forEach((h, i) => {
          const last = i === hist.length - 1;
          nodes.push({ id: "f" + i, label: h.text, shape: "box", x: 320, y: TOP + i * LINE_H, w: Math.max(200, Math.min(520, h.text.length * 9.6 + 24)), h: 34,
            state: last ? (opt.done ? "found" : i === 0 ? "default" : "compare") : "visited" });
          labels.push({ id: "n" + i, x: 14, y: TOP + i * LINE_H, text: i === 0 ? "原式" : `(${i})`, anchor: "start" });
          labels.push({ id: "r" + i, x: 596, y: TOP + i * LINE_H, text: h.rule, anchor: "start" });
        });
        if (opt.info) labels.push({ id: "info", x: W / 2, y: H - 28, text: opt.info, cls: "ok", anchor: "middle" });
        return { nodes, labels, edges: [], caption, line };
      }
      // 先算總步數
      let total = 0;
      let maxLen = showF(cur).length;
      { let t = clone(cur), red; while ((red = findRedex(t)) && total < 30) { total++; maxLen = Math.max(maxLen, showF(t, red.node).length); t = apply(t, red); maxLen = Math.max(maxLen, showF(t).length); } }
      if (total > 9) return "steps";
      if (maxLen > 52) return "long";
      const H = TOP + (total + 1) * LINE_H + 70;
      player.resize(W, H);
      const fr0 = frame(`要否定的式子：¬(${esc(showF(f))})。規則只有一條原則：<b>¬ 每穿過一個量詞，∀、∃ 互換；穿過連接詞就用 De Morgan 或 ¬(p → q) ≡ p ∧ ¬q</b>。每一步都改寫最外面那個 ¬（框起來的地方）。`, ln(code, "switch (f.op)"), { total });
      r.push(fr0);
      let step = 0;
      for (;;) {
        const red = findRedex(cur);
        if (!red) break;
        step++;
        const kind = red.node.l.op, rule = RULE[kind];
        // 先標出要改寫的地方
        hist[hist.length - 1].text = showF(cur, red.node);
        r.push(frame(`第 ${step} 步：最外面還沒推到底的 ¬ 在框起來的 ⟦ ⟧ 這裡，它後面是${{ all: "全稱量詞 ∀", ex: "存在量詞 ∃", and: "∧", or: "∨", imp: "→", not: "另一個 ¬" }[kind]}。`, ln(code, rule.line), { total }));
        hist[hist.length - 1].text = showF(cur);
        cur = apply(cur, red);
        hist.push({ text: showF(cur), rule: rule.name });
        r.push(frame(`第 ${step} 步：${rule.why(red.node.l)}`, ln(code, rule.line), { total }));
      }
      r.push(frame(`¬ 只剩下直接放在述詞前面的，推完了。結果：<b>${esc(showF(cur))}</b>。檢查法：量詞的<b>順序和變數不變</b>，只是 ∀、∃ 互換；→ 不見了，變成 ∧ 和 ¬。`, ln(code, "case ATOM:"), { total, done: true, info: "完成：" + showF(cur) }));
      return r.frames;
    }
    function apply(t, red) {
      const e = red.node.l;
      let rep;
      switch (e.op) {
        case "all": rep = { op: "ex", v: e.v, l: { op: "not", l: e.l } }; break;
        case "ex": rep = { op: "all", v: e.v, l: { op: "not", l: e.l } }; break;
        case "and": rep = { op: "or", l: { op: "not", l: e.l }, r: { op: "not", l: e.r } }; break;
        case "or": rep = { op: "and", l: { op: "not", l: e.l }, r: { op: "not", l: e.r } }; break;
        case "imp": rep = { op: "and", l: e.l, r: { op: "not", l: e.r } }; break;
        case "not": rep = e.l; break;
      }
      if (!red.parent) return rep;
      red.parent[red.key] = rep;
      return t;
    }

    const inF = ui.input(player, { placeholder: "例如 Ax (P(x) -> Q(x))", value: "Ax Ey (P(x, y) -> Q(y))", width: 220 });
    const errFrame = (msg) => ({ nodes: [], edges: [], labels: [{ id: "e", x: W / 2, y: 120, text: "輸入有誤", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null });
    const bad = (msg) => { inF.classList.add("is-error"); setTimeout(() => inF.classList.remove("is-error"), 700); player.resize(W, 300); player.load([errFrame(msg)], { autoplay: false }); };
    function go() {
      const s = inF.value.trim();
      if (!s) return bad("請輸入一個式子，例如 <code>Ax (P(x) -&gt; Q(x))</code>。");
      if (s.length > 50) return bad("式子太長（最多 50 個字元），畫面放不下。");
      let f;
      try { f = parseF(s); }
      catch (e) {
        if (!e || e.pos === undefined) throw e;
        const where = e.pos >= s.length ? "結尾" : `第 ${e.pos + 1} 個字元`;
        const shown = esc(s.slice(0, e.pos)) + "<b>" + (e.pos < s.length ? esc(s[e.pos]) : "（結尾）") + "</b>" + esc(s.slice(e.pos + 1));
        return bad(`${where}有問題：${esc(e.msg)}。<br><code>${shown}</code>`);
      }
      const fr = run(f);
      if (fr === "steps") return bad("步驟太多（超過 9 步），畫面放不下。請把式子拆短一點。");
      if (fr === "long") return bad("推的過程中式子會變得太長（超過 52 個符號），畫面放不下。請把式子拆短一點。");
      player.load(fr);
    }
    ui.button(player, "求否定", go);
    inF.addEventListener("keydown", (e) => e.key === "Enter" && go());
    const PRESETS = {
      "所有 S 都 L": "Ax (S(x) -> L(x))",
      "∃x∀y": "Ex Ay L(x, y)",
      "沒有人…": "~Ex (S(x) & C(x))",
      "極限定義": "Ae (P(e) -> Ed (P(d) & Ax (C(x, d) -> F(x, e))))",
      "巢狀＋∨": "Ax (P(x) | Ey (Q(y) & ~R(x, y)))",
    };
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inF.value = PRESETS[k]; go(); }, "ghost"));

    const demo = run(parseF("Ax Ey (P(x, y) -> Q(y))"));
    demo[0].caption = iconHTML("play") + " 按播放看示範：求 ¬∀x∃y (P(x, y) → Q(y))。¬ 每次往裡面走一層：穿過 ∀ 變 ∃、穿過 ∃ 變 ∀，碰到 → 變成 ∧ 加 ¬。可以輸入自己的式子（A x 代表 ∀x、E x 代表 ∃x、~ & | -> 代表 ¬ ∧ ∨ →）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h) => ({ id, label, shape: "box", x, y, w, h: h || 34, state: st || "default" });

  // 圖 1：同一個述詞換論域，∀ 的真假跟著變
  figure("predicate-logic-domain", () => {
    const nodes = [], labels = [];
    const panel = (pre, x0, dom, title) => {
      labels.push({ id: pre + "t", x: x0, y: 22, text: title, cls: "strong", anchor: "start" });
      labels.push({ id: pre + "hx", x: x0 + 34, y: 70, text: "x", cls: "strong", anchor: "end" });
      labels.push({ id: pre + "hp", x: x0 + 34, y: 120, text: "P(x)", cls: "strong", anchor: "end" });
      let firstF = -1, firstT = -1;
      dom.forEach((v, i) => {
        const e = v % 2 === 0;
        if (!e && firstF < 0) firstF = i;
        if (e && firstT < 0) firstT = i;
      });
      dom.forEach((v, i) => {
        const x = x0 + 70 + i * 62, e = v % 2 === 0;
        nodes.push(box(pre + "x" + i, String(v), x, 70, 50, "muted"));
        nodes.push(box(pre + "p" + i, e ? "T" : "F", x, 120, 50, i === firstF ? "removed" : i === firstT ? "found" : e ? "visited" : "default"));
      });
      return firstF;
    };
    const f1 = panel("a", 20, [1, 2, 3, 4], "(a) 論域 {1, 2, 3, 4}");
    const f2 = panel("b", 350, [2, 4, 6, 8], "(b) 論域 {2, 4, 6, 8}");
    labels.push({ id: "a1", x: 20, y: 168, text: `∀x P(x)：假（反例 x = ${[1, 2, 3, 4][f1]}）`, cls: "warn", anchor: "start" });
    labels.push({ id: "a2", x: 20, y: 194, text: "∃x P(x)：真（見證 x = 2）", cls: "ok", anchor: "start" });
    labels.push({ id: "b1", x: 350, y: 168, text: f2 < 0 ? "∀x P(x)：真（沒有反例）" : "", cls: "ok", anchor: "start" });
    labels.push({ id: "b2", x: 350, y: 194, text: "∃x P(x)：真（見證 x = 2）", cls: "ok", anchor: "start" });
    labels.push({ id: "c", x: 330, y: 232, text: "P(x)：x 是偶數。式子一個字都沒改，只換了論域，∀x P(x) 就從假變真", anchor: "middle" });
    return { width: 660, height: 252, nodes, labels, edges: [] };
  });

  // 圖 2：∀x∃y 成立、∃y∀x 不成立
  figure("predicate-logic-nested-order", () => {
    const dom = [-1, 0, 1], nodes = [], labels = [];
    const cx = (j) => 170 + j * 70, cy = (i) => 80 + i * 46;
    labels.push({ id: "corner", x: 80, y: 34, text: "x ＼ y", cls: "strong" });
    dom.forEach((v, j) => nodes.push(box("ch" + j, "y=" + v, cx(j), 34, 60, "muted", 30)));
    dom.forEach((x, i) => {
      nodes.push(box("rh" + i, "x=" + x, 80, cy(i), 64, "muted"));
      dom.forEach((y, j) => nodes.push(box(`c${i}_${j}`, x + y === 0 ? "T" : "F", cx(j), cy(i), 60, x + y === 0 ? "found" : "default")));
      nodes.push(box("r" + i, "T", cx(3) + 20, cy(i), 60, "found"));
    });
    labels.push({ id: "rr", x: cx(3) + 20, y: 34, text: "∃y？", cls: "strong" });
    dom.forEach((_, j) => nodes.push(box("col" + j, "F", cx(j), cy(3) + 8, 60, "removed")));
    labels.push({ id: "cc", x: 80, y: cy(3) + 8, text: "∀x？", cls: "strong" });
    labels.push({ id: "l1", x: 470, y: 90, text: "∀x∃y (x + y = 0)：真", cls: "ok", anchor: "start" });
    labels.push({ id: "l2", x: 470, y: 114, text: "每一列都有 T，y = −x 跟著 x 變", anchor: "start" });
    labels.push({ id: "l3", x: 470, y: 162, text: "∃y∀x (x + y = 0)：假", cls: "warn", anchor: "start" });
    labels.push({ id: "l4", x: 470, y: 186, text: "沒有一整欄都是 T 的 y", anchor: "start" });
    labels.push({ id: "l5", x: 470, y: 230, text: "論域 {−1, 0, 1}", anchor: "start" });
    return { width: 760, height: 264, nodes, labels, edges: [] };
  });

  // 圖 3：量詞的分配律，哪些雙向、哪些只單向
  figure("predicate-logic-distribution", () => {
    const nodes = [], labels = [], edges = [];
    const rows = [
      ["∀x (P(x) ∧ Q(x))", "∀x P(x) ∧ ∀x Q(x)", "both"],
      ["∃x (P(x) ∨ Q(x))", "∃x P(x) ∨ ∃x Q(x)", "both"],
      ["∀x P(x) ∨ ∀x Q(x)", "∀x (P(x) ∨ Q(x))", "one"],
      ["∃x (P(x) ∧ Q(x))", "∃x P(x) ∧ ∃x Q(x)", "one"],
    ];
    rows.forEach(([a, b, k], i) => {
      const y = 40 + i * 62;
      nodes.push(box("a" + i, a, 150, y, 236, k === "both" ? "found" : "compare"));
      nodes.push(box("b" + i, b, 520, y, 236, k === "both" ? "found" : "default"));
      edges.push({ from: "a" + i, to: "b" + i, directed: k === "one", state: k === "both" ? "found" : "compare" });
      labels.push({ id: "m" + i, x: 335, y: y - 14, text: k === "both" ? "≡ 雙向" : "⇒ 只能左推右", cls: k === "both" ? "ok" : "warn" });
    });
    labels.push({ id: "n", x: 335, y: 286, text: "記法：∀ 配 ∧、∃ 配 ∨ 可以分配；反過來只有單向", anchor: "middle" });
    return { width: 670, height: 306, nodes, labels, edges };
  });

  // 圖 4：束縛變數與自由變數
  figure("predicate-logic-scope", () => {
    const toks = [["∀x", 52, "compare"], ["(", 22, "muted"], ["P(x)", 62, "visited"], ["∧", 30, "muted"], ["Q(x, y)", 84, "visited"], [")", 22, "muted"], ["∨", 30, "muted"], ["R(x)", 62, "active"]];
    const nodes = [], labels = [];
    let x = 40;
    const xs = toks.map(([, w]) => { const c = x + w / 2; x += w + 10; return c; });
    toks.forEach(([t, w, st], i) => nodes.push(box("t" + i, t, xs[i], 60, w, st, 36)));
    nodes.push({ id: "scope", label: "∀x 的範圍（scope）", shape: "box", x: (xs[0] - 26 + xs[5] + 11) / 2, y: 112, w: xs[5] + 11 - (xs[0] - 26), h: 28, state: "compare" });
    labels.push({ id: "b1", x: xs[2], y: 158, text: "x 束縛", cls: "ok" });
    labels.push({ id: "b2", x: xs[4] - 18, y: 158, text: "x 束縛", cls: "ok" });
    labels.push({ id: "b3", x: xs[4] + 30, y: 182, text: "y 自由", cls: "warn" });
    labels.push({ id: "b4", x: xs[7], y: 158, text: "x 自由", cls: "warn" });
    labels.push({ id: "n1", x: 600, y: 60, text: "右邊的 R(x) 在括號外，", anchor: "start" });
    labels.push({ id: "n2", x: 600, y: 84, text: "不歸 ∀x 管", anchor: "start" });
    labels.push({ id: "n3", x: 40, y: 220, text: "有自由變數（y、最右邊的 x）→ 整句還不是命題，真假要等它們被代值或量化", anchor: "start" });
    return { width: 780, height: 240, nodes, labels, edges: [] };
  });
})();
