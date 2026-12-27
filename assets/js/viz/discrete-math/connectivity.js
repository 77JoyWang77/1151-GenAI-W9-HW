/* =====================================================================
   Connectivity（連通性）主題的視覺化
   - connectivity-cuts : 連通元件、割點與橋、κ／λ／δ
   - walk-count        : 用 A^k 的一列數 walk（無向／有向）
   CODE 由 .work/build_viz.py 從 code/discrete-math/connectivity.c 抽出，不要手改
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  const CODE = {
    "comp": [
      "void dfs(int v, int c) {",
      "  comp[v] = c;",
      "  for (int u = 0; u < n; u++)",
      "    if (g[v][u] && !out[u] && !comp[u]) dfs(u, c);   /* 有邊、沒被拿掉、還沒走過 */",
      "}",
      "",
      "int components(void) {                         /* 回傳連通元件的個數（不算被拿掉的點） */",
      "  int count = 0;",
      "  memset(comp, 0, sizeof comp);",
      "  for (int v = 0; v < n; v++)",
      "    if (!out[v] && !comp[v]) dfs(v, ++count);  /* 新的起點 = 新的元件 */",
      "  return count;",
      "}"
    ],
    "cut": [
      "int isCutVertex(int v) {",
      "  int before = components();",
      "  out[v] = 1;",
      "  int after = components();",
      "  out[v] = 0;",
      "  return after > before;",
      "}",
      "",
      "int isBridge(int u, int v) {                   /* 假設 u、v 之間有邊 */",
      "  int before = components();",
      "  g[u][v]--; g[v][u]--;                        /* 暫時拿掉一條 u–v 邊（重邊只拿一條） */",
      "  int after = components();",
      "  g[u][v]++; g[v][u]++;",
      "  return after > before;",
      "}"
    ],
    "klm": [
      "int tryRemove(int from, int k) {               /* 從 from 之後再挑 k 個點拿掉，能不能弄斷？ */",
      "  if (k == 0) return components() > 1;",
      "  for (int v = from; v < n; v++) {",
      "    out[v] = 1;",
      "    int ok = tryRemove(v + 1, k - 1);",
      "    out[v] = 0;",
      "    if (ok) return 1;",
      "  }",
      "  return 0;",
      "}",
      "",
      "int kappa(void) {",
      "  for (int k = 0; k < n - 1; k++)              /* 由小到大試：拿掉 k 個點 */",
      "    if (tryRemove(0, k)) return k;",
      "  return n - 1;                                /* 完全圖：拿到只剩一點都還連通 */",
      "}",
      "",
      "int lambda(void) {                             /* 枚舉切法 (S, V − S)，數跨過去的邊 */",
      "  int best = -1;",
      "  for (int S = 1; S < (1 << n) - 1; S++) {",
      "    if (!(S & 1)) continue;                    /* 固定頂點 0 在 S：同一個切法只算一次 */",
      "    int cross = 0;",
      "    for (int u = 0; u < n; u++)",
      "      for (int v = 0; v < n; v++)",
      "        if ((S >> u & 1) && !(S >> v & 1)) cross += g[u][v];",
      "    if (best < 0 || cross < best) best = cross;",
      "  }",
      "  return best < 0 ? 0 : best;",
      "}",
      "",
      "int minDegree(void) {                          /* δ(G) */",
      "  int best = -1;",
      "  for (int v = 0; v < n; v++) {",
      "    int d = 0;",
      "    for (int u = 0; u < n; u++) d += g[v][u];",
      "    if (best < 0 || d < best) best = d;",
      "  }",
      "  return best;",
      "}"
    ],
    "walk": [
      "void walksFrom(int s, int k, long long cnt[N]) {   /* cnt[v] = (A^k)[s][v] */",
      "  long long nxt[N];",
      "  for (int v = 0; v < n; v++) cnt[v] = (v == s);   /* 長度 0：只有站在原地這一種 */",
      "  for (int step = 1; step <= k; step++) {",
      "    for (int v = 0; v < n; v++) {",
      "      nxt[v] = 0;",
      "      for (int u = 0; u < n; u++)",
      "        nxt[v] += cnt[u] * g[u][v];            /* 最後一步走 u → v */",
      "    }",
      "    memcpy(cnt, nxt, sizeof nxt);",
      "  }",
      "}"
    ]
  };
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  const L = (i) => String.fromCharCode(97 + i);                // 0 → a
  const MAX_V = 8, MAX_E = 16;

  // 解析 "ab bc d"：兩個字母是一條邊，單一字母是（可能孤立的）頂點
  function parse(text, { directed = false } = {}) {
    const toks = text.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (!toks.length) return "請輸入邊，例如：ab bc ca（單一字母代表孤立點，例如 d）";
    const edges = [], seen = new Set();
    let n = 0;
    for (const t of toks) {
      if (/^[a-h]$/.test(t)) { n = Math.max(n, t.charCodeAt(0) - 96); continue; }
      if (!/^[a-h][a-h]$/.test(t)) return `「${esc(t)}」看不懂：邊請用兩個 a～h 的字母（例如 ab），孤立點用一個字母（例如 d）。`;
      const u = t.charCodeAt(0) - 97, v = t.charCodeAt(1) - 97;
      if (u === v) return `「${esc(t)}」是自迴圈（loop），迴圈不影響連通性，本動畫不處理，請拿掉。`;
      const key = directed ? u + ">" + v : Math.min(u, v) + "-" + Math.max(u, v);
      if (seen.has(key)) return `「${esc(t)}」重複了：本動畫只處理簡單圖，每對頂點最多一條${directed ? "同方向的" : ""}邊。`;
      seen.add(key);
      edges.push({ id: "e" + u + "_" + v, u, v });
      n = Math.max(n, u + 1, v + 1);
    }
    if (edges.length > MAX_E) return `最多 ${MAX_E} 條邊，動畫才放得下（目前 ${edges.length} 條）。`;
    if (n < 2) return "至少要有 2 個頂點。";
    return { n, edges };
  }

  function circle(n, cx, cy, R) {
    return Array.from({ length: n }, (_, i) => {
      const a = (-90 + (360 / n) * i) * Math.PI / 180;
      return [cx + R * Math.cos(a), cy + R * Math.sin(a)];
    });
  }

  // ===================================================================
  // 動畫 1：連通元件、割點與橋、κ λ δ
  // ===================================================================
  const PRESETS = {
    "割點範例": { edges: "ab bc bd cd ce ef fg eg eh gh", pos: [[40, 200], [110, 200], [190, 130], [190, 270], [270, 130], [330, 60], [400, 130], [330, 270]] },
    "κ λ 範例": { edges: "ab ag af bg bc gf cd cf ce df de ef", pos: [[60, 110], [60, 290], [250, 290], [390, 290], [390, 110], [250, 110], [140, 200]] },
    "κ<λ<δ": { edges: "ab ac ad bc bd cd ef eg eh fg fh gh ae be", pos: [[160, 110], [160, 290], [40, 110], [40, 290], [250, 200], [330, 100], [330, 300], [400, 200]] },
    "不連通": { edges: "ab bc ca de ef f g", pos: [[70, 110], [190, 110], [130, 220], [270, 90], [380, 140], [300, 220], [180, 320]] },
    "C6": { edges: "ab bc cd de ef fa", pos: null },
    "K4": { edges: "ab ac ad bc bd cd", pos: null },
  };

  register("connectivity-cuts", function (root) {
    const player = new Player(root, {
      title: "Connectivity 連通元件、割點與橋",
      width: 680, height: 400, code: CODE.comp, wide: true,
      legend: [["compare", "目前所在"], ["visited", "已標記元件"], ["removed", "暫時拿掉"], ["active", "割點／橋／切割集合"], ["found", "完成"]],
    });

    let G = null, P = null;
    const adj = (u, v, offE, offV) => G.edges.some((e) => e.id !== offE && !(offV && (offV.has(e.u) || offV.has(e.v))) && ((e.u === u && e.v === v) || (e.u === v && e.v === u)));
    const deg = (v) => G.edges.filter((e) => e.u === v || e.v === v).length;

    // 依目前拿掉的點、邊計算元件：回傳 comp[]（被拿掉的點為 0）與元件數
    function comps(offV, offE) {
      const comp = Array(G.n).fill(0);
      let c = 0;
      const go = (v) => { comp[v] = c; for (let u = 0; u < G.n; u++) if (!comp[u] && !(offV && offV.has(u)) && adj(v, u, offE, offV)) go(u); };
      for (let v = 0; v < G.n; v++) if (!comp[v] && !(offV && offV.has(v))) { c++; go(v); }
      return { comp, count: c };
    }

    function frame(caption, line, opt = {}) {
      const vs = opt.v || {}, es = opt.e || {}, subs = opt.sub || {};
      const nodes = [], edges = [], labels = [], pointers = [];
      for (let i = 0; i < G.n; i++) nodes.push({ id: "v" + i, label: L(i), x: P[i][0], y: P[i][1], r: 19, state: vs[i] || "default", sub: subs[i] || "" });
      G.edges.forEach((e) => edges.push({ id: e.id, from: "v" + e.u, to: "v" + e.v, state: es[e.id] || "default", dashed: es[e.id] === "removed" }));
      if (opt.cur !== undefined) pointers.push({ id: "cur", label: "v", target: "v" + opt.cur, dir: P[opt.cur][1] < 80 ? "down" : "up", state: "compare" });
      (opt.info || []).forEach((t, k) => labels.push({ id: "i" + k, x: 450, y: 40 + k * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, pointers, labels, caption, line };
    }
    const compSub = (comp) => { const s = {}; comp.forEach((c, v) => { if (c) s[v] = "C" + c; }); return s; };

    // ---------- 連通元件：DFS ----------
    function components() {
      player.setCode(CODE.comp);
      const ln = lnOf(CODE.comp);
      const r = new Recorder();
      const comp = Array(G.n).fill(0), vs = {};
      let c = 0;
      const info = () => [["連通元件", "title"], [`目前找到 ${c} 個元件`, "strong"], ["每個新起點 = 新元件", ""]];
      r.push(frame("從 a 開始依序檢查每個頂點：還沒被標記的點，就是一個<b>新元件</b>的起點，從它做 DFS，把走得到的點都標上同一個元件編號。", ln("int count = 0;"), { info: info() }));
      const go = (v, from) => {
        comp[v] = c; vs[v] = "visited";
        const cap = from === undefined
          ? `<b>${L(v)}</b> 還沒標記 → 開新元件 <b>C${c}</b>，從 ${L(v)} 開始 DFS。`
          : `${L(from)} 和 <b>${L(v)}</b> 相鄰，${L(v)} 還沒走過，標成 C${c}，再從 ${L(v)} 往下走。`;
        r.push(frame(cap, from === undefined ? ln("dfs(v, ++count)") : ln("if (g[v][u] && !out[u] && !comp[u])"),
          { v: Object.assign({}, vs, { [v]: "compare" }), sub: compSub(comp), cur: v, info: info() }));
        for (let u = 0; u < G.n; u++) if (!comp[u] && adj(v, u)) go(u, v);
      };
      for (let v = 0; v < G.n; v++) if (!comp[v]) { c++; go(v); }
      const fin = {}; for (let v = 0; v < G.n; v++) fin[v] = "found";
      const e = G.edges.length;
      r.push(frame(`全部頂點都標記完：共 <b>${c}</b> 個連通元件${c === 1 ? "，所以 G 是<b>連通</b>的" : "，G <b>不連通</b>"}。檢查邊數下界：${G.n} 點 ${c} 個元件至少要 n − k = ${G.n - c} 條邊，這裡有 ${e} 條。`, ln("return count;"),
        { v: fin, sub: compSub(comp), info: [["連通元件", "title"], [`k = ${c} 個元件`, "strong"], [c === 1 ? "→ 連通" : "→ 不連通", c === 1 ? "strong" : "warn"], [`e = ${e} ≥ n − k = ${G.n - c}`, ""]] }));
      return r.frames;
    }

    // ---------- 割點與橋：逐一拿掉 ----------
    function cuts() {
      player.setCode(CODE.cut);
      const ln = lnOf(CODE.cut);
      const r = new Recorder();
      const base = comps().count, cutV = [], bridges = [];
      const info = () => [["割點與橋", "title"], [`原本 ${base} 個元件`, ""], [`割點：${cutV.map(L).join("、") || "－"}`, "strong"], [`橋：${bridges.map((e) => L(e.u) + L(e.v)).join("、") || "－"}`, "strong"]];
      r.push(frame(`定義：拿掉後<b>元件數變多</b>的頂點叫 cut vertex（割點），拿掉後元件數變多的邊叫 bridge（橋）。原本有 ${base} 個元件，下面每個點、每條邊都拿掉試試看。`, ln("int before = components();"), { sub: compSub(comps().comp), info: info() }));
      const marks = () => { const v = {}, e = {}; cutV.forEach((x) => (v[x] = "active")); bridges.forEach((x) => (e[x.id] = "active")); return { v, e }; };
      for (let v = 0; v < G.n; v++) {
        const off = new Set([v]), res = comps(off);
        const m = marks(), es = Object.assign({}, m.e);
        G.edges.forEach((e) => { if (e.u === v || e.v === v) es[e.id] = "removed"; });
        const isCut = res.count > base;
        if (isCut) cutV.push(v);
        r.push(frame(`拿掉 <b>${L(v)}</b>（和它的 ${deg(v)} 條邊）：剩下 ${res.count} 個元件，${isCut ? `比 ${base} 多 → <b>${L(v)} 是割點</b>` : `沒有變多 → ${L(v)} 不是割點`}。`,
          isCut ? ln("return after > before;") : ln("int after = components();"),
          { v: Object.assign(m.v, { [v]: "removed" }), e: es, sub: compSub(res.comp), info: info() }));
      }
      G.edges.forEach((e) => {
        const res = comps(null, e.id), m = marks();
        const isB = res.count > base;
        if (isB) bridges.push(e);
        r.push(frame(`拿掉邊 <b>${L(e.u)}${L(e.v)}</b>：剩下 ${res.count} 個元件，${isB ? `變多 → <b>是橋</b>，它不在任何 cycle 上` : `沒變多 → 不是橋（${L(e.u)}、${L(e.v)} 之間還有別的路，這條邊在某個 cycle 上）`}。`,
          isB ? ln("return after > before;") : ln("g[u][v]--; g[v][u]--;"),
          { v: m.v, e: Object.assign(m.e, { [e.id]: "removed" }), sub: compSub(res.comp), info: info() }));
      });
      const m = marks();
      r.push(frame(`完成：${cutV.length ? "割點是 " + cutV.map(L).join("、") : "沒有割點"}，${bridges.length ? "橋是 " + bridges.map((e) => "{" + L(e.u) + "," + L(e.v) + "}").join("、") : "也沒有橋"}。${bridges.length ? "每座橋如果有一端度數 ≥ 2，那一端就是割點。" : "沒有橋：每條邊都在某個 cycle 上。"}這裡是逐一拿掉的暴力法；用一次 DFS 算 low 值的做法見關節點那一頁。`, null,
        { v: m.v, e: m.e, info: info() }));
      return r.frames;
    }

    // ---------- κ λ δ ----------
    function klm() {
      player.setCode(CODE.klm);
      const ln = lnOf(CODE.klm);
      const r = new Recorder();
      const degs = Array.from({ length: G.n }, (_, v) => deg(v));
      const delta = Math.min(...degs), dv = degs.indexOf(delta);
      const sub = {}; degs.forEach((d, v) => (sub[v] = "deg " + d));
      const res = { k: null, l: null };
      const info = () => [["κ ≤ λ ≤ δ", "title"], [`δ = ${delta}`, "strong"], [`κ = ${res.k === null ? "?" : res.k}`, "strong"], [`λ = ${res.l === null ? "?" : res.l}`, "strong"]];
      r.push(frame(`先算 <b>δ(G)</b> = 最小度數 = ${delta}（例如 ${L(dv)}）。把 ${L(dv)} 的 ${delta} 條邊全拿掉，${L(dv)} 就被孤立，所以 λ ≤ δ。`, ln("int minDegree(void)"),
        { v: { [dv]: "compare" }, e: Object.fromEntries(G.edges.filter((e) => e.u === dv || e.v === dv).map((e) => [e.id, "compare"])), sub, info: info() }));
      // κ：由小到大試
      const combos = (k, from = 0, acc = []) => (k === 0 ? [acc] : Array.from({ length: G.n - from }, (_, i) => from + i).flatMap((v) => combos(k - 1, v + 1, acc.concat(v))));
      const C = (a, b) => { let x = 1; for (let i = 0; i < b; i++) x = (x * (a - i)) / (i + 1); return Math.round(x); };
      let kset = null;
      for (let k = 0; k < G.n - 1 && !kset; k++) {
        const hit = combos(k).find((S) => comps(new Set(S)).count > 1);
        if (hit) { kset = hit; res.k = k; break; }
        r.push(frame(k === 0 ? "κ：先看 k = 0，什麼都不拿，圖本來就連通，所以 κ ≥ 1。" : `κ：拿掉 ${k} 個點的 C(${G.n}, ${k}) = ${C(G.n, k)} 種方式全部試過，圖都還連通 → κ ≥ ${k + 1}。`,
          ln("if (tryRemove(0, k)) return k;"), { sub, info: info() }));
      }
      if (kset) {
        const off = new Set(kset), cc = comps(off), vs = {}, es = {};
        kset.forEach((v) => (vs[v] = "active"));
        G.edges.forEach((e) => { if (off.has(e.u) || off.has(e.v)) es[e.id] = "removed"; });
        r.push(frame(kset.length === 0 ? "圖本來就<b>不連通</b>，不用拿任何點：κ = 0，λ 也是 0。" : `拿掉 {${kset.map(L).join(", ")}}，剩下的點分成 ${cc.count} 塊（C1、C2…）：<b>κ = ${res.k}</b>。比它少的點數都試過斷不開。`,
          kset.length ? ln("if (k == 0) return components() > 1;") : ln("if (tryRemove(0, k)) return k;"), { v: vs, e: es, sub: compSub(cc.comp), info: info() }));
      } else {
        res.k = G.n - 1;
        r.push(frame(`拿到只剩 1 個點都斷不開：這是完全圖 K<sub>${G.n}</sub>，依定義 <b>κ = n − 1 = ${G.n - 1}</b>。`, ln("return n - 1;"), { sub, info: info() }));
      }
      // λ：枚舉切法 S（含 a）
      let best = null;
      for (let S = 1; S < (1 << G.n) - 1; S++) {
        if (!(S & 1)) continue;
        const cross = G.edges.filter((e) => ((S >> e.u) & 1) !== ((S >> e.v) & 1));
        const pc = (x) => { let c = 0; for (; x; x &= x - 1) c++; return c; };
        const bal = Math.min(pc(S), G.n - pc(S));               // 同樣少時，挑兩邊比較平均的切法，比較好看出瓶頸
        if (!best || cross.length < best.cross.length || (cross.length === best.cross.length && bal > best.bal)) best = { S, cross, bal };
      }
      res.l = best.cross.length;
      const vs = {}, es = {};
      for (let v = 0; v < G.n; v++) vs[v] = (best.S >> v) & 1 ? "visited" : "default";
      best.cross.forEach((e) => (es[e.id] = "active"));
      const sideA = [...Array(G.n).keys()].filter((v) => (best.S >> v) & 1).map(L).join(", ");
      r.push(frame(`λ：把頂點分成兩邊 S 和 V − S（固定 a 在 S，共 2<sup>${G.n - 1}</sup> − 1 = ${(1 << (G.n - 1)) - 1} 種），數跨過去的邊。最少的是 S = {${sideA}}（青色），跨越的邊只有 ${res.l} 條（橘）：<b>λ = ${res.l}</b>。`,
        ln("if ((S >> u & 1) && !(S >> v & 1)) cross += g[u][v];"), { v: vs, e: es, sub, info: info() }));
      const rel = (a, b) => (a < b ? "&lt;" : "=");
      r.push(frame(`結果 κ = ${res.k}、λ = ${res.l}、δ = ${delta}：κ ${rel(res.k, res.l)} λ ${rel(res.l, delta)} δ，符合 Whitney 不等式 κ ≤ λ ≤ δ。${res.k < res.l ? "κ 比 λ 小，表示有一個點身上集中了好幾條關鍵的邊，拿掉它一次就全部帶走。" : ""}`, null,
        { v: Object.fromEntries([...Array(G.n).keys()].map((v) => [v, "found"])), sub, info: info().concat([[`κ ≤ λ ≤ δ：${res.k} ≤ ${res.l} ≤ ${delta}`, "strong"]]) }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const input = ui.input(player, { placeholder: "邊，例如 ab bc ca", value: PRESETS["割點範例"].edges, width: 230 });
    let curPos = PRESETS["割點範例"].pos;
    input.addEventListener("input", () => (curPos = null));
    const build = () => {
      const g = parse(input.value);
      if (typeof g === "string") {
        input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
        if (G) player.load([frame(`${iconHTML("alert")} ${g}`, null)], { autoplay: false });
        return false;
      }
      G = g; P = curPos && curPos.length === G.n ? curPos : circle(G.n, 220, 205, 150);
      return true;
    };
    ui.button(player, "連通元件", () => build() && player.load(components()));
    ui.button(player, "割點與橋", () => build() && player.load(cuts()));
    ui.button(player, "κ λ δ", () => build() && player.load(klm()));
    Object.keys(PRESETS).forEach((name) => ui.button(player, name, () => {
      input.value = PRESETS[name].edges; curPos = PRESETS[name].pos;
      build();
      player.setCode(CODE.comp);
      player.load([frame(`載入「${esc(name)}」。按 <b>連通元件</b> 用 DFS 標出元件，按 <b>割點與橋</b> 逐一拿掉每個點和每條邊，按 <b>κ λ δ</b> 算點連通度、邊連通度與最小度數。`, null)], { autoplay: false });
    }, "ghost"));

    build();
    const demo = cuts();
    demo[0].caption = iconHTML("play") + " 按播放看示範：這是中大考古題的圖，逐一拿掉每個點、每條邊，看元件數有沒有變多。也可以點下方的範例，或自己輸入邊（例如 <code>ab bc ca d</code>，單一字母代表孤立點）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：A^k 數 walk
  // ===================================================================
  const WPRESETS = {
    "K5": { edges: "ab ac ad ae bc bd be cd ce de", s: "a", k: 6, dir: false },
    "C5 加弦": { edges: "ab bc cd de ea ac", s: "a", k: 4, dir: false, pos: [[180, 60], [300, 150], [250, 300], [110, 300], [60, 150]] },
    "路徑 P4": { edges: "ab bc cd", s: "a", k: 5, dir: false },
    "有向圖": { edges: "ba ae ad eb ed db bc dc", s: "a", k: 4, dir: true },
  };

  register("walk-count", function (root) {
    const player = new Player(root, {
      title: "Counting Walks 用 A^k 數 walk",
      width: 700, height: 380, code: CODE.walk, wide: true,
      legend: [["compare", "這一步舉例的點"], ["visited", "能一步走進來的點"], ["found", "完成"]],
    });
    const ln = lnOf(CODE.walk);

    let G = null, P = null, directed = false;
    const TX = 420, TY = 56;
    const colW = () => Math.min(56, Math.floor(280 / G.n));         // 表格欄寬：點越多欄越窄
    const maxDigits = () => Math.floor((colW() - 4) / 9);            // 一個數字約 9px 寬，放得下幾位數

    function frame(caption, line, opt = {}) {
      const vs = opt.v || {}, es = opt.e || {}, TS = colW();
      const nodes = [], edges = [], labels = [], pointers = [];
      for (let i = 0; i < G.n; i++) nodes.push({ id: "v" + i, label: L(i), x: P[i][0], y: P[i][1], r: 19, state: vs[i] || "default", sub: opt.cnt ? "w = " + opt.cnt[i] : "" });
      G.edges.forEach((e) => edges.push({ id: e.id, from: "v" + e.u, to: "v" + e.v, state: es[e.id] || "default", directed }));
      if (opt.s !== undefined) pointers.push({ id: "s", label: "起點", target: "v" + opt.s, dir: P[opt.s][1] < 80 ? "left" : "up", state: "compare" });
      // 右側表格：第 k 列 = A^k 的第 s 列
      labels.push({ id: "th", x: TX - 46, y: TY - 26, text: "k", cls: "title", anchor: "middle" });
      for (let v = 0; v < G.n; v++) labels.push({ id: "h" + v, x: TX + v * TS, y: TY - 26, text: L(v), cls: "title", anchor: "middle" });
      (opt.rows || []).forEach((row, k) => {
        const last = k === opt.rows.length - 1;
        labels.push({ id: "r" + k, x: TX - 46, y: TY + k * 26, text: String(k), cls: last ? "strong" : "", anchor: "middle" });
        row.forEach((x, v) => labels.push({ id: `c${k}_${v}`, x: TX + v * TS, y: TY + k * 26, text: String(x), cls: last ? "strong" : "", anchor: "middle" }));
      });
      if (opt.note) labels.push({ id: "note", x: TX - 60, y: TY + (opt.rows || []).length * 26 + 14, text: opt.note, cls: "strong", anchor: "start" });
      return { nodes, edges, pointers, labels, caption, line };
    }

    // into(v)：最後一步可以走進 v 的點（無向 = 鄰居；有向 = 有 u → v 的 u）
    const into = (v) => G.edges.filter((e) => e.v === v || (!directed && e.u === v)).map((e) => ({ u: e.v === v ? e.u : e.v, e }));

    function run(s, K) {
      const r = new Recorder();
      let cnt = Array.from({ length: G.n }, (_, v) => (v === s ? 1 : 0));
      const rows = [cnt.slice()];
      r.push(frame(`(A<sup>k</sup>)<sub>${L(s)}v</sub> = 從 ${L(s)} 到 v、長度 k 的 walk 數。只要 A<sup>k</sup> 的第 ${L(s)} 列：長度 0 時只有「站在 ${L(s)} 不動」這一種，所以 w[${L(s)}] = 1，其他都是 0。`, ln("cnt[v] = (v == s);"),
        { cnt, rows, s, v: { [s]: "compare" } }));
      for (let k = 1; k <= K; k++) {
        const nxt = Array.from({ length: G.n }, (_, v) => into(v).reduce((a, x) => a + cnt[x.u], 0));
        if (Math.max(...nxt) >= 10 ** maxDigits()) {             // 先檢查，超過就不畫這一列
          r.push(frame(`${iconHTML("alert")} 第 ${k} 步的數字會超過 ${maxDigits()} 位數，表格放不下，先停在 k = ${k - 1}（點越多、欄越窄）。walk 數大約以「最大度數的 k 次方」成長，可以把 k 調小。`, null, { cnt, rows, s }));
          return r.frames;
        }
        // 挑一個例子：新值最大的點
        let ex = 0; nxt.forEach((x, v) => { if (x > nxt[ex]) ex = v; });
        const from = into(ex), vs = {}, es = {};
        from.forEach((x) => { vs[x.u] = "visited"; es[x.e.id] = "visited"; });
        vs[ex] = "compare";
        const terms = from.map((x) => `${L(x.u)}:${cnt[x.u]}`).join(" + ");
        cnt = nxt; rows.push(cnt.slice());
        r.push(frame(`第 ${k} 步：長度 ${k} 的 walk = 長度 ${k - 1} 的 walk 再走一條邊。所以 v 的新值 = 所有「能一步走到 v」的點的舊值相加。例如 <b>${L(ex)}</b>：${from.length ? `${directed ? "走得進" : "鄰居"} ${from.map((x) => L(x.u)).join("、")} 上一步是 ${terms.replace(/[a-h]:/g, "")}，合計 <b>${nxt[ex]}</b>` : "沒有點能走進來，是 0"}。`,
          ln("nxt[v] += cnt[u] * g[u][v];"), { cnt, rows, s, v: vs, e: es }));
      }
      const fin = {}; for (let v = 0; v < G.n; v++) fin[v] = "found";
      const sum = cnt.reduce((a, b) => a + b, 0);
      const t = (s + 1) % G.n;
      r.push(frame(`完成：最後一列就是 A<sup>${K}</sup> 的第 ${L(s)} 列。例如 ${L(s)} 到 ${L(t)} 長度 ${K} 的 walk 有 <b>${cnt[t]}</b> 條，回到 ${L(s)} 自己有 <b>${cnt[s]}</b> 條；從 ${L(s)} 出發長度 ${K} 的 walk 總共 ${sum} 條。注意這些是 walk，可以重複點和邊。`, ln("memcpy(cnt, nxt, sizeof nxt);"),
        { cnt, rows, s, v: fin, note: `粗體那一列 = A^${K} 的第 ${L(s)} 列` }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const input = ui.input(player, { placeholder: "邊，例如 ab bc ca", value: WPRESETS["K5"].edges, width: 200 });
    const sIn = ui.input(player, { placeholder: "起點", value: "a", width: 52 });
    const kIn = ui.input(player, { placeholder: "k", value: "6", width: 52, type: "number" });
    let curPos = null;
    input.addEventListener("input", () => (curPos = null));
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const err = (msg) => { if (G) player.load([frame(`${iconHTML("alert")} ${msg}`, null)], { autoplay: false }); };
    const go = () => {
      const g = parse(input.value, { directed });
      if (typeof g === "string") { flash(input); err(g); return; }
      const k = ui.int(kIn, { min: 1, max: 8 });
      if (k === null) { err("k 請輸入 1～8 的整數（表格最多放 8 步）。"); return; }
      const st = sIn.value.trim().toLowerCase();
      if (!/^[a-h]$/.test(st) || st.charCodeAt(0) - 97 >= g.n) { flash(sIn); err(`起點請輸入圖中的一個頂點（a～${L(g.n - 1)}）。`); return; }
      G = g; P = curPos && curPos.length === G.n ? curPos : circle(G.n, 200, 190, 130);
      player.load(run(st.charCodeAt(0) - 97, k));
    };
    ui.button(player, "計算", go);
    const dirBtn = ui.button(player, "改成有向", () => { directed = !directed; dirBtn.textContent = directed ? "改成無向" : "改成有向"; go(); }, "ghost");
    Object.keys(WPRESETS).forEach((name) => ui.button(player, name, () => {
      const p = WPRESETS[name];
      input.value = p.edges; sIn.value = p.s; kIn.value = String(p.k); curPos = p.pos || null;
      directed = p.dir; dirBtn.textContent = directed ? "改成無向" : "改成有向";
      go();
    }, "ghost"));

    G = parse(WPRESETS["K5"].edges); P = circle(G.n, 200, 190, 130);
    const demo = run(0, 6);
    demo[0].caption = iconHTML("play") + " 按播放看示範：在 K<sub>5</sub> 上從 a 出發，一步一步推出 A<sup>6</sup> 的第 a 列，最後 a 到 b 是 819 條（中正考古題）。可以改起點、k、按「改成有向」，或點下方範例。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const V = (id, label, x, y, st, sub) => ({ id, label, x, y, r: 17, state: st || "default", sub: sub || "" });
  const E = (a, b, st, more) => Object.assign({ from: a, to: b, state: st || "default" }, more || {});
  const T = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls: cls || "", anchor: anchor || "middle" });

  // 圖 1：walk、trail、path
  figure("connectivity-walk-path", () => {
    const sq = (p, dx, st) => [V(p + "a", "a", 60 + dx, 50, st.a), V(p + "b", "b", 220 + dx, 50, st.b), V(p + "c", "c", 220 + dx, 170, st.c), V(p + "d", "d", 60 + dx, 170, st.d)];
    return {
      width: 680, height: 270,
      nodes: [...sq("p", 0, { a: "active" }), ...sq("q", 360, {})],
      edges: [
        E("pa", "pb", "visited"), E("pb", "pc", "visited"), E("pc", "pa", "visited"), E("pa", "pd", "visited"), E("pc", "pd"),
        E("qa", "qb", "visited"), E("qb", "qc", "visited"), E("qc", "qd", "visited"), E("qa", "qc"), E("qd", "qa"),
      ],
      labels: [
        T("l1", 140, 222, "(a) a → b → c → a → d", "strong"), T("l2", 140, 248, "邊不重複、a 經過兩次：trail，不是 path", "warn"),
        T("l3", 500, 222, "(b) a → b → c → d", "strong"), T("l4", 500, 248, "頂點都不重複：path，長度 3", ""),
      ],
    };
  });

  // 圖 2：連通元件
  figure("connectivity-components", () => ({
    width: 680, height: 250,
    nodes: [
      V("a", "a", 60, 50, "visited", "C1"), V("b", "b", 180, 50, "visited", "C1"), V("c", "c", 120, 150, "visited", "C1"), V("d", "d", 240, 150, "visited", "C1"),
      V("e", "e", 310, 150, "compare", "C2"), V("f", "f", 410, 150, "compare", "C2"),
      V("g", "g", 470, 60, "new", "C3"),
    ],
    edges: [E("a", "b", "visited"), E("b", "c", "visited"), E("c", "a", "visited"), E("c", "d", "visited"), E("e", "f", "compare")],
    labels: [
      T("t1", 520, 70, "n = 7 個點", "", "start"), T("t2", 520, 98, "k = 3 個元件", "strong", "start"), T("t3", 520, 126, "e = 5 條邊", "", "start"),
      T("t4", 520, 154, "e ≥ n − k = 4", "strong", "start"),
      T("t5", 340, 232, "同一個元件內任兩點有路徑；不同元件之間完全沒有邊", ""),
    ],
  }));

  // 圖 3：割點與橋（中大考古題的圖）
  figure("connectivity-cut-example", () => ({
    width: 640, height: 270,
    nodes: [
      V("a", "a", 40, 120), V("b", "b", 130, 120, "active"), V("c", "c", 230, 60, "active"), V("d", "d", 230, 180),
      V("e", "e", 350, 60, "active"), V("f", "f", 460, 30), V("g", "g", 560, 100), V("h", "h", 460, 180),
    ],
    edges: [E("a", "b", "active"), E("b", "c"), E("b", "d"), E("c", "d"), E("c", "e", "active"), E("e", "f"), E("f", "g"), E("e", "g"), E("e", "h"), E("g", "h")],
    labels: [
      T("t1", 320, 232, "割點（橘）：b、c、e　　橋（橘線）：{a,b}、{c,e}", "strong"),
      T("t2", 320, 258, "d 在三角形 b-c-d 上，{b,d} 也在這個三角形上：都不會斷開", ""),
    ],
  }));

  // 圖 4：κ < λ < δ
  figure("connectivity-whitney", () => ({
    width: 640, height: 300,
    nodes: [
      V("c", "c", 50, 60), V("d", "d", 50, 190), V("a", "a", 180, 60), V("b", "b", 180, 190),
      V("e", "e", 310, 125, "active"), V("f", "f", 420, 60), V("g", "g", 420, 190), V("h", "h", 540, 125),
    ],
    edges: [
      E("a", "b"), E("a", "c"), E("a", "d"), E("b", "c"), E("b", "d"), E("c", "d"),
      E("e", "f"), E("e", "g"), E("e", "h"), E("f", "g"), E("f", "h"), E("g", "h"),
      E("a", "e", "removed"), E("b", "e", "removed"),
    ],
    labels: [
      T("t1", 320, 244, "κ = 1：拿掉 e（橘）　λ = 2：拿掉兩條紅線　δ = 3：例如 c", "strong"),
      T("t2", 320, 272, "兩條關鍵的邊都接在 e 上，拿掉 e 一次就全部帶走", ""),
    ],
  }));

  // 圖 5：強連通、弱連通、不連通
  figure("connectivity-directed", () => {
    const D = (a, b, st) => E(a, b, st, { directed: true });
    return {
      width: 680, height: 250,
      nodes: [
        V("a1", "a", 110, 40, "found"), V("b1", "b", 180, 160, "found"), V("c1", "c", 40, 160, "found"),
        V("a2", "a", 340, 40), V("b2", "b", 410, 160), V("c2", "c", 270, 160, "removed"),
        V("a3", "a", 530, 40), V("b3", "b", 640, 40), V("c3", "c", 530, 160), V("d3", "d", 640, 160),
      ],
      edges: [D("a1", "b1", "found"), D("b1", "c1", "found"), D("c1", "a1", "found"), D("a2", "b2"), D("b2", "c2"), D("a2", "c2"), D("a3", "b3"), D("c3", "d3")],
      labels: [
        T("l1", 110, 214, "(a) 強連通", "strong"), T("l2", 110, 238, "a → b → c → a 繞一圈"),
        T("l3", 340, 214, "(b) 只有弱連通", "strong"), T("l4", 340, 238, "c 出度 0，走不出去"),
        T("l5", 585, 214, "(c) 不連通", "warn"), T("l6", 585, 238, "忽略方向也分成兩塊"),
      ],
    };
  });

  // 圖 6：同度數序列，連通性不同
  figure("connectivity-invariant", () => ({
    width: 680, height: 270,
    nodes: [
      V("a", "a", 40, 50), V("b", "b", 40, 170), V("c", "c", 130, 110, "active"), V("d", "d", 230, 110, "active"), V("e", "e", 320, 50), V("f", "f", 320, 170),
      V("u1", "1", 500, 25), V("u2", "2", 600, 70), V("u3", "3", 600, 150), V("u4", "4", 500, 195), V("u5", "5", 400, 150), V("u6", "6", 400, 70),
    ],
    edges: [E("a", "b"), E("b", "c"), E("c", "a"), E("c", "d", "active"), E("d", "e"), E("e", "f"), E("f", "d"),
      E("u1", "u2"), E("u2", "u3"), E("u3", "u4"), E("u4", "u5"), E("u5", "u6"), E("u6", "u1"), E("u1", "u4")],
    labels: [
      T("l1", 180, 234, "(a) 割點 c、d，橋 {c,d}：κ = λ = 1", "strong"),
      T("l2", 500, 234, "(b) 沒有割點、沒有橋：κ = λ = 2", "strong"),
      T("l3", 340, 262, "兩者度數都是 3, 3, 2, 2, 2, 2，都有 7 條邊"),
    ],
  }));
})();
