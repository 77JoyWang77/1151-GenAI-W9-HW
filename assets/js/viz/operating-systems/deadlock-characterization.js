/* =====================================================================
   Deadlock Characterization and Prevention（死結的條件與預防）主題的視覺化
   - deadlock-rag   : 輸入資源（instance 數）與請求／配置邊，畫出 RAG，
                      先用 DFS 找環，再用圖歸約判斷是否真的死結
   - deadlock-order : 輸入各行程取得資源的順序，檢查是否遵守資源排序，
                      再畫出資源之間的等待方向找環
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/deadlock-characterization.c 原封不動取出（.work/extract.py）
  const CODE = {
    "cycle": [
      "int dfs(int u) {",
      "  color[u] = 1;",
      "  for (int v = 0; v < n + m; v++) {",
      "    int edge = u < n ? (v >= n && Req[u][v - n] > 0)   /* P -> R：請求邊 */",
      "                     : (v < n && Alloc[v][u - n] > 0); /* R -> P：配置邊 */",
      "    if (!edge) continue;",
      "    if (color[v] == 1) return 1;          /* 走回目前路徑上的點：有環 */",
      "    if (color[v] == 0 && dfs(v)) return 1;",
      "  }",
      "  color[u] = 2;                           /* 從 u 出發找不到環 */",
      "  return 0;",
      "}",
      "",
      "int hasCycle(void) {",
      "  memset(color, 0, sizeof color);",
      "  for (int u = 0; u < n + m; u++)",
      "    if (color[u] == 0 && dfs(u)) return 1;",
      "  return 0;",
      "}"
],
    "reduce": [
      "int reduce(int dead[]) {",
      "  int Work[MAXR], Finish[MAXP], changed = 1, cnt = 0;",
      "  for (int j = 0; j < m; j++) {",
      "    Work[j] = Inst[j];",
      "    for (int i = 0; i < n; i++) Work[j] -= Alloc[i][j];   /* 空著的 instance */",
      "  }",
      "  for (int i = 0; i < n; i++) Finish[i] = 0;",
      "  while (changed) {                       /* 一整輪都沒人能完成才停 */",
      "    changed = 0;",
      "    for (int i = 0; i < n; i++) {",
      "      if (Finish[i]) continue;",
      "      int ok = 1;",
      "      for (int j = 0; j < m; j++)",
      "        if (Req[i][j] > Work[j]) ok = 0;  /* 有一項請求滿足不了 */",
      "      if (ok) {                           /* 請求都給得起：它會跑完並歸還 */",
      "        for (int j = 0; j < m; j++) Work[j] += Alloc[i][j];",
      "        Finish[i] = 1;",
      "        changed = 1;",
      "      }",
      "    }",
      "  }",
      "  for (int i = 0; i < n; i++) { dead[i] = !Finish[i]; cnt += dead[i]; }",
      "  return cnt;",
      "}"
],
    "order": [
      "int followsOrder(const int seq[], int len) {",
      "  int top = -1;                    /* 目前手上編號最大的資源 */",
      "  for (int k = 0; k < len; k++) {",
      "    if (seq[k] <= top) return k;   /* 編號沒有比手上的大：違反順序 */",
      "    top = seq[k];",
      "  }",
      "  return -1;",
      "}"
],
  };

  const RAG_CODE = CODE.cycle.concat([""], CODE.reduce);
  const ORD_CODE = CODE.order;
  const lnIn = (code) => (s, from = 0) => code.findIndex((l, k) => k >= from && l.includes(s)) + 1;
  const ln = lnIn(RAG_CODE), lo = lnIn(ORD_CODE);
  const HC = ln("int hasCycle(void)") - 1;                 // hasCycle 開始的位置（0 起算）
  const L = {
    start: ln("if (color[u] == 0 && dfs(u))"),
    visit: [ln("int dfs(int u)"), ln("color[u] = 1;")],
    edge: [ln("int edge = u < n"), ln("v < n && Alloc")],
    back: ln("if (color[v] == 1) return 1;"),
    recur: ln("if (color[v] == 0 && dfs(v))"),
    done: ln("color[u] = 2;"),
    noCycle: ln("return 0;", HC),
    init: [ln("Work[j] = Inst[j];"), ln("Work[j] -= Alloc[i][j]")],
    cmp: [ln("for (int j = 0; j < m; j++)", ln("int ok = 1;")), ln("if (Req[i][j] > Work[j]) ok = 0;")],
    give: [ln("Work[j] += Alloc[i][j];"), ln("Finish[i] = 1;")],
    again: ln("while (changed)"),
    dead: ln("dead[i] = !Finish[i]"),
  };
  const LO = {
    init: lo("int top = -1;"),
    cmp: lo("if (seq[k] <= top) return k;"),
    ok: lo("top = seq[k];"),
    all: lo("return -1;"),
  };

  // ---------------- 解析輸入 ----------------
  // 資源："R1:1 R2:2"；邊："R1->P1 P1->R2*2"（P→R 請求邊，R→P 配置邊，*k 表示 k 條）
  function parseRag(resText, edgeText) {
    const res = [], rIdx = {};
    const rt = resText.trim().split(/[\s,，]+/).filter(Boolean);
    if (!rt.length) return { err: "請輸入資源，例如 R1:1 R2:2（名稱:instance 數）。" };
    for (const t of rt) {
      const mm = /^R(\d{1,2}):(\d+)$/i.exec(t);
      if (!mm) return { err: `看不懂資源「${esc(t)}」，格式是 R編號:instance 數，例如 R1:2。` };
      const name = "R" + Number(mm[1]), k = Number(mm[2]);
      if (k < 1 || k > 4) return { err: `${name} 的 instance 數要在 1～4 之間。` };
      if (name in rIdx) return { err: `${name} 重複定義了。` };
      rIdx[name] = res.length; res.push({ name, k });
    }
    if (res.length > 4) return { err: "資源最多 4 種（畫面放不下更多）。" };
    const et = edgeText.trim().split(/[\s,，;；]+/).filter(Boolean);
    if (!et.length) return { err: "請輸入邊，例如 R1->P1 P1->R2。" };
    const raw = [], pset = new Set();
    for (const t of et) {
      const mm = /^([PR])(\d{1,2})->([PR])(\d{1,2})(?:\*(\d+))?$/i.exec(t);
      if (!mm) return { err: `看不懂邊「${esc(t)}」，格式是 P1->R2（請求）或 R1->P1（配置），多條可寫 R1->P1*2。` };
      const a = mm[1].toUpperCase() + Number(mm[2]), b = mm[3].toUpperCase() + Number(mm[4]), c = mm[5] ? Number(mm[5]) : 1;
      if (a[0] === b[0]) return { err: `「${esc(t)}」連接兩個${a[0] === "P" ? "行程" : "資源"}：RAG 的邊只會是 P→R（請求）或 R→P（配置）。` };
      if (c < 1 || c > 4) return { err: `「${esc(t)}」的條數要在 1～4 之間。` };
      const p = a[0] === "P" ? a : b, r = a[0] === "R" ? a : b;
      if (!(r in rIdx)) return { err: `邊「${esc(t)}」用到的 ${r} 不在資源清單裡，先在第一個輸入框定義它。` };
      pset.add(p); raw.push({ p, r, req: a[0] === "P", c });
    }
    const procs = [...pset].sort((x, y) => Number(x.slice(1)) - Number(y.slice(1)));
    if (procs.length > 5) return { err: "行程最多 5 個（畫面放不下更多）。" };
    const n = procs.length, m = res.length, pIdx = {};
    procs.forEach((p, i) => (pIdx[p] = i));
    const alloc = procs.map(() => res.map(() => 0)), req = procs.map(() => res.map(() => 0));
    raw.forEach((e) => { (e.req ? req : alloc)[pIdx[e.p]][rIdx[e.r]] += e.c; });
    for (let j = 0; j < m; j++) {
      const s = alloc.reduce((t, a) => t + a[j], 0);
      if (s > res[j].k) return { err: `${res[j].name} 只有 ${res[j].k} 個 instance，卻配置出去 ${s} 個。` };
      for (let i = 0; i < n; i++)
        if (alloc[i][j] + req[i][j] > res[j].k)
          return { err: `${procs[i]} 已持有 ${alloc[i][j]} 個 ${res[j].name}、又要 ${req[i][j]} 個，超過總數 ${res[j].k}，永遠不可能滿足（這是程式錯誤，不是死結問題）。` };
    }
    const edgeCount = alloc.flat().filter(Boolean).length + req.flat().filter(Boolean).length;
    if (edgeCount > 12) return { err: "邊太多了（最多 12 種不同的邊），步驟會太長。" };
    return { procs, res, alloc, req };
  }

  // ---------------- 畫 RAG ----------------
  const W = 560, H = 330, PY = 80, RY = 222;
  function layout(G) {
    const n = G.procs.length, m = G.res.length;
    const px = (i) => (n === 1 ? W / 2 : 90 + (i * (W - 140)) / (n - 1));
    const rx = (j) => (m === 1 ? W / 2 : 120 + (j * (W - 200)) / (m - 1));
    // 每個 instance 是資源方框裡的一個小點；配置出去的點記下屬於誰
    const owner = G.res.map((r, j) => {
      const o = [];
      G.procs.forEach((p, i) => { for (let c = 0; c < G.alloc[i][j]; c++) o.push(i); });
      while (o.length < r.k) o.push(-1);
      return o;
    });
    return { px, rx, owner };
  }

  function ragFrame(G, S, caption, line) {
    const g = layout(G), nodes = [], edges = [], labels = [];
    const fin = S.fin || [];
    labels.push({ id: "tp", x: 16, y: PY, text: "行程", cls: "title", anchor: "start" });
    labels.push({ id: "tr", x: 16, y: RY, text: "資源", cls: "title", anchor: "start" });
    G.procs.forEach((p, i) => nodes.push({ id: p, label: p, x: g.px(i), y: PY, state: (S.pst && S.pst[i]) || (fin[i] ? "found" : "default") }));
    G.res.forEach((r, j) => {
      const w = 26 + 18 * r.k, x = g.rx(j);
      nodes.push({ id: r.name, label: "", shape: "box", x, y: RY, w, h: 32, sub: r.name + (r.k > 1 ? ` ×${r.k}` : ""), state: (S.rst && S.rst[j]) || "default" });
      g.owner[j].forEach((o, t) => {
        const own = o >= 0 && !fin[o];
        nodes.push({ id: `${r.name}.${t}`, label: "", x: x - ((r.k - 1) * 18) / 2 + t * 18, y: RY, r: 5, state: own ? (S.dst && S.dst[`${j}.${t}`]) || "default" : "muted" });
        if (own) edges.push({ from: `${r.name}.${t}`, to: G.procs[o], directed: true, state: (S.est && S.est[`a${o}.${j}`]) || "default" });
      });
    });
    G.procs.forEach((p, i) => G.res.forEach((r, j) => {
      if (!G.req[i][j] || fin[i]) return;
      edges.push({ from: p, to: r.name, directed: true, dashed: false, state: (S.est && S.est[`q${i}.${j}`]) || "default" });
      if (G.req[i][j] > 1) {
        const x = (g.px(i) + g.rx(j)) / 2, y = (PY + RY) / 2;
        labels.push({ id: `qc${i}.${j}`, x: x + 12, y: y - 8, text: "×" + G.req[i][j], cls: "strong", anchor: "start" });
      }
    }));
    if (S.work) labels.push({ id: "work", x: 16, y: 282, text: "Work（空著的 instance）：" + G.res.map((r, j) => `${r.name} = ${S.work[j]}`).join("，"), cls: "strong", anchor: "start" });
    if (S.msg) labels.push({ id: "msg", x: 16, y: 310, text: S.msg, cls: "strong " + (S.msgCls || ""), anchor: "start" });
    return { nodes, edges, labels, caption, line };
  }

  // ---------------- 演算法：DFS 找環，再圖歸約 ----------------
  function runRag(G) {
    const r = new Recorder(), n = G.procs.length, m = G.res.length, N = n + m;
    const name = (u) => (u < n ? G.procs[u] : G.res[u - n].name);
    const adj = (u) => {
      const out = [];
      for (let v = 0; v < N; v++) {
        if (u < n ? v >= n && G.req[u][v - n] > 0 : v < n && G.alloc[v][u - n] > 0) out.push(v);
      }
      return out;
    };
    const ekey = (u, v) => (u < n ? `q${u}.${v - n}` : `a${v}.${u - n}`);
    const color = new Array(N).fill(0), path = [];
    const S = { pst: [], rst: [], est: {} };
    const paint = () => {
      for (let u = 0; u < N; u++) {
        const st = color[u] === 1 ? "compare" : color[u] === 2 ? "visited" : null;
        if (u < n) S.pst[u] = st; else S.rst[u - n] = st;
      }
    };
    const kinds = (u, v) => (u < n ? `請求邊：${name(u)} 在等 ${name(v)}` : `配置邊：${name(u)} 有 instance 在 ${name(v)} 手上`);
    r.push(ragFrame(G, {}, `RAG 畫好了：上排圓形是行程，下排方框是資源，方框裡每個小點是一個 instance。<b>P → R</b> 是請求邊（在等），<b>R 的小點 → P</b> 是配置邊（已持有）。先用 DFS 找環。`, null));
    let cyc = null;
    function dfs(u) {
      color[u] = 1; path.push(u); paint();
      r.push(ragFrame(G, S, `走到 <b>${name(u)}</b>，標成「在目前路徑上」（color = 1，藍色）。目前路徑：${path.map(name).join(" → ")}。`, L.visit));
      for (const v of adj(u)) {
        const k = ekey(u, v);
        S.est[k] = "compare";
        if (color[v] === 1) {
          const at = path.indexOf(v);
          cyc = path.slice(at).concat([v]);
          r.push(ragFrame(G, S, `沿著${kinds(u, v)}。${name(v)} 已經在目前的路徑上，走回來了：<b>有環</b>。`, L.back));
          return true;
        }
        if (color[v] === 2) {
          r.push(ragFrame(G, S, `沿著${kinds(u, v)}。但 ${name(v)} 之前已經走完（color = 2），從它出發找不到環，不必再走。`, L.recur));
          S.est[k] = "visited";
          continue;
        }
        r.push(ragFrame(G, S, `沿著${kinds(u, v)}。${name(v)} 還沒走過，遞迴往下走。`, L.recur));
        if (dfs(v)) return true;
        S.est[k] = "visited";
      }
      color[u] = 2; path.pop(); paint();
      r.push(ragFrame(G, S, `${name(u)} 的出邊都看完了，從它出發不會回到路徑上，標成「走完了」（color = 2，青色），退回上一層。`, L.done));
      return false;
    }
    let found = false;
    for (let u = 0; u < N && !found; u++) {
      if (color[u] !== 0) continue;
      paint();
      r.push(ragFrame(G, S, `hasCycle：${name(u)} 還沒走過，從它開始 DFS。`, L.start));
      found = dfs(u);
    }
    if (!found) {
      paint();
      r.push(ragFrame(G, Object.assign({}, S, { msg: "沒有環 → 一定沒有死結", msgCls: "ok" }), `所有點都走完了，<b>沒有環</b>。環是死結的<b>必要條件</b>（沒有循環等待就不會死結），所以這張圖<b>一定沒有死結</b>，不用再歸約。`, L.noCycle));
      return r.frames;
    }
    // 標出環
    const C = { pst: [], rst: [], est: {} };
    cyc.forEach((u, k) => {
      if (u < n) C.pst[u] = "active"; else C.rst[u - n] = "active";
      if (k + 1 < cyc.length) C.est[ekey(u, cyc[k + 1])] = "active";
    });
    const cycRes = cyc.slice(0, -1).filter((u) => u >= n).map((u) => G.res[u - n]);
    const single = cycRes.every((x) => x.k === 1);
    const multi = cycRes.filter((x) => x.k > 1).map((x) => x.name);
    r.push(ragFrame(G, Object.assign({}, C, { msg: "環：" + cyc.map(name).join(" → "), msgCls: "warn" }),
      single
        ? `找到環 ${cyc.map(name).join(" → ")}（橘色）。環上的資源<b>都只有一個 instance</b>：每個資源都被下一個行程拿著，而那個行程又在等下一個資源，誰都放不掉，<b>環上的行程一定死結</b>。接著用歸約找出所有卡住的行程。`
        : `找到環 ${cyc.map(name).join(" → ")}（橘色）。但 ${multi.join("、")} 有多個 instance，可能有環外的行程拿著其中一個、做完就會放出來，所以<b>有環不一定死結</b>，要用圖歸約判斷。`,
      L.back));
    // 圖歸約
    const fin = new Array(n).fill(false);
    const work = G.res.map((x, j) => x.k - G.alloc.reduce((t, a) => t + a[j], 0));
    const RS = () => ({ fin: fin.slice(), work: work.slice(), pst: [], rst: [], est: {} });
    r.push(ragFrame(G, RS(), `<b>圖歸約</b>：Work 先設成空著的 instance 數（灰白小點）= ${G.res.map((x, j) => `${x.name} ${work[j]}`).join("、")}。只要某個行程的請求全部 ≤ Work，它就拿得到、會跑完，把手上的 instance 全部還回來，它的邊全部擦掉。`, L.init));
    let changed = true, pass = 0;
    while (changed) {
      changed = false; pass++;
      if (pass > 1) r.push(ragFrame(G, RS(), `這一輪有行程完成、Work 變多了（changed = 1），<b>從 ${G.procs[0]} 再掃一輪</b>，剛才等不到的現在可能拿得到。`, L.again));
      for (let i = 0; i < n; i++) {
        if (fin[i]) continue;
        const short = G.res.map((x, j) => (G.req[i][j] > work[j] ? j : -1)).filter((j) => j >= 0);
        const wants = G.res.map((x, j) => (G.req[i][j] ? `${x.name} ${G.req[i][j]} 個` : "")).filter(Boolean);
        const st = RS(); st.pst[i] = "compare";
        G.res.forEach((x, j) => { if (G.req[i][j]) st.est[`q${i}.${j}`] = short.includes(j) ? "removed" : "compare"; });
        if (short.length) {
          r.push(ragFrame(G, st, `看 ${G.procs[i]}：它要 ${wants.join("、")}，但 ${short.map((j) => `${G.res[j].name} 只空 ${work[j]} 個`).join("、")}（紅色虛線），現在拿不到，<b>先跳過</b>。`, L.cmp));
          continue;
        }
        r.push(ragFrame(G, st, wants.length ? `看 ${G.procs[i]}：它要 ${wants.join("、")}，每一項都 ≤ Work，請求滿足得了。` : `看 ${G.procs[i]}：它<b>沒有在等任何資源</b>（沒有請求邊），一定能跑完。`, L.cmp));
        const held = G.res.map((x, j) => (G.alloc[i][j] ? `${x.name} ${G.alloc[i][j]} 個` : "")).filter(Boolean);
        G.res.forEach((x, j) => (work[j] += G.alloc[i][j]));
        fin[i] = true; changed = true;
        r.push(ragFrame(G, RS(), `${G.procs[i]} 跑完（綠色），${held.length ? "歸還 " + held.join("、") : "手上本來就沒有資源"}，它的邊全部擦掉。Work 變成 ${G.res.map((x, j) => `${x.name} ${work[j]}`).join("、")}。`, L.give));
      }
    }
    const dead = G.procs.filter((p, i) => !fin[i]);
    const fs = RS(); fin.forEach((f, i) => { if (!f) fs.pst[i] = "removed"; });
    if (!dead.length) {
      fs.msg = "有環，但沒有死結"; fs.msgCls = "ok";
      r.push(ragFrame(G, fs, `整輪沒有新的行程能完成，而且<b>所有行程都跑完了</b>：圖被完全歸約，<b>沒有死結</b>。雖然有環，環外的行程放出的 instance 把環解開了，這就是「多 instance 時有環不一定死結」。`, L.dead));
    } else {
      fs.msg = "死結的行程：" + dead.join("、"); fs.msgCls = "warn";
      r.push(ragFrame(G, fs, `整輪都沒有行程能完成（changed = 0），剩下的 <b>${dead.join("、")}</b>（紅色）的請求永遠等不到：它們<b>死結</b>了。${dead.length < n ? "其他行程能跑完，不受影響。" : ""}`, L.dead));
    }
    return r.frames;
  }

  const PRE = {
    single: ["R1:1 R2:1", "R1->P1 P1->R2 R2->P2 P2->R1"],
    nodl: ["R1:2 R2:1", "R1->P1 P1->R2 R2->P2 P2->R1 R1->P3"],
    dl: ["R1:2 R2:1", "R1->P1 P1->R2 R2->P2 P2->R1 R1->P3 P3->R2"],
    chain: ["R1:1 R2:1", "R1->P1 P2->R1 R2->P2 P3->R2"],
  };

  register("deadlock-rag", function (root) {
    const player = new Player(root, {
      title: "Resource-Allocation Graph 資源配置圖",
      width: W, height: H, code: RAG_CODE,
      legend: [["compare", "DFS 路徑上／正在比較"], ["visited", "DFS 已走完"], ["active", "環"], ["found", "能跑完"], ["removed", "等不到／死結"], ["muted", "空著的 instance"]],
    });
    const inR = ui.input(player, { placeholder: "資源，例如 R1:1 R2:2", value: PRE.single[0], width: 130 });
    const inE = ui.input(player, { placeholder: "邊，例如 R1->P1 P1->R2", value: PRE.single[1], width: 250 });
    function fail(msg) {
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    function go() {
      const G = parseRag(inR.value, inE.value);
      if (G.err) { inE.classList.add("is-error"); setTimeout(() => inE.classList.remove("is-error"), 700); fail(G.err); return; }
      player.load(runRag(G));
    }
    const use = (k) => { inR.value = PRE[k][0]; inE.value = PRE[k][1]; go(); };
    ui.button(player, "判斷死結", go);
    ui.button(player, "單一 instance 有環", () => use("single"), "ghost");
    ui.button(player, "有環沒死結", () => use("nodl"), "ghost");
    ui.button(player, "多 instance 死結", () => use("dl"), "ghost");
    ui.button(player, "沒有環", () => use("chain"), "ghost");
    [inR, inE].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    const demo = runRag(parseRag(PRE.nodl[0], PRE.nodl[1]));
    inR.value = PRE.nodl[0]; inE.value = PRE.nodl[1];
    demo[0].caption = iconHTML("play") + " 按播放看示範：這張圖有環，但 R1 有兩個 instance，到底有沒有死結？" + "<br>" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ---------------- 資源排序檢查 ----------------
  function parseOrder(text) {
    const parts = text.split(/[;；\n]+/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return { err: "請輸入每個行程取得資源的順序，例如 P1: R1 R3; P2: R3 R1。" };
    if (parts.length > 4) return { err: "最多 4 個行程。" };
    const procs = [], names = new Set();
    for (const s of parts) {
      const mm = /^(P\d{1,2})\s*[:：]\s*(.+)$/i.exec(s);
      if (!mm) return { err: `看不懂「${esc(s)}」，每段的格式是 P1: R1 R3。` };
      const name = mm[1].toUpperCase();
      if (names.has(name)) return { err: `${name} 出現兩次。` };
      names.add(name);
      const seq = [];
      for (const t of mm[2].trim().split(/[\s,，]+/)) {
        const r = /^R([1-6])$/i.exec(t);
        if (!r) return { err: `「${esc(t)}」不是 R1～R6 的資源。` };
        seq.push(Number(r[1]));
      }
      if (seq.length > 5) return { err: `${name} 最多取得 5 個資源。` };
      procs.push({ name, seq });
    }
    return { procs };
  }

  const OW = 680, OH = 300, CX = 560, CY = 160, CR = 88;
  function ordFrame(D, S, caption, line) {
    const nodes = [], labels = [], edges = [];
    labels.push({ id: "t1", x: 16, y: 26, text: "持有期間依序取得的資源", cls: "title", anchor: "start" });
    D.procs.forEach((p, i) => {
      const y = 70 + i * 50;
      labels.push({ id: "pn" + i, x: 40, y, text: p.name, cls: "strong" });
      p.seq.forEach((r, k) => nodes.push({ id: `b${i}.${k}`, label: "R" + r, shape: "box", x: 96 + k * 54, y, w: 44, h: 32, state: (S.b && S.b[`${i}.${k}`]) || "default" }));
      if (S.top && S.top[i] != null) labels.push({ id: "top" + i, x: 96 + p.seq.length * 54 - 10, y, text: S.top[i] < 0 ? "手上：無" : "手上最大：R" + S.top[i], cls: S.topCls && S.topCls[i] || "", anchor: "start" });
    });
    if (S.graph) {
      labels.push({ id: "t2", x: CX, y: 26, text: "資源之間的等待方向", cls: "title" });
      const rs = S.graph.res, pos = {};
      rs.forEach((r, k) => {
        const a = -Math.PI / 2 + (2 * Math.PI * k) / rs.length;
        pos[r] = [CX + CR * Math.cos(a), CY + CR * Math.sin(a)];
        nodes.push({ id: "g" + r, label: "R" + r, x: pos[r][0], y: pos[r][1], r: 19, state: (S.graph.st && S.graph.st[r]) || "default" });
      });
      S.graph.edges.forEach(([a, b]) => edges.push({ from: "g" + a, to: "g" + b, directed: true, state: (S.graph.est && S.graph.est[a + "-" + b]) || (a < b ? "default" : "removed") }));
    }
    return { nodes, edges, labels, caption, line };
  }

  function runOrder(D) {
    const r = new Recorder(), S = { b: {}, top: {}, topCls: {} };
    r.push(ordFrame(D, S, `規則：資源編號 R1 &lt; R2 &lt; …，每個行程<b>手上拿著資源時，只能再要編號更大的</b>。逐一檢查每個行程的取得順序。`, null));
    const bad = [];
    D.procs.forEach((p, i) => {
      let top = -1;
      S.top[i] = -1;
      r.push(ordFrame(D, S, `檢查 ${p.name}：top = −1，代表手上還沒有資源。`, LO.init));
      for (let k = 0; k < p.seq.length; k++) {
        const v = p.seq[k];
        S.b[`${i}.${k}`] = "compare";
        if (v <= top) {
          S.b[`${i}.${k}`] = "removed";
          for (let t = k + 1; t < p.seq.length; t++) S.b[`${i}.${t}`] = "muted";
          S.topCls[i] = "warn";
          bad.push(p.name);
          r.push(ordFrame(D, S, `${p.name} 拿著 R${top} 又要 R${v}：${v} ≤ ${top}，<b>違反順序</b>（回傳 ${k}，第 ${k + 1} 次取得）。後面不用再看。`, LO.cmp));
          return;
        }
        top = v; S.top[i] = v; S.b[`${i}.${k}`] = "found";
        r.push(ordFrame(D, S, `${p.name} 要 R${v}：${v} &gt; ${k ? "手上最大的 " + p.seq[k - 1] : "−1"}，合法，top 更新成 ${v}。`, [LO.cmp, LO.ok]));
      }
      S.topCls[i] = "ok";
      r.push(ordFrame(D, S, `${p.name} 每次都要編號更大的資源，<b>遵守順序</b>（回傳 −1）。`, LO.all));
    });
    // 資源等待方向圖：拿著 a 時要 b，就畫 a → b
    const set = new Set(), es = [];
    D.procs.forEach((p) => p.seq.forEach((b, k) => { for (let t = 0; t < k; t++) { const a = p.seq[t]; if (a !== b && !set.has(a + "-" + b)) { set.add(a + "-" + b); es.push([a, b]); } } }));
    const res = [...new Set(D.procs.flatMap((p) => p.seq))].sort((a, b) => a - b);
    // 找環
    const adj = {}; res.forEach((x) => (adj[x] = [])); es.forEach(([a, b]) => adj[a].push(b));
    const col = {}, st = []; let cyc = null;
    const dfs = (u) => { col[u] = 1; st.push(u); for (const v of adj[u]) { if (col[v] === 1) { cyc = st.slice(st.indexOf(v)).concat([v]); return true; } if (!col[v] && dfs(v)) return true; } col[u] = 2; st.pop(); return false; };
    res.some((u) => !col[u] && dfs(u));
    const G = { res, edges: es, st: {}, est: {} };
    S.graph = G;
    r.push(ordFrame(D, S, `右邊把「拿著 a 時又要 b」畫成 a → b。遵守順序的行程只會畫出<b>由小到大</b>的邊（灰色）；違反順序才會出現由大到小的邊（紅色虛線）。死結需要行程循環等待，對應到這張圖就是<b>環</b>。`, null));
    if (cyc) {
      cyc.forEach((x, k) => { G.st[x] = "active"; if (k + 1 < cyc.length) G.est[x + "-" + cyc[k + 1]] = "active"; });
      r.push(ordFrame(D, S, `找到環 ${cyc.map((x) => "R" + x).join(" → ")}：只要時機不巧（每個行程都剛好拿到環上的前一個資源），就會<b>循環等待而死結</b>。修法：讓 ${bad.join("、")} 改成由小到大取得。`, null));
    } else if (bad.length) {
      r.push(ordFrame(D, S, `${bad.join("、")} 違反順序，但這組行程的等待方向<b>沒有形成環</b>，所以現在這組不會死結。不過規則一旦被破壞就失去保證，之後加入一個反方向取得的行程就可能死結。`, null));
    } else {
      r.push(ordFrame(D, S, `所有邊都由小往大，<b>不可能有環</b>：沿著邊走，編號只會越來越大，永遠回不到起點。所以 circular wait 不可能成立，這組行程<b>不會死結</b>。`, null));
    }
    return r.frames;
  }

  const OPRE = {
    good: "P1: R1 R3 R4; P2: R2 R3; P3: R1 R2 R4",
    bad: "P1: R1 R2; P2: R2 R1",
    nocyc: "P1: R1 R3; P2: R3 R2; P3: R2 R4",
  };
  register("deadlock-order", function (root) {
    const player = new Player(root, {
      title: "Resource Ordering 資源排序檢查",
      width: OW, height: OH, code: ORD_CODE, wide: true,
      legend: [["compare", "正在檢查"], ["found", "合法"], ["removed", "違反順序"], ["active", "環"], ["muted", "不用再看"]],
    });
    const inp = ui.input(player, { placeholder: "P1: R1 R3; P2: R3 R1", value: OPRE.bad, width: 280 });
    function go() {
      const D = parseOrder(inp.value);
      if (D.err) {
        inp.classList.add("is-error"); setTimeout(() => inp.classList.remove("is-error"), 700);
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${D.err}`, line: null }], { autoplay: false });
        return;
      }
      player.load(runOrder(D));
    }
    ui.button(player, "檢查", go);
    ui.button(player, "都遵守", () => { inp.value = OPRE.good; go(); }, "ghost");
    ui.button(player, "互相反向", () => { inp.value = OPRE.bad; go(); }, "ghost");
    ui.button(player, "違反但無環", () => { inp.value = OPRE.nocyc; go(); }, "ghost");
    inp.addEventListener("keydown", (e) => e.key === "Enter" && go());
    const demo = runOrder(parseOrder(OPRE.bad));
    demo[0].caption = iconHTML("play") + " 按播放看示範：兩個行程用相反的順序取得 R1、R2。<br>" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ---------------- 靜態圖 ----------------
  const dot = (id, x, y, st) => ({ id, label: "", x, y, r: 5, state: st || "default" });
  const rbox = (id, name, x, y, k, st) => ({ id, label: "", shape: "box", x, y, w: 26 + 18 * k, h: 32, sub: name + (k > 1 ? " ×" + k : ""), state: st || "default" });
  const dotsOf = (id, x, y, k) => Array.from({ length: k }, (_, t) => ({ id: `${id}.${t}`, x: x - ((k - 1) * 18) / 2 + t * 18, y }));

  figure("deadlock-four-conditions", () => {
    const nodes = [
      { id: "P1", label: "P1", x: 80, y: 70, state: "compare" }, { id: "P2", label: "P2", x: 250, y: 200, state: "compare" },
      rbox("R1", "R1", 80, 200, 1), rbox("R2", "R2", 250, 70, 1),
      dot("R1.0", 80, 200), dot("R2.0", 250, 70),
    ];
    const edges = [
      { from: "R1.0", to: "P1", directed: true, state: "active" }, { from: "P1", to: "R2", directed: true, state: "removed" },
      { from: "R2.0", to: "P2", directed: true, state: "active" }, { from: "P2", to: "R1", directed: true, state: "removed" },
    ];
    const T = (id, y, a, b) => [{ id: id + "a", x: 330, y, text: a, cls: "strong", anchor: "start" }, { id: id + "b", x: 330, y: y + 20, text: b, anchor: "start" }];
    return {
      width: 680, height: 260, nodes, edges,
      labels: [].concat(
        T("c1", 36, "Mutual exclusion 互斥", "R1、R2 一次只能給一個行程"),
        T("c2", 92, "Hold and wait 持有並等待", "P1 拿著 R1，同時在等 R2"),
        T("c3", 148, "No preemption 不可搶奪", "R2 只能等 P2 自己放，不能搶"),
        T("c4", 204, "Circular wait 循環等待", "P1 → R2 → P2 → R1 → P1"),
      ),
    };
  });

  figure("deadlock-cycle-multi", () => {
    const nodes = [], edges = [], labels = [];
    [0, 340].forEach((dx, side) => {
      const s = side ? "b" : "a";
      nodes.push({ id: s + "P1", label: "P1", x: dx + 60, y: 70, state: side ? "removed" : "found" }, { id: s + "P2", label: "P2", x: dx + 170, y: 70, state: side ? "removed" : "found" }, { id: s + "P3", label: "P3", x: dx + 280, y: 70, state: side ? "removed" : "found" });
      nodes.push(rbox(s + "R1", "R1", dx + 115, 200, 2), rbox(s + "R2", "R2", dx + 245, 200, 1));
      dotsOf(s + "R1", dx + 115, 200, 2).concat(dotsOf(s + "R2", dx + 245, 200, 1)).forEach((d) => nodes.push(dot(d.id, d.x, d.y)));
      edges.push({ from: s + "R1.0", to: s + "P1", directed: true, state: "active" }, { from: s + "P1", to: s + "R2", directed: true, state: "active" },
        { from: s + "R2.0", to: s + "P2", directed: true, state: "active" }, { from: s + "P2", to: s + "R1", directed: true, state: "active" },
        { from: s + "R1.1", to: s + "P3", directed: true });
      if (side) edges.push({ from: s + "P3", to: s + "R2", directed: true, state: "removed" });
      labels.push({ id: s + "t", x: dx + 170, y: 22, text: side ? "(b) P3 也在等 R2：死結" : "(a) P3 不等任何資源：沒有死結", cls: side ? "warn" : "ok" });
      labels.push({ id: s + "n", x: dx + 170, y: 262, text: side ? "誰都拿不到，P1、P2、P3 全部卡住" : "P3 做完還回 R1 → P2 → P1", anchor: "middle" });
    });
    return { width: 680, height: 285, nodes, edges, labels };
  });

  figure("deadlock-resource-ordering", () => {
    const nodes = [], edges = [], labels = [];
    // 上下交錯擺放，跨過中間節點的邊才不會和其他邊重疊
    for (let k = 1; k <= 5; k++) nodes.push({ id: "o" + k, label: "R" + k, x: 80 + (k - 1) * 120, y: k % 2 ? 150 : 80, r: 22, state: "default" });
    [[1, 2], [2, 4], [4, 5], [1, 3], [3, 4]].forEach(([a, b]) => edges.push({ from: "o" + a, to: "o" + b, directed: true, state: "found" }));
    edges.push({ from: "o5", to: "o2", directed: true, state: "removed" });
    labels.push({ id: "l1", x: 320, y: 28, text: "拿著 Ri 時只能再要 Rj（j > i）：允許的等待方向一律由小到大", cls: "ok" });
    labels.push({ id: "l2", x: 320, y: 206, text: "要形成環，至少要有一條由大到小的邊（紅色虛線 R5 → R2），而它違反規則", cls: "warn" });
    return { width: 640, height: 230, nodes, edges, labels };
  });

  figure("deadlock-min-resources", () => {
    const nodes = [], labels = [];
    const rows = [{ y: 70, extra: false }, { y: 190, extra: true }];
    rows.forEach((row, ri) => {
      labels.push({ id: "h" + ri, x: 20, y: row.y - 44, text: row.extra ? "(b) 9 個 = 4 × 2 + 1：多出的 1 個給誰，誰就湊滿 3 個" : "(a) 8 個 = 4 × (3 − 1)：每人各拿 2 個，全部卡住", cls: row.extra ? "ok" : "warn", anchor: "start" });
      for (let i = 0; i < 4; i++) {
        const x0 = 40 + i * 155;
        labels.push({ id: `p${ri}${i}`, x: x0, y: row.y, text: "P" + (i + 1), cls: "strong", anchor: "start" });
        for (let c = 0; c < 3; c++) {
          const full = c < 2 || (row.extra && i === 0);
          nodes.push({ id: `c${ri}${i}${c}`, label: "", shape: "box", x: x0 + 48 + c * 30, y: row.y, w: 24, h: 24,
            state: full ? (row.extra && i === 0 ? "found" : "removed") : "ghost" });
        }
      }
    });
    return { width: 640, height: 230, nodes, labels };
  });
})();
