/* =====================================================================
   Page Replacement（分頁替換演算法）主題的圖與動畫
   - page-replacement-sim : 輸入參考串列與 frame 數，切換 FIFO／OPT／LRU／Second-chance，
                            逐步看每個時間點的 frame 內容、hit/fault、換出誰與原因；
                            「Belady 對照」同時跑 n 與 n+1 個 frame
   - 靜態圖：OPT 往後看、LRU stack、clock 指標、Belady 長條圖、stack 包含關係
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/page-replacement.c 原封不動取出（.work/build_js.py 產生）
  const CODES = {
  "fifo": [
    "/* FIFO：換掉最早載入的頁；next 繞圈指向「最早載入」的 frame */",
    "int fifo(const int ref[], int len, int n) {",
    "  int frame[MAXF], next = 0, faults = 0;",
    "  for (int i = 0; i < n; i++) frame[i] = EMPTY;",
    "  for (int t = 0; t < len; t++) {",
    "    if (findPage(frame, n, ref[t]) >= 0) continue;   /* hit：什麼都不用改 */",
    "    faults++;",
    "    frame[next] = ref[t];                  /* 空的 frame 也照順序填 */",
    "    next = (next + 1) % n;                 /* 下一個最早載入的 */",
    "  }",
    "  return faults;",
    "}"
  ],
  "opt": [
    "/* 從 t+1 往後找 page 下一次被用到的位置；不會再用到回傳 len */",
    "int nextUse(const int ref[], int len, int t, int page) {",
    "  for (int k = t + 1; k < len; k++)",
    "    if (ref[k] == page) return k;",
    "  return len;",
    "}",
    "",
    "/* OPT：換掉「最晚才會再用到」的頁；平手（都不再用）時換最早載入的 */",
    "int optimal(const int ref[], int len, int n) {",
    "  int frame[MAXF], loaded[MAXF], used = 0, faults = 0;",
    "  for (int t = 0; t < len; t++) {",
    "    if (findPage(frame, used, ref[t]) >= 0) continue;",
    "    faults++;",
    "    int v = used;",
    "    if (used < n) used++;                  /* 還有空的 frame */",
    "    else {",
    "      int far = -1;",
    "      for (int i = 0; i < n; i++) {",
    "        int nu = nextUse(ref, len, t, frame[i]);   /* 往後看 */",
    "        if (nu > far || (nu == far && loaded[i] < loaded[v])) { far = nu; v = i; }",
    "      }",
    "    }",
    "    frame[v] = ref[t];",
    "    loaded[v] = t;",
    "  }",
    "  return faults;",
    "}"
  ],
  "lru": [
    "/* LRU（計數器版）：每次存取把時間記在 last[]，換掉時間最小的 */",
    "int lruCounter(const int ref[], int len, int n) {",
    "  int frame[MAXF], last[MAXF], used = 0, faults = 0;",
    "  for (int t = 0; t < len; t++) {",
    "    int i = findPage(frame, used, ref[t]);",
    "    if (i < 0) {",
    "      faults++;",
    "      if (used < n) i = used++;",
    "      else {",
    "        i = 0;",
    "        for (int k = 1; k < n; k++)",
    "          if (last[k] < last[i]) i = k;    /* 最久沒用的 */",
    "      }",
    "      frame[i] = ref[t];",
    "    }",
    "    last[i] = t;                           /* hit 或載入都更新時間 */",
    "  }",
    "  return faults;",
    "}"
  ],
  "clock": [
    "/* Second-chance（clock）：hand 繞圈，R = 1 的清成 0、再給一次機會 */",
    "int secondChance(const int ref[], int len, int n) {",
    "  int frame[MAXF], refBit[MAXF], hand = 0, faults = 0;",
    "  for (int i = 0; i < n; i++) { frame[i] = EMPTY; refBit[i] = 0; }",
    "  for (int t = 0; t < len; t++) {",
    "    int i = findPage(frame, n, ref[t]);",
    "    if (i >= 0) { refBit[i] = 1; continue; }   /* hit：硬體把 R 設 1，hand 不動 */",
    "    faults++;",
    "    while (frame[hand] != EMPTY && refBit[hand] == 1) {",
    "      refBit[hand] = 0;                    /* 第二次機會：清 R、跳過 */",
    "      hand = (hand + 1) % n;",
    "    }",
    "    frame[hand] = ref[t];                  /* R = 0 的頁被換掉（或填空 frame） */",
    "    refBit[hand] = 1;                      /* 這次存取也會設 R */",
    "    hand = (hand + 1) % n;",
    "  }",
    "  return faults;",
    "}"
  ]
};
  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const NAME = { fifo: "FIFO", opt: "OPT", lru: "LRU", clock: "Second-chance" };

  // 每個演算法在程式碼裡要高亮的行
  const LINES = {};
  (function () {
    let ln = lnIn(CODES.fifo);
    LINES.fifo = {
      hit: ln("if (findPage(frame, n, ref[t]) >= 0) continue;"),
      empty: [ln("faults++;"), ln("frame[next] = ref[t];"), ln("next = (next + 1) % n;")],
      victim: [ln("faults++;"), ln("frame[next] = ref[t];")],
      load: [ln("frame[next] = ref[t];"), ln("next = (next + 1) % n;")],
    };
    ln = lnIn(CODES.opt);
    LINES.opt = {
      hit: ln("if (findPage(frame, used, ref[t]) >= 0) continue;"),
      empty: [ln("if (used < n) used++;"), ln("frame[v] = ref[t];")],
      victim: [ln("int nu = nextUse(ref, len, t, frame[i]);"), ln("if (nu > far ||"), ln("if (ref[k] == page) return k;")],
      load: [ln("frame[v] = ref[t];"), ln("loaded[v] = t;")],
    };
    ln = lnIn(CODES.lru);
    LINES.lru = {
      hit: [ln("int i = findPage(frame, used, ref[t]);"), ln("last[i] = t;")],
      empty: [ln("if (used < n) i = used++;"), ln("frame[i] = ref[t];"), ln("last[i] = t;")],
      victim: ln("if (last[k] < last[i]) i = k;"),
      load: [ln("frame[i] = ref[t];"), ln("last[i] = t;")],
    };
    ln = lnIn(CODES.clock);
    const ld = ln("frame[hand] = ref[t];");
    LINES.clock = {
      hit: ln("if (i >= 0) { refBit[i] = 1; continue; }"),
      empty: [ld, ld + 1, ld + 2],
      victim: [ln("while (frame[hand] != EMPTY && refBit[hand] == 1)"), ln("refBit[hand] = 0;")],
      load: [ld, ld + 1, ld + 2],
    };
  })();

  /* ---------------- 模擬：每個時間點的事件 ---------------- */
  // 平手規則和 .c 一致：OPT 都不再用到時換最早載入的
  function simulate(alg, refs, n) {
    const slots = Array(n).fill(null), load = Array(n).fill(-1), last = Array(n).fill(-1), R = Array(n).fill(0);
    let hand = 0, faults = 0;
    const ev = [];
    const nextUse = (t, p) => { for (let k = t + 1; k < refs.length; k++) if (refs[k] === p) return k; return -1; };
    refs.forEach((p, t) => {
      const before = { slots: slots.slice(), load: load.slice(), last: last.slice(), R: R.slice(), hand };
      let j = slots.indexOf(p);
      if (j >= 0) {
        last[j] = t;
        if (alg === "clock") R[j] = 1;
        ev.push({ t, p, hit: true, j, before, after: { slots: slots.slice(), load: load.slice(), last: last.slice(), R: R.slice(), hand }, faults });
        return;
      }
      faults++;
      let victim = null;
      const info = {};
      j = slots.indexOf(null);
      if (j < 0) {
        if (alg === "fifo") j = load.indexOf(Math.min(...load));
        else if (alg === "lru") j = last.indexOf(Math.min(...last));
        else if (alg === "opt") {
          info.next = slots.map((q) => nextUse(t, q));
          const key = (i) => (info.next[i] < 0 ? Infinity : info.next[i]);
          j = 0;
          for (let i = 1; i < n; i++) if (key(i) > key(j) || (key(i) === key(j) && load[i] < load[j])) j = i;
        } else {
          info.start = hand;
          info.cleared = [];
          while (R[hand] === 1) { R[hand] = 0; info.cleared.push(hand); hand = (hand + 1) % n; }
          j = hand;
          info.R = R.slice();
        }
        victim = slots[j];
      }
      slots[j] = p; load[j] = t; last[j] = t;
      if (alg === "clock") { R[j] = 1; hand = (j + 1) % n; }
      ev.push({ t, p, hit: false, j, victim, info, before, after: { slots: slots.slice(), load: load.slice(), last: last.slice(), R: R.slice(), hand }, faults });
    });
    return { ev, faults };
  }

  const errFrame = (msg) => ({ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null });
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
  const pct = (a, b) => (100 * a / b).toFixed(1) + "%";
  const list = (arr) => arr.join("、");

  /* =================================================================
     動畫：page-replacement-sim
     ================================================================= */
  register("page-replacement-sim", function (root) {
    const X0 = 78, CW = 36, CS = 30;          // 第一欄中心、欄距、格子大小
    const colX = (k) => X0 + k * CW;
    const player = new Player(root, {
      title: "Page Replacement 分頁替換模擬",
      width: 720, height: 360, code: CODES.fifo, wide: true,
      legend: [["compare", "目前參考"], ["visited", "判斷依據"], ["removed", "換出"], ["new", "載入"], ["found", "hit"]],
    });

    let alg = "fifo";

    /* ---------- 單一 frame 數：歷史表格 ＋ 右側「目前 frame」面板 ---------- */
    // 參考串列短時，「目前 frame」面板放在表格右側；長時放到表格下方（每列 3 個），避免整張圖太寬、字被縮小
    function layout(n, len) {
      const FY0 = 104, RS = 38;
      const fy = (i) => FY0 + i * RS;
      const resY = FY0 + n * RS + 2, vicY = resY + 32;
      const tableW = X0 + len * CW + 10;
      if (len <= 13) {
        const PX = X0 + len * CW + 14;
        return { fy, resY, vicY, statY: vicY + 34, side: true, title: { x: PX + 4, y: 60 },
          pp: (i) => ({ x: PX + 22, y: fy(i) }), pi: (i) => ({ x: PX + 116, y: fy(i), w: 126 }),
          W: Math.max(640, PX + 262), H: vicY + 56 };
      }
      const top = vicY + 34, rows = Math.ceil(n / 3);
      const cx = (i) => 74 + (i % 3) * 250, cy = (i) => top + 36 + Math.floor(i / 3) * 40;
      const statY = top + 36 + rows * 40 + 8;
      return { fy, resY, vicY, statY, side: false, title: { x: 12, y: top },
        pp: (i) => ({ x: cx(i), y: cy(i) }), pi: (i) => ({ x: cx(i) + 76, y: cy(i), w: 100 }),
        W: Math.max(640, tableW, 74 + 2 * 250 + 220), H: statY + 22 };
    }

    // st：{ refs, n, ev, cur, phase: "init"|"victim"|"after"|"done", basis:[k], extraCap }
    function frameSingle(st, caption, line) {
      const { refs, n, ev, cur, phase } = st;
      const L = layout(n, refs.length);
      const nodes = [], labels = [], pointers = [];
      labels.push({ id: "lt", x: X0 - 26, y: 24, text: "t", anchor: "end" });
      labels.push({ id: "lr", x: X0 - 26, y: 60, text: "參考", anchor: "end" });
      for (let i = 0; i < n; i++) labels.push({ id: "lf" + i, x: X0 - 26, y: L.fy(i), text: "f" + i, anchor: "end" });
      labels.push({ id: "lres", x: X0 - 26, y: L.resY, text: "結果", anchor: "end" });
      labels.push({ id: "lvic", x: X0 - 26, y: L.vicY, text: "換出", anchor: "end" });
      const basis = new Set(st.basis || []);
      refs.forEach((p, k) => {
        labels.push({ id: "t" + k, x: colX(k), y: 24, text: String(k + 1) });
        const state = k === cur ? "compare" : basis.has(k) ? "visited" : k < cur ? "default" : "muted";
        nodes.push({ id: "r" + k, label: String(p), shape: "box", x: colX(k), y: 60, w: CS, h: CS, state });
      });
      // 歷史欄位
      const upto = phase === "done" ? refs.length - 1 : cur;
      for (let k = 0; k <= upto; k++) {
        const e = ev[k];
        const isCur = k === cur && phase !== "done";
        const showBefore = isCur && phase === "victim";
        const slots = showBefore ? e.before.slots : e.after.slots;
        for (let i = 0; i < n; i++) {
          if (slots[i] === null) continue;
          let state = "default";
          if (isCur) {
            if (showBefore && i === e.j) state = "removed";
            else if (!showBefore && i === e.j) state = e.hit ? "found" : "new";
          }
          nodes.push({ id: `c${k}_${i}`, label: String(slots[i]), shape: "box", x: colX(k), y: L.fy(i), w: CS, h: CS, state });
        }
        if (!showBefore) {
          nodes.push({ id: "x" + k, label: e.hit ? "H" : "F", shape: "box", x: colX(k), y: L.resY, w: CS, h: 26, state: e.hit ? "found" : "active" });
          if (e.victim !== null && e.victim !== undefined) labels.push({ id: "v" + k, x: colX(k), y: L.vicY, text: String(e.victim), cls: "warn" });
        }
      }
      // 右側面板
      if (phase !== "init" && phase !== "done") {
        const e = ev[cur];
        const snap = phase === "victim" ? e.before : e.after;
        const head = { fifo: "載入時間", opt: "下次用到", lru: "上次使用", clock: "reference bit" }[alg];
        labels.push({ id: "ph", x: L.title.x, y: L.title.y, text: "目前 frame ／ " + head, cls: "title", anchor: "start" });
        for (let i = 0; i < n; i++) {
          const pp = L.pp(i), pi = L.pi(i), pg = snap.slots[i];
          let state = pg === null ? "ghost" : "default";
          if (i === e.j) state = phase === "victim" ? "removed" : e.hit ? "found" : "new";
          if (!L.side) labels.push({ id: "pf" + i, x: pp.x - 24, y: pp.y, text: "f" + i, anchor: "end" });
          nodes.push({ id: "pp" + i, label: pg === null ? "空" : String(pg), shape: "box", x: pp.x, y: pp.y, w: 36, h: CS, state });
          let txt = "—";
          if (pg !== null) {
            if (alg === "fifo") txt = "t = " + (snap.load[i] + 1);
            else if (alg === "lru") txt = "t = " + (snap.last[i] + 1);
            else if (alg === "opt") {
              let nu = -1;
              for (let k = cur + 1; k < refs.length; k++) if (refs[k] === pg) { nu = k; break; }
              txt = nu < 0 ? "不再用到" : "t = " + (nu + 1);
            } else {
              if (phase === "victim" && e.info.cleared) {
                const r = e.info.R[i];
                txt = e.info.cleared.includes(i) ? "R 1 → 0" : "R = " + r;
              } else txt = "R = " + snap.R[i];
            }
          }
          nodes.push({ id: "pi" + i, label: txt, shape: "box", x: pi.x, y: pi.y, w: pi.w, h: CS, state: pg === null ? "ghost" : state === "removed" ? "removed" : "default" });
        }
        if (alg === "clock") {
          const hd = phase === "victim" ? e.j : snap.hand;
          pointers.push({ id: "hand", label: "hand", target: "pi" + hd, dir: "right", state: "active" });
        }
      }
      if (phase === "done") {
        const f = ev[ev.length - 1].faults;
        labels.push({ id: "stat", x: 12, y: L.statY, anchor: "start", cls: "strong",
          text: `${NAME[alg]} · ${n} 個 frame：fault ${f} 次 / 參考 ${refs.length} 次，fault rate = ${pct(f, refs.length)}` });
      } else if (phase !== "init") {
        const f = ev[cur].faults;
        labels.push({ id: "stat", x: 12, y: L.statY, anchor: "start", cls: "strong",
          text: `${NAME[alg]} · 到第 ${cur + 1} 次為止：fault ${f} 次` });
      }
      return { nodes, edges: [], pointers, labels, caption, line };
    }

    function reason(e, refs) {
      const b = e.before, t1 = e.t + 1;
      if (alg === "fifo") {
        const parts = b.slots.map((q, i) => `${q}（t=${b.load[i] + 1}）`);
        return `frame 全滿，要換出一頁。<b>FIFO</b> 看載入時間：${list(parts)}，頁 <b>${e.victim}</b> 最早載入 → 換出 ${e.victim}。`;
      }
      if (alg === "lru") {
        const parts = b.slots.map((q, i) => `${q}（t=${b.last[i] + 1}）`);
        return `frame 全滿。<b>LRU</b> 往前看上次使用時間：${list(parts)}，頁 <b>${e.victim}</b> 最久沒用 → 換出 ${e.victim}。`;
      }
      if (alg === "opt") {
        const nx = e.info.next;
        const parts = b.slots.map((q, i) => (nx[i] < 0 ? `${q} 之後不再用到` : `${q} 在 t=${nx[i] + 1}`));
        const never = nx.filter((v) => v < 0).length;
        const why = never > 1 ? `有 ${never} 頁之後都不再用到，平手時換最早載入的 → 換出 <b>${e.victim}</b>。` : `頁 <b>${e.victim}</b> ${nx[e.j] < 0 ? "之後不再用到" : "最晚才會再用到"} → 換出 ${e.victim}。`;
        return `frame 全滿。<b>OPT</b> 往後看下一次使用：${list(parts)}；${why}`;
      }
      // clock
      const n = b.slots.length;
      const steps = e.info.cleared.map((i) => `f${i}（頁 ${b.slots[i]}）R=1 → 清 0 跳過`);
      const full = e.info.cleared.length >= n ? "；全部的 R 都是 1，繞了一整圈，退化成 FIFO" : "";
      return `frame 全滿。hand 從 f${e.info.start} 開始掃：${steps.length ? steps.join("；") + "；" : ""}f${e.j}（頁 ${e.victim}）R=0 → 換出 ${e.victim}${full}。`;
    }

    function runSingle(refs, n) {
      const { ev } = simulate(alg, refs, n);
      const Ls = LINES[alg];
      const r = new Recorder();
      const st = { refs, n, ev, cur: -1, phase: "init" };
      const push = (o, cap, line) => r.push(frameSingle(Object.assign({}, st, o), cap, line));
      push({}, `<b>${NAME[alg]}</b>，${n} 個 frame、一開始全空，參考串列共 ${refs.length} 次。上方是時間 t，每一欄是那個時間點的 frame 內容。`, null);
      let compulsory = 0;
      ev.forEach((e, k) => {
        const tt = `t=${k + 1}，參考頁 ${e.p}：`;
        if (e.hit) {
          const extra = { fifo: "FIFO 只看載入時間，hit 不改變順序。", lru: `把上次使用時間更新成 t=${k + 1}。`, opt: "不用換頁。", clock: `硬體把 f${e.j} 的 R 設成 1；hand 不動。` }[alg];
          push({ cur: k, phase: "after" }, `${tt}已經在 f${e.j} → <b>hit</b>。${extra}`, Ls.hit);
          return;
        }
        if (e.victim === null) {
          compulsory++;
          const extra = alg === "clock" ? `R 設 1，hand 移到 f${e.after.hand}。` : "";
          push({ cur: k, phase: "after" }, `${tt}不在記憶體 → <b>page fault</b>。還有空的 frame，直接載入 f${e.j}。${extra}`, Ls.empty);
          return;
        }
        let basis = [];
        if (alg === "fifo") basis = e.before.load.slice();
        else if (alg === "lru") basis = e.before.last.slice();
        else if (alg === "opt") basis = e.info.next.filter((v) => v >= 0);
        push({ cur: k, phase: "victim", basis }, `${tt}不在記憶體 → <b>page fault</b>。${reason(e, refs)}`, Ls.victim);
        const extra = alg === "clock" ? `新頁的 R 設 1，hand 移到 f${e.after.hand}。` : "";
        push({ cur: k, phase: "after" }, `${tt}把頁 ${e.p} 載入 f${e.j}（取代 ${e.victim}）。${extra}`, Ls.load);
      });
      const f = ev.length ? ev[ev.length - 1].faults : 0;
      push({ cur: refs.length, phase: "done" },
        `結束：${refs.length} 次參考共 <b>${f}</b> 次 page fault，fault rate = ${f} / ${refs.length} = <b>${pct(f, refs.length)}</b>。其中 ${compulsory} 次是一開始填滿 frame 的 fault（任何演算法都躲不掉），其餘 ${f - compulsory} 次才是演算法好壞的差別。`, null);
      return r.frames;
    }

    /* ---------- Belady 對照：n 與 n+1 個 frame 同時跑 ---------- */
    function blockLayout(n, top) {
      const RS = 34;
      return { title: top + 12, ref: top + 46, fy: (i) => top + 84 + i * RS, res: top + 84 + n * RS, vic: top + 84 + n * RS + 28, bottom: top + 84 + n * RS + 46 };
    }

    function frameCompare(st, caption, line) {
      const { refs, n, A, B, cur, done } = st;
      const nodes = [], labels = [];
      const bl = [blockLayout(n, 0), null];
      bl[1] = blockLayout(n + 1, bl[0].bottom + 8);
      [[A, n, bl[0], "a"], [B, n + 1, bl[1], "b"]].forEach(([res, m, L, pre]) => {
        const f = done ? res.faults : cur >= 0 ? res.ev[cur].faults : 0;
        labels.push({ id: pre + "tt", x: 12, y: L.title, anchor: "start", cls: "title", text: `${NAME[alg]} · ${m} 個 frame · fault ${f} 次` });
        labels.push({ id: pre + "lr", x: X0 - 26, y: L.ref, text: "參考", anchor: "end" });
        for (let i = 0; i < m; i++) labels.push({ id: pre + "lf" + i, x: X0 - 26, y: L.fy(i), text: "f" + i, anchor: "end" });
        labels.push({ id: pre + "lres", x: X0 - 26, y: L.res, text: "結果", anchor: "end" });
        labels.push({ id: pre + "lvic", x: X0 - 26, y: L.vic, text: "換出", anchor: "end" });
        refs.forEach((p, k) => {
          const state = k === cur && !done ? "compare" : k <= cur || done ? "default" : "muted";
          nodes.push({ id: pre + "r" + k, label: String(p), shape: "box", x: colX(k), y: L.ref, w: CS, h: 28, state });
        });
        const upto = done ? refs.length - 1 : cur;
        for (let k = 0; k <= upto; k++) {
          const e = res.ev[k], isCur = k === cur && !done;
          for (let i = 0; i < m; i++) {
            const v = e.after.slots[i];
            if (v === null) continue;
            const state = isCur && i === e.j ? (e.hit ? "found" : "new") : "default";
            nodes.push({ id: `${pre}c${k}_${i}`, label: String(v), shape: "box", x: colX(k), y: L.fy(i), w: CS, h: 28, state });
          }
          nodes.push({ id: pre + "x" + k, label: e.hit ? "H" : "F", shape: "box", x: colX(k), y: L.res, w: CS, h: 24, state: e.hit ? "found" : "active" });
          if (e.victim !== null && e.victim !== undefined) labels.push({ id: pre + "v" + k, x: colX(k), y: L.vic, text: String(e.victim), cls: "warn" });
        }
      });
      return { nodes, edges: [], labels, caption, line };
    }

    function runCompare(refs, n) {
      const A = simulate(alg, refs, n), B = simulate(alg, refs, n + 1);
      const Ls = LINES[alg];
      const r = new Recorder();
      const st = { refs, n, A, B, cur: -1, done: false };
      const push = (o, cap, line) => r.push(frameCompare(Object.assign({}, st, o), cap, line));
      push({}, `<b>Belady 對照</b>：同一串參考，${NAME[alg]} 分別用 ${n} 個和 ${n + 1} 個 frame 一起跑。每一步檢查「${n} 個 frame 的頁集合 ⊆ ${n + 1} 個 frame 的頁集合」是否成立（stack algorithm 的性質）。`, null);
      let broken = 0;
      refs.forEach((p, k) => {
        const a = A.ev[k], b = B.ev[k];
        const sa = a.after.slots.filter((v) => v !== null), sb = b.after.slots.filter((v) => v !== null);
        const missing = sa.filter((v) => !sb.includes(v));
        const desc = (e, m) => (e.hit ? `${m} 個 frame hit` : `${m} 個 frame fault${e.victim !== null ? `（換出 ${e.victim}）` : ""}`);
        let inc;
        if (missing.length) { broken++; inc = `包含關係<b>不成立</b>：{${sa.join(", ")}} 裡的 ${missing.join("、")} 不在 {${sb.join(", ")}} 裡。`; }
        else inc = `{${sa.join(", ")}} ⊆ {${sb.join(", ")}}，包含關係成立。`;
        const warn = a.hit && !b.hit ? " 注意：frame 少的反而 hit！" : "";
        push({ cur: k }, `t=${k + 1}，參考頁 ${p}：${desc(a, n)}，${desc(b, n + 1)}。${warn}${inc}`, a.hit && b.hit ? Ls.hit : Ls.load);
      });
      const fa = A.faults, fb = B.faults;
      let verdict;
      if (fb > fa) verdict = `${iconHTML("alert")} frame 多了，fault 反而從 ${fa} 次增加到 ${fb} 次：這就是 <b>Belady's anomaly</b>。`;
      else if (fb === fa) verdict = `fault 次數一樣（${fa} 次），多一個 frame 沒有幫助。`;
      else verdict = `fault 從 ${fa} 次降到 ${fb} 次，多一個 frame 有幫助。`;
      const note = alg === "fifo" || alg === "clock"
        ? `${NAME[alg]} 不是 stack algorithm，包含關係在 ${broken} 個時間點被破壞${broken ? "，所以可能出現 anomaly" : "（這串剛好沒破壞）"}。`
        : `${NAME[alg]} 是 stack algorithm，包含關係永遠成立，不會有 Belady's anomaly。`;
      push({ cur: refs.length, done: true }, `${verdict}${note}`, null);
      return r.frames;
    }

    /* ---------- 輸入與按鈕 ---------- */
    const lab = (t) => { const s = document.createElement("span"); s.textContent = t; player.toolbar.appendChild(s); };
    lab("參考串列");
    const inRef = ui.input(player, { value: "2 4 1 2 3 2 4 5 2 5 3 2", width: 230, placeholder: "例如 1 2 3 4 1 2" });
    lab("frame 數");
    const inN = ui.input(player, { value: "3", width: 44 });
    const algBtns = {};
    ["fifo", "opt", "lru", "clock"].forEach((a) => {
      algBtns[a] = ui.button(player, NAME[a], () => { alg = a; paint(); go(false); }, a === alg ? "primary" : "ghost");
    });
    const paint = () => Object.keys(algBtns).forEach((a) => { algBtns[a].className = "vop " + (a === alg ? "primary" : "ghost"); });
    ui.button(player, "Belady 對照", () => go(true), "ghost");
    ui.button(player, "例：本頁例子", () => { inRef.value = "2 4 1 2 3 2 4 5 2 5 3 2"; inN.value = "3"; go(false); }, "ghost");
    ui.button(player, "例：Belady 串列", () => { inRef.value = "1 2 3 4 1 2 5 1 2 3 4 5"; inN.value = "3"; alg = "fifo"; paint(); go(true); }, "ghost");

    function parse() {
      const raw = inRef.value.trim();
      const toks = raw.split(/[\s,，、]+/).filter((s) => s !== "");
      if (!toks.length) return { err: "請輸入參考串列，用空白或逗號分隔，例如 1 2 3 4 1 2。" };
      const bad = toks.find((s) => !/^\d{1,2}$/.test(s));
      if (bad !== undefined) return { err: `「${esc(bad)}」不是 0～99 的頁號。參考串列只能放非負整數，用空白或逗號分隔。` };
      if (toks.length > 20) return { err: `參考串列有 ${toks.length} 個，最多 20 個，否則畫面放不下。` };
      return { refs: toks.map(Number) };
    }

    function go(compare) {
      player.setCode(CODES[alg]);
      const p = parse();
      if (p.err) { flash(inRef); player.load([errFrame(p.err)]); return; }
      const n = ui.int(inN, { min: 1, max: 6 });
      if (n === null) { player.load([errFrame("frame 數要是 1～6 的整數。")]); return; }
      if (compare) {
        if (n > 5) { flash(inN); player.load([errFrame("Belady 對照會比較 n 和 n+1 個 frame，n 最多 5。")]); return; }
        const top = blockLayout(n, 0), bot = blockLayout(n + 1, top.bottom + 8);
        player.resize(Math.max(640, X0 + p.refs.length * CW + 10), bot.bottom + 4);
        player.load(runCompare(p.refs, n));
      } else {
        const L = layout(n, p.refs.length);
        player.resize(L.W, L.H);
        player.load(runSingle(p.refs, n));
      }
    }

    // 初始示範
    const L0 = layout(3, 12);
    player.resize(L0.W, L0.H);
    const demo = runSingle([2, 4, 1, 2, 3, 2, 4, 5, 2, 5, 3, 2], 3);
    demo[0].caption = iconHTML("play") + " 按播放看 FIFO 的示範；切換上方的演算法按鈕比較，或按「Belady 對照」同時跑 n 與 n+1 個 frame。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  // 圖：OPT 往後看（本頁例子 t=5 參考頁 3）
  figure("page-replacement-opt-lookahead", () => {
    const refs = [2, 4, 1, 2, 3, 2, 4, 5, 2, 5, 3, 2];
    const cx = (k) => 74 + k * 42;
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "lr", x: 44, y: 44, text: "參考", anchor: "end" });
    refs.forEach((p, k) => {
      labels.push({ id: "t" + k, x: cx(k), y: 16, text: "t=" + (k + 1) });
      const state = k === 4 ? "compare" : k === 5 || k === 6 ? "visited" : k < 4 ? "muted" : "default";
      nodes.push({ id: "r" + k, label: String(p), shape: "box", x: cx(k), y: 44, w: 32, h: 30, state });
    });
    const rows = [[2, 5, 110], [4, 6, 158], [1, -1, 206]];
    rows.forEach(([p, nu, y], i) => {
      labels.push({ id: "l" + p, x: 44, y, text: "f" + i, anchor: "end" });
      nodes.push({ id: "f" + p, label: String(p), shape: "box", x: cx(0), y, w: 32, h: 30, state: nu < 0 ? "removed" : "default" });
      if (nu >= 0) {
        nodes.push({ id: "n" + p, label: "下次", shape: "box", x: cx(nu), y, w: 40, h: 30, state: "visited" });
        edges.push({ from: "f" + p, to: "n" + p, directed: true, state: "visited" });
        labels.push({ id: "d" + p, x: cx(nu) + 30, y, text: `t=${nu + 1}，再過 ${nu - 4} 步`, anchor: "start" });
      } else {
        nodes.push({ id: "n" + p, label: "不再用到", shape: "box", x: 560, y, w: 84, h: 30, state: "removed" });
        edges.push({ from: "f" + p, to: "n" + p, directed: true, state: "removed", dashed: true });
      }
    });
    labels.push({ id: "cap", x: cx(0) - 16, y: 244, text: "t=5 參考頁 3、frame 滿了：換出最晚才會再用到的頁 1", cls: "warn", anchor: "start" });
    return { width: 640, height: 262, nodes, edges, labels };
  });

  // 圖：LRU stack 的兩種更新
  figure("page-replacement-lru-stack", () => {
    const nodes = [], labels = [];
    const col = (id, x, pages, states) => pages.forEach((p, i) => nodes.push({ id: id + i, label: String(p), shape: "box", x, y: 92 + i * 40, w: 56, h: 34, state: states[i] || "default" }));
    labels.push({ id: "ta", x: 185, y: 18, text: "(a) t=7 參考頁 4：miss", cls: "strong" });
    labels.push({ id: "tb", x: 475, y: 18, text: "(b) t=9 參考頁 2：hit", cls: "strong" });
    [["a1", 130, "之前"], ["a2", 240, "之後"], ["b1", 420, "之前"], ["b2", 530, "之後"]].forEach(([id, x, t]) => labels.push({ id: "h" + id, x, y: 56, text: t }));
    col("a1", 130, [2, 3, 1], ["default", "default", "removed"]);
    col("a2", 240, [4, 2, 3], ["new"]);
    col("b1", 420, [5, 4, 2], ["default", "default", "compare"]);
    col("b2", 530, [2, 5, 4], ["found"]);
    labels.push({ id: "ar1", x: 185, y: 132, text: "→", cls: "strong" });
    labels.push({ id: "ar2", x: 475, y: 132, text: "→", cls: "strong" });
    labels.push({ id: "top", x: 52, y: 92, text: "頂（最近）", anchor: "middle" });
    labels.push({ id: "bot", x: 52, y: 172, text: "底（最久）", anchor: "middle" });
    labels.push({ id: "na", x: 185, y: 214, text: "底部的 1 被丟掉，4 放頂端" });
    labels.push({ id: "nb", x: 475, y: 214, text: "2 從底部抽出移到頂端" });
    return { width: 640, height: 232, nodes, labels };
  });

  // 圖：clock 演算法換頁前後
  figure("page-replacement-clock", () => {
    const nodes = [], edges = [], labels = [];
    const ring = (pre, cx, pages, Rs, states, hand) => {
      pages.forEach((p, i) => {
        const a = (-90 + 72 * i) * Math.PI / 180;
        nodes.push({ id: pre + i, label: String(p), shape: "circle", r: 22, x: cx + 78 * Math.cos(a), y: 158 + 78 * Math.sin(a), state: states[i] || "default" });
        labels.push({ id: pre + "R" + i, x: cx + 120 * Math.cos(a), y: 158 + 116 * Math.sin(a), text: "R=" + Rs[i], cls: Rs[i] ? "strong" : "" });
      });
      nodes.push({ id: pre + "h", label: "hand", shape: "box", x: cx, y: 158, w: 58, h: 26, state: "active" });
      edges.push({ from: pre + "h", to: pre + hand, directed: true, state: "active" });
    };
    labels.push({ id: "ta", x: 160, y: 14, text: "(a) 頁 8 要進來，hand 指著 7", cls: "strong" });
    labels.push({ id: "tb", x: 480, y: 14, text: "(b) 換掉 9 之後", cls: "strong" });
    ring("a", 160, [7, 3, 9, 4, 6], [1, 1, 0, 1, 0], ["compare", "compare", "removed"], 0);
    ring("b", 480, [7, 3, 8, 4, 6], [0, 0, 1, 1, 0], ["visited", "visited", "new"], 3);
    return { width: 640, height: 290, nodes, edges, labels };
  });

  // 圖：Belady's anomaly 長條圖
  figure("page-replacement-belady", () => {
    const fifo = [12, 12, 9, 10, 5, 5], lru = [12, 12, 10, 8, 5, 5];
    const nodes = [], labels = [], base = 232, sc = 11;
    labels.push({ id: "ti", x: 320, y: 16, text: "參考串列 1,2,3,4,1,2,5,1,2,3,4,5 的 page fault 次數", cls: "strong" });
    nodes.push({ id: "lg1", label: "", shape: "box", x: 220, y: 44, w: 18, h: 14, state: "compare" });
    labels.push({ id: "lg1t", x: 234, y: 44, text: "FIFO", anchor: "start" });
    nodes.push({ id: "lg2", label: "", shape: "box", x: 330, y: 44, w: 18, h: 14, state: "visited" });
    labels.push({ id: "lg2t", x: 344, y: 44, text: "LRU", anchor: "start" });
    for (let n = 1; n <= 6; n++) {
      const x = 90 + (n - 1) * 92;
      [[fifo[n - 1], -17, "f", n === 4 ? "removed" : "compare"], [lru[n - 1], 17, "l", "visited"]].forEach(([v, dx, pre, state]) => {
        const h = v * sc;
        nodes.push({ id: pre + n, label: "", shape: "box", x: x + dx, y: base - h / 2, w: 28, h, state });
        labels.push({ id: pre + "v" + n, x: x + dx, y: base - h - 11, text: String(v), cls: n === 4 && pre === "f" ? "warn" : "" });
      });
      labels.push({ id: "x" + n, x, y: base + 16, text: n + " 個 frame" });
    }
    labels.push({ id: "an", x: 600, y: 96, text: "FIFO：3 → 4 個 frame，9 → 10 次", cls: "warn", anchor: "end" });
    return { width: 640, height: 262, nodes, labels };
  });

  // 圖：stack algorithm 的包含關係（第 7 次參考後）
  figure("page-replacement-inclusion", () => {
    const nodes = [], labels = [];
    const row = (pre, y, a, b, sa, sb) => {
      a.forEach((p, i) => nodes.push({ id: pre + "a" + i, label: String(p), shape: "box", x: 130 + i * 46, y, w: 38, h: 34, state: sa[i] || "default" }));
      b.forEach((p, i) => nodes.push({ id: pre + "b" + i, label: String(p), shape: "box", x: 370 + i * 46, y, w: 38, h: 34, state: sb[i] || "default" }));
    };
    labels.push({ id: "h1", x: 176, y: 22, text: "3 個 frame", cls: "title" });
    labels.push({ id: "h2", x: 439, y: 22, text: "4 個 frame", cls: "title" });
    labels.push({ id: "fl", x: 20, y: 62, text: "FIFO", cls: "strong", anchor: "start" });
    row("f", 62, [1, 2, 5], [2, 3, 4, 5], ["removed"], []);
    labels.push({ id: "fn", x: 20, y: 102, text: "頁 1 只在左邊 → 包含關係不成立；下一次參考 1：左邊 hit、右邊 fault", cls: "warn", anchor: "start" });
    labels.push({ id: "ll", x: 20, y: 152, text: "LRU", cls: "strong", anchor: "start" });
    row("l", 152, [1, 2, 5], [1, 2, 4, 5], ["found", "found", "found"], ["found", "found", "default", "found"]);
    labels.push({ id: "lnn", x: 20, y: 192, text: "左邊三頁都在右邊：最近用過的 3 頁一定也在最近用過的 4 頁裡", cls: "ok", anchor: "start" });
    return { width: 640, height: 214, nodes, labels };
  });
})();
