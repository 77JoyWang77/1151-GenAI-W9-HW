/* =====================================================================
   Rod Cutting（切鋼條問題）主題的視覺化
   - rod-cutting-dp : bottom-up 逐格填 r[j]（列出所有候選 p[i] + r[j − i]），
                      依 s[] 重建切法並畫出切好的鋼條；
                      可切換 top-down memo，畫出遞迴呼叫樹（查表的呼叫標成青色）
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/rod-cutting.c 原封不動取出（.work/extract.py 產生）
  const CODE = {
    "bottomUpCutRod": [
      "int bottomUpCutRod(const int p[], int n, int r[], int s[]) {",
      "  r[0] = 0;",
      "  for (int j = 1; j <= n; j++) {               /* 長度由短到長 */",
      "    int q = NEG;",
      "    for (int i = 1; i <= j; i++)               /* 枚舉第一段長度 i */",
      "      if (p[i] + r[j - i] > q) {",
      "        q = p[i] + r[j - i];",
      "        s[j] = i;                              /* 記下最佳的第一段長度 */",
      "      }",
      "    r[j] = q;",
      "  }",
      "  return r[n];",
      "}"
    ],
    "printCutRod": [
      "void printCutRod(const int s[], int n) {",
      "  while (n > 0) {",
      "    printf(\"%d \", s[n]);",
      "    n -= s[n];",
      "  }",
      "  printf(\"\\n\");",
      "}"
    ],
    "memoAux": [
      "int memo[MAXN + 1];",
      "int memoAux(const int p[], int n) {",
      "  calls++;",
      "  if (memo[n] >= 0) return memo[n];            /* 算過了，直接查表 */",
      "  int q;",
      "  if (n == 0) q = 0;",
      "  else {",
      "    q = NEG;",
      "    for (int i = 1; i <= n; i++) {",
      "      int t = p[i] + memoAux(p, n - i);",
      "      if (t > q) q = t;",
      "    }",
      "  }",
      "  memo[n] = q;                                 /* 第一次算完就存起來 */",
      "  return q;",
      "}"
    ],
    "memoCutRod": [
      "int memoCutRod(const int p[], int n) {",
      "  for (int j = 0; j <= n; j++) memo[j] = -1;   /* -1 表示還沒算過 */",
      "  return memoAux(p, n);",
      "}"
    ]
  };

  const ln = (code, s) => code.findIndex((l) => l.includes(s)) + 1;
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const sup = (k) => String(k).split("").map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join(""); // SVG 文字不能用 <sup>

  // 標準解：r[]、s[]（平手保留較小的 i，和 C 程式的 > 一致）
  function solve(p) {
    const n = p.length - 1, r = [0], s = [0];
    for (let j = 1; j <= n; j++) {
      let q = -Infinity;
      for (let i = 1; i <= j; i++) if (p[i] + r[j - i] > q) { q = p[i] + r[j - i]; s[j] = i; }
      r[j] = q;
    }
    return { r, s };
  }
  function pieces(s, n) {
    const out = [];
    while (n > 0) { out.push(s[n]); n -= s[n]; }
    return out;
  }

  register("rod-cutting-dp", function (root) {
    const player = new Player(root, {
      title: "Rod Cutting 切鋼條填表",
      width: 740, height: 420, wide: true, code: [""],
      legend: [["active", "正在算的格子／呼叫"], ["compare", "最佳候選用到的格子"], ["found", "最大值／算完存表"], ["visited", "直接查表（不再遞迴）"], ["new", "切下來的一段"]],
    });

    let mode = "bottom";
    let p = [0], n = 0;
    let G = 62, X0 = 150;           // bottom-up 和 memo 用不同的欄寬（runBottom / runMemo 開頭設定）
    const cx = (k) => X0 + k * G;

    // ---------------------------------------------------------------
    // Bottom-up 填 r[]、s[]，再依 s[] 重建
    // ---------------------------------------------------------------
    const CB = () => CODE.bottomUpCutRod.concat([""], CODE.printCutRod);
    const YP = 54, YR = 104, YS = 154, YT = 198, YC = 236, YROD = 316;

    function frameB(caption, line, s, opt = {}) {
      const st = opt.st || {}, nodes = [], labels = [];
      labels.push({ id: "hi", x: X0 - 40, y: 22, text: "i / j", cls: "title", anchor: "end" });
      for (let k = 0; k <= n; k++) labels.push({ id: "c" + k, x: cx(k), y: 22, text: String(k), cls: opt.hj === k ? "warn" : "title" });
      labels.push({ id: "lp", x: X0 - 40, y: YP, text: "價格 p[i]", cls: "strong", anchor: "end" });
      labels.push({ id: "lr", x: X0 - 40, y: YR, text: "收益 r[j]", cls: "strong", anchor: "end" });
      labels.push({ id: "ls", x: X0 - 40, y: YS, text: "第一段 s[j]", cls: "strong", anchor: "end" });
      for (let i = 1; i <= n; i++) nodes.push({ id: "p" + i, label: String(p[i]), shape: "box", x: cx(i), y: YP, w: 46, h: 30, state: st["p" + i] || "muted" });
      for (let j = 0; j <= n; j++) {
        const v = s.r[j];
        nodes.push({ id: "r" + j, label: v == null ? "" : String(v), shape: "box", x: cx(j), y: YR, w: 46, h: 30, state: st["r" + j] || (v == null ? "ghost" : "default") });
      }
      for (let j = 1; j <= n; j++) {
        const v = s.s[j];
        nodes.push({ id: "s" + j, label: v == null ? "" : String(v), shape: "box", x: cx(j), y: YS, w: 46, h: 30, state: st["s" + j] || (v == null ? "ghost" : "default") });
      }
      if (opt.cand) {
        const { j, vals, best } = opt.cand;
        labels.push({ id: "ct", x: X0 - 40, y: YT, text: `j = ${j} 的候選 p[i] + r[${j} − i]，依第一段長度 i 排在第 i 欄`, cls: "strong", anchor: "start" });
        labels.push({ id: "lc", x: X0 - 40, y: YC, text: "候選", cls: "strong", anchor: "end" });
        vals.forEach((c, k) => {
          const i = k + 1;
          nodes.push({ id: "q" + i, label: String(c.v), shape: "box", x: cx(i), y: YC, w: 46, h: 30, state: i === best ? "found" : c.v === vals[best - 1].v ? "active" : "default", sub: `${c.a}+${c.b}` });
        });
      }
      if (opt.rod) {
        labels.push({ id: "lrod", x: X0 - 40, y: YROD, text: "鋼條", cls: "strong", anchor: "end" });
        let u = 1;
        opt.rod.forEach((seg, k) => {
          const a = u, b = u + seg.len - 1;
          nodes.push({ id: seg.id, label: seg.label, shape: "box", x: (cx(a) + cx(b)) / 2, y: YROD, w: seg.len * G - 6, h: 34, state: seg.state, sub: seg.sub || "" });
          u = b + 1;
          void k;
        });
      }
      (opt.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 16, y: 372 + k * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }

    function runBottom() {
      const C = CB();
      G = 62; X0 = 150;
      player.setCode(C);
      player.resize(Math.max(600, cx(n) + 56), 420);
      const L = {
        init: ln(C, "r[0] = 0;"),
        loopJ: ln(C, "for (int j = 1; j <= n; j++)"),
        loopI: ln(C, "for (int i = 1; i <= j; i++)"),
        cmp: ln(C, "if (p[i] + r[j - i] > q)"),
        set: [ln(C, "q = p[i] + r[j - i];"), ln(C, "s[j] = i;")],
        store: ln(C, "r[j] = q;"),
        ret: ln(C, "return r[n];"),
        pw: ln(C, "while (n > 0)"),
        pp: [ln(C, "printf(\"%d \", s[n]);"), ln(C, "n -= s[n];")],
      };
      const s = { r: Array(n + 1).fill(null), s: Array(n + 1).fill(null) };
      const r = new Recorder();
      s.r[0] = 0;
      const whole = [{ id: "rod0", len: n, label: `長度 ${n}`, state: "muted" }];
      r.push(frameB(`第一段的長度 i 可以是 1～j，切下來賣 p[i]，剩下 j − i 用最好的方式賣（r[j − i]）。先設 base case <b>r[0] = 0</b>（長度 0 沒得賣），接著 j 由 1 到 ${n} <b>由短到長</b>填，算 r[j] 時用到的 r[j − i] 都已經算好了。`,
        L.init, s, { st: { r0: "found" }, rod: whole, info: [[`n = ${n}，共 ${n} 格要填，每格看 j 個候選`, "strong"]] }));
      for (let j = 1; j <= n; j++) {
        const vals = [];
        let best = 0, q = -Infinity;
        for (let i = 1; i <= j; i++) {
          const v = p[i] + s.r[j - i];
          vals.push({ v, a: p[i], b: s.r[j - i] });
          if (v > q) { q = v; best = i; }
        }
        s.r[j] = q; s.s[j] = best;
        const ties = vals.map((c, k) => (c.v === q ? k + 1 : 0)).filter(Boolean);
        const list = vals.map((c, k) => `${c.a}+${c.b}=${c.v}`).join("、");
        const tieTxt = ties.length > 1 ? `（i = ${ties.join("、")} 都是 ${q}，程式用 &gt;，平手保留最先出現的 i = ${best}，橘色是其他同分的候選）` : "";
        r.push(frameB(`r[${j}]：第一段 i = 1～${j} 的候選 p[i] + r[${j} − i] 依序是 ${list}。最大是 <b>${q}</b>，第一段切 <b>${best}</b>${tieTxt}，所以 r[${j}] = ${q}、s[${j}] = ${best}。綠色候選用到的 p[${best}] 和 r[${j - best}] 標成藍色。`,
          [L.loopI, L.cmp].concat(L.set, [L.store]), s,
          { hj: j, cand: { j, vals, best }, st: { ["p" + best]: "compare", ["r" + (j - best)]: "compare", ["r" + j]: "active", ["s" + j]: "active" }, rod: whole,
            info: [[`r[${j}] = max(${vals.map((c) => c.v).join(", ")}) = ${q}`, "strong"], [`這一格比較了 ${j} 個候選；到目前為止共 ${(j * (j + 1)) / 2} 次`, ""]] }));
      }
      r.push(frameB(`表格填完：r[${n}] = <b>${s.r[n]}</b> 就是長度 ${n} 的最大收益。總共比較了 1 + 2 + … + ${n} = ${(n * (n + 1)) / 2} 次，Θ(n²)。r[] 只告訴我們「最多賣多少」，要知道怎麼切，接著用 s[] 重建。`,
        L.ret, s, { st: { ["r" + n]: "found" }, rod: whole, info: [[`最大收益 r[${n}] = ${s.r[n]}`, "ok"]] }));
      // 重建
      let len = n, done = [];
      const pcs = [];
      while (len > 0) {
        const f = s.s[len];
        pcs.push(f);
        const rod = done.map((d) => Object.assign({}, d, { state: "found" }));
        rod.push({ id: "pc" + pcs.length, len: f, label: `${f}`, state: "new", sub: `p[${f}] = ${p[f]}` });
        if (len - f > 0) rod.push({ id: "rod0", len: len - f, label: `剩 ${len - f}`, state: "muted" });
        const st = { ["s" + len]: "active", ["p" + f]: "compare" };
        r.push(frameB(len - f > 0
          ? `目前剩長度 ${len}：查 s[${len}] = ${f}，代表最佳切法的<b>第一段是 ${f}</b>（賣 p[${f}] = ${p[f]}）。切下它，剩下長度 ${len} − ${f} = ${len - f}，它的最佳切法就是 r[${len - f}] 的切法，再查 s[${len - f}]。`
          : `目前剩長度 ${len}：s[${len}] = ${f} = ${len}，代表這一段<b>整根賣</b>（p[${f}] = ${p[f]}），不再切，長度歸零。`,
          L.pp, s, { st, rod, hj: len, info: [[`切法：${pcs.join(" + ")}`, "strong"]] }));
        done.push({ id: "pc" + pcs.length, len: f, label: `${f}`, sub: `p[${f}] = ${p[f]}` });
        len -= f;
      }
      const total = sum(pcs.map((k) => p[k]));
      r.push(frameB(`重建完成：${pcs.length > 1 ? `切成 <b>${pcs.join(" + ")}</b>，收益 ${pcs.map((k) => p[k]).join(" + ")} = ${total}` : `<b>整根不切</b>，收益 ${total}`}，和 r[${n}] = ${s.r[n]} 一致。每段只要查一次 s[]，重建是 O(n)。按「做法」可以切換成 top-down memo，看同一張表怎麼用遞迴填出來。`,
        L.pw, s, { rod: done.map((d) => Object.assign({}, d, { state: "found" })), info: [[`切法 ${pcs.join(" + ")}，收益 ${total}`, "ok"], [`對照：純遞迴要呼叫 2${sup(n)} = ${Math.pow(2, n)} 次，bottom-up 只比較 ${(n * (n + 1)) / 2} 次`, ""]] }));
      return r.frames;
    }

    // ---------------------------------------------------------------
    // Top-down memo：遞迴呼叫樹
    //   第 j 欄：memo[j]、呼叫 r(j)、以及 r(j) 底下「直接查表」的呼叫
    //   r(j) 的第一個呼叫 r(j − 1) 往左畫；其他呼叫 r(j − 2)…r(0) 往下掛
    // ---------------------------------------------------------------
    const CM = () => CODE.memoAux.concat([""], CODE.memoCutRod);
    const YM = 54, Y1 = 112, DY = 34;
    function frameM(caption, line, s, opt = {}) {
      const nodes = [], edges = [], labels = [];
      labels.push({ id: "hj", x: X0 - 40, y: 22, text: "j", cls: "title", anchor: "end" });
      for (let k = 0; k <= n; k++) labels.push({ id: "c" + k, x: cx(k), y: 22, text: String(k), cls: opt.hj === k ? "warn" : "title" });
      labels.push({ id: "lm", x: X0 - 40, y: YM, text: "memo[j]", cls: "strong", anchor: "end" });
      labels.push({ id: "lt", x: X0 - 40, y: Y1, text: "呼叫樹", cls: "strong", anchor: "end" });
      for (let j = 0; j <= n; j++) {
        const v = s.memo[j];
        nodes.push({ id: "m" + j, label: String(v), shape: "box", x: cx(j), y: YM, w: 46, h: 30, state: (opt.st && opt.st["m" + j]) || (v < 0 ? "muted" : "default") });
      }
      for (let j = n; j >= 0; j--) {
        if (!s.call[j]) continue;
        nodes.push({ id: "t" + j, label: `r(${j})`, shape: "box", x: cx(j), y: Y1, w: 48, h: 28, state: s.call[j] });
        if (j < n && s.call[j + 1]) edges.push({ from: "t" + (j + 1), to: "t" + j, directed: true, state: "default" });
        const lk = s.look[j] || 0; // r(j) 已經做了幾個查表呼叫（r(j−2)、r(j−3)…）
        for (let m = 1; m <= lk; m++) {
          const y = Y1 + m * DY, v = j - 1 - m;
          nodes.push({ id: `d${j}_${m}`, label: "", shape: "circle", r: 2, x: cx(j), y, state: "muted" });
          edges.push({ from: m === 1 ? "t" + j : `d${j}_${m - 1}`, to: `d${j}_${m}`, state: "muted" });
          nodes.push({ id: `k${j}_${m}`, label: `r(${v})`, shape: "box", x: cx(j) + 34, y, w: 38, h: 24, state: "visited" });
          edges.push({ from: `d${j}_${m}`, to: `k${j}_${m}`, state: "visited" });
        }
      }
      const yInfo = Y1 + Math.max(1, n - 1) * DY + 44;
      (opt.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 16, y: yInfo + k * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels, caption, line };
    }

    function runMemo() {
      const C = CM();
      G = 72; X0 = 110;
      player.setCode(C);
      player.resize(Math.max(600, cx(n) + 70), Y1 + Math.max(1, n - 1) * DY + 44 + 48);
      const L = {
        init: ln(C, "memo[j] = -1;"),
        call: ln(C, "return memoAux(p, n);"),
        enter: ln(C, "calls++;"),
        hit: ln(C, "if (memo[n] >= 0) return memo[n];"),
        base: ln(C, "if (n == 0) q = 0;"),
        loop: ln(C, "for (int i = 1; i <= n; i++) {"),
        rec: ln(C, "int t = p[i] + memoAux(p, n - i);"),
        save: ln(C, "memo[n] = q;"),
      };
      const s = { memo: Array(n + 1).fill(-1), call: {}, look: {} };
      const r = new Recorder();
      let calls = 0;
      const naive = Math.pow(2, n), total = (n * (n + 1)) / 2 + 1;
      const cnt = () => [`memo 版目前呼叫 ${calls} 次（最後會是 n(n+1)/2 + 1 = ${total} 次）`, "strong"];
      const cmp = [`對照：純遞迴不存表，呼叫 2${sup(n)} = ${naive} 次`, ""];
      r.push(frameM(`top-down 保留遞迴的寫法，但多一個表 memo[]：先全部設成 −1 代表「還沒算過」，再呼叫 r(${n})。`, L.init, s, { info: [cnt(), cmp] }));
      // 一路往下：r(n) → r(n−1) → … → r(0)
      for (let j = n; j >= 0; j--) {
        calls++;
        if (j < n) s.call[j + 1] = "active";
        s.call[j] = "compare";
        if (j > 0) {
          r.push(frameM(`呼叫 r(${j})：memo[${j}] = −1，還沒算過，要真的算。進入迴圈 i = 1，第一個候選要 r(${j} − 1)，所以<b>遞迴呼叫 r(${j - 1})</b>，r(${j}) 先停在這裡等（橘色）。`,
            [L.hit, L.loop, L.rec], s, { hj: j, st: { ["m" + j]: "active" }, info: [cnt(), cmp] }));
        } else {
          s.memo[0] = 0; s.call[0] = "found";
          r.push(frameM(`呼叫 r(0)：base case，長度 0 收益 0，存 memo[0] = 0 後回傳。到這裡一路只往下走了 ${n + 1} 層，每個長度第一次被呼叫，都要真的算。`,
            [L.base, L.save], s, { hj: 0, st: { m0: "found" }, info: [cnt(), cmp] }));
        }
      }
      // 一路往回：r(1)、r(2)、…、r(n) 依序算完
      for (let j = 1; j <= n; j++) {
        const vals = [];
        for (let i = 1; i <= j; i++) vals.push(p[i] + s.memo[j - i]);
        const q = Math.max(...vals);
        calls += j - 1;
        s.look[j] = j - 1;
        s.memo[j] = q; s.call[j] = "found";
        if (j < n) s.call[j + 1] = "compare";
        const lookTxt = j >= 2
          ? `i = 2～${j} 要呼叫 r(${j - 2})${j > 2 ? "…r(0)" : ""}，它們的 memo 都已經有值，<b>直接查表回傳</b>（青色，不再往下遞迴）。`
          : "r(1) 只有 i = 1 這個候選。";
        r.push(frameM(`回到 r(${j})：i = 1 得 p[1] + r(${j - 1}) = ${p[1]} + ${s.memo[j - 1]} = ${vals[0]}。${lookTxt}候選 ${vals.join("、")}，最大 <b>${q}</b>，存 memo[${j}] = ${q}。${j < n ? `接著回到 r(${j + 1})。` : ""}`,
          j >= 2 ? [L.hit, L.rec, L.save] : [L.rec, L.save], s, { hj: j, st: { ["m" + j]: "found" }, info: [cnt(), cmp] }));
      }
      const look = total - (n + 1);
      r.push(frameM(`完成：r(${n}) = memo[${n}] = <b>${s.memo[n]}</b>。memo 版共呼叫 ${total} 次：${n + 1} 次真的計算（每個長度一次，綠色）、${look} 次直接查表（青色）；純遞迴則要 2<sup>${n}</sup> = ${naive} 次。兩種 DP（top-down、bottom-up）都是 Θ(n²)。`,
        L.call, s, { info: [[`memo：${total} 次呼叫（${n + 1} 次計算 + ${look} 次查表）`, "ok"], [`純遞迴：2${sup(n)} = ${naive} 次呼叫，是 memo 的 ${(naive / total).toFixed(1)} 倍`, "warn"]] }));
      return r.frames;
    }

    // ---------------------------------------------------------------
    // 控制列
    // ---------------------------------------------------------------
    const MODE_NAME = { bottom: "做法：bottom-up 填表", memo: "做法：top-down memo" };
    const inP = ui.input(player, { placeholder: "價格 p[1..n]，如 2 6 12 15", value: "2 6 12 15 19 22 26 29", width: 210 });
    const parse = (str) => str.trim().split(/[\s,，]+/).filter(Boolean).map((x) => (/^\d+$/.test(x) ? Number(x) : NaN));
    const bad = (msg) => {
      inP.classList.add("is-error");
      setTimeout(() => inP.classList.remove("is-error"), 700);
      player.resize(600, 120);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = (autoplay = true) => {
      const ps = parse(inP.value);
      if (!ps.length || ps.length > 10) return bad("請輸入 1～10 個價格 p[1], p[2], …（用空白或逗號隔開），個數就是鋼條長度 n。");
      if (ps.some((x) => !(x >= 0 && x <= 99))) return bad("每個價格要是 0～99 的整數。");
      p = [0].concat(ps); n = ps.length;
      inP.value = ps.join(" ");
      player.load(mode === "bottom" ? runBottom() : runMemo(), { autoplay });
    };
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, MODE_NAME[mode], () => {
      mode = mode === "bottom" ? "memo" : "bottom";
      modeBtn.textContent = MODE_NAME[mode];
      go();
    }, "ghost");
    const PRESETS = {
      "預設例子": "2 6 12 15 19 22 26 29",
      "貪婪反例": "1 6 10 11",
      "整根賣最好": "1 3 6 10 15",
      "n = 10": "2 5 8 11 14 17 21 22 26 28",
    };
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inP.value = PRESETS[k]; go(); }, "ghost"));
    inP.addEventListener("keydown", (e) => e.key === "Enter" && go());

    go(false);
    player.frames[0].caption = iconHTML("play") + " 按播放看示範：長度 8 的鋼條，價格 p[1..8] = 2, 6, 12, 15, 19, 22, 26, 29。每一格 r[j] 列出 j 個候選 p[i] + r[j − i] 取最大，最後依 s[] 切成 3 + 5，收益 31。按「做法」切換成 top-down memo，看遞迴呼叫樹裡哪些呼叫是直接查表。";
    player.show(0, true);
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const PEX = [0, 2, 6, 12, 15, 19, 22, 26, 29];
  const box = (id, label, x, y, w, st, h, sub) => ({ id, label, shape: "box", x, y, w, h: h || 30, state: st || "default", sub });
  // 一根鋼條：segs = 每段長度
  function rod(prefix, x0, y, U, segs, st, nodes, withPrice) {
    let x = x0;
    segs.forEach((len, k) => {
      nodes.push(box(`${prefix}${k}`, String(len), x + (len * U) / 2, y, len * U - 4, st, 26, withPrice ? `$${PEX[len]}` : ""));
      x += len * U;
    });
  }

  // 圖 1：長度 4 的 8 種切法
  figure("rod-cutting-ways", () => {
    const nodes = [], labels = [];
    const ways = [[4], [1, 3], [3, 1], [2, 2], [1, 1, 2], [1, 2, 1], [2, 1, 1], [1, 1, 1, 1]];
    const U = 40;
    ways.forEach((w, k) => {
      const col = k % 2, row = Math.floor(k / 2);
      const x0 = 24 + col * 340, y = 36 + row * 64;
      const val = sum(w.map((l) => PEX[l]));
      rod(`w${k}_`, x0, y, U, w, val === 15 ? "found" : "default", nodes, false);
      labels.push({ id: "v" + k, x: x0 + 4 * U + 12, y, text: w.length > 1 ? `${w.map((l) => PEX[l]).join("+")} = ${val}` : `整根 ${val}`, cls: val === 15 ? "ok" : "strong", anchor: "start" });
    });
    labels.push({ id: "n", x: 345, y: 290, text: "p[1..4] = 2, 6, 12, 15；格子裡的數字是每段的長度", anchor: "middle" });
    return { width: 690, height: 308, nodes, edges: [], labels };
  });

  // 圖 2：n = 4 的純遞迴呼叫樹（16 個呼叫）
  figure("rod-cutting-recursion-tree", () => {
    const nodes = [], edges = [], labels = [];
    let leaf = 0, id = 0;
    const cnt = {};
    // 子樹：值 v 的呼叫，回傳節點 id 與 x
    function build(v, depth) {
      const my = "n" + id++;
      cnt[v] = (cnt[v] || 0) + 1;
      const kids = [];
      for (let i = 1; i <= v; i++) kids.push(build(v - i, depth + 1));
      let x;
      if (!kids.length) x = 40 + leaf++ * 66;
      else x = (kids[0].x + kids[kids.length - 1].x) / 2;
      const st = v === 0 ? "muted" : v === 2 ? "active" : v === 1 ? "compare" : "default";
      nodes.push({ id: my, label: String(v), shape: "circle", r: 17, x, y: 34 + depth * 62, state: st });
      kids.forEach((k) => edges.push({ from: my, to: k.id, directed: false }));
      return { id: my, x };
    }
    build(4, 0);
    labels.push({ id: "c", x: 690, y: 34, text: "呼叫次數", cls: "title", anchor: "end" });
    [4, 3, 2, 1, 0].forEach((v, k) => labels.push({ id: "k" + v, x: 690, y: 62 + k * 26, text: `r(${v})：${cnt[v]} 次`, cls: "strong", anchor: "end" }));
    labels.push({ id: "t", x: 690, y: 62 + 5 * 26 + 6, text: `合計 ${id} 次 = 2⁴`, cls: "ok", anchor: "end" });
    return { width: 700, height: 318, nodes, edges, labels };
  });

  // 圖 3：n = 4 的子問題圖（5 個點、10 條邊）
  figure("rod-cutting-subproblem-graph", () => {
    const nodes = [], edges = [], labels = [];
    const pos = {};
    const N = 4;
    for (let v = N; v >= 0; v--) {
      const k = N - v, ang = Math.PI * (1 - k / N);
      pos[v] = { x: 345 + 250 * Math.cos(ang), y: 230 - 170 * Math.sin(ang) };
      nodes.push({ id: "v" + v, label: String(v), shape: "circle", r: 22, x: pos[v].x, y: pos[v].y, state: v === N ? "active" : v === 0 ? "found" : "default" });
    }
    for (let v = N; v >= 1; v--)
      for (let u = v - 1; u >= 0; u--) edges.push({ from: "v" + v, to: "v" + u, directed: true, state: v === 4 && u === 0 ? "found" : "default" });
    labels.push({ id: "a", x: pos[4].x, y: pos[4].y + 40, text: "原問題 r(4)", cls: "strong" });
    labels.push({ id: "b", x: pos[0].x, y: pos[0].y + 40, text: "base case r(0)", cls: "strong" });
    labels.push({ id: "c", x: 345, y: 262, text: "邊 j → j − i 代表「第一段切 i」，邊權 p[i]", anchor: "middle" });
    labels.push({ id: "d", x: 345, y: 286, text: "5 個子問題、4 + 3 + 2 + 1 = 10 條邊", cls: "strong", anchor: "middle" });
    return { width: 690, height: 300, nodes, edges, labels };
  });

  // 圖 4：貪婪 vs 最佳（n = 8）
  figure("rod-cutting-greedy", () => {
    const nodes = [], labels = [];
    const U = 52, x0 = 170;
    labels.push({ id: "h", x: 345, y: 22, text: "單位長度價格 p[i]/i：2、3、4、3.75、3.8、3.67、3.71、3.63（長度 3 最高）", cls: "strong" });
    labels.push({ id: "l1", x: x0 - 16, y: 76, text: "貪婪 3 + 3 + 2", cls: "strong", anchor: "end" });
    rod("g", x0, 76, U, [3, 3, 2], "active", nodes, true);
    labels.push({ id: "r1", x: x0 + 8 * U + 12, y: 76, text: "= 30", cls: "warn", anchor: "start" });
    labels.push({ id: "l2", x: x0 - 16, y: 150, text: "最佳 3 + 5", cls: "strong", anchor: "end" });
    rod("o", x0, 150, U, [3, 5], "found", nodes, true);
    labels.push({ id: "r2", x: x0 + 8 * U + 12, y: 150, text: "= 31", cls: "ok", anchor: "start" });
    labels.push({ id: "n", x: 345, y: 206, text: "貪婪先拿兩段最划算的 3，剩下的 2 只能賣 6（單價 3）", anchor: "middle" });
    return { width: 690, height: 224, nodes, edges: [], labels };
  });
})();
