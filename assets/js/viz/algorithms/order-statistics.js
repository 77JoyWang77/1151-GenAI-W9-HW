/* =====================================================================
   Order Statistics（順序統計量與選擇演算法）的視覺化
   - os-lab : 兩種模式
       (1) Median of Medians（SELECT）：5 個一組 → 各組排序取中位數 → 求出 x →
           畫出「左上一定 ≤ x、右下一定 ≥ x」→ partition → 只往一邊遞迴，統計比較次數
       (2) 同時找最小與最大：成對比較（⌈3n/2⌉ − 2 次），可切換成直接做法 2(n − 1) 次對照
   - 靜態圖：名次與上下中位數、median of medians 的格子圖、錦標賽法找第二小
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/order-statistics.c 原封不動取出（.work/gen_code.py 產生）
  /*CODE-BEGIN*/
  const CODE = {
    "select": [
      "int select(int a[], int lo, int hi, int i, long *cmp) {   /* 第 i 小，i 從 1 開始 */",
      "  int n = hi - lo + 1;",
      "  if (n <= 5) {                         /* 基底：直接排序 */",
      "    insertionSort(a, lo, hi, cmp);",
      "    return a[lo + i - 1];",
      "  }",
      "  int m = 0;                            /* m = ceil(n/5) 組 */",
      "  for (int g = lo; g <= hi; g += 5) {",
      "    int end = g + 4 <= hi ? g + 4 : hi;",
      "    insertionSort(a, g, end, cmp);      /* 每組排序，O(1) */",
      "    swap(&a[lo + m], &a[(g + end) / 2]);  /* 組中位數搬到前面 */",
      "    m++;",
      "  }",
      "  int x = select(a, lo, lo + m - 1, (m + 1) / 2, cmp);   /* 中位數的中位數 */",
      "  int p = lo;",
      "  while (a[p] != x) p++;                /* 找到 x，換到最右邊當 pivot */",
      "  swap(&a[p], &a[hi]);",
      "  int q = partition(a, lo, hi, cmp);",
      "  int k = q - lo + 1;                   /* x 是這段的第 k 小 */",
      "  if (i == k) return x;",
      "  if (i < k) return select(a, lo, q - 1, i, cmp);        /* 只遞迴一邊 */",
      "  return select(a, q + 1, hi, i - k, cmp);",
      "}"
    ],
    "partition": [
      "int partition(int a[], int lo, int hi, long *cmp) {",
      "  int pivot = a[hi], i = lo - 1;",
      "  for (int j = lo; j < hi; j++) {",
      "    (*cmp)++;",
      "    if (a[j] <= pivot) swap(&a[++i], &a[j]);",
      "  }",
      "  swap(&a[i + 1], &a[hi]);",
      "  return i + 1;",
      "}"
    ],
    "minMax": [
      "void minMax(const int a[], int n, int *mn, int *mx, long *cmp) {",
      "  int i;",
      "  if (n % 2 == 1) {                     /* n 奇數：第一個同時當 min 和 max */",
      "    *mn = *mx = a[0];",
      "    i = 1;",
      "  } else {                              /* n 偶數：前兩個比 1 次決定初值 */",
      "    (*cmp)++;",
      "    if (a[0] < a[1]) { *mn = a[0]; *mx = a[1]; }",
      "    else             { *mn = a[1]; *mx = a[0]; }",
      "    i = 2;",
      "  }",
      "  for (; i + 1 < n; i += 2) {           /* 剩下的兩兩一組 */",
      "    int small = a[i], big = a[i + 1];",
      "    (*cmp)++;",
      "    if (small > big) swap(&small, &big); /* 第 1 次：組內先比 */",
      "    (*cmp)++;",
      "    if (small < *mn) *mn = small;       /* 第 2 次：小的只和 min 比 */",
      "    (*cmp)++;",
      "    if (big > *mx) *mx = big;           /* 第 3 次：大的只和 max 比 */",
      "  }",
      "}"
    ],
    "minMaxNaive": [
      "void minMaxNaive(const int a[], int n, int *mn, int *mx, long *cmp) {",
      "  *mn = *mx = a[0];",
      "  for (int i = 1; i < n; i++) {",
      "    (*cmp)++;",
      "    if (a[i] < *mn) *mn = a[i];         /* 每個元素和 min 比一次 */",
      "    (*cmp)++;",
      "    if (a[i] > *mx) *mx = a[i];         /* 再和 max 比一次 */",
      "  }",
      "}"
    ]
  };
  /*CODE-END*/

  const SEL_CODE = CODE.select.concat([""], CODE.partition);
  const MM_CODE = CODE.minMax;
  const NV_CODE = CODE.minMaxNaive;
  const lnS = (s) => SEL_CODE.findIndex((l) => l.includes(s)) + 1;
  const lnM = (s) => MM_CODE.findIndex((l) => l.includes(s)) + 1;
  const lnN = (s) => NV_CODE.findIndex((l) => l.includes(s)) + 1;

  const W = 700, H = 340;
  const MID = 204, DY = 34, DX = 76;          // 格子圖：中位數那一列的 y、列距、欄距

  // ---------- 和 C 程式一模一樣的操作（比較次數才會一致） ----------
  function insertionSort(a, lo, hi, cnt) {
    for (let j = lo + 1; j <= hi; j++) {
      const key = a[j]; let k = j - 1;
      while (k >= lo && (cnt.c++, a[k] > key)) { a[k + 1] = a[k]; k--; }
      a[k + 1] = key;
    }
  }
  function partition(a, lo, hi, cnt) {
    const pivot = a[hi]; let i = lo - 1;
    for (let j = lo; j < hi; j++) {
      cnt.c++;
      if (a[j] <= pivot) { i++; [a[i], a[j]] = [a[j], a[i]]; }
    }
    [a[i + 1], a[hi]] = [a[hi], a[i + 1]];
    return i + 1;
  }

  // ---------- 版面 ----------
  function rowNodes(vals, stFn, y, gapAfter) {
    const n = vals.length, cw = n > 20 ? 27 : 32, w = cw - 3;
    const extra = gapAfter ? gapAfter.length * 14 : 0;
    let x = W / 2 - ((n - 1) * cw + extra) / 2;
    return vals.map((v, k) => {
      const nd = { id: "v" + v, label: String(v), x, y, shape: "box", w, h: 30, state: stFn(v, k) };
      x += cw + (gapAfter && gapAfter.includes(k) ? 14 : 0);
      return nd;
    });
  }
  // cols：每欄是一組（陣列由上到下），med：每欄中位數的列號
  function gridNodes(cols, stFn) {
    const m = cols.length, out = [];
    cols.forEach((col, c) => {
      const med = Math.floor((col.length - 1) / 2);
      col.forEach((v, r) => out.push({ id: "v" + v, label: String(v), x: W / 2 + (c - (m - 1) / 2) * DX, y: MID + (r - med) * DY,
        shape: "box", w: 42, h: 28, state: stFn(v, c, r, med) }));
    });
    return out;
  }
  function head(left, cmp, extra) {
    const L = [{ id: "t-left", x: 14, y: 22, text: left, cls: "strong", anchor: "start" },
      { id: "t-cmp", x: W - 14, y: 22, text: `比較 ${cmp} 次`, cls: "strong", anchor: "end" }];
    if (extra) L.push({ id: "t-extra", x: W - 14, y: 46, text: extra, anchor: "end" });
    return L;
  }

  // 計算：在格子（已依中位數排好欄）裡，一定 ≤ x / 一定 ≥ x 的元素
  function regions(cols, xCol) {
    const le = new Set(), ge = new Set();
    cols.forEach((col, c) => {
      const med = Math.floor((col.length - 1) / 2);
      col.forEach((v, r) => {
        if (c <= xCol && r <= med) le.add(v);
        if (c >= xCol && r >= med) ge.add(v);
      });
    });
    return { le, ge };
  }

  // =================================================================
  // 模式一：SELECT（median of medians）
  // =================================================================
  function runSelect(input, target) {
    const r = new Recorder(), cnt = { c: 0 };
    const a = input.slice();
    const N = a.length;
    let lo = 0, hi = N - 1, i = target, round = 0, removed = 0;
    const log = [];
    const sub = () => a.slice(lo, hi + 1);
    const extra = () => (removed ? `已排除 ${removed} 個` : "");

    while (true) {
      round++;
      const n = hi - lo + 1;
      const title = `第 ${round} 輪：在 ${n} 個元素中找第 ${i} 小`;
      log.push(n);
      if (n <= 5) {
        r.push({ nodes: rowNodes(sub(), () => "default", 150), labels: head(title, cnt.c, extra()),
          caption: `只剩 n = ${n} ≤ 5 個：不用再分組，直接排序。`, line: lnS("if (n <= 5) {") });
        const before = cnt.c;
        insertionSort(a, lo, hi, cnt);
        const ans = a[lo + i - 1];
        r.push({ nodes: rowNodes(sub(), (v) => (v === ans ? "found" : "default"), 150), labels: head(title, cnt.c, extra()),
          caption: `insertion sort 用了 ${cnt.c - before} 次比較；排好後第 ${i} 個就是答案 <b>${ans}</b>。`, line: [lnS("insertionSort(a, lo, hi, cmp);"), lnS("return a[lo + i - 1];")] });
        const sorted = input.slice().sort((p, q) => p - q);
        r.push({ nodes: rowNodes(sub(), (v) => (v === ans ? "found" : "muted"), 150),
          labels: head(`找到：第 ${target} 小 = ${ans}`, cnt.c, extra()).concat([
            { id: "sum1", x: W / 2, y: 238, text: `每輪的大小：${log.join(" → ")}（每輪至少砍掉固定比例）`, anchor: "middle" },
            { id: "sum2", x: W / 2, y: 266, text: `總比較 ${cnt.c} 次，約 ${(cnt.c / N).toFixed(1)} n；排序驗證：第 ${target} 小 = ${sorted[target - 1]}`, anchor: "middle" }]),
          caption: `完成：第 ${target} 小是 <b>${ans}</b>，總共比較 ${cnt.c} 次（n = ${N}）。每一輪只往一邊遞迴，而且 median of medians 保證每輪至少丟掉約 3/10，所以總工作量是等比遞減的 O(n)。`, line: null });
        return r.frames;
      }

      // 1. 分組（還沒排序）
      r.push({ nodes: rowNodes(sub(), () => "default", 100), labels: head(title, cnt.c, extra()),
        caption: `n = ${n} > 5：把這 ${n} 個元素依序每 5 個切成一組，共 ⌈${n}/5⌉ = ${Math.ceil(n / 5)} 組。`, line: lnS("int n = hi - lo + 1;") });
      const raw = [];
      for (let g = lo; g <= hi; g += 5) raw.push(a.slice(g, Math.min(g + 4, hi) + 1));
      r.push({ nodes: gridNodes(raw, () => "default"), labels: head(title, cnt.c, extra()).concat(raw.map((_, c) => ({ id: "g" + c, x: W / 2 + (c - (raw.length - 1) / 2) * DX, y: 104, text: `G${c + 1}` }))),
        caption: `分成 ${raw.length} 組，每組一欄${n % 5 ? `；最後一組只有 ${n % 5} 個` : ""}。接下來每組各自排序，每組最多 5 個，排一組只要常數次比較。`, line: lnS("for (int g = lo; g <= hi; g += 5) {") });

      // 2. 每組排序，取中位數（照 C：排好後把中位數換到前面）
      const cols = raw.map((c) => c.slice());
      const meds = [];
      let m = 0;
      for (let g = lo; g <= hi; g += 5) {
        const end = Math.min(g + 4, hi), before = cnt.c;
        insertionSort(a, g, end, cnt);
        cols[m] = a.slice(g, end + 1);
        const md = a[Math.floor((g + end) / 2)];
        meds.push(md);
        [a[lo + m], a[Math.floor((g + end) / 2)]] = [a[Math.floor((g + end) / 2)], a[lo + m]];
        const done = m;
        r.push({ nodes: gridNodes(cols, (v, c, rr, med) => (c <= done && rr === med ? "compare" : c === done ? "active" : "default")),
          labels: head(title, cnt.c, extra()).concat(cols.map((_, c) => ({ id: "g" + c, x: W / 2 + (c - (cols.length - 1) / 2) * DX, y: 104, text: `G${c + 1}` }))),
          caption: `G${m + 1} 排序（由上到下遞增），用了 ${cnt.c - before} 次比較；中間那格 <b>${md}</b> 是這組的中位數${cols[m].length % 2 === 0 ? `（${cols[m].length} 個取下中位數）` : ""}。`,
          line: [lnS("insertionSort(a, g, end, cmp);"), lnS("swap(&a[lo + m], &a[(g + end) / 2]);")] });
        m++;
      }

      // 3. 遞迴求中位數的中位數（m ≤ 5，遞迴呼叫直接排序）
      const before = cnt.c;
      insertionSort(a, lo, lo + m - 1, cnt);
      const x = a[lo + Math.floor((m + 1) / 2) - 1];
      const order = cols.map((c, k) => k).sort((p, q) => meds[p] - meds[q]);
      const sc = order.map((k) => cols[k]);
      const xCol = Math.floor((m + 1) / 2) - 1;
      const medLabels = sc.map((c, k) => ({ id: "g" + order[k], x: W / 2 + (k - (m - 1) / 2) * DX, y: 104, text: `G${order[k] + 1}` }));
      r.push({ nodes: gridNodes(sc, (v, c, rr, med) => (v === x ? "active" : rr === med ? "compare" : "default")),
        labels: head(title, cnt.c, extra()).concat(medLabels),
        caption: `遞迴呼叫 SELECT 找這 ${m} 個中位數的第 ⌈${m}/2⌉ = ${xCol + 1} 小（${m} ≤ 5，遞迴裡直接排序，用了 ${cnt.c - before} 次比較），得到 <b>x = ${x}</b>。為了看清楚，把各欄依中位數由小到大排列（演算法本身不需要搬動）。`,
        line: lnS("int x = select(a, lo, lo + m - 1") });

      // 4. 一定 ≤ x / 一定 ≥ x 的區塊
      const { le, ge } = regions(sc, xCol);
      const bound = (3 * n) / 10 - 6;
      r.push({ nodes: gridNodes(sc, (v) => (v === x ? "active" : le.has(v) ? "visited" : ge.has(v) ? "new" : "default")),
        labels: head(title, cnt.c, extra()).concat(medLabels, [
          { id: "rg1", x: W / 2, y: 300, text: `左上：一定 ≤ x，${le.size - 1} 個　右下：一定 ≥ x，${ge.size - 1} 個（不含 x）`, anchor: "middle" },
          { id: "rg2", x: W / 2, y: 324, text: `保守下界 3n/10 − 6 = ${bound.toFixed(1)}${bound <= 0 ? "（n 小時是負的，實際保證比它多）" : ""}`, anchor: "middle" }]),
        caption: `x 左邊（含）各欄的中位數都 ≤ x，而每欄由上到下遞增，所以中位數以上的格子都 ≤ x（青色）；同理右邊（含）各欄中位數以下都 ≥ x（紫色）。不管答案在哪一邊，至少有 ${Math.min(le.size, ge.size) - 1} 個元素一定會被排除。`,
        line: lnS("int x = select(a, lo, lo + m - 1") });

      // 5. partition
      let p = lo; while (a[p] !== x) p++;
      [a[p], a[hi]] = [a[hi], a[p]];
      const bp = cnt.c;
      const q = partition(a, lo, hi, cnt);
      const k = q - lo + 1;
      const L = a.slice(lo, q), R = a.slice(q + 1, hi + 1);
      const rowSt = (v) => (v === x ? "active" : le.has(v) ? "visited" : ge.has(v) ? "new" : "default");
      const gap = [L.length - 1, L.length].filter((t) => t >= 0 && t < n - 1);
      r.push({ nodes: rowNodes(L.concat([x], R), rowSt, 150, gap), labels: head(title, cnt.c, extra()).concat([
          { id: "pl", x: W / 2, y: 206, text: `L：${L.length} 個 < x　　x = ${x} 是第 ${k} 小　　R：${R.length} 個 > x`, anchor: "middle" }]),
        caption: `以 x = ${x} 為 pivot 做 partition（${cnt.c - bp} = n − 1 次比較）：左邊 ${L.length} 個比 x 小、右邊 ${R.length} 個比 x 大，所以 x 是這段的第 ${k} 小。顏色保留上一步的區塊：青色一定在左邊、紫色一定在右邊。`,
        line: [lnS("swap(&a[p], &a[hi]);"), lnS("int q = partition(a, lo, hi, cmp);"), lnS("int k = q - lo + 1;")] });

      // 6. 決定往哪邊
      if (i === k) {
        r.push({ nodes: rowNodes(L.concat([x], R), (v) => (v === x ? "found" : "muted"), 150, gap),
          labels: head(`找到：第 ${target} 小 = ${x}`, cnt.c, extra()).concat([
            { id: "sum1", x: W / 2, y: 238, text: `每輪的大小：${log.join(" → ")}`, anchor: "middle" },
            { id: "sum2", x: W / 2, y: 266, text: `總比較 ${cnt.c} 次，約 ${(cnt.c / N).toFixed(1)} n`, anchor: "middle" }]),
          caption: `要找的 i = ${i} 剛好等於 k = ${k}：x 就是答案 <b>${x}</b>，總共比較 ${cnt.c} 次（n = ${N}）。`, line: lnS("if (i == k) return x;") });
        return r.frames;
      }
      const goLeft = i < k;
      const drop = goLeft ? R.length + 1 : L.length + 1;
      r.push({ nodes: rowNodes(L.concat([x], R), (v) => (v === x ? "removed" : (goLeft ? R : L).includes(v) ? "removed" : "default"), 150, gap),
        labels: head(title, cnt.c, extra()),
        caption: goLeft
          ? `i = ${i} &lt; k = ${k}：答案在 L，丟掉 x 和 R 共 ${drop} 個，下一輪在 L 裡找第 ${i} 小。`
          : `i = ${i} &gt; k = ${k}：答案在 R，丟掉 L 和 x 共 ${drop} 個，下一輪在 R 裡找第 ${i} − ${k} = ${i - k} 小。`,
        line: goLeft ? lnS("if (i < k) return select(a, lo, q - 1") : lnS("return select(a, q + 1, hi, i - k, cmp);") });
      removed += drop;
      if (goLeft) hi = q - 1; else { lo = q + 1; i -= k; }
    }
  }

  // =================================================================
  // 模式二：同時找最小與最大
  // =================================================================
  function mmFrame(a, st, mnK, mxK, cmp, title, caption, line, extra) {
    const nodes = rowNodes(a.map((_, k) => k), (k) => st[k], 150).map((nd, k) => Object.assign(nd, { id: "m" + k, label: String(a[k]) }));
    const ptr = [];
    if (mnK != null) ptr.push({ id: "pmin", label: "min", target: "m" + mnK, dir: "up", state: "found" });
    if (mxK != null) ptr.push({ id: "pmax", label: "max", target: "m" + mxK, dir: "down", state: "found" });
    const n = a.length;
    const pairs = n <= 1 ? 0 : Math.ceil((3 * n) / 2) - 2;
    const labels = head(title, cmp).concat([
      { id: "f1", x: W / 2, y: 262, text: `成對比較：⌈3n/2⌉ − 2 = ${pairs} 次　　直接做法：2(n − 1) = ${2 * (n - 1)} 次（n = ${n}）`, anchor: "middle" }]);
    if (extra) labels.push({ id: "f2", x: W / 2, y: 290, text: extra, anchor: "middle" });
    return { nodes, pointers: ptr, labels, caption, line };
  }

  function runMinMax(a) {
    const r = new Recorder(), n = a.length;
    const st = a.map(() => "default");
    let cmp = 0, mnK, mxK, i;
    const T = "同時找最小與最大：成對比較";
    if (n === 1) {
      r.push(mmFrame(a, ["found"], 0, 0, 0, T, "只有 1 個元素：它同時是最小與最大，0 次比較。", lnM("*mn = *mx = a[0];")));
      return r.frames;
    }
    r.push(mmFrame(a, st, null, null, 0, T, `n = ${n} 是${n % 2 ? "奇數：第一個元素先同時當 min 和 max，剩下的兩兩一組" : "偶數：前兩個先比 1 次決定 min、max 的初值，剩下的兩兩一組"}。`, n % 2 ? lnM("if (n % 2 == 1)") : lnM("} else {")));
    if (n % 2 === 1) {
      mnK = mxK = 0; st[0] = "visited"; i = 1;
      r.push(mmFrame(a, st, mnK, mxK, cmp, T, `min = max = a[0] = ${a[0]}，還沒有比較。`, lnM("*mn = *mx = a[0];")));
    } else {
      cmp++;
      st[0] = st[1] = "compare";
      if (a[0] < a[1]) { mnK = 0; mxK = 1; } else { mnK = 1; mxK = 0; }
      r.push(mmFrame(a, st, mnK, mxK, cmp, T, `比較 a[0] = ${a[0]} 和 a[1] = ${a[1]}：小的當 min = ${a[mnK]}、大的當 max = ${a[mxK]}（第 1 次比較）。`, lnM("if (a[0] < a[1])")));
      st[0] = st[1] = "visited"; i = 2;
    }
    for (; i + 1 < n; i += 2) {
      let sK = i, bK = i + 1;
      cmp++;
      st[i] = st[i + 1] = "compare";
      if (a[sK] > a[bK]) [sK, bK] = [bK, sK];
      r.push(mmFrame(a, st, mnK, mxK, cmp, T, `第 ${(i - (n % 2 ? 1 : 2)) / 2 + 1} 對：先在組內比 ${a[i]} 和 ${a[i + 1]}，小的 ${a[sK]} 只可能是 min、大的 ${a[bK]} 只可能是 max。`, lnM("if (small > big) swap")));
      cmp++;
      st[sK] = "active"; st[bK] = "default";
      const newMin = a[sK] < a[mnK], oldMin = a[mnK];
      if (newMin) mnK = sK;
      r.push(mmFrame(a, st, mnK, mxK, cmp, T, `小的 ${a[sK]} 和 min = ${oldMin} 比：${newMin ? `更小，min 換成 ${a[sK]}` : "沒有更小，min 不變"}。`, lnM("if (small < *mn)")));
      cmp++;
      st[sK] = "visited"; st[bK] = "active";
      const newMax = a[bK] > a[mxK], oldMax = a[mxK];
      if (newMax) mxK = bK;
      r.push(mmFrame(a, st, mnK, mxK, cmp, T, `大的 ${a[bK]} 和 max = ${oldMax} 比：${newMax ? `更大，max 換成 ${a[bK]}` : "沒有更大，max 不變"}。這一對共用了 3 次比較，直接做法要 4 次。`, lnM("if (big > *mx)")));
      st[bK] = "visited";
    }
    const fin = a.map((_, k) => (k === mnK || k === mxK ? "found" : "muted"));
    r.push(mmFrame(a, fin, mnK, mxK, cmp, `完成：min = ${a[mnK]}，max = ${a[mxK]}`,
      `完成：比較 ${cmp} 次 = ⌈3·${n}/2⌉ − 2。每一對元素只花 3 次（組內 1 次、小的對 min 1 次、大的對 max 1 次），而直接做法每個元素都要和 min、max 各比一次，共 ${2 * (n - 1)} 次，省下 ${2 * (n - 1) - cmp} 次。`, null,
      `省下 ${2 * (n - 1) - cmp} 次，約為直接做法的 ${(cmp / (2 * (n - 1)) * 100).toFixed(0)}%`));
    return r.frames;
  }

  function runNaive(a) {
    const r = new Recorder(), n = a.length;
    const st = a.map(() => "default");
    let cmp = 0, mnK = 0, mxK = 0;
    const T = "同時找最小與最大：直接做法";
    st[0] = "visited";
    r.push(mmFrame(a, st, 0, 0, 0, T, `直接做法：min = max = a[0] = ${a[0]}，之後每個元素都和 min、max 各比一次。`, lnN("*mn = *mx = a[0];")));
    for (let i = 1; i < n; i++) {
      cmp += 2;
      st[i] = "compare";
      const nm = a[i] < a[mnK], nx = a[i] > a[mxK];
      const msg = `a[${i}] = ${a[i]} 先和 min = ${a[mnK]} 比，再和 max = ${a[mxK]} 比：${nm ? "更新 min" : nx ? "更新 max" : "都不變"}（2 次）。`;
      if (nm) mnK = i;
      if (nx) mxK = i;
      r.push(mmFrame(a, st, mnK, mxK, cmp, T, msg, [lnN("if (a[i] < *mn)"), lnN("if (a[i] > *mx)")]));
      st[i] = "visited";
    }
    const fin = a.map((_, k) => (k === mnK || k === mxK ? "found" : "muted"));
    const pairs = n <= 1 ? 0 : Math.ceil((3 * n) / 2) - 2;
    r.push(mmFrame(a, fin, mnK, mxK, cmp, `完成：min = ${a[mnK]}，max = ${a[mxK]}`,
      `直接做法比較 ${cmp} 次 = 2(n − 1)。很多比較是浪費的：一個元素已經比 max 小，就不可能同時是 min 和 max 的候選。成對比較只要 ${pairs} 次。`, null));
    return r.frames;
  }

  register("os-lab", function (root) {
    const player = new Player(root, {
      title: "Median of Medians 與同時找最小最大",
      width: W, height: H, wide: true,
      code: SEL_CODE,
      legend: [["compare", "組中位數／正在比較"], ["active", "x（pivot）／目前這一個"], ["visited", "一定 ≤ x／已處理"], ["new", "一定 ≥ x"], ["removed", "被排除"], ["found", "答案／min、max"]],
    });

    let mode = "sel", naive = false;
    const DEF = { sel: "12 3 25 8 17 30 1 22 9 14 27 6 19 4 11 28 15 2 21 7 16", mm: "7 2 9 4 1 8 6 3 10 5" };
    const input = ui.input(player, { value: DEF.sel, width: 260 });
    input.setAttribute("aria-label", "輸入資料");
    const iIn = ui.input(player, { value: "7", width: 52 });
    iIn.setAttribute("aria-label", "要找第 i 小");
    iIn.title = "要找第 i 小（1～n）";

    const bad = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.resize(W, H);
      player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    };
    function parse() {
      const toks = input.value.trim().split(/[\s,，、]+/).filter(Boolean);
      const maxN = mode === "sel" ? 25 : 16;
      if (!toks.length) return bad(input, "請輸入整數，用空白或逗號隔開（例如 12 3 25 8 17）。");
      const out = [];
      for (const t of toks) {
        if (!/^\d{1,2}$/.test(t)) return bad(input, `「${esc(t)}」不是 0～99 的整數。`);
        out.push(+t);
      }
      if (out.length > maxN) return bad(input, `${mode === "sel" ? "Median of medians 模式" : "這個模式"}最多 ${maxN} 個數（畫面放得下的格數），目前有 ${out.length} 個。`);
      if (mode === "sel") {
        const seen = new Set();
        for (const v of out) {
          if (seen.has(v)) return bad(input, `${v} 出現了兩次。這裡的分析假設元素都相異（重複元素要改成三向 partition），請改成不重複的數。`);
          seen.add(v);
        }
      }
      return out;
    }

    function go(autoplay = true) {
      const a = parse(); if (!a) return;
      player.resize(W, H);
      if (mode === "sel") {
        const i = ui.int(iIn, { min: 1, max: a.length });
        if (i === null) return bad(iIn, `i 要是 1～${a.length} 的整數（目前有 ${a.length} 個數）。`);
        player.load(runSelect(a, i), { autoplay });
      } else {
        player.load(naive ? runNaive(a) : runMinMax(a), { autoplay });
      }
    }
    function randomInput() {
      if (mode === "sel") {
        const n = 15 + Math.floor(Math.random() * 11), pool = [];
        for (let v = 1; v <= 99; v++) pool.push(v);
        for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
        input.value = pool.slice(0, n).join(" ");
        iIn.value = String(1 + Math.floor(Math.random() * n));
      } else {
        const n = 8 + Math.floor(Math.random() * 9);
        input.value = Array.from({ length: n }, () => Math.floor(Math.random() * 100)).join(" ");
      }
      go();
    }

    ui.button(player, "執行", () => go());
    const rndBtn = ui.button(player, "", randomInput, "ghost");
    const modeBtn = ui.button(player, "", () => {
      mode = mode === "sel" ? "mm" : "sel";
      input.value = DEF[mode];
      if (mode === "sel") iIn.value = "7";
      sync(); go();
    }, "ghost");
    const naiveBtn = ui.button(player, "", () => { naive = !naive; sync(); go(); }, "ghost");
    const PRE = {
      sel: { "例：找中位數 i = 11": ["12 3 25 8 17 30 1 22 9 14 27 6 19 4 11 28 15 2 21 7 16", 11],
        "例：已排序 25 個找第 7 小": ["1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25", 7],
        "例：找最小 i = 1": ["42 17 88 5 63 29 71 11 94 36 58 23 80 2 47 66", 1],
        "例：n ≤ 5 直接排序": ["9 4 7 1 6", 2] },
      mm: { "例：n = 9（奇數）": ["7 2 9 4 1 8 6 3 5"], "例：遞減 n = 12": ["12 11 10 9 8 7 6 5 4 3 2 1"] },
    };
    const preBtns = [];
    Object.keys(PRE).forEach((md) => Object.keys(PRE[md]).forEach((k) => {
      const b = ui.button(player, k, () => {
        input.value = PRE[md][k][0];
        if (md === "sel") iIn.value = String(PRE[md][k][1]);
        go();
      }, "ghost");
      b.dataset.mode = md;
      preBtns.push(b);
    }));
    function sync() {
      modeBtn.textContent = mode === "sel" ? "模式：Median of Medians" : "模式：同時找最小最大";
      rndBtn.textContent = mode === "sel" ? "隨機 15～25 個" : "隨機輸入";
      naiveBtn.hidden = mode !== "mm";
      naiveBtn.textContent = naive ? "做法：直接 2(n − 1)" : "做法：成對比較";
      iIn.hidden = mode !== "sel";
      preBtns.forEach((b) => (b.hidden = b.dataset.mode !== mode));
      player.setCode(mode === "sel" ? SEL_CODE : naive ? NV_CODE : MM_CODE);
    }
    [input, iIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    sync();

    go(false);
    const demo = player.frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：21 個數找第 7 小。每輪 5 個一組、取各組中位數、求出 x、畫出一定 ≤ x／≥ x 的區塊，partition 後只往一邊遞迴，右上角累計比較次數。可以改輸入和 i 再按「執行」；按「模式」切換到同時找最小最大。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  // 圖 1：名次、下中位數與上中位數
  figure("order-statistics-ranks", () => {
    const raw = [31, 8, 19, 42, 5, 27, 13, 36];
    const srt = raw.slice().sort((p, q) => p - q);
    const cx = (k) => 150 + k * 56;
    const nodes = raw.map((v, k) => ({ id: "r" + k, label: String(v), x: cx(k), y: 56, shape: "box", w: 44, h: 32, state: "default" }))
      .concat(srt.map((v, k) => ({ id: "s" + k, label: String(v), x: cx(k), y: 160, shape: "box", w: 44, h: 32, state: k === 3 ? "found" : k === 4 ? "active" : "default", sub: `第 ${k + 1} 小` })));
    return {
      width: 640, height: 260, nodes,
      pointers: [{ id: "p1", label: "下中位數", target: "s3", dir: "up", state: "found" }, { id: "p2", label: "上中位數", target: "s4", dir: "up", state: "active" }],
      labels: [{ id: "a", x: 20, y: 56, text: "輸入（未排序）", anchor: "start" },
        { id: "b", x: 20, y: 160, text: "排序後的名次", anchor: "start" },
        { id: "c", x: 320, y: 238, text: "n = 8：下中位數是第 ⌊(n+1)/2⌋ = 4 小，上中位數是第 ⌈(n+1)/2⌉ = 5 小", anchor: "middle" }],
    };
  });

  // 圖 2：median of medians 的格子圖（25 個數）
  figure("order-statistics-mom-grid", () => {
    const vals = [12, 3, 25, 8, 17, 30, 1, 22, 9, 14, 27, 6, 19, 4, 11, 28, 15, 2, 21, 7, 16, 33, 24, 10, 35];
    const cols = [];
    for (let g = 0; g < vals.length; g += 5) cols.push(vals.slice(g, g + 5).sort((p, q) => p - q));
    cols.sort((p, q) => p[2] - q[2]);
    const xCol = 2, x = cols[2][2];
    const { le, ge } = regions(cols, xCol);
    const nodes = gridNodes(cols, (v) => (v === x ? "active" : le.has(v) ? "visited" : ge.has(v) ? "new" : "default"))
      .map((nd) => Object.assign(nd, { y: nd.y - 60 }));
    return {
      width: W, height: 290, nodes,
      labels: [{ id: "t1", x: W / 2 - 2 * DX - 34, y: MID - 2 * DY - 60, text: "小 ↑", anchor: "end" },
        { id: "t2", x: W / 2 - 2 * DX - 34, y: MID + 2 * DY - 60, text: "大 ↓", anchor: "end" },
        { id: "t3", x: W / 2, y: 252, text: `x = ${x}：青色 ${le.size - 1} 個一定 ≤ x，紫色 ${ge.size - 1} 個一定 ≥ x（各 3 欄 × 3 格，扣掉 x 本身）`, anchor: "middle" },
        { id: "t4", x: W / 2, y: 276, text: "欄 = 一組 5 個（由上到下遞增）；欄依中位數由小到大排列；中間列是各組中位數", anchor: "middle" }],
    };
  });

  // 圖 3：錦標賽法找第二小
  figure("order-statistics-tournament", () => {
    const leaf = [27, 9, 14, 31, 6, 18, 22, 11];
    const nodes = [], edges = [];
    const X = (lvl, k) => { const cnt = 8 >> lvl; const span = 560 / cnt; return 40 + span / 2 + k * span; };
    const Y = (lvl) => 220 - lvl * 60;
    let cur = leaf.map((v, k) => ({ v, id: "L" + k }));
    cur.forEach((c, k) => nodes.push({ id: c.id, label: String(c.v), x: X(0, k), y: Y(0), r: 18 }));
    const champPath = new Set(), lostToChamp = new Set();
    const levels = [cur];
    for (let lvl = 1; lvl <= 3; lvl++) {
      const nxt = [];
      for (let k = 0; k < cur.length; k += 2) {
        const w = cur[k].v < cur[k + 1].v ? cur[k] : cur[k + 1];
        const id = `N${lvl}-${k / 2}`;
        nxt.push({ v: w.v, id, kids: [cur[k], cur[k + 1]] });
        nodes.push({ id, label: String(w.v), x: X(lvl, k / 2), y: Y(lvl), r: 18 });
        edges.push({ from: id, to: cur[k].id }, { from: id, to: cur[k + 1].id });
      }
      levels.push(nxt);
      cur = nxt;
    }
    const champ = cur[0].v;
    // 冠軍每一場的對手
    (function walk(nd) {
      champPath.add(nd.id);
      if (!nd.kids) return;
      const [p, q] = nd.kids;
      const win = p.v === champ ? p : q, lose = win === p ? q : p;
      lostToChamp.add(lose.id);
      walk(win);
    })(cur[0]);
    nodes.forEach((nd) => { nd.state = champPath.has(nd.id) ? "found" : lostToChamp.has(nd.id) ? "compare" : "default"; });
    edges.forEach((e) => { if (champPath.has(e.from) && (champPath.has(e.to) || lostToChamp.has(e.to))) e.state = champPath.has(e.to) ? "found" : "compare"; });
    return {
      width: 640, height: 300, nodes, edges,
      labels: [{ id: "a", x: 320, y: 262, text: `冠軍 ${champ} 用了 n − 1 = 7 次比較；直接輸給它的只有 ⌈lg 8⌉ = 3 個（藍色：18、11、9）`, anchor: "middle" },
        { id: "b", x: 320, y: 286, text: "第二小一定在這 3 個裡面，再比 2 次得到 9：共 8 + 3 − 2 = 9 次", anchor: "middle" }],
    };
  });
})();
