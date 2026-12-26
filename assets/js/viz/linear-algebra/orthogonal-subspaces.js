/* =====================================================================
   Orthogonal Subspaces（正交子空間與四大子空間）主題的視覺化
   - osub-four : 輸入矩陣（1×1～4×4，可用分數，精確計算），逐步求出四大子空間的基底與維度，
                 用內積表驗證 C(Aᵀ) ⊥ N(A)、C(A) ⊥ N(Aᵀ)；可輸入 x 把它拆成 x_r + x_n；
                 ℝ³ 時在右側畫出平面與法線
   - 靜態圖：osub-big-picture、osub-plane-normal、osub-traps、osub-fredholm
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/gen_code.py 從 code/linear-algebra/orthogonal-subspaces.c 原封不動取出
  const CODE = /*CODE-BEGIN*/[
      "/* N(A) 的基底：化成 RREF 後，自由變數輪流設 1（A 不會被改動） */",
      "int nullBasis(Frac A[][MAXN], int m, int n, Frac basis[][MAXN]) {",
      "  Frac a[MAXN][MAXN];",
      "  int pivotCol[MAXN], isPivot[MAXN] = {0}, k = 0;",
      "  for (int i = 0; i < m; i++)",
      "    for (int j = 0; j < n; j++) a[i][j] = A[i][j];",
      "  int r = rref(a, m, n, pivotCol);",
      "  for (int i = 0; i < r; i++) isPivot[pivotCol[i]] = 1;",
      "  for (int f = 0; f < n; f++) {",
      "    if (isPivot[f]) continue;",
      "    for (int j = 0; j < n; j++) basis[k][j] = mk(0, 1);",
      "    basis[k][f] = mk(1, 1);                    /* 自由變數 x_f = 1 */",
      "    for (int i = 0; i < r; i++) basis[k][pivotCol[i]] = fneg(a[i][f]);",
      "    k++;",
      "  }",
      "  return k;                                    /* dim N(A) = n − rank */",
      "}",
      "",
      "/* W⊥：W 的基底 w1..wk 當成矩陣的列，x ⊥ W ⇔ 每個 wi·x = 0 ⇔ x 在零空間裡 */",
      "int complement(Frac W[][MAXN], int k, int n, Frac perp[][MAXN]) {",
      "  return nullBasis(W, k, n, perp);             /* dim W⊥ = n − dim W */",
      "}",
      "",
      "/* 兩個子空間正交 ⇔ 基底兩兩內積為 0（內積是線性的，基底垂直就整個垂直） */",
      "int isOrthogonal(Frac V[][MAXN], int p, Frac W[][MAXN], int q, int n) {",
      "  for (int i = 0; i < p; i++)",
      "    for (int j = 0; j < q; j++)",
      "      if (!isZero(dot(V[i], W[j], n))) return 0;   /* 有一對不垂直就不正交 */",
      "  return 1;",
      "}",
      "",
      "/* x = x_r + x_n：x_n 是 x 在 span{N[0..k-1]} 上的正交投影，x_r = x − x_n 和每個 N[j] 垂直 */",
      "int split(const Frac x[], Frac N[][MAXN], int k, int n, Frac xr[], Frac xn[]) {",
      "  Frac G[MAXN][MAXN], rhs[MAXN], c[MAXN];",
      "  for (int i = 0; i < k; i++) {",
      "    for (int j = 0; j < k; j++) G[i][j] = dot(N[i], N[j], n);   /* Gram 矩陣 */",
      "    rhs[i] = dot(N[i], x, n);",
      "  }",
      "  if (k > 0 && !solve(G, rhs, k, c)) return 0;",
      "  for (int t = 0; t < n; t++) {",
      "    xn[t] = mk(0, 1);",
      "    for (int j = 0; j < k; j++) xn[t] = fadd(xn[t], fmul(c[j], N[j][t]));",
      "    xr[t] = fsub(x[t], xn[t]);                 /* 剩下的部分落在 span{N} 的正交補 */",
      "  }",
      "  return 1;",
      "}"
  ]/*CODE-END*/;
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const lnFrom = (from, s) => { const a = ln(from) - 1; return CODE.findIndex((l, k) => k >= a && l.includes(s)) + 1; };
  const LN = {
    rref: ln("int r = rref(a, m, n, pivotCol);"),
    free: [ln("if (isPivot[f]) continue;"), ln("basis[k][f] = mk(1, 1);"), ln("basis[k][pivotCol[i]] = fneg(a[i][f]);")],
    comp: [ln("int complement("), ln("return nullBasis(W, k, n, perp);")],
    orth: [ln("for (int i = 0; i < p; i++)"), ln("for (int j = 0; j < q; j++)"), ln("if (!isZero(dot(V[i], W[j], n))) return 0;")],
    orthOk: lnFrom("int isOrthogonal(", "return 1;"),
    split: ln("int split("),
    gram: [ln("G[i][j] = dot(N[i], N[j], n);"), ln("rhs[i] = dot(N[i], x, n);")],
    solve: ln("if (k > 0 && !solve(G, rhs, k, c)) return 0;"),
    xn: ln("xn[t] = fadd(xn[t], fmul(c[j], N[j][t]));"),
    xr: ln("xr[t] = fsub(x[t], xn[t]);"),
  };

  // ---------- 分數（精確計算）----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const F = (n, d = 1) => {
    if (d < 0) { n = -n; d = -d; }
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new Error("big");
    const g = gcd(n, d); return { n: n / g, d: d / g };
  };
  const add = (x, y) => F(x.n * y.d + y.n * x.d, x.d * y.d);
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const neg = (x) => F(-x.n, x.d);
  const isZ = (x) => x.n === 0;
  const num = (x) => x.n / x.d;
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const vec = (v) => "(" + v.map(S).join(", ") + ")";
  const dotF = (u, v) => u.reduce((s, x, i) => add(s, mul(x, v[i])), F(0));
  const SUB = ["₁", "₂", "₃", "₄", "₅"];

  // 化成 RREF：回傳 { R, piv }
  function rref(M) {
    const a = M.map((r) => r.slice()), m = a.length, n = a[0].length, piv = [];
    let r = 0;
    for (let c = 0; c < n && r < m; c++) {
      let p = r; while (p < m && isZ(a[p][c])) p++;
      if (p === m) continue;
      [a[p], a[r]] = [a[r], a[p]];
      const pv = a[r][c]; a[r] = a[r].map((x) => div(x, pv));
      for (let i = 0; i < m; i++) if (i !== r && !isZ(a[i][c])) { const f = a[i][c]; a[i] = a[i].map((x, j) => sub(x, mul(f, a[r][j]))); }
      piv.push(c); r++;
    }
    return { R: a, piv };
  }
  // 零空間基底：自由變數輪流設 1
  function nullB(R, piv, n) {
    const out = [];
    for (let f = 0; f < n; f++) {
      if (piv.includes(f)) continue;
      const v = Array.from({ length: n }, () => F(0)); v[f] = F(1);
      piv.forEach((c, i) => (v[c] = neg(R[i][f])));
      out.push(v);
    }
    return out;
  }
  // 乘上正數化成互質整數（不改變張成的空間）
  function prim(v) {
    let L = 1; v.forEach((x) => (L = L / gcd(L, x.d) * x.d));
    const w = v.map((x) => x.n * (L / x.d));
    const g = w.reduce((s, x) => gcd(s, x), 0) || 1;
    return w.map((x) => F(x / g));
  }
  const sameVec = (u, v) => u.every((x, i) => x.n === v[i].n && x.d === v[i].d);
  // 解 k×k 方程組 G c = r（G 可逆）
  function solve(G, r) {
    const k = G.length, a = G.map((row, i) => row.concat([r[i]]));
    const { R } = rref(a);
    return R.map((row) => row[k]);
  }
  const transpose = (M) => M[0].map((_, j) => M.map((row) => row[j]));

  const MAXLEN = 7;
  function parseNums(t) {
    const m = /^(-?\d+)(?:\/(\d+))?$/.exec(t);
    if (!m) return `「${esc(t)}」不是整數或分數（例如 3、-2、1/2）。`;
    const n = +m[1], d = m[2] ? +m[2] : 1;
    if (d === 0) return "分母不能是 0。";
    if (Math.abs(n) > 99 || d > 99) return "數字請在 −99～99 之間（分母 ≤ 99），畫面才放得下。";
    return F(n, d);
  }
  function parseMatrix(text) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 1 || rows.length > 4) return "矩陣請輸入 1～4 列，列與列之間用分號 ; 隔開（最多 4×4）。";
    const M = [];
    for (const r of rows) {
      const row = [];
      for (const t of r.split(/[\s,]+/).filter(Boolean)) { const f = parseNums(t); if (typeof f === "string") return f; row.push(f); }
      M.push(row);
    }
    const n = M[0].length;
    if (n < 1 || n > 4) return "每列要有 1～4 個數（最多 4×4）。";
    if (M.some((r) => r.length !== n)) return "每一列的個數要一樣。";
    return M;
  }
  function parseVec(text, n) {
    const toks = text.trim().split(/[\s,()]+/).filter(Boolean);
    if (!toks.length) return null;                     // 空白：不做拆解
    const v = [];
    for (const t of toks) { const f = parseNums(t); if (typeof f === "string") return f; v.push(f); }
    if (v.length !== n) return `x 要有 ${n} 個分量（A 有 ${n} 行，x 住在 ℝ${["¹", "²", "³", "⁴"][n - 1]}），現在有 ${v.length} 個；不想拆解就把 x 清空。`;
    return v;
  }

  // 粗估文字寬度（英數約 7.8px、中文約 13.5px）
  const textW = (s) => [...s].reduce((w, ch) => w + (/[⺀-￿]/.test(ch) && !/[−ᵀ⊥ℝ⁰¹²³⁴₁₂₃₄·…]/.test(ch) ? 13.5 : 7.8), 0);

  // =====================================================================
  // ℝ³ 斜投影：x₁ 往左下、x₂ 往右、x₃ 往上
  // spec: { box:[x0,y0,x1,y1], subs:[{basis:[[..]], st, name}], vecs:[{v, st, label}], segs:[{from,to,st}], tag }
  // =====================================================================
  const DIR = [[-0.55, 0.42], [1, 0], [0, -1]];
  const flat = (v) => [v[0] * DIR[0][0] + v[1] * DIR[1][0] + v[2] * DIR[2][0], v[0] * DIR[0][1] + v[1] * DIR[1][1] + v[2] * DIR[2][1]];
  const nrm = (v) => Math.hypot(...v);
  function orthonormal(basis) {
    const out = [];
    basis.forEach((b) => {
      let w = b.slice();
      out.forEach((e) => { const d = w[0] * e[0] + w[1] * e[1] + w[2] * e[2]; w = w.map((x, i) => x - d * e[i]); });
      const L = nrm(w); if (L > 1e-9) out.push(w.map((x) => x / L));
    });
    return out;
  }
  function draw3(spec) {
    const T = spec.tag || "", nodes = [], edges = [], labels = [];
    const vecs = spec.vecs || [], segs = spec.segs || [];
    const L = Math.max(1.6, ...vecs.map((it) => nrm(it.v))) ;
    const geo = (spec.subs || []).map((s) => {
      const e = orthonormal(s.basis);
      if (e.length === 1) { const R = L * 1.15; return { s, pts: [e[0].map((x) => -x * R), e[0].map((x) => x * R)] }; }
      const R = L * 0.85;
      const c = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => e[0].map((x, i) => R * (a * x + b * e[1][i])));
      return { s, pts: c, plane: true };
    });
    const ax = [0, 1, 2].map((i) => { const p = [0, 0, 0], q = [0, 0, 0]; p[i] = L * 1.25; q[i] = -L * 0.45; return [q, p]; });
    // cam = "auto"：換一個視角，讓第一個子空間的平面（或直線的垂直平面）當地板、法向量朝上，避免平面被看成一條線
    let proj = flat;
    if (spec.cam === "auto" && spec.subs && spec.subs.length) {
      const e = orthonormal(spec.subs[0].basis);
      let f1, f2, up;
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if (e.length === 2) { f1 = e[0]; f2 = e[1]; up = cross(f1, f2); }
      else {
        up = e[0];
        const t = Math.abs(up[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        f1 = orthonormal([up, t])[1]; f2 = cross(up, f1);
      }
      const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      proj = (v) => { const a = d3(v, f1), b = d3(v, f2), c = d3(v, up); return [a + 0.55 * b, -0.42 * b - c]; };
    }
    const all = [[0, 0, 0]].concat(...geo.map((g) => g.pts), ...(spec.noAxes ? [] : ax), vecs.map((it) => it.v));
    const fl = all.map(proj), [X0, Y0, X1, Y1] = spec.box;
    const xmin = Math.min(...fl.map((p) => p[0])), xmax = Math.max(...fl.map((p) => p[0]));
    const ymin = Math.min(...fl.map((p) => p[1])), ymax = Math.max(...fl.map((p) => p[1]));
    const s = Math.min((X1 - X0) / Math.max(xmax - xmin, 1e-9), (Y1 - Y0) / Math.max(ymax - ymin, 1e-9));
    const ox = (X0 + X1) / 2 - s * (xmin + xmax) / 2, oy = (Y0 + Y1) / 2 - s * (ymin + ymax) / 2;
    const V = (v) => { const [x, y] = proj(v); return [ox + s * x, oy + s * y]; };
    const pt = (id, xy, st) => nodes.push({ id: id + T, label: "", x: xy[0], y: xy[1], r: 0.5, state: st || "muted" });
    const O = V([0, 0, 0]);
    pt("o3", O);
    if (!spec.noAxes) ax.forEach(([q, p], i) => {
      pt("aq" + i, V(q)); pt("ap" + i, V(p));
      edges.push({ from: "aq" + i + T, to: "ap" + i + T, state: "muted" });
      const P = V(p);
      if (!(spec.cam === "auto" && vecs.length)) labels.push({ id: "axl" + i + T, x: P[0] + (i === 0 ? -10 : i === 1 ? 14 : 0), y: P[1] + (i === 0 ? 10 : i === 2 ? -10 : 0), text: "x" + SUB[i], anchor: "middle" });
    });
    geo.forEach((g, k) => {
      const P = g.pts.map(V);
      P.forEach((p, i) => pt(`g${k}_${i}`, p));
      if (g.plane) {
        for (let i = 0; i < 4; i++) edges.push({ from: `g${k}_${i}` + T, to: `g${k}_${(i + 1) % 4}` + T, state: g.s.st, dashed: true });
        if (g.s.lab === "left") {               // 標在最左邊的角，避免和其他平面重疊
          const lf = P.reduce((m, q) => (q[0] < m[0] ? q : m));
          labels.push({ id: "gl" + k + T, x: lf[0] - 6, y: lf[1], text: g.s.name, cls: "strong", anchor: "end" });
        } else {
          const top = P.reduce((m, q) => (q[1] < m[1] ? q : m));
          labels.push({ id: "gl" + k + T, x: top[0], y: top[1] - 12, text: g.s.name, cls: "strong" });
        }
      } else {
        edges.push({ from: `g${k}_0` + T, to: `g${k}_1` + T, state: g.s.st });
        const end = P[0][1] < P[1][1] ? P[0] : P[1];
        labels.push({ id: "gl" + k + T, x: end[0] + 8, y: end[1] - 12, text: g.s.name, cls: "strong", anchor: "start" });
      }
    });
    segs.forEach((it, k) => {
      pt("sa" + k, V(it.from)); pt("sb" + k, V(it.to));
      edges.push({ from: "sa" + k + T, to: "sb" + k + T, state: it.st, dashed: true });
    });
    vecs.forEach((it, k) => {
      const P = V(it.v);
      pt("v" + k, P);
      if (nrm(it.v) < 1e-9) return;
      edges.push({ from: "o3" + T, to: "v" + k + T, state: it.st, directed: true });
      let dx = P[0] - O[0], dy = P[1] - O[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const side = it.side || 0;
      labels.push({ id: "vl" + k + T, x: P[0] + dx * 14 - dy * side * 14, y: P[1] + dy * 14 + dx * side * 14, text: it.label, cls: "strong" });
    });
    return { nodes, edges, labels };
  }
  const fl3 = (v) => v.map(num);

  // =====================================================================
  // 動畫：四大子空間與正交分解
  // =====================================================================
  register("osub-four", function (root) {
    const W0 = 900;
    const player = new Player(root, {
      title: "Four Subspaces and Orthogonality 四大子空間的正交關係",
      width: W0, height: 440, code: CODE, wide: true,
      legend: [["visited", "C(Aᵀ) 列空間"], ["active", "N(A) 零空間"], ["new", "C(A) 行空間"], ["compare", "N(Aᵀ) 左零空間"], ["found", "內積 = 0／驗證通過"], ["muted", "零列"]],
    });

    const CW = 54, CH = 30, GX = 60, GY = 38;
    let tag = "", maxH = 0;

    // spec: mats:[{id,title,M,x,y,st(i,j)}], lists:[{key,head,lines}], table:{head,rl,cl,vals}, notes:[[t,cls]], d3, leftW
    function frame(caption, line, spec) {
      const nodes = [], edges = [], labels = [], T = tag;
      const leftW = spec.d3 ? 540 : W0 - 20;
      let y = 24, bottom = 0;
      (spec.mats || []).forEach((mt) => {
        labels.push({ id: "mt" + mt.id + T, x: mt.x - CW / 2, y: mt.y - 34, text: mt.title, cls: "strong", anchor: "start" });
        mt.M.forEach((row, i) => row.forEach((x, j) => nodes.push({ id: `m${mt.id}_${i}_${j}` + T, label: S(x), shape: "box", x: mt.x + j * GX, y: mt.y + i * GY, w: CW, h: CH, state: (mt.st && mt.st(i, j)) || "default" })));
        bottom = Math.max(bottom, mt.y + (mt.M.length - 1) * GY + CH / 2);
      });
      y = bottom + 34;
      // 基底清單：一欄一個子空間，放不下就換行
      let x = 20, rowH = 0;
      (spec.lists || []).forEach((ls, k) => {
        const lines = ls.lines.length ? ls.lines : ["{0}（基底是空集合）"];
        const w = Math.max(textW(ls.head) + 22, ...lines.map(textW)) + 30;
        if (x > 20 && x + w > leftW) { x = 20; y += rowH; rowH = 0; }
        if (ls.key) nodes.push({ id: "lk" + k + T, label: "", shape: "box", x: x + 6, y, w: 12, h: 12, state: ls.key });
        labels.push({ id: "lh" + k + T, x: x + (ls.key ? 18 : 0), y, text: ls.head, cls: "strong", anchor: "start" });
        lines.forEach((t, q) => labels.push({ id: `ll${k}_${q}` + T, x, y: y + 25 + q * 23, text: t, anchor: "start" }));
        rowH = Math.max(rowH, 25 + lines.length * 23 + 16);
        x += w;
      });
      y += rowH;
      if (spec.table) {
        const tb = spec.table, X = 70 + Math.max(0, ...tb.rl.map(textW)) / 2;
        labels.push({ id: "th" + T, x: 20, y: y + 4, text: tb.head, cls: "strong", anchor: "start" });
        y += 34;
        tb.cl.forEach((c, j) => labels.push({ id: "tc" + j + T, x: X + 30 + j * GX, y, text: c, cls: "title" }));
        tb.rl.forEach((r, i) => {
          labels.push({ id: "tr" + i + T, x: X - 10, y: y + 30 + i * GY, text: r, cls: "title", anchor: "end" });
          tb.cl.forEach((_, j) => {
            const v = tb.vals[i][j];
            nodes.push({ id: `tv${i}_${j}` + T, label: S(v), shape: "box", x: X + 30 + j * GX, y: y + 30 + i * GY, w: CW, h: CH, state: isZ(v) ? "found" : "removed" });
          });
        });
        y += 30 + tb.rl.length * GY;
      }
      (spec.notes || []).forEach((t, k) => { labels.push({ id: "nt" + k + T, x: 20, y: y + k * 25, text: t[0], cls: t[1] || "", anchor: "start" }); });
      y += (spec.notes || []).length * 25;
      if (spec.d3) {
        const g = draw3(Object.assign({ box: [585, 52, W0 - 55, 420], tag: T + "d", cam: "auto" }, spec.d3));
        nodes.push(...g.nodes); edges.push(...g.edges); labels.push(...g.labels);
        if (spec.d3.title) labels.push({ id: "d3t" + T, x: 600, y: 24, text: spec.d3.title, cls: "strong", anchor: "start" });
        y = Math.max(y, 432);
      }
      maxH = Math.max(maxH, y);
      return { nodes, edges, labels, caption, line };
    }

    function run(A, x) {
      tag = Math.random().toString(36).slice(2, 6); maxH = 0;
      const m = A.length, n = A[0].length, AT = transpose(A);
      const { R, piv } = rref(A), r = piv.length;
      const { R: RT, piv: pivT } = rref(AT);
      const rowB = R.slice(0, r).map(prim), nullV = nullB(R, piv, n).map(prim);
      const colB = RT.slice(0, r).map(prim), lnullV = nullB(RT, pivT, m).map(prim);
      [A, R, RT].forEach((M) => M.forEach((row) => row.forEach((v) => { if (S(v).length > MAXLEN) throw new Error("big"); })));
      const scaledRow = rowB.some((v, i) => !sameVec(v, R[i])), scaledCol = colB.some((v, i) => !sameVec(v, RT[i]));
      const k = nullV.length, kl = lnullV.length;
      const rec = new Recorder();
      const RN = "ℝ" + ["¹", "²", "³", "⁴"][n - 1], RM = "ℝ" + ["¹", "²", "³", "⁴"][m - 1];
      const nm = (p, i) => p + SUB[i];
      const rowLines = rowB.map((v, i) => `${nm("r", i)} = ${vec(v)}`), nullLines = nullV.map((v, i) => `${nm("v", i)} = ${vec(v)}`);
      const colLines = colB.map((v, i) => `${nm("c", i)} = ${vec(v)}`), lnLines = lnullV.map((v, i) => `${nm("y", i)} = ${vec(v)}`);
      const XA = 50, XR = 50 + n * GX + 50, YM = 84;
      const matA = { id: "A", title: `A（${m}×${n}）`, M: A, x: XA, y: YM };
      const rowSt = (rk) => (i) => (i < rk ? "visited" : "muted");
      const matR = (st) => ({ id: "R", title: "RREF(A)", M: R, x: XR, y: YM, st: (i) => st(i) });
      const LR = { key: "visited", head: `C(Aᵀ) 列空間（dim ${r}）`, lines: rowLines };
      const LN_ = { key: "active", head: `N(A) 零空間（dim ${n - r}）`, lines: nullLines };
      const sub2 = (basis, st, name) => ({ basis: basis.map(fl3), st, name });
      const show3n = n === 3 && r > 0 && r < 3, show3m = m === 3 && r > 0 && r < 3;
      const d3n = show3n ? { title: `${RN} 裡：C(Aᵀ) ⊥ N(A)`, subs: [sub2(rowB, "visited", "C(Aᵀ)"), sub2(nullV, "active", "N(A)")] } : null;
      const d3m = show3m ? { title: `${RM} 裡：C(A) ⊥ N(Aᵀ)`, subs: [sub2(colB, "new", "C(A)"), sub2(lnullV, "compare", "N(Aᵀ)")] } : null;

      // ---- A：ℝⁿ 這一邊 ----
      rec.push(frame(`A 是 ${m}×${n}，rank 待求。四大子空間分成兩組：<b>${RN}</b> 裡的列空間 C(Aᵀ) 與零空間 N(A)，<b>${RM}</b> 裡的行空間 C(A) 與左零空間 N(Aᵀ)。目標是驗證同一組的兩個子空間<b>互相正交</b>，而且維度剛好補滿整個空間。`, null, { mats: [matA] }));
      rec.push(frame(`化成 RREF：pivot 在第 ${piv.map((c) => c + 1).join("、") || "（無）"} 行，<b>rank r = ${r}</b>。${m - r ? `下面 ${m - r} 列變成零列（灰）。` : ""}列運算不改變列空間，也不改變 Ax = 0 的解，所以 C(Aᵀ) 和 N(A) 都可以直接從 RREF 讀。`, LN.rref, { mats: [matA, matR(rowSt(r))] }));
      rec.push(frame(r ? `<b>列空間 C(Aᵀ)</b>：RREF 的 ${r} 個非零列（青色）就是基底${scaledRow ? "（每個向量乘上正數化成整數，張成的空間不變，之後內積比較好算）" : ""}。dim C(Aᵀ) = r = ${r}。` : `A 是零矩陣，沒有非零列：C(Aᵀ) = {0}，dim = 0。`, LN.rref, { mats: [matA, matR(rowSt(r))], lists: [LR] }));
      rec.push(frame(k ? `<b>零空間 N(A)</b>：自由變數輪流設 1，得到 ${k} 個基底向量。dim N(A) = n − r = ${n} − ${r} = ${k}。` : `每一行都有 pivot，沒有自由變數：N(A) = {0}，dim = 0。`, LN.free, { mats: [matA, matR(rowSt(r))], lists: [LR, LN_] }));
      const tabN = r && k ? { head: "內積表 rᵢ·vⱼ（列空間基底 × 零空間基底）", rl: rowB.map((_, i) => nm("r", i)), cl: nullV.map((_, j) => nm("v", j)), vals: rowB.map((u) => nullV.map((v) => dotF(u, v))) } : null;
      rec.push(frame(tabN ? `檢查正交：只要<b>基底兩兩內積為 0</b>，兩個子空間就正交（內積對兩邊都是線性的）。${r * k} 個內積全是 0。原因：Av = 0 就是「A 的每一列和 v 的內積為 0」，而 RREF 的列是 A 的列的組合。` : `其中一邊只有零向量 {0}，零向量和什麼都正交，C(Aᵀ) ⊥ N(A) 自動成立。`, LN.orth, { mats: [matA, matR(rowSt(r))], lists: [LR, LN_], table: tabN }));
      rec.push(frame(`維度相加：dim C(Aᵀ) + dim N(A) = ${r} + ${k} = ${n} = n。正交（交集只有 0）再加上維度補滿 ${RN}，兩者就<b>互為正交補</b>：N(A) = C(Aᵀ)⊥，${RN} = C(Aᵀ) ⊕ N(A)。${show3n ? (r === 2 ? "右圖：列空間是平面，零空間是它的法線。" : "右圖：列空間是直線，零空間是垂直於它的平面。") : ""}`, LN.comp,
        { mats: [matA, matR(rowSt(r))], lists: [LR, LN_], table: tabN, notes: [[`${r} + ${k} = ${n}  ⇒  N(A) = C(Aᵀ)⊥`, "ok"]], d3: d3n }));

      // ---- B：ℝᵐ 這一邊 ----
      const matT = { id: "T", title: `Aᵀ（${n}×${m}）`, M: AT, x: XA, y: YM };
      const XRT = 50 + m * GX + 50;
      const matRT = { id: "RT", title: "RREF(Aᵀ)", M: RT, x: XRT, y: YM, st: (i) => (i < r ? "new" : "muted") };
      const LC = { key: "new", head: `C(A) 行空間（dim ${r}）`, lines: colLines };
      const LL = { key: "compare", head: `N(Aᵀ) 左零空間（dim ${m - r}）`, lines: lnLines };
      rec.push(frame(`換到 ${RM} 這一邊：對 Aᵀ 做同樣的事。Aᵀ 的列空間就是 A 的行空間 C(A)，Aᵀ 的零空間就是左零空間 N(Aᵀ)。rank(Aᵀ) = ${pivT.length} = rank(A)。`, LN.rref, { mats: [matT, matRT] }));
      rec.push(frame(`<b>C(A)</b>：RREF(Aᵀ) 的非零列（紫色）${scaledCol ? "（化成整數）" : ""}，dim = ${r}。（也可以取 A 的 pivot 行，張成同一個空間。）<b>N(Aᵀ)</b>：解 Aᵀy = 0，dim = m − r = ${m} − ${r} = ${kl}。`, LN.free, { mats: [matT, matRT], lists: [LC, LL] }));
      const tabM = r && kl ? { head: "內積表 cᵢ·yⱼ（行空間基底 × 左零空間基底）", rl: colB.map((_, i) => nm("c", i)), cl: lnullV.map((_, j) => nm("y", j)), vals: colB.map((u) => lnullV.map((v) => dotF(u, v))) } : null;
      rec.push(frame(tabM ? `內積表全是 0：yᵀA = 0 代表 y 和 A 的每一<b>行</b>內積為 0，所以 y ⊥ C(A)。維度 ${r} + ${kl} = ${m} = m，所以 N(Aᵀ) = C(A)⊥。${show3m ? "右圖：行空間與它的正交補。" : ""}` : `其中一邊只有 {0}，正交自動成立；維度 ${r} + ${kl} = ${m} = m，所以 N(Aᵀ) = C(A)⊥。`, tabM ? LN.orth : LN.comp,
        { mats: [matT, matRT], lists: [LC, LL], table: tabM, notes: [[`${r} + ${kl} = ${m}  ⇒  N(Aᵀ) = C(A)⊥`, "ok"]], d3: d3m }));

      // ---- C：總結 ----
      rec.push(frame(`總結：四個子空間兩兩成對、互為正交補。注意配對：<b>C(Aᵀ) 配 N(A)</b>（都在 ${RN}），<b>C(A) 配 N(Aᵀ)</b>（都在 ${RM}）；行空間和零空間通常不在同一個空間，談不上正交。${x ? "接下來把你輸入的 x 拆成兩個分量。" : "在 x 輸入一個向量，可以看它怎麼拆成列空間分量＋零空間分量。"}`, LN.orthOk,
        { lists: [LR, LN_, LC, LL], notes: [[`${RN} = C(Aᵀ) ⊕ N(A)：${r} + ${k} = ${n}`, "ok"], [`${RM} = C(A) ⊕ N(Aᵀ)：${r} + ${kl} = ${m}`, "ok"], ["行空間 C(A) 和零空間 N(A) 不是一對！", "warn"]] }));

      // ---- D：拆 x = x_r + x_n ----
      if (x) {
        const Lx = { head: "要拆的向量", lines: [`x = ${vec(x)}`] };
        const G = nullV.map((u) => nullV.map((v) => dotF(u, v))), rhs = nullV.map((v) => dotF(v, x));
        const c = k ? solve(G, rhs) : [];
        const xn = x.map((_, t) => nullV.reduce((s, v, j) => add(s, mul(c[j], v[t])), F(0)));
        const xr = x.map((xi, t) => sub(xi, xn[t]));
        [...xn, ...xr, ...c].forEach((v) => { if (S(v).length > 9) throw new Error("big"); });
        const base = { subs: d3n ? d3n.subs : [], title: `${RN} 裡：x = x_r + x_n` };
        const D = (vecs, segs) => (show3n ? Object.assign({}, base, { vecs, segs }) : null);
        const vx = { v: fl3(x), st: "default", label: "x" };
        rec.push(frame(`拆 x：要找 x_n ∈ N(A)、x_r ∈ C(Aᵀ) 使 x = x_r + x_n。做法：x_n 是 x 在 N(A) 上的<b>正交投影</b> x_n = Σ cⱼvⱼ，條件是剩下的 x_r = x − x_n 和每個 vⱼ 垂直。${k ? "" : "這裡 N(A) = {0}，x_n 只能是 0。"}`, LN.split,
          { mats: [], lists: [Lx, LN_], d3: D([vx], []) }));
        if (k) {
          const matG = { id: "G", title: "Gram 方程組 [vᵢ·vⱼ | vᵢ·x]", M: G.map((row, i) => row.concat([rhs[i]])), x: 50, y: 84, st: (i, j) => (j === k ? "compare" : "default") };
          rec.push(frame(`「x − Σ cⱼvⱼ 和每個 vᵢ 垂直」寫開就是 Σⱼ (vᵢ·vⱼ) cⱼ = vᵢ·x。左邊是 Gram 矩陣，右邊（藍）是 vᵢ·x。${k === 1 ? "只有一個基底向量，直接 c₁ = (v₁·x)/(v₁·v₁)。" : "基底不正交時交叉項不為 0，不能逐方向分開投影。"}`, LN.gram,
            { mats: [matG], lists: [Lx, LN_], d3: D([vx], []) }));
          rec.push(frame(`解出係數：${c.map((v, j) => `${nm("c", j)} = ${S(v)}`).join("，")}。`, LN.solve,
            { mats: [matG], lists: [Lx, LN_, { head: "係數", lines: c.map((v, j) => `${nm("c", j)} = ${S(v)}`) }], d3: D([vx], []) }));
        }
        const Lxn = { key: "active", head: "零空間分量", lines: [`x_n = ${vec(xn)}`] };
        const Lxr = { key: "visited", head: "列空間分量", lines: [`x_r = x − x_n = ${vec(xr)}`] };
        const vxn = { v: fl3(xn), st: "active", label: "x_n", side: 1 }, vxr = { v: fl3(xr), st: "visited", label: "x_r", side: -1 };
        rec.push(frame(`x_n = Σ cⱼvⱼ = <b>${vec(xn)}</b>，它在 N(A) 裡，所以 A x_n = 0。`, LN.xn, { lists: [Lx, LN_, Lxn], d3: D([vx, vxn], []) }));
        rec.push(frame(`x_r = x − x_n = <b>${vec(xr)}</b>。它和 N(A) 的每個基底垂直，所以落在 N(A)⊥ = C(Aᵀ)。${show3n ? "右圖：x 是 x_r 和 x_n 張成的長方形的對角線。" : ""}`, LN.xr,
          { lists: [Lx, LN_, Lxn, Lxr], d3: D([vx, vxn, vxr], [{ from: fl3(xr), to: fl3(x), st: "active" }, { from: fl3(xn), to: fl3(x), st: "visited" }]) }));
        const checks = nullV.map((v, j) => `x_r·${nm("v", j)} = ${S(dotF(xr, v))}`);
        const Ax = A.map((row) => dotF(row, x)), Axr = A.map((row) => dotF(row, xr));
        const nx = dotF(x, x), nr = dotF(xr, xr), nn = dotF(xn, xn);
        rec.push(frame(`驗證：x_r 和每個 vⱼ 的內積都是 0；A x_r = A x = ${vec(Ax)}（零空間分量被 A 送到 0）；畢氏定理 ‖x‖² = ‖x_r‖² + ‖x_n‖²：${S(nx)} = ${S(nr)} + ${S(nn)}。所以 x_r 是「所有滿足 Az = Ax 的 z」裡<b>長度最短</b>的那一個（最小範數解）。`, LN.xr,
          { lists: [Lx, Lxn, Lxr], notes: (checks.length ? [[checks.join("，"), "ok"]] : []).concat([[`A x_r = ${vec(Axr)} = A x`, "ok"], [`‖x‖² = ${S(nx)} = ${S(nr)} + ${S(nn)}`, "ok"]]),
            d3: D([vx, vxn, vxr], [{ from: fl3(xr), to: fl3(x), st: "active" }, { from: fl3(xn), to: fl3(x), st: "visited" }]) }));
      }
      player.resize(W0, Math.max(300, Math.ceil(maxH + 12)));
      return rec.frames;
    }

    const PRESETS = {
      "3×3 平面＋法線": ["1 0 -1; 2 1 0; 3 1 -1", "3 -1 1"],
      "3×4 例子": ["1 2 0 1; 2 4 1 4; 3 6 1 5", "1 1 1 1"],
      "2×3 列獨立": ["1 1 0; 0 1 1", "2 0 1"],
      "2×2 rank 1": ["1 2; 2 4", "3 1"],
      "1×3 一個平面": ["1 -2 1", "1 -2 7"],
      "可逆 3×3": ["2 1 1; 1 3 2; 1 0 0", "1 2 3"],
      "含分數": ["1/2 1 0; 1 2 1/3", "1 0 1"],
    };
    const inA = ui.input(player, { placeholder: "A，例如 1 0 -1; 2 1 0", value: PRESETS["3×3 平面＋法線"][0], width: 200 });
    const inX = ui.input(player, { placeholder: "x（可留空）", value: PRESETS["3×3 平面＋法線"][1], width: 110 });
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const fail = (el, msg) => {
      flash(el);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const A = parseMatrix(inA.value);
      if (typeof A === "string") return fail(inA, A);
      const x = parseVec(inX.value, A[0].length);
      if (typeof x === "string") return fail(inX, x);
      try { player.load(run(A, x), { autoplay: true }); }
      catch (e) { fail(inA, "計算過程出現太大的分數，畫面放不下，請換小一點的數字。"); }
    };
    ui.button(player, "分析", go);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { inA.value = PRESETS[key][0]; inX.value = PRESETS[key][1]; go(); }, "ghost"));
    [inA, inX].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = run(parseMatrix(PRESETS["3×3 平面＋法線"][0]), parseVec(PRESETS["3×3 平面＋法線"][1], 3));
    demo[0].caption = iconHTML("play") + " 按播放看示範：3×3、rank 2 的矩陣，列空間是 ℝ³ 中的平面、零空間是它的法線；最後把 x = (3, −1, 1) 拆成 x_r + x_n。也可以輸入自己的矩陣（最多 4×4，列用 ; 隔開，可用分數）和 x（可留空）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const B = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 46, h: h || 32, state: st || "default" });
  const P0 = (id, x, y) => ({ id, label: "", x, y, r: 0.5, state: "muted" });

  // 圖 1：四大子空間的正交配對與 x = x_r + x_n
  figure("osub-big-picture", () => {
    const nodes = [
      B("row", "C(Aᵀ)　dim r", 165, 104, "visited", 210, 56), B("nul", "N(A)　dim n − r", 165, 232, "active", 210, 56),
      B("col", "C(A)　dim r", 535, 104, "new", 210, 56), B("lnul", "N(Aᵀ)　dim m − r", 535, 232, "compare", 210, 56),
      { id: "z", label: "0", x: 470, y: 168, r: 13, state: "default" },
    ];
    return {
      width: 700, height: 330, nodes,
      edges: [{ from: "row", to: "col", state: "found", directed: true }, { from: "nul", to: "z", state: "active", directed: true, dashed: true }],
      labels: [
        { id: "t1", x: 165, y: 30, text: "ℝⁿ（A 有 n 行）", cls: "strong" },
        { id: "t2", x: 535, y: 30, text: "ℝᵐ（A 有 m 列）", cls: "strong" },
        { id: "p1", x: 165, y: 168, text: "⊥（互為正交補）", cls: "ok" },
        { id: "p2", x: 610, y: 168, text: "⊥（互為正交補）", cls: "ok" },
        { id: "a1", x: 350, y: 90, text: "A x_r = b", anchor: "middle" },
        { id: "a2", x: 350, y: 228, text: "A x_n = 0", anchor: "middle" },
        { id: "s1", x: 165, y: 306, text: "x = x_r + x_n，r + (n − r) = n", anchor: "middle" },
        { id: "s2", x: 535, y: 306, text: "b ∈ C(A) ⇔ b ⊥ N(Aᵀ)", anchor: "middle" },
      ],
    };
  });

  // 圖 2：ℝ³ 中的平面 W 與它的正交補（法線）
  figure("osub-plane-normal", () => {
    const g = draw3({
      box: [60, 40, 420, 300], tag: "pn", cam: "auto",
      subs: [{ basis: [[1, 0, -1], [0, 1, 2]], st: "visited", name: "W" }, { basis: [[1, -2, 1]], st: "active", name: "W⊥" }],
    });
    return {
      width: 700, height: 320, nodes: g.nodes, edges: g.edges,
      labels: g.labels.concat([
        { id: "r1", x: 450, y: 70, text: "W = span{(1, 0, −1), (0, 1, 2)}", anchor: "start" },
        { id: "r2", x: 450, y: 100, text: "W⊥ = span{(1, −2, 1)}", anchor: "start" },
        { id: "r3", x: 450, y: 140, text: "dim W + dim W⊥ = 2 + 1 = 3", cls: "ok", anchor: "start" },
        { id: "r4", x: 450, y: 170, text: "W ∩ W⊥ = {0}", cls: "ok", anchor: "start" },
        { id: "r5", x: 450, y: 200, text: "(W⊥)⊥ = 和法線垂直的全部向量 = W", cls: "ok", anchor: "start" },
        { id: "r6", x: 450, y: 240, text: "求法：W 的基底當列，", anchor: "start" },
        { id: "r7", x: 450, y: 264, text: "W⊥ = 這個矩陣的零空間", anchor: "start" },
      ]),
    };
  });

  // 圖 3：三個陷阱：正交但不互補、正交補是整個平面、垂直的牆不正交
  figure("osub-traps", () => {
    const e1 = [1, 0, 0], e2 = [0, 1, 0], e3 = [0, 0, 1];
    const pa = draw3({ box: [30, 70, 220, 240], tag: "a", noAxes: true, subs: [{ basis: [e1], st: "visited", name: "x₁ 軸" }, { basis: [e2], st: "active", name: "x₂ 軸" }] });
    const pb = draw3({ box: [270, 70, 450, 240], tag: "b", noAxes: true, subs: [{ basis: [e2, e3], st: "active", name: "x₂x₃ 平面", lab: "left" }, { basis: [e1], st: "visited", name: "x₁ 軸" }] });
    const pc = draw3({ box: [520, 70, 690, 240], tag: "c", noAxes: true, subs: [{ basis: [e1, e2], st: "visited", name: "x₁x₂", lab: "left" }, { basis: [e1, e3], st: "removed", name: "x₁x₃" }] });
    const all = [pa, pb, pc];
    return {
      width: 720, height: 320,
      nodes: [].concat(...all.map((g) => g.nodes)), edges: [].concat(...all.map((g) => g.edges)),
      labels: [].concat(...all.map((g) => g.labels)).concat([
        { id: "ha", x: 125, y: 18, text: "(a) 正交但不互補", cls: "strong" },
        { id: "hb", x: 360, y: 18, text: "(b) 真正的正交補", cls: "strong" },
        { id: "hc", x: 595, y: 18, text: "(c) 垂直的牆不正交", cls: "strong" },
        { id: "a1", x: 125, y: 270, text: "e₁·e₂ = 0，但 1 + 1 = 2 < 3", anchor: "middle" },
        { id: "a2", x: 125, y: 294, text: "x₃ 軸也垂直於 x₁ 軸", cls: "warn", anchor: "middle" },
        { id: "b1", x: 360, y: 270, text: "x₁ 軸⊥ = 所有 (0, b, c)", anchor: "middle" },
        { id: "b2", x: 360, y: 294, text: "1 + 2 = 3", cls: "ok", anchor: "middle" },
        { id: "c1", x: 595, y: 270, text: "交線 x₁ 軸上 e₁·e₁ = 1 ≠ 0", anchor: "middle" },
        { id: "c2", x: 595, y: 294, text: "2 + 2 = 4 > 3，不可能正交", cls: "warn", anchor: "middle" },
      ]),
    };
  });

  // 圖 4：Fredholm：b 在 C(A) 平面上 ⇔ b ⊥ y
  figure("osub-fredholm", () => {
    const g = draw3({
      box: [60, 40, 420, 300], tag: "fr", cam: "auto",
      subs: [{ basis: [[1, 0, 1], [0, 1, 1]], st: "new", name: "C(A)" }, { basis: [[-1, -1, 1]], st: "compare", name: "N(Aᵀ)" }],
      vecs: [{ v: [2, 1, 3], st: "found", label: "b₁", side: -1 }, { v: [2, 1, 0], st: "removed", label: "b₂", side: 1 }],
      segs: [{ from: [2, 1, 0], to: [1, 0, 1], st: "removed" }],
    });
    return {
      width: 700, height: 320, nodes: g.nodes, edges: g.edges,
      labels: g.labels.concat([
        { id: "r1", x: 440, y: 64, text: "A = [1 0 −1; 2 1 0; 3 1 −1]", anchor: "start" },
        { id: "r2", x: 440, y: 92, text: "N(Aᵀ) = span{y}，y = (−1, −1, 1)", anchor: "start" },
        { id: "r3", x: 440, y: 132, text: "b₁ = (2, 1, 3)：y·b₁ = 0", cls: "ok", anchor: "start" },
        { id: "r4", x: 440, y: 156, text: "→ b₁ ∈ C(A)，Ax = b₁ 有解", anchor: "start" },
        { id: "r5", x: 440, y: 196, text: "b₂ = (2, 1, 0)：y·b₂ = −3 ≠ 0", cls: "warn", anchor: "start" },
        { id: "r6", x: 440, y: 220, text: "→ b₂ ∉ C(A)，無解", anchor: "start" },
        { id: "r7", x: 440, y: 260, text: "有解條件：b₃ = b₁ + b₂", cls: "strong", anchor: "start" },
      ]),
    };
  });
})();
