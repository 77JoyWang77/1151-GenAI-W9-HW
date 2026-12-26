/* =====================================================================
   Singular Value Decomposition（奇異值分解）主題的視覺化
   - svd-steps   : 輸入 2×2、2×3 或 3×2 整數矩陣，逐步：G = AᵀA → 特徵值 → 特徵空間（重根時 Gram–Schmidt）得 V →
                   σ = √λ 填進 Σ → uⱼ = Avⱼ/σⱼ → 用 N(Aᵀ) 補齊 U → 驗算 Σ σ u vᵀ = A → 讀出四大子空間
                   （特徵值是整數時全程分數精確計算，向量寫成「整數向量 ÷ √s」；無理特徵值時改用小數）
   - svd-ellipse : 輸入 2×2 矩陣，看單位圓依序經過 Vᵀ（轉）、Σ（拉伸）、U（轉）變成橢圓，主軸半長 σ₁、σ₂
   - 靜態圖：full／reduced SVD 的形狀、四大子空間的對應、幾何三步驟、外積展開與低秩近似
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/extract_code.py 從 code/linear-algebra/svd.c 原封不動抽出
  const CODE1 = [
    "int svd(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN], Frac z[MAXN][MAXN], Frac t[MAXN]) {",
    "  Frac G[MAXN][MAXN], B[MAXN][MAXN], ev[MAXN], basis[MAXN][MAXN];",
    "  int alg[MAXN], col = 0, r = 0;",
    "  Poly rest;",
    "  gram(A, G);                                  /* 第 1 步：G = AᵀA，n×n 對稱、半正定 */",
    "  int k = eigenvalues(charPoly(G, n), ev, alg, &rest);   /* 第 2 步：特徵值 λ₁ ≥ λ₂ ≥ … ≥ 0 */",
    "  if (rest.deg > 0) return -1;                 /* 有無理特徵值：這裡只處理有理的情形 */",
    "  for (int e = 0; e < k; e++) {                /* 第 3 步：每個特徵空間的單位正交基底 → V 的行 */",
    "    for (int i = 0; i < n; i++)",
    "      for (int j = 0; j < n; j++) B[i][j] = (i == j) ? fsub(G[i][j], ev[e]) : G[i][j];   /* G − λI */",
    "    int g = nullSpace(B, n, n, basis);         /* 對稱矩陣保證 g = 重數 */",
    "    for (int a = 0; a < g; a++) {",
    "      for (int i = 0; i < n; i++) w[col + a][i] = basis[a][i];",
    "      lam[col + a] = ev[e];",
    "    }",
    "    gramSchmidt(w, s, col, col + g, n);        /* 重根時要在特徵空間裡正交化 */",
    "    col += g;",
    "  }",
    "  for (int j = 0; j < n && !isZero(lam[j]); j++, r++) {   /* 第 4、5 步：σ = √λ，u = Av / σ */",
    "    matVecA(A, w[j], z[j]);                    /* Aw 的方向就是 u 的方向（σ > 0 不改方向） */",
    "    toInteger(z[j], m);",
    "    t[j] = dot(z[j], z[j], m);",
    "  }",
    "  for (int i = 0; i < n; i++)                  /* 第 6 步：r < m 時用 N(Aᵀ) 補齊 U */",
    "    for (int j = 0; j < m; j++) B[i][j] = A[j][i];",
    "  int g = nullSpace(B, n, m, basis);           /* dim N(Aᵀ) = m − r */",
    "  for (int a = 0; a < g; a++)",
    "    for (int i = 0; i < m; i++) z[r + a][i] = basis[a][i];",
    "  gramSchmidt(z, t, r, r + g, m);",
    "  return r;                                    /* rank = 非零奇異值的個數 */",
    "}",
    "",
    "int checkSVD(Frac A[MAXN][MAXN], Frac w[MAXN][MAXN], Frac s[MAXN], Frac lam[MAXN], Frac z[MAXN][MAXN], Frac t[MAXN], int r) {",
    "  Frac S[MAXN][MAXN];",
    "  for (int i = 0; i < n; i++)                  /* V、U 的行兩兩正交 */",
    "    for (int j = i + 1; j < n; j++) if (!isZero(dot(w[i], w[j], n))) return 0;",
    "  for (int i = 0; i < m; i++)",
    "    for (int j = i + 1; j < m; j++) if (!isZero(dot(z[i], z[j], m))) return 0;",
    "  for (int i = 0; i < m; i++)",
    "    for (int j = 0; j < n; j++) S[i][j] = frac(0, 1);",
    "  for (int k = 0; k < r; k++) {",
    "    int ok;                                    /* σ u vᵀ = √(λ / (t s)) · z wᵀ，根號裡一定是完全平方 */",
    "    Frac c = ratSqrt(fdiv(lam[k], fmul(t[k], s[k])), &ok);",
    "    if (!ok) return 0;",
    "    for (int i = 0; i < m; i++)",
    "      for (int j = 0; j < n; j++) S[i][j] = fadd(S[i][j], fmul(c, fmul(z[k][i], w[k][j])));",
    "  }",
    "  for (int i = 0; i < m; i++)",
    "    for (int j = 0; j < n; j++) if (!feq(S[i][j], A[i][j])) return 0;",
    "  return 1;",
    "}"
  ];
  const CODE2 = [
    "void svdApply2(double U[2][2], double sig[2], double V[2][2], double x[2], double y[2]) {",
    "  double a[2], b[2];",
    "  for (int i = 0; i < 2; i++) a[i] = V[0][i] * x[0] + V[1][i] * x[1];   /* a = Vᵀx：x 在 v₁、v₂ 方向的座標 */",
    "  for (int i = 0; i < 2; i++) b[i] = sig[i] * a[i];                     /* b = Σa：沿座標軸拉伸 σᵢ 倍 */",
    "  for (int i = 0; i < 2; i++) y[i] = U[i][0] * b[0] + U[i][1] * b[1];   /* y = Ub：轉到 u₁、u₂ 方向 */",
    "}"
  ];
  const lnOf = (CODE) => (s) => {
    const k = CODE.findIndex((l) => l.includes(s));
    if (k < 0) throw new Error("找不到程式碼行：" + s);
    return k + 1;
  };
  const ln = lnOf(CODE1), ln2 = lnOf(CODE2);
  const LN = {
    gram: ln("gram(A, G);"),
    eig: ln("int k = eigenvalues(charPoly(G, n), ev, alg, &rest);"),
    irr: ln("if (rest.deg > 0) return -1;"),
    space: [ln("B[i][j] = (i == j) ? fsub(G[i][j], ev[e]) : G[i][j];"), ln("int g = nullSpace(B, n, n, basis);")],
    put: [ln("w[col + a][i] = basis[a][i];"), ln("lam[col + a] = ev[e];")],
    gs: ln("gramSchmidt(w, s, col, col + g, n);"),
    sig: ln("for (int j = 0; j < n && !isZero(lam[j]); j++, r++) {"),
    u: [ln("matVecA(A, w[j], z[j]);"), ln("toInteger(z[j], m);"), ln("t[j] = dot(z[j], z[j], m);")],
    comp: [ln("int g = nullSpace(B, n, m, basis);"), ln("z[r + a][i] = basis[a][i];")],
    compGs: ln("gramSchmidt(z, t, r, r + g, m);"),
    ret: ln("/* rank = 非零奇異值的個數 */"),
    orth: [ln("if (!isZero(dot(w[i], w[j], n))) return 0;"), ln("if (!isZero(dot(z[i], z[j], m))) return 0;")],
    sum: [ln("Frac c = ratSqrt(fdiv(lam[k], fmul(t[k], s[k])), &ok);"), ln("S[i][j] = fadd(S[i][j], fmul(c, fmul(z[k][i], w[k][j])));")],
    same: ln("if (!feq(S[i][j], A[i][j])) return 0;"),
    vt: ln2("a[i] = V[0][i] * x[0] + V[1][i] * x[1];"),
    sg: ln2("b[i] = sig[i] * a[i];"),
    uu: ln2("y[i] = U[i][0] * b[0] + U[i][1] * b[1];"),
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
  const val = (x) => x.n / x.d;
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const lcm = (a, b) => a / gcd(a, b) * b;
  const dot = (x, y) => x.reduce((s, xi, i) => add(s, mul(xi, y[i])), F(0));
  const isqrt = (v) => { if (v < 0) return -1; const r = Math.round(Math.sqrt(v)); return r * r === v ? r : -1; };
  const ratSqrt = (x) => { const a = isqrt(x.n), b = isqrt(x.d); return a >= 0 && b >= 0 ? F(a, b) : null; };
  const SUB = ["₁", "₂", "₃"];
  const SUP = ["", "", "²", "³"];
  const fmt = (x, k = 3) => { const p = 10 ** k; let s = (Math.round(x * p) / p).toString(); if (s === "-0") s = "0"; return s.replace("-", "−"); };
  const vec = (v) => "(" + v.map(S).join(", ") + ")";
  const fvec = (v) => "(" + v.map((x) => fmt(x)).join(", ") + ")";
  function radical(k) {                          // √k 化簡成 a√b（k 是非負整數）
    if (k === 0) return "0";
    let a = 1, b = k;
    for (let f = 2; f * f <= b; f++) while (b % (f * f) === 0) { b /= f * f; a *= f; }
    return b === 1 ? String(a) : (a === 1 ? "" : a) + "√" + b;
  }
  const rootTxt = (s) => (s.d === 1 ? radical(s.n) : `√${S(s)}`);   // √s 化簡：√45 → 3√5
  const unitFoot = (s) => { const t = rootTxt(s); return t === "1" ? "" : `÷ ${t}`; };
  const lenTxt = (s) => rootTxt(s);
  const unitTxt = (w, s) => { const t = rootTxt(s); return t === "1" ? vec(w) : `${vec(w)}/${/^\d+$/.test(t) || t.startsWith("√") ? t : "(" + t + ")"}`; };

  // ---------- 多項式：c[k] 是 λ^k 的係數 ----------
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
      const ab = F(Math.abs(a.n), a.d);
      const body = k === 0 ? S(ab) : (ab.n === 1 && ab.d === 1 ? "" : S(ab)) + "λ" + SUP[k];
      s += s === "" ? (a.n < 0 ? "−" : "") + body : (a.n < 0 ? " − " : " + ") + body;
    }
    return s || "0";
  }
  function charPoly(G) {                         // det(G − λI)
    const n = G.length;
    const e = (i, j) => (i === j ? [G[i][j], F(-1)] : [G[i][j]]);
    if (n === 2) return psub(pmul(e(0, 0), e(1, 1)), pmul(e(0, 1), e(1, 0)));
    let p = [F(0)];
    for (let j = 0; j < 3; j++) {
      const c1 = j === 0 ? 1 : 0, c2 = j === 2 ? 1 : 2;
      const term = pmul(e(0, j), psub(pmul(e(1, c1), e(2, c2)), pmul(e(1, c2), e(2, c1))));
      p = j === 1 ? psub(p, term) : padd(p, term);
    }
    return p;
  }
  function rationalRoot(c) {                     // 和 C 版同樣的試根順序
    let L = 1; c.forEach((a) => (L = lcm(L, a.d)));
    const ai = c.map((a) => a.n * (L / a.d));
    if (ai[0] === 0) return F(0);
    const a0 = Math.abs(ai[0]), an = Math.abs(ai[ai.length - 1]);
    for (let q = 1; q <= an; q++) {
      if (an % q) continue;
      for (let pp = 1; pp <= a0; pp++) {
        if (a0 % pp) continue;
        for (const s of [1, -1]) { const r = F(s * pp, q); if (isZ(peval(c, r))) return r; }
      }
    }
    return null;
  }
  function rref(B) {                             // B 是 rows×cols
    const rows = B.length, cols = B[0].length, R = B.map((row) => row.slice()), pivcol = [];
    let r = 0;
    for (let c = 0; c < cols && r < rows; c++) {
      let p = r; while (p < rows && isZ(R[p][c])) p++;
      if (p === rows) continue;
      [R[r], R[p]] = [R[p], R[r]];
      const piv = R[r][c];
      R[r] = R[r].map((x) => div(x, piv));
      for (let i = 0; i < rows; i++) if (i !== r && !isZ(R[i][c])) { const f = R[i][c]; R[i] = R[i].map((x, j) => sub(x, mul(f, R[r][j]))); }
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
  function nullSpace(B) {                        // 零空間基底：自由變數輪流設 1，第一個非零分量取正（和 C 版相同）
    const cols = B[0].length, { R, pivcol } = rref(B), basis = [];
    for (let f = 0; f < cols; f++) {
      if (pivcol.includes(f)) continue;
      let v = Array.from({ length: cols }, (_, j) => F(j === f ? 1 : 0));
      pivcol.forEach((pc, i) => (v[pc] = neg(R[i][f])));
      v = toInteger(v);
      const lead = v.find((x) => !isZ(x));
      if (lead.n < 0) v = v.map(neg);
      basis.push(v);
    }
    return { R, pivcol, basis };
  }
  function gramSchmidt(vs) {                     // 依序扣掉前面向量的投影，化成整數；回傳 W、長度平方、每步的內積
    const W = [], Sq = [], steps = [];
    vs.forEach((v0) => {
      let v = v0.slice();
      const st = [];
      W.forEach((w, b) => { const dv = dot(v0, w); st.push(dv); v = v.map((x, i) => sub(x, mul(div(dv, Sq[b]), w[i]))); });
      v = toInteger(v);
      W.push(v); Sq.push(dot(v, v)); steps.push(st);
    });
    return { W, Sq, steps };
  }
  const T = (M) => M[0].map((_, j) => M.map((row) => row[j]));

  // ---------- SVD 本體：每一行存成 {ex: true, w, s}（= w/√s）或 {ex: false, f}（小數單位向量）----------
  const colF = (c) => (c.ex ? c.w.map((x) => val(x) / Math.sqrt(val(c.s))) : c.f);
  function numNull(G, lam) {                     // 無理特徵值：用小數求 (G − λI) 的零向量
    const n = G.length, M = G.map((row, i) => row.map((x, j) => val(x) - (i === j ? lam : 0)));
    let best = null, bn = -1;
    if (n === 2) [[M[0][1], -M[0][0]], [M[1][1], -M[1][0]]].forEach((v) => { const h = Math.hypot(...v); if (h > bn) { bn = h; best = v; } });
    else for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
      const x = M[a], y = M[b], v = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const h = Math.hypot(...v); if (h > bn) { bn = h; best = v; }
    }
    let v = best.map((x) => x / bn);
    const lead = v.find((x) => Math.abs(x) > 1e-9);
    if (lead < 0) v = v.map((x) => -x);
    return v;
  }
  function svdCompute(A) {
    const m = A.length, n = A[0].length;
    const G = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => A.reduce((s, row) => add(s, mul(row[i], row[j])), F(0))));
    const p = charPoly(G);
    let q = p, rr;
    const eig = [];                              // {ex, L(Frac), v(float), mult, txt}
    while (q.length > 1 && (rr = rationalRoot(q))) {
      const e = eig.find((x) => eq(x.L, rr));
      if (e) e.mult++; else eig.push({ ex: true, L: rr, v: val(rr), mult: 1, txt: S(rr) });
      q = deflate(q, rr);
    }
    let irrTxt = "";
    if (q.length === 3) {                        // 剩下沒有有理根的二次式：λ = (−b ± √D)/2
      const b = div(q[1], q[2]), c = div(q[0], q[2]), D = sub(mul(b, b), mul(F(4), c));
      const r1 = (-val(b) + Math.sqrt(val(D))) / 2, r2 = (-val(b) - Math.sqrt(val(D))) / 2;
      irrTxt = `(${S(neg(b))} ± √${S(D)})/2`;
      eig.push({ ex: false, v: r1, mult: 1, txt: `(${S(neg(b))} + √${S(D)})/2 ≈ ${fmt(r1)}` }, { ex: false, v: r2, mult: 1, txt: `(${S(neg(b))} − √${S(D)})/2 ≈ ${fmt(r2)}` });
    } else if (q.length > 3) throw new Error("cubic");
    eig.sort((x, y) => y.v - x.v);
    const V = [], lamOf = [], blocks = [];
    eig.forEach((e, t) => {
      if (e.ex) {
        const B = G.map((row, i) => row.map((x, j) => (i === j ? sub(x, e.L) : x)));
        const ns = nullSpace(B);
        const gsr = gramSchmidt(ns.basis);
        blocks.push({ t, start: V.length, B, R: ns.R, pivcol: ns.pivcol, basis: ns.basis, gs: gsr });
        gsr.W.forEach((w, a) => { V.push({ ex: true, w, s: gsr.Sq[a] }); lamOf.push(t); });
      } else {
        blocks.push({ t, start: V.length, num: true });
        V.push({ ex: false, f: numNull(G, e.v) }); lamOf.push(t);
      }
    });
    const lam = lamOf.map((t) => eig[t]);
    const pos = (e) => (e.ex ? e.L.n > 0 : e.v > 1e-9);
    let r = 0; while (r < n && pos(lam[r])) r++;
    const U = [], Aw = [];
    for (let j = 0; j < r; j++) {
      if (V[j].ex) {
        const y = A.map((row) => dot(row, V[j].w));
        Aw.push(y);
        const z = toInteger(y);
        U.push({ ex: true, w: z, s: dot(z, z) });
      } else {
        const f = colF(V[j]), y = A.map((row) => row.reduce((s, x, k) => s + val(x) * f[k], 0)), sg = Math.sqrt(lam[j].v);
        Aw.push(y);
        U.push({ ex: false, f: y.map((x) => x / sg) });
      }
    }
    const nsT = nullSpace(T(A));
    const gsT = gramSchmidt(nsT.basis);
    gsT.W.forEach((w, a) => U.push({ ex: true, w, s: gsT.Sq[a] }));
    const exact = eig.every((e) => e.ex);
    return { m, n, G, p, eig, irrTxt, V, lam, blocks, r, U, Aw, nsT, gsT, exact };
  }
  const sigTxt = (e) => (e.ex ? radical(e.L.n) : fmt(Math.sqrt(e.v)));

  function parse(text, only2) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (!rows.length) return "請輸入矩陣，列與列之間用分號 ; 隔開，例如 1 1; 0 1; 1 0。";
    const M = [];
    for (const r of rows) {
      const toks = r.split(/[\s,]+/).filter(Boolean), row = [];
      for (const t of toks) {
        if (!/^-?\d+$/.test(t)) return `「${esc(t)}」不是整數。這個動畫只收整數元素（例如 3、-2）。`;
        const v = +t;
        if (Math.abs(v) > 15) return "數字請在 −15～15 之間，畫面才放得下。";
        row.push(F(v));
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M[0].length)) return "每一列的元素個數要一樣多（矩陣要是長方形）。";
    const m = M.length, n = M[0].length;
    if (only2 && (m !== 2 || n !== 2)) return `這個動畫只畫平面上的 2×2 矩陣（你輸入的是 ${m}×${n}），例如 2 -1; 2 2。`;
    if (!only2) {
      if (m === 3 && n === 3) return "3×3 的 AᵀA 特徵多項式是三次式，手算很少考，這個動畫只做 2×2、2×3、3×2。";
      if (m < 2 || n < 2 || m > 3 || n > 3) return `請輸入 2×2、2×3 或 3×2 的矩陣（你輸入的是 ${m}×${n}），列與列之間用分號隔開。`;
    }
    return M;
  }

  // ===================================================================
  // 動畫 1：SVD 逐步計算
  // ===================================================================
  const GX = 66, GY = 40, CW = 62, CH = 32;
  const ROW1 = 74, ROW2 = 272, XA = 110, XG = 345, XV = 590, NX = 474;

  register("svd-steps", function (root) {
    const player = new Player(root, {
      title: "SVD Step by Step SVD 逐步計算",
      width: 780, height: 410, code: CODE1, wide: true,
      legend: [["compare", "正在看"], ["active", "正交化改過"], ["new", "剛算出"], ["found", "完成"], ["visited", "補齊的行"]],
    });

    function drawMat(nodes, labels, key, center, y0, spec) {
      if (!spec) return;
      const cols = spec.M[0].length, rows = spec.M.length;
      const cx = (j) => center + (j - (cols - 1) / 2) * GX;
      spec.M.forEach((row, i) => row.forEach((t, j) => {
        const st = (spec.cs && spec.cs(i, j, t)) || (t === "?" ? "ghost" : t === "0" ? "muted" : "default");
        nodes.push({ id: key + i + j, label: t === "?" ? "" : t, shape: "box", x: cx(j), y: y0 + i * GY, w: CW, h: CH, state: st });
      }));
      labels.push({ id: key + "t", x: center, y: y0 - 34, text: spec.title, cls: "title" });
      (spec.foot || []).forEach((t, j) => t && labels.push({ id: key + "f" + j, x: cx(j), y: y0 + (rows - 1) * GY + 36, text: t }));
    }
    function frame(caption, line, o = {}) {
      const nodes = [], labels = [];
      drawMat(nodes, labels, "a", XA, ROW1, o.m1);
      drawMat(nodes, labels, "g", XG, ROW1, o.m2);
      drawMat(nodes, labels, "U", XA, ROW2, o.U);
      drawMat(nodes, labels, "S", XG, ROW2, o.Sg);
      drawMat(nodes, labels, "V", XV, ROW2, o.V);
      if (o.op) labels.push({ id: "op1", x: (XA + XG) / 2, y: ROW1 + (o.m1.M.length - 1) * GY / 2 + 6, text: o.op, cls: "strong" });
      (o.notes || []).forEach((t, k) => labels.push({ id: "n" + k + "_" + (o.nk || ""), x: NX, y: ROW1 - 30 + k * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }

    function run(A) {
      const r0 = new Recorder();
      const R = svdCompute(A);
      const { m, n, G, eig, V, lam, r, U } = R;
      const num = A.map((row) => row.map(S));
      const Gs = G.map((row) => row.map(S));
      const k = Math.min(m, n);
      // 目前畫面上 U、Σ、V 的內容
      const Um = Array.from({ length: m }, () => Array(m).fill("?")), Ust = Array(m).fill("default"), Uf = Array(m).fill("");
      const Vm = Array.from({ length: n }, () => Array(n).fill("?")), Vst = Array(n).fill("default"), Vf = Array(n).fill("");
      const Sm = Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? "?" : "0"))), Sst = Array(k).fill("default");
      const Uspec = (title) => ({ title: title || `U（${m}×${m}，行 = uⱼ）`, M: Um.map((x) => x.slice()), foot: Uf.slice(), cs: (i, j, t) => (t === "?" ? "ghost" : Ust[j]) });
      const Vspec = (title) => ({ title: title || `V（${n}×${n}，行 = vⱼ）`, M: Vm.map((x) => x.slice()), foot: Vf.slice(), cs: (i, j, t) => (t === "?" ? "ghost" : Vst[j]) });
      const Sspec = () => ({ title: `Σ（${m}×${n}）`, M: Sm.map((x) => x.slice()), cs: (i, j, t) => (i !== j ? "muted" : t === "?" ? "ghost" : t === "0" ? "muted" : Sst[i]) });
      const putCol = (Mx, st, ft, j, c, state) => {
        if (c.ex) { c.w.forEach((x, i) => (Mx[i][j] = S(x))); ft[j] = unitFoot(c.s); }
        else { c.f.forEach((x, i) => (Mx[i][j] = fmt(x))); ft[j] = ""; }
        st[j] = state;
      };
      const colTxt = (c) => (c.ex ? "= " + unitTxt(c.w, c.s) : "≈ " + fvec(c.f));
      const base = () => ({ U: Uspec(), Sg: Sspec(), V: Vspec() });
      const lamList = () => lam.map((e, j) => `λ${SUB[j]} = ${e.ex ? S(e.L) : fmt(e.v)}`).join("、");

      // ---------- 0. 介紹 ----------
      r0.push(frame(`輸入的 A 是 ${m}×${n}。SVD 要把它寫成 <b>A = UΣVᵀ</b>：U 是 ${m}×${m} 正交矩陣、Σ 是 ${m}×${n}（和 A 同形狀）的「對角」矩陣、V 是 ${n}×${n} 正交矩陣。下面依序算 V → Σ → U，最後驗算。`, null,
        Object.assign({ m1: { title: `A（${m}×${n}）`, M: num }, nk: "intro", notes: [["A = U Σ Vᵀ", "strong"], [`U：${m}×${m}，UᵀU = I`, ""], [`Σ：${m}×${n}，對角線 σ₁ ≥ σ₂ ≥ … ≥ 0`, ""], [`V：${n}×${n}，VᵀV = I`, ""]] }, base())));

      // ---------- 1. G = AᵀA ----------
      r0.push(frame(`第 1 步：算 G = AᵀA（${n}×${n}）。G 的 (i, j) 元素是「A 的第 i 行 · 第 j 行」，例如 g₁₁ = ${S(G[0][0])} 是第 1 行長度的平方。G 一定<b>對稱</b>，而且 xᵀGx = ‖Ax‖² ≥ 0，是<b>半正定</b>，所以特徵值都是 ≥ 0 的實數。${n > m ? `（A 比較寬：也可以先算比較小的 AAᵀ（${m}×${m}），非零特徵值相同；這裡照 C 程式一律算 AᵀA。）` : ""}`, LN.gram,
        Object.assign({ m1: { title: "A", M: num, cs: (i, j) => (j === 0 ? "compare" : "default") }, m2: { title: "G = AᵀA", M: Gs, cs: (i, j) => (i === 0 && j === 0 ? "compare" : i === j ? "default" : "default") }, op: "→", nk: "g",
          notes: [["G = AᵀA", "strong"], ["Gᵀ = G（對稱）", "ok"], ["xᵀGx = ‖Ax‖² ≥ 0", "ok"], ["⟹ 特徵值 λ ≥ 0", ""]] }, base())));

      // ---------- 2. 特徵值 ----------
      const pt = Ptxt(R.p);
      if (!R.exact) {
        r0.push(frame(`第 2 步：det(G − λI) = ${esc(pt)}。${R.eig.some((e) => e.ex) ? "λ = 0 是有理根；剩下的" : ""}二次式沒有有理根，特徵值 λ = ${esc(R.irrTxt)} 是<b>無理數</b>（C 程式只做精確分數，在這裡回傳 −1）。動畫改用<b>小數</b>繼續算，步驟完全一樣：σ = √λ 由大到小排。`, [LN.eig, LN.irr],
          Object.assign({ m1: { title: "A", M: num }, m2: { title: "G = AᵀA", M: Gs }, nk: "e",
            notes: [["det(G − λI) =", "strong"], [pt, ""]].concat(R.eig.map((e) => [`λ = ${e.txt}`, ""])).concat([["無理數 → 改用小數", "warn"]]) }, base())));
      } else {
        r0.push(frame(`第 2 步：det(G − λI) = ${esc(pt)}，特徵值由大到小是 ${esc(lamList())}（含重數），全部 ≥ 0。檢查：λ 的總和 = tr G = ${S(G.reduce((s, row, i) => add(s, row[i]), F(0)))} = A 所有元素的平方和 ‖A‖<sub>F</sub>²。`, LN.eig,
          Object.assign({ m1: { title: "A", M: num }, m2: { title: "G = AᵀA", M: Gs }, nk: "e",
            notes: [["det(G − λI) =", "strong"], [pt, ""]].concat(R.eig.map((e) => [`λ = ${S(e.L)}${e.mult > 1 ? `（${e.mult} 重根）` : ""}`, ""])).concat([["Σλ = tr G = ‖A‖F²", "ok"]]) }, base())));
      }

      // ---------- 3. 特徵空間 → V ----------
      R.blocks.forEach((bk) => {
        const e = eig[bk.t];
        if (bk.num) {
          putCol(Vm, Vst, Vf, bk.start, V[bk.start], "new");
          r0.push(frame(`${bk.t === 0 ? "第 3 步：" : ""}λ ≈ ${fmt(e.v)}：解 (G − λI)v = 0（小數），單位化得 v${SUB[bk.start]} ${colTxt(V[bk.start])}，放進 V 的第 ${bk.start + 1} 行。不同特徵值的特徵向量自動互相垂直（G 對稱）。`, [LN.space[1], LN.put[0]],
            Object.assign({ m1: { title: "A", M: num }, m2: { title: "G = AᵀA", M: Gs }, nk: "v" + bk.start, notes: [[`λ ≈ ${fmt(e.v)}`, "strong"], [`v${SUB[bk.start]} ≈ ${fvec(V[bk.start].f)}`, ""]] }, base())));
          Vst[bk.start] = "found";
          return;
        }
        const g = bk.basis.length, Lt = S(e.L);
        const free = (j) => !bk.pivcol.includes(j);
        bk.basis.forEach((v, a) => putCol(Vm, Vst, Vf, bk.start + a, { ex: true, w: v, s: dot(v, v) }, "new"));
        const zeroNote = isZ(e.L) ? `λ = 0 的特徵空間就是 <b>N(AᵀA) = N(A)</b>，所以這 ${g} 行是 A 的零空間的基底（A 把它們送到 0）。` : "";
        r0.push(frame(`${bk.t === 0 ? "第 3 步：" : ""}λ = ${Lt}${e.mult > 1 ? `（${e.mult} 重根）` : ""}：把 G − ${Lt}I 化成 RREF，自由變數（藍色）輪流設 1，得到特徵空間的基底 ${esc(bk.basis.map((v, a) => `v${SUB[bk.start + a]} ∝ ${vec(v)}`).join("、"))}，先放進 V 的第 ${bk.basis.map((_, a) => bk.start + a + 1).join("、")} 行（紫色，還沒單位化，長度寫在下方）。${zeroNote}`, [LN.space[0], LN.space[1], LN.put[0], LN.put[1]],
          Object.assign({ m1: { title: `G − ${Lt}I`, M: bk.B.map((row) => row.map(S)), cs: (i, j) => (i === j ? "active" : "default") }, m2: { title: "RREF", M: bk.R.map((row) => row.map(S)), cs: (i, j, t) => (bk.pivcol[i] === j ? "active" : free(j) ? "compare" : t === "0" ? "muted" : "default") }, op: "→", nk: "v" + bk.t,
            notes: [[`λ = ${Lt}`, "strong"], [`dim = ${n} − ${n - g} = ${g}`, ""]].concat(bk.basis.map((v, a) => [`v${SUB[bk.start + a]} ∝ ${vec(v)}`, ""])) }, base())));
        if (g > 1) {
          const changed = bk.gs.steps.some((st) => st.some((d) => !isZ(d)));
          bk.gs.W.forEach((w, a) => putCol(Vm, Vst, Vf, bk.start + a, { ex: true, w, s: bk.gs.Sq[a] }, a > 0 && bk.gs.steps[a].some((d) => !isZ(d)) ? "active" : "new"));
          const dots = [];
          bk.gs.steps.forEach((st, a) => st.forEach((d, b) => dots.push(`v${SUB[bk.start + a]}·w${SUB[bk.start + b]} = ${S(d)}`)));
          r0.push(frame(changed ? `重根的特徵空間是 ${g} 維，RREF 給的基底<b>不一定互相垂直</b>：${esc(dots.join("、"))} ≠ 0。在特徵空間裡做 Gram–Schmidt（扣掉投影），改過的行是橘色，仍是 λ = ${Lt} 的特徵向量。` : `重根的特徵空間是 ${g} 維，檢查 ${esc(dots.join("、"))}：已經互相垂直，Gram–Schmidt 不會改變它們（這是運氣，不是保證）。`, LN.gs,
            Object.assign({ m1: { title: "A", M: num }, m2: { title: "G = AᵀA", M: Gs }, nk: "gs" + bk.t, notes: [[`E(λ = ${Lt}) 內 Gram–Schmidt`, "strong"]].concat(dots.map((d) => [d, d.endsWith("= 0") ? "ok" : "warn"])) }, base())));
        }
        for (let a = 0; a < g; a++) Vst[bk.start + a] = "found";
      });
      r0.push(frame(`V 完成：${n} 行兩兩垂直（不同特徵值自動垂直，重根已在特徵空間內正交化），每行除以下方的長度就是單位向量：${esc(V.map((c, j) => `v${SUB[j]} ${colTxt(c)}`).join("、"))}。V 是 ${n}×${n} 正交矩陣。`, LN.gs,
        Object.assign({ m1: { title: "A", M: num }, m2: { title: "G = AᵀA", M: Gs }, nk: "vdone", notes: [["V：AᵀA 的單位正交特徵向量", "strong"]].concat(V.map((c, j) => [`v${SUB[j]} ${colTxt(c)}`, ""])) }, base())));

      // ---------- 4. σ ----------
      for (let j = 0; j < k; j++) { Sm[j][j] = r > j ? sigTxt(lam[j]) : "0"; Sst[j] = r > j ? "new" : "muted"; }
      r0.push(frame(`第 4 步：奇異值 σⱼ = √λⱼ，由大到小放在 Σ 的對角線：${esc(lam.slice(0, k).map((e, j) => (e.ex ? `σ${SUB[j]} = √${S(e.L)} = ${sigTxt(e)}` : `σ${SUB[j]} ≈ √${fmt(e.v)} ≈ ${sigTxt(e)}`)).join("、"))}。非零的奇異值有 <b>${r} 個，所以 rank A = ${r}</b>。${n > m ? `AᵀA 多出來的 ${n - m} 個特徵值 0 沒有位置放（Σ 只有 ${m} 列），它們的特徵向量仍在 V 裡。` : ""}${m > n ? `Σ 的最後 ${m - n} 列全是 0。` : ""}`, LN.sig,
        Object.assign({ m1: { title: "A", M: num }, m2: { title: "G = AᵀA", M: Gs }, nk: "sig", notes: [["σ = √λ（不是 λ）", "strong"]].concat(lam.slice(0, k).map((e, j) => [`σ${SUB[j]} = ${sigTxt(e)}`, ""])).concat([[`rank A = 非零 σ 個數 = ${r}`, "ok"]]) }, base())));
      for (let j = 0; j < k; j++) if (Sst[j] === "new") Sst[j] = "found";

      // ---------- 5. u = Av/σ ----------
      for (let j = 0; j < r; j++) {
        const c = U[j];
        putCol(Um, Ust, Uf, j, c, "new");
        const awTxt = V[j].ex ? `A·${vec(V[j].w)} = ${vec(R.Aw[j])}` : `Av${SUB[j]} ≈ ${fvec(R.Aw[j])}`;
        const why = V[j].ex ? `所以 u${SUB[j]} = Av${SUB[j]}/σ${SUB[j]} 和 ${vec(R.Aw[j])} 同方向，化成整數 ${vec(c.w)}、長度 ${lenTxt(c.s)}：u${SUB[j]} = ${unitTxt(c.w, c.s)}。` : `除以 σ${SUB[j]} ≈ ${sigTxt(lam[j])} 得 u${SUB[j]} ≈ ${fvec(c.f)}。`;
        r0.push(frame(`第 5 步：u${SUB[j]} = Av${SUB[j]} / σ${SUB[j]}。${esc(awTxt)}，${why}<b>要用這個公式算 u</b>，不要另外解 AAᵀ 的特徵向量，否則正負號可能和 v 配不起來。`, LN.u,
          Object.assign({ m1: { title: "A", M: num }, nk: "u" + j, notes: [[`u${SUB[j]} = Av${SUB[j]} / σ${SUB[j]}`, "strong"], [awTxt, ""], [`u${SUB[j]} ${colTxt(c)}`, ""], ["‖Av‖ = σ，所以 u 是單位向量", "ok"]] }, base())));
        Ust[j] = "found";
      }

      // ---------- 6. 補齊 U ----------
      if (r < m) {
        const gT = R.gsT;
        R.nsT.basis.forEach((v, a) => putCol(Um, Ust, Uf, r + a, { ex: true, w: v, s: dot(v, v) }, "visited"));
        r0.push(frame(`第 6 步：U 要有 ${m} 行，但只算出 ${r} 個 u（非零奇異值只有 ${r} 個）。剩下的 ${m - r} 行取 <b>N(Aᵀ)</b> 的單位正交基底：解 Aᵀy = 0 得 ${esc(R.nsT.basis.map((v) => vec(v)).join("、"))}。N(Aᵀ) 和 C(A) = ${r ? `span{${Array.from({ length: r }, (_, i) => "u" + SUB[i]).join(", ")}}` : "{0}"} 互為正交補，所以補進來的行自動和前面的 u 垂直。`, LN.comp,
          Object.assign({ m1: { title: "Aᵀ", M: T(num) }, m2: { title: "RREF(Aᵀ)", M: R.nsT.R.map((row) => row.map(S)) }, op: "→", nk: "comp", notes: [["補齊 U：N(Aᵀ) 的基底", "strong"], [`dim N(Aᵀ) = ${m} − ${r} = ${m - r}`, ""]].concat(R.nsT.basis.map((v) => [vec(v), ""])) }, base())));
        if (m - r > 1) {
          gT.W.forEach((w, a) => putCol(Um, Ust, Uf, r + a, { ex: true, w, s: gT.Sq[a] }, "visited"));
          const dots = [];
          gT.steps.forEach((st, a) => st.forEach((d, b) => dots.push(`y${SUB[a]}·w${SUB[b]} = ${S(d)}`)));
          const chg = gT.steps.some((st) => st.some((d) => !isZ(d)));
          r0.push(frame(`N(Aᵀ) 是 ${m - r} 維，RREF 給的基底 ${esc(R.nsT.basis.map((v, a) => `y${SUB[a]} = ${vec(v)}`).join("、"))} 也要在裡面 Gram–Schmidt：${esc(dots.join("、"))}${chg ? `，扣掉投影後得到 ${esc(gT.W.map((w, a) => `w${SUB[a]} = ${vec(w)}`).join("、"))}` : "，本來就垂直"}，再除以長度。補完 U 的 ${m} 行兩兩垂直。`, LN.compGs,
            Object.assign({ m1: { title: "A", M: num }, nk: "compgs", notes: [["N(Aᵀ) 內 Gram–Schmidt", "strong"]].concat(dots.map((d) => [d, d.endsWith("= 0") ? "ok" : "warn"])) }, base())));
        }
      } else {
        r0.push(frame(`第 6 步：rank = ${r} = m，U 已經有 ${m} 行，<b>不用補</b>（N(Aᵀ) = {0}）。${n > r ? `反過來，V 多出來的 ${n - r} 行來自 λ = 0 的特徵空間 N(A)，在第 3 步已經算好了。` : ""}`, LN.comp,
          Object.assign({ m1: { title: "A", M: num }, nk: "nocomp", notes: [[`rank ${r} = m = ${m}`, "strong"], ["N(Aᵀ) = {0}，不用補 U", "ok"]] }, base())));
      }
      for (let j = 0; j < m; j++) Ust[j] = "found";

      // ---------- 7. 驗算 ----------
      const P = Array.from({ length: m }, () => Array.from({ length: n }, () => F(0)));
      let exactSum = R.exact && V.every((c) => c.ex);
      const Pf = Array.from({ length: m }, () => Array(n).fill(0));
      for (let j = 0; j < r; j++) {
        if (exactSum) {
          const c = ratSqrt(div(lam[j].L, mul(U[j].s, V[j].s)));
          if (!c) { exactSum = false; } else U[j].w.forEach((x, i) => V[j].w.forEach((y, kk) => (P[i][kk] = add(P[i][kk], mul(c, mul(x, y))))));
        }
        const uf = colF(U[j]), vf = colF(V[j]), sg = Math.sqrt(lam[j].v);
        uf.forEach((x, i) => vf.forEach((y, kk) => (Pf[i][kk] += sg * x * y)));
      }
      const ok = exactSum ? P.every((row, i) => row.every((x, j) => eq(x, A[i][j]))) : Pf.every((row, i) => row.every((x, j) => Math.abs(x - val(A[i][j])) < 1e-9));
      const Pm = exactSum ? P.map((row) => row.map(S)) : Pf.map((row) => row.map((x) => fmt(x)));
      r0.push(frame(`驗算：U、V 各自的行兩兩內積為 0（正交矩陣）；UΣVᵀ 用外積展開 = Σ σⱼ uⱼ vⱼᵀ（只有 ${r} 項，σ = 0 的項是 0），${exactSum ? "每一項的係數 √(λ/(t s)) 都是有理數，全程不用開根號，結果" : "用小數算（誤差小於 10⁻⁹），四捨五入後"}${ok ? "<b>正好等於 A</b>" : "不等於 A（不該發生）"}。`, [LN.orth[0], LN.orth[1], LN.sum[0], LN.sum[1], LN.same],
        Object.assign({ m1: { title: "A", M: num, cs: () => "found" }, m2: { title: "UΣVᵀ = Σ σ u vᵀ", M: Pm, cs: () => (ok ? "found" : "removed") }, op: "=", nk: "chk", notes: [["UᵀU = I、VᵀV = I", "ok"], [`Σ σⱼuⱼvⱼᵀ（${r} 項）`, ""], [ok ? "= A，分解正確" : "≠ A", ok ? "ok" : "warn"]] }, base())));

      // ---------- 8. 四大子空間 ----------
      const span = (pre, a, b) => (a >= b ? "{0}" : `span{${Array.from({ length: b - a }, (_, i) => pre + SUB[a + i]).join(", ")}}`);
      r0.push(frame(`SVD 一次給出四大子空間的<b>單位正交基底</b>（rank r = ${r}）：V 的前 r 行張成列空間 C(Aᵀ)、後 n − r 行張成 N(A)；U 的前 r 行張成行空間 C(A)、後 m − r 行張成 N(Aᵀ)。而且 Avⱼ = σⱼuⱼ：A 把列空間的基底一對一送到行空間的基底，只是各自乘上 σⱼ。`, LN.ret,
        Object.assign({ m1: { title: "A", M: num }, nk: "four", notes: [["四大子空間（r = " + r + "）", "strong"], [`C(Aᵀ) = ${span("v", 0, r)}`, ""], [`N(A)  = ${span("v", r, n)}`, ""], [`C(A)  = ${span("u", 0, r)}`, ""], [`N(Aᵀ) = ${span("u", r, m)}`, ""], ["Avⱼ = σⱼuⱼ", "ok"]] }, base())));
      return r0.frames;
    }

    const PRESETS = {
      "3×2 例子": "1 1; 0 1; 1 0",
      "2×2（σ = 3, 2）": "2 -1; 2 2",
      "2×3（nycu-111-math-9）": "6 2 2; -2 6 2",
      "3×2（nycu-115-math-4）": "2 -2; 2 2; 1 -1",
      "rank 1": "1 -1; 2 -2; 2 -2",
      "重根（ncku-110-math-5-b）": "10 5; -11 2; -2 14",
      "對稱不定": "1 2; 2 -2",
      "無理奇異值": "1 1; 0 1",
    };
    const input = ui.input(player, { placeholder: "例如 1 1; 0 1; 1 0", value: PRESETS["3×2 例子"], width: 190 });
    input.setAttribute("aria-label", "矩陣 A（列用分號隔開）");
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const M = parse(input.value, false);
      if (typeof M === "string") return fail(M);
      let frames;
      try { frames = run(M); } catch (e) { return fail("計算過程的分子或分母太大，超出精確計算的範圍。請換一個數字小一點的矩陣。"); }
      const long = frames.flatMap((f) => f.nodes).map((nd) => nd.label).find((s) => s && s.length > 6);
      if (long) return fail(`計算過程會出現 ${esc(long)} 這種太長的數，格子放不下。請換一個數字小一點的矩陣。`);
      const longFoot = frames.flatMap((f) => f.labels).map((l) => l.text).find((s) => s && s.startsWith("÷") && s.length > 8);
      if (longFoot) return fail(`單位化時會出現 ${esc(longFoot)} 這種太長的長度，放不下。請換一個數字小一點的矩陣。`);
      player.load(frames);
    };
    ui.button(player, "求 SVD", go);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run(parse(PRESETS["3×2 例子"], false));
    demo[0].caption = iconHTML("play") + " 按播放看示範：3×2 矩陣 A = [1 1; 0 1; 1 0] 的 SVD，依序算 AᵀA、特徵值與 V、σ、u = Av/σ，再用 N(Aᵀ) 補齊 U，最後驗算 UΣVᵀ = A。也可以輸入自己的 2×2、2×3 或 3×2 整數矩陣（列用 ; 隔開），按「求 SVD」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：單位圓 → 橢圓（2×2）
  // ===================================================================
  register("svd-ellipse", function (root) {
    const W0 = 750, H0 = 400, CX = 220, CY = 200, RMAX = 165, NP = 36, NOTE_X = 472;
    const player = new Player(root, {
      title: "Unit Circle to Ellipse 單位圓到橢圓",
      width: W0, height: H0, code: CODE2, wide: true,
      legend: [["muted", "原本的單位圓"], ["compare", "圓上的點"], ["active", "追蹤的點 e₁"], ["found", "v₁、σ₁u₁（長軸）"], ["new", "v₂、σ₂u₂（短軸）"]],
    });
    let G = null, sc = 1;
    const P = (x, y) => [CX + sc * x, CY - sc * y];

    function scene(Tf, o = {}) {
      const nodes = [], edges = [], labels = [];
      const L = (RMAX + 22) / sc;
      [["ax0", -L, 0], ["ax1", L, 0], ["ay0", 0, -L], ["ay1", 0, L], ["o", 0, 0]].forEach(([id, x, y]) => { const [X, Y] = P(x, y); nodes.push({ id, label: "", x: X, y: Y, r: 0.5, state: "muted" }); });
      edges.push({ from: "ax0", to: "ax1", state: "muted" }, { from: "ay0", to: "ay1", state: "muted" });
      for (let k = 0; k < NP; k++) {
        const t = 2 * Math.PI * k / NP, [X, Y] = P(Math.cos(t), Math.sin(t));
        nodes.push({ id: "c" + k, label: "", x: X, y: Y, r: 0.5, state: "muted" });
        edges.push({ from: "c" + k, to: "c" + ((k + 1) % NP), state: "muted", dashed: true });
      }
      for (let k = 0; k < NP; k++) {
        const t = 2 * Math.PI * k / NP, v = Tf([Math.cos(t), Math.sin(t)]), [X, Y] = P(v[0], v[1]);
        nodes.push({ id: "p" + k, label: "", x: X, y: Y, r: k === 0 ? 5 : 2.5, state: k === 0 ? "active" : "compare" });
        edges.push({ from: "p" + k, to: "p" + ((k + 1) % NP), state: "compare" });
      }
      (o.arrows || []).forEach(([id, v, st, text]) => {
        const h = Math.hypot(v[0], v[1]);
        if (h < 1e-9) { if (text) labels.push({ id: "lt" + id, x: CX + 14, y: CY + 26 + (id === "2" ? 20 : 0), text: text + " = 0", cls: "strong", anchor: "start" }); return; }
        const [X, Y] = P(v[0], v[1]);
        nodes.push({ id: "t" + id, label: "", x: X, y: Y, r: 0.5, state: st });
        edges.push({ from: "o", to: "t" + id, state: st, directed: true });
        const dx = v[0] / h, dy = v[1] / h;          // 文字放在箭頭外側：往右的靠左對齊、往左的靠右對齊
        if (text) labels.push({ id: "lt" + id, x: X + 14 * dx, y: Y - 18 * dy + 5, text, cls: "strong", anchor: dx > 0.35 ? "start" : dx < -0.35 ? "end" : "middle" });
      });
      (o.notes || []).forEach((t, k) => labels.push({ id: "n" + k + "_" + (o.nk || ""), x: NOTE_X, y: 40 + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels };
    }

    function prepare(A) {                        // 精確 SVD（或小數），再把 V 調成旋轉（det V = +1）
      const R = svdCompute(A);
      const Vf = R.V.map(colF), Uf = R.U.map(colF);
      const sig = [0, 1].map((j) => (j < R.r ? Math.sqrt(R.lam[j].v) : 0));
      const detV = Vf[0][0] * Vf[1][1] - Vf[0][1] * Vf[1][0];
      let flipped = false;
      const vS = R.V.map((c) => (c.ex ? unitTxt(c.w, c.s) : fvec(c.f))), uS = R.U.map((c) => (c.ex ? unitTxt(c.w, c.s) : fvec(c.f)));
      if (detV < 0) {                            // v₂、u₂ 一起變號：σ₂u₂v₂ᵀ 不變，V 變成旋轉
        flipped = true;
        Vf[1] = Vf[1].map((x) => -x); Uf[1] = Uf[1].map((x) => -x);
        const negS = (c) => (c.ex ? unitTxt(c.w.map(neg), c.s) : fvec(c.f.map((x) => -x)));
        vS[1] = negS(R.V[1]); uS[1] = negS(R.U[1]);
      }
      const detU = Uf[0][0] * Uf[1][1] - Uf[0][1] * Uf[1][0];
      const sigS = [0, 1].map((j) => (j < R.r ? sigTxt(R.lam[j]) : "0"));
      return { A, R, Vf, Uf, sig, vS, uS, sigS, flipped, detU, exact: R.exact };
    }
    function ellipseRun() {
      const r = new Recorder();
      const { A, Vf, Uf, sig, vS, uS, sigS, detU } = G;
      const Am = A.map((row) => row.map(val));
      const Vt = (x) => [Vf[0][0] * x[0] + Vf[0][1] * x[1], Vf[1][0] * x[0] + Vf[1][1] * x[1]];   // Vᵀx：第 j 個分量 = vⱼ·x
      const Sg = (a) => [sig[0] * a[0], sig[1] * a[1]];
      const Um = (b) => [Uf[0][0] * b[0] + Uf[1][0] * b[1], Uf[0][1] * b[0] + Uf[1][1] * b[1]];
      const Av = (x) => [Am[0][0] * x[0] + Am[0][1] * x[1], Am[1][0] * x[0] + Am[1][1] * x[1]];
      const id = (u) => u;
      const push = (Tf, caption, line, o) => { const f = scene(Tf, o); f.caption = caption; f.line = line; r.push(f); };
      const hd = [[`A = [${S(A[0][0])} ${S(A[0][1])}; ${S(A[1][0])} ${S(A[1][1])}]`, "strong"], [`σ₁ = ${sigS[0]}，σ₂ = ${sigS[1]}`, ""]];
      const ang = (v) => fmt(Math.atan2(v[1], v[0]) * 180 / Math.PI, 1);
      push(id, `單位圓上的 ${NP} 個點（藍色，橘色大點是 e₁ = (1, 0)）。A = UΣVᵀ，從右往左讀，「乘 A」就是三個動作：<b>Vᵀ 轉、Σ 拉、U 轉</b>。綠色、紫色箭頭是右奇異向量 v₁ = ${vS[0]}、v₂ = ${vS[1]}，互相垂直。${G.flipped ? "（這裡把 v₂、u₂ 一起變號，讓 V 是旋轉；σ₂u₂v₂ᵀ 不變，分解仍然正確。）" : ""}`, null,
        { arrows: [["1", Vf[0], "found", "v₁"], ["2", Vf[1], "new", "v₂"]], notes: hd.concat([["A = U Σ Vᵀ", "strong"], ["Vᵀ：轉（v 轉到座標軸）", ""], ["Σ：沿座標軸拉伸 σᵢ 倍", ""], ["U：轉到 u 的方向", ""]]) });
      if (sig[0] < 1e-12) {
        push(Av, "A = 0：所有奇異值都是 0，整個圓被壓成原點。任何正交矩陣都可以當 U、V。", LN.uu, { notes: hd.concat([["A = 0：圓 → 一點", "warn"]]) });
        return r.frames;
      }
      push(Vt, `第 1 個動作 Vᵀ：Vᵀx = (v₁·x, v₂·x)，把 v₁ 轉到 x 軸、v₂ 轉到 y 軸（整個平面轉 ${ang([Vf[0][0], -Vf[0][1]])}°）。旋轉不改長度，<b>圓還是圓</b>，只是點的位置轉了（看橘色點）。`, LN.vt,
        { arrows: [["1", [1, 0], "found", "Vᵀv₁ = e₁"], ["2", [0, 1], "new", "Vᵀv₂ = e₂"]], notes: hd.concat([["a = Vᵀx：轉", "strong"], ["長度不變：圓 → 圓", "ok"]]) });
      push((u) => Sg(Vt(u)), `第 2 個動作 Σ：x 方向乘 σ₁ = ${sigS[0]}、y 方向乘 σ₂ = ${sigS[1]}，圓被拉成<b>主軸在座標軸上的橢圓</b>，半軸長就是 σ₁、σ₂。奇異值都 ≥ 0，所以只拉伸、不翻面。${sig[1] < 1e-12 ? "σ₂ = 0 把 y 方向壓扁，橢圓退化成<b>線段</b>：A 的 rank 是 1、不可逆。" : ""}`, LN.sg,
        { arrows: [["1", [sig[0], 0], "found", "σ₁e₁"], ["2", [0, sig[1]], "new", "σ₂e₂"]], notes: hd.concat([["b = Σa：拉伸", "strong"], [`半軸 ${fmt(sig[0])}、${fmt(sig[1])}`, ""]]) });
      push((u) => Um(Sg(Vt(u))), `第 3 個動作 U：把 e₁、e₂ 轉到 u₁ = ${uS[0]}、u₂ = ${uS[1]} 的方向${detU < 0 ? "（這裡 det U = −1，是一個<b>鏡射</b>，因為 det A < 0：A 會把圓的方向翻過來，看橘色點走的方向）" : ""}。結果就是 A 乘上單位圓：<b>橢圓的主軸方向是 u₁、u₂，半軸長是 σ₁、σ₂</b>。直接拿每個點乘 A 也會得到同樣的點。`, LN.uu,
        { arrows: [["1", [sig[0] * Uf[0][0], sig[0] * Uf[0][1]], "found", "σ₁u₁"], ["2", [sig[1] * Uf[1][0], sig[1] * Uf[1][1]], "new", "σ₂u₂"]], notes: hd.concat([["y = Ub = Ax", "strong"], ["主軸方向 = u₁、u₂", "ok"], ["半軸長 = σ₁、σ₂", "ok"]]) });
      const det = val(A[0][0]) * val(A[1][1]) - val(A[0][1]) * val(A[1][0]);
      push(Av, `重點整理：單位向量裡被拉最長的是 v₁，Av₁ = σ₁u₁，所以 <b>max ‖Ax‖ = σ₁ = ‖A‖₂</b>；被拉最短的是 v₂，<b>min ‖Ax‖ = σ₂</b>（‖x‖ = 1）。橢圓面積 = πσ₁σ₂，是單位圓的 σ₁σ₂ 倍，所以 <b>|det A| = σ₁σ₂</b> = ${fmt(Math.abs(det))}。${sig[1] > 1e-12 ? `條件數 σ₁/σ₂ = ${fmt(sig[0] / sig[1])}：橢圓越扁，Ax = b 越容易受誤差影響。` : "σ₂ = 0：條件數是無限大。"}`, null,
        { arrows: [["1", [sig[0] * Uf[0][0], sig[0] * Uf[0][1]], "found", "Av₁ = σ₁u₁"], ["2", [sig[1] * Uf[1][0], sig[1] * Uf[1][1]], "new", "Av₂ = σ₂u₂"]], notes: hd.concat([[`‖A‖₂ = max‖Ax‖ = ${fmt(sig[0])}`, "ok"], [`min‖Ax‖ = σ₂ = ${fmt(sig[1])}`, "ok"], [`|det A| = σ₁σ₂ = ${fmt(Math.abs(det))}`, ""], [sig[1] > 1e-12 ? `cond = σ₁/σ₂ = ${fmt(sig[0] / sig[1])}` : "cond = ∞（不可逆）", ""]]) });
      return r.frames;
    }

    const PRESETS = {
      "[2 −1; 2 2]": "2 -1; 2 2",
      "det < 0（鏡射）": "1 2; 2 -2",
      "rank 1": "3 0; 4 0",
      "對稱正定": "2 1; 1 2",
      "旋轉 × 2": "0 -2; 2 0",
      "無理奇異值": "1 1; 0 1",
      "ncu-114-math-8": "8 6; 9 -12",
    };
    const input = ui.input(player, { placeholder: "例如 2 -1; 2 2", value: PRESETS["[2 −1; 2 2]"], width: 130 });
    input.setAttribute("aria-label", "2×2 矩陣 A");
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function setA() {
      const M = parse(input.value, true);
      if (typeof M === "string") { fail(M); return false; }
      G = prepare(M);
      sc = RMAX / Math.max(1, G.sig[0]);
      return true;
    }
    const goEllipse = () => { if (setA()) player.load(ellipseRun()); };
    ui.button(player, "畫橢圓", goEllipse);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; goEllipse(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && goEllipse());

    setA();
    const demo = ellipseRun();
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [2 −1; 2 2] 的奇異值是 3 和 2。單位圓依序經過 Vᵀ（轉）、Σ（拉伸）、U（轉）變成橢圓，長半軸 σ₁ = 3、短半軸 σ₂ = 2。可以輸入自己的 2×2 整數矩陣按「畫橢圓」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const pt = (id, x, y) => ({ id, label: "", x, y, r: 0.5, state: "muted" });
  const blk = (id, label, x, y, w, h, st) => ({ id, label, shape: "box", x, y, w, h, state: st || "default" });

  // 圖 1：full SVD 與 reduced SVD 的形狀（m = 5、n = 3、r = 2 的示意）
  figure("svd-shapes", () => {
    const nodes = [], labels = [], u = 18;             // 一格 = 18 px
    const row = (y, full) => {
      const m = 5, n = 3, r = 2;
      let x = 30;
      const put = (id, label, wc, hc, st, sub) => { nodes.push(blk(id, label, x + wc * u / 2, y + hc * u / 2, wc * u, hc * u, st)); if (sub) labels.push({ id: id + "s", x: x + wc * u / 2, y: y + m * u + 20, text: sub }); x += wc * u; };
      const gap = (id, text) => { labels.push({ id, x: x + 16, y: y + m * u / 2 + 5, text, cls: "strong" }); x += 32; };
      put((full ? "f" : "r") + "A", "A", n, m, "default", `${"m×n"}`);
      gap((full ? "f" : "r") + "eq", "=");
      if (full) {
        const x0 = x;
        put("fU1", "Uᵣ", r, m, "compare"); put("fU2", "", m - r, m, "visited");
        labels.push({ id: "fUs", x: (x0 + x) / 2, y: y + m * u + 20, text: "m×m" });
        gap("fd1", "·");
        nodes.push(blk("fS1", "Σᵣ", x + r * u / 2, y + r * u / 2, r * u, r * u, "found"));
        nodes.push(blk("fS2", "0", x + n * u / 2, y + r * u + (m - r) * u / 2, n * u, (m - r) * u, "muted"));
        nodes.push(blk("fS3", "", x + r * u + (n - r) * u / 2, y + r * u / 2, (n - r) * u, r * u, "muted"));
        labels.push({ id: "fSs", x: x + n * u / 2, y: y + m * u + 20, text: "m×n" }); x += n * u;
        gap("fd2", "·");
        nodes.push(blk("fV1", "Vᵣᵀ", x + n * u / 2, y + r * u / 2, n * u, r * u, "compare"));
        nodes.push(blk("fV2", "", x + n * u / 2, y + r * u + (n - r) * u / 2, n * u, (n - r) * u, "visited"));
        labels.push({ id: "fVs", x: x + n * u / 2, y: y + m * u + 20, text: "n×n" }); x += n * u;
      } else {
        put("rU1", "Uᵣ", r, m, "compare", "m×r");
        gap("rd1", "·");
        nodes.push(blk("rS1", "Σᵣ", x + r * u / 2, y + r * u / 2, r * u, r * u, "found"));
        labels.push({ id: "rSs", x: x + r * u / 2, y: y + m * u + 20, text: "r×r" }); x += r * u;
        gap("rd2", "·");
        nodes.push(blk("rV1", "Vᵣᵀ", x + n * u / 2, y + r * u / 2, n * u, r * u, "compare"));
        labels.push({ id: "rVs", x: x + n * u / 2, y: y + m * u + 20, text: "r×n" }); x += n * u;
      }
      return x;
    };
    row(40, true); row(200, false);
    labels.push({ id: "t1", x: 30, y: 26, text: "Full SVD：U、V 是方陣（補齊）", cls: "title", anchor: "start" });
    labels.push({ id: "t2", x: 30, y: 186, text: "Reduced（compact）SVD：只留 r 個非零 σ", cls: "title", anchor: "start" });
    labels.push({ id: "n1", x: 420, y: 70, text: "淺青色：補齊的部分", anchor: "start" });
    labels.push({ id: "n2", x: 420, y: 94, text: "U 的後 m − r 行 = N(Aᵀ)", anchor: "start" });
    labels.push({ id: "n3", x: 420, y: 118, text: "V 的後 n − r 行 = N(A)", anchor: "start" });
    labels.push({ id: "n4", x: 420, y: 142, text: "乘上 Σ 的 0 區塊後全部消失", anchor: "start" });
    labels.push({ id: "n5", x: 420, y: 240, text: "A = UᵣΣᵣVᵣᵀ = Σ σᵢuᵢvᵢᵀ", cls: "strong", anchor: "start" });
    labels.push({ id: "n6", x: 420, y: 266, text: "中間是 r×r 的可逆對角矩陣", anchor: "start" });
    labels.push({ id: "n7", x: 420, y: 290, text: "（示意：m = 5、n = 3、r = 2）", anchor: "start" });
    return { width: 680, height: 330, nodes, labels };
  });

  // 圖 2：四大子空間：Avᵢ = σᵢuᵢ，Avⱼ = 0
  figure("svd-subspaces", () => {
    const nodes = [], edges = [], labels = [];
    const L = 150, Rx = 490;
    const v = [["v1", "v₁", 70, "compare"], ["v2", "vᵣ", 140, "compare"], ["v3", "vᵣ₊₁", 220, "visited"], ["v4", "vₙ", 280, "visited"]];
    const uu = [["u1", "u₁", 70, "compare"], ["u2", "uᵣ", 140, "compare"], ["u3", "uᵣ₊₁", 220, "visited"], ["u4", "uₘ", 280, "visited"]];
    v.forEach(([id, lb, y, st]) => nodes.push({ id, label: lb, x: L, y, r: 22, state: st }));
    uu.forEach(([id, lb, y, st]) => nodes.push({ id, label: lb, x: Rx, y, r: 22, state: st }));
    nodes.push({ id: "z", label: "0", x: 320, y: 250, r: 20, state: "muted" });
    edges.push({ from: "v1", to: "u1", state: "found", directed: true }, { from: "v2", to: "u2", state: "found", directed: true },
      { from: "v3", to: "z", state: "removed", directed: true }, { from: "v4", to: "z", state: "removed", directed: true });
    labels.push({ id: "a1", x: 320, y: 62, text: "A·v₁ = σ₁u₁", cls: "strong" }, { id: "a2", x: 320, y: 132, text: "A·vᵣ = σᵣuᵣ", cls: "strong" });
    labels.push({ id: "d1", x: L, y: 108, text: "⋮" }, { id: "d2", x: Rx, y: 108, text: "⋮" }, { id: "d3", x: L, y: 256, text: "⋮" }, { id: "d4", x: Rx, y: 256, text: "⋮" });
    labels.push({ id: "c1", x: L - 40, y: 108, text: "C(Aᵀ)", cls: "ok", anchor: "end" }, { id: "c2", x: L - 40, y: 254, text: "N(A)", cls: "warn", anchor: "end" });
    labels.push({ id: "c3", x: Rx + 40, y: 108, text: "C(A)", cls: "ok", anchor: "start" }, { id: "c4", x: Rx + 40, y: 254, text: "N(Aᵀ)", cls: "warn", anchor: "start" });
    labels.push({ id: "t1", x: L, y: 26, text: "V 的行（ℝⁿ）", cls: "title" }, { id: "t2", x: Rx, y: 26, text: "U 的行（ℝᵐ）", cls: "title" });
    labels.push({ id: "z1", x: 320, y: 290, text: "A·vⱼ = 0（j > r）", cls: "strong" });
    labels.push({ id: "b1", x: 320, y: 326, text: "前 r 行：列空間 ↔ 行空間一對一；後面的行：兩個零空間", anchor: "middle" });
    return { width: 640, height: 345, nodes, edges, labels };
  });

  // 圖 3：幾何三步驟（A = [2 −1; 2 2]，σ = 3、2）
  figure("svd-geometry", () => {
    const nodes = [], edges = [], labels = [];
    const r5 = Math.sqrt(5), v1 = [2 / r5, 1 / r5], v2 = [-1 / r5, 2 / r5], u1 = [1 / r5, 2 / r5], u2 = [-2 / r5, 1 / r5];
    const sc = 28, CY = 160, NPt = 28;
    const panels = [
      { cx: 80, T: (x) => x, title: "x（單位圓）", ar: [[v1, "found", "v₁"], [v2, "new", "v₂"]] },
      { cx: 250, T: (x) => [v1[0] * x[0] + v1[1] * x[1], v2[0] * x[0] + v2[1] * x[1]], title: "Vᵀx：轉", ar: [[[1, 0], "found", "e₁"], [[0, 1], "new", "e₂"]] },
      { cx: 440, T: (x) => [3 * (v1[0] * x[0] + v1[1] * x[1]), 2 * (v2[0] * x[0] + v2[1] * x[1])], title: "ΣVᵀx：拉", ar: [[[3, 0], "found", "3e₁"], [[0, 2], "new", "2e₂"]] },
      { cx: 630, T: (x) => [2 * x[0] - x[1], 2 * x[0] + 2 * x[1]], title: "UΣVᵀx = Ax", ar: [[[3 * u1[0], 3 * u1[1]], "found", "3u₁"], [[2 * u2[0], 2 * u2[1]], "new", "2u₂"]] },
    ];
    panels.forEach((p, k) => {
      const P = (x, y) => [p.cx + sc * x, CY - sc * y];
      const key = "p" + k;
      const [o0, o1] = P(0, 0);
      nodes.push(pt(key + "o", o0, o1));
      [[-3.2, 0, 3.2, 0], [0, -3.2, 0, 3.2]].forEach(([a, b, c, d], i) => { const A1 = P(a, b), B1 = P(c, d); nodes.push(pt(key + "a" + i, A1[0], A1[1]), pt(key + "b" + i, B1[0], B1[1])); edges.push({ from: key + "a" + i, to: key + "b" + i, state: "muted" }); });
      for (let i = 0; i < NPt; i++) {
        const t = 2 * Math.PI * i / NPt, y = p.T([Math.cos(t), Math.sin(t)]), [X, Y] = P(y[0], y[1]);
        nodes.push({ id: key + "c" + i, label: "", x: X, y: Y, r: i === 0 ? 4 : 0.5, state: i === 0 ? "active" : "compare" });
        edges.push({ from: key + "c" + i, to: key + "c" + ((i + 1) % NPt), state: "compare" });
      }
      p.ar.forEach(([v, st, text], i) => {
        const [X, Y] = P(v[0], v[1]), h = Math.hypot(v[0], v[1]);
        nodes.push(pt(key + "t" + i, X, Y));
        edges.push({ from: key + "o", to: key + "t" + i, state: st, directed: true });
        const g = k === 0 ? 20 : 24;
        labels.push({ id: key + "l" + i, x: X + g * v[0] / h, y: Y - g * v[1] / h + 5, text, cls: "strong" });
      });
      labels.push({ id: key + "T", x: p.cx, y: 40, text: p.title, cls: "title" });
      if (k < 3) labels.push({ id: key + "arr", x: [165, 345, 535][k], y: 44, text: "→", cls: "strong" });
    });
    labels.push({ id: "foot", x: 360, y: 284, text: "A = [2 −1; 2 2]：v₁ = (2, 1)/√5 被拉成 3u₁ = 3(1, 2)/√5，v₂ = (−1, 2)/√5 被拉成 2u₂ = 2(−2, 1)/√5", anchor: "middle" });
    return { width: 720, height: 300, nodes, edges, labels };
  });

  // 圖 4：外積展開與 rank 1 近似
  figure("svd-low-rank", () => {
    const box = (id, label, x, y, st) => ({ id, label, shape: "box", x, y, w: 58, h: 32, state: st || "default" });
    const mat = (k, x0, y0, M, st) => M.flatMap((row, i) => row.map((v, j) => box(k + i + j, v, x0 + j * 62, y0 + i * 40, st)));
    const nodes = [].concat(mat("A", 40, 80, [["2", "−1"], ["2", "2"]]), mat("P", 230, 80, [["6/5", "3/5"], ["12/5", "6/5"]], "found"), mat("Q", 450, 80, [["4/5", "−8/5"], ["−2/5", "4/5"]], "compare"));
    const labels = [
      { id: "tA", x: 71, y: 46, text: "A", cls: "title" },
      { id: "e", x: 160, y: 106, text: "=", cls: "strong" },
      { id: "tP", x: 261, y: 46, text: "σ₁u₁v₁ᵀ = A₁", cls: "title" },
      { id: "p", x: 380, y: 106, text: "+", cls: "strong" },
      { id: "tQ", x: 481, y: 46, text: "σ₂u₂v₂ᵀ", cls: "title" },
      { id: "s1", x: 261, y: 168, text: "σ₁ = 3，rank 1" },
      { id: "s2", x: 481, y: 168, text: "σ₂ = 2，rank 1" },
      { id: "n1", x: 320, y: 206, text: "A₁ 是最接近 A 的 rank 1 矩陣（Eckart–Young）", anchor: "middle", cls: "strong" },
      { id: "n2", x: 320, y: 234, text: "誤差 A − A₁ = σ₂u₂v₂ᵀ：‖A − A₁‖₂ = σ₂ = 2，‖A − A₁‖F = 2", anchor: "middle" },
    ];
    return { width: 640, height: 254, nodes, labels };
  });
})();
