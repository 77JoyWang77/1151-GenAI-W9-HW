/* =====================================================================
   Topological Sort（拓撲排序）主題的視覺化
   - ts-dfs : 輸入有向邊（u>v），逐步做 DFS：每個頂點的 d / f 時間戳、遞迴堆疊、
              每條邊被分類成 tree / back / forward / cross；遇到 back edge 判定有環
              （可切換成繼續把所有邊分類完）；無環時每個頂點完成就插到輸出串列最前面，
              最後把頂點照拓撲順序由左到右排開，驗證每條邊都指向右邊
   - 靜態圖：ts-dfs-tree、ts-parenthesis、ts-edge-classes、ts-linear、ts-dag-dp
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/topological-sort.c 原封不動取出（insertFront、dfsVisit、topologicalSort）
  const CODE = [
    "void insertFront(int u) {",
    "  pool[u].v = u;",
    "  pool[u].next = head;                   /* O(1)：接在目前串列的最前面 */",
    "  head = &pool[u];",
    "}",
    "",
    "void dfsVisit(int u) {",
    "  color[u] = GRAY;                       /* u 進入遞迴堆疊 */",
    "  d[u] = ++timer;                        /* discovery time */",
    "  for (int i = 0; i < deg[u]; i++) {",
    "    int v = adj[u][i];",
    "    if (color[v] == WHITE) {             /* tree edge：第一次發現 v */",
    "      kind[u][v] = 'T';",
    "      parent[v] = u;",
    "      dfsVisit(v);",
    "    } else if (color[v] == GRAY) {       /* back edge：v 還在堆疊上，有環 */",
    "      kind[u][v] = 'B';",
    "      hasCycle = 1;",
    "    } else if (d[u] < d[v]) {            /* forward edge：v 是已完成的子孫 */",
    "      kind[u][v] = 'F';",
    "    } else {                             /* cross edge：v 在另一棵已完成的子樹 */",
    "      kind[u][v] = 'C';",
    "    }",
    "  }",
    "  color[u] = BLACK;",
    "  f[u] = ++timer;                        /* finish time：u 的子孫都處理完了 */",
    "  insertFront(u);                        /* 完成就插到輸出串列最前面 */",
    "}",
    "",
    "int topologicalSort(void) {",
    "  timer = 0;",
    "  hasCycle = 0;",
    "  head = NULL;",
    "  for (int u = 0; u < n; u++) {",
    "    color[u] = WHITE;",
    "    parent[u] = -1;",
    "  }",
    "  for (int u = 0; u < n; u++)            /* 每個還沒走過的頂點開一棵 DFS 樹 */",
    "    if (color[u] == WHITE) dfsVisit(u);",
    "  return !hasCycle;                      /* 有 back edge 就沒有拓撲順序 */",
    "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    gray: ln("color[u] = GRAY;"), disc: ln("d[u] = ++timer;"), loop: ln("for (int i = 0; i < deg[u]; i++)"),
    white: ln("if (color[v] == WHITE)"), tree: ln("kind[u][v] = 'T';"), rec: ln("dfsVisit(v);"),
    isGray: ln("} else if (color[v] == GRAY)"), back: ln("kind[u][v] = 'B';"), cyc: ln("hasCycle = 1;"),
    isFwd: ln("} else if (d[u] < d[v])"), fwd: ln("kind[u][v] = 'F';"), isCross: ln("} else {                             /* cross"), cross: ln("kind[u][v] = 'C';"),
    black: ln("color[u] = BLACK;"), fin: ln("f[u] = ++timer;"), ins: ln("insertFront(u);                        /*"),
    insBody: ln("pool[u].next = head;"), init: ln("timer = 0;"), root: ln("if (color[u] == WHITE) dfsVisit(u);"), ret: ln("return !hasCycle;"),
  };

  const KIND = { T: "tree edge", B: "back edge", F: "forward edge", C: "cross edge" };
  const KSTATE = { T: "visited", B: "removed", F: "new", C: "compare" };
  const KDASH = { T: false, B: false, F: true, C: true };   // back edge 的紅色本身就是虛線（s-removed）

  // ---------- 共用：線性排列時挑 y，讓直線邊不要穿過中間的頂點 ----------
  function segDist(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L2));
    return Math.hypot(px - ax - t * vx, py - ay - t * vy);
  }
  const PATTERNS = [[0], [-1, 1], [1, -1], [-1, 1, 0], [-1, 0.33, 1, -0.33], [1, -0.33, -1, 0.33], [-1, 1, -0.2, 0.6, -0.6, 0.2], [0, -1, 0.5, 1, -0.5], [-1, 0, 1, -0.5, 0.5], [1, 0, -1, 0.5, -0.5]];
  // order：頂點依序排開；es：[[u, v], ...]；回傳 pos[v] = [x, y]
  function linearPos(order, es, x0, x1, yc, amp, r) {
    const k = order.length, step = k > 1 ? (x1 - x0) / (k - 1) : 0;
    const score = (pos) => {
      let bad = 0;
      es.forEach(([u, v]) => order.forEach((x) => {
        if (x === u || x === v) return;
        const dd = segDist(pos[x][0], pos[x][1], pos[u][0], pos[u][1], pos[v][0], pos[v][1]);
        if (dd < r + 6) bad += 1;
        else if (dd < r + 20) bad += 0.01;    // 次要：離太近也扣一點
        // 頂點下方的 d/f 文字（約 40px 寬）也不要被線穿過
        const sy = pos[x][1] + r + 12;
        const ds = Math.min(...[-16, 0, 16].map((o) => segDist(pos[x][0] + o, sy, pos[u][0], pos[u][1], pos[v][0], pos[v][1])));
        if (ds < 7) bad += 0.3;
      }));
      return bad;
    };
    let best = null, bestBad = Infinity;
    PATTERNS.forEach((pat) => {
      const pos = {};
      order.forEach((v, i) => (pos[v] = [x0 + i * step, yc + amp * pat[i % pat.length]]));
      const bad = score(pos);
      if (bad < bestBad - 1e-9) { bestBad = bad; best = pos; }
    });
    // 再逐點微調高度：每個頂點試 5 種高度，有改善就換（固定順序，結果可重現）
    const LV = [-1, -0.5, 0, 0.5, 1];
    for (let pass = 0; pass < 3 && bestBad > 0; pass++) {
      order.forEach((v) => {
        let bestY = best[v][1];
        LV.forEach((t) => {
          best[v][1] = yc + amp * t;
          const bad = score(best);
          if (bad < bestBad - 1e-9) { bestBad = bad; bestY = best[v][1]; }
        });
        best[v][1] = bestY;
      });
    }
    return best;
  }

  // ===================================================================
  // 動畫：DFS 時間戳、邊的分類、拓撲排序
  // ===================================================================
  const W = 720, H = 448, R = 20;
  const STACK_Y = 366, LIST_Y = 416;
  const MAXV = 10, MAXE = 16;

  const PRESET = {
    dag: { text: "a>b a>d a>f b>c b>e c>f d>e e>f g>d g>h h>f",
      pos: { a: [80, 112], b: [220, 65], c: [380, 65], d: [220, 200], e: [380, 200], f: [560, 175], g: [80, 300], h: [380, 300] } },
    cyc: { text: "a>b a>d a>f b>c b>e c>f d>e e>f g>d g>h h>f f>b",
      pos: { a: [80, 112], b: [220, 65], c: [380, 65], d: [220, 200], e: [380, 200], f: [560, 175], g: [80, 300], h: [380, 300] } },
    uniq: { text: "a>b b>c c>d a>c b>d",
      pos: { a: [110, 200], b: [270, 100], c: [430, 200], d: [590, 100] } },
    forest: { text: "0>1 0>2 2>1 3>2 3>4 5",
      pos: { 0: [110, 90], 1: [300, 90], 2: [300, 230], 3: [110, 230], 4: [490, 230], 5: [490, 90] } },
  };

  register("ts-dfs", function (root) {
    const player = new Player(root, {
      title: "DFS 時間戳與 Topological Sort 拓撲排序",
      width: W, height: H, code: CODE, wide: true,
      legend: [["active", "灰：在遞迴堆疊上／正在檢查的邊"], ["found", "黑：已完成"], ["visited", "tree edge"], ["removed", "back edge（有環）"], ["new", "forward edge（虛線）"], ["compare", "cross edge（虛線）"]],
    });

    let V = [], E = [], pos = [], adj = [], stopAtBack = true;

    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 a>b b>c（起點>終點，用空白隔開）。";
      const names = [], es = [], seen = new Set();
      for (const t of toks) {
        let mm = /^([A-Za-z0-9])$/.exec(t);
        if (mm) { if (!names.includes(mm[1])) names.push(mm[1]); continue; }   // 單獨一個頂點（沒有邊）
        mm = /^([A-Za-z0-9])(?:->|>)([A-Za-z0-9])$/.exec(t);
        if (!mm) return `「${esc(t)}」格式不對。每條邊寫成「起點>終點」，頂點名稱用一個英文字母或數字，例如 a>b、3>5；只寫一個名稱代表沒有邊的頂點。`;
        const [, a, b] = mm;
        if (a === b) return `「${esc(t)}」是自己連到自己（self-loop）：${esc(a)} 要排在 ${esc(a)} 前面，本身就是環，一定沒有拓撲順序。動畫畫不出自環，請拿掉它再試其他的環。`;
        if (seen.has(a + ">" + b)) return `邊 ${esc(a)}→${esc(b)} 重複輸入了（同方向只需要一條）。`;
        seen.add(a + ">" + b);
        [a, b].forEach((x) => { if (!names.includes(x)) names.push(x); });
        es.push([a, b]);
      }
      if (es.length > MAXE) return `最多 ${MAXE} 條邊（現在有 ${es.length} 條），每條邊一步，步數才不會太多。`;
      if (names.length > MAXV) return `最多 ${MAXV} 個頂點（現在有 ${names.length} 個），輸出串列才放得下。`;
      const num = names.every((x) => /\d/.test(x));
      const vs = names.slice().sort((x, y) => (num ? +x - +y : x < y ? -1 : x > y ? 1 : 0));
      return { vs, es: es.map(([a, b]) => ({ u: vs.indexOf(a), v: vs.indexOf(b) })) };
    }

    function circlePos(n) {
      const cx = 330, cy = 182, rr = n <= 3 ? 90 : 116;
      return Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + (n % 2 ? 0 : Math.PI / n) + (2 * Math.PI * i) / n;   // 偶數個時轉半格，避免頂點正上下相對（垂直的邊會壓到 u 指標和 d/f）
        return [Math.round(cx + rr * 1.55 * Math.cos(a)), Math.round(cy + rr * Math.sin(a))];
      });
    }

    // ---------- 繪製 ----------
    // m: { color[], d[], f[], kind{j}, cur, stack[], list[], exam (edge j), cycle{v:1,j:1}, linear(pos map) }
    function frame(caption, line, m) {
      const n = V.length, nodes = [], edges = [], labels = [], pointers = [];
      const P = m.linear || pos;
      for (let v = 0; v < n; v++) {
        let st = m.color[v] === 1 ? "active" : m.color[v] === 2 ? "found" : "default";
        if (m.cycle && m.cycle.v.has(v)) st = "removed";
        const sub = m.d[v] ? m.d[v] + "/" + (m.f[v] || "") : "";
        nodes.push({ id: "v" + v, label: V[v], x: P[v][0], y: P[v][1], r: R, state: st, sub });
      }
      E.forEach((e, j) => {
        let st = "default", dashed = false;
        const k = m.kind[j];
        if (k) { st = KSTATE[k]; dashed = KDASH[k]; }
        if (m.exam === j && !k) st = "active";
        if (m.cycle && m.cycle.e.has(j) && k !== "B") st = "removed";
        edges.push({ from: "v" + e.u, to: "v" + e.v, state: st, directed: true, dashed });
      });
      if (m.cur != null && !m.linear) pointers.push({ id: "pu", label: "u", target: "v" + m.cur, dir: "up", state: "compare" });
      if (!m.linear) {
        labels.push({ id: "stk", x: 20, y: STACK_Y, text: "遞迴堆疊（底 → 頂）：" + (m.stack.length ? m.stack.map((v) => V[v]).join(" → ") : "（空）"), cls: "strong", anchor: "start" });
        labels.push({ id: "time", x: W - 20, y: STACK_Y, text: "timer = " + m.time, anchor: "end" });
        labels.push({ id: "lname", x: 20, y: LIST_Y, text: "輸出串列 head →", cls: "title", anchor: "start" });
        m.list.forEach((v, i) => nodes.push({ id: "o" + v, label: V[v], x: 170 + i * 52, y: LIST_Y, shape: "box", w: 40, h: 32, state: i === 0 && m.justIns === v ? "new" : "found" }));
        if (!m.list.length) labels.push({ id: "lempty", x: 170, y: LIST_Y, text: "NULL", anchor: "start" });
      } else {
        labels.push({ id: "lin", x: W / 2, y: 36, text: m.linearText, cls: m.linearBad ? "warn" : "ok", anchor: "middle" });
        labels.push({ id: "lin2", x: W / 2, y: 392, text: m.linearText2, anchor: "middle" });
      }
      return { nodes, edges, labels, pointers, caption, line };
    }

    function run() {
      const n = V.length, r = new Recorder();
      const color = new Array(n).fill(0), d = new Array(n).fill(0), f = new Array(n).fill(0);
      const kind = {}, stack = [], list = [];
      let time = 0, cycle = null, stopped = false, firstBack = null;
      const snap = (extra) => Object.assign({ color: color.slice(), d: d.slice(), f: f.slice(), kind: Object.assign({}, kind), stack: stack.slice(), list: list.slice(), time, cur: stack.length ? stack[stack.length - 1] : null, cycle }, extra || {});
      const nm = (v) => esc(V[v]);
      const iv = (v) => `[${d[v]}, ${f[v] || "?"}]`;

      r.push(frame(`初始化：${n === 1 ? `唯一的頂點 ${nm(0)} 是白色` : `${n} 個頂點全部白色`}（還沒走過），timer = 0，輸出串列是空的。${n > 1 ? `接著<b>依 ${nm(0)}、${nm(1)}… 的順序</b>找白色頂點當 DFS 的起點；每個頂點的相鄰點也依名稱由小到大檢查。` : ""}頂點下方會顯示「d/f」。`, L.init, snap()));

      function loop(u) {
        const outs = adj[u];
        for (const j of outs) {
          if (stopped) return;
          handleEdge(u, j);
        }
        if (stopped) return;
        finish(u, outs);
      }
      function handleEdge(u, j) {
        const v = E[j].v;
        if (color[v] === 0) {
          kind[j] = "T";
          color[v] = 1; d[v] = ++time; stack.push(v);
          r.push(frame(`檢查邊 ${nm(u)}→${nm(v)}：${nm(v)} 是<b>白色</b>，第一次被發現 → <b>tree edge</b>。遞迴進入 dfsVisit(${nm(v)})：${nm(v)} 變灰、push 到堆疊，d[${nm(v)}] = ${d[v]}。${adj[v].length ? `${nm(v)} 的出邊：${adj[v].map((k) => nm(v) + "→" + nm(E[k].v)).join("、")}。` : `${nm(v)} 沒有出邊。`}`, [L.white, L.tree, L.rec, L.gray, L.disc], snap({ exam: j })));
          loop(v);
        } else if (color[v] === 1) {
          kind[j] = "B";
          const idx = stack.indexOf(v), cv = new Set(stack.slice(idx)), ce = new Set([j]);
          for (let k = idx; k < stack.length - 1; k++) ce.add(E.findIndex((e) => e.u === stack[k] && e.v === stack[k + 1]));
          const seq = stack.slice(idx).map(nm).concat([nm(v)]);
          const path = seq.join(" → ");
          if (!firstBack) firstBack = { j, path };
          if (stopAtBack) {
            cycle = { v: cv, e: ce };
            const self = idx === stack.length - 1;
            r.push(frame(`${iconHTML("alert")} 檢查邊 ${nm(u)}→${nm(v)}：${nm(v)} 是<b>灰色</b>，還在遞迴堆疊上${self ? "" : `，也就是 ${nm(v)} 是 ${nm(u)} 的祖先（d[${nm(v)}] = ${d[v]} &lt; d[${nm(u)}] = ${d[u]}，兩個都還沒完成）`} → <b>back edge</b>。堆疊上從 ${nm(v)} 到 ${nm(u)} 是一條 tree edge 路徑，再接上這條邊就繞回來：<b>${path}</b> 是一個環（紅色），hasCycle = 1。`, [L.isGray, L.back, L.cyc], snap({ exam: j })));
            r.push(frame(`有環就<b>沒有拓撲順序</b>：環上每個頂點都要排在下一個前面，繞一圈變成「${nm(v)} 要排在 ${nm(v)} 自己前面」，矛盾，所以 topologicalSort() 會回傳 0。動畫在這裡停下；按上方「back edge：停下」切換成「繼續」，可以看 DFS 把剩下的邊也分類完。`, L.ret, snap({ exam: j })));
            stopped = true;
            return;
          }
          r.push(frame(`檢查邊 ${nm(u)}→${nm(v)}：${nm(v)} 是<b>灰色</b>（還在堆疊上，是 ${nm(u)} 的祖先）→ <b>back edge</b>，形成環 ${path}，hasCycle = 1。現在是「繼續」模式：照樣把 DFS 跑完，看其他邊怎麼分類。`, [L.isGray, L.back, L.cyc], snap({ exam: j })));
        } else if (d[u] < d[v]) {
          kind[j] = "F";
          r.push(frame(`檢查邊 ${nm(u)}→${nm(v)}：${nm(v)} 已經是<b>黑色</b>，而且 d[${nm(u)}] = ${d[u]} &lt; d[${nm(v)}] = ${d[v]}：${nm(v)} 是在 ${nm(u)} 還沒完成時被發現、也已經完成，是 ${nm(u)} 的子孫（區間 ${iv(v)} 包在 ${nm(u)} 的區間裡）→ <b>forward edge</b>。只是走捷徑到子孫，不會成環。`, [L.isFwd, L.fwd], snap({ exam: j })));
        } else {
          kind[j] = "C";
          r.push(frame(`檢查邊 ${nm(u)}→${nm(v)}：${nm(v)} 已經是<b>黑色</b>，而且 d[${nm(v)}] = ${d[v]} &lt; d[${nm(u)}] = ${d[u]}：${nm(v)} 在 ${nm(u)} 被發現之前就完成了（區間 ${iv(v)} 在 ${nm(u)} 的區間左邊、不相交），沒有祖孫關係 → <b>cross edge</b>。指向已完成的頂點，不會成環。`, [L.isCross, L.cross], snap({ exam: j })));
        }
      }
      function finish(u, outs) {
        color[u] = 2; f[u] = ++time; stack.pop(); list.unshift(u);
        r.push(frame(`${nm(u)} 的出邊${outs.length ? "都檢查完了" : "是 0 條"} → ${nm(u)} 變黑，<b>f[${nm(u)}] = ${f[u]}</b>（finish time），pop 出堆疊，<b>插到輸出串列最前面</b>。這時 ${nm(u)} 走得到的頂點都已經完成、排在串列裡 ${nm(u)} 的後面。${stack.length ? `回到 ${nm(stack[stack.length - 1])}，繼續看它的下一條出邊。` : "這棵 DFS 樹結束。"}`, [L.black, L.fin, L.ins, L.insBody], snap({ justIns: u, cur: u })));
      }

      for (let s = 0; s < n && !stopped; s++) {
        if (color[s] !== 0) continue;
        color[s] = 1; d[s] = ++time; stack.push(s);
        r.push(frame(`${nm(s)} 是白色，從它開一棵新的 DFS 樹：${nm(s)} 變灰、進入遞迴堆疊，<b>d[${nm(s)}] = ${d[s]}</b>（discovery time）。${adj[s].length ? `它的出邊依序是 ${adj[s].map((j) => nm(s) + "→" + nm(E[j].v)).join("、")}。` : "它沒有出邊，馬上就會完成。"}`, [L.root, L.gray, L.disc], snap()));
        loop(s);
      }
      if (stopped) return r.frames;

      // 全部完成
      const cnt = { T: 0, B: 0, F: 0, C: 0 };
      Object.values(kind).forEach((k) => cnt[k]++);
      const sumTxt = `tree ${cnt.T}、back ${cnt.B}、forward ${cnt.F}、cross ${cnt.C}`;
      const order = list.map(nm).join(", ");
      const lin = linearPos(list, E.map((e) => [e.u, e.v]), 60, W - 60, 205, 75, R);
      const P = []; list.forEach((v) => (P[v] = lin[v]));
      if (!firstBack) {
        r.push(frame(`DFS 全部結束，${E.length} 條邊的分類：${sumTxt}，<b>沒有 back edge，所以圖沒有環</b>，topologicalSort() 回傳 1。輸出串列由 head 往後是 <b>${order}</b>：每個頂點完成時都插到最前面，串列就是<b>依 f 由大到小</b>排列。`, L.ret, snap({ cur: null })));
        r.push(frame(`把頂點照串列由左到右排開（頂點下方仍是 d/f），<b>${E.length} 條邊全部指向右邊</b>：對每條邊 (u, v) 都有 f[v] &lt; f[u]，v 一定排在 u 後面。tree、forward、cross 三種邊都是如此，這就是拓撲順序。`, null,
          snap({ cur: null, linear: P, linearText: "拓撲順序：" + list.map((v) => V[v]).join(" → "), linearText2: `f 由大到小：${list.map((v) => f[v]).join(" > ")}，所有邊都由左指向右` })));
      } else {
        r.push(frame(`DFS 全部結束，${E.length} 條邊的分類：${sumTxt}。因為出現過 back edge（第一條在 ${firstBack.path}），topologicalSort() 回傳 0。串列仍然是依 f 由大到小，但它<b>不是</b>拓撲順序。`, L.ret, snap({ cur: null })));
        r.push(frame(`照 f 由大到小排開來看：tree、forward、cross edge 都指向右邊，<b>只有 back edge 指向左邊</b>（紅色）。back edge (u, v) 的 v 是 u 的祖先，f[v] &gt; f[u]，所以 v 排在 u 前面、邊往左指；有環的圖不論怎麼排，環上一定有一條邊往左。`, null,
          snap({ cur: null, linear: P, linearBad: true, linearText: "依 f 遞減：" + list.map((v) => V[v]).join(" → ") + "（不是拓撲順序）", linearText2: `back edge ${cnt.B} 條，全部往左指` })));
      }
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 a>b b>c", value: PRESET.dag.text, width: 300 });
    let lastText = null, lastPos = null;
    function go(preset, autoplay) {
      if (preset) inE.value = preset.text;
      const g = parse(inE.value);
      if (typeof g === "string") {
        inE.classList.add("is-error"); setTimeout(() => inE.classList.remove("is-error"), 700);
        V = []; E = []; pos = [];
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${g}`, line: null }], { autoplay: false });
        return null;
      }
      V = g.vs; E = g.es;
      adj = V.map((_, u) => E.map((e, j) => [e, j]).filter(([e]) => e.u === u).sort((a, b) => a[0].v - b[0].v).map(([, j]) => j));
      const key = inE.value.trim();
      const pre = Object.values(PRESET).find((p) => p.text === key);
      if (pre) pos = V.map((x) => pre.pos[x]);
      else if (key === lastText && lastPos) pos = lastPos;
      else pos = circlePos(V.length);
      lastText = key; lastPos = pos;
      const fr = run();
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, "back edge：停下", () => {
      stopAtBack = !stopAtBack;
      modeBtn.textContent = stopAtBack ? "back edge：停下" : "back edge：繼續";
      if (V.length) go(null, false);
    }, "ghost");
    modeBtn.title = "停下：遇到第一條 back edge 就判定有環並結束；繼續：把所有邊都分類完";
    ui.button(player, "範例 DAG", () => go(PRESET.dag), "ghost");
    ui.button(player, "有環", () => go(PRESET.cyc), "ghost");
    ui.button(player, "唯一順序", () => go(PRESET.uniq), "ghost");
    ui.button(player, "多棵 DFS 樹", () => go(PRESET.forest), "ghost");
    inE.addEventListener("keydown", (ev) => ev.key === "Enter" && go());

    const demo = go(PRESET.dag, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：DFS 依字母順序走，頂點下方是 d/f，畫面下方是遞迴堆疊和輸出串列。每檢查一條邊就依 v 的顏色分類：白 → tree（青）、灰 → back（紅，有環）、黑且 d[u] &lt; d[v] → forward（紫虛線）、黑且 d[u] &gt; d[v] → cross（藍虛線）。最後頂點會排成一列，檢查每條邊都向右。快捷例子：「有環」會在 back edge 停下並標出環；也可以自己輸入邊（格式 起點>終點，頂點用一個字母或數字，只寫名稱代表孤立頂點）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const MAIN_POS = { a: [80, 90], b: [220, 40], c: [380, 40], d: [220, 190], e: [380, 190], f: [560, 160], g: [80, 290], h: [380, 290] };
  const MAIN_E = [["a", "b"], ["a", "d"], ["a", "f"], ["b", "c"], ["b", "e"], ["c", "f"], ["d", "e"], ["e", "f"], ["g", "d"], ["g", "h"], ["h", "f"]];
  const MAIN_D = { a: [1, 12], b: [2, 9], c: [3, 6], d: [10, 11], e: [7, 8], f: [4, 5], g: [13, 16], h: [14, 15] };
  const MAIN_K = { ab: "T", ad: "T", af: "F", bc: "T", be: "T", cf: "T", de: "C", ef: "C", gd: "C", gh: "T", hf: "C" };
  const circ = (id, label, x, y, st, sub) => ({ id, label: String(label), x, y, r: 20, state: st || "default", sub: sub || "" });

  // 圖 1：範例 DAG 的 DFS 森林（tree edge）與 d/f
  figure("ts-dfs-tree", () => {
    const nodes = [], edges = [], labels = [];
    Object.keys(MAIN_POS).forEach((v) => {
      const [x, y] = MAIN_POS[v];
      nodes.push(circ("n" + v, v, x + 20, y + 10, v === "a" || v === "g" ? "compare" : "found", MAIN_D[v].join("/")));
    });
    MAIN_E.forEach(([u, v]) => {
      const t = MAIN_K[u + v] === "T";
      edges.push({ from: "n" + u, to: "n" + v, directed: true, state: t ? "visited" : "muted", dashed: !t });
    });
    labels.push({ id: "t1", x: 640, y: 50, text: "藍色：兩棵 DFS 樹的根", anchor: "end" });
    labels.push({ id: "t2", x: 640, y: 74, text: "青色實線：tree edge", anchor: "end" });
    labels.push({ id: "t3", x: 640, y: 98, text: "灰色虛線：其他邊", anchor: "end" });
    return { width: 660, height: 360, nodes, edges, labels };
  });

  // 圖 2：括號結構——每個頂點是一段 [d, f] 區間
  figure("ts-parenthesis", () => {
    const nodes = [], labels = [];
    const X = (t) => 44 + (t - 1) * 39;
    const depth = { a: 0, b: 1, c: 2, f: 3, e: 2, d: 1, g: 0, h: 1 };
    for (let t = 1; t <= 16; t++) labels.push({ id: "tk" + t, x: X(t), y: 30, text: String(t), anchor: "middle" });
    labels.push({ id: "tt", x: 10, y: 30, text: "t", cls: "title", anchor: "start" });
    Object.keys(MAIN_D).forEach((v) => {
      const [a, b] = MAIN_D[v];
      const st = depth[v] === 0 ? "compare" : "visited";
      nodes.push({ id: "b" + v, label: v, x: (X(a) + X(b)) / 2, y: 68 + depth[v] * 42, shape: "box", w: X(b) - X(a) + 30, h: 30, state: st });
    });
    labels.push({ id: "pp", x: 340, y: 262, text: "(a (b (c (f f) c) (e e) b) (d d) a) (g (h h) g)", cls: "strong", anchor: "middle" });
    labels.push({ id: "p2", x: 340, y: 290, text: "發現 = 左括號、完成 = 右括號：任兩段不是包含就是分開，不會交錯", anchor: "middle" });
    return { width: 680, height: 310, nodes, labels };
  });

  // 圖 3：四種邊（範例 DAG 加上 f→b）
  figure("ts-edge-classes", () => {
    const nodes = [], edges = [], labels = [];
    Object.keys(MAIN_POS).forEach((v) => {
      const [x, y] = MAIN_POS[v];
      nodes.push(circ("n" + v, v, x + 20, y + 10, "default", MAIN_D[v].join("/")));
    });
    const K = Object.assign({ fb: "B" }, MAIN_K);
    MAIN_E.concat([["f", "b"]]).forEach(([u, v]) => {
      const k = K[u + v];
      edges.push({ from: "n" + u, to: "n" + v, directed: true, state: KSTATE[k], dashed: KDASH[k] });
    });
    labels.push({ id: "k1", x: 650, y: 40, text: "青：tree", anchor: "end" });
    labels.push({ id: "k2", x: 650, y: 64, text: "紅：back（f→b）", cls: "warn", anchor: "end" });
    labels.push({ id: "k3", x: 650, y: 88, text: "紫虛線：forward（a→f）", anchor: "end" });
    labels.push({ id: "k4", x: 650, y: 112, text: "藍虛線：cross", anchor: "end" });
    labels.push({ id: "k5", x: 640, y: 345, text: "cross：d→e、e→f、g→d、h→f", anchor: "end" });
    return { width: 660, height: 360, nodes, edges, labels };
  });

  // 圖 4：(a) 範例 DAG 依 f 遞減排開；(b) 唯一拓撲順序：相鄰兩點都有邊
  figure("ts-linear", () => {
    const nodes = [], edges = [], labels = [];
    const order = ["g", "h", "a", "d", "b", "e", "c", "f"];
    const pa = linearPos(order, MAIN_E, 50, 630, 128, 60, 20);
    order.forEach((v) => nodes.push(circ("a" + v, v, pa[v][0], pa[v][1], "found", "f=" + MAIN_D[v][1])));
    MAIN_E.forEach(([u, v]) => edges.push({ from: "a" + u, to: "a" + v, directed: true, state: "visited" }));
    labels.push({ id: "ta", x: 10, y: 22, text: "(a) 依 f 由大到小：g h a d b e c f，11 條邊都向右", cls: "strong", anchor: "start" });
    const ob = ["a", "b", "c", "d"], eb = [["a", "b"], ["b", "c"], ["c", "d"], ["a", "c"], ["b", "d"]];
    const pb = linearPos(ob, eb, 150, 530, 328, 30, 20);
    ob.forEach((v) => nodes.push(circ("b" + v, v, pb[v][0], pb[v][1], "found")));
    eb.forEach(([u, v]) => {
      const ham = ob.indexOf(v) === ob.indexOf(u) + 1;
      edges.push({ from: "b" + u, to: "b" + v, directed: true, state: ham ? "active" : "visited" });
    });
    labels.push({ id: "tb", x: 10, y: 262, text: "(b) 唯一的拓撲順序 a b c d：相鄰兩點都有邊（橘色）＝ Hamilton 路徑", cls: "strong", anchor: "start" });
    return { width: 680, height: 390, nodes, edges, labels };
  });

  // 圖 5：DAG 上一次掃描同時算最短、最長距離與路徑數
  figure("ts-dag-dp", () => {
    const P = { a: [60, 150], b: [180, 60], c: [300, 150], d: [420, 60], e: [540, 150], f: [640, 60] };
    const ES = [["a", "b", 2], ["a", "c", 6], ["b", "c", 3], ["b", "d", 7], ["c", "d", -2], ["c", "e", 4], ["d", "f", 3], ["e", "f", 1], ["d", "e", 2]];
    const SH = { a: 0, b: 2, c: 5, d: 3, e: 5, f: 6 }, LG = { a: 0, b: 2, c: 6, d: 9, e: 11, f: 12 }, CN = { a: 1, b: 1, c: 2, d: 3, e: 5, f: 8 };
    const nodes = [], edges = [], labels = [];
    Object.keys(P).forEach((v) => nodes.push(circ("n" + v, v, P[v][0], P[v][1], v === "a" ? "compare" : "default")));
    ES.forEach(([u, v, w]) => {
      edges.push({ from: "n" + u, to: "n" + v, directed: true, state: "default" });
      const [x1, y1] = P[u], [x2, y2] = P[v];
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      const ox = (-dy / len) * 13, oy = (dx / len) * 13;
      labels.push({ id: "w" + u + v, x: mx + ox, y: my + oy + 4, text: String(w).replace("-", "−"), cls: w < 0 ? "warn" : "strong", anchor: "middle" });
    });
    Object.keys(P).forEach((v, i) => {
      const x = 70 + i * 104;
      labels.push({ id: "h" + v, x, y: 222, text: v, cls: "strong", anchor: "middle" });
      labels.push({ id: "s" + v, x, y: 248, text: String(SH[v]), anchor: "middle" });
      labels.push({ id: "l" + v, x, y: 272, text: String(LG[v]), anchor: "middle" });
      labels.push({ id: "c" + v, x, y: 296, text: String(CN[v]), anchor: "middle" });
    });
    labels.push({ id: "r1", x: 10, y: 248, text: "最短", cls: "title", anchor: "start" });
    labels.push({ id: "r2", x: 10, y: 272, text: "最長", cls: "title", anchor: "start" });
    labels.push({ id: "r3", x: 10, y: 296, text: "路徑數", cls: "title", anchor: "start" });
    labels.push({ id: "r0", x: 10, y: 222, text: "頂點", cls: "title", anchor: "start" });
    return { width: 700, height: 310, nodes, edges, labels };
  });
})();
