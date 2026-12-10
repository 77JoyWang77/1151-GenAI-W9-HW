/* =====================================================================
   Row Space, Column Space and Rank（列空間、行空間與秩）主題的視覺化
   - rank-explorer : 輸入矩陣（最多 4×5，可用分數），逐步列運算化成 RREF、標出 pivot，
                     再讀出 rank、行空間基底（回原矩陣取 pivot 行）、列空間基底（RREF 非零列）、
                     零空間基底（自由變數輪流設 1），驗證 rank + nullity = n；可切換看 Aᵀ
   - 靜態圖：rank-col-vs-row、rank-four-subspaces、rank-solution-cases
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/gen_code.py 從 code/linear-algebra/rank-nullity.c 原封不動取出
  const CODE = /*CODE-BEGIN*/[
      "int rref(int pivotCol[]) {                     /* 回傳 rank；pivotCol[k] 是第 k 個 pivot 所在的行 */",
      "  int r = 0;",
      "  for (int c = 0; c < n && r < m; c++) {",
      "    int p = r;",
      "    while (p < m && isZero(a[p][c])) p++;      /* 往下找第一個非零的當 pivot */",
      "    if (p == m) continue;                      /* 這一行沒有 pivot：x_c 是自由變數 */",
      "    if (p != r) swapRows(r, p);                /* 列交換：把 pivot 換到第 r 列 */",
      "    Frac piv = a[r][c];",
      "    for (int j = 0; j < n; j++) a[r][j] = fdiv(a[r][j], piv);   /* pivot 變成 1 */",
      "    for (int i = 0; i < m; i++)                /* 把同一行其他列消成 0 */",
      "      if (i != r && !isZero(a[i][c])) {",
      "        Frac f = a[i][c];",
      "        for (int j = 0; j < n; j++) a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));",
      "      }",
      "    pivotCol[r++] = c;",
      "  }",
      "  return r;",
      "}",
      "",
      "/* 行空間 C(A) 的基底：回到「原矩陣」A 取 pivot 所在的行 */",
      "void colBasis(Frac A[][MAXC], int rank, int pivotCol[]) {",
      "  for (int k = 0; k < rank; k++) {",
      "    int c = pivotCol[k];                       /* 原矩陣的第 c 行，不是 RREF 的第 c 行 */",
      "    printf(\"  c%d = (\", c + 1);",
      "    for (int i = 0; i < m; i++) { printFrac(A[i][c]); printf(i + 1 < m ? \", \" : \")\\n\"); }",
      "  }",
      "}",
      "",
      "/* 列空間 C(A^T) 的基底：RREF 的非零列（前 rank 列） */",
      "void rowBasis(int rank) {",
      "  for (int i = 0; i < rank; i++) {             /* 列運算不改變列空間，RREF 的列可以直接用 */",
      "    printf(\"  r%d = (\", i + 1);",
      "    for (int j = 0; j < n; j++) { printFrac(a[i][j]); printf(j + 1 < n ? \", \" : \")\\n\"); }",
      "  }",
      "}",
      "",
      "/* 零空間 N(A) 的基底：每個自由變數輪流設 1、其他自由變數設 0 */",
      "int nullBasis(int rank, int pivotCol[], Frac basis[][MAXC]) {",
      "  int isPivot[MAXC] = {0}, k = 0;",
      "  for (int i = 0; i < rank; i++) isPivot[pivotCol[i]] = 1;",
      "  for (int f = 0; f < n; f++) {",
      "    if (isPivot[f]) continue;                  /* 只處理自由變數 */",
      "    for (int j = 0; j < n; j++) basis[k][j] = mk(0, 1);",
      "    basis[k][f] = mk(1, 1);                    /* 自由變數 x_f = 1，其他自由變數 = 0 */",
      "    for (int i = 0; i < rank; i++)             /* 第 i 列：x_pivot + a[i][f] x_f = 0 */",
      "      basis[k][pivotCol[i]] = fneg(a[i][f]);",
      "    k++;",
      "  }",
      "  return k;                                    /* nullity = 自由變數個數 */",
      "}"
  ]/*CODE-END*/;
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const LN = {
    col: [ln("for (int c = 0; c < n && r < m; c++) {"), ln("int p = r;"), ln("while (p < m && isZero(a[p][c])) p++;")],
    none: ln("if (p == m) continue;"),
    swap: ln("if (p != r) swapRows(r, p);"),
    scale: [ln("Frac piv = a[r][c];"), ln("a[r][j] = fdiv(a[r][j], piv);")],
    elim: [ln("把同一行其他列消成 0"), ln("if (i != r && !isZero(a[i][c])) {"), ln("Frac f = a[i][c];"), ln("a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));")],
    done: ln("pivotCol[r++] = c;"),
    ret: ln("return r;"),
    colB: [ln("int c = pivotCol[k];"), ln("printf(\"  c%d = (\", c + 1);")],
    rowB: [ln("for (int i = 0; i < rank; i++) {             /* 列運算不改變列空間"), ln("printf(\"  r%d = (\", i + 1);")],
    nullSet: [ln("if (isPivot[f]) continue;"), ln("basis[k][f] = mk(1, 1);")],
    nullRead: [ln("for (int i = 0; i < rank; i++)             /* 第 i 列"), ln("basis[k][pivotCol[i]] = fneg(a[i][f]);")],
    nullRet: ln("return k;"),
  };

  // ---------- 分數（精確計算）----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const F = (n, d = 1) => {
    if (d < 0) { n = -n; d = -d; }
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new Error("big");
    const g = gcd(n, d); return { n: n / g, d: d / g };
  };
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const neg = (x) => F(-x.n, x.d);
  const isZ = (x) => x.n === 0;
  const isOne = (x) => x.n === 1 && x.d === 1;
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const coef = (x) => (isOne(x) ? "" : x.d === 1 ? S(x) : `(${S(x)})`);
  const vec = (v) => "(" + v.map(S).join(", ") + ")";

  const MAXLEN = 7;                    // 格子裡的分數最多幾個字元，超過就請使用者換小一點的數字
  function parse(text) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 1 || rows.length > 4) return "請輸入 1～4 列，列與列之間用分號 ; 隔開（最多 4×5）。";
    const M = [];
    for (const r of rows) {
      const toks = r.split(/[\s,]+/).filter(Boolean), row = [];
      for (const t of toks) {
        const m = /^(-?\d+)(?:\/(\d+))?$/.exec(t);
        if (!m) return `「${esc(t)}」不是整數或分數（例如 3、-2、1/2）。`;
        const n = +m[1], d = m[2] ? +m[2] : 1;
        if (d === 0) return "分母不能是 0。";
        if (Math.abs(n) > 99 || d > 99) return "數字請在 −99～99 之間（分母 ≤ 99），畫面才放得下。";
        row.push(F(n, d));
      }
      M.push(row);
    }
    const n = M[0].length;
    if (n < 1 || n > 5) return "每列要有 1～5 個數（最多 4×5）。";
    if (M.some((r) => r.length !== n)) return "每一列的個數要一樣。";
    return M;
  }
  const transpose = (M) => M[0].map((_, j) => M.map((row) => row[j]));

  // 粗估文字寬度（等寬英數約 7.5px、中文約 13px），用來排版結果欄
  const textW = (s) => [...s].reduce((w, ch) => w + (/[⺀-￿]/.test(ch) && !/[−ᵀ]/.test(ch) ? 13.5 : 7.8), 0);

  register("rank-explorer", function (root) {
    const player = new Player(root, {
      title: "Four Subspaces from RREF 從 RREF 讀出四個子空間",
      width: 740, height: 460, code: CODE, wide: true,
      legend: [["compare", "找 pivot 的行／自由變數的係數"], ["active", "pivot"], ["new", "剛改變的列"], ["found", "pivot 行（行空間基底）"], ["visited", "非零列（列空間基底）"], ["muted", "零列"]],
    });

    let orig = [], rows = [], m = 0, n = 0, nm = "A", nmT = "Aᵀ";
    const CW = 58, CH = 32, GX = 64, GY = 42, XL = 70, Y0 = 84;
    let XR = 0, YR = 0, W = 740;
    const lx = (j) => XL + j * GX, rx = (j) => XR + j * GX, cy = (i) => Y0 + i * GY;

    function layout() {
      XR = XL + n * GX + 72;
      YR = cy(m - 1) + 56;
      W = Math.max(740, rx(n - 1) + CW / 2 + 30);
    }

    // opt: L / R = {"i,j": state}；rowsR = {i: state}；op；cols = [{head, lines, state}]；summary = [[text, cls]]
    function frame(caption, line, opt = {}) {
      const nodes = [], labels = [], Ls = opt.L || {}, Rs = opt.R || {}, rs = opt.rowsR || {};
      orig.forEach((row, i) => row.forEach((x, j) => nodes.push({ id: `L${i}_${j}`, label: S(x), shape: "box", x: lx(j), y: cy(i), w: CW, h: CH, state: Ls[i + "," + j] || "default" })));
      rows.forEach((row, i) => {
        row.v.forEach((x, j) => nodes.push({ id: row.id + "c" + j, label: S(x), shape: "box", x: rx(j), y: cy(i), w: CW, h: CH, state: Rs[i + "," + j] || rs[i] || "default" }));
        labels.push({ id: "rl" + i, x: XR - 50, y: cy(i) + 5, text: "R" + (i + 1), cls: "strong" });
      });
      labels.push({ id: "tL", x: XL - CW / 2, y: 24, text: `原矩陣 ${nm}（${m}×${n}，不動）`, cls: "strong", anchor: "start" });
      labels.push({ id: "tR", x: XR - CW / 2, y: 24, text: "工作矩陣：化成 RREF", cls: "strong", anchor: "start" });
      for (let j = 0; j < n; j++) {
        labels.push({ id: "hL" + j, x: lx(j), y: Y0 - 30, text: "c" + (j + 1), cls: "title" });
        labels.push({ id: "hR" + j, x: rx(j), y: Y0 - 30, text: "x" + (j + 1), cls: "title" });
      }
      let y = YR;
      if (opt.op) { labels.push({ id: "op", x: XL - CW / 2, y, text: opt.op, cls: "strong", anchor: "start" }); y += 30; }
      let maxLines = 0;
      if (opt.cols) {
        let x = XL - CW / 2;
        opt.cols.forEach((c, k) => {
          labels.push({ id: "ch" + k, x, y, text: c.head, cls: "strong", anchor: "start" });
          const lines = c.lines.length ? c.lines : ["（無）"];
          lines.forEach((t, q) => labels.push({ id: `cl${k}_${q}`, x, y: y + 26 + q * 23, text: t, anchor: "start" }));
          maxLines = Math.max(maxLines, lines.length);
          x += Math.max(textW(c.head) * 1.15, ...lines.map(textW)) + 34;
        });
        W = Math.max(W, x + 10);
        y += 26 + maxLines * 23 + 12;
      }
      (opt.summary || []).forEach((t, k) => labels.push({ id: "sm" + k, x: XL - CW / 2, y: y + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      y += (opt.summary || []).length * 26;
      frameH = Math.max(frameH, y + 10);
      return { nodes, edges: [], labels, caption, line };
    }
    let frameH = 0;

    function run(M, transposed) {
      orig = M; m = M.length; n = M[0].length;
      nm = transposed ? "Aᵀ" : "A"; nmT = transposed ? "A" : "Aᵀ";
      layout(); frameH = 0;
      const tag = Math.random().toString(36).slice(2, 6);
      rows = M.map((v, i) => ({ id: "r" + i + "_" + tag, v: v.slice() }));
      const r = new Recorder(), done = {}, pivotCol = [];
      const keep = () => Object.assign({}, done);
      r.push(frame(`左邊是原矩陣 ${nm}，右邊複製一份來做列運算。先化成 RREF 找出 pivot，之後四個子空間的基底全部從這裡讀出來。`, ln("int rref(int pivotCol[])")));

      // ---- 1. 化成 RREF ----
      let rr = 0;
      for (let c = 0; c < n && rr < m; c++) {
        const colSt = keep(); for (let i = rr; i < m; i++) colSt[i + "," + c] = "compare";
        let p = rr; while (p < m && isZ(rows[p].v[c])) p++;
        if (p === m) {
          r.push(frame(`看 x${c + 1} 這一行：從 R${rr + 1} 往下都是 0，<b>沒有 pivot</b>，x${c + 1} 會是<b>自由變數</b>。跳到下一行。`, LN.none, { R: colSt }));
          continue;
        }
        r.push(frame(`看 x${c + 1} 這一行：從 R${rr + 1} 往下找第一個不是 0 的數，找到 R${p + 1} 的 <b>${S(rows[p].v[c])}</b>，它就是 pivot。`, LN.col, { R: Object.assign(colSt, { [p + "," + c]: "active" }) }));
        if (p !== rr) {
          [rows[p], rows[rr]] = [rows[rr], rows[p]];
          r.push(frame(`pivot 要放在第 ${rr + 1} 列，所以<b>交換</b> R${rr + 1} 和 R${p + 1}。列交換不改變列空間，也不改變 ${nm}x = 0 的解。`, LN.swap, { op: `R${rr + 1} ↔ R${p + 1}`, R: Object.assign(keep(), { [rr + "," + c]: "active" }), rowsR: { [rr]: "new", [p]: "new" } }));
        }
        const piv = rows[rr].v[c];
        if (!isOne(piv)) {
          rows[rr].v = rows[rr].v.map((x) => div(x, piv));
          r.push(frame(`R${rr + 1} 整列除以 pivot ${S(piv)}，讓 pivot <b>變成 1</b>。`, LN.scale, { op: `R${rr + 1} ← (${S(div(F(1), piv))}) R${rr + 1}`, R: Object.assign(keep(), { [rr + "," + c]: "active" }), rowsR: { [rr]: "new" } }));
        }
        for (let i = 0; i < m; i++) {
          if (i === rr || isZ(rows[i].v[c])) continue;
          const f = rows[i].v[c];
          rows[i].v = rows[i].v.map((x, j) => sub(x, mul(f, rows[rr].v[j])));
          const op = f.n > 0 ? `R${i + 1} ← R${i + 1} − ${coef(f)}R${rr + 1}` : `R${i + 1} ← R${i + 1} + ${coef(neg(f))}R${rr + 1}`;
          r.push(frame(`R${i + 1} 在 x${c + 1} 這一行是 ${S(f)}，減掉 ${S(f)} 倍的 R${rr + 1} 把它消成 0${i < rr ? "（pivot 上面也要消，才是 RREF）" : ""}。`, LN.elim,
            { op, R: Object.assign(keep(), { [rr + "," + c]: "active", [i + "," + c]: "found" }), rowsR: { [i]: "new" } }));
        }
        done[rr + "," + c] = "found"; pivotCol.push(c);
        r.push(frame(`x${c + 1} 這一行處理完：pivot 是 1，同一行其他位置都是 0。目前有 ${rr + 1} 個 pivot。`, LN.done, { R: keep() }));
        rr++;
      }
      const rank = rr, free = [];
      for (let j = 0; j < n; j++) if (!pivotCol.includes(j)) free.push(j);
      for (const row of rows) for (const x of row.v) if (S(x).length > MAXLEN) throw new Error("big");
      for (const row of orig) for (const x of row) if (S(x).length > MAXLEN) throw new Error("big");
      const zeroRows = {}; for (let i = rank; i < m; i++) zeroRows[i] = "muted";
      const pcs = pivotCol.map((c) => "c" + (c + 1)).join("、");
      r.push(frame(rank === 0
        ? `整個矩陣都是 0，沒有任何 pivot：<b>rank = 0</b>。`
        : `化成 RREF 了，pivot 落在第 ${pivotCol.map((c) => c + 1).join("、")} 行，共 <b>${rank}</b> 個，所以 <b>rank(${nm}) = ${rank}</b>。${m - rank > 0 ? `下面 ${m - rank} 列變成零列。` : ""}`,
        LN.ret, { R: Object.assign(keep(), {}), rowsR: zeroRows, summary: [[`rank(${nm}) = pivot 個數 = ${rank}`, "strong"]] }));

      // ---- 2. 行空間：回原矩陣取 pivot 行 ----
      const colLines = pivotCol.map((c) => `c${c + 1} = ${vec(orig.map((row) => row[c]))}`);
      const Lpiv = {}; pivotCol.forEach((c) => { for (let i = 0; i < m; i++) Lpiv[i + "," + c] = "found"; });
      const Rpiv = {}; pivotCol.forEach((c) => { for (let i = 0; i < m; i++) Rpiv[i + "," + c] = "found"; });
      const colsC = { head: `C(${nm}) 基底`, lines: colLines };
      const rel = free.map((j) => {
        const terms = pivotCol.map((c, k) => [rows[k].v[j], c]).filter(([x]) => !isZ(x));
        if (!terms.length) return `c${j + 1} = 0`;
        return `c${j + 1} = ` + terms.map(([x, c], q) => (q === 0 ? (x.n < 0 ? "−" : "") : (x.n < 0 ? " − " : " + ")) + coef(F(Math.abs(x.n), x.d)) + "c" + (c + 1)).join("");
      });
      r.push(frame(rank === 0
        ? `沒有 pivot 行，C(${nm}) = {0}，基底是空集合，dim = 0。`
        : `<b>行空間</b>：pivot 在第 ${pivotCol.map((c) => c + 1).join("、")} 行，就<b>回到原矩陣</b>取 ${pcs} 當 C(${nm}) 的基底（綠色）。RREF 的行不能用，因為列運算會改變行空間；但它保留了行之間的線性關係${rel.length ? `，例如 RREF 告訴我們 ${rel.slice(0, 2).join("、")}` : ""}。`,
        LN.colB, { L: Lpiv, R: Object.assign(keep(), Rpiv), rowsR: zeroRows, cols: [colsC], summary: [[`dim C(${nm}) = rank = ${rank}`, "strong"]] }));

      // ---- 3. 列空間：RREF 的非零列 ----
      const rowLines = rows.slice(0, rank).map((row, i) => `r${i + 1} = ${vec(row.v)}`);
      const nz = {}; for (let i = 0; i < rank; i++) nz[i] = "visited";
      const colsR = { head: `C(${nmT}) 基底（列空間）`, lines: rowLines };
      r.push(frame(rank === 0
        ? `沒有非零列，列空間 C(${nmT}) = {0}，dim = 0。`
        : `<b>列空間</b>：列運算只是把列做線性組合（而且可逆），列空間不變，所以 RREF 的 ${rank} 個<b>非零列</b>（青色）直接就是 C(${nmT}) 的基底。列空間維度也是 ${rank}：row rank = column rank。`,
        LN.rowB, { L: Lpiv, R: {}, rowsR: Object.assign({}, nz, zeroRows), cols: [colsC, colsR] }));

      // ---- 4. 零空間：自由變數輪流設 1 ----
      const nullLines = [];
      const colsN = { head: `N(${nm}) 基底`, lines: nullLines };
      if (!free.length) {
        r.push(frame(`每一行都有 pivot，<b>沒有自由變數</b>：${nm}x = 0 只有零解，N(${nm}) = {0}，nullity = 0。`, LN.nullRet, { L: Lpiv, R: keep(), rowsR: zeroRows, cols: [colsC, colsR, colsN] }));
      }
      free.forEach((f, k) => {
        const v = Array.from({ length: n }, () => F(0));
        v[f] = F(1);
        pivotCol.forEach((c, i) => (v[c] = neg(rows[i].v[f])));
        const Rst = keep();
        for (let i = 0; i < rank; i++) Rst[i + "," + f] = "compare";
        const others = free.filter((g) => g !== f).map((g) => "x" + (g + 1));
        const reads = pivotCol.map((c, i) => `x${c + 1} = −(${S(rows[i].v[f])}) = ${S(v[c])}`).join("，");
        nullLines.push(`v${k + 1} = ${vec(v)}`);
        r.push(frame(`<b>零空間</b>第 ${k + 1} 個基底向量：令自由變數 <b>x${f + 1} = 1</b>${others.length ? `、${others.join("、")} = 0` : ""}。每個非零列讀成「x<sub>pivot</sub> + (藍色數字)·x${f + 1} = 0」，所以${reads || "沒有 pivot 變數要算"}。`,
          LN.nullRead, { L: Lpiv, R: Rst, rowsR: zeroRows, cols: [colsC, colsR, { head: colsN.head, lines: nullLines.slice() }] }));
      });

      // ---- 5. 驗證 rank + nullity = n、四個子空間維度 ----
      const nullity = free.length;
      const summary = [
        [`rank + nullity = ${rank} + ${nullity} = ${n} = 行數 n`, "ok"],
        [`dim C(${nm}) = ${rank}，dim N(${nm}) = ${nullity}，dim C(${nmT}) = ${rank}，dim N(${nmT}) = ${m} − ${rank} = ${m - rank}`, "strong"],
      ];
      r.push(frame(`<b>驗證 rank–nullity 定理</b>：每一行不是 pivot 行就是自由變數行，所以 rank + nullity = ${rank} + ${nullity} = ${n}（${nm} 的行數）。${nm} 是 ${m}×${n}，左零空間 N(${nmT}) 在 R<sup>${m}</sup> 裡，維度 = 列數 − rank = ${m - rank}。${transposed ? `換成 Aᵀ 後 rank 不變，C 和 N 的角色對調：原本 A 的左零空間 N(Aᵀ) 現在是「零空間」。` : "按「看 Aᵀ」可以對轉置再做一次，比對四個維度。"}`,
        LN.nullRet, { L: Lpiv, R: keep(), rowsR: Object.assign({}, nz, zeroRows), cols: [colsC, colsR, { head: colsN.head, lines: nullLines.slice() }], summary }));
      player.resize(W, Math.max(300, Math.ceil(frameH)));
      return r.frames;
    }

    const PRESETS = {
      "3×4 例子": "1 2 0 1; 2 4 1 4; 3 6 1 5",
      "4×5 考古題": "1 1 3 1 6; 2 -1 0 1 -1; -3 2 1 -2 1; 4 1 6 1 3",
      "第一行全 0": "0 2 4 2; 0 1 2 3; 0 3 6 1",
      "可逆 3×3": "2 1 1; 1 3 2; 1 0 0",
      "含分數": "1/2 1 -3/2; 2 4 -6; 1 -1/3 0",
    };
    const input = ui.input(player, { placeholder: "例如 1 2 0 1; 2 4 1 4", value: PRESETS["3×4 例子"], width: 230 });
    let lastM = null, showT = false;
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      orig = []; rows = []; m = 0; n = 0;
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const show = (M, T, autoplay) => {
      try { player.load(run(T ? transpose(M) : M, T), { autoplay }); return true; }
      catch (e) { fail("化簡過程出現太大的分數，畫面放不下，請換小一點的數字。"); return false; }
    };
    const go = () => {
      const M = parse(input.value);
      if (typeof M === "string") { lastM = null; return fail(M); }
      lastM = M; showT = false; tBtn.textContent = "看 Aᵀ";
      show(M, false, true);
    };
    ui.button(player, "分析", go);
    const tBtn = ui.button(player, "看 Aᵀ", () => {
      if (!lastM) { const M = parse(input.value); if (typeof M === "string") return fail(M); lastM = M; }
      showT = !showT; tBtn.textContent = showT ? "看 A" : "看 Aᵀ";
      show(lastM, showT, true);
    }, "ghost");
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { input.value = PRESETS[k]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    lastM = parse(PRESETS["3×4 例子"]);
    const demo = run(lastM, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：把 3×4 矩陣化成 RREF，再讀出 rank、三組基底並驗證 rank + nullity = 4。也可以輸入自己的矩陣（最多 4×5，列用 ; 隔開，可用 1/2 這種分數），或按「看 Aᵀ」對轉置再做一次。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const B = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 46, h: h || 32, state: st || "default" });

  // 圖 1：原矩陣與 RREF：行空間要回原矩陣取，列空間可以直接取 RREF 的非零列
  figure("rank-col-vs-row", () => {
    const A = [["1", "2", "0", "1"], ["2", "4", "1", "4"], ["3", "6", "1", "5"]];
    const R = [["1", "2", "0", "1"], ["0", "0", "1", "2"], ["0", "0", "0", "0"]];
    const piv = [0, 2];
    const nodes = [];
    A.forEach((row, i) => row.forEach((v, j) => nodes.push(B("a" + i + j, v, 70 + j * 54, 70 + i * 42, piv.includes(j) ? "found" : "default"))));
    R.forEach((row, i) => row.forEach((v, j) => nodes.push(B("r" + i + j, v, 420 + j * 54, 70 + i * 42, i === 2 ? "muted" : (piv.includes(j) && i === piv.indexOf(j) ? "active" : "visited")))));
    return {
      width: 660, height: 290, nodes,
      labels: [
        { id: "t1", x: 151, y: 24, text: "原矩陣 A", cls: "strong" },
        { id: "t2", x: 501, y: 24, text: "RREF(A)", cls: "strong" },
        { id: "ar", x: 330, y: 118, text: "列運算 →", cls: "strong" },
        { id: "h1", x: 70, y: 46, text: "c1", cls: "title" }, { id: "h3", x: 178, y: 46, text: "c3", cls: "title" },
        { id: "n1", x: 151, y: 188, text: "pivot 在第 1、3 行 → 取 A 的 c1、c3", anchor: "middle" },
        { id: "n2", x: 151, y: 212, text: "C(A) 基底：(1, 2, 3)、(0, 1, 1)", cls: "ok", anchor: "middle" },
        { id: "n3", x: 501, y: 188, text: "非零列 → 列空間基底", anchor: "middle" },
        { id: "n4", x: 501, y: 212, text: "(1, 2, 0, 1)、(0, 0, 1, 2)", cls: "ok", anchor: "middle" },
        { id: "n5", x: 330, y: 252, text: "RREF 的第 1 行 (1, 0, 0) 不在 C(A) 裡：C(A) 的向量都滿足 第3分量 = 第1分量 + 第2分量", cls: "warn", anchor: "middle" },
        { id: "n6", x: 330, y: 276, text: "但「c2 = 2c1、c4 = c1 + 2c3」這種行之間的關係，列運算前後都一樣", anchor: "middle" },
      ],
    };
  });

  // 圖 2：四個基本子空間與維度
  figure("rank-four-subspaces", () => {
    const nodes = [
      B("rn", "", 150, 140, "muted", 220, 210), B("rm", "", 510, 140, "muted", 220, 210),
      B("row", "C(Aᵀ)  dim r", 150, 92, "visited", 180, 54), B("nul", "N(A)  dim n − r", 150, 190, "active", 180, 54),
      B("col", "C(A)  dim r", 510, 92, "found", 180, 54), B("lnul", "N(Aᵀ)  dim m − r", 510, 190, "compare", 180, 54),
      { id: "z2", label: "", x: 400, y: 236, r: 0.5, state: "muted" }, { id: "c0", label: "", x: 398, y: 92, r: 0.5, state: "muted" },
    ];
    return {
      width: 660, height: 300, nodes,
      edges: [{ from: "row", to: "c0", state: "found", directed: true }, { from: "nul", to: "z2", state: "active", directed: true, dashed: true }],
      labels: [
        { id: "t1", x: 150, y: 22, text: "定義域 Rⁿ（A 的行數 n）", cls: "strong" },
        { id: "t2", x: 510, y: 22, text: "對應域 Rᵐ（A 的列數 m）", cls: "strong" },
        { id: "ax", x: 330, y: 80, text: "x ↦ Ax", anchor: "middle" },
        { id: "z", x: 400, y: 256, text: "送到 0", anchor: "middle" },
        { id: "s1", x: 150, y: 276, text: "r + (n − r) = n", cls: "ok", anchor: "middle" },
        { id: "s2", x: 510, y: 276, text: "r + (m − r) = m", cls: "ok", anchor: "middle" },
      ],
    };
  });

  // 圖 3：用 r、m、n 判斷 Ax = b 的解（文字放在框外，因為 labels 畫在節點下層）
  figure("rank-solution-cases", () => {
    const cell = (id, x, y, st, t1, t2, t3) => ({ n: B(id, t1, x, y, st, 280, 38), l: [
      { id: id + "2", x, y: y + 38, text: t2, anchor: "middle" }, { id: id + "3", x, y: y + 60, text: t3, anchor: "middle" }] });
    const cs = [
      cell("a", 175, 66, "found", "r = m = n（方陣可逆）", "每個 b 都有解", "而且唯一"),
      cell("b", 485, 66, "visited", "r = m < n（列滿秩）", "每個 b 都有解", "無限多解（n − r 個自由變數）"),
      cell("c", 175, 176, "compare", "r = n < m（行滿秩）", "有些 b 無解", "有解時唯一"),
      cell("d", 485, 176, "removed", "r < m 且 r < n", "有些 b 無解", "有解時無限多解"),
    ];
    return {
      width: 660, height: 290, nodes: cs.map((c) => c.n), labels: cs.flatMap((c) => c.l).concat([
        { id: "h", x: 330, y: 22, text: "A 是 m×n、rank r", cls: "strong" },
        { id: "f", x: 330, y: 278, text: "r = m ⇔ 每個 b 都有解；r = n ⇔ 有解時唯一", cls: "ok", anchor: "middle" }]),
    };
  });
})();
