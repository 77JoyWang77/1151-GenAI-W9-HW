/* =====================================================================
   Sparse Matrices and Polynomials（稀疏矩陣與多項式）主題的圖與動畫
   - sm-transpose : 稀疏矩陣轉置（快速轉置 rowTerms／startingPos；可切換簡單轉置比較掃描次數）
   - sm-poly-add  : 多項式加法（只存非零項，兩個指標合併）
   靜態圖：sm-poly-reps、sm-triple、sm-fast-pos、sm-orthogonal、sm-csr
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, figure, esc, iconHTML } = window.DSViz;

  // 程式碼由 code/data-structures/sparse-matrix.c 抽出（.work/build_js.py 產生，不要手改）
  const CODE = {
    padd: [
      "/* d = a + b，回傳 d 的項數；a 有 na 項、b 有 nb 項 */",
      "int padd(const Term a[], int na, const Term b[], int nb, Term d[]) {",
      "  int i = 0, j = 0, k = 0;",
      "  while (i < na && j < nb) {",
      "    if (a[i].expon > b[j].expon) {           /* a 的次方大：搬 a[i] */",
      "      d[k++] = a[i++];",
      "    } else if (a[i].expon < b[j].expon) {    /* b 的次方大：搬 b[j] */",
      "      d[k++] = b[j++];",
      "    } else {                                 /* 次方相同：係數相加 */",
      "      int sum = a[i].coef + b[j].coef;",
      "      if (sum != 0) {                        /* 相消成 0 就不存 */",
      "        d[k].coef = sum;",
      "        d[k].expon = a[i].expon;",
      "        k++;",
      "      }",
      "      i++;",
      "      j++;",
      "    }",
      "  }",
      "  while (i < na) d[k++] = a[i++];            /* 其中一邊用完，另一邊直接接上 */",
      "  while (j < nb) d[k++] = b[j++];",
      "  return k;",
      "}",
    ],
    transpose: [
      "/* 簡單轉置：對每一行 c 掃一遍所有非零元素，O(cols · terms) */",
      "void transpose(const Triple a[], Triple b[]) {",
      "  int n = a[0].value;",
      "  b[0].row = a[0].col;                       /* 列數、行數對調 */",
      "  b[0].col = a[0].row;",
      "  b[0].value = n;",
      "  if (n > 0) {",
      "    int k = 1;                               /* b 的下一個空位 */",
      "    for (int c = 0; c < a[0].col; c++)       /* 依 a 的行號 c 由小到大 */",
      "      for (int i = 1; i <= n; i++)",
      "        if (a[i].col == c) {                 /* 找到第 c 行的元素 */",
      "          b[k].row = c;",
      "          b[k].col = a[i].row;",
      "          b[k].value = a[i].value;",
      "          k++;",
      "        }",
      "  }",
      "}",
    ],
    fastTranspose: [
      "/* 快速轉置：先數每一行有幾個，再算每一行在 b 的起點，O(cols + terms) */",
      "void fastTranspose(const Triple a[], Triple b[]) {",
      "  int rowTerms[MAX_DIM], startingPos[MAX_DIM];",
      "  int numCols = a[0].col, n = a[0].value;",
      "  b[0].row = numCols;",
      "  b[0].col = a[0].row;",
      "  b[0].value = n;",
      "  if (n > 0) {",
      "    for (int c = 0; c < numCols; c++) rowTerms[c] = 0;",
      "    for (int i = 1; i <= n; i++) rowTerms[a[i].col]++;   /* a 第 c 行有幾個 = b 第 c 列有幾個 */",
      "    startingPos[0] = 1;                                  /* b[0] 是資訊列，從 1 開始放 */",
      "    for (int c = 1; c < numCols; c++)",
      "      startingPos[c] = startingPos[c - 1] + rowTerms[c - 1];",
      "    for (int i = 1; i <= n; i++) {",
      "      int j = startingPos[a[i].col]++;                   /* 放進該列目前的空位，空位往後移 */",
      "      b[j].row = a[i].col;",
      "      b[j].col = a[i].row;",
      "      b[j].value = a[i].value;",
      "    }",
      "  }",
      "}",
    ],
  };
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lnEq = (code) => (s) => code.findIndex((l) => l.trim() === s) + 1;   // 整行完全相同（避免 i++; 撞到 a[i++];）

  /* ---------------- 共用：格子與三元組表 ---------------- */
  const EX_MATRIX = [
    [0, 0, 7, 0, 0, -2],
    [4, 0, 0, 0, 0, 0],
    [0, 0, 0, 9, 0, 0],
    [0, 5, 0, 0, 0, 3],
    [0, 0, -6, 8, 0, 0],
  ];
  function toTriples(mat) {
    const t = [];
    mat.forEach((row, r) => row.forEach((v, c) => { if (v !== 0) t.push({ row: r, col: c, value: v }); }));
    return t;
  }
  const tone = (k) => "g" + ((k % 6) + 1);

  /* ==================================================================
     靜態圖
     ================================================================== */
  figure("sm-poly-reps", () => {
    const nodes = [], labels = [];
    const coef = [6, -2, 0, 0, 3, 0, 0, 5];             // A(x) = 5x^7 + 3x^4 − 2x + 6
    const x0 = 120, cw = 52;
    labels.push({ id: "h1", x: 20, y: 28, text: "(a) 依次方存係數：coef[i] 是 x^i 的係數", anchor: "start", cls: "title" });
    coef.forEach((v, i) => {
      nodes.push({ id: "d" + i, shape: "box", x: x0 + i * cw, y: 78, w: cw - 6, h: 36, label: String(v), state: v === 0 ? "muted" : "default" });
      labels.push({ id: "di" + i, x: x0 + i * cw, y: 50, text: "[" + i + "]" });
    });
    labels.push({ id: "dl", x: 20, y: 78, text: "coef", anchor: "start", cls: "strong" });
    labels.push({ id: "dn", x: x0 + 8 * cw - 10, y: 78, text: "← 4 格是 0", anchor: "start" });

    labels.push({ id: "h2", x: 20, y: 140, text: "(b) 只存非零項 <coef, expon>，次方由大到小", anchor: "start", cls: "title" });
    const terms = [[5, 7], [3, 4], [-2, 1], [6, 0]];
    terms.forEach(([c, e], i) => {
      nodes.push({ id: "t" + i, shape: "box", x: x0 + 20 + i * 86, y: 190, w: 78, h: 36, label: c + ", " + e, state: "found" });
      labels.push({ id: "ti" + i, x: x0 + 20 + i * 86, y: 162, text: "[" + i + "]" });
    });
    labels.push({ id: "tl", x: 20, y: 190, text: "terms", anchor: "start", cls: "strong" });
    labels.push({ id: "tn", x: 330, y: 248, text: "A(x) = 5x⁷ + 3x⁴ − 2x + 6：(a) 8 格，(b) 4 項 = 8 個整數，一樣多", cls: "strong" });
    labels.push({ id: "tm", x: 330, y: 276, text: "換成 x¹⁰⁰⁰ + 1：(a) 要 1001 格，(b) 只要 2 項 = 4 個整數", cls: "strong" });
    return { width: 660, height: 296, nodes, labels };
  });

  function gridNodes(prefix, mat, x0, y0, cw, chh, stateOf) {
    const nodes = [], labels = [];
    mat.forEach((row, r) => row.forEach((v, c) => {
      const st = stateOf ? stateOf(r, c, v) : (v === 0 ? "muted" : "default");
      nodes.push({ id: `${prefix}${r}-${c}`, shape: "box", x: x0 + c * cw + cw / 2, y: y0 + r * chh + chh / 2, w: cw - 4, h: chh - 4, label: v === 0 ? "0" : String(v), state: st });
    }));
    mat.forEach((_, r) => labels.push({ id: `${prefix}rl${r}`, x: x0 - 12, y: y0 + r * chh + chh / 2, text: String(r) }));
    (mat[0] || []).forEach((_, c) => labels.push({ id: `${prefix}cl${c}`, x: x0 + c * cw + cw / 2, y: y0 - 12, text: String(c) }));
    return { nodes, labels };
  }

  // 三元組表：第 0 列是資訊列；rows = [{row, col, value, state, tone}]
  function tripleTable(prefix, x0, y0, rows, rh, opt) {
    opt = opt || {};
    const nodes = [], labels = [];
    const cx = [x0, x0 + 44, x0 + 88];
    ["row", "col", "value"].forEach((h, k) => labels.push({ id: `${prefix}h${k}`, x: cx[k], y: y0 - 20, text: h }));
    rows.forEach((r, i) => {
      const y = y0 + i * rh;
      labels.push({ id: `${prefix}i${i}`, x: x0 - 34, y, text: `[${i}]` });
      [r.row, r.col, r.value].forEach((v, k) => {
        nodes.push({ id: `${prefix}${i}-${k}`, shape: "box", x: cx[k], y, w: 40, h: rh - 4, label: v == null ? "" : String(v), state: r.state || "default", tone: r.tone });
      });
    });
    return { nodes, labels };
  }

  figure("sm-triple", () => {
    const nodes = [], labels = [];
    const g = gridNodes("m", EX_MATRIX, 60, 70, 44, 36);
    nodes.push(...g.nodes); labels.push(...g.labels);
    labels.push({ id: "t1", x: 192, y: 26, text: "A：5 × 6，只有 8 個非零", cls: "title" });
    const t = toTriples(EX_MATRIX);
    const rows = [{ row: 5, col: 6, value: t.length, state: "active" }].concat(t.map((x) => Object.assign({ state: "found" }, x)));
    const tt = tripleTable("a", 430, 70, rows, 26);
    nodes.push(...tt.nodes); labels.push(...tt.labels);
    labels.push({ id: "t2", x: 474, y: 26, text: "a[ ]：三元組（row-major）", cls: "title" });
    labels.push({ id: "n0", x: 536, y: 70, text: "← 列數、行數、非零個數", anchor: "start" });
    labels.push({ id: "n1", x: 536, y: 109, text: "← 同一列依行號排", anchor: "start" });
    labels.push({ id: "n2", x: 536, y: 252, text: "← 列號不遞減", anchor: "start" });
    labels.push({ id: "s1", x: 192, y: 290, text: "二維陣列 30 格；三元組 9 列 × 3 = 27 格", cls: "strong" });
    return { width: 700, height: 312, nodes, labels };
  });

  figure("sm-fast-pos", () => {
    const nodes = [], labels = [];
    const t = toTriples(EX_MATRIX), n = 6;
    const cnt = Array(n).fill(0); t.forEach((x) => cnt[x.col]++);
    const pos = [1]; for (let c = 1; c < n; c++) pos[c] = pos[c - 1] + cnt[c - 1];
    const x0 = 180, cw = 52;
    const grp = []; let g = 0;                           // 只替有元素的行編組，空的行不上色
    for (let c = 0; c < n; c++) grp[c] = cnt[c] ? tone(g++) : undefined;
    for (let c = 0; c < n; c++) {
      labels.push({ id: "c" + c, x: x0 + c * cw, y: 36, text: "c = " + c });
      nodes.push({ id: "rt" + c, shape: "box", x: x0 + c * cw, y: 68, w: cw - 6, h: 32, label: String(cnt[c]), tone: grp[c], state: cnt[c] ? "default" : "muted" });
      nodes.push({ id: "sp" + c, shape: "box", x: x0 + c * cw, y: 124, w: cw - 6, h: 32, label: String(pos[c]), tone: grp[c], state: cnt[c] ? "default" : "muted" });
    }
    labels.push({ id: "l1", x: 20, y: 68, text: "rowTerms", anchor: "start", cls: "strong" });
    labels.push({ id: "l2", x: 20, y: 124, text: "startingPos", anchor: "start", cls: "strong" });
    labels.push({ id: "f1", x: 20, y: 172, text: "startingPos[c] = startingPos[c − 1] + rowTerms[c − 1]", anchor: "start" });
    labels.push({ id: "f2", x: 20, y: 198, text: "第 4 行沒有元素：起點 7 和第 5 行相同，不佔位置", anchor: "start" });
    const b = t.map((x) => ({ row: x.col, col: x.row, value: x.value })).sort((p, q) => p.row - q.row || p.col - q.col);
    const rows = [{ row: 6, col: 5, value: t.length, state: "active" }].concat(b.map((x) => Object.assign({ tone: grp[x.row] }, x)));
    const tt = tripleTable("b", 540, 68, rows, 26);
    nodes.push(...tt.nodes); labels.push(...tt.labels);
    labels.push({ id: "bt", x: 584, y: 22, text: "b[ ]：轉置結果", cls: "title" });
    labels.push({ id: "n1", x: 300, y: 250, text: "同一種底色 = 同一組：A 的第 c 行 → b 的第 c 列", cls: "strong" });
    labels.push({ id: "n2", x: 300, y: 278, text: "每一組從 startingPos[c] 開始連續存放", cls: "strong" });
    return { width: 700, height: 300, nodes, labels };
  });

  figure("sm-orthogonal", () => {
    const nodes = [], labels = [], edges = [];
    const NZ = [[0, 0, 2], [0, 3, 5], [1, 1, -1], [2, 0, 4], [2, 3, 7]];
    const X = (c) => 190 + c * 120, Y = (r) => 120 + r * 76;
    for (let c = 0; c < 4; c++) nodes.push({ id: "C" + c, shape: "box", x: X(c), y: 46, w: 64, h: 32, label: "C" + c, state: "active" });
    for (let r = 0; r < 3; r++) nodes.push({ id: "R" + r, shape: "box", x: 62, y: Y(r), w: 64, h: 32, label: "R" + r, state: "active" });
    NZ.forEach(([r, c, v]) => nodes.push({ id: `n${r}${c}`, shape: "box", x: X(c), y: Y(r), w: 84, h: 36, label: `${r},${c}: ${v}`, state: "found" }));
    for (let r = 0; r < 3; r++) {
      const row = NZ.filter((z) => z[0] === r);
      let prev = "R" + r;
      row.forEach(([rr, c]) => { edges.push({ from: prev, to: `n${rr}${c}`, directed: true, tone: "g1" }); prev = `n${rr}${c}`; });
    }
    for (let c = 0; c < 4; c++) {
      const col = NZ.filter((z) => z[1] === c);
      let prev = "C" + c;
      col.forEach(([r, cc]) => { edges.push({ from: prev, to: `n${r}${cc}`, directed: true, tone: "g2" }); prev = `n${r}${cc}`; });
    }
    labels.push({ id: "l1", x: 20, y: 330, text: "第 1 組（黃）：right 指標，串起同一列", anchor: "start", cls: "strong" });
    labels.push({ id: "l2", x: 20, y: 356, text: "第 2 組（粉紅）：down 指標，串起同一行", anchor: "start", cls: "strong" });
    labels.push({ id: "l3", x: 640, y: 343, text: "每串最後一個再指回自己的 header（環狀，圖中省略）", anchor: "end" });
    return { width: 660, height: 376, nodes, edges, labels };
  });

  figure("sm-csr", () => {
    const nodes = [], labels = [];
    const t = toTriples(EX_MATRIX), m = 5;
    const rp = Array(m + 1).fill(0); t.forEach((x) => rp[x.row + 1]++);
    for (let r = 0; r < m; r++) rp[r + 1] += rp[r];
    const x0 = 150, cw = 52;
    labels.push({ id: "h", x: 20, y: 24, text: "同一個 5 × 6 矩陣的 CSR：同一種底色 = 同一列", anchor: "start", cls: "title" });
    t.forEach((x, i) => {
      labels.push({ id: "i" + i, x: x0 + i * cw, y: 58, text: "[" + i + "]" });
      nodes.push({ id: "ci" + i, shape: "box", x: x0 + i * cw, y: 88, w: cw - 6, h: 32, label: String(x.col), tone: tone(x.row) });
      nodes.push({ id: "v" + i, shape: "box", x: x0 + i * cw, y: 130, w: cw - 6, h: 32, label: String(x.value), tone: tone(x.row) });
    });
    labels.push({ id: "l1", x: 20, y: 88, text: "colIdx", anchor: "start", cls: "strong" });
    labels.push({ id: "l2", x: 20, y: 130, text: "val", anchor: "start", cls: "strong" });
    rp.forEach((v, r) => {
      labels.push({ id: "ri" + r, x: x0 + r * cw, y: 180, text: "[" + r + "]" });
      nodes.push({ id: "rp" + r, shape: "box", x: x0 + r * cw, y: 210, w: cw - 6, h: 32, label: String(v), tone: r < m && rp[r + 1] > v ? tone(r) : undefined, state: r < m && rp[r + 1] > v ? "default" : "muted" });
    });
    labels.push({ id: "l3", x: 20, y: 210, text: "rowPtr", anchor: "start", cls: "strong" });
    labels.push({ id: "n1", x: 20, y: 256, text: "第 r 列的元素在 colIdx／val 的 [rowPtr[r], rowPtr[r+1]) 區間；第 3 列：[4, 6) → (3,1) = 5、(3,5) = 3", anchor: "start" });
    labels.push({ id: "n2", x: 20, y: 282, text: "rowPtr[5] = 8 是非零總數；最後一格灰色只當結尾", anchor: "start" });
    return { width: 640, height: 300, nodes, labels };
  });

  /* ==================================================================
     動畫 1：稀疏矩陣轉置
     ================================================================== */
  register("sm-transpose", function (root) {
    const W = 880, H = 400;
    const player = new Player(root, {
      title: "Sparse Matrix Transpose 稀疏矩陣轉置",
      width: W, height: H, wide: true,
      code: CODE.fastTranspose,
      legend: [["compare", "正在檢查"], ["visited", "已數過"], ["active", "正在處理"], ["new", "剛放進 b"], ["found", "已完成"], ["muted", "0"]],
    });
    const MX = 50, MY = 70, MCW = 30, MCH = 26;            // 原矩陣
    const AX = 290, AY = 70, RH = 24;                       // 三元組 a
    const PX = 470, PCW = 38;                               // rowTerms / startingPos
    const TX = 480, TY = 232, TCW = 30, TCH = 22;           // 轉置後的矩陣
    const BX = 760;                                         // 三元組 b

    let mat = EX_MATRIX.map((r) => r.slice());
    let mode = "fast";

    function build(m) {
      const rows = m.length, cols = m[0].length, t = toTriples(m);
      const S = {
        rows, cols, t,
        aState: t.map(() => "default"),
        bRows: t.map(() => null), bState: t.map(() => "ghost"), bHead: false,
        rt: null, rtState: Array(cols).fill("default"),
        sp: null, spState: Array(cols).fill("default"),
        cellState: {}, tState: {},
        scans: 0,
      };
      return S;
    }

    function frame(S, caption, line) {
      const nodes = [], labels = [];
      const { rows, cols, t } = S;
      // 原矩陣
      const g = gridNodes("m", mat, MX, MY, MCW, MCH, (r, c, v) => S.cellState[r + "-" + c] || (v === 0 ? "muted" : "default"));
      nodes.push(...g.nodes); labels.push(...g.labels);
      labels.push({ id: "mt", x: MX + (cols * MCW) / 2, y: 30, text: `A：${rows} × ${cols}`, cls: "title" });
      // 三元組 a
      const aRows = [{ row: rows, col: cols, value: t.length, state: "active" }].concat(t.map((x, i) => Object.assign({ state: S.aState[i] }, x)));
      const ta = tripleTable("a", AX, AY, aRows, RH);
      nodes.push(...ta.nodes); labels.push(...ta.labels);
      labels.push({ id: "at", x: AX + 44, y: 30, text: "a[ ]", cls: "title" });
      // 三元組 b
      const bRows = [S.bHead ? { row: cols, col: rows, value: t.length, state: "active" } : { state: "ghost" }]
        .concat(t.map((_, i) => Object.assign({ state: S.bState[i] }, S.bRows[i] || {})));
      const tb = tripleTable("b", BX, AY, bRows, RH);
      nodes.push(...tb.nodes); labels.push(...tb.labels);
      labels.push({ id: "bt", x: BX + 44, y: 30, text: "b[ ]：轉置結果", cls: "title" });
      // rowTerms / startingPos（快速轉置）或掃描次數（簡單轉置）
      if (mode === "fast") {
        for (let c = 0; c < cols; c++) {
          const x = PX + c * PCW;
          labels.push({ id: "pc" + c, x, y: 48, text: "c=" + c });
          nodes.push({ id: "rt" + c, shape: "box", x, y: 76, w: PCW - 6, h: 28, label: S.rt ? String(S.rt[c]) : "", state: S.rt ? S.rtState[c] : "ghost" });
          nodes.push({ id: "sp" + c, shape: "box", x, y: 150, w: PCW - 6, h: 28, label: S.sp && S.sp[c] != null ? String(S.sp[c]) : "", state: S.sp && S.sp[c] != null ? S.spState[c] : "ghost" });
        }
        labels.push({ id: "pl1", x: PX - 22, y: 106, text: "rowTerms[c]：A 第 c 行有幾個", anchor: "start" });
        labels.push({ id: "pl2", x: PX - 22, y: 180, text: "startingPos[c]：b 第 c 列的下一個空位", anchor: "start" });
      } else {
        labels.push({ id: "sc1", x: PX - 22, y: 76, text: `掃描 a[1..t] 的次數：${S.scans}`, anchor: "start", cls: "strong" });
        labels.push({ id: "sc2", x: PX - 22, y: 106, text: `每個 c 都把 a[1..${t.length}] 掃一遍`, anchor: "start" });
      }
      // 轉置後的矩陣
      const T = [];
      for (let c = 0; c < cols; c++) { T.push([]); for (let r = 0; r < rows; r++) T[c].push(S.tState[c + "-" + r] ? mat[r][c] : 0); }
      const gt = gridNodes("t", T, TX, TY, TCW, TCH, (r, c, v) => S.tState[r + "-" + c] || (v === 0 ? "muted" : "default"));
      nodes.push(...gt.nodes); labels.push(...gt.labels);
      labels.push({ id: "tt", x: TX - 30, y: TY - 30, text: `Aᵀ：${cols} × ${rows}`, anchor: "start", cls: "title" });
      return { nodes, labels, caption, line };
    }

    function fast() {
      const ln = lnOf(CODE.fastTranspose);
      const r = new Recorder();
      const S = build(mat), { t, cols, rows } = S, n = t.length;
      S.bHead = true;
      r.push(frame(S, `b[0] = (${cols}, ${rows}, ${n})：列數、行數對調，非零個數 ${n} 不變。`, [ln("b[0].row = numCols"), ln("b[0].col = a[0].row"), ln("b[0].value = n")]));
      if (n === 0) {
        r.push(frame(S, "沒有非零元素（t = 0），if (n > 0) 不成立，b 只有資訊列，直接結束。", ln("if (n > 0)")));
        return r.frames;
      }
      S.rt = Array(cols).fill(0);
      r.push(frame(S, `rowTerms[0..${cols - 1}] 先全部設成 0，接著掃一遍 a，數每一行有幾個非零。`, ln("rowTerms[c] = 0")));
      t.forEach((x, i) => {
        S.aState = S.aState.map((s, k) => (k < i ? "visited" : "default"));
        S.aState[i] = "compare";
        S.cellState = {};
        t.forEach((y, k) => { if (k < i) S.cellState[y.row + "-" + y.col] = "visited"; });
        S.cellState[x.row + "-" + x.col] = "compare";
        S.rtState = Array(cols).fill("default");
        S.rt[x.col]++;
        S.rtState[x.col] = "active";
        r.push(frame(S, `a[${i + 1}] = (${x.row}, ${x.col}, ${x.value}) 在第 ${x.col} 行 → rowTerms[${x.col}]++ 變成 ${S.rt[x.col]}。`, ln("rowTerms[a[i].col]++")));
      });
      S.aState = S.aState.map(() => "visited");
      S.cellState = {};
      t.forEach((y) => (S.cellState[y.row + "-" + y.col] = "visited"));
      S.rtState = Array(cols).fill("default");
      S.sp = Array(cols).fill(null);
      S.sp[0] = 1; S.spState[0] = "new";
      r.push(frame(S, "startingPos[0] = 1：b[0] 是資訊列，第 0 列的元素從 b[1] 開始放。", ln("startingPos[0] = 1")));
      for (let c = 1; c < cols; c++) {
        S.spState = S.spState.map((s) => (s === "new" ? "default" : s));
        S.rtState = Array(cols).fill("default");
        S.rtState[c - 1] = "compare";
        S.sp[c] = S.sp[c - 1] + S.rt[c - 1];
        S.spState[c] = "new";
        const why = S.rt[c - 1] === 0 ? `第 ${c - 1} 行沒有元素，不佔位置，所以起點和前一行相同` : `前一列佔 ${S.rt[c - 1]} 格`;
        r.push(frame(S, `startingPos[${c}] = startingPos[${c - 1}] + rowTerms[${c - 1}] = ${S.sp[c - 1]} + ${S.rt[c - 1]} = ${S.sp[c]}（${why}）。`, ln("startingPos[c] = startingPos[c - 1] + rowTerms[c - 1]")));
      }
      S.rtState = Array(cols).fill("default");
      S.spState = Array(cols).fill("default");
      S.cellState = {};
      S.aState = t.map(() => "default");
      const placed = [];
      let jumped = false;
      t.forEach((x, i) => {
        S.aState = S.aState.map((s, k) => (k < i ? "found" : "default"));
        S.aState[i] = "active";
        S.cellState = {};
        t.forEach((y, k) => { if (k < i) S.cellState[y.row + "-" + y.col] = "found"; });
        S.cellState[x.row + "-" + x.col] = "active";
        S.bState = S.bState.map((s) => (s === "new" ? "found" : s));
        Object.keys(S.tState).forEach((k) => (S.tState[k] = "found"));
        S.spState = Array(cols).fill("default");
        const j = S.sp[x.col];
        S.bRows[j - 1] = { row: x.col, col: x.row, value: x.value };
        S.bState[j - 1] = "new";
        S.tState[x.col + "-" + x.row] = "new";
        S.sp[x.col]++;
        S.spState[x.col] = "active";
        placed.push(j);
        const inOrder = j === Math.max(...placed) || jumped ? "" : `（比前面放的位置還前面：b 不是依 a 的順序由上往下填，而是直接跳到該列目前的空位）`;
        if (inOrder) jumped = true;
        r.push(frame(S, `a[${i + 1}] = (${x.row}, ${x.col}, ${x.value})：j = startingPos[${x.col}] = ${j}，放成 b[${j}] = (${x.col}, ${x.row}, ${x.value})；startingPos[${x.col}] 加 1 變成 ${S.sp[x.col]}${inOrder}。`, [ln("int j = startingPos[a[i].col]++"), ln("b[j].row = a[i].col"), ln("b[j].col = a[i].row"), ln("b[j].value = a[i].value")]));
      });
      S.aState = t.map(() => "found");
      S.bState = t.map(() => "found");
      S.cellState = {};
      t.forEach((y) => (S.cellState[y.row + "-" + y.col] = "found"));
      Object.keys(S.tState).forEach((k) => (S.tState[k] = "found"));
      S.spState = Array(cols).fill("default");
      r.push(frame(S, `完成。四個迴圈共 ${cols} + ${n} + ${cols - 1} + ${n} = ${2 * cols - 1 + 2 * n} 步：rowTerms 歸零、數個數、算起點、放元素，O(cols + terms)。b 自動依 (row, col) 排好。`, null));
      return r.frames;
    }

    function simple() {
      const ln = lnOf(CODE.transpose);
      const r = new Recorder();
      const S = build(mat), { t, cols, rows } = S, n = t.length;
      S.bHead = true;
      r.push(frame(S, `b[0] = (${cols}, ${rows}, ${n})：列數、行數對調。簡單轉置的想法：b 要依列號排，b 的列號就是 a 的行號，所以依行號 c = 0, 1, … 各掃一遍 a。`, [ln("b[0].row = a[0].col"), ln("b[0].col = a[0].row"), ln("b[0].value = n")]));
      if (n === 0) {
        r.push(frame(S, "沒有非零元素（t = 0），if (n > 0) 不成立，直接結束。", ln("if (n > 0)")));
        return r.frames;
      }
      let k = 1;
      for (let c = 0; c < cols; c++) {
        S.bState = S.bState.map((s) => (s === "new" ? "found" : s));
        Object.keys(S.tState).forEach((key) => (S.tState[key] = "found"));
        S.cellState = {};
        const hits = [];
        t.forEach((x, i) => {
          if (x.col === c) {
            hits.push(i);
            S.aState[i] = "new";
            S.bRows[k - 1] = { row: c, col: x.row, value: x.value };
            S.bState[k - 1] = "new";
            S.tState[c + "-" + x.row] = "new";
            S.cellState[x.row + "-" + x.col] = "new";
            k++;
          } else if (S.aState[i] !== "found") S.aState[i] = "compare";
        });
        t.forEach((x) => { if (x.col < c) S.cellState[x.row + "-" + x.col] = "found"; });
        S.scans += n;
        const what = hits.length
          ? `找到 ${hits.map((i) => `a[${i + 1}]`).join("、")} 共 ${hits.length} 個，依序放進 b`
          : `一個都沒有，這一遍白掃了`;
        r.push(frame(S, `c = ${c}：從 a[1] 掃到 a[${n}]，檢查 ${n} 個元素的行號是不是 ${c}；${what}。累計掃描 ${S.scans} 次。`, hits.length ? [ln("for (int c = 0"), ln("if (a[i].col == c)"), ln("b[k].row = c"), ln("b[k].col = a[i].row"), ln("b[k].value = a[i].value")] : [ln("for (int c = 0"), ln("if (a[i].col == c)")]));
        S.aState = S.aState.map((s) => (s === "new" || s === "found" ? "found" : "default"));
      }
      S.aState = t.map(() => "found");
      S.bState = t.map(() => "found");
      Object.keys(S.tState).forEach((key) => (S.tState[key] = "found"));
      S.cellState = {};
      t.forEach((y) => (S.cellState[y.row + "-" + y.col] = "found"));
      const fastCost = 2 * cols - 1 + 2 * n;
      r.push(frame(S, `完成，共掃描 cols × terms = ${cols} × ${n} = ${S.scans} 次，O(cols · terms)。同一個矩陣用快速轉置約 ${cols} + ${n} + ${cols - 1} + ${n} = ${fastCost} 步。`, null));
      return r.frames;
    }

    function run(autoplay) {
      player.setCode(mode === "fast" ? CODE.fastTranspose : CODE.transpose);
      const fr = mode === "fast" ? fast() : simple();
      if (!autoplay) fr[0].caption = iconHTML("play") + " 按播放看示範：" + fr[0].caption;
      player.load(fr, { autoplay });
    }

    function parse(s) {
      const rowsTxt = s.split(/[\/;]/).map((x) => x.trim()).filter((x) => x !== "");
      if (!rowsTxt.length) return "請輸入矩陣，每一列用 / 隔開，例如 0 3 0 / 4 0 0";
      const m = [];
      for (const rt of rowsTxt) {
        const toks = rt.split(/[\s,]+/).filter((x) => x !== "");
        const row = [];
        for (const tk of toks) {
          if (!/^-?\d+$/.test(tk)) return `「${esc(tk)}」不是整數`;
          const v = Number(tk);
          if (v < -99 || v > 99) return `${esc(tk)} 超出範圍，元素請在 −99～99 之間`;
          row.push(v);
        }
        m.push(row);
      }
      if (m.length > 6) return `最多 6 列（目前 ${m.length} 列），畫面才放得下`;
      const cols = m[0].length;
      if (cols < 1 || cols > 6) return `每列 1～6 個元素（目前第 0 列有 ${cols} 個）`;
      for (let i = 1; i < m.length; i++) if (m[i].length !== cols) return `第 ${i} 列有 ${m[i].length} 個元素，和第 0 列的 ${cols} 個不一樣`;
      const nz = toTriples(m).length;
      if (nz > 12) return `非零元素最多 12 個（目前 ${nz} 個）：太多就不算稀疏，步驟也會超過 40 步`;
      return m;
    }
    const fmt = (m) => m.map((r) => r.join(" ")).join(" / ");

    const input = ui.input(player, { value: fmt(mat), width: 250 });
    const err = (msg) => {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ caption: iconHTML("alert") + " " + msg }], { autoplay: false });
    };
    const go = (m) => {
      if (m === undefined) {
        const p = parse(input.value);
        if (typeof p === "string") return err(p);
        m = p;
      }
      mat = m;
      input.value = fmt(m);
      run(true);
    };
    ui.button(player, "快速轉置", () => { mode = "fast"; go(); });
    ui.button(player, "簡單轉置", () => { mode = "simple"; go(); });
    ui.button(player, "範例 5×6", () => go(EX_MATRIX.map((r) => r.slice())), "ghost");
    ui.button(player, "一列全滿", () => go([[0, 0, 0, 0], [3, 1, 4, 1], [0, 0, 0, 0]]), "ghost");
    ui.button(player, "對角線", () => go([[1, 0, 0, 0, 0], [0, 2, 0, 0, 0], [0, 0, 3, 0, 0], [0, 0, 0, 4, 0], [0, 0, 0, 0, 5]]), "ghost");
    ui.button(player, "全是 0", () => go([[0, 0, 0], [0, 0, 0]]), "ghost");
    run(false);
  });

  /* ==================================================================
     動畫 2：多項式加法
     ================================================================== */
  register("sm-poly-add", function (root) {
    const W = 880, H = 340;
    const player = new Player(root, {
      title: "Polynomial Addition 多項式加法",
      width: W, height: H, wide: true,
      code: CODE.padd,
      legend: [["compare", "正在比較"], ["visited", "已用過"], ["new", "剛放進 d"], ["found", "已在 d 中"], ["removed", "相消成 0"]],
    });
    const ln = lnOf(CODE.padd), lnx = lnEq(CODE.padd);
    const X0 = 140, DX = 74, RY = [70, 170, 270];
    const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
    const par = (v) => (v < 0 ? `(${v})` : String(v));
    const sup = (e) => String(e).split("").map((d) => SUP[+d]).join("");
    function polyStr(ts) {
      if (!ts.length) return "0";
      return ts.map((t, i) => {
        const a = Math.abs(t.coef), sign = t.coef < 0 ? (i ? " − " : "−") : (i ? " + " : "");
        const body = t.expon === 0 ? String(a) : (a === 1 ? "" : a) + "x" + (t.expon === 1 ? "" : sup(t.expon));
        return sign + body;
      }).join("");
    }

    function frame(A, B, D, st, caption, line) {
      const nodes = [], labels = [], pointers = [];
      const row = (name, arr, y, stArr, tag) => {
        labels.push({ id: tag + "n", x: 20, y, text: name, anchor: "start", cls: "strong" });
        arr.forEach((t, k) => {
          const x = X0 + k * DX;
          labels.push({ id: `${tag}i${k}`, x, y: y - 30, text: "[" + k + "]" });
          nodes.push({ id: `${tag}${k}`, shape: "box", x, y, w: DX - 8, h: 34, label: t.coef + ", " + t.expon, state: stArr[k] || "default" });
        });
      };
      row("a[ ]", A, RY[0], st.a, "a");
      row("b[ ]", B, RY[1], st.b, "b");
      row("d[ ]", D, RY[2], st.d, "d");
      if (!A.length) labels.push({ id: "ae", x: X0 - 30, y: RY[0], text: "（沒有項）", anchor: "start" });
      if (!B.length) labels.push({ id: "be", x: X0 - 30, y: RY[1], text: "（沒有項）", anchor: "start" });
      if (st.i != null && st.i < A.length) pointers.push({ id: "pi", label: "i", target: "a" + st.i, dir: "down", state: "default" });
      if (st.j != null && st.j < B.length) pointers.push({ id: "pj", label: "j", target: "b" + st.j, dir: "down", state: "default" });
      if (st.k != null) {
        if (st.k < D.length) pointers.push({ id: "pk", label: "k", target: "d" + st.k, dir: "down", state: "active" });
        else labels.push({ id: "pk2", x: X0 + st.k * DX, y: RY[2], text: "k →", cls: "warn" });
      }
      labels.push({ id: "fa", x: W - 20, y: RY[0] - 30, text: "A(x) = " + polyStr(A), anchor: "end" });
      labels.push({ id: "fb", x: W - 20, y: RY[1] - 30, text: "B(x) = " + polyStr(B), anchor: "end" });
      return { nodes, labels, pointers, caption, line };
    }

    function add(A, B) {
      const r = new Recorder();
      const D = [], st = { a: [], b: [], d: [], i: 0, j: 0, k: 0 };
      const settle = () => { st.d = st.d.map((s) => (s === "new" ? "found" : s)); };
      r.push(frame(A, B, D, st, `i、j 指向 A、B 次方最大的項，k 是 d 的下一個空位。每一輪比較 a[i].expon 和 b[j].expon，<b>次方大的先放</b>，d 就會自動由大到小排好。`, ln("int i = 0, j = 0, k = 0")));
      let i = 0, j = 0;
      while (i < A.length && j < B.length) {
        settle();
        st.a[i] = "compare"; st.b[j] = "compare";
        const ea = A[i].expon, eb = B[j].expon;
        if (ea > eb) {
          D.push({ coef: A[i].coef, expon: ea }); st.d[D.length - 1] = "new"; st.a[i] = "visited"; st.b[j] = "default";
          st.i = i + 1; st.j = j; st.k = D.length;
          r.push(frame(A, B, D, st, `a[${i}].expon = ${ea} &gt; b[${j}].expon = ${eb}：B 裡不會再有 x${sup(ea)}，直接把 a[${i}] 搬到 d[${D.length - 1}]，i 往後。`, [ln("if (a[i].expon > b[j].expon)"), ln("d[k++] = a[i++];")]));
          i++;
        } else if (ea < eb) {
          D.push({ coef: B[j].coef, expon: eb }); st.d[D.length - 1] = "new"; st.b[j] = "visited"; st.a[i] = "default";
          st.i = i; st.j = j + 1; st.k = D.length;
          r.push(frame(A, B, D, st, `a[${i}].expon = ${ea} &lt; b[${j}].expon = ${eb}：把 b[${j}] 搬到 d[${D.length - 1}]，j 往後。`, [ln("else if (a[i].expon < b[j].expon)"), ln("d[k++] = b[j++];")]));
          j++;
        } else {
          const sum = A[i].coef + B[j].coef;
          if (sum !== 0) {
            D.push({ coef: sum, expon: ea }); st.d[D.length - 1] = "new"; st.a[i] = "visited"; st.b[j] = "visited";
            st.i = i + 1; st.j = j + 1; st.k = D.length;
            r.push(frame(A, B, D, st, `次方相同都是 ${ea}：係數 ${A[i].coef} + ${par(B[j].coef)} = ${sum}，存成 d[${D.length - 1}] = (${sum}, ${ea})，i、j 都往後。`, [ln("int sum = a[i].coef + b[j].coef"), ln("d[k].coef = sum"), ln("d[k].expon = a[i].expon")]));
          } else {
            st.a[i] = "removed"; st.b[j] = "removed";
            st.i = i + 1; st.j = j + 1; st.k = D.length;
            r.push(frame(A, B, D, st, `次方相同都是 ${ea}：係數 ${A[i].coef} + ${par(B[j].coef)} = 0，<b>相消就不存</b>（只存非零項），k 不動，i、j 往後。`, [ln("int sum = a[i].coef + b[j].coef"), ln("if (sum != 0)"), lnx("i++;"), lnx("j++;")]));
            st.a[i] = "visited"; st.b[j] = "visited";
          }
          i++; j++;
        }
      }
      const rest = (arr, from, side) => {
        if (from >= arr.length) return;
        settle();
        for (let q = from; q < arr.length; q++) { D.push({ coef: arr[q].coef, expon: arr[q].expon }); st.d[D.length - 1] = "new"; st[side][q] = "visited"; }
        if (side === "a") st.i = arr.length; else st.j = arr.length;
        st.k = D.length;
        const other = side === "a" ? "B" : "A";
        r.push(frame(A, B, D, st, `${other} 已經用完，${side === "a" ? "A" : "B"} 剩下的 ${arr.length - from} 項次方都比較小，照順序直接接到 d 後面。`, side === "a" ? ln("while (i < na)") : ln("while (j < nb)")));
      };
      rest(A, i, "a");
      rest(B, j, "b");
      settle();
      st.i = st.j = null; st.k = D.length;
      r.push(frame(A, B, D, st, `完成：d 有 ${D.length} 項，D(x) = ${polyStr(D)}。每一輪至少用掉 A 或 B 的一項，總共最多 m + n = ${A.length} + ${B.length} = ${A.length + B.length} 次搬移／比較，O(m + n)。`, ln("return k;")));
      return r.frames;
    }

    function parse(s, name) {
      if (/[\dx^]\s+[\dx^]/.test(s.trim())) return `${name} 的數字、x 之間不能有空白（例如 x^2 3 看不出是 x²·3 還是 x²³）`;
      const txt = s.replace(/\s+/g, "").replace(/−/g, "-");
      if (!txt) return `${name} 是空的；請輸入像 5x^7+3x^4-2x+6 的多項式`;
      if (txt === "0") return [];
      const re = /([+-]?)(\d*)(x(?:\^(\d+))?)?/y;
      const terms = [];
      let pos = 0;
      while (pos < txt.length) {
        re.lastIndex = pos;
        const m = re.exec(txt);
        if (!m || m[0] === "" || m[0] === "+" || m[0] === "-" || (!m[2] && !m[3])) return `${name} 第 ${pos + 1} 個字元附近看不懂：「${esc(txt.slice(pos, pos + 6))}」，格式像 5x^7+3x^4-2x+6`;
        if (pos > 0 && !m[1]) return `${name} 的各項之間要用 + 或 − 隔開`;
        const coef = (m[1] === "-" ? -1 : 1) * (m[2] ? Number(m[2]) : 1);
        const expon = m[3] ? (m[4] ? Number(m[4]) : 1) : 0;
        if (Math.abs(coef) > 99) return `${name} 的係數 ${coef} 太大，請在 −99～99 之間`;
        if (expon > 99) return `${name} 的次方 ${expon} 太大，請在 0～99 之間`;
        if (terms.some((t) => t.expon === expon)) return `${name} 裡 x^${expon} 出現兩次，請先合併同類項`;
        if (coef !== 0) terms.push({ coef, expon });
        pos = re.lastIndex;
      }
      if (terms.length > 5) return `${name} 最多 5 個非零項（目前 ${terms.length} 個），畫面才放得下`;
      return terms.sort((p, q) => q.expon - p.expon);
    }

    const inA = ui.input(player, { value: "5x^7+3x^4-2x+6", width: 170 });
    const inB = ui.input(player, { value: "4x^9+x^7-3x^4+7x", width: 170 });
    const err = (el, msg) => {
      el.classList.add("is-error");
      setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ caption: iconHTML("alert") + " " + msg }], { autoplay: false });
    };
    const go = (autoplay) => {
      const A = parse(inA.value, "A"); if (typeof A === "string") return err(inA, A);
      const B = parse(inB.value, "B"); if (typeof B === "string") return err(inB, B);
      const fr = add(A, B);
      if (!autoplay) fr[0].caption = iconHTML("play") + " 按播放看示範：" + fr[0].caption;
      player.load(fr, { autoplay });
    };
    const preset = (a, b) => () => { inA.value = a; inB.value = b; go(true); };
    ui.button(player, "相加", () => go(true));
    ui.button(player, "範例", preset("5x^7+3x^4-2x+6", "4x^9+x^7-3x^4+7x"), "ghost");
    ui.button(player, "完全相消", preset("x^3-2x+1", "-x^3+2x-1"), "ghost");
    ui.button(player, "次方都不同", preset("x^8+x^4+x^0", "x^6+x^2"), "ghost");
    go(false);
  });
})();
