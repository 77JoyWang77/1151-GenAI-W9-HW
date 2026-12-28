/* =====================================================================
   Similarity（相似矩陣）主題的視覺化
   - sim-check     : 輸入兩個 2×2 或 3×3 整數矩陣，依序比 trace → det → rank → 特徵多項式 →
                     重根的 rank(A − λI)，每一步標出相同／不同，說明能不能下結論（分數精確計算）
   - sim-transform : 輸入 A 與可逆的 S，逐步算 S⁻¹、S⁻¹A、S⁻¹AS，驗證不變量沒變、特徵向量變成 S⁻¹v
   - 靜態圖：特徵向量會變、不變量篩子、判斷流程
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/build_js.py 從 code/linear-algebra/similarity.c 原封不動抽出
  const CODE_CHECK = [
    "int isSimilar(Frac A[MAXN][MAXN], Frac B[MAXN][MAXN]) {   /* 相似回傳 1 */",
    "  Frac zero = frac(0, 1);",
    "  if (!feq(trace(A), trace(B))) return 0;      /* trace 不同 */",
    "  if (!feq(det(A), det(B))) return 0;          /* det 不同 */",
    "  if (rankShift(A, zero) != rankShift(B, zero)) return 0;   /* rank 不同 */",
    "  Poly p = charPoly(A), q = charPoly(B);",
    "  if (!peq(p, q)) return 0;                    /* 特徵多項式不同 */",
    "  Poly g = pgcd(p, pderiv(p));                 /* 重根 = gcd(p, p′) 的根 */",
    "  if (g.deg == 0) return 1;                    /* 沒有重根：n 個相異特徵值，A、B 都相似於同一個 D */",
    "  Frac r = repeatedRoot(g);                    /* 重根一定是有理數 */",
    "  if (rankShift(A, r) != rankShift(B, r)) return 0;   /* 重根的幾何重數 n − rank(A − rI) 不同 */",
    "  return 1;                                    /* n ≤ 3：特徵多項式 + 重根的幾何重數決定 Jordan 結構 */",
    "}"
  ];
  const CODE_TRANS = [
    "int similarTransform(Frac A[MAXN][MAXN], Frac S[MAXN][MAXN], Frac B[MAXN][MAXN]) {   /* B = S⁻¹AS */",
    "  Frac Si[MAXN][MAXN], T[MAXN][MAXN];",
    "  if (!inverse(S, Si)) return 0;               /* S 一定要可逆 */",
    "  matMul(Si, A, T);                            /* T = S⁻¹A */",
    "  matMul(T, S, B);                             /* B = (S⁻¹A)S */",
    "  return 1;",
    "}",
    "",
    "int sameInvariants(Frac A[MAXN][MAXN], Frac B[MAXN][MAXN]) {   /* 驗證 trace、det、rank、特徵多項式都沒變 */",
    "  Frac zero = frac(0, 1);",
    "  int t = feq(trace(A), trace(B)) && feq(det(A), det(B));",
    "  int r = rankShift(A, zero) == rankShift(B, zero);",
    "  return t && r && peq(charPoly(A), charPoly(B));",
    "}"
  ];
  const lnOf = (CODE) => (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const lc = lnOf(CODE_CHECK), lt = lnOf(CODE_TRANS);
  const LC = {
    trace: lc("trace 不同"), det: lc("det 不同"), rank: lc("rank 不同"),
    cp: [lc("Poly p = charPoly(A)"), lc("特徵多項式不同")],
    gcd: lc("Poly g = pgcd("), distinct: lc("沒有重根"),
    root: lc("Frac r = repeatedRoot("), geo: lc("重根的幾何重數"), jordan: lc("決定 Jordan 結構"),
  };
  const LT = {
    inv: lt("S 一定要可逆"), t: lt("T = S⁻¹A"), b: lt("B = (S⁻¹A)S"),
    td: lt("int t = feq(trace(A)"), r: lt("int r = rankShift("), cp: lt("return t && r && peq("),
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
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const ZERO = F(0);

  // ---------- 矩陣 ----------
  const Ms = (M) => M.map((row) => row.map(S));
  const matMul = (X, Y) => X.map((row) => Y[0].map((_, j) => row.reduce((s, x, k) => add(s, mul(x, Y[k][j])), F(0))));
  const trace = (A) => A.reduce((s, row, i) => add(s, row[i]), F(0));
  function rowReduce(A) {                        // 和 C 版 rowReduce 相同：回傳 { rank, det }
    const n = A.length, M = A.map((row) => row.slice());
    let d = F(1), r = 0;
    for (let c = 0; c < n && r < n; c++) {
      let p = r; while (p < n && isZ(M[p][c])) p++;
      if (p === n) { d = F(0); continue; }
      if (p !== r) { [M[r], M[p]] = [M[p], M[r]]; d = neg(d); }
      d = mul(d, M[r][c]);
      for (let i = r + 1; i < n; i++) { const f = div(M[i][c], M[r][c]); M[i] = M[i].map((x, j) => sub(x, mul(f, M[r][j]))); }
      r++;
    }
    return { rank: r, det: d };
  }
  const shift = (A, lam) => A.map((row, i) => row.map((x, j) => (i === j ? sub(x, lam) : x)));
  const rankShift = (A, lam) => rowReduce(shift(A, lam)).rank;
  function inverse(P) {                          // [P | I] → [I | P⁻¹]
    const n = P.length;
    const M = P.map((row, i) => row.concat(Array.from({ length: n }, (_, j) => F(i === j ? 1 : 0))));
    for (let c = 0; c < n; c++) {
      let p = c; while (p < n && isZ(M[p][c])) p++;
      if (p === n) return null;
      [M[c], M[p]] = [M[p], M[c]];
      const piv = M[c][c];
      M[c] = M[c].map((x) => div(x, piv));
      for (let i = 0; i < n; i++) if (i !== c && !isZ(M[i][c])) { const f = M[i][c]; M[i] = M[i].map((x, j) => sub(x, mul(f, M[c][j]))); }
    }
    return M.map((row) => row.slice(n));
  }
  function nullVec(B) {                          // Null(B) 的一個非零向量，化成互質整數
    const n = B.length, R = B.map((row) => row.slice()), piv = [];
    let r = 0;
    for (let c = 0; c < n && r < n; c++) {
      let p = r; while (p < n && isZ(R[p][c])) p++;
      if (p === n) continue;
      [R[r], R[p]] = [R[p], R[r]];
      const pv = R[r][c]; R[r] = R[r].map((x) => div(x, pv));
      for (let i = 0; i < n; i++) if (i !== r && !isZ(R[i][c])) { const f = R[i][c]; R[i] = R[i].map((x, j) => sub(x, mul(f, R[r][j]))); }
      piv.push(c); r++;
    }
    const f = [...Array(n).keys()].find((j) => !piv.includes(j));
    if (f === undefined) return null;
    const v = Array.from({ length: n }, (_, j) => F(j === f ? 1 : 0));
    piv.forEach((pc, i) => (v[pc] = neg(R[i][f])));
    return toInt(v);
  }
  function toInt(v) {
    let L = 1; v.forEach((x) => (L = L / gcd(L, x.d) * x.d));
    let w = v.map((x) => mul(x, F(L))), g = 0;
    w.forEach((x) => (g = g ? gcd(g, x.n) : Math.abs(x.n)));
    if (g > 1) w = w.map((x) => F(x.n, g));
    return w;
  }

  // ---------- 多項式：c[k] 是 λ^k 的係數；特徵多項式用 det(λI − A)（首項係數 1）----------
  const SUP = ["", "", "²", "³"];
  function charPoly(A) {
    const n = A.length, c = Array(n + 1).fill(F(0));
    c[n] = F(1); c[n - 1] = neg(trace(A));
    if (n === 3) {
      let m = F(0);
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) m = add(m, sub(mul(A[i][i], A[j][j]), mul(A[i][j], A[j][i])));
      c[1] = m;
    }
    const d = rowReduce(A).det;
    c[0] = n % 2 ? neg(d) : d;
    return c;
  }
  const peq = (a, b) => a.length === b.length && a.every((x, k) => eq(x, b[k]));
  const trim = (c) => { c = c.slice(); while (c.length > 1 && isZ(c[c.length - 1])) c.pop(); return c; };
  const pderiv = (c) => (c.length > 1 ? c.slice(1).map((x, k) => mul(x, F(k + 1))) : [F(0)]);
  const pIsZero = (c) => c.length === 1 && isZ(c[0]);
  function pmod(a, b) {
    a = trim(a);
    while (!pIsZero(a) && a.length >= b.length) {
      const f = div(a[a.length - 1], b[b.length - 1]), s = a.length - b.length;
      b.forEach((x, k) => (a[k + s] = sub(a[k + s], mul(f, x))));
      a = trim(a);
    }
    return a;
  }
  function pgcd(a, b) {
    a = trim(a); b = trim(b);
    while (!pIsZero(b)) { const r = pmod(a, b); a = b; b = r; }
    const lead = a[a.length - 1];
    return a.map((x) => div(x, lead));
  }
  const repeatedRoot = (g) => (g.length === 2 ? neg(g[0]) : div(g[1], F(-2)));
  const peval = (c, x) => c.reduceRight((s, a) => add(mul(s, x), a), F(0));
  const deflate = (c, r) => { const q = []; let carry = F(0); for (let k = c.length - 1; k >= 1; k--) { carry = add(mul(carry, r), c[k]); q[k - 1] = carry; } return q; };
  function intRoots(c) {                         // 首項 1、整數係數 → 有理根一定是整數，而且整除常數項
    const roots = [];
    let m = c.slice(), found = true;
    while (m.length > 1 && found) {
      found = false;
      const a0 = Math.abs(m[0].n);
      const cands = a0 === 0 ? [0] : [];
      for (let p = 1; p <= a0; p++) if (a0 % p === 0) cands.push(p, -p);
      for (const r of cands) if (isZ(peval(m, F(r)))) { roots.push(F(r)); m = deflate(m, F(r)); found = true; break; }
    }
    return { roots, rest: m };
  }
  function Ptxt(c) {
    let s = "";
    for (let k = c.length - 1; k >= 0; k--) {
      const a = c[k];
      if (isZ(a)) continue;
      const abs = F(Math.abs(a.n), a.d);
      const body = k === 0 ? S(abs) : (abs.n === 1 && abs.d === 1 ? "" : S(abs)) + "λ" + SUP[k];
      s += s === "" ? (a.n < 0 ? "−" : "") + body : (a.n < 0 ? " − " : " + ") + body;
    }
    return s || "0";
  }
  const eigText = (c) => {
    const { roots, rest } = intRoots(c);
    const t = roots.map(S).join("、");
    if (rest.length === 1) return t;
    let kind = `${rest.length - 1} 個無理數或複數根`;
    if (rest.length === 3) {                     // 剩下首項 1 的二次式：看判別式
      const D = sub(mul(rest[1], rest[1]), mul(F(4), rest[0]));
      kind = D.n < 0 ? "一對共軛複數根" : "2 個無理數根";
    }
    return (t ? t + "，以及" : "") + kind;
  };
  const vec = (v) => "(" + v.map(S).join(", ") + ")";

  function parse(text, name) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 2 || rows.length > 3) return `${name}：請輸入 2×2 或 3×3 的方陣，列與列之間用分號 ; 隔開，例如 4 1; 2 3。`;
    const M = [];
    for (const r of rows) {
      const row = [];
      for (const t of r.split(/[\s,]+/).filter(Boolean)) {
        if (!/^-?\d+$/.test(t)) return `${name}：「${esc(t)}」不是整數（這個動畫只收整數，例如 3、-2）。`;
        if (Math.abs(+t) > 9) return `${name}：數字請在 −9～9 之間，畫面和表格才放得下。`;
        row.push(F(+t));
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M.length)) return `${name}：只有<b>方陣</b>才談得上相似。你輸入了 ${M.length} 列，每一列也要剛好 ${M.length} 個數。`;
    return M;
  }

  // ---------- 共用畫面：上方矩陣、下方不變量表 ----------
  const GX = 62, GY = 38, CW = 56, CH = 30, MY = 72, TY = 240, RH = 38;
  const COLS = { name: [100, 180], a: [315, 220], b: [545, 220], res: [718, 100] };

  function drawMat(nodes, labels, m) {
    const rows = m.M.length, cols = m.M[0].length;
    m.M.forEach((row, i) => row.forEach((t, j) => {
      const st = (m.cs && m.cs(i, j, t)) || (t === "0" ? "muted" : "default");
      nodes.push({ id: m.key + i + j, label: t, shape: "box", x: m.x + (j - (cols - 1) / 2) * GX, y: MY + i * GY + (3 - rows) * GY / 2, w: CW, h: CH, state: st });
    }));
    labels.push({ id: m.key + "t", x: m.x, y: MY - 36, text: m.title, cls: "title" });
  }
  // rows：[{ key, name, a, b, res: "same" | "diff" | "skip" | undefined }]；cur：正在比的那一列
  function drawTable(nodes, labels, rows, cur, heads) {
    const H = heads || ["不變量", "A", "B", "比較"];
    ["name", "a", "b", "res"].forEach((c, k) => labels.push({ id: "th" + k, x: COLS[c][0], y: TY - 30, text: H[k], cls: "title" }));
    rows.forEach((r, k) => {
      const y = TY + k * RH, on = r.key === cur, has = r.a !== undefined;
      const box = (c, label, st) => nodes.push({ id: "t" + c + r.key, label, shape: "box", x: COLS[c][0], y, w: COLS[c][1], h: 30, state: st });
      box("name", r.name, on ? "compare" : has ? "default" : "muted");
      box("a", has ? r.a : "", on ? "compare" : r.res === "skip" ? "muted" : has ? "default" : "ghost");
      box("b", has ? r.b : "", on ? "compare" : r.res === "skip" ? "muted" : has ? "default" : "ghost");
      box("res", r.res === "same" ? "相同" : r.res === "diff" ? "不同" : r.res === "skip" ? "不用比" : "", r.res === "same" ? "found" : r.res === "diff" ? "removed" : r.res === "skip" ? "muted" : "ghost");
    });
  }
  const mkFrame = (o) => {
    const nodes = [], labels = [];
    (o.mats || []).forEach((m) => drawMat(nodes, labels, m));
    (o.ops || []).forEach((p, k) => labels.push({ id: "op" + k, x: p[0], y: MY + GY, text: p[1], cls: "strong" }));
    (o.notes || []).forEach((t, k) => labels.push({ id: "nt" + k + (o.nk || ""), x: o.nx || 600, y: MY - 30 + k * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
    if (o.rows) drawTable(nodes, labels, o.rows, o.cur, o.heads);
    return { nodes, edges: [], labels, caption: o.caption, line: o.line };
  };

  // ===================================================================
  // 動畫 1：判斷兩個矩陣是否相似
  // ===================================================================
  register("sim-check", function (root) {
    const player = new Player(root, {
      title: "Similarity Test 相似判斷",
      width: 780, height: 420, code: CODE_CHECK, wide: true,
      legend: [["compare", "正在比"], ["found", "相同"], ["removed", "不同"], ["active", "對角線"]],
    });

    function run(A, B) {
      const r = new Recorder();
      const n = A.length;
      if (B.length !== n) {
        r.push(mkFrame({ caption: `${iconHTML("alert")} A 是 ${n}×${n}、B 是 ${B.length}×${B.length}。S⁻¹AS 和 A 一樣大，<b>大小不同的矩陣不可能相似</b>，連不變量都不用比。`, line: null,
          mats: [{ key: "a", title: "A", M: Ms(A), x: 150 }, { key: "b", title: "B", M: Ms(B), x: 420 }], notes: [["結論：不相似", "warn"], ["大小不同", ""]] }));
        return r.frames;
      }
      const diagCs = (i, j, t) => (i === j ? "active" : t === "0" ? "muted" : "default");
      const matsOf = (MA, MB, ta, tb, cs) => [{ key: "a", title: ta, M: Ms(MA), x: 150, cs }, { key: "b", title: tb, M: Ms(MB), x: 420, cs }];
      const rows = [
        { key: "tr", name: "trace" }, { key: "det", name: "det" }, { key: "rk", name: "rank" },
        { key: "cp", name: "特徵多項式" }, { key: "geo", name: "rank(· − rI)" },
      ];
      const R = (k) => rows.find((x) => x.key === k);
      const snap = () => rows.map((x) => Object.assign({}, x));
      const push = (caption, line, o) => r.push(mkFrame(Object.assign({ caption, line, rows: snap(), mats: matsOf(A, B, "A", "B") }, o)));
      const verdictNo = (why) => [["結論：不相似", "warn"], [why, ""]];

      push(`要判斷 A、B 是否 <b>Similar（相似）</b>，就是問有沒有可逆的 S 使 B = S⁻¹AS。直接找 S 要解 n² 個未知數，太慢；先比<b>相似不變量</b>：只要有一個不同，就<b>一定不相似</b>，馬上停。全部相同時，n ≤ 3 比到「重根的 rank(A − λI)」就能下結論。`, null, { notes: [["由粗到細比不變量", "strong"], ["一個不同 → 不相似", ""], ["都相同 → 再往下比", ""]] });

      // ---------- trace ----------
      const tA = trace(A), tB = trace(B), sumTxt = (M) => M.map((row, i) => S(row[i])).join(" + ").replace(/\+ −/g, "− ");
      Object.assign(R("tr"), { a: S(tA), b: S(tB), res: eq(tA, tB) ? "same" : "diff" });
      if (!eq(tA, tB)) {
        push(`trace A = ${sumTxt(A)} = ${S(tA)}，trace B = ${sumTxt(B)} = ${S(tB)}，<b>不同</b>。相似矩陣的 trace 一定相同：tr(S⁻¹AS) = tr(ASS⁻¹) = tr A。所以 <b>A、B 不相似</b>，後面都不用比。`, LC.trace,
          { cur: "tr", mats: matsOf(A, B, "A", "B", diagCs), notes: verdictNo("trace 不同") });
        return r.frames;
      }
      push(`trace A = ${sumTxt(A)} = ${S(tA)}，trace B = ${sumTxt(B)} = ${S(tB)}，相同。trace 相同的矩陣太多了（只是特徵值的和），<b>還不能下結論</b>，繼續比。`, LC.trace,
        { cur: "tr", mats: matsOf(A, B, "A", "B", diagCs), notes: [["trace 相同", "ok"], ["還不能下結論", ""]] });

      // ---------- det ----------
      const dA = rowReduce(A).det, dB = rowReduce(B).det;
      Object.assign(R("det"), { a: S(dA), b: S(dB), res: eq(dA, dB) ? "same" : "diff" });
      if (!eq(dA, dB)) {
        push(`det A = ${S(dA)}，det B = ${S(dB)}，<b>不同</b>。det(S⁻¹AS) = det(S⁻¹)·det A·det S = det A，相似矩陣的行列式一定相同，所以 <b>A、B 不相似</b>。`, LC.det, { cur: "det", notes: verdictNo("det 不同") });
        return r.frames;
      }
      push(`det A = ${S(dA)}，det B = ${S(dB)}，相同（特徵值的乘積相同）。${isZ(dA) ? "兩個都不可逆，" : "兩個都可逆，"}還不能下結論。`, LC.det, { cur: "det", notes: [["det 相同", "ok"], ["還不能下結論", ""]] });

      // ---------- rank ----------
      const rA = rowReduce(A).rank, rB = rowReduce(B).rank;
      Object.assign(R("rk"), { a: String(rA), b: String(rB), res: rA === rB ? "same" : "diff" });
      if (rA !== rB) {
        push(`rank A = ${rA}，rank B = ${rB}，<b>不同</b>。乘上可逆矩陣不改變 rank，rank(S⁻¹AS) = rank A，所以 <b>A、B 不相似</b>。（兩個 det 都是 0，光看 det 分不出來，rank 才分得出來。）`, LC.rank, { cur: "rk", notes: verdictNo("rank 不同") });
        return r.frames;
      }
      push(`rank A = ${rA}，rank B = ${rB}，相同。${rA === n ? "滿秩的矩陣 rank 一定是 n，這一步其實和 det ≠ 0 是同一件事。" : `等於說 λ = 0 的特徵空間都是 ${n - rA} 維。`}繼續比。`, LC.rank, { cur: "rk", notes: [["rank 相同", "ok"], ["還不能下結論", ""]] });

      // ---------- 特徵多項式 ----------
      const pA = charPoly(A), pB = charPoly(B);
      Object.assign(R("cp"), { a: Ptxt(pA), b: Ptxt(pB), res: peq(pA, pB) ? "same" : "diff" });
      if (!peq(pA, pB)) {
        push(`det(λI − A) = ${Ptxt(pA)}，det(λI − B) = ${Ptxt(pB)}，<b>不同</b>。trace、det 只是特徵多項式的兩個係數；3×3 還有中間的 λ 係數（三個 2×2 主子式的和），這裡就差在它。特徵值不同（A：${eigText(pA)}；B：${eigText(pB)}），所以 <b>A、B 不相似</b>。`, LC.cp, { cur: "cp", notes: verdictNo("特徵多項式不同") });
        return r.frames;
      }
      push(`det(λI − A) = det(λI − B) = ${Ptxt(pA)}，相同，特徵值（含代數重數）也就相同：${eigText(pA)}。${n === 2 ? "2×2 的特徵多項式是 λ² − (trace)λ + det，前兩步相同這一步<b>一定</b>相同。" : ""}但特徵值相同<b>仍然不一定相似</b>，要看有沒有重根。`, LC.cp, { cur: "cp", notes: [["特徵多項式相同", "ok"], ["特徵值相同 ≠ 相似", ""]] });

      // ---------- 有沒有重根 ----------
      const g = pgcd(pA, pderiv(pA));
      if (g.length === 1) {
        Object.assign(R("geo"), { name: "rank(· − rI)", a: "沒有重根", b: "沒有重根", res: "skip" });
        push(`gcd(p, p′) = 1，所以 p <b>沒有重根</b>：${n} 個特徵值互不相同（${eigText(pA)}）。相異特徵值的特徵向量線性獨立，A、B 都能對角化成<b>同一個</b> D = diag(λ₁, …, λₙ)，A ~ D ~ B，相似有遞移性，所以 <b>A、B 相似</b>。`, LC.distinct,
          { cur: "geo", notes: [["結論：相似", "ok"], ["特徵值互異", ""], ["A ~ D ~ B", ""]] });
        return r.frames;
      }
      const root = repeatedRoot(g), alg = g.length;              // g = (λ − r)^(alg − 1)
      const rkA = rankShift(A, root), rkB = rankShift(B, root);
      const mag = F(Math.abs(root.n), root.d), magI = (mag.n === 1 && mag.d === 1 ? "" : S(mag)) + "I";
      const AI = (X) => (isZ(root) ? `${X}` : `${X} ${root.n > 0 ? "−" : "+"} ${magI}`);
      R("geo").name = isZ(root) ? "rank(·)（r = 0）" : `rank(· ${root.n > 0 ? "−" : "+"} ${magI})`;
      push(`gcd(p, p′) = ${Ptxt(g)}，它的根 r = ${S(root)} 就是 p 的${alg === 2 ? "二" : "三"}重根（n ≤ 3 時重根只會有一個值，而且一定是有理數）。單根的特徵空間一定是 1 維，不用比；只有重根要比特徵空間的維度，也就是 rank(${AI("A")})。`, LC.root,
        { cur: "geo", notes: [[`重根 r = ${S(root)}`, "strong"], [`代數重數 ${alg}`, ""]] });
      const gA = n - rkA, gB = n - rkB;
      Object.assign(R("geo"), { a: `rank ${rkA}（g = ${gA}）`, b: `rank ${rkB}（g = ${gB}）`, res: rkA === rkB ? "same" : "diff" });
      const mats2 = matsOf(shift(A, root), shift(B, root), AI("A"), AI("B"), diagCs);
      if (rkA !== rkB) {
        const who = (gx) => (gx === alg ? "可以對角化" : "不能對角化");
        push(`rank(${AI("A")}) = ${rkA}、rank(${AI("B")}) = ${rkB}，<b>不同</b>：λ = ${S(root)} 的特徵向量 A 有 ${gA} 個獨立的、B 有 ${gB} 個（A ${who(gA)}、B ${who(gB)}）。若 B = S⁻¹AS，則 B − rI = S⁻¹(A − rI)S，rank 一定相同，所以 <b>A、B 不相似</b>。這就是「特徵多項式相同卻不相似」的典型情況。`, LC.geo,
          { cur: "geo", mats: mats2, notes: verdictNo("幾何重數不同") });
        return r.frames;
      }
      const shape = gA === alg ? `兩個都<b>可以對角化</b>（幾何重數 = 代數重數 = ${alg}），都相似於同一個對角矩陣`
        : alg === 2 ? `兩個都<b>不能對角化</b>，λ = ${S(root)} 都只有一條特徵向量，都相似於同一個 Jordan 形式 [${S(root)} 1; 0 ${S(root)}]${n === 3 ? " ⊕ 另一個單根" : ""}`
          : `兩個都<b>不能對角化</b>，λ = ${S(root)} 的特徵空間都是 ${gA} 維，Jordan 區塊大小都是 ${gA === 1 ? "3" : "2 + 1"}`;
      push(`rank(${AI("A")}) = ${rkA}、rank(${AI("B")}) = ${rkB}，相同，幾何重數都是 ${gA}。n ≤ 3 時，特徵多項式加上每個重根的幾何重數就決定了 Jordan 結構：${shape}，所以 <b>A、B 相似</b>。（n ≥ 4 時還要比 rank(A − rI)²、rank(A − rI)³⋯）`, LC.jordan,
        { cur: "geo", mats: mats2, notes: [["結論：相似", "ok"], [`幾何重數都是 ${gA}`, ""], [gA === alg ? "都可對角化" : "Jordan 結構相同", ""]] });
      return r.frames;
    }

    const PRESETS = {
      "[1 1; 0 1] 與 I": ["1 1; 0 1", "1 0; 0 1"],
      "相異特徵值": ["1 2; 0 3", "1 0; 2 3"],
      "trace、det 相同的 3×3": ["1 0 0; 0 2 0; 0 0 3", "6 0 0; 0 0 -1; 0 1 0"],
      "可對角化 vs 不可": ["2 1 -1; -1 4 -1; -2 2 1", "1 2 -1; -2 5 -1; -2 2 1"],
      "都不可對角化": ["1 2 -1; -2 5 -1; -2 2 1", "3 1 0; 0 3 0; 0 0 1"],
      "冪零 3×3": ["0 1 0; 0 0 1; 0 0 0", "0 1 0; 0 0 0; 0 0 0"],
      "複數特徵值": ["0 -1; 1 0", "1 -2; 1 -1"],
      "det 不同": ["2 0; 0 3", "1 0; 0 4"],
    };
    const inA = ui.input(player, { placeholder: "A，例如 1 2; 0 3", value: PRESETS["可對角化 vs 不可"][0], width: 170 });
    const inB = ui.input(player, { placeholder: "B，例如 1 0; 2 3", value: PRESETS["可對角化 vs 不可"][1], width: 170 });
    inA.setAttribute("aria-label", "矩陣 A"); inB.setAttribute("aria-label", "矩陣 B");
    const fail = (msg, el) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const A = parse(inA.value, "A"); if (typeof A === "string") return fail(A, inA);
      const B = parse(inB.value, "B"); if (typeof B === "string") return fail(B, inB);
      let frames;
      try { frames = run(A, B); } catch (e) { return fail("計算過程的數字太大，超出精確計算的範圍，請換小一點的數字。", inA); }
      player.load(frames);
    };
    ui.button(player, "判斷相似", go);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inA.value = PRESETS[k][0]; inB.value = PRESETS[k][1]; go(); }, "ghost"));
    [inA, inB].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = run(parse(PRESETS["可對角化 vs 不可"][0], "A"), parse(PRESETS["可對角化 vs 不可"][1], "B"));
    demo[0].caption = iconHTML("play") + " 按播放看示範：這兩個 3×3 矩陣的 trace、det、rank、特徵多項式全部相同（特徵值都是 3、3、1），但 λ = 3 的特徵空間一個 2 維、一個 1 維，所以不相似。也可以輸入自己的 2×2 或 3×3 整數矩陣（列用 ; 隔開），按「判斷相似」，或點快捷例子。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：給 A 與可逆的 S，算 B = S⁻¹AS 並驗證不變量
  // ===================================================================
  register("sim-transform", function (root) {
    const player = new Player(root, {
      title: "Similarity Transform 相似變換 S⁻¹AS",
      width: 780, height: 420, code: CODE_TRANS, wide: true,
      legend: [["compare", "正在用"], ["new", "剛算出"], ["found", "相同／驗證通過"], ["removed", "不可逆"]],
    });
    const X3 = [110, 330, 550];

    function run(A, Sm) {
      const r = new Recorder();
      const n = A.length;
      const M = (key, title, Mx, k, st) => ({ key, title, M: Ms(Mx), x: X3[k], cs: st ? (i, j, t) => (t === "0" && st === "default" ? "muted" : st) : undefined });
      const heads = ["不變量", "A", "B = S⁻¹AS", "比較"];
      if (Sm.length !== n) {
        r.push(mkFrame({ caption: `${iconHTML("alert")} A 是 ${n}×${n}、S 是 ${Sm.length}×${Sm.length}，S⁻¹AS 要能相乘，S 必須和 A 一樣大。`, line: null, mats: [M("a", "A", A, 0), M("s", "S", Sm, 1)] }));
        return r.frames;
      }
      const rows = [{ key: "tr", name: "trace" }, { key: "det", name: "det" }, { key: "rk", name: "rank" }, { key: "cp", name: "特徵多項式" }];
      const snap = () => rows.map((x) => Object.assign({}, x));
      const push = (caption, line, o) => r.push(mkFrame(Object.assign({ caption, line, rows: snap(), heads }, o)));

      push(`B = S⁻¹AS 的意思：S 的行是一組新基底（用舊座標寫），B 就是同一個線性變換在新基底下的矩陣。讀法由右往左：<b>先用 S 把新座標換成舊座標，再用 A 作用，最後用 S⁻¹ 換回新座標</b>。先確認 S 可逆，再分兩次矩陣乘法。`, null,
        { mats: [M("a", "A", A, 0), M("s", "S（新基底當行）", Sm, 1)] });
      const dS = rowReduce(Sm).det;
      const Si = inverse(Sm);
      if (!Si) {
        push(`${iconHTML("alert")} det S = 0，S <b>不可逆</b>：它的行線性相依，不是一組基底，S⁻¹ 不存在，S⁻¹AS 根本沒有定義。換一個 det ≠ 0 的 S 再試。`, LT.inv,
          { mats: [M("a", "A", A, 0), M("s", "S（det = 0）", Sm, 1, "removed")] });
        return r.frames;
      }
      push(`det S = ${S(dS)} ≠ 0，S 可逆。用 [S | I] 的列運算求出 S⁻¹（中間），右邊驗算 S·S⁻¹ = I。${Si.flat().some((x) => x.d !== 1) ? "S⁻¹ 有分數，後面的 B 也可能有分數，但不變量一定是整數（和 A 的一樣）。" : ""}`, LT.inv,
        { mats: [M("s", "S", Sm, 0), M("si", "S⁻¹", Si, 1, "new"), M("id", "S·S⁻¹ = I", matMul(Sm, Si), 2, "found")], ops: [[220, "·"], [440, "→"]] });
      const T = matMul(Si, A);
      push(`第一次乘法：T = S⁻¹A（右邊紫色）。這一步還不是相似變換，T 的特徵值一般和 A 不同；要再乘一個 S 才把「換座標」做完整。`, LT.t,
        { mats: [M("si", "S⁻¹", Si, 0, "compare"), M("a", "A", A, 1, "compare"), M("t", "T = S⁻¹A", T, 2, "new")], ops: [[220, "·"], [440, "="]] });
      const B = matMul(T, Sm);
      push(`第二次乘法：B = (S⁻¹A)S = T·S（右邊）。B 的元素看起來和 A 完全不同，下面逐項驗證它們的相似不變量。`, LT.b,
        { mats: [M("t", "T = S⁻¹A", T, 0, "compare"), M("s", "S", Sm, 1, "compare"), M("b", "B = S⁻¹AS", B, 2, "new")], ops: [[220, "·"], [440, "="]] });
      const big = [B, Si, T].flat(2).map(S).find((s) => s.length > 5);
      if (big) throw new Error("long:" + big);

      const AB = [M("a", "A", A, 0, "default"), M("b", "B = S⁻¹AS", B, 1, "found")];
      const tA = trace(A), tB = trace(B), dA = rowReduce(A).det, dB = rowReduce(B).det;
      Object.assign(rows[0], { a: S(tA), b: S(tB), res: eq(tA, tB) ? "same" : "diff" });
      Object.assign(rows[1], { a: S(dA), b: S(dB), res: eq(dA, dB) ? "same" : "diff" });
      push(`trace：tr(S⁻¹AS) = tr(A·SS⁻¹) = tr A = ${S(tA)}；det：det(S⁻¹)·det A·det S = det A = ${S(dA)}。B 算出來 trace ${S(tB)}、det ${S(dB)}，<b>兩個都沒變</b>。`, LT.td, { mats: AB, cur: "det", ops: [[220, "~"]] });
      const rA = rowReduce(A).rank, rB = rowReduce(B).rank;
      Object.assign(rows[2], { a: String(rA), b: String(rB), res: rA === rB ? "same" : "diff" });
      push(`rank：左右乘可逆矩陣不改變 rank，rank B = rank A = ${rA}（所以 nullity 也相同，都是 ${n - rA}）。`, LT.r, { mats: AB, cur: "rk", ops: [[220, "~"]] });
      const pA = charPoly(A), pB = charPoly(B);
      Object.assign(rows[3], { a: Ptxt(pA), b: Ptxt(pB), res: peq(pA, pB) ? "same" : "diff" });
      push(`特徵多項式：det(λI − S⁻¹AS) = det(S⁻¹(λI − A)S) = det(λI − A)，兩邊都是 ${Ptxt(pA)}，特徵值（${eigText(pA)}）完全相同。`, LT.cp, { mats: AB, cur: "cp", ops: [[220, "~"]] });

      // 會變的：特徵向量
      const { roots } = intRoots(pA);
      if (roots.length) {
        const lam = roots[0], v = nullVec(shift(A, lam)), w = toInt(matMul(Si, v.map((x) => [x])).map((row) => row[0]));
        const Bw = matMul(B, w.map((x) => [x])).map((row) => row[0]);
        push(`不變量都一樣，但<b>特徵向量會變</b>：A 對 λ = ${S(lam)} 的特徵向量是 v = ${vec(v)}；B 的對應特徵向量是 S⁻¹v，化成整數是 ${vec(w)}（右邊兩行）。驗算 B·${vec(w)} = ${vec(Bw)} = ${S(lam)}·${vec(w)}。所以「相似 ⇒ 特徵向量相同」是錯的。`, null,
          { mats: AB.concat([{ key: "v", title: "v（A 的）", M: v.map((x) => [S(x)]), x: 560, cs: () => "compare" }, { key: "w", title: "S⁻¹v（B 的）", M: w.map((x) => [S(x)]), x: 690, cs: () => "new" }]), ops: [[220, "~"]] });
      } else {
        push(`A 的特徵值不是整數（${eigText(pA)}），這裡不展開特徵向量；但規則一樣：A 的特徵向量 v 對應到 B 的 S⁻¹v，特徵向量會跟著座標改變，不變量不會。`, null, { mats: AB, ops: [[220, "~"]] });
      }
      return r.frames;
    }

    const PRESETS = {
      "2×2 示範": ["4 1; 2 3", "1 1; 1 2"],
      "S 用特徵向量 → 對角": ["4 1; 2 3", "1 -1; 1 2"],
      "S = PQ⁻¹": ["1 2; 0 3", "2 1; 1 1"],
      "3×3 Jordan": ["2 1 0; 0 2 0; 0 0 5", "1 1 0; 0 1 1; 1 0 1"],
      "S 不可逆": ["4 1; 2 3", "1 2; 2 4"],
    };
    const inA = ui.input(player, { placeholder: "A，例如 4 1; 2 3", value: PRESETS["2×2 示範"][0], width: 170 });
    const inS = ui.input(player, { placeholder: "S，例如 1 1; 1 2", value: PRESETS["2×2 示範"][1], width: 170 });
    inA.setAttribute("aria-label", "矩陣 A"); inS.setAttribute("aria-label", "矩陣 S");
    const fail = (msg, el) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const A = parse(inA.value, "A"); if (typeof A === "string") return fail(A, inA);
      const Sm = parse(inS.value, "S"); if (typeof Sm === "string") return fail(Sm, inS);
      let frames;
      try { frames = run(A, Sm); } catch (e) {
        return fail(String(e.message).startsWith("long:") ? `S⁻¹AS 會出現 ${esc(e.message.slice(5))} 這種太長的數，格子放不下。請換一個 det 小一點（最好是 ±1）的 S。` : "計算過程的數字太大，超出精確計算的範圍，請換小一點的數字。", inS);
      }
      player.load(frames);
    };
    ui.button(player, "算 S⁻¹AS", go);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inA.value = PRESETS[k][0]; inS.value = PRESETS[k][1]; go(); }, "ghost"));
    [inA, inS].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = run(parse(PRESETS["2×2 示範"][0], "A"), parse(PRESETS["2×2 示範"][1], "S"));
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [4 1; 2 3]、S = [1 1; 1 2]，逐步算 S⁻¹、S⁻¹A、S⁻¹AS，再驗證 trace、det、rank、特徵多項式都沒變，最後看特徵向量怎麼變。也可以輸入自己的 A 和可逆的 S（整數，列用 ; 隔開）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 44, h: h || 32, state: st || "default" });
  const mat = (k, cx, y0, M, st, g = 50, gy = 38) => M.flatMap((row, i) => row.map((v, j) => box(k + i + j, v, cx + (j - (row.length - 1) / 2) * g, y0 + i * gy, st || (v === "0" ? "muted" : "default"))));

  // 圖 1：相似矩陣特徵值相同、特徵向量不同（A = [4 1; 2 3]、S = [1 1; 1 2]）
  figure("sim-eigvec", () => ({
    width: 640, height: 300,
    nodes: [].concat(
      mat("A", 240, 56, [["4", "1"], ["2", "3"]]),
      mat("B", 470, 56, [["5", "4"], ["0", "2"]]),
      [box("e1", "5、2", 240, 160, "found", 120), box("e2", "5、2", 470, 160, "found", 120),
        box("v1", "(1, 1)", 240, 204, "compare", 120), box("v2", "(1, 0)", 470, 204, "new", 120),
        box("u1", "(−1, 2)", 240, 248, "compare", 120), box("u2", "(−4, 3)", 470, 248, "new", 120)]),
    labels: [
      { id: "tA", x: 240, y: 26, text: "A", cls: "title" }, { id: "tB", x: 470, y: 26, text: "B = S⁻¹AS，S = [1 1; 1 2]", cls: "title" },
      { id: "r1", x: 20, y: 160, text: "特徵值", anchor: "start" },
      { id: "r2", x: 20, y: 204, text: "λ = 5 的特徵向量", anchor: "start" },
      { id: "r3", x: 20, y: 248, text: "λ = 2 的特徵向量", anchor: "start" },
      { id: "s1", x: 355, y: 160, text: "相同", cls: "ok" },
      { id: "s2", x: 355, y: 204, text: "S⁻¹ →" }, { id: "s3", x: 355, y: 248, text: "S⁻¹ →" },
      { id: "ft", x: 320, y: 286, text: "B 的特徵向量 = S⁻¹ ×（A 的特徵向量）：S⁻¹(1, 1) = (1, 0)、S⁻¹(−1, 2) = (−4, 3)" },
    ],
  }));

  // 圖 2：不變量篩子——每一列從左往右比，第一個「不同」才分得出不相似
  figure("sim-sieve", () => {
    const heads = ["trace、det", "特徵多項式", "幾何重數", "最小多項式", "rank(A−λI)²"];
    const rows = [
      ["(a) diag(1, 2, 3) 與 6 ⊕ 旋轉", 1],
      ["(b) [1 1; 0 1] 與 I₂", 2],
      ["(c) J₂ ⊕ J₂ 與 J₃ ⊕ J₁（4×4）", 3],
      ["(d) J₃⊕J₃⊕J₁ 與 J₃⊕J₂⊕J₂（7×7）", 4],
    ];
    const X0 = 300, DX = 88, nodes = [], labels = [];
    heads.forEach((h, k) => labels.push({ id: "h" + k, x: X0 + k * DX, y: 28, text: h, cls: "title" }));
    rows.forEach(([name, first], r) => {
      const y = 70 + r * 46;
      labels.push({ id: "n" + r, x: 14, y, text: name, anchor: "start" });
      heads.forEach((_, k) => nodes.push(box(`c${r}${k}`, k < first ? "相同" : k === first ? "不同" : "—", X0 + k * DX, y, k < first ? "found" : k === first ? "removed" : "muted", 74, 30)));
    });
    labels.push({ id: "f1", x: 350, y: 262, text: "J₂、J₃ 指特徵值 0 的 Jordan 區塊；第一個紅格就是能分出「不相似」的最弱工具" });
    return { width: 700, height: 280, nodes, labels };
  });

  // 圖 3：判斷兩矩陣是否相似的流程
  figure("sim-flow", () => {
    const L = 170, R = 500, W = 260, Y = [40, 110, 180, 250, 320];
    const nodes = [
      box("s1", "① trace、det、rank", L, Y[0], "compare", W, 40),
      box("s2", "② 特徵多項式", L, Y[1], "compare", W, 40),
      box("s3", "③ 有重根嗎？", L, Y[2], "compare", W, 40),
      box("s4", "④ 每個重根的 rank(A − λI)ᵏ", L, Y[3], "compare", W, 40),
      box("ok", "全部相同 → 相似", L, Y[4], "found", W, 40),
      box("x1", "不同 → 不相似", R, Y[0], "removed", 200, 40),
      box("x2", "不同 → 不相似", R, Y[1], "removed", 200, 40),
      box("y3", "沒有 → 相似", R, Y[2], "found", 200, 40),
      box("x4", "不同 → 不相似", R, Y[3], "removed", 200, 40),
    ];
    const edges = [["s1", "s2"], ["s2", "s3"], ["s3", "s4"], ["s4", "ok"], ["s1", "x1"], ["s2", "x2"], ["s3", "y3"], ["s4", "x4"]]
      .map(([a, b]) => ({ from: a, to: b, directed: true, state: b.startsWith("x") ? "removed" : b === "y3" || b === "ok" ? "found" : "default" }));
    const labels = [
      { id: "a1", x: L + 8, y: 75, text: "相同", anchor: "start" }, { id: "a2", x: L + 8, y: 145, text: "相同", anchor: "start" },
      { id: "a3", x: L + 8, y: 215, text: "有", anchor: "start" }, { id: "a4", x: L + 8, y: 285, text: "相同", anchor: "start" },
      { id: "n4", x: 620, y: 320, text: "n ≤ 3 時 ④ 只要 k = 1", anchor: "end" },
    ];
    return { width: 640, height: 345, nodes, edges, labels };
  });
})();
