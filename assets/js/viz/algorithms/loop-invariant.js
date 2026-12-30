/* =====================================================================
   Loop Invariants and Correctness（迴圈不變量與正確性）的視覺化
   - loop-invariant-lab : 三種演算法 × 正確版／錯誤版
       Insertion Sort（錯誤版：外圈上界少一格 → 終止步驟推不出結論）
       Binary Search（錯誤版：hi = mid → variant 不變，死迴圈）
       Lomuto Partition（錯誤版：i 從 lo 開始 → 初始化就不成立）
     每一圈開始時用分組色標出不變量涉及的區間，並實際檢查不變量是否成立
   - 靜態圖：檢查點、insertion sort 區間、二分搜尋候選範圍、Lomuto 四個區間
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/loop-invariant.c 原封不動取出（.work/gen_code.py 產生）
  /*CODE-BEGIN*/
  const CODE = {
    insertionSort: [
      "void insertionSort(int a[], int n) {",
      "  for (int i = 1; i < n; i++) {   /* 不變量：a[0..i-1] 已排序，且是原本的前 i 個元素 */",
      "    int key = a[i];",
      "    int j = i - 1;",
      "    while (j >= 0 && a[j] > key) {  /* 內圈：a[j+1..i] 都 > key */",
      "      a[j + 1] = a[j];",
      "      j--;",
      "    }",
      "    a[j + 1] = key;",
      "  }",
      "}"
    ],
    insertionSortBuggy: [
      "void insertionSortBuggy(int a[], int n) {",
      "  for (int i = 1; i < n - 1; i++) {   /* 錯：結束時 i = n - 1，不變量只保證 a[0..n-2] */",
      "    int key = a[i];",
      "    int j = i - 1;",
      "    while (j >= 0 && a[j] > key) {",
      "      a[j + 1] = a[j];",
      "      j--;",
      "    }",
      "    a[j + 1] = key;",
      "  }",
      "}"
    ],
    binarySearch: [
      "int binarySearch(const int a[], int n, int x) {",
      "  int lo = 0, hi = n - 1;",
      "  while (lo <= hi) {              /* 不變量：x 若在 a 裡，一定在 a[lo..hi]；variant：hi - lo + 1 */",
      "    int mid = lo + (hi - lo) / 2;",
      "    if (a[mid] == x)",
      "      return mid;",
      "    else if (a[mid] < x)",
      "      lo = mid + 1;                 /* a[lo..mid] 都 < x，可以丟掉 */",
      "    else",
      "      hi = mid - 1;                 /* a[mid..hi] 都 > x，可以丟掉 */",
      "  }",
      "  return -1;                      /* lo > hi：範圍空了，x 不在陣列裡 */",
      "}"
    ],
    binarySearchBuggy: [
      "int binarySearchBuggy(const int a[], int n, int x) {",
      "  int lo = 0, hi = n - 1;",
      "  while (lo <= hi) {",
      "    int mid = lo + (hi - lo) / 2;",
      "    if (a[mid] == x)",
      "      return mid;",
      "    else if (a[mid] < x)",
      "      lo = mid + 1;",
      "    else",
      "      hi = mid;                     /* 錯：不變量仍成立，但 variant 可能不變 */",
      "  }",
      "  return -1;",
      "}"
    ],
    lomutoPartition: [
      "int lomutoPartition(int a[], int lo, int hi) {",
      "  int pivot = a[hi];",
      "  int i = lo - 1;                 /* a[lo..i] 是 <= pivot 區，一開始是空的 */",
      "  for (int j = lo; j < hi; j++) { /* 不變量：a[lo..i] <= pivot、a[i+1..j-1] > pivot、a[hi] = pivot */",
      "    if (a[j] <= pivot) {",
      "      i++;",
      "      swap(&a[i], &a[j]);",
      "    }",
      "  }",
      "  swap(&a[i + 1], &a[hi]);        /* 結束時 j = hi：把 pivot 放到兩區中間 */",
      "  return i + 1;",
      "}"
    ],
    lomutoPartitionBuggy: [
      "int lomutoPartitionBuggy(int a[], int lo, int hi) {",
      "  int pivot = a[hi];",
      "  int i = lo;                     /* 錯：初始化時不變量就不成立 */",
      "  for (int j = lo + 1; j < hi; j++) {",
      "    if (a[j] <= pivot) {",
      "      i++;",
      "      swap(&a[i], &a[j]);",
      "    }",
      "  }",
      "  swap(&a[i + 1], &a[hi]);",
      "  return i + 1;",
      "}"
    ]
  };
  /*CODE-END*/

  const ln = (code, s) => code.findIndex((l) => l.includes(s)) + 1;

  // ---------- 版面 ----------
  const W = 640, H = 300, BY = 172, BW = 56, BH = 46, STEP = 66;
  const xOf = (n) => (k) => W / 2 + (k - (n - 1) / 2) * STEP;

  /** 畫一列陣列：cells[k] = { v, tone, state }；ptrs = { 名稱: 索引 }；regions = [{ from, to, text }] */
  function arrayFrame(o) {
    const n = o.cells.length, X = xOf(n);
    const nodes = [], labels = [], pointers = [];
    o.cells.forEach((c, k) => {
      nodes.push({ id: "c" + (c.id != null ? c.id : k), label: String(c.v), shape: "box", x: X(k), y: BY, w: BW, h: BH, state: c.state || "default", tone: c.tone });
      labels.push({ id: "ix" + k, x: X(k), y: BY + BH / 2 + 18, text: String(k) });
    });
    // 同一格有好幾個指標時合併成一個標籤，避免重疊
    const at = {};
    Object.keys(o.ptrs || {}).forEach((name) => {
      const k = o.ptrs[name];
      (at[k] = at[k] || []).push(name);
    });
    Object.keys(at).forEach((k) => {
      const names = at[k].join(" = ");
      pointers.push({ id: "p" + at[k][0], label: names, x: X(Number(k)), y: BY - BH / 2 - 6, dir: "up", state: o.ptrState || "compare" });
    });
    // 區間名稱：相鄰的短區間文字會撞在一起，撞到就往下移一列
    const placed = [];
    const textW = (t) => [...t].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? 13 : 7.5), 0);
    (o.regions || []).forEach((r, idx) => {
      if (r.from > r.to) return;
      const x = (X(r.from) + X(r.to)) / 2, w = textW(r.text);
      let row = 0;
      while (placed.some((q) => q.row === row && Math.abs(q.x - x) < (q.w + w) / 2 + 8)) row++;
      placed.push({ x, w, row });
      labels.push({ id: "rg" + idx, x, y: BY + BH / 2 + 46 + row * 18, text: r.text, cls: r.warn ? "warn" : "" });
    });
    labels.push({ id: "inv", x: W / 2, y: 26, text: o.inv, cls: "strong" });
    if (o.status) labels.push({ id: "st", x: W / 2, y: 54, text: o.status, cls: o.ok === false ? "warn" : "strong" });
    if (o.extra) labels.push({ id: "ex", x: W / 2, y: H - 14, text: o.extra, cls: o.extraWarn ? "warn" : "" });
    return { nodes, labels, pointers, caption: o.caption, line: o.line };
  }

  const range = (a, b) => (a <= b ? `a[${a}..${b}]` : "空範圍");

  // ================= Insertion Sort =================
  function runInsertion(input, buggy) {
    const code = buggy ? CODE.insertionSortBuggy : CODE.insertionSort;
    const L = (s) => ln(code, s);
    const a = input.map((v, k) => ({ v, id: k }));
    const n = a.length, orig = input.slice();
    const r = new Recorder();
    const INV = "不變量：a[0..i−1] 已排序，且是原本的前 i 個元素";
    const upper = buggy ? n - 1 : n;
    const check = (i) => {
      const pre = a.slice(0, i).map((o) => o.v);
      let sorted = true;
      for (let k = 1; k < i; k++) if (pre[k - 1] > pre[k]) sorted = false;
      const same = pre.slice().sort((x, y) => x - y).join() === orig.slice(0, i).sort((x, y) => x - y).join();
      return sorted && same;
    };
    const cells = (i, st) => a.map((o, k) => ({ v: o.v, id: o.id, tone: k < i ? "g1" : "g6", state: (st && st[k]) || "default" }));
    const regions = (i) => [{ from: 0, to: i - 1, text: "已排序區" }, { from: i, to: n - 1, text: "未處理區" }];

    r.push(arrayFrame({ cells: cells(1), ptrs: { i: 1 }, regions: regions(1), inv: INV, status: "Initialization：i = 1，a[0..0] 只有一個元素",
      caption: `<b>初始化</b>：i = 1 時 a[0..0] 只有 ${a[0].v} 一個元素，一個元素一定是排好的，而且就是原本的 a[0]，不變量成立。`, line: L("for (int i = 1;") }));
    for (let i = 1; i < upper; i++) {
      const key = a[i];
      let j = i - 1;
      const moved = [];
      while (j >= 0 && a[j].v > key.v) { moved.push(a[j].v); a[j + 1] = a[j]; j--; }
      a[j + 1] = key;
      const st = {};
      for (let k = j + 2; k <= i; k++) st[k] = "active";
      st[j + 1] = "new";
      const ok = check(i + 1);
      const why = moved.length
        ? `比 key = ${key.v} 大的 ${moved.join("、")}${moved.length > 1 ? " 各" : " "}往右移一格，key 放進 a[${j + 1}]`
        : `a[${i - 1}] = ${a[i - 1].v} ≤ key = ${key.v}，key 原地不動`;
      r.push(arrayFrame({ cells: cells(i + 1, st), ptrs: { i: i + 1 }, regions: regions(i + 1), inv: INV,
        status: `Maintenance：i 由 ${i} 變成 ${i + 1}，不變量${ok ? "成立" : "被破壞"}`, ok,
        extra: `key = ${key.v}；variant n − i = ${n - i - 1}`,
        caption: `<b>維持</b>：這圈開始時 a[0..${i - 1}] 已排序。${why}，左邊都 ≤ key、右邊都 &gt; key，所以 a[0..${i}] 仍然排好，而且只是重新排列原本的前 ${i + 1} 個元素。i 加 1 後不變量對新的 i = ${i + 1} 成立。`,
        line: L("a[j + 1] = key;") }));
    }
    // 終止
    if (!buggy) {
      r.push(arrayFrame({ cells: a.map((o) => ({ v: o.v, id: o.id, tone: "g1", state: "found" })), ptrs: { i: n }, regions: [{ from: 0, to: n - 1, text: "已排序區 = 整個陣列" }], inv: INV,
        status: `Termination：i = ${n} = n，迴圈結束`, extra: "不變量 + (i = n) ⇒ a[0..n−1] 已排序",
        caption: `<b>終止</b>：條件 i &lt; n 不成立時 i = ${n}，代入不變量得到「a[0..${n - 1}] 已排序且是原本的全部元素」，正好是我們要的後置條件。variant n − i 每圈減 1，所以迴圈一定會停。`, line: L("for (int i = 1;") }));
    } else {
      const last = n - 1;
      let sortedAll = true;
      for (let k = 1; k < n; k++) if (a[k - 1].v > a[k].v) sortedAll = false;
      const st = {};
      if (!sortedAll) st[last] = "removed";
      r.push(arrayFrame({ cells: cells(n - 1, st), ptrs: { i: n - 1 }, regions: [{ from: 0, to: n - 2, text: "已排序區" }, { from: last, to: last, text: "沒處理到", warn: true }], inv: INV,
        status: `Termination：i = ${n - 1} = n − 1 就停了`, ok: false,
        extra: sortedAll ? "這組輸入剛好看不出錯，換一組最後一個比較小的試試" : `a[${last}] = ${a[last].v} 不在正確位置`, extraWarn: !sortedAll,
        caption: `<b>錯誤版壞在終止步驟</b>：條件寫成 i &lt; n − 1，結束時 i = ${n - 1}。每一圈的不變量都成立，但代入 i = n − 1 只得到「a[0..${n - 2}] 已排序」，推不出整個陣列已排序；最後一個元素 ${a[last].v} 從來沒有被插入。${sortedAll ? "這組輸入剛好本來就在對的位置，所以結果看起來是對的——測試沒抓到不代表程式正確。" : ""}`,
        line: L("for (int i = 1;") }));
    }
    return r.frames;
  }

  // ================= Binary Search =================
  function runBinary(input, x, buggy) {
    const code = buggy ? CODE.binarySearchBuggy : CODE.binarySearch;
    const L = (s) => ln(code, s);
    const a = input.slice().sort((p, q) => p - q);
    const n = a.length;
    const r = new Recorder();
    const where = a.indexOf(x);
    const INV = "不變量：x 若在陣列裡，一定在 a[lo..hi]";
    const holds = (lo, hi) => where < 0 || a.some((v, k) => v === x && k >= lo && k <= hi);
    const cells = (lo, hi, st) => a.map((v, k) => ({ v, tone: k >= lo && k <= hi ? "g1" : undefined, state: (st && st[k]) || (k >= lo && k <= hi ? "default" : "muted") }));
    const regions = (lo, hi) => [{ from: 0, to: lo - 1, text: "< x，已排除" }, { from: lo, to: hi, text: "候選範圍" }, { from: hi + 1, to: n - 1, text: "> x，已排除" }];
    const sortedNote = input.join() === a.join() ? "" : "（二分搜尋的前置條件是陣列已排序，已先幫你排好）";
    let lo = 0, hi = n - 1, round = 0;
    r.push(arrayFrame({ cells: cells(lo, hi), ptrs: { lo, hi }, regions: regions(lo, hi), inv: INV, status: `Initialization：lo = 0、hi = ${n - 1}，範圍是整個陣列`,
      extra: `x = ${x}；variant hi − lo + 1 = ${hi - lo + 1}`,
      caption: `<b>初始化</b>：[lo, hi] = [0, ${n - 1}] 就是整個陣列，x 若存在當然在裡面，不變量成立。${sortedNote}`, line: L("int lo = 0, hi = n - 1;") }));
    const seen = new Set();
    while (lo <= hi) {
      round++;
      const mid = lo + Math.floor((hi - lo) / 2);
      const key = lo + "," + hi;
      if (buggy && seen.has(key)) {
        r.push(arrayFrame({ cells: cells(lo, hi, { [mid]: "removed" }), ptrs: { lo, mid, hi }, regions: regions(lo, hi), inv: INV,
          status: "variant 沒有變小 → 無窮迴圈", ok: false, extra: `lo = hi = ${lo}，a[mid] = ${a[mid]} > x，hi = mid 還是 ${hi}`, extraWarn: true,
          caption: `<b>錯誤版壞在終止</b>：lo = hi = mid = ${mid} 時 a[mid] = ${a[mid]} &gt; x，執行 hi = mid 之後 [lo, hi] 完全沒變，下一圈又是同樣的狀態。不變量一直都成立（x 不在 a[lo..hi] 是因為 x 根本不存在），但 variant hi − lo + 1 停在 1 不再遞減，迴圈永遠不會停。這裡停止模擬。`,
          line: L("hi = mid;") }));
        return r.frames;
      }
      seen.add(key);
      const ok = holds(lo, hi);
      r.push(arrayFrame({ cells: cells(lo, hi, { [mid]: "compare" }), ptrs: { lo, mid, hi }, regions: regions(lo, hi), inv: INV,
        status: `第 ${round} 圈開始：lo = ${lo} ≤ hi = ${hi}，不變量${ok ? "成立" : "被破壞"}`, ok,
        extra: `x = ${x}；variant hi − lo + 1 = ${hi - lo + 1}`,
        caption: `第 ${round} 圈開始：候選範圍 a[${lo}..${hi}] 共 ${hi - lo + 1} 格，${where < 0 ? "x 不在陣列裡，不變量自動成立（前提是假的）" : `x 在 a[${where}]，確實在範圍內`}。mid = ${lo} + (${hi} − ${lo}) / 2 = ${mid}，比較 a[${mid}] = ${a[mid]} 與 x = ${x}。`,
        line: L("int mid = lo + (hi - lo) / 2;") }));
      if (a[mid] === x) {
        r.push(arrayFrame({ cells: cells(lo, hi, { [mid]: "found" }), ptrs: { mid }, regions: [], inv: INV, status: `a[${mid}] = x，回傳 ${mid}`,
          extra: `共比較 ${round} 圈`,
          caption: `a[${mid}] = ${a[mid]} 等於 x，直接回傳 ${mid}。回傳值本身就是證據，這個出口不需要不變量。`, line: L("return mid;") }));
        return r.frames;
      }
      if (a[mid] < x) {
        const nlo = mid + 1;
        r.push(arrayFrame({ cells: cells(nlo, hi, { [mid]: "muted" }), ptrs: { lo: nlo, hi }, regions: regions(nlo, hi), inv: INV, status: `a[${mid}] = ${a[mid]} < x → lo = mid + 1 = ${nlo}`,
          extra: `variant ${hi - lo + 1} → ${hi - nlo + 1}`,
          caption: `<b>維持</b>：a[${mid}] = ${a[mid]} &lt; x，陣列已排序，所以 a[${lo}..${mid}] 全都 &lt; x，${nlo <= hi ? `x 若存在只可能在 a[${nlo}..${hi}]` : "剩下的候選範圍是空的"}。不變量對新的 lo 仍成立，範圍至少少了 1 格。`, line: L("lo = mid + 1;") }));
        lo = nlo;
      } else {
        const nhi = buggy ? mid : mid - 1;
        const same = buggy && nhi === hi;
        r.push(arrayFrame({ cells: cells(lo, nhi, { [mid]: buggy ? "active" : "muted" }), ptrs: { lo, hi: nhi }, regions: regions(lo, nhi), inv: INV,
          status: `a[${mid}] = ${a[mid]} > x → hi = ${buggy ? "mid" : "mid − 1"} = ${nhi}`, ok: same ? false : undefined,
          extra: `variant ${hi - lo + 1} → ${nhi - lo + 1}${same ? "（沒有變小）" : ""}`, extraWarn: same,
          caption: buggy
            ? `a[${mid}] = ${a[mid]} &gt; x，錯誤版寫 hi = mid：a[${mid}] 已經比過、明明可以丟掉卻留在範圍裡。不變量還是成立，但範圍${same ? "<b>完全沒有變小</b>" : `只從 ${hi - lo + 1} 格變成 ${nhi - lo + 1} 格`}。`
            : `<b>維持</b>：a[${mid}] = ${a[mid]} &gt; x，所以 a[${mid}..${hi}] 全都 &gt; x，${lo <= nhi ? `x 若存在只可能在 a[${lo}..${nhi}]` : "剩下的候選範圍是空的"}。不變量仍成立，範圍至少少了 1 格。`,
          line: L(buggy ? "hi = mid;" : "hi = mid - 1;") }));
        hi = nhi;
      }
    }
    r.push(arrayFrame({ cells: cells(lo, hi), ptrs: { hi, lo }, regions: regions(lo, hi), inv: INV, status: `Termination：lo = ${lo} > hi = ${hi}，範圍空了`,
      extra: "不變量 + 範圍為空 ⇒ x 不在陣列裡",
      caption: `<b>終止</b>：lo &gt; hi，候選範圍 [${lo}, ${hi}] 是空的。不變量說「x 若存在一定在範圍裡」，範圍裡沒有東西，所以 x 不存在，回傳 −1 是對的。每圈 variant 至少減 1，最多 ⌊log₂ n⌋ + 1 = ${Math.floor(Math.log2(n)) + 1} 圈就會走到這裡。`,
      line: L("return -1;") }));
    return r.frames;
  }

  // ================= Lomuto Partition =================
  function runLomuto(input, buggy) {
    const code = buggy ? CODE.lomutoPartitionBuggy : CODE.lomutoPartition;
    const L = (s) => ln(code, s);
    const a = input.map((v, k) => ({ v, id: k }));
    const n = a.length, lo = 0, hi = n - 1, pivot = a[hi].v;
    const r = new Recorder();
    const INV = "不變量：a[lo..i] ≤ pivot、a[i+1..j−1] > pivot、a[hi] = pivot";
    const toneOf = (k, i, j) => (k === hi ? undefined : k <= i ? "g1" : k < j ? "g2" : "g6");
    const bad = (i, j) => {
      const b = {};
      for (let k = lo; k <= i; k++) if (a[k].v > pivot) b[k] = "removed";
      for (let k = i + 1; k < j; k++) if (a[k].v <= pivot) b[k] = "removed";
      return b;
    };
    const cells = (i, j, st) => a.map((o, k) => ({ v: o.v, id: o.id, tone: toneOf(k, i, j), state: (st && st[k]) || (k === hi ? "active" : "default") }));
    const regions = (i, j) => [{ from: lo, to: i, text: "≤ pivot" }, { from: i + 1, to: j - 1, text: "> pivot" }, { from: j, to: hi - 1, text: "未處理" }, { from: hi, to: hi, text: "pivot" }];
    let i = buggy ? lo : lo - 1;
    const j0 = buggy ? lo + 1 : lo;
    {
      const b = bad(i, j0), ok = Object.keys(b).length === 0;
      r.push(arrayFrame({ cells: cells(i, j0, b), ptrs: { i, j: j0 }, regions: regions(i, j0), inv: INV,
        status: `Initialization：i = ${i}、j = ${j0}，${ok ? "不變量成立" : "不變量被破壞"}`, ok,
        extra: `pivot = a[hi] = ${pivot}`,
        caption: buggy
          ? (ok ? `<b>錯誤版</b>：i 從 lo 開始，等於沒有檢查就宣稱 a[0] = ${a[0].v} ≤ pivot。這組輸入剛好 a[0] ≤ ${pivot}，錯誤沒有被觸發；把第一個數改成比 pivot 大試試。`
            : `<b>錯誤版壞在初始化</b>：i 從 lo 開始，等於宣稱 a[0..0] 的 ${a[0].v} ≤ pivot = ${pivot}，但其實 ${a[0].v} &gt; ${pivot}（紅框）。不變量一開始就不成立，後面每一步的「維持」都建立在錯的前提上。`)
          : `<b>初始化</b>：i = lo − 1 = −1、j = lo = 0，「≤ pivot 區」a[0..−1] 和「&gt; pivot 區」a[0..−1] 都是空的，空集合的性質自動成立；pivot = a[hi] = ${pivot}。`,
        line: L(buggy ? "int i = lo;" : "int i = lo - 1;") }));
    }
    for (let j = j0; j < hi; j++) {
      const goLeft = a[j].v <= pivot;
      r.push(arrayFrame({ cells: cells(i, j, Object.assign({ [j]: "compare" }, bad(i, j))), ptrs: { i, j }, regions: regions(i, j), inv: INV,
        status: `j = ${j}：a[j] = ${a[j].v} ${goLeft ? "≤" : ">"} pivot = ${pivot}`,
        caption: `比較 a[${j}] = ${a[j].v} 和 pivot = ${pivot}：${goLeft ? "≤ pivot，要併進左區：i 先加 1，再把 a[i] 和 a[j] 交換。" : "&gt; pivot，直接留在原地，只要 j 加 1，「&gt; pivot 區」就往右長一格。"}`,
        line: L("if (a[j] <= pivot) {") }));
      if (goLeft) { i++; [a[i], a[j]] = [a[j], a[i]]; }
      const b = bad(i, j + 1), ok = Object.keys(b).length === 0;
      const st = Object.assign({}, goLeft ? { [i]: "new" } : {}, b);
      r.push(arrayFrame({ cells: cells(i, j + 1, st), ptrs: { i, j: j + 1 }, regions: regions(i, j + 1), inv: INV,
        status: `Maintenance：j 變成 ${j + 1}，不變量${ok ? "成立" : "仍不成立"}`, ok,
        extra: `variant hi − j = ${hi - j - 1}`,
        caption: (goLeft
          ? (i === j
            ? `i 變成 ${i}，這時「&gt; pivot 區」是空的，a[i] 就是 a[j] 自己，交換不改變陣列，左區多了 ${a[i].v} 這一格。`
            : `i 變成 ${i}，交換後 a[${i}] = ${a[i].v} ≤ pivot 接在左區尾端；原本的 a[${i}] 是「&gt; pivot 區」的第一個，被換到 a[${j}]，正好成為那一區的最後一格。`)
          : `「&gt; pivot 區」變成 ${range(i + 1, j)}。`) + (ok ? " 四個區間的性質都保持住。" : " 但左區裡有比 pivot 大的數（紅框），這是初始化時就埋下的錯。"),
        line: goLeft ? L("swap(&a[i], &a[j]);") : L("for (int j = lo") }));
    }
    // 終止：j = hi
    [a[i + 1], a[hi]] = [a[hi], a[i + 1]];
    const p = i + 1;
    let correct = true;
    for (let k = lo; k < p; k++) if (a[k].v > pivot) correct = false;
    for (let k = p + 1; k <= hi; k++) if (a[k].v <= pivot) correct = false;
    const st = {};
    a.forEach((o, k) => { if (k < p && o.v > pivot) st[k] = "removed"; if (k > p && o.v <= pivot) st[k] = "removed"; });
    st[p] = correct ? "found" : "active";
    r.push(arrayFrame({ cells: a.map((o, k) => ({ v: o.v, id: o.id, tone: k < p ? "g1" : k > p ? "g2" : undefined, state: st[k] || "default" })), ptrs: { p }, ptrState: correct ? "found" : "removed",
      regions: [{ from: lo, to: p - 1, text: "≤ pivot" }, { from: p, to: p, text: "pivot" }, { from: p + 1, to: hi, text: "> pivot" }], inv: INV,
      status: correct ? `Termination：j = hi，pivot 換到 a[${p}]` : "結果錯誤：pivot 左邊有比它大的數", ok: correct,
      extra: correct ? "不變量 + (j = hi) ⇒ a[lo..p−1] ≤ a[p] < a[p+1..hi]" : "初始化錯了，終止時推出的結論也不可信", extraWarn: !correct,
      caption: correct
        ? `<b>終止</b>：j = hi 時「未處理區」是空的，整個 a[lo..hi−1] 只剩兩區。把 pivot 和「&gt; pivot 區」的第一格 a[i + 1] 交換，就得到後置條件：${p > 0 ? `a[0..${p - 1}] ≤ ${pivot}` : `pivot 左邊沒有元素`}、${p < hi ? `a[${p + 1}..${hi}] &gt; ${pivot}` : `右邊沒有元素`}，回傳 ${p}。variant hi − j 每圈減 1，一定會停。`
        : `<b>結果錯誤</b>：最後一樣把 pivot 換到 a[${p}]，但 pivot 左邊還留著比它大的數（紅框）。不變量從初始化就不成立，所以「不變量 + 終止條件 ⇒ 正確」這條推論根本用不上。`,
      line: L("swap(&a[i + 1], &a[hi]);") }));
    return r.frames;
  }

  // ================= 播放器 =================
  register("loop-invariant-lab", function (root) {
    const player = new Player(root, {
      title: "Loop Invariant 逐圈檢查",
      width: W, height: H, wide: true,
      code: CODE.insertionSort,
      legend: [["g1", "第 1 區：已排序／候選範圍／≤ pivot"], ["g2", "第 2 區：> pivot"], ["g6", "未處理區"], ["compare", "正在比較"], ["active", "pivot／被移動"], ["new", "剛放進來"], ["removed", "違反不變量"], ["muted", "已排除"], ["found", "完成"]],
    });

    const EX = {
      insertion: ["5 2 4 6 1 3", "8 7 6 5 4 3 2 1", "1 2 3 4 5 6"],
      binary: ["1 3 5 7 9 11 13 15", "1 3 5 7 9 11 13"],
      lomuto: ["2 8 7 1 3 5 6 4", "8 3 6 1 2 7 5", "5 5 5 5"],
    };
    let mode = "insertion", buggy = false;
    const NAMES = { insertion: "Insertion Sort", binary: "Binary Search", lomuto: "Lomuto Partition" };

    const arrIn = ui.input(player, { value: EX.insertion[0], width: 170, placeholder: "數字，空白分隔" });
    const xIn = ui.input(player, { value: "11", width: 52, placeholder: "x" });
    xIn.title = "二分搜尋的目標 x";
    ui.button(player, "執行", () => run());
    const bIns = ui.button(player, "Insertion Sort", () => setMode("insertion"), "ghost");
    const bBin = ui.button(player, "二分搜尋", () => setMode("binary"), "ghost");
    const bLom = ui.button(player, "Lomuto Partition", () => setMode("lomuto"), "ghost");
    const bBug = ui.button(player, "錯誤版本：關", () => { buggy = !buggy; refreshButtons(); run(); }, "ghost");
    const bEx = ui.button(player, "換一個例子", () => {
      const list = EX[mode];
      const k = (list.indexOf(arrIn.value.trim()) + 1) % list.length;
      arrIn.value = list[k];
      if (mode === "binary") xIn.value = k === 0 ? "11" : "4";
      run();
    }, "ghost");
    bEx.title = "輪流載入幾組經典例子";

    function refreshButtons() {
      [[bIns, "insertion"], [bBin, "binary"], [bLom, "lomuto"]].forEach(([b, m]) => b.classList.toggle("primary", m === mode));
      [[bIns, "insertion"], [bBin, "binary"], [bLom, "lomuto"]].forEach(([b, m]) => b.classList.toggle("ghost", m !== mode));
      bBug.textContent = "錯誤版本：" + (buggy ? "開" : "關");
      xIn.disabled = mode !== "binary";
      const key = { insertion: "insertionSort", binary: "binarySearch", lomuto: "lomutoPartition" }[mode] + (buggy ? "Buggy" : "");
      player.setCode(CODE[key]);
    }

    function setMode(m) {
      mode = m;
      arrIn.value = EX[m][0];
      if (m === "binary") xIn.value = buggy ? "4" : "11";
      refreshButtons();
      run();
    }

    function fail(input, msg) {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], labels: [{ id: "err", x: W / 2, y: H / 2, text: msg, cls: "warn" }], caption: iconHTML("alert") + " " + esc(msg), line: null }], { autoplay: false });
    }

    function run(autoplay = true) {
      const toks = arrIn.value.trim().split(/[\s,，]+/).filter(Boolean);
      const vals = toks.map(Number);
      if (!toks.length || vals.some((v) => !Number.isInteger(v) || v < -99 || v > 99)) return fail(arrIn, "請輸入 −99～99 的整數，用空白或逗號分隔");
      if (vals.length < 2 || vals.length > 8) return fail(arrIn, "請輸入 2～8 個數字（畫面放得下的長度）");
      let frames;
      if (mode === "insertion") frames = runInsertion(vals, buggy);
      else if (mode === "lomuto") frames = runLomuto(vals, buggy);
      else {
        const x = ui.int(xIn, { min: -99, max: 99 });
        if (x === null) return fail(xIn, "目標 x 要是 −99～99 的整數");
        frames = runBinary(vals, x, buggy);
      }
      player.load(frames, { autoplay });
    }

    refreshButtons();
    const demo = runInsertion(EX.insertion[0].split(" ").map(Number), false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：Insertion Sort 每一圈結束後檢查不變量。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ================= 靜態圖 =================
  // 圖 1：不變量在每個檢查點成立
  figure("loop-invariant-checkpoints", () => {
    const y = 110, nodes = [], edges = [], labels = [];
    const items = [
      { id: "pre", label: "前置條件", x: 60, shape: "box", w: 92 },
      { id: "c0", label: "I", x: 158 },
      { id: "b1", label: "本體", x: 236, shape: "box", w: 64 },
      { id: "c1", label: "I", x: 314 },
      { id: "b2", label: "本體", x: 392, shape: "box", w: 64 },
      { id: "c2", label: "I", x: 470 },
      { id: "post", label: "後置條件", x: 584, shape: "box", w: 92 },
    ];
    items.forEach((o) => nodes.push({ id: o.id, label: o.label, x: o.x, y, shape: o.shape || "circle", w: o.w, h: 42, r: 20,
      state: o.id.startsWith("c") ? "found" : o.id === "post" ? "new" : "default" }));
    for (let k = 0; k + 1 < items.length; k++) edges.push({ from: items[k].id, to: items[k + 1].id, directed: true });
    labels.push({ id: "t0", x: 109, y: 64, text: "Initialization", cls: "strong" });
    labels.push({ id: "t1", x: 314, y: 64, text: "Maintenance（每圈）", cls: "strong" });
    labels.push({ id: "t2", x: 527, y: 64, text: "Termination", cls: "strong" });
    labels.push({ id: "s0", x: 109, y: 160, text: "P ⇒ I" });
    labels.push({ id: "s1", x: 314, y: 160, text: "I ∧ B ⇒ 跑完一圈仍是 I" });
    labels.push({ id: "s2", x: 527, y: 160, text: "I ∧ ¬B ⇒ Q" });
    labels.push({ id: "cap", x: 320, y: 196, text: "綠色圓圈 = 每次檢查迴圈條件 B 的時刻，不變量 I 都要成立" });
    return { width: 640, height: 216, nodes, edges, labels };
  });

  function rowFig(vals, y, tones, states, X, pre) {
    return vals.map((v, k) => ({ id: pre + k, label: String(v), shape: "box", x: X(k), y, w: 50, h: 40, tone: tones[k], state: (states && states[k]) || "default" }));
  }

  // 圖 2：insertion sort 一圈前後
  figure("loop-invariant-insertion", () => {
    const X = (k) => 150 + k * 62;
    const nodes = [], labels = [];
    nodes.push(...rowFig([2, 4, 5, 6, 1, 3], 60, ["g1", "g1", "g1", "g6", "g6", "g6"], { 3: "active" }, X, "a"));
    nodes.push(...rowFig([2, 4, 5, 6, 1, 3], 170, ["g1", "g1", "g1", "g1", "g6", "g6"], { 3: "new" }, X, "b"));
    labels.push({ id: "la", x: 20, y: 64, text: "i = 3 開始", anchor: "start", cls: "strong" });
    labels.push({ id: "lb", x: 20, y: 174, text: "i = 4 開始", anchor: "start", cls: "strong" });
    labels.push({ id: "ra", x: X(1), y: 100, text: "a[0..2] 已排序" });
    labels.push({ id: "ka", x: X(3), y: 100, text: "key = 6" });
    labels.push({ id: "ua", x: X(4.5), y: 100, text: "未處理" });
    labels.push({ id: "mid", x: 330, y: 130, text: "a[2] = 5 ≤ 6，key 原地不動；已排序區長一格", cls: "" });
    labels.push({ id: "rb", x: X(1.5), y: 210, text: "a[0..3] 已排序" });
    labels.push({ id: "ub", x: X(4.5), y: 210, text: "未處理" });
    return { width: 640, height: 230, nodes, labels };
  });

  // 圖 3：二分搜尋的候選範圍
  figure("loop-invariant-binary", () => {
    const vals = [1, 3, 5, 7, 9, 11, 13, 15];
    const X = (k) => 92 + k * 66;
    const nodes = rowFig(vals, 100, vals.map((v, k) => (k >= 4 ? "g1" : undefined)), vals.map((v, k) => (k < 4 ? "muted" : k === 5 ? "compare" : "default")), X, "c");
    const pointers = [
      { id: "lo", label: "lo", x: X(4), y: 74, dir: "up", state: "compare" },
      { id: "mid", label: "mid", x: X(5), y: 74, dir: "up", state: "compare" },
      { id: "hi", label: "hi", x: X(7), y: 74, dir: "up", state: "compare" },
    ];
    const labels = [
      { id: "i", x: 320, y: 22, text: "x = 11：上一圈 a[3] = 7 < x，lo = 4", cls: "strong" },
      { id: "l1", x: X(1.5), y: 146, text: "a[0..3] ≤ 7 < x，不可能是答案" },
      { id: "l2", x: X(5.5), y: 146, text: "a[lo..hi]：x 若存在一定在這裡" },
      { id: "l3", x: 320, y: 184, text: "不變量只管「範圍內」；範圍外的元素已經被證明不是 x", cls: "" },
    ];
    return { width: 640, height: 204, nodes, pointers, labels };
  });

  // 圖 4：Lomuto 的四個區間
  figure("loop-invariant-lomuto", () => {
    const vals = [3, 1, 6, 8, 2, 7, 5];
    const X = (k) => 122 + k * 66;
    const tones = ["g1", "g1", "g2", "g2", "g6", "g6", undefined];
    const nodes = rowFig(vals, 100, tones, { 6: "active" }, X, "d");
    const pointers = [
      { id: "i", label: "i", x: X(1), y: 74, dir: "up", state: "compare" },
      { id: "j", label: "j", x: X(4), y: 74, dir: "up", state: "compare" },
    ];
    const labels = [
      { id: "t", x: 320, y: 22, text: "輸入 8 3 6 1 2 7 5，pivot = 5，j = 4 這一圈開始時", cls: "strong" },
      { id: "r1", x: X(0.5), y: 146, text: "a[lo..i] ≤ 5" },
      { id: "r2", x: X(2.5), y: 146, text: "a[i+1..j−1] > 5" },
      { id: "r3", x: X(4.5), y: 146, text: "a[j..hi−1] 未處理" },
      { id: "r4", x: X(6), y: 146, text: "pivot" },
      { id: "n", x: 320, y: 184, text: "下一步 a[4] = 2 ≤ 5：i 變 2，和 a[2] = 6 交換，6 移到 > 5 區的尾端" },
    ];
    return { width: 640, height: 204, nodes, pointers, labels };
  });
})();
