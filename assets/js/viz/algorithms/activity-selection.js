/* =====================================================================
   Activity Selection（活動選擇問題）主題的視覺化
   - activity-select : 時間軸上的區間，依貪婪準則逐步挑選（預設最早結束），
                       標出被排除的區間，最後和暴力枚舉的最佳解比較；
                       可切換到帶權版，看 p(j) 與 M[j] 的 DP 表
   - 靜態圖：例子、錯誤準則的反例、交換論證、最少教室數
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/activity-selection.c 原封不動取出
  const CODE = {
    "greedySelect": [
      "int greedySelect(Act a[], int n, int sel[]) {",
      "  qsort(a, n, sizeof(Act), byFinish);   /* 依結束時間排序：O(n log n) */",
      "  int cnt = 0, last = -1;               /* last：最後一個選進來的活動 */",
      "  for (int i = 0; i < n; i++) {",
      "    if (last == -1 || a[i].s >= a[last].f) {   /* 在上一個選的活動結束後才開始 */",
      "      sel[cnt++] = i;",
      "      last = i;",
      "    }                                   /* 否則和 a[last] 重疊，跳過 */",
      "  }",
      "  return cnt;",
      "}"
    ],
    "key": [
      "int key(const Act a[], const int alive[], int n, int i, int rule) {",
      "  switch (rule) {",
      "  case EARLIEST_FINISH: return a[i].f;",
      "  case EARLIEST_START:  return a[i].s;",
      "  case SHORTEST:        return a[i].f - a[i].s;",
      "  case LATEST_START:    return -a[i].s;   /* 取最大 = 取負號後最小 */",
      "  case LATEST_FINISH:   return -a[i].f;",
      "  default: {                            /* FEWEST_CONFLICTS：和多少個剩下的活動重疊 */",
      "    int c = 0;",
      "    for (int j = 0; j < n; j++)",
      "      if (j != i && alive[j] && !compatible(a[i], a[j])) c++;",
      "    return c;",
      "  }",
      "  }",
      "}"
    ],
    "genericGreedy": [
      "int genericGreedy(const Act a[], int n, int rule, int sel[]) {",
      "  int alive[MAXN], cnt = 0;",
      "  for (int i = 0; i < n; i++) alive[i] = 1;",
      "  for (;;) {",
      "    int best = -1;",
      "    for (int i = 0; i < n; i++)         /* 挑 key 最小的；平手取編號小的 */",
      "      if (alive[i] && (best == -1 || key(a, alive, n, i, rule) < key(a, alive, n, best, rule)))",
      "        best = i;",
      "    if (best == -1) break;              /* 沒有剩下的活動 */",
      "    sel[cnt++] = best;",
      "    alive[best] = 0;",
      "    for (int i = 0; i < n; i++)         /* 排除和 best 重疊的活動 */",
      "      if (alive[i] && !compatible(a[i], a[best])) alive[i] = 0;",
      "  }",
      "  return cnt;",
      "}"
    ],
    "computeP": [
      "int computeP(const Act a[], int j) {",
      "  int lo = 1, hi = j - 1, ans = 0;      /* f 已排序，可以二分搜尋 */",
      "  while (lo <= hi) {",
      "    int mid = (lo + hi) / 2;",
      "    if (a[mid].f <= a[j].s) { ans = mid; lo = mid + 1; }",
      "    else hi = mid - 1;",
      "  }",
      "  return ans;",
      "}"
    ],
    "weightedSchedule": [
      "int weightedSchedule(const Act a[], int n, int p[], int M[]) {",
      "  M[0] = 0;",
      "  for (int j = 1; j <= n; j++) {",
      "    p[j] = computeP(a, j);",
      "    int take = a[j].w + M[p[j]];        /* 選 j：前面只剩 1..p(j) 可以用 */",
      "    int skip = M[j - 1];                /* 不選 j */",
      "    M[j] = take > skip ? take : skip;",
      "  }",
      "  return M[n];",
      "}"
    ],
    "findSolution": [
      "void findSolution(const Act a[], const int p[], const int M[], int j) {",
      "  while (j > 0) {",
      "    if (a[j].w + M[p[j]] >= M[j - 1]) { /* 選 j 比較好（平手也選） */",
      "      printf(\"%c \", a[j].name);",
      "      j = p[j];",
      "    } else {",
      "      j = j - 1;",
      "    }",
      "  }",
      "}"
    ]
  };

  const CODE_FINISH = CODE.greedySelect;
  const CODE_GENERIC = CODE.key.concat([""], CODE.genericGreedy);
  const CODE_W = CODE.computeP.concat([""], CODE.weightedSchedule, [""], CODE.findSolution);
  // 找出某段程式在 code 陣列中的行號（從 1 開始）
  const ln = (code, s) => code.findIndex((l) => l.includes(s)) + 1;

  const compatible = (x, y) => x.s >= y.f || y.s >= x.f;
  const NAMES = "ABCDEFGHIJKL";
  const iv = (a) => `[${a.s},${a.f})`;
  const setText = (acts, idx) => (idx.length ? idx.map((i) => acts[i].name).join("、") : "（空集合）");

  // 暴力枚舉所有子集：回傳最大值，以及和 prefer 重疊最多的一組最佳解
  function brute(acts, weighted, prefer) {
    const n = acts.length, pf = new Set(prefer || []);
    let best = -1, bestSet = [], bestShare = -1;
    for (let mask = 0; mask < 1 << n; mask++) {
      const set = [];
      for (let i = 0; i < n; i++) if (mask >> i & 1) set.push(i);
      let ok = true;
      for (let x = 0; x < set.length && ok; x++)
        for (let y = x + 1; y < set.length; y++)
          if (!compatible(acts[set[x]], acts[set[y]])) { ok = false; break; }
      if (!ok) continue;
      const val = set.reduce((t, i) => t + (weighted ? acts[i].w : 1), 0);
      const share = set.filter((i) => pf.has(i)).length;
      if (val > best || (val === best && share > bestShare)) { best = val; bestSet = set; bestShare = share; }
    }
    return { val: best, set: bestSet };
  }

  const RULES = [
    { name: "最早結束", head: "結束 f", key: (a) => a.f, show: (a) => a.f, ok: true },
    { name: "最早開始", head: "開始 s", key: (a) => a.s, show: (a) => a.s },
    { name: "最短", head: "長度", key: (a) => a.f - a.s, show: (a) => a.f - a.s },
    { name: "最少衝突", head: "衝突數", key: null, show: null },
    { name: "最晚開始", head: "s（取大）", key: (a) => -a.s, show: (a) => a.s, ok: true },
    { name: "最晚結束", head: "f（取大）", key: (a) => -a.f, show: (a) => a.f },
  ];

  register("activity-select", function (root) {
    const player = new Player(root, {
      title: "Activity Selection 活動選擇",
      width: 680, height: 400, code: CODE_FINISH, wide: true,
      legend: [["compare", "正在檢查"], ["found", "選入"], ["removed", "重疊、排除"], ["muted", "已排除"], ["visited", "暴力最佳解"]],
    });

    let rule = 0, weighted = false;
    let acts = [], T = 12;
    const X0 = 128, X1 = 592, RX = 636, Y0 = 52, RH = 28;
    const tx = (t) => X0 + (t * (X1 - X0)) / T;
    const ry = (r) => Y0 + r * RH;

    // order：列的順序（活動索引）；st：索引 → 狀態；right：索引 → 右欄文字
    function frame(caption, line, opt = {}) {
      const order = opt.order || acts.map((_, i) => i);
      const st = opt.st || {}, right = opt.right || {}, rows = acts.length;
      const nodes = [], labels = [];
      const step = T <= 12 ? 1 : 2;
      for (let t = 0; t <= T; t += step) labels.push({ id: "t" + t, x: tx(t), y: 24, text: String(t), cls: "" });
      labels.push({ id: "hd", x: 10, y: 24, text: opt.idx ? "j  活動" : "活動", cls: "title", anchor: "start" });
      if (opt.head) labels.push({ id: "hr", x: RX, y: 24, text: opt.head, cls: "title" });
      order.forEach((i, r) => {
        const a = acts[i], w = Math.max(6, tx(a.f) - tx(a.s) - 2);
        nodes.push({ id: "a" + i, label: a.name, shape: "box", x: (tx(a.s) + tx(a.f)) / 2, y: ry(r), w, h: 20, state: st[i] || "default" });
        const left = (opt.idx ? (r + 1) + "  " : "") + a.name + " " + iv(a);
        labels.push({ id: "l" + i, x: 10, y: ry(r), text: left, cls: "strong", anchor: "start" });
        if (right[i] !== undefined) labels.push({ id: "r" + i, x: RX, y: ry(r), text: String(right[i]), cls: opt.rightCls && opt.rightCls[i] || "" });
      });
      if (opt.cursor !== undefined && opt.cursor !== null) {
        const hgt = rows * RH + 4;
        nodes.push({ id: "cur", label: "", shape: "box", x: tx(opt.cursor), y: Y0 - RH / 2 + hgt / 2 - 2, w: 3, h: hgt, state: "found" });
      }
      if (opt.table) opt.table(nodes, labels);
      (opt.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 10 + k * 220, y: opt.infoY, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, labels, caption, line };
    }

    function size(extra) {
      const h = Y0 + acts.length * RH + extra;
      player.resize(680, h);
      return h;
    }

    // 結束：和暴力最佳解比較
    function compareBrute(r, sel, order, line, ruleName, okRule) {
      const total = 1 << acts.length;
      const b = brute(acts, false, sel), st = {};
      acts.forEach((_, i) => (st[i] = "muted"));
      const infoY = size(40) - 22;
      if (b.val === sel.length) {
        sel.forEach((i) => (st[i] = "found"));
        const note = okRule ? "這個準則可以用交換論證證明永遠正確。"
          : `這組輸入剛好沒出錯，但「${ruleName}」<b>不保證</b>最佳，按上方的反例按鈕看看它失敗的情況。`;
        r.push(frame(`貪婪選了 <b>${sel.length}</b> 個：${setText(acts, sel)}。暴力枚舉全部 2<sup>${acts.length}</sup> = ${total} 個子集，相容的子集最多也是 ${b.val} 個，所以這次是最佳解。${note}`, line,
          { order, st, infoY, info: [[`貪婪：${sel.length} 個`, "ok"], [`暴力最佳：${b.val} 個`, "strong"]] }));
      } else {
        const inB = new Set(b.set);
        b.set.forEach((i) => (st[i] = "visited"));
        sel.forEach((i) => (st[i] = inB.has(i) ? "found" : "removed"));
        const badPick = sel.filter((i) => !inB.has(i));
        r.push(frame(`<b>反例！</b>貪婪只選到 <b>${sel.length}</b> 個，暴力枚舉 ${total} 個子集找到 <b>${b.val}</b> 個：${setText(acts, b.set)}（青色）。紅色的 ${setText(acts, badPick)} 是「${ruleName}」挑中、但擋掉了更多活動的選擇，所以這個準則<b>不是</b>正確的貪婪策略。`, line,
          { order, st, infoY, info: [[`貪婪：${sel.length} 個`, "warn"], [`暴力最佳：${b.val} 個`, "strong"]] }));
      }
    }

    // ---------------- 最早結束：排序後掃一次 ----------------
    function runFinish() {
      player.setCode(CODE_FINISH);
      const C = CODE_FINISH;
      const L = {
        sort: ln(C, "qsort(a, n"), test: ln(C, "if (last == -1 || a[i].s >= a[last].f)"),
        take: [ln(C, "sel[cnt++] = i;"), ln(C, "last = i;")], skip: ln(C, "否則和 a[last] 重疊"), ret: ln(C, "return cnt;"),
      };
      size(40);
      const r = new Recorder();
      const n = acts.length, inOrder = acts.map((_, i) => i);
      const order = inOrder.slice().sort((x, y) => acts[x].f - acts[y].f || acts[x].s - acts[y].s || x - y);
      const fRight = {};
      acts.forEach((a, i) => (fRight[i] = a.f));
      r.push(frame(`${n} 個活動畫在時間軸上，每個佔半開區間 [s, f)。目標：選出<b>最多</b>個兩兩不重疊的活動。準則「最早結束」第一步是<b>依結束時間 f 排序</b>。`, null, { order: inOrder, right: fRight, head: "結束 f" }));
      const sorted = order.every((v, k) => v === k);
      r.push(frame(`${sorted ? "輸入已經依 f 排好" : "依 f 由小到大排序"}（f 相同時先放開始早的）：O(n log n)。之後只要由上往下掃一次，每個活動只看一眼，O(n)。`, L.sort, { order, right: fRight, head: "結束 f" }));
      const st = {}, sel = [];
      let last = -1;
      order.forEach((i) => {
        const a = acts[i];
        const cur = last === -1 ? null : acts[last].f;
        st[i] = "compare";
        if (last === -1 || a.s >= acts[last].f) {
          st[i] = "found";
          const why = last === -1
            ? `${a.name} ${iv(a)} 是<b>最早結束</b>的活動，直接選：它結束得最早，留給後面的時間最多（交換論證保證某個最佳解包含它）。`
            : `${a.name} 的開始 s = ${a.s} ≥ 上一個選的 ${acts[last].name} 的結束 f = ${acts[last].f}${a.s === acts[last].f ? "（剛好相接，半開區間不算重疊）" : ""}，相容，選 ${a.name}。`;
          last = i; sel.push(i);
          r.push(frame(why + ` 綠線移到 f = ${a.f}：之後的活動必須在這條線（含）之後開始。`, [L.test].concat(L.take), { order, st: Object.assign({}, st), right: fRight, head: "結束 f", cursor: a.f }));
        } else {
          st[i] = "removed";
          r.push(frame(`${a.name} ${iv(a)} 的開始 s = ${a.s} &lt; ${acts[last].name} 的結束 f = ${cur}：和已選的 ${acts[last].name} 重疊，跳過。因為已經依 f 排序，只要和<b>最後選的那一個</b>比就夠了。`, [L.test, L.skip], { order, st: Object.assign({}, st), right: fRight, head: "結束 f", cursor: cur }));
          st[i] = "muted";
        }
      });
      compareBrute(r, sel, order, L.ret, RULES[0].name, true);
      return r.frames;
    }

    // ---------------- 其他準則：每輪挑 key 最小的，再排除衝突的 ----------------
    function runGeneric() {
      player.setCode(CODE_GENERIC);
      const C = CODE_GENERIC, R = RULES[rule];
      const L = {
        pick: [ln(C, "if (alive[i] && (best == -1"), ln(C, "best = i;")],
        key: ln(C, R.key ? { 1: "case EARLIEST_START", 2: "case SHORTEST", 4: "case LATEST_START", 5: "case LATEST_FINISH" }[rule] || "case EARLIEST_FINISH" : "if (j != i && alive[j] && !compatible"),
        take: ln(C, "sel[cnt++] = best;"), drop: [ln(C, "if (alive[i] && !compatible(a[i], a[best])) alive[i] = 0;")],
        stop: ln(C, "if (best == -1) break;"), ret: ln(C, "return cnt;"),
      };
      size(40);
      const r = new Recorder();
      const n = acts.length, order = acts.map((_, i) => i);
      const alive = acts.map(() => true), st = {}, sel = [];
      const keyOf = (i) => R.key ? R.key(acts[i]) : acts.reduce((c, b, j) => c + (j !== i && alive[j] && !compatible(acts[i], b) ? 1 : 0), 0);
      const shown = (i) => R.show ? R.show(acts[i]) : keyOf(i);
      r.push(frame(`${n} 個活動畫在時間軸上。準則「<b>${R.name}</b>」：每一輪從<b>還沒被排除</b>的活動中挑${rule >= 4 ? "右欄數值最大" : "右欄數值最小"}的選進來，再排除和它重疊的活動，直到沒有活動剩下。${R.ok ? "" : "這是一個<b>錯誤</b>的準則，看它什麼時候會出事。"}`, null, { order, head: R.head, right: Object.fromEntries(order.map((i) => [i, shown(i)])) }));
      for (let round = 1; round <= n; round++) {
        let best = -1;
        for (let i = 0; i < n; i++) if (alive[i] && (best === -1 || keyOf(i) < keyOf(best))) best = i;
        if (best === -1) break;
        const right = {}, rightCls = {};
        for (let i = 0; i < n; i++) if (alive[i]) right[i] = shown(i);
        rightCls[best] = "strong";
        const ties = acts.map((_, i) => i).filter((i) => alive[i] && i !== best && keyOf(i) === keyOf(best));
        const tieNote = ties.length ? `（和 ${setText(acts, ties)} 平手，取編號小的）` : "";
        const cmpWord = rule === 3 ? `只和 ${shown(best)} 個剩下的活動重疊，最少` : rule >= 4 ? `的 ${R.head.charAt(0)} = ${shown(best)} 最大` : `的${R.head} = ${shown(best)} 最小`;
        st[best] = "compare";
        r.push(frame(`第 ${round} 輪：剩下的活動中，${acts[best].name} ${iv(acts[best])} ${cmpWord}${tieNote}，選它。`, L.pick.concat([L.key]), { order, st: Object.assign({}, st), head: R.head, right, rightCls }));
        st[best] = "found"; alive[best] = false; sel.push(best);
        const dropped = [];
        for (let i = 0; i < n; i++) if (alive[i] && !compatible(acts[i], acts[best])) { alive[i] = false; st[i] = "removed"; dropped.push(i); }
        r.push(frame(`選入 ${acts[best].name}。${dropped.length ? `和 ${acts[best].name} 重疊的 ${setText(acts, dropped)} 不能再選，排除（紅色）。` : `沒有活動和 ${acts[best].name} 重疊。`}`, [L.take].concat(L.drop), { order, st: Object.assign({}, st), head: R.head, right }));
        dropped.forEach((i) => (st[i] = "muted"));
      }
      r.push(frame(`所有活動不是選了就是被排除，挑不到下一個，結束。`, L.stop, { order, st: Object.assign({}, st), head: R.head }));
      compareBrute(r, sel, order, L.ret, R.name, R.ok);
      return r.frames;
    }

    // ---------------- 帶權版：DP ----------------
    function runWeighted() {
      player.setCode(CODE_W);
      const C = CODE_W;
      const L = {
        m0: ln(C, "M[0] = 0;"), p: [ln(C, "p[j] = computeP(a, j);")],
        bs: [ln(C, "if (a[mid].f <= a[j].s)")],
        dp: [ln(C, "int take = a[j].w + M[p[j]];"), ln(C, "int skip = M[j - 1];"), ln(C, "M[j] = take > skip ? take : skip;")],
        ret: ln(C, "return M[n];"), bt: ln(C, "if (a[j].w + M[p[j]] >= M[j - 1])"),
        btTake: ln(C, "j = p[j];"), btSkip: ln(C, "j = j - 1;"), btEnd: ln(C, "while (j > 0)"),
      };
      const n = acts.length;
      const order = acts.map((_, i) => i).sort((x, y) => acts[x].f - acts[y].f || acts[x].s - acts[y].s || x - y);
      const A = [null].concat(order.map((i) => acts[i]));    // A[1..n]：排序後
      const tY = Y0 + n * RH + 26, CW = 50, TX = 128;
      const H = size(26 + 3 * 36 + 44);
      const infoY = H - 18;
      const p = Array(n + 1).fill(null), M = Array(n + 1).fill(null);
      const wRight = {};
      acts.forEach((a, i) => (wRight[i] = a.w));
      const tbl = (cst) => (nodes, labels) => {
        labels.push({ id: "tj", x: 10, y: tY, text: "j", cls: "title", anchor: "start" },
          { id: "tp", x: 10, y: tY + 34, text: "p(j)", cls: "title", anchor: "start" },
          { id: "tm", x: 10, y: tY + 72, text: "M[j]", cls: "title", anchor: "start" });
        for (let j = 0; j <= n; j++) {
          labels.push({ id: "tjj" + j, x: TX + j * CW, y: tY, text: String(j), cls: "" });
          nodes.push({ id: "pp" + j, label: j === 0 ? "" : p[j] === null ? "" : String(p[j]), shape: "box", x: TX + j * CW, y: tY + 34, w: CW - 8, h: 28,
            state: cst["p" + j] || (j === 0 ? "ghost" : p[j] === null ? "ghost" : "default") });
          nodes.push({ id: "mm" + j, label: M[j] === null ? "" : String(M[j]), shape: "box", x: TX + j * CW, y: tY + 72, w: CW - 8, h: 28,
            state: cst["m" + j] || (M[j] === null ? "ghost" : "default") });
        }
      };
      const fr = (cap, line, st, cst, info) => frame(cap, line, { order, st, right: wRight, head: "權重 w", idx: true, table: tbl(cst || {}), infoY, info });
      const r = new Recorder();
      const inOrder = acts.map((_, i) => i);
      r.push(frame(`帶權版：每個活動有權重 w（右欄），要選兩兩相容、<b>總權重最大</b>的一組。這時「最早結束」不再保證最佳，要改用 DP。第一步一樣依結束時間排序，排序後的第 j 個活動記作 j。`, null, { order: inOrder, right: wRight, head: "權重 w", table: tbl({}), infoY }));
      M[0] = 0;
      r.push(fr(`依 f 排序後編號 1～${n}（左欄的數字）。M[j] 表示「只能從前 j 個活動中選」的最大總權重；M[0] = 0（沒有活動可選）。`, L.m0, {}, { m0: "found" }));
      for (let j = 1; j <= n; j++) {
        let lo = 1, hi = j - 1, ans = 0;
        while (lo <= hi) { const mid = (lo + hi) >> 1; if (A[mid].f <= A[j].s) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
        p[j] = ans;
        const st = {};
        st[order[j - 1]] = "compare";
        if (ans) st[order[ans - 1]] = "visited";
        const pWhy = ans
          ? `p(${j}) = ${ans}：在 ${A[j].name} 開始（s = ${A[j].s}）之前就結束的活動中，編號最大的是 ${ans}（${A[ans].name}，f = ${A[ans].f}）。`
          : `p(${j}) = 0：沒有任何前面的活動在 ${A[j].name} 開始（s = ${A[j].s}）之前結束。`;
        r.push(fr(pWhy + ` 因為 f 已排序，可以在 1～${j - 1} 中<b>二分搜尋</b>，O(log n)。`, L.p.concat(L.bs), st, { ["p" + j]: "new" }));
        const take = A[j].w + M[ans], skip = M[j - 1];
        M[j] = Math.max(take, skip);
        r.push(fr(`M[${j}] = max(選 ${A[j].name}：w = ${A[j].w} + M[p(${j})] = M[${ans}] = ${M[ans]}，共 ${take}；不選：M[${j - 1}] = ${skip}) = <b>${M[j]}</b>，${take > skip ? `選 ${A[j].name} 比較好` : take === skip ? "兩者一樣" : `不選 ${A[j].name} 比較好`}。`, L.dp, st,
          { ["m" + ans]: "compare", ["m" + (j - 1)]: "compare", ["m" + j]: take > skip ? "found" : "active", ["p" + j]: "visited" }));
      }
      r.push(fr(`表格填完：M[${n}] = <b>${M[n]}</b> 就是最大總權重。接著從 j = ${n} 倒推，看每一步是「選」還是「不選」。`, L.ret, {}, { ["m" + n]: "active" }));
      const st = {}, chosen = [];
      let j = n;
      while (j > 0) {
        const take = A[j].w + M[p[j]];
        if (take >= M[j - 1]) {
          st[order[j - 1]] = "found"; chosen.push(order[j - 1]);
          r.push(fr(`j = ${j}：w + M[p(${j})] = ${A[j].w} + ${M[p[j]]} = ${take} ≥ M[${j - 1}] = ${M[j - 1]}，代表選 ${A[j].name}；跳到 j = p(${j}) = ${p[j]}（和 ${A[j].name} 重疊的都跳過）。`, [L.bt, L.btTake], Object.assign({}, st), { ["m" + j]: "found", ["m" + p[j]]: "compare" }));
          j = p[j];
        } else {
          st[order[j - 1]] = "muted";
          r.push(fr(`j = ${j}：${A[j].w} + M[${p[j]}] = ${take} &lt; M[${j - 1}] = ${M[j - 1]}，代表不選 ${A[j].name}，往 j = ${j - 1} 走。`, [L.bt, L.btSkip], Object.assign({}, st), { ["m" + j]: "muted", ["m" + (j - 1)]: "compare" }));
          j = j - 1;
        }
      }
      // 和最早結束的貪婪法、暴力法比較
      let last = null, gw = 0;
      order.forEach((i) => { if (!last || acts[i].s >= last.f) { last = acts[i]; gw += acts[i].w; } });
      const total = chosen.reduce((t, i) => t + acts[i].w, 0);
      const b = brute(acts, true, chosen);
      acts.forEach((_, i) => { if (!chosen.includes(i)) st[i] = "muted"; });
      r.push(fr(`倒推結束，選了 ${setText(acts, chosen.slice().reverse())}，總權重 ${total}；暴力枚舉 2<sup>${n}</sup> = ${1 << n} 個子集，最大也是 ${b.val}。${gw < total ? `如果照不帶權的「最早結束」去挑，只能拿到 ${gw}，這就是帶權版不能用那個貪婪法的原因。` : `這組輸入上「最早結束」剛好也拿到 ${gw}，但它不保證最佳（試試帶權例子）。`}`, L.btEnd, Object.assign({}, st), { ["m" + n]: "found" },
        [[`DP：總權重 ${total}`, "ok"], [`暴力最佳：${b.val}`, "strong"], [`最早結束：${gw}`, gw < total ? "warn" : ""]]));
      return r.frames;
    }

    function run() {
      if (weighted) return runWeighted();
      return rule === 0 ? runFinish() : runGeneric();
    }

    // ---------------- 輸入、按鈕 ----------------
    const PRESETS = {
      "例子（9 個）": ["4-7 0-3 2-5 6-9 1-8 8-11 3-4 9-12 5-10", 0, false],
      "反例：最早開始": ["0-9 1-3 4-6 6-8", 1, false],
      "反例：最短": ["0-5 4-7 6-11", 2, false],
      "反例：最少衝突": ["0-2 2-4 4-6 6-8 1-3 1-3 1-3 3-5 5-7 5-7 5-7", 3, false],
      "帶權例子": ["2-8:7 0-3:2 6-9:2 1-5:4 7-11:5 4-6:4", 0, true],
    };
    const input = ui.input(player, { placeholder: "s-f 或 s-f:w，用空白隔開", value: PRESETS["例子（9 個）"][0], width: 250 });
    function parse(text) {
      const toks = text.trim().split(/[\s,，;；]+/).filter(Boolean);
      const max = weighted ? 8 : 12;
      if (!toks.length) return "請輸入至少一個活動，格式是 s-f（例如 1-4），多個活動用空白隔開。";
      if (toks.length > max) return `${weighted ? "帶權版" : "不帶權版"}最多 ${max} 個活動（畫面${weighted ? "還要放 DP 表" : "放得下的列數"}），目前有 ${toks.length} 個。`;
      const out = [];
      for (const [k, t] of toks.entries()) {
        const m = /^(\d{1,2})-(\d{1,2})(?::(\d{1,2}))?$/.exec(t);
        if (!m) return `「${esc(t)}」看不懂：每個活動寫成 s-f（例如 1-4），帶權版寫成 s-f:w（例如 1-4:5）。`;
        const s = +m[1], f = +m[2], w = m[3] === undefined ? 1 : +m[3];
        if (f > 24) return `「${esc(t)}」超出範圍：時間請在 0～24 之間。`;
        if (s >= f) return `「${esc(t)}」的開始時間要小於結束時間（區間是 [s, f)，長度至少 1）。`;
        if (w < 1) return `「${esc(t)}」的權重要是 1～99 的整數。`;
        out.push({ name: NAMES[k], s, f, w });
      }
      return out;
    }
    const bad = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      acts = []; player.resize(680, 120);
      player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = (autoplay = true) => {
      const res = parse(input.value);
      if (typeof res === "string") return bad(res);
      acts = res;
      T = Math.max(8, ...acts.map((a) => a.f));
      if (T > 12 && T % 2) T++;
      player.load(run(), { autoplay });
    };
    ui.button(player, "執行", () => go());
    const ruleBtn = ui.button(player, "", () => { rule = (rule + 1) % RULES.length; sync(); go(); }, "ghost");
    const modeBtn = ui.button(player, "", () => { weighted = !weighted; sync(); go(); }, "ghost");
    function sync() {
      ruleBtn.textContent = "準則：" + RULES[rule].name;
      ruleBtn.hidden = weighted;
      modeBtn.textContent = weighted ? "模式：帶權（DP）" : "模式：不帶權";
    }
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => {
      [input.value, rule, weighted] = PRESETS[k]; sync(); go();
    }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    sync();

    go(false);
    const demo = player.frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：9 個活動依結束時間排序後由上往下掃，能接上就選、重疊就跳過，最後和暴力枚舉比較。按「準則」切換成其他貪婪準則，按「反例」看錯誤的準則怎麼失敗；按「模式」或「帶權例子」看帶權版的 DP 表。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  // 把活動畫成時間軸上的方塊；lanes：每個活動放在第幾列
  function timeline(id, acts, o) {
    const nodes = [], labels = [];
    const x = (t) => o.x0 + (t * o.w) / o.T, y = (r) => o.y0 + r * o.rh;
    for (let t = 0; t <= o.T; t += o.step || 1) labels.push({ id: id + "t" + t, x: x(t), y: o.y0 - 24, text: String(t), cls: "" });
    acts.forEach((a, k) => {
      const lane = o.lanes ? o.lanes[k] : k;
      nodes.push({ id: id + k, label: a.name, shape: "box", x: (x(a.s) + x(a.f)) / 2, y: y(lane), w: x(a.f) - x(a.s) - 2, h: 20, state: (o.st && o.st[a.name]) || "default" });
      if (o.left) labels.push({ id: id + "l" + k, x: o.left, y: y(lane), text: a.name + " " + iv(a), cls: "strong", anchor: "start" });
    });
    return { nodes, labels };
  }
  const mk = (str) => str.split(" ").map((t, k) => { const [s, f] = t.split("-").map(Number); return { name: NAMES[k], s, f }; });
  const merge = (...parts) => parts.reduce((o, p) => ({ nodes: o.nodes.concat(p.nodes || []), labels: o.labels.concat(p.labels || []) }), { nodes: [], labels: [] });

  // 圖 1：例子，依 f 排序，最早結束選出 B、G、A、F
  figure("activity-selection-example", () => {
    const acts = mk("4-7 0-3 2-5 6-9 1-8 8-11 3-4 9-12 5-10").sort((a, b) => a.f - b.f);
    const st = {};
    acts.forEach((a) => (st[a.name] = "BGAF".includes(a.name) ? "found" : "muted"));
    const tl = timeline("ex", acts, { x0: 120, w: 500, T: 12, y0: 56, rh: 26, left: 12, st });
    tl.labels.push({ id: "exh", x: 12, y: 32, text: "依 f 排序", cls: "title", anchor: "start" },
      { id: "exn", x: 340, y: 56 + 9 * 26 + 8, text: "綠色 = 最早結束的貪婪法選出的 B、G、A、F（4 個，最多就是 4 個）", cls: "ok" });
    return { width: 680, height: 56 + 9 * 26 + 30, nodes: tl.nodes, labels: tl.labels };
  });

  // 圖 2：三個錯誤準則的反例
  figure("activity-selection-counterexamples", () => {
    const a = mk("0-9 1-3 4-6 6-8"), b = mk("0-5 4-7 6-11");
    const c = mk("0-2 2-4 4-6 6-8 1-3 1-3 1-3 3-5 5-7 5-7 5-7");
    const pa = timeline("ca", a, { x0: 30, w: 270, T: 11, y0: 66, rh: 26, st: { A: "removed", B: "found", C: "found", D: "found" } });
    const pb = timeline("cb", b, { x0: 370, w: 270, T: 11, y0: 66, rh: 26, st: { B: "removed", A: "found", C: "found" } });
    const pc = timeline("cc", c, { x0: 120, w: 440, T: 8, y0: 246, rh: 26, lanes: [0, 0, 0, 0, 1, 2, 3, 1, 1, 2, 3],
      st: { H: "removed", A: "found", B: "found", C: "found", D: "found" } });
    const p = merge(pa, pb, pc);
    p.labels.push(
      { id: "ta", x: 165, y: 18, text: "(a) 最早開始：選 A 只得 1 個，最佳 3 個", cls: "strong" },
      { id: "tb", x: 505, y: 18, text: "(b) 最短：選 B 只得 1 個，最佳 2 個", cls: "strong" },
      { id: "tc", x: 340, y: 198, text: "(c) 最少衝突：H 只和 2 個活動重疊（最少），選它只得 3 個，最佳 4 個", cls: "strong" },
      { id: "cn", x: 340, y: 246 + 4 * 26 + 2, text: "紅 = 錯誤準則第一步挑中的活動；綠 = 最佳解", cls: "" });
    return { width: 680, height: 246 + 4 * 26 + 22, nodes: p.nodes, labels: p.labels };
  });

  // 圖 3：交換論證
  figure("activity-selection-exchange", () => {
    const x = (t) => 150 + t * 44, nodes = [], labels = [];
    const blk = (id, name, s, f, yy, st) => nodes.push({ id, label: name, shape: "box", x: (x(s) + x(f)) / 2, y: yy, w: x(f) - x(s) - 2, h: 26, state: st });
    labels.push({ id: "r1", x: 12, y: 50, text: "最佳解 OPT", cls: "strong", anchor: "start" },
      { id: "r2", x: 12, y: 110, text: "最早結束 a₁", cls: "strong", anchor: "start" },
      { id: "r3", x: 12, y: 170, text: "OPT′", cls: "strong", anchor: "start" });
    blk("x1", "x₁", 0.5, 3.5, 50, "removed"); blk("x2", "x₂", 4, 7, 50, "default"); blk("x3", "x₃", 7.5, 10.5, 50, "default");
    blk("g1", "a₁", 1.5, 3, 110, "found");
    blk("y1", "a₁", 1.5, 3, 170, "found"); blk("y2", "x₂", 4, 7, 170, "default"); blk("y3", "x₃", 7.5, 10.5, 170, "default");
    labels.push({ id: "n1", x: x(3.25), y: 140, text: "f(a₁) ≤ f(x₁) ≤ s(x₂)", cls: "ok" },
      { id: "n2", x: 340, y: 212, text: "把 x₁ 換成 a₁：不會和 x₂ 以後的活動重疊，個數不變，OPT′ 也是最佳解", cls: "" });
    return { width: 680, height: 232, nodes, labels };
  });

  // 圖 4：最少教室數 = 最大重疊深度
  figure("activity-selection-rooms", () => {
    const acts = mk("4-7 0-3 2-5 6-9 1-8 8-11 3-4 9-12 5-10").sort((a, b) => a.s - b.s || a.f - b.f);
    const roomEnd = [], lanes = [];
    acts.forEach((a) => {
      let r = roomEnd.findIndex((e) => e <= a.s);
      if (r === -1) { r = roomEnd.length; roomEnd.push(0); }
      roomEnd[r] = a.f; lanes.push(r);
    });
    const st = {};
    acts.forEach((a) => (st[a.name] = a.s <= 6 && 6 < a.f ? "active" : "default"));
    const tl = timeline("rm", acts, { x0: 110, w: 520, T: 12, y0: 56, rh: 30, lanes, st });
    for (let r = 0; r < roomEnd.length; r++) tl.labels.push({ id: "rl" + r, x: 12, y: 56 + r * 30, text: `教室 ${r + 1}`, cls: "strong", anchor: "start" });
    const xs = 110 + (6.5 * 520) / 12;
    tl.nodes.push({ id: "rmcut", label: "", shape: "box", x: xs, y: 56 + 1.5 * 30, w: 3, h: 4 * 30 + 6, state: "active" });
    tl.labels.push({ id: "rmn", x: 340, y: 56 + 4 * 30 + 10, text: "時間 6～7 之間 A、D、E、I 同時進行（橘色）：深度 4，至少要 4 間教室", cls: "warn" });
    return { width: 680, height: 56 + 4 * 30 + 30, nodes: tl.nodes, labels: tl.labels };
  });
})();
