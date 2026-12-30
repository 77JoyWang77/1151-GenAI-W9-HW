/* =====================================================================
   Discrete Probability（離散機率）主題的視覺化
   - dp-bayes     : 輸入盛行率（每 10000 人）、敏感度、特異度，把人群分成四格，
                    算 P(陽性) 與 P(有病 | 陽性)
   - dp-indicator : 指示變數逐項加總 Σ P(Xᵢ = 1)：錯排固定點、生日配對，
                    最後和窮舉（小 n）或模擬對照
   - 靜態圖：dp-two-dice、dp-conditional-grid、dp-monty-tree、dp-binomial-bars、dp-fixed-points-3
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/discrete-probability.c 原封不動取出（.work/build_viz.py）
  const CODE_BAYES = /*CODE:bayesPosterior*/[
      "Frac bayesPosterior(int d, int se, int sp) {",
      "  long long tp = (long long)d * se;              /* 有病且陽性（人數 × 100） */",
      "  long long fp = (long long)(10000 - d) * (100 - sp);  /* 沒病卻陽性（人數 × 100） */",
      "  if (tp + fp == 0) return frac(0, 1);           /* 沒有人陽性：條件機率沒有定義 */",
      "  return frac(tp, tp + fp);                      /* P(有病 | 陽性) = 有病陽性 / 全部陽性 */",
      "}"
  ];
  const CODE_FIXED = /*CODE:expectedFixedPoints,fixedPointTotal*/[
      "Frac expectedFixedPoints(int n) {",
      "  Frac e = frac(0, 1);",
      "  for (int i = 1; i <= n; i++)",
      "    e = fadd(e, frac(1, n));                     /* E[X_i] = P(第 i 人拿到自己的) = 1/n */",
      "  return e;                                      /* 線性性：E[X] = Σ E[X_i] */",
      "}",
      "",
      "long long fixedPointTotal(int perm[], int used[], int pos, int n) {",
      "  if (pos == n) {",
      "    long long fixed = 0;",
      "    for (int i = 0; i < n; i++)",
      "      if (perm[i] == i) fixed++;",
      "    return fixed;",
      "  }",
      "  long long sum = 0;",
      "  for (int v = 0; v < n; v++) {",
      "    if (used[v]) continue;",
      "    used[v] = 1; perm[pos] = v;",
      "    sum += fixedPointTotal(perm, used, pos + 1, n);",
      "    used[v] = 0;",
      "  }",
      "  return sum;",
      "}"
  ];
  const CODE_BDAY = /*CODE:expectedBirthdayPairs,birthdayAtLeastOne,pairCountTotal*/[
      "Frac expectedBirthdayPairs(int k, int d) {",
      "  Frac e = frac(0, 1);",
      "  for (int j = 2; j <= k; j++)                   /* 第 j 人和前面 j − 1 人各成一對 */",
      "    e = fadd(e, frac(j - 1, d));                 /* 每一對同天的機率 1/d */",
      "  return e;                                      /* 合計 C(k, 2) / d */",
      "}",
      "",
      "double birthdayAtLeastOne(int k, int d) {",
      "  double allDiff = 1.0;",
      "  for (int i = 0; i < k; i++)",
      "    allDiff *= (double)(d - i) / d;              /* 第 i + 1 人避開前 i 人的生日 */",
      "  return 1.0 - allDiff;                          /* 補集：至少兩人同天 */",
      "}",
      "",
      "long long pairCountTotal(int day[], int pos, int k, int d) {",
      "  if (pos == k) {",
      "    long long pairs = 0;",
      "    for (int i = 0; i < k; i++)",
      "      for (int j = i + 1; j < k; j++)",
      "        if (day[i] == day[j]) pairs++;",
      "    return pairs;",
      "  }",
      "  long long sum = 0;",
      "  for (int v = 0; v < d; v++) {",
      "    day[pos] = v;",
      "    sum += pairCountTotal(day, pos + 1, k, d);",
      "  }",
      "  return sum;",
      "}"
  ];
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  // ---------- 分數 ----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const fr = (n, d) => { const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
  const fadd = (a, b) => fr(a.n * b.d + b.n * a.d, a.d * b.d);
  const ftxt = (f) => (f.d === 1 ? String(f.n) : f.n + "/" + f.d);
  const dec = (x, k = 4) => {
    const s = x.toFixed(k).replace(/0+$/, "").replace(/\.$/, "");
    return s === "-0" ? "0" : s;
  };
  const ftxtd = (f) => (f.d === 1 ? String(f.n) : `${f.n}/${f.d} ≈ ${dec(f.n / f.d)}`);
  const pct = (x100) => dec(x100 / 100, 2) + "%";              // 輸入是 x × 100
  const cnt = (x100) => dec(x100 / 100, 2);                     // 人數 × 100 → 人數

  // ---------- 靜態圖 ----------
  function diceGrid(cell) {
    const nodes = [], labels = [];
    for (let a = 1; a <= 6; a++) {
      labels.push({ id: "r" + a, x: 92, y: 56 + 38 * (a - 1), text: String(a), anchor: "middle" });
      labels.push({ id: "c" + a, x: 130 + 52 * (a - 1), y: 22, text: String(a), anchor: "middle" });
      for (let b = 1; b <= 6; b++) {
        const n = { id: `d${a}${b}`, shape: "box", w: 44, h: 30, x: 130 + 52 * (b - 1), y: 56 + 38 * (a - 1), label: `${a},${b}` };
        Object.assign(n, cell(a, b));
        nodes.push(n);
      }
    }
    labels.push({ id: "rh", x: 50, y: 151, text: "第一顆", anchor: "middle" });
    labels.push({ id: "ch", x: 52, y: 22, text: "第二顆 →", anchor: "middle" });
    return { nodes, labels };
  }

  figure("dp-two-dice", () => {
    const g = diceGrid((a, b) => (a + b === 7 ? { tone: "g1" } : a + b === 11 ? { tone: "g2" } : {}));
    g.labels.push(
      { id: "t1", x: 430, y: 60, text: "樣本空間：36 個等機率的結果", cls: "strong", anchor: "start" },
      { id: "t2", x: 430, y: 100, text: "A：點數和 = 7（黃色，6 格）", anchor: "start" },
      { id: "t3", x: 430, y: 126, text: "P(A) = 6/36 = 1/6", anchor: "start" },
      { id: "t4", x: 430, y: 166, text: "B：點數和 = 11（粉紅色，2 格）", anchor: "start" },
      { id: "t5", x: 430, y: 192, text: "P(B) = 2/36 = 1/18", anchor: "start" },
      { id: "t6", x: 430, y: 236, text: "A、B 互斥：P(A ∪ B) = 8/36", cls: "strong", anchor: "start" },
    );
    return { width: 680, height: 270, ...g };
  });

  figure("dp-conditional-grid", () => {
    const g = diceGrid((a, b) => {
      const inB = a === 6 || b === 6, inA = a + b >= 10;
      if (!inB) return { state: "muted" };
      return inA ? { tone: "g1" } : {};
    });
    g.labels.push(
      { id: "t1", x: 430, y: 60, text: "條件 B：至少一顆是 6", cls: "strong", anchor: "start" },
      { id: "t2", x: 430, y: 86, text: "樣本空間縮成 B 的 11 格", anchor: "start" },
      { id: "t3", x: 430, y: 126, text: "A：點數和 ≥ 10", anchor: "start" },
      { id: "t4", x: 430, y: 152, text: "A ∩ B（黃色）：5 格", anchor: "start" },
      { id: "t5", x: 430, y: 196, text: "P(A | B) = 5/11 ≈ 0.45", cls: "strong", anchor: "start" },
      { id: "t6", x: 430, y: 222, text: "沒有條件時 P(A) = 6/36 ≈ 0.17", anchor: "start" },
    );
    return { width: 680, height: 270, ...g };
  });

  figure("dp-monty-tree", () => {
    const B = (id, x, y, label, o) => Object.assign({ id, x, y, label, shape: "box", w: 96, h: 34 }, o || {});
    const nodes = [
      B("root", 340, 32, "先選 1 號門", { w: 120 }),
      B("c1", 130, 112, "車在 1"), B("c2", 340, 112, "車在 2"), B("c3", 550, 112, "車在 3"),
      B("h12", 70, 196, "開 2 號", { tone: "g1" }), B("h13", 190, 196, "開 3 號", { tone: "g1" }),
      B("h23", 340, 196, "開 3 號", { tone: "g2" }), B("h32", 550, 196, "開 2 號", { tone: "g2" }),
    ];
    const edges = [["root", "c1"], ["root", "c2"], ["root", "c3"], ["c1", "h12"], ["c1", "h13"], ["c2", "h23"], ["c3", "h32"]]
      .map(([from, to]) => ({ from, to }));
    const labels = [
      { id: "p1", x: 222, y: 66, text: "1/3", anchor: "end" }, { id: "p2", x: 352, y: 72, text: "1/3", anchor: "start" },
      { id: "p3", x: 458, y: 66, text: "1/3", anchor: "start" },
      { id: "q1", x: 92, y: 152, text: "1/2", anchor: "end" }, { id: "q2", x: 168, y: 152, text: "1/2", anchor: "start" },
      { id: "q3", x: 352, y: 154, text: "只能開 3", anchor: "start" }, { id: "q4", x: 562, y: 154, text: "只能開 2", anchor: "start" },
      { id: "w1", x: 70, y: 232, text: "1/6 不換贏", anchor: "middle" }, { id: "w2", x: 190, y: 232, text: "1/6 不換贏", anchor: "middle" },
      { id: "w3", x: 340, y: 232, text: "1/3 換贏", anchor: "middle" }, { id: "w4", x: 550, y: 232, text: "1/3 換贏", anchor: "middle" },
      { id: "s1", x: 130, y: 270, text: "不換（黃色）：1/6 + 1/6 = 1/3", cls: "strong", anchor: "middle" },
      { id: "s2", x: 450, y: 270, text: "換門（粉紅色）：1/3 + 1/3 = 2/3", cls: "strong", anchor: "middle" },
    ];
    return { width: 680, height: 292, nodes, edges, labels };
  });

  figure("dp-binomial-bars", () => {
    const C = [1, 8, 28, 56, 70, 56, 28, 8, 1];
    const nodes = [], labels = [];
    C.forEach((c, k) => {
      const h = Math.max(4, c * 2.4), x = 110 + 58 * k;
      nodes.push({ id: "b" + k, shape: "box", w: 44, h, x, y: 236 - h / 2, label: "", state: k === 4 ? "active" : "default" });
      labels.push({ id: "v" + k, x, y: 236 - h - 12, text: String(c), anchor: "middle" });
      labels.push({ id: "k" + k, x, y: 254, text: "k = " + k, anchor: "middle" });
    });
    labels.push({ id: "t", x: 340, y: 20, text: "X ~ Binomial(8, 1/2)：P(X = k) = C(8, k)/256", cls: "strong", anchor: "middle" });
    labels.push({ id: "m", x: 470, y: 62, text: "k = 4 最可能：70/256 ≈ 0.27", anchor: "start" });
    labels.push({ id: "m2", x: 470, y: 86, text: "期望值 np = 4", anchor: "start" });
    return { width: 680, height: 270, nodes, labels };
  });

  figure("dp-fixed-points-3", () => {
    const P = [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]];
    const nodes = [], labels = [];
    [1, 2, 3].forEach((i) => labels.push({ id: "h" + i, x: 220 + 54 * (i - 1), y: 18, text: "位置 " + i, anchor: "middle" }));
    labels.push({ id: "hx", x: 420, y: 18, text: "X = 固定點數", anchor: "middle" });
    P.forEach((p, r) => {
      const y = 50 + 34 * r;
      let fx = 0;
      p.forEach((v, i) => {
        const fixed = v === i + 1;
        if (fixed) fx++;
        nodes.push({ id: `p${r}${i}`, shape: "box", w: 40, h: 26, x: 220 + 54 * i, y, label: String(v), state: fixed ? "found" : "default" });
      });
      labels.push({ id: "x" + r, x: 420, y, text: String(fx), anchor: "middle" });
    });
    labels.push({ id: "s", x: 340, y: 262, text: "6 個排列共 3 + 1 + 1 + 0 + 0 + 1 = 6 個固定點，E[X] = 6/6 = 1", cls: "strong", anchor: "middle" });
    labels.push({ id: "s2", x: 340, y: 286, text: "每個位置各被固定 2 次：P(Xᵢ = 1) = 2/6 = 1/3", anchor: "middle" });
    return { width: 680, height: 300, nodes, labels };
  });

  // ---------- 動畫一：貝氏定理（自然頻率） ----------
  register("dp-bayes", function (root) {
    const ln = lnOf(CODE_BAYES);
    const player = new Player(root, {
      title: "Bayes' Theorem 貝氏定理：篩檢的四格人數",
      width: 700, height: 400, wide: true,
      code: CODE_BAYES,
      legend: [["g1", "有病・陽性"], ["g2", "有病・陰性"], ["g3", "沒病・陽性"], ["g4", "沒病・陰性"], ["compare", "檢驗陽性（條件）"], ["found", "答案的分子"], ["ghost", "條件下不可能"]],
    });

    function run(d, se, sp) {
      const r = new Recorder();
      const tp = d * se, fn = d * (100 - se), fp = (10000 - d) * (100 - sp), tn = (10000 - d) * sp; // 都是人數 × 100
      const box = (id, x, y, label, sub, o) => Object.assign({ id, x, y, label, sub, shape: "box", w: 150, h: 46 }, o || {});
      const ROOT = box("all", 350, 36, "10000 人", "", { w: 160 });
      const SICK = box("sick", 180, 124, cnt(d * 100) + " 人", "有病", { w: 140 });
      const HEAL = box("heal", 520, 124, cnt((10000 - d) * 100) + " 人", "沒病", { w: 140 });
      const leaf = (id, x, v, sub, tone, st) => box(id, x, 236, cnt(v) + " 人", sub, { tone, state: st || "default" });
      const E1 = [{ from: "all", to: "sick" }, { from: "all", to: "heal" }];
      const E2 = [{ from: "sick", to: "tp" }, { from: "sick", to: "fn" }];
      const E3 = [{ from: "heal", to: "fp" }, { from: "heal", to: "tn" }];
      const L1 = [
        { id: "e1", x: 252, y: 74, text: "P(有病) = " + pct(d), anchor: "end" },
        { id: "e2", x: 448, y: 74, text: "P(沒病) = " + pct(10000 - d), anchor: "start" },
      ];
      const L2 = [
        { id: "e3", x: 118, y: 182, text: "敏感度 " + se + "%", anchor: "end" },
        { id: "e4", x: 236, y: 182, text: (100 - se) + "%", anchor: "start" },
      ];
      const L3 = [
        { id: "e5", x: 462, y: 182, text: "1 − 特異度 = " + (100 - sp) + "%", anchor: "end" },
        { id: "e6", x: 578, y: 182, text: "特異度 " + sp + "%", anchor: "start" },
      ];
      const leaves = (st) => [
        leaf("tp", 95, tp, "有病・陽性", "g1", st.tp), leaf("fn", 265, fn, "有病・陰性", "g2", st.fn),
        leaf("fp", 435, fp, "沒病・陽性", "g3", st.fp), leaf("tn", 605, tn, "沒病・陰性", "g4", st.tn),
      ];
      const bar = (stTp) => {
        const tot = tp + fp, W = 600, min = 70;
        let wt = Math.round((W * tp) / tot), wf = W - wt;
        if (tp > 0 && wt < min) { wt = min; wf = W - min; }
        if (fp > 0 && wf < min) { wf = min; wt = W - min; }
        if (tp === 0) { wt = 0; wf = W; }
        if (fp === 0) { wf = 0; wt = W; }
        const ns = [];
        if (wt) ns.push({ id: "btp", shape: "box", x: 50 + wt / 2, y: 342, w: wt - 4, h: 34, label: cnt(tp), tone: "g1", state: stTp });
        if (wf) ns.push({ id: "bfp", shape: "box", x: 50 + wt + wf / 2, y: 342, w: wf - 4, h: 34, label: cnt(fp), tone: "g3", state: "compare" });
        return ns;
      };
      const frame = (caption, line, nodes, edges, labels) => ({ nodes, edges, labels, caption, line });

      r.push(frame(`想像 <b>10000 人</b>都去做檢驗：把機率換成人數（自然頻率），每一步都只是乘法。`, ln("Frac bayesPosterior"), [ROOT], [], []));
      r.push(frame(`盛行率 = ${pct(d)}：10000 × ${pct(d)} = <b>${cnt(d * 100)} 人有病</b>，${cnt((10000 - d) * 100)} 人沒病。這一層是先驗機率 P(有病)。`,
        ln("Frac bayesPosterior"), [ROOT, SICK, HEAL], E1, L1));
      const st0 = {};
      r.push(frame(`有病的人中，敏感度 ${se}% 會驗出陽性：${cnt(d * 100)} × ${se}% = <b>${cnt(tp)} 人</b>（真陽性）；其餘 ${cnt(fn)} 人被漏掉（偽陰性）。`,
        ln("long long tp"), [ROOT, SICK, HEAL, leaf("tp", 95, tp, "有病・陽性", "g1"), leaf("fn", 265, fn, "有病・陰性", "g2")], E1.concat(E2), L1.concat(L2)));
      r.push(frame(`沒病的人中，特異度 ${sp}% 會驗出陰性，剩下 ${100 - sp}% 被誤判成陽性：${cnt((10000 - d) * 100)} × ${100 - sp}% = <b>${cnt(fp)} 人</b>（偽陽性）。`,
        ln("long long fp"), [ROOT, SICK, HEAL].concat(leaves(st0)), E1.concat(E2, E3), L1.concat(L2, L3)));
      const stPos = { tp: "compare", fp: "compare", fn: "ghost", tn: "ghost" };
      if (tp + fp === 0) {
        r.push(frame(`${iconHTML("alert")} 沒有任何人驗出陽性（真陽性 0、偽陽性 0），條件「陽性」的機率是 0，P(有病 | 陽性) <b>沒有定義</b>；程式回傳 0 只是標記。`,
          [ln("if (tp + fp == 0)")], [ROOT, SICK, HEAL].concat(leaves(stPos)), E1.concat(E2, E3), L1.concat(L2, L3)));
        return r.frames;
      }
      const pos = fr(tp + fp, 1000000);
      const barLbl = [{ id: "bl", x: 50, y: 306, text: `驗出陽性的 ${cnt(tp + fp)} 人：真陽性 ${cnt(tp)} ＋ 偽陽性 ${cnt(fp)}`, anchor: "start", cls: "strong" }];
      r.push(frame(`現在知道「驗出陽性」：只看兩格陽性（藍框），其他兩格不再可能。陽性共 ${cnt(tp)} + ${cnt(fp)} = <b>${cnt(tp + fp)} 人</b>，P(陽性) = ${ftxtd(pos)}（全機率定理：兩條路徑相加）。`,
        [ln("long long tp"), ln("long long fp")], [ROOT, SICK, HEAL].concat(leaves(stPos), bar("compare")), E1.concat(E2, E3), L1.concat(L2, L3, barLbl)));
      const post = fr(tp, tp + fp);
      const stAns = { tp: "found", fp: "compare", fn: "ghost", tn: "ghost" };
      const ansLbl = barLbl.concat([{ id: "ans", x: 350, y: 386, text: `P(有病 | 陽性) = ${cnt(tp)} / ${cnt(tp + fp)} = ${ftxtd(post)}`, anchor: "middle", cls: "strong" }]);
      r.push(frame(`陽性的人裡真的有病的比例：P(有病 | 陽性) = 真陽性 / 全部陽性 = ${cnt(tp)} / ${cnt(tp + fp)} = <b>${ftxtd(post)}</b>。`,
        ln("return frac(tp, tp + fp)"), [ROOT, SICK, HEAL].concat(leaves(stAns), bar("found")), E1.concat(E2, E3), L1.concat(L2, L3, ansLbl)));
      const P = post.n / post.d;
      const msg = P < se / 100 - 0.05
        ? `敏感度 ${se}% 看起來很準，但陽性的人只有約 ${dec(P * 100, 1)}% 真的有病：因為沒病的人太多，${100 - sp}% 的誤判就產生了 ${cnt(fp)} 個偽陽性，${fp > tp ? "比真陽性還多" : "稀釋了真陽性"}。`
        : `這組數字下陽性的可信度約 ${dec(P * 100, 1)}%，偽陽性 ${cnt(fp)} 人相對真陽性 ${cnt(tp)} 人不算多。盛行率越低，偽陽性的比重越大。`;
      const frac100 = [tp, fn, fp, tn].some((v) => v % 100 !== 0) ? "（人數出現小數，代表的是期望人數。）" : "";
      r.push(frame(`${iconHTML("bulb")} ${msg}${frac100} 公式寫法：P(D|+) = P(+|D)P(D) / [P(+|D)P(D) + P(+|Dᶜ)P(Dᶜ)]。`,
        null, [ROOT, SICK, HEAL].concat(leaves(stAns), bar("found")), E1.concat(E2, E3), L1.concat(L2, L3, ansLbl)));
      return r.frames;
    }

    const span = (t) => { const s = document.createElement("span"); s.textContent = t; player.toolbar.appendChild(s); return s; };
    span("每 10000 人有病");
    const inD = ui.input(player, { value: "100", width: 64 });
    span("敏感度 %");
    const inSe = ui.input(player, { value: "99", width: 50 });
    span("特異度 %");
    const inSp = ui.input(player, { value: "95", width: 50 });
    const go = (d, se, sp) => { inD.value = d; inSe.value = se; inSp.value = sp; player.load(run(d, se, sp)); };
    ui.button(player, "計算", () => {
      const d = ui.int(inD, { min: 0, max: 10000 }), se = ui.int(inSe, { min: 0, max: 100 }), sp = ui.int(inSp, { min: 0, max: 100 });
      if (d === null || se === null || sp === null) {
        player.caption.innerHTML = `${iconHTML("alert")} 請輸入整數：有病人數 0～10000、敏感度與特異度 0～100（百分比）。`;
        return;
      }
      go(d, se, sp);
    });
    ui.button(player, "例：1%、99%、95%", () => go(100, 99, 95), "ghost");
    ui.button(player, "例：罕病 0.1%", () => go(10, 99, 99), "ghost");
    ui.button(player, "例：盛行率 20%", () => go(2000, 90, 90), "ghost");
    const demo = run(100, 99, 95);
    demo[0].caption = iconHTML("play") + " 按播放看示範：盛行率 1%、敏感度 99%、特異度 95%，陽性的人有多少真的有病？";
    player.load(demo, { autoplay: false });
  });

  // ---------- 動畫二：指示變數求期望值 ----------
  register("dp-indicator", function (root) {
    const player = new Player(root, {
      title: "Indicator Variables 指示變數：逐項加總期望值",
      width: 700, height: 360, wide: true,
      code: CODE_FIXED,
      legend: [["active", "這一步加入的指示變數"], ["found", "已加進總和"]],
    });
    let mode = "fixed";

    // 固定種子的亂數（模擬結果每次一樣，方便對照）
    function rng(seed) {
      return function () {
        seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function distBars(counts, total, y0, cap) {
      // counts[k]：X = k 的次數；畫在下方一排長條
      const nodes = [], labels = [];
      const K = counts.length, gap = Math.min(56, 600 / K), mx = Math.max(...counts) || 1;
      counts.forEach((c, k) => {
        const h = Math.max(3, (c / mx) * 70), x = 70 + gap * k;
        nodes.push({ id: "bar" + k, shape: "box", w: Math.max(14, gap - 10), h, x, y: y0 - h / 2, label: "" });
        labels.push({ id: "bk" + k, x, y: y0 + 14, text: "k = " + k, anchor: "middle" });
        labels.push({ id: "bc" + k, x, y: y0 - h - 10, text: String(c), anchor: "middle" });
      });
      labels.push({ id: "bt", x: 40, y: y0 - 104, text: cap, anchor: "start", cls: "strong" });
      return { nodes, labels };
    }

    function runFixed(n) {
      const ln = lnOf(CODE_FIXED);
      const r = new Recorder();
      const gap = Math.min(64, 600 / n), x0 = 350 - (gap * (n - 1)) / 2;
      const boxes = (k, act) => Array.from({ length: n }, (_, i) => ({
        id: "x" + i, shape: "box", w: Math.min(52, gap - 8), h: 36, x: x0 + gap * i, y: 70,
        label: "X" + (i + 1), sub: i < k ? "1/" + n : "", state: i === act ? "active" : i < k ? "found" : "default",
      }));
      const head = (t) => [{ id: "h", x: 350, y: 20, text: t, anchor: "middle", cls: "strong" }];
      let e = fr(0, 1);
      r.push({ nodes: boxes(0, -1), labels: head(`X = X1 + … + X${n}：Xi = 1 若第 i 人拿到自己的帽子`),
        caption: `${n} 個人隨機拿帽子（每種排列機率 1/${n}!）。直接算 X 的分布要用錯排公式，改用 <b>指示變數</b>：E[X] = Σ E[Xi]，從 0 開始加。`, line: ln("Frac e = frac(0, 1)") });
      for (let i = 0; i < n; i++) {
        e = fadd(e, fr(1, n));
        r.push({ nodes: boxes(i + 1, i), labels: head(`目前 Σ = ${ftxt(e)}`),
          caption: `E[X${i + 1}] = P(第 ${i + 1} 人拿到自己的) = <b>1/${n}</b>：他拿到 ${n} 頂中任何一頂的機率都一樣。累計 ${ftxt(e)}。`, line: ln("e = fadd(e, frac(1, n))") });
      }
      r.push({ nodes: boxes(n, -1), labels: head(`E[X] = ${n} × 1/${n} = 1`),
        caption: `${n >= 2 ? "線性性不需要獨立（X1、X2 其實相關），所以" : "只有 1 個人時他一定拿到自己的，"} <b>E[X] = ${n} · (1/${n}) = 1</b>，和 n 無關。`, line: ln("return e;") });
      // 對照：窮舉或模擬
      const counts = new Array(n + 1).fill(0);
      let tot = 0, trials = 0, how;
      if (n <= 8) {
        const p = [], used = new Array(n).fill(false);
        (function rec(pos) {
          if (pos === n) { let f = 0; for (let i = 0; i < n; i++) if (p[i] === i) f++; counts[f]++; tot += f; trials++; return; }
          for (let v = 0; v < n; v++) if (!used[v]) { used[v] = true; p[pos] = v; rec(pos + 1); used[v] = false; }
        })(0);
        how = `窮舉 ${n}! = ${trials} 個排列：固定點共 ${tot} 個，平均 ${ftxt(fr(tot, trials))}`;
      } else {
        const rand = rng(n * 7919);
        trials = 20000;
        for (let t = 0; t < trials; t++) {
          const p = Array.from({ length: n }, (_, i) => i);
          for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
          let f = 0; for (let i = 0; i < n; i++) if (p[i] === i) f++;
          counts[f]++; tot += f;
        }
        how = `模擬 ${trials} 次隨機排列：平均固定點 ${dec(tot / trials, 3)}`;
      }
      const shown = counts.slice(0, Math.min(n + 1, 9));
      const bars = distBars(shown, trials, 300, `X = k 的${n <= 8 ? "排列數" : "次數"}（k = 0～${shown.length - 1}）：P(X = 0) = ${dec(counts[0] / trials, 3)}${n >= 4 ? "，接近 1/e ≈ 0.368" : ""}`);
      r.push({ nodes: boxes(n, -1).concat(bars.nodes), labels: head(how).concat(bars.labels),
        caption: `${n <= 8 ? "窮舉" : "模擬"}對照：${how}，和指示變數算的 1 一致。分布本身很複雜（要用錯排數），期望值卻一行算完。`, line: n <= 8 ? ln("sum += fixedPointTotal") : null });
      return r.frames;
    }

    function runBday(k, d) {
      const ln = lnOf(CODE_BDAY);
      const r = new Recorder();
      const perRow = 15, rows = Math.ceil(k / perRow);
      const people = (j) => Array.from({ length: k }, (_, i) => {
        const row = Math.floor(i / perRow), col = i % perRow, inRow = Math.min(perRow, k - row * perRow);
        return { id: "p" + i, r: 15, x: 350 - (40 * (inRow - 1)) / 2 + 40 * col, y: 74 + 52 * row, label: String(i + 1),
          state: i + 1 === j ? "active" : i + 1 < j ? "found" : "default" };
      });
      const head = (t) => [{ id: "h", x: 350, y: 20, text: t, anchor: "middle", cls: "strong" }];
      let e = fr(0, 1);
      r.push({ nodes: people(0), labels: head(`${k} 個人、一年 ${d} 天：X = 生日相同的配對數`),
        caption: `對每一對 (i, j) 設 X<sub>ij</sub> = 1 若兩人同一天生日，P = 1/${d}。共 C(${k}, 2) = ${(k * (k - 1)) / 2} 對；依「第 j 人和前面的人配對」分批加。`, line: ln("Frac e = frac(0, 1)") });
      for (let j = 2; j <= k; j++) {
        e = fadd(e, fr(j - 1, d));
        r.push({ nodes: people(j), labels: head(`目前 Σ = ${ftxtd(e)}`),
          caption: `第 ${j} 人和前面 ${j - 1} 人各形成一對，每對同天機率 1/${d}，這一批加 <b>${ftxt(fr(j - 1, d))}</b>，累計 ${ftxtd(e)}。`, line: ln("e = fadd(e, frac(j - 1, d))") });
      }
      const pAll = (() => { let q = 1; for (let i = 0; i < k; i++) q *= (d - i) / d; return 1 - q; })();
      const yInfo = 74 + 52 * rows + 10;
      r.push({ nodes: people(k + 1), labels: head(`E[X] = C(${k}, 2)/${d} = ${ftxtd(e)}`).concat([
        { id: "pa", x: 350, y: yInfo + 20, text: `對照：P(至少一對同天) = 1 − Π(${d} − i)/${d} ≈ ${dec(pAll, 4)}`, anchor: "middle" }]),
        caption: `E[X] = C(${k}, 2) / ${d} = <b>${ftxtd(e)}</b>。期望配對數和「至少一對」的機率 ${dec(pAll, 4)} 是兩回事：後者要用補集連乘，前者只要加。`, line: ln("return 1.0 - allDiff;") });
      // 窮舉或模擬
      let how, tot = 0, trials = 0;
      if (Math.pow(d, k) <= 200000) {
        const day = new Array(k).fill(0);
        (function rec(pos) {
          if (pos === k) { for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) if (day[i] === day[j]) tot++; trials++; return; }
          for (let v = 0; v < d; v++) { day[pos] = v; rec(pos + 1); }
        })(0);
        how = `窮舉 ${d}^${k} = ${trials} 種生日組合：配對共 ${tot} 對，平均 ${ftxtd(fr(tot, trials))}`;
      } else {
        const rand = rng(k * 131 + d);
        trials = 20000;
        const day = new Array(k);
        for (let t = 0; t < trials; t++) {
          for (let i = 0; i < k; i++) day[i] = Math.floor(rand() * d);
          for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) if (day[i] === day[j]) tot++;
        }
        how = `模擬 ${trials} 次：平均配對數 ${dec(tot / trials, 3)}（d^k 太大，改用模擬）`;
      }
      r.push({ nodes: people(k + 1), labels: head(how).concat([
        { id: "pa", x: 350, y: yInfo + 20, text: `指示變數算出 E[X] = ${ftxtd(e)}`, anchor: "middle", cls: "strong" }]),
        caption: `對照：${how}，和指示變數的結果一致${Math.pow(d, k) <= 200000 ? "（分數完全相同）" : "（模擬有誤差）"}。`, line: Math.pow(d, k) <= 200000 ? ln("sum += pairCountTotal") : null });
      return r.frames;
    }

    const span = (t) => { const s = document.createElement("span"); s.textContent = t; player.toolbar.appendChild(s); return s; };
    const bFixed = ui.button(player, "固定點", () => setMode("fixed"), "primary");
    const bBday = ui.button(player, "生日配對", () => setMode("bday"), "ghost");
    const lN = span("人數 n");
    const inN = ui.input(player, { value: "4", width: 50 });
    const lD = span("天數 d");
    const inD = ui.input(player, { value: "365", width: 60 });
    function setMode(m, silent) {
      mode = m;
      bFixed.className = "vop " + (m === "fixed" ? "primary" : "ghost");
      bBday.className = "vop " + (m === "bday" ? "primary" : "ghost");
      lD.hidden = inD.hidden = m === "fixed";
      lN.textContent = m === "fixed" ? "人數 n" : "人數 k";
      player.setCode(m === "fixed" ? CODE_FIXED : CODE_BDAY);
      if (!silent) go();
    }
    function go() {
      if (mode === "fixed") {
        const n = ui.int(inN, { min: 1, max: 10 });
        if (n === null) { player.caption.innerHTML = `${iconHTML("alert")} 人數 n 請輸入 1～10 的整數（n ≤ 8 會窮舉 n! 個排列，9、10 改用模擬）。`; return; }
        player.resize(700, 360);
        player.load(runFixed(n));
      } else {
        const k = ui.int(inN, { min: 2, max: 30 }), d = ui.int(inD, { min: 2, max: 1000 });
        if (k === null || d === null) { player.caption.innerHTML = `${iconHTML("alert")} 人數 k 請輸入 2～30、天數 d 請輸入 2～1000 的整數。`; return; }
        player.resize(700, 74 + 52 * Math.ceil(k / 15) + 60); // 人數少時畫面不留大片空白
        player.load(runBday(k, d));
      }
    }
    ui.button(player, "計算", go);
    ui.button(player, "例：n = 6 固定點", () => { inN.value = "6"; setMode("fixed"); }, "ghost");
    ui.button(player, "例：23 人、365 天", () => { inN.value = "23"; inD.value = "365"; setMode("bday"); }, "ghost");
    ui.button(player, "例：4 人、10 天（窮舉）", () => { inN.value = "4"; inD.value = "10"; setMode("bday"); }, "ghost");
    setMode("fixed", true);
    const demo = runFixed(4);
    demo[0].caption = iconHTML("play") + " 按播放看示範：4 個人隨機拿帽子，期望有幾個人拿到自己的？";
    player.load(demo, { autoplay: false });
  });
})();
