/* =====================================================================
   Equivalence Relations（等價關係與分割）主題的視覺化
   - eq-lab     : 關係 → 分割。輸入集合大小與序對（或點矩陣格子），先檢查自反、對稱、遞移，
                  不成立時標出反例；成立時逐列把元素歸入等價類，最後把矩陣重排成對角區塊。
                  另可逐步補成等價閉包（自反 → 對稱 → 遞移）
   - bell-table : 分割計數。輸入 n（1～7），逐格用 S(m, k) = k·S(m−1, k) + S(m−1, k−1) 填表，
                  每列加總得到 Bell 數；n ≤ 4 時列出全部分割
   - 靜態圖：eq-near-miss、eq-mod3、eq-blocks、eq-partition-check、eq-union-fail、eq-refinement
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 由 .work/gen_code.py 從 code/discrete-math/equivalence-relations.c 抽出，不要手改
  // CODE-BEGIN
  const CODE = {
    check: [
      "int isReflexive(void) {",
      "  for (int i = 0; i < n; i++)",
      "    if (!R[i][i]) return 0;                      /* 少了 (i, i) */",
      "  return 1;",
      "}",
      "",
      "int isSymmetric(void) {",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = i + 1; j < n; j++)",
      "      if (R[i][j] != R[j][i]) return 0;          /* 只有單向 */",
      "  return 1;",
      "}",
      "",
      "int isTransitive(void) {",
      "  for (int a = 0; a < n; a++)",
      "    for (int b = 0; b < n; b++)",
      "      if (R[a][b])",
      "        for (int c = 0; c < n; c++)",
      "          if (R[b][c] && !R[a][c]) return 0;     /* a → b → c，卻沒有 a → c */",
      "  return 1;",
      "}",
      "",
      "int isEquivalence(void) {",
      "  return isReflexive() && isSymmetric() && isTransitive();",
      "}",
      "",
      "int findClasses(void) {",
      "  int k = 0;                                     /* 目前有幾個等價類 */",
      "  for (int i = 0; i < n; i++) cls[i] = -1;",
      "  for (int i = 0; i < n; i++) {",
      "    if (cls[i] != -1) continue;                  /* 已經歸到某一類 */",
      "    for (int j = 0; j < n; j++)",
      "      if (R[i][j]) cls[j] = k;                   /* [i] = { j | i R j } */",
      "    k++;                                         /* i 是新一類的代表 */",
      "  }",
      "  return k;",
      "}",
    ],
    closure: [
      "void equivalenceClosure(void) {",
      "  for (int i = 0; i < n; i++) R[i][i] = 1;                 /* 自反 */",
      "  for (int i = 0; i < n; i++)",
      "    for (int j = 0; j < n; j++)",
      "      if (R[i][j]) R[j][i] = 1;                            /* 對稱 */",
      "  for (int k = 0; k < n; k++)",
      "    for (int i = 0; i < n; i++)",
      "      for (int j = 0; j < n; j++)",
      "        if (R[i][k] && R[k][j]) R[i][j] = 1;               /* 遞移 */",
      "}",
    ],
    bell: [
      "void buildStirling(int maxN) {",
      "  memset(S, 0, sizeof S);",
      "  S[0][0] = 1;",
      "  for (int m = 1; m <= maxN; m++)",
      "    for (int k = 1; k <= m; k++)",
      "      S[m][k] = k * S[m - 1][k] + S[m - 1][k - 1];   /* 加入舊的 k 塊之一，或自成一塊 */",
      "  for (int m = 0; m <= maxN; m++) {",
      "    B[m] = 0;",
      "    for (int k = 0; k <= m; k++) B[m] += S[m][k];     /* Bell 數 = 這一列的和 */",
      "  }",
      "}",
    ],
  };
  // CODE-END

  const lnIn = (code) => (s, from = 0) => code.findIndex((l, k) => k >= from && l.includes(s)) + 1;
  const lnC = lnIn(CODE.check), lnZ = lnIn(CODE.closure), lnB = lnIn(CODE.bell);
  const LC = {
    refl: lnC("if (!R[i][i]) return 0;"),
    sym: lnC("if (R[i][j] != R[j][i]) return 0;"),
    transFor: lnC("if (R[a][b])"),
    trans: lnC("if (R[b][c] && !R[a][c]) return 0;"),
    eq: lnC("return isReflexive() && isSymmetric() && isTransitive();"),
    init: lnC("for (int i = 0; i < n; i++) cls[i] = -1;"),
    skip: lnC("if (cls[i] != -1) continue;"),
    assign: lnC("if (R[i][j]) cls[j] = k;"),
    ret: lnC("return k;"),
  };
  const LZ = {
    refl: lnZ("R[i][i] = 1;"),
    sym: lnZ("if (R[i][j]) R[j][i] = 1;"),
    trans: lnZ("if (R[i][k] && R[k][j]) R[i][j] = 1;"),
  };
  const LB = {
    base: lnB("S[0][0] = 1;"),
    rec: lnB("S[m][k] = k * S[m - 1][k] + S[m - 1][k - 1];"),
    sum: lnB("B[m] += S[m][k];"),
  };

  const MAX_N = 6;
  // 等價類的顏色：用分組色 tone g1～g6（CLAUDE.md 9.4），狀態色只留給真正的狀態（檢查中、反例、缺少）
  const CLS = ["g1", "g2", "g3", "g4", "g5", "g6"];
  // cellState 的值可以是狀態（"compare"、"removed"…）或分組色（"g1"～"g6"）
  const look = (s, dflt) => (/^g\d$/.test(s || "") ? { tone: s, state: "default" } : { state: s || dflt });
  const pairStr = (i, j) => `(${i + 1}, ${j + 1})`;
  const list = (arr, max = 4) => (arr.length > max ? arr.slice(0, max).join("、") + ` 等 ${arr.length} 個` : arr.join("、"));
  const setStr = (arr) => "{" + arr.map((i) => i + 1).join(", ") + "}";
  const empty = (n) => Array.from({ length: n }, () => new Array(n).fill(0));
  const copy = (M) => M.map((r) => r.slice());

  // ---------- 解析序對：(1,2) (2,3)、1,2 2,3 都可以；空白或 ∅ 表示空關係 ----------
  function parsePairs(text, n) {
    const s = text.trim();
    if (s === "" || s === "∅" || s === "{}") return [];
    const out = [];
    const rest = s.replace(/[({]?\s*(\d+)\s*[,，]\s*(\d+)\s*[)}]?/g, (_, a, b) => { out.push([+a, +b]); return " "; });
    if (/[^\s,，;；{}]/.test(rest)) {
      const bad = rest.trim().split(/\s+/)[0];
      return `看不懂「${esc(bad)}」：序對請寫成 <code>(1,2) (2,1)</code> 或 <code>1,2 2,1</code>，元素用 1～${n} 的數字。`;
    }
    const big = out.find(([a, b]) => a < 1 || b < 1 || a > n || b > n);
    if (big) return `序對 (${big[0]}, ${big[1]}) 超出範圍：集合大小是 ${n}，元素只能是 1～${n}。要用更大的元素，先把左邊的集合大小改大（最多 ${MAX_N}）。`;
    return out.map(([a, b]) => [a - 1, b - 1]);
  }
  const toText = (M) => {
    const ps = [];
    M.forEach((row, i) => row.forEach((v, j) => v && ps.push(`(${i + 1},${j + 1})`)));
    return ps.join(" ");
  };

  // ---------- 0-1 矩陣：格子是方塊節點；order 是列／行要放的元素順序 ----------
  function drawMatrix(pre, M, x0, y0, cs, cellState, opt = {}) {
    const n = M.length, nodes = [], labels = [];
    const order = opt.order || [...Array(n).keys()];
    if (opt.title) labels.push({ id: pre + "t", x: x0 + (n * cs) / 2, y: y0 - 40, text: opt.title, cls: "title" });
    order.forEach((e, p) => {
      labels.push({ id: pre + "h" + e, x: x0 + p * cs + cs / 2, y: y0 - 16, text: String(e + 1) });
      labels.push({ id: pre + "r" + e, x: x0 - 14, y: y0 + p * cs + cs / 2 + 1, text: String(e + 1) });
    });
    order.forEach((i, pi) => order.forEach((j, pj) => {
      const v = M[i][j], st = cellState[i + "," + j];
      nodes.push({ id: pre + i + "_" + j, label: String(v), shape: "box", w: cs - 4, h: cs - 4, x: x0 + pj * cs + cs / 2, y: y0 + pi * cs + cs / 2, ...look(st, v ? "default" : "muted") });
    }));
    return { nodes, labels };
  }

  // 由等價關係算出等價類（照 findClasses() 的順序）
  function classesOf(M) {
    const n = M.length, cls = new Array(n).fill(-1), groups = [];
    for (let i = 0; i < n; i++) {
      if (cls[i] !== -1) continue;
      const g = [];
      for (let j = 0; j < n; j++) if (M[i][j]) { cls[j] = groups.length; g.push(j); }
      groups.push(g);
    }
    return { cls, groups };
  }

  // ===================================================================
  // 互動動畫 1：關係 → 分割
  // ===================================================================
  register("eq-lab", function (root) {
    const W = 720, H = 372;
    const player = new Player(root, {
      title: "Relation to Partition 關係 → 分割", width: W, height: H, wide: true, code: CODE.check,
      legend: [["compare", "正在檢查"], ["removed", "反例"], ["new", "缺少（要補）的序對"], ["muted", "0"]],
    });
    let n = 6, M = empty(6);

    const nIn = ui.input(player, { value: "6", width: 46, type: "number" });
    nIn.setAttribute("aria-label", "集合大小 n（2～6）");
    nIn.title = "集合大小 n（2～6）";
    const pIn = ui.input(player, { value: "", width: 250, placeholder: "(1,1) (1,2) (2,1) (2,2)" });
    pIn.setAttribute("aria-label", "序對");

    const cs = () => (n <= 4 ? 34 : 30);
    const MX = 48, MY = 86;                 // 左邊矩陣
    const EX0 = 292, EY = 82;               // 中間：尚未分類的元素
    const CX = 278, CY = 136, CDY = 36;     // 中間：等價類一列一列往下排
    const RX = 548;                         // 右邊：重排後的矩陣

    // opt: M（要畫的矩陣）, cells, info, assign（元素 → 類別）, groups, hot（中間要強調的元素）, right（重排順序）, rcells
    function frame(caption, line, opt = {}) {
      const Mx = opt.M || M;
      const c = cs();
      const mat = drawMatrix("m", Mx, MX, MY, c, opt.cells || {}, { title: "矩陣 M（原順序）" });
      const nodes = mat.nodes, labels = mat.labels;
      const cnt = Mx.reduce((s, r) => s + r.reduce((a, b) => a + b, 0), 0);
      labels.push({ id: "cnt", x: MX + (n * c) / 2, y: MY + n * c + 22, text: `n = ${n}，|R| = ${cnt}` });
      (opt.info || []).forEach((t, k) => labels.push({ id: "i" + k, x: MX - 20, y: MY + n * c + 50 + k * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      // 中間：元素
      const assign = opt.assign || new Array(n).fill(-1), groups = opt.groups || [];
      labels.push({ id: "et", x: 392, y: 46, text: opt.groups ? "等價類" : "元素", cls: "title" });
      const slot = {};
      groups.forEach((g, k) => {
        labels.push({ id: "cl" + k, x: CX, y: CY + k * CDY + 1, text: `[${g[0] + 1}]`, cls: "strong", anchor: "start" });
        g.forEach((e, p) => (slot[e] = { x: CX + 54 + p * 32, y: CY + k * CDY }));
      });
      let free = 0;
      for (let e = 0; e < n; e++) {
        const s = slot[e] || { x: EX0 + free++ * 32, y: EY };
        const tone = assign[e] >= 0 ? CLS[assign[e] % CLS.length] : undefined;
        nodes.push({ id: "e" + e, label: String(e + 1), x: s.x, y: s.y, r: 13, tone, state: (opt.hot || {})[e] || "default" });
      }
      if (opt.groups && free) labels.push({ id: "ef", x: EX0 - 22, y: EY + 1, text: "未分類", anchor: "end" });
      // 右邊：重排後的矩陣
      if (opt.right) {
        const rc = n <= 4 ? 32 : 26;
        const r = drawMatrix("r", Mx, RX, MY, rc, opt.rcells || {}, { order: opt.right, title: "依等價類重排" });
        nodes.push(...r.nodes); labels.push(...r.labels);
      }
      return { nodes, labels, caption, line };
    }

    // ---------- 檢查三性質，成立就分類 ----------
    function checkOp() {
      player.setCode(CODE.check);
      const r = new Recorder();
      const res = [];
      const NAMES = ["自反", "對稱", "遞移"];
      const info = (cur) => NAMES.map((nm, k) => (k < res.length ? [`${nm}：${res[k] ? "成立" : "不成立"}`, res[k] ? "ok" : "warn"] : [k === cur ? `${nm}：檢查中…` : `${nm}：—`, ""]));
      const cnt = M.reduce((s, row) => s + row.reduce((a, b) => a + b, 0), 0);
      r.push(frame(`A = ${setStr([...Array(n).keys()])} 上的關係 R 有 <b>${cnt}</b> 個序對（左邊矩陣：第 i 列第 j 行是 1 ⇔ i R j）。等價關係要同時滿足<b>自反、對稱、遞移</b>，先逐一檢查。`, null, { info: info(-1) }));

      // 1. 自反
      const noLoop = [...Array(n).keys()].filter((i) => !M[i][i]);
      res.push(noLoop.length === 0);
      { const cells = {}; for (let i = 0; i < n; i++) cells[i + "," + i] = M[i][i] ? "found" : "removed";
        r.push(frame(noLoop.length === 0
          ? `<b>自反</b>：對角線 ${n} 格全是 1，每個元素都和自己有關係 → 成立。`
          : `<b>自反</b>：對角線要<b>全部</b>是 1，但 ${list(noLoop.map((i) => pairStr(i, i)))} 是 0（紅色）→ 不成立。少了 (a, a)，a 連「和自己同一類」都做不到。`, LC.refl, { cells, info: info(0) })); }

      // 2. 對稱
      const diff = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (M[i][j] !== M[j][i]) diff.push(M[i][j] ? [i, j] : [j, i]);
      res.push(diff.length === 0);
      { const cells = {};
        diff.forEach(([a, b]) => { cells[a + "," + b] = "removed"; cells[b + "," + a] = "new"; });
        if (!diff.length) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && M[i][j]) cells[i + "," + j] = "found";
        r.push(frame(diff.length === 0
          ? `<b>對稱</b>：沿對角線對折，M[i][j] 都等於 M[j][i]（M = Mᵀ）→ 成立。「a 和 b 同類」本來就不分先後。`
          : `<b>對稱</b>：${list(diff.map(([a, b]) => `${pairStr(a, b)} 有、${pairStr(b, a)} 沒有`), 3)}（紅色是有的那格、紫色是缺的那格）→ 不成立。`, LC.sym, { cells, info: info(1) })); }

      // 3. 遞移：以每個元素 b 當中間點
      const missAll = [];
      let shown = 0;
      for (let b = 0; b < n; b++) {
        const ins = [...Array(n).keys()].filter((a) => a !== b && M[a][b]), outs = [...Array(n).keys()].filter((c) => c !== b && M[b][c]);
        if (!ins.length || !outs.length) continue;       // 只經過自環的路一定有捷徑，不用看
        const cells = {}, miss = [];
        ins.forEach((a) => (cells[a + "," + b] = "compare"));
        outs.forEach((c) => (cells[b + "," + c] = "compare"));
        ins.forEach((a) => outs.forEach((c) => {
          if (M[a][c]) { if (!cells[a + "," + c]) cells[a + "," + c] = "found"; }
          else { cells[a + "," + c] = "new"; miss.push([a, c]); }
        }));
        miss.forEach((p) => { if (!missAll.some((q) => q[0] === p[0] && q[1] === p[1])) missAll.push(p); });
        shown++;
        r.push(frame(miss.length === 0
          ? `<b>遞移</b>：以 <b>${b + 1}</b> 當中間點：${list(ins.map((a) => a + 1 + ""))} → ${b + 1} → ${list(outs.map((c) => c + 1 + ""))}（藍色），每條 a → ${b + 1} → c 都有 a → c（綠色）。`
          : `<b>遞移</b>：以 <b>${b + 1}</b> 當中間點，缺少 ${list(miss.map(([a, c]) => pairStr(a, c)))}（紫色）：${miss[0][0] + 1} R ${b + 1} 且 ${b + 1} R ${miss[0][1] + 1}，卻沒有 ${miss[0][0] + 1} R ${miss[0][1] + 1}${miss[0][0] === miss[0][1] ? "（a = c，缺的是自環）" : ""}。`,
          miss.length ? LC.trans : LC.transFor, { cells, info: info(2) }));
      }
      res.push(missAll.length === 0);
      if (!shown) r.push(frame(`<b>遞移</b>：沒有兩個<b>不同</b>元素之間的兩步路 a → b → c，條件自動成立。`, LC.transFor, { info: info(3) }));

      if (!res.every(Boolean)) {
        const bad = NAMES.filter((_, k) => !res[k]);
        const cells = {};
        noLoop.forEach((i) => (cells[i + "," + i] = "new"));
        diff.forEach(([a, b]) => (cells[b + "," + a] = "new"));
        missAll.forEach(([a, c]) => (cells[a + "," + c] = "new"));
        r.push(frame(`結論：<b>${bad.join("、")}</b>不成立，R <b>不是</b>等價關係，不能分類（紫色是目前看得出來要補的序對）。按「補成等價閉包」可以看包含 R 的最小等價關係。`, LC.eq, { cells, info: info(3) }));
        return r.frames;
      }

      // ---------- 分類：findClasses() ----------
      const { cls, groups } = classesOf(M);
      const assign = new Array(n).fill(-1), shownG = [];
      r.push(frame(`三個性質都成立 → R 是<b>等價關係</b>。接著照 findClasses() 從第 1 列往下掃：還沒分類的元素 i，第 i 列的 1 就是和 i 同一類的全部元素 [i] = { j | i R j }。`, LC.init, { info: info(3), assign, groups: shownG }));
      for (let i = 0; i < n; i++) {
        if (assign[i] !== -1) {
          const k = assign[i];
          r.push(frame(`元素 ${i + 1} 已經在 [${groups[k][0] + 1}] 裡，跳過。同一類的列都一樣（等價類不是相同就是不相交），不用再掃。`, LC.skip,
            { info: info(3), assign, groups: shownG, hot: { [i]: "compare" } }));
          continue;
        }
        const k = shownG.length, g = groups[k], cells = {};
        for (let j = 0; j < n; j++) if (M[i][j]) cells[i + "," + j] = CLS[k % CLS.length];
        g.forEach((j) => (assign[j] = k));
        shownG.push(g);
        r.push(frame(`第 ${i + 1} 列的 1 在第 ${list(g.map((j) => j + 1 + ""), 6)} 行 → <b>[${i + 1}] = ${setStr(g)}</b>，這是第 ${k + 1} 類，${i + 1} 是它的代表。${g.length === 1 ? "只有自己：這一類只有一個元素。" : ""}`, LC.assign,
          { cells, info: info(3), assign, groups: shownG }));
      }
      const order = groups.flat();
      const rcells = {}, cellsL = {};
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (M[i][j]) rcells[i + "," + j] = cellsL[i + "," + j] = CLS[cls[i] % CLS.length];
      const sizes = groups.map((g) => g.length);
      const sumSq = sizes.map((s) => s + "²").join(" + ");
      r.push(frame(`共 <b>${groups.length}</b> 個等價類：${groups.map(setStr).join("、")}，它們互不相交、聯集是 A，正好是 A 的一個<b>分割</b>。把列和行照 ${order.map((e) => e + 1).join(", ")} 重排，矩陣變成<b>對角區塊</b>：每一類是一個全 1 的方塊，方塊外全是 0。|R| = ${sumSq} = ${sizes.reduce((a, s) => a + s * s, 0)}。`, LC.ret,
        { cells: cellsL, info: info(3), assign, groups: shownG, right: order, rcells }));
      return r.frames;
    }

    // ---------- 等價閉包：自反 → 對稱 → 遞移 ----------
    function closureOp() {
      player.setCode(CODE.closure);
      const r = new Recorder();
      const A = copy(M), orig = copy(M);
      const added = () => { const c = {}; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (A[i][j] && !orig[i][j]) c[i + "," + j] = "new"; return c; };
      r.push(frame(`等價閉包 = 包含 R 的<b>最小</b>等價關係。順序是先自反、再對稱、最後遞移（Warshall），紫色是補上的序對。`, null, { M: copy(A) }));
      const a1 = [];
      for (let i = 0; i < n; i++) if (!A[i][i]) { A[i][i] = 1; a1.push(pairStr(i, i)); }
      r.push(frame(a1.length ? `<b>自反</b>：補上對角線 ${list(a1)}。` : `<b>自反</b>：對角線本來就全是 1，不用補。`, LZ.refl, { M: copy(A), cells: added() }));
      const a2 = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (A[i][j] && !A[j][i]) { A[j][i] = 1; a2.push(pairStr(j, i)); }
      r.push(frame(a2.length ? `<b>對稱</b>：每個 (i, j) 補上反向 (j, i)：${list(a2)}。` : `<b>對稱</b>：本來就對稱，不用補。`, LZ.sym, { M: copy(A), cells: added() }));
      let any = false;
      for (let k = 0; k < n; k++) {
        const a3 = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (A[i][k] && A[k][j] && !A[i][j]) { A[i][j] = 1; a3.push(pairStr(i, j)); }
        if (!a3.length) continue;
        any = true;
        const cells = added();
        for (let t = 0; t < n; t++) {           // 第 k 行（誰 R k）、第 k 列（k R 誰）
          if (A[t][k] && !cells[t + "," + k]) cells[t + "," + k] = "compare";
          if (A[k][t] && !cells[k + "," + t]) cells[k + "," + t] = "compare";
        }
        r.push(frame(`<b>遞移</b>：允許經過 ${k + 1} 當中間點，i R ${k + 1} 且 ${k + 1} R j 就補 (i, j)：新增 ${list(a3)}。`, LZ.trans, { M: copy(A), cells }));
      }
      if (!any) r.push(frame(`<b>遞移</b>：每個中間點都沒有缺的捷徑，不用補。`, LZ.trans, { M: copy(A), cells: added() }));
      const tot = Object.keys(added()).length;
      M = A; pIn.value = toText(M);
      const { groups } = classesOf(M);
      r.push(frame(`完成：共補了 <b>${tot}</b> 對，現在是等價關係，等價類是 ${groups.map(setStr).join("、")}。按「檢查並分類」逐步看分類與重排。（先對稱再遞移不能倒過來：先遞移、後補對稱，可能又冒出新的兩步路。）`, null, { M: copy(A), cells: added() }));
      return r.frames;
    }

    function readInputs() {
      const v = ui.int(nIn, { min: 2, max: MAX_N });
      if (v === null) { showError(`集合大小請輸入 2～${MAX_N} 的整數：再大矩陣就畫不下。`); return false; }
      const ps = parsePairs(pIn.value, v);
      if (typeof ps === "string") {
        pIn.classList.add("is-error"); setTimeout(() => pIn.classList.remove("is-error"), 700);
        showError(ps); return false;
      }
      n = v; M = empty(n);
      ps.forEach(([a, b]) => (M[a][b] = 1));
      return true;
    }
    function showError(msg) { player.load([frame(iconHTML("alert") + " " + msg, null)], { autoplay: false }); }
    function setRel(size, pairs) {
      n = size; M = empty(n);
      pairs.forEach(([a, b]) => (M[a - 1][b - 1] = 1));
      nIn.value = String(n); pIn.value = toText(M);
    }
    const fromBlocks = (size, blocks) => {
      const ps = [];
      blocks.forEach((b) => b.forEach((x) => b.forEach((y) => ps.push([x, y]))));
      return [size, ps];
    };

    ui.button(player, "檢查並分類", () => { if (readInputs()) player.load(checkOp()); });
    ui.button(player, "補成等價閉包", () => { if (readInputs()) player.load(closureOp()); });
    const EX = {
      "mod 3": fromBlocks(6, [[1, 4], [2, 5], [3, 6]]),
      "缺自反": [3, [[1, 1], [1, 2], [2, 1], [2, 2]]],
      "缺對稱": [3, [[1, 1], [2, 2], [3, 3], [1, 2]]],
      "缺遞移": [3, [[1, 1], [2, 2], [3, 3], [1, 2], [2, 1], [2, 3], [3, 2]]],
      "中央 112 矩陣": [6, [[1, 6], [2, 3], [2, 4], [2, 5], [3, 4], [3, 5], [4, 4], [4, 5], [6, 6]]],
    };
    Object.keys(EX).forEach((k) => ui.button(player, k, () => { setRel(...EX[k]); player.load(checkOp()); }, "ghost"));
    ui.button(player, "隨機分割", () => {
      const v = ui.int(nIn, { min: 2, max: MAX_N });
      const size = v === null ? 6 : v;
      const lab = [];
      for (let i = 0; i < size; i++) { const mx = i === 0 ? 0 : Math.max(...lab) + 1; lab.push(Math.floor(Math.random() * (mx + 1))); }
      const blocks = [];
      lab.forEach((c, i) => (blocks[c] = (blocks[c] || []).concat(i + 1)));
      setRel(...fromBlocks(size, blocks));
      player.load(checkOp());
    }, "ghost");

    // 點左邊矩陣的格子切換 (i, j)
    player.svg.addEventListener("click", (e) => {
      const g = e.target.closest && e.target.closest("g.vnode");
      if (!g) return;
      const id = Object.keys(player.els.node).find((k) => player.els.node[k] === g);
      const m = /^m(\d)_(\d)$/.exec(id || "");
      if (!m) return;
      const i = +m[1], j = +m[2];
      if (i >= n || j >= n || M.length !== n) return;
      M[i][j] = M[i][j] ? 0 : 1;
      nIn.value = String(n); pIn.value = toText(M);
      player.load(checkOp(), { autoplay: false });
      player.caption.innerHTML = `已${M[i][j] ? "加入" : "移除"} ${pairStr(i, j)}，按播放重新檢查。` + (player.frames[0].caption || "");
    });

    setRel(...fromBlocks(6, [[1, 4], [2, 5, 6], [3]]));
    const demo = checkOp();
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = {1, …, 6} 上的一個關係，先檢查三性質，再分成等價類、重排矩陣。可以改上面的集合大小與序對、點左邊矩陣的格子切換 0 / 1，或按快捷例子。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 互動動畫 2：S(n, k) 與 Bell 數填表
  // ===================================================================
  function partitionsOf(n) {          // 依「第一次出現順序」編號的類別字串，列出全部分割
    const out = [], lab = [];
    (function go(i, k) {
      if (i === n) { const g = []; lab.forEach((c, e) => (g[c] = (g[c] || []).concat(e + 1))); out.push(g); return; }
      for (let c = 0; c <= k; c++) { lab[i] = c; go(i + 1, c === k ? k + 1 : k); }
    })(0, 0);
    return out;
  }
  const C = (a, b) => { let r = 1; for (let i = 1; i <= b; i++) r = (r * (a - b + i)) / i; return r; };

  register("bell-table", function (root) {
    const W = 720;
    const player = new Player(root, {
      title: "Stirling and Bell Numbers 分割計數", width: W, height: 360, wide: true, code: CODE.bell,
      legend: [["active", "k · S(m−1, k)：加入舊的某一塊"], ["compare", "S(m−1, k−1)：自己一塊"], ["found", "剛算出"], ["muted", "值為 0"]],
    });
    const nIn = ui.input(player, { value: "5", width: 46, type: "number" });
    nIn.setAttribute("aria-label", "元素個數 n（1～7）");
    nIn.title = "元素個數 n（1～7）";

    const X0 = 84, Y0 = 72, CW = 56, RH = 32;
    let n = 5;

    function build(nn) {
      n = nn;
      const H = Math.max(n <= 4 ? 300 : 0, Y0 + (n + 1) * RH + 30);
      player.resize(W, H);
      const S = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0)), B = new Array(n + 1).fill(0);
      const shown = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(false)), shownB = new Array(n + 1).fill(false);
      const r = new Recorder();
      const cx = (k) => X0 + k * CW + CW / 2, cy = (m) => Y0 + m * RH + RH / 2, bx = X0 + (n + 1) * CW + 14 + CW / 2;
      function frame(caption, line, st = {}, extra = []) {
        const nodes = [], labels = [];
        labels.push({ id: "corner", x: X0 - 26, y: Y0 - 14, text: "m＼k" });
        for (let k = 0; k <= n; k++) labels.push({ id: "hk" + k, x: cx(k), y: Y0 - 14, text: String(k), cls: "strong" });
        labels.push({ id: "hb", x: bx, y: Y0 - 14, text: "Bell", cls: "strong" });
        for (let m = 0; m <= n; m++) {
          labels.push({ id: "hm" + m, x: X0 - 26, y: cy(m) + 1, text: String(m), cls: "strong" });
          for (let k = 0; k <= n; k++) {
            const s = st[m + "," + k];
            const lab = shown[m][k] ? String(S[m][k]) : "";
            nodes.push({ id: `c${m}_${k}`, label: lab, shape: "box", w: CW - 6, h: RH - 6, x: cx(k), y: cy(m),
              state: s || (k > m ? "ghost" : shown[m][k] ? (S[m][k] ? "default" : "muted") : "ghost") });
          }
          nodes.push({ id: "b" + m, label: shownB[m] ? String(B[m]) : "", shape: "box", w: CW - 6, h: RH - 6, x: bx, y: cy(m), state: st["b" + m] || (shownB[m] ? "default" : "ghost") });
        }
        return { nodes, labels: labels.concat(extra), caption, line };
      }
      // 基底
      S[0][0] = 1; shown[0][0] = true;
      for (let m = 1; m <= n; m++) shown[m][0] = true;
      B[0] = 1; shownB[0] = true;
      const st0 = { "0,0": "found" };
      for (let m = 1; m <= n; m++) st0[m + ",0"] = "found";
      r.push(frame(`S(m, k) = 把 m 個不同元素分成<b>恰好 k 個</b>非空、不分順序的塊的方法數，也就是恰好 k 個等價類的等價關係個數。基底：S(0, 0) = 1（空集合只有「零塊」一種分法），S(m, 0) = 0（m ≥ 1 時不可能分成 0 塊）；k &gt; m 的格子（虛線）也都是 0。B₀ = 1。`, LB.base, st0));
      for (let m = 1; m <= n; m++) {
        for (let k = 1; k <= m; k++) {
          const a = S[m - 1][k], b = S[m - 1][k - 1];
          S[m][k] = k * a + b; shown[m][k] = true;
          const st = { [m + "," + k]: "found", [(m - 1) + "," + (k - 1)]: "compare" };
          if (k <= m - 1) st[(m - 1) + "," + k] = "active";
          const why = k === m ? `（k = m：每個元素自己一塊，只有 1 種）` : k === 1 ? `（k = 1：全部放同一塊，只有 1 種）` : "";
          r.push(frame(`S(${m}, ${k}) = ${k} × S(${m - 1}, ${k}) + S(${m - 1}, ${k - 1}) = ${k} × ${a} + ${b} = <b>${S[m][k]}</b>。看第 ${m} 個元素：前 ${m - 1} 個先分成 ${k} 塊再挑一塊加入（${k} × ${a} 種），或前 ${m - 1} 個分成 ${k - 1} 塊、它自己一塊（${b} 種）${why}。`, LB.rec, st));
        }
        B[m] = S[m].reduce((x, y) => x + y, 0); shownB[m] = true;
        const st = { ["b" + m]: "found" };
        for (let k = 1; k <= m; k++) st[m + "," + k] = "compare";
        r.push(frame(`第 ${m} 列加總：B<sub>${m}</sub> = ${m > 1 ? S[m].slice(1, m + 1).join(" + ") + " = " : ""}<b>${B[m]}</b>，是 ${m} 個元素的分割總數（不限塊數），也就是 ${m} 元素集合上等價關係的個數。`, LB.sum, st));
      }
      // n ≤ 4：列出全部分割
      if (n <= 4) {
        const all = partitionsOf(n), LX = X0 + (n + 2) * CW + 56;
        for (let k = 1; k <= n; k++) {
          const ps = all.filter((p) => p.length === k);
          const extra = [{ id: "lt", x: LX, y: Y0 - 14, text: `恰好 ${k} 塊（${ps.length} 種）`, cls: "title", anchor: "start" }];
          ps.forEach((p, t) => extra.push({ id: "lp" + t, x: LX, y: Y0 + 12 + t * 26, text: p.map((g) => "{" + g.join(",") + "}").join(" "), anchor: "start" }));
          r.push(frame(`列出 {${[...Array(n).keys()].map((i) => i + 1).join(", ")}} 分成恰好 ${k} 塊的全部分割：共 ${ps.length} 種，和 S(${n}, ${k}) = ${S[n][k]} 相同。每一種分割對應一個恰好 ${k} 個等價類的等價關係。`, null, { [n + "," + k]: "found" }, extra));
        }
      }
      const terms = [...Array(n).keys()].map((k) => `C(${n - 1}, ${k})·${B[k]}`);
      const chk = [...Array(n).keys()].reduce((s, k) => s + C(n - 1, k) * B[k], 0);
      const st = { ["b" + n]: "found" };
      r.push(frame(`完成：${n} 元素集合上共有 <b>B<sub>${n}</sub> = ${B[n]}</b> 個等價關係。用另一個遞迴驗算：B<sub>${n}</sub> = Σ C(${n - 1}, k)·B<sub>k</sub> = ${terms.join(" + ")} = ${chk}（看元素 ${n} 所在那一塊還有哪些人）。`, null, st));
      return r.frames;
    }

    function run(autoplay = true) {
      const v = ui.int(nIn, { min: 1, max: 7 });
      if (v === null) {
        const f = build(n);
        player.load([Object.assign(f[0], { caption: iconHTML("alert") + " n 請輸入 1～7 的整數：n = 8 時表格就放不下了（B₈ = 4140）。" })], { autoplay: false });
        return;
      }
      player.load(build(v), { autoplay });
    }
    ui.button(player, "填表", () => run());
    [3, 4, 7].forEach((v) => ui.button(player, `n = ${v}`, () => { nIn.value = String(v); run(); }, "ghost"));

    const demo = build(5);
    demo[0].caption = iconHTML("play") + " 按播放看示範：n = 5，一格一格填 S(m, k)，每列加總得到 Bell 數。改左邊的 n（1～7）再按「填表」；n ≤ 4 時最後會列出全部分割。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  // 只差一個性質的三個反例
  figure("eq-near-miss", () => {
    const pats = [
      ["(a) 缺自反", [[1, 1, 0], [1, 1, 0], [0, 0, 0]], { "2,2": "removed" }, ["對稱、遞移都成立", "但 (3, 3) 是 0"]],
      ["(b) 缺對稱", [[1, 1, 0], [0, 1, 0], [0, 0, 1]], { "0,1": "removed", "1,0": "new" }, ["自反、遞移都成立", "有 (1, 2) 沒有 (2, 1)"]],
      ["(c) 缺遞移", [[1, 1, 0], [1, 1, 1], [0, 1, 1]], { "0,2": "new", "2,0": "new" }, ["自反、對稱都成立", "1~2、2~3，卻沒有 1~3"]],
    ];
    let nodes = [], labels = [];
    pats.forEach(([t, M, cells, notes], k) => {
      const x0 = 70 + k * 230;
      const d = drawMatrix("p" + k, M, x0, 84, 40, cells, {});
      nodes = nodes.concat(d.nodes);
      labels = labels.concat(d.labels, [{ id: "t" + k, x: x0 + 60, y: 34, text: t, cls: "title" }],
        notes.map((s, r) => ({ id: `n${k}_${r}`, x: x0 + 60, y: 230 + r * 22, text: s, cls: r ? "warn" : "" })));
    });
    return { width: 720, height: 270, nodes, labels };
  });

  // 整數 mod 3 的三個等價類
  figure("eq-mod3", () => {
    const nodes = [], labels = [];
    const st = ["g1", "g2", "g3"];
    for (let r = 0; r < 3; r++) {
      const y = 50 + r * 52;
      labels.push({ id: "c" + r, x: 40, y: y + 1, text: `[${r}] =`, cls: "strong", anchor: "start" });
      labels.push({ id: "l" + r, x: 112, y: y + 1, text: "…" }, { id: "rr" + r, x: 598, y: y + 1, text: "…" });
      for (let v = -9 + r, t = 0; v <= 12; v += 3, t++) nodes.push({ id: `v${v}`, label: String(v), x: 150 + t * 58, y, r: 18, tone: st[r], state: "default" });
    }
    labels.push({ id: "note", x: 330, y: 204, text: "每個整數恰好在一列：三個類互不相交、合起來是 ℤ" });
    return { width: 640, height: 224, nodes, labels };
  });

  // 等價關係 = 對角區塊
  figure("eq-blocks", () => {
    const groups = [[0, 3], [1, 4, 5], [2]], n = 6, M = empty(n), cls = [];
    groups.forEach((g, k) => g.forEach((i) => { cls[i] = k; g.forEach((j) => (M[i][j] = 1)); }));
    const cells = {};
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (M[i][j]) cells[i + "," + j] = CLS[cls[i]];
    const pos = { 0: [50, 100], 3: [130, 100], 1: [50, 200], 4: [130, 200], 5: [90, 250], 2: [170, 155] };
    const nodes = [], edges = [];
    Object.keys(pos).forEach((i) => nodes.push({ id: "g" + i, label: String(+i + 1), x: pos[i][0], y: pos[i][1], r: 17, tone: CLS[cls[i]], state: "default" }));
    groups.forEach((g) => g.forEach((a, p) => g.slice(p + 1).forEach((b) => edges.push({ from: "g" + a, to: "g" + b, tone: CLS[cls[a]] }))));
    const A = drawMatrix("a", M, 268, 86, 30, cells, { title: "(b) 原順序 1, …, 6" });
    const B = drawMatrix("b", M, 520, 86, 30, cells, { title: "(c) 依類別重排", order: groups.flat() });
    const labels = A.labels.concat(B.labels, [{ id: "ta", x: 110, y: 46, text: "(a) 關係圖", cls: "title" },
      { id: "na", x: 110, y: 292, text: "同類兩兩相連（自環省略）" }, { id: "nb", x: 610, y: 292, text: "三個全 1 方塊：2² + 3² + 1² = 14 對" }]);
    return { width: 720, height: 310, nodes: nodes.concat(A.nodes, B.nodes), edges, labels };
  });

  // 什麼是分割、什麼不是
  figure("eq-partition-check", () => {
    const panels = [
      ["(a) 是分割", [[1, 4], [2, 5, 6], [3]], {}, null],
      ["(b) 2 重複出現", [[1, 2, 4], [2, 3, 5, 6]], { 2: "removed" }, null],
      ["(c) 6 沒被蓋到", [[1, 4], [2, 5], [3]], {}, 6],
      ["(d) 有空的一塊", [[1, 2, 3], [4, 5, 6], []], {}, null],
    ];
    const nodes = [], labels = [];
    panels.forEach(([t, blocks, bad, out], p) => {
      const x0 = 20 + p * 176, bw = 150;
      labels.push({ id: "t" + p, x: x0 + bw / 2, y: 30, text: t, cls: "title" });
      blocks.forEach((b, k) => {
        const y = 76 + k * 50;
        nodes.push({ id: `bx${p}_${k}`, label: b.length ? "" : "∅", shape: "box", w: bw, h: 38, x: x0 + bw / 2, y, state: b.length ? "muted" : "removed" });
        b.forEach((e, q) => nodes.push({ id: `e${p}_${k}_${e}`, label: String(e), x: x0 + 22 + q * 34, y, r: 13, state: bad[e] || "default" }));
      });
      if (out) {
        labels.push({ id: "o" + p, x: x0 + bw / 2 - 20, y: 236, text: "沒有在任何一塊：", anchor: "end" });
        nodes.push({ id: `out${p}`, label: String(out), x: x0 + bw / 2 + 2, y: 235, r: 13, state: "removed" });
      }
    });
    labels.push({ id: "note", x: 360, y: 272, text: "分割：每一塊非空、兩兩不相交、聯集是整個集合" });
    return { width: 720, height: 290, nodes, labels };
  });

  // 兩個等價關係的交集與聯集
  figure("eq-union-fail", () => {
    const R1 = [[1, 1, 0], [1, 1, 0], [0, 0, 1]], R2 = [[1, 0, 0], [0, 1, 1], [0, 1, 1]];
    const I = R1.map((r, i) => r.map((v, j) => v & R2[i][j])), U = R1.map((r, i) => r.map((v, j) => v | R2[i][j]));
    const mats = [
      ["R₁：{1,2} {3}", R1, {}], ["R₂：{1} {2,3}", R2, {}],
      ["R₁ ∩ R₂：{1} {2} {3}", I, {}], ["R₁ ∪ R₂", U, { "0,2": "new", "2,0": "new" }],
    ];
    let nodes = [], labels = [];
    mats.forEach(([t, M, cells], k) => {
      const x0 = 48 + k * 172;
      const d = drawMatrix("u" + k, M, x0, 84, 34, cells, {});
      nodes = nodes.concat(d.nodes);
      labels = labels.concat(d.labels, [{ id: "t" + k, x: x0 + 51, y: 34, text: t, cls: "title" }]);
    });
    labels.push({ id: "n1", x: 360, y: 222, text: "∩ 仍是等價關係；∪ 有 1~2、2~3 卻缺 (1, 3)、(3, 1)（紫色），遞移失敗", anchor: "middle" });
    return { width: 720, height: 244, nodes, labels };
  });

  // 細分：mod 6 的分割比 mod 3 細
  figure("eq-refinement", () => {
    const nodes = [], labels = [];
    for (let r = 0; r < 3; r++) {
      const x0 = 24 + r * 232, bw = 208;
      labels.push({ id: "big" + r, x: x0 + bw / 2, y: 40, text: `mod 3 的類 [${r}]`, cls: "title" },
        { id: "eq" + r, x: x0 + bw / 2, y: 198, text: `= mod 6 的 [${r}] ∪ [${r + 3}]` });
      nodes.push({ id: "B" + r, label: "", shape: "box", w: bw, h: 118, x: x0 + bw / 2, y: 120, state: "muted" });
      [r, r + 3].forEach((s, q) => {
        const sx = x0 + 14 + q * 98 + 41;
        nodes.push({ id: "s" + s, label: "", shape: "box", w: 84, h: 64, x: sx, y: 120, state: "compare" });
        [s, s + 6].forEach((v, t) => nodes.push({ id: "v" + v, label: String(v), x: sx - 20 + t * 40, y: 120, r: 15, state: "default" }));
      });
    }
    labels.push({ id: "note", x: 360, y: 230, text: "{0, …, 11} 上：mod 6 的每一塊都落在 mod 3 的某一塊裡 → mod 6 的分割是 mod 3 的細分" });
    return { width: 720, height: 250, nodes, labels };
  });
})();
