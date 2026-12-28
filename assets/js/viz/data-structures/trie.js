/* Trie 字典樹：靜態圖 + 字串 trie 動畫（insert / search / prefix / delete，可切換壓縮檢視）
   + 二進位 key 動畫（Digital Search Tree / Compressed Binary Trie / Patricia） */
(function () {
  const { Player, register, figure, ui, esc, iconHTML } = window.DSViz;

  // @@CODE@@
  // 以下程式碼由 code/data-structures/trie.c 原封不動抽出（.work/gen_code.py）
  const CODE_INSERT = ["void insert(TrieNode *root, const char *w) {", "    TrieNode *p = root;", "    for (int i = 0; w[i] != '\\0'; i++) {", "        int c = w[i] - 'a';", "        if (p->child[c] == NULL)", "            p->child[c] = newNode();     /* 沒有這條路：開一個新節點 */", "        p = p->child[c];                 /* 有就沿用：共用前綴 */", "    }", "    p->isEnd = 1;                        /* 標記：有一個字在這裡結束 */", "}"];
  const CODE_SEARCH = ["/* 沿著 s 一個字元一個字元往下走，回傳最後到達的節點；路斷了回傳 NULL */", "TrieNode *walk(TrieNode *root, const char *s) {", "    TrieNode *p = root;", "    for (int i = 0; s[i] != '\\0'; i++) {", "        p = p->child[s[i] - 'a'];", "        if (p == NULL) return NULL;      /* 沒有這個字元的子節點 */", "    }", "    return p;", "}", "", "int search(TrieNode *root, const char *w) {", "    TrieNode *p = walk(root, w);", "    return p != NULL && p->isEnd;        /* 路要走得完，而且要有結束標記 */", "}", "", "int startsWith(TrieNode *root, const char *pre) {", "    return walk(root, pre) != NULL;      /* 只要路走得完就好，不看結束標記 */", "}"];
  const CODE_PREFIX = ["/* 沿著 s 一個字元一個字元往下走，回傳最後到達的節點；路斷了回傳 NULL */", "TrieNode *walk(TrieNode *root, const char *s) {", "    TrieNode *p = root;", "    for (int i = 0; s[i] != '\\0'; i++) {", "        p = p->child[s[i] - 'a'];", "        if (p == NULL) return NULL;      /* 沒有這個字元的子節點 */", "    }", "    return p;", "}", "", "/* 前序走訪：先看自己是不是字尾，再依 a → z 拜訪子節點，印出的字就是字典序 */", "void collect(TrieNode *p, char buf[], int depth) {", "    if (p->isEnd) {", "        buf[depth] = '\\0';", "        printf(\" %s\", buf);", "    }", "    for (int c = 0; c < SIGMA; c++)", "        if (p->child[c] != NULL) {", "            buf[depth] = (char)('a' + c);", "            collect(p->child[c], buf, depth + 1);", "        }", "}", "", "/* 自動完成：列出所有以 pre 開頭的字 */", "void listPrefix(TrieNode *root, const char *pre) {", "    char buf[64];", "    TrieNode *p = walk(root, pre);", "    if (p == NULL) return;               /* 沒有任何字以 pre 開頭 */", "    strcpy(buf, pre);", "    collect(p, buf, (int)strlen(pre));", "}"];
  const CODE_DELETE = ["int hasChild(const TrieNode *p) {", "    for (int c = 0; c < SIGMA; c++)", "        if (p->child[c] != NULL) return 1;", "    return 0;", "}", "", "/* 刪除 w；回傳 1 代表 p 已經沒有用、被釋放了，父節點要把指標清成 NULL */", "int removeRec(TrieNode *p, const char *w, int depth) {", "    if (w[depth] == '\\0') {", "        p->isEnd = 0;                    /* 走到字尾：先拿掉結束標記 */", "    } else {", "        int c = w[depth] - 'a';", "        if (p->child[c] == NULL) return 0;          /* 路斷了：這個字不在 trie 裡 */", "        if (removeRec(p->child[c], w, depth + 1))", "            p->child[c] = NULL;                     /* 子節點被清掉了 */", "    }", "    if (depth > 0 && !p->isEnd && !hasChild(p)) {   /* 不是別的字的字尾、也沒有小孩 */", "        free(p);", "        return 1;                                   /* 往回清：告訴父節點 */", "    }", "    return 0;", "}"];
  const CODE_DST = ["DNode *dstInsert(DNode *root, const char *k) {", "    DNode **pp = &root;", "    int d = 1;", "    while (*pp != NULL) {", "        if (strcmp((*pp)->key, k) == 0) return root;     /* 已存在 */", "        pp = bit(k, d) ? &(*pp)->right : &(*pp)->left;  /* 第 d 層看第 d 個 bit */", "        d++;", "    }", "    *pp = newD(k);                                     /* 走到空位就放進去 */", "    return root;", "}", "", "DNode *dstSearch(DNode *t, const char *k) {", "    for (int d = 1; t != NULL; d++) {", "        if (strcmp(t->key, k) == 0) return t;          /* 每個節點都比一次整個 key */", "        t = bit(k, d) ? t->right : t->left;", "    }", "    return NULL;", "}", "", "/* 刪除 k：不是葉子時，拿它子樹裡任何一個葉子的 key 來補位 */", "DNode *dstDelete(DNode *root, const char *k) {", "    DNode **pp = &root;", "    int d = 1;", "    while (*pp != NULL && strcmp((*pp)->key, k) != 0) {", "        pp = bit(k, d) ? &(*pp)->right : &(*pp)->left;", "        d++;", "    }", "    if (*pp == NULL) return root;                  /* 找不到 */", "    DNode *x = *pp, **lp = pp;", "    while ((*lp)->left != NULL || (*lp)->right != NULL)     /* 往下找一個葉子 */", "        lp = (*lp)->left != NULL ? &(*lp)->left : &(*lp)->right;", "    DNode *leaf = *lp;", "    if (leaf != x) strcpy(x->key, leaf->key);      /* 子樹裡的 key 前幾個 bit 都符合 x 的位置 */", "    *lp = NULL;", "    free(leaf);", "    return root;", "}"];
  const CODE_CBT = ["/* keys 已經由小到大排好；from 之前的 bit 大家都一樣 */", "CNode *buildCompressed(char keys[][KEYLEN], int n, int from) {", "    if (n == 1) return newC(0, keys[0]);           /* 只剩一個 key：element node */", "    int b = from;", "    while (sameBit(keys, n, b)) b++;               /* 跳過大家都一樣的 bit：這就是「壓縮」 */", "    int m = 0;", "    while (bit(keys[m], b) == 0) m++;              /* 第 b 個 bit 是 0 的排在前面 */", "    CNode *x = newC(b, NULL);", "    x->left = buildCompressed(keys, m, b + 1);", "    x->right = buildCompressed(keys + m, n - m, b + 1);", "    return x;", "}", "", "CNode *cSearch(CNode *t, const char *k) {", "    while (t != NULL && t->bitNumber > 0)          /* branch node：看第 bitNumber 個 bit */", "        t = bit(k, t->bitNumber) ? t->right : t->left;", "    if (t != NULL && strcmp(t->key, k) == 0) return t;   /* 到 element node 才比一次 key */", "    return NULL;", "}"];
  const CODE_PAT_INS = ["/* t 是 header；回傳搜尋停下來的節點，呼叫的人還要再比一次 key */", "PNode *patSearch(PNode *t, const char *k) {", "    if (t == NULL) return NULL;", "    PNode *p = t, *q = t->left;", "    while (q->bitNumber > p->bitNumber) {          /* bit number 變大：還在往下走 */", "        p = q;", "        q = bit(k, q->bitNumber) ? q->right : q->left;", "    }", "    return q;                                      /* 沒變大：碰到回指，停下來 */", "}", "", "int firstDiff(const char *a, const char *b) {", "    int i = 1;", "    while (bit(a, i) == bit(b, i)) i++;", "    return i;                                      /* 第一個不同的 bit */", "}", "", "void patInsert(PNode **t, const char *k) {", "    if (*t == NULL) {                              /* 空樹：header 放第一個 key */", "        *t = newP(k, 0);", "        (*t)->left = *t;", "        return;", "    }", "    PNode *last = patSearch(*t, k);", "    if (strcmp(last->key, k) == 0) return;         /* 已存在 */", "    int i = firstDiff(k, last->key);               /* 新節點要看的 bit */", "    PNode *p = *t, *q = (*t)->left;", "    while (q->bitNumber > p->bitNumber && q->bitNumber < i) {", "        p = q;                                     /* 停在 bit number ≥ i 或回指的地方 */", "        q = bit(k, q->bitNumber) ? q->right : q->left;", "    }", "    PNode *z = newP(k, i);", "    if (bit(k, i)) { z->left = q; z->right = z; }  /* 第 i bit 是 1：自己在右邊 */", "    else { z->left = z; z->right = q; }            /* 第 i bit 是 0：自己在左邊 */", "    if (p == *t) p->left = z;                      /* header 只用 left */", "    else if (bit(k, p->bitNumber)) p->right = z;", "    else p->left = z;", "}"];
  const CODE_PAT_DEL = ["/* 把 from 裡指向 old 的那個指標改成 now */", "void repoint(PNode *from, PNode *old, PNode *now) {", "    if (from->left == old) from->left = now;", "    else from->right = now;", "}", "", "void patDelete(PNode **t, const char *k) {", "    if (*t == NULL) return;", "    PNode *x = NULL, *y = *t, *q = (*t)->left;     /* x 是 y 的父節點，y 是最後一個節點 */", "    while (q->bitNumber > y->bitNumber) {", "        x = y;", "        y = q;", "        q = bit(k, q->bitNumber) ? q->right : q->left;", "    }", "    if (strcmp(q->key, k) != 0) return;            /* 找不到 */", "    if (x == NULL) {                               /* 只剩 header 一個節點 */", "        free(*t);", "        *t = NULL;", "        return;", "    }", "    /* y 裡沒有被這次搜尋用到的那個指標 */", "    PNode *other = (y->bitNumber > 0 && bit(k, y->bitNumber)) ? y->left : y->right;", "    if (q == y) {                                  /* 情況一：k 所在的節點有指向自己的指標 */", "        repoint(x, y, other);                      /* 直接拿掉，父節點接到另一個指標 */", "        free(y);", "        return;", "    }", "    /* 情況二：把 y 的 key 搬進 q，再拿掉 y */", "    if (other != y) {                              /* 找出回指 y 的節點，改成回指 q */", "        PNode *a = y, *b = other;", "        while (b->bitNumber > a->bitNumber) {", "            a = b;", "            b = bit(y->key, b->bitNumber) ? b->right : b->left;", "        }", "        repoint(a, y, q);", "    }", "    strcpy(q->key, y->key);", "    repoint(x, y, other == y ? q : other);", "    free(y);", "}"];
  // @@END@@

  // 行號用內容找；同一行出現好幾次時，找 after 那一行之後的第一次
  const lnOf = (code) => (s, after) => {
    const a = after ? code.findIndex((l) => l.includes(after)) : -1;
    return code.findIndex((l, i) => i > a && l.includes(s)) + 1;
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const PRI = ["removed", "new", "compare", "active", "found", "visited"];
  const pick = (states) => PRI.find((s) => states.includes(s)) || "default";

  /* =====================================================================
     第一部分：字串 trie
     模型：{ id, ch, end, kids: { 字元: 節點 } }
     ===================================================================== */
  let UID = 0;
  const mk = (ch) => ({ id: "t" + UID++, ch, end: false, kids: {} });
  const kidsOf = (x) => Object.keys(x.kids).sort().map((c) => x.kids[c]);
  function build(words) {
    const r = mk("");
    words.forEach((w) => {
      let p = r;
      for (const c of w) p = p.kids[c] || (p.kids[c] = mk(c));
      p.end = true;
    });
    return r;
  }
  function wordsOf(x, pre, out) {
    if (x.end) out.push(pre);
    kidsOf(x).forEach((k) => wordsOf(k, pre + k.ch, out));
    return out;
  }
  const countNodes = (x) => 1 + kidsOf(x).reduce((s, k) => s + countNodes(k), 0);
  function countCompressed(x, isRoot) {
    const ks = kidsOf(x);
    if (!isRoot && !x.end && ks.length === 1) return countCompressed(ks[0], false);
    return 1 + ks.reduce((s, k) => s + countCompressed(k, false), 0);
  }

  // 把模型轉成要畫的節點樹；compressed 時，「不是字尾、只有一個小孩」的鏈併成一個節點
  function strItems(root, compressed) {
    function chain(c) {
      const members = [c.id];
      let label = c.ch, cur = c;
      if (compressed) {
        while (!cur.end && kidsOf(cur).length === 1) {
          cur = kidsOf(cur)[0];
          members.push(cur.id);
          label += cur.ch;
        }
      }
      const w = compressed ? Math.max(32, label.length * 9.6 + 14) : 34;
      return { id: c.id, members, label, end: cur.end, w, kids: kidsOf(cur).map(chain) };
    }
    return { id: root.id, members: [root.id], label: "root", end: false, root: true, w: 52, kids: kidsOf(root).map(chain) };
  }
  const SGAP = 10, SLH = 50;
  function measureK(it) {
    const sum = it.kids.reduce((s, k) => s + measureK(k), 0) + SGAP * Math.max(0, it.kids.length - 1);
    return (it._w = Math.max(it.w, sum));
  }
  function placeK(it, left, depth, top, out) {
    let cx;
    if (!it.kids.length) cx = left + it._w / 2;
    else {
      const sum = it.kids.reduce((s, k) => s + k._w, 0) + SGAP * (it.kids.length - 1);
      let l = left + (it._w - sum) / 2;
      const a = l;
      it.kids.forEach((k) => { placeK(k, l, depth + 1, top, out); l += k._w + SGAP; });
      cx = (a + l - SGAP) / 2;
    }
    it.x = cx;
    it.y = top + depth * SLH;
    out.depth = Math.max(out.depth, depth);
  }
  /* 畫一棵字串 trie。st / es：模型節點 id → 節點狀態 / 連到它的邊的狀態 */
  function drawStr(root, opt) {
    const it = strItems(root, opt.compressed);
    const out = { nodes: [], edges: [], depth: 0, w: measureK(it) };
    placeK(it, opt.left, 0, opt.top, out);
    const st = opt.st || {}, es = opt.es || {}, pre = opt.prefix || "";
    (function walk(x, parent) {
      const state = pick(x.members.map((m) => st[m]).filter(Boolean));
      const n = { id: pre + x.id, label: x.label, x: x.x, y: x.y, state };
      if (x.root || opt.compressed) Object.assign(n, { shape: "box", w: x.w, h: 30 });
      else n.r = 17;
      if (x.end) n.tone = "black";
      out.nodes.push(n);
      if (parent) out.edges.push({ from: pre + parent.id, to: pre + x.id, state: es[x.id] || "default" });
      x.kids.forEach((k) => walk(k, x));
    })(it, null);
    return out;
  }

  /* ---------- 靜態圖 ---------- */
  const DEMO = ["cat", "car", "card", "care", "dog", "do"];

  figure("trie-basic", () => {
    const r = build(DEMO);
    const d = drawStr(r, { left: 20, top: 34 });
    const lx = d.w + 70;
    const labels = [
      { id: "t", x: lx, y: 34, text: "存的字（前序走訪 = 字典序）", cls: "title", anchor: "start" },
      ...wordsOf(r, "", []).map((w, i) => ({ id: "w" + i, x: lx, y: 62 + i * 22, text: w, cls: "strong", anchor: "start" })),
      { id: "n", x: lx, y: 210, text: `節點數：${countNodes(r)}（含 root）`, anchor: "start" },
      { id: "e", x: lx, y: 234, text: "黑底 = 有字在這裡結束（isEnd = 1）", anchor: "start" },
      { id: "s", x: lx, y: 258, text: "car、card、care 共用 c→a→r", anchor: "start" },
    ];
    return { width: lx + 230, height: 270, nodes: d.nodes, edges: d.edges, labels };
  });

  figure("trie-child-repr", () => {
    const nodes = [], edges = [], labels = [];
    // (a) 陣列：26 格，只有 c、d 不是 NULL
    labels.push({ id: "ta", x: 20, y: 18, text: "(a) 陣列子節點：每個節點都有 26 格（child[0..25]）", cls: "title", anchor: "start" });
    const CW = 22, X0 = 40;
    labels.push({ id: "ra", x: X0 - 11, y: 62, text: "root 的 child[ ]：", anchor: "start" });
    for (let i = 0; i < 26; i++) {
      const ch = String.fromCharCode(97 + i);
      const on = ch === "c" || ch === "d";
      nodes.push({ id: "a" + ch, label: ch, x: X0 + i * CW, y: 96, shape: "box", w: CW, h: 28, state: on ? "compare" : "muted" });
    }
    nodes.push({ id: "kc", label: "c", x: X0 + 2 * CW, y: 156, r: 16, state: "compare" });
    nodes.push({ id: "kd", label: "d", x: X0 + 3 * CW + 40, y: 156, r: 16, state: "compare" });
    edges.push({ from: "ac", to: "kc", directed: true });
    edges.push({ from: "ad", to: "kd", directed: true });
    labels.push({ id: "na", x: X0 + 6 * CW, y: 156, text: "灰格 = NULL：26 格只用到 2 格，其餘 24 個指標浪費", anchor: "start" });
    // (b) 鏈結：first-child / next-sibling
    labels.push({ id: "tb", x: 20, y: 210, text: "(b) 鏈結子節點：child 指向第一個小孩，next 串起兄弟（依字元排序）", cls: "title", anchor: "start" });
    const B = (id, ch, x, y, end) => nodes.push({ id, label: ch, x, y, r: 17, tone: end ? "black" : undefined });
    nodes.push({ id: "rb", label: "root", x: 60, y: 250, shape: "box", w: 52, h: 28 });
    B("c", "c", 60, 310); B("d", "d", 220, 310);
    B("a", "a", 60, 370); B("o", "o", 220, 370, true);
    B("r", "r", 60, 430, true); B("t", "t", 140, 430, true); B("g", "g", 220, 430, true);
    edges.push({ from: "rb", to: "c", directed: true });
    edges.push({ from: "c", to: "d", directed: true, dashed: true });
    edges.push({ from: "c", to: "a", directed: true });
    edges.push({ from: "d", to: "o", directed: true });
    edges.push({ from: "a", to: "r", directed: true });
    edges.push({ from: "r", to: "t", directed: true, dashed: true });
    edges.push({ from: "o", to: "g", directed: true });
    labels.push({ id: "l1", x: 330, y: 300, text: "實線箭頭 = child（第一個小孩）", anchor: "start" });
    labels.push({ id: "l2", x: 330, y: 324, text: "虛線箭頭 = next（下一個兄弟）", anchor: "start" });
    labels.push({ id: "l3", x: 330, y: 360, text: "存 car、cat、do、dog", anchor: "start" });
    labels.push({ id: "l4", x: 330, y: 384, text: "找 'd'：從 c 沿 next 走一步才到，", anchor: "start" });
    labels.push({ id: "l5", x: 330, y: 406, text: "最多要走 |Σ| 步，但只存在的字元才佔空間", anchor: "start" });
    return { width: 640, height: 460, nodes, edges, labels };
  });

  figure("trie-delete", () => {
    const r1 = build(DEMO), r2 = build(DEMO);
    // (a) 刪 card：只清掉 d（r 還是 car 的字尾）
    const d1n = r1.kids.c.kids.a.kids.r.kids.d;
    d1n.end = false;
    const st1 = { [d1n.id]: "removed", [r1.kids.c.kids.a.kids.r.id]: "found" };
    const a = drawStr(r1, { left: 20, top: 56, st: st1, es: { [d1n.id]: "removed" }, prefix: "a" });
    // (b) 刪 do：只拿掉 o 的結束標記，o 還有小孩 g，不刪節點
    const o = r2.kids.d.kids.o;
    o.end = false;
    const bx = 20 + Math.max(a.w, 250) + 50;
    const b = drawStr(r2, { left: bx, top: 56, st: { [o.id]: "active" }, prefix: "b" });
    const labels = [
      { id: "ta", x: 20, y: 18, text: "(a) 刪除 card", cls: "title", anchor: "start" },
      { id: "tb", x: bx, y: 18, text: "(b) 刪除 do", cls: "title", anchor: "start" },
      { id: "na", x: 20, y: 300, text: "紅：d 不是字尾也沒小孩 → 刪", anchor: "start" },
      { id: "na2", x: 20, y: 322, text: "綠：r 是 car 的字尾 → 停", anchor: "start" },
      { id: "nb", x: bx, y: 300, text: "橘：o 只拿掉結束標記", anchor: "start" },
      { id: "nb2", x: bx, y: 322, text: "o 還有小孩 g → 不刪節點", anchor: "start" },
    ];
    return { width: bx + Math.max(b.w, 250) + 20, height: 336, nodes: [...a.nodes, ...b.nodes], edges: [...a.edges, ...b.edges], labels };
  });

  const ROMAN = ["romane", "romanus", "romulus", "rubens", "ruber", "rubicon"];
  figure("trie-compressed", () => {
    const r = build(ROMAN);
    const d = drawStr(r, { left: 20, top: 34, compressed: true });
    const lx = d.w + 60;
    const labels = [
      { id: "t", x: lx, y: 34, text: "同一組 6 個字", cls: "title", anchor: "start" },
      { id: "n1", x: lx, y: 62, text: `一般 trie：${countNodes(r)} 個節點`, anchor: "start" },
      { id: "n2", x: lx, y: 86, text: `壓縮後：${countCompressed(r, true)} 個節點`, cls: "strong", anchor: "start" },
      { id: "n3", x: lx, y: 118, text: "每個非 root 節點不是字尾，", anchor: "start" },
      { id: "n4", x: lx, y: 140, text: "就至少有 2 個小孩", anchor: "start" },
      { id: "n5", x: lx, y: 172, text: "黑底 = 有字在這裡結束", anchor: "start" },
    ];
    return { width: lx + 200, height: 34 + (d.depth + 1) * SLH, nodes: d.nodes, edges: d.edges, labels };
  });

  /* ---------- 動畫：字串 trie ---------- */
  register("trie-ops", function (rootEl) {
    const player = new Player(rootEl, {
      title: "Trie 字典樹：insert、search、prefix、delete",
      width: 700, height: 360, wide: true, code: CODE_INSERT,
      legend: [["compare", "目前所在節點"], ["visited", "走過的路（共用前綴）"], ["new", "新節點"], ["found", "找到／輸出"], ["active", "只是前綴／拿掉結束標記"], ["removed", "將被刪除"]],
    });
    const L = { ins: lnOf(CODE_INSERT), srch: lnOf(CODE_SEARCH), pre: lnOf(CODE_PREFIX), del: lnOf(CODE_DELETE) };
    let root = build([]);
    let compressed = false;
    let last = null;               // { snaps, code }：切換檢視時用同一組步驟重畫

    const snap = (caption, line, st, es, mark) => ({ root: clone(root), caption, line, st: st || {}, es: es || {}, mark: mark || {} });
    function pathStates(path, last, lastState) {
      const st = {}, es = {};
      path.forEach((id, i) => { st[id] = "visited"; if (i) es[id] = "visited"; });
      if (last) st[last] = lastState || "compare";
      return { st, es };
    }

    function render(snaps) {
      const TOP = 34, LEFT = 16;
      const ds = snaps.map((s) => drawStr(s.root, { left: LEFT, top: TOP, compressed, st: s.st, es: s.es }));
      const tw = Math.max(200, ...ds.map((d) => d.w));
      const depth = Math.max(...ds.map((d) => d.depth));
      const lx = LEFT + tw + 40;
      const W = Math.max(640, lx + 230);
      const rows = Math.max(...snaps.map((s) => wordsOf(s.root, "", []).length));
      const H = Math.max(TOP + depth * SLH + 40, 70 + rows * 22 + 100, 300);
      const frames = snaps.map((s, i) => {
        const words = wordsOf(s.root, "", []);
        const labels = [{ id: "wt", x: lx, y: TOP, text: words.length ? "trie 中的字（前序 = 字典序）" : "trie 是空的", cls: "title", anchor: "start" }];
        words.forEach((w, j) => labels.push({ id: "w:" + w, x: lx, y: TOP + 28 + j * 22, text: w, cls: s.mark[w] || "", anchor: "start" }));
        const y0 = TOP + 28 + rows * 22 + 14;
        labels.push({ id: "c1", x: lx, y: y0, text: `一般 trie：${countNodes(s.root)} 個節點（含 root）${compressed ? "" : "（目前畫法）"}`, anchor: "start" });
        labels.push({ id: "c2", x: lx, y: y0 + 22, text: `壓縮後：${countCompressed(s.root, true)} 個節點${compressed ? "（目前畫法）" : ""}`, anchor: "start" });
        labels.push({ id: "c3", x: lx, y: y0 + 48, text: "黑底 = 有字在這裡結束", anchor: "start" });
        const note = compressed && i === 0 && snaps.length > 1 ? "<br>（壓縮畫法：一條「不是字尾、只有一個小孩」的鏈畫成一個節點；說明文字仍以一個字元為一步，框起來的是那個字元所在的壓縮節點。）" : "";
        return { nodes: ds[i].nodes, edges: ds[i].edges, labels, caption: s.caption + note, line: s.line };
      });
      return { frames, W, H };
    }
    function show(snaps, code, opts) {
      last = { snaps, code };
      player.setCode(code);
      const r = render(snaps);
      player.resize(r.W, r.H);
      player.load(r.frames, opts || {});
    }
    const message = (text, code) => show([snap(text, null)], code || (last ? last.code : CODE_INSERT), { autoplay: false });

    // ---- insert ----
    function opInsert(words) {
      const S = [];
      words.forEach((w) => {
        let p = root;
        const path = [], fresh = {};
        const stOf = (lastId, lastState) => {
          const r = pathStates(path, lastId, lastState);
          Object.keys(fresh).forEach((id) => (r.st[id] = id === lastId ? r.st[id] : "new"));
          return r;
        };
        path.push(p.id);
        let r = stOf(p.id);
        S.push(snap(`插入「<b>${esc(w)}</b>」：p 從 root 出發，一次處理一個字元`, L.ins("TrieNode *p = root;"), r.st, r.es));
        for (let i = 0; i < w.length; i++) {
          const c = w[i], pre = esc(w.slice(0, i + 1));
          if (p.kids[c]) {
            p = p.kids[c];
            path.push(p.id);
            r = stOf(p.id);
            S.push(snap(`第 ${i + 1} 個字元 '${c}'：child['${c}'] 已存在 → 直接走下去。前綴「${pre}」和已經在 trie 裡的字<b>共用</b>，不用開新節點`, [L.ins("if (p->child[c] == NULL)"), L.ins("p = p->child[c];")], r.st, r.es));
          } else {
            const q = mk(c);
            p.kids[c] = q;
            p = q;
            path.push(q.id);
            fresh[q.id] = 1;
            r = stOf(q.id, "new");
            S.push(snap(`第 ${i + 1} 個字元 '${c}'：child['${c}'] 是 NULL → newNode() 開一個新節點（紫色），p 走到新節點`, [L.ins("p->child[c] = newNode();"), L.ins("p = p->child[c];")], r.st, r.es));
          }
        }
        r = stOf(p.id, "found");
        if (p.end) {
          S.push(snap(`「${esc(w)}」本來就在 trie 裡（這個節點已經是黑底），isEnd 設成 1 也不會改變什麼，節點數不變`, L.ins("p->isEnd = 1;"), r.st, r.es));
        } else {
          p.end = true;
          const made = Object.keys(fresh).length;
          S.push(snap(`字元處理完：在最後一個節點標上 isEnd = 1（變成黑底）。「${esc(w)}」長度 ${w.length}，${made === 0 ? "整條路本來就存在（它是別的字的前綴），沒有開新節點，只多一個結束標記" : `這次新開 ${made} 個節點${made < w.length ? `，前 ${w.length - made} 個字元沿用已有的路` : ""}`}`, L.ins("p->isEnd = 1;"), r.st, r.es, { [w]: "ok" }));
        }
      });
      return S;
    }

    // ---- search / prefix 共用：沿著 s 往下走 ----
    function walkSnaps(S, s, Lf, after) {
      let p = root;
      const path = [p.id];
      let r = pathStates(path, p.id);
      S.push(snap(`p 從 root 出發，沿著「${esc(s)}」一個字元一個字元往下走`, Lf("TrieNode *p = root;", after), r.st, r.es));
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (!p.kids[c]) {
          r = pathStates(path, p.id, "active");
          S.push(snap(`第 ${i + 1} 個字元 '${c}'：p->child['${c}'] 是 NULL，路斷了 → walk 回傳 NULL（trie 裡沒有任何字以「${esc(s.slice(0, i + 1))}」開頭）`, [Lf("p = p->child[s[i] - 'a'];", after), Lf("if (p == NULL) return NULL;", after)], r.st, r.es));
          return null;
        }
        p = p.kids[c];
        path.push(p.id);
        r = pathStates(path, p.id);
        S.push(snap(`第 ${i + 1} 個字元 '${c}'：child['${c}'] 存在，往下走（每個字元只看一格，和 trie 裡有多少字無關）`, Lf("p = p->child[s[i] - 'a'];", after), r.st, r.es));
      }
      return { p, path };
    }

    function opSearch(w) {
      const S = [];
      const r0 = walkSnaps(S, w, L.srch, "TrieNode *walk(");
      if (!r0) {
        S.push(snap(`search 回傳 0：「${esc(w)}」不在 trie 裡`, L.srch("return p != NULL && p->isEnd;"), S[S.length - 1].st, S[S.length - 1].es));
        return S;
      }
      const { p, path } = r0;
      if (p.end) {
        const r = pathStates(path, p.id, "found");
        S.push(snap(`路走完了，而且這個節點是黑底（isEnd = 1）→ search 回傳 1：找到「${esc(w)}」，只比了 ${w.length} 次字元`, L.srch("return p != NULL && p->isEnd;"), r.st, r.es, { [w]: "ok" }));
      } else {
        const r = pathStates(path, p.id, "active");
        S.push(snap(`路走完了，但這個節點<b>沒有</b>結束標記 → search 回傳 0。「${esc(w)}」只是別的字的前綴，startsWith("${esc(w)}") 才會回傳 1`, [L.srch("return p != NULL && p->isEnd;"), L.srch("return walk(root, pre) != NULL;")], r.st, r.es));
      }
      return S;
    }

    function opPrefix(pre) {
      const S = [];
      const r0 = walkSnaps(S, pre, L.pre, "TrieNode *walk(");
      if (!r0) {
        S.push(snap(`listPrefix 什麼都不印：沒有字以「${esc(pre)}」開頭`, L.pre("if (p == NULL) return;", "void listPrefix("), S[S.length - 1].st, S[S.length - 1].es));
        return S;
      }
      const base = pathStates(r0.path, null);
      const st = Object.assign({}, base.st), es = Object.assign({}, base.es), mark = {};
      const outs = [];
      S.push(snap(pre ? `走到「${esc(pre)}」的節點。以它為根的子樹裡的字，全部都以「${esc(pre)}」開頭 → 對這棵子樹做前序走訪` : "沒有給前綴：從 root 開始前序走訪，會依字典序列出所有字（這就是用 trie 排序）", L.pre("collect(p, buf, (int)strlen(pre));"), Object.assign({}, st, { [r0.p.id]: "compare" }), es));
      (function dfs(x, word) {
        st[x.id] = "compare";
        if (x.end) {
          outs.push(word);
          mark[word] = "ok";
          S.push(snap(`「${esc(word)}」：這個節點是黑底（isEnd = 1）→ 先輸出 <b>${esc(word)}</b>，再看小孩。目前輸出：${outs.map(esc).join("、")}`, L.pre('printf(" %s", buf);'), clone(st), clone(es), clone(mark)));
        } else if (x !== r0.p) {
          S.push(snap(`「${esc(word)}」：不是字尾，不輸出；依 a → z 繼續走小孩`, L.pre("collect(p->child[c], buf, depth + 1);"), clone(st), clone(es), clone(mark)));
        }
        st[x.id] = "visited";
        kidsOf(x).forEach((k) => { es[k.id] = "visited"; dfs(k, word + k.ch); });
      })(r0.p, pre);
      S.push(snap(outs.length ? `完成：${pre ? `以「${esc(pre)}」開頭的字有` : "trie 裡共有"} ${outs.length} 個，依序是 ${outs.map(esc).join("、")}。前序走訪且小孩依 a → z，所以輸出正好是字典序` : "完成：沒有字", null, clone(st), clone(es), clone(mark)));
      return S;
    }

    // ---- delete ----
    function opDelete(w) {
      const S = [];
      let p = root;
      const path = [p.id], chain = [p];
      let r = pathStates(path, p.id);
      S.push(snap(`刪除「${esc(w)}」：removeRec(root, "${esc(w)}", 0) 先遞迴往下走到字尾`, L.del("if (w[depth] == '\\0') {"), r.st, r.es));
      for (let i = 0; i < w.length; i++) {
        const c = w[i];
        if (!p.kids[c]) {
          r = pathStates(path, p.id, "active");
          S.push(snap(`depth = ${i}：child['${c}'] 是 NULL → 「${esc(w)}」不在 trie 裡，回傳 0，什麼都不改`, L.del("if (p->child[c] == NULL) return 0;"), r.st, r.es));
          return S;
        }
        p = p.kids[c];
        path.push(p.id);
        chain.push(p);
        r = pathStates(path, p.id);
        S.push(snap(`depth = ${i}：字元 '${c}'，遞迴呼叫 removeRec(child['${c}'], w, ${i + 1})`, [L.del("int c = w[depth] - 'a';"), L.del("if (removeRec(p->child[c], w, depth + 1))")], r.st, r.es));
      }
      if (!p.end) {
        r = pathStates(path, p.id, "active");
        S.push(snap(`走到底了，但這個節點本來就不是字尾 →「${esc(w)}」不在 trie 裡。它還有小孩，所以也不會被清掉，什麼都沒改`, L.del("p->isEnd = 0;"), r.st, r.es));
        return S;
      }
      p.end = false;
      r = pathStates(path, p.id, "active");
      S.push(snap(`走到字尾：先把 isEnd 改成 0（黑底消失）。接著從這裡<b>往回</b>，檢查每個節點還需不需要`, L.del("p->isEnd = 0;"), r.st, r.es));
      for (let i = chain.length - 1; i >= 1; i--) {
        const x = chain[i], par = chain[i - 1];
        const label = esc(w.slice(0, i));
        path.pop();
        if (!x.end && kidsOf(x).length === 0) {
          const rr = pathStates(path, null);
          rr.st[x.id] = "removed";
          rr.es[x.id] = "removed";
          S.push(snap(`「${label}」的節點：不是字尾，也沒有小孩 → 沒有任何字需要它，free 掉並回傳 1`, [L.del("if (depth > 0 && !p->isEnd && !hasChild(p)) {"), L.del("free(p);")], rr.st, rr.es));
          delete par.kids[x.ch];
          const r2 = pathStates(path, par.id);
          S.push(snap(`回到父節點：收到 1，把 child['${x.ch}'] 設成 NULL`, L.del("p->child[c] = NULL;"), r2.st, r2.es));
        } else {
          const rr = pathStates(path, null);
          rr.st[x.id] = "found";
          const why = x.end ? `是「${label}」這個字的字尾` : `還有小孩（${kidsOf(x).map((k) => k.ch).join("、")}），別的字要用它`;
          S.push(snap(`「${label}」的節點${why} → 保留，回傳 0。它上面的節點也都還有它這個小孩，所以不用再清，刪除結束`, L.del("return 0;", "return 1;"), rr.st, rr.es));
          return S;
        }
      }
      S.push(snap(`一路清到 root 的下一層。root 永遠保留（depth > 0 的條件），刪除結束`, null, {}, {}));
      return S;
    }

    // ---- 控制列 ----
    const input = ui.input(player, { placeholder: "cat car 或 ca", value: "", width: 150 });
    function parse(multi) {
      const toks = input.value.trim().toLowerCase().split(/[\s,，]+/).filter(Boolean);
      const bad = toks.find((t) => !/^[a-z]{1,7}$/.test(t));
      if (!toks.length || bad !== undefined || (!multi && toks.length > 1)) {
        input.classList.add("is-error");
        setTimeout(() => input.classList.remove("is-error"), 700);
        message(bad !== undefined
          ? `${iconHTML("alert")} 「${esc(bad)}」不合法：只能用 1～7 個小寫英文字母（a～z），畫面才放得下。`
          : !toks.length ? `${iconHTML("alert")} 請先輸入單字，例如 cat car。` : `${iconHTML("alert")} 這個操作一次只處理一個字，請只輸入一個。`);
        return null;
      }
      return toks;
    }
    ui.button(player, "insert", () => {
      const ws = parse(true);
      if (!ws) return;
      const uniq = [...new Set(ws)];
      const all = new Set([...wordsOf(root, "", []), ...uniq]);
      if (all.size > 8) return message(`${iconHTML("alert")} 插入後會有 ${all.size} 個字，畫面最多放 8 個字。請先 delete 幾個或按「清空」。`, CODE_INSERT);
      const S = opInsert(uniq);
      show(S, CODE_INSERT);
    });
    ui.button(player, "search", () => { const w = parse(false); if (w) show(opSearch(w[0]), CODE_SEARCH); });
    ui.button(player, "prefix", () => { const w = parse(false); if (w) show(opPrefix(w[0]), CODE_PREFIX); });
    ui.button(player, "delete", () => { const w = parse(false); if (w) show(opDelete(w[0]), CODE_DELETE); });
    ui.button(player, "全部（字典序）", () => {
      if (!wordsOf(root, "", []).length) return message("trie 是空的，先 insert 幾個字。", CODE_PREFIX);
      show(opPrefix(""), CODE_PREFIX);
    }, "ghost");
    const viewBtn = ui.button(player, "", () => {
      compressed = !compressed;
      viewBtn.textContent = compressed ? "檢視：compressed trie" : "檢視：一般 trie";
      if (!last) return;
      const keep = player.index;
      const r = render(last.snaps);
      player.resize(r.W, r.H);
      player.load(r.frames, { autoplay: false, start: keep });
    }, "ghost");
    viewBtn.textContent = "檢視：一般 trie";
    viewBtn.title = "同一組字、同一組步驟，切換成壓縮後的畫法";

    function example(words, text) {
      root = build([]);
      const S = opInsert(words);
      S[0].caption = iconHTML("play") + " " + text;
      show(S, CODE_INSERT, { autoplay: false });
    }
    ui.button(player, "例：共用前綴", () => example(DEMO, "按播放：依序插入 cat、car、card、care、dog、do，看共用前綴的路怎麼被沿用、新節點在哪裡長出來。"), "ghost");
    ui.button(player, "例：tea ten to inn in i", () => example(["tea", "ten", "to", "inn", "in", "i"], "按播放：插入 tea、ten、to、inn、in、i。注意 in 和 i 的字尾在 inn 的路上，只要加結束標記，不開新節點。"), "ghost");
    ui.button(player, "例：壓縮效果", () => {
      root = build(ROMAN);
      if (!compressed) viewBtn.click();
      message(`已建好 romane、romanus、romulus、rubens、ruber、rubicon：一般 trie ${countNodes(root)} 個節點，壓縮後只剩 ${countCompressed(root, true)} 個。按「檢視」切換兩種畫法比較。`, CODE_INSERT);
    }, "ghost");
    ui.button(player, "清空", () => { root = build([]); message("trie 已清空，只剩 root。輸入一個或多個字（空白隔開）後按 insert。", CODE_INSERT); }, "ghost");

    const demo = opInsert(DEMO);
    demo[0].caption = iconHTML("play") + " 按播放看示範：依序插入 cat、car、card、care、dog、do。可以在上方輸入自己的字（空白隔開）操作。";
    show(demo, CODE_INSERT, { autoplay: false });
  });

  /* =====================================================================
     第二部分：二進位 key（bit 由左而右編號 1、2、3…）
     ===================================================================== */
  const bitOf = (k, i) => k.charCodeAt(i - 1) - 48;
  const keyW = (k) => k.length * 9.4 + 14;

  // ---------- 模型 ----------
  // DST：{ id, key, left, right }（巢狀物件）
  function dstInsertSilent(t, k, uid) {
    if (!t) return { id: "d" + uid, key: k, left: null, right: null };
    let x = t, d = 1;
    for (;;) {
      if (x.key === k) return t;
      const side = bitOf(k, d) ? "right" : "left";
      if (!x[side]) { x[side] = { id: "d" + uid, key: k, left: null, right: null }; return t; }
      x = x[side];
      d++;
    }
  }
  // compressed / 一般 binary trie：由 key 集合直接建（形狀只和集合有關）
  function buildBT(keys, from, compress, prefix) {
    if (keys.length === 0) return null;
    if (keys.length === 1) return { id: "e" + keys[0], key: keys[0] };
    let b = from;
    if (compress) while (keys.every((k) => bitOf(k, b) === bitOf(keys[0], b))) b++;
    const L0 = keys.filter((k) => bitOf(k, b) === 0), L1 = keys.filter((k) => bitOf(k, b) === 1);
    const pre = keys[0].slice(0, b - 1);
    return { id: "b" + pre + ":" + b, bit: b, left: buildBT(L0, b + 1, compress, pre + "0"), right: buildBT(L1, b + 1, compress, pre + "1") };
  }
  // Patricia：nodes = { id: { id, key, bit, left, right } }（left / right 存 id），head = header 的 id
  function patNew(P, k, b) { const id = "p" + P.uid++; P.nodes[id] = { id, key: k, bit: b, left: null, right: null }; return P.nodes[id]; }

  // ---------- 畫法：二元樹，依中序排欄位 ----------
  // item = { id, label, shape, w, state, kids: [item|null, item|null], back, bitText }
  const BLH = 62;
  function layoutBin(rootIt, top, left) {
    // 子樹寬度排版：葉子依序排開，父節點放在兩個小孩中間；只有一個小孩時，另一邊留一個空位，看得出是左還是右
    const GAP = 12;
    let depth = 0;
    const own = (it) => it.w + (it.bitText ? 30 : 0);
    function measure(it) {
      const k = it.kids || [];
      if (!k[0] && !k[1]) return (it._w = own(it));
      const ph = Math.max(24, own(it) * 0.6);
      it._wl = k[0] ? measure(k[0]) : ph;
      it._wr = k[1] ? measure(k[1]) : ph;
      return (it._w = Math.max(own(it), it._wl + GAP + it._wr));
    }
    function place(it, l, d) {
      it.y = top + d * BLH;
      depth = Math.max(depth, d);
      const k = it.kids || [];
      if (!k[0] && !k[1]) { it.x = l + it._w / 2 - (it.bitText ? 15 : 0); return; }
      const start = l + (it._w - (it._wl + GAP + it._wr)) / 2;
      if (k[0]) place(k[0], start, d + 1);
      if (k[1]) place(k[1], start + it._wl + GAP, d + 1);
      it.x = (start + it._wl / 2 + start + it._wl + GAP + it._wr / 2) / 2;
    }
    measure(rootIt);
    place(rootIt, left, 0);
    return { w: rootIt._w, depth };
  }
  function emitBin(rootIt, out, pre) {
    (function walk(it, parent, side) {
      if (!it) return;
      const n = { id: pre + it.id, label: it.label, x: it.x, y: it.y, state: it.state || "default" };
      if (it.shape === "circle") n.r = 16;
      else Object.assign(n, { shape: "box", w: it.w, h: 30 });
      out.nodes.push(n);
      if (it.bitText) out.labels.push({ id: pre + "bt" + it.id, x: it.x + it.w / 2 + 4, y: it.y, text: it.bitText, anchor: "start" });
      if (parent) {
        out.edges.push({ from: pre + parent.id, to: pre + it.id, state: it.edgeState || "default", dashed: !!it.back, directed: !!it.back });
        const mx = parent.x + (it.x - parent.x) * 0.42, my = parent.y + (it.y - parent.y) * 0.42;
        out.labels.push({ id: pre + "el" + it.id, x: mx + (side ? 9 : -9), y: my - 4, text: side ? "1" : "0", anchor: "middle" });
      }
      (it.kids || []).forEach((k, s) => walk(k, it, s));
    })(rootIt, null, 0);
  }

  // DST → items
  function dstItems(t, st) {
    if (!t) return null;
    return { id: t.id, label: t.key, shape: "box", w: keyW(t.key), state: st[t.id], edgeState: st["e:" + t.id], kids: [dstItems(t.left, st), dstItems(t.right, st)] };
  }
  function btItems(t, st, shown) {
    if (!t || (shown && !shown[t.id])) return null;
    if (t.key) return { id: t.id, label: t.key, shape: "box", w: keyW(t.key), state: st[t.id], edgeState: st["e:" + t.id] };
    return { id: t.id, label: String(t.bit), shape: "circle", w: 32, state: st[t.id], edgeState: st["e:" + t.id], kids: [btItems(t.left, st, shown), btItems(t.right, st, shown)] };
  }
  function patItems(P, st) {
    if (!P.head) return null;
    const N = P.nodes;
    const backIt = (from, side) => {
      const to = N[from[side]];
      const id = "bp" + from.id + side;
      return { id, label: to.key, shape: "box", w: keyW(to.key), back: true, state: st[id] || "muted", edgeState: st["e:" + id] };
    };
    function it(x) {
      const kids = ["left", "right"].map((s) => {
        const c = N[x[s]];
        return c.bit > x.bit ? it(c) : backIt(x, s);
      });
      return { id: x.id, label: x.key, shape: "box", w: keyW(x.key), state: st[x.id], edgeState: st["e:" + x.id], bitText: `(${x.bit})`, kids };
    }
    const h = N[P.head];
    const c = N[h.left];
    const child = c.bit > h.bit ? it(c) : backIt(h, "left");
    return { id: h.id, label: h.key, shape: "box", w: keyW(h.key), state: st[h.id], bitText: "(0)", header: true, kids: [child, null] };
  }
  /* 回傳 { nodes, edges, labels, w, depth } */
  function drawBin(kind, model, st, opt) {
    const out = { nodes: [], edges: [], labels: [], w: 0, depth: 0 };
    const top = opt.top, left = opt.left, pre = opt.prefix || "";
    let it = null;
    if (kind === "dst") it = dstItems(model, st);
    else if (kind === "bt") it = btItems(model, st, opt.shown);
    else it = patItems(model, st);
    if (!it) return out;
    if (it.header) {
      // header 畫在左子樹的正上方
      const r = layoutBin(it.kids[0], top + BLH, left);
      it.x = it.kids[0].x;
      it.y = top;
      out.w = Math.max(r.w, it.w + 40);
      out.depth = r.depth + 1;
    } else {
      const r = layoutBin(it, top, left);
      out.w = r.w;
      out.depth = r.depth;
    }
    emitBin(it, out, pre);
    if (it.header) out.labels.push({ id: pre + "hd", x: it.x - it.w / 2 - 6, y: it.y, text: "header", anchor: "end" });
    return out;
  }

  /* ---------- 靜態圖：二進位 key ---------- */
  const BKEYS = ["1001", "0011", "1100", "0001", "1011"];
  figure("trie-dst", () => {
    let t = null;
    BKEYS.forEach((k, i) => (t = dstInsertSilent(t, k, i)));
    const st = { d0: "visited", d2: "visited", "e:d2": "visited", d4: "found", "e:d4": "found" };
    const d = drawBin("dst", t, st, { top: 40, left: 20 });
    const lx = d.w + 50;
    d.labels.push(
      { id: "t", x: 20, y: 12, text: "依序插入 1001、0011、1100、0001、1011", cls: "title", anchor: "start" },
      { id: "a", x: lx, y: 60, text: "根（第 0 層）看第 1 個 bit，", anchor: "start" },
      { id: "b", x: lx, y: 82, text: "第 1 層看第 2 個 bit，依此類推", anchor: "start" },
      { id: "c", x: lx, y: 114, text: "搜尋 1011：1001 → 1100 → 1011", anchor: "start" },
      { id: "e", x: lx, y: 136, text: "路上每個節點都比一次整個 key", anchor: "start" },
      { id: "f", x: lx, y: 158, text: "（共 3 次 key 比較）", anchor: "start" },
    );
    return { width: lx + 240, height: 40 + (d.depth + 1) * BLH, nodes: d.nodes, edges: d.edges, labels: d.labels };
  });
  figure("trie-binary-compressed", () => {
    const keys = BKEYS.slice().sort();
    const ta = buildBT(keys, 1, false, ""), tb = buildBT(keys, 1, true, "");
    const branches = (t) => (!t || t.key ? 0 : 1 + branches(t.left) + branches(t.right));
    const a = drawBin("bt", ta, {}, { top: 50, left: 20, prefix: "a" });
    const bx = 20 + Math.max(a.w, 300) + 50;
    const b = drawBin("bt", tb, {}, { top: 50, left: bx, prefix: "b" });
    const labels = [...a.labels, ...b.labels,
      { id: "ta", x: 20, y: 14, text: `(a) 一般 binary trie：${branches(ta)} 個 branch node`, cls: "title", anchor: "start" },
      { id: "tb", x: bx, y: 14, text: `(b) compressed：${branches(tb)} 個 branch node（= n − 1）`, cls: "title", anchor: "start" },
    ];
    return { width: bx + Math.max(b.w, 300) + 20, height: 50 + (Math.max(a.depth, b.depth) + 1) * BLH - 20, nodes: [...a.nodes, ...b.nodes], edges: [...a.edges, ...b.edges], labels };
  });

  /* ---------- 動畫：二進位 key ---------- */
  register("binary-trie-ops", function (rootEl) {
    const player = new Player(rootEl, {
      title: "Digital Search Tree、Compressed Binary Trie 與 Patricia",
      width: 700, height: 360, wide: true, code: CODE_DST,
      legend: [["compare", "正在比較／目前位置"], ["visited", "走過的路"], ["active", "搜尋停下的節點"], ["new", "新節點"], ["found", "找到"], ["removed", "將被刪除"], ["muted", "回指（虛線）"]],
    });
    const LD = lnOf(CODE_DST), LC = lnOf(CODE_CBT), LPI = lnOf(CODE_PAT_INS), LPD = lnOf(CODE_PAT_DEL);
    let mode = "dst";
    let keys = [];                     // 依插入順序
    let dst = null, uid = 0;
    let P = { nodes: {}, head: null, uid: 0 };
    const NAME = { dst: "Digital Search Tree", bt: "Compressed Binary Trie", pat: "Patricia" };

    function rebuild() {
      dst = null; uid = 0; P = { nodes: {}, head: null, uid: 0 };
      keys.forEach((k) => { dst = dstInsertSilent(dst, k, uid++); patInsert(k, null); });
    }
    const model = () => (mode === "dst" ? clone(dst) : mode === "bt" ? buildBT(keys.slice().sort(), 1, true, "") : clone(P));
    const snap = (caption, line, st, extra) => Object.assign({ model: model(), keys: keys.slice(), caption, line, st: st || {} }, extra || {});

    function render(snaps) {
      const TOP = 74, LEFT = mode === "pat" ? 80 : 20;
      const kind = mode === "bt" ? "bt" : mode;
      const ds = snaps.map((s) => drawBin(kind, s.model, s.st, { top: TOP, left: LEFT, shown: s.shown }));
      const W = Math.max(640, LEFT + Math.max(...ds.map((d) => d.w)) + 40);
      const H = Math.max(300, TOP + (Math.max(...ds.map((d) => d.depth)) + 1) * BLH);
      const frames = snaps.map((s, i) => {
        const n = s.keys.length;
        const count = mode === "dst" ? `${n} 個 key → ${n} 個節點（每個節點都放 key）`
          : mode === "bt" ? (n ? `${n} 個 key → ${n} 個 element node ＋ ${n - 1} 個 branch node` : "空")
          : `${n} 個 key → ${n} 個節點（含 header）`;
        const labels = ds[i].labels.concat([
          { id: "hd1", x: LEFT, y: 18, text: `${NAME[mode]}：${count}`, cls: "title", anchor: "start" },
          { id: "hd2", x: LEFT, y: 42, text: "key（依插入順序）：" + (s.keys.join("、") || "無"), anchor: "start" },
        ]);
        return { nodes: ds[i].nodes, edges: ds[i].edges, labels, caption: s.caption, line: s.line };
      });
      return { frames, W, H };
    }
    let lastCode = CODE_DST;
    function show(snaps, code, opts) {
      lastCode = code;
      player.setCode(code);
      const r = render(snaps);
      player.resize(r.W, r.H);
      player.load(r.frames, opts || {});
    }
    const message = (text) => show([snap(text, null)], lastCode, { autoplay: false });
    const codeOf = (op) => (mode === "dst" ? CODE_DST : mode === "bt" ? CODE_CBT : op === "delete" ? CODE_PAT_DEL : CODE_PAT_INS);

    // ---------- DST ----------
    function dstOp(k, op) {
      const S = [];
      const st = {};
      if (!dst) {
        if (op !== "insert") { S.push(snap("樹是空的，找不到。", op === "search" ? LD("return NULL;", "DNode *dstSearch(") : LD("if (*pp == NULL) return root;"))); return S; }
        dst = dstInsertSilent(null, k, uid++);
        keys.push(k);
        S.push(snap(`空樹：${k} 直接當根`, LD("*pp = newD(k);"), { [dst.id]: "new" }));
        return S;
      }
      let x = dst, parent = null, d = 1;
      const path = [];
      const L = (s) => (op === "insert" ? LD(s, "DNode *dstInsert(") : op === "search" ? LD(s, "DNode *dstSearch(") : LD(s, "DNode *dstDelete("));
      for (;;) {
        Object.keys(st).forEach((id) => { if (st[id] === "compare") st[id] = "visited"; });
        st[x.id] = "compare";
        if (parent) st["e:" + x.id] = "visited";
        path.push(x);
        if (x.key === k) {
          if (op === "insert") { S.push(snap(`第 ${d - 1} 層：${x.key} = ${k}，已經存在，不插入`, L("if (strcmp((*pp)->key, k) == 0) return root;"), Object.assign({}, st, { [x.id]: "found" }))); return S; }
          if (op === "search") { S.push(snap(`第 ${d - 1} 層：${x.key} = ${k} → 找到。路上每個節點都比了一次整個 key，共 ${path.length} 次`, L("if (strcmp(t->key, k) == 0) return t;"), Object.assign({}, st, { [x.id]: "found" }))); return S; }
          break;
        }
        const b = bitOf(k, d), side = b ? "right" : "left";
        S.push(snap(`第 ${d - 1} 層：${x.key} ≠ ${k}；看 ${k} 的第 ${d} 個 bit = ${b} → 往${b ? "右" : "左"}`, op === "insert" ? [L("if (strcmp((*pp)->key, k) == 0) return root;"), L("pp = bit(k, d) ? &(*pp)->right : &(*pp)->left;")] : op === "search" ? [L("if (strcmp(t->key, k) == 0) return t;"), L("t = bit(k, d) ? t->right : t->left;")] : L("pp = bit(k, d) ? &(*pp)->right : &(*pp)->left;"), clone(st)));
        if (!x[side]) {
          if (op === "insert") {
            x[side] = { id: "d" + uid++, key: k, left: null, right: null };
            keys.push(k);
            st[x.id] = "visited";
            st[x[side].id] = "new";
            st["e:" + x[side].id] = "new";
            S.push(snap(`${side === "right" ? "右" : "左"}邊是空的 → ${k} 放在這裡（第 ${d} 層）。DST 的形狀和插入順序有關`, L("*pp = newD(k);"), clone(st)));
          } else if (op === "search") {
            S.push(snap(`${side === "right" ? "右" : "左"}邊是空的 → ${k} 不在樹裡，比了 ${path.length} 次 key`, L("return NULL;"), clone(st)));
          } else {
            S.push(snap(`走到空位 → ${k} 不在樹裡，不用刪`, L("if (*pp == NULL) return root;"), clone(st)));
          }
          return S;
        }
        parent = x;
        x = x[side];
        d++;
      }
      // 刪除：x 是要刪的節點
      st[x.id] = "removed";
      S.push(snap(`第 ${d - 1} 層：${x.key} = ${k} → 找到要刪的節點`, LD("while (*pp != NULL && strcmp((*pp)->key, k) != 0) {"), clone(st)));
      if (!x.left && !x.right) {
        S.push(snap(`找到 ${k}，它是葉子 → 直接拿掉`, [LD("while ((*lp)->left != NULL || (*lp)->right != NULL)"), LD("*lp = NULL;", "DNode *dstDelete(")], clone(st)));
      } else {
        let leaf = x, lp = null;
        while (leaf.left || leaf.right) {
          lp = leaf;
          leaf = leaf.left || leaf.right;
          st[leaf.id] = "visited";
          st["e:" + leaf.id] = "visited";
        }
        st[leaf.id] = "active";
        S.push(snap(`找到 ${k}，但它不是葉子。往下找一個葉子（有左走左，沒有就走右）→ ${leaf.key}。${path.length > 1 ? `子樹裡每個 key 的前 ${path.length - 1} 個 bit 都和這個位置相符` : "它是根，任何 key 放在根都合法"}，所以任何一個葉子都能補上來`, LD("lp = (*lp)->left != NULL ? &(*lp)->left : &(*lp)->right;"), clone(st)));
        x.key = leaf.key;
        if (lp.left === leaf) lp.left = null; else lp.right = null;
        Object.keys(st).forEach((id) => delete st[id]);
        st[x.id] = "new";
        S.push(snap(`把 ${leaf.key} 搬到 ${k} 的位置，再拿掉原本的葉子`, [LD("if (leaf != x) strcpy(x->key, leaf->key);"), LD("*lp = NULL;", "DNode *dstDelete(")], clone(st)));
        keys = keys.filter((q) => q !== k);
        return S;
      }
      keys = keys.filter((q) => q !== k);
      if (parent) { if (parent.left === x) parent.left = null; else parent.right = null; } else dst = null;
      S.push(snap(`刪除完成，剩 ${keys.length} 個 key`, null, {}));
      return S;
    }

    // ---------- Compressed Binary Trie：每次都從 key 集合重新建（動畫照 buildCompressed 的遞迴順序） ----------
    function btBuild(intro) {
      const S = [];
      const sorted = keys.slice().sort();
      if (!sorted.length) { S.push(snap(intro + " 現在沒有 key。", null)); return S; }
      const shown = {}, st = {};
      S.push(snap(intro, null, {}, { shown: {} }));
      (function rec(set, from, parentId) {
        Object.keys(st).forEach((id) => { if (st[id] === "new") st[id] = "default"; });
        if (set.length === 1) {
          const id = "e" + set[0];
          shown[id] = 1;
          st[id] = "new";
          S.push(snap(`只剩 ${set[0]} 一個 key → element node（存整個 key）`, LC("if (n == 1) return newC(0, keys[0]);"), clone(st), { shown: clone(shown) }));
          return;
        }
        let b = from;
        while (set.every((k) => bitOf(k, b) === bitOf(set[0], b))) b++;
        const L0 = set.filter((k) => bitOf(k, b) === 0), L1 = set.filter((k) => bitOf(k, b) === 1);
        const id = "b" + set[0].slice(0, b - 1) + ":" + b;
        shown[id] = 1;
        st[id] = "new";
        const skip = b > from ? `第 ${from}${b - 1 > from ? "～" + (b - 1) : ""} 個 bit 大家都一樣（跳過，這就是「壓縮」），` : "";
        S.push(snap(`{${set.join(", ")}}：${skip}第 ${b} 個 bit 開始分開 → branch node，bitNumber = ${b}。bit 為 0 的 {${L0.join(", ")}} 往左、為 1 的 {${L1.join(", ")}} 往右`, [LC("while (sameBit(keys, n, b)) b++;"), LC("CNode *x = newC(b, NULL);")], clone(st), { shown: clone(shown) }));
        rec(L0, b + 1, id);
        rec(L1, b + 1, id);
      })(sorted, 1, null);
      Object.keys(st).forEach((id) => (st[id] = "default"));
      S.push(snap(`建好了：${sorted.length} 個 element node、${sorted.length - 1} 個 branch node。compressed trie 的形狀只由 key 集合決定，和插入順序無關`, LC("return x;", "CNode *buildCompressed("), {}, { shown: clone(shown) }));
      return S;
    }
    function btSearch(k) {
      const S = [];
      const t = buildBT(keys.slice().sort(), 1, true, "");
      if (!t) { S.push(snap("trie 是空的，找不到。", LC("return NULL;", "CNode *cSearch("))); return S; }
      let x = t;
      const st = {};
      while (!x.key) {
        st[x.id] = "compare";
        const b = bitOf(k, x.bit), nx = b ? x.right : x.left;
        S.push(snap(`branch node 看第 ${x.bit} 個 bit：${k} 的第 ${x.bit} 個 bit = ${b} → 往${b ? "右" : "左"}（只看 1 個 bit，不比 key）`, LC("t = bit(k, t->bitNumber) ? t->right : t->left;"), clone(st)));
        st[x.id] = "visited";
        st["e:" + nx.id] = "visited";
        x = nx;
      }
      const ok = x.key === k;
      st[x.id] = ok ? "found" : "removed";
      S.push(snap(ok ? `走到 element node ${x.key}：比一次整個 key，相同 → 找到。整趟只有這 1 次 key 比較` : `走到 element node ${x.key}：比一次整個 key，和 ${k} 不同 → 不在 trie 裡（中間跳過的 bit 可能不同，所以最後一定要比一次）`, LC("if (t != NULL && strcmp(t->key, k) == 0) return t;"), clone(st)));
      return S;
    }

    // ---------- Patricia ----------
    // S 為 null 時不記錄步驟（重建用）
    function patInsert(k, S) {
      const N = P.nodes;
      const push = (c, l, st) => S && S.push(snap(c, l, st));
      if (!P.head) {
        const h = patNew(P, k, 0);
        h.left = h.id;
        P.head = h.id;
        push(`空樹：header 放 ${k}，bit number = 0，left 指回自己`, LPI("(*t)->left = *t;"), { [h.id]: "new", ["bp" + h.id + "left"]: "new" });
        if (S) S[S.length - 1].keys = keys.concat([k]);
        return true;
      }
      const st = {};
      const H = N[P.head];
      let p = H, q = N[H.left], side = "left";
      st[H.id] = "visited";
      push(`插入 ${k}：先搜尋。p = header，q = header 的 left`, LPI("PNode *p = t, *q = t->left;"), Object.assign(clone(st), q.bit > p.bit ? { [q.id]: "compare" } : { ["bp" + p.id + "left"]: "compare" }));
      while (q.bit > p.bit) {
        const b = bitOf(k, q.bit);
        st[q.id] = "visited";
        st["e:" + q.id] = "visited";
        side = b ? "right" : "left";
        const nq = N[q[side]];
        const nextSt = nq.bit > q.bit ? { [nq.id]: "compare" } : { ["bp" + q.id + side]: "compare" };
        push(`${q.key} 的 bit number ${q.bit} > ${p.bit}，繼續往下：${k} 的第 ${q.bit} 個 bit = ${b} → 走 ${side}`, [LPI("while (q->bitNumber > p->bitNumber) {"), LPI("q = bit(k, q->bitNumber) ? q->right : q->left;")], Object.assign(clone(st), nextSt));
        p = q;
        q = nq;
      }
      const stopId = "bp" + p.id + side;
      st[stopId] = "active";
      push(q.id === p.id ? `${p.key} 的 ${side} 指回自己（bit number 沒有變大）→ 這是<b>回指</b>，搜尋停在 ${q.key}` : `指到 ${q.key}（bit number ${q.bit}）沒有比 ${p.key} 的 ${p.bit} 大 → 這是<b>回指</b>，搜尋停在 ${q.key}`, LPI("return q;", "PNode *patSearch("), clone(st));
      if (q.key === k) { push(`${k} 已經在 Patricia 裡，不插入`, LPI("if (strcmp(last->key, k) == 0) return;"), clone(st)); return false; }
      let i = 1;
      while (bitOf(k, i) === bitOf(q.key, i)) i++;
      push(`比對 ${k} 和 ${q.key}：第一個不同的是第 ${i} 個 bit → 新節點的 bit number = ${i}`, LPI("int i = firstDiff(k, last->key);"), clone(st));
      // 第二趟：停在 bit number ≥ i 或回指的地方
      const st2 = { [H.id]: "visited" };
      p = H; q = N[H.left]; side = "left";
      while (q.bit > p.bit && q.bit < i) {
        st2[q.id] = "visited";
        st2["e:" + q.id] = "visited";
        side = bitOf(k, q.bit) ? "right" : "left";
        p = q;
        q = N[q[side]];
      }
      const where = q.bit > p.bit ? { [q.id]: "compare" } : { ["bp" + p.id + side]: "compare" };
      push(`再從 header 往下走一次，碰到 bit number ≥ ${i} 的節點或回指就停：新節點要插在 ${p.key}${p.id === H.id ? "（header）" : ""} 的 ${p.id === H.id ? "left" : side} 和 ${q.key}${q.bit > p.bit ? "" : "（回指）"} 之間`, LPI("while (q->bitNumber > p->bitNumber && q->bitNumber < i) {"), Object.assign(st2, where));
      const z = patNew(P, k, i);
      const zb = bitOf(k, i);
      if (zb) { z.left = q.id; z.right = z.id; } else { z.left = z.id; z.right = q.id; }
      if (p.id === H.id) p.left = z.id; else p[bitOf(k, p.bit) ? "right" : "left"] = z.id;
      const st3 = { [z.id]: "new", ["e:" + z.id]: "new", ["bp" + z.id + (zb ? "right" : "left")]: "new" };
      if (q.bit > i) st3["e:" + q.id] = "visited";
      push(`建立 ${k}（bit number ${i}）：它的第 ${i} 個 bit 是 ${zb}，所以 <b>${zb ? "right" : "left"} 指向自己</b>、${zb ? "left" : "right"} 接原本的 ${q.key}${q.bit > i ? "" : "（回指）"}；再把 ${p.key} 原本的指標改指向新節點`, zb ? LPI("if (bit(k, i)) { z->left = q; z->right = z; }") : LPI("else { z->left = z; z->right = q; }"), st3);
      if (S) S[S.length - 1].keys = keys.concat([k]);
      return true;
    }
    function patSearchOp(k) {
      const S = [];
      const N = P.nodes;
      if (!P.head) { S.push(snap("Patricia 是空的，找不到。", LPI("if (t == NULL) return NULL;"))); return S; }
      const H = N[P.head], st = { [H.id]: "visited" };
      let p = H, q = N[H.left], side = "left";
      S.push(snap(`搜尋 ${k}：p = header，q = header 的 left`, LPI("PNode *p = t, *q = t->left;"), Object.assign(clone(st), q.bit > p.bit ? { [q.id]: "compare" } : { ["bp" + p.id + "left"]: "compare" })));
      let steps = 0;
      while (q.bit > p.bit) {
        const b = bitOf(k, q.bit);
        st[q.id] = "visited";
        st["e:" + q.id] = "visited";
        side = b ? "right" : "left";
        const nq = N[q[side]];
        steps++;
        S.push(snap(`${q.key} 的 bit number ${q.bit} > ${p.bit}：看 ${k} 的第 ${q.bit} 個 bit = ${b} → 走 ${side}（只看 bit，不比 key）`, LPI("q = bit(k, q->bitNumber) ? q->right : q->left;"), Object.assign(clone(st), nq.bit > q.bit ? { [nq.id]: "compare" } : { ["bp" + q.id + side]: "compare" })));
        p = q;
        q = nq;
      }
      const ok = q.key === k;
      st["bp" + p.id + side] = ok ? "found" : "active";
      st[q.id] = ok ? "found" : "removed";
      S.push(snap(`碰到回指 → 停在 ${q.key}，最後比一次整個 key：${ok ? "相同，找到" : `和 ${k} 不同，${k} 不在 Patricia 裡`}。走了 ${steps} 個節點，只有 1 次 key 比較`, LPI("return q;", "PNode *patSearch("), st));
      return S;
    }
    function patDeleteOp(k) {
      const S = [];
      const N = P.nodes;
      if (!P.head) { S.push(snap("Patricia 是空的，不用刪。", LPD("if (*t == NULL) return;", "void patDelete("))); return S; }
      const H = N[P.head];
      let x = null, y = H, q = N[H.left], side = "left";
      const st = {};
      while (q.bit > y.bit) {
        st[q.id] = "visited";
        st["e:" + q.id] = "visited";
        side = bitOf(k, q.bit) ? "right" : "left";
        x = y; y = q; q = N[q[side]];
      }
      st[H.id] = "visited";
      st["bp" + y.id + side] = "active";
      S.push(snap(`先搜尋 ${k}，同時記下最後一個節點 y = ${y.key}（它的回指讓搜尋停下）和 y 的父節點 x = ${x ? x.key + (x.id === P.head ? "（header）" : "") : "（無）"}。停在 ${q.key}`, [LPD("while (q->bitNumber > y->bitNumber) {"), LPD("q = bit(k, q->bitNumber) ? q->right : q->left;", "void patDelete(")], clone(st)));
      if (q.key !== k) { S.push(snap(`停下的節點是 ${q.key}，不是 ${k} → 找不到，不用刪`, LPD("if (strcmp(q->key, k) != 0) return;"), clone(st))); return S; }
      const nm = (n) => n.key + (n.id === P.head ? "（header）" : "");
      const drop = () => (keys = keys.filter((v) => v !== k));
      if (!x) {
        S.push(snap(`只剩 header 一個節點 → 整棵清空`, LPD("free(*t);"), { [H.id]: "removed" }));
        P = { nodes: {}, head: null, uid: P.uid };
        drop();
        S.push(snap("Patricia 變成空的。", null));
        return S;
      }
      const otherSide = side === "left" ? "right" : "left";
      const otherId = y.id === H.id ? null : y[otherSide];
      const xSide = x.left === y.id ? "left" : "right";
      if (q.id === y.id) {
        const st2 = { [y.id]: "removed", ["e:" + y.id]: "removed" };
        const o = N[otherId];
        S.push(snap(`情況一：${k} 所在的節點有一個<b>指向自己</b>的指標 → 直接拿掉它。父節點 ${nm(x)} 原本指向它的 ${xSide}，改接它的另一個指標（${otherSide} → ${o.key}${o.bit > y.bit ? "" : "，回指"}）`, LPD("repoint(x, y, other);", "if (q == y) {"), st2));
        x[xSide] = otherId;
        delete N[y.id];
        drop();
        S.push(snap(`刪除完成：${nm(x)} 的 ${xSide} 現在指向${o.id === x.id ? "自己" : " " + o.key}。剩 ${keys.length} 個節點`, null, { [x.id]: "found" }));
        return S;
      }
      // 情況二
      S.push(snap(`情況二：放 ${k} 的節點${q.id === P.head ? "（header）" : ""}沒有自我指標，直接拿掉樹會斷開。改成拿掉最後一個節點 y = ${y.key}（紅色）：先把 y 的 key 搬進放 ${k} 的節點（藍色），y 的位置再接回 y 的另一個指標`, LPD("PNode *other = (y->bitNumber > 0 && bit(k, y->bitNumber)) ? y->left : y->right;"), { [q.id]: "compare", [y.id]: "removed" }));
      if (otherId !== y.id) {
        let a = y, b = N[otherId], bside = otherSide;
        const st3 = { [y.id]: "removed", [q.id]: "compare" };
        while (b.bit > a.bit) {
          st3[b.id] = "visited";
          bside = bitOf(y.key, b.bit) ? "right" : "left";
          a = b; b = N[b[bside]];
        }
        st3["bp" + a.id + bside] = "compare";
        S.push(snap(`y 的另一個指標不是指向自己，所以有某個節點回指 y：沿著 y 的 key ${y.key} 往下找，是 ${a.key} 的 ${bside}。之後 y 的 key 會搬到 ${q.key} 的節點，這個回指要改成指向那裡`, LPD("repoint(a, y, q);"), st3));
        a[bside] = q.id;
      }
      const moved = y.key;
      q.key = moved;
      x[xSide] = otherId === y.id ? q.id : otherId;
      delete N[y.id];
      drop();
      S.push(snap(`把 ${moved} 搬進原本放 ${k} 的節點（bit number 不變），x = ${nm(x)} 的 ${xSide} 改接 ${otherId === y.id ? `${q.key}（y 原本指向自己，現在 y 的 key 在那裡）` : N[otherId].key}。剩 ${keys.length} 個節點`, [LPD("strcpy(q->key, y->key);"), LPD("repoint(x, y, other == y ? q : other);")], { [q.id]: "new" }));
      return S;
    }

    // ---------- 控制列 ----------
    const input = ui.input(player, { placeholder: "1001 0011", value: "", width: 130 });
    function parse(multi) {
      const toks = input.value.trim().split(/[\s,，]+/).filter(Boolean);
      const len = keys.length ? keys[0].length : toks.length ? toks[0].length : 0;
      let err = null;
      if (!toks.length) err = "請先輸入 key，例如 1001 0011。";
      else if (toks.some((t) => !/^[01]{3,6}$/.test(t))) err = `「${esc(toks.find((t) => !/^[01]{3,6}$/.test(t)))}」不合法：key 要是 3～6 個 0／1。`;
      else if (toks.some((t) => t.length !== len)) err = `所有 key 的長度要一樣（目前是 ${len} 個 bit）。要換長度請先按「清空」。`;
      else if (!multi && toks.length > 1) err = "這個操作一次只處理一個 key。";
      if (err) {
        input.classList.add("is-error");
        setTimeout(() => input.classList.remove("is-error"), 700);
        message(iconHTML("alert") + " " + err);
        return null;
      }
      return toks;
    }
    function doInsert(ks) {
      const fresh = [...new Set(ks)].filter((k) => !keys.includes(k));
      if (keys.length + fresh.length > 7) return message(`${iconHTML("alert")} 最多放 7 個 key，畫面才放得下（目前 ${keys.length} 個）。`);
      if (!fresh.length) return message(`${ks.join("、")} 已經都在裡面了。`);
      if (mode === "bt") {
        fresh.forEach((k) => { keys.push(k); dst = dstInsertSilent(dst, k, uid++); patInsert(k, null); });
        return show(btBuild(`加入 ${fresh.join("、")} 後，照 buildCompressed 重新建樹：key 先排序，再遞迴找「第一個會分開的 bit」。`), CODE_CBT);
      }
      const S = [];
      fresh.forEach((k) => {
        if (mode === "dst") { S.push(...dstOp(k, "insert")); patInsert(k, null); }
        else if (patInsert(k, S)) { keys.push(k); dst = dstInsertSilent(dst, k, uid++); }
      });
      show(S, codeOf("insert"));
    }
    ui.button(player, "insert", () => { const k = parse(true); if (k) doInsert(k); });
    ui.button(player, "search", () => {
      const k = parse(false);
      if (!k) return;
      if (mode === "dst") { const S = dstOp(k[0], "search"); show(S, CODE_DST); }
      else if (mode === "bt") show(btSearch(k[0]), CODE_CBT);
      else show(patSearchOp(k[0]), CODE_PAT_INS);
    });
    ui.button(player, "delete", () => {
      const k = parse(false);
      if (!k) return;
      if (mode === "dst") {
        const S = dstOp(k[0], "delete");
        const sv = dst;
        P = { nodes: {}, head: null, uid: 0 };
        keys.forEach((v) => patInsert(v, null));
        dst = sv;
        show(S, CODE_DST);
      } else if (mode === "bt") {
        if (!keys.includes(k[0])) return show(btSearch(k[0]), CODE_CBT);
        keys = keys.filter((v) => v !== k[0]);
        rebuild();
        show(btBuild(`拿掉 ${k[0]} 後重新建樹：它的兄弟（或兄弟子樹）會往上接到原本的位置，branch node 少一個。`), CODE_CBT);
      } else {
        const S = patDeleteOp(k[0]);
        const svP = P, svK = keys.slice();
        dst = null; uid = 0;
        svK.forEach((v) => (dst = dstInsertSilent(dst, v, uid++)));
        P = svP;
        keys = svK;
        show(S, CODE_PAT_DEL);
      }
    });
    const modeBtns = {};
    function setMode(m, quiet) {
      mode = m;
      Object.keys(modeBtns).forEach((k) => (modeBtns[k].className = "vop " + (k === m ? "primary" : "ghost")));
      if (quiet) return;
      if (m === "bt") return show(btBuild("compressed binary trie：同一組 key 照 buildCompressed 建出來。"), CODE_CBT, { autoplay: false });
      const n = keys.length;
      show([snap(n ? `切換成 ${NAME[m]}：用同一組 key、照插入順序重新建好。${m === "pat" ? "虛線箭頭是回指，括號是 bit number。" : "每層看下一個 bit，0 往左、1 往右。"}` : `切換成 ${NAME[m]}。先 insert 一些 key。`, null)], codeOf("insert"), { autoplay: false });
    }
    modeBtns.dst = ui.button(player, "DST", () => setMode("dst"));
    modeBtns.bt = ui.button(player, "compressed", () => setMode("bt"));
    modeBtns.pat = ui.button(player, "Patricia", () => setMode("pat"));

    function example(m, ks, text) {
      keys = []; rebuild();
      setMode(m, true);
      if (m === "bt") {
        keys = ks.slice(); rebuild();
        const S = btBuild(iconHTML("play") + " " + text);
        return show(S, CODE_CBT, { autoplay: false });
      }
      const S = [];
      ks.forEach((k) => {
        if (m === "dst") { S.push(...dstOp(k, "insert")); patInsert(k, null); }
        else if (patInsert(k, S)) { keys.push(k); dst = dstInsertSilent(dst, k, uid++); }
      });
      S[0].caption = iconHTML("play") + " " + text;
      show(S, codeOf("insert"), { autoplay: false });
    }
    ui.button(player, "例：DST", () => example("dst", BKEYS, "按播放：依序插入 1001、0011、1100、0001、1011 到 DST。第 d 層看第 d + 1 個 bit。"), "ghost");
    ui.button(player, "例：compressed", () => example("bt", BKEYS, "按播放：同一組 key 建 compressed binary trie，看每個 branch node 的 bitNumber 怎麼決定。"), "ghost");
    ui.button(player, "例：Patricia 插入", () => example("pat", BKEYS, "按播放：依序插入 1001、0011、1100、0001、1011 到 Patricia。每次插入：搜尋 → 找第一個不同的 bit → 再走一次找位置。"), "ghost");
    ui.button(player, "例：Patricia 刪除", () => {
      keys = BKEYS.slice(); rebuild();
      setMode("pat", true);
      const S = patDeleteOp("1001");
      S[0].caption = iconHTML("play") + " 按播放：從 Patricia 刪除 header 裡的 1001。它沒有自我指標（情況二），要把別的節點的 key 搬上來。之後可以再試著刪 0001（它的 left 指向自己，情況一）。";
      const svP = P, svK = keys.slice();
      dst = null; uid = 0;
      svK.forEach((v) => (dst = dstInsertSilent(dst, v, uid++)));
      P = svP;
      show(S, CODE_PAT_DEL, { autoplay: false });
    }, "ghost");
    ui.button(player, "清空", () => { keys = []; rebuild(); message("已清空。輸入幾個長度相同的 0／1 key 後按 insert。"); }, "ghost");

    example("dst", BKEYS, "按播放看示範：依序插入 1001、0011、1100、0001、1011 到 Digital Search Tree。上方三個按鈕可以切換結構，用同一組 key 比較。");
  });

  /* Patricia 靜態圖：用同一組 key 依序插入（放在動畫的模型函式之後，共用 patItems） */
  figure("trie-patricia", () => {
    const P = { nodes: {}, head: null, uid: 0 };
    const N = P.nodes;
    BKEYS.forEach((k) => {
      if (!P.head) { const h = patNew(P, k, 0); h.left = h.id; P.head = h.id; return; }
      const H = N[P.head];
      let p = H, q = N[H.left];
      while (q.bit > p.bit) { p = q; q = N[q[bitOf(k, q.bit) ? "right" : "left"]]; }
      let i = 1;
      while (bitOf(k, i) === bitOf(q.key, i)) i++;
      p = H; q = N[H.left];
      while (q.bit > p.bit && q.bit < i) { p = q; q = N[q[bitOf(k, q.bit) ? "right" : "left"]]; }
      const z = patNew(P, k, i);
      if (bitOf(k, i)) { z.left = q.id; z.right = z.id; } else { z.left = z.id; z.right = q.id; }
      if (p.id === H.id) p.left = z.id; else p[bitOf(k, p.bit) ? "right" : "left"] = z.id;
    });
    const d = drawBin("pat", P, {}, { top: 40, left: 70 });
    const ly = 40 + (d.depth + 1) * BLH - 20;
    d.labels.push(
      { id: "t", x: 20, y: 12, text: "依序插入 1001、0011、1100、0001、1011", cls: "title", anchor: "start" },
      { id: "a", x: 20, y: ly, text: "括號 = bit number（這個節點看第幾個 bit）；實線 = 往下（bit number 變大）", anchor: "start" },
      { id: "b", x: 20, y: ly + 22, text: "虛線框 = 回指：指回框裡那個 key 所在的節點；5 個 key → 5 個節點（含 header）", anchor: "start" },
    );
    return { width: Math.max(70 + d.w + 20, 560), height: ly + 40, nodes: d.nodes, edges: d.edges, labels: d.labels };
  });
})();
