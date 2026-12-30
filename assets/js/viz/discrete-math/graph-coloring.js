/* =====================================================================
   Graph Coloring（圖的著色）主題的視覺化
   - graph-coloring-greedy : greedy 著色（輸入順序 / Welsh–Powell），最後比較不同順序的顏色數與 χ(G)
   - graph-coloring-poly   : chromatic polynomial 的刪除收縮遞迴，最後代入 k、讀出 χ(G)
   - 靜態圖：graph-coloring-schedule、graph-coloring-proper、graph-coloring-special、
             graph-coloring-lower-bounds、graph-coloring-greedy-order、graph-coloring-deletion、graph-coloring-edge
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, register, ui, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 code/discrete-math/graph-coloring.c 抽出（不要手改）
  const CODE_GREEDY = /*CODE_GREEDY*/[
    "int greedyColor(const int order[], int color[]) {",
    "  int used[N + 2], maxc = 0;",
    "  for (int v = 0; v < n; v++) color[v] = 0;    /* 0 = 還沒著色 */",
    "  for (int i = 0; i < n; i++) {",
    "    int v = order[i];",
    "    for (int c = 1; c <= n + 1; c++) used[c] = 0;",
    "    for (int u = 0; u < n; u++)",
    "      if (adj[v][u] && color[u]) used[color[u]] = 1;   /* 已著色的鄰居用掉的顏色 */",
    "    int c = 1;",
    "    while (used[c]) c++;                       /* 最小可用顏色，最多 deg(v) + 1 */",
    "    color[v] = c;",
    "    if (c > maxc) maxc = c;",
    "  }",
    "  return maxc;                                 /* 這個順序用了幾種顏色 */",
    "}",
  ];
  const CODE_POLY = /*CODE_POLY*/[
    "void chromPoly(const Graph *g, Poly p) {",
    "  int v = aliveCount(g), m = edgeCount(g);",
    "  if (m == v * (v - 1) / 2) { completePoly(p, v); return; }    /* 完全圖（含單一頂點） */",
    "  int c = components(g);",
    "  if (m == v - c) { forestPoly(p, v, c); return; }              /* 森林：沒有 cycle */",
    "  int u = 0, w = 0;",
    "  pickEdge(g, &u, &w);",
    "  Graph del = *g, con = *g;",
    "  del.a[u][w] = del.a[w][u] = 0;                                /* G − e：刪掉這條邊 */",
    "  contract(&con, u, w);                                         /* G / e：兩端縮成一點 */",
    "  Poly p1, p2;",
    "  chromPoly(&del, p1);",
    "  chromPoly(&con, p2);",
    "  for (int i = 0; i <= N; i++) p[i] = p1[i] - p2[i];           /* P(G) = P(G − e) − P(G / e) */",
    "}",
  ];
  const lnOf = (CODE) => (s) => CODE.findIndex((l) => l.includes(s)) + 1;

  // 顏色編號 → 分組色 tone g1～g6（CLAUDE.md 9.4）；色 7 以上循環使用，一律在節點下方寫「色 n」
  const NTONE = 6;
  const toneOf = (c) => "g" + (((c - 1) % NTONE) + 1);
  const LEGEND = Array.from({ length: NTONE }, (_, i) => [toneOf(i + 1), "色 " + (i + 1)]);
  const colorNode = (node, c) => {
    if (!c) return node;
    node.tone = toneOf(c);
    node.sub = "色 " + c;
    return node;
  };

  const ring = (k, cx, cy, r, rot = -90) => Array.from({ length: k }, (_, i) => {
    const a = (rot + (360 / k) * i) * Math.PI / 180;
    return [Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))];
  });

  // ---------- 解析「12 23 31」這種邊列表 ----------
  function parseEdges(text, maxV) {
    const toks = text.trim().split(/[\s,，]+/).filter(Boolean);
    if (!toks.length) return "請輸入邊，例如：12 23 31";
    const edges = [], seen = {};
    let n = 0;
    for (const t of toks) {
      const re = new RegExp("^[1-" + maxV + "]{2}$");
      if (!re.test(t)) return `「${esc(t)}」不是合法的邊：請用兩個 1～${maxV} 的數字，例如 12（最多 ${maxV} 個頂點）。`;
      const u = +t[0] - 1, v = +t[1] - 1;
      if (u === v) return `「${esc(t)}」是自迴圈：有自迴圈的點和自己相鄰，不可能合法著色。`;
      const key = Math.min(u, v) + "-" + Math.max(u, v);
      if (seen[key]) return `「${esc(t)}」重複了：重邊不影響著色，請只寫一次。`;
      seen[key] = 1;
      edges.push([Math.min(u, v), Math.max(u, v)]);
      n = Math.max(n, u + 1, v + 1);
    }
    return { n, edges };
  }
  function makeAdj(n, edges) {
    const A = Array.from({ length: n }, () => Array(n).fill(0));
    edges.forEach(([u, v]) => { A[u][v] = A[v][u] = 1; });
    return A;
  }
  function greedy(A, order) {
    const n = A.length, color = Array(n).fill(0);
    let maxc = 0;
    order.forEach((v) => {
      const used = {};
      for (let u = 0; u < n; u++) if (A[v][u] && color[u]) used[color[u]] = 1;
      let c = 1;
      while (used[c]) c++;
      color[v] = c; maxc = Math.max(maxc, c);
    });
    return { color, maxc };
  }
  function welshPowell(A) {               // 度數遞減，同度數照編號（和 C 的穩定插入排序相同）
    const n = A.length, deg = A.map((r) => r.reduce((s, x) => s + x, 0));
    return [...Array(n).keys()].sort((a, b) => deg[b] - deg[a] || a - b);
  }
  function chromaticNumber(A) {
    const n = A.length, col = Array(n).fill(0);
    function tryColor(v, k) {
      if (v === n) return true;
      for (let c = 1; c <= k; c++) {
        let ok = true;
        for (let u = 0; u < v; u++) if (A[v][u] && col[u] === c) { ok = false; break; }
        if (!ok) continue;
        col[v] = c;
        if (tryColor(v + 1, k)) return true;
      }
      return false;
    }
    let k = 1;
    while (!tryColor(0, k)) k++;
    return k;
  }

  // ===================================================================
  // 動畫 1：greedy 著色
  // ===================================================================
  register("graph-coloring-greedy", function (root) {
    const CODE = CODE_GREEDY, ln = lnOf(CODE);
    const LN = {
      init: ln("color[v] = 0;"),
      used: ln("used[color[u]] = 1;"),
      pick: ln("color[v] = c;"),
      ret: ln("return maxc;"),
    };
    const W = 660, H = 480, OY = 436, IX = 440, DY = 40;   // DY：圖往下移，讓頂端節點上方的「目前」放得下
    const player = new Player(root, {
      title: "Greedy Coloring 貪婪著色", width: W, height: H, code: CODE, legend: LEGEND.concat([["compare", "目前頂點（外框）"], ["active", "連到已著色鄰居"]]), wide: true,
    });

    const PRESETS = {
      "冠狀圖": { edges: "16 17 18 25 27 28 35 36 38 45 46 47", order: "1 5 2 6 3 7 4 8",
        pos: [[60, 60], [160, 60], [260, 60], [360, 60], [60, 290], [160, 290], [260, 290], [360, 290]] },
      "考試排程": { edges: "12 13 14 23 25 34 36 45 47 56 67", order: "1 2 3 4 5 6 7",
        pos: [[110, 60], [300, 60], [210, 150], [60, 220], [370, 200], [300, 300], [120, 310]] },
      "C5": { edges: "12 23 34 45 51", order: "1 2 3 4 5", pos: ring(5, 215, 180, 130) },
      "W5": { edges: "12 23 34 45 51 16 26 36 46 56", order: "6 1 2 3 4 5", pos: ring(5, 215, 180, 135).concat([[215, 180]]) },
      "台大 113": { edges: "19 15 17 14 18 59 79 57 45 35 56 47 37 67 48 24 26 36", order: "1 2 3 4 5 6 7 8 9",
        pos: [[130, 140], [300, 315], [400, 150], [170, 260], [300, 100], [360, 260], [250, 195], [40, 220], [190, 45]] },
    };

    let G = null, A = null, P = null, order = null;
    const name = (v) => String(v + 1);

    function frame(color, opt) {
      const o = opt || {};
      const nodes = [], edges = [], labels = [], pointers = [];
      for (let v = 0; v < G.n; v++) nodes.push(colorNode({ id: "v" + v, label: name(v), x: P[v][0], y: P[v][1] + DY, r: 19, state: v === o.cur ? "compare" : "default" }, color[v]));
      G.edges.forEach(([u, v]) => {
        const hot = o.cur != null && (u === o.cur || v === o.cur) && color[u === o.cur ? v : u];
        edges.push({ from: "v" + u, to: "v" + v, state: hot ? "active" : "default" });
      });
      labels.push({ id: "ot", x: 16, y: OY, text: "順序", cls: "title", anchor: "start" });
      order.forEach((v, i) => {
        nodes.push(colorNode({ id: "o" + i, label: name(v), x: 82 + i * 42, y: OY, shape: "box", w: 34, h: 28, state: i === o.idx ? "default" : (color[v] ? "default" : "muted") }, color[v]));
      });
      if (o.cur != null) {
        pointers.push({ id: "pc", label: "目前", target: "v" + o.cur, dir: "up", state: "default" });
        pointers.push({ id: "po", label: "", target: "o" + o.idx, dir: "up", state: "default" });
      }
      (o.info || []).forEach((t, i) => labels.push({ id: "i" + i, x: IX, y: 60 + i * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels, pointers, caption: o.caption || "", line: o.line == null ? null : o.line };
    }

    function run() {
      const r = new Recorder();
      const color = Array(G.n).fill(0);
      let maxc = 0;
      const seq = order.map(name).join(" → ");
      r.push(frame(color, {
        caption: `順序 ${esc(seq)}。每輪看目前頂點的<b>已著色鄰居</b>用掉哪些顏色，給它<b>最小的可用顏色</b>；還沒著色的鄰居先不管。`,
        line: LN.init, info: [["已用顏色：0 色", "strong"]],
      }));
      order.forEach((v, i) => {
        const nb = [];
        for (let u = 0; u < G.n; u++) if (A[v][u] && color[u]) nb.push(u);
        const usedSet = [...new Set(nb.map((u) => color[u]))].sort((a, b) => a - b);
        const nbTxt = nb.length ? nb.map((u) => `${name(u)}（色 ${color[u]}）`).join("、") : "";
        r.push(frame(color, {
          cur: v, idx: i, line: LN.used,
          caption: nb.length
            ? `第 ${i + 1} 個處理 <b>${name(v)}</b>：已著色的鄰居 ${nbTxt}，用掉 {${usedSet.join(", ")}}。`
            : `第 ${i + 1} 個處理 <b>${name(v)}</b>：還沒有已著色的鄰居，什麼顏色都能用。`,
          info: [["已用顏色：" + maxc + " 色", "strong"], ["鄰居用掉：" + (usedSet.length ? "{" + usedSet.join(", ") + "}" : "無"), ""]],
        }));
        let c = 1;
        while (usedSet.includes(c)) c++;
        color[v] = c;
        const isNew = c > maxc;
        maxc = Math.max(maxc, c);
        r.push(frame(color, {
          cur: v, idx: i, line: LN.pick,
          caption: `最小可用的顏色是 <b>${c}</b>，${name(v)} 塗色 ${c}` + (isNew ? `（第一次用到色 ${c}，目前共 ${maxc} 色）。` : "，沒有增加顏色數。") +
            (c > NTONE ? ` 色 7 以上循環使用前 6 種底色，看節點下方的「色 ${c}」分辨。` : ""),
          info: [["已用顏色：" + maxc + " 色", "strong"], [`${name(v)} → 色 ${c}`, isNew ? "warn" : "ok"]],
        }));
      });
      const ident = [...Array(G.n).keys()];
      const wp = welshPowell(A);
      const kWP = greedy(A, wp).maxc, kId = greedy(A, ident).maxc, chi = chromaticNumber(A);
      const info = [
        ["這個順序：" + maxc + " 色", "strong"],
        ["編號順序 1…n：" + kId + " 色", ""],
        ["Welsh–Powell：" + kWP + " 色", ""],
        ["  （" + wp.map(name).join(" ") + "）", ""],
        ["χ(G) = " + chi + "（回溯求最小值）", "ok"],
      ];
      const gap = maxc - chi;
      r.push(frame(color, {
        line: LN.ret, info,
        caption: `完成：這個順序用了 <b>${maxc}</b> 色，χ(G) = ${chi}。` +
          (gap > 0 ? `greedy 多用了 ${gap} 色：它只保證 ≤ Δ + 1，<b>不保證最少</b>，結果取決於順序。` : "這次 greedy 剛好用到最少的顏色數，但換個順序就不一定。") +
          " 每個顏色的點彼此都不相鄰（色類是獨立集）。",
      }));
      return r.frames;
    }

    const input = ui.input(player, { value: PRESETS["冠狀圖"].edges, width: 230, placeholder: "邊，例如 12 23 31" });
    const ordIn = ui.input(player, { value: PRESETS["冠狀圖"].order, width: 150, placeholder: "順序（空白 = 1…n）" });
    let curPos = PRESETS["冠狀圖"].pos;
    input.addEventListener("input", () => { curPos = null; });
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const fail = (el, msg) => {
      flash(el);
      if (G) player.load([Object.assign(frame(Array(G.n).fill(0), {}), { caption: `${iconHTML("alert")} ${msg}` })], { autoplay: false });
      return false;
    };
    function build(useWP) {
      const g = parseEdges(input.value, 9);
      if (typeof g === "string") return fail(input, g);
      const A2 = makeAdj(g.n, g.edges);
      let ord;
      if (useWP) {
        ord = welshPowell(A2);
        ordIn.value = ord.map((v) => v + 1).join(" ");
      } else {
        let s = ordIn.value.trim();
        if (!s) ord = [...Array(g.n).keys()];
        else {
          let toks = s.split(/[\s,，→>-]+/).filter(Boolean);
          if (toks.length === 1 && /^\d+$/.test(toks[0])) toks = toks[0].split("");
          if (toks.some((t) => !/^[1-9]$/.test(t))) return fail(ordIn, "順序請寫成以空白分隔的頂點編號，例如 3 1 2。");
          ord = toks.map((t) => +t - 1);
          const bad = ord.find((v) => v >= g.n);
          if (bad != null) return fail(ordIn, `順序裡的 ${bad + 1} 不是圖上的頂點（圖只有 1～${g.n}）。`);
          if (new Set(ord).size !== ord.length) return fail(ordIn, "順序裡有重複的頂點，每個頂點只能出現一次。");
          if (ord.length !== g.n) {
            const miss = [...Array(g.n).keys()].filter((v) => !ord.includes(v)).map((v) => v + 1);
            return fail(ordIn, `順序少了頂點 ${miss.join("、")}：每個頂點都要排進去（留白就用 1…${g.n}）。`);
          }
        }
      }
      G = g; A = A2; order = ord;
      P = curPos && curPos.length >= G.n ? curPos.slice(0, G.n) : ring(G.n, 215, 180, 128);
      return true;
    }
    ui.button(player, "著色", () => build(false) && player.load(run()));
    ui.button(player, "Welsh–Powell", () => build(true) && player.load(run()));
    Object.keys(PRESETS).forEach((nm) => ui.button(player, nm, () => {
      input.value = PRESETS[nm].edges; ordIn.value = PRESETS[nm].order; curPos = PRESETS[nm].pos;
      if (build(false)) player.load(run());
    }, "ghost"));

    build(false);
    const demo = run();
    demo[0].caption = iconHTML("play") + " 按播放看示範：冠狀圖（1～4 和 5～8 之間，編號不對應的才相連）是二分圖，χ = 2，但照 1 5 2 6 3 7 4 8 的順序 greedy 會用到 4 色。播完按「Welsh–Powell」比較，或點其他例子、自己輸入邊（例如 <code>12 23 31</code>，頂點 1～9）與順序。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：chromatic polynomial 的刪除收縮
  // ===================================================================
  const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sup = (e) => String(e).split("").map((d) => SUP[+d]).join("");
  const polyMul = (p, q) => {
    const r = Array(p.length + q.length - 1).fill(0);
    p.forEach((a, i) => q.forEach((b, j) => { r[i + j] += a * b; }));
    return r;
  };
  const polySub = (p, q) => Array.from({ length: Math.max(p.length, q.length) }, (_, i) => (p[i] || 0) - (q[i] || 0));
  const polyEval = (p, k) => p.reduceRight((s, c) => s * k + c, 0);
  function polyStr(p, spaced) {
    const out = [];
    for (let i = p.length - 1; i >= 0; i--) {
      const c = p[i];
      if (!c) continue;
      const a = Math.abs(c);
      const body = (a !== 1 || i === 0 ? String(a) : "") + (i >= 1 ? "k" : "") + (i >= 2 ? sup(i) : "");
      const sg = c < 0 ? "−" : "+";
      if (!out.length) out.push((c < 0 ? "−" : "") + body);
      else out.push(spaced ? ` ${sg} ${body}` : sg + body);
    }
    return out.length ? out.join("") : "0";
  }
  const completeP = (v) => { let p = [1]; for (let i = 0; i < v; i++) p = polyMul(p, [-i, 1]); return p; };
  const forestP = (v, c) => { let p = [1]; for (let i = 0; i < c; i++) p = polyMul(p, [0, 1]); for (let i = 0; i < v - c; i++) p = polyMul(p, [-1, 1]); return p; };
  function completeTxt(v) {
    if (v === 1) return "單點：k";
    const f = ["k"];
    for (let i = 1; i < v; i++) f.push(`(k−${i})`);
    return `K${v}：${f.join("")}`;
  }
  function forestTxt(v, c) {
    const kp = c === 1 ? "k" : "k" + sup(c);
    const t = v - c === 0 ? "" : v - c === 1 ? "(k−1)" : "(k−1)" + sup(v - c);
    return (c === v ? "無邊：" : c === 1 ? "樹：" : `${c} 棵樹：`) + kp + t;
  }

  register("graph-coloring-poly", function (root) {
    const CODE = CODE_POLY, ln = lnOf(CODE);
    const LN = {
      complete: ln("completePoly(p, v); return;"),
      forest: ln("forestPoly(p, v, c); return;"),
      pick: ln("pickEdge(g, &u, &w);"),
      sub: ln("p[i] = p1[i] - p2[i];"),
    };
    const W = 700, NMAX = 6, MAXNODES = 15, TX = 276, ROW0 = 34, ROWH = 30;
    const player = new Player(root, {
      title: "Deletion–Contraction 刪除收縮", width: W, height: 420, code: CODE, wide: true,
      legend: [["compare", "目前的子圖"], ["found", "已算出"], ["removed", "挑中的邊 e"], ["active", "e 的兩端"]],
    });

    const PRESETS = {
      "C4": { edges: "12 23 34 41", pos: [[60, 70], [210, 70], [210, 220], [60, 220]] },
      "C5": { edges: "12 23 34 45 51", pos: ring(5, 135, 150, 100) },
      "鑽石": { edges: "12 13 23 24 34", pos: [[135, 50], [60, 150], [210, 150], [135, 250]] },
      "K4 加葉子": { edges: "12 13 14 23 24 34 25", pos: [[60, 80], [190, 80], [60, 220], [190, 220], [235, 150]] },
      "W4": { edges: "12 23 34 41 15 25 35 45", pos: [[60, 60], [210, 60], [210, 230], [60, 230], [135, 145]] },
      "三角形加尾巴": { edges: "12 13 23 34", pos: [[135, 50], [60, 160], [210, 160], [210, 260]] },
    };

    // ---- 和 C 程式同一套規則：完全圖 → 公式；森林 → 公式；否則挑編號最小、不是橋的邊 ----
    const cloneG = (g) => ({ alive: g.alive.slice(), a: g.a.map((r) => r.slice()), mem: g.mem.map((m) => m.slice()) });
    const alive = (g) => g.alive.reduce((s, x) => s + x, 0);
    const edgeCount = (g) => { let m = 0; for (let u = 0; u < NMAX; u++) for (let v = u + 1; v < NMAX; v++) m += g.a[u][v]; return m; };
    function mark(g, v, seen) { seen[v] = 1; for (let u = 0; u < NMAX; u++) if (g.a[v][u] && !seen[u]) mark(g, u, seen); }
    const components = (g) => { const seen = Array(NMAX).fill(0); let c = 0; for (let v = 0; v < NMAX; v++) if (g.alive[v] && !seen[v]) { mark(g, v, seen); c++; } return c; };
    function isBridge(g, u, v) { const t = cloneG(g); t.a[u][v] = t.a[v][u] = 0; const seen = Array(NMAX).fill(0); mark(t, u, seen); return !seen[v]; }
    function pickEdge(g) {
      for (let u = 0; u < NMAX; u++) for (let v = u + 1; v < NMAX; v++) if (g.a[u][v] && !isBridge(g, u, v)) return [u, v];
      return null;
    }
    function contract(g, u, v) {
      for (let w = 0; w < NMAX; w++) if (g.a[v][w] && w !== u) g.a[u][w] = g.a[w][u] = 1;
      for (let w = 0; w < NMAX; w++) g.a[v][w] = g.a[w][v] = 0;
      g.a[u][u] = 0; g.alive[v] = 0;
      g.mem[u] = g.mem[u].concat(g.mem[v]).sort((a, b) => a - b); g.mem[v] = [];
    }
    const vname = (g, v) => g.mem[v].map((x) => x + 1).join("");

    let G0 = null, P0 = null, kIn = null, tree = null, count = 0;
    function build(g, depth, rel) {
      const node = { id: "t" + count, name: "G" + count, rel, g, depth };
      count++;
      if (count > MAXNODES) throw new Error("big");
      const v = alive(g), m = edgeCount(g), c = components(g);
      node.v = v; node.m = m; node.c = c;
      if (m === v * (v - 1) / 2) { node.base = "complete"; node.poly = completeP(v); node.desc = completeTxt(v); return node; }
      if (m === v - c) { node.base = "forest"; node.poly = forestP(v, c); node.desc = forestTxt(v, c); return node; }
      const [u, w] = pickEdge(g);
      node.e = [u, w];
      const eTxt = `(${vname(g, u)},${vname(g, w)})`;
      node.eTxt = eTxt;
      const del = cloneG(g); del.a[u][w] = del.a[w][u] = 0;
      const con = cloneG(g); contract(con, u, w);
      node.kids = [build(del, depth + 1, ` = ${node.name} − ${eTxt}`), null];
      node.kids[1] = build(con, depth + 1, ` = ${node.name} / ${eTxt}`);
      node.poly = polySub(node.kids[0].poly, node.kids[1].poly);
      return node;
    }
    const flat = (t, out = []) => { out.push(t); if (t.kids) t.kids.forEach((k) => flat(k, out)); return out; };
    const textW = (s) => [...s].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2fff ? 15 : 9.2), 0) + 18;

    function frame(cur, status, opt) {
      const o = opt || {};
      const rows = flat(tree);
      const nodes = [], edges = [], labels = [];
      // 左邊：目前子圖
      const g = cur.g;
      for (let v = 0; v < NMAX; v++) {
        if (!g.alive[v]) continue;
        const mem = g.mem[v];
        const x = Math.round(mem.reduce((s, i) => s + P0[i][0], 0) / mem.length);
        const y = Math.round(mem.reduce((s, i) => s + P0[i][1], 0) / mem.length);
        const hot = o.edge && (o.edge[0] === v || o.edge[1] === v);
        nodes.push({ id: "v" + v, label: vname(g, v), x, y, r: mem.length >= 3 ? 22 : 19, state: hot ? "active" : "default" });
      }
      for (let u = 0; u < NMAX; u++) for (let v = u + 1; v < NMAX; v++) if (g.a[u][v]) {
        const hot = o.edge && o.edge[0] === u && o.edge[1] === v;
        edges.push({ from: "v" + u, to: "v" + v, state: hot ? "removed" : "default" });
      }
      labels.push({ id: "gt", x: 135, y: 14, text: "目前：" + cur.name, cls: "strong" });
      (o.info || []).forEach((t, i) => labels.push({ id: "gi" + i, x: 14, y: 296 + i * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      // 右邊：遞迴展開（縮排 = 深度）
      labels.push({ id: "tt", x: TX, y: 14, text: "遞迴展開（縮排 = 深度）", cls: "title", anchor: "start" });
      rows.forEach((t, i) => {
        const st = status[t.id];
        if (!st) return;
        const txt = t.name + (t.rel || "") + (st === "done" ? "  " + (t.base ? t.desc : polyStr(t.poly)) : "");
        const w = Math.round(textW(txt));
        nodes.push({ id: t.id, label: txt, shape: "box", w, h: 24, x: TX + t.depth * 22 + w / 2, y: ROW0 + i * ROWH + 4,
          state: t === cur && !o.final ? "compare" : st === "done" ? "found" : "default" });
      });
      (o.bottom || []).forEach((t, i) => labels.push({ id: "b" + i, x: 14, y: o.by + i * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels, caption: o.caption || "", line: o.line == null ? null : o.line };
    }

    function run(kv) {
      const r = new Recorder();
      const status = {};
      status[tree.id] = "open";
      const rows = flat(tree).length;
      const H = Math.max(ROW0 + rows * ROWH, 370) + 120;
      // 每一列算完後的文字最長，依它決定寬度，避免長多項式超出畫面
      const right = Math.max(...flat(tree).map((t) => TX + t.depth * 22 + textW(t.name + (t.rel || "") + "  " + (t.base ? t.desc : polyStr(t.poly)))));
      player.resize(Math.max(W, Math.ceil(right) + 12), H);
      const by = H - 108;
      const basicInfo = (t) => [[`v = ${t.v}、m = ${t.m}、分量 c = ${t.c}`, ""]];
      function visit(t, why) {
        status[t.id] = status[t.id] || "open";
        if (t.base === "complete") {
          status[t.id] = "done";
          r.push(frame(t, status, { line: LN.complete, info: basicInfo(t).concat([[`m = v(v−1)/2 = ${t.m}：完全圖`, "ok"]]),
            caption: `${why}${t.name} 有 ${t.v} 個點、${t.m} 條邊，兩兩相鄰，是 K<sub>${t.v}</sub>：第 1 點 k 種、第 2 點 k − 1 種……直接得到 ${t.desc.split("：")[1]}。` }));
          return;
        }
        if (t.base === "forest") {
          status[t.id] = "done";
          r.push(frame(t, status, { line: LN.forest, info: basicInfo(t).concat([[`m = v − c = ${t.m}：森林`, "ok"]]),
            caption: `${why}${t.name} 的邊數 m = v − c = ${t.m}，沒有 cycle，是森林：每棵樹的根 k 種、其餘每點只要避開父親 k − 1 種，得到 ${t.desc.split("：")[1]}。` }));
          return;
        }
        t.kids.forEach((k) => { status[k.id] = "open"; });
        r.push(frame(t, status, { line: LN.pick, edge: t.e,
          info: basicInfo(t).concat([[`m ≠ ${t.v * (t.v - 1) / 2}：不是完全圖`, ""], [`m ≠ v − c = ${t.v - t.c}：有 cycle`, ""], [`挑 e = ${t.eTxt}`, "warn"]]),
          caption: `${why}${t.name} 不是完全圖也不是森林，要拆開：挑編號最小、<b>在 cycle 上</b>（不是橋）的邊 e = ${t.eTxt}，分成「刪掉 e」和「把 e 縮成一點」兩個子問題。` }));
        visit(t.kids[0], `${t.kids[0].name} = ${t.name} − e：把 ${t.eTxt} 刪掉，兩端可以同色也可以不同色。`);
        visit(t.kids[1], `${t.kids[1].name} = ${t.name} / e：把 ${t.eTxt} 兩端合成一點，代表「兩端同色」的著色。`);
        status[t.id] = "done";
        r.push(frame(t, status, { line: LN.sub,
          info: basicInfo(t).concat([[`P(${t.name}) = P(${t.kids[0].name}) − P(${t.kids[1].name})`, "strong"]]),
          caption: `回到 ${t.name}：P(${t.kids[0].name}) 數的是 e 兩端「不管同不同色」的著色，扣掉兩端同色的 P(${t.kids[1].name})，剩下的就是兩端不同色的合法著色。` +
            `<br>(${polyStr(t.kids[0].poly, true)}) − (${polyStr(t.kids[1].poly, true)}) = <b>${polyStr(t.poly, true)}</b>` }));
      }
      visit(tree, "");
      const p = tree.poly;
      let chi = 1;
      while (polyEval(p, chi) <= 0) chi++;
      const vals = [];
      for (let k = 1; k <= chi; k++) vals.push(`P(${k}) = ${polyEval(p, k)}`);
      const n = tree.v, m = tree.m;
      let low = 0;
      while (!p[low]) low++;
      const bottom = [
        ["P(G, k) = " + polyStr(p, true), "strong"],
        [vals.join("、") + " → χ(G) = " + chi + "（第一個 P(k) > 0 的 k）", "ok"],
        [`代入 k = ${kv}：P(G, ${kv}) = ${polyEval(p, kv)} 種合法著色`, ""],
        [`最高次 k${sup(n)} → ${n} 個點；k${sup(n - 1)} 係數 −${m} → ${m} 條邊；最低次 k${low === 1 ? "" : sup(low)} → ${low} 個連通分量`, ""],
      ];
      r.push(frame(tree, status, { final: true, bottom, by, info: [[`v = ${n}、m = ${m}`, ""]],
        caption: `展開完成，共拆出 ${rows} 個子圖。P(G, k) = ${polyStr(p, true)}。` +
          `用 k 種顏色的合法著色數是 P(G, k)（顏色有編號，換色算不同）；χ(G) 是讓 P(G, k) > 0 的最小正整數 k。` }));
      return r.frames;
    }

    const input = ui.input(player, { value: PRESETS["C5"].edges, width: 210, placeholder: "邊，例如 12 23 31" });
    const kl = document.createElement("span");
    kl.textContent = "k =";
    player.toolbar.appendChild(kl);
    kIn = ui.input(player, { value: "3", width: 48 });
    let curPos = PRESETS["C5"].pos;
    input.addEventListener("input", () => { curPos = null; });
    const fail = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      if (tree) player.load([Object.assign(frame(tree, { [tree.id]: "open" }, {}), { caption: `${iconHTML("alert")} ${msg}`, line: null })], { autoplay: false });
      return false;
    };
    function prepare() {
      const g = parseEdges(input.value, NMAX);
      if (typeof g === "string") return fail(input, g);
      const kv = ui.int(kIn, { min: 0, max: 20 });
      if (kv === null) return fail(kIn, "k 請輸入 0～20 的整數（代入多項式看有幾種著色）。");
      const g0 = { alive: Array(NMAX).fill(0), a: Array.from({ length: NMAX }, () => Array(NMAX).fill(0)), mem: Array.from({ length: NMAX }, (_, i) => [i]) };
      for (let v = 0; v < g.n; v++) g0.alive[v] = 1;
      g.edges.forEach(([u, v]) => { g0.a[u][v] = g0.a[v][u] = 1; });
      count = 0;
      let t;
      try { t = build(g0, 0, ""); }
      catch (e) { return fail(input, `這個圖的刪除收縮會拆出超過 ${MAXNODES} 個子圖，畫面放不下。請減少邊數（或改用頂點較少的圖）。`); }
      G0 = g0; tree = t;
      P0 = curPos && curPos.length >= g.n ? curPos.slice(0, g.n) : ring(g.n, 135, 150, 100);
      return kv;
    }
    ui.button(player, "展開", () => { const kv = prepare(); if (kv !== false) player.load(run(kv)); });
    Object.keys(PRESETS).forEach((nm) => ui.button(player, nm, () => {
      input.value = PRESETS[nm].edges; curPos = PRESETS[nm].pos;
      const kv = prepare(); if (kv !== false) player.load(run(kv));
    }, "ghost"));

    const kv0 = prepare();
    const demo = run(kv0);
    demo[0].caption = iconHTML("play") + " 按播放看示範：C5 先刪掉一條邊得到樹，再把那條邊縮掉得到 C4，C4 再拆一次就全部是公式能直接算的圖。可以點其他例子，或自己輸入邊（頂點 1～6，例如 <code>12 23 31 34</code>），右邊的 k 是最後要代入的顏色數。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const V = (id, label, x, y, c, r, extra) => colorNode(Object.assign({ id, label, x, y, r: r || 17, state: "default" }, extra || {}), c);
  const E = (a, b, st, dashed, tone) => Object.assign({ from: a, to: b, state: st || "default", dashed: !!dashed }, tone ? { tone } : {});
  const T = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls: cls || "", anchor: anchor || "middle" });
  const edgesOf = (pref, s) => s.split(" ").map((t) => E(pref + t[0], pref + t[1]));

  // 圖 1：考試排程的衝突圖
  figure("graph-coloring-schedule", () => {
    const pos = [[90, 50], [280, 50], [190, 135], [40, 200], [350, 185], [280, 280], [100, 290]];
    const col = [1, 2, 3, 2, 1, 2, 1];
    const names = ["微積分", "線代", "離散", "計概", "普物", "英文", "程設"];
    const nodes = pos.map((p, i) => V("c" + (i + 1), String(i + 1), p[0], p[1], col[i], 18));
    return {
      width: 660, height: 330, nodes, edges: edgesOf("c", "12 13 14 23 25 34 36 45 47 56 67"),
      labels: names.map((s, i) => T("n" + i, 430, 40 + i * 24, `${i + 1} ${s}`, "", "start")).concat([
        T("s1", 430, 222, "時段 1（色 1）：1、5、7", "", "start"),
        T("s2", 430, 248, "時段 2（色 2）：2、4、6", "", "start"),
        T("s3", 430, 274, "時段 3（色 3）：3", "", "start"),
        T("s4", 430, 304, "1、2、3 兩兩衝突 → 至少 3 個時段", "warn", "start"),
      ]),
    };
  });

  // 圖 2：合法與不合法的著色
  figure("graph-coloring-proper", () => {
    const pa = [[80, 50], [230, 50], [270, 170], [155, 240], [40, 170]];
    const ca = [1, 2, 1, 2, 3], cb = [1, 2, 1, 2, 1];
    const nodes = pa.map((p, i) => V("a" + i, String(i + 1), p[0], p[1], ca[i]))
      .concat(pa.map((p, i) => V("b" + i, String(i + 1), p[0] + 340, p[1], cb[i])));
    const es = "01 12 23 34 40 14";
    const edges = edgesOf("a", es).concat(es.split(" ").map((t) => E("b" + t[0], "b" + t[1], t === "40" ? "removed" : "default")));
    return {
      width: 660, height: 320, nodes, edges,
      labels: [T("l1", 155, 285, "(a) 合法：相鄰兩點都不同色", "ok"), T("l2", 495, 285, "(b) 不合法：5 和 1 相鄰卻都是色 1", "warn"),
        T("l3", 155, 308, "用了 3 色", ""), T("l4", 495, 308, "紅色虛線：衝突的邊", "")],
    };
  });

  // 圖 3：常見圖的著色
  figure("graph-coloring-special", () => {
    const nodes = [], edges = [];
    const c5 = ring(5, 100, 125, 75), cc5 = [1, 2, 1, 2, 3];
    c5.forEach((p, i) => nodes.push(V("c" + i, String(i + 1), p[0], p[1], cc5[i], 15)));
    edges.push(...edgesOf("c", "01 12 23 34 40"));
    const w5 = ring(5, 320, 125, 80), cw = [1, 2, 1, 2, 3];
    w5.forEach((p, i) => nodes.push(V("w" + i, String(i + 1), p[0], p[1], cw[i], 15)));
    nodes.push(V("w5", "6", 320, 125, 4, 15));
    edges.push(...edgesOf("w", "01 12 23 34 40 05 15 25 35 45"));
    const pe = ring(5, 550, 130, 100).concat(ring(5, 550, 130, 52));
    const cp = [1, 2, 1, 2, 3, 2, 3, 3, 1, 1];
    pe.forEach((p, i) => { const nd = V("p" + i, i === 9 ? "0" : String(i + 1), p[0], p[1], cp[i], 14); nd.sub = ""; nodes.push(nd); });
    edges.push(...edgesOf("p", "01 12 23 34 40 05 16 27 38 49 57 79 96 68 85"));
    return {
      width: 660, height: 300, nodes, edges,
      labels: [T("l1", 100, 252, "(a) C5：χ = 3", "strong"), T("l2", 100, 276, "奇圈 2 色不夠", ""),
        T("l3", 320, 252, "(b) W5：χ = 4", "strong"), T("l4", 320, 276, "外圈奇數 3 色 + 中心 1 色", ""),
        T("l5", 550, 252, "(c) Petersen：χ = 3", "strong"), T("l6", 550, 276, "底色和 (a)(b) 同：色 1、色 2、色 3", "")],
    };
  });

  // 圖 4：下界的兩種證據
  figure("graph-coloring-lower-bounds", () => {
    const pa = [[60, 60], [200, 60], [60, 200], [200, 200], [270, 130]];
    const nodes = pa.map((p, i) => V("a" + i, String(i + 1), p[0], p[1], [1, 2, 3, 4, 1][i]));
    const edges = edgesOf("a", "01 02 03 12 13 23 14 34").map((e) => {
      const inK4 = ["a0", "a1", "a2", "a3"].includes(e.from) && ["a0", "a1", "a2", "a3"].includes(e.to);
      return Object.assign(e, { state: inK4 ? "visited" : "default" });
    });
    const c5 = ring(5, 490, 135, 85);
    const cc = [1, 2, 1, 2, 0];
    c5.forEach((p, i) => nodes.push(V("b" + i, String(i + 1), p[0], p[1], cc[i], 17, i === 4 ? { state: "ghost", sub: "？" } : {})));
    edges.push(...edgesOf("b", "01 12 23 34 40").map((e) => (e.to === "b4" || e.from === "b4" ? Object.assign(e, { state: "removed" }) : e)));
    return {
      width: 660, height: 300, nodes, edges,
      labels: [T("l1", 150, 255, "(a) 含 K4：χ ≥ 4", "strong"), T("l2", 150, 280, "1、2、3、4 兩兩相鄰（青色邊）", ""),
        T("l3", 490, 255, "(b) C5 只用 2 色", "strong"), T("l4", 490, 280, "5 的鄰居用掉 1、2 → χ ≥ 3（ω 只有 2）", "warn")],
    };
  });

  // 圖 5：greedy 的順序
  figure("graph-coloring-greedy-order", () => {
    const nodes = [], edges = [];
    const es = "16 17 18 25 27 28 35 36 38 45 46 47";
    const bad = [1, 2, 3, 4, 1, 2, 3, 4], good = [1, 1, 1, 1, 2, 2, 2, 2];
    for (let i = 0; i < 8; i++) {
      const x = 40 + (i % 4) * 80, y = i < 4 ? 50 : 200;
      nodes.push(V("a" + (i + 1), String(i + 1), x, y, bad[i], 16));
      nodes.push(V("b" + (i + 1), String(i + 1), x + 340, y, good[i], 16));
    }
    edges.push(...edgesOf("a", es), ...edgesOf("b", es));
    return {
      width: 660, height: 300, nodes, edges,
      labels: [T("l1", 160, 260, "(a) 順序 1 5 2 6 3 7 4 8：用 4 色", "warn"), T("l2", 160, 284, "每對 i、i+4 不相鄰，被迫各開新色", ""),
        T("l3", 500, 260, "(b) 順序 1 2 3 4 5 6 7 8：用 2 色", "ok"), T("l4", 500, 284, "上排互不相鄰，全部色 1", "")],
    };
  });

  // 圖 6：刪除收縮（C4）
  figure("graph-coloring-deletion", () => {
    const sq = (pref, ox) => [[ox, 50], [ox + 110, 50], [ox + 110, 160], [ox, 160]].map((p, i) => V(pref + i, String(i + 1), p[0], p[1], 0, 17));
    const nodes = sq("g", 30).concat(sq("d", 260));
    nodes.push(V("k0", "12", 545, 50, 0, 19, { state: "active" }), V("k2", "3", 600, 160, 0, 17), V("k3", "4", 490, 160, 0, 17));
    nodes[0].state = nodes[1].state = "active";
    const edges = [E("g0", "g1", "removed"), ...edgesOf("g", "12 23 30"), ...edgesOf("d", "12 23 30"), E("k0", "k2"), E("k2", "k3"), E("k3", "k0")];
    return {
      width: 660, height: 290, nodes, edges,
      labels: [T("t1", 85, 205, "G = C4，e = (1,2)", "strong"), T("t2", 315, 205, "G − e：路徑（樹）", "strong"), T("t3", 545, 205, "G / e：K3", "strong"),
        T("t4", 85, 230, "(k−1)⁴ + (k−1)", ""), T("t5", 315, 230, "k(k−1)³", ""), T("t6", 545, 230, "k(k−1)(k−2)", ""),
        T("t7", 330, 268, "P(C4) = k(k−1)³ − k(k−1)(k−2) = k⁴ − 4k³ + 6k² − 3k", "ok"),
        T("m1", 200, 110, "=", "strong"), T("m2", 430, 110, "−", "strong")],
    };
  });

  // 圖 7：邊著色
  figure("graph-coloring-edge", () => {
    const k4 = [[60, 50], [240, 50], [240, 220], [60, 220]];
    const nodes = k4.map((p, i) => V("a" + i, String(i + 1), p[0], p[1], 0, 16));
    const ek = [["a0", "a1", 1], ["a2", "a3", 1], ["a0", "a3", 2], ["a1", "a2", 2], ["a0", "a2", 3], ["a1", "a3", 3]];
    const edges = ek.map(([a, b, c]) => E(a, b, "default", false, toneOf(c)));
    const c5 = ring(5, 490, 135, 90);
    c5.forEach((p, i) => nodes.push(V("b" + i, String(i + 1), p[0], p[1], 0, 16)));
    const cc = [["b0", "b1", 1], ["b1", "b2", 2], ["b2", "b3", 1], ["b3", "b4", 2], ["b4", "b0", 3]];
    cc.forEach(([a, b, c]) => edges.push(E(a, b, "default", false, toneOf(c))));
    const cLab = cc.map(([a, b, c], i) => {   // C5 每條邊旁寫色號，不只靠顏色分辨
      const p = c5[+a.slice(1)], q = c5[+b.slice(1)];
      const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = mx - 490, dy = my - 135, d = Math.hypot(dx, dy) || 1;
      return T("ce" + i, Math.round(mx + dx / d * 16), Math.round(my + dy / d * 16 + 5), String(c), "strong");
    });
    return {
      width: 660, height: 300, nodes, edges,
      labels: [T("e1", 150, 38, "1", "strong"), T("e2", 150, 238, "1", "strong"), T("e3", 44, 135, "2", "strong"), T("e4", 256, 135, "2", "strong"),
        T("e5", 115, 110, "3", "strong"), T("e6", 185, 110, "3", "strong"),
        ...cLab,
        T("l1", 150, 262, "(a) K4：Δ = 3，χ' = 3", "strong"), T("l2", 150, 286, "色 1、2、3 各是一組完美匹配", ""),
        T("l3", 490, 262, "(b) C5：Δ = 2，χ' = 3", "strong"), T("l4", 490, 286, "奇圈 2 色會在最後一條邊撞色", "warn")],
    };
  });
})();
