/* =====================================================================
   Sets and Set Operations（集合與集合運算）主題的視覺化
   - sets-expr  : 輸入全集 U 與 A、B、C，選一個集合運算式，逐步計算子運算式；
                  Venn 圖用斜線標出結果區域，右側位元字串同步做 OR／AND／XOR／NOT
   - sets-table : membership table 逐列比較兩個運算式是否相等，不同時停在反例那一列
   - 靜態圖：sets-element-subset、sets-power-set、sets-operations、sets-demorgan、sets-bitstring
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/sets.c 原封不動取出（.work/build_viz.py）
  const CODE_OPS = /*CODE:setUnion,setInter,setDiff,setXor,setComp*/[
      "Set setUnion(Set a, Set b) {",
      "  return a | b;                         /* 聯集：有一個是 1 就是 1（OR） */",
      "}",
      "",
      "Set setInter(Set a, Set b) {",
      "  return a & b;                         /* 交集：兩個都是 1 才是 1（AND） */",
      "}",
      "",
      "Set setDiff(Set a, Set b) {",
      "  return a & ~b;                        /* 差集：在 A 而且不在 B */",
      "}",
      "",
      "Set setXor(Set a, Set b) {",
      "  return a ^ b;                         /* 對稱差：剛好一個是 1（XOR） */",
      "}",
      "",
      "Set setComp(Set a, int n) {",
      "  Set all = (1u << n) - 1;              /* 全集 U：低 n 個位元都是 1 */",
      "  return ~a & all;                      /* 補集：翻轉後只留 U 範圍內的位元 */",
      "}"
  ];
  const CODE_TABLE = /*CODE:sameByTable*/[
      "int sameByTable(int k, int (*f)(const int in[]), int (*g)(const int in[]), int *badRow) {",
      "  int in[8];",
      "  for (int row = (1 << k) - 1; row >= 0; row--) {   /* 由全 1 到全 0，共 2^k 列 */",
      "    for (int i = 0; i < k; i++)",
      "      in[i] = (row >> (k - 1 - i)) & 1;             /* 這一列第 i 個集合是 1 還是 0 */",
      "    if (f(in) != g(in)) {                           /* 有一列不同 → 兩式不相等 */",
      "      *badRow = row;                                /* 這一列就是反例所在的區域 */",
      "      return 0;",
      "    }",
      "  }",
      "  return 1;                                         /* 每一列都相同 → 兩式相等 */",
      "}"
  ];
  const lnOf = (CODE) => (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const lo = lnOf(CODE_OPS), lt = lnOf(CODE_TABLE);
  const OPLINE = {
    "∪": () => lo("return a | b;"), "∩": () => lo("return a & b;"), "−": () => lo("return a & ~b;"),
    "⊕": () => lo("return a ^ b;"), "ᶜ": () => [lo("Set all = (1u << n) - 1;"), lo("return ~a & all;")],
  };
  const OPNAME = { "∪": "聯集", "∩": "交集", "−": "差集", "⊕": "對稱差", "ᶜ": "補集" };
  const BITOP = { "∪": "OR", "∩": "AND", "−": "AND NOT", "⊕": "XOR", "ᶜ": "NOT" };
  const SETS = ["A", "B", "C"];

  // =====================================================================
  // 運算式：解析、轉字串、求值
  // 優先順序：補集 ᶜ ＞ 交集 ∩ ＞ 聯集 ∪、差 −、對稱差 ⊕（同一層由左到右）
  // =====================================================================
  function tokenize(src) {
    const s = src.replace(/\s+/g, "");
    const out = [];
    for (const ch of s) {
      if ("ABC".includes(ch)) out.push({ t: "var", v: ch });
      else if (ch === "U") out.push({ t: "var", v: "U" });
      else if ("∅Ø".includes(ch)) out.push({ t: "var", v: "∅" });
      else if ("∪u+|".includes(ch)) out.push({ t: "op", v: "∪" });
      else if ("∩n&*".includes(ch)) out.push({ t: "op", v: "∩" });
      else if ("−-\\".includes(ch)) out.push({ t: "op", v: "−" });
      else if ("⊕^".includes(ch)) out.push({ t: "op", v: "⊕" });
      else if ("ᶜ'′".includes(ch)) out.push({ t: "post" });
      else if ("~¬!".includes(ch)) out.push({ t: "pre" });
      else if (ch === "(" || ch === "（") out.push({ t: "(" });
      else if (ch === ")" || ch === "）") out.push({ t: ")" });
      else throw `看不懂的符號「${esc(ch)}」。集合用 A、B、C（全集 U、空集合 ∅），運算用 ∪ ∩ − ⊕ ᶜ（也可以打 u n - ^ '）。`;
    }
    return out;
  }
  function parse(src) {
    const tk = tokenize(src);
    if (!tk.length) throw "請輸入運算式，例如 (A∪B)-C。";
    let i = 0;
    const peek = () => tk[i];
    function atom() {
      const t = tk[i];
      if (!t) throw "運算式不完整：最後少了一個集合。";
      if (t.t === "pre") { i++; return { op: "ᶜ", a: atom() }; }
      let node;
      if (t.t === "var") { i++; node = { op: "var", v: t.v }; }
      else if (t.t === "(") {
        i++; node = expr();
        if (!peek() || peek().t !== ")") throw "括號沒有配對：少了「)」。";
        i++;
      } else throw t.t === ")" ? "括號沒有配對：多了「)」或括號裡是空的。" : "運算子前面少了集合。";
      while (peek() && peek().t === "post") { i++; node = { op: "ᶜ", a: node }; }
      return node;
    }
    function term() {
      let l = atom();
      while (peek() && peek().t === "op" && peek().v === "∩") { i++; l = { op: "∩", l, r: atom() }; }
      return l;
    }
    function expr() {
      let l = term();
      while (peek() && peek().t === "op" && peek().v !== "∩") { const op = tk[i++].v; l = { op, l, r: term() }; }
      return l;
    }
    const root = expr();
    if (i < tk.length) throw tk[i].t === ")" ? "括號沒有配對：多了「)」。" : "兩個集合之間少了運算子。";
    return root;
  }
  function str(n) {
    if (n.op === "var") return n.v;
    if (n.op === "ᶜ") return n.a.op === "var" || n.a.op === "ᶜ" ? str(n.a) + "ᶜ" : "(" + str(n.a) + ")ᶜ";
    const w = (c) => (c.op === "var" || c.op === "ᶜ" ? str(c) : "(" + str(c) + ")");
    return w(n.l) + " " + n.op + " " + w(n.r);
  }
  // 後序列出所有運算（相同的子運算式只算一次）
  function steps(root) {
    const list = [], seen = {};
    (function walk(n) {
      if (n.op === "var") return;
      if (n.op === "ᶜ") walk(n.a); else { walk(n.l); walk(n.r); }
      const s = str(n);
      if (!seen[s]) { seen[s] = true; list.push(n); }
    })(root);
    return list;
  }
  const usesVar = (n, v) => (n.op === "var" ? n.v === v : n.op === "ᶜ" ? usesVar(n.a, v) : usesVar(n.l, v) || usesVar(n.r, v));
  // env：{A, B, C, U} 都是位元遮罩；all = 全集
  function ev(n, env, all) {
    if (n.op === "var") return n.v === "∅" ? 0 : env[n.v];
    if (n.op === "ᶜ") return ~ev(n.a, env, all) & all;
    const a = ev(n.l, env, all), b = ev(n.r, env, all);
    return n.op === "∪" ? a | b : n.op === "∩" ? a & b : n.op === "−" ? a & ~b : a ^ b;
  }

  // =====================================================================
  // Venn 圖幾何：全集是長方形，集合是圓；外框用「看不見的點 + 邊」畫出
  // hatch(masks)：在指定區域畫斜線（代替塗色）
  // =====================================================================
  const geoCache = {};
  function vennGeo(k, rect, u, opt) {
    opt = opt || {};
    const key = [k, rect.x, rect.y, rect.w, rect.h, u, opt.gap || 12].join(",");
    if (geoCache[key]) return geoCache[key];
    const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2 + (k === 3 ? -0.06 * u : 0);
    const R = (k === 3 ? 1.02 : 1.08) * u;
    const C = k === 1 ? [[cx, cy]]
      : k === 2 ? [[cx - 0.62 * u, cy], [cx + 0.62 * u, cy]]
      : [[cx - 0.58 * u, cy - 0.36 * u], [cx + 0.58 * u, cy - 0.36 * u], [cx, cy + 0.62 * u]];
    const maskAt = (x, y) => C.reduce((m, [a, b], i) => (Math.hypot(x - a, y - b) < R ? m | (1 << i) : m), 0);
    const clear = (x, y) => Math.min(x - rect.x, rect.x + rect.w - x, y - rect.y, rect.y + rect.h - y,
      ...C.map(([a, b]) => Math.abs(Math.hypot(x - a, y - b) - R)));
    // 外框
    const N = 60;
    const outlines = C.map(([a, b]) => {
      const pts = [];
      for (let j = 0; j < N; j++) { const t = (2 * Math.PI * j) / N; pts.push([+(a + R * Math.cos(t)).toFixed(1), +(b + R * Math.sin(t)).toFixed(1)]); }
      return pts;
    });
    const names = k === 1 ? [[C[0][0] - R * 0.78, C[0][1] - R * 0.86]]
      : k === 2 ? [[C[0][0] - R * 0.74, C[0][1] - R * 0.86], [C[1][0] + R * 0.74, C[1][1] - R * 0.86]]
      : [[C[0][0] - R * 0.8, C[0][1] - R * 0.82], [C[1][0] + R * 0.8, C[1][1] - R * 0.82], [C[2][0] - R * 0.92, C[2][1] + R * 0.66]];
    // 斜線：沿 x + y = c 的直線取樣，同一區域連續的一段就是一條線
    const gap = opt.gap || 12;
    // 文字標籤附近不畫斜線，免得蓋住 U、A、B、C
    const keep = [[rect.x + 14, rect.y + 14]].concat(names);
    const blocked = (x, y) => keep.some(([a, b]) => Math.abs(x - a) < 12 && Math.abs(y - b) < 12);
    const segs = [];
    let li = 0;
    for (let c = rect.x + rect.y + gap / 2; c < rect.x + rect.w + rect.y + rect.h; c += gap, li++) {
      let run = null, ri = 0;
      for (let x = rect.x + 2; x <= rect.x + rect.w - 2; x += 1.5) {
        const y = c - x;
        const inside = y > rect.y + 2 && y < rect.y + rect.h - 2 && !blocked(x, y);
        const m = inside ? maskAt(x, y) : -1;
        if (run && m === run.m) { run.x2 = x; run.y2 = y; continue; }
        if (run && run.m >= 0 && Math.hypot(run.x2 - run.x1, run.y2 - run.y1) > 3) segs.push(Object.assign({ id: li + "_" + ri++ }, run));
        run = m >= 0 ? { m, x1: x, y1: y, x2: x, y2: y } : null;
      }
      if (run && Math.hypot(run.x2 - run.x1, run.y2 - run.y1) > 3) segs.push(Object.assign({ id: li + "_" + ri++ }, run));
    }
    // 反方向的斜線（x − y = c），De Morgan 圖用來畫交叉線
    const segs2 = [];
    li = 0;
    for (let c = rect.x - rect.y - rect.h + gap / 2; c < rect.x + rect.w - rect.y; c += gap, li++) {
      let run = null, ri = 0;
      for (let x = rect.x + 2; x <= rect.x + rect.w - 2; x += 1.5) {
        const y = x - c;
        const inside = y > rect.y + 2 && y < rect.y + rect.h - 2 && !blocked(x, y);
        const m = inside ? maskAt(x, y) : -1;
        if (run && m === run.m) { run.x2 = x; run.y2 = y; continue; }
        if (run && run.m >= 0 && Math.hypot(run.x2 - run.x1, run.y2 - run.y1) > 3) segs2.push(Object.assign({ id: "r" + li + "_" + ri++ }, run));
        run = m >= 0 ? { m, x1: x, y1: y, x2: x, y2: y } : null;
      }
      if (run && Math.hypot(run.x2 - run.x1, run.y2 - run.y1) > 3) segs2.push(Object.assign({ id: "r" + li + "_" + ri++ }, run));
    }
    // 每個區域可以放元素的候選點（離外框越遠越前面）
    const cand = {};
    for (let x = rect.x + 6; x < rect.x + rect.w - 6; x += 4)
      for (let y = rect.y + 6; y < rect.y + rect.h - 6; y += 4) {
        const m = maskAt(x, y);
        (cand[m] = cand[m] || []).push({ x, y, c: clear(x, y) });
      }
    Object.values(cand).forEach((a) => a.sort((p, q) => q.c - p.c));
    return (geoCache[key] = { rect, C, R, outlines, names, segs, segs2, cand, maskAt });
  }
  // 在區域 m 放 cnt 個元素，回傳座標（先要求離外框夠遠、彼此不重疊，放不下再逐步放寬）
  function placeIn(geo, m, cnt) {
    const pts = geo.cand[m] || [];
    for (const [need, sp] of [[16, 34], [15, 31], [14, 29]]) {
      const got = [];
      for (const p of pts) {
        if (p.c < need) break;
        if (got.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= sp)) got.push(p);
        if (got.length === cnt) return got;
      }
    }
    return null;                                   // 放不下：由呼叫端改成一個列出元素的方框
  }
  // 外框、斜線、集合名稱
  function vennParts(pre, k, geo, o) {
    const nodes = [], edges = [], labels = [];
    const { rect } = geo;
    const corners = [[rect.x, rect.y], [rect.x + rect.w, rect.y], [rect.x + rect.w, rect.y + rect.h], [rect.x, rect.y + rect.h]];
    corners.forEach(([x, y], j) => nodes.push({ id: `${pre}u${j}`, x, y, r: 0.01, label: "", state: "ghost" }));
    corners.forEach((_, j) => edges.push({ from: `${pre}u${j}`, to: `${pre}u${(j + 1) % 4}`, state: "default" }));
    if (o.uName !== false) labels.push({ id: `${pre}un`, x: rect.x + 14, y: rect.y + 14, text: o.uName || "U", cls: "strong" });
    geo.outlines.forEach((pts, i) => {
      const st = o.sstate ? o.sstate(i) : "default";
      pts.forEach(([x, y], j) => {
        nodes.push({ id: `${pre}s${i}p${j}`, x, y, r: 0.01, label: "", state: "ghost" });
        edges.push({ from: `${pre}s${i}p${j}`, to: `${pre}s${i}p${(j + 1) % pts.length}`, state: st });
      });
      labels.push({ id: `${pre}n${i}`, x: Math.round(geo.names[i][0]), y: Math.round(geo.names[i][1]), text: (o.names || SETS)[i], cls: "strong" });
    });
    const hatch = (segs, test, st, tag) => segs.forEach((s) => {
      if (!test(s.m)) return;
      nodes.push({ id: `${pre}${tag}${s.id}a`, x: +s.x1.toFixed(1), y: +s.y1.toFixed(1), r: 0.01, label: "", state: "ghost" });
      nodes.push({ id: `${pre}${tag}${s.id}b`, x: +s.x2.toFixed(1), y: +s.y2.toFixed(1), r: 0.01, label: "", state: "ghost" });
      edges.push({ from: `${pre}${tag}${s.id}a`, to: `${pre}${tag}${s.id}b`, state: st });
    });
    if (o.hatch) hatch(geo.segs, o.hatch, o.hstate || "found", "h");
    if (o.hatch2) hatch(geo.segs2, o.hatch2, o.hstate2 || "active", "k");
    return { nodes, edges, labels };
  }

  // =====================================================================
  // 靜態圖
  // =====================================================================
  // 用看不見的點畫一個長方形框
  function boxOutline(pre, x, y, w, h, st, nodes, edges) {
    const cs = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    cs.forEach(([a, b], j) => nodes.push({ id: `${pre}${j}`, x: a, y: b, r: 0.01, label: "", state: "ghost" }));
    cs.forEach((_, j) => edges.push({ from: `${pre}${j}`, to: `${pre}${(j + 1) % 4}`, state: st || "default" }));
  }

  figure("sets-element-subset", () => {
    const nodes = [], edges = [], labels = [];
    // (a) S = {1, 2, {1, 2}}
    boxOutline("sa", 20, 40, 220, 150, "default", nodes, edges);
    labels.push({ id: "san", x: 34, y: 56, text: "S", cls: "strong" });
    nodes.push({ id: "e1", x: 66, y: 110, r: 18, label: "1", state: "compare" });
    nodes.push({ id: "e2", x: 66, y: 160, r: 18, label: "2", state: "compare" });
    boxOutline("si", 110, 78, 110, 92, "active", nodes, edges);
    nodes.push({ id: "e3", x: 142, y: 124, r: 18, label: "1", state: "default" });
    nodes.push({ id: "e4", x: 190, y: 124, r: 18, label: "2", state: "default" });
    labels.push({ id: "sit", x: 165, y: 92, text: "{1, 2}", cls: "" });
    labels.push({ id: "sacap", x: 130, y: 214, text: "(a) S = {1, 2, {1, 2}}，|S| = 3", cls: "" });
    const rx = 262;
    [
      ["1 ∈ S、2 ∈ S：藍色的兩個元素", ""],
      ["{1, 2} ∈ S：橘框整個是一個元素", ""],
      ["{1, 2} ⊆ S：因為 1 ∈ S 且 2 ∈ S", ""],
      ["{{1, 2}} ⊆ S：唯一的元素 {1, 2} ∈ S", ""],
      ["{1} ∈ S 錯：S 裡沒有 {1} 這個元素", "warn"],
    ].forEach(([t, c], i) => labels.push({ id: "sr" + i, x: rx, y: 62 + i * 30, text: t, anchor: "start", cls: c }));
    // (b) ∅、{∅}、{∅, {∅}}
    const bx = 540;
    boxOutline("b0", bx, 52, 44, 44, "default", nodes, edges);
    labels.push({ id: "b0t", x: bx + 22, y: 118, text: "∅：0 個元素" });
    boxOutline("b1", bx + 96, 40, 68, 68, "default", nodes, edges);
    boxOutline("b1i", bx + 112, 56, 36, 36, "active", nodes, edges);
    labels.push({ id: "b1t", x: bx + 130, y: 118, text: "{∅}：1 個元素" });
    boxOutline("b2", bx + 20, 138, 140, 64, "default", nodes, edges);
    boxOutline("b2i", bx + 34, 152, 36, 36, "active", nodes, edges);
    boxOutline("b2j", bx + 86, 146, 60, 48, "active", nodes, edges);
    boxOutline("b2k", bx + 102, 156, 28, 28, "default", nodes, edges);
    labels.push({ id: "b2t", x: bx + 90, y: 214, text: "(b) {∅, {∅}}：2 個元素" });
    return { width: 740, height: 236, nodes, edges, labels };
  });

  figure("sets-power-set", () => {
    const L = [["∅"], ["{a}", "{b}", "{c}"], ["{a, b}", "{a, c}", "{b, c}"], ["{a, b, c}"]];
    const bits = [[0], [1, 2, 4], [3, 5, 6], [7]];
    const nodes = [], edges = [], labels = [];
    const pos = {};
    L.forEach((row, lv) => row.forEach((t, j) => {
      const x = 250 + (j - (row.length - 1) / 2) * 130, y = 262 - lv * 72;
      const m = bits[lv][j];
      pos[m] = [x, y];
      nodes.push({ id: "p" + m, x, y, shape: "box", w: lv === 3 ? 92 : 72, h: 30, label: t, state: lv === 0 || lv === 3 ? "compare" : "default" });
    }));
    for (let a = 0; a < 8; a++) for (let i = 0; i < 3; i++) if (!(a & (1 << i))) edges.push({ from: "p" + a, to: "p" + (a | (1 << i)), state: "default" });
    ["大小 0：C(3, 0) = 1 個", "大小 1：C(3, 1) = 3 個", "大小 2：C(3, 2) = 3 個", "大小 3：C(3, 3) = 1 個"]
      .forEach((t, lv) => labels.push({ id: "c" + lv, x: 470, y: 262 - lv * 72, text: t, anchor: "start" }));
    labels.push({ id: "sum", x: 470, y: 22, text: "合計 1 + 3 + 3 + 1 = 8 = 2³", anchor: "start", cls: "ok" });
    return { width: 680, height: 290, nodes, edges, labels };
  });

  figure("sets-operations", () => {
    const list = [
      ["A ∪ B", (m) => m !== 0], ["A ∩ B", (m) => m === 3], ["A − B", (m) => m === 1],
      ["B − A", (m) => m === 2], ["A ⊕ B", (m) => m === 1 || m === 2], ["Aᶜ", (m) => !(m & 1)],
    ];
    const nodes = [], edges = [], labels = [];
    list.forEach(([name, f], i) => {
      const rect = { x: 14 + (i % 3) * 214, y: 14 + Math.floor(i / 3) * 170, w: 196, h: 124 };
      const g = vennGeo(2, rect, 42, { gap: 9 });
      const v = vennParts("o" + i, 2, g, { hatch: f, hstate: "found" });
      nodes.push(...v.nodes); edges.push(...v.edges); labels.push(...v.labels);
      labels.push({ id: "ot" + i, x: rect.x + rect.w / 2, y: rect.y + rect.h + 16, text: name, cls: "strong" });
    });
    return { width: 656, height: 334, nodes, edges, labels };
  });

  figure("sets-demorgan", () => {
    const nodes = [], edges = [], labels = [];
    const r1 = { x: 14, y: 14, w: 290, h: 170 }, r2 = { x: 336, y: 14, w: 290, h: 170 };
    const g1 = vennGeo(2, r1, 60), g2 = vennGeo(2, r2, 60);
    const a = vennParts("d", 2, g1, { hatch: (m) => (m & 3) === 0, hstate: "found", hatch2: (m) => m !== 0, hstate2: "muted" });
    const b = vennParts("e", 2, g2, { hatch: (m) => !(m & 1), hstate: "compare", hatch2: (m) => !(m & 2), hstate2: "active" });
    nodes.push(...a.nodes, ...b.nodes); edges.push(...a.edges, ...b.edges);
    labels.push(...a.labels, ...b.labels,
      { id: "t1", x: 159, y: 204, text: "(a) 灰線 A ∪ B，綠線是它的補集", cls: "" },
      { id: "t2", x: 481, y: 204, text: "(b) 藍線 Aᶜ、橘線 Bᶜ，交叉處 = Aᶜ ∩ Bᶜ", cls: "" });
    return { width: 640, height: 222, nodes, edges, labels };
  });

  figure("sets-bitstring", () => {
    const U = ["1", "2", "3", "4", "5", "6", "7", "8"];
    const rows = [["A", 0b00001111, "compare", ""], ["B", 0b00111100, "compare", ""],
      ["A ∪ B", 0b00111111, "new", "OR"], ["A ∩ B", 0b00001100, "new", "AND"], ["A − B", 0b00000011, "new", "AND NOT"],
      ["A ⊕ B", 0b00110011, "new", "XOR"], ["Aᶜ", 0b11110000, "new", "NOT"]];
    const nodes = [], labels = [];
    const X0 = 120, CW = 40, Y0 = 50, RH = 32;
    labels.push({ id: "uh", x: X0 - 22, y: 22, text: "U", cls: "strong", anchor: "end" });
    U.forEach((e, j) => labels.push({ id: "h" + j, x: X0 + j * CW, y: 22, text: e, cls: "strong" }));
    rows.forEach(([name, m, st, op], i) => {
      const y = Y0 + i * RH;
      labels.push({ id: "rn" + i, x: X0 - 22, y, text: name, cls: "strong", anchor: "end" });
      U.forEach((_, j) => {
        const b = (m >> j) & 1;
        nodes.push({ id: `c${i}_${j}`, x: X0 + j * CW, y, shape: "box", w: 32, h: 26, label: String(b), state: b ? st : "muted" });
      });
      if (op) labels.push({ id: "op" + i, x: X0 + 8 * CW - 6, y, text: op, anchor: "start" });
    });
    return { width: 520, height: Y0 + rows.length * RH - 6, nodes, labels };
  });

  // =====================================================================
  // 共用：讀輸入
  // =====================================================================
  function flash(el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
  const splitList = (s) => s.trim().replace(/^[{｛]|[}｝]$/g, "").split(/[\s,，、]+/).filter((x) => x !== "");
  const setText = (m, U) => { const a = U.filter((_, i) => (m >> i) & 1); return a.length ? "{" + a.join(", ") + "}" : "∅"; };
  const bitText = (m, n) => { let s = ""; for (let i = 0; i < n; i++) s += (m >> i) & 1; return s; };

  // =====================================================================
  // 1. sets-expr：運算式逐步計算
  // =====================================================================
  register("sets-expr", function (root) {
    const W = 840, H = 400;
    const player = new Player(root, {
      title: "Set Operations Step by Step 集合運算逐步計算", width: W, height: H, code: CODE_OPS, wide: true,
      legend: [["compare", "這一步的運算元"], ["new", "這一步的結果"], ["found", "最後結果"], ["muted", "位元 0"]],
    });
    const RECT = { x: 14, y: 40, w: 404, h: 330 };
    const TX = 438, CX = 600, CW = 30, TY = 74, RH = 30;

    function build(U, sets, root) {
      const n = U.length, all = (1 << n) - 1;
      const k = usesVar(root, "C") ? 3 : 2;
      const geo = vennGeo(k, RECT, k === 3 ? 80 : 88);
      const env = { A: sets.A, B: sets.B, C: sets.C, U: all };
      const st = steps(root);
      // 元素位置
      const pos = {};
      const byRegion = {};
      U.forEach((e, i) => { const m = SETS.slice(0, k).reduce((acc, s, j) => (((env[s] >> i) & 1) ? acc | (1 << j) : acc), 0); (byRegion[m] = byRegion[m] || []).push(i); });
      const crowd = [];                            // 擠不下的區域：元素列在一個方框裡
      Object.keys(byRegion).forEach((m) => {
        const p = placeIn(geo, +m, byRegion[m].length);
        if (p) byRegion[m].forEach((i, j) => (pos[i] = p[j]));
        else {
          const c = (geo.cand[m] || [])[0] || { x: RECT.x + 40, y: RECT.y + 40 };
          const text = byRegion[m].map((i) => U[i]).join(",");
          crowd.push({ m: +m, idx: byRegion[m], x: c.x, y: c.y, text, w: Math.max(30, [...text].length * 9 + 14) });
        }
      });
      // 表格的列：集合 + 每一步
      const rows = SETS.slice(0, k).map((s) => ({ name: s, label: s, m: env[s] }));
      const sname = {};
      st.forEach((node, i) => {
        const nm = i === st.length - 1 ? "結果" : "s" + (i + 1);
        const ref = (c) => (c.op === "var" ? c.v : sname[str(c)]);
        const rhs = node.op === "ᶜ" ? ref(node.a) + "ᶜ" : ref(node.l) + " " + node.op + " " + ref(node.r);
        sname[str(node)] = nm;
        rows.push({ name: nm, label: nm + " = " + rhs, m: ev(node, env, all), node });
      });
      const r = new Recorder();
      const full = str(root);
      function frame(caption, line, o) {
        const regionMask = (m) => { const e = { A: m & 1 ? 1 : 0, B: m & 2 ? 1 : 0, C: m & 4 ? 1 : 0, U: 1 }; return ev(o.hl, e, 1) === 1; };
        const v = vennParts("v", k, geo, {
          hatch: o.hl ? regionMask : null, hstate: o.final ? "found" : "new",
          sstate: (i) => (o.opsets && o.opsets.includes(SETS[i]) ? "compare" : "default"),
        });
        const nodes = v.nodes, labels = v.labels;
        const resM = o.hl ? ev(o.hl, env, all) : 0;
        const elState = (i) => (o.hl ? ((resM >> i) & 1 ? (o.final ? "found" : "new") : "default") : "default");
        U.forEach((e, i) => { if (pos[i]) nodes.push({ id: "el" + i, x: pos[i].x, y: pos[i].y, r: 14, label: e, state: elState(i) }); });
        crowd.forEach((c) => nodes.push({ id: "cr" + c.m, x: c.x, y: c.y, shape: "box", w: c.w, h: 26, label: c.text, state: elState(c.idx[0]) }));
        labels.push({ id: "expr", x: RECT.x, y: 18, text: "運算式：" + full, anchor: "start", cls: "strong" });
        labels.push({ id: "th", x: TX, y: 44, text: "位元字串（第 1 個元素在最左邊）", anchor: "start", cls: "title" });
        U.forEach((e, j) => labels.push({ id: "uh" + j, x: CX + j * CW, y: TY - 4 - RH / 2 + 4, text: e, cls: "strong" }));
        rows.forEach((row, i) => {
          if (i >= k + o.upto) return;
          const y = TY + 12 + i * RH;
          const isRes = o.cur === i, isOp = o.ops && o.ops.includes(i);
          labels.push({ id: "rl" + i, x: TX, y, text: row.label, anchor: "start", cls: isRes || isOp ? "strong" : "" });
          U.forEach((_, j) => {
            const b = (row.m >> j) & 1;
            const show = !(isRes && o.pending);
            const stt = !show ? "ghost" : !b ? "muted" : isRes ? (o.final ? "found" : "new") : isOp ? "compare" : "default";
            nodes.push({ id: `c${i}_${j}`, x: CX + j * CW, y, shape: "box", w: 26, h: 24, label: show ? String(b) : "", state: stt });
          });
        });
        if (o.note) labels.push({ id: "note", x: TX, y: H - 18, text: o.note, anchor: "start", cls: o.final ? "ok" : "" });
        return { nodes, edges: v.edges, labels, caption, line };
      }
      const desc = SETS.slice(0, k).map((s) => `${s} = ${esc(setText(env[s], U))}`).join("、");
      r.push(frame(`U = ${esc(setText(all, U))}（${n} 個元素，位元字串長度 ${n}）；${desc}。運算式拆成 ${st.length} 步，依照「先括號、補集最先、∩ 比 ∪ − ⊕ 先算、同一層由左到右」的順序，從最裡面算出來。`, null, { upto: 0 }));
      st.forEach((node, si) => {
        const rowIdx = k + si;
        const row = rows[rowIdx];
        const ch = node.op === "ᶜ" ? [node.a] : [node.l, node.r];
        const ops = ch.map((c) => (c.op === "var" ? (c.v === "U" || c.v === "∅" ? -1 : SETS.indexOf(c.v)) : rows.findIndex((x) => x.node && str(x.node) === str(c))));
        const opsets = ch.filter((c) => c.op === "var").map((c) => c.v);
        const oval = ch.map((c) => ev(c, env, all));
        const onames = ch.map((c) => (c.op === "var" ? c.v : sname[str(c)]));
        const res = row.m;
        const why = {
          "∪": "有一個是 1 就是 1：元素只要在其中一個集合裡",
          "∩": "兩個都是 1 才是 1：元素要同時在兩個集合裡",
          "−": `左邊是 1、右邊是 0 才是 1：在 ${onames[0]} 裡但不在 ${onames[1] || ""} 裡`,
          "⊕": "兩個不同才是 1：剛好在其中一個集合裡",
          "ᶜ": `每個位元翻轉，再和全集的 ${bitText(all, n)} 做 AND，只留 U 裡的 ${n} 個位元`,
        }[node.op];
        const opsTxt = node.op === "ᶜ"
          ? `${onames[0]} = ${bitText(oval[0], n)}`
          : `${onames[0]} = ${bitText(oval[0], n)}、${onames[1]} = ${bitText(oval[1], n)}`;
        r.push(frame(`第 ${si + 1} 步：${esc(row.label)}，${OPNAME[node.op]}，對應位元運算 <b>${BITOP[node.op]}</b>。運算元 ${opsTxt}（藍色是 1 的位元）。`,
          OPLINE[node.op](), { upto: si + 1, cur: rowIdx, ops, opsets, pending: true, note: `${OPNAME[node.op]} ${str(node)}：${BITOP[node.op]}` }));
        const last = si === st.length - 1;
        r.push(frame(`${esc(row.label)} = <b>${bitText(res, n)}</b>，也就是 ${esc(setText(res, U))}。規則：${why}。Venn 圖上斜線的區域就是 ${esc(str(node))}${last ? "，這就是整個運算式的結果" : ""}。`,
          OPLINE[node.op](), { upto: si + 1, cur: rowIdx, ops, opsets, hl: node, final: false, note: `${str(node)} = ${setText(res, U)}` }));
      });
      const resM = rows[rows.length - 1].m;
      r.push(frame(`完成：${esc(full)} = <b>${esc(setText(resM, U))}</b>，位元字串 ${bitText(resM, n)}，共 ${bitCount(resM)} 個元素。斜線區域是運算式本身的形狀，不管 A、B${k === 3 ? "、C" : ""} 實際有哪些元素都一樣；綠色元素是這組資料實際落在斜線區域裡的元素。`,
        null, { upto: st.length, cur: rows.length - 1, hl: root, final: true, note: `${full} = ${setText(resM, U)}` }));
      return r.frames;
    }
    function bitCount(m) { let c = 0; for (; m; m &= m - 1) c++; return c; }

    const inU = ui.input(player, { value: "1,2,3,4,5,6,7,8", width: 132, placeholder: "U（最多 8 個）" });
    const inA = ui.input(player, { value: "1,2,3,4", width: 84, placeholder: "A" });
    const inB = ui.input(player, { value: "3,4,5,6", width: 84, placeholder: "B" });
    const inC = ui.input(player, { value: "2,4,6,8", width: 84, placeholder: "C" });
    const inE = ui.input(player, { value: "(A∪B)−C", width: 112, placeholder: "運算式" });
    function fail(el, msg) { flash(el); player.load([{ caption: iconHTML("alert") + " " + msg, line: null }], { autoplay: false }); }
    function run() {
      const U = splitList(inU.value);
      if (!U.length || U.length > 8) return fail(inU, "全集 U 要有 1～8 個元素，用逗號分開，例如 1,2,3,4,5,6,7,8。");
      if (U.some((e) => [...e].length > 2)) return fail(inU, "每個元素最多 2 個字元（例如 1、10、a、x1），才放得進圖裡。");
      if (new Set(U).size !== U.length) return fail(inU, "U 裡有重複的元素：集合的元素不重複，請刪掉重複的。");
      let root;
      try { root = parse(inE.value); } catch (e) { return fail(inE, typeof e === "string" ? e : "運算式看不懂。"); }
      const sets = { C: 0 };
      for (const [s, el] of [["A", inA], ["B", inB], ["C", inC]]) {
        if (s === "C" && !usesVar(root, "C")) continue;          // 沒用到 C 就不檢查 C
        const items = splitList(el.value.replace(/^∅$/, ""));
        let m = 0;
        for (const e of items) {
          const i = U.indexOf(e);
          if (i < 0) return fail(el, `${s} 的元素「${esc(e)}」不在全集 U 裡：每個集合都要是 U 的子集。`);
          m |= 1 << i;
        }
        sets[s] = m;
      }
      const st = steps(root);
      if (!st.length) return fail(inE, "運算式至少要有一個運算，例如 A∪B。");
      if (st.length > 6) return fail(inE, `這個運算式有 ${st.length} 步，最多 6 步（表格放不下），請拆成比較短的式子。`);
      player.load(build(U, sets, root));
    }
    ui.button(player, "逐步計算", run);
    const ex = (label, e, tip, vals) => {
      const b = ui.button(player, label, () => {
        if (vals) { inU.value = vals[0]; inA.value = vals[1]; inB.value = vals[2]; inC.value = vals[3]; }
        inE.value = e; run();
      }, "ghost");
      b.title = tip;
    };
    ex("(A∪B)−C", "(A∪B)−C", "先聯集再差集");
    ex("A⊕B", "A⊕B", "對稱差：XOR");
    ex("(A∩B)ᶜ", "(A∩B)ᶜ", "De Morgan 左邊：和 Aᶜ∪Bᶜ 比一比");
    ex("Aᶜ∪Bᶜ", "Aᶜ∪Bᶜ", "De Morgan 右邊：結果和 (A∩B)ᶜ 相同");
    ex("A−(B−C)", "A−(B−C)", "差集沒有結合律：和 (A−B)−C 比一比");
    ex("文字元素", "(A∩B)∪(Aᶜ∩C)", "元素不一定是數字", ["a,b,c,d,e,f", "a,b,c", "b,c,d", "c,e"]);
    const demo = build(["1", "2", "3", "4", "5", "6", "7", "8"], { A: 0b1111, B: 0b111100, C: 0b10101010 }, parse("(A∪B)−C"));
    demo[0].caption = iconHTML("play") + " 按播放看示範：(A ∪ B) − C。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 2. sets-table：membership table 比較兩個運算式
  // =====================================================================
  register("sets-table", function (root) {
    const W = 840;
    const player = new Player(root, {
      title: "Membership Table 成員表驗證恆等式", width: W, height: 364, code: CODE_TABLE, wide: true,
      legend: [["compare", "目前這一列"], ["found", "兩邊相同"], ["removed", "兩邊不同（反例）"], ["muted", "0：不在"]],
    });
    const Y0 = 60, RH = 30;

    function build(L, R) {
      const vars = SETS.filter((s) => usesVar(L, s) || usesVar(R, s));
      const k = vars.length;
      const sl = steps(L), sr = steps(R);
      // 欄：變數、左式的子運算式、右式的子運算式
      const cols = vars.map((v) => ({ text: v, f: { op: "var", v }, kind: "var" }));
      const leftCols = sl.length ? sl : [L], rightCols = sr.length ? sr : [R];
      leftCols.forEach((n, i) => cols.push({ text: str(n), f: n, kind: i === leftCols.length - 1 ? "L" : "sub", side: "L" }));
      rightCols.forEach((n, i) => cols.push({ text: str(n), f: n, kind: i === rightCols.length - 1 ? "R" : "sub", side: "R" }));
      let x = 24;
      cols.forEach((c, i) => {
        const w = Math.max(44, [...c.text].length * 8.4 + 16);
        if (i === vars.length || (c.side === "R" && cols[i - 1].side === "L")) x += 18;   // 左式、右式之間留空
        c.x = x + w / 2; c.w = w; x += w + 6;
      });
      if (x > W - 10) return null;
      const rowsN = 1 << k;
      const HH = Y0 + rowsN * RH + 44;          // 依列數決定畫面高度
      const vals = [];          // vals[r][c]
      const order = [];
      for (let row = rowsN - 1; row >= 0; row--) order.push(row);
      order.forEach((row) => {
        const env = { U: 1 };
        vars.forEach((v, i) => (env[v] = (row >> (k - 1 - i)) & 1));
        SETS.forEach((s) => { if (env[s] == null) env[s] = 0; });
        vals.push(cols.map((c) => ev(c.f, env, 1)));
      });
      const iL = cols.findIndex((c) => c.kind === "L"), iR = cols.findIndex((c) => c.kind === "R");
      const r = new Recorder();
      const SL = str(L), SR = str(R);
      function frame(caption, line, o) {
        const nodes = [], labels = [];
        labels.push({ id: "hL", x: cols[iL].x, y: 18, text: "左式", cls: "title" });
        labels.push({ id: "hR", x: cols[iR].x, y: 18, text: "右式", cls: "title" });
        cols.forEach((c, j) => labels.push({ id: "h" + j, x: c.x, y: 40, text: c.text, cls: c.kind === "L" || c.kind === "R" || c.kind === "var" ? "strong" : "" }));
        for (let ri = 0; ri < rowsN; ri++) {
          const y = Y0 + 12 + ri * RH;
          const filled = ri < o.done || (ri === o.cur && !o.pending);
          const same = vals[ri][iL] === vals[ri][iR];
          cols.forEach((c, j) => {
            const v = vals[ri][j];
            let s;
            if (!filled) s = "ghost";
            else if (c.kind === "L" || c.kind === "R") s = same ? "found" : "removed";
            else if (ri === o.cur) s = v ? "compare" : "muted";
            else s = v ? "default" : "muted";
            nodes.push({ id: `t${ri}_${j}`, x: c.x, y, shape: "box", w: c.kind === "var" ? 34 : Math.min(c.w - 6, 48), h: 24, label: filled ? String(v) : "", state: s });
          });
        }
        if (o.note) labels.push({ id: "note", x: 24, y: HH - 18, text: o.note, anchor: "start", cls: o.ok === true ? "ok" : o.ok === false ? "warn" : "" });
        return { nodes, labels, caption, line };
      }
      r.push(frame(`比較 <b>${esc(SL)}</b> 和 <b>${esc(SR)}</b>。用到 ${k} 個集合，任何一個元素對 ${vars.join("、")} 都只有「在（1）／不在（0）」兩種情況，所以只要檢查 2${k === 1 ? "¹" : k === 2 ? "²" : "³"} = ${rowsN} 列。每一列代表 Venn 圖上的一個區域。`,
        lt("for (int row = (1 << k) - 1; row >= 0; row--)"), { done: 0, cur: null }));
      let bad = -1;
      for (let ri = 0; ri < rowsN; ri++) {
        const row = order[ri];
        const desc = vars.map((v, i) => `${v} = ${(row >> (k - 1 - i)) & 1}`).join("、");
        const inWord = vars.map((v, i) => ((row >> (k - 1 - i)) & 1 ? `在 ${v}` : `不在 ${v}`)).join("、");
        r.push(frame(`第 ${ri + 1} 列：${desc}，代表「${inWord}」的元素。`, lt("in[i] = (row >> (k - 1 - i)) & 1;"), { done: ri, cur: ri, pending: true }));
        const a = vals[ri][iL], b = vals[ri][iR];
        const subs = cols.filter((c) => c.kind === "sub").map((c) => `${c.text} = ${vals[ri][cols.indexOf(c)]}`);
        const same = a === b;
        r.push(frame(`${subs.length ? "子運算式 " + esc(subs.join("、")) + "；" : ""}左式 = ${a}、右式 = ${b}，${same ? (ri === rowsN - 1 ? "相同，這是最後一列。" : "相同，繼續下一列。") : "<b>不同</b>：這一列的元素在一邊、不在另一邊，兩式不相等。"}`,
          same ? lt("if (f(in) != g(in))") : [lt("if (f(in) != g(in))"), lt("*badRow = row;")], { done: ri, cur: ri, ok: same ? null : false }));
        if (!same) { bad = ri; break; }
      }
      if (bad < 0) {
        r.push(frame(`${rowsN} 列全部相同，所以 <b>${esc(SL)} = ${esc(SR)}</b> 對任何集合都成立。membership table 等於把 Venn 圖的 ${rowsN} 個區域逐一檢查過，是一個完整的證明。`,
          lt("return 1;"), { done: rowsN, cur: null, note: `${SL} = ${SR}：每一列都相同`, ok: true }));
      } else {
        const row = order[bad];
        const ce = vars.map((v, i) => `${v} = ${(row >> (k - 1 - i)) & 1 ? "{1}" : "∅"}`).join("、");
        const a = vals[bad][iL];
        r.push(frame(`第 ${bad + 1} 列不同，所以兩式<b>不相等</b>。把這一列翻成具體反例：取 ${ce}，則左式 = ${a ? "{1}" : "∅"}、右式 = ${a ? "∅" : "{1}"}。${a ? "左式 ⊄ 右式" : "右式 ⊄ 左式"}。`,
          lt("return 0;"), { done: bad, cur: bad, note: `反例：${ce}`, ok: false }));
      }
      r.frames.h = HH;
      return r.frames;
    }

    const inL = ui.input(player, { value: "(A∪B)ᶜ", width: 130, placeholder: "左式" });
    const inR = ui.input(player, { value: "Aᶜ∩Bᶜ", width: 130, placeholder: "右式" });
    function fail(el, msg) { flash(el); player.load([{ caption: iconHTML("alert") + " " + msg, line: null }], { autoplay: false }); }
    function run() {
      let L, R;
      try { L = parse(inL.value); } catch (e) { return fail(inL, "左式：" + (typeof e === "string" ? e : "看不懂。")); }
      try { R = parse(inR.value); } catch (e) { return fail(inR, "右式：" + (typeof e === "string" ? e : "看不懂。")); }
      if (!SETS.some((s) => usesVar(L, s) || usesVar(R, s))) return fail(inL, "兩邊都沒有用到 A、B、C，沒有東西可以比較。");
      const f = build(L, R);
      if (!f) return fail(inR, "子運算式太多，表格放不下：請把式子縮短（例如先比較其中一部分）。");
      player.resize(W, f.h);
      player.load(f);
    }
    ui.button(player, "逐列比較", run);
    const ex = (label, a, b, tip) => { const el = ui.button(player, label, () => { inL.value = a; inR.value = b; run(); }, "ghost"); el.title = tip; };
    ex("De Morgan", "(A∪B)ᶜ", "Aᶜ∩Bᶜ", "(A ∪ B)ᶜ = Aᶜ ∩ Bᶜ");
    ex("分配律", "A∪(B∩C)", "(A∪B)∩(A∪C)", "∪ 對 ∩ 分配");
    ex("差集結合？", "(A−B)−C", "A−(B−C)", "差集沒有結合律：找反例");
    ex("對稱差", "A⊕B", "(A−B)∪(B−A)", "對稱差的定義");
    ex("(A−B)∪B", "(A−B)∪B", "A", "常見錯誤：以為會回到 A");
    const demo = build(parse("(A∪B)ᶜ"), parse("Aᶜ∩Bᶜ"));
    demo[0].caption = iconHTML("play") + " 按播放看示範：De Morgan 定律 (A ∪ B)ᶜ = Aᶜ ∩ Bᶜ。" + demo[0].caption;
    player.resize(W, demo.h);
    player.load(demo, { autoplay: false });
  });
})();
