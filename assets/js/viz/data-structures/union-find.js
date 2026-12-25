/* =====================================================================
   Set Representation (Union-Find) 集合表示法 主題的視覺化
   - uf-ops : 輸入 n 與一串 U(a,b) / F(x)，切換 union 規則（by size／by height／simple）、
              是否 collapsing、平手時誰當根；逐步畫出森林並同步顯示 parent 陣列，
              find 時高亮走過的路徑，collapsing 時畫出指標改接，下方記錄每個操作後的陣列
   - 靜態圖：uf-representation、uf-degenerate、uf-height-bound、uf-collapsing
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/extract.py 從 code/data-structures/union-find.c 原封不動取出
  // <CODE>
  const CODE = {
    unionSets: ["int unionSets(int a, int b, int (*find)(int), void (*link)(int, int)) {", "  int ra = find(a), rb = find(b);", "  if (ra == rb)                          /* 已在同一集合：什麼都不做 */", "    return 0;", "  link(ra, rb);", "  return 1;", "}"],
    simpleFind: ["int simpleFind(int i) {", "  while (parent[i] >= 0)                 /* 沿著 parent 往上走，直到負數（根） */", "    i = parent[i];", "  return i;", "}"],
    collapsingFind: ["int collapsingFind(int i) {", "  int root = i;", "  while (parent[root] >= 0)              /* 第一趟：先找到根 */", "    root = parent[root];", "  while (i != root) {                    /* 第二趟：路上每個節點直接改指向根 */", "    int next = parent[i];", "    parent[i] = root;", "    i = next;", "  }", "  return root;", "}"],
    simpleUnion: ["void simpleUnion(int i, int j) {         /* i、j 都是根：j 整棵接到 i 底下 */", "  parent[j] = i;", "}"],
    unionBySize: ["void unionBySize(int i, int j) {         /* i、j 都是根，parent[根] = -(節點數) */", "  if (parent[i] > parent[j]) {           /* i 的節點比較少：交換，讓 i 是大的那棵 */", "    int t = i; i = j; j = t;", "  }", "  parent[i] += parent[j];                /* 新的根 i 記錄合併後的節點總數 */", "  parent[j] = i;                         /* 小的（或一樣大的）j 接到 i 底下 */", "}"],
    unionByHeight: ["void unionByHeight(int i, int j) {       /* i、j 都是根，parent[根] = -(高度) */", "  if (parent[i] > parent[j]) {           /* i 比較矮：交換，讓 i 是高的那棵 */", "    int t = i; i = j; j = t;", "  }", "  if (parent[i] == parent[j])            /* 一樣高：接上去之後高度 +1 */", "    parent[i]--;", "  parent[j] = i;                         /* 矮的（或一樣高的）j 接到 i 底下 */", "}"],
  };
  // </CODE>

  // ---------- 共用：森林版面 ----------
  // par：parent 陣列（負數 = 根）；回傳每個節點的 [x 單位, 深度]、總寬（單位）、最大深度
  function layoutForest(par, gap) {
    const n = par.length, kids = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++) if (par[i] >= 0) kids[par[i]].push(i);
    const pos = {};
    let cursor = 0, maxD = 1;
    function place(v, d) {
      maxD = Math.max(maxD, d);
      if (!kids[v].length) { pos[v] = [cursor + 0.5, d]; cursor += 1; return; }
      kids[v].forEach((c) => place(c, d + 1));
      const a = pos[kids[v][0]][0], b = pos[kids[v][kids[v].length - 1]][0];
      pos[v] = [(a + b) / 2, d];
    }
    let first = true;
    for (let i = 0; i < n; i++) {
      if (par[i] >= 0) continue;
      if (!first) cursor += gap;
      first = false;
      place(i, 1);
    }
    return { pos, width: cursor, depth: maxD };
  }
  function depthOf(par) {
    let d = 1;
    for (let i = 0; i < par.length; i++) {
      let h = 1, v = i;
      while (par[v] >= 0 && h <= par.length) { v = par[v]; h++; }
      d = Math.max(d, h);
    }
    return d;
  }
  const circ = (id, label, x, y, st, r) => ({ id, label: String(label), x, y, r: r || 17, state: st || "default" });

  // 把一個森林畫進 out（nodes/edges），回傳實際用到的高度
  function drawForest(out, par, opt) {
    const pre = opt.pre || "", U = opt.unit || 44, LG = opt.lg || 54, r = opt.r || 17;
    const L = layoutForest(par, opt.gap == null ? 0.35 : opt.gap);
    const ox = opt.cx - (L.width * U) / 2;
    const ns = opt.ns || {}, es = opt.es || {};
    for (let i = 0; i < par.length; i++) {
      const [ux, d] = L.pos[i];
      out.nodes.push(circ(pre + "n" + i, i, ox + ux * U, opt.top + r + (d - 1) * LG, ns[i], r));
    }
    for (let i = 0; i < par.length; i++) {
      if (par[i] < 0) continue;
      out.edges.push({ from: pre + "n" + i, to: pre + "n" + par[i], directed: true, state: es[i] || "default" });
    }
    return 2 * r + (L.depth - 1) * LG;
  }
  // 畫 parent 陣列：上面一列 index，下面一列格子
  function drawArray(out, par, opt) {
    const pre = opt.pre || "", cw = opt.cw || 46, x0 = opt.x0, y = opt.y, cells = opt.cells || {};
    out.labels.push({ id: pre + "ai", x: x0 - 12, y, text: "i", anchor: "end" });
    out.labels.push({ id: pre + "ap", x: x0 - 12, y: y + 30, text: "parent[i]", anchor: "end", cls: "title" });
    for (let i = 0; i < par.length; i++) {
      const x = x0 + cw / 2 + i * cw;
      out.labels.push({ id: pre + "ix" + i, x, y, text: String(i) });
      out.nodes.push({ id: pre + "a" + i, label: String(par[i]), x, y: y + 30, shape: "box", w: cw - 4, h: 30, state: cells[i] || "default" });
    }
  }

  // ===================================================================
  // 互動動畫
  // ===================================================================
  const W = 720, MAXN = 12, MAXOPS = 14;
  const RULE = { size: "union by size", height: "union by height", simple: "simple union" };
  const LINK = { size: "unionBySize", height: "unionByHeight", simple: "simpleUnion" };
  const PRESET = {
    demo: { n: 8, ops: "U(0,1) U(2,3) U(4,5) U(6,7) U(0,2) U(4,6) U(0,4) F(7)", rule: "size", collapse: false, tie: "first" },
    chain: { n: 6, ops: "U(1,0) U(2,1) U(3,2) U(4,3) U(5,4) F(0)", rule: "simple", collapse: false, tie: "first" },
    compress: { n: 8, ops: "U(0,1) U(2,3) U(4,5) U(6,7) U(0,2) U(4,6) U(0,4) F(7) F(5)", rule: "size", collapse: true, tie: "first" },
    tie: { n: 6, ops: "U(0,1) U(2,3) U(1,3) U(4,5) U(5,0)", rule: "height", collapse: false, tie: "second" },
  };

  register("uf-ops", function (root) {
    let rule = "size", collapse = false, tie = "first";
    let code = [];
    const codeFor = () => CODE.unionSets.concat([""], collapse ? CODE.collapsingFind : CODE.simpleFind, [""], CODE[LINK[rule]]);
    const player = new Player(root, {
      title: "Union-Find 集合操作",
      width: W, height: 420, code: codeFor(), wide: true,
      legend: [["compare", "find 的起點"], ["visited", "find 走過的路徑"], ["found", "根（集合代表）"], ["active", "collapsing 改接"], ["new", "這次 union 改變的連結／格子"]],
    });

    function buildCode() {
      code = codeFor();
      player.setCode(code);
    }
    const ln = (s) => code.findIndex((l) => l.includes(s)) + 1;
    const L = () => ({
      call: ln("int ra = find(a), rb = find(b);"),
      same: [ln("if (ra == rb)"), ln("return 0;")],
      link: ln("link(ra, rb);"),
      walk: collapse ? [ln("while (parent[root] >= 0)"), ln("root = parent[root];")] : [ln("while (parent[i] >= 0)"), ln("i = parent[i];")],
      ret: collapse ? ln("return root;") : ln("return i;"),
      relink: [ln("while (i != root)"), ln("parent[i] = root;")],
      swap: ln("int t = i; i = j; j = t;"),
      size: [ln("parent[i] += parent[j];"), ln("parent[j] = i;")],
      hinc: ln("parent[i]--;"),
      attach: ln("parent[j] = i;"),
    });

    // ---------- 解析輸入 ----------
    function parse(nText, opText) {
      const ns = nText.trim();
      if (!/^\d+$/.test(ns) || +ns < 1 || +ns > MAXN) return { err: `元素個數 n 請輸入 1～${MAXN} 的整數（元素編號 0～n−1）。`, field: "n" };
      const n = +ns;
      const s = opText.replace(/\s+/g, "");
      if (!s) return { err: "請輸入至少一個操作，例如 U(0,1) F(1)。", field: "op" };
      const re = /([UuFf])\((\d+)(?:,(\d+))?\)/g;
      const ops = [];
      let m, last = 0;
      while ((m = re.exec(s))) {
        if (m.index !== last) return { err: `看不懂「${esc(s.slice(last, m.index))}」：操作只能寫 U(a,b) 或 F(x)。`, field: "op" };
        last = re.lastIndex;
        const k = m[1].toUpperCase(), a = +m[2], b = m[3] == null ? null : +m[3];
        if (k === "U" && b == null) return { err: `「${esc(m[0])}」少了第二個元素，union 要寫成 U(a,b)。`, field: "op" };
        if (k === "F" && b != null) return { err: `「${esc(m[0])}」：find 只有一個參數，寫成 F(x)。`, field: "op" };
        if (a >= n || (b != null && b >= n)) return { err: `「${esc(m[0])}」的元素超出範圍：n = ${n} 時元素是 0～${n - 1}。`, field: "op" };
        ops.push({ k, a, b });
      }
      if (last !== s.length) return { err: `看不懂「${esc(s.slice(last))}」：操作只能寫 U(a,b) 或 F(x)。`, field: "op" };
      if (ops.length > MAXOPS) return { err: `最多 ${MAXOPS} 個操作，畫面才放得下。`, field: "op" };
      return { n, ops };
    }

    // ---------- 模擬，記錄快照 ----------
    let snaps = [], hist = [], par = [];
    function snap(cap, line, o) {
      snaps.push(Object.assign({ par: par.slice(), cap, line, hist: hist.slice(), cur: -1 }, o || {}));
    }
    const opName = (op) => (op.k === "U" ? `U(${op.a},${op.b})` : `F(${op.a})`);
    const pathOf = (x) => { const p = [x]; while (par[p[p.length - 1]] >= 0) p.push(par[p[p.length - 1]]); return p; };
    const rootVal = () => (rule === "size" ? "−(節點數)" : rule === "height" ? "−(高度)" : "−1");

    // 標出一條 find 路徑
    function markPath(p, ns, es, cells) {
      p.forEach((v, k) => {
        ns[v] = k === p.length - 1 ? "found" : k === 0 ? "compare" : "visited";
        if (k < p.length - 1) es[v] = "visited";
        cells[v] = k === p.length - 1 ? "found" : "visited";
      });
    }
    // collapsing：把路徑上除了根與根的子節點之外，都改指向根
    function compress(p, rowIdx, who) {
      const rt = p[p.length - 1], moved = p.slice(0, -2);
      if (!collapse || !moved.length) return;
      moved.forEach((v) => { par[v] = rt; });
      const ns = {}, es = {}, cells = {};
      ns[rt] = "found";
      moved.forEach((v) => { ns[v] = "active"; es[v] = "active"; cells[v] = "active"; });
      snap(`collapsing rule：${who}路徑上的 ${moved.join("、")} 原本要經過中間的節點才到根，第二趟把${moved.length > 1 ? "它們" : "它"}的 parent 直接改成根 ${rt}（parent[${moved.join("] = parent[")}] = ${rt}）。${p[p.length - 2]} 本來就是根的子節點，不用改。以後再 find ${moved.length > 1 ? "它們" : "它"}只要 1 步。`, L().relink, { ns, es, cells, cur: rowIdx });
    }

    function run(n, ops) {
      buildCode();
      par = Array(n).fill(-1);
      snaps = []; hist = [];
      snap(`初始化：${n} 個元素各自是一個集合，parent 全部是 −1（負數代表根）。目前規則：<b>${RULE[rule]}</b>${rule === "simple" ? "" : `，根存 ${rootVal()}`}；collapsing ${collapse ? "開" : "關"}；平手時${tie === "first" ? "前者" : "後者"}當根。`, null, {});
      ops.forEach((op, idx) => {
        if (op.k === "F") {
          const p = pathOf(op.a);
          const ns = {}, es = {}, cells = {};
          markPath(p, ns, es, cells);
          snap(`F(${op.a})：從 ${op.a} 沿 parent 往上走 ${p.join(" → ")}，parent[${p[p.length - 1]}] = ${par[p[p.length - 1]]} 是負數，所以根是 <b>${p[p.length - 1]}</b>，共看了 ${p.length} 個節點（走了 ${p.length - 1} 條邊）。`, collapse ? [L().walk[0], L().walk[1]] : L().walk, { ns, es, cells, cur: idx });
          compress(p, idx, "");
          hist.push({ name: opName(op), par: par.slice() });
          snap(`F(${op.a}) 回傳根 ${p[p.length - 1]}${collapse && p.length > 2 ? "，路徑已壓縮" : ""}。下方表格記下這個操作後的 parent 陣列。`, L().ret, { ns: { [p[p.length - 1]]: "found" }, cells: {}, cur: idx });
          return;
        }
        const pa = pathOf(op.a), pb = pathOf(op.b);
        const ra = pa[pa.length - 1], rb = pb[pb.length - 1];
        const ns = {}, es = {}, cells = {};
        markPath(pb, ns, es, cells); markPath(pa, ns, es, cells);
        snap(`U(${op.a},${op.b})：先各自 find。${op.a} 的路徑 ${pa.join(" → ")}，根是 ${ra}；${op.b} 的路徑 ${pb.join(" → ")}，根是 ${rb}。union 只能接「根」，所以兩邊都要先找到根。`, L().call, { ns, es, cells, cur: idx });
        compress(pa, idx, `${op.a} 的`);
        compress(pb, idx, `${op.b} 的`);
        if (ra === rb) {
          hist.push({ name: opName(op), par: par.slice() });
          snap(`兩個根都是 ${ra}：${op.a} 和 ${op.b} 早就在同一個集合，什麼都不做，陣列不變。`, L().same, { ns: { [ra]: "found" }, cur: idx });
          return;
        }
        // 決定誰當新根：i 為新根，j 接到 i 底下
        let i = tie === "first" ? ra : rb, j = tie === "first" ? rb : ra;
        let why, line;
        const tieTxt = tie === "first" ? `平手時前者（${ra}）當根` : `平手時後者（${rb}）當根`;
        if (rule === "simple") {
          why = `simple union 不比大小，${tie === "first" ? "第二個根接到第一個根底下" : "第一個根接到第二個根底下"}：parent[${j}] = ${i}。`;
          line = L().attach;
          par[j] = i;
        } else {
          const what = rule === "size" ? "節點數" : "高度";
          const vi = -par[i], vj = -par[j];
          const swapped = vi < vj;
          if (swapped) { const t = i; i = j; j = t; }
          const cmp = -par[ra] === -par[rb] ? `兩棵${what}都是 ${-par[ra]}，${tieTxt}` : `樹 ${ra} 的${what}是 ${-par[ra]}、樹 ${rb} 的是 ${-par[rb]}，${what}小的 ${j} 接到大的 ${i} 底下`;
          if (rule === "size") {
            const tot = par[i] + par[j];
            why = `${cmp}。新根記錄總節點數：parent[${i}] = ${par[i]} + (${par[j]}) = ${tot}，parent[${j}] = ${i}。`;
            par[i] = tot; par[j] = i; line = (swapped ? [L().swap] : []).concat(L().size);
          } else {
            const eq = par[i] === par[j];
            why = `${cmp}。${eq ? `一樣高，接上去後高度 +1：parent[${i}] = ${par[i] - 1}` : `高度不變，parent[${i}] 維持 ${par[i]}`}，parent[${j}] = ${i}。${collapse ? "（collapsing 會讓樹變矮，但存的高度不會跟著改，只是上界，也就是 rank。）" : ""}`;
            if (eq) par[i]--;
            par[j] = i; line = (swapped ? [L().swap] : []).concat(eq ? [L().hinc, L().attach] : [L().attach]);
          }
        }
        hist.push({ name: opName(op), par: par.slice() });
        snap(`${why}`, [L().link].concat(line), { ns: { [i]: "found", [j]: "new" }, es: { [j]: "new" }, cells: { [i]: "new", [j]: "new" }, cur: idx });
      });
      const roots = par.map((v, k) => (v < 0 ? k : -1)).filter((k) => k >= 0);
      snap(`全部做完：共 ${roots.length} 個集合（根是 ${roots.join("、")}），最高的樹有 ${depthOf(par)} 層。數集合個數 = 數 parent 為負的格子。`, null, { ns: Object.fromEntries(roots.map((k) => [k, "found"])) });
    }

    // ---------- 快照 → Frame ----------
    function toFrames(n, nOps) {
      let depth = 1;
      snaps.forEach((s) => { depth = Math.max(depth, depthOf(s.par)); });
      const r = 17, LG = depth > 1 ? Math.max(40, Math.min(58, 300 / (depth - 1))) : 58;
      const cw = 46, x0 = Math.round((W - n * cw) / 2 + 40);
      const forestTop = 34, forestH = 2 * r + (depth - 1) * LG;
      const arrY = forestTop + forestH + 34, histY = arrY + 70, RH = 22;
      const H = histY + 18 + Math.max(1, nOps) * RH + 8;
      player.resize(W, H);
      return snaps.map((s) => {
        const out = { nodes: [], edges: [], labels: [], pointers: [] };
        out.labels.push({ id: "t-forest", x: 16, y: 16, text: `森林（${RULE[rule]}${collapse ? "＋collapsing" : ""}）`, anchor: "start", cls: "title" });
        drawForest(out, s.par, { cx: W / 2, top: forestTop, r, lg: LG, unit: 44, ns: s.ns, es: s.es });
        drawArray(out, s.par, { x0, y: arrY, cw, cells: s.cells });
        out.labels.push({ id: "t-hist", x: 16, y: histY, text: "每個操作後的 parent 陣列", anchor: "start", cls: "title" });
        s.hist.forEach((h, k) => {
          const y = histY + 22 + k * RH, cls = k === s.hist.length - 1 && s.cur === k ? "strong" : "";
          out.labels.push({ id: "hn" + k, x: x0 - 12, y, text: h.name, anchor: "end", cls });
          h.par.forEach((v, i) => out.labels.push({ id: `hv${k}-${i}`, x: x0 + cw / 2 + i * cw, y, text: String(v), cls }));
        });
        return { nodes: out.nodes, edges: out.edges, labels: out.labels, caption: s.cap, line: s.line };
      });
    }

    // ---------- 控制列 ----------
    const inN = ui.input(player, { placeholder: "n", value: "8", width: 48 });
    inN.title = "元素個數 n（元素編號 0～n−1）";
    const inOp = ui.input(player, { placeholder: "例如 U(0,1) U(2,3) F(3)", value: PRESET.demo.ops, width: 280 });
    const bRule = ui.button(player, "", () => { rule = rule === "size" ? "height" : rule === "height" ? "simple" : "size"; sync(); go(); }, "ghost");
    const bCol = ui.button(player, "", () => { collapse = !collapse; sync(); go(); }, "ghost");
    const bTie = ui.button(player, "", () => { tie = tie === "first" ? "second" : "first"; sync(); go(); }, "ghost");
    function sync() {
      bRule.textContent = "規則：" + RULE[rule];
      bCol.textContent = "collapsing：" + (collapse ? "開" : "關");
      bTie.textContent = "平手：" + (tie === "first" ? "前者當根" : "後者當根");
    }
    function fail(msg, field) {
      const el = field === "n" ? inN : inOp;
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      buildCode();
      player.resize(W, 200);
      player.load([{ nodes: [], edges: [], labels: [{ id: "err", x: W / 2, y: 100, text: "輸入有誤，請看下方說明", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    }
    function go(preset, autoplay) {
      if (preset) {
        inN.value = String(preset.n); inOp.value = preset.ops;
        rule = preset.rule; collapse = preset.collapse; tie = preset.tie; sync();
      }
      const g = parse(inN.value, inOp.value);
      if (g.err) return fail(g.err, g.field);
      run(g.n, g.ops);
      const fr = toFrames(g.n, g.ops.length);
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    ui.button(player, "示範", () => go(PRESET.demo), "ghost");
    ui.button(player, "退化成鏈", () => go(PRESET.chain), "ghost");
    ui.button(player, "路徑壓縮", () => go(PRESET.compress), "ghost");
    ui.button(player, "平手範例", () => go(PRESET.tie), "ghost");
    [inN, inOp].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    // 工具列順序：輸入框 → 執行 → 規則切換 → 範例
    const tb = player.toolbar;
    [bRule, bCol, bTie].forEach((b) => tb.appendChild(b));
    tb.querySelectorAll("button").forEach((b) => { if (/^(示範|退化成鏈|路徑壓縮|平手範例)$/.test(b.textContent)) tb.appendChild(b); });

    sync();
    const demo = go(PRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：8 個元素用 union by size 兩兩合併，最後 F(7) 走最長的路徑。上方是森林（箭頭指向 parent），中間是 parent 陣列（根存 −節點數），下方記錄每個操作後的陣列。可以切換 union 規則、collapsing、平手規則，或輸入自己的操作，例如 U(1,2) F(4)。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  function fig(width, height) { return { width, height, nodes: [], edges: [], labels: [], pointers: [] }; }

  // 圖 1：三個集合的樹與 parent 陣列
  figure("uf-representation", () => {
    const f = fig(640, 300);
    const par = [-1, 4, -1, 2, -1, 2, 0, 0, 0, 4];
    drawForest(f, par, { cx: 320, top: 30, unit: 56, gap: 0.6 });
    const at = (v) => f.nodes.find((nd) => nd.id === "n" + v).x;
    f.labels.push({ id: "s0", x: at(0), y: 150, text: "S1 = {0, 6, 7, 8}" });
    f.labels.push({ id: "s1", x: at(2), y: 150, text: "S2 = {2, 3, 5}" });
    f.labels.push({ id: "s2", x: at(4), y: 150, text: "S3 = {1, 4, 9}" });
    drawArray(f, par, { x0: 110, y: 200, cw: 48, cells: { 0: "found", 2: "found", 4: "found" } });
    f.labels.push({ id: "note", x: 320, y: 280, text: "根（綠）的 parent 是 −1；其他格子存父節點的編號", cls: "" });
    return f;
  });

  // 圖 2：同樣 4 次 union，simple 退化成鏈 vs. weighting rule
  figure("uf-degenerate", () => {
    const f = fig(640, 330);
    const chain = [1, 2, 3, 4, -1];
    const star = [1, -5, 1, 1, 1];
    const ns = { 0: "compare", 1: "visited", 2: "visited", 3: "visited", 4: "found" };
    const es = { 0: "visited", 1: "visited", 2: "visited", 3: "visited" };
    drawForest(f, chain, { pre: "a", cx: 170, top: 40, lg: 58, ns, es });
    drawForest(f, star, { pre: "b", cx: 470, top: 40, lg: 70, ns: { 0: "compare", 1: "found" }, es: { 0: "visited" } });
    f.labels.push({ id: "ta", x: 170, y: 14, text: "(a) simple union：高度 5", cls: "title" });
    f.labels.push({ id: "tb", x: 470, y: 14, text: "(b) union by size：高度 2", cls: "title" });
    f.labels.push({ id: "fa", x: 196, y: 289, text: "find(0) 走 4 條邊", anchor: "start", cls: "warn" });
    f.labels.push({ id: "fb", x: 470, y: 160, text: "find(0) 走 1 條邊", cls: "ok" });
    f.labels.push({ id: "op", x: 470, y: 290, text: "操作：U(1,0) U(2,1) U(3,2) U(4,3)" });
    return f;
  });

  // 圖 3：weighting rule 下最高的樹：每高一層，節點數至少翻倍
  figure("uf-height-bound", () => {
    const f = fig(680, 300);
    const trees = [
      { par: [-1], cx: 60, t: "1 個點，高 1" },
      { par: [-2, 0], cx: 175, t: "2 個點，高 2" },
      { par: [-4, 0, 0, 2], cx: 300, t: "4 個點，高 3" },
      { par: [-8, 0, 0, 2, 0, 4, 4, 6], cx: 520, t: "8 個點，高 4" },
    ];
    trees.forEach((T, k) => {
      const ns = {};
      ns[0] = "found";
      drawForest(f, T.par, { pre: "t" + k, cx: T.cx, top: 34, lg: 54, unit: 40, ns });
      f.labels.push({ id: "l" + k, x: T.cx, y: 268, text: T.t, cls: k === 3 ? "strong" : "" });
    });
    f.labels.push({ id: "h", x: 340, y: 14, text: "兩棵一樣大、一樣高的樹合併，高度才會 +1", cls: "title" });
    return f;
  });

  // 圖 4：collapsingFind(7) 前後
  figure("uf-collapsing", () => {
    const f = fig(680, 380);
    const before = [-8, 0, 0, 2, 0, 4, 4, 6], after = [-8, 0, 0, 2, 0, 4, 0, 0];
    drawForest(f, before, { pre: "a", cx: 170, top: 40, lg: 54, unit: 40, ns: { 7: "compare", 6: "visited", 4: "visited", 0: "found" }, es: { 7: "visited", 6: "visited", 4: "visited" } });
    drawForest(f, after, { pre: "b", cx: 510, top: 40, lg: 54, unit: 40, ns: { 7: "active", 6: "active", 0: "found" }, es: { 7: "active", 6: "active" } });
    f.labels.push({ id: "ta", x: 170, y: 14, text: "(a) find(7) 之前：7 → 6 → 4 → 0", cls: "title" });
    f.labels.push({ id: "tb", x: 510, y: 14, text: "(b) 之後：7、6 直接指向 0", cls: "title" });
    drawArray(f, before, { pre: "x", x0: 116, y: 270, cw: 38, cells: { 6: "visited", 7: "visited" } });
    drawArray(f, after, { pre: "y", x0: 116, y: 330, cw: 38, cells: { 6: "active", 7: "active" } });
    f.labels.push({ id: "xa", x: 430, y: 300, text: "前", anchor: "start" });
    f.labels.push({ id: "ya", x: 430, y: 360, text: "後", anchor: "start" });
    return f;
  });
})();
