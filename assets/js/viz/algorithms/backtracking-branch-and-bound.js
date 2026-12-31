/* =====================================================================
   Backtracking and Branch-and-Bound（回溯與分支限界）主題的視覺化
   - 靜態圖：bb-state-space-trees、bb-nqueens-boards、bb-subset-tree、
             bb-coloring、bb-knapsack-bound、bb-knapsack-tree
   - bb-nqueens  : N-Queens 回溯（棋盤＋狀態空間樹），可輸入 n 與前幾列的固定放法
   - bb-knapsack : 0/1 背包的分支限界，可切換 best-first／FIFO／LIFO，可輸入物品
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/backtracking-branch-and-bound.c 原封不動取出（.work/extract.py 產生）
  const CODE = {
  "queens": [
    "int place(int k, int c) {",
    "  tries++;",
    "  for (int i = 1; i < k; i++)",
    "    if (col[i] == c || abs(col[i] - c) == abs(i - k))  /* 同一行，或同一條斜線 */",
    "      return 0;",
    "  return 1;",
    "}",
    "",
    "int solveQueens(int k, int n) {",
    "  for (int c = 1; c <= n; c++) {",
    "    if (place(k, c)) {                /* 可行：放下去，往下一列 */",
    "      col[k] = c;",
    "      if (k == n) return 1;           /* n 個都放好：找到解 */",
    "      if (solveQueens(k + 1, n)) return 1;",
    "    }                                 /* 不可行，或下面無解：試下一行 */",
    "  }",
    "  return 0;                           /* 這一列每一行都不行：回溯到上一列 */",
    "}"
  ],
  "bb": [
    "Node pick(int strategy) {",
    "  int k = 0;                                        /* FIFO：最早加入的 */",
    "  if (strategy == LIFO) k = nlive - 1;              /* LIFO：最後加入的 */",
    "  if (strategy == BEST)                             /* best-first：bound 最大的 */",
    "    for (int i = 1; i < nlive; i++)",
    "      if (live[i].bound > live[k].bound) k = i;",
    "  Node u = live[k];",
    "  for (int i = k; i < nlive - 1; i++) live[i] = live[i + 1];",
    "  nlive--;",
    "  return u;",
    "}",
    "",
    "int knapsackBB(int strategy, unsigned *bestSet) {",
    "  int best = 0;",
    "  Node root = {0, 0, 0, 0u, 0.0};",
    "  root.bound = bound(root);",
    "  nlive = 0;",
    "  live[nlive++] = root;",
    "  generated = 1;",
    "  *bestSet = 0u;",
    "  while (nlive > 0) {",
    "    Node u = pick(strategy);",
    "    if (u.bound <= best || u.level == kn) continue;  /* 取出時再檢查：best 可能已經變大 */",
    "    for (int take = 1; take >= 0; take--) {          /* 先產生「拿」，再產生「不拿」 */",
    "      int j = u.level + 1;",
    "      Node v = {j, u.profit + take * kp[j], u.weight + take * kw[j], u.set | (take ? 1u << j : 0u), 0.0};",
    "      generated++;",
    "      if (v.weight > KW) continue;                   /* 超重：不可行，剪掉 */",
    "      if (v.profit > best) { best = v.profit; *bestSet = v.set; }  /* 更好的可行解 */",
    "      v.bound = bound(v);",
    "      if (v.bound > best) live[nlive++] = v;         /* 還有機會超過 best 才留下 */",
    "    }",
    "  }",
    "  return best;",
    "}"
  ]
};

  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const fmt = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : x.toFixed(1));

  /* 一般樹的排版：葉子依序占一格，內部節點在子節點的中間 */
  function layoutTree(root, kids, x0, gap, y0, dy) {
    let slot = 0;
    const pos = {};
    (function walk(id, depth) {
      const ch = kids[id] || [];
      if (!ch.length) { pos[id] = { x: x0 + slot * gap, y: y0 + depth * dy }; slot++; return; }
      ch.forEach((c) => walk(c, depth + 1));
      pos[id] = { x: (pos[ch[0]].x + pos[ch[ch.length - 1]].x) / 2, y: y0 + depth * dy };
    })(root, 0);
    return { pos, slots: slot };
  }

  /* ---------------- 圖 1：子集合樹與排列樹 ---------------- */
  figure("bb-state-space-trees", () => {
    const nodes = [], edges = [], labels = [];
    // (a) 子集合樹，n = 3：往左 = 拿，往右 = 不拿
    const kidsA = {};
    const build = (id, d) => { if (d === 3) return; kidsA[id] = [id + "1", id + "0"]; build(id + "1", d + 1); build(id + "0", d + 1); };
    build("a", 0);
    const A = layoutTree("a", kidsA, 40, 42, 62, 56);
    Object.keys(A.pos).forEach((id) => {
      const p = A.pos[id], bits = id.slice(1);
      const leaf = bits.length === 3;
      const set = [...bits].map((b, i) => (b === "1" ? i + 1 : "")).join("");
      nodes.push({ id, x: p.x, y: p.y, r: 13, label: "", state: leaf ? "visited" : "default", sub: leaf ? (set || "∅") : "" });
      if (bits.length) {
        const par = id.slice(0, -1), pp = A.pos[par];
        edges.push({ from: par, to: id });
        labels.push({ id: "ea" + id, x: (p.x + pp.x) / 2 + (bits.endsWith("1") ? -9 : 9), y: (p.y + pp.y) / 2 - 4, text: bits.slice(-1) });
      }
    });
    labels.push({ id: "ta", x: 187, y: 20, text: "(a) 子集合樹：2³ = 8 個葉子", cls: "strong" });
    // (b) 排列樹，n = 3
    const kidsB = {};
    const buildB = (id, used) => {
      if (used.length === 3) return;
      kidsB[id] = [1, 2, 3].filter((v) => !used.includes(v)).map((v) => id + v);
      kidsB[id].forEach((c) => buildB(c, used.concat(+c.slice(-1))));
    };
    buildB("b", []);
    const B = layoutTree("b", kidsB, 450, 54, 62, 56);
    Object.keys(B.pos).forEach((id) => {
      const p = B.pos[id], seq = id.slice(1);
      const leaf = seq.length === 3;
      nodes.push({ id, x: p.x, y: p.y, r: 13, label: seq.slice(-1), state: leaf ? "visited" : "default", sub: leaf ? seq : "" });
      if (seq.length) edges.push({ from: id.slice(0, -1), to: id });
    });
    labels.push({ id: "tb", x: 585, y: 20, text: "(b) 排列樹：3! = 6 個葉子", cls: "strong" });
    return { width: 760, height: 270, nodes, edges, labels };
  });

  /* ---------------- 圖 2：4-Queens 的解與斜線檢查 ---------------- */
  figure("bb-nqueens-boards", () => {
    const nodes = [], labels = [];
    const C = 40;
    const board = (pre, x0, y0, n, mark) => {
      for (let r = 1; r <= n; r++) {
        labels.push({ id: pre + "r" + r, x: x0 - 16, y: y0 + (r - 1) * C, text: String(r) });
        for (let c = 1; c <= n; c++) {
          const m = mark(r, c);
          nodes.push({ id: pre + r + "-" + c, shape: "box", w: C - 2, h: C - 2, x: x0 + (c - 1) * C, y: y0 + (r - 1) * C, label: m ? m[0] : "", state: m ? m[1] : "default" });
        }
      }
      for (let c = 1; c <= n; c++) labels.push({ id: pre + "c" + c, x: x0 + (c - 1) * C, y: y0 - 30, text: String(c) });
    };
    const sol = [0, 2, 4, 1, 3];
    board("a", 70, 70, 4, (r, c) => (sol[r] === c ? ["Q", "found"] : null));
    labels.push({ id: "ta", x: 130, y: 230, text: "(a) 一組解 (2, 4, 1, 3)", cls: "strong" });
    const pl = { 1: 2, 2: 4 };
    board("b", 380, 70, 4, (r, c) => {
      if (r === 3 && c === 3) return ["Q", "removed"];
      if (r === 2 && c === 4) return ["Q", "compare"];
      if (pl[r] === c) return ["Q", "active"];
      return null;
    });
    labels.push({ id: "tb", x: 440, y: 230, text: "(b) 第 3 列試第 3 行", cls: "strong" });
    labels.push({ id: "f1", x: 540, y: 100, text: "|2 − 3| = 1", anchor: "start", cls: "warn" });
    labels.push({ id: "f2", x: 540, y: 124, text: "|4 − 3| = 1", anchor: "start", cls: "warn" });
    labels.push({ id: "f3", x: 540, y: 148, text: "列差 = 行差 → 衝突", anchor: "start", cls: "warn" });
    return { width: 700, height: 250, nodes, labels };
  });

  /* ---------------- 圖 3：Sum of Subsets 的剪枝樹 ---------------- */
  // 依 sumOfSubsets() 的邏輯，記下每次呼叫（每個走過的節點）
  function subsetTree(w, M) {
    const recs = [], kids = {};
    const total = w.reduce((a, b) => a + b, 0);
    (function go(id, k, s, r) {
      let st = "default", why = "";
      if (s === M) st = "found";
      else if (k > w.length || s + r < M) { st = "removed"; why = "不夠"; }
      else if (s + w[k - 1] > M) { st = "removed"; why = "超過"; }
      recs.push({ id, k, s, st, why });
      if (st !== "default") return;
      kids[id] = [id + "1", id + "0"];
      go(id + "1", k + 1, s + w[k - 1], r - w[k - 1]);
      go(id + "0", k + 1, s, r - w[k - 1]);
    })("s", 1, 0, total);
    return { recs, kids };
  }
  figure("bb-subset-tree", () => {
    const w = [3, 5, 6, 7], M = 15;
    const T = subsetTree(w, M);
    const L = layoutTree("s", T.kids, 150, 62, 40, 52);
    const nodes = [], edges = [], labels = [];
    T.recs.forEach((r) => {
      const p = L.pos[r.id];
      nodes.push({ id: r.id, x: p.x, y: p.y, r: 15, label: String(r.s), state: r.st === "default" ? "visited" : r.st, sub: r.why });
      if (r.id.length > 1) {
        const par = r.id.slice(0, -1), pp = L.pos[par];
        edges.push({ from: par, to: r.id });
        if (r.id.endsWith("1")) labels.push({ id: "e" + r.id, x: (p.x + pp.x) / 2 - 12, y: (p.y + pp.y) / 2 - 4, text: "+" + w[par.length - 1] });
      }
    });
    w.forEach((v, i) => labels.push({ id: "lv" + i, x: 20, y: 40 + i * 52, text: "決定 w = " + v, anchor: "start" }));
    return { width: 150 + L.slots * 62, height: 300, nodes, edges, labels };
  });

  /* ---------------- 圖 4：m-Coloring ---------------- */
  figure("bb-coloring", () => {
    const P = { 1: [90, 60], 2: [40, 150], 3: [140, 150], 4: [70, 240], 5: [190, 240] };
    const col = { 1: 1, 2: 2, 3: 3, 4: 1, 5: 2 };
    const E = [[1, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5]];
    const nodes = Object.keys(P).map((v) => ({ id: "v" + v, x: P[v][0] + 40, y: P[v][1], label: v, tone: "g" + col[v], sub: "" }));
    const edges = E.map(([a, b]) => ({ from: "v" + a, to: "v" + b }));
    const labels = [
      { id: "t1", x: 290, y: 60, text: "依點的編號 1 → 5 逐一著色，顏色 1 → 3 逐一試：", anchor: "start", cls: "strong" },
      { id: "t2", x: 290, y: 96, text: "點 1 試色 1；點 2 和 1 相鄰 → 色 2；點 3 和 1、2 相鄰 → 色 3", anchor: "start" },
      { id: "t3", x: 290, y: 126, text: "點 4 和 2 相鄰 → 色 1；點 5 和 3、4 相鄰 → 色 2", anchor: "start" },
      { id: "t4", x: 290, y: 166, text: "1、2、3 是三角形：m = 2 時點 3 無色可用，全部回溯", anchor: "start", cls: "warn" },
      { id: "t5", x: 290, y: 196, text: "m = 3 時共有 18 種合法著色", anchor: "start" },
      { id: "t6", x: 290, y: 236, text: "顏色代表組別：同色 = 塗同一種顏色的點", anchor: "start" },
    ];
    return { width: 760, height: 290, nodes, edges, labels };
  });

  /* ---------------- 圖 5：分數背包上界 ---------------- */
  figure("bb-knapsack-bound", () => {
    const U = 54, x0 = 60, y = 110;
    const nodes = [
      { id: "i1", shape: "box", w: 2 * U - 4, h: 50, x: x0 + 1 * U, y, label: "1：30", state: "visited", sub: "w 2 整個" },
      { id: "i2", shape: "box", w: 5 * U - 4, h: 50, x: x0 + 4.5 * U, y, label: "2：40", state: "visited", sub: "w 5 整個" },
      { id: "i3", shape: "box", w: 3 * U - 4, h: 50, x: x0 + 8.5 * U, y, label: "3：35 × 3/5 = 21", state: "active", sub: "只剩 3，切 3/5" },
      { id: "i4", shape: "box", w: 110, h: 44, x: 680, y: y + 92, label: "4：18", state: "ghost", sub: "排不到" },
    ];
    const labels = [
      { id: "cap", x: x0 + 5 * U, y: 50, text: "容量 W = 10（依 p/w 由大到小：15、8、7、6）", cls: "strong" },
      { id: "l0", x: x0, y: 80, text: "0" }, { id: "l10", x: x0 + 10 * U, y: 80, text: "10" },
      { id: "res", x: x0 + 5 * U, y: 210, text: "上界 = 30 + 40 + 21 = 91：任何 0/1 的裝法都不會超過 91", cls: "warn" },
    ];
    return { width: 760, height: 250, nodes, labels };
  });

  /* ---------------- 0/1 背包分支限界：模擬（和 knapsackBB() 同一套邏輯） ---------------- */
  function runBB(items, W, strategy) {
    const n = items.length;
    const p = [0].concat(items.map((t) => t.p)), w = [0].concat(items.map((t) => t.w));
    const bound = (u) => {
      let b = u.profit, wt = u.weight, j = u.level + 1;
      while (j <= n && wt + w[j] <= W) { wt += w[j]; b += p[j]; j++; }
      if (j <= n) b += (W - wt) * p[j] / w[j];
      return b;
    };
    const nodes = {}, order = [], events = [];
    let seq = 0;
    const mk = (id, level, profit, weight, parent) => {
      const v = { id, level, profit, weight, parent, no: ++seq, bound: null, status: "new" };
      nodes[id] = v; order.push(id);
      return v;
    };
    const root = mk("k", 0, 0, 0, null);
    root.bound = bound(root);
    let live = [root], best = 0, bestId = null;
    events.push({ t: "root", id: root.id });
    while (live.length) {
      let k = 0;
      if (strategy === "LIFO") k = live.length - 1;
      if (strategy === "BEST") for (let i = 1; i < live.length; i++) if (live[i].bound > live[k].bound + 1e-12) k = i;
      const u = live.splice(k, 1)[0];
      if (u.bound <= best + 1e-12 || u.level === n) { events.push({ t: "skip", id: u.id, best }); continue; }
      events.push({ t: "pick", id: u.id, live: live.map((x) => x.id) });
      for (let take = 1; take >= 0; take--) {
        const j = u.level + 1;
        const v = mk(u.id + take, j, u.profit + take * p[j], u.weight + take * w[j], u.id);
        if (v.weight > W) { events.push({ t: "over", id: v.id }); continue; }
        let improved = false;
        if (v.profit > best) { best = v.profit; bestId = v.id; improved = true; }
        v.bound = bound(v);
        const keep = v.bound > best + 1e-12;
        if (keep) live.push(v);
        events.push({ t: "child", id: v.id, improved, keep, best, live: live.map((x) => x.id) });
      }
    }
    events.push({ t: "done", best, bestId });
    return { nodes, order, events, best, bestId, n };
  }

  function sortItems(raw) {
    return raw.map((t, i) => ({ p: t.p, w: t.w, orig: i + 1 }))
      .sort((a, b) => b.p / b.w - a.p / a.w || a.orig - b.orig);
  }

  /* 依模擬結果產生 frames（也給靜態圖用最後一張） */
  function bbFrames(items, W, strategy) {
    const R = runBB(items, W, strategy);
    const kids = {};
    R.order.forEach((id) => { const v = R.nodes[id]; if (v.parent) (kids[v.parent] = kids[v.parent] || []).push(id); });
    const GAP = 72, X0 = 128, Y0 = 56, DY = 84;
    const L = layoutTree("k", kids, X0, GAP, Y0, DY);
    const width = Math.max(640, X0 + L.slots * GAP);
    const height = Y0 + R.n * DY + 96;
    const ln = lnOf(CODE.bb);
    const pickLine = { FIFO: ln("int k = 0;"), LIFO: ln("if (strategy == LIFO)"), BEST: ln("if (live[i].bound > live[k].bound)") }[strategy];
    const status = {}, sub = {};
    let shown = new Set(), best = 0, bestId = null, liveIds = ["k"], cur = null;
    const name = (id) => "#" + R.nodes[id].no;
    const pw = (v) => v.profit + "/" + v.weight;
    const setSet = (id) => {
      const out = [];
      for (let k = 1; k < id.length; k++) if (id[k] === "1") out.push(k);
      return out;
    };
    const strat = { BEST: "best-first", FIFO: "FIFO", LIFO: "LIFO" }[strategy];
    const frame = (caption, line, fresh) => {
      const nodes = [], edges = [], labels = [];
      shown.forEach((id) => {
        const v = R.nodes[id], p = L.pos[id];
        let st = status[id];
        if (id === bestId) st = "found";   // 最佳解即使上界 ≤ best 不再展開，仍標成綠色
        if (id === cur) st = "active";
        if (id === fresh && st === "default") st = "new";
        nodes.push({ id, shape: "box", w: 64, h: 30, x: p.x, y: p.y, label: pw(v), state: st, sub: sub[id] });
        // 邊從方框下方的分支點出發，避免穿過方框下方的編號與上界文字
        if (v.parent) edges.push({ from: v.parent + "*", to: id, state: st === "removed" ? "removed" : "default" });
      });
      shown.forEach((id) => {
        if (!(kids[id] || []).some((c) => shown.has(c))) return;
        const p = L.pos[id];
        nodes.push({ id: id + "*", x: p.x, y: p.y + 40, r: 3, label: "", state: "muted" });
      });
      items.forEach((t, i) => labels.push({ id: "lv" + i, x: 12, y: Y0 + (i + 0.5) * DY, text: "物品" + (i + 1) + " " + t.p + "/" + t.w, anchor: "start" }));
      labels.push({ id: "best", x: 12, y: 20, text: "best = " + best + (bestId ? "（物品 " + setSet(bestId).join("、") + "）" : ""), anchor: "start", cls: "strong" });
      const kind = { BEST: "依 bound 挑最大", FIFO: "佇列，先進先出", LIFO: "堆疊，後進先出" }[strategy];
      labels.push({ id: "live", x: 12, y: height - 28, anchor: "start",
        text: "live（" + kind + "）：" + (liveIds.length ? liveIds.map((id) => name(id) + "(" + fmt(R.nodes[id].bound) + ")").join("  ") : "空") });
      return { nodes, edges, labels, caption, line };
    };
    const retire = () => { if (cur && status[cur] !== "removed") status[cur] = "visited"; cur = null; };
    const r = new Recorder();
    R.events.forEach((e) => {
      const v = e.id ? R.nodes[e.id] : null;
      if (e.t === "root") {
        shown.add("k"); status.k = "default"; sub.k = "#1 ub " + fmt(v.bound);
        const moved = items.some((t, i) => t.orig !== i + 1);
        const rawOrder = items.slice().sort((a, b) => a.orig - b.orig).map((t) => t.p + "/" + t.w).join("、");
        const list = items.map((t) => t.p + "/" + t.w).join("、");
        const sortNote = moved ? `輸入的順序是 ${rawOrder}；上界要照 p/w 由大到小才正確，所以先重新排序，物品 1～${items.length} 依序為 ${list}` : `物品已依 p/w 由大到小排好（${list}）`;
        r.push(frame(`${sortNote}，容量 W = ${W}，策略 <b>${strat}</b>。根節點什麼都還沒拿，上界 = 分數背包的最佳值 ${fmt(v.bound)}，放進 live list。`, [ln("root.bound = bound(root);"), ln("live[nlive++] = root;")], "k"));
      } else if (e.t === "skip") {
        liveIds = liveIds.filter((x) => x !== e.id);
        retire();
        status[e.id] = "removed"; sub[e.id] = name(e.id) + " ub≤" + e.best;
        r.push(frame(`取出 ${name(e.id)}：它的 bound ${fmt(v.bound)} ≤ best = ${e.best}（best 是放進 live list 之後才變大的），子樹裡不可能有更好的解，<b>直接剪掉</b>不展開。`, ln("取出時再檢查")));
      } else if (e.t === "pick") {
        liveIds = e.live.slice();
        retire();
        cur = e.id;
        const why = strategy === "BEST" ? `bound ${fmt(v.bound)} 是 live list 中最大的` : strategy === "FIFO" ? "它是 live list 中最早加入的" : "它是 live list 中最後加入的";
        r.push(frame(`取出 ${name(e.id)}（${pw(v)}）當 E-node：${why}。bound ${fmt(v.bound)} &gt; best = ${best}，展開它：決定物品 ${v.level + 1} 拿或不拿。`, [ln("Node u = pick(strategy);"), pickLine]));
      } else if (e.t === "over") {
        shown.add(e.id); status[e.id] = "removed"; sub[e.id] = name(e.id) + " 超重";
        r.push(frame(`${name(e.id)}：拿物品 ${v.level} 之後重量 ${v.weight} &gt; W = ${W}，<b>不可行</b>，剪掉。`, ln("超重：不可行"), e.id));
      } else if (e.t === "child") {
        shown.add(e.id);
        best = e.best;
        if (e.improved) bestId = e.id;
        liveIds = e.live.slice();
        const took = e.id.endsWith("1") ? `拿物品 ${v.level}` : `不拿物品 ${v.level}`;
        let cap = `${name(e.id)}：${took}，profit = ${v.profit}、weight = ${v.weight}。`;
        if (e.improved) cap += `這是可行解，profit ${v.profit} 比原本的 best 大，<b>best 更新為 ${v.profit}</b>。`;
        cap += `上界 = ${fmt(v.bound)}`;
        if (e.keep) { status[e.id] = "default"; sub[e.id] = name(e.id) + " ub " + fmt(v.bound); cap += ` &gt; best = ${best}，還有希望，放進 live list。`; }
        else { status[e.id] = "removed"; sub[e.id] = name(e.id) + " ub≤" + best; cap += ` ≤ best = ${best}，子樹裡不會有更好的解，<b>剪掉</b>${e.improved ? "（它本身的解已經記在 best）" : ""}。`; }
        const line = e.keep ? [ln("v.bound = bound(v);"), ln("還有機會超過 best")] : e.improved ? [ln("更好的可行解"), ln("v.bound = bound(v);")] : [ln("v.bound = bound(v);"), ln("還有機會超過 best")];
        r.push(frame(cap, line, e.id));
      } else if (e.t === "done") {
        retire(); liveIds = [];
        r.push(frame(`live list 空了，結束。最佳 profit = <b>${e.best}</b>（${e.bestId ? "物品 " + setSet(e.bestId).join("、") : "一個都裝不下"}），共產生 ${R.order.length} 個節點；完整的狀態空間樹有 ${2 ** (R.n + 1) - 1} 個節點。`, ln("return best;")));
      }
    });
    return { frames: r.frames, width, height, generated: R.order.length, best: R.best };
  }

  figure("bb-knapsack-tree", () => {
    const items = sortItems([{ p: 30, w: 2 }, { p: 40, w: 5 }, { p: 35, w: 5 }, { p: 18, w: 3 }]);
    const F = bbFrames(items, 10, "BEST");
    const f = F.frames[F.frames.length - 1];
    return Object.assign({}, f, { width: F.width, height: F.height });
  });

  /* ---------------- 動畫：0/1 背包分支限界 ---------------- */
  register("bb-knapsack", function (root) {
    const player = new Player(root, {
      title: "0/1 Knapsack Branch-and-Bound 背包的分支限界",
      width: 700, height: 420, wide: true,
      code: CODE.bb,
      legend: [["active", "E-node（正在展開）"], ["new", "剛產生"], ["default", "live（等待展開）"], ["visited", "已展開"], ["found", "目前最佳解"], ["removed", "剪掉"]],
    });
    const STRATS = ["BEST", "FIFO", "LIFO"];
    const SNAME = { BEST: "best-first", FIFO: "FIFO", LIFO: "LIFO" };
    let strategy = "BEST";
    const inItems = ui.input(player, { value: "30/2 40/5 35/5 18/3", width: 170, placeholder: "p/w p/w …" });
    const inW = ui.input(player, { value: "10", width: 52, placeholder: "W" });
    let last = { items: null, W: 10 };

    function parse() {
      const toks = inItems.value.trim().split(/[\s,]+/).filter(Boolean);
      const bad = (msg) => { inItems.classList.add("is-error"); setTimeout(() => inItems.classList.remove("is-error"), 700); player.load([{ caption: iconHTML("alert") + " " + msg }], { autoplay: false }); return null; };
      if (toks.length < 2 || toks.length > 5) return bad("請輸入 2～5 個物品，每個寫成「價值/重量」，例如 30/2 40/5 35/5。");
      const items = [];
      for (const t of toks) {
        const m = /^(\d+)\/(\d+)$/.exec(t);
        if (!m) return bad(`看不懂「${esc(t)}」，每個物品要寫成「價值/重量」，例如 30/2。`);
        const p = +m[1], w = +m[2];
        if (p < 1 || p > 99 || w < 1 || w > 20) return bad(`「${esc(t)}」超出範圍：價值 1～99、重量 1～20。`);
        items.push({ p, w });
      }
      const W = ui.int(inW, { min: 1, max: 40 });
      if (W === null) { player.load([{ caption: iconHTML("alert") + " 容量 W 請輸入 1～40 的整數。" }], { autoplay: false }); return null; }
      return { items, W };
    }
    function run(data, autoplay) {
      const items = sortItems(data.items);
      const F = bbFrames(items, data.W, strategy);
      if (F.generated > 25) {
        player.load([{ caption: iconHTML("alert") + ` 這組資料用 ${SNAME[strategy]} 會產生 ${F.generated} 個節點，畫面放不下（上限 25 個）。這也說明了分支限界最差仍可能接近整棵樹；請減少物品或換一種策略。` }], { autoplay: false });
        return;
      }
      last = data;
      player.resize(F.width, F.height);
      if (!autoplay) F.frames[0].caption = iconHTML("play") + " 按播放看示範。" + F.frames[0].caption;
      player.load(F.frames, { autoplay });
    }
    ui.button(player, "執行", () => { const d = parse(); if (d) run(d, true); });
    const sbtn = ui.button(player, "策略：best-first", () => {
      strategy = STRATS[(STRATS.indexOf(strategy) + 1) % 3];
      sbtn.textContent = "策略：" + SNAME[strategy];
      if (last.items) run(last, true);
    }, "ghost");
    ui.button(player, "範例", () => { inItems.value = "30/2 40/5 35/5 18/3"; inW.value = "10"; run(parse(), true); }, "ghost");
    ui.button(player, "要排序", () => { inItems.value = "18/3 35/5 40/5 30/2"; inW.value = "10"; run(parse(), true); }, "ghost");
    ui.button(player, "比例相同", () => { inItems.value = "12/3 8/2 16/4 4/1"; inW.value = "6"; run(parse(), true); }, "ghost");
    run({ items: [{ p: 30, w: 2 }, { p: 40, w: 5 }, { p: 35, w: 5 }, { p: 18, w: 3 }], W: 10 }, false);
  });

  /* ---------------- 動畫：N-Queens 回溯 ---------------- */
  register("bb-nqueens", function (root) {
    const player = new Player(root, {
      title: "N-Queens Backtracking N 皇后的回溯",
      width: 760, height: 360, wide: true,
      code: CODE.queens,
      legend: [["active", "目前路徑上的皇后"], ["compare", "攻擊到的皇后"], ["removed", "衝突，剪掉"], ["visited", "子樹試完，回溯"], ["found", "解"]],
    });
    const ln = lnOf(CODE.queens);
    const MAXTRY = 30;

    function solve(n, prefix) {
      // 先模擬一次，算出要試幾次、樹長怎樣
      const evs = [], kids = {};
      const col = [0].concat(prefix);
      let tries = 0;
      const rootId = "q";
      const conflictWith = (k, c) => {
        for (let i = 1; i < k; i++) if (col[i] === c || Math.abs(col[i] - c) === Math.abs(i - k)) return i;
        return 0;
      };
      (function go(k, id) {
        for (let c = 1; c <= n; c++) {
          tries++;
          const cid = id + "-" + c;
          (kids[id] = kids[id] || []).push(cid);
          const bad = conflictWith(k, c);
          if (bad) { evs.push({ t: "bad", k, c, id: cid, by: bad }); continue; }
          col[k] = c;
          evs.push({ t: "place", k, c, id: cid });
          if (k === n) { evs.push({ t: "solved" }); return true; }
          if (go(k + 1, cid)) return true;
          evs.push({ t: "back", k: k + 1, id: cid, c });
        }
        return false;
      })(prefix.length + 1, rootId);
      return { evs, kids, tries, rootId, found: evs.length && evs[evs.length - 1].t === "solved" };
    }

    function build(n, prefix) {
      const S = solve(n, prefix);
      const CELL = Math.min(40, Math.floor(260 / n));
      const BX = 40, BY = 60;
      const boardW = n * CELL;
      const TX = BX + boardW + 80, GAP = 28, DY = 50, TY = 44;
      const L = layoutTree(S.rootId, S.kids, TX, GAP, TY, DY);
      const width = Math.max(640, TX + (L.slots - 1) * GAP + 40);
      const depth = n - prefix.length;
      const height = Math.max(BY + boardW + 50, TY + depth * DY + 40);
      const col = [0].concat(prefix);
      let k = prefix.length;
      const tstate = {}, shown = [S.rootId];
      tstate[S.rootId] = "active";
      const path = [S.rootId];
      const frame = (caption, line, extra) => {
        extra = extra || {};
        const nodes = [], edges = [], labels = [];
        for (let r = 1; r <= n; r++) {
          labels.push({ id: "br" + r, x: BX - 18, y: BY + (r - 1) * CELL + CELL / 2, text: String(r) });
          for (let c = 1; c <= n; c++) {
            let st = "default", lab = "";
            if (r <= k && col[r] === c) { lab = "Q"; st = extra.solved ? "found" : "active"; if (extra.by === r) st = "compare"; }
            if (extra.bad && extra.bad[0] === r && extra.bad[1] === c) { lab = "Q"; st = "removed"; }
            nodes.push({ id: `c${r}-${c}`, shape: "box", w: CELL - 2, h: CELL - 2, x: BX + (c - 0.5) * CELL, y: BY + (r - 0.5) * CELL, label: lab, state: st });
          }
        }
        for (let c = 1; c <= n; c++) labels.push({ id: "bc" + c, x: BX + (c - 0.5) * CELL, y: BY - 16, text: String(c) });
        labels.push({ id: "bt", x: BX, y: 20, text: `${n}-Queens：每列一個皇后`, anchor: "start", cls: "strong" });
        shown.forEach((id) => {
          const p = L.pos[id];
          const lab = id === S.rootId ? "" : id.slice(id.lastIndexOf("-") + 1);
          nodes.push({ id: "t" + id, x: p.x, y: p.y, r: 11, label: lab, state: extra.solved && path.includes(id) ? "found" : tstate[id] });
          if (id !== S.rootId) {
            const par = id.slice(0, id.lastIndexOf("-"));
            edges.push({ from: "t" + par, to: "t" + id, state: tstate[id] === "removed" ? "removed" : "default" });
          }
        });
        for (let d = 0; d <= depth; d++)
          labels.push({ id: "tl" + d, x: TX - 16, y: TY + d * DY, text: d === 0 ? (prefix.length ? "固定" : "根") : "第 " + (prefix.length + d) + " 列", anchor: "end" });
        return { nodes, edges, labels, caption, line };
      };
      const r = new Recorder();
      const pre = prefix.length ? `前 ${prefix.length} 列固定為 (${prefix.join(", ")})，` : "";
      r.push(frame(`${pre}從第 ${prefix.length + 1} 列開始，每一列由左到右試每一行；樹上每個節點代表「這一列放第幾行」。`, null));
      S.evs.forEach((e) => {
        if (e.t === "bad") {
          shown.push(e.id); tstate[e.id] = "removed";
          r.push(frame(`第 ${e.k} 列試第 ${e.c} 行：和第 ${e.by} 列的皇后（第 ${col[e.by]} 行）${col[e.by] === e.c ? "同一行" : `在同一條斜線（列差 ${Math.abs(e.by - e.k)} = 行差 ${Math.abs(col[e.by] - e.c)}）`}，<b>不可行，剪掉</b>，整個子樹都不用看。`, [ln("if (place(k, c))"), ln("同一行，或同一條斜線"), ln("return 0;") ], { bad: [e.k, e.c], by: e.by }));
        } else if (e.t === "place") {
          shown.push(e.id); tstate[e.id] = "active"; path.push(e.id);
          col[e.k] = e.c; k = e.k;
          r.push(frame(`第 ${e.k} 列試第 ${e.c} 行：和前面的皇后都不同行、不同斜線，<b>放下去</b>${e.k < n ? `，往第 ${e.k + 1} 列` : ""}。`, e.k < n ? [ln("col[k] = c;"), ln("if (solveQueens(k + 1, n))")] : [ln("col[k] = c;")]));
        } else if (e.t === "solved") {
          r.push(frame(`${n} 個皇后都放好了，找到解 (${col.slice(1, n + 1).join(", ")})。共呼叫 place() ${S.tries} 次；沒有剪枝時要看 ${n}<sup>${n}</sup> = ${n ** n} 種放法。`, ln("if (k == n) return 1;"), { solved: true }));
        } else if (e.t === "back") {
          tstate[e.id] = "visited"; path.pop();
          k = e.k - 2;
          r.push(frame(`第 ${e.k} 列每一行都不行，<b>回溯</b>：拿掉第 ${e.k - 1} 列第 ${e.c} 行的皇后，回到第 ${e.k - 1} 列試下一行。`, ln("這一列每一行都不行")));
        }
      });
      if (!S.found) r.push(frame(`${pre}所有放法都試過了，<b>無解</b>。`, ln("這一列每一行都不行")));
      return { frames: r.frames, width, height, tries: S.tries };
    }

    const inN = ui.input(player, { value: "4", width: 52, placeholder: "n" });
    const inP = ui.input(player, { value: "", width: 110, placeholder: "固定前幾列" });
    function run(n, prefix, autoplay) {
      const B = build(n, prefix);
      if (B.tries > MAXTRY) {
        player.load([{ caption: iconHTML("alert") + ` n = ${n}${prefix.length ? `、前幾列固定為 (${prefix.join(", ")})` : ""} 時要呼叫 place() ${B.tries} 次才找到第一組解，畫面放不下（上限 ${MAXTRY} 次）。可以在第二格固定前幾列的放法縮小範圍，例如 n = 6 填「2 4 6」。` }], { autoplay: false });
        return;
      }
      player.resize(B.width, B.height);
      if (!autoplay) B.frames[0].caption = iconHTML("play") + " 按播放看示範。" + B.frames[0].caption;
      player.load(B.frames, { autoplay });
    }
    function go() {
      const n = ui.int(inN, { min: 4, max: 8 });
      if (n === null) { player.load([{ caption: iconHTML("alert") + " n 請輸入 4～8 的整數。" }], { autoplay: false }); return; }
      const toks = inP.value.trim() ? inP.value.trim().split(/[\s,]+/) : [];
      const prefix = toks.map(Number);
      const err = (msg) => { inP.classList.add("is-error"); setTimeout(() => inP.classList.remove("is-error"), 700); player.load([{ caption: iconHTML("alert") + " " + msg }], { autoplay: false }); };
      if (prefix.some((c) => !Number.isInteger(c) || c < 1 || c > n)) return err(`固定的行號要是 1～${n} 的整數，用空白隔開。`);
      if (prefix.length >= n) return err(`最多固定前 ${n - 1} 列，至少留一列給回溯去試。`);
      for (let a = 0; a < prefix.length; a++)
        for (let b = 0; b < a; b++)
          if (prefix[a] === prefix[b] || Math.abs(prefix[a] - prefix[b]) === a - b)
            return err(`固定的放法本身就衝突：第 ${b + 1} 列和第 ${a + 1} 列的皇后會互吃。`);
      run(n, prefix, true);
    }
    ui.button(player, "執行", go);
    ui.button(player, "n = 4", () => { inN.value = "4"; inP.value = ""; go(); }, "ghost");
    ui.button(player, "n = 5", () => { inN.value = "5"; inP.value = ""; go(); }, "ghost");
    ui.button(player, "n = 6 固定 2 4 6", () => { inN.value = "6"; inP.value = "2 4 6"; go(); }, "ghost");
    ui.button(player, "n = 8 固定 1 5 8 6", () => { inN.value = "8"; inP.value = "1 5 8 6"; go(); }, "ghost");
    ui.button(player, "n = 4 固定 1（無解）", () => { inN.value = "4"; inP.value = "1"; go(); }, "ghost");
    run(4, [], false);
  });
})();
