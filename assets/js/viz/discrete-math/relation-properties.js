/* =====================================================================
   Relations and Their Properties（關係與其性質）主題的視覺化
   - relation-lab : 輸入集合大小與序對（或點矩陣格子），同步顯示 0-1 矩陣與有向圖，
                    逐一檢查自反、反自反、對稱、反對稱、非對稱、遞移，標出反例；
                    另可逐格計算 R ∘ R 的布林矩陣乘法，判斷 R² ⊆ R
   - 靜態圖：rp-three-views、rp-property-patterns、rp-counting-cells、rp-compose
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 由 .work/gen_code.py 從 code/discrete-math/relation-properties.c 抽出，不要手改
  // CODE-BEGIN
  const CODE = {
    props: [
      "int isReflexive(void) {",
      "  for (int i = 0; i < n; i++)",
      "    if (!R[i][i]) return 0;                      /* 對角線有 0：少了 (i, i) */",
      "  return 1;",
      "}",
      "",
      "int isIrreflexive(void) {",
      "  for (int i = 0; i < n; i++)",
      "    if (R[i][i]) return 0;                       /* 對角線有 1：有 (i, i) */",
      "  return 1;",
      "}",
      "",
      "int isSymmetric(void) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = i + 1; j < n; j++)",
      "      if (R[i][j] != R[j][i]) return 0;          /* M 和 Mᵀ 這一格不同 */",
      "  return 1;",
      "}",
      "",
      "int isAntisymmetric(void) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = i + 1; j < n; j++)",
      "      if (R[i][j] && R[j][i]) return 0;          /* i ≠ j 卻一來一回 */",
      "  return 1;",
      "}",
      "",
      "int isAsymmetric(void) {",
      "  return isAntisymmetric() && isIrreflexive();   /* 非對稱 = 反對稱 + 反自反 */",
      "}",
      "",
      "int isTransitive(void) {",
      "  for (int a = 0; a < n; a++)",
      "    for (int b = 0; b < n; b++)",
      "      if (R[a][b])",
      "        for (int c = 0; c < n; c++)",
      "          if (R[b][c] && !R[a][c]) return 0;     /* a → b → c，卻沒有 a → c */",
      "  return 1;",
      "}",
    ],
    square: [
      "void boolProduct(int A[][N], int B[][N], int C[][N]) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < n; j++) {",
      "      C[i][j] = 0;",
      "      for (int k = 0; k < n && !C[i][j]; k++)",
      "        if (A[i][k] && B[k][j]) C[i][j] = 1;     /* 找到中繼點 k：i → k → j */",
      "    }",
      "}",
      "",
      "int isTransitiveBySquare(void) {",
      "  int R2[N][N];",
      "  boolProduct(R, R, R2);",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < n; j++)",
      "      if (R2[i][j] && !R[i][j]) return 0;        /* 走兩步到得了，一步卻到不了 */",
      "  return 1;",
      "}",
    ],
  };
  // CODE-END

  const lnIn = (code) => (s, from = 0) => code.findIndex((l, k) => k >= from && l.includes(s)) + 1;
  const lnP = lnIn(CODE.props), lnS = lnIn(CODE.square);
  const LP = {
    refl: lnP("if (!R[i][i]) return 0;"),
    irr: lnP("if (R[i][i]) return 0;"),
    sym: lnP("if (R[i][j] != R[j][i]) return 0;"),
    anti: lnP("if (R[i][j] && R[j][i]) return 0;"),
    asym: lnP("return isAntisymmetric() && isIrreflexive();"),
    transFor: lnP("if (R[a][b])"),
    trans: lnP("if (R[b][c] && !R[a][c]) return 0;"),
  };
  const LS = {
    loopK: lnS("for (int k = 0; k < n && !C[i][j]; k++)"),
    hit: lnS("if (A[i][k] && B[k][j]) C[i][j] = 1;"),
    zero: lnS("C[i][j] = 0;"),
    call: lnS("boolProduct(R, R, R2);"),
    cmp: lnS("if (R2[i][j] && !R[i][j]) return 0;"),
    ok: lnS("return 1;", lnS("int isTransitiveBySquare")),
  };

  const MAX_N = 6;
  const pairStr = (i, j) => `(${i + 1}, ${j + 1})`;
  const list = (arr, max = 4) => (arr.length > max ? arr.slice(0, max).join("、") + ` 等 ${arr.length} 個` : arr.join("、"));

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
  const empty = (n) => Array.from({ length: n }, () => new Array(n).fill(0));
  const boolSq = (M) => M.map((row, i) => row.map((_, j) => (M[i].some((v, k) => v && M[k][j]) ? 1 : 0)));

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
  register("relation-lab", function (root) {
    const W = 720, H = 400;
    const player = new Player(root, {
      title: "Relation Lab 關係性質檢查器", width: W, height: H, wide: true, code: CODE.props,
      legend: [["compare", "正在檢查"], ["found", "符合"], ["removed", "反例"], ["new", "缺少的對"], ["active", "中繼點 k"], ["muted", "0"]],
    });
    const INFO_X = 572;
    const GX = 400, GY = 208, GR = 112;

    let n = 4, M = empty(4), mode = "check";

    const nIn = ui.input(player, { value: "4", width: 46, type: "number" });
    nIn.setAttribute("aria-label", "集合大小 n（2～6）");
    nIn.title = "集合大小 n（2～6）";
    const pIn = ui.input(player, { value: "", width: 230, placeholder: "(1,2) (2,3)" });
    pIn.setAttribute("aria-label", "序對");

    const cs = () => (n <= 4 ? 36 : 30);
    const mx0 = () => (n <= 4 ? 70 : 62);
    const my0 = 96;

    // opt: cells, v（節點狀態）, es（額外的邊 / 邊狀態）, info
    function frame(caption, line, opt = {}) {
      const mat = drawMatrix("m", M, mx0(), my0, cs(), opt.cells || {}, { title: "矩陣 M_R" });
      const pos = graphPos(n, GX, GY, GR);
      const es = [];
      const est = opt.edgeState || {};
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (M[i][j]) es.push({ i, j, state: est[i + "," + j] || "default" });
      (opt.extra || []).forEach(([i, j]) => es.push({ i, j, state: "new", dashed: true }));
      const g = drawGraph("g", pos, opt.v || {}, es);
      const labels = mat.labels.concat([{ id: "gt", x: GX, y: 30, text: "有向圖", cls: "title" }]);
      const cnt = M.reduce((s, r) => s + r.reduce((a, b) => a + b, 0), 0);
      labels.push({ id: "cnt", x: mx0() + (n * cs()) / 2, y: my0 + n * cs() + 24, text: `n = ${n}，|R| = ${cnt}` });
      (opt.info || []).forEach((t, k) => labels.push({ id: "i" + k, x: INFO_X, y: 66 + k * 30, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes: mat.nodes.concat(g.nodes), edges: g.edges, labels, caption, line };
    }

    // ---------- 逐一檢查性質 ----------
    const NAMES = ["自反", "反自反", "對稱", "反對稱", "非對稱", "遞移"];
    function checkOp() {
      mode = "check";
      player.setCode(CODE.props);
      const r = new Recorder();
      const res = [];
      const info = (cur) => [["性質檢查", "title"]].concat(NAMES.map((nm, k) =>
        k < res.length ? [`${nm}：${res[k] ? "成立" : "不成立"}`, res[k] ? "ok" : "warn"] : [k === cur ? `${nm}：檢查中…` : `${nm}：—`, ""]));
      const diag = (st) => { const c = {}; for (let i = 0; i < n; i++) c[i + "," + i] = st(i); return c; };
      const nodesBy = (f) => { const v = {}; for (let i = 0; i < n; i++) { const s = f(i); if (s) v[i] = s; } return v; };
      const cnt = M.reduce((s, row) => s + row.reduce((a, b) => a + b, 0), 0);
      r.push(frame(`集合 A = {${[...Array(n).keys()].map((i) => i + 1).join(", ")}} 上的關係 R 有 <b>${cnt}</b> 個序對。左邊是 0-1 矩陣（第 i 列第 j 行是 1 ⇔ (i, j) ∈ R），右邊是有向圖（(i, j) 畫成 i → j，(i, i) 是自環）。接下來逐一檢查六種性質。`, null, { info: info(-1) }));

      // 1. 自反
      const noLoop = [...Array(n).keys()].filter((i) => !M[i][i]);
      res.push(noLoop.length === 0);
      r.push(frame(noLoop.length === 0
        ? `<b>自反</b>：看對角線。${n} 格全是 1，每個點都有自環 → 自反成立。`
        : `<b>自反</b>：看對角線，要<b>全部</b>是 1。${list(noLoop.map((i) => pairStr(i, i)))} 是 0（紅色），這些點沒有自環 → 自反不成立。`, LP.refl,
        { cells: diag((i) => (M[i][i] ? "found" : "removed")), v: nodesBy((i) => (M[i][i] ? "found" : "removed")), info: info(0) }));

      // 2. 反自反
      const loops = [...Array(n).keys()].filter((i) => M[i][i]);
      res.push(loops.length === 0);
      r.push(frame(loops.length === 0
        ? `<b>反自反</b>：對角線要<b>全部</b>是 0。這裡全是 0，沒有任何自環 → 反自反成立。`
        : `<b>反自反</b>：對角線要全部是 0，但 ${list(loops.map((i) => pairStr(i, i)))} 是 1（紅色）→ 不成立。${noLoop.length ? "注意自反、反自反<b>兩個都不成立</b>：它們不是互補的，對角線有 0 也有 1 就兩個都失敗。" : ""}`, LP.irr,
        { cells: diag((i) => (M[i][i] ? "removed" : "found")), v: nodesBy((i) => (M[i][i] ? "removed" : null)), info: info(1) }));

      // 3. 對稱：M 與 Mᵀ 比較
      const diff = [], mutual = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        if (M[i][j] !== M[j][i]) diff.push(M[i][j] ? [i, j] : [j, i]);
        else if (M[i][j]) mutual.push([i, j]);
      }
      res.push(diff.length === 0);
      {
        const cells = {}, est = {};
        diff.forEach(([a, b]) => { cells[a + "," + b] = "removed"; cells[b + "," + a] = "new"; est[a + "," + b] = "removed"; });
        mutual.forEach(([a, b]) => { cells[a + "," + b] = "found"; cells[b + "," + a] = "found"; est[a + "," + b] = "found"; est[b + "," + a] = "found"; });
        r.push(frame(diff.length === 0
          ? `<b>對稱</b>：把 M 沿對角線對折，M[i][j] 都要等於 M[j][i]（M = Mᵀ）。${mutual.length ? `所有非對角的 1 都成對出現（綠色，共 ${mutual.length} 組一來一回）` : "對角線外沒有 1"} → 對稱成立。`
          : `<b>對稱</b>：M[i][j] 要等於 M[j][i]。${list(diff.map(([a, b]) => `${pairStr(a, b)} 有、${pairStr(b, a)} 沒有`), 3)}（紅色是有的那格，紫色是缺的那格）→ 對稱不成立。`, LP.sym,
          { cells, edgeState: est, info: info(2) }));
      }

      // 4. 反對稱
      res.push(mutual.length === 0);
      {
        const cells = {}, est = {}, v = {};
        mutual.forEach(([a, b]) => { cells[a + "," + b] = cells[b + "," + a] = "removed"; est[a + "," + b] = est[b + "," + a] = "removed"; v[a] = v[b] = "removed"; });
        if (!mutual.length) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && M[i][j]) { cells[i + "," + j] = "found"; est[i + "," + j] = "found"; }
        r.push(frame(mutual.length === 0
          ? `<b>反對稱</b>：對角線<b>以外</b>，M[i][j] 和 M[j][i] 不能同時是 1。${diff.length ? "每個非對角的 1，它的對稱位置都是 0" : "對角線外沒有 1，條件自動成立"}；有向圖裡沒有一來一回的兩支箭頭 → 反對稱成立。（對角線不管，自環可以有。）`
          : `<b>反對稱</b>：${list(mutual.map(([a, b]) => `${pairStr(a, b)} 與 ${pairStr(b, a)}`), 3)} 同時是 1（紅色），${mutual[0][0] + 1} ≠ ${mutual[0][1] + 1} 卻一來一回 → 反對稱不成立。`, LP.anti,
          { cells, edgeState: est, v, info: info(3) }));
      }

      // 5. 非對稱 = 反對稱 + 反自反
      res.push(res[1] && res[3]);
      {
        const cells = {}, v = {}, est = {};
        loops.forEach((i) => { cells[i + "," + i] = "removed"; v[i] = "removed"; est[i + "," + i] = "removed"; });
        mutual.forEach(([a, b]) => { cells[a + "," + b] = cells[b + "," + a] = "removed"; est[a + "," + b] = est[b + "," + a] = "removed"; });
        const why = res[4] ? "反對稱、反自反都成立 → 非對稱成立：任何 (a, b) ∈ R 都沒有 (b, a)，連 a = b 也不行。"
          : `非對稱要求 (a, b) ∈ R ⇒ (b, a) ∉ R，<b>包含 a = b</b>，所以等於「反對稱且反自反」。這裡${[!res[3] ? "反對稱" : "", !res[1] ? "反自反" : ""].filter(Boolean).join("、")}不成立（紅色）→ 非對稱不成立。`;
        r.push(frame(`<b>非對稱</b>：${why}`, LP.asym, { cells, v, edgeState: est, info: info(4) }));
      }

      // 6. 遞移：以每個點 b 當中繼點
      const missAll = [];
      let shown = 0;
      for (let b = 0; b < n; b++) {
        const ins = [...Array(n).keys()].filter((a) => M[a][b]), outs = [...Array(n).keys()].filter((c) => M[b][c]);
        if (!ins.length || !outs.length) continue;
        const cells = {}, est = {}, miss = [];
        ins.forEach((a) => { est[a + "," + b] = "compare"; cells[a + "," + b] = "compare"; });
        outs.forEach((c) => { est[b + "," + c] = "compare"; cells[b + "," + c] = "compare"; });
        ins.forEach((a) => outs.forEach((c) => {
          if (M[a][c]) { if (!cells[a + "," + c]) cells[a + "," + c] = "found"; }
          else { cells[a + "," + c] = "new"; miss.push([a, c]); }
        }));
        miss.forEach((p) => { if (!missAll.some((q) => q[0] === p[0] && q[1] === p[1])) missAll.push(p); });
        shown++;
        const paths = ins.length * outs.length;
        r.push(frame(miss.length === 0
          ? `<b>遞移</b>：以 <b>${b + 1}</b> 當中間點。進來的 ${list(ins.map((a) => a + 1 + ""))} → ${b + 1}，出去的 ${b + 1} → ${list(outs.map((c) => c + 1 + ""))}（藍色），共 ${paths} 條路 a → ${b + 1} → c，每條都有捷徑 a → c（綠色格子）。`
          : `<b>遞移</b>：以 <b>${b + 1}</b> 當中間點，共 ${paths} 條路 a → ${b + 1} → c。缺少 ${list(miss.map(([a, c]) => pairStr(a, c)))}（紫色虛線／紫色格子）：例如 ${miss[0][0] + 1} → ${b + 1} → ${miss[0][1] + 1}，卻沒有 ${miss[0][0] + 1} → ${miss[0][1] + 1}${miss[0][0] === miss[0][1] ? "（a = c 時缺的是自環，最容易漏看）" : ""}。`, miss.length ? LP.trans : LP.transFor,
          { cells, edgeState: est, v: { [b]: "active" }, extra: miss, info: info(5) }));
      }
      res.push(missAll.length === 0);
      const sum = NAMES.filter((_, k) => res[k]);
      const cellsT = {};
      missAll.forEach(([a, c]) => (cellsT[a + "," + c] = "new"));
      r.push(frame((shown === 0 ? `<b>遞移</b>：沒有任何長度 2 的路 a → b → c（沒有點同時有進來和出去的邊），條件自動成立。` :
        missAll.length ? `<b>遞移不成立</b>：總共缺 ${missAll.length} 對 ${list(missAll.map(([a, c]) => pairStr(a, c)))}。補上它們不一定就遞移，補完可能又產生新的路（要一直補到不變，那是遞移閉包）。` : `<b>遞移成立</b>：每一條 a → b → c 都有 a → c。`)
        + `<br>結論：${sum.length ? "成立的是" + sum.join("、") : "六種性質都不成立"}。`, missAll.length ? LP.trans : null,
        { cells: cellsT, extra: missAll, info: info(6) }));
      return r.frames;
    }

    // ---------- R ∘ R 的布林矩陣乘法 ----------
    function squareOp() {
      mode = "square";
      player.setCode(CODE.square);
      const r = new Recorder();
      const R2 = boolSq(M), c = n <= 4 ? 34 : 28;
      const xs = n <= 4 ? [60, 290, 520] : [46, 276, 506];
      const y0 = 84;
      const shown = empty(n).map((row) => row.map(() => null));
      function fr(caption, line, st = {}) {
        const A = drawMatrix("a", M, xs[0], y0, c, st.a || {}, { title: "M（R）" });
        const B = drawMatrix("b", M, xs[1], y0, c, st.b || {}, { title: "M（R）" });
        const Cm = shown.map((row) => row.map((v) => (v == null ? "" : v)));
        const C = drawMatrix("c", Cm.map((row) => row.map((v) => (v === "" ? 0 : v))), xs[2], y0, c, {}, { title: "M ⊙ M（R²）" });
        C.nodes.forEach((nd) => {
          const [i, j] = nd.id.slice(1).split("_").map(Number);
          if (shown[i][j] == null) { nd.label = ""; nd.state = "ghost"; }
          const s = (st.c || {})[i + "," + j];
          if (s) nd.state = s;
        });
        const mid = y0 + (n * c) / 2;
        const labels = A.labels.concat(B.labels, C.labels, [
          { id: "op1", x: (xs[0] + n * c + xs[1] - 30) / 2, y: mid, text: "⊙", cls: "strong" },
          { id: "op2", x: (xs[1] + n * c + xs[2] - 30) / 2, y: mid, text: "=", cls: "strong" },
        ]);
        (st.info || []).forEach((t, k) => labels.push({ id: "s" + k, x: 40, y: y0 + n * c + 34 + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
        return { nodes: A.nodes.concat(B.nodes, C.nodes), labels, caption, line };
      }
      r.push(fr(`R ∘ R（也寫 R²）的矩陣是 M ⊙ M：和一般矩陣乘法一樣「列乘行」，只是乘法換成 AND、加法換成 OR。R²[i][j] = 1 ⇔ 存在 k 使 M[i][k] = M[k][j] = 1，也就是有一條 <b>兩步</b>的路 i → k → j。`, LS.call));
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const ks = [...Array(n).keys()].filter((k) => M[i][k] && M[k][j]);
        const a = {}, b = {};
        for (let k = 0; k < n; k++) { a[i + "," + k] = "compare"; b[k + "," + j] = "compare"; }
        if (ks.length) { a[i + "," + ks[0]] = "active"; b[ks[0] + "," + j] = "active"; }
        shown[i][j] = R2[i][j];
        r.push(fr(ks.length
          ? `R²[${i + 1}][${j + 1}]：第 ${i + 1} 列 AND 第 ${j + 1} 行。k = ${ks[0] + 1} 時 M[${i + 1}][${ks[0] + 1}] = M[${ks[0] + 1}][${j + 1}] = 1（橘色），找到 ${i + 1} → ${ks[0] + 1} → ${j + 1}，這格是 <b>1</b>${ks.length > 1 ? `（另外還有 k = ${ks.slice(1).map((k) => k + 1).join("、")}，但有一個就夠，迴圈提早停）` : ""}。`
          : `R²[${i + 1}][${j + 1}]：第 ${i + 1} 列和第 ${j + 1} 行沒有同一個位置都是 1，找不到 k，這格是 <b>0</b>。`,
          ks.length ? LS.hit : LS.loopK, { a, b, c: { [i + "," + j]: ks.length ? "found" : "compare" } }));
      }
      const extra = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (R2[i][j] && !M[i][j]) extra.push([i, j]);
      const cst = {}, ast = {};
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (R2[i][j]) cst[i + "," + j] = M[i][j] ? "found" : "removed";
      extra.forEach(([i, j]) => (ast[i + "," + j] = "new"));
      r.push(fr(extra.length
        ? `比較 R² 和 R：R² 是 1、R 卻是 0 的格子有 ${list(extra.map(([i, j]) => pairStr(i, j)))}（右邊紅色、左邊紫色）。兩步到得了、一步到不了 → R² ⊄ R，<b>R 不遞移</b>。`
        : `比較 R² 和 R：R² 的每個 1（綠色）在 R 裡也都是 1，R² ⊆ R → <b>R 遞移</b>。${R2.every((row) => row.every((v) => !v)) ? "（R² 全是 0：根本沒有兩步的路，遞移自動成立。）" : ""}`,
        extra.length ? LS.cmp : LS.ok,
        { a: ast, c: cst, info: [[extra.length ? `R² ⊄ R：多出 ${extra.length} 格 → 不遞移` : "R² ⊆ R → 遞移", extra.length ? "warn" : "ok"]] }));
      return r.frames;
    }

    const run = (autoplay = true) => {
      if (mode === "square") { const f = squareOp(); player.resize(W, Math.max(260, 84 + n * (n <= 4 ? 34 : 28) + 70)); player.load(f, { autoplay }); }
      else { player.resize(W, H); player.load(checkOp(), { autoplay }); }
    };

    function readInputs() {
      const v = ui.int(nIn, { min: 2, max: MAX_N });
      if (v === null) { showError(`集合大小請輸入 2～${MAX_N} 的整數：太大矩陣和有向圖畫不下，1 個元素又看不出對稱、遞移的差別。`); return false; }
      const ps = parsePairs(pIn.value, v);
      if (typeof ps === "string") {
        pIn.classList.add("is-error"); setTimeout(() => pIn.classList.remove("is-error"), 700);
        showError(ps); return false;
      }
      n = v; M = empty(n);
      ps.forEach(([a, b]) => (M[a][b] = 1));
      return true;
    }
    function showError(msg) { mode = "check"; player.resize(W, H); player.load([frame(iconHTML("alert") + " " + msg, null)], { autoplay: false }); }
    function setRel(size, pairs) {
      n = size; M = empty(n);
      pairs.forEach(([a, b]) => (M[a - 1][b - 1] = 1));
      nIn.value = String(n); pIn.value = toText(M);
    }

    ui.button(player, "檢查性質", () => { if (readInputs()) { mode = "check"; run(); } });
    ui.button(player, "R∘R 布林乘法", () => { if (readInputs()) { mode = "square"; run(); } });
    const EX = {
      "空關係": [3, []],
      "≤": [4, [[1, 1], [1, 2], [1, 3], [1, 4], [2, 2], [2, 3], [2, 4], [3, 3], [3, 4], [4, 4]]],
      "整除": [6, [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [2, 2], [2, 4], [2, 6], [3, 3], [3, 6], [4, 4], [5, 5], [6, 6]]],
      "對稱不遞移": [3, [[1, 2], [2, 1], [2, 3], [3, 2]]],
      "中央 114 矩陣": [6, [[1, 1], [1, 5], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [3, 1], [3, 3], [3, 4], [3, 5], [4, 4], [4, 5], [5, 5], [6, 3], [6, 4], [6, 5], [6, 6]]],
    };
    Object.keys(EX).forEach((k) => ui.button(player, k, () => { setRel(...EX[k]); run(); }, "ghost"));
    ui.button(player, "隨機", () => {
      const v = ui.int(nIn, { min: 2, max: MAX_N });
      n = v === null ? 4 : v; M = empty(n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) M[i][j] = Math.random() < 0.3 ? 1 : 0;
      nIn.value = String(n); pIn.value = toText(M);
      run();
    }, "ghost");

    // 點矩陣格子切換 (i, j)：從 Player 畫出的節點找到被點的格子
    player.svg.addEventListener("click", (e) => {
      const g = e.target.closest && e.target.closest("g.vnode");
      if (!g) return;
      const id = Object.keys(player.els.node).find((k) => player.els.node[k] === g);
      const m = /^(m|a|b)(\d)_(\d)$/.exec(id || "");
      if (!m) return;
      const i = +m[2], j = +m[3];
      if (i >= n || j >= n) return;
      M[i][j] = M[i][j] ? 0 : 1;
      nIn.value = String(n); pIn.value = toText(M);
      run(false);
      const f = player.frames[0];
      player.caption.innerHTML = `已${M[i][j] ? "加入" : "移除"} ${pairStr(i, j)}。` + (f.caption || "");
    });

    setRel(4, [[1, 1], [1, 2], [2, 3], [3, 3], [4, 4]]);
    const demo = checkOp();
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = {1, 2, 3, 4}，R = {(1,1), (1,2), (2,3), (3,3), (4,4)}。可以改上面的集合大小與序對，或直接點矩陣的格子切換 0 / 1。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  // 圖 1：同一個關係的三種表示法
  figure("rp-three-views", () => {
    const M = [[1, 1, 0], [0, 0, 1], [1, 0, 0]];
    const labels = [
      { id: "t1", x: 110, y: 30, text: "(a) 序對集合", cls: "title" },
      { id: "s1", x: 110, y: 100, text: "R = { (1,1), (1,2),", anchor: "middle" },
      { id: "s2", x: 110, y: 124, text: "(2,3), (3,1) }", anchor: "middle" },
      { id: "s3", x: 110, y: 168, text: "A = {1, 2, 3}", anchor: "middle" },
      { id: "s4", x: 110, y: 192, text: "|R| = 4 個序對", anchor: "middle" },
    ];
    const mat = drawMatrix("m", M, 270, 96, 40, {}, { title: "(b) 0-1 矩陣" });
    const pos = graphPos(3, 530, 156, 62);
    const es = [];
    M.forEach((row, i) => row.forEach((v, j) => v && es.push({ i, j })));
    const g = drawGraph("g", pos, {}, es);
    labels.push(...mat.labels, { id: "t3", x: 530, y: 30, text: "(c) 有向圖", cls: "title" },
      { id: "mn", x: 330, y: 238, text: "第 i 列第 j 行 = 1 ⇔ (i, j) ∈ R" });
    return { width: 660, height: 270, nodes: mat.nodes.concat(g.nodes), edges: g.edges, labels };
  });

  // 圖 2：四種性質在矩陣上的樣子
  figure("rp-property-patterns", () => {
    const pats = [
      ["(a) 自反：對角線全 1", [[1, 0, 1], [1, 1, 0], [0, 0, 1]], (i, j) => (i === j ? "found" : null)],
      ["(b) 反自反：對角線全 0", [[0, 1, 0], [0, 0, 1], [1, 0, 0]], (i, j) => (i === j ? "compare" : null)],
      ["(c) 對稱：M = Mᵀ", [[0, 1, 1], [1, 1, 0], [1, 0, 0]], (i, j, M) => (i !== j && M[i][j] ? "found" : null)],
      ["(d) 反對稱：鏡像不同時為 1", [[1, 1, 0], [0, 0, 1], [0, 0, 1]], (i, j, M) => (i !== j && M[i][j] ? "active" : i !== j && M[j][i] ? "ghost" : null)],
    ];
    let nodes = [], labels = [];
    pats.forEach(([t, M, f], k) => {
      const x0 = 30 + k * 172;
      const cells = {};
      M.forEach((row, i) => row.forEach((_, j) => { const s = f(i, j, M); if (s) cells[i + "," + j] = s; }));
      const d = drawMatrix("p" + k, M, x0 + 26, 80, 38, cells, {});
      d.nodes.forEach((nd) => { if (nd.state === "ghost") nd.label = "0"; });
      nodes = nodes.concat(d.nodes);
      labels = labels.concat(d.labels, [{ id: "t" + k, x: x0 + 83, y: 30, text: t, cls: "title" }]);
    });
    labels.push({ id: "n1", x: 345, y: 228, text: "(d) 橘色的 1，它的鏡像位置（虛線）都是 0；對角線不受限制" });
    return { width: 720, height: 250, nodes, labels };
  });

  // 圖 3：計數時把 A × A 拆成對角線與「一組兩格」的鏡像對
  figure("rp-counting-cells", () => {
    const n = 4, cs = 42, x0 = 60, y0 = 70;
    const nodes = [], labels = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const st = i === j ? "active" : i < j ? "compare" : "visited";
      nodes.push({ id: `c${i}_${j}`, label: "", shape: "box", w: cs - 4, h: cs - 4, x: x0 + j * cs + cs / 2, y: y0 + i * cs + cs / 2, state: st });
    }
    // 鏡像對編號 1～6，上下三角同一個號碼
    let k = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      k++;
      nodes.find((nd) => nd.id === `c${i}_${j}`).label = String(k);
      nodes.find((nd) => nd.id === `c${j}_${i}`).label = String(k);
    }
    for (let i = 0; i < n; i++) nodes.find((nd) => nd.id === `c${i}_${i}`).label = "d";
    labels.push({ id: "t", x: x0 + (n * cs) / 2, y: 36, text: "n = 4：16 格", cls: "title" });
    const X = 290;
    const rows = [
      ["對角線 d：n = 4 格，每格獨立", "title"],
      ["自反 → 全 1（1 種）；反自反 → 全 0（1 種）", ""],
      ["其他性質 → 每格 0 或 1（2 種）", ""],
      ["鏡像對 1～6：n(n−1)/2 = 6 組，每組兩格", "title"],
      ["對稱：都選或都不選 → 2 種", ""],
      ["反對稱／非對稱：都不選、只選上、只選下 → 3 種", ""],
      ["沒限制：4 種（= 2 × 2）", ""],
    ];
    rows.forEach(([t, c], r) => labels.push({ id: "r" + r, x: X, y: 52 + r * 28 + (r >= 3 ? 14 : 0), text: t, cls: c, anchor: "start" }));
    return { width: 720, height: 270, nodes, labels };
  });

  // 圖 4：合成 S ∘ R：先走 R、再走 S
  figure("rp-compose", () => {
    const col = (pre, names, x) => names.map((nm, i) => ({ id: pre + i, label: nm, x, y: 80 + i * 60, r: 18, state: "default" }));
    const A = col("A", ["1", "2", "3"], 110), B = col("B", ["a", "b"], 330), C = col("C", ["x", "y"], 550);
    B.forEach((nd) => (nd.y += 30)); C.forEach((nd) => (nd.y += 30));
    const nodes = A.concat(B, C);
    const edges = [
      { from: "A0", to: "B0", directed: true, state: "compare" }, { from: "A1", to: "B0", directed: true, state: "compare" },
      { from: "A1", to: "B1", directed: true, state: "compare" },
      { from: "B0", to: "C1", directed: true, state: "active" }, { from: "B1", to: "C0", directed: true, state: "active" },
    ];
    const labels = [
      { id: "ta", x: 110, y: 34, text: "A", cls: "title" }, { id: "tb", x: 330, y: 34, text: "B", cls: "title" }, { id: "tc", x: 550, y: 34, text: "C", cls: "title" },
      { id: "lr", x: 220, y: 236, text: "R ⊆ A × B（藍）", anchor: "middle" },
      { id: "ls", x: 440, y: 236, text: "S ⊆ B × C（橘）", anchor: "middle" },
      { id: "res", x: 330, y: 268, text: "S ∘ R = { (1, y), (2, y), (2, x) }：3 沒有出發的箭頭，所以不出現", cls: "", anchor: "middle" },
    ];
    return { width: 660, height: 290, nodes, edges, labels };
  });
})();
