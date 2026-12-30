/* =====================================================================
   Array Address & Special Matrices（陣列位址與特殊矩陣）主題的圖與動畫
   - aa-calc  : 二維／三維陣列位址計算（row-major / column-major，任意下界）
   - aa-special : 上三角／下三角／三對角／對稱矩陣壓縮成一維，查 (i, j) 的索引
   靜態圖：aa-1d、aa-row-col、aa-pointer、aa-triangular、aa-tridiagonal、aa-diagonal-order
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, figure, esc, iconHTML } = window.DSViz;

  // 程式碼由 code/data-structures/array-address.c 抽出（.work/build_js.py 產生，不要手改）
  const CODE = {
    rowMajor2D: ["/* A[l1..u1][l2..u2]，以列為主（row-major）；不需要 u1 */", "long rowMajor2D(long alpha, int w, int l1, int l2, int u2, int i, int j) {", "  int n2 = u2 - l2 + 1;                /* 每一列有幾個元素 */", "  long before = (long)(i - l1) * n2;   /* 前面有 i - l1 整列 */", "  before += j - l2;                    /* 同一列前面還有 j - l2 個 */", "  return alpha + before * w;", "}"],
    colMajor2D: ["/* A[l1..u1][l2..u2]，以行為主（column-major）；不需要 u2 */", "long colMajor2D(long alpha, int w, int l1, int u1, int l2, int i, int j) {", "  int n1 = u1 - l1 + 1;                /* 每一行有幾個元素 */", "  long before = (long)(j - l2) * n1;   /* 前面有 j - l2 整行 */", "  before += i - l1;                    /* 同一行前面還有 i - l1 個 */", "  return alpha + before * w;", "}"],
    rowMajor3D: ["/* A[l1..u1][l2..u2][l3..u3]，row-major：最右邊的下標變得最快；不需要 u1 */", "long rowMajor3D(long alpha, int w, int l1, int l2, int u2, int l3, int u3,", "                int i, int j, int k) {", "  int n2 = u2 - l2 + 1, n3 = u3 - l3 + 1;", "  long before = (long)(i - l1) * n2 * n3;  /* 前面有 i - l1 整頁 */", "  before += (long)(j - l2) * n3;           /* 這一頁前面有 j - l2 整列 */", "  before += k - l3;                        /* 這一列前面還有 k - l3 個 */", "  return alpha + before * w;", "}"],
    colMajor3D: ["/* column-major：最左邊的下標變得最快；不需要 u3 */", "long colMajor3D(long alpha, int w, int l1, int u1, int l2, int u2, int l3,", "                int i, int j, int k) {", "  int n1 = u1 - l1 + 1, n2 = u2 - l2 + 1;", "  long before = (long)(k - l3) * n1 * n2;  /* 前面有 k - l3 整片 */", "  before += (long)(j - l2) * n1;           /* 這一片前面有 j - l2 整行 */", "  before += i - l1;                        /* 這一行前面還有 i - l1 個 */", "  return alpha + before * w;", "}"],
    lowerRow: ["/* 下三角（i >= j），以列為主 */", "int lowerRow(int i, int j) {", "  int before = i * (i - 1) / 2;        /* 第 1 ~ i-1 列共 1 + 2 + ... + (i-1) 個 */", "  return before + (j - 1);             /* 這一列前面還有 j - 1 個 */", "}"],
    lowerCol: ["/* 下三角（i >= j），以行為主 */", "int lowerCol(int n, int i, int j) {", "  int before = (j - 1) * n - (j - 1) * (j - 2) / 2;   /* 第 1 ~ j-1 行共 n + (n-1) + ... 個 */", "  return before + (i - j);             /* 這一行從 (j, j) 開始，前面還有 i - j 個 */", "}"],
    upperRow: ["/* 上三角（i <= j），以列為主 */", "int upperRow(int n, int i, int j) {", "  int before = (i - 1) * n - (i - 1) * (i - 2) / 2;   /* 第 1 ~ i-1 列共 n + (n-1) + ... 個 */", "  return before + (j - i);             /* 這一列從 (i, i) 開始，前面還有 j - i 個 */", "}"],
    upperCol: ["/* 上三角（i <= j），以行為主 */", "int upperCol(int i, int j) {", "  int before = j * (j - 1) / 2;        /* 第 1 ~ j-1 行共 1 + 2 + ... + (j-1) 個 */", "  return before + (i - 1);             /* 這一行前面還有 i - 1 個 */", "}"],
    triRow: ["/* 三對角（|i - j| <= 1），以列為主，共 3n - 2 個 */", "int triRow(int i, int j) {", "  int before = (i == 1) ? 0 : 3 * i - 4;   /* 第 1 列 2 個，第 2 ~ i-1 列各 3 個 */", "  int first = (i == 1) ? 1 : i - 1;        /* 這一列第一個存的是第 first 行 */", "  return before + (j - first);             /* 化簡後就是 2i + j - 3 */", "}"],
    triCol: ["/* 三對角，以行為主（把 triRow 的 i、j 對調） */", "int triCol(int i, int j) {", "  return i + 2 * j - 3;", "}"],
    symGet_lowerRow: ["/* 對稱矩陣只存下三角：要讀上三角的 (i, j) 時，改讀 (j, i) */", "int symGet(const int b[], int i, int j) {", "  if (i < j) { int t = i; i = j; j = t; }", "  return b[lowerRow(i, j)];", "}", "", "/* 下三角（i >= j），以列為主 */", "int lowerRow(int i, int j) {", "  int before = i * (i - 1) / 2;        /* 第 1 ~ i-1 列共 1 + 2 + ... + (i-1) 個 */", "  return before + (j - 1);             /* 這一列前面還有 j - 1 個 */", "}"],
  };
  const lnOf = (code, s, from) => {
    const k = code.findIndex((l, idx) => idx >= (from || 0) && l.includes(s));
    return k + 1;
  };

  /* ==================================================================
     靜態圖
     ================================================================== */
  function gridNodes(prefix, x0, y0, rows, cols, cw, chh, fill) {
    const nodes = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const v = fill(r, c);
        if (v === undefined) continue;
        nodes.push(Object.assign({ id: `${prefix}${r}-${c}`, shape: "box", x: x0 + c * cw + cw / 2, y: y0 + r * chh + chh / 2, w: cw - 4, h: chh - 4 }, v));
      }
    return nodes;
  }

  figure("aa-1d", () => {
    const nodes = [], labels = [];
    const x0 = 110, cw = 66;
    for (let i = 0; i < 7; i++) {
      const x = x0 + i * cw;
      nodes.push({ id: "c" + i, shape: "box", x, y: 90, w: cw - 6, h: 40, label: `a[${i}]`, state: i === 5 ? "found" : i < 5 ? "visited" : "default", sub: String(100 + 4 * i) });
      labels.push({ id: "i" + i, x, y: 52, text: `i = ${i}` });
    }
    labels.push({ id: "t1", x: 24, y: 90, text: "int a[7]", anchor: "start", cls: "title" });
    labels.push({ id: "t2", x: 24, y: 122, text: "位址", anchor: "start" });
    labels.push({ id: "t3", x: 330, y: 160, text: "a[5] 前面有 5 個元素（青色），位址 = 100 + 5 × 4 = 120", cls: "strong" });
    return { width: 600, height: 185, nodes, labels };
  });

  figure("aa-row-col", () => {
    const nodes = [], labels = [];
    const R = 3, C = 4, cw = 50, chh = 38;
    const draw = (prefix, x0, order) => {
      nodes.push(...gridNodes(prefix, x0, 70, R, C, cw, chh, (r, c) => {
        const k = order === "row" ? r * C + c : c * R + r;
        const tk = order === "row" ? 2 * C + 1 : 1 * R + 2;
        return { label: String(k), state: k === tk ? "found" : k < tk ? "visited" : "default" };
      }));
      for (let r = 0; r < R; r++) labels.push({ id: `${prefix}r${r}`, x: x0 - 18, y: 70 + r * chh + chh / 2, text: `i=${r + 1}` });
      for (let c = 0; c < C; c++) labels.push({ id: `${prefix}c${c}`, x: x0 + c * cw + cw / 2, y: 56, text: `j=${c + 1}` });
    };
    draw("r", 70, "row");
    draw("c", 390, "col");
    labels.push({ id: "h1", x: 170, y: 26, text: "(a) row-major：一列排完換下一列", cls: "title" });
    labels.push({ id: "h2", x: 490, y: 26, text: "(b) column-major：一行排完換下一行", cls: "title" });
    labels.push({ id: "s1", x: 170, y: 250, text: "A[3][2] 前面 2 整列 × 4 + 1 = 9", cls: "strong" });
    labels.push({ id: "s2", x: 490, y: 250, text: "A[3][2] 前面 1 整行 × 3 + 2 = 5", cls: "strong" });
    const pointers = [{ id: "pa", label: "A[3][2]", target: "r2-1", dir: "down", state: "found" }, { id: "pb", label: "A[3][2]", target: "c2-1", dir: "down", state: "found" }];
    return { width: 640, height: 270, nodes, labels, pointers };
  });

  figure("aa-pointer", () => {
    const N = 5, cw = 50, chh = 40, x0 = 120, y0 = 60;
    const st = (r, c) => (r === 3 && c === 2 ? "found" : r === 1 && c === 0 ? "removed" : r === 0 && c === 3 ? "active" : r === 3 ? "compare" : "default");
    const nodes = gridNodes("p", x0, y0, N, N, cw, chh, (r, c) => ({ label: String(r * N + c), state: st(r, c) }));
    const labels = [];
    for (let r = 0; r < N; r++) labels.push({ id: "rl" + r, x: 30, y: y0 + r * chh + chh / 2, text: `arr[${r}]`, anchor: "start" });
    const pointers = [
      { id: "p1", label: "*arr + 3", target: "p0-3", dir: "up", state: "active" },
    ];
    const X = 400;
    labels.push({ id: "h", x: X, y: 70, text: "格子裡的數字 = 從 arr[0][0] 起算第幾個 int", anchor: "start", cls: "title" });
    labels.push({ id: "a1", x: X, y: 104, text: "arr + 3：跳 3 整列 → 第 3 列（藍色）", anchor: "start" });
    labels.push({ id: "a2", x: X, y: 132, text: "*(*(arr + 3) + 2) = arr[3][2]（綠，第 17 個）", anchor: "start" });
    labels.push({ id: "a3", x: X, y: 160, text: "*arr + 3：只跳 3 個 int → arr[0][3]（橘）", anchor: "start" });
    labels.push({ id: "a4", x: X, y: 188, text: "(*arr + 3)[2]：再跳 2 個 → arr[1][0]（紅）", anchor: "start" });
    labels.push({ id: "a5", x: X, y: 226, text: "*(*arr + 17) = arr[3][2]", anchor: "start", cls: "strong" });
    return { width: 720, height: 275, nodes, labels, pointers };
  });

  function triK(type, order, n, i, j) {          // i, j 從 1 開始；回傳 k（從 0 開始），不存時回傳 -1
    if (type === "lower" || type === "sym") {
      if (i < j) return -1;
      return order === "row" ? i * (i - 1) / 2 + (j - 1) : (j - 1) * n - (j - 1) * (j - 2) / 2 + (i - j);
    }
    if (type === "upper") {
      if (i > j) return -1;
      return order === "row" ? (i - 1) * n - (i - 1) * (i - 2) / 2 + (j - i) : j * (j - 1) / 2 + (i - 1);
    }
    if (Math.abs(i - j) > 1) return -1;
    return order === "row" ? 2 * i + j - 3 : i + 2 * j - 3;
  }

  figure("aa-triangular", () => {
    const nodes = [], labels = [];
    const n = 4, cw = 32, chh = 32;
    const sets = [["lower", "row", "(a) 下三角・以列為主"], ["lower", "col", "(b) 下三角・以行為主"], ["upper", "row", "(c) 上三角・以列為主"], ["upper", "col", "(d) 上三角・以行為主"]];
    sets.forEach(([t, o, name], s) => {
      const x0 = 22 + s * 172, y0 = 50;
      nodes.push(...gridNodes(`t${s}-`, x0, y0, n, n, cw, chh, (r, c) => {
        const k = triK(t, o, n, r + 1, c + 1);
        const hit = (t === "lower" && r === 3 && c === 1) || (t === "upper" && r === 1 && c === 3);
        return k < 0 ? { label: "0", state: "ghost" } : { label: String(k), state: hit ? "active" : "default" };
      }));
      labels.push({ id: "h" + s, x: x0 + 64, y: 26, text: name, cls: "title" });
    });
    labels.push({ id: "f1", x: 360, y: 200, text: "(a) 和 (d) 的編號互為轉置：下三角以列為主 ＝ 上三角以行為主", cls: "strong" });
    return { width: 720, height: 225, nodes, labels };
  });

  figure("aa-tridiagonal", () => {
    const n = 5, cw = 36, chh = 34, x0 = 40, y0 = 40;
    const nodes = gridNodes("d", x0, y0, n, n, cw, chh, (r, c) => {
      const k = triK("tri", "row", n, r + 1, c + 1);
      return k < 0 ? { label: "0", state: "ghost" } : { label: String(k), state: r === 2 && c === 3 ? "found" : "default", tone: r < 2 ? "g1" : r === 2 && c < 3 ? "g2" : undefined };
    });
    const labels = [];
    for (let k = 0; k < 3 * n - 2; k++) {
      let ii = 0, jj = 0;
      for (let r = 1; r <= n; r++) for (let c = 1; c <= n; c++) if (triK("tri", "row", n, r, c) === k) { ii = r; jj = c; }
      nodes.push({ id: "b" + k, shape: "box", x: 260 + (k % 13) * 34, y: 118, w: 30, h: 30, label: String(k), sub: `${ii},${jj}`, state: k === 7 ? "found" : "default", tone: k < 5 ? "g1" : k < 7 ? "g2" : undefined });
    }
    labels.push({ id: "h1", x: 260 + 6 * 34, y: 36, text: "b[0..12]：一列一列排進來，共 3n − 2 = 13 個", cls: "title" });
    labels.push({ id: "h2", x: 260 + 6 * 34, y: 180, text: "(3, 4)：前面 5 + 2 = 7 個 → k = 7", cls: "strong" });
    labels.push({ id: "h3", x: 260 + 6 * 34, y: 206, text: "公式 2i + j − 3 = 2·3 + 4 − 3 = 7" });
    const pointers = [{ id: "pk", label: "(3, 4)", target: "b7", dir: "up", state: "found" }];
    return { width: 720, height: 230, nodes, labels, pointers };
  });

  figure("aa-diagonal-order", () => {
    const n = 4, cw = 44, chh = 38, x0 = 60, y0 = 46;
    const kOf = (i, j) => { const d = i + j; return d * (d + 1) / 2 + i; };   // 0-based，只看左上三角
    const nodes = gridNodes("g", x0, y0, n, n, cw, chh, (r, c) => {
      if (r + c > n - 1) return { label: "", state: "ghost" };
      const d = r + c;
      return { label: String(kOf(r, c)), state: r === 2 && c === 1 ? "found" : "default", tone: d < 3 ? "g1" : d === 3 && r < 2 ? "g2" : undefined };
    });
    const labels = [];
    for (let r = 0; r < n; r++) labels.push({ id: "r" + r, x: x0 - 18, y: y0 + r * chh + chh / 2, text: `i=${r}` });
    for (let c = 0; c < n; c++) labels.push({ id: "c" + c, x: x0 + c * cw + cw / 2, y: y0 - 14, text: `j=${c}` });
    const X = 300;
    labels.push({ id: "t1", x: X, y: 70, text: "沿著 i + j = d 的斜線編號，d = 0, 1, 2, …", anchor: "start", cls: "title" });
    labels.push({ id: "t2", x: X, y: 104, text: "前面的斜線共 1 + 2 + … + d = d(d + 1)/2 個", anchor: "start" });
    labels.push({ id: "t3", x: X, y: 132, text: "同一條斜線上，i 每多 1 往後一格", anchor: "start" });
    labels.push({ id: "t4", x: X, y: 168, text: "(2, 1)：d = 3，3·4/2 + 2 = 8", anchor: "start", cls: "strong" });
    const pointers = [{ id: "pt", label: "(2, 1)", target: "g2-1", dir: "right", state: "found" }];
    return { width: 640, height: 215, nodes, labels, pointers };
  });

  /* ==================================================================
     動畫一：aa-calc 多維陣列位址
     ================================================================== */
  register("aa-calc", function (root) {
    const player = new Player(root, {
      title: "Array Address 多維陣列位址計算",
      width: 760, height: 460, wide: true, code: CODE.rowMajor2D,
      legend: [["g1", "前面的整列／整行（三維：整頁／整片）"], ["g2", "二維：同一列（行）前面的元素；三維：這一頁（片）裡前面的整列（行）"], ["g3", "三維：同一列（行）前面的元素"], ["new", "要找的元素"], ["found", "算出位址"]],
    });

    let order = "row";
    const inB = ui.input(player, { value: "1..3, 1..4", width: 150, placeholder: "各維下界..上界" });
    const inI = ui.input(player, { value: "3, 2", width: 80, placeholder: "下標" });
    const inW = ui.input(player, { value: "4", width: 48, placeholder: "w" });
    const inA = ui.input(player, { value: "100", width: 70, placeholder: "α" });
    inB.title = "各維範圍，例如 1..3, 1..4（二維）或 1..2, 1..3, 1..4（三維）";
    inI.title = "要找的元素下標，例如 3, 2";
    inW.title = "每個元素幾個 byte（w）";
    inA.title = "起始位址 α（第一個元素的位址）";
    ui.button(player, "計算位址", () => run());
    const btnOrder = ui.button(player, "存法：row-major", () => {
      order = order === "row" ? "col" : "row";
      btnOrder.textContent = order === "row" ? "存法：row-major" : "存法：column-major";
      run();
    }, "ghost");
    ui.button(player, "例：負下界", () => { inB.value = "-2..1, 3..7"; inI.value = "0, 5"; inW.value = "2"; inA.value = "1000"; run(); }, "ghost");
    ui.button(player, "例：三維", () => { inB.value = "1..2, 1..3, 1..4"; inI.value = "2, 3, 1"; inW.value = "4"; inA.value = "0"; run(); }, "ghost");

    function flash(el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
    function parseList(s) {
      return s.split(/[,，]/).map((x) => x.trim());
    }
    function readInput() {
      const parts = parseList(inB.value);
      const lo = [], hi = [];
      for (const p of parts) {
        const m = p.match(/^(-?\d+)\s*(?:\.\.|:)\s*(-?\d+)$/);
        if (!m) return { err: "各維範圍要寫成「下界..上界」，例如 1..3, 1..4", el: inB };
        const l = +m[1], u = +m[2];
        if (Math.abs(l) > 99 || Math.abs(u) > 99) return { err: "下界、上界請在 −99～99 之間", el: inB };
        if (u < l) return { err: `範圍 ${l}..${u} 的上界比下界小`, el: inB };
        lo.push(l); hi.push(u);
      }
      const D = lo.length;
      if (D < 2 || D > 3) return { err: "這個動畫支援二維或三維陣列（用逗號分開各維）", el: inB };
      const size = lo.map((l, d) => hi[d] - l + 1);
      const total = size.reduce((a, b) => a * b, 1);
      if (D === 2 && (size[0] > 8 || size[1] > 8)) return { err: "二維時每一維最多 8 個元素，畫面才放得下", el: inB };
      if (D === 3 && (size.some((x) => x > 4))) return { err: "三維時每一維最多 4 個元素，畫面才放得下", el: inB };
      const idx = parseList(inI.value).map((x) => (/^-?\d+$/.test(x) ? +x : NaN));
      if (idx.length !== D || idx.some((x) => Number.isNaN(x))) return { err: `下標要有 ${D} 個整數，用逗號分開，例如 ${lo.join(", ")}`, el: inI };
      for (let d = 0; d < D; d++) if (idx[d] < lo[d] || idx[d] > hi[d]) return { err: `第 ${d + 1} 維的下標 ${idx[d]} 超出範圍 ${lo[d]}..${hi[d]}`, el: inI };
      const w = ui.int(inW, { min: 1, max: 16 });
      if (w === null) return { err: "元素大小 w 請輸入 1～16 的整數", el: inW };
      const alpha = ui.int(inA, { min: 0, max: 9999 });
      if (alpha === null) return { err: "起始位址 α 請輸入 0～9999 的整數", el: inA };
      return { D, lo, hi, size, total, idx, w, alpha };
    }

    // 依存法決定「由慢到快」的維度順序：row-major 是 0,1,2；column-major 是 2,1,0
    const dimOrder = (D) => (order === "row" ? [...Array(D).keys()] : [...Array(D).keys()].reverse());
    const NAMES = ["i", "j", "k"];

    function build(m) {
      const { D, lo, hi, size, total, idx, w, alpha } = m;
      const ord = dimOrder(D);
      const fname = (order === "row" ? "rowMajor" : "colMajor") + D + "D";
      const code = CODE[fname];
      player.setCode(code);
      const lnSize = lnOf(code, "int n");
      const lnBefore = [];
      code.forEach((l, k) => { if (/before \+?=/.test(l)) lnBefore.push(k + 1); });
      const lnRet = lnOf(code, "return alpha");

      // 每個元素的 offset（記憶體中的順序）
      const cells = [];
      const rec = (d, cur) => {
        if (d === D) { cells.push(cur.slice()); return; }
        for (let v = lo[d]; v <= hi[d]; v++) { cur.push(v); rec(d + 1, cur); cur.pop(); }
      };
      rec(0, []);
      const offOf = (c) => ord.reduce((acc, d) => acc * size[d] + (c[d] - lo[d]), 0);
      const key = (c) => c.join("_");

      // ---- 版面 ----
      const cw = D === 2 ? 48 : 34, chh = D === 2 ? 36 : 28;
      const gx0 = 70, gy0 = 84;
      const pos = {};
      let gridBottom = 0, gridRight = 0;
      if (D === 2) {
        cells.forEach((c) => {
          const x = gx0 + (c[1] - lo[1]) * cw + cw / 2, y = gy0 + (c[0] - lo[0]) * chh + chh / 2;
          pos[key(c)] = { x, y };
        });
        gridBottom = gy0 + size[0] * chh; gridRight = gx0 + size[1] * cw;
      } else {
        const pw = size[2] * cw + 34;
        cells.forEach((c) => {
          const x = gx0 + (c[0] - lo[0]) * pw + (c[2] - lo[2]) * cw + cw / 2, y = gy0 + (c[1] - lo[1]) * chh + chh / 2;
          pos[key(c)] = { x, y };
        });
        gridBottom = gy0 + size[1] * chh; gridRight = gx0 + size[0] * pw;
      }
      const PER = 16, mcw = 42, mx0 = 52;
      const infoX = D === 2 ? Math.max(gridRight + 40, 400) : gx0 - 40;
      const infoY = D === 2 ? 96 : gridBottom + 34;
      const infoLines = 4;
      const memTop = Math.max(gridBottom + 40, infoY + infoLines * 26 + 10) + 24;
      const memRows = Math.ceil(total / PER);
      const height = memTop + memRows * 56 + 10;
      player.resize(760, height);

      const target = idx, tOff = offOf(target);
      // 每個 level 的計數
      const units = ord.map((d, t) => ord.slice(t + 1).reduce((a, dd) => a * size[dd], 1));
      const counts = ord.map((d) => target[d] - lo[d]);
      // 「前面的元素」依層分組：第 0 層（整列／整頁）、第 1 層……，是分組不是狀態，用分組色（CLAUDE.md 9.4）
      const levelTone = ["g1", "g2", "g3"];
      const unitName = D === 2
        ? (order === "row" ? ["整列", "個"] : ["整行", "個"])
        : (order === "row" ? ["整頁", "整列", "個"] : ["整片", "整行", "個"]);
      const levelOf = (c) => {        // 這個元素在 target 前面的哪一層，不在前面回傳 -1
        for (let t = 0; t < D; t++) {
          const d = ord[t];
          if (c[d] < target[d]) return t;
          if (c[d] > target[d]) return -1;
        }
        return -2;                    // 就是 target
      };
      const decl = "A" + lo.map((l, d) => `[${l}..${hi[d]}]`).join("");
      const tName = "A" + target.map((v) => `[${v}]`).join("");

      function frame(caption, line, shownLevel, info, done) {
        const nodes = [], labels = [];
        cells.forEach((c) => {
          const lv = levelOf(c);
          let state = "default", tone;
          if (lv === -2 && done) state = "found";
          else if (lv === -2 && shownLevel >= 0) state = "new";
          else if (lv >= 0 && lv <= shownLevel) tone = levelTone[lv];
          const off = offOf(c);
          const p = pos[key(c)];
          nodes.push({ id: "g" + key(c), shape: "box", x: p.x, y: p.y, w: cw - 4, h: chh - 4, label: String(off), state, tone });
          const mr = Math.floor(off / PER), mc = off % PER;
          const sub = off === tOff && done ? String(alpha + off * w) : mc === 0 ? String(alpha + off * w) : "";
          nodes.push({ id: "m" + off, shape: "box", x: mx0 + mc * mcw + mcw / 2, y: memTop + mr * 56 + 16, w: mcw - 4, h: 30, label: String(off), state, tone, sub });
        });
        // 表頭
        if (D === 2) {
          for (let v = lo[0]; v <= hi[0]; v++) labels.push({ id: "rh" + v, x: gx0 - 10, y: gy0 + (v - lo[0]) * chh + chh / 2, text: `i=${v}`, anchor: "end" });
          for (let v = lo[1]; v <= hi[1]; v++) labels.push({ id: "ch" + v, x: gx0 + (v - lo[1]) * cw + cw / 2, y: gy0 - 14, text: `j=${v}` });
        } else {
          const pw = size[2] * cw + 34;
          for (let v = lo[0]; v <= hi[0]; v++) labels.push({ id: "ph" + v, x: gx0 + (v - lo[0]) * pw + size[2] * cw / 2, y: gy0 - 34, text: `i = ${v}`, cls: "title" });
          for (let v = lo[1]; v <= hi[1]; v++) labels.push({ id: "rh" + v, x: gx0 - 8, y: gy0 + (v - lo[1]) * chh + chh / 2, text: `j=${v}`, anchor: "end" });
          for (let p = lo[0]; p <= hi[0]; p++)
            for (let v = lo[2]; v <= hi[2]; v++) labels.push({ id: `ch${p}_${v}`, x: gx0 + (p - lo[0]) * pw + (v - lo[2]) * cw + cw / 2, y: gy0 - 12, text: `${v}` });
          labels.push({ id: "kh", x: gx0 - 8, y: gy0 - 12, text: "k=", anchor: "end" });
        }
        labels.push({ id: "decl", x: 20, y: 22, text: `${decl}，w = ${w}，α = ${alpha}，${order === "row" ? "row-major" : "column-major"}，共 ${total} 個元素`, anchor: "start", cls: "title" });
        labels.push({ id: "mem", x: 20, y: memTop - 18, text: "記憶體（位址由低到高，格子裡是 offset，下方小字是位址）", anchor: "start", cls: "title" });
        info.forEach((t, k) => labels.push({ id: "info" + k, x: infoX, y: infoY + k * 26, text: t.text, anchor: "start", cls: t.cls || "" }));
        return { nodes, labels, caption, line };
      }

      const r = new Recorder();
      const fastest = NAMES[ord[D - 1]];
      r.push(frame(`${order === "row" ? "row-major：最右邊的下標" : "column-major：最左邊的下標"}（${fastest}）變得最快。格子裡的數字是它在記憶體中排第幾個（offset，從 0 算），上下兩區的數字一一對應。`, null, -1,
        [{ text: `找 ${tName} 的位址`, cls: "strong" }, { text: "位址 = α + (前面有幾個元素) × w" }]));
      const P = (v) => (v < 0 ? `(${v})` : String(v));
      const unitsTxt = ord.slice(1).map((d) => `n${d + 1} = ${hi[d]} − ${P(lo[d])} + 1 = ${size[d]}`);
      r.push(frame(`先算各維的大小（上界 − 下界 + 1）。${order === "row" ? "row-major 用不到第一維的上界" : "column-major 用不到最後一維的上界"}：它只決定陣列有多長，不影響前面有幾個元素。`, lnSize, -1,
        [{ text: `找 ${tName} 的位址`, cls: "strong" }, ...unitsTxt.map((t) => ({ text: t }))]));
      let acc = 0;
      const steps = [];
      for (let t = 0; t < D; t++) {
        const d = ord[t];
        const add = counts[t] * units[t];
        acc += add;
        const nm = NAMES[d];
        const expr = `${nm} − l${d + 1} = ${target[d]} − ${P(lo[d])} = ${counts[t]}`;
        const piece = t < D - 1 ? `${counts[t]} ${unitName[t]} × ${units[t]} = ${add}` : `${counts[t]} 個`;
        steps.push(t < D - 1 ? `${counts[t]}×${units[t]}` : `${counts[t]}`);
        const why = t < D - 1
          ? `${expr}：前面有 ${counts[t]} ${unitName[t]}，每${unitName[t].slice(1)}有 ${units[t]} 個元素，共 ${add} 個。`
          : `${expr}：同一${order === "row" ? "列" : "行"}裡前面還有 ${counts[t]} 個。`;
        r.push(frame((counts[t] === 0 ? `${expr}：前面沒有${t < D - 1 ? unitName[t] : "元素"}，這一項是 0。` : why) + ` 目前累計 ${acc} 個。`,
          lnBefore[t] || null, t,
          [{ text: `找 ${tName} 的位址`, cls: "strong" }, { text: `前面元素數 = ${steps.join(" + ")}` }, { text: `= ${acc}${t < D - 1 ? "（還沒算完）" : ""}` }, { text: piece }]));
      }
      const addr = alpha + tOff * w;
      r.push(frame(`前面共有 ${tOff} 個元素，每個佔 ${w} bytes：位址 = ${alpha} + ${tOff} × ${w} = <b>${addr}</b>。記憶體中第 ${tOff} 格（從 0 算）就是 ${esc(tName)}。`, lnRet, D - 1,
        [{ text: `找 ${tName} 的位址`, cls: "strong" }, { text: `前面元素數 = ${steps.join(" + ")} = ${tOff}` }, { text: `位址 = ${alpha} + ${tOff} × ${w}` }, { text: `= ${addr}`, cls: "strong" }], true));
      return r.frames;
    }

    function run(autoplay = true) {
      const m = readInput();
      if (m.err) {
        flash(m.el);
        player.load([{ caption: iconHTML("alert") + " " + esc(m.err) }], { autoplay: false });
        return;
      }
      player.load(build(m), { autoplay });
    }

    const m0 = readInput();
    const demo = build(m0);
    demo[0].caption = iconHTML("play") + " 按播放看示範：在 A[1..3][1..4] 裡找 A[3][2]。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* ==================================================================
     動畫二：aa-special 特殊矩陣壓縮
     ================================================================== */
  register("aa-special", function (root) {
    const player = new Player(root, {
      title: "Special Matrices 特殊矩陣壓縮成一維",
      width: 720, height: 520, wide: true, code: CODE.lowerRow,
      legend: [["g1", "前面的整列／整行"], ["g2", "同一列（行）前面的元素"], ["compare", "要查的格子"], ["found", "算出索引"], ["new", "剛排入"], ["ghost", "不存（固定是 0）"]],
    });
    const TYPES = ["lower", "upper", "tri", "sym"];
    const TNAME = { lower: "下三角", upper: "上三角", tri: "三對角", sym: "對稱（存下三角）" };
    let type = "lower", order = "row";
    const inN = ui.input(player, { value: "4", width: 44, placeholder: "n" });
    const inIJ = ui.input(player, { value: "4, 2", width: 70, placeholder: "i, j" });
    inN.title = "矩陣大小 n（2～8）";
    inIJ.title = "要查的格子 (i, j)，從 1 開始";
    ui.button(player, "查 (i, j)", () => run("query"));
    ui.button(player, "逐格排入", () => run("fill"));
    const btnType = ui.button(player, "類型：下三角", () => {
      type = TYPES[(TYPES.indexOf(type) + 1) % TYPES.length];
      btnType.textContent = "類型：" + TNAME[type].replace("（存下三角）", "");
      fixIJ();
      run("query");
    }, "ghost");
    const btnOrder = ui.button(player, "以列為主", () => {
      order = order === "row" ? "col" : "row";
      btnOrder.textContent = order === "row" ? "以列為主" : "以行為主";
      run("query");
    }, "ghost");
    ui.button(player, "例：三對角 (3, 4)", () => {
      type = "tri"; btnType.textContent = "類型：三對角"; inN.value = "5"; inIJ.value = "3, 4"; run("query");
    }, "ghost");

    const FORMULA = {
      "lower-row": "k = i(i−1)/2 + (j−1)",
      "lower-col": "k = (j−1)n − (j−1)(j−2)/2 + (i−j)",
      "upper-row": "k = (i−1)n − (i−1)(i−2)/2 + (j−i)",
      "upper-col": "k = j(j−1)/2 + (i−1)",
      "tri-row": "k = 2i + j − 3",
      "tri-col": "k = i + 2j − 3",
    };
    const base = () => (type === "sym" ? "lower" : type);
    const stored = (n, i, j) => triK(base(), order, n, i, j) >= 0;
    const countOf = (n) => (base() === "tri" ? 3 * n - 2 : n * (n + 1) / 2);
    function codeFor() {
      const fn = { "lower-row": "lowerRow", "lower-col": "lowerCol", "upper-row": "upperRow", "upper-col": "upperCol", "tri-row": "triRow", "tri-col": "triCol" }[base() + "-" + order];
      if (type === "sym" && order === "row") return CODE.symGet_lowerRow;
      return CODE[fn];
    }

    function flash(el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
    // 換類型時，若目前的 (i, j) 在新類型中不存，換成一個有存的格子，示範才看得到計算過程
    function fixIJ() {
      const m = readInput();
      if (m.err || type === "sym" || stored(m.n, m.i, m.j)) return;
      if (stored(m.n, m.j, m.i)) { inIJ.value = `${m.j}, ${m.i}`; return; }
      const i = Math.min(m.n, 3);
      inIJ.value = `${i}, ${Math.min(m.n, i + 1)}`;
    }
    function readInput() {
      const n = ui.int(inN, { min: 2, max: 8 });
      if (n === null) return { err: "n 請輸入 2～8 的整數", el: inN };
      const p = inIJ.value.split(/[,，\s]+/).filter((x) => x !== "");
      if (p.length !== 2 || !p.every((x) => /^\d+$/.test(x))) return { err: "(i, j) 請輸入兩個正整數，用逗號分開，例如 4, 2", el: inIJ };
      const i = +p[0], j = +p[1];
      if (i < 1 || j < 1 || i > n || j > n) return { err: `i、j 要在 1～${n} 之間（下標從 1 開始）`, el: inIJ };
      return { n, i, j };
    }

    function layout(n) {
      const cw = 36, gx0 = 56, gy0 = 70;
      const cnt = countOf(n), PER = 18, mcw = 36;
      const memTop = Math.max(gy0 + n * cw + 50, 330);
      const height = memTop + Math.ceil(cnt / PER) * 66 + 10;
      return { cw, gx0, gy0, cnt, PER, mcw, memTop, height };
    }

    function makeFrame(n, L, st, caption, line, info, filled) {
      const nodes = [], labels = [], tn = st.tone || {};   // tone：前面的整列／同列前面兩組（分組色，CLAUDE.md 9.4）
      const ij = {};
      for (let i = 1; i <= n; i++)
        for (let j = 1; j <= n; j++) {
          const k = triK(base(), order, n, i, j);
          const x = L.gx0 + (j - 1) * L.cw + L.cw / 2, y = L.gy0 + (i - 1) * L.cw + L.cw / 2;
          if (k < 0) {
            const mirror = type === "sym";
            nodes.push({ id: `g${i}-${j}`, shape: "box", x, y, w: L.cw - 4, h: L.cw - 4, label: mirror ? "" : "0", state: st.grid[`${i}-${j}`] || (mirror ? "muted" : "ghost") });
            continue;
          }
          ij[k] = [i, j];
          const show = filled === undefined || k < filled;
          nodes.push({ id: `g${i}-${j}`, shape: "box", x, y, w: L.cw - 4, h: L.cw - 4, label: show ? String(k) : "", state: st.grid[`${i}-${j}`] || "default", tone: tn[`${i}-${j}`] });
        }
      for (let k = 0; k < L.cnt; k++) {
        if (filled !== undefined && k >= filled) continue;
        const [i, j] = ij[k];
        nodes.push({ id: "m" + k, shape: "box", x: 30 + (k % L.PER) * L.mcw + L.mcw / 2, y: L.memTop + Math.floor(k / L.PER) * 66 + 16, w: L.mcw - 3, h: 32, label: `${i},${j}`, sub: `[${k}]`, state: st.grid[`${i}-${j}`] || (filled !== undefined && k === filled - 1 ? "new" : "default"), tone: tn[`${i}-${j}`] });
      }
      for (let v = 1; v <= n; v++) {
        labels.push({ id: "rh" + v, x: L.gx0 - 10, y: L.gy0 + (v - 1) * L.cw + L.cw / 2, text: `${v}`, anchor: "end" });
        labels.push({ id: "ch" + v, x: L.gx0 + (v - 1) * L.cw + L.cw / 2, y: L.gy0 - 12, text: `${v}` });
      }
      labels.push({ id: "ihead", x: L.gx0 - 10, y: L.gy0 - 12, text: "i\\j", anchor: "end" });
      labels.push({ id: "decl", x: 20, y: 24, text: `${n} × ${n} ${TNAME[type]}，${order === "row" ? "以列為主" : "以行為主"}，存 ${L.cnt} 個（原本 n² = ${n * n}）`, anchor: "start", cls: "title" });
      labels.push({ id: "mem", x: 20, y: L.memTop - 20, text: "一維陣列 b[]：格子是原本的 (i, j)，下方是索引 k", anchor: "start", cls: "title" });
      const X = Math.max(L.gx0 + n * L.cw + 40, 380);
      [{ text: FORMULA[base() + "-" + order] }, ...info].forEach((t, k) => labels.push({ id: "info" + k, x: X, y: 92 + k * 28, text: t.text, anchor: "start", cls: t.cls || "" }));
      return { nodes, labels, caption, line };
    }

    function fillFrames(n) {
      const L = layout(n);
      player.resize(720, L.height);
      const code = codeFor();
      player.setCode(code);
      const lnRet = lnOf(code, "return");
      const r = new Recorder();
      r.push(makeFrame(n, L, { grid: {} }, `把要存的 ${L.cnt} 格${order === "row" ? "一列一列、每列由左到右" : "一行一行、每行由上到下"}排進 b[]。灰色虛線格固定是 0${type === "sym" ? "（對稱矩陣的上三角和下三角重複，也不必存）" : ""}，不佔空間。`, null, [], 0));
      for (let k = 1; k <= L.cnt; k++) {
        let ii = 0, jj = 0;
        for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) if (triK(base(), order, n, i, j) === k - 1) { ii = i; jj = j; }
        r.push(makeFrame(n, L, { grid: { [`${ii}-${jj}`]: "new" } }, `(${ii}, ${jj}) 放進 b[${k - 1}]：它前面已經排了 ${k - 1} 個，所以索引就是 ${k - 1}。`, lnRet, [{ text: `(${ii}, ${jj}) → k = ${k - 1}`, cls: "strong" }], k));
      }
      r.push(makeFrame(n, L, { grid: {} }, `排完了，共 ${L.cnt} 格。${base() === "tri" ? "三對角：第 1 列與第 n 列各 2 個、中間每列 3 個，2 + 3(n − 2) + 2 = 3n − 2。" : "三角矩陣：1 + 2 + … + n = n(n + 1)/2，約是原本的一半。"}`, null, [{ text: `共 ${L.cnt} 格`, cls: "strong" }]));
      return r.frames;
    }

    function queryFrames(n, qi, qj) {
      const L = layout(n);
      player.resize(720, L.height);
      const code = codeFor();
      player.setCode(code);
      const lnBefore = lnOf(code, "int before") || lnOf(code, "return");
      const lnRet = lnOf(code, "return before") || lnOf(code, "return");
      const lnSwap = lnOf(code, "if (i < j)");
      const r = new Recorder();
      const fk = FORMULA[base() + "-" + order];
      r.push(makeFrame(n, L, { grid: {} }, `查 (${qi}, ${qj}) 存在 b[] 的哪一格。思路永遠一樣：<b>k = 它前面存了幾個元素</b>。`, null, [{ text: `查 (${qi}, ${qj})`, cls: "strong" }]));
      let i = qi, j = qj;
      if (!stored(n, i, j)) {
        if (type === "sym") {
          r.push(makeFrame(n, L, { grid: { [`${i}-${j}`]: "compare", [`${j}-${i}`]: "active" } }, `(${i}, ${j}) 在上三角，沒有存。對稱矩陣 a(i, j) = a(j, i)，所以改查 (${j}, ${i})。`, lnSwap || null, [{ text: `查 (${qi}, ${qj}) → 改查 (${qj}, ${qi})`, cls: "strong" }]));
          [i, j] = [j, i];
        } else {
          r.push(makeFrame(n, L, { grid: { [`${i}-${j}`]: "removed" } }, `(${i}, ${j}) ${base() === "tri" ? `|i − j| = ${Math.abs(i - j)} > 1，在帶狀外` : base() === "lower" ? "i < j，在上三角" : "i > j，在下三角"}，這一格一定是 0，沒有存進 b[]，不必算索引。`, null, [{ text: `(${i}, ${j}) 的值 = 0`, cls: "strong" }]));
          return r.frames;
        }
      }
      // 前面的整列（整行）與同列前面的元素
      const before = [], inLine = [];
      for (let a = 1; a <= n; a++)
        for (let b = 1; b <= n; b++) {
          if (!stored(n, a, b)) continue;
          const major = order === "row" ? a : b, minor = order === "row" ? b : a;
          const tMajor = order === "row" ? i : j, tMinor = order === "row" ? j : i;
          if (major < tMajor) before.push(`${a}-${b}`);
          else if (major === tMajor && minor < tMinor) inLine.push(`${a}-${b}`);
        }
      const line = order === "row" ? "列" : "行";
      const tMajor = order === "row" ? i : j;
      const sumTxt = (() => {
        const per = [];
        for (let v = 1; v < tMajor; v++) {
          let c = 0;
          for (let w = 1; w <= n; w++) if (order === "row" ? stored(n, v, w) : stored(n, w, v)) c++;
          per.push(c);
        }
        return per.length ? per.join(" + ") + " = " + before.length : "0";
      })();
      const t1 = {}; before.forEach((k) => (t1[k] = "g1"));
      const g1 = { [`${i}-${j}`]: "compare" };
      r.push(makeFrame(n, L, { grid: g1, tone: t1 }, tMajor === 1 ? `(${i}, ${j}) 在第 1 ${line}，前面沒有整${line}。` : `第 1 ～ ${tMajor - 1} ${line}都排在它前面，每${line}存的個數是 ${sumTxt.split(" = ")[0]}，共 ${before.length} 個。`, lnBefore, [{ text: `前面整${line}：${sumTxt}`, cls: "" }]));
      const t2 = Object.assign({}, t1); inLine.forEach((k) => (t2[k] = "g2"));
      const g2 = g1;
      r.push(makeFrame(n, L, { grid: g2, tone: t2 }, inLine.length ? `同一${line}裡，(${i}, ${j}) 前面還存了 ${inLine.length} 個（圖例「同一列（行）前面」的顏色）。` : `(${i}, ${j}) 是這一${line}第一個存的元素，同${line}前面沒有別的。`, lnRet, [{ text: `前面整${line}：${sumTxt}`, cls: "" }, { text: `同${line}前面：${inLine.length} 個` }]));
      const k = before.length + inLine.length;
      const g3 = { [`${i}-${j}`]: "found" };
      const sub = substitute(n, i, j);
      r.push(makeFrame(n, L, { grid: g3, tone: t2 }, `k = ${before.length} + ${inLine.length} = <b>${k}</b>，和公式 ${esc(fk)} 代入的結果一樣：${esc(sub)}。位址就是 α + ${k}·w。`, lnRet, [{ text: `前面整${line}：${sumTxt}` }, { text: `同${line}前面：${inLine.length} 個` }, { text: sub, cls: "strong" }]));
      return r.frames;
    }

    function substitute(n, i, j) {
      const key = base() + "-" + order;
      const k = triK(base(), order, n, i, j);
      switch (key) {
        case "lower-row": return `${i}·${i - 1}/2 + ${j - 1} = ${k}`;
        case "lower-col": return `${j - 1}·${n} − ${j - 1}·${j - 2}/2 + ${i - j} = ${k}`;
        case "upper-row": return `${i - 1}·${n} − ${i - 1}·${i - 2}/2 + ${j - i} = ${k}`;
        case "upper-col": return `${j}·${j - 1}/2 + ${i - 1} = ${k}`;
        case "tri-row": return `2·${i} + ${j} − 3 = ${k}`;
        default: return `${i} + 2·${j} − 3 = ${k}`;
      }
    }

    function run(mode, autoplay = true) {
      const m = readInput();
      if (m.err) {
        flash(m.el);
        player.load([{ caption: iconHTML("alert") + " " + esc(m.err) }], { autoplay: false });
        return;
      }
      player.load(mode === "fill" ? fillFrames(m.n) : queryFrames(m.n, m.i, m.j), { autoplay });
    }

    const m0 = readInput();
    const demo = queryFrames(m0.n, m0.i, m0.j);
    demo[0].caption = iconHTML("play") + " 按播放看示範：4 × 4 下三角以列為主，查 (4, 2)。也可以按「逐格排入」看每一格怎麼編號。";
    player.load(demo, { autoplay: false });
  });
})();
