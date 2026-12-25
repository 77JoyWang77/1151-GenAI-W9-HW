/* =====================================================================
   Binary Search（二分搜尋）主題的視覺化
   - binary-search                 : 輸入排序好的陣列與 x，切換「目標」（任一／第一個／最後一個／
                                     lower_bound／upper_bound）與「區間」（[l, r]／[l, r)），
                                     逐步顯示 l、mid、r 與每次比較，記錄比較次數
   - binary-search-comparison-tree : n 個元素的比較樹，標出搜尋 x 走過的路徑，
                                     最後算出成功與失敗的平均比較次數
   - 靜態圖：binary-search-trace、binary-search-intervals、binary-search-bounds、
             binary-search-comparison-tree-10、binary-search-predicate
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build_viz.py 從 code/data-structures/binary-search.c 抽出 */
  const SRC = {
    "binarySearch": [
      "int binarySearch(const int a[], int n, int x) {",
      "  int l = 0, r = n - 1;                       /* 搜尋範圍 a[l..r]，兩端都包含 */",
      "  while (l <= r) {                            /* l > r 時範圍才是空的 */",
      "    int mid = l + (r - l) / 2;                /* 不寫 (l + r) / 2，避免溢位 */",
      "    if (a[mid] == x) return mid;              /* 找到 */",
      "    else if (a[mid] < x) l = mid + 1;         /* x 只可能在右半邊 */",
      "    else r = mid - 1;                         /* x 只可能在左半邊 */",
      "  }",
      "  return -1;                                  /* 範圍空了：找不到 */",
      "}"
    ],
    "binarySearchHalfOpen": [
      "int binarySearchHalfOpen(const int a[], int n, int x) {",
      "  int l = 0, r = n;                           /* 搜尋範圍 a[l..r-1]，r 不包含 */",
      "  while (l < r) {                             /* l == r 時範圍就空了 */",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] == x) return mid;",
      "    else if (a[mid] < x) l = mid + 1;",
      "    else r = mid;                             /* r 本來就不包含，mid 被排除 */",
      "  }",
      "  return -1;",
      "}"
    ],
    "firstOccurrence": [
      "int firstOccurrence(const int a[], int n, int x) {",
      "  int l = 0, r = n - 1, ans = -1;",
      "  while (l <= r) {",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] == x) { ans = mid; r = mid - 1; }   /* 先記下，再往左找更前面的 */",
      "    else if (a[mid] < x) l = mid + 1;",
      "    else r = mid - 1;",
      "  }",
      "  return ans;",
      "}"
    ],
    "lastOccurrence": [
      "int lastOccurrence(const int a[], int n, int x) {",
      "  int l = 0, r = n - 1, ans = -1;",
      "  while (l <= r) {",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] == x) { ans = mid; l = mid + 1; }   /* 先記下，再往右找更後面的 */",
      "    else if (a[mid] < x) l = mid + 1;",
      "    else r = mid - 1;",
      "  }",
      "  return ans;",
      "}"
    ],
    "firstOccurrenceHalfOpen": [
      "int firstOccurrenceHalfOpen(const int a[], int n, int x) {",
      "  int l = 0, r = n;",
      "  while (l < r) {                             /* 先找第一個 >= x 的位置 */",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] < x) l = mid + 1;",
      "    else r = mid;",
      "  }",
      "  return (l < n && a[l] == x) ? l : -1;       /* 再看那個位置是不是 x */",
      "}"
    ],
    "lastOccurrenceHalfOpen": [
      "int lastOccurrenceHalfOpen(const int a[], int n, int x) {",
      "  int l = 0, r = n;",
      "  while (l < r) {                             /* 先找第一個 > x 的位置 */",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] <= x) l = mid + 1;",
      "    else r = mid;",
      "  }",
      "  return (l > 0 && a[l - 1] == x) ? l - 1 : -1;   /* 它的前一格是不是 x */",
      "}"
    ],
    "lowerBound": [
      "int lowerBound(const int a[], int n, int x) {     /* 第一個 >= x 的位置 */",
      "  int l = 0, r = n;                           /* 答案在 0..n，n 代表「全部都 < x」 */",
      "  while (l < r) {",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] < x) l = mid + 1;              /* a[mid] 太小，答案在 mid 右邊 */",
      "    else r = mid;                             /* a[mid] >= x，mid 可能就是答案 */",
      "  }",
      "  return l;                                   /* l == r，就是答案 */",
      "}"
    ],
    "upperBound": [
      "int upperBound(const int a[], int n, int x) {     /* 第一個 > x 的位置 */",
      "  int l = 0, r = n;",
      "  while (l < r) {",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] <= x) l = mid + 1;             /* 等於 x 也要往右跳過 */",
      "    else r = mid;                             /* a[mid] > x，mid 可能就是答案 */",
      "  }",
      "  return l;",
      "}"
    ],
    "lowerBoundClosed": [
      "int lowerBoundClosed(const int a[], int n, int x) {",
      "  int l = 0, r = n - 1;",
      "  while (l <= r) {",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] < x) l = mid + 1;",
      "    else r = mid - 1;                         /* a[mid] >= x：答案是 mid 或更左邊 */",
      "  }",
      "  return l;                                   /* 結束時 l == r + 1，就是第一個 >= x */",
      "}"
    ],
    "upperBoundClosed": [
      "int upperBoundClosed(const int a[], int n, int x) {",
      "  int l = 0, r = n - 1;",
      "  while (l <= r) {",
      "    int mid = l + (r - l) / 2;",
      "    if (a[mid] <= x) l = mid + 1;",
      "    else r = mid - 1;                         /* a[mid] > x：答案是 mid 或更左邊 */",
      "  }",
      "  return l;                                   /* 第一個 > x */",
      "}"
    ]
  };
  /* CODE-END */

  // ===================================================================
  // 動畫 1：二分搜尋的各種寫法
  // ===================================================================
  const GOALS = ["any", "first", "last", "lower", "upper"];
  const GNAME = { any: "找任一個", first: "找第一個", last: "找最後一個", lower: "lower_bound", upper: "upper_bound" };
  const FN = {
    closed: { any: "binarySearch", first: "firstOccurrence", last: "lastOccurrence", lower: "lowerBoundClosed", upper: "upperBoundClosed" },
    half: { any: "binarySearchHalfOpen", first: "firstOccurrenceHalfOpen", last: "lastOccurrenceHalfOpen", lower: "lowerBound", upper: "upperBound" },
  };
  const W = 680, H = 356, MAXN = 16;
  const X = (k) => 48 + k * 37;
  const CY = 100, CW = 34, CH = 36;
  const LOGY = 214, LGAP = 20;
  const worstOf = (n) => Math.floor(Math.log2(n)) + 1;

  register("binary-search", function (root) {
    let goal = "any", conv = "closed";
    const player = new Player(root, {
      title: "Binary Search 二分搜尋",
      width: W, height: H, code: SRC.binarySearch, wide: true,
      legend: [["compare", "a[mid]：正在比較"], ["default", "還在範圍內"], ["muted", "已排除"], ["active", "ans：目前記下的候選"], ["found", "答案"], ["ghost", "a[n]：陣列外的位置"]],
    });
    let CODE = SRC.binarySearch;
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;

    let a = [], n = 0, x = 0, cmp = 0, log = [], half = false, showEnd = false;

    function frame(caption, line, o = {}) {
      const nodes = [], labels = [], pointers = [];
      for (let k = 0; k < n; k++) {
        let s = "default";
        const inRange = o.l == null ? true : (half ? k >= o.l && k < o.r : k >= o.l && k <= o.r);
        if (o.found === k) s = "found";
        else if (o.mid === k) s = "compare";
        else if (o.ans === k) s = "active";
        else if (!inRange) s = "muted";
        nodes.push({ id: "c" + k, label: String(a[k]), shape: "box", x: X(k), y: CY, w: CW, h: CH, state: s });
        labels.push({ id: "ix" + k, x: X(k), y: CY + 30, text: String(k) });
      }
      if (showEnd) {
        nodes.push({ id: "cend", label: "", shape: "box", x: X(n), y: CY, w: CW, h: CH, state: o.found === n ? "found" : "ghost" });
        labels.push({ id: "ixend", x: X(n), y: CY + 30, text: String(n) });
      }
      if (o.mid != null) pointers.push({ id: "pm", label: o.ans === o.mid ? "mid = ans" : "mid", x: X(o.mid), y: CY - CH / 2, dir: "up", state: "compare" });
      if (o.ans != null && o.ans >= 0 && o.ans !== o.mid) pointers.push({ id: "pa", label: "ans", x: X(o.ans), y: CY - CH / 2, dir: "up", state: "active" });
      if (o.l != null) {
        const same = o.l === o.r;
        pointers.push({ id: "pl", label: "l", x: X(o.l) - (same ? 11 : 0), y: CY + 40, dir: "down", state: "default" });
        pointers.push({ id: "pr", label: "r", x: X(o.r) + (same ? 11 : 0), y: CY + 40, dir: "down", state: "default" });
      }
      labels.push({ id: "mode", x: 16, y: 14, anchor: "start", text: `${GNAME[goal]} · ${half ? "半開區間 [l, r)" : "閉區間 [l, r]"} · x = ${x}` });
      labels.push({ id: "cnt", x: W - 16, y: 14, anchor: "end", text: n ? `比較 ${cmp} 次（n = ${n}，最壞 ${worstOf(n)} 次）` : "" });
      if (log.length) labels.push({ id: "lh", x: 16, y: LOGY - 4, anchor: "start", text: "比較紀錄", cls: "strong" });
      log.forEach((t, k) => labels.push({ id: "lg" + k, x: 16, y: LOGY + 18 + k * LGAP, anchor: "start", text: t.text, cls: t.cls || "" }));
      return { nodes, labels, pointers, caption, line };
    }

    const rangeText = (l, r) => {
      const cnt = half ? r - l : r - l + 1;
      if (cnt <= 0) return half ? `l = r = ${l}，範圍空了` : `l = ${l} &gt; r = ${r}，範圍空了`;
      return half ? `剩下 [${l}, ${r})，共 ${cnt} 個` : `剩下 [${l}, ${r}]，共 ${cnt} 個`;
    };

    function run(vals, xv) {
      half = conv === "half";
      CODE = SRC[FN[conv][goal]];
      player.setCode(CODE);
      a = vals; n = a.length; x = xv; cmp = 0; log = [];
      showEnd = half || goal === "lower" || goal === "upper";
      const kind = goal === "any" ? "any" : (!half && goal === "first") ? "firstC" : (!half && goal === "last") ? "lastC"
        : (goal === "first" || goal === "lower") ? "lb" : "ub";
      const midL = ln("int mid"), whileL = ln("while (l"), initL = ln("int l = 0");
      const leftL = half ? ln("else r = mid;") : ln("else r = mid - 1;");
      let eqL = 0, rightL;
      if (kind === "any") { eqL = ln("if (a[mid] == x) return mid;"); rightL = ln("else if (a[mid] < x) l = mid + 1;"); }
      else if (kind === "firstC") { eqL = ln("{ ans = mid; r = mid - 1; }"); rightL = ln("else if (a[mid] < x) l = mid + 1;"); }
      else if (kind === "lastC") { eqL = ln("{ ans = mid; l = mid + 1; }"); rightL = ln("else if (a[mid] < x) l = mid + 1;"); }
      else if (kind === "lb") rightL = ln("if (a[mid] < x) l = mid + 1;");
      else rightL = ln("if (a[mid] <= x) l = mid + 1;");

      const r0 = new Recorder();
      let l = 0, r = half ? n : n - 1, ans = -1;
      const goalText = {
        any: `找任何一個等於 ${x} 的位置`, first: `找第一個等於 ${x} 的位置`, last: `找最後一個等於 ${x} 的位置`,
        lower: `找第一個 ≥ ${x} 的位置（lower_bound）`, upper: `找第一個 &gt; ${x} 的位置（upper_bound）`,
      }[goal];
      r0.push(frame(`a[0..${n - 1}] 已由小到大排好，共 ${n} 個，要${goalText}。` +
        (half ? `半開區間：l = 0、r = n = ${n}，範圍是 a[l..r−1]，<b>r 指的位置不包含</b>（a[${n}] 在陣列外，畫成虛線格）。`
              : `閉區間：l = 0、r = n − 1 = ${n - 1}，範圍是 a[l..r]，<b>兩端都還可能是答案</b>。`), initL,
        { l, r, ans: (kind === "firstC" || kind === "lastC") ? -1 : null }));

      let foundAt = null;
      while (half ? l < r : l <= r) {
        const mid = l + Math.floor((r - l) / 2), v = a[mid];
        cmp++;
        let dir;
        if (kind === "any" || kind === "firstC" || kind === "lastC") dir = v === x ? "eq" : v < x ? "right" : "left";
        else if (kind === "lb") dir = v < x ? "right" : "left";
        else dir = v <= x ? "right" : "left";
        const rel = v === x ? "=" : v < x ? "&lt;" : "&gt;";
        const relTxt = v === x ? "=" : v < x ? "<" : ">";
        const cond = half ? `l = ${l} &lt; r = ${r}` : `l = ${l} ≤ r = ${r}`;
        const head = `<b>第 ${cmp} 次比較</b>：${cond}，範圍還有元素；mid = ${l} + (${r} − ${l}) / 2 = ${mid}，a[${mid}] = ${v} ${rel} x = ${x}。`;
        const ansNow = (kind === "firstC" || kind === "lastC") ? ans : null;
        let why, line, entry;
        if (dir === "eq" && kind === "any") {
          foundAt = mid;
          log.push({ text: `第 ${cmp} 次：[${l}, ${r}${half ? ")" : "]"} mid = ${mid}，a[${mid}] = ${v} = x → 找到` });
          r0.push(frame(head + `相等，<b>找到了</b>，回傳 ${mid}。`, [midL, eqL], { l, r, mid, found: mid }));
          break;
        }
        // 先顯示比較
        r0.push(frame(head, [midL, dir === "eq" ? eqL : dir === "right" ? rightL : leftL], { l, r, mid, ans: ansNow }));
        if (dir === "eq") {
          ans = mid;
          if (kind === "firstC") { r = mid - 1; why = `相等：先記 <b>ans = ${mid}</b>，但左邊可能還有 ${x}，所以 r = mid − 1 = ${r}，繼續往左找。`; }
          else { l = mid + 1; why = `相等：先記 <b>ans = ${mid}</b>，但右邊可能還有 ${x}，所以 l = mid + 1 = ${l}，繼續往右找。`; }
          line = eqL;
          entry = `a[${mid}] = ${v} = x → ans = ${mid}，${kind === "firstC" ? "r = " + r : "l = " + l}`;
        } else if (dir === "right") {
          const oldl = l;
          l = mid + 1; line = rightL;
          if (kind === "ub") why = `a[${mid}] = ${v} ≤ x：第一個 &gt; ${x} 的位置一定在 mid 右邊（<b>等於 x 也要跳過</b>），a[${oldl}..${mid}] 全部排除，l = mid + 1 = ${l}。`;
          else if (kind === "lb") why = `a[${mid}] = ${v} &lt; x：a[${oldl}..${mid}] 都 &lt; ${x}，第一個 ≥ ${x} 的位置一定在 mid 右邊，l = mid + 1 = ${l}。`;
          else why = `a[${mid}] = ${v} &lt; x：a[${oldl}..${mid}] 都 ≤ ${v} &lt; ${x}，不可能是答案，l = mid + 1 = ${l}。`;
          entry = `a[${mid}] = ${v} ${kind === "ub" ? "≤" : "<"} x → l = ${l}`;
        } else {
          const oldr = r;
          line = leftL;
          if (kind === "lb" || kind === "ub") {
            const op = kind === "lb" ? "≥" : "&gt;";
            if (half) { r = mid; why = `a[${mid}] = ${v} ${op} x：mid <b>可能就是答案</b>（也可能更左邊），所以 r = mid = ${r}，不能寫 mid − 1；r 不包含，答案仍在 [l, r] 這幾個位置裡。`; }
            else { r = mid - 1; why = `a[${mid}] = ${v} ${op} x：答案是 mid 或更左邊。閉區間寫 r = mid − 1 = ${r}，mid 雖然被移出範圍，但迴圈結束時 l 會停在 r + 1，正好回到答案上。`; }
          } else {
            if (half) { r = mid; why = `a[${mid}] = ${v} &gt; x：a[${mid}..${oldr - 1}] 都 &gt; ${x}，排除。半開區間的 r 不包含，所以 r = mid = ${r}。`; }
            else { r = mid - 1; why = `a[${mid}] = ${v} &gt; x：a[${mid}..${oldr}] 都 ≥ ${v} &gt; ${x}，不可能是答案，r = mid − 1 = ${r}。`; }
          }
          entry = `a[${mid}] = ${v} ${relTxt} x → r = ${r}`;
        }
        log.push({ text: `第 ${cmp} 次：mid = ${mid}，` + entry });
        r0.push(frame(why + rangeText(l, r) + "。", line, { l, r, ans: ansNow == null ? null : ans }));
        if (cmp > 40) break;   // 保險：不會發生
      }

      // ---------- 結束 ----------
      const done = half ? `l == r = ${l}，迴圈結束` : `l = ${l} &gt; r = ${r}，迴圈結束`;
      let cap, res;
      if (kind === "any") {
        if (foundAt != null) {
          cap = `共比較 <b>${cmp}</b> 次就找到。${n} 個元素最壞要比 ⌊log₂ ${n}⌋ + 1 = ${worstOf(n)} 次；找到的不一定是第一個 ${x}（有重複時改用「找第一個」）。`;
          res = `回傳 ${foundAt}`;
          log.push({ text: `結果：${res}（比較 ${cmp} 次）`, cls: "ok" });
          r0.push(frame(cap, null, { found: foundAt }));
          return r0.frames;
        }
        cap = `${done}：範圍空了還沒遇到 ${x}，回傳 −1。比較了 ${cmp} 次。順便一提，此時 <b>l = ${l} 就是 ${x} 應該插入的位置</b>（有 ${l} 個元素比 ${x} 小），找不到時回傳 l 就變成「插入位置」。`;
        res = "回傳 −1（找不到）";
        log.push({ text: `結果：${res}，插入位置 = l = ${l}`, cls: "warn" });
        r0.push(frame(cap, [whileL, ln("return -1;")], { l, r }));
        return r0.frames;
      }
      if (kind === "firstC" || kind === "lastC") {
        cap = `${done}。` + (ans >= 0 ? `最後記下的 ans = ${ans}，它是${kind === "firstC" ? "第一個" : "最後一個"} ${x}。比較 ${cmp} 次：就算中途已經遇到 ${x}，也要把範圍縮到空才停，所以次數一定是 ⌊log₂ n⌋ 或 ⌊log₂ n⌋ + 1。`
          : `ans 從沒被更新，陣列裡沒有 ${x}，回傳 −1。`);
        log.push({ text: `結果：回傳 ${ans}`, cls: ans >= 0 ? "ok" : "warn" });
        r0.push(frame(cap, [whileL, ln("return ans;")], { l, r, found: ans >= 0 ? ans : null }));
        return r0.frames;
      }
      // lb / ub：l 是答案
      const pos = l;
      if (goal === "lower" || goal === "upper") {
        const what = goal === "lower" ? `第一個 ≥ ${x}` : `第一個 &gt; ${x}`;
        cap = `${done}，回傳 <b>l = ${pos}</b>。` + (pos < n ? `a[${pos}] = ${a[pos]} 是${what} 的元素，它前面的都${goal === "lower" ? " &lt; " : " ≤ "}${x}。` : `所有元素都${goal === "lower" ? " &lt; " : " ≤ "}${x}，回傳 n = ${n}，表示 ${x} 要插在最後面。`) +
          `比較 ${cmp} 次（二向比較，每輪固定比一次）。` +
          (goal === "lower" ? "lower_bound 也是「找不到時的插入位置」。" : `upper − lower 就是 ${x} 出現的次數。`);
        log.push({ text: `結果：回傳 ${pos}`, cls: "ok" });
        r0.push(frame(cap, [whileL, ln("return l;")], { l, r, found: pos }));
        return r0.frames;
      }
      // 半開區間的找第一個／最後一個：再檢查一次
      let out;
      if (goal === "first") {
        out = (pos < n && a[pos] === x) ? pos : -1;
        cap = `${done}，l = ${pos} 是第一個 ≥ ${x} 的位置。` + (pos < n ? `再檢查 a[${pos}] = ${a[pos]}` : `l = n，陣列外`) + (out >= 0 ? `，等於 x，回傳 ${pos}。` : `，不是 ${x}，回傳 −1。`) + `這最後一次檢查不在迴圈裡，迴圈本身比較了 ${cmp} 次。`;
        log.push({ text: `結果：回傳 ${out}`, cls: out >= 0 ? "ok" : "warn" });
        r0.push(frame(cap, [whileL, ln("return (l < n")], { l, r, found: out >= 0 ? out : null }));
      } else {
        out = (pos > 0 && a[pos - 1] === x) ? pos - 1 : -1;
        cap = `${done}，l = ${pos} 是第一個 &gt; ${x} 的位置，最後一個 ${x} 只可能在它前一格。` + (pos > 0 ? `檢查 a[${pos - 1}] = ${a[pos - 1]}` : `l = 0，前面沒有元素`) + (out >= 0 ? `，等於 x，回傳 ${pos - 1}。` : `，不是 ${x}，回傳 −1。`) + `迴圈本身比較了 ${cmp} 次。`;
        log.push({ text: `結果：回傳 ${out}`, cls: out >= 0 ? "ok" : "warn" });
        r0.push(frame(cap, [whileL, ln("return (l > 0")], { l, r, found: out >= 0 ? out : null }));
      }
      return r0.frames;
    }

    // ---------- 輸入 ----------
    function parseArr(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入排序好的數字，用空白或逗號分隔。";
      if (toks.length > MAXN) return `最多 ${MAXN} 個數字，畫面才放得下（你輸入了 ${toks.length} 個）。`;
      const vs = toks.map(Number);
      if (vs.some((v) => !Number.isInteger(v) || v < -99 || v > 999)) return "陣列只能輸入 −99～999 的整數。";
      for (let k = 0; k + 1 < vs.length; k++)
        if (vs[k] > vs[k + 1]) return `陣列沒有由小到大排好：a[${k}] = ${vs[k]} > a[${k + 1}] = ${vs[k + 1]}。二分搜尋的前提是已排序，請先排序再搜尋。`;
      return vs;
    }
    function error(msg, el) {
      el.classList.add("is-error");
      setTimeout(() => el.classList.remove("is-error"), 700);
      n = 0; log = []; cmp = 0; showEnd = false;
      player.load([frame(`${iconHTML("alert")} ${esc(msg)}`, null)], { autoplay: false });
    }
    function go(autoplay = true) {
      const vs = parseArr(arrIn.value);
      if (typeof vs === "string") return error(vs, arrIn);
      const s = xIn.value.trim(), xv = s === "" ? NaN : Number(s);
      if (!Number.isInteger(xv) || xv < -999 || xv > 9999) return error("要找的 x 請輸入 −999～9999 的整數。", xIn);
      player.load(run(vs, xv), { autoplay });
    }
    function relabel() {
      goalBtn.textContent = "目標：" + GNAME[goal];
      convBtn.textContent = conv === "closed" ? "區間：[l, r]" : "區間：[l, r)";
    }

    const arrIn = ui.input(player, { placeholder: "排序好的陣列", value: "3 8 15 21 27 34 40 46 52 61 70 78 85", width: 210 });
    const xIn = ui.input(player, { placeholder: "x", value: "70", width: 56 });
    ui.button(player, "搜尋", () => go());
    const goalBtn = ui.button(player, "", () => { goal = GOALS[(GOALS.indexOf(goal) + 1) % GOALS.length]; relabel(); go(false); }, "ghost");
    const convBtn = ui.button(player, "", () => { conv = conv === "closed" ? "half" : "closed"; relabel(); go(false); }, "ghost");
    const ex = (arr, xv, g) => () => { arrIn.value = arr; xIn.value = xv; if (g) { goal = g; relabel(); } go(); };
    ui.button(player, "例：找不到", ex("3 8 15 21 27 34 40 46 52 61 70 78 85", "50"), "ghost");
    ui.button(player, "例：重複元素", ex("1 3 3 3 3 3 5 7 9", "3", "first"), "ghost");
    ui.button(player, "例：x 比全部大", ex("2 4 6 8 10 12 14 16", "99", "lower"), "ghost");
    ui.button(player, "隨機", () => {
      const k = 8 + Math.floor(Math.random() * 9), vs = [];
      let v = Math.floor(Math.random() * 6);
      for (let t = 0; t < k; t++) { vs.push(v); v += Math.floor(Math.random() * 7); }
      arrIn.value = vs.join(" ");
      xIn.value = String(Math.random() < 0.7 ? vs[Math.floor(Math.random() * k)] : vs[0] + Math.floor(Math.random() * (vs[k - 1] - vs[0] + 3)));
      go();
    }, "ghost");
    [arrIn, xIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    relabel();

    const demo = run(parseArr(arrIn.value), 70);
    demo[0].caption = iconHTML("play") + " 按播放看<b>閉區間</b>寫法在 13 個元素裡找 70：每次拿 a[mid] 和 x 比，丟掉不可能的一半，比較紀錄寫在下方。按「目標」切換找第一個／最後一個／lower_bound／upper_bound，按「區間」切換 [l, r] 與 [l, r)，右側程式碼會跟著換。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 比較樹（動畫 2 與靜態圖共用）
  // ===================================================================
  function buildTree(n) {
    const info = {};       // 內部節點 i -> {d, parent}
    const ext = [];        // 失敗方框 j（a[j-1] 與 a[j] 之間）-> {d, parent}
    (function go(l, r, d, parent) {
      if (l > r) { ext[l] = { d, parent }; return; }
      const m = (l + r) >> 1;
      info[m] = { d, parent };
      go(l, m - 1, d + 1, m); go(m + 1, r, d + 1, m);
    })(0, n - 1, 0, null);
    return { info, ext };
  }
  function treeFrame(n, o = {}) {
    const { info, ext } = buildTree(n);
    const X0 = o.x0 || 96, X1 = o.x1 || 668, Y0 = o.y0 || 46, DY = o.dy || 58;
    const sw = (X1 - X0) / (2 * n + 1);
    const sx = (s) => X0 + (s + 0.5) * sw;
    const nodes = [], edges = [], labels = [];
    const path = new Set(o.path || []), pathExt = o.failAt;
    const r = n > 11 ? 14 : 16;
    for (let i = 0; i < n; i++) {
      let s = "default";
      if (o.found === i) s = "found";
      else if (o.cur === i) s = "compare";
      else if (path.has(i)) s = "visited";
      nodes.push({ id: "t" + i, label: String(o.val ? o.val(i) : i), x: sx(2 * i + 1), y: Y0 + info[i].d * DY, r, state: s });
      if (info[i].parent != null) edges.push({ from: "t" + info[i].parent, to: "t" + i, state: (path.has(i) || o.found === i || o.cur === i) ? "visited" : "default" });
    }
    for (let j = 0; j <= n; j++) {
      const e = ext[j];
      nodes.push({ id: "f" + j, label: "", shape: "box", x: sx(2 * j), y: Y0 + e.d * DY, w: 20, h: 20, state: pathExt === j ? "active" : "muted" });
      edges.push({ from: "t" + e.parent, to: "f" + j, state: pathExt === j ? "visited" : "default", dashed: true });
    }
    let depth = 0;
    for (let i = 0; i < n; i++) depth = Math.max(depth, info[i].d);
    for (let d = 0; d <= depth; d++) labels.push({ id: "lv" + d, x: 10, y: Y0 + d * DY, anchor: "start", text: `第 ${d + 1} 層`, cls: "" });
    return { nodes, edges, labels, info, ext, depth, bottom: Y0 + (depth + 1) * DY + 34 };
  }
  function treeStats(n) {
    const { info, ext } = buildTree(n);
    const lv = {}, fl = {};
    for (let i = 0; i < n; i++) lv[info[i].d + 1] = (lv[info[i].d + 1] || 0) + 1;
    for (let j = 0; j <= n; j++) fl[ext[j].d] = (fl[ext[j].d] || 0) + 1;
    const I = Object.entries(lv).reduce((s, [k, c]) => s + k * c, 0);
    const E = Object.entries(fl).reduce((s, [k, c]) => s + k * c, 0);
    const sum = (m) => Object.entries(m).map(([k, c]) => `${k}×${c}`).join(" + ");
    return { lv, fl, I, E, sI: sum(lv), sE: sum(fl) };
  }
  const gcd = (p, q) => (q ? gcd(q, p % q) : p);
  const frac = (p, q) => { const g = gcd(p, q); return q / g === 1 ? String(p / g) : `${p / g}/${q / g} ≈ ${(p / q).toFixed(2)}`; };

  register("binary-search-comparison-tree", function (root) {
    const TW = 680;
    const player = new Player(root, {
      title: "Comparison Tree 比較樹",
      width: TW, height: 420, code: SRC.binarySearch, wide: true,
      legend: [["compare", "正在和 x 比較"], ["visited", "走過的路徑"], ["found", "找到"], ["active", "失敗：掉進方框"], ["muted", "失敗方框（外部節點）"]],
    });
    const CODE = SRC.binarySearch;
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
    const val = (i) => 2 * (i + 1);

    function run(n, x) {
      const r = new Recorder();
      const st = treeStats(n);
      let bottom = 0;
      const F = (cap, line, o, stats) => {
        const t = treeFrame(n, Object.assign({ val }, o));
        bottom = t.bottom;
        const labels = t.labels.slice();
        labels.push({ id: "arr", x: 10, y: 16, anchor: "start", text: `a[0..${n - 1}] = ${Array.from({ length: n }, (_, i) => val(i)).join(" ")}`, cls: "" });
        if (stats) {
          const y = t.bottom + 4;
          labels.push({ id: "s1", x: 10, y, anchor: "start", cls: "strong", text: `成功（圓圈）：${st.sI} = ${st.I}，平均 ${frac(st.I, n)} 次` });
          labels.push({ id: "s2", x: 10, y: y + 24, anchor: "start", cls: "strong", text: `失敗（方框）：${st.sE} = ${st.E}，平均 ${frac(st.E, n + 1)} 次` });
          labels.push({ id: "s3", x: 10, y: y + 48, anchor: "start", text: `最壞 ⌊log₂ ${n}⌋ + 1 = ${worstOf(n)} 次；方框的比較次數 = 它上方圓圈的個數（不是它所在的層數）` });
        }
        r.push({ nodes: t.nodes, edges: t.edges, labels, caption: cap, line });
      };
      const t0 = treeFrame(n, { val });
      player.resize(TW, t0.bottom + 70);
      F(`n = ${n} 的比較樹：根是第一次比較的 a[mid]，往左代表 x 比較小（r = mid − 1）、往右代表 x 比較大（l = mid + 1）。${n} 個圓圈是成功的終點，${n + 1} 個方框是失敗的終點（x 落在兩個元素之間）。中序走訪就是排序好的陣列，所以它也是一棵 BST。`, null, {});
      // 走路徑
      let l = 0, rr = n - 1, path = [], k = 0;
      while (l <= rr) {
        const m = (l + rr) >> 1; k++;
        if (val(m) === x) {
          F(`第 ${k} 次比較：x = ${x} 和 a[${m}] = ${val(m)} 相等，<b>找到</b>。它在第 ${k} 層，所以剛好比較 ${k} 次。`, ln("if (a[mid] == x) return mid;"), { path, found: m });
          F(`成功搜尋的比較次數 = 那個圓圈的層數。把 ${n} 個圓圈的層數加起來除以 ${n} 就是成功平均；${n + 1} 個方框的比較次數加起來除以 ${n + 1} 就是失敗平均（假設每種情況機率相同）。`, null, { path, found: m }, true);
          return r.frames;
        }
        const go = x < val(m) ? "左" : "右";
        F(`第 ${k} 次比較：x = ${x} ${x < val(m) ? "&lt;" : "&gt;"} a[${m}] = ${val(m)}，往<b>${go}子樹</b>走（${x < val(m) ? `r = mid − 1 = ${m - 1}` : `l = mid + 1 = ${m + 1}`}）。`, x < val(m) ? ln("else r = mid - 1;") : ln("else if (a[mid] < x) l = mid + 1;"), { path, cur: m });
        path = path.concat([m]);
        if (x < val(m)) rr = m - 1; else l = m + 1;
      }
      const gap = l === 0 ? `比 a[0] = ${val(0)} 還小` : l === n ? `比 a[${n - 1}] = ${val(n - 1)} 還大` : `介於 a[${l - 1}] = ${val(l - 1)} 和 a[${l}] = ${val(l)} 之間`;
      F(`範圍空了（l = ${l} &gt; r = ${rr}）：掉進方框，<b>失敗</b>。x = ${x} ${gap}。路徑上有 ${k} 個圓圈，所以比較了 ${k} 次。`, ln("return -1;"), { path, failAt: l });
      F(`失敗的比較次數 = 方框上方的圓圈數 = ${k}。把 ${n + 1} 個方框的次數平均，就是失敗平均；成功平均則看 ${n} 個圓圈的層數。`, null, { path, failAt: l }, true);
      return r.frames;
    }

    function go(autoplay = true) {
      const n = ui.int(nIn, { min: 1, max: 15 });
      if (n === null) return err("n 請輸入 1～15 的整數（比較樹最多畫 4 層）。");
      const x = ui.int(xIn, { min: -99, max: 999 });
      if (x === null) return err("x 請輸入 −99～999 的整數。");
      player.load(run(n, x), { autoplay });
    }
    function err(msg) {
      player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${esc(msg)}`, line: null }], { autoplay: false });
    }
    const nIn = ui.input(player, { placeholder: "n", value: "10", width: 52 });
    const xIn = ui.input(player, { placeholder: "x", value: "14", width: 56 });
    ui.button(player, "畫樹並搜尋", () => go());
    const ex = (n, x) => () => { nIn.value = n; xIn.value = x; go(); };
    ui.button(player, "例：n = 10 找 7（失敗）", ex(10, 7), "ghost");
    ui.button(player, "例：n = 15 滿樹", ex(15, 22), "ghost");
    ui.button(player, "例：n = 7", ex(7, 8), "ghost");
    [nIn, xIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    const demo = run(10, 14);
    demo[0].caption = iconHTML("play") + " 陣列固定是 2, 4, 6, …, 2n，偶數會成功、奇數會失敗。按播放看 n = 10 找 14 的路徑；最後一步列出成功與失敗的平均比較次數。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const A13 = [3, 8, 15, 21, 27, 34, 40, 46, 52, 61, 70, 78, 85];

  // 圖 1：在 13 個元素中找 70
  figure("binary-search-trace", () => {
    const steps = [[0, 12, 6, "40 < 70，l = 7"], [7, 12, 9, "61 < 70，l = 10"], [10, 12, 11, "78 > 70，r = 10"], [10, 10, 10, "70 = 70，找到"]];
    const x0 = 196, g = 37, nodes = [], labels = [];
    A13.forEach((_, q) => labels.push({ id: "ix" + q, x: x0 + q * g, y: 16, text: String(q) }));
    steps.forEach(([l, r, m, t], k) => {
      const y = 50 + k * 60;
      A13.forEach((v, q) => {
        const s = q === m ? (k === 3 ? "found" : "compare") : (q >= l && q <= r ? "default" : "muted");
        nodes.push({ id: `r${k}-${q}`, label: String(v), shape: "box", x: x0 + q * g, y, w: 33, h: 34, state: s });
      });
      labels.push({ id: "h" + k, x: 10, y: y - 9, anchor: "start", cls: "strong", text: `第 ${k + 1} 次 [${l}, ${r}]` });
      labels.push({ id: "s" + k, x: 10, y: y + 12, anchor: "start", text: `mid = ${m}：${t}` });
    });
    return { width: 680, height: 280, nodes, labels };
  });

  // 圖 2：兩種區間慣例
  figure("binary-search-intervals", () => {
    const x0 = 50, g = 40, nodes = [], labels = [], pointers = [];
    const rows = [
      { y: 56, end: false, r: 7, t: ["閉區間 [l, r]", "初始 r = n − 1 = 7", "迴圈 while (l <= r)", "往左：r = mid − 1"] },
      { y: 186, end: true, r: 8, t: ["半開區間 [l, r)", "初始 r = n = 8（不包含）", "迴圈 while (l < r)", "往左：r = mid"] },
    ];
    rows.forEach((row, k) => {
      for (let q = 0; q < 8; q++) nodes.push({ id: `c${k}-${q}`, label: String(10 * (q + 1)), shape: "box", x: x0 + q * g, y: row.y, w: 36, h: 34, state: "default" });
      if (row.end) nodes.push({ id: `c${k}-8`, label: "", shape: "box", x: x0 + 8 * g, y: row.y, w: 36, h: 34, state: "ghost" });
      for (let q = 0; q < (row.end ? 9 : 8); q++) labels.push({ id: `i${k}-${q}`, x: x0 + q * g, y: row.y - 28, text: String(q) });
      pointers.push({ id: `l${k}`, label: "l", x: x0, y: row.y + 17, dir: "down", state: "default" });
      pointers.push({ id: `r${k}`, label: "r", x: x0 + row.r * g, y: row.y + 17, dir: "down", state: "default" });
      row.t.forEach((t, j) => labels.push({ id: `t${k}-${j}`, x: 420, y: row.y - 30 + j * 22, anchor: "start", text: t, cls: j === 0 ? "strong" : "" }));
    });
    return { width: 680, height: 262, nodes, labels, pointers };
  });

  // 圖 3：lower_bound / upper_bound
  figure("binary-search-bounds", () => {
    const d = [2, 4, 4, 4, 7, 7, 9, 12], x0 = 50, g = 42, nodes = [], labels = [], pointers = [];
    const rows = [
      { y: 74, x: 4, lo: 1, up: 4, t: ["x = 4", "lower_bound = 1（第一個 ≥ 4）", "upper_bound = 4（第一個 > 4）", "4 出現 4 − 1 = 3 次"] },
      { y: 204, x: 5, lo: 4, up: 4, t: ["x = 5", "lower = upper = 4", "陣列裡沒有 5", "5 應該插在索引 4"] },
    ];
    rows.forEach((row, k) => {
      for (let q = 0; q <= 8; q++) {
        const s = q === 8 ? "ghost" : d[q] === row.x ? "active" : "default";
        nodes.push({ id: `c${k}-${q}`, label: q === 8 ? "" : String(d[q]), shape: "box", x: x0 + q * g, y: row.y, w: 36, h: 34, state: s });
        labels.push({ id: `i${k}-${q}`, x: x0 + q * g, y: row.y + 28, text: String(q) });
      }
      if (row.lo === row.up) pointers.push({ id: `b${k}`, label: "lower = upper", x: x0 + row.lo * g, y: row.y - 17, dir: "up", state: "found" });
      else {
        pointers.push({ id: `lo${k}`, label: "lower", x: x0 + row.lo * g, y: row.y - 17, dir: "up", state: "found" });
        pointers.push({ id: `up${k}`, label: "upper", x: x0 + row.up * g, y: row.y - 17, dir: "up", state: "compare" });
      }
      row.t.forEach((t, j) => labels.push({ id: `t${k}-${j}`, x: 440, y: row.y - 36 + j * 22, anchor: "start", text: t, cls: j === 0 ? "strong" : "" }));
    });
    return { width: 680, height: 248, nodes, labels, pointers };
  });

  // 圖 4：n = 10 的比較樹
  figure("binary-search-comparison-tree-10", () => {
    const t = treeFrame(10, { y0: 30, dy: 56 });
    const st = treeStats(10);
    const labels = t.labels.concat([
      { id: "s1", x: 10, y: t.bottom + 2, anchor: "start", text: `圓圈內是索引；成功平均 ${st.sI} = ${st.I}，÷ 10 = ${(st.I / 10).toFixed(1)} 次` },
      { id: "s2", x: 10, y: t.bottom + 24, anchor: "start", text: `方框是失敗；失敗平均 ${st.sE} = ${st.E}，÷ 11 ≈ ${(st.E / 11).toFixed(2)} 次` },
    ]);
    return { width: 680, height: t.bottom + 40, nodes: t.nodes, edges: t.edges, labels };
  });

  // 圖 5：在單調條件上二分
  figure("binary-search-predicate", () => {
    const x0 = 250, g = 52, nodes = [], labels = [];
    const v1 = [3, 8, 15, 21, 27, 34, 40, 46];
    v1.forEach((v, q) => {
      const ok = v >= 25;
      nodes.push({ id: "p" + q, label: String(v), shape: "box", x: x0 + q * g, y: 46, w: 44, h: 34, state: q === 4 ? "found" : ok ? "visited" : "default" });
      labels.push({ id: "pq" + q, x: x0 + q * g, y: 80, text: ok ? "是" : "否", cls: ok ? "ok" : "" });
    });
    labels.push({ id: "pt", x: 10, y: 36, anchor: "start", cls: "strong", text: "條件 a[i] ≥ 25" });
    labels.push({ id: "ps", x: 10, y: 58, anchor: "start", text: "否…否 是…是：找第一個「是」" });
    const v2 = [6, 7, 4, 3, 2, 1, 4, 5];
    v2.forEach((v, q) => {
      const s = q === 1 || q === 7 ? "found" : q === 3 ? "compare" : q === 4 ? "active" : "default";
      nodes.push({ id: "k" + q, label: String(v), shape: "box", x: x0 + q * g, y: 150, w: 44, h: 34, state: s });
      labels.push({ id: "kq" + q, x: x0 + q * g, y: 182, text: `a${q + 1}` });
    });
    labels.push({ id: "kt", x: 10, y: 140, anchor: "start", cls: "strong", text: "找 peak（未排序）" });
    labels.push({ id: "ks", x: 10, y: 162, anchor: "start", text: "a4 = 3 ≥ a5 = 2 → 左半必有 peak" });
    labels.push({ id: "kn", x: 10, y: 212, anchor: "start", text: "綠色是 peak（7 和 5）；藍色 mid、橘色是它右邊的鄰居" });
    return { width: 680, height: 230, nodes, labels };
  });
})();
