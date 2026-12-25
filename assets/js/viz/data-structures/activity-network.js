/* =====================================================================
   Activity Networks（活動網路 AOV / AOE）主題的視覺化
   - an-lab : 輸入有向邊（u>v 或 u>v:時間），切換
              AOV：逐步 Kahn（in-degree 陣列、queue 或 stack、輸出順序），偵測環
              AOE：先求拓撲順序，前向算 ee、後向算 le，再列出每個活動的 e、l、slack，
                   高亮關鍵活動與關鍵路徑
   - 靜態圖：an-aov-aoe、an-queue-stack、an-aoe-example、an-slack-trap
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/data-structures/activity-network.c 原封不動取出
  const CODE = {
    topo: [
      "int topoSort(int order[], int useStack) {",
      "  int indeg[MAXV], box[MAXV], front = 0, top = 0, cnt = 0;",
      "  for (int v = 0; v < n; v++) indeg[v] = g[v].count;",
      "  for (int v = 0; v < n; v++)",
      "    if (indeg[v] == 0) box[top++] = v;    /* 沒有前置工作，可以先做 */",
      "  while (front < top) {                   /* stack 版 front 一直是 0 */",
      "    int u = useStack ? box[--top] : box[front++];",
      "    order[cnt++] = u;                     /* 輸出 u，等於把 u 和它的出邊刪掉 */",
      "    for (Node *p = g[u].link; p; p = p->link)",
      "      if (--indeg[p->vertex] == 0)        /* 最後一個前置工作也做完了 */",
      "        box[top++] = p->vertex;",
      "  }",
      "  return cnt == n;                        /* 不到 n 個：剩下的頂點卡在環上 */",
      "}"
    ],
    aoe: [
      "int criticalPath(int order[]) {",
      "  if (!topoSort(order, 0)) return -1;     /* 有環：不是合法的 AOE network */",
      "  for (int v = 0; v < n; v++) ee[v] = 0;",
      "  for (int i = 0; i < n; i++) {           /* 前向：照拓撲順序，取最大 */",
      "    int u = order[i];",
      "    for (Node *p = g[u].link; p; p = p->link)",
      "      if (ee[u] + p->dur > ee[p->vertex]) ee[p->vertex] = ee[u] + p->dur;",
      "  }",
      "  int finish = 0;",
      "  for (int v = 0; v < n; v++)",
      "    if (ee[v] > finish) finish = ee[v];   /* 最晚的事件 = 專案完成 */",
      "  for (int v = 0; v < n; v++) le[v] = finish;",
      "  for (int i = n - 1; i >= 0; i--) {      /* 後向：照拓撲順序反過來，取最小 */",
      "    int u = order[i];",
      "    for (Node *p = g[u].link; p; p = p->link)",
      "      if (le[p->vertex] - p->dur < le[u]) le[u] = le[p->vertex] - p->dur;",
      "  }",
      "  return finish;",
      "}",
      "",
      "void listActivities(void) {",
      "  int k = 0;",
      "  for (int u = 0; u < n; u++)",
      "    for (Node *p = g[u].link; p; p = p->link) {",
      "      int e = ee[u];                      /* 最早開始：起點事件一發生就能開始 */",
      "      int l = le[p->vertex] - p->dur;     /* 最晚開始：不拖到終點事件的最晚時間 */",
      "      printf(\"  a%-2d <%d,%d> dur=%d e=%d l=%d slack=%d%s\\n\", ++k, u, p->vertex,",
      "             p->dur, e, l, l - e, l == e ? \"  critical\" : \"\");",
      "    }",
      "}"
    ],
  };
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const LT = (() => {
    const ln = lnOf(CODE.topo);
    return {
      init: [ln("indeg[v] = g[v].count;")],
      zero: [ln("if (indeg[v] == 0) box[top++] = v;")],
      pop: [ln("int u = useStack ?"), ln("order[cnt++] = u;")],
      dec: [ln("for (Node *p = g[u].link; p; p = p->link)"), ln("if (--indeg[p->vertex] == 0)"), ln("box[top++] = p->vertex;")],
      end: [ln("return cnt == n;")],
    };
  })();
  const LA = (() => {
    const ln = lnOf(CODE.aoe);
    return {
      topo: [ln("if (!topoSort(order, 0)) return -1;")],
      init: [ln("ee[v] = 0;")],
      fwd: [ln("for (int i = 0; i < n; i++) {"), ln("if (ee[u] + p->dur > ee[p->vertex])")],
      finish: [ln("if (ee[v] > finish) finish = ee[v];"), ln("le[v] = finish;")],
      bwd: [ln("for (int i = n - 1; i >= 0; i--) {"), ln("if (le[p->vertex] - p->dur < le[u])")],
      ret: [ln("return finish;")],
      act: [ln("int e = ee[u];"), ln("int l = le[p->vertex] - p->dur;")],
      out: [ln("printf(")],
    };
  })();

  const W = 880, MAXV = 10, MAXE = 14;
  const PRESET = {
    aov: { text: "3>0 3>1 5>1 5>2 0>4 1>4 1>6 2>6", mode: "aov",
      pos: [[175, 90], [175, 190], [175, 290], [50, 140], [300, 120], [50, 240], [300, 260]] },
    cycle: { text: "0>1 1>2 2>3 3>1 0>4 4>3", mode: "aov",
      pos: [[50, 190], [190, 90], [330, 140], [300, 290], [140, 290]] },
    aoe: { text: "0>1:3 0>2:5 0>3:2 1>4:6 2>4:3 2>5:4 3>5:5 4>6:4 4>7:5 5>6:2 5>7:6 6>7:3", mode: "aoe",
      pos: [[45, 190], [140, 80], [140, 190], [140, 300], [250, 80], [250, 290], [340, 140], [425, 280]] },
    two: { text: "0>1:4 0>2:3 1>3:2 2>3:3 1>4:5 3>4:2 3>5:2 4>6:3 5>6:4", mode: "aoe",
      pos: [[45, 190], [140, 90], [140, 290], [235, 190], [330, 90], [330, 290], [420, 190]] },
  };
  const ek = (u, v) => u + ">" + v;

  // 邊上的文字放在中點旁（往法線方向偏移）
  function midLabel(id, p, q, text, cls, off) {
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    let nx = -(q[1] - p[1]), ny = q[0] - p[0];
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
    const d = off || 12;
    return { id, x: mx + nx * d, y: my + ny * d, text, cls: cls || "", anchor: "middle" };
  }

  // 自動排版：DAG 依最長路徑分層由左往右；有環時排成橢圓
  function autoLayout(n, es) {
    const indeg = new Array(n).fill(0), adj = Array.from({ length: n }, () => []);
    es.forEach((e) => { adj[e.u].push(e.v); indeg[e.v]++; });
    const layer = new Array(n).fill(0), q = [];
    for (let v = 0; v < n; v++) if (!indeg[v]) q.push(v);
    let cnt = 0;
    while (q.length) {
      const u = q.shift(); cnt++;
      adj[u].forEach((v) => { layer[v] = Math.max(layer[v], layer[u] + 1); if (--indeg[v] === 0) q.push(v); });
    }
    if (cnt < n) {
      return Array.from({ length: n }, (_, k) => {
        const a = Math.PI + (2 * Math.PI * k) / n;
        return [235 + 175 * Math.cos(a), 190 + 115 * Math.sin(a)];
      });
    }
    const L = Math.max(...layer) + 1, by = Array.from({ length: L }, () => []);
    for (let v = 0; v < n; v++) by[layer[v]].push(v);
    const pos = [];
    by.forEach((vs, li) => {
      const x = L === 1 ? 235 : 45 + (li * 375) / (L - 1);
      const gap = vs.length > 1 ? Math.min(100, 240 / (vs.length - 1)) : 0;
      vs.forEach((v, i) => { pos[v] = [x + (li % 2 && vs.length > 1 ? (i % 2 ? 14 : -14) : 0), 190 + (i - (vs.length - 1) / 2) * gap]; });
    });
    return pos;
  }

  register("an-lab", function (root) {
    const player = new Player(root, {
      title: "AOV / AOE 拓撲排序與關鍵路徑",
      width: W, height: 420, code: CODE.topo, wide: true,
      legend: [["active", "目前處理的頂點"], ["new", "in-degree 歸零／剛更新"], ["compare", "正在看的邊／剛減 1"], ["found", "已輸出／關鍵"], ["removed", "卡在環上"]],
    });

    let n = 0, edges = [], pos = [], mode = "aov", useStack = false;

    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條有向邊，例如 0>1 1>2（AOE 要寫時間：0>1:3）。";
      if (toks.length > MAXE) return `最多 ${MAXE} 條邊，畫面才放得下。`;
      const seen = new Set(), es = [];
      let mx = 0;
      for (const t of toks) {
        if (/^\d+-\d+/.test(t)) return `「${esc(t)}」用了「-」。活動網路是有向圖，請寫成 u>v，例如 2>5 或 2>5:4。`;
        const m = /^(\d+)>(\d+)(?::(-?\d+))?$/.exec(t);
        if (!m) return `「${esc(t)}」格式不對，每條邊要寫成「u>v」或「u>v:時間」，例如 2>5:4。`;
        const a = +m[1], b = +m[2], w = m[3] === undefined ? null : +m[3];
        if (a >= MAXV || b >= MAXV) return `頂點編號請用 0～${MAXV - 1}（最多 ${MAXV} 個頂點）：「${esc(t)}」超出範圍。`;
        if (a === b) return `「${esc(t)}」自己指向自己，本身就是長度 1 的環：${a} 要等 ${a} 先做完才能開始，永遠排不出來。請拿掉。`;
        if (w !== null && (w < 0 || w > 99)) return `「${esc(t)}」的時間請用 0～99 的整數，活動時間不會是負的。`;
        const k = ek(a, b);
        if (seen.has(k)) return `邊 ${a}>${b} 重複輸入了。`;
        seen.add(k); es.push({ u: a, v: b, w }); mx = Math.max(mx, a, b);
      }
      return { n: mx + 1, es };
    }

    // ---------- 繪製 ----------
    // m: { vs, vsub, es: {key: state}, dash: Set, extra: {nodes, labels}, line1, line2 }
    function frame(caption, line, m) {
      const nodes = [], es = [], labels = [];
      labels.push({ id: "gt", x: 20, y: 22, text: mode === "aov" ? "AOV network（頂點 = 工作）" : "AOE network（邊 = 活動，頂點 = 事件）", cls: "title", anchor: "start" });
      for (let v = 0; v < n; v++) {
        nodes.push({ id: "v" + v, label: String(v), x: pos[v][0], y: pos[v][1], r: 18, state: m.vs[v] || "default", sub: m.vsub[v] || "" });
      }
      edges.forEach((e, i) => {
        const k = ek(e.u, e.v), st = m.es[k] || "default";
        es.push({ from: "v" + e.u, to: "v" + e.v, state: st, directed: true, dashed: m.dash.has(k) });
        if (mode === "aoe") {
          const cls = st === "found" ? "ok" : st === "removed" ? "warn" : "";
          labels.push(midLabel("w" + k, pos[e.u], pos[e.v], `a${i + 1}=${e.w}`, cls, 11));
        }
      });
      nodes.push(...m.extra.nodes);
      labels.push(...m.extra.labels);
      labels.push({ id: "l1", x: 20, y: 372, text: m.line1, anchor: "start" });
      labels.push({ id: "l2", x: 20, y: 402, text: m.line2, cls: "strong", anchor: "start" });
      return { nodes, edges: es, labels, caption, line };
    }
    const base = () => ({ vs: {}, vsub: {}, es: {}, dash: new Set(), extra: { nodes: [], labels: [] }, line1: "", line2: "" });

    // 右側一列格子：title、y、cells [{id, label, state}]
    const X0 = 480, STEP = 38;
    function row(out, id, title, y, cells, empty) {
      out.labels.push({ id: id + "t", x: X0 - 6, y: y - 28, text: title, cls: "title", anchor: "start" });
      if (!cells.length && empty) out.labels.push({ id: id + "e", x: X0, y, text: empty, anchor: "start" });
      cells.forEach((c, i) => out.nodes.push({ id: c.id, label: c.label, shape: "box", x: X0 + 17 + i * STEP, y, w: 34, h: 28, state: c.state || "default" }));
    }

    // 從剩下的頂點中找一個環（每個剩下的頂點都還有來自剩下頂點的入邊）
    function findCycle(left) {
      const inLeft = new Set(left), pred = {};
      edges.forEach((e) => { if (inLeft.has(e.u) && inLeft.has(e.v) && pred[e.v] === undefined) pred[e.v] = e.u; });
      let x = left[0];
      const seenAt = new Map(), path = [];
      while (!seenAt.has(x)) { seenAt.set(x, path.length); path.push(x); x = pred[x]; }
      return path.slice(seenAt.get(x)).reverse();
    }

    // ---------- AOV：Kahn ----------
    function kahn() {
      player.setCode(CODE.topo);
      player.resize(W, 420);
      const r = new Recorder();
      const C = useStack ? "stack" : "queue";
      const adj = Array.from({ length: n }, () => []);
      const indeg = new Array(n).fill(0);
      edges.forEach((e) => { adj[e.u].push(e.v); indeg[e.v]++; });
      let box = [];
      const order = [], done = new Set(), cellSt = {}, boxSt = {};
      const M = (o) => {
        const m = base();
        for (let v = 0; v < n; v++) if (done.has(v)) m.vs[v] = "found"; else if (box.includes(v)) m.vs[v] = "new";
        edges.forEach((e) => { if (done.has(e.u)) { m.es[ek(e.u, e.v)] = "muted"; m.dash.add(ek(e.u, e.v)); } });
        const out = m.extra;
        row(out, "in", "in-degree（還沒做完的前置工作數）", 74,
          indeg.map((d, v) => ({ id: "c" + v, label: done.has(v) ? "-" : String(d), state: cellSt[v] || (done.has(v) ? "muted" : "default") })));
        for (let v = 0; v < n; v++) out.labels.push({ id: "ch" + v, x: X0 + 17 + v * STEP, y: 102, text: String(v), anchor: "middle" });
        row(out, "bx", useStack ? "stack（左 = bottom，右 = top）" : "queue（左 = front，右 = rear）", 170,
          box.map((v) => ({ id: "it" + v, label: String(v), state: boxSt[v] || "new" })), "（空）");
        row(out, "od", "輸出順序（拓撲順序）", 260, order.map((v) => ({ id: "it" + v, label: String(v), state: "found" })), "（還沒有）");
        m.line1 = `用 ${C}：${useStack ? "後放進去的先拿（LIFO）" : "先放進去的先拿（FIFO）"}`;
        m.line2 = `已輸出 ${order.length} / ${n} 個頂點`;
        return Object.assign(m, o);
      };
      r.push(frame(`先算每個頂點的 <b>in-degree</b>（有幾條邊指向它 = 有幾個直接前置工作）。in-degree 是 0 的頂點沒有前置工作，可以立刻開始。`, LT.init, M({})));
      for (let v = 0; v < n; v++) if (indeg[v] === 0) { box.push(v); cellSt[v] = "new"; }
      if (!box.length) {
        const left = Array.from({ length: n }, (_, i) => i), cyc = findCycle(left);
        const m = M({});
        for (let v = 0; v < n; v++) m.vs[v] = "removed";
        edges.forEach((e) => { m.es[ek(e.u, e.v)] = "removed"; });
        r.push(frame(`${iconHTML("alert")} <b>沒有任何 in-degree 為 0 的頂點</b>，第一個工作就排不出來。每個頂點都有前置工作，往回追一定會繞回來：例如 ${cyc.concat(cyc[0]).join(" → ")} 是一個環。有環就沒有拓撲順序。`, LT.end, m));
        return r.frames;
      }
      r.push(frame(`把 in-degree 為 0 的 ${box.join("、")} 依編號由小到大放進 ${C}。`, LT.zero, M({})));
      Object.keys(cellSt).forEach((k) => delete cellSt[k]);
      while (box.length) {
        const u = useStack ? box[box.length - 1] : box[0];
        boxSt[u] = "active";
        const m1 = M({});
        m1.vs[u] = "active";
        const why = box.length > 1 ? `${C} 裡有 ${box.join("、")}，${useStack ? "stack 拿最右邊（最後放進去）" : "queue 拿最左邊（最早放進去）"}的` : "只剩";
        r.push(frame(`${why} <b>${u}</b>，輸出它。輸出 u 就等於「工作 u 做完了」，可以把 u 和它的出邊從圖上刪掉。`, LT.pop, m1));
        box = useStack ? box.slice(0, -1) : box.slice(1);
        delete boxSt[u];
        order.push(u); done.add(u);
        const msg = [], pushed = [];
        adj[u].forEach((v) => {
          indeg[v]--; cellSt[v] = indeg[v] === 0 ? "new" : "compare";
          msg.push(`in-degree[${v}]：${indeg[v] + 1} → ${indeg[v]}`);
          if (indeg[v] === 0) { box.push(v); pushed.push(v); }
        });
        const m2 = M({});
        adj[u].forEach((v) => { m2.es[ek(u, v)] = "compare"; m2.dash.delete(ek(u, v)); });
        m2.vs[u] = "found";
        r.push(frame(adj[u].length
          ? `${u} 的出邊指向 ${adj[u].join("、")}，各減 1：${msg.join("、")}。${pushed.length ? `<b>${pushed.join("、")}</b> 變成 0（最後一個前置工作做完了），放進 ${C}。` : "沒有頂點變成 0。"}`
          : `${u} 沒有出邊，沒有 in-degree 要更新。`, LT.dec, m2));
        Object.keys(cellSt).forEach((k) => delete cellSt[k]);
      }
      if (order.length === n) {
        const m = M({});
        r.push(frame(`${C} 空了，${n} 個頂點全部輸出，拓撲順序是 <b>${order.join(", ")}</b>。檢查任一條邊 u → v，u 一定排在 v 前面。${useStack ? "換成 queue" : "換成 stack"} 會得到另一個也合法的順序，拓撲順序通常不唯一。`, LT.end, m));
      } else {
        const left = [];
        for (let v = 0; v < n; v++) if (!done.has(v)) left.push(v);
        const cyc = findCycle(left);
        const m = M({});
        left.forEach((v) => { m.vs[v] = "removed"; });
        edges.forEach((e) => { if (!done.has(e.u)) m.es[ek(e.u, e.v)] = "removed"; });
        r.push(frame(`${iconHTML("alert")} ${C} 空了，但只輸出 ${order.length} 個頂點，<b>少於 n = ${n}</b>。剩下的 ${left.join("、")} in-degree 都還大於 0，彼此卡住：例如 ${cyc.concat(cyc[0]).join(" → ")} 是一個環，環上每個工作都在等前一個。所以這張圖<b>沒有拓撲順序</b>，也不能當 AOE network。`, LT.end, m));
      }
      return r.frames;
    }

    // ---------- AOE：關鍵路徑 ----------
    function aoe() {
      player.setCode(CODE.aoe);
      const m0 = edges.length;
      player.resize(W, Math.max(420, 214 + m0 * 24));
      const r = new Recorder();
      const adj = Array.from({ length: n }, () => []);
      const indeg = new Array(n).fill(0);
      edges.forEach((e, i) => { adj[e.u].push(i); indeg[e.v]++; });
      // 拓撲順序（queue 版 Kahn，和 C 程式相同）
      const q = [], order = [];
      for (let v = 0; v < n; v++) if (!indeg[v]) q.push(v);
      while (q.length) { const u = q.shift(); order.push(u); adj[u].forEach((i) => { if (--indeg[edges[i].v] === 0) q.push(edges[i].v); }); }
      const ee = new Array(n).fill(null), le = new Array(n).fill(null);
      const act = edges.map(() => ({ e: null, l: null }));
      const eeSt = {}, leSt = {}, actSt = {};
      const M = (o) => {
        const m = base(), out = m.extra;
        out.labels.push({ id: "et", x: X0 - 6, y: 24, text: "事件（頂點）的 ee / le", cls: "title", anchor: "start" });
        const ex = (v) => X0 + 37 + v * 37;
        for (let v = 0; v < n; v++) {
          out.labels.push({ id: "eh" + v, x: ex(v), y: 48, text: String(v), anchor: "middle" });
          out.nodes.push({ id: "ee" + v, label: ee[v] === null ? "" : String(ee[v]), shape: "box", x: ex(v), y: 76, w: 33, h: 24, state: eeSt[v] || (ee[v] === null ? "ghost" : "default") });
          out.nodes.push({ id: "le" + v, label: le[v] === null ? "" : String(le[v]), shape: "box", x: ex(v), y: 106, w: 33, h: 24, state: leSt[v] || (le[v] === null ? "ghost" : "default") });
        }
        out.labels.push({ id: "eeh", x: X0 - 10, y: 76, text: "ee", cls: "strong", anchor: "start" });
        out.labels.push({ id: "leh", x: X0 - 10, y: 106, text: "le", cls: "strong", anchor: "start" });
        out.labels.push({ id: "at", x: X0 - 6, y: 146, text: "活動（邊）的 e / l / slack = l − e", cls: "title", anchor: "start" });
        const cols = [["活動", 500], ["<u,v>", 556], ["時間", 610], ["e", 660], ["l", 712], ["slack", 770]];
        cols.forEach(([t, x], j) => out.labels.push({ id: "ah" + j, x, y: 172, text: t, anchor: "middle" }));
        edges.forEach((e, i) => {
          const y = 198 + i * 24, a = act[i], st = actSt[i];
          out.labels.push({ id: "an" + i, x: 500, y, text: "a" + (i + 1), cls: st === "found" ? "ok" : "", anchor: "middle" });
          out.labels.push({ id: "ae" + i, x: 556, y, text: `<${e.u},${e.v}>`, anchor: "middle" });
          out.labels.push({ id: "aw" + i, x: 610, y, text: String(e.w), anchor: "middle" });
          const done = a.e !== null;
          out.nodes.push({ id: "ce" + i, label: done ? String(a.e) : "", shape: "box", x: 660, y, w: 40, h: 20, state: done ? (st === "active" ? "active" : "default") : "ghost" });
          out.nodes.push({ id: "cl" + i, label: done ? String(a.l) : "", shape: "box", x: 712, y, w: 40, h: 20, state: done ? (st === "active" ? "active" : "default") : "ghost" });
          out.nodes.push({ id: "cs" + i, label: done ? String(a.l - a.e) : "", shape: "box", x: 770, y, w: 46, h: 20, state: done ? (a.l === a.e ? "found" : "muted") : "ghost" });
        });
        m.line1 = order.length === n ? `拓撲順序：${order.join(", ")}` : "";
        return Object.assign(m, o);
      };
      if (order.length < n) {
        const left = [];
        const outSet = new Set(order);
        for (let v = 0; v < n; v++) if (!outSet.has(v)) left.push(v);
        const cyc = findCycle(left), m = M({});
        left.forEach((v) => { m.vs[v] = "removed"; });
        edges.forEach((e) => { if (!outSet.has(e.u)) m.es[ek(e.u, e.v)] = "removed"; });
        order.forEach((v) => { m.vs[v] = "found"; });
        m.line1 = `Kahn 只輸出 ${order.length} / ${n} 個頂點`;
        r.push(frame(`AOE 要先求拓撲順序，才能「照順序」算 ee。這裡 Kahn 只輸出了 ${order.length ? order.join(", ") : "0 個頂點"}，剩下的 ${left.join("、")} 卡住。`, LA.topo, M({})));
        r.push(frame(`${iconHTML("alert")} 圖中有環 ${cyc.concat(cyc[0]).join(" → ")}：環上的事件要等自己先發生才能發生，ee 會無限變大，這不是合法的 AOE network（實際專案代表計畫寫錯了），criticalPath 回傳 −1。`, LA.topo, m));
        return r.frames;
      }
      const srcs = [], sinks = [];
      for (let v = 0; v < n; v++) { if (!edges.some((e) => e.v === v)) srcs.push(v); if (!adj[v].length) sinks.push(v); }
      r.push(frame(`先用 Kahn（queue）求拓撲順序 <b>${order.join(", ")}</b>。ee 要「照拓撲順序」算：輪到 u 時，所有指向 u 的活動的起點都已經算完。所有 ee 先設 0${srcs.length > 1 ? `（${srcs.join("、")} 都沒有前置活動，都從時間 0 開始）` : `（起點 ${srcs[0]} 在時間 0 發生）`}。`, LA.init, (() => { for (let v = 0; v < n; v++) ee[v] = 0; return M({}); })()));
      // 前向
      order.forEach((u) => {
        eeSt[u] = "found";
        const m = M({});
        m.vs[u] = "active";
        const msg = [];
        adj[u].forEach((i) => {
          const e = edges[i], cand = ee[u] + e.w;
          m.es[ek(e.u, e.v)] = "compare";
          if (cand > ee[e.v]) { msg.push(`ee[${e.v}] = max(${ee[e.v]}, ${ee[u]} + ${e.w}) = <b>${cand}</b>`); ee[e.v] = cand; eeSt[e.v] = "new"; }
          else msg.push(`ee[${e.v}] = max(${ee[e.v]}, ${ee[u]} + ${e.w}) 不變`);
        });
        const m2 = M({});
        m2.vs[u] = "active"; m2.es = m.es;
        r.push(frame(adj[u].length
          ? `前向：輪到 ${u}，ee[${u}] = ${ee[u]} 已經確定（指向它的活動都算過了）。它的出邊：${msg.join("；")}。取 max，因為事件要等<b>所有</b>進來的活動都完成才會發生。`
          : `前向：輪到 ${u}，ee[${u}] = ${ee[u]}，沒有出邊。`, LA.fwd, m2));
        Object.keys(eeSt).forEach((k) => { if (eeSt[k] === "new") delete eeSt[k]; });
      });
      const finish = Math.max(...ee);
      for (let v = 0; v < n; v++) { le[v] = finish; leSt[v] = "new"; }
      r.push(frame(`前向結束，最大的 ee 是 <b>${finish}</b>：整個專案最快 ${finish} 個時間單位完成。後向從終點倒推，所有 le 先設成 ${finish}${sinks.length > 1 ? `（${sinks.join("、")} 都沒有後續活動，最晚也只能拖到 ${finish}）` : ""}。`, LA.finish, M({ line2: `專案最短完成時間 = ${finish}` })));
      for (let v = 0; v < n; v++) delete leSt[v];
      // 後向
      order.slice().reverse().forEach((u) => {
        const m = M({});
        const msg = [];
        adj[u].forEach((i) => {
          const e = edges[i], cand = le[e.v] - e.w;
          m.es[ek(e.u, e.v)] = "compare";
          if (cand < le[u]) { msg.push(`${le[e.v]} − ${e.w} = ${cand}`); le[u] = cand; } else msg.push(`${le[e.v]} − ${e.w} = ${cand}`);
        });
        leSt[u] = "new";
        const m2 = M({ line2: `專案最短完成時間 = ${finish}` });
        m2.vs[u] = "active"; m2.es = m.es;
        r.push(frame(adj[u].length
          ? `後向：輪到 ${u}（拓撲順序倒過來）。每條出邊算「後面事件的 le − 活動時間」：${msg.join("、")}，取 min，le[${u}] = <b>${le[u]}</b>。取 min 是因為 ${u} 再晚就會讓<b>某一個</b>後續事件來不及。`
          : `後向：輪到 ${u}，沒有出邊，le[${u}] 維持 ${le[u]}。`, LA.bwd, m2));
        delete leSt[u];
      });
      for (let v = 0; v < n; v++) delete leSt[v];
      const crit = new Set();
      for (let v = 0; v < n; v++) if (ee[v] === le[v]) crit.add(v);
      r.push(frame(`ee、le 都算完了（右上表格）。ee = le 的事件 ${[...crit].join("、")} 沒有彈性。但關鍵與否要看<b>活動</b>，接著逐一算每個活動的 e 和 l。`, LA.ret, M({ line2: `專案最短完成時間 = ${finish}` })));
      // 活動
      edges.forEach((e, i) => {
        act[i].e = ee[e.u]; act[i].l = le[e.v] - e.w;
        actSt[i] = "active";
        const a = act[i], m = M({ line2: `專案最短完成時間 = ${finish}` });
        m.es[ek(e.u, e.v)] = a.e === a.l ? "found" : "compare";
        m.vs[e.u] = "compare"; m.vs[e.v] = "compare";
        const slack = a.l - a.e;
        const trap = slack > 0 && crit.has(e.u) && crit.has(e.v) ? `注意：${e.u}、${e.v} 兩個事件都是 ee = le，但這個活動<b>不是</b>關鍵活動。` : "";
        r.push(frame(`a${i + 1} = &lt;${e.u},${e.v}&gt;，時間 ${e.w}：e = ee[${e.u}] = ${a.e}；l = le[${e.v}] − ${e.w} = ${le[e.v]} − ${e.w} = ${a.l}；slack = ${a.l} − ${a.e} = <b>${slack}</b>。${slack === 0 ? "slack 為 0，<b>關鍵活動</b>：晚一點開始就會拖到整個專案。" : `可以晚 ${slack} 個時間單位開始而不影響工期。`}${trap}`, LA.act, m));
        actSt[i] = a.e === a.l ? "found" : "done";
      });
      // 總結
      const ce = new Set(edges.filter((_, i) => act[i].e === act[i].l).map((e) => ek(e.u, e.v)));
      const paths = [];
      const cadj = Array.from({ length: n }, () => []);
      edges.forEach((e) => { if (ce.has(ek(e.u, e.v))) cadj[e.u].push(e.v); });
      const walk = (u, p) => {
        if (paths.length > 6) return;
        if (!cadj[u].length) { if (ee[u] === finish) paths.push(p.slice()); return; }
        cadj[u].forEach((v) => { p.push(v); walk(v, p); p.pop(); });
      };
      srcs.forEach((s) => { if (ee[s] === 0 && le[s] === 0) walk(s, [s]); });
      const m = M({ line2: `專案最短完成時間 = ${finish}　關鍵路徑 ${paths.length} 條` });
      edges.forEach((e) => { const k = ek(e.u, e.v); m.es[k] = ce.has(k) ? "found" : "muted"; });
      for (let v = 0; v < n; v++) m.vs[v] = crit.has(v) ? "found" : "default";
      r.push(frame(`slack = 0 的活動（綠色）是<b>關鍵活動</b>，由它們從起點連到終點的路徑就是 <b>critical path</b>：${paths.map((p) => p.join(" → ")).join("；")}${paths.length > 1 ? `，共 ${paths.length} 條，要加快專案得每一條都縮短` : ""}。長度${paths.length > 1 ? "都" : ""}是 ${finish} = 專案最短完成時間，也就是起點到終點的<b>最長</b>路徑。`, LA.out, m));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 0>1:3 1>2:4", value: PRESET.aov.text, width: 280 });
    let lastText = null, lastPos = null;
    function go(md, preset) {
      if (md) mode = md;
      if (preset) { inE.value = preset.text; mode = preset.mode; }
      const g = parse(inE.value);
      const err = (msg) => {
        inE.classList.add("is-error"); setTimeout(() => inE.classList.remove("is-error"), 700);
        n = 0; edges = [];
        player.resize(W, 420);
        player.load([frame(`${iconHTML("alert")} ${msg}`, null, base())], { autoplay: false });
        return null;
      };
      if (typeof g === "string") return err(g);
      if (mode === "aoe") {
        const miss = g.es.find((e) => e.w === null);
        if (miss) return err(`AOE 的每條邊都要寫活動時間，例如 ${miss.u}>${miss.v}:4（「${miss.u}>${miss.v}」少了時間）。只要排順序的話請按「AOV：Kahn」。`);
      }
      const same = inE.value === lastText;
      n = g.n; edges = g.es;
      const p = preset ? preset.pos : same ? lastPos : null;
      pos = p && p.length >= n ? p : autoLayout(n, edges);
      lastText = inE.value; lastPos = pos;
      const fr = mode === "aov" ? kahn() : aoe();
      player.load(fr, { autoplay: !preset || preset.auto !== false });
      return fr;
    }
    ui.button(player, "AOV：Kahn", () => go("aov"));
    const boxBtn = ui.button(player, "容器：queue", () => {
      useStack = !useStack;
      boxBtn.textContent = useStack ? "容器：stack" : "容器：queue";
      go("aov");
    }, "ghost");
    ui.button(player, "AOE：關鍵路徑", () => go("aoe"));
    ui.button(player, "AOV 範例", () => go(null, PRESET.aov), "ghost");
    ui.button(player, "有環", () => go(null, PRESET.cycle), "ghost");
    ui.button(player, "AOE 範例", () => go(null, PRESET.aoe), "ghost");
    ui.button(player, "多條關鍵路徑", () => go(null, PRESET.two), "ghost");
    inE.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = go(null, Object.assign({ auto: false }, PRESET.aov));
    demo[0].caption = iconHTML("play") + " 按播放看示範：AOV 範例用 Kahn（queue）逐步輸出 in-degree 為 0 的頂點，右側是 in-degree 陣列、queue 和輸出順序。按「容器」切換成 stack 看另一種拓撲順序；按「AOE 範例」看 ee 前向、le 後向、每個活動的 slack 與關鍵路徑。也可以輸入自己的邊：AOV 寫 u>v，AOE 寫 u>v:時間。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const circ = (id, label, x, y, st, sub, r) => ({ id, label: String(label), x, y, r: r || 17, state: st || "default", sub: sub || "" });

  // 畫一張有向小圖：P 座標、E [[u, v, text?]]
  function drawDi(pre, P, E, ox, oy, out, opt) {
    opt = opt || {};
    const pt = P.map(([x, y]) => [ox + x, oy + y]);
    pt.forEach(([x, y], v) => out.nodes.push(circ(pre + v, opt.names ? opt.names[v] : v, x, y, opt.vs ? opt.vs(v) : "default", opt.sub ? opt.sub(v) : "", opt.r)));
    E.forEach(([a, b, t]) => {
      const k = ek(a, b), st = opt.es ? opt.es(k) : "default";
      out.edges.push({ from: pre + a, to: pre + b, state: st, directed: true, dashed: opt.dash ? opt.dash(k) : false });
      if (t !== undefined) out.labels.push(midLabel(pre + "w" + k, pt[a], pt[b], String(t), st === "found" ? "ok" : st === "removed" ? "warn" : "", opt.off || 11));
    });
    return pt;
  }

  // 圖 1：同一件事的 AOV 與 AOE 畫法
  figure("an-aov-aoe", () => {
    const out = { nodes: [], edges: [], labels: [] };
    // (a) AOV：頂點是工作，A 做完才能做 B、C，B 做完才能做 D
    drawDi("a", [[0, 80], [110, 20], [110, 140], [220, 20]], [[0, 1], [0, 2], [1, 3]], 50, 50, out,
      { names: ["A", "B", "C", "D"], r: 19 });
    out.labels.push({ id: "ta", x: 160, y: 22, text: "(a) AOV：頂點 = 工作", cls: "strong" });
    out.labels.push({ id: "na", x: 160, y: 232, text: "邊 = 先後關係（A 做完才能做 B）", anchor: "middle" });
    // (b) AOE：A、B、C、D 變成邊，頂點是「某些活動都完成了」這個事件
    drawDi("b", [[0, 80], [100, 80], [200, 20], [300, 80]],
      [[0, 1, "A=3"], [1, 2, "B=4"], [1, 3, "C=2"], [2, 3, "D=1"]], 390, 50, out, { r: 17 });
    out.labels.push({ id: "tb", x: 540, y: 22, text: "(b) AOE：邊 = 活動（時間）", cls: "strong" });
    out.labels.push({ id: "nb", x: 540, y: 232, text: "頂點 = 事件（進來的活動全部完成）", anchor: "middle" });
    return { width: 720, height: 250, ...out };
  });

  // 圖 2：同一張 DAG，queue 與 stack 得到不同的拓撲順序
  const AP = [[110, 50], [110, 130], [110, 210], [10, 90], [210, 70], [10, 170], [210, 190]];
  const AE = [[3, 0], [3, 1], [5, 1], [5, 2], [0, 4], [1, 4], [1, 6], [2, 6]];
  figure("an-queue-stack", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const qOrd = [3, 5, 0, 1, 2, 4, 6], sOrd = [5, 2, 3, 1, 6, 0, 4];
    [[qOrd, "(a) queue：3 5 0 1 2 4 6", 30], [sOrd, "(b) stack：5 2 3 1 6 0 4", 390]].forEach(([ord, t, ox], i) => {
      const rank = {};
      ord.forEach((v, k) => { rank[v] = k + 1; });
      drawDi("g" + i, AP, AE, ox + 25, 30, out, { sub: (v) => "第 " + rank[v] + " 個" });
      out.labels.push({ id: "t" + i, x: ox + 135, y: 18, text: t, cls: "strong" });
    });
    return { width: 720, height: 292, ...out };
  });

  // 圖 3：AOE 範例的 ee / le 與關鍵路徑（和動畫的「AOE 範例」相同的圖）
  const XP = [[60, 170], [200, 70], [200, 170], [200, 280], [360, 70], [360, 280], [490, 100], [640, 250]];
  const XE = [[0, 1, 3], [0, 2, 5], [0, 3, 2], [1, 4, 6], [2, 4, 3], [2, 5, 4], [3, 5, 5], [4, 6, 4], [4, 7, 5], [5, 6, 2], [5, 7, 6], [6, 7, 3]];
  const XEE = [0, 3, 5, 2, 9, 9, 13, 16], XLE = [0, 3, 6, 5, 9, 10, 13, 16];
  const XLAB = [[0, 32, "middle"], [0, -30, "middle"], [0, 32, "middle"], [0, 32, "middle"], [0, -30, "middle"], [0, 32, "middle"], [26, 0, "start"], [0, 32, "middle"]];
  const XCRIT = new Set(["0>1", "1>4", "4>6", "6>7"]);
  figure("an-aoe-example", () => {
    const out = { nodes: [], edges: [], labels: [] };
    drawDi("x", XP, XE.map(([u, v, w], i) => [u, v, `a${i + 1}=${w}`]), 0, 0, out, {
      vs: (v) => (XEE[v] === XLE[v] ? "found" : "default"),
      es: (k) => (XCRIT.has(k) ? "found" : "default"),
    });
    XP.forEach(([x, y], v) => out.labels.push({ id: "d" + v, x: x + XLAB[v][0], y: y + XLAB[v][1], text: XEE[v] + " / " + XLE[v], cls: XEE[v] === XLE[v] ? "ok" : "", anchor: XLAB[v][2] }));
    out.labels.push({ id: "n", x: 360, y: 330, text: "數字是 ee / le；綠色是關鍵路徑 0 → 1 → 4 → 6 → 7，長度 3 + 6 + 4 + 3 = 16", anchor: "middle" });
    return { width: 720, height: 346, ...out };
  });

  // 圖 4：兩端事件都是關鍵事件，中間的活動卻不是關鍵活動
  figure("an-slack-trap", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const P = [[0, 90], [130, 20], [260, 90]];
    drawDi("s", P, [[0, 1, "a=4"], [1, 2, "b=5"], [0, 2, "c=6"]], 60, 50, out, {
      vs: () => "found", sub: (v) => ["0 / 0", "4 / 4", "9 / 9"][v],
      es: (k) => (k === "0>2" ? "compare" : "found"),
      dash: (k) => k === "0>2",
    });
    out.labels.push({ id: "t", x: 190, y: 22, text: "三個事件都是 ee = le", cls: "strong" });
    out.labels.push({ id: "c1", x: 380, y: 70, text: "a：e = 0，l = 4 − 4 = 0，slack 0（關鍵）", anchor: "start" });
    out.labels.push({ id: "c2", x: 380, y: 105, text: "b：e = 4，l = 9 − 5 = 4，slack 0（關鍵）", anchor: "start" });
    out.labels.push({ id: "c3", x: 380, y: 140, text: "c：e = 0，l = 9 − 6 = 3，slack 3", cls: "warn", anchor: "start" });
    out.labels.push({ id: "c4", x: 380, y: 175, text: "c 不是關鍵活動：晚 3 天開始也來得及", anchor: "start" });
    return { width: 720, height: 220, ...out };
  });
})();
