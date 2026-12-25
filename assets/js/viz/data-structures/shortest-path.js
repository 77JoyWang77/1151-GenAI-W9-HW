/* =====================================================================
   Shortest Path（最短路徑，資料結構版）主題的視覺化
   - sp-trace : 輸入加權圖（u>v:w 有向、u-v:w 無向），切換
                Dijkstra（相鄰矩陣版，一回合長一列 dist[] 表，含 S 與 pred[]）
                Floyd（逐 k 顯示 A^k 矩陣，標出第 k 列／行與被更新的格子），
                最後可指定（或點選）終點，沿 pred[] / p[s][·] 還原路徑
   - 靜態圖：sp-example、sp-choose、sp-floyd-idea、sp-closure、sp-dag
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/data-structures/shortest-path.c 原封不動取出
  const CODE = {
    dij: [
      "void dijkstra(int s) {",
      "  for (int i = 0; i < n; i++) {",
      "    dist[i] = cost[s][i];                /* 一開始只能直接走一條邊 */",
      "    pred[i] = (i != s && cost[s][i] < INF) ? s : -1;",
      "    found[i] = 0;",
      "  }",
      "  found[s] = 1;                          /* 起點先放進 S */",
      "  for (int i = 0; i < n - 1; i++) {",
      "    int u = choose();                    /* S 外 dist 最小的頂點：O(n) */",
      "    if (u == -1) break;                  /* 剩下的頂點都到不了 */",
      "    found[u] = 1;                        /* dist[u] 確定，u 加入 S */",
      "    for (int w = 0; w < n; w++)          /* 掃 u 那一列，relax u 的出邊：O(n) */",
      "      if (!found[w] && cost[u][w] < INF && dist[u] + cost[u][w] < dist[w]) {",
      "        dist[w] = dist[u] + cost[u][w];",
      "        pred[w] = u;                     /* 記下是從 u 走過來的 */",
      "      }",
      "  }",
      "}"
    ],
    fw: [
      "void floyd(void) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < n; j++) {",
      "      a[i][j] = cost[i][j];              /* A^-1：只能直接走一條邊 */",
      "      p[i][j] = (i != j && cost[i][j] < INF) ? i : -1;",
      "    }",
      "  for (int k = 0; k < n; k++)            /* 第 k 輪：允許經過 0..k 當中繼點 */",
      "    for (int i = 0; i < n; i++)",
      "      for (int j = 0; j < n; j++)",
      "        if (a[i][k] < INF && a[k][j] < INF && a[i][k] + a[k][j] < a[i][j]) {",
      "          a[i][j] = a[i][k] + a[k][j];   /* 經過 k 比較短 */",
      "          p[i][j] = p[k][j];             /* j 的前一站改成 k 到 j 那段的前一站 */",
      "        }",
      "}"
    ],
    path: [
      "void printPath(int s, int t) {",
      "  if (t == s) { printf(\"%d\", s); return; }",
      "  if (pred[t] == -1) { printf(\"（到不了）\"); return; }",
      "  printPath(s, pred[t]);",
      "  printf(\" -> %d\", t);",
      "}"
    ],
    pathFW: [
      "void printPathFW(int i, int j) {",
      "  if (i == j) { printf(\"%d\", i); return; }",
      "  if (p[i][j] == -1) { printf(\"（到不了）\"); return; }",
      "  printPathFW(i, p[i][j]);",
      "  printf(\" -> %d\", j);",
      "}"
    ],
  };
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const LD = (() => {
    const ln = lnOf(CODE.dij);
    return {
      init: [ln("dist[i] = cost[s][i];"), ln("pred[i] = (i != s"), ln("found[s] = 1;")],
      choose: [ln("int u = choose();"), ln("found[u] = 1;")],
      scan: [ln("for (int w = 0; w < n; w++)"), ln("if (!found[w] && cost[u][w]")],
      relax: [ln("if (!found[w] && cost[u][w]"), ln("dist[w] = dist[u] + cost[u][w];"), ln("pred[w] = u;")],
      brk: [ln("if (u == -1) break;")],
    };
  })();
  const LF = (() => {
    const ln = lnOf(CODE.fw);
    return {
      init: [ln("a[i][j] = cost[i][j];"), ln("p[i][j] = (i != j")],
      k: [ln("for (int k = 0; k < n; k++)")],
      upd: [ln("if (a[i][k] < INF && a[k][j] < INF"), ln("a[i][j] = a[i][k] + a[k][j];"), ln("p[i][j] = p[k][j];")],
      cmp: [ln("if (a[i][k] < INF && a[k][j] < INF")],
    };
  })();
  const LP = (() => {
    const ln = lnOf(CODE.path);
    return { base: [ln("if (t == s)")], none: [ln("if (pred[t] == -1)")], rec: [ln("printPath(s, pred[t]);")], out: [ln('printf(" -> %d", t);')] };
  })();
  const LQ = (() => {
    const ln = lnOf(CODE.pathFW);
    return { base: [ln("if (i == j)")], none: [ln("if (p[i][j] == -1)")], rec: [ln("printPathFW(i, p[i][j]);")], out: [ln('printf(" -> %d", j);')] };
  })();

  const W = 780, H = 420, MAXV = 7, MAXTOK = 16, INF = Infinity;
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const Ak = (k) => "A" + String(k).split("").map((c) => SUP[c]).join("");
  const fmt = (x) => (x === INF ? "∞" : String(x));
  const plus = (a, b) => `${fmt(a)} + ${b < 0 ? "(" + b + ")" : b}`;

  const G1POS = [[55, 175], [145, 62], [145, 288], [215, 175], [265, 288], [288, 62]];
  const PRESET = {
    demo: { text: "0>1:7 0>2:2 2>1:3 1>3:2 2>3:8 2>4:6 4>3:1 3>5:3 4>5:7 5>1:1", s: 0, t: 5, pos: G1POS, ringAt: { 3: [-34, 0] } },
    floyd: { text: "0>2:8 0>3:7 1>0:1 1>2:5 2>0:4 2>3:1 3>1:5", s: 0, t: 1, mode: "floyd",
      pos: [[45, 290], [160, 65], [160, 205], [275, 290]] },
    neg: { text: "0>1:2 0>2:5 2>1:-4 1>3:3 3>4:1 2>4:6", s: 0, t: 4,
      pos: [[60, 175], [165, 70], [165, 285], [280, 70], [280, 285]] },
    unreach: { text: "0>1:4 0>2:1 2>1:2 1>3:5 4>3:2", s: 0, t: 4,
      pos: [[60, 175], [165, 70], [165, 285], [280, 120], [280, 285]] },
  };
  const ellipse = (n) => Array.from({ length: n }, (_, k) => {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
    return [160 + 110 * Math.cos(a), 180 + 120 * Math.sin(a)];
  });

  // ---------- 畫圖的共用工具：有向邊、無向邊、互為反向的兩條有向邊（彎曲） ----------
  // arcs: [{u, v, w, und}]；und 表示無向（只畫一條、沒有箭頭）
  // 回傳 { nodes, edges, labels }；st(key) 給狀態，key 為 "u>v"（無向邊用 "u>v" 且 u<v）
  function drawGraph(pre, P, arcs, opt) {
    const out = { nodes: [], edges: [], labels: [] };
    const has = new Set(arcs.filter((a) => !a.und).map((a) => a.u + ">" + a.v));
    P.forEach(([x, y], v) => out.nodes.push({ id: pre + v, label: String(v), x, y, r: opt.r || 18,
      state: opt.vs ? opt.vs(v) : "default", sub: opt.sub ? opt.sub(v) : "" }));
    if (opt.ring) {
      // 頂點旁的文字放在「離圖中心」的外側，避開大多往內走的邊
      const cx = P.reduce((t, q) => t + q[0], 0) / P.length, cy = P.reduce((t, q) => t + q[1], 0) / P.length;
      P.forEach(([x, y], v) => {
        let dx = x - cx, dy = y - cy;
        const len = Math.hypot(dx, dy);
        if (len < 1) { dx = 0; dy = 1; } else { dx /= len; dy /= len; }
        const R = opt.ringR || 33;
        if (opt.ringAt && opt.ringAt[v]) { dx = opt.ringAt[v][0] / R; dy = opt.ringAt[v][1] / R; }
        const lx = Math.max(opt.minX || 18, Math.min(opt.maxX || 9999, x + dx * R));
        out.labels.push({ id: pre + "d" + v, x: lx, y: y + dy * R, text: opt.ring(v), anchor: "middle" });
      });
    }
    arcs.forEach((a) => {
      const key = a.u + ">" + a.v, st = opt.es ? opt.es(key) : "default";
      if (st === "hide") return;
      const p = P[a.u], q = P[a.v];
      const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len, ny = dx / len;                 // 行進方向的左手邊
      const cls = st === "found" || st === "visited" ? "ok" : st === "removed" ? "warn" : "";
      const dashed = opt.dash ? opt.dash(key) : false;
      if (!a.und && has.has(a.v + ">" + a.u)) {
        // 反方向也有邊：往左手邊彎，用一個看不見的中繼點把邊折成兩段
        const hx = (p[0] + q[0]) / 2 + nx * 16, hy = (p[1] + q[1]) / 2 + ny * 16;
        const hid = pre + "h" + a.u + "_" + a.v;
        out.nodes.push({ id: hid, label: "", r: 0.01, x: hx, y: hy, state: st });   // 幾乎看不見的折點（r 不能給 0，Player 會當成預設半徑）
        out.edges.push({ from: pre + a.u, to: hid, state: st, dashed });
        out.edges.push({ from: hid, to: pre + a.v, state: st, directed: true, dashed });
        out.labels.push({ id: pre + "w" + key, x: hx + nx * 12, y: hy + ny * 12, text: String(a.w), cls, anchor: "middle" });
        return;
      }
      if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }   // 單一條邊：權重一律標在上方（或左方）
      out.edges.push({ from: pre + a.u, to: pre + a.v, state: st, directed: !a.und, dashed });
      const t = opt.at || 0.5;
      out.labels.push({ id: pre + "w" + key, x: p[0] + dx * t + nx * 11, y: p[1] + dy * t + ny * 11, text: String(a.w), cls, anchor: "middle" });
    });
    return out;
  }
  const merge = (a, b) => { a.nodes.push(...b.nodes); a.edges.push(...b.edges); a.labels.push(...b.labels); return a; };

  register("sp-trace", function (root) {
    const player = new Player(root, {
      title: "Dijkstra & Floyd 最短路徑表格追蹤",
      width: W, height: H, code: CODE.dij, wide: true,
      legend: [["compare", "候選／第 k 列、第 k 行"], ["active", "這一步選中的頂點"], ["found", "已確定（S）／路徑"], ["new", "該回合被更新的值"], ["visited", "pred 指出的最短路徑樹"], ["muted", "已在 S，不再改變"]],
    });

    let n = 0, arcs = [], pos = [], ringAt = null, cost = [], mode = "dij", src = 0;
    let last = null;   // 最後一次執行的結果：{ mode, dist, pred, rows } 或 { mode, a, p }

    // ---------- 解析輸入 ----------
    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 0>1:4（有向）或 0-1:4（無向）。";
      if (toks.length > MAXTOK) return `最多 ${MAXTOK} 條邊，表格與圖才放得下。`;
      const seen = new Set(), list = [];
      let mx = 0;
      for (const tk of toks) {
        const m = /^(\d+)([>-])(\d+):(-?\d+)$/.exec(tk);
        if (!m) return `「${esc(tk)}」格式不對：有向邊寫 u&gt;v:w（例如 2&gt;5:7），無向邊寫 u-v:w。`;
        const a = +m[1], b = +m[3], w = +m[4], und = m[2] === "-";
        if (a >= MAXV || b >= MAXV) return `頂點編號請用 0～${MAXV - 1}（最多 ${MAXV} 個頂點，表格才放得下）：「${esc(tk)}」超出範圍。`;
        if (a === b) return `「${esc(tk)}」是自己連到自己（self-loop），最短路徑用不到它，請拿掉。`;
        if (w < -99 || w > 99) return `「${esc(tk)}」的權重請用 −99～99 的整數。`;
        const ks = und ? [a + ">" + b, b + ">" + a] : [a + ">" + b];
        for (const k of ks) {
          if (seen.has(k)) return `邊 ${k.replace(">", " → ")} 重複輸入了（無向邊 u-v 已經包含兩個方向）。`;
          seen.add(k);
        }
        list.push(und ? { u: Math.min(a, b), v: Math.max(a, b), w, und: true } : { u: a, v: b, w, und: false });
        mx = Math.max(mx, a, b);
      }
      return { n: mx + 1, list };
    }
    function buildCost() {
      cost = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : INF)));
      arcs.forEach((a) => { cost[a.u][a.v] = a.w; if (a.und) cost[a.v][a.u] = a.w; });
    }
    const hasNeg = () => arcs.some((a) => a.w < 0);
    const arcKeys = (u, v) => {   // 給 (u, v) 這個方向找畫面上的邊 key
      if (arcs.some((a) => !a.und && a.u === u && a.v === v)) return u + ">" + v;
      return Math.min(u, v) + ">" + Math.max(u, v);
    };

    // ---------- 繪製 ----------
    // m: { vs, sub, es, table: {nodes, labels}, l1, l2 }
    function frame(caption, line, m) {
      const g = drawGraph("v", pos, arcs, { vs: (v) => m.vs[v] || "default", ring: m.sub ? (v) => m.sub[v] || "" : null, ringAt, maxX: TX - 20, es: (k) => m.es[k] || "default", r: 18 });
      g.nodes.push(...m.table.nodes);
      g.labels.push(...m.table.labels);
      g.labels.push({ id: "l1", x: 20, y: 374, text: m.l1 || "", anchor: "start" });
      g.labels.push({ id: "l2", x: 20, y: 404, text: m.l2 || "", cls: "strong", anchor: "start" });
      return { nodes: g.nodes, edges: g.edges, labels: g.labels, caption, line };
    }

    // Dijkstra 的表：rows = [{ tag, u, vals, st }]，predRow = { vals, st } 或 null
    const TX = 330;
    function dijTable(rows, predRow, S) {
      const cw = Math.min(54, Math.floor((W - 16 - TX - 88) / n));
      const x0 = TX + 88, nodes = [], labels = [];
      labels.push({ id: "tt", x: TX, y: 22, text: "dist[]：每回合選 u 並更新之後", cls: "title", anchor: "start" });
      labels.push({ id: "th0", x: TX + 20, y: 52, text: "回合", anchor: "middle" });
      labels.push({ id: "th1", x: TX + 64, y: 52, text: "選 u", anchor: "middle" });
      for (let v = 0; v < n; v++) labels.push({ id: "thv" + v, x: x0 + cw * v + cw / 2, y: 52, text: String(v), cls: "strong", anchor: "middle" });
      rows.forEach((r, i) => {
        const y = 80 + i * 27;
        labels.push({ id: "rt" + i, x: TX + 20, y, text: r.tag, anchor: "middle" });
        nodes.push({ id: "ru" + i, label: String(r.u), shape: "box", x: TX + 64, y, w: 30, h: 22, state: r.ust || "found" });
        r.vals.forEach((val, v) => nodes.push({ id: `c${i}_${v}`, label: val, shape: "box", x: x0 + cw * v + cw / 2, y, w: cw - 6, h: 22, state: r.st[v] }));
      });
      const yp = 80 + n * 27 + 8;
      if (predRow) {
        labels.push({ id: "pt", x: TX + 42, y: yp, text: "pred[]", cls: "strong", anchor: "middle" });
        predRow.vals.forEach((val, v) => nodes.push({ id: "pr" + v, label: val, shape: "box", x: x0 + cw * v + cw / 2, y: yp, w: cw - 6, h: 22, state: predRow.st[v] }));
      }
      if (S) labels.push({ id: "sl", x: TX, y: yp + 36, text: S, anchor: "start" });
      return { nodes, labels };
    }

    // Floyd 的矩陣：M[i][j] 文字，st(i,j) 狀態
    const MX = 372;
    function matTable(title, M, st, note) {
      const cw = Math.min(54, Math.floor((W - 20 - MX - 30) / n));
      const x0 = MX + 30, nodes = [], labels = [];
      labels.push({ id: "tt", x: MX, y: 22, text: title, cls: "title", anchor: "start" });
      for (let j = 0; j < n; j++) labels.push({ id: "mh" + j, x: x0 + cw * j + cw / 2, y: 52, text: String(j), cls: "strong", anchor: "middle" });
      for (let i = 0; i < n; i++) {
        const y = 80 + i * 31;
        labels.push({ id: "mr" + i, x: MX + 12, y, text: String(i), cls: "strong", anchor: "middle" });
        for (let j = 0; j < n; j++) nodes.push({ id: `m${i}_${j}`, label: M[i][j], shape: "box", x: x0 + cw * j + cw / 2, y, w: cw - 6, h: 25, state: st(i, j) });
      }
      if (note) labels.push({ id: "mn", x: MX, y: 80 + n * 31 + 6, text: note, anchor: "start" });
      return { nodes, labels };
    }

    // ---------- Dijkstra（相鄰矩陣版） ----------
    function runDij() {
      player.setCode(CODE.dij);
      const r = new Recorder();
      const s = src;
      const dist = cost[s].slice(), pred = dist.map((d, i) => (i !== s && d < INF ? s : -1)), found = new Array(n).fill(false);
      found[s] = true;
      const rows = [];
      const order = [s];
      const treeEs = () => { const es = {}; for (let v = 0; v < n; v++) if (pred[v] >= 0) es[arcKeys(pred[v], v)] = "visited"; return es; };
      const subs = () => dist.map((d) => "d=" + fmt(d));
      const predRow = (hl) => ({ vals: pred.map((p) => (p < 0 ? "−1" : String(p))), st: pred.map((p, v) => (hl && hl[v]) || (p < 0 ? "muted" : "default")) });
      const Sset = () => "S = {" + order.join(",") + "}";
      const vsBase = () => { const vs = {}; for (let v = 0; v < n; v++) vs[v] = found[v] ? "found" : "default"; return vs; };

      rows.push({ tag: "初始", u: s, vals: dist.map(fmt), st: dist.map((d, v) => (v === s ? "found" : "default")) });
      const direct = [];
      for (let v = 0; v < n; v++) if (v !== s && dist[v] < INF) direct.push(`${v}:${dist[v]}`);
      r.push(frame(`初始化：dist[i] = cost[${s}][i]，也就是<b>只能從 ${s} 直接走一條邊</b>${direct.length ? `（${direct.join("、")}）` : `（${s} 沒有出邊）`}，沒有邊的是 ∞；起點 ${s} 先放進 S，pred 記下「直接從 ${s} 來」。表的第一列就是考卷上「初始」那一列。`,
        LD.init, { vs: vsBase(), sub: subs(), es: treeEs(), table: dijTable(rows, predRow(), Sset()), l1: `n = ${n}：之後最多 ${n - 1} 回合，每回合掃一次 n 格找最小、再掃 u 那一列 n 格`, l2: "相鄰矩陣版：O(n²)" }));

      for (let it = 1; it <= n - 1; it++) {
        let u = -1;
        for (let w = 0; w < n; w++) if (!found[w] && dist[w] < INF && (u === -1 || dist[w] < dist[u])) u = w;
        if (u === -1) {
          const rest = [];
          for (let w = 0; w < n; w++) if (!found[w]) rest.push(w);
          r.push(frame(`${iconHTML("alert")} S 外剩下的 ${rest.join("、")} 的 dist 都是 ∞：從 ${s} <b>走不到</b>它們，choose() 回傳 −1，迴圈提前結束。它們的 dist 保持 ∞、pred 保持 −1。`,
            LD.brk, { vs: Object.assign(vsBase(), Object.fromEntries(rest.map((w) => [w, "muted"]))), sub: subs(), es: treeEs(), table: dijTable(rows, predRow(), Sset()), l1: "走不到的頂點不會進 S", l2: `已確定 ${order.length} / ${n} 個頂點` }));
          break;
        }
        const cands = [];
        for (let w = 0; w < n; w++) if (!found[w] && dist[w] < INF) cands.push(`dist[${w}] = ${dist[w]}`);
        const tie = cands.filter((c) => c.endsWith("= " + dist[u])).length > 1;
        found[u] = true; order.push(u);
        const st = dist.map((d, v) => (v === u ? "found" : found[v] ? "muted" : "default"));
        rows.push({ tag: String(it), u, vals: dist.map((d, v) => (found[v] && v !== u ? "—" : fmt(d))), st });
        const vs = vsBase(); vs[u] = "active";
        const candSt = {};
        for (let w = 0; w < n; w++) if (!found[w] && dist[w] < INF) candSt[w] = "compare";
        r.push(frame(`第 ${it} 回合選點：S 外的候選有 ${cands.join("、")}，最小的是 <b>${u}</b>${tie ? "（同分時取編號小的）" : ""}。邊權非負，繞到別的 S 外頂點再回來不會更短，所以 <b>dist[${u}] = ${dist[u]} 已是最短距離</b>，${u} 加入 S，之後這一行都是「—」。`,
          LD.choose, { vs: Object.assign(vs, candSt, { [u]: "active" }), sub: subs(), es: treeEs(), table: dijTable(rows, predRow(), Sset()), l1: `第 ${it} 回合：選出 ${u}`, l2: `選點順序 ${order.join(", ")}` }));

        const ups = [], keeps = [], hl = {};
        for (let w = 0; w < n; w++) {
          if (w === u || cost[u][w] === INF) continue;
          if (found[w]) { keeps.push(`${w} 已在 S，不看`); continue; }
          const nd = dist[u] + cost[u][w];
          if (nd < dist[w]) {
            ups.push(`dist[${w}]：${fmt(dist[w])} → ${plus(dist[u], cost[u][w])} = <b>${nd}</b>`);
            dist[w] = nd; pred[w] = u; hl[w] = "new";
            rows[rows.length - 1].vals[w] = String(nd); rows[rows.length - 1].st[w] = "new";
          } else keeps.push(`到 ${w}：${plus(dist[u], cost[u][w])} = ${nd} ≥ ${fmt(dist[w])}，不更新`);
        }
        const es2 = treeEs();
        for (let w = 0; w < n; w++) {
          if (w === u || cost[u][w] === INF) continue;
          const k = arcKeys(u, w);
          es2[k] = hl[w] ? "new" : found[w] ? (es2[k] || "muted") : "compare";
        }
        r.push(frame(`用 ${u} relax：掃 cost[${u}][·] 這一列，看「先到 ${u} 再走一步」會不會比較短。${ups.length ? ups.join("、") + "（pred 一起改成 " + u + "）" : `${u} ${cost[u].some((c, w) => w !== u && c < INF) ? "的出邊都沒有讓 dist 變小" : "沒有出邊"}`}${keeps.length ? "；" + keeps.join("、") : ""}。`,
          ups.length ? LD.relax : LD.scan, { vs: Object.assign(vsBase(), { [u]: "active" }), sub: subs(), es: es2, table: dijTable(rows, predRow(hl), Sset()), l1: `第 ${it} 回合結束：表上第 ${it} 列`, l2: `選點順序 ${order.join(", ")}` }));
      }
      // 總結
      const vs = {};
      for (let v = 0; v < n; v++) vs[v] = dist[v] === INF ? "muted" : "found";
      let warn = "";
      if (hasNeg()) {
        const bf = bellman(s);
        if (bf === null) warn = ` ${iconHTML("alert")} 圖上有<b>從起點走得到的負環</b>，最短路徑根本不存在，Dijkstra 的答案沒有意義；要用 Bellman-Ford 偵測負環。`;
        else {
          const bad = [];
          for (let v = 0; v < n; v++) if (bf[v] !== dist[v]) bad.push(`dist[${v}] 應為 ${fmt(bf[v])}（算成 ${fmt(dist[v])}）`);
          warn = bad.length ? ` ${iconHTML("alert")} 圖上有負邊，Dijkstra <b>算錯了</b>：${bad.join("、")}（Bellman-Ford 驗算）。原因是較晚才發現的更短路徑，改不到已進 S 的頂點。`
            : " 這張圖雖然有負邊，這次剛好沒算錯（Bellman-Ford 驗算一致），但 Dijkstra 不保證正確。";
        }
      }
      r.push(frame(`完成：選點順序 <b>${order.join(", ")}</b>，也是 dist 由小到大的順序。dist = [${dist.map(fmt).join(", ")}]；青色是 pred 指出的最短路徑樹。在輸入框填終點按「還原路徑」，或直接點左邊的頂點，看怎麼沿 pred[] 倒推。${warn}`,
        null, { vs, sub: subs(), es: treeEs(), table: dijTable(rows, predRow(), Sset()), l1: "dist = [" + dist.map(fmt).join(", ") + "]", l2: "pred = [" + pred.join(", ") + "]" }));
      last = { mode: "dij", s, dist: dist.slice(), pred: pred.slice(), rows: rows.map((x) => ({ tag: x.tag, u: x.u, vals: x.vals.slice(), st: x.st.slice() })), order: order.slice() };
      return r.frames;
    }

    function bellman(s) {
      const d = new Array(n).fill(INF); d[s] = 0;
      const all = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && cost[i][j] < INF) all.push([i, j, cost[i][j]]);
      for (let r = 1; r < n; r++) all.forEach(([a, b, w]) => { if (d[a] < INF && d[a] + w < d[b]) d[b] = d[a] + w; });
      for (const [a, b, w] of all) if (d[a] < INF && d[a] + w < d[b]) return null;
      return d;
    }

    // ---------- Floyd ----------
    function runFloyd() {
      player.setCode(CODE.fw);
      const r = new Recorder();
      const a = cost.map((row) => row.slice());
      const p = a.map((row, i) => row.map((c, j) => (i !== j && c < INF ? i : -1)));
      const M = () => a.map((row) => row.map(fmt));
      const vs0 = () => ({});
      r.push(frame(`初始化 ${Ak(-1)} = cost：中間<b>不准經過任何頂點</b>，只能直接走一條邊，所以就是相鄰矩陣（對角線 0、沒有邊是 ∞）。接下來第 k 輪允許多經過頂點 k，共 ${n} 輪。`,
        LF.init, { vs: vs0(), es: {}, table: matTable(`${Ak(-1)} = cost（只走直接邊）`, M(), (i, j) => (a[i][j] === INF ? "muted" : "default")), l1: `${Ak("k")}[i][j] = min( ${Ak("k-1")}[i][j], ${Ak("k-1")}[i][k] + ${Ak("k-1")}[k][j] )`, l2: `n = ${n}：${n} 輪 × ${n * n} 格 = ${n * n * n} 次比較，Θ(n³)` }));
      for (let k = 0; k < n; k++) {
        const es = {};
        arcs.forEach((x) => { if (x.u === k || x.v === k) es[x.u + ">" + x.v] = "compare"; });
        const rowF = [], colF = [];
        for (let j = 0; j < n; j++) if (j !== k && a[k][j] < INF) rowF.push(j);
        for (let i = 0; i < n; i++) if (i !== k && a[i][k] < INF) colF.push(i);
        r.push(frame(`第 ${k} 輪：允許經過頂點 <b>${k}</b>。藍色的第 ${k} 列（${k} 出發）和第 ${k} 行（走到 ${k}）是這輪相加的材料，它們和對角線<b>這輪不會變</b>。第 ${k} 行有限的是 ${colF.length ? colF.join("、") : "（沒有）"}，第 ${k} 列有限的是 ${rowF.length ? rowF.join("、") : "（沒有）"}，只有這些組合可能變小${colF.length * rowF.length ? `，最多 ${colF.length} × ${rowF.length} = ${colF.length * rowF.length} 格` : "，這輪一定沒有更新"}。`,
          LF.k, { vs: { [k]: "active" }, es, table: matTable(`算 ${Ak(k)}：用 ${k} 當中繼點`, M(), (i, j) => (i === k || j === k ? "compare" : a[i][j] === INF ? "muted" : "default")), l1: `${Ak(k)}[i][j] = min( ${Ak(k - 1)}[i][j], ${Ak(k - 1)}[i][${k}] + ${Ak(k - 1)}[${k}][j] )`, l2: `第 ${k + 1} / ${n} 輪` }));
        const ups = [], changed = new Set();
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          if (a[i][k] < INF && a[k][j] < INF && a[i][k] + a[k][j] < a[i][j]) {
            ups.push(`[${i}][${j}]：${fmt(a[i][j])} → ${plus(a[i][k], a[k][j])} = ${a[i][k] + a[k][j]}`);
            a[i][j] = a[i][k] + a[k][j]; p[i][j] = p[k][j]; changed.add(i + "," + j);
          }
        }
        r.push(frame(ups.length ? `${Ak(k)} 完成，經過 ${k} 變短的格子（紫色）：${ups.join("、")}。${ups.length > 1 ? "每格都是「" + "i → " + k + " → j」兩段相加。" : ""}` : `${Ak(k)} 完成：沒有任何一格因為經過 ${k} 而變短，${Ak(k)} = ${Ak(k - 1)}。`,
          ups.length ? LF.upd : LF.cmp, { vs: { [k]: "active" }, es, table: matTable(`${Ak(k)}：中繼點只用 0～${k}`, M(), (i, j) => (changed.has(i + "," + j) ? "new" : i === k || j === k ? "compare" : a[i][j] === INF ? "muted" : "default")), l1: ups.length ? `本輪更新 ${ups.length} 格` : "本輪沒有更新", l2: `第 ${k + 1} / ${n} 輪` }));
      }
      const neg = [];
      for (let i = 0; i < n; i++) if (a[i][i] < 0) neg.push(i);
      const vs = {};
      neg.forEach((i) => (vs[i] = "removed"));
      r.push(frame(neg.length ? `${iconHTML("alert")} ${Ak(n - 1)} 的對角線出現負數（${neg.map((i) => `[${i}][${i}] = ${a[i][i]}`).join("、")}）：${neg.join("、")} 在<b>負環</b>上，從自己繞一圈回來是負的，這些格子相關的最短路徑不存在。Floyd 可以有負邊，但不能有負環。`
        : `${Ak(n - 1)} 允許經過所有頂點，就是所有點對的最短距離。按「還原路徑」或點左邊的頂點，看怎麼用 p[${src}][·]（j 的前一站）從終點倒推回起點 ${src}。`,
        null, { vs, es: {}, table: matTable(`${Ak(n - 1)}：所有點對最短距離`, M(), (i, j) => (i === j && a[i][j] < 0 ? "removed" : a[i][j] === INF ? "muted" : "found")), l1: neg.length ? "有負環" : "沒有負環（對角線都是 0）", l2: `共 ${n} 輪、${n * n * n} 次比較` }));
      last = { mode: "fw", a: a.map((x) => x.slice()), p: p.map((x) => x.slice()), neg: neg.length > 0 };
      return r.frames;
    }

    // ---------- 還原路徑 ----------
    function runPath(t) {
      const r = new Recorder();
      if (last.mode === "dij") {
        player.setCode(CODE.path);
        const { s, dist, pred, rows } = last;
        const tbl = (hl) => dijTable(rows, { vals: pred.map((q) => (q < 0 ? "−1" : String(q))), st: pred.map((q, v) => (hl[v] || (q < 0 ? "muted" : "default"))) }, "S = {" + last.order.join(",") + "}");
        const subs = dist.map((d) => "d=" + fmt(d));
        if (t === s) {
          r.push(frame(`終點 ${t} 就是起點：printPath 碰到 t == s 直接印出 ${s}，路徑只有一個頂點，長度 0。`, LP.base, { vs: { [s]: "found" }, sub: subs, es: {}, table: tbl({}), l1: `路徑：${s}`, l2: "長度 0" }));
          return r.frames;
        }
        if (pred[t] === -1) {
          r.push(frame(`${iconHTML("alert")} pred[${t}] = −1 而且 ${t} 不是起點：dist[${t}] = ∞，從 ${s} <b>到不了</b> ${t}，沒有路徑可以還原。`, LP.none, { vs: { [t]: "removed", [s]: "found" }, sub: subs, es: {}, table: tbl({ [t]: "removed" }), l1: "到不了", l2: `dist[${t}] = ∞` }));
          return r.frames;
        }
        const chain = [t];
        while (chain[chain.length - 1] !== s) chain.push(pred[chain[chain.length - 1]]);
        const es = {}, vs = { [t]: "active" }, hl = {};
        r.push(frame(`從<b>終點 ${t}</b> 開始倒推：pred[v] 是「v 在最短路徑上的前一站」，所以只能從終點往回找，不能從起點往前找。`, LP.rec, { vs: Object.assign({}, vs), sub: subs, es: {}, table: tbl({ [t]: "compare" }), l1: `倒推：${t}`, l2: `dist[${t}] = ${dist[t]}` }));
        for (let i = 0; i + 1 < chain.length; i++) {
          const x = chain[i], y = chain[i + 1];
          es[arcKeys(y, x)] = "found"; vs[x] = "found"; vs[y] = "active"; hl[x] = "found"; hl[y] = "compare";
          r.push(frame(`pred[${x}] = ${y}：最後一步是 ${y} → ${x}（邊權 ${cost[y][x]}，dist[${y}] + ${cost[y][x]} = ${dist[y] + cost[y][x]} = dist[${x}]，是 tight 邊）。${y === s ? `${y} 就是起點，倒推結束。` : `接著看 pred[${y}]。`}`, LP.rec,
            { vs: Object.assign({}, vs), sub: subs, es: Object.assign({}, es), table: tbl(Object.assign({}, hl)), l1: "倒推：" + chain.slice(0, i + 2).join(" ← "), l2: `dist[${t}] = ${dist[t]}` }));
        }
        vs[s] = "found"; hl[s] = "found";
        const fwd = chain.slice().reverse();
        const ws = [];
        for (let i = 0; i + 1 < fwd.length; i++) ws.push(cost[fwd[i]][fwd[i + 1]]);
        r.push(frame(`遞迴回來時依序印出，順序就反過來了：<b>${fwd.join(" → ")}</b>，共 ${fwd.length - 1} 條邊，長度 ${ws.map((w) => (w < 0 ? "(" + w + ")" : w)).join(" + ")} = ${dist[t]}，和 dist[${t}] 一致。`, LP.out,
          { vs, sub: subs, es, table: tbl(hl), l1: "路徑：" + fwd.join(" → "), l2: `長度 ${dist[t]}，${fwd.length - 1} 條邊` }));
        return r.frames;
      }
      // Floyd：用 p[s][·]
      player.setCode(CODE.pathFW);
      const { a, p } = last, s = src;
      const P = p.map((row) => row.map((q) => (q < 0 ? "−1" : String(q))));
      const tbl = (cells) => matTable(`p[i][j]：i 到 j 的路徑上 j 的前一站`, P, (i, j) => cells[i + "," + j] || (i === s ? "default" : "muted"), `看第 ${s} 列（起點 ${s}）`);
      if (t === s) {
        r.push(frame(`終點 ${t} 就是起點：printPathFW 碰到 i == j 直接印出 ${s}，長度 ${a[s][s]}。`, LQ.base, { vs: { [s]: "found" }, es: {}, table: tbl({}), l1: `路徑：${s}`, l2: `長度 ${a[s][s]}` }));
        return r.frames;
      }
      if (last.neg) {
        r.push(frame(`${iconHTML("alert")} 圖上有負環，最短路徑不一定存在，p 矩陣倒推可能繞不出來，這裡不還原。`, null, { vs: {}, es: {}, table: tbl({}), l1: "有負環", l2: "" }));
        return r.frames;
      }
      if (p[s][t] === -1) {
        r.push(frame(`${iconHTML("alert")} p[${s}][${t}] = −1：A[${s}][${t}] = ∞，從 ${s} <b>到不了</b> ${t}。`, LQ.none, { vs: { [t]: "removed", [s]: "found" }, es: {}, table: tbl({ [s + "," + t]: "removed" }), l1: "到不了", l2: `A[${s}][${t}] = ∞` }));
        return r.frames;
      }
      const chain = [t];
      while (chain[chain.length - 1] !== s) chain.push(p[s][chain[chain.length - 1]]);
      const es = {}, vs = { [t]: "active" }, cells = {};
      r.push(frame(`從終點 ${t} 倒推：p[${s}][j] 記的是「${s} 到 j 的最短路徑上，j 的前一站」，只看第 ${s} 列就夠了。`, LQ.rec, { vs: Object.assign({}, vs), es: {}, table: tbl({ [s + "," + t]: "compare" }), l1: `倒推：${t}`, l2: `A[${s}][${t}] = ${a[s][t]}` }));
      for (let i = 0; i + 1 < chain.length; i++) {
        const x = chain[i], y = chain[i + 1];
        es[arcKeys(y, x)] = "found"; vs[x] = "found"; vs[y] = "active"; cells[s + "," + x] = "found";
        if (y !== s) cells[s + "," + y] = "compare";
        r.push(frame(`p[${s}][${x}] = ${y}：${x} 的前一站是 ${y}。${y === s ? "到起點了，倒推結束。" : `接著看 p[${s}][${y}]。`}`, LQ.rec,
          { vs: Object.assign({}, vs), es: Object.assign({}, es), table: tbl(Object.assign({}, cells)), l1: "倒推：" + chain.slice(0, i + 2).join(" ← "), l2: `A[${s}][${t}] = ${a[s][t]}` }));
      }
      vs[s] = "found";
      const fwd = chain.slice().reverse();
      r.push(frame(`反過來就是 <b>${fwd.join(" → ")}</b>，共 ${fwd.length - 1} 條邊，長度 ${a[s][t]}（= A[${s}][${t}]）。`, LQ.out, { vs, es, table: tbl(cells), l1: "路徑：" + fwd.join(" → "), l2: `長度 ${a[s][t]}，${fwd.length - 1} 條邊` }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 0>1:4 1-2:3", value: PRESET.demo.text, width: 250 });
    const inS = ui.input(player, { placeholder: "起點", value: "0", width: 52 });
    const inT = ui.input(player, { placeholder: "終點", value: "5", width: 52 });
    inS.title = "起點"; inT.title = "還原路徑的終點";
    let lastText = null, lastPos = null;
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const showErr = (msg, el) => {
      if (el) flash(el);
      n = 0; arcs = []; pos = []; last = null;
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    };
    function setup(preset) {
      if (preset) { inE.value = preset.text; inS.value = String(preset.s); inT.value = String(preset.t); }
      const g = parse(inE.value);
      if (typeof g === "string") return showErr(g, inE);
      const sv = inS.value.trim();
      if (!/^\d+$/.test(sv) || +sv >= g.n) return showErr(`起點請輸入 0～${g.n - 1} 之間的頂點編號。`, inS);
      const same = inE.value === lastText;
      n = g.n; arcs = g.list; src = +sv;
      const pp = preset ? preset.pos : same ? lastPos : null;
      pos = pp && pp.length >= n ? pp : ellipse(n);
      if (preset) ringAt = preset.ringAt || null; else if (!same) ringAt = null;
      lastText = inE.value; lastPos = pos;
      buildCost();
      return true;
    }
    function go(m, preset, auto) {
      mode = m || (preset && preset.mode) || mode;
      if (!setup(preset)) return null;
      const fr = mode === "dij" ? runDij() : runFloyd();
      player.load(fr, { autoplay: auto !== false });
      return fr;
    }
    function path(tv) {
      if (tv != null) inT.value = String(tv);
      // 輸入改過或還沒跑過，先依目前模式重算（不播放），再還原
      if (!last || inE.value !== lastText || +inS.value.trim() !== src || (last.mode === "dij") !== (mode === "dij")) {
        if (!setup(null)) return;
        if (mode === "dij") runDij(); else runFloyd();
      }
      const tt = inT.value.trim();
      if (!/^\d+$/.test(tt) || +tt >= n) {
        flash(inT);
        const lf = player.frames[player.frames.length - 1] || { nodes: [], edges: [], labels: [] };
        player.load([Object.assign({}, lf, { caption: `${iconHTML("alert")} 終點請輸入 0～${n - 1} 之間的頂點編號。`, line: null })], { autoplay: false });
        return;
      }
      player.load(runPath(+tt), { autoplay: true });
    }
    ui.button(player, "Dijkstra", () => go("dij"));
    ui.button(player, "Floyd", () => go("fw"));
    ui.button(player, "還原路徑", () => path());
    ui.button(player, "範例圖", () => go(mode, PRESET.demo), "ghost");
    ui.button(player, "Floyd 範例", () => go("fw", PRESET.floyd), "ghost");
    ui.button(player, "有負邊", () => go("dij", PRESET.neg), "ghost");
    ui.button(player, "到不了", () => go(mode, PRESET.unreach), "ghost");
    [inE, inS].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    inT.addEventListener("keydown", (e) => e.key === "Enter" && path());

    // 點左側圖上的頂點：當成終點還原路徑
    player.svg.addEventListener("click", (e) => {
      const g = e.target.closest && e.target.closest(".vnode");
      if (!g || !n) return;
      const id = Object.keys(player.els.node).find((k) => player.els.node[k] === g);
      const m = id && /^v(\d+)$/.exec(id);
      if (m) path(+m[1]);
    });

    const demo = go("dij", PRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：範例圖從 0 跑相鄰矩陣版 Dijkstra，右側的表一回合長一列（和考卷作答格式一樣），下方是 pred[]。按「Floyd」看同一張圖的 A<sup>k</sup> 矩陣逐輪變化；跑完之後按「還原路徑」或直接點左邊的頂點，看怎麼從終點倒推出路徑。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const G1 = [[0, 1, 7], [0, 2, 2], [2, 1, 3], [1, 3, 2], [2, 3, 8], [2, 4, 6], [4, 3, 1], [3, 5, 3], [4, 5, 7], [5, 1, 1]].map(([u, v, w]) => ({ u, v, w }));
  const G1D = [0, 5, 2, 7, 8, 10], G1P = [-1, 2, 0, 1, 2, 3];

  // 圖 1：範例圖與最短路徑樹
  figure("sp-example", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const P = (ox) => G1POS.map(([x, y]) => [ox + x, y + 8]);
    merge(out, drawGraph("a", P(10), G1, {}));
    const tree = new Set(G1P.map((p, v) => (p >= 0 ? p + ">" + v : "")).filter(Boolean));
    merge(out, drawGraph("b", P(375), G1, {
      vs: (v) => (v === 0 ? "compare" : "found"), ring: (v) => "dist " + G1D[v], ringR: 38, ringAt: { 3: [-40, 0], 5: [0, -34] },
      es: (k) => (tree.has(k) ? "visited" : "muted"),
    }));
    out.labels.push({ id: "ta", x: 170, y: 18, text: "(a) 範例圖（10 條有向邊）", cls: "strong" });
    out.labels.push({ id: "tb", x: 545, y: 18, text: "(b) 從 0 出發的最短路徑樹", cls: "strong" });
    return { width: 700, height: 345, ...out };
  });

  // 圖 2：選演算法的判斷流程
  figure("sp-choose", () => {
    const nodes = [], edges = [], labels = [];
    const Q = [["q1", "要所有點對？", "Floyd　Θ(n³)"], ["q2", "邊都沒權重（或等權）？", "BFS　O(n + e)"],
      ["q3", "圖沒有環（DAG）？", "拓撲順序 relax　O(n + e)"], ["q4", "邊權都 ≥ 0？", "Dijkstra　O(n²) 或 O((n+e) log n)"]];
    Q.forEach(([id, q, a], i) => {
      const y = 34 + i * 66;
      nodes.push({ id, label: q, shape: "box", x: 130, y, w: 230, h: 38, state: "compare" });
      nodes.push({ id: id + "a", label: a, shape: "box", x: 488, y, w: 330, h: 38, state: "found" });
      edges.push({ from: id, to: id + "a", directed: true });
      labels.push({ id: id + "y", x: 284, y: y - 12, text: "是", anchor: "middle" });
      if (i < Q.length - 1) {
        edges.push({ from: id, to: Q[i + 1][0], directed: true });
        labels.push({ id: id + "n", x: 146, y: y + 33, text: "否", anchor: "start" });
      }
    });
    nodes.push({ id: "bf", label: "Bellman-Ford　O(ne)", shape: "box", x: 130, y: 34 + 4 * 66, w: 230, h: 38, state: "found" });
    edges.push({ from: "q4", to: "bf", directed: true });
    labels.push({ id: "q4n", x: 146, y: 34 + 3 * 66 + 33, text: "否（有負邊）", anchor: "start" });
    return { width: 680, height: 320, nodes, edges, labels };
  });

  // 圖 3：Floyd 第 k 輪的比較
  figure("sp-floyd-idea", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push({ id: "i", label: "i", x: 50, y: 175, r: 20 }, { id: "k", label: "k", x: 205, y: 60, r: 20, state: "active" }, { id: "j", label: "j", x: 360, y: 175, r: 20 });
    edges.push({ from: "i", to: "k", directed: true, state: "compare" }, { from: "k", to: "j", directed: true, state: "compare" }, { from: "i", to: "j", directed: true, state: "muted", dashed: true });
    labels.push({ id: "l1", x: 92, y: 100, text: "A[i][k]", anchor: "middle" }, { id: "l2", x: 318, y: 100, text: "A[k][j]", anchor: "middle" }, { id: "l3", x: 205, y: 196, text: "A[i][j]（不經過 k）", anchor: "middle" });
    labels.push({ id: "f", x: 210, y: 232, text: "A[i][j] ← min( A[i][j], A[i][k] + A[k][j] )", cls: "strong", anchor: "middle" });
    // 右邊：矩陣示意（k = 1）
    const x0 = 470, y0 = 70, c = 36, K = 1;
    for (let r = 0; r < 4; r++) {
      labels.push({ id: "rh" + r, x: x0 - 26, y: y0 + r * c, text: r === K ? "k" : "", cls: "strong", anchor: "middle" });
      labels.push({ id: "ch" + r, x: x0 + r * c, y: y0 - 30, text: r === K ? "k" : "", cls: "strong", anchor: "middle" });
      for (let q = 0; q < 4; q++) {
        const st = r === 3 && q === 2 ? "active" : r === K || q === K ? "compare" : r === q ? "muted" : "default";
        nodes.push({ id: `m${r}${q}`, label: r === 3 && q === 2 ? "?" : "", shape: "box", x: x0 + q * c, y: y0 + r * c, w: c - 4, h: c - 4, state: st });
      }
    }
    labels.push({ id: "mt", x: x0 + 1.5 * c, y: y0 + 4 * c, text: "藍：第 k 列、第 k 行不變", anchor: "middle" });
    labels.push({ id: "mt2", x: x0 + 1.5 * c, y: y0 + 4 * c + 24, text: "橘格 = 同列藍 + 同行藍", anchor: "middle" });
    return { width: 680, height: 260, nodes, edges, labels };
  });

  // 圖 4：遞移閉包
  figure("sp-closure", () => {
    const P = [[50, 130], [180, 130], [310, 55], [310, 205], [450, 205]];
    const E = [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]].map(([u, v]) => ({ u, v, w: "" }));
    const cyc = new Set(["1>2", "2>3", "3>1"]);
    const out = drawGraph("c", P, E, { vs: (v) => ([1, 2, 3].includes(v) ? "active" : "default"), es: (k) => (cyc.has(k) ? "active" : "default") });
    out.labels = out.labels.filter((l) => l.text !== "");
    out.labels.push({ id: "d1", x: 520, y: 70, text: "A⁺ 對角線：0 1 1 1 0", cls: "strong", anchor: "start" });
    out.labels.push({ id: "d2", x: 520, y: 105, text: "A* 對角線：1 1 1 1 1", cls: "strong", anchor: "start" });
    out.labels.push({ id: "d3", x: 520, y: 150, text: "環上的 1、2、3", anchor: "start" });
    out.labels.push({ id: "d4", x: 520, y: 172, text: "能繞回自己", anchor: "start" });
    return { width: 700, height: 250, ...out };
  });

  // 圖 5：DAG 依拓撲順序
  figure("sp-dag", () => {
    const P = [];
    [[0, 60, 140], [2, 190, 60], [1, 320, 140], [3, 450, 60], [4, 580, 140]].forEach(([v, x, y]) => (P[v] = [x, y]));
    const E = [[0, 1, 4], [0, 2, 2], [2, 1, -3], [1, 3, 2], [2, 3, 6], [3, 4, 1], [1, 4, 7]].map(([u, v, w]) => ({ u, v, w }));
    const D = [0, -1, 2, 1, 2], tree = new Set(["0>2", "2>1", "1>3", "3>4"]);
    const out = drawGraph("d", P, E, { vs: (v) => (v === 0 ? "compare" : "found"), sub: (v) => "dist " + D[v], es: (k) => (tree.has(k) ? "visited" : k === "2>1" ? "active" : "default") });
    out.labels.push({ id: "o", x: 320, y: 205, text: "拓撲順序：0 → 2 → 1 → 3 → 4（由左到右各處理一次）", anchor: "middle" });
    return { width: 640, height: 220, ...out };
  });
})();
