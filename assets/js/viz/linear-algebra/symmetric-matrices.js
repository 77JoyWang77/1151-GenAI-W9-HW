/* =====================================================================
   Symmetric Matrices（對稱矩陣與譜定理）主題的視覺化
   - symm-orth-diag : 輸入 2×2 或 3×3 對稱矩陣（可用分數），檢查對稱 → 求特徵值 → 每個 λ 的特徵空間 →
                      （重根時）在特徵空間內 Gram–Schmidt 正交化 → 單位化組出 Q、Λ → 驗算 QᵀQ = I、QᵀAQ = Λ →
                      譜分解 A = Σ λ P_λ（分數精確計算；Q 的元素寫成「整數 / √s」）
   - symm-ellipse   : 輸入 2×2 對稱矩陣，看單位圓經 A = QΛQᵀ（先 Qᵀ 轉、再 Λ 拉伸、再 Q 轉回）變成橢圓，
                      主軸就是特徵向量；輸入角度 θ 看一般向量 x 的 Ax 與 Rayleigh 商
   - 靜態圖：對稱與一般矩陣的特徵向量、特徵空間內的 Gram–Schmidt、譜分解、Rayleigh 商曲線
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/extract_code.py 從 code/linear-algebra/symmetric-matrices.c 原封不動抽出
  const CODE1 = [
    "int orthoDiag(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN]) {   /* 成功回傳 1 */",
    "  Frac ev[MAXN], basis[MAXN][MAXN];",
    "  int alg[MAXN], col = 0;",
    "  Poly rest;",
    "  if (!isSymmetric(A)) return 0;               /* 不對稱就不可能正交對角化 */",
    "  int k = eigenvalues(charPoly(A), ev, alg, &rest);",
    "  if (rest.deg > 0) return -1;                 /* 有無理特徵值：這裡只處理有理特徵值 */",
    "  for (int t = 0; t < k; t++) {",
    "    int g = eigenspace(A, ev[t], basis);       /* 對稱矩陣保證 g == alg[t]（譜定理） */",
    "    for (int a = 0; a < g; a++, col++) {",
    "      Frac v[MAXN];",
    "      for (int i = 0; i < n; i++) v[i] = basis[a][i];",
    "      for (int b = col - a; b < col; b++) {    /* Gram–Schmidt：只扣掉「同一個特徵空間」裡已做好的向量 */",
    "        Frac c = fdiv(dot(basis[a], w[b]), s[b]);   /* 投影係數 (v·w_b)/(w_b·w_b) */",
    "        for (int i = 0; i < n; i++) v[i] = fsub(v[i], fmul(c, w[b][i]));",
    "      }",
    "      toInteger(v);                            /* 只改長度不改方向，化成互質整數比較好看 */",
    "      for (int i = 0; i < n; i++) w[col][i] = v[i];",
    "      s[col] = dot(v, v);                      /* 長度平方：單位化就是除以 √s */",
    "      lam[col] = ev[t];",
    "    }",
    "  }",
    "  return 1;                                    /* 不同特徵空間的 w 自動正交，不用再做 */",
    "}",
    "",
    "int checkQtAQ(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN]) {   /* 驗算 QᵀAQ = Λ */",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++) {",
    "      Frac Aw[MAXN];",
    "      matVec(A, w[j], Aw);",
    "      Frac num = dot(w[i], Aw);                /* (QᵀAQ)_ij = w_iᵀ A w_j / √(s_i s_j) */",
    "      if (i != j && (!isZero(num) || !isZero(dot(w[i], w[j])))) return 0;   /* 非對角是 0，而且各行互相正交 */",
    "      if (i == j && !feq(fdiv(num, s[i]), lam[i])) return 0;                  /* 對角 = w_iᵀAw_i / s_i = λ_i */",
    "    }",
    "  return 1;",
    "}",
    "",
    "void projector(Frac w[MAXN], Frac s, Frac P[MAXN][MAXN]) {   /* P = q qᵀ：投影到 q 方向的矩陣 */",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++) P[i][j] = fdiv(fmul(w[i], w[j]), s);",
    "}",
    "",
    "void spectralSum(Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN], Frac S[MAXN][MAXN]) {   /* S = Σ λ_j q_j q_jᵀ */",
    "  Frac P[MAXN][MAXN];",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = 0; j < n; j++) S[i][j] = frac(0, 1);",
    "  for (int t = 0; t < n; t++) {",
    "    projector(w[t], s[t], P);",
    "    for (int i = 0; i < n; i++)",
    "      for (int j = 0; j < n; j++) S[i][j] = fadd(S[i][j], fmul(lam[t], P[i][j]));",
    "  }",
    "}"
  ];
  const CODE2 = [
    "void matVec(Frac A[MAXN][MAXN], Frac x[MAXN], Frac y[MAXN]) {   /* y = Ax */",
    "  for (int i = 0; i < n; i++) {",
    "    y[i] = frac(0, 1);",
    "    for (int j = 0; j < n; j++) y[i] = fadd(y[i], fmul(A[i][j], x[j]));",
    "  }",
    "}",
    "",
    "Frac rayleigh(Frac A[MAXN][MAXN], Frac x[MAXN]) {   /* x ≠ 0 */",
    "  Frac Ax[MAXN];",
    "  matVec(A, x, Ax);                            /* 先算 Ax */",
    "  return fdiv(dot(x, Ax), dot(x, x));          /* xᵀ(Ax) / xᵀx */",
    "}"
  ];
  const lnOf = (CODE) => (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const ln = lnOf(CODE1), ln2 = lnOf(CODE2);
  const LN = {
    sym: ln("if (!isSymmetric(A)) return 0;"),
    eig: ln("int k = eigenvalues(charPoly(A)"),
    irr: ln("if (rest.deg > 0) return -1;"),
    space: ln("int g = eigenspace(A, ev[t], basis);"),
    put: [ln("v[i] = basis[a][i];"), ln("w[col][i] = v[i];"), ln("lam[col] = ev[t];")],
    gs: [ln("Frac c = fdiv(dot(basis[a], w[b]), s[b]);"), ln("v[i] = fsub(v[i], fmul(c, w[b][i]));")],
    gsInt: ln("toInteger(v);"),
    norm: ln("s[col] = dot(v, v);"),
    done: ln("不同特徵空間的 w 自動正交"),
    check: [ln("Frac num = dot(w[i], Aw);"), ln("if (i != j && (!isZero(num)"), ln("if (i == j && !feq(fdiv(num, s[i]), lam[i]))")],
    proj: ln("P[i][j] = fdiv(fmul(w[i], w[j]), s);"),
    sum: ln("S[i][j] = fadd(S[i][j], fmul(lam[t], P[i][j]));"),
    mv: ln2("y[i] = fadd(y[i], fmul(A[i][j], x[j]));"),
    ray: [ln2("matVec(A, x, Ax);"), ln2("return fdiv(dot(x, Ax), dot(x, x));")],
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
  const isOne = (x) => x.n === 1 && x.d === 1;
  const eq = (x, y) => x.n === y.n && x.d === y.d;
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const coef = (x) => (isOne(x) ? "" : x.d === 1 ? S(x) : `(${S(x)})`);
  const lcm = (a, b) => a / gcd(a, b) * b;
  const absF = (x) => F(Math.abs(x.n), x.d);
  const val = (x) => x.n / x.d;
  const dot = (x, y) => x.reduce((s, xi, i) => add(s, mul(xi, y[i])), F(0));
  const matVec = (A, x) => A.map((row) => dot(row, x));
  const Ms = (M) => M.map((row) => row.map(S));
  const isqrt = (m) => { const r = Math.round(Math.sqrt(m)); return r * r === m ? r : -1; };

  // ---------- 多項式：c[k] 是 λ^k 的係數 ----------
  const SUP = ["", "", "²", "³"];
  const trim = (c) => { c = c.slice(); while (c.length > 1 && isZ(c[c.length - 1])) c.pop(); return c; };
  const padd = (a, b) => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, k) => add(a[k] || F(0), b[k] || F(0))));
  const psub = (a, b) => padd(a, b.map(neg));
  const pmul = (a, b) => { const r = Array.from({ length: a.length + b.length - 1 }, () => F(0)); a.forEach((x, i) => b.forEach((y, j) => (r[i + j] = add(r[i + j], mul(x, y))))); return trim(r); };
  const peval = (c, x) => c.reduceRight((s, a) => add(mul(s, x), a), F(0));
  const deflate = (c, r) => { const q = []; let carry = F(0); for (let k = c.length - 1; k >= 1; k--) { carry = add(mul(carry, r), c[k]); q[k - 1] = carry; } return q; };
  function Ptxt(c) {
    let s = "";
    for (let k = c.length - 1; k >= 0; k--) {
      const a = c[k];
      if (isZ(a)) continue;
      const body = k === 0 ? S(absF(a)) : coef(absF(a)) + "λ" + SUP[k];
      s += s === "" ? (a.n < 0 ? "−" : "") + body : (a.n < 0 ? " − " : " + ") + body;
    }
    return s || "0";
  }
  const lin = (r) => (isZ(r) ? "λ" : r.n > 0 ? `λ − ${S(r)}` : `λ + ${S(neg(r))}`);
  const vec = (v) => "(" + v.map(S).join(", ") + ")";
  const SUB = ["₁", "₂", "₃"];

  function charPoly(A) {                         // det(A − λI)
    const n = A.length;
    const e = (i, j) => (i === j ? [A[i][j], F(-1)] : [A[i][j]]);
    if (n === 2) return psub(pmul(e(0, 0), e(1, 1)), pmul(e(0, 1), e(1, 0)));
    let p = [F(0)];
    for (let j = 0; j < 3; j++) {
      const c1 = j === 0 ? 1 : 0, c2 = j === 2 ? 1 : 2;
      const term = pmul(e(0, j), psub(pmul(e(1, c1), e(2, c2)), pmul(e(1, c2), e(2, c1))));
      p = j === 1 ? psub(p, term) : padd(p, term);
    }
    return p;
  }
  function rationalRoot(m) {                     // 和 C 版同樣的試根順序
    let L = 1; m.forEach((a) => (L = lcm(L, a.d)));
    const ai = m.map((a) => a.n * (L / a.d));
    if (ai[0] === 0) return F(0);
    const a0 = Math.abs(ai[0]), an = Math.abs(ai[ai.length - 1]);
    for (let q = 1; q <= an; q++) {
      if (an % q) continue;
      for (let pp = 1; pp <= a0; pp++) {
        if (a0 % pp) continue;
        for (const s of [1, -1]) { const c = F(s * pp, q); if (isZ(peval(m, c))) return c; }
      }
    }
    return null;
  }
  function eigenvalues(A) {
    let m = charPoly(A);
    const lam = [], alg = [];
    let r;
    while (m.length > 1 && (r = rationalRoot(m))) {
      if (lam.length && eq(lam[lam.length - 1], r)) alg[alg.length - 1]++;
      else { lam.push(r); alg.push(1); }
      m = deflate(m, r);
    }
    return { p: charPoly(A), lam, alg, rest: m };
  }
  function rref(B) {
    const n = B.length, R = B.map((row) => row.slice()), pivcol = [];
    let r = 0;
    for (let c = 0; c < n && r < n; c++) {
      let p = r; while (p < n && isZ(R[p][c])) p++;
      if (p === n) continue;
      [R[r], R[p]] = [R[p], R[r]];
      const piv = R[r][c];
      R[r] = R[r].map((x) => div(x, piv));
      for (let i = 0; i < n; i++) if (i !== r && !isZ(R[i][c])) { const f = R[i][c]; R[i] = R[i].map((x, j) => sub(x, mul(f, R[r][j]))); }
      pivcol.push(c); r++;
    }
    return { R, pivcol };
  }
  function toInteger(v) {                        // 乘上正數倍化成互質整數（方向不變）
    let L = 1; v.forEach((x) => (L = lcm(L, x.d)));
    let w = v.map((x) => mul(x, F(L)));
    let g = 0; w.forEach((x) => (g = g ? gcd(g, x.n) : Math.abs(x.n)));
    if (g > 1) w = w.map((x) => F(x.n, g));
    return w;
  }
  function eigenspace(A, lam) {
    const n = A.length;
    const B = A.map((row, i) => row.map((x, j) => (i === j ? sub(x, lam) : x)));
    const { R, pivcol } = rref(B);
    const basis = [];
    for (let f = 0; f < n; f++) {
      if (pivcol.includes(f)) continue;
      const v = Array.from({ length: n }, (_, j) => F(j === f ? 1 : 0));
      pivcol.forEach((pc, i) => (v[pc] = neg(R[i][f])));
      basis.push(toInteger(v));
    }
    return { B, R, pivcol, basis };
  }
  // 單位向量的元素 k/√s：s 是完全平方就化成分數
  function unitStr(k, s) {
    if (isZ(k)) return "0";
    const r = isqrt(val(s));
    if (s.d === 1 && r > 0) return S(F(k.n, r * k.d));
    return (k.n < 0 ? "−" : "") + Math.abs(k.n) + "/√" + S(s);
  }
  const normTxt = (w, s) => { const r = isqrt(val(s)); return s.d === 1 && r > 0 ? (r === 1 ? vec(w) : `${vec(w)}/${r}`) : `${vec(w)}/√${S(s)}`; };

  function parse(text, only2) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (only2 && rows.length !== 2) return "這個動畫只畫平面上的 2×2 對稱矩陣，例如 5 2; 2 2（列與列用分號隔開）。";
    if (rows.length < 2 || rows.length > 3) return "請輸入 2×2 或 3×3 的方陣，列與列之間用分號 ; 隔開，例如 1 2 2; 2 1 2; 2 2 1。";
    const M = [];
    for (const r of rows) {
      const toks = r.split(/[\s,]+/).filter(Boolean), row = [];
      for (const t of toks) {
        const m = /^(-?\d+)(?:\/(\d+))?$/.exec(t);
        if (!m) return `「${esc(t)}」不是整數或分數（例如 3、-2、1/2）。`;
        const nn = +m[1], d = m[2] ? +m[2] : 1;
        if (d === 0) return "分母不能是 0。";
        if (Math.abs(nn) > 20 || d > 9) return "數字請在 −20～20 之間、分母不超過 9，畫面才放得下。";
        row.push(F(nn, d));
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M.length)) return `請輸入<b>方陣</b>：你輸入了 ${M.length} 列，每一列也要剛好 ${M.length} 個數。`;
    return M;
  }

  // ===================================================================
  // 動畫 1：正交對角化
  // ===================================================================
  const GX = 72, GY = 40, CW = 66, CH = 32;
  const ROW1 = 74, ROW2 = 268, SL = 130, SM = 380, NX = 515;

  register("symm-orth-diag", function (root) {
    const player = new Player(root, {
      title: "Orthogonal Diagonalization 正交對角化",
      width: 780, height: 400, code: CODE1, wide: true,
      legend: [["active", "pivot／正交化改過"], ["compare", "正在看"], ["new", "剛放進 Q"], ["found", "完成"], ["removed", "不對稱"]],
    });
    let n = 2;
    const cx = (c, j) => c + (j - (n - 1) / 2) * GX;

    function drawMat(nodes, labels, key, center, y0, spec) {
      if (!spec) return;
      spec.M.forEach((row, i) => row.forEach((t, j) => {
        const st = (spec.cs && spec.cs(i, j, t)) || (t === "?" ? "ghost" : t === "0" ? "muted" : "default");
        nodes.push({ id: key + i + j, label: t === "?" ? "" : t, shape: "box", x: cx(center, j), y: y0 + i * GY, w: CW, h: CH, state: st });
      }));
      labels.push({ id: key + "t", x: center, y: y0 - 34, text: spec.title, cls: "title" });
      (spec.foot || []).forEach((t, j) => t && labels.push({ id: key + "f" + j, x: cx(center, j), y: y0 + (n - 1) * GY + 36, text: t }));
    }
    function frame(caption, line, o = {}) {
      const nodes = [], labels = [];
      drawMat(nodes, labels, "a", SL, ROW1, o.m1);
      drawMat(nodes, labels, "b", SM, ROW1, o.m2);
      drawMat(nodes, labels, "Q", SL, ROW2, o.Q);
      drawMat(nodes, labels, "L", SM, ROW2, o.L);
      if (o.op) labels.push({ id: "op1", x: (SL + SM) / 2, y: ROW1 + (n - 1) * GY / 2 + 6, text: o.op, cls: "strong" });
      (o.notes || []).forEach((t, k) => labels.push({ id: "n" + k + "_" + (o.nk || ""), x: NX, y: ROW1 - 30 + k * 25, text: t[0], cls: t[1] || "", anchor: "start" }));
      (o.table || []).forEach((t, k) => labels.push({ id: "tb" + k, x: NX, y: ROW2 - 30 + k * 25, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }

    function run(A) {
      n = A.length;
      const r = new Recorder();
      const num = Ms(A);
      const Qm = Array.from({ length: n }, () => Array(n).fill("?"));
      const Lm = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? "?" : "0")));
      const Qst = Array(n).fill("default"), foot = Array(n).fill("");
      const Qspec = (title) => ({ title: title || "Q（行 = 特徵向量）", M: Qm.map((row) => row.slice()), foot: foot.slice(), cs: (i, j, t) => (t === "?" ? "ghost" : Qst[j]) });
      const Lspec = () => ({ title: "Λ（特徵值放對角線）", M: Lm.map((row) => row.slice()), cs: (i, j, t) => (i !== j ? "muted" : t === "?" ? "ghost" : Qst[j]) });

      // ---------- 1. 檢查對稱 ----------
      const bad = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!eq(A[i][j], A[j][i])) bad.push([i, j]);
      const symCs = (i, j) => (i === j ? "muted" : bad.some(([p, q]) => (p === i && q === j) || (p === j && q === i)) ? "removed" : "compare");
      if (bad.length) {
        const [p, q] = bad[0];
        r.push(frame(`${iconHTML("alert")} 先檢查 Aᵀ = A：a${SUB[p]}${SUB[q]} = ${S(A[p][q])}，但 a${SUB[q]}${SUB[p]} = ${S(A[q][p])}（紅色），<b>A 不對稱</b>。不對稱的矩陣<b>不可能</b>正交對角化：若 A = QΛQᵀ，取轉置得 Aᵀ = (QΛQᵀ)ᵀ = QΛᵀQᵀ = QΛQᵀ = A，一定對稱。它也許還能用一般的 A = PDP⁻¹ 對角化（見對角化頁），但 P 的行不會互相垂直。程式在這裡回傳 0。`, LN.sym,
          { m1: { title: "A", M: num, cs: symCs }, Q: Qspec(), L: Lspec(), notes: [["Aᵀ ≠ A", "warn"], [`a${SUB[p]}${SUB[q]} = ${S(A[p][q])} ≠ a${SUB[q]}${SUB[p]} = ${S(A[q][p])}`, ""], ["不能寫成 QΛQᵀ", "warn"], ["可試一般對角化 PDP⁻¹", ""]] }));
        return r.frames;
      }
      r.push(frame(`輸入的 ${n}×${n} 矩陣 A。先檢查 Aᵀ = A：對角線兩側對稱位置（藍色）兩兩相等，A 是<b>實對稱矩陣</b>。譜定理保證它一定能寫成 <b>A = QΛQᵀ</b>：Q 的行是<b>互相垂直的單位</b>特徵向量（所以 Q⁻¹ = Qᵀ），Λ 的對角線是特徵值。`, LN.sym,
        { m1: { title: "A", M: num, cs: symCs }, Q: Qspec(), L: Lspec(), notes: [["Aᵀ = A：對稱", "ok"], ["A = QΛQᵀ（Q⁻¹ = Qᵀ）", "strong"], ["Q 的行：單位、互相垂直", ""], ["Λ：特徵值（都是實數）", ""]] }));

      // ---------- 2. 特徵值 ----------
      const { p, lam, alg, rest } = eigenvalues(A);
      const factors = lam.map((x, t) => "(" + lin(x) + ")" + (alg[t] > 1 ? SUP[alg[t]] : "")).join("");
      const sign = n === 3 ? "−" : "";
      const eigTable = (geo) => lam.map((x, t) => [`λ = ${S(x)}：代數 ${alg[t]}` + (geo && geo[t] !== undefined ? `、幾何 ${geo[t]}` : ""), geo && geo[t] !== undefined ? "ok" : ""]);
      if (rest.length > 1) {
        let caption, notes;
        if (n === 2) {
          const a = A[0][0], b = A[0][1], d = A[1][1];
          const disc = add(mul(sub(a, d), sub(a, d)), mul(F(4), mul(b, b)));
          const tr = add(a, d);
          caption = `${iconHTML("alert")} det(A − λI) = ${esc(Ptxt(p))}，判別式 = (a − d)² + 4b² = ${S(disc)} 不是完全平方，特徵值 λ = (${S(tr)} ± √${S(disc)})/2 是<b>無理數</b>。注意判別式是平方和，<b>永遠 ≥ 0</b>：這就是 2×2 實對稱矩陣特徵值一定是實數的直接證明。正交對角化的步驟完全一樣，只是 Q 的元素會有巢狀根號，這個動畫用分數精確計算，不展開；下方的「橢圓」動畫可以用小數畫出它的主軸。`;
          notes = [["det(A − λI) =", "strong"], [Ptxt(p), ""], [`判別式 ${S(disc)} ≥ 0`, "ok"], ["兩個相異實數特徵值", ""], ["（無理數，不展開 Q）", "warn"]];
        } else {
          const tail = rest.length === 3 ? "剩下的二次因式沒有有理根" : "三次式沒有有理根";
          caption = `${iconHTML("alert")} det(A − λI) = ${esc(Ptxt(p))}，${tail}，特徵值含無理數。譜定理仍保證它們全是<b>實數</b>、A 一定能正交對角化，只是 Q、Λ 的元素不是分數或「整數/√整數」，這個動畫用分數精確計算，不展開。請換一個特徵值是有理數的矩陣（例如快捷按鈕）。`;
          notes = [["det(A − λI) =", "strong"], [Ptxt(p), ""], ["特徵值含無理數", "warn"], ["仍然全是實數（譜定理）", "ok"]];
        }
        r.push(frame(caption, LN.irr, { m1: { title: "A", M: num }, Q: Qspec(), L: Lspec(), notes, table: eigTable() }));
        return r.frames;
      }
      r.push(frame(`第 1 步：求特徵值（求法見特徵值頁）。det(A − λI) = ${esc(Ptxt(p))} = ${sign}${esc(factors)}，全是實數（對稱矩陣一定如此）。${lam.length === n ? `${n} 個特徵值<b>互不相同</b>：各自的特徵向量會<b>自動互相垂直</b>，只要單位化。` : `有<b>重根</b>：譜定理保證重根的特徵空間維度剛好等於重數，但從 RREF 讀出的基底不一定互相垂直，等一下要在特徵空間<b>裡面</b>正交化。`}`, LN.eig,
        { m1: { title: "A", M: num }, Q: Qspec(), L: Lspec(), notes: [["det(A − λI) =", "strong"], [Ptxt(p), ""], [`= ${sign}${factors}`, ""], [lam.length === n ? "特徵值相異 → 自動正交" : "有重根 → 特徵空間內要正交化", lam.length === n ? "ok" : "warn"]], table: eigTable() }));

      // ---------- 3. 每個特徵空間：基底 →（重根）Gram–Schmidt ----------
      const geo = [], W = [], Sq = [], Lc = [], spaceOf = [];
      let col = 0;
      for (let t = 0; t < lam.length; t++) {
        const L = lam[t];
        const { B, R, pivcol, basis } = eigenspace(A, L);
        const g = basis.length, rk = n - g;
        geo.push(g);
        const mag = absF(L);
        const AL = isZ(L) ? "A − 0I" : `A ${L.n > 0 ? "−" : "+"} ${isOne(mag) ? "" : mag.d === 1 ? S(mag) : "(" + S(mag) + ")"}I`;
        const free = (j) => !pivcol.includes(j);
        const rrefCs = (i, j, t2) => (pivcol[i] === j ? "active" : free(j) ? "compare" : t2 === "0" ? "muted" : "default");
        r.push(frame(`λ = ${S(L)}（代數重數 ${alg[t]}）：把 ${AL} 化成 RREF，rank = ${rk}，自由變數 ${g} 個（藍色的行），特徵空間 E<sub>${S(L)}</sub> 是 ${g} 維。${alg[t] > 1 ? `對稱矩陣的重根<b>一定</b>有 ${g} = ${alg[t]}，不會缺特徵向量（一般矩陣才可能缺）。` : "單根的特徵空間一定是 1 維。"}`, LN.space,
          { m1: { title: AL, M: Ms(B), cs: (i, j, t2) => (i === j ? "active" : t2 === "0" ? "muted" : "default") }, m2: { title: "RREF", M: Ms(R), cs: rrefCs }, op: "→", Q: Qspec(), L: Lspec(), nk: "s" + t,
            notes: [[`λ = ${S(L)}（代數重數 ${alg[t]}）`, "strong"], [`rank(${AL}) = ${rk}`, ""], [`dim E = ${n} − ${rk} = ${g}`, "ok"]], table: eigTable(geo) }));
        const c0 = col;
        basis.forEach((v, a) => {
          Qst[c0 + a] = "new";
          v.forEach((x, i) => (Qm[i][c0 + a] = S(x)));
          Lm[c0 + a][c0 + a] = S(L);
          spaceOf[c0 + a] = t;
        });
        r.push(frame(`每個自由變數輪流設 1 得到 E<sub>${S(L)}</sub> 的基底 ${esc(basis.map((v, a) => `v${SUB[c0 + a]} = ${vec(v)}`).join("、"))}，先放進 Q 的第 ${basis.map((_, a) => c0 + a + 1).join("、")} 行（紫色，還沒單位化），Λ 的同一個位置寫 ${S(L)}。`, LN.put,
          { m1: { title: "RREF", M: Ms(R), cs: rrefCs }, Q: Qspec("Q（先放特徵向量，還沒單位化）"), L: Lspec(), nk: "v" + t,
            notes: [[`λ = ${S(L)} 的特徵空間基底`, "strong"]].concat(basis.map((v, a) => [`v${SUB[c0 + a]} = ${vec(v)}`, ""])), table: eigTable(geo) }));
        // Gram–Schmidt（和 C 版同樣的順序）
        basis.forEach((bv, a) => {
          let v = bv.slice();
          const steps = [];
          for (let b = col - a; b < col; b++) {
            const dv = dot(bv, W[b]);
            const c = div(dv, Sq[b]);
            steps.push({ b, dv, c });
            v = v.map((x, i) => sub(x, mul(c, W[b][i])));
          }
          const vInt = toInteger(v);
          if (a > 0) {
            const allZero = steps.every((st) => isZ(st.dv));
            const dots = steps.map((st) => `v${SUB[col]}·w${SUB[st.b]} = ${S(st.dv)}`);
            if (allZero) {
              Qst[col] = "found";
              r.push(frame(`Gram–Schmidt：檢查 ${dots.join("、")}。內積已經是 0，v${SUB[col]} 本來就和同一個特徵空間裡前面的向量垂直，<b>不用修改</b>（RREF 剛好給了正交基底，這是運氣，不是保證）。`, LN.gs,
                { Q: Qspec(), L: Lspec(), nk: "g" + col, notes: [[`λ = ${S(L)} 的特徵空間內正交化`, "strong"]].concat(dots.map((d) => [d, "ok"])).concat([["已經垂直，不用改", "ok"]]), table: eigTable(geo) }));
            } else {
              const formula = steps.filter((st) => !isZ(st.dv)).map((st) => `(${S(st.c)})w${SUB[st.b]}`).join(" − ");
              vInt.forEach((x, i) => (Qm[i][col] = S(x)));
              Qst[col] = "active";
              r.push(frame(`Gram–Schmidt：${esc(dots.join("、"))} ≠ 0，同一個特徵空間的兩個特徵向量<b>不會自動垂直</b>。扣掉在前面向量上的投影：w${SUB[col]} = v${SUB[col]} − ${formula} = ${vec(v)}，整數化成 ${vec(vInt)}（橘色）。它是特徵向量的線性組合，<b>仍然在 E<sub>${S(L)}</sub> 裡</b>，所以還是 λ = ${S(L)} 的特徵向量，而且和 w${SUB[col - a]} 垂直。`, [LN.gs[0], LN.gs[1], LN.gsInt],
                { Q: Qspec(), L: Lspec(), nk: "g" + col,
                  notes: [[`λ = ${S(L)} 的特徵空間內正交化`, "strong"]].concat(steps.map((st) => [`v${SUB[col]}·w${SUB[st.b]} = ${S(st.dv)}，w${SUB[st.b]}·w${SUB[st.b]} = ${S(Sq[st.b])}`, isZ(st.dv) ? "ok" : "warn"])).concat([[`w${SUB[col]} = ${vec(vInt)}`, ""], [`檢查 w${SUB[col]}·w${SUB[col - a]} = ${S(dot(vInt, W[col - a]))}`, "ok"]]), table: eigTable(geo) }));
            }
          }
          W.push(vInt); Sq.push(dot(vInt, vInt)); Lc.push(L);
          col++;
        });
        for (let j = c0; j < col; j++) Qst[j] = "found";
      }

      // ---------- 4. 不同特徵空間：自動正交 ----------
      const pairs = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
      r.push(frame(`現在 Q 的 ${n} 行兩兩內積都是 0。<b>不同特徵值</b>的特徵向量是<b>自動</b>垂直的（對稱矩陣的定理：λ ≠ μ ⇒ xᵀy = 0），只有同一個特徵空間裡的才需要 Gram–Schmidt。`, LN.done,
        { Q: Qspec("Q（各行互相垂直，還沒單位化）"), L: Lspec(), nk: "orth",
          notes: [["兩兩內積：", "strong"]].concat(pairs.map(([i, j]) => [`w${SUB[i]}·w${SUB[j]} = ${S(dot(W[i], W[j]))}（${spaceOf[i] === spaceOf[j] ? "同一特徵空間" : "不同 λ，自動"}）`, "ok"])), table: eigTable(geo) }));

      // ---------- 5. 單位化 ----------
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) Qm[i][j] = unitStr(W[j][i], Sq[j]);
        const rr = isqrt(val(Sq[j]));
        foot[j] = rr > 0 ? `÷ ${rr}` : `÷ √${S(Sq[j])}`;
      }
      r.push(frame(`第 ${n > 2 ? "最後" : ""}一步：每一行除以自己的長度 ‖w‖ = √(w·w)（每行下方），變成單位向量：${esc(W.map((w, j) => `q${SUB[j]} = ${normTxt(w, Sq[j])}`).join("、"))}。單位化只改長度、不改方向，垂直關係不變。`, LN.norm,
        { Q: Qspec("Q（單位化完成）"), L: Lspec(), nk: "unit",
          notes: [["單位化：q = w / ‖w‖", "strong"]].concat(W.map((w, j) => [`‖w${SUB[j]}‖² = ${S(Sq[j])}`, ""])).concat([["Q 的行：正交規範", "ok"]]), table: eigTable(geo) }));

      // ---------- 6. 驗算 ----------
      const QtQ = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? "1" : S(dot(W[i], W[j])))));
      const QtAQ = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => {
        const nm = dot(W[i], matVec(A, W[j]));
        return i === j ? S(div(nm, Sq[i])) : isZ(nm) ? "0" : "?";
      }));
      const okL = QtAQ.every((row, i) => row.every((x, j) => (i === j ? x === S(Lc[i]) : x === "0")));
      r.push(frame(`驗算：QᵀQ 的 (i, j) 元素是 qᵢ·qⱼ，對角 1、其餘 0，所以 <b>QᵀQ = I、Q⁻¹ = Qᵀ</b>（不用求反矩陣）。QᵀAQ 的 (i, j) 元素是 wᵢᵀAwⱼ / √(sᵢsⱼ)：非對角都是 0，對角是 wᵢᵀAwᵢ / sᵢ = λᵢ，${okL ? "正好等於 Λ" : "和 Λ 不符（不該發生）"}。`, LN.check,
        { m1: { title: "QᵀQ", M: QtQ, cs: (i, j) => (i === j ? "found" : "muted") }, m2: { title: "QᵀAQ", M: QtAQ, cs: (i, j) => (i === j ? "found" : "muted") }, Q: Qspec("Q"), L: Lspec(), nk: "chk",
          notes: [["QᵀQ = I", "ok"], ["QᵀAQ = Λ", okL ? "ok" : "warn"], ["⟹ A = QΛQᵀ", "strong"]], table: eigTable(geo) }));

      // ---------- 7. 譜分解 ----------
      const total = Array.from({ length: n }, () => Array.from({ length: n }, () => F(0)));
      lam.forEach((L, t) => {
        const Pm = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => {
          let s = F(0);
          for (let c = 0; c < n; c++) if (spaceOf[c] === t) s = add(s, div(mul(W[c][i], W[c][j]), Sq[c]));
          return s;
        }));
        Pm.forEach((row, i) => row.forEach((x, j) => (total[i][j] = add(total[i][j], mul(L, x)))));
        const cols = spaceOf.map((s2, c) => (s2 === t ? c : -1)).filter((c) => c >= 0);
        const term = cols.map((c) => `q${SUB[c]}q${SUB[c]}ᵀ`).join(" + ");
        r.push(frame(`譜分解：把 λ = ${S(L)} 的單位特徵向量做外積加起來，P = ${term}（左上），它是<b>投影到 E<sub>${S(L)}</sub> 的矩陣</b>（rank ${cols.length}、P² = P）。外積 qqᵀ = wwᵀ / s 全是分數，而且<b>不受 q 取正負號影響</b>。`, LN.proj,
          { m1: { title: `P（λ = ${S(L)}）= ${term}`, M: Ms(Pm), cs: () => "compare" }, Q: Qspec("Q"), L: Lspec(), nk: "p" + t,
            notes: [[`λ = ${S(L)} 的投影矩陣`, "strong"], [`rank = ${cols.length} = dim E`, ""], ["P² = P，Pᵀ = P", ""]], table: eigTable(geo) }));
      });
      const same = total.every((row, i) => row.every((x, j) => eq(x, A[i][j])));
      r.push(frame(`把各個投影矩陣乘上自己的特徵值再加起來：${lam.map((L) => `${L.n < 0 ? "(" + S(L) + ")" : S(L)}·P<sub>${S(L)}</sub>`).join(" + ")} ${same ? "正好回到 A" : "不等於 A（不該發生）"}。這就是 <b>A = Σ λᵢ qᵢqᵢᵀ</b>：A 作用在 x 上，就是把 x 投影到各個特徵空間，再各自乘上 λ。`, LN.sum,
        { m1: { title: "Σ λ P", M: Ms(total), cs: () => "found" }, m2: { title: "A", M: num, cs: () => "found" }, op: "=", Q: Qspec("Q"), L: Lspec(), nk: "end",
          notes: [[same ? "Σ λ qqᵀ = A" : "不相符", same ? "ok" : "warn"], ["A = QΛQᵀ", "strong"], ["= Σ λᵢ qᵢqᵢᵀ", "strong"]], table: eigTable(geo) }));
      return r.frames;
    }

    const PRESETS = {
      "重根要正交化": "1 2 2; 2 1 2; 2 2 1",
      "相異特徵值（ncu-112-math-20）": "1 -1 2; -1 1 2; 2 2 2",
      "重根但已正交": "1 1 0; 1 1 0; 0 0 2",
      "λ = 0, 9, 9": "5 -2 -4; -2 8 -2; -4 -2 5",
      "2×2（nycu-114-math-8）": "6 12; 12 -1",
      "不對稱": "4 1; 2 3",
      "無理特徵值": "2 1; 1 1",
    };
    const input = ui.input(player, { placeholder: "例如 1 2 2; 2 1 2; 2 2 1", value: PRESETS["重根要正交化"], width: 200 });
    input.setAttribute("aria-label", "對稱矩陣 A");
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const M = parse(input.value);
      if (typeof M === "string") return fail(M);
      let frames;
      try { frames = run(M); } catch (e) { return fail("計算過程的分子或分母太大，超出精確計算的範圍。請換一個數字小一點的矩陣。"); }
      const long = frames.flatMap((f) => f.nodes).map((nd) => nd.label).find((s) => s && s.length > 7);
      if (long) return fail(`計算過程會出現 ${esc(long)} 這種太長的數，格子放不下。請換一個數字小一點的矩陣。`);
      player.load(frames);
    };
    ui.button(player, "正交對角化", go);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run(parse(PRESETS["重根要正交化"]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：這個 3×3 對稱矩陣的 λ = −1 是二重根，RREF 給的兩個特徵向量不垂直，要先在特徵空間裡 Gram–Schmidt，再單位化組出 Q，最後驗算 QᵀAQ = Λ 並寫出譜分解。也可以輸入自己的 2×2 或 3×3 對稱矩陣（列用 ; 隔開，可用分數如 1/2），按「正交對角化」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：單位圓 → 橢圓（2×2）
  // ===================================================================
  const fmt = (x) => { const s = (Math.round(x * 1000) / 1000).toString(); return (s === "-0" ? "0" : s).replace("-", "−"); };
  const fmt1 = (x) => (Math.round(x * 10) / 10).toString();
  function eig2(A) {                             // 2×2 對稱：λ₁ ≥ λ₂、q₁、q₂ = q₁ 轉 90°（讓 Q 是旋轉）
    const a = val(A[0][0]), b = val(A[0][1]), d = val(A[1][1]);
    const m = (a + d) / 2, rr = Math.hypot((a - d) / 2, b);
    const l1 = m + rr, l2 = m - rr;
    let q1;
    if (rr < 1e-12) q1 = [1, 0];
    else if (Math.abs(b) > 1e-12) { const h = Math.hypot(b, l1 - a); q1 = [b / h, (l1 - a) / h]; }
    else q1 = a >= d ? [1, 0] : [0, 1];
    if (q1[0] < -1e-12 || (Math.abs(q1[0]) < 1e-12 && q1[1] < 0)) q1 = [-q1[0], -q1[1]];
    const q2 = [-q1[1], q1[0]];
    // 精確字串：判別式是完全平方時，特徵值是分數，特徵向量方向是整數向量
    const tr = add(A[0][0], A[1][1]), det = sub(mul(A[0][0], A[1][1]), mul(A[0][1], A[1][0]));
    const disc = sub(mul(tr, tr), mul(F(4), det));
    const sn = isqrt(disc.n), sd = isqrt(disc.d);
    let L1s = fmt(l1), L2s = fmt(l2), q1s = `(${fmt(q1[0])}, ${fmt(q1[1])})`, q2s = `(${fmt(q2[0])}, ${fmt(q2[1])})`, exact = false;
    if (sn >= 0 && sd >= 0) {
      exact = true;
      const sq = F(sn, sd), L1 = div(add(tr, sq), F(2)), L2 = div(sub(tr, sq), F(2));
      L1s = S(L1); L2s = S(L2);
      if (rr >= 1e-12) {
        let w = isZ(A[0][1]) ? (val(A[0][0]) >= val(A[1][1]) ? [F(1), F(0)] : [F(0), F(1)]) : toInteger([A[0][1], sub(L1, A[0][0])]);
        if (w[0].n < 0 || (w[0].n === 0 && w[1].n < 0)) w = w.map(neg);
        const s = dot(w, w), w2 = [neg(w[1]), w[0]];
        q1s = normTxt(w, s); q2s = normTxt(w2, s);
      }
    }
    return { l1, l2, q1, q2, L1s, L2s, q1s, q2s, exact, equal: rr < 1e-12 };
  }

  register("symm-ellipse", function (root) {
    const W0 = 700, H0 = 400, CX = 230, CY = 200, RMAX = 170, NP = 36;
    const player = new Player(root, {
      title: "Unit Circle to Ellipse 單位圓到橢圓",
      width: W0, height: H0, code: CODE2, wide: true,
      legend: [["muted", "原本的單位圓"], ["compare", "圓上的點"], ["active", "追蹤的點 e₁"], ["found", "特徵向量方向"], ["new", "一般向量 x、Ax"]],
    });
    let A = null, E = null, sc = 1;
    const P = (x, y) => [CX + sc * x, CY - sc * y];
    const rot = (v, c, s) => [c * v[0] - s * v[1], s * v[0] + c * v[1]];

    // 單位圓上的點經過某個 2×2 變換 T 後的畫面
    function scene(T, o = {}) {
      const nodes = [], edges = [], labels = [];
      const L = (RMAX + 18) / sc;
      [["ax0", -L, 0], ["ax1", L, 0], ["ay0", 0, -L], ["ay1", 0, L], ["o", 0, 0]].forEach(([id, x, y]) => { const [X, Y] = P(x, y); nodes.push({ id, label: "", x: X, y: Y, r: 0.5, state: "muted" }); });
      edges.push({ from: "ax0", to: "ax1", state: "muted" }, { from: "ay0", to: "ay1", state: "muted" });
      for (let k = 0; k < NP; k++) {           // 參考用的單位圓（虛線）
        const t = 2 * Math.PI * k / NP, [X, Y] = P(Math.cos(t), Math.sin(t));
        nodes.push({ id: "c" + k, label: "", x: X, y: Y, r: 0.5, state: "muted" });
        edges.push({ from: "c" + k, to: "c" + ((k + 1) % NP), state: "muted", dashed: true });
      }
      for (let k = 0; k < NP; k++) {           // 被變換的點：同 id 在畫面之間平滑移動
        const t = 2 * Math.PI * k / NP, u = [Math.cos(t), Math.sin(t)];
        const v = T(u), [X, Y] = P(v[0], v[1]);
        nodes.push({ id: "p" + k, label: "", x: X, y: Y, r: k === 0 ? 5 : 2.5, state: k === 0 ? "active" : "compare" });
        edges.push({ from: "p" + k, to: "p" + ((k + 1) % NP), state: "compare" });
      }
      (o.arrows || []).forEach(([id, v, st, text, dx, dy]) => {
        const [X, Y] = P(v[0], v[1]);
        if (Math.hypot(v[0], v[1]) < 1e-9) {   // 長度 0 的箭頭（特徵值 0）：只在原點旁寫字
          if (text) labels.push({ id: "lt" + id, x: CX + 16, y: CY + 24, text: text + " = 0", cls: "strong", anchor: "start" });
          return;
        }
        nodes.push({ id: "t" + id, label: "", x: X, y: Y, r: 0.5, state: st });
        edges.push({ from: "o", to: "t" + id, state: st, directed: true });
        if (text) labels.push({ id: "lt" + id, x: X + (dx || 0), y: Y + (dy || 0), text, cls: "strong" });
      });
      (o.notes || []).forEach((t, k) => labels.push({ id: "n" + k + "_" + (o.nk || ""), x: 450, y: 40 + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels };
    }
    // 箭頭文字放在箭頭外側
    const tip = (v, gap = 24) => { const h = Math.hypot(v[0], v[1]) || 1; return [gap * v[0] / h, -gap * v[1] / h + 5]; };
    const arrow = (id, v, st, text) => { const [dx, dy] = tip(v); return [id, v, st, text, dx, dy]; };

    function header() {
      return [[`A = [${S(A[0][0])} ${S(A[0][1])}; ${S(A[1][0])} ${S(A[1][1])}]`, "strong"], [`λ₁ = ${E.L1s}，λ₂ = ${E.L2s}`, ""]];
    }
    function ellipseRun() {
      const r = new Recorder();
      const { l1, l2, q1, q2 } = E;
      const c = q1[0], s = q1[1];
      const Qt = (u) => rot(u, c, -s), Lam = (u) => [l1 * u[0], l2 * u[1]], Qm = (u) => rot(u, c, s);
      const id = (u) => u;
      const Av = (u) => [val(A[0][0]) * u[0] + val(A[0][1]) * u[1], val(A[1][0]) * u[0] + val(A[1][1]) * u[1]];
      const push = (T, caption, line, o) => { const f = scene(T, o); f.caption = caption; f.line = line; r.push(f); };
      const hd = header();
      push(id, `單位圓上的 ${NP} 個點（藍色，橘色大點是 e₁ = (1, 0)），看 A 把它們送到哪裡。A 是對稱矩陣，A = QΛQᵀ，所以「乘 A」可以拆成三個動作：Qᵀ、Λ、Q。`, null,
        { notes: hd.concat([["A = QΛQᵀ", "strong"], ["Qᵀ：轉動", ""], ["Λ：沿座標軸拉伸", ""], ["Q：轉回來", ""]]) });
      if (E.equal) {
        push(Av, Math.abs(l1) < 1e-12 ? `A = 0：λ₁ = λ₂ = 0，每個點都被送到原點，每個非零向量都是 λ = 0 的特徵向量。` : `λ₁ = λ₂ = ${E.L1s}：A = ${E.L1s}·I，<b>每個方向都是特徵向量</b>，圓只是等比例縮放成半徑 ${fmt(Math.abs(l1))} 的圓${l1 < 0 ? "（λ &lt; 0，每個點都翻到對面）" : ""}，沒有特定的主軸。這也是「特徵值全相同的對稱矩陣只能是 cI」的幾何意義。`, LN.mv,
          { notes: hd.concat([["A = cI：圓 → 圓", "ok"], ["任何方向都是特徵向量", ""]]) });
        return r.frames;
      }
      const qa = [arrow("1", q1, "found", "q₁"), arrow("2", q2, "found", "q₂")];
      push(id, `特徵向量 q₁ = ${E.q1s}（λ₁ = ${E.L1s}）、q₂ = ${E.q2s}（λ₂ = ${E.L2s}）。對稱矩陣的兩個特徵向量<b>互相垂直</b>（綠色箭頭），而且這裡取 q₂ = q₁ 逆時針轉 90°，讓 Q = [q₁ q₂] 是一個旋轉。`, null,
        { arrows: qa, notes: hd.concat([[`q₁ = ${E.q1s}`, ""], [`q₂ = ${E.q2s}`, ""], ["q₁ · q₂ = 0（垂直）", "ok"]]) });
      push(Qt, `第 1 個動作 Qᵀ：把整個平面轉 ${fmt(-Math.atan2(s, c) * 180 / Math.PI)}°，q₁ 轉到 x 軸、q₂ 轉到 y 軸。旋轉不改長度，所以<b>圓還是圓</b>，只是點的位置轉了（看橘色點）。Qᵀx 就是 x 在 {q₁, q₂} 這組座標下的座標 (q₁·x, q₂·x)。`, null,
        { arrows: [arrow("1", [1, 0], "found", "Qᵀq₁"), arrow("2", [0, 1], "found", "Qᵀq₂")], notes: hd.concat([["Qᵀ：換到特徵向量座標", "strong"], ["長度不變，圓還是圓", ""]]) });
      const neg2 = [l1, l2].some((x) => x < 0), zero = [l1, l2].some((x) => Math.abs(x) < 1e-12);
      push((u) => Lam(Qt(u)), `第 2 個動作 Λ：x 方向乘 λ₁ = ${E.L1s}、y 方向乘 λ₂ = ${E.L2s}，圓被拉成<b>主軸在座標軸上的橢圓</b>，半軸長 |λ₁| = ${fmt(Math.abs(l1))}、|λ₂| = ${fmt(Math.abs(l2))}。${neg2 ? "負的特徵值會把那個方向<b>翻到另一邊</b>（看橘色點），形狀仍是橢圓。" : ""}${zero ? "特徵值 0 把那個方向<b>壓扁成 0</b>，橢圓退化成一條線段：A 不可逆。" : ""}`, null,
        { arrows: [arrow("1", [l1, 0], "found", "λ₁e₁"), arrow("2", [0, l2], "found", "λ₂e₂")], notes: hd.concat([["Λ：沿軸拉伸", "strong"], [`半軸 ${fmt(Math.abs(l1))} 和 ${fmt(Math.abs(l2))}`, ""]]) });
      push(Av, `第 3 個動作 Q：轉回原來的方向。結果就是 A 乘上單位圓：<b>橢圓的主軸就是特徵向量 q₁、q₂ 的方向</b>，半軸長是 |λ₁|、|λ₂|。直接拿單位圓上的點乘 A 也會得到完全一樣的點（程式 matVec 就是這樣算的）。`, LN.mv,
        { arrows: [arrow("1", [l1 * q1[0], l1 * q1[1]], "found", "λ₁q₁"), arrow("2", [l2 * q2[0], l2 * q2[1]], "found", "λ₂q₂")], notes: hd.concat([["Q：轉回來 → A·(單位圓)", "strong"], ["主軸 = 特徵向量方向", "ok"], ["半軸長 = |特徵值|", "ok"]]) });
      return r.frames;
    }
    function vectorRun(deg) {
      const r = new Recorder();
      const { l1, l2, q1, q2 } = E;
      const th = deg * Math.PI / 180, x = [Math.cos(th), Math.sin(th)];
      const Av = (u) => [val(A[0][0]) * u[0] + val(A[0][1]) * u[1], val(A[1][0]) * u[0] + val(A[1][1]) * u[1]];
      const ax = Av(x);
      const c1 = x[0] * q1[0] + x[1] * q1[1], c2 = x[0] * q2[0] + x[1] * q2[1];
      const R = x[0] * ax[0] + x[1] * ax[1];
      const ang = Math.abs(Math.atan2(x[0] * ax[1] - x[1] * ax[0], x[0] * ax[0] + x[1] * ax[1])) * 180 / Math.PI;
      const parallel = Math.hypot(ax[0], ax[1]) < 1e-9 || ang < 0.05 || ang > 179.95;
      const push = (caption, line, o) => { const f = scene(Av, o); f.caption = caption; f.line = line; r.push(f); };
      const hd = header();
      const qa = E.equal ? [] : [arrow("1", [l1 * q1[0], l1 * q1[1]], "found", ""), arrow("2", [l2 * q2[0], l2 * q2[1]], "found", "")];   // 主軸只畫箭頭，字留給 x、Ax
      push(`取單位向量 x = (cos ${deg}°, sin ${deg}°) = (${fmt(x[0])}, ${fmt(x[1])})，Ax = (${fmt(ax[0])}, ${fmt(ax[1])})（紫色）。${Math.hypot(ax[0], ax[1]) < 1e-9 ? "Ax = 0 = 0·x：x 在 A 的零空間裡，是 λ = 0 的<b>特徵向量</b>。" : parallel ? "Ax 和 x 在同一條直線上：x 剛好是<b>特徵向量</b>。" : `Ax 和 x 夾 ${fmt1(ang)}°：x 不是特徵向量，乘 A 之後方向變了。只有沿著主軸（綠色）的向量方向不變。`}`, LN.ray[0],
        { arrows: qa.concat([arrow("x", x, "new", "x"), arrow("ax", ax, "new", "Ax")]), notes: hd.concat([[`x = (${fmt(x[0])}, ${fmt(x[1])})`, ""], [`Ax = (${fmt(ax[0])}, ${fmt(ax[1])})`, ""], [parallel ? "x 是特徵向量" : `夾角 ${fmt1(ang)}°`, parallel ? "ok" : ""]]) });
      push(`Rayleigh 商 R(x) = xᵀAx / xᵀx = ${fmt(R)}（x 是單位向量，分母 1）。把 x 寫成 c₁q₁ + c₂q₂，c₁ = ${fmt(c1)}、c₂ = ${fmt(c2)}，就有 R(x) = λ₁c₁² + λ₂c₂² = ${E.L1s}·${fmt(c1 * c1)} + ${E.L2s}·${fmt(c2 * c2)}：兩個特徵值的<b>加權平均</b>（權重 c₁² + c₂² = 1），所以一定介於 λ₂ = ${E.L2s} 和 λ₁ = ${E.L1s} 之間；x = ±q₁ 時最大、x = ±q₂ 時最小。`, LN.ray[1],
        { arrows: qa.concat([arrow("x", x, "new", "x"), arrow("ax", ax, "new", "Ax")]), notes: hd.concat([[`R(x) = xᵀAx = ${fmt(R)}`, "strong"], [`= λ₁·${fmt(c1 * c1)} + λ₂·${fmt(c2 * c2)}`, ""], [`${E.L2s} ≤ R(x) ≤ ${E.L1s}`, "ok"]]) });
      return r.frames;
    }

    const PRESETS = {
      "[2 1; 1 2]": "2 1; 1 2",
      "[5 2; 2 2]": "5 2; 2 2",
      "有負特徵值": "1 2; 2 -2",
      "有 0 特徵值": "1 1; 1 1",
      "cI": "2 0; 0 2",
      "無理特徵值": "2 1; 1 1",
      "nycu-114-math-8": "6 12; 12 -1",
    };
    const input = ui.input(player, { placeholder: "例如 5 2; 2 2", value: PRESETS["[2 1; 1 2]"], width: 130 });
    input.setAttribute("aria-label", "2×2 對稱矩陣 A");
    const thIn = ui.input(player, { placeholder: "θ°", value: "0", width: 54 });
    thIn.setAttribute("aria-label", "向量 x 的角度（度）");
    const fail = (msg, el) => {
      (el || input).classList.add("is-error"); setTimeout(() => (el || input).classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function setA() {
      const M = parse(input.value, true);
      if (typeof M === "string") { fail(M); return false; }
      if (!eq(M[0][1], M[1][0])) { fail(`a₁₂ = ${S(M[0][1])} ≠ a₂₁ = ${S(M[1][0])}，A 不對稱。不對稱矩陣也會把圓變成橢圓，但主軸<b>不是</b>特徵向量（特徵向量甚至不互相垂直），這個動畫只畫對稱的情況。`); return false; }
      A = M; E = eig2(A);
      sc = RMAX / Math.max(1, Math.abs(E.l1), Math.abs(E.l2));
      return true;
    }
    const goEllipse = () => { if (setA()) player.load(ellipseRun()); };
    const goVector = () => {
      const s = thIn.value.trim();
      if (!/^-?\d+$/.test(s) || Math.abs(+s) > 360) return fail("角度 θ 請輸入 −360～360 的整數（單位：度）。", thIn);
      if (setA()) player.load(vectorRun(+s));
    };
    ui.button(player, "畫橢圓", goEllipse);
    ui.button(player, "看向量 x", goVector);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; goEllipse(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && goEllipse());
    thIn.addEventListener("keydown", (e) => e.key === "Enter" && goVector());

    setA();
    const demo = ellipseRun();
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [2 1; 1 2] 把單位圓拆成「轉、拉、轉回」三步變成橢圓，主軸就是特徵向量。可以輸入自己的 2×2 對稱矩陣按「畫橢圓」，或輸入角度 θ 按「看向量 x」看一般向量的 Ax 與 Rayleigh 商。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 50, h: h || 32, state: st || "default" });
  const mat = (k, x0, y0, M, hl, g = 56, gy = 40, w) => M.flatMap((row, i) => row.map((v, j) => box(k + i + "_" + j, v, x0 + j * g, y0 + i * gy, (hl && hl(i, j, v)) || (v === "0" ? "muted" : "default"), w)));
  const pt = (id, x, y) => ({ id, label: "", x, y, r: 0.5, state: "muted" });

  // 圖 1：對稱矩陣的特徵向量互相垂直；一般矩陣不一定
  figure("symm-perp", () => {
    const nodes = [], edges = [], labels = [];
    const panel = (key, ox, oy, v1, v2, title, sub, ok) => {
      const s = 46;
      nodes.push(pt(key + "o", ox, oy), pt(key + "x0", ox - 120, oy), pt(key + "x1", ox + 120, oy), pt(key + "y0", ox, oy + 105), pt(key + "y1", ox, oy - 120));
      edges.push({ from: key + "x0", to: key + "x1", state: "muted" }, { from: key + "y0", to: key + "y1", state: "muted" });
      [[v1, "compare", "1"], [v2, "found", "2"]].forEach(([v, st, k]) => {
        const h = Math.hypot(v[0], v[1]);
        nodes.push(pt(key + "t" + k, ox + s * v[0], oy - s * v[1]));
        edges.push({ from: key + "o", to: key + "t" + k, state: st, directed: true });
        labels.push({ id: key + "l" + k, x: ox + s * v[0] + 22 * v[0] / h, y: oy - s * v[1] - 22 * v[1] / h + 5, text: `(${v.map((x) => String(x).replace("-", "−")).join(", ")})`, cls: "strong" });
      });
      labels.push({ id: key + "T", x: ox, y: 28, text: title, cls: "title" });
      labels.push({ id: key + "S", x: ox, y: 268, text: sub, cls: ok ? "ok" : "warn" });
    };
    panel("a", 160, 160, [2, 1], [-1, 2], "對稱 A = [5 2; 2 2]（λ = 6、1）", "(2, 1)·(−1, 2) = 0：垂直", true);
    panel("b", 480, 160, [1, 1], [-1, 2], "不對稱 B = [4 1; 2 3]（λ = 5、2）", "(1, 1)·(−1, 2) = 1：夾 71.6°", false);
    // 直角記號
    const u = [2 / Math.sqrt(5), 1 / Math.sqrt(5)], v = [-1 / Math.sqrt(5), 2 / Math.sqrt(5)], m = 14;
    nodes.push(pt("r1", 160 + m * u[0], 160 - m * u[1]), pt("r2", 160 + m * (u[0] + v[0]), 160 - m * (u[1] + v[1])), pt("r3", 160 + m * v[0], 160 - m * v[1]));
    edges.push({ from: "r1", to: "r2", state: "found" }, { from: "r2", to: "r3", state: "found" });
    return { width: 640, height: 290, nodes, edges, labels };
  });

  // 圖 2：重根時在特徵空間（平面）內做 Gram–Schmidt
  figure("symm-gram-schmidt", () => {
    const nodes = [], edges = [], labels = [];
    const O = [230, 228], s = 100;
    // 在 E₋₁ 平面內取正交座標：e = v₁/|v₁|；v₁ = (−1, 1, 0)、v₂ = (−1, 0, 1)，|v₁| = |v₂| = √2，夾角 60°
    const P = (a, b) => [O[0] + s * a, O[1] - s * b];
    const add2 = (id, a, b) => { const [x, y] = P(a, b); nodes.push(pt(id, x, y)); };
    add2("o", 0, 0); add2("v1", Math.SQRT2, 0); add2("v2", Math.SQRT2 / 2, Math.sqrt(6) / 2); add2("pj", Math.SQRT2 / 2, 0); add2("w2", 0, Math.sqrt(6) / 2);
    edges.push({ from: "o", to: "v1", state: "compare", directed: true }, { from: "o", to: "v2", state: "muted", directed: true },
      { from: "o", to: "pj", state: "active", directed: true }, { from: "pj", to: "v2", state: "muted", dashed: true },
      { from: "o", to: "w2", state: "found", directed: true });
    const lab = (id, a, b, text, cls, anchor, dy = 0) => { const [x, y] = P(a, b); labels.push({ id, x, y: y + dy, text, cls, anchor }); };
    lab("lv1", Math.SQRT2, 0, "w₁ = v₁ = (−1, 1, 0)", "strong", "start", 22);
    lab("lv2", Math.SQRT2 / 2, Math.sqrt(6) / 2, "v₂ = (−1, 0, 1)", "", "start", -8);
    lab("lpj", Math.SQRT2 / 2, 0, "投影 = (1/2)w₁", "", "middle", 22);
    labels.push({ id: "lw2", x: O[0] - 14, y: O[1] - s * Math.sqrt(6) / 2 + 4, text: "w₂ = v₂ − (1/2)w₁", cls: "strong", anchor: "end" });
    labels.push({ id: "lw3", x: O[0] - 14, y: O[1] - s * Math.sqrt(6) / 2 + 26, text: "∝ (−1, −1, 2)", cls: "ok", anchor: "end" });
    labels.push({ id: "t", x: 40, y: 24, text: "特徵空間 E₋₁ = {x + y + z = 0}（一個平面）", cls: "title", anchor: "start" });
    labels.push({ id: "r1", x: 450, y: 80, text: "v₁·v₂ = 1 ≠ 0：夾 60°", cls: "warn", anchor: "start" });
    labels.push({ id: "r2", x: 450, y: 110, text: "係數 (v₂·w₁)/(w₁·w₁) = 1/2", anchor: "start" });
    labels.push({ id: "r3", x: 450, y: 140, text: "w₂·w₁ = 1 − 1 + 0 = 0", cls: "ok", anchor: "start" });
    labels.push({ id: "r4", x: 450, y: 170, text: "w₂ 仍在平面內：", anchor: "start" });
    labels.push({ id: "r5", x: 450, y: 194, text: "還是 λ = −1 的特徵向量", anchor: "start" });
    return { width: 640, height: 260, nodes, edges, labels };
  });

  // 圖 3：譜分解 A = 3·q₁q₁ᵀ + 1·q₂q₂ᵀ
  figure("symm-spectral", () => {
    const nodes = []
      .concat(mat("A", 50, 90, [["2", "1"], ["1", "2"]]))
      .concat(mat("P", 220, 90, [["1/2", "1/2"], ["1/2", "1/2"]], () => "compare"))
      .concat(mat("R", 460, 90, [["1/2", "−1/2"], ["−1/2", "1/2"]], () => "found"));
    const labels = [
      { id: "tA", x: 78, y: 56, text: "A", cls: "title" },
      { id: "e", x: 164, y: 116, text: "= 3 ·", cls: "strong" },
      { id: "tP", x: 248, y: 56, text: "P₁ = q₁q₁ᵀ", cls: "title" },
      { id: "p", x: 370, y: 116, text: "+ 1 ·", cls: "strong" },
      { id: "tR", x: 488, y: 56, text: "P₂ = q₂q₂ᵀ", cls: "title" },
      { id: "q1", x: 248, y: 186, text: "q₁ = (1, 1)/√2，λ₁ = 3" },
      { id: "q2", x: 488, y: 186, text: "q₂ = (1, −1)/√2，λ₂ = 1" },
      { id: "n1", x: 320, y: 226, text: "P₁ + P₂ = I，P₁P₂ = 0，Pᵢ² = Pᵢ：兩個互相垂直方向的投影", anchor: "middle" },
      { id: "n2", x: 320, y: 254, text: "Ax = 3·(q₁ᵀx)q₁ + 1·(q₂ᵀx)q₂：先投影、再各自乘上特徵值", anchor: "middle", cls: "strong" },
    ];
    return { width: 640, height: 276, nodes, labels };
  });

  // 圖 4：Rayleigh 商 R(θ) 在單位圓上繞一圈的值（A = [5 2; 2 2]）
  figure("symm-rayleigh", () => {
    const nodes = [], edges = [], labels = [];
    const X0 = 70, X1 = 590, Y = (v) => 250 - v * 30, Xa = (d) => X0 + (X1 - X0) * d / 180;
    nodes.push(pt("a0", X0, Y(0)), pt("a1", X1 + 10, Y(0)), pt("b0", X0, Y(0) + 6), pt("b1", X0, Y(7)));
    edges.push({ from: "a0", to: "a1", state: "muted" }, { from: "b0", to: "b1", state: "muted" });
    const N = 60, phi = Math.atan2(1, 2) * 180 / Math.PI;
    for (let k = 0; k <= N; k++) {
      const d = 180 * k / N, t = d * Math.PI / 180, x = [Math.cos(t), Math.sin(t)];
      const R = 5 * x[0] * x[0] + 4 * x[0] * x[1] + 2 * x[1] * x[1];
      nodes.push(pt("r" + k, Xa(d), Y(R)));
      if (k) edges.push({ from: "r" + (k - 1), to: "r" + k, state: "compare" });
    }
    [6, 1].forEach((v, i) => {
      nodes.push(pt("h" + i + "a", X0, Y(v)), pt("h" + i + "b", X1, Y(v)));
      edges.push({ from: "h" + i + "a", to: "h" + i + "b", state: "found", dashed: true });
      labels.push({ id: "hl" + i, x: X0 - 8, y: Y(v) + 5, text: `λ${i ? "₂" : "₁"} = ${v}`, anchor: "end", cls: "ok" });
    });
    const dmax = phi, dmin = phi + 90;
    nodes.push({ id: "mx", label: "", x: Xa(dmax), y: Y(6), r: 5, state: "found" }, { id: "mn", label: "", x: Xa(dmin), y: Y(1), r: 5, state: "found" });
    labels.push({ id: "mxl", x: Xa(dmax), y: Y(6) - 14, text: "θ ≈ 26.6°：x = q₁ = (2, 1)/√5", anchor: "start" });
    labels.push({ id: "mnl", x: Xa(dmin), y: Y(1) + 20, text: "θ ≈ 116.6°：x = q₂ = (−1, 2)/√5", anchor: "middle" });
    [0, 45, 90, 135, 180].forEach((d) => labels.push({ id: "xt" + d, x: Xa(d), y: Y(0) + 22, text: d + "°" }));
    labels.push({ id: "tt", x: 320, y: 24, text: "R(x) = xᵀAx，x = (cos θ, sin θ)，A = [5 2; 2 2]", cls: "title" });
    return { width: 640, height: 290, nodes, edges, labels };
  });
})();
