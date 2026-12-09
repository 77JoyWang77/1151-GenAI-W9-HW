/* =====================================================================
   Maximum Flow（最大流）主題的視覺化
   - maxflow-ek : 輸入有向邊與容量（或選經典圖），逐步做 Edmonds-Karp：
                  殘餘網路（含反向邊）、BFS 找到的增廣路徑、瓶頸、更新後的 f/c，
                  最後從 s 在殘餘網路可達的點標出最小割 (S, T)；可切換顯示原圖流量／殘餘網路
   - 靜態圖：maxflow-network（流網路與流量守恆）、maxflow-residual（流 vs 殘餘網路）、
             maxflow-cut（最小割）、maxflow-ff-worst（FF 最壞例子）、
             maxflow-transform（模型轉換）、maxflow-bipartite（二分匹配歸約）
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/gen_code.py 從 code/algorithms/maximum-flow.c 原封不動抽出
  const CODE = /*CODE*/[
    "int residual(int u, int v) {",
    "  return cap[u][v] - flow[u][v];",
    "}",
    "",
    "int bfs(int s, int t, int parent[]) {",
    "  int queue[MAXV], head = 0, tail = 0;",
    "  for (int v = 0; v < n; v++) parent[v] = -1;",
    "  parent[s] = s;",
    "  queue[tail++] = s;",
    "  while (head < tail) {",
    "    int u = queue[head++];",
    "    for (int v = 0; v < n; v++)",
    "      if (parent[v] == -1 && residual(u, v) > 0) {   /* 還有殘餘容量才走得過去 */",
    "        parent[v] = u;",
    "        if (v == t) return 1;                         /* 找到 t 就可以停 */",
    "        queue[tail++] = v;",
    "      }",
    "  }",
    "  return 0;                                           /* t 走不到：已經是最大流 */",
    "}",
    "",
    "int edmondsKarp(int s, int t) {",
    "  int parent[MAXV], total = 0;",
    "  while (bfs(s, t, parent)) {",
    "    int b = INF;",
    "    for (int v = t; v != s; v = parent[v])           /* 沿路徑找最小的殘餘容量 */",
    "      if (residual(parent[v], v) < b) b = residual(parent[v], v);",
    "    for (int v = t; v != s; v = parent[v]) {",
    "      flow[parent[v]][v] += b;                        /* 正向加 b */",
    "      flow[v][parent[v]] -= b;                        /* 反向減 b：之後可以退回 */",
    "    }",
    "    total += b;",
    "    printPath(s, t, parent, b);",
    "  }",
    "  return total;",
    "}",
    "",
    "int minCut(int s, int inS[]) {",
    "  int queue[MAXV], head = 0, tail = 0, c = 0;",
    "  for (int v = 0; v < n; v++) inS[v] = 0;",
    "  inS[s] = 1;",
    "  queue[tail++] = s;",
    "  while (head < tail) {",
    "    int u = queue[head++];",
    "    for (int v = 0; v < n; v++)",
    "      if (!inS[v] && residual(u, v) > 0) {",
    "        inS[v] = 1;",
    "        queue[tail++] = v;",
    "      }",
    "  }",
    "  for (int u = 0; u < n; u++)                         /* 只算 S→T 方向的邊 */",
    "    for (int v = 0; v < n; v++)",
    "      if (inS[u] && !inS[v]) c += cap[u][v];",
    "  return c;",
    "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    bfs: [ln("while (bfs(s, t, parent))"), ln("if (parent[v] == -1 && residual(u, v) > 0)"), ln("if (v == t) return 1;")],
    neck: [ln("/* 沿路徑找最小的殘餘容量 */"), ln("if (residual(parent[v], v) < b)")],
    aug: [ln("flow[parent[v]][v] += b;"), ln("flow[v][parent[v]] -= b;"), ln("total += b;")],
    fail: [ln("return 0;")],
    reach: [ln("if (!inS[v] && residual(u, v) > 0)"), ln("inS[v] = 1;")],
    cut: [ln("if (inS[u] && !inS[v]) c += cap[u][v];"), ln("return c;")],
  };

  // ===================================================================
  // 共用：畫有向圖（邊上標字）。同一對點兩個方向都有邊時，各自往旁邊彎開；
  // 直線會穿過別的頂點時也彎開。彎點用一個看不見的小方塊節點，邊拆成兩段。
  // ===================================================================
  // out: {nodes, edges, labels}；pre: id 前綴；P: {名稱: [x, y]}；
  // E: [{u, v, text, state, dashed, cls}]；opt.r 頂點半徑
  function drawDirected(out, pre, P, E, opt) {
    opt = opt || {};
    const r = opt.r || 20;
    const has = new Set(E.map((e) => e.u + ">" + e.v));
    const mid = (e) => [(P[e.u][0] + P[e.v][0]) / 2, (P[e.u][1] + P[e.v][1]) / 2];
    const placed = [];
    E.forEach((e) => {
      const p = P[e.u], q = P[e.v];
      const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
      const nx = dy / len, ny = -dx / len;              // 沿 u→v 前進方向的左手邊（螢幕座標）
      let off = has.has(e.v + ">" + e.u) ? 13 : 0;
      // 直線會擦過其他頂點：彎開
      for (const k in P) {
        if (k === e.u || k === e.v) continue;
        const [x, y] = P[k];
        const tt = ((x - p[0]) * dx + (y - p[1]) * dy) / (len * len);
        if (tt <= 0.05 || tt >= 0.95) continue;
        if (Math.abs((x - p[0]) * nx + (y - p[1]) * ny) < r + 12) off = Math.max(off, r + 26);
      }
      const mx = (p[0] + q[0]) / 2 + nx * off, my = (p[1] + q[1]) / 2 + ny * off;
      const bid = pre + "m" + e.u + ">" + e.v;
      out.nodes.push({ id: bid, label: "", shape: "box", x: mx, y: my, w: 1, h: 1, state: "ghost" });
      out.edges.push({ from: pre + e.u, to: bid, state: e.state || "default", dashed: !!e.dashed });
      out.edges.push({ from: bid, to: pre + e.v, state: e.state || "default", dashed: !!e.dashed, directed: true });
      if (e.text == null) return;
      // 別對點的邊中點很近（交叉的對角線）：標籤改放在靠起點 30% 的位置
      const [cx, cy] = mid(e);
      const crowded = E.some((g) => !((g.u === e.u && g.v === e.v) || (g.u === e.v && g.v === e.u)) && Math.hypot(mid(g)[0] - cx, mid(g)[1] - cy) < 45);
      const fr = crowded ? 0.6 : 1;                    // 在 u→彎點 這一段上的位置
      let bx = p[0] + (mx - p[0]) * fr, by = p[1] + (my - p[1]) * fr;
      // 標籤放在彎點外側；沒有彎時一律往上（或往左）放
      let sx = nx, sy = ny;
      if (!off && (sy > 0 || (sy === 0 && sx > 0))) { sx = -sx; sy = -sy; }
      let lx = bx + sx * 13, ly = by + sy * 13;
      // 和已放的標籤太近：沿邊的方向挪開
      for (let tries = 0; tries < 3; tries++) {
        const hit = placed.find(([ax, ay]) => Math.abs(ax - lx) < 30 && Math.abs(ay - ly) < 15);
        if (!hit) break;
        const ux = dx / len, uy = dy / len, sgn = tries % 2 ? -1 : 1;
        lx += ux * 26 * sgn * (tries + 1); ly += uy * 26 * sgn * (tries + 1);
      }
      placed.push([lx, ly]);
      out.labels.push({ id: pre + "w" + e.u + ">" + e.v, x: lx, y: ly, text: e.text, cls: e.cls || "", anchor: "middle" });
    });
  }

  // ===================================================================
  // 互動動畫：Edmonds-Karp
  // ===================================================================
  const W = 724, H = 440, MAXV = 8, MAXE = 14, MAXAUG = 12;
  const PRESET = {
    demo: { text: "s-a:3 s-c:16 a-b:16 c-d:5 b-t:8 d-t:11 a-d:14 c-b:13",
      pos: { s: [50, 200], a: [200, 80], b: [370, 80], c: [200, 320], d: [370, 320], t: [515, 200] } },
    anti: { text: "s-a:5 s-b:3 a-b:4 b-a:2 a-t:3 b-t:6",
      pos: { s: [70, 200], a: [270, 85], b: [270, 315], t: [470, 200] } },
    worst: { text: "s-a:100 s-b:100 a-b:1 a-t:100 b-t:100",
      pos: { s: [70, 200], a: [270, 85], b: [270, 315], t: [470, 200] } },
    exam: { text: "s-1:18 s-2:16 2-1:6 1-3:16 3-2:19 2-4:14 4-3:7 3-t:22 4-t:8",
      pos: { s: [50, 200], 1: [200, 80], 2: [200, 320], 3: [370, 80], 4: [370, 320], t: [515, 200] } },
  };

  register("maxflow-ek", function (root) {
    const player = new Player(root, {
      title: "Edmonds-Karp 最大流與最小割",
      width: W, height: H, code: CODE, wide: true,
      legend: [["compare", "BFS 找到的增廣路徑"], ["active", "瓶頸邊"], ["new", "剛更新的流量"], ["visited", "BFS 走到的點"], ["found", "最小割的 S 側"], ["removed", "割邊（S → T）"]],
    });

    let names = [], E = [], pos = {}, view = "res", snaps = [];

    // ---------- 解析輸入 ----------
    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 s-a:5 a-t:3（起點-終點:容量，方向是起點 → 終點）。";
      if (toks.length > MAXE) return `最多 ${MAXE} 條邊，畫面才放得下。`;
      const seen = new Set(), es = [], vs = new Set();
      for (const tk of toks) {
        const m = /^([A-Za-z0-9]{1,2})(?:->|>|-)([A-Za-z0-9]{1,2}):(\d+)$/.exec(tk);
        if (!m) return `「${esc(tk)}」格式不對，每條邊寫成「起點-終點:容量」，例如 a-b:7（頂點名稱 1～2 個英數字）。`;
        const [, u, v] = m, c = +m[3];
        if (u === v) return `「${esc(tk)}」是自己連到自己，流網路不需要 self-loop，請拿掉。`;
        if (c < 1 || c > 999) return `「${esc(tk)}」的容量請用 1～999 的正整數。`;
        if (seen.has(u + ">" + v)) return `邊 ${esc(u)} → ${esc(v)} 重複輸入了。兩條同方向的平行邊可以合併成一條，容量相加。`;
        seen.add(u + ">" + v); vs.add(u); vs.add(v);
        es.push({ u, v, c });
      }
      if (!vs.has("s") || !vs.has("t")) return "源點要叫 s、匯點要叫 t（小寫），兩個都要出現在邊裡。";
      if (vs.size > MAXV) return `最多 ${MAXV} 個頂點（目前 ${vs.size} 個），畫面才放得下。`;
      const mid = [...vs].filter((x) => x !== "s" && x !== "t").sort((a, b) => (/^\d+$/.test(a) && /^\d+$/.test(b) ? a - b : a < b ? -1 : a > b ? 1 : 0));
      return { names: ["s", ...mid, "t"], es };
    }

    // 自動排版：依無向 BFS 的層數由左到右，t 放最右邊
    function autoLayout() {
      const adj = {};
      names.forEach((v) => (adj[v] = []));
      E.forEach((e) => { adj[e.u].push(e.v); adj[e.v].push(e.u); });
      const d = { s: 0 }, q = ["s"];
      while (q.length) { const u = q.shift(); adj[u].forEach((v) => { if (d[v] == null && v !== "t") { d[v] = d[u] + 1; q.push(v); } }); }
      let maxL = 0;
      names.forEach((v) => { if (v !== "t" && d[v] != null) maxL = Math.max(maxL, d[v]); });
      names.forEach((v) => { if (v !== "t" && v !== "s" && d[v] == null) d[v] = Math.max(1, Math.ceil(maxL / 2)); });
      maxL = Math.max(1, maxL);
      d.t = maxL + 1;
      const cols = {};
      names.forEach((v) => (cols[d[v]] = cols[d[v]] || []).push(v));
      const P = {}, nc = maxL + 2;
      Object.keys(cols).forEach((k) => {
        const col = cols[k];
        col.forEach((v, i) => {
          const x = 50 + (465 * +k) / (nc - 1);
          const y = col.length === 1 ? 200 : 70 + (260 * i) / (col.length - 1);
          P[v] = [x, y + (col.length > 1 && +k % 2 ? 18 : 0)];
        });
      });
      return P;
    }

    // ---------- 跑 Edmonds-Karp，記下每一步的快照 ----------
    function run() {
      const n = names.length, id = {};
      names.forEach((v, i) => (id[v] = i));
      const cap = names.map(() => new Array(n).fill(0)), flow = names.map(() => new Array(n).fill(0));
      E.forEach((e) => (cap[id[e.u]][id[e.v]] += e.c));
      const res = (u, v) => cap[u][v] - flow[u][v];
      const S = id.s, T = id.t, out = [], augs = [];
      let total = 0;
      const snap = (o) => out.push(Object.assign({ flow: flow.map((r) => r.slice()), augs: augs.slice(), total }, o));
      snap({ kind: "intro" });
      for (;;) {
        // BFS（和 C 程式一樣：鄰居依頂點編號，找到 t 就停）
        const parent = new Array(n).fill(-1), dist = new Array(n).fill(-1);
        parent[S] = S; dist[S] = 0;
        const q = [S];
        let found = false;
        while (q.length && !found) {
          const u = q.shift();
          for (let v = 0; v < n; v++)
            if (parent[v] === -1 && res(u, v) > 0) {
              parent[v] = u; dist[v] = dist[u] + 1;
              if (v === T) { found = true; break; }
              q.push(v);
            }
        }
        if (!found) { snap({ kind: "fail", dist }); break; }
        if (augs.length >= MAXAUG) return `增廣次數超過 ${MAXAUG} 次，畫面放不下。請把邊數或容量改小一點再試。`;
        const path = [T];
        for (let v = T; v !== S; v = parent[v]) path.push(parent[v]);
        path.reverse();
        let b = Infinity;
        for (let i = 0; i + 1 < path.length; i++) b = Math.min(b, res(path[i], path[i + 1]));
        const resv = path.slice(1).map((v, i) => res(path[i], v));
        snap({ kind: "bfs", dist, path });
        snap({ kind: "neck", dist, path, b, resv });
        for (let i = 0; i + 1 < path.length; i++) { flow[path[i]][path[i + 1]] += b; flow[path[i + 1]][path[i]] -= b; }
        total += b;
        augs.push({ path: path.map((x) => names[x]), b, back: path.slice(1).filter((v, i) => cap[path[i]][v] === 0).length });
        snap({ kind: "aug", path, b, resv });
      }
      // 最小割：殘餘網路上 s 可達的點
      const inS = new Array(n).fill(false);
      inS[S] = true;
      const q = [S];
      while (q.length) { const u = q.shift(); for (let v = 0; v < n; v++) if (!inS[v] && res(u, v) > 0) { inS[v] = true; q.push(v); } }
      let c = 0;
      const cutE = [];
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (inS[u] && !inS[v] && cap[u][v] > 0) { c += cap[u][v]; cutE.push([u, v]); }
      snap({ kind: "reach", inS });
      snap({ kind: "cut", inS, c, cutE });
      return { out, cap, id };
    }

    // ---------- 把快照畫成 frame ----------
    function build(R, mode) {
      const { out, cap } = R, n = names.length;
      const fr = new Recorder();
      const nm = (i) => esc(names[i]);
      const pathStr = (p) => p.map(nm).join("→");
      out.forEach((st) => {
        const flow = st.flow;
        const res = (u, v) => cap[u][v] - flow[u][v];
        const onPath = new Set(), neck = new Set();
        if (st.path) st.path.forEach((v, i) => { if (i) onPath.add(st.path[i - 1] + ">" + v); });
        if (st.kind === "neck" || st.kind === "aug")
          st.path.forEach((v, i) => { if (i && st.resv[i - 1] === st.b) neck.add(st.path[i - 1] + ">" + v); });
        const cutSet = new Set((st.cutE || []).map(([u, v]) => u + ">" + v));
        const es = [];
        const pstate = (k) => (st.kind === "aug" ? "new" : neck.has(k) ? "active" : "compare");
        if (mode === "flow") {
          for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) {
            if (!cap[u][v]) continue;
            const k = u + ">" + v, rk = v + ">" + u, f = Math.max(0, flow[u][v]);
            let s = f > 0 ? "visited" : "default", cls = "";
            const fwd = onPath.has(k), bwd = onPath.has(rk) && !cap[v][u];   // 走正向，或走「純反向邊」退回這條邊的流量
            if (fwd || bwd) { s = pstate(fwd ? k : rk); cls = st.kind === "aug" ? "strong" : ""; }
            if (st.kind === "cut" && cutSet.has(k)) { s = "removed"; cls = "warn"; }
            es.push({ u: names[u], v: names[v], text: f + "/" + cap[u][v], state: s, cls });
          }
        } else {
          for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) {
            const k = u + ">" + v, rr = res(u, v);
            if (!cap[u][v] && !cap[v][u]) continue;
            if (rr <= 0) {
              if (st.kind === "cut" && cutSet.has(k)) es.push({ u: names[u], v: names[v], text: "0", state: "removed", cls: "warn" });
              continue;
            }
            let s = "default", cls = "";
            if (onPath.has(k)) { s = pstate(k); cls = st.kind === "aug" ? "strong" : ""; }
            es.push({ u: names[u], v: names[v], text: String(rr), state: s, cls, dashed: !cap[u][v] && s === "default" });
          }
        }
        const o = { nodes: [], edges: [], labels: [] };
        names.forEach((v, i) => {
          let s = "default", sub = "";
          if (st.dist && st.dist[i] >= 0 && (st.kind === "bfs" || st.kind === "fail")) { s = "visited"; sub = "d=" + st.dist[i]; }
          if (st.path && st.path.includes(i)) s = st.kind === "aug" ? "new" : "compare";
          if (st.inS) s = st.inS[i] ? "found" : "default";
          o.nodes.push({ id: "v" + v, label: v, x: pos[v][0], y: pos[v][1], r: 20, state: s, sub });
        });
        drawDirected(o, "v", pos, es);
        // 右側：增廣紀錄
        o.labels.push({ id: "ht", x: 552, y: 24, text: "增廣紀錄", cls: "title", anchor: "start" });
        // 路徑太長就折成兩行；行數超過畫面時，最早的幾筆收成一行「…」
        const rows = [];
        st.augs.forEach((a, i) => {
          const cls = i === st.augs.length - 1 && st.kind === "aug" ? "strong" : "";
          const head = `#${i + 1} `, tail = `  +${a.b}`;
          if (a.path.length <= 6) rows.push({ i, k: 0, text: head + a.path.join("→") + tail, cls });
          else {
            rows.push({ i, k: 0, text: head + a.path.slice(0, 5).join("→") + "→", cls });
            rows.push({ i, k: 1, text: "　 " + a.path.slice(5).join("→") + tail, cls });
          }
        });
        let shown = rows, hidden = 0;
        if (rows.length > 14) { shown = rows.slice(rows.length - 13); hidden = shown[0].i; if (shown[0].k) { shown = shown.slice(1); hidden++; } }
        if (hidden) o.labels.push({ id: "hx", x: 552, y: 50, text: `…前 ${hidden} 次省略`, anchor: "start" });
        shown.forEach((rw, j) => o.labels.push({ id: "ha" + rw.i + "_" + rw.k, x: 552, y: 50 + (j + (hidden ? 1 : 0)) * 23, text: rw.text, cls: rw.cls, anchor: "start" }));
        if (!st.augs.length) o.labels.push({ id: "ha0", x: 552, y: 50, text: "（還沒有）", anchor: "start" });
        o.labels.push({ id: "b1", x: 24, y: 392, text: mode === "flow" ? "顯示：原圖流量 f/c（青色 = 有流量）" : "顯示：殘餘網路（數字 = 殘餘容量，虛線 = 反向邊）", anchor: "start" });
        o.labels.push({ id: "b2", x: 24, y: 422, text: st.kind === "cut" ? `|f| = ${st.total}　c(S, T) = ${st.c}` : `|f| = ${st.total}`, cls: "strong", anchor: "start" });

        let cap_ = "", line = null;
        const pth = st.path ? pathStr(st.path) : "";
        if (st.kind === "intro") {
          cap_ = `一開始每條邊的流量都是 0，所以殘餘網路就是原圖：每條邊的殘餘容量 = 容量。Edmonds-Karp 每一輪在殘餘網路上用 <b>BFS</b> 找一條<b>邊數最少</b>的 s→t 路徑，沿路送出瓶頸那麼多的流，直到找不到路徑為止。`;
        } else if (st.kind === "bfs") {
          const back = [], undo = [];
          for (let i = 1; i < st.path.length; i++)
            if (!cap[st.path[i - 1]][st.path[i]]) { back.push(`${nm(st.path[i - 1])}→${nm(st.path[i])}`); undo.push(`${nm(st.path[i])}→${nm(st.path[i - 1])}`); }
          cap_ = `第 ${st.augs.length + 1} 輪 BFS：從 s 一層一層往外（點下方的 d 是層數），只走殘餘容量 &gt; 0 的邊，第一次碰到 t 就停。找到 <b>${pth}</b>，共 ${st.path.length - 1} 條邊，是目前最短的增廣路徑。` +
            (back.length ? `其中 <b>${back.join("、")}</b> 是<b>反向邊</b>：原圖沒有這條邊，走它代表把原本 ${undo.join("、")} 上的流量退回、改道。` : "");
          line = L.bfs;
        } else if (st.kind === "neck") {
          const parts = st.path.slice(1).map((v, i) => `${nm(st.path[i])}→${nm(v)} ${st.resv[i]}`);
          cap_ = `路徑上的殘餘容量：${parts.join("、")}。最小的是 <b>${st.b}</b>（橘色，瓶頸邊），這條路最多只能再送 ${st.b}，多送就會超過那條邊的容量。`;
          line = L.neck;
        } else if (st.kind === "aug") {
          const back = st.path.slice(1).some((v, i) => !cap[st.path[i]][v]);
          cap_ = `沿 ${pth} 送 ${st.b}：路徑上每條邊 flow += ${st.b}，反方向 flow −= ${st.b}（所以殘餘網路會長出容量 ${st.b} 的反向邊）。${back ? "走反向邊的那一段，在原圖上是<b>把流量減少</b>。" : ""}總流量 ${st.total - st.b} + ${st.b} = <b>${st.total}</b>。`;
          line = L.aug;
        } else if (st.kind === "fail") {
          const reach = names.filter((v, i) => st.dist[i] >= 0);
          cap_ = `第 ${st.augs.length + 1} 輪 BFS 從 s 只走得到 {${reach.map(esc).join(", ")}}，<b>走不到 t</b>：殘餘網路上沒有增廣路徑了，目前的流就是最大流，|f| = <b>${st.total}</b>。`;
          line = L.fail;
        } else if (st.kind === "reach") {
          const S_ = names.filter((v, i) => st.inS[i]), T_ = names.filter((v, i) => !st.inS[i]);
          cap_ = `找最小割：在最後的殘餘網路上，從 s 走得到的點放進 S = {${S_.map(esc).join(", ")}}（綠色），其餘是 T = {${T_.map(esc).join(", ")}}。s ∈ S、t ∈ T，這是一個合法的 s-t 割。`;
          line = L.reach;
        } else if (st.kind === "cut") {
          const parts = st.cutE.map(([u, v]) => `${nm(u)}→${nm(v)} ${cap[u][v]}`);
          cap_ = parts.length
            ? `從 S 指向 T 的原圖邊（紅色）：${parts.join(" + ")}，容量和 c(S, T) = <b>${st.c}</b> = |f|。這些邊都已滿載（殘餘 0），T 指回 S 的邊流量都是 0，所以 max-flow = min-cut，找到的流確實是最大流。`
            : `原圖沒有任何從 S 指向 T 的邊，c(S, T) = <b>0</b>：s 在原圖上根本走不到 t，最大流就是 0。`;
          line = L.cut;
        }
        fr.push({ nodes: o.nodes, edges: o.edges, labels: o.labels, caption: cap_, line });
      });
      return fr.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 s-a:5 a-t:3", value: PRESET.demo.text, width: 270 });
    let R = null, lastText = null;
    function errorFrame(msg) {
      inE.classList.add("is-error"); setTimeout(() => inE.classList.remove("is-error"), 700);
      R = null;
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    }
    function go(preset, autoplay) {
      if (preset) inE.value = preset.text;
      const g = parse(inE.value);
      if (typeof g === "string") return errorFrame(g);
      const keep = !preset && inE.value === lastText && pos;
      names = g.names; E = g.es;
      pos = preset ? preset.pos : keep && names.every((v) => pos[v]) ? pos : autoLayout();
      lastText = inE.value;
      const r = run();
      if (typeof r === "string") return errorFrame(r);
      R = r;
      const fr = build(R, view);
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    const tog = ui.button(player, "切換：原圖流量", () => {
      view = view === "res" ? "flow" : "res";
      tog.textContent = view === "res" ? "切換：原圖流量" : "切換：殘餘網路";
      if (!R) return;
      const at = player.index;
      player.load(build(R, view), { autoplay: false, start: at });
    }, "ghost");
    ui.button(player, "範例圖", () => go(PRESET.demo), "ghost");
    ui.button(player, "反平行邊", () => go(PRESET.anti), "ghost");
    ui.button(player, "FF 最壞例", () => go(PRESET.worst), "ghost");
    ui.button(player, "成大 112", () => go(PRESET.exam), "ghost");
    inE.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = go(PRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：範例圖有 4 次增廣，第 4 次會走一條<b>反向邊</b> b→a。畫面預設顯示殘餘網路（虛線是反向邊），按「切換：原圖流量」改看 f/c；最後會標出最小割。也可以自己輸入邊（格式 起點-終點:容量，源點 s、匯點 t）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const node = (id, label, x, y, st, sub) => ({ id, label: String(label), x, y, r: 18, state: st || "default", sub: sub || "" });
  const scale = (P, ox, oy, s) => { const Q = {}; for (const k in P) Q[k] = [ox + P[k][0] * s, oy + P[k][1] * s]; return Q; };
  const DEMO_P = { s: [0, 120], a: [110, 0], b: [250, 0], c: [110, 240], d: [250, 240], t: [360, 120] };

  // 圖 1：一個合法的流（兩次增廣之後），b 點流入 = 流出
  figure("maxflow-network", () => {
    const o = { nodes: [], edges: [], labels: [] };
    const P = scale(DEMO_P, 140, 70, 1);
    const fl = { "s>a": 3, "s>c": 5, "a>b": 3, "c>b": 5, "b>t": 8 };
    const E = [["s", "a", 3], ["s", "c", 16], ["a", "b", 16], ["c", "d", 5], ["b", "t", 8], ["d", "t", 11], ["a", "d", 14], ["c", "b", 13]]
      .map(([u, v, c]) => { const f = fl[u + ">" + v] || 0; return { u, v, text: f + "/" + c, state: f ? "visited" : "default" }; });
    Object.keys(P).forEach((k) => o.nodes.push(node("n" + k, k, P[k][0], P[k][1], k === "b" ? "compare" : k === "s" || k === "t" ? "active" : "default")));
    drawDirected(o, "n", P, E);
    o.labels.push({ id: "c1", x: 390, y: 30, text: "b：流入 3 + 5 = 流出 8（守恆）", cls: "strong", anchor: "middle" });
    o.labels.push({ id: "c2", x: 320, y: 345, text: "|f| = s 流出的淨量 = 3 + 5 = 8 = 流進 t 的淨量", anchor: "middle" });
    return { width: 640, height: 365, ...o };
  });

  // 圖 2：(a) 三次增廣後的流 f/c；(b) 對應的殘餘網路與下一條增廣路徑（含反向邊 b→a）
  figure("maxflow-residual", () => {
    const o = { nodes: [], edges: [], labels: [] };
    const caps = [["s", "a", 3], ["s", "c", 16], ["a", "b", 16], ["c", "d", 5], ["b", "t", 8], ["d", "t", 11], ["a", "d", 14], ["c", "b", 13]];
    const fl = { "s>a": 3, "a>b": 3, "s>c": 10, "c>b": 5, "b>t": 8, "c>d": 5, "d>t": 5 };
    const PA = scale(DEMO_P, 30, 70, 0.78), PB = scale(DEMO_P, 375, 70, 0.78);
    ["s", "a", "b", "c", "d", "t"].forEach((k) => {
      o.nodes.push(node("A" + k, k, PA[k][0], PA[k][1]));
      o.nodes.push(node("B" + k, k, PB[k][0], PB[k][1], ["s", "c", "b", "a", "d", "t"].includes(k) ? "compare" : "default"));
    });
    drawDirected(o, "A", PA, caps.map(([u, v, c]) => { const f = fl[u + ">" + v] || 0; return { u, v, text: f + "/" + c, state: f ? "visited" : "default" }; }), { r: 18 });
    const path = new Set(["s>c", "c>b", "b>a", "a>d", "d>t"]);
    const RE = [];
    caps.forEach(([u, v, c]) => {
      const f = fl[u + ">" + v] || 0;
      if (c - f > 0) RE.push({ u, v, text: String(c - f), state: path.has(u + ">" + v) ? "compare" : "default", cls: path.has(u + ">" + v) ? "strong" : "" });
      if (f > 0) RE.push({ u: v, v: u, text: String(f), state: path.has(v + ">" + u) ? "active" : "default", dashed: !path.has(v + ">" + u), cls: path.has(v + ">" + u) ? "strong" : "" });
    });
    drawDirected(o, "B", PB, RE, { r: 18 });
    o.labels.push({ id: "ta", x: 170, y: 24, text: "(a) 流 f/c，|f| = 13", cls: "strong" });
    o.labels.push({ id: "tb", x: 515, y: 24, text: "(b) 殘餘網路", cls: "strong" });
    o.labels.push({ id: "na", x: 170, y: 290, text: "青色是有流量的邊", anchor: "middle" });
    o.labels.push({ id: "nb", x: 515, y: 290, text: "虛線 = 反向邊；藍 + 橘 = 增廣路徑", anchor: "middle" });
    o.labels.push({ id: "nc", x: 515, y: 312, text: "s→c→b→a→d→t，瓶頸 3（b→a）", cls: "strong", anchor: "middle" });
    return { width: 690, height: 330, ...o };
  });

  // 圖 3：最大流與最小割（S = {s, b, c}）
  figure("maxflow-cut", () => {
    const o = { nodes: [], edges: [], labels: [] };
    const P = scale(DEMO_P, 140, 75, 1);
    const fl = { "s>a": 3, "s>c": 13, "a>b": 0, "c>b": 8, "b>t": 8, "c>d": 5, "a>d": 3, "d>t": 8 };
    const inS = { s: 1, b: 1, c: 1 };
    const caps = [["s", "a", 3], ["s", "c", 16], ["a", "b", 16], ["c", "d", 5], ["b", "t", 8], ["d", "t", 11], ["a", "d", 14], ["c", "b", 13]];
    Object.keys(P).forEach((k) => o.nodes.push(node("n" + k, k, P[k][0], P[k][1], inS[k] ? "found" : "default")));
    drawDirected(o, "n", P, caps.map(([u, v, c]) => {
      const f = fl[u + ">" + v] || 0;
      if (inS[u] && !inS[v]) return { u, v, text: f + "/" + c, state: "removed", cls: "warn" };
      if (!inS[u] && inS[v]) return { u, v, text: f + "/" + c + "（T→S）", state: "muted" };
      return { u, v, text: f + "/" + c, state: f ? "visited" : "default" };
    }));
    o.labels.push({ id: "c1", x: 320, y: 28, text: "S = {s, b, c}（綠）　T = {a, d, t}", cls: "strong" });
    o.labels.push({ id: "c2", x: 320, y: 352, text: "c(S, T) = s→a 3 + c→d 5 + b→t 8 = 16 = |f|；a→b 是 T→S，不算", anchor: "middle" });
    return { width: 640, height: 370, ...o };
  });

  // 圖 4：FF 的最壞例子
  figure("maxflow-ff-worst", () => {
    const o = { nodes: [], edges: [], labels: [] };
    const base = { s: [0, 100], a: [120, 0], b: [120, 200], t: [240, 100] };
    const PA = scale(base, 50, 60, 1), PB = scale(base, 380, 60, 1);
    ["s", "a", "b", "t"].forEach((k) => {
      o.nodes.push(node("A" + k, k, PA[k][0], PA[k][1], "compare"));
      o.nodes.push(node("B" + k, k, PB[k][0], PB[k][1], "compare"));
    });
    drawDirected(o, "A", PA, [
      { u: "s", v: "a", text: "C", state: "compare" }, { u: "s", v: "b", text: "C" }, { u: "a", v: "b", text: "1", state: "active", cls: "strong" },
      { u: "a", v: "t", text: "C" }, { u: "b", v: "t", text: "C", state: "compare" },
    ], { r: 18 });
    drawDirected(o, "B", PB, [
      { u: "s", v: "a", text: "C−1" }, { u: "a", v: "s", text: "1", dashed: true }, { u: "s", v: "b", text: "C", state: "compare" },
      { u: "b", v: "a", text: "1", state: "active", cls: "strong" }, { u: "a", v: "t", text: "C", state: "compare" },
      { u: "b", v: "t", text: "C−1" }, { u: "t", v: "b", text: "1", dashed: true },
    ], { r: 18 });
    o.labels.push({ id: "ta", x: 170, y: 22, text: "(a) 第 1 次：s→a→b→t，+1", cls: "strong" });
    o.labels.push({ id: "tb", x: 500, y: 22, text: "(b) 第 2 次：s→b→a→t，+1", cls: "strong" });
    o.labels.push({ id: "na", x: 340, y: 300, text: "兩條路輪流走，每次只送 1：總共 2C 次增廣；BFS 只要 2 次", anchor: "middle" });
    return { width: 680, height: 318, ...o };
  });

  // 圖 5：模型轉換
  figure("maxflow-transform", () => {
    const o = { nodes: [], edges: [], labels: [] };
    // (a) 多源多匯
    const PA = { S: [30, 150], s1: [110, 80], s2: [110, 220], x: [175, 150], t1: [240, 80], t2: [240, 220], T: [320, 150] };
    Object.keys(PA).forEach((k) => o.nodes.push(node("a" + k, k, PA[k][0], PA[k][1], k === "S" || k === "T" ? "new" : "default")));
    drawDirected(o, "a", PA, [
      { u: "S", v: "s1", text: "∞", state: "new" }, { u: "S", v: "s2", text: "∞", state: "new" },
      { u: "s1", v: "x" }, { u: "s2", v: "x" }, { u: "x", v: "t1" }, { u: "x", v: "t2" },
      { u: "t1", v: "T", text: "∞", state: "new" }, { u: "t2", v: "T", text: "∞", state: "new" },
    ], { r: 18 });
    // (b) 拆點
    const PB = { u: [400, 150], vi: [490, 150], vo: [580, 150], w: [670, 150] };
    o.nodes.push(node("bu", "u", ...PB.u));
    o.nodes.push(node("bvi", "vin", ...PB.vi, "active"));
    o.nodes.push(node("bvo", "vout", ...PB.vo, "active"));
    o.nodes.push(node("bw", "w", ...PB.w));
    o.nodes.forEach((x) => { if (x.id === "bvi" || x.id === "bvo") x.r = 22; });
    drawDirected(o, "b", PB, [{ u: "u", v: "vi" }, { u: "vi", v: "vo", text: "c(v)", state: "active", cls: "strong" }, { u: "vo", v: "w" }], { r: 22 });
    // (c) 反平行邊
    const PC = { u: [760, 95], v: [900, 95], u2: [760, 245], x: [830, 188], v2: [900, 245] };
    o.nodes.push(node("cu", "u", ...PC.u)); o.nodes.push(node("cv", "v", ...PC.v));
    o.nodes.push(node("cu2", "u", ...PC.u2)); o.nodes.push(node("cx", "x", ...PC.x, "new")); o.nodes.push(node("cv2", "v", ...PC.v2));
    drawDirected(o, "c", { u: PC.u, v: PC.v }, [{ u: "u", v: "v", text: "5" }, { u: "v", v: "u", text: "3" }], { r: 18 });
    drawDirected(o, "c", { u2: PC.u2, x: PC.x, v2: PC.v2 }, [{ u: "u2", v: "v2", text: "5" }, { u: "v2", v: "x", text: "3", state: "new" }, { u: "x", v: "u2", text: "3", state: "new" }], { r: 18 });
    o.labels.push({ id: "ta", x: 175, y: 24, text: "(a) 多源多匯：超級源點、匯點", cls: "strong" });
    o.labels.push({ id: "tb", x: 535, y: 24, text: "(b) 點容量：拆點", cls: "strong" });
    o.labels.push({ id: "tc", x: 830, y: 24, text: "(c) 反平行邊", cls: "strong" });
    o.labels.push({ id: "nb", x: 535, y: 230, text: "流進 v 的都要先過 vin→vout", anchor: "middle" });
    o.labels.push({ id: "nc", x: 830, y: 145, text: "在 v→u 中間插入新點 x", anchor: "middle" });
    return { width: 940, height: 280, ...o };
  });

  // 圖 6：二分匹配歸約成最大流
  figure("maxflow-bipartite", () => {
    const o = { nodes: [], edges: [], labels: [] };
    const P = { s: [60, 150], 1: [220, 50], 2: [220, 150], 3: [220, 250], a: [400, 50], b: [400, 150], c: [400, 250], t: [560, 150] };
    const M = new Set(["1>b", "2>a", "3>c"]);
    Object.keys(P).forEach((k) => o.nodes.push(node("n" + k, k, P[k][0], P[k][1], k === "s" || k === "t" ? "new" : "default")));
    const E = [];
    ["1", "2", "3"].forEach((x) => E.push({ u: "s", v: x, text: "1", state: "new" }));
    [["1", "a"], ["1", "b"], ["2", "a"], ["3", "b"], ["3", "c"]].forEach(([x, y]) => E.push({ u: x, v: y, text: M.has(x + ">" + y) ? "1/1" : "0/1", state: M.has(x + ">" + y) ? "found" : "default" }));
    ["a", "b", "c"].forEach((y) => E.push({ u: y, v: "t", text: "1", state: "new" }));
    drawDirected(o, "n", P, E, { r: 18 });
    o.labels.push({ id: "l", x: 220, y: 290, text: "左側 L", cls: "title" });
    o.labels.push({ id: "r", x: 400, y: 290, text: "右側 R", cls: "title" });
    return { width: 620, height: 305, ...o };
  });
})();
