/* =====================================================================
   Floyd-Warshall 演算法 主題的視覺化
   - fw-run : 輸入有向加權邊（可含負邊，≤ 6 個頂點），左邊畫圖、右邊畫 D 矩陣（可切換 Π），
              逐個 k 逐格檢查 d[i][k] + d[k][j] < d[i][j]；每輪結束顯示 D(k)；
              可切換成遞移閉包（布林）版；負環時對角線標紅；跑完可查詢路徑（沿 Π 往回）
   - 靜態圖：子問題的兩種情況、迴圈順序的反例、Π 重建路徑、負環與對角線、遞移閉包
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/gen_code.py 從 code/algorithms/floyd-warshall.c 原封不動抽出
  const CODE_FW = [
    // <code-fw>
    "void initFW(void) {",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++) {",
    "      d[i][j] = (i == j) ? 0 : w[i][j];                 /* D(0) = W，對角線 0 */",
    "      pi[i][j] = (i != j && w[i][j] != INF) ? i : NIL;  /* 有邊 i→j：j 的前一站是 i */",
    "    }",
    "}",
    "",
    "void floydWarshall(void) {",
    "  for (int k = 0; k < n; k++)              /* 第 k 輪：多允許 k 當中繼點 */",
    "    for (int i = 0; i < n; i++)",
    "      for (int j = 0; j < n; j++)",
    "        if (d[i][k] != INF && d[k][j] != INF &&",
    "            d[i][k] + d[k][j] < d[i][j]) { /* 先到 k 再到 j 比較短 */",
    "          d[i][j] = d[i][k] + d[k][j];",
    "          pi[i][j] = pi[k][j];             /* j 的前一站改成 k⇝j 那段的前一站 */",
    "        }",
    "}",
    "",
    "int hasNegCycle(void) {",
    "  for (int i = 0; i < n; i++)",
    "    if (d[i][i] < 0) return 1;             /* 對角線變負：i 在某個負環上 */",
    "  return 0;",
    "}",
    "",
    "void printPath(int i, int j) {",
    "  if (i == j) printf(\"%d\", i + 1);",
    "  else if (pi[i][j] == NIL) printf(\"（%d 走不到 %d）\", i + 1, j + 1);",
    "  else {",
    "    printPath(i, pi[i][j]);                /* 先印 i 到 j 的前一站 */",
    "    printf(\" → %d\", j + 1);",
    "  }",
    "}",
    // </code-fw>
  ];
  const CODE_TC = [
    // <code-tc>
    "void transitiveClosure(void) {",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++)",
    "      t[i][j] = (w[i][j] != INF);          /* T(0)：有邊 i→j 才是 1 */",
    "  for (int k = 0; k < n; k++)",
    "    for (int i = 0; i < n; i++)",
    "      for (int j = 0; j < n; j++)",
    "        t[i][j] = t[i][j] || (t[i][k] && t[k][j]);   /* 經過 k 也走得到 */",
    "}",
    // </code-tc>
  ];
  const lnF = (s) => CODE_FW.findIndex((l) => l.includes(s)) + 1;
  const lnT = (s) => CODE_TC.findIndex((l) => l.includes(s)) + 1;
  const LF = {
    init: [lnF("d[i][j] = (i == j) ? 0 : w[i][j];"), lnF("pi[i][j] = (i != j && w[i][j] != INF) ? i : NIL;")],
    round: lnF("第 k 輪：多允許 k 當中繼點"),
    test: [lnF("if (d[i][k] != INF && d[k][j] != INF &&"), lnF("d[i][k] + d[k][j] < d[i][j]) {")],
    upd: [lnF("if (d[i][k] != INF && d[k][j] != INF &&"), lnF("d[i][k] + d[k][j] < d[i][j]) {"), lnF("d[i][j] = d[i][k] + d[k][j];"), lnF("pi[i][j] = pi[k][j];")],
    neg: lnF("if (d[i][i] < 0) return 1;"),
    noneg: lnF("return 0;"),
    pbase: lnF("if (i == j) printf"),
    pnil: lnF("else if (pi[i][j] == NIL)"),
    prec: lnF("printPath(i, pi[i][j]);"),
    pout: lnF("printf(\" → %d\", j + 1);"),
  };
  const LT = {
    init: lnT("t[i][j] = (w[i][j] != INF);"),
    round: lnT("for (int k = 0; k < n; k++)"),
    upd: lnT("t[i][j] = t[i][j] || (t[i][k] && t[k][j]);"),
  };

  const W = 960, H = 462, MAXV = 6, MAXE = 15, INF = Infinity, MAXSTEP = 120;
  const MX0 = 520, CW = 62, MY0 = 96, RH = 42;          // 矩陣：第一格中心、格寬、格高
  const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶" };
  const sup = (k) => "⁽" + SUP[k] + "⁾";
  const fmt = (x) => (x === INF ? "∞" : x < 0 ? "−" + -x : String(x));
  const wp = (x) => (x < 0 ? "(" + fmt(x) + ")" : fmt(x));
  const PRESET = {
    demo: { text: "1>2:4 2>3:-2 2>4:6 3>4:3 3>1:7 4>1:2",
      pos: { 1: [60, 330], 2: [210, 60], 3: [210, 235], 4: [360, 330] } },
    exam: { text: "A>B:10 A>C:-5 C>B:4 B>D:5 D>C:2 D>A:3",
      pos: { A: [60, 330], B: [210, 60], C: [210, 235], D: [360, 330] } },
    neg: { text: "1>2:1 2>3:-4 3>1:2 3>4:5",
      pos: { 1: [70, 90], 2: [330, 90], 3: [200, 250], 4: [360, 330] } },
    six: { text: "2>1:1 3>2:2 4>1:-4 2>4:2 1>5:-1 5>2:7 4>5:3 6>2:5 6>3:10 3>6:-8",
      pos: { 1: [170, 205], 2: [320, 205], 3: [370, 60], 4: [60, 345], 5: [60, 60], 6: [370, 345] } },
  };

  // 邊權標在線段中點旁，往「行進方向的左手邊」偏移：反向的兩條邊會落在線的兩側
  function weightLabel(id, p, q, text, cls, off) {
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const nx = dy / len, ny = -dx / len, dd = off || 13;
    return { id, x: mx + nx * dd, y: my + ny * dd, text, cls: cls || "", anchor: "middle" };
  }

  register("fw-run", function (root) {
    const player = new Player(root, {
      title: "Floyd-Warshall 逐輪填 D 矩陣",
      width: W, height: H, code: CODE_FW, wide: true,
      legend: [["active", "中繼點 k／這一步更新"], ["visited", "第 k 列、第 k 行（中繼點的來源）"], ["compare", "正在比較的三格"], ["new", "這一輪改過的格子"], ["found", "完成"], ["removed", "負環（對角線 < 0）"]],
    });

    let V = [], E = [], pos = [];
    let mode = "fw", view = "D", perCell = true, lastKind = "run", lastQuery = null, result = null;

    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 1>2:4 2>3:-2（起點>終點:權重）。";
      if (toks.length > MAXE) return `最多 ${MAXE} 條邊，圖才畫得清楚。`;
      const names = [], es = [], seen = new Set();
      for (const t of toks) {
        const mm = /^([A-Za-z0-9])(?:->|>|-)([A-Za-z0-9]):(-?\d+)$/.exec(t);
        if (!mm) return `「${esc(t)}」格式不對，每條邊寫成「起點>終點:權重」，頂點名稱用一個英文字母或數字，例如 1>2:4、B>C:-3。`;
        const [, a, b, ws] = mm, w = +ws;
        if (a === b) return `「${esc(t)}」是自己連到自己（self-loop）。d[i][i] 一開始固定是 0，權重為負時它本身就是負環，請拿掉。`;
        if (w < -99 || w > 99) return `「${esc(t)}」的權重請用 −99～99 的整數。`;
        if (seen.has(a + ">" + b)) return `邊 ${esc(a)}→${esc(b)} 重複輸入了（矩陣一格只能放一個權重）。`;
        seen.add(a + ">" + b);
        [a, b].forEach((x) => { if (!names.includes(x)) names.push(x); });
        es.push({ a, b, w });
      }
      if (names.length > MAXV) return `最多 ${MAXV} 個頂點（現在有 ${names.length} 個），矩陣才放得下。`;
      const num = names.every((x) => /^\d$/.test(x));
      const vs = names.slice().sort((x, y) => (num ? +x - +y : x.localeCompare(y)));
      return { vs, es: es.map((e) => ({ u: vs.indexOf(e.a), v: vs.indexOf(e.b), w: e.w })) };
    }

    function layout() {
      const n = V.length;
      return V.map((x, i) => {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / n + (n === 4 ? Math.PI / 4 : 0);
        return [Math.round(210 + 150 * Math.cos(a)), Math.round(205 + 145 * Math.sin(a))];
      });
    }

    // ---------- 繪製 ----------
    // o: { M:數值矩陣, P:前驅矩陣, show:"D"|"P"|"T", title, k, cells:{"i,j":state}, all, vs, es, l1, l2 }
    function frame(caption, line, o) {
      const nodes = [], edges = [], labels = [], n = V.length;
      for (let v = 0; v < n; v++) nodes.push({ id: "v" + v, label: V[v], x: pos[v][0], y: pos[v][1], r: 20, state: (o.vs || {})[v] || "default" });
      E.forEach((e, j) => {
        const st = (o.es || {})[j] || "default";
        edges.push({ from: "v" + e.u, to: "v" + e.v, state: st, directed: true });
        if (mode === "fw") labels.push(weightLabel("w" + j, pos[e.u], pos[e.v], fmt(e.w), st === "removed" ? "warn" : st === "found" ? "ok" : e.w < 0 ? "strong" : ""));
      });
      labels.push({ id: "mt", x: MX0 - 76, y: 22, text: o.title, cls: "title", anchor: "start" });
      for (let j = 0; j < n; j++) {
        nodes.push({ id: "ch" + j, label: V[j], shape: "box", x: MX0 + j * CW, y: MY0 - 38, w: 30, h: 26, state: j === o.k ? "active" : "muted" });
        nodes.push({ id: "rh" + j, label: V[j], shape: "box", x: MX0 - 50, y: MY0 + j * RH, w: 30, h: 26, state: j === o.k ? "active" : "muted" });
      }
      labels.push({ id: "corner", x: MX0 - 50, y: MY0 - 38, text: "i \\ j", anchor: "middle" });
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          let txt;
          if (o.show === "P") txt = o.P[i][j] < 0 ? "–" : V[o.P[i][j]];
          else if (o.show === "T") txt = o.M[i][j] ? "1" : "0";
          else txt = fmt(o.M[i][j]);
          const key = i + "," + j;
          let st = (o.cells || {})[key];
          if (!st) st = o.k >= 0 && (i === o.k || j === o.k) ? "visited" : (o.all ? o.all(i, j) : "default");
          nodes.push({ id: `c${i}_${j}`, label: txt, shape: "box", x: MX0 + j * CW, y: MY0 + i * RH, w: CW - 6, h: RH - 8, state: st });
        }
      }
      labels.push({ id: "note", x: MX0 - 70, y: MY0 + (n - 1) * RH + 40, text: o.show === "P" ? "π[i][j]：i 到 j 的最短路徑上 j 的前一站" : o.show === "T" ? "1：i 走得到 j；列 = 起點 i，行 = 終點 j" : "列 = 起點 i，行 = 終點 j", anchor: "start" });
      labels.push({ id: "l1", x: 20, y: 404, text: o.l1 || "", cls: "strong", anchor: "start" });
      labels.push({ id: "l2", x: 20, y: 436, text: o.l2 || "", anchor: "start" });
      return { nodes, edges, labels, caption, line };
    }

    const cp = (A) => A.map((r) => r.slice());

    // ---------- 最短距離版 ----------
    function runFW() {
      const r = new Recorder(), n = V.length;
      const d = V.map((x, i) => V.map((y, j) => (i === j ? 0 : INF)));
      const P = V.map(() => V.map(() => -1));
      E.forEach((e) => { d[e.u][e.v] = e.w; P[e.u][e.v] = e.u; });
      const show = view === "P" ? "P" : "D";
      const T = (k) => (show === "P" ? "Π" : "D") + sup(k);
      const push = (cap, line, o) => r.push(frame(cap, line, Object.assign({ M: cp(d), P: cp(P), show, k: -1 }, o)));
      const negE = E.filter((e) => e.w < 0).length;
      push(`初始化 ${show === "P" ? "Π⁽⁰⁾" : "D⁽⁰⁾ = W"}：有邊 i→j 就填邊權，沒有邊填 ∞，對角線填 0（自己到自己不用走）。Π⁽⁰⁾：有邊 i→j 時 π[i][j] = i（j 的前一站就是 i），否則 –。D⁽⁰⁾ 的意思是「<b>不准經過任何中繼點</b>」，只能直接走一條邊。頂點的順序 ${V.map(esc).join("、")} 就是 k 的順序。${negE ? `圖上有 ${negE} 條負邊，Floyd-Warshall 照樣可以用。` : ""}`, LF.init,
        { title: T(0) + (show === "P" ? "：只能直接走一條邊" : " = W：只能直接走一條邊"), l1: `n = ${n}：要跑 ${n} 輪，每輪看 ${n} × ${n} = ${n * n} 格，共 ${n * n * n} 次比較`, l2: "按播放開始第 1 輪" });
      const steps = [];
      let negAt = null;
      for (let k = 0; k < n; k++) {
        const K = esc(V[k]);
        // 先把這一輪實際做一次，記下每次比較（in-place：用的是當下的值）
        const rows = [], ups = [], dStart = cp(d), PStart = cp(P);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          if (d[i][k] === INF || d[k][j] === INF) continue;        /* 經過 k 不可能變小 */
          if ((i === k || j === k) && d[k][k] >= 0) continue;      /* 第 k 列、第 k 行不會變 */
          const a = d[i][k], b = d[k][j], s = a + b, old = d[i][j], upd = s < old;
          if (upd) { d[i][j] = s; P[i][j] = P[k][j]; ups.push([i, j, old, s]); }
          rows.push({ i, j, a, b, s, old, upd, M: cp(d), PP: cp(P), done: ups.length });
          if (upd && i === j && s < 0 && !negAt) negAt = { i, k };
        }
        steps.push(rows.length);
        const edgesK = {};
        E.forEach((e, j) => { if (e.u === k || e.v === k) edgesK[j] = "visited"; });
        const newCells = {};
        if (perCell) {
          r.push(frame(`第 ${k + 1} 輪（k = <b>${K}</b>）：現在多允許經過 ${K}。新的 d[i][j] 只有兩種可能：不經過 ${K}（保持原值），或 i ⇝ ${K} ⇝ j，長度 d[i][${K}] + d[${K}][j]。所以只會用到青色的<b>第 ${K} 行</b>（i 走到 ${K}）和<b>第 ${K} 列</b>（${K} 走到 j）。這一列、這一行本身不會變（加上 d[${K}][${K}] = 0 不會更短）；d[i][${K}] 或 d[${K}][j] 是 ∞ 的格子也不可能變小，跳過。${rows.length ? `本輪要比較 ${rows.length} 格。` : "<b>本輪沒有任何格子需要比較</b>。"}`, LF.round,
            { M: dStart, P: PStart, show, k, vs: { [k]: "active" }, es: edgesK, title: `第 ${k + 1} 輪：用 ${V[k]} 當中繼點（就地更新）`, l1: `d[i][j] = min( d[i][j], d[i][${V[k]}] + d[${V[k]}][j] )`, l2: `第 ${k + 1} / ${n} 輪：要比較 ${rows.length} 格` }));
          rows.forEach((s, idx) => {
            const I = esc(V[s.i]), J = esc(V[s.j]);
            const cells = Object.assign({}, newCells, { [s.i + "," + k]: "compare", [k + "," + s.j]: "compare", [s.i + "," + s.j]: s.upd ? "active" : "compare" });
            let cap;
            if (s.upd) {
              cap = `檢查 d[${I}][${J}]：經過 ${K} 的長度 d[${I}][${K}] + d[${K}][${J}] = ${fmt(s.a)} + ${wp(s.b)} = <b>${fmt(s.s)}</b> &lt; d[${I}][${J}] = ${fmt(s.old)}，先到 ${K} 再到 ${J} 比較短，<b>更新</b> d[${I}][${J}] = ${fmt(s.s)}，π[${I}][${J}] = π[${K}][${J}] = ${esc(V[s.PP[s.i][s.j]])}（${J} 的前一站沿用 ${K} ⇝ ${J} 那段的前一站，不是 ${K}）。`;
              if (s.i === s.j && s.s < 0) cap += ` ${iconHTML("alert")} 對角線變成負的：${I} ⇝ ${K} ⇝ ${I} 是一個總長 ${fmt(s.s)} 的環，<b>${I} 在負環上</b>。`;
            } else {
              cap = `檢查 d[${I}][${J}]：d[${I}][${K}] + d[${K}][${J}] = ${fmt(s.a)} + ${wp(s.b)} = ${fmt(s.s)}，${s.s === s.old ? "和" : "不比"} d[${I}][${J}] = ${fmt(s.old)} ${s.s === s.old ? "一樣長（平手不換，用 &lt; 比較）" : "小"}，<b>不更新</b>。`;
            }
            r.push(frame(cap, s.upd ? LF.upd : LF.test, { M: s.M, P: s.PP, show, k, cells, vs: { [k]: "active", [s.i]: "compare", [s.j]: "compare" }, es: edgesK,
              title: `第 ${k + 1} 輪：用 ${V[k]} 當中繼點（就地更新）`, l1: `d[${V[s.i]}][${V[k]}] + d[${V[k]}][${V[s.j]}] = ${fmt(s.a)} + ${wp(s.b)} = ${fmt(s.s)} ${s.upd ? "<" : "≥"} ${fmt(s.old)}${s.upd ? "  → 更新" : "  → 不變"}`,
              l2: `第 ${k + 1} 輪：已比較 ${idx + 1} / ${rows.length} 格，更新 ${s.done} 格` }));
            if (s.upd) newCells[s.i + "," + s.j] = "new";
          });
        }
        ups.forEach(([i, j]) => (newCells[i + "," + j] = "new"));
        const list = ups.map(([i, j, old, s]) => `d[${esc(V[i])}][${esc(V[j])}]：${fmt(old)} → ${fmt(s)}`);
        const diagNeg = V.map((x, i) => i).filter((i) => d[i][i] < 0);
        r.push(frame(`第 ${k + 1} 輪結束，得到 <b>${show === "P" ? "Π" : "D"}${sup(k + 1)}</b>：${ups.length ? `更新了 ${list.join("、")}（紫色）。` : `<b>沒有任何格子變小</b>，${show === "P" ? "Π" : "D"}${sup(k + 1)} = ${show === "P" ? "Π" : "D"}${sup(k)}。`}現在每一格都是「中間點只用 ${V.slice(0, k + 1).map(esc).join("、")}」的最短距離。${diagNeg.length ? ` ${iconHTML("alert")} 對角線已經出現負數（${diagNeg.map((i) => esc(V[i])).join("、")}）。` : ""}`, LF.round,
          { M: cp(d), P: cp(P), show, k, cells: Object.assign({}, newCells, Object.fromEntries(diagNeg.map((i) => [i + "," + i, "removed"]))), vs: { [k]: "active" }, es: edgesK,
            title: `${T(k + 1)}：中間點只用 ${V.slice(0, k + 1).join(",")}`, l1: ups.length ? `本輪更新 ${ups.length} 格` : "本輪沒有更新", l2: `第 ${k + 1} / ${n} 輪結束` }));
      }
      // 結束：檢查負環
      const neg = V.map((x, i) => i).filter((i) => d[i][i] < 0);
      result = { d: cp(d), P: cp(P), neg: neg.length > 0 };
      if (neg.length) {
        const vs = {}, cells = {};
        neg.forEach((i) => { vs[i] = "removed"; cells[i + "," + i] = "removed"; });
        r.push(frame(`${iconHTML("alert")} 跑完 ${n} 輪，對角線 ${neg.map((i) => `d[${esc(V[i])}][${esc(V[i])}] = ${fmt(d[i][i])}`).join("、")} &lt; 0：從這些頂點出發、繞回自己的路總長是負的，代表它們在<b>負環</b>上，hasNegCycle() 回傳 1。這時能經過負環的點對沒有最短路徑（可以一直繞圈越來越小），矩陣裡其他數字也沒有意義，不能拿來當答案。`, LF.neg,
          { M: cp(d), P: cp(P), show, k: -1, cells, vs, all: () => "muted", title: `${T(n)}：對角線出現負數 → 有負環`, l1: `負環上的頂點：${neg.map((i) => V[i]).join("、")}`, l2: "負邊可以，負環不行" }));
      } else {
        const better = E.filter((e) => d[e.u][e.v] < e.w);
        const ex = better.length ? `例如 ${esc(V[better[0].u])}→${esc(V[better[0].v])} 直接走是 ${fmt(better[0].w)}，繞路只要 ${fmt(d[better[0].u][better[0].v])}。` : "";
        const vs = {};
        V.forEach((x, i) => (vs[i] = "found"));
        r.push(frame(`跑完 ${n} 輪，<b>${show === "P" ? "Π" : "D"}${sup(n)}</b> 就是答案：${show === "P" ? "π[i][j] 是 i 到 j 最短路徑上 j 的前一站，從終點沿同一列往回查就能還原路徑（– 表示 i = j 或走不到）" : "每一格是「中間點可以用全部頂點」的最短距離"}。對角線 d[i][i] 全是 0，hasNegCycle() 回傳 0，沒有負環。${ex}${d.some((row) => row.includes(INF)) ? "∞ 表示走不到。" : ""}要看路徑：${show === "P" ? "" : "按「顯示：D」切到 Π，或"}在右邊輸入「起點&gt;終點」按「查路徑」。`, LF.noneg,
          { M: cp(d), P: cp(P), show, k: -1, vs, all: (i, j) => (d[i][j] === INF ? "muted" : "found"), title: `${T(n)}：所有點對的最短${show === "P" ? "路徑前一站" : "距離"}`, l1: `共比較 ${steps.reduce((a, b) => a + b, 0)} 格（不可能變小的格子已跳過；程式實際跑 ${n * n * n} 次）`, l2: "沒有負環" }));
      }
      return r.frames;
    }

    // ---------- 查路徑：沿 Π 往回 ----------
    function runPath(i, j) {
      const r = new Recorder(), { d, P } = result;
      const I = esc(V[i]), J = esc(V[j]);
      const base = { M: d, P, show: "P", k: -1, all: () => "muted" };
      r.push(frame(`printPath(${I}, ${J})：Π 只記「最後一步從哪裡來」。從終點 ${J} 開始，查 π[${I}][${J}] 得到 ${J} 的前一站，再遞迴找 ${I} 到那一站的路徑，直到回到 ${I}。`, LF.prec,
        Object.assign({}, base, { title: `查路徑 ${V[i]} → ${V[j]}：沿 Π 第 ${V[i]} 列往回`, l1: `d[${V[i]}][${V[j]}] = ${fmt(d[i][j])}`, l2: "只看第 " + V[i] + " 列", vs: { [i]: "compare", [j]: "compare" } })));
      if (i === j) {
        r.push(frame(`起點就是終點：路徑只有 ${I}，長度 0（printPath 的 i == j 情況）。`, LF.pbase, Object.assign({}, base, { title: "查路徑", l1: V[i], l2: "長度 0", vs: { [i]: "found" } })));
        return r.frames;
      }
      if (P[i][j] < 0) {
        r.push(frame(`π[${I}][${J}] = –，而且 d[${I}][${J}] = ∞：${I} <b>走不到</b> ${J}，沒有路徑。`, LF.pnil, Object.assign({}, base, { title: "查路徑", cells: { [i + "," + j]: "removed" }, l1: `${V[i]} 走不到 ${V[j]}`, l2: "", vs: { [i]: "compare", [j]: "removed" } })));
        return r.frames;
      }
      const chain = [j];
      let cur = j;
      const cells = {};
      while (cur !== i) {
        const p = P[i][cur];
        cells[i + "," + cur] = "compare";
        r.push(frame(`π[${I}][${esc(V[cur])}] = <b>${esc(V[p])}</b>：${I} 到 ${esc(V[cur])} 的最短路徑上，${esc(V[cur])} 的前一站是 ${esc(V[p])}。${p === i ? `已經回到起點 ${I}，遞迴到底（i == j）。` : `接著查 π[${I}][${esc(V[p])}]，也就是遞迴呼叫 printPath(${I}, ${esc(V[p])})。`}`, p === i ? LF.pbase : LF.prec,
          Object.assign({}, base, { title: `查路徑 ${V[i]} → ${V[j]}：沿 Π 第 ${V[i]} 列往回`, cells: Object.assign({}, cells, { [i + "," + cur]: "active" }), l1: "已找到（倒著）：" + chain.map((c) => V[c]).join(" ← ") + " ← " + V[p], l2: "", vs: { [i]: "compare", [cur]: "active", [p]: "compare" } })));
        chain.push(p);
        cur = p;
      }
      chain.reverse();
      const es = {}, vs = {};
      let sum = 0;
      for (let t = 0; t + 1 < chain.length; t++) {
        const k = E.findIndex((e) => e.u === chain[t] && e.v === chain[t + 1]);
        es[k] = "found"; sum += E[k].w;
      }
      chain.forEach((c) => (vs[c] = "found"));
      const nm = chain.map((c) => esc(V[c])).join(" → ");
      r.push(frame(`遞迴返回時依序印出：<b>${nm}</b>。邊權加起來 ${chain.slice(0, -1).map((c, t) => wp(E.find((e) => e.u === c && e.v === chain[t + 1]).w)).join(" + ")} = ${fmt(sum)}，正好等於 d[${I}][${J}] = ${fmt(d[i][j])}。`, LF.pout,
        Object.assign({}, base, { title: `路徑 ${V[i]} → ${V[j]}`, cells: Object.assign({}, cells, { [i + "," + j]: "found" }), l1: chain.map((c) => V[c]).join(" → ") + `  長度 ${fmt(sum)}`, l2: "", vs, es })));
      return r.frames;
    }

    // ---------- 遞移閉包版 ----------
    function runTC() {
      const r = new Recorder(), n = V.length;
      const t = V.map(() => V.map(() => 0));
      E.forEach((e) => (t[e.u][e.v] = 1));
      const push = (cap, line, o) => r.push(frame(cap, line, Object.assign({ M: cp(t), P: [], show: "T", k: -1 }, o)));
      push(`遞移閉包：t[i][j] = 1 表示 i <b>走得到</b> j（不管多遠、權重多少）。T⁽⁰⁾ 就是相鄰矩陣：有邊 i→j 是 1，其他是 0。對角線也從 0 開始：i 要走回自己，得靠一個環。更新規則把 min 換成 OR、+ 換成 AND：t[i][j] = t[i][j] OR (t[i][k] AND t[k][j])。`, LT.init,
        { title: "T⁽⁰⁾：相鄰矩陣", l1: "t[i][j] = t[i][j] || (t[i][k] && t[k][j])", l2: `n = ${n}：${n} 輪，每輪 ${n * n} 格` });
      let total = 0;
      for (let k = 0; k < n; k++) {
        const K = esc(V[k]);
        const rows = [], ups = [], tStart = cp(t);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          if (i === k || j === k || !t[i][k] || !t[k][j]) continue;
          const old = t[i][j];
          if (!old) { t[i][j] = 1; ups.push([i, j]); }
          rows.push({ i, j, upd: !old, M: cp(t), done: ups.length });
        }
        total += rows.length;
        const newCells = {};
        const edgesK = {};
        E.forEach((e, j) => { if (e.u === k || e.v === k) edgesK[j] = "visited"; });
        if (perCell) {
          r.push(frame(`第 ${k + 1} 輪（k = <b>${K}</b>）：多允許經過 ${K}。若 i 走得到 ${K}（第 ${K} 行是 1）而且 ${K} 走得到 j（第 ${K} 列是 1），i 就走得到 j。${rows.length ? `第 ${K} 行有 ${new Set(rows.map((x) => x.i)).size} 個 1、第 ${K} 列有 ${new Set(rows.map((x) => x.j)).size} 個 1，要看 ${rows.length} 格。` : `第 ${K} 行或第 ${K} 列（不算 ${K} 自己）沒有 1，<b>本輪不會有任何改變</b>。`}`, LT.round,
            { M: tStart, P: [], show: "T", k, vs: { [k]: "active" }, es: edgesK, title: `第 ${k + 1} 輪：用 ${V[k]} 當中繼點`, l1: `t[i][j] = t[i][j] || (t[i][${V[k]}] && t[${V[k]}][j])`, l2: `第 ${k + 1} / ${n} 輪：要看 ${rows.length} 格` }));
          rows.forEach((s, idx) => {
            const I = esc(V[s.i]), J = esc(V[s.j]);
            const cells = Object.assign({}, newCells, { [s.i + "," + k]: "compare", [k + "," + s.j]: "compare", [s.i + "," + s.j]: s.upd ? "active" : "compare" });
            r.push(frame(`t[${I}][${K}] = 1 且 t[${K}][${J}] = 1：${I} 走得到 ${K}、${K} 走得到 ${J}，所以 ${I} 走得到 ${J}。${s.upd ? `t[${I}][${J}] 原本是 0，<b>改成 1</b>。${s.i === s.j ? `對角線變 1：${I} 能繞一圈回到自己，${I} 在環上。` : ""}` : `t[${I}][${J}] 原本就是 1，不變。`}`, LT.upd,
              { M: s.M, P: [], show: "T", k, cells, vs: { [k]: "active", [s.i]: "compare", [s.j]: "compare" }, es: edgesK, title: `第 ${k + 1} 輪：用 ${V[k]} 當中繼點`,
                l1: `t[${V[s.i]}][${V[k]}] && t[${V[k]}][${V[s.j]}] = 1  → t[${V[s.i]}][${V[s.j]}] ${s.upd ? "0 → 1" : "已是 1"}`, l2: `第 ${k + 1} 輪：已看 ${idx + 1} / ${rows.length} 格，新增 ${s.done} 個 1` }));
            if (s.upd) newCells[s.i + "," + s.j] = "new";
          });
        }
        ups.forEach(([i, j]) => (newCells[i + "," + j] = "new"));
        r.push(frame(`第 ${k + 1} 輪結束，得到 <b>T${sup(k + 1)}</b>：${ups.length ? `新增了 ${ups.map(([i, j]) => `t[${esc(V[i])}][${esc(V[j])}]`).join("、")}（紫色）。` : "沒有新增任何 1。"}現在 1 代表「只經過 ${V.slice(0, k + 1).map(esc).join("、")} 就走得到」。`, LT.round,
          { M: cp(t), P: [], show: "T", k, cells: newCells, vs: { [k]: "active" }, es: edgesK, title: `T${sup(k + 1)}：中間點只用 ${V.slice(0, k + 1).join(",")}`, l1: `本輪新增 ${ups.length} 個 1`, l2: `第 ${k + 1} / ${n} 輪結束` }));
      }
      const cyc = V.map((x, i) => i).filter((i) => t[i][i]);
      const vs = {};
      cyc.forEach((i) => (vs[i] = "found"));
      r.push(frame(`跑完 ${n} 輪，<b>T${sup(n)}</b> 就是遞移閉包：t[i][j] = 1 ⇔ i 有一條長度 ≥ 1 的路徑走到 j。${cyc.length ? `對角線是 1 的頂點（${cyc.map((i) => esc(V[i])).join("、")}）在某個環上。` : "對角線全是 0：這張圖沒有環。"}若題目定義「自己一定走得到自己」，最後把對角線都設成 1 即可。`, null,
        { M: cp(t), P: [], show: "T", k: -1, vs, all: (i, j) => (t[i][j] ? "found" : "muted"), title: `T${sup(n)}：遞移閉包`, l1: `共 ${t.flat().filter(Boolean).length} 個 1，看了 ${total} 格`, l2: "布林版：Θ(n³) 個位元運算" }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 1>2:4 2>3:-2", value: PRESET.demo.text, width: 280 });
    let lastText = null, lastPos = null, curPreset = PRESET.demo;
    function showError(el, msg, keep) {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      let f = { nodes: [], edges: [], labels: [], line: null };
      if (keep && V.length) { const fr = runFW(); f = fr[fr.length - 1]; }   // 查路徑的錯誤：保留圖和跑完的矩陣
      f.caption = `${iconHTML("alert")} ${msg}`;
      player.load([f], { autoplay: false });
    }
    function build(preset) {
      if (preset) { inE.value = preset.text; curPreset = preset; }
      const g = parse(inE.value);
      if (typeof g === "string") { V = []; E = []; pos = []; result = null; showError(inE, g); return false; }
      V = g.vs; E = g.es;
      if (preset) pos = V.map((x) => preset.pos[x]);
      else if (inE.value === lastText && lastPos) pos = lastPos;
      else if (curPreset && inE.value === curPreset.text) pos = V.map((x) => curPreset.pos[x]);
      else pos = layout();
      lastText = inE.value; lastPos = pos;
      return true;
    }
    function go(preset, autoplay, start) {
      if (!build(preset)) return null;
      lastKind = "run";
      const fr = mode === "tc" ? runTC() : runFW();
      if (fr.length > MAXSTEP && perCell) {
        fr[0].caption = `${iconHTML("alert")} 這張圖逐格要 ${fr.length} 步，建議按「顯示：逐格」切成逐輪看。` + fr[0].caption;
      }
      player.load(fr, { autoplay: autoplay !== false, start: Math.min(start || 0, fr.length - 1) });
      return fr;
    }
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, "模式：最短距離", () => {
      mode = mode === "fw" ? "tc" : "fw";
      modeBtn.textContent = mode === "fw" ? "模式：最短距離" : "模式：遞移閉包";
      player.setCode(mode === "fw" ? CODE_FW : CODE_TC);
      viewBtn.disabled = mode === "tc";
      pathBtn.disabled = mode === "tc";
      go(null, false);
    }, "ghost");
    modeBtn.title = "最短距離：min 與 +；遞移閉包：OR 與 AND";
    const viewBtn = ui.button(player, "顯示：D", () => {
      view = view === "D" ? "P" : "D";
      viewBtn.textContent = view === "D" ? "顯示：D" : "顯示：Π";
      if (!V.length) return;
      if (lastKind === "path") return;            // 查路徑一律顯示 Π
      go(null, false, player.index);               // 同一步，換成另一個矩陣
    }, "ghost");
    viewBtn.title = "切換右邊顯示距離矩陣 D 或前驅矩陣 Π";
    const stepBtn = ui.button(player, "顯示：逐格", () => {
      perCell = !perCell;
      stepBtn.textContent = perCell ? "顯示：逐格" : "顯示：逐輪";
      if (V.length) go(null, false);
    }, "ghost");
    stepBtn.title = "逐格：每比較一格一步；逐輪：每個 k 一步";
    ui.button(player, "範例", () => go(PRESET.demo), "ghost");
    ui.button(player, "考古題", () => go(PRESET.exam), "ghost");
    ui.button(player, "有負環", () => go(PRESET.neg), "ghost");
    ui.button(player, "6 個頂點", () => go(PRESET.six), "ghost");
    const inP = ui.input(player, { placeholder: "起點>終點", value: "3>2", width: 76 });
    inP.title = "查路徑：起點>終點";
    const pathBtn = ui.button(player, "查路徑", () => {
      if (mode !== "fw") return showError(inP, "遞移閉包模式沒有路徑，請先切回「模式：最短距離」。");
      if (!build()) return;
      runFW();                                     // 用目前輸入的圖重新算出 result
      const mm = /^\s*([A-Za-z0-9])\s*(?:->|>|-)\s*([A-Za-z0-9])\s*$/.exec(inP.value);
      if (!mm) return showError(inP, "查路徑請寫成「起點>終點」，例如 3>2。", true);
      const i = V.indexOf(mm[1]), j = V.indexOf(mm[2]);
      if (i < 0 || j < 0) return showError(inP, `頂點「${esc(i < 0 ? mm[1] : mm[2])}」不在圖上（目前的頂點：${V.map(esc).join("、")}）。`, true);
      if (result.neg) return showError(inP, "這張圖有負環，經過負環的點對沒有最短路徑，Π 也沒有意義，不能查路徑。", true);
      lastKind = "path";
      player.load(runPath(i, j), { autoplay: true });
    }, "ghost");
    [inE].forEach((el) => el.addEventListener("keydown", (ev) => ev.key === "Enter" && go()));
    inP.addEventListener("keydown", (ev) => ev.key === "Enter" && pathBtn.click());

    const demo = go(PRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：每個 k 一輪，先標出青色的第 k 列、第 k 行（中繼點的來源），再逐格比較 d[i][k] + d[k][j] 和 d[i][j]（藍框），橘色表示這一格被更新；每輪結束顯示 D⁽ᵏ⁾，紫色是這一輪改過的格子。可以切換顯示 Π、改成遞移閉包（布林）版、看「有負環」時對角線怎麼變紅，跑完後輸入「起點>終點」按「查路徑」看 Π 怎麼還原路徑。也可以自己輸入邊（格式 起點>終點:權重，最多 6 個頂點）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const circ = (id, label, x, y, st, sub) => ({ id, label: String(label), x, y, r: 18, state: st || "default", sub: sub || "" });
  const box = (id, label, x, y, st, w, h) => ({ id, label: String(label), x, y, shape: "box", w: w || 50, h: h || 32, state: st || "default" });

  // 圖 1：d_ij^(k) 的兩種情況
  figure("floyd-warshall-split", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push(circ("ai", "i", 60, 110, "compare"), circ("aj", "j", 300, 110, "compare"));
    edges.push({ from: "ai", to: "aj", directed: true, dashed: true, state: "visited" });
    labels.push({ id: "am", x: 180, y: 88, text: "中間點 ⊆ {1, …, k−1}", cls: "" });
    labels.push({ id: "ta", x: 180, y: 24, text: "(a) 不經過 k", cls: "strong" });
    labels.push({ id: "na", x: 180, y: 168, text: "長度 d_ij^(k−1)", cls: "ok" });
    nodes.push(circ("bi", "i", 420, 150, "compare"), circ("bk", "k", 560, 60, "active"), circ("bj", "j", 700, 150, "compare"));
    edges.push({ from: "bi", to: "bk", directed: true, dashed: true, state: "visited" }, { from: "bk", to: "bj", directed: true, dashed: true, state: "visited" });
    labels.push({ id: "b1", x: 432, y: 92, text: "中間點 ⊆ {1..k−1}", anchor: "middle" });
    labels.push({ id: "b2", x: 690, y: 92, text: "中間點 ⊆ {1..k−1}", anchor: "middle" });
    labels.push({ id: "tb", x: 560, y: 24, text: "(b) 經過 k 一次", cls: "strong" });
    labels.push({ id: "nb", x: 560, y: 196, text: "長度 d_ik^(k−1) + d_kj^(k−1)", cls: "ok" });
    labels.push({ id: "nn", x: 380, y: 236, text: "d_ij^(k) = 兩者取小；最短路徑不必重複經過 k（沒有負環時繞圈不會更短）", cls: "" });
    return { width: 760, height: 258, nodes, edges, labels };
  });

  // 圖 2：k 放最內層的反例
  figure("floyd-warshall-loop-order", () => {
    const nodes = [], edges = [], labels = [];
    const P = { 1: [50, 90], 4: [180, 90], 3: [310, 90], 2: [440, 90] };
    Object.keys(P).forEach((k) => nodes.push(circ("o" + k, k, P[k][0], P[k][1], k === "1" || k === "2" ? "compare" : "default")));
    [["1", "4", 2], ["4", "3", 1], ["3", "2", 3]].forEach(([a, b, w], j) => {
      edges.push({ from: "o" + a, to: "o" + b, directed: true, state: "default" });
      labels.push(weightLabel("ow" + j, P[a], P[b], String(w), ""));
    });
    labels.push({ id: "t", x: 245, y: 24, text: "1 → 4 → 3 → 2：要經過 4 和 3 兩個中繼點", cls: "strong" });
    labels.push({ id: "r1", x: 20, y: 150, text: "錯（i、j 外層，k 最內層）：算 d[1][2] 時", anchor: "start", cls: "warn" });
    labels.push({ id: "r2", x: 40, y: 176, text: "k = 3：d[1][3] 還是 ∞（第 1 列第 3 行要等 j = 3 才算）", anchor: "start" });
    labels.push({ id: "r3", x: 40, y: 200, text: "k = 4：d[4][2] 還是 ∞（第 4 列要等 i = 4 才算）", anchor: "start" });
    labels.push({ id: "r4", x: 40, y: 224, text: "d[1][2] 從此不再被看第二次 → 停在 ∞", anchor: "start", cls: "warn" });
    labels.push({ id: "r5", x: 20, y: 258, text: "對（k 最外層）：k = 3 得 d[4][2] = 4；k = 4 得 d[1][2] = 2 + 4 = 6", anchor: "start", cls: "ok" });
    return { width: 600, height: 280, nodes, edges, labels };
  });

  // 圖 3：Π 還原路徑（頁面例子 3 → 2）
  figure("floyd-warshall-path-rebuild", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "t", x: 20, y: 22, text: "Π 第 3 列（起點 3）", anchor: "start", cls: "strong" });
    const row = ["4", "1", "–", "3"];
    row.forEach((v, j) => {
      labels.push({ id: "h" + j, x: 70 + j * 70, y: 52, text: "j=" + (j + 1) });
      nodes.push(box("p" + j, v, 70 + j * 70, 86, j === 2 ? "muted" : j === 0 || j === 1 || j === 3 ? "compare" : "default", 56, 34));
    });
    const C = [["c2", "2", 420], ["c1", "1", 520], ["c4", "4", 620], ["c3", "3", 720]];
    C.forEach(([id, l, x], t) => nodes.push(circ(id, l, x, 86, t === 3 ? "found" : "visited")));
    labels.push({ id: "a1", x: 470, y: 58, text: "π[3][2]", cls: "" });
    labels.push({ id: "a2", x: 570, y: 58, text: "π[3][1]", cls: "" });
    labels.push({ id: "a3", x: 670, y: 58, text: "π[3][4]", cls: "" });
    for (let t = 0; t < 3; t++) edges.push({ from: C[t][0], to: C[t + 1][0], directed: true, state: "visited" });
    labels.push({ id: "c", x: 570, y: 22, text: "從終點 2 一路查前一站，回到 3 就停", cls: "strong" });
    labels.push({ id: "r", x: 400, y: 150, text: "倒過來就是路徑：3 → 4 → 1 → 2，長度 3 + 2 + 4 = 9 = d[3][2]", cls: "ok" });
    return { width: 780, height: 172, nodes, edges, labels };
  });

  // 圖 4：負環 → 對角線變負
  figure("floyd-warshall-neg-cycle", () => {
    const nodes = [], edges = [], labels = [];
    const P = { 1: [60, 70], 2: [260, 70], 3: [160, 210], 4: [320, 230] };
    const st = { 1: "removed", 2: "removed", 3: "removed", 4: "default" };
    Object.keys(P).forEach((k) => nodes.push(circ("g" + k, k, P[k][0], P[k][1], st[k])));
    [["1", "2", 1, "removed"], ["2", "3", -4, "removed"], ["3", "1", 2, "removed"], ["3", "4", 5, "default"]].forEach(([a, b, w, s], j) => {
      edges.push({ from: "g" + a, to: "g" + b, directed: true, state: s });
      labels.push(weightLabel("gw" + j, P[a], P[b], fmt(w), s === "removed" ? "warn" : ""));
    });
    labels.push({ id: "gt", x: 180, y: 22, text: "環 1→2→3→1：1 − 4 + 2 = −1", cls: "warn" });
    const D = [[-1, 0, -4, 1], [-2, -1, -5, 0], [1, 2, -2, 3], [INF, INF, INF, 0]];
    const X0 = 470, Y0 = 70, cw = 58, rh = 40;
    labels.push({ id: "mt", x: X0 + 1.5 * cw, y: 22, text: "跑完的 D⁽⁴⁾", cls: "strong" });
    for (let j = 0; j < 4; j++) labels.push({ id: "mh" + j, x: X0 + j * cw, y: Y0 - 30, text: String(j + 1), cls: "strong" });
    for (let i = 0; i < 4; i++) {
      labels.push({ id: "mr" + i, x: X0 - 42, y: Y0 + i * rh, text: String(i + 1), cls: "strong" });
      for (let j = 0; j < 4; j++) nodes.push(box(`m${i}_${j}`, fmt(D[i][j]), X0 + j * cw, Y0 + i * rh, i === j ? (D[i][i] < 0 ? "removed" : "found") : "muted", cw - 6, rh - 8));
    }
    labels.push({ id: "mn", x: X0 + 1.5 * cw, y: Y0 + 4 * rh + 6, text: "d11、d22、d33 < 0：在負環上", cls: "warn" });
    labels.push({ id: "mm", x: X0 + 1.5 * cw, y: Y0 + 4 * rh + 30, text: "d44 = 0：4 不在環上", cls: "ok" });
    return { width: 720, height: 290, nodes, edges, labels };
  });

  // 圖 5：遞移閉包
  figure("floyd-warshall-closure", () => {
    const nodes = [], edges = [], labels = [];
    const P = { 1: [60, 80], 2: [240, 80], 3: [150, 220], 4: [300, 240] };
    Object.keys(P).forEach((k) => nodes.push(circ("h" + k, k, P[k][0], P[k][1], k === "4" ? "default" : "visited")));
    [["1", "2"], ["2", "3"], ["3", "1"], ["3", "4"]].forEach(([a, b]) => edges.push({ from: "h" + a, to: "h" + b, directed: true, state: a === "3" && b === "4" ? "default" : "visited" }));
    labels.push({ id: "ht", x: 180, y: 22, text: "1、2、3 在同一個環上", cls: "strong" });
    const T0 = [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 1], [0, 0, 0, 0]];
    const T4 = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [0, 0, 0, 0]];
    const mat = (pre, X0, M, title, isNew) => {
      const cw = 40, rh = 36, Y0 = 70;
      labels.push({ id: pre + "t", x: X0 + 1.5 * cw, y: 22, text: title, cls: "strong" });
      for (let j = 0; j < 4; j++) labels.push({ id: pre + "h" + j, x: X0 + j * cw, y: Y0 - 28, text: String(j + 1), cls: "strong" });
      for (let i = 0; i < 4; i++) {
        labels.push({ id: pre + "r" + i, x: X0 - 30, y: Y0 + i * rh, text: String(i + 1), cls: "strong" });
        for (let j = 0; j < 4; j++) nodes.push(box(`${pre}${i}_${j}`, String(M[i][j]), X0 + j * cw, Y0 + i * rh, isNew && M[i][j] && !T0[i][j] ? "new" : M[i][j] ? "found" : "muted", cw - 6, rh - 6));
      }
    };
    mat("a", 410, T0, "T⁽⁰⁾ 相鄰矩陣", false);
    mat("b", 620, T4, "T⁽⁴⁾ 遞移閉包", true);
    labels.push({ id: "n1", x: 560, y: 228, text: "紫色：新增的 1（經過中繼點才走得到）", cls: "" });
    labels.push({ id: "n2", x: 560, y: 252, text: "對角線 1 → 在環上；4 沒有出邊，整列 0", cls: "ok" });
    return { width: 780, height: 272, nodes, edges, labels };
  });
})();
