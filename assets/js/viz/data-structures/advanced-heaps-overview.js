/* =====================================================================
   Advanced Heaps Overview（進階堆積總覽）主題的視覺化
   - min-max-heap : min-max heap 的 insert / 依序 insert / delete-min / delete-max，樹和陣列同步
     min 層、max 層用分組色 tone 區分（層的類型，不是狀態，CLAUDE.md 9.4）
   - 靜態圖：min-max heap、deap、SMMH、skew heap meld、binomial tree、Fibonacci heap cascading cut
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* 以下 CODE 由 .work/build.py 從 code/data-structures/advanced-heaps-overview.c 抽出 */
  const CODE = {
    insert: [
      "int isMinLevel(int i) {                /* 第 1、3、5… 層是 min 層 */",
      "  int lv = 1;",
      "  while (i > 1) { i /= 2; lv++; }",
      "  return lv % 2 == 1;",
      "}",
      "",
      "void verifyMin(int i) {                /* 沿 min 層的祖先（i / 4）往上 */",
      "  while (i / 4 >= 1 && h[i] < h[i / 4]) {",
      "    swap(&h[i], &h[i / 4]);",
      "    i /= 4;",
      "  }",
      "}",
      "",
      "void verifyMax(int i) {                /* 沿 max 層的祖先（i / 4）往上 */",
      "  while (i / 4 >= 1 && h[i] > h[i / 4]) {",
      "    swap(&h[i], &h[i / 4]);",
      "    i /= 4;",
      "  }",
      "}",
      "",
      "void mmInsert(int x) {",
      "  if (n == MAX) { printf(\"Heap Full\\n\"); exit(1); }",
      "  h[++n] = x;                          /* 先放在最後一個位置 */",
      "  int i = n, p = n / 2;",
      "  if (p == 0) return;                  /* 第一個元素直接當根 */",
      "  if (isMinLevel(p)) {                 /* 父節點在 min 層 */",
      "    if (h[i] < h[p]) { swap(&h[i], &h[p]); verifyMin(p); }",
      "    else verifyMax(i);",
      "  } else {                             /* 父節點在 max 層 */",
      "    if (h[i] > h[p]) { swap(&h[i], &h[p]); verifyMax(p); }",
      "    else verifyMin(i);",
      "  }",
      "}"
    ],
    dmin: [
      "int pickDesc(int i, int wantMin) {",
      "  int c[6] = {2 * i, 2 * i + 1, 4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3};",
      "  int best = c[0];",
      "  for (int k = 1; k < 6 && c[k] <= n; k++)",
      "    if (wantMin ? h[c[k]] < h[best] : h[c[k]] > h[best]) best = c[k];",
      "  return best;",
      "}",
      "",
      "void trickleDownMin(int i) {",
      "  while (2 * i <= n) {                 /* 還有子節點 */",
      "    int m = pickDesc(i, 1);",
      "    if (h[m] >= h[i]) break;           /* 子孫都不比它小，停 */",
      "    swap(&h[m], &h[i]);",
      "    if (m < 4 * i) break;              /* m 是子節點（max 層的葉子），停 */",
      "    if (h[m] > h[m / 2]) swap(&h[m], &h[m / 2]);  /* 換下去的值比 max 層的父節點大 */",
      "    i = m;                             /* m 是孫節點，繼續往下 */",
      "  }",
      "}",
      "",
      "int deleteMin(void) {",
      "  if (n == 0) { printf(\"Heap Empty\\n\"); exit(1); }",
      "  int top = h[1];                      /* 最小值在根 */",
      "  h[1] = h[n--];                       /* 最後一個移到根 */",
      "  if (n > 0) trickleDownMin(1);",
      "  return top;",
      "}"
    ],
    dmax: [
      "int pickDesc(int i, int wantMin) {",
      "  int c[6] = {2 * i, 2 * i + 1, 4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3};",
      "  int best = c[0];",
      "  for (int k = 1; k < 6 && c[k] <= n; k++)",
      "    if (wantMin ? h[c[k]] < h[best] : h[c[k]] > h[best]) best = c[k];",
      "  return best;",
      "}",
      "",
      "void trickleDownMax(int i) {",
      "  while (2 * i <= n) {",
      "    int m = pickDesc(i, 0);",
      "    if (h[m] <= h[i]) break;           /* 子孫都不比它大，停 */",
      "    swap(&h[m], &h[i]);",
      "    if (m < 4 * i) break;",
      "    if (h[m] < h[m / 2]) swap(&h[m], &h[m / 2]);  /* 換下去的值比 min 層的父節點小 */",
      "    i = m;",
      "  }",
      "}",
      "",
      "int deleteMax(void) {",
      "  if (n == 0) { printf(\"Heap Empty\\n\"); exit(1); }",
      "  int m = 1;                           /* 只有一個元素時最大值就是根 */",
      "  if (n >= 2) m = (n >= 3 && h[3] > h[2]) ? 3 : 2;  /* 否則在根的兩個子節點之一 */",
      "  int top = h[m];",
      "  h[m] = h[n--];",
      "  if (m <= n) trickleDownMax(m);",
      "  return top;",
      "}"
    ],
  };
  // 行號用內容找；from 指定「從哪一行之後開始找」，用來區分重複出現的行
  const lnIn = (code) => (s, from) => {
    const start = from ? code.findIndex((l) => l.includes(from)) : 0;
    return code.findIndex((l, k) => k >= start && l.includes(s)) + 1;
  };
  const LI = lnIn(CODE.insert), LN = lnIn(CODE.dmin), LX = lnIn(CODE.dmax);

  const W = 680, H = 400, MAXN = 15;
  const depth = (i) => Math.floor(Math.log2(i));
  const isMin = (i) => depth(i) % 2 === 0;               // 第 1、3 層（depth 0、2）是 min 層
  const toneOf = (i) => (isMin(i) ? "g1" : "g2");
  const kind = (i) => (isMin(i) ? "min 層" : "max 層");
  const tpos = (i) => {
    const d = depth(i), k = i - 2 ** d, span = 560, cx = 380;
    return { x: cx - span / 2 + (k + 0.5) * span / 2 ** d, y: 52 + d * 58 };
  };
  const AX = (i) => 60 + (i - 1) * 40, AY = 322;

  register("min-max-heap", function (root) {
    const player = new Player(root, {
      title: "Min-Max Heap 最小最大堆積",
      width: W, height: H, code: CODE.insert,
      legend: [["g1", "min 層（分組色）"], ["g2", "max 層（分組色）"], ["new", "新加入"], ["compare", "比較中"], ["active", "正在移動的元素"], ["found", "位置確定"], ["removed", "被取走"]],
    });

    let a = [null], uid = 0;                     // a[1..n] = {id, v}
    const n = () => a.length - 1;

    function frame(caption, line, opt = {}) {
      const st = opt.states || {};
      const nodes = [], edges = [], labels = [], pointers = [];
      for (let d = 0; d < 4; d++) {
        labels.push({ id: "lv" + d, x: 14, y: 52 + d * 58, text: `第 ${d + 1} 層 ${d % 2 === 0 ? "min" : "max"}`, anchor: "start", cls: d < depth(Math.max(n(), 1)) + 1 ? "strong" : "" });
      }
      for (let i = 1; i <= n(); i++) {
        const e = a[i], p = tpos(i), s = st[i] || "default";
        nodes.push({ id: e.id, label: e.v, x: p.x, y: p.y, r: 19, state: s, tone: toneOf(i) });
        if (i > 1) {
          const sp = st[Math.floor(i / 2)];
          edges.push({ from: a[Math.floor(i / 2)].id, to: e.id, state: s === "found" && sp === "found" ? "found" : st[i] && sp ? "compare" : "default" });
        }
        nodes.push({ id: "a" + e.id, label: e.v, shape: "box", x: AX(i), y: AY, w: 34, h: 32, state: s, tone: toneOf(i) });
      }
      for (let i = 1; i <= MAXN; i++) {
        nodes.push({ id: "slot" + i, shape: "box", x: AX(i), y: AY, w: 36, h: 34, state: "ghost" });
        labels.push({ id: "ix" + i, x: AX(i), y: AY + 30, text: `[${i}]` });
      }
      labels.push({ id: "arr", x: 40, y: AY - 32, text: `陣列 h[1..n]，n = ${n()}　（父 i / 2，祖父 i / 4）`, anchor: "start" });
      if (opt.i && opt.i <= n()) pointers.push({ id: "pi", label: "i", target: a[opt.i].id, dir: "up", state: "active" });
      (opt.floating || []).forEach((f) => nodes.push(f));
      if (opt.note) labels.push({ id: "note", x: W - 16, y: 24, text: opt.note, anchor: "end", cls: "strong" });
      if (!n() && !(opt.floating || []).length) labels.push({ id: "empty", x: 380, y: 140, text: "（空的 min-max heap）" });
      return { nodes, edges, pointers, labels, caption, line };
    }
    const sw = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; };

    // ---------- insert：回傳 frames；quiet 時只做不錄 ----------
    function insertCore(v, r) {
      a.push({ id: "m" + uid++, v });
      let i = n();
      const p = Math.floor(i / 2);
      const path = [];
      r && r.push(frame(`insert(${v})：先放在最後一格 h[${i}]（第 ${depth(i) + 1} 層，${kind(i)}），讓形狀維持完全二元樹。`, LI("h[++n] = x;"), { states: { [i]: "new" }, i }));
      if (p === 0) {
        r && r.push(frame(`heap 原本是空的，${v} 直接當根（根在 min 層，也是唯一的最小值與最大值）。`, LI("if (p == 0) return;"), { states: { 1: "found" }, i: 1 }));
        path.push("第一個元素，直接當根");
        return path;
      }
      let useMin;
      if (isMin(p)) {
        r && r.push(frame(`父節點 h[${p}] = ${a[p].v} 在 <b>min 層</b>，先和它比。`, LI("if (isMinLevel(p))"), { states: { [i]: "active", [p]: "compare" }, i }));
        if (a[i].v < a[p].v) {
          r && r.push(frame(`${v} &lt; ${a[p].v}：${v} 比 min 層的父節點還小，不能待在 max 層（max 層要 ≥ 子孫，但它比父節點小，更不可能 ≥ 整棵子樹）。和父節點交換，之後只要沿 <b>min 層</b>的祖先往上檢查（verifyMin）。`, LI("if (h[i] < h[p]) { swap(&h[i], &h[p]); verifyMin(p); }"), { states: { [i]: "active", [p]: "compare" }, i }));
          sw(i, p); i = p; useMin = true;
          path.push(`${v} < 父 ${a[n()].v}（min 層），和父交換，走 min 層路徑`);
        } else {
          r && r.push(frame(`${v} ≥ ${a[p].v}：min 層的祖先都 ≤ 父節點 ≤ ${v}，不會被破壞；${v} 留在 max 層的位置，只要沿 <b>max 層</b>的祖先往上檢查（verifyMax）。`, LI("    else verifyMax(i);"), { states: { [i]: "active" }, i }));
          useMin = false;
          path.push(`${v} ≥ 父 ${a[p].v}（min 層），走 max 層路徑`);
        }
      } else {
        r && r.push(frame(`父節點 h[${p}] = ${a[p].v} 在 <b>max 層</b>，先和它比。`, LI("if (isMinLevel(p))"), { states: { [i]: "active", [p]: "compare" }, i }));
        if (a[i].v > a[p].v) {
          r && r.push(frame(`${v} &gt; ${a[p].v}：${v} 比 max 層的父節點還大，不能待在 min 層。和父節點交換，之後只要沿 <b>max 層</b>的祖先往上檢查（verifyMax）。`, LI("if (h[i] > h[p]) { swap(&h[i], &h[p]); verifyMax(p); }"), { states: { [i]: "active", [p]: "compare" }, i }));
          sw(i, p); i = p; useMin = false;
          path.push(`${v} > 父 ${a[n()].v}（max 層），和父交換，走 max 層路徑`);
        } else {
          r && r.push(frame(`${v} ≤ ${a[p].v}：max 層的祖先都 ≥ 父節點 ≥ ${v}，不會被破壞；${v} 留在 min 層的位置，只要沿 <b>min 層</b>的祖先往上檢查（verifyMin）。`, LI("    else verifyMin(i);"), { states: { [i]: "active" }, i }));
          useMin = true;
          path.push(`${v} ≤ 父 ${a[p].v}（max 層），走 min 層路徑`);
        }
      }
      const fn = useMin ? "void verifyMin" : "void verifyMax";
      const cond = LI(useMin ? "while (i / 4 >= 1 && h[i] < h[i / 4])" : "while (i / 4 >= 1 && h[i] > h[i / 4])");
      const swl = LI("swap(&h[i], &h[i / 4]);", fn);
      let moved = 0;
      while (Math.floor(i / 4) >= 1) {
        const g = Math.floor(i / 4);
        const bad = useMin ? a[i].v < a[g].v : a[i].v > a[g].v;
        r && r.push(frame(`和祖父 h[${i} / 4] = h[${g}] = ${a[g].v} 比（同為 ${kind(g)}，中間隔一層）。`, cond, { states: { [i]: "active", [g]: "compare" }, i }));
        if (!bad) {
          r && r.push(frame(`${a[i].v} ${useMin ? "≥" : "≤"} ${a[g].v}，${kind(g)}的順序沒有被破壞，<b>停</b>。`, cond, { states: { [i]: "found" }, i }));
          path.push(moved ? `往上換了 ${moved} 次後停在 h[${i}]` : `${a[i].v} ${useMin ? "≥" : "≤"} 祖父 ${a[g].v}，不用動`);
          return path;
        }
        r && r.push(frame(`${a[i].v} ${useMin ? "&lt;" : "&gt;"} ${a[g].v}，違反 ${kind(g)}的性質，和祖父<b>交換</b>，跳兩層往上。`, swl, { states: { [i]: "active", [g]: "compare" }, i }));
        sw(i, g); i = g; moved++;
      }
      const role = i === 1 ? "它是新的最小值" : `它是${i === 2 ? "左" : "右"}子樹的最大值`;
      r && r.push(frame(`${a[i].v} 到了第 ${depth(i) + 1} 層，已經沒有祖父可比，<b>停</b>。${role}。每次往上跳兩層，最多比較約 log₂n / 2 + 1 次。`, cond, { states: { [i]: "found" }, i }));
      path.push(moved ? `一路換到 h[${i}]，${role}` : `停在 h[${i}]（沒有祖父可比），${role}`);
      return path;
    }

    function doInsert(v) {
      player.setCode(CODE.insert);
      const r = new Recorder();
      if (n() >= MAXN) { r.push(frame(`${iconHTML("alert")} 示範最多 ${MAXN} 個元素（4 層），畫面才放得下。可以先 delete-min／delete-max 或清空。`, null)); return r.frames; }
      insertCore(v, r);
      return r.frames;
    }

    function doBuild(vals) {
      player.setCode(CODE.insert);
      a = [null];
      const r = new Recorder();
      r.push(frame(`從空的 min-max heap 開始，依序 insert ${vals.length} 個數。每個數一格畫面，說明它走了 min 層還是 max 層的路徑；想看單一 insert 的每一步，請在下面輸入一個數按 insert。`, null));
      vals.forEach((v) => {
        const path = insertCore(v, null);
        const k = a.findIndex((e) => e && e.v === v && e.id === "m" + (uid - 1));
        r.push(frame(`insert(${v})：${path.join("；")}。`, LI("h[++n] = x;"), { states: { [k]: "new" }, i: k }));
      });
      const all = {}; for (let k = 1; k <= n(); k++) all[k] = "found";
      r.push(frame(`完成：最小值 ${a[1].v} 在根；最大值 ${n() >= 3 ? Math.max(a[2].v, a[3].v) : n() === 2 ? a[2].v : a[1].v} 在第 2 層。黃色的 min 層節點 ≤ 自己的所有子孫，粉紅色的 max 層節點 ≥ 自己的所有子孫。`, null, { states: all }));
      return r.frames;
    }

    // ---------- trickle down（delete-min / delete-max 共用）----------
    function trickle(r, i, wantMin, L, note, fl) {
      const fn = wantMin ? "void trickleDownMin" : "void trickleDownMax";
      const loopL = L("while (2 * i <= n) {", fn), pickL = L("int m = pickDesc(i, ", fn);
      const stopL = L(wantMin ? "if (h[m] >= h[i]) break;" : "if (h[m] <= h[i]) break;"), swapL = L("swap(&h[m], &h[i]);", fn);
      const childL = L("if (m < 4 * i) break;", fn), fixL = L(wantMin ? "if (h[m] > h[m / 2])" : "if (h[m] < h[m / 2])"), nextL = L("i = m;", fn);
      const push = (cap, line, states) => r.push(frame(cap, line, { states, i, note, floating: fl }));
      const better = (x, y) => (wantMin ? x < y : x > y);
      while (2 * i <= n()) {
        const cand = [2 * i, 2 * i + 1, 4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3].filter((c) => c <= n());
        let m = cand[0];
        cand.forEach((c) => { if (better(a[c].v, a[m].v)) m = c; });
        const st = { [i]: "active" }; cand.forEach((c) => { st[c] = "compare"; });
        push(`h[${i}] = ${a[i].v} 的子節點與孫節點共 ${cand.length} 個：${cand.map((c) => a[c].v).join("、")}。${wantMin ? "最小" : "最大"}的是 h[${m}] = ${a[m].v}（${m < 4 * i ? "子節點" : "孫節點"}）。`, pickL, st);
        if (!better(a[m].v, a[i].v)) {
          push(`${a[m].v} ${wantMin ? "≥" : "≤"} ${a[i].v}：子孫都沒有比它${wantMin ? "小" : "大"}，${a[i].v} 留在這裡，<b>停</b>。`, stopL, { [i]: "found" });
          return;
        }
        push(`${a[m].v} ${wantMin ? "&lt;" : "&gt;"} ${a[i].v}，把 ${a[m].v} 換上來當這個 ${kind(i)}節點，${a[i].v} 換下去。`, swapL, { [i]: "compare", [m]: "active" });
        sw(i, m);
        if (m < 4 * i) {
          push(`h[${m}] 是<b>子節點</b>（在 ${kind(m)}），代表沒有更${wantMin ? "小" : "大"}的孫節點；${a[m].v} 放在這裡仍然合法，<b>停</b>。`, childL, { [m]: "found" });
          return;
        }
        const pm = Math.floor(m / 2);
        if (better(a[pm].v, a[m].v)) {
          push(`換下去的 ${a[m].v} 落在孫節點位置，它的父節點 h[${pm}] = ${a[pm].v} 在 ${kind(pm)}；${a[m].v} ${wantMin ? "&gt;" : "&lt;"} ${a[pm].v}，違反 ${kind(pm)}的性質，兩者<b>交換</b>。`, fixL, { [m]: "active", [pm]: "compare" });
          sw(m, pm);
        } else {
          push(`換下去的 ${a[m].v} 和它的父節點 h[${pm}] = ${a[pm].v}（${kind(pm)}）比：${a[m].v} ${wantMin ? "≤" : "≥"} ${a[pm].v}，不用換。`, fixL, { [m]: "active", [pm]: "compare" });
        }
        i = m;
        push(`從 h[${i}] 繼續往下（每次跳兩層，留在 ${kind(i)}）。`, nextL, { [i]: "active" });
      }
      push(`h[${i}] = ${a[i].v} 沒有子節點（2 × ${i} &gt; ${n()}），<b>停</b>。`, loopL, { [i]: "found" });
    }

    function doDelete(wantMin) {
      player.setCode(wantMin ? CODE.dmin : CODE.dmax);
      const L = wantMin ? LN : LX;
      const r = new Recorder();
      if (!n()) { r.push(frame("heap 是空的，沒有東西可以刪。", L("printf(\"Heap Empty\\n\");", wantMin ? "int deleteMin" : "int deleteMax"))); return r.frames; }
      let m = 1;
      if (wantMin) {
        r.push(frame(`deleteMin()：最小值一定在根 h[1] = <b>${a[1].v}</b>（根在 min 層，≤ 全部元素）。`, L("int top = h[1];"), { states: { 1: "removed" } }));
      } else {
        if (n() >= 2) m = n() >= 3 && a[3].v > a[2].v ? 3 : 2;
        const st = { [m]: "removed" }; if (n() >= 3) st[5 - m] = "compare";
        r.push(frame(n() === 1 ? `deleteMax()：只有一個元素，最大值就是根 ${a[1].v}。` : `deleteMax()：最大值一定在第 2 層（max 層），${n() >= 3 ? `比 h[2] = ${a[2].v} 和 h[3] = ${a[3].v}，` : "只有 h[2]，"}最大的是 h[${m}] = <b>${a[m].v}</b>。`, L("if (n >= 2) m = "), { states: st }));
      }
      const top = a[m];
      const fl = [{ id: top.id, label: top.v, x: W - 60, y: 80, r: 19, state: "removed" }];
      const note = `取出 ${top.v}`;
      const last = a.pop();
      if (m > n()) {
        r.push(frame(`${top.v} 剛好是最後一個元素，直接拿掉，不用調整。回傳 ${top.v}。`, L("return top;", wantMin ? "int deleteMin" : "int deleteMax"), { floating: fl, note }));
        return r.frames;
      }
      a[m] = last;
      r.push(frame(`把<b>最後一個元素 ${last.v}</b> 搬到 h[${m}]，n 減 1。形狀仍是完全二元樹，但 ${last.v} 很可能放錯層，要往下調整（trickle down）。`, L(wantMin ? "h[1] = h[n--];" : "h[m] = h[n--];"), { states: { [m]: "active" }, i: m, floating: fl, note }));
      trickle(r, m, wantMin, L, note, fl);
      r.push(frame(`調整完成，回傳 <b>${top.v}</b>。每次往下跳兩層、每層看最多 6 個子孫，所以是 O(log n)。`, L("return top;", wantMin ? "int deleteMin" : "int deleteMax"), { floating: fl, note: `回傳 ${top.v}` }));
      return r.frames;
    }

    function parseList(text) {
      const toks = text.trim().split(/[\s,，]+/).filter(Boolean);
      if (!toks.length) return "請輸入數字，用空白或逗號分隔。";
      if (toks.length > MAXN) return `最多 ${MAXN} 個數字（4 層），畫面才放得下。`;
      if (toks.some((t) => !/^\d+$/.test(t))) return "只能輸入 0～99 的整數。";
      const vs = toks.map(Number);
      if (vs.some((v) => v > 99)) return "只能輸入 0～99 的整數。";
      return vs;
    }
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([frame(`${iconHTML("alert")} ${esc(msg)}`, null)], { autoplay: false });
    };

    // ---------- 控制列 ----------
    const input = ui.input(player, { placeholder: "一個數或一串數字", value: "3", width: 170 });
    ui.button(player, "insert", () => {
      const vs = parseList(input.value);
      if (typeof vs === "string") return fail(vs);
      if (vs.length !== 1) return fail("insert 一次放一個數；要放一串數字請按「依序 insert」。");
      player.load(doInsert(vs[0]));
    });
    ui.button(player, "delete-min", () => player.load(doDelete(true)));
    ui.button(player, "delete-max", () => player.load(doDelete(false)));
    ui.button(player, "依序 insert", () => {
      const vs = parseList(input.value);
      if (typeof vs === "string") return fail(vs);
      player.load(doBuild(vs));
    }, "ghost");
    ui.button(player, "範例數列", () => { input.value = "20 5 40 12 9 35 50 7 30 15 2 45"; }, "ghost");
    ui.button(player, "清空", () => { a = [null]; player.load([frame("heap 已清空。輸入一個數按 insert，或輸入一串數字按「依序 insert」。", null)], { autoplay: false }); }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && player.toolbar.querySelector(".vop").click());

    // 初始：依序 insert 20 5 40 12 9 35 50 7 30 15，示範 insert(2)
    [20, 5, 40, 12, 9, 35, 50, 7, 30, 15].forEach((v) => insertCore(v, null));
    const demo = doInsert(2);
    demo[0].caption = iconHTML("play") + " 按播放看 <b>insert(2)</b>：2 先放在最後，比 min 層的父節點 9 小，換上去後沿 min 層一路換到根。黃色是 min 層、粉紅色是 max 層（分組色，代表層的類型）。之後可以試 <b>delete-min</b>、<b>delete-max</b>，或輸入一串數字按「依序 insert」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const tp = (i, cx, top, gap, span) => {
    const d = Math.floor(Math.log2(i)), k = i - 2 ** d;
    return { x: cx - span / 2 + (k + 0.5) * span / 2 ** d, y: top + d * gap };
  };

  // 圖：min-max heap，min 層／max 層分組色
  figure("advanced-heaps-overview-minmax", () => {
    const vals = [2, 30, 50, 7, 5, 35, 40, 12, 20, 15, 9, 45];
    const nodes = [], edges = [], labels = [];
    vals.forEach((v, k) => {
      const i = k + 1, p = tp(i, 420, 40, 56, 500);
      nodes.push({ id: "n" + i, label: v, x: p.x, y: p.y, r: 18, tone: toneOf(i), state: i === 1 || i === 3 ? "found" : "default" });
      if (i > 1) edges.push({ from: "n" + Math.floor(i / 2), to: "n" + i });
    });
    for (let d = 0; d < 4; d++) labels.push({ id: "l" + d, x: 16, y: 40 + d * 56, text: `第 ${d + 1} 層：${d % 2 === 0 ? "min 層" : "max 層"}`, anchor: "start", cls: "strong" });
    labels.push({ id: "c1", x: 400, y: 248, text: "最小值 2 在根；最大值 50 = max(h[2], h[3]) 在第 2 層（綠框）", cls: "strong" });
    return { width: 680, height: 270, nodes, edges, labels };
  });

  // 圖：deap
  figure("advanced-heaps-overview-deap", () => {
    const vals = [null, 5, 45, 10, 8, 25, 40, 15, 19, 9, 30, 20];
    const nodes = [], edges = [], labels = [];
    const hl = { 8: "compare", 12: "compare", 9: "active", 6: "active" };
    vals.forEach((v, k) => {
      const i = k + 1, p = tp(i, 340, 34, 56, 600);
      if (i === 1) nodes.push({ id: "d1", label: "空", x: p.x, y: p.y, r: 18, state: "muted" });
      else {
        const lv = Math.floor(Math.log2(i)), minSide = i - 2 ** lv < 2 ** (lv - 1);
        nodes.push({ id: "d" + i, label: v, x: p.x, y: p.y, r: 18, tone: minSide ? "g1" : "g2", state: hl[i] || "default", sub: `[${i}]` });
      }
      if (i > 1) edges.push({ from: "d" + Math.floor(i / 2), to: "d" + i });
    });
    labels.push({ id: "t1", x: 190, y: 34, text: "左子樹：min heap", cls: "strong" });
    labels.push({ id: "t2", x: 490, y: 34, text: "右子樹：max heap", cls: "strong" });
    labels.push({ id: "e1", x: 340, y: 252, text: "藍框：h[8] = 15 對應 h[12] = 20，15 ≤ 20", cls: "" });
    labels.push({ id: "e2", x: 340, y: 276, text: "橘框：h[9] 的對應位置 13 > n = 12，改看它的父 h[6] = 25，19 ≤ 25", cls: "" });
    return { width: 680, height: 296, nodes, edges, labels };
  });

  // 圖：SMMH
  figure("advanced-heaps-overview-smmh", () => {
    const vals = [null, 1, 15, 6, 10, 3, 12, 8, 9];
    const nodes = [], edges = [], labels = [];
    const hl = { 9: "active", 4: "compare", 5: "compare", 2: "found", 3: "found" };
    vals.forEach((v, k) => {
      const i = k + 1, p = tp(i, 340, 34, 60, 520);
      nodes.push(i === 1 ? { id: "s1", label: "空", x: p.x, y: p.y, r: 18, state: "muted" } : { id: "s" + i, label: v, x: p.x, y: p.y, r: 18, state: hl[i] || "default", sub: `[${i}]` });
      if (i > 1) edges.push({ from: "s" + Math.floor(i / 2), to: "s" + i });
    });
    labels.push({ id: "a", x: 340, y: 284, text: "綠框：根的左子 1 是最小值、右子 15 是最大值", cls: "strong" });
    labels.push({ id: "b", x: 340, y: 310, text: "橘框 9 的祖父是 [2]：祖父的左子 6 ≤ 9 ≤ 祖父的右子 10（藍框）", cls: "" });
    return { width: 680, height: 330, nodes, edges, labels };
  });

  // 通用的樹狀排版：t = [label, children, opt]；回傳寬度單位
  function layout(t, pfx, x0, top, gap, dx, out) {
    let cur = x0;
    function walk(node, d, parentId) {
      const [lab, kids = [], opt = {}] = node;
      const id = pfx + (opt.id || lab);
      let x;
      if (!kids.length) { x = cur; cur += dx; }
      else {
        const xs = kids.map((c) => walk(c, d + 1, id));
        x = (xs[0] + xs[xs.length - 1]) / 2;
      }
      out.nodes.push({ id, label: lab, x, y: top + d * gap, r: 17, state: opt.state || "default", sub: opt.sub });
      if (parentId) out.edges.push({ from: parentId, to: id, state: opt.edge || "default" });
      return x;
    }
    walk(t, 0, null);
    return cur;
  }

  // 圖：skew heap meld
  figure("advanced-heaps-overview-skew", () => {
    const out = { nodes: [], edges: [] };
    layout([3, [[10], [6, [[12]], { state: "compare" }]], { state: "compare" }], "a", 50, 50, 54, 50, out);
    layout([4, [[9], [8, [], { state: "compare" }]], { state: "compare" }], "b", 190, 50, 54, 50, out);
    layout([3, [[4, [[6, [[8], [12]], { state: "active" }], [9]], { state: "active" }], [10]], { state: "active" }], "c", 400, 50, 54, 56, out);
    return {
      width: 680, height: 290, nodes: out.nodes, edges: out.edges,
      labels: [
        { id: "la", x: 75, y: 218, text: "(a) A", cls: "strong" },
        { id: "lb", x: 215, y: 218, text: "(b) B", cls: "strong" },
        { id: "lc", x: 512, y: 270, text: "(c) meld(A, B)：3、4、6 都交換了左右", cls: "strong" },
        { id: "ar", x: 320, y: 120, text: "meld →", cls: "strong" },
        { id: "n1", x: 145, y: 250, text: "藍框是兩條右路徑", anchor: "middle" },
      ],
    };
  });

  // 圖：binomial tree B0～B3
  figure("advanced-heaps-overview-binomial", () => {
    const out = { nodes: [], edges: [] };
    const B = (k, p) => {                       // B_k：根的孩子依序是 B_{k-1}, …, B_0
      let c = 0;
      const mk = (kk) => { const id = p + "x" + c++; const kids = []; for (let j = kk - 1; j >= 0; j--) kids.push(mk(j)); return ["", kids, { id }]; };
      return mk(k);
    };
    layout(B(0, "p"), "", 50, 50, 46, 40, out);
    layout(B(1, "q"), "", 160, 50, 46, 40, out);
    layout(B(2, "r"), "", 260, 50, 46, 40, out);
    layout(B(3, "s"), "", 420, 50, 46, 40, out);
    out.nodes.forEach((nd) => { nd.r = 12; });
    return {
      width: 680, height: 266, nodes: out.nodes, edges: out.edges,
      labels: [
        { id: "l0", x: 50, y: 222, text: "B0", cls: "strong" },
        { id: "m0", x: 50, y: 246, text: "1 個節點" },
        { id: "l1", x: 160, y: 222, text: "B1", cls: "strong" },
        { id: "m1", x: 160, y: 246, text: "2 個節點" },
        { id: "l2", x: 300, y: 222, text: "B2", cls: "strong" },
        { id: "m2", x: 300, y: 246, text: "4 個節點" },
        { id: "l3", x: 540, y: 222, text: "B3", cls: "strong" },
        { id: "m3", x: 540, y: 246, text: "8 個節點，根有 3 個孩子" },
      ],
    };
  });

  // 圖：Fibonacci heap 的 cascading cut
  figure("advanced-heaps-overview-fib-cut", () => {
    const out = { nodes: [], edges: [] };
    let x = layout([3, [[10], [12, [[15, [[25]]]], { state: "active", sub: "mark" }], [7, [[20]]]]], "a", 40, 60, 56, 48, out);
    layout([5, [], { state: "new" }], "a", x, 60, 56, 48, out);
    x = layout([1, [[25]], { state: "new", id: "1" }], "b", 380, 60, 56, 48, out);
    x = layout([5], "b", x, 60, 56, 48, out);
    x = layout([3, [[10], [7, [[20]]]]], "b", x, 60, 56, 48, out);
    layout([12, [], { state: "new" }], "b", x, 60, 56, 48, out);
    return {
      width: 680, height: 306, nodes: out.nodes, edges: out.edges,
      pointers: [{ id: "pa", label: "min", target: "a3", dir: "up" }, { id: "pb", label: "min", target: "b1", dir: "up" }],
      labels: [
        { id: "la", x: 140, y: 262, text: "(a) 30 減成 5 之後：12 被標記", cls: "strong" },
        { id: "lb", x: 500, y: 262, text: "(b) 再把 15 減成 1：15、12 都被剪下", cls: "strong" },
        { id: "lc", x: 500, y: 288, text: "紫色是剛被放到 root list 的樹", anchor: "middle" },
      ],
    };
  });
})();
