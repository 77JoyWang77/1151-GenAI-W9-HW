/* =====================================================================
   Leftist Tree（左傾樹）主題的視覺化
   - leftist-tree : meld 兩棵樹（逐步：比較根、沿右路徑遞迴、回溯時交換左右並更新 s），
                    insert、delete-min 都用 meld；依序 insert 建樹；可切換 min HBLT / max HBLT / min WBLT
   - 靜態圖：s 值與 leftist 性質、最右路徑的界、meld 前後、HBLT 與 WBLT 的差別
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // CODE 由 .work/gen_code.py 從 code/data-structures/leftist-tree.c 抽出，不要手改
  // CODE-BEGIN
  const CODE = {
    minIns: [
      "void insert(Node **root, int key) {",
      "  *root = meld(*root, newNode(key));         /* 新節點當成一棵單節點的樹 */",
      "}",
      "",
      "Node *meld(Node *a, Node *b) {",
      "  if (a == NULL) return b;",
      "  if (b == NULL) return a;",
      "  if (b->key < a->key) {                     /* 讓 a 是根比較小的那棵 */",
      "    Node *t = a; a = b; b = t;",
      "  }",
      "  a->right = meld(a->right, b);              /* 沿右路徑往下合併 */",
      "  if (sval(a->left) < sval(a->right)) {      /* 右邊變長了就左右交換 */",
      "    Node *t = a->left; a->left = a->right; a->right = t;",
      "  }",
      "  a->s = sval(a->right) + 1;                 /* 右子一定是比較短的那邊 */",
      "  return a;",
      "}",
    ],
    minDel: [
      "int deleteMin(Node **root) {",
      "  Node *old = *root;",
      "  if (old == NULL) { printf(\"Tree Empty\\n\"); exit(1); }",
      "  int key = old->key;                        /* 最小值一定在根 */",
      "  *root = meld(old->left, old->right);       /* 左右兩棵子樹合併 */",
      "  free(old);",
      "  return key;",
      "}",
      "",
      "Node *meld(Node *a, Node *b) {",
      "  if (a == NULL) return b;",
      "  if (b == NULL) return a;",
      "  if (b->key < a->key) {                     /* 讓 a 是根比較小的那棵 */",
      "    Node *t = a; a = b; b = t;",
      "  }",
      "  a->right = meld(a->right, b);              /* 沿右路徑往下合併 */",
      "  if (sval(a->left) < sval(a->right)) {      /* 右邊變長了就左右交換 */",
      "    Node *t = a->left; a->left = a->right; a->right = t;",
      "  }",
      "  a->s = sval(a->right) + 1;                 /* 右子一定是比較短的那邊 */",
      "  return a;",
      "}",
    ],
    min: [
      "Node *meld(Node *a, Node *b) {",
      "  if (a == NULL) return b;",
      "  if (b == NULL) return a;",
      "  if (b->key < a->key) {                     /* 讓 a 是根比較小的那棵 */",
      "    Node *t = a; a = b; b = t;",
      "  }",
      "  a->right = meld(a->right, b);              /* 沿右路徑往下合併 */",
      "  if (sval(a->left) < sval(a->right)) {      /* 右邊變長了就左右交換 */",
      "    Node *t = a->left; a->left = a->right; a->right = t;",
      "  }",
      "  a->s = sval(a->right) + 1;                 /* 右子一定是比較短的那邊 */",
      "  return a;",
      "}",
    ],
    max: [
      "Node *meldMax(Node *a, Node *b) {",
      "  if (a == NULL) return b;",
      "  if (b == NULL) return a;",
      "  if (b->key > a->key) {                     /* 讓 a 是根比較大的那棵 */",
      "    Node *t = a; a = b; b = t;",
      "  }",
      "  a->right = meldMax(a->right, b);           /* 沿右路徑往下合併 */",
      "  if (sval(a->left) < sval(a->right)) {      /* 右邊變長了就左右交換 */",
      "    Node *t = a->left; a->left = a->right; a->right = t;",
      "  }",
      "  a->s = sval(a->right) + 1;                 /* 右子一定是比較短的那邊 */",
      "  return a;",
      "}",
    ],
    wb: [
      "WNode *meldW(WNode *a, WNode *b) {",
      "  if (a == NULL) return b;",
      "  if (b == NULL) return a;",
      "  if (b->key < a->key) {                     /* 讓 a 是根比較小的那棵 */",
      "    WNode *t = a; a = b; b = t;",
      "  }",
      "  a->right = meldW(a->right, b);",
      "  if (wval(a->left) < wval(a->right)) {      /* 右邊比較重就左右交換 */",
      "    WNode *t = a->left; a->left = a->right; a->right = t;",
      "  }",
      "  a->w = wval(a->left) + wval(a->right) + 1;",
      "  return a;",
      "}",
    ],
  };
  // CODE-END

  // ---------- 共用：樹的版面（中序決定 x、深度決定 y） ----------
  // tree 節點：{ id, k, l, r, s, w }；HOLE 是 meld 進行中「還沒決定」的空位
  const HOLE = { hole: true, id: "hole" };
  const sv = (t) => (t && !t.hole ? t.s : 0);
  const wv = (t) => (t && !t.hole ? t.w : 0);
  const height = (t) => (!t || t.hole ? 0 : 1 + Math.max(height(t.l), height(t.r)));
  const size = (t) => (!t || t.hole ? 0 : 1 + size(t.l) + size(t.r));

  // 依中序列出 [{n, depth}]，ext = true 時把外部節點（NULL）也當成一格
  function inorder(t, ext) {
    const out = [];
    (function go(x, d, parent, side) {
      if (!x) { if (ext && parent) out.push({ ext: true, parent, side, depth: d }); return; }
      if (x.hole) { out.push({ n: x, depth: d }); return; }
      go(x.l, d + 1, x, "l");
      out.push({ n: x, depth: d });
      go(x.r, d + 1, x, "r");
    })(t, 0, null, "");
    return out;
  }

  // 把一棵樹畫在 [x0, ...) 開始、每格 sp 的位置；回傳 nodes / edges
  function drawTree(t, o) {
    const nodes = [], edges = [];
    const items = inorder(t, o.ext);
    const pos = {};
    items.forEach((it, i) => {
      const x = o.x0 + i * o.sp, y = o.top + it.depth * o.lg;
      if (it.ext) {
        const id = (o.pre || "") + "x" + it.parent.id + it.side;
        nodes.push({ id, shape: "box", w: 14, h: 14, x, y: y - 6, state: "muted" });
        edges.push({ from: (o.pre || "") + it.parent.id, to: id, state: "muted" });
        return;
      }
      pos[it.n.id] = { x, y };
      if (it.n.hole) {
        nodes.push({ id: "hole", label: "?", shape: "box", w: 30, h: 30, x, y, state: "ghost" });
        return;
      }
      nodes.push({ id: (o.pre || "") + it.n.id, label: it.n.k, x, y, r: o.r || 16, state: (o.st && o.st[it.n.id]) || "default", sub: o.sub ? o.sub(it.n) : "" });
    });
    (function go(x) {
      if (!x || x.hole) return;
      [x.l, x.r].forEach((c) => {
        if (!c) return;
        const s = o.est ? o.est(x, c) : "default";
        edges.push({ from: (o.pre || "") + x.id, to: c.hole ? "hole" : (o.pre || "") + c.id, state: c.hole ? "compare" : s, dashed: !!c.hole });
        go(c);
      });
    })(t);
    return { nodes, edges, count: items.length };
  }

  // 用陣列描述的樹（[key, left, right]）建成節點，並算好 s、w
  let fid = 0;
  function mk(spec) {
    if (!spec) return null;
    const [k, l, r] = Array.isArray(spec) ? spec : [spec];
    const n = { id: "f" + fid++, k, l: mk(l), r: mk(r) };
    n.s = Math.min(sv(n.l), sv(n.r)) + 1; n.w = wv(n.l) + wv(n.r) + 1;   // 不合法的樹也要算對 s
    return n;
  }

  // ---------- 靜態圖 ----------
  const sOnly = (n) => "s=" + n.s;
  const figTree = (spec, x0, sp, top, o = {}) => drawTree(mk(spec), Object.assign({ x0, sp, top, lg: 50, sub: sOnly }, o));
  const merge = (...parts) => ({ nodes: parts.flatMap((p) => p.nodes), edges: parts.flatMap((p) => p.edges) });

  figure("leftist-tree-s-values", () => {
    // (a) 合法：外部節點畫成小方塊；(b) 根的 s(左) = 1 < s(右) = 2，不合法
    const A = mk([2, [7, 11, 9], [5, 8]]);
    const a = drawTree(A, { x0: 30, sp: 25, top: 70, lg: 56, ext: true, sub: sOnly });
    const B = mk([2, [5, 8], [7, 11, 9]]);
    const st = {}; st[B.id] = "removed"; st[B.l.id] = "compare"; st[B.r.id] = "compare";
    const b = drawTree(B, { x0: 420, sp: 38, top: 70, lg: 56, st, sub: sOnly });
    const m = merge(a, b);
    return {
      width: 680, height: 300, nodes: m.nodes, edges: m.edges,
      labels: [
        { id: "ta", x: 170, y: 22, text: "(a) min HBLT：外部節點（小方塊）的 s = 0", cls: "title" },
        { id: "tb", x: 530, y: 22, text: "(b) 不是 leftist tree", cls: "title" },
        { id: "wb", x: 530, y: 270, text: "根 2：s(左) = 1 < s(右) = 2", cls: "warn" },
      ],
    };
  });

  figure("leftist-tree-right-path", () => {
    // (a) s(root) = 3 → 上面 3 層全滿；(b) 只有左子的鏈：高度 4，最右路徑只有 1 個節點
    const T = mk([2, [7, 11, 9], [3, [6, 10], [4, [5, 8]]]]);
    const st = {}, top3 = [T, T.l, T.r, T.l.l, T.l.r, T.r.l, T.r.r];
    top3.forEach((n) => (st[n.id] = "compare"));
    [T, T.r, T.r.r].forEach((n) => (st[n.id] = "found"));
    const onRight = new Set([T.id, T.r.id, T.r.r.id]);
    const a = drawTree(T, { x0: 40, sp: 42, top: 70, lg: 52, st, sub: sOnly, est: (p, c) => (onRight.has(p.id) && onRight.has(c.id) ? "found" : st[c.id] ? "compare" : "default") });
    const C = mk([1, [2, [3, [4]]]]);
    const st2 = {}; st2[C.id] = "found";
    const b = drawTree(C, { x0: 520, sp: 34, top: 70, lg: 52, st: st2, sub: sOnly });
    const m = merge(a, b);
    return {
      width: 680, height: 360, nodes: m.nodes, edges: m.edges,
      labels: [
        { id: "ta", x: 230, y: 22, text: "(a) s(root) = 3：最右路徑 2 → 3 → 4", cls: "title" },
        { id: "ba", x: 230, y: 336, text: "上面 3 層（藍色＋綠色）一定全滿 → n ≥ 2³ − 1 = 7", cls: "ok" },
        { id: "tb", x: 580, y: 22, text: "(b) 左邊可以很長", cls: "title" },
        { id: "bb", x: 580, y: 336, text: "高度 4，最右路徑只有 1", cls: "warn" },
      ],
    };
  });

  figure("leftist-tree-meld-example", () => {
    const A = mk([2, [7, 11, 9], [5, 8]]), B = mk([3, [6, 10], 4]);
    const R = mk([2, [7, 11, 9], [3, [6, 10], [4, [5, 8]]]]);
    const stA = {}; [A, A.r].forEach((n) => (stA[n.id] = "compare"));
    const stB = {}; [B, B.r].forEach((n) => (stB[n.id] = "compare"));
    const stR = {}; [R, R.r, R.r.r].forEach((n) => (stR[n.id] = "found")); stR[R.r.r.id] = "active";
    const a = drawTree(A, { x0: 60, sp: 40, top: 70, lg: 48, st: stA, sub: sOnly, pre: "a" });
    const b = drawTree(B, { x0: 380, sp: 40, top: 70, lg: 48, st: stB, sub: sOnly, pre: "b" });
    const r = drawTree(R, { x0: 140, sp: 40, top: 280, lg: 48, st: stR, sub: sOnly, pre: "r" });
    const m = merge(a, b, r);
    return {
      width: 640, height: 530, nodes: m.nodes, edges: m.edges,
      labels: [
        { id: "ta", x: 160, y: 24, text: "A（藍色 = 最右路徑 2 → 5）", cls: "title" },
        { id: "tb", x: 440, y: 24, text: "B（最右路徑 3 → 4）", cls: "title" },
        { id: "tr", x: 320, y: 232, text: "meld(A, B)：結果的最右路徑 2 → 3 → 4（綠色），4 交換過左右", cls: "title" },
      ],
    };
  });

  figure("leftist-tree-hblt-vs-wblt", () => {
    const sw = (n) => `s=${n.s} w=${n.w}`;
    const A = mk([1, [2, 3, 4], [5, [6, [7, [8]]]]]);
    const B = mk([1, [5, [6, [7, [8]]]], [2, 3, 4]]);
    const stA = {}; stA[A.id] = "removed"; stA[A.l.id] = "compare"; stA[A.r.id] = "compare";
    const stB = {}; stB[B.id] = "removed"; stB[B.l.id] = "compare"; stB[B.r.id] = "compare";
    const a = drawTree(A, { x0: 30, sp: 46, top: 70, lg: 50, st: stA, sub: sw, pre: "a" });
    const b = drawTree(B, { x0: 400, sp: 46, top: 70, lg: 50, st: stB, sub: sw, pre: "b" });
    const m = merge(a, b);
    return {
      width: 760, height: 340, nodes: m.nodes, edges: m.edges,
      labels: [
        { id: "ta", x: 190, y: 22, text: "(a) 是 HBLT，不是 WBLT", cls: "title" },
        { id: "ba", x: 190, y: 316, text: "根：s 2 ≥ 1 可以；w 3 < 4 不行", cls: "warn" },
        { id: "tb", x: 560, y: 22, text: "(b) 是 WBLT，不是 HBLT", cls: "title" },
        { id: "bb", x: 560, y: 316, text: "根：w 4 ≥ 3 可以；s 1 < 2 不行", cls: "warn" },
      ],
    };
  });

  // ---------- 互動動畫 ----------
  const MODES = [
    { key: "min", name: "min HBLT", better: (x, y) => x < y, cmp: "&lt;", word: "小", del: "delete-min" },
    { key: "max", name: "max HBLT", better: (x, y) => x > y, cmp: "&gt;", word: "大", del: "delete-max" },
    { key: "wb", name: "min WBLT", better: (x, y) => x < y, cmp: "&lt;", word: "小", del: "delete-min", wb: true },
  ];
  const W = 760, H = 450, TOP = 96, LG = 46, MAXN = 15, MAXH = 8;

  register("leftist-tree", function (root) {
    const player = new Player(root, {
      title: "Leftist Tree 左傾樹",
      width: W, height: H, wide: true, code: CODE.minIns,
      legend: [["compare", "比較中"], ["active", "這一層的根／交換"], ["visited", "遞迴中（s 待更新）"], ["new", "新節點"], ["found", "完成／最右路徑"], ["removed", "被取出"]],
    });

    let mode = MODES[0], uid = 0;
    let tree = null;                          // 目前的樹（不在 meld 中時）
    // meld 進行中的畫面狀態
    const M = { on: false, main: null, X: null, Y: null, stack: [], note: "" };
    const newNode = (k) => ({ id: "n" + uid++, k, l: null, r: null, s: 1, w: 1 });
    const val = (t) => (mode.wb ? wv(t) : sv(t));
    const vname = () => (mode.wb ? "w" : "s");
    const nm = (t) => (t ? `${t.k} 樹` : "NULL");

    function codeFor(op) {
      if (mode.key === "min") return op === "del" ? CODE.minDel : op === "meld" ? CODE.min : CODE.minIns;
      return CODE[mode.key];
    }
    let code = CODE.minIns;
    const ln = (...subs) => { for (const s of subs) { const i = code.findIndex((l) => l.includes(s)); if (i >= 0) return i + 1; } return null; };
    const L = {
      nullA: () => ln("if (a == NULL)"), nullB: () => ln("if (b == NULL)"),
      cmp: () => ln("if (b->key"), swapAB: () => ln("a = b; b = t;"),
      rec: () => ln("a->right = "), chk: () => ln("(a->left) <"), swapLR: () => ln("a->left = a->right;"),
      upd: () => ln("a->s = ", "a->w = "), ret: () => ln("return a;"),
      ins: () => ln("*root = meld(*root"), delGet: () => ln("int key = old->key;"), delMeld: () => ln("*root = meld(old->left"), delEmpty: () => ln("if (old == NULL)"),
    };

    // ---------- 畫面 ----------
    function frame(caption, line, opt = {}) {
      const st = opt.st || {};
      const pending = new Set(M.stack.map((n) => n.id));
      const sub = (n) => (pending.has(n.id) ? vname() + "=?" : vname() + "=" + val(n));
      const est = (p, c) => (pending.has(p.id) && pending.has(c.id) ? "visited" : st[p.id] === "found" && st[c.id] === "found" ? "found" : "default");
      const regions = [];
      if (M.on) {
        regions.push({ t: M.main, tag: "結果" });
        if (M.X || M.Y) {                     // 回溯階段 a、b 都用完了，只畫結果
          regions.push({ t: M.X, tag: "a" });
          regions.push({ t: M.Y, tag: "b" });
        }
      } else regions.push({ t: tree, tag: "" });
      const slots = regions.map((g) => Math.max(g.t ? inorder(g.t).length : 2, 1));
      const total = slots.reduce((a, b) => a + b, 0) + (regions.length - 1);
      const sp = Math.min(50, (W - 40) / total);
      const r = sp >= 44 ? 18 : 16;
      let x = (W - total * sp) / 2 + sp / 2;
      const nodes = [], edges = [], labels = [];
      const stFull = {};
      M.stack.forEach((n) => (stFull[n.id] = "visited"));
      Object.assign(stFull, st);
      regions.forEach((g, i) => {
        const cx = x + (slots[i] - 1) * sp / 2;
        if (g.t) {
          const d = drawTree(g.t, { x0: x, sp, top: TOP, lg: LG, r, st: stFull, sub, est });
          nodes.push(...d.nodes); edges.push(...d.edges);
        } else if (M.on) labels.push({ id: "null" + i, x: cx, y: TOP, text: "NULL" });
        if (g.tag) labels.push({ id: "tag" + i, x: cx, y: 46, text: g.tag, cls: "strong" });
        x += (slots[i] + 1) * sp;
      });
      if (!M.on && !tree) labels.push({ id: "empty", x: W / 2, y: 180, text: "（空的樹）" });
      const note = opt.note != null ? opt.note : M.note;
      if (note) labels.push({ id: "note", x: W - 16, y: 16, text: note, anchor: "end" });
      labels.push({ id: "mode", x: 16, y: 16, text: mode.name, anchor: "start", cls: "title" });
      return { nodes, edges, labels, caption, line };
    }

    // 結果的空位放進 t
    function fill(t) {
      const p = M.stack[M.stack.length - 1];
      if (p) p.r = t; else M.main = t;
    }

    // 逐步 meld(a, b)，回傳合併後的根
    function meldSteps(r, a, b) {
      M.X = a; M.Y = b;
      const call = `meld(${nm(a)}, ${nm(b)})`;
      if (!a || !b) {
        const other = a || b;
        const which = a ? "b" : "a";
        r.push(frame(`${call}：${which} 是空的，直接回傳另一棵（${other ? nm(other) : "NULL"}），接到結果的空位上。`, a ? L.nullB() : L.nullA(), { st: other ? { [other.id]: "compare" } : {} }));
        fill(other); M.X = M.Y = null;
        return other;
      }
      const swap = mode.better(b.k, a.k);
      if (swap) {
        r.push(frame(`${call}：比較兩個根，${b.k} ${mode.cmp} ${a.k}，b 的根比較${mode.word}，它才有資格當這一層的根。`, L.cmp(), { st: { [a.id]: "compare", [b.id]: "compare" } }));
        [a, b] = [b, a]; M.X = a; M.Y = b;
        r.push(frame(`交換 a、b：讓 a 一律指向根比較${mode.word}的那棵（${a.k} 樹）。`, L.swapAB(), { st: { [a.id]: "active", [b.id]: "compare" } }));
      } else {
        r.push(frame(`${call}：比較兩個根，${a.k} ${mode.key === "max" ? "≥" : "≤"} ${b.k}，a 的根就是這一層的根，不用交換 a、b。`, L.cmp(), { st: { [a.id]: "active", [b.id]: "compare" } }));
      }
      const sub = a.r;
      fill(a); a.r = HOLE; M.stack.push(a); M.X = sub; M.Y = b;
      r.push(frame(`${a.k} 當根，<b>左子樹原封不動</b>；把它的右子樹（${nm(sub)}）和 b（${nm(b)}）遞迴 meld，結果接回 ${a.k} 的右邊（虛線的「?」）。`, L.rec(), { st: { [a.id]: "active" } }));
      meldSteps(r, sub, b);
      M.stack.pop();
      M.X = M.Y = null;
      const vl = val(a.l), vr = val(a.r), v = vname();
      const ids = { [a.id]: "active" };
      if (a.l) ids[a.l.id] = "compare";
      if (a.r) ids[a.r.id] = "compare";
      if (vl < vr) {
        r.push(frame(`回到 ${a.k}：右邊合併完成。檢查 ${v}(左) = ${vl}、${v}(右) = ${vr}，${vl} &lt; ${vr}，右邊${mode.wb ? "比較重" : "比較長"}，違反 leftist 性質。`, L.chk(), { st: ids }));
        [a.l, a.r] = [a.r, a.l];
        a.s = sv(a.r) + 1; a.w = wv(a.l) + wv(a.r) + 1;
        r.push(frame(`<b>交換 ${a.k} 的左右子樹</b>，讓${mode.wb ? "比較輕" : "比較短"}的那邊回到右邊；更新 ${v}(${a.k}) = ${mode.wb ? "w(左) + w(右) + 1" : "s(右) + 1"} = ${val(a)}，回傳 ${a.k}。`, [L.swapLR(), L.upd()], { st: { [a.id]: "found" } }));
      } else {
        a.s = sv(a.r) + 1; a.w = wv(a.l) + wv(a.r) + 1;
        r.push(frame(`回到 ${a.k}：右邊合併完成。${v}(左) = ${vl} ≥ ${v}(右) = ${vr}，leftist 性質成立，<b>不用交換</b>；更新 ${v}(${a.k}) = ${mode.wb ? "w(左) + w(右) + 1" : "s(右) + 1"} = ${val(a)}，回傳 ${a.k}。`, [L.chk(), L.upd()], { st: { [a.id]: "found" } }));
      }
      return a;
    }

    // 不畫動畫的 meld（建樹與事先檢查用），swaps 記錄交換過的鍵值
    function meldQuiet(a, b, swaps) {
      if (!a) return b;
      if (!b) return a;
      if (mode.better(b.k, a.k)) [a, b] = [b, a];
      a.r = meldQuiet(a.r, b, swaps);
      if (val(a.l) < val(a.r)) { [a.l, a.r] = [a.r, a.l]; if (swaps) swaps.push(a.k); }
      a.s = sv(a.r) + 1; a.w = wv(a.l) + wv(a.r) + 1;
      return a;
    }
    const clone = (t) => (t ? Object.assign({}, t, { l: clone(t.l), r: clone(t.r) }) : null);
    const rightPath = (t) => { const p = []; for (let x = t; x; x = x.r) p.push(x); return p; };
    const pathStates = (t) => { const s = {}; rightPath(t).forEach((n) => (s[n.id] = "found")); return s; };
    const fromSeq = (vs) => { let t = null; vs.forEach((k) => (t = meldQuiet(t, newNode(k)))); return t; };

    function tooBig(t, what) {
      if (size(t) > MAXN) return `${what}超過 ${MAXN} 個節點，畫面放不下。`;
      if (height(t) > MAXH) return `${what}高度會到 ${height(t)} 層（例如一直插入越來越${mode.word}的數會長成一條往左的鏈），畫面最多 ${MAXH} 層。`;
      return null;
    }
    const msg = (text) => { M.on = false; fit(height(tree)); return [frame(`${iconHTML("alert")} ${text}`, null, { note: "" })]; };
    // 依這次操作中最高的樹調整畫面高度，避免下方留一大片空白
    const fit = (h) => player.resize(W, Math.max(250, TOP + (Math.max(h, 1) - 1) * LG + 56));
    function finish(r, head) {
      M.on = false; M.X = M.Y = null; M.stack = [];
      tree = M.main;
      if (!tree) { r.push(frame(`${head}樹變成空的。`, null, { note: "" })); return; }
      const p = rightPath(tree).map((n) => n.k);
      r.push(frame(`${head}最右路徑 ${p.join(" → ") || "（空）"} 共 ${p.length} 個節點${mode.wb ? "" : " = s(root)"}，n = ${size(tree)} 時一定 ≤ log₂(n + 1) ≈ ${Math.log2(size(tree) + 1).toFixed(2)}；meld 只走這種右路徑，所以是 O(log n)。`, null, { st: pathStates(tree), note: "" }));
    }

    // ---------- 操作 ----------
    function doMeld(A, B) {
      code = codeFor("meld"); player.setCode(code);
      const test = meldQuiet(clone(A), clone(B));
      const bad = tooBig(A, "第一棵樹") || tooBig(B, "第二棵樹") || tooBig(test, "合併後的樹");
      if (bad) return msg(bad);
      fit(Math.max(height(A), height(B), height(test)));
      const r = new Recorder();
      M.on = true; M.main = HOLE; M.stack = []; M.X = A; M.Y = B; M.note = `meld：a 有 ${size(A)} 個、b 有 ${size(B)} 個節點`;
      r.push(frame(`meld 兩棵 ${mode.name}：結果的根還沒決定（「?」）。接下來每一層只比較兩個根，再沿著<b>右路徑</b>往下遞迴。`, null, { st: Object.assign(pathStates(A), pathStates(B)) }));
      meldSteps(r, A, B);
      finish(r, "合併完成。");
      return r.frames;
    }

    function doInsert(k) {
      code = codeFor("ins"); player.setCode(code);
      const node = newNode(k);
      const test = meldQuiet(clone(tree), clone(node));
      const bad = tooBig(test, "插入後的樹");
      if (bad) return msg(bad);
      fit(Math.max(height(tree), height(test)));
      const r = new Recorder();
      M.on = true; M.main = HOLE; M.stack = []; M.X = tree; M.Y = node; M.note = `insert(${k})`;
      r.push(frame(`insert(${k})：把 ${k} 當成一棵只有一個節點的樹（${vname()} = 1），和原本的樹 meld。`, mode.key === "min" ? L.ins() : null, { st: { [node.id]: "new" } }));
      meldSteps(r, tree, node);
      finish(r, `${k} 插入完成。`);
      return r.frames;
    }

    function doDelete() {
      code = codeFor("del"); player.setCode(code);
      if (!tree) return msg(`樹是空的，沒有東西可以 ${mode.del}。`);
      const test = meldQuiet(clone(tree.l), clone(tree.r));
      const bad = tooBig(test, "刪除後的樹");
      if (bad) return msg(bad);
      fit(Math.max(height(tree), height(test)));
      const r = new Recorder(), top = tree;
      r.push(frame(`${mode.del}：最${mode.word}值一定在根，取出 <b>${top.k}</b>。`, mode.key === "min" ? L.delGet() : null, { st: { [top.id]: "removed" } }));
      M.on = true; M.main = HOLE; M.stack = []; M.X = top.l; M.Y = top.r; M.note = `已取出 ${top.k}`;
      r.push(frame(`拿掉根之後剩下左、右兩棵子樹，它們各自都還是 leftist tree，把它們 meld 起來就是新的樹。`, mode.key === "min" ? L.delMeld() : null));
      meldSteps(r, top.l, top.r);
      finish(r, `${mode.del} 完成，回傳 ${top.k}。`);
      return r.frames;
    }

    function doBuild(vs) {
      code = codeFor("ins"); player.setCode(code);
      const test = fromSeq(vs);
      const bad = tooBig(test, "建出來的樹");
      if (bad) return msg(bad);
      fit(height(test));
      const r = new Recorder();
      M.on = false; tree = null;
      r.push(frame(`從空樹開始，依序 insert ${vs.length} 個數：${esc(vs.join(", "))}。每一步都是 meld(原樹, 新節點)，下面每一格是插入後的結果。`, null, { note: "" }));
      vs.forEach((k, i) => {
        const node = newNode(k), swaps = [];
        tree = meldQuiet(tree, node, swaps);
        const st = { [node.id]: "new" };
        const swapped = swaps.length ? `回溯時在 ${swaps.join("、")} 交換了左右子樹` : "回溯時都不用交換左右";
        r.push(frame(`第 ${i + 1} 個：insert(${k})，${swapped}。目前 s(root) = ${sv(tree)}${mode.wb ? `、w(root) = ${wv(tree)}` : ""}。`, L.ins(), { st, note: `已插入 ${i + 1} / ${vs.length}` }));
      });
      const p = rightPath(tree).map((n) => n.k);
      r.push(frame(`建好了，共 ${size(tree)} 個節點、高度 ${height(tree)}；最右路徑 ${p.join(" → ")} 只有 ${p.length} 個節點。逐一 insert 總共 O(n log n)。`, null, { st: pathStates(tree), note: "" }));
      return r.frames;
    }

    // ---------- 輸入 ----------
    function parseList(text, what) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return `${what}是空的，請輸入數字（用空白或逗號分隔）。`;
      const vs = toks.map(Number);
      if (vs.some((v) => !Number.isInteger(v) || v < 0 || v > 99)) return `${what}只能有 0～99 的整數。`;
      if (vs.length > MAXN) return `${what}最多 ${MAXN} 個數字，畫面才放得下。`;
      return vs;
    }
    const input = ui.input(player, { placeholder: "例：7 11 9 | 6 3", value: "", width: 190 });
    const flash = () => { input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700); };
    const fail = (t) => { flash(); player.load(msg(t), { autoplay: false }); };

    ui.button(player, "insert", () => {
      const v = ui.int(input, { min: 0, max: 99 });
      if (v === null) return player.load(msg("insert 請輸入一個 0～99 的整數；一串數字請按「依序 insert」，兩棵樹請按「meld」。"), { autoplay: false });
      player.load(doInsert(v));
    });
    const delBtn = ui.button(player, "delete-min", () => player.load(doDelete()));
    const runMeld = () => {
      const parts = input.value.split("|");
      if (parts.length !== 2) return fail("meld 要輸入兩串數字，中間用「|」隔開，例如 7 11 9 2 5 8 | 6 10 3 4（各自依序 insert 建成一棵樹再合併）。");
      const a = parseList(parts[0], "第一棵樹"), b = parseList(parts[1], "第二棵樹");
      if (typeof a === "string") return fail(a);
      if (typeof b === "string") return fail(b);
      player.load(doMeld(fromSeq(a), fromSeq(b)));
    };
    ui.button(player, "meld", runMeld);
    const runBuild = () => {
      if (input.value.includes("|")) return fail("「依序 insert」只要一串數字；有「|」的兩串請按 meld。");
      const vs = parseList(input.value, "數列");
      if (typeof vs === "string") return fail(vs);
      player.load(doBuild(vs));
    };
    ui.button(player, "依序 insert", runBuild, "ghost");
    ui.button(player, "例子：meld", () => { input.value = "7 11 9 2 5 8 | 6 10 3 4"; runMeld(); }, "ghost");
    ui.button(player, "考古題：依序 insert", () => { input.value = "10 20 30 40 50 60 70 5 4 15 16"; runBuild(); }, "ghost");
    const modeBtn = ui.button(player, "切換：" + MODES[1].name, () => {
      mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
      modeBtn.textContent = "切換：" + MODES[(MODES.indexOf(mode) + 1) % MODES.length].name;
      delBtn.textContent = mode.del;
      demo(true);
    }, "ghost");
    ui.button(player, "清空", () => { tree = null; M.on = false; fit(0); player.load([frame("樹已清空。可以輸入數字按 insert，或輸入一串數字按「依序 insert」。", null, { note: "" })], { autoplay: false }); }, "ghost");
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") (input.value.includes("|") ? runMeld : () => player.toolbar.querySelector(".vop").click())(); });

    // 初始：頁面上的例子 meld(A, B)，按播放開始
    function demo(changed) {
      input.value = "7 11 9 2 5 8 | 6 10 3 4";
      const f = doMeld(fromSeq([7, 11, 9, 2, 5, 8]), fromSeq([6, 10, 3, 4]));
      f[0].caption = iconHTML("play") + (changed ? ` 已切換成 <b>${mode.name}</b>。` : "") + " 按播放看 meld 的示範；也可以輸入自己的數字，或接著按 insert、" + mode.del + "。<br>" + f[0].caption;
      player.load(f, { autoplay: false });
    }
    demo(false);
  });
})();
