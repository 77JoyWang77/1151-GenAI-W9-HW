/* =====================================================================
   Monitors（監視器）主題的視覺化
   - monitor-sim : bounded buffer monitor 的排程模擬。自己決定 producer／consumer 的組合、
                   buffer 容量與執行順序，逐步看 entry queue、monitor 內執行中的人、
                   notEmpty／notFull 的等待佇列、（Hoare）next 佇列；
                   可切換 Hoare／Mesa＋if／Mesa＋while，看 signal 之後誰先跑、if 為什麼會出錯
   - 靜態圖：monitor-structure、monitor-cv-vs-sem、monitor-signal-timeline、monitor-dp-ring
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/monitors.c 原封不動取出
  const CODES = {
    "hoare": [
      "void hoare_insert(int item) {",
      "  mon_enter(&hm);                            /* 進入 monitor */",
      "  if (hcount == N)                           /* Hoare：醒來時條件一定成立，if 就夠 */",
      "    x_wait(&hm, &h_notFull);",
      "  hbuf[hin] = item;",
      "  hin = (hin + 1) % N;",
      "  hcount++;",
      "  x_signal(&hm, &h_notEmpty);                /* 有人在等就立刻把 monitor 交給它 */",
      "  mon_leave(&hm);                            /* 離開 monitor */",
      "}",
      "",
      "int hoare_remove(void) {",
      "  mon_enter(&hm);                            /* 進入 monitor */",
      "  if (hcount == 0)                           /* Hoare：醒來時條件一定成立，if 就夠 */",
      "    x_wait(&hm, &h_notEmpty);",
      "  int item = hbuf[hout];",
      "  hout = (hout + 1) % N;",
      "  hcount--;",
      "  x_signal(&hm, &h_notFull);                 /* 有人在等就立刻把 monitor 交給它 */",
      "  mon_leave(&hm);                            /* 離開 monitor */",
      "  return item;",
      "}"
    ],
    "mesaIf": [
      "void insert_if(int item) {",
      "  pthread_mutex_lock(&mon);                  /* 進入 monitor */",
      "  if (count == N)                            /* 錯：醒來時 buffer 可能又滿了 */",
      "    pthread_cond_wait(&notFull, &mon);",
      "  buffer[in] = item;",
      "  in = (in + 1) % N;",
      "  count++;",
      "  pthread_cond_signal(&notEmpty);            /* 叫醒一個在等的 consumer */",
      "  pthread_mutex_unlock(&mon);                /* 離開 monitor */",
      "}",
      "",
      "int remove_item_if(void) {",
      "  pthread_mutex_lock(&mon);                  /* 進入 monitor */",
      "  if (count == 0)                            /* 錯：醒來時 buffer 可能又空了 */",
      "    pthread_cond_wait(&notEmpty, &mon);",
      "  int item = buffer[out];",
      "  out = (out + 1) % N;",
      "  count--;",
      "  pthread_cond_signal(&notFull);             /* 叫醒一個在等的 producer */",
      "  pthread_mutex_unlock(&mon);                /* 離開 monitor */",
      "  return item;",
      "}"
    ],
    "mesaWhile": [
      "void insert(int item) {",
      "  pthread_mutex_lock(&mon);                  /* 進入 monitor */",
      "  while (count == N)                         /* 滿了就等；醒來要重新檢查 */",
      "    pthread_cond_wait(&notFull, &mon);       /* 睡著時放開 mon，醒來時重新拿回 */",
      "  buffer[in] = item;",
      "  in = (in + 1) % N;",
      "  count++;",
      "  pthread_cond_signal(&notEmpty);            /* 叫醒一個在等的 consumer */",
      "  pthread_mutex_unlock(&mon);                /* 離開 monitor */",
      "}",
      "",
      "int remove_item(void) {",
      "  pthread_mutex_lock(&mon);                  /* 進入 monitor */",
      "  while (count == 0)                         /* 空了就等；醒來要重新檢查 */",
      "    pthread_cond_wait(&notEmpty, &mon);",
      "  int item = buffer[out];",
      "  out = (out + 1) % N;",
      "  count--;",
      "  pthread_cond_signal(&notFull);             /* 叫醒一個在等的 producer */",
      "  pthread_mutex_unlock(&mon);                /* 離開 monitor */",
      "  return item;",
      "}"
    ]
  };
  /* CODES-END */

  // 行號用內容找：先找到函式開頭，再往下找第一個含 s 的行
  const lnIn = (code, head, s) => {
    const h = code.findIndex((l) => l.includes(head));
    return code.findIndex((l, k) => k >= h && l.includes(s)) + 1;
  };
  const LINES = {};
  (function () {
    const spec = {
      hoare: { ins: "void hoare_insert(", rem: "int hoare_remove(", enter: "mon_enter(&hm);", exit: "mon_leave(&hm);",
        insCheck: "if (hcount == N)", remCheck: "if (hcount == 0)", insWait: "x_wait(&hm, &h_notFull);", remWait: "x_wait(&hm, &h_notEmpty);",
        insAct: ["hbuf[hin] = item;", "hin = (hin + 1) % N;", "hcount++;"], remAct: ["int item = hbuf[hout];", "hout = (hout + 1) % N;", "hcount--;"],
        insSig: "x_signal(&hm, &h_notEmpty);", remSig: "x_signal(&hm, &h_notFull);" },
      mesaIf: { ins: "void insert_if(", rem: "int remove_item_if(", enter: "pthread_mutex_lock(&mon);", exit: "pthread_mutex_unlock(&mon);",
        insCheck: "if (count == N)", remCheck: "if (count == 0)", insWait: "pthread_cond_wait(&notFull, &mon);", remWait: "pthread_cond_wait(&notEmpty, &mon);",
        insAct: ["buffer[in] = item;", "in = (in + 1) % N;", "count++;"], remAct: ["int item = buffer[out];", "out = (out + 1) % N;", "count--;"],
        insSig: "pthread_cond_signal(&notEmpty);", remSig: "pthread_cond_signal(&notFull);" },
      mesaWhile: { ins: "void insert(", rem: "int remove_item(", enter: "pthread_mutex_lock(&mon);", exit: "pthread_mutex_unlock(&mon);",
        insCheck: "while (count == N)", remCheck: "while (count == 0)", insWait: "pthread_cond_wait(&notFull, &mon);", remWait: "pthread_cond_wait(&notEmpty, &mon);",
        insAct: ["buffer[in] = item;", "in = (in + 1) % N;", "count++;"], remAct: ["int item = buffer[out];", "out = (out + 1) % N;", "count--;"],
        insSig: "pthread_cond_signal(&notEmpty);", remSig: "pthread_cond_signal(&notFull);" },
    };
    for (const mode in spec) {
      const c = CODES[mode], p = spec[mode], L = {};
      for (const [role, head, pre] of [["P", p.ins, "ins"], ["C", p.rem, "rem"]]) {
        const f = (s) => lnIn(c, head, s);
        L[role] = {
          enter: [f(p.enter)], check: [f(p[pre + "Check"])], wait: [f(p[pre + "Check"]), f(p[pre + "Wait"])],
          act: p[pre + "Act"].map(f), err: [f(p[pre + "Act"][0])], signal: [f(p[pre + "Sig"])], exit: [f(p.exit)],
        };
      }
      LINES[mode] = L;
    }
  })();

  const MODES = { hoare: "Hoare（signal-and-wait）", mesaIf: "Mesa＋if（錯誤）", mesaWhile: "Mesa＋while" };
  const PRESETS = {
    barge: { name: "Mesa 用 if：被插隊", mode: "mesaIf", procs: "C P C", n: "1", c0: "0", order: "C1 C1 P1 C2 P1 P1 P1 P1 C2 C2 C2 C2 C1" },
    recheck: { name: "Mesa 用 while：重新檢查", mode: "mesaWhile", procs: "C P C P", n: "1", c0: "0", order: "C1 C1 P1 C2 P1 P1 P1 P1 C2 C2 C2 C2 C1 P2 P2 P2 P2 P2 C1 C1 C1 C1" },
    hoare: { name: "Hoare：signal 後立刻交棒", mode: "hoare", procs: "C P C P", n: "1", c0: "0", order: "C1 C1 P1 C2 P1 P1 P1 C1 C1 C1 P1 C2 P2 P2 P2 P2 C2 C2 C2 P2" },
    full: { name: "buffer 滿：producer 等 notFull", mode: "mesaWhile", procs: "P P C", n: "1", c0: "0", order: "P1 P1 P1 P1 P1 P2 P2 C1 C1 C1 C1 C1 P2 P2 P2 P2" },
    lost: { name: "signal 沒人等：沒有效果", mode: "mesaWhile", procs: "P C", n: "2", c0: "0", order: "P1 P1 P1 P1 P1 C1 C1 C1 C1 C1" },
    stuck: { name: "沒人 signal：永遠等下去", mode: "hoare", procs: "C C P", n: "1", c0: "0", order: "C1 C1 C2 C2 P1 P1 P1 P1 P1 C1 C1 C1" },
  };
  const MAXT = 4, MAXSTEP = 24, W = 680, H = 410;

  // monitor 的外框：labels 畫在 nodes 下面，用大方框會蓋住框內文字，所以改用四個看不見的角點連成虛線框
  function frameBox(nodes, edges, id, x1, y1, x2, y2) {
    const c = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
    c.forEach(([x, y], k) => nodes.push({ id: `${id}${k}`, label: "", x, y, r: 0.01, state: "muted" }));
    for (let k = 0; k < 4; k++) edges.push({ from: `${id}${k}`, to: `${id}${(k + 1) % 4}`, dashed: true, state: "muted" });
  }

  /* ---------------- 解析輸入 ---------------- */
  function parseProcs(raw) {
    const toks = raw.trim().toUpperCase().split(/[\s,，、]+/).filter(Boolean);
    if (!toks.length) return { err: "process 不能空白：用 P（producer，呼叫 insert）和 C（consumer，呼叫 remove）表示，例如 <code>C P C</code>。" };
    if (toks.length > MAXT) return { err: `最多 ${MAXT} 個 process，目前有 ${toks.length} 個，畫面放不下。` };
    const bad = toks.find((t) => t !== "P" && t !== "C");
    if (bad) return { err: `看不懂「${esc(bad)}」：每個 process 只能寫 P（producer）或 C（consumer）。` };
    const cnt = { P: 0, C: 0 };
    return { th: toks.map((r) => ({ role: r, name: r + ++cnt[r] })) };
  }
  function parseNum(raw, lo, hi, what) {
    const t = raw.trim();
    if (!/^\d+$/.test(t)) return { err: `${what}要填整數（${lo}～${hi}），目前是「${esc(t) || "空白"}」。` };
    const v = Number(t);
    if (v < lo || v > hi) return { err: `${what}要在 ${lo}～${hi} 之間，目前是 ${v}。` };
    return { v };
  }
  function parseOrder(raw, th) {
    const toks = raw.trim().toUpperCase().split(/[\s,，、]+/).filter(Boolean);
    if (toks.length > MAXSTEP) return { err: `執行順序有 ${toks.length} 步，最多 ${MAXSTEP} 步，否則畫面放不下。` };
    const names = th.map((t) => t.name);
    const out = [];
    for (const t of toks) {
      const k = names.indexOf(t);
      if (k < 0) return { err: `執行順序裡的「${esc(t)}」不是任何 process；目前的 process 是 ${names.join("、")}。` };
      out.push(k);
    }
    return { order: out };
  }

  /* ---------------- 模型 ---------------- */
  // where：out（還沒呼叫）、owner（在 monitor 內執行）、entry、notEmpty、notFull、next、done、err
  // pc：check（檢查條件）、act（放入／取出）、signal、exit
  function init(M) {
    const buf = [];
    for (let k = 0; k < M.c0; k++) buf.push("x" + (k + 1));
    return { th: M.th.map(() => ({ where: "out", pc: "check", woke: false })), owner: -1, entry: [], q: { notEmpty: [], notFull: [] }, next: [], buf, err: null };
  }
  const cloneS = (s) => ({ th: s.th.map((t) => Object.assign({}, t)), owner: s.owner, entry: s.entry.slice(), q: { notEmpty: s.q.notEmpty.slice(), notFull: s.q.notFull.slice() }, next: s.next.slice(), buf: s.buf.slice(), err: s.err });

  // monitor 空出來時交給誰：Hoare 先看 next，再看 entry queue（都 FIFO）
  function handoff(M, s) {
    s.owner = -1;
    let w = -1, from = "";
    if (M.mode === "hoare" && s.next.length) { w = s.next.shift(); from = "next"; }
    else if (s.entry.length) { w = s.entry.shift(); from = "entry"; }
    if (w >= 0) { s.owner = w; s.th[w].where = "owner"; }
    return { w, from };
  }

  function stepOf(M, s0, i) {
    const s = cloneS(s0), t = s.th[i], me = M.th[i], C = me.role === "C";
    if (s.err) return { s, kind: "halt" };
    if (t.where === "done") return { s, kind: "skipDone" };
    if (["entry", "notEmpty", "notFull", "next"].includes(t.where)) return { s, kind: "skipBlocked", where: t.where };
    if (t.where === "out") {
      if (s.owner < 0) { s.owner = i; t.where = "owner"; t.pc = "check"; return { s, kind: "enterOk" }; }
      s.entry.push(i); t.where = "entry"; t.pc = "check";
      return { s, kind: "enterBlock", pos: s.entry.length, owner: s.owner };
    }
    // 在 monitor 內
    if (t.pc === "check") {
      const recheck = t.woke;
      t.woke = false;
      const full = C ? s.buf.length === 0 : s.buf.length === M.n;
      if (full) {
        const cv = C ? "notEmpty" : "notFull";
        s.q[cv].push(i); t.where = cv; t.pc = M.mode === "mesaWhile" ? "check" : "act";
        const h = handoff(M, s);
        return { s, kind: "wait", cv, recheck, h };
      }
      t.pc = "act";
      return { s, kind: "checkOk", recheck };
    }
    if (t.pc === "act") {
      const woke = t.woke;
      t.woke = false;
      if (C && s.buf.length === 0) { s.err = { who: i, what: "underflow" }; t.where = "err"; return { s, kind: "err", woke }; }
      if (!C && s.buf.length === M.n) { s.err = { who: i, what: "overflow" }; t.where = "err"; return { s, kind: "err", woke }; }
      const from = s.buf.length;
      let item;
      if (C) item = s.buf.shift();
      else { item = me.name; s.buf.push(item); }
      t.pc = "signal";
      return { s, kind: "act", from, item, woke };
    }
    if (t.pc === "signal") {
      const cv = C ? "notFull" : "notEmpty";
      t.pc = "exit";
      if (!s.q[cv].length) return { s, kind: "signalNone", cv };
      const w = s.q[cv].shift(), tw = s.th[w];
      tw.woke = true;
      if (M.mode === "hoare") {
        s.next.push(i); t.where = "next";
        s.owner = w; tw.where = "owner";
        return { s, kind: "signalHoare", cv, w };
      }
      const ahead = s.entry.slice();
      s.entry.push(w); tw.where = "entry";
      return { s, kind: "signalMesa", cv, w, ahead };
    }
    // exit
    t.where = "done";
    const h = handoff(M, s);
    return { s, kind: "exit", h };
  }

  function status(M, s) {
    if (s.err) return "err";
    if (s.th.every((t) => t.where === "done")) return "done";
    if (s.owner < 0 && !s.th.some((t) => t.where === "out")) return "stuck";
    return "running";
  }

  /* ---------------- 畫面 ---------------- */
  const PCTXT = { check: "下一步：檢查條件", act: "", signal: "下一步：signal", exit: "下一步：離開" };
  const STATE = { out: "default", owner: "compare", entry: "default", notEmpty: "active", notFull: "active", next: "visited", done: "found", err: "removed" };

  function frame(M, s, sched, cur, caption, line, opt = {}) {
    const nodes = [], labels = [], edges = [];
    sched.forEach((p, k) => nodes.push({ id: "c" + k, label: M.th[p].name, x: 24 + k * 26, y: 22, r: 12, state: k === cur ? "compare" : k < cur ? "visited" : "muted" }));
    if (!sched.length) labels.push({ id: "c-none", x: 20, y: 22, text: "執行順序：（還沒有，用上方的按鈕一步一步加）", anchor: "start" });
    frameBox(nodes, edges, "mk", 18, 96, 662, 318);
    const th = (i, x, y) => nodes.push({ id: "t" + i, label: M.th[i].name, x, y, r: 17, state: i === opt.hl && s.th[i].where !== "err" ? "new" : STATE[s.th[i].where] });

    labels.push({ id: "eh", x: 20, y: 66, text: "entry queue", anchor: "start", cls: "strong" });
    if (!s.entry.length) labels.push({ id: "ee", x: 150, y: 66, text: "（空）", anchor: "start" });
    s.entry.forEach((i, j) => th(i, 160 + j * 42, 66));

    labels.push({ id: "mh", x: 34, y: 114, text: "monitor 內（一次一個）", anchor: "start", cls: "title" });
    if (s.err) {
      th(s.err.who, 80, 152);
      labels.push({ id: "ownt", x: 80, y: 186, text: s.err.what === "underflow" ? "從空 buffer 取" : "放進滿 buffer", cls: "warn" });
    } else if (s.owner >= 0) {
      th(s.owner, 80, 152);
      const t = s.th[s.owner], C = M.th[s.owner].role === "C";
      const nx = t.pc === "act" ? (C ? "下一步：取出" : "下一步：放入") : PCTXT[t.pc];
      labels.push({ id: "ownt", x: 80, y: 186, text: nx });
    } else labels.push({ id: "ownt", x: 80, y: 152, text: "（沒有人）" });

    labels.push({ id: "bh", x: 190, y: 114, text: `共享變數 count = ${s.buf.length}（N = ${M.n}）`, anchor: "start", cls: "title" });
    for (let k = 0; k < M.n; k++) {
      const it = s.buf[k];
      nodes.push({ id: "b" + k, label: it || "", x: 222 + k * 62, y: 152, shape: "box", w: 54, h: 34, state: it ? (opt.slot === k ? "new" : "default") : "ghost" });
    }
    if (M.mode === "hoare") {
      labels.push({ id: "nh", x: 430, y: 114, text: "next（signal 後讓位）", anchor: "start", cls: "title" });
      if (!s.next.length) labels.push({ id: "ne", x: 430, y: 152, text: "（空）", anchor: "start" });
      s.next.forEach((i, j) => th(i, 450 + j * 42, 152));
    }

    [["notEmpty", 228, "condition notEmpty（consumer 等 buffer 不空）"], ["notFull", 284, "condition notFull（producer 等 buffer 不滿）"]].forEach(([cv, y, txt]) => {
      labels.push({ id: "qh" + cv, x: 34, y, text: txt, anchor: "start" });
      if (!s.q[cv].length) labels.push({ id: "qe" + cv, x: 410, y, text: "（空）", anchor: "start" });
      s.q[cv].forEach((i, j) => th(i, 424 + j * 42, y));
    });

    const outs = [], dones = [];
    s.th.forEach((t, i) => { if (t.where === "out") outs.push(i); if (t.where === "done") dones.push(i); });
    labels.push({ id: "oh", x: 20, y: 346, text: "還沒呼叫：", anchor: "start" });
    if (!outs.length) labels.push({ id: "oe", x: 96, y: 346, text: "（沒有）", anchor: "start" });
    outs.forEach((i, j) => th(i, 112 + j * 42, 346));
    labels.push({ id: "dh", x: 360, y: 346, text: "已離開：", anchor: "start" });
    if (!dones.length) labels.push({ id: "de", x: 422, y: 346, text: "（沒有）", anchor: "start" });
    dones.forEach((i, j) => th(i, 438 + j * 42, 346));

    const st = status(M, s);
    let sl = "", cls = "";
    if (st === "done") { sl = "全部完成，buffer 一直保持 0 ≤ count ≤ N"; cls = "ok"; }
    else if (st === "err") { sl = `出錯：${M.th[s.err.who].name} ${s.err.what === "underflow" ? "從空的 buffer 取資料" : "把資料放進已滿的 buffer"}`; cls = "warn"; }
    else if (st === "stuck") { sl = "沒有人在 monitor 裡、也沒有人會再來 signal：等待的人永遠醒不來"; cls = "warn"; }
    labels.push({ id: "status", x: W / 2, y: 388, text: sl, cls });
    return { nodes, edges, labels, caption, line };
  }

  /* ---------------- 每一步的說明 ---------------- */
  function why(M, s0, s1, i, r) {
    const nm = (k) => M.th[k].name, me = nm(i), C = M.th[i].role === "C";
    const fn = C ? "remove" : "insert";
    const cond = C ? "count == 0" : "count == N";
    const hand = (h) => h.w < 0 ? "monitor 現在沒有人。" : h.from === "next"
      ? `next 佇列優先：monitor 交還給剛才 signal 後讓位的 ${nm(h.w)}。`
      : `monitor 交給 entry queue 最前面的 ${nm(h.w)}${s1.th[h.w].pc === "act" && M.mode === "mesaIf" && s1.th[h.w].woke ? "（它是被 signal 叫醒的，用 if 寫，接下來會直接放入／取出、不再檢查）" : ""}。`;
    switch (r.kind) {
      case "halt": return "前面已經出錯，模擬到此為止。";
      case "skipDone": return `${me} 已經離開 monitor，這一步略過。`;
      case "skipBlocked": return {
        entry: `${me} 在 entry queue 等 monitor 空出來，現在不能執行；這一步略過（monitor 一次只讓一個人在裡面）。`,
        notEmpty: `${me} 睡在 notEmpty 上，要等有人 signal(notEmpty) 才會醒；這一步略過。`,
        notFull: `${me} 睡在 notFull 上，要等有人 signal(notFull) 才會醒；這一步略過。`,
        next: `${me} 在 next 佇列：它 signal 之後把 monitor 讓給了被叫醒的人，要等對方離開或 wait 才能回來；這一步略過。`,
      }[r.where];
      case "enterOk": return `${me} 呼叫 ${fn}()：monitor 裡沒有人，直接進去。`;
      case "enterBlock": return `${me} 呼叫 ${fn}()：monitor 裡已經有 ${nm(r.owner)} 在執行，一次只能一個人，${me} 在 entry queue 排第 ${r.pos} 位。`;
      case "wait": return `${r.recheck ? `${me} 醒來後用 while <b>重新檢查</b>：` : `${me} 檢查 `}${cond} 成立（count = ${s0.buf.length}），在 ${r.cv} 上 wait：排進 ${r.cv} 的佇列睡著，<b>同時放開 monitor</b>，別人才進得來。${hand(r.h)}`;
      case "checkOk": return `${r.recheck ? `${me} 醒來後用 while 重新檢查：` : `${me} 檢查 `}${cond} 不成立（count = ${s0.buf.length}），不用等，可以${C ? "取出" : "放入"}。`;
      case "err": return `${iconHTML("alert")} ${me} ${r.woke ? "醒來後用 if，不再檢查就直接" : "直接"}${C ? "取出" : "放入"}，可是 count = ${s0.buf.length}：${C ? "buffer 已經被別人拿空了，取到不存在的資料（buffer underflow）" : "buffer 已經被別人放滿了，會蓋掉還沒被拿走的資料（overflow）"}。signal 只代表「當時」條件成立，Mesa 語意下從被叫醒到真正執行之間，別人可能先進來改掉 count。`;
      case "act": return C ? `${me} 取出${/^x/.test(r.item) ? `一開始就有的資料 ${r.item}` : ` ${r.item} 放的資料`}，count ${r.from} → ${r.from - 1}${r.woke && M.mode === "hoare" ? "。Hoare 語意下 signal 的人立刻把 monitor 交給它，中間沒有人插隊，所以用 if 也保證 buffer 不空" : ""}。`
        : `${me} 放入一筆資料，count ${r.from} → ${r.from + 1}${r.woke && M.mode === "hoare" ? "。Hoare 語意下中間沒有人插隊，用 if 也保證 buffer 不滿" : ""}。`;
      case "signalNone": return `${me} signal(${r.cv})：${r.cv} 上沒有人在等，這次 signal <b>什麼都沒做，也不會被記住</b>（semaphore 的 signal 會把值加 1，condition variable 沒有值）。`;
      case "signalHoare": return `${me} signal(${r.cv})：Hoare 語意（signal-and-wait），monitor <b>立刻</b>交給被叫醒的 ${nm(r.w)}，${me} 自己到 next 佇列等。${nm(r.w)} 醒來時 count = ${s1.buf.length}，條件一定還成立。`;
      case "signalMesa": return `${me} signal(${r.cv})：Mesa 語意（signal-and-continue），${nm(r.w)} 只是從 ${r.cv} 移到 entry queue，要等 ${me} 離開才能重新取得 monitor；${me} 繼續執行。${r.ahead.length ? `${nm(r.w)} 前面還排著 ${r.ahead.map(nm).join("、")}，它們會先進去，可能改掉 count。` : ""}`;
      case "exit": return `${me} 離開 monitor。${hand(r.h)}`;
    }
    return "";
  }
  function lineOf(M, i, r) {
    const L = LINES[M.mode][M.th[i].role];
    return { enterOk: L.enter, enterBlock: L.enter, wait: L.wait, checkOk: L.check, err: L.err, act: L.act, signalNone: L.signal, signalHoare: L.signal, signalMesa: L.signal, exit: L.exit }[r.kind] || null;
  }

  function simulate(M, sched) {
    let s = init(M);
    const steps = [];
    sched.forEach((p) => { const r = stepOf(M, s, p); steps.push({ p, r, before: s }); s = r.s; });
    return { s, steps };
  }
  // 「跑完」：monitor 裡有人就讓它走，沒有人就讓下一個還沒呼叫的人進來
  function finishOrder(M, sched) {
    let { s } = simulate(M, sched);
    const o = sched.slice();
    while (o.length < MAXSTEP && !s.err) {
      let p = s.owner;
      if (p < 0) p = s.th.findIndex((t) => t.where === "out");
      if (p < 0) break;
      o.push(p);
      s = stepOf(M, s, p).s;
    }
    return { o, s };
  }

  register("monitor-sim", function (root) {
    let preset = "barge";
    const player = new Player(root, {
      title: "Bounded Buffer Monitor 排程模擬",
      width: W, height: H, wide: true,
      code: CODES.mesaIf,
      legend: [["compare", "在 monitor 內執行"], ["default", "entry queue／還沒呼叫"], ["active", "在 condition 上 wait"], ["visited", "next 佇列（Hoare）"], ["new", "這一步動到的"], ["found", "已離開"], ["removed", "出錯"]],
    });

    function run(M, sched, head) {
      player.setCode(CODES[M.mode]);
      player.resize(W, H);
      const r = new Recorder();
      const { s, steps } = simulate(M, sched);
      const intro = head || `${MODES[M.mode]}，buffer 容量 N = ${M.n}、一開始 count = ${M.c0}；process：${M.th.map((t) => `${t.name}（${t.role === "P" ? "insert" : "remove"}）`).join("、")}。`;
      r.push(frame(M, init(M), sched, -1, intro + (sched.length ? ` 接下來依序由 ${sched.map((p) => M.th[p].name).join(" ")} 走一步。` : " 用上方的按鈕一步一步加。"), null));
      steps.forEach(({ p, r: res, before }, k) => {
        const skip = /^skip|halt/.test(res.kind);
        const slot = res.kind === "act" && M.th[p].role === "P" ? res.s.buf.length - 1 : -1;
        r.push(frame(M, res.s, sched, k, `第 ${k + 1} 步：${why(M, before, res.s, p, res)}`, skip ? null : lineOf(M, p, res), { hl: skip ? -1 : p, slot }));
      });
      const st = status(M, s);
      let end;
      if (st === "done") end = `全部完成：每個 producer 都放了、每個 consumer 都拿了，最後 count = ${s.buf.length}。${M.mode === "mesaIf" ? "這個順序剛好沒人插隊，所以 if 版沒有出事；換「Mesa 用 if：被插隊」看它怎麼出錯。" : ""}`;
      else if (st === "err") end = `${iconHTML("alert")} <b>出錯</b>：${M.th[s.err.who].name} 被叫醒後沒有重新檢查條件。把語意換成「Mesa＋while」或「Hoare」，用同一個順序再跑一次比較。`;
      else if (st === "stuck") end = `${iconHTML("alert")} 停住了：${s.th.map((t, i) => (t.where === "notEmpty" || t.where === "notFull") ? `${M.th[i].name} 在 ${t.where}` : "").filter(Boolean).join("、")} 上等待，可是沒有人會再進 monitor 去 signal 它。monitor 保證互斥，卻不保證不會永遠等下去。`;
      else end = "這個順序走完了，還有人沒做完。可以按上方的按鈕繼續，或按「跑完」讓 monitor 裡的人一直走到結束。";
      r.push(frame(M, s, sched, sched.length, end, null));
      return r.frames;
    }

    /* ---------- 控制列 ---------- */
    const mkSel = (label, opts, val) => {
      const el = document.createElement("select");
      el.className = "vinput";
      el.setAttribute("aria-label", label);
      opts.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; el.appendChild(o); });
      el.value = val;
      player.toolbar.appendChild(el);
      return el;
    };
    const selP = mkSel("情境", Object.keys(PRESETS).map((k) => [k, PRESETS[k].name]), preset);
    const selM = mkSel("signal 語意", Object.keys(MODES).map((k) => [k, MODES[k]]), PRESETS[preset].mode);
    const inT = ui.input(player, { value: PRESETS[preset].procs, width: 96, placeholder: "例 C P C" });
    inT.setAttribute("aria-label", "process（P 或 C）");
    const inN = ui.input(player, { value: PRESETS[preset].n, width: 52, placeholder: "N" });
    inN.setAttribute("aria-label", "buffer 容量 N（1～3）");
    const inC = ui.input(player, { value: PRESETS[preset].c0, width: 52, placeholder: "count" });
    inC.setAttribute("aria-label", "一開始的 count");
    const inO = ui.input(player, { value: PRESETS[preset].order, width: 230, placeholder: "順序，例 C1 P1 C1" });
    inO.setAttribute("aria-label", "執行順序");

    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const errFrame = (msg) => { player.resize(W, 200); return { nodes: [], labels: [{ id: "e", x: W / 2, y: 100, text: "輸入有誤", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null }; };
    const fail = (el, msg) => { flash(el); player.load([errFrame(msg)]); return null; };

    function model() {
      const a = parseProcs(inT.value);
      if (a.err) return fail(inT, a.err);
      const n = parseNum(inN.value, 1, 3, "buffer 容量 N ");
      if (n.err) return fail(inN, n.err);
      const c = parseNum(inC.value, 0, n.v, "一開始的 count ");
      if (c.err) return fail(inC, c.err + (/^\d+$/.test(inC.value.trim()) ? "（count 不能超過容量 N）" : ""));
      return { th: a.th, n: n.v, c0: c.v, mode: selM.value };
    }
    function order(M) {
      const o = parseOrder(inO.value, M.th);
      if (o.err) return fail(inO, o.err);
      return o.order;
    }
    const stepBtns = [];
    function syncBtns(M) {
      stepBtns.forEach((b, i) => {
        b.hidden = !M || i >= M.th.length;
        if (M && i < M.th.length) b.textContent = `${M.th[i].name} 走一步`;
      });
    }
    function go(start) {
      const M = model(); if (!M) return;
      syncBtns(M);
      const o = order(M); if (!o) return;
      const f = run(M, o);
      player.load(f, { autoplay: false, start: start === "end" ? f.length - 1 : 0 });
    }

    selP.addEventListener("change", () => {
      preset = selP.value;
      const p = PRESETS[preset];
      selM.value = p.mode; inT.value = p.procs; inN.value = p.n; inC.value = p.c0; inO.value = p.order;
      go();
    });
    selM.addEventListener("change", () => go());
    ui.button(player, "執行", () => go());
    for (let i = 0; i < MAXT; i++) {
      stepBtns.push(ui.button(player, `第 ${i + 1} 個走一步`, () => {
        const M = model(); if (!M) return;
        if (i >= M.th.length) return;
        const o = order(M); if (!o) return;
        if (o.length >= MAXSTEP) return fail(inO, `已經 ${MAXSTEP} 步了，畫面放不下；按「清空」重來。`);
        o.push(i); inO.value = o.map((p) => M.th[p].name).join(" "); go("end");
      }, "ghost"));
    }
    ui.button(player, "跑完", () => {
      const M = model(); if (!M) return;
      const o = order(M); if (!o) return;
      const { o: full, s } = finishOrder(M, o);
      inO.value = full.map((p) => M.th[p].name).join(" ");
      if (full.length >= MAXSTEP && status(M, s) === "running") { go(); player.show(player.frames.length - 1); player.caption.innerHTML += ` ${iconHTML("alert")} 已到 ${MAXSTEP} 步上限，還沒跑完；減少 process 數再試。`; return; }
      go("end");
    }, "ghost");
    ui.button(player, "清空", () => { inO.value = ""; go(); }, "ghost");

    // 初始示範：Mesa 用 if 被插隊
    const M0 = model();
    syncBtns(M0);
    const demo = run(M0, order(M0));
    demo[0].caption = iconHTML("play") + " 按播放：Mesa 語意下 C1 被 signal 叫醒後，C2 先進 monitor 把資料拿走，C1 用 if 不再檢查，直接從空 buffer 取資料。把語意換成 Mesa＋while 或 Hoare 再按播放比較；也可以改 process、N、順序後按「執行」。";
    player.load(demo, { autoplay: false });
  });

  /* ---------------- 靜態圖 ---------------- */
  // 圖 1：monitor 的結構
  figure("monitor-structure", () => {
    const nodes = [
      { id: "sd", label: "shared data：count、buffer[]", x: 400, y: 70, shape: "box", w: 340, h: 38, state: "compare" },
      { id: "op1", label: "insert()", x: 320, y: 140, shape: "box", w: 140, h: 36, state: "default" },
      { id: "op2", label: "remove()", x: 480, y: 140, shape: "box", w: 140, h: 36, state: "default" },
      { id: "ini", label: "initialization code", x: 400, y: 200, shape: "box", w: 260, h: 34, state: "default" },
      { id: "own", label: "P2", x: 260, y: 252, r: 17, state: "compare" },
      { id: "e1", label: "P3", x: 50, y: 160, r: 17 }, { id: "e2", label: "P4", x: 92, y: 160, r: 17 }, { id: "e3", label: "P5", x: 134, y: 160, r: 17 },
      { id: "x1", label: "P1", x: 680, y: 100, r: 17, state: "active" }, { id: "x2", label: "P6", x: 722, y: 100, r: 17, state: "active" },
      { id: "y1", label: "P7", x: 680, y: 220, r: 17, state: "active" },
    ];
    const edges = [{ from: "e3", to: "ein", directed: true }];
    nodes.push({ id: "ein", label: "", x: 190, y: 160, r: 0.01, state: "muted" });
    frameBox(nodes, edges, "mk", 190, 30, 610, 290);
    const labels = [
      { id: "et", x: 92, y: 128, text: "entry queue", cls: "strong" },
      { id: "ed", x: 92, y: 196, text: "等著進 monitor" },
      { id: "ow", x: 284, y: 252, text: "monitor 內同時只有 1 個 active", anchor: "start", cls: "ok" },
      { id: "xt", x: 640, y: 66, text: "condition x 的佇列", anchor: "start", cls: "strong" },
      { id: "yt", x: 640, y: 186, text: "condition y 的佇列", anchor: "start", cls: "strong" },
      { id: "xd", x: 640, y: 136, text: "呼叫 x.wait() 的人", anchor: "start" },
      { id: "yd", x: 640, y: 256, text: "呼叫 y.wait() 的人", anchor: "start" },
    ];
    return { width: 800, height: 310, nodes, edges, labels };
  });

  // 圖 2：signal 沒人等時，semaphore 和 condition variable 的差別
  figure("monitor-cv-vs-sem", () => {
    const nodes = [
      { id: "s1", label: "signal(S)", x: 110, y: 80, shape: "box", w: 130, h: 34, state: "compare" },
      { id: "sv", label: "S：0 → 1", x: 290, y: 80, shape: "box", w: 120, h: 34, state: "new" },
      { id: "s2", label: "wait(S)", x: 110, y: 150, shape: "box", w: 130, h: 34, state: "compare" },
      { id: "sr", label: "S：1 → 0，通過", x: 290, y: 150, shape: "box", w: 160, h: 34, state: "found" },
      { id: "c1", label: "x.signal()", x: 490, y: 80, shape: "box", w: 130, h: 34, state: "compare" },
      { id: "cv", label: "沒人等：沒效果", x: 670, y: 80, shape: "box", w: 160, h: 34, state: "muted" },
      { id: "c2", label: "x.wait()", x: 490, y: 150, shape: "box", w: 130, h: 34, state: "compare" },
      { id: "cr", label: "睡著，醒不來", x: 670, y: 150, shape: "box", w: 160, h: 34, state: "removed" },
    ];
    const edges = [
      { from: "s1", to: "sv", directed: true }, { from: "s2", to: "sr", directed: true },
      { from: "c1", to: "cv", directed: true }, { from: "c2", to: "cr", directed: true },
    ];
    const labels = [
      { id: "ht1", x: 200, y: 32, text: "semaphore：有值，signal 會被記住", cls: "strong" },
      { id: "ht2", x: 580, y: 32, text: "condition variable：沒有值", cls: "strong" },
      { id: "t1", x: 200, y: 200, text: "先 signal、後 wait：照樣通過" },
      { id: "t2", x: 580, y: 200, text: "先 signal、後 wait：lost wakeup", cls: "warn" },
      { id: "t3", x: 580, y: 226, text: "要把「發生過」記在共享變數裡" },
    ];
    return { width: 780, height: 250, nodes, edges, labels };
  });

  // 圖 3：Hoare 與 Mesa 的時間軸（P 在 monitor 內 signal(x)，Q 睡在 x 上）
  figure("monitor-signal-timeline", () => {
    const nodes = [], labels = [];
    const seg = (id, x1, x2, y, label, state) => nodes.push({ id, label, x: (x1 + x2) / 2, y, shape: "box", w: x2 - x1 - 6, h: 32, state });
    labels.push({ id: "hh", x: 20, y: 24, text: "Hoare（signal-and-wait）", anchor: "start", cls: "strong" });
    labels.push({ id: "hp", x: 20, y: 64, text: "P", anchor: "start", cls: "strong" });
    labels.push({ id: "hq", x: 20, y: 108, text: "Q", anchor: "start", cls: "strong" });
    seg("h1", 50, 230, 64, "P 執行到 signal", "compare");
    seg("h2", 230, 470, 64, "P 在 next 等", "ghost");
    seg("h3", 470, 650, 64, "P 繼續、離開", "compare");
    seg("h4", 50, 230, 108, "Q 睡在 x 上", "ghost");
    seg("h5", 230, 470, 108, "Q 立刻執行", "found");
    labels.push({ id: "hn", x: 560, y: 108, text: "條件一定成立：if 就夠", cls: "ok" });

    labels.push({ id: "mh", x: 20, y: 160, text: "Mesa（signal-and-continue）", anchor: "start", cls: "strong" });
    labels.push({ id: "mp", x: 20, y: 200, text: "P", anchor: "start", cls: "strong" });
    labels.push({ id: "mq", x: 20, y: 244, text: "Q", anchor: "start", cls: "strong" });
    seg("m1", 50, 230, 200, "P 執行到 signal", "compare");
    seg("m2", 230, 410, 200, "P 繼續、離開", "compare");
    seg("m4", 50, 230, 244, "Q 睡在 x 上", "ghost");
    seg("m5", 230, 470, 244, "Q 到 entry 排隊", "ghost");
    seg("m6", 470, 650, 244, "Q 重新檢查", "active");
    labels.push({ id: "mr", x: 350, y: 278, text: "這段時間別人可能先進 monitor 改掉條件：要用 while", cls: "warn" });
    return { width: 680, height: 300, nodes, labels };
  });

  // 圖 4：monitor 版哲學家：state[] 與 self[]
  figure("monitor-dp-ring", () => {
    const cx = 210, cy = 150, R = 100;
    const st = ["THINKING", "EATING", "HUNGRY", "EATING", "THINKING"];
    const col = { THINKING: "default", EATING: "found", HUNGRY: "active" };
    const nodes = [], labels = [];
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (i * 2 * Math.PI) / 5;           // 從正上方開始，編號逆時針遞增
      const x = cx + R * Math.cos(a), y = cy - R * Math.sin(a);  // 畫面的 y 向下，所以用減的
      nodes.push({ id: "p" + i, label: "P" + i, x: Math.round(x), y: Math.round(y), r: 22, state: col[st[i]] });
      labels.push({ id: "s" + i, x: Math.round(cx + (R + 72) * Math.cos(a)), y: Math.round(cy - (R + 36) * Math.sin(a)), text: st[i], cls: st[i] === "HUNGRY" ? "warn" : "" });
    }
    labels.push({ id: "t0", x: 440, y: 40, text: "P2 HUNGRY，self[2].wait()", anchor: "start", cls: "strong" });
    labels.push({ id: "t1", x: 440, y: 76, text: "左鄰 (2 + 4) % 5 = 1：EATING", anchor: "start" });
    labels.push({ id: "t2", x: 440, y: 104, text: "右鄰 (2 + 1) % 5 = 3：EATING", anchor: "start" });
    labels.push({ id: "t3", x: 440, y: 140, text: "test(2) 不成立，P2 繼續睡", anchor: "start" });
    labels.push({ id: "t4", x: 440, y: 184, text: "P1、P3 輪流吃，每次 test(2)", anchor: "start", cls: "warn" });
    labels.push({ id: "t5", x: 440, y: 210, text: "總有一個鄰居在吃：P2 飢餓", anchor: "start", cls: "warn" });
    labels.push({ id: "t6", x: 440, y: 254, text: "沒有死結，但不保證公平", anchor: "start", cls: "ok" });
    return { width: 720, height: 300, nodes, labels };
  });
})();
