/* =====================================================================
   ISA Design: RISC vs CISC（指令集架構設計）主題的圖與動畫
   - isa-four-arch : 輸入一個運算式，逐步產生 stack／accumulator／register-memory／load-store
                     四種架構的指令序列，同時模擬執行（堆疊、ACC、暫存器、記憶體），
                     最後並列比較指令數、資料記憶體存取次數、程式大小
   - 靜態圖：ISA 的位置、四種架構的運算元位置、固定與變動長度、micro-op、endianness
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/computer-organization/isa-design.c 原封不動取出（.work/build_js.py 產生）
  const CODE = [
      "/* ---------- 1. Stack（0-address）：運算元都在堆疊頂端 ---------- */",
      "void genStack(Prog *p, const Node *n) {",
      "  if (!n->op) {                                     /* 變數：從記憶體推上堆疊 */",
      "    emit(p, 1, OPC + ADDR, \"PUSH %c\", n->var);",
      "    return;",
      "  }",
      "  genStack(p, n->l);                                /* 後序：先左運算元 */",
      "  genStack(p, n->r);                                /* 再右運算元 */",
      "  emit(p, 0, OPC, \"%s\", opName(n->op));             /* 彈出兩個、算完推回：不碰記憶體 */",
      "}",
      "",
      "/* ---------- 2. Accumulator（1-address）：一個運算元固定是 ACC ---------- */",
      "void genAcc(Prog *p, const Node *n) {",
      "  if (!n->op) {                                     /* 變數：載入 ACC */",
      "    emit(p, 1, OPC + ADDR, \"LOAD %c\", n->var);",
      "    return;",
      "  }",
      "  if (!n->r->op) {                                  /* 右邊是變數：ACC op M[右] */",
      "    genAcc(p, n->l);",
      "    emit(p, 1, OPC + ADDR, \"%s %c\", opName(n->op), n->r->var);",
      "  } else if (!n->l->op && n->op != '-') {           /* 左邊是變數且可交換：先算右邊 */",
      "    genAcc(p, n->r);",
      "    emit(p, 1, OPC + ADDR, \"%s %c\", opName(n->op), n->l->var);",
      "  } else {                                          /* 兩邊都是運算式：ACC 只有一個 */",
      "    int t = ++p->temps;",
      "    genAcc(p, n->r);",
      "    emit(p, 1, OPC + ADDR, \"STORE T%d\", t);         /* 右邊的結果先存到記憶體 */",
      "    genAcc(p, n->l);",
      "    emit(p, 1, OPC + ADDR, \"%s T%d\", opName(n->op), t);",
      "  }",
      "}",
      "",
      "/* ---------- 3. Register-memory（2-address）：ALU 指令可以有一個記憶體運算元 ---------- */",
      "void genRegMem(Prog *p, const Node *n, int k) {     /* 結果放在 Rk */",
      "  if (!n->op) {",
      "    emit(p, 1, OPC + REG + ADDR, \"LOAD R%d, %c\", k, n->var);  /* 變數：載入 Rk */",
      "    return;",
      "  }",
      "  if (!n->r->op) {                                  /* 右邊是變數：Rk ← Rk op M[右] */",
      "    genRegMem(p, n->l, k);",
      "    emit(p, 1, OPC + REG + ADDR, \"%s R%d, %c\", opName(n->op), k, n->r->var);",
      "  } else if (!n->l->op && n->op != '-') {           /* 左邊是變數且可交換 */",
      "    genRegMem(p, n->r, k);",
      "    emit(p, 1, OPC + REG + ADDR, \"%s R%d, %c\", opName(n->op), k, n->l->var);",
      "  } else {                                          /* 兩邊都是運算式：多用一個暫存器 */",
      "    genRegMem(p, n->l, k);",
      "    genRegMem(p, n->r, k + 1);",
      "    emit(p, 0, OPC + 2 * REG, \"%s R%d, R%d\", opName(n->op), k, k + 1);",
      "  }",
      "}",
      "",
      "/* ---------- 4. Load-store（3-address）：只有 LOAD / STORE 碰記憶體 ---------- */",
      "void genLoadStore(Prog *p, const Node *n, int k) {  /* 結果放在 Rk */",
      "  if (!n->op) {",
      "    emit(p, 1, OPC + REG + ADDR, \"LOAD R%d, %c\", k, n->var);  /* 只有 LOAD 能讀記憶體 */",
      "    return;",
      "  }",
      "  genLoadStore(p, n->l, k);",
      "  genLoadStore(p, n->r, k + 1);",
      "  emit(p, 0, OPC + 3 * REG, \"%s R%d, R%d, R%d\", opName(n->op), k, k, k + 1);",
      "}",
      "",
      "/* 四種架構各自產生「dest = expr」 */",
      "void compileAll(char dest, const Node *root, Prog prog[4]) {",
      "  memset(prog, 0, 4 * sizeof(Prog));",
      "  genStack(&prog[0], root);",
      "  emit(&prog[0], 1, OPC + ADDR, \"POP %c\", dest);",
      "  genAcc(&prog[1], root);",
      "  emit(&prog[1], 1, OPC + ADDR, \"STORE %c\", dest);",
      "  genRegMem(&prog[2], root, 1);",
      "  emit(&prog[2], 1, OPC + REG + ADDR, \"STORE R1, %c\", dest);",
      "  genLoadStore(&prog[3], root, 1);",
      "  emit(&prog[3], 1, OPC + REG + ADDR, \"STORE R1, %c\", dest);",
      "}"
  ];
  const ln = (s, after) => CODE.findIndex((l, i) => i >= (after || 0) && l.includes(s)) + 1;

  // 編碼假設（和 C 程式相同）：opcode 8 bits、位址 16 bits、暫存器編號 4 bits、資料 32 bits
  const OPC = 8, ADDR = 16, REG = 4, WORD = 32;
  const OPN = { "+": "ADD", "-": "SUB", "*": "MUL" };
  const SYM = { "+": "+", "-": "−", "*": "×" };
  const ARCH = [
    { name: "Stack", tone: "g1", sub: "0 位址：運算元在堆疊" },
    { name: "Accumulator", tone: "g2", sub: "1 位址：一個固定是 ACC" },
    { name: "Register-Memory", tone: "g3", sub: "2 位址：可一個在記憶體" },
    { name: "Load-Store", tone: "g4", sub: "3 位址：只能用暫存器" },
  ];

  /* ---------- 運算式剖析（含驗證） ---------- */
  function parse(raw) {
    const s0 = String(raw).replace(/\s+/g, "").replace(/×/g, "*").replace(/[−–]/g, "-").replace(/＝/g, "=").toUpperCase();
    const m = /^([A-Z])=(.+)$/.exec(s0);
    if (!m) throw new Error("格式是「目的變數 = 運算式」，目的變數是一個大寫字母，例如 D = (A + B) * C。");
    if (/[^A-Z+\-*()]/.test(m[2])) throw new Error("運算式只能有單一字母的變數 A～Z、運算子 + − × 和括號（不支援數字和除法）。");
    const s = m[2];
    let i = 0, ops = 0;
    const vars = [];
    function factor() {
      if (s[i] === "(") {
        i++;
        const n = expr();
        if (s[i] !== ")") throw new Error("括號沒有成對：少了「)」。");
        i++;
        return n;
      }
      if (/[A-Z]/.test(s[i] || "")) {
        const v = s[i++];
        if (/[A-Z(]/.test(s[i] || "")) throw new Error(`「${v}」後面少了運算子：變數只能是單一字母，兩個運算元之間要有 + − ×。`);
        if (!vars.includes(v)) vars.push(v);
        return { op: null, v };
      }
      throw new Error(i >= s.length ? "運算式不完整：運算子後面少了運算元。" : `第 ${i + 1} 個字元「${s[i]}」的位置應該是變數或「(」。`);
    }
    function term() {
      let n = factor();
      while (s[i] === "*") { i++; ops++; n = { op: "*", l: n, r: factor() }; }
      return n;
    }
    function expr() {
      let n = term();
      while (s[i] === "+" || s[i] === "-") { const op = s[i++]; ops++; n = { op, l: n, r: term() }; }
      return n;
    }
    const root = expr();
    if (i < s.length) throw new Error(s[i] === ")" ? "括號沒有成對：多了「)」。" : `第 ${i + 1} 個字元「${s[i]}」放錯位置。`);
    if (ops === 0) throw new Error("至少要有一個運算子，例如 C = A + B。");
    if (ops > 3) throw new Error(`這裡有 ${ops} 個運算子；為了讓四種架構的指令都放得下，最多 3 個。`);
    if (vars.length > 4) throw new Error(`右邊用了 ${vars.length} 個不同的變數，最多 4 個。`);
    return { dest: m[1], root, vars };
  }
  const show = (n) => (n.op ? `(${show(n.l)} ${SYM[n.op]} ${show(n.r)})` : n.v);
  const showTop = (n) => (n.op ? `${show(n.l)} ${SYM[n.op]} ${show(n.r)}` : n.v);

  /* ---------- 四種架構的程式產生（和 C 程式同樣的規則） ----------
     每道指令：{ text, mem, bits, line, why, x }，x 是執行用的語意 */
  function compileAll(P) {
    const L = {
      st: ln("void genStack("), stPush: ln('"PUSH %c"'), stOp: ln('emit(p, 0, OPC, "%s"'),
      acc: ln("void genAcc("), accLoad: ln('"LOAD %c"'), accR: ln('"%s %c", opName(n->op), n->r->var'),
      accL: ln('"%s %c", opName(n->op), n->l->var'), accSt: ln('"STORE T%d"'), accOpT: ln('"%s T%d"'),
      rm: ln("void genRegMem("), rmLoad: ln("/* 變數：載入 Rk */"), rmR: ln('"%s R%d, %c", opName(n->op), k, n->r->var'),
      rmL: ln('"%s R%d, %c", opName(n->op), k, n->l->var'), rmRR: ln('"%s R%d, R%d", opName'),
      ls: ln("void genLoadStore("), lsLoad: ln("/* 只有 LOAD 能讀記憶體 */"), lsOp: ln('"%s R%d, R%d, R%d"'),
      pop: ln('"POP %c", dest'), accDest: ln('"STORE %c", dest'), rmDest: ln('"STORE R1, %c", dest'),
    };
    L.lsDest = ln('"STORE R1, %c", dest', L.rmDest);
    const progs = [[], [], [], []];
    const emit = (a, o) => progs[a].push(o);
    const comm = (op) => op !== "-";

    (function genStack(n) {
      if (!n.op) {
        emit(0, { text: `PUSH ${n.v}`, mem: 1, bits: OPC + ADDR, line: L.stPush, x: { k: "push", v: n.v },
          why: `${n.v} 是變數（葉節點）：PUSH 只需要寫出記憶體位址` });
        return;
      }
      genStack(n.l);
      genStack(n.r);
      emit(0, { text: OPN[n.op], mem: 0, bits: OPC, line: L.stOp, x: { k: "op", op: n.op },
        why: `${show(n)} 的左右兩邊都已經算好、放在堆疊頂端（後序：先左、再右、最後運算子）：${OPN[n.op]} 的運算元位置是隱含的，指令只有 opcode` });
    })(P.root);
    emit(0, { text: `POP ${P.dest}`, mem: 1, bits: OPC + ADDR, line: L.pop, x: { k: "pop", v: P.dest },
      why: `整個運算式的結果留在堆疊頂端，POP ${P.dest} 把它寫回記憶體` });

    let temps = 0;
    (function genAcc(n) {
      if (!n.op) {
        emit(1, { text: `LOAD ${n.v}`, mem: 1, bits: OPC + ADDR, line: L.accLoad, x: { k: "aload", v: n.v },
          why: `要從變數 ${n.v} 開始算：先把它載入唯一的 ACC` });
        return;
      }
      if (!n.r.op) {
        genAcc(n.l);
        emit(1, { text: `${OPN[n.op]} ${n.r.v}`, mem: 1, bits: OPC + ADDR, line: L.accR, x: { k: "aop", op: n.op, v: n.r.v },
          why: `${show(n)} 的右邊 ${n.r.v} 是變數：ACC 已經是左邊的值，直接 ACC ← ACC ${SYM[n.op]} M[${n.r.v}]` });
      } else if (!n.l.op && comm(n.op)) {
        genAcc(n.r);
        emit(1, { text: `${OPN[n.op]} ${n.l.v}`, mem: 1, bits: OPC + ADDR, line: L.accL, x: { k: "aop", op: n.op, v: n.l.v },
          why: `${show(n)} 的左邊 ${n.l.v} 是變數而且 ${SYM[n.op]} 可以交換：先算右邊，再 ACC ← ACC ${SYM[n.op]} M[${n.l.v}]，不必暫存` });
      } else {
        const t = "T" + ++temps;
        genAcc(n.r);
        emit(1, { text: `STORE ${t}`, mem: 1, bits: OPC + ADDR, line: L.accSt, x: { k: "astore", v: t },
          why: `${show(n)} 的${n.l.op ? "兩邊都是運算式" : `左邊 ${n.l.v} 是變數，但 − 不能交換`}，ACC 只放得下一個中間結果：先把右邊 ${show(n.r)} 存到記憶體的暫存位置 ${t}` });
        genAcc(n.l);
        emit(1, { text: `${OPN[n.op]} ${t}`, mem: 1, bits: OPC + ADDR, line: L.accOpT, x: { k: "aop", op: n.op, v: t },
          why: `ACC 現在是左邊 ${show(n.l)}：把暫存在 ${t} 的右邊讀回來，ACC ← ACC ${SYM[n.op]} M[${t}]` });
      }
    })(P.root);
    emit(1, { text: `STORE ${P.dest}`, mem: 1, bits: OPC + ADDR, line: L.accDest, x: { k: "astore", v: P.dest },
      why: `結果在 ACC，STORE ${P.dest} 寫回記憶體` });

    (function genRegMem(n, k) {
      if (!n.op) {
        emit(2, { text: `LOAD R${k}, ${n.v}`, mem: 1, bits: OPC + REG + ADDR, line: L.rmLoad, x: { k: "rload", r: k, v: n.v },
          why: `這個子運算式的結果要放在 R${k}，先把變數 ${n.v} 載入 R${k}` });
        return;
      }
      if (!n.r.op) {
        genRegMem(n.l, k);
        emit(2, { text: `${OPN[n.op]} R${k}, ${n.r.v}`, mem: 1, bits: OPC + REG + ADDR, line: L.rmR, x: { k: "rmop", op: n.op, r: k, v: n.r.v },
          why: `${show(n)} 的右邊 ${n.r.v} 是變數：ALU 指令可以直接讀記憶體，R${k} ← R${k} ${SYM[n.op]} M[${n.r.v}]，省下一道 LOAD` });
      } else if (!n.l.op && comm(n.op)) {
        genRegMem(n.r, k);
        emit(2, { text: `${OPN[n.op]} R${k}, ${n.l.v}`, mem: 1, bits: OPC + REG + ADDR, line: L.rmL, x: { k: "rmop", op: n.op, r: k, v: n.l.v },
          why: `${show(n)} 的左邊 ${n.l.v} 是變數而且 ${SYM[n.op]} 可以交換：R${k} ← R${k} ${SYM[n.op]} M[${n.l.v}]` });
      } else {
        genRegMem(n.l, k);
        genRegMem(n.r, k + 1);
        emit(2, { text: `${OPN[n.op]} R${k}, R${k + 1}`, mem: 0, bits: OPC + 2 * REG, line: L.rmRR, x: { k: "rrop", op: n.op, r: k, s: k + 1 },
          why: `${show(n)} 的兩邊分別在 R${k} 和 R${k + 1}（多用一個暫存器，不用存回記憶體）：R${k} ← R${k} ${SYM[n.op]} R${k + 1}` });
      }
    })(P.root, 1);
    emit(2, { text: `STORE R1, ${P.dest}`, mem: 1, bits: OPC + REG + ADDR, line: L.rmDest, x: { k: "rstore", r: 1, v: P.dest },
      why: `結果在 R1，STORE 寫回 ${P.dest}` });

    (function genLoadStore(n, k) {
      if (!n.op) {
        emit(3, { text: `LOAD R${k}, ${n.v}`, mem: 1, bits: OPC + REG + ADDR, line: L.lsLoad, x: { k: "rload", r: k, v: n.v },
          why: `ALU 指令不能碰記憶體，變數 ${n.v} 一定要先用 LOAD 搬進 R${k}` });
        return;
      }
      genLoadStore(n.l, k);
      genLoadStore(n.r, k + 1);
      emit(3, { text: `${OPN[n.op]} R${k}, R${k}, R${k + 1}`, mem: 0, bits: OPC + 3 * REG, line: L.lsOp, x: { k: "rrop", op: n.op, r: k, s: k + 1 },
        why: `${show(n)} 的兩邊都在暫存器裡：3-address 的 ${OPN[n.op]} 寫出三個暫存器編號，R${k} ← R${k} ${SYM[n.op]} R${k + 1}` });
    })(P.root, 1);
    emit(3, { text: `STORE R1, ${P.dest}`, mem: 1, bits: OPC + REG + ADDR, line: L.lsDest, x: { k: "rstore", r: 1, v: P.dest },
      why: `結果在 R1，STORE 寫回 ${P.dest}` });

    return { progs, L, temps };
  }

  const calc = (op, a, b) => (op === "+" ? a + b : op === "-" ? a - b : a * b);

  /* =================================================================
     動畫：同一個運算式在四種架構下的指令序列
     ================================================================= */
  const W = 760, H = 470, COLX = (a) => 100 + a * 187, IY = (i) => 100 + i * 26;

  register("isa-four-arch", function (root) {
    const player = new Player(root, {
      title: "Four Operand Architectures 四種運算元架構",
      width: W, height: H, code: CODE, wide: true,
      legend: [["g1", "Stack"], ["g2", "Accumulator"], ["g3", "Register-memory"], ["g4", "Load-store"],
        ["active", "正在執行的指令"], ["compare", "讀取"], ["new", "剛寫入"]],
    });

    function run(P) {
      const { progs, L, temps } = compileAll(P);
      const r = new Recorder();
      const init = {};
      P.vars.forEach((v, i) => (init[v] = i + 2));
      const valStr = P.vars.map((v) => `${v} = ${init[v]}`).join("、");
      const stats = progs.map((pg) => ({
        ic: pg.length, mem: pg.reduce((s, x) => s + x.mem, 0), bits: pg.reduce((s, x) => s + x.bits, 0),
        regs: Math.max(0, ...pg.map((x) => Math.max(x.x.r || 0, x.x.s || 0))),
      }));
      let memState = {}, cpu = {};
      const done = []; // 已完成的架構

      // 畫一個畫面：a 目前的架構、upto 已執行到第幾道（-1 表示還沒開始）、hl 這一步讀寫的元件
      function frame(caption, line, a, upto, hl, summary) {
        const nodes = [], labels = [];
        labels.push({ id: "title", x: 20, y: 22, text: `${P.dest} = ${showTop(P.root)}　（${valStr}）`, cls: "strong", anchor: "start" });
        for (let k = 0; k < 4; k++) {
          const ar = ARCH[k];
          nodes.push({ id: "h" + k, label: ar.name, shape: "box", x: COLX(k), y: 52, w: 172, h: 30, tone: ar.tone, state: k === a && !summary ? "compare" : "default" });
          labels.push({ id: "hs" + k, x: COLX(k), y: 78, text: ar.sub, anchor: "middle" });
          const n = done.includes(k) ? progs[k].length : k === a ? upto + 1 : 0;
          progs[k].slice(0, n).forEach((ins, i) => {
            nodes.push({ id: `i${k}_${i}`, label: ins.text, shape: "box", x: COLX(k), y: IY(i), w: 172, h: 22, tone: ar.tone,
              state: k === a && i === upto && !summary ? "active" : "default" });
          });
          if (n > 0) {
            const part = progs[k].slice(0, n);
            const ic = part.length, mem = part.reduce((s, x) => s + x.mem, 0), bits = part.reduce((s, x) => s + x.bits, 0);
            const best = (key, v) => summary && v === Math.min(...stats.map((st) => st[key]));
            labels.push({ id: "ic" + k, x: COLX(k), y: 336, text: `指令數 IC = ${ic}`, cls: best("ic", ic) ? "ok" : "", anchor: "middle" });
            labels.push({ id: "mm" + k, x: COLX(k), y: 352, text: `資料存取 ${mem} 次`, cls: best("mem", mem) ? "ok" : "", anchor: "middle" });
            labels.push({ id: "bt" + k, x: COLX(k), y: 368, text: `程式 ${bits} bits`, cls: best("bits", bits) ? "ok" : "", anchor: "middle" });
          }
        }
        // CPU 狀態
        if (a >= 0 && !summary) {
          const ar = ARCH[a];
          if (a === 0) {
            labels.push({ id: "cpu", x: 20, y: 392, text: "CPU 的堆疊（左邊是底、右邊是頂）", cls: "title", anchor: "start" });
            const st = cpu.stack || [];
            for (let i = 0; i < 4; i++) {
              const has = i < st.length;
              nodes.push({ id: "s" + i, label: has ? String(st[i]) : "", shape: "box", x: 44 + i * 54, y: 420, w: 46, h: 34,
                state: has ? (hl.s && hl.s.includes(i) ? hl.sState || "new" : "default") : "ghost", sub: has && i === st.length - 1 ? "頂" : "" });
            }
          } else if (a === 1) {
            labels.push({ id: "cpu", x: 20, y: 392, text: "CPU 只有一個累加器", cls: "title", anchor: "start" });
            nodes.push({ id: "acc", label: cpu.acc == null ? "" : String(cpu.acc), shape: "box", x: 70, y: 420, w: 80, h: 34,
              state: cpu.acc == null ? "ghost" : hl.acc ? "new" : "default", sub: "ACC" });
          } else {
            labels.push({ id: "cpu", x: 20, y: 392, text: `CPU 的通用暫存器（這段程式用到 ${stats[a].regs} 個）`, cls: "title", anchor: "start" });
            for (let i = 1; i <= stats[a].regs; i++) {
              const v = cpu.R ? cpu.R[i] : null;
              nodes.push({ id: "r" + i, label: v == null ? "" : String(v), shape: "box", x: 44 + (i - 1) * 56, y: 420, w: 48, h: 34,
                state: v == null ? "ghost" : (hl.rw === i ? "new" : (hl.rr || []).includes(i) ? "compare" : "default"), sub: "R" + i });
            }
          }
          void ar;
        }
        // 記憶體
        labels.push({ id: "memt", x: 395, y: 392, text: "記憶體（資料）", cls: "title", anchor: "start" });
        const cells = P.vars.slice();
        if (a === 1 && !summary) for (let t = 1; t <= temps; t++) cells.push("T" + t);
        if (!cells.includes(P.dest)) cells.push(P.dest);
        cells.forEach((c, i) => {
          const v = memState[c];
          nodes.push({ id: "m" + c, label: v == null ? "?" : String(v), shape: "box", x: 418 + i * 50, y: 420, w: 44, h: 34, sub: c,
            state: v == null ? "ghost" : hl.mr === c ? "compare" : hl.mw === c ? "new" : "default" });
        });
        return { nodes, edges: [], labels, caption, line };
      }

      const HEAD = [
        `<b>Stack 架構</b>：ALU 的運算元一律是堆疊頂端的兩個值，所以 ADD、MUL 不必寫任何運算元（0-address），只有 PUSH、POP 要寫記憶體位址。產生程式就是<b>後序走訪</b>運算式樹：先左、再右、最後運算子。`,
        `<b>Accumulator 架構</b>：CPU 只有一個 ACC，每道運算都是 ACC ← ACC op M[x]，指令只寫一個記憶體位址（1-address）。中間結果只能放在 ACC，所以每道運算都要讀記憶體；兩邊都是運算式時，還得把其中一邊先存回記憶體。`,
        `<b>Register-memory 架構</b>：有多個通用暫存器，ALU 指令的第二個運算元可以直接是記憶體（像 x86 的 <code>add eax, [b]</code>），寫成 2-address：R1 ← R1 op M[x]。`,
        `<b>Load-store 架構</b>（register-register）：ALU 指令只能用暫存器（3-address：Rd ← Rs op Rt），記憶體只能靠 LOAD／STORE 存取。MIPS、RISC-V、ARM 都是這一種。`,
      ];
      const HEADLINE = [L.st, L.acc, L.rm, L.ls];

      for (let a = 0; a < 4; a++) {
        memState = Object.assign({}, init);
        cpu = a === 0 ? { stack: [] } : a === 1 ? { acc: null } : { R: {} };
        r.push(frame(HEAD[a], HEADLINE[a], a, -1, {}));
        progs[a].forEach((ins, i) => {
          const x = ins.x, hl = {};
          let eff = "";
          const memNote = ins.mem ? `讀寫資料記憶體 ${ins.mem} 次` : "不碰資料記憶體";
          if (x.k === "push") { cpu.stack.push(memState[x.v]); hl.mr = x.v; hl.s = [cpu.stack.length - 1]; eff = `把 M[${x.v}] = ${memState[x.v]} 推上堆疊`; }
          else if (x.k === "op") {
            const b = cpu.stack.pop(), c = cpu.stack.pop(), v = calc(x.op, c, b);
            cpu.stack.push(v); hl.s = [cpu.stack.length - 1];
            eff = `彈出 ${b}（右）和 ${c}（左），推回 ${c} ${SYM[x.op]} ${b} = ${v}`;
          } else if (x.k === "pop") { const v = cpu.stack.pop(); memState[x.v] = v; hl.mw = x.v; eff = `M[${x.v}] ← ${v}`; }
          else if (x.k === "aload") { cpu.acc = memState[x.v]; hl.mr = x.v; hl.acc = 1; eff = `ACC ← M[${x.v}] = ${cpu.acc}`; }
          else if (x.k === "aop") { const o = cpu.acc; cpu.acc = calc(x.op, o, memState[x.v]); hl.mr = x.v; hl.acc = 1; eff = `ACC ← ${o} ${SYM[x.op]} ${memState[x.v]} = ${cpu.acc}`; }
          else if (x.k === "astore") { memState[x.v] = cpu.acc; hl.mw = x.v; eff = `M[${x.v}] ← ACC = ${cpu.acc}`; }
          else if (x.k === "rload") { cpu.R[x.r] = memState[x.v]; hl.mr = x.v; hl.rw = x.r; eff = `R${x.r} ← M[${x.v}] = ${cpu.R[x.r]}`; }
          else if (x.k === "rmop") { const o = cpu.R[x.r]; cpu.R[x.r] = calc(x.op, o, memState[x.v]); hl.mr = x.v; hl.rw = x.r; eff = `R${x.r} ← ${o} ${SYM[x.op]} ${memState[x.v]} = ${cpu.R[x.r]}`; }
          else if (x.k === "rrop") { const o = cpu.R[x.r]; cpu.R[x.r] = calc(x.op, o, cpu.R[x.s]); hl.rw = x.r; hl.rr = [x.s]; eff = `R${x.r} ← ${o} ${SYM[x.op]} ${cpu.R[x.s]} = ${cpu.R[x.r]}`; }
          else if (x.k === "rstore") { memState[x.v] = cpu.R[x.r]; hl.mw = x.v; hl.rr = [x.r]; eff = `M[${x.v}] ← R${x.r} = ${cpu.R[x.r]}`; }
          r.push(frame(`<code>${ins.text}</code>：${ins.why}。執行：${eff}（${memNote}，這道指令 ${ins.bits} bits）。`, ins.line, a, i, hl));
        });
        done.push(a);
      }
      const val = memState[P.dest];
      const names = ["stack", "accumulator", "register-memory", "load-store"];
      const who = (key) => names.filter((_, k) => stats[k][key] === Math.min(...stats.map((s) => s[key]))).join("、");
      const traffic = stats.map((s) => s.bits + WORD * s.mem);
      const tBest = names.filter((_, k) => traffic[k] === Math.min(...traffic)).join("、");
      r.push(frame(
        `四種架構都算出 ${P.dest} = ${val}。綠字是各項最少的：指令數最少是 <b>${who("ic")}</b>、資料存取最少是 <b>${who("mem")}</b>、程式最小是 <b>${who("bits")}</b>。` +
        `把取指令也算進去的總記憶體流量（程式 bits + 資料存取 × ${WORD} bits）：${names.map((n, k) => `${n} ${traffic[k]}`).join("、")} bits，最少的是 <b>${tBest}</b>。` +
        (temps > 0
          ? `accumulator 用了 ${temps} 個暫存位置，每個都多一寫一讀，所以資料存取多了 ${2 * temps} 次。`
          : `這個運算式不需要暫存位置，四種架構的資料存取一樣多（每個變數讀一次、結果寫一次），差別只在指令數和程式大小。`), null, -1, -1, {}, true));
      return r.frames;
    }

    const input = ui.input(player, { value: "D = (A + B) * C", width: 170, placeholder: "例如 D = (A + B) * C" });
    function go(text) {
      let P;
      try { P = parse(text); } catch (e) {
        input.classList.add("is-error");
        setTimeout(() => input.classList.remove("is-error"), 700);
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${esc(e.message)}`, line: null }], { autoplay: false });
        return;
      }
      player.load(run(P));
    }
    ui.button(player, "產生四種程式", () => go(input.value));
    [["C = A + B", "C = A + B"], ["D = (A + B) × C", "D = (A + B) * C"], ["X = (A + B) × (C − D)", "X = (A + B) * (C - D)"], ["X = A − (B − (C − D))", "X = A - (B - (C - D))"]].forEach(([lab, ex]) =>
      ui.button(player, lab, () => { input.value = ex; go(ex); }, "ghost"));

    const demo = run(parse(input.value));
    demo[0].caption = iconHTML("play") + " 按播放看示範：D = (A + B) × C 依序在 stack、accumulator、register-memory、load-store 四種架構下產生並執行。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  // 圖 1：ISA 是軟體和硬體之間的介面
  figure("isa-design-layers", () => {
    const nodes = [], edges = [], labels = [];
    const box = (id, label, x, y, w, state, tone) => nodes.push({ id, label, shape: "box", x, y, w, h: 36, state, tone });
    box("app", "應用程式（C、Python…）", 320, 30, 300, "default");
    box("cc", "編譯器、作業系統", 320, 82, 300, "default");
    box("isa", "ISA：指令、暫存器、定址、資料型態、例外", 320, 140, 560, "active");
    box("u1", "Intel Core", 190, 210, 150, "default", "g1");
    box("u2", "AMD Ryzen", 360, 210, 150, "default", "g1");
    box("u3", "低功耗 x86", 530, 210, 150, "default", "g1");
    edges.push({ from: "app", to: "cc", directed: true }, { from: "cc", to: "isa", directed: true });
    ["u1", "u2", "u3"].forEach((u) => edges.push({ from: "isa", to: u, directed: true }));
    labels.push({ id: "l1", x: 20, y: 56, text: "軟體", cls: "title", anchor: "start" });
    labels.push({ id: "l2", x: 20, y: 210, text: "硬體實作", cls: "title", anchor: "start" });
    labels.push({ id: "l3", x: 320, y: 252, text: "同一套 ISA、不同的微架構：管線深度、快取大小、時脈都不同，同一個執行檔都能跑", anchor: "middle" });
    return { width: 640, height: 270, nodes, edges, labels };
  });

  // 圖 2：四種架構的運算元從哪裡來
  figure("isa-design-operand-locations", () => {
    const nodes = [], edges = [], labels = [];
    const cx = (k) => 85 + k * 170;
    const names = ["Stack", "Accumulator", "Register-Memory", "Load-Store"];
    const srcs = [["TOS", "TOS-1"], ["ACC", "M[x]"], ["Rk", "M[x]"], ["Rs", "Rt"]];
    for (let k = 0; k < 4; k++) {
      const t = "g" + (k + 1), x = cx(k);
      labels.push({ id: "n" + k, x, y: 18, text: names[k], cls: "title", anchor: "middle" });
      nodes.push({ id: `a${k}`, label: srcs[k][0], shape: "box", x: x - 36, y: 62, w: 62, h: 32, tone: t });
      nodes.push({ id: `b${k}`, label: srcs[k][1], shape: "box", x: x + 36, y: 62, w: 62, h: 32, tone: t, state: srcs[k][1] === "M[x]" ? "compare" : "default" });
      nodes.push({ id: `alu${k}`, label: "ALU", shape: "box", x, y: 132, w: 70, h: 32 });
      nodes.push({ id: `d${k}`, label: ["TOS", "ACC", "Rk", "Rd"][k], shape: "box", x, y: 200, w: 62, h: 32, tone: t });
      edges.push({ from: `a${k}`, to: `alu${k}`, directed: true, tone: t }, { from: `b${k}`, to: `alu${k}`, directed: true, tone: t }, { from: `alu${k}`, to: `d${k}`, directed: true, tone: t });
      labels.push({ id: "e" + k, x, y: 238, text: ["ADD", "ADD x", "ADD Rk, x", "ADD Rd, Rs, Rt"][k], cls: "strong", anchor: "middle" });
      labels.push({ id: "f" + k, x, y: 260, text: ["0 個運算元欄位", "1 個位址欄位", "暫存器 + 位址", "3 個暫存器欄位"][k], anchor: "middle" });
    }
    return { width: 680, height: 275, nodes, edges, labels };
  });

  // 圖 3：固定長度 vs 變動長度（同樣 16 bytes 的程式碼）
  figure("isa-design-encoding", () => {
    const nodes = [], labels = [];
    const U = 36, X0 = 170;
    labels.push({ id: "t1", x: 20, y: 40, text: "RISC 固定 4 bytes", cls: "title", anchor: "start" });
    labels.push({ id: "t2", x: 20, y: 120, text: "CISC 1～15 bytes", cls: "title", anchor: "start" });
    for (let i = 0; i < 4; i++) nodes.push({ id: "r" + i, label: `指令 ${i + 1}`, shape: "box", x: X0 + i * 4 * U + 2 * U, y: 40, w: 4 * U - 4, h: 34, tone: i % 2 ? "g3" : "g4" });
    const lens = [1, 3, 6, 2, 4];
    let off = 0;
    lens.forEach((n, i) => { nodes.push({ id: "c" + i, label: n >= 2 ? `${n} B` : "1", shape: "box", x: X0 + off * U + (n * U) / 2, y: 120, w: n * U - 4, h: 34, tone: i % 2 ? "g1" : "g2" }); off += n; });
    for (let b = 0; b <= 16; b += 4) labels.push({ id: "a" + b, x: X0 + b * U, y: 72, text: String(b), anchor: "middle" });
    labels.push({ id: "n1", x: X0, y: 160, text: "下一道指令從哪裡開始，要先解出這一道有多長", cls: "warn", anchor: "start" });
    labels.push({ id: "n2", x: X0, y: 92, text: "邊界固定在 4 的倍數：一次抓多道、同時解碼", cls: "ok", anchor: "start" });
    return { width: 760, height: 180, nodes, edges: [], labels };
  });

  // 圖 4：x86 的複雜指令在內部拆成 micro-op
  figure("isa-design-microop", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push({ id: "x", label: "add [rbx+8], eax", shape: "box", x: 130, y: 100, w: 200, h: 38, tone: "g2" });
    nodes.push({ id: "dec", label: "解碼器", shape: "box", x: 300, y: 100, w: 90, h: 38, state: "active" });
    const ops = ["load  t ← M[rbx+8]", "add   t ← t + eax", "store M[rbx+8] ← t"];
    ops.forEach((o, i) => { nodes.push({ id: "u" + i, label: o, shape: "box", x: 510, y: 40 + i * 60, w: 230, h: 38, tone: "g4" }); edges.push({ from: "dec", to: "u" + i, directed: true }); });
    edges.push({ from: "x", to: "dec", directed: true });
    labels.push({ id: "l1", x: 130, y: 60, text: "ISA 看到的：1 道 CISC 指令", cls: "title", anchor: "middle" });
    labels.push({ id: "l2", x: 510, y: 206, text: "管線真正執行的：3 個類 RISC 的 micro-op", cls: "title", anchor: "middle" });
    return { width: 660, height: 222, nodes, edges, labels };
  });

  // 圖 5：0x12345678 存在位址 100～103
  figure("isa-design-endianness", () => {
    const nodes = [], labels = [];
    const big = ["12", "34", "56", "78"], little = ["78", "56", "34", "12"];
    for (let i = 0; i < 4; i++) {
      labels.push({ id: "a" + i, x: 200 + i * 80, y: 22, text: String(100 + i), anchor: "middle" });
      nodes.push({ id: "b" + i, label: big[i], shape: "box", x: 200 + i * 80, y: 60, w: 72, h: 36, state: i === 0 ? "active" : "default" });
      nodes.push({ id: "l" + i, label: little[i], shape: "box", x: 200 + i * 80, y: 130, w: 72, h: 36, state: i === 0 ? "active" : "default" });
    }
    labels.push({ id: "t0", x: 20, y: 22, text: "位址", cls: "title", anchor: "start" });
    labels.push({ id: "t1", x: 20, y: 60, text: "Big endian", cls: "title", anchor: "start" });
    labels.push({ id: "t2", x: 20, y: 130, text: "Little endian", cls: "title", anchor: "start" });
    labels.push({ id: "n1", x: 530, y: 60, text: "最高位 byte 放低位址", anchor: "start" });
    labels.push({ id: "n2", x: 530, y: 130, text: "最低位 byte 放低位址", anchor: "start" });
    return { width: 700, height: 160, nodes, edges: [], labels };
  });
})();
