/* =====================================================================
   Sorting Summary and Lower Bound（排序總整理與下界）主題的視覺化
   - sorting-decision-tree : 輸入 3～4 個互不相同的數，切換 insertion sort / merge sort，
                             畫出完整決策樹，逐步高亮實際走的路徑，標出樹高與 ⌈log₂ n!⌉
   - sorting-chooser       : 勾選情境（需要穩定、記憶體有限、幾乎排好…），
                             列出每種排序是推薦、可用還是排除，並寫出原因
   - 靜態圖：sorting-summary-leaves、sorting-summary-stability、sorting-summary-multikey
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build_viz.py 從 code/data-structures/sorting-summary.c 抽出 */
  const SRC = {
    "insertionSort": [
      "void insertionSort(int a[], int n) {",
      "  for (int i = 1; i < n; i++) {",
      "    int key = a[i], j = i - 1;",
      "    while (j >= 0 && less(key, a[j])) {        /* 決策樹節點：key < a[j] ? */",
      "      a[j + 1] = a[j];                         /* 是：a[j] 往右挪，繼續往左比 */",
      "      j--;",
      "    }",
      "    a[j + 1] = key;                            /* 否：key 放在 a[j] 後面 */",
      "  }",
      "}"
    ],
    "merge": [
      "void merge(int a[], int tmp[], int lo, int mid, int hi) {",
      "  int i = lo, j = mid + 1, k = lo;",
      "  while (i <= mid && j <= hi) {",
      "    if (less(a[j], a[i])) tmp[k++] = a[j++];   /* 決策樹節點：a[j] < a[i] ? */",
      "    else tmp[k++] = a[i++];                    /* 相等時取左邊的：保持穩定 */",
      "  }",
      "  while (i <= mid) tmp[k++] = a[i++];          /* 剩下的直接搬，不用再比 */",
      "  while (j <= hi) tmp[k++] = a[j++];",
      "  for (k = lo; k <= hi; k++) a[k] = tmp[k];",
      "}"
    ],
    "mergeSort": [
      "void mergeSort(int a[], int tmp[], int lo, int hi) {",
      "  if (lo >= hi) return;",
      "  int mid = (lo + hi) / 2;",
      "  mergeSort(a, tmp, lo, mid);",
      "  mergeSort(a, tmp, mid + 1, hi);",
      "  merge(a, tmp, lo, mid, hi);",
      "}"
    ]
  };
  /* CODE-END */

  const CODE = {
    insertion: SRC.insertionSort,
    merge: SRC.merge.concat([""], SRC.mergeSort),
  };
  const NAME = { insertion: "Insertion sort", merge: "Merge sort" };
  const SUBS = "₀₁₂₃₄₅₆₇₈₉";
  const aSub = (id) => "a" + SUBS[id + 1];          // id 從 0 開始，顯示成 a₁、a₂…

  /* ---------- 兩種比較排序：每次比較呼叫 hook，回傳排好的「元素編號」順序 ---------- */
  // vals[id] 是第 id 個元素的值；less(x, y) 對應 C 程式的 less()
  function runInsertion(vals, hook) {
    const a = vals.map((_, k) => k);
    for (let i = 1; i < a.length; i++) {
      const key = a[i];
      let j = i - 1;
      while (j >= 0) {
        const res = vals[key] < vals[a[j]];
        hook({ x: key, y: a[j], res, arr: a.slice(), keyPos: j + 1, i, j });
        if (!res) break;
        a[j + 1] = a[j];
        a[j] = key;                                    // 顯示用：key 跟著往左一格（等同挪動後再放回）
        j--;
      }
    }
    return a;
  }
  function runMerge(vals, hook) {
    const a = vals.map((_, k) => k), tmp = a.slice();
    function merge(lo, mid, hi) {
      let i = lo, j = mid + 1, k = lo;
      while (i <= mid && j <= hi) {
        const res = vals[a[j]] < vals[a[i]];
        hook({ x: a[j], y: a[i], res, arr: a.slice(), out: tmp.slice(lo, k), lo, mid, hi });
        if (res) tmp[k++] = a[j++]; else tmp[k++] = a[i++];
      }
      while (i <= mid) tmp[k++] = a[i++];
      while (j <= hi) tmp[k++] = a[j++];
      for (k = lo; k <= hi; k++) a[k] = tmp[k];
    }
    function sort(lo, hi) {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      sort(lo, mid); sort(mid + 1, hi); merge(lo, mid, hi);
    }
    sort(0, a.length - 1);
    return a;
  }
  const RUN = { insertion: runInsertion, merge: runMerge };

  function perms(n) {
    const out = [];
    (function rec(p, used) {
      if (p.length === n) { out.push(p.slice()); return; }
      for (let v = 0; v < n; v++) if (!used[v]) { used[v] = true; p.push(v); rec(p, used); p.pop(); used[v] = false; }
    })([], []);
    return out;
  }

  // 枚舉 n! 種大小關係，把每次比較的結果串成一棵 trie，就是這個演算法的決策樹
  function buildTree(algo, n) {
    const root = { path: "" };
    for (const p of perms(n)) {
      let node = root;
      const order = RUN[algo](p, (ev) => {
        if (node.x === undefined) { node.x = ev.x; node.y = ev.y; }
        const side = ev.res ? "L" : "R";
        if (!node[side]) node[side] = { path: node.path + side };
        node = node[side];
      });
      node.leaf = order;
    }
    // 版面：由下往上合併左右子樹的輪廓（每一層最左、最右的位置），
    // 兩棵子樹在每一層都至少隔 GAP，讓淺的葉子不必獨占一整欄，樹才不會太寬
    const LW = n === 3 ? 92 : 38, IW = n === 3 ? 62 : 34, GAP = n === 3 ? 14 : 4;
    let height = 0, leaves = 0;
    function lay(nd, d) {
      nd.depth = d;
      height = Math.max(height, d);
      if (nd.leaf) { leaves++; return { L: [-LW / 2], R: [LW / 2] }; }
      const a = nd.L && lay(nd.L, d + 1), b = nd.R && lay(nd.R, d + 1);
      const own = { L: [-IW / 2], R: [IW / 2] };
      if (a && b) {
        let shift = IW;
        for (let k = 0; k < Math.min(a.R.length, b.L.length); k++) shift = Math.max(shift, a.R[k] - b.L[k] + GAP);
        nd.L.dx = -shift / 2; nd.R.dx = shift / 2;
      } else (a ? nd.L : nd.R).dx = 0;
      for (const [c, cc] of [[nd.L, a], [nd.R, b]]) {
        if (!c) continue;
        cc.L.forEach((v, k) => { own.L[k + 1] = Math.min(own.L[k + 1] ?? Infinity, v + c.dx); });
        cc.R.forEach((v, k) => { own.R[k + 1] = Math.max(own.R[k + 1] ?? -Infinity, v + c.dx); });
      }
      return own;
    }
    const ct = lay(root, 0);
    (function place(nd, x) { nd.ox = x; [nd.L, nd.R].forEach((c) => c && place(c, x + c.dx)); })(root, 0);
    const minX = Math.min(...ct.L), maxX = Math.max(...ct.R);
    return { root, height, leaves, minX, span: maxX - minX };
  }
  const TREES = {};
  const treeOf = (algo, n) => TREES[algo + n] || (TREES[algo + n] = buildTree(algo, n));

  function log2fact(n) { let s = 0; for (let k = 2; k <= n; k++) s += Math.log2(k); return s; }
  const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));

  /* =====================================================================
     動畫一：決策樹
     ===================================================================== */
  register("sorting-decision-tree", function (root) {
    let algo = "insertion";
    const player = new Player(root, {
      title: "Decision Tree 比較排序的決策樹",
      width: 680, height: 400, code: CODE.insertion, wide: true,
      legend: [["compare", "目前這次比較"], ["visited", "已走過的路徑"], ["found", "到達的葉子（排好的順序）"], ["active", "最深的葉子（樹高）"]],
    });
    const ln = (s) => CODE[algo].findIndex((l) => l.includes(s)) + 1;

    function geometry(n, t) {
      const W = Math.max(680, Math.ceil(t.span) + 40);
      const top = 150, gap = n === 3 ? 62 : 50;
      return { W, H: top + t.height * gap + 46, X: (nd) => (W - t.span) / 2 - t.minX + nd.ox, Y: (d) => top + d * gap };
    }

    // 組一個 frame：tree 全畫，path 是目前走到的節點 path 字串陣列
    function frame(ctx, caption, line, opt = {}) {
      const { n, t, g, vals } = ctx;
      const nodes = [], edges = [], labels = [];
      const onPath = new Set(opt.path || []);
      (function walk(nd) {
        const id = "t" + nd.path;
        let s = "default";
        if (nd.leaf) {
          const deep = opt.deepest && nd.depth === t.height;
          s = nd.path === opt.reached ? "found" : deep ? "active" : onPath.has(nd.path) ? "visited" : "default";
          const text = n === 3 ? nd.leaf.map(aSub).join("<") : nd.leaf.map((k) => k + 1).join("");
          nodes.push({ id, label: text, shape: "box", x: g.X(nd), y: g.Y(nd.depth), w: n === 3 ? 92 : 38, h: 28, state: s });
          return;
        }
        if (nd.path === opt.cur) s = "compare";
        else if (onPath.has(nd.path)) s = "visited";
        const text = n === 3 ? aSub(nd.x) + ":" + aSub(nd.y) : (nd.x + 1) + ":" + (nd.y + 1);
        nodes.push({ id, label: text, shape: "box", x: g.X(nd), y: g.Y(nd.depth), w: n === 3 ? 62 : 34, h: 28, state: s });
        for (const side of ["L", "R"]) {
          const c = nd[side];
          if (!c) continue;
          const es = onPath.has(c.path) || c.path === opt.reached ? "visited" : "default";
          edges.push({ from: id, to: "t" + c.path, state: es });
          if (n === 3) {
            const mx = (g.X(nd) + g.X(c)) / 2, my = (g.Y(nd.depth) + g.Y(c.depth)) / 2;
            labels.push({ id: "e" + c.path, x: mx + (side === "L" ? -14 : 14), y: my - 4, text: side === "L" ? "<" : ">" });
          }
        }
        (["L", "R"]).forEach((sd) => nd[sd] && walk(nd[sd]));
      })(t.root);

      // 上方：目前陣列（顯示元素編號與值）
      const arr = opt.arr || vals.map((_, k) => k);
      const hl = opt.hl || {};
      labels.push({ id: "arrT", x: 24, y: 24, text: opt.arrTitle || "目前陣列", anchor: "start", cls: "strong" });
      arr.forEach((id, k) => {
        nodes.push({ id: "v" + id, label: String(vals[id]), sub: aSub(id), shape: "box", x: 50 + k * 56, y: 62, w: 44, h: 34, state: hl[id] || "default" });
      });
      // 右上：樹的數字
      const lb = log2fact(n), R = g.W - 20;
      labels.push({ id: "i1", x: R, y: 24, anchor: "end", text: `葉子數 = ${n}! = ${fact(n)} 種大小順序` });
      labels.push({ id: "i2", x: R, y: 48, anchor: "end", cls: "strong", text: `樹高 = 最壞比較次數 = ${t.height}` });
      labels.push({ id: "i3", x: R, y: 72, anchor: "end", text: `下界 ⌈log₂ ${n}!⌉ = ⌈${lb.toFixed(3)}⌉ = ${Math.ceil(lb - 1e-9)}` });
      labels.push({ id: "i4", x: R, y: 96, anchor: "end", text: opt.count != null ? `這組輸入比較了 ${opt.count} 次` : "節點 i:j：問 aᵢ < aⱼ？" });
      labels.push({ id: "i5", x: 24, y: 120, anchor: "start", text: "左分支：成立（<）　右分支：不成立（>）" + (n === 4 ? "　葉子 2431 表示 a₂<a₄<a₃<a₁" : "") });
      return { nodes, edges, labels, caption, line };
    }

    function run(vals) {
      const n = vals.length, t = treeOf(algo, n), g = geometry(n, t);
      player.resize(g.W, g.H);
      const ctx = { n, t, g, vals };
      const r = new Recorder();
      const lb = Math.ceil(log2fact(n) - 1e-9);
      r.push(frame(ctx, `${NAME[algo]} 排 ${n} 個元素的完整決策樹：每個內部節點是一次比較，每片葉子是一種排好的順序，共 ${t.leaves} 片 = ${n}!。接著照輸入 ${esc(vals.join(", "))} 的大小關係，從根往下走。`, null));
      const evs = [];
      RUN[algo](vals, (ev) => evs.push(ev));
      let node = t.root;
      const path = [];
      evs.forEach((ev, k) => {
        const X = aSub(ev.x), Y = aSub(ev.y), vx = vals[ev.x], vy = vals[ev.y];
        const hl = { [ev.x]: "compare", [ev.y]: "compare" };
        let why;
        if (algo === "insertion") {
          why = ev.res
            ? `key = ${X}（${vx}）&lt; a[j] = ${Y}（${vy}）成立 → 走<b>左</b>邊：${Y} 往右挪，key 繼續往左比`
            : `key = ${X}（${vx}）&lt; a[j] = ${Y}（${vy}）不成立 → 走<b>右</b>邊：key 就放在 ${Y} 後面`;
        } else {
          why = ev.res
            ? `合併 [${ev.lo}..${ev.mid}] 與 [${ev.mid + 1}..${ev.hi}]：右段的 ${X}（${vx}）&lt; 左段的 ${Y}（${vy}）成立 → 走<b>左</b>邊，先輸出 ${X}`
            : `合併 [${ev.lo}..${ev.mid}] 與 [${ev.mid + 1}..${ev.hi}]：右段的 ${X}（${vx}）&lt; 左段的 ${Y}（${vy}）不成立 → 走<b>右</b>邊，先輸出 ${Y}`;
        }
        r.push(frame(ctx, `第 ${k + 1} 次比較（節點 ${X}:${Y}）：${why}。`,
          algo === "insertion" ? ln("less(key, a[j])") : ln("less(a[j], a[i])"),
          { path: path.slice(), cur: node.path, arr: ev.arr, hl, count: k }));
        path.push(node.path);
        node = ev.res ? node.L : node.R;
      });
      const order = node.leaf;
      const sorted = order.map((id) => `${aSub(id)}（${vals[id]}）`).join(" &lt; ");
      const fin = order.reduce((o, id) => Object.assign(o, { [id]: "found" }), {});
      r.push(frame(ctx, `到達葉子：${sorted}。這組輸入走了 ${evs.length} 層，也就是比較 ${evs.length} 次。`,
        algo === "insertion" ? ln("a[j + 1] = key;") : ln("a[k] = tmp[k];"),
        { path, reached: node.path, arr: order, hl: fin, count: evs.length, arrTitle: "排好的陣列" }));
      const deepCnt = (function cnt(nd) { return nd.leaf ? (nd.depth === t.height ? 1 : 0) : cnt(nd.L || {}) + cnt(nd.R || {}); })(t.root);
      const cmpTxt = t.height === lb
        ? `剛好等於下界 ⌈log₂ ${n}!⌉ = ${lb}：${NAME[algo]} 在 n = ${n} 時已經是最少比較次數`
        : `比下界 ⌈log₂ ${n}!⌉ = ${lb} 多 ${t.height - lb} 次：這棵樹不夠「平衡」，有些順序要問比較多次`;
      r.push(frame(ctx, `橘色是最深的 ${deepCnt} 片葉子，在第 ${t.height} 層，所以 ${NAME[algo]} 排 ${n} 個元素<b>最壞要比 ${t.height} 次</b>。${cmpTxt}。任何比較排序的樹都至少要有 ${fact(n)} 片葉子，高度不可能低於 ${lb}。`,
        null, { path, reached: node.path, arr: order, hl: fin, count: evs.length, deepest: true, arrTitle: "排好的陣列" }));
      return r.frames;
    }

    function fail(msg) {
      player.resize(680, 160);
      player.load([{ nodes: [], edges: [], labels: [{ id: "err", x: 340, y: 80, text: "請修正輸入後再按「走決策樹」", cls: "warn" }], caption: `${iconHTML("alert")} ${esc(msg)}`, line: null }], { autoplay: false });
    }
    function parse(s) {
      const parts = s.trim().split(/[\s,，]+/).filter(Boolean);
      if (parts.length === 0) return "請輸入 3 或 4 個整數，用空白或逗號分開。";
      const vs = [];
      for (const p of parts) {
        if (!/^-?\d+$/.test(p)) return `「${p}」不是整數。`;
        const v = Number(p);
        if (v < -99 || v > 999) return `${p} 超出範圍，請輸入 -99～999 的整數。`;
        vs.push(v);
      }
      if (vs.length < 3) return `目前只有 ${vs.length} 個數，請輸入 3 或 4 個（n = 2 的決策樹只有一次比較，看不出差別）。`;
      if (vs.length > 4) return `目前有 ${vs.length} 個數。決策樹只畫 n = 3 或 4：n = 5 有 120 片葉子，畫面放不下。`;
      if (new Set(vs).size !== vs.length) return "決策樹假設元素互不相同（每片葉子對應一種嚴格的大小順序），請不要輸入重複的數。";
      return vs;
    }
    function go(autoplay = true) {
      const vs = parse(input.value);
      if (typeof vs === "string") { input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700); fail(vs); return; }
      player.load(run(vs), { autoplay });
    }

    const input = ui.input(player, { placeholder: "例如 8 3 5", value: "8 3 5", width: 130 });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    ui.button(player, "走決策樹", () => go());
    const algoBtn = ui.button(player, "", () => {
      algo = algo === "insertion" ? "merge" : "insertion";
      relabel(); player.setCode(CODE[algo]); go(false);
    }, "ghost");
    function relabel() { algoBtn.textContent = "演算法：" + NAME[algo]; }
    relabel();
    const ex = (s) => () => { input.value = s; go(); };
    ui.button(player, "例：n = 4", ex("40 10 30 20"), "ghost");
    ui.button(player, "例：n = 4 反序", ex("9 7 4 1"), "ghost");
    ui.button(player, "例：已排序", ex("1 2 3 4"), "ghost");
    ui.button(player, "隨機", () => {
      const n = Math.random() < 0.5 ? 3 : 4, pool = [];
      while (pool.length < n) { const v = 1 + Math.floor(Math.random() * 99); if (!pool.includes(v)) pool.push(v); }
      input.value = pool.join(" "); go();
    }, "ghost");

    const demo = run([8, 3, 5]);
    demo[0].caption = iconHTML("play") + " 按播放：用 insertion sort 排 a₁ = 8、a₂ = 3、a₃ = 5，看它在決策樹上走哪一條路。每個方框 i:j 代表一次「aᵢ &lt; aⱼ？」，成立往左、不成立往右；最下面一排是 3! = 6 種可能的結果。可以切換成 merge sort，或輸入 4 個數看更大的樹。";
    player.load(demo, { autoplay: false });
  });

  /* =====================================================================
     動畫二：依情境選排序
     ===================================================================== */
  const ALGOS = [
    { id: "ins", name: "Insertion sort" }, { id: "sel", name: "Selection sort" }, { id: "bub", name: "Bubble sort" },
    { id: "shell", name: "Shell sort" }, { id: "quick", name: "Quick sort" }, { id: "merge", name: "Merge sort" },
    { id: "heap", name: "Heap sort" }, { id: "radix", name: "Radix sort" }, { id: "count", name: "Counting sort" },
  ];
  // 每個情境對每個排序的判斷：good 推薦、bad 排除（附原因），沒寫就是可用
  const CONDS = [
    { id: "stable", label: "需要穩定",
      bad: { sel: "遠距離交換，不穩定", shell: "跨 gap 搬動，不穩定", quick: "partition 遠距離交換", heap: "根和尾端交換，不穩定" },
      good: { merge: "相等取左邊，穩定", ins: "相等不越過，穩定" } },
    { id: "space", label: "記憶體很少",
      bad: { merge: "要 O(n) 暫存陣列", radix: "要 O(n + r) 的 bucket", count: "要 O(n + k) 的計數陣列" },
      good: { heap: "O(1) 額外空間又保證 n log n" } },
    { id: "worst", label: "保證最差 n log n",
      bad: { ins: "最差 O(n²)", sel: "永遠 O(n²)", bub: "最差 O(n²)", shell: "最差依 gap 而定，常見 gap 不到 n log n", quick: "最差 O(n²)" },
      good: { merge: "三種情況都 O(n log n)", heap: "三種情況都 O(n log n)" } },
    { id: "almost", label: "幾乎排好",
      bad: { quick: "取頭尾當 pivot 會退化成 O(n²)", sel: "不管輸入都要 n(n − 1)/2 次比較" },
      good: { ins: "每個元素只移幾格，接近 O(n)", bub: "加旗標，一兩輪沒交換就停" } },
    { id: "small", label: "資料量很小",
      good: { ins: "常數小、程式短，n ≤ 十幾個時最快" } },
    { id: "swap", label: "搬動很昂貴",
      bad: { bub: "最多 n(n − 1)/2 次交換", ins: "最多 n(n − 1)/2 次搬移" },
      good: { sel: "最多 n − 1 次交換，搬動最少" } },
    { id: "list", label: "存在 linked list",
      bad: { heap: "要靠索引找父子，需隨機存取", shell: "要跳 gap 存取，需隨機存取" },
      good: { merge: "只改指標合併，O(1) 額外空間" } },
    { id: "external", label: "資料放不進記憶體",
      bad: { ins: "要隨機存取", sel: "要隨機存取", bub: "要隨機存取", shell: "要隨機存取", quick: "要隨機存取", heap: "要隨機存取", count: "計數陣列要放得進記憶體" },
      good: { merge: "分段排好再循序多路合併" } },
    { id: "int", label: "key 是小範圍整數",
      good: { count: "O(n + k)，不用比較", radix: "O(d(n + r))，不用比較" } },
  ];

  register("sorting-chooser", function (root) {
    const on = new Set(["stable", "worst"]);
    const W = 680, ROW = 36, TOP = 46;
    const player = new Player(root, {
      title: "Sorting Chooser 依情境選排序",
      width: W, height: TOP + ALGOS.length * ROW + 10,
      legend: [["found", "推薦"], ["default", "可用"], ["removed", "排除"], ["muted", "前提不成立"]],
    });

    function verdict(a) {
      const bad = [], good = [];
      for (const c of CONDS) {
        if (!on.has(c.id)) continue;
        if (c.bad && c.bad[a.id]) bad.push(c.bad[a.id]);
        if (c.good && c.good[a.id]) good.push(c.good[a.id]);
      }
      if ((a.id === "radix" || a.id === "count") && !on.has("int")) return { s: "muted", tag: "不適用", why: "要先知道 key 是範圍不大的整數（或固定長度字串）" };
      if (bad.length) return { s: "removed", tag: "排除", why: bad[0] + (bad.length > 1 ? `（另有 ${bad.length - 1} 項不符）` : "") };
      if (good.length) return { s: "found", tag: "推薦", why: good.join("；") };
      return { s: "default", tag: "可用", why: on.size ? "沒有違反條件，但也不是最適合" : "還沒勾選情境" };
    }
    function draw() {
      const nodes = [], labels = [];
      labels.push({ id: "h1", x: 20, y: 22, text: "排序", anchor: "start", cls: "strong" });
      labels.push({ id: "h2", x: 218, y: 22, text: "判斷", cls: "strong" });
      labels.push({ id: "h3", x: 262, y: 22, text: "原因", anchor: "start", cls: "strong" });
      let rec = [];
      ALGOS.forEach((a, k) => {
        const v = verdict(a), y = TOP + k * ROW + ROW / 2 - 4;
        nodes.push({ id: "n" + a.id, label: a.name, shape: "box", x: 95, y, w: 160, h: 28, state: v.s });
        nodes.push({ id: "t" + a.id, label: v.tag, shape: "box", x: 218, y, w: 60, h: 28, state: v.s });
        labels.push({ id: "w" + a.id, x: 262, y, text: v.why, anchor: "start" });
        if (v.s === "found") rec.push(a.name);
      });
      const chosen = CONDS.filter((c) => on.has(c.id)).map((c) => c.label);
      const cap = chosen.length
        ? `目前情境：<b>${chosen.map(esc).join("、")}</b>。${rec.length ? "推薦：" + rec.join("、") + "。" : "沒有一種排序同時滿足全部條件，要放寬其中一個（例如「穩定 + O(1) 空間 + 保證 n log n」在常見排序裡湊不齊）。"}`
        : "還沒勾選情境：點上方的情境按鈕（可以複選），看每種排序被推薦還是被排除。";
      player.load([{ nodes, edges: [], labels, caption: cap, line: null }], { autoplay: false });
    }
    const btns = {};
    CONDS.forEach((c) => {
      btns[c.id] = ui.button(player, c.label, () => {
        if (on.has(c.id)) on.delete(c.id); else on.add(c.id);
        sync(); draw();
      }, "ghost");
    });
    ui.button(player, "清除", () => { on.clear(); sync(); draw(); }, "ghost");
    function sync() { CONDS.forEach((c) => { btns[c.id].className = "vop " + (on.has(c.id) ? "primary" : "ghost"); btns[c.id].setAttribute("aria-pressed", on.has(c.id)); }); }
    sync(); draw();
  });

  /* =====================================================================
     靜態圖
     ===================================================================== */
  // 圖：高度 3 的二元樹最多 8 片葉子，3! = 6 種順序放得下；高度 2 只有 4 片放不下
  figure("sorting-summary-leaves", () => {
    const nodes = [], edges = [], labels = [];
    function tree(prefix, ox, h, used, w) {
      const total = 1 << h;
      const lx = (s) => ox + (s + 0.5) * (w / total);
      (function rec(path, d, s0) {
        const span = 1 << (h - d), id = prefix + path;
        const x = lx(s0 + (span - 1) / 2), y = 60 + d * 52;
        if (d === h) {
          const k = s0, ok = k < used;
          nodes.push({ id, label: ok ? "π" + SUBS[k + 1] : "", shape: "box", x, y, w: 30, h: 26, state: ok ? "found" : "ghost" });
          return;
        }
        nodes.push({ id, label: "", shape: "circle", x, y, r: 9, state: "default" });
        edges.push({ from: id, to: prefix + path + "L" }, { from: id, to: prefix + path + "R" });
        rec(path + "L", d + 1, s0); rec(path + "R", d + 1, s0 + span / 2);
      })("", 0, 0);
    }
    tree("a", 20, 2, 4, 220);
    tree("b", 280, 3, 6, 380);
    labels.push({ id: "la", x: 130, y: 24, text: "高度 2：最多 2² = 4 片葉子", cls: "warn" });
    labels.push({ id: "la2", x: 130, y: 196, text: "6 種順序放不下 → 不夠" });
    labels.push({ id: "lb", x: 470, y: 24, text: "高度 3：最多 2³ = 8 片葉子", cls: "strong" });
    labels.push({ id: "lb2", x: 470, y: 248, text: "6 片放 3! 種順序，2 格空著" });
    return { width: 680, height: 270, nodes, edges, labels };
  });

  // 圖：穩定與不穩定（同分的 5a、5b 順序有沒有保持）
  figure("sorting-summary-stability", () => {
    const nodes = [], labels = [];
    const row = (pre, y, items, title) => {
      labels.push({ id: pre + "t", x: 20, y, text: title, anchor: "start", cls: "strong" });
      items.forEach(([v, tag, s], k) => nodes.push({ id: pre + k, label: String(v), sub: tag, shape: "box", x: 250 + k * 70, y, w: 50, h: 34, state: s }));
    };
    row("o", 40, [[5, "a", "active"], [3, "x", "default"], [5, "b", "compare"], [1, "", "default"], [3, "y", "default"]], "原始順序");
    row("s", 120, [[1, "", "default"], [3, "x", "default"], [3, "y", "default"], [5, "a", "active"], [5, "b", "compare"]], "穩定：5a 仍在 5b 前");
    row("u", 200, [[1, "", "default"], [3, "y", "removed"], [3, "x", "removed"], [5, "b", "removed"], [5, "a", "removed"]], "不穩定：同 key 對調");
    return { width: 640, height: 240, nodes, labels };
  });

  // 圖：多鍵排序兩趟（先分數、再班級）
  figure("sorting-summary-multikey", () => {
    const nodes = [], labels = [];
    const data0 = [["Amy", 2, 85], ["Ben", 1, 90], ["Cat", 2, 92], ["Dan", 1, 85], ["Eve", 2, 90], ["Fay", 1, 92]];
    const byScore = data0.slice().sort((p, q) => q[2] - p[2]);           // JS sort 是穩定的
    const byClass = byScore.slice().sort((p, q) => p[1] - q[1]);
    const cols = [[data0, "原始資料"], [byScore, "① 依分數（高→低）"], [byClass, "② 再依班級（穩定）"]];
    cols.forEach(([list, title], c) => {
      const x = 110 + c * 210;
      labels.push({ id: "h" + c, x, y: 22, text: title, cls: "strong" });
      list.forEach((r, k) => {
        const s = c === 2 ? (r[1] === 1 ? "visited" : "compare") : "default";
        nodes.push({ id: `c${c}${r[0]}`, label: `${r[0]}  ${r[1]}班 ${r[2]}`, shape: "box", x, y: 56 + k * 38, w: 150, h: 30, state: s });
      });
    });
    labels.push({ id: "f", x: 320, y: 290, text: "同一班內仍保持第 ① 趟排好的分數順序：92 → 90 → 85" });
    return { width: 640, height: 306, nodes, labels };
  });
})();
