/* =====================================================================
   Probabilistic Analysis and Randomized Algorithms（機率分析與隨機化演算法）的視覺化
   - rqs-lab : 兩種模式
       (1) Randomized Quicksort：隨機選 pivot（可設亂數種子重現）、Lomuto partition、
           遞迴，統計比較次數；「跑 200 次」畫出比較次數直方圖，對照 2(n+1)H(n) − 4n
       (2) Hiring Problem：逐一面試、標出被雇用的人；「重複 1000 次」畫出雇用次數分布，
           對照精確機率與 H(n)
   - 靜態圖：z_i 與 z_j 會不會被比較、hiring 例子、錯誤洗牌的分布
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/randomized-quicksort.c 原封不動取出（.work/gen_code.py 產生）
  /*CODE-BEGIN*/
  const CODE = {
    "randomizedPartition": [
      "int randomizedPartition(int a[], int lo, int hi, long *cmp) {",
      "  int r = randomRange(lo, hi);          /* 隨機挑一個位置當 pivot */",
      "  swap(&a[r], &a[hi]);                  /* 換到最右邊，之後照 Lomuto 做 */",
      "  int pivot = a[hi], i = lo - 1;        /* a[lo..i] 是 ≤ pivot 區 */",
      "  for (int j = lo; j < hi; j++) {",
      "    (*cmp)++;                           /* 每個元素只和 pivot 比一次 */",
      "    if (a[j] <= pivot) {",
      "      i++;",
      "      swap(&a[i], &a[j]);",
      "    }",
      "  }",
      "  swap(&a[i + 1], &a[hi]);              /* pivot 歸位 */",
      "  return i + 1;",
      "}"
    ],
    "randomizedQuicksort": [
      "void randomizedQuicksort(int a[], int lo, int hi, long *cmp) {",
      "  if (lo < hi) {",
      "    int p = randomizedPartition(a, lo, hi, cmp);",
      "    randomizedQuicksort(a, lo, p - 1, cmp);",
      "    randomizedQuicksort(a, p + 1, hi, cmp);",
      "  }",
      "}"
    ],
    "hireAssistant": [
      "int hireAssistant(const int quality[], int n) {",
      "  int best = 0, hires = 0;              /* best = 0：一開始沒有人（虛擬的最差候選人） */",
      "  for (int i = 0; i < n; i++) {",
      "    if (quality[i] > best) {            /* 比目前雇用的人好 → 雇用（指示變數 X_i = 1） */",
      "      best = quality[i];",
      "      hires++;",
      "    }",
      "  }",
      "  return hires;",
      "}"
    ]
  };
  /*CODE-END*/

  const QS_CODE = CODE.randomizedPartition.concat([""], CODE.randomizedQuicksort);
  const HIRE_CODE = CODE.hireAssistant;
  const lnQ = (s) => QS_CODE.findIndex((l) => l.includes(s)) + 1;
  const lnH = (s) => HIRE_CODE.findIndex((l) => l.includes(s)) + 1;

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
  const randRange = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const harmonic = (n) => { let h = 0; for (let k = 1; k <= n; k++) h += 1 / k; return h; };
  const expectedCmp = (n) => 2 * (n + 1) * harmonic(n) - 4 * n;
  const fmt = (x, d = 2) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d);

  // 不錄步驟的 randomized quicksort，只數比較次數（直方圖用）
  function countCmp(arr, rng) {
    const a = arr.slice();
    let cmp = 0;
    (function qs(lo, hi) {
      if (lo >= hi) return;
      const r = randRange(rng, lo, hi);
      [a[r], a[hi]] = [a[hi], a[r]];
      const pv = a[hi];
      let i = lo - 1;
      for (let j = lo; j < hi; j++) {
        cmp++;
        if (a[j] <= pv) { i++; [a[i], a[j]] = [a[j], a[i]]; }
      }
      [a[i + 1], a[hi]] = [a[hi], a[i + 1]];
      qs(lo, i);
      qs(i + 2, hi);
    })(0, a.length - 1);
    return cmp;
  }

  // 無號 Stirling 數 c(n, k)：恰好雇用 k 次的排列數
  function stirling1(n) {
    const c = [[1]];
    for (let m = 1; m <= n; m++) {
      c[m] = [];
      for (let k = 0; k <= m; k++) c[m][k] = (k <= m - 1 ? (m - 1) * (c[m - 1][k] || 0) : 0) + (k >= 1 ? c[m - 1][k - 1] || 0 : 0);
    }
    return c[n];
  }

  const W = 680, H = 340, BASE = 290;

  register("rqs-lab", function (root) {
    const player = new Player(root, {
      title: "Randomized Quicksort 與 Hiring Problem",
      width: W, height: H, wide: true,
      code: QS_CODE,
      legend: [["active", "pivot"], ["compare", "正在比較／觀察值"], ["visited", "≤ pivot 區／曾雇用"], ["found", "已歸位／目前雇用"], ["muted", "區間外／未錄取／精確值"]],
    });

    let mode = "qs";
    const DEF = { qs: "6 3 9 1 8 2 7 5", hire: "3 1 5 2 7 4 8 6" };

    // ---------- 長條 ----------
    function bars(vals, st, sub) {
      const n = vals.length, sw = Math.min(64, 600 / n), x0 = W / 2 - (n * sw) / 2 + sw / 2;
      const mx = Math.max(...vals.map((o) => o.v)), mn = Math.min(0, ...vals.map((o) => o.v));
      const nodes = [], labels = [];
      vals.forEach((o, k) => {
        const hh = 26 + ((o.v - mn) / (mx - mn || 1)) * 144;
        nodes.push({ id: "b" + o.id, label: String(o.v), shape: "box", x: x0 + k * sw, y: BASE - hh / 2, w: sw - 10, h: hh, state: st[k] || "default" });
        labels.push({ id: "ix" + k, x: x0 + k * sw, y: BASE + 16, text: sub ? sub(k) : String(k), cls: "" });
      });
      return { nodes, labels, xs: (k) => x0 + k * sw };
    }

    // ================= 模式 1：Randomized Quicksort =================
    function runQS(input, seed) {
      const rng = makeRng(seed);
      const a = input.map((v, k) => ({ v, id: k }));
      const n = a.length, done = new Array(n).fill(false);
      const r = new Recorder();
      let cmp = 0, depth = 0, maxDepth = 0;
      const head = (t1) => [
        { id: "h1", x: 20, y: 22, text: t1, cls: "strong", anchor: "start" },
        { id: "h2", x: 20, y: 50, text: `比較次數 = ${cmp}　遞迴深度 = ${depth}　種子 = ${seed}`, cls: "", anchor: "start" },
      ];
      function snap(t1, cap, line, st, ptrs) {
        const b = bars(a, st, null);
        r.push({ nodes: b.nodes, labels: head(t1).concat(b.labels), pointers: ptrs || [], caption: cap, line });
      }
      function baseStates(lo, hi) {
        return a.map((_, k) => (done[k] ? "found" : k < lo || k > hi ? "muted" : "default"));
      }
      snap("輸入陣列", `輸入 ${esc(input.join(" "))}（n = ${n}）。每次 partition 前先在區間內<b>隨機</b>挑 pivot，種子 ${seed} 決定抽到哪些位置，同一個種子會重現同樣的過程。`, null, a.map(() => "default"));

      (function qs(lo, hi) {
        depth++; maxDepth = Math.max(maxDepth, depth);
        if (lo >= hi) {
          if (lo === hi) done[lo] = true;
          depth--;
          return;
        }
        const t1 = `randomizedQuicksort(a, ${lo}, ${hi})`;
        snap(t1, `處理區間 [${lo}..${hi}]，共 ${hi - lo + 1} 個元素，至少 2 個才需要 partition。`, lnQ("if (lo < hi)"), baseStates(lo, hi));
        const rr = randRange(rng, lo, hi);
        let st = baseStates(lo, hi); st[rr] = "active";
        snap(t1, `RANDOM(${lo}, ${hi}) 抽到 r = ${rr}，pivot = ${a[rr].v}。區間裡每個位置被抽中的機率都是 1/${hi - lo + 1}，和輸入長什麼樣子無關。`, lnQ("int r = randomRange"), st, [{ id: "pv", label: "r", target: "b" + a[rr].id, dir: "up", state: "active" }]);
        [a[rr], a[hi]] = [a[hi], a[rr]];
        const pv = a[hi].v;
        st = baseStates(lo, hi); st[hi] = "active";
        snap(t1, rr === hi ? `r 剛好就是 hi = ${hi}，自己和自己交換。之後照 Lomuto 做：pivot 在最右邊。` : `把 pivot 換到最右邊 a[${hi}]，之後照 Lomuto 做，partition 本身一個字都不用改。`, lnQ("swap(&a[r], &a[hi]);"), st, [{ id: "pv", label: "pivot", target: "b" + a[hi].id, dir: "up", state: "active" }]);
        let i = lo - 1;
        for (let j = lo; j < hi; j++) {
          cmp++;
          const le = a[j].v <= pv;
          let cap;
          if (le) {
            i++;
            const sw = i !== j;
            [a[i], a[j]] = [a[j], a[i]];
            cap = `第 ${cmp} 次比較：a[${j}] = ${a[i].v} ≤ pivot ${pv}，i 加 1 變成 ${i}，${sw ? `和 a[${i}] 交換，` : ""}併進 ≤ pivot 區 [${lo}..${i}]。`;
          } else {
            cap = `第 ${cmp} 次比較：a[${j}] = ${a[j].v} &gt; pivot ${pv}，留在原地（&gt; pivot 區）。`;
          }
          st = baseStates(lo, hi);
          for (let k = lo; k <= i; k++) st[k] = "visited";
          st[hi] = "active";
          if (!le) st[j] = "compare";
          snap(t1, cap, le ? [lnQ("(*cmp)++;"), lnQ("i++;"), lnQ("swap(&a[i], &a[j]);")] : [lnQ("(*cmp)++;"), lnQ("if (a[j] <= pivot)")], st,
            [{ id: "pv", label: "pivot", target: "b" + a[hi].id, dir: "up", state: "active" }, { id: "pj", label: "j", target: "b" + a[j].id, dir: "up", state: "compare" }]);
        }
        [a[i + 1], a[hi]] = [a[hi], a[i + 1]];
        const p = i + 1;
        done[p] = true;
        st = baseStates(lo, hi);
        for (let k = lo; k < p; k++) st[k] = "visited";
        snap(t1, `pivot ${pv} 和 a[${p}] 交換而歸位（綠色）。這一回合比較了 ${hi - lo} 次 = 區間長度 − 1：每個元素只和 pivot 比一次。接著遞迴 [${lo}..${p - 1}] 和 [${p + 1}..${hi}]。`, lnQ("swap(&a[i + 1], &a[hi]);"), st);
        qs(lo, p - 1);
        qs(p + 1, hi);
        depth--;
      })(0, n - 1);

      const distinct = new Set(input).size === n;
      const E = expectedCmp(n), worst = (n * (n - 1)) / 2;
      const note = distinct
        ? `n = ${n} 個相異元素的期望比較次數是 2(n+1)H(n) − 4n ≈ ${fmt(E)}，最壞 n(n−1)/2 = ${worst}。這一次是 ${cmp} 次，換種子會得到不同的次數；按「跑 200 次」看分布。`
        : `輸入有重複元素，公式 2(n+1)H(n) − 4n 只適用於相異元素。Lomuto 遇到和 pivot 相同的值都丟進左邊，重複越多越不平衡（全部相同時一定是最壞 ${worst} 次）。`;
      depth = 0;
      const b = bars(a, a.map(() => "found"), null);
      r.push({ nodes: b.nodes, labels: [{ id: "h1", x: 20, y: 22, text: "排序完成", cls: "strong", anchor: "start" }, { id: "h2", x: 20, y: 50, text: `比較次數 = ${cmp}　最大遞迴深度 = ${maxDepth}　種子 = ${seed}`, cls: "", anchor: "start" }].concat(b.labels), caption: `排序完成，共比較 ${cmp} 次。${note}`, line: null });
      return r.frames;
    }

    // ---------- 直方圖（兩種模式共用） ----------
    // values：觀察到的值（陣列），lo..hi：x 軸範圍；exact：每個整數值的精確機率（可省略）
    function histFrame(o) {
      const { counts, lo, binW, B, total, lines, exact, title, sub, cap } = o;
      const X0 = 70, X1 = 650, Y0 = 280, HMAX = 180, slot = (X1 - X0) / B;
      const xv = (v) => X0 + ((v - lo + 0.5) / binW) * slot;
      const peak = Math.max(1, ...counts, ...(exact ? exact.map((p) => p * total) : []));
      const nodes = [], labels = [
        { id: "h1", x: 20, y: 22, text: title, cls: "strong", anchor: "start" },
        { id: "h2", x: 20, y: 50, text: sub, cls: "", anchor: "start" },
        { id: "y0", x: X0 - 8, y: Y0, text: "0", cls: "", anchor: "end" },
        { id: "yp", x: X0 - 8, y: Y0 - HMAX, text: String(Math.round(peak)), cls: "", anchor: "end" },
      ];
      nodes.push({ id: "axis", label: "", shape: "box", x: (X0 + X1) / 2, y: Y0 + 1, w: X1 - X0, h: 2, state: "muted" });
      const step = Math.max(1, Math.ceil(44 / slot));
      for (let b = 0; b < B; b++) {
        const c = counts[b], bw = exact ? slot / 2 - 4 : Math.max(2, slot - 3);
        const cx = X0 + (b + 0.5) * slot - (exact ? slot / 4 : 0);
        if (c > 0) {
          const hh = (c / peak) * HMAX;
          nodes.push({ id: "hb" + b, label: "", shape: "box", x: cx, y: Y0 - hh / 2, w: bw, h: hh, state: "compare" });
        }
        if (exact) {
          const hh = Math.max(1, (exact[b] * total / peak) * HMAX);
          if (exact[b] > 0) nodes.push({ id: "he" + b, label: "", shape: "box", x: cx + slot / 2, y: Y0 - hh / 2, w: bw, h: hh, state: "muted" });
        }
        if (b % step === 0) {
          const v0 = lo + b * binW;
          labels.push({ id: "xt" + b, x: X0 + (b + 0.5) * slot, y: Y0 + 18, text: binW === 1 ? String(v0) : `${v0}`, cls: "" });
        }
      }
      // 垂直線：期望值、平均值（標籤放在外側，避免重疊）
      const ls = lines.slice().sort((p, q) => p.v - q.v);
      ls.forEach((L, k) => {
        const x = xv(L.v);
        nodes.push({ id: "vl" + L.key, label: "", shape: "box", x, y: Y0 - (HMAX + 20) / 2, w: 3, h: HMAX + 20, state: L.state });
        const left = ls.length > 1 ? k === 0 : x > (X0 + X1) / 2;
        labels.push({ id: "vt" + L.key, x: x + (left ? -8 : 8), y: Y0 - HMAX - 14, text: L.text, cls: L.cls, anchor: left ? "end" : "start" });
      });
      return { nodes, labels, caption: cap, line: null };
    }

    function histQS(input, seed) {
      const n = input.length, rng = makeRng(seed), vals = [];
      for (let t = 0; t < 200; t++) vals.push(countCmp(input, rng));
      const distinct = new Set(input).size === n, E = expectedCmp(n), worst = (n * (n - 1)) / 2;
      const mn = Math.min(...vals, distinct ? Math.floor(E) : Infinity), mx = Math.max(...vals);
      const binW = Math.max(1, Math.ceil((mx - mn + 1) / 36)), lo = mn - (mn % binW), B = Math.floor((mx - lo) / binW) + 1;
      const r = new Recorder();
      [10, 50, 100, 200].forEach((T) => {
        const part = vals.slice(0, T), counts = new Array(B).fill(0);
        part.forEach((v) => counts[Math.floor((v - lo) / binW)]++);
        const mean = part.reduce((s, v) => s + v, 0) / T;
        const lines = [{ key: "mean", v: mean, text: `平均 ${fmt(mean)}`, state: "active", cls: "strong" }];
        if (distinct) lines.push({ key: "E", v: E, text: `期望 ${fmt(E)}`, state: "found", cls: "ok" });
        const nw = part.filter((v) => v === worst).length;
        const cap = T < 200
          ? `已經跑了 ${T} 次（同一個輸入、不同的亂數）。藍色長條是比較次數落在每一格的次數，橘線是目前的平均${distinct ? "，綠線是期望值 2(n+1)H(n) − 4n" : ""}。`
          : `跑完 200 次：平均 ${fmt(mean)} 次${distinct ? `，期望 ${fmt(E)} 次` : ""}；最少 ${Math.min(...part)}、最多 ${Math.max(...part)} 次。最壞情況 n(n−1)/2 = ${worst} 次出現了 ${nw} 次${distinct && n >= 8 ? `（每次都抽到最小或最大的機率只有 2^(n−1)/n! ≈ ${(2 ** (n - 1) / fact(n)).toExponential(1)}）` : ""}。${distinct ? "" : "輸入有重複元素，期望值公式不適用。"}`;
        r.push(histFrame({ counts, lo, binW, B, total: T, lines, title: `比較次數的分布（n = ${n}，${T} 次）`, sub: `x 軸：比較次數${binW > 1 ? `（每格 ${binW} 個值）` : ""}，y 軸：出現次數　最壞 = ${worst}　種子 = ${seed} 起`, cap }));
      });
      return r.frames;
    }
    const fact = (n) => { let f = 1; for (let k = 2; k <= n; k++) f *= k; return f; };

    // ================= 模式 2：Hiring Problem =================
    function runHire(q) {
      const n = q.length, r = new Recorder(), Hn = harmonic(n);
      const vals = q.map((v, k) => ({ v, id: k }));
      const st = q.map(() => "default");
      let best = 0, bestK = -1, hires = 0;
      const snap = (t1, cap, line) => {
        const b = bars(vals, st, (k) => "#" + (k + 1));
        r.push({ nodes: b.nodes, labels: [
          { id: "h1", x: 20, y: 22, text: t1, cls: "strong", anchor: "start" },
          { id: "h2", x: 20, y: 50, text: `雇用次數 = ${hires}　隨機順序時期望 H(${n}) ≈ ${fmt(Hn)}`, cls: "", anchor: "start" },
        ].concat(b.labels), pointers: bestK >= 0 ? [{ id: "pb", label: "best", target: "b" + bestK, dir: "up", state: "found" }] : [], caption: cap, line });
      };
      snap("候選人依面試順序排好", `長條高度是候選人的能力值。面試順序 ${esc(q.join(" "))}：只要比目前雇用的人好就雇用（付一次雇用成本），一開始 best = 0，代表還沒有人。`, lnH("int best = 0"));
      for (let k = 0; k < n; k++) {
        st[k] = "compare";
        if (q[k] > best) {
          const prev = bestK, pb = best;
          if (prev >= 0) st[prev] = "visited";
          best = q[k]; bestK = k; hires++;
          st[k] = "found";
          snap(`面試第 ${k + 1} 位`, `第 ${k + 1} 位能力 ${q[k]} &gt; best ${pb}，雇用（X<sub>${k + 1}</sub> = 1）。${prev >= 0 ? "前一位被取代（青色）。" : ""}他是前 ${k + 1} 位裡最好的；順序隨機時這件事的機率是 1/${k + 1}。`, [lnH("if (quality[i] > best)"), lnH("best = quality[i];"), lnH("hires++;")]);
        } else {
          st[k] = "muted";
          snap(`面試第 ${k + 1} 位`, `第 ${k + 1} 位能力 ${q[k]} ≤ best ${best}，不雇用（X<sub>${k + 1}</sub> = 0）。`, lnH("if (quality[i] > best)"));
        }
      }
      const tag = hires === n ? "每一位都比前面好（遞增順序），雇滿 n 次，是最壞情況。" : hires === 1 ? "第一位就是最好的，只雇 1 次，是最好情況。" : "";
      snap("面試結束", `共雇用 ${hires} 次。${tag}順序隨機時 E[X] = Σ 1/i = H(${n}) ≈ ${fmt(Hn)} ≈ ln ${n} + 0.577。按「重複 1000 次」看分布。`, lnH("return hires;"));
      return r.frames;
    }

    function histHire(n, seed) {
      const rng = makeRng(seed), vals = [];
      for (let t = 0; t < 1000; t++) {
        const p = []; for (let k = 1; k <= n; k++) p.push(k);
        for (let i = 0; i < n; i++) { const j = randRange(rng, i, n - 1); [p[i], p[j]] = [p[j], p[i]]; }
        let best = 0, h = 0; p.forEach((v) => { if (v > best) { best = v; h++; } });
        vals.push(h);
      }
      const c = stirling1(n), nf = fact(n), exact = [];
      for (let k = 1; k <= n; k++) exact.push(c[k] / nf);
      const Hn = harmonic(n), r = new Recorder();
      [50, 200, 1000].forEach((T) => {
        const counts = new Array(n).fill(0);
        vals.slice(0, T).forEach((v) => counts[v - 1]++);
        const mean = vals.slice(0, T).reduce((s, v) => s + v, 0) / T;
        const most = exact.indexOf(Math.max(...exact)) + 1;
        r.push(histFrame({ counts, lo: 1, binW: 1, B: n, total: T, exact,
          lines: [{ key: "mean", v: mean, text: `平均 ${fmt(mean)}`, state: "active", cls: "strong" }, { key: "E", v: Hn, text: `H(${n}) ${fmt(Hn)}`, state: "found", cls: "ok" }],
          title: `雇用次數的分布（n = ${n}，${T} 次隨機順序）`, sub: `x 軸：雇用次數 1～${n}，y 軸：出現次數　種子 = ${seed}`,
          cap: T < 1000
            ? `已模擬 ${T} 種隨機面試順序。藍色是觀察到的次數，灰色是精確值 n! 種順序中恰好雇 k 次的比例 × ${T}。`
            : `1000 次的平均 ${fmt(mean)}，期望 H(${n}) = ${fmt(Hn)}。最常見的是雇 ${most} 次；雇滿 ${n} 次只有遞增順序 1 種，機率 1/${n}! ≈ ${(1 / nf).toExponential(1)}，幾乎不會出現。` }));
      });
      return r.frames;
    }

    // ================= 控制列 =================
    const input = ui.input(player, { value: DEF.qs, width: 190 });
    input.setAttribute("aria-label", "輸入資料");
    const seedIn = ui.input(player, { value: "7", width: 64 });
    seedIn.setAttribute("aria-label", "亂數種子");
    seedIn.title = "亂數種子（1～99999）";

    const bad = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    };
    function parse(maxStep, maxAll, forHist) {
      const toks = input.value.trim().split(/[\s,，、]+/).filter(Boolean);
      if (!toks.length) return bad(input, "請輸入至少 2 個整數，用空白或逗號隔開（例如 6 3 9 1 8）。");
      const out = [];
      for (const t of toks) {
        if (!/^\d{1,2}$/.test(t)) return bad(input, `「${esc(t)}」不是 0～99 的整數。`);
        out.push(+t);
      }
      if (out.length < 2) return bad(input, "至少要 2 個數才有東西可以排或比較。");
      const lim = forHist ? maxAll : maxStep;
      if (out.length > lim) return bad(input, forHist ? `最多 ${maxAll} 個數，目前有 ${out.length} 個。` : `逐步播放最多 ${maxStep} 個數（畫面放得下的長條數），目前有 ${out.length} 個${maxAll > maxStep ? `；超過 ${maxStep} 個（最多 ${maxAll}）請直接按「${mode === "qs" ? "跑 200 次" : "重複 1000 次"}」` : ""}。`);
      return out;
    }
    const seedVal = () => {
      const v = ui.int(seedIn, { min: 1, max: 99999 });
      return v === null ? bad(seedIn, "種子請輸入 1～99999 的整數。") : v;
    };

    function go(autoplay = true) {
      const s = seedVal(); if (s === null) return;
      if (mode === "qs") {
        const a = parse(10, 60, false); if (!a) return;
        player.resize(W, H); player.load(runQS(a, s), { autoplay });
      } else {
        const a = parse(12, 12, false); if (!a) return;
        player.resize(W, H); player.load(runHire(a), { autoplay });
      }
    }
    function hist() {
      const s = seedVal(); if (s === null) return;
      if (mode === "qs") {
        const a = parse(10, 60, true); if (!a) return;
        player.load(histQS(a, s));
      } else {
        const a = parse(12, 12, true); if (!a) return;
        player.load(histHire(a.length, s));
      }
    }
    function randomInput() {
      const n = mode === "qs" ? 8 : 10, p = [];
      if (mode === "qs") for (let k = 0; k < n; k++) p.push(1 + Math.floor(Math.random() * 99));
      else { for (let k = 1; k <= n; k++) p.push(k); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } }
      input.value = p.join(" ");
      go();
    }

    ui.button(player, "執行", () => go());
    const histBtn = ui.button(player, "", hist);
    ui.button(player, "隨機輸入", randomInput, "ghost");
    const modeBtn = ui.button(player, "", () => {
      mode = mode === "qs" ? "hire" : "qs";
      input.value = DEF[mode];
      sync(); go();
    }, "ghost");
    const PRE = {
      qs: { "例：已排序": "1 2 3 4 5 6 7 8 9 10", "例：全部相同": "5 5 5 5 5 5 5 5", "直方圖 n = 50": null },
      hire: { "例：遞增（最差）": "1 2 3 4 5 6 7 8", "例：遞減（最好）": "8 7 6 5 4 3 2 1", "直方圖 n = 12": "5 11 2 9 12 1 7 3 10 6 8 4" },
    };
    const preBtns = [];
    Object.keys(PRE).forEach((m) => Object.keys(PRE[m]).forEach((k) => {
      const b = ui.button(player, k, () => {
        if (k === "直方圖 n = 50") { input.value = Array.from({ length: 50 }, (_, i) => i + 1).join(" "); return hist(); }
        input.value = PRE[m][k];
        if (k.startsWith("直方圖")) return hist();
        go();
      }, "ghost");
      b.dataset.mode = m;
      preBtns.push(b);
    }));
    function sync() {
      modeBtn.textContent = mode === "qs" ? "模式：Quicksort" : "模式：Hiring";
      histBtn.textContent = mode === "qs" ? "跑 200 次" : "重複 1000 次";
      preBtns.forEach((b) => (b.hidden = b.dataset.mode !== mode));
      player.setCode(mode === "qs" ? QS_CODE : HIRE_CODE);
    }
    [input, seedIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    sync();

    go(false);
    const demo = player.frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：每次 partition 前隨機挑 pivot（種子 7），右上角記錄比較次數。改種子再按「執行」會走出不同的過程；按「跑 200 次」看比較次數的分布和期望值；按「模式」切換到 Hiring Problem。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  // 圖：z_i 與 z_j 會不會被比較，看 {z_i, …, z_j} 中誰最先被選為 pivot
  figure("randomized-quicksort-pair", () => {
    const nodes = [], labels = [];
    const x = (k) => 70 + (k - 1) * 60;
    const row = (id, y, st) => { for (let k = 1; k <= 10; k++) nodes.push({ id: id + k, label: "z" + sub(k), shape: "box", x: x(k), y, w: 48, h: 32, state: st(k) }); };
    const sub = (k) => String(k).split("").map((d) => "₀₁₂₃₄₅₆₇₈₉"[d]).join("");
    labels.push({ id: "t0", x: 20, y: 22, text: "排好之後的順序 z₁ < z₂ < … < z₁₀，看 z₃ 和 z₇（中間夾著 z₄、z₅、z₆）", cls: "title", anchor: "start" });
    row("a", 60, (k) => (k === 3 || k === 7 ? "compare" : k > 3 && k < 7 ? "visited" : "muted"));
    labels.push({ id: "ta", x: 340, y: 96, text: "Z₃₇ = {z₃, …, z₇} 共 5 個；區間外的元素當 pivot 時，z₃ 和 z₇ 一起被分到同一邊，還沒決定", cls: "", anchor: "middle" });
    labels.push({ id: "tb", x: 20, y: 132, text: "(a) Z₃₇ 中第一個被選為 pivot 的是 z₅（機率 3/5 是中間三個之一）", cls: "strong", anchor: "start" });
    row("b", 170, (k) => (k === 5 ? "active" : k === 3 || k === 7 ? "removed" : "muted"));
    labels.push({ id: "tb2", x: 340, y: 206, text: "z₃ 被分到左邊、z₇ 被分到右邊，之後再也不會碰面 → 不比較", cls: "warn", anchor: "middle" });
    labels.push({ id: "tc", x: 20, y: 242, text: "(b) Z₃₇ 中第一個被選為 pivot 的是 z₃ 或 z₇（機率 2/5）", cls: "strong", anchor: "start" });
    row("c", 280, (k) => (k === 3 ? "active" : k === 7 ? "found" : "muted"));
    labels.push({ id: "tc2", x: 340, y: 316, text: "pivot z₃ 要和區間裡每個元素比一次，包括 z₇ → 比較恰好 1 次", cls: "ok", anchor: "middle" });
    return { width: 680, height: 336, nodes, labels };
  });

  // 圖：hiring problem 的例子
  figure("randomized-quicksort-hiring", () => {
    const q = [3, 1, 5, 2, 7, 4, 8, 6], nodes = [], labels = [];
    let best = 0;
    q.forEach((v, k) => {
      const hired = v > best; if (hired) best = v;
      const hh = 20 + v * 18, x = 110 + k * 66;
      nodes.push({ id: "q" + k, label: String(v), shape: "box", x, y: 210 - hh / 2, w: 46, h: hh, state: hired ? "found" : "muted" });
      labels.push({ id: "i" + k, x, y: 226, text: "#" + (k + 1), cls: "" });
      labels.push({ id: "p" + k, x, y: 248, text: "1/" + (k + 1), cls: hired ? "ok" : "" });
    });
    labels.push({ id: "t", x: 20, y: 22, text: "面試順序 3 1 5 2 7 4 8 6（數字 = 能力）：綠色 = 比之前所有人都好 → 雇用", cls: "title", anchor: "start" },
      { id: "l1", x: 20, y: 226, text: "順序", cls: "", anchor: "start" },
      { id: "l2", x: 20, y: 248, text: "P(雇用)", cls: "", anchor: "start" },
      { id: "s", x: 340, y: 276, text: "這次雇用 4 次；第 i 位被雇用 ⇔ 他是前 i 位中最好的，順序隨機時機率 1/i", cls: "strong", anchor: "middle" });
    return { width: 680, height: 292, nodes, labels };
  });

  // 圖：錯誤洗牌 vs Fisher–Yates（n = 3，列舉所有亂數結果）
  figure("randomized-quicksort-shuffle", () => {
    const perms = ["123", "132", "213", "231", "312", "321"], naive = [4, 5, 5, 5, 4, 4];
    const nodes = [], labels = [];
    const panel = (id, x0, cnt, tot, title, st) => {
      labels.push({ id: id + "t", x: x0 + 140, y: 24, text: title, cls: "strong" });
      cnt.forEach((c, k) => {
        const hh = (c / tot) * 760, x = x0 + 25 + k * 46;  // 數字寫在長條裡，才不會被均勻線蓋住
        nodes.push({ id: id + k, label: `${c}/${tot}`, shape: "box", x, y: 230 - hh / 2, w: 40, h: hh, state: st(c, tot) });
        labels.push({ id: id + "p" + k, x, y: 248, text: perms[k], cls: "" });
      });
      nodes.push({ id: id + "u", label: "", shape: "box", x: x0 + 140, y: 230 - 760 / 6, w: 280, h: 2, state: "found" });
    };
    panel("n", 20, naive, 27, "(a) 每次和任意位置 [1, n] 交換：27 種", (c) => (c === 5 ? "removed" : "compare"));
    panel("f", 360, [1, 1, 1, 1, 1, 1], 6, "(b) Fisher–Yates，和 [i, n] 交換：6 種", () => "found");
    labels.push({ id: "u", x: 340, y: 276, text: "綠線 = 均勻的 1/6；27 不是 6 的倍數，(a) 不可能每種都剛好 1/6（紅色 5/27 偏多）", cls: "warn" });
    return { width: 680, height: 292, nodes, labels };
  });
})();
