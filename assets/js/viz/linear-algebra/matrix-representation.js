/* =====================================================================
   Matrix Representations（線性變換的矩陣表示）主題的視覺化
   - mr-similar : 輸入 ℝ² 算子的標準矩陣 A 與新基底 B = {b₁, b₂}，逐步算 P、P⁻¹、[T]_B = P⁻¹AP
                  （分數精確計算）；圖上同時畫標準格線與 B 格線，示範同一個 v 的 [v]_B 與 [T(v)]_B
   - mr-space   : 多項式空間 P₂、矩陣空間 M₂ₓ₂ 上的算子（微分、x·p′、p(x+1)、自訂 αp″+βp′+γp+δxp′、
                  轉置、AX − XA），逐行算 T(b_j) 再寫成座標組成矩陣，最後讀出 rank、det、ker
   - 靜態圖：座標化的交換圖、換基底的路徑（P⁻¹AP）、同一個向量在兩組格線下的座標
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/linear-algebra/matrix-representation.c 原封不動取出（.work/build_viz.py 產生）
  const CODE_SIM = [
    "int changeBasis2(Frac A[2][2], Frac b1[2], Frac b2[2], Frac P[2][2], Frac Pinv[2][2], Frac TB[2][2]) {",
    "  P[0][0] = b1[0]; P[0][1] = b2[0];            /* P 的行 = 新基底在標準座標下的寫法 */",
    "  P[1][0] = b1[1]; P[1][1] = b2[1];",
    "  Frac dp = fsub(fmul(P[0][0], P[1][1]), fmul(P[0][1], P[1][0]));",
    "  if (isZero(dp)) return 0;                    /* b1, b2 共線：不是基底 */",
    "  Pinv[0][0] = fdiv(P[1][1], dp);  Pinv[0][1] = fdiv(fsub(F(0), P[0][1]), dp);   /* (1/det)[d −b; −c a] */",
    "  Pinv[1][0] = fdiv(fsub(F(0), P[1][0]), dp);  Pinv[1][1] = fdiv(P[0][0], dp);",
    "  Frac AP[2][2];                               /* AP 的第 j 行 = T(b_j)，還是標準座標 */",
    "  for (int i = 0; i < 2; i++)",
    "    for (int j = 0; j < 2; j++) AP[i][j] = fadd(fmul(A[i][0], P[0][j]), fmul(A[i][1], P[1][j]));",
    "  for (int i = 0; i < 2; i++)                  /* 再乘 P⁻¹：把 T(b_j) 換成 B 座標 */",
    "    for (int j = 0; j < 2; j++) TB[i][j] = fadd(fmul(Pinv[i][0], AP[0][j]), fmul(Pinv[i][1], AP[1][j]));",
    "  return 1;",
    "}",
    "",
    "void coordsAndImage(Frac Pinv[2][2], Frac TB[2][2], Frac v[2], Frac vB[2], Frac TvB[2]) {",
    "  for (int i = 0; i < 2; i++) vB[i] = fadd(fmul(Pinv[i][0], v[0]), fmul(Pinv[i][1], v[1]));     /* [v]_B */",
    "  for (int i = 0; i < 2; i++) TvB[i] = fadd(fmul(TB[i][0], vB[0]), fmul(TB[i][1], vB[1]));      /* [T(v)]_B */",
    "}"
  ];
  const CODE_OPMAT = [
    "int operatorMatrix(int n, LinOp T, Frac Bs[][MAXN], Frac M[][MAXN]) {",
    "  for (int j = 0; j < n; j++) {",
    "    Frac b[MAXN], tb[MAXN], c[MAXN];",
    "    for (int i = 0; i < n; i++) b[i] = Bs[i][j];   /* 取出第 j 個基底向量 */",
    "    T(n, b, tb);                               /* 算 T(b_j)，結果是標準座標 */",
    "    if (!coordinates(n, Bs, tb, c)) return 0;  /* 換成 B 座標 */",
    "    for (int i = 0; i < n; i++) M[i][j] = c[i];",
    "  }",
    "  return 1;",
    "}"
  ];
  const CODE_OPS = {
    deriv: [
    "void deriv(int n, const Frac p[], Frac out[]) {           /* D(p) = p′ */",
    "  for (int k = 0; k < n; k++) out[k] = (k + 1 < n) ? fmul(F(k + 1), p[k + 1]) : F(0);",
    "}"
  ],
    xDeriv: [
    "void xDeriv(int n, const Frac p[], Frac out[]) {          /* x·p′(x)：x^k ↦ k x^k */",
    "  for (int k = 0; k < n; k++) out[k] = fmul(F(k), p[k]);",
    "}"
  ],
    shift1: [
    "void shift1(int n, const Frac p[], Frac out[]) {          /* p(x) ↦ p(x + 1) */",
    "  for (int k = 0; k < n; k++) out[k] = F(0);",
    "  for (int k = 0; k < n; k++) {                /* (x + 1)^k = Σ C(k, i) x^i */",
    "    long long binom = 1;",
    "    for (int i = 0; i <= k; i++) {",
    "      out[i] = fadd(out[i], fmul(F(binom), p[k]));",
    "      binom = binom * (k - i) / (i + 1);",
    "    }",
    "  }",
    "}"
  ],
    combo: [
    "void combo(int n, const Frac p[], Frac out[]) {",
    "  Frac d1[MAXN], d2[MAXN], xd[MAXN];",
    "  deriv(n, p, d1); deriv(n, d1, d2); xDeriv(n, p, xd);",
    "  for (int k = 0; k < n; k++)",
    "    out[k] = fadd(fadd(fmul(coefA, d2[k]), fmul(coefB, d1[k])), fadd(fmul(coefC, p[k]), fmul(coefD, xd[k])));",
    "}"
  ],
    transpose2: [
    "void transpose2(int n, const Frac X[], Frac out[]) {      /* X ↦ Xᵀ：b、c 對調 */",
    "  (void)n;",
    "  out[0] = X[0]; out[1] = X[2]; out[2] = X[1]; out[3] = X[3];",
    "}"
  ],
    commutator: [
    "void commutator(int n, const Frac X[], Frac out[]) {      /* X ↦ AX − XA */",
    "  (void)n;",
    "  for (int i = 0; i < 2; i++)",
    "    for (int j = 0; j < 2; j++) {",
    "      Frac s = F(0);",
    "      for (int k = 0; k < 2; k++)",
    "        s = fadd(s, fsub(fmul(gA[i][k], X[2 * k + j]), fmul(X[2 * i + k], gA[k][j])));",
    "      out[2 * i + j] = s;",
    "    }",
    "}"
  ],
  };

  // ---------- 分數 ----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; };
  const fr = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g + 0, d: d / g }; };
  const fadd = (x, y) => fr(x.n * y.d + y.n * x.d, x.d * y.d);
  const fsub = (x, y) => fr(x.n * y.d - y.n * x.d, x.d * y.d);
  const fmul = (x, y) => fr(x.n * y.n, x.d * y.d);
  const fdiv = (x, y) => fr(x.n * y.d, x.d * y.n);
  const fz = (x) => x.n === 0;
  const fval = (x) => x.n / x.d;
  const fs = (x) => (x.n < 0 ? "−" : "") + (x.d === 1 ? String(Math.abs(x.n)) : `${Math.abs(x.n)}/${x.d}`);
  const F = (n) => fr(n, 1);
  const vecs = (v) => `(${v.map(fs).join(", ")})`;
  const m2s = (M) => `[${fs(M[0][0])} ${fs(M[0][1])}; ${fs(M[1][0])} ${fs(M[1][1])}]`;

  // n×n 消去：回傳 { rank, det, null: 零空間基底（座標向量） }
  function analyze(M) {
    const n = M.length, a = M.map((r) => r.slice());
    let det = F(1), r = 0;
    const piv = [];
    for (let c = 0; c < n && r < n; c++) {
      let p = r;
      while (p < n && fz(a[p][c])) p++;
      if (p === n) continue;
      if (p !== r) { [a[p], a[r]] = [a[r], a[p]]; det = fmul(det, F(-1)); }
      const pv = a[r][c];
      det = fmul(det, pv);
      for (let j = 0; j < n; j++) a[r][j] = fdiv(a[r][j], pv);
      for (let i = 0; i < n; i++) if (i !== r && !fz(a[i][c])) {
        const f = a[i][c];
        for (let j = 0; j < n; j++) a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));
      }
      piv.push(c); r++;
    }
    if (r < n) det = F(0);
    const nul = [];
    for (let fcol = 0; fcol < n; fcol++) {
      if (piv.includes(fcol)) continue;
      const x = Array.from({ length: n }, () => F(0));
      x[fcol] = F(1);
      piv.forEach((pc, i) => { x[pc] = fsub(F(0), a[i][fcol]); });
      nul.push(x);
    }
    return { rank: r, det, nul };
  }
  // 解 [C | w]（C 的行是基底），回傳座標
  function solve(C, w) {
    const n = C.length, a = C.map((row, i) => row.concat([w[i]]));
    for (let c = 0; c < n; c++) {
      let p = c;
      while (p < n && fz(a[p][c])) p++;
      if (p === n) return null;
      [a[p], a[c]] = [a[c], a[p]];
      const pv = a[c][c];
      for (let j = 0; j <= n; j++) a[c][j] = fdiv(a[c][j], pv);
      for (let i = 0; i < n; i++) if (i !== c && !fz(a[i][c])) {
        const f = a[i][c];
        for (let j = 0; j <= n; j++) a[i][j] = fsub(a[i][j], fmul(f, a[c][j]));
      }
    }
    return a.map((row) => row[n]);
  }

  const box = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 50, h: h || 30, state: st || "default" });
  const dot = (id, x, y, st) => ({ id, label: "", x, y, r: 0.5, state: st || "muted" });
  const lab = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls: cls || "", anchor: anchor || "start" });

  // 解析 "a b; c d" 或 "x y"
  function parseNums(s, count) {
    const t = s.trim().replace(/[;,]/g, " ").split(/\s+/).filter(Boolean);
    if (t.length !== count) return null;
    const v = t.map((x) => (/^[+-−]?\d+$/.test(x) ? Number(x.replace("−", "-")) : NaN));
    if (v.some((x) => !Number.isInteger(x) || Math.abs(x) > 9)) return null;
    return v;
  }
  function flash(el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }

  // ===================================================================
  // 動畫 1：mr-similar
  // ===================================================================
  register("mr-similar", function (root) {
    const ln = (s) => CODE_SIM.findIndex((l) => l.includes(s)) + 1;
    const player = new Player(root, {
      title: "Change of Basis for an Operator 同一個變換換基底",
      width: 720, height: 430, wide: true,
      code: CODE_SIM,
      legend: [["active", "b₁"], ["new", "b₂"], ["visited", "B 格線"], ["found", "T(b_j)、T(v)"], ["compare", "v"]],
    });
    const CX = 205, CY = 215, R = 200;
    let U = 40;
    const P2 = (v) => [CX + v[0] * U, CY - v[1] * U];

    // 無限長直線 p0 + t·d（像素座標）裁到方框 [CX−R, CX+R]×[CY−R, CY+R]
    function clip(p0, d) {
      let t0 = -1e9, t1 = 1e9;
      const lo = [CX - R, CY - R], hi = [CX + R, CY + R];
      for (let k = 0; k < 2; k++) {
        if (Math.abs(d[k]) < 1e-12) { if (p0[k] < lo[k] || p0[k] > hi[k]) return null; continue; }
        let a = (lo[k] - p0[k]) / d[k], b = (hi[k] - p0[k]) / d[k];
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      }
      if (t1 - t0 < 1e-6) return null;
      return [[p0[0] + t0 * d[0], p0[1] + t0 * d[1]], [p0[0] + t1 * d[0], p0[1] + t1 * d[1]]];
    }

    // o：{ b1, b2（數值）, arrows: [{id, v, st, name}], paths: [{id, pts, st}], panel }
    function frame(caption, line, o) {
      const nodes = [], edges = [], labels = [];
      // 標準格線（淡灰）
      const step = [1, 2, 5, 10].find((t) => U * t >= 30) || 10;   // 標準格線間距至少 30px
      const K = Math.floor(R / (U * step));
      for (let k = -K; k <= K; k++) {
        const c = k * step * U;
        nodes.push(dot(`sx${k}a`, CX + c, CY - R), dot(`sx${k}b`, CX + c, CY + R), dot(`sy${k}a`, CX - R, CY - c), dot(`sy${k}b`, CX + R, CY - c));
        edges.push({ from: `sx${k}a`, to: `sx${k}b`, state: k === 0 ? "default" : "muted" }, { from: `sy${k}a`, to: `sy${k}b`, state: k === 0 ? "default" : "muted" });
      }
      // B 格線：i·b₁ + t·b₂ 與 i·b₂ + t·b₁（虛線）
      if (o.b1 && o.showGrid) {
        const b1 = o.b1.map(fval), b2 = o.b2.map(fval);
        const pix = (v) => [v[0] * U, -v[1] * U];
        [[b1, b2, "u"], [b2, b1, "w"]].forEach(([s, d, nm]) => {
          const gap = (Math.abs(s[0] * d[1] - s[1] * d[0]) * U) / Math.hypot(d[0], d[1]);   // 相鄰兩條線的像素距離
          const every = Math.max(1, Math.ceil(14 / gap));                                     // 太密時隔幾條畫一條
          for (let i = -14 * every; i <= 14 * every; i += every) {
            const p0 = [CX + i * s[0] * U, CY - i * s[1] * U];
            const seg = clip(p0, pix(d));
            if (!seg) continue;
            nodes.push(dot(`${nm}${i}a`, seg[0][0], seg[0][1]), dot(`${nm}${i}b`, seg[1][0], seg[1][1]));
            edges.push({ from: `${nm}${i}a`, to: `${nm}${i}b`, state: "visited", dashed: true });
          }
        });
      }
      nodes.push({ id: "o", label: "", x: CX, y: CY, r: 3.5, state: "default" });
      (o.paths || []).forEach((pa) => {
        pa.pts.forEach((p, k) => { const [x, y] = P2(p); nodes.push(dot(`${pa.id}${k}`, x, y, pa.st[Math.max(0, k - 1)])); });
        for (let k = 0; k + 1 < pa.pts.length; k++) edges.push({ from: `${pa.id}${k}`, to: `${pa.id}${k + 1}`, state: pa.st[k], dashed: true });
      });
      (o.arrows || []).forEach((ar) => {
        const v = ar.v.map(fval);
        const [x, y] = P2(v);
        nodes.push(dot(ar.id, x, y, ar.st));
        edges.push({ from: "o", to: ar.id, state: ar.st, directed: true });
        const n = Math.hypot(v[0], v[1]);
        let lx = x, ly = y;
        if (n < 1e-9) { lx = CX + 10; ly = CY + 18; } else { lx = x + (v[0] / n) * 14; ly = y - (v[1] / n) * 14 + 4; }
        let anchor = v[0] < -1e-9 ? "end" : "start";
        if (anchor === "start" && lx > CX + R - 40) { anchor = "end"; lx = x - 10; ly = y - 12; }   // 靠右邊界：標籤改放箭頭左上
        if (anchor === "end" && lx < CX - R + 40) { anchor = "start"; lx = x + 10; ly = y - 12; }  // 靠左邊界：改放右上
        lx = Math.max(12, Math.min(CX + R - 4, lx)); ly = Math.max(14, Math.min(CY + R - 2, ly));
        labels.push(lab("l" + ar.id, lx, ly, ar.name, "strong", anchor));
      });
      // 標籤太近時錯開
      for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i], b = labels[j];
        if (Math.abs(a.x - b.x) < 40 && Math.abs(a.y - b.y) < 14) { b.y += 16; }
      }
      (o.panel || []).forEach((x) => (x.shape ? nodes.push(x) : labels.push(x)));
      return { nodes, edges, labels, caption, line };
    }

    const MX = [470, 600], MY = [42, 152];
    function matP(key, title, M, col, row, st) {
      const x0 = MX[col], y0 = MY[row];
      const out = [lab(key + "t", x0 - 30, y0 - 26, title, "strong", "start")];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const s = Array.isArray(st) ? st[j] : st;
        out.push(box(`${key}${i}${j}`, M ? fs(M[i][j]) : "", x0 + j * 56, y0 + i * 36, M ? (s || "default") : "ghost", 52, 30));
      }
      return out;
    }
    const txt = (id, k, text, cls) => lab(id, 440, 252 + k * 24, text, cls || "", "start");

    function run(A, b1, b2, v) {
      const r = new Recorder();
      const Af = A.map((row) => row.map(F)), B1 = b1.map(F), B2 = b2.map(F), V = v.map(F);
      const Pm = [[B1[0], B2[0]], [B1[1], B2[1]]];
      const dp = fsub(fmul(Pm[0][0], Pm[1][1]), fmul(Pm[0][1], Pm[1][0]));
      const ap = (M, x) => [fadd(fmul(M[0][0], x[0]), fmul(M[0][1], x[1])), fadd(fmul(M[1][0], x[0]), fmul(M[1][1], x[1]))];
      const mm = (X, Y) => [0, 1].map((i) => [0, 1].map((j) => fadd(fmul(X[i][0], Y[0][j]), fmul(X[i][1], Y[1][j]))));
      const Ab = `A = ${m2s(Af)}`;
      // 先決定縮放
      let pts = [B1, B2, V, ap(Af, B1), ap(Af, B2), ap(Af, V)];
      let Pinv = null, TB = null, vB = null, TvB = null;
      if (!fz(dp)) {
        Pinv = [[fdiv(Pm[1][1], dp), fdiv(fsub(F(0), Pm[0][1]), dp)], [fdiv(fsub(F(0), Pm[1][0]), dp), fdiv(Pm[0][0], dp)]];
        TB = mm(Pinv, mm(Af, Pm));
        vB = ap(Pinv, V); TvB = ap(TB, vB);
        [[TB[0][0], TB[1][0]], [TB[0][1], TB[1][1]], vB, TvB].forEach((c) => {
          pts.push([fmul(c[0], B1[0]), fmul(c[0], B1[1])]);
        });
      }
      let ext = 2;
      pts.forEach((p) => { ext = Math.max(ext, Math.abs(fval(p[0])), Math.abs(fval(p[1]))); });
      if (ext > 30) {
        U = 40;
        r.push(frame(`${iconHTML("alert")} 這組輸入算出的向量座標大到 ${Math.round(ext)}，畫面放不下（向量會擠成一點）。請改用較小的數，或讓 b₁、b₂ 的長度接近。`, null, { panel: [] }));
        return r.frames;
      }
      U = (R - 16) / ext;

      const base = { b1: B1, b2: B2 };
      const arB = [{ id: "ab1", v: B1, st: "active", name: "b₁" }, { id: "ab2", v: B2, st: "new", name: "b₂" }];
      let panel = matP("A", "A（標準矩陣）", Af, 0, 0).concat(matP("P", "P = [b₁ b₂]", null, 1, 0), matP("Q", "P⁻¹", null, 0, 1), matP("T", "[T]_B", null, 1, 1));
      const setM = (key, M, col, row, title, st) => { panel = panel.filter((x) => !x.id.startsWith(key)).concat(matP(key, title, M, col, row, st)); };
      const push = (cap, line, extra) => r.push(frame(cap, line, Object.assign({}, base, { panel: panel.slice() }, extra)));

      push(`${Ab}，新基底 b₁ = ${vecs(B1)}、b₂ = ${vecs(B2)}。淡灰是標準格線，青色虛線是 B 的格線：同一張平面，兩種量座標的尺。目標是求同一個變換在 B 下的矩陣 [T]_B。`, ln("int changeBasis2("), { arrows: arB, showGrid: !fz(dp) });
      setM("P", Pm, 1, 0, "P = [b₁ b₂]", ["active", "new"]);
      push(`P 的兩行就是 b₁、b₂（用標準座標寫）。P 的作用：把 B 座標換成標準座標，P[x]_B = x。`, [ln("P[0][0] = b1[0];"), ln("P[1][0] = b1[1];")], { arrows: arB, showGrid: !fz(dp) });
      if (fz(dp)) {
        push(`${iconHTML("alert")} det P = 0：b₁、b₂ 共線，張不出整個 ℝ²，<b>不是基底</b>，座標不唯一，[T]_B 沒有定義。換一組不共線的向量再試。`, ln("if (isZero(dp)) return 0;"), { arrows: arB, showGrid: false });
        return r.frames;
      }
      setM("Q", Pinv, 0, 1, "P⁻¹");
      push(`det P = ${fs(dp)} ≠ 0，b₁、b₂ 是基底。P⁻¹ = (1/det)[d −b; −c a] = ${m2s(Pinv)}，作用反過來：P⁻¹x = [x]_B。`, [ln("Frac dp ="), ln("Pinv[0][0] ="), ln("Pinv[1][0] =")], { arrows: arB, showGrid: true });
      const T1 = ap(Af, B1), T2 = ap(Af, B2);
      const arT = arB.concat([{ id: "at1", v: T1, st: "found", name: "T(b₁)" }, { id: "at2", v: T2, st: "found", name: "T(b₂)" }]);
      push(`AP 的兩行是 T(b₁) = A b₁ = ${vecs(T1)}、T(b₂) = A b₂ = ${vecs(T2)}。這還是<b>標準座標</b>，不能直接當 [T]_B。`, ln("AP[i][j] = fadd("), { arrows: arT, showGrid: true });
      const col = (j) => [TB[0][j], TB[1][j]];
      const path = (id, c) => {
        const p1 = [fmul(c[0], B1[0]), fmul(c[0], B1[1])];
        const p2 = [fadd(p1[0], fmul(c[1], B2[0])), fadd(p1[1], fmul(c[1], B2[1]))];
        return { id, pts: [[0, 0], p1.map(fval), p2.map(fval)], st: ["active", "new"] };
      };
      const c1 = col(0), c2 = col(1);
      setM("T", TB, 1, 1, "[T]_B", "found");
      panel = panel.map((x) => (x.id === "T01" || x.id === "T11" ? Object.assign({}, x, { label: "", state: "ghost" }) : x));
      push(`第 1 行：T(b₁) = ${fs(c1[0])}·b₁ + ${fs(c1[1])}·b₂（沿 B 格線走：先 b₁ 方向 ${fs(c1[0])} 步、再 b₂ 方向 ${fs(c1[1])} 步），所以 [T(b₁)]_B = ${vecs(c1)} 是 [T]_B 的第 1 行。`, ln("TB[i][j] = fadd("), { arrows: arT, showGrid: true, paths: [path("p1", c1)] });
      setM("T", TB, 1, 1, "[T]_B", "found");
      push(`第 2 行：T(b₂) = ${fs(c2[0])}·b₁ + ${fs(c2[1])}·b₂，[T(b₂)]_B = ${vecs(c2)}。合起來 [T]_B = P⁻¹AP = ${m2s(TB)}。`, ln("TB[i][j] = fadd("), { arrows: arT, showGrid: true, paths: [path("p2", c2)] });
      const arV = arB.concat([{ id: "av", v: V, st: "compare", name: "v" }]);
      const tx = [txt("x1", 0, `[v]_B = P⁻¹v = ${vecs(vB)}`, "strong")];
      push(`取 v = ${vecs(V)}（標準座標）。同一個 v 在 B 下的座標是 [v]_B = P⁻¹v = ${vecs(vB)}：v = ${fs(vB[0])}·b₁ + ${fs(vB[1])}·b₂。<b>向量沒變，量的尺變了，座標就變了</b>。`, ln("vB[i] = fadd("), { arrows: arV, showGrid: true, paths: [path("pv", vB)], panel: panel.concat(tx) });
      const TV = ap(Af, V);
      tx.push(txt("x2", 1, `[T(v)]_B = ${vecs(TvB)}`, "strong"));
      push(`在 B 座標裡直接用 [T]_B：[T(v)]_B = [T]_B[v]_B = ${vecs(TvB)}，也就是 T(v) = ${fs(TvB[0])}·b₁ + ${fs(TvB[1])}·b₂（綠色箭頭、沿 B 格線的虛線路徑）。`, ln("TvB[i] = fadd("), { arrows: arV.concat([{ id: "atv", v: TV, st: "found", name: "T(v)" }]), showGrid: true, paths: [path("ptv", TvB)], panel: panel.concat(tx) });
      const back = ap(Pm, TvB);
      const trA = fadd(Af[0][0], Af[1][1]), trB = fadd(TB[0][0], TB[1][1]);
      const dA = fsub(fmul(Af[0][0], Af[1][1]), fmul(Af[0][1], Af[1][0])), dB = fsub(fmul(TB[0][0], TB[1][1]), fmul(TB[0][1], TB[1][0]));
      tx.push(txt("x3", 2, `P[T(v)]_B = Av = ${vecs(back)}`, ""));
      tx.push(txt("x4", 3, `tr：${fs(trA)} = ${fs(trB)}　det：${fs(dA)} = ${fs(dB)}`, ""));
      const diag = fz(TB[0][1]) && fz(TB[1][0]);
      tx.push(txt("x5", 4, diag ? "對角：b₁、b₂ 是特徵向量" : "不是對角：b_j 不是特徵向量", diag ? "strong" : ""));
      push(`驗算：P[T(v)]_B = ${vecs(back)}，和標準座標直接算的 Av = ${vecs(TV)} 相同。A 和 [T]_B 是同一個變換，所以 trace（${fs(trA)}）、det（${fs(dA)}）、特徵值都一樣。${diag ? `[T]_B 是對角矩陣：T(b₁) = ${fs(TB[0][0])}b₁、T(b₂) = ${fs(TB[1][1])}b₂，b₁、b₂ 正好是特徵向量，這就是對角化。` : "[T]_B 不是對角矩陣，代表 b₁、b₂ 不是特徵向量。"}`, null, { arrows: arV.concat([{ id: "atv", v: TV, st: "found", name: "T(v)" }]), showGrid: true, panel: panel.concat(tx) });
      return r.frames;
    }

    const inA = ui.input(player, { value: "2 1; 1 2", width: 92, placeholder: "A：a b; c d" });
    const inB = ui.input(player, { value: "1 1; 1 -1", width: 92, placeholder: "b₁; b₂" });
    const inV = ui.input(player, { value: "2 0", width: 56, placeholder: "v" });
    inA.title = "標準矩陣 A，格式 a b; c d（整數 −9～9）";
    inB.title = "新基底 b₁; b₂，格式 x₁ y₁; x₂ y₂";
    inV.title = "向量 v，格式 x y";
    const go = () => {
      const a = parseNums(inA.value, 4), b = parseNums(inB.value, 4), v = parseNums(inV.value, 2);
      if (!a) flash(inA); if (!b) flash(inB); if (!v) flash(inV);
      if (!a || !b || !v) {
        player.load([frame(`${iconHTML("alert")} 輸入格式：A 寫 4 個整數「a b; c d」、基底寫 4 個整數「b₁ 的 x y; b₂ 的 x y」、v 寫 2 個整數，每個數都在 −9～9。`, null, { panel: [] })], { autoplay: false });
        return;
      }
      player.load(run([[a[0], a[1]], [a[2], a[3]]], [b[0], b[1]], [b[2], b[3]], v));   // 「x₁ y₁; x₂ y₂」：分號前是 b₁、後是 b₂
    };
    ui.button(player, "計算", go);
    const ex = (label, a, b, v) => ui.button(player, label, () => { inA.value = a; inB.value = b; inV.value = v; go(); }, "ghost");
    ex("對角化", "2 1; 1 2", "1 1; 1 -1", "2 0");
    ex("鏡射 y=x", "0 1; 1 0", "1 1; -1 1", "2 1");
    ex("剪切", "1 1; 0 1", "2 1; 1 1", "1 2");
    ex("旋轉 90°", "0 -1; 1 0", "1 0; 1 1", "1 1");
    ex("共線（非法）", "2 1; 1 2", "1 2; 2 4", "1 1");
    const demo = run([[2, 1], [1, 2]], [1, 1], [1, -1], [2, 0]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：mr-space
  // ===================================================================
  const SUP = ["", "", "²", "³"];
  function polyStr(c) {
    const parts = [];
    c.forEach((x, k) => {
      if (fz(x)) return;
      const mono = k === 0 ? "" : "x" + SUP[k];
      let coef = fs(x);
      if (k > 0 && (coef === "1" || coef === "−1")) coef = coef === "1" ? "" : "−";
      parts.push({ neg: x.n < 0, s: coef.replace(/^−/, "") + mono });
    });
    if (!parts.length) return "0";
    return parts.map((p, i) => (i === 0 ? (p.neg ? "−" : "") + p.s : (p.neg ? " − " : " + ") + p.s)).join("");
  }
  const matStr4 = (c) => `[${fs(c[0])} ${fs(c[1])}; ${fs(c[2])} ${fs(c[3])}]`;

  const deriv = (p) => p.map((_, k) => (k + 1 < p.length ? fmul(F(k + 1), p[k + 1]) : F(0)));
  const xDeriv = (p) => p.map((x, k) => fmul(F(k), x));
  function shift1(p) {
    const out = p.map(() => F(0));
    for (let k = 0; k < p.length; k++) {
      let bin = 1;
      for (let i = 0; i <= k; i++) { out[i] = fadd(out[i], fmul(F(bin), p[k])); bin = bin * (k - i) / (i + 1); }
    }
    return out;
  }
  const comboOf = (al, be, ga, de) => (p) => {
    const d1 = deriv(p), d2 = deriv(d1), xd = xDeriv(p);
    return p.map((x, k) => fadd(fadd(fmul(F(al), d2[k]), fmul(F(be), d1[k])), fadd(fmul(F(ga), x), fmul(F(de), xd[k]))));
  };
  const transpose2 = (X) => [X[0], X[2], X[1], X[3]];
  const commOf = (A) => (X) => {
    const out = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      let s = F(0);
      for (let k = 0; k < 2; k++) s = fadd(s, fsub(fmul(F(A[i][k]), X[2 * k + j]), fmul(X[2 * i + k], F(A[k][j]))));
      out.push(s);
    }
    return out;
  };
  function comboName(al, be, ga, de) {
    const t = [[al, "p″"], [be, "p′"], [ga, "p"], [de, "x·p′"]].filter(([c]) => c !== 0);
    if (!t.length) return "0";
    return t.map(([c, s], i) => {
      const a = Math.abs(c), sg = c < 0 ? "−" : "+";
      const body = (a === 1 ? "" : a) + s;
      return i === 0 ? (c < 0 ? "−" : "") + body : ` ${sg} ${body}`;
    }).join("");
  }

  register("mr-space", function (root) {
    const player = new Player(root, {
      title: "Matrix of an Operator 多項式與矩陣空間上的算子",
      width: 720, height: 420, wide: true,
      code: CODE_OPS.deriv.concat([""], CODE_OPMAT),
      legend: [["compare", "目前的基底向量 b_j"], ["active", "T(b_j)"], ["new", "剛填入的一行"], ["found", "已完成"], ["removed", "ker T"]],
    });

    // spec：{ name, space: "P2" | "M2", T, code, basis: 行向量（標準座標）陣列, bNames }
    function run(spec) {
      const code = CODE_OPS[spec.code].concat([""], CODE_OPMAT);
      player.setCode(code);
      const ln = (s) => code.findIndex((l) => l.includes(s)) + 1;
      const n = spec.basis.length, r = new Recorder();
      const show = (c) => (spec.space === "P2" ? polyStr(c) : matStr4(c));
      const Bcols = spec.basis;                          // 每個是長度 n 的係數陣列
      const Cmat = Array.from({ length: n }, (_, i) => Bcols.map((b) => b[i]));   // 行是基底
      const M = Array.from({ length: n }, () => Array(n).fill(null));
      const X0 = 18, BW = spec.space === "P2" ? 120 : 164, TX = spec.space === "P2" ? 190 : 200, TW = spec.space === "P2" ? 190 : 176, MX0 = 470, CW = 52, Y0 = 92, DY = spec.space === "P2" ? 62 : 54;
      function frame(caption, line, cur, tState, extraLabels) {
        const nodes = [], labels = [];
        labels.push(lab("ttl", 360, 26, `T(${spec.space === "P2" ? "p" : "X"}) = ${spec.name}，${spec.space === "P2" ? "V = P₂" : "V = M₂ₓ₂"}`, "title", "middle"));
        labels.push(lab("h1", X0 + BW / 2, Y0 - 34, "基底 b_j", "strong", "middle"));
        labels.push(lab("h2", TX + TW / 2, Y0 - 34, "T(b_j)", "strong", "middle"));
        labels.push(lab("h3", MX0 + (n * CW) / 2 - CW / 2, Y0 - 34, "矩陣（第 j 行 = [T(b_j)]_B）", "strong", "middle"));
        Bcols.forEach((b, j) => {
          nodes.push(box("b" + j, `${spec.bNames[j]}`, X0 + BW / 2, Y0 + j * DY, j === cur ? "compare" : "default", BW, 34));
          const done = M[0][j] !== null;
          const tb = spec.T(b);
          if (done || j === cur) nodes.push(box("t" + j, show(tb), TX + TW / 2, Y0 + j * DY, j === cur ? (tState || "active") : "found", TW, 34));
        });
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const v = M[i][j];
          nodes.push(box(`m${i}${j}`, v ? fs(v) : "", MX0 + j * CW, Y0 + i * DY * (n === 4 ? 0.82 : 0.75), v ? (j === cur ? "new" : "found") : "ghost", 46, 30));
        }
        (extraLabels || []).forEach((x) => labels.push(x));
        return { nodes, edges: [], labels, caption, line };
      }
      const basisTxt = `B = {${spec.bNames.join(", ")}}`;
      r.push(frame(`${esc(spec.name)} 是 ${spec.space === "P2" ? "P₂（次數 ≤ 2 的多項式，dim 3）" : "M₂ₓ₂（2×2 矩陣，dim 4）"} 上的線性算子，${basisTxt}。矩陣會是 ${n}×${n}：每個基底向量丟進 T，結果寫成 B 座標，直立排成一行。`, ln("int operatorMatrix("), -1));
      for (let j = 0; j < n; j++) {
        const b = Bcols[j], tb = spec.T(b);
        r.push(frame(`第 ${j + 1} 個基底向量 b${j + 1} = ${spec.bNames[j]}，算 T(b${j + 1}) = ${show(tb)}。`, [ln("b[i] = Bs[i][j];"), ln("T(n, b, tb);")], j));
        const c = solve(Cmat, tb);
        for (let i = 0; i < n; i++) M[i][j] = c[i];
        const comb = c.map((x, i) => `${fs(x)}·${spec.bNames[i]}`).join(" + ").replace(/\+ −/g, "− ");
        r.push(frame(`寫成基底的組合：T(b${j + 1}) = ${comb}，座標 ${vecs(c)} 直立填進第 ${j + 1} 行${spec.std ? "（標準基底下座標就是係數，直接讀）" : "（非標準基底要解 [B | T(b_j)]）"}。`, [ln("if (!coordinates(n, Bs, tb, c)) return 0;"), ln("M[i][j] = c[i];")], j, "found"));
      }
      // 總結
      const info = analyze(M);
      let tr = F(0);
      for (let i = 0; i < n; i++) tr = fadd(tr, M[i][i]);
      const kerVec = info.nul.map((x) => {
        const v = Array(n).fill(F(0));
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[i] = fadd(v[i], fmul(x[j], Bcols[j][i]));
        return show(v);
      });
      const yS = 396;
      const ex = [lab("s1", 22, yS - 24, `rank = ${info.rank}，nullity = ${n - info.rank}，det = ${fs(info.det)}，trace = ${fs(tr)}`, "strong", "start"),
        lab("s2", 22, yS, info.nul.length ? `ker T = span{ ${kerVec.join("，")} }` : "ker T = {0}：T 一對一，也映成（可逆）", info.nul.length ? "warn" : "", "start")];
      const diag = M.every((row, i) => row.every((v, j) => i === j || fz(v)));
      r.push(frame(`完成。rank ${info.rank} + nullity ${n - info.rank} = dim V = ${n}。${info.nul.length ? `零空間的向量是<b>座標</b>，要乘回基底換成原空間的元素：ker T = span{${kerVec.join("，")}}。` : "det ≠ 0，矩陣可逆，反矩陣就是 T⁻¹ 的矩陣。"}${diag ? "這組基底讓矩陣變成對角：每個 b_j 都是特徵向量。" : ""}`, null, -1, null, ex));
      return r.frames;
    }

    const STD_P = { basis: [[F(1), F(0), F(0)], [F(0), F(1), F(0)], [F(0), F(0), F(1)]], bNames: ["1", "x", "x²"], std: true };
    const SHIFT_P = { basis: [[F(1), F(0), F(0)], [F(1), F(1), F(0)], [F(1), F(2), F(1)]], bNames: ["1", "x + 1", "(x + 1)²"], std: false };
    const STD_M = { basis: [0, 1, 2, 3].map((k) => [0, 1, 2, 3].map((i) => F(i === k ? 1 : 0))), bNames: ["E₁₁ = [1 0; 0 0]", "E₁₂ = [0 1; 0 0]", "E₂₁ = [0 0; 1 0]", "E₂₂ = [0 0; 0 1]"], std: true };
    let pBasis = STD_P, last = null;
    const play = (spec) => { last = spec; player.load(run(Object.assign({}, spec.space === "P2" ? pBasis : STD_M, spec))); };

    const OPS = {
      D: { name: "p′", space: "P2", T: deriv, code: "deriv" },
      xd: { name: "x·p′", space: "P2", T: xDeriv, code: "xDeriv" },
      sh: { name: "p(x + 1)", space: "P2", T: shift1, code: "shift1" },
      tr: { name: "Xᵀ", space: "M2", T: transpose2, code: "transpose2" },
    };
    ui.button(player, "微分 p′", () => play(OPS.D), "ghost");
    ui.button(player, "x·p′", () => play(OPS.xd), "ghost");
    ui.button(player, "p(x+1)", () => play(OPS.sh), "ghost");
    ui.button(player, "轉置 Xᵀ", () => play(OPS.tr), "ghost");
    const inC = ui.input(player, { value: "1 2 -1 0", width: 92, placeholder: "α β γ δ" });
    inC.title = "T(p) = α·p″ + β·p′ + γ·p + δ·x·p′ 的四個整數係數（−9～9）";
    ui.button(player, "自訂 αp″+βp′+γp+δxp′", () => {
      const c = parseNums(inC.value, 4);
      if (!c) { flash(inC); player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} 請輸入 4 個整數 α β γ δ（−9～9），代表 T(p) = αp″ + βp′ + γp + δxp′，例如「1 2 -1 0」就是 p″ + 2p′ − p。`, line: null }], { autoplay: false }); return; }
      play({ name: comboName(...c), space: "P2", T: comboOf(...c), code: "combo" });
    });
    const inM = ui.input(player, { value: "1 1; 0 1", width: 80, placeholder: "a b; c d" });
    inM.title = "AX − XA 裡的 A，格式 a b; c d";
    ui.button(player, "AX − XA", () => {
      const a = parseNums(inM.value, 4);
      if (!a) { flash(inM); player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} A 請寫 4 個整數「a b; c d」（−9～9）。`, line: null }], { autoplay: false }); return; }
      const A = [[a[0], a[1]], [a[2], a[3]]];
      play({ name: `AX − XA，A = [${a[0]} ${a[1]}; ${a[2]} ${a[3]}]`.replace(/-/g, "−"), space: "M2", T: commOf(A), code: "commutator" });
    });
    const tg = ui.button(player, "P₂ 基底：{1, x, x²}", () => {
      pBasis = pBasis === STD_P ? SHIFT_P : STD_P;
      tg.textContent = pBasis === STD_P ? "P₂ 基底：{1, x, x²}" : "P₂ 基底：{1, x+1, (x+1)²}";
      if (last && last.space === "P2") play(last);
    }, "ghost");
    last = { name: "p″ + 2p′ − p", space: "P2", T: comboOf(1, 2, -1, 0), code: "combo" };
    const demo = run(Object.assign({}, STD_P, last));
    demo[0].caption = iconHTML("play") + " 按播放看示範：" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  // 圖 1：座標化的交換圖
  figure("mr-commutative", () => {
    const nodes = [box("V", "v ∈ V", 140, 60, "compare", 120, 40), box("W", "T(v) ∈ W", 500, 60, "found", 140, 40),
      box("x", "[v]_B ∈ ℝⁿ", 140, 210, "compare", 130, 40), box("y", "[T(v)]_C ∈ ℝᵐ", 500, 210, "found", 150, 40)];
    const edges = [{ from: "V", to: "W", directed: true, state: "default" }, { from: "V", to: "x", directed: true, state: "visited" },
      { from: "W", to: "y", directed: true, state: "visited" }, { from: "x", to: "y", directed: true, state: "active" }];
    const labels = [lab("a", 320, 48, "T（抽象：微分、轉置…）", "strong", "middle"), lab("b", 320, 198, "乘上 [T]_{C←B}（m×n 矩陣）", "strong", "middle"),
      lab("c", 128, 140, "取 B 座標", "", "end"), lab("d", 512, 140, "取 C 座標", "", "start"),
      lab("e", 320, 262, "兩條路結果相同：[T(v)]_C = [T]_{C←B} [v]_B", "", "middle")];
    return { width: 640, height: 280, nodes, edges, labels };
  });

  // 圖 2：同一個 v 在兩組格線下的座標
  figure("mr-two-grids", () => {
    const nodes = [], edges = [], labels = [];
    const U = 34, panels = [[160, "標準基底 e₁, e₂", null], [480, "基底 B：b₁ = (1, 1)、b₂ = (−1, 1)", [[1, 1], [-1, 1]]]];
    const CY = 150, R = 112;
    panels.forEach(([cx, title, B], k) => {
      labels.push(lab("t" + k, cx, 22, title, "strong", "middle"));
      for (let i = -3; i <= 3; i++) {
        nodes.push(dot(`g${k}x${i}a`, cx + i * U, CY - R), dot(`g${k}x${i}b`, cx + i * U, CY + R), dot(`g${k}y${i}a`, cx - R, CY - i * U), dot(`g${k}y${i}b`, cx + R, CY - i * U));
        edges.push({ from: `g${k}x${i}a`, to: `g${k}x${i}b`, state: i === 0 ? "default" : "muted" }, { from: `g${k}y${i}a`, to: `g${k}y${i}b`, state: i === 0 ? "default" : "muted" });
      }
      const P = (v) => [cx + v[0] * U, CY - v[1] * U];
      nodes.push({ id: "o" + k, label: "", x: cx, y: CY, r: 3, state: "default" });
      const arrow = (id, v, st, name, dx, dy) => { const [x, y] = P(v); nodes.push(dot(id, x, y, st)); edges.push({ from: "o" + k, to: id, directed: true, state: st }); labels.push(lab("l" + id, x + (dx || 6), y + (dy || -6), name, "strong", "start")); };
      if (B) {
        // B 格線：i·b₁ + t·b₂（只畫在方框內的部分，用幾條對角線段）
        for (let i = -2; i <= 2; i++) {
          const t = 3 - Math.abs(i);                      // 端點 |i| + |t| = 3，留在方框內
          const s0 = P([i + t, i - t]), s1 = P([i - t, i + t]);   // i·b₁ + t·b₂ = (i − t, i + t)
          nodes.push(dot(`h${i}a`, ...s0), dot(`h${i}b`, ...s1));
          edges.push({ from: `h${i}a`, to: `h${i}b`, state: "visited", dashed: i !== 0 });
          const r0 = P([-i - t, i - t]), r1 = P([-i + t, i + t]);  // i·b₂ + t·b₁ = (t − i, t + i)
          nodes.push(dot(`k${i}a`, ...r0), dot(`k${i}b`, ...r1));
          edges.push({ from: `k${i}a`, to: `k${i}b`, state: "visited", dashed: i !== 0 });
        }
        arrow("b1", [1, 1], "active", "b₁", 10, 8);
        arrow("b2", [-1, 1], "new", "b₂", -26, -6);
        arrow("v1", [3, 1], "compare", "v", 6, 4);
        nodes.push(dot("m1", ...P([2, 2]), "active"));
        edges.push({ from: "o1", to: "m1", state: "active", dashed: true }, { from: "m1", to: "v1", state: "new", dashed: true });
        labels.push(lab("c1", cx, CY + R + 26, "v = 2b₁ − b₂，[v]_B = (2, −1)", "", "middle"));
      } else {
        arrow("e1", [1, 0], "active", "e₁", 0, 16);
        arrow("e2", [0, 1], "new", "e₂", -24, 0);
        arrow("v0", [3, 1], "compare", "v", 6, 4);
        nodes.push(dot("m0", ...P([3, 0]), "active"));
        edges.push({ from: "o0", to: "m0", state: "active", dashed: true }, { from: "m0", to: "v0", state: "new", dashed: true });
        labels.push(lab("c0", cx, CY + R + 26, "v = 3e₁ + 1e₂，座標 (3, 1)", "", "middle"));
      }
    });
    return { width: 640, height: 300, nodes, edges, labels };
  });

  // 圖 3：換基底的路徑 [T]_B' = P⁻¹ [T]_B P
  figure("mr-similar-path", () => {
    const nodes = [box("a", "[v]_B′", 90, 70, "compare", 96, 40), box("b", "[v]_B", 90, 200, "compare", 96, 40),
      box("c", "[T(v)]_B", 550, 200, "found", 116, 40), box("d", "[T(v)]_B′", 550, 70, "found", 116, 40)];
    const edges = [{ from: "a", to: "b", directed: true, state: "active" }, { from: "b", to: "c", directed: true, state: "default" },
      { from: "c", to: "d", directed: true, state: "new" }, { from: "a", to: "d", directed: true, state: "found", dashed: true }];
    const labels = [lab("l1", 104, 132, "① 乘 P", "strong", "start"), lab("l1b", 104, 154, "B′ 座標 → B 座標", "", "start"),
      lab("l2", 320, 228, "② 乘 [T]_B", "strong", "middle"),
      lab("l3", 536, 132, "③ 乘 P⁻¹", "strong", "end"), lab("l3b", 536, 154, "B 座標 → B′ 座標", "", "end"),
      lab("l4", 320, 36, "直接一步：[T]_B′ = P⁻¹ [T]_B P（從右往左讀）", "strong", "middle"),
      lab("l5", 320, 262, "P 的第 j 行 = B′ 的第 j 個向量用 B 座標寫", "", "middle")];
    return { width: 640, height: 280, nodes, edges, labels };
  });
})();
