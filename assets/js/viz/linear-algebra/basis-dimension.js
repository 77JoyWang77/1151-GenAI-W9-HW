/* =====================================================================
   Basis and Dimension（基底與維度）主題的視覺化
   - basis-builder : 輸入 1～5 個 ℝⁿ 向量（n ≤ 5，可用分數），把它們排成「行」逐行化成 RREF，
                     每一行判斷「是不是 pivot」＝「在不在前面向量的 span 裡」，
                     挑出生成空間的基底、算出維度，並把多餘的向量寫成基底的線性組合；
                     「擴充成 ℝⁿ」模式在後面接上 e1…en，依序決定保留或捨去
   - 靜態圖：basis-r2-cases、basis-matrix-dims、basis-count-rule、basis-sum-intersection
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/gen_code.py 從 code/linear-algebra/basis-dimension.c 原封不動取出
  const CODE = /*CODE-BEGIN*/[
      "/* 把向量當成「行」排成 m×k 矩陣，化成 RREF；回傳 rank，pivotCol[] 記下 pivot 所在的行 */",
      "int pivotColumns(int m, int k, Frac a[][MAXK], int pivotCol[]) {",
      "  int r = 0;",
      "  for (int c = 0; c < k && r < m; c++) {",
      "    int p = r;",
      "    while (p < m && isZero(a[p][c])) p++;      /* 往下找非零：找不到代表 v_c 在前面向量的 span 裡 */",
      "    if (p == m) continue;                      /* 不是 pivot 行：v_c 是多餘的，捨去 */",
      "    if (p != r) swapRows(a, k, r, p);          /* 列交換：把 pivot 換到第 r 列 */",
      "    Frac piv = a[r][c];",
      "    for (int j = 0; j < k; j++) a[r][j] = fdiv(a[r][j], piv);   /* pivot 變成 1 */",
      "    for (int i = 0; i < m; i++)                /* 同一行其他列都消成 0 */",
      "      if (i != r && !isZero(a[i][c])) {",
      "        Frac f = a[i][c];",
      "        for (int j = 0; j < k; j++) a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));",
      "      }",
      "    pivotCol[r++] = c;                         /* v_c 不在前面的 span 裡：保留 */",
      "  }",
      "  return r;",
      "}",
      "",
      "/* 把 v1..vk 擴充成 R^m 的基底：在後面接上 e1..em，再挑 pivot 行 */",
      "int extendBasis(int m, int k, Frac V[][MAXK], int pivotCol[]) {",
      "  Frac a[MAXR][MAXK];",
      "  for (int i = 0; i < m; i++) {",
      "    for (int j = 0; j < k; j++) a[i][j] = V[i][j];             /* 先放原本的向量 */",
      "    for (int j = 0; j < m; j++) a[i][k + j] = mk(i == j, 1);   /* 再接上標準基底 e1..em */",
      "  }",
      "  return pivotColumns(m, k + m, a, pivotCol);  /* e1..em 本身就生成 R^m，所以結果一定是 m 個 */",
      "}"
  ]/*CODE-END*/;
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const LN = {
    col: [ln("for (int c = 0; c < k && r < m; c++) {"), ln("int p = r;"), ln("while (p < m && isZero(a[p][c])) p++;")],
    none: [ln("while (p < m && isZero(a[p][c])) p++;"), ln("if (p == m) continue;")],
    swap: ln("if (p != r) swapRows(a, k, r, p);"),
    scale: [ln("Frac piv = a[r][c];"), ln("a[r][j] = fdiv(a[r][j], piv);")],
    elim: [ln("同一行其他列都消成 0"), ln("if (i != r && !isZero(a[i][c])) {"), ln("Frac f = a[i][c];"), ln("a[i][j] = fsub(a[i][j], fmul(f, a[r][j]));")],
    keep: ln("pivotCol[r++] = c;"),
    full: ln("for (int c = 0; c < k && r < m; c++) {"),
    ret: ln("return r;"),
    extV: ln("先放原本的向量"),
    extE: ln("再接上標準基底 e1..em"),
    extRet: ln("return pivotColumns(m, k + m, a, pivotCol);"),
  };

  // ---------- 分數（精確計算）----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const F = (n, d = 1) => {
    if (d < 0) { n = -n; d = -d; }
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new Error("big");
    const g = gcd(n, d); return { n: n / g, d: d / g };
  };
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const neg = (x) => F(-x.n, x.d);
  const isZ = (x) => x.n === 0;
  const isOne = (x) => x.n === 1 && x.d === 1;
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const coef = (x) => (isOne(x) ? "" : x.d === 1 ? S(x) : `(${S(x)})`);
  const vec = (v) => "(" + v.map(S).join(", ") + ")";
  // 線性組合字串：terms = [[係數, 名稱]]，係數 0 的略過
  const combo = (terms) => {
    const t = terms.filter(([x]) => !isZ(x));
    if (!t.length) return "0";
    return t.map(([x, nm], q) => (q === 0 ? (x.n < 0 ? "−" : "") : (x.n < 0 ? " − " : " + ")) + coef(F(Math.abs(x.n), x.d)) + nm).join("");
  };

  const MAXLEN = 6;                    // 格子裡的分數最多幾個字元
  function parse(text) {
    const parts = text.trim().replace(/\)\s*,?\s*\(/g, ";").split(/\s*[;\n]\s*/).filter(Boolean);   // 也接受 (1, 2), (3, 4) 的寫法
    if (parts.length < 1 || parts.length > 5) return "請輸入 1～5 個向量，向量之間用分號 ; 隔開。";
    const V = [];
    for (const p of parts) {
      const toks = p.replace(/[()]/g, " ").split(/[\s,]+/).filter(Boolean), v = [];
      for (const t of toks) {
        const m = /^(-?\d+)(?:\/(\d+))?$/.exec(t);
        if (!m) return `「${esc(t)}」不是整數或分數（例如 3、-2、1/2）。`;
        const n = +m[1], d = m[2] ? +m[2] : 1;
        if (d === 0) return "分母不能是 0。";
        if (Math.abs(n) > 99 || d > 99) return "數字請在 −99～99 之間（分母 ≤ 99），畫面才放得下。";
        v.push(F(n, d));
      }
      V.push(v);
    }
    const n = V[0].length;
    if (n < 1 || n > 5) return "每個向量要有 1～5 個分量（最多 ℝ⁵）。";
    if (V.some((v) => v.length !== n)) return "每個向量的分量個數要一樣（都在同一個 ℝⁿ 裡）。";
    return V;
  }

  const SUP = ["⁰", "¹", "²", "³", "⁴", "⁵"];
  const Rn = (n) => "ℝ" + SUP[n];

  register("basis-builder", function (root) {
    const player = new Player(root, {
      title: "Pick and Extend a Basis 挑出基底與擴充基底",
      width: 720, height: 460, code: CODE, wide: true,
      legend: [["compare", "正在檢查的行"], ["active", "pivot"], ["new", "剛改變的列"], ["found", "保留（基底）"], ["removed", "捨去（在 span 裡）"], ["muted", "零列"]],
    });

    const CW = 54, CH = 30, GX = 62, GY = 38, XL = 82;
    let cols = [], names = [], rows = [], m = 0, k = 0, nv = 0, W = 720, frameH = 0, Y1 = 0, Y2 = 0, YR = 0;
    const cx = (j) => XL + j * GX + (j >= nv ? 16 : 0);       // e 欄和 v 欄之間留一點空
    const y1 = (i) => Y1 + i * GY, y2 = (i) => Y2 + i * GY;

    function layout() {
      Y1 = 78; Y2 = y1(m - 1) + CH / 2 + 74; YR = y2(m - 1) + CH / 2 + 34;
      W = Math.max(720, cx(k - 1) + CW / 2 + 40);
    }

    // opt: top = {j: state}（原向量整行）；R = {"i,j": state}；rowsR = {i: state}；op；lines = [[text, cls]]
    function frame(caption, line, opt = {}) {
      const nodes = [], labels = [], top = opt.top || {}, Rs = opt.R || {}, rs = opt.rowsR || {};
      cols.forEach((v, j) => v.forEach((x, i) => nodes.push({ id: `T${i}_${j}`, label: S(x), shape: "box", x: cx(j), y: y1(i), w: CW, h: CH, state: top[j] || "default" })));
      rows.forEach((row, i) => {
        row.v.forEach((x, j) => nodes.push({ id: row.id + "c" + j, label: S(x), shape: "box", x: cx(j), y: y2(i), w: CW, h: CH, state: Rs[i + "," + j] || rs[i] || "default" }));
        labels.push({ id: "rl" + i, x: XL - 52, y: y2(i), text: "R" + (i + 1), cls: "strong" });
      });
      labels.push({ id: "t1", x: XL - CW / 2, y: 22, text: `原向量排成行（${m}×${k}，不動，基底從這裡取）`, cls: "strong", anchor: "start" });
      labels.push({ id: "t2", x: XL - CW / 2, y: Y2 - 52, text: "工作矩陣：從左到右逐行化成 RREF", cls: "strong", anchor: "start" });
      names.forEach((nm, j) => {
        labels.push({ id: "h1" + j, x: cx(j), y: Y1 - 30, text: nm, cls: "title" });
        labels.push({ id: "h2" + j, x: cx(j), y: Y2 - 28, text: nm, cls: "title" });
      });
      let y = YR;
      if (opt.op) { labels.push({ id: "op", x: XL - CW / 2, y, text: opt.op, cls: "strong", anchor: "start" }); y += 30; }
      (opt.lines || []).forEach((t, q) => labels.push({ id: "ln" + q, x: XL - CW / 2, y: y + q * 25, text: t[0], cls: t[1] || "", anchor: "start" }));
      y += (opt.lines || []).length * 25;
      frameH = Math.max(frameH, y);
      return { nodes, edges: [], labels, caption, line };
    }

    function run(V, extend) {
      m = V[0].length; nv = V.length;
      cols = V.map((v) => v.slice());
      names = V.map((_, j) => "v" + (j + 1));
      if (extend) for (let i = 0; i < m; i++) { cols.push(Array.from({ length: m }, (_, q) => F(q === i ? 1 : 0))); names.push("e" + (i + 1)); }
      k = cols.length;
      layout(); frameH = 0;
      const tag = Math.random().toString(36).slice(2, 6);
      rows = Array.from({ length: m }, (_, i) => ({ id: "r" + i + "_" + tag, v: cols.map((c) => c[i]) }));
      const r = new Recorder(), done = {}, top = {}, pivotCol = [], exprs = [];
      const keep = () => Object.assign({}, done);
      const vs = names.slice(0, nv).join(", ");
      if (extend) {
        r.push(frame(`想把 {${vs}} 擴充成 ${Rn(m)} 的基底：先放原本的向量，再在後面<b>接上標準基底 e1…e${m}</b>。e1…e${m} 本身就生成 ${Rn(m)}，所以整組一定生成 ${Rn(m)}；接著從左到右挑 pivot，<b>原本的向量排在前面，會優先被保留</b>。`, [LN.extV, LN.extE]));
      } else {
        r.push(frame(`把 ${nv} 個向量 ${vs} 當成<b>行</b>排成 ${m}×${nv} 矩陣。從左到右一行一行化簡：某一行<b>有 pivot ⇔ 它不在前面向量的 span 裡</b>，要保留；沒有 pivot ⇔ 它是前面向量的組合，多餘、捨去。`, LN.col[0]));
      }

      let rr = 0, c = 0;
      const kept = () => pivotCol.map((p) => names[p]).join(", ");
      for (; c < k && rr < m; c++) {
        const colSt = keep(); for (let i = rr; i < m; i++) colSt[i + "," + c] = "compare";
        let p = rr; while (p < m && isZ(rows[p].v[c])) p++;
        if (p === m) {
          const ex = `${names[c]} = ${combo(pivotCol.map((pc, i) => [rows[i].v[c], names[pc]]))}`;
          exprs.push(ex); top[c] = "removed";
          for (let i = 0; i < rr; i++) colSt[i + "," + c] = "compare";
          r.push(frame(rr === 0
            ? `看 ${names[c]}：整行都是 0，${names[c]} 是<b>零向量</b>，任何含零向量的集合都相依，捨去。`
            : `看 ${names[c]}：R${rr + 1} 以下全是 0，<b>沒有 pivot</b>。上面 ${rr} 個數就是組合係數：<b>${ex}</b>，${names[c]} 在 span{${kept()}} 裡，捨去。`,
            LN.none, { top: Object.assign({}, top), R: colSt, lines: [[ex, "warn"]] }));
          continue;
        }
        r.push(frame(`看 ${names[c]}：從 R${rr + 1} 往下找第一個不是 0 的數，找到 R${p + 1} 的 <b>${S(rows[p].v[c])}</b>，這一行有 pivot。`, LN.col,
          { top: Object.assign({}, top, { [c]: "compare" }), R: Object.assign(colSt, { [p + "," + c]: "active" }) }));
        if (p !== rr) {
          [rows[p], rows[rr]] = [rows[rr], rows[p]];
          r.push(frame(`pivot 要放在第 ${rr + 1} 列，<b>交換</b> R${rr + 1} 和 R${p + 1}。列運算不改變「行與行之間的線性關係」，所以最後可以回原向量取基底。`, LN.swap,
            { op: `R${rr + 1} ↔ R${p + 1}`, top: Object.assign({}, top, { [c]: "compare" }), R: Object.assign(keep(), { [rr + "," + c]: "active" }), rowsR: { [rr]: "new", [p]: "new" } }));
        }
        const piv = rows[rr].v[c];
        if (!isOne(piv)) {
          rows[rr].v = rows[rr].v.map((x) => div(x, piv));
          r.push(frame(`R${rr + 1} 整列除以 ${S(piv)}，讓 pivot <b>變成 1</b>。`, LN.scale,
            { op: `R${rr + 1} ← (${S(div(F(1), piv))}) R${rr + 1}`, top: Object.assign({}, top, { [c]: "compare" }), R: Object.assign(keep(), { [rr + "," + c]: "active" }), rowsR: { [rr]: "new" } }));
        }
        const ops = [], changed = {};
        for (let i = 0; i < m; i++) {
          if (i === rr || isZ(rows[i].v[c])) continue;
          const f = rows[i].v[c];
          rows[i].v = rows[i].v.map((x, j) => sub(x, mul(f, rows[rr].v[j])));
          ops.push(f.n > 0 ? `R${i + 1} − ${coef(f)}R${rr + 1}` : `R${i + 1} + ${coef(neg(f))}R${rr + 1}`);
          changed[i] = "new";
        }
        done[rr + "," + c] = "found"; pivotCol.push(c); top[c] = "found";
        r.push(frame(`${ops.length ? `把同一行其他 ${ops.length} 個位置消成 0。` : "同一行其他位置本來就是 0。"}${names[c]} <b>不在</b>前面${rr ? ` ${rr} 個保留向量` : "（還沒有保留任何向量）"}的 span 裡，<b>保留</b>；目前保留 {${kept()}}，span 的維度變成 ${rr + 1}。`,
          ops.length ? LN.elim.concat([LN.keep]) : LN.keep, { op: ops.length ? ops.join("、") : "", top: Object.assign({}, top), R: keep(), rowsR: changed }));
        rr++;
      }
      const rank = rr;
      for (const row of rows) for (const x of row.v) if (S(x).length > MAXLEN) throw new Error("big");
      // 已經有 m 個 pivot：剩下的行一定在 span 裡
      if (c < k) {
        const rest = [];
        for (let j = c; j < k; j++) {
          top[j] = "removed";
          if (j < nv) { const ex = `${names[j]} = ${combo(pivotCol.map((pc, i) => [rows[i].v[j], names[pc]]))}`; exprs.push(ex); rest.push(ex); }
        }
        const restN = names.slice(c).join("、");
        r.push(frame(`已經有 ${m} 個 pivot，保留的向量已經生成整個 ${Rn(m)}（${Rn(m)} 是 ${m} 維，最多 ${m} 個獨立向量），剩下的 ${restN} 一定在 span 裡，<b>全部捨去</b>，不用再檢查。${rest.length ? "從 RREF 讀出：" + rest.join("，") + "。" : ""}`,
          LN.full, { top: Object.assign({}, top), R: keep(), lines: rest.map((t) => [t, "warn"]) }));
      }
      const zeroRows = {}; for (let i = rank; i < m; i++) zeroRows[i] = "muted";
      const basis = pivotCol.map((p) => names[p]);
      const keptV = pivotCol.filter((p) => p < nv), dropV = names.slice(0, nv).filter((_, j) => !pivotCol.includes(j));
      const lines = [];
      if (extend) {
        lines.push([`${Rn(m)} 的基底：{${basis.join(", ")}}（共 ${rank} 個 = dim ${Rn(m)}）`, "ok"]);
        if (dropV.length) lines.push([`原向量中 ${dropV.join("、")} 相依被刪掉，保留的 ${keptV.map((p) => names[p]).join("、") || "（無）"} 是 span 的基底`, "warn"]);
        else lines.push([rank === nv ? `原本的 ${nv} 個向量全部保留，已經是基底，不用補` : `原本的 ${nv} 個向量全部保留（它們線性獨立），補上 ${rank - nv} 個 e`, "strong"]);
        pivotCol.filter((p) => p >= nv).forEach((p) => lines.push([`${names[p]} = ${vec(cols[p])}`, ""]));
      } else {
        lines.push([rank ? `span 的基底：{${basis.join(", ")}}（取原向量）` : "所有向量都是零向量：span = {0}，基底是空集合", "ok"]);
        lines.push([`dim span{${vs}} = ${rank}`, "strong"]);
        exprs.forEach((t) => lines.push([t, ""]));
        lines.push([rank === nv ? `rank = ${rank} = 向量個數 → ${vs} 線性獨立` : `rank = ${rank} < ${nv} 個向量 → 線性相依`, rank === nv ? "ok" : "warn"]);
        lines.push([rank === m ? `rank = ${m} = n → 生成整個 ${Rn(m)}` : `rank = ${rank} < ${m} → 不能生成整個 ${Rn(m)}`, rank === m ? "ok" : "warn"]);
      }
      const capA = rank === 0
        ? `沒有任何 pivot：這些向量全是零向量，span = {0}，維度 0。`
        : `完成：pivot 在 ${basis.join("、")} 這 ${rank} 行，所以<b>原向量</b> {${basis.join(", ")}} 是 span 的基底，<b>維度 = ${rank}</b>。${rank === nv ? "沒有向量被捨去，代表原本就線性獨立。" : "被捨去的向量都寫成了基底的線性組合。"}${rank === m ? ` rank = ${m}，也生成整個 ${Rn(m)}。` : ""}${!extend && rank < m ? `按「模式」切到「擴充成 ${Rn(m)}」，可以把它補成 ${Rn(m)} 的基底。` : ""}`;
      const capB = `完成：${Rn(m)} 的基底是 <b>{${basis.join(", ")}}</b>，剛好 ${m} 個。${dropV.length ? `${dropV.join("、")} 一開始就被捨去，因為${dropV.length > 1 ? "它們" : "它"}和前面的向量相依；擴充之前要先刪成獨立集。` : rank === nv ? `原本的 ${nv} 個向量已經是 ${Rn(m)} 的基底，不用補任何標準基底向量。` : `原本的 ${nv} 個向量都留下來了，只補了 ${rank - nv} 個標準基底向量。`}答案不唯一：接上的順序換成 e${m}…e1，補進來的向量就可能不同。`;
      r.push(frame(extend ? capB : capA, extend ? LN.extRet : LN.ret, { top: Object.assign({}, top), R: keep(), rowsR: zeroRows, lines }));
      player.resize(W, Math.max(320, Math.ceil(frameH + 14)));
      return r.frames;
    }

    const PRESETS = {
      "ℝ³ 四個向量": "1 2 1; 2 4 2; 0 1 1; 1 4 3",
      "多項式 P₄": "1 0 1 2 1; 1 0 1 2 2; 2 1 0 1 2; 1 1 -1 -1 0",
      "ℝ³ 的基底？": "1 2 3; -1 0 1; 4 9 7",
      "含零向量": "0 0 0; 1 -1 2; 2 -2 4",
      "含分數": "1/2 1/3 1; 3 2 6; 0 1 -1/2",
    };
    const input = ui.input(player, { placeholder: "例如 1 2 1; 2 4 2; 0 1 1", value: PRESETS["ℝ³ 四個向量"], width: 240 });
    let mode = false;                                    // false：挑基底；true：擴充成 ℝⁿ
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      cols = []; rows = []; names = [];
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = (autoplay = true) => {
      const V = parse(input.value);
      if (typeof V === "string") return fail(V);
      try { player.load(run(V, mode), { autoplay }); }
      catch (e) { fail("化簡過程出現太大的分數，畫面放不下，請換小一點的數字。"); }
    };
    ui.button(player, "執行", () => go());
    const mBtn = ui.button(player, "模式：挑基底", () => {
      mode = !mode; mBtn.textContent = mode ? "模式：擴充成 ℝⁿ" : "模式：挑基底"; go();
    }, "ghost");
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run(parse(PRESETS["ℝ³ 四個向量"]), false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：ℝ³ 的 4 個向量，逐行化簡找出哪些是多餘的，挑出基底、算出維度。也可以輸入自己的向量（最多 5 個、每個最多 5 個分量，向量之間用 ; 隔開，可用 1/2 這種分數），或按「模式」切換成擴充成 ℝⁿ 的基底。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const B = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 36, h: h || 30, state: st || "default" });
  const P = (id, x, y, st) => ({ id, label: "", x, y, r: 0.5, state: st || "muted" });

  // 圖 1：ℝ² 中四組向量：只有「獨立＋生成」才是基底
  figure("basis-r2-cases", () => {
    const U = 26, nodes = [], edges = [], labels = [];
    const panels = [
      { t: "(a) 基底", s: "獨立＋生成", st: "found", vs: [[2, 1, "u"], [-1, 2, "v"]] },
      { t: "(b) 不是基底", s: "相依，只生成一條線", st: "removed", vs: [[2, 1, "u"], [-2, -1, "−u"]] },
      { t: "(c) 不是基底", s: "生成 ℝ²，但多一個", st: "removed", vs: [[2, 0, "u"], [0, 2, "v"], [2, 2, "u+v"]] },
      { t: "(d) 不是基底", s: "獨立，但生成不了 ℝ²", st: "removed", vs: [[2, 1, "u"]] },
    ];
    panels.forEach((p, q) => {
      const ox = 92 + q * 166, oy = 150;
      nodes.push(P(`o${q}`, ox, oy), P(`xl${q}`, ox - 70, oy), P(`xr${q}`, ox + 70, oy), P(`yt${q}`, ox, oy - 74), P(`yb${q}`, ox, oy + 50));
      edges.push({ from: `xl${q}`, to: `xr${q}`, state: "muted", dashed: true }, { from: `yb${q}`, to: `yt${q}`, state: "muted", dashed: true });
      if (q === 1) { nodes.push(P(`la${q}`, ox - 76, oy + 38), P(`lb${q}`, ox + 76, oy - 38)); edges.push({ from: `la${q}`, to: `lb${q}`, state: "visited" }); }
      p.vs.forEach(([x, y, nm], j) => {
        const id = `t${q}_${j}`;
        nodes.push(P(id, ox + x * U, oy - y * U, "default"));
        edges.push({ from: `o${q}`, to: id, state: q === 0 ? "found" : (q === 2 && j === 2) || (q === 1 && j === 1) ? "removed" : "compare", directed: true });
        labels.push({ id: "n" + id, x: ox + x * U + (x < 0 ? -10 : 8), y: oy - y * U + (y < 0 ? 16 : -12), text: nm, anchor: x < 0 ? "end" : "start" });
      });
      labels.push({ id: `tt${q}`, x: ox, y: 24, text: p.t, cls: "strong" });
      labels.push({ id: `ts${q}`, x: ox, y: 226, text: p.s, cls: q === 0 ? "ok" : "warn" });
    });
    return { width: 680, height: 250, nodes, edges, labels };
  });

  // 圖 2：3×3 特殊矩陣的自由參數（綠色可以自由選，灰色被其他格子決定）
  figure("basis-matrix-dims", () => {
    const nodes = [], labels = [];
    const mats = [
      { t: "對稱 Aᵀ = A", d: "dim = 6 = n(n+1)/2", g: [["a", "b", "c"], ["b", "d", "e"], ["c", "e", "f"]], free: (i, j) => i <= j },
      { t: "反對稱 Aᵀ = −A", d: "dim = 3 = n(n−1)/2", g: [["0", "a", "b"], ["−a", "0", "c"], ["−b", "−c", "0"]], free: (i, j) => i < j },
      { t: "上三角", d: "dim = 6 = n(n+1)/2", g: [["a", "b", "c"], ["0", "d", "e"], ["0", "0", "f"]], free: (i, j) => i <= j },
      { t: "trace = 0", d: "dim = 8 = n² − 1", g: [["a", "b", "c"], ["d", "e", "f"], ["g", "h", "−a−e"]], free: (i, j) => !(i === 2 && j === 2) },
    ];
    mats.forEach((M, q) => {
      const ox = 88 + q * 168;
      M.g.forEach((row, i) => row.forEach((v, j) => nodes.push(B(`m${q}${i}${j}`, v, ox + (j - 1) * 44, 82 + i * 38, M.free(i, j) ? "found" : "muted", 40, 32))));
      labels.push({ id: `t${q}`, x: ox, y: 26, text: M.t, cls: "strong" });
      labels.push({ id: `d${q}`, x: ox, y: 196, text: M.d, cls: "ok" });
    });
    labels.push({ id: "f", x: 340, y: 228, text: "維度 = 可以自由選的格子數；每個自由格子設 1、其他設 0，就得到一個基底矩陣", anchor: "middle" });
    return { width: 680, height: 248, nodes, labels };
  });

  // 圖 3：n 維空間中 k 個向量
  figure("basis-count-rule", () => {
    const nodes = [
      B("a", "k < n", 120, 70, "compare", 190, 40), B("b", "k = n", 340, 70, "found", 190, 40), B("c", "k > n", 560, 70, "removed", 190, 40),
    ];
    const labels = [
      { id: "h", x: 340, y: 22, text: "V 是 n 維空間，S 有 k 個向量", cls: "strong" },
      { id: "a1", x: 120, y: 116, text: "一定不能生成 V" }, { id: "a2", x: 120, y: 140, text: "可能獨立" }, { id: "a3", x: 120, y: 164, text: "獨立時可以擴充成基底", cls: "ok" },
      { id: "b1", x: 340, y: 116, text: "獨立 ⇔ 生成 ⇔ 基底" }, { id: "b2", x: 340, y: 140, text: "只要驗一個條件" }, { id: "b3", x: 340, y: 164, text: "ℝⁿ 中：det ≠ 0 ⇔ 基底", cls: "ok" },
      { id: "c1", x: 560, y: 116, text: "一定線性相依" }, { id: "c2", x: 560, y: 140, text: "可能生成" }, { id: "c3", x: 560, y: 164, text: "生成時可以刪成基底", cls: "ok" },
    ];
    return { width: 680, height: 186, nodes, labels };
  });

  // 圖 4：維度公式的證明：從 U ∩ W 的基底分別擴充到 U、W
  figure("basis-sum-intersection", () => {
    const nodes = [], labels = [];
    const xs = [110, 160, 260, 310, 360, 460, 510];
    const lab = ["u1", "u2", "w1", "w2", "w3", "x1", "x2"], tn = ["g5", "g5", "g1", "g1", "g1", "g2", "g2"]; // u／w／x 三組向量用分組色
    xs.forEach((x, i) => nodes.push({ ...B("b" + i, lab[i], x, 120, "default", 44, 34), tone: tn[i] }));
    nodes.push({ ...B("U", "", 235, 62, "default", 300, 8), tone: "g5" }, { ...B("W", "", 385, 178, "default", 300, 8), tone: "g2" });
    labels.push(
      { id: "tU", x: 235, y: 36, text: "U 的基底（dim U = 5）", cls: "strong" },
      { id: "tW", x: 385, y: 204, text: "W 的基底（dim W = 5）", cls: "strong" },
      { id: "tI", x: 310, y: 88, text: "U ∩ W 的基底（3 個）", cls: "ok" },
      { id: "s1", x: 606, y: 108, text: "合起來 7 個", anchor: "start" },
      { id: "s2", x: 606, y: 132, text: "= U + W 的基底", anchor: "start", cls: "ok" },
      { id: "f", x: 330, y: 238, text: "dim(U + W) = 5 + 5 − 3 = 7：w 被 U、W 各算一次，要扣掉一次", anchor: "middle" },
    );
    return { width: 700, height: 256, nodes, labels };
  });
})();
