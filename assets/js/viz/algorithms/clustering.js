/* =====================================================================
   Clustering（分群演算法）主題的視覺化
   - kmeans-run  : 輸入點座標與 k，逐步看 Lloyd 演算法「指派 → 更新」直到沒有點換群；
                   初始中心可切換「前 k 個點」（預設，和 C 程式一致）或 k-means++
   - kruskal-k   : 同樣的輸入格式，single linkage = Kruskal 加邊到剩 k 群就停，
                   最後顯示 spacing（下一條跨群的邊）
   - 靜態圖：clustering-intro、clustering-local-opt、clustering-linkage、
             clustering-dendrogram、clustering-mst-cut
   分組一律用分組色 tone g1～g6（CLAUDE.md 9.4），狀態色只表示狀態
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/clustering.c 原封不動取出
  const CODE_KM = [
    "int assignStep(const Point p[], int n, const Point c[], int k, int label[]) {",
    "  int changed = 0;",
    "  for (int i = 0; i < n; i++) {",
    "    int best = 0;",
    "    for (int j = 1; j < k; j++)",
    "      if (dist2(p[i], c[j]) < dist2(p[i], c[best])) best = j;   /* 平手留給編號小的中心 */",
    "    if (label[i] != best) { label[i] = best; changed++; }",
    "  }",
    "  return changed;                            /* 這一輪有幾個點換群 */",
    "}",
    "",
    "void updateStep(const Point p[], int n, Point c[], int k, const int label[]) {",
    "  for (int j = 0; j < k; j++) {",
    "    double sx = 0, sy = 0;",
    "    int cnt = 0;",
    "    for (int i = 0; i < n; i++)",
    "      if (label[i] == j) { sx += p[i].x; sy += p[i].y; cnt++; }",
    "    if (cnt > 0) { c[j].x = sx / cnt; c[j].y = sy / cnt; }   /* 中心移到成員平均；空群留在原地 */",
    "  }",
    "}",
    "",
    "void initPlusPlus(const Point p[], int n, Point c[], int k) {",
    "  double d[MAXN];",
    "  c[0] = p[rand() % n];                      /* 第一個中心：均勻隨機挑一個點 */",
    "  for (int j = 1; j < k; j++) {",
    "    double total = 0;",
    "    for (int i = 0; i < n; i++) {",
    "      d[i] = dist2(p[i], c[0]);",
    "      for (int t = 1; t < j; t++)",
    "        if (dist2(p[i], c[t]) < d[i]) d[i] = dist2(p[i], c[t]);",
    "      total += d[i];                         /* d[i] = D(x)^2：到最近的已選中心的距離平方 */",
    "    }",
    "    double r = (double)rand() / RAND_MAX * total;",
    "    int pick = n - 1;",
    "    for (int i = 0; i < n; i++) {",
    "      if (d[i] > 0 && r <= d[i]) { pick = i; break; }   /* 被挑中的機率 = D(x)^2 / total */",
    "      r -= d[i];",
    "    }",
    "    c[j] = p[pick];",
    "  }",
    "}",
    "",
    "int kmeans(const Point p[], int n, Point c[], int k, int label[], int usePP, int maxIter) {",
    "  if (usePP) initPlusPlus(p, n, c, k);",
    "  else for (int j = 0; j < k; j++) c[j] = p[j];         /* 預設：前 k 個點當初始中心 */",
    "  for (int i = 0; i < n; i++) label[i] = -1;",
    "  for (int it = 1; it <= maxIter; it++) {",
    "    if (assignStep(p, n, c, k, label) == 0) return it;  /* 沒有點換群：收斂 */",
    "    updateStep(p, n, c, k, label);",
    "  }",
    "  return maxIter;",
    "}"
  ];
  const CODE_KR = [
    "int find(int x) {",
    "  return parent[x] == x ? x : (parent[x] = find(parent[x]));   /* 路徑壓縮 */",
    "}",
    "",
    "double kClustering(const Point p[], int n, int k, int label[]) {",
    "  static Edge e[MAXN * MAXN];",
    "  int m = 0, groups = n;",
    "  double spacing = 0;",
    "  for (int i = 0; i < n; i++)",
    "    for (int j = i + 1; j < n; j++)",
    "      e[m++] = (Edge){ i, j, sqrt(dist2(p[i], p[j])) };",
    "  qsort(e, m, sizeof(Edge), cmpEdge);        /* 所有點對的距離由小到大 */",
    "  for (int i = 0; i < n; i++) parent[i] = i;",
    "  for (int t = 0; t < m; t++) {",
    "    int ru = find(e[t].u), rv = find(e[t].v);",
    "    if (ru == rv) continue;                  /* 已在同一群：加了會成環，跳過 */",
    "    if (groups == k) { spacing = e[t].w; break; }   /* 已剩 k 群：這條就是群間最短距離 */",
    "    parent[ru] = rv;                         /* 合併兩群 */",
    "    groups--;",
    "  }",
    "  for (int i = 0; i < n; i++) label[i] = find(i);",
    "  return spacing;",
    "}"
  ];
  const lnM = (s) => CODE_KM.findIndex((l) => l.includes(s)) + 1;
  const lnR = (s) => CODE_KR.findIndex((l) => l.includes(s)) + 1;
  const LM = {
    initFirst: lnM("else for (int j = 0; j < k; j++) c[j] = p[j];"), initPP: lnM("if (usePP) initPlusPlus(p, n, c, k);"),
    ppFirst: lnM("c[0] = p[rand() % n];"), ppD2: lnM("total += d[i];"), ppPick: lnM("被挑中的機率"),
    best: lnM("if (dist2(p[i], c[j]) < dist2(p[i], c[best])) best = j;"), change: lnM("if (label[i] != best)"),
    conv: lnM("if (assignStep(p, n, c, k, label) == 0) return it;"), mean: lnM("if (cnt > 0) { c[j].x"),
    upd: lnM("updateStep(p, n, c, k, label);"),
  };
  const LR = {
    sort: lnR("qsort(e, m, sizeof(Edge), cmpEdge);"), init: lnR("for (int i = 0; i < n; i++) parent[i] = i;"),
    skip: lnR("if (ru == rv) continue;"), stop: lnR("if (groups == k) { spacing = e[t].w; break; }"),
    merge: lnR("parent[ru] = rv;"), dec: lnR("groups--;"), label: lnR("for (int i = 0; i < n; i++) label[i] = find(i);"),
  };

  const GT = (i) => "g" + ((i % 6) + 1);           // 第 i 群的分組色
  const XMAX = 30, YMAX = 18, S = 18, X0 = 50, Y0 = 340;   // 座標 0～30 × 0～18，每單位 18px（x、y 同比例，距離看起來才準）
  const X = (x) => X0 + x * S, Y = (y) => Y0 - y * S;
  const W = 640, H = 400, PR = 10, MAXN = 20;
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const f2 = (v) => (Math.round(v * 100) / 100).toString();
  const pt = (p) => `(${f1(p[0])}, ${f1(p[1])})`;
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

  // 座標刻度（每張圖共用）
  function axisLabels() {
    const L = [];
    [0, 10, 20, 30].forEach((v) => L.push({ id: "ax" + v, x: X(v), y: Y0 + 20, text: String(v) }));
    [0, 6, 12, 18].forEach((v) => L.push({ id: "ay" + v, x: X0 - 22, y: Y(v), text: String(v), anchor: "end" }));
    return L;
  }

  // 解析「x,y x,y …」；成功回傳點陣列，失敗回傳錯誤字串
  function parsePoints(text) {
    const toks = text.trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return "請輸入點座標，格式像「3,3 5,2 22,3」（x,y 用逗號，點和點之間用空白）。";
    if (toks.length > MAXN) return `最多 ${MAXN} 個點（畫面放得下、步驟不會太多），目前有 ${toks.length} 個。`;
    const P = [], seen = new Set();
    for (const t of toks) {
      const m = /^(\d+),(\d+)$/.exec(t);
      if (!m) return `「${esc(t)}」格式不對：每個點寫成「x,y」，x、y 都是非負整數，例如 3,5。`;
      const x = +m[1], y = +m[2];
      if (x > XMAX || y > YMAX) return `「${esc(t)}」超出範圍：x 要在 0～${XMAX}、y 要在 0～${YMAX} 之間。`;
      if (seen.has(x + "," + y)) return `點 (${x}, ${y}) 重複了。重複的點會疊在一起看不出來，請拿掉一個。`;
      seen.add(x + "," + y);
      P.push([x, y]);
    }
    return P;
  }
  function errorCaption(player, msg) {
    player.pause();
    player.caption.innerHTML = `${iconHTML("alert")} ${msg}`;
  }

  // ===================================================================
  // k-means
  // ===================================================================
  const KM_PRESET = {
    blobs: { text: "3,3 5,2 22,3 6,5 4,6 25,2 26,5 23,6 12,13 15,12 16,15 13,16", k: 3 },
    blobsBad: { text: "3,3 5,2 12,13 6,5 4,6 22,3 25,2 26,5 23,6 15,12 16,15 13,16", k: 3 },
    rect: { text: "3,3 4,14 5,4 3,15 26,3 28,4 27,14 25,15", k: 2 },
  };

  function kmeansFrames(P, k, usePP) {
    const n = P.length, r = new Recorder();
    let C = [], label = new Array(n).fill(-1), centerState = new Array(k).fill("active");
    const sseOf = () => P.reduce((s, p, i) => s + d2(p, C[label[i]]), 0);

    function frame(caption, line, o = {}) {
      const nodes = P.map((p, i) => ({
        id: "p" + i, x: X(p[0]), y: Y(p[1]), r: PR, label: "",
        tone: label[i] >= 0 ? GT(label[i]) : undefined,
        state: (o.hi && o.hi.has(i)) ? "active" : (label[i] >= 0 ? "default" : "muted"),
      }));
      C.forEach((c, j) => nodes.push({ id: "c" + j, shape: "box", w: 30, h: 24, x: X(c[0]), y: Y(c[1]), label: "C" + (j + 1), tone: GT(j), state: centerState[j] }));
      const edges = o.lines ? P.map((p, i) => ({ from: "p" + i, to: "c" + label[i] })) : [];
      const labels = axisLabels();
      if (o.info) labels.push({ id: "info", x: 8, y: H - 14, text: o.info, anchor: "start", cls: "strong" });
      r.push({ nodes, edges, labels, caption, line });
    }

    // ---- 初始化 ----
    if (!usePP) {
      C = P.slice(0, k).map((p) => p.slice());
      frame(`初始化：取<b>前 ${k} 個點</b>當初始中心 ${C.map((c, j) => `C${j + 1} = ${pt(c)}`).join("、")}。中心放在哪裡會影響最後停在哪個解。`, LM.initFirst, { info: "初始化" });
    } else {
      const first = Math.floor(Math.random() * n);
      C = [P[first].slice()];
      centerState = ["active"];
      frame(`k-means++ 第 1 個中心：從 ${n} 個點裡<b>均勻隨機</b>挑一個，這次挑到 ${pt(P[first])} 當 C1。`, LM.ppFirst, { info: "k-means++ 初始化" });
      for (let j = 1; j < k; j++) {
        const D = P.map((p) => Math.min(...C.map((c) => d2(p, c))));
        const total = D.reduce((a, b) => a + b, 0);
        let rr = Math.random() * total, pick = n - 1;
        for (let i = 0; i < n; i++) { if (D[i] > 0 && rr <= D[i]) { pick = i; break; } rr -= D[i]; }
        const top = D.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 3)
          .map(([v, i]) => `${pt(P[i])} 的 D² = ${f1(v)}，機率 ${Math.round((v / total) * 100)}%`).join("；");
        C.push(P[pick].slice());
        centerState = C.map((_, t) => (t === j ? "active" : "default"));
        frame(`挑 C${j + 1}：每點的 D(x)² = 到最近已選中心的距離平方，總和 ${f1(total)}。離現有中心越遠越容易被挑（${top}）。這次抽中 ${pt(P[pick])}，機率 ${Math.round((D[pick] / total) * 100)}%。`, LM.ppPick, { info: "k-means++ 初始化" });
      }
      centerState = new Array(k).fill("active");
    }

    // ---- Lloyd 迴圈 ----
    const MAXIT = 20;
    for (let it = 1; it <= MAXIT; it++) {
      const before = label.slice(), hi = new Set();
      let changed = 0;
      P.forEach((p, i) => {
        let best = 0;
        for (let j = 1; j < k; j++) if (d2(p, C[j]) < d2(p, C[best])) best = j;   // 平手留給編號小的中心，和 C 程式一致
        if (label[i] !== best) { label[i] = best; changed++; hi.add(i); }
      });
      centerState = new Array(k).fill("default");
      const s1 = sseOf();
      if (changed === 0) {
        centerState = new Array(k).fill("found");
        frame(`第 ${it} 輪指派：<b>沒有任何點換群</b> → 收斂，停止。最後 SSE = ${f2(s1)}。這只是<b>局部最佳</b>：換個初始中心可能停在不同（甚至更好）的解。`, LM.conv, { lines: true, info: `第 ${it} 輪：收斂，SSE = ${f2(s1)}` });
        return r.frames;
      }
      let why;
      if (it === 1) {
        const ex = P.findIndex((p, i) => i >= k) >= 0 ? k : 0, p = P[ex];
        why = `例如 ${pt(p)}：${C.map((c, j) => `到 C${j + 1} 距離² = ${f1(d2(p, c))}`).join("、")}，最近的是 C${label[ex] + 1}。`;
      } else {
        const sw = [...hi].slice(0, 3).map((i) => `${pt(P[i])} 從 C${before[i] + 1} 換到 C${label[i] + 1}`).join("、");
        why = `換群的點（橘框）：${sw}${hi.size > 3 ? " 等" : ""}，因為新中心離它們更近。`;
      }
      frame(`第 ${it} 輪<b>指派</b>：中心固定，每個點分到距離最近的中心（顏色 = 所屬的群），${changed} 個點換群。${why} 指派後 SSE = ${f2(s1)}。`, [LM.best, LM.change], { lines: true, hi: it === 1 ? null : hi, info: `第 ${it} 輪：指派後 SSE = ${f2(s1)}` });

      const old = C.map((c) => c.slice()), empty = [];
      for (let j = 0; j < k; j++) {
        const m = P.filter((_, i) => label[i] === j);
        if (m.length) C[j] = [m.reduce((a, q) => a + q[0], 0) / m.length, m.reduce((a, q) => a + q[1], 0) / m.length];
        else empty.push(j);
      }
      centerState = C.map((c, j) => (c[0] !== old[j][0] || c[1] !== old[j][1] ? "active" : "default"));
      const s2 = sseOf();
      const moved = C.map((c, j) => `C${j + 1} → ${pt(c)}`).join("、");
      const emp = empty.length ? ` ${empty.map((j) => "C" + (j + 1)).join("、")} 沒有成員（空群），留在原地。` : "";
      frame(`第 ${it} 輪<b>更新</b>：分組固定，每個中心移到自己群成員的<b>平均</b>（${moved}）。平均是讓群內距離平方和最小的位置，所以 SSE 從 ${f2(s1)} 降到 ${f2(s2)}。${emp}`, [LM.upd, LM.mean], { lines: true, info: `第 ${it} 輪：更新後 SSE = ${f2(s2)}` });
    }
    r.frames[r.frames.length - 1].caption += `（已跑 ${MAXIT} 輪，先停在這裡）`;
    return r.frames;
  }

  register("kmeans-run", function (root) {
    const player = new Player(root, {
      title: "k-means Lloyd 演算法逐步執行",
      width: W, height: H, code: CODE_KM,
      legend: [["g1", "第 1 群"], ["g2", "第 2 群"], ["g3", "第 3 群"], ["g4", "第 4 群"], ["g5", "第 5 群"], ["g6", "第 6 群"], ["muted", "還沒分群"], ["active", "剛移動的中心／剛換群的點"], ["found", "收斂"]],
    });
    let usePP = false;
    const inp = ui.input(player, { value: KM_PRESET.blobs.text, width: 250, placeholder: "x,y x,y …" });
    const kin = ui.input(player, { value: "3", width: 44, placeholder: "k" });
    function run() {
      const P = parsePoints(inp.value);
      if (typeof P === "string") return errorCaption(player, P);
      const k = ui.int(kin, { min: 1, max: 6 });
      if (k === null) return errorCaption(player, "k 要是 1～6 的整數（分組色只有 6 種）。");
      if (k > P.length) { ui.int(kin, { min: 1, max: 0 }); return errorCaption(player, `k = ${k} 比點數 ${P.length} 還多，至少要有 k 個點才能各當一個初始中心。`); }
      player.load(kmeansFrames(P, k, usePP));
    }
    ui.button(player, "執行 k-means", run);
    const tog = ui.button(player, "初始：前 k 個點", () => {
      usePP = !usePP;
      tog.textContent = usePP ? "初始：k-means++" : "初始：前 k 個點";
      run();
    }, "ghost");
    const preset = (key) => () => { inp.value = KM_PRESET[key].text; kin.value = String(KM_PRESET[key].k); run(); };
    ui.button(player, "三團", preset("blobs"), "ghost");
    ui.button(player, "三團（壞初始）", preset("blobsBad"), "ghost");
    ui.button(player, "長方形（局部最佳）", preset("rect"), "ghost");

    const demo = kmeansFrames(parsePoints(KM_PRESET.blobs.text), 3, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：12 個點分成 3 群，初始中心是前 3 個點（兩個在左下、一個在右下），要跑 5 輪才分對。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // Kruskal 停在 k 群（single linkage）
  // ===================================================================
  const KR_PRESET = {
    blobs: { text: KM_PRESET.blobs.text, k: 3 },
    chain: { text: "2,8 4,10 3,12 5,8 8,10 11,10 14,10 17,10 20,10 23,10 26,8 25,12 27,10 28,13 15,2", k: 2 },
  };

  function kruskalFrames(P, k) {
    const n = P.length, r = new Recorder();
    const E = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) E.push({ u: i, v: j, w: Math.sqrt(d2(P[i], P[j])) });
    E.sort((a, b) => a.w - b.w);
    const parent = P.map((_, i) => i);
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const tree = [];
    let groups = n, skipped = 0, spacingEdge = null, done = false;

    function frame(caption, line, o = {}) {
      const comp = o.color ? (() => { const ids = {}; let c = 0; return P.map((_, i) => { const rt = find(i); if (!(rt in ids)) ids[rt] = c++; return ids[rt]; }); })() : null;
      const nodes = P.map((p, i) => ({ id: "p" + i, x: X(p[0]), y: Y(p[1]), r: PR, label: "",
        tone: comp ? GT(comp[i]) : undefined, state: o.hi && o.hi.includes(i) ? "compare" : "default" }));
      const edges = tree.map((e, t) => ({ from: "p" + e.u, to: "p" + e.v,
        state: comp ? "default" : (t === tree.length - 1 && o.newest ? "new" : "found"), tone: comp ? GT(comp[e.u]) : undefined }));
      if (spacingEdge) edges.push({ from: "p" + spacingEdge.u, to: "p" + spacingEdge.v, state: "removed", dashed: true });
      const labels = axisLabels();
      labels.push({ id: "info", x: 8, y: H - 14, text: o.info || `目前 ${groups} 群`, anchor: "start", cls: "strong" });
      r.push({ nodes, edges, labels, caption, line });
    }

    frame(`每個點先自成一群，共 ${n} 群。把所有點對的距離由小到大排好（共 ${E.length} 條），從最短的開始看。目標：剩 <b>${k} 群</b>就停。`, [LR.sort, LR.init]);
    for (const e of E) {
      const ru = find(e.u), rv = find(e.v);
      if (ru === rv) { skipped++; continue; }
      const sk = skipped ? `（中間跳過 ${skipped} 條：兩端已經同群，加了會成環）` : "";
      skipped = 0;
      if (groups === k) {
        spacingEdge = e;
        frame(`已經剩 ${k} 群。下一條跨群的距離是 ${pt(P[e.u])}–${pt(P[e.v])} = <b>${f2(e.w)}</b>${sk}：這就是 <b>spacing</b>（不同群之間最近的距離），不加它，停止。`, LR.stop, { hi: [e.u, e.v], info: `spacing = ${f2(e.w)}` });
        done = true;
        break;
      }
      parent[ru] = rv;
      groups--;
      tree.push(e);
      frame(`${pt(P[e.u])}–${pt(P[e.v])} = ${f2(e.w)}${sk}：兩端在不同群 → 合併（這也是 Kruskal 會收進 MST 的邊），剩 ${groups} 群。`, [LR.merge, LR.dec], { hi: [e.u, e.v], newest: true });
    }
    if (!done && groups === k) frame(`所有點已經在同一群（k = 1），沒有跨群的邊，spacing 沒有定義。`, LR.label, { info: "1 群" });
    frame(`結果：${k} 群（顏色 = 群）。收進來的 ${tree.length} 條邊 = MST 刪掉最長的 ${k - 1} 條${spacingEdge ? `；紅色虛線是刪掉的邊裡最短的一條，長度 ${f2(spacingEdge.w)} 就是 spacing` : ""}。在所有分成 ${k} 群的方法裡，這個分法的 spacing 最大。`, LR.label, { color: true, info: spacingEdge ? `${k} 群，spacing = ${f2(spacingEdge.w)}` : `${k} 群` });
    return r.frames;
  }

  register("kruskal-k", function (root) {
    const player = new Player(root, {
      title: "Single Linkage 單一連結：Kruskal 停在 k 群",
      width: W, height: H, code: CODE_KR,
      legend: [["found", "已收的邊"], ["new", "剛收的邊"], ["compare", "這條邊的兩端"], ["removed", "spacing（不收）"], ["g1", "第 1 群"], ["g2", "第 2 群"], ["g3", "第 3 群"], ["g4", "第 4 群"], ["g5", "第 5 群"], ["g6", "第 6 群"]],
    });
    const inp = ui.input(player, { value: KR_PRESET.blobs.text, width: 250, placeholder: "x,y x,y …" });
    const kin = ui.input(player, { value: "3", width: 44, placeholder: "k" });
    function run() {
      const P = parsePoints(inp.value);
      if (typeof P === "string") return errorCaption(player, P);
      const k = ui.int(kin, { min: 1, max: 6 });
      if (k === null) return errorCaption(player, "k 要是 1～6 的整數（分組色只有 6 種）。");
      if (k > P.length) { ui.int(kin, { min: 1, max: 0 }); return errorCaption(player, `k = ${k} 比點數 ${P.length} 還多，分不出 ${k} 群。`); }
      player.load(kruskalFrames(P, k));
    }
    ui.button(player, "執行到 k 群", run);
    const preset = (key) => () => { inp.value = KR_PRESET[key].text; kin.value = String(KR_PRESET[key].k); run(); };
    ui.button(player, "三團", preset("blobs"), "ghost");
    ui.button(player, "長鏈（chaining）", preset("chain"), "ghost");
    const demo = kruskalFrames(parsePoints(KR_PRESET.blobs.text), 3);
    demo[0].caption = iconHTML("play") + " 按播放看示範：和 k-means 動畫同樣的 12 個點，用 Kruskal 加邊到剩 3 群。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  const BLOBS = KM_PRESET.blobs.text.split(" ").map((t) => t.split(",").map(Number));
  const BLOB_LAB = [0, 0, 2, 0, 0, 2, 2, 2, 1, 1, 1, 1];        // 程式驗算的最佳分法（SSE = 55）
  const BLOB_C = [[4.5, 4], [14, 14], [24, 4]];

  figure("clustering-intro", () => {
    const nodes = BLOBS.map((p, i) => ({ id: "p" + i, x: X(p[0]), y: Y(p[1]) - 10, r: PR, label: "", tone: GT(BLOB_LAB[i]) }));
    BLOB_C.forEach((c, j) => nodes.push({ id: "c" + j, shape: "box", w: 30, h: 24, x: X(c[0]), y: Y(c[1]) - 10, label: "C" + (j + 1), tone: GT(j) }));
    const edges = BLOBS.map((p, i) => ({ from: "p" + i, to: "c" + BLOB_LAB[i] }));
    return {
      width: W, height: 360, nodes, edges,
      labels: [
        { id: "a", x: X(4.5), y: Y(0) + 14, text: "群內：點彼此靠近" },
        { id: "b", x: X(24), y: Y(0) + 14, text: "C3 = 群成員的平均" },
        { id: "c", x: X(14), y: Y(9.6), text: "群間：距離大", cls: "strong" },
        { id: "d", x: X(25.5), y: Y(14), text: "SSE = 55（最佳）", cls: "strong" },
      ],
    };
  });

  figure("clustering-local-opt", () => {
    const R = KM_PRESET.rect.text.split(" ").map((t) => t.split(",").map(Number));
    const s = 10, nodes = [], edges = [], labels = [];
    const panels = [
      { ox: 15, lab: [0, 0, 0, 0, 1, 1, 1, 1], C: [[3.75, 9], [26.5, 9]], title: "(a) 左右切 SSE = 251.75（最佳）" },
      { ox: 335, lab: [0, 1, 0, 1, 0, 0, 1, 1], C: [[15.5, 3.5], [14.75, 14.5]], title: "(b) 上下切 SSE = 1043.75" },
    ];
    panels.forEach((pn, k) => {
      const px = (x) => pn.ox + x * s, py = (y) => 210 - y * s;
      R.forEach((p, i) => nodes.push({ id: `p${k}-${i}`, x: px(p[0]), y: py(p[1]), r: 7, label: "", tone: GT(pn.lab[i]) }));
      pn.C.forEach((c, j) => nodes.push({ id: `c${k}-${j}`, shape: "box", w: 28, h: 22, x: px(c[0]), y: py(c[1]), label: "C" + (j + 1), tone: GT(j), state: k === 1 ? "removed" : "found" }));
      R.forEach((p, i) => edges.push({ from: `p${k}-${i}`, to: `c${k}-${pn.lab[i]}` }));
      labels.push({ id: "t" + k, x: pn.ox + 150, y: 22, text: pn.title, cls: "strong" });
    });
    labels.push({ id: "n", x: 320, y: 238, text: "(b) 每個點離自己的中心都比離另一個中心近，指派不會再變，k-means 就停在這裡" });
    return { width: 640, height: 256, nodes, edges, labels };
  });

  figure("clustering-linkage", () => {
    const A = [[40, 130], [90, 70], [110, 170]], B = [[270, 110], [330, 60], [360, 170]];
    const nodes = [];
    A.forEach((p, i) => nodes.push({ id: "a" + i, x: p[0], y: p[1], r: 14, label: "a" + (i + 1), tone: "g1" }));
    B.forEach((p, i) => nodes.push({ id: "b" + i, x: p[0], y: p[1], r: 14, label: "b" + (i + 1), tone: "g2" }));
    const edges = [];
    A.forEach((_, i) => B.forEach((_, j) => edges.push({ from: "a" + i, to: "b" + j, state: "muted", dashed: true })));
    const fix = (i, j, st) => { const e = edges.find((x) => x.from === "a" + i && x.to === "b" + j); e.state = st; e.dashed = false; };
    fix(1, 0, "found");    // a2–b1 最近
    fix(0, 2, "removed");  // a1–b3 最遠
    return {
      width: 640, height: 240, nodes, edges,
      labels: [
        { id: "A", x: 75, y: 215, text: "群 A", cls: "strong" }, { id: "B", x: 320, y: 215, text: "群 B", cls: "strong" },
        { id: "s", x: 405, y: 70, text: "single：最近的一對（綠）", anchor: "start" },
        { id: "c", x: 405, y: 110, text: "complete：最遠的一對（紅）", anchor: "start" },
        { id: "v", x: 405, y: 150, text: "average：9 對虛線的平均", anchor: "start" },
      ],
    };
  });

  // 樹狀圖（dendrogram）：用極小的節點當轉角，邊畫出直角折線
  figure("clustering-dendrogram", () => {
    const nodes = [], edges = [], labels = [];
    const base = 205, u = 16;   // 高度 1 = 16px
    function dendro(ox, order, merges, tag, title) {
      const pos = {};
      order.forEach((c, i) => { pos[c] = { x: ox + 30 + i * 52, h: 0, id: `${tag}${c}` }; nodes.push({ id: `${tag}${c}`, x: pos[c].x, y: base + 16, r: 13, label: c }); });
      merges.forEach(([a, b, h], t) => {
        const A = pos[a], B = pos[b], y = base - h * u, id = `${tag}m${t}`;
        const ca = id + "a", cb = id + "b";
        nodes.push({ id: ca, x: A.x, y, r: 1, state: "muted", label: "" }, { id: cb, x: B.x, y, r: 1, state: "muted", label: "" });
        edges.push({ from: A.id, to: ca }, { from: B.id, to: cb }, { from: ca, to: cb });
        const mid = { x: (A.x + B.x) / 2, h, id: id + "m" };
        nodes.push({ id: mid.id, x: mid.x, y, r: 1, state: "muted", label: "" });
        labels.push({ id: id + "t", x: B.x + 8, y: y - 9, text: String(h), anchor: "start", cls: "strong" });
        pos[a + b] = mid;
      });
      labels.push({ id: tag + "T", x: ox + 135, y: 20, text: title, cls: "strong" });
    }
    dendro(20, ["e", "a", "c", "b", "d"], [["e", "a", 1], ["ea", "c", 2], ["eac", "b", 3], ["eacb", "d", 5]], "s", "(a) single linkage");
    dendro(340, ["a", "e", "d", "b", "c"], [["a", "e", 1], ["b", "c", 4], ["ae", "d", 7], ["aed", "bc", 10]], "c", "(b) complete linkage");
    return { width: 640, height: 250, nodes, edges, labels };
  });

  figure("clustering-mst-cut", () => {
    const P = [[2, 2], [4, 3], [3, 5], [9, 4], [11, 5], [10, 2], [17, 9], [19, 8]];
    const s = 28, px = (x) => 40 + x * s, py = (y) => 290 - y * s;
    const n = P.length, inT = [0], E = [];
    const dist = (i, j) => Math.sqrt(d2(P[i], P[j]));
    while (inT.length < n) {          // Prim 求 MST（完全圖）
      let best = null;
      inT.forEach((i) => P.forEach((_, j) => { if (!inT.includes(j) && (!best || dist(i, j) < best.w)) best = { u: i, v: j, w: dist(i, j) }; }));
      inT.push(best.v); E.push(best);
    }
    const sorted = E.slice().sort((a, b) => b.w - a.w), cut = new Set(sorted.slice(0, 2));   // k = 3：刪最長的 2 條
    const lab = [0, 0, 0, 1, 1, 1, 2, 2];
    const nodes = P.map((p, i) => ({ id: "p" + i, x: px(p[0]), y: py(p[1]), r: 12, label: "", tone: GT(lab[i]) }));
    const edges = E.map((e) => cut.has(e) ? { from: "p" + e.u, to: "p" + e.v, state: "removed", dashed: true } : { from: "p" + e.u, to: "p" + e.v, tone: GT(lab[e.u]) });
    const labels = E.map((e, t) => {      // 長度標在邊中點的法線方向 16px，避免壓到邊和節點
      const x1 = px(P[e.u][0]), y1 = py(P[e.u][1]), x2 = px(P[e.v][0]), y2 = py(P[e.v][1]);
      const L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L, ny = (x2 - x1) / L, sg = ny > 0 ? -1 : 1;   // 一律往上方偏
      return { id: "w" + t, x: (x1 + x2) / 2 + sg * nx * 16, y: (y1 + y2) / 2 + sg * ny * 16, text: f2(e.w), cls: cut.has(e) ? "warn" : "" };
    });
    labels.push({ id: "t", x: 420, y: 290, text: "刪掉最長的 2 條（紅虛線）→ 3 群；spacing = 5.1", cls: "strong" });
    return { width: 640, height: 320, nodes, edges, labels };
  });
})();
