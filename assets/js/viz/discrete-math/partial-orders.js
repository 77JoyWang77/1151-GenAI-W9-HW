/* =====================================================================
   Partial Orderings（偏序與 Hasse 圖）主題的視覺化
   - poset-lab : 驗證自反／反對稱／遞移 → 去掉自反、遞移邊畫出 Hasse 圖 → 標出極大極小最大最小；
                 兩元素的 lub／glb、lattice 判斷、逐步拓撲排序
   - 靜態圖：po-hasse-steps、po-extremes、po-lattice
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 由 .work/gen_code.py 從 code/discrete-math/partial-orders.c 抽出，不要手改
  // CODE-BEGIN
  const CODE = {
    hasse: [
      "int isReflexive(void) {",
      "  for (int i = 0; i < n; i++)",
      "    if (!R[i][i]) return 0;                      /* 少了 (i, i) */",
      "  return 1;",
      "}",
      "",
      "int isAntisymmetric(void) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < n; j++)",
      "      if (i != j && R[i][j] && R[j][i]) return 0;  /* i ≼ j 且 j ≼ i，卻 i ≠ j */",
      "  return 1;",
      "}",
      "",
      "int isTransitive(void) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < n; j++)",
      "      if (R[i][j])",
      "        for (int k = 0; k < n; k++)",
      "          if (R[j][k] && !R[i][k]) return 0;     /* i ≼ j ≼ k，卻沒有 i ≼ k */",
      "  return 1;",
      "}",
      "",
      "int covers(int i, int j) {                       /* j 覆蓋 i：i ≺ j 且中間沒有別的元素 */",
      "  if (i == j || !R[i][j]) return 0;              /* 自反邊、不相關的對都不畫 */",
      "  for (int k = 0; k < n; k++)",
      "    if (k != i && k != j && R[i][k] && R[k][j])",
      "      return 0;                                  /* i ≼ k ≼ j：可由遞移推得，不畫 */",
      "  return 1;",
      "}",
      "",
      "int isMinimal(int x) {",
      "  for (int y = 0; y < n; y++)",
      "    if (y != x && R[y][x]) return 0;             /* 有元素比 x 小 */",
      "  return 1;",
      "}",
      "",
      "int isMaximal(int x) {",
      "  for (int y = 0; y < n; y++)",
      "    if (y != x && R[x][y]) return 0;             /* 有元素比 x 大 */",
      "  return 1;",
      "}",
      "",
      "int isLeast(int x) {",
      "  for (int y = 0; y < n; y++)",
      "    if (!R[x][y]) return 0;                      /* 有元素不在 x 之上（比 x 小或不可比較） */",
      "  return 1;",
      "}",
      "",
      "int isGreatest(int x) {",
      "  for (int y = 0; y < n; y++)",
      "    if (!R[y][x]) return 0;                      /* 有元素不在 x 之下 */",
      "  return 1;",
      "}",
    ],
    bound: [
      "int lub(int a, int b) {                          /* 沒有就回傳 -1 */",
      "  int ub[N], m = 0;",
      "  for (int x = 0; x < n; x++)",
      "    if (R[a][x] && R[b][x]) ub[m++] = x;         /* x 是 a、b 的共同上界 */",
      "  for (int i = 0; i < m; i++) {",
      "    int ok = 1;",
      "    for (int j = 0; j < m; j++)",
      "      if (!R[ub[i]][ub[j]]) ok = 0;              /* ub[i] 要 ≼ 每一個上界 */",
      "    if (ok) return ub[i];",
      "  }",
      "  return -1;                                     /* 沒有上界，或上界中沒有最小的 */",
      "}",
      "",
      "int glb(int a, int b) {                          /* 沒有就回傳 -1 */",
      "  int lb[N], m = 0;",
      "  for (int x = 0; x < n; x++)",
      "    if (R[x][a] && R[x][b]) lb[m++] = x;         /* x 是 a、b 的共同下界 */",
      "  for (int i = 0; i < m; i++) {",
      "    int ok = 1;",
      "    for (int j = 0; j < m; j++)",
      "      if (!R[lb[j]][lb[i]]) ok = 0;              /* 每一個下界都要 ≼ lb[i] */",
      "    if (ok) return lb[i];",
      "  }",
      "  return -1;",
      "}",
      "",
      "int isLattice(void) {                            /* 任兩元素都要有 lub 和 glb */",
      "  for (int a = 0; a < n; a++)",
      "    for (int b = a + 1; b < n; b++)",
      "      if (lub(a, b) < 0 || glb(a, b) < 0) return 0;",
      "  return 1;",
      "}",
    ],
    topo: [
      "void topoSort(int out[]) {",
      "  int done[N] = {0};",
      "  for (int t = 0; t < n; t++) {",
      "    int pick = -1;",
      "    for (int x = 0; x < n && pick < 0; x++) {",
      "      if (done[x]) continue;",
      "      int minimal = 1;",
      "      for (int y = 0; y < n; y++)",
      "        if (!done[y] && y != x && R[y][x]) minimal = 0;  /* 還有比 x 小的沒輸出 */",
      "      if (minimal) pick = x;",
      "    }",
      "    done[pick] = 1;                              /* 偏序沒有環，一定找得到 */",
      "    out[t] = pick;",
      "  }",
      "}",
      "",
      "long long countLinearExtensions(void) {",
      "  memset(f, 0, sizeof f);",
      "  f[0] = 1;",
      "  for (int S = 0; S < (1 << n); S++) {",
      "    if (!f[S]) continue;",
      "    for (int x = 0; x < n; x++) {",
      "      if (S >> x & 1) continue;",
      "      int ok = 1;",
      "      for (int y = 0; y < n; y++)",
      "        if (y != x && R[y][x] && !(S >> y & 1)) ok = 0;  /* x 的前面還有元素沒排 */",
      "      if (ok) f[S | 1 << x] += f[S];             /* 下一個排 x */",
      "    }",
      "  }",
      "  return f[(1 << n) - 1];",
      "}",
    ],
  };
  // CODE-END

  const lnIn = (code) => (s, from = 0) => code.findIndex((l, k) => k >= from && l.includes(s)) + 1;
  const lnH = lnIn(CODE.hasse), lnB = lnIn(CODE.bound), lnT = lnIn(CODE.topo);
  const LH = {
    refl: lnH("if (!R[i][i]) return 0;"),
    anti: lnH("if (i != j && R[i][j] && R[j][i]) return 0;"),
    trans: lnH("if (R[j][k] && !R[i][k]) return 0;"),
    loop: lnH("if (i == j || !R[i][j]) return 0;"),
    tedge: [lnH("if (k != i && k != j && R[i][k] && R[k][j])"), lnH("return 0;                                  /* i ≼ k ≼ j")],
    cover: lnH("int covers"),
    min: lnH("if (y != x && R[y][x]) return 0;"),
    max: lnH("if (y != x && R[x][y]) return 0;"),
    least: lnH("if (!R[x][y]) return 0;"),
    great: lnH("if (!R[y][x]) return 0;"),
  };
  const glbStart = lnB("int glb");
  const LB = {
    lub: lnB("int lub"), ub: lnB("if (R[a][x] && R[b][x]) ub[m++] = x;"), ubChk: lnB("if (!R[ub[i]][ub[j]]) ok = 0;"),
    ubOk: lnB("if (ok) return ub[i];"), ubNo: lnB("return -1;"),
    glb: glbStart, lb: lnB("if (R[x][a] && R[x][b]) lb[m++] = x;"), lbChk: lnB("if (!R[lb[j]][lb[i]]) ok = 0;"),
    lbOk: lnB("if (ok) return lb[i];"), lbNo: lnB("return -1;", glbStart),
    lat: lnB("for (int b = a + 1; b < n; b++)"), latNo: lnB("if (lub(a, b) < 0 || glb(a, b) < 0) return 0;"), latOk: lnB("return 1;", lnB("int isLattice")),
  };
  const LT = {
    head: lnT("void topoSort"), chk: lnT("if (!done[y] && y != x && R[y][x]) minimal = 0;"), pick: lnT("if (minimal) pick = x;"),
    out: lnT("out[t] = pick;"), count: lnT("long long countLinearExtensions"), ret: lnT("return f[(1 << n) - 1];"),
  };

  // ===================================================================
  // 解析輸入
  // ===================================================================
  const MAX_N = 10;
  const tokens = (s) => s.match(/\{[^}]*\}|[^\s,，;；]+/g) || [];
  const subKey = (t) => {                          // "{a,b}"、"ab"、"∅" → "ab"、""；不合法回傳 null
    let s = t.trim();
    if (s === "∅" || s === "{}") return "";
    if (/^\{.*\}$/.test(s)) s = s.slice(1, -1);
    s = s.replace(/[\s,]/g, "").toLowerCase();
    if (!/^[a-d]*$/.test(s)) return null;
    return [...new Set(s)].sort().join("");
  };
  const subLabel = (k) => (k === "" ? "∅" : "{" + k.split("").join(",") + "}");

  // 回傳 {mode, names, keys, n, R}，或錯誤字串
  function parse(text) {
    const toks = tokens(text);
    if (!toks.length) return "請輸入集合或關係，例如：1 2 3 4 6 12";
    if (toks.every((t) => /^[+-]?\d+$/.test(t))) {
      const vals = toks.map(Number);
      if (vals.some((v) => v === 0)) return "0 不能放進整除關係的集合：0 ∤ 1，而且題目通常只考正整數。請拿掉 0。";
      if (vals.some((v) => Math.abs(v) > 999)) return "數字請在 −999～999 之間。";
      if (new Set(vals).size !== vals.length) return "集合裡有重複的數字，請拿掉重複的。";
      if (vals.length < 2 || vals.length > MAX_N) return `元素請放 2～${MAX_N} 個，Hasse 圖才畫得下。`;
      const n = vals.length;
      const R = vals.map((a) => vals.map((b) => b % a === 0));
      return { mode: "div", n, keys: vals.map(String), names: vals.map(String), R };
    }
    if (toks.every((t) => /^\{[^}]*\}$/.test(t) || t === "∅")) {
      const keys = toks.map(subKey);
      if (keys.some((k) => k === null)) return "子集合只能用 a～d 這四個字母，例如 {a,b}、∅。";
      if (new Set(keys).size !== keys.length) return "有重複的子集合，請拿掉重複的。";
      if (keys.length < 2 || keys.length > MAX_N) return `元素請放 2～${MAX_N} 個，Hasse 圖才畫得下。`;
      const n = keys.length;
      const R = keys.map((a) => keys.map((b) => [...a].every((c) => b.includes(c))));
      return { mode: "sub", n, keys, names: keys.map(subLabel), R };
    }
    const names = [], pairs = [];
    const idx = (x) => { let i = names.indexOf(x); if (i < 0) { names.push(x); i = names.length - 1; } return i; };
    for (const t of toks) {
      let m;
      if ((m = /^([A-Za-z0-9]{1,3})(?:<=|≤|<)([A-Za-z0-9]{1,3})$/.exec(t))) pairs.push([idx(m[1]), idx(m[2])]);
      else if (/^[A-Za-z0-9]{1,3}$/.test(t)) idx(t);
      else return `看不懂「${esc(t)}」：自訂關係一次寫一對，例如 <code>a&lt;b b&lt;c</code>（a&lt;b 表示 a ≼ b）；元素名稱 1～3 個英數字。`;
    }
    if (names.length < 2 || names.length > MAX_N) return `元素請放 2～${MAX_N} 個，Hasse 圖才畫得下。`;
    const n = names.length;
    const R = names.map((_, i) => names.map((__, j) => i === j));
    pairs.forEach(([i, j]) => (R[i][j] = true));
    return { mode: "rel", n, keys: names.slice(), names, R };
  }

  // ===================================================================
  // 偏序的計算（和 C 程式同一套定義）
  // ===================================================================
  const closure = (R) => {                         // Warshall：遞移閉包
    const n = R.length, T = R.map((r) => r.slice());
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (T[i][k]) for (let j = 0; j < n; j++) if (T[k][j]) T[i][j] = true;
    return T;
  };
  const mutualPairs = (R) => {
    const out = [];
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (R[i][j] && R[j][i]) out.push([i, j]);
    return out;
  };
  const coversOf = (T) => {
    const n = T.length, out = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (i === j || !T[i][j] || T[j][i]) continue;
      let ok = true;
      for (let k = 0; k < n && ok; k++) if (k !== i && k !== j && T[i][k] && T[k][j] && !T[k][i] && !T[j][k]) ok = false;
      if (ok) out.push([i, j]);
    }
    return out;
  };
  const upper = (T, a, b) => T.map((_, x) => x).filter((x) => T[a][x] && T[b][x]);
  const lower = (T, a, b) => T.map((_, x) => x).filter((x) => T[x][a] && T[x][b]);
  const leastOf = (T, U) => U.find((u) => U.every((v) => T[u][v]));
  const greatestOf = (T, U) => U.find((u) => U.every((v) => T[v][u]));
  const minimalOf = (T, U) => U.filter((u) => !U.some((v) => v !== u && T[v][u]));
  const maximalOf = (T, U) => U.filter((u) => !U.some((v) => v !== u && T[u][v]));
  function countExt(T) {                            // 線性延伸個數：位元 DP
    const n = T.length, pred = T.map((_, x) => T.reduce((m, row, y) => (y !== x && row[x] ? m | (1 << y) : m), 0));
    const f = new Array(1 << n).fill(0);
    f[0] = 1;
    for (let S = 0; S < 1 << n; S++) {
      if (!f[S]) continue;
      for (let x = 0; x < n; x++) if (!(S >> x & 1) && (pred[x] & S) === pred[x]) f[S | (1 << x)] += f[S];
    }
    return f[(1 << n) - 1];
  }

  // ===================================================================
  // 版面：依「下面最長的鏈」分層，同層用 barycenter 排順序
  // ===================================================================
  const nodeSize = (label) => (label.length <= 2 ? { shape: "circle", r: 19, w: 38 } : { shape: "box", w: Math.max(40, 12 + 9 * label.length), h: 32 });
  function layout(T, labels, box) {
    const n = T.length;
    const S = (i, j) => i !== j && T[i][j] && !T[j][i];
    const rank = new Array(n).fill(0);
    for (let it = 0; it < n; it++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (S(i, j)) rank[j] = Math.min(n - 1, Math.max(rank[j], rank[i] + 1));
    const C = coversOf(T);
    const L = Math.max(...rank) + 1;
    const layers = Array.from({ length: L }, (_, r) => rank.map((x, i) => (x === r ? i : -1)).filter((i) => i >= 0));
    const sizes = labels.map(nodeSize);
    const x = new Array(n).fill(0), y = new Array(n).fill(0);
    const cx = (box.x0 + box.x1) / 2;
    const place = (lay) => {
      const maxW = Math.max(...lay.map((i) => sizes[i].w));
      const sp = Math.max(maxW + 12, Math.min(box.sp || 86, (box.x1 - box.x0) / lay.length));
      lay.forEach((i, k) => (x[i] = cx + (k - (lay.length - 1) / 2) * sp));
    };
    layers.forEach(place);
    const bary = (i, down) => {
      const nb = C.filter(([a, b]) => (down ? b === i : a === i)).map(([a, b]) => x[down ? a : b]);
      return nb.length ? nb.reduce((s, v) => s + v, 0) / nb.length : x[i];
    };
    for (let pass = 0; pass < 3; pass++) {
      for (let r = 1; r < L; r++) { const m = new Map(layers[r].map((i) => [i, bary(i, true)])); layers[r].sort((a, b) => m.get(a) - m.get(b) || a - b); place(layers[r]); }
      for (let r = L - 2; r >= 0; r--) { const m = new Map(layers[r].map((i) => [i, bary(i, false)])); layers[r].sort((a, b) => m.get(a) - m.get(b) || a - b); place(layers[r]); }
    }
    const step = L > 1 ? Math.min(box.step || 90, (box.yb - box.yt) / (L - 1)) : 0;
    for (let i = 0; i < n; i++) y[i] = L > 1 ? box.yb - rank[i] * step : (box.yb + box.yt) / 2;
    if (L > 1 && step < 44) sizes.forEach((s) => {     // 長鏈：層距太小時把節點縮小，避免上下疊在一起
      if (s.shape === "circle") { s.r = Math.max(12, Math.floor(step / 2) - 3); s.w = 2 * s.r; } else s.h = Math.max(22, Math.floor(step) - 8);
    });
    return { x, y, rank, covers: C, sizes };
  }

  const segDist = (px, py, ax, ay, bx, by) => {   // 點到線段的距離
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  };

  // 畫節點與邊：pairs = [{i, j, state, dashed, curved, directed}]
  function drawGraph(pre, labels, lay, nodeState, pairs, opt = {}) {
    const nodes = [], edges = [];
    labels.forEach((lb, i) => {
      const s = lay.sizes[i];
      nodes.push(Object.assign({ id: pre + i, label: lb, x: lay.x[i], y: lay.y[i], state: nodeState[i] || "default" },
        s.shape === "box" ? { shape: "box", w: s.w, h: s.h } : { r: s.r }));
    });
    pairs.forEach((p) => {
      const st = p.state || "default", from = pre + p.i, to = pre + p.j;
      if (!p.curved) { edges.push({ from, to, state: st, dashed: !!p.dashed, directed: !!p.directed }); return; }
      const x1 = lay.x[p.i], y1 = lay.y[p.i], x2 = lay.x[p.j], y2 = lay.y[p.j];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const at = (off) => [(x1 + x2) / 2 + (-(y2 - y1) / len) * off, (y1 + y2) / 2 + ((x2 - x1) / len) * off];
      // 依序試直線、左右彎；選第一個離其他節點夠遠的（遞移邊直畫常會穿過中間的點）
      const clear = (off) => {
        const [bx, by] = at(off);
        let best = Infinity;
        lay.x.forEach((nx, k) => {
          if (k === p.i || k === p.j) return;
          best = Math.min(best, segDist(nx, lay.y[k], x1, y1, bx, by), segDist(nx, lay.y[k], bx, by, x2, y2));
        });
        return best;
      };
      const sg = (p.i + p.j) % 2 ? 1 : -1;            // 長的邊彎得多、左右交錯，避免疊在一起
      const tries = (p.force ? [] : [0]).concat(...[0.2, 0.32, 0.45].map((f) => [sg * Math.max(26, f * len), -sg * Math.max(26, f * len)]));
      let off = tries.find((o) => clear(o) >= 30);
      if (off === undefined) off = tries.reduce((a, b) => (clear(b) > clear(a) ? b : a));
      if (off === 0) { edges.push({ from, to, state: st, dashed: !!p.dashed, directed: !!p.directed }); return; }
      const [bx, by] = at(off);
      const bid = pre + "b" + p.i + "_" + p.j;
      nodes.push({ id: bid, label: "", x: bx, y: by, r: 2, state: st });
      edges.push({ from, to: bid, state: st, dashed: !!p.dashed }, { from: bid, to, state: st, dashed: !!p.dashed, directed: !!p.directed });
    });
    return { nodes, edges };
  }

  const list = (arr, max = 5) => (arr.length > max ? arr.slice(0, max).join("、") + ` 等 ${arr.length} 個` : arr.join("、"));

  // ===================================================================
  // 互動動畫
  // ===================================================================
  register("poset-lab", function (root) {
    const W = 720, H = 430;
    const player = new Player(root, {
      title: "Poset Lab 偏序實驗室", width: W, height: H, wide: true, code: CODE.hasse,
      legend: [["compare", "正在看"], ["visited", "極小元素"], ["active", "極大元素／候選"], ["found", "最小最大／答案"], ["removed", "違反條件／刪掉的邊"], ["new", "補上的對"]],
    });
    const BOX = { x0: 30, x1: 470, yb: 340, yt: 36, sp: 150, step: 92 };
    const INFO_X = 488;

    let P = null;        // 目前的資料
    let T = null;        // 偏序（遞移閉包後）；不是偏序時為 null
    let lay = null;

    function build(text) {
      const g = parse(text);
      if (typeof g === "string") return g;
      P = g;
      const Tc = closure(P.R);
      lay = layout(Tc, P.names, BOX);
      T = mutualPairs(Tc).length ? null : Tc;
      return null;
    }
    const N = (i) => esc(P.names[i]);
    const pairsAll = (M, st, extra = {}) => {
      const out = [];
      const C = new Set(lay.covers.map(([a, b]) => a + "," + b));
      for (let i = 0; i < P.n; i++) for (let j = 0; j < P.n; j++) {
        if (i === j || !M[i][j]) continue;
        const mutual = M[j][i];
        out.push(Object.assign({ i, j, state: (st && st(i, j)) || "default", directed: true, curved: !C.has(i + "," + j) || (mutual && i > j), force: mutual && i > j }, extra[i + "," + j] || {}));
      }
      return out;
    };

    function frame(caption, line, opt = {}) {
      const g = drawGraph("v", P.names, lay, opt.v || {}, opt.pairs || []);
      const labels = [];
      (opt.info || []).forEach((t, k) => labels.push({ id: "i" + k, x: INFO_X, y: 50 + k * 27, text: t[0], cls: t[1] || "", anchor: "start" }));
      if (opt.strip) {
        labels.push({ id: "st", x: 22, y: 398, text: "輸出", cls: "title", anchor: "start" });
        let xx = 70;
        opt.strip.forEach((i, k) => {
          const lb = P.mode === "sub" ? (P.keys[i] === "" ? "∅" : "{" + P.keys[i] + "}") : P.names[i];
          const w = Math.max(36, 12 + 9 * lb.length);
          g.nodes.push({ id: "o" + i, label: lb, shape: "box", x: xx + w / 2, y: 398, w, h: 30, state: k === opt.strip.length - 1 && opt.stripNew ? "new" : "found" });
          xx += w + 8;
        });
      }
      return { nodes: g.nodes, edges: g.edges, labels, caption, line };
    }

    const modeText = () => ({ div: "整除：a ≼ b ⇔ a | b", sub: "包含：A ≼ B ⇔ A ⊆ B", rel: "自訂：x&lt;y 表示 x ≼ y" }[P.mode]);
    const hasseEdges = (st) => lay.covers.map(([i, j]) => ({ i, j, state: (st && st(i, j)) || "default" }));
    const fillAll = (st) => { const v = {}; for (let i = 0; i < P.n; i++) v[i] = st; return v; };

    // ---------- 1. 驗證三個條件、畫 Hasse 圖、標極值 ----------
    function hasseOp() {
      player.setCode(CODE.hasse);
      const r = new Recorder(), n = P.n;
      let R = P.R.map((row) => row.slice());
      const cnt = (M) => M.reduce((s, row) => s + row.filter(Boolean).length, 0);
      const info0 = () => [[`元素：${n} 個`, "strong"], [modeText().replace("&lt;", "<"), ""], [`有序對：${cnt(R)} 個（含自反 ${n} 個）`, ""]];
      r.push(frame(`先把關係中所有 <b>x ≠ y</b> 的有序對畫成箭頭（從小指向大），共 ${cnt(R) - n} 條；每個元素和自己的 (x, x) 畫不出來，先記在右邊。排版已經依「下面有幾層」分好上下。`, null,
        { pairs: pairsAll(R), info: info0() }));

      // 自反
      const reflWhy = { div: "a = a × 1，所以 a | a", sub: "A ⊆ A 永遠成立", rel: "偏序一定要自反，自訂關係自動補上 (x, x)，輸入只要寫不同元素之間的對" }[P.mode];
      r.push(frame(`<b>自反</b>：每個元素都要和自己有關係。${reflWhy}，${n} 個 (x, x) 都在 → 自反成立。`, LH.refl,
        { v: fillAll("found"), pairs: pairsAll(R), info: info0().concat([["自反：成立", "strong"]]) }));

      // 反對稱
      const antiFail = (M, why) => {
        const mp = mutualPairs(M), [a, b] = mp[0];
        const v = {}; mp.forEach(([x, y]) => { v[x] = "removed"; v[y] = "removed"; });
        const bad = {}; mp.forEach(([x, y]) => { bad[x + "," + y] = { state: "removed" }; bad[y + "," + x] = { state: "removed" }; });
        r.push(frame(`<b>反對稱失敗</b>：${N(a)} ≼ ${N(b)} 而且 ${N(b)} ≼ ${N(a)}，但 ${N(a)} ≠ ${N(b)}（紅色的一來一回）。${why}共 ${mp.length} 組這樣的對，所以<b>不是偏序</b>。`, LH.anti,
          { v, pairs: pairsAll(M, null, bad), info: info0().concat([["自反：成立", "strong"], ["反對稱：不成立", "warn"], ["→ 不是偏序", "warn"]]) }));
        r.push(frame(`${iconHTML("alert")} 不是偏序就沒辦法畫 Hasse 圖：${N(a)}、${N(b)} 互相在對方下面，分不出誰上誰下。${P.mode === "div" ? "整除只有在<b>正整數</b>上才反對稱，拿掉負數再試試。" : ""}`, null,
          { v, pairs: pairsAll(M, null, bad), info: info0().concat([["反對稱：不成立", "warn"], ["→ 畫不出 Hasse 圖", "warn"]]) }));
      };
      if (mutualPairs(R).length) {
        antiFail(R, P.mode === "div" ? "負數讓 a | b 且 b | a 卻 a ≠ b（例如 −2 = (−1)·2）。" : "");
        return r.frames;
      }
      r.push(frame(`<b>反對稱</b>：找有沒有 x ≠ y 卻 x ≼ y、y ≼ x 都成立的對，也就是一來一回的兩支箭頭。沒有找到，箭頭都只往一個方向 → 反對稱成立。`, LH.anti,
        { pairs: pairsAll(R), info: info0().concat([["自反：成立", "strong"], ["反對稱：成立", "strong"]]) }));

      // 遞移
      const Tc = closure(R);
      const miss = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (Tc[i][j] && !R[i][j]) miss.push([i, j]);
      if (!miss.length) {
        r.push(frame(`<b>遞移</b>：檢查每一組 x ≼ y ≼ z 是否都有 x ≼ z。${{ div: "b = a·m、c = b·k ⇒ c = a·(m·k)，所以 a | c", sub: "A ⊆ B ⊆ C ⇒ A ⊆ C", rel: "每一組都找得到對應的箭頭" }[P.mode]} → 遞移成立。三個條件都成立，這是一個<b>偏序集</b>。`, LH.trans,
          { pairs: pairsAll(R), info: info0().concat([["自反：成立", "strong"], ["反對稱：成立", "strong"], ["遞移：成立 → 偏序", "strong"]]) }));
      } else {
        // 找一組見證 x ≼ y ≼ z 但沒有 x ≼ z
        let wit = null;
        for (let i = 0; i < n && !wit; i++) for (let j = 0; j < n && !wit; j++) if (i !== j && R[i][j]) for (let k = 0; k < n && !wit; k++) if (k !== j && k !== i && R[j][k] && !R[i][k]) wit = [i, j, k];
        const extra = {};
        miss.forEach(([a, b]) => (extra[a + "," + b] = { state: "new", dashed: true }));
        if (wit) { extra[wit[0] + "," + wit[1]] = { state: "compare" }; extra[wit[1] + "," + wit[2]] = { state: "compare" }; }
        const Rshow = R.map((row, i) => row.map((v, j) => v || Tc[i][j]));
        r.push(frame(`<b>遞移失敗</b>：${N(wit[0])} ≼ ${N(wit[1])}、${N(wit[1])} ≼ ${N(wit[2])}（藍色），卻沒有 ${N(wit[0])} ≼ ${N(wit[2])}。把所有這樣推得出來卻缺少的對畫成紫色虛線，共 <b>${miss.length}</b> 對：${list(miss.map(([a, b]) => `(${N(a)}, ${N(b)})`), 6)}。`, LH.trans,
          { v: { [wit[0]]: "compare", [wit[2]]: "compare" }, pairs: pairsAll(Rshow, null, extra), info: info0().concat([["自反：成立", "strong"], ["反對稱：成立", "strong"], ["遞移：不成立", "warn"], [`缺 ${miss.length} 對`, "warn"]]) }));
        R = Tc;
        const extra2 = {}; miss.forEach(([a, b]) => (extra2[a + "," + b] = { state: "new" }));
        if (mutualPairs(R).length) {
          r.push(frame(`補上這 ${miss.length} 對（遞移閉包）之後，出現了一來一回的箭頭：原本的關係繞成一個<b>環</b>。任何包含它的遞移關係都會這樣，所以這個關係<b>沒辦法補成偏序</b>。`, LH.trans,
            { pairs: pairsAll(R, null, extra2), info: info0().concat([["遞移閉包後：", "strong"], ["出現 x ≼ y 且 y ≼ x", "warn"]]) }));
          antiFail(R, "");
          return r.frames;
        }
        r.push(frame(`補上這 ${miss.length} 對，得到<b>遞移閉包</b>：包含原關係的最小遞移關係。反對稱仍然成立，現在是偏序了。要把原關係補成偏序，最少就是補這些對（自反的 (x, x) 也要算進去）。`, LH.trans,
          { pairs: pairsAll(R, null, extra2), info: info0().concat([["自反：成立", "strong"], ["反對稱：成立", "strong"], [`補 ${miss.length} 對後遞移 → 偏序`, "strong"]]) }));
      }

      // Hasse：去自反、去遞移邊
      const C = new Set(lay.covers.map(([a, b]) => a + "," + b));
      const trans = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && R[i][j] && !C.has(i + "," + j)) trans.push([i, j]);
      const gone = new Set();
      const curPairs = (extra) => pairsAll(R, null, extra).filter((p) => !gone.has(p.i + "," + p.j));
      const infoH = (k) => [["畫 Hasse 圖", "strong"], [`去掉自反：${n} 對`, ""], [`去掉遞移邊：${k} / ${trans.length} 條`, ""], [`剩下覆蓋邊：${lay.covers.length} 條`, ""]];
      r.push(frame(`開始畫 <b>Hasse 圖</b>。第 1 步：不畫 (x, x)。偏序一定自反，每個點都有自己到自己的關係，畫了也沒有資訊。`, LH.loop, { pairs: curPairs(), info: infoH(0) }));
      const mid = (i, j) => { for (let k = 0; k < n; k++) if (k !== i && k !== j && R[i][k] && R[k][j] && C.has(i + "," + k)) return k; return -1; };
      if (trans.length) {
        if (trans.length <= 14) {
          trans.forEach(([i, j], t) => {
            const k = mid(i, j);
            const ex = { [i + "," + j]: { state: "removed" }, [i + "," + k]: { state: "compare" }, [k + "," + j]: { state: "compare" } };
            r.push(frame(`第 2 步：去掉遞移邊。${N(i)} ≼ ${N(k)} ≼ ${N(j)}（藍色），所以 ${N(i)} ≼ ${N(j)} 可以由遞移推得，紅色這條不用畫。`, LH.tedge,
              { v: { [i]: "compare", [k]: "compare", [j]: "compare" }, pairs: curPairs(ex), info: infoH(t) }));
            gone.add(i + "," + j);
          });
        } else {
          const byLow = [...new Set(trans.map(([i]) => i))];
          let done = 0;
          byLow.forEach((i) => {
            const mine = trans.filter(([a]) => a === i);
            const ex = {}; mine.forEach(([a, b]) => (ex[a + "," + b] = { state: "removed" }));
            r.push(frame(`第 2 步：去掉遞移邊（邊太多，一次處理一個起點）。從 <b>${N(i)}</b> 出發的 ${mine.length} 條紅色邊，中間都還隔著別的元素（例如 ${N(i)} ≼ ${N(mid(mine[0][0], mine[0][1]))} ≼ ${N(mine[0][1])}），都可以由遞移推得。`, LH.tedge,
              { v: { [i]: "compare" }, pairs: curPairs(ex), info: infoH(done) }));
            done += mine.length;
            mine.forEach(([a, b]) => gone.add(a + "," + b));
          });
        }
      }
      r.push(frame(`第 3 步：剩下的 ${lay.covers.length} 條是<b>覆蓋關係</b>（x ≺ y 且中間沒有別的元素）。把箭頭拿掉，約定「越上面越大」，Hasse 圖就完成了。`, LH.cover,
        { pairs: hasseEdges(), info: infoH(trans.length) }));

      // 極值
      const all = [...Array(n).keys()];
      const mins = minimalOf(R, all), maxs = maximalOf(R, all);
      const least = leastOf(R, all), great = greatestOf(R, all);
      const v = {};
      mins.forEach((i) => (v[i] = "visited")); maxs.forEach((i) => (v[i] = "active"));
      if (least !== undefined) v[least] = "found";
      if (great !== undefined) v[great] = "found";
      let inc = null;
      for (let i = 0; i < n && !inc; i++) for (let j = i + 1; j < n && !inc; j++) if (!R[i][j] && !R[j][i]) inc = [i, j];
      const nm = (arr) => list(arr.map((i) => P.names[i]), 4);
      const info = [["從 Hasse 圖讀出", "strong"], [`極小：${nm(mins)}`, ""], [`極大：${nm(maxs)}`, ""],
        [`最小：${least !== undefined ? P.names[least] : "沒有"}`, least !== undefined ? "strong" : "warn"], [`最大：${great !== undefined ? P.names[great] : "沒有"}`, great !== undefined ? "strong" : "warn"],
        [inc ? `全序：否（${P.names[inc[0]]}、${P.names[inc[1]]} 不可比較）` : "全序：是（排成一條鏈）", ""], [`覆蓋邊：${lay.covers.length} 條`, ""]];
      const both = mins.filter((i) => maxs.includes(i));
      r.push(frame(`<b>極小</b>＝下面沒有線的點：${mins.map(N).join("、")}；<b>極大</b>＝上面沒有線的點：${maxs.map(N).join("、")}。` +
        (least !== undefined ? `${N(least)} 在每個元素下面，是<b>最小元素</b>（唯一的極小元素）。` : `極小元素有 ${mins.length} 個，所以<b>沒有最小元素</b>。`) +
        (great !== undefined ? `${N(great)} 在每個元素上面，是<b>最大元素</b>。` : `極大元素有 ${maxs.length} 個，所以<b>沒有最大元素</b>。`) +
        (both.length ? `${both.map(N).join("、")} 和誰都不可比較，同時是極小也是極大（畫成橘色）。` : ""),
        [LH.min, LH.max, LH.least, LH.great], { v, pairs: hasseEdges(), info }));
      return r.frames;
    }

    // ---------- 2. lub / glb ----------
    const pick2 = (text) => {
      const toks = tokens(text);
      if (toks.length !== 2) return "請輸入兩個元素，中間用空白隔開，例如 4 6。";
      const key = (t) => (P.mode === "sub" ? subKey(t) : P.mode === "div" ? (/^[+-]?\d+$/.test(t) ? String(Number(t)) : null) : t);
      const ids = toks.map((t) => P.keys.indexOf(key(t)));
      const bad = toks.find((t, k) => ids[k] < 0);
      if (bad !== undefined) return `「${esc(bad)}」不在集合裡。目前的元素：${P.names.map(esc).join("、")}。`;
      return ids;
    };
    function boundOp(a, b) {
      player.setCode(CODE.bound);
      const r = new Recorder();
      const base = { [a]: "compare", [b]: "compare" };
      const res = {};
      const step = (kind) => {
        const up = kind === "lub";
        const U = up ? upper(T, a, b) : lower(T, a, b);
        const best = up ? leastOf(T, U) : greatestOf(T, U);
        const word = up ? "上界" : "下界", W2 = up ? "lub（最小上界）" : "glb（最大下界）";
        const v = Object.assign({}, base); U.forEach((x) => (v[x] = "active"));
        [a, b].forEach((x) => U.includes(x) && (v[x] = "active"));
        const info = () => [[`{${N(a)}, ${N(b)}}`, "strong"], [`${word}：${U.length ? list(U.map((i) => P.names[i]), 4) : "沒有"}`, ""]];
        r.push(frame(`找 ${word}：${up ? `同時在 ${N(a)} 和 ${N(b)} 上面` : `同時在 ${N(a)} 和 ${N(b)} 下面`}（可以等於自己）的元素${U.length ? `，共 ${U.length} 個：${U.map(N).join("、")}（橘色）` : `：<b>一個都沒有</b>`}。${up ? "從兩個點分別沿線往上走，兩邊都走得到的點就是。" : "從兩個點分別沿線往下走，兩邊都走得到的點就是。"}`,
          up ? LB.ub : LB.lb, { v, pairs: hasseEdges(), info: info() }));
        if (!U.length) {
          r.push(frame(`沒有共同的${word}，所以 {${N(a)}, ${N(b)}} <b>沒有 ${W2}</b>。`, up ? LB.ubNo : LB.lbNo,
            { v: { [a]: "removed", [b]: "removed" }, pairs: hasseEdges(), info: info().concat([[`${up ? "lub" : "glb"}：沒有`, "warn"]]) }));
          res[kind] = null; return;
        }
        if (best !== undefined) {
          const v2 = Object.assign({}, v, { [best]: "found" });
          r.push(frame(`${word}之中，<b>${N(best)}</b> ${up ? "在其他每個上界的下面" : "在其他每個下界的上面"}，所以 ${W2} = <b>${N(best)}</b>。${U.length === 1 ? "（只有一個" + word + "，它自然就是答案。）" : ""}`,
            up ? [LB.ubChk, LB.ubOk] : [LB.lbChk, LB.lbOk], { v: v2, pairs: hasseEdges(), info: info().concat([[`${up ? "lub" : "glb"} = ${P.names[best]}`, "strong"]]) }));
          res[kind] = best; return;
        }
        const ext = up ? minimalOf(T, U) : maximalOf(T, U);
        const v3 = Object.assign({}, v); ext.forEach((x) => (v3[x] = "removed"));
        r.push(frame(`${word}有 ${U.length} 個，但 ${ext.map(N).join("、")}（紅色）都是${up ? "上界中最低" : "下界中最高"}的，彼此<b>不可比較</b>，沒有一個${up ? "在所有上界的下面" : "在所有下界的上面"}，所以<b>沒有 ${W2}</b>。有${word}不代表有 ${up ? "lub" : "glb"}。`,
          up ? [LB.ubChk, LB.ubNo] : [LB.lbChk, LB.lbNo], { v: v3, pairs: hasseEdges(), info: info().concat([[`${up ? "lub" : "glb"}：沒有`, "warn"]]) }));
        res[kind] = null;
      };
      r.push(frame(`求 {${N(a)}, ${N(b)}} 的 <b>lub</b>（least upper bound，最小上界）與 <b>glb</b>（greatest lower bound，最大下界）。${T[a][b] || T[b][a] ? "這兩個元素可以比較，答案會是較大和較小的那一個。" : "這兩個元素不可比較，要實際找上界和下界。"}`, LB.lub,
        { v: base, pairs: hasseEdges(), info: [[`{${N(a)}, ${N(b)}}`, "strong"]] }));
      step("lub");
      player.setCode(CODE.bound);
      step("glb");
      const f = (x) => (x === null ? "沒有" : P.names[x]);
      const v = { [a]: "compare", [b]: "compare" };
      if (res.lub !== null) v[res.lub] = "found";
      if (res.glb !== null) v[res.glb] = "found";
      r.push(frame(`結果：lub = <b>${esc(f(res.lub))}</b>，glb = <b>${esc(f(res.glb))}</b>。${P.mode === "div" && res.lub !== null && res.glb !== null ? "在整除關係裡 lub 就是集合中的最小公倍數、glb 就是最大公因數（前提是它們在集合裡）。" : ""}${P.mode === "sub" && res.lub !== null && res.glb !== null ? "在 ⊆ 之下，lub 通常是聯集、glb 是交集；聯集不在集合裡時要往上找。" : ""}`, null,
        { v, pairs: hasseEdges(), info: [[`{${N(a)}, ${N(b)}}`, "strong"], [`lub = ${f(res.lub)}`, res.lub === null ? "warn" : "strong"], [`glb = ${f(res.glb)}`, res.glb === null ? "warn" : "strong"]] }));
      return r.frames;
    }

    // ---------- 3. lattice 判斷 ----------
    function latticeOp() {
      player.setCode(CODE.bound);
      const r = new Recorder(), n = P.n;
      const inc = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (!T[a][b] && !T[b][a]) inc.push([a, b]);
      const total = n * (n - 1) / 2;
      const info = (k, extra = []) => [["Lattice 判斷", "strong"], [`共 ${total} 對，可比較 ${total - inc.length} 對`, ""], [`不可比較：已檢查 ${k} / ${inc.length} 對`, ""]].concat(extra);
      r.push(frame(`<b>Lattice（格）</b>：任兩個元素都要有 lub 和 glb。可以比較的對（x ≼ y）一定有：lub = y、glb = x，所以只要檢查<b>不可比較</b>的 ${inc.length} 對。`, LB.lat, { pairs: hasseEdges(), info: info(0) }));
      if (!inc.length) {
        r.push(frame(`沒有不可比較的對：這是<b>全序</b>（一條鏈），任兩個元素的 lub、glb 就是較大、較小的那個 → <b>是 lattice</b>。`, LB.latOk,
          { v: fillAll("found"), pairs: hasseEdges(), info: info(0, [["→ 是 lattice", "strong"]]) }));
        return r.frames;
      }
      const SHOW = 14;
      for (let k = 0; k < inc.length; k++) {
        const [a, b] = inc[k];
        const U = upper(T, a, b), Lw = lower(T, a, b);
        const l = leastOf(T, U), g = greatestOf(T, Lw);
        if (l === undefined || g === undefined) {
          const v = { [a]: "compare", [b]: "compare" };
          let why;
          if (l === undefined) {
            if (!U.length) why = `${N(a)}、${N(b)} <b>沒有共同上界</b>`;
            else { const m = minimalOf(T, U); m.forEach((x) => (v[x] = "removed")); why = `${N(a)}、${N(b)} 的上界中 ${m.map(N).join("、")} 都是最低的、卻彼此不可比較，<b>沒有最小上界</b>`; }
          } else {
            if (!Lw.length) why = `${N(a)}、${N(b)} <b>沒有共同下界</b>`;
            else { const m = maximalOf(T, Lw); m.forEach((x) => (v[x] = "removed")); why = `${N(a)}、${N(b)} 的下界中 ${m.map(N).join("、")} 都是最高的、卻彼此不可比較，<b>沒有最大下界</b>`; }
          }
          r.push(frame(`檢查 {${N(a)}, ${N(b)}}：${why} → 只要有一對失敗就<b>不是 lattice</b>。`, LB.latNo,
            { v, pairs: hasseEdges(), info: info(k + 1, [[`{${P.names[a]}, ${P.names[b]}} 失敗`, "warn"], ["→ 不是 lattice", "warn"]]) }));
          return r.frames;
        }
        if (k < SHOW) {
          r.push(frame(`檢查 {${N(a)}, ${N(b)}}：lub = <b>${N(l)}</b>、glb = <b>${N(g)}</b>（綠色），都存在，繼續下一對。`, LB.lat,
            { v: { [a]: "compare", [b]: "compare", [l]: "found", [g]: "found" }, pairs: hasseEdges(), info: info(k + 1) }));
        }
      }
      r.push(frame(`${inc.length > SHOW ? `（後面 ${inc.length - SHOW} 對也都檢查過。）` : ""}全部 ${inc.length} 對不可比較的元素都有 lub 和 glb → <b>是 lattice</b>。${P.mode === "div" ? "這通常是因為集合對 gcd、lcm 封閉（例如 n 的所有因數）。" : ""}`, LB.latOk,
        { v: fillAll("found"), pairs: hasseEdges(), info: info(inc.length, [["→ 是 lattice", "strong"]]) }));
      return r.frames;
    }

    // ---------- 4. 拓撲排序 ----------
    function topoOp() {
      player.setCode(CODE.topo);
      const r = new Recorder(), n = P.n, done = new Set(), out = [];
      const vstate = () => { const v = {}; done.forEach((i) => (v[i] = "muted")); return v; };
      const estate = () => (i, j) => (done.has(i) ? "muted" : "default");
      r.push(frame(`<b>拓撲排序</b>：把偏序排成一列，讓 x ≼ y 時 x 一定排在 y 前面（相容的全序）。做法：每次從還沒輸出的元素中，拿一個<b>極小元素</b>（它下面的都已經輸出了）。`, LT.head,
        { pairs: hasseEdges(), info: [["拓撲排序", "strong"], ["每次輸出一個極小元素", ""]], strip: [] }));
      let prod = 1;
      while (out.length < n) {
        const rest = [...Array(n).keys()].filter((i) => !done.has(i));
        const cand = rest.filter((x) => !rest.some((y) => y !== x && T[y][x]));
        prod *= cand.length;
        const pick = cand[0];
        const v = vstate(); cand.forEach((i) => (v[i] = "compare")); v[pick] = "found";
        done.add(pick); out.push(pick);
        r.push(frame(`第 ${out.length} 個：還沒輸出的元素中，${cand.length > 1 ? `極小的有 ${cand.map(N).join("、")}（藍色），選哪個都可以，這裡選 <b>${N(pick)}</b>` : `只有 <b>${N(pick)}</b> 是極小的（下面已經沒有沒輸出的元素），只能選它`}。`,
          cand.length > 1 ? [LT.chk, LT.pick] : [LT.pick, LT.out], { v, pairs: hasseEdges(estate()), info: [["拓撲排序", "strong"], [`這一步可選：${cand.length} 個`, ""]], strip: out.slice(), stripNew: true }));
      }
      const total = countExt(T);
      r.push(frame(`完成：<b>${out.map(N).join(" → ")}</b>，這是其中一種拓撲排序。所有可能的結果共有 <b>${total}</b> 種（用位元 DP 數：f[S] = 先輸出集合 S 的排法數）。${prod !== total ? `注意不能把這次每一步的選擇數相乘（得到 ${prod}），因為前面選誰會改變後面有幾個能選。` : ""}`,
        [LT.count, LT.ret], { v: fillAll("muted"), pairs: hasseEdges(() => "muted"), info: [["拓撲排序", "strong"], [`所有排法：${total} 種`, "strong"]], strip: out.slice() }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const PRESETS = [
      ["12 的因數", "1 2 3 4 6 12", "4 6"],
      ["2～9 整除", "2 3 4 5 6 7 8 9", "2 3"],
      ["P({a,b,c})", "∅ {a} {b} {c} {a,b} {a,c} {b,c} {a,b,c}", "{a} {b}"],
      ["不是 lattice", "1 2 3 12 18 36", "2 3"],
      ["缺遞移", "a<b b<c c<d d<e a<e", "b d"],
      ["有環", "a<b b<c c<a d<a", "a d"],
      ["含負數", "-2 -1 1 2 4", "1 2"],
    ];
    const input = ui.input(player, { placeholder: "集合或關係，例如 1 2 3 4 6 12", value: PRESETS[0][1], width: 250 });
    const pairIn = ui.input(player, { placeholder: "兩元素", value: PRESETS[0][2], width: 80 });
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const fail = (el, msg) => {
      flash(el);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const ready = () => {
      const e = build(input.value);
      if (e) { fail(input, e); return false; }
      return true;
    };
    const needPoset = () => {
      if (T) return true;
      flash(input);
      player.setCode(CODE.hasse);
      player.load([frame(`${iconHTML("alert")} 目前的關係<b>不是偏序</b>（有 x ≼ y 且 y ≼ x 的一對，或補上遞移後繞成環），沒有 Hasse 圖可以用。先按「畫 Hasse 圖」看看哪裡出問題。`, null, { pairs: pairsAll(closure(P.R)) })], { autoplay: false });
      return false;
    };
    ui.button(player, "畫 Hasse 圖", () => ready() && player.load(hasseOp()));
    ui.button(player, "lub / glb", () => {
      if (!ready() || !needPoset()) return;
      const ids = pick2(pairIn.value);
      if (typeof ids === "string") return fail(pairIn, ids);
      player.load(boundOp(ids[0], ids[1]));
    });
    ui.button(player, "Lattice?", () => ready() && needPoset() && player.load(latticeOp()));
    ui.button(player, "拓撲排序", () => ready() && needPoset() && player.load(topoOp()));
    PRESETS.forEach(([name, set, two]) => ui.button(player, name, () => {
      input.value = set; pairIn.value = two;
      if (ready()) player.load(hasseOp());
    }, "ghost"));

    build(input.value);
    const demo = hasseOp();
    demo[0].caption = iconHTML("play") + " 按播放看示範：12 的因數在整除之下，先驗證自反、反對稱、遞移，再一條一條去掉可由遞移推得的邊，畫出 Hasse 圖並標出極大、極小元素。輸入框可以填正整數（整除）、子集合如 <code>∅ {a} {a,b}</code>（包含），或自訂關係如 <code>a&lt;b b&lt;c</code>；第二格填兩個元素後按 <b>lub / glb</b>。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const divRel = (vals) => vals.map((a) => vals.map((b) => b % a === 0));
  function panel(pre, vals, box, opt = {}) {
    const labels = vals.map(String);
    const T = opt.T || divRel(vals);
    const lay = layout(T, labels, box);
    const C = new Set(lay.covers.map(([a, b]) => a + "," + b));
    const pairs = [];
    if (opt.full) {
      for (let i = 0; i < vals.length; i++) for (let j = 0; j < vals.length; j++) if (i !== j && T[i][j]) {
        const cov = C.has(i + "," + j);
        pairs.push({ i, j, directed: true, curved: !cov, state: cov ? "default" : "removed", dashed: !cov });
      }
    } else lay.covers.forEach(([i, j]) => pairs.push({ i, j, state: (opt.e && opt.e[i + "," + j]) || "default" }));
    const st = {};
    Object.entries(opt.v || {}).forEach(([k, s]) => (st[vals.indexOf(Number(k))] = s));
    return drawGraph(pre, labels, lay, st, pairs, { bend: 20 });
  }
  const merge = (...gs) => ({ nodes: [].concat(...gs.map((g) => g.nodes)), edges: [].concat(...gs.map((g) => g.edges)) });

  // 圖 1：從整除關係到 Hasse 圖
  figure("po-hasse-steps", () => {
    const D12 = [1, 2, 3, 4, 6, 12];
    const a = panel("a", D12, { x0: 20, x1: 340, yb: 228, yt: 40, sp: 160, step: 94 }, { full: true });
    const b = panel("b", D12, { x0: 400, x1: 700, yb: 228, yt: 40, sp: 110, step: 94 });
    return Object.assign(merge(a, b), {
      width: 720, height: 300,
      labels: [
        { id: "l1", x: 180, y: 266, text: "(a) 整除的所有 a ≠ b 對：12 條箭頭", cls: "strong" },
        { id: "l2", x: 180, y: 290, text: "紅色虛線可由遞移推得；另有 6 個 (a, a)" },
        { id: "l3", x: 550, y: 266, text: "(b) Hasse 圖：只留 7 條覆蓋邊", cls: "strong" },
        { id: "l4", x: 550, y: 290, text: "去掉自反、遞移邊與箭頭，越上面越大" },
      ],
    });
  });

  // 圖 2：極大極小 vs 最大最小
  figure("po-extremes", () => {
    const S = [2, 3, 4, 6, 9, 12, 18];
    const a = panel("a", S, { x0: 30, x1: 350, yb: 216, yt: 40, sp: 78, step: 88 }, { v: { 2: "visited", 3: "visited", 12: "active", 18: "active" } });
    const D12 = [1, 2, 3, 4, 6, 12];
    const b = panel("b", D12, { x0: 420, x1: 690, yb: 216, yt: 40, sp: 90, step: 59 }, { v: { 1: "found", 12: "found" } });
    return Object.assign(merge(a, b), {
      width: 720, height: 290,
      labels: [
        { id: "l1", x: 190, y: 256, text: "(a) 極小 2、3；極大 12、18", cls: "strong" },
        { id: "l2", x: 190, y: 280, text: "各有兩個 → 沒有最小、最大元素", cls: "warn" },
        { id: "l3", x: 555, y: 256, text: "(b) 1 是最小、12 是最大", cls: "strong" },
        { id: "l4", x: 555, y: 280, text: "唯一的極小／極大元素" },
      ],
    });
  });

  // 圖 3：lattice 與非 lattice
  figure("po-lattice", () => {
    const a = panel("a", [1, 2, 3, 5, 6, 10, 15, 30], { x0: 10, x1: 240, yb: 230, yt: 40, sp: 72, step: 64 }, { v: { 2: "compare", 3: "compare", 6: "found", 1: "found" } });
    const b = panel("b", [1, 2, 3, 12, 18, 36], { x0: 255, x1: 465, yb: 230, yt: 40, sp: 90, step: 64 }, { v: { 2: "compare", 3: "compare", 12: "removed", 18: "removed" } });
    const c = panel("c", [1, 2, 3, 4, 6], { x0: 480, x1: 710, yb: 230, yt: 40, sp: 90, step: 95 }, { v: { 4: "removed", 6: "removed" } });
    return Object.assign(merge(a, b, c), {
      width: 720, height: 300,
      labels: [
        { id: "l1", x: 125, y: 266, text: "(a) 30 的因數：是 lattice", cls: "strong" },
        { id: "l2", x: 125, y: 290, text: "lub(2, 3) = 6、glb = 1" },
        { id: "l3", x: 360, y: 266, text: "(b) 不是 lattice", cls: "warn" },
        { id: "l4", x: 360, y: 290, text: "2、3 的上界 12、18 不可比較" },
        { id: "l5", x: 595, y: 266, text: "(c) 不是 lattice", cls: "warn" },
        { id: "l6", x: 595, y: 290, text: "4、6 沒有共同上界" },
      ],
    });
  });
})();
