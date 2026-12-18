/* =====================================================================
   Mutex Locks and Semaphores（互斥鎖與號誌）主題的視覺化
   - sem-trace : 2～3 個 process 的程式（wait / signal / 輸出），自己指定執行順序，
                 逐步看號誌值、waiting queue、誰被 block、誰被叫醒；
                 可切換 block 版／busy waiting 版，偵測死結，
                 「找死結」窮舉所有交錯找最短的卡死順序，「所有可能輸出」列出全部結果
   - 靜態圖：sem-values、sem-precedence、sem-deadlock-cycle
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/semaphores.c 原封不動取出
  const CODES = {
    "block": [
      "void wait(semaphore *S) {",
      "  S->value--;",
      "  if (S->value < 0) {",
      "    S->list[S->tail] = current;  /* 把自己排進這個號誌的 queue */",
      "    S->tail = (S->tail + 1) % NPROC;",
      "    block();",
      "  }",
      "}",
      "",
      "void signal(semaphore *S) {",
      "  S->value++;",
      "  if (S->value <= 0) {           /* 加完還 ≤ 0：有人在等 */",
      "    int p = S->list[S->head];    /* 叫醒排最久的那個 */",
      "    S->head = (S->head + 1) % NPROC;",
      "    wakeup(p);",
      "  }",
      "}"
    ],
    "busy": [
      "void wait_busy(int *S) {",
      "  while (*S <= 0)",
      "    ;                            /* 沒有資源就一直轉 */",
      "  (*S)--;",
      "}",
      "",
      "void signal_busy(int *S) {",
      "  (*S)++;",
      "}"
    ]
  };

  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const LB = lnOf(CODES.block), LS = lnOf(CODES.busy);
  const LINES = {
    block: {
      waitOk: [LB("S->value--;")],
      waitBlock: [LB("S->value--;"), LB("if (S->value < 0)"), LB("S->list[S->tail] = current;"), LB("S->tail = (S->tail + 1) % NPROC;"), LB("block();")],
      signal: [LB("S->value++;")],
      signalWake: [LB("S->value++;"), LB("if (S->value <= 0)"), LB("int p = S->list[S->head];"), LB("S->head = (S->head + 1) % NPROC;"), LB("wakeup(p);")],
    },
    busy: {
      waitOk: [LS("while (*S <= 0)"), LS("(*S)--;")],
      spin: [LS("while (*S <= 0)"), LS("while (*S <= 0)") + 1],
      signal: [LS("(*S)++;")],
    },
  };

  const PRESETS = {
    deadlock: { name: "交叉 wait（死結）", init: "S=1 Q=1", prog: "wait(S) wait(Q) A signal(S) signal(Q) | wait(Q) wait(S) B signal(Q) signal(S)", order: "0 1 0 1" },
    mutex: { name: "互斥（mutex = 1）", init: "mutex=1", prog: "wait(mutex) A B signal(mutex) | wait(mutex) C D signal(mutex)", order: "0 1 0 1 0 1 0 1 1 1" },
    order: { name: "排序（S1 → S2）", init: "synch=0", prog: "S1 signal(synch) | wait(synch) S2", order: "1 0 0 1" },
    graph: { name: "precedence graph", init: "a=0 b=0 c=0", prog: "S1 signal(a) signal(b) | wait(a) S2 signal(c) | wait(b) S3 wait(c) S4", order: "2 1 0 0 0 2 2 1 1 2" },
    pool: { name: "資源池（初值 2）", init: "pool=2", prog: "wait(pool) a signal(pool) | wait(pool) b signal(pool) | wait(pool) c signal(pool)", order: "0 1 2 0 0 2 1 1 2 2" },
    lost: { name: "漏掉 signal", init: "m=1", prog: "wait(m) A | wait(m) B signal(m)", order: "0 0 1" },
    pc: { name: "consumer 順序顛倒", init: "mutex=1 empty=1 full=0", prog: "wait(empty) wait(mutex) put signal(mutex) signal(full) | wait(mutex) wait(full) get signal(mutex) signal(empty)", order: "1 1 0 0" },
  };

  const MAXP = 3, MAXI = 8, MAXS = 4, MAXSTEP = 28, MAXSTATES = 60000;

  /* ---------------- 解析輸入 ---------------- */
  function parseInit(raw) {
    const t = raw.trim();
    if (!t) return { err: "號誌初值不能空白，例如 <code>S=1 Q=0</code>。" };
    const sems = [], seen = new Set();
    for (const tok of t.split(/[\s,，、;；]+/).filter(Boolean)) {
      const m = /^([A-Za-z_][A-Za-z0-9_]{0,5})=(-?\d+)$/.exec(tok);
      if (!m) return { err: `看不懂「${esc(tok)}」：初值要寫成 名稱=數字，例如 <code>S=1</code>（名稱最多 6 個字元，等號兩邊不要空白）。` };
      const v = Number(m[2]);
      if (v < 0) return { err: `${esc(m[1])} 的初值是 ${v}：號誌的初值代表一開始有幾份資源，不能是負的。` };
      if (v > 9) return { err: `${esc(m[1])} 的初值 ${v} 太大，動畫限 0～9。` };
      if (seen.has(m[1])) return { err: `號誌 ${esc(m[1])} 重複宣告。` };
      seen.add(m[1]);
      sems.push({ name: m[1], init: v });
    }
    if (sems.length > MAXS) return { err: `最多 ${MAXS} 個號誌，否則畫面放不下。` };
    return { sems };
  }

  function parseProg(raw, sems) {
    const parts = raw.split(/[|｜/]/);
    if (!raw.trim()) return { err: "程式不能空白：每個 process 的敘述用空白隔開，process 之間用 | 隔開。" };
    if (parts.length > MAXP) return { err: `最多 ${MAXP} 個 process（用 | 分隔），目前有 ${parts.length} 個。` };
    const names = sems.map((s) => s.name);
    const procs = [];
    for (let i = 0; i < parts.length; i++) {
      const toks = parts[i].split(/[\s,，;；]+/).filter(Boolean);
      if (!toks.length) return { err: `P${i} 沒有任何敘述。` };
      if (toks.length > MAXI) return { err: `P${i} 有 ${toks.length} 條敘述，每個 process 最多 ${MAXI} 條。` };
      const prog = [];
      for (const tok of toks) {
        let m = /^(wait|P|signal|V)\(([A-Za-z_][A-Za-z0-9_]*)\)$/.exec(tok);
        if (m) {
          const k = names.indexOf(m[2]);
          if (k < 0) return { err: `P${i} 用到號誌 ${esc(m[2])}，但初值欄沒有宣告它。` };
          prog.push({ op: m[1] === "wait" || m[1] === "P" ? "wait" : "signal", sem: k });
        } else if (/^[A-Za-z0-9]{1,3}$/.test(tok)) {
          prog.push({ op: "print", ch: tok });
        } else {
          return { err: `P${i} 的「${esc(tok)}」看不懂：敘述只能是 wait(X)、signal(X)（也可寫 P(X)、V(X)），或 1～3 個英數字代表輸出。` };
        }
      }
      procs.push(prog);
    }
    return { procs };
  }

  function parseOrder(raw, n) {
    const t = raw.replace(/[\s,，、]+/g, "");
    if (t === "") return [];
    const bad = t.split("").find((c) => !/[0-9]/.test(c) || +c >= n);
    if (bad !== undefined) return { err: `執行順序裡的「${esc(bad)}」不對：只能寫 0～${n - 1}（第幾個 process 走一步）。` };
    if (t.length > MAXSTEP) return { err: `執行順序有 ${t.length} 步，最多 ${MAXSTEP} 步，否則畫面放不下。` };
    return t.split("").map(Number);
  }

  /* ---------------- 模型：和 semaphores.c 的 step() 相同 ---------------- */
  const init = (M) => ({ pc: M.procs.map(() => 0), st: M.procs.map(() => "ready"), val: M.sems.map((s) => s.init), q: M.sems.map(() => []), out: [] });
  const cloneS = (s) => ({ pc: s.pc.slice(), st: s.st.slice(), val: s.val.slice(), q: s.q.map((x) => x.slice()), out: s.out.slice() });
  const keyOf = (s) => JSON.stringify([s.pc, s.st, s.val, s.q, s.out]);

  /* process i 走一步；回傳 { t, kind, ... }，不改 s */
  function stepOf(M, s, i) {
    const t = cloneS(s), prog = M.procs[i];
    if (t.st[i] === "done") return { t, kind: "skipDone" };
    if (t.st[i] === "blocked") return { t, kind: "skipBlocked", sem: prog[t.pc[i] - 1].sem };
    const k = t.pc[i], ins = prog[k];
    let r;
    if (ins.op === "print") { t.out.push(ins.ch); t.pc[i]++; r = { kind: "print" }; }
    else if (M.mode === "busy") {
      const v = t.val[ins.sem];
      if (ins.op === "wait") {
        if (v <= 0) return { t, kind: "spin", sem: ins.sem, idx: k };
        t.val[ins.sem]--; t.pc[i]++; r = { kind: "waitOk", from: v };
      } else { t.val[ins.sem]++; t.pc[i]++; r = { kind: "signal", from: v }; }
    } else {
      const v = t.val[ins.sem];
      t.pc[i]++;
      if (ins.op === "wait") {
        t.val[ins.sem]--;
        if (t.val[ins.sem] < 0) { t.q[ins.sem].push(i); t.st[i] = "blocked"; r = { kind: "waitBlock", from: v }; }
        else r = { kind: "waitOk", from: v };
      } else {
        t.val[ins.sem]++;
        if (t.val[ins.sem] <= 0) {
          const p = t.q[ins.sem].shift();
          t.st[p] = t.pc[p] === M.procs[p].length ? "done" : "ready";
          r = { kind: "signalWake", from: v, woke: p };
        } else r = { kind: "signal", from: v };
      }
    }
    if (t.st[i] === "ready" && t.pc[i] === prog.length) t.st[i] = "done";
    return Object.assign(r, { t, sem: ins.sem, idx: k });
  }

  /* 卡住的 process：block 版 = 被 block 的；busy 版 = 停在 wait 而值 ≤ 0 的 */
  function waitingOn(M, s, i) {
    if (s.st[i] === "blocked") return M.procs[i][s.pc[i] - 1].sem;
    if (M.mode === "busy" && s.st[i] === "ready") {
      const ins = M.procs[i][s.pc[i]];
      if (ins.op === "wait" && s.val[ins.sem] <= 0) return ins.sem;
    }
    return -1;
  }
  /* "done" 全部完成；"stuck" 沒做完的人全部卡住；"run" 還有人能前進 */
  function statusOf(M, s) {
    if (s.st.every((x) => x === "done")) return "done";
    const live = s.st.map((x, i) => i).filter((i) => s.st[i] !== "done");
    return live.every((i) => waitingOn(M, s, i) >= 0) ? "stuck" : "run";
  }
  /* 卡住時是死結（互等）還是永久阻塞（能 signal 的人已經不在了） */
  function stuckInfo(M, s) {
    const B = s.st.map((x, i) => i).filter((i) => waitingOn(M, s, i) >= 0);
    const rest = (q) => M.procs[q].slice(s.st[q] === "blocked" ? s.pc[q] : s.pc[q] + 1);
    const canFree = (p) => B.some((q) => q !== p && rest(q).some((x) => x.op === "signal" && x.sem === waitingOn(M, s, p)));
    const dead = B.length >= 2 && B.every(canFree);
    const who = B.map((p) => `P${p} 等 ${M.sems[waitingOn(M, s, p)].name}`).join("、");
    return { B, dead, who };
  }

  /* 窮舉：BFS 所有交錯（略過 spin 與不能動的 process） */
  function explore(M) {
    const s0 = init(M), S = [s0], idx = new Map([[keyOf(s0), 0]]), par = [-1], mv = [-1];
    const outs = new Map();
    let stuck = -1, cut = false;
    for (let u = 0; u < S.length; u++) {
      const st = statusOf(M, S[u]);
      if (st === "done") { const o = S[u].out.join(" ") || "（沒有輸出）"; if (!outs.has(o)) outs.set(o, u); continue; }
      if (st === "stuck") { if (stuck < 0) stuck = u; continue; }
      for (let i = 0; i < M.procs.length; i++) {
        const r = stepOf(M, S[u], i);
        if (r.kind === "skipDone" || r.kind === "skipBlocked" || r.kind === "spin") continue;
        const k = keyOf(r.t);
        if (idx.has(k)) continue;
        if (S.length >= MAXSTATES) { cut = true; continue; }
        idx.set(k, S.length); S.push(r.t); par.push(u); mv.push(i);
      }
    }
    const path = (u) => { const p = []; for (let v = u; par[v] >= 0; v = par[v]) p.push(mv[v]); return p.reverse(); };
    return { n: S.length, cut, outs: [...outs.entries()].map(([o, u]) => ({ o, path: path(u) })), stuck: stuck >= 0 ? path(stuck) : null, stuckOut: stuck >= 0 ? S[stuck].out.join(" ") : "" };
  }

  /* ---------------- 動畫 ---------------- */
  register("sem-trace", function (root) {
    const W = 780, Y0 = 118, DY = 34;
    let mode = "block", preset = "deadlock";
    const player = new Player(root, {
      title: "Semaphore Trace 號誌追蹤",
      width: W, height: 460, wide: true,
      code: CODES.block,
      legend: [["compare", "下一條要執行"], ["new", "剛執行／剛改變"], ["active", "被 block 或 busy wait"], ["visited", "已執行"], ["found", "已完成"], ["removed", "死結"]],
    });

    const vstr = (v) => (v < 0 ? "−" + -v : String(v));
    const stmtText = (M, x) => (x.op === "print" ? `輸出 ${x.ch}` : `${x.op}(${M.sems[x.sem].name})`);

    function layout(M) {
      const n = M.procs.length, colW = W / n;
      const maxLen = Math.max(...M.procs.map((p) => p.length));
      const semTop = Y0 + maxLen * DY + 36;
      const rows = Math.ceil(M.sems.length / 3);
      const outY = semTop + 26 + rows * 64 + 6;
      return { n, colW, X: M.procs.map((_, i) => colW * (i + 0.5)), BW: Math.min(210, colW - 36), semTop, outY, H: outY + 58 };
    }

    function frame(M, s, sched, cur, caption, line, opt = {}) {
      const L = layout(M), nodes = [], labels = [];
      sched.forEach((p, k) => nodes.push({ id: "c" + k, label: String(p), x: 30 + k * 24, y: 22, r: 11, state: k === cur ? "compare" : k < cur ? "visited" : "muted" }));
      const stat = statusOf(M, s), info = stat === "stuck" ? stuckInfo(M, s) : null;
      M.procs.forEach((prog, i) => {
        const x = L.X[i], w = waitingOn(M, s, i), stuck = info && info.B.includes(i);
        labels.push({ id: "h" + i, x, y: 60, text: `P${i}`, cls: "title" });
        let st = s.st[i] === "done" ? "完成" : s.st[i] === "blocked" ? `blocked：在 ${M.sems[w].name} 的 queue` : w >= 0 ? `busy wait：${M.sems[w].name} ≤ 0` : "ready";
        labels.push({ id: "hs" + i, x, y: 84, text: st, cls: s.st[i] === "blocked" || w >= 0 ? "warn" : s.st[i] === "done" ? "ok" : "" });
        prog.forEach((ins, k) => {
          let state = "default";
          if (s.st[i] === "done") state = k < s.pc[i] ? "visited" : "default";
          else if (s.st[i] === "blocked") state = k < s.pc[i] - 1 ? "visited" : k === s.pc[i] - 1 ? (stuck && info.dead ? "removed" : "active") : "default";
          else state = k < s.pc[i] ? "visited" : k === s.pc[i] ? (w >= 0 ? (stuck && info.dead ? "removed" : "active") : "compare") : "default";
          if (opt.proc === i && opt.idx === k && state === "visited") state = "new";
          nodes.push({ id: `s${i}_${k}`, label: stmtText(M, ins), x, y: Y0 + k * DY, shape: "box", w: L.BW, h: 28, state });
        });
        if (s.st[i] === "done") nodes.push({ id: "d" + i, label: "完成", x, y: Y0 + prog.length * DY, shape: "box", w: 70, h: 24, state: "found" });
      });
      labels.push({ id: "semh", x: 20, y: L.semTop, text: M.mode === "block" ? "號誌（block 版：負值 = queue 裡在等的人數）" : "號誌（busy waiting 版：值不會小於 0）", anchor: "start", cls: "strong" });
      const per = Math.min(3, M.sems.length), cellW = W / per;
      M.sems.forEach((sm, k) => {
        const cx = cellW * (k % per) + 20, cy = L.semTop + 44 + Math.floor(k / per) * 64;
        nodes.push({ id: "v" + k, label: `${sm.name} = ${vstr(s.val[k])}`, x: cx + 62, y: cy, shape: "box", w: 124, h: 34, state: opt.sem === k ? "new" : "default" });
        if (M.mode === "block") {
          labels.push({ id: "qh" + k, x: cx + 136, y: cy - 26, text: "queue", anchor: "start" });
          if (!s.q[k].length) labels.push({ id: "qe" + k, x: cx + 136, y: cy, text: "（空）", anchor: "start" });
          s.q[k].forEach((p, j) => nodes.push({ id: "q" + p, label: "P" + p, x: cx + 152 + j * 34, y: cy, r: 14, state: stuck_(p) }));
        }
      });
      function stuck_(p) { return info && info.dead && info.B.includes(p) ? "removed" : "active"; }
      labels.push({ id: "out", x: 20, y: L.outY, text: `輸出：${s.out.length ? s.out.join(" ") : "（還沒有）"}`, anchor: "start", cls: "strong" });
      let sl = "", cls = "";
      if (stat === "done") { sl = "全部完成"; cls = "ok"; }
      else if (stat === "stuck") { sl = info.dead ? `死結：${info.who}，彼此等對方 signal` : `永久阻塞：${info.who}，但之後沒有人會 signal 它`; cls = "warn"; }
      labels.push({ id: "status", x: W / 2, y: L.outY + 30, text: sl, cls });
      return { nodes, labels, caption, line };
    }

    function why(M, s, i, r) {
      const nm = (k) => M.sems[k].name;
      switch (r.kind) {
        case "skipDone": return `P${i} 已經執行完，這一步略過。`;
        case "skipBlocked": return `指定 P${i}，但 P${i} 被 block 在 ${nm(r.sem)} 的 queue，不在 ready queue，排程器不會選它；這一步略過（要等別人 signal(${nm(r.sem)})）。`;
        case "print": return `P${i} 輸出 ${esc(M.procs[i][r.idx].ch)}。`;
        case "spin": return `P${i} wait(${nm(r.sem)})：${nm(r.sem)} = ${vstr(s.val[r.sem])} ≤ 0，原地 busy wait。它仍在 CPU 上（running），這一步什麼都沒改，只是燒掉 CPU 時間。`;
        case "waitOk": return `P${i} wait(${nm(r.sem)})：${nm(r.sem)} 從 ${vstr(r.from)} 減成 ${vstr(r.from - 1)}，${M.mode === "busy" ? "值 > 0 才減，" : "結果 ≥ 0，"}拿到一份資源，不用等，繼續往下。`;
        case "waitBlock": return `P${i} wait(${nm(r.sem)})：${nm(r.sem)} 從 ${vstr(r.from)} 減成 ${vstr(r.from - 1)} < 0，沒有資源。P${i} 排進 ${nm(r.sem)} 的 queue 並 block（讓出 CPU）。${nm(r.sem)} = ${vstr(r.from - 1)} 表示有 ${1 - r.from} 個 process 在等。`;
        case "signal": return `P${i} signal(${nm(r.sem)})：${nm(r.sem)} 從 ${vstr(r.from)} 加成 ${vstr(r.from + 1)}。${M.mode === "block" ? "加完 > 0，沒人在等；" : ""}這次 signal 會被「記住」，之後的 wait 可以直接通過。`;
        case "signalWake": return `P${i} signal(${nm(r.sem)})：${nm(r.sem)} 從 ${vstr(r.from)} 加成 ${vstr(r.from + 1)} ≤ 0，表示加之前是負的、queue 裡有人在等，叫醒最前面的 P${r.woke}（移回 ready）。P${r.woke} 的 wait 就此完成，輪到它時從下一行繼續。`;
      }
      return "";
    }
    function lineOf(M, r) {
      const T = LINES[M.mode];
      return T[r.kind] || null;
    }

    function run(M, sched, opt = {}) {
      player.setCode(CODES[M.mode]);
      const L = layout(M);
      player.resize(W, L.H);
      const r = new Recorder();
      let s = init(M);
      const head = opt.head || `${M.mode === "block" ? "block 版" : "busy waiting 版"}：${M.procs.length} 個 process，號誌初值 ${M.sems.map((x) => `${esc(x.name)} = ${x.init}`).join("、")}`;
      r.push(frame(M, s, sched, -1, `${head}。${sched.length ? `接下來依序由 ${esc(sched.join(" "))} 走一步。` : "用上方的「P0 走一步」等按鈕一步一步加。"}`, null));
      sched.forEach((p, k) => {
        const res = stepOf(M, s, p);
        const before = s;
        s = res.t;
        const skip = res.kind === "skipDone" || res.kind === "skipBlocked";
        r.push(frame(M, s, sched, k, `第 ${k + 1} 步：${why(M, before, p, res)}`, skip ? null : lineOf(M, res),
          { proc: p, idx: res.idx, sem: res.kind === "print" || skip || res.kind === "spin" ? -1 : res.sem }));
      });
      const stat = statusOf(M, s);
      let end = opt.tail || "";
      if (!end) {
        if (stat === "done") end = `全部完成，輸出 ${esc(s.out.join(" ")) || "（沒有）"}；最後 ${M.sems.map((x, k) => `${esc(x.name)} = ${vstr(s.val[k])}`).join("、")}（= 初值 + signal 次數 − wait 次數）。`;
        else if (stat === "stuck") {
          const inf = stuckInfo(M, s);
          end = inf.dead
            ? `${iconHTML("alert")} <b>死結</b>：${esc(inf.who)}，而能 signal 這些號誌的人自己也卡著，誰都動不了。${M.mode === "busy" ? "busy waiting 版更糟：它們還一直佔著 CPU 空轉。" : ""}`
            : `${iconHTML("alert")} <b>永久阻塞</b>：${esc(inf.who)}，但剩下的程式裡沒有人會 signal 它，會一直等下去（常見原因：漏寫 signal）。`;
        } else end = `這個順序走完了，還有 process 沒做完。可以按「P0 走一步」等繼續，或按「找死結」「所有可能輸出」窮舉所有順序。`;
      }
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
    const selM = mkSel("實作", [["block", "block 版"], ["busy", "busy waiting 版"]], mode);
    const inI = ui.input(player, { value: PRESETS[preset].init, width: 150, placeholder: "初值，例 S=1 Q=0" });
    inI.setAttribute("aria-label", "號誌初值");
    const inP = ui.input(player, { value: PRESETS[preset].prog, width: 300, placeholder: "程式，例 wait(S) A signal(S) | wait(S) B signal(S)" });
    inP.setAttribute("aria-label", "程式");
    const inO = ui.input(player, { value: PRESETS[preset].order, width: 150, placeholder: "順序，例 0 1 1 0" });
    inO.setAttribute("aria-label", "執行順序");

    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const errFrame = (msg) => { player.resize(W, 200); return { nodes: [], labels: [{ id: "e", x: W / 2, y: 100, text: "輸入有誤", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null }; };

    function model() {
      const a = parseInit(inI.value);
      if (a.err) { flash(inI); player.load([errFrame(a.err)]); return null; }
      const b = parseProg(inP.value, a.sems);
      if (b.err) { flash(inP); player.load([errFrame(b.err)]); return null; }
      return { sems: a.sems, procs: b.procs, mode };
    }
    function order(M) {
      const o = parseOrder(inO.value, M.procs.length);
      if (o.err) { flash(inO); player.load([errFrame(o.err)]); return null; }
      return o;
    }
    function go(start) {
      const M = model(); if (!M) return;
      const o = order(M); if (!o) return;
      const f = run(M, o);
      player.load(f, { autoplay: false, start: start === "end" ? f.length - 1 : 0 });
    }

    selP.addEventListener("change", () => {
      preset = selP.value;
      const p = PRESETS[preset];
      inI.value = p.init; inP.value = p.prog; inO.value = p.order;
      go();
    });
    selM.addEventListener("change", () => { mode = selM.value; go(); });
    ui.button(player, "執行", () => go());
    for (let i = 0; i < MAXP; i++) {
      ui.button(player, `P${i} 走一步`, () => {
        const M = model(); if (!M) return;
        if (i >= M.procs.length) { player.load([errFrame(`目前的程式只有 ${M.procs.length} 個 process（P0～P${M.procs.length - 1}），沒有 P${i}。`)]); return; }
        const o = order(M); if (!o) return;
        if (o.length >= MAXSTEP) { flash(inO); player.load([errFrame(`已經 ${MAXSTEP} 步了，畫面放不下；按「清空」重來。`)]); return; }
        o.push(i); inO.value = o.join(" "); go("end");
      }, "ghost");
    }
    ui.button(player, "清空", () => { inO.value = ""; go(); }, "ghost");
    ui.button(player, "找死結", () => {
      const M = model(); if (!M) return;
      const ex = explore(M);
      const cut = ex.cut ? `（狀態超過 ${MAXSTATES} 個，只搜尋了一部分）` : "";
      if (!ex.stuck) {
        inO.value = "";
        const f = run(M, [], { head: `窮舉 ${ex.n} 個狀態${cut}`, tail: `窮舉 ${ex.n} 個可達狀態${cut}，不管怎麼排，都不會走到所有沒做完的 process 一起卡住的情況。` });
        f[0].caption = f[1].caption;
        player.load(f.slice(0, 1), { autoplay: false });
        return;
      }
      inO.value = ex.stuck.join(" ");
      player.load(run(M, ex.stuck, { head: `窮舉 ${ex.n} 個狀態${cut}，最短的卡死順序是 ${ex.stuck.join(" ")}（${ex.stuck.length} 步）` }));
    });
    ui.button(player, "所有可能輸出", () => {
      const M = model(); if (!M) return;
      const ex = explore(M);
      const L = layout(M);
      player.setCode(CODES[M.mode]);
      const list = ex.outs.map((x) => x.o);
      const extra = Math.max(0, list.length - 8);
      const h = L.outY + 58 + Math.min(list.length, 8) * 24 + 40;
      player.resize(W, h);
      const f = frame(M, init(M), [], -1, "", null);
      f.labels.push({ id: "lh", x: 20, y: L.outY + 64, text: `做完時可能的輸出（${list.length} 種）：`, anchor: "start", cls: "strong" });
      list.slice(0, 8).forEach((o, k) => f.labels.push({ id: "lo" + k, x: 40, y: L.outY + 92 + k * 24, text: `${o}　（例如順序 ${ex.outs[k].path.join(" ")}）`, anchor: "start" }));
      if (extra) f.labels.push({ id: "lx", x: 40, y: L.outY + 92 + 8 * 24, text: `……還有 ${extra} 種`, anchor: "start" });
      const cut = ex.cut ? `（狀態超過 ${MAXSTATES} 個，只搜尋了一部分）` : "";
      f.caption = `窮舉 ${ex.n} 個可達狀態${cut}：做完時的輸出共 ${list.length} 種：${list.slice(0, 12).map(esc).join("；") || "（沒有任何順序能全部做完）"}${list.length > 12 ? "……" : ""}。`
        + (ex.stuck ? ` ${iconHTML("alert")} 另外<b>可能卡死</b>，最短順序 ${ex.stuck.join(" ")}，卡住時已輸出「${esc(ex.stuckOut) || "（沒有）"}」；按「找死結」看過程。` : " 任何順序都不會卡死。");
      player.load([f], { autoplay: false });
    });

    // 初始示範：交叉 wait 造成死結
    const M0 = model();
    const demo = run(M0, parseOrder(inO.value, M0.procs.length));
    demo[0].caption = iconHTML("play") + " 按播放看兩個 process 用相反順序 wait 兩個號誌，怎麼一步步走進死結；換情境、改初值或程式後按「執行」，或按「所有可能輸出」窮舉全部順序。";
    player.load(demo, { autoplay: false });
  });

  /* ---------------- 靜態圖 ---------------- */
  // 圖 1：block 版號誌值的三種情況
  figure("sem-values", () => {
    const nodes = [], labels = [];
    const cols = [
      { x: 120, v: "S = 2", st: "found", q: [], t1: "還有 2 份資源", t2: "接下來 2 次 wait 都不用等" },
      { x: 360, v: "S = 0", st: "default", q: [], t1: "資源用完，沒人在等", t2: "下一個 wait 會被 block" },
      { x: 600, v: "S = −2", st: "active", q: ["P3", "P5"], t1: "資源用完，2 人在 queue", t2: "|S| = 等待人數" },
    ];
    cols.forEach((c, k) => {
      nodes.push({ id: "v" + k, label: c.v, x: c.x, y: 60, shape: "box", w: 120, h: 38, state: c.st });
      labels.push({ id: "qh" + k, x: c.x, y: 108, text: "waiting queue" });
      if (!c.q.length) labels.push({ id: "qe" + k, x: c.x, y: 140, text: "（空）" });
      c.q.forEach((p, j) => nodes.push({ id: `q${k}_${j}`, label: p, x: c.x - 20 + j * 40, y: 140, r: 16, state: "active" }));
      labels.push({ id: "t1" + k, x: c.x, y: 184, text: c.t1, cls: k === 2 ? "warn" : "" });
      labels.push({ id: "t2" + k, x: c.x, y: 208, text: c.t2 });
    });
    return { width: 720, height: 230, nodes, labels };
  });

  // 圖 2：precedence graph → 號誌
  figure("sem-precedence", () => {
    const nodes = [
      { id: "s1", label: "S1", x: 90, y: 120, r: 24, state: "compare" },
      { id: "s2", label: "S2", x: 260, y: 55, r: 24, state: "compare" },
      { id: "s3", label: "S3", x: 260, y: 185, r: 24, state: "compare" },
      { id: "s4", label: "S4", x: 430, y: 185, r: 24, state: "compare" },
    ];
    const edges = [
      { from: "s1", to: "s2", directed: true, state: "active" },
      { from: "s1", to: "s3", directed: true, state: "active" },
      { from: "s2", to: "s4", directed: true, state: "active" },
      { from: "s3", to: "s4", directed: true, dashed: true },
    ];
    const labels = [
      { id: "ea", x: 160, y: 70, text: "a" , cls: "strong" }, { id: "eb", x: 160, y: 172, text: "b", cls: "strong" },
      { id: "ec", x: 360, y: 104, text: "c", cls: "strong" }, { id: "ed", x: 345, y: 206, text: "同一個 process" },
      { id: "p0", x: 500, y: 40, text: "a = b = c = 0", anchor: "start", cls: "strong" },
      { id: "p1", x: 500, y: 76, text: "P0：S1; signal(a); signal(b);", anchor: "start" },
      { id: "p2", x: 500, y: 106, text: "P1：wait(a); S2; signal(c);", anchor: "start" },
      { id: "p3", x: 500, y: 136, text: "P2：wait(b); S3; wait(c); S4;", anchor: "start" },
      { id: "p4", x: 500, y: 176, text: "一條跨 process 的邊 = 一個初值 0 的號誌", anchor: "start", cls: "ok" },
    ];
    return { width: 800, height: 240, nodes, edges, labels };
  });

  // 圖 3：交叉 wait 的循環等待
  figure("sem-deadlock-cycle", () => {
    const nodes = [
      { id: "p0", label: "P0", x: 150, y: 60, r: 24, state: "active" },
      { id: "s", label: "S = −1", x: 390, y: 60, shape: "box", w: 110, h: 36, state: "removed" },
      { id: "p1", label: "P1", x: 390, y: 200, r: 24, state: "active" },
      { id: "q", label: "Q = −1", x: 150, y: 200, shape: "box", w: 110, h: 36, state: "removed" },
    ];
    const edges = [
      { from: "s", to: "p0", directed: true }, { from: "q", to: "p1", directed: true },
      { from: "p0", to: "q", directed: true, dashed: true, state: "removed" }, { from: "p1", to: "s", directed: true, dashed: true, state: "removed" },
    ];
    const labels = [
      { id: "l1", x: 262, y: 44, text: "P0 已拿到 S" }, { id: "l2", x: 268, y: 220, text: "P1 已拿到 Q" },
      { id: "l3", x: 136, y: 130, text: "P0 等 Q", anchor: "end", cls: "warn" }, { id: "l4", x: 404, y: 130, text: "P1 等 S", anchor: "start", cls: "warn" },
      { id: "t1", x: 500, y: 50, text: "P0：wait(S) 成功 → wait(Q) 被 block", anchor: "start" },
      { id: "t2", x: 500, y: 80, text: "P1：wait(Q) 成功 → wait(S) 被 block", anchor: "start" },
      { id: "t3", x: 500, y: 130, text: "要 signal(Q) 的是 P1，它在等 S；", anchor: "start" },
      { id: "t4", x: 500, y: 158, text: "要 signal(S) 的是 P0，它在等 Q", anchor: "start" },
      { id: "t5", x: 500, y: 196, text: "形成循環：死結", anchor: "start", cls: "warn" },
    ];
    return { width: 820, height: 240, nodes, edges, labels };
  });
})();
