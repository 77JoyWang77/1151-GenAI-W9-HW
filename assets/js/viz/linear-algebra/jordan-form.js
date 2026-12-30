/* =====================================================================
   Jordan Canonical Form（Jordan 標準式）主題的視覺化
   - jordan-structure : 輸入 2×2～4×4 整數矩陣（特徵值要是整數），逐步求特徵值與代數重數 →
                        每個 λ 算 rank(A − λI)^k 直到穩定 → 推出各大小 block 的個數 → 畫出 J（分組色）與最小多項式
   - jordan-chain     : 輸入 2×2 或 3×3 整數矩陣，逐步選鏈頂、往下乘 (A − λI) 得到廣義特徵向量鏈，組出 P 並驗證 P⁻¹AP = J
   - 靜態圖：N 的次方、Jordan 矩陣的分塊、點圖、4×4 單一特徵值的五種結構、鏈的示意
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/build_js.py 從 code/linear-algebra/jordan-form.c 原封不動抽出
  const CODE_STRUCT = [
    "int jordanForm(Mat A, Mat J, long long lam[], int mult[], int top[], int blocks[][MAXN + 1]) {   /* 回傳相異特徵值個數 */",
    "  Frac c[MAXN + 1];",
    "  charPoly(A, c);                              /* det(xI − A) */",
    "  int cnt = intEigen(c, lam, mult);            /* 特徵值與代數重數 */",
    "  if (cnt < 0) return -1;                      /* 有非整數特徵值：這裡不處理 */",
    "  for (int t = 0; t < cnt; t++)                /* 每個 λ 分開算，互不影響 */",
    "    top[t] = jordanStructure(A, frac(lam[t], 1), mult[t], blocks[t]);",
    "  buildJordan(cnt, lam, blocks, top, J);       /* 每個 λ 的 block 由大到小排上對角線 */",
    "  return cnt;",
    "}",
    "",
    "int jordanStructure(Mat A, Frac lam, int alg, int blocks[]) {   /* blocks[k] = 大小剛好 k 的 block 數；回傳最大 block */",
    "  Mat B, P;",
    "  int r[MAXN + 2], k = 0;",
    "  shift(A, lam, B);                            /* B = A − λI */",
    "  r[0] = n;                                    /* (A − λI)^0 = I，rank n */",
    "  matCopy(B, P);",
    "  do {",
    "    k++;",
    "    r[k] = rankOf(P);                          /* r[k] = rank(A − λI)^k */",
    "    matMul(P, B, P);",
    "  } while (r[k] != n - alg);                   /* 降到 n − 代數重數 就不會再降 */",
    "  r[k + 1] = r[k];",
    "  for (int s = 1; s <= k; s++)                 /* 大小 ≥ s 的個數 = r[s−1] − r[s]，相減得剛好 s */",
    "    blocks[s] = (r[s - 1] - r[s]) - (r[s] - r[s + 1]);",
    "  return k;                                    /* 最大 block = 最小多項式中 (x − λ) 的次方 */",
    "}"
  ];
  const CODE_CHAIN = [
    "int jordanChains(Mat A, Frac lam, int top, int blocks[], Frac cols[][MAXN], int start) {   /* 把 λ 的鏈依序填進 P 的行 cols[] */",
    "  Mat B, Bk;",
    "  Frac cand[MAXN][MAXN];",
    "  int m = start;",
    "  shift(A, lam, B);",
    "  for (int s = top; s >= 1; s--) {             /* 長的鏈先選 */",
    "    matCopy(B, Bk);",
    "    for (int t = 1; t < s; t++) matMul(Bk, B, Bk);   /* Bk = (A − λI)^s */",
    "    int d = nullBasis(Bk, cand), got = 0;",
    "    for (int c = 0; c < d && got < blocks[s]; c++) {",
    "      Frac chain[MAXN][MAXN];",
    "      for (int j = 0; j < n; j++) chain[s - 1][j] = cand[c][j];   /* 鏈頂 v：(A − λI)^s v = 0 */",
    "      for (int t = s - 1; t >= 1; t--) matVec(B, chain[t], chain[t - 1]);   /* 往下乘 (A − λI) */",
    "      for (int t = 0; t < s; t++)",
    "        for (int j = 0; j < n; j++) cols[m + t][j] = chain[t][j];",
    "      if (!independent(cols, m + s)) continue;   /* 鏈底是 0 或和已選的相依：換下一個候選 */",
    "      m += s;",
    "      got++;",
    "    }",
    "  }",
    "  return m;                                    /* 下一個空的行 */",
    "}"
  ];
  const lnOf = (CODE) => (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const ls = lnOf(CODE_STRUCT), lc = lnOf(CODE_CHAIN);
  const LS = {
    cp: ls("charPoly(A, c);"), eig: ls("int cnt = intEigen("), nonint: ls("if (cnt < 0) return -1;"),
    each: ls("top[t] = jordanStructure("), build: ls("buildJordan(cnt, lam, blocks, top, J);"),
    shift: ls("shift(A, lam, B);"), r0: ls("r[0] = n;"), rk: ls("r[k] = rankOf(P);"), stop: ls("while (r[k] != n - alg);"),
    count: ls("blocks[s] = (r[s - 1] - r[s])"), top: ls("return k;"),
  };
  const LC = {
    shift: lc("shift(A, lam, B);"), pow: lc("Bk = (A − λI)^s"), cand: lc("int d = nullBasis(Bk, cand)"),
    top: lc("chain[s - 1][j] = cand[c][j]"), down: lc("matVec(B, chain[t], chain[t - 1])"),
    check: lc("if (!independent(cols, m + s)) continue;"), take: lc("m += s;"), ret: lc("return m;"),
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
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const SN = (v) => String(v).replace("-", "−");

  // ---------- 矩陣（和 C 版同一套演算法）----------
  const Ms = (M) => M.map((row) => row.map(S));
  const matMul = (X, Y) => X.map((row) => Y[0].map((_, j) => row.reduce((s, x, k) => add(s, mul(x, Y[k][j])), F(0))));
  const shift = (A, lam) => A.map((row, i) => row.map((x, j) => (i === j ? sub(x, lam) : x)));
  const matVec = (B, v) => B.map((row) => row.reduce((s, x, j) => add(s, mul(x, v[j])), F(0)));
  const isZeroMat = (M) => M.every((row) => row.every(isZ));
  function rankOf(A) {
    const n = A.length, M = A.map((row) => row.slice());
    let r = 0;
    for (let c = 0; c < n && r < n; c++) {
      let p = r; while (p < n && isZ(M[p][c])) p++;
      if (p === n) continue;
      [M[r], M[p]] = [M[p], M[r]];
      for (let i = r + 1; i < n; i++) { const f = div(M[i][c], M[r][c]); M[i] = M[i].map((x, j) => sub(x, mul(f, M[r][j]))); }
      r++;
    }
    return r;
  }
  function charPoly(A) {                         // Faddeev–LeVerrier：c[k] 是 x^k 的係數
    const n = A.length, c = Array(n + 1).fill(F(0));
    let M = A.map((row) => row.map(() => F(0)));
    c[n] = F(1);
    for (let k = 1; k <= n; k++) {
      M = matMul(A, M);
      for (let i = 0; i < n; i++) M[i][i] = add(M[i][i], c[n - k + 1]);
      const T = matMul(A, M);
      let tr = F(0); for (let i = 0; i < n; i++) tr = add(tr, T[i][i]);
      c[n - k] = div(tr, F(-k));
    }
    return c;
  }
  function intEigen(c) {                         // 和 C 版 intEigen 相同的搜尋順序：先 0，再 −1, 1, −2, 2, …（只試整除常數項的）
    let p = c.slice(), deg = c.length - 1;
    const lam = [], mult = [];
    while (deg > 0) {
      const a0 = Math.abs(p[0].n);
      let root = null;
      if (isZ(p[0])) root = 0;
      for (let q = 1; root === null && q <= a0; q++) {
        if (a0 % q) continue;
        for (const s of [-1, 1]) {
          let v = F(0); for (let k = deg; k >= 0; k--) v = add(mul(v, F(s * q)), p[k]);
          if (isZ(v)) { root = s * q; break; }
        }
      }
      if (root === null) return { ok: false, rest: p.slice(0, deg + 1) };
      const q = []; let carry = F(0);
      for (let k = deg; k >= 1; k--) { carry = add(mul(carry, F(root)), p[k]); q[k - 1] = carry; }
      p = q; deg--;
      const t = lam.indexOf(root);
      if (t < 0) { lam.push(root); mult.push(1); } else mult[t]++;
    }
    return { ok: true, lam, mult };
  }
  function nullBasis(B) {                        // RREF 的自由變數 → N(B) 的基底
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
    const out = [];
    for (let f = 0; f < n; f++) {
      if (piv.includes(f)) continue;
      const v = Array.from({ length: n }, (_, j) => F(j === f ? 1 : 0));
      piv.forEach((pc, i) => (v[pc] = neg(R[i][f])));
      out.push(v);
    }
    return out;
  }
  const independent = (cols) => {
    const n = cols[0].length;
    return rankOf(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j < cols.length ? cols[j][i] : F(0))))) === cols.length;
  };
  function inverse(P) {
    const n = P.length;
    const M = P.map((row, i) => row.concat(Array.from({ length: n }, (_, j) => F(i === j ? 1 : 0))));
    for (let c = 0; c < n; c++) {
      let p = c; while (p < n && isZ(M[p][c])) p++;
      if (p === n) return null;
      [M[c], M[p]] = [M[p], M[c]];
      const pv = M[c][c]; M[c] = M[c].map((x) => div(x, pv));
      for (let i = 0; i < n; i++) if (i !== c && !isZ(M[i][c])) { const f = M[i][c]; M[i] = M[i].map((x, j) => sub(x, mul(f, M[c][j]))); }
    }
    return M.map((row) => row.slice(n));
  }
  const vec = (v) => "(" + v.map(S).join(", ") + ")";
  const SUP = ["⁰", "¹", "²", "³", "⁴", "⁵"];
  const pw = (k) => (k === 1 ? "" : SUP[k]);
  const xl = (l) => (l === 0 ? "x" : l > 0 ? `(x − ${l})` : `(x + ${-l})`);
  const Al = (l) => (l === 0 ? "A" : l === 1 ? "A − I" : l === -1 ? "A + I" : l > 0 ? `A − ${l}I` : `A + ${-l}I`);
  function Ptxt(c) {
    let s = "";
    for (let k = c.length - 1; k >= 0; k--) {
      const a = c[k]; if (isZ(a)) continue;
      const abs = F(Math.abs(a.n), a.d);
      const body = k === 0 ? S(abs) : (abs.n === 1 && abs.d === 1 ? "" : S(abs)) + "x" + (k > 1 ? SUP[k] : "");
      s += s === "" ? (a.n < 0 ? "−" : "") + body : (a.n < 0 ? " − " : " + ") + body;
    }
    return s || "0";
  }
  // 分割 → 文字：[2, 1] → "2 + 1"
  const partTxt = (sizes) => sizes.join(" + ");

  function parse(text, maxN) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 2 || rows.length > maxN) return `請輸入 2×2～${maxN}×${maxN} 的方陣，列與列之間用分號 ; 隔開，例如 3 1; -1 1。`;
    const M = [];
    for (const r of rows) {
      const row = [];
      for (const t of r.split(/[\s,]+/).filter(Boolean)) {
        if (!/^-?\d+$/.test(t)) return `「${esc(t)}」不是整數（這個動畫只收整數，例如 3、-2）。`;
        if (Math.abs(+t) > 9) return `數字請在 −9～9 之間，畫面才放得下。`;
        row.push(F(+t));
      }
      M.push(row);
    }
    if (M.some((r) => r.length !== M.length)) return `Jordan 標準式只對<b>方陣</b>有意義。你輸入了 ${M.length} 列，每一列也要剛好 ${M.length} 個數。`;
    return M;
  }

  // 由 A 算出完整的 Jordan 結構（給兩個動畫共用）
  function analyse(A) {
    const n = A.length, c = charPoly(A), e = intEigen(c);
    if (!e.ok) return { n, c, ok: false, rest: e.rest };
    const per = e.lam.map((l, t) => {
      const B = shift(A, F(l)), alg = e.mult[t], r = [n], pows = [null];
      let P = B, k = 0;
      do { k++; r[k] = rankOf(P); pows[k] = P; P = matMul(P, B); } while (r[k] !== n - alg);
      r[k + 1] = r[k];
      const atLeast = [], exact = [];
      for (let s = 1; s <= k; s++) { atLeast[s] = r[s - 1] - r[s]; exact[s] = (r[s - 1] - r[s]) - (r[s] - r[s + 1]); }
      const sizes = [];
      for (let s = k; s >= 1; s--) for (let b = 0; b < exact[s]; b++) sizes.push(s);
      return { lam: l, alg, r, pows, top: k, atLeast, exact, sizes, B };
    });
    const blocks = [];                           // 依 λ、block 由大到小排：{ lam, size, start }
    let pos = 0;
    per.forEach((p) => p.sizes.forEach((s) => { blocks.push({ lam: p.lam, size: s, start: pos }); pos += s; }));
    const J = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => F(0)));
    blocks.forEach((b) => { for (let i = 0; i < b.size; i++) { J[b.start + i][b.start + i] = F(b.lam); if (i + 1 < b.size) J[b.start + i][b.start + i + 1] = F(1); } });
    return { n, c, ok: true, per, blocks, J };
  }
  const minPolyTxt = (an) => an.per.map((p) => xl(p.lam) + pw(p.top)).join("");
  const blockOf = (blocks, i, j) => blocks.findIndex((b) => i >= b.start && i < b.start + b.size && j >= b.start && j < b.start + b.size);
  const toneOf = (k) => "g" + ((k % 6) + 1);

  // ---------- 共用畫面：矩陣 ----------
  function drawMat(nodes, labels, m) {          // m = { key, title, M: 文字二維陣列, x, y, cs(i, j, t) → state, tone(i, j) → tone, cw }
    const rows = m.M.length, cols = m.M[0].length, GX = m.gx || 52, GY = m.gy || 34, CW = m.cw || 46;
    m.M.forEach((row, i) => row.forEach((t, j) => {
      const st = (m.cs && m.cs(i, j, t)) || (t === "0" || t === "" ? "muted" : "default");
      const node = { id: m.key + i + "_" + j, label: t, shape: "box", x: m.x + (j - (cols - 1) / 2) * GX, y: m.y + i * GY, w: CW, h: 28, state: st };
      const tn = m.tone && m.tone(i, j); if (tn) node.tone = tn;
      nodes.push(node);
    }));
    if (m.title) labels.push({ id: m.key + "t", x: m.x, y: m.y - 30, text: m.title, cls: "title" });
  }

  // ===================================================================
  // 動畫 1：由 rank(A − λI)^k 求 Jordan 結構
  // ===================================================================
  register("jordan-structure", function (root) {
    const W = 860, H = 460;
    const player = new Player(root, {
      title: "Jordan Structure Jordan 結構", width: W, height: H, code: CODE_STRUCT, wide: true,
      legend: [["compare", "正在算"], ["found", "已穩定／完成"], ["g1", "第 1 個 block"], ["g2", "第 2 個 block"], ["g3", "第 3 個 block"], ["g4", "第 4 個 block"]],
    });
    // 表格欄位：x 中心、寬
    const COL = { lam: [330, 50], a: [396, 62], r1: [464, 54], r2: [524, 54], r3: [584, 54], r4: [644, 54], g: [714, 62], b: [800, 96] };
    const TY = 92, RH = 40, MX = 150, MY = 78, JY = 318;

    function run(A) {
      const r = new Recorder(), n = A.length, an = analyse(A);
      const rowsState = [];                      // 每個 λ 的表格內容 { lam, a, r: [], g, b, cur, done }
      let cur = null;                            // 目前左上顯示的矩陣 { title, M }
      let showJ = false;
      const frame = (caption, line, o = {}) => {
        const nodes = [], labels = [];
        const M = cur ? cur.M : Ms(A), title = cur ? cur.title : "A";
        drawMat(nodes, labels, { key: "m", title, M, x: MX, y: MY + (4 - n) * 17, cs: (i, j, t) => (cur && cur.hl ? cur.hl(i, j, t) : (t === "0" ? "muted" : "default")) });
        // 表格
        const heads = { lam: "λ", a: "代數重數", r1: "r₁", r2: "r₂", r3: "r₃", r4: "r₄", g: "幾何重數", b: "blocks" };
        Object.keys(COL).forEach((k) => labels.push({ id: "th" + k, x: COL[k][0], y: TY - 32, text: heads[k], cls: "title" }));
        labels.push({ id: "tnote", x: 300, y: 28, text: "rₖ = rank(A − λI)ᵏ，r₀ = n = " + n, anchor: "start" });
        const nRows = Math.max(1, rowsState.length);
        for (let t = 0; t < Math.max(nRows, an.ok ? an.per.length : 1); t++) {
          const rs = rowsState[t], y = TY + t * RH;
          const box = (k, label, st) => nodes.push({ id: "c" + k + t, label, shape: "box", x: COL[k][0], y, w: COL[k][1], h: 30, state: st });
          box("lam", rs ? SN(rs.lam) : "", rs ? (rs.cur ? "compare" : "default") : "ghost");
          box("a", rs ? String(rs.a) : "", rs ? "default" : "ghost");
          for (let k = 1; k <= 4; k++) {
            const has = rs && rs.r[k] !== undefined, over = k > n;
            box("r" + k, has ? String(rs.r[k]) : over ? "—" : "", has ? (rs.curK === k ? "compare" : rs.stableK === k ? "found" : rs.stableK && k > rs.stableK ? "muted" : "default") : over ? "muted" : "ghost");
          }
          box("g", rs && rs.g !== undefined ? String(rs.g) : "", rs && rs.g !== undefined ? "default" : "ghost");
          box("b", rs && rs.b ? rs.b : "", rs && rs.b ? (rs.done ? "found" : "compare") : "ghost");
        }
        // J
        const JM = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (showJ ? S(an.J[i][j]) : "")));
        drawMat(nodes, labels, {
          key: "j", title: showJ ? "J（Jordan 標準式）" : "J（還不知道）", M: JM, x: MX, y: JY + (4 - n) * 17,
          cs: (i, j, t) => (!showJ ? "ghost" : blockOf(an.blocks, i, j) >= 0 ? (o.hlBlock !== undefined && blockOf(an.blocks, i, j) === o.hlBlock ? "active" : "default") : "muted"),
          tone: (i, j) => { if (!showJ) return null; const k = blockOf(an.blocks, i, j); return k >= 0 ? toneOf(k) : null; },
        });
        (o.notes || []).forEach((t, k) => labels.push({ id: "nt" + k, x: 300, y: 300 + k * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
        return { nodes, edges: [], labels, caption, line };
      };

      r.push(frame(`目標：找出和 A 相似、「最接近對角」的矩陣 J。做法完全不用找特徵向量，只要算 <b>rank</b>：先求特徵值與代數重數，再對每個 λ 算 r<sub>k</sub> = rank(A − λI)<sup>k</sup>，最後用「大小 ≥ k 的 block 數 = r<sub>k−1</sub> − r<sub>k</sub>」推出每種大小的 block 有幾個。`, null,
        { notes: [["① 特徵值與代數重數", "strong"], ["② 每個 λ：r₁, r₂, … 直到不再下降", ""], ["③ r₍ₖ₋₁₎ − rₖ = 大小 ≥ k 的 block 數", ""], ["④ 排出 J，讀出最小多項式", ""]] }));

      // ① 特徵多項式
      if (!an.ok) {
        r.push(frame(`det(xI − A) = ${Ptxt(an.c)}。${an.c.length - 1 === an.rest.length - 1 ? "" : "除掉整數根之後，"}剩下的因式 ${Ptxt(an.rest)} <b>沒有整數根</b>（是無理數或複數）。Jordan 標準式在複數上一定存在，但這個動畫只做整數特徵值，方便精確計算；請換一個矩陣（例如按上面的快捷鍵）。`, LS.nonint,
          { notes: [["有非整數的特徵值", "warn"], ["這個動畫只處理整數特徵值", ""]] }));
        return r.frames;
      }
      an.per.forEach((p) => rowsState.push({ lam: p.lam, a: p.alg, r: [] }));
      const facts = an.per.map((p) => `λ = ${SN(p.lam)}（代數重數 ${p.alg}）`).join("、");
      r.push(frame(`det(xI − A) = ${Ptxt(an.c)} = ${an.per.map((p) => xl(p.lam) + pw(p.alg)).join("")}。特徵值：${facts}。代數重數就是這個 λ 在 J 的對角線上出現幾次，也就是它所有 block 的<b>大小總和</b>。`, [LS.cp, LS.eig],
        { notes: [["特徵多項式 = " + an.per.map((p) => xl(p.lam) + pw(p.alg)).join(""), "strong"], ["每個 λ 的 block 大小加起來 = 代數重數", ""]] }));

      // ② 每個 λ
      an.per.forEach((p, t) => {
        const rs = rowsState[t];
        rowsState.forEach((x) => (x.cur = false)); rs.cur = true;
        const target = n - p.alg;
        if (p.alg === 1) {
          rs.r[1] = p.r[1]; rs.stableK = 1; rs.g = 1; rs.b = "1"; rs.done = true;
          cur = { title: Al(p.lam), M: Ms(p.B) };
          r.push(frame(`λ = ${SN(p.lam)} 只出現 1 次（代數重數 1），r₁ = rank(${Al(p.lam)}) = ${p.r[1]} = n − 1，已經是最低點。單根一定只有<b>一個 1×1 的 block</b>，不用再算下去。`, [LS.each, LS.stop],
            { notes: [[`λ = ${SN(p.lam)}：一個 1×1 block`, "ok"]] }));
          return;
        }
        for (let k = 1; k <= p.top; k++) {
          rs.r[k] = p.r[k]; rs.curK = k;
          cur = { title: k === 1 ? Al(p.lam) : `(${Al(p.lam)})${SUP[k]}`, M: Ms(p.pows[k]) };
          const drop = p.r[k - 1] - p.r[k];
          let cap = k === 1
            ? `λ = ${SN(p.lam)}：B = ${Al(p.lam)}，r₁ = rank B = ${p.r[1]}。n − r₁ = ${n - p.r[1]} 就是<b>幾何重數</b>（特徵空間的維度），也就是 λ = ${SN(p.lam)} 的 block 個數；r₀ − r₁ = ${drop} 個 block 的大小 ≥ 1。`
            : `r${"₀₁₂₃₄"[k]} = rank B${SUP[k]} = ${p.r[k]}，比上一次少 ${drop}：大小 ≥ ${k} 的 block 有 ${drop} 個。每多乘一次 B，每個 block 的 (J − λI) 冪零部分 rank 減 1，大小 ≥ ${k} 的 block 各貢獻 1。`;
          if (p.r[k] === target) {
            rs.stableK = k; rs.curK = 0;
            cap += `r${"₀₁₂₃₄"[k]} 已經等於 n − 代數重數 = ${n} − ${p.alg} = ${target}（只剩其他特徵值的部分），<b>不會再降</b>，停止。`;
          } else cap += `還沒降到 n − 代數重數 = ${target}，繼續乘。`;
          if (k === 1) rs.g = n - p.r[1];
          r.push(frame(cap, k === 1 ? [LS.shift, LS.rk] : [LS.rk, LS.stop],
            { notes: [[`r₀ = ${n}` + p.r.slice(1, k + 1).map((x, i) => `，r${"₀₁₂₃₄"[i + 1]} = ${x}`).join(""), "strong"], [p.r[k] === target ? `穩定在 ${target}：最大 block 大小 = ${k}` : `目標：降到 ${target}`, p.r[k] === target ? "ok" : ""]] }));
        }
        rs.curK = 0;
        const lines = [];
        for (let s = 1; s <= p.top; s++) lines.push(`大小 ≥ ${s}：r${"₀₁₂₃₄"[s - 1]} − r${"₀₁₂₃₄"[s]} = ${p.r[s - 1]} − ${p.r[s]} = ${p.atLeast[s]} 個`);
        const exactTxt = [];
        for (let s = p.top; s >= 1; s--) if (p.exact[s]) exactTxt.push(`大小 ${s} 的 ${p.exact[s]} 個`);
        rs.b = partTxt(p.sizes); rs.done = true;
        r.push(frame(`把相鄰兩個 r 相減：${lines.join("；")}。再相減得到「剛好大小 s」的個數：${exactTxt.join("、")}。所以 λ = ${SN(p.lam)} 的 block 大小是 <b>${partTxt(p.sizes)}</b>：總和 ${p.alg} = 代數重數、個數 ${p.sizes.length} = 幾何重數、最大的 ${p.top} 就是最小多項式中 ${xl(p.lam)} 的次方。`, LS.count,
          { notes: lines.map((x) => [x, ""]).concat([[`→ λ = ${SN(p.lam)} 的 blocks：${partTxt(p.sizes)}`, "ok"]]) }));
      });
      rowsState.forEach((x) => (x.cur = false));

      // ③ 排出 J
      showJ = true; cur = null;
      const names = an.blocks.map((b) => `J${"₀₁₂₃₄"[b.size]}(${SN(b.lam)})`);
      const diag = an.blocks.every((b) => b.size === 1);
      r.push(frame(`把所有 block 沿對角線排好（同一個 λ 放一起、大的在前），就是 <b>J = ${names.join(" ⊕ ")}</b>。不同顏色是不同的 block（分組色），每個 block 對角線是 λ、正上方一條 1，block 之間全是 0。最小多項式 m(x) = <b>${minPolyTxt(an)}</b>（每個 λ 取最大 block 的大小當次方）。${diag ? "所有 block 都是 1×1：A <b>可對角化</b>，J 就是對角矩陣 D。" : "有大小 ≥ 2 的 block：A <b>不可對角化</b>，J 是能找到的最接近對角的形式。"}`, LS.build,
        { notes: [["J = " + names.join(" ⊕ "), "strong"], ["m(x) = " + minPolyTxt(an), "ok"], [diag ? "全部 1×1：可對角化" : "有 ≥ 2 的 block：不可對角化", diag ? "ok" : "warn"]] }));
      return r.frames;
    }

    const PRESETS = {
      "3×3：2 + 1": "1 1 0; -1 3 0; -1 1 2",
      "2×2 重根": "3 1; -1 1",
      "3×3：單一 block": "1 1 0; -1 1 1; 0 1 1",
      "3×3：兩個特徵值": "1 2 -1; -2 5 -1; -2 2 1",
      "4×4：2 + 2": "0 2 -2 1; -1 2 -1 1; -1 1 0 1; -1 2 -2 2",
      "4×4：3 + 1": "1 1 0 0; 1 0 2 -1; 0 0 1 0; -1 2 -2 2",
      "4×4：混合": "1 2 -2 1; 0 2 0 0; 3 -3 5 -3; 5 -4 4 -3",
      "非整數特徵值": "0 -1; 1 0",
    };
    const inA = ui.input(player, { placeholder: "A，例如 3 1; -1 1", value: PRESETS["3×3：2 + 1"], width: 230 });
    const fail = (msg) => {
      inA.classList.add("is-error"); setTimeout(() => inA.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const A = parse(inA.value, 4); if (typeof A === "string") return fail(A);
      let frames; try { frames = run(A); } catch (e) { return fail("數字變得太大，超出精確計算的範圍，請換小一點的矩陣。"); }
      player.load(frames);
    };
    ui.button(player, "求 Jordan 結構", go);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inA.value = PRESETS[k]; go(); }, "ghost"));
    const demo = run(parse(PRESETS["3×3：2 + 1"], 4));
    demo[0].caption = iconHTML("play") + " 按播放看示範：3×3、λ = 2 三重根，用 rank 判斷 block 是 2 + 1。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：廣義特徵向量鏈與 P
  // ===================================================================
  register("jordan-chain", function (root) {
    const W = 880, H = 320;
    const player = new Player(root, {
      title: "Jordan Chains 廣義特徵向量鏈", width: W, height: H, code: CODE_CHAIN, wide: true,
      legend: [["compare", "正在算"], ["new", "剛算出的向量"], ["removed", "不能用的候選"], ["found", "驗證通過"], ["g1", "第 1 條鏈／block"], ["g2", "第 2 條鏈／block"], ["g3", "第 3 條鏈／block"]],
    });
    const X = { A: 110, M: 335, P: 575, J: 790 }, MY = 84;

    function run(A) {
      const r = new Recorder(), n = A.length, an = analyse(A);
      const cols = [];                           // P 的行：{ v, tone }
      let mid = null, newCols = [];
      const frame = (caption, line, o = {}) => {
        const nodes = [], labels = [];
        drawMat(nodes, labels, { key: "a", title: "A", M: Ms(A), x: X.A, y: MY });
        if (mid) drawMat(nodes, labels, { key: "m" + (mid.key || ""), title: mid.title, M: Ms(mid.M), x: X.M, y: MY, cs: (i, j, t) => (t === "0" ? "muted" : "compare") });
        const PM = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (cols[j] ? S(cols[j].v[i]) : "")));
        drawMat(nodes, labels, {
          key: "p", title: "P（行 = 鏈）", M: PM, x: X.P, y: MY,
          cs: (i, j) => (!cols[j] ? "ghost" : cols[j].bad ? "removed" : o.verified ? "found" : newCols.includes(j) ? "new" : "default"),
          tone: (i, j) => (cols[j] && !cols[j].bad && !newCols.includes(j) && !o.verified ? cols[j].tone : null),
        });
        if (an.ok) drawMat(nodes, labels, {
          key: "j", title: o.verified ? "P⁻¹AP" : "J（目標）", M: Ms(an.J), x: X.J, y: MY,
          cs: (i, j, t) => (o.verified ? "found" : blockOf(an.blocks, i, j) >= 0 ? "default" : "muted"),
          tone: (i, j) => { if (o.verified) return null; const k = blockOf(an.blocks, i, j); return k >= 0 ? toneOf(k) : null; },
        });
        (o.notes || []).forEach((t, k) => labels.push({ id: "nt" + k, x: 40, y: 220 + k * 28, text: t[0], cls: t[1] || "", anchor: "start" }));
        return { nodes, edges: [], labels, caption, line };
      };

      if (!an.ok) {
        r.push(frame(`det(xI − A) = ${Ptxt(an.c)} 有非整數的根，這個動畫只做整數特徵值，請換一個矩陣。`, null, { notes: [["有非整數的特徵值", "warn"]] }));
        return r.frames;
      }
      const names = an.blocks.map((b) => `J${"₀₁₂₃₄"[b.size]}(${SN(b.lam)})`);
      r.push(frame(`上一個動畫已經用 rank 求出 J = ${names.join(" ⊕ ")}。現在要找可逆的 P 使 <b>P⁻¹AP = J</b>。關鍵：大小 s 的 block 對應一條長度 s 的<b>鏈</b> v → (A − λI)v → … → 特徵向量，鏈上的向量依「特徵向量在前」排進 P 的行。長的鏈先選。`, null,
        { notes: [["J = " + names.join(" ⊕ "), "strong"], ["每個 block ↔ P 裡連續的幾行（同色）", ""], ["鏈：(A − λI)ˢ v = 0，但 (A − λI)ˢ⁻¹ v ≠ 0", ""]] }));

      let blockIdx = 0;
      an.per.forEach((p) => {
        const B = p.B;
        for (let s = p.top; s >= 1; s--) {
          const need = p.exact[s]; if (!need) continue;
          let Bk = B; for (let t = 1; t < s; t++) Bk = matMul(Bk, B);
          mid = { title: s === 1 ? Al(p.lam) : `(${Al(p.lam)})${SUP[s]}`, M: Bk, key: "" + p.lam + s };
          const cand = nullBasis(Bk);
          newCols = [];
          r.push(frame(`λ = ${SN(p.lam)} 需要 ${need} 條長度 ${s} 的鏈。鏈頂 v 要滿足 (${Al(p.lam)})${pw(s)}v = 0，所以從 ${s === 1 ? `N(${Al(p.lam)})` : `N((${Al(p.lam)})${SUP[s]})`} 的基底挑候選：${cand.map(vec).join("、")}。${s > 1 ? `候選還要滿足 (${Al(p.lam)})${pw(s - 1)}v ≠ 0，鏈才真的有 ${s} 個非零向量。` : "長度 1 的鏈就是一個特徵向量。"}`, [LC.pow, LC.cand],
            { notes: [[`候選：${cand.map(vec).join("、")}`, "strong"], [`要 ${need} 條長度 ${s} 的鏈`, ""]] }));
          let got = 0;
          for (let ci = 0; ci < cand.length && got < need; ci++) {
            const chain = []; chain[s - 1] = cand[ci];
            for (let t = s - 1; t >= 1; t--) chain[t - 1] = matVec(B, chain[t]);
            const start = cols.length, tone = toneOf(blockIdx);
            const trial = cols.map((x) => x.v).concat(chain);
            if (!independent(trial)) {
              const zeroBottom = chain[0].every(isZ);
              chain.forEach((v, t) => (cols[start + t] = { v, bad: true }));   // 暫時畫成紅色，推完這一格就拿掉
              r.push(frame(`試 v = ${vec(cand[ci])}：${s > 1 ? `往下乘得到 ${chain.slice(0, s - 1).map(vec).reverse().join(" → ")}，` : ""}${zeroBottom ? `鏈底變成 0，表示 (${Al(p.lam)})${pw(s - 1)}v = 0，v 其實在更短的鏈裡，不能當長度 ${s} 的鏈頂。` : "和已經放進 P 的向量<b>線性相依</b>，P 會不可逆。"}換下一個候選。`, LC.check,
                { notes: [[`v = ${vec(cand[ci])}：不能用`, "warn"], [zeroBottom ? "鏈底是 0" : "和已選的向量相依", ""]] }));
              cols.length = start;
              continue;
            }
            // 一步一步往下乘：中間改顯示 B = A − λI
            if (s > 1) mid = { title: Al(p.lam), M: B, key: "b" + p.lam };
            for (let t = s - 1; t >= 0; t--) {
              cols[start + t] = { v: chain[t], tone };
              newCols = [start + t];
              const cap = s === 1
                ? `取特徵向量 ${vec(chain[0])}，放在第 ${start + 1} 行：(${Al(p.lam)})v = 0，而且和已經放進 P 的向量線性獨立，P 才會可逆。`
                : t === s - 1
                ? `取鏈頂 v${"₀₁₂₃₄"[s]} = ${vec(chain[t])}，放在這條鏈的最後一行（第 ${start + t + 1} 行）。${s > 1 ? `檢查 (${Al(p.lam)})${pw(s - 1)}v ≠ 0，鏈的長度確實是 ${s}。` : `它是 λ = ${SN(p.lam)} 的特徵向量，而且和已選的向量線性獨立。`}`
                : `往下乘：v${"₀₁₂₃₄"[t + 1]} = (${Al(p.lam)})v${"₀₁₂₃₄"[t + 2]} = ${vec(chain[t])}，放在第 ${start + t + 1} 行。${t === 0 ? `它是鏈底，(${Al(p.lam)})v₁ = 0，也就是 λ = ${SN(p.lam)} 的<b>特徵向量</b>，排在這條鏈的最前面。` : ""}`;
              r.push(frame(cap, t === s - 1 ? LC.top : LC.down,
                { notes: s === 1 ? [[`A v = ${SN(p.lam)}·v`, "strong"], ["1×1 block：特徵向量本身就是一條鏈", ""]] : [[`A v${"₀₁₂₃₄"[t + 1]} = ${SN(p.lam)}·v${"₀₁₂₃₄"[t + 1]}${t > 0 ? ` + v${"₀₁₂₃₄"[t]}` : ""}`, "strong"], [t > 0 ? "這就是 J 第 " + (start + t + 1) + " 行上方那個 1 的由來" : "鏈底：特徵向量", ""]] }));
            }
            newCols = [];
            got++; blockIdx++;
            r.push(frame(`${s > 1 ? `第 ${start + 1}～${start + s} 行` : `第 ${start + 1} 行`}是一條完整的鏈${s > 1 ? `（${chain.map((_, i) => "v" + "₀₁₂₃₄"[i + 1]).join("、")}）` : ""}，和 J 的 ${names[blockIdx - 1]} 同色。${got < need ? "同樣大小還要再選一條。" : ""}`, LC.take,
              { notes: [[`${s > 1 ? `第 ${start + 1}～${start + s} 行` : `第 ${start + 1} 行`} ↔ ${names[blockIdx - 1]}`, "ok"]] }));
          }
        }
      });
      // 驗證
      mid = null;
      const Pm = Array.from({ length: n }, (_, i) => cols.map((c) => c.v[i]));
      const Pi = inverse(Pm), T = matMul(matMul(Pi, A), Pm);
      const ok = T.every((row, i) => row.every((x, j) => x.n === an.J[i][j].n && x.d === an.J[i][j].d));
      r.push(frame(`P 的 ${n} 行都填好了，det P ≠ 0。驗證：直接算 P⁻¹AP，結果${ok ? "<b>正好等於 J</b>" : "和 J 不同（不應該發生）"}。逐行看就是 AP = PJ：特徵向量那一行 Av₁ = λv₁；後面每一行 Av<sub>k</sub> = λv<sub>k</sub> + v<sub>k−1</sub>，多出來的 v<sub>k−1</sub> 就是 J 裡那個 1。`, LC.ret,
        { verified: ok, notes: [[ok ? "P⁻¹AP = J，驗證通過" : "驗證失敗", ok ? "ok" : "warn"], ["P 不唯一：鏈頂換一個合法的候選，P 就不同", ""]] }));
      return r.frames;
    }

    const PRESETS = {
      "3×3：2 + 1": "1 1 0; -1 3 0; -1 1 2",
      "2×2 重根": "3 1; -1 1",
      "3×3：單一 block": "1 1 0; -1 1 1; 0 1 1",
      "3×3：兩個特徵值": "1 2 -1; -2 5 -1; -2 2 1",
      "會跳過候選": "2 1 1; 0 2 1; 0 0 3",
      "相依的候選": "2 1 0; 0 2 0; 0 0 2",
    };
    const inA = ui.input(player, { placeholder: "A，例如 3 1; -1 1", value: PRESETS["3×3：2 + 1"], width: 200 });
    const fail = (msg) => {
      inA.classList.add("is-error"); setTimeout(() => inA.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const A = parse(inA.value, 3);
      if (typeof A === "string") return fail(A.replace("2×2～3×3", "2×2 或 3×3") + (inA.value.trim().split(/\s*[;\n]\s*/).filter(Boolean).length === 4 ? " 4×4 的鏈太長、畫面放不下，請改用上一個動畫看 Jordan 結構。" : ""));
      let frames; try { frames = run(A); } catch (e) { return fail("數字變得太大，超出精確計算的範圍，請換小一點的矩陣。"); }
      player.load(frames);
    };
    ui.button(player, "求鏈與 P", go);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inA.value = PRESETS[k]; go(); }, "ghost"));
    const demo = run(parse(PRESETS["3×3：2 + 1"], 3));
    demo[0].caption = iconHTML("play") + " 按播放看示範：J = J₂(2) ⊕ J₁(2)，先選長度 2 的鏈，再補一個特徵向量。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  const box = (id, label, x, y, state, w = 46, h = 28, tone) => { const b = { id, label, shape: "box", x, y, w, h, state }; if (tone) b.tone = tone; return b; };

  // 圖 1：J₄(λ) − λI = N 的次方：1 那條線每次往右上移一格
  figure("jordan-nilpotent-powers", () => {
    const nodes = [], labels = [], G = 30, CW = 26;
    const titles = ["N = J₄(λ) − λI", "N²", "N³", "N⁴ = 0"], ranks = ["rank 3", "rank 2", "rank 1", "rank 0"];
    for (let p = 1; p <= 4; p++) {
      const cx = 100 + (p - 1) * 180;
      labels.push({ id: "t" + p, x: cx, y: 26, text: titles[p - 1], cls: "title" });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const one = j - i === p;
        nodes.push(box(`n${p}${i}${j}`, one ? "1" : "0", cx + (j - 1.5) * G, 62 + i * G, one ? "active" : "muted", CW, 26));
      }
      labels.push({ id: "r" + p, x: cx, y: 200, text: ranks[p - 1], cls: p === 4 ? "warn" : "strong" });
    }
    labels.push({ id: "f", x: 370, y: 232, text: "每乘一次 N，1 那條線往右上移一格、rank 少 1；乘到第 4 次（= block 大小）全部變 0" });
    return { width: 740, height: 250, nodes, labels };
  });

  // 圖 2：6×6 的 Jordan 矩陣 J₂(3) ⊕ J₁(3) ⊕ J₃(−1)
  figure("jordan-form-blocks", () => {
    const blocks = [{ lam: "3", size: 2, start: 0 }, { lam: "3", size: 1, start: 2 }, { lam: "−1", size: 3, start: 3 }];
    const nodes = [], labels = [], G = 36, X0 = 70, Y0 = 40;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const k = blocks.findIndex((b) => i >= b.start && i < b.start + b.size && j >= b.start && j < b.start + b.size);
      let t = "0";
      if (k >= 0) t = i === j ? blocks[k].lam : j === i + 1 ? "1" : "0";
      nodes.push(box(`c${i}${j}`, t, X0 + j * G, Y0 + i * G, k >= 0 ? "default" : "muted", 32, 30, k >= 0 ? toneOf(k) : null));
    }
    const notes = [
      ["J₂(3)：λ = 3 的 2×2 block", "strong"], ["J₁(3)：λ = 3 的 1×1 block", "strong"], ["J₃(−1)：λ = −1 的 3×3 block", "strong"],
      ["λ = 3：代數重數 2 + 1 = 3、幾何重數 2（2 個 block）", ""],
      ["λ = −1：代數重數 3、幾何重數 1（1 個 block）", ""],
      ["特徵多項式 (x − 3)³(x + 1)³", ""], ["最小多項式 (x − 3)²(x + 1)³", "ok"],
    ];
    notes.forEach((t, k) => labels.push({ id: "n" + k, x: 330, y: 44 + k * 30, text: t[0], cls: t[1], anchor: "start" }));
    return { width: 720, height: 260, nodes, labels };
  });

  // 圖 3：點圖：每一行（直的）是一個 block，第 k 列的點數 = r₍ₖ₋₁₎ − rₖ
  figure("jordan-dot-diagram", () => {
    const sizes = [3, 2, 1], r = [8, 5, 3, 2, 2], nodes = [], labels = [], G = 46, X0 = 110, Y0 = 70;
    sizes.forEach((s, b) => {
      labels.push({ id: "h" + b, x: X0 + b * G, y: Y0 - 36, text: `J${"₀₁₂₃"[s]}`, cls: "title" });
      for (let k = 0; k < s; k++) nodes.push(box(`d${b}${k}`, "", X0 + b * G, Y0 + k * G, "default", 34, 34, toneOf(b)));
    });
    for (let k = 1; k <= 4; k++) {
      const cnt = r[k - 1] - r[k];
      labels.push({ id: "row" + k, x: 260, y: Y0 + (k - 1) * G + 5, text: `第 ${k} 列：r${"₀₁₂₃₄"[k - 1]} − r${"₀₁₂₃₄"[k]} = ${r[k - 1]} − ${r[k]} = ${cnt} 格（大小 ≥ ${k} 的 block 數）`, cls: cnt ? "" : "warn", anchor: "start" });
    }
    labels.push({ id: "f", x: 40, y: 262, text: "8×8、λ 的代數重數 6：r₀..r₄ = 8, 5, 3, 2, 2；直的每一行是一個 block，高度就是 block 大小", anchor: "start" });
    return { width: 720, height: 280, nodes, labels };
  });

  // 圖 4：4×4、只有一個特徵值 λ 的五種 Jordan 結構
  figure("jordan-partitions-4", () => {
    const parts = [[4], [3, 1], [2, 2], [2, 1, 1], [1, 1, 1, 1]], nodes = [], labels = [], G = 24, CW = 22;
    const geo = ["1", "2", "2", "3", "4"], mp = ["(x − λ)⁴", "(x − λ)³", "(x − λ)²", "(x − λ)²", "x − λ"], rk = ["3, 2, 1, 0", "2, 1, 0", "2, 0", "1, 0", "0"];
    parts.forEach((pp, q) => {
      const cx = 80 + q * 145, X0 = cx - 1.5 * G;
      let pos = 0;
      const owner = [];
      pp.forEach((s, b) => { for (let i = 0; i < s; i++) owner[pos + i] = { b, start: pos, size: s }; pos += s; });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const o = owner[i], inB = j >= o.start && j < o.start + o.size;
        const t = !inB ? "" : i === j ? "λ" : j === i + 1 ? "1" : "";
        nodes.push(box(`p${q}${i}${j}`, t, X0 + j * G, 50 + i * G, inB ? "default" : "muted", CW, 22, inB ? toneOf(o.b) : null));
      }
      labels.push({ id: "t" + q, x: cx, y: 24, text: pp.join(" + "), cls: "title" });
      labels.push({ id: "g" + q, x: cx, y: 172, text: "幾何重數 " + geo[q] });
      labels.push({ id: "m" + q, x: cx, y: 198, text: "m = " + mp[q], cls: "strong" });
      labels.push({ id: "r" + q, x: cx, y: 224, text: "r: " + rk[q] });
    });
    labels.push({ id: "f", x: 370, y: 254, text: "3 + 1 與 2 + 2 的幾何重數都是 2，要靠最小多項式（或 r₂）才分得開", cls: "warn" });
    return { width: 740, height: 270, nodes, labels };
  });

  // 圖 5：鏈的示意：v₃ → v₂ → v₁ → 0、w₁ → 0
  figure("jordan-chain-diagram", () => {
    const nodes = [
      { id: "v3", label: "v₃", x: 90, y: 70, shape: "circle", r: 24, state: "default", tone: "g1" },
      { id: "v2", label: "v₂", x: 250, y: 70, shape: "circle", r: 24, state: "default", tone: "g1" },
      { id: "v1", label: "v₁", x: 410, y: 70, shape: "circle", r: 24, state: "found", tone: "g1" },
      { id: "z1", label: "0", x: 570, y: 70, shape: "circle", r: 20, state: "muted" },
      { id: "w1", label: "w₁", x: 410, y: 170, shape: "circle", r: 24, state: "found", tone: "g2" },
      { id: "z2", label: "0", x: 570, y: 170, shape: "circle", r: 20, state: "muted" },
    ];
    const edges = [["v3", "v2"], ["v2", "v1"], ["v1", "z1"], ["w1", "z2"]].map(([a, b]) => ({ from: a, to: b, directed: true }));
    const labels = [
      { id: "e1", x: 170, y: 52, text: "A − λI" }, { id: "e2", x: 330, y: 52, text: "A − λI" }, { id: "e3", x: 490, y: 52, text: "A − λI" }, { id: "e4", x: 490, y: 152, text: "A − λI" },
      { id: "c1", x: 90, y: 118, text: "鏈頂", cls: "strong" }, { id: "c2", x: 410, y: 118, text: "特徵向量", cls: "strong" },
      { id: "p", x: 330, y: 226, text: "P = [ v₁  v₂  v₃ | w₁ ]  →  P⁻¹AP = J₃(λ) ⊕ J₁(λ)", cls: "title" },
    ];
    return { width: 660, height: 250, nodes, edges, labels };
  });
})();
