/* =====================================================================
   Strongly Connected Components（強連通元件）主題的視覺化
   - scc-run : 輸入有向邊（u>v），兩種模式切換：
       Kosaraju：第一次 DFS 在 G 上標出 d/f 與完成順序 → 把邊反向畫出 G^T →
                 依 f 遞減挑起點做第二次 DFS，每棵樹塗一種顏色就是一個 SCC →
                 最後縮點畫出 component DAG
       Tarjan  ：逐步顯示 dfn、low、stack 內容，非樹邊依「v 在不在 stack 上」決定要不要
                 更新 low，回溯時用子節點的 low 更新，low = dfn 時彈出一個 SCC 並上色
   - 靜態圖：scc-example、scc-condensation、scc-kosaraju-f、scc-transpose、
             scc-tarjan-tree、scc-add-edges、scc-2sat
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/strongly-connected-components.c 原封不動取出
  const CODE_K = [
    "void dfs1(int u) {                       /* 第一次 DFS：在 G 上 */",
    "  visited[u] = 1;",
    "  for (int i = 0; i < deg[u]; i++)",
    "    if (!visited[adj[u][i]]) dfs1(adj[u][i]);",
    "  order[nOrder++] = u;                   /* u 完成：f 越大越晚放進來 */",
    "}",
    "",
    "void dfs2(int u, int c) {                /* 第二次 DFS：在 G^T 上，整棵樹是同一個 SCC */",
    "  comp[u] = c;",
    "  for (int i = 0; i < rdeg[u]; i++)",
    "    if (comp[radj[u][i]] == -1) dfs2(radj[u][i], c);",
    "}",
    "",
    "int kosaraju(void) {",
    "  nOrder = 0;",
    "  for (int u = 0; u < n; u++) visited[u] = 0;",
    "  for (int u = 0; u < n; u++)",
    "    if (!visited[u]) dfs1(u);",
    "  buildTranspose();",
    "  for (int u = 0; u < n; u++) comp[u] = -1;",
    "  nComp = 0;",
    "  for (int i = n - 1; i >= 0; i--) {     /* 依 finish time 由大到小挑起點 */",
    "    int u = order[i];",
    "    if (comp[u] == -1) dfs2(u, nComp++); /* 每棵 DFS 樹就是一個 SCC */",
    "  }",
    "  return nComp;",
    "}"
  ];
  const CODE_T = [
    "void tarjanDfs(int u) {",
    "  dfn[u] = low[u] = ++timer;             /* 第一次走到 u */",
    "  stk[top++] = u;",
    "  onStk[u] = 1;",
    "  for (int i = 0; i < deg[u]; i++) {",
    "    int v = adj[u][i];",
    "    if (dfn[v] == 0) {                   /* tree edge：先遞迴，回來再用 low[v] 更新 */",
    "      tarjanDfs(v);",
    "      low[u] = min(low[u], low[v]);",
    "    } else if (onStk[v]) {               /* v 還在 stack 上：和 u 同一個 SCC */",
    "      low[u] = min(low[u], dfn[v]);",
    "    }                                    /* 其他：v 的 SCC 已經輸出，忽略 */",
    "  }",
    "  if (low[u] == dfn[u]) {                /* u 是這個 SCC 第一個被走到的點（根） */",
    "    int v;",
    "    do {",
    "      v = stk[--top];                    /* 一路 pop 到 u 為止 */",
    "      onStk[v] = 0;",
    "      comp[v] = nComp;",
    "    } while (v != u);",
    "    nComp++;",
    "  }",
    "}"
  ];
  const lnK = (s) => CODE_K.findIndex((l) => l.includes(s)) + 1;
  const lnT = (s) => CODE_T.findIndex((l) => l.includes(s)) + 1;
  const LK = {
    init: lnK("nOrder = 0;"), root1: lnK("if (!visited[u]) dfs1(u);"), vis: lnK("visited[u] = 1;"),
    rec1: lnK("if (!visited[adj[u][i]]) dfs1(adj[u][i]);"), fin: lnK("order[nOrder++] = u;"),
    trans: lnK("buildTranspose();"), loop2: lnK("for (int i = n - 1; i >= 0; i--)"), root2: lnK("if (comp[u] == -1) dfs2(u, nComp++);"),
    comp: lnK("comp[u] = c;"), rec2: lnK("if (comp[radj[u][i]] == -1) dfs2(radj[u][i], c);"), ret: lnK("return nComp;"),
  };
  const LT = {
    disc: lnT("dfn[u] = low[u] = ++timer;"), push: lnT("stk[top++] = u;"), onp: lnT("onStk[u] = 1;"),
    isNew: lnT("if (dfn[v] == 0)"), rec: lnT("tarjanDfs(v);"), upLow: lnT("low[u] = min(low[u], low[v]);"),
    isOn: lnT("} else if (onStk[v])"), upDfn: lnT("low[u] = min(low[u], dfn[v]);"), ignore: lnT("其他：v 的 SCC 已經輸出"),
    isRoot: lnT("if (low[u] == dfn[u])"), pop: lnT("v = stk[--top];"), offs: lnT("onStk[v] = 0;"), setc: lnT("comp[v] = nComp;"), inc: lnT("nComp++;"),
  };

  const GT = (i) => "g" + ((i % 6) + 1);                // 第 i 個 SCC 的分組色 tone-g1～g6（CLAUDE.md 9.4），超過 6 個循環使用，靠 C1、C2… 的標籤分辨
  const W = 720, H = 440, R = 20;
  const ROW1 = 362, ROW2 = 410, PX = 566;              // 下方兩列、右側 SCC 清單的位置
  const MAXV = 10, MAXE = 18;

  const PRESET = {
    main: { text: "a>b b>c b>d c>a c>g d>e e>f f>d f>h g>h",
      pos: { a: [195, 300], b: [50, 300], c: [275, 230], d: [310, 100], e: [525, 120], f: [400, 155], g: [435, 290], h: [525, 225] } },
    one: { text: "a>b b>c c>d d>e e>a b>d",
      pos: { a: [270, 90], b: [440, 150], c: [390, 290], d: [150, 290], e: [100, 150] } },
    dag: { text: "a>b a>c b>d c>d d>e",
      pos: { a: [80, 180], b: [220, 90], c: [220, 270], d: [360, 180], e: [480, 180] } },
    trap: { text: "a>b b>a a>c",
      pos: { a: [150, 230], b: [150, 100], c: [360, 230] } },
  };

  function circlePos(n) {
    const cx = 275, cy = 180, rr = n <= 3 ? 90 : 120;
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (n % 2 ? 0 : Math.PI / n) + (2 * Math.PI * i) / n;   // 偶數個時轉半格，避免邊垂直壓到下方文字
      return [Math.round(cx + rr * 1.7 * Math.cos(a)), Math.round(cy + rr * Math.sin(a))];
    });
  }

  // 縮點後的 DAG：依「最長路徑層數」分欄排列
  function condLayout(k, cedges, x0, x1, y0, y1) {
    const lev = new Array(k).fill(0);
    for (let pass = 0; pass < k; pass++) cedges.forEach(([a, b]) => { if (lev[b] < lev[a] + 1) lev[b] = lev[a] + 1; });
    const maxL = Math.max(0, ...lev), cols = {};
    lev.forEach((l, c) => (cols[l] = cols[l] || []).push(c));
    const step = maxL ? (x1 - x0) / maxL : 0, pos = [];
    // 修 bug：同一層元件太多時（例如 8 個孤立頂點），直排會讓框和下方的 sub 文字互相貼住。
    // 每個框連 sub 約佔 58px 高，超過可放的列數就在這一層內分成多個小欄，橫向錯開。
    const ROWH = 58, perCol = Math.max(1, Math.floor((y1 - y0) / ROWH));
    Object.keys(cols).forEach((l) => {
      const cs = cols[l], nsub = Math.ceil(cs.length / perCol), rows = Math.ceil(cs.length / nsub);
      const gap = (y1 - y0) / rows, sw = nsub > 1 ? Math.min(110, (maxL ? step : x1 - x0) / nsub) : 0;   // 小欄間距：不超出這一層可用的寬度
      const half = ((nsub - 1) * sw) / 2, cx = Math.min(x1 - half, Math.max(x0 + half, maxL ? x0 + l * step : (x0 + x1) / 2));   // 最左、最右層的小欄往內收，不超出畫面
      cs.forEach((c, i) => {
        const sc = Math.floor(i / rows), r = i % rows;
        pos[c] = [Math.round(cx + (sc - (nsub - 1) / 2) * sw), Math.round(y0 + gap * (r + 0.5))];
      });
    });
    return pos;
  }

  register("scc-run", function (root) {
    const player = new Player(root, {
      title: "Kosaraju 與 Tarjan 求 Strongly Connected Components 強連通元件",
      width: W, height: H, code: CODE_K, wide: true,
      legend: [["active", "Kosaraju 第一次 DFS：遞迴中"], ["visited", "第一次 DFS：已完成"], ["muted", "Tarjan：還沒走到"], ["g1", "C1"], ["g2", "C2"], ["g3", "C3"], ["g4", "C4"], ["g5", "C5"], ["g6", "C6（之後循環）"], ["removed", "Tarjan：即將 pop"]],
    });

    let V = [], E = [], pos = [], mode = "K";

    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一條邊，格式像 a>b b>c（起點>終點，用空白隔開）。";
      const names = [], es = [], seen = new Set();
      for (const t of toks) {
        let mm = /^([A-Za-z0-9])$/.exec(t);
        if (mm) { if (!names.includes(mm[1])) names.push(mm[1]); continue; }   // 單獨一個頂點（沒有邊）
        mm = /^([A-Za-z0-9])(?:->|>)([A-Za-z0-9])$/.exec(t);
        if (!mm) return `「${esc(t)}」格式不對。每條邊寫成「起點>終點」，頂點名稱用一個英文字母或數字，例如 a>b、3>5；只寫一個名稱代表沒有邊的頂點。`;
        const [, a, b] = mm;
        if (a === b) return `「${esc(t)}」是自環：自環不會改變任何頂點屬於哪個 SCC（每個頂點本來就和自己互相可達），動畫也畫不出來，請拿掉它。`;
        if (seen.has(a + ">" + b)) return `邊 ${esc(a)}→${esc(b)} 重複輸入了（同方向只需要一條）。`;
        seen.add(a + ">" + b);
        [a, b].forEach((x) => { if (!names.includes(x)) names.push(x); });
        es.push([a, b]);
      }
      if (es.length > MAXE) return `最多 ${MAXE} 條邊（現在有 ${es.length} 條），步數才不會太多。`;
      if (names.length > MAXV) return `最多 ${MAXV} 個頂點（現在有 ${names.length} 個），下方的清單才放得下。`;
      const num = names.every((x) => /\d/.test(x));
      const vs = names.slice().sort((x, y) => (num ? +x - +y : x < y ? -1 : x > y ? 1 : 0));
      return { vs, es: es.map(([a, b]) => ({ u: vs.indexOf(a), v: vs.indexOf(b) })) };
    }

    const nm = (v) => esc(V[v]);
    const setTxt = (vs) => (vs.length > 6 ? "{" + vs.slice(0, 5).map((v) => V[v]).join(",") + ",…}（" + vs.length + " 個）" : "{" + vs.map((v) => V[v]).join(", ") + "}");   // 太長時縮寫，右側清單才放得下

    // ---------- 繪製 ----------
    // o: { ns[], sub[], es[] ({st, dash}), rev, cur, row1, row2Title, row2[] ({v, st}), sccs[] (頂點陣列), cond }
    function frame(caption, line, o) {
      const n = V.length, nodes = [], edges = [], labels = [], pointers = [];
      if (o.cond) {
        const { cpos, cedges, sccs } = o.cond;
        sccs.forEach((c, i) => nodes.push({ id: "k" + i, label: "C" + (i + 1), x: cpos[i][0], y: cpos[i][1], shape: "box", w: 50, h: 34, state: "default", tone: GT(i), sub: setTxt(c) }));
        cedges.forEach(([a, b]) => edges.push({ from: "k" + a, to: "k" + b, directed: true, state: "default" }));
        labels.push({ id: "ct", x: 30, y: 30, text: o.condTitle, cls: "title", anchor: "start" });
      } else {
        for (let v = 0; v < n; v++) nodes.push({ id: "v" + v, label: V[v], x: pos[v][0], y: pos[v][1], r: R, state: o.ns[v], tone: o.nt ? o.nt[v] : undefined, sub: o.sub[v] });
        E.forEach((e, j) => {
          const s = o.es[j] || {};
          const [a, b] = o.rev ? [e.v, e.u] : [e.u, e.v];
          edges.push({ from: "v" + a, to: "v" + b, directed: true, state: s.st || "default", tone: s.tone, dashed: !!s.dash });
        });
        if (o.cur != null) pointers.push({ id: "pu", label: "u", target: "v" + o.cur, dir: "up", state: "compare" });
        labels.push({ id: "gname", x: 20, y: 12, text: o.rev ? "轉置圖 Gᵀ（每條邊反向）" : "原圖 G", cls: "title", anchor: "start" });
      }
      // 右側：已找到的 SCC
      labels.push({ id: "sct", x: PX, y: 30, text: "已找到的 SCC", cls: "title", anchor: "start" });
      (o.sccs || []).forEach((c, i) => {
        nodes.push({ id: "s" + i, label: "C" + (i + 1), x: PX + 20, y: 58 + i * 29, shape: "box", w: 40, h: 22, state: "default", tone: GT(i) });
        labels.push({ id: "st" + i, x: PX + 48, y: 58 + i * 29, text: setTxt(c), anchor: "start" });
      });
      if (!(o.sccs || []).length) labels.push({ id: "st-none", x: PX, y: 58, text: "（還沒有）", anchor: "start" });
      // 下方兩列
      if (o.row1) labels.push({ id: "r1", x: 20, y: ROW1, text: o.row1, cls: "strong", anchor: "start" });
      if (o.row2Title) {
        labels.push({ id: "r2t", x: 20, y: ROW2, text: o.row2Title, cls: "title", anchor: "start" });
        (o.row2 || []).forEach((it, i) => nodes.push({ id: "q" + it.v, label: V[it.v], x: 232 + i * 46, y: ROW2, shape: "box", w: 36, h: 30, state: it.st || "default", tone: it.tone }));
        if (!(o.row2 || []).length) labels.push({ id: "r2e", x: 232, y: ROW2, text: "（空）", anchor: "start" });
      }
      return { nodes, edges, labels, pointers, caption, line };
    }

    function condense(comp, k) {
      const seen = new Set(), cedges = [];
      E.forEach((e) => {
        const a = comp[e.u], b = comp[e.v], key = a + ">" + b;
        if (a !== b && !seen.has(key)) { seen.add(key); cedges.push([a, b]); }
      });
      return cedges;
    }
    function condFrame(r, sccs, comp, extra) {
      const k = sccs.length, cedges = condense(comp, k);
      const cpos = condLayout(k, cedges, 70, 470, 50, 320);
      const indeg = new Array(k).fill(0), outdeg = new Array(k).fill(0);
      cedges.forEach(([a, b]) => { outdeg[a]++; indeg[b]++; });
      const src = indeg.filter((x) => !x).length, snk = outdeg.filter((x) => !x).length;
      const add = k === 1 ? 0 : Math.max(src, snk);
      const txt = k === 1
        ? `只有 1 個 SCC：整張圖<b>強連通</b>，縮點後只剩一個點，不需要再加邊。`
        : `縮點後有 ${k} 個點、${cedges.length} 條邊，<b>沒有環</b>（component graph 一定是 DAG）。in-degree 0 的源頭元件 ${src} 個、out-degree 0 的匯點元件 ${snk} 個，所以最少要加 max(${src}, ${snk}) = <b>${add}</b> 條邊才會強連通。`;
      r.push(frame(`${txt}${k > 1 ? extra || "" : ""}`, null, { cond: { cpos, cedges, sccs }, condTitle: "Component DAG（每個 SCC 縮成一點）", sccs }));
    }

    // ---------- Kosaraju ----------
    function runK() {
      const n = V.length, r = new Recorder();
      const adj = V.map((_, u) => E.map((e, j) => [e, j]).filter(([e]) => e.u === u).sort((a, b) => a[0].v - b[0].v).map(([, j]) => j));
      const radj = V.map((_, u) => E.map((e, j) => [e, j]).filter(([e]) => e.v === u).sort((a, b) => a[0].u - b[0].u).map(([, j]) => j));
      const d = new Array(n).fill(0), f = new Array(n).fill(0), col = new Array(n).fill(0);
      const es = E.map(() => ({})), order = [], call = [];
      let time = 0;
      const ns1 = () => col.map((c) => (c === 1 ? "active" : c === 2 ? "visited" : "default"));
      const sub1 = () => V.map((_, v) => (d[v] ? d[v] + "/" + (f[v] || "") : ""));
      const snap1 = (cur, hi) => ({ ns: ns1(), sub: sub1(), es: es.map((x) => Object.assign({}, x)), cur,
        row1: "遞迴堆疊：" + (call.length ? call.map((v) => V[v]).join(" → ") : "（空）") + "    timer = " + time,
        row2Title: "完成順序 f 由小到大", row2: order.map((v) => ({ v, st: v === hi ? "new" : "visited" })) });

      r.push(frame(`<b>第一次 DFS：在原圖 G 上</b>。依 ${nm(0)}${n > 1 ? `、${nm(1)}` : ""}… 的順序挑白色頂點當起點，相鄰點也依名稱由小到大；頂點下方是 d/f。這一輪只為了得到<b>完成順序</b>：每個頂點完成時放進下方的清單。`, LK.init, snap1(null)));

      function dfs1(u, via) {
        col[u] = 1; d[u] = ++time; call.push(u);
        if (via != null) es[via] = { st: "visited" };
        r.push(frame(via == null
          ? `${nm(u)} 還沒走過，從它開一棵新的 DFS 樹：d[${nm(u)}] = ${d[u]}。`
          : `沿 tree edge ${nm(E[via].u)}→${nm(u)} 走到白色的 ${nm(u)}：d[${nm(u)}] = ${d[u]}。`, via == null ? [LK.root1, LK.vis] : [LK.rec1, LK.vis], snap1(u)));
        const skipped = [], skipJ = [];
        for (const j of adj[u]) {
          const v = E[j].v;
          if (col[v] === 0) dfs1(v, j);
          else { skipJ.push(j); skipped.push(`${nm(u)}→${nm(v)}（${col[v] === 1 ? "灰色、在堆疊上" : "已完成"}）`); }
        }
        skipJ.forEach((j) => (es[j] = { st: "muted", dash: true }));   // 到完成畫面才標成「檢查過、不用」，和說明同步
        col[u] = 2; f[u] = ++time; call.pop(); order.push(u);
        r.push(frame(`${skipped.length ? `${skipped.join("、")} 指向走過的頂點，跳過。` : ""}${nm(u)} 的出邊都處理完 → <b>f[${nm(u)}] = ${f[u]}</b>，放進完成清單的尾端。${call.length ? `回到 ${nm(call[call.length - 1])}。` : "這棵 DFS 樹結束。"}`, LK.fin, snap1(u, u)));
      }
      for (let s = 0; s < n; s++) if (!col[s]) dfs1(s, null);

      // 轉置
      const desc = order.slice().reverse();
      const comp = new Array(n).fill(-1), sccs = [];
      const ns2 = () => comp.map(() => "default");
      const nt2 = () => comp.map((c) => (c < 0 ? undefined : GT(c)));   // 已分類的頂點填上所屬 SCC 的分組色
      const sub2 = () => V.map((_, v) => "f=" + f[v]);
      const es2 = E.map(() => ({}));
      const snap2 = (cur, done) => ({ ns: ns2(), nt: nt2(), sub: sub2(), es: es2.map((x) => Object.assign({}, x)), rev: true, cur, sccs: sccs.map((c) => c.slice()),
        row1: "", row2Title: "依 f 由大到小挑起點", row2: desc.map((v) => ({ v, st: comp[v] < 0 && v === done ? "active" : "default", tone: comp[v] >= 0 ? GT(comp[v]) : undefined })) });
      const maxV = desc[0];
      r.push(frame(`第一次 DFS 結束。<b>把每條邊反向</b>得到轉置圖 Gᵀ（${E.length} 條邊全部轉向）：G 中 u 走得到 v ⇔ Gᵀ 中 v 走得到 u，所以「互相可達」不變，<b>SCC 和 G 完全一樣</b>。下方把完成順序倒過來，f 最大的 ${nm(maxV)}（f = ${f[maxV]}）排第一，它一定落在 G 的源頭元件裡。`, LK.trans, snap2(null)));

      // 第二次 DFS
      desc.forEach((s) => {
        if (comp[s] >= 0) return;
        const c = sccs.length, tree = [];
        const others = [];
        function dfs2(u, via) {
          comp[u] = c; tree.push(u);
          if (via != null) es2[via] = { tone: GT(c) };
          for (const j of radj[u]) {
            const w = E[j].u;   // Gᵀ 中 u → w（原本 w → u）
            if (comp[w] !== -1 && comp[w] !== c) { es2[j] = { st: "muted", dash: true }; others.push(`${nm(u)}→${nm(w)}（${nm(w)} 屬於 C${comp[w] + 1}）`); }
          }
          const cap = via == null
            ? `下一個還沒分類、f 最大的是 <b>${nm(u)}</b>（f = ${f[u]}），從它在 Gᵀ 上開一棵新的 DFS 樹，這棵樹就是 <b>C${c + 1}</b>。`
            : `沿 Gᵀ 的邊 ${nm(E[via].v)}→${nm(u)} 走到 ${nm(u)}，${nm(u)} 也屬於 C${c + 1}（G 中 ${nm(u)} 走得到 ${nm(E[via].v)}，又因為在 ${nm(s)} 的樹裡，${nm(s)} 也走得到 ${nm(u)}）。`;
          r.push(frame(cap, via == null ? [LK.loop2, LK.root2, LK.comp] : [LK.rec2, LK.comp], snap2(u, s)));
          for (const j of radj[u]) {
            const w = E[j].u;
            if (comp[w] === -1) dfs2(w, j);
          }
        }
        dfs2(s, null);
        sccs.push(tree.slice());
        E.forEach((e, j) => { if (comp[e.u] === c && comp[e.v] === c) es2[j] = { tone: GT(c) }; });   // 元件內的邊全部上同一個分組色
        const crossTxt = others.length ? `Gᵀ 中離開這棵樹的邊 ${others.join("、")} 都指向<b>已經分類的元件</b>（它們的 f 更大、先處理完），所以不會跨出去。` : `Gᵀ 中沒有邊離開這棵樹通往還沒分類的頂點。`;
        r.push(frame(`這棵樹走完：<b>C${c + 1} = ${setTxt(tree)}</b>。${crossTxt}`, LK.root2, snap2(null, s)));
      });

      condFrame(r, sccs, comp, ` C1、C2… 的編號正是 component DAG 的<b>拓撲順序</b>（每條縮點後的邊都從編號小的指到大的）。`);
      return r.frames;
    }

    // ---------- Tarjan ----------
    function runT() {
      const n = V.length, r = new Recorder();
      const adj = V.map((_, u) => E.map((e, j) => [e, j]).filter(([e]) => e.u === u).sort((a, b) => a[0].v - b[0].v).map(([, j]) => j));
      const dfn = new Array(n).fill(0), low = new Array(n).fill(0), on = new Array(n).fill(false), comp = new Array(n).fill(-1);
      const es = E.map(() => ({})), stk = [], call = [], sccs = [];
      let time = 0;
      const ns = () => V.map((_, v) => (comp[v] >= 0 || on[v] ? "default" : "muted"));   // 灰框：在 stack 上；淡灰：還沒走到；已輸出的填分組色（nt）
      const nt = () => V.map((_, v) => (comp[v] >= 0 ? GT(comp[v]) : undefined));
      const sub = () => V.map((_, v) => (dfn[v] ? dfn[v] + "/" + low[v] : ""));
      const snap = (cur, hi) => ({ ns: ns(), nt: nt(), sub: sub(), es: es.map((x) => Object.assign({}, x)), cur, sccs: sccs.map((c) => c.slice()),
        row1: "遞迴：" + (call.length ? call.map((v) => V[v]).join(" → ") : "（空）") + "    timer = " + time,
        row2Title: "stack（底 → 頂）", row2: stk.map((v) => ({ v, st: hi && hi.has(v) ? "removed" : "default" })) });

      r.push(frame(`<b>Tarjan：只做一次 DFS</b>。頂點下方是 dfn/low：dfn 是第一次走到的時間，low 是「從 u 的子樹出發、最多再走一條非樹邊，能碰到的還在 stack 上的頂點中最小的 dfn」。走到的頂點都 push 進 stack，<b>SCC 確定之前不會離開 stack</b>。`, null, snap(null)));

      function dfs(u, via, parent) {
        dfn[u] = low[u] = ++time; stk.push(u); on[u] = true; call.push(u);
        if (via != null) es[via] = { st: "visited" };
        r.push(frame(via == null
          ? `${nm(u)} 還沒走過，從它開始 DFS：dfn[${nm(u)}] = low[${nm(u)}] = ${time}，push 進 stack。`
          : `tree edge ${nm(parent)}→${nm(u)}：${nm(u)} 沒走過，遞迴進去，dfn[${nm(u)}] = low[${nm(u)}] = ${time}，push 進 stack。`, [LT.disc, LT.push, LT.onp], snap(u)));
        for (const j of adj[u]) {
          const v = E[j].v;
          if (!dfn[v]) {
            dfs(v, j, u);
            // low[u] = min(low[u], low[v]) 在子節點結束的畫面裡更新並說明
          } else if (on[v]) {
            const old = low[u];
            low[u] = Math.min(low[u], dfn[v]);
            es[j] = { st: "new", dash: true };
            r.push(frame(`檢查 ${nm(u)}→${nm(v)}：${nm(v)} 已經走過，而且<b>還在 stack 上</b>，代表 ${nm(v)} 的 SCC 還沒結束，${nm(u)} 和它在同一個 SCC。low[${nm(u)}] = min(${old}, dfn[${nm(v)}] = ${dfn[v]}) = <b>${low[u]}</b>${low[u] === old ? "（沒變）" : ""}。`, [LT.isOn, LT.upDfn], snap(u)));
          } else {
            es[j] = { st: "muted", dash: true };
            r.push(frame(`檢查 ${nm(u)}→${nm(v)}：${nm(v)} 走過但<b>不在 stack 上</b>，它的 SCC（C${comp[v] + 1}）已經輸出，${nm(v)} 走不回 ${nm(u)}，<b>忽略這條邊</b>，low[${nm(u)}] 維持 ${low[u]}。如果誤用 dfn[${nm(v)}] = ${dfn[v]} 更新，會把兩個不同的 SCC 混在一起。`, LT.ignore, snap(u)));
          }
        }
        call.pop();
        const p = call.length ? call[call.length - 1] : null;
        if (low[u] === dfn[u]) {
          const idx = stk.indexOf(u), part = stk.slice(idx);
          r.push(frame(`${nm(u)} 的出邊都處理完：<b>low[${nm(u)}] = dfn[${nm(u)}] = ${dfn[u]}</b>，${nm(u)} 的子樹碰不到更早、還在 stack 上的頂點，${nm(u)} 是這個 SCC 第一個被走到的點（根）。從 stack 頂端一路 pop 到 ${nm(u)}：${setTxt(part.slice().reverse())}（紅框）。`, [LT.isRoot, LT.pop], snap(u, new Set(part))));
          const c = sccs.length;
          part.forEach((v) => { on[v] = false; comp[v] = c; });
          stk.length = idx;
          sccs.push(part.slice().reverse());
          const back = p != null ? ` 回到 ${nm(p)}：low[${nm(p)}] = min(${low[p]}, low[${nm(u)}] = ${low[u]})，不變（${low[u]} 比 ${nm(p)} 的 dfn 還大）。` : "";
          if (p != null) low[p] = Math.min(low[p], low[u]);
          r.push(frame(`<b>C${c + 1} = ${setTxt(sccs[c])}</b> 輸出並上色，這些頂點離開 stack。${back}`, [LT.setc, LT.inc], snap(p)));
        } else {
          const before = p != null ? low[p] : null;
          if (p != null) low[p] = Math.min(low[p], low[u]);
          r.push(frame(`${nm(u)} 的出邊都處理完：low[${nm(u)}] = ${low[u]} &lt; dfn[${nm(u)}] = ${dfn[u]}，${nm(u)} 的子樹走得到更早、還在 stack 上的頂點，所以 ${nm(u)} 不是根，<b>留在 stack 上</b>。回到 ${nm(p)}：low[${nm(p)}] = min(${before}, low[${nm(u)}] = ${low[u]}) = <b>${low[p]}</b>。`, [LT.isRoot, LT.upLow], snap(p)));
        }
      }
      for (let s = 0; s < n; s++) if (!dfn[s]) dfs(s, null, null);

      condFrame(r, sccs, comp, ` Tarjan 的輸出順序 C1、C2… 是 component DAG 的<b>反拓撲順序</b>：最先輸出的是匯點元件（縮點後的邊都從編號大的指到小的）。`);
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inE = ui.input(player, { placeholder: "邊，例如 a>b b>a", value: PRESET.main.text, width: 300 });
    let lastText = null, lastPos = null;
    function go(preset, autoplay) {
      if (preset) inE.value = preset.text;
      const g = parse(inE.value);
      if (typeof g === "string") {
        inE.classList.add("is-error"); setTimeout(() => inE.classList.remove("is-error"), 700);
        V = []; E = []; pos = [];
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${g}`, line: null }], { autoplay: false });
        return null;
      }
      V = g.vs; E = g.es;
      const key = inE.value.trim();
      const pre = Object.values(PRESET).find((p) => p.text === key);
      if (pre) pos = V.map((x) => pre.pos[x]);
      else if (key === lastText && lastPos) pos = lastPos;
      else pos = circlePos(V.length);
      lastText = key; lastPos = pos;
      player.setCode(mode === "K" ? CODE_K : CODE_T);
      const fr = mode === "K" ? runK() : runT();
      player.load(fr, { autoplay: autoplay !== false });
      return fr;
    }
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, "模式：Kosaraju", () => {
      mode = mode === "K" ? "T" : "K";
      modeBtn.textContent = mode === "K" ? "模式：Kosaraju" : "模式：Tarjan";
      go(null, false);
    }, "ghost");
    modeBtn.title = "Kosaraju：兩次 DFS（G 與 Gᵀ）；Tarjan：一次 DFS，用 dfn、low 與 stack";
    ui.button(player, "範例", () => go(PRESET.main), "ghost");
    ui.button(player, "單一 SCC", () => go(PRESET.one), "ghost");
    ui.button(player, "DAG", () => go(PRESET.dag), "ghost");
    ui.button(player, "互指加支線", () => go(PRESET.trap), "ghost");
    inE.addEventListener("keydown", (ev) => ev.key === "Enter" && go());

    const demo = go(PRESET.main, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範（Kosaraju）：第一次 DFS 在 G 上記下 d/f 與完成順序，接著把邊反向畫出 Gᵀ，依 f 由大到小挑起點做第二次 DFS，每棵樹塗一種顏色就是一個 SCC，最後縮點成 component DAG。按「模式」切換成 Tarjan，看 dfn、low 與 stack。也可以自己輸入邊（格式 起點>終點，頂點用一個字母或數字，只寫名稱代表孤立頂點；a>b b>a 兩條邊會畫成一條雙箭頭線）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const MP = PRESET.main.pos;
  const ME = PRESET.main.text.split(" ").map((t) => t.split(">"));
  const MCOMP = { a: 0, b: 0, c: 0, d: 1, e: 1, f: 1, g: 2, h: 3 };
  const MDF = { a: [1, 16], b: [2, 15], c: [3, 8], d: [9, 14], e: [10, 13], f: [11, 12], g: [4, 7], h: [5, 6] };
  const MTAR = { a: [1, 1], b: [2, 1], c: [3, 1], d: [6, 6], e: [7, 6], f: [8, 6], g: [4, 4], h: [5, 5] };
  const circ = (id, label, x, y, st, sub, tone) => ({ id, label: String(label), x, y, r: 20, state: st || "default", sub: sub || "", tone });
  const sameC = (u, v) => MCOMP[u] === MCOMP[v];

  // 圖 1：範例圖與它的 4 個 SCC
  figure("scc-example", () => {
    const nodes = [], edges = [], labels = [];
    Object.keys(MP).forEach((v) => nodes.push(circ("n" + v, v, MP[v][0], MP[v][1], "default", "", GT(MCOMP[v]))));
    ME.forEach(([u, v]) => edges.push({ from: "n" + u, to: "n" + v, directed: true, state: sameC(u, v) ? "default" : "muted", tone: sameC(u, v) ? GT(MCOMP[u]) : undefined, dashed: !sameC(u, v) }));
    const S = ["C1 = {a, b, c}", "C2 = {d, e, f}", "C3 = {g}", "C4 = {h}"];
    S.forEach((t, i) => {
      nodes.push({ id: "k" + i, label: "", x: 582, y: 56 + i * 34, shape: "box", w: 24, h: 18, state: "default", tone: GT(i) });
      labels.push({ id: "kt" + i, x: 602, y: 56 + i * 34, text: t, anchor: "start" });
    });
    labels.push({ id: "n1", x: 572, y: 210, text: "實線：SCC 內部的邊", anchor: "start" });
    labels.push({ id: "n2", x: 572, y: 234, text: "灰色虛線：跨元件的邊", anchor: "start" });
    return { width: 760, height: 350, nodes, edges, labels };
  });

  // 圖 2：縮點後的 component DAG
  figure("scc-condensation", () => {
    const P = [[90, 110], [290, 60], [290, 170], [490, 110]], S = ["{a, b, c}", "{d, e, f}", "{g}", "{h}"];
    const nodes = P.map((p, i) => ({ id: "c" + i, label: "C" + (i + 1), x: p[0], y: p[1], shape: "box", w: 54, h: 36, state: "default", tone: GT(i), sub: S[i] }));
    const edges = [[0, 1], [0, 2], [1, 3], [2, 3]].map(([a, b]) => ({ from: "c" + a, to: "c" + b, directed: true }));
    const labels = [
      { id: "l1", x: 90, y: 165, text: "源頭元件", cls: "strong", anchor: "middle" },
      { id: "l1b", x: 90, y: 187, text: "in-degree 0", anchor: "middle" },
      { id: "l2", x: 490, y: 165, text: "匯點元件", cls: "strong", anchor: "middle" },
      { id: "l2b", x: 490, y: 187, text: "out-degree 0", anchor: "middle" },
      { id: "l3", x: 620, y: 110, text: "沒有環", cls: "ok", anchor: "middle" },
    ];
    return { width: 680, height: 230, nodes, edges, labels };
  });

  // 圖 3：第一次 DFS 的 d/f，以及每個元件的 f(C)
  figure("scc-kosaraju-f", () => {
    const nodes = [], edges = [], labels = [], pointers = [];
    const fC = [16, 14, 7, 6];
    Object.keys(MP).forEach((v) => {
      nodes.push(circ("n" + v, v, MP[v][0], MP[v][1], "default", MDF[v].join("/"), GT(MCOMP[v])));
      if (MDF[v][1] === fC[MCOMP[v]]) pointers.push({ id: "p" + v, label: "max", target: "n" + v, dir: v === "g" ? "left" : "up", state: "compare" });
    });
    ME.forEach(([u, v]) => edges.push({ from: "n" + u, to: "n" + v, directed: true, state: sameC(u, v) ? "default" : "compare" }));
    ["f(C1) = 16", "f(C2) = 14", "f(C3) = 7", "f(C4) = 6"].forEach((t, i) => {
      nodes.push({ id: "k" + i, label: "", x: 582, y: 56 + i * 34, shape: "box", w: 24, h: 18, state: "default", tone: GT(i) });
      labels.push({ id: "kt" + i, x: 602, y: 56 + i * 34, text: t, anchor: "start" });
    });
    labels.push({ id: "m1", x: 572, y: 200, text: "max：元件內 f 最大的點", anchor: "start" });
    labels.push({ id: "m2", x: 572, y: 224, text: "藍色：跨元件的邊 C → C′", anchor: "start" });
    labels.push({ id: "m3", x: 572, y: 248, text: "都有 f(C) > f(C′)", cls: "ok", anchor: "start" });
    return { width: 760, height: 350, nodes, edges, labels, pointers };
  });

  // 圖 4：轉置圖
  figure("scc-transpose", () => {
    const nodes = [], edges = [], labels = [];
    Object.keys(MP).forEach((v) => nodes.push(circ("n" + v, v, MP[v][0], MP[v][1], "default", "f=" + MDF[v][1], GT(MCOMP[v]))));
    ME.forEach(([u, v]) => edges.push({ from: "n" + v, to: "n" + u, directed: true, state: sameC(u, v) ? "default" : "compare", tone: sameC(u, v) ? GT(MCOMP[u]) : undefined, dashed: !sameC(u, v) }));
    labels.push({ id: "t0", x: 572, y: 40, text: "Gᵀ：每條邊反向", cls: "strong", anchor: "start" });
    labels.push({ id: "t1", x: 572, y: 70, text: "元件內：仍然是環", anchor: "start" });
    labels.push({ id: "t2", x: 572, y: 94, text: "藍色虛線：跨元件的邊", anchor: "start" });
    labels.push({ id: "t3", x: 572, y: 118, text: "全部指向 f 更大的元件", anchor: "start" });
    labels.push({ id: "t4", x: 572, y: 160, text: "從 a（f = 16）出發", anchor: "start" });
    labels.push({ id: "t5", x: 572, y: 184, text: "只走得到 C1", cls: "ok", anchor: "start" });
    return { width: 760, height: 350, nodes, edges, labels };
  });

  // 圖 5：Tarjan 的 DFS 樹與 dfn/low
  figure("scc-tarjan-tree", () => {
    const nodes = [], edges = [], labels = [], pointers = [];
    const TREE = new Set(["ab", "bc", "cg", "gh", "bd", "de", "ef"]);
    const ONSTK = new Set(["ca", "fd"]);
    Object.keys(MP).forEach((v) => {
      nodes.push(circ("n" + v, v, MP[v][0], MP[v][1], "default", MTAR[v].join("/"), GT(MCOMP[v])));
      if (MTAR[v][0] === MTAR[v][1]) pointers.push({ id: "p" + v, label: "根", target: "n" + v, dir: v === "g" ? "left" : "up", state: "compare" });
    });
    ME.forEach(([u, v]) => {
      const k = u + v;
      edges.push({ from: "n" + u, to: "n" + v, directed: true, state: TREE.has(k) ? "visited" : ONSTK.has(k) ? "new" : "muted", dashed: !TREE.has(k) });
    });
    labels.push({ id: "t1", x: 572, y: 40, text: "下方數字：dfn/low", cls: "strong", anchor: "start" });
    labels.push({ id: "t2", x: 572, y: 70, text: "青色實線：tree edge", anchor: "start" });
    labels.push({ id: "t3", x: 572, y: 94, text: "紫色虛線：指向 stack", anchor: "start" });
    labels.push({ id: "t3b", x: 588, y: 116, text: "上的點（c→a、f→d）", anchor: "start" });
    labels.push({ id: "t4", x: 572, y: 142, text: "灰色虛線 f→h：h 已", anchor: "start" });
    labels.push({ id: "t4b", x: 588, y: 164, text: "輸出，忽略", anchor: "start" });
    labels.push({ id: "t5", x: 572, y: 196, text: "根：low = dfn 的點", anchor: "start" });
    labels.push({ id: "t6", x: 588, y: 218, text: "a、d、g、h", anchor: "start" });
    return { width: 760, height: 350, nodes, edges, labels, pointers };
  });

  // 圖 6：最少加幾條邊使圖強連通
  figure("scc-add-edges", () => {
    const P = { a: [70, 60], b: [70, 260], c: [230, 160], d: [350, 100], e: [350, 220], f: [520, 260], g: [520, 60] };
    const C = { a: 0, b: 1, c: 2, d: 2, e: 2, f: 3, g: 4 };
    // 源頭／匯點是角色分組，不是狀態：用分組色 g1＝源頭、g2＝匯點（CLAUDE.md 9.4），state 一律 default
    const TN = { a: "g1", b: "g1", f: "g2", g: "g2" };
    const nodes = Object.keys(P).map((v) => circ("n" + v, v, P[v][0], P[v][1], "default", "", TN[v]));
    const edges = [["a", "c"], ["b", "c"], ["c", "d"], ["d", "e"], ["e", "c"], ["e", "f"], ["d", "g"]]
      .map(([u, v]) => ({ from: "n" + u, to: "n" + v, directed: true, state: C[u] === C[v] ? "default" : "muted" }));
    edges.push({ from: "ng", to: "na", directed: true, state: "new", dashed: true });
    edges.push({ from: "nf", to: "nb", directed: true, state: "new", dashed: true });
    const labels = [
      { id: "l1", x: 70, y: 22, text: "源頭 {a}", anchor: "middle" },
      { id: "l2", x: 70, y: 302, text: "源頭 {b}", anchor: "middle" },
      { id: "l3", x: 520, y: 22, text: "匯點 {g}", anchor: "middle" },
      { id: "l4", x: 520, y: 302, text: "匯點 {f}", anchor: "middle" },
      { id: "l5", x: 300, y: 160, text: "{c, d, e}", cls: "strong", anchor: "middle" },
      { id: "l6", x: 590, y: 150, text: "紫色虛線：新加的 2 條邊", anchor: "start" },
      { id: "l7", x: 590, y: 174, text: "g→a、f→b", anchor: "start" },
    ];
    return { width: 780, height: 320, nodes, edges, labels };
  });

  // 圖 7：2-SAT 的 implication graph
  figure("scc-2sat", () => {
    const P = { x: [120, 140], y: [340, 140], nz: [230, 50], nx: [120, 250], ny: [340, 250], z: [230, 340] };
    const LBL = { x: "x", y: "y", nz: "¬z", nx: "¬x", ny: "¬y", z: "z" };
    const A = new Set(["x", "y", "nz"]);
    const nodes = Object.keys(P).map((v) => circ("n" + v, LBL[v], P[v][0], P[v][1], "default", "", A.has(v) ? "g1" : "g3"));   // 兩個 SCC 用分組色；避開 g2，免得和藍色的跨元件邊混淆
    const E2 = [["x", "y"], ["y", "x"], ["y", "nz"], ["nz", "x"], ["nx", "ny"], ["ny", "nx"], ["nx", "z"], ["z", "ny"], ["nx", "y"], ["ny", "x"]];
    const edges = E2.map(([u, v]) => ({ from: "n" + u, to: "n" + v, directed: true, state: A.has(u) === A.has(v) ? "default" : "compare", tone: A.has(u) === A.has(v) ? (A.has(u) ? "g1" : "g3") : undefined, dashed: A.has(u) !== A.has(v) }));
    const labels = [
      { id: "a", x: 450, y: 100, text: "A = {x, y, ¬z}", cls: "strong", anchor: "start" },
      { id: "a2", x: 450, y: 124, text: "匯點元件 → 字面為真", cls: "ok", anchor: "start" },
      { id: "c", x: 450, y: 195, text: "藍色虛線：B → A（¬x→y、¬y→x）", anchor: "start" },
      { id: "b", x: 450, y: 270, text: "B = {¬x, ¬y, z}", cls: "strong", anchor: "start" },
      { id: "b2", x: 450, y: 294, text: "源頭元件", anchor: "start" },
    ];
    return { width: 760, height: 380, nodes, edges, labels };
  });
})();
