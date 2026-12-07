/* =====================================================================
   Demand Paging（需求分頁與有效存取時間）主題的圖與動畫
   - demand-paging-fault : 逐步走 page fault 處理（trap → 找 frame／寫回 → 讀磁碟 → 更新頁表 → 重新執行）
   - demand-paging-eat   : 有效存取時間計算器（可加 TLB、可反推 fault 率上限），最後畫出 EAT 隨 p 變化
   - 靜態圖：valid-invalid bit、page fault 處理流程、copy-on-write、陣列走訪的區域性
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/demand-paging.c 原封不動取出
  const CODE_FAULT = [
    "int evict(void) {",
    "  int f = victimFrame();                    /* 挑一個 frame 讓出來 */",
    "  int v = frameOwner[f];",
    "  if (pageTable[v].dirty) diskWrites++;     /* 被改過：先寫回磁碟 */",
    "  pageTable[v].valid = 0;                   /* 舊頁改回 invalid */",
    "  pageTable[v].dirty = 0;",
    "  return f;",
    "}",
    "",
    "/* 存取第 page 頁；write = 1 表示寫入。回傳 frame 號，非法位址回傳 -1 */",
    "int access(int page, int write) {",
    "  if (page < 0 || page >= numPages) return -1;    /* 非法位址：終止行程 */",
    "  if (!pageTable[page].valid) {                    /* valid = 0：MMU trap 給 OS */",
    "    faults++;",
    "    int f = findFreeFrame();                       /* 先找空的 frame */",
    "    if (f < 0) f = evict();                        /* 沒有空的：換出一頁 */",
    "    diskReads++;                                   /* 從 backing store 讀入（行程等待 I/O） */",
    "    frameOwner[f] = page;",
    "    pageTable[page].frame = f;",
    "    pageTable[page].valid = 1;                     /* 更新頁表：valid = 1 */",
    "    pageTable[page].dirty = 0;",
    "    /* 回到 user mode，重新執行剛才那條指令 */",
    "  }",
    "  if (write) pageTable[page].dirty = 1;            /* 寫入時硬體設 dirty bit */",
    "  return pageTable[page].frame;",
    "}"
  ];
  const CODE_EAT = [
    "/* 只考慮 page fault：p 是 fault 機率，fault 時間以 ms 給 */",
    "double eatFault(double memNs, double faultMs, double p) {",
    "  double faultNs = faultMs * 1e6;                  /* 1 ms = 1,000,000 ns */",
    "  return (1 - p) * memNs + p * faultNs;",
    "}",
    "",
    "/* 要求變慢不超過 slowdown（例如 0.1 = 10%），p 最多多少 */",
    "double maxFaultRate(double memNs, double faultMs, double slowdown) {",
    "  double faultNs = faultMs * 1e6;",
    "  /* (1 - p) m + p F <= (1 + s) m  →  p <= s m / (F - m) */",
    "  return slowdown * memNs / (faultNs - memNs);",
    "}",
    "",
    "/* victim 有 dirtyRatio 的機率被改過，要多一次寫回 */",
    "double faultService(double cleanMs, double dirtyMs, double dirtyRatio) {",
    "  return (1 - dirtyRatio) * cleanMs + dirtyRatio * dirtyMs;",
    "}",
    "",
    "/* TLB + page fault：沒有 fault 時用 TLB 的 EAT，fault 時付整個 fault 時間 */",
    "double eatTlbFault(double h, double tlbNs, double memNs, double p, double faultMs) {",
    "  double noFault = h * (tlbNs + memNs) + (1 - h) * (tlbNs + 2 * memNs);",
    "  return (1 - p) * noFault + p * faultMs * 1e6;",
    "}"
  ];
  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  // 錯誤訊息畫面
  const errFrame = (msg) => ({ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null });
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
  const field = (player, lab, val, w, ph) => {
    const s = document.createElement("span");
    s.textContent = lab;
    player.toolbar.appendChild(s);
    return ui.input(player, { value: val, width: w, placeholder: ph || "" });
  };

  /* =================================================================
     動畫 1：page fault 處理
     ================================================================= */
  register("demand-paging-fault", function (root) {
    const ln = lnIn(CODE_FAULT);
    const L = {
      illegal: ln("if (page < 0 || page >= numPages)"),
      trap: [ln("if (!pageTable[page].valid)"), ln("faults++;")],
      free: ln("int f = findFreeFrame();"),
      evict: [ln("if (f < 0) f = evict();"), ln("int f = victimFrame();"), ln("int v = frameOwner[f];")],
      wb: ln("if (pageTable[v].dirty) diskWrites++;"),
      inval: [ln("pageTable[v].valid = 0;"), ln("pageTable[v].dirty = 0;")],
      read: [ln("diskReads++;"), ln("frameOwner[f] = page;")],
      update: [ln("pageTable[page].frame = f;"), ln("pageTable[page].valid = 1;"), ln("pageTable[page].dirty = 0;")],
      restart: ln("/* 回到 user mode"),
      dirty: ln("if (write) pageTable[page].dirty = 1;"),
      ret: ln("return pageTable[page].frame;"),
    };
    const W = 720, H = 404;
    const player = new Player(root, {
      title: "Page Fault 處理流程",
      width: W, height: H, code: CODE_FAULT, wide: true,
      legend: [["compare", "目前存取"], ["removed", "invalid／被換出"], ["active", "載入中／page fault"], ["found", "valid／命中"], ["new", "dirty"]],
    });

    const ROW = (i) => 116 + i * 34;           // 頁表第 i 列
    const FR = (f) => 128 + f * 54;            // 第 f 個 frame
    const DX = (k) => 604 + (k % 2) * 62, DY = (k) => 128 + Math.floor(k / 2) * 50;   // 磁碟上的頁

    // st：{ refs, cur, res[], pt[], fo[], stat, mode, hl:{row, frame, disk}, edges:[] }
    function frame(st, caption, line) {
      const nodes = [], labels = [], edges = (st.edges || []).slice();
      labels.push({ id: "rt", x: 20, y: 22, text: "參考串列", cls: "title", anchor: "start" });
      st.refs.forEach((r, k) => {
        const res = st.res[k];
        const state = k === st.cur ? "compare" : res === "F" ? "active" : res === "H" ? "found" : res === "X" ? "removed" : "default";
        nodes.push({ id: "r" + k, label: r.p + (r.w ? "w" : ""), shape: "box", x: 130 + k * 54, y: 22, w: 44, h: 30, state });
      });
      if (st.mode) labels.push({ id: "mode", x: W - 20, y: 22, text: st.mode, cls: st.mode.includes("kernel") ? "warn" : "ok", anchor: "end" });

      // 頁表
      labels.push({ id: "pt", x: 20, y: 64, text: "頁表", cls: "title", anchor: "start" });
      [["頁", 40], ["frame", 108], ["valid", 170], ["dirty", 226]].forEach(([t, x], i) => labels.push({ id: "ph" + i, x, y: 90, text: t }));
      for (let i = 0; i < 8; i++) {
        const e = st.pt[i], y = ROW(i), legal = i < st.legal, hl = st.hl && st.hl.row === i;
        labels.push({ id: "pn" + i, x: 40, y, text: String(i), cls: hl ? "strong" : "" });
        if (!legal) {
          nodes.push({ id: "pf" + i, label: "非法", shape: "box", x: 168, y, w: 172, h: 28, state: hl ? "removed" : "ghost" });
          continue;
        }
        nodes.push({ id: "pf" + i, label: e.valid ? "f" + e.frame : "—", shape: "box", x: 108, y, w: 52, h: 28, state: hl && e.valid ? "found" : "default" });
        nodes.push({ id: "pv" + i, label: e.valid ? "1" : "0", shape: "box", x: 170, y, w: 40, h: 28,
          state: e.valid ? (hl ? "found" : "default") : (hl ? "removed" : "muted") });
        nodes.push({ id: "pd" + i, label: e.valid ? (e.dirty ? "1" : "0") : "—", shape: "box", x: 226, y, w: 40, h: 28,
          state: e.valid && e.dirty ? "new" : e.valid ? "default" : "muted" });
      }

      // 實體記憶體
      labels.push({ id: "mt", x: 330, y: 64, text: "實體記憶體（分給這個行程的 frame）", cls: "title", anchor: "start" });
      for (let f = 0; f < st.nf; f++) {
        const pg = st.fo[f], y = FR(f);
        const hs = st.hl && st.hl.frame === f ? st.hl.fstate : null;
        labels.push({ id: "fl" + f, x: 352, y, text: "f" + f, anchor: "end" });
        nodes.push({ id: "fr" + f, label: pg < 0 ? "空" : "頁 " + pg, shape: "box", x: 430, y, w: 130, h: 40,
          state: hs || (pg < 0 ? "ghost" : "default") });
      }

      // backing store
      labels.push({ id: "dt", x: 635, y: 64, text: "Backing store", cls: "title" });
      for (let k = 0; k < st.legal; k++) {
        const hs = st.hl && st.hl.disk === k ? st.hl.dstate : null;
        nodes.push({ id: "dk" + k, label: "頁 " + k, shape: "box", x: DX(k), y: DY(k), w: 54, h: 34, state: hs || "muted" });
      }

      labels.push({ id: "stat", x: 20, y: H - 16, anchor: "start", cls: "strong",
        text: `page fault ${st.stat.faults} 次 · 讀磁碟 ${st.stat.reads} 次 · 寫回 ${st.stat.writes} 次 · 存取 ${st.stat.done} 次` });
      return { nodes, edges, labels, caption, line };
    }

    function run(refs, nf, legal) {
      const pt = Array.from({ length: 8 }, () => ({ valid: 0, dirty: 0, frame: -1 }));
      const fo = Array(nf).fill(-1);
      const res = refs.map(() => "");
      const stat = { faults: 0, reads: 0, writes: 0, done: 0 };
      let next = 0, cur = -1;
      const r = new Recorder();
      const push = (cap, line, extra) => r.push(frame(Object.assign({ refs, cur, res, pt, fo, nf, legal, stat }, extra || {}), cap, line));
      push(`<b>Pure demand paging</b>：行程開始時一頁都不載入，頁表 ${legal} 個合法頁全部 valid = 0，${nf} 個 frame 全空。用到哪一頁才把那一頁讀進來。`, null, { mode: "user mode" });

      for (let k = 0; k < refs.length; k++) {
        cur = k;
        const { p, w } = refs[k];
        const rw = w ? "寫入" : "讀取";
        if (p >= legal) {
          res[k] = "X";
          push(`${rw}頁 ${p}：MMU 查頁表，valid = 0 → trap 給 OS。`, L.trap, { hl: { row: p }, mode: "kernel mode（trap）" });
          push(`OS 查行程的內部表：這個行程只有頁 0～${legal - 1}，頁 ${p} 是<b>非法位址</b>，不是「在磁碟上」。不載入任何東西，直接<b>終止行程</b>（例如送出 segmentation fault）。後面的存取不會發生。`, L.illegal, { hl: { row: p }, mode: "kernel mode（trap）" });
          break;
        }
        if (pt[p].valid) {
          res[k] = "H";
          if (w) pt[p].dirty = 1;
          stat.done++;
          push(`${rw}頁 ${p}：頁表 valid = 1，MMU 直接換成 frame f${pt[p].frame}，<b>不用 OS 介入</b>。${w ? "這次是寫入，硬體順手把 dirty bit 設成 1。" : ""}`, w ? [L.dirty, L.ret] : L.ret, { hl: { row: p, frame: pt[p].frame, fstate: "found" }, mode: "user mode" });
          continue;
        }
        // ---- page fault ----
        res[k] = "F";
        stat.faults++;
        push(`${rw}頁 ${p}：MMU 查頁表，valid = 0 → 硬體 <b>trap</b> 給 OS（page fault）。OS 先查內部表：頁 ${p} 是合法位址，只是還在磁碟上，要把它載入。`, L.trap, { hl: { row: p }, mode: "kernel mode（trap）" });
        let f = fo.indexOf(-1);
        if (f >= 0) {
          push(`找 frame：free-frame list 裡還有空的 <b>f${f}</b>，直接拿來用。`, L.free, { hl: { row: p, frame: f, fstate: "new" }, mode: "kernel mode（trap）" });
        } else {
          f = next;
          const v = fo[f], dirty = pt[v].dirty;
          push(`找 frame：${nf} 個 frame 都滿了，要換出一頁。這裡用最簡單的輪流挑（最早載入的先走），挑中 <b>f${f}</b>（放著頁 ${v}）；真正挑誰是替換演算法的工作。`, L.evict, { hl: { row: v, frame: f, fstate: "removed" }, mode: "kernel mode（trap）" });
          if (dirty) {
            stat.writes++;
            push(`頁 ${v} 的 <b>dirty = 1</b>：載入後被寫過，磁碟上的版本是舊的，必須先<b>寫回磁碟</b>才能覆蓋。這一次 fault 因此要做兩次磁碟 I/O（寫出＋讀入）。`, L.wb,
              { hl: { row: v, frame: f, fstate: "removed", disk: v, dstate: "removed" }, edges: [{ from: "fr" + f, to: "dk" + v, directed: true, state: "removed" }], mode: "kernel mode（trap）" });
          }
          pt[v].valid = 0; pt[v].dirty = 0; pt[v].frame = -1;
          fo[f] = -1;
          push(dirty
            ? `寫回完成，把頁 ${v} 標回 valid = 0；之後再用到頁 ${v} 會再 page fault。f${f} 空出來了。`
            : `頁 ${v} 的 dirty = 0：磁碟上的版本和記憶體一樣，<b>不用寫回</b>，直接覆蓋。把頁 ${v} 標回 valid = 0，f${f} 空出來了。`, L.inval,
          { hl: { row: v, frame: f, fstate: "new" }, mode: "kernel mode（trap）" });
          next = (next + 1) % nf;
        }
        stat.reads++;
        fo[f] = p;
        push(`排程磁碟 I/O，把頁 ${p} 從 backing store 讀進 f${f}。磁碟要好幾 ms，這段時間行程進 <b>waiting</b>，CPU 先切給其他行程用。`, L.read,
          { hl: { row: p, frame: f, fstate: "active", disk: p, dstate: "active" }, edges: [{ from: "dk" + p, to: "fr" + f, directed: true, state: "active" }], mode: "kernel mode（等待 I/O）" });
        pt[p].valid = 1; pt[p].frame = f; pt[p].dirty = 0;
        push(`I/O 完成（中斷通知），OS 更新頁表：頁 ${p} → f${f}、<b>valid = 1</b>、dirty = 0。行程回到 ready queue 等 CPU。`, L.update, { hl: { row: p, frame: f, fstate: "found" }, mode: "kernel mode" });
        if (w) pt[p].dirty = 1;
        stat.done++;
        push(`輪到這個行程時，<b>重新執行剛才被打斷的那條指令</b>。這次 valid = 1，順利${rw} f${f}。${w ? "因為是寫入，dirty bit 變成 1。" : ""}`, w ? [L.restart, L.dirty] : [L.restart, L.ret],
          { hl: { row: p, frame: f, fstate: "found" }, mode: "user mode" });
      }
      cur = -1;
      const n = stat.done;
      const killed = res.includes("X");
      push(`${killed ? "行程因非法位址被終止。" : "全部存取完畢。"}共 ${n} 次存取、<b>${stat.faults} 次 page fault</b>${n ? `（fault 率 ${Math.round((stat.faults / n) * 100)}%）` : ""}；讀磁碟 ${stat.reads} 次、寫回 ${stat.writes} 次。每次 fault 都要毫秒等級的磁碟 I/O，寫回的那幾次還要多一次。`, null, { mode: killed ? "行程已終止" : "user mode" });
      return r.frames;
    }

    const inRef = ui.input(player, { value: "0 2w 0 5 3 1 0 7", width: 170, placeholder: "例如 0 2w 1" });
    const inF = field(player, "frame 數", "3", 40);
    const inL = field(player, "合法頁數", "6", 40);
    const showErr = (el, msg) => { flash(el); player.load([errFrame(msg)], { autoplay: false }); };
    function read() {
      const toks = inRef.value.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return showErr(inRef, "請輸入參考串列，用空白分開，例如 <code>0 2w 1</code>；頁號後面加 w 表示寫入。");
      if (toks.length > 8) return showErr(inRef, "參考串列最多 8 個，畫面才放得下每一步。");
      const refs = [];
      for (const t of toks) {
        const m = /^(\d+)(w?)$/i.exec(t);
        if (!m) return showErr(inRef, `看不懂「${esc(t)}」：每一項是頁號（0～7），寫入時在後面加 w，例如 <code>3w</code>。`);
        const p = Number(m[1]);
        if (p > 7) return showErr(inRef, `頁號 ${p} 超出範圍：頁表只畫 0～7 頁。`);
        refs.push({ p, w: !!m[2] });
      }
      const nf = ui.int(inF, { min: 1, max: 5 });
      if (nf === null) return showErr(inF, "frame 數請輸入 1～5 的整數。");
      const lg = ui.int(inL, { min: 1, max: 8 });
      if (lg === null) return showErr(inL, "合法頁數請輸入 1～8 的整數（頁號 ≥ 這個數就是非法位址）。");
      return { refs, nf, lg };
    }
    const go = () => { const c = read(); if (c) player.load(run(c.refs, c.nf, c.lg)); };
    ui.button(player, "執行", go);
    const ex = (label, s, nf, lg) => ui.button(player, label, () => { inRef.value = s; inF.value = nf; inL.value = lg; go(); }, "ghost");
    ex("預設示範", "0 2w 0 5 3 1 0 7", "3", "6");
    ex("全部寫回", "0w 1w 2w 3 4 5", "3", "6");
    ex("區域性好", "0 0 1 0w 1 1 0 1", "2", "6");
    ex("只有 1 個 frame", "0 1 0 1 0 1", "1", "6");

    const demo = run([0, 2, 0, 5, 3, 1, 0, 7].map((p, k) => ({ p, w: k === 1 })), 3, 6);
    demo[0].caption = iconHTML("play") + " 按播放看示範：3 個 frame、合法頁 0～5，頁 2 會被寫入（2w），最後存取非法的頁 7。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     動畫 2：有效存取時間計算器
     ================================================================= */
  register("demand-paging-eat", function (root) {
    const ln = lnIn(CODE_EAT);
    const L = {
      unit: ln("double faultNs = faultMs * 1e6;"),
      eat: ln("return (1 - p) * memNs + p * faultNs;"),
      max: [ln("/* (1 - p) m + p F <= (1 + s) m"), ln("return slowdown * memNs / (faultNs - memNs);")],
      tlb: ln("double noFault = h * (tlbNs + memNs)"),
      eatT: ln("return (1 - p) * noFault + p * faultMs * 1e6;"),
    };
    const W = 720, H = 470;
    const player = new Player(root, {
      title: "EAT Calculator 有效存取時間計算器",
      width: W, height: H, code: CODE_EAT, wide: true,
      legend: [["compare", "這一步用到的參數"], ["active", "你的 p"], ["found", "容許的 p 上限"], ["removed", "目標 EAT"]],
    });

    // ---- 數字格式 ----
    const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
    const r4 = (x) => String(Math.round(x * 10000) / 10000);
    const grp = (x) => {                     // 千分位，最多 3 位小數
      const v = Math.round(x * 1000) / 1000;
      const [a, b] = String(v).split(".");
      return a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b ? "." + b : "");
    };
    function sci(p) {
      if (p === 0) return "0";
      if (p >= 0.001) return r4(p);
      const e = Math.floor(Math.log10(p)), m = p / Math.pow(10, e);
      const ms = String(Math.round(m * 100) / 100);
      return (ms === "1" ? "" : ms + "×") + "10" + String(e).split("").map((c) => SUP[c]).join("");
    }
    const ns = (x) => grp(x) + " ns";
    const every = (p) => grp(Math.round(1 / p));

    function eatOf(c, p) { return (1 - p) * c.base + p * c.Fns; }

    // st：{ c, use:[], rows:[], plot:bool }
    const KEYS = [
      ["m", "記憶體 m", (c) => c.m + " ns"],
      ["F", "fault 時間", (c) => c.F + " ms"],
      ["p", "fault 率 p", (c) => sci(c.p)],
      ["h", "TLB 命中", (c) => (c.tlb ? r4(c.h * 100) + "%" : "—")],
      ["t", "TLB 時間", (c) => (c.tlb ? c.t + " ns" : "—")],
      ["s", "容許變慢", (c) => (c.s != null ? r4(c.s * 100) + "%" : "—")],
    ];
    function frame(st, caption, line) {
      const { c } = st, nodes = [], labels = [], edges = [];
      KEYS.forEach(([k, name, show], i) => {
        const off = (k === "h" || k === "t") ? !c.tlb : k === "s" ? c.s == null : false;
        nodes.push({ id: "k" + k, label: show(c), sub: name, shape: "box", x: 66 + i * 118, y: 30, w: 108, h: 32,
          state: off ? "ghost" : st.use.includes(k) ? "compare" : "default" });
      });
      st.rows.slice(-4).forEach((t, i, arr) => labels.push({ id: "row" + (st.rows.length - arr.length + i), x: 24, y: 92 + i * 27, text: t, anchor: "start", cls: i === arr.length - 1 ? "ok" : "" }));
      if (st.plot) plot(c, nodes, edges, labels, st.plot);
      return { nodes, edges, labels, caption, line };
    }

    // 對數座標：x = log10 p，y = log10 EAT
    function plot(c, nodes, edges, labels, which) {
      const X0 = 110, X1 = 690, Y0 = 420, Y1 = 220;
      const ps = [c.p, c.pmax].filter((v) => v != null && v > 0);
      let lo = Math.min(-8, ...ps.map((v) => Math.floor(Math.log10(v)))), hi = Math.max(-2, ...ps.map((v) => Math.ceil(Math.log10(v))));
      hi = Math.min(hi, 0); lo = Math.max(lo, -13);
      const side = (x, txt, y, id, cls) => labels.push(x - X0 < 230 ? { id, x: x + 12, y, text: txt, anchor: "start", cls } : { id, x: x - 12, y, text: txt, anchor: "end", cls });
      const yLo = Math.floor(Math.log10(c.base)), yHi = Math.max(yLo + 1, Math.ceil(Math.log10(eatOf(c, Math.pow(10, hi)))));
      const X = (lp) => X0 + ((lp - lo) / (hi - lo)) * (X1 - X0);
      const Y = (le) => Y0 - ((le - yLo) / (yHi - yLo)) * (Y0 - Y1);
      const pt = (id, x, y, state, r) => nodes.push({ id, label: "", shape: "circle", r: r || 2, x, y, state: state || "muted" });
      pt("ax0", X0, Y0); pt("ax1", X1, Y0); pt("ay1", X0, Y1 - 8);
      edges.push({ from: "ax0", to: "ax1" }, { from: "ax0", to: "ay1" });
      labels.push({ id: "pt", x: 24, y: Y1 - 22, text: "EAT 隨 p 變化（兩軸都是對數刻度）", cls: "title", anchor: "start" });
      for (let e = lo; e <= hi; e++) if ((e - lo) % (hi - lo > 6 ? 2 : 1) === 0 || e === hi)
        labels.push({ id: "xt" + e, x: X(e), y: Y0 + 16, text: e === 0 ? "1" : "10" + String(e).split("").map((ch) => SUP[ch]).join("") });
      labels.push({ id: "xl", x: X1, y: Y0 + 38, text: "page fault 率 p", anchor: "end" });
      const unit = (e) => (e < 3 ? Math.pow(10, e) + " ns" : e < 6 ? Math.pow(10, e - 3) + " μs" : Math.pow(10, e - 6) + " ms");
      for (let e = yLo; e <= yHi; e++) labels.push({ id: "yt" + e, x: X0 - 10, y: Y(e), text: unit(e), anchor: "end" });
      // 曲線：每 1/4 個數量級取一點
      let prev = null;
      for (let k = 0; k <= (hi - lo) * 4; k++) {
        const lp = lo + k / 4, id = "cv" + k;
        pt(id, X(lp), Y(Math.log10(eatOf(c, Math.pow(10, lp)))), "default", 1.5);
        if (prev) edges.push({ from: prev, to: id, state: "compare" });
        prev = id;
      }
      // 轉折點（灰點）：p·F = m 時 fault 的部分等於原本的存取時間
      const knee = c.base / c.Fns;
      if (Math.log10(knee) > lo && Math.log10(knee) < hi)
        pt("knee", X(Math.log10(knee)), Y(Math.log10(2 * c.base)), "default", 4);
      if (which.target && c.pmax != null && Math.log10(c.pmax) >= lo) {
        const ty = Y(Math.log10((1 + c.s) * c.base)), tx = X(Math.log10(c.pmax));
        pt("tg0", X0, ty); pt("tg1", X1, ty);
        edges.push({ from: "tg0", to: "tg1", state: "removed" });
        pt("pmax", tx, ty, "found", 7);
        pt("pmx", tx, Y0);
        edges.push({ from: "pmax", to: "pmx", dashed: true, state: "found" });
        labels.push({ id: "tgl", x: X1, y: ty - 12, text: `目標 ${ns((1 + c.s) * c.base)}`, anchor: "end", cls: "warn" });
        side(tx, `p 上限 ${sci(c.pmax)}`, ty - 14, "pml", "ok");
      }
      if (which.mine && c.p > 0) {
        const lp = Math.log10(c.p);
        pt("mine", X(lp), Y(Math.log10(eatOf(c, c.p))), "active", 7);
        side(X(lp), `你的 p：${ns(c.EAT)}`, Y(Math.log10(eatOf(c, c.p))) - 16, "mil");
      }
    }

    function run(c) {
      c.Fns = c.F * 1e6;
      c.base = c.tlb ? c.h * (c.t + c.m) + (1 - c.h) * (c.t + 2 * c.m) : c.m;
      c.EAT = eatOf(c, c.p);
      c.pmax = c.s != null ? (c.s * c.base) / (c.Fns - c.base) : null;
      const r = new Recorder(), rows = [];
      const push = (cap, line, use, plot) => r.push(frame({ c, use, rows: rows.slice(), plot }, cap, line));
      push(`EAT（effective access time）= 沒 fault 的機率 × 平常的存取時間 ＋ fault 的機率 × 處理一次 page fault 的時間。先把單位統一。`, null, []);
      rows.push(`F = ${c.F} ms = ${c.F} × 10⁶ ns = ${grp(c.Fns)} ns`);
      push(`fault 時間通常以 <b>ms</b> 給、記憶體以 <b>ns</b> 給，差 10⁶ 倍。不換單位直接相加是最常見的錯誤：F = ${grp(c.Fns)} ns，是一次記憶體存取的 ${grp(c.Fns / c.m)} 倍。`, L.unit, ["F"]);
      if (c.tlb) {
        rows.push(`不 fault 時：h(t + m) + (1 − h)(t + 2m) = ${r4(c.h)} × ${c.t + c.m} + ${r4(1 - c.h)} × ${c.t + 2 * c.m} = ${grp(c.base)} ns`);
        push(`有 TLB：不 fault 的那次存取本身就是 TLB 的 EAT。命中花 t + m = ${c.t + c.m} ns，失誤要多讀一次頁表 t + 2m = ${c.t + 2 * c.m} ns，平均 <b>${grp(c.base)} ns</b>。接下來用它取代 m。`, L.tlb, ["h", "t", "m"]);
      }
      const B = c.tlb ? grp(c.base) : String(c.m);
      rows.push(`EAT = (1 − p) × ${B} + p × ${grp(c.Fns)} = ${grp((1 - c.p) * c.base)} + ${grp(c.p * c.Fns)} = ${ns(c.EAT)}`);
      const part = c.EAT > 0 ? Math.round((c.p * c.Fns / c.EAT) * 100) : 0;
      push(`代入 p = ${sci(c.p)}：沒 fault 的部分 ${grp((1 - c.p) * c.base)} ns，fault 的部分 ${grp(c.p * c.Fns)} ns，佔了 EAT 的 <b>${part}%</b>。${c.p > 0 && c.p < 0.01 ? `p 這麼小，fault 的部分還是${part >= 50 ? "主導了整個時間" : "很明顯"}，因為 F 實在太大。` : ""}`, c.tlb ? L.eatT : L.eat, ["p", "m", "F"]);
      const slow = c.EAT / c.base;
      rows.push(`變慢 = ${grp(c.EAT)} ÷ ${B} = ${r4(slow)} 倍（多 ${grp((slow - 1) * 100)}%）`);
      push(`和完全沒有 page fault 的 ${B} ns 相比，慢了 <b>${r4(slow)} 倍</b>${c.p > 0 ? `；p = ${sci(c.p)} 相當於每 ${every(c.p)} 次存取才 fault 一次` : "（p = 0，沒有 fault）"}。`, c.tlb ? L.eatT : L.eat, []);
      if (c.s != null) {
        rows.push(`(1 − p) × ${B} + p × ${grp(c.Fns)} ≤ ${grp((1 + c.s) * c.base)}`);
        rows.push(`p ≤ ${r4(c.s)} × ${B} ÷ (${grp(c.Fns)} − ${B}) = ${sci(c.pmax)}（每 ${every(c.pmax)} 次存取 1 次）`);
        push(`反推：要求變慢不超過 ${r4(c.s * 100)}%，就是 EAT ≤ ${grp((1 + c.s) * c.base)} ns。把 EAT 寫成 p 的一次式：${B} + p(${grp(c.Fns)} − ${B}) ≤ ${grp((1 + c.s) * c.base)}，解出 <b>p ≤ ${sci(c.pmax)}</b>，也就是<b>每 ${every(c.pmax)} 次存取最多 fault 一次</b>。你的 p ${c.p <= c.pmax ? "符合要求" : "超過上限"}。`, L.max, ["s", "m", "F"]);
      }
      push(`把 EAT 畫成 p 的函數（對數刻度）：p 很小時曲線貼著 ${B} ns；到了灰點 p = ${B} ÷ ${grp(c.Fns)} ≈ ${sci(c.base / c.Fns)}，fault 的部分和原本一樣大，EAT 變成兩倍；之後幾乎和 p 成正比。${c.p > 0 ? "橘點是你輸入的 p。" : ""}`, null, [], { mine: true });
      if (c.s != null)
        push(`紅線是目標 EAT，綠點是它和曲線的交點：p 只要超過 <b>${sci(c.pmax)}</b> 就會超標。${c.p <= c.pmax ? "你的 p 在綠點左邊，符合要求。" : `你的 p 在綠點右邊，要把 fault 率再降約 ${String(Math.round((c.p / c.pmax) * 10) / 10)} 倍才行。`}`, null, [], { mine: true, target: true });
      return r.frames;
    }

    // ---- 輸入 ----
    const inp = {
      m: field(player, "記憶體 ns", "200", 54),
      F: field(player, "fault ms", "8", 46),
      p: field(player, "p", "0.0001", 76, "例如 1e-6"),
      h: field(player, "TLB 命中 %", "", 44, "無"),
      t: field(player, "TLB ns", "", 40, "無"),
      s: field(player, "容許變慢 %", "10", 44, "無"),
    };
    const showErr = (el, msg) => { flash(el); player.load([errFrame(msg)], { autoplay: false }); return null; };
    const num = (el) => {
      const t = el.value.trim().replace(/%$/, "");
      if (/^\d+\s*\/\s*\d+$/.test(t)) { const [a, b] = t.split("/").map(Number); return b ? a / b : NaN; }
      if (!/^(\d+(\.\d*)?|\.\d+)(e-?\d+)?$/i.test(t)) return NaN;
      return Number(t);
    };
    function read() {
      const c = {};
      const chk = [["m", 1, 100000, "記憶體存取時間請輸入 1～100000 ns。"], ["F", 0.001, 1000, "page fault 服務時間請輸入 0.001～1000 ms（單位是毫秒）。"],
        ["p", 0, 1, "page fault 率請輸入 0～1 的數字，可以寫 0.000001、1e-6 或 1/400000。"]];
      const tooSmall = (v) => v > 0 && v < 1e-10;
      for (const [k, lo, hi, msg] of chk) {
        const v = num(inp[k]);
        if (!(v >= lo && v <= hi)) return showErr(inp[k], msg);
        c[k] = v;
      }
      if (tooSmall(c.p)) return showErr(inp.p, "p 小於 10⁻¹⁰ 時 fault 的影響已經看不出來，圖也畫不下；請輸入 0 或 ≥ 10⁻¹⁰ 的值。");
      const hs = inp.h.value.trim(), ts = inp.t.value.trim();
      c.tlb = hs !== "" || ts !== "";
      if (c.tlb) {
        const h = num(inp.h);
        if (!(h >= 0 && h <= 100)) return showErr(inp.h, "TLB 命中率請輸入 0～100 的百分比；不考慮 TLB 就把兩格 TLB 都清空。");
        const t = num(inp.t);
        if (!(t >= 0 && t <= 1000)) return showErr(inp.t, "TLB 查詢時間請輸入 0～1000 ns；不考慮 TLB 就把兩格 TLB 都清空。");
        c.h = h / 100; c.t = t;
      }
      const ss = inp.s.value.trim();
      c.s = null;
      if (ss !== "") {
        const s = num(inp.s);
        if (!(s >= 0.01 && s <= 100000)) return showErr(inp.s, "容許變慢請輸入 0.01～100000 的百分比（例如 10 表示最多慢 10%）；不想反推就清空。");
        c.s = s / 100;
      }
      const base = c.tlb ? c.h * (c.t + c.m) + (1 - c.h) * (c.t + 2 * c.m) : c.m;
      if (c.F * 1e6 <= base) return showErr(inp.F, "page fault 時間要比一次記憶體存取長得多才合理，請確認單位（fault 用 ms、記憶體用 ns）。");
      return c;
    }
    const go = () => { const c = read(); if (c) player.load(run(c)); };
    ui.button(player, "計算", go);
    const ex = (label, v) => ui.button(player, label, () => { Object.keys(v).forEach((k) => (inp[k].value = v[k])); go(); }, "ghost");
    ex("講解的例子", { m: "200", F: "8", p: "0.0001", h: "", t: "", s: "10" });
    ex("成大 112 第 4 題", { m: "100", F: "15", p: "0.0000004", h: "", t: "", s: "" });
    ex("TLB + fault", { m: "100", F: "8", p: "1e-6", h: "98", t: "10", s: "" });
    ex("p = 0.001", { m: "200", F: "8", p: "0.001", h: "", t: "", s: "10" });

    const demo = run({ m: 200, F: 8, p: 0.0001, tlb: false, s: 0.1 });
    demo[0].caption = iconHTML("play") + " 按播放看示範（記憶體 200 ns、fault 8 ms、p = 10⁻⁴、容許變慢 10%）。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  // 圖 1：valid-invalid bit
  figure("demand-paging-valid-bit", () => {
    const nodes = [], edges = [], labels = [];
    const names = ["A", "B", "C", "D", "E", "F"];
    const fr = { 0: 4, 2: 6, 5: 1 };
    labels.push({ id: "t1", x: 60, y: 18, text: "邏輯位址空間", cls: "title" });
    labels.push({ id: "t2", x: 230, y: 18, text: "頁表（frame, valid）", cls: "title" });
    labels.push({ id: "t3", x: 440, y: 18, text: "實體記憶體", cls: "title" });
    labels.push({ id: "t4", x: 615, y: 18, text: "Backing store", cls: "title" });
    names.forEach((n, i) => {
      const y = 50 + i * 38, v = fr[i] != null;
      nodes.push({ id: "l" + i, label: `${i}: ${n}`, shape: "box", x: 60, y, w: 76, h: 30, state: v ? "found" : "default" });
      nodes.push({ id: "pf" + i, label: v ? String(fr[i]) : "", shape: "box", x: 210, y, w: 50, h: 30, state: v ? "found" : "muted" });
      nodes.push({ id: "pv" + i, label: v ? "v" : "i", shape: "box", x: 262, y, w: 40, h: 30, state: v ? "found" : "removed" });
    });
    for (let f = 0; f < 7; f++) {
      const owner = Object.keys(fr).find((k) => fr[k] === f);
      nodes.push({ id: "f" + f, label: owner != null ? names[owner] : "", sub: "", shape: "box", x: 440, y: 46 + f * 32, w: 80, h: 26, state: owner != null ? "found" : "ghost" });
      labels.push({ id: "fn" + f, x: 390, y: 46 + f * 32, text: String(f), anchor: "end" });
    }
    Object.keys(fr).forEach((i) => edges.push({ from: "pv" + i, to: "f" + fr[i], directed: true, state: "found" }));
    names.forEach((n, i) => nodes.push({ id: "d" + i, label: n, shape: "box", x: 590 + (i % 2) * 52, y: 70 + Math.floor(i / 2) * 44, w: 44, h: 32, state: "muted" }));
    labels.push({ id: "n1", x: 615, y: 210, text: "每一頁都有一份", anchor: "middle" });
    labels.push({ id: "n2", x: 350, y: 292, text: "i 的頁（B、D、E）合法但不在記憶體：存取時 page fault，從 backing store 讀進來", cls: "warn" });
    return { width: 700, height: 310, nodes, edges, labels };
  });

  // 圖 2：page fault 處理流程
  figure("demand-paging-fault-steps", () => {
    const B = (id, label, x, y, w, state) => ({ id, label, shape: "box", x, y, w: w || 130, h: 40, state: state || "default" });
    const nodes = [
      B("cpu", "load M", 80, 70, 110, "compare"),
      B("pt", "頁表：i", 300, 70, 120, "removed"),
      B("os", "作業系統", 300, 200, 120, "active"),
      B("disk", "backing store", 600, 200, 140, "muted"),
      B("fr", "空的 frame", 600, 70, 140, "found"),
    ];
    const edges = [
      { from: "cpu", to: "pt", directed: true, state: "compare" },
      { from: "pt", to: "os", directed: true, state: "removed" },
      { from: "os", to: "disk", directed: true, state: "active" },
      { from: "disk", to: "fr", directed: true, state: "active" },
      { from: "fr", to: "pt", directed: true, state: "found" },
      { from: "os", to: "cpu", directed: true, state: "found", dashed: true },
    ];
    const labels = [
      { id: "s1", x: 190, y: 52, text: "① 存取" },
      { id: "s2", x: 310, y: 135, text: "② trap", anchor: "start", cls: "warn" },
      { id: "s3", x: 450, y: 186, text: "③ 確認合法、找 frame" },
      { id: "s4", x: 612, y: 135, text: "④ 讀入頁面", anchor: "start" },
      { id: "s5", x: 450, y: 52, text: "⑤ 更新頁表 = v" },
      { id: "s6", x: 160, y: 160, text: "⑥ 重新執行指令", anchor: "end", cls: "ok" },
      { id: "n", x: 350, y: 262, text: "④ 等磁碟時行程進 waiting，CPU 先跑別的行程；I/O 完成的中斷回來後才做 ⑤", cls: "title" },
    ];
    return { width: 700, height: 280, nodes, edges, labels };
  });

  // 圖 3：copy-on-write
  figure("demand-paging-cow", () => {
    const nodes = [], edges = [], labels = [];
    const panel = (ox, after) => {
      const pre = after ? "b" : "a";
      labels.push({ id: pre + "t", x: ox + 160, y: 18, text: after ? "(b) child 寫入頁 B 之後" : "(a) fork 之後（COW）", cls: "title" });
      labels.push({ id: pre + "pl", x: ox + 40, y: 44, text: "parent" });
      labels.push({ id: pre + "cl", x: ox + 280, y: 44, text: "child" });
      ["A", "B", "C"].forEach((n, i) => {
        const y = 80 + i * 56;
        const copied = after && n === "B";
        nodes.push({ id: pre + "p" + i, label: n + " 唯讀", shape: "box", x: ox + 40, y, w: 72, h: 32, state: "default" });
        nodes.push({ id: pre + "c" + i, label: n + (copied ? " 可寫" : " 唯讀"), shape: "box", x: ox + 280, y, w: 72, h: 32, state: copied ? "found" : "default" });
        nodes.push({ id: pre + "f" + i, label: "頁 " + n, shape: "box", x: ox + 160, y, w: 70, h: 34, state: copied ? "default" : "visited" });
        edges.push({ from: pre + "p" + i, to: pre + "f" + i, directed: true, state: copied ? "default" : "visited" });
        if (!copied) edges.push({ from: pre + "c" + i, to: pre + "f" + i, directed: true, state: "visited" });
      });
      if (after) {
        nodes.push({ id: "bcp", label: "B 的副本", shape: "box", x: ox + 160, y: 250, w: 90, h: 34, state: "new" });
        edges.push({ from: "bc1", to: "bcp", directed: true, state: "new" });
      }
    };
    panel(0, false);
    panel(360, true);
    labels.push({ id: "n1", x: 160, y: 250, text: "共用的 frame 全部標唯讀" });
    return { width: 700, height: 290, nodes, edges, labels };
  });

  // 圖 4：陣列走訪的區域性
  figure("demand-paging-locality", () => {
    const nodes = [], edges = [], labels = [];
    const grid = (ox, pre, title, rowFirst) => {
      labels.push({ id: pre + "t", x: ox + 140, y: 18, text: title, cls: "title" });
      for (let i = 0; i < 4; i++) {
        labels.push({ id: pre + "r" + i, x: ox - 6, y: 54 + i * 40, text: "頁 " + i, anchor: "end" });
        for (let j = 0; j < 6; j++) {
          const on = rowFirst ? i === 0 : j === 0;
          nodes.push({ id: `${pre}${i}_${j}`, label: "", shape: "box", x: ox + 20 + j * 46, y: 54 + i * 40, w: 28, h: 22, state: on ? "compare" : "default" });
        }
      }
      if (rowFirst) for (let j = 0; j < 5; j++) edges.push({ from: `${pre}0_${j}`, to: `${pre}0_${j + 1}`, directed: true, state: "compare" });
      else for (let i = 0; i < 3; i++) edges.push({ from: `${pre}${i}_0`, to: `${pre}${i + 1}_0`, directed: true, state: "removed" });
    };
    grid(50, "a", "(a) 一列一列走：A[i][0], A[i][1], …", true);
    grid(420, "b", "(b) 一行一行走：A[0][j], A[1][j], …", false);
    labels.push({ id: "na", x: 170, y: 226, text: "連續 6 次存取都在頁 0：只 fault 1 次", cls: "ok" });
    labels.push({ id: "nb", x: 540, y: 226, text: "每次存取都換一頁：frame 不夠就次次 fault", cls: "warn" });
    labels.push({ id: "nc", x: 350, y: 256, text: "C 是 row-major：一列存在連續的位址，這裡假設一列剛好一頁", cls: "title" });
    return { width: 700, height: 272, nodes, edges, labels };
  });
})();
