/* =====================================================================
   The Critical-Section Problem（臨界區問題）主題的視覺化
   - cs-interleave : 選一種寫法，指定 P0、P1 的執行順序（每步走一條敘述），
                     逐步看兩個 process 在哪一行、共享變數的值、誰在臨界區；
                     「自動找反例」窮舉所有交錯，找出違反條件的最短執行順序
   - 靜態圖：cs-structure、cs-turn-self-trace、cs-cas-handoff、cs-store-buffer
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/critical-section.c 原封不動取出
  const CODES = {
    turn_only: [
      "void turn_only(int i) {",
      "  int j = 1 - i;",
      "  while (true) {",
      "    while (turn != i)",
      "      ;                        /* 不是我的回合就等 */",
      "    critical_section(i);",
      "    turn = j;                  /* 用完換對方 */",
      "    remainder_section(i);",
      "  }",
      "}"
    ],
    flag_check_then_set: [
      "void flag_check_then_set(int i) {",
      "  int j = 1 - i;",
      "  while (true) {",
      "    while (flag[j])",
      "      ;                        /* 對方想進就等 */",
      "    flag[i] = true;            /* 看完才舉手：中間可能被插隊 */",
      "    critical_section(i);",
      "    flag[i] = false;",
      "    remainder_section(i);",
      "  }",
      "}"
    ],
    flag_set_then_check: [
      "void flag_set_then_check(int i) {",
      "  int j = 1 - i;",
      "  while (true) {",
      "    flag[i] = true;            /* 先舉手 */",
      "    while (flag[j])",
      "      ;                        /* 對方也舉手就等 */",
      "    critical_section(i);",
      "    flag[i] = false;",
      "    remainder_section(i);",
      "  }",
      "}"
    ],
    turn_self: [
      "void turn_self(int i) {",
      "  int j = 1 - i;",
      "  while (true) {",
      "    turn = i;                  /* 宣告輪到自己 */",
      "    while (turn == j)",
      "      ;",
      "    critical_section(i);",
      "    turn = j;",
      "    remainder_section(i);",
      "  }",
      "}"
    ],
    peterson: [
      "void peterson(int i) {",
      "  int j = 1 - i;",
      "  while (true) {",
      "    flag[i] = true;            /* 我想進去 */",
      "    turn = j;                  /* 但先禮讓對方 */",
      "    while (flag[j] && turn == j)",
      "      ;                        /* 對方也想進、而且輪到對方，才等 */",
      "    critical_section(i);",
      "    flag[i] = false;           /* 離開：不再想進 */",
      "    remainder_section(i);",
      "  }",
      "}"
    ],
    tas_lock: [
      "bool test_and_set(bool *target) {",
      "  bool rv = *target;",
      "  *target = true;",
      "  return rv;",
      "}",
      "",
      "void tas_lock(int i) {",
      "  while (true) {",
      "    while (test_and_set(&lock))",
      "      ;                        /* 換回來是 true：別人拿著，繼續轉 */",
      "    critical_section(i);",
      "    lock = false;              /* 放鎖 */",
      "    remainder_section(i);",
      "  }",
      "}"
    ]
  };

  /* ---------------------------------------------------------------
     模型：和 critical-section.c 的 step() 相同。
     pc 依敘述編號；REM = remainder section，CS = critical section。
     每個敘述：show(i, j) 是畫面上的文字，key 是在右側程式碼裡找行號的字串，
     run(s, i, j) 執行它，回傳 { spin: true } 表示條件成立、原地 busy wait。
     --------------------------------------------------------------- */
  const CSK = "critical_section(i);", REMK = "remainder_section(i);";
  const ALGS = {
    turn_only: {
      name: "只用 turn", vars: ["turn"],
      stmts: [
        { show: (i) => `while (turn != ${i});`, key: "while (turn != i)",
          run: (s, i) => s.turn !== i ? { spin: true, why: `turn = ${s.turn} ≠ ${i}，不是自己的回合，原地等` } : { why: `turn = ${i}，輪到自己，往下走` } },
        { cs: true },
        { show: (i, j) => `turn = ${j};`, key: "turn = j;", run: (s, i, j) => { s.turn = j; return { why: `用完把回合交給 P${j}：turn = ${j}`, set: "turn" }; } },
        { rem: true },
      ],
    },
    flag_check_then_set: {
      name: "只用 flag（先看再設）", vars: ["flag0", "flag1"],
      stmts: [
        { show: (i, j) => `while (flag[${j}]);`, key: "while (flag[j])",
          run: (s, i, j) => s.flag[j] ? { spin: true, why: `flag[${j}] = true，P${j} 想進，原地等` } : { why: `flag[${j}] = false，看起來 P${j} 不想進，往下走（但還沒舉手）` } },
        { show: (i) => `flag[${i}] = true;`, key: "flag[i] = true;", run: (s, i) => { s.flag[i] = true; return { why: `舉手：flag[${i}] = true`, set: "flag" + i }; } },
        { cs: true },
        { show: (i) => `flag[${i}] = false;`, key: "flag[i] = false;", run: (s, i) => { s.flag[i] = false; return { why: `離開，放下手：flag[${i}] = false`, set: "flag" + i }; } },
        { rem: true },
      ],
    },
    flag_set_then_check: {
      name: "flag 先設再看", vars: ["flag0", "flag1"],
      stmts: [
        { show: (i) => `flag[${i}] = true;`, key: "flag[i] = true;", run: (s, i) => { s.flag[i] = true; return { why: `先舉手：flag[${i}] = true`, set: "flag" + i }; } },
        { show: (i, j) => `while (flag[${j}]);`, key: "while (flag[j])",
          run: (s, i, j) => s.flag[j] ? { spin: true, why: `flag[${j}] = true，P${j} 也舉手了，原地等` } : { why: `flag[${j}] = false，P${j} 沒舉手，往下走` } },
        { cs: true },
        { show: (i) => `flag[${i}] = false;`, key: "flag[i] = false;", run: (s, i) => { s.flag[i] = false; return { why: `離開，放下手：flag[${i}] = false`, set: "flag" + i }; } },
        { rem: true },
      ],
    },
    turn_self: {
      name: "turn 設成自己", vars: ["turn"],
      stmts: [
        { show: (i) => `turn = ${i};`, key: "turn = i;", run: (s, i) => { s.turn = i; return { why: `宣告輪到自己：turn = ${i}`, set: "turn" }; } },
        { show: (i, j) => `while (turn == ${j});`, key: "while (turn == j)",
          run: (s, i, j) => s.turn === j ? { spin: true, why: `turn = ${j}，被 P${j} 改掉了，原地等` } : { why: `turn = ${s.turn} ≠ ${j}，往下走` } },
        { cs: true },
        { show: (i, j) => `turn = ${j};`, key: "turn = j;", run: (s, i, j) => { s.turn = j; return { why: `離開，把回合交給 P${j}：turn = ${j}`, set: "turn" }; } },
        { rem: true },
      ],
    },
    peterson: {
      name: "Peterson", vars: ["flag0", "flag1", "turn"],
      stmts: [
        { show: (i) => `flag[${i}] = true;`, key: "flag[i] = true;", run: (s, i) => { s.flag[i] = true; return { why: `表明想進：flag[${i}] = true`, set: "flag" + i }; } },
        { show: (i, j) => `turn = ${j};`, key: "turn = j;", run: (s, i, j) => { s.turn = j; return { why: `先禮讓對方：turn = ${j}`, set: "turn" }; } },
        { show: (i, j) => `while (flag[${j}] && turn==${j});`, key: "while (flag[j] && turn == j)",
          run: (s, i, j) => (s.flag[j] && s.turn === j)
            ? { spin: true, why: `flag[${j}] = true 而且 turn = ${j}：P${j} 也想進、又輪到它，原地等` }
            : { why: !s.flag[j] ? `flag[${j}] = false：P${j} 不想進，直接進去` : `turn = ${i}：P${j} 後來把回合讓給自己，進去` } },
        { cs: true },
        { show: (i) => `flag[${i}] = false;`, key: "flag[i] = false;", run: (s, i) => { s.flag[i] = false; return { why: `離開：flag[${i}] = false，對方不必再等`, set: "flag" + i }; } },
        { rem: true },
      ],
    },
    tas_lock: {
      name: "test_and_set", vars: ["lock"],
      stmts: [
        { show: () => "while (test_and_set(&lock));", key: "while (test_and_set(&lock))",
          run: (s) => { const old = s.lock; s.lock = true;
            return old ? { spin: true, why: "test_and_set 換回 true：鎖本來就被拿走，繼續轉（lock 仍是 true）" }
                       : { why: "test_and_set 換回 false 並把 lock 設成 true：一條指令就拿到鎖", set: "lock" }; } },
        { cs: true },
        { show: () => "lock = false;", key: "lock = false;", run: (s) => { s.lock = false; return { why: "放鎖：lock = false", set: "lock" }; } },
        { rem: true },
      ],
    },
  };
  Object.keys(ALGS).forEach((k) => {
    const A = ALGS[k];
    A.CS = A.stmts.findIndex((t) => t.cs);
    A.REM = A.stmts.findIndex((t) => t.rem);
    A.REQ = A.stmts[0].run && /flag\[i\] = true;|turn = i;/.test(A.stmts[0].key) ? 1 : 0;   // 「已提出要求」的起點：先舉手的寫法從第 2 條算
    const code = CODES[k];
    const ln = (s) => code.findIndex((l) => l.includes(s)) + 1;
    A.lines = A.stmts.map((t) => {
      if (t.cs) return [ln(CSK)];
      if (t.rem) return [ln(REMK)];
      const a = ln(t.key);
      return /^\s*while \(.*\)$/.test(code[a - 1]) ? [a, a + 1] : [a];   // while 的空迴圈體在下一行
    });
  });

  const init = (A) => ({ pc: [A.REM, A.REM], flag: [false, false], turn: 0, lock: false });
  const cloneS = (s) => ({ pc: s.pc.slice(), flag: s.flag.slice(), turn: s.turn, lock: s.lock });
  const keyOf = (s) => `${s.pc[0]},${s.pc[1]},${+s.flag[0]},${+s.flag[1]},${s.turn},${+s.lock}`;

  /* process i 走一條敘述（不改 s，回傳新狀態與說明） */
  function stepOf(A, s, i) {
    const j = 1 - i, t = cloneS(s), pc = s.pc[i], st = A.stmts[pc];
    if (st.rem) { t.pc[i] = 0; return { t, spin: false, why: `P${i} 離開 remainder section，想進臨界區了`, pc }; }
    if (st.cs) { t.pc[i] = pc + 1; return { t, spin: false, why: `P${i} 做完臨界區，往 exit section 走`, pc }; }
    const r = st.run(t, i, j);
    if (!r.spin) t.pc[i] = pc + 1;
    return { t, spin: !!r.spin, why: r.why, set: r.set, pc };
  }

  /* ---------------------------------------------------------------
     窮舉：從兩人都在 remainder 出發，BFS 所有交錯
     --------------------------------------------------------------- */
  function explore(A) {
    const S = [init(A)], idx = new Map([[keyOf(S[0]), 0]]), par = [-1], pmv = [-1], succ = [];
    for (let u = 0; u < S.length; u++) {
      succ[u] = [0, 1].map((m) => {
        const r = stepOf(A, S[u], m);
        if (r.spin) return -1;
        const k = keyOf(r.t);
        if (!idx.has(k)) { idx.set(k, S.length); S.push(r.t); par.push(u); pmv.push(m); }
        return idx.get(k);
      });
    }
    const path = (u) => { const p = []; for (let v = u; par[v] >= 0; v = par[v]) p.push(pmv[v]); return p.reverse(); };
    const nCS = (u) => S[u].pc.filter((p) => p === A.CS).length;
    const res = { n: S.length };

    // 1. mutual exclusion：BFS 順序第一個兩人都在 CS 的狀態 = 最短反例
    const me = S.findIndex((_, u) => nCS(u) >= 2);
    if (me >= 0) res.me = path(me);

    // 2. progress：在 remainder 的人不動；走不到「有人進 CS」就是卡住
    const can = S.map((_, u) => nCS(u) > 0);
    for (let ch = true; ch;) {
      ch = false;
      S.forEach((s, u) => {
        if (can[u]) return;
        if ([0, 1].some((m) => s.pc[m] !== A.REM && succ[u][m] >= 0 && can[succ[u][m]])) { can[u] = true; ch = true; }
      });
    }
    const pg = S.findIndex((s, u) => !can[u] && s.pc.some((p) => p < A.CS));
    if (pg >= 0) {
      res.pg = path(pg);
      res.dead = [0, 1].every((m) => S[pg].pc[m] === A.REM || succ[pg][m] < 0);
    }

    // 3. bounded waiting（看 P0，兩人對稱）：P0 已提出要求還沒進 CS 的狀態裡，
    //    找「P1 進 CS → … → 回到原狀態」而且途中 P0 也有走（spin 也算）的最短迴圈
    const inR = (u) => S[u].pc[0] >= A.REQ && S[u].pc[0] < A.CS;
    let bw = null;
    S.forEach((s, u) => {
      if (!inR(u)) return;
      const v = succ[u][1];
      if (v < 0 || !inR(v) || S[v].pc[1] !== A.CS) return;   // 這一步要是 P1 進入 CS
      // BFS 狀態 (節點, P0 是否走過)
      const seen = new Map(), q = [[v, 0]], from = new Map();
      seen.set(v + ":0", true);
      let found = null;
      while (q.length && !found) {
        const [x, f] = q.shift();
        for (const m of [0, 1]) {
          let y = succ[x][m];
          if (y < 0) { if (m !== 0) continue; y = x; }            // P0 原地 spin
          if (!inR(y)) continue;
          const g = f | (m === 0 ? 1 : 0), k = y + ":" + g;
          if (seen.has(k)) continue;
          seen.set(k, true); from.set(k, [x + ":" + f, m]); q.push([y, g]);
          if (y === u && g) { found = k; break; }
        }
      }
      if (!found) return;
      const loop = [];
      for (let k = found; from.has(k); k = from.get(k)[0]) loop.push(from.get(k)[1]);
      loop.push(1); loop.reverse();
      const pre = path(u);
      if (!bw || pre.length + loop.length < bw.pre.length + bw.loop.length) bw = { pre, loop };
    });
    if (bw) res.bw = bw;
    else {   // 最多等幾次：R 上的最長路徑（權重 = P1 進 CS）
      const memo = new Map(), onStack = new Set();
      const longest = (u) => {
        if (memo.has(u)) return memo.get(u);
        if (onStack.has(u)) return 0;
        onStack.add(u);
        let b = 0;
        [0, 1].forEach((m) => {
          const v = succ[u][m];
          if (v < 0 || !inR(v)) return;
          b = Math.max(b, (m === 1 && S[v].pc[1] === A.CS ? 1 : 0) + longest(v));
        });
        onStack.delete(u); memo.set(u, b);
        return b;
      };
      res.bound = Math.max(0, ...S.map((_, u) => (inR(u) ? longest(u) : 0)));
    }
    res.stuck = (s) => { const u = idx.get(keyOf(s)); return !can[u] && s.pc.some((p) => p < A.CS); };
    return res;
  }

  /* ---------------------------------------------------------------
     動畫
     --------------------------------------------------------------- */
  register("cs-interleave", function (root) {
    const W = 740, H = 400, X = [165, 575], BW = 290, Y0 = 108, DY = 38, MAXSTEP = 28;
    let alg = "peterson";
    const player = new Player(root, {
      title: "Interleaving 交錯執行與反例",
      width: W, height: H, wide: true,
      code: CODES[alg],
      legend: [["compare", "目前所在的行"], ["active", "busy wait 中"], ["found", "在臨界區"], ["removed", "兩人同時在臨界區"], ["new", "剛被改的變數"]],
    });

    function frame(A, s, sched, cur, caption, line, opt = {}) {
      const nodes = [], labels = [], pointers = [];
      sched.forEach((p, k) => {
        nodes.push({ id: "c" + k, label: String(p), x: 36 + k * 24, y: 24, r: 11, state: k === cur ? "compare" : k < cur ? "visited" : "muted",
          tone: undefined });
      });
      if (opt.loopFrom != null) labels.push({ id: "loop", x: 36 + opt.loopFrom * 24 - 11, y: 50, text: "從這裡開始的迴圈可以無限重複", anchor: "start", cls: "warn" });
      const both = s.pc[0] === A.CS && s.pc[1] === A.CS;
      [0, 1].forEach((i) => {
        const j = 1 - i;
        labels.push({ id: "h" + i, x: X[i], y: 72, text: `P${i}`, cls: "title" });
        A.stmts.forEach((t, k) => {
          const here = s.pc[i] === k;
          let state = "default";
          if (here) state = t.cs ? (both ? "removed" : "found") : (opt.spin === i ? "active" : "compare");
          const text = t.cs ? "critical section" : t.rem ? "remainder section" : t.show(i, j);
          nodes.push({ id: `s${i}_${k}`, label: text, x: X[i], y: Y0 + k * DY, shape: "box", w: BW, h: 30, state });
        });
        pointers.push({ id: "p" + i, label: `P${i}`, target: `s${i}_${s.pc[i]}`, dir: i === 0 ? "right" : "left", state: opt.spin === i ? "active" : "compare" });
      });
      const vy = Y0 + A.stmts.length * DY + 26;
      const vs = A.vars, vw = 170;
      vs.forEach((v, k) => {
        const x = W / 2 + (k - (vs.length - 1) / 2) * (vw + 16);
        const txt = v === "turn" ? `turn = ${s.turn}` : v === "lock" ? `lock = ${s.lock}` : `flag[${v[4]}] = ${s.flag[+v[4]]}`;
        nodes.push({ id: "v_" + v, label: txt, x, y: vy, shape: "box", w: vw, h: 32, state: opt.set === v ? "new" : "default" });
      });
      const inCS = [0, 1].filter((i) => s.pc[i] === A.CS);
      const st = inCS.length === 2 ? "兩人同時在臨界區：違反 mutual exclusion"
        : inCS.length === 1 ? `臨界區內：P${inCS[0]}` : opt.stuck ? "沒人在臨界區、想進的人卻再也進不去：違反 progress" : "臨界區內：沒有人";
      labels.push({ id: "status", x: W / 2, y: vy + 38, text: st, cls: inCS.length === 2 || opt.stuck ? "warn" : inCS.length ? "ok" : "" });
      return { nodes, labels, pointers, caption, line };
    }

    function run(sched, opt = {}) {
      const A = ALGS[alg], ex = explore(A);
      player.setCode(CODES[alg]);
      player.resize(W, Y0 + A.stmts.length * DY + 26 + 58);
      const r = new Recorder();
      let s = init(A);
      const head = opt.head || `${A.name}：兩個 process 一開始都在 remainder section`;
      r.push(frame(A, s, sched, -1, `${head}。${sched.length ? `接下來依序由 ${esc(sched.join(" "))} 走一步。` : "用上方按鈕讓 P0 或 P1 走一步。"}`, null));
      let violated = false;
      sched.forEach((p, k) => {
        const res = stepOf(A, s, p);
        s = res.t;
        const both = s.pc[0] === A.CS && s.pc[1] === A.CS;
        let cap = `第 ${k + 1} 步 P${p}：${res.why}。`;
        if (both && !violated) { cap += ` ${iconHTML("alert")} <b>兩個 process 都在臨界區，違反 mutual exclusion。</b>`; violated = true; }
        if (opt.loopFrom === k) cap = `<b>迴圈開始</b>：${cap}`;
        r.push(frame(A, s, sched, k, cap, A.lines[res.pc], { spin: res.spin ? p : null, set: res.set, loopFrom: opt.loopFrom != null && k >= opt.loopFrom ? opt.loopFrom : null }));
      });
      const stuck = ex.stuck(s) && !(s.pc[0] === A.CS || s.pc[1] === A.CS);
      let end = opt.tail || "";
      if (!end) {
        if (stuck) end = `${iconHTML("alert")} 停在這裡：沒人在臨界區，想進的人不管怎麼排都進不去（在 remainder 的人不想進），<b>違反 progress</b>。`;
        else if (violated) end = `這個順序讓兩人同時進入臨界區，是 mutual exclusion 的反例。`;
        else end = `這個順序沒有出問題。想知道這種寫法到底滿足哪些條件，按「自動找反例」窮舉所有交錯。`;
      }
      r.push(frame(A, s, sched, sched.length, end, null, { stuck, loopFrom: opt.loopFrom }));
      return r.frames;
    }

    /* ---------- 控制列 ---------- */
    const sel = document.createElement("select");
    sel.className = "vinput";
    sel.setAttribute("aria-label", "演算法");
    Object.keys(ALGS).forEach((k) => { const o = document.createElement("option"); o.value = k; o.textContent = ALGS[k].name; sel.appendChild(o); });
    sel.value = alg;
    player.toolbar.appendChild(sel);
    const inS = ui.input(player, { value: "0 1 0 1 0 1 1 0", width: 170, placeholder: "例如 0 1 1 0" });
    let sched = [];
    const errFrame = (msg) => ({ nodes: [], labels: [{ id: "e", x: W / 2, y: H / 2, text: "輸入有誤", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null });
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };

    function parse(raw) {
      const t = raw.replace(/[\s,，、]+/g, "");
      if (t === "") return [];
      const bad = t.split("").find((c) => c !== "0" && c !== "1");
      if (bad !== undefined) return { err: `「${esc(bad)}」不是 0 或 1。執行順序只能寫 0（P0 走一步）和 1（P1 走一步），可以用空白分隔。` };
      if (t.length > MAXSTEP) return { err: `執行順序有 ${t.length} 步，最多 ${MAXSTEP} 步，否則畫面放不下。` };
      return t.split("").map(Number);
    }
    function go(start) {
      const p = parse(inS.value);
      if (p.err) { flash(inS); player.load([errFrame(p.err)]); return; }
      sched = p;
      const f = run(sched);
      player.load(f, { autoplay: false, start: start === "end" ? f.length - 1 : 0 });
    }
    sel.addEventListener("change", () => { alg = sel.value; cexTurn = 0; go(); });
    ui.button(player, "執行", () => go());
    const stepBtn = (i) => ui.button(player, `P${i} 走一步`, () => {
      const p = parse(inS.value);
      if (p.err) { flash(inS); player.load([errFrame(p.err)]); return; }
      if (p.length >= MAXSTEP) { flash(inS); player.load([errFrame(`已經 ${MAXSTEP} 步了，畫面放不下；按「清空」重來。`)]); return; }
      p.push(i); inS.value = p.join(" "); go("end");
    }, "ghost");
    stepBtn(0); stepBtn(1);
    ui.button(player, "清空", () => { inS.value = ""; go(); }, "ghost");

    let cexTurn = 0;
    ui.button(player, "自動找反例", () => {
      const A = ALGS[alg], ex = explore(A);
      const list = [];
      if (ex.me) list.push({ s: ex.me, head: `窮舉 ${ex.n} 個狀態，mutual exclusion 的最短反例（${ex.me.length} 步）`, tail: `${iconHTML("alert")} 違反 <b>mutual exclusion</b>：${esc(ex.me.join(" "))} 讓 P0、P1 同時在臨界區。` });
      if (ex.pg) list.push({ s: ex.pg, head: `窮舉 ${ex.n} 個狀態，progress 的最短反例（${ex.pg.length} 步）`, tail: `${iconHTML("alert")} 違反 <b>progress</b>：走完 ${esc(ex.pg.join(" "))} 之後沒人在臨界區，${ex.dead ? "想進的人都卡在 while 迴圈原地等" : "想進的人怎麼走都進不去"}；在 remainder 的人不想進，不能指望它。` });
      if (ex.bw) {
        const s = ex.bw.pre.concat(ex.bw.loop, ex.bw.loop);
        list.push({ s, loopFrom: ex.bw.pre.length, head: `窮舉 ${ex.n} 個狀態，bounded waiting 的反例：先走 ${esc(ex.bw.pre.join(" ")) || "（不用前置）"}，再重複迴圈 ${esc(ex.bw.loop.join(" "))}`,
          tail: `${iconHTML("alert")} 違反 <b>bounded waiting</b>：迴圈 ${esc(ex.bw.loop.join(" "))} 裡 P0 一直在等（自己也有在跑），P1 卻每圈進一次臨界區；這個迴圈可以重複無限次，P0 等待的次數沒有上限。` });
      }
      if (!list.length) {
        sched = [];
        inS.value = "";
        const f = run([], { head: `${A.name}：窮舉 ${ex.n} 個可達狀態`, tail: `窮舉 ${ex.n} 個狀態都找不到反例：mutual exclusion、progress、bounded waiting 三個條件都滿足；P0 提出要求後，最多等 P1 進入 ${ex.bound} 次。` });
        f[0].caption = f[1].caption;
        player.load(f.slice(0, 1), { autoplay: false });
        return;
      }
      const c = list[cexTurn % list.length];
      cexTurn++;
      inS.value = c.s.join(" ");
      sched = c.s;
      const more = list.length > 1 ? `（共 ${list.length} 種違反，再按一次看下一種）` : "";
      player.load(run(c.s, { head: c.head + more, tail: c.tail + more, loopFrom: c.loopFrom }));
    });
    ui.button(player, "例：交錯搶", () => { inS.value = "0 1 0 1 0 1 1 0"; go(); }, "ghost");
    ui.button(player, "例：只有 P0 想進", () => { inS.value = "0 0 0 0 0 0 0 0 0"; go(); }, "ghost");

    // 初始示範：Peterson，兩人交錯搶
    sched = parse(inS.value);
    const demo = run(sched);
    demo[0].caption = iconHTML("play") + " 按播放看 Peterson 怎麼化解兩人同時想進；換別的寫法後按「自動找反例」，窮舉所有交錯找出違反條件的最短順序。";
    player.load(demo, { autoplay: false });
  });

  /* ---------------------------------------------------------------
     靜態圖
     --------------------------------------------------------------- */
  // 圖 1：process 的四個區段
  figure("cs-structure", () => {
    const nodes = [
      { id: "rem", label: "remainder section", x: 150, y: 50, shape: "box", w: 210, h: 40, state: "muted" },
      { id: "entry", label: "entry section", x: 150, y: 125, shape: "box", w: 210, h: 40, state: "compare" },
      { id: "cs", label: "critical section", x: 150, y: 200, shape: "box", w: 210, h: 40, state: "found" },
      { id: "exit", label: "exit section", x: 150, y: 275, shape: "box", w: 210, h: 40, state: "compare" },
    ];
    const edges = [
      { from: "rem", to: "entry", directed: true }, { from: "entry", to: "cs", directed: true },
      { from: "cs", to: "exit", directed: true },
    ];
    const labels = [
      { id: "t1", x: 290, y: 50, text: "不想進：不參與決定誰進去（progress）", anchor: "start" },
      { id: "t2", x: 290, y: 116, text: "舉手、排隊、等待：要求許可", anchor: "start" },
      { id: "t2b", x: 290, y: 136, text: "提出要求後，被插隊的次數有上限（bounded waiting）", anchor: "start" },
      { id: "t3", x: 290, y: 200, text: "存取共享資料：同時最多一人（mutual exclusion）", anchor: "start", cls: "ok" },
      { id: "t4", x: 290, y: 275, text: "放手、通知別人可以進來", anchor: "start" },
    ];
    // 用一條左側的回圈線：exit → 左邊 → rem
    nodes.push({ id: "lb", label: "", x: 20, y: 275, shape: "box", w: 2, h: 2, state: "ghost" });
    nodes.push({ id: "lt", label: "", x: 20, y: 50, shape: "box", w: 2, h: 2, state: "ghost" });
    edges.push({ from: "exit", to: "lb" }, { from: "lb", to: "lt" }, { from: "lt", to: "rem", directed: true });
    return { width: 640, height: 310, nodes, edges, labels };
  });

  // 圖 2：「turn 設成自己」的反例時間線
  figure("cs-turn-self-trace", () => {
    const tv = (k) => (k < 3 ? "0" : "1");
    const steps = [
      ["P0", "turn = 0;", ""], ["P0", "while (turn==1);", "不成立 → 通過"], ["P0", "進入 CS", ""],
      ["P1", "turn = 1;", ""], ["P1", "while (turn==0);", "不成立 → 通過"], ["P1", "進入 CS", ""],
    ];
    const nodes = [], labels = [], edges = [];
    labels.push({ id: "r0", x: 34, y: 70, text: "P0", cls: "title" }, { id: "r1", x: 34, y: 150, text: "P1", cls: "title" },
      { id: "rt", x: 34, y: 220, text: "turn", cls: "title" });
    steps.forEach(([p, txt, txt2], k) => {
      const x = 118 + k * 98, y = p === "P0" ? 70 : 150;
      const cs = txt.startsWith("進入");
      nodes.push({ id: "s" + k, label: String(k + 1), x, y, r: 16, state: cs ? "removed" : "compare" });
      labels.push({ id: "t" + k, x, y: y - 30, text: txt, anchor: "middle", cls: cs ? "warn" : "" });
      if (txt2) labels.push({ id: "u" + k, x, y: y + 30, text: txt2, anchor: "middle" });
      nodes.push({ id: "v" + k, label: tv(k), x, y: 220, shape: "box", w: 40, h: 28, state: k === 0 || k === 3 ? "new" : "default" });
      if (k) edges.push({ from: "s" + (k - 1), to: "s" + k, directed: true, dashed: true });
    });
    labels.push({ id: "w", x: 320, y: 262, text: "第 6 步後 P0、P1 都在臨界區：違反 mutual exclusion", cls: "warn" });
    return { width: 680, height: 280, nodes, edges, labels };
  });

  // 圖 3：有限等待版 CAS 的交棒
  figure("cs-cas-handoff", () => {
    const n = 5, cx = 190, cy = 140, R = 100;
    const waitingSet = [false, false, false, true, true];
    const nodes = [], edges = [], labels = [];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
      const st = k === 1 ? "found" : k === 3 ? "new" : k === 2 ? "visited" : waitingSet[k] ? "active" : "default";
      nodes.push({ id: "p" + k, label: "P" + k, x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), r: 24, state: st, sub: "" });
      const nx = cx + R * Math.cos(a), ny = cy + R * Math.sin(a);
      labels.push(k === 1 ? { id: "w" + k, x: nx + 30, y: ny, text: `waiting=${waitingSet[k] ? "T" : "F"}`, anchor: "start" }
        : { id: "w" + k, x: nx, y: ny + 38, text: `waiting=${waitingSet[k] ? "T" : "F"}`, anchor: "middle" });
    }
    edges.push({ from: "p1", to: "p2", directed: true, state: "visited" }, { from: "p2", to: "p3", directed: true, state: "new" });
    labels.push(
      { id: "l1", x: 440, y: 70, text: "P1 離開臨界區，從 P2 開始依序找：", anchor: "start" },
      { id: "l2", x: 440, y: 98, text: "P2 沒在等 → 跳過", anchor: "start" },
      { id: "l3", x: 440, y: 126, text: "P3 在等 → waiting[3] = false", anchor: "start" },
      { id: "l4", x: 440, y: 154, text: "busy 保持 1：鎖直接交給 P3", anchor: "start", cls: "ok" },
      { id: "l5", x: 440, y: 196, text: "P4 也在等，但排在 P3 後面；", anchor: "start" },
      { id: "l6", x: 440, y: 220, text: "任何人最多等 n − 1 = 4 人先進去", anchor: "start" },
    );
    return { width: 680, height: 300, nodes, edges, labels };
  });

  // 圖 4：Peterson 遇上 store buffer
  figure("cs-store-buffer", () => {
    const nodes = [
      { id: "c0", label: "Core 0：P0", x: 140, y: 40, shape: "box", w: 180, h: 34, state: "compare" },
      { id: "b0", label: "flag[0]=T, turn=1", x: 108, y: 112, shape: "box", w: 190, h: 34, state: "active" },
      { id: "c1", label: "Core 1：P1", x: 540, y: 40, shape: "box", w: 180, h: 34, state: "compare" },
      { id: "b1", label: "flag[1]=T, turn=0", x: 572, y: 112, shape: "box", w: 190, h: 34, state: "active" },
      { id: "m", label: "flag[0]=F  flag[1]=F", x: 340, y: 232, shape: "box", w: 250, h: 40, state: "default" },
    ];
    const edges = [
      { from: "c0", to: "b0", directed: true }, { from: "c1", to: "b1", directed: true },
      { from: "m", to: "c0", directed: true, dashed: true, state: "removed" }, { from: "m", to: "c1", directed: true, dashed: true, state: "removed" },
    ];
    const labels = [
      { id: "lb0", x: 108, y: 148, text: "store buffer（還沒寫進記憶體）", anchor: "middle" },
      { id: "lb1", x: 572, y: 148, text: "store buffer（還沒寫進記憶體）", anchor: "middle" },
      { id: "lm", x: 340, y: 266, text: "記憶體", anchor: "middle" },
      { id: "r0", x: 205, y: 186, text: "P0 讀 flag[1] = F", anchor: "middle", cls: "warn" },
      { id: "r1", x: 475, y: 186, text: "P1 讀 flag[0] = F", anchor: "middle", cls: "warn" },
      { id: "res", x: 340, y: 40, text: "兩人都進臨界區", anchor: "middle", cls: "warn" },
    ];
    return { width: 680, height: 290, nodes, edges, labels };
  });
})();
