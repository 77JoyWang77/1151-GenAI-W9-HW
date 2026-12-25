/* =====================================================================
   Radix & Counting Sort（基數與計數排序）主題的視覺化
   - radix-sort : 輸入非負整數陣列，切換 Counting sort／LSD radix sort（bucket 版），
                  radix 可選基數 10 或 2、4、8、16（2^g）。
                  Counting：逐步畫出 count 計數、累加、由後往前放進 b[]，元素實際移到輸出位置；
                  Radix：每一位一趟，逐個分配到 bucket，再依 bucket 0..r-1 收集，記錄每趟結束的陣列。
                  「放法」可切換成不穩定的反例（由前往後放／放到 bucket 前端），看結果怎麼錯。
   - 靜態圖：radix-sort-counting-phases、radix-sort-lsd-passes、radix-sort-stability、radix-sort-msd
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build_viz.py 從 code/data-structures/radix-sort.c 抽出 */
  const SRC = {
    "countingSort": [
      "void countingSort(int a[], int n, int k) {",
      "  int *count = calloc(k, sizeof(int));          /* count[v]：值 v 出現幾次 */",
      "  int *b = malloc(n * sizeof(int));             /* 輸出陣列 */",
      "  for (int i = 0; i < n; i++) count[a[i]]++;    /* 1. 計數 */",
      "  for (int v = 1; v < k; v++) count[v] += count[v - 1];   /* 2. 累加：count[v] = 值 ≤ v 的個數 */",
      "  for (int i = n - 1; i >= 0; i--) {            /* 3. 由後往前放：保持穩定 */",
      "    count[a[i]]--;",
      "    b[count[a[i]]] = a[i];",
      "  }",
      "  for (int i = 0; i < n; i++) a[i] = b[i];      /* 4. 複製回 a */",
      "  free(count);",
      "  free(b);",
      "}"
    ],
    "radixSortBins": [
      "void radixSortBins(int a[], int n, int r, int d) {",
      "  int *bin = malloc(r * n * sizeof(int));       /* bin[b * n + j]：第 b 個 bucket 的第 j 個 */",
      "  int *size = malloc(r * sizeof(int));",
      "  int exp = 1;",
      "  for (int pass = 0; pass < d; pass++, exp *= r) {",
      "    for (int b = 0; b < r; b++) size[b] = 0;    /* 清空所有 bucket */",
      "    for (int i = 0; i < n; i++) {               /* 分配：由左到右，放到 bucket 的尾端 */",
      "      int b = a[i] / exp % r;",
      "      bin[b * n + size[b]++] = a[i];",
      "    }",
      "    int k = 0;",
      "    for (int b = 0; b < r; b++)                 /* 收集：bucket 0 到 r-1 依序倒回 a */",
      "      for (int j = 0; j < size[b]; j++) a[k++] = bin[b * n + j];",
      "  }",
      "  free(bin);",
      "  free(size);",
      "}"
    ]
  };
  /* CODE-END */

  const CODE = { count: SRC.countingSort, radix: SRC.radixSortBins };
  const BASES = [10, 2, 4, 8, 16];
  const LIMIT = { 10: 999, 2: 31, 4: 255, 8: 511, 16: 999 };      // 位數最多 3～5 位，畫面放得下
  const MAXN = { count: 12, radix: 10 };
  const MAXK = 16;                                                // counting：值 0..15
  const DIG = "0123456789ABCDEF";
  const W = 760, RG = 18;

  // 依某一位做穩定（或反例：不穩定）分配，回傳新的順序；給靜態圖用
  function passBy(arr, exp, r, stable = true) {
    const bins = Array.from({ length: r }, () => []);
    arr.forEach((v) => {
      const b = Math.floor(v / exp) % r;
      if (stable) bins[b].push(v); else bins[b].unshift(v);
    });
    return [].concat(...bins);
  }
  function numDigits(x, r) { let d = 1; while (x >= r) { x = Math.floor(x / r); d++; } return d; }
  function digitStr(v, r, d) {
    let s = "";
    for (let q = 0; q < d; q++) { s = DIG[v % r] + s; v = Math.floor(v / r); }
    return s;
  }
  function passName(p, r) {
    if (r === 10) return ["個位", "十位", "百位", "千位"][p];
    return `第 ${p + 1} 位（權重 ${r}^${p} = ${r ** p}）`;
  }

  register("radix-sort", function (root) {
    let mode = "count", base = 10, stable = true, lastAction = "detail";
    const player = new Player(root, {
      title: "Radix & Counting Sort 基數與計數排序",
      width: W, height: 400, code: CODE.count, wide: true,
      legend: [["compare", "正在處理的元素"], ["active", "正在更新的 count／bucket"], ["new", "剛放進去的元素"], ["found", "已排好"], ["removed", "反例中順序錯的元素"], ["muted", "已處理過"]],
    });
    const ln = (s) => CODE[mode].findIndex((l) => l.includes(s)) + 1;

    // ---------- 共用模型 ----------
    let n = 0, header = "", records = [], recHead = "";
    const recordLabels = (labels, y0) => {
      if (records.length) labels.push({ id: "rhead", x: 16, y: y0 - 22, anchor: "start", text: recHead, cls: "strong" });
      records.forEach((t, k) => labels.push({ id: "rec" + k, x: 16, y: y0 + k * RG, anchor: "start", text: t.text, cls: t.cls || "" }));
    };

    // =================================================================
    // Counting sort
    // =================================================================
    const CA_Y = 74, CC_Y = 190, CB_Y = 306, CREC = 386;
    const AX = (i) => 120 + i * 50, CX = (v) => 120 + v * 38;
    let A = [], B = [], C = [], K = 0, srcMuted = [];

    function cFrame(caption, line, opt = {}) {
      const nodes = [], labels = [], pointers = [];
      for (let i = 0; i < n; i++) {
        nodes.push({ id: "ga" + i, label: "", shape: "box", x: AX(i), y: CA_Y, w: 42, h: 36, state: "ghost" });
        nodes.push({ id: "gb" + i, label: "", shape: "box", x: AX(i), y: CB_Y, w: 42, h: 36, state: "ghost" });
        labels.push({ id: "ia" + i, x: AX(i), y: CA_Y - 30, text: String(i) });
        labels.push({ id: "ib" + i, x: AX(i), y: CB_Y - 30, text: String(i) });
      }
      for (let i = 0; i < n; i++) {
        if (srcMuted[i]) nodes.push({ id: "am" + i, label: srcMuted[i].v, sub: srcMuted[i].tag, shape: "box", x: AX(i), y: CA_Y, w: 42, h: 36, state: "muted" });
        const e = A[i];
        if (e) {
          let s = opt.aState ? opt.aState(i) : "default";
          if (opt.cur === i) s = "compare";
          nodes.push({ id: e.id, label: e.v, sub: e.tag, shape: "box", x: AX(i), y: CA_Y, w: 42, h: 36, state: s });
        }
        const f = B[i];
        if (f) {
          let s = i === opt.newB ? "new" : (opt.bState ? opt.bState(i) : "visited");
          nodes.push({ id: f.id, label: f.v, sub: f.tag, shape: "box", x: AX(i), y: CB_Y, w: 42, h: 36, state: s });
        }
      }
      for (let v = 0; v < K; v++) {
        let s = "default";
        if (opt.cv === v) s = "active";
        else if (opt.cvPrev === v) s = "compare";
        nodes.push({ id: "c" + v, label: C[v], shape: "box", x: CX(v), y: CC_Y, w: 32, h: 34, state: s });
        labels.push({ id: "iv" + v, x: CX(v), y: CC_Y - 28, text: String(v) });
      }
      if (n) {
        labels.push({ id: "la", x: 16, y: CA_Y, anchor: "start", text: "a[ ]", cls: "strong" });
        labels.push({ id: "lc", x: 16, y: CC_Y, anchor: "start", text: "count[ ]", cls: "strong" });
        labels.push({ id: "lcv", x: 16, y: CC_Y - 28, anchor: "start", text: "值 v" });
        labels.push({ id: "lb", x: 16, y: CB_Y, anchor: "start", text: "b[ ]", cls: "strong" });
      }
      if (opt.cur != null) pointers.push({ id: "pi", label: "i", target: "ga" + opt.cur, dir: "up", state: "compare" });
      if (opt.cv != null && opt.ptrV) pointers.push({ id: "pv", label: "v", target: "c" + opt.cv, dir: "down", state: "active" });
      labels.push({ id: "stat", x: 16, y: 14, anchor: "start", text: header });
      if (opt.phase) labels.push({ id: "phase", x: W - 16, y: 14, anchor: "end", text: opt.phase, cls: "strong" });
      recordLabels(labels, CREC);
      return { nodes, labels, pointers, caption, line };
    }

    function runCount(vs, detail) {
      n = vs.length;
      K = Math.max(...vs) + 1;
      const seen = {}, total = {};
      vs.forEach((v) => { total[v] = (total[v] || 0) + 1; });
      A = vs.map((v, i) => {
        seen[v] = (seen[v] || 0) + 1;
        return { id: "e" + i, v, tag: total[v] > 1 ? "abcdefghijkl"[seen[v] - 1] : "" };
      });
      B = new Array(n).fill(null); C = new Array(K).fill(0); srcMuted = [];
      records = []; recHead = "count[ ] 的變化";
      header = `Counting sort · n = ${n}，值的範圍 0～${K - 1}（k = ${K}）` + (stable ? "" : " · 反例：由前往後放");
      const r = new Recorder();
      const dup = vs.length !== new Set(vs).size;
      r.push(cFrame(`初始陣列 a[0..${n - 1}]，最大值 ${K - 1}，所以 k = ${K}：開一個長度 ${K} 的 count[ ]，全部是 0。` + (dup ? "相同的值用小寫字母 a、b、c 標出原本的先後，最後可以檢查是不是<b>穩定</b>。" : ""), ln("calloc(k"), { phase: "準備" }));

      // 1. 計數
      for (let i = 0; i < n; i++) {
        const v = A[i].v;
        C[v]++;
        if (detail) r.push(cFrame(`計數：a[${i}] = ${v}，count[${v}]++ → ${C[v]}（目前看過的元素裡，值 ${v} 有 ${C[v]} 個）。`, ln("count[a[i]]++"), { cur: i, cv: v, phase: "1. 計數", aState: (j) => (j < i ? "muted" : "default") }));
      }
      records.push({ text: `計數後：count = [${C.join(", ")}]　（count[v] = 值 v 出現的次數）` });
      r.push(cFrame(`計數完成：count[v] 是值 v 出現的次數，加起來 = ${n}。只看這一列已經知道答案長怎樣（值 0 有 ${C[0]} 個、值 1 有 ${C[1] ?? 0} 個…），但要<b>搬動整筆資料而且穩定</b>，還需要知道每個值該放在哪裡。`, ln("count[a[i]]++"), { phase: "1. 計數" }));

      // 2. 累加
      for (let v = 1; v < K; v++) {
        C[v] += C[v - 1];
        if (detail) r.push(cFrame(`累加：count[${v}] += count[${v - 1}] → ${C[v]}，代表值 ≤ ${v} 的元素共有 ${C[v]} 個，所以值 ${v} 的最後一個要放在 b[${C[v] - 1}]` + (C[v] === C[v - 1] ? "（值 " + v + " 沒有出現，數字不變）" : "") + "。", ln("count[v] += count[v - 1]"), { cv: v, cvPrev: v - 1, ptrV: true, phase: "2. 累加" }));
      }
      records.push({ text: `累加後：count = [${C.join(", ")}]　（count[v] = 值 ≤ v 的個數 = 值 v 最後一個位置 + 1）` });
      r.push(cFrame(`累加完成：count[v] = 值 ≤ v 的個數。值 v 會佔 b[count[v − 1]] 到 b[count[v] − 1] 這一段；` + (stable ? "接下來<b>由後往前</b>掃 a，每個元素放進自己那一段的最後一個空位。" : "反例：改成<b>由前往後</b>掃 a，但一樣從每一段的最後一個空位往前放。"), ln("count[v] += count[v - 1]"), { phase: "2. 累加" }));

      // 3. 放到輸出陣列
      const order = [];
      for (let i = n - 1; i >= 0; i--) order.push(i);
      if (!stable) order.reverse();
      order.forEach((i, t) => {
        const e = A[i], v = e.v;
        C[v]--;
        const pos = C[v];
        B[pos] = e; A[i] = null; srcMuted[i] = e;
        if (detail) {
          const more = order.slice(t + 1).some((j) => A[j] && A[j].v === v);
          const why = stable
            ? (more ? `之後還會遇到前面的 ${v}，它們會放在 b[${pos}] 的左邊，所以原本在前面的仍然在前面。` : "")
            : (more ? `<b>問題</b>：後面還有另一個 ${v} 會放在 b[${pos}] 的左邊，原本在後面的反而跑到前面，順序顛倒了。` : "");
          r.push(cFrame(`a[${i}] = ${v}${e.tag ? "（" + e.tag + "）" : ""}：count[${v}]-- → ${pos}，放進 b[${pos}]。${why}`, [ln("count[a[i]]--;"), ln("b[count[a[i]]] = a[i];")], { cur: null, cv: v, newB: pos, phase: "3. " + (stable ? "由後往前放" : "由前往後放（反例）") }));
        }
      });
      records.push({ text: `放完後：count = [${C.join(", ")}]　（count[v] 變成值 v 第一個的位置）` });
      // 檢查穩定
      let bad = new Set();
      for (let p = 1; p < n; p++) if (B[p].v === B[p - 1].v && B[p].tag < B[p - 1].tag) { bad.add(p); bad.add(p - 1); }
      const bState = (p) => (bad.has(p) ? "removed" : "found");
      r.push(cFrame(`b[ ] 完成：${B.map((e) => e.v + e.tag).join(" ")}。` + (stable
        ? (dup ? "相同的值字母都是 a、b、c 的順序，原本的先後沒變：<b>穩定</b>。" : "") + `每個元素只碰了常數次：計數 n 次、累加 k − 1 次、放置 n 次，共 O(n + k) = O(${n} + ${K})。`
        : (bad.size ? "紅色的相同值順序顛倒了（字母變成 b 在 a 前面）：值排對了，但<b>不穩定</b>。單獨用還看不出問題，拿來當 radix sort 的每一趟就會出錯。" : "這組輸入沒有重複的值，看不出差別；試試「例：有重複」。")), ln("b[count[a[i]]] = a[i];"), { bState, phase: "3. 完成" }));
      // 4. 複製回 a
      for (let i = 0; i < n; i++) { A[i] = B[i]; B[i] = null; }
      srcMuted = [];
      r.push(cFrame(`把 b[ ] 複製回 a[ ]，排序完成：${A.map((e) => e.v).join(" ")}。額外空間是 count 的 k 格加上 b 的 n 格，O(n + k)，不是 in-place。`, ln("a[i] = b[i]"), { aState: (p) => (bad.has(p) ? "removed" : "found"), phase: "4. 複製回 a" }));
      return r.frames;
    }

    // =================================================================
    // LSD radix sort（bucket 版）
    // =================================================================
    const RA_Y = 70, BL_Y = 132, BY0 = 166, BS = 30;
    const RX = (i) => 120 + i * 56;
    let R = 10, D = 1, bins = [], depth = 1, P = -1, bx = null, bw = 40;

    function rFrame(caption, line, opt = {}) {
      const nodes = [], labels = [], pointers = [];
      for (let i = 0; i < n; i++) {
        nodes.push({ id: "ga" + i, label: "", shape: "box", x: RX(i), y: RA_Y, w: 48, h: 36, state: "ghost" });
        labels.push({ id: "ia" + i, x: RX(i), y: RA_Y - 30, text: String(i) });
      }
      for (let i = 0; i < n; i++) {
        const e = A[i];
        if (!e) continue;
        let s = "default";
        if (opt.cur === i) s = "compare";
        else if (opt.aState) s = opt.aState(i);
        const sub = P >= 0 && P < D ? digitStr(e.v, R, D).split("").map((c, q) => (q === D - 1 - P ? `[${c}]` : c)).join("") : digitStr(e.v, R, D);
        nodes.push({ id: e.id, label: e.v, sub, shape: "box", x: RX(i), y: RA_Y, w: 48, h: 36, state: s });
      }
      for (let b = 0; b < R; b++) {
        labels.push({ id: "bl" + b, x: bx(b), y: BL_Y, text: DIG[b], cls: opt.bk === b ? "strong" : "" });
        nodes.push({ id: "gk" + b, label: "", shape: "box", x: bx(b), y: BY0, w: bw, h: 26, state: "ghost" });
        bins[b].forEach((e, j) => {
          let s = "default";
          if (opt.newE === e.id) s = "new";
          else if (opt.bk === b) s = "active";
          nodes.push({ id: e.id, label: e.v, shape: "box", x: bx(b), y: BY0 + j * BS, w: bw, h: 26, state: s });
        });
      }
      if (n) {
        labels.push({ id: "la", x: 16, y: RA_Y, anchor: "start", text: "a[ ]", cls: "strong" });
        labels.push({ id: "lsub", x: 16, y: RA_Y + 33, anchor: "start", text: R === 10 ? "各位數" : `${R} 進位` });
        labels.push({ id: "lk", x: 16, y: BL_Y, anchor: "start", text: "bucket", cls: "strong" });
      }
      if (opt.cur != null) pointers.push({ id: "pi", label: "i", target: "ga" + opt.cur, dir: "up", state: "compare" });
      labels.push({ id: "stat", x: 16, y: 14, anchor: "start", text: header });
      if (opt.phase) labels.push({ id: "phase", x: W - 16, y: 14, anchor: "end", text: opt.phase, cls: "strong" });
      recordLabels(labels, BY0 + (depth - 1) * BS + 62);
      return { nodes, labels, pointers, caption, line };
    }

    function runRadix(vs, detail) {
      n = vs.length; R = base;
      const mx = Math.max(...vs);
      D = numDigits(mx, R);
      // 預先算出 bucket 最深幾層，決定畫面高度
      depth = 1;
      let cur = vs.slice();
      for (let p = 0, exp = 1; p < D; p++, exp *= R) {
        const cnt = new Array(R).fill(0);
        cur.forEach((v) => cnt[Math.floor(v / exp) % R]++);
        depth = Math.max(depth, ...cnt);
        cur = passBy(cur, exp, R, stable);
      }
      const sp = Math.min(68, Math.floor(620 / Math.max(1, R - 1)));
      bw = Math.min(50, sp - 6);
      bx = (b) => 120 + b * sp;
      A = vs.map((v, i) => ({ id: "e" + i, v, orig: i }));
      bins = Array.from({ length: R }, () => []);
      records = []; recHead = "每一趟結束時的陣列"; P = -1;
      header = `LSD radix sort · n = ${n}，基數 r = ${R}，d = ${D} 位` + (stable ? "" : " · 反例：放到 bucket 前端");
      const r = new Recorder();
      if (detail && (n + 2) * D > 46) detail = false;
      r.push(rFrame(`初始陣列。最大值 ${mx} 寫成 ${R} 進位是 ${digitStr(mx, R, D)}，共 <b>d = ${D} 位</b>，所以要做 ${D} 趟；位數不足的數字前面補 0（看下方的${R === 10 ? "各位數" : R + " 進位"}）。LSD 從<b>最低位</b>開始，每一趟依那一位分到 ${R} 個 bucket，再依 bucket 0～${DIG[R - 1]} 收集。` + (detail ? "" : "（這次只顯示每一趟分配完與收集完的畫面。）"), ln("void radixSortBins("), {}));
      let exp = 1;
      for (let p = 0; p < D; p++, exp *= R) {
        P = p;
        bins = Array.from({ length: R }, () => []);
        if (detail) r.push(rFrame(`<b>第 ${p + 1} 趟</b>：看${passName(p, R)}（下方方括號裡的那一位），先清空所有 bucket。`, [ln("pass < d; pass++"), ln("size[b] = 0")], { phase: `第 ${p + 1} 趟：${R === 10 ? passName(p, R) : "第 " + (p + 1) + " 位"}` }));
        for (let i = 0; i < n; i++) {
          const e = A[i], b = Math.floor(e.v / exp) % R;
          if (stable) bins[b].push(e); else bins[b].unshift(e);
          A[i] = null;
          if (detail) {
            const nb = bins[b].length;
            r.push(rFrame(`a[${i}] = ${e.v}：${passName(p, R)}是 ${DIG[b]}（${e.v} / ${exp} % ${R} = ${b}），` + (stable
              ? `放到 bucket ${DIG[b]} 的<b>尾端</b>` + (nb > 1 ? `，排在先進來的 ${bins[b].slice(0, -1).map((x) => x.v).join("、")} 後面（保持上一趟的先後）。` : "。")
              : `反例：放到 bucket ${DIG[b]} 的<b>前端</b>` + (nb > 1 ? `，插到先進來的 ${bins[b].slice(1).map((x) => x.v).join("、")} 前面，上一趟排好的先後被顛倒了。` : "。")),
              [ln("int b = a[i] / exp % r;"), ln("bin[b * n + size[b]++] = a[i];")], { bk: b, newE: e.id, cur: null, phase: `第 ${p + 1} 趟：分配`, aState: () => "default" }));
          }
        }
        if (!detail) r.push(rFrame(`第 ${p + 1} 趟分配完成：每個數依${passName(p, R)}進入 bucket，同一個 bucket 由上往下就是` + (stable ? "原本在陣列中的先後。" : "反例中被顛倒的先後。"), ln("bin[b * n + size[b]++] = a[i];"), { phase: `第 ${p + 1} 趟：分配` }));
        // 收集
        let k = 0;
        bins.forEach((bk) => bk.forEach((e) => { A[k++] = e; }));
        bins = Array.from({ length: R }, () => []);
        const arr = A.map((e) => e.v);
        const lowSorted = arr.every((v, q) => q === 0 || (arr[q - 1] % (exp * R)) <= (v % (exp * R)));
        records.push({ text: `第 ${p + 1} 趟（${R === 10 ? passName(p, R) : "第 " + (p + 1) + " 位"}）後：${arr.join(", ")}` });
        r.push(rFrame(`收集：bucket 0 到 ${DIG[R - 1]} 依序倒回 a[ ]，得到 ${arr.join(" ")}。` + (stable
          ? (p < D - 1 ? `現在只看<b>最低 ${p + 1} 位</b>已經由小到大（${arr.map((v) => digitStr(v, R, D).slice(D - 1 - p)).join(" ")}），下一趟看更高一位。` : `最高位也排好了，${D} 趟結束。`)
          : (lowSorted ? "" : "反例：最低幾位已經不是由小到大了。")), ln("a[k++] = bin[b * n + j]"), { phase: `第 ${p + 1} 趟：收集`, aState: () => "visited" }));
      }
      P = -1;
      const arr = A.map((e) => e.v);
      const bad = new Set();
      for (let q = 1; q < n; q++) if (arr[q - 1] > arr[q]) { bad.add(q - 1); bad.add(q); }
      r.push(rFrame(bad.size
        ? `結果 ${arr.join(" ")} <b>沒有排好</b>（紅色）。每一趟只看一位，相同位數字的元素必須保持上一趟的先後，前面幾趟排好的低位才不會被打亂；放到前端等於每趟都把同 bucket 的順序反過來。`
        : `排序完成：${arr.join(" ")}。共 ${D} 趟，每趟分配 n = ${n} 次、掃 r = ${R} 個 bucket，總時間 O(d(n + r)) = O(${D} × (${n} + ${R}))。整個過程<b>沒有比較任何兩個 key</b>。`, null,
        { aState: (q) => (bad.has(q) ? "removed" : "found") }));
      return r.frames;
    }

    // ---------- 主程式 ----------
    function run(vs, detail) {
      player.setCode(CODE[mode]);
      if (mode === "count") {
        const f = runCount(vs, detail);
        player.resize(W, CREC + records.length * RG);
        return f;
      }
      const f = runRadix(vs, detail);
      player.resize(W, BY0 + (depth - 1) * BS + 62 + Math.max(1, records.length) * RG);
      return f;
    }

    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入要排序的非負整數，用空白或逗號分隔。";
      const v = toks.map(Number);
      if (v.some((x) => !Number.isInteger(x))) return "只能輸入整數（不能有小數或文字）。";
      if (v.some((x) => x < 0)) return "這裡的做法假設 key 是非負整數；有負數時要先整體加上偏移量（見講解）。";
      if (toks.length > MAXN[mode]) return `${mode === "count" ? "Counting sort" : "Radix sort"} 最多 ${MAXN[mode]} 個數字，畫面才放得下（你輸入了 ${toks.length} 個）。`;
      if (mode === "count" && Math.max(...v) >= MAXK) return `Counting sort 的 count 陣列長度是 最大值 + 1，這裡只畫得下值 0～${MAXK - 1}（你的最大值是 ${Math.max(...v)}）。值很大時正好說明 counting sort 不划算，可以切到 radix sort。`;
      if (mode === "radix" && Math.max(...v) > LIMIT[base]) return `基數 ${base} 時數字最大 ${LIMIT[base]}（最多 ${numDigits(LIMIT[base], base)} 位，畫面才放得下），你的最大值是 ${Math.max(...v)}。`;
      return v;
    }
    function error(msg) {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      n = 0; A = []; B = []; C = []; K = 0; records = []; bins = Array.from({ length: R }, () => []); depth = 1;
      header = mode === "count" ? "Counting sort" : `LSD radix sort · 基數 ${base}`;
      player.setCode(CODE[mode]);
      player.resize(W, 200);
      R = base; bx = (b) => 120 + b * 40; bw = 34; bins = Array.from({ length: R }, () => []);
      const fr = mode === "count" ? cFrame(`${iconHTML("alert")} ${esc(msg)}`, null) : rFrame(`${iconHTML("alert")} ${esc(msg)}`, null);
      player.load([fr], { autoplay: false });
    }
    function go(action, autoplay = true) {
      lastAction = action;
      const v = parse(input.value);
      if (typeof v === "string") return error(v);
      player.load(run(v, action === "detail"), { autoplay });
    }

    const input = ui.input(player, { placeholder: "例如 3 1 4 1 5", value: "3 1 4 1 5 0 3 2", width: 210 });
    ui.button(player, "逐步排序", () => go("detail"));
    const passBtn = ui.button(player, "", () => go("pass"));
    const modeBtn = ui.button(player, "", () => {
      mode = mode === "count" ? "radix" : "count";
      input.value = mode === "count" ? "3 1 4 1 5 0 3 2" : (base === 10 ? "312 256 19 713 44 608 210 909" : "27 5 18 30 9 22 14 3");
      sync(); go(lastAction, false);
    }, "ghost");
    const baseBtn = ui.button(player, "", () => {
      base = BASES[(BASES.indexOf(base) + 1) % BASES.length];
      if (mode !== "radix") mode = "radix";
      const v = parse(input.value);
      if (typeof v === "string") input.value = base === 10 ? "312 256 19 713 44 608 210 909" : "27 5 18 30 9 22 14 3";
      sync(); go(lastAction, false);
    }, "ghost");
    const stabBtn = ui.button(player, "", () => { stable = !stable; sync(); go(lastAction, false); }, "ghost");
    function sync() {
      modeBtn.textContent = "做法：" + (mode === "count" ? "Counting" : "LSD radix");
      baseBtn.textContent = "基數：" + (base === 10 ? "10" : base + "（2^" + Math.log2(base) + "）");
      stabBtn.textContent = "放法：" + (stable ? "穩定" : "不穩定（反例）");
      passBtn.textContent = mode === "count" ? "每個階段" : "每趟結果";
    }
    sync();
    const ex = (m, v, b) => () => { mode = m; if (b) base = b; input.value = v; sync(); go(lastAction); };
    ui.button(player, "例：計數有重複", ex("count", "4 2 4 0 2 4 1", null), "ghost");
    ui.button(player, "例：LSD 考古題", ex("radix", "642 374 73 29 284 252", 10), "ghost");
    ui.button(player, "例：位數不同", ex("radix", "9 7 15 6 11 4 22 119", 10), "ghost");
    ui.button(player, "例：基數 4", ex("radix", "27 5 18 30 9 22 14 3", 4), "ghost");
    ui.button(player, "隨機", () => {
      const k = 6 + Math.floor(Math.random() * 4), v = [];
      const top = mode === "count" ? MAXK : Math.min(LIMIT[base], 999) + 1;
      for (let t = 0; t < k; t++) v.push(Math.floor(Math.random() * top));
      input.value = v.join(" "); go(lastAction);
    }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && go(lastAction));

    // 初始示範：counting sort 逐步
    const demo = run(parse(input.value), true);
    demo[0].caption = iconHTML("play") + " 按播放看 <b>Counting sort</b>：先數每個值出現幾次，再累加成「≤ v 的個數」，最後由後往前把每個元素放進輸出陣列 b[ ]。按「做法」切到 LSD radix sort，看每一位一趟的 bucket 分配與收集；「放法」可以切成不穩定的反例。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================

  // 圖 1：counting sort 的三個陣列
  figure("radix-sort-counting-phases", () => {
    const a = [3, 1, 4, 1, 5, 0, 3, 2], tag = ["a", "a", "", "b", "", "", "b", ""];
    const k = 6, nodes = [], labels = [], edges = [];
    const X = (i) => 170 + i * 52;
    const cnt = new Array(k).fill(0); a.forEach((v) => cnt[v]++);
    const pre = cnt.slice(); for (let v = 1; v < k; v++) pre[v] += pre[v - 1];
    const out = a.map((v, i) => ({ v, t: tag[i] })).sort((p, q) => p.v - q.v);
    const row = (pfx, y, vals, state, subs) => vals.forEach((v, i) => nodes.push({ id: pfx + i, label: v, sub: subs ? subs[i] : "", shape: "box", x: X(i), y, w: 42, h: 32, state }));
    a.forEach((_, i) => labels.push({ id: "ia" + i, x: X(i), y: 22, text: String(i) }));
    row("a", 50, a, "default", tag);
    for (let v = 0; v < k; v++) labels.push({ id: "iv" + v, x: X(v), y: 106, text: "v=" + v });
    row("c", 134, cnt, "active");
    row("p", 196, pre, "compare");
    row("b", 262, out.map((o) => o.v), "found", out.map((o) => o.t));
    labels.push({ id: "la", x: 16, y: 50, text: "a[ ] 輸入", anchor: "start", cls: "strong" });
    labels.push({ id: "lc", x: 16, y: 134, text: "1. 計數", anchor: "start", cls: "strong" });
    labels.push({ id: "lp", x: 16, y: 196, text: "2. 累加", anchor: "start", cls: "strong" });
    labels.push({ id: "lb", x: 16, y: 262, text: "3. b[ ] 輸出", anchor: "start", cls: "strong" });
    labels.push({ id: "n1", x: 500, y: 134, text: "值 v 出現幾次", anchor: "start" });
    labels.push({ id: "n2", x: 500, y: 196, text: "值 ≤ v 的有幾個", anchor: "start" });
    labels.push({ id: "n3", x: 320, y: 312, text: "≤ 3 的有 6 個 → 兩個 3 放在 b[4]、b[5]，a 仍在 b 前", cls: "strong" });
    edges.push({ from: "p3", to: "b5", directed: true, state: "active" });
    return { width: 640, height: 330, nodes, labels, edges };
  });

  // 圖 2：LSD 每一趟的結果
  figure("radix-sort-lsd-passes", () => {
    const start = [418, 72, 305, 641, 23, 590, 137, 206];
    const cols = [start];
    for (let p = 0, e = 1; p < 3; p++, e *= 10) cols.push(passBy(cols[p], e, 10));
    const nodes = [], labels = [];
    const X = (c) => 80 + c * 160, Y = (i) => 62 + i * 34;
    const title = ["輸入", "第 1 趟：個位", "第 2 趟：十位", "第 3 趟：百位"];
    cols.forEach((col, c) => {
      labels.push({ id: "t" + c, x: X(c), y: 22, text: title[c], cls: "strong" });
      col.forEach((v, i) => {
        const s = String(v).padStart(3, "0");
        nodes.push({ id: `n${c}_${i}`, label: c === 0 ? s : (c === 1 ? s.slice(0, 2) + "[" + s[2] + "]" : c === 2 ? s[0] + "[" + s[1] + "]" + s[2] : "[" + s[0] + "]" + s.slice(1)), shape: "box", x: X(c), y: Y(i), w: 92, h: 28, state: c === 3 ? "found" : "default" });
      });
    });
    labels.push({ id: "f1", x: X(1), y: Y(8) + 4, text: "最低 1 位已排好" });
    labels.push({ id: "f2", x: X(2), y: Y(8) + 4, text: "最低 2 位已排好" });
    labels.push({ id: "f3", x: X(3), y: Y(8) + 4, text: "全部排好" });
    return { width: 640, height: Y(8) + 24, nodes, labels };
  });

  // 圖 3：每一位不用穩定排序的反例
  figure("radix-sort-stability", () => {
    const start = [31, 24, 33, 22];
    const p1 = passBy(start, 1, 10);              // 31 22 33 24
    const ok = passBy(p1, 10, 10, true), bad = passBy(p1, 10, 10, false);
    const nodes = [], labels = [];
    const X = (i) => 70 + i * 58;
    const row = (pfx, x0, y, vals, st) => vals.forEach((v, i) => nodes.push({ id: pfx + i, label: v, shape: "box", x: x0 + X(i), y, w: 48, h: 30, state: typeof st === "function" ? st(v, i) : st }));
    row("s", 0, 46, start, "default");
    row("p", 0, 116, p1, "visited");
    row("o", 0, 200, ok, "found");
    row("b", 330, 200, bad, (v, i) => (i > 0 && bad[i - 1] > v) || (i < bad.length - 1 && v > bad[i + 1]) ? "removed" : "default");
    labels.push({ id: "l0", x: 300, y: 46, text: "輸入", anchor: "start", cls: "strong" });
    labels.push({ id: "l1", x: 300, y: 116, text: "第 1 趟（個位）後", anchor: "start", cls: "strong" });
    labels.push({ id: "l1b", x: 300, y: 138, text: "個位：1 2 3 4 已排好", anchor: "start" });
    labels.push({ id: "lo", x: 70 + 87, y: 244, text: "第 2 趟用穩定排序：正確", cls: "strong" });
    labels.push({ id: "lb", x: 330 + 70 + 87, y: 244, text: "第 2 趟不穩定：個位順序被打亂", cls: "warn" });
    labels.push({ id: "lt", x: 16, y: 170, text: "第 2 趟（十位）：同樣十位的數必須維持第 1 趟的先後", anchor: "start" });
    return { width: 640, height: 266, nodes, labels };
  });

  // 圖 4：MSD radix sort 先分 bucket 再各自遞迴
  figure("radix-sort-msd", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push({ id: "root", label: "418 72 305 641 23 590 137 206", shape: "box", x: 320, y: 30, w: 300, h: 30, state: "default" });
    const top = [["0", "072 023"], ["1", "137"], ["2", "206"], ["3", "305"], ["4", "418"], ["5", "590"], ["6", "641"]];
    const X = (i) => 70 + i * 83;
    top.forEach(([d, t], i) => {
      nodes.push({ id: "b" + d, label: t, shape: "box", x: X(i), y: 112, w: d === "0" ? 78 : 50, h: 28, state: d === "0" ? "active" : "found" });
      labels.push({ id: "bl" + d, x: X(i), y: 144, text: "百位 " + d });
      edges.push({ from: "root", to: "b" + d });
    });
    nodes.push({ id: "c2", label: "023", shape: "box", x: 40, y: 214, w: 50, h: 28, state: "found" });
    nodes.push({ id: "c7", label: "072", shape: "box", x: 104, y: 214, w: 50, h: 28, state: "found" });
    labels.push({ id: "cl2", x: 40, y: 246, text: "十位 2" });
    labels.push({ id: "cl7", x: 104, y: 246, text: "十位 7" });
    edges.push({ from: "b0", to: "c2" }, { from: "b0", to: "c7" });
    labels.push({ id: "n1", x: 180, y: 204, text: "只有 1 個元素的 bucket 不用再分（綠色）；", anchor: "start" });
    labels.push({ id: "n2", x: 180, y: 226, text: "百位 0 的 bucket 有 2 個，遞迴看十位", anchor: "start" });
    labels.push({ id: "n3", x: 320, y: 284, text: "由左到右讀出：23 72 137 206 305 418 590 641", cls: "strong" });
    return { width: 640, height: 302, nodes, edges, labels };
  });
})();
