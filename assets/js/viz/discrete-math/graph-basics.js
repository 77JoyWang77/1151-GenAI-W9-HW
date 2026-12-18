/* =====================================================================
   Graph Terminology, Representation and Isomorphism（圖的術語、表示與同構）主題的視覺化
   - graph-havel-hakimi : 度數序列檢查器（Havel–Hakimi，成功時同步畫出一個實現）
   - graph-isomorphism  : 同構檢查器（先比不變量，再回溯搜尋對應）
   - 靜態圖：圖的種類、特殊圖、二分圖、相鄰／關聯矩陣、同構與不同構
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  const CODE_HH = [
    "int havelHakimi(int d[], int len) {            /* 會改動 d；回傳 1 = graphic */",
    "  while (1) {",
    "    sortDesc(d, len);",
    "    if (d[0] == 0) return 1;                   /* 全部歸零：成功 */",
    "    int k = d[0];",
    "    if (k > len - 1) return 0;                 /* 後面不夠 k 個點可以連 */",
    "    d[0] = 0;",
    "    for (int i = 1; i <= k; i++)",
    "      if (--d[i] < 0) return 0;                /* 減成負數：不可能 */",
    "  }",
    "}",
  ];
  const CODE_ISO = [
    "int extend(int k) {                            /* f[0..k-1] 已決定，現在決定 f[k] */",
    "  if (k == n) return 1;",
    "  for (int x = 0; x < n; x++) {",
    "    if (usedH[x] || degree(k) != degH(x)) continue;   /* 度數不同不可能對應 */",
    "    int ok = 1;",
    "    for (int j = 0; j < k && ok; j++)",
    "      if (g[k][j] != h[x][f[j]]) ok = 0;       /* 相鄰關係要完全保持 */",
    "    if (!ok) continue;",
    "    f[k] = x; usedH[x] = 1;",
    "    if (extend(k + 1)) return 1;",
    "    usedH[x] = 0;                              /* 退回，試下一個 */",
    "  }",
    "  return 0;",
    "}",
    "",
    "int isomorphic(void) {",
    "  if (!sameDegreeSeq()) return 0;              /* 不變量不同：直接不同構 */",
    "  memset(usedH, 0, sizeof usedH);",
    "  return extend(0);",
    "}",
  ];

  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  // ===================================================================
  // 1. 度數序列檢查器：Havel–Hakimi
  // ===================================================================
  register("graph-havel-hakimi", function (root) {
    const ln = lnIn(CODE_HH);
    const L = {
      sort: ln("sortDesc(d, len);"), done: ln("if (d[0] == 0) return 1;"), k: ln("int k = d[0];"),
      tooBig: ln("if (k > len - 1) return 0;"), zero: ln("d[0] = 0;"), loop: ln("for (int i = 1; i <= k; i++)"),
      dec: ln("if (--d[i] < 0) return 0;"),
    };
    const player = new Player(root, {
      title: "Havel–Hakimi 度數序列檢查器",
      width: 520, height: 400, code: CODE_HH,
      legend: [["active", "取出的最大值"], ["compare", "被減 1"], ["new", "剛加的邊"], ["found", "成功"], ["removed", "失敗"], ["muted", "已處理（0）"]],
    });
    const MAXN = 8;
    const PRESETS = [
      ["3 3 2 2 2 2", "3 3 2 2 2 2"], ["4 4 3 3 2 2", "4 4 3 3 2 2"], ["5 4 3 2 1 0", "5 4 3 2 1 0"],
      ["奇數和", "3 3 3 2 2 2"], ["5 5 4 3 2 1", "5 5 4 3 2 1"], ["K4", "3 3 3 3"], ["4 4 4 1 1 1", "4 4 4 1 1 1"],
    ];

    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入非負整數序列，例如：3 3 2 2 2 2";
      if (toks.length > MAXN) return `最多 ${MAXN} 個數，動畫才放得下。`;
      const d = [];
      for (const t of toks) {
        if (!/^\d+$/.test(t)) return `「${esc(t)}」不是非負整數：度數只能是 0, 1, 2, …`;
        const v = Number(t);
        if (v > 9) return `度數 ${v} 太大：最多 ${MAXN} 個點的簡單圖，度數不會超過 ${MAXN - 1}。`;
        d.push(v);
      }
      return d;
    }

    let n = 0, target = [];
    const name = (v) => "v" + (v + 1);
    const GX = 130, GY = 268, GR = 88;
    const gpos = (v) => {
      const a = (-90 + (360 / n) * v) * Math.PI / 180;
      return [GX + GR * Math.cos(a), GY + GR * Math.sin(a)];
    };

    // arr: [{v, d}] 目前陣列順序；st: 每個位置的狀態；edges: 已加的邊 [[u,v,state]]
    function frame(caption, line, arr, st, edges, info) {
      const nodes = [], es = [], labels = [];
      labels.push({ id: "t1", x: 24, y: 26, text: "目前序列 d[]（框內是剩下要連的度數，下方是頂點）", anchor: "start", cls: "title" });
      arr.forEach((o, i) => nodes.push({ id: "b" + o.v, label: String(o.d), shape: "box", w: 48, h: 40, x: 40 + i * 62, y: 74, state: st[i] || (o.d === 0 ? "muted" : "default"), sub: name(o.v) }));
      labels.push({ id: "t2", x: 24, y: 152, text: "目前建出的圖（頂點下方是目標度數）", anchor: "start", cls: "title" });
      for (let v = 0; v < n; v++) {
        const [x, y] = gpos(v);
        const done = edges.filter((e) => e[0] === v || e[1] === v).length;
        nodes.push({ id: "g" + v, label: name(v), x, y, r: 18, state: done === target[v] && target[v] > 0 ? "found" : "default", sub: `${done}/${target[v]}` });
      }
      edges.forEach(([a, b, s]) => es.push({ from: "g" + Math.min(a, b), to: "g" + Math.max(a, b), state: s || "default" }));
      (info || []).forEach((t, k) => labels.push({ id: "i" + k, x: 280, y: 200 + k * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: es, labels, caption, line };
    }

    function run(d0) {
      n = d0.length; target = d0.slice();
      const r = new Recorder();
      const arr = d0.map((d, v) => ({ v, d }));
      const edges = [];
      const sum = d0.reduce((a, b) => a + b, 0);
      const seqText = () => arr.map((o) => o.d).join(", ");
      const pre = [[`度數和 = ${sum}（${sum % 2 ? "奇數" : "偶數"}）`, sum % 2 ? "warn" : "strong"]];
      let msg = `輸入序列 ${esc(d0.join(", "))}，共 ${n} 個頂點。`;
      if (sum % 2) msg += `度數和 ${sum} 是<b>奇數</b>，握手定理（度數和 = 2|E|）已經判定不可能；下面照樣跑 Havel–Hakimi，看它在哪一步失敗。`;
      else msg += `度數和 ${sum} 是偶數，過了握手定理這一關，但這只是必要條件，接著用 Havel–Hakimi 判斷。`;
      r.push(frame(msg, null, arr, {}, edges, pre));
      let round = 0;
      while (round < 20) {
        round++;
        arr.sort((a, b) => b.d - a.d || a.v - b.v);
        r.push(frame(`第 ${round} 輪：先由大到小排序，得到 ${seqText()}。每一輪只處理最大的那個數。`, L.sort, arr, {}, edges, pre.concat([[`第 ${round} 輪`, "strong"]])));
        if (arr[0].d === 0) {
          const st = {}; arr.forEach((_, i) => (st[i] = "found"));
          const fe = edges.map(([a, b]) => [a, b, "found"]);
          r.push(frame(`最大值已經是 0，所有度數都用完了：<b>是 graphic</b>。下方的圖就是一個實現：每一輪「最大的點連到接下來的 k 個點」的邊合起來，共 ${edges.length} 條邊（= 度數和 ${sum} / 2）。`, L.done, arr, st, fe,
            pre.concat([["結果：graphic（可以成圖）", "ok"], [`共 ${edges.length} 條邊`, ""]])));
          return r.frames;
        }
        const top = arr[0], k = top.d;
        if (k > n - 1) {
          r.push(frame(`最大值 ${name(top.v)} 要連 ${k} 個點，但除了它自己只有 ${n - 1} 個點：簡單圖不能有重邊，<b>不是 graphic</b>。`, L.tooBig, arr, { 0: "removed" }, edges,
            pre.concat([["結果：不是 graphic", "warn"], [`k = ${k} > n − 1 = ${n - 1}`, ""]])));
          return r.frames;
        }
        r.push(frame(`取出最大值：${name(top.v)} 還要連 <b>k = ${k}</b> 條邊。讓它連到「剩下度數最大的 ${k} 個點」（排序後緊接在後面的 ${k} 個），這樣最不容易卡住。`, [L.k, L.tooBig], arr, { 0: "active" }, edges, pre.concat([[`第 ${round} 輪：k = ${k}`, "strong"]])));
        const st = { 0: "active" };
        const newE = [];
        let fail = -1;
        for (let i = 1; i <= k; i++) {
          arr[i].d -= 1;
          st[i] = arr[i].d < 0 ? "removed" : "compare";
          if (arr[i].d < 0) { fail = i; break; }
          newE.push([top.v, arr[i].v]);
        }
        top.d = 0;
        if (fail >= 0) {
          r.push(frame(`把後面 ${k} 個數各減 1 時，${name(arr[fail].v)} 原本已經是 0，減完變成 <b>−1</b>：它已經沒有度數可以給 ${name(top.v)} 了，<b>不是 graphic</b>。`, L.dec, arr, st, edges,
            pre.concat([["結果：不是 graphic", "warn"], [`${name(arr[fail].v)} 變成 −1`, ""]])));
          return r.frames;
        }
        const shown = edges.map((e) => [e[0], e[1], "default"]).concat(newE.map(([a, b]) => [a, b, "new"]));
        r.push(frame(`${name(top.v)} 歸零，後面 ${k} 個數各減 1，同時在圖上加 ${k} 條邊：${newE.map(([a, b]) => name(a) + name(b)).join("、")}。序列變成 ${seqText()}。`, [L.zero, L.loop, L.dec], arr, st, shown,
          pre.concat([[`第 ${round} 輪：加 ${k} 條邊`, "strong"]])));
        newE.forEach((e) => edges.push(e));
      }
      return r.frames;
    }

    const input = ui.input(player, { placeholder: "例如 3 3 2 2 2 2", value: PRESETS[0][1], width: 170 });
    const go = () => {
      const d = parse(input.value);
      if (typeof d === "string") {
        input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${d}`, line: null }], { autoplay: false });
        return;
      }
      player.load(run(d));
    };
    ui.button(player, "檢查", go);
    PRESETS.forEach(([lab, seq]) => ui.button(player, lab, () => { input.value = seq; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });

    const demo = run(parse(PRESETS[0][1]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：3, 3, 2, 2, 2, 2 每一輪取最大值、後面各減 1，下方同步把邊畫出來，最後得到一個實現。可以輸入自己的序列（空白分隔、最多 8 個數），或點下方的例子；「奇數和」「5 5 4 3 2 1」會示範失敗的情形。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 2. 同構檢查器
  // ===================================================================
  register("graph-isomorphism", function (root) {
    const ln = lnIn(CODE_ISO);
    const L = {
      inv: ln("if (!sameDegreeSeq()) return 0;"), full: ln("if (k == n) return 1;"), tryx: ln("for (int x = 0; x < n; x++) {"),
      degskip: ln("if (usedH[x] || degree(k) != degH(x)) continue;"), adj: ln("if (g[k][j] != h[x][f[j]]) ok = 0;"),
      put: ln("f[k] = x; usedH[x] = 1;"), rec: ln("if (extend(k + 1)) return 1;"), undo: ln("usedH[x] = 0;"),
    };
    L.fail = CODE_ISO.findIndex((l, i) => i > L.undo - 1 && l.trim() === "return 0;") + 1;
    const player = new Player(root, {
      title: "Graph Isomorphism 同構檢查器",
      width: 720, height: 380, code: CODE_ISO, wide: true,
      legend: [["compare", "正在決定的點"], ["active", "嘗試對應"], ["found", "已對應／相同"], ["removed", "衝突／不同"]],
    });
    const MAXV = 6, MAXE = 15;
    const PRESETS = {
      "六邊形 vs K3,3": ["12 23 34 45 56 61 14 25 36", "ad ae af bd be bf cd ce cf"],
      "K3,3 vs 三角柱": ["14 15 16 24 25 26 34 35 36", "ab af ae bc bd cf cd fe ed"],
      "兩棵樹": ["12 13 14 45 56", "ab ac cd ae ef"],
      "打亂編號的路徑": ["12 23 34", "bd da ac"],
      "邊數不同": ["12 23 34 41", "ab bc cd"],
    };

    // kind: "digit"（1～6）或 "letter"（a～f）
    function parse(text, kind) {
      const toks = text.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
      const re = kind === "digit" ? /^[1-6]$/ : /^[a-f]$/;
      const id = (c) => (kind === "digit" ? c.charCodeAt(0) - 49 : c.charCodeAt(0) - 97);
      const ex = kind === "digit" ? "12 23 31" : "ab bc ca";
      if (!toks.length) return `請輸入邊，例如 ${ex}`;
      let n = 0;
      const edges = [], seen = new Set();
      for (const t of toks) {
        if (t.length === 1 && re.test(t)) { n = Math.max(n, id(t) + 1); continue; }   // 單一個點：孤立點
        if (t.length !== 2 || !re.test(t[0]) || !re.test(t[1])) return `「${esc(t)}」不是合法的邊：${kind === "digit" ? "G 用數字 1～6" : "H 用字母 a～f"}，兩個字元一條邊，例如 ${ex.slice(0, 2)}。`;
        const u = id(t[0]), v = id(t[1]);
        if (u === v) return `「${esc(t)}」是迴圈（loop），這裡只處理簡單圖。`;
        const key = Math.min(u, v) + "-" + Math.max(u, v);
        if (seen.has(key)) return `「${esc(t)}」重複出現：簡單圖不能有重邊。`;
        seen.add(key); edges.push([u, v]); n = Math.max(n, u + 1, v + 1);
      }
      if (edges.length > MAXE) return `最多 ${MAXE} 條邊。`;
      const adj = Array.from({ length: n }, () => Array(n).fill(0));
      edges.forEach(([u, v]) => (adj[u][v] = adj[v][u] = 1));
      return { n, edges, adj, kind };
    }
    const nm = (G, v) => (G.kind === "digit" ? String(v + 1) : String.fromCharCode(97 + v));
    const deg = (G, v) => G.adj[v].reduce((a, b) => a + b, 0);
    const degSeq = (G) => Array.from({ length: G.n }, (_, v) => deg(G, v)).sort((a, b) => b - a);
    const comps = (G) => {
      const seen = Array(G.n).fill(false); let c = 0;
      for (let s = 0; s < G.n; s++) {
        if (seen[s]) continue; c++;
        const st = [s]; seen[s] = true;
        while (st.length) { const v = st.pop(); for (let u = 0; u < G.n; u++) if (G.adj[v][u] && !seen[u]) { seen[u] = true; st.push(u); } }
      }
      return c;
    };
    const triangles = (G) => {
      let t = 0;
      for (let a = 0; a < G.n; a++) for (let b = a + 1; b < G.n; b++) for (let c = b + 1; c < G.n; c++) if (G.adj[a][b] && G.adj[b][c] && G.adj[a][c]) t++;
      return t;
    };

    let G = null, H = null;
    const CX = [125, 385], CY = 150, R = 92;
    const circ = (n, i, cx) => {
      const a = (-90 + (360 / n) * i) * Math.PI / 180;
      return [cx + R * Math.cos(a), CY + R * Math.sin(a)];
    };

    // opt: { gs, hs: 頂點狀態；ge, he: 邊狀態（key "u-v"）；hpos: H 的位置覆寫；rows: 不變量表；map: f }
    function frame(caption, line, opt = {}) {
      const nodes = [], edges = [], labels = [];
      const draw = (X, who, cx, vs, es, posOver) => {
        labels.push({ id: who + "t", x: cx, y: 22, text: who === "g" ? "G（數字）" : "H（字母）", cls: "title" });
        for (let v = 0; v < X.n; v++) {
          const [x, y] = posOver && posOver[v] ? posOver[v] : circ(X.n, v, cx);
          nodes.push({ id: who + v, label: nm(X, v), x, y, r: 17, state: (vs && vs[v]) || "default", sub: `deg ${deg(X, v)}` });
        }
        X.edges.forEach(([u, v]) => {
          const a = Math.min(u, v), b = Math.max(u, v);
          edges.push({ from: who + a, to: who + b, state: (es && es[a + "-" + b]) || "default" });
        });
      };
      draw(G, "g", CX[0], opt.gs, opt.ge);
      draw(H, "h", CX[1], opt.hs, opt.he, opt.hpos);
      // 不變量表
      const TX = 520;
      labels.push({ id: "r-h0", x: TX, y: 22, text: "不變量", anchor: "start", cls: "title" });
      labels.push({ id: "r-h1", x: TX + 112, y: 22, text: "G", cls: "title" });
      labels.push({ id: "r-h2", x: TX + 165, y: 22, text: "H", cls: "title" });
      (opt.rows || []).forEach((row, i) => {
        const y = 50 + i * 26, cls = row[3] === false ? "warn" : row[3] === true ? "ok" : "";
        labels.push({ id: "r" + i + "a", x: TX, y, text: row[0], anchor: "start", cls });
        labels.push({ id: "r" + i + "b", x: TX + 112, y, text: row[1], cls });
        labels.push({ id: "r" + i + "c", x: TX + 165, y, text: row[2], cls });
      });
      // 對應列
      if (opt.map) {
        labels.push({ id: "m-t", x: 24, y: 300, text: "對應 f：G → H", anchor: "start", cls: "title" });
        for (let v = 0; v < G.n; v++) {
          const x = 52 + v * 74;
          const fx = opt.map[v];
          nodes.push({ id: "m" + v, label: `${nm(G, v)}→${fx === undefined || fx < 0 ? "?" : nm(H, fx)}`, shape: "box", w: 62, h: 34, x, y: 342, state: (opt.ms && opt.ms[v]) || (fx >= 0 ? "found" : "default") });
        }
      }
      (opt.info || []).forEach((t, k) => labels.push({ id: "i" + k, x: 520, y: 220 + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels, caption, line };
    }

    function run() {
      const r = new Recorder();
      const rows = [];
      r.push(frame(`左邊是 G（${G.n} 個點、${G.edges.length} 條邊），右邊是 H（${H.n} 個點、${H.edges.length} 條邊）。同構要找一個一對一的對應 f，讓「G 中相鄰 ⇔ H 中對應點相鄰」。先比<b>不變量</b>：任何一項不同就直接不同構，不用搜尋。`, null, { rows }));
      const dsG = degSeq(G).join(""), dsH = degSeq(H).join("");
      const checks = [
        ["頂點數", G.n, H.n, "頂點數不同，連一對一的對應都不存在"],
        ["邊數", G.edges.length, H.edges.length, "同構保持相鄰關係，邊數一定相同"],
        ["度數序列", dsG, dsH, "同構把每個點對到度數相同的點，排序後的度數序列一定相同"],
        ["連通分量", comps(G), comps(H), "同構把一條路徑對到一條路徑，連通分量數一定相同"],
        ["三角形數", triangles(G), triangles(H), "三角形（長度 3 的 cycle）一定對到三角形"],
      ];
      for (const [name, a, b, why] of checks) {
        const same = String(a) === String(b);
        rows.push([name, String(a), String(b), same]);
        if (!same) {
          r.push(frame(`比較<b>${name}</b>：G 是 ${a}、H 是 ${b}，<b>不同</b>。${why}，所以 <b>G 和 H 不同構</b>。這就是證明「不同構」的標準寫法：找出一個不相同的不變量。`, L.inv,
            { rows: rows.map((x) => x.slice()), info: [["結論：不同構", "warn"]] }));
          return r.frames;
        }
        r.push(frame(`比較<b>${name}</b>：G、H 都是 ${a}，相同。${name === "度數序列" ? "（程式中的 sameDegreeSeq() 就是這一步）" : ""}不變量相同只代表「還有可能」同構，不能下結論。`, name === "度數序列" ? L.inv : null, { rows: rows.map((x) => x.slice()) }));
      }
      // 搜尋
      const n = G.n, f = Array(n).fill(-1), used = Array(n).fill(false);
      let steps = 0, found = false, cut = false, silent = 0;
      const LIMIT = 60;
      const stG = (k) => { const s = {}; for (let j = 0; j < k; j++) s[j] = "found"; if (k < n) s[k] = "compare"; return s; };
      const stH = (k) => { const s = {}; for (let j = 0; j < k; j++) s[f[j]] = "found"; return s; };
      const mapNow = (k) => f.map((x, j) => (j < k ? x : -1));
      const push = (cap, line, opt) => {
        if (r.frames.length > LIMIT) { cut = true; silent++; return; }
        r.push(frame(cap, line, Object.assign({ rows }, opt)));
      };
      push(`不變量全部相同，開始<b>搜尋對應</b>：依序替 G 的 ${nm(G, 0)}, ${nm(G, 1)}, … 挑一個 H 中還沒用過、度數相同的點，並檢查和前面已決定的點之間「相鄰／不相鄰」完全一致，不一致就換下一個，都不行就退回上一層。`, L.tryx, { map: mapNow(0), gs: stG(0) });
      (function extend(k) {
        if (found) return;
        if (k === n) { found = true; return; }
        for (let x = 0; x < n && !found; x++) {
          steps++;
          if (used[x] || deg(G, k) !== deg(H, x)) continue;
          let bad = -1;
          for (let j = 0; j < k; j++) if (G.adj[k][j] !== H.adj[x][f[j]]) { bad = j; break; }
          const hs = stH(k);
          if (bad >= 0) {
            hs[x] = "removed"; hs[f[bad]] = "removed";
            const gs = stG(k); gs[bad] = "removed";
            const rel = G.adj[k][bad] ? "相鄰" : "不相鄰";
            const ms = {}; ms[k] = "removed";
            const m = mapNow(k); m[k] = x;
            push(`試 ${nm(G, k)}→${nm(H, x)}（度數都是 ${deg(G, k)}）：但 G 中 ${nm(G, k)} 和 ${nm(G, bad)} <b>${rel}</b>，H 中 ${nm(H, x)} 和 ${nm(H, f[bad])}（= f(${nm(G, bad)})）卻${rel === "相鄰" ? "不相鄰" : "相鄰"}，衝突，換下一個。`, L.adj, { gs, hs, map: m, ms });
            continue;
          }
          f[k] = x; used[x] = true;
          const hs2 = stH(k + 1); hs2[x] = "active";
          const gs2 = stG(k); gs2[k] = "active";
          push(`${nm(G, k)}→<b>${nm(H, x)}</b>：度數相同（${deg(G, k)}），${k ? `和前面 ${k} 個已對應的點之間相鄰關係都一致` : "這是第一個點，沒有其他限制"}，先這樣決定，往下一個點。`, [L.put, L.rec], { gs: gs2, hs: hs2, map: mapNow(k + 1) });
          extend(k + 1);
          if (found) return;
          used[x] = false;
          const m = mapNow(k);
          push(`從 ${nm(G, k)}→${nm(H, x)} 往下怎麼排都不行，<b>退回</b>，改試 ${nm(G, k)} 的下一個候選。`, L.undo, { gs: stG(k), hs: stH(k), map: m });
          f[k] = -1;
        }
      })(0);
      const skip = cut ? `（中間 ${silent} 步省略）` : "";
      if (found) {
        // 把 H 的點移到和 G 對應點相同的相對位置
        const hpos = {};
        for (let v = 0; v < n; v++) { const [x, y] = circ(n, v, CX[0]); hpos[f[v]] = [x + (CX[1] - CX[0]), y]; }
        const gs = {}, hs = {}, ge = {}, he = {};
        for (let v = 0; v < n; v++) { gs[v] = "found"; hs[f[v]] = "found"; }
        G.edges.forEach(([u, v]) => (ge[Math.min(u, v) + "-" + Math.max(u, v)] = "found"));
        H.edges.forEach(([u, v]) => (he[Math.min(u, v) + "-" + Math.max(u, v)] = "found"));
        r.push(frame(`${skip}找到對應：${f.map((x, v) => nm(G, v) + "→" + nm(H, x)).join("、")}。右邊的 H 已經依對應移到和 G 相同的位置，兩張圖長得一模一樣：G 的每條邊都對到 H 的一條邊，<b>G ≅ H</b>。`, L.full,
          { rows, gs, hs, ge, he, hpos, map: f.slice(), info: [["結論：同構", "ok"]] }));
      } else {
        r.push(frame(`${skip}所有候選都試過了，沒有任何對應能保持相鄰關係：<b>G 和 H 不同構</b>。這是「不變量都相同卻不同構」的例子，實際寫考卷時要再找一個更細的不變量（例如某種長度的 cycle、度數 3 的點彼此的距離）來說明。`, null,
          { rows, map: Array(n).fill(-1), info: [["結論：不同構", "warn"], ["（不變量都相同）", ""]] }));
      }
      return r.frames;
    }

    const inG = ui.input(player, { placeholder: "G：12 23 31", value: PRESETS["六邊形 vs K3,3"][0], width: 200 });
    const inH = ui.input(player, { placeholder: "H：ab bc ca", value: PRESETS["六邊形 vs K3,3"][1], width: 200 });
    const err = (msg, el) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const g = parse(inG.value, "digit");
      if (typeof g === "string") return err("G：" + g, inG);
      const h = parse(inH.value, "letter");
      if (typeof h === "string") return err("H：" + h, inH);
      G = g; H = h;
      player.load(run());
    };
    ui.button(player, "檢查", go);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inG.value = PRESETS[k][0]; inH.value = PRESETS[k][1]; go(); }, "ghost"));

    G = parse(inG.value, "digit"); H = parse(inH.value, "letter");
    const demo = run();
    demo[0].caption = iconHTML("play") + " 按播放看示範：先逐項比較不變量，都相同再搜尋對應，最後把 H 移到和 G 對齊的位置。G 的頂點用數字 1～6、H 用字母 a～f，邊寫成兩個字元（例如 <code>12</code>、<code>ab</code>），單獨一個字元代表孤立點。下方有現成的例子。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const V = (id, label, x, y, st, sub, r) => ({ id, label, x, y, r: r || 16, state: st || "default", sub: sub || "" });
  const E = (a, b, st, dir) => ({ from: a, to: b, state: st || "default", directed: !!dir });
  const dot = (id, x, y) => ({ id, label: "", x, y, r: 2, state: "default" });
  const T = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls: cls || "", anchor: anchor || "middle" });
  const ring = (pre, n, cx, cy, r, st, start) => Array.from({ length: n }, (_, i) => {
    const a = ((start === undefined ? -90 : start) + (360 / n) * i) * Math.PI / 180;
    return V(pre + i, "", cx + r * Math.cos(a), cy + r * Math.sin(a), st, "", 9);
  });

  // 圖 1：四種圖
  figure("graph-basics-types", () => ({
    width: 720, height: 230,
    nodes: [
      V("a1", "A", 40, 50), V("a2", "B", 130, 50), V("a3", "C", 130, 150), V("a4", "D", 40, 150),
      V("b1", "A", 220, 50), V("b2", "B", 310, 50), V("b3", "C", 310, 150), V("b4", "D", 220, 150), dot("bm", 265, 80),
      V("c1", "A", 400, 50), V("c2", "B", 490, 50), V("c3", "C", 490, 150), V("c4", "D", 400, 150), dot("cm", 445, 80), dot("cl1", 375, 178), dot("cl2", 405, 190),
      V("d1", "A", 580, 50), V("d2", "B", 670, 50), V("d3", "C", 670, 150), V("d4", "D", 580, 150),
    ],
    edges: [
      E("a1", "a2"), E("a2", "a3"), E("a3", "a4"), E("a4", "a1"), E("a1", "a3"),
      E("b1", "b2"), E("b1", "bm", "active"), E("bm", "b2", "active"), E("b2", "b3"), E("b3", "b4"), E("b4", "b1"),
      E("c1", "c2"), E("c1", "cm", "active"), E("cm", "c2", "active"), E("c2", "c3"), E("c3", "c4"), E("c4", "c1"), E("c4", "cl1", "removed"), E("cl1", "cl2", "removed"), E("cl2", "c4", "removed"),
      E("d1", "d2", "default", true), E("d2", "d3", "default", true), E("d3", "d4", "default", true), E("d4", "d1", "default", true), E("d3", "d1", "default", true),
    ],
    labels: [
      T("l1", 85, 214, "(a) 簡單圖", "strong"), T("l2", 265, 214, "(b) 多重圖：重邊", "strong"), T("l3", 445, 214, "(c) 偽圖：重邊＋迴圈", "strong"), T("l4", 625, 214, "(d) 有向圖", "strong"),
    ],
  }));

  // 圖 2：特殊圖
  figure("graph-basics-special", () => {
    const k5 = ring("k", 5, 70, 95, 52), c6 = ring("c", 6, 210, 95, 52), w5 = ring("w", 5, 350, 95, 52);
    const nodes = [...k5, ...c6, ...w5, V("wc", "", 350, 95, "active", "", 9)];
    const edges = [];
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) edges.push(E("k" + i, "k" + j));
    for (let i = 0; i < 6; i++) edges.push(E("c" + i, "c" + ((i + 1) % 6)));
    for (let i = 0; i < 5; i++) { edges.push(E("w" + i, "w" + ((i + 1) % 5))); edges.push(E("w" + i, "wc", "active")); }
    // Q3：兩個正方形
    const q = [[455, 60], [515, 60], [515, 120], [455, 120], [480, 40], [540, 40], [540, 100], [480, 100]];
    q.forEach(([x, y], i) => nodes.push(V("q" + i, "", x, y, i < 4 ? "default" : "compare", "", 9)));
    [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4]].forEach(([a, b]) => edges.push(E("q" + a, "q" + b)));
    for (let i = 0; i < 4; i++) edges.push(E("q" + i, "q" + (i + 4), "active"));
    // K3,3
    for (let i = 0; i < 3; i++) { nodes.push(V("x" + i, "", 600 + i * 45, 50, "compare", "", 9)); nodes.push(V("y" + i, "", 600 + i * 45, 140, "active", "", 9)); }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) edges.push(E("x" + i, "y" + j));
    return {
      width: 720, height: 230, nodes, edges,
      labels: [
        T("l1", 70, 178, "K5", "strong"), T("l1b", 70, 202, "V = 5，E = 10"),
        T("l2", 210, 178, "C6", "strong"), T("l2b", 210, 202, "V = 6，E = 6"),
        T("l3", 350, 178, "W5", "strong"), T("l3b", 350, 202, "V = 6，E = 10"),
        T("l4", 497, 178, "Q3", "strong"), T("l4b", 497, 202, "V = 8，E = 12"),
        T("l5", 645, 178, "K3,3", "strong"), T("l5b", 645, 202, "V = 6，E = 9"),
      ],
    };
  });

  // 圖 3：二分圖與奇圈
  figure("graph-basics-bipartite", () => ({
    width: 680, height: 250,
    nodes: [
      // (a) 六邊形 + 對角線 1-4，依 BFS 距離奇偶塗色
      V("a1", "1", 150, 40, "compare"), V("a2", "2", 225, 82, "active"), V("a3", "3", 225, 158, "compare"),
      V("a4", "4", 150, 200, "active"), V("a5", "5", 75, 158, "compare"), V("a6", "6", 75, 82, "active"),
      // (b) 六邊形 + 對角線 1-3
      V("b1", "1", 480, 40, "removed"), V("b2", "2", 555, 82, "removed"), V("b3", "3", 555, 158, "removed"),
      V("b4", "4", 480, 200), V("b5", "5", 405, 158), V("b6", "6", 405, 82),
    ],
    edges: [
      E("a1", "a2"), E("a2", "a3"), E("a3", "a4"), E("a4", "a5"), E("a5", "a6"), E("a6", "a1"), E("a1", "a4", "found"),
      E("b1", "b2", "removed"), E("b2", "b3", "removed"), E("b3", "b4"), E("b4", "b5"), E("b5", "b6"), E("b6", "b1"), E("b1", "b3", "removed"),
    ],
    labels: [
      T("l1", 150, 238, "(a) 1–4 跨兩色：二分圖", "strong"),
      T("l2", 480, 238, "(b) 1-2-3 是奇圈：不是二分圖", "warn"),
    ],
  }));

  // 圖 4：相鄰矩陣與關聯矩陣的範例圖
  figure("graph-basics-matrix", () => ({
    width: 560, height: 230,
    nodes: [V("v1", "v1", 90, 40, "default", "", 18), V("v2", "v2", 230, 40, "default", "", 18), V("v3", "v3", 230, 180, "default", "", 18), V("v4", "v4", 90, 180, "default", "", 18)],
    edges: [E("v1", "v2"), E("v2", "v3"), E("v3", "v4"), E("v4", "v1"), E("v1", "v3", "active")],
    labels: [
      T("e1", 160, 24, "e1"), T("e2", 252, 110, "e2", "", "start"), T("e3", 160, 198, "e3"), T("e4", 68, 110, "e4", "", "end"), T("e5", 172, 96, "e5", "strong", "start"),
      T("t1", 330, 60, "4 個頂點、5 條邊", "", "start"),
      T("t2", 330, 92, "度數：3, 2, 3, 2（和 = 10）", "", "start"),
      T("t3", 330, 124, "相鄰矩陣 4 × 4", "strong", "start"),
      T("t4", 330, 156, "關聯矩陣 4 × 5", "strong", "start"),
    ],
  }));

  // 圖 5：同構與不同構
  figure("graph-basics-iso", () => {
    const nodes = [], edges = [];
    // (a) 六邊形 1..6 加三條長對角線
    ring("p", 6, 120, 100, 66).forEach((v, i) => { v.id = "p" + (i + 1); v.label = String(i + 1); v.r = 15; v.state = i % 2 === 0 ? "compare" : "active"; nodes.push(v); });
    for (let i = 1; i <= 6; i++) edges.push(E("p" + i, "p" + ((i % 6) + 1)));
    [[1, 4], [2, 5], [3, 6]].forEach(([a, b]) => edges.push(E("p" + a, "p" + b)));
    // (b) K3,3：上排 a b c、下排 d e f
    ["a", "b", "c"].forEach((k, i) => nodes.push(V("q" + k, k, 300 + i * 70, 40, "compare", "", 15)));
    ["d", "e", "f"].forEach((k, i) => nodes.push(V("q" + k, k, 300 + i * 70, 160, "active", "", 15)));
    ["a", "b", "c"].forEach((x) => ["d", "e", "f"].forEach((y) => edges.push(E("q" + x, "q" + y))));
    // (c) 三角柱：上三角 1 2 3、下三角 4 5 6
    const pr = { 1: [600, 34], 2: [550, 90], 3: [650, 90], 4: [600, 120], 5: [550, 176], 6: [650, 176] };
    Object.keys(pr).forEach((k) => nodes.push(V("r" + k, k, pr[k][0], pr[k][1], +k <= 3 ? "removed" : "default", "", 15)));
    [[1, 2], [2, 3], [3, 1]].forEach(([a, b]) => edges.push(E("r" + a, "r" + b, "removed")));
    [[4, 5], [5, 6], [6, 4], [1, 4], [2, 5], [3, 6]].forEach(([a, b]) => edges.push(E("r" + a, "r" + b)));
    return {
      width: 720, height: 250, nodes, edges,
      labels: [
        T("l1", 120, 200, "(a) 六邊形 + 三條長對角線", "strong"), T("l2", 370, 200, "(b) K3,3", "strong"), T("l3", 600, 210, "(c) 三角柱", "strong"),
        T("l4", 245, 230, "(a) ≅ (b)：奇數點 → a, b, c；偶數點 → d, e, f", "ok"), T("l5", 600, 234, "有三角形 → 和 (b) 不同構", "warn"),
      ],
    };
  });
})();
