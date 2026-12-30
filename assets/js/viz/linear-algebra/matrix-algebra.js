/* =====================================================================
   Matrix Algebra（矩陣運算與性質）主題的視覺化
   - matmul-views : 輸入兩個整數矩陣，用三種觀點逐步算 AB
                    （列 × 行內積、行的線性組合、外積和），可交換順序看 BA
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/build_viz.py 從 code/linear-algebra/matrix-algebra.c 原封不動取出
  const CODE_INNER = [
    "Mat mulInner(Mat A, Mat B) {                     /* 列 × 行：c_ij = (A 第 i 列) · (B 第 j 行) */",
    "  Mat C = zeros(A.r, B.c);",
    "  for (int i = 0; i < A.r; i++)",
    "    for (int j = 0; j < B.c; j++) {",
    "      long long s = 0;",
    "      for (int k = 0; k < A.c; k++) { s += A.a[i][k] * B.a[k][j]; mulCount++; }",
    "      C.a[i][j] = s;",
    "    }",
    "  return C;",
    "}"
  ];
  const CODE_COLUMN = [
    "Mat mulColumn(Mat A, Mat B) {                    /* 行觀點：C 第 j 行 = Σ_k b_kj · (A 第 k 行) */",
    "  Mat C = zeros(A.r, B.c);",
    "  for (int j = 0; j < B.c; j++)",
    "    for (int k = 0; k < A.c; k++)                /* 把 A 第 k 行乘上 b_kj，加進 C 第 j 行 */",
    "      for (int i = 0; i < A.r; i++) { C.a[i][j] += B.a[k][j] * A.a[i][k]; mulCount++; }",
    "  return C;",
    "}"
  ];
  const CODE_OUTER = [
    "Mat mulOuter(Mat A, Mat B) {                     /* 外積和：C = Σ_k (A 第 k 行)(B 第 k 列) */",
    "  Mat C = zeros(A.r, B.c);",
    "  for (int k = 0; k < A.c; k++)                  /* 第 k 項是 r×c 的 rank 1 矩陣 */",
    "    for (int i = 0; i < A.r; i++)",
    "      for (int j = 0; j < B.c; j++) { C.a[i][j] += A.a[i][k] * B.a[k][j]; mulCount++; }",
    "  return C;",
    "}"
  ];
  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const LI = lnIn(CODE_INNER), LC = lnIn(CODE_COLUMN), LO = lnIn(CODE_OUTER);

  const S = (v) => String(v).replace("-", "−");
  const P = (v) => (v < 0 ? `(${S(v)})` : String(v));     // 乘式裡的負數加括號
  const MAXV = 20;

  function parse(text, name) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (!rows.length) return `請輸入矩陣 ${name}：同一列的數用空白隔開，列與列之間用分號 ; 隔開，例如 1 2; 3 4。`;
    if (rows.length > 4) return `矩陣 ${name} 最多 4 列，畫面才放得下（你輸入了 ${rows.length} 列）。`;
    const M = [];
    for (const r of rows) {
      const toks = r.split(/[\s,]+/).filter(Boolean), row = [];
      for (const t of toks) {
        if (!/^-?\d+$/.test(t)) return `矩陣 ${name} 裡的「${esc(t)}」不是整數，這個動畫只收整數（例如 3、-2）。`;
        const v = +t;
        if (Math.abs(v) > MAXV) return `矩陣 ${name} 的數字請在 −${MAXV}～${MAXV} 之間，乘積才放得進格子。`;
        row.push(v);
      }
      if (row.length > 4) return `矩陣 ${name} 每一列最多 4 個數（你有一列是 ${row.length} 個）。`;
      M.push(row);
    }
    if (M.some((r) => r.length !== M[0].length)) return `矩陣 ${name} 每一列的個數要一樣多，才是長方形的矩陣。`;
    return M;
  }

  const VIEWS = {
    inner: { name: "內積觀點", code: CODE_INNER },
    column: { name: "行組合觀點", code: CODE_COLUMN },
    outer: { name: "外積觀點", code: CODE_OUTER },
  };
  const TONES = ["g1", "g2", "g3", "g4"];

  register("matmul-views", function (root) {
    const W = 760;
    const player = new Player(root, {
      title: "Three Views of AB 矩陣乘法的三種觀點",
      width: W, height: 400, code: CODE_INNER, wide: true,
      legend: [["compare", "正在用的列／行"], ["active", "正在乘的元素／正在算的格"], ["new", "剛更新的格"], ["found", "算好的格"],
        ["g1", "外積第 1 項"], ["g2", "第 2 項"], ["g3", "第 3 項"], ["g4", "第 4 項"]],
    });

    const CW = 46, CH = 32, GX = 52, GY = 40, OP = 70, Y0 = 84;
    let A = [], B = [], m = 0, n = 0, p = 0, tag = "", names = ["A", "B"];
    const wd = (c) => (c - 1) * GX + CW;
    const lc = (q) => names[q].toLowerCase();   // 左邊矩陣的第 k 行記作 a_k（交換後是 b_k）
    let left = 0;
    const xA = (j) => left + CW / 2 + j * GX;
    const xB = (j) => left + wd(n) + OP + CW / 2 + j * GX;
    const xC = (j) => left + wd(n) + OP + wd(p) + OP + CW / 2 + j * GX;
    const yRow = (i) => Y0 + i * GY;
    const yTerm = (i) => Y0 + Math.max(m, n) * GY + 40 + i * GY;
    const infoY = (outer) => (outer ? yTerm(m - 1) : yRow(Math.max(m, n) - 1)) + 50;

    function setup(MA, MB) {
      A = MA; B = MB; m = A.length; n = B.length; p = B[0].length;
      left = (W - (wd(n) + OP + wd(p) + OP + wd(p))) / 2;
      tag = Math.random().toString(36).slice(2, 6);
    }

    // opt: aSt(i,k)、bSt(k,j)、aTone(k)、bTone(k)、C（目前 C 的值，null 代表空格）、cSt(i,j)、term（{k, M}）、info（文字行）
    function frame(caption, line, opt = {}) {
      const nodes = [], labels = [];
      const cell = (id, label, x, y, state, tone) => {
        const nd = { id: id + tag, label, shape: "box", x, y, w: CW, h: CH, state: state || "default" };
        if (tone) nd.tone = tone;
        nodes.push(nd);
      };
      A.forEach((row, i) => row.forEach((v, k) => cell("a" + i + k, S(v), xA(k), yRow(i), opt.aSt && opt.aSt(i, k), opt.aTone && opt.aTone(k))));
      B.forEach((row, k) => row.forEach((v, j) => cell("b" + k + j, S(v), xB(j), yRow(k), opt.bSt && opt.bSt(k, j), opt.bTone && opt.bTone(k))));
      for (let i = 0; i < m; i++) for (let j = 0; j < p; j++) {
        const v = opt.C ? opt.C[i][j] : null;
        cell("c" + i + j, v === null ? "" : S(v), xC(j), yRow(i), opt.cSt ? opt.cSt(i, j) || (v === null ? "ghost" : "default") : v === null ? "ghost" : "default");
      }
      if (opt.term) {
        const { k, M } = opt.term;
        M.forEach((row, i) => row.forEach((v, j) => cell("t" + i + j, S(v), xC(j), yTerm(i), "default", TONES[k % 4])));
        labels.push({ id: "tt", x: xC(0) - CW / 2 - 14, y: yTerm(0) + 5, text: `第 ${k + 1} 項 ${lc(0)}${k + 1}·(${names[1]} 第 ${k + 1} 列) =`, cls: "strong", anchor: "end" });
      }
      const mid = (a, b) => (a + b) / 2;
      labels.push({ id: "hA", x: mid(xA(0), xA(n - 1)), y: Y0 - 50, text: `${names[0]}（${m}×${n}）`, cls: "title" });
      labels.push({ id: "hB", x: mid(xB(0), xB(p - 1)), y: Y0 - 50, text: `${names[1]}（${n}×${p}）`, cls: "title" });
      labels.push({ id: "hC", x: mid(xC(0), xC(p - 1)), y: Y0 - 50, text: `${names[0]}${names[1]}（${m}×${p}）`, cls: "title" });
      const opY = yRow(0) + ((m - 1) * GY) / 2 + 6;
      labels.push({ id: "x", x: left + wd(n) + OP / 2, y: opY, text: "×", cls: "title" });
      labels.push({ id: "eq", x: left + wd(n) + OP + wd(p) + OP / 2, y: opY, text: "=", cls: "title" });
      if (opt.colNames) for (let k = 0; k < n; k++) labels.push({ id: "an" + k, x: xA(k), y: Y0 - 24, text: lc(0) + (k + 1), cls: "strong" });
      const iy = infoY(!!opt.term || !!opt.outerLayout);
      (opt.info || []).forEach((t, q) => labels.push({ id: "in" + q, x: 24, y: iy + q * 26, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }

    const zeros = () => Array.from({ length: m }, () => Array(p).fill(0));
    const empty = () => Array.from({ length: m }, () => Array(p).fill(null));
    const matText = (M) => "[" + M.map((r) => r.map(S).join(" ")).join("; ") + "]";

    function runInner() {
      const r = new Recorder(), C = empty();
      const done = (i, j) => (C[i][j] !== null ? "found" : null);
      r.push(frame(`${names[0]} 是 ${m}×${n}、${names[1]} 是 ${n}×${p}：內側的 ${n} 相同才能乘，結果是外側的 ${m}×${p}。<b>內積觀點</b>：第 i 列和第 j 行對應位置相乘再相加，就是 c<sub>ij</sub>。`, LI("Mat C = zeros"), { C }));
      for (let i = 0; i < m; i++) for (let j = 0; j < p; j++) {
        let s = 0;
        const terms = [];
        for (let k = 0; k < n; k++) { s += A[i][k] * B[k][j]; terms.push(`${P(A[i][k])}·${P(B[k][j])}`); }
        C[i][j] = s;
        r.push(frame(`c<sub>${i + 1}${j + 1}</sub> 只用到 ${names[0]} 的<b>第 ${i + 1} 列</b>和 ${names[1]} 的<b>第 ${j + 1} 行</b>：${n} 組對應元素相乘再相加，${terms.join(" + ")} = <b>${S(s)}</b>。`,
          [LI("long long s = 0;"), LI("s += A.a[i][k]"), LI("C.a[i][j] = s;")],
          { C, aSt: (ii) => (ii === i ? "compare" : null), bSt: (_, jj) => (jj === j ? "compare" : null), cSt: (ii, jj) => (ii === i && jj === j ? "active" : done(ii, jj)),
            info: [[`c${i + 1}${j + 1} = ${terms.join(" + ")} = ${S(s)}`, "strong"], [`第 ${i + 1} 列 · 第 ${j + 1} 行：${n} 組對應元素相乘再相加`, ""]] }));
      }
      return finish(r, C, { C, cSt: () => "found" });
    }

    function runColumn() {
      const r = new Recorder(), C = empty();
      r.push(frame(`<b>行組合觀點</b>：${names[0]}${names[1]} 的第 j 行 = ${names[0]} 乘上 ${names[1]} 的第 j 行，也就是 ${names[0]} 各行 ${lc(0)}<sub>1</sub>…${lc(0)}<sub>${n}</sub> 的線性組合，係數就是 ${names[1]} 第 j 行的數字。`, LC("Mat C = zeros"), { C, colNames: true }));
      for (let j = 0; j < p; j++) {
        for (let i = 0; i < m; i++) C[i][j] = 0;
        const parts = [];
        for (let k = 0; k < n; k++) {
          const b = B[k][j];
          for (let i = 0; i < m; i++) C[i][j] += b * A[i][k];
          parts.push(`${P(b)}·${lc(0)}${k + 1}`);
          const col = A.map((row) => S(b * row[k])).join(", ");
          r.push(frame(`第 ${j + 1} 行${k === 0 ? "開始，先放 0" : ""}：把 ${lc(0)}<sub>${k + 1}</sub>（${names[0]} 的第 ${k + 1} 行）乘上 ${lc(1)}<sub>${k + 1}${j + 1}</sub> = ${S(b)}，得到 (${col})，加進 ${names[0]}${names[1]} 的第 ${j + 1} 行。${k === n - 1 ? `${n} 項都加完，這一行算好了。` : ""}`,
            [LC("for (int k = 0; k < A.c; k++)"), LC("C.a[i][j] += B.a[k][j] * A.a[i][k]")],
            { C, colNames: true, aSt: (_, kk) => (kk === k ? "compare" : null), bSt: (kk, jj) => (kk === k && jj === j ? "active" : jj === j ? "compare" : null),
              cSt: (_, jj) => (jj === j ? "new" : jj < j ? "found" : null),
              info: [[`${names[0]}${names[1]} 第 ${j + 1} 行 = ${parts.join(" + ")}${k < n - 1 ? " + …" : ""}`.replace(/-/g, "−"), "strong"],
                [`目前的部分和：(${C.map((row) => S(row[j])).join(", ")})`, ""]] }));
        }
      }
      return finish(r, C, { C, colNames: true, cSt: () => "found" });
    }

    function runOuter() {
      const r = new Recorder(), C = zeros();
      const base = { colNames: true, outerLayout: true };
      r.push(frame(`<b>外積觀點</b>：${names[0]} 的第 k 行（${m}×1）乘 ${names[1]} 的第 k 列（1×${p}），得到一個 ${m}×${p} 的矩陣（rank 最多 1）；k = 1…${n} 共 ${n} 項加起來就是 ${names[0]}${names[1]}。先把 ${names[0]}${names[1]} 全部放 0。`, LO("Mat C = zeros"), Object.assign({ C }, base)));
      for (let k = 0; k < n; k++) {
        const M = A.map((row) => B[k].map((b) => row[k] * b));
        const tone = (kk) => (kk <= k ? TONES[kk % 4] : null);
        r.push(frame(`第 ${k + 1} 項：${lc(0)}<sub>${k + 1}</sub> 的每個數乘上 ${names[1]} 第 ${k + 1} 列的每個數，第 (i, j) 格是 ${lc(0)}<sub>i${k + 1}</sub>·${lc(1)}<sub>${k + 1}j</sub>。同一個顏色代表同一項（第 ${k + 1} 組）。`,
          [LO("for (int k = 0; k < A.c; k++)"), LO("C.a[i][j] += A.a[i][k] * B.a[k][j]")],
          Object.assign({ C, term: { k, M }, aTone: tone, bTone: tone, aSt: (_, kk) => (kk === k ? "compare" : null), bSt: (kk) => (kk === k ? "compare" : null),
            info: [[`第 ${k + 1} 項 = ${lc(0)}${k + 1} ×（${names[1]} 第 ${k + 1} 列）：每一列都是 ${names[1]} 第 ${k + 1} 列的倍數，rank ≤ 1`, "strong"]] }, base)));
        for (let i = 0; i < m; i++) for (let j = 0; j < p; j++) C[i][j] += M[i][j];
        r.push(frame(`把第 ${k + 1} 項逐格加進 ${names[0]}${names[1]}${k === n - 1 ? `：${n} 項全部加完，就是答案` : `，目前是前 ${k + 1} 項的和`}。`,
          LO("C.a[i][j] += A.a[i][k] * B.a[k][j]"),
          Object.assign({ C, term: { k, M }, aTone: tone, bTone: tone, cSt: () => "new",
            info: [[`${names[0]}${names[1]} 目前 = 第 1${k > 0 ? "～" + (k + 1) : ""} 項的和${k === n - 1 ? "（完成）" : ""}`, "strong"]] }, base)));
      }
      return finish(r, C, Object.assign({ C, cSt: () => "found", aTone: (kk) => TONES[kk % 4], bTone: (kk) => TONES[kk % 4] }, base));
    }

    let view = "inner";
    const results = {};              // 已算過的乘積：key = 「名稱|左邊輸入|右邊輸入」
    let curKey = "", revKey = "";
    function finish(r, C, opt) {
      const cnt = m * n * p;
      const info = [[`共 ${m}·${n}·${p} = ${cnt} 次乘法：${m * p} 格、每格 ${n} 次`, "strong"], ["三種觀點的乘法次數都一樣，只是迴圈順序不同", ""]];
      let extra = "";
      const prev = results[revKey];
      if (prev) {
        const same = prev.length === m && prev[0].length === p && prev.every((row, i) => row.every((v, j) => v === C[i][j]));
        const sizeNote = prev.length !== m || prev[0].length !== p ? `連大小都不同（${prev.length}×${prev[0].length} 和 ${m}×${p}）` : same ? "這一組剛好相等（AB = BA 是特例）" : "大小相同但數字不同";
        info.push([`和交換前的 ${names[1]}${names[0]} 比較：${sizeNote}`, same ? "" : "warn"]);
        extra = ` 交換前 ${names[1]}${names[0]} = ${matText(prev)}，現在 ${names[0]}${names[1]} = ${matText(C)}：${sizeNote}。${same ? "" : "矩陣乘法<b>不能交換</b>。"}`;
      }
      r.push(frame(`算完了：${names[0]}${names[1]} 是 ${m}×${p}，共做 ${cnt} 次純量乘法。${extra}`, null, Object.assign({ info }, opt)));
      results[curKey] = C.map((row) => row.slice());
      return r.frames;
    }

    const run = () => (view === "inner" ? runInner() : view === "column" ? runColumn() : runOuter());

    function fail(msg, inputEl) {
      if (inputEl) { inputEl.classList.add("is-error"); setTimeout(() => inputEl.classList.remove("is-error"), 700); }
      A = []; B = []; m = 0; n = 0; p = 0;
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }

    const inA = ui.input(player, { placeholder: "A，例如 1 2; 3 4", value: "", width: 150 });
    const inB = ui.input(player, { placeholder: "B，例如 5 6; 7 8", value: "", width: 150 });

    function go(opts = {}) {
      const MA = parse(inA.value, opts.swapped ? "B" : "A");
      if (typeof MA === "string") return fail(MA, inA);
      const MB = parse(inB.value, opts.swapped ? "A" : "B");
      if (typeof MB === "string") return fail(MB, inB);
      names = opts.swapped ? ["B", "A"] : ["A", "B"];
      if (MA[0].length !== MB.length)
        return fail(`${names[0]}${names[1]} 沒有定義：${names[0]} 是 ${MA.length}×${MA[0].length}、${names[1]} 是 ${MB.length}×${MB[0].length}，${names[0]} 的行數 ${MA[0].length} 要等於 ${names[1]} 的列數 ${MB.length} 才能相乘。${opts.swapped ? "交換順序後維度對不上，這也是 AB 有定義、BA 卻可能沒有定義的例子。" : ""}`, opts.swapped ? null : inB);
      const norm = (t) => t.trim().replace(/\s+/g, " ");
      curKey = names.join("") + "|" + norm(inA.value) + "|" + norm(inB.value);       // 例如 AB|左|右
      revKey = names[1] + names[0] + "|" + norm(inB.value) + "|" + norm(inA.value);   // 交換前的那一個乘積
      setup(MA, MB);
      const outer = view === "outer";
      player.resize(W, infoY(outer) + 82);   // 最多 3 行說明文字
      player.setCode(VIEWS[view].code);
      const frames = run();
      player.load(frames, { autoplay: opts.autoplay !== false });
      return frames;
    }

    let swapped = false;
    const btns = {};
    const paint = () => Object.keys(btns).forEach((v) => (btns[v].className = "vop " + (v === view ? "primary" : "ghost")));
    Object.keys(VIEWS).forEach((v) => {
      btns[v] = ui.button(player, VIEWS[v].name, () => { view = v; paint(); go({ swapped }); });
    });
    ui.button(player, "交換順序", () => {
      const t = inA.value; inA.value = inB.value; inB.value = t;
      swapped = !swapped;
      go({ swapped });
    }, "ghost");
    const PRESETS = {
      "3×3 × 3×3": ["1 2 0; 0 1 3; 2 -1 1", "2 1 0; 1 0 1; 0 2 1"],
      "2×4 × 4×2": ["1 0 2 -1; 3 1 0 2", "2 1; 0 3; 1 -1; 4 0"],
      "AB = 0": ["1 1; 2 2", "1 0; -1 0"],
    };
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => {
      [inA.value, inB.value] = PRESETS[key]; swapped = false; go();
    }, "ghost"));
    [inA, inB].forEach((el) => el.addEventListener("keydown", (e) => { if (e.key === "Enter") { swapped = false; go(); } }));
    paint();

    [inA.value, inB.value] = PRESETS["3×3 × 3×3"];
    const demo = go({ autoplay: false });
    demo[0].caption = iconHTML("play") + " 按播放看示範：用<b>內積觀點</b>逐格算 3×3 乘 3×3。上方可以切換「行組合觀點」「外積觀點」，三種算法結果一樣；按「交換順序」看 BA 和 AB 不同。也可以自己輸入矩陣（列用 ; 隔開，最多 4×4，整數 −20～20）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, st, w, h, tone) => {
    const nd = { id, label, shape: "box", x, y, w: w || 40, h: h || 30, state: st || "default" };
    if (tone) nd.tone = tone;
    return nd;
  };
  const mat = (k, x0, y0, M, hl, g = 44, gy = 38, w, h, tn) => M.flatMap((row, i) => row.map((v, j) =>
    box(k + i + "_" + j, v, x0 + j * g, y0 + i * gy, (hl && hl(i, j, v)) || (v === "0" ? "muted" : "default"), w, h, tn && tn(i, j))));

  // 圖 1：維度規則 (m×n)(n×p) = m×p
  figure("matrix-algebra-shapes", () => {
    const u = 26;
    return {
      width: 660, height: 250,
      nodes: [
        box("A", "A：2×3", 110, 110, "compare", 3 * u + 30, 2 * u + 20),
        box("B", "B：3×4", 300, 110, "compare", 4 * u + 30, 3 * u + 20),
        box("C", "AB：2×4", 520, 110, "found", 4 * u + 30, 2 * u + 20),
      ],
      labels: [
        { id: "x", x: 196, y: 116, text: "×", cls: "title" },
        { id: "eq", x: 412, y: 116, text: "=", cls: "title" },
        { id: "t1", x: 205, y: 40, text: "內側相等：A 的行數 3 = B 的列數 3", cls: "strong" },
        { id: "t2", x: 520, y: 40, text: "外側決定大小", cls: "strong" },
        { id: "n1", x: 330, y: 200, text: "(m×n)(n×p) = m×p：共 mp 格，每格是長度 n 的內積，要 n 次乘法", anchor: "middle" },
        { id: "n2", x: 330, y: 228, text: "BA 是 (3×4)(2×3)：內側 4 ≠ 2，沒有定義", anchor: "middle", cls: "warn" },
      ],
    };
  });

  // 圖 2：AB = 0 但 BA ≠ 0
  figure("matrix-algebra-zero-product", () => {
    const A = [["1", "1"], ["2", "2"]], B = [["1", "0"], ["−1", "0"]];
    const AB = [["0", "0"], ["0", "0"]], BA = [["1", "1"], ["−1", "−1"]];
    const nodes = mat("a1", 90, 62, A).concat(mat("b1", 230, 62, B), mat("r1", 370, 62, AB, () => "found"))
      .concat(mat("b2", 90, 182, B), mat("a2", 230, 182, A), mat("r2", 370, 182, BA, () => "removed"));
    return {
      width: 660, height: 280, nodes,
      labels: [
        { id: "h1", x: 112, y: 30, text: "A", cls: "strong" }, { id: "h2", x: 252, y: 30, text: "B", cls: "strong" },
        { id: "x1", x: 182, y: 87, text: "×", cls: "title" }, { id: "e1", x: 322, y: 87, text: "=", cls: "title" },
        { id: "x2", x: 182, y: 207, text: "×", cls: "title" }, { id: "e2", x: 322, y: 207, text: "=", cls: "title" },
        { id: "l1", x: 470, y: 82, text: "AB = 0", cls: "strong", anchor: "start" },
        { id: "l1b", x: 470, y: 106, text: "A ≠ 0、B ≠ 0", anchor: "start" },
        { id: "l2", x: 470, y: 202, text: "BA ≠ 0", cls: "warn", anchor: "start" },
        { id: "l2b", x: 470, y: 226, text: "換個順序就不是 0", anchor: "start" },
        { id: "n", x: 330, y: 268, text: "B 的兩行 (1, −1)、(0, 0) 都在 A 的零空間裡：A(1, −1) = 0", anchor: "middle" },
      ],
    };
  });

  // 圖 3：對稱 + 反對稱分解
  figure("matrix-algebra-sym-skew", () => {
    const D = [["1", "4", "−2"], ["0", "3", "5"], ["6", "−1", "2"]];
    const Sm = [["1", "2", "2"], ["2", "3", "2"], ["2", "2", "2"]];
    const K = [["0", "2", "−4"], ["−2", "0", "3"], ["4", "−3", "0"]];
    const pair = (i, j) => (i === j ? null : (i === 0 && j === 2) || (i === 2 && j === 0) ? "visited" : null);
    const nodes = mat("d", 50, 70, D)
      .concat(mat("s", 270, 70, Sm, (i, j) => (i === j ? "active" : pair(i, j))))
      .concat(mat("k", 490, 70, K, (i, j) => (i === j ? "muted" : pair(i, j))));
    return {
      width: 660, height: 250, nodes,
      labels: [
        { id: "t1", x: 94, y: 30, text: "A", cls: "strong" },
        { id: "t2", x: 314, y: 30, text: "S = (A + Aᵀ)/2", cls: "strong" },
        { id: "t3", x: 534, y: 30, text: "K = (A − Aᵀ)/2", cls: "strong" },
        { id: "eq", x: 204, y: 113, text: "=", cls: "title" },
        { id: "pl", x: 424, y: 113, text: "+", cls: "title" },
        { id: "n1", x: 330, y: 200, text: "S 對稱：s13 = s31 = 2（青色）；K 反對稱：k13 = −4、k31 = 4，互為相反數", anchor: "middle" },
        { id: "n2", x: 330, y: 228, text: "K 的對角線一定是 0（k_ii = −k_ii），A 的對角線全部留給 S（橘色）", anchor: "middle" },
      ],
    };
  });

  // 圖 4：分塊乘法
  figure("matrix-algebra-blocks", () => {
    const T = (i, j) => ["g1", "g2", "g3", "g4"][(i >= 2 ? 2 : 0) + (j >= 2 ? 1 : 0)];
    const M = [["1", "2", "0", "1"], ["0", "1", "1", "0"], ["2", "0", "1", "1"], ["1", "1", "0", "2"]];
    const nodes = mat("m", 46, 64, M, () => "default", 38, 34, 34, 28, T);
    return {
      width: 660, height: 250, nodes,
      labels: [
        { id: "t1", x: 103, y: 30, text: "A 拆成 2×2 個區塊", cls: "strong" },
        { id: "f0", x: 250, y: 40, text: "AB 的左上區塊 = A11B11 + A12B21", anchor: "start" },
        { id: "f0b", x: 250, y: 66, text: "AB 的右上區塊 = A11B12 + A12B22", anchor: "start" },
        { id: "f1", x: 250, y: 92, text: "AB 的左下區塊 = A21B11 + A22B21", anchor: "start" },
        { id: "f1b", x: 250, y: 118, text: "AB 的右下區塊 = A21B12 + A22B22", anchor: "start" },
        { id: "f2", x: 250, y: 152, text: "把每個區塊當成一個「數」，照一般乘法規則算", anchor: "start", cls: "strong" },
        { id: "f3", x: 250, y: 180, text: "條件：A 的行切法 = B 的列切法", anchor: "start" },
        { id: "f4", x: 250, y: 208, text: "乘的順序不能換：寫 A12B21，不能寫成 B21A12", anchor: "start", cls: "warn" },
        { id: "c1", x: 103, y: 220, text: "四種顏色 = 四個區塊", anchor: "middle" },
      ],
    };
  });

  // 圖 5：下三角 × 下三角
  figure("matrix-algebra-triangular", () => {
    const L1 = [["1", "0", "0"], ["2", "3", "0"], ["−1", "4", "2"]];
    const L2 = [["2", "0", "0"], ["1", "−1", "0"], ["3", "5", "1"]];
    const LL = [["2", "0", "0"], ["7", "−3", "0"], ["8", "6", "2"]];
    const hl = (i, j) => (i === j ? "active" : j > i ? "muted" : null);
    const nodes = mat("x", 50, 70, L1, hl).concat(mat("y", 270, 70, L2, hl), mat("z", 490, 70, LL, (i, j) => (i === j ? "found" : j > i ? "muted" : null)));
    return {
      width: 660, height: 250, nodes,
      labels: [
        { id: "t1", x: 94, y: 30, text: "L1（下三角）", cls: "strong" },
        { id: "t2", x: 314, y: 30, text: "L2（下三角）", cls: "strong" },
        { id: "t3", x: 534, y: 30, text: "L1L2", cls: "strong" },
        { id: "x", x: 204, y: 113, text: "×", cls: "title" },
        { id: "eq", x: 424, y: 113, text: "=", cls: "title" },
        { id: "n1", x: 330, y: 200, text: "上三角部分（灰）乘完還是 0：i < j 時每一項 a_ik·b_kj 都有一個是 0", anchor: "middle" },
        { id: "n2", x: 330, y: 228, text: "對角線直接相乘：1·2 = 2、3·(−1) = −3、2·1 = 2", anchor: "middle" },
      ],
    };
  });

  // 圖 6：連乘順序與運算次數
  figure("matrix-algebra-chain", () => ({
    width: 660, height: 240,
    nodes: [
      box("l1", "AB：10×5", 120, 80, "found", 150, 34), box("l2", "(AB)C：10×60", 120, 150, "found", 150, 34),
      box("r1", "BC：30×60", 440, 80, "removed", 150, 34), box("r2", "A(BC)：10×60", 440, 150, "removed", 150, 34),
    ],
    edges: [{ from: "l1", to: "l2", directed: true, state: "found" }, { from: "r1", to: "r2", directed: true, state: "removed" }],
    labels: [
      { id: "t", x: 330, y: 26, text: "A：10×30、B：30×5、C：5×60", cls: "strong" },
      { id: "a1", x: 205, y: 85, text: "10·30·5 = 1500", anchor: "start" },
      { id: "a2", x: 205, y: 155, text: "+ 10·5·60 = 3000", anchor: "start" },
      { id: "b1", x: 525, y: 85, text: "30·5·60 = 9000", anchor: "start" },
      { id: "b2", x: 525, y: 155, text: "+ 10·30·60 = 18000", anchor: "start" },
      { id: "s1", x: 120, y: 208, text: "共 4500 次", cls: "strong" },
      { id: "s2", x: 440, y: 208, text: "共 27000 次（6 倍）", cls: "warn" },
    ],
  }));
})();
