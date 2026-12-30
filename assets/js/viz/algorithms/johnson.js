/* =====================================================================
   Johnson 演算法 主題的視覺化
   - jo-run : 輸入有向加權邊（可含負邊）與一個起點，逐步看
              加新點 s → Bellman-Ford 求 h（每輪一步）→ 每條邊重算 ŵ
              → 在 ŵ 上從選定起點跑 Dijkstra → 換回原權重 → 所有起點的結果表；
              有負環時在 Bellman-Ford 檢查那一步停下
   - 靜態圖：路徑上 h 相消、加新點前後對照、五個步驟與複雜度
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, register, ui, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/johnson.c 原封不動取出（bellmanFordH、reweight、dijkstra、johnson）
  const CODE = [
    "int bellmanFordH(void) {",
    "  Edge g[MAXE + MAXV];",
    "  int s = n, mg = 0;",
    "  for (int v = 0; v < n; v++)",
    "    g[mg++] = (Edge){s, v, 0};            /* 新點 s 連到每個點，權重 0 */",
    "  for (int j = 0; j < m; j++)",
    "    g[mg++] = e[j];                       /* 再接上原本的邊 */",
    "  for (int v = 0; v <= n; v++) h[v] = INF;",
    "  h[s] = 0;",
    "  for (int i = 1; i <= n; i++)            /* 共 n+1 個點，最多 n 輪 */",
    "    for (int j = 0; j < mg; j++)",
    "      if (h[g[j].u] != INF && h[g[j].u] + g[j].w < h[g[j].v])",
    "        h[g[j].v] = h[g[j].u] + g[j].w;",
    "  for (int j = 0; j < mg; j++)            /* 還能變小：有負環 */",
    "    if (h[g[j].u] + g[j].w < h[g[j].v]) return 0;",
    "  return 1;",
    "}",
    "",
    "void reweight(void) {",
    "  for (int j = 0; j < m; j++)",
    "    wh[j] = e[j].w + h[e[j].u] - h[e[j].v];   /* 三角不等式保證 >= 0 */",
    "}",
    "",
    "void dijkstra(int src) {",
    "  for (int v = 0; v < n; v++) {",
    "    dh[v] = INF;",
    "    done[v] = 0;",
    "  }",
    "  dh[src] = 0;",
    "  hn = 0;",
    "  push(0, src);",
    "  while (hn > 0) {",
    "    int u = pop().v;",
    "    if (done[u]) continue;                /* 舊的紀錄：u 早就定案了，跳過 */",
    "    done[u] = 1;",
    "    for (int j = head[u]; j != -1; j = nxt[j]) {",
    "      int v = e[j].v;",
    "      if (!done[v] && dh[u] + wh[j] < dh[v]) {   /* ŵ >= 0，Dijkstra 才是對的 */",
    "        dh[v] = dh[u] + wh[j];",
    "        push(dh[v], v);",
    "      }",
    "    }",
    "  }",
    "}",
    "",
    "int johnson(void) {",
    "  if (!bellmanFordH()) return 0;          /* 有負環：最短路徑沒有定義 */",
    "  reweight();",
    "  for (int v = 0; v < n; v++) head[v] = -1;",
    "  for (int j = 0; j < m; j++) {",
    "    nxt[j] = head[e[j].u];",
    "    head[e[j].u] = j;",
    "  }",
    "  for (int u = 0; u < n; u++) {           /* 每個點當起點各跑一次 */",
    "    dijkstra(u);",
    "    for (int v = 0; v < n; v++)           /* 換回原權重：d = dh - h(u) + h(v) */",
    "      D[u][v] = (dh[v] == INF) ? INF : dh[v] - h[u] + h[v];",
    "  }",
    "  return 1;",
    "}",
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    start: ln("int johnson(void) {"),
    addS: [ln("int s = n, mg = 0;"), ln("g[mg++] = (Edge){s, v, 0};"), ln("g[mg++] = e[j];")],
    initH: [ln("h[v] = INF;"), ln("h[s] = 0;")],
    round: [ln("for (int i = 1; i <= n; i++)"), ln("for (int j = 0; j < mg; j++)"), ln("if (h[g[j].u] != INF && h[g[j].u] + g[j].w < h[g[j].v])"), ln("h[g[j].v] = h[g[j].u] + g[j].w;")],
    roundNo: [ln("for (int i = 1; i <= n; i++)"), ln("for (int j = 0; j < mg; j++)")],
    check: [ln("/* 還能變小：有負環 */"), ln("return 1;\n") || ln("  return 1;")],
    neg: [ln("/* 還能變小：有負環 */"), ln("return 0;"), ln("if (!bellmanFordH()) return 0;")],
    reweight: [ln("reweight();"), ln("wh[j] = e[j].w + h[e[j].u] - h[e[j].v];")],
    dInit: [ln("dijkstra(u);"), ln("dh[src] = 0;"), ln("push(0, src);")],
    pop: [ln("int u = pop().v;"), ln("done[u] = 1;"), ln("if (!done[v] && dh[u] + wh[j] < dh[v])"), ln("dh[v] = dh[u] + wh[j];")],
    back: [ln("/* 換回原權重"), ln("D[u][v] = (dh[v] == INF)")],
    all: [ln("/* 每個點當起點各跑一次 */"), ln("dijkstra(u);")],
  };
  L.check = [ln("/* 還能變小：有負環 */"), CODE.findIndex((l, i) => i > ln("/* 還能變小") && l.trim() === "return 1;") + 1];

  const W = 960, H = 440, MAXV = 6, MAXE = 10, INF = Infinity;
  const TX = 452;                          // 右側表格的左邊界
  const PRESET = {
    demo: { text: "A>B:4 A>C:2 B>D:-3 C>B:-1 C>E:5 D>E:2 E>A:1", src: "A",
      pos: { A: [210, 50], C: [210, 180], E: [385, 180], B: [70, 265], D: [275, 315] }, s: [55, 75] },
    exam: { text: "A>C:-1 A>B:4 C>B:1 B>D:-3 D>C:2", src: "A",
      pos: { A: [110, 90], C: [330, 90], B: [110, 290], D: [330, 290] }, s: [405, 190] },
    neg: { text: "A>B:2 B>C:-4 C>A:1 C>D:3 A>D:5", src: "A",
      pos: { A: [110, 90], B: [330, 90], C: [330, 290], D: [110, 290] }, s: [290, 170] },
    pos: { text: "A>B:3 B>C:1 A>C:5 C>A:2", src: "A",
      pos: { A: [90, 190], B: [250, 70], C: [330, 290] }, s: [380, 120] },
  };
  const fmt = (x) => (x === INF ? "∞" : x < 0 ? "−" + -x : String(x));
  const wp = (x) => (x < 0 ? "(" + fmt(x) + ")" : fmt(x));

  // 邊權標在線段中點旁，往「行進方向的左手邊」偏移：反向的兩條邊會落在線的兩側
  function weightLabel(id, p, q, text, cls, off) {
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const nx = dy / len, ny = -dx / len, dd = off || 13;
    return { id, x: mx + nx * dd, y: my + ny * dd, text, cls: cls || "", anchor: "middle" };
  }
  function segDist(px, py, a, b) {
    const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / L2));
    return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy);
  }

  register("jo-run", function (root) {
    const player = new Player(root, {
      title: "Johnson 逐步執行",
      width: W, height: H, code: CODE, wide: true,
      legend: [["new", "新點 s／這一步改過的值"], ["active", "正在處理／這一步更新"], ["compare", "正在看、沒有更新／起點"], ["found", "已完成（定案）"], ["removed", "負環（紅字：負邊）"], ["muted", "s 的 0 權重邊"]],
    });

    let V = [], E = [], src = 0, pos = [], sPos = [0, 0], tagPos = [], wlPos = [];

    function parse(text, sText) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 A>B:4 B>C:-2（起點>終點:權重）。";
      if (toks.length > MAXE) return `最多 ${MAXE} 條邊（現在有 ${toks.length} 條），表格才放得下。`;
      const names = [], es = [], seen = new Set();
      for (const t of toks) {
        const mm = /^([A-Za-z0-9])(?:->|>)([A-Za-z0-9]):(-?\d+)$/.exec(t);
        if (!mm) return `「${esc(t)}」格式不對，每條邊寫成「起點>終點:權重」，頂點名稱用一個英文字母或數字，例如 A>B:4、B>C:-3。`;
        const [, a, b, ws] = mm, w = +ws;
        if (/^[sS]$/.test(a) || /^[sS]$/.test(b)) return `「${esc(t)}」用到了 s。s 保留給 Johnson 新加的那個點，頂點請換別的名稱。`;
        if (a === b) return `「${esc(t)}」是自己連到自己（self-loop）。權重為負時本身就是負環、為正時永遠用不到，請拿掉。`;
        if (w < -99 || w > 99) return `「${esc(t)}」的權重請用 −99～99 的整數。`;
        if (seen.has(a + ">" + b)) return `邊 ${esc(a)}→${esc(b)} 重複輸入了（兩點之間同方向只能有一條邊）。`;
        seen.add(a + ">" + b);
        [a, b].forEach((x) => { if (!names.includes(x)) names.push(x); });
        es.push({ a, b, w });
      }
      if (names.length > MAXV) return `最多 ${MAXV} 個頂點（現在有 ${names.length} 個），畫面才放得下。`;
      const st = sText.trim();
      if (!names.includes(st)) return `Dijkstra 的起點「${esc(st)}」不在圖上，請輸入邊裡出現過的頂點（${names.map(esc).join("、")}）。`;
      const num = names.every((x) => /\d/.test(x));
      const vs = names.slice().sort((x, y) => (num ? +x - +y : x.localeCompare(y)));
      return { vs, es: es.map((e) => ({ u: vs.indexOf(e.a), v: vs.indexOf(e.b), w: e.w })), s: vs.indexOf(st) };
    }

    // 自己輸入時：頂點排成一圈
    function circleLayout() {
      const n = V.length, p = [];
      for (let v = 0; v < n; v++) {
        const t = -Math.PI / 2 + (2 * Math.PI * v) / n + (n % 2 ? 0 : Math.PI / n);
        p.push([215 + 150 * Math.cos(t), 185 + 130 * Math.sin(t)]);
      }
      return p;
    }
    // 新點 s 放在離頂點、邊最遠，而且 s 的虛線不會穿過其他頂點的位置
    function placeS() {
      let best = [30, 30], bs = -Infinity;
      for (let x = 30; x <= 410; x += 10)
        for (let y = 30; y <= 330; y += 10) {
          let sc = Infinity;
          pos.forEach((p) => { sc = Math.min(sc, Math.hypot(x - p[0], y - p[1]) - 48); });
          E.forEach((e) => { sc = Math.min(sc, segDist(x, y, pos[e.u], pos[e.v]) - 22); });
          pos.forEach((p, v) => pos.forEach((q, k) => { if (k !== v) sc = Math.min(sc, segDist(q[0], q[1], [x, y], p) - 26); }));
          if (sc > bs) { bs = sc; best = [x, y]; }
        }
      return best;
    }
    // 邊權標籤：中點附近挑一個離其他標籤、頂點最遠的位置（邊多、交叉時才會離開中點）
    function placeWeights() {
      const out = [];
      E.forEach((e, j) => {
        const p = pos[e.u], q = pos[e.v];
        let best = null, bs = -Infinity;
        [0.5, 0.4, 0.6, 0.32, 0.68].forEach((t, k) => {
          const m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
          const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
          const x = m[0] + (dy / len) * 13, y = m[1] + (-dx / len) * 13;
          let sc = -k * 4;                                     // 越靠近中點越好
          out.forEach((o) => { sc = Math.min(sc, Math.hypot(x - o[0], y - o[1]) - 26 - k * 4); });
          pos.forEach((c) => { sc = Math.min(sc, Math.hypot(x - c[0], y - c[1]) - 30 - k * 4); });
          E.forEach((f, i) => { if (i !== j) sc = Math.min(sc, segDist(x, y, pos[f.u], pos[f.v]) - 8 - k * 4); });
          if (sc > bs) { bs = sc; best = [x, y]; }
        });
        out.push(best);
      });
      return out;
    }
    // 每個頂點旁的 h／d(ŵ) 標籤放在離邊和邊權最遠的方位
    const CAND = [[0, -33, "middle"], [0, 36, "middle"], [24, -24, "start"], [24, 26, "start"], [-24, -24, "end"], [-24, 26, "end"]];
    function placeTags() {
      const wl = wlPos.map(([x, y]) => ({ x, y }));
      const segs = E.map((e) => [pos[e.u], pos[e.v]]).concat(pos.map((p) => [sPos, p]));
      return pos.map((p) => {
        let best = CAND[0], bs = -Infinity;
        CAND.forEach((c) => {
          const cx = p[0] + c[0] + (c[2] === "start" ? 24 : c[2] === "end" ? -24 : 0), cy = p[1] + c[1];
          let sc = Infinity;
          [[cx - 22, cy], [cx, cy], [cx + 22, cy]].forEach(([x, y]) => {
            segs.forEach((sg) => { sc = Math.min(sc, segDist(x, y, sg[0], sg[1]) - 6); });
            wl.forEach((l) => { sc = Math.min(sc, Math.hypot(x - l.x, y - l.y) - 14); });
            pos.concat([sPos]).forEach((q) => { if (q !== p) sc = Math.min(sc, Math.hypot(x - q[0], y - q[1]) - 26); });
          });
          if (cy < 14 || cy > 345 || cx - 26 < 2 || cx + 26 > 432) sc -= 100;
          if (sc > bs + 0.5) { bs = sc; best = c; }
        });
        return best;
      });
    }

    // ---------- 繪製 ----------
    // m: { vs, es, sShow, sState, sEdge, wh(陣列或 null), tags(陣列), panel(fn), line1, line2 }
    function frame(caption, line, m) {
      const nodes = [], edges = [], labels = [];
      const n = V.length;
      for (let v = 0; v < n; v++) {
        nodes.push({ id: "v" + v, label: V[v], x: pos[v][0], y: pos[v][1], r: 20, state: (m.vs && m.vs[v]) || "default" });
        if (m.tags && m.tags[v] !== "") {
          const [dx, dy, an] = tagPos[v];
          labels.push({ id: "t" + v, x: pos[v][0] + dx, y: pos[v][1] + dy, text: m.tags[v], anchor: an, cls: m.tagCls && m.tagCls[v] ? m.tagCls[v] : "" });
        }
      }
      if (m.sShow) {
        nodes.push({ id: "vs", label: "s", x: sPos[0], y: sPos[1], r: 18, state: m.sState || "new" });
        for (let v = 0; v < n; v++) {
          edges.push({ from: "vs", to: "v" + v, state: (m.sEs && m.sEs[v]) || m.sEdge || "muted", directed: true, dashed: true });
        }
      }
      E.forEach((e, j) => {
        const st = (m.es && m.es[j]) || "default";
        edges.push({ from: "v" + e.u, to: "v" + e.v, state: st, directed: true });
        const val = m.wh && m.wh[j] !== undefined ? m.wh[j] : e.w;
        const cls = st === "removed" ? "warn" : m.wh && m.wh[j] !== undefined ? "ok" : e.w < 0 ? "warn" : "strong";
        labels.push({ id: "w" + j, x: wlPos[j][0], y: wlPos[j][1], text: fmt(val), cls, anchor: "middle" });
      });
      if (m.panel) m.panel(nodes, labels);
      labels.push({ id: "l1", x: 20, y: 388, text: (m.line1 || "") + (m.sShow ? "　（虛線：s 到每個點的邊，權重都是 0）" : ""), anchor: "start" });
      labels.push({ id: "l2", x: 20, y: 418, text: m.line2 || "", cls: "strong", anchor: "start" });
      return { nodes, edges, labels, caption, line };
    }

    // 右側表格：h 每一輪的值（第一欄 s）
    function panelH(rows) {
      return (nodes, labels) => {
        const cols = ["s"].concat(V), CX = TX + 74, CW = 54, RY = 74, RH = 28;
        labels.push({ id: "ph-t", x: TX, y: 22, text: "h(v) = δ(s, v)：每一輪結束時", cls: "title", anchor: "start" });
        cols.forEach((c, k) => labels.push({ id: "ph-c" + k, x: CX + k * CW + CW / 2, y: 48, text: c, cls: "strong" }));
        rows.forEach((row, i) => {
          labels.push({ id: "ph-r" + i, x: TX, y: RY + i * RH + 5, text: row.label, anchor: "start" });
          row.h.forEach((x, k) => nodes.push({ id: `ph${i}_${k}`, label: fmt(x), shape: "box", x: CX + k * CW + CW / 2, y: RY + i * RH, w: CW - 4, h: RH - 4,
            state: (row.mark && row.mark[k]) || row.state || "default" }));
        });
      };
    }
    // 右側表格：每條邊的 w、h(u)、h(v)、ŵ
    function panelEdges(h, upto, cur) {
      return (nodes, labels) => {
        const xs = [TX + 36, TX + 118, TX + 182, TX + 246, TX + 340], RY = 72, RH = 27;
        labels.push({ id: "pe-t", x: TX, y: 22, text: "ŵ(u, v) = w(u, v) + h(u) − h(v)", cls: "title", anchor: "start" });
        ["邊", "w", "h(u)", "h(v)", "ŵ"].forEach((c, k) => labels.push({ id: "pe-c" + k, x: xs[k], y: 48, text: c, cls: "strong" }));
        E.forEach((e, j) => {
          const y = RY + j * RH, st = j === cur ? "active" : j < upto ? "found" : "default";
          const cells = [`${V[e.u]}→${V[e.v]}`, fmt(e.w), fmt(h[e.u]), fmt(h[e.v]), j < upto || j === cur ? fmt(e.w + h[e.u] - h[e.v]) : ""];
          cells.forEach((t, k) => nodes.push({ id: `pe${j}_${k}`, label: t, shape: "box", x: xs[k], y, w: k === 0 ? 70 : k === 4 ? 70 : 58, h: RH - 4,
            state: k === 4 && st !== "default" ? st : k === 0 ? st : e.w < 0 && k === 1 ? "removed" : "default" }));
        });
      };
    }
    // 右側表格：Dijkstra 在 ŵ 上的距離與換回的 d
    function panelDij(o) {
      return (nodes, labels) => {
        const CX = TX + 74, CW = 62, RY = 74, RH = 30;
        labels.push({ id: "pd-t", x: TX, y: 22, text: `從 ${V[src]} 出發：在 ŵ 上跑 Dijkstra`, cls: "title", anchor: "start" });
        V.forEach((c, k) => labels.push({ id: "pd-c" + k, x: CX + k * CW + CW / 2, y: 48, text: c, cls: "strong" }));
        const rows = [["h(v)", o.h, {}], ["ŵ 上的 d", o.dh, o.mark || {}]];
        if (o.d) rows.push([`d(${V[src]}, v)`, o.d, o.dmark || {}]);
        rows.forEach(([lab, arr, mk], i) => {
          labels.push({ id: "pd-r" + i, x: TX, y: RY + i * RH + 5, text: lab, anchor: "start" });
          arr.forEach((x, k) => nodes.push({ id: `pd${i}_${k}`, label: fmt(x), shape: "box", x: CX + k * CW + CW / 2, y: RY + i * RH, w: CW - 4, h: RH - 4,
            state: mk[k] || (i === 1 && o.done[k] ? "found" : "default") }));
        });
        labels.push({ id: "pd-o", x: TX, y: RY + 3 * RH + 14, text: "定案順序：" + (o.order.length ? o.order.map((v) => V[v]).join(" → ") : "（還沒有）"), anchor: "start" });
        if (o.note) labels.push({ id: "pd-n", x: TX, y: RY + 3 * RH + 42, text: o.note, anchor: "start" });
      };
    }
    // 右側表格：所有點對 d(u, v)
    function panelAll(D) {
      return (nodes, labels) => {
        const CX = TX + 60, CW = 62, RY = 74, RH = 30;
        labels.push({ id: "pm-t", x: TX, y: 22, text: "所有點對 d(u, v)（列 = 起點 u）", cls: "title", anchor: "start" });
        V.forEach((c, k) => labels.push({ id: "pm-c" + k, x: CX + k * CW + CW / 2, y: 48, text: c, cls: "strong" }));
        D.forEach((row, u) => {
          labels.push({ id: "pm-r" + u, x: TX + 20, y: RY + u * RH + 5, text: V[u], cls: "strong" });
          row.forEach((x, k) => nodes.push({ id: `pm${u}_${k}`, label: fmt(x), shape: "box", x: CX + k * CW + CW / 2, y: RY + u * RH, w: CW - 4, h: RH - 4,
            state: u === src ? "compare" : "found" }));
        });
      };
    }

    function dijkstraOn(wh, s) {
      const n = V.length, d = new Array(n).fill(INF), done = new Array(n).fill(false);
      d[s] = 0;
      for (;;) {
        let u = -1;
        for (let v = 0; v < n; v++) if (!done[v] && d[v] < INF && (u < 0 || d[v] < d[u])) u = v;
        if (u < 0) break;
        done[u] = true;
        E.forEach((e, j) => { if (e.u === u && !done[e.v] && d[u] + wh[j] < d[e.v]) d[e.v] = d[u] + wh[j]; });
      }
      return d;
    }

    function run() {
      const r = new Recorder(), n = V.length, m = E.length;
      const negE = E.filter((e) => e.w < 0).map((e) => `${esc(V[e.u])}→${esc(V[e.v])}（${fmt(e.w)}）`);
      const es0 = {};
      r.push(frame(`原圖有 ${n} 個頂點、${m} 條邊${negE.length ? `，其中負邊（紅字）${negE.join("、")}` : "，沒有負邊"}。${negE.length ? "有負邊就不能直接對每個點跑 Dijkstra（它假設取出的點不會再變近）。" : "這張圖其實可以直接跑 V 次 Dijkstra，下面照樣走一次 Johnson，看看 h 會變成什麼。"}Johnson 的做法：先把邊權改成非負、但<b>不改變誰是最短路徑</b>，再跑 V 次 Dijkstra。`, L.start,
        { es: es0, line1: `|V| = ${n}，|E| = ${m}`, line2: "目標：所有點對的最短距離" }));

      // ---- 第 1 步：加新點 s，Bellman-Ford ----
      const N = n + 1, S = n;                       // 新點 s 的編號是 n
      const g = V.map((x, v) => ({ u: S, v, w: 0, j: -1 })).concat(E.map((e, j) => ({ u: e.u, v: e.v, w: e.w, j })));
      const h = new Array(N).fill(INF), pi = new Array(N).fill(-1);
      h[S] = 0;
      const hv = () => [h[S]].concat(V.map((x, v) => h[v]));
      const rows = [{ label: "初始", h: hv(), state: "" }];
      const tagH = () => V.map((x, v) => "h=" + fmt(h[v]));
      r.push(frame(`加一個新點 <b>s</b>，從 s 到每個頂點各連一條權重 <b>0</b> 的邊（虛線）。s 沒有入邊，所以不會產生新的環，原圖的最短路徑也不受影響；但現在每個點都從 s 走得到，h(v) = δ(s, v) 一定是有限值。Bellman-Ford 從 s 出發，每一輪照「先 s 的 ${n} 條邊、再原本的 ${m} 條邊」的順序 relax，共 ${N} 個點，最多 ${N - 1} 輪。`, L.addS.concat(L.initH),
        { sShow: true, sState: "new", sEdge: "new", es: es0, tags: tagH(), panel: panelH(rows), line1: `新圖：${N} 個頂點、${m + n} 條邊`, line2: "h(s) = 0，其他 h = ∞" }));
      let quiet = false;
      for (let i = 1; i <= N - 1; i++) {
        const ups = [], mk = {}, vs = {}, es = {}, sEs = {};
        g.forEach((ed) => {
          if (h[ed.u] !== INF && h[ed.u] + ed.w < h[ed.v]) {
            const old = h[ed.v];
            h[ed.v] = h[ed.u] + ed.w; pi[ed.v] = ed.u;
            ups.push(`${esc(V[ed.v])}：${fmt(old)} → ${fmt(h[ed.v])}（${ed.u === S ? "s" : esc(V[ed.u])}→${esc(V[ed.v])}）`);
            mk[ed.v + 1] = "active"; vs[ed.v] = "active";
            if (ed.j < 0) sEs[ed.v] = "active"; else es[ed.j] = "active";
          }
        });
        rows.push({ label: `第 ${i} 輪`, h: hv(), mark: mk, state: "" });
        if (!ups.length) {
          rows[rows.length - 1].state = "muted";
          r.push(frame(`第 ${i} 輪：${m + n} 條邊都 relax 過，<b>沒有任何 h 變小</b>。下一輪看到的值完全一樣，之後每一輪也都不會變（程式照樣跑滿 ${N - 1} 輪，結果相同），直接跳到負環檢查。`, L.roundNo,
            { sShow: true, sState: "compare", es: es0, tags: tagH(), panel: panelH(rows), line1: `第 ${i} 輪沒有更新`, line2: "h = [" + V.map((x, v) => `${x}:${fmt(h[v])}`).join(", ") + "]" }));
          quiet = true;
          break;
        }
        r.push(frame(`第 ${i} 輪：照順序 relax 全部 ${m + n} 條邊，更新了 ${ups.join("、")}。${i === 1 ? "s 的 0 權重邊先把每個點設成 0，同一輪後面的負邊立刻再往下拉。" : "前一輪變小的點，讓它的出邊這一輪又能 relax。"}`, L.round,
          { sShow: true, sState: "compare", sEs, vs, es: Object.assign({}, es0, es), tags: tagH(), tagCls: V.map((x, v) => (vs[v] ? "strong" : "")), panel: panelH(rows), line1: `第 ${i} 輪：更新 ${ups.length} 次`, line2: "h = [" + V.map((x, v) => `${x}:${fmt(h[v])}`).join(", ") + "]" }));
      }
      // 負環檢查
      const bad = g.find((ed) => h[ed.u] + ed.w < h[ed.v]);
      if (bad) {
        let x = bad.v;
        pi[bad.v] = bad.u;
        for (let k = 0; k < N; k++) x = pi[x];
        const cyc = [];
        let y = x;
        do { cyc.push(y); y = pi[y]; } while (y !== x && cyc.length <= N);
        cyc.reverse();
        const es = {}, vs = {};
        let sum = 0;
        cyc.forEach((a, k) => {
          const b = cyc[(k + 1) % cyc.length], j = E.findIndex((e) => e.u === a && e.v === b);
          if (j >= 0) { es[j] = "removed"; sum += E[j].w; }
          vs[a] = "removed";
        });
        rows.push({ label: "檢查", h: hv(), mark: { [bad.v + 1]: "removed" }, state: "" });
        r.push(frame(`${iconHTML("alert")} 負環檢查：跑完 ${N - 1} 輪後，邊 <b>${esc(V[bad.u])}→${esc(V[bad.v])}（${fmt(bad.w)}）</b> 還能 relax：h(${esc(V[bad.u])}) + ${wp(bad.w)} = ${fmt(h[bad.u] + bad.w)} &lt; h(${esc(V[bad.v])}) = ${fmt(h[bad.v])}。代表有負環 <b>${cyc.concat([cyc[0]]).map((c) => esc(V[c])).join(" → ")}</b>（總和 ${fmt(sum)}）。s 連到每個點，所以<b>圖上任何地方</b>的負環都會被抓到。最短路徑沒有定義，Johnson 回傳 0，<b>在這裡停下</b>，不做重新賦權。`, L.neg,
          { sShow: true, sState: "compare", vs, es, tags: tagH(), panel: panelH(rows), line1: "bellmanFordH() 回傳 0：有負環，Johnson 停止", line2: `負環 ${cyc.concat([cyc[0]]).map((c) => V[c]).join(" → ")}，總和 ${fmt(sum)}` }));
        return r.frames;
      }
      rows.push({ label: "h 定案", h: hv(), state: "found" });
      r.push(frame(`負環檢查：沒有任何邊還能 relax，<b>沒有負環</b>。h = (${V.map((x, v) => `${esc(x)} ${fmt(h[v])}`).join("、")}) 就是 δ(s, v)。因為 s 到每個點都有 0 權重的邊，h(v) ≤ 0；${quiet ? "" : ""}而且它滿足三角不等式 <b>h(v) ≤ h(u) + w(u, v)</b>，這正是下一步 ŵ ≥ 0 的理由。`, L.check,
        { sShow: true, sState: "found", sEdge: "muted", es: es0, tags: tagH(), tagCls: V.map(() => "ok"), panel: panelH(rows), line1: "bellmanFordH() 回傳 1", line2: "h = [" + V.map((x, v) => `${x}:${fmt(h[v])}`).join(", ") + "]" }));

      // ---- 第 2 步：拿掉 s，重新賦權 ----
      const wh = [];
      E.forEach((e, j) => {
        const val = e.w + h[e.u] - h[e.v];
        wh.push(val);
        const U = esc(V[e.u]), Vn = esc(V[e.v]);
        const es = Object.assign({}, es0);
        for (let k = 0; k < j; k++) es[k] = "found";
        es[j] = "active";
        const shown = {};
        for (let k = 0; k <= j; k++) shown[k] = wh[k];
        const why = val === 0 ? `等號成立：h(${Vn}) = h(${U}) + w，從 s 到 ${Vn} 有一條最短路徑的最後一步就是 ${U}→${Vn}，所以 ŵ = 0。` : `h(${Vn}) ≤ h(${U}) + w，所以 ŵ = w + h(${U}) − h(${Vn}) ≥ 0。`;
        r.push(frame(`${j === 0 ? "拿掉 s 和它的 0 權重邊（它只用來求 h），開始重新賦權。" : ""}邊 <b>${U}→${Vn}</b>：ŵ = w + h(${U}) − h(${Vn}) = ${fmt(e.w)} + ${wp(h[e.u])} − ${wp(h[e.v])} = <b>${fmt(val)}</b>。${why}`, L.reweight,
          { vs: { [e.u]: "compare", [e.v]: "compare" }, es, wh: shown, tags: tagH(), panel: panelEdges(h, j, j), line1: `重新賦權：第 ${j + 1} / ${m} 條邊`, line2: `ŵ(${V[e.u]}, ${V[e.v]}) = ${fmt(val)}` }));
      });
      const allWh = Object.assign({}, wh);
      const esF = {};
      E.forEach((e, j) => (esF[j] = "default"));

      // ---- 第 3 步：從 src 在 ŵ 上跑 Dijkstra ----
      const dh = new Array(n).fill(INF), done = new Array(n).fill(false), order = [];
      dh[src] = 0;
      const tagD = () => V.map((x, v) => "d(ŵ)=" + fmt(dh[v]));
      r.push(frame(`現在所有邊都 ≥ 0，可以放心用 Dijkstra。示範從 <b>${esc(V[src])}</b> 出發（其他起點最後直接列表）：d<sub>ŵ</sub>(${esc(V[src])}) = 0，其他 ∞。圖上的邊權已換成 ŵ。`, L.dInit,
        { vs: { [src]: "compare" }, es: esF, wh: allWh, tags: tagD(), panel: panelDij({ h: V.map((x, v) => h[v]), dh: dh.slice(), done: done.slice(), order: [] }), line1: `Dijkstra 起點 ${V[src]}`, line2: "ŵ 上的距離還不是答案，最後要換回" }));
      for (;;) {
        let u = -1;
        for (let v = 0; v < n; v++) if (!done[v] && dh[v] < INF && (u < 0 || dh[v] < dh[u])) u = v;
        if (u < 0) break;
        done[u] = true; order.push(u);
        const ups = [], vs = {}, es = {}, mark = {};
        for (let v = 0; v < n; v++) if (done[v]) vs[v] = "found";
        vs[u] = "active"; mark[u] = "active";
        E.forEach((e, j) => {
          if (e.u !== u) return;
          if (!done[e.v] && dh[u] + wh[j] < dh[e.v]) {
            ups.push(`${esc(V[e.v])}：${fmt(dh[e.v])} → ${fmt(dh[u] + wh[j])}`);
            dh[e.v] = dh[u] + wh[j]; es[j] = "active"; vs[e.v] = "new"; mark[e.v] = "new";
          } else es[j] = "compare";
        });
        const rest = V.filter((x, v) => !done[v] && dh[v] === INF).length;
        r.push(frame(`取出還沒定案、d<sub>ŵ</sub> 最小的 <b>${esc(V[u])}</b>（d<sub>ŵ</sub> = ${fmt(dh[u])}），定案。relax 它的出邊（用 ŵ）：${ups.length ? ups.join("、") : "沒有任何更新"}。${order.length === n ? "所有點都定案了。" : ""}${!ups.length && rest && order.length < n ? "" : ""}`, L.pop,
          { vs, es: Object.assign({}, esF, es), wh: allWh, tags: tagD(), panel: panelDij({ h: V.map((x, v) => h[v]), dh: dh.slice(), done: done.slice(), order: order.slice(), mark }), line1: `已定案 ${order.length} / ${n}`, line2: "ŵ 上的距離 = [" + V.map((x, v) => `${x}:${fmt(dh[v])}`).join(", ") + "]" }));
      }
      // ---- 第 4 步：換回原權重 ----
      const d = V.map((x, v) => (dh[v] === INF ? INF : dh[v] - h[src] + h[v]));
      const unreach = V.filter((x, v) => dh[v] === INF).map(esc);
      const ex = V.map((x, v) => v).filter((v) => v !== src && dh[v] !== INF).slice(0, 3)
        .map((v) => `d(${esc(V[src])}, ${esc(V[v])}) = ${fmt(dh[v])} − ${wp(h[src])} + ${wp(h[v])} = ${fmt(d[v])}`);
      const dmark = {};
      V.forEach((x, v) => (dmark[v] = "found"));
      const vsF = {};
      V.forEach((x, v) => (vsF[v] = dh[v] === INF ? "muted" : "found"));
      r.push(frame(`換回原權重：任何 ${esc(V[src])} ⇝ v 的路徑，ŵ 長度都剛好比 w 長度多 h(${esc(V[src])}) − h(v)，所以 <b>d(${esc(V[src])}, v) = d<sub>ŵ</sub>(v) − h(${esc(V[src])}) + h(v)</b>。${ex.join("；")}${ex.length ? "。" : ""}${unreach.length ? `${unreach.join("、")} 從 ${esc(V[src])} 走不到，維持 ∞。` : ""}`, L.back,
        { vs: vsF, es: esF, wh: allWh, tags: V.map((x, v) => "d=" + fmt(d[v])), tagCls: V.map(() => "ok"), panel: panelDij({ h: V.map((x, v) => h[v]), dh: dh.slice(), done: done.slice(), order: order.slice(), d, dmark }), line1: `起點 ${V[src]} 完成`, line2: "d = [" + V.map((x, v) => `${x}:${fmt(d[v])}`).join(", ") + "]" }));
      // ---- 所有起點 ----
      const D = V.map((x, u) => { const dd = dijkstraOn(wh, u); return dd.map((y, v) => (y === INF ? INF : y - h[u] + h[v])); });
      r.push(frame(`對每個起點都做一次「ŵ 上的 Dijkstra → 換回原權重」，得到所有點對的最短距離（${esc(V[src])} 那一列就是剛才示範的）。總成本：Bellman-Ford 一次 O(VE) + 重新賦權 O(E) + ${n} 次 Dijkstra，每次 O(E log V)（binary heap），合計 <b>O(VE log V)</b>；稀疏圖比 Floyd-Warshall 的 Θ(V³) 快。`, L.all,
        { vs: vsF, es: esF, panel: panelAll(D), line1: `${n} 次 Dijkstra 完成`, line2: "用原權重 w 表示的最短距離" }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 A>B:4 B>C:-2", value: PRESET.demo.text, width: 300 });
    const inS = ui.input(player, { placeholder: "起點", value: "A", width: 52 });
    inS.title = "Dijkstra 示範的起點";
    function go(preset, autoplay) {
      if (preset) { inE.value = preset.text; inS.value = preset.src; }
      const gph = parse(inE.value, inS.value);
      if (typeof gph === "string") {
        const el = /起點/.test(gph) && !/格式/.test(gph) ? inS : inE;
        el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
        V = []; E = []; pos = [];
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${gph}`, line: null }], { autoplay: false });
        return null;
      }
      V = gph.vs; E = gph.es; src = gph.s;
      pos = preset ? V.map((x) => preset.pos[x]) : circleLayout();
      sPos = preset ? preset.s : placeS();
      wlPos = placeWeights();
      tagPos = placeTags();
      const fr = run();
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    ui.button(player, "範例", () => go(PRESET.demo), "ghost");
    ui.button(player, "中正 112", () => go(PRESET.exam), "ghost");
    ui.button(player, "有負環", () => go(PRESET.neg), "ghost");
    ui.button(player, "全部非負", () => go(PRESET.pos), "ghost");
    [inE, inS].forEach((el) => el.addEventListener("keydown", (ev) => ev.key === "Enter" && go()));

    const demo = go(PRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：加新點 s → Bellman-Ford 一輪一步求出 h → 每條邊算 ŵ（右邊表格並列 w、h(u)、h(v)、ŵ）→ 從起點在 ŵ 上跑 Dijkstra → 換回原權重 → 所有起點的結果表。快捷例子：「中正 112」是考古題的圖；「有負環」看 Johnson 在哪裡停下；「全部非負」看 h 全是 0。也可以自己輸入邊（格式 起點>終點:權重，≤ 6 個頂點、≤ 10 條邊）和 Dijkstra 的起點。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const circ = (id, label, x, y, st, sub) => ({ id, label: String(label), x, y, r: 18, state: st || "default", sub: sub || "" });

  // 圖 1：路徑上 h 相消（伸縮和）
  figure("johnson-telescoping", () => {
    const nodes = [], edges = [], labels = [];
    const xs = [70, 250, 430, 610], nm = ["A", "C", "B", "D"], hs = [-1, 0, -1, -4], ws = [2, -1, -3], whs = [1, 0, 0];
    xs.forEach((x, i) => nodes.push(circ("p" + i, nm[i], x, 70, i === 0 || i === 3 ? "compare" : "default", "h=" + fmt(hs[i]))));
    for (let i = 0; i < 3; i++) {
      edges.push({ from: "p" + i, to: "p" + (i + 1), directed: true, state: "default" });
      const mx = (xs[i] + xs[i + 1]) / 2;
      labels.push({ id: "w" + i, x: mx, y: 52, text: "w = " + fmt(ws[i]), cls: ws[i] < 0 ? "warn" : "strong" });
      labels.push({ id: "f" + i, x: mx, y: 140, text: `${fmt(ws[i])} + ${wp(hs[i])} − ${wp(hs[i + 1])}`, cls: "" });
      labels.push({ id: "g" + i, x: mx, y: 164, text: "ŵ = " + fmt(whs[i]), cls: "ok" });
    }
    labels.push({ id: "t1", x: 340, y: 212, text: "w(p) = 2 − 1 − 3 = −2", cls: "strong" });
    labels.push({ id: "t2", x: 340, y: 240, text: "ŵ(p) = 1 + 0 + 0 = 1 = w(p) + h(A) − h(D) = −2 + 1 + 4", cls: "strong" });
    labels.push({ id: "t3", x: 340, y: 268, text: "中間的 h(C)、h(B) 一加一減互相抵消，只剩頭尾", cls: "ok" });
    return { width: 680, height: 290, nodes, edges, labels };
  });

  // 圖 2：加新點 s 求 h → 重新賦權後的圖
  figure("johnson-reweight-before-after", () => {
    const nodes = [], edges = [], labels = [];
    const P = { A: [190, 60], C: [190, 160], E: [330, 160], B: [60, 235], D: [245, 280] };
    const ES = [["A", "B", 4], ["A", "C", 2], ["B", "D", -3], ["C", "B", -1], ["C", "E", 5], ["D", "E", 2], ["E", "A", 1]];
    const h = { A: -1, B: -1, C: 0, D: -4, E: -2 };
    const tag = { A: [0, -30], C: [34, 26], E: [0, -30], B: [-4, 34], D: [0, 34] };
    const draw = (pre, dx, useWh) => {
      Object.keys(P).forEach((k) => {
        nodes.push(circ(pre + k, k, P[k][0] + dx, P[k][1] + 30, "default"));
        labels.push({ id: pre + "h" + k, x: P[k][0] + dx + tag[k][0], y: P[k][1] + 30 + tag[k][1], text: "h=" + fmt(h[k]), cls: useWh ? "" : "ok" });
      });
      ES.forEach(([a, b, w], j) => {
        const val = useWh ? w + h[a] - h[b] : w;
        edges.push({ from: pre + a, to: pre + b, directed: true, state: useWh && val === 0 ? "found" : "default" });
        labels.push(weightLabel(pre + "w" + j, [P[a][0] + dx, P[a][1] + 30], [P[b][0] + dx, P[b][1] + 30], fmt(val), !useWh && w < 0 ? "warn" : useWh ? "ok" : "strong"));
      });
    };
    draw("a", 20, false);
    const sx = 50, sy = 72;
    nodes.push(circ("as", "s", sx, sy, "new"));
    Object.keys(P).forEach((k) => edges.push({ from: "as", to: "a" + k, directed: true, state: "muted", dashed: true }));
    labels.push({ id: "as0", x: sx + 2, y: sy + 38, text: "到每點權重 0", cls: "" });
    draw("b", 420, true);
    labels.push({ id: "ta", x: 210, y: 18, text: "(a) 加新點 s，Bellman-Ford 求 h", cls: "strong" });
    labels.push({ id: "tb", x: 610, y: 18, text: "(b) 拿掉 s，邊權換成 ŵ（全部 ≥ 0）", cls: "strong" });
    return { width: 800, height: 350, nodes, edges, labels };
  });

  // 圖 3：五個步驟與各自的成本
  figure("johnson-pipeline", () => {
    const nodes = [], edges = [], labels = [];
    const st = [["加新點 s", "O(V)"], ["Bellman-Ford", "O(VE)"], ["重新賦權", "O(E)"], ["V 次 Dijkstra", "O(VE log V)"], ["換回原距離", "O(V²)"]];
    st.forEach(([t, c], i) => {
      nodes.push({ id: "b" + i, label: t, shape: "box", x: 84 + i * 156, y: 60, w: 126, h: 40, state: i === 3 ? "active" : i === 1 ? "compare" : "default", sub: c });
      if (i) edges.push({ from: "b" + (i - 1), to: "b" + i, directed: true });
    });
    labels.push({ id: "n1", x: 240, y: 125, text: "有負環就在這裡停下", cls: "warn" });
    labels.push({ id: "n2", x: 400, y: 148, text: "總計 O(VE log V)（binary heap）／O(V² log V + VE)（Fibonacci heap）", cls: "strong" });
    return { width: 800, height: 170, nodes, edges, labels };
  });
})();
