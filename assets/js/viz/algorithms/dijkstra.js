/* =====================================================================
   Dijkstra 演算法 主題的視覺化
   - dij-run : 輸入有向或無向加權邊（非負）與起點，逐步取出 d 最小的頂點、relax 它的出邊；
               右側表格記錄每次取出後的 d[] / π[]，下方列出 priority queue 的內容，
               最後畫出最短路徑樹。輸入負邊時先說明不適用，可選擇仍執行並和 Bellman-Ford 的正確答案比較
   - 靜態圖：三群頂點、追蹤例子、正確性證明、邊權加常數
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/dijkstra.c 原封不動取出（陣列版 dijkstra()）
  const CODE = [
    "void dijkstra(int s) {",
    "  for (int v = 0; v < n; v++) {",
    "    d[v] = INF;",
    "    pi[v] = -1;",
    "    done[v] = 0;",
    "  }",
    "  d[s] = 0;",
    "  cntOrder = 0;",
    "  for (int k = 0; k < n; k++) {",
    "    int u = -1;",
    "    for (int v = 0; v < n; v++)            /* 在 S 外找 d 最小的頂點（平手取編號小的） */",
    "      if (!done[v] && d[v] != INF && (u == -1 || d[v] < d[u])) u = v;",
    "    if (u == -1) break;                    /* 剩下的頂點都走不到 */",
    "    done[u] = 1;                           /* u 加入 S：d[u] 就是最短距離 */",
    "    order[cntOrder++] = u;",
    "    for (int v = 0; v < n; v++)            /* relax u 的每一條出邊 */",
    "      if (w[u][v] != INF && !done[v] && d[u] + w[u][v] < d[v]) {",
    "        d[v] = d[u] + w[u][v];",
    "        pi[v] = u;",
    "      }",
    "  }",
    "}",
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    init: [ln("d[v] = INF;"), ln("pi[v] = -1;"), ln("d[s] = 0;")],
    pick: [ln("int u = -1;"), ln("在 S 外找 d 最小"), ln("(u == -1 || d[v] < d[u])")],
    add: [ln("done[u] = 1;"), ln("order[cntOrder++] = u;")],
    no: [ln("relax u 的每一條出邊"), ln("if (w[u][v] != INF && !done[v]")],
    upd: [ln("if (w[u][v] != INF && !done[v]"), ln("d[v] = d[u] + w[u][v];"), ln("pi[v] = u;")],
    brk: ln("if (u == -1) break;"),
  };

  const W = 960, H = 470, MAXV = 8, INF = Infinity;
  const TX = 420, CX = 476, CW = 60, RY = 72, RH = 29;      // 表格位置
  const PRESET = {
    demo: { text: "S>A:10 S>B:3 S>C:8 B>A:4 B>C:2 A>D:2 C>D:7 C>E:4 D>E:1 B>E:9", s: "S", und: false,
      pos: { S: [70, 180], A: [70, 45], B: [160, 115], C: [160, 290], D: [385, 115], E: [250, 160] },
      dl: { S: [-26, 5, "end"], A: [-26, 5, "end"], B: [24, -22, "start"], C: [0, 36, "middle"], D: [0, -30, "middle"], E: [0, -30, "middle"] } },
    und: { text: "S-A:2 S-B:5 A-B:2 A-C:6 B-C:3 B-D:7 C-D:1 C-E:5 D-E:2", s: "S", und: true,
      pos: { S: [45, 190], A: [160, 70], B: [160, 310], C: [270, 190], D: [370, 310], E: [370, 75] } },
    neg: { text: "S>A:1 S>B:4 A>C:2 B>A:-4 C>D:1", s: "S", und: false,
      pos: { S: [45, 190], A: [175, 80], B: [175, 300], C: [300, 80], D: [370, 220] } },
  };
  const fmt = (x) => (x === INF ? "∞" : x === -INF ? "−∞" : x < 0 ? "−" + -x : String(x));
  const wp = (w) => (w < 0 ? "(" + fmt(w) + ")" : String(w));

  // 邊權標在線段中點旁，往「行進方向的左手邊」偏移
  function weightLabel(id, p, q, text, cls, off) {
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const nx = dy / len, ny = -dx / len, dd = off || 13;
    return { id, x: mx + nx * dd, y: my + ny * dd, text, cls: cls || "", anchor: "middle" };
  }

  register("dij-run", function (root) {
    const player = new Player(root, {
      title: "Dijkstra 逐步取出與 relax",
      width: W, height: H, code: CODE, wide: true,
      legend: [["found", "已確定（在 S 裡）"], ["active", "目前取出的 u／這一步的更新"], ["compare", "正在 relax、沒有更新"], ["new", "這一步改過的 d"], ["visited", "目前的 π 邊"], ["removed", "負邊／算錯的點"]],
    });

    let V = [], E = [], A = [], src = 0, pos = [], und = false;   // E：畫出來的邊；A：演算法用的有向弧（無向邊拆成兩條）

    function parse(text, sText) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 S>A:4 A>B:2（起點>終點:權重；無向圖也可寫 S-A:4）。";
      const maxE = und ? 12 : 14;
      if (toks.length > maxE) return `${und ? "無向圖" : "有向圖"}最多 ${maxE} 條邊，畫面才放得下。`;
      const names = [], es = [], seen = new Set();
      for (const t of toks) {
        const mm = /^([A-Za-z0-9])(?:->|>|-)([A-Za-z0-9]):(-?\d+)$/.exec(t);
        if (!mm) return `「${esc(t)}」格式不對，每條邊寫成「起點>終點:權重」，頂點名稱用一個英文字母或數字，例如 S>A:4、B>C:2。`;
        const [, a, b, ws] = mm, w = +ws;
        if (a === b) return `「${esc(t)}」是自己連到自己（self-loop），最短路徑用不到，請拿掉。`;
        if (w < -99 || w > 99) return `「${esc(t)}」的權重請用 −99～99 的整數。`;
        const key = und ? [a, b].sort().join("-") : a + ">" + b;
        if (seen.has(key)) return `邊 ${esc(a)}${und ? "—" : "→"}${esc(b)} 重複輸入了（${und ? "無向圖兩點之間" : "兩點之間同方向"}只能有一條邊）。`;
        seen.add(key);
        [a, b].forEach((x) => { if (!names.includes(x)) names.push(x); });
        es.push({ a, b, w });
      }
      if (names.length > MAXV) return `最多 ${MAXV} 個頂點（現在有 ${names.length} 個），表格才放得下。`;
      const s = sText.trim();
      if (!names.includes(s)) return `起點「${esc(s)}」不在圖上，請輸入邊裡出現過的頂點名稱（${names.map(esc).join("、")}）。`;
      const num = names.every((x) => /\d/.test(x));
      const rest = names.filter((x) => x !== s).sort((x, y) => (num ? +x - +y : x.localeCompare(y)));
      const vs = [s].concat(rest);
      const edges = es.map((e) => ({ u: vs.indexOf(e.a), v: vs.indexOf(e.b), w: e.w }));
      const arcs = [];
      edges.forEach((e, j) => {
        arcs.push({ u: e.u, v: e.v, w: e.w, j });
        if (und) arcs.push({ u: e.v, v: e.u, w: e.w, j });
      });
      return { vs, edges, arcs };
    }

    // 依「從起點出發最少幾條邊」分層排版；走不到的放最右邊
    function layout() {
      const n = V.length, lvl = new Array(n).fill(-1), q = [src];
      lvl[src] = 0;
      while (q.length) {
        const x = q.shift();
        A.forEach((e) => { if (e.u === x && lvl[e.v] < 0) { lvl[e.v] = lvl[x] + 1; q.push(e.v); } });
      }
      let mx = Math.max(...lvl);
      for (let v = 0; v < n; v++) if (lvl[v] < 0) lvl[v] = mx + 1;
      mx = Math.max(...lvl);
      const cols = {};
      for (let v = 0; v < n; v++) (cols[lvl[v]] = cols[lvl[v]] || []).push(v);
      const p = [];
      Object.keys(cols).forEach((k) => {
        const c = cols[k];
        c.forEach((v, i) => {
          const x = 45 + (mx ? (+k * 320) / mx : 0);
          const y = c.length === 1 ? 190 + (+k % 2 ? 40 : 0) : 70 + (i * 250) / (c.length - 1) + (+k % 2 ? 18 : 0);
          p[v] = [x, Math.min(y, 320)];
        });
      });
      return p;
    }

    // d 標籤放在離邊、邊權、其他頂點最遠的方位
    const CAND = [[0, -32, "middle"], [0, 34, "middle"], [22, -26, "start"], [22, 26, "start"], [-22, -26, "end"], [-22, 26, "end"]];
    function segDist(px, py, a, b) {
      const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / L2));
      return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy);
    }
    function placeD() {
      const wl = E.map((e) => weightLabel("", pos[e.u], pos[e.v], "", ""));
      return pos.map((p) => {
        let best = CAND[0], bs = -1;
        CAND.forEach((c) => {
          const cx = p[0] + c[0] + (c[2] === "start" ? 20 : c[2] === "end" ? -20 : 0), cy = p[1] + c[1];
          const pts = [[cx - 18, cy], [cx, cy], [cx + 18, cy]];
          let sc = Infinity;
          pts.forEach(([x, y]) => {
            E.forEach((e) => { sc = Math.min(sc, segDist(x, y, pos[e.u], pos[e.v]) - 6); });
            wl.forEach((l) => { sc = Math.min(sc, Math.hypot(x - l.x, y - l.y) - 12); });
            pos.forEach((q) => { if (q !== p) sc = Math.min(sc, Math.hypot(x - q[0], y - q[1]) - 24); });
          });
          if (cy < 14 || cy > 336 || cx - 20 < 4 || cx + 20 > 412) sc -= 100;
          if (sc > bs + 0.5) { bs = sc; best = c; }
        });
        return best;
      });
    }
    let dpos = [];

    // ---------- 繪製 ----------
    // m: { rows:[{label, d, pi, mark:{v:state}}], vs:{v:state}, es:{j:state}, d, done, pq:[v], pqMark:{v:state}, line1, line2, dcls:{v:cls} }
    function frame(caption, line, m) {
      const nodes = [], edges = [], labels = [];
      const n = V.length;
      for (let v = 0; v < n; v++) {
        nodes.push({ id: "v" + v, label: V[v], x: pos[v][0], y: pos[v][1], r: 20, state: m.vs[v] || (m.done[v] ? "found" : "default") });
        const [dx, dy, an] = dpos[v];
        const dc = (m.dcls && m.dcls[v]) || (m.vs[v] === "active" || m.vs[v] === "new" ? "strong" : "");
        labels.push({ id: "d" + v, x: pos[v][0] + dx, y: pos[v][1] + dy, text: "d=" + fmt(m.d[v]), anchor: an, cls: dc });
      }
      E.forEach((e, j) => {
        const st = m.es[j] || "default";
        edges.push({ from: "v" + e.u, to: "v" + e.v, state: st, directed: !und });
        labels.push(weightLabel("w" + j, pos[e.u], pos[e.v], fmt(e.w), st === "removed" || e.w < 0 ? "warn" : st === "found" ? "ok" : ""));
      });
      // 表格
      labels.push({ id: "th", x: TX, y: 22, text: "每次取出後的 d / π", cls: "title", anchor: "start" });
      for (let v = 0; v < n; v++) labels.push({ id: "ch" + v, x: CX + v * CW + CW / 2 - 2, y: 46, text: V[v], cls: "strong" });
      m.rows.forEach((row, i) => {
        const y = RY + i * RH;
        labels.push({ id: "rh" + i, x: TX, y, text: row.label, anchor: "start", cls: row.cls || "" });
        for (let v = 0; v < n; v++) {
          const t = row.d[v] === INF ? "∞" : fmt(row.d[v]) + "/" + (row.pi[v] < 0 ? "-" : V[row.pi[v]]);
          nodes.push({ id: `c${i}_${v}`, label: t, shape: "box", x: CX + v * CW + CW / 2 - 2, y, w: CW - 4, h: RH - 4, state: row.mark[v] || "default" });
        }
      });
      // priority queue
      labels.push({ id: "qh", x: 18, y: 356, text: "priority queue：S 外、d 有限的頂點（依 d 由小到大）", cls: "title", anchor: "start" });
      if (!m.pq.length) labels.push({ id: "qe", x: 18, y: 386, text: "（空）", anchor: "start" });
      m.pq.forEach((v, k) => {
        nodes.push({ id: "q" + v, label: `${V[v]}  ${fmt(m.d[v])}`, shape: "box", x: 18 + k * 72 + 33, y: 386, w: 66, h: 28, state: (m.pqMark && m.pqMark[v]) || "default" });
      });
      labels.push({ id: "l1", x: 18, y: 426, text: m.line1 || "", anchor: "start" });
      labels.push({ id: "l2", x: 18, y: 452, text: m.line2 || "", cls: "strong", anchor: "start" });
      return { nodes, edges, labels, caption, line };
    }

    // Bellman-Ford：負邊時拿來當正確答案
    function bellman() {
      const n = V.length, d = new Array(n).fill(INF);
      d[src] = 0;
      for (let i = 1; i < n; i++) A.forEach((a) => { if (d[a.u] !== INF && d[a.u] + a.w < d[a.v]) d[a.v] = d[a.u] + a.w; });
      const neg = A.some((a) => d[a.u] !== INF && d[a.u] + a.w < d[a.v]);
      return { d, neg };
    }

    function negInfo() {
      const negE = E.map((e, j) => (e.w < 0 ? j : -1)).filter((j) => j >= 0);
      const list = negE.map((j) => `${esc(V[E[j].u])}${und ? "—" : "→"}${esc(V[E[j].v])}（${fmt(E[j].w)}）`).join("、");
      return { negE, list };
    }

    // 有負邊、尚未選擇「仍執行」：只說明為什麼不適用
    function explainNeg() {
      const n = V.length, { negE, list } = negInfo(), bf = bellman();
      const es = {};
      negE.forEach((j) => (es[j] = "removed"));
      const d = new Array(n).fill(INF);
      d[src] = 0;
      const why = und
        ? `而且這是<b>無向圖</b>：負邊可以來回走，${esc(V[E[negE[0]].u])}→${esc(V[E[negE[0]].v])}→${esc(V[E[negE[0]].u])} 本身就是負環，最短距離沒有定義。`
        : bf.neg ? "而且從起點走得到<b>負環</b>，最短距離根本沒有定義（Bellman-Ford 會回報負環）。"
          : "這張圖沒有負環，最短距離有定義，正確的做法是改用 Bellman-Ford。";
      return [frame(`${iconHTML("alert")} 圖上有負權重的邊：${list}。<b>Dijkstra 要求所有邊權 ≥ 0</b>：它假設頂點一被取出 d 就確定，理由是「之後再繞路只會更遠」；負邊會讓之後的繞路反而更近，已確定的值可能是錯的。${why}想看它會錯在哪裡，按「負邊仍執行」。`, null,
        { rows: [{ label: "初始", d: d.slice(), pi: new Array(n).fill(-1), mark: {} }], vs: { [src]: "compare" }, es, d, done: [], pq: [src], line1: `負邊 ${negE.length} 條（紅色）`, line2: und || bf.neg ? "有負環：最短路徑沒有定義" : "沒有負環：應改用 Bellman-Ford" })];
    }

    function run(force) {
      const r = new Recorder(), n = V.length;
      const d = new Array(n).fill(INF), pi = new Array(n).fill(-1), done = new Array(n).fill(false), order = [];
      d[src] = 0;
      const rows = [{ label: "初始", d: d.slice(), pi: pi.slice(), mark: { [src]: "new" } }];
      const piEdges = () => {
        const o = {};
        A.forEach((a) => { if (pi[a.v] === a.u) o[a.j] = "visited"; });
        return o;
      };
      const pq = () => V.map((x, v) => v).filter((v) => !done[v] && d[v] !== INF).sort((x, y) => d[x] - d[y] || x - y);
      const sSet = () => "S = {" + order.map((v) => V[v]).join(", ") + "}";
      const dist = () => "d = [" + V.map((x, v) => `${x}:${fmt(d[v])}`).join(", ") + "]";
      const snap = (o) => Object.assign({ rows: rows.map((x) => ({ label: x.label, d: x.d.slice(), pi: x.pi.slice(), mark: Object.assign({}, x.mark), cls: x.cls })),
        vs: {}, es: piEdges(), d: d.slice(), done: done.slice(), pq: pq(), pqMark: {}, line1: sSet(), line2: dist() }, o);
      const { negE } = negInfo();
      const negMark = (es) => { negE.forEach((j) => { if (!es[j]) es[j] = "removed"; }); return es; };

      r.push(frame(`起點 <b>${esc(V[src])}</b>：d[${esc(V[src])}] = 0，其他頂點 d = ∞、π = 無。集合 S（已確定最短距離的頂點）一開始是空的，priority queue 裡只有 ${esc(V[src])}。共 ${n} 個頂點，最多取出 ${n} 次。${force ? `${iconHTML("alert")} 圖上有負邊，這次是故意照跑，最後會和正確答案比較。` : ""}`, L.init,
        snap({ vs: { [src]: "compare" }, es: negMark(piEdges()), pqMark: { [src]: "compare" } })));

      for (let k = 0; k < n; k++) {
        const cand = pq();
        if (!cand.length) {
          const left = V.filter((x, v) => !done[v]).map(esc).join("、");
          r.push(frame(`S 外剩下的頂點 ${left} 的 d 都是 ∞：起點走不到它們，找不到可以取出的頂點，<b>提前結束</b>（u 維持 −1，break）。`, L.brk,
            snap({ es: negMark(piEdges()) })));
          break;
        }
        const u = cand[0], U = esc(V[u]);
        const tie = cand.filter((v) => d[v] === d[u]);
        const tieTxt = tie.length > 1 ? `（${tie.map((v) => esc(V[v])).join("、")} 平手都是 ${fmt(d[u])}，取順序在前的 ${U}）` : "";
        const others = cand.slice(1).map((v) => `${esc(V[v])} ${fmt(d[v])}`).join("、");
        done[u] = true; order.push(u);
        const row = { label: "取出 " + V[u], d: d.slice(), pi: pi.slice(), mark: { [u]: "found" } };
        for (let v = 0; v < n; v++) if (done[v] && v !== u) row.mark[v] = "muted";
        rows.push(row);
        r.push(frame(`第 ${k + 1} 次取出：S 外 d 最小的是 <b>${U}（${fmt(d[u])}）</b>${tieTxt}。${others ? `其他候選 ${others} 都不比它小；` : ""}${force ? "" : `任何還沒找到的路要先離開 S、經過某個 d ≥ ${fmt(d[u])} 的頂點，再加上 ≥ 0 的邊，不可能比 ${fmt(d[u])} 短，`}所以 d[${U}] = ${fmt(d[u])} <b>確定</b>，${U} 加入 S（綠色）。`, L.pick.concat(L.add),
          snap({ vs: { [u]: "active" }, es: negMark(piEdges()), pq: cand, pqMark: { [u]: "active" } })));
        const outs = A.filter((a) => a.u === u);
        const skipped = outs.filter((a) => done[a.v]).map((a) => esc(V[a.v]));
        const ups = [];
        outs.filter((a) => !done[a.v]).forEach((a) => {
          const v = a.v, Vn = esc(V[v]);
          const es = negMark(piEdges());
          let cap, line, vs;
          if (d[u] + a.w < d[v]) {
            const old = d[v];
            d[v] = d[u] + a.w; pi[v] = u;
            row.d[v] = d[v]; row.pi[v] = u; row.mark[v] = "new";
            ups.push(Vn);
            Object.assign(es, piEdges()); es[a.j] = "active";
            cap = `relax <b>${U}${und ? "—" : "→"}${Vn}（${fmt(a.w)}）</b>：d[${U}] + ${wp(a.w)} = ${fmt(d[u])} + ${wp(a.w)} = <b>${fmt(d[v])}</b> &lt; d[${Vn}] = ${fmt(old)}，經過 ${U} 比較近，<b>更新</b> d[${Vn}] = ${fmt(d[v])}、π[${Vn}] = ${U}${old === INF ? `（第一次走到 ${Vn}，放進 priority queue）` : "（heap 實作就是一次 decrease-key）"}。`;
            line = L.upd; vs = { [u]: "active", [v]: "new" };
          } else {
            es[a.j] = "compare";
            cap = `relax <b>${U}${und ? "—" : "→"}${Vn}（${fmt(a.w)}）</b>：d[${U}] + ${wp(a.w)} = ${fmt(d[u] + a.w)}，不比 d[${Vn}] = ${fmt(d[v])} 小，<b>不更新</b>。`;
            line = L.no; vs = { [u]: "active", [v]: "compare" };
          }
          r.push(frame(cap, line, snap({ vs, es, pqMark: { [v]: vs[v] === "new" ? "new" : "compare" } })));
        });
        if (!outs.length || outs.every((a) => done[a.v])) {
          r.push(frame(`${U} ${outs.length ? `的出邊都指向 S 裡的頂點（${skipped.join("、")}），它們已經確定，不用再 relax（程式的 !done[v] 條件）` : "沒有出邊，沒有東西可以 relax"}。`, L.no,
            snap({ vs: { [u]: "active" }, es: negMark(piEdges()) })));
        } else if (skipped.length) {
          // 指向 S 內的邊不畫成獨立的步驟，在最後一步的說明補一句
          const last = r.frames[r.frames.length - 1];
          last.caption += ` （${U} 指向 S 內 ${skipped.join("、")} 的邊直接略過：那些頂點已經確定。）`;
        }
      }

      // 結束：最短路徑樹
      const es = {}, vs = {};
      for (let v = 0; v < n; v++) vs[v] = d[v] === INF ? "muted" : "found";
      A.forEach((a) => { if (pi[a.v] === a.u) es[a.j] = "found"; });
      E.forEach((e, j) => { if (!es[j]) es[j] = "muted"; });
      const unreach = V.filter((x, v) => d[v] === INF).map(esc);
      const finalRow = { label: "最終", d: d.slice(), pi: pi.slice(), mark: {}, cls: "ok" };
      for (let v = 0; v < n; v++) finalRow.mark[v] = d[v] === INF ? "muted" : "found";
      rows.push(finalRow);
      const orderTxt = order.map((v) => esc(V[v])).join(" → ");
      if (!force) {
        r.push(frame(`全部取出完畢，取出順序 <b>${orderTxt}</b>（d 由小到大）。綠色的邊是 π 構成的<b>最短路徑樹</b>：從 ${esc(V[src])} 沿樹走到每個頂點就是一條最短路徑，d 就是最短距離${unreach.length ? `；${unreach.join("、")} 走不到，維持 ∞` : ""}。`, null,
          snap({ vs, es, pq: [], line1: "取出順序：" + order.map((v) => V[v]).join(" → "), line2: dist() })));
        return r.frames;
      }
      // 負邊：和 Bellman-Ford 比較
      const bf = bellman();
      negE.forEach((j) => { if (es[j] === "muted") es[j] = "removed"; });
      if (bf.neg || und) {
        r.push(frame(`${iconHTML("alert")} Dijkstra 照跑完會給出一組數字，但這張圖${und ? "是無向圖，負邊來回走就是負環" : "從起點走得到負環"}：Bellman-Ford 會回報負環，<b>最短距離沒有定義</b>，Dijkstra 的輸出完全沒有意義。`, null,
          snap({ vs, es, pq: [], line1: "Dijkstra 取出順序：" + order.map((v) => V[v]).join(" → "), line2: "Bellman-Ford：有負環，最短路徑沒有定義" })));
        return r.frames;
      }
      const wrong = [];
      const bfRow = { label: "正確 δ", d: bf.d.slice(), pi: new Array(n).fill(-1), mark: {}, cls: "warn" };
      for (let v = 0; v < n; v++) {
        if (bf.d[v] !== d[v]) { wrong.push(v); vs[v] = "removed"; finalRow.mark[v] = "removed"; bfRow.mark[v] = "removed"; }
      }
      rows.push(bfRow);
      const dcls = {};
      wrong.forEach((v) => (dcls[v] = "warn"));
      const wtxt = wrong.map((v) => `${esc(V[v])}（Dijkstra ${fmt(d[v])}、正確 ${fmt(bf.d[v])}）`).join("、");
      r.push(frame(wrong.length
        ? `${iconHTML("alert")} 和 Bellman-Ford 的正確答案比較（表格最後一列，π 欄不填）：<b>${wtxt}</b> 算錯了（紅色）。錯誤的源頭是負邊讓「已確定」的頂點之後又能變近，但它已經在 S 裡、不會再被更新，它的出邊也不會再 relax，錯誤就一路傳下去。`
        : `這張圖雖然有負邊，Dijkstra 的結果<b>剛好全對</b>（和 Bellman-Ford 一樣）。所以正確說法是「有負邊時 Dijkstra <b>可能</b>算錯」，不是「一定算錯」；沒有保證，就不能用。`, null,
        snap({ vs, es, pq: [], dcls, line1: "Dijkstra 取出順序：" + order.map((v) => V[v]).join(" → "), line2: wrong.length ? `算錯 ${wrong.length} 個頂點：` + wrong.map((v) => V[v]).join("、") : "這次剛好沒錯" })));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 S>A:4 A>B:2", value: PRESET.demo.text, width: 300 });
    const inS = ui.input(player, { placeholder: "起點", value: "S", width: 52 });
    inS.title = "起點";
    let lastKey = null, lastPos = null, lastDpos = null;
    function go(preset, autoplay, force) {
      if (preset) { inE.value = preset.text; inS.value = preset.s; und = preset.und; modeBtn.textContent = und ? "圖：無向" : "圖：有向"; }
      const g = parse(inE.value, inS.value);
      if (typeof g === "string") {
        const el = /起點/.test(g) ? inS : inE;
        el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
        V = []; E = []; A = []; pos = [];
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${g}`, line: null }], { autoplay: false });
        return null;
      }
      V = g.vs; E = g.edges; A = g.arcs; src = 0;
      const key = inE.value + "|" + inS.value + "|" + und;
      if (preset) { pos = V.map((x) => preset.pos[x]); dpos = preset.dl ? V.map((x) => preset.dl[x]) : placeD(); }
      else if (key === lastKey && lastPos) { pos = lastPos; dpos = lastDpos; }
      else { pos = layout(); dpos = placeD(); }
      lastKey = key; lastPos = pos; lastDpos = dpos;
      const hasNeg = E.some((e) => e.w < 0);
      const fr = hasNeg && !force ? explainNeg() : run(hasNeg);
      player.load(fr, { autoplay: autoplay !== false && fr.length > 1 });
      return fr;
    }
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, "圖：有向", () => {
      und = !und;
      modeBtn.textContent = und ? "圖：無向" : "圖：有向";
      go(null, false);
    }, "ghost");
    modeBtn.title = "有向：A>B 只能從 A 走到 B；無向：每條邊兩個方向都能走";
    ui.button(player, "負邊仍執行", () => go(null, true, true), "ghost").title = "有負邊時仍照跑 Dijkstra，最後和 Bellman-Ford 的正確答案比較";
    ui.button(player, "範例", () => go(PRESET.demo), "ghost");
    ui.button(player, "無向圖", () => go(PRESET.und), "ghost");
    ui.button(player, "負邊反例", () => go(PRESET.neg), "ghost");
    [inE, inS].forEach((el) => el.addEventListener("keydown", (ev) => ev.key === "Enter" && go()));

    const demo = go(PRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：每次從 priority queue（下方）取出 d 最小的頂點（橘色），它就加入 S（綠色），再 relax 它的出邊；藍色是沒有更新的邊，橘色的邊和紫色的值是這一步的更新。右側表格一列是一次取出後的 d / π。快捷例子：「無向圖」、「負邊反例」（先說明為什麼不適用，再按「負邊仍執行」比較對錯）。也可以自己輸入邊（格式 起點>終點:權重），用「圖：有向／無向」切換。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const circ = (id, label, x, y, st, sub) => ({ id, label: String(label), x, y, r: 18, state: st || "default", sub: sub || "" });
  function drawG(pre, P, Es, out, vst, vsub) {
    Object.keys(P).forEach((k) => out.nodes.push(circ(pre + k, k, P[k][0], P[k][1], vst && vst[k], vsub && vsub[k])));
    Es.forEach(([a, b, w, st, dash], j) => {
      out.edges.push({ from: pre + a, to: pre + b, state: st || "default", directed: true, dashed: !!dash });
      if (w !== null) out.labels.push(weightLabel(pre + "w" + j, P[a], P[b], fmt(w), st === "removed" ? "warn" : st === "found" ? "ok" : ""));
    });
  }
  const shift = (P, dx, dy) => Object.fromEntries(Object.entries(P).map(([k, [x, y]]) => [k, [x + dx, y + dy]]));

  // 圖 1：執行到一半時的三群頂點（和例子同一張圖、同樣的位置）
  figure("dijkstra-sets", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const P = shift(PRESET.demo.pos, 20, 10);
    drawG("", P, [["S", "A", 10, "muted"], ["S", "B", 3, "found"], ["S", "C", 8, "muted"], ["B", "A", 4, "visited"], ["B", "C", 2, "found"],
      ["A", "D", 2], ["C", "D", 7, "visited"], ["C", "E", 4, "visited"], ["D", "E", 1], ["B", "E", 9, "muted"]], out,
      { S: "found", B: "found", C: "found", A: "compare", D: "compare", E: "compare" });
    const DL = PRESET.demo.dl;
    const dv = { S: [0, "ok"], A: [7, "strong"], B: [3, "ok"], C: [5, "ok"], D: [12, "strong"], E: [9, "strong"] };
    Object.keys(DL).forEach((k) => out.labels.push({ id: "d" + k, x: P[k][0] + DL[k][0], y: P[k][1] + DL[k][1], text: "d=" + dv[k][0], cls: dv[k][1], anchor: DL[k][2] }));
    const dl = (id, x, y, t, cls) => out.labels.push({ id, x, y, text: t, cls: cls || "", anchor: "start" });
    dl("t1", 480, 90, "綠：S（已確定）", "ok");
    dl("t2", 480, 116, "S, B, C 的 d 不會再變");
    dl("t3", 480, 160, "藍：邊界上的候選", "strong");
    dl("t4", 480, 186, "A 7、E 9、D 12 在 priority queue");
    dl("t5", 480, 230, "下一個取出 A（7 最小）", "strong");
    dl("t6", 480, 256, "灰色的邊沒被採用");
    return { width: 760, height: 360, ...out };
  });

  // 圖 2：追蹤例子的圖與最短路徑樹
  figure("dijkstra-trace-graph", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const P = PRESET.demo.pos;
    const sp = new Set(["S>B", "B>A", "B>C", "A>D", "C>E"]);
    const Es = PRESET.demo.text.split(" ").map((t) => { const m = /^(\w)>(\w):(-?\d+)$/.exec(t); return [m[1], m[2], +m[3]]; });
    drawG("a", shift(P, 40, 40), Es.map(([a, b, w]) => [a, b, w]), out, { S: "compare" });
    drawG("b", shift(P, 470, 40), Es.map(([a, b, w]) => [a, b, w, sp.has(a + ">" + b) ? "found" : "muted"]), out,
      { S: "found", A: "found", B: "found", C: "found", D: "found", E: "found" });
    const dv = { S: 0, A: 7, B: 3, C: 5, D: 9, E: 9 };
    const DL = PRESET.demo.dl;
    Object.keys(P).forEach((k) => {
      const [x, y] = P[k];
      out.labels.push({ id: "bd" + k, x: x + 470 + DL[k][0], y: y + 40 + DL[k][1], text: "d=" + dv[k], cls: "ok", anchor: DL[k][2] });
    });
    out.labels.push({ id: "ta", x: 260, y: 22, text: "(a) 例子：有向圖，起點 S", cls: "strong" });
    out.labels.push({ id: "tb", x: 690, y: 22, text: "(b) 結果：最短路徑樹（綠）", cls: "strong" });
    return { width: 900, height: 400, ...out };
  });

  // 圖 3：正確性證明的示意
  figure("dijkstra-proof", () => {
    const out = { nodes: [], edges: [], labels: [] };
    out.nodes.push(circ("s", "s", 60, 150, "found"), circ("x", "x", 220, 150, "found"),
      circ("y", "y", 400, 150, "compare"), circ("u", "u", 600, 150, "active"));
    out.nodes.push({ id: "box", label: "", shape: "box", x: 140, y: 150, w: 250, h: 150, state: "ghost" });
    out.edges.push({ from: "s", to: "x", state: "found", directed: true, dashed: true });
    out.edges.push({ from: "x", to: "y", state: "active", directed: true });
    out.edges.push({ from: "y", to: "u", state: "compare", directed: true, dashed: true });
    const lb = (id, x, y, t, cls) => out.labels.push({ id, x, y, text: t, cls: cls || "" });
    lb("S", 140, 62, "集合 S（已確定）", "ok");
    lb("p1", 140, 125, "s ⇝ x 全在 S 裡", "");
    lb("p2", 310, 135, "x → y 跨出 S", "strong");
    lb("p3", 500, 135, "y ⇝ u：邊權 ≥ 0", "");
    lb("u1", 600, 108, "u 要被取出", "strong");
    lb("y1", 400, 192, "d[y] = δ(s, y)", "");
    lb("e1", 340, 250, "δ(s, u) ≥ δ(s, y) = d[y] ≥ d[u] ≥ δ(s, u)", "strong");
    lb("e2", 340, 276, "全部相等 → d[u] = δ(s, u)", "ok");
    return { width: 680, height: 296, ...out };
  });

  // 圖 4：每條邊加常數會改變最短路徑
  figure("dijkstra-add-constant", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const P = { s: [40, 160], a: [120, 60], b: [230, 60], t: [310, 160] };
    drawG("a", shift(P, 10, 20), [["s", "a", 1, "found"], ["a", "b", 1, "found"], ["b", "t", 1, "found"], ["s", "t", 4]], out, { s: "compare", t: "found" });
    drawG("b", shift(P, 390, 20), [["s", "a", 3], ["a", "b", 3], ["b", "t", 3], ["s", "t", 6, "found"]], out, { s: "compare", t: "found" });
    out.labels.push({ id: "ta", x: 185, y: 22, text: "(a) 原圖：s→a→b→t = 3 < 4", cls: "strong" });
    out.labels.push({ id: "tb", x: 565, y: 22, text: "(b) 每條邊 +2：9 > 6", cls: "strong" });
    out.labels.push({ id: "na", x: 185, y: 236, text: "最短路徑 3 條邊", cls: "ok" });
    out.labels.push({ id: "nb", x: 565, y: 236, text: "3 條邊的路多加 6，直達只多加 2", cls: "warn" });
    return { width: 740, height: 252, ...out };
  });
})();
