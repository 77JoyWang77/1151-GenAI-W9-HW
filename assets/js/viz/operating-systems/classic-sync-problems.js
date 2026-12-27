/* =====================================================================
   Classic Synchronization Problems（經典同步問題）主題的視覺化
   - sync-sim : 三個經典問題（bounded buffer、readers–writers、dining philosophers）
                的號誌模擬。自己輸入排程（例如 P1 P1 C1），或按「P1 走一步」逐步加；
                看每個 process 停在哪一行、block 在哪個號誌、號誌值與 queue、
                buffer／共享資料／餐桌的狀態；可切換正確版與錯誤版，
                「找死結」窮舉所有交錯，找出最短的死結排程
   - 靜態圖：csp-bb-buffer、csp-bb-deadlock、csp-rw-starve、csp-dp-cycle
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/classic-sync-problems.c 原封不動取出
  const CODES = {
    "bb-ok": [
      "void *producer(void *arg) {",
      "  int id = *(int *)arg;",
      "  for (int k = 0; k < ITEMS; k++) {",
      "    int item = produce_item(id, k);  /* 生產 item */",
      "    sem_wait(&empty);                /* 等空格：沒有空格就睡 */",
      "    sem_wait(&mutex);                /* 拿鎖 */",
      "    buffer[in] = item;               /* 放進 buffer */",
      "    in = (in + 1) % N;",
      "    sem_post(&mutex);                /* 放鎖 */",
      "    sem_post(&full);                 /* 多一格有東西 */",
      "  }",
      "  return NULL;",
      "}",
      "",
      "void *consumer(void *arg) {",
      "  int count = *(int *)arg;",
      "  for (int k = 0; k < count; k++) {",
      "    sem_wait(&full);                 /* 等有東西：buffer 空就睡 */",
      "    sem_wait(&mutex);                /* 拿鎖 */",
      "    int item = buffer[out];          /* 從 buffer 取出 */",
      "    out = (out + 1) % N;",
      "    sem_post(&mutex);                /* 放鎖 */",
      "    sem_post(&empty);                /* 多一個空格 */",
      "    pthread_mutex_lock(&sum_lock);",
      "    consume_item(item);              /* 消費 item */",
      "    pthread_mutex_unlock(&sum_lock);",
      "  }",
      "  return NULL;",
      "}"
    ],
    "bb-cons": [
      "void *producer(void *arg) {",
      "  int id = *(int *)arg;",
      "  for (int k = 0; k < ITEMS; k++) {",
      "    int item = produce_item(id, k);  /* 生產 item */",
      "    sem_wait(&empty);                /* 等空格：沒有空格就睡 */",
      "    sem_wait(&mutex);                /* 拿鎖 */",
      "    buffer[in] = item;               /* 放進 buffer */",
      "    in = (in + 1) % N;",
      "    sem_post(&mutex);                /* 放鎖 */",
      "    sem_post(&full);                 /* 多一格有東西 */",
      "  }",
      "  return NULL;",
      "}",
      "",
      "void *consumer_wrong(void *arg) {",
      "  int count = *(int *)arg;",
      "  for (int k = 0; k < count; k++) {",
      "    sem_wait(&mutex);                /* 錯：先拿鎖 */",
      "    sem_wait(&full);                 /* 拿著鎖去睡 */",
      "    int item = buffer[out];          /* 從 buffer 取出 */",
      "    out = (out + 1) % N;",
      "    sem_post(&mutex);                /* 放鎖 */",
      "    sem_post(&empty);                /* 多一個空格 */",
      "    consume_item(item);              /* 消費 item */",
      "  }",
      "  return NULL;",
      "}"
    ],
    "bb-prod": [
      "void *producer_wrong(void *arg) {",
      "  int id = *(int *)arg;",
      "  for (int k = 0; k < ITEMS; k++) {",
      "    int item = produce_item(id, k);  /* 生產 item */",
      "    sem_wait(&mutex);                /* 錯：先拿鎖 */",
      "    sem_wait(&empty);                /* 拿著鎖去睡 */",
      "    buffer[in] = item;               /* 放進 buffer */",
      "    in = (in + 1) % N;",
      "    sem_post(&mutex);                /* 放鎖 */",
      "    sem_post(&full);                 /* 多一格有東西 */",
      "  }",
      "  return NULL;",
      "}",
      "",
      "void *consumer(void *arg) {",
      "  int count = *(int *)arg;",
      "  for (int k = 0; k < count; k++) {",
      "    sem_wait(&full);                 /* 等有東西：buffer 空就睡 */",
      "    sem_wait(&mutex);                /* 拿鎖 */",
      "    int item = buffer[out];          /* 從 buffer 取出 */",
      "    out = (out + 1) % N;",
      "    sem_post(&mutex);                /* 放鎖 */",
      "    sem_post(&empty);                /* 多一個空格 */",
      "    pthread_mutex_lock(&sum_lock);",
      "    consume_item(item);              /* 消費 item */",
      "    pthread_mutex_unlock(&sum_lock);",
      "  }",
      "  return NULL;",
      "}"
    ],
    "rw1": [
      "void *reader(void *arg) {",
      "  (void)arg;",
      "  for (int k = 0; k < ROUNDS; k++) {",
      "    sem_wait(&mutex);                /* 保護 read_count */",
      "    read_count++;",
      "    if (read_count == 1)             /* 第一個 reader */",
      "      sem_wait(&rw_mutex);           /* 代表所有 reader 把 writer 擋在外面 */",
      "    sem_post(&mutex);",
      "    read_data();                     /* 讀資料：可以好幾個 reader 一起讀 */",
      "    sem_wait(&mutex);",
      "    read_count--;",
      "    if (read_count == 0)             /* 最後一個離開的 reader */",
      "      sem_post(&rw_mutex);           /* 放 writer 進來 */",
      "    sem_post(&mutex);",
      "  }",
      "  return NULL;",
      "}",
      "",
      "void *writer(void *arg) {",
      "  (void)arg;",
      "  for (int k = 0; k < ROUNDS; k++) {",
      "    sem_wait(&rw_mutex);             /* 一次只能一個 writer，而且不能有 reader */",
      "    write_data();                    /* 寫資料 */",
      "    sem_post(&rw_mutex);",
      "  }",
      "  return NULL;",
      "}"
    ],
    "rw2": [
      "void *reader2(void *arg) {",
      "  (void)arg;",
      "  for (int k = 0; k < ROUNDS; k++) {",
      "    sem_wait(&read_try);             /* writer 在等時這裡會被擋住 */",
      "    sem_wait(&mutex);",
      "    read_count++;",
      "    if (read_count == 1)",
      "      sem_wait(&rw_mutex);",
      "    sem_post(&mutex);",
      "    sem_post(&read_try);",
      "    read_data();                     /* 讀資料 */",
      "    sem_wait(&mutex);",
      "    read_count--;",
      "    if (read_count == 0)",
      "      sem_post(&rw_mutex);",
      "    sem_post(&mutex);",
      "  }",
      "  return NULL;",
      "}",
      "",
      "void *writer2(void *arg) {",
      "  (void)arg;",
      "  for (int k = 0; k < ROUNDS; k++) {",
      "    sem_wait(&w_mutex);",
      "    write_count++;",
      "    if (write_count == 1)            /* 第一個來的 writer */",
      "      sem_wait(&read_try);           /* 關門：新 reader 進不來 */",
      "    sem_post(&w_mutex);",
      "    sem_wait(&rw_mutex);             /* 等已經在讀的 reader 讀完 */",
      "    write_data();                    /* 寫資料 */",
      "    sem_post(&rw_mutex);",
      "    sem_wait(&w_mutex);",
      "    write_count--;",
      "    if (write_count == 0)            /* 最後一個 writer */",
      "      sem_post(&read_try);           /* 開門 */",
      "    sem_post(&w_mutex);",
      "  }",
      "  return NULL;",
      "}"
    ],
    "dp-naive": [
      "void *philosopher_naive(void *arg) {",
      "  int i = *(int *)arg;",
      "  int left = i, right = (i + 1) % PHIL;",
      "  for (int k = 0; k < MEALS; k++) {",
      "    /* 思考 */",
      "    sem_wait(&chop[left]);           /* 拿左邊 */",
      "    sem_wait(&chop[right]);          /* 拿右邊 */",
      "    eat(i);                          /* 吃飯 */",
      "    sem_post(&chop[left]);",
      "    sem_post(&chop[right]);",
      "  }",
      "  return NULL;",
      "}"
    ],
    "dp-room": [
      "void *philosopher_room(void *arg) {",
      "  int i = *(int *)arg;",
      "  int left = i, right = (i + 1) % PHIL;",
      "  for (int k = 0; k < MEALS; k++) {",
      "    /* 思考 */",
      "    sem_wait(&room);                 /* 上桌：已經 4 人就等 */",
      "    sem_wait(&chop[left]);           /* 拿左邊 */",
      "    sem_wait(&chop[right]);          /* 拿右邊 */",
      "    eat(i);                          /* 吃飯 */",
      "    sem_post(&chop[left]);",
      "    sem_post(&chop[right]);",
      "    sem_post(&room);                 /* 離桌 */",
      "  }",
      "  return NULL;",
      "}"
    ],
    "dp-asym": [
      "void *philosopher_asym(void *arg) {",
      "  int i = *(int *)arg;",
      "  int left = i, right = (i + 1) % PHIL;",
      "  int first = (i % 2 == 1) ? left : right;",
      "  int second = (i % 2 == 1) ? right : left;",
      "  for (int k = 0; k < MEALS; k++) {",
      "    /* 思考 */",
      "    sem_wait(&chop[first]);          /* 奇數號先拿左、偶數號先拿右 */",
      "    sem_wait(&chop[second]);",
      "    eat(i);                          /* 吃飯 */",
      "    sem_post(&chop[first]);",
      "    sem_post(&chop[second]);",
      "  }",
      "  return NULL;",
      "}"
    ]
  };
  /* CODES-END */

  const W = 860, MAXSTEP = 40, MAXSTATES = 150000;
  const PHIL = 5;

  /* ---------------- 問題與版本的定義 ----------------
     敘述 t：wait / signal / waitIf / signalIf（變數 v == k 時才做）/ inc / dec / act
     c：在右側程式碼裡依序找的字串（從函式開頭往下找），用來決定要高亮哪幾行 */
  const W_ = (s, c) => ({ t: "wait", s, c: c || [`sem_wait(&${s});`] });
  const S_ = (s, c) => ({ t: "signal", s, c: c || [`sem_post(&${s});`] });

  const BB_PROD = [
    { t: "act", a: "produce", x: "生產 item", c: ["produce_item(id, k);"] },
    W_("empty"), W_("mutex"),
    { t: "act", a: "put", x: "放進 buffer", c: ["buffer[in] = item;", "in = (in + 1) % N;"] },
    S_("mutex"), S_("full"),
  ];
  const BB_PROD_WRONG = [BB_PROD[0], W_("mutex"), W_("empty"), BB_PROD[3], BB_PROD[4], BB_PROD[5]];
  const BB_CONS = [
    W_("full"), W_("mutex"),
    { t: "act", a: "take", x: "從 buffer 取出", c: ["int item = buffer[out];", "out = (out + 1) % N;"] },
    S_("mutex"), S_("empty"),
    { t: "act", a: "consume", x: "消費 item", c: ["consume_item(item);"] },
  ];
  const BB_CONS_WRONG = [W_("mutex"), W_("full"), BB_CONS[2], BB_CONS[3], BB_CONS[4], BB_CONS[5]];

  const RC_INC = { t: "inc", v: "read_count", x: "read_count++", c: ["read_count++;"] };
  const RC_DEC = { t: "dec", v: "read_count", x: "read_count--", c: ["read_count--;"] };
  const RC_W = { t: "waitIf", v: "read_count", k: 1, s: "rw_mutex", x: "rc==1?wait(rw_mutex)", c: ["if (read_count == 1)", "sem_wait(&rw_mutex);"] };
  const RC_S = { t: "signalIf", v: "read_count", k: 0, s: "rw_mutex", x: "rc==0?signal(rw_mutex)", c: ["if (read_count == 0)", "sem_post(&rw_mutex);"] };
  const READ = { t: "act", a: "read", x: "讀資料", c: ["read_data();"] };
  const WRITE = { t: "act", a: "write", x: "寫資料", c: ["write_data();"] };
  const RW1_R = [W_("mutex"), RC_INC, RC_W, S_("mutex"), READ, W_("mutex"), RC_DEC, RC_S, S_("mutex")];
  const RW1_W = [W_("rw_mutex"), WRITE, S_("rw_mutex")];
  const RW2_R = [W_("read_try"), W_("mutex"), RC_INC, RC_W, S_("mutex"), S_("read_try"), READ, W_("mutex"), RC_DEC, RC_S, S_("mutex")];
  const RW2_W = [
    W_("w_mutex"), { t: "inc", v: "write_count", x: "write_count++", c: ["write_count++;"] },
    { t: "waitIf", v: "write_count", k: 1, s: "read_try", x: "wc==1?wait(read_try)", c: ["if (write_count == 1)", "sem_wait(&read_try);"] },
    S_("w_mutex"), W_("rw_mutex"), WRITE, S_("rw_mutex"),
    W_("w_mutex"), { t: "dec", v: "write_count", x: "write_count--", c: ["write_count--;"] },
    { t: "signalIf", v: "write_count", k: 0, s: "read_try", x: "wc==0?signal(read_try)", c: ["if (write_count == 0)", "sem_post(&read_try);"] },
    S_("w_mutex"),
  ];

  const THINK = { t: "act", a: "think", x: "思考", c: ["/* 思考 */"] };
  const EAT = { t: "act", a: "eat", x: "吃飯", c: ["eat(i);"] };
  const ch = (k) => `c[${k}]`;
  function dpProg(ver, i) {
    const L = i, R = (i + 1) % PHIL;
    if (ver === "dp-naive" || ver === "dp-room") {
      const p = [THINK];
      if (ver === "dp-room") p.push(W_("room"));
      p.push(W_(ch(L), ["sem_wait(&chop[left]);"]), W_(ch(R), ["sem_wait(&chop[right]);"]), EAT,
        S_(ch(L), ["sem_post(&chop[left]);"]), S_(ch(R), ["sem_post(&chop[right]);"]));
      if (ver === "dp-room") p.push(S_("room"));
      return p;
    }
    const first = i % 2 === 1 ? L : R, second = i % 2 === 1 ? R : L;
    return [THINK, W_(ch(first), ["sem_wait(&chop[first]);"]), W_(ch(second), ["sem_wait(&chop[second]);"]), EAT,
      S_(ch(first), ["sem_post(&chop[first]);"]), S_(ch(second), ["sem_post(&chop[second]);"])];
  }

  const VERSIONS = {
    bb: [["bb-ok", "正確版"], ["bb-cons", "錯誤版：consumer 先 wait(mutex)"], ["bb-prod", "錯誤版：producer 先 wait(mutex)"]],
    rw: [["rw1", "第一類：讀者優先"], ["rw2", "第二類：寫者優先"]],
    dp: [["dp-naive", "錯誤版：都先拿左邊"], ["dp-room", "解法：最多 4 人上桌"], ["dp-asym", "解法：奇偶不同順序"]],
  };
  const FN = { // 每個 process 的程式在哪個函式裡
    "bb-ok": ["producer", "consumer"], "bb-cons": ["producer", "consumer_wrong"], "bb-prod": ["producer_wrong", "consumer"],
    rw1: ["reader", "writer"], rw2: ["reader2", "writer2"],
    "dp-naive": ["philosopher_naive"], "dp-room": ["philosopher_room"], "dp-asym": ["philosopher_asym"],
  };

  function build(prob, ver, n) {
    const fn = FN[ver];
    let procs, sems, vars = {};
    if (prob === "bb") {
      const P = ver === "bb-prod" ? BB_PROD_WRONG : BB_PROD, C = ver === "bb-cons" ? BB_CONS_WRONG : BB_CONS;
      procs = [["P1", P, fn[0], "p"], ["P2", P, fn[0], "p"], ["C1", C, fn[1], "c"], ["C2", C, fn[1], "c"]];
      sems = [["mutex", 1, true], ["empty", n, false], ["full", 0, false]];
    } else if (prob === "rw") {
      const R = ver === "rw2" ? RW2_R : RW1_R, Wr = ver === "rw2" ? RW2_W : RW1_W;
      procs = [["R1", R, fn[0], "r"], ["R2", R, fn[0], "r"], ["W1", Wr, fn[1], "w"], ["W2", Wr, fn[1], "w"]];
      sems = [["rw_mutex", 1, true], ["mutex", 1, true]];
      vars.read_count = 0;
      if (ver === "rw2") { sems.push(["read_try", 1, true], ["w_mutex", 1, true]); vars.write_count = 0; }
    } else {
      procs = [];
      for (let i = 0; i < PHIL; i++) procs.push(["P" + i, dpProg(ver, i), fn[0], "f"]);
      sems = [];
      for (let k = 0; k < PHIL; k++) sems.push([ch(k), 1, true]);
      if (ver === "dp-room") sems.push(["room", PHIL - 1, false]);
    }
    const code = CODES[ver] || [];
    const M = {
      prob, ver, n, code, vars,
      sems: sems.map(([name, init, lock]) => ({ name, init, lock })),
      procs: procs.map(([name, prog, f, kind]) => ({ name, kind, prog: prog.map((x) => Object.assign({}, x)), lines: linesOf(code, f, prog) })),
    };
    M.semIdx = {};
    M.sems.forEach((s, k) => (M.semIdx[s.name] = k));
    return M;
  }
  /* 每條敘述要高亮的行號：從函式開頭往下依序找，同一個字串出現兩次（例如 reader 的兩個 wait(mutex)）也找得對 */
  function linesOf(code, f, prog) {
    let cur = code.findIndex((l) => l.startsWith(`void *${f}(void *arg)`));
    return prog.map((x) => x.c.map((sub) => {
      const k = code.findIndex((l, j) => j > cur && l.includes(sub));
      if (k >= 0) cur = k;
      return k + 1;
    }).filter((k) => k > 0));
  }

  /* ---------------- 狀態與一步執行 ---------------- */
  function init(M) {
    return {
      pc: M.procs.map(() => 0), st: M.procs.map(() => "ready"), since: M.procs.map(() => -1),
      val: M.sems.map((s) => s.init), q: M.sems.map(() => []), hold: M.sems.map(() => []),
      vars: Object.assign({}, M.vars),
      buf: Array(M.n || 0).fill(null), in: 0, out: 0, item: 0, hand: M.procs.map(() => null),
      done: M.procs.map(() => 0), step: 0, last: M.procs.map(() => -1),
    };
  }
  const copy = (s) => ({
    pc: s.pc.slice(), st: s.st.slice(), since: s.since.slice(), val: s.val.slice(), q: s.q.map((x) => x.slice()), hold: s.hold.map((x) => x.slice()),
    vars: Object.assign({}, s.vars), buf: s.buf.slice(), in: s.in, out: s.out, item: s.item, hand: s.hand.slice(), done: s.done.slice(), step: s.step, last: s.last.slice(),
  });
  /* 窮舉用的 key：item 編號、等待步數只影響顯示，不放進 key */
  const keyOf = (s) => [s.pc.join(","), s.st.map((x) => x[0]).join(""), s.val.join(","), s.q.map((x) => x.join(".")).join("/"),
    Object.values(s.vars).join(","), s.buf.map((x) => (x ? 1 : 0)).join(""), s.in, s.hand.map((x) => (x ? 1 : 0)).join("")].join("|");

  /* i 現在「在裡面」嗎（剛做完讀／寫／吃，還沒做下一條） */
  function inside(M, s, i) {
    if (s.st[i] !== "ready") return null;
    const prog = M.procs[i].prog, prev = prog[(s.pc[i] + prog.length - 1) % prog.length];
    if (s.pc[i] === 0) return null;
    return prev.t === "act" && (prev.a === "read" || prev.a === "write" || prev.a === "eat") ? prev.a : null;
  }

  function doWait(M, s, i, k, r) {
    r.sem = k; r.from = s.val[k];
    s.val[k]--;
    if (s.val[k] < 0) { s.q[k].push(i); s.st[i] = "blocked"; s.since[i] = s.step; r.kind = "block"; }
    else { if (M.sems[k].lock) s.hold[k].push(i); r.kind = "waitOk"; }
  }
  function doSignal(M, s, i, k, r) {
    r.sem = k; r.from = s.val[k];
    s.val[k]++;
    if (M.sems[k].lock) {
      const j = s.hold[k].indexOf(i);
      if (j >= 0) s.hold[k].splice(j, 1); else s.hold[k].shift(); // rw_mutex 可能由另一個 reader 放
    }
    if (s.val[k] <= 0 && s.q[k].length) {
      const w = s.q[k].shift();
      s.st[w] = "ready"; s.since[w] = -1; r.woke = w;
      if (M.sems[k].lock) s.hold[k].push(w);
      r.kind = "wake";
    } else r.kind = "signal";
  }

  function stepOf(M, s0, i) {
    if (s0.st[i] === "blocked") return { kind: "skip", t: s0 };
    const s = copy(s0), prog = M.procs[i].prog, idx = s.pc[i], x = prog[idx];
    const r = { idx, t: s };
    s.step++;
    s.last[i] = s.step;
    if (x.t === "wait") doWait(M, s, i, M.semIdx[x.s], r);
    else if (x.t === "signal") doSignal(M, s, i, M.semIdx[x.s], r);
    else if (x.t === "waitIf" || x.t === "signalIf") {
      r.cv = s.vars[x.v];
      if (s.vars[x.v] === x.k) { r.cond = true; (x.t === "waitIf" ? doWait : doSignal)(M, s, i, M.semIdx[x.s], r); }
      else { r.cond = false; r.kind = "condFalse"; }
    } else if (x.t === "inc" || x.t === "dec") { r.from = s.vars[x.v]; s.vars[x.v] += x.t === "inc" ? 1 : -1; r.kind = "var"; }
    else {
      r.kind = x.a;
      if (x.a === "produce") { s.item++; s.hand[i] = "#" + s.item; r.item = s.hand[i]; }
      else if (x.a === "put") { r.pos = s.in; r.item = s.hand[i]; s.buf[s.in] = s.hand[i]; s.hand[i] = null; s.in = (s.in + 1) % M.n; }
      else if (x.a === "take") { r.pos = s.out; s.hand[i] = s.buf[s.out]; r.item = s.hand[i]; s.buf[s.out] = null; s.out = (s.out + 1) % M.n; }
      else if (x.a === "consume") { r.item = s.hand[i]; s.hand[i] = null; s.done[i]++; }
      else if (x.a === "read" || x.a === "write" || x.a === "eat") s.done[i]++;
    }
    s.pc[i] = (idx + 1) % prog.length;
    r.wrap = s.pc[i] === 0;
    return r;
  }
  const allBlocked = (s) => s.st.every((x) => x === "blocked");

  /* 窮舉所有交錯（BFS），找最短的「全部 block」排程 */
  function findDeadlock(M) {
    const s0 = init(M), S = [s0], seen = new Map([[keyOf(s0), 0]]), par = [-1], mv = [-1];
    let cut = false;
    for (let u = 0; u < S.length; u++) {
      if (allBlocked(S[u])) {
        const p = []; for (let v = u; par[v] >= 0; v = par[v]) p.push(mv[v]);
        return { n: S.length, path: p.reverse(), cut };
      }
      for (let i = 0; i < M.procs.length; i++) {
        if (S[u].st[i] === "blocked") continue;
        const t = stepOf(M, S[u], i).t, k = keyOf(t);
        if (seen.has(k)) continue;
        if (S.length >= MAXSTATES) { cut = true; continue; }
        seen.set(k, S.length); S.push(t); par.push(u); mv.push(i);
      }
    }
    return { n: S.length, path: null, cut };
  }

  /* ---------------- 說明文字 ---------------- */
  const vstr = (v) => (v < 0 ? "−" + -v : String(v));
  function semWhy(M, s, k, ok) {
    const nm = M.sems[k].name, h = s.hold[k].map((p) => M.procs[p].name).join("、");
    const at = h ? `在 ${h} 手上` : "被拿走了";
    if (nm === "empty") return ok ? "還有空格可以放" : "buffer 滿了，沒有空格";
    if (nm === "full") return ok ? "buffer 裡有東西可以拿" : "buffer 是空的，沒東西可拿";
    if (nm === "mutex") return ok ? (M.prob === "bb" ? "拿到 buffer 的鎖" : "拿到保護 read_count 的鎖") : `鎖${at}`;
    if (nm === "w_mutex") return ok ? "拿到保護 write_count 的鎖" : `鎖${at}`;
    if (nm === "rw_mutex") return ok ? "沒有 writer 在寫、也沒有 reader 群佔著，拿到共享資料" : `共享資料${at}（${M.procs[s.hold[k][0]] && M.procs[s.hold[k][0]].kind === "r" ? "reader 群正在讀" : "writer 正在寫"}）`;
    if (nm === "read_try") return ok ? "沒有 writer 在排隊，門是開的" : "有 writer 在等或在寫，門已經關上";
    if (nm === "room") return ok ? "桌上還有位子" : `桌上已經坐了 ${PHIL - 1} 人`;
    return ok ? `筷子 ${nm} 沒人用，拿起來` : `筷子 ${nm} ${at}`;
  }
  function heldBy(M, s, i) {
    return M.sems.map((x, k) => (s.hold[k].includes(i) ? x.name : null)).filter(Boolean);
  }
  function why(M, before, i, r) {
    const P = M.procs[i].name, s = r.t, nm = (k) => M.sems[k].name;
    const x = M.procs[i].prog[r.idx];
    let c = "";
    const waitTxt = () => {
      if (r.kind === "waitOk") return `wait(${nm(r.sem)})：${nm(r.sem)} 從 ${vstr(r.from)} 減成 ${vstr(r.from - 1)} ≥ 0，${semWhy(M, before, r.sem, true)}，繼續往下。`;
      const h = heldBy(M, s, i);
      return `wait(${nm(r.sem)})：${nm(r.sem)} 從 ${vstr(r.from)} 減成 ${vstr(r.from - 1)} &lt; 0，${semWhy(M, before, r.sem, false)}。${P} 排進 ${nm(r.sem)} 的 queue 並 block。`
        + (h.length ? ` <b>注意 ${P} 手上還拿著 ${h.join("、")}</b>，睡著了也不會放。` : "");
    };
    const sigTxt = () => r.kind === "wake"
      ? `signal(${nm(r.sem)})：${nm(r.sem)} 從 ${vstr(r.from)} 加成 ${vstr(r.from + 1)} ≤ 0，表示有人在等，叫醒 queue 最前面的 ${M.procs[r.woke].name}（它的 wait 就此完成，回到 ready）。`
      : `signal(${nm(r.sem)})：${nm(r.sem)} 從 ${vstr(r.from)} 加成 ${vstr(r.from + 1)}，沒有人在等。`;
    switch (r.kind) {
      case "waitOk": case "block": c = x.t === "waitIf" ? `${x.v} = ${r.cv}，${x.v === "read_count" ? "是第一個 reader，要代表所有 reader" : "是第一個 writer，要代表所有 writer"} ${waitTxt()}` : waitTxt(); break;
      case "signal": case "wake": c = x.t === "signalIf" ? `${x.v} = 0，${x.v === "read_count" ? "最後一個離開的 reader 負責" : "最後一個 writer 負責開門"} ${sigTxt()}` : sigTxt(); break;
      case "condFalse":
        c = x.t === "waitIf"
          ? `${x.v} = ${r.cv} ≠ 1，${x.v === "read_count" ? "前面已經有 reader 在讀（rw_mutex 由 reader 群拿著），直接進去，不用 wait(rw_mutex)" : "前面已經有 writer 關上門了，不用再 wait(read_try)"}。`
          : `${x.v} = ${r.cv} ≠ 0，${x.v === "read_count" ? "還有 reader 在讀，不放 rw_mutex" : "還有 writer 在等，門繼續關著"}。`;
        break;
      case "var": c = `${x.v} 從 ${r.from} 變成 ${s.vars[x.v]}（${x.v === "read_count" ? "mutex" : "w_mutex"} 保護著，不會被插隊）。`; break;
      case "produce": c = `生產了 ${r.item}，還沒放進 buffer。`; break;
      case "put": c = `把 ${r.item} 放進 buffer[${r.pos}]，in 移到 ${s.in}。`; break;
      case "take": c = `從 buffer[${r.pos}] 取出 ${r.item}，out 移到 ${s.out}。`; break;
      case "consume": c = `消費 ${r.item}（不用拿著鎖做，讓別人早點進 buffer）。`; break;
      case "read": { const k = M.procs.filter((_, j) => inside(M, s, j) === "read").length; c = `開始讀資料，目前共 ${k} 個 reader 一起在讀。`; break; }
      case "write": c = "開始寫資料：此時沒有其他 writer，也沒有 reader 在讀。"; break;
      case "think": c = "思考完，餓了，準備拿筷子。"; break;
      case "eat": { const L = i, R = (i + 1) % PHIL; c = `拿到 ${ch(L)}、${ch(R)} 兩支筷子，開始吃飯（第 ${s.done[i]} 次）。左右鄰居 P${(i + PHIL - 1) % PHIL}、P${R} 這時不可能在吃。`; break; }
    }
    return `${P} ${c}${r.wrap ? " 做完一輪，回到開頭（do … while (TRUE)）。" : ""}`;
  }

  function summary(M, s) {
    const names = (f) => M.procs.map((p, i) => (f(i) ? p.name : null)).filter(Boolean);
    if (allBlocked(s)) {
      const who = M.procs.map((p, i) => {
        const k = s.q.findIndex((q) => q.includes(i)), h = s.hold[k].map((j) => M.procs[j].name);
        return `${p.name} 等 ${M.sems[k].name}${h.length ? `（在 ${h.join("、")} 手上）` : ""}`;
      }).join("、");
      return `${iconHTML("alert")} <b>死結</b>：${who}。所有 process 都 block 了，沒有人能 signal 叫醒別人，會永遠卡住。`;
    }
    let t = "";
    if (M.prob === "bb") t = `已生產 ${s.item} 個、消費 ${s.done[2] + s.done[3]} 個，buffer 裡有 ${s.buf.filter(Boolean).length} 個；empty = ${vstr(s.val[1])}、full = ${vstr(s.val[2])}${s.val[1] < 0 || s.val[2] < 0 ? "（負值 = 在等的人數）" : ""}。`;
    else if (M.prob === "rw") t = `R1、R2 共讀了 ${s.done[0] + s.done[1]} 次，W1、W2 共寫了 ${s.done[2] + s.done[3]} 次。`;
    else t = `每人吃了 ${s.done.join("、")} 次。`;
    const long = M.procs.map((p, i) => (s.st[i] === "blocked" && s.step - s.since[i] >= 12 ? i : -1)).filter((i) => i >= 0);
    if (long.length) {
      const i = long[0], k = s.q.findIndex((q) => q.includes(i));
      t += ` ${iconHTML("alert")} ${M.procs[i].name} 已經在 ${M.sems[k].name} 上等了 ${s.step - s.since[i]} 步，其他人卻一直有進展——只要 ${names((j) => j !== i && s.last[j] > s.since[i]).join("、")} 繼續這樣接力，${M.procs[i].name} 永遠等不到：<b>starvation</b>（不是死結，因為系統還在動）。`;
    }
    return t;
  }

  /* ---------------- 畫面 ---------------- */
  function layout(M) {
    const n = M.procs.length, colW = W / n, len = Math.max(...M.procs.map((p) => p.prog.length));
    const H0 = 104, Y0 = H0 + 58, DY = 32;
    const bottom = Y0 + len * DY + 18;
    const extra = M.prob === "bb" ? 250 : M.prob === "rw" ? (M.sems.length > 3 ? 236 : 176) : 330;
    return { n, colW, X: M.procs.map((_, i) => colW * (i + 0.5)), BW: Math.min(208, colW - 8), H0, Y0, DY, bottom, H: bottom + extra };
  }

  function frame(M, s, sched, cur, caption, line, opt = {}) {
    const L = layout(M), nodes = [], labels = [], edges = [], pointers = [];
    const dead = allBlocked(s);
    // 排程列
    labels.push({ id: "schh", x: 16, y: 16, text: sched.length ? "排程" : "排程（還沒有）", anchor: "start", cls: "title" });
    sched.forEach((p, k) => {
      const row = Math.floor(k / 26), col = k % 26;
      nodes.push({ id: "c" + k, label: M.procs[p].name, x: 30 + col * 32, y: 44 + row * 30, shape: "box", w: 28, h: 22, state: k === cur ? "compare" : k < cur ? "visited" : "muted" });
    });
    // 每個 process 一欄
    M.procs.forEach((p, i) => {
      const x = L.X[i], ins = inside(M, s, i), blocked = s.st[i] === "blocked";
      const k = blocked ? s.q.findIndex((q) => q.includes(i)) : -1;
      labels.push({ id: "h" + i, x, y: L.H0, text: p.name, cls: "title" });
      let st = ins ? { read: "正在讀", write: "正在寫", eat: "正在吃" }[ins] : "ready";
      if (blocked) st = `blocked：${M.sems[k].name}（${s.step - s.since[i] ? `等 ${s.step - s.since[i]} 步` : "剛開始"}）`;
      else if (s.hand[i]) st += `｜手上 ${s.hand[i]}`;
      labels.push({ id: "hs" + i, x, y: L.H0 + 24, text: st, cls: blocked ? "warn" : ins ? "ok" : "" });
      p.prog.forEach((ins_, j) => {
        let state = "default";
        const last = (s.pc[i] + p.prog.length - 1) % p.prog.length;
        if (blocked) state = j === last ? (dead ? "removed" : "active") : j < last ? "visited" : "default";
        else if (j === s.pc[i]) state = "compare";
        else if (j < s.pc[i]) state = j === last && ins ? "found" : "visited";
        if (opt.proc === i && opt.idx === j && state === "visited") state = "new";
        const label = ins_.t === "wait" ? `wait(${ins_.s})` : ins_.t === "signal" ? `signal(${ins_.s})` : ins_.x;
        nodes.push({ id: `s${i}_${j}`, label, x, y: L.Y0 + j * L.DY, shape: "box", w: L.BW, h: 26, state });
      });
    });
    const semBox = (k, cx, cy, w) => {
      nodes.push({ id: "v" + k, label: `${M.sems[k].name} = ${vstr(s.val[k])}`, x: cx + w / 2, y: cy, shape: "box", w, h: 32, state: opt.sem === k ? "new" : "default" });
      if (!s.q[k].length) labels.push({ id: "qe" + k, x: cx + w + 12, y: cy, text: "queue 空", anchor: "start" });
      s.q[k].forEach((p, j) => nodes.push({ id: "q" + p, label: M.procs[p].name, x: cx + w + 26 + j * 36, y: cy, r: 15, state: dead ? "removed" : "active" }));
    };
    const top = L.bottom;
    if (M.prob === "bb") {
      labels.push({ id: "semh", x: 16, y: top + 6, text: "號誌（負值 = queue 裡等待的人數）", anchor: "start", cls: "strong" });
      M.sems.forEach((_, k) => semBox(k, 16 + k * 286, top + 46, 128));
      labels.push({ id: "bufh", x: 16, y: top + 104, text: `buffer（${M.n} 格，空格顯示編號）`, anchor: "start", cls: "strong" });
      s.buf.forEach((v, j) => nodes.push({ id: "b" + j, label: v || `[${j}]`, x: 330 + j * 70, y: top + 166, shape: "box", w: 60, h: 38, state: v ? (opt.pos === j ? "new" : "found") : "ghost" }));
      pointers.push({ id: "pin", label: "in", target: "b" + s.in, dir: "up", state: "compare" });
      pointers.push({ id: "pout", label: "out", target: "b" + s.out, dir: "down", state: "active" });
    } else if (M.prob === "rw") {
      labels.push({ id: "semh", x: 16, y: top + 6, text: "號誌（負值 = queue 裡等待的人數）", anchor: "start", cls: "strong" });
      M.sems.forEach((_, k) => semBox(k, 16 + (k % 2) * 430, top + 46 + Math.floor(k / 2) * 58, 170));
      const vy = top + 46 + Math.ceil(M.sems.length / 2) * 58;
      Object.keys(s.vars).forEach((v, j) => nodes.push({ id: "var" + v, label: `${v} = ${s.vars[v]}`, x: 16 + 90 + j * 220, y: vy, shape: "box", w: 180, h: 32, state: opt.v === v ? "new" : "default" }));
      const rd = M.procs.map((p, i) => (inside(M, s, i) === "read" ? p.name : null)).filter(Boolean);
      const wr = M.procs.map((p, i) => (inside(M, s, i) === "write" ? p.name : null)).filter(Boolean);
      const bad = wr.length > 1 || (wr.length && rd.length);
      const txt = bad ? `違反互斥：${wr.concat(rd).join("、")}` : wr.length ? `${wr[0]} 正在寫` : rd.length ? `${rd.join("、")} 正在讀` : "沒有人在用";
      nodes.push({ id: "data", label: `共享資料：${txt}`, x: 650, y: vy, shape: "box", w: 380, h: 32, state: bad ? "removed" : wr.length || rd.length ? "found" : "default" });
    } else {
      const cx = W / 2 + (M.semIdx.room != null ? 110 : 0), cy = top + 160, R = 108, r2 = 62;
      labels.push({ id: "tabh", x: 16, y: top + 6, text: "餐桌：Pi 的左邊是 c[i]、右邊是 c[i+1]", anchor: "start", cls: "strong" });
      for (let i = 0; i < PHIL; i++) {
        const a = (-90 + i * 72) * Math.PI / 180, b = (-90 + i * 72 - 36) * Math.PI / 180;
        const blocked = s.st[i] === "blocked", ins = inside(M, s, i);
        nodes.push({ id: "ph" + i, label: "P" + i, x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), r: 22, state: blocked ? (dead ? "removed" : "active") : ins ? "found" : "default" });
        const ck = M.semIdx[ch(i)];
        nodes.push({ id: "ck" + i, label: "c" + i, x: cx + r2 * Math.cos(b), y: cy + r2 * Math.sin(b), shape: "box", w: 34, h: 24, state: s.hold[ck].length ? "active" : "default" });
        const lx = cx + (R + 46) * Math.cos(a), ly = cy + (R + 38) * Math.sin(a);
        labels.push({ id: "pl" + i, x: lx, y: ly, text: blocked ? `等 ${M.sems[s.q.findIndex((q) => q.includes(i))].name}` : ins ? "吃飯中" : s.pc[i] === 0 ? "思考" : "餓了", cls: blocked ? "warn" : ins ? "ok" : "" });
      }
      for (let k = 0; k < PHIL; k++) {
        const ck = M.semIdx[ch(k)];
        s.hold[ck].forEach((p) => edges.push({ from: "ck" + k, to: "ph" + p, directed: true, state: "active" }));
        s.q[ck].forEach((p) => edges.push({ from: "ph" + p, to: "ck" + k, directed: true, dashed: true, state: dead ? "removed" : "compare" }));
      }
      labels.push({ id: "legd", x: W - 16, y: top + 6, text: "實線箭頭：拿著　虛線箭頭：在等", anchor: "end" });
      if (M.semIdx.room != null) {
        labels.push({ id: "roomh", x: 16, y: top + 70, text: "上桌名額", anchor: "start", cls: "strong" });
        semBox(M.semIdx.room, 16, top + 106, 110);
      }
    }
    labels.push({ id: "status", x: W / 2, y: L.H - 18, text: dead ? "死結：所有 process 都 block" : "", cls: "warn" });
    return { nodes, edges, pointers, labels, caption, line };
  }

  /* ---------------- 情境 ---------------- */
  const rep = (t, n) => Array(n).fill(t).join(" ");
  const PRESETS = {
    "bb-wake": { name: "生產者消費者：consumer 先來", prob: "bb", ver: "bb-ok", n: 2, order: `C1 ${rep("P1", 6)} ${rep("C1", 5)}` },
    "bb-full": { name: "生產者消費者：buffer 滿了", prob: "bb", ver: "bb-ok", n: 1, order: `${rep("P1", 6)} ${rep("P2", 2)} ${rep("C1", 5)} ${rep("P2", 4)} C1` },
    "bb-cons": { name: "錯誤版：consumer 先拿鎖 → 死結", prob: "bb", ver: "bb-cons", n: 2, order: "C1 C1 P1 P1 P1 P2 P2 P2 C2" },
    "bb-prod": { name: "錯誤版：producer 先拿鎖 → 死結", prob: "bb", ver: "bb-prod", n: 1, order: `${rep("P1", 6)} P1 P1 P1 C1 C1 P2 P2 C2` },
    "rw1-share": { name: "讀者寫者第一類：多人一起讀", prob: "rw", ver: "rw1", order: `${rep("R1", 5)} ${rep("R2", 5)} W1 ${rep("R1", 4)} ${rep("R2", 4)} W1 W1` },
    "rw1-starve": { name: "第一類：writer 飢餓", prob: "rw", ver: "rw1", order: `${rep("R1", 5)} W1 ${rep("R2", 5)} ${rep("R1", 4)} ${rep("R1", 5)} ${rep("R2", 4)} ${rep("R2", 5)} ${rep("R1", 4)} ${rep("R1", 5)}` },
    "rw2-close": { name: "讀者寫者第二類：writer 來了就關門", prob: "rw", ver: "rw2", order: `${rep("R1", 7)} ${rep("W1", 5)} R2 ${rep("R1", 4)} ${rep("W1", 6)} ${rep("R2", 6)}` },
    "rw2-starve": { name: "第二類：reader 飢餓", prob: "rw", ver: "rw2", order: `${rep("W1", 6)} R1 ${rep("W2", 5)} ${rep("W1", 5)} ${rep("W1", 5)} ${rep("W2", 6)} ${rep("W2", 5)}` },
    "dp-naive": { name: "哲學家：都先拿左邊 → 死結", prob: "dp", ver: "dp-naive", order: "P0 P0 P1 P1 P2 P2 P3 P3 P4 P4 P0 P1 P2 P3 P4" },
    "dp-room": { name: "哲學家：最多 4 人上桌", prob: "dp", ver: "dp-room", order: `${rep("P0", 3)} ${rep("P1", 3)} ${rep("P2", 3)} ${rep("P3", 3)} P4 P4 P0 P1 P2 P3 P3` },
    "dp-asym": { name: "哲學家：奇偶不同順序", prob: "dp", ver: "dp-asym", order: "P0 P0 P1 P1 P2 P2 P3 P3 P4 P4 P0 P2 P4 P2 P4" },
  };

  register("sync-sim", function (root) {
    const player = new Player(root, {
      title: "Classic Synchronization Problems 經典同步問題模擬",
      width: W, height: 640, wide: true,
      code: CODES["bb-ok"],
      legend: [["compare", "下一條要執行"], ["new", "剛執行／剛改變"], ["visited", "這一輪已執行"], ["active", "block 在這裡／拿著"], ["found", "在臨界區（讀、寫、吃）"], ["removed", "死結"]],
    });
    let preset = "bb-wake", prob = "bb", ver = "bb-ok";

    const mkSel = (label, opts, val) => {
      const el = document.createElement("select");
      el.className = "vinput";
      el.setAttribute("aria-label", label);
      el.value = val;
      player.toolbar.appendChild(el);
      setOpts(el, opts, val);
      return el;
    };
    function setOpts(el, opts, val) {
      el.innerHTML = "";
      opts.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; el.appendChild(o); });
      el.value = val;
    }
    const selP = mkSel("情境", Object.keys(PRESETS).map((k) => [k, PRESETS[k].name]), preset);
    const selV = mkSel("版本", VERSIONS.bb, ver);
    const inN = ui.input(player, { value: "2", width: 120, placeholder: "buffer 格數 1～5" });
    inN.setAttribute("aria-label", "buffer 格數");
    const inO = ui.input(player, { value: PRESETS[preset].order, width: 270, placeholder: "排程，例 P1 P1 C1" });
    inO.setAttribute("aria-label", "排程");

    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const errFrame = (msg) => { player.resize(W, 200); return { nodes: [], labels: [{ id: "e", x: W / 2, y: 100, text: "輸入有誤", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null }; };

    function model() {
      let n = 0;
      if (prob === "bb") {
        n = ui.int(inN, { min: 1, max: 5 });
        if (n === null) { player.load([errFrame("buffer 格數要是 1～5 的整數（畫面最多放 5 格）。")]); return null; }
      }
      return build(prob, ver, n);
    }
    function order(M) {
      const toks = inO.value.trim().split(/[\s,，、]+/).filter(Boolean);
      if (toks.length > MAXSTEP) { flash(inO); player.load([errFrame(`排程有 ${toks.length} 步，最多 ${MAXSTEP} 步（畫面放不下）。`)]); return null; }
      const out = [];
      for (const t of toks) {
        const i = M.procs.findIndex((p) => p.name.toLowerCase() === t.toLowerCase());
        if (i < 0) { flash(inO); player.load([errFrame(`看不懂「${esc(t)}」。這個問題的 process 是 ${M.procs.map((p) => p.name).join("、")}，排程用空白隔開，例如 ${M.procs[0].name} ${M.procs[0].name} ${M.procs[M.procs.length - 1].name}。`)]); return null; }
        out.push(i);
      }
      return out;
    }

    function run(M, sched, head) {
      player.setCode(M.code);
      const L = layout(M);
      player.resize(W, L.H);
      const r = new Recorder();
      let s = init(M);
      const verName = VERSIONS[M.prob].find((v) => v[0] === M.ver)[1];
      const first = head || `${verName}：${M.prob === "bb" ? `buffer ${M.n} 格，` : ""}號誌初值 ${M.sems.map((x) => `${x.name} = ${x.init}`).join("、")}。`;
      r.push(frame(M, s, sched, -1, `${first}${sched.length ? ` 接下來依序由 ${sched.map((p) => M.procs[p].name).join(" ")} 各執行一條敘述。` : " 用「P1 走一步」這類按鈕一步一步加，或在排程欄輸入。"}`, null));
      sched.forEach((p, k) => {
        const before = s, res = stepOf(M, s, p);
        if (res.kind === "skip") {
          const q = s.q.findIndex((x) => x.includes(p));
          r.push(frame(M, s, sched, k, `第 ${k + 1} 步：指定 ${M.procs[p].name}，但它被 block 在 ${M.sems[q].name} 的 queue（已等 ${s.step - s.since[p]} 步），不在 ready queue，排程器不會選它；這一步略過。`, null));
          return;
        }
        s = res.t;
        const x = M.procs[p].prog[res.idx];
        r.push(frame(M, s, sched, k, `第 ${k + 1} 步：${why(M, before, p, res)}`, M.procs[p].lines[res.idx],
          { proc: p, idx: res.idx, sem: res.sem, pos: res.kind === "put" ? res.pos : -1, v: x.v }));
        if (allBlocked(s) && k < sched.length - 1) return;
      });
      r.push(frame(M, s, sched, sched.length, summary(M, s) || "這個排程走完了。", null));
      return r.frames;
    }
    function go(start) {
      const M = model(); if (!M) return;
      const o = order(M); if (!o) return;
      const f = run(M, o);
      player.load(f, { autoplay: false, start: start === "end" ? f.length - 1 : 0 });
    }

    const stepBtns = [];
    function relabel() {
      const M = build(prob, ver, 1);
      stepBtns.forEach((b, i) => {
        b.hidden = i >= M.procs.length;
        if (i < M.procs.length) b.textContent = `${M.procs[i].name} 走一步`;
      });
      inN.hidden = prob !== "bb";
    }
    selP.addEventListener("change", () => {
      preset = selP.value;
      const p = PRESETS[preset];
      prob = p.prob; ver = p.ver;
      setOpts(selV, VERSIONS[prob], ver);
      if (p.n) inN.value = String(p.n);
      inO.value = p.order;
      relabel(); go();
    });
    selV.addEventListener("change", () => { ver = selV.value; relabel(); go(); });
    ui.button(player, "執行", () => go());
    for (let i = 0; i < PHIL; i++) {
      stepBtns.push(ui.button(player, `P${i} 走一步`, () => {
        const M = model(); if (!M) return;
        const o = order(M); if (!o) return;
        if (o.length >= MAXSTEP) { flash(inO); player.load([errFrame(`已經 ${MAXSTEP} 步了，畫面放不下；按「清空」重來。`)]); return; }
        o.push(i);
        inO.value = o.map((k) => M.procs[k].name).join(" ");
        go("end");
      }, "ghost"));
    }
    ui.button(player, "清空", () => { inO.value = ""; go(); }, "ghost");
    ui.button(player, "找死結", () => {
      const M = model(); if (!M) return;
      const ex = findDeadlock(M);
      const cut = ex.cut ? `（狀態超過 ${MAXSTATES} 個，只搜尋了一部分）` : "";
      if (!ex.path) {
        inO.value = "";
        const f = run(M, [], `窮舉 ${ex.n} 個可達狀態${cut}：不管怎麼排，都不會走到「所有 process 一起 block」，這個版本不會死結。${M.prob === "rw" ? "（但不會死結不代表不會飢餓，試試「飢餓」情境。）" : ""}`);
        player.load(f.slice(0, 1), { autoplay: false });
        return;
      }
      inO.value = ex.path.map((k) => M.procs[k].name).join(" ");
      player.load(run(M, ex.path, `窮舉 ${ex.n} 個狀態${cut}，最短的死結排程是 ${inO.value}（${ex.path.length} 步）。`));
    });

    relabel();
    const demo = run(build(prob, ver, 2), order(build(prob, ver, 2)));
    demo[0].caption = iconHTML("play") + " 按播放看示範：consumer 先到，buffer 是空的，C1 睡在 full 上，等 P1 放進東西後被叫醒。也可以換情境、版本，或自己輸入排程。";
    player.load(demo, { autoplay: false });
  });

  /* ---------------- 靜態圖 ---------------- */
  figure("csp-bb-buffer", () => {
    const nodes = [], labels = [], pointers = [];
    const items = ["", "#5", "#6", ""];
    items.forEach((v, j) => nodes.push({ id: "b" + j, label: v, x: 120 + j * 76, y: 120, shape: "box", w: 64, h: 42, state: v ? "found" : "ghost", sub: `[${j}]` }));
    pointers.push({ id: "out", label: "out", target: "b1", dir: "up", state: "active" });
    pointers.push({ id: "in", label: "in", target: "b3", dir: "up", state: "compare" });
    labels.push({ id: "t", x: 234, y: 26, text: "buffer：N = 4 格，有 2 格放了東西", cls: "strong" });
    nodes.push({ id: "e", label: "empty = 2", x: 560, y: 70, shape: "box", w: 150, h: 34 });
    nodes.push({ id: "f", label: "full = 2", x: 560, y: 120, shape: "box", w: 150, h: 34, state: "found" });
    nodes.push({ id: "m", label: "mutex = 1", x: 560, y: 170, shape: "box", w: 150, h: 34 });
    labels.push({ id: "el", x: 560, y: 210, text: "empty + full = N（沒人在操作時）" });
    labels.push({ id: "e2", x: 650, y: 70, text: "空格數", anchor: "start" });
    labels.push({ id: "f2", x: 650, y: 120, text: "有東西的格數", anchor: "start" });
    labels.push({ id: "m2", x: 650, y: 170, text: "1 = 沒人在改", anchor: "start" });
    labels.push({ id: "w", x: 234, y: 214, text: "producer 放在 in、consumer 從 out 拿，到底就繞回 0" });
    return { width: 760, height: 240, nodes, labels, pointers };
  });

  figure("csp-bb-deadlock", () => ({
    width: 700, height: 250,
    nodes: [
      { id: "C", label: "C1", x: 140, y: 130, r: 28, state: "removed" },
      { id: "P", label: "P1", x: 560, y: 130, r: 28, state: "removed" },
      { id: "m", label: "mutex = −1", x: 350, y: 60, shape: "box", w: 150, h: 36, state: "active" },
      { id: "f", label: "full = −1", x: 350, y: 200, shape: "box", w: 150, h: 36, state: "active" },
    ],
    edges: [
      { from: "m", to: "C", directed: true, state: "active" },
      { from: "C", to: "f", directed: true, dashed: true, state: "removed" },
      { from: "P", to: "m", directed: true, dashed: true, state: "removed" },
    ],
    labels: [
      { id: "l1", x: 205, y: 72, text: "C1 拿著 mutex", anchor: "middle" },
      { id: "l2", x: 205, y: 196, text: "C1 睡在 full 上", anchor: "middle" },
      { id: "l3", x: 498, y: 72, text: "P1 等 mutex", anchor: "middle" },
      { id: "l4", x: 590, y: 200, text: "能 signal(full) 的只有 producer", anchor: "middle", cls: "warn" },
      { id: "l5", x: 590, y: 224, text: "但 producer 拿不到 mutex", anchor: "middle", cls: "warn" },
    ],
  }));

  figure("csp-rw-starve", () => {
    const nodes = [], labels = [], X = (t) => 120 + t * 46;
    labels.push({ id: "ax", x: 400, y: 20, text: "時間 →（第一類 readers-writers）", cls: "strong" });
    [["R1", 50], ["R2", 100], ["W1", 150]].forEach(([n, y]) => labels.push({ id: "lab" + n, x: 60, y, text: n, cls: "title" }));
    const bar = (id, t0, t1, y, label, state) => nodes.push({ id, label, x: (X(t0) + X(t1)) / 2, y, shape: "box", w: X(t1) - X(t0) - 4, h: 30, state });
    bar("r1a", 0, 4, 50, "讀", "found"); bar("r1b", 6, 10, 50, "讀", "found"); bar("r1c", 12, 13, 50, "讀…", "found");
    bar("r2a", 3, 7, 100, "讀", "found"); bar("r2b", 9, 13, 100, "讀…", "found");
    bar("w1", 1, 13, 150, "W1 等 rw_mutex：read_count 從來沒有回到 0", "active");
    labels.push({ id: "n1", x: 400, y: 196, text: "R1、R2 輪流接力，任何時刻至少一個 reader 在讀 → rw_mutex 一直由 reader 群拿著", anchor: "middle" });
    labels.push({ id: "n2", x: 400, y: 220, text: "writer starvation：系統一直有進展（不是死結），但 W1 永遠輪不到", anchor: "middle", cls: "warn" });
    return { width: 800, height: 240, nodes, labels };
  });

  figure("csp-dp-cycle", () => {
    const nodes = [], edges = [], labels = [], cx = 230, cy = 150, R = 105, r2 = 60;
    for (let i = 0; i < PHIL; i++) {
      const a = (-90 + i * 72) * Math.PI / 180, b = (-90 + i * 72 - 36) * Math.PI / 180;
      nodes.push({ id: "p" + i, label: "P" + i, x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), r: 22, state: "removed" });
      nodes.push({ id: "c" + i, label: "c" + i, x: cx + r2 * Math.cos(b), y: cy + r2 * Math.sin(b), shape: "box", w: 34, h: 24, state: "active" });
    }
    for (let i = 0; i < PHIL; i++) {
      edges.push({ from: "c" + i, to: "p" + i, directed: true, state: "active" });
      edges.push({ from: "p" + i, to: "c" + ((i + 1) % PHIL), directed: true, dashed: true, state: "removed" });
    }
    labels.push({ id: "t1", x: 400, y: 90, text: "每人都拿著左邊 c[i]（實線）", anchor: "start" });
    labels.push({ id: "t2", x: 400, y: 120, text: "都在等右邊 c[i+1]（虛線）", anchor: "start" });
    labels.push({ id: "t3", x: 400, y: 150, text: "P0 → c1 → P1 → c2 → … → P4 → c0 → P0", anchor: "start", cls: "strong" });
    labels.push({ id: "t4", x: 400, y: 180, text: "circular wait：5 個號誌都是 −1，沒有人能吃", anchor: "start", cls: "warn" });
    return { width: 800, height: 290, nodes, edges, labels };
  });
})();
