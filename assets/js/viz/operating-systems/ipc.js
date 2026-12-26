/* =====================================================================
   Interprocess Communication（行程間通訊）主題的視覺化
   - ipc-bounded-buffer : 共享記憶體上的 bounded buffer。輸入 BUFFER_SIZE 與 P／C 操作序列，
                          逐步看 in、out 怎麼繞圈、滿和空怎麼判斷；可切換 in/out 版（最多 N−1 個）
                          與 count 版，並示範 count++／count-- 交錯造成的 race condition
   - ipc-pipe           : pipe() → fork() → 各自 close 用不到的一端 → 寫入、讀出、EOF，
                          逐步看父子行程的 fd 表與 pipe 兩端被幾個 fd 開著
   - 靜態圖：ipc-models、ipc-circular-buffer、ipc-mailbox、ipc-pipe-fd、ipc-rpc
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/ipc.c 原封不動取出
  const CODE_BUF = [
    "void producer(int next_produced) {",
    "  while (((sh->in + 1) % BUFFER_SIZE) == sh->out)",
    "    ;                           /* 滿了：什麼都不做，一直等 */",
    "  sh->buffer[sh->in] = next_produced;",
    "  sh->in = (sh->in + 1) % BUFFER_SIZE;",
    "}",
    "",
    "int consumer(void) {",
    "  while (sh->in == sh->out)",
    "    ;                           /* 空了：什麼都不做，一直等 */",
    "  int next_consumed = sh->buffer[sh->out];",
    "  sh->out = (sh->out + 1) % BUFFER_SIZE;",
    "  return next_consumed;",
    "}"
  ];
  const CODE_CNT = [
    "void producer_count(int next_produced) {",
    "  while (sh->count == BUFFER_SIZE)",
    "    ;                           /* 滿了 */",
    "  sh->buffer[sh->in] = next_produced;",
    "  sh->in = (sh->in + 1) % BUFFER_SIZE;",
    "  sh->count++;                  /* 不是原子操作！ */",
    "}",
    "",
    "int consumer_count(void) {",
    "  while (sh->count == 0)",
    "    ;                           /* 空了 */",
    "  int next_consumed = sh->buffer[sh->out];",
    "  sh->out = (sh->out + 1) % BUFFER_SIZE;",
    "  sh->count--;                  /* 不是原子操作！ */",
    "  return next_consumed;",
    "}"
  ];
  const CODE_RACE = [
    "int race(int count, const char *order) {",
    "  int register1 = 0, register2 = 0, p = 0, c = 0;",
    "  for (const char *s = order; *s; s++) {",
    "    if (*s == 'P') {",
    "      if (p == 0) register1 = count;              /* P1: register1 = count */",
    "      else if (p == 1) register1 = register1 + 1; /* P2: register1 = register1 + 1 */",
    "      else count = register1;                     /* P3: count = register1 */",
    "      p++;",
    "    } else {",
    "      if (c == 0) register2 = count;              /* C1: register2 = count */",
    "      else if (c == 1) register2 = register2 - 1; /* C2: register2 = register2 - 1 */",
    "      else count = register2;                     /* C3: count = register2 */",
    "      c++;",
    "    }",
    "  }",
    "  return count;",
    "}"
  ];
  const CODE_PIPE = [
    "int pipe_demo(const char *msg) {",
    "  int fd[2];",
    "  char buf[64];",
    "  if (pipe(fd) == -1) return -1;        /* fd[0] 讀端、fd[1] 寫端 */",
    "  pid_t pid = fork();",
    "  if (pid < 0) return -1;",
    "  if (pid > 0) {                        /* parent：寫 */",
    "    close(fd[0]);                       /* 關掉用不到的讀端 */",
    "    write(fd[1], msg, strlen(msg));",
    "    close(fd[1]);                       /* 寫完就關：reader 才讀得到 EOF */",
    "    wait(NULL);",
    "  } else {                              /* child：讀 */",
    "    close(fd[1]);                       /* 關掉用不到的寫端 */",
    "    ssize_t n;",
    "    while ((n = read(fd[0], buf, sizeof buf - 1)) > 0) {",
    "      buf[n] = '\\0';",
    "      printf(\"child 讀到 %zd bytes：%s\\n\", n, buf);",
    "    }",
    "    printf(\"read 回傳 0：寫端全關了，EOF\\n\");",
    "    close(fd[0]);",
    "    fflush(stdout);",
    "    _exit(0);",
    "  }",
    "  return 0;",
    "}"
  ];
  const CODE_REDIR = [
    "int pipe_redirect(char *line, int size) {",
    "  int fd[2];",
    "  if (pipe(fd) == -1) return -1;",
    "  pid_t pid = fork();",
    "  if (pid < 0) return -1;",
    "  if (pid == 0) {                       /* child */",
    "    close(fd[0]);",
    "    dup2(fd[1], STDOUT_FILENO);         /* fd 1 改成指向 pipe 的寫端 */",
    "    close(fd[1]);                       /* 原本的 fd[1] 用不到了 */",
    "    execlp(\"echo\", \"echo\", \"hello\", \"pipe\", (char *)NULL);",
    "    _exit(127);                         /* exec 失敗才會走到這裡 */",
    "  }",
    "  close(fd[1]);                         /* parent 不寫：一定要關，否則讀不到 EOF */",
    "  dup2(fd[0], STDIN_FILENO);            /* fd 0 改成指向 pipe 的讀端 */",
    "  close(fd[0]);",
    "  if (fgets(line, size, stdin) == NULL) line[0] = '\\0';",
    "  wait(NULL);",
    "  return 0;",
    "}"
  ];
  const lnIn = (code) => (s) => { const i = code.findIndex((l) => l.includes(s)); if (i < 0) throw new Error("找不到程式行：" + s); return i + 1; };

  // ===================== 動畫 1：bounded buffer =====================
  register("ipc-bounded-buffer", function (root) {
    const player = new Player(root, {
      title: "Bounded Buffer 有限緩衝區",
      width: 680, height: 360, code: CODE_BUF, wide: true,
      legend: [["found", "有資料"], ["new", "剛放進去"], ["active", "剛取出／正在執行"], ["removed", "卡在 while 等待"], ["compare", "目前這個操作"], ["visited", "已完成的操作"]],
    });
    const lb = lnIn(CODE_BUF), lc = lnIn(CODE_CNT), lr = lnIn(CODE_RACE);
    const LB = {
      pWhile: lb("while (((sh->in + 1) % BUFFER_SIZE) == sh->out)"), pSpin: lb("滿了：什麼都不做"),
      pPut: lb("sh->buffer[sh->in] = next_produced;"), pIn: lb("sh->in = (sh->in + 1) % BUFFER_SIZE;"),
      cWhile: lb("while (sh->in == sh->out)"), cSpin: lb("空了：什麼都不做"),
      cGet: lb("int next_consumed = sh->buffer[sh->out];"), cOut: lb("sh->out = (sh->out + 1) % BUFFER_SIZE;"),
    };
    const LC = {
      pWhile: lc("while (sh->count == BUFFER_SIZE)"), pSpin: lc("/* 滿了 */"),
      pPut: lc("sh->buffer[sh->in] = next_produced;"), pIn: lc("sh->in = (sh->in + 1) % BUFFER_SIZE;"), pCnt: lc("sh->count++;"),
      cWhile: lc("while (sh->count == 0)"), cSpin: lc("/* 空了 */"),
      cGet: lc("int next_consumed = sh->buffer[sh->out];"), cOut: lc("sh->out = (sh->out + 1) % BUFFER_SIZE;"), cCnt: lc("sh->count--;"),
    };
    const LR = {
      P: [lr("if (p == 0) register1 = count;"), lr("else if (p == 1) register1 = register1 + 1;"), lr("else count = register1;")],
      C: [lr("if (c == 0) register2 = count;"), lr("else if (c == 1) register2 = register2 - 1;"), lr("else count = register2;")],
    };

    let mode = "inout";          // "inout" | "count"
    let S = null;                // { N, buf[], in, out, count, next, ops[], cur, done:Set, waitP, waitC, justPut, justGot, cond, pState, cState }

    const SY = 190;
    const slotX = (i) => 340 - ((S.N - 1) * 72) / 2 + i * 72;
    const items = () => (mode === "count" ? S.count : (S.in - S.out + S.N) % S.N);
    const full = () => (mode === "count" ? S.count === S.N : (S.in + 1) % S.N === S.out);
    const empty = () => (mode === "count" ? S.count === 0 : S.in === S.out);

    function frame(caption, line) {
      const nodes = [], labels = [], pointers = [];
      const cap = mode === "count" ? S.N : S.N - 1;
      labels.push({ id: "ttl", x: 16, y: 22, text: `BUFFER_SIZE = ${S.N}，${mode === "count" ? "count 版：N 格都能用" : "in/out 版：最多放 N − 1 = " + cap + " 個"}`, cls: "title", anchor: "start" });
      labels.push({ id: "opsl", x: 16, y: 60, text: "操作", anchor: "start" });
      const ox = (i) => 74 + i * 36;
      S.ops.forEach((o, i) => {
        let st = "default";
        if (S.done.has(i)) st = "visited";
        else if (S.blocked.has(i)) st = "removed";
        if (i === S.cur) st = "compare";
        nodes.push({ id: "op" + i, label: o, shape: "box", w: 30, h: 26, x: ox(i), y: 60, state: st });
      });
      for (let i = 0; i < S.N; i++) {
        const v = S.buf[i];
        let st = v == null ? "ghost" : "found";
        if (i === S.justPut) st = "new";
        if (i === S.justGot) st = "active";
        nodes.push({ id: "s" + i, label: v == null ? "" : String(v), shape: "box", w: 60, h: 44, x: slotX(i), y: SY, state: st });
        labels.push({ id: "ix" + i, x: slotX(i), y: 104, text: `[${i}]` });
      }
      pointers.push({ id: "pin", label: "in", target: "s" + S.in, dir: "up", state: "default" });
      pointers.push({ id: "pout", label: "out", target: "s" + S.out, dir: "down", state: "active" });
      nodes.push({ id: "prod", label: S.waitP ? "Producer：等待中" : "Producer", shape: "box", w: 168, h: 36, x: 130, y: 300, state: S.pState });
      nodes.push({ id: "cons", label: S.waitC ? "Consumer：等待中" : "Consumer", shape: "box", w: 168, h: 36, x: 550, y: 300, state: S.cState });
      nodes.push({ id: "cnt", label: mode === "count" ? `count = ${S.count}` : `有 ${items()} 個`, shape: "box", w: 120, h: 36, x: 340, y: 300, state: mode === "count" ? "compare" : "muted" });
      if (S.cond) labels.push({ id: "cond", x: 340, y: 344, text: S.cond, cls: S.condWarn ? "warn" : "", anchor: "middle" });
      return { nodes, labels, pointers, edges: [], caption, line };
    }
    const reset = () => { S.justPut = -1; S.justGot = -1; };

    function doProduce(r, resumed) {
      const L = mode === "count" ? LC : LB;
      const v = S.next++;
      S.pState = "active";
      S.cond = mode === "count" ? `count = ${S.count} ≠ ${S.N}，沒滿` : `(in + 1) % ${S.N} = ${(S.in + 1) % S.N} ≠ out = ${S.out}，沒滿`;
      S.condWarn = false;
      r.push(frame(`${resumed ? "producer 的 while 再檢查一次：" : "producer 先檢查是否滿了："}${S.cond}，跳出 while。`, L.pWhile));
      S.buf[S.in] = v; S.justPut = S.in;
      r.push(frame(`把 ${v} 寫進 buffer[${S.in}]（in 指的就是下一個空位）。`, L.pPut));
      const old = S.in;
      S.in = (S.in + 1) % S.N;
      S.justPut = -1;
      S.cond = "";
      r.push(frame(`in = (${old} + 1) % ${S.N} = ${S.in}${S.in === 0 && old === S.N - 1 ? "：走到最後一格後繞回 [0]，這就是「環狀」" : ""}。${mode === "count" ? "" : `現在有 ${items()} 個。`}`, L.pIn));
      if (mode === "count") {
        S.count++;
        r.push(frame(`count++ → ${S.count}。這行在機器層級是「讀、加一、寫回」三步，consumer 同時做 count-- 就可能出錯（按「race 交錯」看）。`, L.pCnt));
      }
      S.pState = "default";
    }
    function doConsume(r, resumed) {
      const L = mode === "count" ? LC : LB;
      S.cState = "active";
      S.cond = mode === "count" ? `count = ${S.count} ≠ 0，不是空的` : `in = ${S.in} ≠ out = ${S.out}，不是空的`;
      S.condWarn = false;
      r.push(frame(`${resumed ? "consumer 的 while 再檢查一次：" : "consumer 先檢查是否空了："}${S.cond}，跳出 while。`, L.cWhile));
      const v = S.buf[S.out]; S.justGot = S.out;
      r.push(frame(`從 buffer[${S.out}] 取出 ${v}（out 指的就是最早放進去、還沒被取走的那一格）。`, L.cGet));
      S.buf[S.out] = null;
      const old = S.out;
      S.out = (S.out + 1) % S.N;
      S.justGot = -1;
      S.cond = "";
      r.push(frame(`out = (${old} + 1) % ${S.N} = ${S.out}${S.out === 0 && old === S.N - 1 ? "，繞回 [0]" : ""}。${mode === "count" ? "" : `現在有 ${items()} 個。`}`, L.cOut));
      if (mode === "count") {
        S.count--;
        r.push(frame(`count-- → ${S.count}。`, L.cCnt));
      }
      S.cState = "default";
    }
    function blockP(r) {
      const L = mode === "count" ? LC : LB;
      S.waitP++; S.pState = "removed";
      S.cond = mode === "count" ? `count = ${S.count} == BUFFER_SIZE = ${S.N}，滿了` : `(in + 1) % ${S.N} = ${(S.in + 1) % S.N} == out = ${S.out}，滿了`;
      S.condWarn = true;
      const extra = mode === "count" ? "" : `明明還有 1 格空著（buffer[${S.in}]），但如果把它也放了，in 會追上 out 變成 in == out，就和「空」分不出來，所以 in/out 版最多只放 ${S.N - 1} 個。`;
      r.push(frame(`${S.cond}：producer 卡在 while 裡空轉（busy waiting），等 consumer 取走東西。${extra}`, [L.pWhile, L.pSpin]));
    }
    function blockC(r) {
      const L = mode === "count" ? LC : LB;
      S.waitC++; S.cState = "removed";
      S.cond = mode === "count" ? `count == 0，空的` : `in = ${S.in} == out = ${S.out}，空的`;
      S.condWarn = true;
      r.push(frame(`${S.cond}：consumer 卡在 while 裡空轉，等 producer 放東西進來。`, [L.cWhile, L.cSpin]));
    }

    function run(N, ops) {
      S = { N, buf: Array(N).fill(null), in: 0, out: 0, count: 0, next: 1, ops, cur: -1, done: new Set(), blocked: new Set(), pendP: [], pendC: [], waitP: 0, waitC: 0, justPut: -1, justGot: -1, cond: "", condWarn: false, pState: "default", cState: "default" };
      const r = new Recorder();
      r.push(frame(`共享的 buffer 有 ${N} 格，in = out = 0 代表空。依序執行 ${ops.length} 個操作：P = producer 放一個、C = consumer 取一個（producer 和 consumer 是兩個行程，各自依序執行自己的操作）。`, null));
      ops.forEach((o, i) => {
        S.cur = i; reset();
        if (o === "P") {
          if (S.waitP) { S.blocked.add(i); S.pendP.push(i); S.waitP++; r.push(frame(`producer 還卡在前一個 P 的 while 裡，這個 P 只能排在後面（同一個行程一次只做一件事）。`, null)); return; }
          if (full()) { S.blocked.add(i); S.pendP.push(i); blockP(r); return; }
          doProduce(r, false); S.done.add(i);
          if (S.waitC) { // 喚醒等待中的 consumer
            S.waitC--; const j = S.pendC.shift(); S.blocked.delete(j); S.cur = j; reset();
            doConsume(r, true); S.done.add(j);
            if (S.waitC) S.cState = "removed";
          }
        } else {
          if (S.waitC) { S.blocked.add(i); S.pendC.push(i); S.waitC++; r.push(frame(`consumer 還卡在前一個 C 的 while 裡，這個 C 只能排在後面。`, null)); return; }
          if (empty()) { S.blocked.add(i); S.pendC.push(i); blockC(r); return; }
          doConsume(r, false); S.done.add(i);
          if (S.waitP) {
            S.waitP--; const j = S.pendP.shift(); S.blocked.delete(j); S.cur = j; reset();
            doProduce(r, true); S.done.add(j);
            if (S.waitP) { S.pState = "removed"; }
          }
        }
      });
      S.cur = -1; reset();
      S.cond = mode === "count" ? `count = ${S.count}` : `(in − out + ${N}) % ${N} = (${S.in} − ${S.out} + ${N}) % ${N} = ${items()}`;
      S.condWarn = false;
      let sum = `<b>結束</b>：buffer 裡有 ${items()} 個，in = ${S.in}、out = ${S.out}。`;
      if (S.waitP) sum += ` producer 還有 ${S.waitP} 個 P 在等空位（沒有 consumer 來取，會一直空轉）。`;
      if (S.waitC) sum += ` consumer 還有 ${S.waitC} 個 C 在等資料。`;
      sum += mode === "count" ? " count 版用 count 分辨空（0）和滿（N），N 格都能用，代價是 count 被兩個行程共用，要同步。" : ` in/out 版只靠 in、out 判斷：空是 in == out，滿是 (in + 1) % N == out，所以 ${N} 格最多放 ${N - 1} 個。`;
      r.push(frame(sum, null));
      return r.frames;
    }

    // ---------- race：count++ 與 count-- 交錯 ----------
    function race(init, order) {
      const st = { count: init, r1: null, r2: null, p: 0, c: 0, seq: [] };
      const PI = ["register1 = count", "register1 = register1 + 1", "count = register1"];
      const CI = ["register2 = count", "register2 = register2 − 1", "count = register2"];
      function rf(caption, line, hot) {
        const nodes = [], labels = [];
        labels.push({ id: "rt", x: 16, y: 22, text: `count 一開始 = ${init}；producer 做 count++、consumer 做 count--，正確結果應該還是 ${init}`, cls: "title", anchor: "start" });
        labels.push({ id: "rp", x: 170, y: 62, text: "producer：count++", cls: "strong" });
        labels.push({ id: "rc", x: 510, y: 62, text: "consumer：count--", cls: "strong" });
        PI.forEach((t, k) => {
          const done = k < st.p, idx = st.seq.findIndex((s) => s[0] === "P" && s[1] === k);
          nodes.push({ id: "pi" + k, label: (idx >= 0 ? `(${idx + 1}) ` : "") + t, shape: "box", w: 290, h: 34, x: 170, y: 100 + k * 46, state: hot === "P" + k ? "active" : done ? "visited" : "default" });
        });
        CI.forEach((t, k) => {
          const done = k < st.c, idx = st.seq.findIndex((s) => s[0] === "C" && s[1] === k);
          nodes.push({ id: "ci" + k, label: (idx >= 0 ? `(${idx + 1}) ` : "") + t, shape: "box", w: 290, h: 34, x: 510, y: 100 + k * 46, state: hot === "C" + k ? "active" : done ? "visited" : "default" });
        });
        nodes.push({ id: "r1", label: `register1 = ${st.r1 == null ? "?" : st.r1}`, shape: "box", w: 180, h: 40, x: 120, y: 270, state: hot && hot[0] === "P" && hot !== "P2" ? "new" : "muted" });
        nodes.push({ id: "rcnt", label: `count = ${st.count}`, shape: "box", w: 150, h: 40, x: 340, y: 270, state: hot === "P2" || hot === "C2" ? "new" : "compare" });
        nodes.push({ id: "r2", label: `register2 = ${st.r2 == null ? "?" : st.r2}`, shape: "box", w: 180, h: 40, x: 560, y: 270, state: hot && hot[0] === "C" && hot !== "C2" ? "new" : "muted" });
        labels.push({ id: "rr", x: 120, y: 304, text: "producer 自己的暫存器" });
        labels.push({ id: "rs", x: 340, y: 304, text: "共享變數" });
        labels.push({ id: "rq", x: 560, y: 304, text: "consumer 自己的暫存器" });
        labels.push({ id: "ro", x: 340, y: 340, text: "執行順序：" + order.split("").join(" "), anchor: "middle" });
        return { nodes, labels, edges: [], pointers: [], caption, line };
      }
      const r = new Recorder();
      r.push(rf(`count++ 和 count-- 看起來是一行，編譯後各是三條機器指令（讀到暫存器、加減一、寫回）。照順序 <code>${esc(order)}</code> 讓兩邊輪流執行，P 代表 producer 走下一條、C 代表 consumer 走下一條；執行過的指令前面會標 (n)，表示它是整體第 n 個執行的。`, null, null));
      for (const ch of order) {
        if (ch === "P") {
          const k = st.p;
          if (k === 0) st.r1 = st.count; else if (k === 1) st.r1 = st.r1 + 1; else st.count = st.r1;
          st.p++; st.seq.push(["P", k]);
          const why = k === 0 ? `把 count 讀進 register1 = ${st.r1}` : k === 1 ? `只改自己的暫存器：register1 = ${st.r1}，共享的 count 還沒變` : `寫回：count = register1 = ${st.count}${st.c >= 3 ? "，蓋掉了 consumer 剛寫的值" : st.c >= 1 ? "，但 consumer 手上的 register2 是舊值" : ""}`;
          r.push(rf(`producer 第 ${k + 1} 條：${why}。`, LR.P[k], "P" + k));
        } else {
          const k = st.c;
          if (k === 0) st.r2 = st.count; else if (k === 1) st.r2 = st.r2 - 1; else st.count = st.r2;
          st.c++; st.seq.push(["C", k]);
          const why = k === 0 ? `把 count 讀進 register2 = ${st.r2}${st.p >= 1 && st.p < 3 ? "（producer 已經讀過但還沒寫回，兩邊拿到同一個舊值）" : ""}` : k === 1 ? `只改自己的暫存器：register2 = ${st.r2}` : `寫回：count = register2 = ${st.count}${st.p >= 3 ? "，蓋掉了 producer 剛寫的值" : ""}`;
          r.push(rf(`consumer 第 ${k + 1} 條：${why}。`, LR.C[k], "C" + k));
        }
      }
      const ok = st.count === init;
      r.push(rf(ok ? `<b>結果 count = ${st.count}，正確</b>：這個順序裡一邊的三條指令完整做完，另一邊才讀 count，沒有重疊。` : `<b>結果 count = ${st.count}，錯了（應該是 ${init}）</b>：兩邊讀到同一個舊值、各自算完再寫回，後寫的蓋掉先寫的，${st.count > init ? "consumer 的減一不見了" : "producer 的加一不見了"}。這就是 race condition，要用 mutex 或 semaphore 把 count++、count-- 變成臨界區。`, null, null));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inN = ui.input(player, { placeholder: "BUFFER_SIZE", value: "5", width: 56 });
    const inOps = ui.input(player, { placeholder: "操作，例如 P P C P", value: "PPPPPCCP", width: 150 });
    inN.title = "BUFFER_SIZE（2～8）"; inOps.title = "P = 放、C = 取，最多 16 個";
    const mBtn = [
      ui.button(player, "in/out 版", () => { mode = "inout"; sync(); go(); }, "primary"),
      ui.button(player, "count 版", () => { mode = "count"; sync(); go(); }, "ghost"),
    ];
    function sync() {
      mBtn[0].classList.toggle("primary", mode === "inout"); mBtn[0].classList.toggle("ghost", mode !== "inout");
      mBtn[1].classList.toggle("primary", mode === "count"); mBtn[1].classList.toggle("ghost", mode !== "count");
      player.setCode(mode === "count" ? CODE_CNT : CODE_BUF);
    }
    function err(msg) {
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    function go(autoplay = true) {
      const N = ui.int(inN, { min: 2, max: 8 });
      if (N === null) return err("BUFFER_SIZE 請輸入 2～8 的整數。");
      const raw = inOps.value.replace(/[\s,，]+/g, "").toUpperCase();
      if (raw === "") return err("請輸入操作序列，例如 <code>PPPC</code>：P 是 producer 放一個，C 是 consumer 取一個。");
      if (!/^[PC]+$/.test(raw)) return err(`看不懂「${esc(inOps.value)}」：只能用 P（放）和 C（取），例如 <code>P P C P</code>。`);
      if (raw.length > 16) return err("最多 16 個操作，畫面才放得下。");
      sync();
      player.load(run(N, raw.split("")), { autoplay });
    }
    ui.button(player, "執行", () => go());
    ui.button(player, "例：放到滿", () => { inN.value = "5"; inOps.value = "PPPPPCP"; go(); }, "ghost");
    ui.button(player, "例：空了要等", () => { inN.value = "4"; inOps.value = "PCCPP"; go(); }, "ghost");
    ui.button(player, "例：繞一圈", () => { inN.value = "4"; inOps.value = "PPPCCPPCC"; go(); }, "ghost");
    const inR = ui.input(player, { placeholder: "交錯順序，例如 PPCCPC", value: "PPCCPC", width: 110 });
    inR.title = "3 個 P 和 3 個 C 的排列：P = producer 執行下一條指令";
    ui.button(player, "race 交錯", () => {
      const raw = inR.value.replace(/[\s,，]+/g, "").toUpperCase();
      if (!/^[PC]{6}$/.test(raw) || raw.split("P").length - 1 !== 3) {
        inR.classList.add("is-error"); setTimeout(() => inR.classList.remove("is-error"), 700);
        return err(`交錯順序要剛好 3 個 P、3 個 C（例如 <code>PPCCPC</code>），你輸入的是「${esc(inR.value)}」。`);
      }
      player.setCode(CODE_RACE);
      player.load(race(5, raw));
    }, "ghost");

    const demo = run(5, "PPPPPCCP".split(""));
    demo[0].caption = iconHTML("play") + " 按播放看示範：BUFFER_SIZE = 5，producer 連放 5 個，第 5 個會因為「滿了」而等待，直到 consumer 取走。也可以改輸入框（BUFFER_SIZE、P／C 序列）按「執行」，切換「count 版」比較，或在最後一個輸入框排 3 個 P、3 個 C 按「race 交錯」。";
    player.load(demo, { autoplay: false });
  });

  // ===================== 動畫 2：pipe 與 fd 表 =====================
  register("ipc-pipe", function (root) {
    const player = new Player(root, {
      title: "Ordinary Pipe 一般管線",
      width: 680, height: 370, code: CODE_PIPE, wide: true,
      legend: [["compare", "開著的 fd"], ["new", "這一步改變的 fd"], ["ghost", "已關閉"], ["found", "pipe 裡的資料"], ["removed", "卡住"]],
    });
    const lp = lnIn(CODE_PIPE), ld = lnIn(CODE_REDIR);
    const LP = {
      pipe: lp("if (pipe(fd) == -1) return -1;"), fork: lp("pid_t pid = fork();"),
      pClose0: lp("關掉用不到的讀端"), write: lp("write(fd[1], msg, strlen(msg));"),
      pClose1: lp("寫完就關"), wait: lp("wait(NULL);"),
      cClose1: lp("關掉用不到的寫端"), read: lp("while ((n = read(fd[0], buf, sizeof buf - 1)) > 0) {"),
      print: lp('printf("child 讀到'), eof: lp('printf("read 回傳 0'), exit: lp("_exit(0);"),
    };
    LP.cClose0 = CODE_PIPE.findIndex((l, i) => i > LP.eof - 1 && l.trim() === "close(fd[0]);") + 1;
    const LD = {
      pipe: ld("if (pipe(fd) == -1) return -1;"), fork: ld("pid_t pid = fork();"),
      dup1: ld("dup2(fd[1], STDOUT_FILENO);"), cClose1: ld("原本的 fd[1] 用不到了"),
      exec: ld("execlp("), pClose1: ld("parent 不寫"), dup0: ld("dup2(fd[0], STDIN_FILENO);"),
      fgets: ld("if (fgets(line, size, stdin) == NULL)"), wait: ld("wait(NULL);"),
    };
    LD.cClose0 = CODE_REDIR.findIndex((l) => l.trim() === "close(fd[0]);") + 1;
    LD.pClose0 = CODE_REDIR.findIndex((l, i) => i > LD.dup0 - 1 && l.trim() === "close(fd[0]);") + 1;

    let mode = "basic";   // "basic" | "forget" | "dup"
    let S = null;         // { par:[fd entries], chi:[...] | null, data:"", out:"", hot:Set, stuck:"" }
    const STD = ["stdin（鍵盤）", "stdout（螢幕）", "stderr"];
    const ent = (i, what) => ({ i, what });   // what: "std0" | "std1" | "std2" | "R" | "W" | null

    function refs(kind) {
      let n = 0;
      [S.par, S.chi].forEach((t) => t && t.forEach((e) => { if (e.what === kind) n++; }));
      return n;
    }
    function frame(caption, line) {
      const nodes = [], edges = [], labels = [];
      const tbl = (t, x, who, title) => {
        labels.push({ id: who + "t", x, y: 24, text: title, cls: "strong" });
        t.forEach((e) => {
          const y = 62 + e.i * 44;
          let label, st;
          if (e.what === null) { label = `${e.i}（已關閉）`; st = "ghost"; }
          else if (e.what === "R") { label = `${e.i} → 讀端`; st = "compare"; }
          else if (e.what === "W") { label = `${e.i} → 寫端`; st = "compare"; }
          else { label = `${e.i} ${STD[+e.what.slice(3)]}`; st = "muted"; }
          if (S.hot.has(who + e.i)) st = e.what === null ? "ghost" : "new";
          nodes.push({ id: who + e.i, label, shape: "box", w: 170, h: 34, x, y, state: st });
          if (e.what === "W") edges.push({ from: who + e.i, to: "pw", directed: true, state: S.hot.has(who + e.i) ? "new" : "compare" });
          if (e.what === "R") edges.push({ from: "pr", to: who + e.i, directed: true, state: S.hot.has(who + e.i) ? "new" : "compare" });
        });
      };
      tbl(S.par, 100, "p", S.parName || "parent 的 fd 表");
      if (S.chi) tbl(S.chi, 580, "c", S.chiName || "child 的 fd 表");
      // pipe：寫端 → kernel buffer → 讀端
      nodes.push({ id: "pw", label: "寫端", shape: "box", w: 64, h: 30, x: 340, y: 110, state: refs("W") ? "compare" : "ghost" });
      nodes.push({ id: "pb", label: S.data ? `"${S.data.length > 12 ? S.data.slice(0, 11) + "…" : S.data}"` : "（空）", shape: "box", w: 150, h: 40, x: 340, y: 168, state: S.data ? "found" : "default" });
      nodes.push({ id: "pr", label: "讀端", shape: "box", w: 64, h: 30, x: 340, y: 226, state: refs("R") ? "compare" : "ghost" });
      edges.push({ from: "pw", to: "pb", directed: true, state: "default" });
      edges.push({ from: "pb", to: "pr", directed: true, state: "default" });
      labels.push({ id: "kb", x: 340, y: 74, text: "kernel 裡的 pipe", cls: "strong" });
      labels.push({ id: "rw", x: 340, y: 286, text: `寫端被 ${refs("W")} 個 fd 開著，讀端被 ${refs("R")} 個 fd 開著`, cls: refs("W") === 0 ? "warn" : "", anchor: "middle" });
      if (S.out) labels.push({ id: "out", x: 340, y: 316, text: "螢幕輸出：" + S.out, cls: "strong", anchor: "middle" });
      if (S.stuck) labels.push({ id: "stk", x: 340, y: 350, text: S.stuck, cls: "warn", anchor: "middle" });
      return { nodes, edges, labels, pointers: [], caption, line };
    }
    const hot = (...ks) => { S.hot = new Set(ks); };
    const copy = (t) => t.map((e) => ({ i: e.i, what: e.what }));

    function runBasic(msg, forget) {
      S = { par: [ent(0, "std0"), ent(1, "std1"), ent(2, "std2")], chi: null, data: "", out: "", hot: new Set(), stuck: "" };
      const r = new Recorder();
      r.push(frame(`一開始 parent 只有 0、1、2 三個 fd。目標：parent 把「${esc(msg)}」傳給 child${forget ? "，但這次 child <b>忘了關寫端</b>" : ""}。`, null));
      S.par.push(ent(3, "R"), ent(4, "W")); hot("p3", "p4");
      r.push(frame("pipe(fd) 在 kernel 建立一個 pipe，回傳兩個 fd：fd[0] = 3 是讀端、fd[1] = 4 是寫端（拿最小的空號碼）。資料只能從寫端流向讀端，是<b>單向</b>的。", LP.pipe));
      S.chi = copy(S.par); hot("c3", "c4");
      r.push(frame("fork() 把 parent 的 fd 表整份複製給 child：child 的 3、4 指向<b>同一個</b> pipe，所以兩端各被 2 個 fd 開著。這也是 ordinary pipe 只能用在有親屬關係（通常是父子）的行程之間的原因：別的行程拿不到這兩個 fd。", LP.fork));
      S.par[3].what = null; hot("p3");
      r.push(frame("parent 只負責寫，先 close(fd[0]) 關掉用不到的讀端。", LP.pClose0));
      if (!forget) {
        S.chi[4].what = null; hot("c4");
        r.push(frame("child 只負責讀，close(fd[1]) 關掉用不到的寫端。這一行很重要：之後 EOF 能不能出現就看它（parent、child 實際上同時在跑，這裡把順序排開來看）。", LP.cClose1));
      } else {
        hot();
        r.push(frame(`${iconHTML("alert")} 假設 child <b>漏寫了這行</b>，沒有關掉自己的寫端 fd 4。現在寫端仍被 2 個 fd 開著（parent 的 4、child 自己的 4）。`, LP.cClose1));
      }
      S.data = msg; hot("p4");
      r.push(frame(`parent write(fd[1], …) 把 ${msg.length} bytes 寫進 pipe，資料暫存在 kernel 的 buffer 裡，等人來讀。`, LP.write));
      S.data = ""; S.out = `child 讀到 ${msg.length} bytes：${msg}`; hot("c3");
      r.push(frame(`child read(fd[0], …) 拿到 ${msg.length} bytes，pipe 又空了。read 回傳讀到的 byte 數（> 0），迴圈繼續讀下一次。`, [LP.read, LP.print]));
      S.par[4].what = null; hot("p4");
      r.push(frame(`parent 寫完 close(fd[1])。寫端剩 ${refs("W")} 個 fd 開著${forget ? "（child 自己那一個）" : ""}。`, LP.pClose1));
      if (!forget) {
        hot("c3");
        r.push(frame("child 再 read：pipe 是空的，而且<b>所有寫端都關了</b>，再也不可能有資料，read 立刻回傳 0 = EOF，跳出迴圈。若還有寫端開著，read 會卡住等資料，而不是回傳 0。", [LP.read, LP.eof]));
        S.chi.forEach((e) => (e.what = null)); S.chiName = "child（已結束）"; hot();
        r.push(frame("child 關掉讀端、_exit(0)；parent 的 wait(NULL) 收屍後返回。pipe 兩端都沒有 fd 了，kernel 釋放它。", [LP.cClose0, LP.exit, LP.wait]));
      } else {
        S.stuck = "child 卡在 read：等一個永遠不會來的 EOF"; hot("c3");
        r.push(frame(`child 再 read：pipe 是空的，但寫端還被 <b>child 自己</b>的 fd 4 開著，kernel 認為「之後可能還有人寫」，所以 read <b>卡住</b>而不是回傳 0。child 永遠等不到 EOF，parent 也卡在 wait(NULL) 等 child 結束，兩個都停住。`, LP.read));
        r.push(frame(`<b>結論</b>：只要還有任何一個寫端的 fd 開著（包括讀的人自己手上那個），read 就不會回傳 EOF。所以 fork 之後兩邊都要 close 用不到的那一端。`, LP.cClose1));
      }
      return r.frames;
    }

    function runDup(words) {
      S = { par: [ent(0, "std0"), ent(1, "std1"), ent(2, "std2")], chi: null, data: "", out: "", hot: new Set(), stuck: "" };
      const text = words.join(" ");
      const r = new Recorder();
      r.push(frame(`模擬 shell 的「echo ${esc(text)} | parent」：child 執行 echo，輸出不上螢幕而是進 pipe，parent 從 stdin 讀到它。`, null));
      S.par.push(ent(3, "R"), ent(4, "W")); hot("p3", "p4");
      r.push(frame("pipe(fd)：fd[0] = 3 讀端、fd[1] = 4 寫端。", LD.pipe));
      S.chi = copy(S.par); hot("c3", "c4");
      r.push(frame("fork()：child 複製整份 fd 表，兩端各被 2 個 fd 開著。", LD.fork));
      S.chi[3].what = null; hot("c3");
      r.push(frame("child 不讀，close(fd[0])。", LD.cClose0));
      S.chi[1].what = "W"; hot("c1");
      r.push(frame("dup2(fd[1], 1)：先關掉 child 原本的 fd 1（螢幕），再讓 fd 1 指向 fd[1] 指的東西，也就是 pipe 的寫端。之後 child 寫到 stdout 的東西都進 pipe。（舊寫法 close(1) 再 dup(fd[1]) 效果相同，因為 dup 會拿最小的空號碼 1。）", LD.dup1));
      S.chi[4].what = null; hot("c4");
      r.push(frame(`close(fd[1])：fd 4 用不到了（fd 1 已經指向寫端）。寫端現在被 ${refs("W")} 個 fd 開著。`, LD.cClose1));
      S.par[4].what = null; hot("p4");
      r.push(frame(`parent 不寫，close(fd[1])。這行漏掉的話，parent 自己手上的寫端會讓它永遠讀不到 EOF。寫端剩 ${refs("W")} 個（child 的 fd 1）。`, LD.pClose1));
      S.par[0].what = "R"; hot("p0");
      r.push(frame("dup2(fd[0], 0)：parent 的 fd 0（原本是鍵盤）改成指向 pipe 的讀端。", LD.dup0));
      S.par[3].what = null; hot("p3");
      r.push(frame(`close(fd[0])：fd 3 用不到了。讀端現在被 ${refs("R")} 個 fd 開著（parent 的 fd 0）。`, LD.pClose0));
      S.chiName = "child（已 exec 成 echo）"; S.data = text + "\\n"; hot("c1");
      r.push(frame(`child execlp("echo", …)（程式碼裡的參數是 hello pipe，這裡換成你輸入的字串）：exec 換掉整個程式，但 <b>fd 表會保留</b>，所以 echo 照常寫 stdout（fd 1），「${esc(text)}\\n」其實進了 pipe，不會出現在螢幕上。`, LD.exec));
      S.chi.forEach((e) => (e.what = null)); hot(); S.chiName = "child（echo 已結束）";
      r.push(frame(`echo 寫完就結束，kernel 關掉它所有的 fd。寫端剩 ${refs("W")} 個 fd：之後讀完資料就會遇到 EOF。`, LD.exec));
      S.data = ""; S.out = "parent 印出 " + text; hot("p0");
      r.push(frame(`parent fgets(line, size, stdin) 從 fd 0 讀，其實讀的是 pipe，得到「${esc(text)}」。程式完全不知道自己的 stdin 被換掉了，這就是 shell 管線 <code>|</code> 的原理。`, LD.fgets));
      r.push(frame("parent wait(NULL) 回收 child。<b>重點</b>：dup2 讓「標準輸入輸出」變成 pipe；exec 不會重設 fd 表；每個用不到的 pipe fd 都要關，EOF 才會出現。", LD.wait));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inMsg = ui.input(player, { placeholder: "要傳的字串", value: "hello", width: 110 });
    inMsg.title = "parent 要寫進 pipe 的字串（1～12 個字元；dup2 模式是 echo 的參數）";
    const btns = [
      ui.button(player, "父寫子讀", () => go("basic"), "primary"),
      ui.button(player, "忘了關寫端", () => go("forget"), "ghost"),
      ui.button(player, "dup2：接 stdin/stdout", () => go("dup"), "ghost"),
    ];
    function err(msg) {
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    function go(m) {
      if (m) mode = m;
      const order = ["basic", "forget", "dup"];
      btns.forEach((b, i) => { b.classList.toggle("primary", order[i] === mode); b.classList.toggle("ghost", order[i] !== mode); });
      const raw = inMsg.value.trim();
      if (raw === "" || raw.length > 12 || /[^\x20-\x7e]/.test(raw)) {
        inMsg.classList.add("is-error"); setTimeout(() => inMsg.classList.remove("is-error"), 700);
        return err("請輸入 1～12 個英文、數字或符號（不含中文），例如 <code>hello</code>。");
      }
      if (mode === "dup") { player.setCode(CODE_REDIR); player.load(runDup(raw.split(/\s+/))); }
      else { player.setCode(CODE_PIPE); player.load(runBasic(raw, mode === "forget")); }
    }
    ui.button(player, "執行", () => go());

    const demo = runBasic("hello", false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：parent 用 pipe 把 hello 傳給 child，看兩邊的 fd 表怎麼變、EOF 什麼時候出現。也可以改字串後按「執行」，或切換「忘了關寫端」（read 永遠等不到 EOF）、「dup2：接 stdin/stdout」。";
    player.load(demo, { autoplay: false });
  });

  // ===================== 靜態圖 =====================
  // 圖 1：兩種 IPC 模型
  figure("ipc-models", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "a", x: 170, y: 20, text: "(a) Shared Memory", cls: "title" });
    labels.push({ id: "b", x: 510, y: 20, text: "(b) Message Passing", cls: "title" });
    nodes.push({ id: "pa", label: "process A", shape: "box", w: 130, h: 40, x: 80, y: 70, state: "compare" });
    nodes.push({ id: "pb", label: "process B", shape: "box", w: 130, h: 40, x: 260, y: 70, state: "compare" });
    nodes.push({ id: "sm", label: "shared memory", shape: "box", w: 200, h: 44, x: 170, y: 160, state: "found" });
    nodes.push({ id: "k1", label: "kernel", shape: "box", w: 300, h: 40, x: 170, y: 250, state: "muted" });
    edges.push({ from: "pa", to: "sm", state: "found" });
    edges.push({ from: "pb", to: "sm", state: "found" });
    labels.push({ id: "a1", x: 170, y: 206, text: "建立後直接讀寫，不經過 kernel" });
    labels.push({ id: "a2", x: 170, y: 296, text: "kernel 只在 shm_open／mmap 時參與" });
    nodes.push({ id: "qa", label: "process A", shape: "box", w: 130, h: 40, x: 420, y: 70, state: "compare" });
    nodes.push({ id: "qb", label: "process B", shape: "box", w: 130, h: 40, x: 600, y: 70, state: "compare" });
    nodes.push({ id: "mq", label: "message queue  m1  m2", shape: "box", w: 260, h: 44, x: 510, y: 250, state: "active" });
    edges.push({ from: "qa", to: "mq", directed: true, state: "active" });
    edges.push({ from: "mq", to: "qb", directed: true, state: "active" });
    labels.push({ id: "b1", x: 430, y: 160, text: "send(m)", anchor: "end" });
    labels.push({ id: "b2", x: 594, y: 160, text: "receive(m)", anchor: "start" });
    labels.push({ id: "b3", x: 510, y: 296, text: "每則訊息都要 system call、複製兩次" });
    return { width: 680, height: 316, nodes, edges, labels };
  });

  // 圖 2：in/out 版的空與滿
  figure("ipc-circular-buffer", () => {
    const nodes = [], labels = [], pointers = [];
    const row = (tag, title, y, vals, inI, outI) => {
      labels.push({ id: tag + "t", x: 16, y: y - 92, text: title, cls: "strong", anchor: "start" });
      vals.forEach((v, i) => {
        nodes.push({ id: tag + i, label: v == null ? "" : String(v), shape: "box", w: 56, h: 40, x: 110 + i * 70, y, state: v == null ? "ghost" : "found" });
        labels.push({ id: tag + "i" + i, x: 110 + i * 70, y: y + 84, text: `[${i}]` });
      });
      pointers.push({ id: tag + "in", label: "in", target: tag + inI, dir: "up", state: "default" });
      pointers.push({ id: tag + "out", label: "out", target: tag + outI, dir: "down", state: "active" });
    };
    row("e", "(a) 空：in == out", 116, [null, null, null, null, null], 2, 2);
    row("f", "(b) 滿：(in + 1) % 5 == out，空著的 [1] 不能用", 316, ["d", null, "a", "b", "c"], 1, 2);
    labels.push({ id: "note", x: 470, y: 104, text: "in 指「下一個空位」", anchor: "start" });
    labels.push({ id: "note2", x: 470, y: 130, text: "out 指「最早放進來的資料」", anchor: "start" });
    labels.push({ id: "note3", x: 470, y: 304, text: "依序放了 a、b、c、d；", anchor: "start" });
    labels.push({ id: "note4", x: 470, y: 330, text: "再放一個 in 就等於 out，", anchor: "start" });
    labels.push({ id: "note5", x: 470, y: 356, text: "會和 (a) 的「空」分不出來", anchor: "start", cls: "warn" });
    return { width: 680, height: 412, nodes, labels, pointers, edges: [] };
  });

  // 圖 3：direct 與 indirect communication
  figure("ipc-mailbox", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "a", x: 160, y: 20, text: "(a) Direct：指名對方", cls: "title" });
    labels.push({ id: "b", x: 500, y: 20, text: "(b) Indirect：透過 mailbox", cls: "title" });
    nodes.push({ id: "p", label: "P", shape: "circle", r: 24, x: 70, y: 110, state: "compare" });
    nodes.push({ id: "q", label: "Q", shape: "circle", r: 24, x: 250, y: 110, state: "compare" });
    edges.push({ from: "p", to: "q", directed: true, state: "active" });
    labels.push({ id: "a1", x: 160, y: 84, text: "send(Q, msg)" });
    labels.push({ id: "a2", x: 160, y: 176, text: "一條 link 剛好連一對行程" });
    labels.push({ id: "a3", x: 160, y: 200, text: "receive(P, msg) 或 receive(id, msg)" });
    nodes.push({ id: "p1", label: "P1", shape: "circle", r: 22, x: 390, y: 70, state: "compare" });
    nodes.push({ id: "p2", label: "P2", shape: "circle", r: 22, x: 390, y: 160, state: "compare" });
    nodes.push({ id: "mb", label: "mailbox A", shape: "box", w: 110, h: 44, x: 510, y: 115, state: "found" });
    nodes.push({ id: "p3", label: "P3", shape: "circle", r: 22, x: 630, y: 70, state: "compare" });
    nodes.push({ id: "p4", label: "P4", shape: "circle", r: 22, x: 630, y: 160, state: "compare" });
    edges.push({ from: "p1", to: "mb", directed: true, state: "active" });
    edges.push({ from: "p2", to: "mb", directed: true, state: "active" });
    edges.push({ from: "mb", to: "p3", directed: true, state: "default" });
    edges.push({ from: "mb", to: "p4", directed: true, state: "default", dashed: true });
    labels.push({ id: "b1", x: 510, y: 200, text: "send(A, msg)／receive(A, msg)" });
    labels.push({ id: "b2", x: 510, y: 224, text: "多人共用一個 mailbox：誰收到要另外規定", cls: "warn" });
    return { width: 680, height: 244, nodes, edges, labels };
  });

  // 圖 4：fork 並關掉用不到的一端之後
  figure("ipc-pipe-fd", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "pt", x: 110, y: 22, text: "parent（寫）", cls: "strong" });
    labels.push({ id: "ct", x: 570, y: 22, text: "child（讀）", cls: "strong" });
    const rows = [["0 stdin", "muted"], ["1 stdout", "muted"], ["2 stderr", "muted"]];
    rows.concat([["3（已關閉）", "ghost"], ["4 → 寫端", "compare"]]).forEach(([t, s], i) => nodes.push({ id: "p" + i, label: t, shape: "box", w: 150, h: 32, x: 110, y: 60 + i * 42, state: s }));
    rows.concat([["3 → 讀端", "compare"], ["4（已關閉）", "ghost"]]).forEach(([t, s], i) => nodes.push({ id: "c" + i, label: t, shape: "box", w: 150, h: 32, x: 570, y: 60 + i * 42, state: s }));
    nodes.push({ id: "w", label: "寫端", shape: "box", w: 60, h: 30, x: 290, y: 186, state: "compare" });
    nodes.push({ id: "buf", label: "kernel buffer", shape: "box", w: 120, h: 36, x: 340, y: 120, state: "found" });
    nodes.push({ id: "r", label: "讀端", shape: "box", w: 60, h: 30, x: 390, y: 186, state: "compare" });
    edges.push({ from: "p4", to: "w", directed: true, state: "compare" });
    edges.push({ from: "w", to: "buf", directed: true, state: "default" });
    edges.push({ from: "buf", to: "r", directed: true, state: "default" });
    edges.push({ from: "r", to: "c3", directed: true, state: "compare" });
    labels.push({ id: "n1", x: 340, y: 74, text: "資料只往一個方向流", cls: "strong" });
    labels.push({ id: "n2", x: 340, y: 278, text: "寫端只剩 parent 的 fd 4：它一關，child 的 read 就回傳 0（EOF）" });
    return { width: 680, height: 300, nodes, edges, labels };
  });

  // 圖 5：RPC 的流程
  figure("ipc-rpc", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "ct", x: 150, y: 22, text: "client 機器", cls: "title" });
    labels.push({ id: "st", x: 530, y: 22, text: "server 機器", cls: "title" });
    nodes.push({ id: "c1", label: "add(3, 4)", shape: "box", w: 170, h: 36, x: 150, y: 66, state: "compare" });
    nodes.push({ id: "c2", label: "client stub", shape: "box", w: 170, h: 36, x: 150, y: 136, state: "active" });
    nodes.push({ id: "c3", label: "OS／網路", shape: "box", w: 170, h: 36, x: 150, y: 206, state: "muted" });
    nodes.push({ id: "s3", label: "OS／網路", shape: "box", w: 170, h: 36, x: 530, y: 206, state: "muted" });
    nodes.push({ id: "s2", label: "server stub", shape: "box", w: 170, h: 36, x: 530, y: 136, state: "active" });
    nodes.push({ id: "s1", label: "add() 真正執行", shape: "box", w: 170, h: 36, x: 530, y: 66, state: "found" });
    edges.push({ from: "c1", to: "c2", directed: true, state: "compare" });
    edges.push({ from: "c2", to: "c3", directed: true, state: "active" });
    edges.push({ from: "c3", to: "s3", directed: true, state: "active" });
    edges.push({ from: "s3", to: "s2", directed: true, state: "active" });
    edges.push({ from: "s2", to: "s1", directed: true, state: "found" });
    labels.push({ id: "m1", x: 162, y: 101, text: "像呼叫本地函式", anchor: "start" });
    labels.push({ id: "m2", x: 162, y: 171, text: "marshal：參數轉成 XDR", anchor: "start" });
    labels.push({ id: "m3", x: 340, y: 230, text: "訊息（程序編號＋參數）" });
    labels.push({ id: "m4", x: 518, y: 101, text: "unmarshal 後呼叫", anchor: "end" });
    labels.push({ id: "m6", x: 518, y: 171, text: "交給 server stub", anchor: "end" });
    labels.push({ id: "m5", x: 340, y: 270, text: "回傳值沿原路回去：server stub marshal → client stub unmarshal → 回傳給呼叫者" });
    return { width: 680, height: 290, nodes, edges, labels };
  });
})();
