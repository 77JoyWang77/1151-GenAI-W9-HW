/* =====================================================================
   Binomial Heap（二項式堆積）主題的視覺化
   - binomial-heap : 每次合併版（insert／delete-min 像二進位加法進位）與延後合併版
                     （insert 只串進 root list，delete-min 才 consolidate）；decrease-key、delete
   - 靜態圖：B0～B4 的遞迴定義、n 的二進位與樹的組成、union 前後、extract-min 拆出 H'
   每棵樹用分組色 tone 依 degree 上色：B0 = g1、B1 = g2、B2 = g3、B3 = g4（CLAUDE.md 9.4）
   ===================================================================== */
(function () {
  "use strict";
  const { Player, ui, register, esc, iconHTML, figure } = window.DSViz;

  // CODE 由 .work/gen_code.py 從 code/data-structures/binomial-heap.c 抽出，不要手改
  // CODE-BEGIN
  const CODE = {
    ins: [
      "void insert(Node **h, int key) {",
      "  *h = heapUnion(*h, newNode(key));           /* 新節點是一棵 B_0 */",
      "}",
      "",
      "/* 像二進位加法：同一個 degree 最多三棵（a 的、b 的、進位） */",
      "Node *heapUnion(Node *a, Node *b) {",
      "  Node *head = NULL, **tail = &head, *carry = NULL;",
      "  while (a != NULL || b != NULL || carry != NULL) {",
      "    int k = INT_MAX;                          /* 這一輪處理的 degree（目前最小的） */",
      "    if (a != NULL && a->degree < k) k = a->degree;",
      "    if (b != NULL && b->degree < k) k = b->degree;",
      "    if (carry != NULL && carry->degree < k) k = carry->degree;",
      "    Node *t[3];",
      "    int c = 0;",
      "    if (a != NULL && a->degree == k) { t[c++] = a; a = a->sibling; }",
      "    if (b != NULL && b->degree == k) { t[c++] = b; b = b->sibling; }",
      "    if (carry != NULL) { t[c++] = carry; carry = NULL; }",
      "    if (c == 1) {                             /* 1：直接放進結果，沒有進位 */",
      "      *tail = t[0]; t[0]->sibling = NULL; tail = &t[0]->sibling;",
      "    } else if (c == 2) {                      /* 1 + 1 = 10：link 成 B_(k+1) 當進位 */",
      "      carry = link(t[0], t[1]);",
      "    } else {                                  /* 1 + 1 + 1 = 11：留下進位那棵，另兩棵 link */",
      "      *tail = t[2]; t[2]->sibling = NULL; tail = &t[2]->sibling;",
      "      carry = link(t[0], t[1]);",
      "    }",
      "  }",
      "  return head;",
      "}",
      "",
      "/* 兩棵 degree 相同的樹合成一棵：根比較大的接到根比較小的底下 */",
      "Node *link(Node *a, Node *b) {",
      "  if (b->key < a->key) { Node *t = a; a = b; b = t; }",
      "  b->parent = a;",
      "  b->sibling = a->child;                      /* b 成為 a 最左邊的孩子 */",
      "  a->child = b;",
      "  a->degree++;                                /* B_k + B_k = B_(k+1) */",
      "  return a;",
      "}",
    ],
    ext: [
      "int extractMin(Node **h) {",
      "  if (*h == NULL) { printf(\"Heap Empty\\n\"); exit(1); }",
      "  Node *m = findMin(*h), *prev = NULL;",
      "  for (Node *x = *h; x != m; x = x->sibling) prev = x;",
      "  if (prev == NULL) *h = m->sibling;          /* 把 m 從 root list 拿掉 */",
      "  else prev->sibling = m->sibling;",
      "  Node *rev = NULL;                           /* m 的孩子 B_(k-1)…B_0 反轉成 B_0…B_(k-1) */",
      "  for (Node *c = m->child; c != NULL; ) {",
      "    Node *next = c->sibling;",
      "    c->parent = NULL;",
      "    c->sibling = rev;",
      "    rev = c;",
      "    c = next;",
      "  }",
      "  int key = m->key;",
      "  free(m);",
      "  *h = heapUnion(*h, rev);                    /* 孩子們本身就是一個 binomial heap */",
      "  return key;",
      "}",
      "",
      "Node *findMin(Node *h) {                      /* 最小值一定在某個根上 */",
      "  Node *m = h;",
      "  for (Node *x = h; x != NULL; x = x->sibling)",
      "    if (x->key < m->key) m = x;",
      "  return m;",
      "}",
      "",
      "/* 像二進位加法：同一個 degree 最多三棵（a 的、b 的、進位） */",
      "Node *heapUnion(Node *a, Node *b) {",
      "  Node *head = NULL, **tail = &head, *carry = NULL;",
      "  while (a != NULL || b != NULL || carry != NULL) {",
      "    int k = INT_MAX;                          /* 這一輪處理的 degree（目前最小的） */",
      "    if (a != NULL && a->degree < k) k = a->degree;",
      "    if (b != NULL && b->degree < k) k = b->degree;",
      "    if (carry != NULL && carry->degree < k) k = carry->degree;",
      "    Node *t[3];",
      "    int c = 0;",
      "    if (a != NULL && a->degree == k) { t[c++] = a; a = a->sibling; }",
      "    if (b != NULL && b->degree == k) { t[c++] = b; b = b->sibling; }",
      "    if (carry != NULL) { t[c++] = carry; carry = NULL; }",
      "    if (c == 1) {                             /* 1：直接放進結果，沒有進位 */",
      "      *tail = t[0]; t[0]->sibling = NULL; tail = &t[0]->sibling;",
      "    } else if (c == 2) {                      /* 1 + 1 = 10：link 成 B_(k+1) 當進位 */",
      "      carry = link(t[0], t[1]);",
      "    } else {                                  /* 1 + 1 + 1 = 11：留下進位那棵，另兩棵 link */",
      "      *tail = t[2]; t[2]->sibling = NULL; tail = &t[2]->sibling;",
      "      carry = link(t[0], t[1]);",
      "    }",
      "  }",
      "  return head;",
      "}",
      "",
      "/* 兩棵 degree 相同的樹合成一棵：根比較大的接到根比較小的底下 */",
      "Node *link(Node *a, Node *b) {",
      "  if (b->key < a->key) { Node *t = a; a = b; b = t; }",
      "  b->parent = a;",
      "  b->sibling = a->child;                      /* b 成為 a 最左邊的孩子 */",
      "  a->child = b;",
      "  a->degree++;                                /* B_k + B_k = B_(k+1) */",
      "  return a;",
      "}",
    ],
    dec: [
      "void decreaseKey(Node *x, int k) {",
      "  if (k > x->key) { printf(\"new key is greater\\n\"); return; }",
      "  x->key = k;",
      "  Node *y = x->parent;",
      "  while (y != NULL && x->key < y->key) {      /* 比父節點小就交換 key，往上浮 */",
      "    int t = x->key; x->key = y->key; y->key = t;",
      "    x = y;",
      "    y = x->parent;",
      "  }",
      "}",
      "",
      "void deleteNode(Node **h, Node *x) {",
      "  decreaseKey(x, INT_MIN);                    /* 先變成 −∞，浮到根 */",
      "  extractMin(h);                              /* 再當成最小值拿掉 */",
      "}",
    ],
    lazy: [
      "void lazyInsert(LazyHeap *h, int key) {",
      "  append(h, newNode(key));                    /* 不做任何合併 */",
      "}",
      "",
      "void append(LazyHeap *h, Node *x) {           /* 接到 root list 尾端，O(1) */",
      "  x->sibling = NULL;",
      "  if (h->head == NULL) h->head = x;",
      "  else h->tail->sibling = x;",
      "  h->tail = x;",
      "  if (h->min == NULL || x->key < h->min->key) h->min = x;",
      "}",
      "",
      "int lazyDeleteMin(LazyHeap *h) {",
      "  Node *m = h->min, *prev = NULL;",
      "  if (m == NULL) { printf(\"Heap Empty\\n\"); exit(1); }",
      "  for (Node *x = h->head; x != m; x = x->sibling) prev = x;",
      "  if (prev == NULL) h->head = m->sibling;     /* 把 m 從 root list 拿掉 */",
      "  else prev->sibling = m->sibling;",
      "  if (h->tail == m) h->tail = prev;",
      "  Node *rev = NULL;                           /* 孩子反轉成 degree 遞增 */",
      "  for (Node *c = m->child; c != NULL; ) {",
      "    Node *next = c->sibling;",
      "    c->parent = NULL;",
      "    c->sibling = rev;",
      "    rev = c;",
      "    c = next;",
      "  }",
      "  int key = m->key;",
      "  free(m);",
      "  h->min = NULL;",
      "  Node *rest = h->head;                       /* 剩下的根和孩子們排成一條 */",
      "  h->head = h->tail = NULL;",
      "  while (rest != NULL) { Node *n = rest->sibling; append(h, rest); rest = n; }",
      "  while (rev != NULL) { Node *n = rev->sibling; append(h, rev); rev = n; }",
      "  consolidate(h);",
      "  return key;",
      "}",
      "",
      "void consolidate(LazyHeap *h) {               /* 同 degree 的樹兩兩合併 */",
      "  Node *table[MAXDEG] = { NULL };             /* table[d]：目前 degree 為 d 的那棵 */",
      "  Node *x = h->head;",
      "  while (x != NULL) {",
      "    Node *next = x->sibling;",
      "    while (table[x->degree] != NULL) {        /* 已有同 degree 的樹：link，degree + 1 */",
      "      Node *o = table[x->degree];",
      "      table[x->degree] = NULL;",
      "      x = link(o, x);",
      "    }",
      "    table[x->degree] = x;",
      "    x = next;",
      "  }",
      "  h->head = h->tail = h->min = NULL;          /* 依 degree 遞增重建 root list */",
      "  for (int d = 0; d < MAXDEG; d++)",
      "    if (table[d] != NULL) append(h, table[d]);",
      "}",
      "",
      "/* 兩棵 degree 相同的樹合成一棵：根比較大的接到根比較小的底下 */",
      "Node *link(Node *a, Node *b) {",
      "  if (b->key < a->key) { Node *t = a; a = b; b = t; }",
      "  b->parent = a;",
      "  b->sibling = a->child;                      /* b 成為 a 最左邊的孩子 */",
      "  a->child = b;",
      "  a->degree++;                                /* B_k + B_k = B_(k+1) */",
      "  return a;",
      "}",
    ],
  };
  // CODE-END

  // 行號用內容找（CLAUDE.md 9.5）；after：從含有 after 的那一行之後開始找
  const L = (key, s, after) => {
    const c = CODE[key];
    const from = after ? c.findIndex((l) => l.includes(after)) : 0;
    const i = c.findIndex((l, k) => k >= from && l.includes(s));
    return i < 0 ? null : i + 1;
  };

  // ---------- 資料模型：節點 { id, key, ch: [由 degree 大到小的孩子] } ----------
  let uid = 0;
  const mk = (key) => ({ id: "n" + uid++, key, ch: [] });
  const deg = (t) => t.ch.length;
  const K = (k) => (k === -Infinity ? "−∞" : String(k));
  function link(a, b) {                       // 和 C 的 link() 相同：b 比較小才交換
    if (b.key < a.key) [a, b] = [b, a];
    a.ch.unshift(b);                          // b 成為 a 最左邊（degree 最大）的孩子
    return a;
  }
  const size = (t) => 1 + t.ch.reduce((s, c) => s + size(c), 0);
  const total = (roots) => roots.reduce((s, t) => s + size(t), 0);
  function each(t, f, parent) { f(t, parent); t.ch.forEach((c) => each(c, f, t)); }
  function find(roots, key) {
    let hit = null;
    roots.forEach((t) => each(t, (x, p) => { if (!hit && x.key === key) hit = { x, p }; }));
    return hit;
  }
  function parentOf(roots, node) {
    let hit = null;
    roots.forEach((t) => each(t, (x, p) => { if (x === node) hit = p; }));
    return hit;
  }
  const keysOf = (roots) => { const s = []; roots.forEach((t) => each(t, (x) => s.push(x.key))); return s; };
  const bin = (n) => (n ? n.toString(2) : "0");
  const tone = (k) => "g" + ((k % 6) + 1);

  // ---------- 版面：每棵樹佔 wcol 欄，根放在孩子們的正中間 ----------
  const wcol = (t) => (t.ch.length ? t.ch.reduce((s, c) => s + wcol(c), 0) : 1);
  const GAP = 0.45;
  /** items: [{ t, tag, st }] 由左到右；o: { W, y0, lh, r, bottom, maxCw, pre, st } */
  function drawRow(items, o) {
    const nodes = [], edges = [], labels = [], pos = {};
    if (!items.length) return { nodes, edges, labels, pos, span: [o.W / 2, o.W / 2] };
    const cols = items.reduce((s, it) => s + wcol(it.t), 0) + GAP * (items.length - 1);
    const x0b = o.x0 != null ? o.x0 : 20, avail = (o.x1 != null ? o.x1 : o.W - 20) - x0b;
    const cw = Math.min(o.maxCw || 46, avail / cols);
    let x = x0b + (avail - cols * cw) / 2;
    const pre = o.pre || "";
    items.forEach((it) => {
      const k = deg(it.t), tn = tone(k);
      const st = (n) => (o.st && o.st[n.id]) || it.st || "default";
      (function place(t, xs, d) {
        let cx;
        if (!t.ch.length) cx = xs + cw / 2;
        else {
          let xx = xs;
          const cs = t.ch.map((c) => { const p = place(c, xx, d + 1); xx += wcol(c) * cw; return p; });
          cx = (cs[0] + cs[cs.length - 1]) / 2;
        }
        const y = o.y0 + d * o.lh;
        pos[t.id] = { x: cx, y };
        nodes.push({ id: pre + t.id, label: K(t.key), x: cx, y, r: o.r || 17, tone: tn, state: st(t) });
        t.ch.forEach((c) => edges.push({ from: pre + t.id, to: pre + c.id, tone: tn }));
        return cx;
      })(it.t, x, 0);
      const rx = pos[it.t.id].x;
      if (o.bottom != null) labels.push({ id: pre + "deg-" + it.t.id, x: rx, y: o.bottom, text: "B" + k, cls: "strong" });
      if (it.tag) labels.push({ id: pre + "tag-" + it.t.id, x: rx, y: o.y0 - 32, text: it.tag, cls: "title" });
      it.x0 = x; it.x1 = x + wcol(it.t) * cw;
      x += (wcol(it.t) + GAP) * cw;
    });
    return { nodes, edges, labels, pos, span: [items[0].x0, items[items.length - 1].x1] };
  }

  // ---------- 靜態圖 ----------
  // spec：[key, 孩子 spec…]，孩子由 degree 大到小
  function build(spec) {
    const [k, ...cs] = Array.isArray(spec) ? spec : [spec];
    const n = mk(k);
    n.ch = cs.map(build);
    return n;
  }
  function tree(k, base) {                    // 依定義遞迴產生 B_k，key 依前序編號
    let next = base;
    return (function go(kk) {
      const n = mk(next++);
      for (let i = kk - 1; i >= 0; i--) n.ch.push(go(i));
      return n;
    })(k);
  }
  const merge = (...ps) => ({ nodes: ps.flatMap((p) => p.nodes), edges: ps.flatMap((p) => p.edges), labels: ps.flatMap((p) => p.labels || []) });

  figure("binomial-heap-trees", () => {
    const sm = [0, 1, 2, 3].map((k) => ({ t: tree(k, 1) }));
    const a = drawRow(sm, { W: 780, x0: 10, x1: 330, y0: 80, lh: 48, r: 15, bottom: 300, maxCw: 36, pre: "a" });
    // B4 = 兩棵 B3：右邊那棵（g4）的根接成左邊那棵（g5）根的最左孩子
    const b4 = tree(4, 1), sub = b4.ch[0];          // 最左孩子那棵 B3 是「接上來」的那一棵
    const b = drawRow([{ t: b4 }], { W: 780, x0: 345, x1: 640, y0: 80, lh: 48, r: 15, bottom: 300, maxCw: 38, pre: "b" });
    const inR = new Set(); each(sub, (x) => inR.add("b" + x.id));
    b.nodes.forEach((n) => { n.tone = inR.has(n.id) ? "g4" : "g5"; });
    b.edges.forEach((e) => { e.tone = inR.has(e.to) ? "g4" : "g5"; });
    const cnt = [1, 4, 6, 4, 1];
    const lv = cnt.map((c, d) => ({ id: "lv" + d, x: 652, y: 80 + d * 48, text: `深度 ${d}：${c} = C(4, ${d})`, anchor: "start" }));
    const m = merge(a, b);
    return {
      width: 780, height: 330, nodes: m.nodes, edges: m.edges,
      labels: [
        ...m.labels, ...lv,
        { id: "ta", x: 155, y: 24, text: "(a) B0～B3", cls: "title" },
        { id: "tb", x: 560, y: 24, text: "(b) B4 = 兩棵 B3（較大的根接到較小的根底下）", cls: "title" },
      ],
    };
  });

  figure("binomial-heap-binary", () => {
    // n = 13 = 1101₂：B3、B2、B0 各一棵，沒有 B1
    const t3 = build([2, [5, [9, 14], 7], [4, 11], 8]), t2 = build([3, [6, 12], 10]), t0 = build(1);
    const a = drawRow([{ t: t3 }, { t: t2 }], { W: 780, x0: 40, x1: 520, y0: 80, lh: 50, r: 16, bottom: 270, maxCw: 52 });
    const c = drawRow([{ t: t0 }], { W: 780, x0: 640, x1: 720, y0: 80, lh: 50, r: 16, bottom: 270, maxCw: 52 });
    const m = merge(a, c);
    const bx = { 3: a.pos[t3.id].x, 2: a.pos[t2.id].x, 1: 580, 0: c.pos[t0.id].x };
    const bits = [3, 2, 1, 0].map((k) => ({ id: "bit" + k, x: bx[k], y: 300, text: k === 1 ? "0" : "1", cls: k === 1 ? "warn" : "ok" }));
    m.nodes.push({ id: "ghost1", label: "", shape: "box", w: 34, h: 34, x: 580, y: 80, state: "ghost" });
    return {
      width: 780, height: 330, nodes: m.nodes, edges: m.edges,
      labels: [
        ...m.labels, ...bits,
        { id: "g1", x: 580, y: 270, text: "（無 B1）", cls: "warn" },
        { id: "t", x: 390, y: 24, text: "n = 13 = 1101₂ → B3 + B2 + B0（8 + 4 + 1）", cls: "title" },
        { id: "m", x: bx[0], y: 40, text: "最小值 1 在 B0", cls: "ok" },
      ],
    };
  });

  // 用和動畫相同的 union 規則算出來，圖和文字才會一致
  function unionPlain(A, B) {
    let a = A.slice(), b = B.slice(), carry = null;
    const res = [];
    while (a.length || b.length || carry) {
      const k = Math.min(a.length ? deg(a[0]) : 99, b.length ? deg(b[0]) : 99, carry ? deg(carry) : 99);
      const t = [];
      if (a.length && deg(a[0]) === k) t.push(a.shift());
      if (b.length && deg(b[0]) === k) t.push(b.shift());
      if (carry) { t.push(carry); carry = null; }
      if (t.length === 1) res.push(t[0]);
      else if (t.length === 2) carry = link(t[0], t[1]);
      else { res.push(t[2]); carry = link(t[0], t[1]); }
    }
    return res;
  }
  const insertAll = (keys) => keys.reduce((h, k) => unionPlain(h, [mk(k)]), []);
  const desc = (roots) => roots.slice().sort((x, y) => deg(y) - deg(x));

  figure("binomial-heap-union", () => {
    const H1 = insertAll([6, 9, 3, 12, 8, 15, 4]), H2 = insertAll([7, 2, 10]);
    const a = drawRow(desc(H1).map((t) => ({ t, tag: "H" })), { W: 780, x0: 20, x1: 420, y0: 76, lh: 46, r: 15, bottom: 200, maxCw: 46, pre: "a" });
    const b = drawRow(desc(H2).map((t) => ({ t, tag: "H'" })), { W: 780, x0: 480, x1: 760, y0: 76, lh: 46, r: 15, bottom: 200, maxCw: 46, pre: "b" });
    const R = unionPlain(H1, H2);
    const r = drawRow(desc(R).map((t) => ({ t })), { W: 780, x0: 160, x1: 620, y0: 270, lh: 46, r: 15, bottom: 430, maxCw: 46, pre: "r" });
    const m = merge(a, b, r);
    return {
      width: 780, height: 456, nodes: m.nodes, edges: m.edges,
      labels: [
        ...m.labels,
        { id: "t1", x: 390, y: 18, text: "H：n = 7 = 111₂　　H'：n = 3 = 011₂", cls: "title" },
        { id: "t2", x: 390, y: 232, text: "union(H, H')：111 + 011 = 1010₂ = 10 → B3 + B1", cls: "title" },
      ],
    };
  });

  figure("binomial-heap-extract", () => {
    // 成大 114 的 11 個 key，delete-min 一次後（4 已刪除），再刪最小值 5
    const H0 = insertAll([10, 20, 30, 40, 50, 60, 70, 5, 4, 15, 16]);
    const H = unionPlain(H0.filter((t) => t.key !== 4), H0.find((t) => t.key === 4).ch.slice().reverse());
    const big = H.find((t) => t.key === 5), rest = H.filter((t) => t !== big);
    const st = {}; st[big.id] = "removed";
    const a = drawRow(desc(H).map((t) => ({ t })), { W: 780, x0: 140, x1: 640, y0: 64, lh: 44, r: 15, bottom: 226, maxCw: 46, pre: "a", st });
    const kids = big.ch.slice().reverse();           // B0、B1、B2：反轉成 degree 遞增
    const hB = drawRow(desc(rest).map((t) => ({ t, tag: "H" })), { W: 780, x0: 10, x1: 110, y0: 304, lh: 44, r: 15, bottom: 460, maxCw: 46, pre: "h" });
    const kB = drawRow(desc(kids).map((t) => ({ t, tag: "H'" })), { W: 780, x0: 120, x1: 360, y0: 304, lh: 44, r: 15, bottom: 460, maxCw: 46, pre: "k" });
    const R = unionPlain(rest, kids);
    const rB = drawRow(desc(R).map((t) => ({ t })), { W: 780, x0: 470, x1: 770, y0: 304, lh: 44, r: 15, bottom: 460, maxCw: 46, pre: "r" });
    const m = merge(a, hB, kB, rB);
    return {
      width: 780, height: 484, nodes: m.nodes, edges: m.edges,
      labels: [
        ...m.labels,
        { id: "t1", x: 390, y: 18, text: "(a) 最小值 5 是 B3 的根（紅色）", cls: "title" },
        { id: "t2", x: 190, y: 250, text: "(b) 拿掉 5：孩子們組成 H'", cls: "title" },
        { id: "ar", x: 415, y: 374, text: "union →", cls: "strong" },
        { id: "t3", x: 620, y: 250, text: "(c) union(H, H') 的結果", cls: "title" },
      ],
    };
  });

  // ---------- 互動動畫 ----------
  const W = 840, HGT = 380, Y0 = 166, LH = 52, BOTTOM = Y0 + 3 * LH + 34, MAXN = 15;
  const ROW = { W, y0: Y0, lh: LH, r: 17, bottom: BOTTOM, maxCw: 46 };
  const BITX = (k) => 118 + (3 - k) * 30;

  register("binomial-heap", function (root) {
    let lazy = false;
    let heap = [];                            // 每次合併版：degree 遞增；延後合併版：root list 順序

    const player = new Player(root, {
      title: "Binomial Heap 二項式堆積",
      width: W, height: HGT, wide: true,
      code: CODE.ins,
      legend: [["g1", "B0"], ["g2", "B1"], ["g3", "B2"], ["g4", "B3"], ["compare", "比較中"], ["new", "剛 link"], ["visited", "已放進結果"], ["found", "最小值"], ["removed", "將被刪除"], ["active", "改 key"]],
    });

    // bits：[[列名, {degree: "1" | "0"}]]，畫在左上角，和二進位直式加法一樣對齊
    function bitLabels(rows) {
      const out = [{ id: "bh", x: 20, y: 18, text: "degree", cls: "title", anchor: "start" }];
      [3, 2, 1, 0].forEach((k) => out.push({ id: "bh" + k, x: BITX(k), y: 18, text: "B" + k, cls: "title" }));
      rows.forEach(([name, bits], r) => {
        out.push({ id: "br" + r, x: 20, y: 42 + r * 22, text: name, anchor: "start" });
        [3, 2, 1, 0].forEach((k) => { if (bits[k]) out.push({ id: `b${r}-${k}`, x: BITX(k), y: 42 + r * 22, text: bits[k], cls: "strong" }); });
      });
      return out;
    }
    const bitsOf = (roots) => { const b = {}; [0, 1, 2, 3].forEach((k) => (b[k] = "0")); roots.forEach((t) => (b[deg(t)] = "1")); return b; };
    const nBits = (n) => { const b = {}; [0, 1, 2, 3].forEach((k) => (b[k] = (n >> k) & 1 ? "1" : "0")); return b; };

    /** items 由左到右；o: { st, bits, info, min, groups: [[文字, 起 item, 迄 item]] } */
    function frame(caption, line, items, o = {}) {
      const r = drawRow(items, Object.assign({}, ROW, { st: o.st }));
      const labels = r.labels;
      if (o.bits) labels.push(...bitLabels(o.bits));
      if (o.info) labels.push({ id: "info", x: o.bits ? 300 : 20, y: 18, text: o.info, anchor: "start" });
      (o.groups || []).forEach(([text, a, b], i) => {
        if (a > b || !items[a]) return;
        labels.push({ id: "grp" + i, x: (items[a].x0 + items[b].x1) / 2, y: Y0 - 58, text, cls: "title" });
      });
      if (!items.length) labels.push({ id: "empty", x: W / 2, y: Y0 + 40, text: "（空的 heap）" });
      const pointers = o.min ? [{ id: "pmin", label: "min", target: o.min.id, dir: "up", state: "found" }] : [];
      return { nodes: r.nodes, edges: r.edges, labels, pointers, caption, line };
    }
    const show = (roots, o = {}) => (lazy ? roots : desc(roots)).map((t) => ({ t, tag: o.tag && o.tag(t), st: o.st && o.st(t) }));
    const minOf = (roots) => roots.reduce((m, t) => (!m || t.key < m.key ? t : m), null);
    const stTree = (trees, s) => { const st = {}; trees.forEach((t) => each(t, (x) => (st[x.id] = s))); return st; };
    const lazyInfo = (roots) => `root list：${roots.length} 棵，n = ${total(roots)}`;
    const restFrame = (caption, line) => (lazy
      ? frame(caption, line, show(heap), { info: lazyInfo(heap), min: minOf(heap) })
      : frame(caption, line, show(heap), { bits: [["n = " + total(heap), nBits(total(heap))]] }));

    // ---- 每次合併版的 union：像直式加法，由 degree 0 往上，一次處理一個 degree ----
    // compact：insert 用，只有 link 時才出一個畫面
    function unionFrames(out, A, B, o) {
      let a = A.slice(), b = B.slice(), carry = null;
      const res = [], rowC = {}, rowR = {};
      let lastK = -1;
      const tagOf = new Map();
      A.forEach((t) => tagOf.set(t, o.tagA)); B.forEach((t) => tagOf.set(t, o.tagB));
      const rows = () => [[o.nameA, o.bitsA], [o.nameB, o.bitsB], ["進位", Object.assign({}, rowC)], ["結果", Object.assign({}, rowR)]];
      const items = (st) => {
        const all = [...res.map((t) => ({ t, st: "visited" })), ...a.map((t) => ({ t, tag: tagOf.get(t) })), ...b.map((t) => ({ t, tag: tagOf.get(t) }))];
        if (carry) all.push({ t: carry, tag: "進位" });
        all.forEach((it) => { if (st && st.has(it.t)) it.st = st.get(it.t); });
        return all.sort((x, y) => deg(y.t) - deg(x.t));
      };
      const U = (s, after) => L(o.code, s, after || "Node *heapUnion(");
      while (a.length || b.length || carry) {
        const k = Math.min(a.length ? deg(a[0]) : 99, b.length ? deg(b[0]) : 99, carry ? deg(carry) : 99);
        const t = [], from = [];
        if (a.length && deg(a[0]) === k) { t.push(a[0]); from.push(o.nameA); }
        if (b.length && deg(b[0]) === k) { t.push(b[0]); from.push(o.nameB); }
        if (carry) { t.push(carry); from.push("進位"); }
        const roots = t.map((x) => K(x.key)).join("、");
        for (let j = lastK + 1; j < k; j++) if (!rowR[j]) rowR[j] = "0";   // 中間沒有樹的位數，結果是 0
        lastK = k;
        if (t.length === 1) {
          if (!o.compact) {
            const m = new Map([[t[0], "visited"]]);
            if (a[0] === t[0]) a.shift(); else if (b[0] === t[0]) b.shift(); else carry = null;
            res.push(t[0]); rowR[k] = "1";
            out.push(frame(`degree ${k}：只有 1 棵（來自${from[0] === "進位" ? "進位" : " " + from[0]}，根 ${roots}）→ 直接放進結果，這一位是 1，<b>沒有進位</b>。`, U("1：直接放進結果"), items(m), { bits: rows() }));
            continue;
          }
          if (a[0] === t[0]) a.shift(); else if (b[0] === t[0]) b.shift(); else carry = null;
          res.push(t[0]); rowR[k] = "1";
          continue;
        }
        if (!o.compact) out.push(frame(`degree ${k}：有 ${t.length} 棵 B${k}（${from.join("、")}，根 ${roots}），1 + 1${t.length === 3 ? " + 1 = 11" : " = 10"}，要進位。`, U("if (a != NULL && a->degree == k)"), items(new Map(t.map((x) => [x, "compare"]))), { bits: rows() }));
        if (a[0] === t[0] || a[0] === t[1]) a.shift();
        if (b[0] === t[0] || b[0] === t[1]) b.shift();
        carry = null;
        let kept = "";
        if (t.length === 3) { res.push(t[2]); rowR[k] = "1"; kept = `留下原本的進位（根 ${K(t[2].key)}）放進結果，`; }
        else rowR[k] = "0";
        const small = t[1].key < t[0].key ? t[1] : t[0], big = small === t[0] ? t[1] : t[0];
        carry = link(t[0], t[1]); rowC[k + 1] = "1";
        const ln = t.length === 3 ? U("carry = link(t[0], t[1]);", "1 + 1 + 1 = 11") : U("carry = link(t[0], t[1]);", "1 + 1 = 10");
        out.push(frame(`${kept}link 兩棵 B${k}：${K(small.key)} &lt; ${K(big.key)}，<b>${K(small.key)} 當根</b>、${K(big.key)} 變成它最左邊的孩子 → 一棵 B${k + 1}，成為進位。`, o.compact ? [ln, L(o.code, "a->degree++;")] : ln, items(new Map([[carry, "new"]])), { bits: rows() }));
      }
      return res;
    }

    // ---- 每次合併版 ----
    function eagerInsert(out, key, last) {
      const n0 = total(heap), x = mk(key);
      const rowsHead = [["原本 n = " + n0, nBits(n0)], ["+ 1", { 0: "1" }]];
      const carries = (() => { let c = 0, n = n0; while (n & 1) { c++; n >>= 1; } return c; })();
      out.push(frame(`insert ${K(key)}：新節點是一棵 B0。n：${n0} → ${n0 + 1}（${bin(n0)} + 1 = ${bin(n0 + 1)}），${carries ? `最低的 ${carries} 位是 1，會進位 ${carries} 次，也就是 link ${carries} 次` : "最低位是 0，<b>不用進位</b>，直接放進 root list"}。`, L("ins", "*h = heapUnion(*h, newNode(key));"),
        [...show(heap), { t: x, tag: "新", st: "new" }].sort((p, q) => deg(q.t) - deg(p.t)), { bits: [...rowsHead, ["進位", {}], ["結果", nBits(n0 + 1)]] }));
      heap = unionFrames(out, heap, [x], { code: "ins", compact: true, nameA: "原本 n = " + n0, nameB: "+ 1", bitsA: nBits(n0), bitsB: { 0: "1" }, tagA: "", tagB: "新" });
      if (last) out.push(restFrame(`完成：n = ${total(heap)} = ${bin(total(heap))}₂，共 ${heap.length} 棵樹（${desc(heap).map((t) => "B" + deg(t)).join("、")}），每種 degree 最多一棵。`, null));
    }

    function eagerExtract(out) {
      const C = (s, after) => L("ext", s, after);
      out.push(frame(`delete-min：最小值一定在某棵樹的根上，逐一比較 root list 的 ${heap.length} 個根：${heap.map((t) => K(t.key)).join("、")}。`, C("if (x->key < m->key) m = x;"), show(heap, { st: () => "compare" }), { bits: [["n = " + total(heap), nBits(total(heap))]] }));
      const m = minOf(heap);
      out.push(frame(`最小的根是 <b>${K(m.key)}</b>（一棵 B${deg(m)}），把它從 root list 拿掉。`, C("if (prev == NULL) *h = m->sibling;"), show(heap, { st: (t) => (t === m ? "removed" : undefined) }), { bits: [["n = " + total(heap), nBits(total(heap))]] }));
      const rest = heap.filter((t) => t !== m), kids = m.ch.slice().reverse();
      const n1 = total(rest), n2 = kids.reduce((s, t) => s + size(t), 0);
      const items = [...rest.map((t) => ({ t, tag: "H" })), ...kids.map((t) => ({ t, tag: "H'" }))].sort((p, q) => deg(q.t) - deg(p.t));
      out.push(frame(kids.length
        ? `${K(m.key)} 的孩子是 ${m.ch.map((t) => "B" + deg(t)).join("、")}，反轉成 degree 遞增後本身就是一個 binomial heap <b>H'</b>（${n2} 個 = ${bin(n2)}₂）；剩下的樹是 H（${n1} 個 = ${bin(n1)}₂）。接著 union(H, H')。`
        : `${K(m.key)} 是 B0，沒有孩子，H' 是空的；剩下的樹就是結果。`, C("Node *rev = NULL;"), items, { bits: [["H", bitsOf(rest)], ["H'", bitsOf(kids)]] }));
      heap = unionFrames(out, rest, kids, { code: "ext", compact: false, nameA: "H", nameB: "H'", bitsA: bitsOf(rest), bitsB: bitsOf(kids), tagA: "H", tagB: "H'" });
      out.push(restFrame(`完成：取出 ${K(m.key)}。n = ${total(heap)} = ${bin(total(heap))}₂，剩 ${heap.length} 棵樹${heap.length ? "（" + desc(heap).map((t) => "B" + deg(t)).join("、") + "）" : ""}。`, C("*h = heapUnion(*h, rev);")));
      return m.key;
    }

    // ---- 延後合併版 ----
    function lazyInsert(out, key) {
      const x = mk(key), old = minOf(heap);
      heap.push(x);
      out.push(frame(`insert ${K(key)}：接到 root list 尾端，<b>不做任何合併</b>，O(1)。${old && key >= old.key ? `${K(key)} ≥ min ${K(old.key)}，min 指標不動。` : "它是目前最小的，min 指標指向它。"}`, [L("lazy", "append(h, newNode(key));"), L("lazy", "if (h->head == NULL) h->head = x;")],
        show(heap, { st: (t) => (t === x ? "new" : undefined) }), { info: lazyInfo(heap), min: minOf(heap) }));
    }

    function lazyDelete(out) {
      const C = (s, after) => L("lazy", s, after);
      const m = minOf(heap);
      out.push(frame(`delete-min：min 指標直接指到最小的根 <b>${K(m.key)}</b>，把它從 root list 拿掉。`, C("if (prev == NULL) h->head = m->sibling;"), show(heap, { st: (t) => (t === m ? "removed" : undefined) }), { info: lazyInfo(heap), min: m }));
      const kids = m.ch.slice().reverse();
      heap = heap.filter((t) => t !== m).concat(kids);
      out.push(frame(`${kids.length ? `${K(m.key)} 的 ${kids.length} 個孩子（${kids.map((t) => "B" + deg(t)).join("、")}）接到 root list 尾端。` : `${K(m.key)} 沒有孩子。`}現在 root list 有 ${heap.length} 棵，接著 consolidate：由左到右取出每棵樹，table[d] 記住目前 degree 為 d 的那棵。`, C("while (rev != NULL)"), show(heap, { st: (t) => (kids.includes(t) ? "new" : undefined) }), { info: lazyInfo(heap) }));
      const table = [], todo = heap.slice();
      const items = (cur, st) => {
        const tb = table.filter(Boolean).map((t) => ({ t, st: "visited" }));
        const it = [...tb];
        if (cur) it.push({ t: cur, tag: "x", st });
        todo.forEach((t) => it.push({ t }));
        const groups = [];
        if (tb.length) groups.push(["table", 0, tb.length - 1]);
        if (todo.length) groups.push(["待處理", it.length - todo.length, it.length - 1]);
        return { it, groups };
      };
      const D = (s) => C(s, "void consolidate(");
      while (todo.length) {
        let x = todo.shift(), links = 0;
        while (table[deg(x)]) {
          const d = deg(x), o = table[d];
          table[d] = null;
          const small = x.key < o.key ? x : o, big = small === x ? o : x;
          x = link(o, x); links++;
          const placed = table[deg(x)] ? `table[${deg(x)}] 也有一棵，繼續 link。` : `table[${deg(x)}] 是空的，放進去。`;
          const v = items(x, "new");
          out.push(frame(`table[${d}] 已有 B${d}（根 ${K(o.key)}）→ link：${K(small.key)} &lt; ${K(big.key)}，${K(small.key)} 當根，變成 B${d + 1}。${placed}`, [D("x = link(o, x);"), L("lazy", "a->degree++;")], v.it, { info: lazyInfo([...table.filter(Boolean), x, ...todo]), groups: v.groups }));
        }
        if (!links) {
          const v = items(x, "compare");
          out.push(frame(`取出 B${deg(x)}（根 ${K(x.key)}）：table[${deg(x)}] 是空的，直接放進去。`, D("table[x->degree] = x;"), v.it, { info: lazyInfo([...table.filter(Boolean), x, ...todo]), groups: v.groups }));
        }
        table[deg(x)] = x;
      }
      heap = table.filter(Boolean);
      out.push(frame(`consolidate 完成：依 degree 遞增重建 root list，順便找出新的 min = ${heap.length ? K(minOf(heap).key) : "（空）"}。取出 ${K(m.key)}，剩 ${heap.length} 棵（${heap.map((t) => "B" + deg(t)).join("、") || "無"}），每種 degree 最多一棵。`, D("if (table[d] != NULL) append(h, table[d]);"), show(heap), { info: lazyInfo(heap), min: minOf(heap) }));
      return m.key;
    }

    // ---- decrease-key（兩版相同）：比父節點小就交換 key，往上浮 ----
    function decreaseFrames(out, x, k) {
      const C = (s) => L("dec", s);
      const st1 = {}; st1[x.id] = "active";
      const oldKey = x.key;
      x.key = k;
      out.push(heapFrame(`decrease-key：把 ${K(oldKey)} 改成 <b>${K(k)}</b>。只有變小才能改，改完可能比父節點小，要往上浮。`, C("x->key = k;"), st1));
      let p = parentOf(heap, x);
      while (p && x.key < p.key) {
        const st = {}; st[x.id] = "active"; st[p.id] = "compare";
        out.push(heapFrame(`${K(x.key)} &lt; 父節點 ${K(p.key)}，違反 min tree 性質 → 交換兩個 key。`, C("while (y != NULL && x->key < y->key) {"), st));
        [x.id, p.id] = [p.id, x.id];
        [x.key, p.key] = [p.key, x.key];
        const st2 = {}; st2[p.id] = "active";
        out.push(heapFrame(`交換後 ${K(p.key)} 往上一層，${K(x.key)} 往下一層；樹的形狀不變。`, C("int t = x->key; x->key = y->key; y->key = t;"), st2));
        x = p; p = parentOf(heap, x);
      }
      const st3 = {}; st3[x.id] = "found";
      out.push(heapFrame(p ? `${K(x.key)} ≥ 父節點 ${K(p.key)}，停止。最多往上 ⌊log₂ n⌋ 層，O(log n)。` : `${K(x.key)} 已經是根，停止。${lazy ? "（延後合併版順便更新 min 指標）" : ""}`, C("while (y != NULL && x->key < y->key) {"), st3));
      return x;
    }
    const heapFrame = (caption, line, st) => (lazy
      ? frame(caption, line, show(heap), { st, info: lazyInfo(heap), min: minOf(heap) })
      : frame(caption, line, show(heap), { st, bits: [["n = " + total(heap), nBits(total(heap))]] }));

    // ---------- 輸入 ----------
    const input = ui.input(player, { placeholder: "例：10 20 30", value: "", width: 150 });
    function parseKeys(s) {
      const parts = s.trim().split(/[\s,，]+/).filter(Boolean);
      if (!parts.length) return { err: "請輸入 0～99 的整數，多個數字用空白隔開。" };
      const vs = [];
      for (const p of parts) {
        if (!/^\d+$/.test(p) || Number(p) > 99) return { err: `「${esc(p)}」不是 0～99 的整數。` };
        vs.push(Number(p));
      }
      return { vs };
    }
    function flash() { input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700); }
    const msg = (text) => { flash(); player.load([restFrame(`${iconHTML("alert")} ${text}`, null)], { autoplay: false }); };
    const setCode = (k) => player.setCode(CODE[k]);

    function runInsert(vs, reset) {
      if (reset) heap = [];
      const have = new Set(keysOf(heap));
      for (const v of vs) {
        if (have.has(v)) return msg(`${v} 已經在 heap 裡（或重複輸入）。為了讓每個節點看得出是誰，key 不可重複。`);
        have.add(v);
      }
      if (total(heap) + vs.length > MAXN) return msg(`畫面最多放 ${MAXN} 個節點（4 層、degree ≤ 3）；目前已有 ${total(heap)} 個，最多還能加 ${MAXN - total(heap)} 個。`);
      const out = [];
      if (reset || vs.length > 1) out.push(restFrame(`${reset ? "從空的 heap 開始，" : ""}依序 insert ${vs.join("、")}（${lazy ? "延後合併版：只串進 root list" : "每次合併版：每插入一個就做一次「二進位加 1」"}）。`, null));
      vs.forEach((v, i) => (lazy ? lazyInsert(out, v) : eagerInsert(out, v, i === vs.length - 1)));
      if (lazy && vs.length > 1) out.push(restFrame(`完成：root list 有 ${heap.length} 棵，全部是 B0。延後合併版要等到 delete-min 才合併。`, null));
      setCode(lazy ? "lazy" : "ins");
      player.load(out);
    }
    function runDelete() {
      if (!heap.length) return msg("heap 是空的，沒有東西可以刪。先 insert 幾個數字。");
      const out = [];
      lazy ? lazyDelete(out) : eagerExtract(out);
      setCode(lazy ? "lazy" : "ext");
      player.load(out);
    }
    function runDecrease() {
      const r = parseKeys(input.value);
      if (r.err) return msg("decrease-key 請輸入「原本的 key 新的 key」，例如 50 3。");
      if (r.vs.length !== 2) return msg("decrease-key 要輸入兩個數字：原本的 key 和新的 key，例如 50 3。");
      const [a, b] = r.vs, hit = find(heap, a);
      if (!hit) return msg(`heap 裡沒有 ${a}。`);
      if (b >= a) return msg(`新的 key 要比原本小（${b} ≥ ${a}）。decrease-key 只能減少。`);
      if (find(heap, b)) return msg(`${b} 已經在 heap 裡，key 不可重複。`);
      const out = [];
      decreaseFrames(out, hit.x, b);
      setCode("dec");
      player.load(out);
    }
    function runRemove() {
      const r = parseKeys(input.value);
      if (r.err || r.vs.length !== 1) return msg("delete 請輸入一個要刪除的 key，例如 30。");
      const hit = find(heap, r.vs[0]);
      if (!hit) return msg(`heap 裡沒有 ${r.vs[0]}。`);
      const out = [];
      out.push(heapFrame(`delete ${r.vs[0]}：先 decrease-key 成 −∞，讓它浮到根，再做一次 delete-min。`, L("dec", "decreaseKey(x, INT_MIN);"), { [hit.x.id]: "removed" }));
      decreaseFrames(out, hit.x, -Infinity);
      const more = [];
      lazy ? lazyDelete(more) : eagerExtract(more);
      more.forEach((f) => (f.line = L("dec", "extractMin(h);")));   // 右側是 deleteNode()，拿掉的過程都對應到這一行
      more[more.length - 1].caption = more[more.length - 1].caption.replace("取出 −∞", `刪除 ${r.vs[0]}（已變成 −∞ 並取出）`);
      out.push(...more);
      setCode("dec");
      player.load(out);
    }

    ui.button(player, "insert", () => {
      const r = parseKeys(input.value);
      if (r.err) return msg(r.err);
      if (r.vs.length !== 1) return msg("insert 一次輸入一個數字；一串數字請按「依序 insert」。");
      runInsert(r.vs, false);
    });
    ui.button(player, "依序 insert", () => {
      const r = parseKeys(input.value);
      if (r.err) return msg(r.err);
      runInsert(r.vs, false);
    }, "ghost");
    ui.button(player, "delete-min", runDelete);
    ui.button(player, "decrease-key", runDecrease, "ghost");
    ui.button(player, "delete", runRemove, "ghost");
    ui.button(player, "例子：成大 114", () => { input.value = "10 20 30 40 50 60 70 5 4 15 16"; runInsert([10, 20, 30, 40, 50, 60, 70, 5, 4, 15, 16], true); }, "ghost");
    const modeBtn = ui.button(player, "切換：延後合併版", () => { lazy = !lazy; demo(true); }, "ghost");
    ui.button(player, "清空", () => { heap = []; player.load([restFrame("heap 已清空。輸入數字按 insert，或輸入一串數字按「依序 insert」。", null)], { autoplay: false }); }, "ghost");
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { const r = parseKeys(input.value); if (r.err) msg(r.err); else runInsert(r.vs, false); } });

    function demo(changed) {
      modeBtn.textContent = lazy ? "切換：每次合併版" : "切換：延後合併版";
      heap = [];
      const out = [];
      const keys = [10, 20, 30, 40, 50, 60, 70, 5, 4, 15, 16];
      out.push(restFrame(`從空的 heap 開始，依序 insert ${keys.join("、")}${lazy ? "，最後做一次 delete-min" : ""}。`, null));
      if (lazy) { keys.forEach((v) => lazyInsert(out, v)); lazyDelete(out); setCode("lazy"); }
      else { keys.forEach((v, i) => eagerInsert(out, v, i === keys.length - 1)); setCode("ins"); }
      out[0].caption = iconHTML("play") + (changed ? ` 已切換成<b>${lazy ? "延後合併版" : "每次合併版"}</b>。` : "") + " 按播放看示範；之後可以接著按 delete-min、decrease-key（輸入「原 key 新 key」），或輸入自己的數字。<br>" + out[0].caption;
      player.load(out, { autoplay: false });
    }
    demo(false);
  });
})();
