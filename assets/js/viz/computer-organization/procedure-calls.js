/* =====================================================================
   Procedure Calls and the Stack（程序呼叫與堆疊）主題的視覺化
   - pc-call-stack : 輸入 n，逐條執行 fact(n) 或 fib(n) 的 MIPS 組語；
                     左邊是暫存器，右邊是記憶體中的 stack（高位址在上、往下長），
                     每層呼叫的 frame 用分組色區分，最後顯示最大深度與用量
   - 靜態圖：呼叫六步驟、push / pop、nonleaf 不存 $ra、procedure frame、記憶體配置
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // @@CODE-BEGIN（由 .work/build_js.py 從 code/computer-organization/procedure-calls.c 的 @asm 區塊原封不動抽出）
  const CODE_FACT = [
    "main:",
    "  jal  fact                  # 呼叫前已把 n 放進 $a0",
    "  add  $s0, $v0, $zero       # 回傳值在 $v0",
    "fact:                        # int fact(int n)",
    "  addi $sp, $sp, -8          # 開 2 個 word 的 frame",
    "  sw   $ra, 4($sp)           # 存返回位址（等一下 jal 會蓋掉 $ra）",
    "  sw   $a0, 0($sp)           # 存 n（呼叫回來後還要拿來乘）",
    "  slti $t0, $a0, 2           # $t0 = (n < 2)",
    "  beq  $t0, $zero, fact_rec  # n >= 2 才遞迴",
    "  addi $v0, $zero, 1         # base case：回傳 1",
    "  j    fact_done",
    "fact_rec:",
    "  addi $a0, $a0, -1          # 引數改成 n - 1",
    "  jal  fact                  # $v0 = fact(n - 1)",
    "  lw   $a0, 0($sp)           # 取回自己的 n",
    "  mul  $v0, $a0, $v0         # n * fact(n - 1)",
    "fact_done:",
    "  lw   $ra, 4($sp)           # 取回返回位址",
    "  addi $sp, $sp, 8           # 收回 frame",
    "  jr   $ra                   # 回到呼叫者"
  ];
  const CODE_FIB = [
    "main:",
    "  jal  fib                   # 呼叫前已把 n 放進 $a0",
    "  add  $s1, $v0, $zero       # 回傳值在 $v0",
    "fib:                         # int fib(int n)",
    "  addi $sp, $sp, -12         # 開 3 個 word 的 frame",
    "  sw   $ra, 8($sp)           # 存返回位址",
    "  sw   $s0, 4($sp)           # 等一下要用 $s0，先替呼叫者存",
    "  sw   $a0, 0($sp)           # 存 n（第二次呼叫還要用）",
    "  slti $t0, $a0, 2           # $t0 = (n < 2)",
    "  beq  $t0, $zero, fib_rec   # n >= 2 才遞迴",
    "  add  $v0, $a0, $zero       # base case：回傳 n",
    "  j    fib_done",
    "fib_rec:",
    "  addi $a0, $a0, -1",
    "  jal  fib                   # $v0 = fib(n - 1)",
    "  add  $s0, $v0, $zero       # 放進 $s0：下一次呼叫後保證不變",
    "  lw   $a0, 0($sp)           # 取回 n",
    "  addi $a0, $a0, -2",
    "  jal  fib                   # $v0 = fib(n - 2)",
    "  add  $v0, $v0, $s0         # fib(n - 1) + fib(n - 2)",
    "fib_done:",
    "  lw   $s0, 4($sp)           # 還原呼叫者的 $s0",
    "  lw   $ra, 8($sp)",
    "  addi $sp, $sp, 12",
    "  jr   $ra"
  ];
  // @@CODE-END

  // ---------------- 組譯：把 CODE 每一行拆成 label 與指令 ----------------
  const BASE = 0x00400000, SP0 = 0x7ffff000;
  const REG = { $zero: 0, $v0: 2, $v1: 3, $a0: 4, $a1: 5, $a2: 6, $a3: 7, $t0: 8, $t1: 9, $s0: 16, $s1: 17, $sp: 29, $fp: 30, $ra: 31 };
  const hex = (v) => "0x" + (v >>> 0).toString(16).toUpperCase().padStart(8, "0");

  function assemble(code) {
    const prog = [], labels = {};
    code.forEach((raw, i) => {
      let s = raw.split("#")[0].trim();
      const m = s.match(/^(\w+):\s*(.*)$/);
      if (m) { labels[m[1]] = BASE + 4 * prog.length; s = m[2].trim(); }
      if (!s) return;
      const sp = s.indexOf(" ");
      const op = sp < 0 ? s : s.slice(0, sp);
      const args = sp < 0 ? [] : s.slice(sp + 1).split(",").map((a) => a.trim());
      prog.push({ op, args, line: i + 1, text: s });
    });
    return { prog, labels };
  }

  const PROGS = {
    fact: { code: CODE_FACT, fn: "fact", max: 3, frameWords: 2, regs: ["$a0", "$v0", "$t0", "$ra", "$sp"], demo: 3 },
    fib: { code: CODE_FIB, fn: "fib", max: 2, frameWords: 3, regs: ["$a0", "$v0", "$t0", "$s0", "$ra", "$sp"], demo: 2 },
  };
  for (const k in PROGS) Object.assign(PROGS[k], assemble(PROGS[k].code));

  const TONES = 6;
  const tone = (d) => "g" + (((d - 1) % TONES) + 1);
  const W = 660, H = 400;
  const SLOT_X = 372, SLOT_W = 176, SLOT_H = 24, SLOT_TOP = 70, SLOT_GAP = 26;
  const slotY = (k) => SLOT_TOP + SLOT_GAP * k;           // k = 0 是呼叫前的頂端（main 的 frame）

  // ---------------- 執行：每一條指令產生一個 frame ----------------
  function simulate(key, n) {
    const P = PROGS[key];
    const R = new Array(32).fill(0);
    R[REG.$a0] = n; R[REG.$sp] = SP0; R[REG.$s0] = 99;
    const mem = {};                    // 位址 -> { val, what, depth, live }
    const calls = [];                  // 目前的呼叫鏈：{ fn, n, retAddr }
    const lineOfAddr = (a) => { const ins = P.prog[(a - BASE) / 4]; return ins ? ins : null; };
    const where = (a) => {             // $ra 指到哪裡（給讀者看的說明）
      const ins = lineOfAddr(a);
      if (!ins) return "";
      const owner = a < P.labels[P.fn] ? "main" : P.fn;
      return `回到 ${owner} 的 ${ins.text.split(/[\s,]+/).slice(0, 2).join(" ")}`;
    };
    let pc = P.labels.main, maxDepth = 0, maxBytes = 0, steps = 0;
    const rec = new Recorder();
    let hl = { reg: {}, slot: {} };

    function frame(caption, line, done) {
      const nodes = [], labels = [], pointers = [];
      // 暫存器
      labels.push({ id: "rt", x: 100, y: 22, text: "暫存器", cls: "title" });
      P.regs.forEach((r, i) => {
        const y = 56 + i * 50;
        const v = R[REG[r]];
        const val = r === "$ra" || r === "$sp" ? hex(v) : String(v);
        nodes.push({ id: "r" + r, label: `${r} = ${val}`, x: 100, y, shape: "box", w: 176, h: 30, state: hl.reg[r] || "default" });
        let note = "";
        if (r === "$ra" && v) note = where(v);
        if (r === "$sp") note = v === SP0 ? "呼叫前的頂端" : `比呼叫前少 ${SP0 - v} bytes`;
        if (r === "$s0") note = v === 99 ? "main 原本的值" : "";
        if (note) labels.push({ id: "rn" + r, x: 100, y: y + 24, text: note });
      });
      // stack
      labels.push({ id: "st", x: SLOT_X, y: 22, text: "記憶體中的 stack", cls: "title" });
      labels.push({ id: "hi", x: SLOT_X, y: 44, text: "高位址" });
      const used = Object.keys(mem).map(Number);
      const deepest = Math.max((SP0 - R[REG.$sp]) / 4, ...used.map((a) => (SP0 - a) / 4));
      nodes.push({ id: "s0", label: "main 的 frame", x: SLOT_X, y: slotY(0), shape: "box", w: SLOT_W, h: SLOT_H, state: "muted" });
      labels.push({ id: "a0", x: 272, y: slotY(0), text: hex(SP0), anchor: "end" });
      for (let k = 1; k <= deepest; k++) {
        const a = SP0 - 4 * k, m = mem[a];
        labels.push({ id: "a" + k, x: 272, y: slotY(k), text: hex(a), anchor: "end" });
        if (!m) { nodes.push({ id: "s" + k, label: "（還沒寫入）", x: SLOT_X, y: slotY(k), shape: "box", w: SLOT_W, h: SLOT_H, state: "ghost" }); continue; }
        const node = { id: "s" + k, label: `${m.what} = ${m.what === "$ra" ? hex(m.val) : m.val}`, x: SLOT_X, y: slotY(k), shape: "box", w: SLOT_W, h: SLOT_H };
        if (m.live) { node.tone = tone(m.depth); node.state = hl.slot[a] || "default"; }
        else node.state = hl.slot[a] || "muted";
        nodes.push(node);
      }
      labels.push({ id: "lo", x: SLOT_X, y: slotY(Math.max(deepest, 1)) + 30, text: "低位址（stack 往這邊長）" });
      // 每層 frame 的名稱
      calls.forEach((c, i) => {
        if (c.top == null) return;
        const k1 = (SP0 - c.top) / 4 - P.frameWords + 1, k2 = (SP0 - c.top) / 4;
        const y = (slotY(k1) + slotY(k2)) / 2;
        labels.push({ id: "fn" + i, x: 540, y: y - 9, text: `${c.fn}(${c.n})`, anchor: "start", cls: "strong" });
        labels.push({ id: "fd" + i, x: 540, y: y + 10, text: `第 ${i + 1} 層`, anchor: "start" });
      });
      const k = (SP0 - R[REG.$sp]) / 4;
      pointers.push({ id: "sp", label: "$sp", target: "s" + k, dir: "right", state: "compare" });
      // 統計
      const y0 = H - 38;                 // 固定在左下角，避免和 stack 的位址標籤重疊
      labels.push({ id: "c1", x: 16, y: y0, text: `目前深度：${calls.length} 層（${SP0 - R[REG.$sp]} bytes）`, anchor: "start" });
      labels.push({ id: "c2", x: 16, y: y0 + 20, text: `最大深度：${maxDepth} 層，最多用了 ${maxBytes} bytes`, anchor: "start", cls: done ? "ok" : "" });
      return { nodes, edges: [], pointers, labels, caption, line };
    }

    rec.push(frame(`main 已經把 n = ${n} 放進 $a0，準備用 jal 呼叫 ${P.fn}(${n})。`, null));

    while (true) {
      const ins = lineOfAddr(pc);
      const { op, args: A, line } = ins;
      hl = { reg: {}, slot: {} };
      const r = (x) => R[REG[x]];
      const w = (x, v) => { if (REG[x]) { R[REG[x]] = v; hl.reg[x] = "active"; } };
      const depth = calls.length;
      const cur = calls[depth - 1];
      const who = cur ? `${cur.fn}(${cur.n})` : "main";
      let cap = "", npc = pc + 4, stop = false;
      steps++;
      if (op === "addi" && A[0] === "$sp") {
        const d = Number(A[2]);
        const before = r("$sp");
        w("$sp", before + d);
        if (d < 0) {
          cur.top = before + d;
          for (let a = before - 4; a >= before + d; a -= 4) if (mem[a]) mem[a].live = false;
          cap = `<b>${who}</b> 開 frame：$sp 從 ${hex(before)} 減 ${-d} 變成 ${hex(before + d)}，往低位址挪出 ${-d / 4} 個 word 給第 ${depth} 層。`;
        } else {
          for (let a = before; a < before + d; a += 4) if (mem[a]) { mem[a].live = false; hl.slot[a] = "muted"; }
          cur.top = null;
          cap = `<b>${who}</b> 收回 frame：$sp 加回 ${d}，回到 ${hex(before + d)}。記憶體裡的值其實還在（灰色），只是已經不屬於任何人，下一次 push 會直接蓋掉。`;
        }
        maxBytes = Math.max(maxBytes, SP0 - r("$sp"));
      } else if (op === "sw") {
        const [, off, base] = A[1].match(/(-?\d+)\((\$\w+)\)/);
        const a = r(base) + Number(off);
        mem[a] = { val: r(A[0]), what: A[0], depth, live: true };
        hl.slot[a] = "new";
        const why = { $ra: "等一下的 jal 會把 $ra 蓋掉", $a0: `呼叫回來後還要用 n = ${r("$a0")}，而子呼叫會改 $a0`, $s0: "$s0 是 callee-saved，要用它就得先替呼叫者存起來" }[A[0]] || "";
        cap = `sw：把 ${A[0]} = ${A[0] === "$ra" ? hex(r(A[0])) : r(A[0])} 存到 ${off}($sp) = ${hex(a)}，因為${why}。`;
      } else if (op === "lw") {
        const [, off, base] = A[1].match(/(-?\d+)\((\$\w+)\)/);
        const a = r(base) + Number(off);
        w(A[0], mem[a].val);
        hl.slot[a] = "compare";
        const why = { $ra: "取回自己的返回位址，jr 才回得去", $a0: "子呼叫把 $a0 改掉了，從自己的 frame 拿回 n", $s0: "把呼叫者的 $s0 還原，呼叫者才看得到原本的值" }[A[0]] || "";
        cap = `lw：從 ${off}($sp) = ${hex(a)} 讀回 ${A[0]} = ${A[0] === "$ra" ? hex(mem[a].val) : mem[a].val}，${why}。`;
      } else if (op === "slti") {
        const v = r(A[1]) < Number(A[2]) ? 1 : 0;
        w(A[0], v);
        cap = `slti：n = ${r(A[1])} ${v ? "<" : "≥"} ${A[2]}，所以 $t0 = ${v}。${v ? "這是 base case。" : "還要再遞迴。"}`;
      } else if (op === "beq") {
        const take = r(A[0]) === r(A[1]);
        if (take) npc = P.labels[A[2]];
        cap = take ? `beq：$t0 = 0（n ≥ 2），跳到 ${A[2]} 做遞迴。` : `beq：$t0 = 1（n < 2），不跳，往下做 base case。`;
      } else if (pc < P.labels[P.fn] && op === "add") {
        w(A[0], r("$v0"));
        cap = `${P.fn}(${n}) 回到 main，結果在 $v0 = ${r("$v0")}。最深同時有 <b>${maxDepth}</b> 層 frame，最多用了 <b>${maxBytes} bytes</b>（${maxDepth} × ${P.frameWords * 4}），共執行 ${steps} 條指令。`;
        stop = true;
      } else if (op === "add" || op === "addi" || op === "mul") {
        const b = r(A[1]), c = op === "addi" ? Number(A[2]) : r(A[2]);
        const v = op === "mul" ? b * c : b + c;
        w(A[0], v);
        if (A[0] === "$v0" && A[1] === "$zero") cap = `base case：回傳值 $v0 = 1。`;
        else if (A[0] === "$v0" && op === "add" && A[2] === "$zero") cap = `base case：回傳 n，$v0 = ${v}。`;
        else if (op === "mul") cap = `mul：$v0 = n × ${P.fn}(n − 1) = ${b} × ${c} = ${v}，這是 ${who} 的回傳值。`;
        else if (A[0] === "$a0") cap = `把引數改成 ${v}（${b} ${c < 0 ? "−" : "+"} ${Math.abs(c)}），準備呼叫 ${P.fn}(${v})。`;
        else if (A[0] === "$s0") cap = `把 fib(n − 1) = ${v} 放進 $s0：$s0 是 callee-saved，下一次呼叫回來時保證還是 ${v}；放 $t 就可能被改掉。`;
        else if (A[0] === "$v0") cap = `$v0 = fib(n − 2) + fib(n − 1) = ${b} + ${c} = ${v}，這是 ${who} 的回傳值。`;
        else cap = `${op}：${A[0]} = ${v}。`;
      } else if (op === "j") {
        npc = P.labels[A[0]];
        cap = `j：base case 算完，跳到 ${A[0]} 統一收尾（還原暫存器、收回 frame）。`;
      } else if (op === "jal") {
        R[REG.$ra] = pc + 4; hl.reg.$ra = "active";
        npc = P.labels[A[0]];
        calls.push({ fn: P.fn, n: r("$a0"), top: null });
        maxDepth = Math.max(maxDepth, calls.length);
        cap = `jal：$ra = PC + 4 = ${hex(pc + 4)}（${where(pc + 4)}），跳到 ${A[0]}，進入第 ${calls.length} 層 ${P.fn}(${r("$a0")})。`;
      } else if (op === "jr") {
        npc = r("$ra");
        calls.pop();
        cap = `jr $ra：跳回 ${hex(npc)}，${where(npc)}${calls.length ? `，回到第 ${calls.length} 層` : ""}；$v0 = ${r("$v0")} 交給呼叫者。`;
      }
      rec.push(frame(cap, line, stop));
      if (stop) break;
      pc = npc;
    }
    return { frames: rec.frames, maxDepth, maxBytes, steps };
  }

  register("pc-call-stack", function (root) {
    let key = "fact";
    const player = new Player(root, {
      title: "Call Stack 呼叫堆疊逐條執行",
      width: W, height: H, wide: true,
      code: PROGS.fact.code,
      legend: [["g1", "第 1 層的 frame"], ["g2", "第 2 層"], ["g3", "第 3 層"], ["g4", "第 4 層"], ["g5", "第 5 層"],
        ["active", "剛改的暫存器"], ["new", "sw 剛寫入"], ["compare", "lw 讀回、$sp"], ["muted", "已收回（值還在）"]],
    });
    const inp = ui.input(player, { placeholder: "n", value: "3", width: 60 });
    function run(k, n) {
      key = k;
      player.setCode(PROGS[k].code);
      btnProg.textContent = "程式：" + k;
      player.load(simulate(k, n).frames);
    }
    function go() {
      const v = ui.int(inp, { min: 0, max: PROGS[key].max });
      if (v === null) {
        const why = key === "fact" ? "一步一條指令，fact(4) 就超過 40 步" : "fib 的指令數成長很快，fib(3) 已經要 72 步";  // 上限依 CLAUDE.md 9.5 一次約 40 步
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${key} 請輸入 0～${PROGS[key].max} 的整數（${why}）。你輸入的是「${esc(inp.value)}」。`, line: null }], { autoplay: false });
        return;
      }
      run(key, v);
    }
    ui.button(player, "執行", go);
    const btnProg = ui.button(player, "程式：fact", () => {
      key = key === "fact" ? "fib" : "fact";
      btnProg.textContent = "程式：" + key;
      player.setCode(PROGS[key].code);
      if (Number(inp.value) > PROGS[key].max) inp.value = String(PROGS[key].demo);
      go();
    }, "ghost");
    [["fact", 1, "fact(1) base case"], ["fact", 3, "fact(3)"], ["fib", 1, "fib(1)"], ["fib", 2, "fib(2)"]].forEach(([k, n, t]) =>
      ui.button(player, t, () => { inp.value = String(n); run(k, n); }, "ghost"));
    const demo = simulate("fact", 3).frames;
    demo[0].caption = `${iconHTML("play")} main 已經把 n = 3 放進 $a0，準備呼叫 fact(3)。按播放看每一條指令怎麼改變暫存器和 stack；可以輸入 n、切換 fact／fib。`;
    player.load(demo, { autoplay: false });
  });

  // 給 node 驗證用
  if (typeof window !== "undefined") window.__pcSimulate = simulate;

  // =================================================================
  // 靜態圖
  // =================================================================
  figure("pc-six-steps", () => {
    const nodes = [], edges = [], labels = [];
    const L = 165, Rx = 485, bw = 270;
    labels.push({ id: "t1", x: L, y: 24, text: "Caller（呼叫者）", cls: "title" });
    labels.push({ id: "t2", x: Rx, y: 24, text: "Callee（被呼叫者）", cls: "title" });
    const steps = [
      ["1", L, 62, "1 參數放進 $a0～$a3", "g1"],
      ["2", L, 116, "2 jal：$ra = PC + 4", "g1"],
      ["3", Rx, 170, "3 開 frame、存暫存器", "g2"],
      ["4", Rx, 224, "4 執行函式本體", "g2"],
      ["5", Rx, 278, "5 結果放進 $v0～$v1", "g2"],
      ["6", Rx, 332, "6 還原、jr $ra 跳回", "g2"],
      ["7", L, 332, "從 jal 的下一條繼續", "g1"],
    ];
    steps.forEach(([id, x, y, t, g]) => nodes.push({ id: "s" + id, label: t, x, y, shape: "box", w: bw, h: 34, tone: g }));
    [["1", "2"], ["2", "3"], ["3", "4"], ["4", "5"], ["5", "6"], ["6", "7"]].forEach(([a, b]) => edges.push({ from: "s" + a, to: "s" + b, directed: true }));
    labels.push({ id: "n2", x: 325, y: 132, text: "跳過去", anchor: "middle" });
    labels.push({ id: "n6", x: 325, y: 318, text: "回來", anchor: "middle" });
    return { width: 650, height: 360, nodes, edges, labels };
  });

  figure("pc-push-pop", () => {
    const nodes = [], labels = [], pointers = [];
    const cols = [[182, "(a) 執行前"], [520, "(b) addi $sp, $sp, -8 + 兩個 sw 之後"]];
    cols.forEach(([x, t], c) => {
      labels.push({ id: "t" + c, x, y: 22, text: t, cls: "title" });
      labels.push({ id: "hi" + c, x, y: 46, text: "高位址" });
      const rows = c === 0
        ? [["呼叫者的資料", "muted"], ["（空）", "ghost"], ["（空）", "ghost"]]
        : [["呼叫者的資料", "muted"], ["$s0 的舊值", "new"], ["$s1 的舊值", "new"]];
      rows.forEach(([lab, s], k) => {
        const y = 76 + k * 34;
        nodes.push({ id: `c${c}r${k}`, label: lab, x, y, shape: "box", w: 160, h: 28, state: s });
        labels.push({ id: `a${c}${k}`, x: x - 88, y, text: ["0x7FFFF000", "0x7FFFEFFC", "0x7FFFEFF8"][k], anchor: "end" });
      });
      labels.push({ id: "lo" + c, x, y: 76 + 3 * 34, text: "低位址" });
      pointers.push({ id: "sp" + c, label: "$sp", target: c === 0 ? "c0r0" : "c1r2", dir: "right", state: "compare" });
    });
    labels.push({ id: "o1", x: 520, y: 210, text: "4($sp) 放 $s0、0($sp) 放 $s1", cls: "strong" });
    labels.push({ id: "o2", x: 182, y: 210, text: "$sp 指著最後放進去的 word", cls: "strong" });
    return { width: 680, height: 236, nodes, labels, pointers };
  });

  figure("pc-ra-overwrite", () => {
    const nodes = [], labels = [];
    const cols = [
      [110, "(a) main 執行 jal twice", "$ra = A", "default", "A：main 裡 jal 的下一條"],
      [325, "(b) twice 執行 jal diffsq", "$ra = B", "removed", "B：twice 裡 jal 的下一條"],
      [540, "(c) twice 執行 jr $ra", "跳到 B", "removed", "又回到 twice 自己，無窮迴圈"],
    ];
    cols.forEach(([x, t, v, s, note], i) => {
      labels.push({ id: "t" + i, x, y: 24, text: t, cls: "title" });
      nodes.push({ id: "r" + i, label: v, x, y: 70, shape: "box", w: 150, h: 34, state: s });
      labels.push({ id: "n" + i, x, y: 110, text: note });
    });
    labels.push({ id: "w1", x: 325, y: 150, text: "A 被蓋掉了：沒有先 sw $ra，就再也回不了 main", cls: "warn" });
    return { width: 650, height: 176, nodes, labels };
  });

  figure("pc-frame-layout", () => {
    const nodes = [], labels = [], pointers = [];
    const x = 300;
    const rows = [
      ["第 6 個參數", "g1"], ["第 5 個參數", "g1"],
      ["保存的 $ra", "g2"], ["保存的 $fp", "g2"], ["保存的 $s0", "g2"], ["區域變數 x", "g2"], ["區域陣列 a[0]", "g2"],
    ];
    labels.push({ id: "hi", x, y: 22, text: "高位址", cls: "title" });
    rows.forEach(([t, g], k) => {
      const y = 50 + k * 32;
      nodes.push({ id: "w" + k, label: t, x, y, shape: "box", w: 190, h: 28, tone: g });
    });
    labels.push({ id: "lo", x, y: 50 + 7 * 32 + 4, text: "低位址", cls: "title" });
    pointers.push({ id: "fp", label: "$fp", target: "w2", dir: "right", state: "active" });
    pointers.push({ id: "sp", label: "$sp", target: "w6", dir: "right", state: "compare" });
    labels.push({ id: "b1", x: 186, y: 66, text: "caller 的 frame 頂端", anchor: "end" });
    labels.push({ id: "b1b", x: 186, y: 84, text: "（呼叫當下 $sp 指這裡）", anchor: "end" });
    labels.push({ id: "b2", x: 186, y: 178, text: "callee 的 frame", anchor: "end" });
    labels.push({ id: "b3", x: 186, y: 196, text: "（procedure frame）", anchor: "end" });
    labels.push({ id: "r1", x: 472, y: 114, text: "指 frame 的第一個 word，", anchor: "start" });
    labels.push({ id: "r1b", x: 472, y: 132, text: "執行中固定不動", anchor: "start" });
    labels.push({ id: "r2", x: 472, y: 242, text: "指目前的頂端，", anchor: "start" });
    labels.push({ id: "r2b", x: 472, y: 260, text: "隨 push / pop 移動", anchor: "start" });
    return { width: 650, height: 300, nodes, labels, pointers };
  });

  figure("pc-memory-layout", () => {
    const nodes = [], labels = [], pointers = [];
    const x = 330, w = 220;
    const rows = [
      ["st", "Stack", 60, 40, "g2"],
      ["free", "（未使用）", 140, 90, "ghost"],
      ["heap", "Dynamic data（heap）", 210, 40, "g3"],
      ["sd", "Static data", 262, 48, "g5"],
      ["tx", "Text（程式碼）", 326, 48, "g4"],
      ["rs", "Reserved", 384, 34, "muted"],
    ];
    rows.forEach(([id, t, y, h, s]) => nodes.push(/^g\d$/.test(s) ? { id, label: t, x, y, shape: "box", w, h, tone: s } : { id, label: t, x, y, shape: "box", w, h, state: s }));
    const addr = [["0x7FFFFFFC", 44], ["0x10000000", 284], ["0x00400000", 348], ["0", 399]];
    addr.forEach(([t, y], i) => labels.push({ id: "ad" + i, x: x - w / 2 - 10, y, text: t, anchor: "end" }));
    pointers.push({ id: "sp", label: "$sp", target: "st", dir: "right", state: "compare" });
    pointers.push({ id: "gp", label: "$gp = 0x10008000", target: "sd", dir: "right", state: "found" });
    pointers.push({ id: "pc", label: "PC", target: "tx", dir: "right", state: "active" });
    labels.push({ id: "g1", x, y: 108, text: "stack 往下長" });
    labels.push({ id: "g2", x, y: 172, text: "heap 往上長" });
    labels.push({ id: "t", x, y: 18, text: "高位址", cls: "title" });
    return { width: 650, height: 418, nodes, labels, pointers };
  });
})();
