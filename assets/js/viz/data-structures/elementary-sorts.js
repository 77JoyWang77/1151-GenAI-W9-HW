/* =====================================================================
   Insertion / Selection / Bubble / Shell Sort（基本排序與謝爾排序）主題的視覺化
   - elementary-sorts : 輸入陣列，切換四種演算法（bubble 可開關提早結束、
                        shell 可選 gap 序列 n/2 或 Knuth 3h+1），
                        長條逐步顯示比較、交換／搬移，記錄每回合結束的陣列與累計次數，
                        最後列出四種演算法在同一份輸入上的次數對照
   - 靜態圖：elementary-sorts-insertion-idea、elementary-sorts-selection-unstable、
             elementary-sorts-shell-groups、elementary-sorts-bubble-passes
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN：由 .work/build_viz.py 從 code/data-structures/elementary-sorts.c 抽出 */
  const SRC = {
    "insertionSort": [
      "void insertionSort(int a[], int n) {",
      "  for (int i = 1; i < n; i++) {                /* 第 i 回合：處理 a[i] */",
      "    int key = a[i];                            /* 先拿起來，空出一格 */",
      "    int j = i - 1;",
      "    while (j >= 0 && a[j] > key) {             /* 比 key 大的往右搬一格 */",
      "      a[j + 1] = a[j];",
      "      j--;",
      "    }",
      "    a[j + 1] = key;                            /* 放進空出來的位置 */",
      "  }",
      "}"
    ],
    "selectionSort": [
      "void selectionSort(int a[], int n) {",
      "  for (int i = 0; i < n - 1; i++) {            /* 第 i+1 回合：決定 a[i] */",
      "    int min = i;",
      "    for (int j = i + 1; j < n; j++)            /* 在 a[i..n-1] 找最小值的位置 */",
      "      if (a[j] < a[min]) min = j;",
      "    if (min != i) swap(&a[i], &a[min]);        /* 一回合最多交換一次 */",
      "  }",
      "}"
    ],
    "bubbleSort": [
      "void bubbleSort(int a[], int n) {",
      "  for (int i = n - 1; i > 0; i--) {            /* 這回合把最大的冒到 a[i] */",
      "    int swapped = 0;",
      "    for (int j = 0; j < i; j++)",
      "      if (a[j] > a[j + 1]) {                   /* 相鄰兩個順序反了：交換 */",
      "        swap(&a[j], &a[j + 1]);",
      "        swapped = 1;",
      "      }",
      "    if (!swapped) break;                       /* 整回合沒交換：已經排好 */",
      "  }",
      "}"
    ],
    "bubbleSortPlain": [
      "void bubbleSortPlain(int a[], int n) {         /* 沒有 flag：固定跑 n-1 回合 */",
      "  for (int i = n - 1; i > 0; i--)",
      "    for (int j = 0; j < i; j++)",
      "      if (a[j] > a[j + 1]) swap(&a[j], &a[j + 1]);",
      "}"
    ],
    "shellSort": [
      "void shellSort(int a[], int n) {",
      "  for (int gap = n / 2; gap > 0; gap /= 2)     /* gap：n/2, n/4, …, 1 */",
      "    for (int i = gap; i < n; i++) {            /* a[i] 插進自己那一組 */",
      "      int key = a[i];",
      "      int j = i - gap;",
      "      while (j >= 0 && a[j] > key) {           /* 同組、比 key 大的往後搬 gap 格 */",
      "        a[j + gap] = a[j];",
      "        j -= gap;",
      "      }",
      "      a[j + gap] = key;",
      "    }",
      "}"
    ],
    "shellSortKnuth": [
      "void shellSortKnuth(int a[], int n) {",
      "  int h = 1;",
      "  while (h < n / 3) h = 3 * h + 1;             /* 1, 4, 13, 40, …：長到 n/3 左右為止 */",
      "  for (; h > 0; h /= 3)                        /* 例如 13 → 4 → 1（整數除法） */",
      "    for (int i = h; i < n; i++) {",
      "      int key = a[i];",
      "      int j = i - h;",
      "      while (j >= 0 && a[j] > key) {",
      "        a[j + h] = a[j];",
      "        j -= h;",
      "      }",
      "      a[j + h] = key;",
      "    }",
      "}"
    ]
  };
  /* CODE-END */

  const NAME = { ins: "Insertion Sort", sel: "Selection Sort", bub: "Bubble Sort", shell: "Shell Sort" };
  const ORDER = ["ins", "sel", "bub", "shell"];
  const W = 680, MAXN = 10;
  const X = (k) => 80 + k * 58;
  const BASE = 200, BW = 44;
  const PY = BASE + 36;                    // 指標原點（箭頭朝上指向長條）
  const RY = 296, RGAP = 17;               // 回合紀錄

  // ---------- gap 序列 ----------
  function gapsOf(n, seq) {
    const g = [];
    if (seq === "knuth") {
      let h = 1;
      while (h < Math.floor(n / 3)) h = 3 * h + 1;
      for (; h > 0; h = Math.floor(h / 3)) g.push(h);
    } else {
      for (let h = Math.floor(n / 2); h > 0; h = Math.floor(h / 2)) g.push(h);
    }
    return g;
  }

  // ---------- 純計數（和 C 程式的計數版相同的算法），給最後的對照表用 ----------
  function count(algo, vals, opt) {
    const a = vals.slice(), n = a.length;
    let cmp = 0, mov = 0, pass = 0;
    if (algo === "ins" || algo === "shell") {
      const gaps = algo === "ins" ? [1] : gapsOf(n, opt.seq);
      for (const g of gaps) {
        if (n > 1) pass += algo === "ins" ? n - 1 : 1;
        for (let i = g; i < n; i++) {
          const key = a[i]; let j = i - g;
          while (j >= 0 && (cmp++, a[j] > key)) { a[j + g] = a[j]; mov++; j -= g; }
          a[j + g] = key;
        }
      }
    } else if (algo === "sel") {
      for (let i = 0; i < n - 1; i++) {
        pass++;
        let m = i;
        for (let j = i + 1; j < n; j++) { cmp++; if (a[j] < a[m]) m = j; }
        if (m !== i) { const t = a[i]; a[i] = a[m]; a[m] = t; mov++; }
      }
    } else {
      for (let i = n - 1; i > 0; i--) {
        pass++;
        let s = false;
        for (let j = 0; j < i; j++) { cmp++; if (a[j] > a[j + 1]) { const t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; mov++; s = true; } }
        if (opt.flag && !s) break;
      }
    }
    return { cmp, mov, pass };
  }
  function inversions(v) {
    let c = 0;
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (v[i] > v[j]) c++;
    return c;
  }

  register("elementary-sorts", function (root) {
    let algo = "ins", flag = true, seq = "half", detail = true;
    const codeOf = () => algo === "ins" ? SRC.insertionSort
      : algo === "sel" ? SRC.selectionSort
      : algo === "bub" ? (flag ? SRC.bubbleSort : SRC.bubbleSortPlain)
      : (seq === "half" ? SRC.shellSort : SRC.shellSortKnuth);
    const player = new Player(root, {
      title: "Insertion / Selection / Bubble / Shell Sort 基本排序",
      width: W, height: RY, code: SRC.insertionSort, wide: true,
      legend: [["active", "key／目前最小值"], ["compare", "正在比較"], ["new", "剛交換或搬移"], ["visited", "已排好的前段（還可能再動）"], ["found", "已在最終位置"], ["muted", "不在目前這一組"]],
    });
    let CODE = SRC.insertionSort;
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;

    // ---------- 模型 ----------
    let a = [], n = 0, records = [], cmpTotal = 0, movTotal = 0, round = 0, inv = 0;
    let vmin = 0, vmax = 1, final = new Set(), tag = {};

    const optText = () => algo === "bub" ? (flag ? "有 flag（提早結束）" : "無 flag") : algo === "shell" ? (seq === "half" ? "gap：n/2, n/4, …, 1" : "gap：Knuth 3h+1") : "";
    const movWord = () => (algo === "ins" || algo === "shell") ? "搬移" : "交換";

    function frame(caption, line, opt = {}) {
      const nodes = [], labels = [], pointers = [];
      const cmp = new Set(opt.cmp || []), mv = new Set(opt.moved || []);
      for (let k = 0; k < n; k++) {
        const e = a[k];
        const h = vmax === vmin ? 70 : 26 + Math.round(94 * (e.v - vmin) / (vmax - vmin));
        let s = "default";
        if (k === opt.key) s = "active";
        else if (mv.has(k)) s = "new";
        else if (cmp.has(k)) s = "compare";
        else if (final.has(e.id) || opt.allDone) s = "found";
        else if (opt.gap && opt.grp != null && k % opt.gap !== opt.grp) s = "muted";
        else if (opt.prefix != null && k <= opt.prefix) s = "visited";
        nodes.push({ id: e.id, label: e.v + (tag[e.id] || ""), shape: "box", x: X(k), y: BASE - h / 2, w: BW, h, state: s });
        labels.push({ id: "ix" + k, x: X(k), y: BASE + 12, text: String(k) });
        if (opt.gap) labels.push({ id: "gp" + k, x: X(k), y: BASE + 28, text: "組" + String.fromCharCode(65 + (k % opt.gap)) });
      }
      const P = opt.ptr || {};
      if (P.i != null && P.i < n) pointers.push({ id: "pi", label: "i", x: X(P.i) - 10, y: PY, dir: "down", state: "compare" });
      if (P.j != null && P.j >= 0 && P.j < n) pointers.push({ id: "pj", label: "j", x: X(P.j) + 10, y: PY, dir: "down", state: "active" });
      if (P.min != null) pointers.push({ id: "pm", label: "min", target: a[P.min].id, dir: "up", state: "active" });
      labels.push({ id: "stat", x: 20, y: 14, anchor: "start", text: NAME[algo] + (optText() ? " · " + optText() : "") });
      labels.push({ id: "cnt", x: W - 20, y: 14, anchor: "end", text: n ? `第 ${round} 回合 · 比較 ${cmpTotal} · ${movWord()} ${movTotal} · 逆序數 ${inv}` : "" });
      labels.push({ id: "rhead", x: 20, y: RY - 22, anchor: "start", text: records.length ? "每回合結束時的陣列" : "", cls: "strong" });
      records.forEach((t, k) => labels.push({ id: "rec" + k, x: 20, y: RY + k * RGAP, anchor: "start", text: t, cls: k === records.length - 1 && opt.newRec ? "ok" : "" }));
      if (opt.table) {
        const y0 = RY + records.length * RGAP + 22;
        const cols = [20, 230, 330, 450, 560];
        ["演算法", "比較", "交換／搬移", "回合", "穩定"].forEach((t, c) => labels.push({ id: "th" + c, x: cols[c], y: y0, anchor: "start", text: t, cls: "strong" }));
        opt.table.forEach((row, r) => row.cells.forEach((t, c) => labels.push({ id: `td${r}-${c}`, x: cols[c], y: y0 + 22 + r * 20, anchor: "start", text: t, cls: row.me ? "ok" : "" })));
      }
      return { nodes, labels, pointers, caption, line };
    }

    const swp = (x, y) => { const t = a[x]; a[x] = a[y]; a[y] = t; };
    const arrText = () => a.map((e) => e.v + (tag[e.id] || "")).join(" ");
    const val = (k) => a[k].v + (tag[a[k].id] || "");

    // ---------- Insertion（gap = 1）與 Shell（gap 序列）共用 ----------
    function gapInsertion(r, g, isShell) {
      const G = isShell ? (seq === "half" ? "gap" : "h") : "";
      const whileL = ln("while (j >= 0 && a[j] > key)");
      const moveL = isShell ? ln(`a[j + ${G}] = a[j];`) : ln("a[j + 1] = a[j];");
      const putL = isShell ? ln(`a[j + ${G}] = key;`) : ln("a[j + 1] = key;");
      const keyL = ln("int key = a[i];");
      const c0 = cmpTotal, m0 = movTotal;
      for (let i = g; i < n; i++) {
        const ci = cmpTotal, mi = movTotal;
        const kv = a[i].v, kname = val(i);
        const grp = isShell ? i % g : null;
        const gopt = isShell ? { gap: g, grp } : {};
        const where = isShell ? `組${String.fromCharCode(65 + grp)}` : `a[0..${i - 1}]`;
        if (!isShell) round++;
        let pos = i, j = i - g, first = true;
        while (true) {
          const pre = first ? `${isShell ? "" : `<b>第 ${round} 回合</b>：`}i = ${i}，拿起 key = a[${i}] = <b>${esc(kname)}</b>，要插進${isShell ? "同一組（索引差 " + g + "）前面已排好的元素" : "前面已排好的 " + where}。` : "";
          if (j < 0) {
            if (detail) r.push(frame(pre + `j = ${j} &lt; 0，前面沒有元素了：key ${esc(kname)} 是${isShell ? "這一組目前" : "目前"}最小的，放進 a[${pos}]。`, putL, Object.assign({ key: pos, ptr: { i, j: null }, prefix: isShell ? null : i }, gopt)));
            break;
          }
          cmpTotal++;
          if (a[j].v > kv) {
            const x = val(j);
            // 畫面上用「key 和 a[j] 互換位置」表示 a[j + gap] = a[j] 之後空位往左移
            swp(j, pos); movTotal++;
            if (detail) r.push(frame(pre + `比較 a[${j}] = ${esc(x)} &gt; key = ${esc(kname)}：${esc(x)} 往右搬到 a[${j + g}]（${movWord()}第 ${movTotal} 次），空位移到 a[${j}]，j ${isShell ? "−= " + g : "減 1"}。`, [whileL, moveL], Object.assign({ key: j, moved: [pos], ptr: { i, j }, prefix: isShell ? null : i }, gopt)));
            pos = j; j -= g;
          } else {
            const why = a[j].v === kv ? `a[${j}] = ${esc(val(j))} 和 key 相等，<b>不大於</b> key（條件是嚴格的 &gt;），所以停下，相同的值保持原本的先後順序。` : `a[${j}] = ${esc(val(j))} ≤ key = ${esc(kname)}，停下。`;
            if (detail) r.push(frame(pre + `比較 ` + why + `key 放進 a[${pos}]。`, [whileL, putL], Object.assign({ key: pos, cmp: [j], ptr: { i, j }, prefix: isShell ? null : i }, gopt)));
            break;
          }
          first = false;
        }
        if (!isShell) {
          const c = cmpTotal - ci, m = movTotal - mi;
          records.push(`第 ${round} 回合（key ${kname}）：${arrText()}　比較 ${c}、搬移 ${m}`);
          if (!detail) r.push(frame(`<b>第 ${round} 回合</b>：key = ${esc(kname)} 往左越過 ${m} 個比它大的元素，放進 a[${pos}]，比較 ${c} 次。a[0..${i}] 現在是排好的（但之後還可能被往右擠）。`, [keyL, putL], { key: pos, prefix: i, newRec: true }));
          else r.push(frame(`第 ${round} 回合結束：a[0..${i}] 排好了。這回合比較 ${c} 次、搬移 ${m} 次（= key 前面比它大的個數，也就是以 key 結尾的逆序對數）。`, null, { prefix: i, newRec: true }));
        }
      }
      return { c: cmpTotal - c0, m: movTotal - m0 };
    }

    function runIns(r) { gapInsertion(r, 1, false); }

    function runShell(r) {
      const gaps = gapsOf(n, seq);
      const forL = seq === "half" ? ln("for (int gap = n / 2; gap > 0; gap /= 2)") : ln("for (; h > 0; h /= 3)");
      r.push(frame(`gap 序列：<b>${gaps.join(" → ")}</b>（${seq === "half" ? "從 ⌊n/2⌋ 開始每次減半" : "Knuth：1, 4, 13, …，取到約 n/3 為止再往回走"}）。每個 gap 把陣列分成 gap 組（索引除以 gap 的餘數相同的一組），各組各自做 insertion sort。最後一個 gap 一定是 1，等於做一次普通的 insertion sort。`, seq === "half" ? forL : [ln("while (h < n / 3)"), forL]));
      gaps.forEach((g) => {
        round++;
        r.push(frame(`<b>第 ${round} 回合：gap = ${g}</b>。陣列分成 ${g} 組（底下的組 A、B…），每組元素相隔 ${g} 格。i 從 ${g} 開始往右，每個 a[i] 只和自己那一組前面的元素比較、往後搬 ${g} 格。`, forL, { gap: g }));
        const res = gapInsertion(r, g, true);
        records.push(`gap = ${g} 之後：${arrText()}　比較 ${res.c}、搬移 ${res.m}`);
        r.push(frame(`gap = ${g} 完成：每一組各自排好了（稱為 ${g}-sorted）。這回合比較 ${res.c} 次、搬移 ${res.m} 次。${g > 1 ? "元素一次可以往前跳 " + g + " 格，遠距離的逆序對很快被消掉，之後的小 gap 只剩短距離的調整。" : "gap = 1 就是普通 insertion sort，但這時陣列已經幾乎排好，搬移很少。"}`, null, { newRec: true }));
      });
    }

    function runSel(r) {
      const minL = ln("int min = i;"), cmpL = ln("if (a[j] < a[min]) min = j;"), swL = ln("if (min != i) swap");
      for (let i = 0; i < n - 1; i++) {
        round++;
        const ci = cmpTotal;
        let m = i;
        if (detail) r.push(frame(`<b>第 ${round} 回合</b>：要決定 a[${i}] 放誰。先假設 min = ${i}（a[${i}] = ${esc(val(i))}），再往右掃 a[${i + 1}..${n - 1}] 找更小的。`, minL, { key: m, ptr: { i, min: m } }));
        for (let j = i + 1; j < n; j++) {
          cmpTotal++;
          const less = a[j].v < a[m].v;
          const old = m;
          if (less) m = j;
          if (detail) r.push(frame(less ? `a[${j}] = ${esc(val(j))} &lt; a[${old}] = ${esc(val(old))}，更新 min = ${j}。` : `a[${j}] = ${esc(val(j))} ≥ a[${m}] = ${esc(val(m))}，min 不變（相等也不換，條件是嚴格的 &lt;）。`, cmpL, { key: m, cmp: [j], ptr: { i, j, min: m } }));
        }
        const c = cmpTotal - ci;
        let cap;
        if (m !== i) {
          const x = val(i), y = val(m);
          swp(i, m); movTotal++;
          final.add(a[i].id);
          cap = `交換 a[${i}] = ${esc(x)} 和 a[${m}] = ${esc(y)}：最小的 ${esc(y)} 歸位在 a[${i}]。` + (Math.abs(m - i) > 1 ? `這是<b>跳過中間元素的遠距離交換</b>，${esc(x)} 可能被換到和它相等的元素後面，所以 selection sort 不穩定。` : "");
          records.push(`第 ${round} 回合：${arrText()}　比較 ${c}、交換 1`);
          r.push(frame((detail ? "" : `<b>第 ${round} 回合</b>：掃過 a[${i}..${n - 1}] 比較 ${c} 次，最小值在 a[${m}]。`) + cap, detail ? swL : [cmpL, swL], { moved: [i, m], ptr: { i }, newRec: true }));
        } else {
          final.add(a[i].id);
          records.push(`第 ${round} 回合：${arrText()}　比較 ${c}、交換 0`);
          r.push(frame((detail ? "" : `<b>第 ${round} 回合</b>：掃過 a[${i}..${n - 1}] 比較 ${c} 次，`) + `min 仍是 ${i}，a[${i}] = ${esc(val(i))} 本來就是最小的，<b>不用交換</b>。比較次數一樣是 ${c} 次，selection sort 不會因為資料排好就少比。`, detail ? swL : [cmpL, swL], { ptr: { i }, newRec: true }));
        }
      }
      final.add(a[n - 1].id);
    }

    function runBub(r) {
      const cmpL = ln("if (a[j] > a[j + 1])"), swL = ln("swap(&a[j], &a[j + 1]);"), brk = flag ? ln("if (!swapped) break;") : 0;
      const forI = ln("for (int i = n - 1; i > 0; i--)");
      for (let i = n - 1; i > 0; i--) {
        round++;
        const ci = cmpTotal, mi = movTotal;
        let s = false;
        if (detail) r.push(frame(`<b>第 ${round} 回合</b>：j 從 0 走到 ${i - 1}，相鄰兩個比較、順序反了就交換，這回合結束時最大的會「冒」到 a[${i}]。` + (flag ? "swapped 先設成 0。" : ""), flag ? [forI, ln("int swapped = 0;")] : forI, { ptr: { i } }));
        for (let j = 0; j < i; j++) {
          cmpTotal++;
          if (a[j].v > a[j + 1].v) {
            const x = val(j), y = val(j + 1);
            swp(j, j + 1); movTotal++; s = true;
            if (detail) r.push(frame(`a[${j}] = ${esc(x)} &gt; a[${j + 1}] = ${esc(y)}，順序反了：交換（消掉一個逆序對，累計交換 ${movTotal} 次）。`, [cmpL, swL], { moved: [j, j + 1], ptr: { i, j } }));
          } else if (detail) {
            r.push(frame(`a[${j}] = ${esc(val(j))} ≤ a[${j + 1}] = ${esc(val(j + 1))}，不用換` + (a[j].v === a[j + 1].v ? "（相等不換，所以 bubble sort 是穩定的）" : "") + "。", cmpL, { cmp: [j, j + 1], ptr: { i, j } }));
          }
        }
        const c = cmpTotal - ci, m = movTotal - mi;
        final.add(a[i].id);
        records.push(`第 ${round} 回合：${arrText()}　比較 ${c}、交換 ${m}`);
        if (flag && !s) {
          a.forEach((e) => final.add(e.id));
          r.push(frame((detail ? "" : `<b>第 ${round} 回合</b>：比較 ${c} 次，`) + `這一回合<b>完全沒有交換</b>：每一對相鄰元素都已經是小在前、大在後，整個陣列已經排好，<b>提早結束</b>，省下後面 ${i - 1} 回合。`, brk, { newRec: true }));
          return;
        }
        r.push(frame((detail ? "" : `<b>第 ${round} 回合</b>：比較 ${c} 次、交換 ${m} 次。`) + `a[${i}] = ${esc(val(i))} 已在最終位置（它是 a[0..${i}] 裡最大的）。` + (!flag && !s ? "這回合其實沒有交換，但沒有 flag 的版本不知道，還會繼續跑。" : ""), detail ? (flag ? brk : forI) : [cmpL, swL], { newRec: true }));
      }
      a.forEach((e) => final.add(e.id));
    }

    // ---------- 主程式 ----------
    function run(vals) {
      CODE = codeOf();
      player.setCode(CODE);
      a = vals.map((v, k) => ({ id: "e" + k, v }));
      n = a.length;
      // 相同的數值加上 a、b、c… 區分先後，方便觀察穩定性
      tag = {};
      const seen = {};
      vals.forEach((v) => { seen[v] = (seen[v] || 0) + 1; });
      const used = {};
      a.forEach((e) => { if (seen[e.v] > 1) { used[e.v] = (used[e.v] || 0) + 1; tag[e.id] = String.fromCharCode(96 + used[e.v]); } });
      vmin = Math.min(...vals); vmax = Math.max(...vals);
      records = []; cmpTotal = 0; movTotal = 0; round = 0; final = new Set(); inv = inversions(vals);
      const r = new Recorder();
      if (n === 1) {
        player.resize(W, RY);
        r.push(frame(`只有 1 個元素，不用排序：四種演算法的迴圈一次都不會執行，比較 0 次。`, null, { allDone: true }));
        return r.frames;
      }
      const dupNote = Object.keys(tag).length ? "相同的數值用 a、b、c 標出原本的先後順序，可以看排完之後順序有沒有被打亂。" : "";
      r.push(frame(`初始陣列 a[0..${n - 1}]，共 ${n} 個元素，<b>逆序數 = ${inv}</b>（前面比後面大的配對數）。${dupNote}` + (detail ? "每次比較停一步。" : "只看每回合的結果。"), null));
      if (algo === "ins") runIns(r);
      else if (algo === "sel") runSel(r);
      else if (algo === "bub") runBub(r);
      else runShell(r);

      // 對照表
      const opt = { flag, seq };
      const stableNow = (() => {   // 相同數值的 a、b、c 是否還照原順序
        const byV = {};
        a.forEach((e) => { if (tag[e.id]) (byV[e.v] = byV[e.v] || []).push(tag[e.id]); });
        return Object.values(byV).every((t) => t.join("") === t.slice().sort().join(""));
      })();
      const label = { ins: "Insertion", sel: "Selection", bub: flag ? "Bubble（有 flag）" : "Bubble（無 flag）", shell: seq === "half" ? "Shell（n/2）" : "Shell（Knuth）" };
      const stab = { ins: "是", sel: "否", bub: "是", shell: "否" };
      const table = ORDER.map((k) => {
        const c = count(k, vals, opt);
        return { me: k === algo, cells: [label[k], String(c.cmp), String(c.mov) + (k === "ins" || k === "shell" ? "（搬移）" : "（交換）"), String(c.pass), stab[k]] };
      });
      const mine = count(algo, vals, opt);
      const ok = mine.cmp === cmpTotal && mine.mov === movTotal;
      let cap = `排序完成：比較 <b>${cmpTotal}</b> 次、${movWord()} <b>${movTotal}</b> 次、共 ${round} 回合。下表是同一份輸入用四種演算法的次數（目前這種用綠色標出）。`;
      if ((algo === "ins" || algo === "bub") && inv === 0) cap += `逆序數是 0，${NAME[algo]} 一次都不用${movWord()}。`;
      else if (algo === "ins" || algo === "bub") cap += `${NAME[algo]} 的${movWord()}次數 ${movTotal} 剛好等於逆序數 ${inv}：每次${movWord()}只消掉一個逆序對。`;
      if (algo === "sel") cap += `selection sort 的比較次數固定是 n(n − 1)/2 = ${n * (n - 1) / 2}，和輸入無關；交換最多 n − 1 = ${n - 1} 次。`;
      if (Object.keys(tag).length) cap += stableNow ? "相同數值的 a、b 順序<b>沒有被打亂</b>。" : `相同數值的 a、b 順序<b>被打亂了</b>，這就是 ${NAME[algo]} 不穩定的例子。`;
      if (!ok) cap += "（計數不一致，請回報）";
      r.push(frame(cap, null, { allDone: true, table }));
      player.resize(W, RY + records.length * RGAP + 22 + 22 + 4 * 20 + 10);
      return r.frames;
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
      n = 0; records = []; round = 0; cmpTotal = 0; movTotal = 0; inv = 0;
      player.resize(W, RY);
      player.load([frame(`${iconHTML("alert")} ${esc(msg)}`, null)], { autoplay: false });
    }
    function go(autoplay = true) {
      const vs = parse(input.value);
      if (typeof vs === "string") return error(vs);
      player.load(run(vs), { autoplay });
    }
    function relabel() {
      algoBtn.textContent = "演算法：" + NAME[algo].replace(" Sort", "");
      optBtn.hidden = !(algo === "bub" || algo === "shell");
      optBtn.textContent = algo === "bub" ? (flag ? "提早結束：開" : "提早結束：關") : (seq === "half" ? "gap：n/2" : "gap：Knuth");
      modeBtn.textContent = detail ? "顯示：每次比較" : "顯示：每回合";
    }

    const input = ui.input(player, { placeholder: "例如 45 20 70 15", value: "45 20 70 15 60 35 90 50", width: 200 });
    ui.button(player, "排序", () => go());
    const algoBtn = ui.button(player, "", () => { algo = ORDER[(ORDER.indexOf(algo) + 1) % 4]; relabel(); go(false); }, "ghost");
    const optBtn = ui.button(player, "", () => { if (algo === "bub") flag = !flag; else seq = seq === "half" ? "knuth" : "half"; relabel(); go(false); }, "ghost");
    const modeBtn = ui.button(player, "", () => { detail = !detail; relabel(); go(false); }, "ghost");
    const ex = (vals) => () => { input.value = vals; go(); };
    ui.button(player, "例：已排序", ex("10 20 30 40 50 60 70 80"), "ghost");
    ui.button(player, "例：反序", ex("80 70 60 50 40 30 20 10"), "ghost");
    ui.button(player, "例：穩定性", ex("5 8 5 2 9"), "ghost");
    ui.button(player, "隨機", () => {
      const k = 6 + Math.floor(Math.random() * 5), vs = [];
      for (let t = 0; t < k; t++) vs.push(10 + Math.floor(Math.random() * 90));
      input.value = vs.join(" "); go();
    }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    relabel();

    const demo = run(parse(input.value));
    demo[0].caption = iconHTML("play") + " 按播放看 <b>Insertion Sort</b>：每回合拿起 a[i] 當 key，比它大的往右搬，空出來的位置放 key。上方記錄比較、搬移次數與逆序數，下方記錄每回合結束的陣列。按「演算法」切換 Selection、Bubble、Shell；最後一步會列出四種演算法在同一份輸入上的次數對照。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  function bars(pfx, vals, x0, base, gap, states, hmax, opt = {}) {
    const lo = Math.min(...vals), hi = Math.max(...vals), nodes = [], labels = [];
    vals.forEach((v, k) => {
      const h = 22 + Math.round((hmax - 22) * (v - lo) / (hi - lo || 1));
      nodes.push({ id: pfx + k, label: (opt.text && opt.text[k]) || v, shape: "box", x: x0 + k * gap, y: base - h / 2, w: gap - 8, h, state: states[k] || "default" });
      if (!opt.noIdx) labels.push({ id: pfx + "i" + k, x: x0 + k * gap, y: base + 12, text: String(k) });
    });
    return { nodes, labels };
  }

  // 圖 1：insertion sort 一回合
  figure("elementary-sorts-insertion-idea", () => {
    const A = bars("a", [15, 20, 45, 70, 60, 35, 90, 50], 60, 120, 48, { 0: "visited", 1: "visited", 2: "visited", 3: "visited", 4: "active" }, 90);
    const B = bars("b", [15, 20, 45, 60, 70, 35, 90, 50], 60, 270, 48, { 0: "visited", 1: "visited", 2: "visited", 3: "active", 4: "new" }, 90);
    return {
      width: 680, height: 300, nodes: A.nodes.concat(B.nodes),
      labels: A.labels.concat(B.labels, [
        { id: "t1", x: 470, y: 40, text: "第 4 回合開始", anchor: "start", cls: "strong" },
        { id: "t1b", x: 470, y: 64, text: "a[0..3] 已排好，key = 60", anchor: "start" },
        { id: "t2", x: 470, y: 190, text: "第 4 回合結束", anchor: "start", cls: "strong" },
        { id: "t3", x: 470, y: 214, text: "70 > 60 往右搬 1 格", anchor: "start" },
        { id: "t4", x: 470, y: 238, text: "45 ≤ 60 停下，60 放進 a[3]", anchor: "start" },
        { id: "z1", x: 132, y: 154, text: "已排好的前段", anchor: "middle" },
        { id: "z2", x: 324, y: 154, text: "還沒處理", anchor: "middle" },
      ]),
    };
  });

  // 圖 2：selection sort 不穩定
  figure("elementary-sorts-selection-unstable", () => {
    const g = 56, x0 = 250;
    const rows = [
      { p: "s", vals: ["5a", "8", "5b", "2", "9"], st: { 0: "compare", 3: "active" }, t: "原陣列", s: "最小值 2 在 a[3]" },
      { p: "t", vals: ["2", "8", "5b", "5a", "9"], st: { 0: "found", 3: "removed", 2: "removed" }, t: "第 1 回合後", s: "5a 被換到 5b 後面" },
      { p: "u", vals: ["2", "5b", "5a", "8", "9"], st: { 0: "found", 1: "found", 2: "found", 3: "found", 4: "found" }, t: "排序完成", s: "5b 在前、5a 在後：不穩定" },
    ];
    const nodes = [], labels = [];
    rows.forEach((r, k) => {
      const y = 50 + k * 72;
      r.vals.forEach((v, q) => {
        nodes.push({ id: r.p + q, label: v, shape: "box", x: x0 + q * g, y, w: g - 8, h: 36, state: r.st[q] || "default" });
        if (k === 0) labels.push({ id: "ix" + q, x: x0 + q * g, y: 18, text: `[${q}]` });
      });
      labels.push({ id: r.p + "t", x: 20, y: y - 9, text: r.t, anchor: "start", cls: "strong" });
      labels.push({ id: r.p + "s", x: 20, y: y + 13, text: r.s, anchor: "start" });
    });
    labels.push({ id: "n1", x: 20, y: 262, text: "a、b 只是標記原本的先後；第 1 回合 a[0] 和 a[3] 的交換跳過了 5b", anchor: "start" });
    return { width: 680, height: 285, nodes, labels };
  });

  // 圖 3：shell sort gap = 5 的分組（底下標組別；排序後有交換的用「剛交換」的紫色）
  figure("elementary-sorts-shell-groups", () => {
    const before = [45, 20, 70, 15, 60, 35, 90, 50, 10, 30], after = [35, 20, 50, 10, 30, 45, 90, 70, 15, 60];
    const S = {}; before.forEach((v, k) => { if (v !== after[k]) S[k] = "new"; });
    const A = bars("a", before, 60, 112, 54, {}, 76);
    const B = bars("b", after, 60, 272, 54, S, 76);
    const grp = [];
    for (let k = 0; k < 10; k++) {
      grp.push({ id: "ga" + k, x: 60 + k * 54, y: 140, text: "組" + "ABCDE"[k % 5] });
      grp.push({ id: "gb" + k, x: 60 + k * 54, y: 300, text: "組" + "ABCDE"[k % 5] });
    }
    const labels = A.labels.concat(B.labels, grp, [
      { id: "t1", x: 20, y: 18, text: "gap = 5 之前：同組的是 a[k] 和 a[k + 5]", anchor: "start", cls: "strong" },
      { id: "t2", x: 20, y: 172, text: "gap = 5 之後：5 組各自排好（紫色是有交換的組）", anchor: "start", cls: "strong" },
    ]);
    return { width: 680, height: 316, nodes: A.nodes.concat(B.nodes), labels };
  });

  // 圖 4：bubble sort 每回合把最大的冒到後面
  figure("elementary-sorts-bubble-passes", () => {
    const rows = [
      [45, 20, 70, 15, 60, 35, 90, 50],
      [20, 45, 15, 60, 35, 70, 50, 90],
      [20, 15, 45, 35, 60, 50, 70, 90],
      [15, 20, 35, 45, 50, 60, 70, 90],
      [15, 20, 35, 45, 50, 60, 70, 90],
    ];
    const names = ["原陣列", "第 1 回合後", "第 2 回合後", "第 3 回合後", "第 4 回合後"];
    const notes = ["", "90 冒到最後", "70 就定位", "60 就定位", "沒有交換 → 提早結束"];
    const g = 46, x0 = 190, nodes = [], labels = [];
    rows.forEach((r, k) => {
      const y = 28 + k * 50;
      r.forEach((v, q) => {
        const done = k > 0 && q >= 8 - k;
        const st = k === 4 ? "found" : done ? "found" : "default";
        nodes.push({ id: `r${k}-${q}`, label: v, shape: "box", x: x0 + q * g, y, w: g - 6, h: 34, state: st });
      });
      labels.push({ id: "n" + k, x: 20, y, text: names[k], anchor: "start", cls: "strong" });
      if (notes[k]) labels.push({ id: "m" + k, x: x0 + 8 * g - 10, y, text: notes[k], anchor: "start" });
    });
    return { width: 680, height: 262, nodes, labels };
  });
})();
