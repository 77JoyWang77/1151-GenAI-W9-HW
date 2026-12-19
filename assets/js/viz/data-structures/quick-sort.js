/* =====================================================================
   Quick Sort（快速排序）主題的視覺化
   - quick-sort : 輸入陣列，切換 partition 寫法（雙指標版／Hoare 原版／Lomuto 版）
                  與 pivot 選擇（第一個／最後一個／三數中位數），
                  「第一回合」逐次比較顯示，「完整排序」每次停下、交換才顯示一步，
                  並記錄每回合結束的陣列與比較次數
   - 靜態圖：quick-sort-partition-idea、quick-sort-recursion-tree、quick-sort-three-schemes
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build_viz.py 從 code/data-structures/quick-sort.c 抽出 */
  const SRC = {
    "partition": [
      "int partition(int a[], int left, int right) {",
      "  int pivot = a[left];                         /* 第一個元素當 pivot */",
      "  int i = left, j = right + 1;",
      "  do {",
      "    do i++; while (a[i] < pivot);              /* i 往右找 ≥ pivot 的 */",
      "    do j--; while (a[j] > pivot);              /* j 往左找 ≤ pivot 的 */",
      "    if (i < j) swap(&a[i], &a[j]);             /* 還沒交錯：兩個放錯邊的互換 */",
      "  } while (i < j);",
      "  swap(&a[left], &a[j]);                       /* 交錯了：pivot 和 a[j] 交換，歸位 */",
      "  return j;                                    /* pivot 最後的位置 */",
      "}"
    ],
    "lomutoPartition": [
      "int lomutoPartition(int a[], int lo, int hi) {",
      "  int pivot = a[hi];                           /* 最後一個元素當 pivot */",
      "  int i = lo - 1;                              /* a[lo..i] 是「≤ pivot 區」 */",
      "  for (int j = lo; j < hi; j++)",
      "    if (a[j] <= pivot) {                       /* 找到小的：小於區多一格 */",
      "      i++;",
      "      swap(&a[i], &a[j]);",
      "    }",
      "  swap(&a[i + 1], &a[hi]);                     /* pivot 放到小於區後面 */",
      "  return i + 1;",
      "}"
    ],
    "hoarePartition": [
      "int hoarePartition(int a[], int lo, int hi) {",
      "  int pivot = a[lo];",
      "  int i = lo - 1, j = hi + 1;",
      "  while (1) {",
      "    do j--; while (a[j] > pivot);",
      "    do i++; while (a[i] < pivot);",
      "    if (i < j) swap(&a[i], &a[j]);",
      "    else return j;                             /* a[lo..j] ≤ pivot ≤ a[j+1..hi] */",
      "  }",
      "}"
    ],
    "pickPivot": [
      "int pickPivot(int a[], int lo, int hi, int rule) {  /* rule：0 第一個、1 最後一個、2 三數中位數 */",
      "  if (rule == 0) return lo;",
      "  if (rule == 1) return hi;",
      "  return medianIndex(a, lo, (lo + hi) / 2, hi);",
      "}"
    ],
    "quickSortRule": [
      "void quickSortRule(int a[], int left, int right, int rule) {",
      "  if (left < right) {",
      "    swap(&a[left], &a[pickPivot(a, left, right, rule)]);   /* 換到 a[left] */",
      "    int p = partition(a, left, right);",
      "    quickSortRule(a, left, p - 1, rule);",
      "    quickSortRule(a, p + 1, right, rule);",
      "  }",
      "}"
    ],
    "quickSortLomutoRule": [
      "void quickSortLomutoRule(int a[], int lo, int hi, int rule) {",
      "  if (lo < hi) {",
      "    swap(&a[hi], &a[pickPivot(a, lo, hi, rule)]);         /* 換到 a[hi] */",
      "    int p = lomutoPartition(a, lo, hi);",
      "    quickSortLomutoRule(a, lo, p - 1, rule);",
      "    quickSortLomutoRule(a, p + 1, hi, rule);",
      "  }",
      "}"
    ],
    "quickSortHoareRule": [
      "void quickSortHoareRule(int a[], int lo, int hi, int rule) {",
      "  if (lo < hi) {",
      "    swap(&a[lo], &a[pickPivot(a, lo, hi, rule)]);         /* 換到 a[lo] */",
      "    int p = hoarePartition(a, lo, hi);",
      "    quickSortHoareRule(a, lo, p, rule);",
      "    quickSortHoareRule(a, p + 1, hi, rule);",
      "  }",
      "}"
    ]
  };
  /* CODE-END */

  const CODE = {
    two: SRC.pickPivot.concat([""], SRC.quickSortRule, [""], SRC.partition),
    lomuto: SRC.pickPivot.concat([""], SRC.quickSortLomutoRule, [""], SRC.lomutoPartition),
    hoare: SRC.pickPivot.concat([""], SRC.quickSortHoareRule, [""], SRC.hoarePartition),
  };
  const NAME = { two: "雙指標版", hoare: "Hoare 原版", lomuto: "Lomuto 版" };
  const RULE = ["第一個", "最後一個", "三數中位數"];
  const NATURAL = { two: 0, hoare: 0, lomuto: 1 };

  const W = 680, H = 460, MAXN = 10;
  const X = (k) => 92 + k * 52;            // k 可以是 -1（Hoare 的 i 起點）到 n（哨兵）
  const BASE = 196, BW = 40;
  const PY = BASE + 18;                    // 指標原點（箭頭朝上指向索引）
  const RY = 296, RGAP = 17;               // 回合紀錄

  // 三數中位數：和 C 程式 medianIndex() 同樣的判斷順序
  function medianIndex(a, x, y, z) {
    const A = a[x].v, B = a[y].v, C = a[z].v;
    if ((A <= B && B <= C) || (C <= B && B <= A)) return y;
    if ((B <= A && A <= C) || (C <= A && A <= B)) return x;
    return z;
  }

  register("quick-sort", function (root) {
    let method = "two", rule = 0, lastAction = "first";
    const player = new Player(root, {
      title: "Quick Sort 快速排序",
      width: W, height: H, code: CODE.two, wide: true,
      legend: [["active", "pivot"], ["compare", "i、j 正在看的元素"], ["new", "剛交換"], ["visited", "已掃過、確定在正確一側"], ["found", "已在最終位置"], ["muted", "不在目前區間"]],
    });
    const ln = (s) => CODE[method].findIndex((l) => l.includes(s)) + 1;

    // ---------- 模型 ----------
    let a = [], n = 0, lo = 0, hi = -1, placed = new Set(), records = [], cmpTotal = 0, round = 0, sentinel = false;
    let vmin = 0, vmax = 1;

    function frame(caption, line, opt = {}) {
      const nodes = [], labels = [], pointers = [];
      const zone = new Set(opt.zone || []), cmp = new Set(opt.cmp || []), sw = new Set(opt.swapped || []);
      const inRange = (k) => opt.range !== false && k >= lo && k <= hi;
      for (let k = 0; k < n; k++) {
        const e = a[k];
        const h = vmax === vmin ? 80 : 26 + Math.round(114 * (e.v - vmin) / (vmax - vmin));
        let s = "default";
        if (placed.has(e.id)) s = "found";
        else if (e.id === opt.pivotId) s = "active";
        else if (sw.has(k)) s = "new";
        else if (cmp.has(k)) s = "compare";
        else if (!inRange(k)) s = "muted";
        else if (zone.has(k)) s = "visited";
        nodes.push({ id: e.id, label: e.v, shape: "box", x: X(k), y: BASE - h / 2, w: BW, h, state: s });
        labels.push({ id: "ix" + k, x: X(k), y: BASE + 12, text: String(k) });
      }
      if (sentinel) {
        nodes.push({ id: "sent", label: "∞", shape: "box", x: X(n), y: BASE - 20, w: BW, h: 40, state: cmp.has(n) ? "compare" : "ghost" });
        labels.push({ id: "ix" + n, x: X(n), y: BASE + 12, text: "哨兵" });
      }
      if (opt.i != null) pointers.push({ id: "pi", label: "i", x: X(opt.i) - 9, y: PY, dir: "down", state: "compare" });
      if (opt.j != null) pointers.push({ id: "pj", label: "j", x: X(opt.j) + 9, y: PY, dir: "down", state: "active" });
      if (opt.range !== false && hi >= lo && n) {
        labels.push({ id: "rng", x: (X(lo) + X(hi)) / 2, y: 40, text: lo === hi ? `a[${lo}]` : `目前區間 a[${lo}..${hi}]`, cls: "strong" });
      }
      labels.push({ id: "stat", x: 20, y: 14, anchor: "start", text: `${NAME[method]} · pivot 取${RULE[rule]}` });
      labels.push({ id: "cnt", x: W - 20, y: 14, anchor: "end", text: `第 ${round} 回合 · 累計比較 ${cmpTotal} 次` });
      labels.push({ id: "rhead", x: 20, y: RY - 22, anchor: "start", text: records.length ? "每回合結束時的陣列" : "", cls: "strong" });
      records.forEach((t, k) => labels.push({ id: "rec" + k, x: 20, y: RY + k * RGAP, anchor: "start", text: t, cls: k === records.length - 1 && opt.newRec ? "strong" : "" }));
      return { nodes, labels, pointers, caption, line };
    }

    const sw = (x, y) => { const t = a[x]; a[x] = a[y]; a[y] = t; };
    const range = (p, q) => { const r = []; for (let k = p; k <= q; k++) r.push(k); return r; };
    const arrText = () => a.map((e) => e.v).join(" ");

    // ---------- 主程式：產生 frames ----------
    function run(vals, detail) {
      player.setCode(CODE[method]);
      a = vals.map((v, k) => ({ id: "e" + k, v }));
      n = a.length; lo = 0; hi = n - 1;
      vmin = Math.min(...vals); vmax = Math.max(...vals);
      placed = new Set(); records = []; cmpTotal = 0; round = 0;
      sentinel = method === "two";
      const r = new Recorder();
      if (n === 1) {
        player.resize(W, RY);
        placed.add(a[0].id);
        r.push(frame(`只有 1 個元素：<code>left &lt; right</code> 不成立，不用分割，本身就是排好的。`, ln("if (left < right)") || ln("if (lo < hi)")));
        return r.frames;
      }
      r.push(frame(`初始陣列 a[0..${n - 1}]，共 ${n} 個元素。` + (sentinel ? `雙指標版的 i 往右掃時沒有檢查邊界，所以在 a[${n}] 放一個<b>哨兵 ∞</b>，保證 i 一定會停下。` : "") + (detail ? "這次只跑<b>第一回合</b>，每次比較都停一步。" : "完整排序：每次 i、j 停下或交換才停一步。"), null));

      const stack = [[0, n - 1]];
      while (stack.length) {
        const [L, R] = stack.pop();
        if (L >= R) { if (L === R) placed.add(a[L].id); continue; }
        lo = L; hi = R; round++;
        const ifLine = method === "two" ? ln("if (left < right)") : ln("if (lo < hi)");
        // ---- pivot 選擇 ----
        const tgt = method === "lomuto" ? R : L;
        const mid = Math.floor((L + R) / 2);
        const m = rule === 0 ? L : rule === 1 ? R : medianIndex(a, L, mid, R);
        const ruleLine = ln(rule === 0 ? "rule == 0" : rule === 1 ? "rule == 1" : "return medianIndex");
        let why = rule === 2
          ? `三數中位數：a[${L}] = ${a[L].v}、a[${mid}] = ${a[mid].v}、a[${R}] = ${a[R].v}，排在中間的是 <b>${a[m].v}</b>（a[${m}]）。`
          : `pivot 取${RULE[rule]}：a[${m}] = <b>${a[m].v}</b>。`;
        r.push(frame(`<b>第 ${round} 回合</b>：處理 a[${L}..${R}]（${R - L + 1} 個元素）。${why}`, [ifLine, ruleLine], { cmp: rule === 2 ? [L, mid, R] : [], pivotId: a[m].id }));
        if (m !== tgt) {
          const pid = a[m].id;
          sw(m, tgt);
          r.push(frame(`${NAME[method]}的 partition 固定拿 a[${tgt}] 當 pivot，所以先把 ${a[tgt].v} 和 a[${tgt}] 交換，partition 本身不用改。`, ln("swap(&a[" + (method === "lomuto" ? "hi" : method === "two" ? "left" : "lo") + "], &a[pickPivot"), { pivotId: pid, swapped: [m] }));
        }
        const pv = a[tgt].v, pid = a[tgt].id;
        const c0 = cmpTotal;
        let p;
        if (method === "two") p = partTwo(r, L, R, pv, pid, detail);
        else if (method === "lomuto") p = partLomuto(r, L, R, pv, pid, detail);
        else p = partHoare(r, L, R, pv, pid, detail);
        const c = cmpTotal - c0;
        if (method === "hoare") {
          records.push(`第 ${round} 回合 a[${L}..${R}] pivot ${pv}：${arrText()}　分界 j = ${p}（比較 ${c} 次）`);
          r.push(frame(`第 ${round} 回合結束：a[${L}..${p}] 都 ≤ ${pv}、a[${p + 1}..${R}] 都 ≥ ${pv}。<b>pivot 不一定在最終位置</b>，所以接下來遞迴 a[${L}..${p}]（含 j）和 a[${p + 1}..${R}]。這回合比較 ${c} 次。`, [ln("quickSortHoareRule(a, lo, p, rule)"), ln("quickSortHoareRule(a, p + 1, hi, rule)")], { zone: range(L, R), newRec: true }));
          stack.push([p + 1, R], [L, p]);
        } else {
          placed.add(pid);
          records.push(`第 ${round} 回合 a[${L}..${R}] pivot ${pv}：${arrText()}（比較 ${c} 次）`);
          const left = p - 1 >= L ? `a[${L}..${p - 1}]` : "（左段是空的）", right = p + 1 <= R ? `a[${p + 1}..${R}]` : "（右段是空的）";
          const recL = method === "two" ? [ln("quickSortRule(a, left, p - 1, rule)"), ln("quickSortRule(a, p + 1, right, rule)")] : [ln("quickSortLomutoRule(a, lo, p - 1, rule)"), ln("quickSortLomutoRule(a, p + 1, hi, rule)")];
          r.push(frame(`第 ${round} 回合結束：pivot ${pv} 已在最終位置 a[${p}]，左邊都 ≤ ${pv}、右邊都 ≥ ${pv}。接著遞迴左段 ${left}、右段 ${right}，兩段都<b>不含</b> pivot。這回合比較 ${c} 次。`, recL, { newRec: true }));
          stack.push([p + 1, R], [L, p - 1]);
        }
        if (detail) break;
      }
      if (detail) {
        lo = 0; hi = n - 1;
        r.push(frame(`第一回合完成。考題問「第一回合（first pass）後的陣列」就是 <b>${esc(arrText())}</b>。按「完整排序」可以看之後每一回合。`, null, { range: false }));
      } else {
        a.forEach((e) => placed.add(e.id));
        lo = 0; hi = n - 1;
        r.push(frame(`排序完成，共 <b>${round} 回合</b> partition、比較 <b>${cmpTotal}</b> 次。對照 n = ${n}：n log₂n ≈ ${Math.round(n * Math.log2(n))}（切得平均時的量級）、n²/2 = ${n * n / 2}（每次只切掉一個時的量級）。`, null, { range: false }));
      }
      player.resize(W, RY + Math.max(1, records.length) * RGAP);   // 回合紀錄有幾行，畫面就留多高
      return r.frames;
    }

    // ---------- 雙指標版 ----------
    function partTwo(r, L, R, pv, pid, detail) {
      let i = L, j = R + 1;
      const zone = () => range(L + 1, i - 1).concat(range(j + 1, R));
      const iLine = ln("do i++; while (a[i] < pivot)"), jLine = ln("do j--; while (a[j] > pivot)");
      if (detail) r.push(frame(`pivot = a[${L}] = <b>${pv}</b>。i 從 ${L}、j 從 ${R + 1} 出發：i 往右找 <b>≥ ${pv}</b> 的、j 往左找 <b>≤ ${pv}</b> 的。`, [ln("int pivot = a[left]"), ln("int i = left, j = right + 1")], { pivotId: pid, i, j }));
      const name = (k) => (k === n ? `a[${k}] = ∞（哨兵）` : `a[${k}] = ${a[k].v}`);
      while (true) {
        // i 往右
        while (true) {
          i++; cmpTotal++;
          const v = i === n ? Infinity : a[i].v;
          const stop = !(v < pv);
          if (detail) {
            let why = stop ? `${name(i)} ≥ ${pv}，<b>i 停下</b>。` : `${a[i].v} &lt; ${pv}，留在左邊沒問題，i 繼續往右。`;
            if (stop && i === R + 1 && i < n) why += `a[${i}] 已經在區間外，但它一定 ≥ pivot（是之前的 pivot 或右段的元素），所以 i 最遠停在這裡。`;
            r.push(frame(`i = ${i}：` + why, iLine, { pivotId: pid, i, j, cmp: [i], zone: range(L + 1, i - 1).concat(range(j + 1, R)) }));
          }
          if (stop) break;
        }
        // j 往左
        while (true) {
          j--; cmpTotal++;
          const stop = !(a[j].v > pv);
          if (detail) {
            const why = stop ? (j === L ? `a[${j}] 就是 pivot 自己（${pv} 不大於 ${pv}），<b>j 停下</b>。` : `a[${j}] = ${a[j].v} ≤ ${pv}，<b>j 停下</b>。`) : `${a[j].v} &gt; ${pv}，留在右邊沒問題，j 繼續往左。`;
            r.push(frame(`j = ${j}：` + why, jLine, { pivotId: pid, i, j, cmp: [i, j], zone: range(L + 1, i - 1).concat(range(j + 1, R)) }));
          }
          if (stop) break;
        }
        if (i < j) {
          const x = a[i].v, y = a[j].v;
          const pre = detail ? "" : `i 停在 a[${i}] = ${x}（≥ ${pv}），j 停在 a[${j}] = ${y}（≤ ${pv}），兩個都放錯邊。`;
          sw(i, j);
          r.push(frame(pre + `i = ${i} &lt; j = ${j}，還沒交錯：交換 ${x} 和 ${y}，小的換到左邊、大的換到右邊。`, detail ? ln("if (i < j) swap") : [iLine, jLine, ln("if (i < j) swap")], { pivotId: pid, i, j, swapped: [i, j], zone: zone() }));
        } else {
          r.push(frame(`i = ${i} ≥ j = ${j}，<b>兩個指標交錯</b>，掃描結束：a[${L + 1}..${j}] 都 ≤ ${pv}，a[${j + 1}..${R}] 都 ≥ ${pv}。`, ln("} while (i < j)"), { pivotId: pid, i, j, cmp: detail ? [] : [i, j].filter((k) => k <= R), zone: range(L + 1, R) }));
          break;
        }
      }
      const y = a[j].v;
      sw(L, j);
      r.push(frame(j === L ? `j 停在 pivot 自己的位置 ${L}，pivot 已經是這段最小的，不用動。pivot 歸位在 a[${j}]。` : `把 pivot ${pv} 和 a[${j}] = ${y} 交換：j 停的地方是「≤ pivot 區」的最後一格，pivot 放這裡剛好<b>歸位</b>。`, ln("swap(&a[left], &a[j])"), { pivotId: pid, j, swapped: j === L ? [] : [L], zone: range(L, R) }));
      return j;
    }

    // ---------- Lomuto 版 ----------
    function partLomuto(r, L, R, pv, pid, detail) {
      let i = L - 1;
      if (detail) r.push(frame(`pivot = a[${R}] = <b>${pv}</b>。i = ${L - 1} 表示「≤ pivot 區」a[${L}..i] 目前是空的；j 從 ${L} 往右掃到 ${R - 1}。`, [ln("int pivot = a[hi]"), ln("int i = lo - 1")], { pivotId: pid, i, j: L }));
      let skipped = 0, stay = 0;
      const note = () => (skipped ? `（略過 ${skipped} 個 &gt; ${pv} 的元素）` : "") + (stay ? `（${stay} 個 ≤ ${pv} 的元素 i、j 指同一格，原地不動）` : "");
      for (let j = L; j < R; j++) {
        cmpTotal++;
        if (a[j].v <= pv) {
          if (detail) r.push(frame(`j = ${j}：a[${j}] = ${a[j].v} ≤ ${pv}，屬於小的那一區：i 先加 1 變成 ${i + 1}，再把 a[${i + 1}] 和 a[${j}] 交換。`, ln("if (a[j] <= pivot)"), { pivotId: pid, i, j, cmp: [j], zone: range(L, j - 1) }));
          i++;
          const x = a[i].v, y = a[j].v;
          sw(i, j);
          if (!detail && i === j) { stay++; continue; }   // 完整排序：原地不動的交換不另外停一步
          r.push(frame((detail ? "" : note() + `j = ${j}：${y} ≤ ${pv}，i 加 1 變成 ${i}，`) + (i === j ? `i 和 j 指同一格，交換等於不動。` : `交換 a[${i}] = ${x} 和 a[${j}] = ${y}。`) + `現在 a[${L}..${i}] 都 ≤ ${pv}。`, [ln("i++;"), ln("swap(&a[i], &a[j])")], { pivotId: pid, i, j, swapped: i === j ? [i] : [i, j], zone: range(L, j) }));
          skipped = 0; stay = 0;
        } else {
          skipped++;
          if (detail) r.push(frame(`j = ${j}：a[${j}] = ${a[j].v} &gt; ${pv}，留在「&gt; pivot 區」，i 不動，j 繼續往右。`, ln("if (a[j] <= pivot)"), { pivotId: pid, i, j, cmp: [j], zone: range(L, j) }));
        }
      }
      const p = i + 1, y = a[p].v;
      sw(p, R);
      r.push(frame((!detail ? note() : "") + `掃完了，比較了 ${R - L} 次（區間長度減 1）。把 pivot 和 a[i + 1] = a[${p}]` + (p === R ? `（就是自己）交換，pivot 是這段最大的。` : ` = ${y} 交換`) + `，pivot <b>歸位</b>在 a[${p}]。`, [ln("swap(&a[i + 1], &a[hi])"), ln("return i + 1")], { pivotId: pid, i, swapped: p === R ? [] : [R], zone: range(L, R) }));
      return p;
    }

    // ---------- Hoare 原版 ----------
    function partHoare(r, L, R, pv, pid, detail) {
      let i = L - 1, j = R + 1;
      const zone = () => range(L, i - 1).concat(range(j + 1, R));
      const iLine = ln("do i++; while (a[i] < pivot)"), jLine = ln("do j--; while (a[j] > pivot)");
      if (detail) r.push(frame(`pivot = a[${L}] = <b>${pv}</b>（記下的是<b>值</b>，之後 ${pv} 本身也可能被換走）。i 從 ${L - 1}、j 從 ${R + 1} 出發，每輪先動 j、再動 i。`, [ln("int pivot = a[lo]"), ln("int i = lo - 1, j = hi + 1")], { pivotId: pid, i, j }));
      while (true) {
        while (true) {
          j--; cmpTotal++;
          const stop = !(a[j].v > pv);
          if (detail) r.push(frame(`j = ${j}：` + (stop ? `a[${j}] = ${a[j].v} ≤ ${pv}，<b>j 停下</b>。` : `${a[j].v} &gt; ${pv}，j 繼續往左。`), jLine, { pivotId: pid, i: i >= L - 1 ? i : null, j, cmp: [j], zone: zone() }));
          if (stop) break;
        }
        while (true) {
          i++; cmpTotal++;
          const stop = !(a[i].v < pv);
          if (detail) r.push(frame(`i = ${i}：` + (stop ? `a[${i}] = ${a[i].v} ≥ ${pv}，<b>i 停下</b>。` : `${a[i].v} &lt; ${pv}，i 繼續往右。`), iLine, { pivotId: pid, i, j, cmp: [i, j], zone: zone() }));
          if (stop) break;
        }
        if (i < j) {
          const x = a[i].v, y = a[j].v;
          const pre = detail ? "" : `j 停在 a[${j}] = ${y}（≤ ${pv}），i 停在 a[${i}] = ${x}（≥ ${pv}）。`;
          sw(i, j);
          r.push(frame(pre + `i = ${i} &lt; j = ${j}：交換 ${x} 和 ${y}。` + (a[j].id === pid ? `注意 pivot ${pv} 被換到右邊去了，Hoare 版不在意 pivot 本身在哪。` : ""), detail ? ln("if (i < j) swap") : [jLine, iLine, ln("if (i < j) swap")], { pivotId: pid, i, j, swapped: [i, j], zone: zone() }));
        } else {
          r.push(frame(`i = ${i} ≥ j = ${j}，交錯了，<b>回傳 j = ${j}</b>：a[${L}..${j}] 都 ≤ ${pv}、a[${j + 1}..${R}] 都 ≥ ${pv}。`, ln("else return j"), { pivotId: pid, i, j, cmp: detail ? [] : [i, j], zone: range(L, R) }));
          return j;
        }
      }
    }

    // ---------- 輸入 ----------
    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入要排序的數字，用空白或逗號分隔。";
      if (toks.length > MAXN) return `最多 ${MAXN} 個數字，畫面才放得下（你輸入了 ${toks.length} 個）。`;
      const vs = toks.map(Number);
      if (vs.some((v) => !Number.isInteger(v) || v < 0 || v > 999)) return "只能輸入 0～999 的整數。";
      return vs;
    }
    function error(msg) {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      n = 0; lo = 0; hi = -1; records = []; round = 0; cmpTotal = 0; sentinel = false;
      player.resize(W, RY);
      player.load([frame(`${iconHTML("alert")} ${esc(msg)}`, null, { range: false })], { autoplay: false });
    }
    function go(action, autoplay = true) {
      lastAction = action;
      const vs = parse(input.value);
      if (typeof vs === "string") return error(vs);
      player.load(run(vs, action === "first"), { autoplay });
    }
    function relabel() {
      methodBtn.textContent = "partition：" + NAME[method];
      ruleBtn.textContent = "pivot：" + RULE[rule];
    }

    const input = ui.input(player, { placeholder: "例如 45 20 70 15", value: "45 20 70 15 60 35 90 50 10 30", width: 210 });
    ui.button(player, "第一回合", () => go("first"));
    ui.button(player, "完整排序", () => go("full"));
    const methodBtn = ui.button(player, "", () => {
      method = method === "two" ? "hoare" : method === "hoare" ? "lomuto" : "two";
      rule = NATURAL[method];
      relabel(); go(lastAction, false);
    }, "ghost");
    const ruleBtn = ui.button(player, "", () => { rule = (rule + 1) % 3; relabel(); go(lastAction, false); }, "ghost");
    const ex = (vals) => () => { input.value = vals; go(lastAction); };
    ui.button(player, "例：考古題", ex("52 21 40 88 33 57 46 71"), "ghost");
    ui.button(player, "例：已排序", ex("1 2 3 4 5 6 7 8"), "ghost");
    ui.button(player, "例：全部相同", ex("5 5 5 5 5 5 5"), "ghost");
    ui.button(player, "隨機", () => {
      const k = 6 + Math.floor(Math.random() * 5), vs = [];
      for (let t = 0; t < k; t++) vs.push(10 + Math.floor(Math.random() * 90));
      input.value = vs.join(" "); go(lastAction);
    }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && go(lastAction));
    relabel();

    // 初始示範：雙指標版的第一回合
    const demo = run(parse(input.value), true);
    demo[0].caption = iconHTML("play") + " 按播放看<b>雙指標版的第一回合</b>：pivot 取第一個 45，i 往右找大的、j 往左找小的，找到就交換，交錯後 pivot 歸位。下方長條底下的 i、j 箭頭就是兩個指標。之後可以按「完整排序」，或切換 partition 寫法與 pivot 選擇比較結果。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  function bars(pfx, vals, x0, base, gap, states, hmax, opt = {}) {
    const lo = Math.min(...vals), hi = Math.max(...vals), nodes = [], labels = [];
    vals.forEach((v, k) => {
      const h = 22 + Math.round((hmax - 22) * (v - lo) / (hi - lo || 1));
      nodes.push({ id: pfx + k, label: v, shape: "box", x: x0 + k * gap, y: base - h / 2, w: gap - 8, h, state: states[k] || "default" });
      if (!opt.noIdx) labels.push({ id: pfx + "i" + k, x: x0 + k * gap, y: base + 12, text: String(k) });
    });
    return { nodes, labels };
  }

  // 圖 1：partition 前後
  figure("quick-sort-partition-idea", () => {
    const A = bars("a", [45, 20, 70, 15, 60, 35, 90, 50, 10, 30], 60, 120, 44, { 0: "active" }, 90);
    const B = bars("b", [35, 20, 30, 15, 10, 45, 90, 50, 60, 70], 60, 270, 44, { 0: "visited", 1: "visited", 2: "visited", 3: "visited", 4: "visited", 5: "found", 6: "compare", 7: "compare", 8: "compare", 9: "compare" }, 90);
    return {
      width: 680, height: 300, nodes: A.nodes.concat(B.nodes),
      labels: A.labels.concat(B.labels, [
        { id: "t1", x: 520, y: 40, text: "partition 前", anchor: "start", cls: "strong" },
        { id: "t1b", x: 520, y: 64, text: "pivot = 45（第一個）", anchor: "start" },
        { id: "t2", x: 520, y: 190, text: "partition 後", anchor: "start", cls: "strong" },
        { id: "t3", x: 520, y: 214, text: "45 已在最終位置 5", anchor: "start" },
        { id: "z1", x: 148, y: 166, text: "全部 ≤ 45：再遞迴排序", anchor: "middle" },
        { id: "z2", x: 434, y: 166, text: "全部 ≥ 45：再遞迴排序", anchor: "middle" },
      ]),
    };
  });

  // 圖 2：最好與最差的遞迴樹
  figure("quick-sort-recursion-tree", () => {
    const nodes = [], edges = [], labels = [];
    const bx = (id, t, x, y, s, w) => nodes.push({ id, label: t, shape: "box", x, y, w: w || 56, h: 30, state: s || "default" });
    // (a) 每次切一半
    bx("b0", "n", 170, 50, "compare");
    bx("b1", "n/2", 100, 105); bx("b2", "n/2", 240, 105);
    [["b3", 65], ["b4", 135], ["b5", 205], ["b6", 275]].forEach(([id, x]) => bx(id, "n/4", x, 160, "default", 52));
    edges.push({ from: "b0", to: "b1" }, { from: "b0", to: "b2" }, { from: "b1", to: "b3" }, { from: "b1", to: "b4" }, { from: "b2", to: "b5" }, { from: "b2", to: "b6" });
    labels.push({ id: "bd", x: 170, y: 198, text: "⋮　共 log₂n 層" });
    labels.push({ id: "bt", x: 170, y: 250, text: "(a) 最好：每層 cn，共 log₂n 層", cls: "strong" });
    labels.push({ id: "bt2", x: 170, y: 274, text: "→ O(n log n)" });
    // (b) 每次切成 0 和 n−1
    const ys = [50, 95, 140, 185];
    ["n", "n − 1", "n − 2", "n − 3"].forEach((t, k) => {
      bx("w" + k, t, 470 + k * 34, ys[k], k === 0 ? "removed" : "default", 64);
      if (k) edges.push({ from: "w" + (k - 1), to: "w" + k });
      labels.push({ id: "wc" + k, x: 470 + k * 34 + 40, y: ys[k], text: k === 0 ? "每層成本 cn" : `c(n − ${k})`, anchor: "start" });
    });
    labels.push({ id: "wd", x: 590, y: 214, text: "⋮" });
    labels.push({ id: "wt", x: 510, y: 250, text: "(b) 最差：一層只少 1 個，共 n 層", cls: "strong" });
    labels.push({ id: "wt2", x: 510, y: 274, text: "→ cn + c(n−1) + … + c = O(n²)" });
    return { width: 680, height: 290, nodes, edges, labels };
  });

  // 圖 3：三種 partition 的第一回合
  figure("quick-sort-three-schemes", () => {
    const g = 42, x0 = 250;
    const rows = [
      { p: "t", vals: [35, 20, 30, 15, 10, 45, 90, 50, 60, 70], st: { 5: "found" }, t: "雙指標版（pivot 45）", s: "45 歸位在 [5]" },
      { p: "l", vals: [20, 15, 10, 30, 60, 35, 90, 50, 70, 45], st: { 3: "found" }, t: "Lomuto 版（pivot 30）", s: "30 歸位在 [3]" },
      { p: "h", vals: [30, 20, 10, 15, 35, 60, 90, 50, 70, 45], st: { 9: "active" }, t: "Hoare 原版（pivot 45）", s: "分界 j = 4，45 跑到 [9]" },
    ];
    let nodes = [], labels = [];
    rows.forEach((r, k) => {
      const y = 48 + k * 76;
      const st = Object.assign({}, r.st);
      if (r.p === "h") { for (let q = 0; q <= 4; q++) st[q] = st[q] || "visited"; for (let q = 5; q <= 9; q++) st[q] = st[q] || "compare"; }
      r.vals.forEach((v, q) => {
        nodes.push({ id: r.p + q, label: v, shape: "box", x: x0 + q * g, y, w: g - 6, h: 34, state: st[q] || "default" });
        if (k === 0) labels.push({ id: "ix" + q, x: x0 + q * g, y: 18, text: `[${q}]` });
      });
      labels.push({ id: r.p + "t", x: 20, y: y - 9, text: r.t, anchor: "start", cls: "strong" });
      labels.push({ id: r.p + "s", x: 20, y: y + 13, text: r.s, anchor: "start" });
    });
    labels.push({ id: "in", x: 20, y: 270, text: "原陣列：45 20 70 15 60 35 90 50 10 30（同一份資料，三種寫法第一回合結果都不同）", anchor: "start" });
    return { width: 680, height: 290, nodes, labels };
  });
})();
