/* =====================================================================
   Articulation Points & Biconnected Components（關節點與雙連通元件）主題的視覺化
   - ap-bicon : 輸入無向圖的邊與起點，逐步 DFS 填 dfn、回溯時更新 low，
                畫出 tree edge／back edge（虛線），判定關節點與 bridge，
                用邊 stack pop 出每個雙連通元件並上色
   - 靜態圖：ap-definition、ap-dfs-tree、ap-root-rule、ap-components
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/data-structures/articulation-point.c 的 bicon() 原封不動取出
  const CODE = [
    "void bicon(int u, int v) {               /* v：u 在 DFS 樹上的父節點，根傳 -1 */",
    "  int children = 0;",
    "  dfn[u] = low[u] = ++num;",
    "  for (Node *p = list[u]; p != NULL; p = p->next) {",
    "    int w = p->v;",
    "    if (w == v) continue;                /* 回到父節點的那條是 tree edge 本身，不是 back edge */",
    "    if (dfn[w] == 0) {                   /* (u, w) 是 tree edge */",
    "      push(u, w);",
    "      children++;",
    "      bicon(w, u);",
    "      low[u] = MIN2(low[u], low[w]);",
    "      if (low[w] >= dfn[u]) {            /* w 的子樹只能經過 u 才到得了外面 */",
    "        if (v != -1) isAP[u] = 1;        /* 根另外判斷 */",
    "        if (low[w] > dfn[u]) printf(\"bridge (%d, %d)\\n\", u, w);",
    "        int x, y;",
    "        printf(\"component:\");",
    "        do {                             /* pop 到 (u, w) 為止，這些邊是一個元件 */",
    "          pop(&x, &y);",
    "          printf(\" (%d,%d)\", x, y);",
    "        } while (!(x == u && y == w));",
    "        printf(\"\\n\");",
    "        nComp++;",
    "      }",
    "    } else if (dfn[w] < dfn[u]) {        /* 往祖先的 back edge；另一頭來的同一條邊不再 push */",
    "      push(u, w);",
    "      low[u] = MIN2(low[u], dfn[w]);",
    "    }",
    "  }",
    "  if (v == -1 && children >= 2)          /* 根：有兩個以上子節點才是關節點 */",
    "    isAP[u] = 1;",
    "}"
  ];
  const ln = (s, from) => CODE.findIndex((l, i) => i >= (from || 0) && l.includes(s)) + 1;
  const L_BACK = ln("} else if (dfn[w] < dfn[u])");
  const L = {
    enter: [ln("int children = 0;"), ln("dfn[u] = low[u] = ++num;")],
    tree: [ln("if (dfn[w] == 0)"), ln("push(u, w);"), ln("children++;"), ln("bicon(w, u);")],
    back: [L_BACK, ln("push(u, w);", L_BACK), ln("low[u] = MIN2(low[u], dfn[w]);")],
    ret: [ln("low[u] = MIN2(low[u], low[w]);"), ln("if (low[w] >= dfn[u])")],
    ap: [ln("if (v != -1) isAP[u] = 1;")],
    bridge: [ln("if (low[w] > dfn[u]) printf")],
    pop: [ln("do {"), ln("pop(&x, &y);"), ln("} while")],
    root: [ln("if (v == -1 && children >= 2)"), ln("isAP[u] = 1;", ln("if (v == -1 && children >= 2)"))],
  };

  const W = 780, H = 480, MAXV = 10, MAXE = 16;
  const COMP = ["g1", "g2", "g3", "g4", "g5", "g6"];   // 各元件輪流用的分組色 tone（CLAUDE.md 9.4）；超過 6 個時循環，並在邊上標元件編號
  const PRESET = {
    demo: { text: "0-1 0-2 1-2 1-3 3-4 3-5 4-5 4-6 6-7 6-8 7-8 0-9", start: 0,
      pos: [[70, 140], [165, 80], [165, 205], [265, 80], [360, 140], [265, 205], [445, 140], [525, 80], [525, 205], [70, 262]] },
    exam: { text: "0-1 0-3 1-3 3-2 2-6 2-5 5-6 5-4 4-7 4-8 7-8", start: 0,
      pos: [[60, 135], [130, 65], [130, 205], [235, 135], [400, 135], [320, 205], [320, 65], [500, 70], [500, 205]] },
    tree: { text: "0-1 0-2 1-3 1-4 2-5", start: 0,
      pos: [[280, 50], [180, 130], [380, 130], [120, 220], [240, 220], [380, 220]] },
    cycle: { text: "0-1 1-2 2-3 3-4 4-5 5-0 0-3", start: 0,
      pos: [[200, 60], [360, 60], [450, 150], [360, 245], [200, 245], [110, 150]] },
  };
  const ellipse = (n) => Array.from({ length: n }, (_, k) => {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
    return [290 + 225 * Math.cos(a), 155 + 105 * Math.sin(a)];
  });
  const key = (a, b) => (a < b ? a + "-" + b : b + "-" + a);

  register("ap-bicon", function (root) {
    const player = new Player(root, {
      title: "Articulation Points & Biconnected Components 關節點與雙連通元件",
      width: W, height: H, code: CODE, wide: true,
      legend: [["compare", "目前所在的頂點／邊"], ["active", "還在遞迴中的祖先"], ["found", "tree edge（虛線是 back edge）"], ["removed", "關節點"], ["new", "剛 push／剛更新的 low"], ["g1", "邊的分組色 = 所屬元件（右欄 B1、B2…）"]],
    });

    let n = 0, edges = [], adj = [], pos = [];

    function parse(text, startText) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 0-1 1-2。";
      if (toks.length > MAXE) return `最多 ${MAXE} 條邊，邊 stack 和表格才放得下。`;
      const seen = new Set(), es = [];
      let mx = 0;
      for (const t of toks) {
        const m = /^(\d+)-(\d+)$/.exec(t);
        if (!m) return `「${esc(t)}」格式不對，每條邊要寫成「頂點-頂點」，例如 2-5。`;
        const a = +m[1], b = +m[2];
        if (a >= MAXV || b >= MAXV) return `頂點編號請用 0～${MAXV - 1}（最多 ${MAXV} 個頂點）：「${esc(t)}」超出範圍。`;
        if (a === b) return `「${esc(t)}」是自己連到自己（self-loop），這裡只處理簡單圖。`;
        const k = key(a, b);
        if (seen.has(k)) return `邊 ${k} 重複輸入了（這裡只處理簡單圖，沒有平行邊）。`;
        seen.add(k); es.push([Math.min(a, b), Math.max(a, b)]); mx = Math.max(mx, a, b);
      }
      const st = startText.trim(), s = Number(st);
      if (!/^\d+$/.test(st) || s > mx) return `起點請輸入 0～${mx} 之間的頂點編號。`;
      return { n: mx + 1, es, s };
    }

    function setGraph(g, p) {
      n = g.n; edges = g.es;
      adj = Array.from({ length: n }, () => []);
      edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
      adj.forEach((l) => l.sort((x, y) => x - y));    // 相鄰點由小到大
      pos = p || ellipse(n);
    }

    // ---------- 繪製 ----------
    // m：{ nst, est: {key: state}, dash: Set, dfn, low, ap, bridges, stack, stHi, cur, lowHi, comps, showComps }
    function frame(caption, line, m) {
      const nodes = [], es = [], labels = [];
      for (let v = 0; v < n; v++) {
        const sub = m.dfn[v] ? `${m.dfn[v]}/${m.low[v]}` : "";
        nodes.push({ id: "v" + v, label: String(v), x: pos[v][0], y: pos[v][1], r: 19,
          state: m.ap[v] ? "removed" : (m.nst[v] || (adj[v].length ? "default" : "muted")), sub });
      }
      edges.forEach(([a, b]) => {
        const k = key(a, b);
        const ci = m.ecomp ? m.ecomp[k] : undefined;     // 已 pop 成元件的邊：用分組色 tone
        es.push({ from: "v" + a, to: "v" + b, state: m.est[k] || "muted", tone: ci === undefined ? undefined : COMP[ci % COMP.length], dashed: m.dash.has(k) });
        if (ci !== undefined && ci >= COMP.length) {   // 顏色循環使用後，在邊上寫元件編號，不只靠顏色分辨
          const [x1, y1] = pos[a], [x2, y2] = pos[b], len = Math.hypot(x2 - x1, y2 - y1) || 1;
          let ox = -(y2 - y1) / len * 14, oy = (x2 - x1) / len * 14;
          if (oy < 0) { ox = -ox; oy = -oy; }               // 標在邊的下方（bridge 標在上方）
          labels.push({ id: "eb" + k, x: (x1 + x2) / 2 + ox, y: (y1 + y2) / 2 + oy, text: "B" + (ci + 1) });
        }
      });
      m.bridges.forEach(([a, b], i) => {
        const [x1, y1] = pos[a], [x2, y2] = pos[b], len = Math.hypot(x2 - x1, y2 - y1) || 1;
        let ox = -(y2 - y1) / len * 14, oy = (x2 - x1) / len * 14;
        if (oy > 0) { ox = -ox; oy = -oy; }                 // 標在邊的上方
        labels.push({ id: "br" + i, x: (x1 + x2) / 2 + ox, y: (y1 + y2) / 2 + oy, text: "bridge", cls: "warn" });
      });
      // dfn / low 表
      const TY = 340, CX = (i) => 118 + i * 48;
      [["vertex", "頂點", TY], ["dfn", "dfn", TY + 36], ["low", "low", TY + 72]].forEach(([id, t, y]) =>
        labels.push({ id: "th" + id, x: 84, y, text: t, cls: "title", anchor: "end" }));
      for (let v = 0; v < n; v++) {
        const cur = v === m.cur;
        nodes.push({ id: "tv" + v, label: String(v), shape: "box", x: CX(v), y: TY, w: 40, h: 28,
          state: m.ap[v] ? "removed" : cur ? "compare" : "default" });
        nodes.push({ id: "td" + v, label: m.dfn[v] ? String(m.dfn[v]) : "", shape: "box", x: CX(v), y: TY + 36, w: 40, h: 28,
          state: cur ? "compare" : m.dfn[v] ? "default" : "ghost" });
        nodes.push({ id: "tl" + v, label: m.dfn[v] ? String(m.low[v]) : "", shape: "box", x: CX(v), y: TY + 72, w: 40, h: 28,
          state: v === m.lowHi ? "new" : cur ? "compare" : m.dfn[v] ? "default" : "ghost" });
      }
      const apList = []; for (let v = 0; v < n; v++) if (m.ap[v]) apList.push(v);
      labels.push({ id: "res", x: 40, y: 458, anchor: "start", cls: "strong",
        text: `關節點：${apList.join(" ") || "（目前沒有）"}　bridge：${m.bridges.map(([a, b]) => `(${a},${b})`).join(" ") || "（目前沒有）"}` });
      // 右欄：邊 stack 或元件清單
      const SX = 672;
      if (m.showComps) {
        labels.push({ id: "sname", x: SX, y: 28, text: `雙連通元件（${m.comps.length} 個）`, cls: "title" });
        m.comps.slice(0, 10).forEach((c, i) => {
          nodes.push({ id: "cb" + i, label: "B" + (i + 1), shape: "box", x: 604, y: 62 + i * 27, w: 38, h: 22, state: "default", tone: COMP[i % COMP.length] });
          labels.push({ id: "cl" + i, x: 630, y: 62 + i * 27, text: "{" + c.vs.join(", ") + "}", anchor: "start" });
        });
        if (m.comps.length > 10) labels.push({ id: "cmore", x: SX, y: 62 + 10 * 27, text: `…還有 ${m.comps.length - 10} 個` });
      } else {
        labels.push({ id: "sname", x: SX, y: 28, text: "邊 stack（上方是 top）", cls: "title" });
        const show = m.stack.slice(-10), hidden = m.stack.length - show.length;
        show.forEach(([a, b, id], k) => {
          const idx = hidden + k;
          nodes.push({ id: "s" + id, label: `(${a},${b})`, shape: "box", x: SX, y: 300 - k * 27, w: 100, h: 23,
            state: m.stHi && m.stHi[idx] ? m.stHi[idx] : "default" });
        });
        if (!m.stack.length) labels.push({ id: "sempty", x: SX, y: 300, text: "（空）" });
        if (hidden > 0) labels.push({ id: "smore", x: SX, y: 330, text: `下面還有 ${hidden} 條` });
      }
      return { nodes, edges: es, labels, caption, line };
    }

    // ---------- 演算法：照 bicon() 一步一步記錄 ----------
    function run(s) {
      const r = new Recorder();
      const dfn = new Array(n).fill(0), low = new Array(n).fill(0), ap = new Array(n).fill(false);
      const nst = {}, est = {}, ecomp = {}, dash = new Set(), bridges = [], stack = [], comps = [];
      let num = 0, sid = 0;
      const snap = (o) => Object.assign({ nst: Object.assign({}, nst), est: Object.assign({}, est), ecomp: Object.assign({}, ecomp), dash: new Set(dash),
        dfn: dfn.slice(), low: low.slice(), ap: ap.slice(), bridges: bridges.slice(), stack: stack.slice(), comps: comps.slice(),
        cur: -1, lowHi: -1, stHi: null, showComps: false }, o);
      const topHi = (st) => { const h = []; h[stack.length - 1] = st; return h; };

      function bicon(u, v) {
        let children = 0;
        dfn[u] = low[u] = ++num;
        nst[u] = "compare";
        if (v === -1) {
          r.push(frame(`從頂點 <b>${u}</b> 開始 DFS（它是這棵 DFS 樹的<b>根</b>）：dfn[${u}] = low[${u}] = ${num}。相鄰點依編號由小到大：${adj[u].join("、") || "（沒有）"}。`, L.enter, snap({ cur: u, lowHi: u })));
        } else {
          r.push(frame(`${v} 的相鄰點 <b>${u}</b> 還沒拜訪：(${v}, ${u}) 是 <b>tree edge</b>，push 進邊 stack，呼叫 bicon(${u}, ${v})。dfn[${u}] = low[${u}] = ${num}（第 ${num} 個被拜訪）。`, L.tree.concat(L.enter), snap({ cur: u, lowHi: u, stHi: topHi("new") })));
          est[key(v, u)] = "found";
        }
        for (const w of adj[u]) {
          if (w === v) continue;
          const k = key(u, w);
          if (dfn[w] === 0) {
            stack.push([u, w, sid++]); est[k] = "compare"; children++;
            nst[u] = "active";
            bicon(w, u);
            // 回到 u
            nst[w] = "visited"; nst[u] = "compare";
            const old = low[u];
            low[u] = Math.min(low[u], low[w]);
            const upd = low[u] < old ? `low[${u}] 從 ${old} 更新成 <b>${low[u]}</b>` : `low[${u}] 維持 ${low[u]}`;
            if (low[w] >= dfn[u]) {
              const isRoot = v === -1, br = low[w] > dfn[u];
              if (!isRoot) ap[u] = true;
              if (br) bridges.push([u, w]);
              // 要 pop 的範圍：從 top 到 (u, w)
              let j = stack.length - 1; while (!(stack[j][0] === u && stack[j][1] === w)) j--;
              const hi = []; for (let t = j; t < stack.length; t++) hi[t] = "removed";
              const why = `low[${w}] = ${low[w]} ${br ? ">" : "="} dfn[${u}] = ${dfn[u]}`;
              const apTxt = isRoot ? `${u} 是根，先不用這條規則判斷，等最後數子節點；` : `<b>${u} 是關節點</b>（拿掉 ${u}，${w} 那棵子樹就斷開）；`;
              const brTxt = br ? `而且是嚴格大於，連 ${u} 都爬不回去，<b>(${u}, ${w}) 是 bridge</b>；` : "";
              r.push(frame(`回到 ${u}：${upd}。判斷子節點 ${w}：${why}，${w} 的子樹爬不到 ${u} 的上面。${apTxt}${brTxt}從 stack 頂端 pop 到 (${u}, ${w}) 為止（紅色），這 ${stack.length - j} 條邊是一個雙連通元件。`,
                L.ret.concat(isRoot ? [] : L.ap, br ? L.bridge : [], L.pop), snap({ cur: u, lowHi: low[u] < old ? u : -1, stHi: hi })));
              const popped = stack.splice(j), vs = new Set();
              popped.forEach(([a, b]) => { est[key(a, b)] = "default"; ecomp[key(a, b)] = comps.length; vs.add(a); vs.add(b); });   // 元件用分組色 tone 表示，不借狀態色
              comps.push({ vs: [...vs].sort((a, b) => a - b), es: popped.map(([a, b]) => `(${a},${b})`) });
              r.push(frame(`第 ${comps.length} 個雙連通元件 B${comps.length} = {${comps[comps.length - 1].vs.join(", ")}}，邊 ${comps[comps.length - 1].es.join(" ")}。${br ? "bridge 自己就是一個只有 2 個頂點、1 條邊的元件。" : ""}${u} 留在 stack 外面的其他邊之中，之後還會出現在別的元件裡：<b>關節點可以同時屬於好幾個元件</b>。`, L.pop, snap({ cur: u })));
            } else {
              r.push(frame(`回到 ${u}：${upd}。判斷子節點 ${w}：low[${w}] = ${low[w]} &lt; dfn[${u}] = ${dfn[u]}，${w} 的子樹有 back edge 繞到 ${u} 的上面，拿掉 ${u} 它還連得回去，這個子節點不讓 ${u} 成為關節點；stack 先不動。`, L.ret, snap({ cur: u, lowHi: low[u] < old ? u : -1 })));
            }
          } else if (dfn[w] < dfn[u]) {
            stack.push([u, w, sid++]); est[k] = "found"; dash.add(k);
            const old = low[u];
            low[u] = Math.min(low[u], dfn[w]);
            r.push(frame(`${w} 已經拜訪過、又不是父節點 ${v}，而且 dfn[${w}] = ${dfn[w]} &lt; dfn[${u}] = ${dfn[u]}：(${u}, ${w}) 是往祖先的 <b>back edge</b>（虛線），push 進 stack。low[${u}] = min(${old}, dfn[${w}] = ${dfn[w]}) = <b>${low[u]}</b>${low[u] < old ? "，變小了" : "，沒有變"}。`, L.back, snap({ cur: u, lowHi: u, stHi: topHi("new") })));
          }
          // dfn[w] > dfn[u]：w 是子孫，這條 back edge 已經從 w 那頭 push 過，不重複處理
        }
        if (v === -1) {
          const isAP = children >= 2;
          if (isAP) ap[u] = true;
          nst[u] = "visited";
          r.push(frame(`根 ${u} 的相鄰點都看完了。根的規則：<b>有兩個以上子節點才是關節點</b>。${u} 在 DFS 樹上有 ${children} 個子節點，${isAP ? `所以 <b>${u} 是關節點</b>（各子樹之間只能經過 ${u} 相連）` : children === 1 ? `所以 ${u} <b>不是</b>關節點（拿掉它，唯一那棵子樹仍然連通）` : `它是孤立點，不是關節點`}。`, L.root, snap({ cur: u })));
        }
      }

      bicon(s, -1);
      for (let x = 0; x < n; x++) if (dfn[x] === 0 && adj[x].length) {
        r.push(frame(`從 ${s} 出發的 DFS 結束了，但頂點 ${x} 還沒拜訪，代表圖<b>不連通</b>。對每個還沒拜訪的頂點再呼叫一次 bicon(${x}, -1)，num 接著往下編。`, null, snap({})));
        bicon(x, -1);
      }
      const apList = []; for (let v = 0; v < n; v++) if (ap[v]) apList.push(v);
      r.push(frame(`完成！關節點 <b>${apList.join("、") || "沒有"}</b>；bridge <b>${bridges.map(([a, b]) => `(${a}, ${b})`).join("、") || "沒有"}</b>；共 <b>${comps.length}</b> 個雙連通元件，每個元件一種分組色（右欄；超過 6 個時顏色循環，邊上另外標元件編號）。每條邊恰好屬於一個元件，關節點則會出現在多個元件中。${comps.length === 1 && !apList.length ? "整張圖沒有關節點，本身就是 biconnected graph。" : ""}`, null, snap({ showComps: true })));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 0-1 1-2", value: PRESET.demo.text, width: 250 });
    const inS = ui.input(player, { placeholder: "起點", value: "0", width: 52 });
    let lastText = null, lastPos = null;
    function go(preset, autoplay) {
      if (preset) { inE.value = preset.text; inS.value = String(preset.start); }
      const g = parse(inE.value, inS.value);
      if (typeof g === "string") {
        const el = /起點/.test(g) ? inS : inE;
        el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
        n = 0; edges = []; adj = [];
        player.load([frame(`${iconHTML("alert")} ${g}`, null, { nst: {}, est: {}, dash: new Set(), dfn: [], low: [], ap: [], bridges: [], stack: [], comps: [], cur: -1, lowHi: -1 })], { autoplay: false });
        return null;
      }
      const p = preset ? preset.pos : (inE.value === lastText ? lastPos : null);
      setGraph(g, p && p.length >= g.n ? p : null);
      lastText = inE.value; lastPos = pos;
      const fr = run(g.s);
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    ui.button(player, "範例圖", () => go(PRESET.demo), "ghost");
    ui.button(player, "考古題圖（A～I = 0～8）", () => go(PRESET.exam), "ghost");
    ui.button(player, "樹", () => go(PRESET.tree), "ghost");
    ui.button(player, "環加弦（沒有關節點）", () => go(PRESET.cycle), "ghost");
    [inE, inS].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = go(PRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：範例圖從 0 開始 DFS，相鄰點由小到大。頂點下方和表格是 dfn/low；綠色實線是 tree edge、綠色虛線是 back edge；判定出的關節點變紅、bridge 旁會標字；每 pop 出一個雙連通元件就換一種顏色。可以改起點或輸入自己的邊再按「執行」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const circ = (id, label, x, y, st, sub) => ({ id, label: String(label), x, y, r: 18, state: st || "default", sub: sub || "" });
  const DEMO_E = [[0, 1], [0, 2], [1, 2], [1, 3], [3, 4], [3, 5], [4, 5], [4, 6], [6, 7], [6, 8], [7, 8], [0, 9]];

  // 圖 1：關節點、bridge 的定義（範例圖）與拿掉頂點 1 後的樣子
  figure("ap-definition", () => {
    const nodes = [], edges = [], labels = [];
    const P = [[40, 110], [105, 60], [105, 160], [175, 60], [240, 110], [175, 160], [300, 110], [355, 60], [355, 160], [40, 205]];
    const AP = [0, 1, 3, 4, 6], BR = ["0-9", "1-3", "4-6"];
    P.forEach(([x, y], v) => nodes.push(circ("a" + v, v, x, y, AP.includes(v) ? "removed" : "default")));
    DEMO_E.forEach(([a, b]) => edges.push({ from: "a" + a, to: "a" + b, state: BR.includes(a + "-" + b) ? "active" : "default" }));
    labels.push({ id: "t1", x: 200, y: 20, text: "(a) 紅色：關節點　橘色：bridge", cls: "strong" });
    // (b) 拿掉 1
    const OX = 390;
    P.forEach(([x, y], v) => { if (v !== 1) nodes.push(circ("b" + v, v, OX + x, y, v === 0 || v === 2 || v === 9 ? "compare" : "visited")); });
    nodes.push(circ("b1", 1, OX + 105, 60, "ghost"));
    DEMO_E.forEach(([a, b]) => { if (a !== 1 && b !== 1) edges.push({ from: "b" + a, to: "b" + b }); });
    labels.push({ id: "t2", x: OX + 200, y: 20, text: "(b) 拿掉頂點 1：斷成兩塊", cls: "strong" });
    labels.push({ id: "n2", x: OX + 75, y: 248, text: "{0, 2, 9}" });
    labels.push({ id: "n3", x: OX + 265, y: 248, text: "{3, 4, 5, 6, 7, 8}" });
    return { width: 780, height: 268, nodes, edges, labels };
  });

  // 圖 2：範例圖的 DFS 樹：tree edge、back edge、dfn/low
  figure("ap-dfs-tree", () => {
    const nodes = [], edges = [], labels = [];
    const dfn = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], low = [1, 1, 1, 4, 4, 4, 7, 7, 7, 10];
    const P = { 0: [300, 40], 1: [220, 105], 9: [380, 105], 2: [270, 175], 3: [150, 175], 4: [150, 240], 5: [80, 305], 6: [220, 305], 7: [285, 365], 8: [220, 425] };
    const TREE = ["0-1", "1-2", "1-3", "3-4", "4-5", "4-6", "6-7", "7-8", "0-9"];
    Object.keys(P).forEach((v) => nodes.push(circ("d" + v, v, P[v][0], P[v][1], "default")));
    Object.keys(P).forEach((v) => labels.push({ id: "dl" + v, x: P[v][0] + 26, y: P[v][1] - 2, text: `${dfn[v]}/${low[v]}`, anchor: "start" }));
    DEMO_E.forEach(([a, b]) => {
      const t = TREE.includes(a + "-" + b);
      edges.push({ from: "d" + a, to: "d" + b, state: "found", dashed: !t });
    });
    labels.push({ id: "t", x: 300, y: 470, text: "實線：tree edge（9 條）　虛線：back edge（3 條）　旁邊是 dfn/low", anchor: "middle" });
    labels.push({ id: "b1", x: 340, y: 205, text: "2 → 0：low(2) = 1", cls: "warn", anchor: "start" });
    labels.push({ id: "b2", x: 20, y: 350, text: "5 → 3：low(5) = 4", cls: "warn", anchor: "start" });
    labels.push({ id: "b3", x: 340, y: 405, text: "8 → 6：low(8) = 7", cls: "warn", anchor: "start" });
    return { width: 600, height: 490, nodes, edges, labels };
  });

  // 圖 3：根的規則
  figure("ap-root-rule", () => {
    const nodes = [], edges = [], labels = [];
    // (a) 根有兩個子節點
    nodes.push(circ("a0", "r", 150, 60, "removed"), circ("a1", "x", 80, 140), circ("a2", "y", 220, 140), circ("a3", "", 80, 215), circ("a4", "", 220, 215));
    edges.push({ from: "a0", to: "a1", state: "found" }, { from: "a0", to: "a2", state: "found" }, { from: "a1", to: "a3", state: "found" }, { from: "a2", to: "a4", state: "found" });
    edges.push({ from: "a3", to: "a0", state: "found", dashed: true });
    labels.push({ id: "at", x: 150, y: 20, text: "(a) 根有 2 個子節點 → 關節點", cls: "strong" });
    labels.push({ id: "an", x: 150, y: 258, text: "x、y 兩邊沒有邊相連（不可能有橫跨邊）" });
    // (b) 根只有一個子節點
    const OX = 330;
    nodes.push(circ("b0", "r", OX + 120, 60, "default"), circ("b1", "x", OX + 120, 130), circ("b2", "", OX + 60, 205), circ("b3", "", OX + 180, 205));
    edges.push({ from: "b0", to: "b1", state: "found" }, { from: "b1", to: "b2", state: "found" }, { from: "b1", to: "b3", state: "found" });
    edges.push({ from: "b2", to: "b0", state: "found", dashed: true });
    labels.push({ id: "bt", x: OX + 120, y: 20, text: "(b) 根只有 1 個子節點 → 不是", cls: "strong" });
    labels.push({ id: "bn", x: OX + 120, y: 258, text: "拿掉 r，剩下整棵子樹仍連通" });
    labels.push({ id: "bw", x: OX + 240, y: 60, text: "low(x) = dfn(r)，", anchor: "start", cls: "warn" });
    labels.push({ id: "bw2", x: OX + 240, y: 84, text: "但 r 不是關節點", anchor: "start", cls: "warn" });
    return { width: 680, height: 276, nodes, edges, labels };
  });

  // 圖 4：雙連通元件（中正 115 第 14 題那類圖的結構）
  figure("ap-components", () => {
    const nodes = [], edges = [], labels = [];
    const P = [[50, 110], [120, 60], [120, 160], [195, 60], [265, 110], [195, 160], [330, 110], [390, 60], [390, 160], [50, 205]];
    const C = { "6-7": 0, "6-8": 0, "7-8": 0, "4-6": 1, "3-4": 2, "3-5": 2, "4-5": 2, "1-3": 3, "0-1": 4, "0-2": 4, "1-2": 4, "0-9": 5 };
    const COL = ["g1", "g2", "g3", "g4", "g5", "g6"];   // 分組色 tone，和動畫一樣依 pop 順序
    const AP = [0, 1, 3, 4, 6];
    const S = 1.35, OX = 10, OY = -20;
    P.forEach(([x, y], v) => nodes.push(circ("c" + v, v, OX + x * S, OY + y * S, AP.includes(v) ? "removed" : "default")));
    DEMO_E.forEach(([a, b]) => edges.push({ from: "c" + a, to: "c" + b, state: "default", tone: COL[C[a + "-" + b]], dashed: ["0-2", "3-5", "6-8"].includes(a + "-" + b) }));   // 虛線：back edge，和動畫一致
    const LST = ["B1 {6, 7, 8}", "B2 {4, 6}（bridge）", "B3 {3, 4, 5}", "B4 {1, 3}（bridge）", "B5 {0, 1, 2}", "B6 {0, 9}（bridge）"];
    LST.forEach((t, i) => {
      nodes.push({ id: "k" + i, label: "", shape: "box", x: 600, y: 50 + i * 36, w: 26, h: 18, state: "default", tone: COL[i] });
      labels.push({ id: "kl" + i, x: 622, y: 50 + i * 36, text: t, anchor: "start" });
    });
    labels.push({ id: "n", x: 400, y: 300, text: "12 條邊分成 6 個元件；紅色關節點 0、1、3、4、6 都同時屬於兩個元件", anchor: "middle" });
    return { width: 800, height: 320, nodes, edges, labels };
  });
})();
