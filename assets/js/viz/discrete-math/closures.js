/* =====================================================================
   Closures and Warshall's Algorithm（閉包與 Warshall 演算法）主題的視覺化
   - closure-lab : 輸入集合大小與序對（或點矩陣格子），
                   模式一 Warshall：逐個 k 標出第 k 行、第 k 列，交叉格 W[i][j] ← W[i][j] ∨ (W[i][k] ∧ W[k][j])，
                                    新增的 1 標紫色，有向圖同步畫出新增的邊；
                   模式二 乘冪法：R、R²、…、Rⁿ 逐次布林乘法再聯集，累計位元運算次數，和 Warshall 比較；
                   另可一鍵求自反閉包、對稱閉包
   - 靜態圖：cl-three-closures、cl-paths-powers、cl-warshall-cross、cl-order-matters、cl-no-closure
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 由 .work/gen_code.py 從 code/discrete-math/closures.c 抽出，不要手改
  // CODE-BEGIN
  const CODE = {
    warshall: [
      "void warshall(int W[][N]) {",
      "  for (int k = 0; k < n; k++)            /* 開放第 k 個點當中間點 */",
      "    for (int i = 0; i < n; i++)",
      "      for (int j = 0; j < n; j++) {",
      "        W[i][j] = W[i][j] || (W[i][k] && W[k][j]);  /* 不經過 k，或 i ⇝ k ⇝ j */",
      "        bitOps += 2;",
      "      }",
      "}",
    ],
    powers: [
      "void boolProduct(int A[][N], int B[][N], int C[][N]) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < n; j++) {",
      "      int v = 0;",
      "      for (int k = 0; k < n; k++) {",
      "        v = v || (A[i][k] && B[k][j]);   /* 第 i 列 AND 第 j 行，再 OR 起來 */",
      "        bitOps += (k == 0) ? 1 : 2;      /* 第一項只有 AND，之後每項 AND + OR */",
      "      }",
      "      C[i][j] = v;",
      "    }",
      "}",
      "",
      "void closureByPowers(int M[][N], int T[][N]) {",
      "  int P[N][N], Q[N][N];",
      "  copyM(P, M);                           /* P = M_R（R¹） */",
      "  copyM(T, M);                           /* T = 目前的聯集 */",
      "  for (int p = 2; p <= n; p++) {",
      "    boolProduct(P, M, Q);                /* Q = P ⊙ M_R，也就是 R^p */",
      "    copyM(P, Q);",
      "    for (int i = 0; i < n; i++)",
      "      for (int j = 0; j < n; j++) {",
      "        T[i][j] = T[i][j] || P[i][j];    /* 聯集：T = T ∨ R^p */",
      "        bitOps++;",
      "      }",
      "  }",
      "}",
    ],
    rs: [
      "void reflexiveClosure(int M[][N]) {",
      "  for (int i = 0; i < n; i++)",
      "    M[i][i] = 1;                         /* 補上對角線 (i, i) */",
      "}",
      "",
      "void symmetricClosure(int M[][N]) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < n; j++)",
      "      if (M[i][j]) M[j][i] = 1;          /* 有 (i, j) 就補 (j, i) */",
      "}",
    ],
  };
  // CODE-END

  const lnIn = (code) => (s, from = 0) => code.findIndex((l, k) => k >= from && l.includes(s)) + 1;
  const lnW = lnIn(CODE.warshall), lnP = lnIn(CODE.powers), lnR = lnIn(CODE.rs);
  const LW = { k: lnW("for (int k = 0; k < n; k++)"), upd: lnW("W[i][j] = W[i][j] || (W[i][k] && W[k][j]);") };
  const LP = { init: lnP("copyM(T, M);"), prod: lnP("boolProduct(P, M, Q);"), join: lnP("T[i][j] = T[i][j] || P[i][j];"), loop: lnP("for (int p = 2; p <= n; p++)") };
  const LR = { refl: lnR("M[i][i] = 1;"), sym: lnR("if (M[i][j]) M[j][i] = 1;") };

  const MAX_N = 6;
  const pairStr = (i, j) => `(${i + 1}, ${j + 1})`;
  const list = (arr, max = 5) => (arr.length > max ? arr.slice(0, max).join("、") + ` 等 ${arr.length} 個` : arr.join("、"));
  const ones = (M) => M.reduce((s, r) => s + r.reduce((a, b) => a + b, 0), 0);
  const empty = (n) => Array.from({ length: n }, () => new Array(n).fill(0));
  const clone = (M) => M.map((r) => r.slice());
  const boolMul = (A, B) => A.map((row, i) => row.map((_, j) => (A[i].some((v, k) => v && B[k][j]) ? 1 : 0)));
  const range = (n) => [...Array(n).keys()];
  const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const Wn = (k) => "W" + String(k).split("").map((c) => "₀₁₂₃₄₅₆₇₈₉"[+c]).join("");   // W₀、W₁
  const pow = (p) => "R" + String(p).split("").map((c) => SUP[+c]).join("");   // R²、R³（SVG 文字不能用 <sup>）

  // ---------- 解析序對：(1,2) (2,3)、1,2 2,3 都可以；空白或 ∅ 表示空關係 ----------
  function parsePairs(text, n) {
    const s = text.trim();
    if (s === "" || s === "∅" || s === "{}") return [];
    const out = [];
    const rest = s.replace(/[({]?\s*(\d+)\s*[,，]\s*(\d+)\s*[)}]?/g, (_, a, b) => { out.push([+a, +b]); return " "; });
    if (/[^\s,，;；{}]/.test(rest)) {
      const bad = rest.trim().split(/\s+/)[0];
      return `看不懂「${esc(bad)}」：序對請寫成 <code>(1,2) (2,3)</code> 或 <code>1,2 2,3</code>，元素用 1～${n} 的數字。`;
    }
    const big = out.find(([a, b]) => a < 1 || b < 1 || a > n || b > n);
    if (big) return `序對 (${big[0]}, ${big[1]}) 超出範圍：集合大小是 ${n}，元素只能是 1～${n}。要用更大的元素，先把左邊的集合大小改大（最多 ${MAX_N}）。`;
    return out.map(([a, b]) => [a - 1, b - 1]);
  }
  const toText = (M) => {
    const ps = [];
    M.forEach((row, i) => row.forEach((v, j) => v && ps.push(`(${i + 1},${j + 1})`)));
    return ps.join(" ");
  };

  // ---------- 有向圖：圓形排列、自環、一來一回的邊彎開 ----------
  function graphPos(n, cx, cy, rad) {
    if (n === 2) return [{ x: cx - 70, y: cy, ux: -1, uy: 0 }, { x: cx + 70, y: cy, ux: 1, uy: 0 }];
    return Array.from({ length: n }, (_, i) => {
      const t = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return { x: cx + rad * Math.cos(t), y: cy + rad * Math.sin(t), ux: Math.cos(t), uy: Math.sin(t) };
    });
  }
  // es: [{i, j, state, dashed}]；回傳 {nodes, edges}
  function drawGraph(pre, pos, nodeState, es, r = 17) {
    const nodes = [], edges = [];
    pos.forEach((p, i) => nodes.push({ id: pre + i, label: String(i + 1), x: p.x, y: p.y, r, state: nodeState[i] || "default" }));
    const has = new Set(es.map((e) => e.i + "," + e.j));
    es.forEach((e) => {
      const st = e.state || "default", dashed = !!e.dashed;
      const a = pos[e.i], b = pos[e.j];
      if (e.i === e.j) {                                  // 自環：在節點外側畫一個小三角形
        const rot = (ang) => [a.ux * Math.cos(ang) - a.uy * Math.sin(ang), a.ux * Math.sin(ang) + a.uy * Math.cos(ang)];
        const [x1, y1] = rot(0.6), [x2, y2] = rot(-0.6), L = r + 24;
        const p1 = pre + "la" + e.i, p2 = pre + "lb" + e.i;
        nodes.push({ id: p1, label: "", x: a.x + x1 * L, y: a.y + y1 * L, r: 2, state: st }, { id: p2, label: "", x: a.x + x2 * L, y: a.y + y2 * L, r: 2, state: st });
        edges.push({ from: pre + e.i, to: p1, state: st, dashed }, { from: p1, to: p2, state: st, dashed }, { from: p2, to: pre + e.i, state: st, dashed, directed: true });
        return;
      }
      if (!has.has(e.j + "," + e.i)) { edges.push({ from: pre + e.i, to: pre + e.j, state: st, dashed, directed: true }); return; }
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, off = 16;   // 一來一回：各往自己的左手邊彎
      const bx = (a.x + b.x) / 2 + ((b.y - a.y) / len) * off, by = (a.y + b.y) / 2 - ((b.x - a.x) / len) * off;
      const bid = pre + "b" + e.i + "_" + e.j;
      nodes.push({ id: bid, label: "", x: bx, y: by, r: 2, state: st });
      edges.push({ from: pre + e.i, to: bid, state: st, dashed }, { from: bid, to: pre + e.j, state: st, dashed, directed: true });
    });
    return { nodes, edges };
  }

  // ---------- 0-1 矩陣：格子是方塊節點 ----------
  function drawMatrix(pre, M, x0, y0, cs, cellState, opt = {}) {
    const n = M.length, nodes = [], labels = [];
    if (opt.title) labels.push({ id: pre + "t", x: x0 + (n * cs) / 2, y: y0 - 42, text: opt.title, cls: "title" });
    for (let j = 0; j < n; j++) labels.push({ id: pre + "h" + j, x: x0 + j * cs + cs / 2, y: y0 - 18, text: String(j + 1) });
    for (let i = 0; i < n; i++) {
      labels.push({ id: pre + "r" + i, x: x0 - 16, y: y0 + i * cs + cs / 2, text: String(i + 1) });
      for (let j = 0; j < n; j++) {
        const v = M[i][j], st = cellState[i + "," + j];
        nodes.push({ id: pre + i + "_" + j, label: String(v), shape: "box", w: cs - 4, h: cs - 4, x: x0 + j * cs + cs / 2, y: y0 + i * cs + cs / 2, state: st || (v ? "default" : "muted") });
      }
    }
    return { nodes, labels };
  }

  // ===================================================================
  // 互動動畫
  // ===================================================================
  register("closure-lab", function (root) {
    const W = 720, H = 400;
    const player = new Player(root, {
      title: "Closure Lab 閉包計算器", width: W, height: H, wide: true, code: CODE.warshall,
      legend: [["active", "中間點 k"], ["compare", "正在看的 1"], ["new", "這一步新增"], ["visited", "先前補上"], ["found", "已經是 1"], ["muted", "0"]],
    });
    const INFO_X = 576;
    const GX = 400, GY = 214, GR = 112;

    let n = 4, M = empty(4), mode = "warshall";

    const nIn = ui.input(player, { value: "4", width: 46, type: "number" });
    nIn.setAttribute("aria-label", "集合大小 n（2～6）");
    nIn.title = "集合大小 n（2～6）";
    const pIn = ui.input(player, { value: "", width: 230, placeholder: "(1,2) (2,3)" });
    pIn.setAttribute("aria-label", "序對");

    const cs = () => (n <= 4 ? 36 : 30);
    const mx0 = () => (n <= 4 ? 70 : 62);
    const my0 = 100;

    // 矩陣＋有向圖的畫面。opt：Wm（要畫的矩陣）、cells、added（先前補上的格子 Set）、edgeState、v、dashedNew、info、title
    function frame(caption, line, opt = {}) {
      const Wm = opt.Wm || M;
      const added = opt.added || new Set();
      const cells = Object.assign({}, opt.cells || {});
      added.forEach((key) => { if (!cells[key]) cells[key] = "visited"; });
      const mat = drawMatrix("m", Wm, mx0(), my0, cs(), cells, { title: opt.title || "矩陣 M_R" });
      const pos = graphPos(n, GX, GY, GR);
      const est = opt.edgeState || {};
      const es = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const key = i + "," + j;
        if (Wm[i][j]) es.push({ i, j, state: est[key] || (added.has(key) ? "visited" : "default") });
      }
      (opt.dashedNew || []).forEach(([i, j]) => es.push({ i, j, state: "new", dashed: true }));
      const g = drawGraph("g", pos, opt.v || {}, es);
      const labels = mat.labels.concat([{ id: "gt", x: GX, y: 30, text: "有向圖", cls: "title" }]);
      labels.push({ id: "cnt", x: mx0() + (n * cs()) / 2, y: my0 + n * cs() + 24, text: `n = ${n}，1 的個數 = ${ones(Wm)}` });
      (opt.info || []).forEach((t, k) => labels.push({ id: "i" + k, x: INFO_X, y: 60 + k * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes: mat.nodes.concat(g.nodes), edges: g.edges, labels, caption, line };
    }

    // ---------- 模式一：Warshall ----------
    function warshallOp() {
      mode = "warshall";
      player.setCode(CODE.warshall);
      const r = new Recorder();
      const Wm = clone(M);
      const added = new Set();
      const hist = [[`${Wn(0)}：${ones(Wm)} 個 1`, ""]];
      const info = (extra) => [["Warshall", "title"]].concat(hist, extra || []);
      r.push(frame(`W<sub>0</sub> = M<sub>R</sub>，共 ${ones(Wm)} 個 1。W<sub>k</sub>[i][j] = 1 的意思是：i 到 j 有一條路，<b>中間經過的點都在 {1, …, k} 裡</b>。W<sub>0</sub> 不准有中間點，所以只有直接的邊。接下來 k = 1 到 ${n}，每輪多開放一個點當中間點。`, null,
        { Wm, title: Wn(0), info: info() }));
      for (let k = 0; k < n; k++) {
        const ins = range(n).filter((i) => Wm[i][k]), outs = range(n).filter((j) => Wm[k][j]);
        const cells = {}, est = {}, fresh = [], had = [];
        ins.forEach((i) => { cells[i + "," + k] = "compare"; est[i + "," + k] = "compare"; });
        outs.forEach((j) => { cells[k + "," + j] = "compare"; est[k + "," + j] = "compare"; });
        ins.forEach((i) => outs.forEach((j) => {
          if (Wm[i][j]) { if (!cells[i + "," + j]) cells[i + "," + j] = "found"; had.push([i, j]); }
          else { cells[i + "," + j] = "new"; fresh.push([i, j]); }
        }));
        const kk = k + 1;
        const inTxt = ins.length ? `{${ins.map((i) => i + 1).join(", ")}}` : "∅";
        const outTxt = outs.length ? `{${outs.map((j) => j + 1).join(", ")}}` : "∅";
        let cap = `<b>k = ${kk}</b>：開放 ${kk} 當中間點。第 ${kk} <b>行</b>是 1 的列 ${inTxt}（走得到 ${kk} 的點），第 ${kk} <b>列</b>是 1 的行 ${outTxt}（${kk} 走得到的點），藍色。`;
        if (!ins.length || !outs.length) cap += ` ${!ins.length ? `沒有點走得到 ${kk}` : `${kk} 走不到任何點`}，交叉格是空的，這一輪什麼都不會變。`;
        else cap += ` 只有兩者的交叉格 (i, j) 會滿足 W[i][${kk}] ∧ W[${kk}][j] = 1，共 ${ins.length} × ${outs.length} = ${ins.length * outs.length} 格：` +
          (fresh.length ? `其中 ${list(fresh.map(([i, j]) => pairStr(i, j)))} 原本是 0（紫色），要補成 1，例如 ${fresh[0][0] + 1} ⇝ ${kk} ⇝ ${fresh[0][1] + 1}。` : "全部本來就是 1（綠色），不用補。") +
          `其他格子不用看：W[i][${kk}] 或 W[${kk}][j] 有一個是 0，OR 的右半邊就是 0。`;
        r.push(frame(cap, LW.k, { Wm, added, cells, edgeState: est, v: { [k]: "active" }, dashedNew: fresh, title: `${Wn(k)} → ${Wn(kk)}`, info: info() }));
        fresh.forEach(([i, j]) => { Wm[i][j] = 1; });
        const nc = {};
        fresh.forEach(([i, j]) => { nc[i + "," + j] = "new"; });
        const ne = {};
        fresh.forEach(([i, j]) => { ne[i + "," + j] = "new"; });
        hist.push([`${Wn(kk)}：+${fresh.length} → ${ones(Wm)}`, ""]);
        r.push(frame(fresh.length
          ? `W<sub>${kk}</sub>：補上 ${list(fresh.map(([i, j]) => pairStr(i, j)))}，共 ${fresh.length} 個新的 1（紫色），有向圖同步多出這些邊（${fresh.map(([i, j]) => `${i + 1}→${j + 1}`).slice(0, 4).join("、")}${fresh.length > 4 ? "…" : ""}）。注意這一輪讀到的第 ${kk} 列、第 ${kk} 行本身不會被改到，所以可以直接在同一個矩陣上更新。`
          : `W<sub>${kk}</sub> = W<sub>${k}</sub>：沒有新增。`, LW.upd,
          { Wm, added, cells: nc, edgeState: ne, v: { [k]: "active" }, title: Wn(kk), info: info() }));
        fresh.forEach(([i, j]) => added.add(i + "," + j));
      }
      const add = added.size;
      r.push(frame(`完成：W<sub>${n}</sub> 允許任何點當中間點，就是遞移閉包 M<sub>R*</sub>，共 ${ones(Wm)} 個 1，${add ? `比 R 多了 ${add} 個（青色）` : "和 R 一樣：R 本來就遞移，一個都不用補"}。總共 n = ${n} 輪、每輪看 n² = ${n * n} 格、每格 1 個 AND + 1 個 OR：2n³ = <b>${2 * n * n * n}</b> 次位元運算，Θ(n³)。`, null,
        { Wm, added, title: `${Wn(n)} = M_R*`, info: info([[`2n³ = ${2 * n * n * n} 次運算`, "ok"]]) }));
      return r.frames;
    }

    // ---------- 模式二：R ∪ R² ∪ … ∪ Rⁿ ----------
    function powersOp() {
      mode = "powers";
      player.setCode(CODE.powers);
      const r = new Recorder();
      const c = n <= 4 ? 34 : 28;
      const xs = n <= 4 ? [60, 290, 520] : [46, 276, 506];
      const y0 = 84;
      let P = clone(M), T = clone(M), ops = 0;
      const prodCost = n * n * (2 * n - 1), joinCost = n * n;
      function fr(caption, line, p, st = {}) {
        const A = drawMatrix("a", M, xs[0], y0, c, {}, { title: "M_R（R）" });
        const B = drawMatrix("b", P, xs[1], y0, c, st.b || {}, { title: p === 1 ? "R¹ = R" : pow(p) });
        const C = drawMatrix("c", T, xs[2], y0, c, st.c || {}, { title: p === 1 ? "T = R" : `T = R ∪ … ∪ ${pow(p)}` });
        const labels = A.labels.concat(B.labels, C.labels);
        const yb = y0 + n * c + 34;
        labels.push({ id: "o1", x: 40, y: yb, text: `一次布林乘法 n²(2n−1) = ${prodCost} 次，一次聯集 n² = ${joinCost} 次`, anchor: "start" });
        labels.push({ id: "o2", x: 40, y: yb + 28, text: `目前累計：${ops} 次位元運算`, cls: "strong", anchor: "start" });
        (st.info || []).forEach((t, k) => labels.push({ id: "s" + k, x: 40, y: yb + 56 + k * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
        return { nodes: A.nodes.concat(B.nodes, C.nodes), labels, caption, line };
      }
      r.push(fr(`另一種做法直接用定理：R* = R ∪ R² ∪ … ∪ R<sup>n</sup>。R<sup>p</sup>[i][j] = 1 ⇔ i 到 j 有一條<b>長度恰好 p</b> 的路。先令 R¹ = R、T = R，再算 R² = R ⊙ M<sub>R</sub>、R³ = R² ⊙ M<sub>R</sub>…，每算出一個就 OR 進 T。n = ${n}，要做 ${n - 1} 次布林乘法。`, LP.init, 1));
      let lastNew = 1;
      for (let p = 2; p <= n; p++) {
        P = boolMul(P, M); ops += prodCost;
        const fresh = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (P[i][j] && !T[i][j]) fresh.push([i, j]);
        const bst = {}, cst = {};
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (P[i][j]) bst[i + "," + j] = T[i][j] ? "found" : "new";
        fresh.forEach(([i, j]) => { T[i][j] = 1; cst[i + "," + j] = "new"; });
        ops += joinCost;
        if (fresh.length) lastNew = p;
        r.push(fr(`R<sup>${p}</sup> = R<sup>${p - 1}</sup> ⊙ M<sub>R</sub>：長度 ${p} 的路共 ${ones(P)} 對。${fresh.length
          ? `其中 ${list(fresh.map(([i, j]) => pairStr(i, j)))} 是 T 還沒有的（紫色），OR 進 T 之後 T 有 ${ones(T)} 個 1。`
          : `這些對 T 都已經有了（綠色），T 不變，仍是 ${ones(T)} 個 1。`}累計 ${ops} 次運算。`, fresh.length ? LP.join : LP.prod, p, { b: bst, c: cst }));
      }
      const wOps = 2 * n * n * n;
      r.push(fr(`完成：T = M<sub>R*</sub>，${ones(T)} 個 1。乘冪法共 ${n - 1} 次乘法、${n - 1} 次聯集 = <b>${ops}</b> 次位元運算，約 2n⁴；Warshall 只要 2n³ = <b>${wOps}</b> 次，差了 n − 1 = ${n - 1} 倍。${lastNew === 1 ? `（這個例子 R 本來就遞移，R² 以後都沒有新的 1，但事先不知道，公式仍要算到 R<sup>${n}</sup>。）` : lastNew < n ? `（這個例子 R<sup>${lastNew}</sup> 之後就沒有新的 1，但事先不知道，公式仍要算到 R<sup>${n}</sup>。）` : ""}`, null, n,
        { info: [[`乘冪法 ${ops} 次 vs Warshall ${wOps} 次`, "ok"]] }));
      return r.frames;
    }

    // ---------- 自反閉包、對稱閉包 ----------
    function reflOp() {
      mode = "refl";
      player.setCode(CODE.rs);
      const r = new Recorder();
      const miss = range(n).filter((i) => !M[i][i]);
      const cells = {}, v = {};
      range(n).forEach((i) => { cells[i + "," + i] = M[i][i] ? "found" : "new"; v[i] = M[i][i] ? "found" : "new"; });
      const info = [["自反閉包 R ∪ Δ", "title"], [`原本 ${ones(M)} 個 1`, ""]];
      r.push(frame(`<b>自反閉包</b> = R ∪ Δ，Δ = {(a, a) | a ∈ A} 是對角線。只要把對角線補滿：${miss.length ? `缺 ${list(miss.map((i) => pairStr(i, i)))}，共 ${miss.length} 個（紫色虛線自環）` : "對角線本來就全是 1，R 已經自反，閉包就是 R 本身"}。`, LR.refl,
        { cells, v, dashedNew: miss.map((i) => [i, i]), info }));
      const Rr = clone(M);
      miss.forEach((i) => { Rr[i][i] = 1; });
      const nc = {};
      miss.forEach((i) => { nc[i + "," + i] = "new"; });
      r.push(frame(`補完：r(R) 有 ${ones(Rr)} 個 1 = 原本 ${ones(M)} + 補上 ${miss.length}。任何自反關係都必須含這 ${n} 個 (a, a)，也必須含 R，所以 R ∪ Δ 是<b>最小</b>的。`, null,
        { Wm: Rr, cells: nc, title: "r(R)", info: info.concat([[`補 ${miss.length} → ${ones(Rr)} 個 1`, "ok"]]) }));
      return r.frames;
    }
    function symOp() {
      mode = "sym";
      player.setCode(CODE.rs);
      const r = new Recorder();
      const miss = [], cells = {}, est = {};
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (M[i][j] && !M[j][i]) miss.push([j, i]);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (M[i][j]) {
        if (i === j) continue;
        cells[i + "," + j] = M[j][i] ? "found" : "compare";
        est[i + "," + j] = M[j][i] ? "found" : "compare";
      }
      miss.forEach(([i, j]) => { cells[i + "," + j] = "new"; });
      const info = [["對稱閉包 R ∪ R⁻¹", "title"], [`原本 ${ones(M)} 個 1`, ""]];
      r.push(frame(`<b>對稱閉包</b> = R ∪ R⁻¹：每個 (i, j) ∈ R 都補上反方向 (j, i)，矩陣上就是 M ∨ Mᵀ。${miss.length
        ? `藍色的 ${list(miss.map(([i, j]) => pairStr(j, i)))} 沒有反方向，要補 ${list(miss.map(([i, j]) => pairStr(i, j)))}，共 ${miss.length} 個（紫色）。對角線的 (a, a) 反過來是自己，不用補。`
        : "每個 1 的鏡像位置本來就是 1，R 已經對稱，閉包就是 R 本身。"}`, LR.sym, { cells, edgeState: est, dashedNew: miss, info }));
      const Rs = clone(M);
      miss.forEach(([i, j]) => { Rs[i][j] = 1; });
      const nc = {}, ne = {};
      miss.forEach(([i, j]) => { nc[i + "," + j] = "new"; ne[i + "," + j] = "new"; });
      r.push(frame(`補完：s(R) 有 ${ones(Rs)} 個 1 = 原本 ${ones(M)} + 補上 ${miss.length}。補的個數 = 「非對角、鏡像是 0 的 1」的個數。注意 s(R) 通常<b>不遞移</b>，要再做遞移閉包才是等價關係的一部分。`, null,
        { Wm: Rs, cells: nc, edgeState: ne, title: "s(R)", info: info.concat([[`補 ${miss.length} → ${ones(Rs)} 個 1`, "ok"]]) }));
      return r.frames;
    }

    const OPS = { warshall: warshallOp, powers: powersOp, refl: reflOp, sym: symOp };
    const run = (autoplay = true) => {
      const f = OPS[mode]();
      if (mode === "powers") player.resize(W, 84 + n * (n <= 4 ? 34 : 28) + 120);
      else player.resize(W, H);
      player.load(f, { autoplay });
    };

    function readInputs() {
      const v = ui.int(nIn, { min: 2, max: MAX_N });
      if (v === null) { showError(`集合大小請輸入 2～${MAX_N} 的整數：太大矩陣和有向圖畫不下，1 個元素又看不出閉包的變化。`); return false; }
      const ps = parsePairs(pIn.value, v);
      if (typeof ps === "string") {
        pIn.classList.add("is-error"); setTimeout(() => pIn.classList.remove("is-error"), 700);
        showError(ps); return false;
      }
      n = v; M = empty(n);
      ps.forEach(([a, b]) => (M[a][b] = 1));
      return true;
    }
    function showError(msg) {
      const keep = mode;
      mode = "warshall"; player.setCode(CODE.warshall); player.resize(W, H);
      player.load([frame(iconHTML("alert") + " " + msg, null)], { autoplay: false });
      mode = keep === "powers" ? "warshall" : keep;
    }
    function setRel(size, pairs) {
      n = size; M = empty(n);
      pairs.forEach(([a, b]) => (M[a - 1][b - 1] = 1));
      nIn.value = String(n); pIn.value = toText(M);
    }

    ui.button(player, "Warshall", () => { if (readInputs()) { mode = "warshall"; run(); } });
    ui.button(player, "R ∪ R² ∪ … ∪ Rⁿ", () => { if (readInputs()) { mode = "powers"; run(); } });
    ui.button(player, "自反閉包", () => { if (readInputs()) { mode = "refl"; run(); } });
    ui.button(player, "對稱閉包", () => { if (readInputs()) { mode = "sym"; run(); } });
    const EX = {
      "頁面例子": [4, [[1, 2], [2, 3], [3, 1], [4, 2]]],
      "4 點環": [4, [[1, 2], [2, 3], [3, 4], [4, 1]]],
      "鏈 1→…→5": [5, [[1, 2], [2, 3], [3, 4], [4, 5]]],
      "中央 112 矩陣": [6, [[1, 6], [2, 3], [2, 4], [2, 5], [3, 4], [3, 5], [4, 4], [4, 5], [6, 6]]],
      "中央 114 矩陣": [6, [[1, 1], [1, 5], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [3, 1], [3, 3], [3, 4], [3, 5], [4, 4], [4, 5], [5, 5], [6, 3], [6, 4], [6, 5], [6, 6]]],
    };
    Object.keys(EX).forEach((k) => ui.button(player, k, () => { setRel(...EX[k]); run(); }, "ghost"));
    ui.button(player, "隨機", () => {
      const v = ui.int(nIn, { min: 2, max: MAX_N });
      n = v === null ? 4 : v; M = empty(n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) M[i][j] = Math.random() < 0.22 ? 1 : 0;
      nIn.value = String(n); pIn.value = toText(M);
      run();
    }, "ghost");

    // 點矩陣格子切換 R 的 (i, j)：只認畫 R 本身的那一張（Warshall／閉包模式的第一步、乘冪法最左邊的 M_R）
    player.svg.addEventListener("click", (e) => {
      const g = e.target.closest && e.target.closest("g.vnode");
      if (!g) return;
      const id = Object.keys(player.els.node).find((k) => player.els.node[k] === g);
      const m = /^(m|a)(\d)_(\d)$/.exec(id || "");
      if (!m) return;
      const i = +m[2], j = +m[3];
      if (i >= n || j >= n) return;
      M[i][j] = M[i][j] ? 0 : 1;
      nIn.value = String(n); pIn.value = toText(M);
      run(false);
      const f = player.frames[0];
      player.caption.innerHTML = `已在 R ${M[i][j] ? "加入" : "移除"} ${pairStr(i, j)}，從頭重算。` + (f.caption || "");
    });

    setRel(4, [[1, 2], [2, 3], [3, 1], [4, 2]]);
    const demo = warshallOp();
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = {1, 2, 3, 4}，R = {(1,2), (2,3), (3,1), (4,2)}，用 Warshall 求遞移閉包。可以改集合大小與序對、直接點矩陣格子切換 0 / 1，或改用乘冪法、自反閉包、對稱閉包。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  const EXR = [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]];   // 頁面主例
  const edgesOf = (M, st) => {
    const es = [];
    M.forEach((row, i) => row.forEach((v, j) => v && es.push({ i, j, state: st ? st(i, j) : "default" })));
    return es;
  };

  // 圖 1：R、自反閉包、對稱閉包、遞移閉包
  figure("cl-three-closures", () => {
    const n = 4;
    const R = EXR;
    const r = R.map((row, i) => row.map((v, j) => (i === j ? 1 : v)));
    const s = R.map((row, i) => row.map((v, j) => (v || R[j][i] ? 1 : 0)));
    const t = [[1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0]];
    const panels = [["(a) R：4 對", R], ["(b) 自反閉包：+4", r], ["(c) 對稱閉包：+4", s], ["(d) 遞移閉包：+8", t]];
    let nodes = [], edges = [], labels = [];
    panels.forEach(([title, Mx], k) => {
      const cx = 96 + k * 190;
      const pos = graphPos(n, cx, 152, 58);
      const g = drawGraph("p" + k, pos, {}, edgesOf(Mx, (i, j) => (R[i][j] ? "default" : "new")), 15);
      nodes = nodes.concat(g.nodes); edges = edges.concat(g.edges);
      labels.push({ id: "t" + k, x: cx, y: 28, text: title, cls: "title" });
    });
    labels.push({ id: "n", x: 390, y: 284, text: "紫色是閉包補上的邊；三種閉包都是「包含 R 且有該性質」的最小關係" });
    return { width: 780, height: 306, nodes, edges, labels };
  });

  // 圖 2：路徑長度與 Rⁿ
  figure("cl-paths-powers", () => {
    const R = EXR, n = 4;
    const R2 = boolMul(R, R), R3 = boolMul(R2, R);
    const panels = [["R：長度 1", R, "default"], ["R²：長度 2", R2, "compare"], ["R³：長度 3", R3, "active"]];
    let nodes = [], labels = [];
    panels.forEach(([title, Mx, st], k) => {
      const x0 = 50 + k * 170;
      const cells = {};
      Mx.forEach((row, i) => row.forEach((v, j) => { if (v) cells[i + "," + j] = st; }));
      const d = drawMatrix("q" + k, Mx, x0, 84, 32, cells, { title });
      nodes = nodes.concat(d.nodes); labels = labels.concat(d.labels);
    });
    const T = [[1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0]];
    const cellsT = {};
    T.forEach((row, i) => row.forEach((v, j) => { if (v) cellsT[i + "," + j] = "found"; }));
    const d = drawMatrix("q3", T, 560, 84, 32, cellsT, { title: "R ∪ R² ∪ R³ ∪ R⁴" });
    nodes = nodes.concat(d.nodes); labels = labels.concat(d.labels);
    labels.push({ id: "u1", x: 360, y: 236, text: "R² 的 (1, 3)：1 → 2 → 3；R³ 的 (1, 1)：1 → 2 → 3 → 1 繞一圈回來" });
    labels.push({ id: "u2", x: 360, y: 262, text: "R⁴ = R（環長 3），不再產生新的對；4 → … 永遠走不回 4，第 4 行全是 0" });
    return { width: 740, height: 284, nodes, labels };
  });

  // 圖 3：Warshall 第 k 輪只看第 k 行 × 第 k 列的交叉
  figure("cl-warshall-cross", () => {
    // W2 → W3（頁面主例，k = 3）
    const W2 = [[0, 1, 1, 0], [0, 0, 1, 0], [1, 1, 1, 0], [0, 1, 1, 0]];
    const k = 2;
    const cells = {};
    for (let i = 0; i < 4; i++) { if (W2[i][k]) cells[i + "," + k] = "compare"; if (W2[k][i]) cells[k + "," + i] = "compare"; }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (W2[i][k] && W2[k][j] && i !== k && j !== k) cells[i + "," + j] = W2[i][j] ? "found" : "new";
    const d = drawMatrix("w", W2, 80, 84, 40, cells, { title: "W₂ → W₃（k = 3）" });
    d.nodes.forEach((nd) => { if (nd.state === "new") nd.label = "0→1"; });
    const labels = d.labels.concat([
      { id: "a", x: 300, y: 76, text: "第 3 行（藍）：1、2、3、4 都走得到 3", anchor: "start" },
      { id: "b", x: 300, y: 104, text: "第 3 列（藍）：3 走得到 1、2、3", anchor: "start" },
      { id: "c", x: 300, y: 140, text: "交叉格 (i, j)：i ⇝ 3 ⇝ j 成立", anchor: "start", cls: "strong" },
      { id: "d", x: 300, y: 172, text: "紫色 0→1：(1,1)、(2,1)、(2,2)、(4,1) 新增", anchor: "start" },
      { id: "e", x: 300, y: 200, text: "綠色：本來就是 1，不變", anchor: "start" },
      { id: "f", x: 300, y: 228, text: "其他格：W[i][3] 或 W[3][j] 是 0，不會變", anchor: "start" },
    ]);
    return { width: 700, height: 270, nodes: d.nodes, labels };
  });

  // 圖 4：閉包的順序：先遞移再對稱 vs 先對稱再遞移
  figure("cl-order-matters", () => {
    const R = [[0, 1, 0], [0, 0, 0], [0, 1, 0]];      // (1,2)、(3,2)
    const st = [[0, 1, 0], [1, 0, 1], [0, 1, 0]];     // s(t(R))
    const ts = [[1, 1, 1], [1, 1, 1], [1, 1, 1]];     // t(s(R))
    const panels = [["(a) R = {(1,2), (3,2)}", R, () => "default"], ["(b) 先遞移再對稱", st, (i, j) => (R[i][j] ? "default" : "visited")], ["(c) 先對稱再遞移", ts, (i, j) => (R[i][j] ? "default" : st[i][j] ? "visited" : "new")]];
    let nodes = [], edges = [], labels = [];
    panels.forEach(([title, Mx, f], k) => {
      const cx = 120 + k * 240;
      const pos = graphPos(3, cx, 150, 62);
      const es = edgesOf(Mx, f);
      if (k === 1) es.push({ i: 0, j: 2, state: "removed", dashed: true });
      const g = drawGraph("o" + k, pos, {}, es, 16);
      nodes = nodes.concat(g.nodes); edges = edges.concat(g.edges);
      labels.push({ id: "t" + k, x: cx, y: 28, text: title, cls: "title" });
    });
    labels.push({ id: "b1", x: 360, y: 262, text: "(b) t(R) = R（沒有兩步的路），再補對稱：1 ~ 2、2 ~ 3 卻缺 (1, 3)（紅色虛線），不遞移" });
    labels.push({ id: "b2", x: 360, y: 288, text: "(c) 對稱後 1–2–3 連通，遞移閉包補滿 9 對（紫色），是等價關係" });
    return { width: 720, height: 310, nodes, edges, labels };
  });

  // 圖 5：反自反閉包不存在
  figure("cl-no-closure", () => {
    const pos = graphPos(2, 170, 130, 60);
    const g = drawGraph("x", pos, { 0: "removed" }, [{ i: 0, j: 0, state: "removed" }, { i: 0, j: 1 }], 18);
    const pos2 = graphPos(2, 500, 130, 60);
    const g2 = drawGraph("y", pos2, {}, [{ i: 0, j: 1, state: "removed" }, { i: 1, j: 0, state: "removed" }], 18);
    const labels = [
      { id: "t1", x: 170, y: 28, text: "(a) R = {(1,1), (1,2)}", cls: "title" },
      { id: "a1", x: 170, y: 212, text: "(1, 1) 已在 R 裡，任何包含 R 的關係", anchor: "middle" },
      { id: "a2", x: 170, y: 236, text: "都有自環 → 沒有反自反閉包", anchor: "middle" },
      { id: "t2", x: 500, y: 28, text: "(b) R = {(1,2), (2,1)}", cls: "title" },
      { id: "b1", x: 500, y: 212, text: "1 ≠ 2 卻一來一回，加多少對都拿不掉", anchor: "middle" },
      { id: "b2", x: 500, y: 236, text: "→ 沒有反對稱閉包", anchor: "middle" },
    ];
    return { width: 680, height: 260, nodes: g.nodes.concat(g2.nodes), edges: g.edges.concat(g2.edges), labels };
  });
})();
