/* =====================================================================
   Heap Sort（堆積排序）主題的視覺化
   - heap-sort : 輸入陣列，同時畫成完全二元樹與陣列。
                 「建 heap」逐次比較顯示第一階段；「下一回合」一次做一回合（第一次按是建 heap）；
                 「完整排序」每次 siftDown 濃縮成一步，記錄每回合結束的陣列與累計比較次數。
                 可切換建法（由下往上／逐一插入）與顯示細節（每次比較／只看結果）。
   - 靜態圖：heap-sort-state、heap-sort-one-round、heap-sort-build-compare、heap-sort-unstable
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build_viz.py 從 code/data-structures/heap-sort.c 抽出 */
  const SRC = {
    "siftDown": [
      "void siftDown(int a[], int i, int size) {",
      "  while (2 * i <= size) {                      /* 還有子節點就繼續 */",
      "    int c = 2 * i;                             /* 先假設左子比較大 */",
      "    if (c + 1 <= size && a[c + 1] > a[c]) c++; /* 右子更大就改選右子 */",
      "    if (a[i] >= a[c]) break;                   /* 比兩個子節點都大，停 */",
      "    swap(&a[i], &a[c]);",
      "    i = c;",
      "  }",
      "}"
    ],
    "buildHeap": [
      "void buildHeap(int a[], int n) {",
      "  for (int i = n / 2; i >= 1; i--)             /* 從最後一個內部節點往前 */",
      "    siftDown(a, i, n);",
      "}"
    ],
    "heapSort": [
      "void heapSort(int a[], int n) {",
      "  buildHeap(a, n);                             /* 第一階段：建 max heap */",
      "  for (int i = n; i >= 2; i--) {               /* 第二階段：n - 1 回合 */",
      "    swap(&a[1], &a[i]);                        /* 最大值換到 heap 的最後一格 */",
      "    siftDown(a, 1, i - 1);                     /* heap 縮成 a[1..i-1]，根往下沉 */",
      "  }",
      "}"
    ],
    "buildHeapByInsert": [
      "void buildHeapByInsert(int a[], int n) {",
      "  for (int k = 2; k <= n; k++) {               /* a[1..k-1] 已是 heap，把 a[k] 插進去 */",
      "    int i = k;",
      "    while (i > 1 && a[i] > a[i / 2]) {         /* 比父節點大就往上換 */",
      "      swap(&a[i], &a[i / 2]);",
      "      i /= 2;",
      "    }",
      "  }",
      "}"
    ],
    "heapSortByInsert": [
      "void heapSortByInsert(int a[], int n) {",
      "  buildHeapByInsert(a, n);                     /* 改用逐一插入建 heap */",
      "  for (int i = n; i >= 2; i--) {",
      "    swap(&a[1], &a[i]);",
      "    siftDown(a, 1, i - 1);",
      "  }",
      "}"
    ]
  };
  /* CODE-END */
  const CODE = {
    bottom: SRC.siftDown.concat([""], SRC.buildHeap, [""], SRC.heapSort),
    insert: SRC.buildHeapByInsert.concat([""], SRC.siftDown, [""], SRC.heapSortByInsert),
  };

  const W = 680, MAXN = 15;
  const tpos = (i) => {                     // i 從 1 開始
    const d = Math.floor(Math.log2(i)), k = i - 2 ** d, span = 600;
    return { x: W / 2 - span / 2 + (k + 0.5) * span / 2 ** d, y: 72 + d * 54 };
  };
  const AX = (i) => 52 + (i - 1) * 41, AY = 302;
  const RY = 376, RGAP = 17;                // 回合紀錄

  register("heap-sort", function (root) {
    let method = "bottom", detail = false;
    const player = new Player(root, {
      title: "Heap Sort 堆積排序",
      width: W, height: RY, code: CODE.bottom, wide: true,
      legend: [["active", "正在往下沉／往上浮"], ["compare", "比較中"], ["new", "剛交換到尾端"], ["visited", "已是 heap 的子樹／走過的路徑"], ["found", "已排好"], ["muted", "已離開 heap"]],
    });
    const ln = (s) => CODE[method].findIndex((l) => l.includes(s)) + 1;

    // ---------- 模型 ----------
    // a[1..n] 放 {id, v, t}；size = 目前 heap 大小；built = 是否已建好 heap
    let a = [null], n = 0, size = 0, built = false, cmp = 0, round = 0, records = [], phase = "";

    const lab = (e) => e.v + (e.t || "");
    const arrText = () => {
      const h = [], s = [];
      for (let k = 1; k <= n; k++) (k <= size ? h : s).push(lab(a[k]));
      if (!h.length) return s.join(" ");
      return h.join(" ") + (s.length ? " | " + s.join(" ") : "");
    };

    function frame(caption, line, opt = {}) {
      const st = opt.states || {};
      const nodes = [], edges = [], labels = [], pointers = [];
      for (let i = 1; i <= n; i++) {
        const e = a[i], p = tpos(i), out = i > size;
        const s = st[i] || (out ? (opt.justOut === i ? "new" : "muted") : "default");
        nodes.push({ id: e.id, label: lab(e), x: p.x, y: p.y, r: 19, state: s });
        if (i > 1) {
          const pi = Math.floor(i / 2);
          const hot = (x) => x === "active" || x === "compare" || x === "found";
          const faded = out || st[i] === "muted";
          const es = faded ? "muted" : st[i] === "visited" && st[pi] === "visited" ? "visited" : hot(st[i]) && hot(st[pi]) ? "compare" : "default";
          edges.push({ from: a[pi].id, to: e.id, state: es, dashed: faded });
        }
        const as = st[i] || (out ? (opt.justOut === i ? "new" : "found") : "default");
        nodes.push({ id: "a" + e.id, label: lab(e), shape: "box", x: AX(i), y: AY, w: 36, h: 32, state: as });
        labels.push({ id: "ix" + i, x: AX(i), y: AY + 32, text: `[${i}]` });
      }
      if (n) {
        labels.push({ id: "arr", x: 32, y: AY - 30, anchor: "start", text: size === 0 ? `陣列 a[1..${n}]：全部排好` : size < n ? `陣列 a[1..${n}]：a[1..${size}] 是 heap，a[${size + 1}..${n}] 已排好` : `陣列 a[1..${n}]` });
      }
      if (opt.i) pointers.push({ id: "pi", label: opt.iname || "i", target: "a" + a[opt.i].id, dir: "up", state: "active" });
      labels.push({ id: "stat", x: 20, y: 16, anchor: "start", text: `建 heap：${method === "bottom" ? "由下往上" : "逐一插入"}${phase ? " · " + phase : ""}` });
      labels.push({ id: "cnt", x: W - 20, y: 16, anchor: "end", text: `累計比較 ${cmp} 次` });
      if (!n) labels.push({ id: "empty", x: W / 2, y: 150, text: "（沒有資料）" });
      labels.push({ id: "rhead", x: 20, y: RY - 20, anchor: "start", text: records.length ? "每回合結束時的陣列（直線 | 右邊是已排好的部分）" : "", cls: "strong" });
      records.forEach((t, k) => labels.push({ id: "rec" + k, x: 20, y: RY + k * RGAP, anchor: "start", text: t, cls: k === records.length - 1 && opt.newRec ? "strong" : "" }));
      return { nodes, edges, pointers, labels, caption, line };
    }

    const sw = (x, y) => { const t = a[x]; a[x] = a[y]; a[y] = t; };
    const fit = () => player.resize(W, RY + Math.max(0, records.length) * RGAP + (records.length ? 4 : 0));

    // ---------- siftDown：mode = "detail"（每次比較一步）、"swap"（每次交換一步）、"quiet"（只回傳路徑）----------
    function siftDown(r, i, lim, mode, base, extra) {
      const path = [i], L = {
        both: ln("if (c + 1 <= size"), stop: ln("if (a[i] >= a[c]) break"), swap: ln("swap(&a[i], &a[c])"), loop: ln("while (2 * i <= size)"),
      };
      const S = (o) => Object.assign({}, base, o);
      const show = mode !== "quiet";
      while (2 * i <= lim) {
        let c = 2 * i;
        const both = c + 1 <= lim;
        if (both) cmp++;
        if (mode === "detail") r.push(frame(both ? `${lab(a[i])} 有兩個子節點 ${lab(a[c])}、${lab(a[c + 1])}，先比一次挑<b>比較大</b>的（${a[c + 1].v > a[c].v ? lab(a[c + 1]) : lab(a[c])}）。` : `${lab(a[i])} 只有左子節點 ${lab(a[c])}（2 × ${i} + 1 &gt; ${lim}），不用挑。`, L.both, Object.assign({ states: S({ [i]: "active", [c]: "compare", ...(both ? { [c + 1]: "compare" } : {}) }) }, extra)));
        if (both && a[c + 1].v > a[c].v) c++;
        cmp++;
        if (a[i].v >= a[c].v) {
          if (mode === "detail") r.push(frame(`${lab(a[i])} ≥ ${lab(a[c])}，比較大的子節點都不比它大，<b>停</b>。`, L.stop, Object.assign({ states: S({ [i]: "found", [c]: "compare" }) }, extra)));
          return path;
        }
        const x = lab(a[i]), y = lab(a[c]);
        sw(i, c);
        path.push(c);
        if (show) r.push(frame(`${x} &lt; ${y}：${mode === "swap" ? `較大的子節點是 ${y}，` : ""}違反「父 ≥ 子」，<b>交換</b>，${y} 往上、${x} 往下沉到位置 ${c}。`, mode === "detail" ? L.swap : [L.stop, L.swap], Object.assign({ states: S({ [c]: "active", [i]: "compare" }) }, extra)));
        i = c;
      }
      if (mode === "detail") r.push(frame(`${lab(a[i])} 到了葉子（2 × ${i} &gt; ${lim}），停。`, L.loop, Object.assign({ states: S({ [i]: "found" }) }, extra)));
      return path;
    }

    // ---------- 逐一插入的往上浮 ----------
    function siftUp(r, k, mode) {
      let i = k;
      const L = { cmp: ln("while (i > 1 && a[i] > a[i / 2])"), swap: ln("swap(&a[i], &a[i / 2])") };
      const path = [i];
      const base = {};
      for (let t = 1; t < k; t++) base[t] = "visited";
      for (let t = k + 1; t <= n; t++) base[t] = "muted";
      const S = (o) => Object.assign({}, base, o);
      while (i > 1) {
        const p = Math.floor(i / 2);
        cmp++;
        if (a[i].v <= a[p].v) {
          if (mode === "detail") r.push(frame(`${lab(a[i])} ≤ 父節點 ${lab(a[p])}，<b>停</b>。`, L.cmp, { states: S({ [i]: "found", [p]: "compare" }), i: k, iname: "k" }));
          return path;
        }
        const x = lab(a[i]), y = lab(a[p]);
        sw(i, p);
        path.push(p);
        if (mode === "detail") r.push(frame(`${x} &gt; 父節點 ${y}，<b>交換</b>，${x} 往上浮到位置 ${p}。`, L.swap, { states: S({ [p]: "active", [i]: "compare" }), i: k, iname: "k" }));
        i = p;
      }
      if (mode === "detail") r.push(frame(`${lab(a[1])} 浮到根了，停。`, L.cmp, { states: S({ 1: "found" }), i: k, iname: "k" }));
      return path;
    }

    // ---------- 第一階段 ----------
    function build(r, mode) {      // mode："detail" 每次比較、"brief" 每個節點一步
      phase = "第一階段：建 max heap";
      size = n;
      const c0 = cmp;
      if (method === "bottom") {
        r.push(frame(`第一階段：${n} 個數照順序放在 a[1..${n}]，形狀已是完全二元樹。從<b>最後一個內部節點</b> i = ⌊${n} / 2⌋ = ${Math.floor(n / 2)} 開始往前，對每個節點做 siftDown。（葉子本身就是 heap，不用處理。）`, ln("for (int i = n / 2; i >= 1; i--)")));
        for (let i = Math.floor(n / 2); i >= 1; i--) {
          const base = {};
          for (let k = i + 1; k <= n; k++) base[k] = "visited";
          if (mode === "detail") {
            r.push(frame(`i = ${i}：a[${i}] = ${lab(a[i])} 底下的兩棵子樹都已經是 heap，只要把它往下沉。`, ln("siftDown(a, i, n)"), { states: Object.assign({}, base, { [i]: "active" }), i }));
            siftDown(r, i, n, "detail", base, { i });
          } else {
            const before = lab(a[i]);
            const path = siftDown(r, i, n, "quiet", base, { i });
            const st = Object.assign({}, base);
            path.forEach((p) => (st[p] = "visited"));
            st[path[path.length - 1]] = "active";
            r.push(frame(path.length === 1 ? `i = ${i}：${before} 不小於它的子節點，不用動。` : `i = ${i}：${before} 往下沉 ${path.length - 1} 層，停在位置 ${path[path.length - 1]}（路徑 ${path.map((p) => "a[" + p + "]").join(" → ")}）。`, ln("siftDown(a, i, n)"), { states: st, i }));
          }
        }
      } else {
        r.push(frame(`第一階段（逐一插入）：把 a[1] 當成只有 1 個元素的 heap，再把 a[2]、a[3]……依序「插入」：每個新元素放在 heap 最後面往上浮。`, ln("for (int k = 2; k <= n; k++)")));
        for (let k = 2; k <= n; k++) {
          if (mode === "detail") {
            const base = {};
            for (let t = 1; t < k; t++) base[t] = "visited";
            for (let t = k + 1; t <= n; t++) base[t] = "muted";
            r.push(frame(`k = ${k}：a[1..${k - 1}] 已經是 heap，把 a[${k}] = ${lab(a[k])} 插進去。`, ln("int i = k;"), { states: Object.assign({}, base, { [k]: "active" }), i: k, iname: "k" }));
            siftUp(r, k, "detail");
          } else {
            const before = lab(a[k]);
            const path = siftUp(r, k, "quiet");
            const st = {};
            for (let t = 1; t <= k; t++) st[t] = "visited";
            for (let t = k + 1; t <= n; t++) st[t] = "muted";
            st[path[path.length - 1]] = "active";
            r.push(frame(path.length === 1 ? `k = ${k}：插入 ${before}，不比父節點大，留在原位。` : `k = ${k}：插入 ${before}，往上浮 ${path.length - 1} 層到位置 ${path[path.length - 1]}。`, ln("while (i > 1 && a[i] > a[i / 2])"), { states: st, i: k, iname: "k" }));
          }
        }
      }
      built = true;
      records.push(`建 heap 後：${arrText()}（比較 ${cmp - c0} 次）`);
      const all = {};
      for (let k = 1; k <= n; k++) all[k] = "visited";
      r.push(frame(`第一階段完成，a[1..${n}] 是 max heap，最大值 ${lab(a[1])} 在根。這一階段比較了 ${cmp - c0} 次。` + (method === "bottom" ? "由下往上建 heap 是 O(n)。" : "逐一插入建 heap 最差 O(n log n)，結果也可能和由下往上不同。"), ln(method === "bottom" ? "buildHeap(a, n);" : "buildHeapByInsert(a, n);"), { states: all, newRec: true }));
    }

    // ---------- 第二階段的一回合 ----------
    function oneRound(r, mode) {   // mode："detail"、"brief"
      phase = "第二階段：取出最大值";
      round++;
      const i = size, top = lab(a[1]), last = lab(a[i]);
      const c0 = cmp;
      sw(1, i);
      size = i - 1;
      r.push(frame(`<b>第 ${round} 回合</b>：heap 是 a[1..${i}]，最大值在根 a[1] = ${top}。把它和 heap 最後一格 a[${i}] = ${last} <b>交換</b>：${top} 就待在最終位置 a[${i}]，heap 縮成 a[1..${i - 1}]。`, ln("swap(&a[1], &a[i])"), { justOut: i, states: i > 1 ? { 1: "active" } : {}, i, newRec: false }));
      if (size >= 2) {
        if (mode === "detail") {
          r.push(frame(`換上來的 ${last} 在根，很可能太小，對 a[1..${size}] 的根做 siftDown。`, ln("siftDown(a, 1, i - 1)"), { justOut: i, states: { 1: "active" } }));
          siftDown(r, 1, size, "detail", {}, { justOut: i });
        } else {
          const path = siftDown(r, 1, size, "quiet", {});
          const st = {};
          path.forEach((p) => (st[p] = "visited"));
          st[path[path.length - 1]] = "active";
          records.push(`第 ${round} 回合：${arrText()}（累計 ${cmp} 次）`);
          r.push(frame(path.length === 1 ? `${last} 不小於子節點，siftDown 不用動。這回合比較 ${cmp - c0} 次。` : `${last} 從根往下沉 ${path.length - 1} 層，停在位置 ${path[path.length - 1]}（路徑 ${path.map((p) => "a[" + p + "]").join(" → ")}），heap 恢復。這回合比較 ${cmp - c0} 次。`, ln("siftDown(a, 1, i - 1)"), { states: st, newRec: true }));
          return;
        }
      }
      records.push(`第 ${round} 回合：${arrText()}（累計 ${cmp} 次）`);
      const msg = size === 1 ? `heap 只剩 a[1] 一個元素，不用 siftDown，它自然是最小的。` : `heap 恢復，最大值又在根了。這回合比較 ${cmp - c0} 次。`;
      r.push(frame(`第 ${round} 回合結束：${msg}`, size === 1 ? ln("for (int i = n; i >= 2; i--)") : ln("siftDown(a, 1, i - 1)"), { newRec: true }));
    }

    function finish(r) {
      phase = "完成";
      size = 0;                                   // 最後剩下的 a[1] 也是排好的
      const lg = Math.log2(n);
      r.push(frame(`排序完成：共 ${n - 1} 回合，總共比較 <b>${cmp}</b> 次。對照 n = ${n}：2n log₂n ≈ ${Math.round(2 * n * lg)} 是上界的量級；heap sort 不管輸入長怎樣都是 O(n log n)。`, null));
    }

    // ---------- 動作 ----------
    function reset(vals) {
      const cnt = {}, seen = {};
      vals.forEach((v) => (cnt[v] = (cnt[v] || 0) + 1));
      a = [null].concat(vals.map((v, k) => {
        let t = "";
        if (cnt[v] > 1) { seen[v] = (seen[v] || 0) + 1; t = "abcdefghijklmno"[seen[v] - 1]; }
        return { id: "e" + k, v, t };
      }));
      n = vals.length; size = n; built = false; cmp = 0; round = 0; records = []; phase = "";
      player.setCode(CODE[method]);
    }
    function intro(r) {
      const dup = a.slice(1).some((e) => e.t);
      r.push(frame(`輸入 ${n} 個數，放在 a[1..${n}]（a[0] 不用，父節點 i / 2、子節點 2i、2i + 1）。上面的樹和下面的陣列是同一份資料。` + (dup ? "相同的數用 a、b、c 標出原本的先後順序，最後可以看出 heap sort 不穩定。" : ""), null));
    }
    function doBuild() {
      const r = new Recorder();
      intro(r);
      if (n === 1) { built = true; r.push(frame("只有 1 個元素：沒有內部節點（⌊1 / 2⌋ = 0），迴圈一次都不執行，本身就是 heap。", ln(method === "bottom" ? "for (int i = n / 2; i >= 1; i--)" : "for (int k = 2; k <= n; k++)"))); fit(); return r.frames; }
      build(r, "detail");                         // 「建 heap」固定逐次比較
      fit();
      return r.frames;
    }
    function doFull() {
      const r = new Recorder();
      intro(r);
      if (n === 1) { size = 1; built = true; r.push(frame("只有 1 個元素：建 heap 和排序的迴圈都不會執行，本身就是排好的。", ln("for (int i = n; i >= 2; i--)"))); fit(); return r.frames; }
      build(r, detail ? "detail" : "brief");
      while (size >= 2) oneRound(r, detail ? "detail" : "brief");
      finish(r);
      fit();
      return r.frames;
    }
    function doNext() {
      const r = new Recorder();
      if (!built) {
        if (n === 1) { built = true; r.push(frame("只有 1 個元素，本身就是 heap，也已經排好。", null)); return r.frames; }
        r.push(frame(`第一次按「下一回合」先做<b>第一階段</b>：把 a[1..${n}] 建成 max heap。之後每按一次做一回合。`, null));
        build(r, detail ? "detail" : "brief");
      } else if (size >= 2) {
        oneRound(r, "detail");
        if (size === 1) finish(r);
      } else {
        r.push(frame(`已經排好了：${esc(arrText())}。要重來請按「完整排序」或「建 heap」，或換一組數字。`, null));
      }
      fit();
      return r.frames;
    }

    // ---------- 輸入 ----------
    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入要排序的數字，用空白或逗號分隔。";
      if (toks.length > MAXN) return `最多 ${MAXN} 個數字（樹 4 層），畫面才放得下（你輸入了 ${toks.length} 個）。`;
      const vs = toks.map(Number);
      if (vs.some((v) => !Number.isInteger(v) || v < 0 || v > 999)) return "只能輸入 0～999 的整數。";
      return vs;
    }
    function error(msg) {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      a = [null]; n = 0; size = 0; built = false; records = []; cmp = 0; round = 0; phase = "";
      fit();
      player.load([frame(`${iconHTML("alert")} ${esc(msg)}`, null)], { autoplay: false });
    }
    let lastAction = "full", loadedText = null;
    function go(action, autoplay = true) {
      lastAction = action;
      const vs = parse(input.value);
      if (typeof vs === "string") return error(vs);
      reset(vs);
      loadedText = input.value;
      player.load(action === "build" ? doBuild() : doFull(), { autoplay });
    }
    function next() {
      if (!n || input.value !== loadedText) {     // 還沒載入或改了輸入：從頭開始
        const vs = parse(input.value);
        if (typeof vs === "string") return error(vs);
        reset(vs);
        loadedText = input.value;
      }
      lastAction = "next";
      player.setCode(CODE[method]);
      player.load(doNext(), { autoplay: true });
    }
    function relabel() {
      methodBtn.textContent = "建法：" + (method === "bottom" ? "由下往上" : "逐一插入");
      detailBtn.textContent = "顯示：" + (detail ? "每次比較" : "只看結果");
    }

    const input = ui.input(player, { placeholder: "例如 5 13 2 25", value: "26 5 77 1 61 11 59 15 48 19", width: 210 });
    ui.button(player, "完整排序", () => go("full"));
    ui.button(player, "建 heap", () => go("build"));
    ui.button(player, "下一回合", next);
    const methodBtn = ui.button(player, "", () => { method = method === "bottom" ? "insert" : "bottom"; relabel(); go(lastAction === "build" ? "build" : "full", false); }, "ghost");
    const detailBtn = ui.button(player, "", () => { detail = !detail; relabel(); if (lastAction === "full") go("full", false); }, "ghost");
    const ex = (vals) => () => { input.value = vals; go(lastAction === "build" ? "build" : "full"); };
    ui.button(player, "例：考古題", ex("5 13 2 25 7 17 20 8 4"), "ghost");
    ui.button(player, "例：不穩定", ex("5 5 3"), "ghost");
    ui.button(player, "例：已排序", ex("1 2 3 4 5 6 7 8 9 10"), "ghost");
    ui.button(player, "例：全部相同", ex("4 4 4 4 4 4 4 4 4 4"), "ghost");
    ui.button(player, "隨機", () => {
      const k = 7 + Math.floor(Math.random() * 6), vs = [];
      for (let t = 0; t < k; t++) vs.push(1 + Math.floor(Math.random() * 99));
      input.value = vs.join(" "); go(lastAction === "build" ? "build" : "full");
    }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && go(lastAction === "build" ? "build" : "full"));
    relabel();

    // 初始示範：完整排序（只看結果）
    reset(parse(input.value));
    loadedText = input.value;
    const demo = doFull();
    demo[0].caption = iconHTML("play") + " 按播放看<b>完整的 heap sort</b>：先由下往上建 max heap，再每回合把根（最大值）和 heap 最後一格交換、往下沉。已排好的尾端在樹上變淡、在陣列裡變綠，下方會記下每回合結束的陣列。想看每一次比較，按「顯示」切換，或用「下一回合」一回合一回合走。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const tp = (i, cx, top, gap, span) => {
    const d = Math.floor(Math.log2(i)), k = i - 2 ** d;
    return { x: cx - span / 2 + (k + 0.5) * span / 2 ** d, y: top + d * gap };
  };
  function tree(vals, cx, top, gap, span, pfx, stOf, r = 17) {
    const nodes = [], edges = [];
    vals.forEach((v, k) => {
      const i = k + 1, p = tp(i, cx, top, gap, span), s = stOf ? stOf(i) : "default";
      nodes.push({ id: pfx + i, label: v, x: p.x, y: p.y, r, state: s });
      if (i > 1) edges.push({ from: pfx + Math.floor(i / 2), to: pfx + i, state: s === "muted" ? "muted" : "default", dashed: s === "muted" });
    });
    return { nodes, edges };
  }
  function row(vals, x0, y, pfx, stOf, w = 34, gapx = 37, idx = true) {
    const nodes = [], labels = [];
    vals.forEach((v, k) => {
      nodes.push({ id: pfx + k, label: v, shape: "box", x: x0 + k * gapx, y, w, h: 30, state: stOf ? stOf(k + 1) : "default" });
      if (idx) labels.push({ id: pfx + "i" + k, x: x0 + k * gapx, y: y + 29, text: `[${k + 1}]` });
    });
    return { nodes, labels };
  }

  // 圖 1：陣列前段是 heap、後段已排好（成大 112 例，第 3 回合結束）
  figure("heap-sort-state", () => {
    const vals = [13, 8, 5, 2, 7, 4, 17, 20, 25];
    const st = (i) => (i > 6 ? "muted" : "default");
    const T = tree(vals, 190, 40, 60, 340, "t", st);
    const R = row(vals, 384, 124, "a", (i) => (i > 6 ? "found" : "default"), 30, 33);
    return {
      width: 680, height: 260, nodes: T.nodes.concat(R.nodes), edges: T.edges,
      labels: R.labels.concat([
        { id: "h1", x: 384 + 2.5 * 33, y: 88, text: "heap a[1..6]", cls: "strong" },
        { id: "h2", x: 384 + 7 * 33, y: 88, text: "已排好", cls: "strong" },
        { id: "n1", x: 518, y: 196, text: "每回合 heap 少一格、排好的多一格" },
        { id: "n2", x: 518, y: 222, text: "樹上虛線的 17、20、25 已離開 heap" },
      ]),
    };
  });

  // 圖 2：一回合 = 交換根與尾端 + 根往下沉
  figure("heap-sort-one-round", () => {
    const A = tree([9, 7, 8, 3, 5, 6, 4], 115, 44, 56, 200, "a", (i) => (i === 1 || i === 7 ? "active" : "default"));
    const B = tree([4, 7, 8, 3, 5, 6, 9], 345, 44, 56, 200, "b", (i) => (i === 7 ? "muted" : i === 1 ? "active" : i === 3 ? "compare" : "default"));
    const C = tree([8, 7, 6, 3, 5, 4, 9], 575, 44, 56, 200, "c", (i) => (i === 7 ? "muted" : i === 1 || i === 3 || i === 6 ? "visited" : "default"));
    return {
      width: 690, height: 250,
      nodes: A.nodes.concat(B.nodes, C.nodes), edges: A.edges.concat(B.edges, C.edges),
      labels: [
        { id: "l1", x: 115, y: 200, text: "(a) max heap a[1..7]", cls: "strong" },
        { id: "l1b", x: 115, y: 224, text: "根 9 和尾端 4 交換" },
        { id: "l2", x: 345, y: 200, text: "(b) 9 排好，heap 剩 6 個", cls: "strong" },
        { id: "l2b", x: 345, y: 224, text: "4 太小，和較大的子 8 換" },
        { id: "l3", x: 575, y: 200, text: "(c) 4 再和 6 換，恢復", cls: "strong" },
        { id: "l3b", x: 575, y: 224, text: "陣列：8 7 6 3 5 4 | 9" },
      ],
    };
  });

  // 圖 3：兩種建法結果不同（中正 111 的輸入）
  figure("heap-sort-build-compare", () => {
    const bu = [99, 83, 45, 77, 29, 7, 44, 61, 14, 12];
    const ins = [99, 77, 83, 61, 29, 7, 44, 45, 14, 12];
    const diff = (i) => (bu[i - 1] !== ins[i - 1] ? "compare" : "default");
    const A = tree(bu, 170, 40, 52, 310, "a", diff, 16);
    const B = tree(ins, 510, 40, 52, 310, "b", diff, 16);
    return {
      width: 680, height: 282, nodes: A.nodes.concat(B.nodes), edges: A.edges.concat(B.edges),
      labels: [
        { id: "l1", x: 170, y: 244, text: "(a) 由下往上（heap sort 標準做法）", cls: "strong" },
        { id: "l1b", x: 170, y: 268, text: "99 83 45 77 29 7 44 61 14 12" },
        { id: "l2", x: 510, y: 244, text: "(b) 逐一插入", cls: "strong" },
        { id: "l2b", x: 510, y: 268, text: "99 77 83 61 29 7 44 45 14 12" },
      ],
    };
  });

  // 圖 4：不穩定的反例 5a 5b 3
  figure("heap-sort-unstable", () => {
    const steps = [
      { t: "輸入（已是 max heap）", v: ["5a", "5b", "3"], s: () => "default" },
      { t: "第 1 回合：5a 和 3 交換", v: ["3", "5b", "5a"], s: (i) => (i === 3 ? "found" : i === 1 ? "active" : "default") },
      { t: "3 往下沉，和 5b 交換", v: ["5b", "3", "5a"], s: (i) => (i === 3 ? "found" : i === 1 ? "compare" : i === 2 ? "active" : "default") },
      { t: "第 2 回合：5b 和 3 交換，完成", v: ["3", "5b", "5a"], s: (i) => (i >= 2 ? "found" : "default") },
    ];
    let nodes = [], labels = [];
    steps.forEach((st, k) => {
      const y = 36 + k * 50;
      const R = row(st.v, 330, y, "r" + k + "_", st.s, 40, 46, false);
      nodes = nodes.concat(R.nodes);
      labels.push({ id: "t" + k, x: 300, y: y + 5, text: st.t, anchor: "end" });
    });
    labels.push({ id: "w", x: 450, y: 41 + 3 * 50, text: "5b 跑到 5a 前面", anchor: "start", cls: "warn" });
    return { width: 680, height: 220, nodes, labels };
  });
})();
