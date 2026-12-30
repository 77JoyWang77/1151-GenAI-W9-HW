/* =====================================================================
   Divide-and-Conquer Recurrences（分治遞迴式）主題的視覺化
   - dcr-solve：輸入 f(n) = a·f(n/b) + c·n^d、初值與 n = b^k
       「逐層展開」：表格逐層列出子問題數 aⁱ、大小 n/bⁱ、該層成本，加總後和閉合式比對
       「判斷情況」：比較 a 與 b^d，畫出各層成本長條，判斷離散版 master theorem 的情況
   - 靜態圖：dcr-maxmin-tree、dcr-substitution、dcr-three-cases、dcr-sandwich
   所有數值都用 BigInt / 分數精確計算
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/build_js.py 從 code/discrete-math/divide-and-conquer-recurrences.c 原封不動取出
  const CODE = [
    "long long dcLevels(const DC *R, int k) {",
    "  long long n = ipow(R->b, k), total = 0;",
    "  for (int i = 0; i < k - R->m; i++) {                 /* 第 i 層：a^i 個大小 n/b^i 的子問題 */",
    "    long long cnt = ipow(R->a, i), size = n / ipow(R->b, i);",
    "    total += cnt * R->c * ipow(size, R->d);            /* 這一層的非遞迴成本 */",
    "  }",
    "  total += ipow(R->a, k - R->m) * R->f0;               /* 最底層：a^(k-m) 個初值 */",
    "  return total;",
    "}",
    "",
    "void dcClosed(const DC *R, Frac *A, Frac *B) {",
    "  long long r = ipow(R->b, R->d);                      /* 令 t_k = f(b^k)：t_k = a t_(k-1) + c r^k */",
    "  if (R->a != r) {                                     /* t_k = A a^k + B r^k */",
    "    *B = F(R->c * r, r - R->a);                        /* 特解 B r^k 代入：B = c r / (r − a) */",
    "    *A = fdiv(fsub(F(R->f0, 1), fmul(*B, F(ipow(r, R->m), 1))), F(ipow(R->a, R->m), 1));",
    "  } else {                                             /* a = r：t_k = (A + c k) r^k */",
    "    *B = F(R->c, 1);",
    "    *A = fsub(F(R->f0, ipow(r, R->m)), F((long long)R->c * R->m, 1));",
    "  }",
    "}",
    "",
    "int cmpMaster(int a, int b, int d) {",
    "  long long r = ipow(b, d);                            /* 每往下一層，該層成本乘上 a / b^d */",
    "  if (a < r) return -1;                                /* 遞減：樹根主導，Θ(n^d) */",
    "  if (a == r) return 0;                                /* 每層一樣：Θ(n^d log n) */",
    "  return 1;                                            /* 遞增：最底層主導，Θ(n^(log_b a)) */",
    "}"
  ];
  const ln = (s, after = 0) => CODE.findIndex((l, k) => k >= after && l.includes(s)) + 1;
  const L = {
    levFor: ln("for (int i = 0; i < k - R->m; i++)"),
    levCnt: ln("long long cnt = ipow(R->a, i), size"),
    levAdd: ln("total += cnt * R->c * ipow(size, R->d);"),
    leaf: ln("total += ipow(R->a, k - R->m) * R->f0;"),
    ret: ln("return total;"),
    head: ln("long long n = ipow(R->b, k), total = 0;"),
    cr: ln("long long r = ipow(R->b, R->d);"),
    cB: ln("*B = F(R->c * r, r - R->a);"),
    cA: ln("*A = fdiv(fsub(F(R->f0, 1)"),
    cEqB: ln("*B = F(R->c, 1);"),
    cEqA: ln("*A = fsub(F(R->f0, ipow(r, R->m))"),
    mr: ln("long long r = ipow(b, d);"),
    mLess: ln("if (a < r) return -1;"),
    mEq: ln("if (a == r) return 0;"),
    mMore: ln("return 1;", ln("if (a == r) return 0;")),
  };

  // ---------- 分數（BigInt） ----------
  const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
  function Fr(p, q = 1n) {
    p = BigInt(p); q = BigInt(q);
    if (q < 0n) { p = -p; q = -q; }
    const g = gcd(p, q) || 1n;
    return { p: p / g, q: q / g };
  }
  const fadd = (x, y) => Fr(x.p * y.q + y.p * x.q, x.q * y.q);
  const fsub = (x, y) => Fr(x.p * y.q - y.p * x.q, x.q * y.q);
  const fmul = (x, y) => Fr(x.p * y.p, x.q * y.q);
  const fdiv = (x, y) => Fr(x.p * y.q, x.q * y.p);
  const MINUS = "−";
  const istr = (v) => (v < 0n ? MINUS + (-v).toLocaleString("en-US") : v.toLocaleString("en-US"));
  const fstr = (x) => (x.q === 1n ? istr(x.p) : istr(x.p) + "/" + x.q);
  const pw = (b, e) => BigInt(b) ** BigInt(e);
  const LIMIT = 10n ** 12n;

  // ---------- 顯示用字串 ----------
  const SUPD = "⁰¹²³⁴⁵⁶⁷⁸⁹", SUBD = "₀₁₂₃₄₅₆₇₈₉";
  const sup = (n) => String(n).split("").map((ch) => SUPD[+ch]).join("");
  const sub = (n) => String(n).split("").map((ch) => SUBD[+ch]).join("");
  const npow = (d) => (d === 0 ? "1" : d === 1 ? "n" : "n" + sup(d));
  const hpow = (d) => (d === 0 ? "1" : d === 1 ? "n" : "n<sup>" + d + "</sup>");
  const gstr = (c, d) => (c === 0 ? "0" : d === 0 ? String(c) : (c === 1 ? "" : c + "·") + npow(d));
  // log_b a：能化成有理數就化簡（a = t^p、b = t^q → p/q），否則寫 log_b a
  function logInfo(a, b) {
    if (a === 1) return { exact: true, p: 0, q: 1, text: "0", val: 0 };
    for (let t = 2; t <= 9; t++) {
      const pa = powOf(a, t), pb = powOf(b, t);
      if (pa > 0 && pb > 0) {
        const g = Number(gcd(BigInt(pa), BigInt(pb)));
        const p = pa / g, q = pb / g;
        return { exact: true, p, q, text: q === 1 ? String(p) : p + "/" + q, val: p / q };
      }
    }
    return { exact: false, text: "log" + sub(b) + a, val: Math.log(a) / Math.log(b) };
  }
  function powOf(x, t) { let e = 0; while (x > 1 && x % t === 0) { x /= t; e++; } return x === 1 ? e : 0; }
  function npowLog(info) {                         // n^(log_b a)
    if (info.exact && info.q === 1) return npow(info.p);
    if (info.exact) return "n^(" + info.text + ")";
    return "n^(" + info.text + ")";
  }
  const thetaOf = (a, b, d) => {
    const r = a - b ** d;
    if (r < 0) return "Θ(" + npow(d) + ")";
    if (r === 0) return d === 0 ? "Θ(log n)" : "Θ(" + npow(d) + " log n)";
    return "Θ(" + npowLog(logInfo(a, b)) + ")";
  };
  // 係數 × 項：1 省略、−1 只寫負號
  function term(coef, body, first) {
    if (coef.p === 0n) return "";
    const neg = coef.p < 0n, abs = Fr(neg ? -coef.p : coef.p, coef.q);
    let s = body === "1" ? fstr(abs) : (abs.p === 1n && abs.q === 1n ? "" : (abs.q === 1n ? fstr(abs) : "(" + fstr(abs) + ")") + "·") + body;
    if (first) return (neg ? MINUS : "") + s;
    return (neg ? " " + MINUS + " " : " + ") + s;
  }

  // ---------- 模型：精確計算 ----------
  function model(R) {
    const { a, b, c, d, m, f0, k } = R;
    const n = pw(b, k), rows = [];
    let total = 0n, big = false;
    for (let i = 0; i < k - m; i++) {
      const cnt = pw(a, i), size = n / pw(b, i), each = BigInt(c) * size ** BigInt(d), lev = cnt * each;
      total += lev;
      rows.push({ i, cnt, size, each, lev, cum: total });
      if (lev > LIMIT || total > LIMIT) big = true;
    }
    const leafCnt = pw(a, k - m), leaf = leafCnt * BigInt(f0);
    total += leaf;
    if (leafCnt > LIMIT || total > LIMIT || total < -LIMIT) big = true;
    // 閉合式（和 dcClosed() 相同）
    const r = b ** d;
    let A, B;
    if (a !== r) {
      B = Fr(BigInt(c) * BigInt(r), BigInt(r - a));
      A = fdiv(fsub(Fr(f0), fmul(B, Fr(pw(r, m)))), Fr(pw(a, m)));
    } else {
      B = Fr(c);
      A = fsub(Fr(BigInt(f0), pw(r, m)), Fr(BigInt(c) * BigInt(m)));
    }
    const closed = a !== r ? fadd(fmul(A, Fr(pw(a, k))), fmul(B, Fr(pw(r, k)))) : fmul(fadd(A, fmul(B, Fr(k))), Fr(pw(r, k)));
    return { n, rows, leafCnt, leaf, total, big, A, B, r, closed };
  }
  function closedText(R, M) {
    const { a, b, d } = R;
    if (a !== M.r) {
      const info = logInfo(a, b);
      const s = term(M.A, a === 1 ? "1" : npowLog(info), true);
      const t = term(M.B, npow(d), !s);
      return (s + t) || "0";
    }
    if (R.c === 0) return term(M.A, npowLog(logInfo(a, b)), true) || "0";
    const inner = term(M.A, "1", true) + term(Fr(R.c), "log" + sub(b) + "n", M.A.p === 0n);
    return d === 0 ? inner : npow(d) + "·(" + inner + ")";
  }
  const recText = (R) => `f(n) = ${R.a === 1 ? "" : R.a}f(n/${R.b}) + ${gstr(R.c, R.d)}`;
  const baseText = (R) => `f(${R.m === 0 ? 1 : R.b}) = ${R.f0 < 0 ? MINUS + -R.f0 : R.f0}`;

  register("dcr-solve", function (root) {
    const W = 760;
    const player = new Player(root, {
      title: "Divide-and-Conquer Recurrence 分治遞迴式",
      width: W, height: 470, wide: true,
      code: CODE,
      legend: [["compare", "目前這一層"], ["active", "最底層（初值）"], ["found", "和閉合式一致"], ["removed", "不一致"]],
    });

    // 表格欄位：x 中心、寬度、標題
    const COLS = [
      { x: 52, w: 64, t: "層 i" },
      { x: 150, w: 112, t: "子問題數 aⁱ" },
      { x: 272, w: 112, t: "大小 n/bⁱ" },
      { x: 410, w: 144, t: "每個成本" },
      { x: 560, w: 136, t: "該層成本" },
      { x: 698, w: 112, t: "累計" },
    ];
    const ROW0 = 112, RH = 38;
    const cell = (id, col, y, label, state) => ({ id, label, x: COLS[col].x, y, shape: "box", w: COLS[col].w, h: 30, state: state || "default" });
    const head = () => COLS.map((c, j) => ({ id: "h" + j, x: c.x, y: ROW0 - 30, text: c.t, cls: "title" }));

    function expand(R) {
      const M = model(R), rec = new Recorder();
      const nTxt = `n = ${R.b}${sup(R.k)} = ${istr(M.n)}`;
      const top = (exp) => [
        { id: "rec", x: 20, y: 22, text: `${recText(R)}，${baseText(R)}，${nTxt}`, cls: "strong", anchor: "start" },
        { id: "exp", x: 20, y: 52, text: exp, anchor: "start" },
      ].concat(head());
      const height = ROW0 + (M.rows.length + 1) * RH + 32;
      player.resize(W, height);
      const nodes = [];
      const sizeOf = (s) => istr(s);
      rec.push({ nodes: [], labels: top(`把 f(${istr(M.n)}) 一層一層展開：每展開一層，子問題變成 ${R.a} 倍、大小變成 1/${R.b}`),
        caption: `要算 f(${istr(M.n)})。遞迴樹第 i 層有 a<sup>i</sup> 個子問題、每個大小 n/b<sup>i</sup>，每個子問題自己要花 g(大小) = ${esc(gstr(R.c, R.d))}；一層一層列出來再加總，就是精確值。`,
        line: L.head });
      let partial = [];
      M.rows.forEach((row, idx) => {
        nodes.forEach((nd) => { if (nd.state === "compare") nd.state = "default"; });
        const y = ROW0 + idx * RH;
        nodes.push(cell("i" + idx, 0, y, String(row.i), "compare"), cell("c" + idx, 1, y, istr(row.cnt), "compare"),
          cell("s" + idx, 2, y, sizeOf(row.size), "compare"),
          cell("e" + idx, 3, y, istr(row.each), "compare"),
          cell("l" + idx, 4, y, istr(row.lev), "compare"), cell("u" + idx, 5, y, istr(row.cum), "compare"));
        partial.push(istr(row.lev));
        const nextCnt = pw(R.a, row.i + 1), nextSize = M.n / pw(R.b, row.i + 1);
        const exp = `f(${istr(M.n)}) = ${nextCnt === 1n ? "" : istr(nextCnt) + "·"}f(${istr(nextSize)}) + [${partial.length > 4 ? "… + " + partial.slice(-2).join(" + ") : partial.join(" + ")}]`;
        rec.push({ nodes: nodes.map((x) => Object.assign({}, x)), labels: top(exp),
          caption: `第 ${row.i} 層：${R.a}<sup>${row.i}</sup> = ${istr(row.cnt)} 個子問題，每個大小 ${istr(M.n)}/${R.b}<sup>${row.i}</sup> = ${istr(row.size)}，各花 g(${istr(row.size)}) = ${istr(row.each)}，這層共 ${istr(row.cnt)} × ${istr(row.each)} = <b>${istr(row.lev)}</b>；累計 ${istr(row.cum)}。`,
          line: [L.levCnt, L.levAdd] });
      });
      // 最底層
      nodes.forEach((nd) => { if (nd.state === "compare") nd.state = "default"; });
      const yl = ROW0 + M.rows.length * RH, n0 = R.m === 0 ? 1 : R.b;
      nodes.push(cell("iL", 0, yl, String(R.k - R.m), "active"), cell("cL", 1, yl, istr(M.leafCnt), "active"),
        cell("sL", 2, yl, String(n0), "active"), cell("eL", 3, yl, `f(${n0}) = ${istr(BigInt(R.f0))}`, "active"),
        cell("lL", 4, yl, istr(M.leaf), "active"), cell("uL", 5, yl, istr(M.total), "active"));
      rec.push({ nodes: nodes.map((x) => Object.assign({}, x)), labels: top(`f(${istr(M.n)}) = ${istr(M.leafCnt)}·f(${n0}) + [前 ${M.rows.length} 層的成本]`),
        caption: `大小到 ${n0} 就是初值，不再展開：最底層有 ${R.a}<sup>${R.k - R.m}</sup> = ${istr(M.leafCnt)} 個 f(${n0})，貢獻 ${istr(M.leafCnt)} × ${istr(BigInt(R.f0))} = <b>${istr(M.leaf)}</b>。注意最底層的「成本」是初值，不是 g(${n0})。`,
        line: L.leaf });
      // 加總
      nodes.forEach((nd) => { if (nd.state === "active") nd.state = "default"; });
      const yt = yl + RH;
      const totNode = { id: "tot", label: istr(M.total), x: COLS[5].x, y: yt, shape: "box", w: COLS[5].w, h: 30, state: "compare" };
      const sumLabels = top(`f(${istr(M.n)}) = ${istr(M.total)}`).concat([{ id: "totl", x: COLS[4].x + COLS[4].w / 2, y: yt, text: "合計 f(n)", cls: "strong", anchor: "end" }]);
      rec.push({ nodes: nodes.map((x) => Object.assign({}, x)).concat([totNode]), labels: sumLabels,
        caption: `把每一層的成本和最底層加起來：f(${istr(M.n)}) = <b>${istr(M.total)}</b>。這就是照遞迴式算出來的精確值。`,
        line: L.ret });
      // 閉合式
      const same = M.closed.q === 1n && M.closed.p === M.total;
      const ct = closedText(R, M);
      const eqCase = R.a === M.r && R.c !== 0;
      const capA = R.c === 0
        ? `c = 0：沒有非遞迴成本，t<sub>k</sub> = ${R.a}t<sub>k−1</sub>，只剩齊次解，f(n) 就是最底層 ${R.a}<sup>${R.k - R.m}</sup> 個初值相加。`
        : eqCase
        ? `a = b<sup>d</sup> = ${M.r}：每層成本一樣，令 t<sub>k</sub> = f(${R.b}<sup>k</sup>)，得 t<sub>k</sub> = (A + ${R.c === 1 ? "" : R.c}k)·${M.r}<sup>k</sup>，用初值解出 A = ${fstr(M.A)}。`
        : `a = ${R.a} ≠ b<sup>d</sup> = ${M.r}：令 t<sub>k</sub> = f(${R.b}<sup>k</sup>)，t<sub>k</sub> = ${R.a}t<sub>k−1</sub> + ${M.r === 1 ? R.c : (R.c === 1 ? "" : R.c + "·") + M.r + "<sup>k</sup>"}，解為 A·${R.a}<sup>k</sup> + B·${M.r}<sup>k</sup>；特解 B = c·r/(r − a) = ${fstr(M.B)}，再用初值解出 A = ${fstr(M.A)}。`;
      rec.push({ nodes: nodes.map((x) => Object.assign({}, x)).concat([Object.assign({}, totNode, { state: same ? "found" : "removed" })]),
        labels: top(`閉合式：f(n) = ${ct}；代 n = ${istr(M.n)} 得 ${fstr(M.closed)}`).concat([
          { id: "totl", x: COLS[4].x + COLS[4].w / 2, y: yt, text: "合計 f(n)", cls: "strong", anchor: "end" },
          { id: "chk", x: 20, y: yt, text: same ? "和逐層加總一致" : "不一致", cls: same ? "ok" : "warn", anchor: "start" },
        ]),
        caption: `${capA} 閉合式 f(n) = ${esc(ct)}，代 n = ${istr(M.n)} 得 ${fstr(M.closed)}，${same ? "和逐層加總的結果<b>一致</b>。" : "和逐層加總不一致。"}漸近等級 ${R.c === 0 ? (R.f0 === 0 ? "：f(n) 恆為 0" : "Θ(" + npowLog(logInfo(R.a, R.b)) + ")") : thetaOf(R.a, R.b, R.d)}${R.f0 < 0 ? "（初值為負時 f(n) 可能是負的，等級指 |f(n)|）" : ""}。`,
        line: eqCase ? [L.cEqB, L.cEqA] : [L.cB, L.cA] });
      return rec.frames;
    }

    function master(R) {
      const rec = new Recorder();
      const { a, b, c, d } = R, r = b ** d;
      const levels = Math.min(R.k, 6);
      player.resize(W, 400);
      const BASE = 330, MAXH = 200, X0 = 70, BW = 46, GAP = 22;
      // 各層成本相對樹根：(a / b^d)^i
      const rel = [];
      for (let i = 0; i <= levels; i++) rel.push(Math.pow(a / r, i));
      const mx = Math.max(...rel);
      const bars = (state) => rel.map((v, i) => {
        const hgt = Math.max(4, Math.round((v / mx) * MAXH));
        return { id: "b" + i, label: "", x: X0 + i * (BW + GAP), y: BASE - hgt / 2, shape: "box", w: BW, h: hgt, state };
      });
      const barLabels = () => rel.map((v, i) => ({ id: "bl" + i, x: X0 + i * (BW + GAP), y: BASE + 18, text: "第 " + i + " 層" }))
        .concat(rel.map((v, i) => ({ id: "bv" + i, x: X0 + i * (BW + GAP), y: BASE - Math.max(4, Math.round((v / mx) * MAXH)) - 12, text: ratioText(a, r, i) })));
      const CX = 590;
      const cases = [
        { t: "a < bᵈ", s: "Θ(" + npow(d) + ")", y: 130 },
        { t: "a = bᵈ", s: d === 0 ? "Θ(log n)" : "Θ(" + npow(d) + " log n)", y: 200 },
        { t: "a > bᵈ", s: "Θ(" + npowLog(logInfo(a, b)) + ")", y: 270 },
      ];
      const which = a < r ? 0 : a === r ? 1 : 2;
      const caseNodes = (on) => cases.map((cs, j) => ({ id: "cs" + j, label: cs.t + "：" + cs.s, x: CX, y: cs.y, shape: "box", w: 260, h: 44, state: on == null ? "default" : j === on ? "found" : "muted" }));
      const top = (t2) => [
        { id: "rec", x: 20, y: 22, text: recText(R) + `（a = ${a}，b = ${b}，d = ${d}）`, cls: "strong", anchor: "start" },
        { id: "t2", x: 20, y: 52, text: t2, anchor: "start" },
        { id: "ax", x: X0 - BW / 2, y: 84, text: "各層成本（相對第 0 層）", cls: "title", anchor: "start" },
      ];
      rec.push({ nodes: caseNodes(null), labels: top("比較 a（子問題變幾倍）和 bᵈ（每個子問題的成本縮小幾倍）"),
        caption: `g(n) = ${esc(gstr(c, d))} 是 c·n<sup>d</sup> 的形式，d = ${d}。往下一層，子問題數乘 a = ${a}，每個子問題的成本 c·(n/b)<sup>d</sup> 變成原來的 1/b<sup>d</sup>，所以<b>每層成本乘上 a/b<sup>d</sup></b>。`,
        line: L.mr });
      rec.push({ nodes: caseNodes(null).concat(bars("compare")), labels: top(`bᵈ = ${b}${sup(d)} = ${r}，每往下一層成本乘 a/bᵈ = ${a}/${r}${a % r === 0 || r % a === 0 ? "" : " ≈ " + (a / r).toFixed(3)}`).concat(barLabels()),
        caption: `b<sup>d</sup> = ${b}<sup>${d}</sup> = ${r}。各層成本是公比 ${a}/${r} 的等比數列：${a < r ? "一層比一層<b>小</b>，總和被第 0 層（樹根）決定" : a === r ? "每層<b>一樣大</b>，總和 = 每層成本 × 層數（約 log<sub>b</sub>n 層）" : "一層比一層<b>大</b>，總和被最底層決定"}。`,
        line: L.mr });
      const lines = [L.mLess, L.mEq, L.mMore];
      const why = [
        `a = ${a} < b<sup>d</sup> = ${r}：等比級數收斂到首項的常數倍，f(n) = Θ(${hpow(d)})。`,
        `a = ${a} = b<sup>d</sup> = ${r}：每層都是 c·n<sup>${d}</sup>，共 log<sub>${b}</sub>n 層左右，f(n) = ${d === 0 ? "Θ(log n)" : "Θ(" + hpow(d) + " log n)"}。`,
        `a = ${a} > b<sup>d</sup> = ${r}：最底層有 a<sup>log<sub>b</sub>n</sup> = n<sup>log<sub>${b}</sub>${a}</sup> 個初值，f(n) = Θ(n<sup>${esc(logInfo(a, b).text)}</sup>)${logInfo(a, b).exact ? "" : "，log<sub>" + b + "</sub>" + a + " ≈ " + logInfo(a, b).val.toFixed(3)}。`,
      ];
      rec.push({ nodes: caseNodes(which).concat(bars(which === 0 ? "default" : which === 1 ? "visited" : "default").map((x, i) => (which === 0 && i === 0) || (which === 2 && i === levels) ? Object.assign(x, { state: "found" }) : x)),
        labels: top(`結論：${thetaOf(a, b, d)}`).concat(barLabels()),
        caption: why[which], line: lines[which] });
      // 和精確解對照
      const R2 = Object.assign({}, R);
      const M = model(R2);
      rec.push({ nodes: caseNodes(which), labels: top(`精確解（f(${R.m === 0 ? 1 : R.b}) = ${R.f0}）：f(n) = ${closedText(R2, M)}`).filter((l) => l.id !== "ax").concat([
          { id: "lead", x: 20, y: 120, text: "主導項 → " + thetaOf(a, b, d), cls: "ok", anchor: "start" }]),
        caption: `對照精確解 f(n) = ${esc(closedText(R2, M))}：${which === 1 ? "每層一樣大、共 log<sub>" + b + "</sub>n 層，所以多出一個 log n，和 master theorem 的答案一致" : "兩項中成長較快的是 " + (which === 0 ? hpow(d) : "n<sup>log<sub>" + b + "</sub>" + a + "</sup>") + "，正是 master theorem 的答案"}。初值只影響係數，不影響等級。`,
        line: lines[which] });
      return rec.frames;
    }
    function ratioText(a, r, i) {
      if (i === 0) return "1";
      const g = Number(gcd(BigInt(a), BigInt(r)));
      const p = a / g, q = r / g;
      return q === 1 ? (p === 1 ? "1" : p + sup(i)) : "(" + p + "/" + q + ")" + sup(i);
    }

    // ---------- 輸入 ----------
    const field = (lab, val, w) => {
      const s = document.createElement("span");
      s.textContent = lab;
      player.toolbar.appendChild(s);
      const el = ui.input(player, { value: val, width: w });
      el.setAttribute("aria-label", lab);
      return el;
    };
    const inA = field("a", "2", 44), inB = field("b", "2", 44), inC = field("c", "1", 50), inD = field("d", "1", 44);
    const inF = field("初值", "1", 54), inK = field("k", "4", 44);
    let base = 0;                                   // 0：初值是 f(1)；1：初值是 f(b)
    const baseBtn = ui.button(player, "初值給 f(1)", () => { base = 1 - base; baseBtn.textContent = base ? "初值給 f(b)" : "初值給 f(1)"; }, "ghost");
    const warn = (msg) => player.load([{ nodes: [], labels: [], caption: iconHTML("alert") + " " + msg, line: null }], { autoplay: false });
    function read() {
      const a = ui.int(inA, { min: 1, max: 9 }), b = ui.int(inB, { min: 2, max: 9 }), c = ui.int(inC, { min: 0, max: 99 }),
        d = ui.int(inD, { min: 0, max: 3 }), f0 = ui.int(inF, { min: -99, max: 99 }), k = ui.int(inK, { min: 1, max: 6 });
      if ([a, b, c, d, f0, k].some((v) => v === null)) {
        warn("請輸入整數：a 為 1～9、b 為 2～9、c 為 0～99、d 為 0～3、初值 −99～99、k 為 1～6。");
        return null;
      }
      if (k <= base) { warn(`初值給在 n = b 時，k 至少要 2（n = b<sup>k</sup> 要比初值的大小大）。`); return null; }
      const R = { a, b, c, d, f0, k, m: base };
      if (model(R).big) { warn("數字超過 10<sup>12</sup>，表格放不下；請把 k、c 或 d 調小。"); return null; }
      return R;
    }
    ui.button(player, "逐層展開", () => { const R = read(); if (R) player.load(expand(R)); });
    ui.button(player, "判斷情況", () => {
      const R = read();
      if (!R) return;
      if (R.c === 0) { warn("c = 0 時 g(n) = 0，沒有每層的非遞迴成本，f(n) 就是 a<sup>k</sup> 個初值相加；請用「逐層展開」。"); return; }
      player.load(master(R));
    });
    const PRESETS = [
      ["2f(n/2)+n", [2, 2, 1, 1, 1, 4, 0]],
      ["3f(n/2)+n", [3, 2, 1, 1, 1, 4, 0]],
      ["找最大最小", [2, 2, 2, 0, 1, 4, 1]],
      ["二分搜尋", [1, 2, 2, 0, 2, 5, 0]],
      ["Strassen 乘法數", [7, 2, 0, 0, 1, 4, 0]],
      ["2f(n/4)+n", [2, 4, 1, 1, 1, 3, 0]],
    ];
    PRESETS.forEach(([name, v]) => ui.button(player, name, () => {
      [inA, inB, inC, inD, inF, inK].forEach((el, j) => (el.value = String(v[j])));
      base = v[6]; baseBtn.textContent = base ? "初值給 f(b)" : "初值給 f(1)";
      player.load(expand(read()));
    }, "ghost"));

    const demo = expand({ a: 2, b: 2, c: 1, d: 1, f0: 1, k: 4, m: 0 });
    demo[0].caption = iconHTML("play") + " 按播放看示範：f(n) = 2f(n/2) + n、f(1) = 1、n = 16，逐層加總後和閉合式 n log₂n + n 比對。";
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  // 圖：找最大最小值的遞迴樹（N = 8）
  figure("dcr-maxmin-tree", () => {
    const nodes = [], edges = [], labels = [];
    const W = 680, levY = [50, 120, 190];
    const xs = [[290], [150, 430], [80, 220, 360, 500]];
    const sizes = [8, 4, 2];
    xs.forEach((row, lv) => row.forEach((x, j) => {
      const leaf = lv === 2;
      nodes.push({ id: `t${lv}-${j}`, label: String(sizes[lv]), x, y: levY[lv], r: 20, state: leaf ? "active" : "compare", sub: leaf ? "比 1 次" : "+2" });
      if (lv > 0) edges.push({ from: `t${lv - 1}-${Math.floor(j / 2)}`, to: `t${lv}-${j}` });
    }));
    labels.push({ id: "c0", x: 650, y: levY[0], text: "1 × 2 = 2", anchor: "end" });
    labels.push({ id: "c1", x: 650, y: levY[1], text: "2 × 2 = 4", anchor: "end" });
    labels.push({ id: "c2", x: 650, y: levY[2], text: "4 × 1 = 4", anchor: "end" });
    labels.push({ id: "h", x: 650, y: 18, text: "這層比較次數", cls: "title", anchor: "end" });
    labels.push({ id: "tot", x: 20, y: 250, text: "T(8) = 2 + 4 + 4 = 10 = 3·8/2 − 2", cls: "strong", anchor: "start" });
    labels.push({ id: "h2", x: 20, y: 18, text: "節點內是子集合大小", cls: "title", anchor: "start" });
    return { width: W, height: 270, nodes, edges, labels };
  });

  // 圖：n = 2^k 代換，把「除以 2」變成「k 減 1」
  figure("dcr-substitution", () => {
    const nodes = [], edges = [], labels = [];
    const vals = [1, 4, 12, 32, 80];
    vals.forEach((v, k) => {
      const x = 130 + k * 120;
      nodes.push({ id: "n" + k, label: "n = " + 2 ** k, x, y: 60, shape: "box", w: 84, h: 32, state: "default" });
      nodes.push({ id: "k" + k, label: "t" + sub(k) + " = " + v, x, y: 160, shape: "box", w: 96, h: 32, state: k === 0 ? "active" : "compare" });
      edges.push({ from: "n" + k, to: "k" + k, directed: true, dashed: true });
      if (k > 0) labels.push({ id: "r" + k, x: x - 60, y: 205, text: "×2 +" + 2 ** k });
    });
    labels.push({ id: "l1", x: 20, y: 60, text: "f(n)", cls: "strong", anchor: "start" });
    labels.push({ id: "l2", x: 20, y: 160, text: "tₖ", cls: "strong", anchor: "start" });
    labels.push({ id: "l3", x: 20, y: 110, text: "k = log₂n", anchor: "start" });
    labels.push({ id: "l4", x: 370, y: 240, text: "f(n) = 2f(n/2) + n  →  tₖ = 2tₖ₋₁ + 2ᵏ", cls: "strong" });
    return { width: 680, height: 260, nodes, edges, labels };
  });

  // 圖：三種情況的各層成本
  figure("dcr-three-cases", () => {
    const nodes = [], labels = [];
    const groups = [
      { x: 30, t: "2f(n/2) + n²", r: 0.5, s: "a = 2 < bᵈ = 4", res: "樹根主導 → Θ(n²)" },
      { x: 250, t: "2f(n/2) + n", r: 1, s: "a = 2 = bᵈ = 2", res: "每層一樣 → Θ(n log n)" },
      { x: 470, t: "4f(n/2) + n", r: 2, s: "a = 4 > bᵈ = 2", res: "底層主導 → Θ(n²)" },
    ];
    const BASE = 200, MAXH = 120;
    groups.forEach((g, gi) => {
      const rel = [0, 1, 2, 3, 4].map((i) => Math.pow(g.r, i)), mx = Math.max(...rel);
      rel.forEach((v, i) => {
        const h = Math.max(4, Math.round((v / mx) * MAXH));
        const st = (g.r < 1 && i === 0) || (g.r > 1 && i === 4) ? "found" : g.r === 1 ? "visited" : "default";
        nodes.push({ id: `g${gi}b${i}`, label: "", x: g.x + 20 + i * 38, y: BASE - h / 2, shape: "box", w: 28, h, state: st });
      });
      labels.push({ id: "t" + gi, x: g.x + 96, y: 30, text: g.t, cls: "strong" });
      labels.push({ id: "s" + gi, x: g.x + 96, y: 56, text: g.s });
      labels.push({ id: "x" + gi, x: g.x + 96, y: BASE + 18, text: "第 0 → 4 層" });
      labels.push({ id: "r" + gi, x: g.x + 96, y: BASE + 44, text: g.res, cls: "strong" });
    });
    return { width: 680, height: 260, nodes, labels };
  });

  // 圖：n 不是 2 的冪時夾在 2^k 與 2^(k+1) 之間（merge sort 最差比較次數）
  figure("dcr-sandwich", () => {
    const nodes = [], labels = [];
    const M = { 4: 5, 5: 8, 6: 11, 7: 14, 8: 17 };
    const BASE = 200, SC = 8;
    [4, 5, 6, 7, 8].forEach((n, i) => {
      const h = M[n] * SC, x = 120 + i * 100, pow2 = n === 4 || n === 8;
      nodes.push({ id: "b" + n, label: String(M[n]), x, y: BASE - h / 2, shape: "box", w: 56, h, state: pow2 ? "compare" : "default" });
      labels.push({ id: "n" + n, x, y: BASE + 18, text: "n = " + n });
    });
    labels.push({ id: "lo", x: 120, y: BASE + 44, text: "2² = 4", cls: "strong" });
    labels.push({ id: "hi", x: 520, y: BASE + 44, text: "2³ = 8", cls: "strong" });
    labels.push({ id: "mid", x: 320, y: BASE + 44, text: "4 < n < 8：M(4) ≤ M(n) ≤ M(8)" });
    labels.push({ id: "t", x: 20, y: 24, text: "M(n)：merge sort 最差比較次數", cls: "title", anchor: "start" });
    return { width: 640, height: 260, nodes, labels };
  });
})();
