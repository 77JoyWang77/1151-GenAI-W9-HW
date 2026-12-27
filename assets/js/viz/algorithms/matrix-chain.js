/* =====================================================================
   Matrix-Chain Multiplication（矩陣鏈乘法）主題的視覺化
   - matrix-chain-dp : 依鏈長（對角線）填 m 表與 s 表，每格列出所有切點 k 的候選，
                       再依 s 表遞迴畫出括號樹；可切換 top-down memo 看呼叫順序與命中快取
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/matrix-chain.c 原封不動取出
  const CODE = {
    "matrixChainOrder": [
      "long matrixChainOrder(const int p[], int n) {",
      "  for (int i = 1; i <= n; i++) m[i][i] = 0;    /* 只有一個矩陣：不用乘 */",
      "  for (int l = 2; l <= n; l++)                 /* l：鏈長 */",
      "    for (int i = 1; i <= n - l + 1; i++) {",
      "      int j = i + l - 1;",
      "      m[i][j] = INF;",
      "      for (int k = i; k < j; k++) {            /* 在 A_k 和 A_k+1 之間切開 */",
      "        long q = m[i][k] + m[k + 1][j] + (long)p[i - 1] * p[k] * p[j];",
      "        if (q < m[i][j]) {",
      "          m[i][j] = q;",
      "          s[i][j] = k;                         /* 記下最佳切點 */",
      "        }",
      "      }",
      "    }",
      "  return m[1][n];",
      "}"
    ],
    "printOptimalParens": [
      "void printOptimalParens(int i, int j) {",
      "  if (i == j) {",
      "    printf(\"A%d\", i);",
      "    return;",
      "  }",
      "  printf(\"(\");",
      "  printOptimalParens(i, s[i][j]);              /* 左半 A_i..A_k */",
      "  printOptimalParens(s[i][j] + 1, j);          /* 右半 A_k+1..A_j */",
      "  printf(\")\");",
      "}"
    ],
    "lookupChain": [
      "long lookupChain(const int p[], int i, int j) {",
      "  calls++;",
      "  if (m[i][j] != INF) return m[i][j];          /* 算過了，直接查表 */",
      "  if (i == j) m[i][j] = 0;",
      "  else",
      "    for (int k = i; k < j; k++) {",
      "      long q = lookupChain(p, i, k) + lookupChain(p, k + 1, j)",
      "               + (long)p[i - 1] * p[k] * p[j];",
      "      if (q < m[i][j]) {",
      "        m[i][j] = q;",
      "        s[i][j] = k;",
      "      }",
      "    }",
      "  return m[i][j];",
      "}"
    ],
    "memoizedMatrixChain": [
      "long memoizedMatrixChain(const int p[], int n) {",
      "  for (int i = 1; i <= n; i++)",
      "    for (int j = i; j <= n; j++) m[i][j] = INF;   /* INF 表示還沒算過 */",
      "  return lookupChain(p, 1, n);",
      "}"
    ]
  };
  const CODE_BU = CODE.matrixChainOrder.concat([""], CODE.printOptimalParens);
  const CODE_MEMO = CODE.memoizedMatrixChain.concat([""], CODE.lookupChain);
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lnEq = (code) => (s) => code.findIndex((l) => l.trim() === s) + 1;

  // 子問題 A_i..A_j 的括號字串（給定 s 表）
  function parens(S, i, j) {
    return i === j ? "A" + i : "(" + parens(S, i, S[i][j]) + parens(S, S[i][j] + 1, j) + ")";
  }
  const seg = (a, b) => (a === b ? "A" + a : `A${a}..A${b}`);
  function leftToRight(p) {
    let c = 0;
    for (let k = 2; k < p.length; k++) c += p[0] * p[k - 1] * p[k];
    return c;
  }
  function l2rString(n) {
    let s = "A1";
    for (let k = 2; k <= n; k++) s = "(" + s + "A" + k + ")";
    return s;
  }

  register("matrix-chain-dp", function (root) {
    const W = 760;
    const player = new Player(root, {
      title: "Matrix-Chain DP 矩陣鏈乘法填表",
      width: W, height: 560, code: CODE_BU, wide: true,
      legend: [["active", "正在算的格子"], ["compare", "用到的子問題／維度"], ["found", "最小的候選"], ["visited", "命中快取／重建走過"], ["new", "剛印出的部分"]],
    });

    // 版面
    const PY = 26, PX0 = 90, PXG = 66;               // 維度序列 p
    const MX0 = 96, GX = 76, CW = 70, CH = 32, Y0 = 128, GY = 38;   // m 表
    const SX0 = 584, SGX = 38, SW = 34;              // s 表
    const mx = (j) => MX0 + (j - 1) * GX, my = (i) => Y0 + (i - 1) * GY;
    const sx = (j) => SX0 + (j - 2) * SGX;

    let p = [], n = 0, memoMode = false;
    let M = [], S = [];
    let YB = 0;

    function baseFrame(caption, line, opt = {}) {
      const st = opt.st || {}, sst = opt.sst || {}, pst = opt.pst || {};
      const nodes = [], labels = [], edges = [];
      // p 序列
      labels.push({ id: "pl", x: 36, y: PY, text: "p", cls: "strong" });
      p.forEach((v, t) => nodes.push({ id: "p" + t, label: String(v), sub: "p" + t, shape: "box", x: PX0 + t * PXG, y: PY, w: 52, h: 30, state: pst[t] || "default" }));
      labels.push({ id: "pdef", x: PX0 + n * PXG + 44, y: PY, text: "A_i 是 p(i−1) × p(i)", anchor: "start" });
      // m 表
      labels.push({ id: "mt", x: MX0 - 40, y: Y0 - 50, text: "m[i][j] 最少乘法次數", cls: "title", anchor: "start" });
      for (let j = 1; j <= n; j++) labels.push({ id: "mj" + j, x: mx(j), y: Y0 - 26, text: "j=" + j });
      for (let i = 1; i <= n; i++) labels.push({ id: "mi" + i, x: MX0 - 62, y: my(i), text: "i=" + i });
      for (let i = 1; i <= n; i++) for (let j = i; j <= n; j++) {
        const v = M[i][j], k = i + "," + j;
        const filled = v !== null;
        nodes.push({ id: `m${i}_${j}`, label: opt.mlabel && opt.mlabel[k] ? opt.mlabel[k] : filled ? String(v) : "", shape: "box", x: mx(j), y: my(i), w: CW, h: CH,
          state: st[k] || (!filled ? "ghost" : i === j ? "muted" : "default") });
      }
      // s 表
      if (n >= 2) {
        labels.push({ id: "st", x: SX0 - 30, y: Y0 - 50, text: "s[i][j] 最佳切點", cls: "title", anchor: "start" });
        for (let j = 2; j <= n; j++) labels.push({ id: "sj" + j, x: sx(j), y: Y0 - 26, text: String(j) });
        for (let i = 1; i < n; i++) labels.push({ id: "si" + i, x: SX0 - 34, y: my(i), text: String(i) });
        for (let i = 1; i < n; i++) for (let j = i + 1; j <= n; j++) {
          const k = i + "," + j, filled = S[i][j] !== null;
          nodes.push({ id: `s${i}_${j}`, label: filled ? String(S[i][j]) : "", shape: "box", x: sx(j), y: my(i), w: SW, h: CH,
            state: sst[k] || (!filled ? "ghost" : "default") });
        }
      }
      (opt.extraNodes || []).forEach((x) => nodes.push(x));
      (opt.extraEdges || []).forEach((x) => edges.push(x));
      (opt.extraLabels || []).forEach((x) => labels.push(x));
      return { nodes, edges, labels, caption, line };
    }

    function emptyTables() {
      M = Array.from({ length: n + 1 }, () => Array(n + 1).fill(null));
      S = Array.from({ length: n + 1 }, () => Array(n + 1).fill(null));
    }

    // ---------------- bottom-up ----------------
    function runBottomUp() {
      const ln = lnOf(CODE_BU);
      player.setCode(CODE_BU);
      const L = {
        init: ln("m[i][i] = 0;"),
        cell: [ln("int j = i + l - 1;"), ln("for (int k = i; k < j; k++)"), ln("long q = m[i][k]"), ln("s[i][j] = k;")],
        ret: ln("return m[1][n];"),
        leaf: [ln("if (i == j) {"), ln('printf("A%d", i);')],
        open: [ln('printf("(");'), ln("printOptimalParens(i, s[i][j]);")],
        right: ln("printOptimalParens(s[i][j] + 1, j);"),
        close: ln('printf(")");'),
      };
      emptyTables();
      const r = new Recorder();
      for (let i = 1; i <= n; i++) M[i][i] = 0;
      const dims = [];
      for (let i = 1; i <= n; i++) dims.push(`A${i} ${p[i - 1]}×${p[i]}`);
      r.push(baseFrame(`${dims.join("、")}。對角線 m[i][i] = 0：只有一個矩陣不用乘。接下來依<b>鏈長 l = ${n === 2 ? "2" : n === 3 ? "2, 3" : "2, 3, …, " + n}</b> 一條一條對角線往右上填，因為 m[i][j] 只會用到比它短的鏈。`, L.init,
        { extraLabels: [{ id: "bh", x: 40, y: YB, text: `共 ${n} 個矩陣，n(n−1)/2 = ${n * (n - 1) / 2} 格要算`, cls: "strong", anchor: "start" }] }));
      for (let l = 2; l <= n; l++) {
        for (let i = 1; i <= n - l + 1; i++) {
          const j = i + l - 1;
          const cands = [];
          let best = Infinity, bk = -1;
          for (let k = i; k < j; k++) {
            const a = M[i][k], b = M[k + 1][j], x = p[i - 1] * p[k] * p[j];
            const q = a + b + x;
            cands.push({ k, a, b, x, q });
            if (q < best) { best = q; bk = k; }
          }
          M[i][j] = best; S[i][j] = bk;
          const st = { [i + "," + j]: "active", [i + "," + bk]: "compare", [(bk + 1) + "," + j]: "compare" };
          const sst = { [i + "," + j]: "active" };
          const pst = { [i - 1]: "compare", [bk]: "compare", [j]: "compare" };
          const extraNodes = cands.map((c, t) => ({
            id: "cand" + t, shape: "box", x: W / 2, y: YB + 34 + t * 32, w: 700, h: 26,
            label: `k=${c.k}: m[${i}][${c.k}] + m[${c.k + 1}][${j}] + p${i - 1}p${c.k}p${j} = ${c.a} + ${c.b} + ${p[i - 1]}·${p[c.k]}·${p[j]} = ${c.q}`,
            state: c.k === bk ? "found" : "default",
          }));
          const ties = cands.filter((c) => c.q === best).length;
          const tieNote = ties > 1 ? `有 ${ties} 個 k 平手，程式用 <code>&lt;</code>，保留最先出現的 k = ${bk}。` : "";
          const others = cands.length > 1 ? `其他切點分別是 ${cands.filter((c) => c.k !== bk).map((c) => c.q).join("、")}。` : "只有一個切點可以選。";
          r.push(baseFrame(`鏈長 l = ${l}：算 m[${i}][${j}]（A${i}…A${j}），試 k = ${i}..${j - 1}。最小的是 <b>k = ${bk}</b>：左半 ${seg(i, bk)} 是 ${p[i - 1]}×${p[bk]}、右半 ${seg(bk + 1, j)} 是 ${p[bk]}×${p[j]}，最後一次相乘 ${p[i - 1]}·${p[bk]}·${p[j]} = ${p[i - 1] * p[bk] * p[j]}，加上兩半的 ${M[i][bk]} + ${M[bk + 1][j]}，得 m[${i}][${j}] = <b>${best}</b>，s[${i}][${j}] = ${bk}。${others}${tieNote}`,
            L.cell, { st, sst, pst, extraNodes, extraLabels: [{ id: "bh", x: 40, y: YB, text: `m[${i}][${j}] = min{ ${cands.map((c) => c.q).join(", ")} } = ${best}`, cls: "strong", anchor: "start" }] }));
        }
      }
      r.push(baseFrame(`表填完：右上角 m[1][${n}] = <b>${M[1][n]}</b> 就是最少的純量乘法次數。m 只說「多少次」，要知道怎麼加括號，接下來從 s[1][${n}] = ${S[1][n]} 開始遞迴。`, L.ret,
        { st: { ["1," + n]: "found" }, sst: { ["1," + n]: "active" }, extraLabels: [{ id: "bh", x: 40, y: YB, text: `最少 ${M[1][n]} 次`, cls: "strong", anchor: "start" }] }));

      // ---------- 依 s 表重建：括號樹 ----------
      const pos = {};
      let maxD = 0;
      (function place(i, j, d) {
        maxD = Math.max(maxD, d);
        if (i < j) { place(i, S[i][j], d + 1); place(S[i][j] + 1, j, d + 1); }
      })(1, n, 0);
      const LG = Math.min(118, (W - 100) / n);
      const leafX = (i) => W / 2 + (i - (n + 1) / 2) * LG;
      const gap = maxD >= 4 ? 46 : 54;
      const TY = YB + 64;
      (function place(i, j, d) {
        pos[i + "," + j] = { x: (leafX(i) + leafX(j)) / 2, y: TY + d * gap };
        if (i < j) { place(i, S[i][j], d + 1); place(S[i][j] + 1, j, d + 1); }
      })(1, n, 0);

      const tNodes = [], tEdges = [], tLabels = [];
      const visitedS = {};
      let out = "";
      const fr = (cap, line, cur, opt = {}) => {
        const st = Object.assign({ ["1," + n]: "found" }, opt.st || {});
        const sst = Object.assign({}, visitedS, opt.sst || {});
        const nodes = tNodes.map((x) => Object.assign({}, x, { state: x.id === "t" + cur ? "new" : x.state }));
        r.push(baseFrame(cap, line, {
          st, sst, extraNodes: nodes, extraEdges: tEdges.slice(),
          extraLabels: [{ id: "bh", x: 40, y: YB, text: "輸出：" + (out || "（空）"), cls: "strong", anchor: "start" }].concat(tLabels, opt.labels || []),
        }));
      };
      (function rec(i, j, parent) {
        const key = i + "," + j, P = pos[key];
        if (i === j) {
          tNodes.push({ id: "t" + key, label: "A" + i, sub: `${p[i - 1]}×${p[i]}`, shape: "box", x: P.x, y: P.y, w: 46, h: 28, state: "visited" });
          if (parent) tEdges.push({ from: "t" + parent, to: "t" + key, state: "visited" });
          out += "A" + i;
          fr(`printOptimalParens(${i}, ${i})：只有一個矩陣，直接印 <b>A${i}</b>（${p[i - 1]}×${p[i]}），返回上一層。`, L.leaf, key);
          return;
        }
        const k = S[i][j];
        tNodes.push({ id: "t" + key, label: `${i}..${j}`, shape: "box", x: P.x, y: P.y, w: 56, h: 28, state: "visited" });
        tLabels.push({ id: "tc" + key, x: P.x + 32, y: P.y, text: String(M[i][j]), anchor: "start" });
        if (parent) tEdges.push({ from: "t" + parent, to: "t" + key, state: "visited" });
        visitedS[key] = "visited";
        out += "(";
        fr(`printOptimalParens(${i}, ${j})：查 s[${i}][${j}] = <b>${k}</b>，最外層切成 ${seg(i, k)} 和 ${seg(k + 1, j)}。先印「(」，再遞迴印左半。節點旁的數字是這段子鏈的最少成本 m[${i}][${j}] = ${M[i][j]}。`,
          L.open, key, { sst: { [key]: "active" } });
        rec(i, k, key);
        rec(k + 1, j, key);
        out += ")";
        fr(`A${i}..A${j} 的左右兩半都印完，補上「)」。這一段的最佳括號是 ${parens(S, i, j)}，成本 ${M[i][j]} = ${M[i][k]} + ${M[k + 1][j]} + ${p[i - 1]}·${p[k]}·${p[j]}。`,
          [L.right, L.close], key);
      })(1, n, null);
      const lr = leftToRight(p), best = M[1][n];
      const cmp = lr === best ? "這組資料「由左到右依序乘」剛好也是最佳。" : `由左到右依序乘 ${esc(l2rString(n))} 要 ${lr} 次，是最佳的 ${(lr / best).toFixed(2)} 倍。`;
      fr(`完成：最佳括號 <b>${parens(S, 1, n)}</b>，共 ${best} 次純量乘法。${cmp}試試切換成 top-down memo，看遞迴版本怎麼算出同一張表。`, null, null,
        { labels: [{ id: "cmp", x: 40, y: YB + 24, text: `由左到右：${lr} 次` + (lr === best ? "（也是最佳）" : `（${(lr / best).toFixed(2)} 倍）`), cls: lr === best ? "ok" : "warn", anchor: "start" }] });
      return r.frames;
    }

    // ---------------- top-down memo ----------------
    function runMemo() {
      const ln = lnOf(CODE_MEMO), le = lnEq(CODE_MEMO);
      player.setCode(CODE_MEMO);
      const L = {
        init: [ln("m[i][j] = INF;"), ln("return lookupChain(p, 1, n);")],
        hit: ln("if (m[i][j] != INF) return m[i][j];"),
        base: ln("if (i == j) m[i][j] = 0;"),
        enter: [ln("calls++;"), ln("for (int k = i; k < j; k++) {"), ln("long q = lookupChain(p, i, k)")],
        done: [ln("s[i][j] = k;"), le("return m[i][j];")],
      };
      emptyTables();
      const r = new Recorder();
      const stack = [];
      let calls = 0, hits = 0, comps = 0;
      const memoNodes = (cur) => {
        const ns = stack.map(([a, b], t) => ({ id: `stk${t}`, label: `(${a},${b})`, shape: "box", x: 70 + t * 84, y: YB + 40, w: 70, h: 28, state: t === stack.length - 1 ? (cur || "compare") : "active" }));
        return ns;
      };
      const fr = (cap, line, opt = {}) => {
        const st = Object.assign({}, opt.st || {});
        stack.forEach(([a, b], t) => { if (t < stack.length - 1) st[a + "," + b] = "active"; });
        r.push(baseFrame(cap, line, {
          st, sst: opt.sst, pst: opt.pst, mlabel: opt.mlabel,
          extraNodes: memoNodes(opt.cur),
          extraLabels: [
            { id: "bh", x: 40, y: YB, text: "呼叫堆疊（左邊是最外層，藍色是目前這一層）", cls: "title", anchor: "start" },
            { id: "cnt", x: 40, y: YB + 86, text: `呼叫 ${calls} 次：真的計算 ${comps}、命中快取 ${hits}`, cls: "strong", anchor: "start" },
          ],
        }));
      };
      r.push(baseFrame(`top-down memo：先把 m 表全部設成 INF（空白格）代表「還沒算」，再呼叫 lookupChain(1, ${n})。每次進入先查表，算過就直接回傳。`, L.init,
        { extraLabels: [{ id: "bh", x: 40, y: YB, text: "呼叫堆疊（左邊是最外層，藍色是目前這一層）", cls: "title", anchor: "start" }] }));
      function look(i, j) {
        calls++;
        stack.push([i, j]);
        const key = i + "," + j;
        if (M[i][j] !== null) {
          hits++;
          fr(`lookupChain(${i}, ${j})：m[${i}][${j}] = ${M[i][j]} 已經算過，<b>命中快取</b>，直接回傳，不再往下遞迴。`, L.hit, { st: { [key]: "visited" }, cur: "visited" });
          stack.pop();
          return M[i][j];
        }
        if (i === j) {
          M[i][j] = 0; comps++;
          fr(`lookupChain(${i}, ${i})：第一次遇到，只有 A${i} 一個矩陣，m[${i}][${i}] = 0，存起來。`, L.base, { st: { [key]: "compare" } });
          stack.pop();
          return 0;
        }
        fr(`lookupChain(${i}, ${j})：m[${i}][${j}] 還沒算，要試 k = ${i}..${j - 1}，每個 k 先遞迴算左半 (${i}, k)、再算右半 (k+1, ${j})。`, L.enter, { st: { [key]: "compare" }, mlabel: { [key]: "…" } });
        let best = Infinity, bk = -1;
        const cands = [];
        for (let k = i; k < j; k++) {
          const q = look(i, k) + look(k + 1, j) + p[i - 1] * p[k] * p[j];
          cands.push(`k=${k}: ${q}`);
          if (q < best) { best = q; bk = k; }
        }
        M[i][j] = best; S[i][j] = bk; comps++;
        fr(`回到 lookupChain(${i}, ${j})：候選 ${cands.join("、")}，最小 m[${i}][${j}] = <b>${best}</b>（s = ${bk}），存進表裡，之後再被呼叫就會命中。`, L.done,
          { st: { [key]: "found", [i + "," + bk]: "compare", [(bk + 1) + "," + j]: "compare" }, sst: { [key]: "found" }, pst: { [i - 1]: "compare", [bk]: "compare", [j]: "compare" } });
        stack.pop();
        return best;
      }
      look(1, n);
      const brute = Math.pow(3, n - 1);
      fr(`完成：m[1][${n}] = <b>${M[1][n]}</b>，最佳括號 ${parens(S, 1, n)}。memo 共呼叫 ${calls} 次 = 1 + (n³ − n)/3：每個子問題只真的算 1 次（${comps} 個 = n(n+1)/2），其餘 ${hits} 次都是查表。不存表的暴力遞迴要 3<sup>n−1</sup> = ${brute} 次呼叫。`, null,
        { st: { ["1," + n]: "found" } });
      return r.frames;
    }

    function run() {
      // 依 n 與做法決定畫面高度
      YB = Y0 + (n - 1) * GY + 16 + 44;
      let h;
      if (memoMode) h = YB + 110;
      else {
        let D = 0;
        // 先算一次 s 表求樹高
        const m2 = [], s2 = [];
        for (let i = 0; i <= n; i++) { m2.push(Array(n + 1).fill(0)); s2.push(Array(n + 1).fill(0)); }
        for (let l = 2; l <= n; l++) for (let i = 1; i <= n - l + 1; i++) {
          const j = i + l - 1; m2[i][j] = Infinity;
          for (let k = i; k < j; k++) { const q = m2[i][k] + m2[k + 1][j] + p[i - 1] * p[k] * p[j]; if (q < m2[i][j]) { m2[i][j] = q; s2[i][j] = k; } }
        }
        (function dep(i, j, d) { D = Math.max(D, d); if (i < j) { dep(i, s2[i][j], d + 1); dep(s2[i][j] + 1, j, d + 1); } })(1, n, 0);
        const gap = D >= 4 ? 46 : 54;
        h = Math.max(YB + 34 + (n - 2) * 32 + 30, YB + 64 + D * gap + 40);
      }
      player.resize(W, h);
      return memoMode ? runMemo() : runBottomUp();
    }

    const PRESETS = {
      "主例子": "10 15 12 3 6",
      "差 10 倍": "4 40 5 50",
      "6 個矩陣": "30 35 15 5 10 20 25",
      "向量在最後": "3 50 5 12 6 10 1",
    };
    const inP = ui.input(player, { placeholder: "p0 p1 … pn", value: PRESETS["主例子"], width: 190 });
    const bad = (msg) => {
      inP.classList.add("is-error"); setTimeout(() => inP.classList.remove("is-error"), 700);
      p = []; n = 0; M = []; S = [];
      player.resize(W, 120);
      player.load([{ nodes: [], edges: [], labels: [{ id: "err", x: W / 2, y: 60, text: "請修正輸入後再按「填表」", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const raw = inP.value.trim();
      if (!raw) return bad("請輸入維度序列 p0 p1 … pn（用空白或逗號分隔），例如 10 15 12 3 6。");
      const parts = raw.split(/[\s,，、]+/).filter(Boolean);
      if (parts.some((t) => !/^\d+$/.test(t))) return bad("維度只能是正整數，用空白或逗號分隔。");
      const v = parts.map(Number);
      if (v.length < 3) return bad("至少要 3 個數字（2 個矩陣）：A_i 是 p(i−1) × p(i)，n 個矩陣要 n + 1 個維度。");
      if (v.length > 7) return bad("最多 7 個數字（6 個矩陣），畫面放不下更大的表。");
      if (v.some((x) => x < 1 || x > 99)) return bad("每個維度請在 1～99 之間。");
      if (memoMode && v.length > 6) return bad("top-down memo 模式最多 5 個矩陣（6 個矩陣要 71 次呼叫，步驟太多）。請減少矩陣，或切回 bottom-up。");
      p = v; n = v.length - 1;
      inP.value = v.join(" ");
      player.load(run());
    };
    ui.button(player, "填表", go);
    const modeBtn = ui.button(player, "做法：bottom-up", () => {
      memoMode = !memoMode;
      modeBtn.textContent = memoMode ? "做法：top-down memo" : "做法：bottom-up";
      go();
    }, "ghost");
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inP.value = PRESETS[k]; go(); }, "ghost"));
    inP.addEventListener("keydown", (e) => e.key === "Enter" && go());

    p = [10, 15, 12, 3, 6]; n = 4;
    const demo = run();
    demo[0].caption = iconHTML("play") + " 按播放看示範：4 個矩陣 10×15、15×12、12×3、3×6，依對角線填 m 表與 s 表，每格列出所有切點 k 的成本；最後依 s 表畫出括號樹，並和「由左到右依序乘」比較。可以輸入自己的維度序列，或切換成 top-down memo。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h, sub) => ({ id, label, shape: "box", x, y, w, h: h || 32, state: st || "default", sub });

  // 圖 1：三個矩陣兩種括號，成本差 10 倍
  figure("matrix-chain-two-ways", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push(box("a1", "A1 4×40", 190, 36, 110, "default"), box("a2", "A2 40×5", 330, 36, 110, "default"), box("a3", "A3 5×50", 470, 36, 110, "default"));
    // (a)
    labels.push({ id: "la", x: 20, y: 112, text: "(a) (A1A2)A3", cls: "strong", anchor: "start" });
    nodes.push(box("b1", "A1A2：4×5", 300, 112, 140, "found", 32, "4·40·5 = 800"), box("b2", "(A1A2)A3：4×50", 510, 112, 170, "found", 32, "4·5·50 = 1000"));
    edges.push({ from: "b1", to: "b2", directed: true, state: "found" });
    labels.push({ id: "ta", x: 650, y: 112, text: "共 1800", cls: "ok", anchor: "start" });
    // (b)
    labels.push({ id: "lb", x: 20, y: 192, text: "(b) A1(A2A3)", cls: "strong", anchor: "start" });
    nodes.push(box("c1", "A2A3：40×50", 300, 192, 140, "removed", 32, "40·5·50 = 10000"), box("c2", "A1(A2A3)：4×50", 510, 192, 170, "removed", 32, "4·40·50 = 8000"));
    edges.push({ from: "c1", to: "c2", directed: true, state: "removed" });
    labels.push({ id: "tb", x: 650, y: 192, text: "共 18000", cls: "warn", anchor: "start" });
    labels.push({ id: "n", x: 360, y: 248, text: "結果都是 4×50；(b) 先做出一個 40×50 的大矩陣，多花了 10 倍", anchor: "middle" });
    return { width: 720, height: 266, nodes, edges, labels };
  });

  // 圖 2：在 A_k 和 A_k+1 之間切開
  figure("matrix-chain-split", () => {
    const nodes = [], edges = [], labels = [];
    const names = ["A_i", "…", "A_k", "A_k+1", "…", "A_j"];
    names.forEach((t, x) => nodes.push(box("c" + x, t, 130 + x * 92 + (x >= 3 ? 24 : 0), 40, 76, x < 3 ? "compare" : "active", 32)));
    labels.push({ id: "cut", x: 130 + 2 * 92 + 50, y: 40, text: "|", cls: "warn" });
    nodes.push(box("L", "A_i..A_k：p[i−1] × p[k]", 222, 122, 230, "compare", 34, "成本 m[i][k]"));
    nodes.push(box("R", "A_k+1..A_j：p[k] × p[j]", 520, 122, 230, "active", 34, "成本 m[k+1][j]"));
    nodes.push(box("T", "A_i..A_j：p[i−1] × p[j]", 371, 210, 250, "found", 34));
    edges.push({ from: "c1", to: "L", state: "compare" }, { from: "c4", to: "R", state: "active" },
      { from: "L", to: "T", directed: true, state: "found" }, { from: "R", to: "T", directed: true, state: "found" });
    labels.push({ id: "last", x: 371, y: 252, text: "最後一次相乘：p[i−1]·p[k]·p[j]", cls: "ok" });
    return { width: 720, height: 272, nodes, edges, labels };
  });

  // 圖 3：填表順序與依賴關係（n = 5，看 m[2][5]）
  figure("matrix-chain-order", () => {
    const nodes = [], edges = [], labels = [];
    const n = 5, X0 = 110, Y0 = 70, G = 70, GYY = 42;
    for (let j = 1; j <= n; j++) labels.push({ id: "j" + j, x: X0 + (j - 1) * G, y: Y0 - 30, text: "j=" + j });
    for (let i = 1; i <= n; i++) labels.push({ id: "i" + i, x: X0 - 60, y: Y0 + (i - 1) * GYY, text: "i=" + i });
    for (let i = 1; i <= n; i++) for (let j = i; j <= n; j++) {
      let st = i === j ? "muted" : "default";
      if (i === 2 && j === 5) st = "active";
      else if ((i === 2 && j < 5) || (j === 5 && i > 2)) st = "compare";
      nodes.push(box(`m${i}_${j}`, "l=" + (j - i + 1), X0 + (j - 1) * G, Y0 + (i - 1) * GYY, 60, st, 32));
    }
    labels.push({ id: "t1", x: 450, y: 80, text: "m[2][5]（橘）用到：", cls: "strong", anchor: "start" },
      { id: "t2", x: 450, y: 106, text: "同一列左邊 m[2][2..4]", anchor: "start" },
      { id: "t3", x: 450, y: 128, text: "同一行下面 m[3..5][5]（藍）", anchor: "start" },
      { id: "t4", x: 450, y: 160, text: "它們的鏈長 l 都比較小", anchor: "start" },
      { id: "t5", x: 450, y: 196, text: "所以依 l = 1, 2, …, n", cls: "ok", anchor: "start" },
      { id: "t6", x: 450, y: 218, text: "一條條對角線往右上填", cls: "ok", anchor: "start" });
    return { width: 720, height: 270, nodes, edges, labels };
  });

  // 圖 4：主例子的括號樹（依 s 表）
  figure("matrix-chain-tree", () => {
    const nodes = [], edges = [], labels = [];
    const P = [10, 15, 12, 3, 6];
    const lx = (i) => 140 + (i - 1) * 130;
    const T = [["1,4", "1..4", (lx(1) + lx(4)) / 2, 40, "s[1][4] = 3，m = 1170"], ["1,3", "1..3", (lx(1) + lx(3)) / 2, 110, "s[1][3] = 1，m = 990"], ["2,3", "2..3", (lx(2) + lx(3)) / 2, 180, "s[2][3] = 2，m = 540"]];
    T.forEach(([id, l, x, y, note]) => {
      nodes.push(box("t" + id, l, x, y, 60, "visited", 30));
      labels.push({ id: "n" + id, x: x + 38, y, text: note, anchor: "start" });
    });
    const leaves = [[1, 180], [2, 250], [3, 250], [4, 110]];
    leaves.forEach(([i, y]) => nodes.push(box("tl" + i, "A" + i, lx(i), y, 48, "found", 30, `${P[i - 1]}×${P[i]}`)));
    [["t1,4", "t1,3"], ["t1,4", "tl4"], ["t1,3", "tl1"], ["t1,3", "t2,3"], ["t2,3", "tl2"], ["t2,3", "tl3"]].forEach(([a, b]) => edges.push({ from: a, to: b, state: "visited" }));
    labels.push({ id: "out", x: 600, y: 250, text: "((A1(A2A3))A4)", cls: "strong" });
    return { width: 720, height: 290, nodes, edges, labels };
  });
})();
