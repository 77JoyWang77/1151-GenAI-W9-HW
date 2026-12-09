/* =====================================================================
   0/1 Knapsack（0/1 背包問題）主題的視覺化
   - knapsack-dp : 逐格填 K[i][w]、回溯找出選了哪些物品；
                   可切換一維陣列（w 由大到小／由小到大會錯）與分數背包貪婪
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/knapsack.c 原封不動取出（.work/extract.py 產生）
  const CODE = {
    "knapsack": [
      "int knapsack(int n, const int wt[], const int val[], int W) {",
      "  for (int w = 0; w <= W; w++) K[0][w] = 0;    /* 沒有物品可拿，價值 0 */",
      "  for (int i = 1; i <= n; i++)",
      "    for (int w = 0; w <= W; w++) {",
      "      K[i][w] = K[i - 1][w];                   /* 不拿第 i 個：正上方 */",
      "      if (wt[i] <= w && K[i - 1][w - wt[i]] + val[i] > K[i][w])",
      "        K[i][w] = K[i - 1][w - wt[i]] + val[i]; /* 拿第 i 個：上一列往左 wt[i] 格 + val[i] */",
      "    }",
      "  return K[n][W];",
      "}"
    ],
    "traceback": [
      "void traceback(int n, const int wt[], int W, int take[]) {",
      "  int w = W;",
      "  for (int i = n; i >= 1; i--) {",
      "    if (K[i][w] != K[i - 1][w]) {              /* 和正上方不同：一定拿了第 i 個 */",
      "      take[i] = 1;",
      "      w -= wt[i];",
      "    } else {",
      "      take[i] = 0;                             /* 一樣：不拿也能達到，就當作沒拿 */",
      "    }",
      "  }",
      "}"
    ],
    "knapsack1D": [
      "int knapsack1D(int n, const int wt[], const int val[], int W) {",
      "  int dp[MAXW + 1] = {0};",
      "  for (int i = 1; i <= n; i++)",
      "    for (int w = W; w >= wt[i]; w--)           /* 由大到小：dp[w - wt[i]] 還是上一輪的值 */",
      "      if (dp[w - wt[i]] + val[i] > dp[w])",
      "        dp[w] = dp[w - wt[i]] + val[i];",
      "  return dp[W];",
      "}"
    ],
    "knapsackUnbounded": [
      "int knapsackUnbounded(int n, const int wt[], const int val[], int W) {",
      "  int dp[MAXW + 1] = {0};",
      "  for (int i = 1; i <= n; i++)",
      "    for (int w = wt[i]; w <= W; w++)           /* 由小到大：dp[w - wt[i]] 可能已經拿過第 i 個 */",
      "      if (dp[w - wt[i]] + val[i] > dp[w])",
      "        dp[w] = dp[w - wt[i]] + val[i];",
      "  return dp[W];",
      "}"
    ],
    "fractionalKnapsack": [
      "double fractionalKnapsack(int n, const int wt[], const int val[], int W) {",
      "  int idx[MAXN + 1];",
      "  for (int i = 1; i <= n; i++) idx[i] = i;",
      "  for (int i = 2; i <= n; i++) {               /* 插入排序；交叉相乘比較 val/wt，避免浮點誤差 */",
      "    int x = idx[i], j = i - 1;",
      "    while (j >= 1 && val[idx[j]] * wt[x] < val[x] * wt[idx[j]]) {",
      "      idx[j + 1] = idx[j];",
      "      j--;",
      "    }",
      "    idx[j + 1] = x;",
      "  }",
      "  double total = 0;",
      "  int room = W;                                /* 背包剩下的容量 */",
      "  for (int k = 1; k <= n && room > 0; k++) {",
      "    int i = idx[k];",
      "    if (wt[i] <= room) {                       /* 整個放得下：整個拿 */",
      "      total += val[i];",
      "      room -= wt[i];",
      "    } else {                                   /* 放不下：切下 room / wt[i] 那一部分 */",
      "      total += (double)val[i] * room / wt[i];",
      "      room = 0;",
      "    }",
      "  }",
      "  return total;",
      "}"
    ]
  };

  const ln = (code, s, after = 0) => code.findIndex((l, k) => k >= after && l.includes(s)) + 1;
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const fmt = (x) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100));
  const frac = (p, q) => { const g = gcd(p, q); return q / g === 1 ? String(p / g) : `${p / g}/${q / g}`; };

  // 正確的 0/1 最佳值（二維表），給一維、分數模式做對照
  function solve01(wt, val, W) {
    const n = wt.length - 1, K = [Array(W + 1).fill(0)];
    for (let i = 1; i <= n; i++) {
      K.push([]);
      for (let w = 0; w <= W; w++) {
        K[i][w] = K[i - 1][w];
        if (wt[i] <= w && K[i - 1][w - wt[i]] + val[i] > K[i][w]) K[i][w] = K[i - 1][w - wt[i]] + val[i];
      }
    }
    return K;
  }
  // 依單位價值由大到小排序（穩定，交叉相乘比較）
  function byRatio(wt, val) {
    const idx = [];
    for (let i = 1; i < wt.length; i++) idx.push(i);
    return idx.sort((a, b) => val[b] * wt[a] - val[a] * wt[b] || a - b);
  }

  register("knapsack-dp", function (root) {
    const player = new Player(root, {
      title: "0/1 Knapsack 0/1 背包填表",
      width: 720, height: 340, wide: true, code: [""],
      legend: [["active", "正在填的格子"], ["compare", "依賴的格子"], ["found", "採用的來源／選到"], ["visited", "這一輪已更新／回溯路徑"], ["new", "回溯：拿了這個物品"], ["removed", "讀到已更新的值（錯）"]],
    });

    const MODES = ["2d", "desc", "asc", "frac"];
    const MODE_NAME = { "2d": "做法：二維表 K[i][w]", desc: "做法：一維，w 由大到小", asc: "做法：一維，w 由小到大（錯）", frac: "做法：分數背包貪婪" };
    let mode = "2d";
    let wt = [0], val = [0], n = 0, W = 0;

    // ---------------------------------------------------------------
    // 二維表
    // ---------------------------------------------------------------
    const C2 = CODE.knapsack.concat([""], CODE.traceback);
    const L2 = {
      init: ln(C2, "K[0][w] = 0"),
      loop: [ln(C2, "for (int i = 1; i <= n; i++)"), ln(C2, "for (int w = 0; w <= W; w++)")],
      skip: ln(C2, "K[i][w] = K[i - 1][w];"),
      cond: ln(C2, "if (wt[i] <= w && K[i - 1][w - wt[i]]"),
      take: ln(C2, "K[i][w] = K[i - 1][w - wt[i]] + val[i];"),
      ret: ln(C2, "return K[n][W];"),
      tFor: ln(C2, "for (int i = n; i >= 1; i--)"),
      tIf: ln(C2, "if (K[i][w] != K[i - 1][w])"),
      tTake: [ln(C2, "take[i] = 1;"), ln(C2, "w -= wt[i];")],
      tNo: ln(C2, "take[i] = 0;"),
    };
    const CW = 40, CH = 30, GX = 46, GY = 38, X0 = 150, Y0 = 72;
    const cx = (w) => X0 + w * GX, cy = (i) => Y0 + i * GY;
    let K = [];

    function frame2d(caption, line, opt = {}) {
      const st = opt.st || {}, nodes = [], labels = [], edges = opt.edges || [];
      labels.push({ id: "hw", x: X0 - 34, y: Y0 - 34, text: "i (w, v) ＼ w", cls: "title", anchor: "end" });
      for (let w = 0; w <= W; w++) labels.push({ id: "cw" + w, x: cx(w), y: Y0 - 34, text: String(w), cls: opt.hw === w ? "warn" : "strong" });
      for (let i = 0; i <= n; i++) {
        const t = i === 0 ? "0（無物品）" : `${i} (${wt[i]}, ${val[i]})`;
        labels.push({ id: "ri" + i, x: X0 - 34, y: cy(i), text: t, cls: "strong", anchor: "end" });
        if (opt.rowCls && opt.rowCls[i]) labels.push({ id: "tk" + i, x: cx(W) + 30, y: cy(i), text: "拿", cls: "ok", anchor: "start" });
        for (let w = 0; w <= W; w++) {
          const v = K[i] ? K[i][w] : undefined, filled = v !== undefined && v !== null;
          nodes.push({ id: `k${i}_${w}`, label: filled ? String(v) : "", shape: "box", x: cx(w), y: cy(i), w: CW, h: CH,
            state: st[i + "," + w] || (!filled ? "ghost" : i === 0 ? "muted" : "default") });
        }
      }
      (opt.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 16, y: cy(n) + 44 + k * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels, caption, line };
    }

    function run2d() {
      player.setCode(C2);
      player.resize(Math.max(600, X0 + W * GX + 64), cy(n) + 92);
      K = Array.from({ length: n + 1 }, () => Array(W + 1).fill(null));
      const r = new Recorder();
      for (let w = 0; w <= W; w++) K[0][w] = 0;
      r.push(frame2d(`第 0 列代表「一個物品都還沒考慮」，不管容量多少價值都是 0，先填好。接著<b>一列一列</b>填：K[i][w] 只會用到上一列（第 i − 1 列）的格子。`, L2.init,
        { info: [[`n = ${n} 個物品，容量 W = ${W}`, "strong"]] }));
      const perCell = n * (W + 1) <= 48;
      for (let i = 1; i <= n; i++) {
        const small = Math.min(wt[i] - 1, W), rowSt = {};
        if (small >= 0) {
          const st = {};
          for (let w = 0; w <= small; w++) { K[i][w] = K[i - 1][w]; st[i + "," + w] = "active"; st[(i - 1) + "," + w] = "compare"; }
          if (perCell) r.push(frame2d(`物品 ${i} 重 ${wt[i]}：容量 w = 0${small > 0 ? `～${small}` : ""} 放不下它，只能<b>不拿</b>，直接抄正上方 K[${i - 1}][w]。`, [L2.skip, L2.cond], { st, hi: i }));
        }
        for (let w = wt[i]; w <= W; w++) {
          const skip = K[i - 1][w], take = K[i - 1][w - wt[i]] + val[i], useTake = take > skip;
          K[i][w] = useTake ? take : skip;
          if (useTake) rowSt[i + "," + w] = "found";
          if (!perCell) continue;
          const st = { [(i - 1) + "," + w]: "compare", [(i - 1) + "," + (w - wt[i])]: "compare", [i + "," + w]: "active" };
          const edges = [
            { from: `k${i - 1}_${w}`, to: `k${i}_${w}`, directed: true, state: useTake ? "compare" : "found" },
          ];
          if (wt[i] > 0) edges.push({ from: `k${i - 1}_${w - wt[i]}`, to: `k${i}_${w}`, directed: true, state: useTake ? "found" : "compare" });
          const why = useTake
            ? `拿比較好：${take} &gt; ${skip}`
            : take === skip ? `一樣大（${skip}），程式用 &gt;，平手算不拿` : `不拿比較好：${skip} ≥ ${take}`;
          r.push(frame2d(`K[${i}][${w}]：<b>不拿</b>物品 ${i} → 看正上方 K[${i - 1}][${w}] = ${skip}；<b>拿</b> → 用掉 ${wt[i]}，看上一列往左 ${wt[i]} 格 K[${i - 1}][${w - wt[i]}] = ${K[i - 1][w - wt[i]]}，再加 ${val[i]} 得 ${take}。${why}，填 <b>${K[i][w]}</b>。`,
            useTake ? [L2.cond, L2.take] : [L2.skip, L2.cond], { st, edges, hi: i, hw: w,
              info: [[`不拿：K[${i - 1}][${w}] = ${skip}`, useTake ? "" : "ok"], [`拿：K[${i - 1}][${w - wt[i]}] + ${val[i]} = ${take}`, useTake ? "ok" : ""]] }));
        }
        if (!perCell) {
          const won = Object.keys(rowSt).map((k) => k.split(",")[1]);
          r.push(frame2d(`填第 ${i} 列（物品 ${i}：重 ${wt[i]}、值 ${val[i]}）：w &lt; ${wt[i]} 放不下，抄正上方；其他格比較「正上方」和「上一列往左 ${wt[i]} 格 + ${val[i]}」。${won.length ? `綠色的 w = ${won.join("、")} 是拿了物品 ${i} 比較好的格子。` : "這一列沒有任何一格因為拿它而變大。"}表格比較大，這裡一次填一列。`,
            L2.loop, { st: rowSt, hi: i }));
        }
      }
      r.push(frame2d(`表格填完：右下角 K[${n}][${W}] = <b>${K[n][W]}</b> 就是最大價值。接著從右下角往上回溯，找出拿了哪些物品。`, L2.ret,
        { st: { [n + "," + W]: "active" }, info: [[`最大價值 = ${K[n][W]}`, "strong"]] }));
      // 回溯
      let w = W;
      const path = {}, rowCls = {}, taken = [];
      for (let i = n; i >= 1; i--) {
        const st = Object.assign({}, path, { [i + "," + w]: "active", [(i - 1) + "," + w]: "compare" });
        if (K[i][w] !== K[i - 1][w]) {
          path[i + "," + w] = "new"; rowCls[i] = "ok"; taken.unshift(i);
          r.push(frame2d(`K[${i}][${w}] = ${K[i][w]} ≠ 正上方 K[${i - 1}][${w}] = ${K[i - 1][w]}：不拿物品 ${i} 達不到這個值，所以<b>一定拿了物品 ${i}</b>。容量扣掉 ${wt[i]}，往上一列的 w = ${w - wt[i]} 走。`,
            L2.tTake, { st: Object.assign(st, { [i + "," + w]: "new" }), rowCls, info: [[`拿了：${taken.join("、")}`, "strong"]] }));
          w -= wt[i];
        } else {
          path[i + "," + w] = "visited";
          r.push(frame2d(`K[${i}][${w}] = ${K[i][w]} 和正上方一樣：不拿物品 ${i} 也能達到，當作<b>沒拿</b>，往正上方走。`,
            [L2.tIf, L2.tNo], { st, rowCls, info: [[`拿了：${taken.join("、") || "（還沒有）"}`, "strong"]] }));
        }
      }
      const tw = sum(taken.map((i) => wt[i])), tv = sum(taken.map((i) => val[i]));
      r.push(frame2d(`回溯完成：${taken.length ? `拿物品 <b>${taken.join("、")}</b>` : "<b>什麼都沒拿</b>"}，總重 ${tw} ≤ ${W}，總價值 ${tv}，和 K[${n}][${W}] = ${K[n][W]} 一致。可以按「做法」切換成一維陣列，看為什麼 w 要由大到小。`, L2.tFor,
        { st: path, rowCls, info: [[`選取：${taken.join("、") || "無"}`, "strong"], [`總重 ${tw}，總價值 ${tv}`, "ok"]] }));
      return r.frames;
    }

    // ---------------------------------------------------------------
    // 一維陣列（desc：正確；asc：w 由小到大，同一物品會被拿兩次）
    // ---------------------------------------------------------------
    const C_DESC = CODE.knapsack1D, C_ASC = CODE.knapsackUnbounded;
    const G1 = 54, X1 = 120, YO = 112, YC = 196;
    const x1 = (w) => X1 + w * G1;
    const compStr = (c) => c.map((k, i) => (k ? (k === 1 ? `${i}` : `${i}×${k}`) : "")).filter(Boolean).join("+");

    function frame1d(caption, line, s, opt = {}) {
      const st = opt.st || {}, nodes = [], labels = [];
      labels.push({ id: "t1", x: 16, y: 30, text: opt.title || "", cls: "strong", anchor: "start" });
      for (let w = 0; w <= W; w++) labels.push({ id: "cw" + w, x: x1(w), y: 72, text: "w=" + w, cls: opt.hw === w ? "warn" : "title" });
      labels.push({ id: "ro", x: X1 - 34, y: YO, text: "上一輪", cls: "strong", anchor: "end" });
      labels.push({ id: "rc", x: X1 - 34, y: YC, text: "dp[]", cls: "strong", anchor: "end" });
      for (let w = 0; w <= W; w++) {
        nodes.push({ id: `o${w}`, label: s.old ? String(s.old[w]) : "", shape: "box", x: x1(w), y: YO, w: 46, h: 30, state: st["o" + w] || (s.old ? "muted" : "ghost"), sub: s.old ? compStr(s.oc[w]) : "" });
        nodes.push({ id: `d${w}`, label: String(s.dp[w]), shape: "box", x: x1(w), y: YC, w: 46, h: 30, state: st["d" + w] || "default", sub: compStr(s.dc[w]) });
      }
      (opt.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 16, y: 262 + k * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: opt.edges || [], labels, caption, line };
    }

    function run1d(asc) {
      const code = asc ? C_ASC : C_DESC;
      player.setCode(code);
      player.resize(Math.max(600, X1 + W * G1 + 40), 318);
      const L = {
        init: ln(code, "int dp[MAXW + 1] = {0};"),
        loopW: asc ? ln(code, "for (int w = wt[i]; w <= W; w++)") : ln(code, "for (int w = W; w >= wt[i]; w--)"),
        cond: ln(code, "if (dp[w - wt[i]] + val[i] > dp[w])"),
        set: ln(code, "dp[w] = dp[w - wt[i]] + val[i];"),
        ret: ln(code, "return dp[W];"),
      };
      const zero = () => Array(n + 1).fill(0);
      const s = { dp: Array(W + 1).fill(0), dc: Array.from({ length: W + 1 }, zero), old: null, oc: null };
      const r = new Recorder();
      const dir = asc ? "由小到大" : "由大到小";
      r.push(frame1d(`一維陣列 dp[w] 只留「目前這一列」：處理物品 i 之前，dp 裡是第 i − 1 列的值，更新完變成第 i 列。上面那排「上一輪」只是畫出來對照，程式裡只有一個陣列。這次 w <b>${dir}</b>。格子下方的小字是這個值用了哪些物品。`, L.init, s,
        { title: `一維陣列，w ${dir}`, info: [[`n = ${n}，W = ${W}`, "strong"]] }));
      const total = sum(wt.slice(1).map((x) => Math.max(0, W - x + 1)));
      const perCell = total <= 36;
      let firstDouble = null;
      for (let i = 1; i <= n; i++) {
        s.old = s.dp.slice(); s.oc = s.dc.map((c) => c.slice());
        const title = `第 ${i} 輪：物品 ${i}（w = ${wt[i]}，v = ${val[i]}）`;
        if (wt[i] > W) {
          r.push(frame1d(`物品 ${i} 重 ${wt[i]} &gt; W = ${W}，哪一格都放不下，這一輪 dp 不變。`, L.loopW, s, { title }));
          continue;
        }
        if (perCell) r.push(frame1d(`開始第 ${i} 輪：現在 dp 裡存的是「只考慮前 ${i - 1} 個物品」的答案（和上一輪那排一樣）。w 從 ${asc ? wt[i] : W} ${dir}走到 ${asc ? W : wt[i]}。`, L.loopW, s, { title }));
        const done = {}, updated = new Set();
        const ws = [];
        for (let w = W; w >= wt[i]; w--) ws.push(w);
        if (asc) ws.reverse();
        let doubled = false;
        ws.forEach((w) => {
          const src = w - wt[i], fresh = updated.has(src), prev = s.dp[w];
          const cand = s.dp[src] + val[i], better = cand > s.dp[w];
          const reuse = s.dc[src][i] > 0;
          const st = Object.assign({}, done);
          st["d" + w] = "active"; st["d" + src] = fresh ? "removed" : "compare"; st["o" + src] = "compare";
          let why;
          if (!fresh) why = `dp[${src}] 這一輪還沒被改過，等於上一輪的 ${s.old[src]}，代表「前 ${i - 1} 個物品、容量 ${src}」，正是遞迴式要的 K[i−1][w − w<sub>i</sub>]。`;
          else why = `${iconHTML("alert")} dp[${src}] 在這一輪<b>已經被更新過</b>（上一輪是 ${s.old[src]}，現在是 ${s.dp[src]}）${reuse ? `，裡面已經拿過物品 ${i}，再拿一次就是<b>同一個物品拿兩次</b>` : ""}。`;
          if (better) {
            s.dp[w] = cand; s.dc[w] = s.dc[src].slice(); s.dc[w][i]++;
            if (s.dc[w][i] > 1 && !firstDouble) firstDouble = { i, w, k: s.dc[w][i] };
            if (s.dc[w][i] > 1) doubled = true;
          }
          done["d" + w] = "visited"; updated.add(w);
          if (perCell) {
            st["d" + w] = better ? (fresh && reuse ? "removed" : "found") : "active";
            r.push(frame1d(`w = ${w}：${why} 拿：dp[${src}] + ${val[i]} = ${cand}；不拿：維持 dp[${w}] = ${prev}。${better ? `${cand} 比較大，dp[${w}] = <b>${cand}</b>。` : `沒有比較大，dp[${w}] 維持 ${s.dp[w]}。`}`,
              better ? [L.cond, L.set] : L.cond, s, { title, st, hw: w,
                edges: [{ from: "d" + src, to: "d" + w, directed: true, state: fresh ? "removed" : "found" }],
                info: [[`dp[${w}] = ${s.dp[w]}${compStr(s.dc[w]) ? `（物品 ${compStr(s.dc[w])}）` : ""}`, fresh && reuse && better ? "warn" : "strong"]] }));
          }
        });
        if (!perCell) {
          r.push(frame1d(`第 ${i} 輪做完（w ${dir}）。${doubled ? `${iconHTML("alert")} 有格子用到同一輪已更新的值，物品 ${i} 被拿了不只一次（看格子下方的「${i}×k」）。` : asc ? "這一輪剛好沒有重複拿。" : "由大到小時，讀到的 dp[w − w_i] 一定是上一輪的值，物品 " + i + " 最多拿一次。"}資料比較多，這裡一次做一輪。`,
            L.loopW, s, { title, st: done }));
        }
      }
      s.old = null;
      const right = solve01(wt, val, W)[n][W];
      const got = s.dp[W];
      let msg, cls = "ok";
      if (!asc) msg = `dp[${W}] = <b>${got}</b>，和二維表的 K[${n}][${W}] = ${right} 一樣。空間從 (n+1)(W+1) 格省到 W + 1 格。`;
      else if (got !== right) {
        msg = `${iconHTML("alert")} dp[${W}] = <b>${got}</b>，但正確的 0/1 答案是 ${right}！${firstDouble ? `例如在第 ${firstDouble.i} 輪的 w = ${firstDouble.w}，物品 ${firstDouble.i} 已經被拿了 ${firstDouble.k} 次。` : ""}w 由小到大算的其實是<b>無限背包</b>（每種物品可以拿很多次）。`;
        cls = "warn";
      } else if (firstDouble) msg = `dp[${W}] = ${got}，這組資料剛好和 0/1 答案 ${right} 一樣，但過程中仍然出現同一物品拿兩次（第 ${firstDouble.i} 輪 w = ${firstDouble.w}），只是那幾格沒有影響最後的答案。換成預設例子就會看到錯誤。`;
      else msg = `dp[${W}] = ${got}，和 0/1 答案 ${right} 一樣：這組資料在過程中沒有任何一格因為重複拿同一物品而變大，所以結果一樣。換成預設例子就會看到錯誤。`;
      r.push(frame1d(msg, L.ret, s, { title: `結果：w ${dir}`, st: { ["d" + W]: cls === "warn" ? "removed" : "found" },
        info: [[`dp[${W}] = ${got}${compStr(s.dc[W]) ? `（物品 ${compStr(s.dc[W])}）` : ""}`, cls], [`正確的 0/1 答案 = ${right}`, "strong"]] }));
      return r.frames;
    }

    // ---------------------------------------------------------------
    // 分數背包貪婪
    // ---------------------------------------------------------------
    const CF = CODE.fractionalKnapsack;
    const LF = {
      sort: [ln(CF, "for (int i = 2; i <= n; i++) {"), ln(CF, "while (j >= 1 && val[idx[j]] * wt[x] < val[x] * wt[idx[j]])")],
      loop: ln(CF, "for (int k = 1; k <= n && room > 0; k++) {"),
      whole: [ln(CF, "if (wt[i] <= room) {"), ln(CF, "total += val[i];"), ln(CF, "room -= wt[i];")],
      part: [ln(CF, "total += (double)val[i] * room / wt[i];"), ln(CF, "room = 0;")],
      ret: ln(CF, "return total;"),
    };
    const FX = { name: 60, w: 150, v: 210, r: 290, x: 390, g: 480 }, FY = 76, FG = 38, BX = 110, BG = 44;
    function frameF(caption, line, s, opt = {}) {
      const nodes = [], labels = [];
      [["name", "物品"], ["w", "重量 w"], ["v", "價值 v"], ["r", "v / w"], ["x", "拿多少"], ["g", "得到價值"]]
        .forEach(([k, t]) => labels.push({ id: "h" + k, x: FX[k], y: FY - 34, text: t, cls: "title" }));
      s.order.forEach((i, row) => {
        const y = FY + row * FG, st = (opt.st && opt.st[i]) || s.state[i] || "default";
        nodes.push({ id: "it" + i, label: "物品 " + i, shape: "box", x: FX.name, y, w: 76, h: 30, state: st });
        labels.push({ id: "w" + i, x: FX.w, y, text: String(wt[i]), cls: "strong" });
        labels.push({ id: "v" + i, x: FX.v, y, text: String(val[i]), cls: "strong" });
        labels.push({ id: "r" + i, x: FX.r, y, text: fmt(val[i] / wt[i]), cls: s.sorted ? "strong" : "" });
        labels.push({ id: "x" + i, x: FX.x, y, text: s.take[i] || "", cls: s.take[i] === "0" ? "" : "ok" });
        labels.push({ id: "g" + i, x: FX.g, y, text: s.gain[i] || "", cls: "ok" });
      });
      const by = FY + n * FG + 24;
      labels.push({ id: "bag", x: BX - 34, y: by, text: "背包", cls: "strong", anchor: "end" });
      for (let u = 0; u < W; u++) {
        const it = s.bar[u];
        nodes.push({ id: "b" + u, label: it ? String(it) : "", shape: "box", x: BX + u * BG, y: by, w: 38, h: 30, state: it ? (s.part === it ? "active" : "found") : "ghost" });
      }
      (opt.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 16, y: by + 46 + k * 24, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges: [], labels, caption, line };
    }
    function runFrac() {
      player.setCode(CF);
      player.resize(Math.max(600, BX + W * BG + 20), FY + n * FG + 24 + 46 + 24 + 30);
      const s = { order: wt.slice(1).map((_, k) => k + 1), sorted: false, take: {}, gain: {}, state: {}, bar: Array(W).fill(0), part: 0 };
      const r = new Recorder();
      r.push(frameF(`分數背包：物品可以切開，只拿一部分。先算每個物品的<b>單位價值</b> v / w（每 1 單位重量值多少）。`, null, s, { info: [[`容量 W = ${W}`, "strong"]] }));
      s.order = byRatio(wt, val); s.sorted = true;
      r.push(frameF(`依 v / w <b>由大到小</b>排序：${s.order.map((i) => `物品 ${i}（${fmt(val[i] / wt[i])}）`).join(" → ")}。greedy 的想法：每 1 單位容量都拿目前最值錢的東西。`, LF.sort, s));
      let room = W, total = 0, u = 0;
      for (const i of s.order) {
        if (room === 0) {
          s.take[i] = "0"; s.state[i] = "muted";
          continue;
        }
        if (wt[i] <= room) {
          for (let k = 0; k < wt[i]; k++) s.bar[u++] = i;
          room -= wt[i]; total += val[i]; s.take[i] = "全部"; s.gain[i] = String(val[i]); s.state[i] = "found";
          r.push(frameF(`物品 ${i} 重 ${wt[i]} ≤ 剩餘容量 ${room + wt[i]}：<b>整個拿</b>，價值 +${val[i]}，剩 ${room}。`, LF.whole, s,
            { st: { [i]: "active" }, info: [[`目前總價值 ${fmt(total)}，剩餘容量 ${room}`, "strong"]] }));
        } else {
          const f = frac(room, wt[i]), g = (val[i] * room) / wt[i];
          for (let k = 0; k < room; k++) s.bar[u++] = i;
          s.part = i; total += g; s.take[i] = f; s.gain[i] = fmt(g); s.state[i] = "active";
          r.push(frameF(`物品 ${i} 重 ${wt[i]} &gt; 剩餘容量 ${room}：<b>只拿 ${f}</b>，價值 ${val[i]} × ${f} = ${fmt(g)}。背包剛好裝滿，後面的物品都不拿。`, LF.part, s,
            { info: [[`目前總價值 ${fmt(total)}，剩餘容量 0`, "strong"]] }));
          room = 0;
        }
      }
      s.order.forEach((i) => { if (!s.take[i]) { s.take[i] = "0"; s.state[i] = "muted"; } });
      // 對照：同樣順序但不能切（0/1 貪婪）、0/1 最佳
      let room2 = W, g01 = 0;
      const pick01 = [];
      s.order.forEach((i) => { if (wt[i] <= room2) { room2 -= wt[i]; g01 += val[i]; pick01.push(i); } });
      const best = solve01(wt, val, W)[n][W];
      const bad = g01 < best;
      r.push(frameF(`分數背包最大價值 <b>${fmt(total)}</b>。對照：若物品<b>不能切</b>，照同樣順序「放得下才拿」只得 ${g01}（${pick01.length ? "拿 " + pick01.join("、") : "什麼都放不下"}），而 0/1 最佳是 ${best}${bad ? `，greedy <b>不是最佳</b>：先拿了單位價值高的小東西，剩下的空間浪費掉` : "，這組資料 greedy 剛好最佳，但不保證"}。0/1 的答案一定 ≤ 分數背包的答案。`, LF.ret, s,
        { info: [[`分數背包 = ${fmt(total)}`, "ok"], [`0/1 貪婪 = ${g01}，0/1 最佳（DP）= ${best}`, bad ? "warn" : "strong"]] }));
      return r.frames;
    }

    // ---------------------------------------------------------------
    // 控制列
    // ---------------------------------------------------------------
    function build() {
      if (mode === "2d") return run2d();
      if (mode === "frac") return runFrac();
      return run1d(mode === "asc");
    }
    const inW = ui.input(player, { placeholder: "重量，如 1 3 4 5", value: "1 3 4 5", width: 130 });
    const inV = ui.input(player, { placeholder: "價值，如 3 7 10 12", value: "3 7 10 12", width: 130 });
    const inCap = ui.input(player, { placeholder: "W", value: "7", width: 52 });
    const parse = (s) => s.trim().split(/[\s,，]+/).filter(Boolean).map((x) => (/^\d+$/.test(x) ? Number(x) : NaN));
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const bad = (el, msg) => {
      flash(el);
      player.resize(600, 120);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = (autoplay = true) => {
      const ws = parse(inW.value), vs = parse(inV.value), cap = ui.int(inCap, { min: 1, max: 12 });
      if (!ws.length || ws.length > 6 || ws.some((x) => !(x >= 1 && x <= 12))) return bad(inW, "重量請輸入 1～6 個整數（每個 1～12），用空白或逗號隔開。");
      if (vs.length !== ws.length || vs.some((x) => !(x >= 1 && x <= 99))) return bad(inV, `價值要和重量一樣是 ${ws.length} 個，每個是 1～99 的整數。`);
      if (cap === null) return bad(inCap, "容量 W 請輸入 1～12 的整數（表格太寬會放不下）。");
      wt = [0].concat(ws); val = [0].concat(vs); n = ws.length; W = cap;
      inW.value = ws.join(" "); inV.value = vs.join(" ");
      player.load(build(), { autoplay });
    };
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, MODE_NAME[mode], () => {
      mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
      modeBtn.textContent = MODE_NAME[mode];
      go();
    }, "ghost");
    const PRESETS = {
      "預設例子": ["1 3 4 5", "3 7 10 12", "7"],
      "貪婪反例": ["1 2 3", "6 10 12", "5"],
      "6 個物品": ["2 3 4 5 6 7", "3 4 6 7 9 10", "12"],
    };
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { [inW.value, inV.value, inCap.value] = PRESETS[k]; go(); }, "ghost"));
    [inW, inV, inCap].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    go(false);
    player.frames[0].caption = iconHTML("play") + " 按播放看示範：4 個物品（重量 1, 3, 4, 5；價值 3, 7, 10, 12），容量 7。一格一格填 K[i][w]，藍色是依賴的兩格（正上方＝不拿、上一列往左 w<sub>i</sub> 格＝拿），最後從右下角回溯出拿了物品 2、3。按「做法」可以切換成一維陣列（w 由大到小／由小到大會錯）和分數背包貪婪。";
    player.show(0, true);
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h, sub) => ({ id, label, shape: "box", x, y, w, h: h || 32, state: st || "default", sub });

  // 一排容量格：segs = [[物品, 格數, state]]
  function bar(prefix, x0, y, W, segs, nodes) {
    let u = 0;
    segs.forEach(([it, k, st]) => { for (let t = 0; t < k; t++, u++) nodes.push(box(`${prefix}${u}`, String(it), x0 + u * 42, y, 36, st, 30)); });
    for (; u < W; u++) nodes.push(box(`${prefix}${u}`, "", x0 + u * 42, y, 36, "ghost", 30));
  }

  // 圖 1：物品與兩種拿法
  figure("knapsack-items", () => {
    const nodes = [], labels = [];
    const items = [[1, 3], [3, 7], [4, 10], [5, 12]];
    items.forEach(([w, v], k) => nodes.push(box("it" + k, `物品 ${k + 1}`, 130 + k * 130, 50, 96, "default", 34, `w = ${w}，v = ${v}`)));
    labels.push({ id: "cap", x: 640, y: 50, text: "W = 7", cls: "strong" });
    labels.push({ id: "l1", x: 168, y: 140, text: "拿最貴的 4 + 1", cls: "strong", anchor: "end" });
    bar("a", 206, 140, 7, [[4, 5, "active"], [1, 1, "active"]], nodes);
    labels.push({ id: "r1", x: 500, y: 140, text: "重 6，價值 15", cls: "warn", anchor: "start" });
    labels.push({ id: "l2", x: 168, y: 196, text: "最佳 2 + 3", cls: "strong", anchor: "end" });
    bar("b", 206, 196, 7, [[2, 3, "found"], [3, 4, "found"]], nodes);
    labels.push({ id: "r2", x: 500, y: 196, text: "重 7，價值 17", cls: "ok", anchor: "start" });
    labels.push({ id: "n", x: 340, y: 244, text: "每格代表 1 單位容量，格子裡的數字是占用它的物品", anchor: "middle" });
    return { width: 690, height: 266, nodes, edges: [], labels };
  });

  // 圖 2：K[i][w] 依賴的兩格
  figure("knapsack-recurrence", () => {
    const nodes = [], edges = [], labels = [];
    const X = (w) => 150 + w * 62, Y = (r) => 70 + r * 64;
    for (let w = 0; w <= 7; w++) {
      labels.push({ id: "c" + w, x: X(w), y: 30, text: "w=" + w, cls: "title" });
      nodes.push(box(`u${w}`, "", X(w), Y(0), 52, w === 7 ? "compare" : w === 3 ? "compare" : "muted", 34));
      if (w === 7) nodes.push(box(`d${w}`, "", X(w), Y(1), 52, "active", 34));
    }
    nodes[nodes.findIndex((x) => x.id === "u7")].label = "10";
    nodes[nodes.findIndex((x) => x.id === "u3")].label = "7";
    nodes[nodes.findIndex((x) => x.id === "d7")].label = "17";
    labels.push({ id: "r0", x: 96, y: Y(0), text: "i − 1", cls: "strong", anchor: "end" });
    labels.push({ id: "r1", x: 96, y: Y(1), text: "i", cls: "strong", anchor: "end" });
    edges.push({ from: "u7", to: "d7", directed: true, state: "compare" }, { from: "u3", to: "d7", directed: true, state: "found" });
    labels.push({ id: "a", x: X(7) + 32, y: Y(0) + 32, text: "不拿", cls: "strong", anchor: "start" });
    labels.push({ id: "b", x: X(5), y: Y(0) + 58, text: "拿：+v_i", cls: "ok" });
    labels.push({ id: "e1", x: X(3), y: Y(1) + 52, text: "← 往左 w_i 格（w_i = 4）", cls: "ok" });
    labels.push({ id: "e2", x: 380, y: Y(1) + 82, text: "K[i][7] = max(K[i−1][7], K[i−1][3] + v_i) = max(10, 7 + 10) = 17", cls: "strong" });
    return { width: 690, height: 250, nodes, edges, labels };
  });

  // 圖 3：一維陣列由大到小 vs 由小到大
  figure("knapsack-1d-direction", () => {
    const nodes = [], edges = [], labels = [];
    const X = (w) => 200 + w * 56;
    const rows = [["上一輪", [0, 0, 0, 0, 0, 0], "muted", 60], ["由大到小", [0, 3, 3, 3, 3, 3], "found", 130], ["由小到大", [0, 3, 6, 9, 12, 15], "removed", 214]];
    for (let w = 0; w <= 5; w++) labels.push({ id: "c" + w, x: X(w), y: 24, text: "w=" + w, cls: "title" });
    rows.forEach(([t, a, st, y], r) => {
      labels.push({ id: "t" + r, x: 140, y, text: t, cls: "strong", anchor: "end" });
      a.forEach((v, w) => nodes.push(box(`n${r}_${w}`, String(v), X(w), y, 44, r === 0 ? "muted" : w === 0 ? "default" : st, 32)));
    });
    for (let w = 2; w <= 5; w++) edges.push({ from: `n2_${w - 1}`, to: `n2_${w}`, directed: true, state: "removed" });
    labels.push({ id: "k1", x: X(5) + 34, y: 130, text: "物品 1 最多拿 1 次", cls: "ok", anchor: "start" });
    labels.push({ id: "k2", x: X(5) + 34, y: 214, text: "物品 1 拿了 5 次", cls: "warn", anchor: "start" });
    labels.push({ id: "k3", x: 360, y: 258, text: "只有物品 1（w = 1，v = 3），W = 5", anchor: "middle" });
    return { width: 690, height: 276, nodes, edges, labels };
  });

  // 圖 4：分數背包 vs 0/1 貪婪 vs 0/1 最佳
  figure("knapsack-greedy-compare", () => {
    const nodes = [], labels = [];
    labels.push({ id: "h", x: 340, y: 24, text: "依 v/w 排序：物品 1（3）→ 3（2.5）→ 4（2.4）→ 2（2.33）", cls: "strong" });
    labels.push({ id: "l1", x: 132, y: 76, text: "分數背包", cls: "strong", anchor: "end" });
    bar("a", 170, 76, 7, [[1, 1, "found"], [3, 4, "found"], [4, 2, "active"]], nodes);
    labels.push({ id: "r1", x: 470, y: 76, text: "3 + 10 + 12×2/5 = 17.8", cls: "ok", anchor: "start" });
    labels.push({ id: "l2", x: 132, y: 136, text: "0/1 貪婪", cls: "strong", anchor: "end" });
    bar("b", 170, 136, 7, [[1, 1, "found"], [3, 4, "found"]], nodes);
    labels.push({ id: "r2", x: 470, y: 136, text: "3 + 10 = 13（空 2 格）", cls: "warn", anchor: "start" });
    labels.push({ id: "l3", x: 132, y: 196, text: "0/1 最佳", cls: "strong", anchor: "end" });
    bar("c", 170, 196, 7, [[2, 3, "found"], [3, 4, "found"]], nodes);
    labels.push({ id: "r3", x: 470, y: 196, text: "7 + 10 = 17", cls: "ok", anchor: "start" });
    return { width: 690, height: 226, nodes, edges: [], labels };
  });
})();
