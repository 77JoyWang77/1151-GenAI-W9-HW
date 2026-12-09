/* =====================================================================
   Asymptotic Notation（漸近符號）主題的視覺化
   - asym-compare : 從清單選兩個函數 f、g，在對數座標畫出 f、g 與 f/g，
                    逐步用主項判斷極限、從比值表找 c 與 n0，最後判斷 O／Ω／Θ／o／ω
   - asym-sort    : 選一組函數，用插入排序依成長速度排好，每次比較都說明理由
   - 靜態圖：O／Ω／Θ 的夾擠示意、成長速度階梯
   函數只能從內建清單挑選，不解析使用者輸入的任意字串。
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/asymptotic-notation.c 原封不動取出（.work/gen_code.py 產生）
  /* CODE-BEGIN */
  const CODE_CMP = [
    "void ratioTable(const char *title, double (*f)(double), double (*g)(double), int X, int kind) {",
    "  double lr[MAXX + 1];",
    "  printf(\"%s\\n\", title);",
    "  for (int x = 2; x <= X; x++) lr[x] = f(x) - g(x);   /* 對數座標下相減就是相除 */",
    "  for (int x = 4; x <= X; x *= 2) printf(\"  n = 2^%-3d lg(f/g) = %.4f\\n\", x, lr[x]);",
    "  boundOf(lr, X, kind);",
    "}",
    "",
    "int classify(const double tf[NB], const double tg[NB]) {",
    "  for (int k = 0; k < NB; k++) {",
    "    double d = tf[k] - tg[k];                    /* lg f − lg g 在這個基底的係數 */",
    "    if (fabs(d) > EPS) return d > 0 ? 1 : -1;    /* 主項係數 > 0：差 → +∞，f = ω(g)；< 0：f = o(g) */",
    "  }",
    "  return 0;                                      /* 只差常數：f/g 夾在兩個正常數之間，Θ */",
    "}",
    "",
    "int findStart(const double lr[], int X, double lo, double hi) {",
    "  int x0 = X + 1;",
    "  for (int x = X; x >= 2; x--) {                 /* 從右往左找，遇到第一個不合的點就停 */",
    "    if (lr[x] < lo || lr[x] > hi) break;",
    "    x0 = x;",
    "  }",
    "  return x0;                                     /* x ≥ x0 的取樣點都滿足 lo ≤ lr[x] ≤ hi */",
    "}",
    "",
    "void boundOf(const double lr[], int X, int kind) {",
    "  if (kind < 0) {                                /* f/g → 0：取 c = 1，找 f ≤ g 開始一直成立的 n0 */",
    "    int x0 = findStart(lr, X, -INFINITY, 0);",
    "    printf(\"  f = O(g)：c = 1，n0 = 2^%d\\n\", x0);",
    "  } else if (kind > 0) {                         /* f/g → ∞：取 c = 1，找 f ≥ g 開始一直成立的 n0 */",
    "    int x0 = findStart(lr, X, 0, INFINITY);",
    "    printf(\"  f = Ω(g)：c = 1，n0 = 2^%d\\n\", x0);",
    "  } else {                                       /* f/g → L：從 n0 起夾在 L/2 與 2L 之間 */",
    "    double L = lr[X];",
    "    int x0 = findStart(lr, X, L - 1, L + 1);",
    "    double lo = L, hi = L;",
    "    for (int x = x0; x <= X; x++) {",
    "      if (lr[x] < lo) lo = lr[x];",
    "      if (lr[x] > hi) hi = lr[x];",
    "    }",
    "    printf(\"  f = Θ(g)：c1 = %.4g，c2 = %.4g，n0 = 2^%d\\n\", pow(2, lo), pow(2, hi), x0);",
    "  }",
    "}"
  ];
  const CODE_SORT = [
    "int classify(const double tf[NB], const double tg[NB]) {",
    "  for (int k = 0; k < NB; k++) {",
    "    double d = tf[k] - tg[k];                    /* lg f − lg g 在這個基底的係數 */",
    "    if (fabs(d) > EPS) return d > 0 ? 1 : -1;    /* 主項係數 > 0：差 → +∞，f = ω(g)；< 0：f = o(g) */",
    "  }",
    "  return 0;                                      /* 只差常數：f/g 夾在兩個正常數之間，Θ */",
    "}",
    "",
    "void sortByGrowth(Growth a[], int m) {",
    "  for (int i = 1; i < m; i++) {",
    "    Growth key = a[i];",
    "    int j = i - 1;",
    "    while (j >= 0 && classify(a[j].t, key.t) > 0) {  /* a[j] 長得比 key 快：往右挪 */",
    "      a[j + 1] = a[j];",
    "      j--;",
    "    }",
    "    a[j + 1] = key;                              /* 停在第一個不比 key 快的函數後面 */",
    "  }",
    "}"
  ];
  /* CODE-END */

  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lc = lnIn(CODE_CMP), ls = lnIn(CODE_SORT);
  const LC = {
    lr: lc("lr[x] = f(x) - g(x)"),
    clsLoop: lc("for (int k = 0; k < NB; k++)"),
    clsD: lc("double d = tf[k] - tg[k];"),
    clsRet: lc("if (fabs(d) > EPS) return"),
    clsZero: lc("return 0;"),
    findLoop: lc("for (int x = X; x >= 2; x--)"),
    findBreak: lc("if (lr[x] < lo || lr[x] > hi) break;"),
    o: [lc("if (kind < 0)"), lc("int x0 = findStart(lr, X, -INFINITY, 0);")],
    w: [lc("} else if (kind > 0)"), lc("int x0 = findStart(lr, X, 0, INFINITY);")],
    t: [lc("double L = lr[X];"), lc("int x0 = findStart(lr, X, L - 1, L + 1);")],
    tc: lc("f = Θ(g)：c1"),
  };
  const LS = {
    clsD: ls("double d = tf[k] - tg[k];"),
    clsRet: ls("if (fabs(d) > EPS) return"),
    clsZero: ls("return 0;"),
    outer: ls("for (int i = 1; i < m; i++)"),
    key: ls("Growth key = a[i];"),
    whileL: ls("while (j >= 0 && classify(a[j].t, key.t) > 0)"),
    shift: ls("a[j + 1] = a[j];"),
    put: ls("a[j + 1] = key;"),
  };

  /* ---------- 函數清單 ----------
     t：lg f(n) 在基底上的係數（和 C 程式相同的順序，由快到慢）
     v(x)：lg f(n) 的數值，x = lg n */
  const BASIS = ["n lg n", "n", "√n", "lg² n", "lg n·lg lg n", "lg n", "√(lg n)", "lg lg n", "lg lg lg n", "lg(lg* n)"];
  const LGE = Math.log2(Math.E);
  const lgStar = (v) => { let k = 0; while (v > 1) { v = Math.log2(v); k++; } return k; };
  const lgFact = (x) => { const n = Math.pow(2, x); return n * x - n * LGE + 0.5 * Math.log2(2 * Math.PI * n) + Math.log2(1 + 1 / (12 * n)); };
  const lsum = (...ls) => { const m = Math.max(...ls); return m + Math.log2(ls.reduce((s, v) => s + Math.pow(2, v - m), 0)); };
  const T = (o) => { const t = new Array(10).fill(0); for (const k in o) t[k] = o[k]; return t; };
  const FN = [
    { id: "one", name: "1", t: T({}), lgt: "0", v: () => 0 },
    { id: "nlgn1", name: "n^(1/lg n)", t: T({}), lgt: "1（f 其實就是常數 2）", v: () => 1 },
    { id: "lgstar", name: "lg* n", t: T({ 9: 1 }), lgt: "lg(lg* n)", v: (x) => Math.log2(1 + lgStar(x)) },
    { id: "lglg", name: "lg lg n", t: T({ 8: 1 }), lgt: "lg lg lg n", v: (x) => Math.log2(Math.log2(x)) },
    { id: "lg", name: "lg n", t: T({ 7: 1 }), lgt: "lg lg n", v: (x) => Math.log2(x) },
    { id: "lg2", name: "lg² n", t: T({ 7: 2 }), lgt: "2 lg lg n", v: (x) => 2 * Math.log2(x) },
    { id: "sqlg", name: "2^√(2 lg n)", t: T({ 6: Math.SQRT2 }), lgt: "1.414·√(lg n)", v: (x) => Math.sqrt(2 * x) },
    { id: "n01", name: "n^0.1", t: T({ 5: 0.1 }), lgt: "0.1 lg n", v: (x) => 0.1 * x },
    { id: "sqrt", name: "√n", t: T({ 5: 0.5 }), lgt: "0.5 lg n", v: (x) => 0.5 * x },
    { id: "nolg", name: "n / lg n", t: T({ 5: 1, 7: -1 }), lgt: "lg n − lg lg n", v: (x) => x - Math.log2(x) },
    { id: "n", name: "n", t: T({ 5: 1 }), lgt: "lg n", v: (x) => x },
    { id: "lgfact", name: "lg(n!)", t: T({ 5: 1, 7: 1 }), lgt: "lg n + lg lg n − o(1)", v: (x) => Math.log2(lgFact(x)) },
    { id: "nlg", name: "n lg n", t: T({ 5: 1, 7: 1 }), lgt: "lg n + lg lg n", v: (x) => x + Math.log2(x) },
    { id: "p2a", name: "3n² + 10n", t: T({ 5: 2 }), lgt: "2 lg n + lg 3 + o(1)", v: (x) => lsum(Math.log2(3) + 2 * x, Math.log2(10) + x) },
    { id: "p2b", name: "50n²+200n lg n+10⁶", short: "50n²+…+10⁶", t: T({ 5: 2 }), lgt: "2 lg n + lg 50 + o(1)", v: (x) => lsum(Math.log2(50) + 2 * x, Math.log2(200 * x) + x, Math.log2(1e6)) },
    { id: "n2", name: "n²", t: T({ 5: 2 }), lgt: "2 lg n", v: (x) => 2 * x },
    { id: "n3", name: "n³", t: T({ 5: 3 }), lgt: "3 lg n", v: (x) => 3 * x },
    { id: "nlglg", name: "n^(lg lg n)", t: T({ 4: 1 }), lgt: "lg n · lg lg n", v: (x) => x * Math.log2(x) },
    { id: "nlgn", name: "n^(lg n)", t: T({ 3: 1 }), lgt: "lg² n", v: (x) => x * x },
    { id: "s2sq", name: "(√2)^√n", t: T({ 2: 0.5 }), lgt: "0.5√n", v: (x) => 0.5 * Math.pow(2, x / 2) },
    { id: "e2sq", name: "2^√n", t: T({ 2: 1 }), lgt: "√n", v: (x) => Math.pow(2, x / 2) },
    { id: "e2", name: "2^n", t: T({ 1: 1 }), lgt: "n", v: (x) => Math.pow(2, x) },
    { id: "ne2", name: "n·2^n", t: T({ 1: 1, 5: 1 }), lgt: "n + lg n", v: (x) => Math.pow(2, x) + x },
    { id: "e3", name: "3^n", t: T({ 1: Math.log2(3) }), lgt: "1.585n", v: (x) => Math.log2(3) * Math.pow(2, x) },
    { id: "e4", name: "4^n = 2^(2n)", short: "4^n", t: T({ 1: 2 }), lgt: "2n", v: (x) => 2 * Math.pow(2, x) },
    { id: "fact", name: "n!", t: T({ 0: 1, 1: -LGE, 5: 0.5 }), lgt: "n lg n − 1.443n + O(lg n)", v: lgFact },
    { id: "nn", name: "n^n", t: T({ 0: 1 }), lgt: "n lg n", v: (x) => Math.pow(2, x) * x },
    { id: "osc", name: "n^(1+sin n)", osc: true, t: null, lgt: "(1 + sin n)·lg n", v: (x) => x * (1 + Math.sin(Math.pow(2, x))) },
  ];
  const byId = (id) => FN.find((f) => f.id === id);
  const shortName = (f) => f.short || f.name;

  // C 程式的 classify：回傳 { r: −1/0/1, k: 主項基底, d: 係數差 }
  function classify(tf, tg) {
    for (let k = 0; k < tf.length; k++) {
      const d = tf[k] - tg[k];
      if (Math.abs(d) > 1e-9) return { r: d > 0 ? 1 : -1, k, d };
    }
    return { r: 0, k: -1, d: 0 };
  }
  const coef = (d) => {
    const a = Math.abs(d);
    const s = Math.abs(a - Math.round(a)) < 1e-9 ? String(Math.round(a)) : a.toFixed(3).replace(/0+$/, "");
    return (d < 0 ? "−" : "") + (s === "1" ? "" : s + "·");
  };
  // 一句話說明主項比較的結果
  function why(f, g, c) {
    if (c.r === 0) return `lg f − lg g 只剩常數（或趨近 0 的項），所以 f/g 夾在兩個正常數之間，<b>f = Θ(g)</b>`;
    const dir = c.r > 0 ? "+∞" : "−∞";
    return `lg f − lg g 的主項是 <b>${coef(c.d)}${BASIS[c.k]}</b> → ${dir}，所以 f/g → ${c.r > 0 ? "∞" : "0"}，<b>f = ${c.r > 0 ? "ω" : "o"}(g)</b>`;
  }
  const fmtU = (v) => (v === 0 ? "0" : v >= 1e6 ? v.toExponential(2) : v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v >= 0.01 ? String(+v.toPrecision(3)) : v.toExponential(2));
  const fmtC = (v) => (v < 0 ? "−" + fmtU(-v) : fmtU(v));

  // 下拉選單
  function select(player, items, value, label) {
    if (label) {
      const s = document.createElement("span");
      s.textContent = label;
      player.toolbar.appendChild(s);
    }
    const el = document.createElement("select");
    el.className = "vinput";
    items.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; el.appendChild(o); });
    el.value = value;
    player.toolbar.appendChild(el);
    return el;
  }
  const errFrame = (msg) => ({ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null });

  /* =================================================================
     動畫 1：比較兩個函數
     ================================================================= */
  register("asym-compare", function (root) {
    const W = 720, H = 500;
    const PX0 = 70, PX1 = 490, TY0 = 46, TY1 = 226, BY0 = 286, BY1 = 436, SX = 516;
    const player = new Player(root, {
      title: "Asymptotic Comparison 比較兩個函數的成長",
      width: W, height: H, code: CODE_CMP, wide: true,
      legend: [["compare", "f(n)"], ["active", "g(n)"], ["new", "lg(f/g)"], ["visited", "n₀ 與 c"], ["found", "n ≥ n₀ 都成立的區段"]],
    });

    function build(f, g, X) {
      const xs = [];
      for (let x = 2; x <= X; x++) xs.push(x);
      const step = X > 64 ? 4 : 1;
      const sx = (x) => PX0 + (PX1 - PX0) * (x - 2) / (X - 2);
      const fv = xs.map(f.v), gv = xs.map(g.v);
      const lr = xs.map((x, i) => fv[i] - gv[i]);
      const lrAt = (x) => lr[x - 2];
      // 上圖的 y 範圍：其中一條爆掉時，以另一條的 3 倍為上限，避免慢的那條被壓扁
      const mf = Math.max(...fv.filter(isFinite)), mg = Math.max(...gv.filter(isFinite));
      const ymin = Math.min(0, ...fv, ...gv);
      let ymax = Math.min(Math.max(mf, mg), Math.max(3 * Math.min(mf, mg), 8));
      if (ymax - ymin < 4) ymax = ymin + 4;
      const sy = (v) => TY1 - (TY1 - TY0) * (v - ymin) / (ymax - ymin);
      // 下圖（比值）的範圍
      let rlo = Math.floor(Math.max(Math.min(0, ...lr), -64)), rhi = Math.ceil(Math.min(Math.max(0, ...lr), 64));
      if (rhi - rlo < 4) { if (rhi > 0) rhi = rlo + 4; else rlo = rhi - 4; }
      const ry = (v) => BY1 - (BY1 - BY0) * (v - rlo) / (rhi - rlo);   // 不夾住：超出範圍的部分由 curve() 截斷
      return { xs, step, sx, sy, ry, fv, gv, lr, lrAt, ymin, ymax, rlo, rhi, X };
    }

    // 折線：點用很小的圓，邊每段跨兩格互相重疊（避免端點裁切出縫）
    function curve(nodes, edges, tag, pts, state, clipLo, clipHi) {
      const ids = [];
      for (let i = 0; i < pts.length; i++) {
        let [x, y] = pts[i];
        if (!isFinite(y)) break;
        if (y < clipHi || y > clipLo) {
          // 超出框：和上一點內插出邊界上的點，畫到這裡為止
          if (i > 0) {
            const [px, py] = pts[i - 1];
            const yy = y < clipHi ? clipHi : clipLo;
            x = px + (x - px) * (yy - py) / (y - py);
            y = yy;
            ids.push(tag + i);
            nodes.push({ id: tag + i, label: "", x, y, r: 0.5, state });
          }
          break;
        }
        ids.push(tag + i);
        nodes.push({ id: tag + i, label: "", x, y, r: 0.5, state });   // 點和線同色，才不會在線上留下灰點
      }
      for (let k = 0; k + 1 < ids.length; k++) edges.push({ from: ids[k], to: ids[k + 1], state });   // 端點的小圓和線同色，接縫看不出來
      return ids.length < pts.length;   // true：曲線超出框
    }

    let F, G, X, M, conc;
    function frame(caption, line, o = {}) {
      const nodes = [], edges = [], labels = [];
      const seg = (id, x1, y1, x2, y2, state, dashed) => { nodes.push({ id: id + "a", label: "", x: x1, y: y1, r: 0.5, state }, { id: id + "b", label: "", x: x2, y: y2, r: 0.5, state }); edges.push({ from: id + "a", to: id + "b", state, dashed: !!dashed }); };
      // 座標軸
      seg("tx", PX0, TY1, PX1, TY1, "muted"); seg("ty", PX0, TY1, PX0, TY0, "muted");
      seg("bx", PX0, BY1, PX1, BY1, "muted"); seg("by", PX0, BY1, PX0, BY0, "muted");
      labels.push({ id: "tT", x: PX0, y: 22, text: "上：lg f(n)、lg g(n)（縱軸是對數座標）", cls: "title", anchor: "start" });
      labels.push({ id: "bT", x: PX0, y: 262, text: "下：lg(f(n)/g(n))，水平代表比值固定", cls: "title", anchor: "start" });
      const ticks = M.X === 16 ? [2, 8, 16] : M.X === 64 ? [2, 16, 32, 48, 64] : [2, 64, 128, 192, 256];
      ticks.forEach((x) => {
        labels.push({ id: "xt" + x, x: M.sx(x), y: BY1 + 16, text: "2^" + x });
      });
      labels.push({ id: "xn", x: PX1, y: BY1 + 36, text: "n（橫軸也是對數座標）", anchor: "end" });
      labels.push({ id: "yt0", x: PX0 - 6, y: TY1, text: "2^" + Math.round(M.ymin), anchor: "end" });
      labels.push({ id: "yt1", x: PX0 - 6, y: TY0, text: "2^" + fmtC(M.ymax), anchor: "end" });
      labels.push({ id: "rt0", x: PX0 - 6, y: BY1, text: "2^" + String(M.rlo).replace("-", "−"), anchor: "end" });
      labels.push({ id: "rt1", x: PX0 - 6, y: BY0, text: "2^" + M.rhi, anchor: "end" });
      // 比值 = 1 的基準線
      if (M.rlo < 0 && M.rhi > 0) {
        seg("one", PX0, M.ry(0), PX1, M.ry(0), "muted", true);
        labels.push({ id: "oneT", x: PX0 - 6, y: M.ry(0), text: "1", anchor: "end" });
      }
      const pick = (arr) => M.xs.map((x, i) => [x, arr[i]]).filter(([x], i) => i % M.step === 0 || x === M.X);
      const cut = { f: false, g: false };
      if (o.f) cut.f = curve(nodes, edges, "f", pick(M.fv).map(([x, v]) => [M.sx(x), M.sy(v)]), "compare", TY1 + 0.01, TY0 - 0.01);
      if (o.g) cut.g = curve(nodes, edges, "g", pick(M.gv).map(([x, v]) => [M.sx(x), M.sy(v)]), "active", TY1 + 0.01, TY0 - 0.01);
      if (o.r) curve(nodes, edges, "r", pick(M.lr).map(([x, v]) => [M.sx(x), M.ry(v)]), "new", BY1 + 1, BY0 - 1);
      // n0 與 c
      if (o.n0 && o.n0 <= M.X) {
        seg("n0", M.sx(o.n0), TY0, M.sx(o.n0), BY1, "visited", true);
        labels.push({ id: "n0T", x: SX, y: 222, text: "n₀ = 2^" + o.n0 + "（虛線）", anchor: "start", cls: "strong" });
        const hit = M.xs.map((x, i) => [x, M.lr[i]]).filter(([x], i) => x >= o.n0 && (i % M.step === 0 || x === M.X || x === o.n0));
        curve(nodes, edges, "h", hit.map(([x, v]) => [M.sx(x), M.ry(v)]), "found", BY1 + 1, BY0 - 1);
      }
      if (o.ctext) labels.push({ id: "cT", x: SX, y: 248, text: o.ctext, anchor: "start" });
      (o.cs || []).forEach((lc, i) => {
        if (lc < M.rlo || lc > M.rhi) return;
        seg("c" + i, PX0, M.ry(lc), PX1, M.ry(lc), "visited", true);
      });
      // 右側說明欄
      const sw = (id, y, state) => { nodes.push({ id, label: "", x: SX + 8, y, shape: "box", w: 16, h: 5, state }); };
      sw("swf", 40, "compare"); labels.push({ id: "sf", x: SX + 22, y: 40, text: "f(n) = " + F.name, anchor: "start" });
      sw("swg", 62, "active"); labels.push({ id: "sg", x: SX + 22, y: 62, text: "g(n) = " + G.name, anchor: "start" });
      if (cut.f || cut.g) labels.push({ id: "cut", x: SX, y: 86, text: (cut.f ? "f" : "") + (cut.f && cut.g ? "、" : "") + (cut.g ? "g" : "") + " 衝出上圖的框", anchor: "start", cls: "warn" });
      if (o.lgline) {
        labels.push({ id: "lfh", x: SX, y: 116, text: "lg f =", cls: "title", anchor: "start" });
        labels.push({ id: "lf", x: SX + 10, y: 138, text: F.lgt, anchor: "start" });
        labels.push({ id: "lgh", x: SX, y: 166, text: "lg g =", cls: "title", anchor: "start" });
        labels.push({ id: "lg", x: SX + 10, y: 188, text: G.lgt, anchor: "start" });
      }
      if (o.verdict) {
        labels.push({ id: "vh", x: SX, y: 290, text: "結論", cls: "title", anchor: "start" });
        ["O", "Ω", "Θ", "o", "ω"].forEach((s, i) => {
          const ok = o.verdict[i];
          labels.push({ id: "vs" + i, x: SX, y: 316 + i * 24, text: `f = ${s}(g)`, anchor: "start", cls: "strong" });
          labels.push({ id: "vr" + i, x: SX + 120, y: 316 + i * 24, text: ok ? "成立" : "不成立", anchor: "start", cls: ok ? "ok" : "warn" });
        });
      }
      return { nodes, edges, labels, caption, line };
    }

    function run(fid, gid, Xs) {
      F = byId(fid); G = byId(gid); X = Xs;
      M = build(F, G, X);
      const r = new Recorder();
      const nm = (h) => `<b>${esc(h.name)}</b>`;
      r.push(frame(`比較 f(n) = ${nm(F)} 和 g(n) = ${nm(G)}，n 從 4 取到 2<sup>${X}</sup>。橫軸是 lg n、縱軸是 lg f(n)，兩個軸都是對數座標，函數差幾個數量級也畫得下。先畫 f。`, null, { f: true }));
      r.push(frame(`再畫 g。${M.fv[M.fv.length - 1] > M.gv[M.gv.length - 1] ? "在最右邊 f 比 g 高" : M.fv[M.fv.length - 1] < M.gv[M.gv.length - 1] ? "在最右邊 g 比 f 高" : "兩條線在最右邊一樣高"}，但「右邊誰高」不等於漸近關係，要看<b>比值的趨勢</b>。`, null, { f: true, g: true }));
      const last = M.lr[M.lr.length - 1], mid = M.lrAt(Math.max(2, Math.floor(X / 2)));
      r.push(frame(`下圖畫 lg(f/g) = lg f − lg g（程式的 lr[x]）：對數座標下相除變成相減。往上衝代表 f/g → ∞，往下掉代表 f/g → 0，趨於水平代表比值趨近常數。最右邊 lg(f/g) ≈ ${fmtC(last)}，中段 ≈ ${fmtC(mid)}。`, LC.lr, { f: true, g: true, r: true }));

      if (F.osc || G.osc) {
        const peaks = M.lr.filter((v) => v > 2).length, dips = M.lr.filter((v) => v < -2).length;
        if (F.osc && G.osc) {
          r.push(frame(`f 和 g 是同一個函數，比值永遠是 1：取 c₁ = c₂ = 1、n₀ = 4，<b>f = Θ(g)</b>。`, LC.t, { f: true, g: true, r: true, n0: 2, verdict: [1, 1, 1, 0, 0] }));
          return r.frames;
        }
        r.push(frame(`比值上下亂跳，沒有趨勢：${peaks} 個取樣點的 f/g &gt; 4、${dips} 個 &lt; 1/4。sin n 會無限多次接近 1，也會無限多次接近 −1，所以 n<sup>sin n</sup> 的高峰越來越高、低谷越來越低，<b>極限不存在</b>，classify 這種「看主項」的方法也用不上。`, null, { f: true, g: true, r: true }));
        const other = F.osc ? G : F;
        const c = classify(T({ 5: 2 }), other.t);
        if (c.r < 0) {
          const verdict = F.osc ? [1, 0, 0, 1, 0] : [0, 1, 0, 0, 1];
          r.push(frame(`雖然極限不存在，但 n<sup>1+sin n</sup> ≤ n² 一定成立，而 ${esc(other.name)} 長得比 n² 快（lg n² − lg(${esc(other.name)}) 的主項是 ${coef(c.d)}${BASIS[c.k]} → −∞），所以 ${F.osc ? "f = o(g)" : "g = o(f)"}。<b>沒有極限不代表不能比</b>，夾擠也行。`, LC.clsRet, { f: true, g: true, r: true, verdict }));
        } else {
          r.push(frame(`再大的 c 都擋不住高峰：不管 c 多大，總有 n 讓 f(n) &gt; c·g(n)，所以 <b>f ≠ O(g)</b>；同理低谷讓 <b>f ≠ Ω(g)</b>。兩者<b>不可比較</b>，這就是「O 不是全序」的反例。`, null, { f: true, g: true, r: true, verdict: [0, 0, 0, 0, 0] }));
        }
        return r.frames;
      }

      const c = classify(F.t, G.t);
      r.push(frame(`先用極限判斷（程式的 classify）：把兩個函數取 lg 寫成基底的組合。${why(F, G, c)}。`, [LC.clsD, c.r === 0 ? LC.clsZero : LC.clsRet], { f: true, g: true, r: true, lgline: true }));
      const findStart = (lo, hi) => { let x0 = X + 1; for (let x = X; x >= 2; x--) { const v = M.lrAt(x); if (v < lo || v > hi) break; x0 = x; } return x0; };
      if (c.r < 0) {
        const x0 = findStart(-Infinity, 0);
        if (x0 > X) {
          r.push(frame(`f = o(g)，所以取 c = 1 一定找得到 n₀。可是在 2<sup>${X}</sup> 以內，f/g 到最後還 &gt; 1（下圖最右邊仍在基準線上方），<b>n₀ 比 2<sup>${X}</sup> 還大</b>。把範圍改大一點再試試：漸近關係只管「n 夠大」，小範圍的圖會騙人。`, LC.o, { f: true, g: true, r: true, lgline: true, cs: [0] }));
        } else {
          const x1 = findStart(-Infinity, -10);
          r.push(frame(`f = o(g) ⇒ f = O(g)。取 c = 1，從最右邊往左找，最後一個 f/g &gt; 1 的點之後全部 ≤ 1：<b>n₀ = 2<sup>${x0}</sup></b>，n ≥ n₀ 時 f(n) ≤ 1·g(n)。${x1 <= X ? `little-o 要求<b>每個</b> c 都找得到 n₀：例如 c = 1/1024 時，n₀ = 2<sup>${x1}</sup>。` : ""}`, LC.o, { f: true, g: true, r: true, lgline: true, n0: x0, cs: [0], ctext: "c = 1" }));
        }
        r.push(frame(`結論：f = O(g)、f = o(g)；f/g → 0，任何正常數 c 都會被比值追過，所以 f ≠ Ω(g)、f ≠ Θ(g)、f ≠ ω(g)。`, null, { f: true, g: true, r: true, n0: x0 <= X ? x0 : 0, cs: [0], ctext: x0 <= X ? "c = 1" : "", verdict: [1, 0, 0, 1, 0] }));
      } else if (c.r > 0) {
        const x0 = findStart(0, Infinity);
        if (x0 > X) {
          r.push(frame(`f = ω(g)，取 c = 1 一定找得到 n₀，但在 2<sup>${X}</sup> 以內 f/g 還沒超過 1，<b>n₀ 比 2<sup>${X}</sup> 大</b>。把範圍改大再看。`, LC.w, { f: true, g: true, r: true, lgline: true, cs: [0] }));
        } else {
          r.push(frame(`f = ω(g) ⇒ f = Ω(g)。取 c = 1，從右往左找，f/g ≥ 1 從 <b>n₀ = 2<sup>${x0}</sup></b> 起一直成立，n ≥ n₀ 時 f(n) ≥ 1·g(n)。`, LC.w, { f: true, g: true, r: true, lgline: true, n0: x0, cs: [0], ctext: "c = 1" }));
        }
        r.push(frame(`結論：f = Ω(g)、f = ω(g)；f/g → ∞，不會被任何常數 c 蓋住，所以 f ≠ O(g)、f ≠ Θ(g)、f ≠ o(g)。`, null, { f: true, g: true, r: true, n0: x0 <= X ? x0 : 0, cs: [0], ctext: x0 <= X ? "c = 1" : "", verdict: [0, 1, 0, 0, 1] }));
      } else {
        const L = M.lrAt(X);
        const x0 = findStart(L - 1, L + 1);
        let lo = L, hi = L;
        for (let x = x0; x <= X; x++) { lo = Math.min(lo, M.lrAt(x)); hi = Math.max(hi, M.lrAt(x)); }
        r.push(frame(`f/g 趨近常數 L ≈ ${fmtC(Math.pow(2, L))}。從右往左找，f/g 落在 L/2 到 2L 之間（lg 差 ±1）從 <b>n₀ = 2<sup>${x0}</sup></b> 開始一直成立。`, LC.t, { f: true, g: true, r: true, lgline: true, n0: x0 }));
        r.push(frame(`在 n ≥ n₀ 的範圍取比值的最小、最大值：<b>c₁ = ${fmtC(Math.pow(2, lo))}、c₂ = ${fmtC(Math.pow(2, hi))}</b>，c₁·g(n) ≤ f(n) ≤ c₂·g(n)。c 和 n₀ 不唯一：n₀ 取大一點，c 就能更接近 L。`, LC.tc, { f: true, g: true, r: true, lgline: true, n0: x0, cs: [lo, hi], ctext: `c₁ = ${fmtC(Math.pow(2, lo))}，c₂ = ${fmtC(Math.pow(2, hi))}` }));
        r.push(frame(`結論：f = Θ(g)，所以同時 f = O(g)、f = Ω(g)；比值趨近正常數，不是 0 也不是 ∞，所以 f ≠ o(g)、f ≠ ω(g)。`, null, { f: true, g: true, r: true, n0: x0, cs: [lo, hi], ctext: `c₁ = ${fmtC(Math.pow(2, lo))}，c₂ = ${fmtC(Math.pow(2, hi))}`, verdict: [1, 1, 1, 0, 0] }));
      }
      return r.frames;
    }

    const opts = FN.map((f) => [f.id, f.name]);
    const sf = select(player, opts, "p2a", "f");
    const sg = select(player, opts, "n2", "g");
    const sx = select(player, [["16", "n ≤ 2^16"], ["64", "n ≤ 2^64"], ["256", "n ≤ 2^256"]], "64");
    const go = () => player.load(run(sf.value, sg.value, +sx.value));
    const btn = (label, fn, v) => ui.button(player, label, fn, v || "primary");
    btn("比較", () => {
      if (!byId(sf.value) || !byId(sg.value) || ![16, 64, 256].includes(+sx.value)) { player.load([errFrame("請從清單選擇函數與範圍。")], { autoplay: false }); return; }
      const a = byId(sf.value), b = byId(sg.value);
      if ((a.osc || b.osc) && a.id !== b.id) {
        const o = a.osc ? b : a, c = classify(T({ 5: 2 }), o.t), between = o.t[0] === 0 && o.t[1] === 0 && o.t[2] === 0 && o.t[3] === 0 && o.t[4] === 0 && o.t[5] > 0 && o.t[5] < 2;
        if (!(c.r < 0 || between)) {
          player.load([errFrame(`n^(1+sin n) 只和 n^0.1～n lg n 這類 n<sup>ε</sup> 到 n<sup>2−ε</sup> 之間的函數（不可比較），或比 n² 快的函數（夾擠得 o）比較；和 ${esc(o.name)} 比要看 sin n 多接近 ±1，超出這個動畫的範圍。`)], { autoplay: false });
          return;
        }
      }
      go();
    });
    [["3n²+10n vs n²", "p2a", "n2", 64], ["lg n vs n^0.1", "lg", "n01", 64], ["4^n vs 2^n", "e4", "e2", 16], ["n! vs n^n", "fact", "nn", 64], ["n vs n^(1+sin n)", "n", "osc", 64]].forEach(([t, a, b, x]) =>
      btn(t, () => { sf.value = a; sg.value = b; sx.value = String(x); go(); }, "ghost"));
    const demo = run("p2a", "n2", 64);
    demo[0].caption = iconHTML("play") + " 按播放看示範：3n² + 10n 和 n² 是同一級，一步一步找出 c₁、c₂、n₀。也可以從清單選兩個函數再按「比較」。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     動畫 2：把一組函數依成長速度排序（插入排序）
     ================================================================= */
  register("asym-sort", function (root) {
    const W = 660, ROWH = 40, Y0 = 60, BX = 120, BW = 190, KX = 330;
    const player = new Player(root, {
      title: "Ordering by Growth 依成長速度排序",
      width: W, height: 420, code: CODE_SORT, wide: true,
      legend: [["active", "正在插入的 key"], ["compare", "和 key 比較"], ["found", "已排好的部分"], ["new", "剛插入"]],
    });

    let arr = [];
    function frame(caption, line, o = {}) {
      const nodes = [], labels = [], edges = [];
      labels.push({ id: "h", x: BX, y: 26, text: "由慢（上）到快（下）", cls: "title" });
      arr.forEach((f, i) => {
        if (!f) return;
        const isKey = o.key && f === o.key;
        const x = isKey ? KX + BW / 2 : BX;
        const y = isKey ? Y0 + o.keyRow * ROWH : Y0 + i * ROWH;
        let st = "default";
        if (o.sorted != null && i <= o.sorted) st = "found";
        if (o.cmp === i) st = "compare";
        if (o.fresh === i) st = "new";
        if (isKey) st = "active";
        nodes.push({ id: "b" + f.id, label: shortName(f), x, y, shape: "box", w: BW, h: 30, state: st });
      });
      if (o.key && !arr.includes(o.key)) {
        nodes.push({ id: "b" + o.key.id, label: shortName(o.key), x: KX + BW / 2, y: Y0 + o.keyRow * ROWH, shape: "box", w: BW, h: 30, state: "active" });
      }
      if (o.key) labels.push({ id: "kT", x: KX + BW / 2, y: Y0 + o.keyRow * ROWH - 26, text: "key", cls: "title" });
      if (o.lines) o.lines.forEach((t, i) => labels.push({ id: "w" + i, x: KX - 30, y: Y0 + (o.keyRow + 1) * ROWH + 4 + i * 22, text: t, anchor: "start", cls: i === o.lines.length - 1 ? "strong" : "" }));
      if (o.rel) o.rel.forEach((t, i) => labels.push({ id: "rel" + i, x: BX + BW / 2 + 16, y: Y0 + i * ROWH + ROWH / 2, text: t, anchor: "start", cls: "strong" }));
      return { nodes, edges, labels, caption, line };
    }

    function run(ids) {
      arr = ids.map(byId);
      const m = arr.length;
      player.resize(W, Math.max(300, Y0 + m * ROWH + 80));
      const r = new Recorder();
      r.push(frame(`要排序的 ${m} 個函數。比較兩個函數時取 lg，看 lg f − lg g 的主項（程式的 classify），主項係數 &gt; 0 就是 f 長得比較快。用插入排序：左邊（上面）一段是已排好的。`, null, { sorted: 0 }));
      for (let i = 1; i < m; i++) {
        const key = arr[i];
        arr[i] = null;
        let j = i - 1;
        r.push(frame(`取出第 ${i + 1} 個函數 <b>${esc(key.name)}</b> 當 key，要插進上面已排好的 ${i} 個裡。`, LS.key, { key, keyRow: i, sorted: i - 1 }));
        while (j >= 0) {
          const c = classify(arr[j].t, key.t);
          const lines = [`lg(${shortName(arr[j])}) = ${arr[j].lgt}`, `lg(${shortName(key)}) = ${key.lgt}`,
            c.r > 0 ? `${shortName(arr[j])} 比較快 → 往下挪` : c.r < 0 ? `${shortName(arr[j])} 比較慢 → 停` : "同一級（Θ）→ 停"];
          const reason = why(arr[j], key, c).replace(/f = ([oωΘ])\(g\)/, `${esc(arr[j].name)} = $1(${esc(key.name)})`);
          if (c.r > 0) {
            r.push(frame(`比較 <b>${esc(arr[j].name)}</b> 和 key：${reason}。${esc(arr[j].name)} 長得比較快，要排在 key 後面，往下挪一格（下一步會看到它移到第 ${j + 2} 格）。`, [LS.whileL, LS.clsRet, LS.shift], { key, keyRow: i, cmp: j, sorted: i - 1, lines }));
            arr[j + 1] = arr[j]; arr[j] = null;
            j--;
          } else {
            r.push(frame(`比較 <b>${esc(arr[j].name)}</b> 和 key：${reason}。${esc(arr[j].name)} 不比 key 快，key 就放在它下面。`, [LS.whileL, c.r === 0 ? LS.clsZero : LS.clsRet], { key, keyRow: i, cmp: j, sorted: i - 1, lines }));
            break;
          }
        }
        if (j < 0) r.push(frame(`key 比上面所有函數都慢，放到最上面。`, LS.whileL, { key, keyRow: i, sorted: i - 1 }));
        arr[j + 1] = key;
        r.push(frame(`<b>${esc(key.name)}</b> 放進第 ${j + 2} 格，前 ${i + 1} 個已排好。`, LS.put, { sorted: i, fresh: j + 1 }));
      }
      const rel = [];
      for (let i = 0; i + 1 < m; i++) rel.push(classify(arr[i].t, arr[i + 1].t).r === 0 ? "≍ 同級（Θ）" : "≺ 嚴格比較慢（o）");
      r.push(frame(`排好了：${arr.map((f) => esc(f.name)).join(" → ")}。右邊標出相鄰兩個的關係：≺ 代表上面是下面的 o（嚴格比較慢），≍ 代表同一級 Θ。`, null, { sorted: m - 1, rel }));
      return r.frames;
    }

    const PRE = {
      "常見階層": ["n2", "lg", "e2", "one", "nlg", "fact", "sqrt", "n"],
      "陷阱題": ["nlgn", "lgstar", "lgfact", "nlgn1", "e4", "sqlg", "nlglg", "nn"],
      "指數之間": ["nn", "e3", "nlgn", "fact", "e2", "ne2", "e4", "e2sq"],
      "同級的多項式": ["n3", "p2b", "n", "n2", "p2a", "nlg", "lgfact"],
    };
    let cur = PRE["常見階層"].slice();
    const listBox = () => cur.map((id) => byId(id).name).join("、");
    const show = (msg) => player.load([frame(msg, null, {})], { autoplay: false });
    const sel = select(player, FN.filter((f) => !f.osc).map((f) => [f.id, f.name]), "lg2");
    const btn = (label, fn, v) => ui.button(player, label, fn, v || "primary");
    const preview = (msg) => { arr = cur.map(byId); player.resize(W, Math.max(300, Y0 + Math.max(1, cur.length) * ROWH + 80)); show(msg); };
    btn("加入", () => {
      const f = byId(sel.value);
      if (!f || f.osc) { player.load([errFrame("請從清單選擇函數。")], { autoplay: false }); return; }
      if (cur.includes(f.id)) { arr = []; player.load([errFrame(`${esc(f.name)} 已經在清單裡了。目前：${esc(listBox())}`)], { autoplay: false }); return; }
      if (cur.length >= 8) { arr = []; player.load([errFrame(`最多 8 個函數（畫面放得下、步驟不超過約 40 步）。先按「清空」再重選。`)], { autoplay: false }); return; }
      cur.push(f.id);
      preview(`加入 <b>${esc(f.name)}</b>，目前 ${cur.length} 個。按「排序」開始。`);
    });
    btn("清空", () => { cur = []; arr = []; player.resize(W, 300); show("清單已清空。從下拉選單選函數，按「加入」（2～8 個）。"); }, "ghost");
    btn("排序", () => {
      if (cur.length < 2) { arr = []; player.load([errFrame(`至少要 2 個函數才能排序，目前 ${cur.length} 個。`)], { autoplay: false }); return; }
      player.load(run(cur));
    });
    Object.keys(PRE).forEach((k) => btn(k, () => { cur = PRE[k].slice(); player.load(run(cur)); }, "ghost"));
    const demo = run(cur);
    demo[0].caption = iconHTML("play") + " 按播放看示範：8 個常見函數用插入排序排好。也可以用下拉選單加入函數、按「排序」，或點右邊的題組。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  // 圖：O、Ω、Θ 的定義（三個小圖）
  figure("asymptotic-notation-bounds", () => {
    const nodes = [], edges = [], labels = [];
    const PW = 190, PH = 150, TOP = 40;
    const line = (id, pts, state, dashed) => {
      pts.forEach(([x, y], i) => nodes.push({ id: id + i, label: "", x, y, r: 0.5, state }));
      for (let i = 0; i + 1 < pts.length; i++) edges.push({ from: id + i, to: id + (i + 1), state, dashed: !!dashed });
    };
    const panel = (k, title, ups, los, f, n0) => {
      const ox = 30 + k * 215, oy = TOP;
      line("ax" + k, [[ox, oy + PH], [ox + PW, oy + PH]], "muted");
      line("ay" + k, [[ox, oy + PH], [ox, oy]], "muted");
      labels.push({ id: "t" + k, x: ox + PW / 2, y: 18, text: title, cls: "strong" });
      const P = (fn) => { const a = []; for (let i = 0; i <= 24; i++) { const t = i / 24; a.push([ox + 6 + t * (PW - 10), oy + PH - fn(t)]); } return a; };
      line("f" + k, P(f), "compare");
      const ends = (a) => [a[0], a[a.length - 1]];   // c·g 是直線，只用兩端點，虛線才不會被重疊的線段蓋掉
      if (ups) line("u" + k, ends(P(ups[0])), "active", true);
      if (los) line("l" + k, ends(P(los[0])), "visited", true);
      const nx = ox + 6 + n0 * (PW - 10);
      line("n" + k, [[nx, oy + PH], [nx, oy + 8]], "muted", true);
      labels.push({ id: "n0" + k, x: nx, y: oy + PH + 16, text: "n₀" });
      labels.push({ id: "fl" + k, x: ox + PW, y: oy + PH - f(1) + (k === 1 ? -12 : 12), text: "f(n)", anchor: "end" });
      if (ups) labels.push({ id: "ul" + k, x: ox + PW - 6, y: oy + PH - ups[0](1) - 12, text: ups[1], anchor: "end" });
      if (los) labels.push({ id: "ll" + k, x: ox + PW, y: oy + PH - los[0](1) + 14, text: los[1], anchor: "end" });
    };
    // f 前段有起伏，後段穩定成長
    const f = (t) => 22 + 70 * t + 18 * Math.sin(t * 14) * Math.max(0, 0.45 - t) * 2;
    panel(0, "f = O(g)", [(t) => 30 + 96 * t, "c·g(n)"], null, f, 0.42);
    panel(1, "f = Ω(g)", null, [(t) => 8 + 52 * t, "c·g(n)"], f, 0.42);
    panel(2, "f = Θ(g)", [(t) => 30 + 96 * t, "c₂·g(n)"], [(t) => 8 + 52 * t, "c₁·g(n)"], f, 0.42);
    labels.push({ id: "foot", x: 330, y: 228, text: "n₀ 左邊怎樣都可以；n₀ 右邊，f 必須一直待在虛線的那一側（或兩條之間）", cls: "title" });
    return { width: 660, height: 246, nodes, edges, labels };
  });

  // 圖：成長速度階梯
  figure("asymptotic-notation-ladder", () => {
    const nodes = [], edges = [], labels = [];
    const rows = [
      ["常數", "1、n^(1/lg n) = 2", "muted"],
      ["比 lg 還慢", "lg* n ≺ lg lg n", "visited"],
      ["polylog", "lg n ≺ lg² n ≺ lg^k n", "visited"],
      ["次多項式", "2^√(lg n)、2^√(2 lg n)", "compare"],
      ["多項式", "n^0.1 ≺ √n ≺ n ≺ n lg n ≺ n² ≺ n³", "compare"],
      ["超多項式", "n^(lg lg n) ≺ n^(lg n) ≺ 2^√n", "active"],
      ["指數", "2^n ≺ n·2^n ≺ 3^n ≺ 4^n", "active"],
      ["階乘以上", "n! ≺ n^n ≺ 2^(2^n)", "removed"],
    ];
    rows.forEach(([a, b, st], i) => {
      const y = 30 + i * 40, indent = i * 18;
      nodes.push({ id: "k" + i, label: a, x: 70 + indent, y, shape: "box", w: 120, h: 30, state: st });
      labels.push({ id: "b" + i, x: 140 + indent, y, text: b, anchor: "start" });
      if (i > 0) edges.push({ from: "k" + (i - 1), to: "k" + i, state: "muted", directed: true });
    });
    labels.push({ id: "foot", x: 330, y: 352, text: "越往下長得越快；同一列裡也由左到右遞增（≺ 表示嚴格比較慢，也就是 o）", cls: "title" });
    return { width: 660, height: 370, nodes, edges, labels };
  });
})();
