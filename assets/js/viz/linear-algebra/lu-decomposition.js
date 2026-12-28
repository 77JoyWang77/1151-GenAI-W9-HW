/* =====================================================================
   LU Decomposition（LU 分解）主題的視覺化
   - lu-steps : 輸入 2×2～4×4 矩陣，逐步消去：乘數 lᵢⱼ 填進 L、U 同步更新；
                0 pivot 時可選「停止（A = LU）」「0 pivot 才換列」「partial pivoting」得到 PA = LU；
                分解完可以拆成 LDU，或用 L、U 解一個 b（前代、回代）。全部用分數精確計算。
   - 靜態圖：A = LU 的例子、L 與 L⁻¹、前代回代的順序、leading principal minors、三對角矩陣
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/inject_code.py 從 code/linear-algebra/lu-decomposition.c 原封不動取出
  // @@CODE-BEGIN
  const CODE_LU = [
        "int luDecompose(Frac A[MAXN][MAXN], Frac L[MAXN][MAXN], Frac U[MAXN][MAXN]) {   /* 成功回傳 1 */",
        "  for (int i = 0; i < n; i++)",
        "    for (int j = 0; j < n; j++) {",
        "      U[i][j] = A[i][j];                       /* U 從 A 開始，一路消成上三角 */",
        "      L[i][j] = frac(i == j, 1);               /* L 從 I 開始，對角線固定是 1 */",
        "    }",
        "  for (int k = 0; k < n - 1; k++) {",
        "    if (isZero(U[k][k])) return 0;             /* pivot 是 0：不換列就做不下去 */",
        "    for (int i = k + 1; i < n; i++) {",
        "      Frac l = fdiv(U[i][k], U[k][k]);         /* 乘數 l_ik = U_ik / U_kk */",
        "      L[i][k] = l;                             /* 乘數原封不動填進 L 的 (i, k) */",
        "      U[i][k] = frac(0, 1);                    /* 這一格被消成 0 */",
        "      for (int j = k + 1; j < n; j++)",
        "        U[i][j] = fsub(U[i][j], fmul(l, U[k][j]));   /* R_i ← R_i − l_ik · R_k */",
        "    }",
        "  }",
        "  return 1;                                    /* U[n-1][n-1] 可以是 0（A 奇異但 LU 仍存在） */",
        "}"
  ];
  const CODE_PLU = [
        "int pluDecompose(Frac A[MAXN][MAXN], int partial, int perm[MAXN], Frac L[MAXN][MAXN], Frac U[MAXN][MAXN]) {",
        "  int swaps = 0;                               /* 回傳換列次數，det P = (−1)^swaps */",
        "  for (int i = 0; i < n; i++) {",
        "    perm[i] = i;                               /* P 的第 i 列是 I 的第 perm[i] 列 */",
        "    for (int j = 0; j < n; j++) { U[i][j] = A[i][j]; L[i][j] = frac(0, 1); }",
        "  }",
        "  for (int k = 0; k < n; k++) {",
        "    int p = k;",
        "    if (partial) {                             /* partial pivoting：挑絕對值最大的 */",
        "      for (int i = k + 1; i < n; i++)",
        "        if (absLess(U[p][k], U[i][k])) p = i;",
        "    } else {                                   /* 手算：0 pivot 才換，換成下面第一個非零的 */",
        "      while (p < n && isZero(U[p][k])) p++;",
        "      if (p == n) p = k;",
        "    }",
        "    if (isZero(U[p][k])) continue;             /* 這一行往下全是 0：不用消，U[k][k] = 0（A 奇異） */",
        "    if (p != k) {",
        "      swapRow(U, k, p, n);                     /* U 整列交換 */",
        "      swapRow(L, k, p, k);                     /* L 只換已經算好的前 k 行乘數 */",
        "      int t = perm[k]; perm[k] = perm[p]; perm[p] = t;",
        "      swaps++;",
        "    }",
        "    for (int i = k + 1; i < n; i++) {",
        "      Frac l = fdiv(U[i][k], U[k][k]);         /* 乘數 l_ik */",
        "      L[i][k] = l;",
        "      U[i][k] = frac(0, 1);",
        "      for (int j = k + 1; j < n; j++)",
        "        U[i][j] = fsub(U[i][j], fmul(l, U[k][j]));",
        "    }",
        "  }",
        "  for (int i = 0; i < n; i++) L[i][i] = frac(1, 1);   /* 最後補上 L 的對角線 1 */",
        "  return swaps;",
        "}"
  ];
  const CODE_SOLVE = [
        "void forwardSub(Frac L[MAXN][MAXN], Frac b[MAXN], Frac y[MAXN]) {   /* 由上往下 */",
        "  for (int i = 0; i < n; i++) {",
        "    Frac s = b[i];",
        "    for (int j = 0; j < i; j++) s = fsub(s, fmul(L[i][j], y[j]));   /* 減掉已知的 y_j */",
        "    y[i] = s;                                  /* L 的對角線是 1，不用除 */",
        "  }",
        "}",
        "",
        "void backSub(Frac U[MAXN][MAXN], Frac y[MAXN], Frac x[MAXN]) {      /* 由下往上 */",
        "  for (int i = n - 1; i >= 0; i--) {",
        "    Frac s = y[i];",
        "    for (int j = i + 1; j < n; j++) s = fsub(s, fmul(U[i][j], x[j]));   /* 減掉已知的 x_j */",
        "    x[i] = fdiv(s, U[i][i]);                   /* 呼叫前要確定 U 的對角線沒有 0 */",
        "  }",
        "}"
  ];
  const CODE_LDU = [
        "void toLDU(Frac U[MAXN][MAXN], Frac D[MAXN], Frac V[MAXN][MAXN]) {   /* U = D·V，V 是單位上三角 */",
        "  for (int i = 0; i < n; i++) {",
        "    D[i] = U[i][i];                            /* D 的對角線就是 pivot */",
        "    for (int j = 0; j < n; j++)",
        "      V[i][j] = j < i ? frac(0, 1) : fdiv(U[i][j], D[i]);   /* 第 i 列除以 pivot */",
        "  }",
        "}"
  ];
  // @@CODE-END
  const finder = (C) => (s) => C.findIndex((l) => l.includes(s)) + 1;
  const a1 = finder(CODE_LU), a2 = finder(CODE_PLU), a3 = finder(CODE_SOLVE), a4 = finder(CODE_LDU);
  const LN = {
    lu: {
      init: [a1("U[i][j] = A[i][j];"), a1("L[i][j] = frac(i == j, 1);")],
      pivot: [a1("for (int k = 0; k < n - 1; k++)"), a1("if (isZero(U[k][k])) return 0;")],
      fail: a1("if (isZero(U[k][k])) return 0;"),
      elim: [a1("Frac l = fdiv(U[i][k], U[k][k]);"), a1("L[i][k] = l;"), a1("U[i][k] = frac(0, 1);"), a1("U[i][j] = fsub(U[i][j], fmul(l, U[k][j]));")],
      done: a1("return 1;"),
    },
    plu: {
      init: [a2("perm[i] = i;"), a2("U[i][j] = A[i][j]; L[i][j] = frac(0, 1);")],
      first: [a2("while (p < n && isZero(U[p][k])) p++;"), a2("if (p == n) p = k;")],
      partial: [a2("if (partial) {"), a2("if (absLess(U[p][k], U[i][k])) p = i;")],
      skip: a2("if (isZero(U[p][k])) continue;"),
      swap: [a2("swapRow(U, k, p, n);"), a2("swapRow(L, k, p, k);"), a2("int t = perm[k];")],
      elim: [a2("Frac l = fdiv(U[i][k], U[k][k]);"), a2("L[i][k] = l;"), a2("U[i][k] = frac(0, 1);"), a2("U[i][j] = fsub(U[i][j], fmul(l, U[k][j]));")],
      done: [a2("L[i][i] = frac(1, 1);"), a2("return swaps;")],
    },
    solve: {
      fwd: [a3("Frac s = b[i];"), a3("s = fsub(s, fmul(L[i][j], y[j]));"), a3("y[i] = s;")],
      back: [a3("Frac s = y[i];"), a3("s = fsub(s, fmul(U[i][j], x[j]));"), a3("x[i] = fdiv(s, U[i][i]);")],
    },
    ldu: { row: [a4("D[i] = U[i][i];"), a4("V[i][j] = j < i ? frac(0, 1) : fdiv(U[i][j], D[i]);")] },
  };

  // ---------- 分數（精確計算）----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const F = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
  const add = (x, y) => F(x.n * y.d + y.n * x.d, x.d * y.d);
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const isZ = (x) => x.n === 0;
  const eq = (x, y) => x.n === y.n && x.d === y.d;
  const absLess = (x, y) => Math.abs(x.n) * y.d < Math.abs(y.n) * x.d;
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const P_ = (x) => (x.n < 0 ? `(${S(x)})` : S(x));          // 負數放進式子時加括號

  function parseMatrix(text) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 2 || rows.length > 4) return "請輸入 2～4 列的方陣，列與列之間用分號 ; 隔開，例如 2 1; 4 5。";
    const M = [];
    for (const r of rows) {
      const toks = r.split(/[\s,]+/).filter(Boolean), row = [];
      for (const t of toks) {
        if (!/^-?\d+$/.test(t)) return `「${esc(t)}」不是整數。這個動畫請輸入整數矩陣（計算過程會自動用分數）。`;
        const v = +t;
        if (Math.abs(v) > 20) return "數字請在 −20～20 之間，計算過程的分數才放得進格子。";
        row.push(F(v));
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M.length)) return `LU 分解要用<b>方陣</b>：你輸入了 ${M.length} 列，每一列也要剛好 ${M.length} 個數。`;
    return M;
  }
  function parseVector(text, n) {
    const toks = text.trim().split(/[\s,;]+/).filter(Boolean);
    if (toks.length !== n) return `b 要剛好有 ${n} 個數（和矩陣的大小一樣），用空白隔開。`;
    const v = [];
    for (const t of toks) {
      if (!/^-?\d+$/.test(t)) return `b 裡的「${esc(t)}」不是整數。`;
      if (Math.abs(+t) > 99) return "b 的數字請在 −99～99 之間。";
      v.push(F(+t));
    }
    return v;
  }

  const MODES = [
    { key: "lu", label: "0 pivot 時：停止（A = LU）" },
    { key: "first", label: "0 pivot 時：換列（PA = LU）" },
    { key: "partial", label: "partial pivoting（PA = LU）" },
  ];

  register("lu-steps", function (root) {
    const W = 780, H = 340;
    const player = new Player(root, {
      title: "LU Decomposition LU 分解",
      width: W, height: H, code: CODE_LU, wide: true,
      legend: [["active", "pivot"], ["compare", "要消的元素／正在算的列"], ["new", "剛填入或剛更新"], ["visited", "已知、會用到的值"], ["found", "完成／消成 0"], ["removed", "0 pivot"]],
    });

    // 版面：一排矩陣（P、L、U 或 L、D、V）
    const GX = 54, CW = 48, CH = 32, GY = 42, Y0 = 74, GAP = 60;
    let n = 0;
    const mw = () => (n - 1) * GX + CW;
    // gutter：左邊留給 R1…Rn 的列標籤；三個 4×4 矩陣並排時間距縮小，才不會超出畫面
    const xs = (count, gutter = 0) => {
      const gap = count === 3 ? 44 : GAP, tot = count * mw() + (count - 1) * gap + gutter, s = (W - tot) / 2 + gutter + CW / 2;
      return Array.from({ length: count }, (_, k) => s + k * (mw() + gap));
    };
    const cy = (i) => Y0 + i * GY;
    const infoY = () => cy(n - 1) + 52;

    function cell(id, label, x, y, state) { return { id, label, shape: "box", x, y, w: CW, h: CH, state }; }
    function infoLabels(opt) {
      const out = [];
      if (opt.op) out.push({ id: "op", x: 30, y: infoY(), text: opt.op, cls: "strong", anchor: "start" });
      (opt.info || []).forEach((t, k) => out.push({ id: "in" + k, x: 30, y: infoY() + (opt.op ? 28 : 0) + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return out;
    }

    // ---------------- 分解：狀態 ----------------
    let mode = 0, Urows = [], Lrows = [], Prows = [], last = null, tag = "";

    function frameDec(caption, line, opt = {}) {
      const st = opt.cells || {};
      const pivotMode = MODES[mode].key !== "lu";
      const X = xs(pivotMode ? 3 : 2, 44);
      const [xP, xL, xU] = pivotMode ? X : [null, X[0], X[1]];
      const nodes = [], labels = [], edges = [];
      if (pivotMode) {
        labels.push({ id: "tP", x: xP + (mw() - CW) / 2, y: Y0 - 34, text: "P", cls: "title" });
        Prows.forEach((r, i) => { for (let j = 0; j < n; j++) nodes.push(cell("P" + r.id + "_" + j, r.v === j ? "1" : "0", xP + j * GX, cy(i), st["P," + i + "," + j] || (opt.allP || (r.v === j ? "default" : "muted")))); });
      }
      labels.push({ id: "tL", x: xL + (mw() - CW) / 2, y: Y0 - 34, text: "L", cls: "title" });
      labels.push({ id: "tU", x: xU + (mw() - CW) / 2, y: Y0 - 34, text: opt.uName || "U", cls: "title" });
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        let id, label, s;
        if (j < i && Lrows[i].c[j]) { id = "L" + Lrows[i].id + "_" + j; label = S(Lrows[i].v[j]); s = opt.allL || "default"; }
        else if (j < i) { id = "Lp" + i + "_" + j + tag; label = ""; s = "ghost"; }
        else if (j === i) { id = "Lp" + i + "_" + j + tag; label = "1"; s = opt.allL || "default"; }
        else { id = "Lp" + i + "_" + j + tag; label = "0"; s = "muted"; }
        nodes.push(cell(id, label, xL + j * GX, cy(i), st["L," + i + "," + j] || s));
      }
      Urows.forEach((r, i) => r.v.forEach((x, j) => {
        const def = j < i && isZ(x) ? "muted" : (opt.diagU && i === j ? opt.diagU : "default");
        nodes.push(cell("U" + r.id + "_" + j, S(x), xU + j * GX, cy(i), st["U," + i + "," + j] || (opt.rows && opt.rows[i]) || def));
      }));
      for (let i = 0; i < n; i++) labels.push({ id: "rl" + i, x: X[0] - 40, y: cy(i) + 5, text: "R" + (i + 1), cls: "strong" });
      labels.push(...infoLabels(opt));
      return { nodes, edges, labels, caption, line };
    }

    function runDecompose(M) {
      n = M.length;
      tag = Math.random().toString(36).slice(2, 6);
      const key = MODES[mode].key, pivotMode = key !== "lu", L_ = pivotMode ? LN.plu : LN.lu;
      Urows = M.map((v, i) => ({ id: "r" + i + tag, v: v.slice() }));
      Lrows = M.map((v, i) => ({ id: "l" + i + tag, v: v.map(() => F(0)), c: v.map(() => false) }));   // c[j]：乘數算好了沒
      Prows = M.map((v, i) => ({ id: "p" + i + tag, v: i }));
      let swaps = 0, failed = false;
      const r = new Recorder();
      r.push(frameDec(pivotMode
        ? `U 從 A 開始，一路消成上三角；L 的下三角（虛線格）等著放乘數；P 從 I 開始，記錄換了哪些列。這個模式${key === "partial" ? "每一行都挑<b>絕對值最大</b>的當 pivot" : "只有 pivot 是 0 才換列"}。`
        : "U 從 A 開始，一路消成上三角；L 從 I 開始，下三角（虛線格）等著放消去時的<b>乘數</b>。這個模式不換列：遇到 0 pivot 就停下來。", L_.init));
      const lastK = pivotMode ? n : n - 1;
      for (let k = 0; k < lastK; k++) {
        const col = {}; for (let i = k; i < n; i++) col["U," + i + "," + k] = "compare";
        if (!pivotMode) {
          if (isZ(Urows[k].v[k])) {
            const below = Urows.slice(k + 1).every((row) => isZ(row.v[k]));
            col["U," + k + "," + k] = "removed";
            r.push(frameDec(`第 ${k + 1} 個 pivot U(${k + 1},${k + 1}) = 0，乘數 l = U(i,${k + 1}) / 0 沒辦法算，<b>不換列就做不下去</b>。這代表 ${k + 1} 階 leading principal minor Δ${k + 1} = 0。` +
              (below ? "（這一行下面剛好全是 0，硬要的話乘數隨便填都成立，LU 存在但不唯一；程式照樣回傳失敗。）" : "A 可逆時這就表示 <b>A 沒有 LU 分解</b>。") + " 改用「換列」模式就能得到 PA = LU。", LN.lu.fail,
              { cells: col, info: [["A = LU（不換列）做不下去", "warn"], [`pivot ${k + 1} 是 0；按上面的模式按鈕切成「換列」再分解一次`, ""]] }));
            failed = true;
            break;
          }
          col["U," + k + "," + k] = "active";
          r.push(frameDec(`第 ${k + 1} 行的 pivot 是 U(${k + 1},${k + 1}) = <b>${S(Urows[k].v[k])}</b>，不是 0，可以用它把下面 ${n - k - 1} 個元素消掉。`, LN.lu.pivot, { cells: col }));
        } else {
          let p = k;
          if (key === "partial") { for (let i = k + 1; i < n; i++) if (absLess(Urows[p].v[k], Urows[i].v[k])) p = i; }
          else { while (p < n && isZ(Urows[p].v[k])) p++; if (p === n) p = k; }
          if (isZ(Urows[p].v[k])) {
            r.push(frameDec(`第 ${k + 1} 行從 R${k + 1} 往下全是 0：沒有東西要消，直接跳過，U(${k + 1},${k + 1}) = 0。這表示 <b>A 奇異</b>（det A = 0），但 PA = LU 照樣成立。`, LN.plu.skip, { cells: Object.assign(col, { ["U," + k + "," + k]: "removed" }) }));
            for (let i = k + 1; i < n; i++) Lrows[i].c[k] = true;   // 這一行的乘數都是 0
            continue;
          }
          const why = key === "partial"
            ? `第 ${k + 1} 行從 R${k + 1} 往下比絕對值，最大的是 R${p + 1} 的 <b>${S(Urows[p].v[k])}</b>（partial pivoting：pivot 越大，乘數 |l| ≤ 1，誤差越不會被放大）。`
            : (p === k ? `第 ${k + 1} 行的 pivot U(${k + 1},${k + 1}) = <b>${S(Urows[k].v[k])}</b> 不是 0，不用換列。` : `第 ${k + 1} 行的 pivot U(${k + 1},${k + 1}) 是 0，往下找第一個非零的：R${p + 1} 的 <b>${S(Urows[p].v[k])}</b>。`);
          col["U," + p + "," + k] = "active";
          r.push(frameDec(why, key === "partial" ? LN.plu.partial : LN.plu.first, { cells: col }));
          if (p !== k) {
            [Urows[k], Urows[p]] = [Urows[p], Urows[k]];
            [Lrows[k], Lrows[p]] = [Lrows[p], Lrows[k]];   // L 整列物件交換：第 k 行以後還沒有乘數，等於只換前 k 行
            [Prows[k], Prows[p]] = [Prows[p], Prows[k]];
            swaps++;
            const cs = { ["U," + k + "," + k]: "active" };
            for (let j = 0; j < n; j++) { cs["P," + k + "," + j] = cs["P," + p + "," + j] = "new"; }
            for (let j = 0; j < k; j++) { cs["L," + k + "," + j] = cs["L," + p + "," + j] = "new"; }
            r.push(frameDec(`交換 R${k + 1}、R${p + 1}：U 整列交換；P 也交換這兩列，記下「列的順序」；` + (k > 0 ? `L 裡<b>已經算好的前 ${k} 行乘數</b>跟著列一起換（對角線的 1 不動）。` : "L 還沒有乘數，不用換。") + ` 到目前換了 ${swaps} 次。`, LN.plu.swap,
              { cells: cs, rows: { [k]: "new", [p]: "new" }, op: `R${k + 1} ↔ R${p + 1}` }));
          }
        }
        for (let i = k + 1; i < n; i++) {
          const piv = Urows[k].v[k], a = Urows[i].v[k], l = div(a, piv);
          Lrows[i].v[k] = l; Lrows[i].c[k] = true;
          const cs = { ["U," + k + "," + k]: "active", ["U," + i + "," + k]: "found", ["L," + i + "," + k]: "new" };
          let cap, op;
          if (isZ(l)) {
            cap = `U(${i + 1},${k + 1}) 已經是 0，乘數 l${i + 1}${k + 1} = 0 / ${P_(piv)} = 0，R${i + 1} 不用動；L(${i + 1},${k + 1}) 填 0。`;
            op = `l${i + 1}${k + 1} = 0（不用消）`;
          } else {
            Urows[i].v = Urows[i].v.map((x, j) => (j === k ? F(0) : j < k ? x : sub(x, mul(l, Urows[k].v[j]))));
            cap = `乘數 l${i + 1}${k + 1} = U(${i + 1},${k + 1}) / U(${k + 1},${k + 1}) = ${S(a)} / ${P_(piv)} = <b>${S(l)}</b>，原封不動填進 L(${i + 1},${k + 1})；R${i + 1} ← R${i + 1} − ${P_(l)}·R${k + 1}，U(${i + 1},${k + 1}) 消成 0。`;
            op = `l${i + 1}${k + 1} = ${S(l)}；R${i + 1} ← R${i + 1} − ${P_(l)}·R${k + 1}`;
            for (let j = k + 1; j < n; j++) cs["U," + i + "," + j] = "new";
          }
          r.push(frameDec(cap, (pivotMode ? LN.plu : LN.lu).elim, { cells: cs, op }));
        }
      }
      Lrows.forEach((row) => row.c.fill(true));
      const L = Lrows.map((row, i) => row.v.map((x, j) => (j < i ? x : F(i === j ? 1 : 0))));
      const U = Urows.map((row) => row.v.slice());
      const perm = Prows.map((p) => p.v);
      if (failed) { last = { ok: false, n }; return r.frames; }
      // 驗算 LU = A（或 PA）
      let okMul = true;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        let s = F(0); for (let t = 0; t < n; t++) s = add(s, mul(L[i][t], U[t][j]));
        if (!eq(s, M[perm[i]][j])) okMul = false;
      }
      let det = F(swaps % 2 ? -1 : 1); for (let i = 0; i < n; i++) det = mul(det, U[i][i]);
      const singular = U.some((row, i) => isZ(row[i]));
      const name = pivotMode ? "PA = LU" : "A = LU";
      const pivs = U.map((row, i) => S(row[i])).join("、"), pivProd = U.map((row, i) => P_(row[i])).join(" × ");
      r.push(frameDec(`完成 <b>${name}</b>：L 的下三角就是所有乘數，U 是消完的上三角，對角線是 pivot（${pivs}）。驗算 ${pivotMode ? "PA" : "A"} 和 LU ${okMul ? "相等" : "不相等（不該發生）"}。` +
        `det A = ${pivotMode ? `(−1)^${swaps} × ` : ""}(${pivProd}) = <b>${S(det)}</b>。` + (singular ? " U 的對角線有 0：A 奇異，分解仍然成立，但不能用它解出唯一解，也不能拆成 LDU。" : " 接著可以按「拆成 LDU」或「解 Ax = b」。"),
        pivotMode ? LN.plu.done : LN.lu.done,
        { allL: "found", diagU: singular ? null : "found", allP: null, info: [[`${name}${pivotMode ? `（換列 ${swaps} 次，det P = ${swaps % 2 ? "−1" : "+1"}）` : ""}`, "strong"], [`det A = ${S(det)}${singular ? "：A 奇異" : ""}`, singular ? "warn" : ""]] }));
      last = { ok: true, n, L, U, perm, swaps, singular, pivotMode, A: M };
      return r.frames;
    }

    // ---------------- 拆成 LDU ----------------
    function runLDU() {
      const { L, U, pivotMode, A } = last;
      const X = xs(3), r = new Recorder();
      const D = U.map(() => null), V = U.map((row) => row.slice());
      const fr = (caption, line, opt = {}) => {
        const st = opt.cells || {}, nodes = [], labels = [];
        [["L", X[0]], ["D", X[1]], [opt.vName || "U", X[2]]].forEach(([t, x], k) => labels.push({ id: "t" + k, x: x + (mw() - CW) / 2, y: Y0 - 34, text: t, cls: "title" }));
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          nodes.push(cell("dl" + i + j, S(L[i][j]), X[0] + j * GX, cy(i), j > i ? "muted" : "default"));
          const dv = i === j ? (D[i] ? S(D[i]) : "") : "0";
          nodes.push(cell("dd" + i + j, dv, X[1] + j * GX, cy(i), st["D," + i + "," + j] || (i === j ? (D[i] ? "default" : "ghost") : "muted")));
          nodes.push(cell("dv" + i + j, S(V[i][j]), X[2] + j * GX, cy(i), st["V," + i + "," + j] || (j < i ? "muted" : "default")));
        }
        labels.push(...infoLabels(opt));
        return { nodes, edges: [], labels, caption, line };
      };
      r.push(fr(`U 的對角線是 pivot，但 L 的對角線是 1，兩者不對稱。把 U 每一列的 pivot 提出來放進對角矩陣 D，U 剩下的部分 V 對角線也變成 1：U = D·V，所以 ${pivotMode ? "PA" : "A"} = L·D·V。`, null));
      for (let i = 0; i < n; i++) {
        const piv = U[i][i];
        D[i] = piv;
        V[i] = U[i].map((x, j) => (j < i ? F(0) : div(x, piv)));
        const cs = { ["D," + i + "," + i]: "new" };
        for (let j = i; j < n; j++) cs["V," + i + "," + j] = "new";
        r.push(fr(`第 ${i + 1} 列的 pivot 是 ${S(piv)}：d${i + 1} = ${S(piv)} 放進 D，U 的第 ${i + 1} 列整列除以 ${P_(piv)}，對角線變成 1。`, LN.ldu.row, { cells: cs, vName: "U → V" }));
      }
      const sym = !pivotMode && A.every((row, i) => row.every((x, j) => eq(x, A[j][i])));
      const isLT = V.every((row, i) => row.every((x, j) => eq(x, j >= i ? L[j][i] : F(0))));
      const allPos = D.every((d) => d.n > 0);
      let cap = `完成 ${pivotMode ? "PA" : "A"} = LDV：L 是單位下三角、D = diag(${D.map(S).join(", ")})、V 是單位上三角。A 可逆時這個分解是<b>唯一</b>的。`;
      const info = [[`${pivotMode ? "PA" : "A"} = L·D·V`, "strong"]];
      if (sym && isLT) {
        cap += " A 是對稱矩陣，V 正好等於 Lᵀ，所以 <b>A = LDLᵀ</b>。" + (allPos ? " 所有 pivot 都 &gt; 0，A 是<b>正定</b>的：令 R = √D·Lᵀ，就得到 Cholesky 分解 A = RᵀR。" : " 有 pivot ≤ 0，所以 A 不是正定，沒有 Cholesky 分解。");
        info.push([`A 對稱：V = Lᵀ，A = LDLᵀ；${allPos ? "pivot 全為正 ⇒ 正定" : "有 pivot ≤ 0 ⇒ 不是正定"}`, ""]);
      } else if (sym) {
        cap += " A 對稱。";
      } else {
        info.push([pivotMode ? "PA 一般不對稱，V 不會是 Lᵀ" : "A 不對稱，所以 V 不是 Lᵀ", ""]);
      }
      r.push(fr(cap, null, { vName: "V", info, cells: Object.fromEntries(D.map((d, i) => ["D," + i + "," + i, "found"])) }));
      return r.frames;
    }

    // ---------------- 解 Ax = b ----------------
    function runSolve(b) {
      const { L, U, perm, pivotMode, A } = last;
      const r = new Recorder();
      const SG = 48, SW = 42, G1 = 30, G2 = 40, GB = 40;   // 格距、格寬、矩陣→向量、向量→右邊、兩組之間
      const bmw = (n - 1) * SG + SW, blk = bmw + G1 + SW + G2 + SW, x1 = (W - (2 * blk + GB)) / 2 + SW / 2, x2 = x1 + blk + GB;
      const pb = perm.map((p) => b[p]);
      const y = b.map(() => null), x = b.map(() => null);
      const fr = (caption, line, opt = {}) => {
        const st = opt.cells || {}, nodes = [], labels = [];
        const put = (k, M, X0, vec, vn, rhs, rn) => {
          labels.push({ id: k + "tM", x: X0 + (bmw - SW) / 2, y: Y0 - 34, text: k === "a" ? "L" : "U", cls: "title" });
          const xv = X0 + bmw + G1, xr = xv + SW + G2;
          labels.push({ id: k + "tv", x: xv, y: Y0 - 34, text: vn, cls: "title" });
          labels.push({ id: k + "tr", x: xr, y: Y0 - 34, text: rn, cls: "title" });
          labels.push({ id: k + "eq", x: (xv + xr) / 2, y: cy((n - 1) / 2) + 7, text: "=", cls: "title" });
          for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) nodes.push({ id: k + "m" + i + j, label: S(M[i][j]), shape: "box", x: X0 + j * SG, y: cy(i), w: SW, h: CH, state: st[k + "M," + i + "," + j] || ((k === "a" ? j > i : j < i) ? "muted" : "default") });
            nodes.push({ id: k + "v" + i, label: vec[i] ? S(vec[i]) : vn + (i + 1), shape: "box", x: xv, y: cy(i), w: SW, h: CH, state: st[k + "v," + i] || (vec[i] ? "default" : "ghost") });
            nodes.push({ id: k + "r" + i, label: rhs[i] ? S(rhs[i]) : "", shape: "box", x: xr, y: cy(i), w: SW, h: CH, state: st[k + "r," + i] || (rhs[i] ? "default" : "ghost") });
          }
        };
        put("a", L, x1, y, "y", pb, pivotMode ? "Pb" : "b");
        put("c", U, x2, x, "x", y, "y");
        labels.push(...infoLabels(opt));
        return { nodes, edges: [], labels, caption, line };
      };
      r.push(fr(`${pivotMode ? "PA = LU，所以 Ax = b ⇔ LUx = Pb：先把 b 照 P 的列順序重排成 Pb = (" + pb.map(S).join(", ") + ")。" : "A = LU，所以 Ax = b ⇔ L(Ux) = b。"}令 y = Ux，拆成兩個三角方程組：先解 <b>Ly = ${pivotMode ? "Pb" : "b"}</b>（前代，由上往下），再解 <b>Ux = y</b>（回代，由下往上）。`, null));
      for (let i = 0; i < n; i++) {
        let s = pb[i]; const terms = [];
        for (let j = 0; j < i; j++) { s = sub(s, mul(L[i][j], y[j])); terms.push(`${P_(L[i][j])}·${P_(y[j])}`); }
        y[i] = s;
        const cs = { ["av," + i]: "new", ["ar," + i]: "compare" };
        for (let j = 0; j <= i; j++) cs["aM," + i + "," + j] = "compare";
        for (let j = 0; j < i; j++) cs["av," + j] = "visited";
        r.push(fr(i === 0 ? `前代第 1 列：L 第 1 列只有對角線的 1，所以 y1 = ${pivotMode ? "(Pb)" : "b"}1 = <b>${S(s)}</b>。` :
          `前代第 ${i + 1} 列：y${i + 1} = ${S(pb[i])} − (${terms.join(" + ")}) = <b>${S(s)}</b>。上面的 y 都已經算好了（青色），L 對角線是 1，不用除。`, LN.solve.fwd, { cells: cs, op: `y${i + 1} = ${S(s)}` }));
      }
      r.push(fr(`Ly = ${pivotMode ? "Pb" : "b"} 解完：y = (${y.map(S).join(", ")})。y 就是 Ux 的右邊，抄到右邊的方程組 Ux = y。`, null, { cells: Object.fromEntries(y.map((_, i) => ["cr," + i, "new"])) }));
      for (let i = n - 1; i >= 0; i--) {
        let s = y[i]; const terms = [];
        for (let j = i + 1; j < n; j++) { s = sub(s, mul(U[i][j], x[j])); terms.push(`${P_(U[i][j])}·${P_(x[j])}`); }
        x[i] = div(s, U[i][i]);
        const cs = { ["cv," + i]: "new", ["cr," + i]: "compare" };
        for (let j = i; j < n; j++) cs["cM," + i + "," + j] = "compare";
        for (let j = i + 1; j < n; j++) cs["cv," + j] = "visited";
        r.push(fr(i === n - 1 ? `回代從最後一列開始：U 第 ${n} 列只有 u${n}${n} = ${S(U[i][i])}，x${n} = ${S(y[i])} / ${P_(U[i][i])} = <b>${S(x[i])}</b>。` :
          `回代第 ${i + 1} 列：x${i + 1} = (${S(y[i])} − (${terms.join(" + ")})) / ${P_(U[i][i])} = <b>${S(x[i])}</b>。下面的 x 都已經算好了（青色）。`, LN.solve.back, { cells: cs, op: `x${i + 1} = ${S(x[i])}` }));
      }
      let ok = true;
      for (let i = 0; i < n; i++) { let s = F(0); for (let j = 0; j < n; j++) s = add(s, mul(A[i][j], x[j])); if (!eq(s, b[i])) ok = false; }
      const cs = {}; for (let i = 0; i < n; i++) cs["cv," + i] = "found";
      r.push(fr(`解出 x = (${x.map(S).join(", ")})。驗算 Ax ${ok ? "= b，正確" : "≠ b（不該發生）"}。前代、回代各約 n²/2 次乘法，合起來約 n² = ${n * n} 次；換一個 b 只要重做這兩步，L、U 不用重算。`, null,
        { cells: cs, info: [[`x = (${x.map(S).join(", ")})`, "strong"], [ok ? "已驗算 Ax = b" : "驗算失敗", ok ? "" : "warn"]] }));
      return r.frames;
    }

    // ---------------- 介面 ----------------
    const PRESETS = {
      "3×3 範例": ["2 1 -1; 4 5 -3; -2 5 3", "-1 -7 -1", 0],
      "需要換列": ["0 2 1; 1 1 1; 2 1 3", "3 3 6", 1],
      "LU 不存在": ["1 2 3; 2 4 5; 1 3 4", "6 11 8", 0],
      "對稱 LDLᵀ": ["4 2 2; 2 5 3; 2 3 6", "8 10 11", 0],
      "4×4": ["1 1 0 2; 2 2 1 3; 1 3 2 1; 0 2 1 4", "4 8 7 7", 1],
    };
    const input = ui.input(player, { placeholder: "例如 2 1; 4 5", value: PRESETS["3×3 範例"][0], width: 210 });
    const showError = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const tooLong = (frames) => frames.flatMap((f) => f.nodes).map((nd) => nd.label).find((s) => s && s.length > 6);
    const decompose = () => {
      const M = parseMatrix(input.value);
      if (typeof M === "string") { last = null; return showError(input, M); }
      player.setCode(MODES[mode].key === "lu" ? CODE_LU : CODE_PLU);
      const frames = runDecompose(M);
      const long = tooLong(frames);
      if (long) { last = null; return showError(input, `計算過程會出現 ${esc(long)} 這種太長的分數，格子放不下。請換一個數字小一點的矩陣。`); }
      player.load(frames);
    };
    ui.button(player, "分解", decompose);
    const modeBtn = ui.button(player, MODES[mode].label, () => {
      mode = (mode + 1) % MODES.length; modeBtn.textContent = MODES[mode].label; decompose();
    }, "ghost");
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => {
      const [m, b, md] = PRESETS[k];
      input.value = m; bInput.value = b;
      if (md !== null && (md === 0) !== (MODES[mode].key === "lu")) { mode = md; modeBtn.textContent = MODES[mode].label; }
      decompose();
    }, "ghost"));
    const bInput = ui.input(player, { placeholder: "b，例如 1 2 3", value: PRESETS["3×3 範例"][1], width: 130 });
    const needLast = () => {
      if (!last) { showError(input, "請先按「分解」得到 L、U。"); return false; }
      if (!last.ok) { showError(input, "這個矩陣不換列做不出 LU。請先把模式切成「換列（PA = LU）」再分解一次。"); return false; }
      if (last.singular) { showError(input, "U 的對角線有 0（A 奇異）：回代時要除以 0、D 也不可逆，所以不能解出唯一解，也不能拆成 LDU。"); return false; }
      return true;
    };
    ui.button(player, "解 Ax = b", () => {
      if (!needLast()) return;
      const b = parseVector(bInput.value, last.n);
      if (typeof b === "string") return showError(bInput, b);
      n = last.n;
      player.setCode(CODE_SOLVE);
      const frames = runSolve(b);
      const long = tooLong(frames);
      if (long) return showError(bInput, `解的過程會出現 ${esc(long)} 這種太長的分數，請換一個數字小一點的 b。`);
      player.load(frames);
    });
    ui.button(player, "拆成 LDU", () => {
      if (!needLast()) return;
      n = last.n;
      player.setCode(CODE_LDU);
      const frames = runLDU();
      const long = tooLong(frames);
      if (long) return showError(input, `V 會出現 ${esc(long)} 這種太長的分數，格子放不下。`);
      player.load(frames);
    }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && decompose());
    bInput.addEventListener("keydown", (e) => e.key === "Enter" && bInput.nextSibling && bInput.nextSibling.click());

    player.setCode(CODE_LU);
    const demo = runDecompose(parseMatrix(PRESETS["3×3 範例"][0]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：3×3 矩陣做 3 次消去，每個乘數都直接填進 L。也可以輸入自己的 2×2～4×4 整數矩陣（列用 ; 隔開），切換「0 pivot 時」的模式看 PA = LU，分解完再按「解 Ax = b」或「拆成 LDU」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 40, h: h || 30, state: st || "default" });
  const mat = (k, x0, y0, M, hl, g = 46, gy = 38, w, h) => M.flatMap((row, i) => row.map((v, j) => box(k + i + "_" + j, v, x0 + j * g, y0 + i * gy, hl(i, j, v) || (v === "0" ? "muted" : "default"), w, h)));

  // 圖 1：A = LU，乘數直接出現在 L
  figure("lu-decomposition-a-equals-lu", () => {
    const A = [["2", "1", "−1"], ["4", "5", "−3"], ["−2", "5", "3"]];
    const L = [["1", "0", "0"], ["2", "1", "0"], ["−1", "2", "1"]];
    const U = [["2", "1", "−1"], ["0", "3", "−1"], ["0", "0", "4"]];
    const nodes = mat("a", 60, 70, A, () => null)
      .concat(mat("l", 280, 70, L, (i, j) => (j < i ? "new" : null)))
      .concat(mat("u", 500, 70, U, (i, j) => (i === j ? "active" : null)));
    return {
      width: 660, height: 250, nodes,
      labels: [
        { id: "t1", x: 106, y: 26, text: "A", cls: "title" }, { id: "t2", x: 326, y: 26, text: "L", cls: "title" }, { id: "t3", x: 546, y: 26, text: "U", cls: "title" },
        { id: "eq", x: 214, y: 116, text: "=", cls: "title" }, { id: "x", x: 434, y: 116, text: "×", cls: "title" },
        { id: "n1", x: 330, y: 196, text: "紫色：乘數 l21 = 4/2 = 2、l31 = −2/2 = −1、l32 = 6/3 = 2；橘色：pivot 2、3、4", anchor: "middle" },
        { id: "n3", x: 330, y: 228, text: "消去時「第 i 列減掉 l 倍的第 k 列」，l 就原封不動放在 L 的 (i, k)", anchor: "middle" },
      ],
    };
  });

  // 圖 2：L 與 L⁻¹ 的差別
  figure("lu-decomposition-l-vs-linv", () => {
    const Li = [["1", "0", "0"], ["−2", "1", "0"], ["5", "−2", "1"]];
    const L = [["1", "0", "0"], ["2", "1", "0"], ["−1", "2", "1"]];
    const nodes = mat("i", 110, 70, Li, (i, j) => (i === 2 && j === 0 ? "removed" : j < i ? "compare" : null))
      .concat(mat("l", 440, 70, L, (i, j) => (j < i ? "new" : null)));
    return {
      width: 660, height: 260, nodes,
      labels: [
        { id: "t1", x: 156, y: 26, text: "E32·E31·E21 = L⁻¹", cls: "strong" },
        { id: "t2", x: 486, y: 26, text: "E21⁻¹·E31⁻¹·E32⁻¹ = L", cls: "strong" },
        { id: "a1", x: 156, y: 196, text: "(3,1) 的 5 不是任何一個乘數：", anchor: "middle" },
        { id: "a2", x: 156, y: 220, text: "R2 先被改過，再被減到 R3，產生交叉項", anchor: "middle" },
        { id: "b1", x: 486, y: 196, text: "反過來乘，乘數各就各位：", anchor: "middle" },
        { id: "b2", x: 486, y: 220, text: "2、−1、2 就是三次消去的乘數", anchor: "middle" },
        { id: "c", x: 330, y: 252, text: "所以記帳要記 L（直接填乘數），不要記 L⁻¹", anchor: "middle", cls: "strong" },
      ],
    };
  });

  // 圖 3：前代由上往下、回代由下往上
  figure("lu-decomposition-substitution", () => {
    const L = [["1", "0", "0"], ["2", "1", "0"], ["−1", "2", "1"]];
    const U = [["2", "1", "−1"], ["0", "3", "−1"], ["0", "0", "4"]];
    const nodes = mat("l", 50, 76, L, (i, j) => (j <= i ? (i === j ? "visited" : "compare") : null), 42, 38, 36)
      .concat([box("y0", "−1", 210, 76, "new", 40), box("y1", "−5", 210, 114, "new", 40), box("y2", "8", 210, 152, "new", 40)])
      .concat([box("b0", "−1", 290, 76, "default", 40), box("b1", "−7", 290, 114, "default", 40), box("b2", "−1", 290, 152, "default", 40)])
      .concat(mat("u", 380, 76, U, (i, j) => (j >= i ? (i === j ? "visited" : "compare") : null), 42, 38, 36))
      .concat([box("x0", "1", 540, 76, "found", 40), box("x1", "−1", 540, 114, "found", 40), box("x2", "2", 540, 152, "found", 40)])
      .concat([box("z0", "−1", 620, 76, "default", 40), box("z1", "−5", 620, 114, "default", 40), box("z2", "8", 620, 152, "default", 40)]);
    nodes.push({ id: "f1", label: "", x: 20, y: 70, r: 0.5, state: "muted" }, { id: "f2", label: "", x: 20, y: 160, r: 0.5, state: "muted" });
    nodes.push({ id: "g1", label: "", x: 352, y: 160, r: 0.5, state: "muted" }, { id: "g2", label: "", x: 352, y: 70, r: 0.5, state: "muted" });
    return {
      width: 660, height: 260, nodes,
      edges: [{ from: "f1", to: "f2", directed: true, state: "visited" }, { from: "g1", to: "g2", directed: true, state: "visited" }],
      labels: [
        { id: "t1", x: 92, y: 30, text: "L", cls: "title" }, { id: "t2", x: 210, y: 30, text: "y", cls: "title" }, { id: "t3", x: 290, y: 30, text: "b", cls: "title" },
        { id: "t4", x: 422, y: 30, text: "U", cls: "title" }, { id: "t5", x: 540, y: 30, text: "x", cls: "title" }, { id: "t6", x: 620, y: 30, text: "y", cls: "title" },
        { id: "e1", x: 250, y: 121, text: "=", cls: "title" }, { id: "e2", x: 580, y: 121, text: "=", cls: "title" },
        { id: "n1", x: 170, y: 206, text: "Ly = b：前代，由上往下", anchor: "middle", cls: "strong" },
        { id: "n2", x: 500, y: 206, text: "Ux = y：回代，由下往上", anchor: "middle", cls: "strong" },
        { id: "n3", x: 170, y: 234, text: "y1 = −1 → y2 = −7 − 2(−1) → y3", anchor: "middle" },
        { id: "n4", x: 500, y: 234, text: "x3 = 8/4 → x2 = (−5 + x3)/3 → x1", anchor: "middle" },
      ],
    };
  });

  // 圖 4：leading principal minors 與 pivot
  figure("lu-decomposition-minors", () => {
    const A = [["2", "1", "−1"], ["4", "5", "−3"], ["−2", "5", "3"]];
    const nodes = mat("a", 110, 70, A, (i, j) => (i === 0 && j === 0 ? "active" : i <= 1 && j <= 1 ? "compare" : "visited"), 56, 44, 46, 32);
    // 三層外框：用虛線節點框出 1×1、2×2、3×3
    nodes.unshift(
      { id: "f3", label: "", shape: "box", x: 166, y: 114, w: 170, h: 132, state: "ghost" },
      { id: "f2", label: "", shape: "box", x: 138, y: 92, w: 114, h: 86, state: "ghost" },
    );
    return {
      width: 660, height: 260, nodes,
      labels: [
        { id: "t", x: 166, y: 24, text: "A 左上角的 k×k 子矩陣", cls: "strong" },
        { id: "m1", x: 360, y: 64, text: "Δ1 = 2", anchor: "start", cls: "strong" },
        { id: "q1", x: 540, y: 64, text: "u11 = Δ1 = 2", anchor: "start" },
        { id: "m2", x: 360, y: 108, text: "Δ2 = 2·5 − 1·4 = 6", anchor: "start", cls: "strong" },
        { id: "q2", x: 540, y: 108, text: "u22 = 6/2 = 3", anchor: "start" },
        { id: "m3", x: 360, y: 152, text: "Δ3 = det A = 24", anchor: "start", cls: "strong" },
        { id: "q3", x: 540, y: 152, text: "u33 = 24/6 = 4", anchor: "start" },
        { id: "p1", x: 330, y: 212, text: "橘：1×1、藍：2×2、青：3×3；pivot u_kk = Δk / Δk−1", anchor: "middle" },
        { id: "p2", x: 330, y: 240, text: "A 可逆時：不換列的 LU 存在 ⇔ 每個 Δk ≠ 0", anchor: "middle" },
      ],
    };
  });

  // 圖 5：三對角矩陣的 L、U 只有兩條對角線
  figure("lu-decomposition-tridiagonal", () => {
    const A = [["2", "−1", "0", "0"], ["−1", "2", "−1", "0"], ["0", "−1", "2", "−1"], ["0", "0", "−1", "2"]];
    const L = [["1", "0", "0", "0"], ["−1/2", "1", "0", "0"], ["0", "−2/3", "1", "0"], ["0", "0", "−3/4", "1"]];
    const U = [["2", "−1", "0", "0"], ["0", "3/2", "−1", "0"], ["0", "0", "4/3", "−1"], ["0", "0", "0", "5/4"]];
    const g = 44, w = 40;
    const nodes = mat("a", 28, 66, A, (i, j) => (Math.abs(i - j) <= 1 ? "compare" : null), g, 36, w, 28)
      .concat(mat("l", 248, 66, L, (i, j) => (i === j + 1 ? "new" : null), g, 36, w, 28))
      .concat(mat("u", 468, 66, U, (i, j) => (i === j ? "active" : null), g, 36, w, 28));
    return {
      width: 660, height: 270, nodes,
      labels: [
        { id: "t1", x: 94, y: 26, text: "A（三對角）", cls: "strong" }, { id: "t2", x: 314, y: 26, text: "L", cls: "title" }, { id: "t3", x: 534, y: 26, text: "U", cls: "title" },
        { id: "eq", x: 212, y: 126, text: "=", cls: "title" }, { id: "x", x: 432, y: 126, text: "×", cls: "title" },
        { id: "n1", x: 330, y: 222, text: "L 只有一條次對角線（乘數）、U 的上對角線還是 −1 不變", anchor: "middle" },
        { id: "n2", x: 330, y: 250, text: "pivot 2、3/2、4/3、5/4 = (k+1)/k，每列 O(1) 次運算，整個分解 O(n)", anchor: "middle" },
      ],
    };
  });
})();
