/* =====================================================================
   Numerical Linear Algebra（數值線性代數）主題的視覺化
   - iter-solve : 輸入 2×2 或 3×3 的 Ax = b 與 x⁽⁰⁾，切換 Jacobi／Gauss–Seidel，
                  逐分量看新值由舊值（Jacobi）或新值（Gauss–Seidel）算出，右側表格記錄每次的 x 與 ‖b − Ax‖₂，
                  最後比較兩法達到 ‖r‖₂ < 10⁻⁴ 的迭代次數與 ρ(T)。
   - iter-power : power method，逐次乘 A、除以最大分量，看估計值與 Rayleigh 商收斂到 λ₁。
   - 靜態圖：三種範數的單位圓、良態與病態的兩條直線、A = L + D + U、收斂曲線、power method 的幾何意義
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/inject_code.py 從 code/linear-algebra/iterative-methods.c 原封不動取出
  // @@CODE-BEGIN
  const CODE_J = [
        "void jacobiStep(double A[MAXN][MAXN], const double b[], const double x[], double xnew[]) {",
        "  for (int i = 0; i < n; i++) {",
        "    double s = b[i];",
        "    for (int j = 0; j < n; j++)",
        "      if (j != i) s -= A[i][j] * x[j];          /* 全部用舊的 x^(k) */",
        "    xnew[i] = s / A[i][i];                      /* 寫進另一個陣列，舊值整輪都不變 */",
        "  }",
        "}"
  ];
  const CODE_GS = [
        "void gaussSeidelStep(double A[MAXN][MAXN], const double b[], double x[]) {",
        "  for (int i = 0; i < n; i++) {",
        "    double s = b[i];",
        "    for (int j = 0; j < n; j++)",
        "      if (j != i) s -= A[i][j] * x[j];          /* j < i 的 x[j] 已經是這一輪的新值 */",
        "    x[i] = s / A[i][i];                         /* 直接覆蓋：算完馬上給下一個分量用 */",
        "  }",
        "}"
  ];
  const CODE_POW = [
        "double powerMethod(double A[MAXN][MAXN], double x[], int maxIter, double tol, int *iters) {",
        "  double y[MAXN], lambda = 0;",
        "  for (int k = 1; k <= maxIter; k++) {",
        "    matVec(A, x, y);                            /* y = A x_k */",
        "    int p = 0;",
        "    for (int i = 1; i < n; i++) if (fabs(y[i]) > fabs(y[p])) p = i;",
        "    double s = y[p];                            /* 絕對值最大的分量（帶正負號）就是 λ₁ 的估計 */",
        "    if (s == 0) { *iters = k; return 0; }       /* A x = 0：x₀ 剛好落在零空間 */",
        "    for (int i = 0; i < n; i++) x[i] = y[i] / s;   /* 正規化：最大的分量變成 1，避免溢位 */",
        "    *iters = k;",
        "    if (fabs(s - lambda) < tol) return s;       /* 估計值不再變動就停 */",
        "    lambda = s;",
        "  }",
        "  return lambda;",
        "}"
  ];
  // @@CODE-END
  const finder = (C) => (s) => C.findIndex((l) => l.includes(s)) + 1;
  const fj = finder(CODE_J), fg = finder(CODE_GS), fp = finder(CODE_POW);
  const LN = {
    J: { loop: fj("for (int i = 0; i < n; i++) {"), comp: [fj("double s = b[i];"), fj("if (j != i) s -= A[i][j] * x[j];"), fj("xnew[i] = s / A[i][i];")], fin: fj("xnew[i] = s / A[i][i];") },
    G: { loop: fg("for (int i = 0; i < n; i++) {"), comp: [fg("double s = b[i];"), fg("if (j != i) s -= A[i][j] * x[j];"), fg("x[i] = s / A[i][i];")], fin: fg("x[i] = s / A[i][i];") },
    P: {
      mul: fp("matVec(A, x, y);"), pick: [fp("for (int i = 1; i < n; i++) if (fabs(y[i]) > fabs(y[p])) p = i;"), fp("double s = y[p];")],
      norm: fp("for (int i = 0; i < n; i++) x[i] = y[i] / s;"), stop: fp("if (fabs(s - lambda) < tol) return s;"),
      zero: fp("if (s == 0) { *iters = k; return 0; }"), end: fp("return lambda;"),
    },
  };

  // ---------- 小工具 ----------
  const SUB = "₀₁₂₃₄₅₆₇₈₉", SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sub = (k) => String(k).split("").map((c) => SUB[+c]).join("");
  const sup = (k) => "⁽" + String(k).split("").map((c) => SUP[+c]).join("") + "⁾";
  const minus = (s) => s.replace(/-/g, "−");
  // 格子與表格：4 位小數；太大時改成科學記號，才放得進格子
  function f4(v) {
    if (!isFinite(v)) return "∞";
    if (Math.abs(v) >= 1e3) return minus(v.toExponential(1).replace("e+", "e"));
    const s = v.toFixed(Math.abs(v) >= 100 ? 2 : Math.abs(v) >= 10 ? 3 : 4);   // 總寬度維持約 7 個字
    return minus(/^-0\.0+$/.test(s) ? s.slice(1) : s);
  }
  function f6(v) {
    if (!isFinite(v)) return "∞";
    if (Math.abs(v) >= 1e5) return minus(v.toExponential(2).replace("e+", "e"));
    const s = v.toFixed(6);
    return minus(/^-0\.0+$/.test(s) ? s.slice(1) : s);
  }
  const fr = (v) => (!isFinite(v) ? "∞" : minus(v.toExponential(2).replace("e+", "e")));   // 殘差
  const par = (s) => (s.startsWith("−") ? `(${s})` : s);
  // 輸入的係數：整數就照原樣，小數最多 4 位
  const fc = (v) => minus(Number.isInteger(v) ? String(v) : String(+v.toFixed(4)));

  function parseNums(text) {
    return text.replace(/−/g, "-").trim().split(/[\s,]+/).filter(Boolean);
  }
  function parseMatrix(text) {
    const rows = text.replace(/−/g, "-").trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 2 || rows.length > 3) return "請輸入 2×2 或 3×3 的方陣，列與列之間用分號 ; 隔開，例如 3 1; 1 2。";
    const M = [];
    for (const r of rows) {
      const row = [];
      for (const t of parseNums(r)) {
        if (!/^-?\d+(\.\d+)?$/.test(t)) return `「${esc(t)}」不是數字。`;
        if (Math.abs(+t) > 99) return "數字請在 −99～99 之間。";
        row.push(+t);
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M.length)) return `要輸入<b>方陣</b>：你輸入了 ${M.length} 列，每一列也要剛好 ${M.length} 個數。`;
    return M;
  }
  function parseVec(text, n, name) {
    const toks = parseNums(text);
    if (toks.length !== n) return `${name} 要剛好有 ${n} 個數（和矩陣大小一樣），用空白隔開。`;
    const v = [];
    for (const t of toks) {
      if (!/^-?\d+(\.\d+)?$/.test(t)) return `${name} 裡的「${esc(t)}」不是數字。`;
      if (Math.abs(+t) > 99) return `${name} 的數字請在 −99～99 之間。`;
      v.push(+t);
    }
    return v;
  }

  const matVec = (A, x) => A.map((row) => row.reduce((s, a, j) => s + a * x[j], 0));
  const norm2 = (v) => Math.sqrt(v.reduce((s, a) => s + a * a, 0));
  const resid = (A, b, x) => norm2(matVec(A, x).map((y, i) => b[i] - y));

  // 特徵值（n ≤ 3）：特徵多項式的根，用 Durand–Kerner 法求（複數）
  function charPoly(M) {
    const n = M.length;
    if (n === 2) return [1, -(M[0][0] + M[1][1]), M[0][0] * M[1][1] - M[0][1] * M[1][0]];
    const tr = M[0][0] + M[1][1] + M[2][2];
    const m2 = M[0][0] * M[1][1] - M[0][1] * M[1][0] + M[0][0] * M[2][2] - M[0][2] * M[2][0] + M[1][1] * M[2][2] - M[1][2] * M[2][1];
    const det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
    return [1, -tr, m2, -det];
  }
  function roots(c) {
    const n = c.length - 1;
    const cm = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const cd = (a, b) => { const d = b[0] * b[0] + b[1] * b[1] || 1e-300; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const ev = (z) => c.reduce((acc, k) => { const t = cm(acc, z); return [t[0] + k, t[1]]; }, [0, 0]);
    let z = Array.from({ length: n }, (_, k) => { const r = Math.pow(0.4, k), t = 0.9 * k; return [r * Math.cos(t) + 0.1, r * Math.sin(t) + 0.2]; });
    for (let it = 0; it < 500; it++) {
      z = z.map((zi, i) => {
        let den = [1, 0];
        z.forEach((zj, j) => { if (j !== i) den = cm(den, [zi[0] - zj[0], zi[1] - zj[1]]); });
        const d = cd(ev(zi), den);
        return [zi[0] - d[0], zi[1] - d[1]];
      });
    }
    return z;
  }
  const eigs = (M) => roots(charPoly(M)).map((z) => ({ re: Math.abs(z[0]) < 1e-9 ? 0 : z[0], im: Math.abs(z[1]) < 1e-7 ? 0 : z[1], abs: Math.hypot(z[0], z[1]) })).sort((a, b) => b.abs - a.abs);
  const rho = (M) => eigs(M)[0].abs;
  // 迭代矩陣 T_J = −D⁻¹(L + U)、T_GS = −(D + L)⁻¹U
  function iterMatrices(A) {
    const n = A.length;
    const TJ = A.map((row, i) => row.map((a, j) => (i === j ? 0 : -a / A[i][i])));
    const TG = [];   // 第 j 行：解 (D + L) t = −U e_j（由上往下前代）
    for (let i = 0; i < n; i++) TG.push(new Array(n).fill(0));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let s = j > i ? -A[i][j] : 0;
      for (let k = 0; k < i; k++) s -= A[i][k] * TG[k][j];
      TG[i][j] = s / A[i][i];
    }
    return { TJ, TG };
  }
  function sdd(A) {
    return A.every((row, i) => Math.abs(row[i]) > row.reduce((s, a, j) => s + (j === i ? 0 : Math.abs(a)), 0));
  }
  // 一次迭代（和 C 程式同一個算法）
  function step(A, b, x, gs) {
    const n = A.length, y = x.slice();
    for (let i = 0; i < n; i++) {
      let s = b[i];
      for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * (gs ? y[j] : x[j]);
      y[i] = s / A[i][i];
    }
    return y;
  }
  const TOL = 1e-4, MAXIT = 15, BIG = 1e6;
  function countIter(A, b, x0, gs, maxit) {
    let x = x0.slice();
    for (let k = 1; k <= maxit; k++) {
      x = step(A, b, x, gs);
      const r = resid(A, b, x);
      if (r < TOL) return k;
      if (!(r < BIG)) return -k;
    }
    return 0;
  }
  const iterText = (k, limit) => (k > 0 ? `${k} 次` : k < 0 ? `第 ${-k} 次就發散（‖r‖ &gt; 10⁶）` : `${limit} 次內沒有達到`);

  const showErr = (player, el, msg) => {
    if (el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
    player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
  };

  // ===================================================================
  // 動畫 1：Jacobi／Gauss–Seidel
  // ===================================================================
  register("iter-solve", function (root) {
    const W = 780, H = 340;
    const player = new Player(root, {
      title: "Jacobi and Gauss–Seidel Iteration 迭代法",
      width: W, height: H, code: CODE_J, wide: true,
      legend: [["compare", "正在用的方程式（第 i 列）"], ["active", "對角線 aᵢᵢ（除數）"], ["visited", "這次計算用到的值"], ["new", "剛算出的新值"], ["found", "收斂"], ["removed", "發散"]],
    });
    const CW = 58, CH = 30, GX = 64, GY = 40, Y0 = 70, AX = 50, XO = 262, XN = 352, XB = 440, VW = 76;
    const TX = 490, TY = 40, TR = 24, ROWS = 8;
    let gs = false;

    function build(A, b, x0) {
      const n = A.length, M = gs ? "G" : "J", name = gs ? "Gauss–Seidel" : "Jacobi";
      const r = new Recorder();
      const hist = [{ k: 0, x: x0.slice(), r: resid(A, b, x0) }];
      const cy = (i) => Y0 + i * GY;
      const colX = (j) => TX + 44 + j * 62;
      const rX = TX + 44 + n * 62 + 14;
      const FY = Y0 + 3 * GY + 34;   // 公式列的位置（固定在 3 列的下方，2×2 也一樣）
      let oldIds = x0.map((_, i) => "v0_" + i), old = x0.slice(), prevIds = oldIds, prevOld = old;

      function frame(caption, line, o = {}) {
        const nodes = [], labels = [];
        labels.push({ id: "tA", x: AX + (n - 1) * GX / 2, y: Y0 - 38, text: "A", cls: "title" });
        labels.push({ id: "tO", x: XO, y: Y0 - 38, text: "x" + sup(o.k), cls: "title" });
        labels.push({ id: "tN", x: XN, y: Y0 - 38, text: "x" + sup(o.k + 1), cls: "title" });
        labels.push({ id: "tB", x: XB, y: Y0 - 38, text: "b", cls: "title" });
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            const st = o.row === i ? (i === j ? "active" : "compare") : (i === j ? "default" : (A[i][j] === 0 ? "muted" : "default"));
            nodes.push({ id: `a${i}_${j}`, label: fc(A[i][j]), shape: "box", x: AX + j * GX, y: cy(i), w: CW, h: CH, state: st });
          }
          nodes.push({ id: oldIds[i], label: f4(old[i]), shape: "box", x: XO, y: cy(i), w: VW, h: CH, state: (o.oldSt && o.oldSt[i]) || "default" });
          if (o.nw && o.nw[i] !== undefined) nodes.push({ id: o.nwIds[i], label: f4(o.nw[i]), shape: "box", x: XN, y: cy(i), w: VW, h: CH, state: (o.nwSt && o.nwSt[i]) || "default" });
          else nodes.push({ id: `g${o.k}_${i}`, label: "", shape: "box", x: XN, y: cy(i), w: VW, h: CH, state: "ghost" });
          nodes.push({ id: `b${i}`, label: fc(b[i]), shape: "box", x: XB, y: cy(i), w: CW, h: CH, state: o.row === i ? "visited" : "default" });
        }
        // 右側：迭代紀錄（最近 ROWS 次）
        labels.push({ id: "th", x: TX + 130, y: TY - 22, text: "迭代紀錄（最近 8 次）", cls: "title" });
        labels.push({ id: "hk", x: TX + 8, y: TY, text: "k", cls: "strong" });
        for (let j = 0; j < n; j++) labels.push({ id: "hx" + j, x: colX(j), y: TY, text: "x" + sub(j + 1), cls: "strong" });
        labels.push({ id: "hr", x: rX, y: TY, text: "‖r‖₂", cls: "strong" });
        const shown = hist.slice(-ROWS);
        shown.forEach((h, t) => {
          const y = TY + 26 + t * TR, last = t === shown.length - 1;
          labels.push({ id: "rk" + h.k, x: TX + 8, y, text: String(h.k), cls: last ? "strong" : "" });
          h.x.forEach((v, j) => labels.push({ id: `rx${h.k}_${j}`, x: colX(j), y, text: f4(v) }));
          labels.push({ id: "rr" + h.k, x: rX, y, text: fr(h.r), cls: o.endCls && last ? o.endCls : "" });
        });
        (o.info || []).forEach((t, k) => labels.push({ id: "f" + k, x: 24, y: FY + k * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
        return { nodes, labels, edges: [], caption, line };
      }

      const { TJ, TG } = iterMatrices(A);
      const rJ = rho(TJ), rG = rho(TG), isSdd = sdd(A);
      const rhoMine = gs ? rG : rJ;
      r.push(frame(`${name} 法：從 x${sup(0)} 開始，每次用第 i 條方程式解出 xᵢ。` +
        `這個 A ${isSdd ? "是<b>嚴格對角優勢</b>，保證收斂" : "<b>不是</b>嚴格對角優勢，不保證收斂"}；` +
        `迭代矩陣的譜半徑 ρ(T) = ${f4(rhoMine)}，${rhoMine < 1 ? "小於 1，誤差每次大約乘上這個數" : "≥ 1，誤差不會縮小，預期<b>發散</b>"}。停止條件：‖b − Ax‖₂ &lt; 10⁻⁴，最多 ${MAXIT} 次。`,
        null, { k: 0, info: [[`ρ(T_J) = ${f4(rJ)}　ρ(T_GS) = ${f4(rG)}　${isSdd ? "嚴格對角優勢" : "不是嚴格對角優勢"}`, "strong"], [`x${sup(0)} = (${x0.map(f4).join(", ")})，‖r‖₂ = ${fr(hist[0].r)}`, ""]] }));

      let x = x0.slice(), status = 0, k;
      for (k = 1; k <= MAXIT; k++) {
        const detail = k <= 2;
        const nw = [], nwIds = x.map((_, i) => `v${k}_${i}`);
        const y = x.slice();
        for (let i = 0; i < n; i++) {
          let s = b[i];
          const terms = [];
          for (let j = 0; j < n; j++) if (j !== i) {
            const v = gs ? y[j] : x[j];
            s -= A[i][j] * v;
            terms.push(` − ${par(fc(A[i][j]))}·${par(f4(v))}`);
          }
          y[i] = s / A[i][i];
          nw[i] = y[i];
          if (detail) {
            const oldSt = x.map((_, j) => (j === i ? "muted" : gs && j < i ? "muted" : "visited"));
            const nwSt = nw.map((_, j) => (j === i ? "new" : gs && j < i ? "visited" : "default"));
            const used = Array.from({ length: n }, (_, j) => j).filter((j) => j !== i)
              .map((j) => `x${sub(j + 1)} 用${gs && j < i ? "<b>這一輪剛算好的新值</b>" : "上一輪的舊值"} ${f4(gs ? y[j] : x[j])}`).join("、");
            const lastComp = i === n - 1;
            if (lastComp) hist.push({ k, x: y.slice(), r: resid(A, b, y) });
            const formula = `x${sub(i + 1)}${sup(k)} = (b${sub(i + 1)}` + Array.from({ length: n }, (_, j) => j).filter((j) => j !== i).map((j) => ` − a${sub(i + 1)}${sub(j + 1)}x${sub(j + 1)}`).join("") + `) / a${sub(i + 1)}${sub(i + 1)}`;
            r.push(frame(`第 ${k} 次、第 ${i + 1} 個分量：用第 ${i + 1} 條方程式解出 x${sub(i + 1)}，${used}。` +
              (gs && i > 0 ? " Gauss–Seidel 和 Jacobi 的差別就在這裡：新值一算出來馬上用（程式裡是同一個陣列直接覆蓋，這裡分成兩欄方便對照）。" : "") +
              (!gs && i > 0 ? " Jacobi 整輪都只看舊的一欄，所以 n 個分量可以同時算。" : "") +
              (lastComp ? ` 這一輪算完，殘差 ‖b − Ax${sup(k)}‖₂ = ${fr(hist[hist.length - 1].r)}，記進右邊的表格。` : ""),
              LN[M].comp, { k: k - 1, row: i, nw: nw.slice(), nwIds, oldSt, nwSt, info: [[formula, "strong"], [`= (${fc(b[i])}${terms.join("")}) / ${par(fc(A[i][i]))} = ${f6(y[i])}`, ""]] }));
          }
        }
        const rr = resid(A, b, y);
        if (!detail) hist.push({ k, x: y.slice(), r: rr });
        const prevR = hist[hist.length - 2].r, ratio = prevR > 0 ? rr / prevR : 0;
        if (rr < TOL) status = 1; else if (!(rr < BIG)) status = -1;
        if (!detail) {
          r.push(frame(`第 ${k} 次：x${sup(k)} = (${y.map(f4).join(", ")})，殘差 ${fr(rr)}，是上一次的 ${f4(ratio)} 倍` +
            (rhoMine < 1 ? `（越來越接近 ρ(T) = ${f4(rhoMine)}）` : "") + (status === 1 ? "，已經小於 10⁻⁴。" : status === -1 ? "，超過 10⁶，判定發散。" : "。"),
            LN[M].loop, { k: k - 1, nw: y.slice(), nwIds, nwSt: y.map(() => (status === 1 ? "found" : status === -1 ? "removed" : "new")), endCls: status === 1 ? "ok" : status === -1 ? "warn" : "", info: [[`‖r${sup(k)}‖₂ / ‖r${sup(k - 1)}‖₂ = ${f4(ratio)}`, "strong"]] }));
        }
        prevIds = oldIds; prevOld = old;
        oldIds = nwIds; old = y.slice(); x = y;
        if (status) break;
      }
      if (k > MAXIT) k = MAXIT;
      // 總結：和另一個方法比較（左欄顯示上一次的值，右欄是最後的結果）
      const finalIds = oldIds;
      oldIds = prevIds; old = prevOld;
      const other = countIter(A, b, x0, !gs, MAXIT), mine = status === 1 ? k : status === -1 ? -k : 0;
      const otherName = gs ? "Jacobi" : "Gauss–Seidel";
      const J = gs ? other : mine, G = gs ? mine : other;
      let verdict;
      if (J > 0 && G > 0) verdict = G < J ? `Gauss–Seidel 少了 ${J - G} 次` : G === J ? "兩者一樣快" : `這次 Jacobi 反而比較快`;
      else if (J > 0 && G <= 0) verdict = "Jacobi 收斂、Gauss–Seidel 沒有：用新值不保證比較好";
      else if (G > 0 && J <= 0) verdict = "只有 Gauss–Seidel 達到";
      else verdict = "兩者都沒有達到：要先換列（讓 A 對角優勢）或改用直接法";
      r.push(frame(`${status === 1 ? `${name} 用 <b>${k} 次</b>讓 ‖b − Ax‖₂ &lt; 10⁻⁴` : status === -1 ? `${name} <b>發散</b>：ρ(T) = ${f4(rhoMine)} ≥ 1，誤差每次被放大` : (rhoMine >= 1 ? `${name} 在 ${MAXIT} 次內沒有收斂：ρ(T) = ${f4(rhoMine)} ≥ 1，誤差不會縮小，這個方法<b>不收斂</b>` : `${name} 在 ${MAXIT} 次內還沒達到 10⁻⁴（ρ(T) = ${f4(rhoMine)}，越接近 1 越慢）`)}。` +
        `同樣的起點，${otherName} 要 ${iterText(other, MAXIT)}。${verdict}。`,
        null, { k: k - 1, nw: x.slice(), nwIds: finalIds, endCls: status === 1 ? "ok" : status === -1 || rhoMine >= 1 ? "warn" : "",
          nwSt: x.map(() => (status === 1 ? "found" : status === -1 || rhoMine >= 1 ? "removed" : "default")),
          info: [[`Jacobi：${iterText(J, MAXIT).replace("&gt;", ">")}（ρ = ${f4(rJ)}）`, J > 0 ? "ok" : "warn"], [`Gauss–Seidel：${iterText(G, MAXIT).replace("&gt;", ">")}（ρ = ${f4(rG)}）`, G > 0 ? "ok" : "warn"]] }));
      return r.frames;
    }

    const PRESETS = {
      "3×3 三對角": ["4 -1 0; -1 4 -1; 0 -1 4", "2 4 10", "0 0 0"],
      "2×2": ["3 1; 1 2", "4 3", "0 0"],
      "不是對角優勢": ["1 2; 3 1", "3 4", "0 0"],
      "Jacobi 收斂、GS 發散": ["1 2 -2; 1 1 1; 2 2 1", "1 3 5", "0 0 0"],
    };
    const aIn = ui.input(player, { placeholder: "A，例如 3 1; 1 2", value: PRESETS["3×3 三對角"][0], width: 170 });
    const bIn = ui.input(player, { placeholder: "b", value: PRESETS["3×3 三對角"][1], width: 80 });
    const xIn = ui.input(player, { placeholder: "x⁽⁰⁾", value: PRESETS["3×3 三對角"][2], width: 70 });
    const run = () => {
      const A = parseMatrix(aIn.value);
      if (typeof A === "string") return showErr(player, aIn, A);
      const b = parseVec(bIn.value, A.length, "b");
      if (typeof b === "string") return showErr(player, bIn, b);
      const x0 = parseVec(xIn.value, A.length, "x⁽⁰⁾");
      if (typeof x0 === "string") return showErr(player, xIn, x0);
      const z = A.findIndex((row, i) => row[i] === 0);
      if (z >= 0) return showErr(player, aIn, `a${sub(z + 1)}${sub(z + 1)} = 0：Jacobi 和 Gauss–Seidel 每一步都要除以對角線，對角線不能有 0。先把方程式換個順序（換列），讓對角線的數字大一點。`);
      player.setCode(gs ? CODE_GS : CODE_J);
      player.load(build(A, b, x0));
    };
    ui.button(player, "執行", run);
    const mBtn = ui.button(player, "方法：Jacobi", () => { gs = !gs; mBtn.textContent = gs ? "方法：Gauss–Seidel" : "方法：Jacobi"; run(); }, "ghost");
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => {
      [aIn.value, bIn.value, xIn.value] = PRESETS[k];
      run();
    }, "ghost"));
    [aIn, bIn, xIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && run()));

    const demo = build(parseMatrix(PRESETS["3×3 三對角"][0]), [2, 4, 10], [0, 0, 0]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：3×3 三對角系統用 Jacobi 從 0 開始迭代，前兩次逐個分量拆開看。按「方法」切到 Gauss–Seidel 比較；也可以輸入自己的 2×2 或 3×3 系統（列用 ; 隔開）。" + demo[0].caption.replace(/^Jacobi 法：/, " ");
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：power method
  // ===================================================================
  register("iter-power", function (root) {
    const W = 780, H = 330;
    const player = new Player(root, {
      title: "Power Method 冪次法",
      width: W, height: H, code: CODE_POW, wide: true,
      legend: [["compare", "正在相乘的列"], ["visited", "目前的 xₖ"], ["new", "y = Axₖ"], ["active", "絕對值最大的分量 s"], ["found", "收斂"], ["removed", "沒有收斂"]],
    });
    const CW = 54, CH = 30, GX = 60, GY = 40, Y0 = 70, AX = 46, XC = 236, YC = 338, VW = 76;
    const TX = 410, TY = 40, TR = 24, ROWS = 8;

    function build(A, x0) {
      const n = A.length, r = new Recorder();
      const colX = (j) => TX + 54 + j * 60;
      const sX = TX + 54 + n * 60 + 24, mX = sX + 76;
      const FY = Y0 + 3 * GY + 34;
      const cy = (i) => Y0 + i * GY;
      const hist = [{ k: 0, x: x0.slice(), s: null, mu: rq(x0) }];
      function rq(v) { const Av = matVec(A, v); return v.reduce((s, a, i) => s + a * Av[i], 0) / v.reduce((s, a) => s + a * a, 0); }
      let xIds = x0.map((_, i) => "x0_" + i), yIds = null;

      function frame(caption, line, o = {}) {
        const nodes = [], labels = [];
        labels.push({ id: "tA", x: AX + (n - 1) * GX / 2, y: Y0 - 38, text: "A", cls: "title" });
        labels.push({ id: "tX", x: XC, y: Y0 - 38, text: "x" + sub(o.k), cls: "title" });
        labels.push({ id: "tY", x: YC, y: Y0 - 38, text: "y = Ax" + sub(o.yk === undefined ? o.k : o.yk), cls: "title" });
        labels.push({ id: "eq", x: (XC + YC) / 2, y: cy((n - 1) / 2), text: "→", cls: "title" });
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) nodes.push({ id: `a${i}_${j}`, label: fc(A[i][j]), shape: "box", x: AX + j * GX, y: cy(i), w: CW, h: CH, state: o.rows ? "compare" : (A[i][j] === 0 ? "muted" : "default") });
          nodes.push({ id: xIds[i], label: f4(o.x[i]), shape: "box", x: XC, y: cy(i), w: VW, h: CH, state: (o.xSt && o.xSt[i]) || "visited" });
          if (o.y) nodes.push({ id: yIds[i], label: f4(o.y[i]), shape: "box", x: YC, y: cy(i), w: VW, h: CH, state: o.p === i ? "active" : "new" });
          else nodes.push({ id: "yg" + o.k + "_" + i, label: "", shape: "box", x: YC, y: cy(i), w: VW, h: CH, state: "ghost" });
        }
        labels.push({ id: "th", x: TX + 180, y: TY - 22, text: "迭代紀錄（最近 8 次）", cls: "title" });
        labels.push({ id: "hk", x: TX + 10, y: TY, text: "k", cls: "strong" });
        for (let j = 0; j < n; j++) labels.push({ id: "hx" + j, x: colX(j), y: TY, text: "x" + sub(j + 1), cls: "strong" });
        labels.push({ id: "hs", x: sX, y: TY, text: "s（估計）", cls: "strong" });
        labels.push({ id: "hm", x: mX, y: TY, text: "Rayleigh", cls: "strong" });
        const shown = hist.slice(-ROWS);
        shown.forEach((h, t) => {
          const y = TY + 26 + t * TR, last = t === shown.length - 1;
          labels.push({ id: "rk" + h.k, x: TX + 10, y, text: String(h.k), cls: last ? "strong" : "" });
          h.x.forEach((v, j) => labels.push({ id: `rx${h.k}_${j}`, x: colX(j), y, text: f4(v) }));
          labels.push({ id: "rs" + h.k, x: sX, y, text: h.s === null ? "—" : f6(h.s), cls: last && o.endCls ? o.endCls : "" });
          labels.push({ id: "rm" + h.k, x: mX, y, text: f6(h.mu) });
        });
        (o.info || []).forEach((t, k) => labels.push({ id: "f" + k, x: 24, y: FY + k * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
        return { nodes, labels, edges: [], caption, line };
      }

      const ev = eigs(A), l1 = ev[0], l2 = ev[1];
      const evText = ev.map((e) => (e.im ? `${f4(e.re)} ${e.im > 0 ? "+" : "−"} ${f4(Math.abs(e.im))}i` : f4(e.re))).join("、");
      const tie = l2 && Math.abs(l1.abs - l2.abs) < 1e-6, cplx = l1.im !== 0;
      const ratio = l1.abs > 0 && l2 ? l2.abs / l1.abs : 0;
      r.push(frame(`Power method：從 x${sub(0)} 開始，反覆做 y = Axₖ，再除以 y 中<b>絕對值最大</b>的分量 s（s 就是 λ₁ 的估計，正規化也避免數字越乘越大）。` +
        `同時算 Rayleigh 商 xᵀAx / xᵀx 當作另一種估計。停止條件：|sₖ − sₖ₋₁| &lt; 10⁻⁶，最多 ${MAXIT} 次。`,
        null, { k: 0, x: x0, info: [[`特徵值：${evText}`, "strong"], [cplx || tie ? "|λ₁| = |λ₂|：沒有唯一的主特徵值，power method 不保證收斂" : `|λ₂ / λ₁| = ${f4(ratio)}：誤差每次大約乘上這個比值`, cplx || tie ? "warn" : ""]] }));

      let x = x0.slice(), lambda = 0, k, status = 0;
      for (k = 1; k <= MAXIT; k++) {
        const y = matVec(A, x);
        let p = 0;
        for (let i = 1; i < n; i++) if (Math.abs(y[i]) > Math.abs(y[p])) p = i;
        const s = y[p];
        yIds = y.map((_, i) => `y${k}_${i}`);
        const detail = k <= 3;
        if (s === 0) {
          r.push(frame(`y = Ax${sub(k - 1)} = 0：x${sub(k - 1)} 落在 A 的零空間裡（對應特徵值 0），沒辦法再正規化，power method 停止。換一個初始向量試試。`, LN.P.zero,
            { k: k - 1, yk: k - 1, x, y, xSt: x.map(() => "removed"), info: [["Ax = 0：換一個 x₀", "warn"]] }));
          status = -2;
          break;
        }
        if (detail) {
          r.push(frame(`第 ${k} 次：y = Ax${sub(k - 1)}，每個分量是 A 的一列和 x${sub(k - 1)} 的內積，得到 (${y.map(f4).join(", ")})。絕對值最大的是第 ${p + 1} 個分量 <b>${f6(s)}</b>，這就是這一輪對 λ₁ 的估計。`,
            [LN.P.mul, ...LN.P.pick], { k: k - 1, yk: k - 1, x, y, p, rows: true, info: [[`y = A x${sub(k - 1)} = (${y.map(f4).join(", ")})`, "strong"], [`s = y${sub(p + 1)} = ${f6(s)}`, ""]] }));
        }
        const nx = y.map((v) => v / s);
        const newXIds = nx.map((_, i) => `x${k}_${i}`);
        const mu = rq(nx);
        hist.push({ k, x: nx.slice(), s, mu });
        const conv = Math.abs(s - lambda) < 1e-6;
        if (conv) status = 1;
        xIds = newXIds;
        r.push(frame(detail
          ? `x${sub(k)} = y / s：每個分量除以 ${f6(s)}，最大的分量變成 1。Rayleigh 商 x${sub(k)}ᵀAx${sub(k)} / x${sub(k)}ᵀx${sub(k)} = ${f6(mu)}。` + (k === 1 ? " 表格記下 x、s 和 Rayleigh 商，看它們怎麼收斂。" : "")
          : `第 ${k} 次：s = ${f6(s)}，和上一次差 ${fr(Math.abs(s - lambda))}；Rayleigh 商 ${f6(mu)}。` + (conv ? " 差距小於 10⁻⁶，停止。" : ""),
          detail ? LN.P.norm : (conv ? LN.P.stop : [LN.P.mul, LN.P.norm]),
          { k, yk: k - 1, x: nx, y, p, xSt: nx.map(() => (conv ? "found" : "visited")), endCls: conv ? "ok" : "", info: [[`x${sub(k)} = (${nx.map(f4).join(", ")})`, "strong"], [`s${sub(k)} = ${f6(s)}　Rayleigh = ${f6(mu)}`, ""]] }));
        lambda = s; x = nx;
        if (conv) break;
      }
      if (status !== -2) {
        if (k > MAXIT) k = MAXIT;
        const last = hist[hist.length - 1];
        const errS = Math.abs(last.s - l1.re), errM = Math.abs(last.mu - l1.re);
        const osc = hist.length > 2 && hist[hist.length - 1].x.some((v, i) => Math.abs(v - hist[hist.length - 2].x[i]) > 1e-3);
        let cap;
        if (cplx || tie) cap = `特徵值 ${evText} 中有兩個絕對值一樣大，沒有「唯一最大」的特徵值，power method 不保證收斂（需要 |λ₁| &gt; |λ₂|）。${status === 1 ? "s 剛好不變所以程式停下來，" : ""}${osc ? "x 到最後還在變動，沒有收斂到一個特徵向量。" : "這個例子 x 變化很慢，即使靠近也只是很慢地逼近。"}`;
        else if (status === 1) cap = `收斂：${k} 次後估計值 s = <b>${f6(last.s)}</b>，真正的 λ₁ = ${f6(l1.re)}（誤差 ${fr(errS)}），x 是對應的特徵向量（最大分量 = 1）。Rayleigh 商的誤差 ${fr(errM)}${errM < errS / 10 ? "，A 對稱時它比 s 準得多（誤差是比值的平方等級）" : ""}。|λ₂/λ₁| = ${f4(ratio)}，比值越小收斂越快。`;
        else cap = `${MAXIT} 次還沒達到停止條件 |sₖ − sₖ₋₁| &lt; 10⁻⁶：誤差每次約乘上 |λ₂/λ₁| = ${f4(ratio)}${ratio > 0.5 ? "，比值越接近 1 越慢" : ""}。目前 s = ${f6(last.s)}，真正的 λ₁ = ${f6(l1.re)}。`;
        const good = status === 1 && !(cplx || tie);
        r.push(frame(cap, LN.P.end, { k, yk: k - 1, x, xSt: x.map(() => (good ? "found" : "removed")), endCls: good ? "ok" : "warn",
          info: [[`λ₁ = ${cplx ? evText.split("、")[0] : f6(l1.re)}　|λ₂/λ₁| = ${f4(ratio)}`, good ? "ok" : "warn"], [`s 誤差 ${fr(errS)}　Rayleigh 誤差 ${fr(errM)}`, ""]] }));
      }
      return r.frames;
    }

    const PRESETS = {
      "[2 1; 1 2]": ["2 1; 1 2", "1 0"],
      "[4 1; 2 3]": ["4 1; 2 3", "1 0"],
      "3×3": ["6 2 1; 2 3 1; 1 1 1", "1 1 1"],
      "比值接近 1": ["2 1 0; 1 3 1; 0 1 4", "1 0 0"],
      "|λ₁| = |λ₂|": ["0 1; 1 0", "1 0"],
    };
    const aIn = ui.input(player, { placeholder: "A，例如 2 1; 1 2", value: PRESETS["[2 1; 1 2]"][0], width: 170 });
    const xIn = ui.input(player, { placeholder: "x₀", value: PRESETS["[2 1; 1 2]"][1], width: 80 });
    const run = () => {
      const A = parseMatrix(aIn.value);
      if (typeof A === "string") return showErr(player, aIn, A);
      const x0 = parseVec(xIn.value, A.length, "x₀");
      if (typeof x0 === "string") return showErr(player, xIn, x0);
      if (x0.every((v) => v === 0)) return showErr(player, xIn, "x₀ 不能是零向量：A·0 永遠是 0，沒有方向可以收斂。");
      player.load(build(A, x0));
    };
    ui.button(player, "執行", run);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { [aIn.value, xIn.value] = PRESETS[k]; run(); }, "ghost"));
    [aIn, xIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && run()));
    const demo = build(parseMatrix(PRESETS["[2 1; 1 2]"][0]), [1, 0]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [2 1; 1 2]（λ = 3、1）從 x₀ = (1, 0) 開始。也可以輸入自己的 2×2 或 3×3 矩陣與 x₀。" + demo[0].caption.replace(/^Power method：/, " ");
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const pt = (id, x, y) => ({ id, label: "", x, y, r: 0.5, state: "muted" });
  const box = (id, label, x, y, st, w, h, tone) => ({ id, label, shape: "box", x, y, w: w || 40, h: h || 30, state: st || "default", tone });

  // 圖 1：三種向量範數的單位圓（分組色：黃 1-norm、粉 2-norm、綠 ∞-norm）
  figure("iter-norm-balls", () => {
    const cx = 160, cy = 135, R = 90, nodes = [], edges = [];
    const P = (u, v) => [cx + u * R, cy - v * R];
    nodes.push(pt("ax0", ...P(-1.35, 0)), pt("ax1", ...P(1.35, 0)), pt("ay0", ...P(0, -1.3)), pt("ay1", ...P(0, 1.3)));
    edges.push({ from: "ax0", to: "ax1", state: "muted", directed: true }, { from: "ay0", to: "ay1", state: "muted", directed: true });
    const poly = (k, pts, tone, dashed) => {
      pts.forEach(([u, v], i) => nodes.push(pt(k + i, ...P(u, v))));
      pts.forEach((_, i) => edges.push({ from: k + i, to: k + ((i + 1) % pts.length), tone, dashed }));
    };
    poly("d", [[1, 0], [0, 1], [-1, 0], [0, -1]], "g1");
    poly("c", Array.from({ length: 48 }, (_, i) => [Math.cos((i * Math.PI) / 24), Math.sin((i * Math.PI) / 24)]), "g2");
    poly("s", [[1, 1], [-1, 1], [-1, -1], [1, -1]], "g3");
    // 一個向量 x = (0.6, 0.8)：2-norm 是 1
    nodes.push({ id: "o", label: "", x: cx, y: cy, r: 3, state: "default" }, { id: "xv", label: "", x: P(0.6, 0.8)[0], y: P(0.6, 0.8)[1], r: 4, state: "compare" });
    edges.push({ from: "o", to: "xv", state: "compare", directed: true });
    return {
      width: 660, height: 270, nodes, edges,
      labels: [
        { id: "l1", x: P(1, 0)[0] + 6, y: cy + 14, text: "1", anchor: "start" }, { id: "l2", x: cx + 8, y: P(0, 1)[1] - 12, text: "1", anchor: "start" },
        { id: "xl", x: P(0.6, 0.8)[0] + 10, y: P(0.6, 0.8)[1] + 4, text: "x", anchor: "start", cls: "strong" },
        { id: "t1", x: 330, y: 46, text: "‖x‖ = 1 的點集合（單位圓）", anchor: "start", cls: "strong" },
        { id: "t2", x: 330, y: 84, text: "黃 菱形：‖x‖₁ = |x₁| + |x₂| = 1", anchor: "start" },
        { id: "t3", x: 330, y: 112, text: "粉 圓形：‖x‖₂ = √(x₁² + x₂²) = 1", anchor: "start" },
        { id: "t4", x: 330, y: 140, text: "綠 正方形：‖x‖∞ = max(|x₁|, |x₂|) = 1", anchor: "start" },
        { id: "t5", x: 330, y: 184, text: "藍色的 x = (0.6, 0.8)：‖x‖₁ = 1.4、‖x‖₂ = 1、‖x‖∞ = 0.8", anchor: "start" },
        { id: "t6", x: 330, y: 212, text: "一般 ‖x‖∞ ≤ ‖x‖₂ ≤ ‖x‖₁", anchor: "start", cls: "strong" },
      ],
    };
  });

  // 圖 2：良態（兩線垂直）與病態（兩線幾乎平行）
  figure("iter-ill-conditioned", () => {
    const nodes = [], edges = [], labels = [];
    // 每個面板：兩條直線過交點 P；第二條線往上平移 d（代表 b 的小誤差），新的交點 Q
    function panel(k, cx, slope2, title, note) {
      const cy = 130, L = 120, d = 14;
      const line = (id, m, off, st, dashed) => {
        // 直線 y = m(x − cx) + off（螢幕座標往下為正，所以畫的時候取負）
        const x0 = cx - L, x1 = cx + L;
        nodes.push(pt(id + "a", x0, cy - (m * (x0 - cx) + off)), pt(id + "b", x1, cy - (m * (x1 - cx) + off)));
        edges.push({ from: id + "a", to: id + "b", state: st, dashed });
      };
      line(k + "1", -1, 0, "compare");
      line(k + "2", slope2, 0, "visited");
      line(k + "3", slope2, d, "removed", true);
      // 交點：−u = slope2·u + d ⇒ u = −d / (slope2 + 1)
      const u = -d / (slope2 + 1);
      nodes.push({ id: k + "P", label: "", x: cx, y: cy, r: 5, state: "found" }, { id: k + "Q", label: "", x: cx + u, y: cy + u, r: 5, state: "removed" });
      labels.push({ id: k + "t", x: cx, y: 24, text: title, cls: "strong" }, { id: k + "n", x: cx, y: 256, text: note });
    }
    panel("w", 170, 1, "良態：兩條線接近垂直", "b 改一點點，交點只移動一點點");
    panel("i", 490, -0.82, "病態：兩條線幾乎平行", "同樣的平移，交點沿著線跑很遠");
    return { width: 660, height: 270, nodes, edges, labels };
  });

  // 圖 3：A = L + D + U（分組色：黃 L、粉 D、綠 U）
  figure("iter-splitting", () => {
    const A = [[4, -1, 0], [-1, 4, -1], [0, -1, 4]];
    const nodes = [], labels = [], G = 40, w = 34, h = 28, y0 = 70;
    const part = (i, j) => (i > j ? "g1" : i === j ? "g2" : "g3");
    const s = (v) => minus(String(v));
    const mat = (k, x0, keep) => {
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const on = keep(i, j), v = on ? A[i][j] : 0;
        nodes.push(box(`${k}${i}_${j}`, s(v), x0 + j * G, y0 + i * 36, on ? "default" : "muted", w, h, on ? part(i, j) : undefined));
      }
      labels.push({ id: k + "t", x: x0 + G, y: y0 - 36, text: k === "A" ? "A" : k, cls: "title" });
    };
    mat("A", 30, () => true);
    mat("L", 200, (i, j) => i > j);
    mat("D", 350, (i, j) => i === j);
    mat("U", 500, (i, j) => i < j);
    labels.push({ id: "e", x: 172, y: y0 + 36, text: "=", cls: "title" }, { id: "p1", x: 322, y: y0 + 36, text: "+", cls: "title" }, { id: "p2", x: 472, y: y0 + 36, text: "+", cls: "title" });
    labels.push({ id: "n0", x: 330, y: 200, text: "黃：嚴格下三角 L　粉：對角線 D　綠：嚴格上三角 U（和 LU 分解的 L、U 不同）", anchor: "middle" });
    labels.push({ id: "n1", x: 330, y: 232, text: "Jacobi：D x⁽ᵏ⁺¹⁾ = b − (L + U) x⁽ᵏ⁾ ⇒ T_J = −D⁻¹(L + U)", anchor: "middle", cls: "strong" });
    labels.push({ id: "n2", x: 330, y: 260, text: "Gauss–Seidel：(D + L) x⁽ᵏ⁺¹⁾ = b − U x⁽ᵏ⁾ ⇒ T_GS = −(D + L)⁻¹U", anchor: "middle", cls: "strong" });
    return { width: 660, height: 280, nodes, labels };
  });

  // 圖 4：收斂曲線（3×3 三對角例；分組色：紫 Jacobi、粉 Gauss–Seidel）
  figure("iter-convergence", () => {
    const A = [[4, -1, 0], [-1, 4, -1], [0, -1, 4]], b = [2, 4, 10];
    const X0 = 80, X1 = 600, Y0 = 40, Y1 = 220, KM = 14, LMAX = 2, LMIN = -6;
    const X = (k) => X0 + (k / KM) * (X1 - X0), Y = (l) => Y0 + ((LMAX - l) / (LMAX - LMIN)) * (Y1 - Y0);
    const nodes = [pt("o", X0, Y1), pt("xe", X1 + 16, Y1), pt("ye", X0, Y0 - 16)], edges = [{ from: "o", to: "xe", state: "muted", directed: true }, { from: "o", to: "ye", state: "muted", directed: true }];
    const labels = [];
    for (let l = LMIN; l <= LMAX; l += 2) labels.push({ id: "yl" + l, x: X0 - 10, y: Y(l), text: "10" + (l < 0 ? "⁻" : "") + SUP[Math.abs(l)], anchor: "end" });
    for (let k = 0; k <= KM; k += 2) labels.push({ id: "xl" + k, x: X(k), y: Y1 + 16, text: String(k) });
    labels.push({ id: "xt", x: X1 + 20, y: Y1 + 16, text: "k", cls: "strong", anchor: "start" }, { id: "yt", x: X0 + 8, y: Y0 - 18, text: "‖b − Ax⁽ᵏ⁾‖₂（對數刻度）", anchor: "start", cls: "strong" });
    nodes.push(pt("t0", X0, Y(-4)), pt("t1", X1, Y(-4)));
    edges.push({ from: "t0", to: "t1", state: "removed", dashed: true });
    labels.push({ id: "tt", x: X1 - 4, y: Y(-4) - 12, text: "停止門檻 10⁻⁴", anchor: "end", cls: "warn" });
    [["J", false, "g5"], ["G", true, "g2"]].forEach(([k, gs, tone]) => {
      let x = [0, 0, 0], kk = 0, prev = null;
      for (kk = 0; kk <= KM; kk++) {
        if (kk > 0) x = step(A, b, x, gs);
        const l = Math.log10(resid(A, b, x));
        if (l < LMIN) break;
        nodes.push({ id: k + kk, label: "", x: X(kk), y: Y(l), r: 4, state: "default", tone });
        if (prev) edges.push({ from: prev, to: k + kk, tone });
        prev = k + kk;
        if (l < -4) break;
      }
    });
    labels.push({ id: "lj", x: X(8.3), y: Y(-1.7), text: "紫 Jacobi：12 次", anchor: "start", cls: "strong" });
    labels.push({ id: "lg", x: X(0.4), y: Y(-5), text: "粉 Gauss–Seidel：7 次", anchor: "start", cls: "strong" });
    return { width: 660, height: 250, nodes, edges, labels };
  });

  // 圖 5：power method 的幾何意義：xₖ 的方向轉向主特徵向量
  figure("iter-power-geometry", () => {
    const A = [[2, 1], [1, 2]], cx = 120, cy = 200, R = 150;
    const nodes = [{ id: "o", label: "", x: cx, y: cy, r: 3, state: "default" }], edges = [], labels = [];
    const P = (u, v) => [cx + u * R, cy - v * R];
    const e1 = P(0.78, 0.78);
    nodes.push(pt("e1", ...e1));
    edges.push({ from: "o", to: "e1", state: "found", dashed: true });
    let x = [1, 0];
    const st = ["muted", "default", "compare", "visited", "new"];
    for (let k = 0; k <= 3; k++) {
      const nr = Math.hypot(x[0], x[1]), u = x[0] / nr, v = x[1] / nr;
      nodes.push(pt("x" + k, ...P(u, v)));
      edges.push({ from: "o", to: "x" + k, state: st[k], directed: true });
      const [lx, ly] = P(u * 1.08, v * 1.08);
      if (k <= 2) labels.push({ id: "lx" + k, x: lx + 6, y: ly + 4, text: "x" + sub(k), anchor: "start", cls: "strong" });
      x = matVec(A, x);
    }
    labels.push({ id: "v1", x: e1[0] + 4, y: e1[1] - 14, text: "v₁ = (1, 1)，λ₁ = 3", anchor: "start", cls: "ok" });
    labels.push({ id: "n1", x: 360, y: 60, text: "A = [2 1; 1 2]，x₀ = (1, 0)", anchor: "start", cls: "strong" });
    labels.push({ id: "n2", x: 360, y: 96, text: "x₀ = ½v₁ + ½v₂，v₂ = (1, −1)，λ₂ = 1", anchor: "start" });
    labels.push({ id: "n3", x: 360, y: 124, text: "Aᵏx₀ = ½·3ᵏ v₁ + ½·1ᵏ v₂", anchor: "start" });
    labels.push({ id: "n4", x: 360, y: 152, text: "v₂ 的比重每次乘 1/3 = |λ₂/λ₁|", anchor: "start" });
    labels.push({ id: "n5", x: 360, y: 188, text: "x₃ 已經幾乎和 v₁ 重合", anchor: "start", cls: "strong" });
    return { width: 660, height: 230, nodes, edges, labels };
  });
})();
