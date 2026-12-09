/* =====================================================================
   Least Squares Problems（最小平方法）主題的視覺化
   - ls-fit : 輸入 3～6 個資料點，逐步建 A、b，算 AᵀA、Aᵀb，解正規方程式，
              畫出擬合直線／拋物線、垂直殘差與誤差平方和（BigInt 分數精確計算）
   - 靜態圖：擬合與殘差、投影的幾何、解不唯一時的解集合
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/linear-algebra/least-squares.c 原封不動取出
  const CODE = [
    "void buildPoly(const Frac t[], const Frac y[], int m, int n) {",
    "  for (int i = 0; i < m; i++) {",
    "    Frac p = frac(1, 1);                       /* t_i 的 0 次方 = 1：常數項那一行 */",
    "    for (int j = 0; j < n; j++) { A[i][j] = p; p = fmul(p, t[i]); }",
    "    b[i] = y[i];                               /* 右邊放觀測值 y_i */",
    "  }",
    "}",
    "void normalEquations(int m, int n) {",
    "  for (int i = 0; i < n; i++) {",
    "    for (int j = 0; j < n; j++) {",
    "      Frac s = frac(0, 1);",
    "      for (int k = 0; k < m; k++) s = fadd(s, fmul(A[k][i], A[k][j]));   /* 第 i 行 · 第 j 行 */",
    "      N[i][j] = s;",
    "    }",
    "    Frac s = frac(0, 1);",
    "    for (int k = 0; k < m; k++) s = fadd(s, fmul(A[k][i], b[k]));       /* 第 i 行 · b */",
    "    N[i][n] = s;",
    "  }",
    "}",
    "int solveNormal(int n, Frac x[]) {",
    "  int r = 0;",
    "  for (int c = 0; c < n; c++) {",
    "    int p = r;",
    "    while (p < n && isZero(N[p][c])) p++;      /* 找 pivot */",
    "    if (p == n) continue;                      /* 沒有 pivot：AᵀA 不可逆 */",
    "    for (int j = 0; j <= n; j++) { Frac t = N[r][j]; N[r][j] = N[p][j]; N[p][j] = t; }",
    "    Frac piv = N[r][c];",
    "    for (int j = 0; j <= n; j++) N[r][j] = fdiv(N[r][j], piv);",
    "    for (int i = 0; i < n; i++)",
    "      if (i != r && !isZero(N[i][c])) {",
    "        Frac f = N[i][c];",
    "        for (int j = 0; j <= n; j++) N[i][j] = fsub(N[i][j], fmul(f, N[r][j]));",
    "      }",
    "    r++;",
    "  }",
    "  if (r < n) return 0;                         /* A 的行線性相依：最小平方解有無限多個 */",
    "  for (int i = 0; i < n; i++) x[i] = N[i][n];",
    "  return 1;",
    "}",
    "Frac residual(int m, int n, const Frac x[], Frac p[], Frac e[]) {",
    "  Frac sse = frac(0, 1);",
    "  for (int i = 0; i < m; i++) {",
    "    Frac s = frac(0, 1);",
    "    for (int j = 0; j < n; j++) s = fadd(s, fmul(A[i][j], x[j]));",
    "    p[i] = s;                                  /* 擬合值：b 投影到 C(A) 的第 i 個分量 */",
    "    e[i] = fsub(b[i], s);                      /* 殘差：垂直於 C(A) */",
    "    sse = fadd(sse, fmul(e[i], e[i]));",
    "  }",
    "  return sse;",
    "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const LN = {
    build: [ln("void buildPoly"), ln("Frac p = frac(1, 1);"), ln("A[i][j] = p; p = fmul"), ln("b[i] = y[i];")],
    ata: [ln("void normalEquations"), ln("/* 第 i 行 · 第 j 行 */"), ln("N[i][j] = s;")],
    atb: [ln("/* 第 i 行 · b */"), ln("N[i][n] = s;")],
    pivot: [ln("while (p < n && isZero(N[p][c])) p++;"), ln("Frac piv = N[r][c];"), ln("N[r][j] = fdiv(N[r][j], piv);")],
    elim: [ln("Frac f = N[i][c];"), ln("N[i][j] = fsub(N[i][j]")],
    none: ln("if (p == n) continue;"),
    fail: ln("if (r < n) return 0;"),
    sol: [ln("x[i] = N[i][n];"), ln("return 1;")],
    proj: [ln("s = fadd(s, fmul(A[i][j], x[j]));"), ln("p[i] = s;")],
    res: [ln("e[i] = fsub(b[i], s);"), ln("sse = fadd(sse, fmul(e[i], e[i]));")],
    sse: ln("return sse;"),
  };

  // ---------- BigInt 分數（精確計算，不怕溢位）----------
  const babs = (a) => (a < 0n ? -a : a);
  const bgcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a || 1n; };
  const F = (n, d = 1n) => { n = BigInt(n); d = BigInt(d); if (d < 0n) { n = -n; d = -d; } const g = bgcd(n, d); return { n: n / g, d: d / g }; };
  const add = (x, y) => F(x.n * y.d + y.n * x.d, x.d * y.d);
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const isZ = (x) => x.n === 0n;
  const num = (x) => Number(x.n) / Number(x.d);
  const S = (x) => (x.d === 1n ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  // 格子裡放得下就寫分數，太長改寫小數近似
  const SB = (x) => {
    const s = S(x), v = num(x), a = Math.abs(v);
    return s.length <= 6 ? s : "≈" + v.toFixed(a < 1 ? 2 : a < 100 ? 1 : 0).replace("-", "−");
  };
  // 說明文字：分數太長（超過 9 個字元）改寫成小數近似
  const SC = (x) => { const s = S(x); return s.length <= 9 ? s : num(x).toFixed(3).replace("-", "−"); };
  const EQ = (x, bold) => { const s = SC(x), v = bold ? `<b>${s}</b>` : s; return (s === S(x) ? "= " : "≈ ") + v; };
  // 圖上的方程式：係數太長時寫小數，避免超出座標圖
  const SE = (x) => { const s = S(x); return x.d === 1n || s.length <= 5 ? s : num(x).toFixed(2); };
  const SUP = ["", "", "²"];

  function parse(text) {
    const parts = text.trim().split(/\s*;\s*/).filter(Boolean);
    if (parts.length < 3 || parts.length > 6) return "請輸入 3～6 個資料點，格式「t,y」，點與點之間用分號 ; 隔開，例如 0,1; 1,3; 2,4。";
    const pts = [];
    for (const p of parts) {
      const toks = p.split(/[\s,]+/).filter(Boolean);
      if (toks.length !== 2) return `「${esc(p)}」不是一個點：每個點要寫成「t,y」兩個數。`;
      const v = [];
      for (const t of toks) {
        const m = /^(-?\d+)(?:\/(\d+))?$/.exec(t);
        if (!m) return `「${esc(t)}」不是整數或分數（例如 3、-2、1/2）。`;
        const nn = +m[1], d = m[2] ? +m[2] : 1;
        if (d === 0) return "分母不能是 0。";
        if (d > 9) return "分數的分母請不要超過 9，畫面才放得下。";
        v.push(F(nn, d));
      }
      if (Math.abs(num(v[0])) > 10 || Math.abs(num(v[1])) > 20) return "t 請在 −10～10、y 請在 −20～20 之間，圖才畫得清楚。";
      pts.push(v);
    }
    return pts;
  }

  register("ls-fit", function (root) {
    const W = 880, H = 440;
    const player = new Player(root, {
      title: "Least Squares Fit 最小平方擬合",
      width: W, height: H, code: CODE, wide: true,
      legend: [["compare", "資料點 (tᵢ, yᵢ)"], ["active", "正在計算"], ["new", "剛算出"], ["found", "擬合曲線／擬合值"], ["removed", "殘差 eᵢ"]],
    });

    // 版面：左邊是座標圖，右邊上方 [A | b | p | e]，下方 [AᵀA | Aᵀb | x̂]
    const PX0 = 70, PX1 = 400, PY0 = 50, PY1 = 380;
    const CW = 60, CH = 26, GX = 64, GY = 30, MX = 470;
    const colX = (j) => MX + j * GX;
    const BX = colX(3) + 12, PXc = BX + 76, EX = PXc + 76;
    const rowY = (i) => 80 + i * GY, lowY = (i) => 300 + i * GY;

    function run(pts, n) {
      const m = pts.length, tag = Math.random().toString(36).slice(2, 6);
      const t = pts.map((p) => p[0]), y = pts.map((p) => p[1]);
      // 先完整算一次，決定座標範圍（整段動畫範圍固定，點才不會跳）
      const A = t.map((ti) => { const row = []; let p = F(1); for (let j = 0; j < n; j++) { row.push(p); p = mul(p, ti); } return row; });
      const ATA = [], ATb = [];
      for (let i = 0; i < n; i++) {
        ATA.push([]);
        for (let j = 0; j < n; j++) { let s = F(0); for (let k = 0; k < m; k++) s = add(s, mul(A[k][i], A[k][j])); ATA[i].push(s); }
        let s = F(0); for (let k = 0; k < m; k++) s = add(s, mul(A[k][i], y[k])); ATb.push(s);
      }

      const tv = t.map(num), yv = y.map(num);
      let tmin = Math.min(...tv), tmax = Math.max(...tv);
      if (tmax - tmin < 1e-9) { tmin -= 1; tmax += 1; }
      const tp = (tmax - tmin) * 0.08; tmin -= tp; tmax += tp;

      // 解 [AᵀA | Aᵀb]（Gauss–Jordan，和 solveNormal() 同一個做法），每一步都記下來
      const Nm = ATA.map((row, i) => row.concat([ATb[i]]));
      const steps = [];
      let r = 0;
      for (let c = 0; c < n; c++) {
        let p = r; while (p < n && isZ(Nm[p][c])) p++;
        if (p === n) { steps.push({ kind: "none", c, snap: Nm.map((x) => x.slice()) }); continue; }
        [Nm[r], Nm[p]] = [Nm[p], Nm[r]];
        const piv = Nm[r][c];
        Nm[r] = Nm[r].map((x) => div(x, piv));
        const elim = [];
        for (let i = 0; i < n; i++) if (i !== r && !isZ(Nm[i][c])) {
          const f = Nm[i][c]; elim.push(i);
          Nm[i] = Nm[i].map((x, j) => sub(x, mul(f, Nm[r][j])));
        }
        steps.push({ kind: "pivot", c, r, p, piv, elim, snap: Nm.map((x) => x.slice()) });
        r++;
      }
      const ok = r === n;
      const x = ok ? Nm.map((row) => row[n]) : null;
      const fit = (tt) => { let s = 0, pw = 1; for (let j = 0; j < n; j++) { s += num(x[j]) * pw; pw *= tt; } return s; };
      const P = ok ? A.map((row) => row.reduce((s, a, j) => add(s, mul(a, x[j])), F(0))) : null;
      const E = ok ? y.map((yi, i) => sub(yi, P[i])) : null;

      let ys = yv.slice();
      const SAMP = 28, samples = [];
      if (ok) for (let k = 0; k <= SAMP; k++) { const tt = tmin + (tmax - tmin) * k / SAMP; samples.push([tt, fit(tt)]); ys.push(fit(tt)); }
      let ymin = Math.min(...ys), ymax = Math.max(...ys);
      if (ymax - ymin < 1e-9) { ymin -= 1; ymax += 1; }
      const yp = (ymax - ymin) * 0.08; ymin -= yp; ymax += yp;
      const sx = (tt) => PX0 + (tt - tmin) / (tmax - tmin) * (PX1 - PX0);
      const sy = (yy) => PY1 - (yy - ymin) / (ymax - ymin) * (PY1 - PY0);

      const eqText = () => {
        const names = ["", "t", "t²"];
        let s = "y = ";
        x.forEach((c, j) => {
          if (isZ(c) && j > 0) return;
          const neg = c.n < 0n, a = F(babs(c.n), c.d);
          let as = (a.n === 1n && a.d === 1n && j > 0) ? "" : SE(a);
          if (j > 0 && as.includes("/")) as = "(" + as + ")";   // (7/5)t，避免看成 7/(5t)
          if (s === "y = ") s += (neg ? "−" : "") + as + names[j];
          else s += (neg ? " − " : " + ") + as + names[j];
        });
        return s;
      };

      // ---------- 組一個 frame ----------
      function frame(caption, line, o = {}) {
        const nodes = [], edges = [], labels = [];
        const dot = (id, xx, yy) => nodes.push({ id: id + tag, label: "", x: xx, y: yy, r: 0.5, state: "muted" });
        // 座標軸與刻度
        dot("ax0", PX0, PY1); dot("ax1", PX1, PY1); dot("ay1", PX0, PY0);
        edges.push({ from: "ax0" + tag, to: "ax1" + tag, state: "muted" }, { from: "ax0" + tag, to: "ay1" + tag, state: "muted" });
        if (ymin < 0 && ymax > 0) { dot("z0", PX0, sy(0)); dot("z1", PX1, sy(0)); edges.push({ from: "z0" + tag, to: "z1" + tag, state: "muted", dashed: true }); labels.push({ id: "yz", x: PX0 - 8, y: sy(0), text: "0", anchor: "end" }); }
        const tk = (v) => String(Math.round(v * 100) / 100).replace("-", "−");
        const tmn = Math.min(...tv), tmx = Math.max(...tv);
        labels.push({ id: "tx0", x: sx(tmn), y: PY1 + 18, text: "t = " + tk(tmn) });
        if (tmx > tmn) labels.push({ id: "tx1", x: sx(tmx), y: PY1 + 18, text: tk(tmx) });
        const ymn = Math.min(...yv), ymx = Math.max(...yv);   // 刻度標在資料的最小、最大 y
        if (!(ymin < 0 && ymax > 0 && Math.abs(sy(ymn) - sy(0)) < 14)) labels.push({ id: "yt0", x: PX0 - 8, y: sy(ymn), text: tk(ymn), anchor: "end" });
        if (ymx > ymn && !(ymin < 0 && ymax > 0 && Math.abs(sy(ymx) - sy(0)) < 14)) labels.push({ id: "yt1", x: PX0 - 8, y: sy(ymx), text: tk(ymx), anchor: "end" });
        labels.push({ id: "plotT", x: (PX0 + PX1) / 2, y: 22, text: o.curve ? eqText() : `${m} 個資料點，模型 ${n === 2 ? "y = C + Dt" : "y = C + Dt + Et²"}`, cls: o.curve ? "strong" : "title" });
        // 擬合曲線
        if (o.curve) {
          if (n === 2) { dot("c0", sx(tmin), sy(fit(tmin))); dot("c1", sx(tmax), sy(fit(tmax))); edges.push({ from: "c0" + tag, to: "c1" + tag, state: "found" }); }
          else {
            samples.forEach(([tt, yy], k) => dot("c" + k, sx(tt), sy(yy)));
            // 端點圓會把線段兩端各裁掉一點，相鄰線段之間會出現縫；改成每段跨兩格、互相重疊
            for (let k = 0; k < SAMP; k++) edges.push({ from: "c" + k + tag, to: "c" + Math.min(k + 2, SAMP) + tag, state: "found" });
          }
        }
        // 殘差：資料點到擬合值的垂直線段
        (o.resid || []).forEach((i) => {
          nodes.push({ id: "fp" + i + tag, label: "", x: sx(tv[i]), y: sy(num(P[i])), r: 4, state: "found" });
          if (!isZ(E[i])) edges.push({ from: "pt" + i + tag, to: "fp" + i + tag, state: "removed" });
        });
        tv.forEach((tt, i) => nodes.push({ id: "pt" + i + tag, label: "", x: sx(tt), y: sy(yv[i]), r: 6, state: (o.ptSt && o.ptSt[i]) || "compare" }));

        // 右側矩陣
        const cell = (id, label, xx, yy, st) => nodes.push({ id: id + tag, label, shape: "box", x: xx, y: yy, w: CW, h: CH, state: st || "default" });
        const cs = o.cells || {};
        labels.push({ id: "hA", x: (colX(0) + colX(n - 1)) / 2, y: 52, text: "A", cls: "title" }, { id: "hb", x: BX, y: 52, text: "b", cls: "title" });
        if (o.showA) {
          A.forEach((row, i) => { row.forEach((a, j) => cell("A" + i + j, S(a), colX(j), rowY(i), cs["A" + i + j] || (j === 0 ? "muted" : "default"))); cell("b" + i, SB(y[i]), BX, rowY(i), cs["b" + i]); });
        }
        if (o.resid) {
          labels.push({ id: "hp", x: PXc, y: 52, text: "p = Ax̂", cls: "title" }, { id: "he", x: EX, y: 52, text: "e = b − p", cls: "title" });
          o.resid.forEach((i) => { cell("p" + i, SB(P[i]), PXc, rowY(i), cs["p" + i] || "found"); cell("e" + i, SB(E[i]), EX, rowY(i), cs["e" + i] || "removed"); });
        }
        if (o.N) {
          labels.push({ id: "hN", x: (colX(0) + colX(n - 1)) / 2, y: lowY(0) - 28, text: o.solving ? "[AᵀA | Aᵀb] 化簡中" : "AᵀA", cls: "title" });
          labels.push({ id: "hc", x: BX, y: lowY(0) - 28, text: "Aᵀb", cls: "title" });
          for (let i = 0; i < n; i++) for (let j = 0; j <= n; j++) {
            const v = o.N[i] && o.N[i][j];
            if (v) cell("N" + i + j, SB(v), j < n ? colX(j) : BX, lowY(i), cs["N" + i + j]);
            else cell("N" + i + j, "", j < n ? colX(j) : BX, lowY(i), "ghost");
          }
        }
        if (o.showX) {
          labels.push({ id: "hx", x: PXc, y: lowY(0) - 28, text: "x̂", cls: "title" });
          ["C", "D", "E"].slice(0, n).forEach((nm, i) => { cell("x" + i, SB(x[i]), PXc, lowY(i), "found"); labels.push({ id: "xn" + i, x: PXc + 38, y: lowY(i), text: nm, anchor: "start" }); });
        }
        (o.info || []).forEach((tx, k) => labels.push({ id: "in" + k, x: MX - 30, y: 408 + k * 22, text: tx[0], cls: tx[1] || "", anchor: "start" }));
        return { nodes, edges, labels, caption, line };
      }

      const rec = new Recorder();
      const blankN = () => Array.from({ length: n }, () => Array(n + 1).fill(null));
      const curN = blankN();
      const modelName = n === 2 ? "直線 y = C + Dt" : "拋物線 y = C + Dt + Et²";
      rec.push(frame(`${m} 個資料點，要找${modelName}。每個點代進去就是一條方程式，共 ${m} 條、只有 ${n} 個未知數；除非點剛好全落在同一條${n === 2 ? "直線" : "拋物線"}上，否則 Ax = b <b>無解</b>，只能找「誤差平方和最小」的 x̂。`, null));
      const colNames = n === 2 ? "1、tᵢ" : "1、tᵢ、tᵢ²";
      rec.push(frame(`建 A、b：第 i 列是第 i 個點的方程式，A 的各行依序放 ${colNames}（第 1 行全是 1，對應常數項 C）；b 放觀測值 yᵢ。A 是 ${m}×${n}，b 落在 C(A) 外面就無解。`, LN.build, { showA: true }));

      // AᵀA：只算上三角，對稱位置一起填
      const SIG = (i, j) => { const k = i + j; return k === 0 ? `${m}（點的個數）` : `Σtᵢ${SUP[k] || (k === 3 ? "³" : "⁴")}`; };
      for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
        curN[i][j] = ATA[i][j]; curN[j][i] = ATA[j][i];
        const cells = {}; for (let k = 0; k < m; k++) { cells["A" + k + i] = "active"; cells["A" + k + j] = "active"; }
        cells["N" + i + j] = "new"; cells["N" + j + i] = "new";
        rec.push(frame(`(AᵀA)<sub>${i + 1}${j + 1}</sub> = A 第 ${i + 1} 行 · 第 ${j + 1} 行 = ${SIG(i, j)} = <b>${S(ATA[i][j])}</b>${i !== j ? `；AᵀA 對稱，(${j + 1},${i + 1}) 也是它` : ""}。`, LN.ata, { showA: true, N: curN, cells }));
      }
      for (let i = 0; i < n; i++) {
        curN[i][n] = ATb[i];
        const cells = { ["N" + i + n]: "new" }; for (let k = 0; k < m; k++) { cells["A" + k + i] = "active"; cells["b" + k] = "active"; }
        const nm = i === 0 ? "Σyᵢ" : i === 1 ? "Σtᵢyᵢ" : "Σtᵢ²yᵢ";
        rec.push(frame(`(Aᵀb)<sub>${i + 1}</sub> = A 第 ${i + 1} 行 · b = ${nm} = <b>${S(ATb[i])}</b>。${i === n - 1 ? `正規方程式 AᵀA x̂ = Aᵀb 只剩 ${n}×${n}，一定有解。` : ""}`, LN.atb, { showA: true, N: curN, cells }));
      }
      // 解正規方程式
      steps.forEach((st) => {
        if (st.kind === "none") {
          const cells = {}; for (let i = 0; i < n; i++) cells["N" + i + st.c] = "removed";
          rec.push(frame(`第 ${st.c + 1} 行找不到 pivot：AᵀA <b>不可逆</b>。`, LN.none, { showA: true, N: st.snap, solving: true, cells }));
          return;
        }
        const cells = { ["N" + st.r + st.c]: "active" };
        st.elim.forEach((i) => { for (let j = 0; j <= n; j++) cells["N" + i + j] = "new"; });
        const sw = st.p !== st.r ? `先交換第 ${st.r + 1}、${st.p + 1} 列，` : "";
        rec.push(frame(`解 [AᵀA | Aᵀb] 的第 ${st.c + 1} 行：${sw}以 ${S(st.piv)} 為 pivot，整列除以它${st.elim.length ? `，再把第 ${st.elim.map((i) => i + 1).join("、")} 列在這一行消成 0` : ""}。`, st.elim.length ? LN.pivot.concat(LN.elim) : LN.pivot, { showA: true, N: st.snap, solving: true, cells }));
      });
      const zeroRows = () => { const c = {}; for (let i = r; i < n; i++) for (let j = 0; j <= n; j++) c["N" + i + j] = "removed"; return c; };
      if (!ok) {
        const why = n === 2 ? "所有 tᵢ 都相同，常數行和 t 行成比例" : "不同的 tᵢ 少於 3 個，三行線性相依";
        rec.push(frame(`AᵀA 不可逆（rank &lt; ${n}），因為 A 的行<b>線性相依</b>：${why}。這時正規方程式仍然有解，但有<b>無限多個</b>最小平方解，選不出唯一的${n === 2 ? "直線" : "拋物線"}。請換一組 t 值。`, LN.fail,
          { showA: true, N: Nm, solving: true, cells: zeroRows(), info: [["AᵀA 不可逆：最小平方解不唯一", "warn"], [`rank A < ${n}，A 的行線性相依`, ""]] }));
        return rec.frames;
      }
      rec.push(frame(`左半化成 I，右邊那一行就是 x̂。最佳${n === 2 ? "直線" : "拋物線"}：<b>${eqText()}</b>。`, LN.sol, { showA: true, N: Nm, solving: true, showX: true, curve: true }));
      // 殘差一個一個畫
      const shown = [];
      for (let i = 0; i < m; i++) {
        shown.push(i);
        const ptSt = { [i]: "active" }, cells = { ["p" + i]: "new", ["e" + i]: isZ(E[i]) ? "found" : "removed", ["b" + i]: "active" };
        const ei = isZ(E[i]) ? "剛好在曲線上，殘差 0" : `殘差 e${i + 1} = yᵢ − pᵢ ${EQ(E[i], true)}（${E[i].n > 0n ? "點在曲線上方" : "點在曲線下方"}）`;
        rec.push(frame(`第 ${i + 1} 點 t = ${S(t[i])}：擬合值 p${i + 1} = (Ax̂)<sub>${i + 1}</sub> ${EQ(P[i])}，${ei}。紅色虛線是<b>垂直</b>距離，不是點到線的最短距離。`, i === 0 ? LN.proj.concat(LN.res) : LN.res,
          { showA: true, N: ATA.map((row, k) => row.concat([ATb[k]])), showX: true, curve: true, resid: shown.slice(), ptSt, cells }));
      }
      const sse = E.reduce((s, e) => add(s, mul(e, e)), F(0));
      const sumE = E.reduce((s, e) => add(s, e), F(0));
      const sumTE = E.reduce((s, e, i) => add(s, mul(e, t[i])), F(0));
      const long = E.some((e) => S(e).length > 7);
      const terms = long ? "e₁² + ⋯ + e" + "₁₂₃₄₅₆"[m - 1] + "²" : E.map((e) => (e.n < 0n || e.d !== 1n ? `(${S(e)})²` : `${S(e)}²`)).join(" + ");
      rec.push(frame(`誤差平方和 ‖e‖² = ${terms} ${EQ(sse, true)}，這是所有${n === 2 ? "直線" : "拋物線"}裡最小的。驗算 Aᵀe = 0：Σeᵢ = ${S(sumE)}、Σtᵢeᵢ = ${S(sumTE)}${isZ(sse) ? "；誤差 0 代表 b 本來就在 C(A) 裡，Ax = b 有解。" : "，殘差和 A 的每一行都垂直。"}`, LN.sse,
        { showA: true, N: ATA.map((row, k) => row.concat([ATb[k]])), showX: true, curve: true, resid: shown.slice(),
          info: [[`‖e‖² ${EQ(sse)}`, "strong"], [`Aᵀe = 0：Σeᵢ = ${S(sumE)}，Σtᵢeᵢ = ${S(sumTE)}`, isZ(sumE) && isZ(sumTE) ? "ok" : "warn"]] }));
      return rec.frames;
    }

    let model = 2;
    const PRESETS = {
      "直線示範": ["0,1; 1,3; 2,4; 3,4", 2],
      "共線（誤差 0）": ["-1,-1; 0,1; 1,3; 2,5", 2],
      "拋物線（ncu-113-math-10）": ["0,0; 1,2; 3,2; 4,5", 3],
      "離群點（nycu-113-math-8）": ["0,20; 1,0; 2,0; 3,0", 3],
      "t 全相同": ["2,1; 2,3; 2,5", 2],
    };
    const input = ui.input(player, { placeholder: "例如 0,1; 1,3; 2,4", value: PRESETS["直線示範"][0], width: 230 });
    const showErr = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const pts = parse(input.value);
      if (typeof pts === "string") return showErr(pts);
      player.load(run(pts, model));
    };
    ui.button(player, "擬合", go);
    const tog = ui.button(player, "模型：直線", () => { model = model === 2 ? 3 : 2; tog.textContent = model === 2 ? "模型：直線" : "模型：拋物線"; go(); }, "ghost");
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => {
      input.value = PRESETS[k][0]; model = PRESETS[k][1]; tog.textContent = model === 2 ? "模型：直線" : "模型：拋物線"; go();
    }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run(parse(PRESETS["直線示範"][0]), 2);
    demo[0].caption = iconHTML("play") + " 按播放看示範：4 個點 (0,1)、(1,3)、(2,4)、(3,4) 找最佳直線，逐步建 A、b，算 AᵀA、Aᵀb，解出 x̂，再畫出每個點的殘差。也可以自己輸入 3～6 個點（t,y 用分號隔開），按「模型」切換直線／拋物線。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const pt = (id, x, y, st, r) => ({ id, label: "", x, y, r: r || 0.5, state: st || "muted" });

  // 圖 1：4 個點的最佳直線與垂直殘差
  figure("least-squares-fit-residual", () => {
    const U = 52, OX = 90, OY = 280;
    const P = (t, y) => [OX + t * 80, OY - y * U];
    const nodes = [], edges = [], labels = [];
    const add = (id, t, y, st, r) => { const [a, b] = P(t, y); nodes.push(pt(id, a, b, st, r)); };
    add("ax0", 0, 0); add("ax1", 3.6, 0); add("ay0", 0, -0.3); add("ay1", 0, 4.6);
    edges.push({ from: "ax0", to: "ax1", state: "muted" }, { from: "ay0", to: "ay1", state: "muted" });
    add("l0", -0.3, 1.2); add("l1", 3.4, 4.9);
    edges.push({ from: "l0", to: "l1", state: "found" });
    const data = [[0, 1], [1, 3], [2, 4], [3, 4]], fitv = [1.5, 2.5, 3.5, 4.5], ev = ["−1/2", "+1/2", "+1/2", "−1/2"];
    data.forEach(([t, y], i) => {
      add("f" + i, t, fitv[i], "found", 4); add("d" + i, t, y, "compare", 6);
      edges.push({ from: "d" + i, to: "f" + i, state: "removed" });
      // 殘差標籤放在資料點外側（點在線上方就標在上面），避免壓到直線
      const [a, b] = P(t, y + (y > fitv[i] ? 0.4 : -0.4));
      labels.push({ id: "e" + i, x: a, y: b, text: "e" + (i + 1) + " = " + ev[i] });
      const [c] = P(t, 0); labels.push({ id: "t" + i, x: c, y: OY + 18, text: String(t) });
    });
    labels.push({ id: "yl", x: OX - 10, y: OY - 4 * U, text: "4", anchor: "end" }, { id: "y0", x: OX - 10, y: OY, text: "0", anchor: "end" });
    labels.push({ id: "eq", x: 420, y: 40, text: "y = 3/2 + t", cls: "strong", anchor: "start" });
    labels.push(
      { id: "n1", x: 420, y: 80, text: "藍點：資料 (tᵢ, yᵢ)", anchor: "start" },
      { id: "n2", x: 420, y: 106, text: "綠線：最佳直線，綠點是擬合值 pᵢ", anchor: "start" },
      { id: "n3", x: 420, y: 132, text: "紅虛線：殘差 eᵢ = yᵢ − pᵢ", anchor: "start" },
      { id: "n4", x: 420, y: 176, text: "‖e‖² = 1/4 × 4 = 1（最小）", anchor: "start", cls: "ok" },
      { id: "n5", x: 420, y: 202, text: "殘差量的是「垂直」距離", anchor: "start" },
      { id: "n6", x: 420, y: 228, text: "Σeᵢ = 0、Σtᵢeᵢ = 0", anchor: "start" },
    );
    return { width: 640, height: 320, nodes, edges, labels };
  });

  // 圖 2：b 投影到 C(A)，e 垂直於平面
  figure("least-squares-projection", () => {
    const nodes = [], edges = [], labels = [];
    // 平面（斜放的平行四邊形）
    const c = [[40, 250], [300, 250], [380, 170], [120, 170]];
    c.forEach(([x, y], i) => nodes.push(pt("c" + i, x, y)));
    for (let i = 0; i < 4; i++) edges.push({ from: "c" + i, to: "c" + ((i + 1) % 4), state: "muted" });
    nodes.push(pt("O", 110, 225, "default", 4), pt("b", 260, 60, "compare", 5), pt("p", 260, 205, "found", 5), pt("q", 175, 190, "active", 4));
    edges.push({ from: "O", to: "b", state: "compare", directed: true });
    edges.push({ from: "O", to: "p", state: "found", directed: true });
    edges.push({ from: "b", to: "p", state: "removed" });
    edges.push({ from: "b", to: "q", state: "active", dashed: true });
    // 直角記號
    nodes.push(pt("r1", 260, 190), pt("r2", 247, 186), pt("r3", 247, 201));
    edges.push({ from: "r1", to: "r2", state: "muted" }, { from: "r2", to: "r3", state: "muted" });
    labels.push(
      { id: "lC", x: 44, y: 266, text: "C(A)", cls: "strong", anchor: "start" },
      { id: "lO", x: 100, y: 236, text: "0", anchor: "end" },
      { id: "lb", x: 272, y: 56, text: "b", cls: "strong", anchor: "start" },
      { id: "lp", x: 272, y: 214, text: "p = Ax̂", cls: "strong", anchor: "start" },
      { id: "le", x: 270, y: 130, text: "e = b − Ax̂", anchor: "start" },
      { id: "lq", x: 160, y: 202, text: "Ax", anchor: "end" },
      { id: "n1", x: 410, y: 60, text: "b 不在平面 C(A) 上：Ax = b 無解", anchor: "start" },
      { id: "n2", x: 410, y: 96, text: "平面上離 b 最近的點是投影 p", anchor: "start" },
      { id: "n3", x: 410, y: 122, text: "此時 e 垂直於整個 C(A)", anchor: "start", cls: "ok" },
      { id: "n4", x: 410, y: 148, text: "⇔ Aᵀe = 0 ⇔ AᵀAx̂ = Aᵀb", anchor: "start", cls: "ok" },
      { id: "n5", x: 410, y: 184, text: "橘色：平面上其他點 Ax", anchor: "start" },
      { id: "n6", x: 410, y: 210, text: "‖b − Ax‖² = ‖e‖² + ‖p − Ax‖²", anchor: "start" },
      { id: "n7", x: 410, y: 236, text: "一定比 ‖e‖² 大（畢氏定理）", anchor: "start" },
    );
    return { width: 680, height: 280, nodes, edges, labels };
  });

  // 圖 3：A 的行相依時，最小平方解是一整條直線
  figure("least-squares-solution-set", () => {
    const U = 70, OX = 170, OY = 190;
    const P = (a, b) => [OX + a * U, OY - b * U];
    const nodes = [], edges = [], labels = [];
    const add = (id, a, b, st, r) => { const [x, y] = P(a, b); nodes.push(pt(id, x, y, st, r)); };
    add("ax0", -1.8, 0); add("ax1", 3.6, 0); add("ay0", 0, -1.3); add("ay1", 0, 2.4);
    edges.push({ from: "ax0", to: "ax1", state: "muted" }, { from: "ay0", to: "ay1", state: "muted" });
    add("s0", -0.6, 1.8); add("s1", 3.4, -0.2);
    edges.push({ from: "s0", to: "s1", state: "compare" });
    add("n0", -1.7, 0.85); add("n1", 2.4, -1.2);
    edges.push({ from: "n0", to: "n1", state: "muted", dashed: true });
    add("r0", -0.5, -1.0); add("r1", 1.1, 2.2);
    edges.push({ from: "r0", to: "r1", state: "visited", dashed: true });
    add("O", 0, 0, "default", 3);
    add("m", 0.6, 1.2, "found", 6); add("a", 3, 0, "active", 5); add("c", 1, 1, "active", 5);
    edges.push({ from: "O", to: "m", state: "found", directed: true });
    const L = (id, a, b, text, cls, anchor) => { const [x, y] = P(a, b); labels.push({ id, x, y, text, cls: cls || "", anchor: anchor || "start" }); };
    L("lm", 0.75, 1.42, "x⁺ = (3/5, 6/5)", "ok");
    L("la", 3.0, 0.25, "(3, 0)", "", "middle");
    L("lc", 1.0, 0.72, "(1, 1)", "", "middle");
    L("ls", 2.0, 0.7, "x₁ + 2x₂ = 3", "strong");
    L("ln", 2.45, -1.0, "N(A)", "");
    L("lr", -0.55, -0.85, "C(Aᵀ)", "", "end");
    L("x1", 3.65, -0.18, "x₁"); L("x2", 0.1, 2.4, "x₂");
    labels.push(
      { id: "t1", x: 470, y: 36, text: "A = [1 2; 1 2; 1 2]", anchor: "start", cls: "strong" },
      { id: "t1b", x: 470, y: 60, text: "b = (1, 2, 6)", anchor: "start", cls: "strong" },
      { id: "t2", x: 470, y: 86, text: "藍線：所有最小平方解", anchor: "start" },
      { id: "t3", x: 470, y: 110, text: "= 特解 + N(A)，和 N(A) 平行", anchor: "start" },
      { id: "t4", x: 470, y: 134, text: "每一個解的 Ax̂ 都是 (3, 3, 3)", anchor: "start" },
      { id: "t5", x: 470, y: 170, text: "綠：離原點最近的解 x⁺", anchor: "start", cls: "ok" },
      { id: "t6", x: 470, y: 194, text: "落在列空間 C(Aᵀ)，垂直於 N(A)", anchor: "start" },
      { id: "t7", x: 470, y: 230, text: "‖x⁺‖² = 9/5，比 (3, 0) 的 9 小", anchor: "start" },
    );
    return { width: 760, height: 300, nodes, edges, labels };
  });
})();
