/* =====================================================================
   Interrupts and Dual-Mode Operation（中斷與雙重模式）主題的視覺化
   - os-basics-trap : 輸入一段 user 程式／事件序列（add、write、getpid、div0、hlt、cli、
                      settimer、clock、timer、disk），逐步看 mode bit 切換、保存狀態、
                      查 interrupt vector、handler、iret 回 user 或終止 process
   - os-basics-priv : 特權指令判斷小工具：選一條指令與目前的 mode，看 CPU 怎麼處理
   - 靜態圖：os-basics-event-kinds、os-basics-mode-switch、os-basics-base-limit、
             os-basics-syscall-flow、os-basics-boot
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/os-basics.c 原封不動取出
  const CODE = [
    "/* ---------- 硬體：發生中斷、trap 或例外時 CPU 自動做的事 ---------- */",
    "void raiseTrap(int vec) {",
    "  kstack[ksp++] = cpu;               /* 1. 保存 PC、mode bit 等狀態到 kernel stack */",
    "  cpu.mode = KERNEL;                 /* 2. mode bit 設成 0：切到 kernel mode */",
    "  cpu.ifl = 0;                       /* 3. 暫時關掉 maskable 中斷 */",
    "  vector[vec]();                     /* 4. 查 interrupt vector，跳到對應的 handler */",
    "  if (proc[cur].alive) cpu = kstack[--ksp];   /* 5. iret：還原 PC 與 mode bit，回 user */",
    "  else ksp--;                        /* process 已被終止：不回去，丟掉保存的狀態 */",
    "}",
    "",
    "void killCurrent(const char *why) {",
    "  printf(\"  OS 終止 P%d：%s\\n\", proc[cur].pid, why);",
    "  proc[cur].alive = 0;",
    "}",
    "",
    "/* ---------- 各種 handler（kernel mode 下執行） ---------- */",
    "void divZeroHandler(void) { killCurrent(\"除以零（例外）\"); }",
    "void protHandler(void) { killCurrent(\"user mode 執行特權指令或存取非法位址\"); }",
    "",
    "void diskHandler(void) {",
    "  diskIrq = 0;                       /* 回應裝置、清掉中斷原因 */",
    "  printf(\"  disk ISR：資料讀完，喚醒等待的 process\\n\");",
    "}",
    "",
    "void contextSwitch(void) {           /* 換另一個 process：改掉 iret 要還原的狀態 */",
    "  proc[cur].ctx = kstack[ksp - 1];",
    "  cur = 1 - cur;",
    "  kstack[ksp - 1] = proc[cur].ctx;",
    "}",
    "",
    "void timerHandler(void) {",
    "  timerCount = quantum;              /* 重新載入計數器 */",
    "  if (switchOnTimer && proc[1 - cur].alive) contextSwitch();",
    "}",
    "",
    "void syscallHandler(void) {",
    "  Regs *u = &kstack[ksp - 1];        /* user 的暫存器保存在 kernel stack 上 */",
    "  long n = u->rax;                   /* rax = system call 編號 */",
    "  if (n < 0 || n >= NSYS || !sysTable[n]) { u->rax = -ENOSYS; return; }",
    "  u->rax = sysTable[n](u->rdi, u->rsi, u->rdx);   /* 回傳值放回 rax */",
    "}",
    "",
    "long sysWrite(long fd, long buf, long count) {",
    "  if (fd != 1 || !addrLegal(buf) || !addrLegal(buf + count - 1)) return -14;  /* 先檢查 user 給的位址 */",
    "  int n = (int)count;",
    "  if (outLen + n > (int)sizeof outBuf - 1) n = (int)sizeof outBuf - 1 - outLen;  /* 可能寫少於 count */",
    "  for (int i = 0; i < n; i++) outBuf[outLen++] = 'a' + (char)((buf + i) % 26);",
    "  return n;",
    "}",
    "",
    "long sysGetpid(long a, long b, long c) { (void)a; (void)b; (void)c; return proc[cur].pid; }",
    "",
    "/* ---------- CPU 執行一條 user 指令 ---------- */",
    "void cpuStep(void) {",
    "  Instr in = proc[cur].prog[cpu.pc];",
    "  if (isPrivileged(in.op) && cpu.mode == USER) {    /* 硬體檢查 mode bit */",
    "    raiseTrap(V_PROT);                              /* 不執行，改成 trap 給 OS */",
    "    return;",
    "  }",
    "  cpu.pc++;                                         /* PC 先指向下一條 */",
    "  switch (in.op) {",
    "    case ADD: cpu.rax += in.a; break;",
    "    case DIV:",
    "      if (in.a == 0) { cpu.pc--; raiseTrap(V_DIVZERO); return; }   /* fault：PC 留在這條 */",
    "      cpu.rax /= in.a; break;",
    "    case SYSCALL: cpu.rax = in.a; raiseTrap(V_SYSCALL); break;     /* trap：回到下一條 */",
    "    case LOADMEM: if (!addrLegal(in.a)) { cpu.pc--; raiseTrap(V_PROT); return; } break;",
    "    default: break;",
    "  }",
    "  if (!proc[cur].alive) return;",
    "  if (--timerCount == 0) raiseTrap(V_TIMER);        /* 指令邊界檢查中斷 */",
    "  else if (diskIrq && cpu.ifl) raiseTrap(V_DISK);",
    "}"
  ];
  const CODE_PRIV = [
    "int isPrivileged(enum Op op) {",
    "  return op == HLT || op == CLI || op == SETTIMER;   /* 停機、關中斷、設定 timer */",
    "}",
    "",
    "void cpuStep(void) {",
    "  Instr in = proc[cur].prog[cpu.pc];",
    "  if (isPrivileged(in.op) && cpu.mode == USER) {    /* 硬體檢查 mode bit */",
    "    raiseTrap(V_PROT);                              /* 不執行，改成 trap 給 OS */",
    "    return;",
    "  }",
    "  cpu.pc++;                                         /* PC 先指向下一條 */"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const lp = (s) => CODE_PRIV.findIndex((l) => l.includes(s)) + 1;

  // ===================== 靜態圖 =====================
  figure("os-basics-event-kinds", () => ({
    width: 700, height: 250,
    nodes: [
      { id: "hw", label: "硬體中斷", x: 120, y: 55, shape: "box", w: 170, h: 40, state: "compare", sub: "timer、disk、鍵盤：非同步" },
      { id: "trap", label: "trap", x: 120, y: 130, shape: "box", w: 170, h: 40, state: "active", sub: "syscall 指令：同步、故意的" },
      { id: "exc", label: "例外", x: 120, y: 205, shape: "box", w: 170, h: 40, state: "removed", sub: "除以零、page fault：同步" },
      { id: "vec", label: "vector", x: 350, y: 130, shape: "box", w: 110, h: 150, state: "default" },
      { id: "r1", label: "回到下一條", x: 580, y: 55, shape: "box", w: 180, h: 40, state: "found" },
      { id: "r2", label: "回到下一條", x: 580, y: 130, shape: "box", w: 180, h: 40, state: "found" },
      { id: "r3", label: "重做 或 終止", x: 580, y: 205, shape: "box", w: 180, h: 40, state: "removed" },
    ],
    edges: [
      { from: "hw", to: "vec", directed: true }, { from: "trap", to: "vec", directed: true }, { from: "exc", to: "vec", directed: true },
      { from: "vec", to: "r1", directed: true }, { from: "vec", to: "r2", directed: true }, { from: "vec", to: "r3", directed: true },
    ],
    labels: [
      { id: "t1", x: 120, y: 14, text: "三種來源", cls: "title" },
      { id: "t2", x: 350, y: 14, text: "同一張向量表", cls: "title" },
      { id: "t3", x: 580, y: 14, text: "處理完回到哪裡", cls: "title" },
      { id: "s1", x: 580, y: 88, text: "被打斷的指令已做完", anchor: "middle" },
      { id: "s2", x: 580, y: 163, text: "syscall 已做完", anchor: "middle" },
      { id: "s3", x: 580, y: 238, text: "page fault 重做、除以零終止", anchor: "middle" },
    ],
  }));

  figure("os-basics-mode-switch", () => ({
    width: 640, height: 230,
    nodes: [
      { id: "u", label: "user mode", x: 110, y: 115, shape: "box", w: 150, h: 56, state: "compare", sub: "mode bit = 1" },
      { id: "k", label: "kernel mode", x: 530, y: 115, shape: "box", w: 150, h: 56, state: "active", sub: "mode bit = 0" },
      { id: "in", label: "中斷 / trap / 例外", x: 320, y: 45, shape: "box", w: 200, h: 38, state: "default" },
      { id: "out", label: "iret（特權指令）", x: 320, y: 185, shape: "box", w: 200, h: 38, state: "default" },
    ],
    edges: [
      { from: "u", to: "in", directed: true }, { from: "in", to: "k", directed: true },
      { from: "k", to: "out", directed: true }, { from: "out", to: "u", directed: true },
    ],
    labels: [
      { id: "a", x: 320, y: 12, text: "硬體自動把 mode bit 設成 0", anchor: "middle" },
      { id: "b", x: 320, y: 220, text: "OS 處理完才把 mode bit 還原成 1", anchor: "middle" },
    ],
  }));

  figure("os-basics-base-limit", () => ({
    width: 700, height: 230,
    nodes: [
      { id: "cpu", label: "CPU 位址", x: 70, y: 95, shape: "box", w: 110, h: 40, state: "compare" },
      { id: "d1", label: "≥ base？", x: 230, y: 95, shape: "box", w: 130, h: 40, state: "default" },
      { id: "d2", label: "< base+limit？", x: 430, y: 95, shape: "box", w: 170, h: 40, state: "default" },
      { id: "mem", label: "記憶體", x: 620, y: 95, shape: "box", w: 100, h: 40, state: "found" },
      { id: "trap", label: "trap 給 OS", x: 330, y: 190, shape: "box", w: 160, h: 40, state: "removed" },
    ],
    edges: [
      { from: "cpu", to: "d1", directed: true }, { from: "d1", to: "d2", directed: true }, { from: "d2", to: "mem", directed: true },
      { from: "d1", to: "trap", directed: true }, { from: "d2", to: "trap", directed: true },
    ],
    labels: [
      { id: "ex", x: 350, y: 22, text: "例：base = 1000、limit = 500 → 合法位址 1000～1499", anchor: "middle", cls: "strong" },
      { id: "y1", x: 318, y: 80, text: "是", anchor: "middle", cls: "ok" },
      { id: "y2", x: 545, y: 80, text: "是", anchor: "middle", cls: "ok" },
      { id: "n1", x: 258, y: 150, text: "否", anchor: "middle", cls: "warn" },
      { id: "n2", x: 410, y: 150, text: "否", anchor: "middle", cls: "warn" },
      { id: "hw", x: 620, y: 190, text: "每次存取都由硬體檢查", anchor: "middle" },
    ],
  }));

  figure("os-basics-syscall-flow", () => ({
    width: 720, height: 270,
    nodes: [
      { id: "app", label: "write(1, buf, 5)", x: 110, y: 70, shape: "box", w: 180, h: 40, state: "compare" },
      { id: "lib", label: "libc 包裝", x: 360, y: 70, shape: "box", w: 160, h: 40, state: "compare", sub: "rax = 1，參數放 rdi、rsi、rdx" },
      { id: "sc", label: "syscall 指令", x: 600, y: 70, shape: "box", w: 160, h: 40, state: "active", sub: "trap：mode bit 1 → 0" },
      { id: "h", label: "syscall handler", x: 600, y: 200, shape: "box", w: 170, h: 40, state: "active", sub: "查 vector 進來" },
      { id: "tb", label: "table[1]", x: 360, y: 200, shape: "box", w: 160, h: 40, state: "active", sub: "用 rax 當索引" },
      { id: "fn", label: "sys_write()", x: 110, y: 200, shape: "box", w: 180, h: 40, state: "found" },
    ],
    edges: [
      { from: "app", to: "lib", directed: true }, { from: "lib", to: "sc", directed: true }, { from: "sc", to: "h", directed: true },
      { from: "h", to: "tb", directed: true }, { from: "tb", to: "fn", directed: true }, { from: "fn", to: "app", directed: true, dashed: true },
    ],
    labels: [
      { id: "u", x: 20, y: 18, text: "USER MODE", anchor: "start", cls: "title" },
      { id: "k", x: 20, y: 256, text: "KERNEL MODE", anchor: "start", cls: "title" },
      { id: "r", x: 122, y: 135, text: "回傳值放 rax，iret 回 user", anchor: "start" },
      { id: "ad", x: 110, y: 36, text: "應用程式呼叫 API", anchor: "middle" },
      { id: "fd", x: 110, y: 236, text: "檢查位址、寫出、回傳", anchor: "middle" },
    ],
  }));

  figure("os-basics-boot", () => {
    const S = [
      ["fw", "韌體", "BIOS / UEFI", "ROM / flash"],
      ["bb", "boot block", "只知道下一段在哪", "磁碟固定位置"],
      ["bl", "bootloader", "GRUB：載入 kernel", "磁碟"],
      ["kn", "kernel", "偵測硬體、掛 root", "記憶體"],
      ["init", "init", "PID 1，如 systemd", "user space"],
    ];
    return {
      width: 720, height: 170,
      nodes: S.map(([id, label, sub], i) => ({ id, label, sub, x: 72 + i * 144, y: 85, shape: "box", w: 124, h: 44, state: i === 0 ? "compare" : i === 4 ? "found" : "default" })),
      edges: S.slice(1).map((s, i) => ({ from: S[i][0], to: s[0], directed: true })),
      labels: S.map(([id, , , where], i) => ({ id: "w" + id, x: 72 + i * 144, y: 40, text: where, anchor: "middle", cls: "title" })),
    };
  });

  // ===================== os-basics-trap =====================
  const TOK = {
    add: { kind: "ins", label: "add" },
    clock: { kind: "ins", label: "讀時鐘" },
    write: { kind: "sys", label: "write()", no: 1, fn: "sys_write" },
    getpid: { kind: "sys", label: "getpid()", no: 39, fn: "sys_getpid" },
    div0: { kind: "div", label: "除以 0" },
    hlt: { kind: "priv", label: "hlt" },
    cli: { kind: "priv", label: "cli" },
    settimer: { kind: "priv", label: "設定 timer" },
    timer: { kind: "evt", label: "[timer 到期]", vec: 32 },
    disk: { kind: "evt", label: "[disk 中斷]", vec: 46 },
  };
  const VEC = [[0, "0 除以零"], [13, "13 保護錯誤"], [32, "32 timer"], [46, "46 disk"], [128, "128 syscall"]];
  const VY = (v) => 78 + VEC.findIndex((e) => e[0] === v) * 38;
  const MAXTOK = 7, MAXSPECIAL = 3;

  register("os-basics-trap", function (root) {
    const W = 760, H = 380;
    const player = new Player(root, {
      title: "一次 Trap 的完整旅程",
      width: W, height: H, code: CODE, wide: true,
      legend: [["compare", "目前執行"], ["active", "kernel 正在處理"], ["new", "剛保存／剛寫入"], ["found", "完成"], ["removed", "出錯、被終止"]],
    });

    let S;   // 動畫用的模型
    function reset(tokens) {
      S = {
        prog: tokens.map((t) => ({ t, st: "default" })),
        proc: "P1", pc: 0, mode: 1, ifl: 1, rax: "—", raxSt: "default",
        saved: null, savedSt: "new", vec: null, handler: null, handlerSt: "active", sys: null, sysSt: "active",
        p2: false,
      };
    }
    // 程式清單上 PC 指向第幾格（事件格不是指令，PC 會跳過）
    function nextIns(i) {
      let k = i;
      while (k < S.prog.length && TOK[S.prog[k].t].kind === "evt") k++;
      return k;
    }
    function insNo(i) {                  // 第幾條「指令」（事件不算），從 1 開始
      let n = 0;
      for (let k = 0; k <= i && k < S.prog.length; k++) if (TOK[S.prog[k].t].kind !== "evt") n++;
      return n;
    }
    const pcText = () => (S.pc >= S.prog.length ? "PC = 結束" : "PC = " + insNo(S.pc));

    function frame(caption, line) {
      const nodes = [], edges = [], pointers = [], labels = [];
      labels.push({ id: "tp", x: 95, y: 22, text: S.p2 ? "P1 的程式（P2 執行中）" : "USER 程式（" + S.proc + "）", cls: "title" });
      labels.push({ id: "tc", x: 300, y: 22, text: "CPU", cls: "title" });
      labels.push({ id: "tv", x: 505, y: 22, text: "INTERRUPT VECTOR", cls: "title" });
      labels.push({ id: "th", x: 680, y: 22, text: "HANDLER", cls: "title" });
      S.prog.forEach((p, i) => {
        const d = TOK[p.t];
        let st = p.st;
        if (S.p2 && st === "default") st = "muted";
        nodes.push({ id: "p" + i, label: d.kind === "evt" ? d.label : insNo(i) + "  " + d.label, x: 95, y: 60 + i * 44, shape: "box", w: 140, h: 34, state: d.kind === "evt" && st === "default" ? "ghost" : st });
      });
      if (S.pc < S.prog.length && !S.p2 && S.mode === 1) pointers.push({ id: "pc", label: "PC", target: "p" + S.pc, dir: "right", state: "compare" });
      nodes.push({ id: "mode", label: S.mode ? "mode = 1 user" : "mode = 0 kernel", x: 300, y: 62, shape: "box", w: 160, h: 38, state: S.mode ? "compare" : "active" });
      nodes.push({ id: "pcv", label: S.p2 ? "PC = P2 的" : pcText(), x: 300, y: 112, shape: "box", w: 160, h: 34, state: "default" });
      nodes.push({ id: "rax", label: "rax = " + (S.p2 ? "P2 的" : S.rax), x: 300, y: 156, shape: "box", w: 160, h: 34, state: S.raxSt });
      nodes.push({ id: "ifl", label: S.ifl ? "中斷：開" : "中斷：關", x: 300, y: 200, shape: "box", w: 160, h: 34, state: S.ifl ? "default" : "muted" });
      labels.push({ id: "ks", x: 300, y: 262, text: "kernel stack（保存的狀態）" });
      nodes.push(S.saved
        ? { id: "kst", label: S.saved, x: 300, y: 300, shape: "box", w: 170, h: 40, state: S.savedSt }
        : { id: "kst", label: "（空）", x: 300, y: 300, shape: "box", w: 170, h: 40, state: "ghost" });
      VEC.forEach(([v, t]) => nodes.push({ id: "v" + v, label: t, x: 505, y: VY(v), shape: "box", w: 150, h: 30, state: S.vec === v ? "active" : "default" }));
      if (S.handler) {
        nodes.push({ id: "hd", label: S.handler, x: 680, y: VY(S.vec), shape: "box", w: 130, h: 34, state: S.handlerSt });
        edges.push({ from: "v" + S.vec, to: "hd", directed: true, state: "active" });
      }
      if (S.sys !== null) {
        labels.push({ id: "st", x: 680, y: 290, text: "SYSCALL TABLE", cls: "title" });
        [[1, "1 sys_write"], [39, "39 sys_getpid"]].forEach(([n, t], k) =>
          nodes.push({ id: "s" + n, label: t, x: 680, y: 318 + k * 36, shape: "box", w: 140, h: 30, state: S.sys === n ? S.sysSt : "default" }));
        if (S.sys > 0) edges.push({ from: "hd", to: "s" + S.sys, directed: true, state: "active" });
      }
      return { nodes, edges, pointers, labels, caption, line };
    }

    // 硬體的共同步驟：保存 → mode 0 → 查表
    function enter(r, vec, handler, why) {
      S.saved = "PC=" + (S.pc >= S.prog.length ? "結束" : insNo(S.pc)) + " mode=1";
      S.savedSt = "new";
      r.push(frame(`硬體把 <b>PC（= ${S.pc >= S.prog.length ? "結束" : "第 " + insNo(S.pc) + " 條"}）</b>和 mode bit 等狀態存進 kernel stack。${why}`, ln("kstack[ksp++] = cpu;")));
      S.mode = 0; S.ifl = 0; S.savedSt = "default";
      r.push(frame(`mode bit 從 1 改成 <b>0</b>：切到 kernel mode，之後才能執行特權指令；同時暫時關掉 maskable 中斷，避免保存狀態時又被打斷。這一步是<b>硬體自動</b>做的，user 程式沒辦法自己改 mode bit。`, [ln("cpu.mode = KERNEL;"), ln("cpu.ifl = 0;")]));
      S.vec = vec; S.handler = handler; S.handlerSt = "active";
      r.push(frame(`用編號 <b>${vec}</b> 查 interrupt vector，直接跳到 <b>${handler}</b>。不用一個一個問「是誰發的」，這就是向量表的好處。`, ln("vector[vec]();")));
    }
    function leave(r, where) {
      S.mode = 1; S.ifl = 1; S.saved = null; S.vec = null; S.handler = null; S.sys = null;
      r.push(frame(`<b>iret</b>（特權指令）從 kernel stack 還原 PC 與 mode bit：mode bit 回到 <b>1</b>，${where}`, ln("if (proc[cur].alive) cpu = kstack")));
    }
    function kill(r, i, why) {
      S.prog[i].st = "removed";
      S.handlerSt = "removed";
      for (let k = i + 1; k < S.prog.length; k++) S.prog[k].st = "muted";
      r.push(frame(`${why}OS 終止 ${S.proc}（UNIX 會送 signal，程式沒處理就結束）。<b>不執行 iret</b>，保存的狀態直接丟掉，排程器改挑別的 process；後面的指令都不會執行。`, [ln("proc[cur].alive = 0;"), ln("else ksp--;")]));
      S.saved = null; S.vec = null;
    }

    function run(tokens, swap) {
      reset(tokens);
      const r = new Recorder();
      r.push(frame(`${S.proc} 在 <b>user mode</b>（mode bit = 1）執行。序列：${tokens.map(esc).join("、")}。按播放或下一步開始。`, null));
      let alive = true;
      for (let i = 0; i < S.prog.length && alive; i++) {
        const t = S.prog[i].t, d = TOK[t];
        if (d.kind === "evt") {
          S.prog[i].st = "active";
          S.pc = nextIns(i + 1);
          const what = t === "timer"
            ? `上一條指令做完（<b>指令邊界</b>），timer 計數器減到 0，拉起中斷。這個中斷和目前在跑哪條指令無關，是<b>非同步</b>的。`
            : `disk controller 拉起 interrupt-request line。CPU 在<b>指令邊界</b>檢查到，而且「中斷：開」，所以接受這個中斷（非同步）。`;
          r.push(frame(what, t === "timer" ? ln("if (--timerCount == 0)") : ln("else if (diskIrq && cpu.ifl)")));
          enter(r, d.vec, t === "timer" ? "timer ISR" : "disk ISR", "被打斷的指令已經做完，所以存的是<b>下一條</b>的位址，回來不用重做。");
          if (t === "timer") {
            r.push(frame(`timer ISR 重新載入計數器（quantum），讓下一個時間片結束時還會再中斷。OS 就是靠這個保證一定拿得回 CPU，user 程式就算寫成無窮迴圈也霸佔不了。`, ln("重新載入計數器")));
            if (swap) {
              S.handlerSt = "found";
              r.push(frame(`時間片用完，排程器決定換人：把 ${S.proc} 保存的狀態搬進它的 PCB，換成 P2 的狀態，iret 就會回到 P2。<b>這才是 context switch</b>；中斷本身只保存、還原同一個 process 的狀態。`, [ln("proc[cur].ctx = kstack[ksp - 1];"), ln("cur = 1 - cur;"), ln("kstack[ksp - 1] = proc[cur].ctx;")]));
              const back = S.pc >= S.prog.length ? "結束" : "第 " + insNo(S.pc) + " 條";
              S.mode = 1; S.ifl = 1; S.saved = null; S.vec = null; S.handler = null; S.p2 = true; S.proc = "P2";
              r.push(frame(`iret 還原的是 <b>P2</b> 的 PC 與 mode bit，CPU 回到 user mode 執行 P2。P1 留在 ready queue，PCB 裡記著它要從${back}繼續。`, ln("if (proc[cur].alive) cpu = kstack")));
              S.p2 = false; S.proc = "P1";
              S.prog[i].st = "found";
              r.push(frame(`（P2 跑完它的時間片後，timer 再次中斷，排程器切回 P1。）iret 從 P1 的 PCB 還原：PC = ${back}，mode bit = 1，P1 好像什麼都沒發生一樣繼續。`, ln("if (proc[cur].alive) cpu = kstack")));
              continue;
            }
            S.handlerSt = "found";
            leave(r, `回到原本的 ${S.proc}（這次不換 process），從${S.pc >= S.prog.length ? "程式結尾" : "第 " + insNo(S.pc) + " 條"}繼續。`);
          } else {
            S.handlerSt = "found";
            r.push(frame(`disk ISR 回應裝置、清掉中斷原因，把等這筆資料的 process 從 waiting 移到 ready（I/O 的細節在 I/O 頁）。中斷處理完，被打斷的 ${S.proc} 不一定要換掉。`, ln("回應裝置、清掉中斷原因")));
            leave(r, `回到 ${S.proc}，從${S.pc >= S.prog.length ? "程式結尾" : "第 " + insNo(S.pc) + " 條"}繼續。`);
          }
          S.prog[i].st = "found";
          continue;
        }
        S.pc = i;
        S.prog[i].st = "compare";
        const no = insNo(i);
        if (d.kind === "ins") {
          r.push(frame(`第 ${no} 條 <b>${esc(d.label)}</b>：一般指令，不會影響 OS 或別的 process，user mode 直接執行。`, t === "add" ? ln("case ADD:") : ln("default: break;")));
          S.prog[i].st = "found";
          S.pc = nextIns(i + 1);
          continue;
        }
        if (d.kind === "sys") {
          S.rax = String(d.no); S.raxSt = "new";
          r.push(frame(`第 ${no} 條 <b>${d.label}</b>：C library 把 system call 編號 <b>${d.no}</b> 放進 rax${t === "write" ? "，參數 fd、buf、count 放進 rdi、rsi、rdx" : ""}，然後執行 <b>syscall</b> 指令。syscall 是 trap，<b>不是</b>特權指令，user mode 就能執行，這是進 kernel 唯一的合法入口。`, ln("case SYSCALL")));
          S.raxSt = "default";
          S.pc = nextIns(i + 1);
          S.prog[i].st = "active";
          enter(r, 128, "sys handler", "trap 由這條指令故意引起（<b>同步</b>），這條已經「做完」，所以存的是<b>下一條</b>。");
          S.sys = 0;
          r.push(frame(`handler 從 kernel stack 上保存的暫存器讀出 rax = ${d.no}，當作索引查 <b>system call table</b>。編號超出範圍或沒有這個服務就回傳 -ENOSYS。user 程式只能進這張表裡登記的入口，不能呼叫任意 kernel 函式。`, ln("long n = u->rax;")));
          S.sys = d.no; S.sysSt = "active"; S.handler = d.fn;
          const ret = t === "write" ? 5 : 100;
          r.push(frame(t === "write"
            ? `table[1] = <b>sys_write</b>。它先檢查 buf 的位址在不在這個 process 的合法範圍（不能讓 user 騙 kernel 寫到別人的記憶體），再寫出資料。`
            : `table[39] = <b>sys_getpid</b>，直接從目前 process 的 PCB 讀出 pid。`, t === "write" ? ln("if (fd != 1") : ln("return proc[cur].pid")));
          S.rax = String(ret); S.raxSt = "new"; S.sysSt = "found"; S.handlerSt = "found";
          r.push(frame(t === "write"
            ? `寫出 5 個 byte，回傳值 <b>5</b> 放回保存的 rax（實際寫出的量可能少於 count，程式要檢查回傳值）。`
            : `回傳值 pid = <b>100</b> 放回保存的 rax。`, ln("u->rax = sysTable[n]")));
          S.raxSt = "default";
          leave(r, `回到 ${S.proc} 第 ${S.pc >= S.prog.length ? "（結尾）" : insNo(S.pc) + " 條"}。對程式來說，${d.label} 就像一次普通的函式呼叫，回傳值在 rax。`);
          S.prog[i].st = "found";
          continue;
        }
        if (d.kind === "div") {
          r.push(frame(`第 ${no} 條 <b>除以 0</b>：ALU 發現除數是 0，這條指令沒辦法完成 → <b>例外</b>（fault）。PC 停在<b>這一條</b>：fault 存的是出錯指令本身的位址（像 page fault 處理完要重做同一條）。`, ln("if (in.a == 0)")));
          S.prog[i].st = "removed";
          enter(r, 0, "div0 handler", "例外也是由這條指令引起，所以是<b>同步</b>的。");
          kill(r, i, "handler 判斷這是程式本身的錯誤，沒辦法修好再重做，");
          alive = false;
          break;
        }
        if (d.kind === "priv") {
          r.push(frame(`第 ${no} 條 <b>${esc(d.label)}</b> 是<b>特權指令</b>。CPU 執行前先看 mode bit = 1（user）→ <b>不執行</b>，改成產生 trap。user 程式「可以嘗試」執行特權指令，只是不會成功。`, [ln("isPrivileged(in.op) && cpu.mode == USER"), ln("不執行，改成 trap")]));
          S.prog[i].st = "removed";
          enter(r, 13, "prot handler", "這條根本沒被執行，PC 仍指向它。");
          kill(r, i, `${esc(d.label)} 若讓 user 執行，${t === "hlt" ? "整台機器會停下來" : t === "cli" ? "OS 就再也收不到 timer 中斷、拿不回 CPU" : "程式就能讓自己永遠不被 timer 打斷"}。保護錯誤的 handler `);
          alive = false;
          break;
        }
      }
      if (alive) {
        S.pc = S.prog.length;
        r.push(frame(`序列執行完畢，${S.proc} 一直在 user mode 和 kernel mode 之間來回：<b>進 kernel 只能靠中斷、trap、例外</b>（硬體把 mode bit 設成 0），<b>回 user 靠 iret</b>（特權指令）。`, null));
      } else {
        r.push(frame(`${S.proc} 已被終止。比較一下：system call 和中斷處理完都會 iret 回來，例外與非法的特權指令則由 OS 決定結束這個 process。`, null));
      }
      return r.frames;
    }

    const inp = ui.input(player, { placeholder: "add write timer …", value: "add write timer add", width: 220 });
    let swap = true;
    function warn(msg) {
      player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    function go() {
      const raw = inp.value.trim().toLowerCase();
      const tokens = raw.split(/[\s,，、]+/).filter(Boolean);
      const bad = tokens.filter((t) => !TOK[t]);
      let msg = null;
      if (!tokens.length) msg = "請輸入至少一個項目，例如：add write add。";
      else if (bad.length) msg = `看不懂「${esc(bad[0])}」。可以用：add、clock（讀時鐘）、write、getpid（system call）、div0（除以零）、hlt、cli、settimer（特權指令）、timer、disk（中斷事件）。`;
      else if (tokens.length > MAXTOK) msg = `最多 ${MAXTOK} 個項目（目前 ${tokens.length} 個），畫面才放得下。`;
      else if (tokens.filter((t) => TOK[t].kind !== "ins").length > MAXSPECIAL) msg = `system call、中斷、例外、特權指令合計最多 ${MAXSPECIAL} 個，每個都要走十步左右，太多會很長。`;
      if (msg) {
        inp.classList.add("is-error");
        setTimeout(() => inp.classList.remove("is-error"), 700);
        warn(msg);
        return;
      }
      player.load(run(tokens, swap));
    }
    ui.button(player, "執行", go);
    const swapBtn = ui.button(player, "timer 到期：換 process", () => {
      swap = !swap;
      swapBtn.textContent = swap ? "timer 到期：換 process" : "timer 到期：不換";
      go();
    }, "ghost");
    const EX = [
      ["例：system call", "add write add"],
      ["例：timer 中斷", "add add timer add"],
      ["例：除以零", "add div0 add"],
      ["例：user 執行 hlt", "clock hlt add"],
      ["例：disk 中斷", "add disk getpid"],
    ];
    EX.forEach(([name, seq]) => ui.button(player, name, () => { inp.value = seq; go(); }, "ghost"));
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });

    const demo = run(["add", "write", "timer", "add"], true);
    demo[0].caption = iconHTML("play") + " 按播放看示範：P1 先做一次 write() system call，接著 timer 到期換到 P2 再換回來。也可以自己輸入序列。";
    player.load(demo, { autoplay: false });
  });

  // ===================== os-basics-priv =====================
  const INS = [
    ["settimer", "設定 timer 的值", true, "能改 timer 就能讓自己永遠不被中斷，霸佔 CPU"],
    ["clock", "讀取時鐘", false, "只是讀時間，不會影響 OS 或別的 process"],
    ["clearmem", "清除（整塊）記憶體", true, "可能把 OS 或別的 process 的資料清掉"],
    ["trap", "執行 trap／syscall", false, "這是 user 進 kernel 的合法入口；若它是特權指令，user 程式就永遠沒辦法請 OS 服務"],
    ["cli", "關閉中斷", true, "中斷關了，timer 中斷進不來，OS 拿不回 CPU"],
    ["lidt", "修改 interrupt vector（LIDT）", true, "能換掉向量表，就能讓自己的程式以 kernel 權限執行"],
    ["io", "直接存取 I/O 裝置（in／out）", true, "可以繞過檔案權限直接讀寫磁碟"],
    ["hlt", "停機（HLT）", true, "整台機器停下來，所有 process 都不能跑"],
    ["cr0", "寫控制暫存器（MOV CR0）", true, "能關掉分頁與記憶體保護"],
    ["lgdt", "載入描述表（LGDT）", true, "能改寫記憶體分段與權限設定"],
    ["baselimit", "載入 base／limit 暫存器", true, "能把自己的合法位址範圍放大到整個記憶體"],
    ["iret", "從 kernel 回 user（iret）", true, "會改寫 mode bit 與 PC；若 user 能隨意用，就能偽造返回狀態"],
    ["add", "一般運算（add）", false, "只改自己的暫存器"],
    ["load", "讀寫自己的變數", false, "位址在自己的合法範圍內，硬體檢查通過就直接存取"],
  ];

  register("os-basics-priv", function (root) {
    const W = 640, H = 330;
    const player = new Player(root, {
      title: "Privileged Instruction 特權指令判斷",
      width: W, height: H, code: CODE_PRIV, wide: true,
      legend: [["compare", "目前判斷"], ["found", "執行"], ["removed", "trap 給 OS"], ["visited", "判斷過的指令"]],
    });
    let mode = 1;           // 1 = user, 0 = kernel
    const hist = [];        // [key, privileged]

    function frame(cur, stage, caption, line) {
      const it = cur ? INS.find((x) => x[0] === cur) : null;
      const nodes = [], edges = [], labels = [];
      nodes.push({ id: "ins", label: it ? it[1] : "選一條指令", x: 200, y: 45, shape: "box", w: 300, h: 40, state: it ? "compare" : "ghost" });
      nodes.push({ id: "md", label: mode ? "mode = 1 user" : "mode = 0 kernel", x: 520, y: 45, shape: "box", w: 160, h: 40, state: mode ? "compare" : "active" });
      if (stage >= 1) {
        nodes.push({ id: "d1", label: "特權指令？", x: 200, y: 125, shape: "box", w: 160, h: 38, state: stage === 1 ? "compare" : "default" });
        edges.push({ from: "ins", to: "d1", directed: true });
      }
      if (stage >= 2 && it) {
        if (!it[2]) {
          nodes.push({ id: "ok", label: "直接執行", x: 200, y: 215, shape: "box", w: 160, h: 40, state: "found" });
          edges.push({ from: "d1", to: "ok", directed: true, state: "found" });
          labels.push({ id: "no", x: 215, y: 172, text: "否", anchor: "start", cls: "ok" });
        } else {
          nodes.push({ id: "d2", label: "mode bit？", x: 450, y: 125, shape: "box", w: 160, h: 38, state: stage === 2 ? "compare" : "default" });
          edges.push({ from: "d1", to: "d2", directed: true });
          labels.push({ id: "yes", x: 325, y: 112, text: "是", anchor: "middle", cls: "warn" });
          if (stage >= 3) {
            if (mode) {
              nodes.push({ id: "tp", label: "trap → OS 處理", x: 450, y: 215, shape: "box", w: 180, h: 40, state: "removed" });
              edges.push({ from: "d2", to: "tp", directed: true, state: "removed" });
              labels.push({ id: "m1", x: 465, y: 172, text: "1（user）", anchor: "start", cls: "warn" });
            } else {
              nodes.push({ id: "ex", label: "執行", x: 450, y: 215, shape: "box", w: 180, h: 40, state: "found" });
              edges.push({ from: "d2", to: "ex", directed: true, state: "found" });
              labels.push({ id: "m0", x: 465, y: 172, text: "0（kernel）", anchor: "start", cls: "ok" });
            }
          }
        }
      }
      if (hist.length) labels.push({ id: "ht", x: 20, y: 262, text: "判斷紀錄", anchor: "start", cls: "title" });
      hist.slice(-5).forEach(([k, p], i) => nodes.push({ id: "h" + i + k, label: k, x: 70 + i * 125, y: 290, shape: "box", w: 110, h: 28, state: "visited", sub: p ? "特權" : "非特權" }));
      return { nodes, edges, labels, caption, line };
    }

    function judge(r, key) {
      const it = INS.find((x) => x[0] === key);
      r.push(frame(key, 0, `指令：<b>${it[1]}</b>，目前 mode bit = ${mode}（${mode ? "user" : "kernel"} mode）。CPU 每執行一條指令前，都會先看它是不是特權指令。`, lp("Instr in = proc[cur].prog[cpu.pc];")));
      r.push(frame(key, 1, `判斷原則：<b>會影響 OS 的控制權、或影響其他 process</b>的指令才需要特權。${it[1]}：${it[3]}。`, lp("return op == HLT")));
      if (!it[2]) {
        r.push(frame(key, 2, `<b>不是</b>特權指令 → 不管 mode bit 是多少都直接執行。`, lp("cpu.pc++;")));
      } else {
        r.push(frame(key, 2, `<b>是</b>特權指令 → 再看 mode bit。`, lp("isPrivileged(in.op) && cpu.mode == USER")));
        r.push(frame(key, 3, mode
          ? `mode bit = 1（user）→ 硬體<b>不執行</b>這條指令，改成產生 trap（x86 是 general protection fault），交給 OS 處理，通常終止這個 process。`
          : `mode bit = 0（kernel）→ OS 自己在執行，可以直接執行。`, mode ? lp("raiseTrap(V_PROT);") : lp("cpu.pc++;")));
      }
      hist.push([key, it[2]]);
    }

    const sel = document.createElement("select");
    sel.className = "vinput";
    sel.setAttribute("aria-label", "選擇指令");
    INS.forEach(([k, name]) => { const o = document.createElement("option"); o.value = k; o.textContent = name; sel.appendChild(o); });
    player.toolbar.appendChild(sel);
    function one(key) {
      const r = new Recorder();
      judge(r, key);
      player.load(r.frames);
    }
    function many(keys, intro) {
      const r = new Recorder();
      r.push(frame(null, 0, intro, null));
      keys.forEach((k) => judge(r, k));
      player.load(r.frames);
    }
    ui.button(player, "判斷", () => one(sel.value));
    const mBtn = ui.button(player, "mode：user", () => {
      mode = 1 - mode;
      mBtn.textContent = mode ? "mode：user" : "mode：kernel";
      one(sel.value);
    }, "ghost");
    ui.button(player, "例：設 timer／讀時鐘／清記憶體／trap／關中斷", () => {
      mode = 1; mBtn.textContent = "mode：user";
      many(["settimer", "clock", "clearmem", "trap", "cli"], "常見的五選項：在 user mode 下逐一判斷，哪些會被擋下來？");
    }, "ghost");
    ui.button(player, "例：x86 Ring 3", () => {
      mode = 1; mBtn.textContent = "mode：user";
      many(["cr0", "hlt", "lgdt", "lidt"], "Ring 3 就是 x86 的 user mode。這四條都動到系統設定，看看會發生什麼事。");
    }, "ghost");
    sel.addEventListener("change", () => one(sel.value));

    sel.value = "cli";
    const r = new Recorder();
    judge(r, "cli");
    r.frames[0].caption = iconHTML("play") + " 按播放看示範：user mode 嘗試執行「關閉中斷」。可以從選單選別的指令，或切換 mode。";
    player.load(r.frames, { autoplay: false });
  });
})();
