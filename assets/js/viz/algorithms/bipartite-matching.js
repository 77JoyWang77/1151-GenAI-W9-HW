/* =====================================================================
   Bipartite Matching and Stable Matching（二分圖匹配與穩定匹配）主題的視覺化
   - bm-augment      : 輸入二分圖的邊，逐個左點用 DFS 找增廣路徑（tryKuhn），
                       交替標出匹配邊／非匹配邊，翻轉後更新匹配；最後用 König 的
                       交錯路徑建出同樣大小的最小點覆蓋
   - bm-gale-shapley : 輸入雙方偏好（n ≤ 5），逐次 propose、接受／拒絕，
                       暫定配對用分組色區分；最後檢查沒有 blocking pair；可切換提出方
   - 靜態圖：bm-maximal-maximum、bm-augmenting-path、bm-hall、bm-konig、bm-blocking-pair
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/gen_code.py 從 code/algorithms/bipartite-matching.c 原封不動抽出
  const CODE_K = /*CODE:KUHN*/[
    "int tryKuhn(int u) {",
    "  for (int v = 0; v < nr; v++) {",
    "    if (!adj[u][v] || visited[v]) continue;",
    "    visited[v] = 1;",
    "    if (matchR[v] == -1 || tryKuhn(matchR[v])) {   /* v 是 free，或 v 的舊伴侶能改配別人 */",
    "      matchL[u] = v;                               /* 沿增廣路徑翻轉：u–v 變成匹配邊 */",
    "      matchR[v] = u;",
    "      return 1;",
    "    }",
    "  }",
    "  return 0;                                        /* 從 u 出發找不到增廣路徑 */",
    "}",
    "",
    "int maxMatching(void) {",
    "  int size = 0;",
    "  for (int u = 0; u < nl; u++) matchL[u] = -1;",
    "  for (int v = 0; v < nr; v++) matchR[v] = -1;",
    "  for (int u = 0; u < nl; u++) {",
    "    for (int v = 0; v < nr; v++) visited[v] = 0;  /* 每個左點重新開始一輪 DFS */",
    "    if (tryKuhn(u)) size++;                        /* 找到增廣路徑，匹配多 1 */",
    "  }",
    "  return size;",
    "}",
    "",
    "void alternate(int u) {",
    "  inZL[u] = 1;",
    "  for (int v = 0; v < nr; v++)",
    "    if (adj[u][v] && matchL[u] != v && !inZR[v]) { /* 左 → 右只走非匹配邊 */",
    "      inZR[v] = 1;",
    "      if (matchR[v] != -1) alternate(matchR[v]);   /* 右 → 左只走匹配邊 */",
    "    }",
    "}",
    "",
    "int konigCover(int coverL[], int coverR[]) {",
    "  int c = 0;",
    "  for (int u = 0; u < nl; u++) inZL[u] = 0;",
    "  for (int v = 0; v < nr; v++) inZR[v] = 0;",
    "  for (int u = 0; u < nl; u++)",
    "    if (matchL[u] == -1) alternate(u);             /* 從每個 free 左點出發 */",
    "  for (int u = 0; u < nl; u++) { coverL[u] = !inZL[u]; c += coverL[u]; }  /* L 裡不在 Z 的 */",
    "  for (int v = 0; v < nr; v++) { coverR[v] = inZR[v]; c += coverR[v]; }   /* R 裡在 Z 的 */",
    "  return c;                                        /* 一定等於最大匹配的大小 */",
    "}"
  ];
  const CODE_G = /*CODE:GS*/[
    "int galeShapley(void) {",
    "  int freeQ[MAXP], head = 0, cnt = 0, proposals = 0;  /* 單身提出方的環狀佇列 */",
    "  for (int w = 0; w < n; w++)",
    "    for (int k = 0; k < n; k++) rnk[w][wpref[w][k]] = k;   /* 先建名次表，比較變 O(1) */",
    "  for (int m = 0; m < n; m++) { wife[m] = -1; nxt[m] = 0; freeQ[cnt++] = m; }",
    "  for (int w = 0; w < n; w++) husband[w] = -1;",
    "  while (cnt > 0) {",
    "    int m = freeQ[head];                           /* 取出一個單身的提出方 */",
    "    head = (head + 1) % n; cnt--;",
    "    int w = pref[m][nxt[m]++];                   /* 向還沒提過的最高志願提出 */",
    "    proposals++;",
    "    if (husband[w] == -1) {                        /* w 單身：暫時接受 */",
    "      husband[w] = m; wife[m] = w;",
    "    } else if (rnk[w][m] < rnk[w][husband[w]]) {   /* w 比較喜歡 m：換人 */",
    "      int old = husband[w];",
    "      wife[old] = -1;                              /* 被拋棄的人恢復單身 */",
    "      freeQ[(head + cnt++) % n] = old;",
    "      husband[w] = m; wife[m] = w;",
    "    } else {",
    "      freeQ[(head + cnt++) % n] = m;               /* 被拒絕，下次找下一個志願 */",
    "    }",
    "  }",
    "  return proposals;",
    "}",
    "",
    "int isStable(void) {",
    "  for (int m = 0; m < n; m++)",
    "    for (int k = 0; pref[m][k] != wife[m]; k++) {  /* m 比現任更喜歡的每個 w */",
    "      int w = pref[m][k];",
    "      if (rnk[w][m] < rnk[w][husband[w]]) return 0;  /* w 也比較喜歡 m：blocking pair */",
    "    }",
    "  return 1;",
    "}"
  ];
  const lnOf = (C) => (s) => {
    const i = C.findIndex((l) => l.includes(s));
    if (i < 0) throw new Error("找不到程式碼行：" + s);
    return i + 1;
  };

  // 名稱排序：全是數字就照數值，否則照字典序
  const natural = (a, b) => {
    const na = /^\d+$/.test(a), nb = /^\d+$/.test(b);
    if (na && nb) return a - b;
    const ma = /^([A-Za-z]+)(\d+)$/.exec(a), mb = /^([A-Za-z]+)(\d+)$/.exec(b);
    if (ma && mb && ma[1] === mb[1]) return ma[2] - mb[2];
    return a < b ? -1 : a > b ? 1 : 0;
  };

  // ===================================================================
  // 互動動畫一：增廣路徑法（Kuhn）＋ König 最小點覆蓋
  // ===================================================================
  const KW = 600, KH = 400, MAXSIDE = 6, MAXE = 20, MAXFR = 40;
  const KPRESET = {
    demo: "1-a 1-b 2-a 3-b 3-c 4-c 4-d 5-a 5-b",
    nycu: "u1-v3 u2-v1 u2-v2 u2-v3 u2-v4 u3-v3 u3-v4 u4-v3",
    ntu: "W1-T1 W1-T2 W2-T1 W3-T2 W3-T3",
    ccu: "L1-R1 L2-R1 L2-R3 L3-R2 L3-R3 L3-R4 L4-R3 L5-R3",
    chain: "1-a 2-a 2-b 3-b 3-c 4-c 4-d",
  };

  register("bm-augment", function (root) {
    const ln = lnOf(CODE_K);
    const L = {
      reset: ln("visited[v] = 0;  /* 每個左點重新開始"),
      look: ln("if (!adj[u][v] || visited[v]) continue;"),
      mark: ln("visited[v] = 1;"),
      ask: ln("if (matchR[v] == -1 || tryKuhn(matchR[v]))"),
      flip: [ln("matchL[u] = v;"), ln("matchR[v] = u;")],
      fail: ln("return 0;                                        /* 從 u 出發"),
      inc: ln("if (tryKuhn(u)) size++;"),
      alt: [ln("if (adj[u][v] && matchL[u] != v && !inZR[v])"), ln("if (matchR[v] != -1) alternate(matchR[v]);")],
      freeL: ln("if (matchL[u] == -1) alternate(u);"),
      cover: [ln("coverL[u] = !inZL[u];"), ln("coverR[v] = inZR[v];")],
    };
    const player = new Player(root, {
      title: "Augmenting Path 增廣路徑法與 König 定理",
      width: KW, height: KH, code: CODE_K,
      legend: [["found", "匹配邊"], ["compare", "DFS 路徑／增廣路徑上的非匹配邊"], ["removed", "增廣路徑上要拿掉的匹配邊"], ["new", "剛翻轉進來的匹配邊"], ["visited", "這輪看過的右點／交錯可達 Z"], ["active", "最小點覆蓋"]],
    });

    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 1-a 2-b（左點-右點，用空白隔開）。";
      if (toks.length > MAXE) return `最多 ${MAXE} 條邊，畫面才放得下（目前 ${toks.length} 條）。`;
      const Ls = new Set(), Rs = new Set(), seen = new Set(), es = [];
      for (const tk of toks) {
        const m = /^([A-Za-z0-9]{1,2})-([A-Za-z0-9]{1,2})$/.exec(tk);
        if (!m) return `「${esc(tk)}」格式不對，每條邊寫成「左點-右點」，例如 1-a（名稱 1～2 個英數字）。`;
        const [, u, v] = m;
        if (u === v) return `「${esc(tk)}」兩端同名：二分圖的邊一定連接左右兩邊的不同點。`;
        if (seen.has(u + "|" + v)) return `邊 ${esc(u)}-${esc(v)} 重複輸入了。`;
        seen.add(u + "|" + v); Ls.add(u); Rs.add(v); es.push([u, v]);
      }
      const both = [...Ls].filter((x) => Rs.has(x));
      if (both.length) return `「${esc(both[0])}」同時出現在左邊和右邊。二分圖的每個點只能屬於一邊：每條邊寫成「左點-右點」，左點一律寫在前面。`;
      if (Ls.size > MAXSIDE || Rs.size > MAXSIDE) return `左右兩邊各最多 ${MAXSIDE} 個點（目前左 ${Ls.size}、右 ${Rs.size}），畫面才放得下。`;
      return { Lv: [...Ls].sort(natural), Rv: [...Rs].sort(natural), es };
    }

    let G = null;   // {Lv, Rv, adj:[[0/1]], pos}
    function build(g) {
      const adj = g.Lv.map(() => g.Rv.map(() => 0));
      g.es.forEach(([u, v]) => (adj[g.Lv.indexOf(u)][g.Rv.indexOf(v)] = 1));
      const ys = (k) => Array.from({ length: k }, (_, i) => (k === 1 ? 200 : 70 + (260 * i) / (k - 1)));
      const yl = ys(g.Lv.length), yr = ys(g.Rv.length);
      return { Lv: g.Lv, Rv: g.Rv, adj, yl, yr };
    }

    // 執行 Kuhn，記錄每一個事件；之後再依事件組 frames
    function run() {
      const nl = G.Lv.length, nr = G.Rv.length, adj = G.adj;
      const mL = Array(nl).fill(-1), mR = Array(nr).fill(-1);
      const ev = [];
      for (let u0 = 0; u0 < nl; u0++) {
        const vis = Array(nr).fill(0);
        const stack = [];   // [左點, 右點] 目前 DFS 路徑上的非匹配邊
        ev.push({ k: "start", u: u0, mL: mL.slice(), vis: vis.slice() });
        const tryK = (u) => {
          for (let v = 0; v < nr; v++) {
            if (!adj[u][v] || vis[v]) continue;
            vis[v] = 1;
            stack.push([u, v]);
            ev.push({ k: "visit", u0, u, v, owner: mR[v], mL: mL.slice(), vis: vis.slice(), stack: stack.map((p) => p.slice()) });
            if (mR[v] === -1 || tryK(mR[v])) {
              if (mR[v] === -1) ev.push({ k: "path", u0, mL: mL.slice(), vis: vis.slice(), stack: stack.map((p) => p.slice()) });
              mL[u] = v; mR[v] = u;
              return true;
            }
            stack.pop();
          }
          ev.push({ k: "dead", u0, u, mL: mL.slice(), vis: vis.slice(), stack: stack.map((p) => p.slice()) });
          return false;
        };
        const ok = tryK(u0);
        const pathEv = ok ? [...ev].reverse().find((e) => e.k === "path") : null;
        ev.push({ k: ok ? "flip" : "fail", u: u0, mL: mL.slice(), vis: vis.slice(), stack: pathEv ? pathEv.stack : [], before: pathEv ? pathEv.mL : null });
      }
      // König：從 free 左點出發沿交錯路徑
      const zL = Array(nl).fill(0), zR = Array(nr).fill(0);
      const alt = (u) => {
        zL[u] = 1;
        for (let v = 0; v < nr; v++)
          if (adj[u][v] && mL[u] !== v && !zR[v]) { zR[v] = 1; if (mR[v] !== -1) alt(mR[v]); }
      };
      for (let u = 0; u < nl; u++) if (mL[u] === -1) alt(u);
      return { ev, mL, mR, zL, zR, size: mL.filter((x) => x >= 0).length };
    }

    const lid = (i) => "L" + i, rid = (j) => "R" + j;
    const nmL = (i) => esc(G.Lv[i]), nmR = (j) => esc(G.Rv[j]);

    // 依目前狀態畫一個畫面
    function draw(o) {
      const nl = G.Lv.length, nr = G.Rv.length;
      const nodes = [], edges = [], labels = [];
      const xL = 170, xR = 430;
      labels.push({ id: "hl", x: xL, y: 28, text: "左邊 L", cls: "strong" });
      labels.push({ id: "hr", x: xR, y: 28, text: "右邊 R", cls: "strong" });
      for (let i = 0; i < nl; i++) nodes.push({ id: lid(i), label: G.Lv[i], x: xL, y: G.yl[i], r: 20, state: (o.nodeL && o.nodeL[i]) || "default" });
      for (let j = 0; j < nr; j++) nodes.push({ id: rid(j), label: G.Rv[j], x: xR, y: G.yr[j], r: 20, state: (o.nodeR && o.nodeR[j]) || "default" });
      for (let i = 0; i < nl; i++)
        for (let j = 0; j < nr; j++)
          if (G.adj[i][j]) {
            const st = (o.edge && o.edge[i + "," + j]) || (o.mL[i] === j ? "found" : "default");
            edges.push({ from: lid(i), to: rid(j), state: st });
          }
      const size = o.mL.filter((x) => x >= 0).length;
      labels.push({ id: "msz", x: KW / 2, y: KH - 22, text: o.foot || `目前匹配大小 |M| = ${size}`, cls: "strong" });
      return { nodes, edges, labels };
    }

    function frames(R, detailed) {
      const fr = new Recorder();
      const nl = G.Lv.length, nr = G.Rv.length;
      const pathText = (stack) => {
        let s = nmL(stack[0][0]);
        stack.forEach(([, v], k) => { s += "–" + nmR(v); if (k + 1 < stack.length) s += "–" + nmL(stack[k + 1][0]); });
        return s;
      };
      const stackEdges = (stack, mL, matchState) => {
        const e = {}, nL = {}, nR = {};
        stack.forEach(([u, v], k) => {
          e[u + "," + v] = "compare"; nL[u] = "compare"; nR[v] = "compare";
          if (k + 1 < stack.length) e[stack[k + 1][0] + "," + v] = matchState;   // 右點 v 和它的舊伴侶之間的匹配邊
        });
        return { e, nL, nR };
      };
      fr.push(Object.assign(draw({ mL: Array(nl).fill(-1) }), {
        caption: `一開始沒有任何匹配邊，所有點都是 free。演算法依序處理左點 ${G.Lv.map(esc).join("、")}：每個左點做一次 DFS，找一條從它出發、<b>非匹配邊與匹配邊交替</b>、終點是 free 右點的路徑（增廣路徑）。找到就翻轉，匹配多 1。`,
        line: null,
      }));
      R.ev.forEach((e) => {
        if (e.k === "start") {
          if (!detailed) return;
          const nodeL = {}; nodeL[e.u] = "compare";
          fr.push(Object.assign(draw({ mL: e.mL, nodeL }), {
            caption: `第 ${e.u + 1} 輪：從左點 <b>${nmL(e.u)}</b> 出發。visited 清空，所有右點這一輪都可以再看一次。`,
            line: L.reset,
          }));
        } else if (e.k === "visit") {
          if (!detailed) return;
          const { e: ed, nL, nR } = stackEdges(e.stack, e.mL, "found");
          const nodeR = {}; e.vis.forEach((x, j) => { if (x && !nR[j]) nodeR[j] = "visited"; });
          Object.assign(nodeR, nR);
          const cap = e.owner === -1
            ? `${nmL(e.u)} 看鄰居 <b>${nmR(e.v)}</b>：還沒看過，標記 visited。${nmR(e.v)} 是 <b>free</b>，路徑可以在這裡結束。`
            : `${nmL(e.u)} 看鄰居 <b>${nmR(e.v)}</b>：還沒看過，標記 visited。但 ${nmR(e.v)} 已經配給 <b>${nmL(e.owner)}</b>，沿匹配邊走到 ${nmL(e.owner)}，遞迴問它能不能改配別的右點，空出 ${nmR(e.v)}。`;
          fr.push(Object.assign(draw({ mL: e.mL, nodeL: nL, nodeR, edge: ed }), { caption: cap, line: e.owner === -1 ? L.mark : L.ask }));
        } else if (e.k === "dead") {
          if (!detailed) return;
          const { e: ed, nL, nR } = stackEdges(e.stack, e.mL, "found");
          const nodeR = {}; e.vis.forEach((x, j) => { if (x) nodeR[j] = "visited"; });
          Object.assign(nodeR, nR);
          nL[e.u] = "removed";
          const nb = G.Rv.map((_, j) => j).filter((j) => G.adj[e.u][j]).map(nmR);
          fr.push(Object.assign(draw({ mL: e.mL, nodeL: nL, nodeR, edge: ed }), {
            caption: `${nmL(e.u)} 的鄰居 {${nb.join(", ")}} 都已經在這一輪看過（或剛試過失敗），沒有別條路，<b>回傳 0</b>。visited 不會清掉：同一輪再碰到這些右點也一定失敗，不用重試。`,
            line: L.fail,
          }));
        } else if (e.k === "flip" || e.k === "fail") {
          if (e.k === "fail") {
            const nodeL = {}; nodeL[e.u] = "removed";
            const nodeR = {}; e.vis.forEach((x, j) => { if (x) nodeR[j] = "visited"; });
            const seen = G.Rv.filter((_, j) => e.vis[j]).map(esc);
            fr.push(Object.assign(draw({ mL: e.mL, nodeL, nodeR }), {
              caption: `從 <b>${nmL(e.u)}</b> 出發找不到增廣路徑：交錯路徑走得到的右點 {${seen.join(", ")}} 全都已經被配走，而且它們的伴侶也換不出空位。${nmL(e.u)} 維持 free，|M| 不變。`,
              line: L.inc,
            }));
            return;
          }
          // 增廣路徑（翻轉前）
          const before = e.before;
          const { e: ed, nL, nR } = stackEdges(e.stack, before, "removed");
          const k = e.stack.length;
          fr.push(Object.assign(draw({ mL: before, nodeL: nL, nodeR: nR, edge: ed }), {
            caption: `找到增廣路徑 <b>${pathText(e.stack)}</b>：兩端 ${nmL(e.stack[0][0])}、${nmR(e.stack[k - 1][1])} 都是 free，共 ${2 * k - 1} 條邊，其中非匹配邊（藍）${k} 條、匹配邊（紅）${k - 1} 條，非匹配邊多 1 條。`,
            line: L.ask,
          }));
          const ed2 = {};
          e.stack.forEach(([u, v]) => (ed2[u + "," + v] = "new"));
          const nL2 = {}, nR2 = {};
          e.stack.forEach(([u, v]) => { nL2[u] = "new"; nR2[v] = "new"; });
          const sz = e.mL.filter((x) => x >= 0).length;
          fr.push(Object.assign(draw({ mL: e.mL, nodeL: nL2, nodeR: nR2, edge: ed2 }), {
            caption: `翻轉：路徑上的藍邊變成匹配邊（紫），紅邊拿掉。中間的點仍然各配一個，兩端從 free 變成有配對，所以 |M| 從 ${sz - 1} 變成 <b>${sz}</b>。`,
            line: L.flip,
          }));
        }
      });
      // 結束與 König
      const sz = R.size, free = G.Lv.filter((_, i) => R.mL[i] < 0).map(esc);
      fr.push(Object.assign(draw({ mL: R.mL }), {
        caption: `每個左點都處理過了，最大匹配大小 <b>${sz}</b>。` + (sz === nl && sz === nr ? "左右每個點都配到了，是 perfect matching。" : free.length ? `左點 {${free.join(", ")}} 沒配到。由 Berge 定理，現在找不到增廣路徑，所以這已經是最大匹配。` : "左點都配到了（右邊有點剩下）。"),
        line: null,
      }));
      const nodeL = {}, nodeR = {};
      R.zL.forEach((x, i) => x && (nodeL[i] = "visited"));
      R.zR.forEach((x, j) => x && (nodeR[j] = "visited"));
      const zs = [...G.Lv.filter((_, i) => R.zL[i]), ...G.Rv.filter((_, j) => R.zR[j])].map(esc);
      fr.push(Object.assign(draw({ mL: R.mL, nodeL, nodeR, foot: "Z = 從 free 左點沿交錯路徑走得到的點" }), {
        caption: free.length
          ? `König 定理：從每個 free 左點 {${free.join(", ")}} 出發，左→右只走非匹配邊、右→左只走匹配邊，走得到的點集合 Z = {${zs.join(", ")}}（青色）。`
          : `König 定理：先找 Z = 從 free 左點沿交錯路徑走得到的點。每個左點都配到了，沒有起點，Z 是空集合。`,
        line: L.alt.concat([L.freeL]),
      }));
      const cL = {}, cR = {}, cover = [];
      G.Lv.forEach((x, i) => { if (!R.zL[i]) { cL[i] = "active"; cover.push(esc(x)); } });
      G.Rv.forEach((x, j) => { if (R.zR[j]) { cR[j] = "active"; cover.push(esc(x)); } });
      fr.push(Object.assign(draw({ mL: R.mL, nodeL: cL, nodeR: cR, foot: `|C| = ${cover.length} = |M| = ${sz}` }), {
        caption: `取 C = (L − Z) ∪ (R ∩ Z) = {${cover.join(", ")}}（橘色），共 <b>${cover.length}</b> 個點，每條邊都至少有一端在 C 裡。每條匹配邊剛好有一端在 C，所以 |C| = |M| = ${sz}。任何點覆蓋都 ≥ 任何匹配，所以 C 是最小點覆蓋、M 是最大匹配。`,
        line: L.cover,
      }));
      return fr.frames;
    }

    const inE = ui.input(player, { placeholder: "邊，例如 1-a 2-b", value: KPRESET.demo, width: 250 });
    function errorFrame(msg) {
      inE.classList.add("is-error"); setTimeout(() => inE.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    }
    function go(preset, autoplay) {
      if (preset) inE.value = preset;
      const g = parse(inE.value);
      if (typeof g === "string") return errorFrame(g);
      G = build(g);
      const R = run();
      let fr = frames(R, true);
      if (fr.length > MAXFR) {
        fr = frames(R, false);
        fr[0].caption += ` （這張圖逐步追蹤 DFS 會超過 ${MAXFR} 步，改成每輪只顯示找到的增廣路徑與翻轉結果。）`;
      }
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    ui.button(player, "範例圖", () => go(KPRESET.demo), "ghost");
    ui.button(player, "長增廣路徑", () => go(KPRESET.chain), "ghost");
    ui.button(player, "陽明交大 112", () => go(KPRESET.nycu), "ghost");
    ui.button(player, "臺大 115", () => go(KPRESET.ntu), "ghost");
    ui.button(player, "中正 114", () => go(KPRESET.ccu), "ghost");
    inE.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = go(KPRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：左點 2、3、4 都要「搶」已經被配走的右點，DFS 會沿匹配邊去問舊伴侶能不能讓位；左點 5 最後找不到增廣路徑。結尾用 König 定理找出同樣大小的最小點覆蓋。也可以自己輸入邊（格式 左點-右點，左右各最多 6 個點）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 互動動畫二：Gale–Shapley
  // ===================================================================
  const GW = 540, GH = 360, MAXN = 5;
  const GPRESET = {
    demo: { p: "A:abc B:bac C:abc", r: "a:BAC b:ABC c:ABC" },
    same: { p: "A:abcd B:abcd C:abcd D:abcd", r: "a:DCBA b:DCBA c:DCBA d:DCBA" },
    worst: { p: "A:eadcb B:edcab C:cadeb D:eadcb E:ecadb", r: "a:BACDE b:BECAD c:DBECA d:EADCB e:CAEDB" },
  };

  register("bm-gale-shapley", function (root) {
    const ln = lnOf(CODE_G);
    const L = {
      init: [ln("rnk[w][wpref[w][k]] = k;"), ln("freeQ[cnt++] = m; }")],
      pick: [ln("int m = freeQ[head];"), ln("int w = pref[m][nxt[m]++];")],
      acc: ln("if (husband[w] == -1)"),
      swap: [ln("else if (rnk[w][m] < rnk[w][husband[w]])"), ln("wife[old] = -1;")],
      rej: ln("freeQ[(head + cnt++) % n] = m;"),
      done: ln("return proposals;"),
      stable: [ln("for (int k = 0; pref[m][k] != wife[m]; k++)"), ln("if (rnk[w][m] < rnk[w][husband[w]]) return 0;")],
    };
    const player = new Player(root, {
      title: "Gale–Shapley 穩定匹配",
      width: GW, height: GH, code: CODE_G,
      legend: [["compare", "這一次提出"], ["new", "接受"], ["removed", "拒絕／被拋棄"], ["found", "最後的穩定匹配"], ["g1", "分組色：第 1 對暫定配對"], ["g2", "第 2 對"], ["g3", "第 3 對"]],
    });

    function parseSide(text, upper, n0) {
      const toks = text.trim().split(/\s+/).filter(Boolean);
      const side = upper ? "提出方" : "接受方";
      const mine = upper ? "大寫" : "小寫", other = upper ? "小寫" : "大寫";
      if (!toks.length) return `請輸入${side}的偏好，例如 ${upper ? "A:abc B:bac C:abc" : "a:BAC b:ABC c:ABC"}。`;
      const n = n0 || toks.length;
      if (n < 2 || n > MAXN) return `人數請用 2～${MAXN}（目前 ${n}），畫面才放得下。`;
      if (toks.length !== n) return `${side}有 ${toks.length} 人，但另一方有 ${n} 人。兩邊人數要相同。`;
      const names = Array.from({ length: n }, (_, i) => String.fromCharCode((upper ? 65 : 97) + i));
      const others = Array.from({ length: n }, (_, i) => String.fromCharCode((upper ? 97 : 65) + i));
      const pref = Array(n);
      for (const tk of toks) {
        const m = /^([A-Za-z]):([A-Za-z>,]+)$/.exec(tk);
        if (!m) return `「${esc(tk)}」格式不對，每個人寫成「名字:志願順序」，例如 ${upper ? "A:bac" : "a:BAC"}。`;
        const who = names.indexOf(m[1]);
        if (who < 0) return `${side}的名字請用${mine}字母 ${names.join("、")}（「${esc(m[1])}」不在其中）。`;
        if (pref[who]) return `${esc(m[1])} 的偏好重複輸入了。`;
        const list = m[2].replace(/[>,]/g, "").split("");
        if (list.length !== n || new Set(list).size !== n || list.some((c) => others.indexOf(c) < 0))
          return `${esc(m[1])} 的志願「${esc(m[2])}」要把 ${others.join("、")}（${other}）每個人剛好排一次。`;
        pref[who] = list.map((c) => others.indexOf(c));
      }
      return { n, names, pref };
    }

    let swap = false;
    function run(P, Q) {
      const n = P.n;
      const rnk = Q.pref.map((row) => { const r = Array(n); row.forEach((m, k) => (r[m] = k)); return r; });
      const wife = Array(n).fill(-1), hus = Array(n).fill(-1), nxt = Array(n).fill(0);
      const q = [...Array(n).keys()], ev = [];
      while (q.length) {
        const m = q.shift(), w = P.pref[m][nxt[m]++];
        let kind, old = -1;
        if (hus[w] === -1) { kind = "acc"; hus[w] = m; wife[m] = w; }
        else if (rnk[w][m] < rnk[w][hus[w]]) { kind = "swap"; old = hus[w]; wife[old] = -1; q.push(old); hus[w] = m; wife[m] = w; }
        else { kind = "rej"; old = hus[w]; q.push(m); }
        ev.push({ m, w, kind, old, k: nxt[m], wife: wife.slice(), hus: hus.slice(), queue: q.slice() });
      }
      // blocking pair 檢查
      let checked = 0, block = null;
      for (let m = 0; m < n; m++)
        for (let k = 0; P.pref[m][k] !== wife[m]; k++) {
          const w = P.pref[m][k]; checked++;
          if (rnk[w][m] < rnk[w][hus[w]]) block = [m, w];
        }
      return { ev, wife, hus, rnk, checked, block };
    }

    function draw(P, Q, st) {
      const n = P.n, nodes = [], edges = [], labels = [];
      const xP = 170, xQ = 370, y = (i) => (n === 1 ? 170 : 60 + (230 * i) / (n - 1));
      labels.push({ id: "hp", x: xP - 70, y: 22, text: "提出方 · 志願", cls: "strong" });
      labels.push({ id: "hq", x: xQ + 70, y: 22, text: "接受方 · 志願", cls: "strong" });
      for (let i = 0; i < n; i++) {
        const tP = st.wife[i] >= 0 ? "g" + (((i) % 6) + 1) : null;
        nodes.push({ id: "P" + i, label: P.names[i], x: xP, y: y(i), r: 19, state: (st.nP && st.nP[i]) || "default", tone: tP || undefined });
        labels.push({ id: "pl" + i, x: xP - 32, y: y(i), text: P.pref[i].map((w) => Q.names[w]).join(" › "), anchor: "end" });
        const h = st.hus[i];
        nodes.push({ id: "Q" + i, label: Q.names[i], x: xQ, y: y(i), r: 19, state: (st.nQ && st.nQ[i]) || "default", tone: h >= 0 ? "g" + ((h % 6) + 1) : undefined });
        labels.push({ id: "ql" + i, x: xQ + 32, y: y(i), text: Q.pref[i].map((m) => P.names[m]).join(" › "), anchor: "start" });
      }
      for (let m = 0; m < n; m++)
        if (st.wife[m] >= 0 && !(st.prop && st.prop[0] === m && st.prop[1] === st.wife[m])) {
          const e = { from: "P" + m, to: "Q" + st.wife[m], state: st.final ? "found" : "default" };
          if (!st.final) e.tone = "g" + ((m % 6) + 1);
          edges.push(e);
        }
      if (st.prop) {
        const [m, w, s] = st.prop;
        const e = { from: "P" + m, to: "Q" + w, state: s, dashed: s === "removed" || s === "compare" };
        if (s === "new") e.tone = "g" + ((m % 6) + 1);
        edges.push(e);
      }
      if (st.oldEdge) edges.push({ from: "P" + st.oldEdge[0], to: "Q" + st.oldEdge[1], state: "removed", dashed: true });
      labels.push({ id: "foot", x: GW / 2, y: GH - 22, text: st.foot || "", cls: "strong" });
      return { nodes, edges, labels };
    }

    function frames(P, Q, R) {
      const fr = new Recorder(), n = P.n;
      const nm = (i) => esc(P.names[i]), nq = (j) => esc(Q.names[j]);
      const ord = (k) => `第 ${k} 志願`;
      fr.push(Object.assign(draw(P, Q, { wife: Array(n).fill(-1), hus: Array(n).fill(-1), foot: "提出次數 0" }), {
        caption: `${n} 個提出方（左）、${n} 個接受方（右），每個人旁邊是自己的志願順序（越左越喜歡）。一開始所有人單身，提出方 ${P.names.join("、")} 依序排進佇列。接受方先建名次表 rnk，比較兩個人誰比較好只要 O(1)。`,
        line: L.init,
      }));
      R.ev.forEach((e, idx) => {
        const st = { wife: e.wife, hus: e.hus, nP: {}, nQ: {}, hiP: e.m, hiQ: e.w, foot: `提出次數 ${idx + 1}` };
        st.nP[e.m] = "compare"; st.nQ[e.w] = "compare";
        const head = `${nm(e.m)} 向${ord(e.k)} <b>${nq(e.w)}</b> 提出。`;
        let cap, line;
        if (e.kind === "acc") {
          st.prop = [e.m, e.w, "new"]; st.nP[e.m] = "new"; st.nQ[e.w] = "new";
          cap = head + `${nq(e.w)} 目前單身，<b>暫時接受</b>（之後遇到更好的還可以換掉）。`;
          line = L.acc;
        } else if (e.kind === "swap") {
          st.prop = [e.m, e.w, "new"]; st.nP[e.m] = "new"; st.nQ[e.w] = "new"; st.nP[e.old] = "removed";
          st.oldEdge = [e.old, e.w];
          cap = head + `${nq(e.w)} 原本和 ${nm(e.old)} 暫定，但在 ${nq(e.w)} 心中 ${nm(e.m)} 排第 ${R.rnk[e.w][e.m] + 1}、${nm(e.old)} 排第 ${R.rnk[e.w][e.old] + 1}，<b>換成 ${nm(e.m)}</b>。${nm(e.old)} 被拋棄、恢復單身，回到佇列。`;
          line = L.swap;
        } else {
          st.prop = [e.m, e.w, "removed"]; st.nP[e.m] = "removed";
          cap = head + `${nq(e.w)} 目前和 ${nm(e.old)} 暫定，${nm(e.old)} 排第 ${R.rnk[e.w][e.old] + 1}、${nm(e.m)} 排第 ${R.rnk[e.w][e.m] + 1}，<b>拒絕</b> ${nm(e.m)}。${nm(e.m)} 回到佇列，下次改找下一個志願。`;
          line = L.rej;
        }
        const qs = e.queue.map(nm);
        cap += qs.length ? ` 佇列：${qs.join("、")}。` : " 佇列空了，所有提出方都有伴。";
        fr.push(Object.assign(draw(P, Q, st), { caption: cap, line }));
      });
      const total = R.ev.length;
      const pairs = P.names.map((x, m) => `${esc(x)}–${nq(R.wife[m])}`).join("、");
      fr.push(Object.assign(draw(P, Q, { wife: R.wife, hus: R.hus, final: true, nP: Object.fromEntries(P.names.map((_, i) => [i, "found"])), nQ: Object.fromEntries(P.names.map((_, i) => [i, "found"])), foot: `提出 ${total} 次（上限 n(n−1)+1 = ${n * (n - 1) + 1}）` }), {
        caption: `沒有單身的提出方，結束。結果 <b>${pairs}</b>，共提出 ${total} 次。每個提出方最多向 n = ${n} 個人各提出一次，所以總次數不超過 n² = ${n * n}（更精確是 n(n−1)+1 = ${n * (n - 1) + 1}）。`,
        line: L.done,
      }));
      fr.push(Object.assign(draw(P, Q, { wife: R.wife, hus: R.hus, final: true, nP: Object.fromEntries(P.names.map((_, i) => [i, "found"])), nQ: Object.fromEntries(P.names.map((_, i) => [i, "found"])), foot: R.block ? "有 blocking pair" : "沒有 blocking pair：穩定" }), {
        caption: R.block
          ? `${iconHTML("alert")} 找到 blocking pair ${nm(R.block[0])}–${nq(R.block[1])}（不應該發生，請回報）。`
          : `檢查穩定：對每個提出方 m，看他比現任更喜歡的每個 w（共 ${R.checked} 組），w 都已經有一個她更喜歡的伴（因為 m 向 w 提過而被拒絕或被換掉），所以<b>沒有 blocking pair</b>。而且這是對提出方${swap ? "（現在是原本的接受方）" : ""}最好的穩定匹配，按「切換提出方」比較看看。`,
        line: L.stable,
      }));
      return fr.frames;
    }

    const inP = ui.input(player, { placeholder: "提出方，例如 A:abc B:bac", value: GPRESET.demo.p, width: 210 });
    const inQ = ui.input(player, { placeholder: "接受方，例如 a:BAC b:ABC", value: GPRESET.demo.r, width: 210 });
    function errorFrame(el, msg) {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    }
    let swapBtn;
    function go(preset, autoplay) {
      if (preset) { inP.value = preset.p; inQ.value = preset.r; }
      const A = parseSide(inP.value, true);
      if (typeof A === "string") return errorFrame(inP, A);
      const B = parseSide(inQ.value, false, A.n);
      if (typeof B === "string") return errorFrame(inQ, B);
      const [P, Q] = swap ? [B, A] : [A, B];
      const fr = frames(P, Q, run(P, Q));
      if (swap) fr[0].caption = "（目前由<b>原本的接受方</b>當提出方：小寫在左邊提出。）" + fr[0].caption;
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    swapBtn = ui.button(player, "切換提出方", () => {
      swap = !swap;
      swapBtn.textContent = swap ? "切換提出方（目前：小寫提出）" : "切換提出方";
      go();
    }, "ghost");
    ui.button(player, "範例", () => go(GPRESET.demo), "ghost");
    ui.button(player, "偏好全相同", () => go(GPRESET.same), "ghost");
    ui.button(player, "提出最多次", () => go(GPRESET.worst), "ghost");
    [inP, inQ].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = go(GPRESET.demo, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：大寫的一方提出，小寫的一方接受或拒絕；暫定配對用分組色標出（同一種顏色是一對），之後可能被換掉。結束後檢查沒有 blocking pair。按「切換提出方」讓小寫的一方提出，結果會不同。輸入格式：A:abc 表示 A 最喜歡 a、再來 b、最後 c。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const nd = (id, label, x, y, st) => ({ id, label: String(label), x, y, r: 17, state: st || "default" });
  // 在 (ox, 0) 畫一個小二分圖；M：匹配邊集合 "u|v"；S：邊狀態覆寫；NS：點狀態
  function bip(o, pre, ox, Lv, Rv, E, M, opt) {
    opt = opt || {};
    const y0 = opt.y0 || 55, gap = opt.gap || 56, dx = opt.dx || 110;
    const yl = (i) => y0 + i * gap + (opt.shiftL || 0), yr = (j) => y0 + j * gap + (opt.shiftR || 0);
    Lv.forEach((v, i) => o.nodes.push(nd(pre + "L" + v, v, ox, yl(i), (opt.NS || {})[v])));
    Rv.forEach((v, j) => o.nodes.push(nd(pre + "R" + v, v, ox + dx, yr(j), (opt.NS || {})[v])));
    E.forEach(([u, v]) => {
      const k = u + "|" + v;
      const st = (opt.S || {})[k] || (M.has(k) ? "found" : "default");
      o.edges.push({ from: pre + "L" + u, to: pre + "R" + v, state: st, dashed: !!(opt.D || {})[k] });
    });
  }

  // 圖 1：maximal vs maximum vs perfect
  figure("bm-maximal-maximum", () => {
    const o = { width: 730, height: 290, nodes: [], edges: [], labels: [] };
    const E = [["1", "a"], ["1", "b"], ["2", "b"], ["2", "c"], ["3", "b"]];
    bip(o, "a", 50, ["1", "2", "3"], ["a", "b", "c"], E, new Set(["1|b", "2|c"]), { dx: 100 });
    bip(o, "b", 300, ["1", "2", "3"], ["a", "b", "c"], E, new Set(["1|a", "2|c", "3|b"]), { dx: 100 });
    const E2 = [["1", "a"], ["2", "a"], ["3", "a"], ["3", "b"]];
    bip(o, "c", 550, ["1", "2", "3"], ["a", "b"], E2, new Set(["1|a", "3|b"]), { dx: 100, shiftR: 28 });
    o.labels.push({ id: "t1", x: 100, y: 22, text: "(a) maximal，|M| = 2", cls: "strong" });
    o.labels.push({ id: "t2", x: 350, y: 22, text: "(b) maximum，perfect", cls: "strong" });
    o.labels.push({ id: "t3", x: 600, y: 22, text: "(c) maximum，非 perfect", cls: "strong" });
    o.labels.push({ id: "s1", x: 100, y: 240, text: "加不進任何一條邊，" });
    o.labels.push({ id: "s1b", x: 100, y: 262, text: "但不是最大" });
    o.labels.push({ id: "s2", x: 350, y: 240, text: "|M| = 3，每個點都配到" });
    o.labels.push({ id: "s3", x: 600, y: 240, text: "1、2 只能搶 a，" });
    o.labels.push({ id: "s3b", x: 600, y: 262, text: "最多 2 對" });
    return o;
  });

  // 圖 2：增廣路徑翻轉前後
  figure("bm-augmenting-path", () => {
    const o = { width: 640, height: 290, nodes: [], edges: [], labels: [] };
    const E = [["1", "a"], ["1", "b"], ["2", "a"], ["3", "b"], ["3", "c"]];
    bip(o, "a", 90, ["1", "2", "3"], ["a", "b", "c"], E, new Set(["1|a", "3|b"]), {
      dx: 140, S: { "2|a": "compare", "1|a": "removed", "1|b": "compare", "3|b": "removed", "3|c": "compare" },
      NS: { 2: "compare", c: "compare" },
    });
    bip(o, "b", 410, ["1", "2", "3"], ["a", "b", "c"], E, new Set(["2|a", "1|b", "3|c"]), {
      dx: 140, S: { "2|a": "new", "1|b": "new", "3|c": "new" },
    });
    o.labels.push({ id: "t1", x: 160, y: 22, text: "(a) 增廣路徑 2–a–1–b–3–c，|M| = 2", cls: "strong" });
    o.labels.push({ id: "t2", x: 480, y: 22, text: "(b) 翻轉之後，|M| = 3", cls: "strong" });
    o.labels.push({ id: "s1", x: 160, y: 250, text: "藍 3 條（非匹配）、紅 2 條（匹配）" });
    o.labels.push({ id: "s2", x: 480, y: 250, text: "藍變匹配、紅拿掉：多 1 條" });
    return o;
  });

  // 圖 3：Hall 條件不成立
  figure("bm-hall", () => {
    const o = { width: 560, height: 300, nodes: [], edges: [], labels: [] };
    const E = [["1", "a"], ["2", "a"], ["2", "b"], ["3", "a"], ["3", "b"], ["4", "b"], ["4", "c"], ["4", "d"]];
    bip(o, "h", 200, ["1", "2", "3", "4"], ["a", "b", "c", "d"], E, new Set(), {
      dx: 160, y0: 55, gap: 56,
      NS: { 1: "active", 2: "active", 3: "active", a: "compare", b: "compare" },
      S: { "1|a": "active", "2|a": "active", "2|b": "active", "3|a": "active", "3|b": "active" },
    });
    o.labels.push({ id: "t1", x: 280, y: 22, text: "S = {1, 2, 3}，N(S) = {a, b}", cls: "strong" });
    o.labels.push({ id: "s1", x: 130, y: 139, text: "|S| = 3", cls: "warn", anchor: "end" });
    o.labels.push({ id: "s2", x: 430, y: 111, text: "|N(S)| = 2", cls: "warn", anchor: "start" });
    o.labels.push({ id: "s3", x: 280, y: 280, text: "3 個人只有 2 個位子可坐：最多配 2 個，沒有 L-perfect matching" });
    return o;
  });

  // 圖 4：König 的構造
  figure("bm-konig", () => {
    const o = { width: 560, height: 360, nodes: [], edges: [], labels: [] };
    const E = [["1", "a"], ["1", "b"], ["2", "a"], ["3", "b"], ["3", "c"], ["4", "c"], ["4", "d"], ["5", "a"], ["5", "b"]];
    // 最大匹配 1–b、2–a、3–c、4–d；5 free；Z = {5, a, b, 1, 2}
    bip(o, "k", 200, ["1", "2", "3", "4", "5"], ["a", "b", "c", "d"], E, new Set(["1|b", "2|a", "3|c", "4|d"]), {
      dx: 160, y0: 50, gap: 60, shiftR: 30,
      NS: { 5: "visited", 1: "visited", 2: "visited", a: "active", b: "active", 3: "active", 4: "active" },
    });
    o.labels.push({ id: "t1", x: 280, y: 20, text: "|M| = 4，C = {3, 4, a, b}，|C| = 4", cls: "strong" });
    o.labels.push({ id: "z", x: 130, y: 110, text: "Z 裡的左點", anchor: "end" });
    o.labels.push({ id: "z2", x: 130, y: 132, text: "1、2、5（青）", anchor: "end" });
    o.labels.push({ id: "c1", x: 130, y: 260, text: "L − Z（橘）", anchor: "end" });
    o.labels.push({ id: "c2", x: 430, y: 110, text: "R ∩ Z = {a, b}（橘）", anchor: "start" });
    o.labels.push({ id: "f", x: 280, y: 345, text: "從 free 的 5 出發：5→a→2、5→b→1，走到的點是 Z" });
    return o;
  });

  // 圖 5：blocking pair
  figure("bm-blocking-pair", () => {
    const o = { width: 720, height: 260, nodes: [], edges: [], labels: [] };
    const P = (pre, ox, M, block) => {
      ["A", "B"].forEach((v, i) => o.nodes.push(nd(pre + v, v, ox, 80 + i * 90, block && v === "A" ? "removed" : "default")));
      ["a", "b"].forEach((v, i) => o.nodes.push(nd(pre + v, v, ox + 130, 80 + i * 90, block && v === "a" ? "removed" : "default")));
      M.forEach(([x, y]) => o.edges.push({ from: pre + x, to: pre + y, state: "found" }));
      if (block) o.edges.push({ from: pre + "A", to: pre + "a", state: "removed", dashed: true });
    };
    P("u", 130, [["A", "b"], ["B", "a"]], true);
    P("s", 460, [["A", "a"], ["B", "b"]], false);
    o.labels.push({ id: "t1", x: 195, y: 26, text: "(a) 不穩定：A–a 是 blocking pair", cls: "strong" });
    o.labels.push({ id: "t2", x: 525, y: 26, text: "(b) 穩定", cls: "strong" });
    o.labels.push({ id: "p1", x: 102, y: 80, text: "A: a › b", anchor: "end" });
    o.labels.push({ id: "p2", x: 102, y: 170, text: "B: a › b", anchor: "end" });
    o.labels.push({ id: "p3", x: 288, y: 80, text: "a: A › B", anchor: "start" });
    o.labels.push({ id: "p4", x: 288, y: 170, text: "b: A › B", anchor: "start" });
    o.labels.push({ id: "q1", x: 432, y: 80, text: "A: a › b", anchor: "end" });
    o.labels.push({ id: "q2", x: 432, y: 170, text: "B: a › b", anchor: "end" });
    o.labels.push({ id: "q3", x: 618, y: 80, text: "a: A › B", anchor: "start" });
    o.labels.push({ id: "q4", x: 618, y: 170, text: "b: A › B", anchor: "start" });
    o.labels.push({ id: "f1", x: 195, y: 232, text: "A 喜歡 a 勝過 b，a 喜歡 A 勝過 B" });
    o.labels.push({ id: "f2", x: 525, y: 232, text: "B 想要 a，但 a 更喜歡 A" });
    return o;
  });
})();
