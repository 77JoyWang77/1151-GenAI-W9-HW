/* =====================================================================
   Linear Independence（線性獨立）主題的視覺化
   - li-checker : 輸入 2～4 個 ℝⁿ 向量（可用分數，精確計算），把它們排成「行」解 Ac = 0：
                  逐步列化簡、數 pivot；相依時取自由變數 = 1 解出非零的 c，寫出關係式；
                  ℝ²、ℝ³ 時畫出向量與 span（直線／平面）。
                  向量裡有參數 k 時（2 個 ℝ² 或 3 個 ℝ³ 向量）改用行列式：餘因子展開算 det A(k)，
                  用有理根定理解 det = 0，把每個根代回去寫出相依關係。
   - 靜態圖：li-geometry、li-subset-superset、li-criteria、li-wronskian
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/gen_code.py 從 code/linear-algebra/linear-independence.c 原封不動取出
  const CODE_A = /*CODE-A-BEGIN*/[
      "/* A = [v1 ... vk]（向量當成行，n×k），化成 RREF；回傳 rank，pivotCol[] 記下 pivot 所在的行 */",
      "int rref(int n, int k, Frac a[][MAXK], int pivotCol[]) {",
      "  int r = 0;",
      "  for (int c = 0; c < k && r < n; c++) {",
      "    int p = r;",
      "    while (p < n && isZero(a[p][c])) p++;      /* 這一行往下找非零 */",
      "    if (p == n) continue;                      /* 找不到：c_(c+1) 是自由變數 */",
      "    if (p != r) swapRows(a, k, r, p);          /* 列交換：把 pivot 換到第 r 列 */",
      "    Frac piv = a[r][c];",
      "    for (int j = 0; j < k; j++) a[r][j] = fdiv(a[r][j], piv);   /* pivot 變成 1 */",
      "    for (int i = 0; i < n; i++)                /* 同一行其他列都消成 0 */",
      "      if (i != r && !isZero(a[i][c])) {",
      "        Frac f = a[i][c];",
      "        for (int j = 0; j < k; j++) a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));",
      "      }",
      "    pivotCol[r++] = c;                         /* c_(c+1) 是 pivot 變數 */",
      "  }",
      "  return r;",
      "}",
      "",
      "/* 解 Ac = 0：獨立回傳 0；相依回傳 1，並在 c[] 放一組非零解（第一個自由變數設 1） */",
      "int findRelation(int n, int k, Frac V[][MAXK], Frac c[]) {",
      "  Frac a[MAXN][MAXK];",
      "  int pc[MAXK], isPivot[MAXK] = {0};",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < k; j++) a[i][j] = V[i][j];",
      "  int r = rref(n, k, a, pc);",
      "  if (r == k) return 0;                        /* 每一行都有 pivot：只有 c = 0，線性獨立 */",
      "  for (int t = 0; t < r; t++) isPivot[pc[t]] = 1;",
      "  int f = 0;",
      "  while (isPivot[f]) f++;                      /* 第一個自由變數 */",
      "  for (int j = 0; j < k; j++) c[j] = mk(0, 1); /* 其他自由變數設 0 */",
      "  c[f] = mk(1, 1);                             /* 自由變數 c_f = 1 */",
      "  for (int t = 0; t < r; t++) c[pc[t]] = fneg(a[t][f]);   /* 第 t 列：c_p + a[t][f]·c_f = 0 */",
      "  return 1;",
      "}"
  ]/*CODE-A-END*/;
  const CODE_B = /*CODE-B-BEGIN*/[
      "/* det A(k)：n = 2 直接 ad − bc；n = 3 沿第一列餘因子展開，正負號 + − + */",
      "Poly detPoly(int n, Poly M[][3]) {",
      "  if (n == 2) return psub(pmul(M[0][0], M[1][1]), pmul(M[0][1], M[1][0]));",
      "  Poly det = pzero();",
      "  for (int j = 0; j < 3; j++) {",
      "    int c1 = j == 0 ? 1 : 0, c2 = j == 2 ? 1 : 2;           /* 刪掉第 1 列、第 j 行後剩下的兩行 */",
      "    Poly minor = psub(pmul(M[1][c1], M[2][c2]), pmul(M[1][c2], M[2][c1]));",
      "    Poly term = pmul(M[0][j], minor);",
      "    det = (j % 2 == 0) ? padd(det, term) : psub(det, term);  /* 餘因子正負號 (−1)^(1+j) */",
      "  }",
      "  return det;",
      "}",
      "",
      "/* 有理根定理：先把係數通分成整數，根 = ±(常數項因數)/(領導係數因數)；回傳根的個數 */",
      "int rationalRoots(Poly p, Frac roots[], int mult[]) {",
      "  int d = pdeg(p), cnt = 0;",
      "  if (d <= 0) return 0;                        /* 常數：det ≡ 0（永遠相依）或 ≠ 0（永遠獨立） */",
      "  while (pdeg(p) > 0 && isZero(p.c[0])) {      /* k = 0 是根：先除掉 k */",
      "    for (int i = 0; i + 1 < MAXD; i++) p.c[i] = p.c[i + 1];",
      "    p.c[MAXD - 1] = mk(0, 1);",
      "    if (cnt == 0 || !isZero(roots[cnt - 1])) { roots[cnt] = mk(0, 1); mult[cnt++] = 0; }",
      "    mult[cnt - 1]++;",
      "  }",
      "  d = pdeg(p);",
      "  long long L = 1;",
      "  for (int i = 0; i <= d; i++) L = L / gcdll(L, p.c[i].d) * p.c[i].d;   /* 分母的最小公倍數 */",
      "  long long a0 = llabs(p.c[0].n * (L / p.c[0].d)), ad = llabs(p.c[d].n * (L / p.c[d].d));",
      "  for (long long q = 1; q <= ad; q++) {",
      "    if (ad % q) continue;",
      "    for (long long s = 1; s <= a0; s++) {",
      "      if (a0 % s) continue;",
      "      for (int sg = 1; sg >= -1; sg -= 2) {",
      "        Frac x = mk(sg * s, q);",
      "        int dup = 0;",
      "        for (int t = 0; t < cnt; t++) if (roots[t].n == x.n && roots[t].d == x.d) dup = 1;",
      "        if (dup || !isZero(peval(p, x))) continue;",
      "        int m = 0;",
      "        while (pdeg(p) > 0 && isZero(peval(p, x))) {           /* 綜合除法除掉 (k − x)，數重根 */",
      "          Poly qt = pzero();",
      "          Frac carry = mk(0, 1);",
      "          for (int i = pdeg(p); i >= 1; i--) { carry = fadd(p.c[i], fmul(carry, x)); qt.c[i - 1] = carry; }",
      "          p = qt;",
      "          m++;",
      "        }",
      "        roots[cnt] = x;",
      "        mult[cnt++] = m;",
      "      }",
      "    }",
      "  }",
      "  return cnt;",
      "}"
  ]/*CODE-B-END*/;
  const lnA = (s) => CODE_A.findIndex((l) => l.includes(s)) + 1;
  const lnB = (s) => CODE_B.findIndex((l) => l.includes(s)) + 1;
  const LA = {
    start: lnA("int rref(int n, int k"),
    col: [lnA("for (int c = 0; c < k && r < n; c++) {"), lnA("int p = r;"), lnA("while (p < n && isZero(a[p][c])) p++;")],
    none: [lnA("while (p < n && isZero(a[p][c])) p++;"), lnA("if (p == n) continue;")],
    swap: lnA("if (p != r) swapRows(a, k, r, p);"),
    scale: [lnA("Frac piv = a[r][c];"), lnA("a[r][j] = fdiv(a[r][j], piv);")],
    elim: [lnA("同一行其他列都消成 0"), lnA("if (i != r && !isZero(a[i][c])) {"), lnA("Frac f = a[i][c];"), lnA("a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));")],
    keep: lnA("pivotCol[r++] = c;"),
    rank: lnA("int r = rref(n, k, a, pc);"),
    indep: lnA("if (r == k) return 0;"),
    free: [lnA("while (isPivot[f]) f++;"), lnA("其他自由變數設 0"), lnA("c[f] = mk(1, 1);")],
    back: lnA("c[pc[t]] = fneg(a[t][f]);"),
    ret: lnA("return 1;"),
  };
  const LB = {
    start: lnB("Poly detPoly(int n, Poly M[][3]) {"),
    two: lnB("if (n == 2) return psub"),
    term: [lnB("for (int j = 0; j < 3; j++) {"), lnB("int c1 = j == 0"), lnB("Poly minor ="), lnB("Poly term ="), lnB("det = (j % 2 == 0)")],
    sum: lnB("return det;"),
    roots: [lnB("int rationalRoots(Poly p"), lnB("for (int i = 0; i <= d; i++) L = L"), lnB("long long a0 =")],
    konst: lnB("if (d <= 0) return 0;"),
    zero: lnB("k = 0 是根"),
    found: [lnB("Frac x = mk(sg * s, q);"), lnB("while (pdeg(p) > 0 && isZero(peval(p, x)))"), lnB("roots[cnt] = x;")],
    ret: lnB("return cnt;"),
  };

  // ---------- 分數（精確計算）----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const F = (n, d = 1) => {
    if (d < 0) { n = -n; d = -d; }
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || Math.abs(n) > 1e12 || d > 1e12) throw new Error("big");
    const g = gcd(n, d); return { n: n / g, d: d / g };
  };
  const ZERO = F(0), ONE = F(1);
  const add = (x, y) => F(x.n * y.d + y.n * x.d, x.d * y.d);
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const neg = (x) => F(-x.n, x.d);
  const isZ = (x) => x.n === 0;
  const isOne = (x) => x.n === 1 && x.d === 1;
  const val = (x) => x.n / x.d;
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const coef = (x) => (isOne(x) ? "" : x.d === 1 ? S(x) : `(${S(x)})`);
  const vec = (v) => "(" + v.map(S).join(", ") + ")";
  // 線性組合字串：terms = [[係數, 名稱]]，係數 0 的略過
  const combo = (terms) => {
    const t = terms.filter(([x]) => !isZ(x));
    if (!t.length) return "0";
    return t.map(([x, nm], q) => (q === 0 ? (x.n < 0 ? "−" : "") : (x.n < 0 ? " − " : " + ")) + coef(F(Math.abs(x.n), x.d)) + nm).join("");
  };

  // ---------- k 的多項式：p[i] 是 k^i 的係數 ----------
  const MAXD = 7;
  const SUPS = ["", "", "²", "³", "⁴", "⁵", "⁶"];
  const pz = () => Array.from({ length: MAXD }, () => ZERO);
  const padd = (x, y) => x.map((c, i) => add(c, y[i]));
  const psub = (x, y) => x.map((c, i) => sub(c, y[i]));
  const pmul = (x, y) => {
    const z = pz();
    for (let i = 0; i < MAXD; i++) for (let j = 0; i + j < MAXD; j++) if (!isZ(x[i]) && !isZ(y[j])) z[i + j] = add(z[i + j], mul(x[i], y[j]));
    return z;
  };
  const pdeg = (p) => { let d = MAXD - 1; while (d >= 0 && isZ(p[d])) d--; return d; };
  const peval = (p, x) => { let s = ZERO; for (let i = MAXD - 1; i >= 0; i--) s = add(mul(s, x), p[i]); return s; };
  // 多項式字串，例如 −k³ + 3k − 2
  const pstr = (p) => {
    const d = pdeg(p);
    if (d < 0) return "0";
    let out = "";
    for (let i = d; i >= 0; i--) {
      const c = p[i];
      if (isZ(c)) continue;
      const a = F(Math.abs(c.n), c.d), mono = i === 0 ? "" : "k" + SUPS[i];
      const body = i === 0 ? S(a) : (isOne(a) ? "" : (a.d === 1 ? S(a) : `(${S(a)})`)) + mono;
      out += out === "" ? (c.n < 0 ? "−" : "") + body : (c.n < 0 ? " − " : " + ") + body;
    }
    return out;
  };
  const pstrTight = (p) => pstr(p).replace(/ /g, "");
  const hasK = (p) => pdeg(p) > 0;

  // 有理根定理：回傳 { roots: [[根, 重數]], rest: 除掉有理根後剩下的多項式 }
  function rationalRoots(p) {
    let q = p.slice();
    const roots = [];
    const divOut = (x) => {           // 綜合除法除掉 (k − x)
      const d = pdeg(q), out = pz();
      let carry = ZERO;
      for (let i = d; i >= 1; i--) { carry = add(q[i], mul(carry, x)); out[i - 1] = carry; }
      q = out;
    };
    let m0 = 0;
    while (pdeg(q) > 0 && isZ(q[0])) { divOut(ZERO); m0++; }
    if (m0) roots.push([ZERO, m0]);
    const d = pdeg(q);
    if (d > 0) {
      let L = 1;
      for (let i = 0; i <= d; i++) L = L / gcd(L, q[i].d) * q[i].d;
      const a0 = Math.abs(q[0].n * (L / q[0].d)), ad = Math.abs(q[d].n * (L / q[d].d));
      const cands = [];
      for (let b = 1; b <= ad; b++) if (ad % b === 0) for (let a = 1; a <= a0; a++) if (a0 % a === 0) cands.push(F(a, b), F(-a, b));
      for (const x of cands) {
        if (roots.some(([r]) => r.n === x.n && r.d === x.d) || pdeg(q) <= 0) continue;
        let m = 0;
        while (pdeg(q) > 0 && isZ(peval(q, x))) { divOut(x); m++; }
        if (m) roots.push([x, m]);
      }
    }
    return { roots, rest: q };
  }

  // ---------- 解析輸入 ----------
  function parseEntry(tok) {
    const t = tok.replace(/−/g, "-").replace(/²/g, "^2").replace(/\*/g, "");
    const terms = t.match(/[+-]?[^+-]+/g);
    if (!terms || terms.join("") !== t) return null;
    let p = pz();
    for (const term of terms) {
      const m = /^([+-])?(\d+(?:\/\d+)?)?(k(?:\^([12]))?)?$/.exec(term);
      if (!m || (!m[2] && !m[3])) return null;
      let c = ONE;
      if (m[2]) {
        const [a, b] = m[2].split("/").map(Number);
        if (b === 0) return "分母不能是 0。";
        if (a > 99 || (b || 1) > 99) return "數字請在 −99～99 之間（分母 ≤ 99），畫面才放得下。";
        c = F(a, b || 1);
      }
      if (m[1] === "-") c = neg(c);
      const deg = m[3] ? (m[4] ? +m[4] : 1) : 0;
      p[deg] = add(p[deg], c);
    }
    return p;
  }

  function parse(text) {
    const parts = text.trim().replace(/\)\s*,?\s*\(/g, ";").split(/\s*[;\n]\s*/).filter(Boolean);
    if (parts.length < 2 || parts.length > 4) return "請輸入 2～4 個向量，向量之間用分號 ; 隔開。";
    const V = [];
    for (const p of parts) {
      const toks = p.replace(/[()]/g, " ").split(/[\s,]+/).filter(Boolean), v = [];
      for (const t of toks) {
        const e = parseEntry(t);
        if (typeof e === "string") return e;
        if (!e) return `「${esc(t)}」看不懂。可以用整數、分數（1/2），或含 k 的式子（k、2k、k+1、1-k、k^2）。`;
        if (pstrTight(e).length > 6) return `「${esc(t)}」太長，格子放不下，請用 6 個字元以內的式子。`;
        v.push(e);
      }
      V.push(v);
    }
    const n = V[0].length;
    if (n < 1 || n > 5) return "每個向量要有 1～5 個分量（最多 ℝ⁵）。";
    if (V.some((v) => v.length !== n)) return "每個向量的分量個數要一樣（都在同一個 ℝⁿ 裡）。";
    const param = V.some((v) => v.some(hasK));
    if (param && !((n === 2 && V.length === 2) || (n === 3 && V.length === 3)))
      return "含參數 k 時請輸入 2 個 ℝ² 或 3 個 ℝ³ 向量（方陣才能用行列式判斷）。非方陣的參數題要分情況化簡，可以先代入某個 k 值用一般模式看。";
    return { V, n, k: V.length, param };
  }

  const SUP = ["⁰", "¹", "²", "³", "⁴", "⁵"];
  const Rn = (n) => "ℝ" + SUP[n];

  register("li-checker", function (root) {
    const W = 760;
    const player = new Player(root, {
      title: "Linear Independence Checker 線性獨立判斷器",
      width: W, height: 420, code: CODE_A, wide: true,
      legend: [["compare", "正在處理"], ["active", "pivot／展開的元素"], ["new", "剛改變的列"], ["found", "pivot 行／獨立"], ["removed", "自由變數／相依"], ["visited", "span"], ["muted", "零列"]],
    });

    // 矩陣格子
    const CW = 62, CH = 30, GX = 68, GY = 38, XL = 92, Y0 = 104;
    const cx = (j) => XL + j * GX, cy = (i) => Y0 + i * GY;
    // 幾何面板
    const GX0 = 448, GX1 = 742, GY0 = 46, GY1 = 290;
    let frameH = 0;

    // ---------- 幾何：2D / 3D（斜投影）----------
    function project(v) {             // v 是浮點數陣列，回傳「未縮放」的螢幕方向
      if (v.length === 2) return [v[0], -v[1]];
      return [v[1] - 0.5 * v[0], -v[2] + 0.6 * v[0]];
    }
    // vs：浮點向量；opt.st[j]：向量狀態；opt.span：{ kind: "line"|"plane"|"all"|"zero", dirs }
    function geometry(vs, names, opt) {
      const n = vs[0].length, nodes = [], edges = [], labels = [];
      const M = Math.max(1e-9, ...vs.map((v) => Math.hypot(...v)));
      const axes = n === 2 ? [[1, 0], [0, 1]] : [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const AX = 1.2 * M;
      const pts = [[0, 0]];
      axes.forEach((a) => { pts.push(project(a.map((x) => x * AX)), project(a.map((x) => -x * AX))); });
      vs.forEach((v) => pts.push(project(v)));
      // span 的形狀（全部算進縮放，讓整段動畫不會跳）
      const sp = opt.spanInfo;
      let spanPts = [];
      if (sp && sp.kind === "line") {
        const d = sp.dirs[0], L = 1.25 * M / Math.hypot(...d);
        spanPts = [d.map((x) => x * L), d.map((x) => -x * L)];
      } else if (sp && sp.kind === "plane" && n === 3) {
        const a = sp.dirs[0], b0 = sp.dirs[1];
        const na = Math.hypot(...a), A = a.map((x) => x / na);
        const dot = b0.reduce((s, x, i) => s + x * A[i], 0);
        const bb = b0.map((x, i) => x - dot * A[i]), nb = Math.hypot(...bb), B = bb.map((x) => x / nb);
        const L = 0.8 * M;
        spanPts = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, t]) => A.map((x, i) => (s * x + t * B[i]) * L));
      }
      spanPts.forEach((p) => pts.push(project(p)));
      const maxX = Math.max(...pts.map((p) => Math.abs(p[0]))), maxY = Math.max(...pts.map((p) => Math.abs(p[1])));
      const sc = Math.min((GX1 - GX0) / 2 / Math.max(maxX, 1e-9), (GY1 - GY0) / 2 / Math.max(maxY, 1e-9)) * 0.86;
      const ox = (GX0 + GX1) / 2, oy = (GY0 + GY1) / 2 + 6;
      const scr = (v) => { const p = project(v); return [ox + p[0] * sc, oy + p[1] * sc]; };
      const P = (id, xy, st) => ({ id, label: "", x: xy[0], y: xy[1], r: 0.5, state: st || "muted" });
      nodes.push(P("gO", [ox, oy]));
      const axName = n === 2 ? ["x", "y"] : ["x", "y", "z"];
      axes.forEach((a, q) => {
        const p1 = scr(a.map((x) => x * AX)), p2 = scr(a.map((x) => -x * AX));
        nodes.push(P("gA" + q, p1), P("gB" + q, p2));
        edges.push({ from: "gB" + q, to: "gA" + q, state: "muted", dashed: true });
        labels.push({ id: "gAx" + q, x: p1[0] + (q === 0 && n === 3 ? -8 : 10), y: p1[1] + (q === 0 && n === 3 ? 10 : q === 1 && n === 2 ? 0 : -2), text: axName[q], anchor: "middle" });
      });
      labels.push({ id: "gT", x: (GX0 + GX1) / 2, y: 24, text: `幾何：${Rn(n)} 中的向量${sp && opt.showSpan ? "與 span" : ""}`, cls: "strong" });
      if (opt.showSpan && sp) {
        if (sp.kind === "line") {
          nodes.push(P("gS0", scr(spanPts[0])), P("gS1", scr(spanPts[1])));
          edges.push({ from: "gS1", to: "gS0", state: "visited", dashed: false });
        } else if (sp.kind === "plane" && n === 3) {
          spanPts.forEach((p, q) => nodes.push(P("gP" + q, scr(p))));
          for (let q = 0; q < 4; q++) edges.push({ from: "gP" + q, to: "gP" + ((q + 1) % 4), state: "visited", dashed: true });
        }
        const txt = { line: "span = 通過原點的直線（1 維）", plane: "span = 通過原點的平面（2 維）", all: `span = 整個 ${Rn(n)}`, zero: "span = {0}" }[sp.kind];
        labels.push({ id: "gSp", x: (GX0 + GX1) / 2, y: GY1 + 22, text: txt, cls: "ok" });
      }
      const seenTip = {};                // 同一個端點的向量合併成一個標籤（例如 v1 = v2）
      vs.forEach((v, j) => {
        const tip = scr(v), st = (opt.st && opt.st[j]) || "compare";
        const zero = v.every((x) => Math.abs(x) < 1e-12);
        nodes.push(P("gV" + j, tip, "default"));
        if (!zero) edges.push({ from: "gO", to: "gV" + j, state: st, directed: true });
        const key = zero ? "zero" : tip.map((x) => x.toFixed(1)).join(",");
        if (seenTip[key]) { seenTip[key].text = seenTip[key].text.replace(" = 0", "") + " = " + names[j] + (zero ? " = 0" : ""); seenTip[key].cls = ""; return; }
        const dx = tip[0] - ox, dy = tip[1] - oy, len = Math.hypot(dx, dy) || 1;
        // 標籤放在端點外側、再往垂直方向偏一點，共線的向量標籤才不會壓在線上
        const px = -dy / len, py = dx / len, sgn = py > 0 ? -1 : 1;
        const offX = (dx / len) * 8 + sgn * px * 16, offY = (dy / len) * 8 + sgn * py * 16;
        const lx = zero ? ox + 14 : tip[0] + offX, ly = zero ? oy + 16 : tip[1] + offY;
        const lab = { id: "gL" + j, x: lx, y: ly, text: zero ? names[j] + " = 0" : names[j], cls: st === "removed" ? "warn" : st === "found" ? "ok" : "", anchor: zero ? "start" : offX < -5 ? "end" : offX > 5 ? "start" : "middle" };
        seenTip[key] = lab;
        labels.push(lab);
      });
      return { nodes, edges, labels };
    }

    // ---------- 一般模式：解 Ac = 0 ----------
    function runNumeric(V, n, k) {
      player.setCode(CODE_A);
      const names = V.map((_, j) => "v" + (j + 1));
      const tag = Math.random().toString(36).slice(2, 6);
      let rows = Array.from({ length: n }, (_, i) => ({ id: "r" + i + "_" + tag, v: V.map((v) => v[i]) }));
      const geo = n === 2 || n === 3;
      const vf = V.map((v) => v.map(val));
      // 先算出最後的 rank 與 pivot，決定 span 的形狀（縮放才不會跳）
      const pre = (() => {
        const a = rows.map((r) => r.v.slice()), pc = [];
        let r = 0;
        for (let c = 0; c < k && r < n; c++) {
          let p = r; while (p < n && isZ(a[p][c])) p++;
          if (p === n) continue;
          [a[p], a[r]] = [a[r], a[p]];
          const piv = a[r][c]; a[r] = a[r].map((x) => div(x, piv));
          for (let i = 0; i < n; i++) if (i !== r && !isZ(a[i][c])) { const f = a[i][c]; a[i] = a[i].map((x, j) => sub(x, mul(f, a[r][j]))); }
          pc.push(c); r++;
        }
        return { rank: r, pc };
      })();
      const spanInfo = geo ? (pre.rank === 0 ? { kind: "zero" } : pre.rank === n ? { kind: "all" } : pre.rank === 1 ? { kind: "line", dirs: [vf[pre.pc[0]]] } : { kind: "plane", dirs: [vf[pre.pc[0]], vf[pre.pc[1]]] }) : null;

      const vecLines = V.map((v, j) => `${names[j]} = ${vec(v)}`);
      function frame(caption, line, opt = {}) {
        const nodes = [], edges = [], labels = [], Rs = opt.R || {}, rs = opt.rowsR || {}, hs = opt.head || {};
        rows.forEach((row, i) => {
          row.v.forEach((x, j) => nodes.push({ id: row.id + "c" + j, label: S(x), shape: "box", x: cx(j), y: cy(i), w: CW, h: CH, state: Rs[i + "," + j] || rs[i] || "default" }));
          labels.push({ id: "rl" + i, x: XL - 56, y: cy(i), text: "R" + (i + 1), cls: "strong" });
        });
        names.forEach((nm, j) => {
          labels.push({ id: "h" + j, x: cx(j), y: Y0 - 30, text: nm, cls: "title" });
          if (hs[j]) labels.push({ id: "hs" + j, x: cx(j), y: Y0 - 50, text: hs[j], cls: hs[j] === "自由" ? "warn" : "ok" });
        });
        labels.push({ id: "t1", x: XL - CW / 2, y: 24, text: `A = [${names.join(" ")}]（${n}×${k}），解 Ac = 0`, cls: "strong", anchor: "start" });
        let bottom = cy(n - 1) + CH / 2;
        if (geo) {
          const g = geometry(vf, names, { st: opt.st, spanInfo, showSpan: opt.showSpan });
          nodes.push(...g.nodes); edges.push(...g.edges); labels.push(...g.labels);
          bottom = Math.max(bottom, GY1 + (opt.showSpan ? 30 : 0));
        } else {
          labels.push({ id: "gT", x: GX0, y: 24, text: "原本的向量", cls: "strong", anchor: "start" });
          vecLines.forEach((t, j) => labels.push({ id: "vl" + j, x: GX0, y: 56 + j * 26, text: t, cls: opt.st && opt.st[j] === "removed" ? "warn" : "", anchor: "start" }));
          bottom = Math.max(bottom, 56 + k * 26);
        }
        let y = bottom + 30;
        if (opt.op) { labels.push({ id: "op", x: XL - CW / 2, y, text: opt.op, cls: "strong", anchor: "start" }); y += 28; }
        (opt.lines || []).forEach((t, q) => labels.push({ id: "ln" + q, x: XL - CW / 2, y: y + q * 25, text: t[0], cls: t[1] || "", anchor: "start" }));
        y += (opt.lines || []).length * 25;
        frameH = Math.max(frameH, y);
        return { nodes, edges, labels, caption, line };
      }

      frameH = 0;
      const r = new Recorder(), done = {}, head = {};
      const keep = () => Object.assign({}, done);
      const hints = [];
      if (V.some((v) => v.every(isZ))) hints.push("其中有零向量，一定相依（零向量的係數可以隨便取）");
      if (k > n) hints.push(`${k} 個向量在 ${Rn(n)} 裡，個數 > 維度 ${n}，一定相依`);
      r.push(frame(`判斷 ${names.join(", ")} 是否線性獨立 ⇔ 問 <b>c<sub>1</sub>v<sub>1</sub> + ⋯ + c<sub>${k}</sub>v<sub>${k}</sub> = 0</b> 是否只有 c = 0。把向量當成<b>行</b>排成 A，這個式子就是 <b>Ac = 0</b>。化成 RREF 後：每一行都有 pivot ⇔ 沒有自由變數 ⇔ 只有零解 ⇔ 獨立。${hints.length ? "（一眼可知：" + hints.join("；") + "。下面照樣化簡，順便找出關係式。）" : ""}`,
        LA.start, { lines: hints.map((t) => [t, "warn"]) }));

      let rr = 0, c = 0;
      const pivotCol = [];
      for (; c < k && rr < n; c++) {
        const colSt = keep(); for (let i = rr; i < n; i++) colSt[i + "," + c] = "compare";
        let p = rr; while (p < n && isZ(rows[p].v[c])) p++;
        if (p === n) {
          head[c] = "自由";
          r.push(frame(`看第 ${c + 1} 行（${names[c]}）：R${rr + 1} 以下全是 0，<b>沒有 pivot</b>，c${c + 1} 是<b>自由變數</b>。只要有一個自由變數，Ac = 0 就有非零解，<b>已經可以確定相依</b>。`,
            LA.none, { R: colSt, head: Object.assign({}, head) }));
          continue;
        }
        r.push(frame(`看第 ${c + 1} 行（${names[c]}）：從 R${rr + 1} 往下找第一個不是 0 的數，R${p + 1} 是 <b>${S(rows[p].v[c])}</b>，這一行有 pivot。`, LA.col,
          { R: Object.assign(colSt, { [p + "," + c]: "active" }), head: Object.assign({}, head) }));
        if (p !== rr) {
          [rows[p], rows[rr]] = [rows[rr], rows[p]];
          r.push(frame(`pivot 要放在第 ${rr + 1} 列，<b>交換</b> R${rr + 1} 和 R${p + 1}。列運算不改變 Ac = 0 的解，所以化簡後找到的 c 對原向量一樣成立。`, LA.swap,
            { op: `R${rr + 1} ↔ R${p + 1}`, R: Object.assign(keep(), { [rr + "," + c]: "active" }), rowsR: { [rr]: "new", [p]: "new" }, head: Object.assign({}, head) }));
        }
        const piv = rows[rr].v[c];
        if (!isOne(piv)) {
          rows[rr].v = rows[rr].v.map((x) => div(x, piv));
          r.push(frame(`R${rr + 1} 整列除以 ${S(piv)}，讓 pivot <b>變成 1</b>。`, LA.scale,
            { op: `R${rr + 1} ← (${S(div(ONE, piv))}) R${rr + 1}`, R: Object.assign(keep(), { [rr + "," + c]: "active" }), rowsR: { [rr]: "new" }, head: Object.assign({}, head) }));
        }
        const ops = [], changed = {};
        for (let i = 0; i < n; i++) {
          if (i === rr || isZ(rows[i].v[c])) continue;
          const f = rows[i].v[c];
          rows[i].v = rows[i].v.map((x, j) => sub(x, mul(f, rows[rr].v[j])));
          ops.push(f.n > 0 ? `R${i + 1} − ${coef(f)}R${rr + 1}` : `R${i + 1} + ${coef(neg(f))}R${rr + 1}`);
          changed[i] = "new";
        }
        done[rr + "," + c] = "found"; pivotCol.push(c); head[c] = "pivot";
        r.push(frame(`${ops.length ? `把第 ${c + 1} 行其他 ${ops.length} 個位置消成 0。` : "這一行其他位置本來就是 0。"}c${c + 1} 是 <b>pivot 變數</b>（由後面的自由變數決定）。目前 pivot 數 = ${rr + 1}。`,
          ops.length ? LA.elim.concat([LA.keep]) : LA.keep, { op: ops.length ? ops.join("、") : "", R: keep(), rowsR: changed, head: Object.assign({}, head) }));
        rr++;
      }
      for (const row of rows) for (const x of row.v) if (S(x).length > 6) throw new Error("big");
      for (let j = c; j < k; j++) head[j] = "自由";
      if (c < k) {
        r.push(frame(`已經有 ${n} 個 pivot（每一列都用完了），剩下的第 ${c + 1}${c + 1 < k ? "～" + k : ""} 行不可能再有 pivot，對應的 c 都是<b>自由變數</b>。`,
          LA.col[0], { R: keep(), head: Object.assign({}, head) }));
      }
      const rank = rr, zeroRows = {};
      for (let i = rank; i < n; i++) zeroRows[i] = "muted";
      const pivSet = new Set(pivotCol);
      if (rank === k) {
        const st = V.map(() => "found");
        r.push(frame(`pivot 數 = ${rank} = 向量個數 ${k}，<b>沒有自由變數</b>，Ac = 0 只有 c = 0（trivial solution），所以 ${names.join(", ")} <b>線性獨立</b>。${geo ? `圖上 span 是 ${rank === n ? "整個 " + Rn(n) : rank === 2 ? "一個平面" : "一條直線"}。` : ""}${rank === n ? ` 這也是 ${Rn(n)} 的一組基底。` : ""}`,
          LA.indep, { R: keep(), rowsR: zeroRows, head: Object.assign({}, head), st, showSpan: true,
            lines: [[`rank A = ${rank} = ${k} 個向量 → 線性獨立`, "ok"], [rank === n ? `而且 rank = ${n} = n：${k} 個向量生成整個 ${Rn(n)}，是基底` : `rank = ${rank} < ${n}：span 是 ${Rn(n)} 中 ${rank} 維的子空間`, ""]] }));
        return r.frames;
      }
      // 相依：取第一個自由變數 = 1
      const freeCols = []; for (let j = 0; j < k; j++) if (!pivSet.has(j)) freeCols.push(j);
      const f = freeCols[0];
      const cvec = V.map(() => ZERO); cvec[f] = ONE;
      pivotCol.forEach((pc, t) => { cvec[pc] = neg(rows[t].v[f]); });
      const others = freeCols.slice(1);
      r.push(frame(`pivot 數 = ${rank} < ${k} 個向量，有 ${k - rank} 個自由變數（${freeCols.map((j) => "c" + (j + 1)).join("、")}），Ac = 0 有<b>非零解</b> → <b>線性相依</b>。要找出具體的關係：令 <b>c${f + 1} = 1</b>${others.length ? "、其他自由變數 " + others.map((j) => "c" + (j + 1)).join("、") + " = 0" : ""}。`,
        [LA.rank, LA.indep].concat(LA.free), { R: Object.assign(keep(), Object.fromEntries(rows.map((_, i) => [i + "," + f, i < rank ? "compare" : "muted"]))), rowsR: zeroRows, head: Object.assign({}, head),
          lines: [[`rank A = ${rank} < ${k} → 線性相依`, "warn"], [`c${f + 1} = 1${others.length ? "，" + others.map((j) => "c" + (j + 1)).join(" = ") + " = 0" : ""}`, ""]] }));
      const backLines = pivotCol.map((pc, t) => [`R${t + 1}：c${pc + 1} + (${S(rows[t].v[f])})·c${f + 1} = 0  →  c${pc + 1} = ${S(cvec[pc])}`, ""]);
      r.push(frame(`從 RREF 的每一個非零列讀出 pivot 變數：第 t 列寫成 c<sub>pivot</sub> + (第 ${f + 1} 行的數)·c${f + 1} = 0，所以 <b>pivot 變數 = −(第 ${f + 1} 行的數)</b>。得到 c = ${vec(cvec)}。`,
        LA.back, { R: Object.assign(keep(), Object.fromEntries(rows.map((_, i) => [i + "," + f, i < rank ? "active" : "muted"]))), rowsR: zeroRows, head: Object.assign({}, head), lines: backLines.concat([[`c = ${vec(cvec)}`, "strong"]]) }));
      // 驗算關係式
      const zeroVec = V[f].every(isZ);
      const relation = zeroVec ? `1·${names[f]} = 0（${names[f]} 是零向量）` : combo(cvec.map((x, j) => [x, names[j]])) + " = 0";
      const check = V[0].map((_, i) => cvec.reduce((s, x, j) => add(s, mul(x, V[j][i])), ZERO));
      // 把 v_f 寫成其他向量的組合（c_f = 1，一定能解）
      const expr = zeroVec ? `${names[f]} = 0 = 0·(其他向量)` : `${names[f]} = ${combo(cvec.map((x, j) => [neg(x), names[j]]).filter((_, j) => j !== f))}`;
      const st = V.map((_, j) => (j === f ? "removed" : pivSet.has(j) ? "found" : "default"));
      r.push(frame(`關係式：<b>${esc(relation)}</b>（係數不全為 0）。驗算：把 c 代回去，每個分量都是 ${check.every(isZ) ? "0" : "（錯誤）"}。因為 c${f + 1} = 1 ≠ 0，可以把 ${names[f]} 移到另一邊：<b>${esc(expr)}</b>，${names[f]} 是其他向量的線性組合，是多餘的。${geo ? `圖上 ${names[f]}（紅色）落在其他向量的 span 裡。` : ""}`,
        LA.ret, { R: keep(), rowsR: zeroRows, head: Object.assign({}, head), st, showSpan: true,
          lines: [[relation, "warn"], [`驗算：${vec(check)}`, ""], [expr, "strong"], [`rank = ${rank}：span 是 ${rank} 維${rank === n ? "（整個 " + Rn(n) + "）" : ""}，${k} 個向量裡有 ${k - rank} 個是多餘的`, ""]] }));
      return r.frames;
    }

    // ---------- 參數模式：det A(k) = 0 ----------
    function runParam(V, n) {
      player.setCode(CODE_B);
      const names = V.map((_, j) => "v" + (j + 1));
      // M[i][j] = 第 j 個向量的第 i 個分量（向量當成行）
      const M = Array.from({ length: n }, (_, i) => V.map((v) => v[i]));
      let shown = M.map((row) => row.map(pstrTight));      // 格子顯示的字
      let geoNow = null;
      function frame(caption, line, opt = {}) {
        const nodes = [], edges = [], labels = [], Rs = opt.R || {};
        shown.forEach((row, i) => {
          row.forEach((t, j) => nodes.push({ id: `P${i}_${j}`, label: t, shape: "box", x: cx(j), y: cy(i), w: CW, h: CH, state: Rs[i + "," + j] || opt.all || "default" }));
          labels.push({ id: "rl" + i, x: XL - 56, y: cy(i), text: "R" + (i + 1), cls: "strong" });
        });
        names.forEach((nm, j) => labels.push({ id: "h" + j, x: cx(j), y: Y0 - 30, text: nm, cls: "title" }));
        labels.push({ id: "t1", x: XL - CW / 2, y: 24, text: opt.title || `A(k) = [${names.join(" ")}]，獨立 ⇔ det A ≠ 0`, cls: "strong", anchor: "start" });
        let bottom = cy(n - 1) + CH / 2;
        if (geoNow) {
          const g = geometry(geoNow.vf, names, geoNow.opt);
          nodes.push(...g.nodes); edges.push(...g.edges); labels.push(...g.labels);
          bottom = Math.max(bottom, GY1 + 30);
        }
        let y = bottom + 30;
        (opt.lines || []).forEach((t, q) => labels.push({ id: "ln" + q, x: XL - CW / 2, y: y + q * 25, text: t[0], cls: t[1] || "", anchor: "start" }));
        y += (opt.lines || []).length * 25;
        frameH = Math.max(frameH, y);
        return { nodes, edges, labels, caption, line };
      }
      frameH = 0;
      const r = new Recorder();
      r.push(frame(`${n} 個 ${Rn(n)} 向量含參數 k。個數 = 維度，所以 <b>獨立 ⇔ A(k) 可逆 ⇔ det A(k) ≠ 0</b>；使向量<b>相依</b>的 k 就是 <b>det A(k) = 0</b> 的根。用第一列餘因子展開，把 det 算成 k 的多項式（不先化簡，避免除以含 k 的數）。`, LB.start));
      const P = (p) => `(${pstrTight(p)})`;
      let det;
      if (n === 2) {
        det = psub(pmul(M[0][0], M[1][1]), pmul(M[0][1], M[1][0]));
        r.push(frame(`2×2：det = ad − bc = ${P(M[0][0])}${P(M[1][1])} − ${P(M[0][1])}${P(M[1][0])}。`, LB.two,
          { R: { "0,0": "active", "1,1": "active", "0,1": "compare", "1,0": "compare" }, lines: [[`det A = ${P(M[0][0])}${P(M[1][1])} − ${P(M[0][1])}${P(M[1][0])} = ${pstr(det)}`, "strong"]] }));
      } else {
        det = pz();
        const acc = [];
        for (let j = 0; j < 3; j++) {
          const c1 = j === 0 ? 1 : 0, c2 = j === 2 ? 1 : 2;
          const minor = psub(pmul(M[1][c1], M[2][c2]), pmul(M[1][c2], M[2][c1]));
          const term = pmul(M[0][j], minor);
          det = j % 2 === 0 ? padd(det, term) : psub(det, term);
          const R = {};
          for (let i = 0; i < 3; i++) for (let q = 0; q < 3; q++) R[i + "," + q] = "muted";
          R["0," + j] = "active"; R["1," + c1] = R["1," + c2] = R["2," + c1] = R["2," + c2] = "compare";
          const sign = j % 2 === 0 ? "+" : "−";
          acc.push([`${sign} ${P(M[0][j])}·[${P(M[1][c1])}${P(M[2][c2])} − ${P(M[1][c2])}${P(M[2][c1])}] = ${sign} ${P(M[0][j])}·(${pstr(minor)})`, ""]);
          r.push(frame(`第 ${j + 1} 項：a<sub>1${j + 1}</sub> = ${esc(pstrTight(M[0][j]))}（橘色），刪掉第 1 列、第 ${j + 1} 行剩下的 2×2 子矩陣（藍色）的行列式是 ${esc(pstr(minor))}，正負號 (−1)^(1+${j + 1}) 是「${sign}」。`,
            LB.term, { R, lines: acc.slice() }));
        }
        r.push(frame(`三項相加：<b>det A(k) = ${esc(pstr(det))}</b>。`, LB.sum, { lines: acc.concat([[`det A(k) = ${pstr(det)}`, "strong"]]) }));
      }
      const d = pdeg(det);
      if (d <= 0) {
        const always = d < 0;
        r.push(frame(always ? `det A(k) ≡ 0：<b>不管 k 是多少都相依</b>。通常是某兩個向量本來就成比例，或某個向量一直是其他向量的組合。` : `det A(k) = ${esc(pstr(det))} 是不為 0 的常數：<b>不管 k 是多少都獨立</b>。`,
          LB.konst, { all: always ? "removed" : "found", lines: [[always ? "det ≡ 0 → 對所有 k 都相依" : `det = ${pstr(det)} ≠ 0 → 對所有 k 都獨立`, always ? "warn" : "ok"]] }));
        return r.frames;
      }
      const { roots, rest } = rationalRoots(det);
      // 因式分解字串
      const rd = pdeg(rest);
      const lead = rest[rd];
      const restMonic = rest.map((x) => div(x, lead));
      const fac = roots.map(([x, m]) => (isZ(x) ? "k" : `(k ${x.n < 0 ? "+" : "−"} ${S(F(Math.abs(x.n), x.d))})`) + (m > 1 ? SUPS[m] || "^" + m : "")).join("");
      const restStr = rd > 0 ? `(${pstr(restMonic)})` : "";
      const leadStr = isOne(lead) ? "" : lead.n === -1 && lead.d === 1 ? "−" : coef(lead);
      const factored = (leadStr + fac + restStr) || pstr(det);
      // 剩下的二次式：用公式解
      let irr = [];
      if (rd === 2) {
        const A = restMonic[2], B = restMonic[1], C = restMonic[0];
        const D = sub(mul(B, B), mul(F(4), mul(A, C)));
        const half = neg(div(B, F(2)));
        if (D.n > 0) {
          const q = div(D, F(4));       // k = −B/2 ± √(D/4)
          const rt = q.d === 1 ? `√${q.n}` : `√(${S(q)})`;
          irr = [isZ(half) ? `±${rt}` : `${S(half)} ± ${rt}`];
        } else if (D.n < 0) irr = ["none"];
      }
      const rootTxt = roots.map(([x, m]) => `k = ${S(x)}${m > 1 ? `（${m} 重根）` : ""}`);
      const irrTxt = irr[0] && irr[0] !== "none" ? [`k = ${irr[0]}`] : [];
      const allTxt = rootTxt.concat(irrTxt);
      const note = rd >= 3 ? `剩下的 ${rd} 次因式沒有有理根，畫面只代有理根。` : irr[0] === "none" ? "剩下的二次因式判別式 < 0，沒有實根。" : irrTxt.length ? "剩下的二次因式用公式解，得到無理根（畫面只代有理根，無理根代入後一樣化簡）。" : "";
      r.push(frame(`因式分解：det A(k) = <b>${esc(factored)}</b>。${roots.length ? "用有理根定理試 ±(常數項因數)/(領導係數因數)，找到 " + rootTxt.join("、") + "。" : "沒有有理根。"}${note}`,
        roots.length ? LB.roots.concat(LB.found) : LB.roots,
        { lines: [[`det A(k) = ${pstr(det)} = ${factored}`, "strong"], [allTxt.length ? `det = 0 ⇔ ${allTxt.join(" 或 ")}` : "det = 0 沒有實數解", allTxt.length ? "warn" : "ok"]] }));
      // 每個有理根代回去
      const tag = Math.random().toString(36).slice(2, 5);
      for (const [x] of roots.slice(0, 3)) {
        const Vx = V.map((v) => v.map((p) => peval(p, x)));
        if (Vx.some((v) => v.some((e) => S(e).length > 6))) throw new Error("big");
        shown = M.map((row) => row.map((p) => S(peval(p, x))));
        // 用 Ac = 0 找關係
        const a = Array.from({ length: n }, (_, i) => Vx.map((v) => v[i])), pc = [];
        let rr = 0;
        for (let c = 0; c < n && rr < n; c++) {
          let p = rr; while (p < n && isZ(a[p][c])) p++;
          if (p === n) continue;
          [a[p], a[rr]] = [a[rr], a[p]];
          const piv = a[rr][c]; a[rr] = a[rr].map((e) => div(e, piv));
          for (let i = 0; i < n; i++) if (i !== rr && !isZ(a[i][c])) { const f = a[i][c]; a[i] = a[i].map((e, j) => sub(e, mul(f, a[rr][j]))); }
          pc.push(c); rr++;
        }
        const pset = new Set(pc);
        let f = 0; while (pset.has(f)) f++;
        const cvec = Vx.map(() => ZERO); cvec[f] = ONE;
        pc.forEach((p, t) => { cvec[p] = neg(a[t][f]); });
        const relation = combo(cvec.map((e, j) => [e, names[j]])) + " = 0";
        const expr = `${names[f]} = ${combo(cvec.map((e, j) => [neg(e), names[j]]).filter((_, j) => j !== f))}`;
        const vf = Vx.map((v) => v.map(val));
        const spanInfo = rr === 0 ? { kind: "zero" } : rr === 1 ? { kind: "line", dirs: [vf[pc[0]]] } : { kind: "plane", dirs: [vf[pc[0]], vf[pc[1]]] };
        geoNow = { vf, opt: { st: Vx.map((_, j) => (j === f ? "removed" : pset.has(j) ? "found" : "default")), spanInfo, showSpan: true } };
        r.push(frame(`代入 <b>k = ${S(x)}</b>：向量變成 ${Vx.map((v, j) => names[j] + " = " + vec(v)).join("、")}。rank = ${rr} < ${n}，解 Ac = 0（取 c${f + 1} = 1）得到 <b>${esc(relation)}</b>，也就是 ${esc(expr)}。`,
          LB.found[2], { title: `k = ${S(x)} 代入後的 A`, R: Object.fromEntries(Array.from({ length: n * n }, (_, q) => [Math.floor(q / n) + "," + (q % n), (q % n) === f ? "removed" : "default"])),
            lines: [[`k = ${S(x)}：${relation}`, "warn"], [expr, "strong"], [`span 是 ${rr} 維（${spanInfo.kind === "line" ? "直線" : spanInfo.kind === "plane" ? "平面" : "{0}"}）`, ""]] }));
        r.frames[r.frames.length - 1].nodes.forEach((nd) => { if (nd.id.startsWith("P")) nd.id = nd.id + tag; });   // 換 k 時格子淡入
      }
      shown = M.map((row) => row.map(pstrTight)); geoNow = null;
      r.push(frame(`結論：${allTxt.length ? `<b>${allTxt.join(" 或 ")}</b> 時 det = 0，向量<b>線性相依</b>；其他 k 值 det ≠ 0，<b>線性獨立</b>（${n} 個向量也是 ${Rn(n)} 的基底）。` : `det A(k) = 0 沒有實數解，<b>所有實數 k 都線性獨立</b>。`}`,
        LB.ret, { lines: [[`det A(k) = ${factored}`, "strong"], [allTxt.length ? `相依 ⇔ ${allTxt.join(" 或 ")}` : "沒有實數 k 使它們相依", "warn"], [allTxt.length ? `獨立 ⇔ k ∉ {${roots.map(([x]) => S(x)).concat(irrTxt.length ? [irr[0]] : []).join(", ")}}` : "對所有實數 k 都獨立", "ok"]] }));
      return r.frames;
    }

    const PRESETS = {
      "ℝ³ 相依": "0 2 1; 2 0 2; 2 -2 1",
      "ℝ³ 獨立": "1 1 0; 0 1 1; 1 0 1",
      "ℝ² 平行": "2 1; -4 -2",
      "ℝ² 三個向量": "1 2; 3 1; 2 -1",
      "含零向量": "1 2 3; 0 0 0",
      "ℝ⁴ 分數": "1/2 1 0 1; 1 2 1 3; 0 0 1 1",
      "k：(1,1,k)…": "1 1 k; 1 k 1; k 1 1",
      "k：ℝ²": "k 2; 8 k",
      "k：無理根": "k 1 0; 1 k 1; 0 1 k",
      "k：恆相依": "1 2 3; k 2k 3k; 0 1 k",
    };
    const input = ui.input(player, { placeholder: "例如 0 2 1; 2 0 2; 2 -2 1", value: PRESETS["ℝ³ 相依"], width: 240 });
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const build = (P) => {
      const frames = P.param ? runParam(P.V, P.n) : runNumeric(P.V.map((v) => v.map((p) => p[0])), P.n, P.k);
      player.resize(W, Math.max(320, Math.ceil(frameH + 14)));
      return frames;
    };
    const go = (autoplay = true) => {
      const P = parse(input.value);
      if (typeof P === "string") return fail(P);
      try { player.load(build(P), { autoplay }); }
      catch (e) { fail("計算過程出現太大的分數，畫面放不下，請換小一點的數字。"); }
    };
    ui.button(player, "執行", () => go());
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = build(parse(PRESETS["ℝ³ 相依"]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：ℝ³ 的 3 個向量，化簡 Ac = 0 判斷獨立性，相依時解出非零的 c 寫出關係式，右邊畫出向量與 span。可以輸入自己的向量（2～4 個、每個最多 5 個分量，用 ; 隔開，可用 1/2 這種分數），或輸入含 k 的向量（例如 1 1 k; 1 k 1; k 1 1）求使它們相依的 k。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const B = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 36, h: h || 30, state: st || "default" });
  const Pt = (id, x, y, st) => ({ id, label: "", x, y, r: 0.5, state: st || "muted" });

  // 圖 1：ℝ²、ℝ³ 中獨立與相依的幾何
  figure("li-geometry", () => {
    const nodes = [], edges = [], labels = [];
    const pr3 = (v) => [v[1] - 0.5 * v[0], -v[2] + 0.6 * v[0]];
    const panels = [
      { t: "(a) 獨立", s: "不平行：span = ℝ²", ok: true, d3: false, vs: [[2, 1, "u"], [-1, 2, "v"]] },
      { t: "(b) 相依", s: "平行：v = −1.5u", ok: false, d3: false, vs: [[2, 1, "u"], [-3, -1.5, "v"]], line: [2, 1] },
      { t: "(c) 相依", s: "w 在 u、v 的平面上", ok: false, d3: true, vs: [[2, 0, 0, "u"], [0, 2, 0, "v"], [1.5, 1.5, 0, "w"]], plane: true },
      { t: "(d) 獨立", s: "不共面：span = ℝ³", ok: true, d3: true, vs: [[2, 0, 0, "u"], [0, 2, 0, "v"], [0.6, 0.8, 2.2, "w"]] },
    ];
    panels.forEach((p, q) => {
      const ox = 90 + q * 170, oy = 140, U = 26;
      const scr = (v) => { const pp = p.d3 ? pr3(v) : [v[0], -v[1]]; return [ox + pp[0] * U, oy + pp[1] * U]; };
      const axes = p.d3 ? [[2.4, 0, 0], [0, 2.6, 0], [0, 0, 2.6]] : [[2.6, 0], [0, 2.6]];
      nodes.push(Pt(`o${q}`, ox, oy));
      axes.forEach((a, i) => {
        const p1 = scr(a), p2 = scr(a.map((x) => -x * (p.d3 ? 0.35 : 1)));
        nodes.push(Pt(`a${q}${i}`, ...p1), Pt(`b${q}${i}`, ...p2));
        edges.push({ from: `b${q}${i}`, to: `a${q}${i}`, state: "muted", dashed: true });
      });
      if (p.line) {
        const a = scr(p.line.map((x) => x * 1.4)), b = scr(p.line.map((x) => -x * 1.6));
        nodes.push(Pt(`l1${q}`, ...a), Pt(`l2${q}`, ...b));
        edges.push({ from: `l2${q}`, to: `l1${q}`, state: "visited" });
      }
      if (p.plane) {
        const cs = [[2.5, 2.5, 0], [2.5, -0.7, 0], [-0.7, -0.7, 0], [-0.7, 2.5, 0]];
        cs.forEach((c, i) => nodes.push(Pt(`p${q}${i}`, ...scr(c))));
        for (let i = 0; i < 4; i++) edges.push({ from: `p${q}${i}`, to: `p${q}${(i + 1) % 4}`, state: "visited", dashed: true });
      }
      p.vs.forEach((v, j) => {
        const nm = v[v.length - 1], co = v.slice(0, -1), [x, y] = scr(co);
        const id = `t${q}_${j}`;
        nodes.push(Pt(id, x, y, "default"));
        const bad = !p.ok && j === p.vs.length - 1;
        edges.push({ from: `o${q}`, to: id, state: p.ok ? "found" : bad ? "removed" : "compare", directed: true });
        const dx = x - ox, dy = y - oy, len = Math.hypot(dx, dy) || 1;
        labels.push({ id: "n" + id, x: x + (dx / len) * 14, y: y + (dy / len) * 12, text: nm, anchor: dx < -3 ? "end" : dx > 3 ? "start" : "middle" });
      });
      labels.push({ id: `tt${q}`, x: ox, y: 22, text: p.t, cls: "strong" });
      labels.push({ id: `ts${q}`, x: ox, y: 232, text: p.s, cls: p.ok ? "ok" : "warn" });
    });
    return { width: 680, height: 252, nodes, edges, labels };
  });

  // 圖 2：子集與超集的傳遞方向
  figure("li-subset-superset", () => {
    const nodes = [
      B("big", "S = {v1, v2, v3, v4}", 340, 60, "default", 240, 40),
      B("small", "T = {v1, v2}", 340, 170, "default", 160, 40),
    ];
    const labels = [
      { id: "l1", x: 120, y: 92, text: "S 獨立 ⇒ T 獨立", cls: "ok" },
      { id: "l1b", x: 120, y: 116, text: "（往小的傳：子集）" },
      { id: "l2", x: 560, y: 92, text: "T 相依 ⇒ S 相依", cls: "ok" },
      { id: "l2b", x: 560, y: 116, text: "（往大的傳：超集）" },
      { id: "l3", x: 340, y: 222, text: "反方向都不成立：S 相依時 T 可能獨立；T 獨立時 S 可能相依", cls: "warn" },
      { id: "l4", x: 340, y: 115, text: "T ⊆ S", cls: "strong" },
    ];
    nodes.push(Pt("a1", 250, 82), Pt("a2", 290, 148), Pt("b1", 390, 148), Pt("b2", 430, 82));
    const edges = [{ from: "a1", to: "a2", state: "found", directed: true }, { from: "b1", to: "b2", state: "found", directed: true }];
    return { width: 680, height: 242, nodes, edges, labels };
  });

  // 圖 3：判斷法的選擇
  figure("li-criteria", () => {
    const nodes = [
      B("q", "k 個 ℝⁿ 向量", 340, 34, "compare", 180, 36),
      B("a", "k > n", 110, 112, "removed", 150, 36),
      B("b", "k = n（方陣）", 340, 112, "active", 170, 36),
      B("c", "k < n", 570, 112, "default", 150, 36),
    ];
    const edges = [{ from: "q", to: "a", directed: true, state: "muted" }, { from: "q", to: "b", directed: true, state: "muted" }, { from: "q", to: "c", directed: true, state: "muted" }];
    const labels = [
      { id: "a1", x: 110, y: 158, text: "一定相依", cls: "warn" },
      { id: "a2", x: 110, y: 182, text: "不用算" },
      { id: "b1", x: 340, y: 158, text: "det A ≠ 0 ⇔ 獨立", cls: "ok" },
      { id: "b2", x: 340, y: 182, text: "帶參數 k 時最好用" },
      { id: "c1", x: 570, y: 158, text: "化簡數 pivot", cls: "ok" },
      { id: "c2", x: 570, y: 182, text: "pivot 數 = k ⇔ 獨立" },
      { id: "f", x: 340, y: 222, text: "任何情況都可以用：A = [v1 ⋯ vk] 化簡，rank A = k ⇔ Ac = 0 只有零解 ⇔ 獨立", anchor: "middle" },
    ];
    return { width: 680, height: 242, nodes, edges, labels };
  });

  // 圖 4：x² 與 x|x|：Wronskian 處處為 0 卻線性獨立
  figure("li-wronskian", () => {
    const nodes = [], edges = [], labels = [];
    const ox = 340, oy = 132, U = 56;
    const scr = (x, y) => [ox + x * U, oy - y * U * 0.62];
    nodes.push(Pt("xl", ...scr(-2.1, 0)), Pt("xr", ...scr(2.1, 0)), Pt("yb", ...scr(0, -2.6)), Pt("yt", ...scr(0, 2.6)));
    edges.push({ from: "xl", to: "xr", state: "muted", dashed: true }, { from: "yb", to: "yt", state: "muted", dashed: true });
    const N = 16, f = (x) => x * x, g = (x) => x * Math.abs(x);
    for (let i = 0; i <= N; i++) {
      const x = -1.6 + (3.2 * i) / N;
      nodes.push(Pt("f" + i, ...scr(x, f(x))), Pt("g" + i, ...scr(x, g(x))));
      if (i) {
        edges.push({ from: "f" + (i - 1), to: "f" + i, state: x <= 0.001 ? "compare" : "found" });
        if (x <= 0.001) edges.push({ from: "g" + (i - 1), to: "g" + i, state: "active" });
      }
    }
    labels.push(
      { id: "t", x: 340, y: 20, text: "f(x) = x²（藍）與 g(x) = x|x|（橘）：x ≥ 0 時兩條重合（綠）", cls: "strong" },
      { id: "l1", x: 130, y: 70, text: "x < 0：g = −f", anchor: "middle" },
      { id: "l2", x: 560, y: 70, text: "x ≥ 0：g = f", anchor: "middle" },
      { id: "l3", x: 340, y: 238, text: "每個 x 都有 W(f, g)(x) = 0，但 g = cf 在整條實數線上找不到同一個 c → 線性獨立", cls: "warn" },
    );
    return { width: 680, height: 256, nodes, edges, labels };
  });
})();
