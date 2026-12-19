/* =====================================================================
   Quadratic Forms and Positive Definite Matrices（二次型與正定矩陣）主題的視覺化
   - pd-test    : 輸入 2×2 或 3×3 矩陣（可用分數；不對稱時先取 (M + Mᵀ)/2），依序用
                  ① leading principal minors（Sylvester）② 不換列消去的 pivot（LDLᵀ）
                  ③ 所有 principal minors ④ 特徵值正負（特徵多項式係數變號）⑤ Cholesky
                  判斷正定性，下方對照表逐格填滿，最後比對五種結論
   - pd-contour : 輸入 ax₁² + bx₁x₂ + cx₂² 的係數，組出對稱矩陣（交叉項平分），畫主軸方向與
                  xᵀAx = 1 的圖形（橢圓／雙曲線／兩條平行線／空集合）
   - 靜態圖：四種定號的等高線、半正定陷阱（leading minors 都 ≥ 0 卻不是半正定）
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/extract_code.py 從 code/linear-algebra/positive-definite.c 原封不動抽出
  const CODE1 = [
    "void symPart(Frac M[MAXN][MAXN], Frac A[MAXN][MAXN]) {   /* A = (M + Mᵀ)/2：xᵀMx = xᵀAx */",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++) A[i][j] = fdiv(fadd(M[i][j], M[j][i]), frac(2, 1));",
    "}",
    "",
    "void leadingMinors(Frac A[MAXN][MAXN], Frac D[MAXN]) {   /* D[k-1] = 左上角 k×k 的行列式 */",
    "  const int idx[MAXN] = { 0, 1, 2 };",
    "  for (int k = 1; k <= n; k++) D[k - 1] = minorDet(A, idx, k);",
    "}",
    "",
    "int sylvester(Frac D[MAXN]) {                  /* 只看 leading minors 能下的結論 */",
    "  int allPos = 1, alternate = 1;",
    "  for (int k = 0; k < n; k++) {",
    "    if (isZero(D[k])) return UNKNOWN;          /* 有 0 就不能下結論（可能半定，也可能不定） */",
    "    if (sgn(D[k]) < 0) allPos = 0;",
    "    if (sgn(D[k]) != (k % 2 == 0 ? -1 : 1)) alternate = 0;   /* 負定：D₁ < 0、D₂ > 0、D₃ < 0 */",
    "  }",
    "  if (allPos) return POS_DEF;",
    "  if (alternate) return NEG_DEF;",
    "  return INDEFINITE;                           /* 都不是 0、又不符合兩種型態 ⇒ 不定 */",
    "}",
    "",
    "int ldlt(Frac A[MAXN][MAXN], Frac L[MAXN][MAXN], Frac p[MAXN]) {   /* 回傳成功的 pivot 個數 */",
    "  Frac U[MAXN][MAXN];",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++) { U[i][j] = A[i][j]; L[i][j] = frac(i == j, 1); }",
    "  for (int k = 0; k < n; k++) {",
    "    if (isZero(U[k][k])) return k;             /* 0 pivot：不換列就做不下去，換列會破壞對稱 */",
    "    p[k] = U[k][k];",
    "    for (int i = k + 1; i < n; i++) {",
    "      L[i][k] = fdiv(U[i][k], U[k][k]);        /* 乘數 lᵢₖ，也是 L 的元素 */",
    "      for (int j = k; j < n; j++) U[i][j] = fsub(U[i][j], fmul(L[i][k], U[k][j]));",
    "    }",
    "  }",
    "  return n;                                    /* p[k] = D_{k+1} / D_k：pivot 全正 ⟺ leading minors 全正 */",
    "}",
    "",
    "int semiTest(Frac A[MAXN][MAXN]) {             /* bit 1：半正定，bit 2：半負定 */",
    "  int psd = 1, nsd = 1;",
    "  for (int mask = 1; mask < (1 << n); mask++) {",
    "    int idx[MAXN], k = 0;",
    "    for (int i = 0; i < n; i++)",
    "      if (mask >> i & 1) idx[k++] = i;         /* 列與行取同一組 index */",
    "    int s = sgn(minorDet(A, idx, k));",
    "    if (s < 0) psd = 0;                        /* 半正定：每個 principal minor ≥ 0 */",
    "    if (s * (k % 2 ? -1 : 1) < 0) nsd = 0;     /* 半負定：k 階的乘上 (−1)ᵏ 後 ≥ 0 */",
    "  }",
    "  return psd | nsd << 1;",
    "}",
    "",
    "void eigenSigns(Frac A[MAXN][MAXN], int *pos, int *neg, int *zero) {",
    "  Frac E[MAXN + 1];                            /* E[k] = 所有 k 階 principal minors 的和 */",
    "  for (int k = 0; k <= n; k++) E[k] = frac(k == 0, 1);",
    "  for (int mask = 1; mask < (1 << n); mask++) {",
    "    int idx[MAXN], k = 0;",
    "    for (int i = 0; i < n; i++)",
    "      if (mask >> i & 1) idx[k++] = i;",
    "    E[k] = fadd(E[k], minorDet(A, idx, k));",
    "  }",
    "  /* det(λI − A) = λⁿ − E₁λⁿ⁻¹ + E₂λⁿ⁻² − ⋯，根全是實數時，係數變號數 = 正根個數 */",
    "  int last = 1, lastNeg = 1;",
    "  *pos = *neg = 0;",
    "  for (int k = 1; k <= n; k++) {",
    "    if (isZero(E[k])) continue;",
    "    int s = sgn(E[k]) * (k % 2 ? -1 : 1);      /* λ^{n−k} 的係數是 (−1)ᵏ E_k */",
    "    if (s != last) (*pos)++;",
    "    last = s;",
    "    if (sgn(E[k]) != lastNeg) (*neg)++;        /* 代 −λ：係數變成 E_k（同號），變號數 = 負根個數 */",
    "    lastNeg = sgn(E[k]);",
    "  }",
    "  *zero = n - *pos - *neg;",
    "}",
    "",
    "int cholesky(double A[MAXN][MAXN], double R[MAXN][MAXN]) {   /* 不是正定就回傳 0 */",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++) R[i][j] = 0;",
    "  for (int j = 0; j < n; j++) {",
    "    double s = A[j][j];",
    "    for (int k = 0; k < j; k++) s -= R[k][j] * R[k][j];",
    "    if (s <= 1e-12) return 0;                  /* 要開根號的數必須 > 0，否則 A 不是正定 */",
    "    R[j][j] = sqrt(s);                         /* r_jj = √(a_jj − Σ r_kj²) */",
    "    for (int i = j + 1; i < n; i++) {",
    "      double t = A[j][i];",
    "      for (int k = 0; k < j; k++) t -= R[k][j] * R[k][i];",
    "      R[j][i] = t / R[j][j];                   /* r_ji = (a_ji − Σ r_kj r_ki) / r_jj */",
    "    }",
    "  }",
    "  return 1;",
    "}"
  ];
  const CODE2 = [
    "const char *conicType(Frac A[MAXN][MAXN]) {",
    "  int pos, neg, zero;",
    "  eigenSigns(A, &pos, &neg, &zero);",
    "  if (pos == 2) return \"橢圓\";                /* λ₁, λ₂ > 0：λ₁y₁² + λ₂y₂² = 1 */",
    "  if (pos == 1 && neg == 1) return \"雙曲線\";   /* 一正一負 */",
    "  if (pos == 1) return \"兩條平行線\";          /* λ₁ > 0、λ₂ = 0：y₁ = ±1/√λ₁ */",
    "  return \"空集合\";                            /* 沒有正特徵值：xᵀAx ≤ 0 */",
    "}"
  ];
  const lnOf = (CODE) => (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const ln = lnOf(CODE1), ln2 = lnOf(CODE2);
  const LN = {
    sym: ln("A[i][j] = fdiv(fadd(M[i][j], M[j][i]), frac(2, 1));"),
    lead: ln("for (int k = 1; k <= n; k++) D[k - 1] = minorDet(A, idx, k);"),
    sylZero: ln("if (isZero(D[k])) return UNKNOWN;"),
    sylPD: ln("if (allPos) return POS_DEF;"),
    sylND: ln("if (alternate) return NEG_DEF;"),
    sylIN: ln("return INDEFINITE;"),
    piv0: ln("if (isZero(U[k][k])) return k;"),
    pivp: ln("p[k] = U[k][k];"),
    elim: [ln("L[i][k] = fdiv(U[i][k], U[k][k]);"), ln("U[i][j] = fsub(U[i][j], fmul(L[i][k], U[k][j]));")],
    pivDone: ln("pivot 全正 ⟺ leading minors 全正"),
    semiS: ln("int s = sgn(minorDet(A, idx, k));"),
    semiP: ln("if (s < 0) psd = 0;"),
    semiN: ln("if (s * (k % 2 ? -1 : 1) < 0) nsd = 0;"),
    semiRet: ln("return psd | nsd << 1;"),
    eigE: ln("E[k] = fadd(E[k], minorDet(A, idx, k));"),
    eigCnt: [ln("if (s != last) (*pos)++;"), ln("if (sgn(E[k]) != lastNeg) (*neg)++;"), ln("*zero = n - *pos - *neg;")],
    chSqrt: [ln("R[j][j] = sqrt(s);"), ln("R[j][i] = t / R[j][j];")],
    chFail: ln("if (s <= 1e-12) return 0;"),
    chOk: ln("  return 1;"),
    cEig: ln2("eigenSigns(A, &pos, &neg, &zero);"),
    cEll: ln2("if (pos == 2) return"),
    cHyp: ln2("if (pos == 1 && neg == 1) return"),
    cPar: ln2("if (pos == 1) return"),
    cEmpty: ln2("return \"空集合\";"),
  };

  // ---------- 分數（精確計算；超出安全整數範圍就丟例外，避免默默算錯）----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const F = (n, d = 1) => {
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new Error("big");
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d); return { n: n / g, d: d / g };
  };
  const add = (x, y) => F(x.n * y.d + y.n * x.d, x.d * y.d);
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const neg = (x) => F(-x.n, x.d);
  const isZ = (x) => x.n === 0;
  const eq = (x, y) => x.n === y.n && x.d === y.d;
  const sgn = (x) => Math.sign(x.n);
  const val = (x) => x.n / x.d;
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const isqrt = (m) => { if (m < 0) return -1; const r = Math.round(Math.sqrt(m)); return r * r === m ? r : -1; };
  const fmt = (x) => { const s = (Math.round(x * 1000) / 1000).toString(); return (s === "-0" ? "0" : s).replace("-", "−"); };
  const fmt2 = (x) => { const s = (Math.round(x * 100) / 100).toString(); return (s === "-0" ? "0" : s).replace("-", "−"); };
  const SUB = ["₁", "₂", "₃"];
  const SUP = ["⁰", "", "²", "³"];
  const signTxt = (s) => (s > 0 ? "+" : s < 0 ? "−" : "0");
  const NAME = { pd: "正定", psd: "半正定", nd: "負定", nsd: "半負定", indef: "不定", zero: "零矩陣（半正定也半負定）" };

  function minorDet(A, idx) {                    // 列、行都取 idx 的子矩陣行列式
    const k = idx.length, a = (i, j) => A[idx[i]][idx[j]];
    if (k === 1) return a(0, 0);
    if (k === 2) return sub(mul(a(0, 0), a(1, 1)), mul(a(0, 1), a(1, 0)));
    let s = F(0);
    for (let j = 0; j < 3; j++) {
      const c1 = (j + 1) % 3, c2 = (j + 2) % 3;
      s = add(s, mul(a(0, j), sub(mul(a(1, c1), a(2, c2)), mul(a(1, c2), a(2, c1)))));
    }
    return s;
  }
  function jacobiEig(A) {                        // 對稱矩陣的特徵值（數值，只用來顯示近似值）
    const n = A.length, a = A.map((r) => r.map(val));
    for (let sw = 0; sw < 60; sw++)
      for (let p = 0; p < n; p++)
        for (let q = p + 1; q < n; q++) {
          if (Math.abs(a[p][q]) < 1e-14) continue;
          const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(th), s = Math.sin(th);
          for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
          for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
        }
    return a.map((r, i) => r[i]).sort((x, y) => y - x);
  }
  function eigenSigns(A) {                       // 和 C 版同一個算法：E_k = k 階 principal minors 的和
    const n = A.length, E = [F(1)];
    for (let k = 1; k <= n; k++) E.push(F(0));
    for (let mask = 1; mask < (1 << n); mask++) {
      const idx = [];
      for (let i = 0; i < n; i++) if ((mask >> i) & 1) idx.push(i);
      E[idx.length] = add(E[idx.length], minorDet(A, idx));
    }
    let last = 1, lastNeg = 1, pos = 0, ng = 0;
    for (let k = 1; k <= n; k++) {
      if (isZ(E[k])) continue;
      const s = sgn(E[k]) * (k % 2 ? -1 : 1);
      if (s !== last) pos++;
      last = s;
      if (sgn(E[k]) !== lastNeg) ng++;
      lastNeg = sgn(E[k]);
    }
    return { E, pos, neg: ng, zero: n - pos - ng };
  }
  function classOf(pos, ng, zero, n) {
    if (zero === n) return "zero";
    if (ng === 0 && zero === 0) return "pd";
    if (pos === 0 && zero === 0) return "nd";
    if (ng === 0) return "psd";
    if (pos === 0) return "nsd";
    return "indef";
  }
  function polyTxt(E, n) {                       // det(λI − A) = λⁿ − E₁λⁿ⁻¹ + E₂λⁿ⁻² − …
    let s = "λ" + SUP[n];
    for (let k = 1; k <= n; k++) {
      const c = k % 2 ? neg(E[k]) : E[k];
      if (isZ(c)) continue;
      const pw = n - k, mag = S(F(Math.abs(c.n), c.d));
      const body = pw === 0 ? mag : (mag === "1" ? "" : mag) + "λ" + SUP[pw];
      s += (c.n < 0 ? " − " : " + ") + body;
    }
    return s;
  }

  function parseNum(t) {
    const m = /^(-?\d+)(?:\/(\d+))?$/.exec(t);
    if (!m) return `「${esc(t)}」不是整數或分數（例如 3、-2、1/2）。`;
    const nn = +m[1], d = m[2] ? +m[2] : 1;
    if (d === 0) return "分母不能是 0。";
    if (Math.abs(nn) > 30 || d > 9) return "數字請在 −30～30 之間、分母不超過 9，畫面才放得下。";
    return F(nn, d);
  }
  function parseMatrix(text) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 2 || rows.length > 3) return "請輸入 2×2 或 3×3 的方陣，列與列之間用分號 ; 隔開，例如 2 -1 0; -1 2 -1; 0 -1 2。";
    const M = [];
    for (const r of rows) {
      const row = [];
      for (const t of r.split(/[\s,]+/).filter(Boolean)) {
        const x = parseNum(t);
        if (typeof x === "string") return x;
        row.push(x);
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M.length)) return `請輸入<b>方陣</b>：你輸入了 ${M.length} 列，每一列也要剛好 ${M.length} 個數。`;
    return M;
  }

  // ===================================================================
  // 動畫 1：五種判別法互相對照
  // ===================================================================
  const GX = 66, GY = 38, CW = 60, CH = 30;
  const LX = 118, MX = 345, ROWY = 76, NX = 472, BY = 222, BH = 30;

  register("pd-test", function (root) {
    const player = new Player(root, {
      title: "Definiteness Tests 正定判別法對照",
      width: 760, height: 400, code: CODE1, wide: true,
      legend: [["compare", "正在看的子矩陣"], ["active", "pivot"], ["muted", "這一步不用"], ["found", "符合"], ["removed", "不符合／不對稱"]],
    });
    let n = 2;
    const cx = (c, j) => c + (j - (n - 1) / 2) * GX;

    function drawMat(nodes, labels, key, center, spec) {
      if (!spec) return;
      spec.M.forEach((row, i) => row.forEach((x, j) => {
        const t = typeof x === "string" ? x : S(x);
        const st = (spec.cs && spec.cs(i, j)) || "default";
        nodes.push({ id: key + i + j, label: t, shape: "box", x: cx(center, j), y: ROWY + i * GY, w: CW, h: CH, state: st });
      }));
      labels.push({ id: key + "t", x: center, y: ROWY - 34, text: spec.title, cls: "title" });
    }
    function frame(caption, line, o) {
      const nodes = [], labels = [];
      drawMat(nodes, labels, "a", LX, o.A);
      drawMat(nodes, labels, "b", MX, o.B);
      if (o.op) labels.push({ id: "op", x: (LX + MX) / 2 + 2, y: ROWY + (n - 1) * GY / 2, text: o.op, cls: "strong" });
      (o.notes || []).forEach((t, k) => labels.push({ id: "n" + k + "_" + (o.nk || ""), x: NX, y: ROWY - 34 + k * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      labels.push({ id: "boardT", x: 24, y: BY - 6, text: "五種方法對照（必須同一個結論）", cls: "title", anchor: "start" });
      o.board.forEach((t, k) => labels.push({ id: "bd" + k, x: 24, y: BY + 22 + k * BH, text: t[0] + t[1], cls: t[2] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }

    function run(M) {
      n = M.length;
      const r = new Recorder();
      const board = [["① leading minors：", "", ""], ["② pivots：", "", ""], ["③ 所有 principal minors：", "", ""], ["④ 特徵值正負：", "", ""], ["⑤ Cholesky：", "", ""]];
      const bd = () => board.map((x) => x.slice());
      const rng = (k) => Array.from({ length: k }, (_, i) => i);

      // ---------- 0. 對稱？不對稱就取對稱部分 ----------
      const bad = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!eq(M[i][j], M[j][i])) bad.push([i, j]);
      let A = M;
      if (bad.length) {
        A = M.map((row, i) => row.map((x, j) => div(add(x, M[j][i]), F(2))));
        const isBad = (i, j) => bad.some(([p, q]) => (p === i && q === j) || (p === j && q === i));
        const [p, q] = bad[0];
        r.push(frame(`${iconHTML("alert")} 輸入的 M 不對稱：m${SUB[p]}${SUB[q]} = ${S(M[p][q])}，m${SUB[q]}${SUB[p]} = ${S(M[q][p])}（紅色）。正定性是對<b>二次型</b> xᵀMx 定義的，而 xᵀMx 是一個數，轉置不變：xᵀMx = xᵀMᵀx，所以 xᵀMx = xᵀ((M + Mᵀ)/2)x。也就是說二次型只看得到 M 的<b>對稱部分</b>，反對稱部分完全消失。`, null,
          { A: { title: "M（不對稱）", M, cs: (i, j) => (isBad(i, j) ? "removed" : "default") }, board: bd(),
            notes: [["Mᵀ ≠ M", "warn"], ["xᵀMx = xᵀMᵀx（純量）", ""], ["⟹ 只看 A = (M + Mᵀ)/2", "strong"]] }));
        r.push(frame(`把每一對對稱位置取平均，得到對稱矩陣 A = (M + Mᵀ)/2（右邊，藍色是改過的位置），xᵀMx = xᵀAx 對所有 x 成立。接下來全部對 A 做。注意：所有判別法（特徵值、主子式、pivot）都<b>只對對稱矩陣成立</b>，直接拿不對稱的 M 去算特徵值會得到錯的結論。`, LN.sym,
          { A: { title: "M", M, cs: (i, j) => (isBad(i, j) ? "removed" : "muted") }, B: { title: "A = (M + Mᵀ)/2", M: A, cs: (i, j) => (isBad(i, j) ? "compare" : "default") }, op: "→", board: bd(),
            notes: [["A = (M + Mᵀ)/2", "strong"], ["xᵀMx = xᵀAx", "ok"], ["判別法只對對稱矩陣成立", ""]] }));
      } else {
        r.push(frame(`輸入的 ${n}×${n} 矩陣 A 是對稱的（Aᵀ = A）。正定的定義是「對所有 x ≠ 0，xᵀAx > 0」，但不可能把所有 x 代進去檢查，所以要用等價的判別法。接下來依序做 ① leading minors ② pivots ③ 所有 principal minors ④ 特徵值正負 ⑤ Cholesky，下方對照表會一格一格填滿，五種方法<b>必須</b>給出同一個結論。`, null,
          { A: { title: "A（對稱）", M: A }, board: bd(), notes: [["Aᵀ = A：可以判斷", "ok"], ["正定：xᵀAx > 0（x ≠ 0）", "strong"], ["半正定：xᵀAx ≥ 0", ""], ["不定：有正有負", ""]] }));
      }

      // ---------- ① leading principal minors ----------
      const D = [];
      for (let k = 1; k <= n; k++) {
        D.push(minorDet(A, rng(k)));
        const d = D[k - 1];
        const how = k === 1 ? `D₁ = a₁₁ = ${S(d)}` : k === 2 ? `D₂ = a₁₁a₂₂ − a₁₂a₂₁ = ${S(A[0][0])}·${S(A[1][1])} − (${S(A[0][1])})·(${S(A[1][0])}) = ${S(d)}` : `D₃ = det A = ${S(d)}（3×3 行列式，沿第一列展開）`;
        board[0][1] = D.map((x, i) => `D${SUB[i]} = ${S(x)}`).join("，");
        r.push(frame(`① <span class="term">Leading principal minor</span>：取<b>左上角</b> ${k}×${k} 的子矩陣（藍色）算行列式，${how}。${k === 1 ? "這些子矩陣一個套一個，從左上角往外長。" : ""}`, LN.lead,
          { A: { title: "A", M: A, cs: (i, j) => (i < k && j < k ? "compare" : "muted") }, board: bd(), nk: "d" + k,
            notes: [[`左上 ${k}×${k}`, "strong"]].concat(D.map((x, i) => [`D${SUB[i]} = ${S(x)}`, ""])) }));
      }
      let syl;
      if (D.some(isZ)) syl = "unknown";
      else if (D.every((x) => sgn(x) > 0)) syl = "pd";
      else if (D.every((x, i) => sgn(x) === (i % 2 ? 1 : -1))) syl = "nd";
      else syl = "indef";
      {
        const sgnSeq = D.map((x) => signTxt(sgn(x))).join(" ");
        let cap, line, res, cls;
        if (syl === "pd") { cap = `D₁, …, D${SUB[n - 1]} 全部 &gt; 0，由 <b>Sylvester 判別法</b>：A 是<b>正定</b>。`; line = LN.sylPD; res = " → 全 > 0 → 正定"; cls = "ok"; }
        else if (syl === "nd") { cap = `符號 ${sgnSeq} 正負交錯（D₁ &lt; 0、D₂ &gt; 0${n === 3 ? "、D₃ &lt; 0" : ""}），A 是<b>負定</b>。負定不是「D 全負」：−A 正定 ⟺ (−1)ᵏD<sub>k</sub> &gt; 0，偶數階的子行列式乘了偶數個 −1，符號不變。`; line = LN.sylND; res = " → 正負交錯 → 負定"; cls = "ok"; }
        else if (syl === "indef") { cap = `D 都不是 0，符號 ${sgnSeq} 既不是全正、也不是正負交錯，A 是<b>不定</b>。${D.length >= 2 && sgn(D[1]) < 0 ? "其實看到 D₂ &lt; 0 就夠了：左上 2×2 的行列式 &lt; 0 代表它的兩個特徵值一正一負，xᵀAx 只用前兩個分量就能取到正、負兩種值。" : ""}`; line = LN.sylIN; res = " → 不定"; cls = "ok"; }
        else { const k0 = D.findIndex(isZ) + 1; cap = `${iconHTML("alert")} D${SUB[k0 - 1]} = 0：leading minors <b>無法下結論</b>。有 0 時 A 一定不是正定也不是負定，但可能是半正定、半負定，也可能是不定，只看 leading minors 分不出來（常見陷阱）。程式回傳 UNKNOWN，要交給 ③ 所有 principal minors 或 ④ 特徵值判斷。`; line = LN.sylZero; res = " → 有 0，無法判斷"; cls = "warn"; }
        board[0][1] += res; board[0][2] = cls;
        r.push(frame(cap, line, { A: { title: "A", M: A, cs: () => (cls === "ok" ? "found" : "default") }, board: bd(), nk: "syl",
          notes: [["Sylvester 判別：", "strong"], ["全 > 0 ⟺ 正定", syl === "pd" ? "ok" : ""], ["− + − 交錯 ⟺ 負定", syl === "nd" ? "ok" : ""], ["有 0 → 不能判斷半定", syl === "unknown" ? "warn" : ""]] }));
      }

      // ---------- ② 不換列消去的 pivot ----------
      const U = A.map((row) => row.slice()), p = [];
      let stopAt = -1;
      for (let k = 0; k < n; k++) {
        if (isZ(U[k][k])) {
          if (k < n - 1) {
            stopAt = k;
            board[1][1] = p.map(S).join(", ") + (p.length ? "，" : "") + `第 ${k + 1} 個 pivot = 0`;
            r.push(frame(`${iconHTML("alert")} 第 ${k + 1} 個 pivot 位置是 0（紅色）。要繼續就得<b>換列</b>，但換列會破壞對稱（P A ≠ (P A)ᵀ），pivot 和正定性的對應就斷了，所以程式在這裡停下來回傳 ${k}。pivot 為 0 代表 D${SUB[k]} = 0，A 一定<b>不是正定也不是負定</b>，剩下的交給 ③、④。`, LN.piv0,
              { A: { title: "A", M: A, cs: () => "muted" }, B: { title: "消去中的 U", M: U.map((x) => x.slice()), cs: (i, j) => (i === k && j === k ? "removed" : i < k && j >= i ? "found" : "default") }, op: "→", board: bd(), nk: "pz",
                notes: [[`pivot ${k + 1} = 0`, "warn"], ["不換列就做不下去", ""], ["⟹ 不是正定、不是負定", "strong"]] }));
            break;
          }
        }
        p.push(U[k][k]);
        const pk = U[k][k];
        board[1][1] = p.map(S).join(", ");
        const ratio = k === 0 ? `也就是 D₁` : `剛好等於 D${SUB[k]} / D${SUB[k - 1]} = ${S(D[k])} / ${S(D[k - 1])}`;
        r.push(frame(`② 第 ${k + 1} 個 pivot = ${S(pk)}（橘色），${ratio}。${k === 0 ? "消去法每一步的 pivot 都是「兩個相鄰 leading minors 的比」，所以 pivot 全正 ⟺ leading minors 全正，① 和 ② 其實是同一件事。" : ""}${isZ(pk) ? "這是最後一個位置，消去已經完成，A = LDLᵀ 仍然成立，只是 D 的最後一格是 0。" : ""}`, LN.pivp,
          { A: { title: "A", M: A, cs: () => "muted" }, B: { title: "消去中的 U", M: U.map((x) => x.slice()), cs: (i, j) => (i === k && j === k ? "active" : i < k && j >= i ? "found" : i > k && j === k ? "compare" : "default") }, op: "→", board: bd(), nk: "p" + k,
            notes: [["pivots：", "strong"]].concat(p.map((x, i) => [`p${SUB[i]} = ${S(x)}`, sgn(x) > 0 ? "ok" : sgn(x) < 0 ? "warn" : ""])) }));
        if (k < n - 1) {
          const mults = [];
          for (let i = k + 1; i < n; i++) {
            const l = div(U[i][k], U[k][k]);
            mults.push(`l${SUB[i]}${SUB[k]} = ${S(l)}`);
            for (let j = k; j < n; j++) U[i][j] = sub(U[i][j], mul(l, U[k][j]));
          }
          r.push(frame(`用第 ${k + 1} 列消掉下面的元素：乘數 ${mults.join("、")}（第 i 列減去 lᵢₖ 倍的第 ${k + 1} 列）。乘數存起來就是 L 的元素，最後 A = LDLᵀ，D 的對角線是 pivot。`, LN.elim,
            { A: { title: "A", M: A, cs: () => "muted" }, B: { title: "消去中的 U", M: U.map((x) => x.slice()), cs: (i, j) => (i <= k && j >= i ? "found" : i > k && j === k ? "muted" : i > k ? "compare" : "default") }, op: "→", board: bd(), nk: "e" + k,
              notes: [[`消第 ${k + 1} 行`, "strong"]].concat(mults.map((t) => [t, ""])) }));
        }
      }
      let pivCls;
      {
        let cap, cls = "ok";
        const ps = p.map(sgn);
        if (stopAt >= 0) { pivCls = "stop"; cap = null; board[1][1] += " → 不是正定／負定"; cls = "warn"; }
        else if (ps.every((s) => s > 0)) { pivCls = "pd"; cap = `pivot 全部 &gt; 0 ⇒ <b>正定</b>。理由：A = LDLᵀ，令 y = Lᵀx（L 可逆，x ≠ 0 ⟺ y ≠ 0），xᵀAx = yᵀDy = Σ pᵢyᵢ²，每一項係數都正，總和 &gt; 0。`; board[1][1] += " → 全 > 0 → 正定"; }
        else if (ps.every((s) => s < 0)) { pivCls = "nd"; cap = `pivot 全部 &lt; 0 ⇒ <b>負定</b>（xᵀAx = Σ pᵢyᵢ² 每項係數都負）。和 ① 對照：pivot 全負對應 leading minors 正負交錯。`; board[1][1] += " → 全 < 0 → 負定"; }
        else {
          const np = ps.filter((s) => s > 0).length, nn = ps.filter((s) => s < 0).length, nz = ps.filter((s) => s === 0).length;
          pivCls = nz ? (nn === 0 ? "psd" : np === 0 ? "nsd" : "indef") : "indef";
          cap = `pivot 有 ${np} 個正、${nn} 個負${nz ? `、${nz} 個 0` : ""}。xᵀAx = Σ pᵢyᵢ²（y = Lᵀx），${pivCls === "indef" ? "係數有正有負，A 是<b>不定</b>" : pivCls === "psd" ? "係數都 ≥ 0 且有 0，A 是<b>半正定</b>" : "係數都 ≤ 0 且有 0，A 是<b>半負定</b>"}。而且 pivot 的正、負、0 個數<b>恰好等於</b>特徵值的正、負、0 個數（慣性定律），等一下 ④ 可以對照。`;
          board[1][1] += ` → ${NAME[pivCls]}`;
        }
        board[1][2] = cls;
        if (cap) r.push(frame(cap, LN.pivDone, { A: { title: "A", M: A, cs: () => "muted" }, B: { title: "D（pivot）", M: rng(n).map((i) => rng(n).map((j) => (i === j ? S(p[i]) : "0"))), cs: (i, j) => (i === j ? (sgn(p[i]) > 0 ? "found" : sgn(p[i]) < 0 ? "removed" : "default") : "muted") }, op: "→", board: bd(), nk: "pd",
          notes: [["A = LDLᵀ", "strong"], ["xᵀAx = Σ pᵢyᵢ²", ""], ["pivot 符號 = 特徵值符號個數", ""]] }));
      }

      // ---------- ③ 所有 principal minors ----------
      const groups = n === 2 ? [[[0], [1]], [[0, 1]]] : [[[0], [1], [2]], [[0, 1]], [[0, 2]], [[1, 2]], [[0, 1, 2]]];
      const allM = [];
      groups.forEach((g, gi) => {
        const inS = (i, j) => g.some((idx) => idx.includes(i) && idx.includes(j) && (idx.length > 1 || i === j));
        g.forEach((idx) => allM.push({ idx, v: minorDet(A, idx) }));
        const cur = g.map((idx) => ({ idx, v: minorDet(A, idx) }));
        const nm = (idx) => "{" + idx.map((i) => i + 1).join(",") + "}";
        const k = g[0].length;
        board[2][1] = `${allM.length} / ${(1 << n) - 1} 個：` + allM.map((m) => S(m.v)).join(", ");
        const lead = (idx) => idx.every((v, i) => v === i);
        let cap;
        if (k === 1) cap = `③ <span class="term">Principal minor</span>：列和行取<b>同一組</b> index 的子矩陣行列式，不一定要從左上角開始。1 階的就是對角線元素 ${cur.map((m) => `a${SUB[m.idx[0]]}${SUB[m.idx[0]]} = ${S(m.v)}`).join("、")}。半正定 ⇒ 每個 aᵢᵢ = eᵢᵀAeᵢ ≥ 0。`;
        else if (k === n) cap = `${n} 階的 principal minor 只有一個，就是 det A = ${S(cur[0].v)}。`;
        else cap = `2 階 principal minor：列、行都取 ${nm(g[0])}（藍色），行列式 = ${S(cur[0].v)}。${lead(g[0]) ? "這個就是 D₂（leading）。" : "這個<b>不是</b> leading minor，① 完全沒檢查到它。"}`;
        r.push(frame(cap, [LN.semiS, LN.semiP, LN.semiN], { A: { title: "A", M: A, cs: (i, j) => (inS(i, j) ? (cur.some((m) => sgn(m.v) < 0) ? "removed" : "compare") : "muted") }, board: bd(), nk: "m" + gi,
          notes: [[`${k} 階 principal minor`, "strong"]].concat(cur.map((m) => [`${nm(m.idx)}${lead(m.idx) ? "（leading）" : ""}：${S(m.v)}`, sgn(m.v) < 0 ? "warn" : ""])) }));
      });
      let semi;
      {
        const psd = allM.every((m) => sgn(m.v) >= 0), nsd = allM.every((m) => sgn(m.v) * (m.idx.length % 2 ? -1 : 1) >= 0);
        semi = psd && nsd ? "zero" : psd ? "psd" : nsd ? "nsd" : "none";
        const negs = allM.filter((m) => sgn(m.v) < 0).map((m) => "{" + m.idx.map((i) => i + 1).join(",") + "} = " + S(m.v));
        let cap;
        if (semi === "psd") cap = `${(1 << n) - 1} 個 principal minors 全部 ≥ 0 ⟺ A <b>半正定</b>（包含正定）。${syl === "unknown" ? "① 因為有 0 而無法判斷，這裡才是半正定的正確檢查法。" : "正定的話只要 leading 的 n 個就夠，但「半正定」一定要檢查全部。"}`;
        else if (semi === "nsd") cap = `k 階的 principal minors 乘上 (−1)ᵏ 後全部 ≥ 0（奇數階 ≤ 0、偶數階 ≥ 0）⟺ A <b>半負定</b>（包含負定）。`;
        else if (semi === "zero") cap = `所有 principal minors 都是 0：A 同時是半正定和半負定（只有零矩陣會這樣，xᵀAx 恆為 0）。`;
        else cap = `有 principal minor &lt; 0（${negs.join("、")}），所以不是半正定；奇數階、偶數階的符號也不符合半負定，A 是<b>不定</b>。${syl === "unknown" ? "<b>對照 ①</b>：leading minors 全部 ≥ 0，看起來像半正定，但其實不是，這就是只看 leading minors 的陷阱。" : ""}`;
        board[2][1] = `${(1 << n) - 1} 個 → ${semi === "psd" ? "全 ≥ 0 → 半正定（含正定）" : semi === "nsd" ? "(−1)ᵏ 倍全 ≥ 0 → 半負定（含負定）" : semi === "zero" ? "全是 0" : "有負的、也不符合半負定 → 不定"}`;
        board[2][2] = "ok";
        r.push(frame(cap, LN.semiRet, { A: { title: "A", M: A, cs: () => (semi === "none" ? "default" : "found") }, board: bd(), nk: "semi",
          notes: [["半正定 ⟺ 全部 ≥ 0", semi === "psd" ? "ok" : ""], ["半負定 ⟺ (−1)ᵏ 倍 ≥ 0", semi === "nsd" ? "ok" : ""], [`負的：${negs.length ? negs.join("、") : "無"}`, negs.length ? "warn" : ""]] }));
      }

      // ---------- ④ 特徵值正負 ----------
      const es = eigenSigns(A), cls = classOf(es.pos, es.neg, es.zero, n), ev = jacobiEig(A);
      {
        const Etxt = rng(n).map((i) => `E${SUB[i]} = ${S(es.E[i + 1])}`).join("、");
        const coeff = [F(1)].concat(rng(n).map((i) => ((i + 1) % 2 ? neg(es.E[i + 1]) : es.E[i + 1])));
        const seq = coeff.filter((c) => !isZ(c)).map((c) => signTxt(sgn(c))).join(" ");
        board[3][1] = `正 ${es.pos}、負 ${es.neg}、0 有 ${es.zero} 個`;
        r.push(frame(`④ 特徵值：不用真的解方程式。特徵多項式 det(λI − A) 的係數就是 principal minors 的和：E<sub>k</sub> = 所有 k 階 principal minors 相加（③ 剛算過），${Etxt}，所以 det(λI − A) = ${esc(polyTxt(es.E, n))}。`, LN.eigE,
          { A: { title: "A", M: A, cs: () => "muted" }, board: bd(), nk: "e1",
            notes: [["det(λI − A) =", "strong"], [polyTxt(es.E, n), ""], [Etxt, ""], [`係數符號：${seq}`, ""]] }));
        board[3][1] += `（≈ ${ev.map(fmt).join(", ")}）→ ${NAME[cls]}`;
        board[3][2] = "ok";
        r.push(frame(`對稱矩陣的特徵值全是實數，這時係數的<b>變號次數 = 正特徵值個數</b>（Descartes 符號法則在根全為實數時是精確的）：符號 ${seq} 變號 ${es.pos} 次 ⇒ ${es.pos} 個正特徵值；把 λ 換成 −λ 再數一次得到 ${es.neg} 個負的，其餘 ${es.zero} 個是 0。數值上特徵值 ≈ ${ev.map(fmt).join("、")}，結論：<b>${NAME[cls]}</b>。${pivCls !== "stop" ? "和 ② 的 pivot 符號個數完全一樣。" : ""}`, LN.eigCnt,
          { A: { title: "A", M: A, cs: () => "found" }, board: bd(), nk: "e2",
            notes: [[`正 ${es.pos} 個、負 ${es.neg} 個、0 有 ${es.zero} 個`, "strong"]].concat(ev.map((x, i) => [`λ${SUB[i]} ≈ ${fmt(x)}`, x > 1e-9 ? "ok" : x < -1e-9 ? "warn" : ""])) }));
      }

      // ---------- ⑤ Cholesky ----------
      {
        let cap, line, B = null, notes;
        if (cls === "pd") {
          // A = LDLᵀ ⇒ R = √D Lᵀ，r_ij = l_ji √p_i
          const L = rng(n).map((i) => rng(n).map((j) => (i === j ? F(1) : F(0))));
          const W = A.map((row) => row.slice());
          for (let k = 0; k < n; k++) for (let i = k + 1; i < n; i++) { L[i][k] = div(W[i][k], W[k][k]); for (let j = k; j < n; j++) W[i][j] = sub(W[i][j], mul(L[i][k], W[k][j])); }
          const rt = p.map((x) => { const a = isqrt(x.n), b = isqrt(x.d); return a >= 0 && b >= 0 ? F(a, b) : null; });
          const exact = rt.every(Boolean);
          const R = rng(n).map((i) => rng(n).map((j) => (j < i ? "0" : exact ? S(mul(L[j][i], rt[i])) : fmt2(val(L[j][i]) * Math.sqrt(val(p[i]))))));
          B = { title: exact ? "R（A = RᵀR）" : "R ≈（A = RᵀR）", M: R, cs: (i, j) => (j < i ? "muted" : i === j ? "found" : "default") };
          cap = `⑤ 正定 ⟺ 可以寫成 <b>A = RᵀR</b>，R 是對角線為正的上三角（<span class="term">Cholesky</span> 分解）。由 A = LDLᵀ 直接得到 R = √D·Lᵀ：第 i 列 = √pᵢ × Lᵀ 的第 i 列，所以 r<sub>ii</sub> = √pᵢ。${exact ? "這裡 pivot 都是完全平方，R 全是分數。" : "pivot 不是完全平方，R 有根號，右邊用小數表示。"}演算法每一步要開根號的數就是 pivot，全部 &gt; 0 才做得完。`;
          line = LN.chSqrt; notes = [["R = √D Lᵀ", "strong"]].concat(rng(n).map((i) => [`r${SUB[i]}${SUB[i]} = √p${SUB[i]} = ${exact ? S(rt[i]) : "√" + S(p[i]) + " ≈ " + fmt(Math.sqrt(val(p[i])))}`, "ok"]));
          board[4][1] = "成功，A = RᵀR → 正定"; board[4][2] = "ok";
        } else {
          const j = p.findIndex((x) => sgn(x) <= 0);
          const at = j >= 0 ? j : p.length;
          const lastZeroPsd = cls === "psd" && stopAt < 0;
          cap = `⑤ Cholesky 在第 ${at + 1} 步要開根號的數是 a${SUB[at]}${SUB[at]} − Σ r²<sub>k${at + 1}</sub> = 第 ${at + 1} 個 pivot = ${at < p.length ? S(p[at]) : "0"}，${at < p.length && sgn(p[at]) < 0 ? "是負的，開不了根號" : "是 0，r 會是 0、R 不可逆"}，程式回傳 0：A <b>不是正定</b>。${lastZeroPsd ? "半正定時（像陽明交大 113 那題）仍然可以湊出 A = LLᵀ，只是 L 的最後一個對角元素是 0、L 不可逆，不算標準的 Cholesky。" : ""}`;
          line = LN.chFail; notes = [["Cholesky 失敗", "warn"], [`第 ${at + 1} 個 pivot ≤ 0`, ""], ["⟺ 不是正定", "strong"]];
          board[4][1] = `第 ${at + 1} 步開根號失敗 → 不是正定`; board[4][2] = "warn";
        }
        r.push(frame(cap, line, { A: { title: "A", M: A, cs: () => "muted" }, B, op: B ? "→" : null, board: bd(), nk: "ch", notes }));
      }

      // ---------- 總結 ----------
      r.push(frame(`總結：A 是<b>${NAME[cls]}</b>。五種方法結論一致：${syl === "unknown" ? "① leading minors 有 0、② pivot 中途停下時只能說「不是正定／負定」，要分辨半正定和不定得靠 ③ 或 ④。" : "正定、負定用 ① 或 ② 最快（n 個數），"}半正定一定要看 ③ 全部 principal minors 或 ④ 特徵值；⑤ Cholesky 是電腦上最常用的正定測試，失敗就代表不是正定。`, LN.chOk,
        { A: { title: "A", M: A, cs: () => (cls === "indef" ? "default" : "found") }, board: bd(), nk: "end",
          notes: [[`結論：${NAME[cls]}`, "strong"], ["正定、負定：① 或 ②", ""], ["半正定：③ 或 ④", ""], ["Cholesky 成功 ⟺ 正定", ""]] }));
      return r.frames;
    }

    const PRESETS = {
      "正定（三對角）": "2 -1 0; -1 2 -1; 0 -1 2",
      "半正定陷阱": "1 1 0; 1 1 0; 0 0 -1",
      "半正定（nycu-113-math-11）": "9 3 -6; 3 4 1; -6 1 7",
      "負定": "-3 1; 1 -2",
      "元素全正卻不定": "1 2; 2 1",
      "不對稱": "2 4; 0 3",
      "分數（Hilbert）": "1 1/2 1/3; 1/2 1/3 1/4; 1/3 1/4 1/5",
    };
    const input = ui.input(player, { placeholder: "例如 2 -1 0; -1 2 -1; 0 -1 2", value: PRESETS["正定（三對角）"], width: 210 });
    input.setAttribute("aria-label", "矩陣 A");
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const M = parseMatrix(input.value);
      if (typeof M === "string") return fail(M);
      let frames;
      try { frames = run(M); } catch (e) { return fail("計算過程的分子或分母太大，超出精確計算的範圍。請換一個數字小一點的矩陣。"); }
      const long = frames.flatMap((f) => f.nodes).map((nd) => nd.label).find((s) => s && s.length > 7);
      if (long) return fail(`計算過程會出現 ${esc(long)} 這種太長的數，格子放不下。請換一個數字小一點的矩陣。`);
      player.load(frames);
    };
    ui.button(player, "判斷", go);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run(parseMatrix(PRESETS["正定（三對角）"]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：用五種方法判斷三對角矩陣 [2 −1 0; −1 2 −1; 0 −1 2] 是否正定，下方對照表會一格一格填滿。也可以輸入自己的 2×2 或 3×3 矩陣（列用 ; 隔開，可用分數如 1/2），按「判斷」；試試「半正定陷阱」看 leading minors 怎麼騙人。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：xᵀAx = 1 的圖形與主軸
  // ===================================================================
  function eig2(A) {                             // 2×2 對稱：λ₁ ≥ λ₂、單位特徵向量 q₁、q₂（q₂ = q₁ 轉 90°）
    const a = val(A[0][0]), b = val(A[0][1]), d = val(A[1][1]);
    const m = (a + d) / 2, rr = Math.hypot((a - d) / 2, b);
    const l1 = m + rr, l2 = m - rr;
    let q1;
    if (rr < 1e-12) q1 = [1, 0];
    else if (Math.abs(b) > 1e-12) { const h = Math.hypot(b, l1 - a); q1 = [b / h, (l1 - a) / h]; }
    else q1 = a >= d ? [1, 0] : [0, 1];
    if (q1[0] < -1e-12 || (Math.abs(q1[0]) < 1e-12 && q1[1] < 0)) q1 = [-q1[0], -q1[1]];
    const tr = add(A[0][0], A[1][1]), det = sub(mul(A[0][0], A[1][1]), mul(A[0][1], A[1][0]));
    const disc = sub(mul(tr, tr), mul(F(4), det));
    const sn = isqrt(disc.n), sd = isqrt(disc.d);
    let L1s = fmt(l1), L2s = fmt(l2);
    if (sn >= 0 && sd >= 0) { const sq = F(sn, sd); L1s = S(div(add(tr, sq), F(2))); L2s = S(div(sub(tr, sq), F(2))); }
    const z = (x) => (Math.abs(x) < 1e-9 ? 0 : x);
    return { l1: z(l1), l2: z(l2), q1, q2: [-q1[1], q1[0]], L1s, L2s, tr, det };
  }
  function parseCoef(text) {
    const toks = text.trim().split(/[\s,;]+/).filter(Boolean);
    if (toks.length !== 3) return "請輸入三個數 a b c，代表 a x₁² + b x₁x₂ + c x₂²，例如 6 24 -1。";
    const c = [];
    for (const t of toks) { const x = parseNum(t); if (typeof x === "string") return x; c.push(x); }
    return c;
  }

  register("pd-contour", function (root) {
    const W0 = 720, H0 = 400, CX = 190, CY = 200, RM = 165, TX = 392;
    const player = new Player(root, {
      title: "Quadratic Form Contour 二次型的等高線",
      width: W0, height: H0, code: CODE2, wide: true,
      legend: [["muted", "座標軸"], ["found", "主軸（特徵向量）"], ["compare", "xᵀAx = 1"], ["new", "xᵀAx = −1"], ["active", "頂點"]],
    });
    let sc = 60;
    const P = (x, y) => [CX + sc * x, CY - sc * y];
    const inside = (X, Y) => Math.hypot(X - CX, Y - CY) <= RM + 0.5;

    function base(o) {
      const nodes = [], edges = [], labels = [];
      [["ax0", CX - RM - 12, CY], ["ax1", CX + RM + 12, CY], ["ay0", CX, CY + RM + 12], ["ay1", CX, CY - RM - 12], ["o", CX, CY]].forEach(([id, x, y]) => nodes.push({ id, label: "", x, y, r: 0.5, state: "muted" }));
      edges.push({ from: "ax0", to: "ax1", state: "muted" }, { from: "ay0", to: "ay1", state: "muted" });
      labels.push({ id: "lx", x: CX + RM + 10, y: CY + 16, text: "x₁", anchor: "end" }, { id: "ly", x: CX - 10, y: CY - RM - 4, text: "x₂", anchor: "end" });
      (o.lines || []).forEach(([id, dir, st, text]) => {   // 過原點的直線（主軸、漸近線）
        const h = Math.hypot(dir[0], dir[1]), ux = dir[0] / h, uy = dir[1] / h;
        nodes.push({ id: id + "a", label: "", x: CX - RM * ux, y: CY + RM * uy, r: 0.5, state: st }, { id: id + "b", label: "", x: CX + RM * ux, y: CY - RM * uy, r: 0.5, state: st });
        edges.push({ from: id + "a", to: id + "b", state: st, dashed: true });
        if (text) {
          const tx = CX + (RM - 8) * ux, ty = CY - (RM - 8) * uy;
          labels.push({ id: "t" + id, x: tx + (ux >= 0 ? 6 : -6), y: ty + (uy >= 0 ? -12 : 14), text, cls: "strong", anchor: ux >= 0 ? "start" : "end" });
        }
      });
      (o.curves || []).forEach(([id, pts, st, closed]) => {   // 曲線：一串小點連成折線，畫面外的點不畫
        let prev = null;
        pts.forEach((pt, k) => {
          const [X, Y] = P(pt[0], pt[1]);
          if (!inside(X, Y)) { prev = null; return; }
          const nid = id + k;
          nodes.push({ id: nid, label: "", x: X, y: Y, r: 0.5, state: st });
          if (prev) edges.push({ from: prev, to: nid, state: st });
          prev = nid;
        });
        if (closed && prev && pts.length) edges.push({ from: prev, to: id + 0, state: st });
      });
      (o.dots || []).forEach(([id, pt, text]) => {
        const [X, Y] = P(pt[0], pt[1]);
        nodes.push({ id, label: "", x: X, y: Y, r: 5, state: "active" });
        if (!text) return;
        const h = Math.hypot(X - CX, Y - CY) || 1, ux = (X - CX) / h, uy = (Y - CY) / h;
        const lx = X + 12 * ux - 12 * uy, ly = Y + 12 * uy + 12 * ux;   // 往外 12px、再沿切線偏 12px
        labels.push({ id: "t" + id, x: lx, y: ly, text, cls: "strong", anchor: lx >= X ? "start" : "end" });
      });
      (o.notes || []).forEach((t, k) => labels.push({ id: "n" + k + "_" + (o.nk || ""), x: TX, y: 36 + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels };
    }

    function run(c) {
      const A = [[c[0], div(c[1], F(2))], [div(c[1], F(2)), c[2]]];
      const E = eig2(A), { l1, l2, q1, q2 } = E;
      const r = new Recorder();
      const As = `A = [${S(A[0][0])} ${S(A[0][1])}; ${S(A[1][0])} ${S(A[1][1])}]`;
      const term = (x, s, first) => { if (isZ(x)) return ""; const m = S(F(Math.abs(x.n), x.d)); return (first ? (x.n < 0 ? "−" : "") : x.n < 0 ? " − " : " + ") + (m === "1" ? "" : x.d > 1 ? `(${m})` : m) + s; };
      let qs = term(c[0], "x₁²", true); qs += term(c[1], "x₁x₂", !qs); qs += term(c[2], "x₂²", !qs); qs = qs || "0";
      const push = (o, caption, line) => { const f = base(o); f.caption = caption; f.line = line; r.push(f); };
      const hd = [[`q(x) = ${qs}`, "strong"], [As, ""]];
      const lamNotes = [[`λ₁ = ${E.L1s}，λ₂ = ${E.L2s}`, ""]];

      // 尺度：讓要畫的東西大約佔滿 RM
      const pos = [l1, l2].filter((x) => x > 1e-12), negs = [l1, l2].filter((x) => x < -1e-12);
      let type;
      if (pos.length === 2) { type = "ellipse"; sc = 125 * Math.sqrt(Math.min(l1, l2)); }
      else if (pos.length === 1 && negs.length === 1) { type = "hyper"; sc = RM / (2.6 * Math.max(1 / Math.sqrt(l1), 1 / Math.sqrt(-l2))); }
      else if (pos.length === 1) { type = "par"; sc = RM / (2.6 / Math.sqrt(l1)); }
      else if (negs.length === 2) { type = "neg"; sc = 125 * Math.sqrt(Math.min(-l1, -l2)); }
      else if (negs.length === 1) { type = "negpar"; sc = RM / (2.6 / Math.sqrt(-l2)); }
      else { type = "zero"; sc = 60; }

      push({ notes: hd.concat([["交叉項 " + S(c[1]) + "x₁x₂ 平分：", ""], [`a₁₂ = a₂₁ = ${S(c[1])}/2 = ${S(A[0][1])}`, "ok"]]), nk: "s" },
        `二次型 q(x) = ${esc(qs)}。寫成 xᵀAx 時平方項放對角線，<b>交叉項係數要平分</b>到兩個對稱位置：xᵀAx = a₁₁x₁² + (a₁₂ + a₂₁)x₁x₂ + a₂₂x₂²，所以 a₁₂ = a₂₁ = ${S(c[1])}/2 = ${S(A[0][1])}，得到 ${esc(As)}。直接把 ${S(c[1])} 放進去會讓二次型變成兩倍的交叉項。`, null);

      const same = Math.abs(l1 - l2) < 1e-12;
      const qtxt = (q) => `(${fmt(q[0])}, ${fmt(q[1])})`;
      const axes = [["q1", q1, "found", "q₁"], ["q2", q2, "found", "q₂"]];
      push({ lines: axes, notes: hd.concat(lamNotes, [[`q₁ ≈ ${qtxt(q1)}`, ""], [`q₂ ≈ ${qtxt(q2)}`, ""], [`q = ${E.L1s}·y₁² + ${E.L2s}·y₂²`.replace("+ −", "− "), "strong"]]), nk: "e" },
        `特徵值 λ₁ = ${E.L1s}、λ₂ = ${E.L2s}（tr = ${S(E.tr)}、det = ${S(E.det)}），單位特徵向量 q₁、q₂ 互相垂直（綠色虛線）。${same ? "兩個特徵值相等，A = λI，每個方向都是特徵向量，這裡隨便取座標軸。" : ""}<b>主軸定理</b>：令 y = Qᵀx（換到以 q₁、q₂ 為座標軸的座標），交叉項消失，q = λ₁y₁² + λ₂y₂²。圖形的種類只看兩個特徵值的正負號。`, LN.cEig);

      const dots = [], curves = [], notes = [], extra = [];
      const at = (y1, y2) => [y1 * q1[0] + y2 * q2[0], y1 * q1[1] + y2 * q2[1]];
      let cap, line, fin;
      const NP = 72;
      if (type === "ellipse" || type === "neg") {
        const s = type === "ellipse" ? 1 : -1, a1 = 1 / Math.sqrt(s * l1), a2 = 1 / Math.sqrt(s * l2);
        const pts = Array.from({ length: NP }, (_, k) => { const t = 2 * Math.PI * k / NP; return at(a1 * Math.cos(t), a2 * Math.sin(t)); });
        curves.push(["c", pts, type === "ellipse" ? "compare" : "new", true]);
        const v1 = at(a1, 0), v2 = at(0, a2);
        dots.push(["v1", v1, "a₁"], ["v2", v2, "a₂"]);
        if (type === "ellipse") {
          cap = `兩個特徵值都 &gt; 0：λ₁y₁² + λ₂y₂² = 1 是<b>橢圓</b>（藍色），沿 q₁ 方向的半軸長 1/√λ₁ ≈ ${fmt(a1)}、沿 q₂ 方向 1/√λ₂ ≈ ${fmt(a2)}（橘點 a₁、a₂）。<b>特徵值越大、半軸越短</b>，因為 q 在那個方向長得快。A 是<b>正定</b>，q 的圖形是一個碗，每條等高線 q = c &gt; 0 都是相似的橢圓。`;
          line = LN.cEll; fin = "正定 ⟺ xᵀAx = 1 是橢圓（碗）";
        } else {
          cap = `兩個特徵值都 &lt; 0：q ≤ 0，xᵀAx = 1 是<b>空集合</b>（畫不出任何點）。改畫 xᵀAx = −1（紫色）：|λ₁|y₁² + |λ₂|y₂² = 1 是橢圓，半軸 1/√|λᵢ|。A 是<b>負定</b>，q 的圖形是倒過來的碗，原點是最高點。`;
          line = LN.cEmpty; fin = "負定 ⟺ xᵀAx = −1 是橢圓（倒碗）";
        }
        notes.push([type === "ellipse" ? "λ₁ > 0、λ₂ > 0" : "λ₁ < 0、λ₂ < 0", "strong"], [type === "ellipse" ? "xᵀAx = 1：橢圓" : "xᵀAx = 1：空集合", type === "ellipse" ? "ok" : "warn"], [`a₁ = 1/√${type === "ellipse" ? "λ₁" : "|λ₁|"} ≈ ${fmt(a1)}`, ""], [`a₂ = 1/√${type === "ellipse" ? "λ₂" : "|λ₂|"} ≈ ${fmt(a2)}`, ""]);
      } else if (type === "hyper") {
        const a1 = 1 / Math.sqrt(l1), a2 = 1 / Math.sqrt(-l2), smax = 4;
        [1, -1].forEach((sg, b) => curves.push(["h" + b, Array.from({ length: 81 }, (_, k) => { const s = -smax + 2 * smax * k / 80; return at(sg * a1 * Math.cosh(s), a2 * Math.sinh(s)); }), "compare", false]));
        dots.push(["v1", at(a1, 0), "a₁"], ["v1b", at(-a1, 0), ""]);
        cap = `一正一負：λ₁y₁² − |λ₂|y₂² = 1 是<b>雙曲線</b>（藍色），兩支開口朝 ±q₁ 方向，頂點離原點 1/√λ₁ ≈ ${fmt(a1)}。A 是<b>不定</b>：沿 q₁ 方向 q &gt; 0、沿 q₂ 方向 q &lt; 0，q 的圖形是馬鞍面。`;
        line = LN.cHyp; fin = "不定 ⟺ xᵀAx = 1 是雙曲線（馬鞍）";
        notes.push(["λ₁ > 0 > λ₂", "strong"], ["xᵀAx = 1：雙曲線", "ok"], [`頂點 a₁ = 1/√λ₁ ≈ ${fmt(a1)}`, ""]);
        const k = Math.sqrt(l1 / -l2);
        extra.push(() => {
          [1, -1].forEach((sg, b) => curves.push(["g" + b, Array.from({ length: 81 }, (_, kk) => { const s = -smax + 2 * smax * kk / 80; return at(a1 * Math.sinh(s), sg * a2 * Math.cosh(s)); }), "new", false]));
          return { lines: [["as1", at(1, k), "muted", ""], ["as2", at(1, -k), "muted", ""]],
            cap: `再補兩樣：灰色虛線是 q = 0 的方向 y₂ = ±√(λ₁/|λ₂|)·y₁（漸近線），q 在這兩條線上等於 0；紫色是 xᵀAx = −1，開口朝 ±q₂ 的另一組雙曲線。兩條漸近線把平面切成四塊，q 在其中兩塊為正、另外兩塊為負，這就是「不定」。`,
            notes: [["灰色：q = 0（漸近線）", ""], ["紫色：xᵀAx = −1", ""]] };
        });
      } else if (type === "par" || type === "negpar") {
        const s = type === "par" ? 1 : -1, lam = type === "par" ? l1 : l2, a = 1 / Math.sqrt(s * lam);
        const qa = type === "par" ? 0 : 1, qv = type === "par" ? q1 : q2, qn = type === "par" ? q2 : q1;
        const yy = (sg, t) => (qa === 0 ? at(sg * a, t) : at(t, sg * a));
        [1, -1].forEach((sg, b) => curves.push(["p" + b, Array.from({ length: 41 }, (_, k) => yy(sg, 3 * a * (-1 + 2 * k / 40))), type === "par" ? "compare" : "new", false]));
        const v = [a * qv[0], a * qv[1]];
        dots.push(["v1", v, "a"]);
        if (type === "par") {
          cap = `λ₁ &gt; 0、λ₂ = 0：q = λ₁y₁²，和 y₂ 無關。λ₁y₁² = 1 ⟺ y₁ = ±1/√λ₁ ≈ ±${fmt(a)}，是<b>兩條平行線</b>（藍色），和 q₂ 平行。A 是<b>半正定</b>（不是正定）：沿 q₂ 方向 q 恆為 0，q 的圖形是一條山谷，谷底是整條直線。`;
          line = LN.cPar; fin = "半正定（奇異）⟺ 兩條平行線（山谷）";
          notes.push(["λ₁ > 0、λ₂ = 0", "strong"], ["xᵀAx = 1：兩條平行線", "ok"], [`a = 1/√λ₁ ≈ ${fmt(a)}（到原點距離）`, ""]);
        } else {
          cap = `λ₁ = 0、λ₂ &lt; 0：q = λ₂y₂² ≤ 0，xᵀAx = 1 是<b>空集合</b>。改畫 xᵀAx = −1（紫色）：y₂ = ±1/√|λ₂|，兩條平行線。A 是<b>半負定</b>。`;
          line = LN.cEmpty; fin = "半負定（奇異）⟺ xᵀAx = −1 是兩條平行線";
          notes.push(["λ₁ = 0、λ₂ < 0", "strong"], ["xᵀAx = 1：空集合", "warn"], ["xᵀAx = −1：兩條平行線", ""]);
        }
        extra.push(() => ({ lines: [["nl", qn, "active", ""]],
          cap: `橘色虛線是零空間的方向（特徵值 0 的特徵向量）：沿著它 q 恆為 0，所以 xᵀAx = 0 不只在原點成立。這正是「半正定但不是正定」的意思：存在 x ≠ 0 使 xᵀAx = 0，A 奇異（det = ${S(E.det)}）。`,
          notes: [["橘線：Ax = 0 的方向", ""], [`det A = ${S(E.det)}`, ""]] }));
      } else {
        cap = `A 是零矩陣，q 恆為 0，xᵀAx = 1 和 xᵀAx = −1 都是空集合。零矩陣同時是半正定和半負定。`;
        line = LN.cEmpty; fin = "零矩陣：q ≡ 0";
        notes.push(["λ₁ = λ₂ = 0", "strong"], ["xᵀAx = ±1：空集合", "warn"]);
      }
      const nk = "c";
      push({ lines: axes, curves, dots, notes: hd.concat(lamNotes, notes), nk }, cap, line);
      let lastLines = axes;
      extra.forEach((fn) => {
        const x = fn();
        lastLines = axes.concat(x.lines);
        push({ lines: lastLines, curves, dots, notes: hd.concat(lamNotes, notes, x.notes), nk: "x" }, x.cap, line);
      });
      push({ lines: lastLines, curves, dots, notes: hd.concat(lamNotes, [[fin, "strong"], ["橢圓 ↔ 正定（碗）", ""], ["雙曲線 ↔ 不定（馬鞍）", ""], ["平行線 ↔ 半正定（山谷）", ""], ["空集合 ↔ 負定／半負定", ""]]), nk: "end" },
        `總結：${fin}。看 xᵀAx = 1 的形狀就知道定號：<b>橢圓 ↔ 正定、雙曲線 ↔ 不定、兩條平行線 ↔ 半正定、空集合 ↔ 負定或半負定</b>。若二次式還有一次項（例如 x₁² + 2x₁ − …），先配方把中心移到別處，二次部分的矩陣決定形狀。`, null);
      return r.frames;
    }

    const PRESETS = {
      "橢圓 5x₁² + 4x₁x₂ + 2x₂²": "5 4 2",
      "雙曲線（nycu-114-math-8）": "6 24 -1",
      "平行線 (x₁ − 2x₂)²": "1 -4 4",
      "負定": "-3 2 -2",
      "x₁x₂": "0 1 0",
      "圓 2x₁² + 2x₂²": "2 0 2",
      "零": "0 0 0",
    };
    const input = ui.input(player, { placeholder: "a b c：a x₁² + b x₁x₂ + c x₂²", value: PRESETS["橢圓 5x₁² + 4x₁x₂ + 2x₂²"], width: 150 });
    input.setAttribute("aria-label", "二次式係數 a b c");
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const c = parseCoef(input.value);
      if (typeof c === "string") return fail(c);
      let frames;
      try { frames = run(c); } catch (e) { return fail("數字太大，超出精確計算的範圍。"); }
      player.load(frames);
    };
    ui.button(player, "畫圖", go);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    const demo = run(parseCoef(PRESETS["橢圓 5x₁² + 4x₁x₂ + 2x₂²"]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：q = 5x₁² + 4x₁x₂ + 2x₂² 寫成對稱矩陣、找主軸、畫出 xᵀAx = 1。輸入三個係數 a b c 代表 a x₁² + b x₁x₂ + c x₂²（可用分數），按「畫圖」；快捷按鈕包含雙曲線、平行線、負定與零矩陣。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  // 圖 1：四種定號的等高線
  figure("pd-four-types", () => {
    const nodes = [], edges = [], labels = [];
    const s = 38, half = 82, top = 48, cy = top + half + 8;
    const panels = [
      { t: "正定", f: "q = 2x₁² + x₂²", lv: "等高線 q = 1、4", kind: "ell", sg: 1, note: "原點是唯一最低點" },
      { t: "半正定", f: "q = x₁²", lv: "等高線 q = 1、4", kind: "par", note: "整條 x₂ 軸都是谷底" },
      { t: "不定", f: "q = x₁² − x₂²", lv: "q = 1（藍）、−1（紫）", kind: "hyp", note: "原點是鞍點" },
      { t: "負定", f: "q = −2x₁² − x₂²", lv: "等高線 q = −1、−4", kind: "ell", sg: -1, note: "原點是唯一最高點" },
    ];
    panels.forEach((pn, k) => {
      const cx = 100 + k * 190;
      const P = (x, y) => [cx + s * x, cy - s * y];
      const ok = (X, Y) => Math.abs(X - cx) <= half && Math.abs(Y - cy) <= half;
      const id = "p" + k;
      [["a0", cx - half, cy], ["a1", cx + half, cy], ["b0", cx, cy - half], ["b1", cx, cy + half]].forEach(([nm, x, y]) => nodes.push({ id: id + nm, label: "", x, y, r: 0.5, state: "muted" }));
      edges.push({ from: id + "a0", to: id + "a1", state: "muted" }, { from: id + "b0", to: id + "b1", state: "muted" });
      const curve = (cid, pts, st, closed) => {
        let prev = null;
        pts.forEach((pt, i) => {
          const [X, Y] = P(pt[0], pt[1]);
          if (!ok(X, Y)) { prev = null; return; }
          const nid = id + cid + i;
          nodes.push({ id: nid, label: "", x: X, y: Y, r: 0.5, state: st });
          if (prev) edges.push({ from: prev, to: nid, state: st });
          prev = nid;
        });
        if (closed && prev) edges.push({ from: prev, to: id + cid + 0, state: st });
      };
      if (pn.kind === "ell") {
        [1, 4].forEach((c, j) => curve("e" + j, Array.from({ length: 48 }, (_, i) => { const t = 2 * Math.PI * i / 48; return [Math.sqrt(c / 2) * Math.cos(t), Math.sqrt(c) * Math.sin(t)]; }), pn.sg > 0 ? "compare" : "new", true));
        nodes.push({ id: id + "o", label: "", x: cx, y: cy, r: 5, state: "found" });
      } else if (pn.kind === "par") {
        [1, -1, 2, -2].forEach((x0, j) => curve("l" + j, [[x0, -2.1], [x0, 2.1]], "compare", false));
        const [X0, Y0] = P(0, 2.1), [X1, Y1] = P(0, -2.1);
        nodes.push({ id: id + "v0", label: "", x: X0, y: Y0, r: 0.5, state: "found" }, { id: id + "v1", label: "", x: X1, y: Y1, r: 0.5, state: "found" });
        edges.push({ from: id + "v0", to: id + "v1", state: "found" });
      } else {
        const br = (sg, swap, st, cid) => curve(cid, Array.from({ length: 31 }, (_, i) => { const t = -1.6 + 3.2 * i / 30; const a = sg * Math.cosh(t), b = Math.sinh(t); return swap ? [b, a] : [a, b]; }), st, false);
        br(1, false, "compare", "h0"); br(-1, false, "compare", "h1"); br(1, true, "new", "h2"); br(-1, true, "new", "h3");
        [[2.1, 2.1, -2.1, -2.1], [2.1, -2.1, -2.1, 2.1]].forEach((d, j) => {
          const [X0, Y0] = P(d[0], d[1]), [X1, Y1] = P(d[2], d[3]);
          nodes.push({ id: id + "as" + j + "a", label: "", x: X0, y: Y0, r: 0.5, state: "muted" }, { id: id + "as" + j + "b", label: "", x: X1, y: Y1, r: 0.5, state: "muted" });
          edges.push({ from: id + "as" + j + "a", to: id + "as" + j + "b", state: "muted", dashed: true });
        });
        nodes.push({ id: id + "o", label: "", x: cx, y: cy, r: 5, state: "active" });
      }
      labels.push({ id: id + "t", x: cx, y: 20, text: pn.t, cls: "strong" });
      labels.push({ id: id + "f", x: cx, y: cy + half + 22, text: pn.f });
      labels.push({ id: id + "l", x: cx, y: cy + half + 42, text: pn.lv });
      labels.push({ id: id + "n", x: cx, y: cy + half + 62, text: pn.note, cls: pn.kind === "hyp" ? "warn" : "ok" });
    });
    return { width: 760, height: 296, nodes, edges, labels };
  });

  // 圖 2：半正定陷阱——leading minors 全 ≥ 0，卻有 principal minor < 0
  figure("pd-minors-trap", () => {
    const A = [[1, 1, 0], [1, 1, 0], [0, 0, -1]];
    const nodes = [], labels = [];
    const cw = 30, gap = 33;
    const det = (idx) => minorDet(A.map((r) => r.map((x) => F(x))), idx).n;
    const sets = [
      { idx: [0], row: 0, lead: "D₁" }, { idx: [0, 1], row: 0, lead: "D₂" }, { idx: [0, 1, 2], row: 0, lead: "D₃" },
      { idx: [1], row: 1 }, { idx: [2], row: 1 }, { idx: [0, 2], row: 1 }, { idx: [1, 2], row: 1 },
    ];
    let col = [0, 0];
    sets.forEach((st, k) => {
      const c = col[st.row]++;
      const ox = st.row === 0 ? 120 + c * 170 : 70 + c * 140, oy = st.row === 0 ? 70 : 240;
      const v = det(st.idx), bad = v < 0;
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const on = st.idx.includes(i) && st.idx.includes(j);
          nodes.push({ id: `m${k}${i}${j}`, label: String(A[i][j]).replace("-", "−"), shape: "box", x: ox + (j - 1) * gap, y: oy + (i - 1) * gap, w: cw, h: 28, state: on ? (bad ? "removed" : st.lead ? "found" : "compare") : "muted" });
        }
      const nm = "{" + st.idx.map((i) => i + 1).join(",") + "}";
      labels.push({ id: "l" + k, x: ox, y: oy + 2 * gap + 8, text: (st.lead ? st.lead + " = " : nm + "：") + String(v).replace("-", "−"), cls: bad ? "warn" : "strong" });
    });
    labels.push({ id: "h0", x: 20, y: 16, text: "leading principal minors（左上角）：1、0、0 全部 ≥ 0", cls: "title", anchor: "start" });
    labels.push({ id: "h1", x: 20, y: 182, text: "其他 principal minors：{3}、{1,3}、{2,3} = −1 < 0 → 不是半正定", cls: "title", anchor: "start" });
    return { width: 600, height: 332, nodes, edges: [], labels };
  });
})();
