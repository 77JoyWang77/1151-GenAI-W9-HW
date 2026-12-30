/* =====================================================================
   Complexity Analysis（複雜度分析）主題的視覺化
   - complexity-loop-count : 選一種迴圈（雙重、j ≤ i、i *= 2、巢狀對數、三重），輸入 n，
                             一輪一輪執行，長條畫出每一行累計執行次數，最後和閉合式比對
   - complexity-seq-search : 循序搜尋的比較次數；最好、最差（找不到）與平均情況
   - 靜態圖：complexity-analysis-space、complexity-analysis-triangle、complexity-analysis-growth
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build.py 從 code/data-structures/complexity-analysis.c 抽出 */
  const SRC = {
    "doubleLoop": [
      "long long doubleLoop(int n) {",
      "  long long x = 0;",
      "  for (int i = 1; i <= n; i++)",
      "    for (int j = 1; j <= n; j++)",
      "      x = x + 1;",
      "  return x;                          /* n * n */",
      "}"
    ],
    "triangleLoop": [
      "long long triangleLoop(int n) {",
      "  long long x = 0;",
      "  for (int i = 1; i <= n; i++)",
      "    for (int j = 1; j <= i; j++)",
      "      x = x + 1;",
      "  return x;                          /* 1 + 2 + ... + n = n(n+1)/2 */",
      "}"
    ],
    "doublingLoop": [
      "long long doublingLoop(int n) {",
      "  long long x = 0;",
      "  for (int i = 1; i <= n; i *= 2)",
      "    x = x + 1;",
      "  return x;                          /* floor(lg n) + 1 */",
      "}"
    ],
    "nestedLogLoop": [
      "long long nestedLogLoop(int n) {",
      "  long long x = 0;",
      "  for (int i = 1; i <= n; i++)",
      "    for (int j = 1; j <= n; j *= 2)",
      "      x = x + 1;",
      "  return x;                          /* n * (floor(lg n) + 1) */",
      "}"
    ],
    "tripleLoop": [
      "long long tripleLoop(int n) {",
      "  long long x = 0;",
      "  for (int i = 1; i <= n; i++)",
      "    for (int j = 1; j <= i; j++)",
      "      for (int k = 1; k <= j; k++)",
      "        x = x + 1;",
      "  return x;                          /* n(n+1)(n+2)/6 */",
      "}"
    ],
    "seqSearch": [
      "int seqSearch(const int a[], int n, int x) {",
      "  for (int i = 0; i < n; i++)",
      "    if (a[i] == x) return i;         /* 比了 i + 1 次 */",
      "  return -1;                         /* 比了 n 次 */",
      "}"
    ]
  };
  /* CODE-END */

  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lg = (n) => { let k = 0; while (n > 1) { n = Math.floor(n / 2); k++; } return k; };
  const fmt = (v) => v.toLocaleString("en-US");

  /* ---------------- 迴圈的定義：每一行（row）的計數與閉合式 ---------------- */
  // rows：要計數的行；find 用來在程式碼中找行號；formula(n) 回傳 [公式文字, 值]
  const PRESETS = {
    double: {
      name: "雙重迴圈", fn: "doubleLoop", max: 10, def: 4,
      rows: [
        { key: "i", label: "i 判斷 i <= n", find: "for (int i = 1; i <= n; i++)", f: (n) => ["n + 1", n + 1] },
        { key: "j", label: "j 判斷 j <= n", find: "for (int j = 1; j <= n; j++)", f: (n) => ["n(n + 1)", n * (n + 1)] },
        { key: "x", label: "x = x + 1", find: "x = x + 1;", f: (n) => ["n²", n * n] },
      ],
      theta: "Θ(n²)",
    },
    triangle: {
      name: "j ≤ i 三角形", fn: "triangleLoop", max: 12, def: 5,
      rows: [
        { key: "i", label: "i 判斷 i <= n", find: "for (int i = 1; i <= n; i++)", f: (n) => ["n + 1", n + 1] },
        { key: "j", label: "j 判斷 j <= i", find: "for (int j = 1; j <= i; j++)", f: (n) => ["n(n + 3)/2", n * (n + 3) / 2] },
        { key: "x", label: "x = x + 1", find: "x = x + 1;", f: (n) => ["n(n + 1)/2", n * (n + 1) / 2] },
      ],
      theta: "Θ(n²)",
    },
    doubling: {
      name: "i *= 2", fn: "doublingLoop", max: 1000, def: 20,
      rows: [
        { key: "i", label: "i 判斷 i <= n", find: "for (int i = 1; i <= n; i *= 2)", f: (n) => ["⌊lg n⌋ + 2", lg(n) + 2] },
        { key: "x", label: "x = x + 1", find: "x = x + 1;", f: (n) => ["⌊lg n⌋ + 1", lg(n) + 1] },
      ],
      theta: "Θ(log n)",
    },
    nestedLog: {
      name: "巢狀對數", fn: "nestedLogLoop", max: 12, def: 6,
      rows: [
        { key: "i", label: "i 判斷 i <= n", find: "for (int i = 1; i <= n; i++)", f: (n) => ["n + 1", n + 1] },
        { key: "j", label: "j 判斷 j <= n", find: "for (int j = 1; j <= n; j *= 2)", f: (n) => ["n(⌊lg n⌋ + 2)", n * (lg(n) + 2)] },
        { key: "x", label: "x = x + 1", find: "x = x + 1;", f: (n) => ["n(⌊lg n⌋ + 1)", n * (lg(n) + 1)] },
      ],
      theta: "Θ(n log n)",
    },
    triple: {
      name: "三重迴圈", fn: "tripleLoop", max: 10, def: 4,
      rows: [
        { key: "i", label: "i 判斷 i <= n", find: "for (int i = 1; i <= n; i++)", f: (n) => ["n + 1", n + 1] },
        { key: "j", label: "j 判斷 j <= i", find: "for (int j = 1; j <= i; j++)", f: (n) => ["n(n + 3)/2", n * (n + 3) / 2] },
        { key: "k", label: "k 判斷 k <= j", find: "for (int k = 1; k <= j; k++)", f: (n) => ["n(n + 1)(n + 5)/6", n * (n + 1) * (n + 5) / 6] },
        { key: "x", label: "x = x + 1", find: "x = x + 1;", f: (n) => ["n(n + 1)(n + 2)/6", n * (n + 1) * (n + 2) / 6] },
      ],
      theta: "Θ(n³)",
    },
  };
  const ORDER = ["double", "triangle", "doubling", "nestedLog", "triple"];

  // 依迴圈實際執行，產生「事件」：每個事件是一段要合成一個 frame 的計數變化
  function simulate(kind, n) {
    const c = {};
    PRESETS[kind].rows.forEach((r) => (c[r.key] = 0));
    const ev = [];
    const snap = (o) => ev.push(Object.assign({ counts: Object.assign({}, c) }, o));
    if (kind === "doubling") {
      let k = 0;
      for (let i = 1; ; i *= 2) {
        c.i++;
        if (!(i <= n)) { snap({ type: "exit", i, rows: ["i"], vars: `i = ${i}` }); break; }
        c.x++; k++;
        snap({ type: "iter", i, rows: ["i", "x"], vars: `i = ${i}`, k });
      }
      return ev;
    }
    for (let i = 1; ; i++) {
      const before = Object.assign({}, c);
      c.i++;
      if (!(i <= n)) { snap({ type: "exit", i, rows: ["i"], vars: `i = ${i}` }); break; }
      let inner = 0, lastJ = 0;
      if (kind === "double" || kind === "triangle") {
        const lim = kind === "double" ? n : i;
        let j = 1;
        for (; ; j++) { c.j++; if (!(j <= lim)) break; c.x++; inner++; }
        lastJ = j;
      } else if (kind === "nestedLog") {
        let j = 1;
        for (; ; j *= 2) { c.j++; if (!(j <= n)) break; c.x++; inner++; }
        lastJ = j;
      } else {
        let j = 1;
        for (; ; j++) {
          c.j++;
          if (!(j <= i)) break;
          for (let k = 1; ; k++) { c.k++; if (!(k <= j)) break; c.x++; inner++; }
        }
        lastJ = j;
      }
      const delta = {};
      Object.keys(c).forEach((key) => (delta[key] = c[key] - before[key]));
      snap({ type: "iter", i, rows: Object.keys(c), delta, inner, lastJ, vars: `i = ${i}　j 停在 ${lastJ}` });
    }
    return ev;
  }

  register("complexity-loop-count", function (root) {
    let kind = "triangle";
    const W = 720;
    const X0 = 150, BAR = 200, ROWH = 52, TOP = 70;
    const player = new Player(root, {
      title: "Loop Counting 迴圈執行次數",
      width: W, height: 300, wide: true,
      code: SRC[PRESETS[kind].fn],
      legend: [["active", "這一步增加的行"], ["default", "累計次數"], ["found", "與公式相符"]],
    });

    function build(n) {
      const P = PRESETS[kind];
      const CODE = SRC[P.fn];
      const ln = lnOf(CODE);
      player.setCode(CODE);
      const H = TOP + P.rows.length * ROWH + 30;
      player.resize(W, H);
      const ev = simulate(kind, n);
      const finalCounts = ev[ev.length - 1].counts;
      const maxC = Math.max(1, ...Object.values(finalCounts));
      const rowY = (k) => TOP + k * ROWH + ROWH / 2;

      function frame(counts, hot, caption, line, opt) {
        opt = opt || {};
        const nodes = [], labels = [];
        labels.push({ id: "title", x: 20, y: 22, text: `${P.fn}(n = ${n})`, cls: "title", anchor: "start" });
        labels.push({ id: "vars", x: W - 20, y: 22, text: opt.vars || "x = 0", cls: "strong", anchor: "end" });
        labels.push({ id: "hdr", x: X0, y: 50, text: "累計執行次數", anchor: "start" });
        P.rows.forEach((r, k) => {
          const y = rowY(k);
          const v = counts[r.key];
          const w = Math.max(14, (v / maxC) * BAR);
          labels.push({ id: "lab-" + r.key, x: 20, y, text: r.label, anchor: "start" });
          const st = opt.done ? "found" : hot.includes(r.key) ? "active" : v ? "default" : "ghost";
          nodes.push({ id: "bar-" + r.key, shape: "box", x: X0 + w / 2, y, w, h: 26, label: "", state: st });
          let txt = fmt(v);
          if (opt.done) {
            const [ft, fv] = r.f(n);
            txt = `${fmt(v)} ＝ ${ft}` + (fv === v ? "（相符）" : `（不符：公式得 ${fmt(fv)}）`);
          } else if (opt.delta && opt.delta[r.key]) txt += `（+${opt.delta[r.key]}）`;
          labels.push({ id: "cnt-" + r.key, x: X0 + w + 10, y, text: txt, anchor: "start" });
        });
        return { nodes, labels, caption, line };
      }

      const r = new Recorder();
      const zero = {};
      P.rows.forEach((row) => (zero[row.key] = 0));
      r.push(frame(zero, [], `x = 0，還沒有任何一行被執行。接下來看每一行各執行幾次（n = ${n}）。`, ln("long long x = 0;")));
      let x = 0;
      ev.forEach((e) => {
        x = e.counts.x;
        if (e.type === "exit") {
          r.push(frame(e.counts, ["i"], `i = ${e.i} &gt; n = ${n}：外層判斷<b>不成立</b>，離開迴圈。判斷行比本體多執行這最後一次。`, ln(P.rows[0].find), { vars: `${e.vars}　x = ${x}` }));
          return;
        }
        let cap;
        if (kind === "doubling") {
          cap = `i = ${e.i} ≤ ${n}：執行 x = x + 1（第 ${e.k} 次），然後 i *= 2 變成 ${e.i * 2}。i 每輪翻倍，很快就超過 n。`;
          r.push(frame(e.counts, e.rows, cap, [ln(P.rows[0].find), ln("x = x + 1;")], { vars: `${e.vars}　x = ${x}` }));
          return;
        }
        if (kind === "double") cap = `i = ${e.i}：內層 j 從 1 跑到 ${n}，判斷 ${n + 1} 次、x = x + 1 執行 ${e.inner} 次。內層次數<b>固定是 n</b>，和 i 無關。`;
        else if (kind === "triangle") cap = `i = ${e.i}：內層 j 只跑到 i，x = x + 1 執行 ${e.inner} 次（判斷 ${e.inner + 1} 次）。內層次數<b>跟著 i 變大</b>：1、2、3、…`;
        else if (kind === "nestedLog") cap = `i = ${e.i}：內層 j 走 1, 2, 4, …, 停在 ${e.lastJ} &gt; ${n}，x = x + 1 執行 ⌊lg ${n}⌋ + 1 = ${e.inner} 次，每個 i 都一樣。`;
        else cap = `i = ${e.i}：j 從 1 跑到 ${e.i}，每個 j 的 k 跑 j 次，x = x + 1 這輪共 1 + … + ${e.i} = ${e.inner} 次。`;
        const lines = P.rows.map((row) => ln(row.find));
        r.push(frame(e.counts, e.rows.filter((k) => e.delta[k]), cap, lines, { vars: `${e.vars}　x = ${x}`, delta: e.delta }));
      });
      const fx = P.rows[P.rows.length - 1].f(n);
      r.push(frame(finalCounts, [], `結束，回傳 x = ${fmt(x)}。每一行的實際次數都和閉合式相符；化成漸近式只留最高次項：x = x + 1 執行 ${fx[0]} 次 → <b>${P.theta}</b>。`, ln("return x;"), { done: true, vars: `x = ${fmt(x)}` }));
      return r.frames;
    }

    const nIn = ui.input(player, { placeholder: "n", value: String(PRESETS[kind].def), width: 60 });
    function run(autoplay) {
      const P = PRESETS[kind];
      const n = ui.int(nIn, { min: 1, max: P.max });
      if (n === null) {
        const fr = build(P.def);
        fr.forEach((f) => (f.caption = iconHTML("alert") + ` ${esc(P.name)}的 n 要是 1～${P.max} 的整數（範圍再大，一次操作的步數會太多）。請修改後再按「執行」。`));
        player.load(fr.slice(0, 1), { autoplay: false });
        return;
      }
      player.load(build(n), { autoplay });
    }
    ui.button(player, "執行", () => run(true));
    ORDER.forEach((k) => ui.button(player, PRESETS[k].name, () => {
      kind = k;
      nIn.value = String(PRESETS[k].def);
      run(true);
    }, "ghost"));

    const demo = build(PRESETS[kind].def);
    demo[0].caption = iconHTML("play") + " 按播放看示範：j ≤ i 的三角形迴圈，n = 5。也可以換別種迴圈或改 n。";
    player.load(demo, { autoplay: false });
  });

  /* ---------------- 循序搜尋：最好、最差、平均 ---------------- */
  register("complexity-seq-search", function (root) {
    const CODE = SRC.seqSearch;
    const ln = lnOf(CODE);
    const W = 540, H = 210, BW = 44, GAP = 6;
    const player = new Player(root, {
      title: "Sequential Search 循序搜尋的比較次數",
      width: W, height: H, code: CODE,
      legend: [["compare", "正在比較"], ["visited", "比過、不相等"], ["found", "找到"], ["new", "平均：這格的比較次數"]],
    });

    function layout(a) {
      const total = a.length * BW + (a.length - 1) * GAP;
      const x0 = (W - total) / 2 + BW / 2;
      return a.map((_, i) => x0 + i * (BW + GAP));
    }
    function frame(a, st, caption, line, opt) {
      opt = opt || {};
      const xs = layout(a);
      const nodes = a.map((v, i) => ({ id: "c" + i, shape: "box", x: xs[i], y: 100, w: BW, h: 40, label: String(v), state: st[i] || "default", sub: opt.subs ? opt.subs[i] || "" : "" }));
      const labels = a.map((_, i) => ({ id: "ix" + i, x: xs[i], y: 66, text: String(i) }));
      labels.push({ id: "head", x: 20, y: 24, text: opt.head || "", cls: "title", anchor: "start" });
      labels.push({ id: "cnt", x: W - 20, y: 24, text: opt.cnt || "", cls: "strong", anchor: "end" });
      if (opt.note) labels.push({ id: "note", x: W / 2, y: 190, text: opt.note, cls: "strong" });
      const pointers = opt.ptr != null ? [{ id: "pi", label: "i", target: "c" + opt.ptr, dir: "down" }] : [];
      return { nodes, labels, pointers, caption, line };
    }

    function search(a, x) {
      const r = new Recorder();
      const st = [];
      const head = `seqSearch(a, n = ${a.length}, x = ${x})`;
      r.push(frame(a, st, `從 a[0] 開始一格一格比，找到就提早 return。比較次數取決於 x 在哪裡。`, ln("for (int i = 0; i < n; i++)"), { head, cnt: "比較 0 次" }));
      for (let i = 0; i < a.length; i++) {
        st[i] = "compare";
        if (a[i] === x) {
          st[i] = "found";
          const kind = i === 0 ? "最好情況：第一格就找到" : i === a.length - 1 ? "成功的最差情況：最後一格才找到" : "";
          r.push(frame(a, st, `a[${i}] = ${a[i]} == ${x}，找到！比了 <b>${i + 1}</b> 次（x 在索引 i 就要比 i + 1 次）。${kind}`, ln("if (a[i] == x) return i;"), { head, cnt: `比較 ${i + 1} 次`, ptr: i }));
          return r.frames;
        }
        r.push(frame(a, st, `a[${i}] = ${a[i]} ≠ ${x}，第 ${i + 1} 次比較不相等，i 往右移。`, ln("if (a[i] == x) return i;"), { head, cnt: `比較 ${i + 1} 次`, ptr: i }));
        st[i] = "visited";
      }
      r.push(frame(a, st, `i = n = ${a.length}，每一格都比過了，回傳 −1。失敗的搜尋一定比 <b>n = ${a.length}</b> 次，這也是最差情況。`, ln("return -1;"), { head, cnt: `比較 ${a.length} 次` }));
      return r.frames;
    }

    function average(a) {
      const r = new Recorder();
      const head = `平均情況：n = ${a.length}，每個位置被找的機率都是 1/${a.length}`;
      const subs = [];
      const st = [];
      let sum = 0;
      r.push(frame(a, st, `假設要找的 x 一定在陣列裡，而且在每個位置的機率相同。依序算出「找 a[i]」要比幾次。`, null, { head, cnt: "總和 0" }));
      for (let i = 0; i < a.length; i++) {
        const c = a.indexOf(a[i]) + 1;             // 有重複值時，找到的是第一個
        sum += c;
        subs[i] = `${c} 次`;
        st[i] = "new";
        const dup = c !== i + 1 ? `（${a[i]} 前面已經出現過，找它時停在索引 ${c - 1}）` : "";
        r.push(frame(a, st, `找 a[${i}] = ${a[i]} 要比 ${c} 次${dup}，累計 ${sum}。`, ln("if (a[i] == x) return i;"), { head, cnt: `總和 ${sum}`, subs: subs.slice() }));
        st[i] = "visited";
      }
      const n = a.length;
      const avg = sum / n;
      const formula = n * (n + 1) / 2;
      const note = sum === formula ? `總和 ${sum} = n(n+1)/2，平均 ${sum} / ${n} = ${avg.toFixed(2)} = (n+1)/2` : `總和 ${sum}，平均 ${sum} / ${n} = ${avg.toFixed(2)}（有重複值，比 (n+1)/2 小）`;
      r.push(frame(a, a.map(() => "found"), `平均比較次數 = 總和 ÷ n。元素都不同時是 (1 + 2 + … + n) / n = <b>(n + 1)/2</b>，大約一半，仍是 Θ(n)。`, null, { head, cnt: `總和 ${sum}`, subs: subs.slice(), note }));
      return r.frames;
    }

    const aIn = ui.input(player, { placeholder: "陣列（以空白分隔）", value: "8 3 15 6 21 9 12 5", width: 190 });
    const xIn = ui.input(player, { placeholder: "x", value: "21", width: 56 });
    function readArray() {
      const parts = aIn.value.trim().split(/[\s,]+/).filter(Boolean);
      const a = parts.map(Number);
      if (!parts.length || parts.length > 10 || a.some((v) => !Number.isInteger(v) || v < -99 || v > 999)) {
        aIn.classList.add("is-error");
        setTimeout(() => aIn.classList.remove("is-error"), 700);
        player.load([frame([], [], iconHTML("alert") + " 陣列要有 1～10 個整數（−99～999），以空白分隔，例如 8 3 15 6。", null)], { autoplay: false });
        return null;
      }
      return a;
    }
    ui.button(player, "搜尋", () => {
      const a = readArray();
      if (!a) return;
      const x = ui.int(xIn, { min: -99, max: 999 });
      if (x === null) { player.load([frame(a, [], iconHTML("alert") + " x 要是 −99～999 的整數。", null)], { autoplay: false }); return; }
      player.load(search(a, x));
    });
    ui.button(player, "最好：找 a[0]", () => { const a = readArray(); if (a) { xIn.value = String(a[0]); player.load(search(a, a[0])); } }, "ghost");
    ui.button(player, "最差：找不到", () => {
      const a = readArray();
      if (!a) return;
      let x = 1000; for (let v = 0; v < 1000; v++) if (!a.includes(v)) { x = v; break; }
      xIn.value = String(x);
      player.load(search(a, x));
    }, "ghost");
    ui.button(player, "平均情況", () => { const a = readArray(); if (a) player.load(average(a)); }, "ghost");

    const demo = search([8, 3, 15, 6, 21, 9, 12, 5], 21);
    demo[0].caption = iconHTML("play") + " 按播放看示範：在 8 個數中找 21。也可以按「平均情況」看 (n + 1)/2 怎麼來。";
    player.load(demo, { autoplay: false });
  });

  /* ---------------- 靜態圖 ---------------- */
  figure("complexity-analysis-space", () => {
    const nodes = [], labels = [];
    labels.push({ id: "ta", x: 160, y: 22, text: "(a) sum(list, 3)：迴圈版", cls: "title" });
    labels.push({ id: "tb", x: 470, y: 22, text: "(b) rsum(list, 3)：最深時", cls: "title" });
    // (a)
    nodes.push({ id: "fa", shape: "box", x: 160, y: 190, w: 180, h: 36, label: "sum(list, 3)", state: "compare" });
    labels.push({ id: "la1", x: 160, y: 150, text: "list（位址）、n、total、i" });
    labels.push({ id: "la", x: 160, y: 236, text: "只有 1 層，S_P(n) = 0" });
    // (b)
    const fr = [["rsum(list, 0)", "active"], ["rsum(list, 1)", "default"], ["rsum(list, 2)", "default"], ["rsum(list, 3)", "default"]];
    fr.forEach(([t, s], k) => nodes.push({ id: "fb" + k, shape: "box", x: 470, y: 64 + k * 42, w: 200, h: 36, label: t, state: s }));
    labels.push({ id: "top", x: 590, y: 64, text: "← 堆疊頂端", anchor: "start" });
    labels.push({ id: "each", x: 590, y: 148, text: "每層都有", anchor: "start" });
    labels.push({ id: "each2", x: 590, y: 168, text: "list、n、返回位址", anchor: "start" });
    labels.push({ id: "lb", x: 470, y: 236, text: "n + 1 = 4 層同時存在，S_P(n) = Θ(n)", cls: "strong" });
    return { width: 720, height: 256, nodes, labels };
  });

  figure("complexity-analysis-triangle", () => {
    const nodes = [], labels = [];
    const n = 5, S = 30;
    [[60, "(a) j = 1..n：25 次", false], [370, "(b) j = 1..i：15 次", true]].forEach(([x0, title, tri], g) => {
      labels.push({ id: "t" + g, x: x0 + 2.5 * S + 20, y: 20, text: title, cls: "title" });
      for (let i = 1; i <= n; i++) {
        labels.push({ id: `ri${g}-${i}`, x: x0 + 4, y: 40 + i * S, text: "i=" + i, anchor: "start" });
        for (let j = 1; j <= n; j++) {
          const on = !tri || j <= i;
          nodes.push({ id: `c${g}-${i}-${j}`, shape: "box", x: x0 + 34 + j * S, y: 40 + i * S, w: S - 4, h: S - 4, label: "", state: on ? "visited" : "ghost" });
        }
        labels.push({ id: `rc${g}-${i}`, x: x0 + 34 + n * S + 30, y: 40 + i * S, text: String(tri ? i : n), cls: "strong", anchor: "start" });
      }
      for (let j = 1; j <= n; j++) labels.push({ id: `cj${g}-${j}`, x: x0 + 34 + j * S, y: 46, text: "j=" + j });
      labels.push({ id: "sum" + g, x: x0 + 2.5 * S + 40, y: 40 + (n + 1) * S + 6, text: tri ? "1+2+3+4+5 = 5·6/2 = 15" : "5 × 5 = 25", cls: "strong" });
    });
    return { width: 640, height: 250, nodes, labels };
  });

  figure("complexity-analysis-growth", () => {
    const nodes = [], labels = [];
    const X0 = 110, PER = 22;         // 每 10 倍 22px，18 個數量級 = 396px
    const rows = [
      ["log₂ n", 1.3, "20 步 · 20 ns", "found"],
      ["n", 6, "10⁶ 步 · 1 ms", "found"],
      ["n log₂ n", 7.3, "2×10⁷ 步 · 0.02 秒", "found"],
      ["n²", 12, "10¹² 步 · 17 分鐘", "removed"],
      ["n³", 18, "10¹⁸ 步 · 32 年", "removed"],
    ];
    for (let e = 0; e <= 18; e += 3) {
      labels.push({ id: "tk" + e, x: X0 + e * PER, y: 18, text: "10" + String(e).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]) });
    }
    rows.forEach(([name, e, txt, st], k) => {
      const y = 50 + k * 40, w = Math.max(8, e * PER);
      labels.push({ id: "n" + k, x: X0 - 12, y, text: name, anchor: "end", cls: "strong" });
      nodes.push({ id: "b" + k, shape: "box", x: X0 + w / 2, y, w, h: 24, label: "", state: st });
      labels.push({ id: "v" + k, x: X0 + w + 10, y, text: txt, anchor: "start" });
    });
    labels.push({ id: "foot", x: 330, y: 252, text: "2ⁿ 要約 10³⁰¹⁰³⁰ 步，畫不進這張圖", cls: "warn" });
    return { width: 660, height: 270, nodes, labels };
  });
})();
