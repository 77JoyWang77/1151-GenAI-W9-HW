/* =====================================================================
   Counting Sort and Bucket Sort（計數排序與桶排序）的視覺化
   - bucket-lab : [0, 1) 的實數分到 n 個 bucket（x 進 ⌊n·x⌋）、各 bucket insertion sort、
                  依序串接；統計 Σ n_i² 與比較次數。「跑 200 次」比較均勻與偏斜（x = u³）
                  分布下 Σ n_i² 的分布與平均，對照 2n − 1
   - 靜態圖：比較 vs 索引的分支數、radix sort 每趟 r 位元的成本、均勻與偏斜的期望 bucket 大小
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/linear-time-sorting.c 原封不動取出（.work/gen_code.py 產生）
  /*CODE-BEGIN*/
  const CODE = {
    "bucketSort": [
      "void bucketSort(double a[], int n, long *cmp) {",
      "  int *start = calloc(n + 1, sizeof(int));   /* bucket i 佔 b[start[i] .. start[i+1]-1] */",
      "  int *next = malloc(sizeof(int) * n);",
      "  double *b = malloc(sizeof(double) * n);",
      "  for (int i = 0; i < n; i++)",
      "    start[bucketOf(a[i], n) + 1]++;          /* 先數每個 bucket 有幾個 */",
      "  for (int i = 0; i < n; i++)",
      "    start[i + 1] += start[i];                /* 累加成每個 bucket 的起點 */",
      "  for (int i = 0; i < n; i++)",
      "    next[i] = start[i];",
      "  for (int i = 0; i < n; i++) {              /* 分配：接在自己 bucket 的尾端 */",
      "    int bi = bucketOf(a[i], n);",
      "    b[next[bi]++] = a[i];",
      "  }",
      "  for (int i = 0; i < n; i++)                /* 每個 bucket 各自 insertion sort */",
      "    insertionSortRange(b, start[i], start[i + 1], cmp);",
      "  for (int i = 0; i < n; i++)                /* bucket 0, 1, ..., n-1 依序串起來 */",
      "    a[i] = b[i];",
      "  free(start);",
      "  free(next);",
      "  free(b);",
      "}"
    ],
    "insertionSortRange": [
      "void insertionSortRange(double a[], int lo, int hi, long *cmp) {",
      "  for (int i = lo + 1; i < hi; i++) {",
      "    double key = a[i];",
      "    int j = i - 1;",
      "    while (j >= lo) {",
      "      (*cmp)++;                              /* 比一次 a[j] 和 key */",
      "      if (a[j] <= key) break;                /* 相等不往後挪，所以穩定 */",
      "      a[j + 1] = a[j];",
      "      j--;",
      "    }",
      "    a[j + 1] = key;",
      "  }",
      "}"
    ],
    "bucketOf": [
      "int bucketOf(double x, int n) {",
      "  int k = (int)(n * x);",
      "  return k < n ? k : n - 1;",
      "}"
    ]
  };
  /*CODE-END*/

  const BS_CODE = CODE.bucketSort.concat([""], CODE.insertionSortRange, [""], CODE.bucketOf);
  const ln = (s) => BS_CODE.findIndex((l) => l.includes(s)) + 1;

  // 可重現的亂數：mulberry32
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const fmt = (x, d = 2) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d);
  // 值以「千分之幾」的整數存（0..999），bucket = ⌊n·m / 1000⌋ 用整數算，不受浮點誤差影響
  const show = (m) => (m === 0 ? "0" : "." + String(m).padStart(3, "0").replace(/0+$/, ""));
  const bucketOfM = (m, n) => Math.floor((n * m) / 1000);

  // 不錄步驟的版本：回傳 Σ n_i² 與比較次數（直方圖用）
  function simulate(vals, n) {
    const B = Array.from({ length: n }, () => []);
    vals.forEach((v) => B[Math.min(n - 1, Math.floor(n * v))].push(v));
    let sq = 0, cmp = 0;
    B.forEach((b) => {
      sq += b.length * b.length;
      for (let i = 1; i < b.length; i++) {
        const key = b[i];
        let j = i - 1;
        while (j >= 0) { cmp++; if (b[j] <= key) break; b[j + 1] = b[j]; j--; }
        b[j + 1] = key;
      }
    });
    return { sq, cmp };
  }

  const W = 720, H = 470;
  const X0 = 64, X1 = 700;                       // 欄位區（輸入、bucket、輸出共用 x 座標）
  const Y_IN = 92, Y_HEAD = 136, Y_STK = 160, Y_STK_END = 382, Y_OUT = 430;

  register("bucket-lab", function (root) {
    const player = new Player(root, {
      title: "Bucket Sort 桶排序：分配、各自排序、串接",
      width: W, height: H, wide: true,
      code: BS_CODE,
      legend: [["new", "剛分配"], ["active", "插入中的 key"], ["compare", "和 key 比較過"], ["visited", "bucket 已排好"], ["found", "已輸出"], ["ghost", "原位置"]],
    });

    // ================= 逐步：一次 bucket sort =================
    function run(ms) {
      const n = ms.length, r = new Recorder();
      const slot = (X1 - X0) / n, bw = Math.min(56, slot - 6);
      const xc = (k) => X0 + slot * (k + 0.5);
      const els = ms.map((m, k) => ({ id: "e" + k, m, b: bucketOfM(m, n), where: "in", pos: k, st: "default" }));
      const B = Array.from({ length: n }, () => []);         // 每個 bucket 目前的元素（依位置）
      els.forEach((e) => B[e.b].push(e));
      const sizes = B.map((b) => b.length);
      const maxStack = Math.max(...sizes);
      const bh = Math.min(26, (Y_STK_END - Y_STK) / Math.max(1, maxStack) - 2);
      const sq = sizes.reduce((s, c) => s + c * c, 0);
      const stacks = Array.from({ length: n }, () => []);    // 已分配進 bucket 的元素（目前順序）
      let placed = 0, cmp = 0, outDone = false;

      function frame(cap, line, extra) {
        const nodes = [], labels = [];
        labels.push({ id: "h1", x: 20, y: 22, text: extra && extra.title ? extra.title : `bucket sort（n = ${n}，${n} 個 bucket）`, cls: "strong", anchor: "start" });
        const sqTxt = placed === n ? `Σ n_i² = ${sq}（均勻時期望 2n − 1 = ${2 * n - 1}）` : `已分配 ${placed}/${n}`;
        labels.push({ id: "h2", x: 20, y: 50, text: `${sqTxt}　比較次數 = ${cmp}　最壞 n(n−1)/2 = ${(n * (n - 1)) / 2}`, cls: "", anchor: "start" });
        labels.push({ id: "lin", x: 20, y: Y_IN + 4, text: "A", cls: "title", anchor: "start" });
        labels.push({ id: "lout", x: 20, y: Y_OUT + 4, text: "輸出", cls: "title", anchor: "start" });
        labels.push({ id: "lbk", x: 20, y: Y_HEAD + 4, text: "B", cls: "title", anchor: "start" });
        for (let k = 0; k < n; k++) {
          // 輸入列：元素離開後留下虛線框
          const e = els[k];
          if (e.where !== "in") nodes.push({ id: "g" + k, label: show(e.m), shape: "box", x: xc(k), y: Y_IN, w: bw, h: 30, state: "ghost" });
          labels.push({ id: "bh" + k, x: xc(k), y: Y_HEAD + 4, text: "B" + k, cls: "" });
          if (placed === n) labels.push({ id: "bn" + k, x: xc(k), y: Y_STK_END + 16, text: "n=" + sizes[k], cls: sizes[k] >= 2 ? "strong" : "" });
        }
        els.forEach((e) => {
          let x, y;
          if (e.where === "in") { x = xc(e.pos); y = Y_IN; }
          else if (e.where === "bucket") { x = xc(e.b); y = Y_STK + bh / 2 + e.pos * (bh + 2); }
          else { x = xc(e.pos); y = Y_OUT; }
          const h = e.where === "bucket" ? bh : 30;
          nodes.push({ id: e.id, label: show(e.m), shape: "box", x, y, w: bw, h, state: e.st });
        });
        r.push({ nodes, labels, caption: cap, line });
      }
      const syncPos = (b) => stacks[b].forEach((e, k) => (e.pos = k));

      frame(`輸入 ${n} 個 [0, 1) 的實數，開 ${n} 個 bucket：B<sub>i</sub> 收 [i/${n}, (i+1)/${n}) 的值，x 放進第 ⌊${n}·x⌋ 個。均勻分布時每個 bucket 期望只有 1 個元素。`, null);
      frame(`先掃一遍數出每個 bucket 有幾個，再累加成每個 bucket 在暫存陣列 b 的起點（和 counting sort 的計數、累加一樣），分配時才知道每個值要放哪裡。`, [ln("start[bucketOf(a[i], n) + 1]++;"), ln("start[i + 1] += start[i];")]);
      els.forEach((e, k) => {
        if (k > 0) els[k - 1].st = "default";
        e.where = "bucket"; e.st = "new";
        stacks[e.b].push(e); syncPos(e.b); placed++;
        const tail = stacks[e.b].length;
        frame(`A[${k}] = ${show(e.m)}：⌊${n} × ${show(e.m)}⌋ = ⌊${fmt((n * e.m) / 1000, 3).replace(/\.?0+$/, "")}⌋ = ${e.b}，接到 B${e.b} 的尾端（B${e.b} 現在有 ${tail} 個）。分配只做一次乘法和取整，不比較。`, [ln("int bi = bucketOf(a[i], n);"), ln("b[next[bi]++] = a[i];")]);
      });
      els[n - 1].st = "default";
      const big = sizes.map((c, i) => [c, i]).filter(([c]) => c >= 2);
      frame(`分配完成。各 bucket 大小 n_i 寫在下方：Σ n_i² = ${sq}，${big.length ? `有 ${big.length} 個 bucket 不只 1 個元素，要用 insertion sort` : "每個 bucket 最多 1 個元素，不用比較"}。insertion sort 排 n_i 個最多比 n_i(n_i − 1)/2 次，所以總成本由 Σ n_i² 決定。`, null);

      for (let b = 0; b < n; b++) {
        const s = stacks[b];
        if (s.length < 2) continue;
        for (let i = 1; i < s.length; i++) {
          const key = s[i];
          let j = i - 1, c = 0;
          const passed = [];
          while (j >= 0) {
            c++; cmp++;
            if (s[j].m <= key.m) { passed.push(s[j]); break; }
            passed.push(s[j]);
            s[j + 1] = s[j]; j--;
          }
          s[j + 1] = key;
          syncPos(b);
          s.forEach((e) => (e.st = "default"));
          passed.forEach((e) => (e.st = "compare"));
          key.st = "active";
          const moved = i - (j + 1);
          const stop = j >= 0 ? `碰到 ${show(s[j].m)} ≤ ${show(key.m)} 停下` : "比到 bucket 開頭";
          frame(`B${b}：插入 key = ${show(key.m)}，往前比了 ${c} 次（${stop}），${moved ? `往前挪 ${moved} 格` : "不用挪"}。${moved === 0 ? "" : "相等的值不往後挪，所以穩定。"}`, [ln("(*cmp)++;"), ln(moved ? "a[j + 1] = a[j];" : "if (a[j] <= key) break;"), ln("a[j + 1] = key;")]);
        }
        s.forEach((e) => (e.st = "visited"));
        frame(`B${b} 的 ${s.length} 個元素排好了（青色）。這個 bucket 最多要比 ${(s.length * (s.length - 1)) / 2} 次。`, ln("insertionSortRange(b, start[i], start[i + 1], cmp);"));
      }
      let pos = 0;
      for (let b = 0; b < n; b++) stacks[b].forEach((e) => { e.where = "out"; e.pos = pos++; e.st = "found"; });
      outDone = true;
      const worst = (n * (n - 1)) / 2;
      const tag = sq === n ? "每個 bucket 剛好 1 個（Σ n_i² = n），完全不用比較，是最好情況。"
        : sizes.some((c) => c === n) ? `全部擠進同一個 bucket，退化成對 ${n} 個元素做 insertion sort，最壞要 ${worst} 次比較：這就是 bucket sort 的 Θ(n²) 最壞情況。`
          : `均勻分布時 E[Σ n_i²] = 2n − 1 = ${2 * n - 1}，這次是 ${sq}。`;
      frame(`依 B0、B1、…、B${n - 1} 的順序串起來就是答案。共比較 ${cmp} 次。${tag}按「跑 200 次」看均勻與偏斜分布的平均成本。`, ln("a[i] = b[i];"), { title: outDone ? "排序完成" : "" });
      return r.frames;
    }

    // ================= 跑 200 次：均勻 vs 偏斜 =================
    function hist(n, seed) {
      const rng = makeRng(seed), U = [], S = [];
      for (let t = 0; t < 200; t++) {
        const u = [], s = [];
        for (let k = 0; k < n; k++) { u.push(rng()); const v = rng(); s.push(v * v * v); }
        U.push(simulate(u, n)); S.push(simulate(s, n));
      }
      const all = U.concat(S).map((o) => o.sq);
      const lo = n, hi = Math.max(...all, 2 * n);
      const binW = Math.max(1, Math.ceil((hi - lo + 1) / 40)), Bn = Math.floor((hi - lo) / binW) + 1;
      const HX0 = 80, HX1 = 690, slot = (HX1 - HX0) / Bn, HMAX = 104;
      const xv = (v) => HX0 + ((v - lo + 0.5) / binW) * slot;
      const r = new Recorder();
      [10, 50, 100, 200].forEach((T) => {
        const nodes = [], labels = [];
        labels.push({ id: "h1", x: 20, y: 22, text: `Σ n_i² 的分布（n = ${n}，各跑 ${T} 次）`, cls: "strong", anchor: "start" });
        labels.push({ id: "h2", x: 20, y: 50, text: `x 軸：Σ n_i²${binW > 1 ? `（每格 ${binW} 個值）` : ""}　綠線：均勻時的期望 2n − 1 = ${2 * n - 1}　紫線：平均　種子 = ${seed}`, cls: "", anchor: "start" });
        const means = [];
        [["u", U, 196, "compare", "均勻 x ~ U[0, 1)"], ["s", S, 392, "active", "偏斜 x = u³"]].forEach(([key, data, base, st, name]) => {
          const part = data.slice(0, T), counts = new Array(Bn).fill(0);
          part.forEach((o) => counts[Math.floor((o.sq - lo) / binW)]++);
          const mSq = part.reduce((s, o) => s + o.sq, 0) / T, mC = part.reduce((s, o) => s + o.cmp, 0) / T;
          means.push(mSq);
          const peak = Math.max(1, ...counts);
          nodes.push({ id: key + "ax", label: "", shape: "box", x: (HX0 + HX1) / 2, y: base + 1, w: HX1 - HX0, h: 2, state: "muted" });
          counts.forEach((c, b) => {
            if (!c) return;
            const hh = (c / peak) * HMAX;
            nodes.push({ id: key + "b" + b, label: "", shape: "box", x: HX0 + (b + 0.5) * slot, y: base - hh / 2, w: Math.max(2, slot - 3), h: hh, state: st });
          });
          labels.push({ id: key + "t", x: HX0, y: base - HMAX - 22, text: `${name}：平均 Σ n_i² = ${fmt(mSq)}，平均比較 ${fmt(mC)} 次`, cls: "strong", anchor: "start" });
          labels.push({ id: key + "pk", x: HX0 - 8, y: base - HMAX + 4, text: String(peak), cls: "", anchor: "end" });
          labels.push({ id: key + "z", x: HX0 - 8, y: base + 4, text: "0", cls: "", anchor: "end" });
          const step = Math.max(1, Math.ceil(50 / slot));
          for (let b = 0; b < Bn; b += step) labels.push({ id: key + "x" + b, x: HX0 + (b + 0.5) * slot, y: base + 18, text: String(lo + b * binW), cls: "" });
          nodes.push({ id: key + "E", label: "", shape: "box", x: xv(2 * n - 1), y: base - (HMAX + 8) / 2, w: 3, h: HMAX + 8, state: "found" });
          nodes.push({ id: key + "mean", label: "", shape: "box", x: xv(mSq), y: base - (HMAX + 8) / 2, w: 3, h: HMAX + 8, state: "new" });
        });
        const ratio = means[1] / means[0];
        const cap = T < 200
          ? `已經各跑 ${T} 次：每次隨機產生 ${n} 個數，上面是均勻分布、下面是 x = u³（u 均勻，數值擠向 0）。長條是 Σ n_i² 落在每一格的次數，紫線是目前的平均，綠線是 2n − 1。`
          : `跑完 200 次：均勻分布的平均 Σ n_i² = ${fmt(means[0])}，很接近 2n − 1 = ${2 * n - 1}；偏斜分布的平均 ${fmt(means[1])}，是均勻的 ${fmt(ratio, 1)} 倍，因為 B0 期望就有 n·(1/n)^(1/3) = ${fmt(n * Math.cbrt(1 / n), 1)} 個元素。分布不均勻時期望時間不再是 Θ(n)。`;
        r.push({ nodes, labels, caption: cap, line: null });
      });
      return r.frames;
    }

    // ================= 控制列 =================
    const DEF = ".42 .07 .91 .39 .58 .35 .86 .14 .81 .33";
    const input = ui.input(player, { value: DEF, width: 250 });
    input.setAttribute("aria-label", "輸入 [0, 1) 的實數");
    const seedIn = ui.input(player, { value: "7", width: 60 });
    seedIn.setAttribute("aria-label", "亂數種子");
    seedIn.title = "「跑 200 次」的亂數種子（1～99999）";

    const bad = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    };
    function parse(minN) {
      const toks = input.value.trim().split(/[\s,，、]+/).filter(Boolean);
      if (!toks.length) return bad(input, "請輸入 [0, 1) 之間的實數，用空白或逗號隔開（例如 .42 .07 .91）。");
      const out = [];
      for (const t of toks) {
        const m = /^0?\.(\d{1,3})$|^0$/.exec(t);
        if (!m) {
          const v = Number(t);
          if (Number.isFinite(v) && (v < 0 || v >= 1)) return bad(input, `「${esc(t)}」不在 [0, 1) 裡：bucket sort 假設輸入落在 [0, 1)，其他範圍要先除以最大值換算。`);
          return bad(input, `「${esc(t)}」不是 [0, 1) 的小數（最多 3 位小數，例如 .5、0.25、.125）。`);
        }
        out.push(m[1] ? Math.round(Number("0." + m[1]) * 1000) : 0);
      }
      if (out.length < minN) return bad(input, minN > 1 ? `「跑 200 次」至少要 ${minN} 個數（用輸入的個數當 n）。` : "至少輸入 1 個數。");
      if (out.length > 12) return bad(input, `逐步播放最多 12 個數（畫面放得下的 bucket 數），目前有 ${out.length} 個；想看大 n 的平均成本請按「直方圖 n = 100」。`);
      return out;
    }
    const seedVal = () => {
      const v = ui.int(seedIn, { min: 1, max: 99999 });
      return v === null ? bad(seedIn, "種子請輸入 1～99999 的整數。") : v;
    };
    function go(autoplay = true) {
      const a = parse(1); if (!a) return;
      player.load(run(a), { autoplay });
    }
    function goHist(nFixed) {
      const s = seedVal(); if (s === null) return;
      let n = nFixed;
      if (!n) { const a = parse(2); if (!a) return; n = a.length; }
      player.load(hist(n, s));
    }
    function randomInput(skew) {
      const p = [];
      for (let k = 0; k < 10; k++) { const u = Math.random(); p.push(Math.min(999, Math.floor((skew ? u * u * u : u) * 100) * 10)); }
      input.value = p.map(show).join(" ");
      go();
    }

    ui.button(player, "執行", () => go());
    ui.button(player, "跑 200 次", () => goHist(0));
    ui.button(player, "隨機：均勻", () => randomInput(false), "ghost");
    ui.button(player, "隨機：偏斜", () => randomInput(true), "ghost");
    const PRE = { "例：全擠同一桶": ".09 .08 .07 .06 .05 .04 .03 .02 .01 0", "例：每桶一個": ".05 .15 .25 .35 .45 .55 .65 .75 .85 .95" };
    Object.keys(PRE).forEach((k) => ui.button(player, k, () => { input.value = PRE[k]; go(); }, "ghost"));
    ui.button(player, "直方圖 n = 100", () => goHist(100), "ghost");
    [input, seedIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    go(false);
    const demo = player.frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：10 個 [0, 1) 的數分到 10 個 bucket，B3 有 3 個、B8 有 2 個，各自 insertion sort 後串接。可以自己輸入（最多 12 個、最多 3 位小數）；「隨機：偏斜」產生擠向 0 的資料；「跑 200 次」比較均勻與偏斜分布的平均 Σ n_i²，對照 2n − 1。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  // 圖：比較只有 2 個分支，用 key 當索引一次有 k 個分支
  figure("linear-time-sorting-branching", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "ta", x: 170, y: 24, text: "(a) 比較模型：一次比較 2 種結果", cls: "strong" });
    nodes.push({ id: "c", label: "a₁ ≤ a₂ ?", shape: "box", x: 170, y: 76, w: 120, h: 36, state: "compare" });
    nodes.push({ id: "cy", label: "是", shape: "box", x: 100, y: 170, w: 64, h: 32, state: "default" });
    nodes.push({ id: "cn", label: "否", shape: "box", x: 240, y: 170, w: 64, h: 32, state: "default" });
    edges.push({ from: "c", to: "cy", directed: true }, { from: "c", to: "cn", directed: true });
    labels.push({ id: "ca", x: 170, y: 222, text: "高度 h 最多分出 2^h 種結果", cls: "" });
    labels.push({ id: "cb", x: 170, y: 244, text: "2^h ≥ n! ⇒ h ≥ lg n! = Ω(n lg n)", cls: "ok" });

    labels.push({ id: "tb", x: 510, y: 24, text: "(b) 用 key 當索引：一次 k 種結果", cls: "strong" });
    nodes.push({ id: "i", label: "count[a₁]++", shape: "box", x: 510, y: 76, w: 130, h: 36, state: "active" });
    const k = 6;
    for (let t = 0; t < k; t++) {
      const x = 370 + t * 56;
      nodes.push({ id: "i" + t, label: t === k - 1 ? "k−1" : String(t), shape: "box", x, y: 170, w: 44, h: 32, state: "default" });
      edges.push({ from: "i", to: "i" + t, directed: true });
    }
    labels.push({ id: "ia", x: 510, y: 222, text: "a₁ 的值直接決定走哪一格，", cls: "" });
    labels.push({ id: "ib", x: 510, y: 244, text: "不是二元決策樹，下界的論證不適用", cls: "warn" });
    return { width: 680, height: 262, nodes, edges, labels };
  });

  // 圖：radix sort 每趟取 r 位元的成本（n = 2^16、b = 64），以「每個元素幾單位」表示
  figure("linear-time-sorting-radix-cost", () => {
    const n = 65536, b = 64, nodes = [], labels = [];
    const cost = (r) => Math.ceil(b / r) * (n + 2 ** r) / n;   // 以 n 為單位
    const R = 20, X0 = 70, slot = 29, BASE = 236, HM = 170, CAP = 70;
    labels.push({ id: "t", x: 20, y: 22, text: "n = 2¹⁶ 個 64 位元整數：每趟 r 位元，總成本 ⌈64/r⌉(n + 2^r)，單位：n", cls: "title", anchor: "start" });
    let best = 1;
    for (let r = 1; r <= R; r++) if (cost(r) < cost(best)) best = r;
    for (let r = 1; r <= R; r++) {
      const c = cost(r), hh = Math.max(3, (Math.min(c, CAP) / CAP) * HM), x = X0 + (r - 1) * slot;
      const st = r === best ? "found" : r === 16 ? "active" : c >= 30 ? "removed" : "compare";
      nodes.push({ id: "r" + r, label: "", shape: "box", x, y: BASE - hh / 2, w: slot - 7, h: hh, state: st });
      labels.push({ id: "x" + r, x, y: BASE + 18, text: String(r), cls: "" });
      if (r === 1 || r === 4 || r === 8 || r === best || r === 16 || r === 18 || r === 20) labels.push({ id: "v" + r, x, y: BASE - hh - 8, text: c >= CAP ? `${fmt(c, 0)}` : fmt(c, 1), cls: r === best ? "ok" : "" });
    }
    labels.push({ id: "xl", x: X0 + R * slot - 4, y: BASE + 18, text: "r", cls: "strong", anchor: "start" });
    labels.push({ id: "n1", x: 300, y: 70, text: "r 太小：趟數 ⌈64/r⌉ 多", cls: "warn", anchor: "end" });
    labels.push({ id: "n2", x: 575, y: 70, text: "r 太大：2^r 遠超過 n", cls: "warn", anchor: "end" });
    labels.push({ id: "n3", x: 380, y: 112, text: `r = ${best} 最小（${Math.ceil(b / best)} 趟），r = ⌊lg n⌋ = 16（4 趟）差不多`, cls: "ok", anchor: "middle" });
    return { width: 680, height: 268, nodes, labels };
  });

  // 圖：n = 10 時每個 bucket 的期望大小，均勻 vs 偏斜（x = u³）
  figure("linear-time-sorting-bucket-skew", () => {
    const n = 10, nodes = [], labels = [];
    const pU = Array(n).fill(1 / n), pS = Array.from({ length: n }, (_, i) => Math.cbrt((i + 1) / n) - Math.cbrt(i / n));
    const esq = (p) => p.reduce((s, q) => s + n * q * (1 - q) + n * n * q * q, 0);
    const panel = (id, x0, p, title, st) => {
      const slot = 28, base = 214, unit = 32;
      labels.push({ id: id + "t", x: x0 + 150, y: 24, text: title, cls: "strong" });
      p.forEach((q, i) => {
        const hh = Math.max(2, n * q * unit), x = x0 + 24 + i * slot;
        nodes.push({ id: id + i, label: "", shape: "box", x, y: base - hh / 2, w: slot - 6, h: hh, state: st });
        labels.push({ id: id + "v" + i, x, y: base - hh - 8, text: fmt(n * q, 1), cls: "" });
        labels.push({ id: id + "x" + i, x, y: base + 18, text: "B" + i, cls: "" });
      });
      labels.push({ id: id + "e", x: x0 + 150, y: base + 44, text: `E[Σ n_i²] = ${fmt(esq(p), 1)}`, cls: st === "compare" ? "ok" : "warn" });
      return base;
    };
    panel("u", 30, pU, "(a) 均勻：每個 bucket 期望 1 個", "compare");
    panel("s", 360, pS, `(b) 偏斜 x = u³：B0 期望 ${fmt(n * pS[0], 1)} 個`, "removed");
    return { width: 680, height: 276, nodes, labels };
  });
})();
