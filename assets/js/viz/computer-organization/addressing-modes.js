/* =====================================================================
   Addressing Modes（定址模式）主題的視覺化
   - addr-modes  : 輸入暫存器、一小段記憶體和一個運算元寫法，逐步算出 EA、
                   標出每一次記憶體存取，最後取得運算元
   - addr-target : MIPS beq（PC-relative）與 j（pseudodirect）目標位址的位元拼接
   - 靜態圖：五種模式怎麼找到運算元、auto-increment / decrement 當堆疊、
             指令欄位寬度與可定址範圍
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // @@CODE-BEGIN（由 .work/build_js.py 從 code/computer-organization/addressing-modes.c 原封不動抽出）
  const CODE_OP = [
    "int operand(Cpu *c, Operand o, int *val, int *ea, int *acc) {",
    "  *ea = -1; *acc = 0;",
    "  switch (o.mode) {",
    "  case M_IMM:      *val = o.a;          return 1;  /* 運算元就在指令裡 */",
    "  case M_REG:      *val = c->R[o.r];    return 1;  /* 運算元在暫存器，不碰記憶體 */",
    "  case M_DIRECT:   *ea = o.a;                       break;  /* 位址就寫在指令裡 */",
    "  case M_INDIRECT:",
    "    if (o.a < 0 || o.a >= MEM) return 0;",
    "    *ea = c->mem[o.a]; (*acc)++;                    break;  /* 先讀 M[A] 才拿到 EA */",
    "  case M_REG_IND:  *ea = c->R[o.r];                 break;  /* 暫存器裡放的是位址 */",
    "  case M_DISP:     *ea = c->R[o.r] + o.a;           break;  /* base + 位移 */",
    "  case M_INDEXED:  *ea = c->R[o.r] + c->R[o.x];     break;  /* base + index */",
    "  case M_RELATIVE: *ea = c->pc + o.a;               break;  /* 以 PC 為基準 */",
    "  case M_AUTOINC:  *ea = c->R[o.r]; c->R[o.r] += 1; break;  /* 先用，再加 1 */",
    "  case M_AUTODEC:  c->R[o.r] -= 1; *ea = c->R[o.r]; break;  /* 先減 1，再用 */",
    "  }",
    "  if (*ea < 0 || *ea >= MEM) return 0;",
    "  *val = c->mem[*ea]; (*acc)++;                    /* 讀出運算元 M[EA] */",
    "  return 1;",
    "}"
  ];
  const CODE_TGT = [
    "uint32_t branchTarget(uint32_t pc, int16_t offset) {",
    "  return pc + 4 + (uint32_t)((int32_t)offset * 4);",
    "}",
    "",
    "uint32_t jumpTarget(uint32_t pc, uint32_t addr26) {",
    "  return ((pc + 4) & 0xF0000000u) | ((addr26 & 0x03FFFFFFu) << 2);",
    "}",
    "",
    "void branchReach(int k, int unit, long long *lo, long long *hi) {",
    "  *lo = -(1LL << (k - 1)) * unit;        /* −2^(k−1) 個單位 */",
    "  *hi = ((1LL << (k - 1)) - 1) * unit;   /* 2^(k−1) − 1 個單位 */",
    "}"
  ];
  // @@CODE-END

  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const ln = lnIn(CODE_OP), lnT = lnIn(CODE_TGT);

  // =================================================================
  // 動畫一：addr-modes
  // =================================================================
  const MODES = {
    imm: { name: "Immediate", zh: "立即定址", f: "運算元 = A", line: "case M_IMM:" },
    reg: { name: "Register", zh: "暫存器定址", f: "運算元 = Rk", line: "case M_REG:" },
    direct: { name: "Direct", zh: "直接定址", f: "EA = A", line: "case M_DIRECT:" },
    indirect: { name: "Indirect", zh: "間接定址", f: "EA = M[A]", line: "case M_INDIRECT:" },
    regind: { name: "Register indirect", zh: "暫存器間接", f: "EA = Rk", line: "case M_REG_IND:" },
    disp: { name: "Displacement", zh: "位移定址", f: "EA = Rk + A", line: "case M_DISP:" },
    indexed: { name: "Indexed", zh: "索引定址", f: "EA = Rk + Rx", line: "case M_INDEXED:" },
    rel: { name: "PC-relative", zh: "相對定址", f: "EA = PC + A", line: "case M_RELATIVE:" },
    inc: { name: "Auto-increment", zh: "自動遞增", f: "EA = Rk，之後 Rk + 1", line: "case M_AUTOINC:" },
    dec: { name: "Auto-decrement", zh: "自動遞減", f: "Rk − 1，EA = Rk", line: "case M_AUTODEC:" },
  };
  const READ = "*val = c->mem[*ea]; (*acc)++;";

  /* 解析運算元寫法，回傳 { mode, r, x, a } 或 { err } */
  function parseOperand(text) {
    let t = text.trim().replace(/\s+/g, "");
    const m0 = /^load(r\d),?(.*)$/i.exec(t);
    if (m0) {
      if (m0[1].toUpperCase() !== "R1") return { err: "本動畫固定把結果放進 R1，請寫成 LOAD R1, …（或只寫運算元）。" };
      t = m0[2];
    }
    if (t === "") return { err: "請輸入運算元，例如 #12、12、@12、(R2)、2(R2)、(R2+R3)、2(PC)、(R2)+、-(R2)。" };
    const R = "[rR]([0-7])";
    const N = "(-?\\d{1,3})";
    let m;
    if ((m = new RegExp(`^#${N}$`).exec(t))) return { mode: "imm", a: +m[1] };
    if ((m = new RegExp(`^${R}$`).exec(t))) return { mode: "reg", r: +m[1] };
    if ((m = new RegExp(`^${N}$`).exec(t))) return { mode: "direct", a: +m[1] };
    if ((m = new RegExp(`^@${N}$`).exec(t))) return { mode: "indirect", a: +m[1] };
    if ((m = new RegExp(`^\\(${R}\\)$`).exec(t))) return { mode: "regind", r: +m[1] };
    if ((m = new RegExp(`^${N}\\(${R}\\)$`).exec(t))) return { mode: "disp", r: +m[2], a: +m[1] };
    if ((m = new RegExp(`^\\(${R}[+,]${R}\\)$`).exec(t))) return { mode: "indexed", r: +m[1], x: +m[2] };
    if ((m = new RegExp(`^${N}\\(pc\\)$`, "i").exec(t))) return { mode: "rel", a: +m[1] };
    if ((m = new RegExp(`^\\(${R}\\)\\+$`).exec(t))) return { mode: "inc", r: +m[1] };
    if ((m = new RegExp(`^-\\(${R}\\)$`).exec(t))) return { mode: "dec", r: +m[1] };
    if (/[rR][89]|[rR]\d\d/.test(t)) return { err: "暫存器只有 R0～R7。" };
    if (/\d{4,}/.test(t)) return { err: "數字最多 3 位（−999～999）。" };
    return { err: `看不懂「${esc(text.trim())}」。支援的寫法：#A、Rk、A、@A、(Rk)、A(Rk)、(Rk+Rx)、A(PC)、(Rk)+、-(Rk)。` };
  }

  /* 暫存器：「R2=14, R3=3, PC=9」 */
  function parseRegs(text) {
    const regs = { R: [0, 0, 0, 0, 0, 0, 0, 0], pc: null, given: new Set() };
    const parts = text.split(/[,\s]+/).filter((s) => s !== "");
    if (!parts.length) return { err: "請輸入暫存器內容，例如 R2=14, R3=3, PC=9。" };
    for (const p of parts) {
      const m = /^(r[0-7]|pc)=(-?\d{1,3})$/i.exec(p);
      if (!m) return { err: `暫存器寫法「${esc(p)}」不對：要寫成 R2=14 或 PC=9（R0～R7，值 −999～999）。` };
      const k = m[1].toUpperCase(), v = +m[2];
      if (k === "PC") regs.pc = v; else regs.R[+k[1]] = v;
      regs.given.add(k);
    }
    if (regs.pc === null) regs.pc = 0;
    return regs;
  }

  /* 記憶體：「10: 17 13 20 …」起始位址後接 4～12 個值 */
  function parseMem(text) {
    const m = /^\s*(\d{1,3})\s*:\s*(.*)$/.exec(text);
    if (!m) return { err: "記憶體要寫成「起始位址: 值 值 值 …」，例如 10: 17 13 20 16。" };
    const vals = m[2].split(/[,\s]+/).filter((s) => s !== "");
    if (vals.length < 4 || vals.length > 12) return { err: `記憶體要給 4～12 個值（目前 ${vals.length} 個），畫面才放得下。` };
    const out = [];
    for (const v of vals) {
      if (!/^-?\d{1,3}$/.test(v)) return { err: `記憶體內容「${esc(v)}」不是 −999～999 的整數。` };
      out.push(+v);
    }
    return { base: +m[1], vals: out };
  }

  const W1 = 760, H1 = 412;
  const MX0 = 132, MP = 54, MY = 352;

  function modesFrames(op, regs0, mem0) {
    const r = new Recorder();
    const md = MODES[op.mode];
    const R = regs0.R.slice();
    const pc = regs0.pc;
    const mem = mem0.vals.slice(), base = mem0.base;
    const inMem = (a) => a >= base && a < base + mem.length;
    const rd = (a) => mem[a - base];
    // 要顯示的暫存器：R1（目的地）、題目給的、運算元用到的，再加 PC
    const show = new Set(["R1"]);
    regs0.given.forEach((k) => k !== "PC" && show.add(k));
    if (op.r != null) show.add("R" + op.r);
    if (op.x != null) show.add("R" + op.x);
    let regList = [...show].sort();
    if (regList.length > 4) regList = regList.filter((k) => k === "R1" || k === "R" + op.r || k === "R" + op.x || regs0.given.has(k)).slice(0, 4);
    if (op.mode === "rel" || regs0.given.has("PC")) regList.push("PC");

    const opText = { imm: `#${op.a}`, reg: `R${op.r}`, direct: `${op.a}`, indirect: `@${op.a}`, regind: `(R${op.r})`, disp: `${op.a}(R${op.r})`, indexed: `(R${op.r}+R${op.x})`, rel: `${op.a}(PC)`, inc: `(R${op.r})+`, dec: `-(R${op.r})` }[op.mode];
    const S = { calc: [], acc: 0, operand: null, opState: "ghost", regSt: {}, memSt: {}, ptrs: [], fieldSt: {}, note: "", noteCls: "" };
    const regVal = (k) => (k === "PC" ? pc : R[+k[1]]);

    function draw() {
      const nodes = [], labels = [], pointers = [];
      labels.push({ id: "ttl", x: W1 / 2, y: 16, text: `LOAD R1, ${opText}　—　${md.name} ${md.zh}`, cls: "strong" });
      const fields = [
        ["op", 82, 92, "op", "LOAD"],
        ["mode", 222, 170, "mode", md.name],
        ["reg", 372, 110, "暫存器欄位", op.r != null ? `R${op.r}${op.x != null ? ", R" + op.x : ""}` : op.mode === "rel" ? "PC" : "—"],
        ["a", 500, 126, "位址／常數 A", op.a != null ? String(op.a) : "—"],
      ];
      fields.forEach(([id, x, w, nm, val]) => {
        labels.push({ id: "fn-" + id, x, y: 42, text: nm });
        nodes.push({ id: "f-" + id, shape: "box", x, y: 70, w, h: 32, label: val, state: S.fieldSt[id] || (val === "—" ? "muted" : "default") });
      });
      labels.push({ id: "ins", x: 598, y: 70, text: "← 指令", anchor: "start" });
      regList.forEach((k, i) => {
        const y = 130 + i * 40;
        labels.push({ id: "rn-" + k, x: 14, y, text: k, anchor: "start", cls: "strong" });
        nodes.push({ id: "r-" + k, shape: "box", x: 88, y, w: 84, h: 30, label: String(regVal(k)), state: S.regSt[k] || "default" });
      });
      S.calc.forEach((c, i) => labels.push({ id: "c" + i, x: 156, y: 130 + i * 28, text: c.t, anchor: "start", cls: c.c || "" }));
      labels.push({ id: "acc", x: 156, y: 252, text: `取運算元的記憶體存取：${S.acc} 次`, anchor: "start", cls: S.acc ? "warn" : "" });
      labels.push({ id: "opn", x: 668, y: 122, text: "運算元" });
      nodes.push({ id: "operand", shape: "box", x: 668, y: 152, w: 150, h: 36, label: S.operand == null ? "" : String(S.operand), state: S.opState });
      if (S.note) labels.push({ id: "note", x: 668, y: 196, text: S.note, cls: S.noteCls });
      labels.push({ id: "m-addr", x: MX0 - 34, y: MY - 30, text: "位址", anchor: "end" });
      labels.push({ id: "m-val", x: MX0 - 34, y: MY, text: "M[ ]", anchor: "end" });
      mem.forEach((v, i) => {
        const a = base + i, x = MX0 + i * MP;
        labels.push({ id: "ma" + i, x, y: MY - 30, text: String(a) });
        nodes.push({ id: "m" + i, shape: "box", x, y: MY, w: 48, h: 32, label: String(v), state: S.memSt[a] || "default" });
      });
      const byCell = {};
      S.ptrs.forEach((p) => { (byCell[p.a] = byCell[p.a] || []).push(p); });
      Object.keys(byCell).forEach((a) => {
        const ps = byCell[a];
        pointers.push({ id: "p-" + ps.map((p) => p.id).join("-"), label: ps.map((p) => p.label).join("="), target: "m" + (a - base), dir: "down", state: ps[ps.length - 1].state });
      });
      return { nodes, labels, pointers, edges: [] };
    }
    const push = (cap, line) => { const d = draw(); r.push({ ...d, caption: cap, line }); };
    const done = () => {
      Object.keys(S.memSt).forEach((k) => { if (S.memSt[k] === "active") S.memSt[k] = "visited"; });
      Object.keys(S.regSt).forEach((k) => { if (S.regSt[k] === "active" || S.regSt[k] === "compare") S.regSt[k] = "default"; });
      Object.keys(S.fieldSt).forEach((k) => { if (S.fieldSt[k] === "active") S.fieldSt[k] = "visited"; });
    };
    const fail = (cap, line) => {
      S.note = "EA 超出記憶體範圍"; S.noteCls = "warn";
      push(iconHTML("alert") + " " + cap, line);
      return r.frames;
    };
    const range = `${base}～${base + mem.length - 1}`;

    push(`<b>${md.name}（${md.zh}）</b>：${md.f}。指令的 op 欄位說要 LOAD，mode 欄位告訴硬體「運算元要去哪裡找」。PC 已經指向下一條指令。`, ln("int operand("));

    let ea = null;
    const markEA = (cap, line) => {
      S.ptrs.push({ id: "ea", a: ea, label: "EA", state: "found" });
      if (!inMem(ea)) return false;
      S.memSt[ea] = "compare";
      push(cap, line);
      return true;
    };
    switch (op.mode) {
      case "imm":
        S.fieldSt.a = "active";
        S.calc.push({ t: `運算元 = A = ${op.a}`, c: "strong" });
        S.operand = op.a; S.opState = "found";
        push(`運算元<b>就寫在指令的 A 欄位裡</b>：${op.a}。取指令時已經一起讀進來了，不必再存取記憶體，所以最快；代價是常數只能有 A 欄位那麼多位元。`, ln(md.line));
        break;
      case "reg":
        S.fieldSt.reg = "active"; S.regSt["R" + op.r] = "active";
        S.calc.push({ t: `運算元 = R${op.r} = ${R[op.r]}`, c: "strong" });
        S.operand = R[op.r]; S.opState = "found";
        push(`運算元在<b>暫存器 R${op.r}</b> 裡：${R[op.r]}。讀暫存器不算記憶體存取，指令裡只要放 3 個位元的暫存器編號（8 個暫存器）。`, ln(md.line));
        break;
      case "direct":
        S.fieldSt.a = "active"; ea = op.a;
        S.calc.push({ t: `EA = A = ${ea}`, c: "strong" });
        if (!markEA(`指令裡的 A 就是運算元的<b>位址</b>：EA = ${ea}。位址欄位有幾個位元，就決定了能直接碰到多大的記憶體。`, ln(md.line))) return fail(`EA = ${ea} 不在畫面上的記憶體（${range}）裡。`, ln(md.line));
        break;
      case "indirect": {
        S.fieldSt.a = "active";
        if (!inMem(op.a)) { S.ptrs.push({ id: "a", a: op.a, label: "A", state: "active" }); return fail(`要先讀 M[${op.a}]，但位址 ${op.a} 不在畫面上的記憶體（${range}）裡。`, ln("if (o.a < 0 || o.a >= MEM) return 0;")); }
        S.ptrs.push({ id: "a", a: op.a, label: "A", state: "active" });
        S.memSt[op.a] = "active"; S.acc = 1; ea = rd(op.a);
        S.calc.push({ t: `第 1 次存取：M[A] = M[${op.a}] = ${ea}` });
        S.calc.push({ t: `EA = M[A] = ${ea}`, c: "strong" });
        push(`A = ${op.a} <b>不是運算元的位址，而是「放位址的地方」</b>：先讀 M[${op.a}] = ${ea}，這是第 1 次記憶體存取，讀到的 ${ea} 才是 EA。`, ln("*ea = c->mem[o.a]; (*acc)++;"));
        if (!markEA(`EA = ${ea}：下一步再到 M[${ea}] 讀運算元。間接定址的好處是 A 欄位很小也能指到任何位址（位址存在記憶體裡，可以是完整的一個 word），也能實作指標。`, ln("*ea = c->mem[o.a]; (*acc)++;"))) return fail(`M[${op.a}] = ${ea} 當成位址時不在畫面上的記憶體（${range}）裡。`, ln("if (*ea < 0 || *ea >= MEM) return 0;"));
        break;
      }
      case "regind":
        S.fieldSt.reg = "active"; S.regSt["R" + op.r] = "active"; ea = R[op.r];
        S.calc.push({ t: `EA = R${op.r} = ${ea}`, c: "strong" });
        if (!markEA(`R${op.r} 裡放的是<b>位址</b>（就像 C 的指標 p）：EA = R${op.r} = ${ea}。和間接定址比，位址是從暫存器拿，不用多一次記憶體存取。`, ln(md.line))) return fail(`EA = R${op.r} = ${ea} 不在畫面上的記憶體（${range}）裡。`, ln("if (*ea < 0 || *ea >= MEM) return 0;"));
        break;
      case "disp":
        S.fieldSt.reg = "active"; S.fieldSt.a = "active"; S.regSt["R" + op.r] = "active"; ea = R[op.r] + op.a;
        S.calc.push({ t: `EA = R${op.r} + A = ${R[op.r]} ${op.a < 0 ? "−" : "+"} ${Math.abs(op.a)} = ${ea}`, c: "strong" });
        if (!markEA(`base 暫存器 R${op.r} = ${R[op.r]} 加上指令裡的位移 A = ${op.a}：EA = ${ea}。存取結構欄位（p->field）、堆疊上的區域變數（offset($sp)）都用它；MIPS 的 lw / sw 就是這種。`, ln(md.line))) return fail(`EA = ${ea} 不在畫面上的記憶體（${range}）裡。`, ln("if (*ea < 0 || *ea >= MEM) return 0;"));
        break;
      case "indexed":
        S.fieldSt.reg = "active"; S.regSt["R" + op.r] = "active"; S.regSt["R" + op.x] = "active"; ea = R[op.r] + R[op.x];
        S.calc.push({ t: `EA = R${op.r} + R${op.x} = ${R[op.r]} + ${R[op.x]} = ${ea}`, c: "strong" });
        if (!markEA(`兩個暫存器相加：R${op.r}（陣列起點）+ R${op.x}（索引）= ${ea}。走訪陣列 a[i] 時只要改 R${op.x}，指令不用變。`, ln(md.line))) return fail(`EA = ${ea} 不在畫面上的記憶體（${range}）裡。`, ln("if (*ea < 0 || *ea >= MEM) return 0;"));
        break;
      case "rel":
        S.fieldSt.a = "active"; S.regSt.PC = "active"; ea = pc + op.a;
        S.calc.push({ t: `EA = PC + A = ${pc} ${op.a < 0 ? "−" : "+"} ${Math.abs(op.a)} = ${ea}`, c: "strong" });
        if (!markEA(`以 <b>PC（已指向下一條）</b>為基準加上 A：EA = ${ea}。整段程式搬到別的位址，PC 和資料一起移動，A 不用改（位置無關）。分支指令的目標也是這樣算。`, ln(md.line))) return fail(`EA = ${ea} 不在畫面上的記憶體（${range}）裡。`, ln("if (*ea < 0 || *ea >= MEM) return 0;"));
        break;
      case "inc": {
        const k = "R" + op.r;
        S.fieldSt.reg = "active"; S.regSt[k] = "active"; ea = R[op.r];
        S.calc.push({ t: `EA = ${k} = ${ea}（用舊值）`, c: "strong" });
        S.ptrs.push({ id: "ea", a: ea, label: "EA", state: "found" });
        if (inMem(ea)) S.memSt[ea] = "compare";
        push(`<b>先用</b>：EA = ${k} 目前的值 ${ea}。`, ln(md.line));
        R[op.r] += 1; S.regSt[k] = "new";
        S.calc.push({ t: `${k} ← ${k} + 1 = ${R[op.r]}` });
        if (!inMem(ea)) return fail(`EA = ${ea} 不在畫面上的記憶體（${range}）裡。`, ln("if (*ea < 0 || *ea >= MEM) return 0;"));
        push(`<b>再加 1</b>：${k} 變成 ${R[op.r]}，下一次用 (${k})+ 就會讀到下一格。連續執行就是依序走訪陣列，或從堆疊 pop。本動畫以 word 定址，所以加 1；byte 定址的機器要加運算元的大小（word 就加 4）。`, ln(md.line));
        break;
      }
      case "dec": {
        const k = "R" + op.r;
        S.fieldSt.reg = "active"; S.regSt[k] = "active";
        R[op.r] -= 1; S.regSt[k] = "new";
        S.calc.push({ t: `${k} ← ${k} − 1 = ${R[op.r]}` });
        push(`<b>先減 1</b>：${k} 從 ${R[op.r] + 1} 變成 ${R[op.r]}。`, ln(md.line));
        ea = R[op.r];
        S.calc.push({ t: `EA = ${k} = ${ea}（用新值）`, c: "strong" });
        if (!markEA(`<b>再用</b>：EA = 新的 ${k} = ${ea}。auto-decrement 寫入就是 push：堆疊往低位址長，先挪出位置再放資料。`, ln(md.line))) return fail(`EA = ${ea} 不在畫面上的記憶體（${range}）裡。`, ln("if (*ea < 0 || *ea >= MEM) return 0;"));
        break;
      }
    }
    if (ea !== null) {
      done();
      S.memSt[ea] = "active"; S.acc += 1;
      S.operand = rd(ea); S.opState = "found";
      S.calc.push({ t: `第 ${S.acc} 次存取：運算元 = M[${ea}] = ${S.operand}`, c: "strong" });
      push(`讀出運算元 M[${ea}] = <b>${S.operand}</b>，這是第 ${S.acc} 次記憶體存取${S.acc === 2 ? "（間接定址比直接定址多 1 次）" : ""}。`, ln(READ));
    }
    done();
    S.regSt.R1 = "new";
    R[1] = S.operand;
    if (ea !== null) S.memSt[ea] = "found";
    S.note = ea === null ? "EA：沒有（運算元不在記憶體）" : `EA = ${ea}`;
    S.noteCls = "ok";
    push(`完成：R1 ← ${S.operand}。${md.name} 取運算元用了 <b>${S.acc} 次</b>記憶體存取（不含取指令本身）${op.mode === "inc" || op.mode === "dec" ? `，而且 R${op.r} 被改成 ${R[op.r]}` : ""}。`, null);
    return r.frames;
  }

  register("addr-modes", function (root) {
    const player = new Player(root, {
      title: "Addressing Modes 定址模式：EA 與記憶體存取",
      width: W1, height: H1, wide: true,
      code: CODE_OP,
      legend: [["active", "這一步讀到的"], ["compare", "EA 指到的位置"], ["new", "被改寫的暫存器"], ["found", "取得的運算元"], ["visited", "讀過的記憶體"]],
    });
    const DEF_REG = "R2=14, R3=3, PC=9";
    const DEF_MEM = "10: 17 13 20 16 15 11 19 12 21 10 18 14";
    const inp = ui.input(player, { placeholder: "運算元，例如 @12", value: "", width: 150 });
    const regIn = ui.input(player, { placeholder: "暫存器", value: DEF_REG, width: 150 });
    const memIn = ui.input(player, { placeholder: "記憶體 起始: 值…", value: DEF_MEM, width: 250 });
    inp.title = "運算元寫法：#A、Rk、A、@A、(Rk)、A(Rk)、(Rk+Rx)、A(PC)、(Rk)+、-(Rk)；也可以寫 LOAD R1, @12";
    regIn.title = "暫存器內容，例如 R2=14, R3=3, PC=9（PC 是下一條指令的位址）";
    memIn.title = "記憶體（以 word 定址）：起始位址後接 4～12 個值";
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const bad = (el, msg) => {
      flash(el);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function build() {
      const op = parseOperand(inp.value);
      if (op.err) return { el: inp, err: op.err };
      const regs = parseRegs(regIn.value);
      if (regs.err) return { el: regIn, err: regs.err };
      const mem = parseMem(memIn.value);
      if (mem.err) return { el: memIn, err: mem.err };
      if (op.mode === "rel" && !regs.given.has("PC")) return { el: regIn, err: "PC-relative 要知道 PC：請在暫存器欄加上 PC=…（PC 是下一條指令的位址）。" };
      return { frames: modesFrames(op, regs, mem) };
    }
    function go() {
      const b = build();
      if (b.err) return bad(b.el, b.err);
      player.load(b.frames);
    }
    ui.button(player, "執行", go);
    const ex = (s) => () => { inp.value = s; go(); };
    [["#12", "立即"], ["R2", "暫存器"], ["12", "直接"], ["@12", "間接"], ["(R2)", "暫存器間接"], ["2(R2)", "位移"], ["(R2+R3)", "索引"], ["2(PC)", "相對"], ["(R2)+", "遞增"], ["-(R2)", "遞減"]]
      .forEach(([s, nm]) => ui.button(player, `${nm} ${s}`, ex(s), "ghost"));
    ui.button(player, "預設資料", () => { regIn.value = DEF_REG; memIn.value = DEF_MEM; go(); }, "ghost");
    [inp, regIn, memIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    inp.value = "@12";
    const demo = build().frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：間接定址 @12 要讀兩次記憶體。下面的按鈕可以換成其他九種模式（同一組暫存器與記憶體，方便比較），也可以自己改暫存器（R2=14, R3=3, PC=9）和記憶體（起始位址: 值 值 …）。";
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫二：addr-target（beq / j 目標位址的位元拼接）
  // =================================================================
  const W2 = 760, H2 = 352, BX0 = 114, BP = 20;
  const u32 = (x) => x >>> 0;
  const hex8 = (x) => "0x" + u32(x).toString(16).toUpperCase().padStart(8, "0");
  const bitX = (i) => BX0 + (31 - i) * BP + BP / 2;

  function targetFrames(kind, pc, field) {
    const r = new Recorder();
    const rows = [];         // { id, name, val, st: fn(i) → state | null 表示空 }
    const notes = [];
    const ROWY = [92, 168, 244];
    function draw() {
      const nodes = [], labels = [];
      labels.push({ id: "ttl", x: W2 / 2, y: 16, text: kind === "beq" ? `beq 在 ${hex8(pc)}，offset = ${field}` : `j 在 ${hex8(pc)}，address = 0x${field.toString(16).toUpperCase()}`, cls: "strong" });
      (kind === "beq" ? [31, 17, 16, 15, 2, 1, 0] : [31, 28, 27, 2, 1, 0]).forEach((i) => labels.push({ id: "bi" + i, x: bitX(i), y: 52, text: String(i) }));
      rows.forEach((row, k) => {
        const y = ROWY[k];
        labels.push({ id: "rn" + k, x: 10, y: y - 9, text: row.name, anchor: "start", cls: "strong" });
        labels.push({ id: "rv" + k, x: 10, y: y + 11, text: row.hex || "", anchor: "start" });
        for (let i = 31; i >= 0; i--) {
          const st = row.st(i);
          nodes.push({ id: `b${k}-${i}`, shape: "box", x: bitX(i), y, w: 18, h: 26, label: st == null ? "" : String((row.val >>> i) & 1), state: st == null ? "ghost" : st });
        }
      });
      notes.forEach((n, k) => labels.push({ id: "n" + k, x: 10, y: 290 + k * 26, text: n.t, anchor: "start", cls: n.c || "" }));
      return { nodes, labels, edges: [] };
    }
    const push = (cap, line) => { const d = draw(); r.push({ ...d, caption: cap, line }); };
    const p4 = u32(pc + 4);
    rows.push({ name: "PC + 4", hex: hex8(p4), val: p4, st: () => "default" });
    if (kind === "beq") {
      const L = lnT("return pc + 4 + (uint32_t)");
      push(`PC = ${hex8(pc)}。PC-relative 的基準是 <b>PC + 4</b> = ${hex8(p4)}（取指令時就已經算好的下一條位址），不是 beq 自己的位址。`, L);
      const off16 = field & 0xffff;
      const row2 = { name: "offset", hex: "0x" + off16.toString(16).toUpperCase().padStart(4, "0"), val: off16, st: (i) => (i <= 15 ? "active" : null) };
      rows.push(row2);
      push(`指令裡的 offset 只有 <b>16 位元</b>（2's complement）：${field} = ${row2.hex}。單位是 word（一條指令），不是 byte。`, L);
      const se = u32(field);
      row2.val = se; row2.hex = hex8(se); row2.name = "符號延伸";
      row2.st = (i) => (i <= 15 ? "active" : "new");
      push(`符號延伸成 32 位元：第 15 位是 ${(off16 >> 15) & 1}，高 16 位全部補 ${(off16 >> 15) & 1}（紫色），數值仍是 ${field}。`, L);
      const sh = u32(field * 4);
      row2.val = sh; row2.hex = hex8(sh); row2.name = "offset × 4";
      row2.st = (i) => (i <= 1 ? "new" : "active");
      push(`× 4（左移 2 位，最低 2 位補 00）：offset 以 word 計，換成 bytes 要乘 4 = ${field * 4}。指令一定對齊 4，所以最低 2 位不必存在指令裡，範圍因此大 4 倍。`, L);
      const t = u32(p4 + sh);
      rows.push({ name: "目標", hex: hex8(t), val: t, st: () => "found" });
      notes.push({ t: `目標 = ${hex8(p4)} ${field < 0 ? "−" : "+"} ${Math.abs(field * 4)} = ${hex8(t)}`, c: "ok" });
      push(`<b>相加</b>（不是拼接）：${hex8(p4)} + ${hex8(sh)} = <b>${hex8(t)}</b>。${field < 0 ? "offset 是負的，往回跳（迴圈的尾端跳回開頭）。" : field === 0 ? "offset = 0 就是跳到下一條，等於沒跳。" : ""}`, L);
      const lo = p4 - 131072, hi = p4 + 131068;
      notes.push({ t: `這個位置的 beq 能到：${lo < 0 ? "0x00000000（再往前就超出位址空間）" : hex8(lo)} ～ ${hi > 0xffffffff ? "0xFFFFFFFC" : hex8(hi)}` });
      notes.push({ t: "也就是 PC + 4 前 2^15 條、後 2^15 − 1 條指令（約 ±128 KB）" });
      push(`完成。16 位元 offset 能表示 −32768～32767 個 word，所以 beq 只能跳到 PC + 4 附近約 ±128 KB；更遠就要改寫成「相反條件的分支 + j」。`, lnT("*hi = ((1LL << (k - 1)) - 1) * unit;"));
    } else {
      const L = lnT("return ((pc + 4) & 0xF0000000u)");
      push(`PC = ${hex8(pc)}，PC + 4 = ${hex8(p4)}。Pseudodirect 會借用 <b>PC + 4 的最高 4 位</b>。`, L);
      rows[0].st = (i) => (i >= 28 ? "compare" : "muted");
      push(`只留 PC + 4 的第 31～28 位：${(p4 >>> 28).toString(2).padStart(4, "0")}（藍色）。這 4 位指令裡放不下，只好沿用目前所在的 256 MB 區塊。`, L);
      const a = u32(field << 2);
      rows.push({ name: "address ≪ 2", hex: "0x" + field.toString(16).toUpperCase().padStart(7, "0"), val: a, st: (i) => (i >= 28 ? null : i <= 1 ? "new" : "active") });
      push(`26 位元 address 是 <b>word 位址</b>，左移 2 位補 00（紫色）放在第 27～2 位（橘色），共 28 位元。`, L);
      const t = u32((p4 & 0xf0000000) | a);
      rows.push({ name: "目標", hex: hex8(t), val: t, st: (i) => (i >= 28 ? "compare" : i <= 1 ? "new" : "active") });
      notes.push({ t: `目標 = ${(p4 >>> 28).toString(2).padStart(4, "0")} ‖ 26 位 address ‖ 00 = ${hex8(t)}`, c: "ok" });
      push(`<b>拼接</b>（不是相加）：4 + 26 + 2 = 32 位元，目標 = <b>${hex8(t)}</b>。`, L);
      const blk = p4 & 0xf0000000;
      notes.push({ t: `這個位置的 j 能到：${hex8(blk)} ～ ${hex8(blk + 0x0ffffffc)}（同一個 256 MB 區塊）` });
      notes.push({ t: "跨區塊時距離再近也跳不到，要用 jr（目標放暫存器）" });
      push(`完成。j 不是「前後幾 bytes」的相對跳躍，而是只能到 PC + 4 所在的 256 MB 區塊裡的任何位置。`, L);
    }
    return r.frames;
  }

  register("addr-target", function (root) {
    const player = new Player(root, {
      title: "Branch Jump Target 分支與跳躍目標的位元拼接",
      width: W2, height: H2, wide: true,
      code: CODE_TGT,
      legend: [["default", "PC + 4"], ["active", "指令裡的欄位"], ["new", "補上的位元"], ["compare", "借用 PC + 4 的高 4 位"], ["found", "目標"]],
    });
    const pcIn = ui.input(player, { placeholder: "PC（十六進位）", value: "0x00400020", width: 130 });
    const fIn = ui.input(player, { placeholder: "beq：offset；j：address", value: "-5", width: 170 });
    pcIn.title = "這條指令所在的位址 PC（十六進位，4 的倍數）";
    fIn.title = "beq：16 位元 offset（十進位，−32768～32767）；j：26 位元 address（0x 開頭十六進位，或十進位）";
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const bad = (el, msg) => {
      flash(el);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function build(kind) {
      const ps = pcIn.value.trim();
      if (!/^(0x)?[0-9a-f]{1,8}$/i.test(ps)) return { el: pcIn, err: "PC 要是十六進位位址，例如 0x00400020。" };
      const pc = parseInt(ps.replace(/^0x/i, ""), 16);
      if (pc % 4 !== 0) return { el: pcIn, err: `PC = ${esc(ps)} 不是 4 的倍數：MIPS 指令都對齊 4 bytes。` };
      if (pc > 0xfffffff8) return { el: pcIn, err: "PC 太大：PC + 4 會超出 32 位元。" };
      const fs = fIn.value.trim();
      let v;
      if (kind === "beq") {
        if (!/^-?\d{1,6}$/.test(fs)) return { el: fIn, err: "beq 的 offset 要寫十進位整數（以指令為單位），例如 -5 或 3。" };
        v = +fs;
        if (v < -32768 || v > 32767) return { el: fIn, err: `offset ${v} 放不進 16 位元：範圍是 −32768～32767。` };
        if (pc + 4 + v * 4 < 0 || pc + 4 + v * 4 > 0xfffffffc) return { el: fIn, err: "目標超出 32 位元位址空間，換一個 offset。" };
      } else {
        if (/^0x[0-9a-f]{1,7}$/i.test(fs)) v = parseInt(fs.slice(2), 16);
        else if (/^\d{1,8}$/.test(fs)) v = +fs;
        else return { el: fIn, err: "j 的 address 要寫 0x 開頭的十六進位（最多 7 位）或十進位，例如 0x2001001。" };
        if (v > 0x3ffffff) return { el: fIn, err: "address 只有 26 位元：最大 0x3FFFFFF。" };
      }
      return { frames: targetFrames(kind, pc, v) };
    }
    const go = (kind) => () => {
      const b = build(kind);
      if (b.err) return bad(b.el, b.err);
      player.load(b.frames);
    };
    ui.button(player, "算 beq 目標", go("beq"));
    ui.button(player, "算 j 目標", go("j"));
    const ex = (kind, pc, f) => () => { pcIn.value = pc; fIn.value = f; go(kind)(); };
    ui.button(player, "beq 往回 −5", ex("beq", "0x00400020", "-5"), "ghost");
    ui.button(player, "beq 最遠 32767", ex("beq", "0x00000600", "32767"), "ghost");
    ui.button(player, "j 0x2001001", ex("j", "0x88004010", "0x2001001"), "ghost");
    ui.button(player, "j 最大位址", ex("j", "0xAB05FF84", "0x3FFFFFF"), "ghost");
    [pcIn, fIn].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go(/^0x/i.test(fIn.value.trim()) ? "j" : "beq")()));

    const demo = build("beq").frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：beq 在 0x00400020、offset = −5 怎麼「相加」出目標；按「j 0x2001001」看 j 怎麼「拼接」。可以自己輸入 PC 和欄位值（beq 寫十進位 offset，j 寫 0x 開頭的 26 位元 address）。";
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 靜態圖
  // =================================================================
  // 圖 1：五種模式怎麼找到運算元
  figure("addr-modes-paths", () => {
    const nodes = [], edges = [], labels = [];
    const rows = [
      ["Immediate", "#A"], ["Direct", "A"], ["Indirect", "@A"], ["Register indirect", "(Rk)"], ["Displacement", "A(Rk)"],
    ];
    labels.push({ id: "h1", x: 250, y: 16, text: "指令", cls: "title" });
    labels.push({ id: "h2", x: 400, y: 16, text: "暫存器", cls: "title" });
    labels.push({ id: "h3", x: 590, y: 16, text: "記憶體", cls: "title" });
    labels.push({ id: "h4", x: 720, y: 16, text: "存取次數", cls: "title" });
    rows.forEach(([nm, syn], k) => {
      const y = 52 + k * 62;
      labels.push({ id: "nm" + k, x: 12, y: y - 8, text: nm, anchor: "start", cls: "strong" });
      labels.push({ id: "sy" + k, x: 12, y: y + 12, text: syn, anchor: "start" });
      nodes.push({ id: `op${k}`, shape: "box", x: 222, y, w: 56, h: 30, label: "op", state: "muted" });
      if (k === 0) {
        nodes.push({ id: "a0", shape: "box", x: 294, y, w: 84, h: 30, label: "運算元", state: "found" });
        labels.push({ id: "c0", x: 720, y, text: "0", cls: "strong" });
      } else if (k === 1) {
        nodes.push({ id: "a1", shape: "box", x: 294, y, w: 84, h: 30, label: "A", state: "active" });
        nodes.push({ id: "m1", shape: "box", x: 590, y, w: 96, h: 30, label: "運算元", state: "found" });
        edges.push({ from: "a1", to: "m1", directed: true, state: "active" });
        labels.push({ id: "c1", x: 720, y, text: "1", cls: "strong" });
      } else if (k === 2) {
        nodes.push({ id: "a2", shape: "box", x: 294, y, w: 84, h: 30, label: "A", state: "active" });
        nodes.push({ id: "m2a", shape: "box", x: 520, y: y - 2, w: 80, h: 30, label: "EA", state: "active" });
        nodes.push({ id: "m2b", shape: "box", x: 640, y: y - 2, w: 80, h: 30, label: "運算元", state: "found" });
        edges.push({ from: "a2", to: "m2a", directed: true, state: "active" });
        edges.push({ from: "m2a", to: "m2b", directed: true, state: "removed" });
        labels.push({ id: "c2", x: 720, y, text: "2", cls: "warn" });
      } else if (k === 3) {
        nodes.push({ id: "a3", shape: "box", x: 294, y, w: 84, h: 30, label: "Rk", state: "compare" });
        nodes.push({ id: "r3", shape: "box", x: 400, y, w: 84, h: 30, label: "EA", state: "compare" });
        nodes.push({ id: "m3", shape: "box", x: 590, y, w: 96, h: 30, label: "運算元", state: "found" });
        edges.push({ from: "a3", to: "r3", directed: true, state: "compare" });
        edges.push({ from: "r3", to: "m3", directed: true, state: "compare" });
        labels.push({ id: "c3", x: 720, y, text: "1", cls: "strong" });
      } else {
        nodes.push({ id: "a4r", shape: "box", x: 280, y, w: 56, h: 30, label: "Rk", state: "compare" });
        nodes.push({ id: "a4a", shape: "box", x: 342, y, w: 56, h: 30, label: "A", state: "active" });
        nodes.push({ id: "r4", shape: "box", x: 440, y, w: 84, h: 30, label: "base", state: "compare" });
        nodes.push({ id: "add4", shape: "circle", x: 510, y, r: 16, label: "+", state: "default" });
        nodes.push({ id: "m4", shape: "box", x: 610, y, w: 96, h: 30, label: "運算元", state: "found" });
        edges.push({ from: "a4r", to: "r4", directed: true, state: "compare" });
        edges.push({ from: "r4", to: "add4", directed: true, state: "compare" });
        edges.push({ from: "add4", to: "m4", directed: true, state: "default" });
        labels.push({ id: "a4lab", x: 404, y: y + 26, text: "A 也送進加法器", anchor: "start" });
        labels.push({ id: "c4", x: 720, y, text: "1", cls: "strong" });
      }
    });
    return { width: 760, height: 352, nodes, edges, labels };
  });

  // 圖 2：auto-decrement 當 push、auto-increment 當 pop
  figure("addr-modes-stack", () => {
    const nodes = [], labels = [], pointers = [];
    const panel = (ox, title, vals, hl, bi, ai, cap1, cap2) => {
      labels.push({ id: "t" + ox, x: ox + 133, y: 16, text: title, cls: "strong" });
      vals.forEach((v, i) => {
        const a = 16 + i;
        labels.push({ id: `a${ox}-${i}`, x: ox + 40 + i * 62, y: 52, text: String(a) });
        nodes.push({ id: `m${ox}-${i}`, shape: "box", x: ox + 40 + i * 62, y: 84, w: 54, h: 32, label: v, state: i === hl ? "new" : v === "" ? "ghost" : "default" });
      });
      pointers.push({ id: "pb" + ox, label: "SP 前", target: `m${ox}-${bi}`, dir: "down", state: "removed" });
      pointers.push({ id: "pa" + ox, label: "SP 後", target: `m${ox}-${ai}`, dir: "down", state: "found" });
      labels.push({ id: "c1" + ox, x: ox + 133, y: 172, text: cap1 });
      labels.push({ id: "c2" + ox, x: ox + 133, y: 196, text: cap2 });
    };
    panel(0, "(a) push：MOVE -(SP), R1", ["", "", "42", "7"], 2, 3, 2, "SP 先減 1：19 → 18", "再寫入 M[18] ← R1 = 42");
    panel(400, "(b) pop：MOVE R2, (SP)+", ["", "", "42", "7"], 2, 2, 3, "先讀 R2 ← M[18] = 42", "SP 再加 1：18 → 19");
    return { width: 760, height: 214, nodes, labels, pointers, edges: [] };
  });

  // 圖 3：指令欄位寬度決定能直接碰到多大的記憶體
  figure("addr-modes-fields", () => {
    const nodes = [], labels = [];
    const P = 21, X0 = 30;
    const row = (y, nm, fields, note) => {
      labels.push({ id: "n" + y, x: X0, y, text: nm, anchor: "start", cls: "strong" });
      let b = 0;
      fields.forEach(([f, w, st], k) => {
        const x = X0 + (b + w / 2) * P;
        nodes.push({ id: `f${y}-${k}`, shape: "box", x, y: y + 32, w: w * P - 4, h: 30, label: f, sub: `${w} bits`, state: st });
        b += w;
      });
      labels.push({ id: "note" + y, x: X0, y: y + 80, text: note, anchor: "start" });
    };
    row(16, "(a) Direct", [["op", 6, "muted"], ["mode", 3, "muted"], ["reg", 5, "compare"], ["A", 18, "active"]], "A 只有 18 bits：直接定址最多碰到 2^18 個位置，大記憶體的其他地方碰不到");
    row(120, "(b) Register indirect", [["op", 6, "muted"], ["mode", 3, "muted"], ["reg", 5, "compare"], ["Rk", 5, "compare"], ["其他用途", 13, "ghost"]], "指令裡只放 5 bits 的暫存器編號，位址在 32 位元暫存器裡：可以碰到 2^32 個位置");
    row(224, "(c) MIPS lw", [["op", 6, "muted"], ["rs", 5, "compare"], ["rt", 5, "compare"], ["offset", 16, "active"]], "displacement：32 位元的 base 暫存器 + 16 位元位移，兩者兼顧");
    return { width: 740, height: 318, nodes, labels, edges: [] };
  });
})();
