/* =====================================================================
   Graph Representation（圖的表示法）主題的視覺化
   - graph-rep : 輸入無向／有向（可加權）圖的邊，同步畫出圖、相鄰矩陣、
                 相鄰串列；可切換相鄰多重串列、反相鄰串列、sequential 一維陣列；
                 「度數」「入度」「相鄰？」逐步比較各表示法要看幾格、走幾個節點
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/extract.py 從 code/data-structures/graph-representation.c 原封不動取出
  const CODE = {
    addEdgeMatrix: [
      "void addEdgeMatrix(int u, int v, int directed) {",
      "  adj[u][v] = 1;",
      "  if (!directed) adj[v][u] = 1;          /* 無向圖：對稱位置也要設 */",
      "}",
    ],
    insertFront: [
      "void insertFront(Node **list, int v) {   /* 插在前端：O(1)，但串列順序和輸入相反 */",
      "  Node *p = newNode(v);",
      "  p->link = *list;",
      "  *list = p;",
      "}",
    ],
    insertSorted: [
      "void insertSorted(Node **list, int v) {  /* 依編號由小到大：O(deg)，考題最常用的順序 */",
      "  Node *p = newNode(v);",
      "  while (*list != NULL && (*list)->vertex < v)",
      "    list = &(*list)->link;",
      "  p->link = *list;",
      "  *list = p;",
      "}",
    ],
    addEdgeList: [
      "void addEdgeList(int u, int v, int directed) {",
      "  insertSorted(&head[u], v);",
      "  if (!directed) insertSorted(&head[v], u);   /* 無向邊兩端各一個節點：共 2e 個 */",
      "}",
    ],
    addWeighted: [
      "void addWeighted(int u, int v, int w, int directed) {",
      "  WNode *p = malloc(sizeof(WNode));",
      "  if (p == NULL) exit(1);",
      "  cost[u][v] = w;                        /* 矩陣的格子直接存權重 */",
      "  p->vertex = v;",
      "  p->weight = w;                         /* 串列節點多一個 weight 欄位 */",
      "  p->link = whead[u];                    /* 插在 u 的串列前端 */",
      "  whead[u] = p;",
      "  if (!directed) addWeighted(v, u, w, 1);   /* 無向：反方向再加一次 */",
      "}",
    ],
    degreeMatrix: [
      "int degreeMatrix(int v) {                /* 無向圖的度數 = 第 v 列的和，O(n) */",
      "  int d = 0;",
      "  for (int j = 0; j < n; j++) d += adj[v][j];",
      "  return d;",
      "}",
    ],
    outDegreeMatrix: [
      "int outDegreeMatrix(int v) {             /* 有向圖：列和 = 出度 */",
      "  int d = 0;",
      "  for (int j = 0; j < n; j++) d += adj[v][j];",
      "  return d;",
      "}",
    ],
    inDegreeMatrix: [
      "int inDegreeMatrix(int v) {              /* 有向圖：行和 = 入度 */",
      "  int d = 0;",
      "  for (int i = 0; i < n; i++) d += adj[i][v];",
      "  return d;",
      "}",
    ],
    degreeList: [
      "int degreeList(int v) {                  /* 度數（有向圖是出度）：走過整條串列，O(deg v) */",
      "  int d = 0;",
      "  for (Node *p = head[v]; p != NULL; p = p->link) d++;",
      "  return d;",
      "}",
    ],
    isAdjacentMatrix: [
      "int isAdjacentMatrix(int u, int v) {     /* 相鄰矩陣：一格就知道，O(1) */",
      "  return adj[u][v];",
      "}",
    ],
    isAdjacentList: [
      "int isAdjacentList(int u, int v) {       /* 相鄰串列：沿 u 的串列找 v，O(deg u) */",
      "  for (Node *p = head[u]; p != NULL; p = p->link)",
      "    if (p->vertex == v) return 1;",
      "  return 0;",
      "}",
    ],
    inDegreeList: [
      "int inDegreeList(int v) {                /* 只有相鄰串列時求入度：要看遍所有串列，O(n + e) */",
      "  int d = 0;",
      "  for (int u = 0; u < n; u++)",
      "    for (Node *p = head[u]; p != NULL; p = p->link)",
      "      if (p->vertex == v) d++;",
      "  return d;",
      "}",
    ],
    buildInverse: [
      "void buildInverse(void) {                /* 反相鄰串列：每條 u -> v 在 inv[v] 放一個 u */",
      "  for (int u = 0; u < n; u++)",
      "    for (Node *p = head[u]; p != NULL; p = p->link)",
      "      insertSorted(&inv[p->vertex], u);",
      "}",
    ],
    isAdjacentInverse: [
      "int isAdjacentInverse(int u, int v) {   /* 有向邊 u -> v：在 inv[v] 裡找 u */",
      "  for (Node *p = inv[v]; p != NULL; p = p->link)",
      "    if (p->vertex == u) return 1;",
      "  return 0;",
      "}",
    ],
    inDegreeInverse: [
      "int inDegreeInverse(int v) {             /* 有了反相鄰串列，入度就是 inv[v] 的長度 */",
      "  int d = 0;",
      "  for (Node *p = inv[v]; p != NULL; p = p->link) d++;",
      "  return d;",
      "}",
    ],
    linkAfter: [
      "void linkAfter(int v, Edge *e) {         /* 把 e 接到 v 的串列尾端 */",
      "  if (mlast[v] == NULL) mhead[v] = e;",
      "  else if (mlast[v]->vertex1 == v) mlast[v]->link1 = e;   /* v 在舊邊的哪一端，就改哪一個 link */",
      "  else mlast[v]->link2 = e;",
      "  mlast[v] = e;",
      "}",
    ],
    addEdgeMulti: [
      "Edge *addEdgeMulti(int u, int v) {       /* 每條邊只有一個節點 */",
      "  Edge *e = malloc(sizeof(Edge));",
      "  if (e == NULL) exit(1);",
      "  e->mark = 0;",
      "  e->vertex1 = u;",
      "  e->vertex2 = v;",
      "  e->link1 = e->link2 = NULL;",
      "  linkAfter(u, e);",
      "  linkAfter(v, e);",
      "  return e;",
      "}",
    ],
    neighborsMulti: [
      "int neighborsMulti(int v, int out[]) {   /* 列出 v 的鄰居：v 是哪一端，就走哪一個 link */",
      "  int k = 0;",
      "  for (Edge *e = mhead[v]; e != NULL; ) {",
      "    if (e->vertex1 == v) {",
      "      out[k++] = e->vertex2;",
      "      e = e->link1;",
      "    } else {",
      "      out[k++] = e->vertex1;",
      "      e = e->link2;",
      "    }",
      "  }",
      "  return k;",
      "}",
    ],
    buildSequential: [
      "int buildSequential(void) {              /* 回傳用掉的格數 n + 1 + (串列節點總數) */",
      "  int pos = n + 1;                       /* node[0..n] 放起始位置，鄰居從 node[n+1] 開始 */",
      "  for (int v = 0; v < n; v++) {",
      "    node[v] = pos;",
      "    for (Node *p = head[v]; p != NULL; p = p->link) node[pos++] = p->vertex;",
      "  }",
      "  node[n] = pos;                         /* 哨兵：最後一個頂點的結尾 */",
      "  return pos;",
      "}",
    ],
    degreeSequential: [
      "int degreeSequential(int v) {            /* 度數 = 下一個頂點的起點 - 自己的起點 */",
      "  return node[v + 1] - node[v];",
      "}",
    ],
    isAdjacentSequential: [
      "int isAdjacentSequential(int u, int v) {",
      "  for (int k = node[u]; k < node[u + 1]; k++)",
      "    if (node[k] == v) return 1;",
      "  return 0;",
      "}",
    ],
    inDegreeSequential: [
      "int inDegreeSequential(int v) {          /* 有向圖求入度：掃過所有鄰居格，O(e) */",
      "  int d = 0;",
      "  for (int k = n + 1; k < node[n]; k++)",
      "    if (node[k] == v) d++;",
      "  return d;",
      "}",
    ],
  };

  // 把幾個函式接成右側程式碼；at(函式名, 片段…) 依內容找行號（找不到就丟錯，避免對錯行）
  function combo(names) {
    const lines = [], off = {};
    names.forEach((nm, i) => {
      if (i) lines.push("");
      off[nm] = lines.length;
      lines.push(...CODE[nm]);
    });
    const at = (nm, ...ss) => ss.map((s) => {
      const k = CODE[nm].findIndex((l) => l.includes(s));
      if (k < 0) throw new Error(`找不到程式行 ${nm}: ${s}`);
      return off[nm] + k + 1;
    });
    return { lines, at };
  }

  const W = 960, H = 400, MAXV = 8, MAXE = 14;
  const LAY = { TX: 140, MX: 300, HX: 616 };          // 圖的標題、矩陣第 0 行、串列頭節點的 x

  // ---------- 資料模型 ----------
  // M = { n, es: [{u, v, w}], directed, weighted, mode: "sorted" | "front" }
  const ekey = (M, u, v) => (M.directed ? `${u}>${v}` : `${Math.min(u, v)}-${Math.max(u, v)}`);
  const front = (M) => M.weighted || M.mode === "front";   // 加權圖照 addWeighted() 插在前端

  function listsOf(M, k) {
    const L = Array.from({ length: M.n }, () => []);
    const add = (u, x) => {
      if (front(M)) { L[u].unshift(x); return; }
      let i = 0;
      while (i < L[u].length && L[u][i].v < x.v) i++;
      L[u].splice(i, 0, x);
    };
    M.es.slice(0, k).forEach(({ u, v, w }) => { add(u, { v, w }); if (!M.directed) add(v, { v: u, w }); });
    return L;
  }
  function multiOf(M, k) {               // 相鄰多重串列：每個頂點的邊依輸入順序接在尾端
    const per = Array.from({ length: M.n }, () => []);
    M.es.slice(0, k).forEach((e, i) => { per[e.u].push(i); per[e.v].push(i); });
    const nxt = (x, i) => { const a = per[x], j = a.indexOf(i); return j + 1 < a.length ? a[j + 1] : null; };
    return {
      rows: M.es.slice(0, k).map((e, i) => ({ v1: e.u, v2: e.v, l1: nxt(e.u, i), l2: nxt(e.v, i) })),
      head: per.map((a) => (a.length ? a[0] : null)),
      per,
    };
  }
  function seqOf(M, L) {                 // node[0..n] 起始位置，node[n+1..] 鄰居
    const a = new Array(M.n + 1).fill(0);
    let pos = M.n + 1;
    for (let v = 0; v < M.n; v++) { a[v] = pos; L[v].forEach((x) => { a[pos++] = x.v; }); }
    a[M.n] = pos;
    return a;
  }

  // ---------- 繪製 ----------
  // st：k（已加入的邊數）、hv 頂點、he 邊、hc 矩陣格 "i,j"、hl 串列節點 "v,w"、hh 頭節點、
  //     hm 多重串列節點、hf 多重串列欄位 "i,f"、hs 一維陣列格、shown 已填的格、I 反相鄰串列、
  //     hr 列和 / hk 行和要強調的頂點、cost 底部成本
  function render(M, view, pos, st, lay) {
    st = st || {}; lay = lay || LAY;
    const k = st.k == null ? M.es.length : st.k;
    const es = M.es.slice(0, k);
    const nodes = [], edges = [], labels = [];
    const S = (m, key, d) => (m && m[key]) || d || "default";
    const { TX, MX, HX } = lay;

    // (a) 圖
    labels.push({ id: "ta", x: TX, y: 26, text: `(a) ${M.directed ? "有向圖" : "無向圖"}`, cls: "strong" });
    for (let v = 0; v < M.n; v++) nodes.push({ id: "g" + v, label: String(v), x: pos[v][0], y: pos[v][1], r: 17, state: S(st.hv, v) });
    es.forEach((e) => {
      edges.push({ from: "g" + e.u, to: "g" + e.v, directed: M.directed, state: S(st.he, ekey(M, e.u, e.v)) });
      if (M.weighted) {
        const [x1, y1] = pos[e.u], [x2, y2] = pos[e.v];
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
        labels.push({ id: `w${ekey(M, e.u, e.v)}`, x: (x1 + x2) / 2 - (dy / len) * 12, y: (y1 + y2) / 2 + (dx / len) * 12, text: String(e.w), cls: "strong" });
      }
    });

    // (b) 相鄰矩陣（加權圖是成本矩陣）
    const has = {};
    es.forEach((e) => { has[e.u + "," + e.v] = e.w || 1; if (!M.directed) has[e.v + "," + e.u] = e.w || 1; });
    const CW = 28, MY = 84, RH = 30;
    labels.push({ id: "tb", x: MX + ((M.n - 1) * CW) / 2 + 14, y: 26, text: M.weighted ? "(b) 成本矩陣 cost" : "(b) 相鄰矩陣 adj", cls: "strong" });
    const rowSum = new Array(M.n).fill(0), colSum = new Array(M.n).fill(0);
    for (let i = 0; i < M.n; i++) {
      labels.push({ id: "mr" + i, x: MX - 24, y: MY + i * RH, text: String(i), cls: st.hr === i || (st.hk == null && st.hv && st.hv[i] && st.hv[i] !== "default") ? "warn" : "" });
      labels.push({ id: "mc" + i, x: MX + i * CW, y: MY - 26, text: String(i), cls: st.hk === i ? "warn" : "" });
      for (let j = 0; j < M.n; j++) {
        const w = has[i + "," + j];
        if (w) { rowSum[i]++; colSum[j]++; }
        const label = M.weighted ? (i === j ? "0" : w ? String(w) : "∞") : (w ? "1" : "0");
        nodes.push({ id: `c${i}_${j}`, label, shape: "box", x: MX + j * CW, y: MY + i * RH, w: CW - 3, h: RH - 5, state: S(st.hc, i + "," + j, w ? "default" : "muted") });
      }
    }
    const SX = MX + M.n * CW;
    labels.push({ id: "msh", x: SX + 4, y: MY - 26, text: M.directed ? "出度" : "度數", anchor: "start" });
    for (let i = 0; i < M.n; i++) labels.push({ id: "ms" + i, x: SX + 14, y: MY + i * RH, text: String(rowSum[i]), cls: st.hr === i ? "warn" : "strong" });
    if (M.directed) {
      labels.push({ id: "mkh", x: MX - 16, y: MY + M.n * RH - 2, text: "入度", anchor: "end" });
      for (let j = 0; j < M.n; j++) labels.push({ id: "mk" + j, x: MX + j * CW, y: MY + M.n * RH - 2, text: String(colSum[j]), cls: st.hk === j ? "warn" : "strong" });
    }

    // (c) 右側：依 view 換表示法
    const RT = HX + 130;
    if (view === "list" || view === "inv") {
      const L = view === "inv" ? (st.I || []) : listsOf(M, k);
      const pre = view === "inv" ? "i" : "l";
      labels.push({ id: "tc", x: RT, y: 26, text: view === "inv" ? "(c) 反相鄰串列 inv[]" : M.weighted ? "(c) 相鄰串列（頂點/權重）" : "(c) 相鄰串列 head[]", cls: "strong" });
      for (let v = 0; v < M.n; v++) {
        const y = MY + v * 32;
        nodes.push({ id: "h" + v, label: String(v), shape: "box", x: HX, y, w: 30, h: 26, state: S(st.hh, v) });
        (L[v] || []).forEach((x, j) => {
          const id = `${pre}${v}_${x.v}`;
          nodes.push({ id, label: M.weighted && view === "list" ? `${x.v}/${x.w}` : String(x.v), shape: "box", x: HX + 48 + j * (M.weighted && view === "list" ? 50 : 46), y, w: M.weighted && view === "list" ? 40 : 32, h: 26, state: S(st.hl, v + "," + x.v) });
          edges.push({ from: j ? `${pre}${v}_${L[v][j - 1].v}` : "h" + v, to: id, directed: true });
        });
      }
      const cnt = (L || []).reduce((s, l) => s + (l ? l.length : 0), 0);
      labels.push({ id: "cc", x: HX + 100, y: MY + M.n * 32 + 4, text: `${M.n} 個頭節點、${cnt} 個串列節點`, anchor: "middle" });
    } else if (view === "multi") {
      const mm = multiOf(M, k);
      labels.push({ id: "tc", x: RT + 20, y: 26, text: "(c) 相鄰多重串列", cls: "strong" });
      const F = [["id", 68, 36], ["mark", 102, 28], ["v1", 132, 28], ["v2", 162, 28], ["l1", 200, 44], ["l2", 246, 44]];
      const HD = { id: "邊", mark: "mark", v1: "v1", v2: "v2", l1: "link1", l2: "link2" };
      labels.push({ id: "mhh", x: HX, y: MY - 24, text: "head" });
      F.forEach(([f, dx]) => labels.push({ id: "mf" + f, x: HX + dx, y: MY - 24, text: HD[f] }));
      const nm = (i) => (i == null ? "—" : "N" + i);
      for (let v = 0; v < M.n; v++) {
        nodes.push({ id: "mh" + v, label: `${v}→${mm.head[v] == null ? "—" : "N" + mm.head[v]}`, shape: "box", x: HX, y: MY + v * 32, w: 56, h: 24, state: S(st.hh, v) });
      }
      mm.rows.forEach((r, i) => {
        const y = MY + i * 22;
        const val = { id: "N" + i, mark: st.marks && st.marks[i] ? "1" : "0", v1: String(r.v1), v2: String(r.v2), l1: nm(r.l1), l2: nm(r.l2) };
        F.forEach(([f, dx, w]) => nodes.push({ id: `m${i}_${f}`, label: val[f], shape: "box", x: HX + dx, y, w, h: 20,
          state: S(st.hf, i + "," + f, S(st.hm, i, f === "id" ? "default" : "default")) }));
      });
      if (mm.rows.length <= 12) labels.push({ id: "cc", x: RT + 20, y: Math.max(MY + mm.rows.length * 22 + 2, MY + M.n * 32 - 4), text: `${mm.rows.length} 條邊、${mm.rows.length} 個邊節點`, anchor: "middle" });
    } else if (view === "seq") {
      const L = listsOf(M, M.es.length);
      const a = seqOf(M, L);
      labels.push({ id: "tc", x: RT, y: 26, text: "(c) Sequential 表示 node[]", cls: "strong" });
      const PER = 11;
      a.forEach((val, idx) => {
        const r = Math.floor(idx / PER), c = idx % PER, x = HX + 14 + c * 31, y = MY + 10 + r * 58;
        const shown = !st.shown || st.shown.has(idx);
        labels.push({ id: "si" + idx, x, y: y - 22, text: String(idx), cls: idx <= M.n ? "strong" : "" });
        nodes.push({ id: "s" + idx, label: shown ? String(val) : "", shape: "box", x, y, w: 28, h: 26, state: S(st.hs, idx, shown ? "default" : "ghost") });
      });
      const rows = Math.ceil(a.length / PER);
      const by = MY + 10 + rows * 58 - 18;
      labels.push({ id: "sn1", x: HX - 10, y: by, text: `粗體索引 0～${M.n}：起始位置（n + 1 = ${M.n + 1} 格）`, anchor: "start" });
      labels.push({ id: "sn2", x: HX - 10, y: by + 22, text: `${M.n + 1}～${a.length - 1}：鄰居（${M.directed ? "e" : "2e"} = ${a.length - M.n - 1} 格），共 ${a.length} 格`, anchor: "start" });
    }
    if (st.cost) labels.push({ id: "cost", x: MX - 30, y: H - 16, text: st.cost, anchor: "start", cls: "warn" });
    return { nodes, edges, labels };
  }

  // ---------- 範例 ----------
  const PRESET = {
    und: { text: "0-1 0-2 0-3 1-2 2-3 3-4", directed: false, pos: [[60, 120], [210, 100], [200, 240], [70, 260], [150, 345]] },
    dir: { text: "0-1 0-2 1-2 2-3 3-0 3-1", directed: true, pos: [[60, 110], [220, 110], [220, 280], [60, 280]] },
    wt: { text: "0-1:4 0-2:1 1-2:2 1-3:6 2-3:5", directed: false, pos: [[45, 190], [140, 95], [140, 290], [235, 190]] },
  };
  const circle = (n) => Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [140 + 100 * Math.cos(a), 215 + 115 * Math.sin(a)];
  });

  function parse(text, directed) {
    const toks = text.trim().split(/[\s,]+/).filter(Boolean);
    if (!toks.length) return "請輸入至少一條邊，格式像 0-1 1-2（加權寫成 0-1:5）。";
    if (toks.length > MAXE) return `最多 ${MAXE} 條邊，畫面才放得下。`;
    const seen = new Set(), es = [];
    let mx = 0, nw = 0;
    for (const t of toks) {
      const m = /^(\d+)-(\d+)(?::(\d+))?$/.exec(t);
      if (!m) return `「${esc(t)}」格式不對：每條邊寫成「頂點-頂點」，加權寫成「頂點-頂點:權重」，例如 2-5 或 2-5:7。`;
      const u = +m[1], v = +m[2];
      if (u >= MAXV || v >= MAXV) return `頂點編號請用 0～${MAXV - 1}（最多 ${MAXV} 個頂點）：「${esc(t)}」超出範圍。`;
      if (u === v) return `「${esc(t)}」是自己連到自己（self-loop），這裡只處理簡單圖。`;
      if (m[3] != null) { nw++; if (+m[3] < 1 || +m[3] > 99) return `「${esc(t)}」的權重請用 1～99。`; }
      const key = directed ? `${u}>${v}` : `${Math.min(u, v)}-${Math.max(u, v)}`;
      if (seen.has(key)) return `邊 ${directed ? `${u}→${v}` : `(${Math.min(u, v)}, ${Math.max(u, v)})`} 重複輸入了${directed ? "" : "（無向圖的 u-v 和 v-u 是同一條邊）"}。`;
      seen.add(key);
      es.push({ u, v, w: m[3] == null ? null : +m[3] });
      mx = Math.max(mx, u, v);
    }
    if (nw && nw !== es.length) return "有的邊有權重、有的沒有：加權圖每條邊都要寫權重（例如 0-1:5）。";
    if (nw) {                            // 加權節點比較寬，一條串列最多 6 個才放得下
      const deg = new Array(mx + 1).fill(0);
      es.forEach((e) => { deg[e.u]++; if (!directed) deg[e.v]++; });
      const big = deg.findIndex((d) => d > 6);
      if (big >= 0) return `加權圖的節點比較寬，每條串列最多 6 個節點：頂點 ${big} 有 ${deg[big]} 條邊。`;
    }
    return { n: mx + 1, es, weighted: nw > 0 };
  }

  register("graph-rep", function (root) {
    const player = new Player(root, {
      title: "Graph Representation 圖的表示法",
      width: W, height: H, wide: true, code: CODE.addEdgeMatrix,
      legend: [["new", "剛加入"], ["compare", "正在檢查"], ["found", "找到／算進來"], ["active", "要修改的欄位"], ["muted", "0（沒有邊）"]],
    });

    let M = null, pos = null, view = "list", mode = "sorted", lastOp = null;
    const en = (e) => (M.directed ? `${e.u}→${e.v}` : `(${e.u}, ${e.v})`);
    const F = (r, cap, line, st) => r.push(Object.assign(render(M, view, pos, st), { caption: cap, line }));

    function errFrame(msg, el) {
      if (el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
      const fr = M ? render(M, view, pos, { I: view === "inv" ? invLists() : null }) : { nodes: [], edges: [], labels: [] };
      player.load([Object.assign(fr, { caption: `${iconHTML("alert")} ${msg}`, line: null })], { autoplay: false });
    }

    // ---------- 建立 ----------
    function build() {
      const r = new Recorder();
      if (view === "seq") return buildSeq(r);
      if (view === "inv") return buildInv(r);
      if (view === "multi") return buildMulti(r);
      let C;
      if (M.weighted) C = combo(["addWeighted"]);
      else if (mode === "front") C = combo(["addEdgeMatrix", "insertFront"]);
      else C = combo(["addEdgeMatrix", "insertSorted", "addEdgeList"]);
      player.setCode(C.lines);
      F(r, `開始建立：${M.n} 個頂點、${M.es.length} 條${M.directed ? "有向" : "無向"}邊。矩陣先全部是 ${M.weighted ? "∞（對角線 0）" : "0"}，每個 head[v] 都是空串列。${M.weighted ? "加權圖照 addWeighted() 插在串列前端。" : mode === "front" ? "目前設定：串列節點<b>插在前端</b>（O(1)，順序會和輸入相反）。" : "目前設定：串列依編號<b>由小到大</b>插入（考題最常見）。"}`, null, { k: 0 });
      M.es.forEach((e, i) => {
        const key = ekey(M, e.u, e.v);
        const hc = { [e.u + "," + e.v]: "new" }, hl = { [e.u + "," + e.v]: "new" };
        if (!M.directed) { hc[e.v + "," + e.u] = "new"; hl[e.v + "," + e.u] = "new"; }
        let line, why;
        if (M.weighted) {
          line = C.at("addWeighted", "cost[u][v] = w;", "p->weight = w;", "p->link = whead[u];", "whead[u] = p;").concat(M.directed ? [] : C.at("addWeighted", "if (!directed)"));
          why = `cost[${e.u}][${e.v}] = ${e.w}${M.directed ? "" : `、cost[${e.v}][${e.u}] = ${e.w}`}；串列節點多存權重 ${e.w}，插在 head[${e.u}] 前端${M.directed ? "" : `，再對反方向呼叫一次，把 ${e.u} 插在 head[${e.v}] 前端`}。`;
        } else if (mode === "front") {
          line = C.at("addEdgeMatrix", "adj[u][v] = 1;").concat(M.directed ? [] : C.at("addEdgeMatrix", "if (!directed)"), C.at("insertFront", "p->link = *list;", "*list = p;"));
          why = `adj[${e.u}][${e.v}] = 1${M.directed ? "" : `，對稱的 adj[${e.v}][${e.u}] 也設 1`}；新節點插在 head[${e.u}] 最前面${M.directed ? "" : `，${e.u} 也插在 head[${e.v}] 最前面`}，不用往後找，O(1)。`;
        } else {
          line = C.at("addEdgeMatrix", "adj[u][v] = 1;").concat(M.directed ? [] : C.at("addEdgeMatrix", "if (!directed)"), C.at("addEdgeList", "insertSorted(&head[u], v);"), M.directed ? [] : C.at("addEdgeList", "if (!directed) insertSorted"));
          why = `adj[${e.u}][${e.v}] = 1${M.directed ? "（有向，只設這一格，矩陣不一定對稱）" : `，對稱的 adj[${e.v}][${e.u}] 也設 1`}；在 head[${e.u}] 依編號插入 ${e.v}${M.directed ? "，只記出邊" : `，在 head[${e.v}] 插入 ${e.u}：一條無向邊<b>兩端各一個節點</b>`}。`;
        }
        F(r, `第 ${i + 1} 條邊 ${en(e)}${M.weighted ? `，權重 ${e.w}` : ""}：${why}`, line, { k: i + 1, hv: { [e.u]: "active", [e.v]: "active" }, he: { [key]: "new" }, hc, hl });
      });
      const nodesCnt = M.directed ? M.es.length : 2 * M.es.length;
      F(r, `建好了。矩陣固定 ${M.n} × ${M.n} = ${M.n * M.n} 格，和邊數無關；串列是 ${M.n} 個頭節點 + ${nodesCnt} 個節點（${M.directed ? "有向圖每條邊一個" : `無向圖 2e = 2 × ${M.es.length}`}）。${M.directed ? "矩陣的<b>列和是出度、行和是入度</b>。" : "矩陣對稱，每列的和就是度數。"}在第二個輸入框輸入頂點或「u-v」試試度數與相鄰判斷。`, null, {});
      return r.frames;
    }

    function buildMulti(r) {
      const C = combo(["addEdgeMulti", "linkAfter"]);
      player.setCode(C.lines);
      F(r, `相鄰多重串列：<b>每條邊只有一個節點</b>，欄位是 mark、vertex1、vertex2、link1（vertex1 的下一條邊）、link2（vertex2 的下一條邊）。邊依輸入順序編號 N0、N1…，接到兩個端點串列的尾端。`, null, { k: 0 });
      M.es.forEach((e, i) => {
        const mm = multiOf(M, i);                       // 加入前的狀態：找兩端目前的最後一條邊
        const hf = { [i + ",id"]: "new", [i + ",v1"]: "new", [i + ",v2"]: "new" }, hh = {};
        const part = [e.u, e.v].map((x) => {
          const a = mm.per[x];
          if (!a.length) { hh[x] = "active"; return `head[${x}] 原本是空的，改指 N${i}`; }
          const p = a[a.length - 1], f = mm.rows[p].v1 === x ? "l1" : "l2";
          hf[p + "," + f] = "active";
          return `${x} 目前最後一條邊是 N${p}，${x} 是它的 vertex${f === "l1" ? 1 : 2}，所以改 N${p} 的 <b>link${f === "l1" ? 1 : 2}</b> 指向 N${i}`;
        });
        const line = C.at("addEdgeMulti", "e->vertex1 = u;", "e->vertex2 = v;", "linkAfter(u, e);", "linkAfter(v, e);");
        F(r, `N${i} = ${en(e)}：${part.join("；")}。`, line, { k: i + 1, hv: { [e.u]: "active", [e.v]: "active" }, he: { [ekey(M, e.u, e.v)]: "new" }, hc: { [e.u + "," + e.v]: "new", [e.v + "," + e.u]: "new" }, hm: { [i]: "new" }, hf, hh });
      });
      F(r, `建好了：${M.es.length} 條邊只用 ${M.es.length} 個邊節點（相鄰串列要 ${2 * M.es.length} 個）。從 head[v] 出發，<b>v 是 vertex1 就走 link1、是 vertex2 就走 link2</b>。輸入頂點按「度數」看走訪過程。`, null, {});
      return r.frames;
    }

    function buildInv(r) {
      const C = combo(["buildInverse"]);
      player.setCode(C.lines);
      const L = listsOf(M, M.es.length);
      const I = Array.from({ length: M.n }, () => []);
      F(r, `反相鄰串列 inv[v] 記的是「<b>誰指向 v</b>」（入邊）。做法：掃過每個 head[u] 的每個節點 u→w，就在 inv[w] 放一個 u。`, null, { I: I.map((l) => l.slice()) });
      for (let u = 0; u < M.n; u++) {
        L[u].forEach((x) => {
          let i = 0;
          while (i < I[x.v].length && I[x.v][i].v < u) i++;
          I[x.v].splice(i, 0, { v: u });
          F(r, `head[${u}] 裡有 ${x.v}，表示有邊 ${u}→${x.v}：在 inv[${x.v}] 依編號插入 ${u}。`, C.at("buildInverse", "for (int u = 0; u < n; u++)", "for (Node *p = head[u]", "insertSorted(&inv[p->vertex], u);"),
            { I: I.map((l) => l.slice()), hv: { [u]: "compare", [x.v]: "active" }, he: { [ekey(M, u, x.v)]: "compare" }, hc: { [u + "," + x.v]: "compare" }, hl: { [x.v + "," + u]: "new" }, hh: { [x.v]: "active" } });
        });
      }
      F(r, `完成：inv[v] 的長度就是 v 的<b>入度</b>（等於矩陣第 v 行的和）。相鄰串列適合問出邊、反相鄰串列適合問入邊，兩個一起存才能都快。`, null, { I });
      return r.frames;
    }

    function buildSeq(r) {
      const C = combo(["buildSequential"]);
      player.setCode(C.lines);
      const L = listsOf(M, M.es.length), a = seqOf(M, L), shown = new Set();
      F(r, `Sequential 表示把相鄰串列「攤平」成一個一維陣列 node[]：前 n + 1 = ${M.n + 1} 格放每個頂點的起始位置，鄰居從 node[${M.n + 1}] 開始依序排。沒有指標，總共 n + 1 + ${M.directed ? "e" : "2e"} = ${a.length} 格。`, C.at("buildSequential", "int pos = n + 1;"), { shown: new Set() });
      let pos = M.n + 1;
      for (let v = 0; v < M.n; v++) {
        shown.add(v);
        F(r, `node[${v}] = ${pos}：頂點 ${v} 的鄰居從第 ${pos} 格開始。`, C.at("buildSequential", "node[v] = pos;"), { shown: new Set(shown), hs: { [v]: "new" }, hv: { [v]: "compare" } });
        if (L[v].length) {
          const hs = {};
          L[v].forEach((x) => { shown.add(pos); hs[pos] = "new"; pos++; });
          F(r, `把 ${v} 的鄰居 ${L[v].map((x) => x.v).join("、")} 依序放進 node[${pos - L[v].length}..${pos - 1}]（${L[v].length} 格 = ${M.directed ? "出度" : "度數"}）。`, C.at("buildSequential", "for (Node *p = head[v]"), { shown: new Set(shown), hs, hv: { [v]: "compare" }, hr: v });
        }
      }
      shown.add(M.n);
      F(r, `最後 node[${M.n}] = ${a[M.n]} 當哨兵，讓最後一個頂點也能用 node[v + 1] − node[v] 算出度數。`, C.at("buildSequential", "node[n] = pos;"), { shown: new Set(shown), hs: { [M.n]: "new" } });
      F(r, `完成：v 的鄰居在 node[node[v]] ～ node[node[v + 1] − 1]，度數 = node[v + 1] − node[v]，O(1)。缺點是<b>插入或刪除一條邊要搬動後面所有格子</b>，適合建好就不再改的圖。`, null, {});
      return r.frames;
    }

    // ---------- 查詢：度數／入度／相鄰 ----------
    function degree(v, inward) {
      const r = new Recorder();
      const L = listsOf(M, M.es.length);
      const inc = {};
      M.es.forEach((e) => { if (e.u === v || e.v === v) if (!M.directed || (inward ? e.v === v : e.u === v)) inc[ekey(M, e.u, e.v)] = "found"; });
      const word = M.directed ? (inward ? "入度" : "出度") : "度數";
      let names;
      if (inward) names = ["inDegreeMatrix", view === "inv" ? "inDegreeInverse" : view === "seq" ? "inDegreeSequential" : "inDegreeList"];
      else {
        const mf = M.directed ? "outDegreeMatrix" : "degreeMatrix";
        names = view === "inv" ? [mf] : [mf, view === "multi" ? "neighborsMulti" : view === "seq" ? "degreeSequential" : "degreeList"];
      }
      const C = combo(names);
      player.setCode(C.lines);
      const mfn = names[0];
      const st = (o) => Object.assign({ I: view === "inv" ? invLists() : null }, o);
      F(r, `求頂點 ${v} 的${word}。先用矩陣：${inward ? `掃第 ${v} <b>行</b>（誰指向 ${v}）` : `掃第 ${v} 列`}，不管有幾條邊都要看滿 ${M.n} 格。${M.weighted ? "（成本矩陣數的是「不是 0 也不是 ∞」的格子。）" : ""}`, C.at(mfn, "int d = 0;"), st({ hv: { [v]: "compare" }, hr: inward ? null : v, hk: inward ? v : null }));
      const hc = {};
      let d = 0;
      for (let j = 0; j < M.n; j++) {
        const [a, b] = inward ? [j, v] : [v, j];
        const on = M.es.some((e) => (e.u === a && e.v === b) || (!M.directed && e.u === b && e.v === a));
        if (on) d++;
        hc[a + "," + b] = on ? "found" : "compare";
        F(r, `${M.weighted ? "cost" : "adj"}[${a}][${b}] ${on ? `有邊，d = ${d}` : "是 " + (M.weighted ? (a === b ? "0" : "∞") : "0") + "，跳過"}（矩陣已看 ${j + 1} 格）。`, C.at(mfn, "for (int"), st({ hv: { [v]: "compare" }, hc: Object.assign({}, hc), hr: inward ? null : v, hk: inward ? v : null, cost: `矩陣：看了 ${j + 1} 格` }));
      }
      const mcost = `矩陣看了 ${M.n} 格`;
      if (view === "inv" && !inward) {
        F(r, `矩陣得到${word} ${d}。反相鄰串列存的是<b>入邊</b>，看不出出度；出度要用相鄰串列 head[${v}]（切回「相鄰串列」再按一次）。`, null, st({ hv: { [v]: "found" }, he: inc, hc, hr: v, cost: mcost }));
        return r.frames;
      }
      // 第二種表示法
      const fn = names[1];
      let steps = 0, d2 = 0;
      if (view === "list" && !inward) {
        const hl = {};
        F(r, `改用相鄰串列：從 head[${v}] 出發，<b>串列有幾個節點就是${word}</b>。`, C.at(fn, "int d = 0;"), st({ hv: { [v]: "compare" }, hh: { [v]: "compare" }, hc, cost: mcost }));
        L[v].forEach((x) => {
          steps++; d2++; hl[v + "," + x.v] = "found";
          F(r, `節點 ${x.v}：d = ${d2}（串列走了 ${steps} 個節點）。`, C.at(fn, "for (Node *p = head[v]"), st({ hv: { [v]: "compare" }, hh: { [v]: "compare" }, hl: Object.assign({}, hl), hc, cost: `${mcost}｜串列：走了 ${steps} 個節點` }));
        });
      } else if (view === "list" && inward) {
        F(r, `只有相鄰串列時，串列記的是<b>出邊</b>：要知道誰指向 ${v}，只能把<b>每一條</b>串列都走完，數 vertex == ${v} 的節點。`, C.at(fn, "int d = 0;"), st({ hv: { [v]: "compare" }, hc, cost: mcost }));
        for (let u = 0; u < M.n; u++) {
          const hl = {};
          L[u].forEach((x) => {
            steps++;
            if (x.v === v) d2++;
            hl[u + "," + x.v] = x.v === v ? "found" : "compare";
          });
          F(r, `走完 head[${u}]（${L[u].length} 個節點）：${L[u].some((x) => x.v === v) ? `有 ${v}，表示 ${u}→${v}，d = ${d2}` : `沒有 ${v}`}。累計走了 ${steps} 個節點。`, C.at(fn, "for (int u = 0; u < n; u++)", "for (Node *p = head[u]", "if (p->vertex == v) d++;"), st({ hv: { [v]: "compare", [u]: "active" }, hh: { [u]: "compare" }, hl, hc, cost: `${mcost}｜串列：走了 ${steps} 個節點` }));
        }
      } else if (view === "inv") {
        const I = invLists();
        const hl = {};
        F(r, `改用反相鄰串列：inv[${v}] 存的就是指向 ${v} 的頂點，長度就是入度。`, C.at(fn, "int d = 0;"), st({ hv: { [v]: "compare" }, hh: { [v]: "compare" }, hc, cost: mcost }));
        I[v].forEach((x) => {
          steps++; d2++; hl[v + "," + x.v] = "found";
          F(r, `inv[${v}] 的節點 ${x.v}（邊 ${x.v}→${v}）：d = ${d2}。`, C.at(fn, "for (Node *p = inv[v]"), st({ hv: { [v]: "compare" }, hh: { [v]: "compare" }, hl: Object.assign({}, hl), hc, cost: `${mcost}｜inv：走了 ${steps} 個節點` }));
        });
      } else if (view === "multi") {
        const mm = multiOf(M, M.es.length);
        const hm = {}, out = [];
        F(r, `改用相鄰多重串列：從 head[${v}] = ${mm.head[v] == null ? "NULL" : "N" + mm.head[v]} 出發。每到一個邊節點，${v} 是 vertex1 就取 vertex2 當鄰居、走 link1；反之走 link2。`, C.at(fn, "for (Edge *e = mhead[v]"), st({ hv: { [v]: "compare" }, hh: { [v]: "compare" }, hc, cost: mcost }));
        let e = mm.head[v];
        while (e != null) {
          const row = mm.rows[e], one = row.v1 === v;
          steps++; out.push(one ? row.v2 : row.v1);
          hm[e] = "found";
          const hf = { [e + "," + (one ? "v1" : "v2")]: "compare", [e + "," + (one ? "l1" : "l2")]: "active" };
          const nx = one ? row.l1 : row.l2;
          F(r, `N${e} = (${row.v1}, ${row.v2})：${v} 是 vertex${one ? 1 : 2}，鄰居是 ${one ? row.v2 : row.v1}，下一步走 <b>link${one ? 1 : 2}</b> = ${nx == null ? "NULL（結束）" : "N" + nx}。`, one ? C.at(fn, "if (e->vertex1 == v)", "out[k++] = e->vertex2;", "e = e->link1;") : C.at(fn, "out[k++] = e->vertex1;", "e = e->link2;"),
            st({ hv: { [v]: "compare", [one ? row.v2 : row.v1]: "found" }, hh: { [v]: "compare" }, hm: Object.assign({}, hm), hf, hc, cost: `${mcost}｜多重串列：走了 ${steps} 個邊節點` }));
          e = nx;
        }
        d2 = out.length;
      } else if (view === "seq") {
        const a = seqOf(M, L);
        if (!inward) {
          d2 = a[v + 1] - a[v]; steps = 2;
          const hs = { [v]: "compare", [v + 1]: "compare" };
          for (let k = a[v]; k < a[v + 1]; k++) hs[k] = "found";
          F(r, `改用 sequential：${word} = node[${v + 1}] − node[${v}] = ${a[v + 1]} − ${a[v]} = ${d2}，只讀 2 格；鄰居就在 node[${a[v]}..${a[v + 1] - 1}]。`, C.at(fn, "return node[v + 1] - node[v];"), st({ hv: { [v]: "compare" }, hs, hc, cost: `${mcost}｜node[]：讀了 2 格` }));
        } else {
          const hs = {};
          F(r, `sequential 也只記出邊：要算入度得掃過 node[${M.n + 1}..${a.length - 1}] 全部 ${a.length - M.n - 1} 格，數有幾格是 ${v}。`, C.at(fn, "int d = 0;"), st({ hv: { [v]: "compare" }, hc, cost: mcost }));
          for (let k = M.n + 1; k < a.length; k++) { steps++; if (a[k] === v) d2++; hs[k] = a[k] === v ? "found" : "compare"; }
          F(r, `掃完 ${steps} 格，其中 ${d2} 格是 ${v}，入度 = ${d2}。`, C.at(fn, "for (int k = n + 1; k < node[n]; k++)", "if (node[k] == v) d++;"), st({ hv: { [v]: "compare" }, hs, hc, cost: `${mcost}｜node[]：掃了 ${steps} 格` }));
        }
      }
      const unit = view === "seq" ? "格" : view === "multi" ? "個邊節點" : "個節點";
      const other = { list: inward ? "相鄰串列（要走遍全部串列）" : "相鄰串列", inv: "反相鄰串列", multi: "多重串列", seq: "sequential 陣列" }[view];
      F(r, `頂點 ${v} 的${word} = <b>${d}</b>（綠色是算進來的邊）。矩陣看了 ${M.n} 格；${other}${view === "seq" ? (inward ? "掃了" : "讀了") : "走了"} ${steps} ${unit}。${inward && (view === "list" || view === "seq") ? "沒有反向結構時，求入度是 O(n + e)。" : `串列類的成本只跟 ${v} 的邊數有關，矩陣一定是 O(n)。`}`, null,
        st({ hv: { [v]: "found" }, he: inc, hc, hr: inward ? null : v, hk: inward ? v : null, hh: { [v]: "found" }, hl: view === "list" && !inward ? Object.fromEntries(L[v].map((x) => [v + "," + x.v, "found"])) : view === "inv" ? Object.fromEntries(invLists()[v].map((x) => [v + "," + x.v, "found"])) : {}, hm: view === "multi" ? Object.fromEntries(multiOf(M, M.es.length).per[v].map((i) => [i, "found"])) : {}, cost: `${mcost}｜${other}：${steps} ${unit}` }));
      return r.frames;
    }

    function invLists() {
      const L = listsOf(M, M.es.length), I = Array.from({ length: M.n }, () => []);
      for (let u = 0; u < M.n; u++) L[u].forEach((x) => I[x.v].push({ v: u }));
      return I;
    }

    function adjacent(u, v) {
      const r = new Recorder();
      const fn = { list: "isAdjacentList", inv: "isAdjacentInverse", multi: "neighborsMulti", seq: "isAdjacentSequential" }[view];
      const C = combo(["isAdjacentMatrix", fn]);
      player.setCode(C.lines);
      const L = listsOf(M, M.es.length);
      const ok = M.es.some((e) => (e.u === u && e.v === v) || (!M.directed && e.u === v && e.v === u));
      const key = ekey(M, u, v);
      const name = M.directed ? `${u}→${v}` : `(${u}, ${v})`;
      const st = (o) => Object.assign({ I: view === "inv" ? invLists() : null }, o);
      const hc = { [u + "," + v]: ok ? "found" : "removed" };
      F(r, `判斷 ${name} 是不是一條邊。矩陣：直接看 ${M.weighted ? "cost" : "adj"}[${u}][${v}]，${ok ? "有值" : M.weighted ? "是 ∞" : "是 0"}，<b>一格就知道</b>：${ok ? "相鄰" : "不相鄰"}。`, C.at("isAdjacentMatrix", "return adj[u][v];"), st({ hv: { [u]: "compare", [v]: "compare" }, hc, cost: "矩陣：看了 1 格" }));
      let steps = 0, found = false;
      const hl = {}, hm = {}, hs = {};
      if (view === "list" || view === "inv") {
        const [lst, tgt, owner] = view === "inv" ? [invLists()[v], u, v] : [L[u], v, u];
        F(r, `改用${view === "inv" ? `反相鄰串列：${u}→${v} 存在的話，inv[${v}] 裡會有 ${u}` : `相鄰串列：沿著 head[${u}] 找 ${v}`}，一個節點一個節點比。`, C.at(fn, view === "inv" ? "for (Node *p = inv[v]" : "for (Node *p = head[u]"), st({ hv: { [u]: "compare", [v]: "compare" }, hh: { [owner]: "compare" }, hc, cost: "矩陣：看了 1 格" }));
        for (const x of lst) {
          steps++;
          const hit = x.v === tgt;
          hl[owner + "," + x.v] = hit ? "found" : "compare";
          F(r, `第 ${steps} 個節點是 ${x.v}${hit ? `，找到了` : `，不是 ${tgt}，往下一個`}。`, C.at(fn, hit ? "if (p->vertex ==" : "for (Node *p ="), st({ hv: { [u]: "compare", [v]: "compare" }, hh: { [owner]: "compare" }, hl: Object.assign({}, hl), hc, cost: `矩陣：1 格｜串列：比了 ${steps} 個節點` }));
          if (hit) { found = true; break; }
        }
      } else if (view === "multi") {
        const mm = multiOf(M, M.es.length);
        F(r, `改用多重串列：從 head[${u}] 走 ${u} 的邊節點，看另一端是不是 ${v}。`, C.at(fn, "for (Edge *e = mhead[v]"), st({ hv: { [u]: "compare", [v]: "compare" }, hh: { [u]: "compare" }, hc, cost: "矩陣：看了 1 格" }));
        let e = mm.head[u];
        while (e != null) {
          const row = mm.rows[e], one = row.v1 === u, other = one ? row.v2 : row.v1;
          steps++;
          const hit = other === v;
          hm[e] = hit ? "found" : "compare";
          F(r, `N${e} = (${row.v1}, ${row.v2})：另一端是 ${other}${hit ? "，找到了" : `，不是 ${v}；${u} 是 vertex${one ? 1 : 2}，走 link${one ? 1 : 2}`}。`, one ? C.at(fn, "out[k++] = e->vertex2;", "e = e->link1;") : C.at(fn, "out[k++] = e->vertex1;", "e = e->link2;"), st({ hv: { [u]: "compare", [v]: "compare" }, hh: { [u]: "compare" }, hm: Object.assign({}, hm), hf: { [e + "," + (one ? "l1" : "l2")]: hit ? undefined : "active" }, hc, cost: `矩陣：1 格｜多重串列：比了 ${steps} 個邊節點` }));
          if (hit) { found = true; break; }
          e = one ? row.l1 : row.l2;
        }
      } else {
        const a = seqOf(M, L);
        hs[u] = "compare"; hs[u + 1] = "compare";
        F(r, `改用 sequential：${u} 的鄰居在 node[${a[u]}..${a[u + 1] - 1}]（由 node[${u}]、node[${u + 1}] 得知），逐格比對。`, C.at(fn, "for (int k = node[u]"), st({ hv: { [u]: "compare", [v]: "compare" }, hs: Object.assign({}, hs), hc, cost: "矩陣：看了 1 格" }));
        for (let k = a[u]; k < a[u + 1]; k++) {
          steps++;
          const hit = a[k] === v;
          hs[k] = hit ? "found" : "compare";
          F(r, `node[${k}] = ${a[k]}${hit ? "，找到了" : `，不是 ${v}`}。`, C.at(fn, hit ? "if (node[k] == v)" : "for (int k = node[u]"), st({ hv: { [u]: "compare", [v]: "compare" }, hs: Object.assign({}, hs), hc, cost: `矩陣：1 格｜node[]：比了 ${steps} 格` }));
          if (hit) { found = true; break; }
        }
      }
      // 總結：在三種表示中同時標出這條邊
      const fin = { hv: { [u]: ok ? "found" : "removed", [v]: ok ? "found" : "removed" }, hc: Object.assign({}, hc), cost: `矩陣：1 格｜${{ list: "串列", inv: "inv 串列", multi: "多重串列", seq: "node[]" }[view]}：${steps} ${view === "seq" ? "格" : "個節點"}` };
      if (ok) {
        fin.he = { [key]: "found" };
        if (!M.directed) fin.hc[v + "," + u] = "found";
        if (view === "list") { fin.hl = { [u + "," + v]: "found" }; if (!M.directed) fin.hl[v + "," + u] = "found"; }
        if (view === "inv") fin.hl = { [v + "," + u]: "found" };
        if (view === "multi") { const mm = multiOf(M, M.es.length); fin.hm = { [mm.rows.findIndex((x) => (x.v1 === u && x.v2 === v) || (x.v1 === v && x.v2 === u))]: "found" }; }
        if (view === "seq") { const a = seqOf(M, L); fin.hs = {}; for (let k = a[u]; k < a[u + 1]; k++) if (a[k] === v) fin.hs[k] = "found"; if (!M.directed) for (let k = a[v]; k < a[v + 1]; k++) if (a[k] === u) fin.hs[k] = "found"; }
      }
      F(r, ok
        ? `${name} 是一條邊，綠色標出它在各表示法中的位置${!M.directed && view !== "multi" ? `（無向邊在矩陣與串列中<b>都出現兩次</b>）` : view === "multi" ? "（多重串列中<b>只有一個節點</b>）" : ""}。矩陣 1 格；串列類要比 ${steps} 次（最多 ${view === "inv" ? `inv[${v}] 的長度` : `deg(${u})`} 次）。`
        : `${name} 不是邊：矩陣 1 格就確定；串列類要把 ${u} 的${view === "inv" ? `（inv[${v}] 的）` : ""}串列<b>全部比完</b>（${steps} 次）才能說「沒有」。`, null, st(fin));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 0-1 1-2 或 0-1:5", value: PRESET.und.text, width: 210 });
    let dirFlag = false, lastText = null;
    function setup(directed, preset) {
      if (preset) inE.value = preset.text;
      const g = parse(inE.value, directed);
      if (typeof g === "string") { errFrame(g, inE); return false; }
      if (view === "multi" && directed) view = "list";
      if (view === "inv" && !directed) view = "list";
      dirFlag = directed;
      const same = M && lastText === inE.value && M.directed === directed && pos && pos.length >= g.n;
      M = { n: g.n, es: g.es, directed, weighted: g.weighted, mode };
      pos = preset ? preset.pos : same ? pos : circle(g.n);
      lastText = inE.value;
      return true;
    }
    function run(op, autoplay) {
      lastOp = op;
      const fr = op();
      if (fr) player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "建立無向圖", () => { if (setup(false)) run(build); });
    ui.button(player, "建立有向圖", () => { if (setup(true)) run(build); });
    ui.button(player, "範例：無向", () => { view = "list"; if (setup(false, PRESET.und)) run(build); }, "ghost");
    ui.button(player, "範例：有向", () => { view = "list"; if (setup(true, PRESET.dir)) run(build); }, "ghost");
    ui.button(player, "範例：加權", () => { view = "list"; if (setup(false, PRESET.wt)) run(build); }, "ghost");
    const modeBtn = ui.button(player, "串列插入：由小到大", () => {
      mode = mode === "sorted" ? "front" : "sorted";
      modeBtn.textContent = mode === "sorted" ? "串列插入：由小到大" : "串列插入：插在前端";
      if (M) { M.mode = mode; view = "list"; run(build); }
    }, "ghost");
    function setView(vw) {
      if (!M) return;
      if (vw === "multi" && M.directed) return errFrame("相鄰多重串列是為<b>無向圖</b>設計的（每條邊一個節點、掛在兩個端點上）；有向圖對應的結構是十字鏈結串列，請看本頁的圖。");
      if (vw === "inv" && !M.directed) return errFrame("反相鄰串列只對<b>有向圖</b>有意義：無向圖的相鄰串列本來就同時記了兩個方向。請先建立有向圖。");
      view = vw;
      run(lastOp && lastOp !== build ? lastOp : build);
    }
    ui.button(player, "相鄰串列", () => setView("list"), "ghost");
    ui.button(player, "多重串列", () => setView("multi"), "ghost");
    ui.button(player, "反相鄰串列", () => setView("inv"), "ghost");
    ui.button(player, "Sequential", () => setView("seq"), "ghost");
    const inQ = ui.input(player, { placeholder: "頂點或 u-v", value: "2", width: 92 });
    function vertexArg() {
      const s = inQ.value.trim();
      if (!/^\d+$/.test(s) || +s >= M.n) { errFrame(`請在第二個輸入框輸入一個頂點編號 0～${M.n - 1}。`, inQ); return null; }
      return +s;
    }
    ui.button(player, "度數", () => { if (!M) return; const v = vertexArg(); if (v !== null) run(() => degree(v, false)); });
    ui.button(player, "入度", () => {
      if (!M) return;
      if (!M.directed) return errFrame("無向圖不分出度、入度，請按「度數」；要看入度請先「建立有向圖」。", null);
      const v = vertexArg(); if (v !== null) run(() => degree(v, true));
    });
    ui.button(player, "相鄰？", () => {
      if (!M) return;
      const m = /^(\d+)\s*[-,>\s]\s*(\d+)$/.exec(inQ.value.trim());
      if (!m || +m[1] >= M.n || +m[2] >= M.n) return errFrame(`請在第二個輸入框輸入兩個頂點，例如 1-3（編號 0～${M.n - 1}）。`, inQ);
      if (+m[1] === +m[2]) return errFrame("兩個頂點要不同：簡單圖沒有自己連到自己的邊。", inQ);
      run(() => adjacent(+m[1], +m[2]));
    });
    inE.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && setup(dirFlag)) run(build); });

    setup(false, PRESET.und);
    const demo = run(build, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：無向範例圖一條邊一條邊加入，矩陣（對稱的兩格）和相鄰串列（兩端各一個節點）同步更新。之後在第二個輸入框輸入頂點按「度數」、輸入 1-3 按「相鄰？」比較成本；按「多重串列」「Sequential」換右側的表示法。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const UND = { n: 5, es: PRESET.und.text.split(" ").map((t) => { const [u, v] = t.split("-").map(Number); return { u, v, w: null }; }), directed: false, weighted: false, mode: "sorted" };
  const DIR = { n: 4, es: PRESET.dir.text.split(" ").map((t) => { const [u, v] = t.split("-").map(Number); return { u, v, w: null }; }), directed: true, weighted: false, mode: "sorted" };
  const WT = { n: 4, es: PRESET.wt.text.split(" ").map((t) => { const m = /(\d+)-(\d+):(\d+)/.exec(t); return { u: +m[1], v: +m[2], w: +m[3] }; }), directed: false, weighted: true, mode: "sorted" };
  const FL = { TX: 115, MX: 268, HX: 474 };
  const shrink = (p, dx) => p.map(([x, y]) => [x * 0.9 + dx, y * 0.9 + 4]);

  figure("graph-representation-undirected", () => {
    const f = render(UND, "list", shrink(PRESET.und.pos, 4), { hr: 3, hv: { 3: "compare" }, hl: { "3,0": "compare", "3,2": "compare", "3,4": "compare" }, hc: { "3,0": "compare", "3,2": "compare", "3,4": "compare" } }, FL);
    f.labels.push({ id: "n1", x: 350, y: 356, text: "藍色：頂點 3 在三種表示中的樣子（第 3 列的和 = 串列長度 = 度數 3）", anchor: "middle" });
    return Object.assign(f, { width: 700, height: 372 });
  });

  figure("graph-representation-directed", () => {
    const I = Array.from({ length: 4 }, () => []);
    listsOf(DIR, 6).forEach((l, u) => l.forEach((x) => I[x.v].push({ v: u })));
    const P = shrink(PRESET.dir.pos, 4);
    const f = render(DIR, "list", P, { hk: 1, hc: { "0,1": "compare", "3,1": "compare" }, hl: { "0,1": "compare", "3,1": "compare" }, he: { "0>1": "compare", "3>1": "compare" } }, FL);
    const g = render(DIR, "inv", P, { I, hl: { "1,0": "compare", "1,3": "compare" }, hh: { 1: "compare" } }, FL);
    g.nodes.filter((n) => /^[hi]\d/.test(n.id)).forEach((n) => f.nodes.push(Object.assign({}, n, { id: "x" + n.id, x: n.x + 190 })));
    g.edges.filter((e) => /^[hi]\d/.test(e.from)).forEach((e) => f.edges.push({ from: "x" + e.from, to: "x" + e.to, directed: true }));
    f.labels = f.labels.filter((l) => l.id !== "tc" && l.id !== "cc");
    f.labels.push({ id: "tc1", x: 530, y: 26, text: "(c) head[]：出邊", cls: "strong" });
    f.labels.push({ id: "tc2", x: 720, y: 26, text: "(d) inv[]：入邊", cls: "strong" });
    f.labels.push({ id: "n1", x: 400, y: 304, text: "藍色：指向 1 的兩條邊 0→1、3→1。矩陣第 1 行的和 = inv[1] 的長度 = 入度 2；", anchor: "middle" });
    f.labels.push({ id: "n2", x: 400, y: 326, text: "只有 head[] 時，要走遍所有串列才找得到它們", anchor: "middle" });
    return Object.assign(f, { width: 800, height: 342 });
  });

  figure("graph-representation-multilist", () => {
    const f = render(UND, "multi", shrink(PRESET.und.pos, 4), { hm: { 1: "compare", 3: "compare", 4: "compare" }, hf: { "1,l2": "active", "3,l2": "active", "4,l1": "active" }, hh: { 2: "compare" }, hv: { 2: "compare" } }, FL);
    f.labels.push({ id: "n1", x: 350, y: 356, text: "頂點 2 的串列：head[2] = N1 →(2 是 v2，走 link2) N3 →(link2) N4 →(2 是 v1，走 link1) NULL", anchor: "middle" });
    return Object.assign(f, { width: 760, height: 372 });
  });

  figure("graph-representation-sequential", () => {
    const f = render(UND, "seq", shrink(PRESET.und.pos, 4), { hs: { 2: "compare", 3: "compare", 11: "found", 12: "found", 13: "found" }, hv: { 2: "compare" } }, FL);
    f.labels.push({ id: "n1", x: 350, y: 356, text: "頂點 2：node[2] = 11、node[3] = 14，鄰居在 node[11..13] = 0, 1, 3，度數 14 − 11 = 3", anchor: "middle" });
    return Object.assign(f, { width: 820, height: 372 });
  });

  figure("graph-representation-weighted", () => {
    const f = render(WT, "list", shrink(PRESET.wt.pos, 4), { hc: { "1,3": "compare", "3,1": "compare" }, hl: { "1,3": "compare", "3,1": "compare" }, he: { "1-3": "compare" } }, FL);
    f.labels.push({ id: "n1", x: 350, y: 312, text: "藍色：邊 (1, 3) 權重 6。矩陣存權重、沒有邊存 ∞；串列節點寫成「頂點/權重」", anchor: "middle" });
    return Object.assign(f, { width: 720, height: 330 });
  });

  // 上三角壓縮：5 × 5 對稱矩陣只存對角線以上的 10 格
  figure("graph-representation-triangle", () => {
    const nodes = [], labels = [], n = 5, CW = 34, X0 = 70, Y0 = 70;
    const A = [[0, 1, 1, 1, 0], [1, 0, 1, 0, 0], [1, 1, 0, 1, 0], [1, 0, 1, 0, 1], [0, 0, 0, 1, 0]];
    const idx = (i, j) => i * n - (i * (i + 1)) / 2 + (j - i - 1);
    labels.push({ id: "t1", x: X0 + 2 * CW, y: 22, text: "(a) 只存 i < j 的格子", cls: "strong" });
    for (let i = 0; i < n; i++) {
      labels.push({ id: "r" + i, x: X0 - 28, y: Y0 + i * CW, text: String(i) });
      labels.push({ id: "c" + i, x: X0 + i * CW, y: Y0 - 28, text: String(i) });
      for (let j = 0; j < n; j++) {
        const up = j > i;
        nodes.push({ id: `m${i}_${j}`, label: String(A[i][j]), shape: "box", x: X0 + j * CW, y: Y0 + i * CW, w: CW - 4, h: CW - 4, state: i === 1 && j === 3 ? "compare" : up ? "default" : "ghost" });
      }
    }
    labels.push({ id: "t2", x: 470, y: 22, text: "(b) 以列為主排成一維陣列 tri[]", cls: "strong" });
    for (let k = 0; k < 10; k++) {
      let i = 0;
      while (idx(i, n - 1) < k) i++;
      const j = k - idx(i, i + 1) + i + 1;
      const x = 300 + k * 36;
      labels.push({ id: "k" + k, x, y: 100, text: String(k), cls: "strong" });
      nodes.push({ id: "a" + k, label: String(A[i][j]), shape: "box", x, y: 128, w: 32, h: 30, state: k === 5 ? "compare" : "default" });
      labels.push({ id: "p" + k, x, y: 160, text: `${i},${j}` });
    }
    [[0, 3, "列 0：4 格"], [4, 6, "列 1：3 格"], [7, 8, "列 2：2 格"], [9, 9, "列 3：1 格"]].forEach(([a, b, t], q) => {
      labels.push({ id: "g" + q, x: 300 + ((a + b) / 2) * 36, y: 186 + (q % 2) * 20, text: t, anchor: "middle" });
    });
    labels.push({ id: "f1", x: 470, y: 240, text: "(1, 3) → k = 1 × 5 − 1 × 2 / 2 + (3 − 1 − 1) = 5", anchor: "middle" });
    labels.push({ id: "f2", x: 470, y: 266, text: "共 n(n − 1)/2 = 10 格，比 n² = 25 格省了一半以上", anchor: "middle" });
    return { width: 680, height: 260 + 30, nodes, edges: [], labels };
  });

  // 十字鏈結串列：弧節點放在（列 = tail、行 = head）的交叉點
  figure("graph-representation-orthogonal", () => {
    const nodes = [], edges = [], labels = [];
    const arcs = DIR.es.map((e) => [e.u, e.v]);
    const AX = (h) => 190 + h * 118, AY = (t) => 96 + t * 58;
    labels.push({ id: "t", x: 360, y: 18, text: "每條弧一個節點 (tail→head)：橫向串 tlink（出邊）、縱向串 hlink（入邊）", cls: "strong" });
    for (let v = 0; v < 4; v++) {
      nodes.push({ id: "L" + v, label: `${v}`, shape: "box", x: 70, y: AY(v), w: 40, h: 30, state: "compare" });
      labels.push({ id: "Lt" + v, x: 40, y: AY(v), text: "out", anchor: "end" });
      nodes.push({ id: "T" + v, label: `${v}`, shape: "box", x: AX(v), y: 48, w: 40, h: 28, state: "visited" });
      labels.push({ id: "Tt" + v, x: AX(v) + 26, y: 48, text: "in", anchor: "start" });
    }
    arcs.forEach(([t, h]) => nodes.push({ id: `a${t}_${h}`, label: `${t}→${h}`, shape: "box", x: AX(h), y: AY(t), w: 60, h: 30 }));
    for (let t = 0; t < 4; t++) {
      const row = arcs.filter((a) => a[0] === t).sort((a, b) => a[1] - b[1]);
      row.forEach((a, i) => edges.push({ from: i ? `a${t}_${row[i - 1][1]}` : "L" + t, to: `a${a[0]}_${a[1]}`, directed: true, state: "compare" }));
    }
    for (let h = 0; h < 4; h++) {
      const col = arcs.filter((a) => a[1] === h).sort((a, b) => a[0] - b[0]);
      col.forEach((a, i) => edges.push({ from: i ? `a${col[i - 1][0]}_${h}` : "T" + h, to: `a${a[0]}_${a[1]}`, directed: true, state: "visited", dashed: true }));
    }
    labels.push({ id: "n1", x: 360, y: 300, text: "左邊與上方是同一組頂點節點（firstOut、firstIn 兩個指標）；6 條弧只有 6 個弧節點", anchor: "middle" });
    return { width: 720, height: 318, nodes, edges, labels };
  });
})();
