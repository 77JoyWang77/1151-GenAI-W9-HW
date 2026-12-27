/* =====================================================================
   Inclusion–Exclusion（排容原理）主題的視覺化
   - ie-venn  : 輸入區間與 2～4 個除數，在 Venn 圖上逐層加減交集，
                每個區域顯示「目前被算了幾次」，直到全部恰好 1 次
   - ie-terms : 錯排 D_n、映成函數、有上限的整數解：逐項列出
                正負號、C(n, k)、剩下的計數、這一項與累計
   - 靜態圖：ie-two-sets、ie-three-sets、ie-proof-table、ie-derange-3、ie-phi-30
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/inclusion-exclusion.c 原封不動取出（.work/build_viz.py）
  const CODE_UNION = /*CODE:countDiv,unionDivisible,noneDivisible*/[
      "long long countDiv(long long lo, long long hi, long long d) {",
      "  return hi / d - (lo - 1) / d;",
      "}",
      "",
      "long long unionDivisible(long long lo, long long hi, const long long d[], int k) {",
      "  long long total = 0;",
      "  for (int r = 1; r <= k; r++) {                  /* 第 r 層：r 個集合的交集 */",
      "    int sign = (r % 2 == 1) ? 1 : -1;             /* 奇數層加、偶數層減 */",
      "    for (int mask = 1; mask < (1 << k); mask++) {",
      "      if (popcount(mask) != r) continue;",
      "      long long L = 1;",
      "      for (int i = 0; i < k; i++)",
      "        if (mask & (1 << i)) L = lcmll(L, d[i]);  /* 同時被整除 ⇔ 被 lcm 整除 */",
      "      total += sign * countDiv(lo, hi, L);",
      "    }",
      "  }",
      "  return total;",
      "}",
      "",
      "long long noneDivisible(long long lo, long long hi, const long long d[], int k) {",
      "  return (hi - lo + 1) - unionDivisible(lo, hi, d, k);",
      "}"
  ];
  const CODE_DER = /*CODE:derangeIE*/[
      "long long derangeIE(int n) {",
      "  long long total = 0, fact[21];",
      "  fact[0] = 1;",
      "  for (int i = 1; i <= n; i++) fact[i] = fact[i - 1] * i;",
      "  for (int k = 0; k <= n; k++)                    /* k 個指定的位置放回原位 */",
      "    total += (k % 2 == 0 ? 1 : -1) * binom(n, k) * fact[n - k];",
      "  return total;",
      "}"
  ];
  const CODE_ONTO = /*CODE:onto*/[
      "long long onto(int m, int n) {",
      "  long long total = 0, p;",
      "  for (int k = 0; k <= n; k++) {                  /* k 個指定的值沒被打到 */",
      "    p = 1;",
      "    for (int i = 0; i < m; i++) p *= (n - k);     /* 剩下 n − k 個值任意選：(n − k)^m */",
      "    total += (k % 2 == 0 ? 1 : -1) * binom(n, k) * p;",
      "  }",
      "  return total;",
      "}"
  ];
  const CODE_BND = /*CODE:boundedSolutions*/[
      "long long boundedSolutions(int k, int n, int c) {",
      "  long long total = 0;",
      "  for (int j = 0; j <= k; j++) {                  /* j 個指定的變數超過上限 */",
      "    int rest = n - j * (c + 1);                   /* 先各發 c + 1 個給它們 */",
      "    if (rest < 0) break;",
      "    total += (j % 2 == 0 ? 1 : -1) * binom(k, j) * binom(rest + k - 1, k - 1);",
      "  }",
      "  return total;",
      "}"
  ];

  const MINUS = "−";
  const SUB = "₀₁₂₃₄₅₆₇₈₉", SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sub = (n) => String(n).split("").map((d) => SUB[+d]).join("");
  const sup = (n) => String(n).split("").map((d) => SUPS[+d]).join("");
  const istr = (v) => (v < 0 ? MINUS + -v : String(v));
  const sgn = (v) => (v < 0 ? MINUS + " " + -v : "+ " + v);
  const NAMES = ["A", "B", "C", "D"];
  const popcount = (x) => { let c = 0; for (; x; x >>= 1) c += x & 1; return c; };
  function binom(n, k) {
    if (k < 0 || n < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return Math.round(r);
  }
  const gcd = (a, b) => { while (b) { const t = a % b; a = b; b = t; } return a; };
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  const fact = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };

  // =====================================================================
  // Venn 圖的幾何：圓或橢圓，用多邊形（小點 + 邊）畫外框；
  // 每個區域的標示位置取「離所有外框最遠」的格點
  // =====================================================================
  const SHAPES = {
    2: [{ cx: -0.62, cy: 0, rx: 1.08, ry: 1.08, th: 0 }, { cx: 0.62, cy: 0, rx: 1.08, ry: 1.08, th: 0 }],
    3: [{ cx: -0.58, cy: 0.36, rx: 1.02, ry: 1.02, th: 0 }, { cx: 0.58, cy: 0.36, rx: 1.02, ry: 1.02, th: 0 },
        { cx: 0, cy: -0.62, rx: 1.02, ry: 1.02, th: 0 }],
    4: [{ cx: -0.45, cy: -0.6, rx: 1.8, ry: 0.85, th: -Math.PI / 4 }, { cx: -0.1, cy: 0, rx: 1.8, ry: 0.85, th: -Math.PI / 4 },
        { cx: 0.1, cy: 0, rx: 1.8, ry: 0.85, th: Math.PI / 4 }, { cx: 0.45, cy: -0.6, rx: 1.8, ry: 0.85, th: Math.PI / 4 }],
  };
  const geoCache = {};
  // 把 Venn 圖放在 (ox, oy)，每單位 unit px
  function vennGeo(k, ox, oy, unit) {
    const key = [k, ox, oy, unit].join(",");
    if (geoCache[key]) return geoCache[key];
    const sh = SHAPES[k];
    const toS = (x, y) => [ox + x * unit, oy - y * unit];
    const val = (s, x, y) => {
      const c = Math.cos(s.th), si = Math.sin(s.th), dx = x - s.cx, dy = y - s.cy;
      const u = dx * c + dy * si, v = -dx * si + dy * c;
      return Math.sqrt((u / s.rx) ** 2 + (v / s.ry) ** 2);
    };
    // 區域位置
    const best = {};
    const step = 0.04;
    for (let x = -2.6; x <= 2.6; x += step) {
      for (let y = -2.6; y <= 2.6; y += step) {
        let code = 0, clr = Infinity;
        sh.forEach((s, i) => {
          const v = val(s, x, y);
          if (v < 1) code |= 1 << i;
          clr = Math.min(clr, Math.abs(v - 1) * Math.min(s.rx, s.ry));
        });
        if (!code) continue;
        if (!best[code] || clr > best[code].clr) best[code] = { x, y, clr };
      }
    }
    const regions = [];
    for (let m = 1; m < 1 << k; m++) {
      const b = best[m];
      const [sx, sy] = toS(b.x, b.y);
      regions.push({ mask: m, x: Math.round(sx), y: Math.round(sy) });
    }
    // 外框多邊形
    const N = 56;
    const outlines = sh.map((s) => {
      const pts = [];
      for (let j = 0; j < N; j++) {
        const t = (2 * Math.PI * j) / N;
        const u = s.rx * Math.cos(t), v = s.ry * Math.sin(t);
        const x = s.cx + u * Math.cos(s.th) - v * Math.sin(s.th);
        const y = s.cy + u * Math.sin(s.th) + v * Math.cos(s.th);
        pts.push(toS(x, y));
      }
      return pts;
    });
    // 集合名稱：圓放在外側，橢圓放在長軸上端
    const names = sh.map((s, i) => {
      let x, y;
      if (k <= 3) {
        const d = Math.hypot(s.cx, s.cy) || 1;
        x = s.cx + (s.cx / d) * (s.rx + 0.16); y = s.cy + (s.cy / d) * (s.rx + 0.16);
        if (k === 2) { y = s.ry * 0.82; x = s.cx + (s.cx < 0 ? -1 : 1) * s.rx * 0.82; }
        if (k === 3 && i === 2) { x = s.cx - s.rx * 0.86; y = s.cy - s.rx * 0.78; }
      } else {
        const ex = Math.cos(s.th) * (s.rx + 0.14), ey = Math.sin(s.th) * (s.rx + 0.14);
        const sgnY = ey >= 0 ? 1 : -1;
        x = s.cx + ex * sgnY; y = s.cy + ey * sgnY;
      }
      const [sx, sy] = toS(x, y);
      return { x: Math.round(sx), y: Math.round(sy) };
    });
    return (geoCache[key] = { regions, outlines, names });
  }

  // 一組 Venn 的 nodes / edges / labels
  // count(mask) → 區域上的文字；rstate(mask) → 區域狀態；sstate(i) → 第 i 個集合外框的狀態
  function vennParts(prefix, k, geo, opt) {
    const nodes = [], edges = [], labels = [];
    geo.outlines.forEach((pts, i) => {
      const st = opt.sstate ? opt.sstate(i) : "default";
      pts.forEach(([x, y], j) => {
        nodes.push({ id: `${prefix}s${i}p${j}`, x, y, r: 0.01, label: "", state: "ghost" });   // 頂點不顯示，只留外框的邊
        edges.push({ from: `${prefix}s${i}p${j}`, to: `${prefix}s${i}p${(j + 1) % pts.length}`, state: st });
      });
      labels.push({ id: `${prefix}n${i}`, x: geo.names[i].x, y: geo.names[i].y, text: opt.names ? opt.names[i] : NAMES[i], cls: "strong" });
    });
    geo.regions.forEach((r) => {
      const text = opt.text(r.mask);
      if (text == null) return;
      nodes.push({ id: `${prefix}r${r.mask}`, x: r.x, y: r.y, shape: "box", w: opt.w || 34, h: opt.h || 24, label: text, state: opt.rstate(r.mask) });
    });
    return { nodes, edges, labels };
  }
  const countState = (c) => (c === 1 ? "found" : c > 1 ? "active" : "muted");

  // =====================================================================
  // 靜態圖
  // =====================================================================
  figure("ie-two-sets", () => {
    const gA = vennGeo(2, 165, 120, 72), gB = vennGeo(2, 485, 120, 72);
    const c1 = { 1: "1", 2: "1", 3: "2" }, c2 = { 1: "1", 2: "1", 3: "1" };
    const a = vennParts("a", 2, gA, { text: (m) => c1[m], rstate: (m) => (m === 3 ? "active" : "found") });
    const b = vennParts("b", 2, gB, { text: (m) => c2[m], rstate: () => "found" });
    return {
      width: 640, height: 250,
      nodes: a.nodes.concat(b.nodes), edges: a.edges.concat(b.edges),
      labels: a.labels.concat(b.labels, [
        { id: "ta", x: 165, y: 222, text: "(a) |A| + |B|：A ∩ B 被算 2 次", cls: "warn" },
        { id: "tb", x: 485, y: 222, text: "(b) 再 − |A ∩ B|：每個區域恰好 1 次", cls: "ok" },
      ]),
    };
  });

  figure("ie-three-sets", () => {
    const g = vennGeo(3, 210, 150, 92);
    const txt = (m) => { const r = popcount(m); return r === 1 ? "1" : r === 2 ? "2−1" : "3−3+1"; };
    const v = vennParts("v", 3, g, { text: txt, rstate: () => "found", w: (64), h: 26 });
    // 把 2−1 / 3−3+1 的框依文字長度調整
    v.nodes.forEach((n) => { if (n.shape === "box") { const r = popcount(+n.id.slice(2)); n.w = r === 1 ? 30 : r === 2 ? 46 : 66; } });
    const L = [
      { id: "h", x: 420, y: 52, text: "每個區域被算的次數", cls: "title", anchor: "start" },
      { id: "l1", x: 420, y: 84, text: "只在 1 個集合：+1", anchor: "start" },
      { id: "l2", x: 420, y: 112, text: "在 2 個集合：+2（單項）−1（那一對）", anchor: "start" },
      { id: "l3", x: 420, y: 140, text: "在 3 個集合：+3 −3 +1", anchor: "start" },
      { id: "l4", x: 420, y: 176, text: "全部都是 1 次", cls: "ok", anchor: "start" },
      { id: "l5", x: 420, y: 212, text: "|A∪B∪C| = Σ|Aᵢ| − Σ|Aᵢ∩Aⱼ|", anchor: "start" },
      { id: "l6", x: 446, y: 236, text: "+ |A∩B∩C|", anchor: "start" },
    ];
    return { width: 680, height: 300, nodes: v.nodes, edges: v.edges, labels: v.labels.concat(L) };
  });

  figure("ie-proof-table", () => {
    const nodes = [], labels = [];
    const X0 = 150, DX = 92, Y0 = 70, DY = 40;
    const heads = ["+C(r,1)", "−C(r,2)", "+C(r,3)", "−C(r,4)", "合計"];
    heads.forEach((t, j) => labels.push({ id: "h" + j, x: X0 + j * DX, y: 32, text: t, cls: j === 4 ? "strong" : "title" }));
    for (let r = 1; r <= 4; r++) {
      labels.push({ id: "r" + r, x: 40, y: Y0 + (r - 1) * DY, text: `r = ${r}`, cls: "strong", anchor: "start" });
      for (let i = 1; i <= 4; i++) {
        const c = binom(r, i), s = i % 2 ? "+" : MINUS;
        nodes.push({ id: `c${r}${i}`, x: X0 + (i - 1) * DX, y: Y0 + (r - 1) * DY, shape: "box", w: 64, h: 30,
          label: i <= r ? s + c : "0", state: i <= r ? (i % 2 ? "compare" : "active") : "muted" });
      }
      nodes.push({ id: `t${r}`, x: X0 + 4 * DX, y: Y0 + (r - 1) * DY, shape: "box", w: 64, h: 30, label: "1", state: "found" });
    }
    labels.push({ id: "f", x: 320, y: 236, text: "C(r,1) − C(r,2) + ⋯ ± C(r,r) = 1 − (1 − 1)ʳ = 1", cls: "strong" });
    return { width: 640, height: 262, nodes, labels };
  });

  figure("ie-derange-3", () => {
    const perms = [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]];
    const nodes = [], labels = [];
    const colX = (c) => 70 + (c % 3) * 200, rowY = (c) => 84 + Math.floor(c / 3) * 96;
    labels.push({ id: "pos", x: 20, y: 34, text: "位置 1 2 3 放的數字；橘色 = 固定點（i 放在第 i 格）", anchor: "start", cls: "title" });
    perms.forEach((p, c) => {
      const fixed = p.filter((v, i) => v === i + 1).length;
      p.forEach((v, i) => nodes.push({ id: `p${c}_${i}`, x: colX(c) + i * 40, y: rowY(c), shape: "box", w: 34, h: 32, label: String(v),
        state: v === i + 1 ? "active" : fixed === 0 ? "found" : "default" }));
      labels.push({ id: "f" + c, x: colX(c) + 40, y: rowY(c) + 32, text: fixed === 0 ? "錯排" : `${fixed} 個固定點`, cls: fixed === 0 ? "ok" : "" });
    });
    return { width: 640, height: 260, nodes, labels };
  });

  figure("ie-phi-30", () => {
    const nodes = [], labels = [];
    for (let x = 1; x <= 30; x++) {
      const i = x - 1, col = i % 10, row = Math.floor(i / 10);
      const div = [2, 3, 5].filter((p) => x % p === 0);
      nodes.push({ id: "n" + x, x: 68 + col * 56, y: 46 + row * 62, shape: "box", w: 44, h: 34, label: String(x),
        sub: div.length ? div.join("·") : "", state: div.length ? "muted" : "found" });
    }
    labels.push({ id: "t", x: 320, y: 232, text: "綠色 8 個與 30 互質：φ(30) = 30 − (15+10+6) + (5+3+2) − 1 = 8", cls: "strong" });
    return { width: 640, height: 256, nodes, labels };
  });

  // =====================================================================
  // 1. ie-venn：整除計數，逐層加減
  // =====================================================================
  const lnU = (s) => CODE_UNION.findIndex((l) => l.includes(s)) + 1;
  const LU = {
    level: lnU("for (int r = 1; r <= k; r++)"),
    sign: lnU("int sign = (r % 2 == 1)"),
    lcm: lnU("L = lcmll(L, d[i]);"),
    add: lnU("total += sign * countDiv(lo, hi, L);"),
    ret: lnU("return total;"),
    none: lnU("return (hi - lo + 1) - unionDivisible(lo, hi, d, k);"),
    cnt: lnU("return hi / d - (lo - 1) / d;"),
  };

  register("ie-venn", function (root) {
    const W = 800, H = 380;
    const player = new Player(root, {
      title: "Inclusion–Exclusion on a Venn Diagram 排容原理逐層加減", width: W, height: H, code: CODE_UNION, wide: true,
      legend: [["compare", "這一項涵蓋的區域"], ["active", "目前被多算"], ["found", "恰好算 1 次"], ["muted", "目前 0 次或被扣太多"]],
    });
    const OX = 232, OY = 190, UNIT = 92, RX = 470;

    function build(lo, hi, d) {
      const k = d.length;
      const geo = vennGeo(k, OX, OY, k === 4 ? 86 : UNIT);
      const r = new Recorder();
      const cnt = {};
      for (let m = 1; m < 1 << k; m++) cnt[m] = 0;
      const cDiv = (L) => Math.floor(hi / L) - Math.floor((lo - 1) / L);
      const setDesc = d.map((x, i) => ({ id: "sd" + i, x: RX, y: 64 + i * 22, text: `${NAMES[i]}：${x} 的倍數（${cDiv(x)} 個）`, anchor: "start" }));
      const levels = [];
      let total = 0;
      const rangeTxt = lo === 1 ? `1～${hi}` : `${lo}～${hi}`;

      function frame(caption, line, o) {
        const v = vennParts("v", k, geo, {
          text: (m) => istr(cnt[m]),
          rstate: (m) => (o.term && (m & o.term) === o.term ? "compare" : countState(cnt[m])),
          sstate: (i) => (o.term && o.term & (1 << i) ? "compare" : o.done ? "found" : "default"),
          w: k === 4 ? 32 : 36, h: k === 4 ? 22 : 26,
        });
        const L = v.labels.concat(setDesc, [
          { id: "t0", x: RX, y: 36, text: `範圍 ${rangeTxt}（共 ${hi - lo + 1} 個）`, cls: "title", anchor: "start" },
          { id: "t1", x: RX, y: 170, text: "這一項", cls: "title", anchor: "start" },
          { id: "t2", x: RX, y: 248, text: "逐層小計", cls: "title", anchor: "start" },
        ]);
        (o.term1 || o.term2) && L.push({ id: "q1", x: RX, y: 194, text: o.term1 || "", anchor: "start", cls: "strong" },
          { id: "q2", x: RX, y: 218, text: o.term2 || "", anchor: "start" });
        levels.forEach((s, i) => L.push({ id: "lv" + i, x: RX, y: 272 + i * 20, text: s, anchor: "start" }));
        L.push({ id: "tot", x: RX, y: 360, text: o.totalText || `累計 = ${total}`, anchor: "start", cls: o.done ? "ok" : "strong" });
        return { nodes: v.nodes, edges: v.edges, labels: L, caption, line };
      }

      r.push(frame(`令 ${d.map((x, i) => `${NAMES[i]} = ${rangeTxt} 中 ${x} 的倍數`).join("、")}。要求 |${NAMES.slice(0, k).join(" ∪ ")}|。每個區域上的數字是「這個區域的元素目前被算了幾次」，一開始都是 0。`, null, {}));

      for (let lv = 1; lv <= k; lv++) {
        const sign = lv % 2 ? 1 : -1;
        let S = 0, nterm = 0;
        for (let mask = 1; mask < 1 << k; mask++) {
          if (popcount(mask) !== lv) continue;
          const idx = [];
          let L = 1;
          for (let i = 0; i < k; i++) if (mask & (1 << i)) { idx.push(i); L = lcm(L, d[i]); }
          const c = cDiv(L);
          S += c; nterm++;
          total += sign * c;
          for (let m = 1; m < 1 << k; m++) if ((m & mask) === mask) cnt[m] += sign;
          const nm = idx.map((i) => NAMES[i]).join("∩");
          const why = lv === 1 ? `${d[idx[0]]} 的倍數` : `同時是 ${idx.map((i) => d[i]).join("、")} 的倍數 ⇔ 是 lcm = ${L} 的倍數`;
          const cnttxt = lo === 1 ? `⌊${hi}/${L}⌋ = ${c}` : `⌊${hi}/${L}⌋ − ⌊${lo - 1}/${L}⌋ = ${Math.floor(hi / L)} − ${Math.floor((lo - 1) / L)} = ${c}`;
          r.push(frame(`第 ${lv} 層（${lv === 1 ? "單一集合" : lv + " 個集合的交集"}，${sign > 0 ? "加" : "減"}）：${sign > 0 ? "+" : MINUS}|${nm}|。${why}，${esc(cnttxt)}。藍色區域都在 ${nm} 裡，所以各被${sign > 0 ? "加" : "扣"} 1 次。`,
            lv === 1 ? LU.add : [LU.lcm, LU.add],
            { term: mask, term1: `${sign > 0 ? "+" : MINUS} |${nm}|${lv > 1 ? `   lcm = ${L}` : ""}`, term2: `= ${cnttxt}` }));
        }
        levels.push(`S${sub(lv)} = ${S}（${nterm} 項，${sign > 0 ? "加" : "減"}）`);
        const now = [];
        for (let j = 1; j <= k; j++) {
          let c = 0;
          for (let i = 1; i <= Math.min(lv, j); i++) c += (i % 2 ? 1 : -1) * binom(j, i);
          now.push(`在 ${j} 個集合裡的區域 ${istr(c)} 次`);
        }
        const allOne = lv === k;
        r.push(frame(`第 ${lv} 層結束：${now.join("、")}。${allOne ? "全部都是 1 次，排容完成。" : lv % 2 ? "有區域被多算（橘色），下一層要扣掉。" : "有區域被扣太多（灰色），下一層要加回來。"}`,
          LU.level, { term2: "" }));
      }
      const none = hi - lo + 1 - total;
      r.push(frame(`每個區域都恰好算 1 次，所以 |${NAMES.slice(0, k).join(" ∪ ")}| = S₁ − S₂ ${k >= 3 ? "+ S₃ " : ""}${k >= 4 ? "− S₄ " : ""}= <b>${total}</b>。補集形式：都不被 ${d.join("、")} 整除的有 ${hi - lo + 1} − ${total} = <b>${none}</b> 個。`,
        [LU.ret, LU.none], { done: true, term1: `至少被一個整除：${total}`, term2: `都不被整除：${hi - lo + 1} − ${total} = ${none}`, totalText: `答案 ${total}；補集 ${none}` }));
      return r.frames;
    }

    const inRange = ui.input(player, { value: "1000-5000", width: 112, placeholder: "範圍 a-b" });
    const inDiv = ui.input(player, { value: "4,5,6", width: 96, placeholder: "除數 2～4 個" });
    function fail(el, msg) {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ caption: iconHTML("alert") + " " + msg, line: null }], { autoplay: false });
    }
    function run() {
      const rs = inRange.value.trim().replace(/[～~–—]/g, "-").replace(/\s+/g, "");
      let lo, hi, m;
      if ((m = rs.match(/^(\d+)-(\d+)$/))) { lo = +m[1]; hi = +m[2]; }
      else if ((m = rs.match(/^(\d+)$/))) { lo = 1; hi = +m[1]; }
      else return fail(inRange, `範圍「${esc(inRange.value.trim())}」看不懂，請寫成 1000-5000 或單一個數 N（代表 1～N）。`);
      if (lo < 1 || hi < lo || hi > 1e9) return fail(inRange, "範圍要滿足 1 ≤ a ≤ b ≤ 10⁹。");
      const parts = inDiv.value.trim().split(/[\s,，、]+/).filter((s) => s !== "");
      if (parts.length < 2 || parts.length > 4) return fail(inDiv, "除數要有 2～4 個，用逗號分開，例如 4,5,6。");
      if (!parts.every((s) => /^\d+$/.test(s))) return fail(inDiv, "除數只能是正整數。");
      const d = parts.map(Number);
      if (d.some((x) => x < 2 || x > 100000)) return fail(inDiv, "每個除數要在 2～100000 之間（1 的倍數就是全部，沒有意義）。");
      player.load(build(lo, hi, d));
    }
    ui.button(player, "逐層計算", run);
    const ex = (label, r, dv, tip) => { const b = ui.button(player, label, () => { inRange.value = r; inDiv.value = dv; run(); }, "ghost"); b.title = tip; };
    ex("交大 110", "1000-5000", "4,5,6", "1000～5000 不被 4、5、6 整除：看補集");
    ex("中山 115", "100-999", "3,5,7", "三位數被 3 或 5 或 7 整除");
    ex("兩個集合", "1-100", "2,3", "最簡單的兩集合版本");
    ex("四個集合", "1-1000", "2,3,5,7", "四個集合：用橢圓畫出 15 個區域");
    const demo = build(1000, 5000, [4, 5, 6]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：1000～5000 中被 4、5、6 至少一個整除的有幾個？" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 2. ie-terms：公式逐項表
  // =====================================================================
  const MODES = {
    der: {
      name: "錯排 Dₙ", code: CODE_DER, ph: "n（1～9）", value: "5",
      cols: ["k", "正負", "C(n, k)", "(n − k)!", "這一項", "累計"],
      key: { loop: "for (int k = 0; k <= n; k++)", add: "total += (k % 2 == 0 ? 1 : -1) * binom(n, k) * fact[n - k];", ret: "return total;" },
      parse(s) {
        if (!/^\d+$/.test(s)) return { err: "錯排模式請輸入一個整數 n，例如 5。" };
        const n = +s;
        if (n < 1 || n > 9) return { err: "n 要在 1～9 之間（表格最多 10 列）。" };
        return { n, title: `D${sub(n)}：${n} 個人都不坐自己的位子` };
      },
      rows(p) {
        const out = [];
        for (let k = 0; k <= p.n; k++) {
          const a = binom(p.n, k), b = fact(p.n - k);
          out.push({ k, a, b, why: k === 0 ? `k = 0：全部 ${p.n}! = ${b} 種排列先算進來` : `k = ${k}：先指定 ${k} 個人坐回自己的位子（C(${p.n}, ${k}) = ${a} 種選法），其餘 ${p.n - k} 人任意排 ${p.n - k}! = ${b} 種` });
        }
        return out;
      },
      finish(p, total) {
        let a = 1, b = 0;
        for (let i = 2; i <= p.n; i++) { const c = (i - 1) * (b + a); a = b; b = c; }
        const e = fact(p.n) / Math.E;
        return { text: `遞迴驗算 D${sub(p.n)} = ${p.n === 1 ? 0 : b}；${p.n}!/e ≈ ${e.toFixed(3)}，四捨五入 = ${Math.round(e)}`,
          cap: `D${sub(p.n)} = <b>${total}</b>。用遞迴 D<sub>n</sub> = (n − 1)(D<sub>n−1</sub> + D<sub>n−2</sub>) 算也是 ${p.n === 1 ? 0 : b}；D<sub>n</sub>/n! = ${(total / fact(p.n)).toFixed(4)}，${p.n >= 5 ? "已經很接近" : "n 還小，和"} 1/e ≈ 0.3679${p.n >= 5 ? "" : " 還有差距，n 越大越接近"}。` };
      },
    },
    onto: {
      name: "映成函數", code: CODE_ONTO, ph: "m,n（|A|,|B|）", value: "9,3",
      cols: ["k", "正負", "C(n, k)", "(n − k)ᵐ", "這一項", "累計"],
      key: { loop: "for (int k = 0; k <= n; k++)", add: "total += (k % 2 == 0 ? 1 : -1) * binom(n, k) * p;", ret: "return total;" },
      parse(s) {
        const m = s.match(/^(\d+)[,，\s]+(\d+)$/);
        if (!m) return { err: "映成模式請輸入「m,n」，m = |A|、n = |B|，例如 9,3。" };
        const a = +m[1], b = +m[2];
        if (a < 1 || a > 10 || b < 1 || b > 8) return { err: "m 要在 1～10、n 要在 1～8 之間，數字才放得進表格。" };
        return { m: a, n: b, title: `|A| = ${a} 映成到 |B| = ${b}` };
      },
      rows(p) {
        const out = [];
        for (let k = 0; k <= p.n; k++) {
          const a = binom(p.n, k), b = (p.n - k) ** p.m;
          out.push({ k, a, b, why: k === 0 ? `k = 0：全部函數 ${p.n}${sup(p.m)} = ${b} 個` : `k = ${k}：指定 ${k} 個值沒被打到（C(${p.n}, ${k}) = ${a} 種），A 的每個元素只能打剩下 ${p.n - k} 個值，${p.n - k}${sup(p.m)} = ${b}` });
        }
        return out;
      },
      finish(p, total) {
        const s2 = total / fact(p.n);
        return { text: p.m < p.n ? `m < n，不可能映成，答案 0` : `÷ ${p.n}! = S(${p.m}, ${p.n}) = ${s2}（第二類 Stirling 數）`,
          cap: p.m < p.n ? `m = ${p.m} &lt; n = ${p.n}：A 的元素不夠打滿 B，答案是 <b>0</b>，排容的正負項剛好互相抵消。` :
            `映成函數有 <b>${total}</b> 個。值沒有編號時（分成 ${p.n} 個無序的非空組）要除以 ${p.n}!，得到 S(${p.m}, ${p.n}) = ${s2}。` };
      },
    },
    bnd: {
      name: "有上限的整數解", code: CODE_BND, ph: "k,n,c", value: "5,36,8",
      cols: ["j", "正負", "C(k, j)", "C(n−j(c+1)+k−1, k−1)", "這一項", "累計"],
      key: { loop: "for (int j = 0; j <= k; j++)", add: "total += (j % 2 == 0 ? 1 : -1) * binom(k, j) * binom(rest + k - 1, k - 1);", stop: "if (rest < 0) break;", ret: "return total;" },
      parse(s) {
        const m = s.match(/^(\d+)[,，\s]+(\d+)[,，\s]+(\d+)$/);
        if (!m) return { err: "整數解模式請輸入「k,n,c」：x₁ + ⋯ + xₖ = n、0 ≤ xᵢ ≤ c，例如 5,36,8。" };
        const k = +m[1], n = +m[2], c = +m[3];
        if (k < 1 || k > 8) return { err: "變數個數 k 要在 1～8 之間。" };
        if (n > 60 || c > 40) return { err: "n 最多 60、c 最多 40，數字才放得進表格。" };
        return { k, n, c, title: `x₁ + ⋯ + x${sub(k)} = ${n}，0 ≤ xᵢ ≤ ${c}` };
      },
      rows(p) {
        const out = [];
        for (let j = 0; j <= p.k; j++) {
          const rest = p.n - j * (p.c + 1);
          if (rest < 0) { out.push({ k: j, stop: true, why: `j = ${j}：${j} 個變數各先發 ${p.c + 1} 需要 ${j * (p.c + 1)} &gt; ${p.n}，不可能，之後的項都是 0` }); break; }
          const a = binom(p.k, j), b = binom(rest + p.k - 1, p.k - 1);
          out.push({ k: j, a, b, bTxt: `C(${rest + p.k - 1}, ${p.k - 1}) = ${b}`, why: j === 0 ? `j = 0：沒有上限時的解數，stars and bars C(${p.n + p.k - 1}, ${p.k - 1}) = ${b}` : `j = ${j}：指定 ${j} 個變數超過上限（C(${p.k}, ${j}) = ${a} 種），先各發 ${p.c + 1}，剩下 ${rest} 自由分給 ${p.k} 個變數：${b} 組` });
        }
        return out;
      },
      finish(p, total) {
        const free = binom(p.n + p.k - 1, p.k - 1);
        return { text: `沒有上限時 ${free} 組，符合上限的 ${total} 組`, cap: `答案 <b>${total}</b> 組。第 0 項 ${free} 是沒有上限的解數，後面交錯扣掉、加回「某幾個變數超過 ${p.c}」的情況。` };
      },
    },
  };

  register("ie-terms", function (root) {
    const W = 760;
    const player = new Player(root, {
      title: "Inclusion–Exclusion Term by Term 排容公式逐項計算", width: W, height: 430, code: CODE_DER, wide: true,
      legend: [["compare", "這一列"], ["new", "這一項與新的累計"], ["found", "答案"], ["muted", "不可能（0）"]],
    });
    const COLX = [40, 100, 182, 330, 500, 650], COLW = [44, 52, 86, 190, 130, 130];
    const Y0 = 76, DY = 32;
    let mode = "der";

    function build(md, p) {
      const M = MODES[md];
      const ln = (s) => M.code.findIndex((l) => l.includes(s)) + 1;
      const rows = M.rows(p);
      const H = Y0 + rows.length * DY + 70;
      player.resize(W, Math.max(260, H));
      const r = new Recorder();
      const done = [];
      let total = 0;
      function frame(caption, line, cur, o = {}) {
        const nodes = [], labels = [];
        labels.push({ id: "ttl", x: 20, y: 22, text: p.title, anchor: "start", cls: "strong" });
        M.cols.forEach((c, j) => labels.push({ id: "c" + j, x: COLX[j], y: 50, text: c, cls: "title" }));
        done.forEach((row, i) => {
          const isCur = i === cur;
          const y = Y0 + i * DY;
          if (row.stop) {
            nodes.push({ id: `k${i}`, x: COLX[0], y, shape: "box", w: COLW[0], h: 26, label: String(row.k), state: "muted" });
            labels.push({ id: `stop${i}`, x: COLX[1] - 24, y, text: "剩下的量 < 0：這一項與之後都是 0", anchor: "start", cls: "warn" });
            return;
          }
          const vals = [String(row.k), row.k % 2 ? MINUS : "+", String(row.a), row.bTxt || String(row.b), (row.k % 2 ? MINUS + " " : "+ ") + Math.abs(row.term), istr(row.run)];
          vals.forEach((v, j) => nodes.push({ id: `k${i}_${j}`, x: COLX[j], y, shape: "box", w: COLW[j], h: 26, label: v,
            state: isCur ? (j >= 4 ? "new" : "compare") : o.done && j === 5 && i === done.length - 1 ? "found" : "default" }));
        });
        if (o.final) labels.push({ id: "fin", x: 20, y: Y0 + done.length * DY + 22, text: o.final, anchor: "start", cls: "ok" });
        return { nodes, labels, caption, line };
      }
      r.push(frame(`${esc(p.title)}。表格每一列是排容公式的一項：先選出「哪幾個條件被違反」，再數剩下的自由度，正負號由違反的個數決定。`, ln(M.key.loop), -1));
      rows.forEach((row, i) => {
        if (row.stop) {
          done.push(row);
          r.push(frame(row.why + "。", ln(M.key.stop), i));
          return;
        }
        row.term = (row.k % 2 ? -1 : 1) * row.a * row.b;
        total += row.term;
        row.run = total;
        done.push(row);
        r.push(frame(`${row.why}；違反 ${row.k} 個條件（${row.k % 2 ? "奇數，減" : "偶數，加"}）：${(row.k % 2 ? MINUS + " " : "+ ") + Math.abs(row.term)}，累計 ${istr(total)}。`, ln(M.key.add), i));
      });
      const f = M.finish(p, total);
      r.push(frame(f.cap, ln(M.key.ret), -1, { done: true, final: f.text }));
      return r.frames;
    }

    const modeBtn = ui.button(player, "模式：錯排 Dₙ", () => setMode(mode === "der" ? "onto" : mode === "onto" ? "bnd" : "der"), "ghost");
    const input = ui.input(player, { value: "5", width: 104, placeholder: "n（1～9）" });
    function fail(msg) {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ caption: iconHTML("alert") + " " + msg, line: null }], { autoplay: false });
    }
    function run() {
      const M = MODES[mode];
      const p = M.parse(input.value.trim());
      if (p.err) return fail(p.err);
      player.load(build(mode, p));
    }
    function setMode(md, value) {
      mode = md;
      const M = MODES[md];
      modeBtn.textContent = "模式：" + M.name;
      input.placeholder = M.ph;
      input.value = value || M.value;
      player.setCode(M.code);
      run();
    }
    ui.button(player, "逐項計算", run);
    const ex = (label, md, v, tip) => { const b = ui.button(player, label, () => setMode(md, v), "ghost"); b.title = tip; };
    ex("D₄", "der", "4", "4 封信都裝錯信封");
    ex("中山 114：9 → 3", "onto", "9,3", "f(A) = {a, b, c}：9 個元素映成到 3 個");
    ex("中山 113：書分 5 組", "bnd", "5,36,8", "2800 本書每包 50 本 → 56 包；每組 4～12 包 → yᵢ = xᵢ − 4，和 36、上限 8");
    ex("m < n", "onto", "3,4", "3 個元素不可能映成到 4 個：正負項抵消成 0");
    const demo = build("der", MODES.der.parse("5"));
    demo[0].caption = iconHTML("play") + " 按播放看示範：5 個人交換禮物、沒有人拿到自己的，有幾種？" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });
})();
