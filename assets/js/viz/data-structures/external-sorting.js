/* =====================================================================
   External Sorting and Selection Trees（外部排序與選擇樹）主題的視覺化
   - extsort-kway        : k 路合併，用勝者樹（預設）或敗者樹，逐步看建樹、輸出、重播
   - extsort-replacement : replacement selection 產生 run，看每筆資料屬於第幾條 run
   - 靜態圖：兩階段流程、合併趟數、勝者樹／敗者樹建好與重播後、最佳合併樹
   CODE 陣列由 .work/gen_code.py 從 code/data-structures/external-sorting.c 抽出
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  const CODE = {
    winner: ["void buildWinner(void) {", "    for (int r = 0; r < P; r++) win[P + r] = r;", "    for (int i = P - 1; i >= 1; i--)               /* 由下往上，共 P - 1 次比較 */", "        win[i] = better(win[2 * i], win[2 * i + 1]);", "}", "", "void replayWinner(int r) {                         /* run r 的開頭換了：沿路和兄弟重比 */", "    for (int i = (P + r) / 2; i >= 1; i /= 2)", "        win[i] = better(win[2 * i], win[2 * i + 1]);", "}", "", "int kwayMerge(int k, int out[], int useLoser) {", "    P = 1;", "    while (P < k) P *= 2;", "    for (int r = 0; r < P; r++) {", "        pos[r] = 0;", "        key[r] = (r < k && len[r] > 0) ? run[r][0] : INF;", "    }", "    if (useLoser) buildLoser(); else buildWinner();", "    int n = 0;", "    for (;;) {", "        int r = useLoser ? los[0] : win[1];        /* 冠軍所在的 run */", "        if (key[r] == INF) break;                  /* 冠軍是 INF：全部用完 */", "        out[n++] = key[r];", "        advance(r);", "        if (useLoser) replayLoser(r); else replayWinner(r);", "    }", "    return n;", "}"],
    loser: ["void buildLoser(void) {", "    int w[2 * MAXK];                               /* 建立時暫存每個節點的勝者 */", "    for (int r = 0; r < P; r++) w[P + r] = r;", "    for (int i = P - 1; i >= 1; i--) {", "        int a = w[2 * i], b = w[2 * i + 1];", "        w[i] = better(a, b);", "        los[i] = (w[i] == a) ? b : a;              /* 輸的留在節點裡 */", "    }", "    los[0] = w[1];", "}", "", "void replayLoser(int r) {                          /* r 是剛輸出的冠軍，開頭已換新 */", "    int cur = r;", "    for (int i = (P + r) / 2; i >= 1; i /= 2) {", "        if (better(los[i], cur) == los[i]) {       /* 節點裡的敗者反而比較小 */", "            int t = los[i];", "            los[i] = cur;                          /* 新來的輸了，留下來 */", "            cur = t;                               /* 原本的敗者繼續往上比 */", "        }", "    }", "    los[0] = cur;", "}", "", "int kwayMerge(int k, int out[], int useLoser) {", "    P = 1;", "    while (P < k) P *= 2;", "    for (int r = 0; r < P; r++) {", "        pos[r] = 0;", "        key[r] = (r < k && len[r] > 0) ? run[r][0] : INF;", "    }", "    if (useLoser) buildLoser(); else buildWinner();", "    int n = 0;", "    for (;;) {", "        int r = useLoser ? los[0] : win[1];        /* 冠軍所在的 run */", "        if (key[r] == INF) break;                  /* 冠軍是 INF：全部用完 */", "        out[n++] = key[r];", "        advance(r);", "        if (useLoser) replayLoser(r); else replayWinner(r);", "    }", "    return n;", "}"],
    rs: ["int replacementSelection(const int in[], int n, int M, int out[], int runOf[]) {", "    int mem[MAXM], tag[MAXM], next = 0, left = 0, cnt = 0, cur = 0;", "    for (int i = 0; i < M; i++) {                  /* 先把記憶體裝滿 */", "        if (next < n) { mem[i] = in[next++]; tag[i] = 0; left++; }", "        else tag[i] = EMPTY;", "    }", "    while (left > 0) {", "        int best = -1;", "        for (int i = 0; i < M; i++)                /* 先比 run 編號，再比 key */", "            if (tag[i] != EMPTY && (best < 0 || tag[i] < tag[best] ||", "                (tag[i] == tag[best] && mem[i] < mem[best])))", "                best = i;", "        cur = tag[best];                           /* 記憶體裡只剩下一條的：換新 run */", "        out[cnt] = mem[best];", "        runOf[cnt] = cur;", "        cnt++;", "        int last = mem[best];", "        if (next < n) {                            /* 讀進一筆，補到空出來的格子 */", "            mem[best] = in[next++];", "            tag[best] = (mem[best] < last) ? cur + 1 : cur;  /* 比剛輸出的小，只能等下一條 */", "        } else {", "            tag[best] = EMPTY;                     /* 輸入讀完，這格空下來 */", "            left--;", "        }", "    }", "    return cnt ? cur + 1 : 0;", "}"]
  };
  // 用內容找行號；after：從含有這段文字的那一行之後開始找（同一行文字出現兩次時用）
  const lnOf = (code) => (s, after) => {
    const start = after ? code.findIndex((l) => l.includes(after)) : 0;
    const k = code.findIndex((l, i) => i >= start && l.includes(s));
    return k + 1;
  };

  const INF = Infinity;
  const W = 680;
  const tone = (r) => "g" + ((r % 6) + 1);
  const show = (v) => (v === INF ? "∞" : String(v));

  /* ================= k 路合併：模型與畫面 ================= */
  // m：{ k, P, D, runs, pos, tv: [{r, v}]（節點顯示的 run 與值）, built, out: [{id, v, r}], mode }
  function newModel(runs, mode) {
    const k = runs.length;
    let P = 1;
    while (P < k) P *= 2;
    return { k, P, D: Math.round(Math.log2(P)), runs, pos: new Array(P).fill(0), tv: [], built: {}, out: [], mode, cmp: 0 };
  }
  const keyOf = (m, r) => (r < m.k && m.pos[r] < m.runs[r].length ? m.runs[r][m.pos[r]] : INF);
  // 和 C 程式的 better() 一樣：值小的贏，一樣大時 run 編號小的贏
  const better = (m, a, b) => {
    const ka = keyOf(m, a), kb = keyOf(m, b);
    if (ka !== kb) return ka < kb ? a : b;
    return a < b ? a : b;
  };
  const leafId = (m, r) => (r < m.k && m.pos[r] < m.runs[r].length ? `it-${r}-${m.pos[r]}` : `inf-${r}`);

  function geo(m) {
    const maxLen = Math.max(...m.runs.map((x) => x.length));
    const rootY = 140, gap = 64;
    const leafY = rootY + m.D * gap;
    const H = leafY + 52 + Math.max(0, maxLen - 2) * 28 + 28;
    const xOf = (i) => {            // 節點 i（1 起算）的 x
      const d = Math.floor(Math.log2(i)), k = i - 2 ** d;
      return 40 + (k + 0.5) * 600 / 2 ** d;
    };
    return {
      H, leafY,
      node: (i) => (i === 0 ? { x: W / 2, y: 74 } : { x: xOf(i), y: rootY + Math.floor(Math.log2(i)) * gap }),
      leafX: (r) => 40 + (r + 0.5) * 600 / m.P,
      outX: (i) => 62 + i * 37,
    };
  }

  function mergeFrame(m, caption, line, st) {
    st = st || {};
    const g = geo(m);
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "lb-out", x: 12, y: 26, text: "輸出", cls: "title", anchor: "start" });
    m.out.forEach((o, i) => nodes.push({ id: o.id, label: String(o.v), x: g.outX(i), y: 26, shape: "box", w: 32, h: 24, tone: tone(o.r), state: st[o.id] || "default" }));
    for (let r = 0; r < m.P; r++) {
      const x = g.leafX(r);
      labels.push({ id: "lb-r" + r, x, y: g.leafY + 31, text: r < m.k ? "R" + r : "（空）" });
      if (r < m.k) {
        for (let j = m.pos[r]; j < m.runs[r].length; j++) {
          const id = `it-${r}-${j}`, head = j === m.pos[r];
          nodes.push({ id, label: String(m.runs[r][j]), x, y: head ? g.leafY : g.leafY + 52 + (j - m.pos[r] - 1) * 28,
            shape: "box", w: head ? 44 : 34, h: head ? 30 : 24, tone: tone(r), state: st[id] || "default" });
        }
      }
      if (r >= m.k || m.pos[r] >= m.runs[r].length) {
        const id = "inf-" + r;
        nodes.push({ id, label: "∞", x, y: g.leafY, shape: "box", w: 44, h: 30, state: st[id] || "ghost" });
      }
    }
    for (let i = m.mode === "loser" ? 0 : 1; i < m.P; i++) {
      if (!m.built[i]) continue;
      const t = m.tv[i], p = g.node(i), id = "t" + i;
      nodes.push({ id, label: show(t.v), x: p.x, y: p.y, r: 20, tone: t.v === INF ? undefined : tone(t.r),
        sub: t.v === INF ? "" : "R" + t.r, state: st[id] || (t.v === INF ? "muted" : "default") });
      if (i === 0) continue;                 // 節點 0 只存冠軍，不是樹上的比賽，不畫邊
      for (const c of [2 * i, 2 * i + 1]) {
        if (c < m.P) { if (m.built[c]) edges.push({ from: id, to: "t" + c, state: st["e" + c] }); }
        else edges.push({ from: id, to: leafId(m, c - m.P), state: st["e" + c] });
      }
    }
    if (m.mode === "loser" && m.built[0]) labels.push({ id: "lb-champ", x: W / 2 + 34, y: 74, text: "冠軍（節點 0）", anchor: "start" });
    return { nodes, edges, labels, caption, line };
  }

  // 建樹：一層一層由下往上；回傳每層的比較紀錄，frames 交給 cb
  function buildTree(m, cb) {
    const wtmp = [];                      // 每個節點的勝者（敗者樹建立時也要用）
    const winOf = (c) => (c >= m.P ? c - m.P : wtmp[c]);
    for (let d = m.D - 1; d >= 0; d--) {
      const st = {}, log = [];
      for (let i = 2 ** d; i < 2 ** (d + 1); i++) {
        const a = winOf(2 * i), b = winOf(2 * i + 1), w = better(m, a, b), l = w === a ? b : a;
        wtmp[i] = w;
        m.cmp++;
        m.tv[i] = m.mode === "winner" ? { r: w, v: keyOf(m, w) } : { r: l, v: keyOf(m, l) };
        m.built[i] = true;
        st["t" + i] = "active";
        if (d === m.D - 1) { st[leafId(m, a)] = "compare"; st[leafId(m, b)] = "compare"; }
        else if (m.mode === "winner") { st["t" + 2 * i] = "compare"; st["t" + (2 * i + 1)] = "compare"; }
        log.push(m.mode === "winner"
          ? `${show(keyOf(m, a))} vs ${show(keyOf(m, b))} → <b>${show(keyOf(m, w))}</b>`
          : `${show(keyOf(m, a))} vs ${show(keyOf(m, b))}：${show(keyOf(m, w))} 往上，<b>${show(keyOf(m, l))}</b> 留下`);
      }
      cb(d, st, log);
    }
    if (m.mode === "loser") { m.tv[0] = { r: wtmp[1], v: keyOf(m, wtmp[1]) }; m.built[0] = true; }
    return wtmp[1];
  }

  // 重播：run r 的開頭剛換新；回傳 { st, log }
  function replay(m, r) {
    const st = {}, log = [];
    let cur = r;
    for (let i = (m.P + r) >> 1; i >= 1; i >>= 1) {
      m.cmp++;
      st["t" + i] = m.mode === "winner" ? "active" : "compare";
      if (m.mode === "winner") {
        const a = 2 * i < m.P ? m.tv[2 * i].r : 2 * i - m.P, b = 2 * i + 1 < m.P ? m.tv[2 * i + 1].r : 2 * i + 1 - m.P;
        const w = better(m, a, b), sib = (cur === a) ? 2 * i + 1 : 2 * i;
        st[sib < m.P ? "t" + sib : leafId(m, sib - m.P)] = "compare";
        log.push(`${show(keyOf(m, cur))} vs 兄弟 ${show(keyOf(m, cur === a ? b : a))} → ${show(keyOf(m, w))}`);
        m.tv[i] = { r: w, v: keyOf(m, w) };
        cur = w;
      } else {
        const L = m.tv[i].r;
        if (better(m, L, cur) === L) {
          log.push(`${show(keyOf(m, cur))} vs 節點裡的 ${show(keyOf(m, L))} → ${show(keyOf(m, L))} 往上，${show(keyOf(m, cur))} 留下`);
          m.tv[i] = { r: cur, v: keyOf(m, cur) };
          cur = L;
        } else log.push(`${show(keyOf(m, cur))} vs 節點裡的 ${show(keyOf(m, L))} → ${show(keyOf(m, cur))} 繼續往上`);
      }
      st["e" + (i * 2)] = st["e" + (i * 2 + 1)] = undefined;
    }
    if (m.mode === "loser") { m.tv[0] = { r: cur, v: keyOf(m, cur) }; st.t0 = "active"; }
    else st.t1 = "active";
    return { st, log };
  }

  function mergeFrames(runs, mode) {
    const m = newModel(runs.map((x) => x.slice()), mode);
    const code = CODE[mode], ln = lnOf(code), r = new Recorder();
    const kname = m.mode === "winner" ? "勝者樹" : "敗者樹";
    const total = runs.reduce((s, x) => s + x.length, 0);
    const pad = m.P > m.k ? `k = ${m.k} 不是 2 的冪，補 ${m.P - m.k} 片開頭為 ∞ 的空葉子，湊成 ${m.P} 片。` : "";
    r.push(mergeFrame(m, `${m.k} 條 run 的開頭放在葉子上（底色代表所屬的 run${m.k > 6 ? "，超過 6 條時顏色循環使用，R0 與 R6 同色，看節點下方的 R 編號" : ""}）。${pad}接下來由下往上建${kname}，共 ${m.P - 1} 次比較。`,
      ln(mode === "winner" ? "win[P + r] = r;" : "w[P + r] = r;")));
    buildTree(m, (d, st, log) => {
      const lines = mode === "winner" ? ln("win[i] = better(win[2 * i], win[2 * i + 1]);")
        : [ln("w[i] = better(a, b);"), ln("los[i] = (w[i] == a) ? b : a;")];
      const what = mode === "winner" ? "每個節點記下比較小的那個（勝者）" : "勝者往上比，節點只留下<b>輸的</b>那個（敗者）";
      r.push(mergeFrame(m, `建第 ${d + 1} 層（${2 ** d} 次比較）：${what}。${log.join("；")}`, lines, st));
    });
    if (mode === "loser") r.push(mergeFrame(m, `根節點那場的勝者 ${show(m.tv[0].v)}（R${m.tv[0].r}）就是全部的最小值，記在節點 0。敗者樹建好了，節點 1～${m.P - 1} 存的都是敗者。`, ln("los[0] = w[1];"), { t0: "found" }));
    else r.push(mergeFrame(m, `勝者樹建好：根節點的 ${show(m.tv[1].v)}（R${m.tv[1].r}）就是 ${m.k} 條 run 開頭的最小值。`, ln("if (useLoser) buildLoser(); else buildWinner();"), { t1: "found" }));
    for (;;) {
      const champ = mode === "winner" ? m.tv[1].r : m.tv[0].r;
      const v = keyOf(m, champ);
      if (v === INF) break;
      const id = leafId(m, champ);
      m.out.push({ id, v, r: champ });
      m.pos[champ]++;
      const nid = leafId(m, champ), nv = keyOf(m, champ);
      const st = { [id]: "found", [nid]: "new", [mode === "winner" ? "t1" : "t0"]: "found" };
      r.push(mergeFrame(m, `冠軍是 R${champ} 的 ${v} → 輸出（第 ${m.out.length} 筆）。R${champ} 的下一筆 ${nv === INF ? "沒有了，葉子改成 ∞" : nv + " 補進葉子"}；從這片葉子到根的路徑要重比。`,
        [ln("out[n++] = key[r];"), ln("advance(r);")], st));
      const rp = replay(m, champ);
      rp.st[nid] = "new";
      const how = mode === "winner" ? "每一層都要讀<b>兄弟</b>的值來比" : "每一層只和路徑上<b>節點裡存的敗者</b>比，不必讀兄弟";
      const lines = mode === "winner" ? ln("win[i] = better(win[2 * i], win[2 * i + 1]);", "void replayWinner")
        : [ln("if (better(los[i], cur) == los[i])"), ln("los[0] = cur;")];
      r.push(mergeFrame(m, `重播 ${m.D} 層（${how}）：${rp.log.join("；")}。新冠軍 ${show(mode === "winner" ? m.tv[1].v : m.tv[0].v)}。`, lines, rp.st));
    }
    r.push(mergeFrame(m, `冠軍是 ∞：${m.k} 條 run 全部輸出完畢，共 ${total} 筆。比較 ${m.cmp} 次 = 建樹 ${m.P - 1} 次 + 每筆重播 log₂${m.P} = ${m.D} 次 × ${total} 筆。`,
      ln("if (key[r] == INF) break;")));
    return r.frames;
  }

  /* ================= 靜態圖：勝者樹、敗者樹（和動畫共用畫法） ================= */
  const EX = [[12, 31, 47], [25, 28, 60], [7, 19, 52], [40, 44, 71], [18, 23, 35], [33, 66, 80], [9, 14, 58], [27, 39, 41]];
  function treeFigure(mode, afterReplay) {
    const m = newModel(EX.map((x) => x.slice()), mode);
    buildTree(m, () => {});
    let st = mode === "winner" ? { t1: "found" } : { t0: "found" };
    const champ = mode === "winner" ? m.tv[1].r : m.tv[0].r;
    if (afterReplay) {
      m.out.push({ id: leafId(m, champ), v: keyOf(m, champ), r: champ });
      m.pos[champ]++;
      st = replay(m, champ).st;
      st[m.out[0].id] = "found";
      st[leafId(m, champ)] = "new";
    }
    const f = mergeFrame(m, "", null, st);
    f.width = W;
    f.height = geo(m).H;
    return f;
  }
  figure("extsort-winner-tree", () => treeFigure("winner", false));
  figure("extsort-winner-replay", () => treeFigure("winner", true));
  figure("extsort-loser-tree", () => treeFigure("loser", false));
  figure("extsort-loser-replay", () => treeFigure("loser", true));

  /* ================= 靜態圖：兩階段流程 ================= */
  figure("extsort-two-phase", () => {
    const nodes = [
      { id: "file", label: "輸入檔 N 筆", x: 78, y: 128, shape: "box", w: 116, h: 120, state: "default" },
      { id: "mem", label: "記憶體排序", x: 232, y: 128, shape: "box", w: 108, h: 54, state: "active" },
      { id: "merge", label: "k 路合併", x: 500, y: 128, shape: "box", w: 100, h: 54, state: "active" },
      { id: "res", label: "排好的檔", x: 626, y: 128, shape: "box", w: 84, h: 120, state: "found" },
    ];
    for (let i = 0; i < 4; i++) nodes.push({ id: "run" + i, label: "run " + (i + 1), x: 366, y: 62 + i * 44, shape: "box", w: 76, h: 32, tone: tone(i) });
    const edges = [{ from: "file", to: "mem", directed: true }, { from: "res", to: "res" }];
    for (let i = 0; i < 4; i++) { edges.push({ from: "mem", to: "run" + i, directed: true }); edges.push({ from: "run" + i, to: "merge", directed: true }); }
    edges.push({ from: "merge", to: "res", directed: true });
    return {
      width: W, height: 262, nodes, edges: edges.filter((e) => e.from !== e.to),
      labels: [
        { id: "p1", x: 222, y: 18, text: "第一階段：產生 runs", cls: "strong" },
        { id: "p2", x: 540, y: 18, text: "第二階段：合併", cls: "strong" },
        { id: "a", x: 78, y: 206, text: "放不進記憶體" },
        { id: "b", x: 232, y: 172, text: "每次讀 M 筆" },
        { id: "b2", x: 232, y: 190, text: "內部排序後寫回" },
        { id: "c", x: 366, y: 240, text: "m = ⌈N / M⌉ 條" },
        { id: "d", x: 500, y: 172, text: "k 個輸入緩衝" },
        { id: "d2", x: 500, y: 190, text: "+ 1 個輸出緩衝" },
        { id: "e", x: 626, y: 206, text: "⌈logₖ m⌉ 趟" },
      ],
    };
  });

  /* ================= 靜態圖：合併趟數 k = 2 vs k = 4 ================= */
  figure("extsort-merge-passes", () => {
    const nodes = [], edges = [], labels = [];
    const leaf = (side, i) => ({ id: `${side}l${i}`, label: "R" + (i + 1), x: side === "a" ? 22 + i * 36 : 372 + i * 40, y: 214, shape: "box", w: side === "a" ? 32 : 34, h: 26, tone: tone(i) });
    for (let i = 0; i < 8; i++) { nodes.push(leaf("a", i)); nodes.push(leaf("b", i)); }
    // (a) 2 路：三層
    let prev = [...Array(8).keys()].map((i) => "al" + i);
    [[1, 158], [2, 104], [3, 50]].forEach(([p, y]) => {
      const cur = [];
      for (let j = 0; j < prev.length / 2; j++) {
        const id = `a${p}-${j}`, xs = [prev[2 * j], prev[2 * j + 1]].map((q) => nodes.find((n) => n.id === q).x);
        nodes.push({ id, label: "", x: (xs[0] + xs[1]) / 2, y, r: 12, state: p === 3 ? "found" : "active" });
        edges.push({ from: id, to: prev[2 * j] }, { from: id, to: prev[2 * j + 1] });
        cur.push(id);
      }
      prev = cur;
      labels.push({ id: "ap" + p, x: 338, y, text: "pass " + p, anchor: "end" });
    });
    // (b) 4 路：兩層，第二趟只剩 2 條
    for (let j = 0; j < 2; j++) {
      const id = "b1-" + j;
      nodes.push({ id, label: "", x: 372 + (j * 4 + 1.5) * 40, y: 132, r: 12, state: "active" });
      for (let i = 0; i < 4; i++) edges.push({ from: id, to: "bl" + (j * 4 + i) });
    }
    nodes.push({ id: "b2", label: "", x: 372 + 3.5 * 40, y: 50, r: 12, state: "found" });
    edges.push({ from: "b2", to: "b1-0" }, { from: "b2", to: "b1-1" });
    labels.push({ id: "bp1", x: 674, y: 132, text: "pass 1", anchor: "end" }, { id: "bp2", x: 674, y: 50, text: "pass 2", anchor: "end" });
    labels.push({ id: "ta", x: 160, y: 250, text: "(a) 2 路：⌈log₂ 8⌉ = 3 趟", cls: "strong" });
    labels.push({ id: "tb", x: 512, y: 250, text: "(b) 4 路：⌈log₄ 8⌉ = 2 趟", cls: "strong" });
    return { width: W, height: 268, nodes, edges, labels };
  });

  /* ================= 靜態圖：最佳合併樹 ================= */
  figure("extsort-optimal-merge", () => {
    const B = (id, v, x, y) => ({ id, label: String(v), x, y, shape: "box", w: 40, h: 28, tone: "g1" });
    const C = (id, v, x, y) => ({ id, label: String(v), x, y, r: 19, state: "active" });
    const nodes = [
      C("n39", 39, 340, 36), C("n16", 16, 190, 94), C("n23", 23, 490, 94),
      B("l7", 7, 130, 156), B("l9", 9, 250, 156), C("n10", 10, 420, 156), B("l13", 13, 580, 156),
      C("n5", 5, 360, 214), B("l5", 5, 480, 214), B("l2", 2, 310, 272), B("l3", 3, 410, 272),
    ];
    const E = (a, b) => ({ from: a, to: b });
    const edges = [E("n39", "n16"), E("n39", "n23"), E("n16", "l7"), E("n16", "l9"), E("n23", "n10"), E("n23", "l13"),
      E("n10", "n5"), E("n10", "l5"), E("n5", "l2"), E("n5", "l3")];
    const labels = [
      { id: "d2", x: 40, y: 156, text: "深度 2", anchor: "start" },
      { id: "d3", x: 40, y: 214, text: "深度 3", anchor: "start" },
      { id: "d4", x: 40, y: 272, text: "深度 4", anchor: "start" },
      { id: "sum", x: 660, y: 228, text: "搬動總數 = 圓圈數字和", anchor: "end" },
      { id: "sum2", x: 660, y: 250, text: "5 + 10 + 16 + 23 + 39 = 93", cls: "strong", anchor: "end" },
    ];
    return { width: W, height: 300, nodes, edges, labels };
  });

  /* ================= 動畫：k 路合併 ================= */
  function parseRuns(s) {
    const parts = s.split(/[\/;|]/).map((x) => x.trim()).filter((x) => x !== "");
    if (parts.length < 2 || parts.length > 8) return `請輸入 2～8 條 run，用「/」分隔，例如「3 9 / 1 4 / 2 8」（目前 ${parts.length} 條）。`;
    const runs = [];
    for (let i = 0; i < parts.length; i++) {
      const toks = parts[i].split(/[\s,]+/).filter(Boolean);
      const nums = toks.map(Number);
      if (nums.some((v) => !Number.isInteger(v) || v < 0 || v > 999)) return `第 ${i + 1} 條 run 有不是 0～999 整數的內容：「${esc(parts[i])}」。`;
      if (nums.length > 6) return `每條 run 最多 6 筆，畫面才放得下（第 ${i + 1} 條有 ${nums.length} 筆）。`;
      for (let j = 1; j < nums.length; j++) if (nums[j - 1] > nums[j]) return `第 ${i + 1} 條 run 沒有排好：${nums[j - 1]} > ${nums[j]}。合併的前提是每條 run 都已遞增排序。`;
      runs.push(nums);
    }
    const total = runs.reduce((a, x) => a + x.length, 0);
    if (total > 16) return `總共最多 16 筆，輸出列才放得下（目前 ${total} 筆）。`;
    return runs;
  }

  register("extsort-kway", function (root) {
    let mode = "winner";
    const player = new Player(root, {
      title: "k-way Merge k 路合併",
      width: W, height: 420,
      code: CODE.winner,
      legend: [["compare", "比較中"], ["active", "剛更新的節點"], ["new", "剛補進葉子"], ["found", "冠軍／已輸出"], ["g1", "底色＝所屬的 run"]],
    });
    const input = ui.input(player, { value: "12 31 / 25 28 / 7 19 / 40 44 / 18 23 / 33 66 / 9 14 / 27 39", width: 300 });
    const err = (msg) => {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const run = (autoplay) => {
      const runs = parseRuns(input.value);
      if (typeof runs === "string") return err(runs);
      player.setCode(CODE[mode]);
      const frames = mergeFrames(runs, mode);
      player.resize(W, geo(newModel(runs, mode)).H);
      player.load(frames, { autoplay });
      return frames;
    };
    ui.button(player, "合併", () => run(true));
    const tog = ui.button(player, "改用敗者樹", () => {
      mode = mode === "winner" ? "loser" : "winner";
      tog.textContent = mode === "winner" ? "改用敗者樹" : "改用勝者樹";
      run(true);
    }, "ghost");
    const ex = (v) => () => { input.value = v; run(true); };
    ui.button(player, "8 條 run", ex("12 31 / 25 28 / 7 19 / 40 44 / 18 23 / 33 66 / 9 14 / 27 39"), "ghost");
    ui.button(player, "4 條 run", ex("15 30 42 / 8 22 50 / 19 26 33 / 11 37 45"), "ghost");
    ui.button(player, "長度不一、k = 5", ex("5 9 / 1 2 3 4 / 6 / 2 2 8 / 7"), "ghost");
    const demo = run(false);
    if (demo) { demo[0].caption = iconHTML("play") + " 按播放看示範：8 條 run 用勝者樹合併。" + demo[0].caption; player.load(demo, { autoplay: false }); }
  });

  /* ================= 動畫：Replacement Selection ================= */
  function rsFrames(input, M) {
    const code = CODE.rs, ln = lnOf(code), rec = new Recorder();
    const n = input.length;
    const mem = new Array(M).fill(null);      // { id, v, tag }
    const rows = [];                          // 每條 run 的輸出
    let next = 0, cur = 0, last = null;
    const inX = (i) => 70 + i * 37, memX = (s) => W / 2 - (M - 1) * 45 + s * 90;
    const frame = (caption, line, st) => {
      st = st || {};
      const nodes = [], labels = [
        { id: "l-in", x: 12, y: 40, text: "輸入", cls: "title", anchor: "start" },
        { id: "l-mem", x: 12, y: 128, text: "記憶體", cls: "title", anchor: "start" },
        { id: "l-st", x: 12, y: 182, anchor: "start", text: `上一筆輸出：${last === null ? "—" : last}　目前產生：run ${cur + 1}` },
      ];
      for (let i = next; i < n; i++) nodes.push({ id: "x" + i, label: String(input[i]), x: inX(i), y: 40, shape: "box", w: 32, h: 26, state: st["x" + i] || "default" });
      mem.forEach((c, s) => {
        if (c) nodes.push({ id: c.id, label: String(c.v), x: memX(s), y: 128, shape: "box", w: 54, h: 34, tone: tone(c.tag), sub: "run " + (c.tag + 1), state: st[c.id] || "default" });
        else nodes.push({ id: "slot" + s, label: "", x: memX(s), y: 128, shape: "box", w: 54, h: 34, state: "ghost" });
      });
      rows.forEach((row, t) => {
        labels.push({ id: "l-run" + t, x: 12, y: 228 + t * 44, text: "run " + (t + 1), anchor: "start" });
        row.forEach((o, j) => nodes.push({ id: o.id, label: String(o.v), x: inX(j), y: 228 + t * 44, shape: "box", w: 32, h: 26, tone: tone(t), state: st[o.id] || "default" }));
      });
      return { nodes, labels, edges: [], caption, line };
    };
    rec.push(frame(`輸入 ${n} 筆，記憶體只有 M = ${M} 格。先把記憶體裝滿。`, null));
    for (let s = 0; s < M && next < n; s++) { mem[s] = { id: "x" + next, v: input[next], tag: 0 }; next++; }
    rec.push(frame(`讀進前 ${Math.min(M, n)} 筆，全部標成 run 1。之後每次從記憶體挑「run 編號最小、再來值最小」的輸出。`, ln("if (next < n) { mem[i] = in[next++]; tag[i] = 0; left++; }")));
    for (;;) {
      let best = -1;
      mem.forEach((c, s) => { if (c && (best < 0 || c.tag < mem[best].tag || (c.tag === mem[best].tag && c.v < mem[best].v))) best = s; });
      if (best < 0) break;
      const c = mem[best];
      const st = { [c.id]: "active" };
      let why;
      if (c.tag !== cur) {
        why = `記憶體裡剩下的全都標成 run ${c.tag + 1}，run ${cur + 1} 到此結束（長度 ${rows[cur].length}）。開始 run ${c.tag + 1}，從最小的 ${c.v} 輸出。`;
        cur = c.tag;
        rec.push(frame(why, [ln("先比 run 編號"), ln("cur = tag[best];")], st));
      } else {
        const same = mem.filter((x) => x && x.tag === cur).map((x) => x.v);
        mem.forEach((x) => { if (x && x.tag === cur && x !== c) st[x.id] = "compare"; });
        why = same.length > 1 ? `屬於 run ${cur + 1} 的有 ${same.join("、")}，最小的是 ${c.v} → 輸出。` : `run ${cur + 1} 只剩 ${c.v} 一筆 → 輸出。`;
        rec.push(frame(why, ln("先比 run 編號"), st));
      }
      if (!rows[cur]) rows[cur] = [];
      rows[cur].push({ id: c.id, v: c.v });
      last = c.v;
      const st2 = { [c.id]: "found" };
      let cap;
      if (next < n) {
        const v = input[next], tag = v < last ? cur + 1 : cur;
        mem[best] = { id: "x" + next, v, tag };
        st2["x" + next] = "new";
        next++;
        cap = v < last ? `讀進 ${v}：比剛輸出的 ${last} 小，放進 run ${cur + 1} 會破壞遞增，只能標成 <b>run ${tag + 1}</b>，等下一條。`
          : `讀進 ${v}：≥ 剛輸出的 ${last}，還能接在 run ${cur + 1} 後面，標成 run ${tag + 1}。`;
        rec.push(frame(`${c.v} 寫到 run ${cur + 1}。${cap}`, [ln("out[cnt] = mem[best];"), ln("tag[best] = (mem[best] < last)")], st2));
      } else {
        mem[best] = null;
        rec.push(frame(`${c.v} 寫到 run ${cur + 1}。輸入已經讀完，這一格空下來。`, [ln("out[cnt] = mem[best];"), ln("tag[best] = EMPTY;")], st2));
      }
    }
    const lens = rows.map((r) => r.length);
    rec.push(frame(`全部輸出完畢：產生 ${rows.length} 條 run，長度 ${lens.join("、")}，平均 ${(n / rows.length).toFixed(1)} 筆 = 記憶體 M 的 ${(n / rows.length / M).toFixed(1)} 倍。如果每次讀 M 筆就排序，會得到 ${Math.ceil(n / M)} 條 run。`, ln("return cnt ? cur + 1 : 0;")));
    return { frames: rec.frames, rows: rows.length };
  }

  register("extsort-replacement", function (root) {
    const player = new Player(root, {
      title: "Replacement Selection 替換選擇",
      width: W, height: 360,
      code: CODE.rs,
      legend: [["compare", "同一條 run 的候選"], ["active", "選中"], ["new", "剛讀進"], ["found", "剛輸出"], ["g1", "底色＝屬於第幾條 run"]],
    });
    const input = ui.input(player, { value: "35 12 48 20 9 61 27 5 40 18 70 22", width: 250 });
    const mIn = ui.input(player, { value: "3", width: 50 });
    const err = (el, msg) => {
      el.classList.add("is-error");
      setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const run = (autoplay) => {
      const toks = input.value.split(/[\s,]+/).filter(Boolean), nums = toks.map(Number);
      if (!nums.length) return err(input, "請輸入一串整數，用空白分隔。");
      if (nums.some((v) => !Number.isInteger(v) || v < 0 || v > 999)) return err(input, "資料要是 0～999 的整數。");
      if (nums.length > 16) return err(input, `最多 16 筆，畫面才放得下（目前 ${nums.length} 筆）。`);
      const M = ui.int(mIn, { min: 2, max: 6 });
      if (M === null) return err(mIn, "記憶體格數 M 請輸入 2～6 的整數。");
      const res = rsFrames(nums, M);
      player.resize(W, Math.max(280, 228 + res.rows * 44));
      player.load(res.frames, { autoplay });
      return res.frames;
    };
    ui.button(player, "執行", () => run(true));
    const ex = (v, m) => () => { input.value = v; mIn.value = String(m); run(true); };
    ui.button(player, "範例", ex("35 12 48 20 9 61 27 5 40 18 70 22", 3), "ghost");
    ui.button(player, "隨機 16 筆", () => {
      input.value = Array.from({ length: 16 }, () => Math.floor(Math.random() * 99) + 1).join(" ");
      run(true);
    }, "ghost");
    ui.button(player, "已排序", ex("3 8 12 15 21 26 30 34 41 47", 3), "ghost");
    ui.button(player, "反序", ex("47 41 34 30 26 21 15 12 8 3", 3), "ghost");
    const demo = run(false);
    if (demo) { demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption; player.load(demo, { autoplay: false }); }
  });
})();
