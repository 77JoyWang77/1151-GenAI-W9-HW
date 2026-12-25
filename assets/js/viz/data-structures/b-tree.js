/* m 路搜尋樹與 B 樹：靜態圖 + 插入／刪除／搜尋逐步動畫 */
(function () {
  const { Player, Recorder, ui, register, figure, esc, iconHTML } = window.DSViz;

  // 以下三段程式碼由 code/data-structures/b-tree.c 原封不動抽出
  const CODE_SEARCH = ["/* 搜尋：每個節點在 key 之間找到該往哪個子樹走 */", "BNode *search(BNode *x, int k, int *pos) {", "    while (x != NULL) {", "        int i = 0;", "        while (i < x->n && k > x->key[i]) i++;", "        if (i < x->n && k == x->key[i]) { *pos = i; return x; }", "        x = x->leaf ? NULL : x->child[i];   /* 走第 i 個子樹 */", "    }", "    return NULL;", "}"];
  const CODE_INSERT = ["/* 把 k 放進 x 的第 i 格，r 是 k 右邊的子節點 */", "void insertAt(BNode *x, int i, int k, BNode *r) {", "    for (int j = x->n; j > i; j--) {", "        x->key[j] = x->key[j - 1];", "        x->child[j + 1] = x->child[j];", "    }", "    x->key[i] = k;", "    x->child[i + 1] = r;", "    x->n++;", "}", "", "/* x 有 M 個 key（溢位）：中間的 key 上推，右半邊搬到新節點 */", "void split(BNode *x, int *up, BNode **right) {", "    int mid = upRight ? M / 2 : (M - 1) / 2;    /* 預設上推第 ⌈M/2⌉ 個 key */", "    BNode *r = newNode(x->leaf);", "    r->n = x->n - mid - 1;", "    for (int j = 0; j < r->n; j++) r->key[j] = x->key[mid + 1 + j];", "    for (int j = 0; j <= r->n; j++) r->child[j] = x->child[mid + 1 + j];", "    *up = x->key[mid];", "    x->n = mid;                                 /* 左半邊留在原節點 */", "    *right = r;", "}", "", "/* 在 x 的子樹插入 k；x 分裂時回傳 1，並傳回上推的 key 與新的右節點 */", "int insertRec(BNode *x, int k, int *up, BNode **right) {", "    int i = 0;", "    while (i < x->n && k > x->key[i]) i++;", "    if (x->leaf) {", "        insertAt(x, i, k, NULL);                /* 新 key 一定放在葉子 */", "    } else {", "        int upKey;", "        BNode *r;", "        if (!insertRec(x->child[i], k, &upKey, &r)) return 0;", "        insertAt(x, i, upKey, r);               /* 子節點分裂：接住上推的 key */", "    }", "    if (x->n <= MAXKEY) return 0;               /* 沒有溢位，結束 */", "    split(x, up, right);", "    return 1;", "}", "", "BNode *insert(BNode *root, int k) {", "    int pos, up;", "    BNode *r;", "    if (root == NULL) {", "        root = newNode(1);", "        root->key[0] = k;", "        root->n = 1;", "        return root;", "    }", "    if (search(root, k, &pos) != NULL) return root;   /* 已存在 */", "    if (insertRec(root, k, &up, &r)) {                 /* 根分裂：樹長高一層 */", "        BNode *s = newNode(0);", "        s->key[0] = up;", "        s->n = 1;", "        s->child[0] = root;", "        s->child[1] = r;", "        root = s;", "    }", "    return root;", "}"];
  const CODE_DELETE = ["/* 拿掉 x 的第 i 個 key 和它右邊的子指標 */", "void removeAt(BNode *x, int i) {", "    for (int j = i; j < x->n - 1; j++) {", "        x->key[j] = x->key[j + 1];", "        x->child[j + 1] = x->child[j + 2];", "    }", "    x->n--;", "}", "", "/* 向左兄弟借：父節點的分隔 key 下來，左兄弟最大的 key 上去 */", "void borrowLeft(BNode *p, int i) {", "    BNode *c = p->child[i], *L = p->child[i - 1];", "    for (int j = c->n; j > 0; j--) c->key[j] = c->key[j - 1];", "    for (int j = c->n + 1; j > 0; j--) c->child[j] = c->child[j - 1];", "    c->key[0] = p->key[i - 1];", "    c->child[0] = L->child[L->n];", "    c->n++;", "    p->key[i - 1] = L->key[L->n - 1];", "    L->n--;", "}", "", "/* 向右兄弟借：父節點的分隔 key 下來，右兄弟最小的 key 上去 */", "void borrowRight(BNode *p, int i) {", "    BNode *c = p->child[i], *R = p->child[i + 1];", "    c->key[c->n] = p->key[i];", "    c->child[c->n + 1] = R->child[0];", "    c->n++;", "    p->key[i] = R->key[0];", "    for (int j = 0; j < R->n - 1; j++) R->key[j] = R->key[j + 1];", "    for (int j = 0; j < R->n; j++) R->child[j] = R->child[j + 1];", "    R->n--;", "}", "", "/* 合併 child[i]、分隔 key[i]、child[i + 1] 成一個節點 */", "void merge(BNode *p, int i) {", "    BNode *A = p->child[i], *B = p->child[i + 1];", "    A->key[A->n] = p->key[i];                   /* 分隔 key 拉下來 */", "    for (int j = 0; j < B->n; j++) A->key[A->n + 1 + j] = B->key[j];", "    for (int j = 0; j <= B->n; j++) A->child[A->n + 1 + j] = B->child[j];", "    A->n += B->n + 1;", "    free(B);", "    removeAt(p, i);                             /* 父節點少一個 key */", "}", "", "/* p 的第 i 個子節點 key 不足：先借，借不到才合併 */", "void fixChild(BNode *p, int i) {", "    BNode *L = i > 0 ? p->child[i - 1] : NULL;", "    BNode *R = i < p->n ? p->child[i + 1] : NULL;", "    if (L && L->n > MINKEY && (leftFirst || !R || R->n <= MINKEY)) borrowLeft(p, i);", "    else if (R && R->n > MINKEY) borrowRight(p, i);", "    else if (L && (leftFirst || !R)) merge(p, i - 1);   /* 和左兄弟合併 */", "    else merge(p, i);                                   /* 和右兄弟合併 */", "}", "", "/* 從 x 的子樹刪除 k；回傳 x 是否 key 不足（underflow） */", "int deleteRec(BNode *x, int k) {", "    int i = 0;", "    while (i < x->n && k > x->key[i]) i++;", "    if (x->leaf) {", "        removeAt(x, i);                         /* 葉子：直接拿掉 */", "        return x->n < MINKEY;", "    }", "    if (i < x->n && x->key[i] == k) {           /* 內部節點：找替代的 key */", "        if (!useSucc) {                         /* 前驅 = 左子樹最大 */", "            BNode *q = x->child[i];", "            while (!q->leaf) q = q->child[q->n];", "            k = x->key[i] = q->key[q->n - 1];", "        } else {                                /* 後繼 = 右子樹最小 */", "            BNode *q = x->child[i + 1];", "            while (!q->leaf) q = q->child[0];", "            k = x->key[i] = q->key[0];", "            i++;", "        }", "    }", "    if (deleteRec(x->child[i], k)) fixChild(x, i);", "    return x->n < MINKEY;", "}", "", "BNode *delete(BNode *root, int k) {", "    int pos;", "    if (root == NULL || search(root, k, &pos) == NULL) return root;  /* 找不到 */", "    deleteRec(root, k);", "    if (root->n == 0) {                         /* 根被借光或合併光 */", "        BNode *old = root;", "        root = root->leaf ? NULL : root->child[0];   /* 樹變矮一層 */", "        free(old);", "    }", "    return root;", "}"];
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  // ---------- 共用：模型與畫法 ----------
  // 每個 key 畫成一個方格（id = "k" + key，key 在節點之間搬動時會平滑移動）；
  // 子指標從節點底部 key 與 key 之間的縫出發，接到子節點頂端中央（兩端是看不見的錨點）。
  const KW = 36, KH = 30, GAP = 16, LH = 72;
  let UID = 0;
  const mkNode = (keys, kids) => ({ id: "n" + UID++, keys: keys.slice(), kids: kids || [] });
  const isLeaf = (x) => x.kids.length === 0;
  // 由巢狀陣列建樹：[keys, [子樹, ...]]，例如 [[50, 80], [[[10, 20]], [[60, 70]], [[90, 95]]]]
  const build = (spec) => mkNode(spec[0], (spec[1] || []).map(build));

  function measure(x) {
    const own = Math.max(1, x.keys.length) * KW;
    if (isLeaf(x)) return (x._w = own);
    const sum = x.kids.reduce((s, c) => s + measure(c), 0) + GAP * (x.kids.length - 1);
    return (x._w = Math.max(own, sum));
  }
  function place(x, left, depth, top, pos) {
    let cx;
    if (isLeaf(x)) cx = left + x._w / 2;
    else {
      const sum = x.kids.reduce((s, c) => s + c._w, 0) + GAP * (x.kids.length - 1);
      let l = left + (x._w - sum) / 2;
      const first = l;
      x.kids.forEach((c) => { place(c, l, depth + 1, top, pos); l += c._w + GAP; });
      cx = (first + l - GAP) / 2;
    }
    pos[x.id] = { x: cx, y: top + depth * LH, depth };
  }

  /* 把樹轉成 nodes / edges。st：key → state；ns：節點 id → state；es：子節點 id → 連到它的邊的 state */
  function drawTree(root, opt) {
    opt = opt || {};
    const out = { nodes: [], edges: [], w: 0, levels: 0 };
    if (!root) return out;
    const top = opt.top == null ? 50 : opt.top, left = opt.left || 0, pre = opt.prefix || "";
    const st = opt.st || {}, ns = opt.ns || {}, es = opt.es || {};
    out.w = measure(root);
    const pos = {};
    place(root, left, 0, top, pos);
    (function walk(x) {
      const p = pos[x.id], w = Math.max(1, x.keys.length) * KW;
      out.levels = Math.max(out.levels, p.depth + 1);
      if (!x.keys.length) out.nodes.push({ id: pre + "e" + x.id, label: "空", x: p.x, y: p.y, shape: "box", w: KW, h: KH, state: ns[x.id] || "active" });
      x.keys.forEach((k, j) => out.nodes.push({ id: pre + "k" + k, label: String(k), x: p.x - w / 2 + KW / 2 + j * KW, y: p.y, shape: "box", w: KW, h: KH, state: st[k] || ns[x.id] || "default" }));
      x.kids.forEach((c, j) => {
        const bx = x.keys.length ? p.x - w / 2 + j * KW : p.x;
        const a = pre + "b" + x.id + "_" + j, b = pre + "t" + c.id, q = pos[c.id];
        out.nodes.push({ id: a, label: "", x: bx, y: p.y + KH / 2, shape: "box", w: 0.01, h: 0.01, state: "muted" });
        out.nodes.push({ id: b, label: "", x: q.x, y: q.y - KH / 2, shape: "box", w: 0.01, h: 0.01, state: "muted" });
        out.edges.push({ from: a, to: b, state: es[c.id] || "default" });
        walk(c);
      });
    })(root);
    return out;
  }
  const fmt = (x) => "[" + x.keys.join(" ") + "]";
  function treeStr(root) {
    if (!root) return "（空樹）";
    const rows = [];
    let lv = [root];
    while (lv.length) { rows.push(lv.map(fmt).join(" ")); lv = lv.flatMap((x) => x.kids); }
    return rows.join(" / ");
  }
  const height = (x) => (x ? 1 + (isLeaf(x) ? 0 : height(x.kids[0])) : 0);
  const allKeys = (x, out) => { if (x) { out.push(...x.keys); x.kids.forEach((c) => allKeys(c, out)); } return out; };

  // ---------- 靜態圖 ----------

  // 圖 1：同樣 10 個 key，3 路搜尋樹（葉子不同層） vs order 3 的 B 樹
  figure("b-tree-mway-vs-btree", () => {
    const A = build([[30], [[[10, 20]], [[40, 50], [[[35]], [[45]], [[60, 70], [[[55]]]]]]]]);
    const B = build([[40], [[[20], [[[10]], [[30, 35]]]], [[55], [[[45, 50]], [[60, 70]]]]]]);
    const a = drawTree(A, { top: 64, left: 30, prefix: "a", st: { 30: "visited", 40: "visited", 50: "visited", 60: "visited", 55: "found" } });
    const b = drawTree(B, { top: 64, left: 340, prefix: "b", st: { 40: "visited", 55: "found" } });
    return {
      width: 660, height: 330,
      nodes: a.nodes.concat(b.nodes), edges: a.edges.concat(b.edges),
      labels: [
        { id: "t1", x: 162, y: 22, text: "(a) 3 路搜尋樹：合法，但葉子不同層", anchor: "middle", cls: "strong" },
        { id: "t2", x: 490, y: 22, text: "(b) order 3 的 B 樹", anchor: "middle", cls: "strong" },
        { id: "t3", x: 162, y: 306, text: "找 55：比較 4 個節點", anchor: "middle", cls: "warn" },
        { id: "t4", x: 490, y: 240, text: "所有葉子在同一層", anchor: "middle" },
        { id: "t5", x: 490, y: 266, text: "找 55：比較 2 個節點", anchor: "middle" },
      ],
    };
  });

  // 圖 2：order 5 插入 35 → 葉子 5 個 key 溢位 → 中間的 30 上推
  figure("b-tree-split", () => {
    const A = build([[50], [[[10, 20, 30, 35, 40]], [[60, 70]]]]);
    const B = build([[30, 50], [[[10, 20]], [[35, 40]], [[60, 70]]]]);
    const leafA = A.kids[0].id;
    const a = drawTree(A, { top: 74, left: 30, prefix: "a", ns: { [leafA]: "active" }, st: { 35: "new", 30: "visited" } });
    const b = drawTree(B, { top: 74, left: 390, prefix: "b", st: { 30: "visited", 35: "new" } });
    return {
      width: 660, height: 250,
      nodes: a.nodes.concat(b.nodes), edges: a.edges.concat(b.edges),
      labels: [
        { id: "t1", x: 164, y: 24, text: "(a) 插入 35：葉子有 5 個 key > 4", anchor: "middle", cls: "strong" },
        { id: "t2", x: 514, y: 24, text: "(b) 分裂：第 3 個 key 30 上推", anchor: "middle", cls: "strong" },
        { id: "t3", x: 345, y: 110, text: "⟹", cls: "strong" },
        { id: "t4", x: 164, y: 200, text: "左 2 個 | 30 | 右 2 個", anchor: "middle" },
        { id: "t5", x: 514, y: 200, text: "父節點多 1 個 key、多 1 個子", anchor: "middle" },
      ],
    };
  });

  // 圖 3：order 3 的 underflow：(a) 向左兄弟借（rotation）；(b) 兄弟只有 1 個 key → 合併
  figure("b-tree-borrow-merge", () => {
    const T = [
      build([[30, 60], [[[10, 20]], [[]], [[70]]]]),
      build([[20, 60], [[[10]], [[30]], [[70]]]]),
      build([[30, 60], [[[10]], [[]], [[70]]]]),
      build([[60], [[[10, 30]], [[70]]]]),
    ];
    const d = [
      drawTree(T[0], { top: 62, left: 20, prefix: "a", st: { 20: "visited", 30: "visited" }, ns: { [T[0].kids[0].id]: "compare" } }),
      drawTree(T[1], { top: 62, left: 400, prefix: "b", st: { 20: "visited", 30: "visited" } }),
      drawTree(T[2], { top: 222, left: 20, prefix: "c", st: { 30: "visited" }, ns: { [T[2].kids[0].id]: "compare" } }),
      drawTree(T[3], { top: 222, left: 420, prefix: "d", st: { 30: "visited" } }),
    ];
    return {
      width: 660, height: 360,
      nodes: d.flatMap((t) => t.nodes), edges: d.flatMap((t) => t.edges),
      labels: [
        { id: "t1", x: 16, y: 20, text: "(a) 左兄弟 [10 20] 有多的 key → 借：30 下來、20 上去", anchor: "start", cls: "strong" },
        { id: "t2", x: 330, y: 100, text: "⟹", cls: "strong" },
        { id: "t3", x: 16, y: 180, text: "(b) 兄弟 [10]、[70] 都只有 1 個 key → 合併：[10] + 30 + 空", anchor: "start", cls: "strong" },
        { id: "t4", x: 330, y: 260, text: "⟹", cls: "strong" },
        { id: "t5", x: 500, y: 342, text: "父節點少 1 個 key，可能再不足", anchor: "middle" },
      ],
    };
  });

  // 圖 4：order 5、高度 3 的 key 數下限
  figure("b-tree-min-keys", () => {
    const T = build([[50], [[[20, 35], [[[10, 15]], [[25, 30]], [[40, 45]]]], [[70, 85], [[[55, 60]], [[75, 80]], [[90, 95]]]]]]);
    const d = drawTree(T, { top: 52, left: 74 });
    return {
      width: 660, height: 320,
      nodes: d.nodes, edges: d.edges,
      labels: [
        { id: "l1", x: 14, y: 52, text: "1 個節點", anchor: "start" },
        { id: "l2", x: 14, y: 124, text: "2 個", anchor: "start" },
        { id: "l3", x: 14, y: 196, text: "2×3 個", anchor: "start" },
        { id: "t1", x: 330, y: 252, text: "最少：根 1 個 key，其他節點 ⌈5/2⌉ − 1 = 2 個 key", anchor: "middle", cls: "strong" },
        { id: "t2", x: 330, y: 278, text: "1 + 2×2 + 6×2 = 17 = 2·3² − 1", anchor: "middle" },
        { id: "t3", x: 330, y: 304, text: "最多：每個節點 4 個 key → 4 × (1 + 5 + 25) = 124 = 5³ − 1", anchor: "middle" },
      ],
    };
  });

  // ---------- 互動動畫 ----------
  register("b-tree-ops", function (rootEl) {
    let M = 3, upRight = false, useSucc = false, leftFirst = true;
    let root = null;
    let history = [];             // 每次操作 { kind, keys } 或 { kind: "plant", spec }，換 order 時重做
    const MAXN = 30, MAXW = 1500, MAXLV = 5, TOP = 74;
    const maxKey = () => M - 1, minKey = () => Math.ceil(M / 2) - 1;

    const player = new Player(rootEl, {
      title: "B-tree B 樹的插入與刪除",
      width: 640, height: 300, wide: true,
      code: CODE_INSERT,
      legend: [["compare", "搜尋路徑／兄弟"], ["new", "新插入"], ["active", "溢位或不足的節點"], ["visited", "搬動的 key"], ["removed", "要刪除"], ["found", "完成／找到"]],
    });
    let CODE = CODE_INSERT, ln = lnOf(CODE);
    const useCode = (c) => { CODE = c; ln = lnOf(c); player.setCode(c); };

    // 一個 frame：畫目前的樹，位置之後再依整段動畫的最大寬度置中
    function frame(caption, line, opt) {
      opt = opt || {};
      const d = drawTree(root, Object.assign({ top: TOP }, opt));
      return { nodes: d.nodes, edges: d.edges, caption, line, _w: d.w, _lv: d.levels };
    }
    function finish(frames) {
      const w = Math.max(640, ...frames.map((f) => (f._w || 0) + 40));
      const lv = Math.max(1, ...frames.map((f) => f._lv || 0));
      frames.forEach((f) => {
        const dx = (w - (f._w || 0)) / 2;
        (f.nodes || []).forEach((n) => (n.x += dx));
        f.labels = (f.labels || []).concat([
          { id: "info", x: 14, y: 22, text: `order m = ${M}：每個節點最多 ${maxKey()} 個 key；根以外至少 ${minKey()} 個（${Math.ceil(M / 2)} 個子）`, anchor: "start" },
        ]);
        delete f._w; delete f._lv;
      });
      player.resize(w, TOP + (lv - 1) * LH + 50);
      return { frames, w, lv };
    }
    const S = (x) => esc(fmt(x));

    // ---------- 搜尋 ----------
    function searchOne(r, k) {
      let x = root, path = {};
      if (!x) { r.push(frame(`樹是空的，找不到 ${k}。`, ln("while (x != NULL)"))); return; }
      while (x) {
        const i = x.keys.findIndex((v) => k <= v);
        const at = i < 0 ? x.keys.length : i;
        if (at < x.keys.length && x.keys[at] === k) {
          r.push(frame(`在 ${S(x)} 找到 <b>${k}</b>（第 ${at + 1} 個 key）。一共讀了 ${Object.keys(path).length + 1} 個節點，放在磁碟上就是 ${Object.keys(path).length + 1} 次讀取。`, ln("{ *pos = i; return x; }"), { st: { [k]: "found" }, ns: path }));
          return;
        }
        path[x.id] = "visited";
        const why = at === 0 ? `${k} &lt; ${x.keys[0]}` : at === x.keys.length ? `${k} &gt; ${x.keys[at - 1]}` : `${x.keys[at - 1]} &lt; ${k} &lt; ${x.keys[at]}`;
        if (isLeaf(x)) {
          r.push(frame(`在 ${S(x)} 中 ${why}，該走第 ${at} 號子指標，但這是葉子、指標是空的 → <b>${k} 不在樹裡</b>。`, ln("x = x->leaf ? NULL : x->child[i];"), { ns: Object.assign({}, path, { [x.id]: "compare" }) }));
          return;
        }
        r.push(frame(`在 ${S(x)} 中 ${why} → 往第 ${at} 號子樹走（子樹從 0 開始編號）。`, ln("x = x->leaf ? NULL : x->child[i];"), { ns: Object.assign({}, path, { [x.id]: "compare" }), es: { [x.kids[at].id]: "compare" } }));
        x = x.kids[at];
      }
    }

    // ---------- 插入 ----------
    function has(k) { return allKeys(root, []).includes(k); }
    function insertOne(r, k) {
      if (!root) {
        root = mkNode([k]);
        r.push(frame(`空樹：建立只有 ${k} 的根。目前的樹：${esc(treeStr(root))}`, ln("root = newNode(1);"), { st: { [k]: "new" } }));
        return;
      }
      if (has(k)) {
        r.push(frame(`${k} 已經在樹裡，B 樹不放重複的 key，略過。`, ln("已存在"), { st: { [k]: "found" } }));
        return;
      }
      // 往下找葉子，記住路徑
      const path = [];
      let x = root;
      while (true) {
        let i = 0;
        while (i < x.keys.length && k > x.keys[i]) i++;
        path.push([x, i]);
        if (isLeaf(x)) break;
        r.push(frame(`插入 ${k}：在 ${S(x)} 中找位置，${i === 0 ? `${k} 比所有 key 小` : i === x.keys.length ? `${k} 比所有 key 大` : `${x.keys[i - 1]} &lt; ${k} &lt; ${x.keys[i]}`} → 往第 ${i} 號子樹走。`, ln("while (i < x->n && k > x->key[i]) i++;"), { ns: { [x.id]: "compare" }, es: { [x.kids[i].id]: "compare" } }));
        x = x.kids[i];
      }
      const [leaf, li] = path[path.length - 1];
      leaf.keys.splice(li, 0, k);
      r.push(frame(`到了葉子：新的 key 一定先放進葉子，${k} 放在第 ${li + 1} 格 → ${S(leaf)}。`, ln("insertAt(x, i, k, NULL);"), { st: { [k]: "new" }, ns: { [leaf.id]: "compare" } }));
      let d = path.length - 1;
      let cur = leaf, grew = false;
      while (cur.keys.length > maxKey()) {
        const mid = upRight ? Math.floor(M / 2) : Math.floor((M - 1) / 2);
        const up = cur.keys[mid];
        const evenNote = M % 2 === 0 ? `（m 是偶數，中間有兩個 key，這裡用${upRight ? "右" : "左"}中位）` : "";
        const st = { [up]: "visited" };
        if (k !== up && cur.keys.includes(k)) st[k] = "new";
        r.push(frame(`${S(cur)} 有 ${cur.keys.length} 個 key，超過上限 m − 1 = ${maxKey()} → <b>溢位</b>，要分裂：第 ${mid + 1} 個 key <b>${up}</b> 上推${evenNote}，左邊 ${mid} 個留下、右邊 ${cur.keys.length - mid - 1} 個搬到新節點。`, ln("if (x->n <= MAXKEY) return 0;"), { ns: { [cur.id]: "active" }, st }));
        const right = mkNode(cur.keys.slice(mid + 1), isLeaf(cur) ? [] : cur.kids.slice(mid + 1));
        cur.keys = cur.keys.slice(0, mid);
        if (!isLeaf(cur)) cur.kids = cur.kids.slice(0, mid + 1);
        if (d === 0) {
          root = mkNode([up], [cur, right]);
          r.push(frame(`分裂的是根：上推的 ${up} 自己成為<b>新的根</b>，樹長高一層（B 樹只會從根長高，所以葉子永遠在同一層）。`, ln("根分裂：樹長高一層"), { st: { [up]: "visited" }, ns: { [cur.id]: "compare", [right.id]: "compare" } }));
          grew = true;
          break;
        }
        const [p, pi] = path[d - 1];
        p.keys.splice(pi, 0, up);
        p.kids.splice(pi + 1, 0, right);
        r.push(frame(`${up} 插進父節點 → ${S(p)}；左半 ${S(cur)}、右半 ${S(right)} 成為它兩側的子節點。父節點多了一個 key，要再檢查它有沒有溢位。`, ln("insertAt(x, i, upKey, r);"), { st: { [up]: "visited" }, ns: { [cur.id]: "compare", [right.id]: "compare" } }));
        cur = p;
        d--;
      }
      const tail = `<br>目前的樹：${esc(treeStr(root))}`;
      if (grew) r.push(frame(`插入 ${k} 完成，樹高變成 ${height(root)} 層。${tail}`, null, { st: { [k]: "found" } }));
      else r.push(frame(`${S(cur)} 有 ${cur.keys.length} 個 key ≤ ${maxKey()}，沒有溢位，插入 ${k} 完成。${tail}`, ln("if (x->n <= MAXKEY) return 0;"), { st: { [k]: "found" } }));
    }

    // ---------- 刪除 ----------
    function deleteOne(r, k) {
      if (!root || !has(k)) {
        r.push(frame(`${k} 不在樹裡，不用刪。`, ln("找不到")));
        return;
      }
      const path = [];
      let x = root;
      while (true) {
        let i = 0;
        while (i < x.keys.length && k > x.keys[i]) i++;
        path.push([x, i]);
        if (i < x.keys.length && x.keys[i] === k) break;
        r.push(frame(`刪除 ${k}：在 ${S(x)} 中找，${i === 0 ? `${k} 比所有 key 小` : i === x.keys.length ? `${k} 比所有 key 大` : `${x.keys[i - 1]} &lt; ${k} &lt; ${x.keys[i]}`} → 往第 ${i} 號子樹走。`, ln("while (i < x->n && k > x->key[i]) i++;"), { ns: { [x.id]: "compare" }, es: { [x.kids[i].id]: "compare" } }));
        x = x.kids[i];
      }
      let [node, i] = path[path.length - 1];
      if (!isLeaf(node)) {
        r.push(frame(`${k} 在內部節點 ${S(node)}。直接拿掉會少一個分隔 key，子指標會比 key 多 2 個 → 改用${useSucc ? "<b>後繼</b>（右子樹最小）" : "<b>前驅</b>（左子樹最大）"}取代，再去葉子刪那個 key。`, ln("內部節點：找替代的 key"), { st: { [k]: "removed" }, ns: { [node.id]: "compare" } }));
        let q;
        if (!useSucc) {
          q = node.kids[i]; path.push([q, q.keys.length]);
          while (!isLeaf(q)) { q = q.kids[q.keys.length]; path.push([q, q.keys.length]); }
        } else {
          path[path.length - 1][1] = i + 1;
          q = node.kids[i + 1]; path.push([q, 0]);
          while (!isLeaf(q)) { q = q.kids[0]; path.push([q, 0]); }
        }
        const rep = useSucc ? q.keys[0] : q.keys[q.keys.length - 1];
        r.push(frame(`${useSucc ? "右子樹一路往左" : "左子樹一路往右"}走到葉子 ${S(q)}：${useSucc ? "後繼" : "前驅"}是 <b>${rep}</b>，而且它一定在葉子。`, ln(useSucc ? "while (!q->leaf) q = q->child[0];" : "while (!q->leaf) q = q->child[q->n];"), { st: { [k]: "removed", [rep]: "visited" }, ns: { [q.id]: "compare" } }));
        node.keys[i] = rep;
        q.keys.splice(useSucc ? 0 : q.keys.length - 1, 1);
        r.push(frame(`${rep} 搬上去取代 ${k}，問題變成「從葉子 ${S(q)} 拿掉一個 key」。`, ln(useSucc ? "k = x->key[i] = q->key[0];" : "k = x->key[i] = q->key[q->n - 1];"), { st: { [rep]: "visited" }, ns: { [q.id]: "compare" } }));
        node = q;
      } else {
        r.push(frame(`${k} 在葉子 ${S(node)}，直接拿掉。`, ln("葉子：直接拿掉"), { st: { [k]: "removed" }, ns: { [node.id]: "compare" } }));
        node.keys.splice(i, 1);
      }
      // 往上修 underflow
      let d = path.length - 1, cur = node;
      while (d > 0 && cur.keys.length < minKey()) {
        const [p] = path[d - 1];
        const ci = p.kids.indexOf(cur);
        const L = ci > 0 ? p.kids[ci - 1] : null, R = ci < p.kids.length - 1 ? p.kids[ci + 1] : null;
        const rich = (s) => s && s.keys.length > minKey();
        const sib = [];
        if (L) sib.push(`左兄弟 ${S(L)} 有 ${L.keys.length} 個`);
        if (R) sib.push(`右兄弟 ${S(R)} 有 ${R.keys.length} 個`);
        const sibNs = {}; if (L) sibNs[L.id] = "compare"; if (R) sibNs[R.id] = "compare";
        r.push(frame(`${cur.keys.length ? S(cur) : "這個節點"}剩 ${cur.keys.length} 個 key，少於下限 ⌈m/2⌉ − 1 = ${minKey()} → <b>underflow</b>。看相鄰兄弟：${sib.join("、")}（要多於 ${minKey()} 個才借得出來）。`, ln("return x->n < MINKEY;"), { ns: Object.assign(sibNs, { [cur.id]: "active" }) }));
        if (rich(L) && (leftFirst || !rich(R))) {
          const sep = p.keys[ci - 1], upk = L.keys[L.keys.length - 1];
          r.push(frame(`向<b>左兄弟借</b>（rotation）：父節點的分隔 key ${sep} 下來放到最前面，左兄弟最大的 ${upk} 上去當新的分隔 key${isLeaf(L) ? "" : "，左兄弟最右邊的子樹也跟著搬過來"}。`, ln("(leftFirst || !R || R->n <= MINKEY)) borrowLeft"), { st: { [sep]: "visited", [upk]: "visited" }, ns: { [cur.id]: "active", [L.id]: "compare" } }));
          cur.keys.unshift(sep); p.keys[ci - 1] = L.keys.pop();
          if (!isLeaf(L)) cur.kids.unshift(L.kids.pop());
          r.push(frame(`借完：${S(L)}、${S(p)}、${S(cur)} 都合法，父節點的 key 數沒變，<b>修正結束</b>。`, ln("p->key[i - 1] = L->key[L->n - 1];"), { st: { [sep]: "visited", [upk]: "visited" } }));
          cur = null; break;
        }
        if (rich(R)) {
          const sep = p.keys[ci], upk = R.keys[0];
          r.push(frame(`${L ? "左兄弟借不出來，" : ""}向<b>右兄弟借</b>（rotation）：父節點的分隔 key ${sep} 下來放到最後面，右兄弟最小的 ${upk} 上去當新的分隔 key${isLeaf(R) ? "" : "，右兄弟最左邊的子樹也跟著搬過來"}。`, ln("else if (R && R->n > MINKEY) borrowRight"), { st: { [sep]: "visited", [upk]: "visited" }, ns: { [cur.id]: "active", [R.id]: "compare" } }));
          cur.keys.push(sep); p.keys[ci] = R.keys.shift();
          if (!isLeaf(R)) cur.kids.push(R.kids.shift());
          r.push(frame(`借完：${S(cur)}、${S(p)}、${S(R)} 都合法，父節點的 key 數沒變，<b>修正結束</b>。`, ln("p->key[i] = R->key[0];"), { st: { [sep]: "visited", [upk]: "visited" } }));
          cur = null; break;
        }
        // 合併
        const withLeft = L && (leftFirst || !R);
        const A = withLeft ? L : cur, B = withLeft ? cur : R, si = withLeft ? ci - 1 : ci;
        const sep = p.keys[si];
        const total = A.keys.length + 1 + B.keys.length;
        r.push(frame(`兄弟都只有 ${minKey()} 個 key，借了換它不足 → <b>合併</b>：${withLeft ? "左兄弟" : "自己"} + 分隔 key ${sep} + ${withLeft ? "自己" : "右兄弟"}，共 ${total} 個 key ≤ ${maxKey()}，放得下。`, ln(withLeft ? "merge(p, i - 1);" : "else merge(p, i);"), { st: { [sep]: "visited" }, ns: { [A.id]: "compare", [B.id]: "compare", [cur.id]: "active" } }));
        A.keys = A.keys.concat([sep], B.keys);
        A.kids = A.kids.concat(B.kids);
        p.keys.splice(si, 1); p.kids.splice(si + 1, 1);
        r.push(frame(`合併成 ${S(A)}，父節點少了 ${sep} 和一個子指標 → ${p.keys.length ? S(p) : "變成空的"}。父節點 key 變少，要往上再檢查一次。`, ln("removeAt(p, i);"), { st: { [sep]: "visited" }, ns: { [A.id]: "compare", [p.id]: p.keys.length < (p === root ? 1 : minKey()) ? "active" : "default" } }));
        cur = p; d--;
      }
      if (root.keys.length === 0) {
        if (isLeaf(root)) {
          root = null;
          r.push(frame(`最後一個 key 被刪掉，樹變成空的。`, ln("樹變矮一層")));
          return;
        }
        root = root.kids[0];
        r.push(frame(`舊根的 key 被合併下去而變空 → 唯一的子節點 ${S(root)} 成為新根，<b>樹變矮一層</b>（B 樹只會從根變矮）。<br>目前的樹：${esc(treeStr(root))}`, ln("樹變矮一層"), { ns: { [root.id]: "found" } }));
        return;
      }
      const okMsg = cur ? (cur === root ? `根至少有 1 個 key 就合法（${S(cur)}）` : `${S(cur)} 有 ${cur.keys.length} 個 key ≥ ${minKey()}，沒有 underflow`) : "";
      r.push(frame(`${okMsg ? okMsg + "，" : ""}刪除 ${k} 完成。<br>目前的樹：${esc(treeStr(root))}`, null));
    }

    // ---------- 執行一串操作；畫面放不下就整串取消 ----------
    const snapshot = () => JSON.stringify(root);
    const restore = (s) => { root = s === "null" ? null : JSON.parse(s); };
    function run(kind, keys, intro) {
      const before = snapshot();
      useCode(kind === "insert" ? CODE_INSERT : kind === "delete" ? CODE_DELETE : CODE_SEARCH);
      const r = new Recorder();
      for (const k of keys) {
        if (kind === "insert") insertOne(r, k);
        else if (kind === "delete") deleteOne(r, k);
        else searchOne(r, k);
        if (allKeys(root, []).length > MAXN || height(root) > MAXLV - 1) break;
      }
      const n = allKeys(root, []).length;
      const tooBig = n > MAXN || height(root) > MAXLV - 1 || r.frames.some((f) => f._w + 40 > MAXW || f._lv > MAXLV);
      if (tooBig) {
        restore(before);
        message(`${iconHTML("alert")} 這次操作後樹會超過畫面能放的大小（最多 ${MAXN} 個 key、${MAXLV - 1} 層），已取消。可以先按「清空」或刪掉一些 key。`);
        return false;
      }
      if (kind !== "search") history.push({ kind, keys: keys.slice() });
      const f = finish(r.frames).frames;
      if (intro) f[0].caption = intro + "<br>" + f[0].caption;
      player.load(f, { autoplay: false });
      return true;
    }
    function message(html) {
      player.load(finish([frame(html, null)]).frames, { autoplay: false });
    }

    // ---------- 控制列 ----------
    const sel = document.createElement("select");
    sel.className = "vinput";
    sel.setAttribute("aria-label", "order m");
    [3, 4, 5, 6].forEach((m) => { const o = document.createElement("option"); o.value = String(m); o.textContent = `order m = ${m}`; sel.appendChild(o); });
    player.toolbar.appendChild(sel);
    const input = ui.input(player, { placeholder: "key 或 5,2,7", value: "", width: 120 });
    function parse() {
      const parts = input.value.split(/[,，、\s]+/).filter((s) => s !== "");
      const nums = parts.map((s) => (/^-?\d+$/.test(s) ? Number(s) : NaN));
      const why = !parts.length ? "請先輸入 key"
        : nums.some((v) => !Number.isInteger(v) || v < 0 || v > 999) ? "key 要是 0～999 的整數，多個 key 用逗號或空白隔開"
          : parts.length > 15 ? "一次最多 15 個 key" : "";
      if (why) {
        input.classList.add("is-error");
        setTimeout(() => input.classList.remove("is-error"), 700);
        message(`${iconHTML("alert")} ${esc(why)}（目前輸入：「${esc(input.value)}」）。`);
        return null;
      }
      return nums;
    }
    ui.button(player, "insert", () => { const v = parse(); if (v) run("insert", v); });
    ui.button(player, "delete", () => { const v = parse(); if (v) run("delete", v); });
    ui.button(player, "search", () => { const v = parse(); if (v) run("search", v); });
    input.addEventListener("keydown", (e) => e.key === "Enter" && player.toolbar.querySelector(".vop").click());

    // 換 order：用新的 order 重做之前的所有操作
    function replay() {
      const ops = history;
      history = [];
      root = null;
      ops.forEach((op) => {
        if (op.kind === "plant") {
          const t = build(op.spec);
          const lv = []; let q = [t];
          while (q.length) { q.forEach((x) => lv.push(...x.keys)); q = q.flatMap((x) => x.kids); }
          const r = new Recorder();
          lv.forEach((k) => insertOne(r, k));
          history.push({ kind: "insert", keys: lv });
        } else {
          const r = new Recorder();
          op.keys.forEach((k) => (op.kind === "insert" ? insertOne(r, k) : deleteOne(r, k)));
          history.push(op);
        }
      });
    }
    sel.addEventListener("change", () => {
      const old = M, want = Number(sel.value);
      M = want;
      const before = snapshot(), hist = history.slice();
      const had = history.length;
      replay();
      const n = allKeys(root, []).length;
      const test = finish([frame("", null)]);
      if (test.w > MAXW || height(root) > MAXLV - 1 || n > MAXN) {
        M = old; sel.value = String(old); restore(before); history = hist;
        message(`${iconHTML("alert")} 用 order ${want} 重建時樹太大、畫面放不下，已改回 order ${old}。`);
        return;
      }
      updEven();
      message(had ? `已改成 <b>order ${M}</b>：用新的 order 從空樹<b>重做之前的 ${had} 次操作</b>，得到上面這棵樹（直接造出來的例子會改成依層序插入它的 key）。<br>目前的樹：${esc(treeStr(root))}`
        : `已改成 <b>order ${M}</b>：每個節點最多 ${maxKey()} 個 key，根以外至少 ${minKey()} 個。輸入 key 後按 insert。`);
    });

    const succBtn = ui.button(player, "", () => {
      useSucc = !useSucc;
      succBtn.textContent = useSucc ? "刪內部 key：後繼" : "刪內部 key：前驅";
      message(`刪除內部節點的 key 時，改用<b>${useSucc ? "後繼（右子樹最小）" : "前驅（左子樹最大）"}</b>取代。換了替代者，之後在哪個葉子發生 underflow 就不同，結果可能不一樣。`);
    }, "ghost");
    succBtn.textContent = "刪內部 key：前驅";
    succBtn.title = "刪除內部節點的 key 時用前驅（預設）或後繼取代";
    const sibBtn = ui.button(player, "", () => {
      leftFirst = !leftFirst;
      sibBtn.textContent = leftFirst ? "借：先看左兄弟" : "借：先看右兄弟";
      message(`underflow 時改成<b>先看${leftFirst ? "左" : "右"}兄弟</b>：兩邊都能借時借${leftFirst ? "左" : "右"}邊；都不能借時優先和${leftFirst ? "左" : "右"}兄弟合併（沒有那一邊才用另一邊）。`);
    }, "ghost");
    sibBtn.textContent = "借：先看左兄弟";
    sibBtn.title = "underflow 時先向哪一邊的兄弟借或合併";
    const evenBtn = ui.button(player, "", () => {
      upRight = !upRight;
      updEven();
      message(`m 是偶數時，溢位節點有 m 個 key、中間有兩個；改成上推<b>${upRight ? "右中位（第 m/2 + 1 個）" : "左中位（第 m/2 個）"}</b>。m 是奇數時沒有差別。`);
    }, "ghost");
    function updEven() {
      evenBtn.textContent = upRight ? "偶數 m 上推：右中位" : "偶數 m 上推：左中位";
      evenBtn.disabled = M % 2 === 1;
      evenBtn.title = M % 2 === 1 ? "m 是奇數時中位數只有一個，這個選項沒有作用" : "m 是偶數時分裂要上推哪一個 key";
    }

    function setM(m) { M = m; sel.value = String(m); updEven(); }
    function example(m, spec, kind, keys, intro) {
      setM(m);
      if (useSucc) succBtn.click();
      if (!leftFirst) sibBtn.click();
      if (upRight) evenBtn.click();
      root = spec ? build(spec) : null;
      history = spec ? [{ kind: "plant", spec }] : [];
      input.value = keys.join(",");
      run(kind, keys, intro);
    }
    const EX114 = [[20, 35], [[[10, 15]], [[25, 30]], [[40, 45, 50]]]];
    const EX114b = [[20], [[[10], [[[5]], [[12, 15]]]], [[35, 45], [[[25, 30]], [[40]], [[50, 62, 85]]]]]];
    ui.button(player, "例：2-3 樹建樹", () => example(3, null, "insert", [80, 40, 20, 100, 60, 30, 50, 70, 10, 25, 35], "order 3（2-3 樹）從空樹依序插入 11 個 key：70 那一次分裂一路傳到根，最後一次也是。"), "ghost");
    ui.button(player, "例：分裂到根", () => example(4, EX114, "insert", [62, 5, 85, 12], "order 4：插入 62 讓右葉溢位；插入 12 時葉子分裂、父節點跟著溢位，根也分裂，樹長高一層。"), "ghost");
    ui.button(player, "例：借與連鎖合併", () => example(4, EX114b, "delete", [5, 50, 62, 85, 10], "接著上一個例子刪除 5, 50, 62, 85, 10：刪 5 向兄弟借；刪 85 合併；刪 10 合併後父節點也不足，再合併到根，樹變矮一層。"), "ghost");
    ui.button(player, "例：刪內部 key", () => example(3, [[50], [[[20], [[[10]], [[30, 40]]]], [[70], [[[60]], [[80]]]]]], "delete", [50], "order 3：50 在根（內部節點），用前驅 40 取代後，葉子 [30 40] 剩 [30] 仍合法。切到「後繼」再試一次，會一路合併到根。"), "ghost");
    ui.button(player, "清空", () => { root = null; history = []; message("樹已清空。輸入一個或多個 key（用逗號隔開）後按 insert。"); }, "ghost");

    // 初始示範：order 4 的例子，插入一路分裂到根
    setM(4);
    root = build(EX114);
    history = [{ kind: "plant", spec: EX114 }];
    input.value = "62,5,85,12";
    useCode(CODE_INSERT);
    const r0 = new Recorder();
    [62, 5, 85, 12].forEach((k) => insertOne(r0, k));
    history.push({ kind: "insert", keys: [62, 5, 85, 12] });
    const demo = finish(r0.frames).frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：order 4 的 B 樹依序插入 62, 5, 85, 12。<br>" + demo[0].caption;
    // 示範從插入前的樹開始播：先把樹還原成插入前的狀態，讓第一格畫面和說明一致
    player.load(demo, { autoplay: false });
  });
})();
