/* =====================================================================
   Cramer's Rule and Adjugate（Cramer 法則與伴隨矩陣）主題的視覺化
   - adjugate-steps : 逐格算餘因子 C_ij（劃掉第 i 列第 j 行）→ 轉置成 adj(A)
                      → 驗證 A·adj(A) = det(A) I → A⁻¹ = adj(A)/det A
   - cramer-steps   : 把第 i 行換成 b，算 det(A_i)，x_i = det(A_i)/det A，最後代回驗證
   分數精確計算；支援 2×2、3×3 整數矩陣
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用程式從 code/linear-algebra/cramer-adjugate.c 原封不動取出
  const CODE_ADJ = [
    "Frac cofactor(Frac A[MAXN][MAXN], int size, int i, int j) {",
    "  if (size == 1) return frac(1, 1);              /* 1×1 的慣例：adj([a]) = [1] */",
    "  Frac M[MAXN][MAXN];",
    "  minorOf(A, size, i, j, M);                     /* 劃掉第 i 列、第 j 行 */",
    "  Frac m = det(M, size - 1);                     /* 子行列式 M_ij */",
    "  return (i + j) % 2 ? fmul(frac(-1, 1), m) : m; /* C_ij = (−1)^(i+j) M_ij */",
    "}",
    "void adjugate(Frac A[MAXN][MAXN], int size, Frac adj[MAXN][MAXN]) {",
    "  for (int i = 0; i < size; i++)",
    "    for (int j = 0; j < size; j++)",
    "      adj[j][i] = cofactor(A, size, i, j);       /* 轉置：C_ij 放到 (j, i) */",
    "}",
    "int inverseByAdj(Frac A[MAXN][MAXN], int size, Frac inv[MAXN][MAXN]) {",
    "  Frac adj[MAXN][MAXN];",
    "  adjugate(A, size, adj);",
    "  Frac d = frac(0, 1);",
    "  for (int j = 0; j < size; j++)                 /* det A = 第 1 列 × 自己的餘因子 */",
    "    d = fadd(d, fmul(A[0][j], adj[j][0]));",
    "  if (isZero(d)) return 0;                       /* det A = 0：沒有反矩陣 */",
    "  for (int i = 0; i < size; i++)",
    "    for (int j = 0; j < size; j++)",
    "      inv[i][j] = fdiv(adj[i][j], d);            /* A⁻¹ = adj(A) / det A */",
    "  return 1;",
    "}"
  ];
  const CODE_CR = [
    "int cramer(Frac A[MAXN][MAXN], Frac b[MAXN], int size, Frac x[MAXN]) {",
    "  Frac d = det(A, size);",
    "  if (isZero(d)) return 0;                       /* det A = 0：Cramer 不適用 */",
    "  for (int i = 0; i < size; i++) {",
    "    Frac Ai[MAXN][MAXN];",
    "    for (int r = 0; r < size; r++)",
    "      for (int c = 0; c < size; c++)",
    "        Ai[r][c] = (c == i) ? b[r] : A[r][c];    /* 把第 i 行換成 b */",
    "    x[i] = fdiv(det(Ai, size), d);               /* x_i = det(A_i) / det A */",
    "  }",
    "  return 1;",
    "}"
  ];
  const finder = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const la = finder(CODE_ADJ), lc = finder(CODE_CR);
  const LN = {
    minor: [la("minorOf(A, size, i, j, M);"), la("Frac m = det(M, size - 1);")],
    sign: la("return (i + j) % 2"),
    one: la("if (size == 1) return frac(1, 1);"),
    trans: la("adj[j][i] = cofactor(A, size, i, j);"),
    det: [la("for (int j = 0; j < size; j++)"), la("d = fadd(d, fmul(A[0][j], adj[j][0]));")],
    zero: la("if (isZero(d)) return 0;"),
    inv: la("inv[i][j] = fdiv(adj[i][j], d);"),
    cDet: lc("Frac d = det(A, size);"),
    cZero: lc("if (isZero(d)) return 0;"),
    cRep: lc("Ai[r][c] = (c == i) ? b[r] : A[r][c];"),
    cX: lc("x[i] = fdiv(det(Ai, size), d);"),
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
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const P = (x) => (x.n < 0 || x.d !== 1 ? `(${S(x)})` : S(x));   // 乘式裡加括號
  const SUB = (k) => String(k).split("").map((c) => "₀₁₂₃₄₅₆₇₈₉"[+c]).join("");

  const minorOf = (M, r, c) => M.filter((_, i) => i !== r).map((row) => row.filter((_, j) => j !== c));
  function det(M) {
    if (M.length === 1) return M[0][0];
    return M[0].reduce((d, a, c) => { const t = mul(a, det(minorOf(M, 0, c))); return c % 2 ? sub(d, t) : add(d, t); }, F(0));
  }
  function rankOf(M) {
    const U = M.map((r) => r.slice()), m = U.length, n = U[0].length;
    let r = 0;
    for (let c = 0; c < n && r < m; c++) {
      let p = r; while (p < m && isZ(U[p][c])) p++;
      if (p === m) continue;
      [U[p], U[r]] = [U[r], U[p]];
      for (let i = r + 1; i < m; i++) { const f = div(U[i][c], U[r][c]); U[i] = U[i].map((x, j) => sub(x, mul(f, U[r][j]))); }
      r++;
    }
    return r;
  }
  const matStr = (M) => "[" + M.map((r) => r.map(S).join(" ")).join("; ") + "]";
  // 行列式的展開過程（一行字）
  function detText(M) {
    const n = M.length;
    if (n === 1) return `${S(M[0][0])}`;
    if (n === 2) return `${P(M[0][0])}·${P(M[1][1])} − ${P(M[0][1])}·${P(M[1][0])}`;
    return M[0].map((a, c) => `${c === 0 ? "" : c % 2 ? " − " : " + "}${P(a)}·${P(det(minorOf(M, 0, c)))}`).join("");
  }

  // ---------- 輸入 ----------
  function parseMatrix(text) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 2 || rows.length > 3) return "請輸入 2×2 或 3×3 的方陣，列與列之間用分號 ; 隔開（例如 1 2; 3 4）。";
    const M = [];
    for (const r of rows) {
      const row = [];
      for (const t of r.split(/[\s,]+/).filter(Boolean)) {
        if (!/^[+-]?\d+$/.test(t) || Math.abs(+t) > 9) return `「${esc(t)}」不是 −9～9 的整數。`;
        row.push(F(+t));
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M.length)) return `伴隨矩陣和 Cramer 法則都只對<b>方陣</b>有定義：你輸入了 ${M.length} 列，每一列也要剛好 ${M.length} 個數。`;
    return M;
  }
  function parseVec(text, n) {
    const t = text.trim().split(/[\s,;]+/).filter(Boolean);
    if (t.length !== n) return `b 要有 ${n} 個數（和 A 的列數相同），你輸入了 ${t.length} 個。`;
    const v = [];
    for (const s of t) {
      if (!/^[+-]?\d+$/.test(s) || Math.abs(+s) > 30) return `b 的「${esc(s)}」不是 −30～30 的整數。`;
      v.push(F(+s));
    }
    return v;
  }
  const tooLong = (frames) => frames.flatMap((f) => f.nodes).map((nd) => nd.label).find((s) => s && s.length > 6);
  function failer(player) {
    return (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
  }
  const box = (id, label, x, y, state, w, h) => ({ id, label, shape: "box", x, y, w: w || 44, h: h || 34, state: state || "default" });

  // ===================================================================
  // 動畫 1：伴隨矩陣與反矩陣
  // ===================================================================
  register("adjugate-steps", function (root) {
    const W = 540, H = 260;
    const player = new Player(root, {
      title: "Adjugate and Inverse 伴隨矩陣與反矩陣",
      width: W, height: H, code: CODE_ADJ,
      legend: [["active", "目前這一格 a_ij"], ["muted", "劃掉的列與行"], ["compare", "子矩陣／正在相乘的列"], ["new", "剛算出來"], ["found", "det A／驗算成立"]],
    });
    const GX = 54, GY = 44, Y0 = 70, XS = [40, 214, 388];
    const cx = (k, j) => XS[k] + j * GX, cy = (i) => Y0 + i * GY;
    let tag = "";

    // o: { A, aSt, midKey, mid, midSt, midTitle, adj, adjSt, info }
    function frame(caption, line, o) {
      const n = o.A.length, nodes = [], labels = [];
      const grid = (k, key, vals, st) => vals && vals.forEach((row, i) => row.forEach((v, j) =>
        nodes.push(box(tag + key + i + j, v === null ? "" : typeof v === "string" ? v : S(v), cx(k, j), cy(i), st ? st(i, j) : "default", 50))));
      grid(0, "a", o.A, o.aSt);
      grid(1, o.midKey, o.mid, o.midSt);
      grid(2, "j", o.adj, o.adjSt);
      const mid = (k) => (cx(k, 0) + cx(k, n - 1)) / 2;
      labels.push({ id: "t0", x: mid(0), y: Y0 - 38, text: "A", cls: "title" });
      labels.push({ id: "t1", x: mid(1), y: Y0 - 38, text: o.midTitle, cls: "title" });
      labels.push({ id: "t2", x: mid(2), y: Y0 - 38, text: "adj(A) = Cᵀ", cls: "title" });
      const by = cy(n - 1) + 56;
      (o.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 24, y: by + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }

    function run(A) {
      tag = Math.random().toString(36).slice(2, 6) + "_";
      const n = A.length, r = new Recorder();
      player.resize(W, cy(n - 1) + 56 + 26 + 24);   // 資訊列最多 2 行
      const sign = (i, j) => ((i + j) % 2 ? "−" : "+");
      const C = A.map((row, i) => row.map((_, j) => null));
      const cGrid = () => C.map((row, i) => row.map((v, j) => (v === null ? sign(i, j) : v)));
      const cSt = (hl) => (i, j) => (hl && hl(i, j)) || (C[i][j] === null ? "ghost" : "default");
      const empty = A.map((row) => row.map(() => null));
      const base = { A, midKey: "c", midTitle: "C（餘因子矩陣）", adj: empty, adjSt: () => "ghost" };

      r.push(frame(`先把餘因子的<b>正負號棋盤</b>寫在 C 的格子裡：位置 (i, j) 的符號是 (−1)<sup>i+j</sup>，左上角 +，往右往下交錯。接下來逐格計算 C<sub>ij</sub>，最後把 C 轉置就是 adj(A)。`, null,
        Object.assign({}, base, { mid: cGrid(), midSt: cSt() })));

      // (1) 逐格算餘因子
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const sub_ = (ii, jj) => SUB(ii + 1) + SUB(jj + 1);
        let info, cap, line;
        const M = minorOf(A, i, j), m = det(M);
        C[i][j] = (i + j) % 2 ? mul(F(-1), m) : m;
        const sg = (i + j) % 2 ? "−1" : "+1";
        info = [[`M${sub_(i, j)} = det${matStr(M)} = ${n === 2 ? S(m) : `${detText(M)} = ${S(m)}`}`, ""],
          [`C${sub_(i, j)} = (−1)^(${i + 1}+${j + 1}) · M${sub_(i, j)} = (${sg}) · ${P(m)} = ${S(C[i][j])}`, "strong"]];
        cap = `C<sub>${i + 1}${j + 1}</sub>：劃掉 A 的<b>第 ${i + 1} 列、第 ${j + 1} 行</b>（灰色），剩下的${n === 2 ? "一格" : " 2×2 子矩陣"}（藍色）的行列式是子行列式 M<sub>${i + 1}${j + 1}</sub> = ${S(m)}。位置 (${i + 1}, ${j + 1}) 的符號是 ${sign(i, j)}，所以 C<sub>${i + 1}${j + 1}</sub> = ${S(C[i][j])}。`;
        line = [LN.minor[0], LN.minor[1], LN.sign];
        r.push(frame(cap, line, Object.assign({}, base, {
          aSt: (ii, jj) => (ii === i && jj === j ? "active" : ii === i || jj === j ? "muted" : "compare"),
          mid: cGrid(), midSt: cSt((ii, jj) => (ii === i && jj === j ? "new" : null)), info,
        })));
      }

      // (2) 轉置：C 的第 i 列 → adj 的第 i 行
      const adj = empty.map((row) => row.slice());
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) adj[j][i] = C[i][j];
        const rowTxt = C[i].map(S).join(", ");
        r.push(frame(`轉置：C 的<b>第 ${i + 1} 列</b> (${rowTxt}) 放到 adj(A) 的<b>第 ${i + 1} 行</b>。程式寫成 adj[j][i] = C<sub>ij</sub>${i === 0 ? "；忘了轉置是最常見的錯，非對稱矩陣的 C 和 Cᵀ 不一樣" : ""}。`, LN.trans,
          Object.assign({}, base, { mid: cGrid(), midSt: (ii) => (ii === i ? "active" : "default"),
            adj: adj.map((row) => row.slice()), adjSt: (ii, jj) => (jj === i ? "new" : adj[ii][jj] === null ? "ghost" : "default") })));
      }

      // (3) det A：第 1 列 × 自己的餘因子
      const d = A[0].reduce((s, a, j) => add(s, mul(a, C[0][j])), F(0));
      const dTxt = A[0].map((a, j) => `${P(a)}·${P(C[0][j])}`).join(" + ");
      const full = Object.assign({}, base, { mid: C, adj, adjSt: () => "default" });
      r.push(frame(`det A 順便得到：<b>第 1 列的元素 × 第 1 列自己的餘因子</b>，就是沿第 1 列的餘因子展開。det A = ${dTxt} = <b>${S(d)}</b>。`, LN.det,
        Object.assign({}, full, { aSt: (i) => (i === 0 ? "compare" : "default"), midSt: (i) => (i === 0 ? "compare" : "default"),
          info: [[`det A = ${dTxt} = ${S(d)}`, "strong"]] })));

      // (4) 驗證 A·adj(A) = det(A) I
      const Pm = A.map((row, i) => adj[0].map((_, j) => row.reduce((s, a, k) => add(s, mul(a, adj[k][j])), F(0))));
      const ok = Pm.every((row, i) => row.every((v, j) => eq(v, i === j ? d : F(0))));
      const prodTxt = (i, j) => A[i].map((a, k) => `${P(a)}·${P(adj[k][j])}`).join(" + ");
      const pv = { A, adj, adjSt: () => "default", midKey: "p", midTitle: "A·adj(A)" };
      r.push(frame(`驗算 A·adj(A)。<b>對角線</b> (1, 1)：A 的第 1 列 × adj 的第 1 行 = 第 1 列 × <b>自己的</b>餘因子 = 沿第 1 列展開 = det A = ${S(d)}。每個對角線位置都一樣是 det A。`, LN.det,
        Object.assign({}, pv, { mid: Pm.map((row, i) => row.map((v, j) => (i === j ? v : null))), midSt: (i, j) => (i === j ? "found" : "ghost"),
          aSt: (i) => (i === 0 ? "compare" : "default"), adjSt: (i, j) => (j === 0 ? "compare" : "default"),
          info: [[`(1, 1)：${prodTxt(0, 0)} = ${S(Pm[0][0])} = det A`, "strong"]] })));
      r.push(frame(`<b>非對角線</b> (1, 2)：A 的第 1 列 × adj 的第 2 行 = 第 1 列 × <b>第 2 列的</b>餘因子。這等於「把第 2 列換成第 1 列」的矩陣的行列式，那個矩陣有兩列相同，所以是 0。全部算完：A·adj(A) = ${S(d)}·I${ok ? "（成立）" : "（不該發生）"}。`, LN.inv,
        Object.assign({}, pv, { mid: Pm, midSt: (i, j) => (i === j ? "found" : i === 0 && j === 1 ? "new" : "muted"),
          aSt: (i) => (i === 0 ? "compare" : "default"), adjSt: (i, j) => (j === 1 ? "compare" : "default"),
          info: [[`(1, 2)：${prodTxt(0, 1)} = ${S(Pm[0][1])}（兩列相同的行列式）`, "strong"], [`A·adj(A) = det(A)·I = ${S(d)}·I`, "strong"]] })));

      // (5) 反矩陣
      if (isZ(d)) {
        const rk = rankOf(A), rka = rankOf(adj);
        r.push(frame(`det A = 0：A·adj(A) = 0·I = 0，<b>A 沒有反矩陣</b>（程式在這裡 return 0）。但 adj(A) 還是算得出來：rank A = ${rk}，rank(adj A) = ${rka}${rk === n - 1 ? "（rank A = n − 1 時 adj 的秩一定是 1，它的每一行都是 Ax = 0 的解）" : rk <= n - 2 ? "（rank A ≤ n − 2 時所有 (n − 1) 階子式都是 0，adj = 0）" : ""}。`, LN.zero,
          Object.assign({}, pv, { mid: Pm, midSt: () => "muted", info: [["det A = 0 → A⁻¹ 不存在", "warn"], [`rank A = ${rk}，rank(adj A) = ${rka}`, ""]] })));
      } else {
        const inv = adj.map((row) => row.map((v) => div(v, d)));
        const allInt = inv.every((row) => row.every((v) => v.d === 1));
        r.push(frame(`A·adj(A) = ${S(d)}·I，兩邊除以 ${S(d)} 就是 A·(adj(A)/${P(d)}) = I，所以 <b>A⁻¹ = adj(A) / det A</b>，每一格除以 ${S(d)}。${allInt ? `這裡 det A = ${S(d)}，除完還是整數：整數矩陣的反矩陣是整數矩陣 ⇔ det = ±1。` : ""}`, LN.inv,
          { A, adj, adjSt: () => "compare", midKey: "v", midTitle: "A⁻¹ = adj(A)/det A", mid: inv, midSt: () => "found",
            info: [[`A⁻¹ = (1/${P(d)})·adj(A)`, "strong"], [allInt ? "det A = ±1，所以 A⁻¹ 全是整數" : `A⁻¹ 的 (i, j) 元素 = C_ji / det A（注意下標對調）`, ""]] }));
      }
      return r.frames;
    }

    const PRESETS = {
      "3×3 例": "1 2 3; 1 0 1; 2 2 1",
      "2×2": "4 3; 1 2",
      "det = 1": "2 1 0; 3 2 1; 1 1 2",
      "奇異（rank 2）": "1 2 1; 2 4 3; 3 6 4",
    };
    const fail = failer(player);
    const input = ui.input(player, { placeholder: "例如 1 2; 3 4", value: PRESETS["3×3 例"], width: 190 });
    const go = () => {
      const A = parseMatrix(input.value);
      if (typeof A === "string") return fail(input, A);
      const frames = run(A);
      const long = tooLong(frames);
      if (long) return fail(input, `過程中會出現 ${esc(long)} 這種太長的數字，格子放不下，請換數字小一點的矩陣。`);
      player.load(frames);
    };
    ui.button(player, "求 adj 與 A⁻¹", go);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { input.value = PRESETS[k]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run(parseMatrix(PRESETS["3×3 例"]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [1 2 3; 1 0 1; 2 2 1]，逐格算 9 個餘因子，轉置成 adj(A)，驗證 A·adj(A) = 6I，得到 A⁻¹ = adj(A)/6。也可以輸入自己的 2×2 或 3×3 整數矩陣（−9～9，列用 ; 隔開）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：Cramer 法則
  // ===================================================================
  register("cramer-steps", function (root) {
    const W = 460, H = 250;
    const player = new Player(root, {
      title: "Cramer's Rule Cramer 法則",
      width: W, height: H, code: CODE_CR,
      legend: [["compare", "A 的元素"], ["new", "換進來的 b"], ["found", "算出的 xᵢ／驗算成立"], ["ghost", "還沒算"]],
    });
    const GX = 50, GY = 44, Y0 = 70, X0 = 46, XB = 260, XX = 390;
    const cx = (j) => X0 + j * GX, cy = (i) => Y0 + i * GY;
    let tag = "";

    // o: { col（換成 b 的行，-1 表示沒有）, aSt, x（已算出的 x）, xSt, title, info }
    function frame(caption, line, A, b, o) {
      const n = A.length, nodes = [], labels = [];
      A.forEach((row, i) => row.forEach((v, j) => {
        if (j === o.col) return;
        nodes.push(box(tag + "a" + i + j, S(v), cx(j), cy(i), o.aSt ? o.aSt(i, j) : "default"));
      }));
      b.forEach((v, i) => {
        if (o.col >= 0) {
          nodes.push(box(tag + "b" + i, S(v), cx(o.col), cy(i), "new"));
          nodes.push(box(tag + "g" + i, S(v), XB, cy(i), "muted"));
        } else nodes.push(box(tag + "b" + i, S(v), XB, cy(i), o.bSt || "default"));
      });
      b.forEach((_, i) => {
        const v = o.x[i];
        nodes.push(box(tag + "x" + i, v ? S(v) : "", XX, cy(i), v ? (o.xSt ? o.xSt(i) : "found") : "ghost", 62));
        labels.push({ id: "xl" + i, x: XX - 40, y: cy(i), text: `x${SUB(i + 1)} =`, anchor: "end" });
      });
      labels.push({ id: "t0", x: (cx(0) + cx(n - 1)) / 2, y: Y0 - 38, text: o.title, cls: "title" });
      labels.push({ id: "t1", x: XB, y: Y0 - 38, text: "b", cls: "title" });
      labels.push({ id: "t2", x: XX - 20, y: Y0 - 38, text: "解 x", cls: "title" });
      const by = cy(n - 1) + 56;
      (o.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 24, y: by + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }

    function run(A, b) {
      tag = Math.random().toString(36).slice(2, 6) + "_";
      const n = A.length, r = new Recorder(), x = b.map(() => null);
      player.resize(W, cy(n - 1) + 56 + 26 * (n - 1) + 24);   // 資訊列最多 n 行
      const base = { col: -1, x, title: "A" };
      const eqs = A.map((row, i) => row.map((a, j) => `${j === 0 ? "" : " + "}${P(a)}x${SUB(j + 1)}`).join("") + ` = ${S(b[i])}`);
      r.push(frame(`要解 Ax = b（${n} 個方程式、${n} 個未知數）。Cramer 法則：先算 det A；如果不是 0，每個 x<sub>i</sub> 都是「把 A 的第 i 行換成 b」的行列式除以 det A。`, null, A, b,
        Object.assign({}, base, { info: eqs.slice(0, 3).map((s) => [s, ""]) })));
      const d = det(A);
      r.push(frame(`det A = ${detText(A)} = <b>${S(d)}</b>${isZ(d) ? "。" : " ≠ 0，A 可逆，方程組恰有一組解，Cramer 法則可以用。"}`, LN.cDet, A, b,
        Object.assign({}, base, { aSt: () => "compare", info: [[`det A = ${detText(A)} = ${S(d)}`, isZ(d) ? "warn" : "strong"]] })));
      if (isZ(d)) {
        const aug = A.map((row, i) => row.concat([b[i]]));
        const rA = rankOf(A), rAb = rankOf(aug);
        const Ad = b.map((_, i) => det(A.map((row, rr) => row.map((v, c) => (c === i ? b[rr] : v)))));
        const allZ = Ad.every(isZ);
        r.push(frame(`det A = 0，<b>Cramer 法則不適用</b>（程式在這裡 return 0），因為公式要除以 det A。這時只能用消去法判斷：rank A = ${rA}、rank [A | b] = ${rAb}，所以方程組${rA === rAb ? "有無限多組解" : "無解"}。${allZ ? "注意這裡每個 det(Aᵢ) 也都是 0，但這不保證有無限多組解。" : "這裡有 det(Aᵢ) ≠ 0，一定無解。"}`, LN.cZero, A, b,
          Object.assign({}, base, { aSt: () => "muted", info: [["det A = 0 → 不能用 Cramer", "warn"], [`det(Aᵢ) = ${Ad.map(S).join(", ")}；rank A = ${rA}，rank [A|b] = ${rAb} → ${rA === rAb ? "無限多組解" : "無解"}`, ""]] })));
        return r.frames;
      }
      for (let i = 0; i < n; i++) {
        const Ai = A.map((row, rr) => row.map((v, c) => (c === i ? b[rr] : v)));
        r.push(frame(`A${SUB(i + 1)}：把 A 的<b>第 ${i + 1} 行</b>換成 b（紫色），其他行不動。`, LN.cRep, A, b,
          Object.assign({}, base, { col: i, title: `A${SUB(i + 1)}`, info: [[`A${SUB(i + 1)} = ${matStr(Ai)}`, ""]] })));
        const di = det(Ai);
        x[i] = div(di, d);
        r.push(frame(`det(A${SUB(i + 1)}) = ${detText(Ai)} = ${S(di)}，所以 x<sub>${i + 1}</sub> = det(A${SUB(i + 1)}) / det A = ${S(di)} / ${S(d)} = <b>${S(x[i])}</b>。`, LN.cX, A, b,
          Object.assign({}, base, { col: i, title: `A${SUB(i + 1)}`, x: x.slice(), xSt: (k) => (k === i ? "new" : "found"),
            info: [[`det(A${SUB(i + 1)}) = ${detText(Ai)} = ${S(di)}`, ""], [`x${SUB(i + 1)} = ${S(di)} / ${S(d)} = ${S(x[i])}`, "strong"]] })));
      }
      const chk = A.map((row) => row.reduce((s, a, j) => add(s, mul(a, x[j])), F(0)));
      const ok = chk.every((v, i) => eq(v, b[i]));
      r.push(frame(`代回驗算：A 的每一列乘上 x，都要等於 b 的對應元素。${ok ? "全部成立" : "不成立（不該發生）"}，x = (${x.map(S).join(", ")})。`, null, A, b,
        Object.assign({}, base, { x: x.slice(), bSt: ok ? "found" : "removed", aSt: () => "compare",
          info: A.slice(0, 3).map((row, i) => [row.map((a, j) => `${P(a)}·${P(x[j])}`).join(" + ") + ` = ${S(chk[i])}${eq(chk[i], b[i]) ? "（成立）" : "（不成立）"}`, ""]) })));
      return r.frames;
    }

    const PRESETS = {
      "3×3 例": ["1 2 3; 1 0 1; 2 2 1", "5 3 2"],
      "2×2": ["3 1; 1 2", "5 5"],
      "分數解": ["2 1 1; 1 3 2; 1 0 2", "1 2 3"],
      "det = 0": ["1 1 1; 1 1 1; 1 1 1", "1 2 3"],
    };
    const fail = failer(player);
    const input = ui.input(player, { placeholder: "A：例如 1 2; 3 4", value: PRESETS["3×3 例"][0], width: 170 });
    const bIn = ui.input(player, { placeholder: "b：例如 5 6", value: PRESETS["3×3 例"][1], width: 90 });
    const go = () => {
      const A = parseMatrix(input.value);
      if (typeof A === "string") return fail(input, A);
      const b = parseVec(bIn.value, A.length);
      if (typeof b === "string") return fail(bIn, b);
      const frames = run(A, b);
      const long = tooLong(frames);
      if (long) return fail(input, `過程中會出現 ${esc(long)} 這種太長的數字，格子放不下，請換數字小一點的矩陣。`);
      player.load(frames);
    };
    ui.button(player, "Cramer 解", go);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { input.value = PRESETS[k][0]; bIn.value = PRESETS[k][1]; go(); }, "ghost"));
    [input, bIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = run(parseMatrix(PRESETS["3×3 例"][0]), parseVec(PRESETS["3×3 例"][1], 3));
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [1 2 3; 1 0 1; 2 2 1]、b = (5, 3, 2)，det A = 6，依序把第 1、2、3 行換成 b，得到 x = (1, −1, 2)。也可以在左邊輸入 A（2×2 或 3×3，列用 ; 隔開）、右邊輸入 b。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const mat = (k, x0, y0, M, hl, g = 50, gy = 42) => M.flatMap((row, i) => row.map((v, j) => box(k + i + "_" + j, v, x0 + j * g, y0 + i * gy, hl(i, j) || "default", 42, 32)));

  // 圖 1：借別列的餘因子 = 兩列相同的行列式 = 0
  figure("cramer-adjugate-alien", () => {
    const A = [["1", "2", "3"], ["1", "0", "1"], ["2", "2", "1"]];
    const B = [["1", "2", "3"], ["1", "2", "3"], ["2", "2", "1"]];
    const nodes = mat("a", 50, 70, A, (i) => (i === 0 ? "compare" : i === 1 ? "muted" : null))
      .concat(mat("b", 440, 70, B, (i) => (i === 0 ? "compare" : i === 1 ? "new" : null)));
    return {
      width: 660, height: 290, nodes,
      labels: [
        { id: "t1", x: 100, y: 26, text: "A（det = 6）", cls: "strong" },
        { id: "t2", x: 490, y: 26, text: "A′：第 2 列換成第 1 列", cls: "strong" },
        { id: "r1", x: 200, y: 70, text: "第 1 列 (1, 2, 3)", anchor: "start" },
        { id: "r2", x: 200, y: 104, text: "第 2 列的餘因子：", anchor: "start" },
        { id: "r2b", x: 200, y: 128, text: "C₂₁ = 4、C₂₂ = −5", anchor: "start" },
        { id: "r2c", x: 200, y: 152, text: "C₂₃ = 2", anchor: "start" },
        { id: "ar", x: 395, y: 112, text: "→", cls: "title" },
        { id: "b1", x: 582, y: 91, text: "兩列相同", anchor: "start", cls: "warn" },
        { id: "n1", x: 330, y: 214, text: "C₂ⱼ 只用到第 1、3 列（第 2 列被劃掉），所以 A 和 A′ 的第 2 列餘因子完全一樣", anchor: "middle" },
        { id: "n2", x: 330, y: 242, text: "1·4 + 2·(−5) + 3·2 = 0 = det A′（沿 A′ 的第 2 列展開）", anchor: "middle", cls: "strong" },
        { id: "n3", x: 330, y: 270, text: "換成用自己的第 2 列 (1, 0, 1)：1·4 + 0·(−5) + 1·2 = 6 = det A", anchor: "middle" },
      ],
    };
  });

  // 圖 2：A → C → adj(A) = Cᵀ
  figure("cramer-adjugate-pipeline", () => {
    const A = [["1", "2", "3"], ["1", "0", "1"], ["2", "2", "1"]];
    const C = [["−2", "1", "2"], ["4", "−5", "2"], ["2", "2", "−2"]];
    const J = [["−2", "4", "2"], ["1", "−5", "2"], ["2", "2", "−2"]];
    const hl = (a, b) => (i, j) => (i === a[0] && j === a[1] ? "active" : i === b[0] && j === b[1] ? "visited" : null);
    const nodes = mat("a", 40, 70, A, (i, j) => (i === 0 || j === 1 ? (i === 0 && j === 1 ? "active" : "muted") : "compare"))
      .concat(mat("c", 266, 70, C, hl([0, 1], [1, 0])))
      .concat(mat("j", 492, 70, J, hl([1, 0], [0, 1])));
    return {
      width: 660, height: 300, nodes,
      labels: [
        { id: "t1", x: 90, y: 26, text: "A", cls: "strong" },
        { id: "t2", x: 316, y: 26, text: "C（餘因子矩陣）", cls: "strong" },
        { id: "t3", x: 542, y: 26, text: "adj(A) = Cᵀ", cls: "strong" },
        { id: "a1", x: 203, y: 112, text: "→", cls: "title" },
        { id: "a2", x: 429, y: 112, text: "→", cls: "title" },
        { id: "s1", x: 203, y: 140, text: "逐格", anchor: "middle" },
        { id: "s2", x: 429, y: 140, text: "轉置", anchor: "middle" },
        { id: "n1", x: 330, y: 206, text: "C₁₂：劃掉第 1 列、第 2 行，M₁₂ = det[1 1; 2 1] = −1，符號 −，C₁₂ = 1", anchor: "middle" },
        { id: "n2", x: 330, y: 234, text: "轉置後 C₁₂ = 1（橘）跑到 adj 的 (2, 1)，C₂₁ = 4（青）跑到 (1, 2)", anchor: "middle" },
        { id: "n3", x: 330, y: 262, text: "A⁻¹ = adj(A)/det A = adj(A)/6", anchor: "middle", cls: "strong" },
      ],
    };
  });

  // 圖 3：Cramer 的幾何意義（面積比）
  figure("cramer-adjugate-geometry", () => {
    const U = 26;
    const L = { x: 80, y: 230 }, R = { x: 370, y: 230 };
    const nodes = [], edges = [], labels = [];
    const pt = (o, a, b) => [o.x + a * U, o.y - b * U];
    const dot = (id, x, y, st) => ({ id, label: "", x, y, r: 4, state: st || "default" });
    const poly = (k, o, vs, st, dashed) => {
      vs.forEach(([a, b], i) => { const [x, y] = pt(o, a, b); nodes.push(dot(k + i, x, y, st)); });
      vs.forEach((_, i) => edges.push({ from: k + i, to: k + ((i + 1) % vs.length), state: st, dashed: !!dashed }));
    };
    poly("p", L, [[0, 0], [3, 1], [4, 3], [1, 2]], "compare");
    poly("d", R, [[0, 0], [3, 1], [5, 5], [2, 4]], "muted", true);
    poly("q", R, [[0, 0], [3, 1], [8, 6], [5, 5]], "active");
    labels.push(
      { id: "t1", x: 180, y: 30, text: "a₁、a₂ 張成：面積 |det A| = 5", cls: "strong" },
      { id: "c1", x: L.x + 3 * U + 10, y: L.y - 1 * U + 16, text: "a₁ = (3, 1)", anchor: "start" },
      { id: "c2", x: L.x + 1 * U - 8, y: L.y - 2 * U - 14, text: "a₂ = (1, 2)", anchor: "middle" },
      { id: "t2", x: R.x + 4 * U, y: 30, text: "a₁、b 張成：面積 |det A₂| = 10", cls: "strong" },
      { id: "c3", x: R.x + 5 * U - 12, y: R.y - 5 * U - 12, text: "b = (5, 5)", anchor: "end" },
      { id: "c4", x: R.x + 2 * U - 10, y: R.y - 4 * U - 10, text: "2a₂", anchor: "end" },
      { id: "n1", x: 330, y: 262, text: "b = 1·a₁ + 2·a₂；a₁ 方向的分量只是推移（虛線→實線面積不變），所以 x₂ = 10 / 5 = 2", anchor: "middle" },
    );
    return { width: 660, height: 280, nodes, edges, labels };
  });
})();
