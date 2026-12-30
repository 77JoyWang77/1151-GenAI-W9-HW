/* =====================================================================
   Dynamic Hashing（動態雜湊）主題的圖與動畫
   - dh-ext    : extendible hashing 的 insert / delete / search，
                 bucket 容量 1～4，可切換用 hash 值的後 d 個 bit（預設）或前 d 個 bit
   - dh-linear : linear hashing 的 insert / search（split pointer、overflow chain）
   - 靜態圖    : dh-structure、dh-split、dh-doubling、dh-linear-state
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build_viz.py 從 code/data-structures/dynamic-hashing.c 抽出 */
  const SRC = {
    "dirIndex": [
      "int dirIndex(int h) {                          /* hash 值 → directory 的第幾格 */",
      "  if (useHigh) return h >> (BITS - globalDepth);           /* 前 d 個 bit */",
      "  return h & ((1 << globalDepth) - 1);                     /* 後 d 個 bit */",
      "}"
    ],
    "addrBit": [
      "int addrBit(int h, int j) {",
      "  return useHigh ? (h >> (BITS - 1 - j)) & 1 : (h >> j) & 1;",
      "}"
    ],
    "entryBit": [
      "int entryBit(int i, int j) {",
      "  return useHigh ? (i >> (globalDepth - 1 - j)) & 1 : (i >> j) & 1;",
      "}"
    ],
    "doubleDir": [
      "void doubleDir(void) {                         /* directory 加倍：每個 bucket 被兩倍的格子指到 */",
      "  int n = 1 << globalDepth;",
      "  if (useHigh) {",
      "    for (int i = n - 1; i >= 0; i--) {         /* 前 d bit：第 i 格變成 2i、2i+1 兩格 */",
      "      dir[2 * i + 1] = dir[i];",
      "      dir[2 * i] = dir[i];",
      "    }",
      "  } else {",
      "    for (int i = 0; i < n; i++)                /* 後 d bit：上半部複製一份到下半部 */",
      "      dir[i + n] = dir[i];",
      "  }",
      "  globalDepth++;",
      "}"
    ],
    "splitBucket": [
      "void splitBucket(Bucket *b) {                  /* 前提：b->localDepth < globalDepth */",
      "  int j = b->localDepth;                       /* 用第 j 個定址 bit 把 key 分成兩邊 */",
      "  Bucket *nb = newBucket(j + 1);",
      "  b->localDepth = j + 1;",
      "  int keep = 0;",
      "  for (int t = 0; t < b->count; t++) {",
      "    int k = b->keys[t];",
      "    if (addrBit(k, j)) nb->keys[nb->count++] = k;",
      "    else b->keys[keep++] = k;",
      "  }",
      "  b->count = keep;",
      "  for (int i = 0; i < (1 << globalDepth); i++) /* 原本指向 b、而且第 j 個 bit 是 1 的格子改指 nb */",
      "    if (dir[i] == b && entryBit(i, j)) dir[i] = nb;",
      "}"
    ],
    "extSearch": [
      "int extSearch(int k) {                         /* 找到回傳 1：只看一個 bucket */",
      "  Bucket *b = dir[dirIndex(k)];",
      "  for (int t = 0; t < b->count; t++)",
      "    if (b->keys[t] == k) return 1;",
      "  return 0;",
      "}"
    ],
    "extInsert": [
      "int extInsert(int k) {                         /* 成功回傳 1；directory 會超過上限回傳 0 */",
      "  if (extSearch(k)) return 1;                  /* 已經在表裡 */",
      "  while (1) {",
      "    Bucket *b = dir[dirIndex(k)];",
      "    if (b->count < CAP) {                      /* 有空位：直接放 */",
      "      b->keys[b->count++] = k;",
      "      return 1;",
      "    }",
      "    if (b->localDepth == globalDepth) {        /* 只有一格指向 b：先把 directory 加倍 */",
      "      if (globalDepth == MAXD) return 0;",
      "      doubleDir();",
      "    }",
      "    splitBucket(b);                            /* local depth < global depth：分裂 b */",
      "  }                                            /* 分完可能還是全擠在同一邊，回頭再試 */",
      "}"
    ],
    "buddyOf": [
      "Bucket *buddyOf(int i, Bucket *b) {            /* b 的「兄弟」：最後一個區分 bit 相反的 bucket */",
      "  int j = b->localDepth - 1;",
      "  int flip = useHigh ? 1 << (globalDepth - 1 - j) : 1 << j;",
      "  return dir[i ^ flip];",
      "}"
    ],
    "extDelete": [
      "int extDelete(int k) {                         /* 刪除成功回傳 1 */",
      "  int i = dirIndex(k);",
      "  Bucket *b = dir[i];",
      "  int t = 0;",
      "  while (t < b->count && b->keys[t] != k) t++;",
      "  if (t == b->count) return 0;",
      "  b->keys[t] = b->keys[--b->count];",
      "  while (b->localDepth > 1) {                  /* 能合併就合併（這裡規定 local depth 至少 1） */",
      "    Bucket *s = buddyOf(i, b);",
      "    if (s->localDepth != b->localDepth || s->count + b->count > CAP) break;",
      "    for (int u = 0; u < s->count; u++) b->keys[b->count++] = s->keys[u];",
      "    for (int u = 0; u < (1 << globalDepth); u++)",
      "      if (dir[u] == s) dir[u] = b;",
      "    free(s);",
      "    b->localDepth--;",
      "  }",
      "  int canShrink = 1;                           /* 所有 local depth 都 < global depth 才能減半 */",
      "  while (globalDepth > 1 && canShrink) {",
      "    for (int u = 0; u < (1 << globalDepth); u++)",
      "      if (dir[u]->localDepth == globalDepth) canShrink = 0;",
      "    if (!canShrink) break;",
      "    int n = 1 << (globalDepth - 1);",
      "    if (useHigh)",
      "      for (int u = 0; u < n; u++) dir[u] = dir[2 * u];   /* 2u、2u+1 本來就指向同一個 */",
      "    globalDepth--;                             /* 後 d bit：下半部本來就是上半部的複本 */",
      "  }",
      "  return 1;",
      "}"
    ],
    "hLevel": [
      "int hLevel(int k, int lv) { return k % (N0 << lv); }       /* h_lv(k) = k mod (N0 · 2^lv) */"
    ],
    "lhAddr": [
      "int lhAddr(int k) {",
      "  int a = hLevel(k, level);",
      "  if (a < nextSplit) a = hLevel(k, level + 1);             /* 已經分裂過的 bucket：多看一個 bit */",
      "  return a;",
      "}"
    ],
    "lhSplit": [
      "void lhSplit(void) {                           /* 分裂 split pointer 指的那一個，不一定是溢位的那個 */",
      "  int old = nextSplit, img = nextSplit + (N0 << level);",
      "  int keep = 0;",
      "  for (int t = 0; t < lcount[old]; t++) {",
      "    int k = lkeys[old][t];",
      "    if (hLevel(k, level + 1) == img) lkeys[img][lcount[img]++] = k;",
      "    else lkeys[old][keep++] = k;",
      "  }",
      "  lcount[old] = keep;",
      "  nBuckets++;",
      "  nextSplit++;",
      "  if (nextSplit == (N0 << level)) {            /* 這一輪全部分裂完：level 加 1，指標回到 0 */",
      "    level++;",
      "    nextSplit = 0;",
      "  }",
      "}"
    ],
    "lhSearch": [
      "int lhSearch(int k) {",
      "  int a = lhAddr(k);",
      "  for (int t = 0; t < lcount[a]; t++)",
      "    if (lkeys[a][t] == k) return 1;",
      "  return 0;",
      "}"
    ],
    "lhInsert": [
      "void lhInsert(int k) {",
      "  if (lhSearch(k)) return;",
      "  int a = lhAddr(k);",
      "  int overflow = lcount[a] >= LCAP;            /* 主 bucket 已滿：這個 key 進 overflow chain */",
      "  lkeys[a][lcount[a]++] = k;",
      "  if (overflow && nBuckets < MAXB) lhSplit();  /* 觸發一次分裂 */",
      "}"
    ]
  };
  /* CODE-END */

  const BLANK = [""];
  const join = (...names) => names.reduce((a, n, i) => a.concat(i ? BLANK : [], SRC[n]), []);
  // 行號用內容找；from 指定從哪個函式開始找，避免不同函式裡相同的行互相混淆
  function lineFinder(code) {
    return (s, from) => {
      const start = from ? Math.max(0, code.findIndex((l) => l.includes(from))) : 0;
      const i = code.findIndex((l, j) => j >= start && l.includes(s));
      return i + 1;
    };
  }

  const BITS = 6;
  const bin = (v, n) => (n <= 0 ? "" : v.toString(2).padStart(n, "0"));
  const TONES = ["g1", "g2", "g3", "g4", "g5", "g6"];
  const NAMES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  /* ===================== Extendible hashing 模型（與 .c 相同） ===================== */
  function makeExt(cap, high) {
    const M = { D: 1, dir: [], B: {}, cap, high, made: 0 };
    newBucket(M, 1); newBucket(M, 1);
    M.dir = ["b0", "b1"];
    return M;
  }
  function newBucket(M, L) {
    const id = "b" + M.made;
    M.B[id] = { L, keys: [], name: NAMES[M.made % 26], tone: TONES[M.made % 6] };
    M.made++;
    return id;
  }
  const dirIndex = (M, h) => (M.high ? h >> (BITS - M.D) : h & ((1 << M.D) - 1));
  const addrBit = (M, h, j) => (M.high ? (h >> (BITS - 1 - j)) & 1 : (h >> j) & 1);
  const entryBit = (M, i, j) => (M.high ? (i >> (M.D - 1 - j)) & 1 : (i >> j) & 1);
  function doubleDir(M) {
    const n = 1 << M.D, d = [];
    for (let i = 0; i < n; i++) {
      if (M.high) { d[2 * i] = M.dir[i]; d[2 * i + 1] = M.dir[i]; }
      else { d[i] = M.dir[i]; d[i + n] = M.dir[i]; }
    }
    M.dir = d; M.D++;
  }
  function splitBucket(M, bid) {
    const b = M.B[bid], j = b.L;
    const nid = newBucket(M, j + 1), nb = M.B[nid];
    b.L = j + 1;
    const keep = [], moved = [];
    b.keys.forEach((k) => (addrBit(M, k, j) ? (nb.keys.push(k), moved.push(k)) : keep.push(k)));
    b.keys = keep;
    M.dir = M.dir.map((x, i) => (x === bid && entryBit(M, i, j) ? nid : x));
    return { nid, moved, j };
  }
  const findKey = (M, k) => M.B[M.dir[dirIndex(M, k)]].keys.includes(k);
  const bucketsOf = (M) => [...new Set(M.dir)];
  const cloneExt = (M) => JSON.parse(JSON.stringify(M));

  /* 依 directory 第一個指到它的格子排序 bucket，平均分配在 directory 的高度內 */
  function drawExt(M, o) {
    o = Object.assign({ ox: 0, top: 62, P: 30, dirX: 110, hdrX: 330, slotW: 70, keyW: 64, hl: {}, pre: "", title: true }, o);
    const hl = Object.assign({ cells: {}, hdr: {}, keys: {}, edges: {} }, o.hl);
    const R = 1 << M.D, block = R * o.P;
    const nodes = [], edges = [], labels = [];
    const cy = (i) => o.top + i * o.P + o.P / 2;
    const order = bucketsOf(M);
    const by = {};
    order.forEach((bid, r) => (by[bid] = o.top + (r + 0.5) * (block / order.length)));
    const slotX = (j) => o.ox + o.hdrX + 79 + j * o.slotW;
    if (o.title) {
      labels.push({ id: o.pre + "t-dir", x: o.ox + o.dirX - 32, y: o.top - 22, text: o.short ? `directory（D = ${M.D}）` : `directory（D = ${M.D}，${R} 格）`, cls: "title", anchor: "start" });
      labels.push({ id: o.pre + "t-bk", x: o.ox + o.hdrX - 35, y: o.top - 22, text: o.short ? `bucket（容量 ${M.cap}）` : `bucket（容量 ${M.cap}，${order.length} 個）`, cls: "title", anchor: "start" });
    }
    for (let i = 0; i < R; i++) {
      nodes.push({ id: o.pre + "c" + i, label: bin(i, M.D), x: o.ox + o.dirX, y: cy(i), shape: "box", w: 64, h: 24, state: hl.cells[i] || "default" });
    }
    order.forEach((bid) => {
      const b = M.B[bid];
      nodes.push({ id: o.pre + "h" + bid, label: `${b.name} L=${b.L}`, x: o.ox + o.hdrX, y: by[bid], shape: "box", w: 70, h: 24, tone: b.tone, state: hl.hdr[bid] || "default" });
      for (let j = 0; j < M.cap; j++) {
        if (j < b.keys.length) {
          const k = b.keys[j];
          nodes.push({ id: o.pre + "k" + k, label: bin(k, BITS), x: slotX(j), y: by[bid], shape: "box", w: o.keyW, h: 24, tone: b.tone, state: hl.keys[k] || "default" });
        } else {
          nodes.push({ id: o.pre + bid + "s" + j, label: "", x: slotX(j), y: by[bid], shape: "box", w: o.keyW, h: 24, state: "ghost" });
        }
      }
    });
    M.dir.forEach((bid, i) => edges.push({ from: o.pre + "c" + i, to: o.pre + "h" + bid, directed: false, tone: M.B[bid].tone, state: hl.edges[i] || "default" }));
    if (hl.pending) {
      const p = hl.pending;
      const pos = p.at === "cell" ? { x: o.ox + 40, y: cy(p.cell) } : { x: slotX(M.cap), y: by[p.bucket] };
      nodes.push({ id: o.pre + "k" + p.k, label: bin(p.k, BITS), x: pos.x, y: pos.y, shape: "box", w: o.keyW, h: 24, state: p.state || "compare" });
    }
    return { nodes, edges, labels, height: o.top + block + 16 };
  }

  /* ===================== Linear hashing 模型（與 .c 相同） ===================== */
  const N0 = 4, LMAXB = 16;
  function makeLin(cap) { return { cap, level: 0, next: 0, B: [[], [], [], []] }; }
  const hLevel = (k, lv) => k % (N0 << lv);
  function lhAddr(L, k) { let a = hLevel(k, L.level); if (a < L.next) a = hLevel(k, L.level + 1); return a; }
  function lhSplit(L) {
    const old = L.next, img = L.next + (N0 << L.level);
    const keep = [], moved = [];
    L.B[img] = [];
    L.B[old].forEach((k) => (hLevel(k, L.level + 1) === img ? (L.B[img].push(k), moved.push(k)) : keep.push(k)));
    L.B[old] = keep;
    L.next++;
    let up = false;
    if (L.next === N0 << L.level) { L.level++; L.next = 0; up = true; }
    return { old, img, moved, up };
  }
  const maxOver = (cap) => Math.floor((740 - 20 - (200 + cap * 66 + 20)) / 66) + 1;

  function drawLin(L, o) {
    o = Object.assign({ top: 62, P: 30, hl: {} }, o);
    const hl = Object.assign({ rows: {}, keys: {} }, o.hl);
    const nodes = [], edges = [], labels = [];
    const N = N0 << L.level;
    labels.push({ id: "lt", x: 20, y: 22, text: `level = ${L.level}，本輪開始時 N = ${N} 個 bucket；h${L.level}(k) = k mod ${N}，h${L.level + 1}(k) = k mod ${2 * N}`, cls: "title", anchor: "start" });
    labels.push({ id: "lp", x: 200 - 30, y: o.top - 16, text: "主 bucket", cls: "title", anchor: "start" });
    labels.push({ id: "lo", x: 200 + L.cap * 66 - 10, y: o.top - 16, text: "overflow chain", cls: "title", anchor: "start" });
    const ox = (j) => (j < L.cap ? 200 + j * 66 : 200 + j * 66 + 20);
    L.B.forEach((keys, i) => {
      const y = o.top + i * o.P + o.P / 2;
      const split = i < L.next || i >= N;
      nodes.push({ id: "r" + i, label: "B" + i, x: 110, y, shape: "box", w: 52, h: 24, state: hl.rows[i] || "default" });
      labels.push({ id: "hf" + i, x: 152, y, text: "h" + (split ? L.level + 1 : L.level), cls: split ? "strong" : "", anchor: "middle" });
      const n = Math.max(L.cap, keys.length);
      for (let j = 0; j < n; j++) {
        if (j < keys.length) {
          const k = keys[j];
          nodes.push({ id: "k" + k, label: String(k), x: ox(j), y, shape: "box", w: 58, h: 24, state: hl.keys[k] || (j >= L.cap ? "muted" : "default") });
        } else nodes.push({ id: "s" + i + "-" + j, label: "", x: ox(j), y, shape: "box", w: 58, h: 24, state: "ghost" });
      }
      if (keys.length > L.cap) edges.push({ from: "k" + keys[L.cap - 1], to: "k" + keys[L.cap], dashed: true, directed: true });
      for (let j = L.cap + 1; j < keys.length; j++) edges.push({ from: "k" + keys[j - 1], to: "k" + keys[j], dashed: true, directed: true });
    });
    const pointers = [{ id: "next", label: "next", target: "r" + L.next, dir: "left", state: hl.next || "active" }];
    return { nodes, edges, labels, pointers, height: o.top + L.B.length * o.P + 16 };
  }

  /* ===================== 靜態圖 ===================== */
  function buildExt(cap, high, keys) {
    const M = makeExt(cap, high);
    keys.forEach((k) => extInsertSilent(M, k));
    return M;
  }
  const FIGX = { dirX: 50, hdrX: 210, slotW: 68, title: true, short: true };
  function panel(M, ox, pre, hl, titleText, top) {
    const f = drawExt(M, Object.assign({}, FIGX, { ox, pre, hl, top: top || 70 }));
    f.labels.push({ id: pre + "pt", x: ox + 18, y: 18, text: titleText, cls: "strong", anchor: "start" });
    return f;
  }
  function merge(...fs) {
    return { nodes: [].concat(...fs.map((f) => f.nodes)), edges: [].concat(...fs.map((f) => f.edges)), labels: [].concat(...fs.map((f) => f.labels)), height: Math.max(...fs.map((f) => f.height)) };
  }

  figure("dh-structure", () => {
    const M = buildExt(2, false, [44, 9, 22, 6, 13]);
    const f = drawExt(M, { dirX: 120, hdrX: 360, hl: { cells: { 1: "compare", 3: "compare" }, hdr: { b1: "compare" } } });
    f.labels.push({ id: "n1", x: 360 - 35, y: f.height + 6, text: "B L=1：只看最後 1 bit（…1），所以 01、11 兩格都指向它", cls: "", anchor: "start" });
    return Object.assign(f, { width: 700, height: f.height + 24 });
  });

  figure("dh-split", () => {
    const A = buildExt(2, false, [44, 9, 22, 6, 13]);
    const B = buildExt(2, false, [44, 9, 22, 6, 13, 3]);
    const f = merge(
      panel(A, 0, "a", { hdr: { b1: "removed" }, cells: { 3: "compare" } }, "(a) 插入 3 前：B 已滿，L = 1 < D = 2"),
      panel(B, 410, "b", { hdr: { b1: "active", b3: "new" }, keys: { 3: "new" }, edges: { 3: "new" } }, "(b) 分裂 B，directory 不變")
    );
    return Object.assign(f, { width: 810 });
  });

  figure("dh-doubling", () => {
    const A = buildExt(2, false, [44, 9, 22, 6, 13]);
    const B = buildExt(2, false, [44, 9, 22, 6, 13, 2]);
    const f = merge(
      panel(A, 0, "a", { hdr: { b2: "removed" }, cells: { 2: "compare" } }, "(a) 插入 2 前：C 已滿，L = D = 2"),
      panel(B, 410, "b", { hdr: { b2: "active", b3: "new" }, keys: { 2: "new" }, cells: { 4: "new", 5: "new", 6: "new", 7: "new" } }, "(b) directory 加倍，再分裂 C")
    );
    return Object.assign(f, { width: 810 });
  });

  figure("dh-linear-state", () => {
    const L = makeLin(2);
    [8, 13, 5, 21, 30, 17, 2, 34, 11, 19].forEach((k) => linInsertSilent(L, k));
    const f = drawLin(L, { hl: { keys: { 21: "removed" } } });
    return Object.assign(f, { width: 600 });
  });

  function extInsertSilent(M, k) {
    if (findKey(M, k)) return true;
    for (;;) {
      const bid = M.dir[dirIndex(M, k)], b = M.B[bid];
      if (b.keys.length < M.cap) { b.keys.push(k); return true; }
      if (b.L === M.D) { if (M.D === EXT_MAXD) return false; doubleDir(M); }
      splitBucket(M, bid);
    }
  }
  function linInsertSilent(L, k) {
    const a = lhAddr(L, k);
    if (L.B[a].includes(k)) return true;
    const over = L.B[a].length >= L.cap;
    L.B[a].push(k);
    if (over && L.B.length < LMAXB) lhSplit(L);
    return true;
  }

  /* ===================== 輸入解析 ===================== */
  // 6 個字元都是 0/1 → 二進位 hash 值；否則是十進位整數
  function parseKeys(s, max, allowBin) {
    const toks = s.split(/[\s,，]+/).filter(Boolean);
    if (!toks.length) return { err: "請先輸入 key。" };
    const out = [];
    for (const t of toks) {
      let v;
      if (allowBin && /^[01]{6}$/.test(t)) v = parseInt(t, 2);
      else if (/^\d+$/.test(t)) v = Number(t);
      else return { err: `「${esc(t)}」不是整數。` };
      if (v > max) return { err: `「${esc(t)}」超出範圍（0～${max}）。` };
      out.push(v);
    }
    return { keys: out };
  }
  function flash(input) {
    input.classList.add("is-error");
    setTimeout(() => input.classList.remove("is-error"), 700);
  }

  const EXT_MAXD = 4;      // 畫面放得下 16 格 directory
  const MAXSTEP = 40;

  /* ===================== 動畫：extendible hashing ===================== */
  register("dh-ext", function (root) {
    const CODE_INS = join("dirIndex", "addrBit", "entryBit", "doubleDir", "splitBucket", "extSearch", "extInsert");
    const CODE_DEL = join("dirIndex", "buddyOf", "extDelete");
    const W = 740;
    const player = new Player(root, {
      title: "Extendible Hashing 可延展雜湊",
      width: W, height: 300, code: CODE_INS, wide: true,
      legend: [["compare", "目前定址的格子／bucket"], ["removed", "已滿（溢位）／被刪除"], ["active", "分裂中、搬動的 key"], ["new", "新的格子、bucket、key"], ["found", "找到"], ["g1", "底色：屬於哪個 bucket（名稱寫在 bucket 上）"]],
    });
    let cap = 2, high = false;
    let M = makeExt(cap, high);
    let order = [];       // 目前表中 key 的插入順序（切換設定時依序重建）

    const desc = (k) => `k = ${k} = <code>${bin(k, BITS)}</code>`;
    const used = (k, m) => (m.high ? `前 ${m.D} bit` : `後 ${m.D} bit`) + ` <code>${bin(dirIndex(m, k), m.D)}</code>`;

    function run(kind, build) {
      const code = kind === "del" ? CODE_DEL : CODE_INS;
      player.setCode(code);
      const ln = lineFinder(code);
      const r = new Recorder();
      let maxD = M.D;
      const F = (caption, line, hl) => {
        maxD = Math.max(maxD, M.D);
        const f = drawExt(M, { hl });
        f.caption = caption; f.line = line;
        r.push(f);
      };
      const extra = build(F, ln, r);
      const hgt = 62 + (1 << Math.max(maxD, M.D)) * 30 + 16;
      player.resize(W, Math.max(150, hgt));
      return { frames: r.frames, extra };
    }

    function stepInsert(F, ln, k) {
      if (findKey(M, k)) {
        const i = dirIndex(M, k);
        F(`${desc(k)} 已經在 bucket ${M.B[M.dir[i]].name} 裡，不重複放。`, ln("if (extSearch(k)) return 1;"), { cells: { [i]: "compare" }, keys: { [k]: "found" } });
        return "dup";
      }
      for (let round = 0; ; round++) {
        const i = dirIndex(M, k), bid = M.dir[i], b = M.B[bid];
        F(`${round ? "再試一次：" : "插入 "}${desc(k)}，取${used(k, M)} → directory[${bin(i, M.D)}]，指向 bucket ${b.name}。`,
          [ln(M.high ? "if (useHigh) return h >> (BITS - globalDepth);" : "return h & ((1 << globalDepth) - 1);"), ln("Bucket *b = dir[dirIndex(k)];", "int extInsert")],
          { cells: { [i]: "compare" }, hdr: { [bid]: "compare" }, edges: { [i]: "compare" }, pending: { k, at: "cell", cell: i } });
        if (b.keys.length < M.cap) {
          b.keys.push(k);
          F(`bucket ${b.name} 還有空位，放入後有 ${b.keys.length}／${M.cap} 個 key。`, ln("b->keys[b->count++] = k;"), { hdr: { [bid]: "compare" }, keys: { [k]: "new" } });
          return "ok";
        }
        const L = b.L, D = M.D;
        F(`bucket ${b.name} 已滿（${M.cap}／${M.cap}）。local depth L = ${L}，global depth D = ${D}：` +
          (L === D ? `L = D 表示只有 1 格指向 ${b.name}，分裂出來的新 bucket 沒有格子可以指，必須先把 directory 加倍。`
                   : `L &lt; D 表示有 2<sup>${D - L}</sup> = ${1 << (D - L)} 格指向 ${b.name}，可以直接分裂，directory 大小不變。`),
          ln("if (b->localDepth == globalDepth) {"), { hdr: { [bid]: "removed" }, pending: { k, at: "bucket", bucket: bid } });
        if (L === D) {
          if (D === EXT_MAXD) {
            F(`${iconHTML("alert")} directory 再加倍就是 ${1 << (D + 1)} 格，動畫畫面只放得下 ${1 << EXT_MAXD} 格，停在這裡（程式裡的上限是 64 格）。${desc(k)} 沒有放入；可以把 bucket 容量調大再試。`,
              ln("if (globalDepth == MAXD) return 0;"), { hdr: { [bid]: "removed" } });
            return "full";
          }
          doubleDir(M);
          const half = 1 << D, cells = {};
          for (let c = 0; c < (1 << M.D); c++) if (M.high || c >= half) cells[c] = "new";
          F(`directory 加倍：D = ${D} → ${M.D}，${half} 格 → ${2 * half} 格。` +
            (M.high ? "用前 d bit 時，原本第 i 格變成第 2i、2i+1 兩格，指向同一個 bucket。" : `用後 d bit 時，新的第 i + ${half} 格複製第 i 格的指標。`) +
            "bucket 本身還沒動，所以每個 bucket 被指到的格數都變成兩倍。",
            M.high ? [ln("dir[2 * i + 1] = dir[i];"), ln("dir[2 * i] = dir[i];")] : ln("dir[i + n] = dir[i];"),
            { cells, hdr: { [bid]: "removed" }, pending: { k, at: "bucket", bucket: bid } });
        }
        const { nid, moved, j } = splitBucket(M, bid);
        const nb = M.B[nid], keys = {};
        moved.forEach((x) => (keys[x] = "active"));
        const pos = M.high ? "從左數" : "從右數";
        F(`分裂 bucket ${b.name}：看第 ${j + 1} 個定址 bit（${pos}第 ${j + 1} 位），` +
          (moved.length ? `是 1 的 ${moved.join("、")} 搬到新 bucket ${nb.name}` : `沒有 key 是 1，新 bucket ${nb.name} 是空的`) +
          (moved.length === M.cap ? `（全部都搬過去，原本的 ${b.name} 變空）` : "") +
          `；兩個 bucket 的 L 都變成 ${j + 1}，原本指向 ${b.name}、而且第 ${j + 1} 個 bit 是 1 的格子改指 ${nb.name}。` +
          (moved.length === 0 || moved.length === M.cap ? "所有 key 都在同一邊，空位不一定騰到 k 要去的那邊，所以要回頭再試。" : ""),
          [ln("if (addrBit(k, j)) nb->keys[nb->count++] = k;"), ln("if (dir[i] == b && entryBit(i, j)) dir[i] = nb;")],
          { hdr: { [bid]: "active", [nid]: "new" }, keys, pending: { k, at: "cell", cell: dirIndex(M, k), state: "default" } });
      }
    }

    function doInsert(list) {
      let left = [], stopFull = null;
      const res = run("ins", (F, ln, r) => {
        F(`插入 ${list.length} 個 key：${list.join("、")}（容量 ${M.cap}，用${M.high ? "前" : "後"} d 個 bit 定址）。`, null, {});
        for (let t = 0; t < list.length; t++) {
          const snap = cloneExt(M), before = r.frames.length;
          const st = stepInsert(F, ln, list[t]);
          if (r.frames.length > MAXSTEP && t > 0) {           // 超過 40 步：這個 key 留到下一次
            r.frames.length = before;
            M = snap;
            left = list.slice(t);
            break;
          }
          if (st === "full") { left = list.slice(t + 1); stopFull = list[t]; break; }
          if (st === "ok") order.push(list[t]);
        }
        const rest = left.length ? `剩下的 ${left.join("、")} 已經放回輸入框。` : "";
        const tail = stopFull !== null ? `${stopFull} 放不進畫面上限 16 格的 directory，插入停止。${rest}`
          : left.length ? `一次最多播 ${MAXSTEP} 步，${rest}再按一次「插入」。` : "";
        F(`完成：D = ${M.D}，directory ${1 << M.D} 格，bucket ${bucketsOf(M).length} 個。${tail}`, null, {});
      });
      input.value = left.join(" ");
      player.load(res.frames);
    }

    function doSearch(k) {
      const res = run("ins", (F, ln) => {
        const i = dirIndex(M, k), bid = M.dir[i], b = M.B[bid];
        F(`搜尋 ${desc(k)}：取${used(k, M)} → directory[${bin(i, M.D)}] → bucket ${b.name}。只要讀這一個 bucket。`, ln("Bucket *b = dir[dirIndex(k)];", "int extSearch"),
          { cells: { [i]: "compare" }, hdr: { [bid]: "compare" }, edges: { [i]: "compare" } });
        const ok = b.keys.includes(k);
        F(ok ? `在 bucket ${b.name} 找到 ${k}。` : `bucket ${b.name} 裡沒有 ${k}，搜尋失敗（不用再看別的 bucket）。`,
          ok ? ln("if (b->keys[t] == k) return 1;") : ln("return 0;", "int extSearch"),
          { cells: { [i]: "compare" }, hdr: { [bid]: ok ? "found" : "removed" }, keys: ok ? { [k]: "found" } : {} });
      });
      player.load(res.frames);
    }

    function doDelete(k) {
      const res = run("del", (F, ln) => {
        let i = dirIndex(M, k);
        const bid = M.dir[i], b = M.B[bid];
        F(`刪除 ${desc(k)}：取${used(k, M)} → directory[${bin(i, M.D)}] → bucket ${b.name}。`, ln("int i = dirIndex(k);"),
          { cells: { [i]: "compare" }, hdr: { [bid]: "compare" }, edges: { [i]: "compare" } });
        if (!b.keys.includes(k)) {
          F(`bucket ${b.name} 裡沒有 ${k}，刪除失敗。`, ln("if (t == b->count) return 0;"), { hdr: { [bid]: "removed" } });
          return;
        }
        F(`在 bucket ${b.name} 找到 ${k}，把它移除。`, ln("b->keys[t] = b->keys[--b->count];"), { hdr: { [bid]: "compare" }, keys: { [k]: "removed" } });
        b.keys = b.keys.filter((x) => x !== k);
        order = order.filter((x) => x !== k);
        while (b.L > 1) {
          const jb = b.L - 1;
          const flip = M.high ? 1 << (M.D - 1 - jb) : 1 << jb;
          const sid = M.dir[i ^ flip], s = M.B[sid];
          const okMerge = sid !== bid && s.L === b.L && s.keys.length + b.keys.length <= M.cap;
          F(`檢查兄弟 bucket：把 directory[${bin(i, M.D)}] 的第 ${b.L} 個定址 bit 反過來是 directory[${bin(i ^ flip, M.D)}]，指向 ${s.name}（L = ${s.L}，${s.keys.length} 個 key）。` +
            (okMerge ? `兩個 L 相同、合起來 ${s.keys.length + b.keys.length} ≤ ${M.cap} 個，可以合併。`
                     : s.L !== b.L ? `${s.name} 的 L 和 ${b.name} 不同（它還分得更細），不能合併。` : `合起來 ${s.keys.length + b.keys.length} 個超過容量 ${M.cap}，不能合併。`),
            [ln("Bucket *s = buddyOf(i, b);"), ln("if (s->localDepth != b->localDepth || s->count + b->count > CAP) break;")],
            { hdr: { [bid]: "compare", [sid]: okMerge ? "active" : "removed" }, cells: { [i]: "compare", [i ^ flip]: "compare" } });
          if (!okMerge) break;
          const keys = {};
          s.keys.forEach((x) => { b.keys.push(x); keys[x] = "active"; });
          M.dir = M.dir.map((x) => (x === sid ? bid : x));
          delete M.B[sid];
          b.L--;
          F(`合併：${s.name} 的 key 移進 ${b.name}，指向 ${s.name} 的格子都改指 ${b.name}，${b.name} 的 L 變成 ${b.L}。`,
            [ln("if (dir[u] == s) dir[u] = b;"), ln("b->localDepth--;")], { hdr: { [bid]: "active" }, keys });
        }
        let shrunk = false;
        while (M.D > 1) {
          const deep = bucketsOf(M).filter((x) => M.B[x].L === M.D);
          if (deep.length) {
            const hdr = {}; deep.forEach((x) => (hdr[x] = "compare"));
            F(`還有 bucket（${deep.map((x) => M.B[x].name).join("、")}）的 L = D = ${M.D}，它只被 1 格指到，directory 不能減半。`,
              ln("if (dir[u]->localDepth == globalDepth) canShrink = 0;"), { hdr });
            break;
          }
          const n = 1 << (M.D - 1), d = [];
          for (let u = 0; u < n; u++) d[u] = M.high ? M.dir[2 * u] : M.dir[u];
          M.dir = d; M.D--; shrunk = true;
          i = dirIndex(M, k);
          F(`所有 bucket 的 L 都 &lt; D，每個 bucket 至少被 2 格指到，directory 減半：D 變成 ${M.D}，剩 ${1 << M.D} 格。`, ln("globalDepth--;"), {});
        }
        if (!shrunk && M.D === 1) F("directory 已經是最小的 2 格（這裡規定 D 至少 1），不再縮小。", null, {});
      });
      player.load(res.frames);
    }

    function rebuild(note) {
      const keys = order.slice();
      M = makeExt(cap, high); order = [];
      const skipped = [];
      keys.forEach((k) => (extInsertSilent(M, k) ? order.push(k) : skipped.push(k)));
      const f = drawExt(M, {});
      player.resize(W, Math.max(150, f.height));
      f.caption = note + (skipped.length ? ` ${iconHTML("alert")} ${skipped.join("、")} 放不進 16 格的 directory，已略過。` : "");
      f.line = null;
      player.load([f], { autoplay: false });
    }

    const input = ui.input(player, { value: "44 9 22 6 13 61 28", width: 150, placeholder: "0～63 或 6 位二進位" });
    const readKeys = (one) => {
      const p = parseKeys(input.value, 63, true);
      if (p.err || (one && p.keys.length !== 1)) {
        flash(input);
        const f = drawExt(M, {}); f.caption = `${iconHTML("alert")} ${p.err || "刪除、搜尋一次只能輸入一個 key。"} key 可以寫十進位 0～63，或剛好 6 位的二進位（例如 101100）。`; f.line = null;
        player.load([f], { autoplay: false });
        return null;
      }
      return p.keys;
    };
    ui.button(player, "插入", () => { const ks = readKeys(false); if (ks) doInsert(ks); });
    ui.button(player, "刪除", () => { const ks = readKeys(true); if (ks) doDelete(ks[0]); }, "ghost");
    ui.button(player, "搜尋", () => { const ks = readKeys(true); if (ks) doSearch(ks[0]); }, "ghost");
    const capBtn = ui.button(player, "容量：2", () => {
      cap = cap % 4 + 1; capBtn.textContent = "容量：" + cap;
      rebuild(`bucket 容量改成 ${cap}，依原插入順序重建。`);
    }, "ghost");
    const bitBtn = ui.button(player, "定址：後 d bit", () => {
      high = !high; bitBtn.textContent = "定址：" + (high ? "前" : "後") + " d bit";
      rebuild(`改用 hash 值的${high ? "前" : "後"} d 個 bit 定址，依原插入順序重建；可以和另一種比較 bucket 的分法。`);
    }, "ghost");
    const reset = (c, hi) => {
      cap = c; high = hi; capBtn.textContent = "容量：" + cap; bitBtn.textContent = "定址：" + (high ? "前" : "後") + " d bit";
      M = makeExt(cap, high); order = [];
    };
    ui.button(player, "例：本頁", () => { reset(2, false); doInsert([44, 9, 22, 6, 13, 61, 28]); }, "ghost");
    ui.button(player, "例：連續加倍", () => { reset(2, false); doInsert([0, 16, 8]); }, "ghost");
    ui.button(player, "例：刪除合併", () => {
      reset(2, false);
      [44, 9, 22, 6, 13, 61, 28].forEach((k) => { extInsertSilent(M, k); order.push(k); });
      doDelete(13);
    }, "ghost");
    ui.button(player, "清空", () => { reset(cap, high); rebuild("清空：回到 D = 1、兩個空 bucket。"); }, "ghost");

    // 初始示範：本頁例子
    reset(2, false);
    doInsert([44, 9, 22, 6, 13, 61, 28]);
    input.value = "44 9 22 6 13 61 28";
    player.frames[0].caption = iconHTML("play") + " 按播放看示範：容量 2、用後 d bit，依序插入 44、9、22、6、13、61、28。也可以自己輸入 key（十進位 0～63 或 6 位二進位）。";
    player.load(player.frames, { autoplay: false });
    // 示範結束後 M 已經是最終狀態，之後的操作接著做
  });

  /* ===================== 動畫：linear hashing ===================== */
  register("dh-linear", function (root) {
    const CODE = join("hLevel", "lhAddr", "lhSplit", "lhSearch", "lhInsert");
    const ln = lineFinder(CODE);
    const W = 740;
    const player = new Player(root, {
      title: "Linear Hashing 線性雜湊",
      width: W, height: 300, code: CODE, wide: true,
      legend: [["compare", "定址到的 bucket"], ["new", "剛放入／新 bucket"], ["active", "要分裂的 bucket、搬動的 key"], ["muted", "在 overflow chain 上"], ["found", "找到"], ["removed", "找不到"]],
    });
    let cap = 2;
    let L = makeLin(cap);
    let order = [];

    function frames(build) {
      const r = new Recorder();
      let rows = L.B.length;
      const F = (caption, line, hl) => {
        rows = Math.max(rows, L.B.length);
        const f = drawLin(L, { hl }); f.caption = caption; f.line = line; r.push(f);
      };
      build(F, r);
      player.resize(W, Math.max(170, 62 + rows * 30 + 16));
      return r.frames;
    }
    function addrText(k) {
      const N = N0 << L.level, a0 = hLevel(k, L.level);
      if (a0 < L.next) return `h${L.level}(${k}) = ${k} mod ${N} = ${a0} &lt; next = ${L.next}：B${a0} 這一輪已經分裂過，改用 h${L.level + 1}(${k}) = ${k} mod ${2 * N} = ${hLevel(k, L.level + 1)}`;
      return `h${L.level}(${k}) = ${k} mod ${N} = ${a0} ≥ next = ${L.next}：B${a0} 還沒分裂，直接用`;
    }
    function stepInsert(F, k) {
      const a = lhAddr(L, k);
      if (L.B[a].includes(k)) {
        F(`${k} 已經在 B${a} 裡，不重複放。`, ln("if (lhSearch(k)) return;"), { rows: { [a]: "compare" }, keys: { [k]: "found" } });
        return "dup";
      }
      const over = L.B[a].length >= L.cap;
      if (over && L.B[a].length - L.cap + 1 > maxOver(L.cap)) {
        F(`${iconHTML("alert")} B${a} 的 overflow chain 太長，畫面放不下，${k} 沒有放入。`, null, { rows: { [a]: "removed" } });
        return "full";
      }
      F(`插入 ${k}：${addrText(k)} → B${a}。`, [ln("int a = hLevel(k, level);"), ln("if (a < nextSplit) a = hLevel(k, level + 1);")], { rows: { [a]: "compare" } });
      L.B[a].push(k);
      if (!over) {
        F(`B${a} 主 bucket 還有空位，放入後 ${L.B[a].length}／${L.cap}。沒有溢位，不分裂。`, ln("lkeys[a][lcount[a]++] = k;"), { rows: { [a]: "compare" }, keys: { [k]: "new" } });
        return "ok";
      }
      F(`B${a} 主 bucket 已滿，${k} 接到 overflow chain 上。溢位觸發一次分裂。`, [ln("int overflow = lcount[a] >= LCAP;"), ln("lkeys[a][lcount[a]++] = k;")], { rows: { [a]: "removed" }, keys: { [k]: "new" } });
      if (L.B.length >= LMAXB) {
        F(`${iconHTML("alert")} 已經有 ${LMAXB} 個 bucket，畫面放不下更多列，這次不分裂（程式裡的上限是 64 個）。`, ln("if (overflow && nBuckets < MAXB) lhSplit();"), {});
        return "ok";
      }
      const old = L.next;
      F(`分裂的是 next 指的 B${old}` + (old === a ? "（剛好就是溢位的那個）" : `，不是剛溢位的 B${a}`) + `：linear hashing 照編號輪流分裂，B${a} 的 overflow 先留著，等輪到它。`,
        ln("if (overflow && nBuckets < MAXB) lhSplit();"), { rows: { [old]: "active", [a]: "removed" }, next: "active" });
      const N = N0 << L.level;
      const { img, moved, up } = lhSplit(L);
      const keys = {}; moved.forEach((x) => (keys[x] = "active"));
      F(`B${old} 用 h${up ? L.level : L.level + 1}(k) = k mod ${2 * N} 重新分配：` + (moved.length ? `${moved.join("、")} 的結果是 ${img}，搬到新的 B${img}` : `沒有 key 的結果是 ${img}，新的 B${img} 是空的`) +
        `；其餘留在 B${old}。` + (up ? `next 走完 B0～B${N - 1}，這一輪結束：level 變成 ${L.level}，next 回到 0，bucket 數 ${L.B.length} = ${N0 << L.level}。` : `next 往下移到 B${L.next}。`),
        up ? [ln("if (hLevel(k, level + 1) == img) lkeys[img][lcount[img]++] = k;"), ln("level++;")] : [ln("if (hLevel(k, level + 1) == img) lkeys[img][lcount[img]++] = k;"), ln("nextSplit++;")],
        { rows: { [old]: "active", [img]: "new" }, keys });
      return "ok";
    }
    function doInsert(list) {
      let left = [];
      const dropped = [];
      const fr = frames((F, r) => {
        F(`插入 ${list.length} 個 key：${list.join("、")}（一開始 4 個 bucket，主 bucket 容量 ${L.cap}，任何溢位都觸發一次分裂）。`, null, {});
        for (let t = 0; t < list.length; t++) {
          const snap = JSON.parse(JSON.stringify(L)), before = r.frames.length;
          const st = stepInsert(F, list[t]);
          if (r.frames.length > MAXSTEP && t > 0) { r.frames.length = before; L = snap; left = list.slice(t); break; }
          if (st === "ok") order.push(list[t]);
          if (st === "full") dropped.push(list[t]);
        }
        F(`完成：level = ${L.level}，next = ${L.next}，共 ${L.B.length} 個 bucket。` + (dropped.length ? `${dropped.join("、")} 因為 overflow chain 畫不下而沒有放入。` : "") + (left.length ? `一次最多播 ${MAXSTEP} 步，剩下的 ${left.join("、")} 已經放回輸入框。` : ""), null, {});
      });
      input.value = left.join(" ");
      player.load(fr);
    }
    function doSearch(k) {
      const fr = frames((F) => {
        const a = lhAddr(L, k);
        F(`搜尋 ${k}：${addrText(k)} → B${a}。`, [ln("int a = hLevel(k, level);"), ln("if (a < nextSplit) a = hLevel(k, level + 1);")], { rows: { [a]: "compare" } });
        const ok = L.B[a].includes(k);
        F(ok ? `沿著 B${a} 的主 bucket 和 overflow chain 找到 ${k}。` : `B${a}（含 overflow chain）裡沒有 ${k}，搜尋失敗。`,
          ok ? ln("if (lkeys[a][t] == k) return 1;") : ln("return 0;", "int lhSearch"), { rows: { [a]: ok ? "found" : "removed" }, keys: ok ? { [k]: "found" } : {} });
      });
      player.load(fr);
    }
    function rebuild(note) {
      const keys = order.slice();
      L = makeLin(cap); order = [];
      keys.forEach((k) => { linInsertSilent(L, k); order.push(k); });
      const f = drawLin(L, {}); f.caption = note; f.line = null;
      player.resize(W, Math.max(170, f.height));
      player.load([f], { autoplay: false });
    }
    const input = ui.input(player, { value: "8 13 5 21 30 17 2 34 11 19", width: 160, placeholder: "0～999，空白分隔" });
    const read = (one) => {
      const p = parseKeys(input.value, 999, false);
      if (p.err || (one && p.keys.length !== 1)) {
        flash(input);
        const f = drawLin(L, {}); f.caption = `${iconHTML("alert")} ${p.err || "搜尋一次只能輸入一個 key。"} 請輸入 0～999 的整數，多個用空白分隔。`; f.line = null;
        player.load([f], { autoplay: false });
        return null;
      }
      return p.keys;
    };
    ui.button(player, "插入", () => { const ks = read(false); if (ks) doInsert(ks); });
    ui.button(player, "搜尋", () => { const ks = read(true); if (ks) doSearch(ks[0]); }, "ghost");
    const capBtn = ui.button(player, "容量：2", () => { cap = cap % 4 + 1; capBtn.textContent = "容量：" + cap; rebuild(`主 bucket 容量改成 ${cap}，依原插入順序重建。`); }, "ghost");
    ui.button(player, "例：本頁", () => { cap = 2; capBtn.textContent = "容量：2"; L = makeLin(2); order = []; doInsert([8, 13, 5, 21, 30, 17, 2, 34, 11, 19]); }, "ghost");
    ui.button(player, "清空", () => { order = []; rebuild("清空：回到 4 個空 bucket，level = 0，next = 0。"); }, "ghost");

    doInsert([8, 13, 5, 21, 30, 17, 2, 34, 11, 19]);
    input.value = "8 13 5 21 30 17 2 34 11 19";
    player.frames[0].caption = iconHTML("play") + " 按播放看示範：4 個 bucket、容量 2，依序插入 8、13、5、21、30、17、2、34、11、19。注意溢位的 bucket 和被分裂的 bucket 常常不是同一個。";
    player.load(player.frames, { autoplay: false });
  });
})();
