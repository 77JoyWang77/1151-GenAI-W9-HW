/* =====================================================================
   Merge Sort（合併排序）主題的視覺化
   - merge-sort : 輸入陣列，切換 Top-down（遞迴）／Bottom-up（迴圈）／Natural，
                  上方逐步長出分割樹（區段的範圍與內容），下方是 a[] 和 tmp[]：
                  「逐步比較」每次比較都停一步（i、j 比較，寫進 tmp[k]），
                  「完整排序」每次切分或合併停一步；並記錄每次合併（或每一輪）後的陣列與累計比較次數
   - 靜態圖：merge-sort-merge-step、merge-sort-split-tree、merge-sort-td-vs-bu
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build_viz.py 從 code/data-structures/merge-sort.c 抽出 */
  const SRC = {
    "merge": [
      "void merge(int a[], int tmp[], int lo, int mid, int hi) {",
      "  int i = lo, j = mid + 1, k = lo;",
      "  while (i <= mid && j <= hi) {                /* 兩邊都還有元素才要比較 */",
      "    cmpCount++;",
      "    if (a[i] <= a[j]) tmp[k++] = a[i++];       /* 相等先拿左邊：穩定 */",
      "    else tmp[k++] = a[j++];",
      "  }",
      "  while (i <= mid) tmp[k++] = a[i++];          /* 左邊剩下的直接搬 */",
      "  while (j <= hi) tmp[k++] = a[j++];           /* 右邊剩下的直接搬 */",
      "  for (k = lo; k <= hi; k++) a[k] = tmp[k];    /* 搬回原陣列 */",
      "}"
    ],
    "mergeSort": [
      "void mergeSort(int a[], int tmp[], int lo, int hi) {",
      "  if (lo >= hi) return;                        /* 0 或 1 個元素：已排好 */",
      "  int mid = (lo + hi) / 2;                     /* 左半多一個（或一樣多） */",
      "  mergeSort(a, tmp, lo, mid);",
      "  mergeSort(a, tmp, mid + 1, hi);",
      "  merge(a, tmp, lo, mid, hi);",
      "}"
    ],
    "mergeSortBU": [
      "void mergeSortBU(int a[], int tmp[], int n) {",
      "  for (int len = 1; len < n; len *= 2)         /* 每一輪 run 長度加倍 */",
      "    for (int lo = 0; lo + len < n; lo += 2 * len)   /* 右邊那個 run 存在才合併 */",
      "      merge(a, tmp, lo, lo + len - 1, min(lo + 2 * len - 1, n - 1));",
      "}"
    ],
    "naturalMergeSort": [
      "void naturalMergeSort(int a[], int tmp[], int n) {",
      "  int *start = malloc((n + 1) * sizeof(int));  /* run 的起點，最後放 n 當結尾 */",
      "  int runs = 0;",
      "  for (int k = 0; k < n; k++)",
      "    if (k == 0 || a[k - 1] > a[k]) start[runs++] = k;   /* 變小了：新 run 開始 */",
      "  start[runs] = n;",
      "  while (runs > 1) {                           /* 每一輪 run 數約減半 */",
      "    int m = 0;",
      "    for (int r = 0; r < runs; r += 2) {",
      "      if (r + 1 < runs) merge(a, tmp, start[r], start[r + 1] - 1, start[r + 2] - 1);",
      "      start[m++] = start[r];                   /* 合併後的 run 從 start[r] 開始 */",
      "    }",
      "    start[m] = n;",
      "    runs = m;",
      "  }",
      "  free(start);",
      "}"
    ]
  };
  /* CODE-END */

  const CODE = {
    td: SRC.mergeSort.concat([""], SRC.merge),
    bu: SRC.mergeSortBU.concat([""], SRC.merge),
    nat: SRC.naturalMergeSort.concat([""], SRC.merge),
  };
  const NAME = { td: "Top-down（遞迴）", bu: "Bottom-up（迴圈）", nat: "Natural merge sort" };
  const SHORT = { td: "Top-down", bu: "Bottom-up", nat: "Natural" };

  const W = 760, MAXN = 10, SG = 52;
  const X = (k) => 150 + k * SG;
  const TY = (row) => 46 + row * 34;       // 分割樹第 row 列
  const AY = 248, TMPY = 346;              // a[] 與 tmp[] 兩列
  const LOGY = 452, RG = 17;               // 紀錄

  register("merge-sort", function (root) {
    let mode = "td", lastAction = "detail";
    const player = new Player(root, {
      title: "Merge Sort 合併排序",
      width: W, height: LOGY + RG, code: CODE.td, wide: true,
      legend: [["compare", "正在比較的 a[i]、a[j]"], ["new", "剛寫進 tmp"], ["active", "正在合併的區段"], ["found", "已排好的 run"], ["muted", "不在這次合併的範圍"]],
    });
    const ln = (s) => CODE[mode].findIndex((l) => l.includes(s)) + 1;

    // ---------- 模型 ----------
    let n = 0, A = [], T = [], segs = new Map(), records = [], cmpTotal = 0, rowLabels = [], header = "";
    let edgesUp = [];                       // bottom-up、natural 的樹由下往上長：[上面的區段, 下面的區段]

    function segKey(lo, hi, row) { return `s${lo}_${hi}_${row}`; }
    function addSeg(lo, hi, row, state, parent) {
      const key = segKey(lo, hi, row);
      segs.set(key, { key, lo, hi, row, state, text: vals(lo, hi), parent: parent || null });
      return key;
    }
    const vals = (lo, hi) => A.slice(lo, hi + 1).map((e) => (e ? e.v : "")).join(" ");
    const arrText = () => A.map((e) => (e ? e.v : "_")).join(" ");

    function frame(caption, line, opt = {}) {
      const nodes = [], edges = [], labels = [], pointers = [];
      const rng = opt.range;                 // [lo, hi]：目前合併的範圍
      const cmp = new Set(opt.cmp || []);
      // 空格（ghost）先畫，元素疊在上面
      for (let k = 0; k < n; k++) {
        nodes.push({ id: "ga" + k, label: "", shape: "box", x: X(k), y: AY, w: SG - 8, h: 40, state: "ghost" });
        nodes.push({ id: "gt" + k, label: "", shape: "box", x: X(k), y: TMPY, w: SG - 8, h: 40, state: "ghost" });
        labels.push({ id: "ix" + k, x: X(k), y: AY - 30, text: String(k) });
      }
      for (let k = 0; k < n; k++) {
        const e = A[k];
        if (e) {
          let s = "default";
          if (cmp.has(k)) s = "compare";
          else if (opt.found && k >= opt.found[0] && k <= opt.found[1]) s = "found";
          else if (rng && (k < rng[0] || k > rng[1])) s = "muted";
          nodes.push({ id: e.id, label: e.v, shape: "box", x: X(k), y: AY, w: SG - 8, h: 40, state: s });
        }
        const t = T[k];
        if (t) nodes.push({ id: t.id, label: t.v, shape: "box", x: X(k), y: TMPY, w: SG - 8, h: 40, state: k === opt.newK ? "new" : "visited" });
      }
      // 分割樹
      segs.forEach((s) => {
        const w = (s.hi - s.lo + 1) * SG - 8;
        nodes.push({ id: s.key, label: s.text, shape: "box", x: (X(s.lo) + X(s.hi)) / 2, y: TY(s.row), w, h: 26, state: s.state });
        if (s.parent && segs.has(s.parent)) edges.push({ from: s.parent, to: s.key, state: segs.get(s.parent).state === "active" ? "active" : "default" });
      });
      edgesUp.forEach(([p, c]) => {
        if (segs.has(p) && segs.has(c)) edges.push({ from: p, to: c, state: segs.get(p).state === "active" ? "active" : "default" });
      });
      rowLabels.forEach((t, r) => t && labels.push({ id: "row" + r, x: 16, y: TY(r), anchor: "start", text: t }));
      if (n) {
        labels.push({ id: "la", x: 16, y: AY, anchor: "start", text: "a[ ]", cls: "strong" });
        labels.push({ id: "lt", x: 16, y: TMPY, anchor: "start", text: "tmp[ ]", cls: "strong" });
      }
      if (opt.i != null) pointers.push({ id: "pi", label: "i", target: "ga" + opt.i, dir: "down", state: "compare" });
      if (opt.j != null) pointers.push({ id: "pj", label: "j", target: "ga" + opt.j, dir: "down", state: "compare" });
      if (opt.k != null) pointers.push({ id: "pk", label: "k", target: "gt" + opt.k, dir: "down", state: "default" });
      labels.push({ id: "stat", x: 16, y: 14, anchor: "start", text: header });
      labels.push({ id: "cnt", x: W - 16, y: 14, anchor: "end", text: `累計比較 ${cmpTotal} 次` });
      labels.push({ id: "rhead", x: 16, y: LOGY - 22, anchor: "start", text: records.length ? (mode === "td" ? "每次合併後的陣列" : "每一輪結束時的陣列") : "", cls: "strong" });
      records.forEach((t, k) => labels.push({ id: "rec" + k, x: 16, y: LOGY + k * RG, anchor: "start", text: t, cls: k === records.length - 1 && opt.newRec ? "strong" : "" }));
      return { nodes, edges, labels, pointers, caption, line };
    }

    // ---------- 合併：detail 時每次比較一步 ----------
    let mergeStats = [];                    // 每次合併的 [m, n2, 比較次數]，用來算上下界
    function doMerge(r, lo, mid, hi, detail, callLine, segKeyNew) {
      const m = mid - lo + 1, n2 = hi - mid, range = [lo, hi];
      let i = lo, j = mid + 1, k = lo, c = 0;
      const take = (side) => {
        const e = side === "L" ? A[i] : A[j];
        if (side === "L") { A[i] = null; i++; } else { A[j] = null; j++; }
        T[k] = e; k++;
      };
      const ip = () => (i <= mid ? i : null), jp = () => (j <= hi ? j : null);
      const small = hi - lo + 1 === 2;
      const segM = segs.get(segKeyNew);
      segM.state = "active"; segM.text = "合併中…";
      if (detail && !small) {
        r.push(frame(`<b>合併</b> a[${lo}..${mid}]（${m} 個）和 a[${mid + 1}..${hi}]（${n2} 個），兩段各自已排好。i、j 指向兩段的開頭，k 指向 tmp[${lo}]，每次把比較小的那個寫進 tmp[k]。`, [callLine, ln("int i = lo, j = mid + 1, k = lo;")], { range, i, j, k }));
      }
      while (i <= mid && j <= hi) {
        c++; cmpTotal++;
        const x = A[i].v, y = A[j].v, ci = i, cj = j;
        if (x <= y) {
          take("L");
          if (detail && !small) r.push(frame(`比較 a[${ci}] = ${x} 和 a[${cj}] = ${y}：${x} ${x === y ? "=" : "&lt;"} ${y}，${x === y ? "<b>相等先拿左邊</b>（這就是穩定的原因），" : ""}把左邊的 ${x} 寫進 tmp[${k - 1}]，i 和 k 往右一格。`, [ln("cmpCount++"), ln("if (a[i] <= a[j])")], { range, cmp: [cj], i: ip(), j: jp(), k: k <= hi ? k : null, newK: k - 1 }));
        } else {
          take("R");
          if (detail && !small) r.push(frame(`比較 a[${ci}] = ${x} 和 a[${cj}] = ${y}：${x} &gt; ${y}，把右邊的 ${y} 寫進 tmp[${k - 1}]，j 和 k 往右一格。`, [ln("cmpCount++"), ln("else tmp[k++] = a[j++]")], { range, cmp: [ci], i: ip(), j: jp(), k: k <= hi ? k : null, newK: k - 1 }));
        }
      }
      const leftRest = i <= mid, restFrom = leftRest ? i : j, restTo = leftRest ? mid : hi;
      const restVals = A.slice(restFrom, restTo + 1).map((e) => e.v).join(" ");
      while (i <= mid) take("L");
      while (j <= hi) take("R");
      if (detail && !small) {
        r.push(frame(`${leftRest ? "右" : "左"}邊已經用完，${leftRest ? "左" : "右"}邊剩下的 ${restVals} 本來就排好、而且都比 tmp 裡的大，<b>不用再比較</b>，直接依序搬到 tmp[${k - (restTo - restFrom + 1)}..${hi}]。這次合併比較了 ${c} 次。`, leftRest ? ln("while (i <= mid) tmp") : ln("while (j <= hi) tmp"), { range, newK: hi }));
      }
      for (let q = lo; q <= hi; q++) { A[q] = T[q]; T[q] = null; }
      mergeStats.push([m, n2, c]);
      segM.state = "found"; segM.text = vals(lo, hi);
      return { c, m, n2, small };
    }

    // ---------- Top-down ----------
    function runTD(r, detail) {
      const rec = (lo, hi, row, key) => {
        if (lo >= hi) return;
        const mid = Math.floor((lo + hi) / 2);
        const kl = addSeg(lo, mid, row + 1, lo === mid ? "found" : "default", key);
        const kr = addSeg(mid + 1, hi, row + 1, mid + 1 === hi ? "found" : "default", key);
        segs.get(key).state = "default";
        r.push(frame(`mergeSort(a, tmp, ${lo}, ${hi})：mid = ⌊(${lo} + ${hi}) / 2⌋ = ${mid}，切成 a[${lo}..${mid}]（${mid - lo + 1} 個）和 a[${mid + 1}..${hi}]（${hi - mid} 個），先遞迴排左半。` + (lo === mid && mid + 1 === hi ? "兩半都只有 1 個元素，直接就是排好的。" : ""), [ln("int mid = (lo + hi) / 2;"), ln("mergeSort(a, tmp, lo, mid);")], { range: [lo, hi] }));
        rec(lo, mid, row + 1, kl);
        rec(mid + 1, hi, row + 1, kr);
        segs.get(key).state = "active";
        const before = arrText();
        const res = doMerge(r, lo, mid, hi, detail, ln("merge(a, tmp, lo, mid, hi);"), key);
        records.push(`#${records.length + 1} 合併 a[${lo}..${mid}] + a[${mid + 1}..${hi}]：${arrText()}　比較 ${res.c} 次，累計 ${cmpTotal}`);
        const bound = `（${res.m} 個和 ${res.n2} 個合併，比較次數介於 min = ${Math.min(res.m, res.n2)} 和 m + n − 1 = ${res.m + res.n2 - 1} 之間）`;
        const cap = detail && !res.small
          ? `從 tmp 搬回 a[${lo}..${hi}]，這一段排好了：${esc(vals(lo, hi))}。${bound}`
          : `合併 a[${lo}..${mid}] 和 a[${mid + 1}..${hi}]：${before === arrText() ? "兩段接起來本來就有序，" : ""}得到 ${esc(vals(lo, hi))}，比較 ${res.c} 次${bound}。`;
        r.push(frame(cap, detail && !res.small ? ln("for (k = lo; k <= hi; k++) a[k] = tmp[k];") : [ln("merge(a, tmp, lo, mid, hi);"), ln("for (k = lo; k <= hi; k++) a[k] = tmp[k];")], { found: [lo, hi], newRec: true }));
      };
      addSeg(0, n - 1, 0, "default", null);
      rowLabels = [];
      for (let d = 0; d <= Math.ceil(Math.log2(n)); d++) rowLabels[d] = `第 ${d} 層`;
      r.push(frame(`初始陣列 a[0..${n - 1}]，共 ${n} 個。Top-down 從整段開始，一路對半切到只剩 1 個元素（1 個元素本身就排好），再在遞迴返回時兩兩合併。` + (detail ? "「逐步比較」：每次比較都停一步。" : "「完整排序」：每次切分、合併各停一步。"), ln("void mergeSort(")));
      rec(0, n - 1, 0, segKey(0, n - 1, 0));
    }

    // ---------- Bottom-up ----------
    function runBU(r, detail) {
      const P = Math.ceil(Math.log2(n));
      rowLabels = [];
      for (let p = 0; p <= P; p++) rowLabels[P - p] = `長度 ${Math.min(2 ** p, n)}`;
      rowLabels[0] = `長度 ${n}`;
      let cur = [];                          // 目前這一列的 run：[lo, hi, key]
      for (let k = 0; k < n; k++) cur.push([k, k, addSeg(k, k, P, "found", null)]);
      r.push(frame(`初始陣列 a[0..${n - 1}]。Bottom-up 不用遞迴：先把每個元素看成長度 1 的 run（本身就排好），之後每一輪把相鄰兩個 run 合併，run 長度 1 → 2 → 4 → …，共 ⌈log₂${n}⌉ = ${P} 輪。`, ln("void mergeSortBU(")));
      let pass = 0;
      for (let len = 1; len < n; len *= 2) {
        pass++;
        const row = P - pass, c0 = cmpTotal, next = [];
        r.push(frame(`<b>第 ${pass} 輪</b>：len = ${len}，把相鄰兩個長度 ${len} 的 run 合併成長度 ${2 * len} 的 run（最後一個可能比較短）。`, ln("for (int len = 1; len < n; len *= 2)")));
        for (let q = 0; q < cur.length; q += 2) {
          const L = cur[q], R = cur[q + 1];
          if (!R) {
            const key = addSeg(L[0], L[1], row, "found", null);
            edgesUp.push([key, L[2]]);
            next.push([L[0], L[1], key]);
            r.push(frame(`a[${L[0]}..${L[1]}] 是最後一個 run，右邊沒有可以配對的 run（lo + len = ${L[0] + len} ≥ n = ${n}），<b>這一輪不動</b>，原封不動留到下一輪。`, ln("for (int lo = 0; lo + len < n; lo += 2 * len)"), { found: [L[0], L[1]] }));
            continue;
          }
          const key = addSeg(L[0], R[1], row, "active", null);
          edgesUp.push([key, L[2]], [key, R[2]]);
          const res = doMerge(r, L[0], L[1], R[1], detail, ln("merge(a, tmp, lo, lo + len - 1"), key);
          next.push([L[0], R[1], key]);
          r.push(frame(`合併 a[${L[0]}..${L[1]}] 和 a[${R[0]}..${R[1]}]：得到 ${esc(vals(L[0], R[1]))}，比較 ${res.c} 次（介於 ${Math.min(res.m, res.n2)} 和 ${res.m + res.n2 - 1} 之間）。`, detail && !res.small ? ln("for (k = lo; k <= hi; k++) a[k] = tmp[k];") : ln("merge(a, tmp, lo, lo + len - 1"), { found: [L[0], R[1]] }));
        }
        records.push(`第 ${pass} 輪（run 長度 ${len} → ${Math.min(2 * len, n)}）：${arrText()}　比較 ${cmpTotal - c0} 次，累計 ${cmpTotal}`);
        cur = next;
        r.push(frame(`第 ${pass} 輪結束，現在有 ${cur.length} 個 run：${cur.map((s) => `[${vals(s[0], s[1])}]`).join(" ")}。` + (cur.length > 1 ? "run 長度加倍，進入下一輪。" : ""), ln("for (int len = 1; len < n; len *= 2)"), { newRec: true }));
      }
    }

    // ---------- Natural merge sort ----------
    function runNat(r, detail) {
      const starts = [];
      for (let k = 0; k < n; k++) if (k === 0 || A[k - 1].v > A[k].v) starts.push(k);
      let cur = starts.map((s, q) => [s, (q + 1 < starts.length ? starts[q + 1] : n) - 1]);
      const P = Math.ceil(Math.log2(cur.length));
      rowLabels = [];
      for (let p = 0; p <= P; p++) rowLabels[P - p] = p === 0 ? "現成的 run" : `第 ${p} 輪`;
      cur = cur.map(([lo, hi]) => [lo, hi, addSeg(lo, hi, P, "found", null)]);
      r.push(frame(`Natural merge sort 先掃一遍找出<b>本來就遞增</b>的 run：只要 a[k − 1] &gt; a[k] 就從 k 開始新的 run。這個輸入有 ${cur.length} 個 run：${cur.map((s) => `[${vals(s[0], s[1])}]`).join(" ")}` + (cur.length === 1 ? "，整個陣列已經排好，<b>一次合併都不用</b>。" : `，只要 ⌈log₂${cur.length}⌉ = ${P} 輪合併（從長度 1 開始的 bottom-up 要 ${Math.ceil(Math.log2(n))} 輪）。`), ln("if (k == 0 || a[k - 1] > a[k])")));
      let pass = 0;
      while (cur.length > 1) {
        pass++;
        const row = P - pass, c0 = cmpTotal, next = [];
        for (let q = 0; q < cur.length; q += 2) {
          const L = cur[q], R = cur[q + 1];
          if (!R) {
            const key = addSeg(L[0], L[1], row, "found", null);
            edgesUp.push([key, L[2]]);
            next.push([L[0], L[1], key]);
            r.push(frame(`a[${L[0]}..${L[1]}] 是最後一個 run，沒有配對，這一輪不動。`, ln("start[m++] = start[r];"), { found: [L[0], L[1]] }));
            continue;
          }
          const key = addSeg(L[0], R[1], row, "active", null);
          edgesUp.push([key, L[2]], [key, R[2]]);
          const res = doMerge(r, L[0], L[1], R[1], detail, ln("if (r + 1 < runs) merge"), key);
          next.push([L[0], R[1], key]);
          r.push(frame(`第 ${pass} 輪：合併 a[${L[0]}..${L[1]}] 和 a[${R[0]}..${R[1]}]，得到 ${esc(vals(L[0], R[1]))}，比較 ${res.c} 次。`, detail && !res.small ? ln("for (k = lo; k <= hi; k++) a[k] = tmp[k];") : ln("if (r + 1 < runs) merge"), { found: [L[0], R[1]] }));
        }
        records.push(`第 ${pass} 輪：${arrText()}　run 數 ${cur.length} → ${next.length}，比較 ${cmpTotal - c0} 次，累計 ${cmpTotal}`);
        cur = next;
        r.push(frame(`第 ${pass} 輪結束，剩 ${cur.length} 個 run。`, ln("runs = m;"), { newRec: true }));
      }
    }

    // ---------- 主程式 ----------
    function run(vs, detail) {
      player.setCode(CODE[mode]);
      n = vs.length;
      A = vs.map((v, k) => ({ id: "e" + k, v }));
      T = new Array(n).fill(null);
      segs = new Map(); records = []; cmpTotal = 0; rowLabels = []; edgesUp = []; mergeStats = [];
      header = `${NAME[mode]} · n = ${n}`;
      const r = new Recorder();
      if (n === 1) {
        addSeg(0, 0, 0, "found", null);
        player.resize(W, LOGY - 30);
        r.push(frame("只有 1 個元素：<code>lo &gt;= hi</code>（或 len &lt; n 不成立），不用切也不用合併，本身就是排好的。", mode === "td" ? ln("if (lo >= hi) return;") : null));
        return r.frames;
      }
      if (mode === "td") runTD(r, detail);
      else if (mode === "bu") runBU(r, detail);
      else runNat(r, detail);
      const lo = mergeStats.reduce((s, [m, k]) => s + Math.min(m, k), 0);
      const hi = mergeStats.reduce((s, [m, k]) => s + m + k - 1, 0);
      r.push(frame(`排序完成：${esc(arrText())}。共做 ${mergeStats.length} 次合併、比較 <b>${cmpTotal}</b> 次。` + (mergeStats.length ? `${mode === "nat" ? "run 的長度固定成這次的樣子時" : "用同樣的切法"}，任何輸入的比較次數都介於 Σmin(m, n) = ${lo} 和 Σ(m + n − 1) = ${hi} 之間（n log₂n ≈ ${Math.round(n * Math.log2(n))}）。` : ""), null, { found: [0, n - 1] }));
      player.resize(W, LOGY + Math.max(1, records.length) * RG);
      return r.frames;
    }

    // ---------- 輸入 ----------
    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入要排序的數字，用空白或逗號分隔。";
      if (toks.length > MAXN) return `最多 ${MAXN} 個數字，畫面才放得下（你輸入了 ${toks.length} 個）。`;
      const v = toks.map(Number);
      if (v.some((x) => !Number.isInteger(x) || x < 0 || x > 999)) return "只能輸入 0～999 的整數。";
      return v;
    }
    function error(msg) {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      n = 0; A = []; T = []; segs = new Map(); records = []; cmpTotal = 0; rowLabels = []; edgesUp = [];
      header = NAME[mode];
      player.resize(W, LOGY - 30);
      player.load([frame(`${iconHTML("alert")} ${esc(msg)}`, null)], { autoplay: false });
    }
    function go(action, autoplay = true) {
      lastAction = action;
      const v = parse(input.value);
      if (typeof v === "string") return error(v);
      player.load(run(v, action === "detail"), { autoplay });
    }

    const input = ui.input(player, { placeholder: "例如 38 16 72 45", value: "38 16 72 45 9 63 27 54", width: 210 });
    ui.button(player, "逐步比較", () => go("detail"));
    ui.button(player, "完整排序", () => go("full"));
    const modeBtn = ui.button(player, "", () => {
      mode = mode === "td" ? "bu" : mode === "bu" ? "nat" : "td";
      modeBtn.textContent = "做法：" + SHORT[mode];
      go(lastAction, false);
    }, "ghost");
    modeBtn.textContent = "做法：" + SHORT[mode];
    const ex = (v) => () => { input.value = v; go(lastAction); };
    ui.button(player, "例：10 個", ex("64 25 12 22 11 90 37 48 8 73"), "ghost");
    ui.button(player, "例：已排序", ex("1 2 3 4 5 6 7 8"), "ghost");
    ui.button(player, "例：比較最多", ex("1 5 3 7 2 6 4 8"), "ghost");
    ui.button(player, "例：有重複", ex("5 3 5 1 3 5"), "ghost");
    ui.button(player, "隨機", () => {
      const k = 6 + Math.floor(Math.random() * 5), v = [];
      for (let t = 0; t < k; t++) v.push(10 + Math.floor(Math.random() * 90));
      input.value = v.join(" "); go(lastAction);
    }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && go(lastAction));

    // 初始示範：top-down 逐步比較
    const demo = run(parse(input.value), true);
    demo[0].caption = iconHTML("play") + " 按播放看 <b>Top-down merge sort</b>：上方的分割樹一路對半切到 1 個元素，再兩兩合併；合併時 i、j 比較兩段開頭，小的寫進 tmp[k]。可以切換「做法」比較 bottom-up 與 natural，或按「完整排序」只看每次切分與合併的結果。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================

  // 圖 1：合併到一半的狀態
  figure("merge-sort-merge-step", () => {
    const g = 52, x = (k) => 150 + k * g, AYf = 72, TYf = 176;
    const a = [12, 25, 40, 58, 8, 30, 33, 61, 70];
    const taken = new Set([0, 1, 4, 5]);
    const nodes = [], labels = [], pointers = [];
    a.forEach((v, k) => {
      nodes.push({ id: "g" + k, label: "", shape: "box", x: x(k), y: AYf, w: g - 8, h: 38, state: "ghost" });
      if (!taken.has(k)) nodes.push({ id: "a" + k, label: v, shape: "box", x: x(k), y: AYf, w: g - 8, h: 38, state: k === 2 || k === 6 ? "compare" : "default" });
      labels.push({ id: "i" + k, x: x(k), y: AYf - 30, text: String(k) });
      nodes.push({ id: "t" + k, label: "", shape: "box", x: x(k), y: TYf, w: g - 8, h: 38, state: "ghost" });
    });
    [8, 12, 25, 30].forEach((v, k) => nodes.push({ id: "tv" + k, label: v, shape: "box", x: x(k), y: TYf, w: g - 8, h: 38, state: k === 3 ? "new" : "visited" }));
    pointers.push({ id: "pi", label: "i", target: "g2", dir: "down", state: "compare" });
    pointers.push({ id: "pj", label: "j", target: "g6", dir: "down", state: "compare" });
    pointers.push({ id: "pk", label: "k", target: "t4", dir: "down", state: "default" });
    labels.push({ id: "L", x: (x(0) + x(3)) / 2, y: 16, text: "左半 a[0..3]（已排好）", cls: "strong" });
    labels.push({ id: "R", x: (x(4) + x(8)) / 2, y: 16, text: "右半 a[4..8]（已排好）", cls: "strong" });
    labels.push({ id: "la", x: 16, y: AYf, text: "a[ ]", anchor: "start", cls: "strong" });
    labels.push({ id: "lt", x: 16, y: TYf, text: "tmp[ ]", anchor: "start", cls: "strong" });
    labels.push({ id: "nx", x: 380, y: 250, text: "下一步：比較 40 和 33，33 比較小，寫進 tmp[4]，j 往右", cls: "strong" });
    return { width: 680, height: 270, nodes, labels, pointers };
  });

  // 圖 2：top-down 的切分與合併
  figure("merge-sort-split-tree", () => {
    const g = 62, x = (k) => 150 + k * g, y = (r) => 30 + r * 52;
    const nodes = [], edges = [], labels = [];
    const box = (id, lo, hi, r, text, state, sub) => nodes.push({ id, label: text, shape: "box", x: (x(lo) + x(hi)) / 2, y: y(r), w: (hi - lo + 1) * g - 10, h: 28, state, sub });
    const A0 = [38, 16, 72, 45, 9, 63, 27, 54];
    const t = (arr) => arr.join(" ");
    box("d0", 0, 7, 0, t(A0), "default");
    box("d1a", 0, 3, 1, t(A0.slice(0, 4)), "default"); box("d1b", 4, 7, 1, t(A0.slice(4)), "default");
    for (let q = 0; q < 4; q++) box("d2" + q, 2 * q, 2 * q + 1, 2, t(A0.slice(2 * q, 2 * q + 2)), "default");
    for (let q = 0; q < 8; q++) box("l" + q, q, q, 3, String(A0[q]), "visited");
    const pairs = [[16, 38], [45, 72], [9, 63], [27, 54]], ord = ["#1", "#2", "#4", "#5"];
    pairs.forEach((p, q) => box("m2" + q, 2 * q, 2 * q + 1, 4, t(p), "found", "合併 " + ord[q]));
    box("m1a", 0, 3, 5, "16 38 45 72", "found", "合併 #3"); box("m1b", 4, 7, 5, "9 27 54 63", "found", "合併 #6");
    box("m0", 0, 7, 6, "9 16 27 38 45 54 63 72", "found", "合併 #7（比較 7 次）");
    edges.push({ from: "d0", to: "d1a" }, { from: "d0", to: "d1b" });
    for (let q = 0; q < 4; q++) edges.push({ from: q < 2 ? "d1a" : "d1b", to: "d2" + q });
    for (let q = 0; q < 8; q++) edges.push({ from: "d2" + (q >> 1), to: "l" + q });
    for (let q = 0; q < 8; q++) edges.push({ from: "l" + q, to: "m2" + (q >> 1), directed: true });
    for (let q = 0; q < 4; q++) edges.push({ from: "m2" + q, to: q < 2 ? "m1a" : "m1b", directed: true });
    edges.push({ from: "m1a", to: "m0", directed: true }, { from: "m1b", to: "m0", directed: true });
    labels.push({ id: "dv", x: 16, y: y(1), text: "切分", anchor: "start", cls: "strong" });
    labels.push({ id: "dv2", x: 16, y: y(1) + 20, text: "只算 mid", anchor: "start" });
    labels.push({ id: "mg", x: 16, y: y(5), text: "合併", anchor: "start", cls: "strong" });
    labels.push({ id: "mg2", x: 16, y: y(5) + 20, text: "真正比較", anchor: "start" });
    return { width: 680, height: 400, nodes, edges, labels };
  });

  // 圖 3：n = 10 時 top-down 與 bottom-up 的分組不同
  figure("merge-sort-td-vs-bu", () => {
    const g = 32, y = (r) => 62 + r * 40, nodes = [], labels = [];
    const A0 = [64, 25, 12, 22, 11, 90, 37, 48, 8, 73];
    const srt = (lo, hi) => A0.slice(lo, hi + 1).sort((p, q) => p - q).join(" ");
    const panel = (pfx, x0, rows) => rows.forEach((segsRow, r) => segsRow.forEach(([lo, hi, st]) => nodes.push({
      id: `${pfx}${r}_${lo}`, label: srt(lo, hi), shape: "box", x: x0 + ((lo + hi) / 2) * g, y: y(r), w: (hi - lo + 1) * g - 6, h: 26, state: st || (hi > lo ? "found" : "visited"),
    })));
    panel("t", 34, [
      [[0, 9, "compare"]],
      [[0, 4], [5, 9]],
      [[0, 2], [3, 4], [5, 7], [8, 9]],
      [[0, 1], [2, 2], [3, 3], [4, 4], [5, 6], [7, 7], [8, 8], [9, 9]],
      [[0, 0], [1, 1], [5, 5], [6, 6]],
    ]);
    panel("b", 366, [
      [[0, 9, "compare"]],
      [[0, 7], [8, 9]],
      [[0, 3], [4, 7], [8, 9]],
      [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9]],
      [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9]],
    ]);
    labels.push({ id: "tt", x: 34 + 4.5 * g, y: 22, text: "Top-down：由上往下對半切", cls: "strong" });
    labels.push({ id: "bt", x: 366 + 4.5 * g, y: 22, text: "Bottom-up：由下往上，run 長度加倍", cls: "strong" });
    labels.push({ id: "tb", x: 34 + 4.5 * g, y: 270, text: "最後一次合併 5 + 5，總比較 22 次" });
    labels.push({ id: "bb", x: 366 + 4.5 * g, y: 270, text: "最後一次合併 8 + 2，總比較 26 次" });
    return { width: 680, height: 290, nodes, labels };
  });
})();
