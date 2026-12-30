/* =====================================================================
   Approximation Algorithms（近似演算法）主題的視覺化
   - vc-approx  : 輸入邊列表，逐步執行 APPROX-VERTEX-COVER（依輸入順序或隨機順序挑邊），
                  最後和窮舉得到的最佳解比較大小與比值
   - tsp-approx : 輸入平面上的點，逐步建 MST（Prim）、前序走訪得到巡迴，
                  最後和窮舉得到的最短巡迴比較長度比值
   - 靜態圖：vertex-cover-approx-bounds、vertex-cover-approx-vc-example、vertex-cover-approx-spider、
             vertex-cover-approx-log、vertex-cover-approx-set-cover、vertex-cover-approx-tsp-walk
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/gen_code.py 從 code/algorithms/vertex-cover-approx.c 原封不動抽出
  const CODE_VC = /*CODE:VC*/[
    "int approxVertexCover(int n, const Edge e[], int m, int inC[]) {",
    "  int size = 0;",
    "  for (int v = 0; v < n; v++) inC[v] = 0;",
    "  for (int i = 0; i < m; i++) {               /* 依序找還沒被蓋到的邊 */",
    "    int u = e[i].u, v = e[i].v;",
    "    if (inC[u] || inC[v]) continue;           /* 已被蓋到：等於已經刪掉 */",
    "    inC[u] = inC[v] = 1;                      /* 兩端都加入覆蓋 */",
    "    size += 2;                                /* 和 u、v 相鄰的邊之後都會被跳過 */",
    "  }",
    "  return size;",
    "}"
  ];
  const CODE_TSP = /*CODE:TSP*/[
    "void primMST(int n, double w[][MAXN], int parent[]) {",
    "  double key[MAXN];",
    "  int inT[MAXN];",
    "  for (int v = 0; v < n; v++) { key[v] = INF; inT[v] = 0; parent[v] = -1; }",
    "  key[0] = 0;",
    "  for (int k = 0; k < n; k++) {",
    "    int u = -1;",
    "    for (int v = 0; v < n; v++)               /* 挑 key 最小、還不在樹上的點 */",
    "      if (!inT[v] && (u < 0 || key[v] < key[u])) u = v;",
    "    inT[u] = 1;                               /* 邊 (parent[u], u) 加入 MST */",
    "    for (int v = 0; v < n; v++)               /* 用 u 更新其他點的 key */",
    "      if (!inT[v] && w[u][v] < key[v]) { key[v] = w[u][v]; parent[v] = u; }",
    "  }",
    "}",
    "",
    "void preorder(int u, int n, const int parent[], int tour[], int *len) {",
    "  tour[(*len)++] = u;                         /* 第一次到達 u 才記下來 */",
    "  for (int v = 0; v < n; v++)                 /* 子節點依編號由小到大 */",
    "    if (parent[v] == u) preorder(v, n, parent, tour, len);",
    "}",
    "",
    "double approxTSPTour(int n, double w[][MAXN], int tour[]) {",
    "  int parent[MAXN], len = 0;",
    "  primMST(n, w, parent);                      /* (1) 以 0 為根建 MST */",
    "  preorder(0, n, parent, tour, &len);         /* (2) 前序走訪，重複的點直接跳過 */",
    "  double c = 0;",
    "  for (int i = 0; i < n; i++)                 /* (3) 依序連起來，最後回到起點 */",
    "    c += w[tour[i]][tour[(i + 1) % n]];",
    "  return c;",
    "}"
  ];
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const fmt = (x) => x.toFixed(2);
  const ALERT = (msg) => iconHTML("alert") + " " + msg;

  /* ================= 靜態圖 ================= */

  // 圖 1：下界 |M| ≤ OPT ≤ ALG = 2|M| ≤ 2·OPT
  figure("vertex-cover-approx-bounds", () => {
    const X = (v) => 60 + v * 65;
    const ticks = [[0, "0", "muted", ""], [3, "3", "visited", "|M|（下界）"], [4, "4", "compare", "OPT"], [6, "6", "found", "ALG = 2|M|"], [8, "8", "muted", "2·OPT"]];
    const nodes = ticks.map(([v, lab, st]) => ({ id: "t" + v, label: lab, x: X(v), y: 80, r: 17, state: st }));
    const edges = [];
    for (let i = 0; i + 1 < ticks.length; i++) edges.push({ from: "t" + ticks[i][0], to: "t" + ticks[i + 1][0], state: "muted" });
    const labels = ticks.filter((t) => t[3]).map(([v, , , d]) => ({ id: "d" + v, x: X(v), y: 42, text: d, cls: "strong" }));
    labels.push({ id: "n1", x: X(4.5), y: 128, text: "ALG = 2|M| ≤ 2·OPT：近似比 ≤ 2" });
    return { width: 640, height: 150, nodes, edges, labels };
  });

  // 範例圖的座標（7 個點）
  const DEMO_POS = [[40, 130], [100, 60], [100, 200], [165, 130], [235, 130], [295, 60], [295, 200]];
  const DEMO_E = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 5], [4, 6], [5, 6]];

  // 圖 2：APPROX-VERTEX-COVER 的結果 vs 最佳解
  figure("vertex-cover-approx-vc-example", () => {
    const nodes = [], edges = [], labels = [];
    const M = ["0-1", "2-3", "4-5"], C = [0, 1, 2, 3, 4, 5], OPT = [1, 2, 4, 5];
    [["a", 10, "(a) 近似解：挑出 M 的 3 條邊，|C| = 6"], ["b", 340, "(b) 最佳解：|C*| = 4"]].forEach(([p, ox, title]) => {
      DEMO_POS.forEach(([x, y], i) => {
        const inSet = p === "a" ? C.includes(i) : OPT.includes(i);
        nodes.push({ id: p + i, label: String(i), x: x + ox, y, state: inSet ? (p === "a" ? "found" : "compare") : "default" });
      });
      DEMO_E.forEach(([u, v]) => edges.push({ from: p + u, to: p + v, state: p === "a" && M.includes(u + "-" + v) ? "active" : "default" }));
      labels.push({ id: p + "t", x: ox + 168, y: 18, text: title, cls: "strong" });
    });
    labels.push({ id: "n", x: 335, y: 250, text: "M 的邊兩兩不共用端點，最佳解在每條上至少要選 1 點 → |C*| ≥ |M| = 3" });
    return { width: 670, height: 268, nodes, edges, labels };
  });

  // 圖 3：蜘蛛圖：挑度數最大的點 vs 最佳解
  figure("vertex-cover-approx-spider", () => {
    const pos = [[60, 150], [150, 70], [240, 70], [150, 150], [240, 150], [150, 230], [240, 230]]; // (a) 的點 0 左邊留給「度數 3」
    const E = [[0, 1], [1, 2], [0, 3], [3, 4], [0, 5], [5, 6]];
    const nodes = [], edges = [], labels = [];
    [["a", 20, [0, 1, 3, 5], "(a) 度數最大優先：4 個", "found"], ["b", 340, [1, 3, 5], "(b) 最佳解：3 個", "compare"]].forEach(([p, ox, set, title, st]) => {
      pos.forEach(([x, y], i) => nodes.push({ id: p + i, label: String(i), x: x + ox, y, state: set.includes(i) ? st : "default" }));
      E.forEach(([u, v]) => edges.push({ from: p + u, to: p + v }));
      labels.push({ id: p + "t", x: ox + 150, y: 22, text: title, cls: "strong" });
    });
    labels.push({ id: "deg", x: 54, y: 150, text: "度數 3", anchor: "end" });
    return { width: 660, height: 275, nodes, edges, labels };
  });

  // 圖 4：Θ(log n) 的例子（k = 6）：右上 8 個點全被 greedy 選走，最佳解是下排 6 個點
  figure("vertex-cover-approx-log", () => {
    const k = 6, nodes = [], edges = [], labels = [];
    for (let i = 0; i < k; i++) nodes.push({ id: "L" + i, label: "L" + (i + 1), x: 95 + i * 90, y: 215, state: "compare" });
    let r = 0;
    for (let j = 2; j <= k; j++) {
      for (let g = 0; g < Math.floor(k / j); g++) {
        const id = "R" + r, x = 60 + r * 74;
        nodes.push({ id, label: String(j), x, y: 85, state: "active" });
        for (let t = 0; t < j; t++) edges.push({ from: id, to: "L" + (g * j + t), state: "muted" });
        r++;
      }
    }
    labels.push({ id: "t1", x: 320, y: 22, text: "上排：每個點標的是它的度數 j，greedy 由 j = 6 往下全選，共 8 個", cls: "strong" });
    labels.push({ id: "t2", x: 320, y: 48, text: "（上排 j 個點的度數永遠 ≥ 下排剩下的度數，所以無論怎麼 tie-break 都一樣）" });
    labels.push({ id: "t3", x: 320, y: 262, text: "下排 L1～L6 碰到每一條邊：最佳解只要 6 個", cls: "strong" });
    return { width: 640, height: 280, nodes, edges, labels };
  });

  // 圖 5：greedy set cover 的例子
  figure("vertex-cover-approx-set-cover", () => {
    const nodes = [], edges = [], labels = [];
    for (let i = 1; i <= 6; i++) nodes.push({ id: "x" + i, label: String(i), x: 70 + (i - 1) * 100, y: 60, state: "default" });
    const S = [["S1", [1, 2, 3], "found", "第 2 次：新蓋 1 個（3）"], ["S2", [4, 5, 6], "found", "第 3 次：新蓋 1 個（6）"], ["S3", [1, 2, 4, 5], "active", "第 1 次：新蓋 4 個"]];
    const SX = { S1: 170, S2: 470, S3: 320 };
    S.forEach(([id, els, st, note]) => {
      nodes.push({ id, label: id, x: SX[id], y: 185, shape: "box", w: 60, h: 36, state: st, sub: note });
      els.forEach((e) => edges.push({ from: id, to: "x" + e, state: st === "active" ? "active" : "muted" }));
    });
    labels.push({ id: "t", x: 320, y: 20, text: "greedy 選 S3、S1、S2 共 3 個；最佳解 {S1, S2} 只要 2 個", cls: "strong" });
    return { width: 640, height: 240, nodes, edges, labels };
  });

  // TSP 範例的點
  const TSP_DEMO = [[0, 0], [2, 0], [4, 1], [1, 2], [3, 3], [0, 4], [4, 4]];

  // 圖 6：MST、full walk 與捷徑
  figure("vertex-cover-approx-tsp-walk", () => {
    const P = (x, y, ox) => [ox + 50 + x * 58, 250 - y * 50];
    const parent = [-1, 0, 1, 0, 2, 3, 4], tour = [0, 1, 2, 4, 6, 3, 5];
    const nodes = [], edges = [], labels = [];
    [["a", 0], ["b", 340]].forEach(([p, ox]) => {
      TSP_DEMO.forEach(([x, y], i) => {
        const [sx, sy] = P(x, y, ox);
        nodes.push({ id: p + i, label: String(i), x: sx, y: sy, r: 16, state: p === "b" ? "visited" : "default" });
      });
    });
    parent.forEach((q, v) => { if (q >= 0) edges.push({ from: "a" + q, to: "a" + v, state: "found" }); });
    for (let i = 0; i < tour.length; i++) {
      const a = tour[i], b = tour[(i + 1) % tour.length];
      const shortcut = (a === 6 && b === 3) || (a === 5 && b === 0);
      edges.push({ from: "b" + a, to: "b" + b, directed: true, state: shortcut ? "new" : "active" });
    }
    labels.push({ id: "ta", x: 170, y: 16, text: "(a) MST T，c(T) = 12.36", cls: "strong" });
    labels.push({ id: "tb", x: 510, y: 16, text: "(b) 前序巡迴 H，c(H) = 17.73", cls: "strong" });
    labels.push({ id: "wa", x: 170, y: 290, text: "full walk：0 1 2 4 6 4 2 1 0 3 5 3 0" });
    labels.push({ id: "wb", x: 510, y: 290, text: "紫色是捷徑：6 → 3、5 → 0" });
    return { width: 680, height: 305, nodes, edges, labels };
  });

  /* ================= 動畫 1：APPROX-VERTEX-COVER ================= */
  register("vc-approx", function (root) {
    const ln = lnOf(CODE_VC);
    const player = new Player(root, {
      title: "APPROX-VERTEX-COVER 2-近似",
      width: 660, height: 380, code: CODE_VC, wide: true,
      legend: [["active", "挑出的邊（M）"], ["new", "剛加入 C"], ["found", "C 裡的點"], ["removed", "被一起蓋到的邊"], ["muted", "已刪除"], ["compare", "最佳解 C*"]],
    });
    const PRESETS = {
      "示範": "0-1 0-2 1-3 2-3 3-4 4-5 4-6 5-6",
      "蜘蛛圖": "0-1 1-2 0-3 3-4 0-5 5-6",
      "單一條邊": "0-1",
      "星狀": "0-1 0-2 0-3 0-4 0-5",
      "K3,3": "0-3 0-4 0-5 1-3 1-4 1-5 2-3 2-4 2-5",
    };
    let random = false, lastBase = null;

    function parse(s) {
      const toks = s.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return { err: "請輸入至少一條邊，格式例如 0-1 0-2 1-3" };
      if (toks.length > 20) return { err: `最多 20 條邊（目前 ${toks.length} 條），步驟才放得下` };
      const E = [], seen = new Set();
      let n = 0;
      for (const t of toks) {
        const m = /^(\d+)-(\d+)$/.exec(t);
        if (!m) return { err: `「${esc(t)}」看不懂：每條邊寫成 u-v，例如 2-5` };
        const u = +m[1], v = +m[2];
        if (u > 9 || v > 9) return { err: `「${esc(t)}」超出範圍：點的編號只能是 0～9（最多 10 個點）` };
        if (u === v) return { err: `「${esc(t)}」是自迴圈，vertex cover 只考慮兩端不同的邊` };
        const key = Math.min(u, v) + "-" + Math.max(u, v);
        if (seen.has(key)) return { err: `邊 ${key} 重複出現了` };
        seen.add(key);
        E.push([u, v]);
        n = Math.max(n, u + 1, v + 1);
      }
      return { n, E };
    }

    function optimal(n, E) {
      let best = (1 << n) - 1, bc = n;
      for (let s = 0; s < 1 << n; s++) {
        if (!E.every(([u, v]) => (s >> u & 1) || (s >> v & 1))) continue;
        let c = 0;
        for (let v = 0; v < n; v++) c += s >> v & 1;
        if (c < bc) { bc = c; best = s; }
      }
      const out = [];
      for (let v = 0; v < n; v++) if (best >> v & 1) out.push(v);
      return out;
    }

    const setStr = (a) => "{" + a.join(", ") + "}";
    const eStr = ([u, v]) => `(${u},${v})`;

    function run(n, E0) {
      const E = E0.slice();
      if (random) for (let i = E.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [E[i], E[j]] = [E[j], E[i]]; }
      const pos = [];
      for (let v = 0; v < n; v++) {
        const a = -Math.PI / 2 + (2 * Math.PI * v) / n;
        pos.push([195 + 145 * Math.cos(a), 195 + 150 * Math.sin(a)]);
      }
      const inC = new Array(n).fill(false), fresh = new Set();
      const est = E.map(() => "default");                    // 每條邊目前的狀態
      const M = [];
      const r = new Recorder();

      function frame(caption, line, opt = {}) {
        const nodes = pos.map(([x, y], v) => ({
          id: "v" + v, label: String(v), x, y,
          state: opt.nodeState ? opt.nodeState(v) : fresh.has(v) ? "new" : inC[v] ? "found" : opt.hl && opt.hl.includes(v) ? "compare" : "default",
        }));
        const edges = E.map(([u, v], i) => ({ from: "v" + Math.min(u, v), to: "v" + Math.max(u, v), state: opt.edgeState ? opt.edgeState(i) : est[i], dashed: opt.dash === i }));
        const C = []; for (let v = 0; v < n; v++) if (inC[v]) C.push(v);
        const left = est.filter((s) => s === "default").length;
        const labels = [
          { id: "lc", x: 400, y: 36, text: "覆蓋 C", cls: "title", anchor: "start" },
          { id: "vc", x: 400, y: 60, text: C.length ? setStr(C) : "{ }", cls: "strong", anchor: "start" },
          { id: "lm", x: 400, y: 100, text: "挑出的邊 M", cls: "title", anchor: "start" },
          { id: "vm1", x: 400, y: 124, text: M.length ? M.slice(0, 3).map(eStr).join(" ") : "（還沒有）", cls: "strong", anchor: "start" },
          { id: "vm2", x: 400, y: 146, text: M.slice(3).map(eStr).join(" "), cls: "strong", anchor: "start" },
          { id: "ll", x: 400, y: 186, text: `還沒被蓋到的邊：${left} 條`, anchor: "start" },
        ].concat(opt.extra || []);
        return { nodes, edges, labels, caption, line };
      }

      const order = E.map(eStr).join(" ");
      r.push(frame(`圖有 ${n} 個點、${E.length} 條邊，C 先清空。${random ? "隨機打亂後" : "依輸入順序"}一條一條檢查：${order}`, ln("for (int v = 0; v < n; v++) inC[v] = 0;")));
      E.forEach(([u, v], i) => {
        if (est[i] !== "default") {
          const who = inC[u] ? u : v;
          r.push(frame(`邊 ${eStr([u, v])}：點 ${who} 已經在 C 裡，這條邊早就被蓋到（等於已刪除），跳過`, ln("if (inC[u] || inC[v]) continue;"), { edgeState: (k) => (k === i ? "compare" : est[k]), dash: i }));
          return;
        }
        est[i] = "active";
        r.push(frame(`邊 ${eStr([u, v])}：${u}、${v} 都不在 C 裡，還沒被蓋到 → 挑這條邊`, [ln("int u = e[i].u"), ln("if (inC[u] || inC[v]) continue;")], { hl: [u, v] }));
        inC[u] = inC[v] = true; fresh.add(u); fresh.add(v); M.push([u, v]);
        const gone = [];
        E.forEach(([a, b], k) => { if (est[k] === "default" && (a === u || a === v || b === u || b === v)) { est[k] = "removed"; gone.push(eStr([a, b])); } });
        r.push(frame(`把 ${u}、${v} 兩個端點都加入 C（不管哪一個才是「對的」）。` + (gone.length ? `和它們相鄰的 ${gone.length} 條邊 ${gone.join(" ")} 也一起被蓋到，刪掉` : "沒有其他相鄰的邊要刪"), [ln("inC[u] = inC[v] = 1;"), ln("size += 2;")]));
        fresh.clear();
        est.forEach((s, k) => { if (s === "removed") est[k] = "muted"; });
      });
      const C = []; for (let v = 0; v < n; v++) if (inC[v]) C.push(v);
      r.push(frame(`所有邊都被蓋到了。C = ${setStr(C)}，大小 ${C.length} = 2 × |M|（每挑一條邊加 2 個點）`, ln("return size;")));
      const opt = optimal(n, E);
      const ratio = C.length / opt.length;
      r.push(frame(
        `窮舉 2^${n} = ${1 << n} 個子集合，最佳解 C* = ${setStr(opt)}（藍），大小 ${opt.length}。M 的 ${M.length} 條邊兩兩不共用端點，C* 在每條上至少要選一點，所以 |C*| ≥ |M| = ${M.length}；` +
          `近似解 |C| = 2|M| ≤ 2|C*|。這次比值 ${C.length}/${opt.length} = ${fmt(ratio)}` + (ratio === 2 ? "，剛好碰到上界 2" : "，沒有超過 2"),
        null,
        {
          nodeState: (v) => (opt.includes(v) ? "compare" : "default"),
          edgeState: (k) => (est[k] === "active" ? "active" : "muted"),
          extra: [
            { id: "lr", x: 400, y: 226, text: "比較", cls: "title", anchor: "start" },
            { id: "r1", x: 400, y: 250, text: `近似 |C| = ${C.length}`, cls: "strong", anchor: "start" },
            { id: "r2", x: 400, y: 274, text: `最佳 |C*| = ${opt.length}`, cls: "strong", anchor: "start" },
            { id: "r3", x: 400, y: 298, text: `比值 = ${fmt(ratio)} ≤ 2`, cls: "strong", anchor: "start" },
            { id: "r4", x: 400, y: 326, text: `下界：|M| = ${M.length} ≤ |C*|`, anchor: "start" },
          ],
        }));
      lastBase = { nodes: pos.map(([x, y], v) => ({ id: "v" + v, label: String(v), x, y })), edges: E.map(([u, v]) => ({ from: "v" + Math.min(u, v), to: "v" + Math.max(u, v) })) };
      return r.frames;
    }

    function fail(msg) {
      player.load([Object.assign({}, lastBase || {}, { caption: ALERT(msg), line: null })], { autoplay: false });
    }
    function go(autoplay = true) {
      const g = parse(inE.value);
      if (g.err) {
        inE.classList.add("is-error");
        setTimeout(() => inE.classList.remove("is-error"), 700);
        return fail(g.err);
      }
      player.load(run(g.n, g.E), { autoplay });
    }

    const inE = ui.input(player, { placeholder: "邊列表，例如 0-1 0-2 1-3", value: PRESETS["示範"], width: 250 });
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, "選邊：依輸入順序", () => {
      random = !random;
      modeBtn.textContent = random ? "選邊：隨機" : "選邊：依輸入順序";
      go();
    }, "ghost");
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inE.value = PRESETS[k]; go(); }, "ghost"));

    const g0 = parse(PRESETS["示範"]);
    const demo = run(g0.n, g0.E);
    demo[0].caption = iconHTML("play") + " 按播放看示範：" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* ================= 動畫 2：Metric TSP 的 MST 2-近似 ================= */
  register("tsp-approx", function (root) {
    const ln = lnOf(CODE_TSP);
    const player = new Player(root, {
      title: "Metric TSP 2-近似：MST + 前序走訪",
      width: 680, height: 380, code: CODE_TSP, wide: true,
      legend: [["new", "剛加入 MST"], ["found", "MST 的邊"], ["visited", "已走訪"], ["active", "巡迴 H"], ["compare", "最短巡迴 H*"]],
    });
    const PRESETS = {
      "示範": "0,0 2,0 4,1 1,2 3,3 0,4 4,4",
      "八個點": "1,1 3,0 5,1 4,3 2,3 0,4 5,5 2,5",
      "一直線": "0,0 9,0 3,0 6,0",
      "正方形": "0,0 6,0 6,6 0,6",
    };
    let lastBase = null;
    // 依點的範圍自動縮放，讓圖填滿左邊 40～420、上下 45～345 的區域（每單位最多 75）
    let SX = (x) => x, SY = (y) => y;
    function fit(P) {
      const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const s = Math.min(380 / Math.max(x1 - x0, 1), 300 / Math.max(y1 - y0, 1), 75);
      const cx = 230 - ((x0 + x1) / 2) * s, cy = 195 + ((y0 + y1) / 2) * s;
      SX = (x) => cx + x * s;
      SY = (y) => cy - y * s;
    }

    function parse(s) {
      const toks = s.trim().split(/\s+/).filter(Boolean);
      if (toks.length < 3) return { err: "至少要 3 個點，格式例如 0,0 2,0 4,1" };
      if (toks.length > 8) return { err: `最多 8 個點（目前 ${toks.length} 個），窮舉最短巡迴才跑得動` };
      const P = [], seen = new Set();
      for (const t of toks) {
        const m = /^(\d+),(\d+)$/.exec(t);
        if (!m) return { err: `「${esc(t)}」看不懂：每個點寫成 x,y（整數、中間不要空白），例如 3,4` };
        const x = +m[1], y = +m[2];
        if (x > 10 || y > 10) return { err: `「${esc(t)}」超出範圍：座標只能是 0～10` };
        if (seen.has(x + "," + y)) return { err: `點 (${x},${y}) 重複出現了` };
        seen.add(x + "," + y);
        P.push([x, y]);
      }
      return { P };
    }

    function run(P) {
      const n = P.length;
      fit(P);
      // 和 C 程式一樣用 sqrt(dx*dx + dy*dy)，同分時比較結果才會一致
      const w = P.map(([x1, y1]) => P.map(([x2, y2]) => Math.sqrt((x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2))));
      const key = new Array(n).fill(Infinity), inT = new Array(n).fill(false), parent = new Array(n).fill(-1);
      const r = new Recorder();
      let visited = new Set(), tourEdges = [], fresh = -1, phase = "prim", info = [];

      function frame(caption, line, opt = {}) {
        const nodes = P.map(([x, y], v) => ({
          id: "p" + v, label: String(v), x: SX(x), y: SY(y), r: 15,
          state: opt.nodeState ? opt.nodeState(v) : v === fresh ? "new" : phase === "walk" ? (visited.has(v) ? "visited" : "default") : inT[v] ? "found" : "default",
        }));
        const em = new Map();
        const put = (a, b, e) => em.set(a + "->" + b, Object.assign({ from: "p" + a, to: "p" + b }, e));
        if (!opt.hideTree) {
          for (let v = 0; v < n; v++) {
            if (parent[v] < 0) continue;
            if (inT[v]) put(parent[v], v, { state: phase === "prim" ? (v === fresh ? "new" : "found") : "muted", dashed: phase !== "prim" });
            else if (phase === "prim") put(parent[v], v, { state: "muted", dashed: true });   // 候選邊：目前 key[v] 的來源
          }
        }
        (opt.tour || tourEdges).forEach(([a, b, st]) => put(a, b, { state: st || "active", directed: !opt.undirected }));
        const labels = [{ id: "h0", x: 470, y: 30, text: opt.head || "", cls: "title", anchor: "start" }]
          .concat(info.map((t, i) => ({ id: "i" + i, x: 470, y: 56 + i * 26, text: t, cls: i % 2 ? "strong" : "", anchor: "start" })));
        return { nodes, edges: [...em.values()], labels, caption, line };
      }

      // (1) Prim
      key[0] = 0;
      r.push(frame(`${n} 個點、距離用歐氏距離（滿足三角不等式）。先以點 0 為根建 MST：key[0] = 0，其他點的 key = ∞`, ln("key[0] = 0;"), { head: "步驟 1：Prim 建 MST" }));
      let mst = 0;
      for (let k = 0; k < n; k++) {
        let u = -1;
        for (let v = 0; v < n; v++) if (!inT[v] && (u < 0 || key[v] < key[u])) u = v;
        inT[u] = true; fresh = u;
        const upd = [];
        for (let v = 0; v < n; v++) if (!inT[v] && w[u][v] < key[v]) { key[v] = w[u][v]; parent[v] = u; upd.push(`${v}（${fmt(key[v])}）`); }
        if (k > 0) mst += w[u][parent[u]];
        info = ["c(T) 目前", fmt(mst)];
        const head = k === 0 ? "點 0 先放進樹裡" : `不在樹上的點裡 key 最小的是 ${u}（key = ${fmt(w[u][parent[u]])}，來自點 ${parent[u]}）→ 邊 (${parent[u]},${u}) 加入 MST`;
        r.push(frame(head + (upd.length ? `。用 ${u} 更新 key 變小的點：${upd.join("、")}（虛線是目前的候選邊）` : "。沒有點的 key 變小"), [ln("inT[u] = 1;"), ln("if (!inT[v] && w[u][v] < key[v])")], { head: "步驟 1：Prim 建 MST" }));
      }
      fresh = -1;
      info = ["MST 總長 c(T)", fmt(mst), "2·c(T)", fmt(2 * mst)];
      r.push(frame(`MST 完成，c(T) = ${fmt(mst)}。把 T 的每條邊走兩次（full walk）長度剛好是 2·c(T) = ${fmt(2 * mst)}，它經過每個點，但會重複`, ln("primMST(n, w, parent);"), { head: "MST 完成" }));

      // (2) 前序走訪
      phase = "walk";
      const tour = [];
      (function pre(u) { tour.push(u); for (let v = 0; v < n; v++) if (parent[v] === u) pre(v); })(0);
      let len = 0;
      tour.forEach((v, i) => {
        visited.add(v); fresh = v;
        let cap;
        if (i === 0) cap = "前序走訪從根 0 開始，第一次到達就記到巡迴裡";
        else {
          const prev = tour[i - 1];
          len += w[prev][v];
          tourEdges.push([prev, v]);
          if (parent[v] === prev) cap = `${v} 是 ${prev} 的子節點，直接走過去（${fmt(w[prev][v])}），和 full walk 一樣`;
          else {
            const path = [prev];
            let x = prev;
            while (x !== parent[v]) { x = parent[x]; path.push(x); }
            path.push(v);
            cap = `full walk 要從 ${prev} 退回 ${path.slice(1, -1).join("、")} 再到 ${v}（${path.join(" → ")}），那些點都走過了 → 捷徑直接 ${prev} → ${v}（${fmt(w[prev][v])}）。三角不等式保證捷徑不會比繞路長`;
          }
        }
        info = ["MST 總長 c(T)", fmt(mst), "巡迴目前長度", fmt(len)];
        r.push(frame(cap, ln("tour[(*len)++] = u;"), { head: "步驟 2：前序走訪" }));
      });
      fresh = -1;
      const last = tour[n - 1];
      len += w[last][0];
      tourEdges.push([last, 0]);
      info = ["MST 總長 c(T)", fmt(mst), "巡迴長度 c(H)", fmt(len)];
      const back = [last];
      for (let x = last; x !== 0; ) { x = parent[x]; back.push(x); }
      r.push(frame(`最後從 ${last} 回到起點 0（${fmt(w[last][0])}）` + (back.length > 2 ? `：full walk 是 ${back.join(" → ")}，捷徑直接回 0` : "") + `。巡迴 H = ${tour.join(" → ")} → 0，c(H) = ${fmt(len)}`, ln("c += w[tour[i]][tour[(i + 1) % n]];"), { head: "步驟 3：連成巡迴" }));

      // (3) 和最佳解比較
      let best = Infinity, bestT = null;
      const rest = []; for (let v = 1; v < n; v++) rest.push(v);
      (function perm(k) {
        if (k === rest.length) {
          const t = [0].concat(rest);
          let c = 0; for (let i = 0; i < n; i++) c += w[t[i]][t[(i + 1) % n]];
          if (c < best - 1e-9) { best = c; bestT = t.slice(); }
          return;
        }
        for (let i = k; i < rest.length; i++) { [rest[k], rest[i]] = [rest[i], rest[k]]; perm(k + 1); [rest[k], rest[i]] = [rest[i], rest[k]]; }
      })(0);
      const ratio = len / best;
      info = ["c(T) ≤ c(H*)", `${fmt(mst)} ≤ ${fmt(best)}`, "c(H) ≤ 2·c(T)", `${fmt(len)} ≤ ${fmt(2 * mst)}`, "比值 c(H)/c(H*)", `${fmt(ratio)} ≤ 2`];
      const optEdges = bestT.map((a, i) => [a, bestT[(i + 1) % n], "compare"]);
      r.push(frame(
        `窮舉 ${rest.length}! 種順序，最短巡迴 H* = ${bestT.join(" → ")} → 0（藍），c(H*) = ${fmt(best)}。H* 拿掉一條邊就是一棵生成樹，所以 c(T) ≤ c(H*)；` +
          `又 c(H) ≤ 2·c(T)，合起來 c(H) ≤ 2·c(H*)。這次比值 ${fmt(len)} / ${fmt(best)} = ${fmt(ratio)}`,
        null, { head: "和最短巡迴比較", hideTree: true, tour: optEdges, undirected: true, nodeState: () => "compare" }));
      lastBase = { nodes: P.map(([x, y], v) => ({ id: "p" + v, label: String(v), x: SX(x), y: SY(y), r: 15 })) };
      return r.frames;
    }

    function fail(msg) {
      player.load([Object.assign({}, lastBase || {}, { caption: ALERT(msg), line: null })], { autoplay: false });
    }
    function go() {
      const g = parse(inP.value);
      if (g.err) {
        inP.classList.add("is-error");
        setTimeout(() => inP.classList.remove("is-error"), 700);
        return fail(g.err);
      }
      player.load(run(g.P));
    }
    const inP = ui.input(player, { placeholder: "點，例如 0,0 2,0 4,1", value: PRESETS["示範"], width: 250 });
    ui.button(player, "執行", go);
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { inP.value = PRESETS[k]; go(); }, "ghost"));
    const demo = run(parse(PRESETS["示範"]).P);
    demo[0].caption = iconHTML("play") + " 按播放看示範：" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });
})();
