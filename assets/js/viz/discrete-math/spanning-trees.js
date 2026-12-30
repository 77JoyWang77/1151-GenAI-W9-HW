/* =====================================================================
   Trees and Spanning Trees（樹與生成樹）主題的圖與動畫
   - prufer      : Prüfer 序列的編碼（樹 → 序列）與解碼（序列 → 樹）
   - matrix-tree : 建 Laplacian、刪一列一行、整數消去算行列式，並列舉所有生成樹
   CODE 由 .work/build_viz.py 從 code/discrete-math/spanning-trees.c 抽出，不要手改
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  const CODE = /*CODE-BEGIN*/{
    "encode": [
      "int pruferEncode(int seq[]) {                  /* 回傳長度 n − 2；做完 g 只剩最後一條邊 */",
      "  int deg[N], len = 0;",
      "  for (int v = 1; v <= n; v++) {",
      "    deg[v] = 0;",
      "    for (int u = 1; u <= n; u++) deg[v] += g[v][u];",
      "  }",
      "  for (int step = 0; step < n - 2; step++) {",
      "    int leaf = 1;",
      "    while (deg[leaf] != 1) leaf++;             /* 編號最小的葉子 */",
      "    int nb = 1;",
      "    while (!g[leaf][nb]) nb++;                 /* 葉子唯一的鄰居 */",
      "    seq[len++] = nb;                           /* 記下鄰居，不是葉子本身 */",
      "    g[leaf][nb] = g[nb][leaf] = 0;             /* 拔掉這片葉子 */",
      "    deg[leaf] = 0;",
      "    deg[nb]--;",
      "  }",
      "  return len;",
      "}"
    ],
    "decode": [
      "void pruferDecode(const int seq[], int len) {  /* 長度 len 的序列 → n = len + 2 個點的樹 */",
      "  int deg[N];",
      "  clearGraph(len + 2);",
      "  for (int v = 1; v <= n; v++) deg[v] = 1;",
      "  for (int i = 0; i < len; i++) deg[seq[i]]++; /* 出現 k 次的點，度數是 k + 1 */",
      "  for (int i = 0; i < len; i++) {",
      "    int leaf = 1;",
      "    while (deg[leaf] != 1) leaf++;             /* 目前編號最小的葉子 */",
      "    addEdge(leaf, seq[i]);",
      "    deg[leaf]--;                               /* 葉子接好了，之後不再出現 */",
      "    deg[seq[i]]--;                             /* seq[i] 少一個待接的位置 */",
      "  }",
      "  int u = 1;",
      "  while (deg[u] != 1) u++;",
      "  int v = u + 1;",
      "  while (deg[v] != 1) v++;",
      "  addEdge(u, v);                               /* 最後剩兩個點，連起來 */",
      "}"
    ],
    "mt": [
      "long long L[N][N];",
      "void buildLaplacian(void) {                    /* L = D − A */",
      "  for (int u = 1; u <= n; u++) {",
      "    L[u][u] = 0;",
      "    for (int v = 1; v <= n; v++)",
      "      if (v != u) {",
      "        L[u][v] = -g[u][v];                    /* 相鄰就填 −1 */",
      "        L[u][u] += g[u][v];                    /* 對角線累加成度數 */",
      "      }",
      "  }",
      "}",
      "",
      "long long det(long long a[N][N], int m) {      /* Bareiss 整數消去：每次除法都整除 */",
      "  long long prev = 1;",
      "  int sign = 1;",
      "  for (int k = 0; k < m - 1; k++) {",
      "    if (a[k][k] == 0) {                        /* 主元是 0：往下找一列交換 */",
      "      int r = k + 1;",
      "      while (r < m && a[r][k] == 0) r++;",
      "      if (r == m) return 0;                    /* 這一行往下全是 0：行列式為 0 */",
      "      for (int j = 0; j < m; j++) { long long t = a[k][j]; a[k][j] = a[r][j]; a[r][j] = t; }",
      "      sign = -sign;                            /* 交換兩列，行列式變號 */",
      "    }",
      "    for (int i = k + 1; i < m; i++) {",
      "      for (int j = k + 1; j < m; j++)",
      "        a[i][j] = (a[k][k] * a[i][j] - a[i][k] * a[k][j]) / prev;",
      "      a[i][k] = 0;",
      "    }",
      "    prev = a[k][k];",
      "  }",
      "  return sign * a[m - 1][m - 1];",
      "}",
      "",
      "long long spanningTreeCount(int skip) {        /* 刪掉第 skip 列與第 skip 行，取行列式 */",
      "  long long a[N][N];",
      "  int r = 0;",
      "  if (n == 1) return 1;                        /* 單一頂點：唯一的生成樹就是它自己 */",
      "  buildLaplacian();",
      "  for (int u = 1; u <= n; u++) {",
      "    if (u == skip) continue;",
      "    int c = 0;",
      "    for (int v = 1; v <= n; v++)",
      "      if (v != skip) a[r][c++] = L[u][v];",
      "    r++;",
      "  }",
      "  return det(a, n - 1);",
      "}"
    ],
    "enum": [
      "int parent[N];",
      "int findRoot(int x) { while (parent[x] != x) x = parent[x]; return x; }",
      "",
      "int isSpanningTree(const int pick[]) {         /* pick 裡是 n − 1 條邊的編號 */",
      "  for (int v = 1; v <= n; v++) parent[v] = v;",
      "  for (int i = 0; i < n - 1; i++) {",
      "    int a = findRoot(eu[pick[i]]), b = findRoot(ev[pick[i]]);",
      "    if (a == b) return 0;                      /* 兩端已經連通：這條邊會成環 */",
      "    parent[a] = b;",
      "  }",
      "  return 1;                                    /* n − 1 條邊都沒成環 ⇒ 是生成樹 */",
      "}",
      "",
      "long long countByEnumeration(int pick[], int k, int from) {   /* 從 ne 條邊挑 n − 1 條 */",
      "  if (k == n - 1) return isSpanningTree(pick);",
      "  long long total = 0;",
      "  for (int i = from; i < ne; i++) {",
      "    pick[k] = i;",
      "    total += countByEnumeration(pick, k + 1, i + 1);",
      "  }",
      "  return total;",
      "}"
    ]
  }/*CODE-END*/;
  // 行號依內容查找；找不到代表 .c 檔改過，直接丟錯讓測試抓到
  const lnOf = (code) => (s) => {
    const i = code.findIndex((l) => l.includes(s));
    if (i < 0) throw new Error("spanning-trees.js：程式碼裡找不到「" + s + "」");
    return i + 1;
  };
  const MINUS = "\u2212";
  const num = (v) => (v < 0 ? MINUS + (-v) : String(v));

  // ---------- 共用：解析邊「1-3 2-3」或「13 23」，單一數字代表（可能孤立的）頂點 ----------
  function parseEdges(text, maxV) {
    const toks = text.trim().split(/[\s,;]+/).filter(Boolean);
    if (!toks.length) return { err: "請輸入邊，例如 1-3 2-3 3-4（也可以寫成 13 23 34）。" };
    const edges = [], seen = new Set();
    let n = 0;
    for (const t of toks) {
      if (/^\d$/.test(t)) {
        const v = +t;
        if (v < 1 || v > maxV) return { err: `「${esc(t)}」超出範圍：頂點編號只能是 1～${maxV}。` };
        n = Math.max(n, v);
        continue;
      }
      const m = t.match(/^(\d)-?(\d)$/);
      if (!m) return { err: `「${esc(t)}」看不懂：每條邊寫成兩個 1～${maxV} 的數字，例如 1-3 或 13。` };
      const u = +m[1], v = +m[2];
      if (u < 1 || v < 1 || u > maxV || v > maxV) return { err: `「${esc(t)}」超出範圍：頂點編號只能是 1～${maxV}。` };
      if (u === v) return { err: `「${esc(t)}」是自迴圈（loop），本動畫只處理簡單圖，請拿掉。` };
      const a = Math.min(u, v), b = Math.max(u, v), key = a + "-" + b;
      if (seen.has(key)) return { err: `「${esc(t)}」重複了：本動畫只處理簡單圖，每對頂點最多一條邊。` };
      seen.add(key);
      edges.push([a, b]);
      n = Math.max(n, b);
    }
    return { n, edges };
  }

  function connected(n, edges) {
    const adj = Array.from({ length: n + 1 }, () => []);
    edges.forEach(([u, v]) => { adj[u].push(v); adj[v].push(u); });
    const seen = new Set([1]), st = [1];
    while (st.length) { const v = st.pop(); adj[v].forEach((u) => { if (!seen.has(u)) { seen.add(u); st.push(u); } }); }
    return seen.size === n;
  }

  // 有根樹的排版：根放在 root，葉子依 DFS 順序排開；樹很深時改成橫向
  function layoutTree(n, edges, root, W, top, bottom) {
    const adj = Array.from({ length: n + 1 }, () => []);
    edges.forEach(([u, v]) => { adj[u].push(v); adj[v].push(u); });
    adj.forEach((a) => a.sort((x, y) => x - y));
    const depth = {}, slot = {};
    let leaves = 0;
    (function rec(v, p, d) {
      depth[v] = d;
      const ch = adj[v].filter((u) => u !== p);
      if (!ch.length) { slot[v] = leaves++; return; }
      ch.forEach((u) => rec(u, v, d + 1));
      slot[v] = (slot[ch[0]] + slot[ch[ch.length - 1]]) / 2;
    })(root, 0, 0);
    const maxD = Math.max(...Object.values(depth)), pos = {};
    if (maxD > 4 || maxD > leaves) {                         // 橫向：深度沿 x
      const dx = Math.min(80, (W - 100) / Math.max(1, maxD));
      const dy = Math.min(60, (bottom - top) / Math.max(1, leaves - 1));
      const x0 = W / 2 - (dx * maxD) / 2, y0 = (top + bottom) / 2 - (dy * (leaves - 1)) / 2;
      for (let v = 1; v <= n; v++) pos[v] = { x: x0 + depth[v] * dx, y: y0 + slot[v] * dy };
    } else {                                                 // 直向：深度沿 y
      const dy = Math.min(55, (bottom - top) / Math.max(1, maxD));
      const dx = Math.min(80, (W - 120) / Math.max(1, leaves - 1));
      const x0 = W / 2 - (dx * (leaves - 1)) / 2, y0 = (top + bottom) / 2 - (dy * maxD) / 2;
      for (let v = 1; v <= n; v++) pos[v] = { x: x0 + slot[v] * dx, y: y0 + depth[v] * dy };
    }
    return pos;
  }

  const ekey = (u, v) => Math.min(u, v) + "-" + Math.max(u, v);

  /* =================================================================
     動畫一：Prüfer 序列
     ================================================================= */
  register("prufer", function (root) {
    const W = 640, H = 340;
    const player = new Player(root, {
      title: "Prüfer Sequence 普呂弗序列",
      width: W, height: H,
      code: CODE.encode,
      legend: [["compare", "最小的葉子／讀到的格"], ["visited", "其他葉子／已接好"], ["active", "鄰居"], ["new", "剛寫入／剛接上"], ["removed", "拔掉"], ["found", "完成"]],
    });
    const lnE = lnOf(CODE.encode), lnD = lnOf(CODE.decode);
    const BX = (i) => 120 + i * 48;

    // st：{ n, pos, alive:Set, edges:[[u,v]], vs:{v:state}, es:{key:state}, deg:[], ds:{v:state}, seq:[], slots, ss:{i:state} }
    function frame(st, caption, line) {
      const nodes = [], edges = [], labels = [];
      for (let v = 1; v <= st.n; v++) {
        if (!st.alive.has(v)) continue;
        nodes.push({ id: "v" + v, label: String(v), x: st.pos[v].x, y: st.pos[v].y, r: 18, state: st.vs[v] || "default" });
      }
      st.edges.forEach(([u, v]) => {
        if (st.alive.has(u) && st.alive.has(v)) edges.push({ from: "v" + Math.min(u, v), to: "v" + Math.max(u, v), state: st.es[ekey(u, v)] || "default" });
      });
      labels.push({ id: "t-v", x: 24, y: 236, text: "頂點", cls: "title", anchor: "start" });
      labels.push({ id: "t-d", x: 24, y: 270, text: "deg", cls: "title", anchor: "start" });
      labels.push({ id: "t-s", x: 24, y: 316, text: "序列", cls: "title", anchor: "start" });
      for (let v = 1; v <= st.n; v++) {
        labels.push({ id: "hv" + v, x: BX(v - 1), y: 236, text: String(v), cls: "strong" });
        nodes.push({ id: "d" + v, label: st.deg[v] > 0 ? String(st.deg[v]) : "0", x: BX(v - 1), y: 270, shape: "box", w: 40, h: 28, state: st.ds[v] || (st.deg[v] > 0 ? "default" : "muted") });
      }
      for (let i = 0; i < st.slots; i++) {
        const has = i < st.seq.length;
        nodes.push({ id: "s" + i, label: has ? String(st.seq[i]) : "", x: BX(i), y: 316, shape: "box", w: 40, h: 30, state: st.ss[i] || (has ? "default" : "ghost") });
      }
      return { nodes, edges, labels, caption, line };
    }

    function leavesOf(st) {
      const out = [];
      for (let v = 1; v <= st.n; v++) if (st.alive.has(v) && st.deg[v] === 1) out.push(v);
      return out;
    }

    function encode(n, edges) {
      player.setCode(CODE.encode);
      const r = new Recorder();
      const pos = layoutTree(n, edges, n, W, 34, 196);
      const deg = Array(n + 1).fill(0);
      edges.forEach(([u, v]) => { deg[u]++; deg[v]++; });
      const st = { n, pos, alive: new Set(Array.from({ length: n }, (_, i) => i + 1)), edges: edges.slice(), vs: {}, es: {}, deg, ds: {}, seq: [], slots: n - 2, ss: {} };
      r.push(frame(st, `n = ${n} 個點的樹，要拔 n − 2 = ${n - 2} 次葉子，序列長度就是 ${n - 2}。先算每個點的度數（下方 deg 列）：度數 1 的點就是葉子。`, lnE("deg[v] += g[v][u];")));
      const adjOf = (v) => st.edges.filter(([a, b]) => (a === v || b === v) && st.alive.has(a) && st.alive.has(b)).map(([a, b]) => (a === v ? b : a));
      for (let k = 0; k < n - 2; k++) {
        const leaves = leavesOf(st), leaf = leaves[0], nb = adjOf(leaf)[0];
        st.vs = {}; st.es = {}; st.ds = {}; st.ss = {};
        leaves.forEach((v) => { st.vs[v] = "visited"; });
        st.vs[leaf] = "compare"; st.ds[leaf] = "compare";
        r.push(frame(st, `第 ${k + 1} 次：目前的葉子是 {${leaves.join(", ")}}（deg = 1），取<b>編號最小</b>的 ${leaf}。`, lnE("while (deg[leaf] != 1) leaf++;")));
        st.vs[nb] = "active"; st.es[ekey(leaf, nb)] = "active";
        st.seq.push(nb); st.ss[k] = "new";
        r.push(frame(st, `${leaf} 唯一的鄰居是 <b>${nb}</b>，把 ${nb} 寫進序列第 ${k + 1} 格。記的是<b>鄰居</b>，不是葉子 ${leaf} 本身。`, lnE("seq[len++] = nb;")));
        st.vs[leaf] = "removed"; st.es[ekey(leaf, nb)] = "removed";
        const before = st.deg[nb];
        st.deg[leaf] = 0; st.deg[nb]--;
        st.ds = { [leaf]: "removed", [nb]: "active" };
        r.push(frame(st, `拔掉葉子 ${leaf} 和它的邊：deg[${nb}] 由 ${before} 變成 ${st.deg[nb]}${st.deg[nb] === 1 ? `，${nb} 變成新的葉子` : ""}。`, lnE("deg[nb]--;")));
        st.alive.delete(leaf);
      }
      st.vs = {}; st.es = {}; st.ds = {}; st.ss = {};
      const rest = [...st.alive];
      rest.forEach((v) => { st.vs[v] = "found"; st.ds[v] = "found"; });
      st.edges.forEach(([u, v]) => { if (st.alive.has(u) && st.alive.has(v)) st.es[ekey(u, v)] = "found"; });
      for (let i = 0; i < st.seq.length; i++) st.ss[i] = "found";
      const cnt = {};
      st.seq.forEach((x) => { cnt[x] = (cnt[x] || 0) + 1; });
      const check = Object.keys(cnt).map((x) => `${x} 出現 ${cnt[x]} 次（deg ${deg0(edges, +x)}）`).join("、");
      r.push(frame(st, `只剩 ${rest.join("、")} 兩點就停。Prüfer 序列 = (${st.seq.join(", ")})。檢查：${check}，每個點出現次數 = 度數 − 1；葉子一次都不出現。`, lnE("return len;")));
      return r.frames;
    }
    const deg0 = (edges, v) => edges.filter(([a, b]) => a === v || b === v).length;

    function decode(seq) {
      player.setCode(CODE.decode);
      const n = seq.length + 2;
      // 先算出最後的樹，用它決定頂點位置
      const d = Array(n + 1).fill(1);
      seq.forEach((a) => { d[a]++; });
      const plan = [];
      for (const a of seq) {
        let leaf = 1;
        while (d[leaf] !== 1) leaf++;
        plan.push([leaf, a]);
        d[leaf]--; d[a]--;
      }
      const last = [];
      for (let v = 1; v <= n; v++) if (d[v] === 1) last.push(v);
      const all = plan.concat([last]);
      const pos = layoutTree(n, all, n, W, 34, 196);

      const r = new Recorder();
      const deg = Array(n + 1).fill(1);
      seq.forEach((a) => { deg[a]++; });
      const st = { n, pos, alive: new Set(Array.from({ length: n }, (_, i) => i + 1)), edges: [], vs: {}, es: {}, deg, ds: {}, seq: seq.slice(), slots: seq.length, ss: {} };
      r.push(frame(st, `序列長度 ${seq.length} ⇒ n = ${seq.length} + 2 = ${n} 個點。每個點的度數 = 在序列中出現的次數 + 1（下方 deg 列），還沒出現在序列裡的點都是葉子。`, lnD("deg[seq[i]]++;")));
      const done = new Set();
      plan.forEach(([leaf, a], i) => {
        st.vs = {}; st.es = {}; st.ds = {}; st.ss = {};
        done.forEach((v) => { st.vs[v] = "visited"; });
        for (let j = 0; j < i; j++) st.ss[j] = "muted";
        st.ss[i] = "compare"; st.vs[leaf] = "compare"; st.ds[leaf] = "compare";
        const cands = [];
        for (let v = 1; v <= n; v++) if (st.deg[v] === 1) cands.push(v);
        r.push(frame(st, `讀第 ${i + 1} 格：${a}。目前 deg = 1 的點是 {${cands.join(", ")}}，取最小的 ${leaf}（它不會再出現在後面的序列裡，可以放心接上）。`, lnD("while (deg[leaf] != 1) leaf++;")));
        st.edges.push([leaf, a]); st.es[ekey(leaf, a)] = "new"; st.vs[a] = "active";
        st.deg[leaf]--; st.deg[a]--;
        st.ds = { [leaf]: "muted", [a]: "active" };
        r.push(frame(st, `接上邊 ${leaf}–${a}。deg[${leaf}] 變 0（用完了），deg[${a}] 減 1 變成 ${st.deg[a]}${st.deg[a] === 1 ? `，${a} 之後可以當葉子` : ""}。`, lnD("addEdge(leaf, seq[i]);")));
        done.add(leaf);
      });
      st.vs = {}; st.es = {}; st.ds = {}; st.ss = {};
      done.forEach((v) => { st.vs[v] = "visited"; });
      for (let j = 0; j < seq.length; j++) st.ss[j] = "muted";
      st.edges.push(last); st.es[ekey(last[0], last[1])] = "new";
      last.forEach((v) => { st.vs[v] = "compare"; st.ds[v] = "compare"; });
      r.push(frame(st, `序列讀完，剩下 deg = 1 的只有 ${last[0]} 和 ${last[1]}，把它們連起來。`, lnD("addEdge(u, v);")));
      st.vs = {}; st.es = {}; st.ds = {}; st.ss = {};
      for (let v = 1; v <= n; v++) { st.vs[v] = "found"; st.deg[v] = deg0(st.edges, v); st.ds[v] = "found"; }
      st.edges.forEach(([u, v]) => { st.es[ekey(u, v)] = "found"; });
      for (let j = 0; j < seq.length; j++) st.ss[j] = "found";
      r.push(frame(st, `完成：${n} 個點、${n - 1} 條邊的樹（下方 deg 列換成最後的度數）。拿這棵樹重新編碼，會得到同一個序列 (${seq.join(", ")})，這就是一一對應。`, null));
      return r.frames;
    }

    const showErr = (msg) => player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });

    function readTree() {
      const p = parseEdges(edgeIn.value, 9);
      if (p.err) return showErr(p.err), null;
      const { n, edges } = p;
      if (n < 3) return showErr("至少要 3 個點：n = 2 時序列是空的（長度 n − 2 = 0），沒有東西可以看。"), null;
      if (edges.length !== n - 1) return showErr(`最大編號是 ${n}，所以有 ${n} 個點；樹要恰好 n − 1 = ${n - 1} 條邊，你給了 ${edges.length} 條。${edges.length > n - 1 ? "邊太多一定有環。" : "邊太少一定不連通（或有編號沒用到）。"}`), null;
      if (!connected(n, edges)) return showErr(`邊數是 ${n - 1} 但圖不連通，所以一定有環：不是樹。請檢查 1～${n} 每個編號都有接上。`), null;
      return { n, edges };
    }

    function readSeq() {
      const toks = seqIn.value.trim().split(/[\s,;()]+/).filter(Boolean);
      if (!toks.length) return showErr("請輸入序列，例如 3 3 4 4 6。"), null;
      if (toks.length > 7) return showErr(`序列有 ${toks.length} 項，代表 n = ${toks.length + 2} 個點，畫面最多 9 個點，請輸入 1～7 項。`), null;
      const n = toks.length + 2, seq = [];
      for (const t of toks) {
        if (!/^\d+$/.test(t)) return showErr(`「${esc(t)}」不是正整數。`), null;
        const v = +t;
        if (v < 1 || v > n) return showErr(`長度 ${toks.length} 的序列代表 n = ${n} 個點，每一項只能是 1～${n}；「${esc(t)}」超出範圍。`), null;
        seq.push(v);
      }
      return seq;
    }

    const edgeIn = ui.input(player, { placeholder: "樹的邊，例如 1-3 2-3", value: "1-3 2-3 3-4 4-5 4-6 6-7", width: 210 });
    ui.button(player, "編碼", () => { seqIn.classList.remove("is-error"); const t = readTree(); if (t) player.load(encode(t.n, t.edges)); });
    const seqIn = ui.input(player, { placeholder: "序列，例如 3 3 4 4 6", value: "3 3 4 4 6", width: 150 });
    ui.button(player, "解碼", () => { const s = readSeq(); if (s) player.load(decode(s)); });
    const PRESETS = {
      "範例樹": ["1-3 2-3 3-4 4-5 4-6 6-7", null],
      "星形": ["1-2 1-3 1-4 1-5 1-6", null],
      "路徑": ["1-4 4-2 2-6 6-3 3-5", null],
      "序列 4 4 4 5 6 6": [null, "4 4 4 5 6 6"],
      "序列 1 1 1 1 1 1 1": [null, "1 1 1 1 1 1 1"],
    };
    Object.keys(PRESETS).forEach((name) => ui.button(player, name, () => {
      const [e, s] = PRESETS[name];
      if (e) { edgeIn.value = e; const t = readTree(); if (t) player.load(encode(t.n, t.edges)); }
      else { seqIn.value = s; const q = readSeq(); if (q) player.load(decode(q)); }
    }, "ghost"));

    const demo = encode(7, [[1, 3], [2, 3], [3, 4], [4, 5], [4, 6], [6, 7]]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：把左邊這棵樹編碼成 Prüfer 序列。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     動畫二：Matrix-Tree Theorem
     ================================================================= */
  register("matrix-tree", function (root) {
    const W = 640, H = 290;
    const player = new Player(root, {
      title: "Matrix-Tree Theorem 矩陣樹定理",
      width: W, height: H,
      code: CODE.mt,
      legend: [["compare", "目前的頂點／列"], ["active", "主元、鄰居"], ["new", "剛填入／剛算出"], ["removed", "刪掉"], ["found", "生成樹的邊／答案"], ["muted", "不用"]],
    });
    const lnM = lnOf(CODE.mt), lnN = lnOf(CODE.enum);
    const GX = 140, GY = 160, GR = 100;
    const CX = (c) => 340 + c * 52, CY = (r) => 88 + r * 40;

    let G = null;   // { n, edges }
    const vpos = (n, v) => {
      const a = -Math.PI / 2 + (2 * Math.PI * (v - 1)) / n;
      return { x: GX + GR * Math.cos(a), y: GY + GR * Math.sin(a) };
    };

    // M：{ cells:[{id,val,r,c,state}], rowH:[{id,text,r}], colH:[{id,text,c}] }
    function frame(caption, line, opt) {
      const o = opt || {};
      const nodes = [], edges = [], labels = [];
      for (let v = 1; v <= G.n; v++) {
        const p = vpos(G.n, v);
        nodes.push({ id: "v" + v, label: String(v), x: p.x, y: p.y, r: 19, state: (o.vs && o.vs[v]) || "default" });
      }
      G.edges.forEach(([u, v]) => {
        const k = ekey(u, v), s = o.es && o.es[k];
        edges.push({ from: "v" + u, to: "v" + v, state: s || "default", dashed: s === "muted" });
      });
      if (o.M) {
        o.M.cells.forEach((c) => nodes.push({ id: c.id, label: c.val == null ? "" : num(c.val), x: CX(c.c), y: CY(c.r), shape: "box", w: 46, h: 32, state: c.state || (c.val == null ? "ghost" : "default") }));
        o.M.rowH.forEach((h) => labels.push({ id: h.id, x: CX(0) - 42, y: CY(h.r), text: h.text, cls: "strong" }));
        o.M.colH.forEach((h) => labels.push({ id: h.id, x: CX(h.c), y: CY(0) - 32, text: h.text, cls: "strong" }));
      }
      (o.labels || []).forEach((l) => labels.push(l));
      return { nodes, edges, labels, caption, line };
    }

    function adjOf(v) { return G.edges.filter(([a, b]) => a === v || b === v).map(([a, b]) => (a === v ? b : a)).sort((x, y) => x - y); }

    function compute(skip) {
      player.setCode(CODE.mt);
      const n = G.n, r = new Recorder();
      const cells = [];
      for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) cells.push({ id: `c${i}_${j}`, i, j, r: i - 1, c: j - 1, val: null });
      const cell = (i, j) => cells.find((c) => c.i === i && c.j === j);
      const rowH = [], colH = [];
      for (let i = 1; i <= n; i++) { rowH.push({ id: "rh" + i, text: String(i), r: i - 1 }); colH.push({ id: "ch" + i, text: String(i), c: i - 1 }); }
      const M = () => ({ cells: cells.map((c) => Object.assign({}, c)), rowH: rowH.slice(), colH: colH.slice() });
      const clearSt = () => cells.forEach((c) => { c.state = undefined; });

      r.push(frame(`n = ${n} 個點、${G.edges.length} 條邊。先建 n × n 的 Laplacian 矩陣 L = D − A：對角線放度數，相鄰的兩點填 −1，其他填 0。`, lnM("void buildLaplacian(void)"), { M: M() }));
      for (let u = 1; u <= n; u++) {
        clearSt();
        const nb = adjOf(u), vs = { [u]: "compare" }, es = {};
        nb.forEach((v) => { vs[v] = "active"; es[ekey(u, v)] = "compare"; });
        for (let j = 1; j <= n; j++) {
          const c = cell(u, j);
          c.val = j === u ? nb.length : (nb.includes(j) ? -1 : 0);
          c.state = "new";
        }
        r.push(frame(`第 ${u} 列：deg(${u}) = ${nb.length} 放在對角線；${nb.length ? `鄰居 ${nb.join("、")} 的位置填 −1` : "沒有鄰居"}，其他填 0。這一列加起來是 0。`, lnM("L[u][u] += g[u][v];"), { M: M(), vs, es }));
      }
      clearSt();
      cells.forEach((c) => { if (c.i === skip || c.j === skip) c.state = "removed"; });
      r.push(frame(`L 每一列加起來都是 0，所以 det L = 0，不能直接用。刪掉第 ${skip} 列和第 ${skip} 行（任一個都可以，答案相同）。`, lnM("if (v != skip) a[r][c++] = L[u][v];"), { M: M(), vs: { [skip]: "muted" } }));
      // 壓縮成 (n−1)×(n−1)
      const keep = cells.filter((c) => c.i !== skip && c.j !== skip);
      cells.length = 0;
      keep.forEach((c) => { c.r = c.i < skip ? c.i - 1 : c.i - 2; c.c = c.j < skip ? c.j - 1 : c.j - 2; c.state = undefined; cells.push(c); });
      const rh2 = rowH.filter((h) => h.id !== "rh" + skip), ch2 = colH.filter((h) => h.id !== "ch" + skip);
      rh2.forEach((h, k) => { h.r = k; }); ch2.forEach((h, k) => { h.c = k; });
      rowH.length = 0; rh2.forEach((h) => rowH.push(h)); colH.length = 0; ch2.forEach((h) => colH.push(h));
      const m = n - 1;
      const at = (rr, cc) => cells.find((c) => c.r === rr && c.c === cc);
      r.push(frame(`剩下 ${m} × ${m} 的子矩陣。Matrix-Tree Theorem：它的行列式就是生成樹個數。接著用整數消去（Bareiss）算行列式，每次除法都剛好整除，全程是整數。`, lnM("return det(a, n - 1);"), { M: M(), vs: { [skip]: "muted" } }));

      let prev = 1, sign = 1, zero = false;
      for (let k = 0; k < m - 1 && !zero; k++) {
        clearSt();
        if (at(k, k).val === 0) {
          let rr = k + 1;
          while (rr < m && at(rr, k).val === 0) rr++;
          if (rr === m) {
            for (let i = k; i < m; i++) at(i, k).state = "removed";
            r.push(frame(`第 ${k + 1} 行從主元往下全是 0，行列式 = 0：這張圖<b>不連通</b>，沒有生成樹。`, lnM("if (r == m) return 0;"), { M: M(), vs: { [skip]: "muted" } }));
            zero = true;
            break;
          }
          cells.forEach((c) => { if (c.r === k) c.r = rr; else if (c.r === rr) c.r = k; });
          const hk = rowH.find((h) => h.r === k), hr = rowH.find((h) => h.r === rr);
          hk.r = rr; hr.r = k;
          sign = -sign;
          for (let j = 0; j < m; j++) { at(k, j).state = "active"; at(rr, j).state = "compare"; }
          r.push(frame(`主元 a[${k + 1}][${k + 1}] = 0 不能除，把第 ${k + 1} 列和第 ${rr + 1} 列交換，行列式變號（sign = ${sign > 0 ? "+" : MINUS}1）。`, lnM("sign = -sign;"), { M: M(), vs: { [skip]: "muted" } }));
          clearSt();
        }
        const p = at(k, k).val;
        at(k, k).state = "active";
        for (let j = k + 1; j < m; j++) at(k, j).state = "compare";
        for (let i = k + 1; i < m; i++) at(i, k).state = "compare";
        r.push(frame(`主元 a[${k + 1}][${k + 1}] = ${num(p)}（橘），上一個主元 prev = ${num(prev)}。右下每一格都要用到它所在的列、行和主元（藍）。`, lnM("for (int i = k + 1; i < m; i++) {"), { M: M(), vs: { [skip]: "muted" } }));
        let ex = "";
        const upd = [];
        for (let i = k + 1; i < m; i++) for (let j = k + 1; j < m; j++) {
          const a = at(i, j).val, b = at(i, k).val, c = at(k, j).val;
          const v = (p * a - b * c) / prev;
          if (!ex) ex = `例如 a[${i + 1}][${j + 1}] = (${num(p)}·${num(a)} − ${num(b)}·${num(c)}) / ${num(prev)} = ${num(v)}`;
          upd.push([i, j, v]);
        }
        clearSt();
        upd.forEach(([i, j, v]) => { at(i, j).val = v; at(i, j).state = "new"; });
        for (let i = k + 1; i < m; i++) { at(i, k).val = 0; at(i, k).state = "muted"; }
        at(k, k).state = "active";
        r.push(frame(`a[i][j] ← (主元·a[i][j] − a[i][${k + 1}]·a[${k + 1}][j]) / prev。${ex}。主元下方變成 0。`, lnM("a[i][j] = (a[k][k] * a[i][j] - a[i][k] * a[k][j]) / prev;"), { M: M(), vs: { [skip]: "muted" } }));
        prev = p;
      }
      clearSt();
      const tau = zero ? 0 : sign * at(m - 1, m - 1).val;
      if (!zero) at(m - 1, m - 1).state = "found";
      const vs = {};
      for (let v = 1; v <= n; v++) vs[v] = tau > 0 ? "found" : "default";
      const msg = tau === 0 ? "圖不連通，生成樹個數是 0。" : (tau <= 16 ? `按「列舉生成樹」可以一棵一棵畫出這 ${tau} 棵。` : `超過 16 棵，不逐一畫出。`);
      r.push(frame(`${zero ? "行列式 = 0" : `消去完成：右下角就是行列式${sign < 0 ? "（再乘上交換列的 −1）" : ""}`}。<b>τ(G) = ${tau}</b>。${msg}`, lnM("return sign * a[m - 1][m - 1];"),
        { M: M(), vs, labels: [{ id: "res", x: CX(0) + 26 * (m - 1), y: CY(m - 1) + 46, text: `τ(G) = ${tau}`, cls: tau > 0 ? "ok" : "warn" }] }));
      return r.frames;
    }

    function enumerate() {
      player.setCode(CODE.enum);
      const n = G.n, E = G.edges, trees = [];
      const pick = [];
      (function rec(k, from) {
        if (k === n - 1) {
          const par = Array.from({ length: n + 1 }, (_, i) => i);
          const find = (x) => { while (par[x] !== x) x = par[x]; return x; };
          for (const i of pick) { const a = find(E[i][0]), b = find(E[i][1]); if (a === b) return; par[a] = b; }
          trees.push(pick.slice());
          return;
        }
        for (let i = from; i < E.length; i++) { pick.push(i); rec(k + 1, i + 1); pick.pop(); }
      })(0, 0);
      const total = choose(E.length, n - 1);
      const r = new Recorder();
      if (n === 1) { r.push(frame("只有 1 個點：唯一的生成樹就是它自己（0 條邊）。", null)); return r.frames; }
      if (!trees.length) { r.push(frame(`從 ${E.length} 條邊挑 ${n - 1} 條，共 ${total} 種挑法，沒有一種是生成樹（${E.length < n - 1 ? "邊數不到 n − 1" : "圖不連通"}），τ(G) = 0。`, lnN("long long countByEnumeration"))); return r.frames; }
      if (trees.length > 16) { r.push(frame(`τ(G) = ${trees.length}，超過 16 棵，畫面不逐一列出。可以換 K4、C5、K2,3 這些小圖再按一次。`, lnN("long long countByEnumeration"))); return r.frames; }
      r.push(frame(`暴力驗算：從 ${E.length} 條邊挑 n − 1 = ${n - 1} 條，共 C(${E.length}, ${n - 1}) = ${total} 種挑法；用 union-find 檢查沒有成環的才是生成樹。`, lnN("long long countByEnumeration")));
      trees.forEach((t, idx) => {
        const es = {};
        E.forEach(([u, v], i) => { es[ekey(u, v)] = t.includes(i) ? "found" : "muted"; });
        const list = t.map((i) => `${E[i][0]}–${E[i][1]}`).join("、");
        r.push(frame(`第 ${idx + 1} / ${trees.length} 棵：${list}。${n - 1} 條邊都沒成環，連通所有點。`, lnN("⇒ 是生成樹"), { es, labels: [{ id: "cnt", x: 470, y: 160, text: `第 ${idx + 1} / ${trees.length} 棵`, cls: "strong" }] }));
      });
      r.push(frame(`共 ${trees.length} 棵，和 Matrix-Tree Theorem 算出的行列式一致。${total > trees.length ? `其餘 ${total - trees.length} 種挑法都有環。` : "每一種挑法都剛好是生成樹（G 本身就是樹）。"}`, null, { labels: [{ id: "cnt", x: 470, y: 160, text: `τ(G) = ${trees.length}`, cls: "ok" }] }));
      return r.frames;
    }
    function choose(a, b) { let c = 1; for (let j = 1; j <= b; j++) c = (c * (a - b + j)) / j; return c; }

    const showErr = (msg) => player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    function readGraph() {
      const p = parseEdges(edgeIn.value, 5);
      if (p.err) { showErr(p.err); return false; }
      if (p.n < 2) { showErr("至少要 2 個點（例如 1-2）。"); return false; }
      G = { n: p.n, edges: p.edges };
      return true;
    }
    function readSkip() {
      const k = ui.int(skipIn, { min: 1, max: G.n });
      if (k === null) showErr(`「刪第幾列行」要填 1～${G.n} 的整數（這張圖有 ${G.n} 個點）。`);
      return k;
    }

    const edgeIn = ui.input(player, { placeholder: "邊，例如 1-2 2-3（1～5）", value: "12 13 14 23 24 34", width: 200 });
    const skipIn = ui.input(player, { placeholder: "刪第幾列行", value: "4", width: 60, type: "number" });
    ui.button(player, "計算 τ(G)", () => { if (!readGraph()) return; const k = readSkip(); if (k !== null) player.load(compute(k)); });
    ui.button(player, "列舉生成樹", () => { if (readGraph()) player.load(enumerate()); });
    const PRESETS = {
      "K4": "12 13 14 23 24 34",
      "C5": "12 23 34 45 15",
      "K2,3": "13 14 15 23 24 25",
      "K4−e": "13 14 23 24 34",
      "蝴蝶結": "12 23 13 34 45 35",
      "W4": "12 23 34 14 15 25 35 45",
      "不連通": "12 23 13 45",
    };
    Object.keys(PRESETS).forEach((name) => ui.button(player, name, () => {
      edgeIn.value = PRESETS[name];
      if (!readGraph()) return;
      skipIn.value = String(G.n);
      player.load(compute(G.n));
    }, "ghost"));

    G = { n: 4, edges: [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] };
    const demo = compute(4);
    demo[0].caption = iconHTML("play") + " 按播放看示範：用 Matrix-Tree Theorem 算 K4 的生成樹個數。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  const V = (id, label, x, y, state, r) => ({ id, label, x, y, state: state || "default", r: r || 19 });
  const E = (a, b, state, dashed) => ({ from: a, to: b, state: state || "default", dashed: !!dashed });
  const T = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls: cls || "", anchor: anchor || "middle" });

  // 圖 1：樹、有環、不連通
  figure("spanning-trees-tree-or-not", () => {
    const P = { a: [0, -70], b: [-45, -10], c: [45, -10], d: [-75, 55], e: [-15, 55], f: [45, 55] };
    const nodes = [], edges = [], labels = [];
    const panel = (k, cx, list, bad) => {
      Object.keys(P).forEach((v) => nodes.push(V(k + v, v, cx + P[v][0], 110 + P[v][1])));
      list.forEach(([a, b]) => edges.push(E(k + a, k + b, bad && bad.includes(a + b) ? "removed" : "default")));
    };
    panel("a", 110, [["a", "b"], ["a", "c"], ["b", "d"], ["b", "e"], ["c", "f"]]);
    panel("b", 330, [["a", "b"], ["a", "c"], ["b", "d"], ["b", "e"], ["c", "f"], ["d", "e"]], ["bd", "be", "de"]);
    panel("c", 550, [["a", "b"], ["b", "d"], ["b", "e"], ["c", "f"]]);
    labels.push(T("l1", 110, 205, "(a) 樹：n = 6、e = 5", "ok"), T("l2", 330, 205, "(b) 有環 b–d–e：e = 6", "warn"), T("l3", 550, 205, "(c) 不連通：森林，e = 4", "warn"));
    return { width: 660, height: 225, nodes, edges, labels };
  });

  // 圖 2：有根樹的術語
  figure("spanning-trees-rooted-terms", () => {
    const pos = { a: [330, 35], b: [210, 95], c: [330, 95], d: [450, 95], e: [150, 155], f: [270, 155], g: [450, 155], h: [230, 215], i: [310, 215] };
    const leaf = ["c", "e", "g", "h", "i"], sub = ["b", "e", "f", "h", "i"];
    const nodes = Object.keys(pos).map((v) => V(v, v, pos[v][0], pos[v][1], v === "a" ? "active" : (leaf.includes(v) ? "found" : "default")));
    const ed = [["a", "b"], ["a", "c"], ["a", "d"], ["b", "e"], ["b", "f"], ["d", "g"], ["f", "h"], ["f", "i"]];
    const edges = ed.map(([x, y]) => E(x, y, sub.includes(x) && sub.includes(y) ? "visited" : "default"));
    const labels = [0, 1, 2, 3].map((k) => T("lv" + k, 40, 35 + k * 60, "level " + k, "title", "start"));
    labels.push(T("r", 380, 35, "根 root", "", "start"), T("s", 40, 126, "以 b 為根的子樹", "", "start"),
      T("lf", 520, 155, "葉子：c、e、g、h、i", "ok", "start"), T("in", 520, 185, "內部節點：a、b、d、f", "", "start"),
      T("ht", 520, 215, "高度 height = 3", "strong", "start"));
    return { width: 680, height: 240, nodes, edges, labels };
  });

  // 圖 3：full 3-ary tree，i = 3
  figure("spanning-trees-full-ternary", () => {
    const nodes = [V("r", "", 300, 35, "compare", 15)], edges = [];
    const mid = [[160, "x"], [300, "y"], [440, "z"]];
    mid.forEach(([x, id]) => { nodes.push(V(id, "", x, 105, id === "y" ? "found" : "compare", 15)); edges.push(E("r", id)); });
    [["x", 160], ["z", 440]].forEach(([p, cx]) => [-50, 0, 50].forEach((dx, k) => {
      const id = p + k; nodes.push(V(id, "", cx + dx, 175, "found", 15)); edges.push(E(p, id));
    }));
    const labels = [T("t1", 540, 60, "內部節點 i = 3（藍）", "", "start"), T("t2", 540, 90, "葉子 l = 7（綠）", "ok", "start"),
      T("t3", 540, 130, "n = 3·3 + 1 = 10", "strong", "start"), T("t4", 540, 160, "l = (3−1)·3 + 1 = 7", "strong", "start")];
    return { width: 720, height: 205, nodes, edges, labels };
  });

  // 圖 4：同一張圖的 DFS 與 BFS 生成樹
  figure("spanning-trees-dfs-bfs", () => {
    const P = { a: [-70, -55], b: [0, -75], c: [-60, 25], d: [70, -20], e: [10, 40], f: [75, 70] };
    const ED = [["a", "b"], ["a", "c"], ["b", "c"], ["b", "d"], ["c", "e"], ["d", "e"], ["d", "f"], ["e", "f"]];
    const adj = {};
    Object.keys(P).forEach((v) => { adj[v] = []; });
    ED.forEach(([x, y]) => { adj[x].push(y); adj[y].push(x); });
    Object.keys(adj).forEach((v) => adj[v].sort());
    const dfsT = new Set(), seen = new Set();
    (function dfs(v) { seen.add(v); adj[v].forEach((u) => { if (!seen.has(u)) { dfsT.add([v, u].sort().join("")); dfs(u); } }); })("a");
    const bfsT = new Set(), s2 = new Set(["a"]), q = ["a"];
    while (q.length) { const v = q.shift(); adj[v].forEach((u) => { if (!s2.has(u)) { s2.add(u); bfsT.add([v, u].sort().join("")); q.push(u); } }); }
    const nodes = [], edges = [];
    [["g", 110, null], ["d", 330, dfsT], ["b", 550, bfsT]].forEach(([k, cx, tree]) => {
      Object.keys(P).forEach((v) => nodes.push(V(k + v, v, cx + P[v][0], 105 + P[v][1], v === "a" && tree ? "active" : "default")));
      ED.forEach(([x, y]) => {
        const on = tree && tree.has(x + y);
        edges.push(E(k + x, k + y, tree ? (on ? "found" : "muted") : "default", tree && !on));
      });
    });
    const labels = [T("l1", 110, 205, "(a) G：6 點 8 邊"), T("l2", 330, 205, "(b) DFS 樹（從 a）", "ok"), T("l3", 550, 205, "(c) BFS 樹（從 a）", "ok")];
    return { width: 660, height: 225, nodes, edges, labels };
  });

  // 圖 5：K4 的 16 棵生成樹
  figure("spanning-trees-k4-all", () => {
    const S = 23, Q = { 1: [-S, -S], 2: [S, -S], 3: [S, S], 4: [-S, S] };
    const trees = [];
    for (let c = 1; c <= 4; c++) trees.push({ star: true, e: [1, 2, 3, 4].filter((v) => v !== c).map((v) => [c, v]) });
    // 路徑：4!/2 = 12 種排列（反轉視為同一條）
    const perms = [];
    (function rec(a, rest) { if (!rest.length) { if (a[0] < a[3]) perms.push(a); return; } rest.forEach((x) => rec(a.concat([x]), rest.filter((y) => y !== x))); })([], [1, 2, 3, 4]);
    perms.forEach((p) => trees.push({ star: false, e: [[p[0], p[1]], [p[1], p[2]], [p[2], p[3]]] }));
    const nodes = [], edges = [];
    trees.forEach((t, k) => {
      const cx = 45 + (k % 8) * 82, cy = 80 + Math.floor(k / 8) * 110;
      for (let v = 1; v <= 4; v++) nodes.push(V(`t${k}_${v}`, String(v), cx + Q[v][0], cy + Q[v][1], "default", 12));
      t.e.forEach(([a, b]) => edges.push(E(`t${k}_${a}`, `t${k}_${b}`, t.star ? "compare" : "found")));
    });
    const labels = [T("s", 168, 22, "星形 ×4（藍，中心各不同）"), T("p", 496, 22, "路徑 ×12（綠，4!/2）", "ok"), T("sum", 336, 250, "4 + 12 = 16 = 4^(4−2)", "strong")];
    return { width: 680, height: 268, nodes, edges, labels };
  });

  // 圖 6：割點與橋讓生成樹個數相乘
  figure("spanning-trees-blocks", () => {
    const nodes = [V("a1", "1", 40, 50), V("a2", "2", 40, 150), V("a3", "3", 130, 100, "active"), V("a4", "4", 220, 50), V("a5", "5", 220, 150),
      V("b1", "1", 370, 50), V("b2", "2", 370, 150), V("b3", "3", 450, 100), V("b4", "4", 540, 100), V("b5", "5", 620, 50), V("b6", "6", 620, 150)];
    const edges = [E("a1", "a2"), E("a2", "a3"), E("a1", "a3"), E("a3", "a4"), E("a4", "a5"), E("a3", "a5"),
      E("b1", "b2"), E("b2", "b3"), E("b1", "b3"), E("b3", "b4", "active"), E("b4", "b5"), E("b5", "b6"), E("b4", "b6")];
    const labels = [T("l1", 130, 195, "(a) 3 是割點：τ = 3 × 3 = 9"), T("l2", 495, 195, "(b) 3–4 是橋（一定要選）：τ = 3 × 3 = 9"),
      T("c", 130, 62, "割點", "", "middle"), T("br", 495, 85, "橋", "", "middle")];
    return { width: 680, height: 215, nodes, edges, labels };
  });

  // 圖 7：Prüfer 編碼的拔葉順序
  figure("spanning-trees-prufer-example", () => {
    const nodes = [V("1", "1", 70, 70, "removed"), V("2", "2", 70, 190, "removed"), V("3", "3", 190, 130, "removed"), V("4", "4", 320, 130, "removed"),
      V("5", "5", 320, 230, "removed"), V("6", "6", 450, 130, "found"), V("7", "7", 580, 130, "found")];
    const edges = [E("1", "3"), E("2", "3"), E("3", "4"), E("4", "5"), E("4", "6"), E("6", "7", "found")];
    const labels = [T("s1", 70, 36, "第 1 拔 → 記 3"), T("s2", 70, 156, "第 2 拔 → 記 3"), T("s3", 190, 96, "第 3 拔 → 記 4"),
      T("s5", 345, 230, "第 4 拔 → 記 4", "", "start"), T("s4", 320, 96, "第 5 拔 → 記 6"), T("k", 515, 96, "留下最後一條邊", "ok"),
      T("seq", 515, 200, "序列 (3, 3, 4, 4, 6)", "strong")];
    return { width: 660, height: 260, nodes, edges, labels };
  });

  // 圖 8：cut property
  figure("spanning-trees-mst-cut", () => {
    const nodes = [V("a", "a", 80, 60, "visited"), V("b", "b", 80, 180, "visited"), V("c", "c", 200, 120, "visited"),
      V("d", "d", 420, 60), V("e", "e", 420, 180), V("f", "f", 540, 120)];
    const W8 = [["a", "b", 4], ["a", "c", 2], ["b", "c", 5], ["c", "d", 6], ["c", "e", 3], ["b", "e", 7], ["d", "e", 1], ["d", "f", 8], ["e", "f", 9]];
    const P = {}; nodes.forEach((n) => { P[n.id] = n; });
    const S = new Set(["a", "b", "c"]);
    const edges = W8.map(([x, y, w]) => E(x, y, S.has(x) !== S.has(y) ? (w === 3 ? "found" : "compare") : "default"));
    const labels = W8.map(([x, y, w], k) => {
      const mx = (P[x].x + P[y].x) / 2, my = (P[x].y + P[y].y) / 2;
      const vert = P[x].x === P[y].x;                       // 直的邊：數字放旁邊，不要壓在線上
      return T("w" + k, vert ? mx - 14 : mx, vert ? my : my - 11, String(w), S.has(x) !== S.has(y) ? "strong" : "", "middle");
    });
    labels.push(T("S", 140, 225, "S = {a, b, c}"), T("VS", 480, 225, "V − S = {d, e, f}"), T("note", 310, 22, "跨越切割的邊：6、3、7，最輕的 3 一定在某棵 MST 裡", "ok"));
    return { width: 640, height: 245, nodes, edges, labels };
  });
})();
