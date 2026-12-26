/* =====================================================================
   Single-Cycle Datapath（單一週期資料路徑）主題的視覺化
   - datapath-walk : 選一條 MIPS 指令（可輸入暫存器值、立即值、記憶體內容），
                     逐步高亮經過的元件與連線、多工器選哪一路、各元件的輸出值，
                     最後列出控制訊號；可開啟延遲顯示，算出這條指令所需時間與關鍵路徑；
                     可注入「某個控制訊號卡在 0／1」的故障，和正常結果比較
   - 靜態圖：狀態元件與組合元件、完整資料路徑、各類指令的延遲、單週期與多週期的時間軸
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/computer-organization/single-cycle-datapath.c 原封不動抽出
  const CODE = [
    "void step(CPU *m) {",
    "  uint32_t inst = m->imem[(m->pc / 4) % 64];       /* 用 PC 讀指令記憶體 */",
    "  uint32_t pc4 = m->pc + 4;                        /* PC + 4 加法器 */",
    "  int op = inst >> 26, rs = (inst >> 21) & 31, rt = (inst >> 16) & 31;",
    "  int rd = (inst >> 11) & 31, funct = inst & 63;",
    "  int32_t imm = (int16_t)(inst & 0xffff);          /* 符號延伸 16 → 32 位元 */",
    "  Ctrl c = mainControl(op);                        /* 主控制單元解碼 opcode */",
    "  if (stuckSig >= 0) *field(&c, stuckSig) = stuckVal;",
    "  int32_t a = m->reg[rs], b = m->reg[rt];          /* 讀暫存器檔（兩個讀取埠） */",
    "  int32_t aluB = MUX(c.aluSrc, imm, b);            /* ALUSrc mux：rt 或立即值 */",
    "  int zero;",
    "  int32_t res = alu(aluControl(c.aluOp, funct), a, aluB, &zero);",
    "  int32_t rdata = 0;",
    "  if (c.memRead) rdata = m->dmem[((uint32_t)res / 4) % 64];   /* 讀資料記憶體 */",
    "  if (c.memWrite) m->dmem[((uint32_t)res / 4) % 64] = b;      /* 寫資料記憶體 */",
    "  int wreg = MUX(c.regDst, rd, rt);                /* RegDst mux：寫回 rd 或 rt */",
    "  int32_t wdata = MUX(c.memtoReg, rdata, res);     /* MemtoReg mux：記憶體或 ALU */",
    "  if (c.regWrite == 1 && wreg != 0) m->reg[wreg] = wdata;",
    "  uint32_t btarget = pc4 + ((uint32_t)imm << 2);   /* 分支目標 = PC+4 + imm×4 */",
    "  uint32_t jtarget = (pc4 & 0xf0000000u) | ((inst & 0x03ffffffu) << 2);",
    "  uint32_t next = MUX(c.branch & zero, btarget, pc4);   /* PCSrc = Branch AND Zero */",
    "  m->pc = MUX(c.jump, jtarget, next);              /* Jump mux；時脈邊緣才寫進 PC */",
    "}",
    "",
    "static int mx(int a, int b) { return a > b ? a : b; }",
    "int instDelay(const Delay *d, int op) {",
    "  int tIns = d->im;                                /* 指令從指令記憶體讀出 */",
    "  int tCtl = tIns + d->ctl;                        /* 控制訊號（含 ALU control）穩定 */",
    "  int tRs = tIns + d->reg, tImm = tIns + d->se;    /* 讀暫存器與符號延伸同時進行 */",
    "  int tB = mx(op == LW || op == SW ? tImm : tRs, tCtl) + d->mux;   /* ALUSrc mux */",
    "  int tAlu = mx(tRs, tB) + d->alu;",
    "  int tPc4 = d->add;                               /* PC + 4 一開始就能算 */",
    "  int tPcNext = mx(tPc4, tCtl) + 2 * d->mux;       /* 經過 PCSrc、Jump 兩個 mux */",
    "  switch (op) {",
    "  case R_TYPE: return mx(mx(tAlu, tCtl) + d->mux, tPcNext) + d->setup;",
    "  case LW:     return mx(mx(tAlu + d->dm, tCtl) + d->mux, tPcNext) + d->setup;",
    "  case SW:     return mx(tAlu + d->dm, tPcNext + d->setup);   /* 寫記憶體在 dm 內完成 */",
    "  case BEQ: {",
    "    int tTarget = mx(tImm + d->sh, tPc4) + d->add;            /* 分支目標加法器 */",
    "    return mx(mx(tAlu, tTarget), tCtl) + 2 * d->mux + d->setup;",
    "  }",
    "  case J:      return mx(mx(tIns + d->sh, tPc4), tCtl) + d->mux + d->setup;",
    "  }",
    "  return 0;",
    "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    fetch: [ln("uint32_t inst = m->imem"), ln("uint32_t pc4 = m->pc + 4;")],
    fields: [ln("int op = inst >> 26"), ln("int rd = (inst >> 11) & 31"), ln("int32_t imm = (int16_t)")],
    ctrl: [ln("Ctrl c = mainControl(op);"), ln("if (stuckSig >= 0)")],
    read: [ln("int32_t a = m->reg[rs], b = m->reg[rt];")],
    alu: [ln("int32_t aluB = MUX(c.aluSrc"), ln("int32_t res = alu(aluControl")],
    memR: [ln("if (c.memRead) rdata")],
    memW: [ln("if (c.memWrite) m->dmem")],
    wb: [ln("int wreg = MUX(c.regDst"), ln("int32_t wdata = MUX(c.memtoReg"), ln("if (c.regWrite == 1")],
    pc: [ln("uint32_t btarget ="), ln("uint32_t jtarget ="), ln("uint32_t next = MUX("), ln("m->pc = MUX(c.jump")],
    delay: [ln("int instDelay(const Delay *d, int op) {")],
    dR: ln("case R_TYPE: return mx("), dLW: ln("case LW:     return"), dSW: ln("case SW:     return"),
    dBEQ: ln("case BEQ: {"), dJ: ln("case J:      return"),
    dCommon: [ln("int tIns = d->im;"), ln("int tCtl = tIns + d->ctl;"), ln("int tRs = tIns + d->reg"), ln("int tB = mx("), ln("int tAlu = mx(tRs, tB)"), ln("int tPc4 = d->add;"), ln("int tPcNext = mx(")],
  };

  // ---------- 指令解析 ----------
  const NAMES = "zero at v0 v1 a0 a1 a2 a3 t0 t1 t2 t3 t4 t5 t6 t7 s0 s1 s2 s3 s4 s5 s6 s7 t8 t9 k0 k1 gp sp fp ra".split(" ");
  const REG = "\\$(?:zero|at|v[01]|a[0-3]|t[0-9]|s[0-7]|k[01]|gp|sp|fp|ra|[12]?[0-9]|3[01])";
  const NUM = "(-?(?:0x[0-9a-f]+|\\d+))";
  const RE_R = new RegExp(`^(add|sub|and|or|slt) (${REG}),(${REG}),(${REG})$`, "i");
  const RE_M = new RegExp(`^(lw|sw) (${REG}),${NUM}\\((${REG})\\)$`, "i");
  const RE_B = new RegExp(`^(beq) (${REG}),(${REG}),${NUM}$`, "i");
  const RE_J = new RegExp(`^(j) ${NUM}$`, "i");
  const FUNCT = { add: 0x20, sub: 0x22, and: 0x24, or: 0x25, slt: 0x2a };
  const OPC = { lw: 0x23, sw: 0x2b, beq: 0x04, j: 0x02 };
  const regNum = (r) => { const s = r.slice(1).toLowerCase(), k = NAMES.indexOf(s); return k >= 0 ? k : +s; };
  const rn = (k) => "$" + NAMES[k];
  const toNum = (s) => (/^-?0x/i.test(s) ? (s[0] === "-" ? -parseInt(s.slice(1), 16) : parseInt(s, 16)) : parseInt(s, 10));
  const norm = (s) => s.trim().replace(/\s*,\s*/g, ",").replace(/\s*\(\s*/g, "(").replace(/\s*\)/g, ")").replace(/\s+/g, " ");
  const hex = (v, d = 8) => "0x" + ((v >>> 0).toString(16).toUpperCase().padStart(d, "0"));
  const bin = (v, w) => (v >>> 0).toString(2).padStart(w, "0").slice(-w);
  const PC0 = 0x00400020;

  function parseInst(text) {
    const s = norm(text);
    let m;
    if ((m = s.match(RE_R))) {
      const op = m[1].toLowerCase();
      return { cls: "R", name: op, text: s, op: 0, rd: regNum(m[2]), rs: regNum(m[3]), rt: regNum(m[4]), funct: FUNCT[op], imm: 0 };
    }
    if ((m = s.match(RE_M))) {
      const imm = toNum(m[3]);
      if (imm < -32768 || imm > 32767) return { err: `位移 ${esc(m[3])} 超出 16 位元有號數範圍（−32768～32767）。` };
      const op = m[1].toLowerCase();
      return { cls: op, name: op, text: s, op: OPC[op], rt: regNum(m[2]), rs: regNum(m[4]), imm };
    }
    if ((m = s.match(RE_B))) {
      const imm = toNum(m[4]);
      if (imm < -32768 || imm > 32767) return { err: `分支位移 ${esc(m[4])} 超出 16 位元有號數範圍（−32768～32767，單位是「幾條指令」）。` };
      return { cls: "beq", name: "beq", text: s, op: OPC.beq, rs: regNum(m[2]), rt: regNum(m[3]), imm };
    }
    if ((m = s.match(RE_J))) {
      const t = toNum(m[2]);
      if (t < 0 || t > 0x0FFFFFFC || t % 4 !== 0) return { err: `j 的目標 ${esc(m[2])} 要是 4 的倍數，而且在 0～0x0FFFFFFC 之間（和 PC 同一個 256 MB 區段）。` };
      return { cls: "j", name: "j", text: s, op: OPC.j, target: t, rs: 0, rt: 0, imm: 0 };
    }
    return { err: `看不懂「${esc(s)}」。支援：add/sub/and/or/slt $rd,$rs,$rt、lw/sw $rt,位移($rs)、beq $rs,$rt,位移（幾條指令）、j 位址。` };
  }

  function encode(x) {
    if (x.cls === "R") return ((x.rs << 21) | (x.rt << 16) | (x.rd << 11) | x.funct) >>> 0;
    if (x.cls === "j") return ((x.op << 26) | ((x.target >>> 2) & 0x03ffffff)) >>> 0;
    return ((x.op << 26) | (x.rs << 21) | (x.rt << 16) | (x.imm & 0xffff)) >>> 0;
  }

  // ---------- 控制單元（和 C 的 mainControl()、aluControl()、alu() 相同） ----------
  const SIGS = ["regDst", "aluSrc", "memtoReg", "regWrite", "memRead", "memWrite", "branch", "jump"];
  const SIG_NAME = { regDst: "RegDst", aluSrc: "ALUSrc", memtoReg: "MemtoReg", regWrite: "RegWrite", memRead: "MemRead", memWrite: "MemWrite", branch: "Branch", jump: "Jump", aluOp: "ALUOp" };
  const X = -1;
  function mainControl(op) {
    const T = {
      0x00: [1, 0, 0, 1, 0, 0, 0, 0, 2], 0x23: [0, 1, 1, 1, 1, 0, 0, 0, 0], 0x2b: [X, 1, X, 0, 0, 1, 0, 0, 0],
      0x04: [X, 0, X, 0, 0, 0, 1, 0, 1], 0x02: [X, X, X, 0, 0, 0, 0, 1, X],
    }[op];
    const c = {};
    SIGS.concat("aluOp").forEach((k, i) => (c[k] = T[i]));
    return c;
  }
  function aluControl(aluOp, funct) {
    if (aluOp === 0) return 2;
    if (aluOp === 1) return 6;
    return { 0x20: 2, 0x22: 6, 0x24: 0, 0x25: 1, 0x2a: 7 }[funct] ?? -1;
  }
  const ALU_NAME = { 0: "and", 1: "or", 2: "add", 6: "sub", 7: "slt" };
  function alu(ctl, a, b) {
    let r = 0;
    if (ctl === 0) r = a & b; else if (ctl === 1) r = a | b; else if (ctl === 2) r = (a + b) | 0;
    else if (ctl === 6) r = (a - b) | 0; else if (ctl === 7) r = a < b ? 1 : 0;
    return r;
  }
  const MUX = (sel, in1, in0) => (sel === 1 ? in1 : in0);
  const sv = (v) => (v === X ? "X" : String(v));
  const opStr = (v) => (v === X ? "XX" : ["00", "01", "10"][v]);

  // 一個週期做完一條指令（和 C 的 step() 相同）；fault = { sig, val } 或 null
  function execute(x, vals, fault) {
    const inst = encode(x);
    const pc4 = (PC0 + 4) >>> 0;
    const op = inst >>> 26, rs = (inst >>> 21) & 31, rt = (inst >>> 16) & 31, rd = (inst >>> 11) & 31, funct = inst & 63;
    const imm = (inst & 0xffff) << 16 >> 16;
    const c0 = mainControl(op), c = Object.assign({}, c0);
    if (fault) c[fault.sig] = fault.val;
    const regv = (k) => (k === 0 ? 0 : k === rs ? vals.rs : k === rt ? vals.rt : null);   // 其他暫存器的值未知
    const a = regv(rs), b = regv(rt);
    const aluB = MUX(c.aluSrc, imm, b);
    const actl = aluControl(c.aluOp, funct);
    const res = alu(actl, a, aluB);
    const zero = res === 0 ? 1 : 0;
    const rdata = c.memRead === 1 ? vals.mem : null;
    const memWrite = c.memWrite === 1 ? { addr: res, val: b } : null;
    const wreg = MUX(c.regDst, rd, rt);
    const wdata = MUX(c.memtoReg, rdata, res);
    const regWrite = c.regWrite === 1 && wreg !== 0 ? { reg: wreg, val: wdata } : null;
    const btarget = (pc4 + (imm << 2)) >>> 0;
    const jtarget = ((pc4 & 0xf0000000) | ((inst & 0x03ffffff) << 2)) >>> 0;
    const pcsrc = (c.branch === 1 ? 1 : 0) & zero;
    const next = MUX(pcsrc, btarget, pc4);
    const npc = MUX(c.jump, jtarget, next) >>> 0;
    return { inst, pc4, op, rs, rt, rd, funct, imm, c, c0, a, b, aluB, actl, res, zero, rdata, memWrite, wreg, wdata, regWrite, btarget, jtarget, pcsrc, next, npc };
  }

  // ---------- 延遲（和 C 的 instDelay() 相同，另外記下關鍵路徑） ----------
  const DKEYS = ["IM", "REG", "CTL", "SE", "SH", "ADD", "MUX", "ALU", "DM", "SU"];
  const DNAME = { IM: "指令記憶體", REG: "讀暫存器", CTL: "控制單元", SE: "符號延伸", SH: "左移 2", ADD: "加法器", MUX: "多工器", ALU: "ALU", DM: "資料記憶體", SU: "寫入 setup" };
  const DEF_DELAY = "IM=250 REG=120 CTL=60 SE=30 SH=5 ADD=100 MUX=25 ALU=180 DM=300 SU=20";
  const SIMPLE_DELAY = "IM=200 REG=100 ALU=200 DM=200 SU=100";
  function parseDelay(s) {
    const d = {}; DKEYS.forEach((k) => (d[k] = 0));
    const toks = s.trim().split(/[\s,，]+/).filter(Boolean);
    if (!toks.length) return { err: "延遲欄是空的。格式：IM=250 REG=120 …，沒寫的元件當成 0 ps。" };
    for (const t of toks) {
      const m = t.match(/^([a-z]+)=(\d{1,4})$/i);
      if (!m || !DKEYS.includes(m[1].toUpperCase())) return { err: `延遲欄的「${esc(t)}」看不懂。可用的名稱：${DKEYS.join("、")}，值是 0～9999 的整數（ps）。` };
      d[m[1].toUpperCase()] = +m[2];
    }
    return { d };
  }
  // DAG：每個節點 = [名稱, 延遲, 前驅]；依拓撲順序
  function delayDag(d, cls) {
    const nodes = [
      ["pc", 0, []], ["im", d.IM, ["pc"]], ["add4", d.ADD, ["pc"]], ["ctl", d.CTL, ["im"]],
      ["regs", d.REG, ["im"]], ["se", d.SE, ["im"]],
    ];
    if (cls === "j") {
      nodes.push(["jsl", d.SH, ["im"]], ["mxJ", d.MUX, ["jsl", "add4", "ctl"]], ["pcw", d.SU, ["mxJ"]]);
    } else {
      nodes.push(["mxB", d.MUX, [cls === "lw" || cls === "sw" ? "se" : "regs", "ctl"]], ["alu", d.ALU, ["regs", "mxB"]]);
      if (cls === "lw" || cls === "sw") nodes.push(["dm", d.DM, ["alu"]]);
      if (cls === "R" || cls === "lw") nodes.push(["mxM", d.MUX, [cls === "lw" ? "dm" : "alu", "ctl"]], ["wr", d.SU, ["mxM"]]);
      if (cls === "beq") nodes.push(["sl2", d.SH, ["se"]], ["badd", d.ADD, ["sl2", "add4"]], ["mxP", d.MUX, ["alu", "badd", "ctl"]]);
      else nodes.push(["mxP", d.MUX, ["add4", "ctl"]]);
      nodes.push(["mxJ", d.MUX, ["mxP"]], ["pcw", d.SU, ["mxJ"]]);
    }
    const t = {}, from = {};
    nodes.forEach(([id, dl, pr]) => {
      let best = 0, arg = null;
      pr.forEach((p) => { if (arg === null || t[p] > best) { best = t[p]; arg = p; } });
      t[id] = best + dl; from[id] = arg;
    });
    const ends = cls === "R" || cls === "lw" ? ["wr", "pcw"] : cls === "sw" ? ["dm", "pcw"] : ["pcw"];
    let end = ends[0];
    ends.forEach((e) => { if (t[e] > t[end]) end = e; });
    const path = [];
    for (let k = end; k; k = from[k]) path.unshift(k);
    const dl = {}; nodes.forEach(([id, v]) => (dl[id] = v));
    return { t, path, total: t[end], dl, end };
  }
  const DAG_LABEL = { pc: "PC", im: "IM", add4: "PC+4 加法器", ctl: "控制", regs: "讀暫存器", se: "符號延伸", jsl: "左移 2", mxJ: "Jump mux", pcw: "寫 PC setup", mxB: "ALUSrc mux", alu: "ALU", dm: "資料記憶體", mxM: "MemtoReg mux", wr: "寫暫存器 setup", sl2: "左移 2", badd: "分支加法器", mxP: "PCSrc mux" };
  const DAG_COMP = { pc: "PC", im: "IM", add4: "ADD4", ctl: "CTRL", regs: "REGS", se: "SE", jsl: "JSL", mxJ: "MUXJ", pcw: "PC", mxB: "MUXB", alu: "ALU", dm: "DM", mxM: "MUXM", wr: "REGS", sl2: "SL2", badd: "BADD", mxP: "MUXP" };
  const DAG_WIRE = {
    "pc>im": ["pc_im"], "pc>add4": ["pc_add"], "im>ctl": ["ins", "bU1", "bU2", "op"], "im>regs": ["ins", "bU1", "rs"], "im>regs2": ["ins", "rt1", "rt2"],
    "im>se": ["ins", "bD1", "bD2", "imm1", "imm2"], "im>jsl": ["ins", "bU1", "bU2", "bU3", "jf"], "regs>mxB": ["rd2a", "rd2b"],
    "se>mxB": ["se", "se_alu"], "regs>alu": ["rd1"], "mxB>alu": ["alusrc_out"], "alu>dm": ["alu_res", "addr"],
    "alu>mxM": ["alu_res", "byp"], "dm>mxM": ["dmem_out"], "mxM>wr": ["mtr_out"], "se>sl2": ["se", "se_sl"],
    "sl2>badd": ["sl2_out"], "add4>badd": ["p4", "p4b"], "alu>mxP": ["zero", "and_out"], "badd>mxP": ["badd_out"],
    "add4>mxP": ["p4", "p4c"], "mxP>mxJ": ["pcsrc_out"], "jsl>mxJ": ["jsl_out"], "mxJ>pcw": ["jm_out"],
  };

  // ---------- 版面：元件與連線 ----------
  const W = 980, H = 612;
  const COMP = [
    { id: "PC", x: 55, y: 330, w: 44, h: 64, label: "PC" },
    { id: "ADD4", x: 165, y: 132, w: 50, h: 44, label: "Add" },
    { id: "IM", x: 165, y: 330, w: 84, h: 120, label: "指令記憶體" },
    { id: "CTRL", x: 335, y: 80, w: 96, h: 44, label: "控制單元" },
    { id: "JSL", x: 320, y: 40, w: 46, h: 26, label: "<<2" },
    { id: "MUXD", x: 300, y: 375, w: 24, h: 54, label: "", mux: "RegDst" },
    { id: "REGS", x: 420, y: 340, w: 100, h: 160, label: "暫存器檔" },
    { id: "SE", x: 420, y: 462, w: 74, h: 34, label: "符號延伸" },
    { id: "MUXB", x: 535, y: 375, w: 24, h: 54, label: "", mux: "ALUSrc" },
    { id: "ALU", x: 625, y: 330, w: 70, h: 100, label: "ALU" },
    { id: "ACTL", x: 652, y: 455, w: 74, h: 32, label: "ALU控制" },
    { id: "DM", x: 775, y: 355, w: 100, h: 120, label: "資料記憶體" },
    { id: "MUXM", x: 895, y: 360, w: 24, h: 54, label: "", mux: "MemtoReg" },
    { id: "SL2", x: 545, y: 200, w: 46, h: 28, label: "<<2" },
    { id: "BADD", x: 640, y: 170, w: 50, h: 44, label: "Add" },
    { id: "AND", x: 760, y: 222, w: 26, h: 30, label: "&" },
    { id: "MUXP", x: 790, y: 147, w: 24, h: 54, label: "", mux: "PCSrc" },
    { id: "MUXJ", x: 890, y: 110, w: 24, h: 54, label: "", mux: "Jump" },
  ];
  const ALL = ["R", "lw", "sw", "beq", "j"], NJ = ["R", "lw", "sw", "beq"];
  // 每條線：點列、所屬階段、哪些指令用到（函式可依執行結果判斷）
  const WIRES = [
    { id: "pc_im", ph: "IF", use: ALL, pts: [[77, 330], [123, 330]] },
    { id: "pc_add", ph: "IF", use: ALL, pts: [[100, 330], [100, 122], [140, 122]] },
    { id: "c4", ph: "IF", use: ALL, pts: [[120, 144], [140, 144]] },
    { id: "ins", mid: true, ph: "IF", use: ALL, pts: [[207, 330], [250, 330]] },
    { id: "p4", mid: true, ph: "IF", use: ALL, pts: [[190, 132], [600, 132]] },
    { id: "bU1", mid: true, ph: "ID", use: ALL, pts: [[250, 330], [250, 280]] },
    { id: "bU2", mid: true, ph: "ID", use: ALL, pts: [[250, 280], [250, 80]] },
    { id: "bU3", ph: "PC", use: ["j"], pts: [[250, 80], [250, 40]] },
    { id: "bD1", mid: true, ph: "ID", use: NJ, pts: [[250, 330], [250, 390]] },
    { id: "bD2", mid: true, ph: "ID", use: ["R", "lw", "sw", "beq"], pts: [[250, 390], [250, 462]] },
    { id: "op", ph: "ID", use: ALL, pts: [[250, 80], [287, 80]] },
    { id: "rs", ph: "ID", use: NJ, pts: [[250, 280], [370, 280]] },
    { id: "rt1", mid: true, ph: "ID", use: NJ, pts: [[250, 330], [275, 330]] },
    { id: "rt2", ph: "ID", use: ["R", "sw", "beq"], pts: [[275, 330], [370, 330]] },
    { id: "rtm", ph: "ID", use: ["lw"], pts: [[275, 330], [275, 362], [288, 362]] },
    { id: "rd", ph: "ID", use: ["R"], pts: [[250, 390], [288, 390]] },
    { id: "imm1", mid: true, ph: "ID", use: NJ, pts: [[250, 462], [340, 462]] },
    { id: "imm2", ph: "ID", use: ["lw", "sw", "beq"], pts: [[340, 462], [383, 462]] },
    { id: "funct", ph: "ID", use: ["R"], pts: [[340, 462], [340, 512], [560, 512], [560, 455], [615, 455]] },
    { id: "rd1", ph: "ID", use: NJ, pts: [[470, 300], [590, 300]] },
    { id: "rd2a", mid: true, ph: "ID", use: ["R", "sw", "beq"], pts: [[470, 360], [500, 360]] },
    { id: "se", mid: true, ph: "ID", use: ["lw", "sw", "beq"], pts: [[457, 462], [490, 462]] },
    { id: "rd2b", ph: "EX", use: ["R", "beq"], pts: [[500, 360], [523, 360]] },
    { id: "se_alu", ph: "EX", use: ["lw", "sw"], pts: [[490, 462], [510, 462], [510, 390], [523, 390]] },
    { id: "alusrc_out", ph: "EX", use: NJ, pts: [[547, 375], [568, 375], [568, 360], [590, 360]] },
    { id: "actl", ph: "EX", use: NJ, pts: [[652, 439], [652, 380]] },
    { id: "alu_res", mid: true, ph: "EX", use: ["R", "lw", "sw"], pts: [[660, 330], [705, 330]] },
    { id: "zero", ph: "EX", use: ["beq"], pts: [[645, 280], [645, 230], [747, 230]] },
    { id: "addr", ph: "MEM", use: ["lw", "sw"], pts: [[705, 330], [725, 330]] },
    { id: "rd2c", ph: "MEM", use: ["sw"], pts: [[500, 360], [500, 430], [700, 430], [700, 395], [725, 395]] },
    { id: "dmem_out", ph: "MEM", use: ["lw"], pts: [[825, 345], [883, 345]] },
    { id: "byp", ph: "WB", use: ["R"], pts: [[705, 330], [705, 270], [850, 270], [850, 375], [883, 375]] },
    { id: "regdst_out", ph: "WB", use: ["R", "lw"], pts: [[312, 375], [370, 375]] },
    { id: "mtr_out", ph: "WB", use: ["R", "lw"], pts: [[907, 360], [940, 360], [940, 528], [355, 528], [355, 405], [370, 405]] },
    { id: "se_sl", ph: "PC", use: ["beq"], pts: [[490, 462], [490, 200], [522, 200]] },
    { id: "sl2_out", ph: "PC", use: ["beq"], pts: [[568, 200], [580, 200], [580, 182], [615, 182]] },
    { id: "p4b", ph: "PC", use: ["beq"], pts: [[600, 132], [600, 158], [615, 158]] },
    { id: "br", ph: "PC", use: ["beq"], pts: [[722, 214], [747, 214]] },
    { id: "and_out", ph: "PC", use: ["beq"], pts: [[773, 222], [790, 222], [790, 174]] },
    { id: "badd_out", ph: "PC", use: (r) => r.x.cls === "beq" && r.e.pcsrc === 1, pts: [[665, 170], [760, 170], [760, 162], [778, 162]] },
    { id: "p4c", ph: "PC", use: (r) => r.e.pcsrc !== 1 && r.e.c.jump !== 1, pts: [[600, 132], [778, 132]] },
    { id: "pcsrc_out", ph: "PC", use: (r) => r.e.c.jump !== 1, pts: [[802, 147], [850, 147], [850, 123], [878, 123]] },
    { id: "jf", ph: "PC", use: (r) => r.e.c.jump === 1, pts: [[250, 40], [297, 40]] },
    { id: "jsl_out", ph: "PC", use: (r) => r.e.c.jump === 1, pts: [[343, 40], [870, 40], [870, 97], [878, 97]] },
    { id: "jm_out", ph: "PC", use: ALL, pts: [[902, 110], [962, 110], [962, 18], [22, 18], [22, 330], [33, 330]] },
  ];
  // 元件在哪個階段工作、哪些指令用到
  const COMP_USE = {
    PC: ["IF", ALL], ADD4: ["IF", ALL], IM: ["IF", ALL], CTRL: ["ID", ALL], REGS: ["ID", NJ], SE: ["ID", ["lw", "sw", "beq"]],
    MUXB: ["EX", NJ], ALU: ["EX", NJ], ACTL: ["EX", NJ], DM: ["MEM", ["lw", "sw"]], MUXD: ["WB", ["R", "lw"]], MUXM: ["WB", ["R", "lw"]],
    SL2: ["PC", ["beq"]], BADD: ["PC", ["beq"]], AND: ["PC", ["beq"]], MUXP: ["PC", NJ], MUXJ: ["PC", ALL], JSL: ["PC", ["j"]],
  };
  const PHASES = ["IF", "ID", "EX", "MEM", "WB", "PC"];

  // 把線畫成一串小點 + 邊（最後一段帶箭頭）
  function wireParts(w, state, nodes, edges) {
    w.pts.forEach(([x, y], k) => nodes.push({ id: `${w.id}-${k}`, label: "", shape: "circle", r: 0.5, x, y, state: state === "muted" ? "muted" : "default" }));
    for (let k = 1; k < w.pts.length; k++)
      edges.push({ from: `${w.id}-${k - 1}`, to: `${w.id}-${k}`, state, directed: !w.mid && k === w.pts.length - 1 });   // mid：中途分岔的線段，不畫箭頭
  }

  // 依「目前階段、哪些用到、使用者故障」組出一個畫面
  function drawDatapath(opt) {
    const nodes = [], edges = [], labels = [];
    const ci = (ph) => PHASES.indexOf(ph);
    WIRES.forEach((w) => {
      let st = "default";
      if (opt.wireState) st = opt.wireState(w);
      wireParts(w, st, nodes, edges);
    });
    COMP.forEach((c) => {
      const n = { id: c.id, shape: "box", x: c.x, y: c.y, w: c.w, h: c.h, label: c.label, state: "default" };
      if (opt.compState) n.state = opt.compState(c);
      if (opt.muxSel && c.mux) n.label = opt.muxSel[c.id] ?? "";
      if (opt.sub && opt.sub[c.id] != null) n.sub = opt.sub[c.id];
      nodes.push(n);
      if (c.mux) labels.push({ id: "mn-" + c.id, x: c.x, y: c.y - c.h / 2 - 10, text: c.mux, cls: "", anchor: "middle" });
    });
    labels.push({ id: "k4", x: 112, y: 144, text: "4", cls: "", anchor: "end" });
    labels.push({ id: "kbr", x: 734, y: 201, text: "Branch", cls: "", anchor: "middle" });
    labels.push({ id: "kzero", x: 678, y: 243, text: "Zero", cls: "", anchor: "middle" });
    labels.push({ id: "kj", x: 600, y: 30, text: "前面接上 PC+4 的最高 4 位元 → 跳躍位址", cls: "", anchor: "middle" });
    (opt.labels || []).forEach((l) => labels.push(l));
    // 控制訊號面板
    const sigs = SIGS.concat("aluOp");
    labels.push({ id: "panel-t", x: 14, y: 548, text: "控制訊號", cls: "title", anchor: "start" });
    sigs.forEach((k, i) => {
      const v = opt.ctrl ? opt.ctrl[k] : null;
      let st = "ghost", lab = "";
      if (v != null) {
        lab = k === "aluOp" ? opStr(v) : sv(v);
        st = v === X ? "muted" : v === 1 ? "active" : "default";
        if (k === "aluOp" && v !== X) st = "default";
        if (opt.fault && opt.fault.sig === k) st = "removed";
      }
      nodes.push({ id: "sig-" + k, shape: "box", x: 130 + i * 100, y: 568, w: 56, h: 28, label: lab, sub: SIG_NAME[k], state: st });
    });
    return { nodes, edges, labels, ci };
  }

  // ---------- 動畫 ----------
  register("datapath-walk", function (root) {
    const player = new Player(root, {
      title: "Single-Cycle Datapath 單一週期資料路徑",
      width: W, height: H, wide: true, code: CODE,
      legend: [["compare", "這一步工作的元件"], ["active", "這一步傳遞的線／值為 1 的訊號／關鍵路徑"], ["visited", "已經用過"], ["muted", "這條指令用不到／don't care"], ["removed", "故障的訊號"]],
    });

    const instIn = ui.input(player, { value: "lw $t1,8($t0)", width: 150, placeholder: "指令" });
    const valIn = ui.input(player, { value: "100,7,42", width: 96, placeholder: "R[rs],R[rt],Mem" });
    ui.button(player, "執行", () => run());
    const EX = [["add", "add $t2,$t0,$t1", "12,5,0"], ["slt", "slt $t3,$s1,$s2", "-4,3,0"], ["lw", "lw $t1,8($t0)", "100,7,42"], ["sw", "sw $t1,-4($sp)", "200,9,0"],
      ["beq 跳", "beq $t0,$t1,3", "6,6,0"], ["beq 不跳", "beq $t0,$t1,-2", "6,9,0"], ["j", "j 0x00400100", "0,0,0"]];
    EX.forEach(([nm, s, v]) => ui.button(player, nm, () => { instIn.value = s; valIn.value = v; run(); }, "ghost"));
    let showDelay = false;
    const dBtn = ui.button(player, "延遲：關", () => { showDelay = !showDelay; dBtn.textContent = showDelay ? "延遲：開" : "延遲：關"; run(); }, "ghost");
    const delayIn = ui.input(player, { value: DEF_DELAY, width: 290, placeholder: "IM=250 REG=120 …" });
    ui.button(player, "延遲範例 2", () => { delayIn.value = delayIn.value === SIMPLE_DELAY ? DEF_DELAY : SIMPLE_DELAY; showDelay = true; dBtn.textContent = "延遲：開"; run(); }, "ghost");
    const faultIn = ui.input(player, { value: "", width: 130, placeholder: "故障，如 MemtoReg=0" });

    function fail(msg, input) {
      if (input) { input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700); }
      const f = drawDatapath({});
      player.load([Object.assign(f, { caption: iconHTML("alert") + " " + msg, line: null })], { autoplay: false });
    }

    function parseVals(s) {
      const p = s.split(/[\s,，]+/).filter(Boolean);
      if (p.length !== 3 || p.some((t) => !/^-?\d{1,6}$/.test(t))) return null;
      const v = p.map(Number);
      if (v.some((k) => k < -99999 || k > 99999)) return null;
      return { rs: v[0], rt: v[1], mem: v[2] };
    }
    function parseFault(s) {
      s = s.trim();
      if (!s) return { f: null };
      const m = s.match(/^([a-z]+)\s*=\s*([01])$/i);
      const k = m && SIGS.find((q) => SIG_NAME[q].toLowerCase() === m[1].toLowerCase());
      if (!k) return { err: `故障欄「${esc(s)}」看不懂。格式：訊號名稱=0 或 =1，訊號可用 ${SIGS.map((q) => SIG_NAME[q]).join("、")}；留空表示沒有故障。` };
      return { f: { sig: k, val: +m[2] } };
    }

    function run() {
      const x = parseInst(instIn.value);
      if (x.err) return fail(x.err, instIn);
      const vals = parseVals(valIn.value);
      if (!vals) return fail("數值欄要輸入三個整數（−99999～99999），用逗號隔開：R[rs], R[rt], 記憶體內容。例如 100,7,42。", valIn);
      const pf = parseFault(faultIn.value);
      if (pf.err) return fail(pf.err, faultIn);
      let dd = null;
      if (showDelay) {
        const pd = parseDelay(delayIn.value);
        if (pd.err) return fail(pd.err, delayIn);
        dd = pd.d;
      }
      player.load(build(x, vals, pf.f, dd));
    }

    function build(x, vals0, fault, dd) {
      const vals = Object.assign({}, vals0);
      const notes = [];
      if (x.rs === 0) { vals.rs = 0; }
      if (x.rt === 0) { vals.rt = 0; }
      if (x.cls !== "j" && x.rs === x.rt && x.rs !== 0 && vals.rs !== vals.rt) { vals.rt = vals.rs; notes.push(`rs 和 rt 是同一個暫存器，R[rt] 改用 ${vals.rs}`); }
      if (x.cls !== "j" && (x.rs === 0 || x.rt === 0)) notes.push("$zero 永遠是 0");
      const e = execute(x, vals, fault);
      const good = fault ? execute(x, vals, null) : e;
      const r = { x, e };
      const cls = x.cls;
      const used = (w) => (typeof w.use === "function" ? w.use(r) : w.use.includes(cls));
      const compUsed = (id) => COMP_USE[id][1].includes(cls) || (id === "REGS" && e.regWrite) || (id === "DM" && (e.memWrite || e.c.memRead === 1));
      const rec = new Recorder();
      const fz = fault ? `（故障：${SIG_NAME[fault.sig]} 卡在 ${fault.val}）` : "";
      const vs = (v) => (v == null ? "?" : String(v));
      const sub = {};
      const muxSel = {};
      let ctrl = null;
      const extra = [];

      function frame(phIdx, caption, line, o = {}) {
        const f = drawDatapath({
          wireState: (w) => {
            if (o.wireState) return o.wireState(w);
            if (!used(w)) return "muted";
            const k = PHASES.indexOf(w.ph);
            return k === phIdx ? "active" : k < phIdx ? "visited" : "default";
          },
          compState: (c) => {
            if (o.compState) return o.compState(c);
            const [ph] = COMP_USE[c.id];
            if (!compUsed(c.id)) return "muted";
            let k = PHASES.indexOf(ph);
            if (c.id === "PC" && phIdx === 5) k = 5;
            if (c.id === "REGS" && phIdx === 4 && e.regWrite) k = 4;
            if (c.id === "DM" && phIdx === 3) k = 3;
            return k === phIdx ? "compare" : k < phIdx ? "visited" : "default";
          },
          muxSel: Object.assign({}, muxSel), sub: Object.assign({}, o.sub || sub), ctrl, fault, labels: extra.slice(),
        });
        f.caption = caption; f.line = line;
        rec.push(f);
      }

      // 0：初始
      sub.PC = hex(PC0);
      frame(-1, `${iconHTML("play")} 指令 <code>${esc(x.text)}</code>，PC = ${hex(PC0)}${notes.length ? "（" + notes.join("；") + "）" : ""}${fz}。按播放看它在一個時脈週期內走過哪些元件。`, null);

      // 1：IF
      sub.IM = hex(e.inst); sub.ADD4 = hex(e.pc4);
      let fld;
      if (cls === "R") fld = `op=000000 rs=${rn(e.rs)} rt=${rn(e.rt)} rd=${rn(e.rd)} shamt=0 funct=${bin(e.funct, 6)}`;
      else if (cls === "j") fld = `op=${bin(e.op, 6)} address=${hex(e.inst & 0x03ffffff, 7)}`;
      else fld = `op=${bin(e.op, 6)} rs=${rn(e.rs)} rt=${rn(e.rt)} imm=${x.imm}`;
      frame(0, `<b>IF 取指令</b>：PC 送進指令記憶體讀出 ${hex(e.inst)}（${fld}）；同時另一個加法器算 PC + 4 = ${hex(e.pc4)}。指令記憶體只讀不寫，給位址就輸出，像組合邏輯一樣。`, L.fetch);

      // 2：ID
      ctrl = e.c;
      sub.CTRL = "op=" + bin(e.op, 6);
      const sigList = SIGS.map((k) => `${SIG_NAME[k]}=${sv(e.c[k])}`).join(" ") + ` ALUOp=${opStr(e.c.aluOp)}`;
      if (cls !== "j") sub.SE = hex(e.imm);
      if (cls === "j") {
        frame(1, `<b>ID 解碼</b>：控制單元看 op = 000010 認出 j，送出 Jump = 1；RegWrite、MemRead、MemWrite、Branch 都是 0（寫入致能與分支不能是 X）；RegDst、ALUSrc、MemtoReg、ALUOp 是 X（don't care），因為 j 不寫暫存器、不用 ALU 結果，那些 mux 選哪一路都沒差。暫存器檔照樣會讀出東西，只是沒有人用。${fz}`, L.ctrl.concat(L.fields));
      } else {
        sub.REGS = cls === "lw" ? `${rn(e.rs)}=${vs(e.a)}` : `${rn(e.rs)}=${vs(e.a)} ${rn(e.rt)}=${vs(e.b)}`;
        const why = cls === "R" ? "R-type：寫回 rd（RegDst=1）、第二運算元用 rt（ALUSrc=0）、寫回 ALU 結果（MemtoReg=0）"
          : cls === "lw" ? "lw：寫回 rt（RegDst=0）、第二運算元用立即值（ALUSrc=1）、寫回記憶體資料（MemtoReg=1）"
          : cls === "sw" ? "sw：用立即值算位址（ALUSrc=1）、MemWrite=1；不寫暫存器，所以 RegDst、MemtoReg 是 X"
          : "beq：ALU 做減法比較（ALUSrc=0、ALUOp=01），Branch=1；不寫暫存器，RegDst、MemtoReg 是 X";
        frame(1, `<b>ID 解碼與讀暫存器</b>：控制單元只看 op = ${bin(e.op, 6)}，送出 ${sigList}。${why}。同時讀出 ${rn(e.rs)} = ${vs(e.a)}、${rn(e.rt)} = ${vs(e.b)}${cls === "R" ? `；R-type 沒有立即值，符號延伸照樣把低 16 位元延伸成 ${hex(e.imm)}，${e.c.aluSrc === 1 ? "而 ALUSrc = 1 會把它送進 ALU" : "只是不會被選用"}` : `，立即值符號延伸成 ${hex(e.imm)}（${e.imm}）`}。${fz}`, L.fields.concat(L.ctrl, L.read));
      }

      // 3：EX
      if (cls !== "j") {
        muxSel.MUXB = sv(e.c.aluSrc === X ? 0 : e.c.aluSrc);
        sub.ACTL = e.actl >= 0 ? bin(e.actl, 4) + " " + ALU_NAME[e.actl] : "無效";
        if (cls === "beq") extra.push({ id: "v-zero", x: 710, y: 243, text: `=${e.zero}`, cls: "", anchor: "middle" });
        else extra.push({ id: "v-res", x: 683, y: 320, text: vs(e.res), cls: "", anchor: "middle" });
        const bsrc = e.c.aluSrc === 1 ? `立即值 ${e.imm}` : `${rn(e.rt)} = ${vs(e.b)}`;
        const actlWhy = e.c.aluOp === 2 ? `ALUOp = 10，看 funct = ${bin(e.funct, 6)} → ${sub.ACTL}` : e.c.aluOp === 1 ? "ALUOp = 01 → 0110 sub（beq 用相減判斷相等）" : "ALUOp = 00 → 0010 add（算位址）";
        const resWhy = cls === "beq" ? `，Zero = ${e.zero}（${e.zero ? "相等" : "不相等"}）` : cls === "lw" || cls === "sw" ? "（記憶體位址）" : "";
        frame(2, `<b>EX 運算</b>：ALUSrc = ${sv(e.c.aluSrc)}，mux 選${bsrc}當第二運算元；ALU control：${actlWhy}。ALU 算出 ${vs(e.a)} ${ALU_NAME[e.actl] || "?"} ${vs(e.aluB)} = ${vs(e.res)}${resWhy}。`, L.alu);
      }

      // 4：MEM
      if (cls !== "j") {
        let cap;
        if (e.c.memRead === 1 && e.memWrite) cap = `MemRead 與 MemWrite 都是 1：讀出位址 ${vs(e.res)} 的內容 ${vs(e.rdata)}，又把 ${vs(e.b)} 寫進去。`;
        else if (e.c.memRead === 1) { sub.DM = `讀 ${vs(e.rdata)}`; cap = `MemRead = 1：用 ALU 算出的位址 ${vs(e.res)} 讀資料記憶體，得到 ${vs(e.rdata)}${cls !== "lw" ? "（多讀一次，結果沒人用，功能上不出錯）" : ""}。`; }
        else if (e.memWrite) { sub.DM = `寫 ${vs(e.b)}`; cap = `MemWrite = 1：把 ${cls === "sw" ? rn(e.rt) + " 的值 " : ""}${vs(e.b)} 寫進位址 ${vs(e.res)}${cls === "sw" ? "（寫入在時脈邊緣生效）" : "，這條指令本來不該寫記憶體！"}。`; }
        else cap = `MemRead = 0、MemWrite = 0：${cls === "R" ? "R-type" : "beq"} 不碰資料記憶體，這一段在單週期裡只是讓訊號「路過」，但時脈週期還是要算到最慢的 lw。`;
        if (e.memWrite) sub.DM = `寫 ${vs(e.b)}`;
        frame(3, `<b>MEM 存取記憶體</b>：${cap}`, e.c.memRead === 1 ? L.memR : e.memWrite ? L.memW : L.memR.concat(L.memW));
      }

      // 5：WB
      if (cls !== "j") {
        muxSel.MUXD = e.c.regDst === X ? "X" : sv(e.c.regDst);
        muxSel.MUXM = e.c.memtoReg === X ? "X" : sv(e.c.memtoReg);
        let cap;
        if (e.regWrite) {
          sub.REGS = `${rn(e.regWrite.reg)} ← ${vs(e.regWrite.val)}`;
          extra.push({ id: "v-wb", x: 650, y: 519, text: `寫回 ${rn(e.regWrite.reg)} ← ${vs(e.regWrite.val)}`, cls: "", anchor: "middle" });
          cap = `RegDst = ${sv(e.c.regDst)} → 目的暫存器是 ${e.c.regDst === 1 ? "rd" : "rt"} = ${rn(e.wreg)}；MemtoReg = ${sv(e.c.memtoReg)} → 寫回${e.c.memtoReg === 1 ? "記憶體讀出的資料" : " ALU 結果"} ${e.wdata == null ? "?（MemRead = 0，記憶體沒有讀，輸出是不確定的值）" : vs(e.wdata)}；RegWrite = 1，時脈邊緣寫入 ${rn(e.wreg)} ← ${vs(e.wdata)}。`;
        } else if (e.c.regWrite === 1) cap = `RegWrite = 1，但目的暫存器是 $zero（RegDst 選到的欄位 = 0），寫入被忽略。`;
        else cap = `RegWrite = 0：${cls} 不寫暫存器，所以 RegDst、MemtoReg 選哪一路都沒差（X）。注意 RegWrite 本身不能是 X，否則可能亂寫暫存器。`;
        frame(4, `<b>WB 寫回</b>：${cap}`, L.wb);
      }

      // 6：PC
      muxSel.MUXJ = sv(e.c.jump === 1 ? 1 : 0);
      if (cls !== "j") muxSel.MUXP = String(e.pcsrc);
      if (cls === "beq") sub.BADD = hex(e.btarget);
      sub.PC = hex(e.npc);
      extra.push({ id: "v-npc", x: 500, y: 9, text: `下一個 PC = ${hex(e.npc)}`, cls: "", anchor: "middle" });
      let pcap;
      if (cls === "j") pcap = `跳躍位址 = PC+4 的最高 4 位元 ∥ address × 4 = ${hex(e.jtarget)}；Jump = ${sv(e.c.jump)}，Jump mux 選${e.c.jump === 1 ? "跳躍位址" : " PCSrc 那一路（PC+4）"}，時脈邊緣寫進 PC。`;
      else if (cls === "beq") pcap = `分支目標 = (PC+4) + imm × 4 = ${hex(e.pc4)} + ${e.imm * 4} = ${hex(e.btarget)}。PCSrc = Branch AND Zero = ${e.c.branch === 1 ? 1 : 0} AND ${e.zero} = ${e.pcsrc}，${e.pcsrc ? "選分支目標（跳）" : "選 PC+4（不跳）"}；Jump = ${sv(e.c.jump)}。`;
      else pcap = `Branch = ${sv(e.c.branch)}${e.c.branch === 1 ? `，Zero = ${e.zero} → PCSrc = ${e.pcsrc}` : " → PCSrc = 0"}、Jump = ${sv(e.c.jump)}，下一個 PC = ${e.pcsrc || e.c.jump === 1 ? hex(e.npc) + "（被故障帶走了！）" : "PC + 4 = " + hex(e.pc4)}。`;
      frame(5, `<b>更新 PC</b>：${pcap}所有狀態元件（PC、暫存器檔、資料記憶體）在同一個時脈邊緣更新，這條指令就結束了。`, L.pc);

      // 7：總結
      const ctlTxt = SIGS.map((k) => `${SIG_NAME[k]}=${sv(e.c[k])}`).join("、") + `、ALUOp=${opStr(e.c.aluOp)}`;
      let sum = `<b>總結</b>：<code>${esc(x.text)}</code> 的控制訊號 ${ctlTxt}。`;
      if (fault) {
        const diffs = [];
        const ws = (o) => (o ? `${rn(o.reg)} ← ${vs(o.val)}` : "不寫");
        const ms = (o) => (o ? `Mem[${vs(o.addr)}] ← ${vs(o.val)}` : "不寫");
        if (ws(e.regWrite) !== ws(good.regWrite)) diffs.push(`暫存器：正常 ${ws(good.regWrite)}，故障後 ${ws(e.regWrite)}`);
        if (ms(e.memWrite) !== ms(good.memWrite)) diffs.push(`記憶體：正常 ${ms(good.memWrite)}，故障後 ${ms(e.memWrite)}`);
        if (e.npc !== good.npc) diffs.push(`下一個 PC：正常 ${hex(good.npc)}，故障後 ${hex(e.npc)}`);
        const gv = good.c[fault.sig];
        const reason = gv === X ? `這條指令的 ${SIG_NAME[fault.sig]} 本來就是 X` : gv === fault.val ? `這條指令的 ${SIG_NAME[fault.sig]} 本來就是 ${fault.val}` : `${SIG_NAME[fault.sig]} 本來應該是 ${gv}`;
        sum += diffs.length ? ` <span class="warn">${iconHTML("alert")} 故障造成錯誤（${reason}）：${diffs.join("；")}。</span>`
          : ` ${iconHTML("check-circle")} 故障沒有影響這條指令的結果（${reason}${gv !== X && gv !== fault.val ? "，但這組資料剛好遮蔽了錯誤，換一組值試試" : ""}）。`;
      } else sum += " 全部在一個時脈週期內完成，所以 CPI = 1。";
      frame(6, sum, null);

      // 8：延遲
      if (dd) {
        const g = delayDag(dd, cls);
        const onPath = new Set(g.path);
        const pathComp = new Set(g.path.map((k) => DAG_COMP[k]));
        const pathWire = new Set();
        for (let k = 1; k < g.path.length; k++) (DAG_WIRE[g.path[k - 1] + ">" + g.path[k]] || []).forEach((w) => pathWire.add(w));
        const tsub = {};
        const POS = { MUXD: [314, 414, "start"], MUXB: [549, 414, "start"], MUXM: [881, 400, "end"], MUXP: [804, 186, "start"], MUXJ: [904, 150, "start"], JSL: [390, 52, "start"] };
        const tlab = [];
        Object.keys(g.t).forEach((k) => {
          const c = DAG_COMP[k];
          if (k === "pc" || k === "pcw" || k === "wr" || (!compUsed(c) && !onPath.has(k))) return;   // 這條指令用不到的元件不標時間
          if (POS[c]) tlab.push({ id: "t-" + c, x: POS[c][0], y: POS[c][1], text: `t=${g.t[k]}`, cls: "", anchor: POS[c][2] });
          else tsub[c] = `t=${g.t[k]}`;
        });
        extra.length = 0; extra.push(...tlab, { id: "v-npc", x: 500, y: 9, text: `${esc(x.name)} 需要 ${g.total} ps`, cls: "", anchor: "middle" });
        if (g.t.wr != null) tsub.REGS = `讀 ${g.t.regs}／寫 ${g.t.wr}`;
        tsub.PC = `寫入 t=${g.t.pcw}`;
        const terms = g.path.filter((k) => g.dl[k] > 0).map((k) => `${g.dl[k]}（${DAG_LABEL[k]}）`);
        const others = ALL.map((c) => [c, delayDag(dd, c).total]);
        const worst = others.reduce((a, b) => (b[1] > a[1] ? b : a));
        const dline = cls === "R" ? L.dR : cls === "lw" ? L.dLW : cls === "sw" ? L.dSW : cls === "beq" ? L.dBEQ : L.dJ;
        frame(7, `<b>延遲與關鍵路徑</b>：元件下方是輸出穩定的時間 t（ps）。<code>${esc(x.name)}</code> 的關鍵路徑（橘色）：${terms.join(" + ") || "0"} = <b>${g.total} ps</b>。五類指令分別是 ${others.map(([c, t]) => `${c === "R" ? "R-type" : c} ${t}`).join("、")}，單週期的時脈週期要取最大值 ${worst[1]} ps（${worst[0] === "R" ? "R-type" : worst[0]}），所以這條指令${g.total < worst[1] ? `實際也要等 ${worst[1]} ps，浪費 ${worst[1] - g.total} ps` : "就是決定時脈的那一條"}。<br>延遲設定（ps）：${DKEYS.map((k) => `${DNAME[k]} ${dd[k]}`).join("、")}。`,
          L.delay.concat(L.dCommon, [dline]), {
            sub: tsub,
            wireState: (w) => (pathWire.has(w.id) ? "active" : used(w) ? "visited" : "muted"),
            compState: (c) => (pathComp.has(c.id) ? "active" : compUsed(c.id) || (c.id === "AND" && onPath.has("mxP") && cls === "beq") ? "visited" : "muted"),
          });
      }
      return rec.frames;
    }

    const demo = build(parseInst("lw $t1,8($t0)"), { rs: 100, rt: 7, mem: 42 }, null, null);
    player.load(demo, { autoplay: false });
  });

  // ---------- 靜態圖 ----------
  // 圖 1：狀態元件與組合元件、時脈邊緣之間的時間
  figure("single-cycle-datapath-elements", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "t1", x: 20, y: 22, text: "(a) 狀態元件：有記憶，只在時脈邊緣更新", cls: "title", anchor: "start" });
    [["PC", 70, 60], ["指令記憶體", 210, 100], ["暫存器檔", 360, 90], ["資料記憶體", 510, 100]].forEach(([t, x, w], i) =>
      nodes.push({ id: "s" + i, shape: "box", x, y: 62, w, h: 40, label: t, state: "active" }));
    labels.push({ id: "t1n", x: 20, y: 96, text: "指令記憶體在單週期裡只讀不寫，給位址就輸出，可以當成組合邏輯", cls: "", anchor: "start" });
    labels.push({ id: "t2", x: 20, y: 118, text: "(b) 組合元件：輸出只由目前的輸入決定，沒有時脈", cls: "title", anchor: "start" });
    [["ALU", 70, 60], ["加法器", 170, 70], ["多工器", 280, 70], ["符號延伸", 400, 90], ["左移 2", 520, 70]].forEach(([t, x, w], i) =>
      nodes.push({ id: "c" + i, shape: "box", x, y: 158, w, h: 40, label: t, state: "compare" }));
    labels.push({ id: "t3", x: 20, y: 214, text: "(c) 一個時脈週期：狀態元件 → 組合邏輯 → 狀態元件", cls: "title", anchor: "start" });
    nodes.push({ id: "ff1", shape: "box", x: 60, y: 262, w: 70, h: 40, label: "暫存器", state: "active" });
    nodes.push({ id: "cq", shape: "box", x: 175, y: 262, w: 110, h: 34, label: "clk-to-q", state: "default" });
    nodes.push({ id: "cl", shape: "box", x: 345, y: 262, w: 200, h: 34, label: "組合邏輯（最長路徑）", state: "compare" });
    nodes.push({ id: "su", shape: "box", x: 510, y: 262, w: 100, h: 34, label: "setup", state: "default" });
    nodes.push({ id: "ff2", shape: "box", x: 620, y: 262, w: 70, h: 40, label: "暫存器", state: "active" });
    [["ff1", "cq"], ["cq", "cl"], ["cl", "su"], ["su", "ff2"]].forEach(([a, b]) => edges.push({ from: a, to: b, directed: true }));
    labels.push({ id: "t4", x: 345, y: 300, text: "時脈週期 ≥ clk-to-q + 最長組合延遲 + setup", cls: "strong", anchor: "middle" });
    return { width: 720, height: 320, nodes, edges, labels };
  });

  // 圖 2：完整的單一週期資料路徑（元件、多工器與控制訊號名稱）
  figure("single-cycle-datapath-full", () => {
    const f = drawDatapath({ compState: (c) => (c.mux ? "active" : c.id === "CTRL" || c.id === "ACTL" ? "compare" : "default"), wireState: () => "default",
      labels: [
        { id: "f-im", x: 165, y: 258, text: "指令 [31:0]", cls: "", anchor: "middle" },
        { id: "f-rs", x: 312, y: 272, text: "rs [25:21]", cls: "", anchor: "middle" },
        { id: "f-rt", x: 330, y: 322, text: "rt [20:16]", cls: "", anchor: "middle" },
        { id: "f-rd", x: 205, y: 398, text: "rd [15:11]", cls: "", anchor: "end" },
        { id: "f-im16", x: 300, y: 454, text: "imm [15:0]", cls: "", anchor: "middle" },
        { id: "f-fn", x: 450, y: 503, text: "funct [5:0]", cls: "", anchor: "middle" },
        { id: "f-op", x: 268, y: 70, text: "op", cls: "", anchor: "middle" },
        { id: "f-j", x: 205, y: 40, text: "[25:0]", cls: "", anchor: "end" },
      ] });
    return { width: W, height: 540, nodes: f.nodes.filter((n) => !n.id.startsWith("sig-")), edges: f.edges, labels: f.labels.filter((l) => l.id !== "panel-t") };
  });

  // 圖 3：各類指令實際用到的時間，時脈週期由 lw 決定
  figure("single-cycle-datapath-delays", () => {
    const nodes = [], edges = [], labels = [];
    const D = { IF: 250, REG: 150, ALU: 200, MEM: 300, WB: 100 };
    const rows = [["lw", ["IF", "REG", "ALU", "MEM", "WB"]], ["sw", ["IF", "REG", "ALU", "MEM"]], ["R-type", ["IF", "REG", "ALU", "WB"]], ["beq", ["IF", "REG", "ALU"]], ["j", ["IF"]]];
    const x0 = 90, sc = 0.58, NM = { IF: "取指令", REG: "讀暫存器", ALU: "ALU", MEM: "記憶體", WB: "寫回" }, ST = { IF: "compare", REG: "visited", ALU: "active", MEM: "new", WB: "found" };
    rows.forEach(([nm, segs], r) => {
      const y = 40 + r * 52;
      labels.push({ id: "n" + r, x: x0 - 12, y, text: nm, cls: "strong", anchor: "end" });
      let x = x0, tot = 0;
      segs.forEach((s, k) => {
        const w = D[s] * sc;
        nodes.push({ id: `b${r}-${k}`, shape: "box", x: x + w / 2, y, w: w - 2, h: 32, label: NM[s], state: ST[s] });
        x += w; tot += D[s];
      });
      const gw = x0 + 1000 * sc - x - 2;
      if (tot < 1000) nodes.push({ id: `w${r}`, shape: "box", x: (x + x0 + 1000 * sc) / 2, y, w: gw, h: 32, label: gw > 80 ? `閒置 ${1000 - tot}` : "", state: "ghost" });
      labels.push({ id: "t" + r, x: x0 + 1000 * sc + 12, y, text: `${tot} ps`, cls: "", anchor: "start" });
    });
    nodes.push({ id: "cy0", label: "", shape: "circle", r: 0.5, x: x0 + 1000 * sc, y: 14, state: "muted" });
    nodes.push({ id: "cy1", label: "", shape: "circle", r: 0.5, x: x0 + 1000 * sc, y: 266, state: "muted" });
    edges.push({ from: "cy0", to: "cy1", dashed: true, state: "removed" });
    labels.push({ id: "cyc", x: 745, y: 284, text: "時脈週期 = 最慢的 lw = 1000 ps，每條指令都要等滿", cls: "warn", anchor: "end" });
    return { width: 760, height: 300, nodes, edges, labels };
  });

  // 圖 4：同一段程式在單週期與多週期的時間軸
  figure("single-cycle-datapath-multicycle", () => {
    const nodes = [], labels = [];
    const sc = 0.17, x0 = 110;
    const prog = [["lw", 1000, 5], ["add", 700, 4], ["beq", 600, 3]];
    labels.push({ id: "a", x: x0 - 10, y: 50, text: "單週期", cls: "strong", anchor: "end" });
    labels.push({ id: "b", x: x0 - 10, y: 120, text: "多週期", cls: "strong", anchor: "end" });
    let x = x0;
    prog.forEach(([nm, used], i) => {
      const w = 1000 * sc;
      nodes.push({ id: "s" + i, shape: "box", x: x + w / 2, y: 50, w: w - 3, h: 34, label: `${nm}（用 ${used}）`, state: i % 2 ? "visited" : "compare" });
      x += w;
    });
    labels.push({ id: "at", x: x + 8, y: 50, text: "3 × 1000 = 3000 ps", cls: "", anchor: "start" });
    x = x0;
    prog.forEach(([nm, , cyc], i) => {
      for (let k = 0; k < cyc; k++) {
        const w = 300 * sc;
        nodes.push({ id: `m${i}-${k}`, shape: "box", x: x + w / 2, y: 120, w: w - 3, h: 34, label: k === 0 ? nm : "", state: i % 2 ? "visited" : "compare" });
        x += w;
      }
    });
    labels.push({ id: "bt", x: x + 8, y: 120, text: "12 × 300 = 3600 ps", cls: "", anchor: "start" });
    labels.push({ id: "n1", x: x0, y: 168, text: "多週期：時脈 = 最慢的一步 300 ps，lw 5 步、R-type 4 步、beq 3 步", cls: "", anchor: "start" });
    labels.push({ id: "n2", x: x0, y: 192, text: "這組延遲下各步不平衡（250／150／200／300／100），多週期反而比較慢", cls: "warn", anchor: "start" });
    return { width: 880, height: 210, nodes, edges: [], labels };
  });
})();
