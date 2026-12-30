/* =====================================================================
   Cayley–Hamilton Theorem（Cayley–Hamilton 定理與矩陣函數）主題的視覺化
   - ch-reduce : 輸入 2×2 或 3×3 整數矩陣與多項式 f（或 Aᵏ，k ≤ 50），逐步：
                 求特徵多項式 → 逐項算 Aᵏ 驗證 p(A) = 0 → 長除法 f(λ) ÷ p(λ) 取餘式 →
                 代入 r(A) 得 f(A) → 和直接連乘比對；另一個模式用 p(A) = 0 移項求 A⁻¹
                 （全部用 BigInt 分數精確計算）
   - 靜態圖：2×2 驗算、錯誤證明、伴隨矩陣證明、最小多項式比較、f(A) 算法選擇
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/linear-algebra/cayley-hamilton.c 原封不動取出
  const CODE = [
    "void charPoly(Mat A, Frac c[]) {",
    "  Frac tr = frac(0, 1);",
    "  for (int i = 0; i < n; i++) tr = fadd(tr, A[i][i]);",
    "  if (n == 2) {                                /* λ² − (tr A)λ + det A */",
    "    c[2] = frac(1, 1);",
    "    c[1] = fneg(tr);",
    "    c[0] = fsub(fmul(A[0][0], A[1][1]), fmul(A[0][1], A[1][0]));",
    "    return;",
    "  }",
    "  Frac m2 = frac(0, 1);                        /* 三個 2×2 主子式的和 */",
    "  for (int i = 0; i < 3; i++)",
    "    for (int j = i + 1; j < 3; j++) m2 = fadd(m2, fsub(fmul(A[i][i], A[j][j]), fmul(A[i][j], A[j][i])));",
    "  Frac det = frac(0, 1);                       /* 沿第 1 列餘因子展開 */",
    "  for (int j = 0; j < 3; j++) {",
    "    int c1 = (j == 0) ? 1 : 0, c2 = (j == 2) ? 1 : 2;",
    "    Frac minor = fsub(fmul(A[1][c1], A[2][c2]), fmul(A[1][c2], A[2][c1]));",
    "    det = (j == 1) ? fsub(det, fmul(A[0][j], minor)) : fadd(det, fmul(A[0][j], minor));",
    "  }",
    "  c[3] = frac(1, 1);                           /* λ³ − (tr A)λ² + (主子式和)λ − det A */",
    "  c[2] = fneg(tr);",
    "  c[1] = m2;",
    "  c[0] = fneg(det);",
    "}",
    "",
    "void polyOfMatrix(Frac c[], int deg, Mat A, Mat R) {",
    "  Mat P;",
    "  matIdentity(P, frac(1, 1));                  /* P = A⁰ = I */",
    "  matIdentity(R, c[0]);                        /* R = c[0]I */",
    "  for (int k = 1; k <= deg; k++) {",
    "    matMul(P, A, P);                           /* P = A^k（每輪多乘一個 A） */",
    "    if (!isZero(c[k])) matAddScaled(R, c[k], P);   /* R ← R + c[k]A^k */",
    "  }",
    "}",
    "",
    "int verifyCH(Mat A) {                          /* Cayley–Hamilton：p(A) 一定是零矩陣 */",
    "  Frac c[MAXN + 1];",
    "  Mat Z;",
    "  charPoly(A, c);",
    "  polyOfMatrix(c, n, A, Z);",
    "  return matIsZero(Z);",
    "}",
    "",
    "void polyMod(Frac f[], int fdeg, Frac p[], int pdeg, Frac q[], Frac r[]) {",
    "  for (int k = 0; k <= fdeg; k++) { r[k] = f[k]; q[k] = frac(0, 1); }   /* r 先放「還沒除完的部分」 */",
    "  for (int k = fdeg; k >= pdeg; k--) {         /* 每一輪消掉目前的最高次項 λ^k */",
    "    Frac t = r[k];",
    "    if (isZero(t)) continue;",
    "    q[k - pdeg] = t;                           /* 商多一項 t·λ^(k − pdeg) */",
    "    for (int j = 0; j <= pdeg; j++)            /* 減掉 t·λ^(k − pdeg)·p(λ) */",
    "      r[k - pdeg + j] = fsub(r[k - pdeg + j], fmul(t, p[j]));",
    "  }",
    "}                                              /* 結束時 r 只剩 λ^0 ～ λ^(pdeg − 1) 可能不是 0 */",
    "",
    "void reduceByCH(Frac f[], int fdeg, Mat A, Mat R) {   /* f(A) = r(A)：只要代入次數 < n 的餘式 */",
    "  Frac c[MAXN + 1], q[MAXDEG + 1], r[MAXDEG + 1];",
    "  charPoly(A, c);",
    "  if (fdeg < n) { polyOfMatrix(f, fdeg, A, R); return; }   /* 次數已經比 n 小，不用除 */",
    "  polyMod(f, fdeg, c, n, q, r);",
    "  polyOfMatrix(r, n - 1, A, R);                /* p(A) = 0，所以 q(A)p(A) 這部分整個消失 */",
    "}",
    "",
    "int inverseByCH(Mat A, Mat inv) {              /* 不可逆回傳 0 */",
    "  Frac c[MAXN + 1], g[MAXN];",
    "  charPoly(A, c);",
    "  if (isZero(c[0])) return 0;                  /* c[0] = (−1)ⁿ det A = 0：A 不可逆 */",
    "  for (int k = 0; k < n; k++) g[k] = c[k + 1]; /* g(λ) = (p(λ) − c[0]) / λ，所以 A·g(A) = −c[0]I */",
    "  polyOfMatrix(g, n - 1, A, inv);",
    "  Frac s = fdiv(frac(-1, 1), c[0]);",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++) inv[i][j] = fmul(inv[i][j], s);   /* A⁻¹ = −g(A) / c[0] */",
    "  return 1;",
    "}"
  ];
  const at = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const LN = {
    cpTrace: [at("for (int i = 0; i < n; i++) tr = fadd(tr, A[i][i]);")],
    cp2: [at("λ² − (tr A)λ + det A */"), at("c[1] = fneg(tr);"), at("c[0] = fsub(fmul(A[0][0], A[1][1])")],
    cpMinor: [at("Frac m2 = frac(0, 1);"), at("m2 = fadd(m2, fsub(")],
    cpDet: [at("Frac det = frac(0, 1);"), at("det = (j == 1) ?")],
    cp3: [at("c[3] = frac(1, 1);"), at("c[2] = fneg(tr);"), at("c[1] = m2;"), at("c[0] = fneg(det);")],
    pmInit: [at("P = A⁰ = I"), at("matIdentity(R, c[0]);")],
    pmStep: [at("P = A^k（每輪多乘一個 A）"), at("R ← R + c[k]A^k")],
    verify: [at("polyOfMatrix(c, n, A, Z);"), at("return matIsZero(Z);")],
    divInit: at("r 先放「還沒除完的部分」"),
    divStep: [at("for (int k = fdeg; k >= pdeg; k--) {"), at("q[k - pdeg] = t;"), at("r[k - pdeg + j] = fsub(")],
    divEnd: at("結束時 r 只剩"),
    small: at("次數已經比 n 小，不用除"),
    useR: at("polyOfMatrix(r, n - 1, A, R);"),
    invZero: at("if (isZero(c[0])) return 0;"),
    invG: at("for (int k = 0; k < n; k++) g[k] = c[k + 1];"),
    invEval: at("polyOfMatrix(g, n - 1, A, inv);"),
    invScale: [at("Frac s = fdiv(frac(-1, 1), c[0]);"), at("inv[i][j] = fmul(inv[i][j], s);")],
  };

  // ---------- BigInt 分數 ----------
  const B = BigInt;
  const babs = (x) => (x < 0n ? -x : x);
  const bgcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a || 1n; };
  const F = (n, d = 1n) => { n = B(n); d = B(d); if (d < 0n) { n = -n; d = -d; } const g = bgcd(n, d); return { n: n / g, d: d / g }; };
  const add = (x, y) => F(x.n * y.d + y.n * x.d, x.d * y.d);
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const neg = (x) => F(-x.n, x.d);
  const isZ = (x) => x.n === 0n;
  const isOne = (x) => x.n === 1n && x.d === 1n;
  const eq = (x, y) => x.n === y.n && x.d === y.d;
  const ZERO = F(0), ONE = F(1);
  const MAXLEN = 11;                            // 格子裡最多放幾個字元
  class TooBig extends Error {}
  const S = (x) => {
    const s = (x.d === 1n ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
    if (s.length > MAXLEN + 1) throw new TooBig(s);
    return s;
  };

  // ---------- 矩陣 ----------
  let n = 2;
  const eye = (s = ONE) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? s : ZERO)));
  const mmul = (X, Y) => X.map((row, i) => row.map((_, j) => row.reduce((s, x, k) => add(s, mul(x, Y[k][j])), ZERO)));
  const madd = (X, s, Y) => X.map((row, i) => row.map((x, j) => add(x, mul(s, Y[i][j]))));   // X + sY
  const mscale = (s, X) => X.map((row) => row.map((x) => mul(s, x)));
  const mIsZ = (X) => X.every((row) => row.every(isZ));
  const mEq = (X, Y) => X.every((row, i) => row.every((x, j) => eq(x, Y[i][j])));
  const mS = (X) => X.map((row) => row.map(S));

  // ---------- 多項式：c[k] 是 λ^k 的係數 ----------
  const SUPD = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sup = (k) => (k <= 1 ? "" : String(k).split("").map((ch) => SUPD[+ch]).join(""));
  const deg = (c) => { let d = c.length - 1; while (d > 0 && isZ(c[d])) d--; return d; };
  function P(c, v = "λ", maxTerms = 0) {
    const parts = [];
    for (let k = c.length - 1; k >= 0; k--) {
      const a = c[k];
      if (isZ(a)) continue;
      const ab = F(babs(a.n), a.d);
      const coefS = k === 0 ? S(ab) : isOne(ab) ? "" : ab.d === 1n ? S(ab) : `(${S(ab)})`;
      const body = k === 0 ? coefS : coefS + (v === "A" ? "A" : v) + sup(k);
      parts.push([a.n < 0n, k === 0 && v === "A" ? (coefS === "1" ? "I" : coefS + "I") : body]);
    }
    if (!parts.length) return v === "A" ? "0" : "0";
    let shown = parts, more = false;
    if (maxTerms && parts.length > maxTerms) { shown = parts.slice(0, maxTerms); more = true; }
    let s = shown.map(([ng, b], i) => (i === 0 ? (ng ? "−" : "") + b : (ng ? " − " : " + ") + b)).join("");
    if (more) s += " + ⋯";
    return s;
  }
  // λ^k 的係數寫法（用在說明文字）
  const termS = (t, k) => P(Object.assign(Array(k + 1).fill(ZERO), { [k]: t }));

  // ---------- 輸入解析 ----------
  function parseMatrix(text) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 2 || rows.length > 3) return "請輸入 2×2 或 3×3 的方陣，列與列之間用分號 ; 隔開，例如 4 1; 2 3。";
    const M = [];
    for (const r of rows) {
      const toks = r.split(/[\s,]+/).filter(Boolean), row = [];
      for (const t of toks) {
        if (!/^[-−]?\d+$/.test(t)) return `「${esc(t)}」不是整數。這個動畫只收整數矩陣（運算過程會自動出現分數）。`;
        const v = Number(t.replace("−", "-"));
        if (Math.abs(v) > 20) return "數字請在 −20～20 之間，畫面才放得下。";
        row.push(F(v));
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M.length)) return `Cayley–Hamilton 只對<b>方陣</b>有意義：你輸入了 ${M.length} 列，每一列也要剛好 ${M.length} 個數。`;
    return M;
  }

  function parsePoly(text) {
    let s = text.replace(/\s+/g, "").replace(/[−–]/g, "-").replace(/[λAt]/g, "x").replace(/\*/g, "");
    if (!s) return "請輸入多項式，例如 x^10 - x^5 + 1，或 A^20。";
    if (!/^[+-]/.test(s)) s = "+" + s;
    const re = /([+-])(\d*)(x(?:\^(\d+))?|I)?/y;
    const c = [];
    let pos = 0, terms = 0;
    while (pos < s.length) {
      re.lastIndex = pos;
      const m = re.exec(s);
      if (!m || m[0].length <= 1 || (m[2] === "" && !m[3])) return `看不懂「${esc(text)}」。請用 x 當變數，例如 x^10 - x^5 + 1、3x^2 + 2、A^20（I 代表常數 1）。`;
      pos = re.lastIndex;
      const coef = m[2] === "" ? 1 : Number(m[2]);
      if (coef > 1000) return "係數請在 1000 以內。";
      const k = !m[3] || m[3] === "I" ? 0 : m[4] === undefined ? 1 : Number(m[4]);
      if (k > 50) return `次數最多 50（你輸入了 x^${k}），不然係數會大到放不下。`;
      while (c.length <= k) c.push(ZERO);
      c[k] = add(c[k], F(m[1] === "-" ? -coef : coef));
      terms++;
    }
    if (terms > 8) return "最多 8 項，畫面才放得下。";
    if (c.every(isZ)) return "多項式不能是 0。";
    return c.slice(0, deg(c) + 1);
  }

  // ===================================================================
  // 動畫
  // ===================================================================
  register("ch-reduce", function (root) {
    const W = 800, H = 430;
    const player = new Player(root, {
      title: "Cayley–Hamilton Reduction Cayley–Hamilton 降次與求反矩陣",
      width: W, height: H, code: CODE, wide: true,
      legend: [["compare", "正在看的位置／這一項"], ["active", "剛算出來"], ["found", "完成、相符"], ["muted", "0"]],
    });

    const GY = 42, Y0 = 92, TY = 236, TL = 25;
    // grids: [{ key, title, M（字串）, st（整格狀態）, cs（個別格子狀態）}]；ops: 格子之間的符號
    function frame(caption, line, o = {}) {
      const nodes = [], labels = [];
      const grids = o.grids || [];
      const maxLen = Math.max(1, ...grids.flatMap((g) => g.M.flat().map((t) => t.length)));
      const cw = Math.max(46, Math.min(116, maxLen * 9.4 + 20)), gap = 8;
      const opw = (gi) => Math.max(54, ((o.ops || [])[gi] || "").length * 9.6 + 24);   // 格子之間的符號寬度
      const gw = (g) => g.M.length * cw + (g.M.length - 1) * gap;
      const total = grids.reduce((s, g, gi) => s + gw(g) + (gi < grids.length - 1 ? opw(gi) : 0), 0);
      let x = (W - total) / 2;
      grids.forEach((g, gi) => {
        const m = g.M.length;
        g.M.forEach((row, i) => row.forEach((t, j) => {
          const st = (g.cs && g.cs[i + "," + j]) || g.st || (t === "0" ? "muted" : "default");
          nodes.push({ id: g.key + i + j, label: t, shape: "box", x: x + j * (cw + gap) + cw / 2, y: Y0 + i * GY + (3 - m) * GY / 2, w: cw, h: 34, state: st });
        }));
        labels.push({ id: "t_" + g.key, x: x + gw(g) / 2, y: Y0 - 44, text: g.title, cls: "strong" });
        x += gw(g);
        if (gi < grids.length - 1) {
          labels.push({ id: "op" + gi, x: x + opw(gi) / 2, y: Y0 + GY, text: (o.ops || [])[gi] || "", cls: "strong" });
          x += opw(gi);
        }
      });
      (o.lines || []).forEach((t, k) => labels.push({ id: "l" + k + (o.lk || ""), x: 40, y: TY + k * TL, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }

    // 特徵多項式（共用）：回傳 c 與 frames 用的說明行
    function charPolyFrames(r, A, numA) {
      const tr = A.reduce((s, row, i) => add(s, row[i]), ZERO);
      const trTxt = A.map((row, i) => S(row[i])).join(" + ").replace(/\+ −/g, "− ");
      const diagCs = {}; for (let i = 0; i < n; i++) diagCs[i + "," + i] = "compare";
      let c;
      if (n === 2) {
        const det = sub(mul(A[0][0], A[1][1]), mul(A[0][1], A[1][0]));
        c = [det, neg(tr), ONE];
        r.push(frame(`2×2 的特徵多項式不用展開行列式：p(λ) = det(λI − A) = λ² − (tr A)λ + det A。tr A = ${trTxt} = ${S(tr)}（藍色對角線），det A = ${S(A[0][0])}·${S(A[1][1])} − ${S(A[0][1])}·${S(A[1][0])} = ${S(det)}。`, LN.cpTrace.concat(LN.cp2),
          { grids: [{ key: "A", title: "A", M: numA, cs: diagCs }], lines: [["p(λ) = λ² − (tr A)λ + det A", ""], [`tr A = ${S(tr)}，det A = ${S(det)}`, ""], [`p(λ) = ${P(c)}`, "strong"]] }));
        return c;
      }
      r.push(frame(`3×3 的特徵多項式 p(λ) = det(λI − A) = λ³ − (tr A)λ² + (主子式和)λ − det A。先算 tr A = ${trTxt} = ${S(tr)}（藍色對角線）。`, LN.cpTrace,
        { grids: [{ key: "A", title: "A", M: numA, cs: diagCs }], lines: [["p(λ) = λ³ − (tr A)λ² + (三個 2×2 主子式的和)λ − det A", ""], [`tr A = ${S(tr)}`, "strong"]] }));
      let m2 = ZERO; const ms = [];
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
        const v = sub(mul(A[i][i], A[j][j]), mul(A[i][j], A[j][i])); m2 = add(m2, v); ms.push([i, j, v]);
      }
      ms.forEach(([i, j, v], t) => {
        const cs = {}; [i, j].forEach((a) => [i, j].forEach((b) => (cs[a + "," + b] = "active")));
        r.push(frame(`第 ${t + 1} 個主子式 M<sub>${i + 1}${j + 1}</sub>：只保留第 ${i + 1}、${j + 1} 列和第 ${i + 1}、${j + 1} 行（橘色），2×2 行列式 = ${S(A[i][i])}·${S(A[j][j])} − ${S(A[i][j])}·${S(A[j][i])} = ${S(v)}。${t === 2 ? `三個加起來 = ${S(m2)}，這是 λ 的係數。` : ""}`, LN.cpMinor,
          { grids: [{ key: "A", title: "A", M: numA, cs }], lines: [[`tr A = ${S(tr)}`, ""], ...ms.slice(0, t + 1).map(([a, b, w]) => [`M${a + 1}${b + 1} = ${S(A[a][a])}·${S(A[b][b])} − ${S(A[a][b])}·${S(A[b][a])} = ${S(w)}`, ""]), ...(t === 2 ? [[`主子式和 = ${S(m2)}`, "strong"]] : [])] }));
      });
      let det = ZERO;
      for (let j = 0; j < 3; j++) {
        const c1 = j === 0 ? 1 : 0, c2 = j === 2 ? 1 : 2;
        const minor = sub(mul(A[1][c1], A[2][c2]), mul(A[1][c2], A[2][c1]));
        det = j === 1 ? sub(det, mul(A[0][j], minor)) : add(det, mul(A[0][j], minor));
      }
      c = [neg(det), m2, neg(tr), ONE];
      const row1 = {}; for (let j = 0; j < 3; j++) row1["0," + j] = "compare";
      r.push(frame(`det A 沿第 1 列餘因子展開 = ${S(det)}。組起來：p(λ) = λ³ − (${S(tr)})λ² + (${S(m2)})λ − (${S(det)}) = <b>${P(c)}</b>。`, LN.cpDet.concat(LN.cp3),
        { grids: [{ key: "A", title: "A", M: numA, cs: row1 }], lines: [[`tr A = ${S(tr)}，主子式和 = ${S(m2)}，det A = ${S(det)}`, ""], [`p(λ) = ${P(c)}`, "strong"]] }));
      return c;
    }

    // 驗證 p(A) = 0（逐項累加）；回傳 [I, A, A², …, Aⁿ]
    function verifyFrames(r, A, c) {
      const pw = [eye()];
      let R = eye(c[0]);
      const head = [[`p(λ) = ${P(c)}`, "strong"], ["驗證 p(A) = 0：R 從 c₀I 開始，每輪 P ← P·A，再加上 cₖ·P", ""]];
      r.push(frame(`Cayley–Hamilton 說 p(A) 一定是零矩陣。逐項驗證：P 從 A⁰ = I 開始，累加器 R 從常數項 ${S(c[0])}·I 開始。`, LN.verify.slice(0, 1).concat(LN.pmInit),
        { grids: [{ key: "P", title: "P = I", M: mS(pw[0]) }, { key: "R", title: `R = ${S(c[0])}·I`, M: mS(R), st: "active" }], ops: [""], lines: head }));
      for (let k = 1; k <= n; k++) {
        pw.push(mmul(pw[k - 1], A));
        R = madd(R, c[k], pw[k]);
        const last = k === n;
        r.push(frame(`k = ${k}：P ← P·A = A${sup(k) || ""}${k === 1 ? "" : "（上一輪的 A" + (sup(k - 1) || "") + " 再乘一次 A）"}，R ← R + (${S(c[k])})·A${sup(k)}。${last ? (mIsZ(R) ? "加完最後一項，R 的每個位置都是 0：<b>p(A) = 0</b> 成立。注意這是<b>零矩陣</b>，不是數字 0。" : "（不應該發生）") : ""}`, LN.pmStep,
          { grids: [{ key: "P", title: `P = A${sup(k)}`, M: mS(pw[k]), st: "compare" }, { key: "R", title: last ? "R = p(A)" : `R（加到 A${sup(k)} 項）`, M: mS(R), st: last && mIsZ(R) ? "found" : "active" }], ops: [""],
            lines: head.concat([[`加上 (${S(c[k])})·A${sup(k)}`, ""]]).concat(last ? [[`p(A) = ${P(c, "A")} = 0`, "ok"]] : []) }));
      }
      return pw;
    }

    // ---------- 模式 1：降次求 f(A) ----------
    function runReduce(A, f, fText) {
      n = A.length;
      const r = new Recorder();
      const numA = mS(A);
      const fd = deg(f);
      r.push(frame(`目標：算 f(A)，f(λ) = ${esc(P(f))}。直接代入要算到 A${sup(fd) || (fd === 1 ? "" : "⁰")}，連乘 ${Math.max(0, fd - 1)} 次矩陣乘法；Cayley–Hamilton 可以把它降到次數 &lt; ${n} 的多項式。`, null,
        { grids: [{ key: "A", title: "A", M: numA }], lines: [[`f(λ) = ${P(f, "λ", 8)}`, "strong"], ["步驟：特徵多項式 p → 驗證 p(A) = 0 → f ÷ p 取餘式 r → f(A) = r(A)", ""]] }));
      const c = charPolyFrames(r, A, numA);
      const pw = verifyFrames(r, A, c);

      let rem;
      if (fd < n) {
        rem = f.slice();
        r.push(frame(`f 的次數 ${fd} 已經小於 ${n}，不用除，直接代入。`, LN.small,
          { grids: [{ key: "A", title: "A", M: numA }], lines: [[`f(λ) = ${P(f)}`, "strong"], [`次數 ${fd} < n = ${n}`, ""]] }));
      } else {
        // 長除法
        rem = f.slice(); const q = Array(fd - n + 1).fill(ZERO);
        const steps = [];
        for (let k = fd; k >= n; k--) {
          const t = rem[k];
          if (isZ(t)) continue;
          q[k - n] = t;
          for (let j = 0; j <= n; j++) rem[k - n + j] = sub(rem[k - n + j], mul(t, c[j]));
          steps.push({ k, t, q: q.slice(), rem: rem.slice() });
        }
        const head = [[`f(λ) = ${P(f, "λ", 8)}`, ""], [`p(λ) = ${P(c)}`, ""]];
        r.push(frame(`長除法：每一輪看「還沒除完的部分」的最高次項 t·λᵏ，商加上 t·λ<sup>k−${n}</sup>，再減掉 t·λ<sup>k−${n}</sup>·p(λ)，最高次項就消掉了。p 的首項係數是 1，所以 t 不用除。共要做 ${steps.length} 輪。`, LN.divInit,
          { grids: [{ key: "A", title: "A", M: numA }], lines: head.concat([["還沒除完：" + P(f, "λ", 8), "strong"]]) }));
        const show = steps.length <= 8 ? steps.map((s, i) => [s, i]) : [0, 1, 2].map((i) => [steps[i], i]).concat([[null, -1]], [steps.length - 2, steps.length - 1].map((i) => [steps[i], i]));
        show.forEach(([s, i]) => {
          if (!s) {
            r.push(frame(`中間還有 ${steps.length - 5} 輪，做法完全一樣（每輪消掉一個最高次項），這裡省略。`, LN.divStep,
              { grids: [{ key: "A", title: "A", M: numA }], lines: head.concat([["⋯ 同樣的步驟重複 " + (steps.length - 5) + " 輪 ⋯", ""]]) }));
            return;
          }
          const lastStep = i === steps.length - 1;
          const qd = s.q.slice();
          r.push(frame(`第 ${i + 1} 輪：最高次項是 ${esc(termS(s.t, s.k))}，商加上 ${esc(termS(s.t, s.k - n))}，減掉 (${esc(termS(s.t, s.k - n))})·p(λ)。${lastStep ? `剩下的次數已經 &lt; ${n}，除完了。` : ""}`, LN.divStep,
            { grids: [{ key: "A", title: "A", M: numA }], lk: i,
              lines: head.concat([[`商 q(λ) = ${P(qd, "λ", 3)}`, ""], [`${lastStep ? "除完，餘式" : "還沒除完"}：${P(s.rem.slice(0, Math.max(n, s.k)), "λ", 6)}`, lastStep ? "ok" : "strong"]]) }));
        });
        rem = rem.slice(0, n);
        r.push(frame(`結果：f(λ) = q(λ)·p(λ) + r(λ)，r(λ) = <b>${esc(P(rem))}</b>。代入 A：f(A) = q(A)·p(A) + r(A)，而 p(A) = 0（剛剛驗證過），所以 <b>f(A) = r(A)</b>。高次的部分整個消失了。`, LN.divEnd,
          { grids: [{ key: "A", title: "A", M: numA }], lines: [[`f(λ) = q(λ)·p(λ) + r(λ)`, ""], [`r(λ) = ${P(rem)}`, "strong"], ["f(A) = q(A)·0 + r(A) = r(A)", "ok"]] }));
      }
      // 代入 r(A)
      const rd = rem.length - 1;
      let R = eye(rem[0]);
      const rhead = [[`r(λ) = ${P(rem)}`, "strong"], ["A⁰ = I、A¹ = A" + (n === 3 ? "、A² 上一段已經算過" : ""), ""]];
      r.push(frame(`代入 r(A)：從常數項 ${S(rem[0])}·I 開始累加。需要的 A 的次方（最多 A${sup(n - 1) || ""}）在驗證 p(A) = 0 時都算過了。`, fd < n ? LN.pmInit : [LN.useR].concat(LN.pmInit),
        { grids: [{ key: "R", title: `R = ${S(rem[0])}·I`, M: mS(R), st: "active" }], lines: rhead }));
      for (let k = 1; k <= rd; k++) {
        if (isZ(rem[k])) continue;
        R = madd(R, rem[k], pw[k]);
        r.push(frame(`加上 (${S(rem[k])})·A${sup(k)}。`, LN.pmStep,
          { grids: [{ key: "P", title: `A${sup(k)}`, M: mS(pw[k]), st: "compare" }, { key: "R", title: "R", M: mS(R), st: "active" }], ops: [""], lines: rhead.concat([[`R ← R + (${S(rem[k])})·A${sup(k)}`, ""]]) }));
      }
      // 直接連乘比對
      let Pk = eye(), D = eye(f[0]);
      for (let k = 1; k <= fd; k++) { Pk = mmul(Pk, A); if (!isZ(f[k])) D = madd(D, f[k], Pk); }
      const ok = mEq(R, D);
      r.push(frame(`和直接代入比對：直接算要連乘到 A${sup(fd) || (fd === 1 ? "" : "⁰")}（${Math.max(0, fd - 1)} 次矩陣乘法），結果${ok ? "<b>完全相同</b>" : "不同（不應該發生）"}。餘式法只需要 A 的 ${n - 1} 次以下的次方，k 再大都一樣快。`, null,
        { grids: [{ key: "R", title: "r(A)", M: mS(R), st: ok ? "found" : "removed" }, { key: "D", title: "直接代入 f(A)", M: mS(D), st: ok ? "found" : "removed" }], ops: ["="],
          lines: [[`f(λ) = ${P(f, "λ", 8)}`, ""], [`r(λ) = ${P(rem)}`, ""], [ok ? "r(A) = f(A)，兩種算法一致" : "不一致", ok ? "ok" : "warn"]] }));
      return r.frames;
    }

    // ---------- 模式 2：求 A⁻¹ ----------
    function runInverse(A) {
      n = A.length;
      const r = new Recorder();
      const numA = mS(A);
      r.push(frame(`目標：只用 p(A) = 0 和矩陣乘法求 A⁻¹，不做列運算。`, null,
        { grids: [{ key: "A", title: "A", M: numA }], lines: [["p(A) = Aⁿ + ⋯ + c₁A + c₀I = 0", ""], ["⇒ A·(Aⁿ⁻¹ + ⋯ + c₁I) = −c₀I", ""], ["⇒ A⁻¹ = −(Aⁿ⁻¹ + ⋯ + c₁I) / c₀（c₀ ≠ 0 時）", "strong"]] }));
      const c = charPolyFrames(r, A, numA);
      const pw = verifyFrames(r, A, c);
      if (isZ(c[0])) {
        r.push(frame(`${iconHTML("alert")} 常數項 c₀ = ${n === 2 ? "det A" : "−det A"} = 0：0 是特徵值，A <b>不可逆</b>。p(A) = 0 只能得到 A·g(A) = 0，右邊不是 I 的倍數，沒辦法移項。`, LN.invZero,
          { grids: [{ key: "A", title: "A", M: numA, st: "removed" }], lines: [[`p(λ) = ${P(c)}`, "strong"], ["c₀ = 0 ⇒ det A = 0 ⇒ A 不可逆", "warn"]] }));
        return r.frames;
      }
      const g = c.slice(1);
      r.push(frame(`c₀ = ${S(c[0])} ≠ 0。把常數項移到右邊，左邊提出 A：A·g(A) = −c₀I = ${S(neg(c[0]))}·I，其中 g(λ) = (p(λ) − c₀)/λ = ${esc(P(g))}（係數往下移一格）。`, LN.invG,
        { grids: [{ key: "A", title: "A", M: numA }], lines: [[`p(λ) = ${P(c)}`, ""], [`A·g(A) = ${S(neg(c[0]))}·I`, ""], [`g(λ) = ${P(g)}`, "strong"]] }));
      let G = eye(g[0]);
      const ghead = [[`g(λ) = ${P(g)}`, "strong"]];
      r.push(frame(`算 g(A)：從常數項 ${S(g[0])}·I 開始。`, [LN.invEval].concat(LN.pmInit),
        { grids: [{ key: "R", title: `G = ${S(g[0])}·I`, M: mS(G), st: "active" }], lines: ghead }));
      for (let k = 1; k < n; k++) {
        G = madd(G, g[k], pw[k]);
        r.push(frame(`加上 (${S(g[k])})·A${sup(k)}${k === 1 ? "" : "（A² 驗證時算過）"}。`, LN.pmStep,
          { grids: [{ key: "P", title: `A${sup(k)}`, M: mS(pw[k]), st: "compare" }, { key: "R", title: "G", M: mS(G), st: "active" }], ops: [""], lines: ghead.concat([[`G ← G + (${S(g[k])})·A${sup(k)}`, ""]]) }));
      }
      const s = div(F(-1), c[0]);
      const inv = mscale(s, G);
      r.push(frame(`A⁻¹ = −g(A)/c₀ = (${S(s)})·G。分數是從 c₀ 這個除數來的；c₀ = ${n === 2 ? "det A" : "−det A"}，所以這和「反矩陣 = 伴隨矩陣 / det」一致。`, LN.invScale,
        { grids: [{ key: "R", title: "G = g(A)", M: mS(G) }, { key: "V", title: "A⁻¹", M: mS(inv), st: "active" }], ops: [`×(${S(s)})`], lines: [[`A⁻¹ = −g(A) / (${S(c[0])})`, "strong"]] }));
      const Ichk = mmul(A, inv);
      const ok = mEq(Ichk, eye());
      r.push(frame(`驗算 A·A⁻¹ ${ok ? "= I，正確" : "≠ I（不應該發生）"}。整個過程只用到 ${n - 1} 次矩陣乘法（A${n === 3 ? "、A²" : ""}），沒有做任何列運算。`, null,
        { grids: [{ key: "V", title: "A⁻¹", M: mS(inv) }, { key: "C", title: "A·A⁻¹", M: mS(Ichk), st: ok ? "found" : "removed" }], ops: [""], lines: [[ok ? "A·A⁻¹ = I" : "A·A⁻¹ ≠ I", ok ? "ok" : "warn"]] }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const PRESETS = {
      "A¹⁰ − A⁵ + I": ["-2 -6; 1 3", "A^10 - A^5 + I"],
      "A⁵（2×2）": ["4 1; 2 3", "A^5"],
      "Fibonacci A²⁰": ["1 1; 1 0", "A^20"],
      "3×3：A⁶": ["2 1 0; 1 3 1; 0 1 2", "A^6"],
      "重根 A¹⁰": ["3 1; -1 1", "A^10"],
    };
    const inA = ui.input(player, { placeholder: "矩陣，例如 4 1; 2 3", value: PRESETS["A¹⁰ − A⁵ + I"][0], width: 170 });
    const inF = ui.input(player, { placeholder: "f，例如 x^10 - x^5 + 1", value: PRESETS["A¹⁰ − A⁵ + I"][1], width: 170 });
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const fail = (el, msg) => {
      flash(el);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const guard = (el, fn) => {
      try { return fn(); } catch (e) {
        if (e instanceof TooBig) { fail(el, `計算過程會出現 ${esc(e.message)} 這麼長的數，格子放不下。請把次數調小，或換一個數字小一點的矩陣。`); return null; }
        throw e;
      }
    };
    const goReduce = () => {
      const A = parseMatrix(inA.value);
      if (typeof A === "string") return fail(inA, A);
      const f = parsePoly(inF.value);
      if (typeof f === "string") return fail(inF, f);
      const frames = guard(inF, () => runReduce(A, f, inF.value));
      if (frames) player.load(frames);
    };
    const goInverse = () => {
      const A = parseMatrix(inA.value);
      if (typeof A === "string") return fail(inA, A);
      const frames = guard(inA, () => runInverse(A));
      if (frames) player.load(frames);
    };
    ui.button(player, "降次求 f(A)", goReduce);
    ui.button(player, "求 A⁻¹", goInverse);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { inA.value = PRESETS[key][0]; inF.value = PRESETS[key][1]; goReduce(); }, "ghost"));
    ui.button(player, "3×3 求 A⁻¹", () => { inA.value = "2 1 0; 1 3 1; 0 1 2"; goInverse(); }, "ghost");
    ui.button(player, "不可逆", () => { inA.value = "1 2; 2 4"; goInverse(); }, "ghost");
    [inA, inF].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && goReduce()));

    const demo = runReduce(parseMatrix(PRESETS["A¹⁰ − A⁵ + I"][0]), parsePoly(PRESETS["A¹⁰ − A⁵ + I"][1]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [−2 −6; 1 3] 的特徵多項式是 λ² − λ，所以 A² = A，A¹⁰ − A⁵ + I 一路降到 I。也可以輸入自己的 2×2 或 3×3 整數矩陣（列用 ; 隔開）和多項式 f（用 x，例如 x^20 或 2x^3 - x + 4，次數 ≤ 50），按「降次求 f(A)」；按「求 A⁻¹」看用 p(A) = 0 移項求反矩陣。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 52, h: h || 34, state: st || "default" });
  const grid = (k, x0, y0, M, st, g = 58, gy = 42, w = 52) => M.flatMap((row, i) => row.map((v, j) => box(k + i + "_" + j, v, x0 + j * g, y0 + i * gy, typeof st === "function" ? st(i, j, v) : (st || (v === "0" ? "muted" : "default")), w)));

  // 圖 1：A = [4 1; 2 3]，A² − 7A + 10I = 0
  figure("ch-verify-2x2", () => {
    const xs = [70, 230, 390, 560], y = 92;
    const nodes = grid("a", xs[0], y, [["18", "7"], ["14", "11"]], "compare")
      .concat(grid("b", xs[1], y, [["−28", "−7"], ["−14", "−21"]], "compare"))
      .concat(grid("c", xs[2], y, [["10", "0"], ["0", "10"]], "compare"))
      .concat(grid("d", xs[3], y, [["0", "0"], ["0", "0"]], "found"));
    const mid = (x) => x + 29;
    return {
      width: 680, height: 240, nodes,
      labels: [
        { id: "h", x: 340, y: 26, text: "A = [4 1; 2 3]，p(λ) = λ² − 7λ + 10", cls: "strong" },
        { id: "t1", x: mid(xs[0]), y: 62, text: "A²", cls: "title" }, { id: "t2", x: mid(xs[1]), y: 62, text: "−7A", cls: "title" },
        { id: "t3", x: mid(xs[2]), y: 62, text: "+10I", cls: "title" }, { id: "t4", x: mid(xs[3]), y: 62, text: "p(A)", cls: "title" },
        { id: "o1", x: 186, y: 113, text: "+", cls: "strong" }, { id: "o2", x: 346, y: 113, text: "+", cls: "strong" }, { id: "o3", x: 510, y: 113, text: "=", cls: "strong" },
        { id: "n1", x: 340, y: 186, text: "左上：18 − 28 + 10 = 0；右上：7 − 7 + 0 = 0；左下：14 − 14 + 0 = 0；右下：11 − 21 + 10 = 0" },
        { id: "n2", x: 340, y: 214, text: "四個位置都是 0：p(A) 是零矩陣，不是數字 0", cls: "ok" },
      ],
    };
  });

  // 圖 2：錯誤證明 vs 正確理解
  figure("ch-wrong-proof", () => {
    const L = 170, R = 500;
    const nodes = [
      box("l1", "λI − A：元素含 λ 的矩陣", L, 80, "default", 250, 36),
      box("l2", "det → p(λ) = λ² − 7λ + 10", L, 160, "compare", 250, 36),
      box("l3", "p(A) = A² − 7A + 10I（2×2 矩陣）", L, 240, "found", 310, 36),
      box("r1", "把 λ 換成 A：AI − A", R, 80, "default", 250, 36),
      box("r2", "= 零矩陣，det(0) = 0", R, 160, "removed", 250, 36),
      box("r3", "得到的是「數字 0」", R, 240, "removed", 250, 36),
    ];
    const edges = [
      { from: "l1", to: "l2", state: "visited", directed: true }, { from: "l2", to: "l3", state: "visited", directed: true },
      { from: "r1", to: "r2", state: "removed", directed: true }, { from: "r2", to: "r3", state: "removed", directed: true },
    ];
    return {
      width: 680, height: 330, nodes, edges,
      labels: [
        { id: "t1", x: L, y: 34, text: "正確：先算行列式，再代入", cls: "ok" },
        { id: "t2", x: R, y: 34, text: "錯誤：先代入，再算行列式", cls: "warn" },
        { id: "a1", x: L + 18, y: 122, text: "λ 是純量", anchor: "start" }, { id: "a2", x: L + 18, y: 202, text: "多項式代入矩陣", anchor: "start" },
        { id: "b1", x: R + 18, y: 122, text: "λ 被換成矩陣", anchor: "start" }, { id: "b2", x: R + 18, y: 202, text: "det 的結果永遠是數", anchor: "start" },
        { id: "n", x: 340, y: 300, text: "左邊要證的是 2×2 零矩陣，右邊只得到一個純量 0：型態都不一樣，等號不能接起來" },
      ],
    };
  });

  // 圖 3：伴隨矩陣證明（n = 3）的係數比較與伸縮相消
  figure("ch-adjugate-proof", () => {
    const rows = [
      ["λ³", "B₂ = I", "× A³", "A³B₂ = A³"],
      ["λ²", "B₁ − AB₂ = c₂I", "× A²", "A²B₁ − A³B₂ = c₂A²"],
      ["λ¹", "B₀ − AB₁ = c₁I", "× A", "AB₀ − A²B₁ = c₁A"],
      ["λ⁰", "−AB₀ = c₀I", "× I", "−AB₀ = c₀I"],
    ];
    const xs = [60, 210, 360, 540], ws = [64, 200, 70, 236], y0 = 82, gy = 46;
    const nodes = [];
    rows.forEach((r, i) => r.forEach((t, j) => nodes.push(box("c" + i + j, t, xs[j], y0 + i * gy, j === 0 ? "muted" : j === 3 ? "compare" : "default", ws[j], 36))));
    nodes.push(box("sum", "相加：0 = A³ + c₂A² + c₁A + c₀I = p(A)", 400, y0 + 4 * gy + 14, "found", 400, 38));
    return {
      width: 700, height: 340, nodes,
      labels: [
        { id: "h0", x: xs[0], y: 44, text: "λ 的次數", cls: "title" }, { id: "h1", x: xs[1], y: 44, text: "比較兩邊係數", cls: "title" },
        { id: "h2", x: xs[2], y: 44, text: "左乘", cls: "title" }, { id: "h3", x: xs[3], y: 44, text: "得到", cls: "title" },
        { id: "n", x: 350, y: 326, text: "右欄相加時，A³B₂、A²B₁、AB₀ 都正負各出現一次，整個相消（伸縮和）" },
      ],
    };
  });

  // 圖 4：特徵多項式相同、最小多項式不同
  figure("ch-minpoly-compare", () => {
    const D = [["2", "0", "0"], ["0", "2", "0"], ["0", "0", "3"]], J = [["2", "1", "0"], ["0", "2", "0"], ["0", "0", "3"]];
    const nodes = grid("d", 72, 82, D, (i, j, v) => (i === j ? "compare" : "muted"), 56, 42, 48)
      .concat(grid("j", 432, 82, J, (i, j, v) => (i === j ? "compare" : v === "1" ? "active" : "muted"), 56, 42, 48));
    return {
      width: 680, height: 330, nodes,
      labels: [
        { id: "a", x: 128, y: 44, text: "D = diag(2, 2, 3)", cls: "strong" }, { id: "b", x: 488, y: 44, text: "J（多一個 1）", cls: "strong" },
        { id: "a1", x: 128, y: 210, text: "p(λ) = (λ − 2)²(λ − 3)" }, { id: "b1", x: 488, y: 210, text: "p(λ) = (λ − 2)²(λ − 3)" },
        { id: "a2", x: 128, y: 238, text: "(D − 2I)(D − 3I) = 0", cls: "strong" }, { id: "b2", x: 488, y: 238, text: "(J − 2I)(J − 3I) ≠ 0", cls: "strong" },
        { id: "a3", x: 128, y: 266, text: "m(λ) = (λ − 2)(λ − 3)：無重根", cls: "ok" }, { id: "b3", x: 488, y: 266, text: "m(λ) = (λ − 2)²(λ − 3)：有重根", cls: "warn" },
        { id: "a4", x: 128, y: 294, text: "可對角化" }, { id: "b4", x: 488, y: 294, text: "不可對角化" },
        { id: "m", x: 308, y: 124, text: "同一個 p(λ)", cls: "title" },
      ],
    };
  });

  // 圖 5：怎麼算 f(A)
  figure("ch-fa-flow", () => {
    const nodes = [
      box("q", "要算 f(A)", 400, 40, "compare", 150, 36),
      box("a", "f 是高次多項式", 140, 130, "default", 190, 36),
      box("b", "A 可對角化", 400, 130, "default", 170, 36),
      box("c", "一般情形（含 eᴬ）", 645, 130, "default", 210, 36),
      box("a2", "f ÷ p 取餘式 r，f(A) = r(A)", 140, 220, "found", 260, 36),
      box("b2", "f(A) = P f(D) P⁻¹", 400, 220, "found", 200, 36),
      box("c2", "r 次數 < n，r(λᵢ) = f(λᵢ)", 645, 220, "found", 250, 36),
      box("c3", "重根再加 r′(λᵢ) = f′(λᵢ)", 645, 290, "active", 250, 36),
    ];
    const edges = [["q", "a"], ["q", "b"], ["q", "c"], ["a", "a2"], ["b", "b2"], ["c", "c2"], ["c2", "c3"]].map(([from, to]) => ({ from, to, state: "visited", directed: true }));
    return {
      width: 780, height: 340, nodes, edges,
      labels: [{ id: "n", x: 140, y: 290, text: "要知道 p(λ)", anchor: "middle" }, { id: "n2", x: 400, y: 290, text: "要先求 P、D", anchor: "middle" }],
    };
  });
})();
