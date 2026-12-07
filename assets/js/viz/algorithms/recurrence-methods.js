/* =====================================================================
   Substitution and Recursion-Tree Methods（代入法與遞迴樹）主題的視覺化
   - unbalanced-tree : 輸入兩個分割比例 a1、a2 與 f(n) = n^k，逐層畫不平衡遞迴樹、
                       每層成本、最短與最長路徑，最後得出上下界
   - 靜態圖：代入法失敗與成功、迭代法兩種展開、不平衡遞迴樹、變數代換
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/recurrence-methods.c 原封不動取出
  const CODE = [
    "void buildTree(double n, int d, double a1, double a2, double k) {",
    "  if (n < 1) {                           /* 子問題小於 1：葉子，成本 Θ(1) */",
    "    leaves++;",
    "    if (d < minLeaf) minLeaf = d;",
    "    if (d > maxLeaf) maxLeaf = d;",
    "    return;",
    "  }",
    "  levelNodes[d]++;",
    "  levelCost[d] += pow(n, k);             /* 這個節點自己做 f(n) = n^k */",
    "  buildTree(a1 * n, d + 1, a1, a2, k);   /* 小的那一塊：最快縮到底 */",
    "  buildTree(a2 * n, d + 1, a1, a2, k);   /* 大的那一塊：最長的路徑在這邊 */",
    "}",
    "",
    "double treeRatio(double a1, double a2, double k) {",
    "  double r = pow(a1, k) + pow(a2, k);    /* 層還是滿的時候，下一層是這一層的 r 倍 */",
    "  if (fabs(r - 1) < 1e-9)",
    "    printf(\"r = 1：每層 <= n^k，層數在 log_{1/a1} n 和 log_{1/a2} n 之間 → Θ(n^k lg n)\\n\");",
    "  else if (r < 1)",
    "    printf(\"r < 1：每層成本等比遞減，總和 <= n^k / (1 - r) → Θ(n^k)\\n\");",
    "  else",
    "    printf(\"r > 1：越往下越重，用 Akra-Bazzi 求指數 p\\n\");",
    "  return r;",
    "}",
    "",
    "double akraP(double a1, double a2) {",
    "  double lo = -10, hi = 10;",
    "  for (int it = 0; it < 200; it++) {",
    "    double mid = (lo + hi) / 2;",
    "    if (pow(a1, mid) + pow(a2, mid) > 1) lo = mid;   /* 和太大：p 要再大 */",
    "    else hi = mid;",
    "  }",
    "  return (lo + hi) / 2;",
    "}"
  ];

  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    head: ln("void buildTree("),
    leafIf: ln("if (n < 1) {"),
    leafCnt: ln("leaves++;"),
    minL: ln("if (d < minLeaf)"),
    maxL: ln("if (d > maxLeaf)"),
    nodes: ln("levelNodes[d]++;"),
    cost: ln("levelCost[d] += pow(n, k);"),
    left: ln("buildTree(a1 * n, d + 1"),
    right: ln("buildTree(a2 * n, d + 1"),
    r: ln("double r = pow(a1, k) + pow(a2, k);"),
    r1: ln("if (fabs(r - 1) < 1e-9)"),
    r1p: ln("r = 1："),
    rlt: ln("else if (r < 1)"),
    rltp: ln("r < 1："),
    rgt: ln("r > 1："),
    akra: ln("double akraP("),
    akraIf: ln("if (pow(a1, mid) + pow(a2, mid) > 1)"),
  };

  const lg = Math.log2;
  const EPS = 1e-9;
  function fmt(v) {
    if (Math.abs(v - Math.round(v)) < 1e-6) return String(Math.round(v));
    if (Math.abs(v) >= 100) return v.toFixed(0);
    if (Math.abs(v) >= 10) return v.toFixed(1);
    return v.toFixed(2);
  }
  const fnum = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : x.toFixed(3).replace(/0+$/, ""));
  // 分數或小數："1/3"、"0.25"
  function parseFrac(s) {
    s = s.trim();
    let m = /^(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(s);
    if (m) { const p = +m[1], q = +m[2]; return q > 0 ? { v: p / q, t: `${p}/${q}` } : null; }
    m = /^0?\.\d{1,3}$/.exec(s);
    if (m) return { v: +s, t: String(+s) };
    return null;
  }
  function akraP(a1, a2) {
    let lo = -10, hi = 10;
    for (let it = 0; it < 200; it++) {
      const mid = (lo + hi) / 2;
      if (Math.pow(a1, mid) + Math.pow(a2, mid) > 1) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  // 1/a 的寫法：1/3 → 3、2/3 → 3/2、0.25 → 4
  function inv(t) {
    const m = /^(\d+)\/(\d+)$/.exec(t);
    if (!m) return fnum(1 / +t);
    let p = +m[1], q = +m[2];
    const gcd = (x, y) => (y ? gcd(y, x % y) : x), g = gcd(p, q);
    p /= g; q /= g;
    return p === 1 ? String(q) : `${q}/${p}`;
  }
  const pw = (t, k) => (Math.abs(k - 1) < EPS ? `(${t})` : `(${t})<sup>${fnum(k)}</sup>`);
  const fTxt = (k) => (Math.abs(k) < EPS ? "1" : Math.abs(k - 1) < EPS ? "n" : `n^${fnum(k)}`);
  const fHtml = (k) => (Math.abs(k) < EPS ? "1" : Math.abs(k - 1) < EPS ? "n" : `n<sup>${fnum(k)}</sup>`);

  // 建出整棵樹：回傳每層的節點（含位置區間）與統計，和 C 的 buildTree() 一樣的規則
  function build(n, a1, a2, k, limit) {
    const rows = [], stat = { leaves: 0, minLeaf: Infinity, maxLeaf: 0, count: 0, tooBig: false };
    function rec(size, d, x0, x1, path) {
      if (stat.count > limit) { stat.tooBig = true; return; }
      if (size < 1) {
        stat.leaves++;
        stat.minLeaf = Math.min(stat.minLeaf, d);
        stat.maxLeaf = Math.max(stat.maxLeaf, d);
        return;
      }
      stat.count++;
      (rows[d] = rows[d] || []).push({ size, x0, x1, path });
      const mid = x0 + (x1 - x0) * a1 / (a1 + a2);
      rec(a1 * size, d + 1, x0, mid, path + "0");
      rec(a2 * size, d + 1, mid, x1, path + "1");
    }
    rec(n, 0, 0, 1, "r");
    rows.forEach((row) => row.sort((p, q) => p.x0 - q.x0));
    return { rows, stat };
  }

  register("unbalanced-tree", function (root) {
    const W = 720, TX0 = 14, TW = 330, CNTX = 384, BAR0 = 452, BARW = 170;
    const player = new Player(root, {
      title: "Unbalanced Recursion Tree 不平衡遞迴樹",
      width: W, height: 520, code: CODE, wide: true,
      legend: [["new", "剛加入的這一層"], ["found", "還是滿的層"], ["compare", "最短路徑"], ["active", "最長路徑"], ["muted", "已經不滿的層"]],
    });

    let S = null;   // 目前這棵樹的資料
    function geom() {
      const rowsN = S.rows.length;
      const RH = rowsN <= 10 ? 32 : 26;
      const top = 82;
      return { RH, top, bottom: top + rowsN * RH, H: top + rowsN * RH + 74 };
    }

    // 寬的節點畫成框；太窄（不到 16）畫成小圓點，避免圓角框縮成橢圓
    function shapeFor(id, label, x, y, w, RH, state) {
      if (w >= 16) return { id, label, shape: "box", x, y, w: w - 2, h: RH - 8, state };
      return { id, label: "", shape: "circle", x, y, r: Math.max(2, Math.min(6, w / 2 - 0.5)), state };
    }

    function frame(caption, line, opt = {}) {
      const g = geom();
      const nodes = [], labels = [];
      const show = opt.upto == null ? S.rows.length - 1 : opt.upto;
      const pathSt = (p) => {
        if (opt.shortPath && /^r0*$/.test(p)) return "compare";
        if (opt.longPath && /^r1*$/.test(p)) return "active";
        return null;
      };
      labels.push({ id: "eq", x: 14, y: 18, anchor: "start", cls: "strong",
        text: `T(n) = T(${S.t1}·n) + T(${S.t2}·n) + ${fTxt(S.k)}，n = ${S.n}` });
      labels.push({ id: "h1", x: TX0 + TW / 2, y: 52, cls: "title", text: "遞迴樹（框寬依分割比例，框內是大小）" },
        { id: "h2", x: CNTX, y: 52, cls: "title", anchor: "start", text: "節點數" },
        { id: "h3", x: BAR0, y: 52, cls: "title", anchor: "start", text: "這一層的總成本" });
      for (let d = 0; d <= show; d++) {
        const row = S.rows[d], y = g.top + d * g.RH + g.RH / 2;
        const full = row.length === Math.pow(2, d);
        let st = d === opt.cur ? "new" : opt.levelSt ? opt.levelSt(d, full) : full ? "found" : "muted";
        // 窄的連續節點合併成一個框，避免畫出上千個元素
        let run = null, ri = 0;
        const flush = () => {
          if (!run) return;
          nodes.push(shapeFor(`m${d}_${ri++}`, "", TX0 + TW * (run.x0 + run.x1) / 2, y, TW * (run.x1 - run.x0), g.RH, st));
          run = null;
        };
        row.forEach((nd) => {
          const w = TW * (nd.x1 - nd.x0), ps = pathSt(nd.path);
          if (w < 4 && !ps) {
            if (run && Math.abs(run.x1 - nd.x0) < 1e-9) run.x1 = nd.x1; else { flush(); run = { x0: nd.x0, x1: nd.x1 }; }
            return;
          }
          flush();
          const lab = fmt(nd.size);
          nodes.push(shapeFor(nd.path, w >= lab.length * 10 + 12 && g.RH >= 26 ? lab : "", TX0 + TW * (nd.x0 + nd.x1) / 2, y, w, g.RH, ps || st));
        });
        flush();
        labels.push({ id: "c" + d, x: CNTX, y, anchor: "start", text: `${row.length} 個` });
        const bw = Math.max(3, BARW * S.cost[d] / S.maxCost);
        nodes.push({ id: "bar" + d, label: "", shape: "box", x: BAR0 + bw / 2, y, w: bw, h: Math.min(16, g.RH - 10), state: st });
        labels.push({ id: "v" + d, x: W - 10, y, anchor: "end", cls: "strong", text: fmt(S.cost[d]) });
      }
      labels.push({ id: "lv", x: CNTX - 10, y: 52, anchor: "end", cls: "title", text: "層" });
      for (let d = 0; d <= show; d++) labels.push({ id: "d" + d, x: CNTX - 10, y: g.top + d * g.RH + g.RH / 2, anchor: "end", text: String(d) });
      (opt.info || []).forEach((t, i) => labels.push({ id: "in" + i, x: 14, y: g.bottom + 24 + i * 26, anchor: "start", text: t[0], cls: t[1] || "" }));
      return { nodes, edges: [], labels, caption, line };
    }

    function run(n, f1, f2, k) {
      let a1 = f1.v, a2 = f2.v, t1 = f1.t, t2 = f2.t;
      if (a1 > a2) { [a1, a2] = [a2, a1]; [t1, t2] = [t2, t1]; }   // 小的放左邊
      const { rows, stat } = build(n, a1, a2, k, 30000);
      const cost = rows.map((row) => row.reduce((s, nd) => s + Math.pow(nd.size, k), 0));
      const r = Math.pow(a1, k) + Math.pow(a2, k);
      S = { n, a1, a2, t1, t2, k, rows, stat, cost, maxCost: Math.max(...cost), r };
      player.resize(W, geom().H);
      const internal = cost.reduce((s, c) => s + c, 0), total = internal + stat.leaves;
      const hS = Math.log(n) / Math.log(1 / a1), hL = Math.log(n) / Math.log(1 / a2);
      const fn = Math.pow(n, k);
      const rRel = Math.abs(r - 1) < EPS ? "= 1" : r < 1 ? "< 1" : "> 1";
      const R = new Recorder();
      R.push(frame(`T(n) = T(${t1}·n) + T(${t2}·n) + ${fHtml(k)}：大小 s 的問題自己花 s<sup>${fnum(k)}</sup>，再分成大小 ${t1}·s 和 ${t2}·s 兩塊。兩塊大小不同，沒有單一的 b，主定理不能用，只好把樹畫出來一層一層加。小於 1 的子問題當葉子（成本 1）。`, L.head, { upto: 0, cur: 0 }));
      for (let d = 1; d < rows.length; d++) {
        const row = rows[d], full = row.length === Math.pow(2, d), prevFull = rows[d - 1].length === Math.pow(2, d - 1);
        const ratio = cost[d] / cost[d - 1];
        const mn = Math.min(...row.map((x) => x.size)), mx = Math.max(...row.map((x) => x.size));
        let why;
        if (full) why = `第 ${d} 層：${row.length} 個子問題，大小從 ${fmt(mn)} 到 ${fmt(mx)}。這層還是<b>滿的</b>（2<sup>${d}</sup> 個都在），每個節點的兩個孩子成本合計是自己的 ${pw(t1, k)} + ${pw(t2, k)} = r = ${r.toFixed(3)} 倍，所以整層成本 = 上一層 × r = <b>${fmt(cost[d])}</b>。`;
        else if (prevFull) why = `第 ${d} 層：最左邊每次乘 ${t1} 的分支已經縮到小於 1，變成葉子，這層<b>開始不滿</b>（只剩 ${row.length} 個，不是 2<sup>${d}</sup> = ${Math.pow(2, d)} 個），成本 ${fmt(cost[d])}，只會比「滿的時候」的 ${fmt(cost[d - 1] * r)} 少。`;
        else why = `第 ${d} 層：剩 ${row.length} 個子問題（大小 ${fmt(mn)}～${fmt(mx)}），成本 ${fmt(cost[d])}，是上一層的 ${ratio.toFixed(2)} 倍。越往下越多分支結束，只剩靠右、一直取 ${t2} 的那些還沒到底。`;
        R.push(frame(why, full ? [L.nodes, L.cost] : [L.leafIf, L.leafCnt, L.cost], { upto: d, cur: d }));
      }
      R.push(frame(`<b>最短路徑</b>（藍）：每次都取小的那塊 ${t1}，大小是 n·(${t1})<sup>h</sup>，要 h ≥ log<sub>${inv(t1)}</sub> n = ${hS.toFixed(2)} 才小於 1，所以第一片葉子出現在第 ${stat.minLeaf} 層。在那之前的 ${stat.minLeaf} 層（第 0～${stat.minLeaf - 1} 層）都是<b>滿的</b>。`, [L.leafIf, L.minL], { shortPath: true }));
      R.push(frame(`<b>最長路徑</b>（橘）：每次都取大的那塊 ${t2}，要 log<sub>${inv(t2)}</sub> n = ${hL.toFixed(2)} 層才縮到 1，所以最深的葉子在第 ${stat.maxLeaf} 層，樹高由它決定。兩條路徑都是 Θ(log n) 層，只是底數不同。`, [L.leafIf, L.maxL], { longPath: true, shortPath: true }));
      let cap, line, info, ans;
      if (Math.abs(r - 1) < EPS) {
        const lo = fn * stat.minLeaf, hi = fn * stat.maxLeaf;
        ans = Math.abs(k - 1) < EPS ? "n lg n" : `${fTxt(k)} lg n`;
        cap = `r = ${pw(t1, k)} + ${pw(t2, k)} = 1：每個滿的層成本都是 ${fHtml(k)} = ${fmt(fn)}，不滿的層 ≤ ${fmt(fn)}。<b>下界</b>：至少有 log<sub>${inv(t1)}</sub> n 個滿的層 → ≥ ${fHtml(k)}·log<sub>${inv(t1)}</sub> n。<b>上界</b>：每層 ≤ ${fHtml(k)}、最多 log<sub>${inv(t2)}</sub> n + 1 層 → ≤ ${fHtml(k)}·(log<sub>${inv(t2)}</sub> n + 1)。兩個 log 只差常數倍，所以 T(n) = <b>Θ(${ans})</b>。`;
        line = [L.r, L.r1, L.r1p];
        info = [[`下界 ${fmt(fn)} × ${stat.minLeaf} 層 = ${fmt(lo)} ≤ 內部節點總成本 ${fmt(internal)} ≤ 上界 ${fmt(fn)} × ${stat.maxLeaf} 層 = ${fmt(hi)}`, "strong"], [`T(n) = Θ(${ans})；含 ${stat.leaves} 片葉子，總成本 ${fmt(total)}`, "ok"]];
      } else if (r < 1) {
        ans = fTxt(k);
        cap = `r = ${pw(t1, k)} + ${pw(t2, k)} = ${r.toFixed(3)} &lt; 1：每往下一層，成本最多乘 r，是<b>遞減的等比級數</b>。<b>上界</b>：${fHtml(k)}·(1 + r + r² + …) = ${fHtml(k)} / (1 − r) = ${fmt(1 / (1 - r))}·${fHtml(k)}；<b>下界</b>：樹根自己就花 ${fHtml(k)}。所以 T(n) = <b>Θ(${fHtml(k)})</b>，樹高多少都無所謂，不會多出 lg n。`;
        line = [L.r, L.rlt, L.rltp];
        info = [[`下界 ${fmt(fn)} ≤ 內部節點總成本 ${fmt(internal)} ≤ 上界 ${fmt(fn)} / (1 − ${r.toFixed(3)}) = ${fmt(fn / (1 - r))}`, "strong"], [`T(n) = Θ(${ans})；含 ${stat.leaves} 片葉子，總成本 ${fmt(total)}`, "ok"]];
      } else {
        const p = akraP(a1, a2);
        ans = `n^${p.toFixed(3)}`;
        cap = `r = ${pw(t1, k)} + ${pw(t2, k)} = ${r.toFixed(3)} &gt; 1：滿的層越往下越重，總和不再由樹根決定，也不是「每層 × 層數」。這時用 <b>Akra–Bazzi</b>：解 (${t1})<sup>p</sup> + (${t2})<sup>p</sup> = 1 得 p ≈ <b>${p.toFixed(3)}</b> &gt; k = ${fnum(k)}，T(n) = Θ(n<sup>p</sup>)，葉子數也是這個量級（這裡 ${stat.leaves} 片，n<sup>p</sup> ≈ ${fmt(Math.pow(n, p))}）。`;
        line = [L.r, L.rgt, L.akra, L.akraIf];
        info = [[`p ≈ ${p.toFixed(3)}：n^p = ${fmt(Math.pow(n, p))}，總成本 ${fmt(total)}（比值 ${(total / Math.pow(n, p)).toFixed(2)}）`, "strong"], [`T(n) = Θ(${ans})`, "ok"]];
      }
      R.push(frame(cap, line, { info }));
      return R.frames;
    }

    const PRESETS = {
      "1/3 + 2/3": ["1/3", "2/3", "1", "81"], "1/4 + 3/4": ["1/4", "3/4", "1", "64"],
      "1/5 + 7/10（和 < 1）": ["1/5", "7/10", "1", "100"], "1/2 + 3/4（和 > 1）": ["1/2", "3/4", "1", "64"],
      "f(n) = n²": ["1/3", "2/3", "2", "81"], "1/2 + 1/2（平衡）": ["1/2", "1/2", "1", "64"],
    };
    const inA = ui.input(player, { placeholder: "a1", value: "1/3", width: 54 });
    const inB = ui.input(player, { placeholder: "a2", value: "2/3", width: 54 });
    const inK = ui.input(player, { placeholder: "k", value: "1", width: 46 });
    const inN = ui.input(player, { placeholder: "n", value: "81", width: 58 });
    [inA, inB, inK, inN].forEach((el, i) => el.setAttribute("aria-label", ["a1：第一塊的比例", "a2：第二塊的比例", "k：每個節點的成本 n^k", "n：問題大小"][i]));
    const bad = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      const f1 = parseFrac(inA.value), f2 = parseFrac(inB.value), sk = inK.value.trim(), sn = inN.value.trim();
      if (!f1 || !(f1.v > 0 && f1.v < 1)) return bad(inA, "a1 是第一塊佔原問題的比例，請輸入 0 和 1 之間的分數或小數（例如 1/3、0.25）。");
      if (!f2 || !(f2.v > 0 && f2.v < 1)) return bad(inB, "a2 是第二塊佔原問題的比例，請輸入 0 和 1 之間的分數或小數（例如 2/3、0.75）。");
      if (Math.max(f1.v, f2.v) > 0.85) return bad(Math.max(f1.v, f2.v) === f1.v ? inA : inB, "比例大於 0.85 時子問題縮得太慢，樹會高到畫不下，請輸入 0.85 以下的比例。");
      if (!/^\d(\.\d{1,2})?$/.test(sk) || +sk > 2) return bad(inK, "k 是每個節點的成本 f(n) = n^k 的次方，請輸入 0～2 的數字（例如 1、0.5、2）。");
      if (!/^\d{1,4}$/.test(sn) || +sn < 2 || +sn > 2000) return bad(inN, "n 是問題大小，請輸入 2～2000 的整數。");
      const n = +sn, a2 = Math.max(f1.v, f2.v);
      const depth = Math.floor(Math.log(n) / Math.log(1 / a2) + 1e-9) + 1;
      if (depth > 16) return bad(inN, `這組比例在 n = ${n} 時有 ${depth} 層內部節點，畫面放不下（最多 16 層），請把 n 調小。`);
      const { stat } = build(n, Math.min(f1.v, f2.v), a2, 1, 30000);
      if (stat.tooBig) return bad(inN, "節點超過 30000 個，計算太慢，請把 n 調小或讓兩個比例加起來小一點。");
      player.load(run(n, f1, f2, +sk));
    };
    ui.button(player, "畫遞迴樹", go);
    Object.keys(PRESETS).forEach((name) => ui.button(player, name, () => {
      [inA.value, inB.value, inK.value, inN.value] = PRESETS[name]; go();
    }, "ghost"));
    [inA, inB, inK, inN].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = run(81, { v: 1 / 3, t: "1/3" }, { v: 2 / 3, t: "2/3" }, 1);
    demo[0].caption = iconHTML("play") + " 按播放看示範：T(n) = T(n/3) + T(2n/3) + n，n = 81，一層一層畫出遞迴樹、算每層成本，再找最短與最長路徑，最後得出上下界。上方四格依序是兩個分割比例 a1、a2、每個節點成本 n^k 的 k、以及 n，可以輸入自己的遞迴式或按快捷按鈕。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h) => ({ id, label, shape: "box", x, y, w, h: h || 34, state: st || "default" });

  // 圖 1：代入法：猜 cn 失敗、猜 cn − d 成功
  figure("recurrence-methods-substitution", () => {
    const nodes = [], edges = [], labels = [];
    const rows = [
      { y: 74, t: "猜 T(n) ≤ cn：歸納失敗", cls: "warn", b: ["假設 T(n/2) ≤ c·n/2", "T(n) ≤ 2·c·n/2 + 1", "= cn + 1"], st: "removed", note: "比 cn 多了 1，和假設的形式不同" },
      { y: 194, t: "猜 T(n) ≤ cn − d：歸納成功", cls: "ok", b: ["假設 T(n/2) ≤ c·n/2 − d", "T(n) ≤ cn − 2d + 1", "≤ cn − d（d ≥ 1）"], st: "found", note: "多減的 d 把 +1 吸收掉了" },
    ];
    rows.forEach((r, ri) => {
      labels.push({ id: "t" + ri, x: 14, y: r.y - 40, anchor: "start", text: r.t, cls: r.cls });
      r.b.forEach((s, i) => {
        nodes.push(box(`b${ri}_${i}`, s, 116 + i * 226, r.y, 210, i === 2 ? r.st : "default"));
        if (i) edges.push({ from: `b${ri}_${i - 1}`, to: `b${ri}_${i}`, directed: true });
      });
      labels.push({ id: "n" + ri, x: 568, y: r.y + 32, text: r.note, cls: r.cls });
    });
    return { width: 680, height: 244, nodes, edges, labels };
  });

  // 圖 2：迭代法：T(n−1) + n 是一條鏈，2T(n−1) + 1 每層加倍
  figure("recurrence-methods-iteration", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "ta", x: 120, y: 16, text: "(a) T(n) = T(n−1) + n", cls: "strong" },
      { id: "tb", x: 470, y: 16, text: "(b) T(n) = 2T(n−1) + 1", cls: "strong" });
    const chain = ["n", "n−1", "n−2", "", "1"];
    chain.forEach((s, i) => {
      const y = 56 + i * 48;
      if (i === 3) { labels.push({ id: "vd", x: 70, y, text: "⋮", cls: "strong" }); return; }
      nodes.push(box("c" + i, s, 70, y, 70, i === 0 ? "compare" : "default", 30));
      if (i && i !== 4) edges.push({ from: "c" + (i - 1), to: "c" + i });
      labels.push({ id: "cc" + i, x: 150, y, anchor: "start", text: `成本 ${s}` });
    });
    labels.push({ id: "sa1", x: 120, y: 278, text: "n + (n−1) + … + 1", cls: "" },
      { id: "sa2", x: 120, y: 300, text: "= n(n+1)/2 = Θ(n²)", cls: "ok" });
    const lv = [[1, "n"], [2, "n−1"], [4, "n−2"]];
    lv.forEach(([cnt, s], d) => {
      const y = 56 + d * 48, span = 250;
      for (let j = 0; j < cnt; j++) {
        const x = 330 + span * (j + 0.5) / cnt;
        nodes.push(box(`t${d}_${j}`, s, x, y, cnt === 4 ? 52 : 62, d === 0 ? "compare" : "default", 30));
        if (d) edges.push({ from: `t${d - 1}_${Math.floor(j / 2)}`, to: `t${d}_${j}` });
      }
      labels.push({ id: "tc" + d, x: 600, y, anchor: "start", text: `${cnt} × 1` });
    });
    labels.push({ id: "vd2", x: 455, y: 200, text: "⋮", cls: "strong" });
    for (let j = 0; j < 10; j++) nodes.push(box("z" + j, "", 342 + j * 25, 248, 18, "found", 20));
    labels.push({ id: "tz", x: 600, y: 248, anchor: "start", text: "2ⁿ⁻¹ × 1" },
      { id: "sb", x: 470, y: 290, text: "1 + 2 + 4 + … + 2ⁿ⁻¹ = 2ⁿ − 1 = Θ(2ⁿ)", cls: "ok" });
    return { width: 680, height: 316, nodes, edges, labels };
  });

  // 圖 3：T(n) = T(n/3) + T(2n/3) + n 的遞迴樹
  figure("recurrence-methods-unbalanced", () => {
    const nodes = [], edges = [], labels = [];
    const L0 = [["r", "n", 230, "compare"]];
    const L1 = [["a", "n/3", 110, "compare", "r"], ["b", "2n/3", 350, "active", "r"]];
    const L2 = [["aa", "n/9", 50, "compare", "a"], ["ab", "2n/9", 170, "default", "a"], ["ba", "2n/9", 290, "default", "b"], ["bb", "4n/9", 410, "active", "b"]];
    [[L0, 40], [L1, 108], [L2, 176]].forEach(([lv, y]) => lv.forEach(([id, s, x, st, p]) => {
      nodes.push(box(id, s, x, y, 76, st, 32));
      if (p) edges.push({ from: p, to: id, state: st === "default" ? "default" : st });
    }));
    nodes.push(box("aaa", "", 22, 240, 22, "compare", 20));
    labels.push({ id: "lf", x: 40, y: 270, anchor: "start", text: "最左邊最先縮到 1", cls: "" });
    nodes.push(box("bbb", "8n/27", 440, 240, 76, "active", 32));
    edges.push({ from: "aa", to: "aaa", state: "compare" }, { from: "bb", to: "bbb", state: "active" });
    labels.push({ id: "vd", x: 440, y: 286, text: "⋮", cls: "strong" });
    labels.push({ id: "c0", x: 520, y: 40, anchor: "start", text: "n", cls: "strong" },
      { id: "c1", x: 520, y: 108, anchor: "start", text: "n/3 + 2n/3 = n", cls: "strong" },
      { id: "c2", x: 520, y: 176, anchor: "start", text: "n（還是滿的）", cls: "strong" },
      { id: "c3", x: 520, y: 240, anchor: "start", text: "≤ n（開始不滿）", cls: "" },
      { id: "t0", x: 520, y: 12, anchor: "start", text: "每層總成本", cls: "title" },
      { id: "p1", x: 14, y: 316, anchor: "start", text: "最短路徑（藍）：每次 ×1/3，log₃ n 層", cls: "" },
      { id: "p2", x: 360, y: 316, anchor: "start", text: "最長路徑（橘）：每次 ×2/3，log_1.5 n 層", cls: "" });
    return { width: 680, height: 334, nodes, edges, labels };
  });

  // 圖 4：變數代換：n 每次開根號，m = lg n 每次減半
  figure("recurrence-methods-sqrt", () => {
    const nodes = [], edges = [], labels = [];
    const ns = ["65536", "256", "16", "4", "2"], ms = ["16", "8", "4", "2", "1"];
    labels.push({ id: "tn", x: 14, y: 40, anchor: "start", text: "n", cls: "strong" },
      { id: "tm", x: 14, y: 140, anchor: "start", text: "m", cls: "strong" });
    ns.forEach((s, i) => {
      const x = 100 + i * 128;
      nodes.push(box("n" + i, s, x, 40, 86, "compare", 32));
      nodes.push(box("m" + i, ms[i], x, 140, 86, "found", 32));
      edges.push({ from: "n" + i, to: "m" + i, dashed: true });
      if (i) {
        edges.push({ from: "n" + (i - 1), to: "n" + i, directed: true }, { from: "m" + (i - 1), to: "m" + i, directed: true });
      }
    });
    labels.push({ id: "a1", x: 164, y: 16, text: "開根號 √", cls: "" },
      { id: "a2", x: 164, y: 168, text: "除以 2", cls: "" },
      { id: "mid", x: 548, y: 90, text: "m = lg n", cls: "warn" },
      { id: "bt", x: 340, y: 196, text: "T(n) = 2T(√n) + lg n  ⟺  S(m) = 2S(m/2) + m：都是 lg lg n 層", cls: "ok" });
    return { width: 680, height: 214, nodes, edges, labels };
  });
})();
