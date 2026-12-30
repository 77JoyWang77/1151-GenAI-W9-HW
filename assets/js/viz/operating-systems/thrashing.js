/* =====================================================================
   Frame Allocation and Thrashing（頁框配置與 Thrashing）主題的圖與動畫
   - thrashing-ws    : 輸入參考串列與 Δ，逐步移動視窗列出 WS(t)、WSS，畫出 WSS–t 曲線；
                       「判斷 thrashing」輸入多個行程的 WSS 與 m，D > m 時依序暫停行程
   - thrashing-array : 輸入陣列大小、元素大小、頁大小、frame 數，逐列／逐行走訪，
                       用 LRU 逐步算 page fault 數，「兩種對照」並列結果
   - 靜態圖：配置比較、惡性循環、CPU 使用率曲線、working-set 視窗、PFF 上下限
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/thrashing.c 原封不動取出（.work/build_js.py 產生）
  const CODES = {
  "ws": [
    "/* WS(t)：從第 t 次參考（0 起算）往回看 delta 次，含第 t 次本身；",
    "   用到的不同頁由小到大放進 ws[]，回傳 WSS */",
    "int workingSet(const int ref[], int t, int delta, int ws[]) {",
    "  int seen[MAXPG] = {0}, wss = 0;",
    "  int from = t - delta + 1;",
    "  if (from < 0) from = 0;                   /* 剛開始時視窗還沒滿 */",
    "  for (int k = from; k <= t; k++) seen[ref[k]] = 1;",
    "  for (int p = 0; p < MAXPG; p++)",
    "    if (seen[p]) ws[wss++] = p;",
    "  return wss;",
    "}"
  ],
  "ctl": [
    "/* working-set 控制：總需求 D = ΣWSS；D > m 就從最後一個（優先權最低）開始暫停，",
    "   直到 D ≤ m。active[i] = 1 表示繼續執行；回傳還在執行的行程數 */",
    "int wsControl(const int wss[], int n, int m, int active[]) {",
    "  int D = 0, run = n;",
    "  for (int i = 0; i < n; i++) { active[i] = 1; D += wss[i]; }",
    "  while (D > m && run > 0) {",
    "    run--;",
    "    active[run] = 0;                        /* suspend：換出它的頁，frame 還給系統 */",
    "    D -= wss[run];",
    "  }",
    "  return run;",
    "}"
  ],
  "arr": [
    "/* LRU 存取一頁：命中更新時間；沒命中就放進空 frame 或換掉最久沒用的。fault 回傳 1 */",
    "int lruAccess(long frame[], long last[], int *used, int n, long page, long now) {",
    "  for (int i = 0; i < *used; i++)",
    "    if (frame[i] == page) { last[i] = now; return 0; }",
    "  int v = 0;",
    "  if (*used < n) v = (*used)++;",
    "  else",
    "    for (int i = 1; i < n; i++)",
    "      if (last[i] < last[v]) v = i;         /* 最久沒用的 */",
    "  frame[v] = page;",
    "  last[v] = now;",
    "  return 1;",
    "}",
    "",
    "/* A[rows][cols] 以 row-major 存放、從頁的開頭開始，每個元素 elem bytes。",
    "   用 frames 個 frame（LRU）把整個陣列走一遍，rowMajor = 1 逐列、0 逐行，回傳 fault 數 */",
    "long arrayFaults(int rows, int cols, int elem, int pageSize, int frames, int rowMajor) {",
    "  long frame[MAXF], last[MAXF], faults = 0, now = 0;",
    "  int used = 0;",
    "  int outer = rowMajor ? rows : cols, inner = rowMajor ? cols : rows;",
    "  for (int x = 0; x < outer; x++)",
    "    for (int y = 0; y < inner; y++) {",
    "      int i = rowMajor ? x : y, j = rowMajor ? y : x;",
    "      long page = ((long)i * cols + j) * elem / pageSize;   /* A[i][j] 在第幾頁 */",
    "      faults += lruAccess(frame, last, &used, frames, page, now++);",
    "    }",
    "  return faults;",
    "}"
  ]
};
  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  const errFrame = (msg) => ({ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null });
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
  const field = (player, lab, val, w, ph) => {
    const s = document.createElement("span");
    s.textContent = lab;
    player.toolbar.appendChild(s);
    return ui.input(player, { value: val, width: w, placeholder: ph || "" });
  };
  const setStr = (a) => "{" + a.join(", ") + "}";

  /* =================================================================
     動畫 1：working set
     ================================================================= */
  register("thrashing-ws", function (root) {
    const W = 720, H = 336;
    const player = new Player(root, {
      title: "Working-Set Model 工作集模型",
      width: W, height: H, code: CODES.ws, wide: true,
      legend: [["active", "目前這次參考"], ["compare", "在視窗 Δ 內"], ["ghost", "還沒發生"], ["found", "WSS／可以執行"], ["removed", "超出 m／被暫停"]],
    });
    const LW = lnIn(CODES.ws), LC = lnIn(CODES.ctl);
    const L = {
      from: LW("int from = t - delta + 1;"), clamp: LW("if (from < 0) from = 0;"),
      mark: LW("for (int k = from; k <= t; k++) seen[ref[k]] = 1;"), list: LW("if (seen[p]) ws[wss++] = p;"),
      ret: LW("return wss;"),
    };
    const C = {
      sum: LC("D += wss[i];"), loop: LC("while (D > m && run > 0)"), susp: LC("active[run] = 0;"),
      sub: LC("D -= wss[run];"), ret: LC("return run;"),
    };

    const wsAt = (ref, t, d) => [...new Set(ref.slice(Math.max(0, t - d + 1), t + 1))].sort((a, b) => a - b);
    const BX0 = 40, STEP = 28, BOXY = 76, CX = 30, CTOP = 168, CH = 112;
    const bx = (k) => BX0 + k * STEP + 13;

    /* 一個時間點的畫面：t = -1 表示還沒開始 */
    function wsFrame(ref, d, t, series, caption, line, extra) {
      const nodes = [], edges = [], labels = [];
      const n = ref.length;
      labels.push({ id: "tt", x: 20, y: 20, text: `參考串列（上方是時間 t），Δ = ${d}`, cls: "title", anchor: "start" });
      for (let k = 0; k < n; k++) {
        labels.push({ id: "ti" + k, x: bx(k), y: 48, text: String(k + 1) });
        let st = "default";
        if (t < 0 || k > t) st = "ghost";
        else if (k === t) st = "active";
        else if (k > t - d) st = "compare";
        nodes.push({ id: "r" + k, label: String(ref[k]), shape: "box", x: bx(k), y: BOXY, w: 26, h: 30, state: st });
      }
      if (t >= 0) {
        const a = Math.max(0, t - d + 1);
        const cx = Math.min(Math.max((bx(a) + bx(t)) / 2, 110), W - 110);
        labels.push({ id: "win", x: cx, y: 108, text: `視窗：t${a + 1}～t${t + 1}（${t - a + 1} 次參考）`, cls: "ok" });
        const ws = wsAt(ref, t, d);
        labels.push({ id: "wsv", x: 20, y: 138, text: `WS(t${t + 1}) = ${setStr(ws)}`, cls: "strong", anchor: "start" });
        labels.push({ id: "wss", x: W - 20, y: 138, text: `WSS = ${ws.length}`, cls: "strong", anchor: "end" });
      }
      // WSS–t 曲線：x 和上面的格子對齊
      const ymax = Math.max(1, ...series.all);
      const y0 = CTOP + CH;
      const py = (v) => y0 - (v / ymax) * (CH - 10);
      const dot = (id, x, y, st, r) => nodes.push({ id, label: "", shape: "circle", r: r || 0.5, x, y, state: st || "muted" });
      dot("ax0", CX, y0); dot("axX", W - 12, y0); dot("axY", CX, CTOP - 6);
      edges.push({ from: "ax0", to: "axX" }, { from: "ax0", to: "axY" });
      labels.push({ id: "axYn", x: CX + 8, y: CTOP - 8, text: "WSS", cls: "title", anchor: "start" });
      labels.push({ id: "axXn", x: W - 12, y: y0 + 16, text: "t", anchor: "end" });
      const ticks = ymax <= 6 ? [...Array(ymax + 1).keys()] : [0, Math.round(ymax / 2), ymax];
      ticks.forEach((v) => labels.push({ id: "yt" + v, x: CX - 8, y: py(v), text: String(v), anchor: "end" }));
      let prev = null;
      for (let k = 0; k <= t; k++) {
        const id = "p" + k, v = series.all[k];
        dot(id, bx(k), py(v), k === t ? "found" : "compare", k === t ? 6 : 4);
        if (prev) edges.push({ from: prev, to: id, state: "compare" });
        prev = id;
      }
      if (extra && extra.peak != null) {
        const k = extra.peak;
        labels.push({ id: "pk", x: bx(k), y: py(series.all[k]) - 16, text: `最大 ${series.all[k]}`, cls: "warn" });
      }
      return { nodes, edges, labels, caption, line };
    }

    function runWS(ref, d) {
      const r = new Recorder();
      const n = ref.length;
      const series = { all: ref.map((_, t) => wsAt(ref, t, d).length) };
      r.push(wsFrame(ref, d, -1, series,
        `每一步把視窗移到「目前這次參考」，往回看 <b>Δ = ${d}</b> 次（<b>含目前這次</b>）。視窗裡出現過的<b>不同頁</b>就是 WS(t)，個數是 WSS，也就是這個行程現在需要幾個 frame。`, L.from));
      let prevWS = [];
      for (let t = 0; t < n; t++) {
        const ws = wsAt(ref, t, d);
        const a = Math.max(0, t - d + 1);
        const add = ws.filter((p) => !prevWS.includes(p)), del = prevWS.filter((p) => !ws.includes(p));
        let why;
        if (t < d - 1) why = `視窗還沒滿（前面只有 ${t + 1} 次參考），從 t1 開始算。`;
        else why = `t${t - d + 1 >= 1 ? t - d + 1 : 1} 的參考移出視窗。`;
        if (t < d - 1 && t === 0) why = "第一次參考，視窗裡只有它自己。";
        let change;
        if (!add.length && !del.length) change = `working set 不變，WSS 維持 ${ws.length}：程式在同一個 locality 裡打轉。`;
        else {
          const parts = [];
          if (add.length) parts.push(`新加入 ${add.join("、")}`);
          if (del.length) parts.push(`${del.join("、")} 已經 Δ 次沒用到、移出 working set`);
          change = parts.join("；") + `，WSS ${prevWS.length} → ${ws.length}` + (ws.length > prevWS.length && t >= d - 1 ? "（正在換到新的 locality，舊頁還沒離開視窗，WSS 會暫時變大）" : "") + "。";
        }
        const line = t < d - 1 ? [L.from, L.clamp, L.mark] : [L.from, L.mark, L.list];
        r.push(wsFrame(ref, d, t, series, `<b>t${t + 1}</b> 參考頁 <b>${ref[t]}</b>，視窗 t${a + 1}～t${t + 1} = ${ref.slice(a, t + 1).join(" ")}。${why}${change}`, line));
        prevWS = ws;
      }
      const mx = Math.max(...series.all), peak = series.all.indexOf(mx);
      const avg = series.all.reduce((s, v) => s + v, 0) / n;
      r.push(wsFrame(ref, d, n - 1, series,
        `走完了：WSS 最大是 <b>${mx}</b>（t${peak + 1}），平均 ${avg.toFixed(2)}。這個行程在 WSS 大的時段至少要有那麼多 frame，否則會一直 fault。峰值通常出現在<b>換 locality 的時候</b>（新頁進來、舊頁還留在視窗裡）。把 Δ 改小再跑一次，WSS 會變小，但可能裝不下整個 locality；改大則會把好幾個 locality 算在一起。`,
        L.ret, { peak }));
      return r.frames;
    }

    /* ---------- 判斷 thrashing：D = ΣWSS 和 m 比較 ---------- */
    const BX = 100, BW = 560;
    function ctlFrame(wss, m, st, caption, line) {
      const nodes = [], edges = [], labels = [];
      const n = wss.length, total = wss.reduce((s, v) => s + v, 0);
      const scale = BW / Math.max(total, m);
      labels.push({ id: "ct", x: 20, y: 20, text: `所有行程的 working set 加起來 D，和 frame 總數 m 比較`, cls: "title", anchor: "start" });
      labels.push({ id: "dl", x: BX - 12, y: 70, text: "需求 D", cls: "strong", anchor: "end" });
      labels.push({ id: "ml", x: BX - 12, y: 130, text: "可用 m", cls: "strong", anchor: "end" });
      let x = BX, D = 0;
      for (let i = 0; i < st.shown; i++) {
        if (!st.active[i]) continue;
        const w = wss[i] * scale;
        let state = st.state[i] || "compare";
        nodes.push({ id: "seg" + i, label: w >= 26 ? String(wss[i]) : "", shape: "box", x: x + w / 2, y: 70, w: Math.max(w - 2, 2), h: 32, state });
        labels.push({ id: "sn" + i, x: x + w / 2, y: 98, text: w >= 26 ? `P${i + 1}` : "" });
        x += w; D += wss[i];
      }
      const mw = m * scale;
      nodes.push({ id: "mbar", label: mw >= 70 ? `m = ${m}` : "", shape: "box", x: BX + mw / 2, y: 130, w: Math.max(mw, 2), h: 32, state: "muted" });
      if (mw < 70) labels.push({ id: "mbl", x: BX + mw + 8, y: 130, text: `m = ${m}`, cls: "strong", anchor: "start" });
      const xm = BX + mw;
      nodes.push({ id: "mk0", label: "", shape: "circle", r: 0.5, x: xm, y: 46, state: "muted" });
      nodes.push({ id: "mk1", label: "", shape: "circle", r: 0.5, x: xm, y: 150, state: "muted" });
      edges.push({ from: "mk0", to: "mk1", dashed: true, state: "muted" });
      if (st.shown > 0) labels.push({ id: "dv", x: Math.min(x + 8, W - 60), y: 46, text: `D = ${D}`, cls: D > m ? "warn" : "ok", anchor: x + 8 > W - 60 ? "end" : "start" });
      // 每個行程一列
      for (let i = 0; i < n; i++) {
        const y = 182 + i * 20;
        const status = i >= st.shown ? "—" : !st.active[i] ? "已暫停（suspend）" : st.state[i] === "removed" ? "準備暫停" : st.state[i] === "found" ? "執行中" : "計入 D";
        labels.push({ id: "row" + i, x: BX - 12, y, text: `P${i + 1}`, cls: "strong", anchor: "end" });
        labels.push({ id: "rw" + i, x: BX, y, text: `WSS = ${wss[i]}`, anchor: "start" });
        labels.push({ id: "rs" + i, x: BX + 120, y, text: status, cls: !st.active[i] || st.state[i] === "removed" ? "warn" : st.state[i] === "found" ? "ok" : "", anchor: "start" });
      }
      return { nodes, edges, labels, caption, line };
    }

    function runCtl(wss, m) {
      const r = new Recorder();
      const n = wss.length;
      const st = { shown: 0, active: Array(n).fill(true), state: [] };
      const snap = () => ({ shown: st.shown, active: st.active.slice(), state: st.state.slice() });
      r.push(ctlFrame(wss, m, snap(), `${n} 個行程的 WSS 依序是 ${wss.join("、")}，系統共有 <b>m = ${m}</b> 個 frame。每個行程至少要拿到 WSS 個 frame 才不會一直 fault，所以先把需求加起來。`, C.sum));
      let D = 0;
      for (let i = 0; i < n; i++) {
        st.shown = i + 1; st.state[i] = "new";
        D += wss[i];
        r.push(ctlFrame(wss, m, snap(), `P${i + 1} 需要 ${wss[i]} 個 frame，D = ${D}${D > m ? `，已經超過 m = ${m}` : ""}。`, C.sum));
        st.state[i] = "compare";
      }
      let run = n;
      if (D <= m) {
        for (let i = 0; i < n; i++) st.state[i] = "found";
        r.push(ctlFrame(wss, m, snap(), `D = ${D} ≤ m = ${m}：每個行程都放得下自己的 working set，<b>不會 thrashing</b>，不用暫停任何行程。${m - D > 0 ? `還剩 ${m - D} 個 frame；如果夠放下一個新行程的 working set，就可以再提高 multiprogramming 的程度。` : "frame 剛好用完，不能再加入新的行程。"}`, [C.loop, C.ret]));
        return r.frames;
      }
      for (let i = 0; i < n; i++) st.state[i] = "removed";
      r.push(ctlFrame(wss, m, snap(), `D = ${D} &gt; m = ${m}：frame 不夠，至少有一個行程拿不到完整的 working set，會不停 page fault、大家一起排隊等磁碟，這就是 <b>thrashing</b> 的前兆。OS 要<b>暫停（suspend）</b>行程，把它的 frame 收回來。`, C.loop));
      for (let i = 0; i < n; i++) st.state[i] = "compare";
      while (D > m && run > 0) {
        run--;
        st.state[run] = "removed";
        r.push(ctlFrame(wss, m, snap(), `挑一個行程暫停：這裡假設編號越後面優先權越低，先暫停 <b>P${run + 1}</b>。它的頁被換出到 backing store，${wss[run]} 個 frame 還給系統。`, C.susp));
        st.active[run] = false;
        const before = D;
        D -= wss[run];
        r.push(ctlFrame(wss, m, snap(), `D = ${before} − ${wss[run]} = <b>${D}</b>。${D > m ? `還是大於 m = ${m}，繼續暫停下一個。` : `現在 D ≤ m = ${m}，剩下的行程都放得下自己的 working set。`}`, C.sub));
      }
      for (let i = 0; i < run; i++) st.state[i] = "found";
      if (run === 0) {
        r.push(ctlFrame(wss, m, snap(), `所有行程都被暫停了：P1 一個行程的 WSS = ${wss[0]} 就超過 m = ${m}。這時連一個行程都跑不好，要嘛加記憶體，要嘛那個行程只能在 frame 不夠的情況下慢慢跑。`, C.ret));
      } else {
        r.push(ctlFrame(wss, m, snap(), `結果：P1～P${run} 繼續執行，暫停了 ${n - run} 個行程，D = ${D}，空出 ${m - D} 個 frame。被暫停的行程之後等 frame 夠了（例如有行程結束）再換回來繼續跑。multiprogramming 程度降低了，但 CPU 不再浪費在等換頁。`, C.ret));
      }
      return r.frames;
    }

    /* ---------- 輸入與按鈕 ---------- */
    const inRef = field(player, "參考串列", "1 2 1 5 7 7 7 7 5 1 3 4 4 4 3 4 3 4 4 4", 250, "例如 1 2 1 5 7");
    const inD = field(player, "Δ", "5", 40);
    function goWS() {
      const toks = inRef.value.trim().split(/[\s,]+/).filter(Boolean);
      const ref = toks.map(Number);
      if (!toks.length || toks.length > 24 || ref.some((v) => !Number.isInteger(v) || v < 0 || v > 99)) {
        flash(inRef);
        player.setCode(CODES.ws);
        player.load([errFrame("參考串列請輸入 1～24 個 0～99 的整數頁號，用空白或逗號分隔。")], { autoplay: false });
        return;
      }
      const d = ui.int(inD, { min: 1, max: 12 });
      if (d === null) { player.setCode(CODES.ws); player.load([errFrame("Δ 請輸入 1～12 的整數（視窗大小，單位是「幾次參考」）。")], { autoplay: false }); return; }
      player.setCode(CODES.ws);
      player.load(runWS(ref, d));
    }
    ui.button(player, "執行 working set", goWS);
    const inW = field(player, "各行程 WSS", "5 7 4 6", 110, "例如 5 7 4");
    const inM = field(player, "m", "20", 48);
    function goCtl() {
      const toks = inW.value.trim().split(/[\s,]+/).filter(Boolean);
      const wss = toks.map(Number);
      if (toks.length < 1 || toks.length > 8 || wss.some((v) => !Number.isInteger(v) || v < 1 || v > 99)) {
        flash(inW);
        player.setCode(CODES.ctl);
        player.load([errFrame("各行程 WSS 請輸入 1～8 個 1～99 的整數，用空白或逗號分隔。")], { autoplay: false });
        return;
      }
      const m = ui.int(inM, { min: 1, max: 999 });
      if (m === null) { player.setCode(CODES.ctl); player.load([errFrame("m（frame 總數）請輸入 1～999 的整數。")], { autoplay: false }); return; }
      player.setCode(CODES.ctl);
      player.load(runCtl(wss, m));
    }
    ui.button(player, "判斷 thrashing", goCtl);
    ui.button(player, "例：換 locality", () => { inRef.value = "1 2 1 5 7 7 7 7 5 1 3 4 4 4 3 4 3 4 4 4"; inD.value = "5"; goWS(); }, "ghost");
    ui.button(player, "例：Δ 太小", () => { inRef.value = "1 2 3 1 2 3 1 2 3 1 2 3"; inD.value = "2"; goWS(); }, "ghost");
    ui.button(player, "例：D > m", () => { inW.value = "5 7 4 6"; inM.value = "20"; goCtl(); }, "ghost");
    ui.button(player, "例：D ≤ m", () => { inW.value = "3 2 4"; inM.value = "12"; goCtl(); }, "ghost");

    const demo = runWS([1, 2, 1, 5, 7, 7, 7, 7, 5, 1, 3, 4, 4, 4, 3, 4, 3, 4, 4, 4], 5);
    demo[0].caption = iconHTML("play") + " 按播放看示範：Δ = 5 的視窗一格一格往右移，看 working set 怎麼從 {1, 2, 5, 7} 換成 {3, 4}。也可以輸入多個行程的 WSS 和 m，按「判斷 thrashing」。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     動畫 2：二維陣列走訪的 page fault
     ================================================================= */
  register("thrashing-array", function (root) {
    const W = 720, H = 372;
    const player = new Player(root, {
      title: "Array Traversal and Page Faults 陣列走訪與 page fault",
      width: W, height: H, code: CODES.arr, wide: true,
      legend: [["active", "這次存取 fault"], ["compare", "這次存取命中"], ["visited", "已經走過"], ["new", "剛載入的 frame"], ["found", "命中的 frame"]],
    });
    const ln = lnIn(CODES.arr);
    const L = {
      page: ln("long page = ((long)i * cols + j) * elem / pageSize;"),
      hit: ln("if (frame[i] == page) { last[i] = now; return 0; }"),
      empty: ln("if (*used < n) v = (*used)++;"),
      victim: ln("if (last[i] < last[v]) v = i;"),
      load: ln("frame[v] = page;"),
      outer: ln("for (int x = 0; x < outer; x++)"),
      ret: ln("return faults;"),
    };

    /* 模擬（和 C 相同的 LRU）；snapAt：要記錄畫面的存取編號集合 */
    function simulate(p, rowMajor, snapAt) {
      const { rows, cols, elem, ps, frames } = p;
      const slot = Array(frames).fill(null), last = Array(frames).fill(-1);
      const where = new Map();        // page -> slot，插入順序 = LRU 順序（最舊在前）
      let used = 0, faults = 0, now = 0;
      const outer = rowMajor ? rows : cols, inner = rowMajor ? cols : rows;
      const snaps = [], outerEnd = [];
      for (let x = 0; x < outer; x++) {
        const f0 = faults;
        for (let y = 0; y < inner; y++) {
          const i = rowMajor ? x : y, j = rowMajor ? y : x;
          const page = Math.floor(((i * cols + j) * elem) / ps);
          let hit = false, victim = null, s;
          if (where.has(page)) {
            hit = true; s = where.get(page);
            where.delete(page); where.set(page, s);
          } else {
            faults++;
            if (used < frames) s = used++;
            else {
              victim = where.keys().next().value;
              s = where.get(victim);
              where.delete(victim);
            }
            slot[s] = page;
            where.set(page, s);
          }
          last[s] = now;
          if (snapAt.has(now)) snaps.push({ k: now, i, j, page, hit, victim, s, slot: slot.slice(), last: last.slice(), faults, used });
          now++;
        }
        outerEnd.push(faults - f0);
        if (snapAt.has("o" + x)) snaps.push({ k: now - 1, outerDone: x, slot: slot.slice(), last: last.slice(), faults, used, round: faults - f0 });
      }
      return { faults, snaps, outerEnd };
    }

    const GX = 64, GY = 74, CW = 42, CHh = 26, SHOW = 8, FX = 520, FY = 74;
    function layout(p) {
      const per = p.ps / p.elem, rowBytes = p.cols * p.elem;
      const pages = Math.ceil((p.rows * p.cols * p.elem) / p.ps);
      return { per, rowBytes, pages };
    }
    function layoutText(p, lay) {
      if (lay.rowBytes % p.ps === 0) return `一列 ${lay.rowBytes} B = ${lay.rowBytes / p.ps} 頁`;
      if (p.ps % lay.rowBytes === 0) return `一頁 ${p.ps} B 放 ${p.ps / lay.rowBytes} 列`;
      return `一列 ${lay.rowBytes} B、一頁 ${p.ps} B，列和頁的邊界沒有對齊`;
    }

    function arrFrame(p, rowMajor, sn, caption, line, extra) {
      const nodes = [], edges = [], labels = [];
      const lay = layout(p);
      const sr = Math.min(p.rows, SHOW), sc = Math.min(p.cols, SHOW);
      const order = (i, j) => (rowMajor ? i * p.cols + j : j * p.rows + i);
      labels.push({ id: "gt", x: 20, y: 20, text: `A[${p.rows}][${p.cols}] 的左上角（格內是頁號）`, cls: "title", anchor: "start" });
      for (let j = 0; j < sc; j++) labels.push({ id: "cj" + j, x: GX + j * CW + CW / 2, y: 48, text: String(j) });
      for (let i = 0; i < sr; i++) {
        labels.push({ id: "ri" + i, x: GX - 12, y: GY + i * (CHh + 4), text: String(i), anchor: "end" });
        for (let j = 0; j < sc; j++) {
          const pg = Math.floor(((i * p.cols + j) * p.elem) / p.ps);
          let st = "default";
          if (sn) {
            const o = order(i, j);
            if (o === sn.k && sn.page != null) st = sn.hit ? "compare" : "active";
            else if (o <= sn.k) st = "visited";
          }
          nodes.push({ id: `c${i}_${j}`, label: String(pg), shape: "box", x: GX + j * CW + CW / 2, y: GY + i * (CHh + 4), w: CW - 4, h: CHh, state: st });
        }
      }
      if (p.cols > SHOW) labels.push({ id: "cmore", x: GX + sc * CW + 6, y: GY, text: "…", anchor: "start" });
      if (p.rows > SHOW) labels.push({ id: "rmore", x: GX + CW / 2, y: GY + sr * (CHh + 4) - 6, text: "⋮" });
      // frames
      labels.push({ id: "ft", x: FX - 60, y: 20, text: `${p.frames} 個 frame（LRU）`, cls: "title", anchor: "start" });
      const showF = Math.min(p.frames, 7);
      for (let s = 0; s < showF; s++) {
        let st = "ghost", lab = "", sub = "";
        if (sn && sn.slot[s] != null) {
          lab = "頁 " + sn.slot[s];
          st = "default";
          if (sn.page != null && sn.s === s) st = sn.hit ? "found" : "new";
        }
        nodes.push({ id: "f" + s, label: lab, shape: "box", x: FX, y: FY + s * 30, w: 112, h: 26, state: st, sub });
        labels.push({ id: "fn" + s, x: FX - 64, y: FY + s * 30, text: "#" + s, anchor: "end" });
      }
      if (p.frames > 7) labels.push({ id: "fmore", x: FX, y: FY + 7 * 30 - 4, text: `…（只畫前 7 個，已用 ${sn ? sn.used : 0} 個）` });
      // 底部統計
      const N = p.rows * p.cols;
      labels.push({ id: "lay", x: 20, y: 322, text: `每頁 ${lay.per} 個元素；${layoutText(p, lay)}；整個陣列 ${lay.pages} 頁`, anchor: "start" });
      labels.push({ id: "cnt", x: 20, y: 352, text: `${rowMajor ? "逐列（外 i 內 j）" : "逐行（外 j 內 i）"}` + (sn ? `：已存取 ${sn.k + 1} / ${N} 次，page fault ${sn.faults} 次` : ""), cls: "strong", anchor: "start" });
      if (extra && extra.total != null) labels.push({ id: "tot", x: W - 20, y: 304, text: `總共 ${extra.total} 次 fault`, cls: "warn", anchor: "end" });
      return { nodes, edges, labels, caption, line };
    }

    function innerPages(p, rowMajor) {
      // 內層迴圈第一圈（x = 0）碰到幾個不同的頁
      const set = new Set();
      const inner = rowMajor ? p.cols : p.rows;
      for (let y = 0; y < inner; y++) {
        const i = rowMajor ? 0 : y, j = rowMajor ? y : 0;
        set.add(Math.floor(((i * p.cols + j) * p.elem) / p.ps));
      }
      return set.size;
    }

    function runOne(p, rowMajor) {
      const r = new Recorder();
      const N = p.rows * p.cols, lay = layout(p);
      const outer = rowMajor ? p.rows : p.cols;
      const FIRST = Math.min(10, N), OUT = Math.min(outer, 5);
      const snapAt = new Set();
      for (let k = 0; k < FIRST; k++) snapAt.add(k);
      for (let x = 0; x < OUT; x++) snapAt.add("o" + x);
      snapAt.add("o" + (outer - 1));
      const res = simulate(p, rowMajor, snapAt);
      const other = simulate(p, !rowMajor, new Set()).faults;
      const ip = innerPages(p, rowMajor);
      r.push(arrFrame(p, rowMajor, null,
        `元素 ${p.elem} B、頁 ${p.ps} B，一頁放 ${lay.per} 個元素；${layoutText(p, lay)}。A[i][j] 在第 ⌊(i × ${p.cols} + j) × ${p.elem} / ${p.ps}⌋ 頁（格子裡的數字）。${rowMajor ? "逐列走訪照著記憶體順序" : "逐行走訪每次跳一整列"}，內層迴圈一圈會碰到 <b>${ip}</b> 個不同的頁，frame 有 ${p.frames} 個。`, L.page));
      let shownOuter = new Set();
      res.snaps.forEach((sn) => {
        if (sn.outerDone != null) {
          if (shownOuter.has(sn.outerDone)) return;
          shownOuter.add(sn.outerDone);
          if (sn.k < FIRST) return;          // 已經逐步畫過
          const x = sn.outerDone;
          const why = x === 0 ? `第一圈碰到的 ${sn.round} 頁都是第一次載入` : sn.round === ip
            ? (ip > p.frames ? `一圈要碰 ${ip} 頁，比 frame 數 ${p.frames} 多，LRU 下回頭要用的頁早就被換掉，每換一頁就 fault 一次` : `這圈碰的頁之前都沒載入過`)
            : sn.round === 0 ? `這圈用到的頁都還在 frame 裡，全部命中` : `一部分頁還留在 frame 裡`;
          r.push(arrFrame(p, rowMajor, sn, `外層第 ${x + 1} 圈（${rowMajor ? "i" : "j"} = ${x}）走完：這圈 fault <b>${sn.round}</b> 次（${why}），累計 ${sn.faults} 次。`, L.outer));
          return;
        }
        const { i, j, page, hit, victim } = sn;
        let cap = `A[${i}][${j}] 在第 ${page} 頁，`, line;
        if (hit) { cap += `已經在 frame #${sn.s} 裡 → <b>命中</b>，只更新它的使用時間。`; line = [L.page, L.hit]; }
        else if (victim == null) { cap += `不在記憶體 → <b>page fault</b>，還有空的 frame，放進 #${sn.s}。`; line = [L.page, L.empty, L.load]; }
        else { cap += `不在記憶體 → <b>page fault</b>，frame 滿了，換掉最久沒用的頁 ${victim}（frame #${sn.s}）。`; line = [L.page, L.victim, L.load]; }
        r.push(arrFrame(p, rowMajor, sn, cap, line));
      });
      const last = res.snaps[res.snaps.length - 1];
      let concl;
      if (res.faults === lay.pages) concl = `每一頁只 fault 一次，等於陣列的頁數 ${lay.pages}，這是最少的可能（每頁至少要載入一次）。`;
      else concl = `是頁數 ${lay.pages} 的 ${(res.faults / lay.pages).toFixed(res.faults % lay.pages ? 2 : 0)} 倍：同一頁被載入、換出、又載入好幾次。`;
      r.push(arrFrame(p, rowMajor, last,
        `走完 ${N} 次存取，共 <b>${res.faults}</b> 次 page fault。${concl}另一種走訪順序是 ${other} 次。${!rowMajor && res.faults > lay.pages ? `逐行走訪要不吃虧，frame 至少要放得下內層一圈碰到的 ${ip} 頁。` : ""}`,
        L.ret, { total: res.faults }));
      return r.frames;
    }

    function runBoth(p) {
      const r = new Recorder();
      const lay = layout(p);
      const a = simulate(p, true, new Set()).faults, b = simulate(p, false, new Set()).faults;
      const ipR = innerPages(p, true), ipC = innerPages(p, false);
      const BX = 200, BW = 470, mx = Math.max(a, b);
      const fr = (show, caption, line) => {
        const nodes = [], labels = [];
        labels.push({ id: "bt", x: 20, y: 24, text: `A[${p.rows}][${p.cols}]，元素 ${p.elem} B、頁 ${p.ps} B、${p.frames} 個 frame（LRU）`, cls: "title", anchor: "start" });
        labels.push({ id: "bl", x: 20, y: 56, text: `每頁 ${lay.per} 個元素；${layoutText(p, lay)}；共 ${lay.pages} 頁`, anchor: "start" });
        [["逐列 row-major", a, ipR, "found"], ["逐行 column-major", b, ipC, "removed"]].forEach(([name, v, ip, st], k) => {
          const y = 120 + k * 90;
          labels.push({ id: "bn" + k, x: BX - 14, y, text: name, cls: "strong", anchor: "end" });
          labels.push({ id: "bi" + k, x: BX - 14, y: y + 26, text: `內層一圈碰 ${ip} 頁`, anchor: "end" });
          if (show > k) {
            const w = Math.max(4, (v / mx) * BW);
            nodes.push({ id: "bar" + k, label: w > 90 ? String(v) : "", shape: "box", x: BX + w / 2, y, w, h: 34, state: st });
            if (w <= 90) labels.push({ id: "bv" + k, x: BX + w + 8, y, text: String(v), cls: "strong", anchor: "start" });
          }
        });
        if (show > 2) {
          const ratio = a ? b / a : 0;
          labels.push({ id: "ratio", x: 20, y: 320, text: a === b ? "兩種順序 fault 數相同" : `逐行是逐列的 ${Number.isInteger(ratio) ? ratio : ratio.toFixed(2)} 倍`, cls: "warn", anchor: "start" });
        }
        return { nodes, edges: [], labels, caption, line };
      };
      r.push(fr(0, `同一個陣列、同樣的 frame 數，只改走訪順序。先算版面：一頁 ${lay.per} 個元素，${layoutText(p, lay)}。`, L.page));
      r.push(fr(1, `逐列走訪照記憶體順序，一頁裡的 ${lay.per} 個元素連續用完才換下一頁，每頁只 fault 一次：<b>${a}</b> 次。`, [L.page, L.load]));
      r.push(fr(2, `逐行走訪每次存取跳 ${p.cols * p.elem} B，內層一圈碰 ${ipC} 頁${ipC > p.frames ? `，比 ${p.frames} 個 frame 多，回到同一頁時它已被 LRU 換掉` : `，frame 放得下，下一圈回來時頁還在`}：<b>${b}</b> 次。`, [L.page, L.victim]));
      r.push(fr(3, a === b
        ? `兩種一樣是 ${a} 次：frame 夠放下內層一圈的頁，走訪順序就不影響 fault 數（但仍影響 cache 和 TLB 的命中率）。`
        : `差了 ${(b / a).toFixed(Number.isInteger(b / a) ? 0 : 2)} 倍。程式做的事完全一樣，只是迴圈順序不同。C 是 row-major，<b>內層迴圈要改最後一個索引</b>；或者給足夠的 frame（至少 ${ipC} 個）才救得回來。`, L.ret));
      return r.frames;
    }

    /* ---------- 輸入 ---------- */
    const inR = field(player, "列", "256", 52), inC = field(player, "行", "256", 52);
    const inE = field(player, "元素 B", "2", 40), inP = field(player, "頁 B", "512", 60), inF = field(player, "frame", "128", 52);
    function read() {
      const rows = ui.int(inR, { min: 1, max: 1024 }), cols = ui.int(inC, { min: 1, max: 1024 });
      const elem = ui.int(inE, { min: 1, max: 64 }), ps = ui.int(inP, { min: 1, max: 65536 }), frames = ui.int(inF, { min: 1, max: 1024 });
      if (rows === null || cols === null) return "列數、行數請輸入 1～1024 的整數。";
      if (elem === null) return "元素大小請輸入 1～64 bytes。";
      if (ps === null) return "頁大小請輸入 1～65536 bytes。";
      if (frames === null) return "frame 數請輸入 1～1024 的整數。";
      if (ps % elem !== 0) { flash(inP); return `頁大小 ${ps} 要是元素大小 ${elem} 的整數倍，元素才不會跨頁（真實的陣列也會這樣對齊）。`; }
      const pages = Math.ceil((rows * cols * elem) / ps);
      if (pages > 9999) { flash(inP); return `陣列有 ${pages} 頁，太多畫不下；請讓「列 × 行 × 元素 ÷ 頁」不超過 9999。`; }
      return { rows, cols, elem, ps, frames };
    }
    const go = (mode) => () => {
      const p = read();
      if (typeof p === "string") { player.load([errFrame(p)], { autoplay: false }); return; }
      player.load(mode === "both" ? runBoth(p) : runOne(p, mode === "row"));
    };
    ui.button(player, "逐列 row-major", go("row"));
    ui.button(player, "逐行 column-major", go("col"));
    ui.button(player, "兩種對照", go("both"), "ghost");
    const ex = (label, v, mode) => ui.button(player, label, () => { [inR.value, inC.value, inE.value, inP.value, inF.value] = v.map(String); go(mode)(); }, "ghost");
    ex("例：一列一頁", [256, 256, 2, 512, 128], "col");
    ex("例：一頁兩列", [64, 64, 4, 512, 4], "col");
    ex("例：frame 夠多", [64, 64, 4, 512, 32], "both");

    const demo = runOne({ rows: 256, cols: 256, elem: 2, ps: 512, frames: 128 }, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：256 × 256、每個元素 2 B、頁 512 B、128 個 frame，逐行走訪會 fault 65536 次。改按「逐列」或「兩種對照」比較；也可以自己改陣列大小、頁大小和 frame 數。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  // 圖 1：equal vs proportional（m = 50，大小 20、45、85）
  figure("thrashing-alloc-compare", () => {
    const nodes = [], labels = [];
    const BX = 150, BW = 520, sc = BW / 50;
    const rows = [["equal", [16, 16, 16], "每個 ⌊50/3⌋ = 16，剩 2 個留在 pool"], ["proportional", [7, 15, 28], "20/150×50 = 6.67、15、28.33 → 7、15、28"]];
    rows.forEach(([name, a, note], k) => {
      const y = 50 + k * 92;
      labels.push({ id: "n" + k, x: BX - 12, y, text: name, cls: "strong", anchor: "end" });
      let x = BX;
      a.forEach((v, i) => {
        const w = v * sc;
        nodes.push({ id: `b${k}_${i}`, label: `P${i + 1}: ${v}`, shape: "box", x: x + w / 2, y, w: w - 2, h: 34, tone: ["g1", "g2", "g3"][i], state: "default" }); // P1～P3 是不同行程（分組），用分組色
        x += w;
      });
      if (x < BX + BW - 1) {
        const w = BX + BW - x;
        nodes.push({ id: "rest" + k, label: "", shape: "box", x: x + w / 2, y, w: w - 2, h: 34, state: "ghost" });
      }
      labels.push({ id: "t" + k, x: BX, y: y + 32, text: note, anchor: "start" });
    });
    labels.push({ id: "s", x: BX - 12, y: 230, text: "行程大小", cls: "strong", anchor: "end" });
    labels.push({ id: "s2", x: BX, y: 230, text: "P1 = 20 頁、P2 = 45 頁、P3 = 85 頁，共 S = 150；m = 50 個 frame", anchor: "start" });
    return { width: 700, height: 252, nodes, edges: [], labels };
  });

  // 圖 2：thrashing 的惡性循環
  figure("thrashing-cycle", () => {
    const P = [
      ["a", 350, 40, "frame 不夠放 working set"],
      ["b", 590, 120, "page fault 大增"],
      ["c", 500, 230, "大家排隊等 paging device"],
      ["d", 200, 230, "CPU 使用率下降"],
      ["e", 110, 120, "排程器加入更多行程"],
    ];
    const nodes = P.map(([id, x, y, t], i) => ({ id, label: t, shape: "box", x, y, w: 210, h: 40, state: i === 3 ? "removed" : i === 4 ? "active" : "default" }));
    const ids = P.map((p) => p[0]);
    const edges = ids.map((id, i) => ({ from: id, to: ids[(i + 1) % ids.length], directed: true, state: "removed" }));
    const labels = [{ id: "m", x: 350, y: 140, text: "越補越糟：每個行程分到的 frame 更少", cls: "warn" }];
    return { width: 700, height: 266, nodes, edges, labels };
  });

  // 圖 3：CPU 使用率 vs degree of multiprogramming
  figure("thrashing-cpu-curve", () => {
    const nodes = [], edges = [], labels = [];
    const X0 = 80, Y0 = 230, XW = 560, YH = 180;
    const dot = (id, x, y, st, r) => nodes.push({ id, label: "", shape: "circle", r: r || 0.5, x, y, state: st || "muted" });
    dot("o", X0, Y0); dot("xe", X0 + XW + 10, Y0); dot("ye", X0, Y0 - YH - 14);
    edges.push({ from: "o", to: "xe" }, { from: "o", to: "ye" });
    labels.push({ id: "yl", x: X0 + 8, y: Y0 - YH - 16, text: "CPU 使用率", cls: "title", anchor: "start" });
    labels.push({ id: "xl", x: X0 + XW + 10, y: Y0 + 18, text: "degree of multiprogramming（記憶體中的行程數）", anchor: "end" });
    const f = (u) => {             // u ∈ [0,1]：先上升趨近飽和，過了峰值急速下降
      if (u <= 0.62) return 0.92 * (1 - Math.exp(-u * 5.2)) / (1 - Math.exp(-0.62 * 5.2));
      const v = (u - 0.62) / 0.38;
      return 0.92 * (1 - 0.85 * v * v * (3 - 2 * v));
    };
    let prev = null;
    for (let k = 0; k <= 40; k++) {
      const u = k / 40, id = "c" + k;
      const st = u > 0.64 ? "removed" : "compare";
      dot(id, X0 + u * XW, Y0 - f(u) * YH, st, 1.5);
      if (prev) edges.push({ from: prev, to: id, state: st === "removed" ? "active" : "compare" });
      prev = id;
    }
    dot("pk", X0 + 0.62 * XW, Y0 - 0.92 * YH, "found", 6);
    labels.push({ id: "pkl", x: X0 + 0.62 * XW - 12, y: Y0 - 0.92 * YH - 16, text: "最佳點", cls: "ok", anchor: "end" });
    labels.push({ id: "up", x: X0 + 0.27 * XW, y: Y0 - 0.55 * YH, text: "行程多 → CPU 比較不會閒", anchor: "start" });
    labels.push({ id: "th", x: X0 + 0.9 * XW, y: 56, text: "thrashing", cls: "warn" });
    labels.push({ id: "th2", x: X0 + 0.9 * XW, y: 76, text: "再加行程反而急降", cls: "warn" });
    return { width: 700, height: 262, nodes, edges, labels };
  });

  // 圖 4：working-set 視窗（Δ = 5）在兩個時間點
  figure("thrashing-ws-window", () => {
    const ref = [1, 2, 1, 5, 7, 7, 7, 7, 5, 1, 3, 4, 4, 4, 3, 4, 3, 4, 4, 4];
    const nodes = [], labels = [];
    const bx = (k) => 40 + k * 32 + 14;
    ref.forEach((p, k) => {
      const inA = k >= 5 && k <= 9, inB = k >= 15 && k <= 19;
      labels.push({ id: "t" + k, x: bx(k), y: 44, text: String(k + 1) });
      nodes.push({ id: "r" + k, label: String(p), shape: "box", x: bx(k), y: 76, w: 28, h: 32, tone: inA ? "g1" : inB ? "g2" : undefined, state: "default" }); // 兩個視窗是兩組，用分組色
    });
    labels.push({ id: "tt", x: 20, y: 18, text: "參考串列（上方是時間 t），Δ = 5", cls: "title", anchor: "start" });
    labels.push({ id: "a", x: (bx(5) + bx(9)) / 2, y: 112, text: "t6～t10 的視窗", cls: "strong" });
    labels.push({ id: "a2", x: (bx(5) + bx(9)) / 2, y: 136, text: "WS(t10) = {1, 5, 7}", cls: "strong" });
    labels.push({ id: "b", x: (bx(15) + bx(19)) / 2 - 20, y: 112, text: "t16～t20 的視窗", cls: "strong" });
    labels.push({ id: "b2", x: (bx(15) + bx(19)) / 2 - 20, y: 136, text: "WS(t20) = {3, 4}", cls: "strong" });
    labels.push({ id: "c", x: 20, y: 172, text: "前半段在 1、2、5、7 附近打轉，後半段換到 3、4：locality 換了，WSS 從 3 變成 2", anchor: "start" });
    return { width: 700, height: 192, nodes, edges: [], labels };
  });

  // 圖 5：PFF 上下限
  figure("thrashing-pff", () => {
    const nodes = [], edges = [], labels = [];
    const X0 = 80, Y0 = 236, XW = 540, YH = 190;
    const dot = (id, x, y, st, r) => nodes.push({ id, label: "", shape: "circle", r: r || 0.5, x, y, state: st || "muted" });
    dot("o", X0, Y0); dot("xe", X0 + XW + 10, Y0); dot("ye", X0, Y0 - YH - 10);
    edges.push({ from: "o", to: "xe" }, { from: "o", to: "ye" });
    labels.push({ id: "yl", x: X0 + 8, y: Y0 - YH - 12, text: "page-fault rate", cls: "title", anchor: "start" });
    labels.push({ id: "xl", x: X0 + XW + 10, y: Y0 + 18, text: "分到的 frame 數", anchor: "end" });
    const f = (u) => 0.95 * Math.exp(-u * 4.5);
    let prev = null;
    for (let k = 0; k <= 36; k++) {
      const u = k / 36, id = "c" + k;
      dot(id, X0 + u * XW, Y0 - f(u) * YH, "compare", 1.5);
      if (prev) edges.push({ from: prev, to: id, state: "compare" });
      prev = id;
    }
    const up = 0.45, lo = 0.12;
    [["u", up, "上限：超過就多給 frame", "removed"], ["l", lo, "下限：低於就收回 frame", "found"]].forEach(([id, v, t, st]) => {
      dot(id + "0", X0, Y0 - v * YH); dot(id + "1", X0 + XW, Y0 - v * YH);
      edges.push({ from: id + "0", to: id + "1", dashed: true, state: st });
      labels.push({ id: id + "t", x: X0 + (id === "u" ? 0.25 : 0.47) * XW, y: Y0 - v * YH - 12, text: t, cls: st === "removed" ? "warn" : "ok", anchor: "start" });
    });
    labels.push({ id: "z1", x: X0 + 0.2 * XW, y: Y0 - 0.75 * YH, text: "frame 太少", anchor: "start" });
    labels.push({ id: "z2", x: X0 + 0.36 * XW, y: Y0 - 0.34 * YH, text: "合理範圍", cls: "strong" });
    labels.push({ id: "z3", x: X0 + 0.9 * XW, y: Y0 - 0.2 * YH, text: "frame 太多", anchor: "middle" });
    return { width: 700, height: 262, nodes, edges, labels };
  });
})();
