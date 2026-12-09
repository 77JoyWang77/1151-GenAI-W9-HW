/* =====================================================================
   Bellman-Ford 演算法 主題的視覺化
   - bf-run : 輸入有向加權邊（可含負邊）與邊的處理順序，逐輪逐邊 relax，
              右側表格記錄每一輪結束時的 d[] 與 π[]，第 |V| 輪檢查負環並把負環標紅
   - 靜態圖：負環的影響、relax、路徑與輪數、Dijkstra 反例、差分約束的 constraint graph
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/bellman-ford.c 原封不動取出（relax、bellmanFord、findNegCycle）
  const CODE = [
    "int relax(int u, int v, int w) {",
    "  if (d[u] != INF && d[u] + w < d[v]) {   /* 先到 u 再走 (u,v) 比較近 */",
    "    d[v] = d[u] + w;",
    "    pi[v] = u;",
    "    return 1;",
    "  }",
    "  return 0;               /* d[u] = ∞ 時不能 relax：∞ 加負數還是 ∞ */",
    "}",
    "",
    "int bellmanFord(int s) {",
    "  initSingleSource(s);",
    "  passes = 0;",
    "  for (int i = 1; i <= n - 1; i++) {      /* 最多 |V|-1 輪 */",
    "    int changed = 0;",
    "    for (int j = 0; j < m; j++)           /* 每一輪照順序 relax 每一條邊 */",
    "      if (relax(e[j].u, e[j].v, e[j].w)) changed = 1;",
    "    passes = i;",
    "    if (!changed) break;                  /* 整輪沒有更新：之後也不會再變，提前停止 */",
    "  }",
    "  for (int j = 0; j < m; j++)             /* 第 |V| 輪：還能變小就代表有負環 */",
    "    if (d[e[j].u] != INF && d[e[j].u] + e[j].w < d[e[j].v])",
    "      return 0;",
    "  return 1;                               /* 沒有負環，d[] 就是最短距離 */",
    "}",
    "",
    "int findNegCycle(int cyc[]) {",
    "  int x = -1;",
    "  for (int j = 0; j < m && x == -1; j++)",
    "    if (d[e[j].u] != INF && d[e[j].u] + e[j].w < d[e[j].v]) {",
    "      pi[e[j].v] = e[j].u;                /* 這條邊還能 relax：記下前驅 */",
    "      x = e[j].v;",
    "    }",
    "  if (x == -1) return 0;                  /* 沒有負環 */",
    "  for (int i = 0; i < n; i++) x = pi[x];  /* 沿 pi 往回走 |V| 步，一定已經走進環裡 */",
    "  int k = 0, y = x;",
    "  do {                                    /* 從 x 繞一圈回到 x，收集環上的頂點 */",
    "    cyc[k++] = y;",
    "    y = pi[y];",
    "  } while (y != x);",
    "  for (int i = 0; i < k / 2; i++) {       /* pi 是往回指的，倒過來才是前進方向 */",
    "    int t = cyc[i]; cyc[i] = cyc[k - 1 - i]; cyc[k - 1 - i] = t;",
    "  }",
    "  return k;",
    "}",
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const lnExact = (s) => CODE.findIndex((l) => l.trim() === s) + 1;
  const L = {
    init: [ln("initSingleSource(s);"), ln("passes = 0;")],
    round: [ln("for (int i = 1; i <= n - 1; i++)"), ln("int changed = 0;")],
    edge: [ln("for (int j = 0; j < m; j++)           /* 每一輪"), ln("if (relax(e[j].u, e[j].v, e[j].w)) changed = 1;")],
    test: ln("if (d[u] != INF && d[u] + w < d[v])"),
    upd: [ln("if (d[u] != INF && d[u] + w < d[v])"), ln("d[v] = d[u] + w;"), ln("pi[v] = u;")],
    no: [ln("if (d[u] != INF && d[u] + w < d[v])"), ln("不能 relax")],
    early: [ln("passes = i;"), ln("if (!changed) break;")],
    check: [ln("第 |V| 輪"), ln("if (d[e[j].u] != INF && d[e[j].u] + e[j].w < d[e[j].v])")],
    neg: [ln("第 |V| 輪") + 1, lnExact("return 0;")],
    ok: ln("return 1;                               /*"),
    walk: [ln("pi[e[j].v] = e[j].u;"), ln("for (int i = 0; i < n; i++) x = pi[x];")],
    cyc: [ln("do {"), ln("cyc[k++] = y;"), ln("} while (y != x);")],
  };
  L.upd.push(CODE.findIndex((l, i) => i >= ln("pi[v] = u;") && l.trim() === "return 1;") + 1);   /* relax() 裡的 return 1; */

  const W = 960, H = 462, MAXV = 8, MAXE = 13, INF = Infinity;
  const TX = 420, CX = 472, CW = 60, RY = 72, RH = 29;      // 表格位置
  const PRESET = {
    demo: { text: "A>C:2 C>D:3 B>A:-3 S>A:5 S>B:4 B>D:7 D>B:-1 A>D:6", s: "S",
      pos: { S: [45, 190], A: [165, 80], B: [165, 300], C: [330, 80], D: [330, 300] } },
    neg: { text: "S>A:3 A>B:2 B>C:-6 C>A:1 C>D:2 S>D:4", s: "S",
      pos: { S: [45, 170], A: [160, 70], B: [335, 70], C: [255, 250], D: [115, 320] } },
    good: { text: "S>A:2 S>C:6 A>B:-1 A>D:5 B>C:3 C>D:-2", s: "S",
      pos: { S: [40, 200], A: [120, 80], B: [200, 300], C: [270, 80], D: [340, 220] } },
    bad: { text: "C>D:-2 B>C:3 A>D:5 A>B:-1 S>C:6 S>A:2", s: "S",
      pos: { S: [40, 200], A: [120, 80], B: [200, 300], C: [270, 80], D: [340, 220] } },
  };
  const fmt = (x) => (x === INF ? "∞" : x === -INF ? "−∞" : x < 0 ? "−" + -x : String(x));
  const wp = (w) => (w < 0 ? "(" + fmt(w) + ")" : String(w));

  // 邊權標在線段中點旁，往「行進方向的左手邊」偏移：反向的兩條邊會落在線的兩側
  function weightLabel(id, p, q, text, cls, off) {
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const nx = dy / len, ny = -dx / len, dd = off || 13;
    return { id, x: mx + nx * dd, y: my + ny * dd, text, cls: cls || "", anchor: "middle" };
  }

  register("bf-run", function (root) {
    const player = new Player(root, {
      title: "Bellman-Ford 逐輪 relax",
      width: W, height: H, code: CODE, wide: true,
      legend: [["compare", "正在處理的邊（沒有更新）"], ["active", "這一步更新了 d、π"], ["new", "這一輪改過的值"], ["visited", "目前的 π 邊"], ["found", "最短路徑樹"], ["removed", "負環"]],
    });

    let V = [], E = [], src = 0, pos = [], perEdge = true;

    function parse(text, sText) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 S>A:4 A>B:-2（起點>終點:權重）。";
      if (toks.length > MAXE) return `最多 ${MAXE} 條邊，畫面才放得下。`;
      const names = [], es = [], seen = new Set();
      for (const t of toks) {
        const mm = /^([A-Za-z0-9])(?:->|>|-)([A-Za-z0-9]):(-?\d+)$/.exec(t);
        if (!mm) return `「${esc(t)}」格式不對，每條邊寫成「起點>終點:權重」，頂點名稱用一個英文字母或數字，例如 S>A:4、B>C:-3。`;
        const [, a, b, ws] = mm, w = +ws;
        if (a === b) return `「${esc(t)}」是自己連到自己（self-loop）。權重為負時本身就是負環、為正時永遠用不到，請拿掉。`;
        if (w < -99 || w > 99) return `「${esc(t)}」的權重請用 −99～99 的整數。`;
        if (seen.has(a + ">" + b)) return `邊 ${esc(a)}→${esc(b)} 重複輸入了（兩點之間同方向只能有一條邊）。`;
        seen.add(a + ">" + b);
        [a, b].forEach((x) => { if (!names.includes(x)) names.push(x); });
        es.push({ a, b, w });
      }
      if (names.length > MAXV) return `最多 ${MAXV} 個頂點（現在有 ${names.length} 個），表格才放得下。`;
      const s = sText.trim();
      if (!names.includes(s)) return `起點「${esc(s)}」不在圖上，請輸入邊裡出現過的頂點名稱（${names.map(esc).join("、")}）。`;
      const num = names.every((x) => /\d/.test(x));
      const rest = names.filter((x) => x !== s).sort((x, y) => (num ? +x - +y : x.localeCompare(y)));
      const vs = [s].concat(rest);
      return { vs, es: es.map((e) => ({ u: vs.indexOf(e.a), v: vs.indexOf(e.b), w: e.w })), s: 0 };
    }

    // 依「從起點出發最少幾條邊」分層排版；走不到的放最右邊
    function layout() {
      const n = V.length, lvl = new Array(n).fill(-1), q = [src];
      lvl[src] = 0;
      while (q.length) {
        const x = q.shift();
        E.forEach((e) => { if (e.u === x && lvl[e.v] < 0) { lvl[e.v] = lvl[x] + 1; q.push(e.v); } });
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
          const x = 45 + (mx ? (+k * 290) / mx : 0);
          const y = c.length === 1 ? 190 + (+k % 2 ? 40 : 0) : 70 + (i * 250) / (c.length - 1) + (+k % 2 ? 18 : 0);
          p[v] = [x, Math.min(y, 320)];
        });
      });
      return p;
    }

    // 每個頂點的 d 標籤放在離邊和邊權最遠的方位（上、下、四個斜角挑一個），避免壓在線上
    const CAND = [[0, -32, "middle"], [0, 34, "middle"], [22, -26, "start"], [22, 26, "start"], [-22, -26, "end"], [-22, 26, "end"]];
    function segDist(px, py, a, b) {
      const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / L2));
      return Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy);
    }
    function placeD() {
      const wl = E.map((e, j) => weightLabel("", pos[e.u], pos[e.v], "", ""));
      return pos.map((p) => {
        let best = CAND[0], bs = -1;
        CAND.forEach((c) => {
          const cx = p[0] + c[0] + (c[2] === "start" ? 20 : c[2] === "end" ? -20 : 0), cy = p[1] + c[1];   // 文字中心（約 40px 寬）
          const pts = [[cx - 18, cy], [cx, cy], [cx + 18, cy]];
          let sc = Infinity;
          pts.forEach(([x, y]) => {
            E.forEach((e) => { sc = Math.min(sc, segDist(x, y, pos[e.u], pos[e.v]) - 6); });
            wl.forEach((l) => { sc = Math.min(sc, Math.hypot(x - l.x, y - l.y) - 12); });
            pos.forEach((q) => { if (q !== p) sc = Math.min(sc, Math.hypot(x - q[0], y - q[1]) - 24); });
          });
          if (cy < 14 || cy > 336 || cx - 20 < 4 || cx + 20 > 410) sc -= 100;
          if (sc > bs + 0.5) { bs = sc; best = c; }
        });
        return best;
      });
    }
    let dpos = [];

    // ---------- 繪製 ----------
    // m: { rows:[{label, d, pi, mark:{v:state}, state}], vs:{v:state}, es:{j:state}, strip:{j:state}, d, pi, line1, line2 }
    function frame(caption, line, m) {
      const nodes = [], edges = [], labels = [];
      const n = V.length;
      for (let v = 0; v < n; v++) {
        nodes.push({ id: "v" + v, label: V[v], x: pos[v][0], y: pos[v][1], r: 20, state: m.vs[v] || "default" });
        const [dx, dy, an] = dpos[v];
        labels.push({ id: "d" + v, x: pos[v][0] + dx, y: pos[v][1] + dy, text: "d=" + fmt(m.d[v]), anchor: an, cls: m.vs[v] === "active" ? "strong" : "" });
      }
      E.forEach((e, j) => {
        const st = m.es[j] || "default";
        edges.push({ from: "v" + e.u, to: "v" + e.v, state: st, directed: true });
        labels.push(weightLabel("w" + j, pos[e.u], pos[e.v], fmt(e.w), st === "removed" ? "warn" : st === "found" ? "ok" : e.w < 0 ? "strong" : ""));
      });
      // 表格
      labels.push({ id: "th", x: TX, y: 22, text: "每一輪結束時的 d / π", cls: "title", anchor: "start" });
      for (let v = 0; v < n; v++) labels.push({ id: "ch" + v, x: CX + v * CW + CW / 2 - 2, y: 46, text: V[v], cls: "strong" });
      m.rows.forEach((row, i) => {
        const y = RY + i * RH;
        labels.push({ id: "rh" + i, x: TX, y, text: row.label, anchor: "start" });
        for (let v = 0; v < n; v++) {
          const t = row.d[v] === INF ? "∞" : fmt(row.d[v]) + "/" + (row.pi[v] < 0 ? "-" : V[row.pi[v]]);
          nodes.push({ id: `c${i}_${v}`, label: t, shape: "box", x: CX + v * CW + CW / 2 - 2, y, w: CW - 4, h: RH - 4, state: row.mark[v] || (row.state === "found" ? "found" : row.state === "muted" ? "muted" : "default") });
        }
      });
      // 邊的處理順序
      labels.push({ id: "sh", x: 18, y: 352, text: "邊的處理順序（每一輪都照這個順序）", cls: "title", anchor: "start" });
      E.forEach((e, j) => {
        nodes.push({ id: "s" + j, label: `${V[e.u]}→${V[e.v]} ${fmt(e.w)}`, shape: "box", x: 18 + j * 68 + 32, y: 382, w: 64, h: 28, state: m.strip[j] || "default" });
      });
      labels.push({ id: "l1", x: 18, y: 420, text: m.line1 || "", anchor: "start" });
      labels.push({ id: "l2", x: 18, y: 446, text: m.line2 || "", cls: "strong", anchor: "start" });
      return { nodes, edges, labels, caption, line };
    }

    function run() {
      const r = new Recorder(), n = V.length, m = E.length;
      const d = new Array(n).fill(INF), pi = new Array(n).fill(-1);
      d[src] = 0;
      const rows = [{ label: "初始", d: d.slice(), pi: pi.slice(), mark: {}, state: "" }];
      const piEdges = () => {
        const o = {};
        E.forEach((e, j) => { if (pi[e.v] === e.u) o[j] = "visited"; });
        return o;
      };
      const snap = (o) => Object.assign({ rows: rows.map((x) => ({ label: x.label, d: x.d.slice(), pi: x.pi.slice(), mark: Object.assign({}, x.mark), state: x.state })),
        vs: { [src]: "compare" }, es: piEdges(), strip: {}, d: d.slice(), pi: pi.slice(), line1: "", line2: "" }, o);
      const dist = () => "d = [" + V.map((x, v) => `${x}:${fmt(d[v])}`).join(", ") + "]";
      r.push(frame(`起點 <b>${esc(V[src])}</b>：d[${esc(V[src])}] = 0，其他頂點 d = ∞、π = 無（還不知道怎麼走到）。共 ${n} 個頂點、${m} 條邊，最多跑 |V| − 1 = ${n - 1} 輪，每一輪照下方的順序把 ${m} 條邊各 relax 一次。`, L.init,
        snap({ line1: `|V| = ${n}，|E| = ${m}：最多 ${n - 1} 輪 × ${m} 條邊 = ${(n - 1) * m} 次 relax`, line2: dist() })));
      let rounds = 0, stopped = false;
      for (let i = 1; i <= n - 1; i++) {
        rounds = i;
        const row = { label: `第 ${i} 輪`, d: d.slice(), pi: pi.slice(), mark: {}, state: "compare" };
        rows.push(row);
        let changed = false;
        const ups = [];
        for (let j = 0; j < m; j++) {
          const { u, v, w } = E[j], U = esc(V[u]), Vn = esc(V[v]);
          let cap, line, upd = false;
          if (d[u] === INF) {
            cap = `第 ${i} 輪第 ${j + 1} 條邊 <b>${U}→${Vn}（${fmt(w)}）</b>：d[${U}] = ∞，還沒有路走到 ${U}，<b>不能 relax</b>（∞ 加任何數還是 ∞，不能拿來更新）。`;
            line = L.no;
          } else if (d[u] + w < d[v]) {
            const old = d[v];
            d[v] = d[u] + w; pi[v] = u; changed = upd = true;
            row.d[v] = d[v]; row.pi[v] = u; row.mark[v] = "active";
            ups.push(`${Vn}：${fmt(old)} → ${fmt(d[v])}`);
            cap = `第 ${i} 輪第 ${j + 1} 條邊 <b>${U}→${Vn}（${fmt(w)}）</b>：d[${U}] + ${wp(w)} = ${fmt(d[u])} + ${wp(w)} = <b>${fmt(d[v])}</b> &lt; d[${Vn}] = ${fmt(old)}，先到 ${U} 再走這條邊比較近，<b>更新</b> d[${Vn}] = ${fmt(d[v])}、π[${Vn}] = ${U}。`;
            line = L.upd;
          } else {
            cap = `第 ${i} 輪第 ${j + 1} 條邊 <b>${U}→${Vn}（${fmt(w)}）</b>：d[${U}] + ${wp(w)} = ${fmt(d[u] + w)}，不比 d[${Vn}] = ${fmt(d[v])} 小，<b>不更新</b>。`;
            line = L.no;
          }
          if (perEdge) {
            const vs = { [src]: "compare", [u]: "compare", [v]: upd ? "active" : "compare" };
            const es = piEdges(); es[j] = upd ? "active" : "compare";
            r.push(frame(cap, line, snap({ vs, es, strip: { [j]: upd ? "active" : "compare" },
              line1: `第 ${i} 輪：處理第 ${j + 1} / ${m} 條邊，這一輪目前更新了 ${ups.length} 次`, line2: dist() })));
          }
          if (upd) row.mark[v] = "new";
        }
        row.state = "";
        if (!perEdge) {
          r.push(frame(`第 ${i} 輪照順序 relax 完 ${m} 條邊：${ups.length ? "更新了 " + ups.join("、") + "（表格紫色）。" : "<b>沒有任何更新</b>。"}${ups.length ? `第 ${i} 輪結束後，最短路徑只需要 ≤ ${i} 條邊的頂點一定已經正確。` : ""}`,
            changed ? L.edge : L.early, snap({ line1: `第 ${i} 輪結束`, line2: dist() })));
        }
        if (!changed) {
          stopped = i < n - 1;
          row.state = "muted";
          r.push(frame(`第 ${i} 輪 ${m} 條邊都 relax 過了，<b>沒有任何 d 變小</b>。下一輪看到的 d 跟這一輪完全一樣，結果也會一樣，所以之後永遠不會再變：${stopped ? `<b>提前停止</b>，省下後面 ${n - 1 - i} 輪。` : "這已經是最後一輪。"}依「第 P + 1 輪沒有改進」的定義，這張圖在這個邊順序下 <b>${i - 1} 輪就收斂</b>。`, L.early,
            snap({ line1: `實際跑了 ${i} 輪（最後一輪只是確認沒有變化）`, line2: dist() })));
          break;
        }
      }
      // 第 |V| 輪：檢查負環
      let bad = -1;
      for (let j = 0; j < m && bad < 0; j++) if (d[E[j].u] !== INF && d[E[j].u] + E[j].w < d[E[j].v]) bad = j;
      if (bad < 0) {
        const vs = {}, es = {};
        for (let v = 0; v < n; v++) vs[v] = d[v] === INF ? "muted" : "found";
        E.forEach((e, j) => { es[j] = pi[e.v] === e.u ? "found" : "muted"; });
        const unreach = V.filter((x, v) => d[v] === INF).map(esc);
        rows.push({ label: "檢查", d: d.slice(), pi: pi.slice(), mark: {}, state: "found" });
        r.push(frame(`第 |V| 輪檢查：把 ${m} 條邊再看一次，<b>沒有任何一條還能讓 d 變小</b>，代表從 ${esc(V[src])} 走得到的地方沒有負環，回傳 1。${stopped ? "（上一輪已經沒有更新，這次檢查一定通過。）" : ""}綠色的邊是 π 構成的<b>最短路徑樹</b>，d 就是最短距離${unreach.length ? `；${unreach.join("、")} 從起點走不到，維持 ∞` : ""}。`, [L.check[0], L.ok],
          snap({ vs, es, line1: `共跑了 ${rounds} 輪 + 1 次檢查`, line2: dist() })));
        return r.frames;
      }
      const { u, v, w } = E[bad];
      const row = { label: "檢查", d: d.slice(), pi: pi.slice(), mark: { [v]: "removed" }, state: "" };
      rows.push(row);
      r.push(frame(`${iconHTML("alert")} 第 |V| 輪檢查：邊 <b>${esc(V[u])}→${esc(V[v])}（${fmt(w)}）</b> 還能 relax：d[${esc(V[u])}] + ${wp(w)} = ${fmt(d[u] + w)} &lt; d[${esc(V[v])}] = ${fmt(d[v])}。沒有負環時 ${n - 1} 輪一定已經算完，還能變小只有一個原因：<b>從起點走得到一個負環</b>，回傳 0。`, L.neg,
        snap({ vs: { [u]: "compare", [v]: "removed" }, es: Object.assign(piEdges(), { [bad]: "removed" }), strip: { [bad]: "removed" }, line1: "bellmanFord() 回傳 0：有負環", line2: dist() })));
      // findNegCycle
      pi[v] = u;
      let x = v;
      for (let i = 0; i < n; i++) x = pi[x];
      const cyc = [];
      let y = x;
      do { cyc.push(y); y = pi[y]; } while (y !== x);
      cyc.reverse();
      r.push(frame(`找出負環：先記下 π[${esc(V[v])}] = ${esc(V[u])}，再從 ${esc(V[v])} 沿 π 往回走 |V| = ${n} 步，停在 <b>${esc(V[x])}</b>。走了 ${n} 步一定已經繞進 π 的環裡（π 鏈若不成環，最多 ${n - 1} 步就會回到起點），所以 ${esc(V[x])} 在環上。`, L.walk,
        snap({ vs: { [x]: "active" }, es: piEdges(), line1: "沿 π 往回走 |V| 步", line2: "" })));
      const cs = new Set(cyc), es = {}, vs = {};
      let sum = 0;
      for (let k = 0; k < cyc.length; k++) {
        const a = cyc[k], b = cyc[(k + 1) % cyc.length], j = E.findIndex((e) => e.u === a && e.v === b);
        es[j] = "removed"; sum += E[j].w;
      }
      cs.forEach((c) => (vs[c] = "removed"));
      const names = cyc.concat([cyc[0]]).map((c) => esc(V[c])).join(" → ");
      r.push(frame(`從 ${esc(V[x])} 沿 π 繞一圈回到自己，收集到環上的頂點，倒過來就是前進方向：<b>${names}</b>，權重總和 = ${fmt(sum)} &lt; 0。只要能走到這個環，就能一直繞圈讓距離無限變小，所以環上（以及環走得到的）頂點最短距離是 −∞，沒有意義。`, L.cyc,
        snap({ vs, es, strip: {}, line1: `負環：${cyc.concat([cyc[0]]).map((c) => V[c]).join(" → ")}`, line2: `權重總和 ${fmt(sum)}` })));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 S>A:4 A>B:-2", value: PRESET.demo.text, width: 300 });
    const inS = ui.input(player, { placeholder: "起點", value: "S", width: 52 });
    inS.title = "起點";
    let lastText = null, lastPos = null;
    function go(preset, autoplay) {
      if (preset) { inE.value = preset.text; inS.value = preset.s; }
      const g = parse(inE.value, inS.value);
      if (typeof g === "string") {
        const el = /起點/.test(g) ? inS : inE;
        el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
        V = []; E = []; pos = [];
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${g}`, line: null }], { autoplay: false });
        return null;
      }
      V = g.vs; E = g.es; src = g.s;
      const key = inE.value + "|" + inS.value;
      if (preset) pos = V.map((x) => preset.pos[x]);
      else if (key === lastText && lastPos) pos = lastPos;
      else pos = layout();
      lastText = key; lastPos = pos;
      dpos = placeD();
      const fr = run();
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, "顯示：逐邊", () => {
      perEdge = !perEdge;
      modeBtn.textContent = perEdge ? "顯示：逐邊" : "顯示：逐輪";
      if (V.length) go(null, false);
    }, "ghost");
    modeBtn.title = "逐邊：每 relax 一條邊一步；逐輪：每一輪一步";
    ui.button(player, "範例", () => go(PRESET.demo), "ghost");
    ui.button(player, "有負環", () => go(PRESET.neg), "ghost");
    ui.button(player, "順序好", () => go(PRESET.good), "ghost");
    ui.button(player, "順序壞", () => go(PRESET.bad), "ghost");
    [inE, inS].forEach((el) => el.addEventListener("keydown", (ev) => ev.key === "Enter" && go()));

    const demo = go(PRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：每一步 relax 一條邊（下方藍框），橘色表示這一步更新了 d 和 π，紫色是這一輪改過的值；右側表格一列是一輪結束時的 d / π。快捷例子：「有負環」看第 |V| 輪怎麼抓到負環並標紅；「順序好／順序壞」是同一張圖換邊的順序，比較需要幾輪。也可以自己輸入邊（格式 起點>終點:權重，順序就是 relax 的順序）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const circ = (id, label, x, y, st, sub) => ({ id, label: String(label), x, y, r: 18, state: st || "default", sub: sub || "" });
  // P: {name:[x,y]}, E: [[a,b,w,state]]
  function drawG(pre, P, E, out, vst, vsub) {
    Object.keys(P).forEach((k) => out.nodes.push(circ(pre + k, k, P[k][0], P[k][1], vst && vst[k], vsub && vsub[k])));
    E.forEach(([a, b, w, st], j) => {
      out.edges.push({ from: pre + a, to: pre + b, state: st || "default", directed: true });
      out.labels.push(weightLabel(pre + "w" + j, P[a], P[b], fmt(w), st === "removed" ? "warn" : st === "found" ? "ok" : ""));
    });
  }
  const shift = (P, dx, dy) => Object.fromEntries(Object.entries(P).map(([k, [x, y]]) => [k, [x + dx, y + dy]]));

  // 圖 1：負環走得到／走不到
  figure("bellman-ford-neg-cycle", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const P = { S: [30, 230], A: [130, 50], B: [270, 50], C: [200, 150], D: [310, 230] };
    drawG("a", shift(P, 10, 30), [["S", "A", 2], ["A", "B", 1, "removed"], ["B", "C", -3, "removed"], ["C", "A", 1, "removed"], ["C", "D", 2]], out,
      { S: "compare", A: "removed", B: "removed", C: "removed", D: "removed" }, { S: "0", A: "−∞", B: "−∞", C: "−∞", D: "−∞" });
    drawG("b", shift(P, 370, 30), [["S", "D", 4, "found"], ["A", "B", 1, "removed"], ["B", "C", -3, "removed"], ["C", "A", 1, "removed"], ["C", "D", 2]], out,
      { S: "compare", A: "muted", B: "muted", C: "muted", D: "found" }, { S: "0", A: "∞", B: "∞", C: "∞", D: "4" });
    out.labels.push({ id: "ta", x: 180, y: 18, text: "(a) 從 S 走得到負環", cls: "strong" });
    out.labels.push({ id: "tb", x: 540, y: 18, text: "(b) 負環和 S 不相連", cls: "strong" });
    out.labels.push({ id: "na", x: 180, y: 322, text: "環 A→B→C→A 總和 −1：A、B、C、D 都是 −∞", cls: "warn" });
    out.labels.push({ id: "nb", x: 540, y: 322, text: "S 走不到環：d[D] = 4 照常有定義", cls: "ok" });
    return { width: 720, height: 340, ...out };
  });

  // 圖 2：relax 一條邊的兩種結果
  figure("bellman-ford-relax", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const row = (k, y, du, dv, after, st, note, cls) => {
      out.nodes.push(circ(k + "u1", "u", 60, y, "compare", "d=" + du), circ(k + "v1", "v", 200, y, "default", "d=" + dv));
      out.edges.push({ from: k + "u1", to: k + "v1", directed: true, state: "compare" });
      out.labels.push(weightLabel(k + "w1", [60, y], [200, y], "2", ""));
      out.labels.push({ id: k + "ar", x: 285, y, text: "relax →", cls: "strong" });
      out.nodes.push(circ(k + "u2", "u", 370, y, "compare", "d=" + du), circ(k + "v2", "v", 510, y, st, "d=" + after));
      out.edges.push({ from: k + "u2", to: k + "v2", directed: true, state: st === "active" ? "active" : "compare" });
      out.labels.push(weightLabel(k + "w2", [370, y], [510, y], "2", ""));
      out.labels.push({ id: k + "n", x: 560, y: y - 8, text: note[0], anchor: "start", cls });
      out.labels.push({ id: k + "m", x: 560, y: y + 12, text: note[1], anchor: "start" });
    };
    row("a", 60, 3, 9, 5, "active", ["(a) 3 + 2 = 5 < 9", "更新，π[v] = u"], "ok");
    row("b", 170, 3, 4, 4, "default", ["(b) 3 + 2 = 5 ≥ 4", "不變"], "");
    return { width: 700, height: 222, ...out };
  });

  // 圖 3：最短路徑有 k 條邊 → 第 k 輪後一定正確
  figure("bellman-ford-path-rounds", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const xs = [50, 190, 330, 470, 610];
    const nm = ["s", "v1", "v2", "v3", "v4"], ws = [3, -1, 4, -2];
    xs.forEach((x, i) => out.nodes.push(circ("p" + i, nm[i], x, 80, i === 0 ? "compare" : "found")));
    for (let i = 0; i < 4; i++) {
      out.edges.push({ from: "p" + i, to: "p" + (i + 1), directed: true, state: "found" });
      out.labels.push(weightLabel("pw" + i, [xs[i], 80], [xs[i + 1], 80], fmt(ws[i]), "ok"));
      out.labels.push({ id: "pr" + i, x: xs[i + 1], y: 128, text: `第 ${i + 1} 輪後`, cls: "strong" });
      out.labels.push({ id: "pd" + i, x: xs[i + 1], y: 152, text: `d[${nm[i + 1]}] 正確`, cls: "" });
    }
    out.labels.push({ id: "p0", x: 50, y: 128, text: "一開始", cls: "strong" });
    out.labels.push({ id: "p1", x: 50, y: 152, text: "d[s] = 0", cls: "" });
    out.labels.push({ id: "pt", x: 330, y: 22, text: "s 到 v4 的最短路徑（4 條邊，最多 |V| − 1 條）", cls: "strong" });
    out.labels.push({ id: "pn", x: 330, y: 190, text: "第 i 輪一定會 relax 到 (v(i−1), vi)，那時 d[v(i−1)] 已經正確", cls: "" });
    return { width: 680, height: 210, ...out };
  });

  // 圖 4：Dijkstra 遇到負邊的反例（d 值標在頂點右邊，避開邊）
  figure("bellman-ford-dijkstra-counter", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const P = { S: [40, 120], A: [200, 50], B: [200, 190] };
    drawG("a", shift(P, 20, 30), [["S", "A", 2, "found"], ["S", "B", 3, "found"], ["B", "A", -2, "removed"]], out,
      { S: "found", A: "removed", B: "found" }, { S: "0" });
    drawG("b", shift(P, 390, 30), [["S", "A", 2], ["S", "B", 3, "found"], ["B", "A", -2, "found"]], out,
      { S: "compare", A: "found", B: "found" }, { S: "0" });
    const dl = (id, x, y, t, cls) => out.labels.push({ id, x, y, text: t, anchor: "start", cls });
    dl("da", 246, 80, "d = 2（錯）", "warn"); dl("db", 246, 220, "d = 3", "");
    dl("dc", 616, 80, "d = 1", "ok"); dl("dd", 616, 220, "d = 3", "");
    out.labels.push({ id: "ta", x: 150, y: 20, text: "(a) Dijkstra", cls: "strong" });
    out.labels.push({ id: "tb", x: 520, y: 20, text: "(b) Bellman-Ford", cls: "strong" });
    out.labels.push({ id: "na", x: 150, y: 268, text: "先取出 A（d = 2 最小）就定案", cls: "warn" });
    out.labels.push({ id: "nb", x: 150, y: 290, text: "之後 B→A 給出 1 也不再改", cls: "warn" });
    out.labels.push({ id: "nc", x: 520, y: 268, text: "S→B→A = 3 − 2 = 1", cls: "ok" });
    out.labels.push({ id: "nd", x: 520, y: 290, text: "δ(S, A) = 1", cls: "" });
    return { width: 720, height: 306, ...out };
  });

  // 圖 5：差分約束的 constraint graph
  figure("bellman-ford-constraint-graph", () => {
    const out = { nodes: [], edges: [], labels: [] };
    const P = { v0: [180, 120], v1: [40, 40], v2: [320, 40], v3: [180, 250] };
    const mk = (pre, dx, c, st, vsub, vst) => {
      const Q = shift(P, dx, 30);
      Object.keys(Q).forEach((k) => {
        out.nodes.push(circ(pre + k, k, Q[k][0], Q[k][1], (vst || {})[k] || (k === "v0" ? "compare" : "default")));
        if (vsub[k]) out.labels.push({ id: pre + "d" + k, x: Q[k][0], y: Q[k][1] + (k === "v3" ? 32 : -30), text: vsub[k], cls: "ok" });   // δ 標在外側，避開邊
      });
      [["v0", "v1", 0], ["v0", "v2", 0], ["v0", "v3", 0]].forEach(([a, b, w], j) => {
        out.edges.push({ from: pre + a, to: pre + b, directed: true, state: "muted", dashed: true });
        out.labels.push(weightLabel(pre + "z" + j, Q[a], Q[b], String(w), ""));
      });
      [["v2", "v1", 3], ["v3", "v2", -2], ["v1", "v3", c]].forEach(([a, b, w], j) => {
        out.edges.push({ from: pre + a, to: pre + b, directed: true, state: st });
        out.labels.push(weightLabel(pre + "c" + j, Q[a], Q[b], fmt(w), st === "removed" ? "warn" : "strong", 14));
      });
    };
    mk("a", 10, -2, "removed", { v0: "", v1: "", v2: "", v3: "" }, { v1: "removed", v2: "removed", v3: "removed" });
    mk("b", 390, -1, "found", { v0: "", v1: "δ=0", v2: "δ=−3", v3: "δ=−1" });
    out.labels.push({ id: "ta", x: 190, y: 18, text: "(a) x3 − x1 ≤ −2：無解", cls: "strong" });
    out.labels.push({ id: "tb", x: 570, y: 18, text: "(b) x3 − x1 ≤ −1：有解", cls: "strong" });
    out.labels.push({ id: "na", x: 190, y: 334, text: "v1→v3→v2→v1 = −2 − 2 + 3 = −1 < 0", cls: "warn" });
    out.labels.push({ id: "nb", x: 570, y: 334, text: "環總和 0，x = (0, −3, −1)", cls: "ok" });
    return { width: 760, height: 352, ...out };
  });
})();
