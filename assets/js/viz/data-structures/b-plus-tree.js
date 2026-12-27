/* B+ 樹：靜態圖 + 插入／刪除／搜尋／範圍查詢逐步動畫 */
(function () {
  const { Player, Recorder, ui, register, figure, esc, iconHTML } = window.DSViz;

  // 以下三段程式碼由 code/data-structures/b-plus-tree.c 原封不動抽出
  const CODE_SEARCH = ["/* 從根走到 k 應該在的葉子：k ≥ key[i] 就往右（右子樹放 ≥ key 的值） */", "BPNode *findLeaf(BPNode *x, int k) {", "    while (!x->leaf) {", "        int i = 0;", "        while (i < x->n && k >= x->key[i]) i++;", "        x = x->child[i];", "    }", "    return x;", "}", "", "int search(BPNode *root, int k) {", "    if (root == NULL) return 0;", "    BPNode *leaf = findLeaf(root, k);        /* 內部節點看到 k 也不停，一定走到葉子 */", "    for (int i = 0; i < leaf->n; i++)", "        if (leaf->key[i] == k) return 1;", "    return 0;", "}", "", "/* 範圍查詢 [a, b]：先找到 a 所在的葉子，再沿著 next 往右掃 */", "int rangeQuery(BPNode *root, int a, int b, int out[]) {", "    int cnt = 0;", "    if (root == NULL) return 0;", "    BPNode *leaf = findLeaf(root, a);", "    while (leaf != NULL) {", "        for (int i = 0; i < leaf->n; i++) {", "            if (leaf->key[i] > b) return cnt;    /* 超過 b，後面都更大 */", "            if (leaf->key[i] >= a) out[cnt++] = leaf->key[i];", "        }", "        leaf = leaf->next;                       /* 走到右邊的葉子 */", "    }", "    return cnt;", "}"];
  const CODE_INSERT = ["/* 把 k 放進 x 的第 i 格，r 是 k 右邊的子節點 */", "void insertAt(BPNode *x, int i, int k, BPNode *r) {", "    for (int j = x->n; j > i; j--) {", "        x->key[j] = x->key[j - 1];", "        x->child[j + 1] = x->child[j];", "    }", "    x->key[i] = k;", "    x->child[i + 1] = r;", "    x->n++;", "}", "", "/* 葉子有 M 個 key（溢位）：右半搬到新葉子，右半的第一個 key「複製」上去 */", "void splitLeaf(BPNode *x, int *up, BPNode **right) {", "    int keep = leafLeftMore ? (M + 1) / 2 : M / 2;   /* 左半留幾個 */", "    BPNode *r = newNode(1);", "    r->n = x->n - keep;", "    for (int j = 0; j < r->n; j++) r->key[j] = x->key[keep + j];", "    x->n = keep;", "    r->next = x->next;                  /* 新葉子接進鏈結串列 */", "    x->next = r;", "    *up = r->key[0];                    /* 複製：右葉仍保留這個 key */", "    *right = r;", "}", "", "/* 內部節點有 M 個 key（溢位）：中間的 key「移」上去，下面不再保留 */", "void splitInner(BPNode *x, int *up, BPNode **right) {", "    int mid = upRight ? M / 2 : (M - 1) / 2;    /* 預設上推第 ⌈M/2⌉ 個 key */", "    BPNode *r = newNode(0);", "    r->n = x->n - mid - 1;", "    for (int j = 0; j < r->n; j++) r->key[j] = x->key[mid + 1 + j];", "    for (int j = 0; j <= r->n; j++) r->child[j] = x->child[mid + 1 + j];", "    *up = x->key[mid];", "    x->n = mid;                         /* key[mid] 不在左半，也不在右半 */", "    *right = r;", "}", "", "/* 在 x 的子樹插入 k；x 分裂時回傳 1，並傳回上推的 key 與新的右節點 */", "int insertRec(BPNode *x, int k, int *up, BPNode **right) {", "    int i = 0;", "    if (x->leaf) {", "        while (i < x->n && k > x->key[i]) i++;", "        insertAt(x, i, k, NULL);                /* 新 key 一定放在葉子 */", "        if (x->n <= MAXKEY) return 0;", "        splitLeaf(x, up, right);", "        return 1;", "    }", "    while (i < x->n && k >= x->key[i]) i++;", "    int upKey;", "    BPNode *r;", "    if (!insertRec(x->child[i], k, &upKey, &r)) return 0;", "    insertAt(x, i, upKey, r);                   /* 子節點分裂：接住上來的 key */", "    if (x->n <= MAXKEY) return 0;", "    splitInner(x, up, right);", "    return 1;", "}", "", "BPNode *insert(BPNode *root, int k) {", "    int up;", "    BPNode *r;", "    if (root == NULL) {", "        root = newNode(1);", "        root->key[0] = k;", "        root->n = 1;", "        return root;", "    }", "    if (search(root, k)) return root;                  /* 已存在 */", "    if (insertRec(root, k, &up, &r)) {                 /* 根分裂：樹長高一層 */", "        BPNode *s = newNode(0);", "        s->key[0] = up;", "        s->n = 1;", "        s->child[0] = root;", "        s->child[1] = r;", "        root = s;", "    }", "    return root;", "}"];
  const CODE_DELETE = ["/* 拿掉 x 的第 i 個 key 和它右邊的子指標 */", "void removeAt(BPNode *x, int i) {", "    for (int j = i; j < x->n - 1; j++) {", "        x->key[j] = x->key[j + 1];", "        x->child[j + 1] = x->child[j + 2];", "    }", "    x->n--;", "}", "", "/* 葉子向左兄弟借：左兄弟最大的 key 搬過來，分隔 key 改成自己的新最小值 */", "void leafBorrowLeft(BPNode *p, int i) {", "    BPNode *c = p->child[i], *L = p->child[i - 1];", "    for (int j = c->n; j > 0; j--) c->key[j] = c->key[j - 1];", "    c->key[0] = L->key[L->n - 1];", "    c->n++;", "    L->n--;", "    p->key[i - 1] = c->key[0];", "}", "", "/* 葉子向右兄弟借：右兄弟最小的 key 搬過來，分隔 key 改成右兄弟的新最小值 */", "void leafBorrowRight(BPNode *p, int i) {", "    BPNode *c = p->child[i], *R = p->child[i + 1];", "    c->key[c->n] = R->key[0];", "    c->n++;", "    for (int j = 0; j < R->n - 1; j++) R->key[j] = R->key[j + 1];", "    R->n--;", "    p->key[i] = R->key[0];", "}", "", "/* 合併相鄰葉子 child[i]、child[i + 1]：分隔 key 直接刪掉，不拉下來 */", "void leafMerge(BPNode *p, int i) {", "    BPNode *A = p->child[i], *B = p->child[i + 1];", "    for (int j = 0; j < B->n; j++) A->key[A->n + j] = B->key[j];", "    A->n += B->n;", "    A->next = B->next;                          /* 鏈結串列跳過 B */", "    free(B);", "    removeAt(p, i);                             /* 父節點少一個 key */", "}", "", "/* 內部節點向左兄弟借（rotation）：分隔 key 下來，左兄弟最大的 key 上去 */", "void innerBorrowLeft(BPNode *p, int i) {", "    BPNode *c = p->child[i], *L = p->child[i - 1];", "    for (int j = c->n; j > 0; j--) c->key[j] = c->key[j - 1];", "    for (int j = c->n + 1; j > 0; j--) c->child[j] = c->child[j - 1];", "    c->key[0] = p->key[i - 1];", "    c->child[0] = L->child[L->n];", "    c->n++;", "    p->key[i - 1] = L->key[L->n - 1];", "    L->n--;", "}", "", "/* 內部節點向右兄弟借（rotation）：分隔 key 下來，右兄弟最小的 key 上去 */", "void innerBorrowRight(BPNode *p, int i) {", "    BPNode *c = p->child[i], *R = p->child[i + 1];", "    c->key[c->n] = p->key[i];", "    c->child[c->n + 1] = R->child[0];", "    c->n++;", "    p->key[i] = R->key[0];", "    for (int j = 0; j < R->n - 1; j++) R->key[j] = R->key[j + 1];", "    for (int j = 0; j < R->n; j++) R->child[j] = R->child[j + 1];", "    R->n--;", "}", "", "/* 合併內部節點 child[i]、分隔 key[i]、child[i + 1]：分隔 key 拉下來 */", "void innerMerge(BPNode *p, int i) {", "    BPNode *A = p->child[i], *B = p->child[i + 1];", "    A->key[A->n] = p->key[i];", "    for (int j = 0; j < B->n; j++) A->key[A->n + 1 + j] = B->key[j];", "    for (int j = 0; j <= B->n; j++) A->child[A->n + 1 + j] = B->child[j];", "    A->n += B->n + 1;", "    free(B);", "    removeAt(p, i);", "}", "", "/* p 的第 i 個子節點 key 不足：先借，借不到才合併 */", "void fixChild(BPNode *p, int i) {", "    BPNode *c = p->child[i];", "    int min = c->leaf ? MIN_LEAF : MIN_INNER;", "    BPNode *L = i > 0 ? p->child[i - 1] : NULL;", "    BPNode *R = i < p->n ? p->child[i + 1] : NULL;", "    int canL = L && L->n > min, canR = R && R->n > min;", "    if (canL && (leftFirst || !canR)) {", "        if (c->leaf) leafBorrowLeft(p, i); else innerBorrowLeft(p, i);", "    } else if (canR) {", "        if (c->leaf) leafBorrowRight(p, i); else innerBorrowRight(p, i);", "    } else {", "        int j = (L && (leftFirst || !R)) ? i - 1 : i;    /* 和左或右兄弟合併 */", "        if (c->leaf) leafMerge(p, j); else innerMerge(p, j);", "    }", "}", "", "/* 從 x 的子樹刪除 k；回傳 x 是否 key 不足（underflow） */", "int deleteRec(BPNode *x, int k) {", "    int i = 0;", "    if (x->leaf) {", "        while (x->key[i] != k) i++;", "        removeAt(x, i);                         /* 資料只在葉子：直接拿掉 */", "        return x->n < MIN_LEAF;", "    }", "    while (i < x->n && k >= x->key[i]) i++;", "    if (deleteRec(x->child[i], k)) fixChild(x, i);", "    return x->n < MIN_INNER;", "}", "", "/* 把等於 k 的路標換成它右子樹的最小 key（updateIndex = 1 時才做） */", "void replaceIndex(BPNode *x, int k) {", "    while (x != NULL && !x->leaf) {", "        int i = 0;", "        while (i < x->n && k >= x->key[i]) i++;", "        if (i > 0 && x->key[i - 1] == k) {", "            BPNode *q = x->child[i];", "            while (!q->leaf) q = q->child[0];", "            x->key[i - 1] = q->key[0];          /* 右子樹最小 = k 的後繼 */", "        }", "        x = x->child[i];", "    }", "}", "", "BPNode *delete(BPNode *root, int k) {", "    if (!search(root, k)) return root;          /* 找不到 */", "    deleteRec(root, k);", "    if (root->n == 0) {                         /* 根被合併光 */", "        BPNode *old = root;", "        root = root->leaf ? NULL : root->child[0];   /* 樹變矮一層 */", "        free(old);", "    }", "    if (updateIndex) replaceIndex(root, k);", "    return root;", "}"];
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  // 同一行內容出現好幾次時，找 after 那一行之後的第一次
  const lnAfterOf = (code) => (s, after) => {
    const a = code.findIndex((l) => l.includes(after));
    return code.findIndex((l, i) => i > a && l.includes(s)) + 1;
  };

  // ---------- 共用：模型與畫法 ----------
  // 節點 { id, keys, kids, leaf }。葉子的 next 鏈結就是「由左到右的葉子順序」，畫的時候依序連起來。
  // 葉子的 key 方格 id = "k" + key；內部節點的 key 方格 id = "i" + key，所以同一個值同時在葉子和內部節點時是兩個方格。
  const KW = 36, KH = 30, GAP = 26, LH = 76, LEFT = 96;
  let UID = 0;
  const mkNode = (keys, kids, leaf) => ({ id: "n" + UID++, keys: keys.slice(), kids: kids || [], leaf: !!leaf });
  // 由巢狀陣列建樹：[keys, [子樹, ...]]，沒有子樹的就是葉子
  const build = (spec) => (spec[1] && spec[1].length ? mkNode(spec[0], spec[1].map(build), false) : mkNode(spec[0], [], true));

  function measure(x) {
    const own = Math.max(1, x.keys.length) * KW;
    if (x.leaf) return (x._w = own);
    const sum = x.kids.reduce((s, c) => s + measure(c), 0) + GAP * (x.kids.length - 1);
    return (x._w = Math.max(own, sum));
  }
  function place(x, left, depth, top, pos) {
    let cx;
    if (x.leaf) cx = left + x._w / 2;
    else {
      const sum = x.kids.reduce((s, c) => s + c._w, 0) + GAP * (x.kids.length - 1);
      let l = left + (x._w - sum) / 2;
      const first = l;
      x.kids.forEach((c) => { place(c, l, depth + 1, top, pos); l += c._w + GAP; });
      cx = (first + l - GAP) / 2;
    }
    pos[x.id] = { x: cx, y: top + depth * LH, depth };
  }
  const leavesOf = (x, out) => { if (x) { if (x.leaf) out.push(x); else x.kids.forEach((c) => leavesOf(c, out)); } return out; };

  /* 把樹轉成 nodes / edges。
     st：葉子 key → state；ist：內部 key → state；ns：節點 id → state；es：子節點 id → 連到它的邊的 state；
     ls：葉子 id → 從它出發的鏈結箭頭 state */
  function drawTree(root, opt) {
    opt = opt || {};
    const out = { nodes: [], edges: [], w: 0, levels: 0, pos: {}, keyPos: {} };
    if (!root) return out;
    const top = opt.top == null ? 60 : opt.top, left = opt.left == null ? LEFT : opt.left, pre = opt.prefix || "";
    const st = opt.st || {}, ist = opt.ist || {}, ns = opt.ns || {}, es = opt.es || {}, ls = opt.ls || {};
    out.w = measure(root);
    const pos = out.pos;
    place(root, left, 0, top, pos);
    const used = {};
    (function walk(x) {
      const p = pos[x.id], w = Math.max(1, x.keys.length) * KW;
      out.levels = Math.max(out.levels, p.depth + 1);
      if (!x.keys.length) out.nodes.push({ id: pre + "e" + x.id, label: "空", x: p.x, y: p.y, shape: "box", w: KW, h: KH, state: ns[x.id] || "active" });
      x.keys.forEach((k, j) => {
        let id = pre + (x.leaf ? "k" : "i") + k;
        if (used[id]) id += "_" + used[id]++; else used[id] = 1;
        const kx = p.x - w / 2 + KW / 2 + j * KW;
        if (x.leaf) out.keyPos[k] = { x: kx, y: p.y };
        out.nodes.push({ id, label: String(k), x: kx, y: p.y, shape: "box", w: KW, h: KH, state: (x.leaf ? st[k] : ist[k]) || ns[x.id] || "default" });
      });
      x.kids.forEach((c, j) => {
        const bx = x.keys.length ? p.x - w / 2 + j * KW : p.x;
        const a = pre + "b" + x.id + "_" + j, b = pre + "t" + c.id, q = pos[c.id];
        out.nodes.push({ id: a, label: "", x: bx, y: p.y + KH / 2, shape: "box", w: 0.01, h: 0.01, state: "muted" });
        out.nodes.push({ id: b, label: "", x: q.x, y: q.y - KH / 2, shape: "box", w: 0.01, h: 0.01, state: "muted" });
        out.edges.push({ from: a, to: b, state: es[c.id] || "default" });
        walk(c);
      });
    })(root);
    // 葉子之間的鏈結（next 指標）；B 樹的對照圖不畫
    const lv = opt.noLinks ? [] : leavesOf(root, []);
    lv.forEach((x, j) => {
      if (j === lv.length - 1) return;
      const y = lv[j + 1], p = pos[x.id], q = pos[y.id];
      const a = pre + "r" + x.id, b = pre + "l" + y.id;
      out.nodes.push({ id: a, label: "", x: p.x + Math.max(1, x.keys.length) * KW / 2 + 2, y: p.y, shape: "box", w: 0.01, h: 0.01, state: "muted" });
      out.nodes.push({ id: b, label: "", x: q.x - Math.max(1, y.keys.length) * KW / 2 - 2, y: q.y, shape: "box", w: 0.01, h: 0.01, state: "muted" });
      out.edges.push({ from: a, to: b, directed: true, state: ls[x.id] || "default" });
    });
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
  const height = (x) => (x ? 1 + (x.leaf ? 0 : height(x.kids[0])) : 0);
  const leafKeys = (x) => leavesOf(x, []).flatMap((l) => l.keys);
  function levelLabels(top, levels) {
    const out = [];
    for (let d = 0; d < levels; d++) {
      out.push({ id: "lv" + d, x: 12, y: top + d * LH + 5, text: d === levels - 1 ? (levels === 1 ? "根＝葉子" : "葉子層") : d === 0 ? "根" : "內部節點", anchor: "start", cls: d === levels - 1 ? "strong" : "" });
    }
    return out;
  }

  // ---------- 靜態圖 ----------

  // 圖 1：同樣的 key，B 樹與 B+ 樹
  figure("b-plus-tree-vs-b-tree", () => {
    const A = build([[30], [[[10, 20]], [[40, 50]]]]);
    const B = build([[30], [[[10, 20]], [[30, 40, 50]]]]);
    const a = drawTree(A, { top: 76, left: 40, prefix: "a", noLinks: true, st: { 10: "found", 20: "found", 40: "found", 50: "found" }, ist: { 30: "found" } });
    const b = drawTree(B, { top: 76, left: 380, prefix: "b", st: { 10: "found", 20: "found", 30: "found", 40: "found", 50: "found" } });
    return {
      width: 660, height: 270,
      nodes: a.nodes.concat(b.nodes), edges: a.edges.concat(b.edges),
      labels: [
        { id: "t1", x: 150, y: 24, text: "(a) B 樹：每個 key 都帶資料", anchor: "middle", cls: "strong" },
        { id: "t2", x: 500, y: 24, text: "(b) B+ 樹：資料只在葉子", anchor: "middle", cls: "strong" },
        { id: "t3", x: 150, y: 196, text: "30 只出現一次，在根", anchor: "middle" },
        { id: "t4", x: 150, y: 220, text: "找 30：讀 1 個節點就結束", anchor: "middle" },
        { id: "t5", x: 500, y: 196, text: "根的 30 只是路標，葉子也有 30", anchor: "middle" },
        { id: "t6", x: 500, y: 220, text: "葉子用 next 串起來", anchor: "middle" },
        { id: "t7", x: 500, y: 244, text: "找 30：一定讀到葉子（2 個節點）", anchor: "middle", cls: "warn" },
      ],
    };
  });

  // 圖 2：葉子分裂「複製」上去 vs 內部節點分裂「移」上去
  figure("b-plus-tree-copy-vs-move", () => {
    const A = build([[50], [[[10, 20, 30, 40]], [[50, 60]]]]);
    const B = build([[30, 50], [[[10, 20]], [[30, 40]], [[50, 60]]]]);
    // (c)(d) 只畫內部節點，下面的子樹省略（沒有子節點、但 leaf = false）
    const C = mkNode([10, 20, 30, 40], [], false);
    const D = mkNode([20], [mkNode([10], [], false), mkNode([30, 40], [], false)], false);
    const a = drawTree(A, { top: 70, left: 20, prefix: "a", ns: { [A.kids[0].id]: "active" } });
    const b = drawTree(B, { top: 70, left: 360, prefix: "b", st: { 30: "new" }, ist: { 30: "new" } });
    const c = drawTree(C, { top: 250, left: 20, prefix: "c", ns: { [C.id]: "active" }, ist: { 20: "visited" } });
    const d = drawTree(D, { top: 250, left: 360, prefix: "d", ist: { 20: "visited" } });
    return {
      width: 660, height: 400,
      nodes: [a, b, c, d].flatMap((t) => t.nodes), edges: [a, b, c, d].flatMap((t) => t.edges),
      labels: [
        { id: "t1", x: 14, y: 24, text: "(a) 葉子溢位（order 4，最多 3 個 key）→ (b) 30「複製」上去", anchor: "start", cls: "strong" },
        { id: "t2", x: 320, y: 104, text: "⟹", anchor: "middle", cls: "strong" },
        { id: "t3", x: 500, y: 180, text: "30 同時在父節點和右葉：資料不能離開葉子", anchor: "middle" },
        { id: "t4", x: 14, y: 210, text: "(c) 內部節點溢位 → (d) 20「移」上去", anchor: "start", cls: "strong" },
        { id: "t5", x: 320, y: 284, text: "⟹", anchor: "middle", cls: "strong" },
        { id: "t6", x: 500, y: 370, text: "20 只在新的根，下面的內部節點不再有 20", anchor: "middle" },
        { id: "t7", x: 150, y: 300, text: "（下面的子樹省略）", anchor: "middle" },
        { id: "t8", x: 150, y: 324, text: "m 個 key 太多，上推第 2 個", anchor: "middle" },
      ],
    };
  });

  // 圖 3：葉子 underflow：借（重新分配）與合併
  figure("b-plus-tree-borrow-merge", () => {
    const T = [
      build([[30, 60], [[[10, 20, 25]], [[30]], [[60, 70]]]]),
      build([[25, 60], [[[10, 20]], [[25, 30]], [[60, 70]]]]),
      build([[30, 60], [[[10, 20]], [[30]], [[60, 70]]]]),
      build([[60], [[[10, 20, 30]], [[60, 70]]]]),
    ];
    const d = [
      drawTree(T[0], { top: 64, left: 20, prefix: "a", st: { 25: "visited" }, ns: { [T[0].kids[1].id]: "active" } }),
      drawTree(T[1], { top: 64, left: 370, prefix: "b", st: { 25: "visited" }, ist: { 25: "visited" } }),
      drawTree(T[2], { top: 244, left: 20, prefix: "c", ns: { [T[2].kids[1].id]: "active" }, ist: { 30: "removed" } }),
      drawTree(T[3], { top: 244, left: 400, prefix: "d" }),
    ];
    return {
      width: 660, height: 390,
      nodes: d.flatMap((t) => t.nodes), edges: d.flatMap((t) => t.edges),
      labels: [
        { id: "t1", x: 14, y: 22, text: "(a) 左兄弟有 3 個 > 下限 2 → 借 25，分隔 key 改成 25", anchor: "start", cls: "strong" },
        { id: "t2", x: 340, y: 102, text: "⟹", anchor: "middle", cls: "strong" },
        { id: "t3", x: 14, y: 202, text: "(b) 左兄弟只有 2 個 → 合併成 [10 20 30]，分隔 key 30 直接刪掉", anchor: "start", cls: "strong" },
        { id: "t4", x: 340, y: 282, text: "⟹", anchor: "middle", cls: "strong" },
        { id: "t5", x: 500, y: 370, text: "葉子合併：分隔 key 不拉下來", anchor: "middle" },
      ],
    };
  });

  // 圖 4：範圍查詢 [22, 58]：先往下找到 22 該在的葉子，再沿 next 往右
  figure("b-plus-tree-range", () => {
    const T = build([[35], [[[25], [[[5, 15, 20]], [[25, 30]]]], [[45, 65], [[[35, 40]], [[45, 55]], [[65, 75, 85]]]]]]);
    const lv = leavesOf(T, []);
    const d = drawTree(T, {
      top: 56, left: 80,
      ist: { 35: "visited", 25: "visited" },
      st: { 5: "muted", 15: "muted", 20: "muted", 25: "found", 30: "found", 35: "found", 40: "found", 45: "found", 55: "found", 65: "compare" },
      ns: { [T.id]: "visited", [T.kids[0].id]: "visited" },
      es: { [T.kids[0].id]: "visited", [lv[0].id]: "visited" },
      ls: { [lv[0].id]: "compare", [lv[1].id]: "compare", [lv[2].id]: "compare", [lv[3].id]: "compare" },
    });
    return {
      width: 660, height: 280,
      nodes: d.nodes, edges: d.edges,
      labels: [
        { id: "t1", x: 330, y: 22, text: "range [22, 58]：往下 3 個節點找到起點，再往右讀 4 個葉子", anchor: "middle", cls: "strong" },
        { id: "t2", x: 330, y: 248, text: "20 < 22 跳過；25～55 收下；看到 65 > 58 就停", anchor: "middle" },
        { id: "t3", x: 330, y: 270, text: "讀取次數 = 樹高 3 + 往右多讀的葉子 4 = 7", anchor: "middle", cls: "warn" },
      ],
    };
  });

  // ---------- 互動動畫 ----------
  register("b-plus-tree-ops", function (rootEl) {
    let M = 4, leafLeftMore = true, upRight = false, updateIndex = false, leftFirst = true;
    let root = null;
    let history = [];             // 每次操作 { kind, keys } 或 { kind: "plant", spec }，換 order 時重做
    const MAXN = 32, MAXW = 1500, MAXLV = 4, TOP = 74;
    const maxKey = () => M - 1, minLeaf = () => Math.floor(M / 2), minInner = () => Math.ceil(M / 2) - 1;

    const player = new Player(rootEl, {
      title: "B+ Tree B+ 樹的插入、刪除與範圍查詢",
      width: 640, height: 300, wide: true,
      code: CODE_INSERT,
      legend: [["compare", "搜尋路徑／兄弟／鏈結"], ["new", "新插入／複製上去"], ["active", "溢位或不足"], ["visited", "移動的 key"], ["removed", "要刪除"], ["found", "完成／找到"]],
    });
    let CODE = CODE_INSERT, ln = lnOf(CODE), lnAfter = lnAfterOf(CODE);
    const useCode = (c) => { CODE = c; ln = lnOf(c); lnAfter = lnAfterOf(c); player.setCode(c); };

    function frame(caption, line, opt) {
      opt = opt || {};
      const d = drawTree(root, Object.assign({ top: TOP }, opt));
      const nodes = d.nodes;
      if (opt.move) nodes.forEach((n) => { const to = opt.move(n.id, d); if (to) Object.assign(n, to); });
      return { nodes, edges: d.edges, caption, line, _w: d.w, _lv: d.levels };
    }
    function finish(frames) {
      const w = Math.max(640, ...frames.map((f) => (f._w || 0) + LEFT + 30));
      const lv = Math.max(1, ...frames.map((f) => f._lv || 0));
      frames.forEach((f) => {
        const dx = Math.max(0, (w - LEFT - 30 - (f._w || 0)) / 2);
        (f.nodes || []).forEach((n) => (n.x += dx));
        const lvl = f._lv ? levelLabels(TOP, f._lv) : [];
        f.labels = (f.labels || []).concat(lvl, [
          { id: "info", x: 12, y: 24, text: `order m = ${M}：內部節點 ${Math.ceil(M / 2)}～${M} 個子（${minInner()}～${maxKey()} 個 key）；葉子 ${minLeaf()}～${maxKey()} 個 key；根可以更少${M % 2 ? `（= order d = ${(M - 1) / 2}）` : ""}`, anchor: "start" },
        ]);
        delete f._w; delete f._lv;
      });
      player.resize(w, TOP + (lv - 1) * LH + 46);
      return { frames, w, lv };
    }
    const S = (x) => esc(fmt(x));
    const whereTxt = (x, k, i) => (i === 0 ? `${k} &lt; ${x.keys[0]}` : i === x.keys.length ? `${k} ≥ ${x.keys[i - 1]}` : `${x.keys[i - 1]} ≤ ${k} &lt; ${x.keys[i]}`);
    // 往下走到 k 該在的葉子（k ≥ key 就往右）；每層一個 frame
    function descend(r, k, verb, lineStr, path) {
      let x = root;
      while (!x.leaf) {
        let i = 0;
        while (i < x.keys.length && k >= x.keys[i]) i++;
        path.push([x, i]);
        const eq = i > 0 && x.keys[i - 1] === k ? `（內部節點的 ${k} 只是路標，相等要往<b>右</b>走，資料在右子樹的葉子裡）` : "";
        r.push(frame(`${verb} ${k}：在 ${S(x)} 中 ${whereTxt(x, k, i)} → 往第 ${i} 號子樹走${eq}。`, ln(lineStr), { ns: { [x.id]: "compare" }, es: { [x.kids[i].id]: "compare" } }));
        x = x.kids[i];
      }
      path.push([x, -1]);
      return x;
    }

    // ---------- 搜尋 ----------
    function searchOne(r, k) {
      if (!root) { r.push(frame(`樹是空的，找不到 ${k}。`, ln("if (root == NULL) return 0;"))); return; }
      const path = [];
      const leaf = descend(r, k, "搜尋", "while (i < x->n && k >= x->key[i]) i++;", path);
      const ok = leaf.keys.includes(k);
      r.push(frame(ok ? `到達葉子 ${S(leaf)}，找到 <b>${k}</b>。B+ 樹的搜尋一定走到葉子：一共讀了 ${path.length} 個節點（= 樹高 ${height(root)}）。`
        : `到達葉子 ${S(leaf)}，裡面沒有 ${k} → <b>找不到</b>。就算內部節點有 ${k}，那也只是路標，只有葉子的 key 才算數。共讀了 ${path.length} 個節點。`,
      ln(ok ? "if (leaf->key[i] == k) return 1;" : "    return 0;"), { st: ok ? { [k]: "found" } : {}, ns: { [leaf.id]: "compare" } }));
    }

    // ---------- 範圍查詢 ----------
    function rangeOne(r, a, b) {
      if (!root) { r.push(frame(`樹是空的，沒有資料。`, lnAfter("if (root == NULL) return 0;", "int rangeQuery"))); return; }
      const path = [];
      let leaf = descend(r, a, "range 起點", "while (i < x->n && k >= x->key[i]) i++;", path);
      const st = {}, got = [];
      let reads = path.length, scanned = 1;
      const lv = leavesOf(root, []);
      let li = lv.indexOf(leaf);
      r.push(frame(`到達 ${a} 該在的葉子 ${S(leaf)}（讀了 ${reads} 個節點）。從這裡開始往右掃。`, ln("BPNode *leaf = findLeaf(root, a);"), { ns: { [leaf.id]: "compare" } }));
      while (true) {
        const took = [], skip = [];
        let stop = null;
        for (const k of leaf.keys) {
          if (k > b) { stop = k; break; }
          if (k >= a) { took.push(k); got.push(k); st[k] = "found"; } else { skip.push(k); st[k] = "muted"; }
        }
        if (stop !== null) st[stop] = "compare";
        const parts = [];
        if (skip.length) parts.push(`${skip.join("、")} &lt; ${a} 跳過`);
        if (took.length) parts.push(`收下 ${took.join("、")}`);
        if (stop !== null) parts.push(`看到 ${stop} &gt; ${b}，後面只會更大 → <b>停止</b>`);
        r.push(frame(`葉子 ${S(leaf)}：${parts.join("；") || "沒有落在範圍內的 key"}。`, ln(stop !== null ? "if (leaf->key[i] > b) return cnt;" : "if (leaf->key[i] >= a) out[cnt++] = leaf->key[i];"), { st: Object.assign({}, st), ns: { [leaf.id]: "compare" } }));
        if (stop !== null) break;
        if (li === lv.length - 1) {
          r.push(frame(`這是最右邊的葉子，next 是 NULL → 掃描結束。`, ln("leaf = leaf->next;"), { st: Object.assign({}, st) }));
          break;
        }
        r.push(frame(`這個葉子的 key 都 ≤ ${b}，沿著 <b>next 指標</b>走到右邊的葉子（不用回到上層）。`, ln("leaf = leaf->next;"), { st: Object.assign({}, st), ls: { [leaf.id]: "compare" }, ns: { [lv[li + 1].id]: "compare" } }));
        li++; leaf = lv[li]; reads++; scanned++;
      }
      r.push(frame(`range [${a}, ${b}] 共 <b>${got.length} 筆</b>：${got.join(", ") || "（無）"}。讀取次數 = 往下 ${path.length} 個節點 + 往右多讀 ${scanned - 1} 個葉子 = <b>${reads}</b>。`, null, { st: Object.assign({}, st) }));
    }

    // ---------- 插入 ----------
    function insertOne(r, k) {
      if (!root) {
        root = mkNode([k], [], true);
        r.push(frame(`空樹：建立只有 ${k} 的根（這時根就是葉子）。目前的樹：${esc(treeStr(root))}`, ln("root = newNode(1);"), { st: { [k]: "new" } }));
        return;
      }
      if (leafKeys(root).includes(k)) {
        r.push(frame(`${k} 已經在葉子裡，不放重複的 key，略過。`, ln("已存在"), { st: { [k]: "found" } }));
        return;
      }
      const path = [];
      const leaf = descend(r, k, "插入", "while (i < x->n && k >= x->key[i]) i++;", path);
      let li = 0;
      while (li < leaf.keys.length && k > leaf.keys[li]) li++;
      leaf.keys.splice(li, 0, k);
      r.push(frame(`到了葉子：新的 key 一定放在葉子，${k} 放在第 ${li + 1} 格 → ${S(leaf)}。`, ln("insertAt(x, i, k, NULL);"), { st: { [k]: "new" }, ns: { [leaf.id]: "compare" } }));
      let d = path.length - 1, cur = leaf, grew = false;
      while (cur.keys.length > maxKey()) {
        let up, right;
        const isLeafSplit = cur.leaf;
        if (isLeafSplit) {
          const keep = leafLeftMore ? Math.ceil(M / 2) : Math.floor(M / 2);
          up = cur.keys[keep];
          const oddNote = M % 2 ? `（m 是奇數，左右差一個，這裡讓${leafLeftMore ? "左" : "右"}半多一個）` : "";
          r.push(frame(`葉子 ${S(cur)} 有 ${cur.keys.length} 個 key，超過上限 m − 1 = ${maxKey()} → <b>溢位</b>，要分裂：左邊留 ${keep} 個、右邊 ${cur.keys.length - keep} 個搬到新葉子${oddNote}。`, ln("splitLeaf(x, up, right);"), { ns: { [cur.id]: "active" }, st: { [k]: "new" } }));
          right = mkNode(cur.keys.slice(keep), [], true);
          cur.keys = cur.keys.slice(0, keep);
        } else {
          const mid = upRight ? Math.floor(M / 2) : Math.floor((M - 1) / 2);
          up = cur.keys[mid];
          const evenNote = M % 2 === 0 ? `（m 是偶數，中間有兩個 key，這裡用${upRight ? "右" : "左"}中位）` : "";
          r.push(frame(`內部節點 ${S(cur)} 有 ${cur.keys.length} 個 key，超過上限 ${maxKey()} → <b>溢位</b>，要分裂：第 ${mid + 1} 個 key <b>${up}</b> 「<b>移</b>」上去${evenNote}，左邊留 ${mid} 個、右邊 ${cur.keys.length - mid - 1} 個。`, ln("splitInner(x, up, right);"), { ns: { [cur.id]: "active" }, ist: { [up]: "visited" } }));
          right = mkNode(cur.keys.slice(mid + 1), cur.kids.slice(mid + 1), false);
          cur.keys = cur.keys.slice(0, mid);
          cur.kids = cur.kids.slice(0, mid + 1);
        }
        let parent;
        if (d === 0) {
          root = parent = mkNode([up], [cur, right], false);
          grew = true;
        } else {
          const [p, pi] = path[d - 1];
          p.keys.splice(pi, 0, up);
          p.kids.splice(pi + 1, 0, right);
          parent = p;
        }
        const pid = "i" + up;
        if (isLeafSplit) {
          // 先把上去的那一份畫在右葉第一個 key 的正上方（看起來是從葉子「複製」出來的），下一格再滑進父節點
          r.push(frame(`新葉子 ${S(right)} 接進鏈結串列（${S(cur)} → ${S(right)}）。右半的第一個 key <b>${up}</b> 「<b>複製</b>」一份往上送：資料只能在葉子，所以葉子裡的 ${up} 要留著，上去的只是路標。`, ln("*up = r->key[0];"), {
            st: { [up]: "new" }, ist: { [up]: "new" }, ns: { [right.id]: "compare" }, ls: { [cur.id]: "compare" },
            move: (id, dd) => (id === pid ? { x: dd.keyPos[up].x, y: dd.keyPos[up].y - LH / 2 } : null),
          }));
        }
        const st = isLeafSplit ? { [up]: "new" } : {}, ist = { [up]: isLeafSplit ? "new" : "visited" };
        if (grew) {
          r.push(frame(`分裂的是根：${up} 自己成為<b>新的根</b>，樹長高一層（只會從根長高，所以葉子永遠在同一層）。${isLeafSplit ? "" : `注意 ${up} 已經不在下一層的內部節點裡了。`}`, ln("根分裂：樹長高一層"), { st, ist, ns: { [cur.id]: "compare", [right.id]: "compare" } }));
          break;
        }
        r.push(frame(`${up} 插進父節點 → ${S(parent)}；${S(cur)}、${S(right)} 掛在它兩側。${isLeafSplit ? "" : `${up} 離開了原本的節點，下面不再有它。`}父節點多了一個 key，要再檢查有沒有溢位。`, ln("insertAt(x, i, upKey, r);"), { st, ist, ns: { [cur.id]: "compare", [right.id]: "compare" } }));
        cur = parent;
        d--;
      }
      const tail = `<br>目前的樹：${esc(treeStr(root))}`;
      if (grew) r.push(frame(`插入 ${k} 完成，樹高變成 ${height(root)} 層。${tail}`, null, { st: { [k]: "found" } }));
      else r.push(frame(`${S(cur)} 有 ${cur.keys.length} 個 key ≤ ${maxKey()}，沒有溢位，插入 ${k} 完成。${tail}`, cur.leaf ? ln("if (x->n <= MAXKEY) return 0;") : lnAfter("if (x->n <= MAXKEY) return 0;", "insertAt(x, i, upKey, r);"), { st: { [k]: "found" } }));
    }

    // ---------- 刪除 ----------
    function innerHas(x, k) { return !!x && !x.leaf && (x.keys.includes(k) || x.kids.some((c) => innerHas(c, k))); }
    function deleteOne(r, k) {
      if (!root || !leafKeys(root).includes(k)) {
        r.push(frame(`${k} 不在葉子裡，不用刪${root && innerHas(root, k) ? `（內部節點的 ${k} 只是舊路標，不是資料）` : ""}。`, ln("找不到")));
        return;
      }
      const path = [];
      const leaf = descend(r, k, "刪除", "while (i < x->n && k >= x->key[i]) i++;", path);
      r.push(frame(`${k} 在葉子 ${S(leaf)}，直接拿掉（資料只在葉子，B+ 樹不必像 B 樹那樣找前驅或後繼來替代）。`, ln("removeAt(x, i);"), { st: { [k]: "removed" }, ns: { [leaf.id]: "compare" } }));
      leaf.keys.splice(leaf.keys.indexOf(k), 1);
      let d = path.length - 1, cur = leaf;
      const minOf = (x) => (x.leaf ? minLeaf() : minInner());
      while (d > 0 && cur.keys.length < minOf(cur)) {
        const [p] = path[d - 1];
        const ci = p.kids.indexOf(cur);
        const L = ci > 0 ? p.kids[ci - 1] : null, R = ci < p.kids.length - 1 ? p.kids[ci + 1] : null;
        const min = minOf(cur), rich = (s) => s && s.keys.length > min;
        const kind = cur.leaf ? "葉子" : "內部節點";
        const sib = [];
        if (L) sib.push(`左兄弟 ${S(L)} 有 ${L.keys.length} 個`);
        if (R) sib.push(`右兄弟 ${S(R)} 有 ${R.keys.length} 個`);
        const sibNs = {}; if (L) sibNs[L.id] = "compare"; if (R) sibNs[R.id] = "compare";
        r.push(frame(`${kind}${cur.keys.length ? " " + S(cur) + " " : ""}剩 ${cur.keys.length} 個 key，少於下限 ${min} → <b>underflow</b>。看同一個父節點底下的相鄰兄弟：${sib.join("、")}（要多於 ${min} 個才借得出來）。`, cur.leaf ? ln("return x->n < MIN_LEAF;") : ln("return x->n < MIN_INNER;"), { ns: Object.assign(sibNs, { [cur.id]: "active" }) }));
        const useL = rich(L) && (leftFirst || !rich(R));
        if (useL || rich(R)) {
          if (cur.leaf) {
            if (useL) {
              const mv = L.keys.pop();
              cur.keys.unshift(mv);
              const old = p.keys[ci - 1];
              p.keys[ci - 1] = cur.keys[0];
              r.push(frame(`向<b>左兄弟借</b>（重新分配）：左兄弟最大的 ${mv} 搬過來；兩個葉子的分界變了，父節點的分隔 key 從 ${old} 改成右邊葉子的新最小值 <b>${mv}</b>。父節點 key 數不變，<b>修正結束</b>。`, ln("p->key[i - 1] = c->key[0];"), { st: { [mv]: "visited" }, ist: { [mv]: "visited" }, ns: { [cur.id]: "compare", [L.id]: "compare" } }));
            } else {
              const mv = R.keys.shift();
              cur.keys.push(mv);
              const old = p.keys[ci];
              p.keys[ci] = R.keys[0];
              r.push(frame(`${L ? "左兄弟借不出來，" : ""}向<b>右兄弟借</b>（重新分配）：右兄弟最小的 ${mv} 搬過來；父節點的分隔 key 從 ${old} 改成右兄弟的新最小值 <b>${R.keys[0]}</b>。父節點 key 數不變，<b>修正結束</b>。`, ln("p->key[i] = R->key[0];"), { st: { [mv]: "visited" }, ist: { [R.keys[0]]: "visited" }, ns: { [cur.id]: "compare", [R.id]: "compare" } }));
            }
          } else if (useL) {
            const sep = p.keys[ci - 1], upk = L.keys[L.keys.length - 1];
            r.push(frame(`內部節點向<b>左兄弟借</b>（rotation，和 B 樹一樣）：分隔 key ${sep} 下來放到最前面，左兄弟最大的 ${upk} 上去當新的分隔 key，左兄弟最右邊的子樹也跟著搬過來。`, ln("p->key[i - 1] = L->key[L->n - 1];"), { ist: { [sep]: "visited", [upk]: "visited" }, ns: { [cur.id]: "active", [L.id]: "compare" } }));
            cur.keys.unshift(sep); p.keys[ci - 1] = L.keys.pop(); cur.kids.unshift(L.kids.pop());
            r.push(frame(`借完：${S(L)}、${S(p)}、${S(cur)} 都合法，<b>修正結束</b>。`, ln("p->key[i - 1] = L->key[L->n - 1];"), { ist: { [sep]: "visited", [upk]: "visited" } }));
          } else {
            const sep = p.keys[ci], upk = R.keys[0];
            r.push(frame(`${L ? "左兄弟借不出來，" : ""}內部節點向<b>右兄弟借</b>（rotation，和 B 樹一樣）：分隔 key ${sep} 下來放到最後面，右兄弟最小的 ${upk} 上去當新的分隔 key，右兄弟最左邊的子樹也跟著搬過來。`, lnAfter("p->key[i] = R->key[0];", "void innerBorrowRight"), { ist: { [sep]: "visited", [upk]: "visited" }, ns: { [cur.id]: "active", [R.id]: "compare" } }));
            cur.keys.push(sep); p.keys[ci] = R.keys.shift(); cur.kids.push(R.kids.shift());
            r.push(frame(`借完：${S(cur)}、${S(p)}、${S(R)} 都合法，<b>修正結束</b>。`, lnAfter("p->key[i] = R->key[0];", "void innerBorrowRight"), { ist: { [sep]: "visited", [upk]: "visited" } }));
          }
          cur = null;
          break;
        }
        // 合併
        const withLeft = L && (leftFirst || !R);
        const A = withLeft ? L : cur, B = withLeft ? cur : R, si = withLeft ? ci - 1 : ci;
        const sep = p.keys[si];
        if (cur.leaf) {
          const total = A.keys.length + B.keys.length;
          r.push(frame(`兄弟都只有 ${min} 個 key，借了換它不足 → <b>合併</b>兩個葉子：${S(A)} + ${S(B)} 共 ${total} 個 key ≤ ${maxKey()}，放得下。父節點的分隔 key ${sep} <b>直接刪掉、不拉下來</b>（葉子層只放資料，路標不用留）。`, ln("if (c->leaf) leafMerge(p, j); else innerMerge(p, j);"), { ist: { [sep]: "removed" }, ns: { [A.id]: "compare", [B.id]: "compare", [cur.id]: "active" } }));
          A.keys = A.keys.concat(B.keys);
          p.keys.splice(si, 1); p.kids.splice(si + 1, 1);
          r.push(frame(`合併成 ${S(A)}，鏈結串列跳過被釋放的葉子。父節點少了 ${sep} → ${p.keys.length ? S(p) : "變成空的"}，要往上再檢查。`, ln("A->next = B->next;"), { ns: { [A.id]: "compare", [p.id]: p.keys.length < (p === root ? 1 : minInner()) ? "active" : "default" } }));
        } else {
          const total = A.keys.length + 1 + B.keys.length;
          r.push(frame(`兄弟都只有 ${min} 個 key → 內部節點<b>合併</b>（和 B 樹一樣）：${withLeft ? "左兄弟" : "自己"} + 分隔 key ${sep} <b>拉下來</b> + ${withLeft ? "自己" : "右兄弟"}，共 ${total} 個 key ≤ ${maxKey()}。內部節點的 key 數要比子指標少 1，所以分隔 key 必須下來。`, ln("if (c->leaf) leafMerge(p, j); else innerMerge(p, j);"), { ist: { [sep]: "visited" }, ns: { [A.id]: "compare", [B.id]: "compare", [cur.id]: "active" } }));
          A.keys = A.keys.concat([sep], B.keys);
          A.kids = A.kids.concat(B.kids);
          p.keys.splice(si, 1); p.kids.splice(si + 1, 1);
          r.push(frame(`合併成 ${S(A)}，父節點 → ${p.keys.length ? S(p) : "變成空的"}，要往上再檢查。`, ln("A->key[A->n] = p->key[i];"), { ist: { [sep]: "visited" }, ns: { [A.id]: "compare", [p.id]: p.keys.length < (p === root ? 1 : minInner()) ? "active" : "default" } }));
        }
        cur = p; d--;
      }
      if (root.keys.length === 0) {
        if (root.leaf) { root = null; r.push(frame(`最後一個 key 被刪掉，樹變成空的。`, ln("樹變矮一層"))); return; }
        root = root.kids[0];
        r.push(frame(`根的 key 被合併光 → 唯一的子節點 ${S(root)} 成為新根，<b>樹變矮一層</b>。`, ln("樹變矮一層"), { ns: { [root.id]: "found" } }));
      }
      // 內部節點裡等於 k 的路標
      if (innerHas(root, k)) {
        if (updateIndex) {
          let x = root, hit = null, rep = null;
          while (x && !x.leaf) {
            let i = 0;
            while (i < x.keys.length && k >= x.keys[i]) i++;
            if (i > 0 && x.keys[i - 1] === k) {
              let q = x.kids[i];
              while (!q.leaf) q = q.kids[0];
              hit = x; rep = q.keys[0];
            }
            x = x.kids[i];
          }
          if (hit) {
            r.push(frame(`內部節點 ${S(hit)} 還有路標 ${k}。採用「更新路標」：換成它右子樹的最小 key，也就是 ${k} 的後繼 <b>${rep}</b>。`, ln("x->key[i - 1] = q->key[0];"), { ist: { [k]: "removed" }, st: { [rep]: "visited" }, ns: { [hit.id]: "compare" } }));
            hit.keys[hit.keys.indexOf(k)] = rep;
          }
        } else {
          r.push(frame(`內部節點裡還有路標 <b>${k}</b>，<b>保留不改</b>：左子樹都 &lt; ${k}、右子樹都 ≥ ${k} 仍然成立，搜尋照樣分得對，不必多寫一次磁碟。`, ln("if (updateIndex) replaceIndex(root, k);"), { ist: { [k]: "compare" } }));
        }
      }
      const okMsg = cur ? (cur === root ? `根至少 1 個 key 就合法` : `${S(cur)} 有 ${cur.keys.length} 個 key ≥ ${minOf(cur)}，沒有 underflow`) : "";
      r.push(frame(`${okMsg ? okMsg + "，" : ""}刪除 ${k} 完成。<br>目前的樹：${esc(treeStr(root))}`, null));
    }

    // ---------- 執行一串操作；畫面放不下就整串取消 ----------
    const strip = (x) => (x ? { keys: x.keys, kids: x.kids.map(strip), leaf: x.leaf } : null);
    const revive = (o) => (o ? mkNode(o.keys, o.kids.map(revive), o.leaf) : null);
    const snapshot = () => JSON.stringify(strip(root));
    const restore = (s) => { root = revive(JSON.parse(s)); };
    function run(kind, keys, intro) {
      const before = snapshot();
      useCode(kind === "insert" ? CODE_INSERT : kind === "delete" ? CODE_DELETE : CODE_SEARCH);
      const r = new Recorder();
      if (kind === "range") rangeOne(r, keys[0], keys[1]);
      else for (const k of keys) {
        if (kind === "insert") insertOne(r, k);
        else if (kind === "delete") deleteOne(r, k);
        else searchOne(r, k);
        if (leafKeys(root).length > MAXN || height(root) > MAXLV) break;
      }
      const n = leafKeys(root).length;
      const tooBig = n > MAXN || height(root) > MAXLV || r.frames.some((f) => f._w + LEFT + 30 > MAXW || f._lv > MAXLV);
      if (tooBig) {
        restore(before);
        message(`${iconHTML("alert")} 這次操作後樹會超過畫面能放的大小（最多 ${MAXN} 個 key、${MAXLV} 層），已取消。可以先按「清空」或刪掉一些 key。`);
        return false;
      }
      if (kind === "insert" || kind === "delete") history.push({ kind, keys: keys.slice() });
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
    function bad(why) {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      message(`${iconHTML("alert")} ${esc(why)}（目前輸入：「${esc(input.value)}」）。`);
      return null;
    }
    function parse() {
      const parts = input.value.split(/[,，、\s]+/).filter((s) => s !== "");
      const nums = parts.map((s) => (/^-?\d+$/.test(s) ? Number(s) : NaN));
      if (!parts.length) return bad("請先輸入 key");
      if (nums.some((v) => !Number.isInteger(v) || v < 0 || v > 999)) return bad("key 要是 0～999 的整數，多個 key 用逗號或空白隔開");
      if (parts.length > 15) return bad("一次最多 15 個 key");
      return nums;
    }
    ui.button(player, "insert", () => { const v = parse(); if (v) run("insert", v); });
    ui.button(player, "delete", () => { const v = parse(); if (v) run("delete", v); });
    ui.button(player, "search", () => { const v = parse(); if (v) run("search", v); });
    ui.button(player, "range [a,b]", () => {
      const v = parse();
      if (!v) return;
      if (v.length !== 2) return bad("range 要輸入兩個數 a,b，例如 22,58");
      if (v[0] > v[1]) return bad("range 的 a 要 ≤ b");
      run("range", v);
    });
    input.addEventListener("keydown", (e) => e.key === "Enter" && player.toolbar.querySelector(".vop").click());

    // 換 order：用新的 order 重做之前的所有操作（直接造出來的例子改成依層序插入葉子的 key）
    function replay() {
      const ops = history;
      history = [];
      root = null;
      ops.forEach((op) => {
        const r = new Recorder();
        if (op.kind === "plant") {
          const ks = leafKeys(build(op.spec));
          ks.forEach((k) => insertOne(r, k));
          history.push({ kind: "insert", keys: ks });
        } else {
          op.keys.forEach((k) => (op.kind === "insert" ? insertOne(r, k) : deleteOne(r, k)));
          history.push(op);
        }
      });
    }
    sel.addEventListener("change", () => {
      const old = M, want = Number(sel.value);
      const before = snapshot(), hist = history.slice();
      M = want;
      const had = history.length;
      replay();
      const test = finish([frame("", null)]);
      if (test.w > MAXW || height(root) > MAXLV || leafKeys(root).length > MAXN) {
        M = old; sel.value = String(old); restore(before); history = hist;
        message(`${iconHTML("alert")} 用 order ${want} 重建時樹太大、畫面放不下，已改回 order ${old}。`);
        updParity();
        return;
      }
      updParity();
      message(had ? `已改成 <b>order ${M}</b>：用新的 order 從空樹<b>依序重做之前的操作</b>（直接造出來的例子改成由小到大插入它的資料），得到上面這棵樹。<br>目前的樹：${esc(treeStr(root))}`
        : `已改成 <b>order ${M}</b>：內部節點最多 ${M} 個子，葉子 ${minLeaf()}～${maxKey()} 個 key。輸入 key 後按 insert。`);
    });

    const leafBtn = ui.button(player, "", () => {
      leafLeftMore = !leafLeftMore;
      updParity();
      message(`m 是奇數時，溢位的葉子有 m 個 key，分不平均；改成讓<b>${leafLeftMore ? "左半多一個（左 ⌈m/2⌉、右 ⌊m/2⌋）" : "右半多一個（左 ⌊m/2⌋、右 ⌈m/2⌉）"}</b>。複製上去的永遠是右半的第一個 key。`);
    }, "ghost");
    const evenBtn = ui.button(player, "", () => {
      upRight = !upRight;
      updParity();
      message(`m 是偶數時，溢位的內部節點有 m 個 key、中間有兩個；改成上推<b>${upRight ? "右中位（第 m/2 + 1 個）" : "左中位（第 m/2 個）"}</b>。`);
    }, "ghost");
    const idxBtn = ui.button(player, "", () => {
      updateIndex = !updateIndex;
      idxBtn.textContent = updateIndex ? "刪除後路標：更新" : "刪除後路標：保留";
      message(updateIndex ? `刪除後如果內部節點還有被刪的 key 當路標，改成<b>換成它的後繼</b>（右子樹最小的 key），樹裡就不會留下已刪除的值。`
        : `刪除後內部節點的路標<b>保留不改</b>（預設）：舊路標仍能正確分路，省下一次寫回。`);
    }, "ghost");
    idxBtn.textContent = "刪除後路標：保留";
    idxBtn.title = "刪除的 key 若也是內部節點的路標，要不要換成後繼";
    const sibBtn = ui.button(player, "", () => {
      leftFirst = !leftFirst;
      sibBtn.textContent = leftFirst ? "借：先看左兄弟" : "借：先看右兄弟";
      message(`underflow 時改成<b>先看${leftFirst ? "左" : "右"}兄弟</b>：兩邊都能借時借${leftFirst ? "左" : "右"}邊；都不能借時優先和${leftFirst ? "左" : "右"}兄弟合併。`);
    }, "ghost");
    sibBtn.textContent = "借：先看左兄弟";
    sibBtn.title = "underflow 時先向哪一邊的兄弟借或合併";
    function updParity() {
      leafBtn.textContent = leafLeftMore ? "奇數 m 葉子分裂：左多" : "奇數 m 葉子分裂：右多";
      leafBtn.disabled = M % 2 === 0;
      leafBtn.title = M % 2 === 0 ? "m 是偶數時葉子剛好平分，這個選項沒有作用" : "m 是奇數時葉子分裂哪一半多一個";
      evenBtn.textContent = upRight ? "偶數 m 內部分裂：右中位" : "偶數 m 內部分裂：左中位";
      evenBtn.disabled = M % 2 === 1;
      evenBtn.title = M % 2 === 1 ? "m 是奇數時中位數只有一個，這個選項沒有作用" : "m 是偶數時內部節點分裂要上推哪一個 key";
    }

    function setM(m) { M = m; sel.value = String(m); updParity(); }
    function resetRules() {
      if (!leafLeftMore) leafBtn.click();
      if (upRight) evenBtn.click();
      if (updateIndex) idxBtn.click();
      if (!leftFirst) sibBtn.click();
    }
    function example(m, spec, kind, keys, intro) {
      setM(m);
      resetRules();
      root = spec ? build(spec) : null;
      history = spec ? [{ kind: "plant", spec }] : [];
      input.value = keys.join(",");
      run(kind, keys, intro);
    }
    const EX_INS = [[25, 45, 65], [[[5, 15]], [[25, 35]], [[45, 55]], [[65, 75, 85]]]];
    const EX_BIG = [[35], [[[25], [[[5, 15, 20]], [[25, 30]]]], [[45, 65], [[[35, 40]], [[45, 55]], [[65, 75, 85]]]]]];
    ui.button(player, "例：複製 vs 移上去", () => example(4, EX_INS, "insert", [20, 30, 40], "order 4：插入 20、30 都不會溢位；插入 40 時葉子分裂（35 複製上去），父節點跟著溢位（35 移上去成為新根）。"), "ghost");
    ui.button(player, "例：借與合併", () => example(4, EX_BIG, "delete", [35, 30, 15], "order 4（葉子至少 2 個 key）：刪 35 → 葉子合併，根的路標 35 保留；刪 30 → 向左兄弟借；刪 15 → 葉子合併、內部節點再合併，樹變矮。"), "ghost");
    ui.button(player, "例：range query", () => example(4, EX_BIG, "range", [22, 58], "範圍查詢 [22, 58]：先從根找到 22 該在的葉子，再沿著葉子的鏈結往右掃。"), "ghost");
    ui.button(player, "例：order 3 建樹", () => example(3, null, "insert", [10, 20, 30, 40, 50, 60, 70], "order 3（每個節點最多 2 個 key）從空樹依序插入 10～70：遞增插入時一直在最右邊分裂，插入 70 時葉子分裂引發內部節點分裂，樹長到 3 層。"), "ghost");
    ui.button(player, "清空", () => { root = null; history = []; message("樹已清空。輸入一個或多個 key（用逗號隔開）後按 insert。"); }, "ghost");

    // 初始示範：order 4，插入 20, 30, 40（最後一次葉子分裂 + 內部節點分裂）
    setM(4);
    root = build(EX_INS);
    history = [{ kind: "plant", spec: EX_INS }];
    input.value = "20,30,40";
    useCode(CODE_INSERT);
    const r0 = new Recorder();
    [20, 30, 40].forEach((k) => insertOne(r0, k));
    history.push({ kind: "insert", keys: [20, 30, 40] });
    const demo = finish(r0.frames).frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：order 4 的 B+ 樹依序插入 20, 30, 40。<br>" + demo[0].caption;
    player.load(demo, { autoplay: false });

    // 給自動測試用：用目前的規則跑一串操作，回傳樹的字串（不影響畫面）
    rootEl._bptTest = (m, flags, ops) => {
      const save = [M, leafLeftMore, upRight, updateIndex, leftFirst, root, history];
      M = m; [leafLeftMore, upRight, updateIndex, leftFirst] = flags.map(Boolean); root = null;
      const r = new Recorder(), out = [];
      ops.forEach((o) => { if (o > 0) insertOne(r, o); else deleteOne(r, -o); out.push(treeStr(root)); });
      [M, leafLeftMore, upRight, updateIndex, leftFirst, root, history] = save;
      return out;
    };
  });
})();
