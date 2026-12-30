/* =====================================================================
   Optimal Binary Search Tree（最佳二元搜尋樹）主題的視覺化
   - optimal-bst-dp : 依區間長度填 e、w 表（每格列出所有根 r 的候選，root 同步寫在 e 格裡），
                      可切換 Knuth 最佳化只試 root[i][j-1]..root[i+1][j]；
                      最後依 root 表重建最佳樹，標出每個節點的深度與每一層的成本
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/optimal-bst.c 原封不動取出
  const CODE = {
    "optimalBST": [
      "int optimalBST(const int p[], const int q[], int n) {",
      "  for (int i = 1; i <= n + 1; i++) {",
      "    e[i][i - 1] = q[i - 1];                    /* 空子樹：只剩虛擬鍵 d_(i-1) */",
      "    w[i][i - 1] = q[i - 1];",
      "  }",
      "  for (int l = 1; l <= n; l++)                 /* l：這段有幾個 key */",
      "    for (int i = 1; i <= n - l + 1; i++) {",
      "      int j = i + l - 1;",
      "      e[i][j] = INT_MAX;",
      "      w[i][j] = w[i][j - 1] + p[j] + q[j];",
      "      for (int r = i; r <= j; r++) {           /* 試每個 key 當根 */",
      "        tries++;",
      "        int t = e[i][r - 1] + e[r + 1][j] + w[i][j];",
      "        if (t < e[i][j]) {",
      "          e[i][j] = t;",
      "          root[i][j] = r;                      /* 記下最佳的根 */",
      "        }",
      "      }",
      "    }",
      "  return e[1][n];",
      "}"
    ],
    "knuthOBST": [
      "int knuthOBST(const int p[], const int q[], int n) {",
      "  for (int i = 1; i <= n + 1; i++) {",
      "    e[i][i - 1] = q[i - 1];",
      "    w[i][i - 1] = q[i - 1];",
      "  }",
      "  for (int l = 1; l <= n; l++)",
      "    for (int i = 1; i <= n - l + 1; i++) {",
      "      int j = i + l - 1;",
      "      e[i][j] = INT_MAX;",
      "      w[i][j] = w[i][j - 1] + p[j] + q[j];",
      "      int lo = (l == 1) ? i : root[i][j - 1];  /* 根的範圍：左右兩個較短區間的根之間 */",
      "      int hi = (l == 1) ? j : root[i + 1][j];",
      "      for (int r = lo; r <= hi; r++) {",
      "        tries++;",
      "        int t = e[i][r - 1] + e[r + 1][j] + w[i][j];",
      "        if (t < e[i][j]) {",
      "          e[i][j] = t;",
      "          root[i][j] = r;",
      "        }",
      "      }",
      "    }",
      "  return e[1][n];",
      "}"
    ],
    "printOBST": [
      "void printOBST(int i, int j, int parent, const char *side) {",
      "  if (j < i) {                                 /* 空區間：虛擬鍵 d_j */",
      "    printf(\"d%d 是 k%d 的%s孩子\\n\", j, parent, side);",
      "    return;",
      "  }",
      "  int r = root[i][j];",
      "  if (parent == 0) printf(\"k%d 是根\\n\", r);",
      "  else printf(\"k%d 是 k%d 的%s孩子\\n\", r, parent, side);",
      "  printOBST(i, r - 1, r, \"左\");                /* 左子樹：k_i..k_(r-1) */",
      "  printOBST(r + 1, j, r, \"右\");                /* 右子樹：k_(r+1)..k_j */",
      "}"
    ]
  };
  const CODE_DP = CODE.optimalBST.concat([""], CODE.printOBST);
  const CODE_KN = CODE.knuthOBST.concat([""], CODE.printOBST);
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  // ---------- 共用：樹的版面 ----------
  // 中序位置固定：d0 k1 d1 k2 … kn dn，k_i 在第 2i−1 格、d_j 在第 2j 格，和樹的形狀無關
  // rootOf(i, j) 回傳 k_i..k_j 這段的根；回傳 [{id, kind, idx, slot, depth, parent}]，依前序排列
  function layoutTree(n, rootOf) {
    const out = [];
    (function rec(i, j, depth, parent) {
      if (j < i) { out.push({ id: "d" + j, kind: "d", idx: j, slot: 2 * j, depth, parent, i, j }); return; }
      const r = rootOf(i, j);
      out.push({ id: "k" + r, kind: "k", idx: r, slot: 2 * r - 1, depth, parent, i, j });
      rec(i, r - 1, depth + 1, "k" + r);
      rec(r + 1, j, depth + 1, "k" + r);
    })(1, n, 0, null);
    return out;
  }
  // 巢狀陣列 [r, 左, 右]（null 是虛擬鍵）轉成 rootOf
  function rootsFrom(tree) {
    const R = {};
    (function rec(t, i, j) {
      if (!t) return;
      R[i + "," + j] = t[0];
      rec(t[1], i, t[0] - 1);
      rec(t[2], t[0] + 1, j);
    })(tree, 1, tree.n);
    return (i, j) => R[i + "," + j];
  }

  // ===================================================================
  // 互動動畫
  // ===================================================================
  register("optimal-bst-dp", function (root) {
    const W = 800;
    const player = new Player(root, {
      title: "Optimal BST DP 最佳二元搜尋樹填表",
      width: W, height: 640, code: CODE_DP, wide: true,
      legend: [["active", "正在算的格子"], ["compare", "用到的子問題／權重"], ["found", "最佳的根"], ["muted", "Knuth 不用試的 r"], ["visited", "重建時走過"], ["new", "剛加入樹的節點"]],
    });

    // 版面
    const PY = 30;                                   // 上方 d0 k1 d1 … 序列
    const Y0 = 140, GY = 46, CH = 26;                // 表格的列
    const EX0 = 84, EG = 56, EW = 52;                // e 表
    const WX0 = 494, WG = 46, WW = 42;               // w 表
    const ex = (j) => EX0 + j * EG, wx = (j) => WX0 + j * WG, ty = (i) => Y0 + (i - 1) * GY;

    let p = [], q = [], n = 0, scale = 1, knuth = false, onlyP = false;
    let E = [], Wt = [], R = [];
    let YB = 0;
    const fmt = (v) => (scale === 100 ? (v / 100).toFixed(2) : String(v));

    function seqNodes(pst) {
      const nodes = [], cnt = 2 * n + 1, SP = Math.min(60, (W - 120) / cnt), X = (W - (cnt - 1) * SP) / 2;
      for (let s = 0; s < cnt; s++) {
        const isK = s % 2 === 1, idx = isK ? (s + 1) / 2 : s / 2, key = (isK ? "k" : "d") + idx;
        nodes.push({ id: "seq" + key, label: key, sub: fmt(isK ? p[idx] : q[idx]), shape: "box", x: X + s * SP, y: PY, w: Math.min(46, SP - 6), h: 28,
          state: pst[key] || (isK ? "default" : "muted") });
      }
      return nodes;
    }

    function baseFrame(caption, line, opt = {}) {
      const est = opt.est || {}, wst = opt.wst || {}, pst = opt.pst || {};
      const nodes = seqNodes(pst), labels = [], edges = [];
      labels.push({ id: "et", x: EX0 - 60, y: Y0 - 54, text: "e[i][j] 最小成本（格子下方是 root）", cls: "title", anchor: "start" });
      labels.push({ id: "wt", x: WX0 - 22, y: Y0 - 54, text: "w[i][j] 權重總和", cls: "title", anchor: "start" });
      for (let j = 0; j <= n; j++) {
        labels.push({ id: "ej" + j, x: ex(j), y: Y0 - 30, text: "j=" + j });
        labels.push({ id: "wj" + j, x: wx(j), y: Y0 - 30, text: String(j) });
      }
      for (let i = 1; i <= n + 1; i++) labels.push({ id: "ei" + i, x: EX0 - 52, y: ty(i), text: "i=" + i });
      for (let i = 1; i <= n + 1; i++) for (let j = i - 1; j <= n; j++) {
        const k = i + "," + j, filled = E[i][j] !== null, base = j === i - 1;
        // root 寫在格子下方的 sub（空區間寫它代表的虛擬鍵）
        nodes.push({ id: `e${i}_${j}`, label: filled ? fmt(E[i][j]) : "", sub: filled ? (base ? "d" + j : "k" + R[i][j]) : "", shape: "box", x: ex(j), y: ty(i), w: EW, h: CH,
          state: est[k] || (!filled ? "ghost" : base ? "muted" : "default") });
        nodes.push({ id: `w${i}_${j}`, label: Wt[i][j] !== null ? fmt(Wt[i][j]) : "", shape: "box", x: wx(j), y: ty(i), w: WW, h: CH,
          state: wst[k] || (Wt[i][j] === null ? "ghost" : base ? "muted" : "default") });
      }
      (opt.extraNodes || []).forEach((x) => nodes.push(x));
      (opt.extraEdges || []).forEach((x) => edges.push(x));
      (opt.extraLabels || []).forEach((x) => labels.push(x));
      return { nodes, edges, labels, caption, line };
    }

    function emptyTables() {
      E = Array.from({ length: n + 2 }, () => Array(n + 1).fill(null));
      Wt = Array.from({ length: n + 2 }, () => Array(n + 1).fill(null));
      R = Array.from({ length: n + 2 }, () => Array(n + 1).fill(null));
    }
    const seg = (i, j) => (i === j ? "k" + i : `k${i}..k${j}`);
    const range = (i, j) => (j < i ? `空（只有 d${j}）` : seg(i, j));

    function run() {
      const code = knuth ? CODE_KN : CODE_DP;
      const ln = lnOf(code);
      player.setCode(code);
      const L = {
        init: [ln("e[i][i - 1] = q[i - 1];"), ln("w[i][i - 1] = q[i - 1];")],
        cell: [ln("w[i][j] = w[i][j - 1] + p[j] + q[j];"), ln("int t = e[i][r - 1] + e[r + 1][j] + w[i][j];"), ln("root[i][j] = r;")],
        range: [ln("int lo ="), ln("int hi =")],
        ret: ln("return e[1][n];"),
        dummy: [ln("if (j < i) {"), ln('printf("d%d')],
        node: [ln("int r = root[i][j];"), ln('printf("k%d 是根'), ln('else printf("k%d')],
      };
      emptyTables();
      const r = new Recorder();
      const total = (() => { let s = 0; for (let k = 1; k <= n; k++) s += p[k]; for (let k = 0; k <= n; k++) s += q[k]; return s; })();
      for (let i = 1; i <= n + 1; i++) { E[i][i - 1] = q[i - 1]; Wt[i][i - 1] = q[i - 1]; }
      const hdr = (text) => ({ id: "bh", x: 24, y: YB, text, cls: "strong", anchor: "start" });
      const intro = onlyP ? "沒有輸入 q，代表只有成功搜尋（頻率版本），q 全部當 0。" : "";
      r.push(baseFrame(`${intro}先填<b>空區間</b>：e[i][i−1] = w[i][i−1] = q(i−1)，k_i..k_(i−1) 一個 key 都沒有，子樹就只剩虛擬鍵 d(i−1) 這個葉子（深度 0，成本 1 × q）。接下來依<b>區間長度 l = 1, 2, …, ${n}</b> 填表：e[i][j] 只會用到比它短的區間。`, L.init,
        { extraLabels: [hdr(`n = ${n}，權重總和 w[1][${n}] = ${fmt(total)}`)] }));
      let tries = 0, full = 0;
      for (let l = 1; l <= n; l++) {
        for (let i = 1; i <= n - l + 1; i++) {
          const j = i + l - 1;
          Wt[i][j] = Wt[i][j - 1] + p[j] + q[j];
          const lo = knuth && l > 1 ? R[i][j - 1] : i, hi = knuth && l > 1 ? R[i + 1][j] : j;
          const cands = [];
          let best = Infinity, br = -1;
          for (let rr = i; rr <= j; rr++) {
            full++;
            const skip = rr < lo || rr > hi;
            const a = E[i][rr - 1], b = E[rr + 1][j], t = a + b + Wt[i][j];
            cands.push({ rr, a, b, t, skip });
            if (skip) continue;
            tries++;
            if (t < best) { best = t; br = rr; }
          }
          E[i][j] = best; R[i][j] = br;
          const key = i + "," + j;
          const est = { [key]: "active", [i + "," + (br - 1)]: "compare", [(br + 1) + "," + j]: "compare" };
          const wst = { [key]: "active", [i + "," + (j - 1)]: "compare" };
          const pst = { ["k" + j]: "compare", ["d" + j]: "compare", ["k" + br]: "found" };
          if (br === j) pst["k" + j] = "found";
          const extraNodes = cands.map((c, t) => ({
            id: "cand" + t, shape: "box", x: W / 2, y: YB + 34 + t * 30, w: W - 48, h: 24,
            label: c.skip
              ? `r=${c.rr}（k${c.rr} 當根）：不在 Knuth 範圍 ${lo}..${hi}，不用試`
              : `r=${c.rr}（k${c.rr} 當根）：e[${i}][${c.rr - 1}] + e[${c.rr + 1}][${j}] + w[${i}][${j}] = ${fmt(c.a)} + ${fmt(c.b)} + ${fmt(Wt[i][j])} = ${fmt(c.t)}`,
            state: c.skip ? "muted" : c.rr === br ? "found" : "default",
          }));
          const live = cands.filter((c) => !c.skip);
          const ties = live.filter((c) => c.t === best).length;
          const tieNote = ties > 1 ? `有 ${ties} 個 r 平手，程式用 <code>&lt;</code>，保留最先出現的 r = ${br}。` : "";
          const others = live.length > 1 ? `其他候選是 ${live.filter((c) => c.rr !== br).map((c) => fmt(c.t)).join("、")}。` : l === 1 ? "只有一個 key，它就是根。" : "Knuth 範圍只剩一個 r，直接用它。";
          const knNote = knuth && l > 1 ? `Knuth：根只要試 root[${i}][${j - 1}] = ${lo} 到 root[${i + 1}][${j}] = ${hi}，省下 ${cands.length - live.length} 個。` : "";
          r.push(baseFrame(`l = ${l}：算 e[${i}][${j}]（${seg(i, j)}）。先 w[${i}][${j}] = w[${i}][${j - 1}] + p${j} + q${j} = ${fmt(Wt[i][j - 1])} + ${fmt(p[j])} + ${fmt(q[j])} = ${fmt(Wt[i][j])}。${knNote}最好的根是 <b>k${br}</b>：左子樹 ${range(i, br - 1)} 成本 ${fmt(E[i][br - 1])}、右子樹 ${range(br + 1, j)} 成本 ${fmt(E[br + 1][j])}，兩棵都接到 k${br} 底下會深一層，所以再加整段的 w = ${fmt(Wt[i][j])}，得 e[${i}][${j}] = <b>${fmt(best)}</b>。${others}${tieNote}`,
            knuth && l > 1 ? [L.cell[0]].concat(L.range, L.cell.slice(1)) : L.cell,
            { est, wst, pst, extraNodes, extraLabels: [hdr(`e[${i}][${j}] = min{ ${live.map((c) => fmt(c.t)).join(", ")} } = ${fmt(best)}，root[${i}][${j}] = ${br}`)] }));
        }
      }
      const cnt = knuth ? `Knuth 版共試了 ${tries} 個 r，不用最佳化要試 n(n+1)(n+2)/6 = ${full} 個。` : `內層迴圈共試了 n(n+1)(n+2)/6 = ${full} 個 r。`;
      r.push(baseFrame(`表填完：e[1][${n}] = <b>${fmt(E[1][n])}</b> 就是最小的期望搜尋成本${scale === 100 ? "（平均每次搜尋要比較約 " + fmt(E[1][n]) + " 次）" : ""}。${cnt}e 只告訴我們成本，樹長什麼樣子要從 root[1][${n}] = ${R[1][n]} 開始往下拆。`, L.ret,
        { est: { ["1," + n]: "found" }, extraLabels: [hdr(`最小成本 e[1][${n}] = ${fmt(E[1][n])}，根 k${R[1][n]}`)] }));

      // ---------- 依 root 表重建 ----------
      const tree = layoutTree(n, (i, j) => R[i][j]);
      const maxD = Math.max(...tree.map((t) => t.depth));
      const cntS = 2 * n + 1, SP = Math.min(64, (W - 290) / (cntS - 1)), TX0 = 110;
      const TY = YB + 46, TG = 50;
      const tx = (slot) => TX0 + slot * SP, tyy = (d) => TY + d * TG;
      const wOf = (t) => (t.kind === "k" ? p[t.idx] : q[t.idx]);
      const shown = [], visitedE = {};
      const treeNodes = (cur) => shown.map((t) => ({
        id: "t" + t.id, label: t.id, shape: t.kind === "k" ? "circle" : "box", r: 17, w: 32, h: 24,
        x: tx(t.slot), y: tyy(t.depth), sub: `${t.depth + 1}×${fmt(wOf(t))}`,
        state: cur.includes(t.id) ? "new" : t.kind === "k" ? "visited" : "muted",
      }));
      const treeEdges = () => shown.filter((t) => t.parent).map((t) => ({ from: "t" + t.parent, to: "t" + t.id, state: "visited" }));
      const levelLabels = (withSum) => {
        const out = [];
        for (let d = 0; d <= maxD; d++) {
          out.push({ id: "lv" + d, x: 20, y: tyy(d), text: `深度 ${d}`, anchor: "start" });
          if (withSum) {
            const s = tree.filter((t) => t.depth === d).reduce((a, t) => a + wOf(t), 0);
            out.push({ id: "ls" + d, x: W - 16, y: tyy(d), text: `${d + 1}×${fmt(s)} = ${fmt((d + 1) * s)}`, anchor: "end", cls: "strong" });
          }
        }
        return out;
      };
      tree.filter((t) => t.kind === "k").forEach((t) => {
        // 一步：放一個 key 節點，連同它的虛擬鍵孩子（虛擬鍵是葉子，沒有自己的子樹，一起放）
        const kids = tree.filter((x) => x.parent === t.id);
        const batch = [t].concat(kids.filter((x) => x.kind === "d"));
        batch.forEach((x) => shown.push(x));
        visitedE[t.i + "," + t.j] = "visited";
        const est = Object.assign({}, visitedE, { [t.i + "," + t.j]: "active" });
        const kidText = kids.map((x) => (x.kind === "d" ? `虛擬鍵 ${x.id}` : `${range(x.i, x.j)}（之後查 root[${x.i}][${x.j}]）`)).join("、");
        const where = t.parent ? `它是 ${t.parent} 的孩子，深度 ${t.depth}` : "它是整棵樹的根，深度 0";
        r.push(baseFrame(`查 root[${t.i}][${t.j}] = <b>${t.idx}</b>：${seg(t.i, t.j)} 這段的根是 k${t.idx}，${where}。左右兩邊是 ${kidText}。節點下方的「(深度+1)×權重」是它對成本的貢獻。`,
          batch.length > 1 ? L.node.concat(L.dummy) : L.node,
          { est, extraNodes: treeNodes(batch.map((x) => x.id)), extraEdges: treeEdges(), extraLabels: levelLabels(false).concat([hdr("依 root 表重建樹")]) }));
      });
      const sum = tree.reduce((a, t) => a + (t.depth + 1) * wOf(t), 0);
      const byLevel = [];
      for (let d = 0; d <= maxD; d++) byLevel.push(fmt((d + 1) * tree.filter((t) => t.depth === d).reduce((a, t) => a + wOf(t), 0)));
      r.push(baseFrame(`完成：照定義把每一層的 (深度+1) × 該層權重加起來，${byLevel.join(" + ")} = <b>${fmt(sum)}</b>，和 e[1][${n}] 一樣。${onlyP ? "這是只有頻率的版本，虛擬鍵權重都是 0，不影響成本。" : ""}${knuth ? "" : "試試切換成 Knuth 最佳化，看看少試了幾個 r。"}`, null,
        { est: Object.assign({}, visitedE, { ["1," + n]: "found" }), extraNodes: treeNodes([]), extraEdges: treeEdges(), extraLabels: levelLabels(true).concat([hdr(`Σ (深度+1)×權重 = ${fmt(sum)} = e[1][${n}]`)]) }));
      return r.frames;
    }

    function prepare() {
      YB = Y0 + n * GY + 52;
      // 先跑一次 DP 求樹高，決定畫面高度
      const e2 = [], r2 = [];
      for (let i = 0; i <= n + 1; i++) { e2.push(Array(n + 1).fill(0)); r2.push(Array(n + 1).fill(0)); }
      const w2 = e2.map((row) => row.slice());
      for (let i = 1; i <= n + 1; i++) { e2[i][i - 1] = q[i - 1]; w2[i][i - 1] = q[i - 1]; }
      for (let l = 1; l <= n; l++) for (let i = 1; i <= n - l + 1; i++) {
        const j = i + l - 1; w2[i][j] = w2[i][j - 1] + p[j] + q[j]; e2[i][j] = Infinity;
        for (let rr = i; rr <= j; rr++) { const t = e2[i][rr - 1] + e2[rr + 1][j] + w2[i][j]; if (t < e2[i][j]) { e2[i][j] = t; r2[i][j] = rr; } }
      }
      const D = Math.max(...layoutTree(n, (i, j) => r2[i][j]).map((t) => t.depth));
      const h = Math.max(YB + 34 + (n - 1) * 30 + 30, YB + 46 + D * 50 + 44);
      player.resize(W, h);
      return run();
    }

    const PRESETS = {
      "主例子": ["0.25 0.10 0.05 0.20", "0.05 0.10 0.10 0.10 0.05"],
      "頻率 5 4 4": ["5 4 4", ""],
      "6 個頻率": ["4 9 1 6 8 7", ""],
      "偏斜的頻率": ["1 2 4 8 16", ""],
    };
    const inP = ui.input(player, { placeholder: "p1 … pn", value: PRESETS["主例子"][0], width: 170 });
    const inQ = ui.input(player, { placeholder: "q0 … qn（可空白）", value: PRESETS["主例子"][1], width: 190 });
    const bad = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      p = []; q = []; n = 0; E = []; Wt = []; R = [];
      player.resize(W, 120);
      player.load([{ nodes: [], edges: [], labels: [{ id: "err", x: W / 2, y: 60, text: "請修正輸入後再按「填表」", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const split = (s) => s.trim().split(/[\s,，、]+/).filter(Boolean);
    const go = () => {
      const ps = split(inP.value), qs = split(inQ.value);
      if (!ps.length) return bad(inP, "請輸入 p1 … pn（用空白或逗號分隔），例如 0.25 0.10 0.05 0.20，或頻率 5 4 4。");
      const all = ps.concat(qs);
      if (all.some((t) => !/^(\d+|\d*\.\d{1,2})$/.test(t))) return bad(qs.some((t) => !/^(\d+|\d*\.\d{1,2})$/.test(t)) ? inQ : inP, "只能輸入非負的整數（頻率）或最多兩位小數的機率，例如 5 或 0.15。");
      if (ps.length > 6) return bad(inP, "最多 6 個 key，畫面放不下更大的表。");
      if (qs.length && qs.length !== ps.length + 1) return bad(inQ, `有 ${ps.length} 個 key，q 要有 ${ps.length + 1} 個（q0 … q${ps.length}）；只有頻率的題目就把 q 留空。`);
      const dec = all.some((t) => t.includes("."));
      const val = (t) => (dec ? Math.round(parseFloat(t) * 100) : parseInt(t, 10));
      const which = (f) => (qs.some(f) && !ps.some(f) ? inQ : inP);   // 錯在哪一格就讓哪一格閃紅
      if (dec && all.some((t) => parseFloat(t) >= 1)) return bad(which((t) => parseFloat(t) >= 1), "用小數時代表機率，每個值要小於 1（例如 0.15）；要用頻率就全部寫整數。");
      if (!dec && all.some((t) => parseInt(t, 10) > 99)) return bad(which((t) => parseInt(t, 10) > 99), "頻率請在 0～99 之間。");
      scale = dec ? 100 : 1;
      p = [0].concat(ps.map(val)); n = ps.length;
      onlyP = !qs.length;
      q = onlyP ? Array(n + 1).fill(0) : qs.map(val);
      const fmtIn = (v) => (dec ? (v / 100).toFixed(2) : String(v));
      inP.value = p.slice(1).map(fmtIn).join(" ");
      inQ.value = onlyP ? "" : q.map(fmtIn).join(" ");
      player.load(prepare());
    };
    ui.button(player, "填表", go);
    const modeBtn = ui.button(player, "做法：全部的 r", () => {
      knuth = !knuth;
      modeBtn.textContent = knuth ? "做法：Knuth 範圍" : "做法：全部的 r";
      go();
    }, "ghost");
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inP.value = PRESETS[k][0]; inQ.value = PRESETS[k][1]; go(); }, "ghost"));
    [inP, inQ].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    p = [0, 25, 10, 5, 20]; q = [5, 10, 10, 10, 5]; n = 4; scale = 100;
    const demo = prepare();
    demo[0].caption = iconHTML("play") + " 按播放看示範：4 個 key，p = 0.25 0.10 0.05 0.20、q = 0.05 0.10 0.10 0.10 0.05。依區間長度填 e 表與 w 表，每格列出每個根 r 的成本；最後依 root 表重建最佳樹，算出每一層的成本。可以輸入自己的 p、q（q 留空就是只有頻率的版本），或切換 Knuth 最佳化。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const P0 = [0, 25, 10, 5, 20], Q0 = [5, 10, 10, 10, 5];
  const f2 = (v) => (v / 100).toFixed(2);

  // 畫一棵樹（含虛擬鍵），回傳 nodes、edges、每層權重和
  function drawTree(tree, n, p, q, { x0, sp, y0, gap, prefix, fmt, sub, st }) {
    const lay = layoutTree(n, rootsFrom(Object.assign(tree, { n })));
    const nodes = [], edges = [], level = {};
    lay.forEach((t) => {
      const wv = t.kind === "k" ? p[t.idx] : q[t.idx];
      level[t.depth] = (level[t.depth] || 0) + wv;
      nodes.push({ id: prefix + t.id, label: t.id, shape: t.kind === "k" ? "circle" : "box", r: 17, w: 30, h: 24,
        x: x0 + t.slot * sp, y: y0 + t.depth * gap, sub: sub ? `${t.depth + 1}×${fmt(wv)}` : "",
        state: (st && st[t.id]) || (t.kind === "k" ? "default" : "muted") });
      if (t.parent) edges.push({ from: prefix + t.parent, to: prefix + t.id });
    });
    return { nodes, edges, level, maxD: Math.max(...lay.map((t) => t.depth)) };
  }

  // 圖 1：一棵 BST 的期望成本（含虛擬鍵）
  figure("optimal-bst-cost", () => {
    const T = drawTree([3, [1, null, [2, null, null]], [4, null, null]], 4, P0, Q0, { x0: 120, sp: 46, y0: 36, gap: 56, prefix: "a", fmt: f2, sub: true });
    const labels = [];
    let tot = 0;
    for (let d = 0; d <= T.maxD; d++) {
      const s = T.level[d]; tot += (d + 1) * s;
      labels.push({ id: "lv" + d, x: 20, y: 36 + d * 56, text: `深度 ${d}`, anchor: "start" });
      labels.push({ id: "ls" + d, x: 700, y: 36 + d * 56, text: `${d + 1} × ${f2(s)} = ${f2((d + 1) * s)}`, anchor: "end", cls: "strong" });
    }
    labels.push({ id: "tot", x: 700, y: 36 + (T.maxD + 1) * 56 - 6, text: `期望成本 = ${f2(tot)}`, anchor: "end", cls: "warn" });
    labels.push({ id: "note", x: 20, y: 36 + (T.maxD + 1) * 56 - 6, text: "圓形：key k_i（成功）；方框：虛擬鍵 d_i（失敗）", anchor: "start" });
    return { width: 720, height: 36 + (T.maxD + 1) * 56 + 14, nodes: T.nodes, edges: T.edges, labels };
  });

  // 圖 2：貪婪（機率最大的當根）vs 最佳
  figure("optimal-bst-greedy", () => {
    const A = drawTree([1, null, [4, [2, null, [3, null, null]], null]], 4, P0, Q0, { x0: 40, sp: 38, y0: 64, gap: 48, prefix: "a", fmt: f2, sub: false, st: { k1: "active" } });
    const B = drawTree([2, [1, null, null], [4, [3, null, null], null]], 4, P0, Q0, { x0: 420, sp: 38, y0: 64, gap: 48, prefix: "b", fmt: f2, sub: false, st: { k2: "found" } });
    const cost = (T) => Object.keys(T.level).reduce((a, d) => a + (+d + 1) * T.level[d], 0);
    const labels = [
      { id: "ta", x: 40 + 4 * 38, y: 20, text: "(a) 貪婪：每段挑 p 最大的當根", cls: "strong" },
      { id: "tb", x: 420 + 4 * 38, y: 20, text: "(b) 最佳：DP 的結果", cls: "strong" },
      { id: "ca", x: 40 + 4 * 38, y: 64 + 4 * 48 + 40, text: `成本 ${f2(cost(A))}`, cls: "warn" },
      { id: "cb", x: 420 + 4 * 38, y: 64 + 4 * 48 + 40, text: `成本 ${f2(cost(B))}`, cls: "ok" },
      { id: "pa", x: 380, y: 64 + 4 * 48 + 72, text: "p = 0.25 0.10 0.05 0.20、q = 0.05 0.10 0.10 0.10 0.05", anchor: "middle" },
    ];
    return { width: 760, height: 64 + 4 * 48 + 90, nodes: A.nodes.concat(B.nodes), edges: A.edges.concat(B.edges), labels };
  });

  // 圖 3：最佳子結構——根 k_r，左右子樹各自最佳，整段多一層
  figure("optimal-bst-substructure", () => {
    const nodes = [
      { id: "r", label: "k_r", shape: "circle", r: 22, x: 360, y: 42, state: "found" },
      { id: "L", label: "k_i..k_(r−1)", sub: "含 d_(i−1)..d_(r−1)，成本 e[i][r−1]", shape: "box", x: 190, y: 140, w: 220, h: 40, state: "compare" },
      { id: "R", label: "k_(r+1)..k_j", sub: "含 d_r..d_j，成本 e[r+1][j]", shape: "box", x: 530, y: 140, w: 220, h: 40, state: "compare" },
    ];
    const edges = [{ from: "r", to: "L", state: "compare" }, { from: "r", to: "R", state: "compare" }];
    const labels = [
      { id: "a1", x: 360, y: 214, text: "兩棵子樹接到 k_r 底下，裡面每個節點的深度都 +1", anchor: "middle" },
      { id: "a2", x: 360, y: 238, text: "→ 每個 p、q 都多算一次，加上 k_r 自己的 p_r，合計多了 w[i][j]", anchor: "middle" },
      { id: "a3", x: 360, y: 270, text: "e[i][j] = e[i][r−1] + e[r+1][j] + w[i][j]", cls: "ok", anchor: "middle" },
    ];
    return { width: 720, height: 292, nodes, edges, labels };
  });

  // 圖 4：e 表的填表順序與依賴（n = 4，看 e[2][4]）
  figure("optimal-bst-order", () => {
    const n = 4, X0 = 100, G = 64, Y = 62, GYY = 42;
    const nodes = [], labels = [];
    for (let j = 0; j <= n; j++) labels.push({ id: "j" + j, x: X0 + j * G, y: Y - 32, text: "j=" + j });
    for (let i = 1; i <= n + 1; i++) labels.push({ id: "i" + i, x: X0 - 58, y: Y + (i - 1) * GYY, text: "i=" + i });
    for (let i = 1; i <= n + 1; i++) for (let j = i - 1; j <= n; j++) {
      let st = j === i - 1 ? "muted" : "default";
      if (i === 2 && j === 4) st = "active";
      else if ((i === 2 && j >= 1 && j <= 3) || (j === 4 && i >= 3 && i <= 5)) st = "compare";
      nodes.push({ id: `e${i}_${j}`, label: "l=" + (j - i + 1), shape: "box", x: X0 + j * G, y: Y + (i - 1) * GYY, w: 56, h: 32, state: st });
    }
    labels.push(
      { id: "t1", x: 446, y: 70, text: "e[2][4]（橘）試 r = 2, 3, 4：", cls: "strong", anchor: "start" },
      { id: "t2", x: 446, y: 98, text: "左子樹 e[2][1..3]：同一列左邊", anchor: "start" },
      { id: "t3", x: 446, y: 122, text: "右子樹 e[3..5][4]：同一行下面", anchor: "start" },
      { id: "t4", x: 446, y: 150, text: "（藍）都比 l = 3 短", anchor: "start" },
      { id: "t5", x: 446, y: 186, text: "所以依 l = 0, 1, …, n", cls: "ok", anchor: "start" },
      { id: "t6", x: 446, y: 210, text: "一條條對角線往右上填", cls: "ok", anchor: "start" });
    return { width: 720, height: 252, nodes, edges: [], labels };
  });

  // 圖 5：主例子的最佳樹與每層成本
  figure("optimal-bst-final", () => {
    const T = drawTree([2, [1, null, null], [4, [3, null, null], null]], 4, P0, Q0, { x0: 120, sp: 46, y0: 36, gap: 56, prefix: "f", fmt: f2, sub: true, st: { k2: "found" } });
    const labels = [];
    let tot = 0;
    for (let d = 0; d <= T.maxD; d++) {
      const s = T.level[d]; tot += (d + 1) * s;
      labels.push({ id: "lv" + d, x: 20, y: 36 + d * 56, text: `深度 ${d}`, anchor: "start" });
      labels.push({ id: "ls" + d, x: 700, y: 36 + d * 56, text: `${d + 1} × ${f2(s)} = ${f2((d + 1) * s)}`, anchor: "end", cls: "strong" });
    }
    labels.push({ id: "tot", x: 700, y: 36 + (T.maxD + 1) * 56 - 6, text: `期望成本 = ${f2(tot)} = e[1][4]`, anchor: "end", cls: "ok" });
    return { width: 720, height: 36 + (T.maxD + 1) * 56 + 14, nodes: T.nodes, edges: T.edges, labels };
  });

  // 圖 6：Knuth 範圍——主例子的 root 表
  figure("optimal-bst-knuth", () => {
    const RT = { "1,1": 1, "2,2": 2, "3,3": 3, "4,4": 4, "1,2": 1, "2,3": 2, "3,4": 4, "1,3": 2, "2,4": 3, "1,4": 2 };
    const X0 = 110, G = 60, Y = 62, GYY = 42, nodes = [], labels = [];
    for (let j = 1; j <= 4; j++) labels.push({ id: "j" + j, x: X0 + (j - 1) * G, y: Y - 32, text: "j=" + j });
    for (let i = 1; i <= 4; i++) labels.push({ id: "i" + i, x: X0 - 56, y: Y + (i - 1) * GYY, text: "i=" + i });
    for (let i = 1; i <= 4; i++) for (let j = i; j <= 4; j++) {
      const k = i + "," + j;
      const st = k === "1,4" ? "active" : k === "1,3" || k === "2,4" ? "compare" : "default";
      nodes.push({ id: "r" + k, label: String(RT[k]), shape: "box", x: X0 + (j - 1) * G, y: Y + (i - 1) * GYY, w: 50, h: 32, state: st });
    }
    labels.push(
      { id: "t0", x: 360, y: 40, text: "root[i][j]", cls: "title", anchor: "start" },
      { id: "t1", x: 360, y: 70, text: "root[1][3] = 2 ≤ root[1][4] ≤ root[2][4] = 3", anchor: "start" },
      { id: "t2", x: 360, y: 100, text: "算 e[1][4] 只要試 r = 2, 3（2 個）", anchor: "start" },
      { id: "t3", x: 360, y: 124, text: "原本要試 r = 1, 2, 3, 4（4 個）", anchor: "start" },
      { id: "t4", x: 360, y: 160, text: "每條對角線的範圍會相消（telescoping）", cls: "ok", anchor: "start" },
      { id: "t5", x: 360, y: 184, text: "→ 總共 O(n²)", cls: "ok", anchor: "start" });
    return { width: 720, height: 222, nodes, edges: [], labels };
  });
})();
