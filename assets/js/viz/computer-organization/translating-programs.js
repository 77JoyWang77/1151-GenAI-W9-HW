/* =====================================================================
   Compiling, Assembling, and Linking（編譯、組譯與連結）主題的視覺化
   - tp-link   : 連結 main.o（A）與 sum.o（B）：看兩個 symbol table 與 relocation 表 →
                 決定各段起點 → 合併 → 逐一修正 jal / j 與 lw / sw 的 $gp 位移 → 產生 a.out。
                 可以改 text / data 起點、連結順序，或只連 main.o（undefined reference）。
                 兩個檔案的內容用分組色區分（g1 = A、g2 = B）
   - tp-pseudo : 虛擬指令展開器（move、li、la、blt、bgt、ble、bge）
   - 靜態圖：四個步驟、目的檔的組成、兩階段組譯、lazy linkage、Java 的執行方式
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // @@CODE-BEGIN（由 .work/build_js.py 從 code/computer-organization/translating-programs.c 原封不動抽出）
  const CODE_LINK = [
    "typedef struct { const char *name; int seg; uint32_t off; } Symbol;",
    "typedef struct { uint32_t off; int kind; const char *sym; } Reloc;",
    "typedef struct {",
    "  const char *name;",
    "  uint32_t textSize, dataSize;                         /* object file header */",
    "  uint32_t text[8], data[4];                           /* text segment、data segment */",
    "  Symbol sym[8]; int nsym;                             /* symbol table（含未定義的外部符號） */",
    "  Reloc rel[8]; int nrel;                              /* relocation information */",
    "  uint32_t textBase, dataBase;                         /* 由 linker 決定 */",
    "} Obj;",
    "",
    "#define UNDEF 0xFFFFFFFFu",
    "uint32_t symAddr(Obj *objs[], int n, const char *name) {",
    "  for (int i = 0; i < n; i++)",
    "    for (int k = 0; k < objs[i]->nsym; k++) {",
    "      Symbol *s = &objs[i]->sym[k];",
    "      if (s->seg != SEG_UNDEF && strcmp(s->name, name) == 0)",
    "        return (s->seg == SEG_TEXT ? objs[i]->textBase : objs[i]->dataBase) + s->off;",
    "    }",
    "  return UNDEF;                                        /* 每個檔都沒定義 */",
    "}",
    "",
    "int linkObjs(Obj *objs[], int n, uint32_t textStart, uint32_t dataStart,",
    "         uint32_t text[], uint32_t data[], uint32_t *gp) {",
    "  uint32_t t = textStart, d = dataStart;",
    "  for (int i = 0; i < n; i++) {                        /* 1. 依序決定各檔各段的起點 */",
    "    objs[i]->textBase = t; t += objs[i]->textSize;",
    "    objs[i]->dataBase = d; d += objs[i]->dataSize;",
    "  }",
    "  *gp = dataStart + 0x8000;                            /* $gp 指在 data 起點往上 32 KB */",
    "  for (int i = 0; i < n; i++) {                        /* 2. 合併：各段照順序接起來 */",
    "    Obj *o = objs[i];",
    "    memcpy(&text[(o->textBase - textStart) / 4], o->text, o->textSize);",
    "    memcpy(&data[(o->dataBase - dataStart) / 4], o->data, o->dataSize);",
    "  }",
    "  for (int i = 0; i < n; i++) {                        /* 3. 重定位：只改 relocation 表列出的指令 */",
    "    Obj *o = objs[i];",
    "    for (int k = 0; k < o->nrel; k++) {",
    "      Reloc *r = &o->rel[k];",
    "      uint32_t addr = symAddr(objs, n, r->sym);        /* 查所有檔案的 symbol table */",
    "      if (addr == UNDEF) return -1;                    /* undefined reference：連結失敗 */",
    "      uint32_t pc = o->textBase + r->off;              /* 這條指令最後的位址 */",
    "      uint32_t *ins = &text[(pc - textStart) / 4];",
    "      if (r->kind == R_JUMP) {                         /* j / jal：填 26 位 word address */",
    "        if ((addr ^ (pc + 4)) & 0xF0000000) return -2; /* 不在同一個 256 MB 區塊 */",
    "        *ins = (*ins & 0xFC000000) | ((addr >> 2) & 0x03FFFFFF);",
    "      } else {                                         /* lw / sw：填相對 $gp 的位移 */",
    "        int32_t off = (int32_t)(addr - *gp);",
    "        if (off < -32768 || off > 32767) return -3;    /* 16 位元放不下 */",
    "        *ins = (*ins & 0xFFFF0000) | ((uint32_t)off & 0xFFFF);",
    "      }",
    "    }",
    "  }",
    "  return (int)((t - textStart) / 4);                   /* 執行檔的指令數 */",
    "}"
  ];
  const CODE_PSEUDO = [
    "int expandPseudo(const char *op, const char *a, const char *b, const char *c, char out[][40]) {",
    "  int n = 0;",
    "  if (strcmp(op, \"move\") == 0) {                       /* move a, b */",
    "    sprintf(out[n++], \"add  %s, $zero, %s\", a, b);",
    "  } else if (strcmp(op, \"li\") == 0) {                  /* li a, 常數 */",
    "    long v = strtol(b, NULL, 0);",
    "    uint32_t u = (uint32_t)v, hi = u >> 16, lo = u & 0xFFFF;",
    "    if (v >= -32768 && v <= 32767)                     /* 16 位元有號數：一條 addi */",
    "      sprintf(out[n++], \"addi %s, $zero, %ld\", a, v);",
    "    else if (hi == 0)                                  /* 0x8000～0xFFFF：ori 是零延伸 */",
    "      sprintf(out[n++], \"ori  %s, $zero, 0x%04X\", a, (unsigned)lo);",
    "    else {                                             /* 需要 32 位元：lui + ori */",
    "      sprintf(out[n++], \"lui  %s, 0x%04X\", a, (unsigned)hi);",
    "      if (lo) sprintf(out[n++], \"ori  %s, %s, 0x%04X\", a, a, (unsigned)lo);",
    "    }",
    "  } else if (strcmp(op, \"la\") == 0) {                  /* la a, label：位址要等連結才知道 */",
    "    sprintf(out[n++], \"lui  $at, %%hi(%s)\", b);",
    "    sprintf(out[n++], \"ori  %s, $at, %%lo(%s)\", a, b);",
    "  } else if (strcmp(op, \"blt\") == 0 || strcmp(op, \"bge\") == 0) {",
    "    sprintf(out[n++], \"slt  $at, %s, %s\", a, b);       /* $at = (a < b) */",
    "    sprintf(out[n++], \"%s  $at, $zero, %s\", op[1] == 'l' ? \"bne\" : \"beq\", c);",
    "  } else if (strcmp(op, \"bgt\") == 0 || strcmp(op, \"ble\") == 0) {",
    "    sprintf(out[n++], \"slt  $at, %s, %s\", b, a);       /* $at = (b < a) */",
    "    sprintf(out[n++], \"%s  $at, $zero, %s\", op[1] == 'g' ? \"bne\" : \"beq\", c);",
    "  }",
    "  return n;                                            /* 0：不是虛擬指令 */",
    "}"
  ];
  // @@CODE-END

  const lnOf = (code) => (s) => {
    const i = code.findIndex((l) => l.includes(s));
    if (i < 0) throw new Error("找不到程式碼行：" + s);
    return i + 1;
  };
  const LL = lnOf(CODE_LINK), LP = lnOf(CODE_PSEUDO);
  const hex8 = (v) => "0x" + (v >>> 0).toString(16).toUpperCase().padStart(8, "0");
  const hexw = (v) => (v >>> 0).toString(16).toUpperCase().padStart(8, "0");
  const hx2 = (v) => "0x" + v.toString(16).toUpperCase().padStart(2, "0");
  const hx = (v) => "0x" + (v >>> 0).toString(16).toUpperCase();

  // ---------------- 指令編碼（和 .c 的 encR / encI / encJ 相同） ----------------
  const encI = (op, rs, rt, imm) => ((op << 26) | (rs << 21) | (rt << 16) | (imm & 0xffff)) >>> 0;
  const encR = (rs, rt, rd, f) => ((rs << 21) | (rt << 16) | (rd << 11) | f) >>> 0;
  const encJ = (op, t) => ((op << 26) | ((t >>> 2) & 0x3ffffff)) >>> 0;

  // ---------------- 兩個目的檔（和 .c 的 makeA / makeB 相同） ----------------
  function makeObjs() {
    const A = {
      key: "A", name: "main.o", tone: "g1", textSize: 0x14, dataSize: 4, col: 140,
      text: [
        { asm: "lw $a0, 0($gp)", enc: encI(35, 28, 4, 0), fix: (v) => `lw $a0, ${v}($gp)` },
        { asm: "jal 0", enc: encJ(3, 0), fix: (t) => `jal ${hex8(t)}` },
        { asm: "beq $v0, $zero, 1", enc: encI(4, 2, 0, 1) },
        { asm: "sw $v0, 0($gp)", enc: encI(43, 28, 2, 0), fix: (v) => `sw $v0, ${v}($gp)` },
        { asm: "j 0", enc: encJ(2, 0), fix: (t) => `j ${hex8(t)}` },
      ],
      data: [{ name: "X", val: 5 }],
      sym: [
        { name: "main", seg: "text", off: 0 }, { name: "X", seg: "data", off: 0 },
        { name: "sum", seg: "undef" }, { name: "total", seg: "undef" }, { name: "exit", seg: "undef" },
      ],
      rel: [
        { off: 0x00, kind: "gp", sym: "X" }, { off: 0x04, kind: "j", sym: "sum" },
        { off: 0x0c, kind: "gp", sym: "total" }, { off: 0x10, kind: "j", sym: "exit" },
      ],
    };
    const B = {
      key: "B", name: "sum.o", tone: "g2", textSize: 0x14, dataSize: 4, col: 410,
      text: [
        { asm: "lw $t0, 0($gp)", enc: encI(35, 28, 8, 0), fix: (v) => `lw $t0, ${v}($gp)` },
        { asm: "add $v0, $t0, $a0", enc: encR(8, 4, 2, 32) },
        { asm: "jr $ra", enc: encR(31, 0, 0, 8) },
        { asm: "addi $v0, $zero, 10", enc: encI(8, 0, 2, 10) },
        { asm: "syscall", enc: 12 },
      ],
      data: [{ name: "total", val: 10 }],
      sym: [{ name: "sum", seg: "text", off: 0 }, { name: "exit", seg: "text", off: 0x0c }, { name: "total", seg: "data", off: 0 }],
      rel: [{ off: 0x00, kind: "gp", sym: "total" }],
    };
    return { A, B };
  }

  // ---------------- 版面 ----------------
  const W = 920, H = 610, EXE = 700, ROW = 28;
  const yText = (i) => 84 + ROW * i, yData = (i) => 250 + ROW * i, ySym = (i) => 306 + ROW * i, yRel = (i) => 474 + ROW * i;
  const yExeText = (i) => 84 + ROW * i, yExeData = (i) => 390 + ROW * i, yGlob = (i) => 474 + ROW * i;
  const BOX = { shape: "box", w: 240, h: 24 }, EBOX = { shape: "box", w: 270, h: 24 };

  register("tp-link", function (root) {
    const player = new Player(root, {
      title: "Linking 連結兩個目的檔",
      width: W, height: H, wide: true,
      code: CODE_LINK,
      legend: [["g1", "main.o（A）的內容"], ["g2", "sum.o（B）的內容"], ["compare", "正在查表"], ["active", "要修正的指令"], ["found", "已修正"], ["removed", "連結失敗"]],
    });

    function run(textStart, dataStart, order, onlyA) {
      const objs = makeObjs();
      const list = (onlyA ? ["A"] : order).map((k) => objs[k]);
      const shown = onlyA ? [objs.A] : [objs.A, objs.B];      // 畫面上的欄位固定：A 在左、B 在中
      const M = { placed: {}, based: {}, patched: {}, enc: {}, st: {}, globals: [], gp: null, header: false, hex: false };
      list.forEach((o) => o.text.forEach((t, i) => (M.enc[o.key + "-t" + i] = t.enc)));

      function frame(caption, line) {
        const nodes = [], labels = [], edges = [];
        const S = (id) => M.st[id] || "default";
        shown.forEach((o) => {
          const k = o.key, x = o.col;
          labels.push({ id: k + "-title", x, y: 16, text: `${o.name}（${k}）`, cls: "strong" });
          labels.push({ id: k + "-hdr", x, y: 40, text: M.based[k] ? `起點 text ${hexw(o.textBase)}、data ${hexw(o.dataBase)}` : `header：text ${hx(o.textSize)} bytes、data ${hx(o.dataSize)} bytes` });
          labels.push({ id: k + "-lt", x, y: 62, text: "TEXT SEGMENT", cls: "title" });
          labels.push({ id: k + "-ld", x, y: 228, text: "DATA SEGMENT", cls: "title" });
          labels.push({ id: k + "-ls", x, y: 284, text: "SYMBOL TABLE", cls: "title" });
          labels.push({ id: k + "-lr", x, y: 452, text: "RELOCATION INFORMATION", cls: "title" });
          o.text.forEach((t, i) => {
            const id = k + "-t" + i, objLabel = `${hx2(4 * i)} ${t.asm}`;
            if (M.placed[k]) {
              const addr = o.textBase + 4 * i, slot = (addr - textStart) / 4;
              nodes.push(Object.assign({ id, x: EXE, y: yExeText(slot), label: `${hexw(addr)} ${M.patched[id] || t.asm}`, state: S(id), tone: o.tone }, EBOX));
              nodes.push(Object.assign({ id: id + "-g", x, y: yText(i), label: objLabel, state: "muted" }, BOX));
              if (M.hex) labels.push({ id: "hex-" + id, x: EXE + 145, y: yExeText(slot), text: hexw(M.enc[id]), anchor: "start" });
            } else nodes.push(Object.assign({ id, x, y: yText(i), label: objLabel, state: S(id), tone: o.tone }, BOX));
          });
          o.data.forEach((d, i) => {
            const id = k + "-d" + i, objLabel = `${hx2(4 * i)} ${d.name} = ${d.val}`;
            if (M.placed[k]) {
              const addr = o.dataBase + 4 * i, slot = (addr - dataStart) / 4;
              nodes.push(Object.assign({ id, x: EXE, y: yExeData(slot), label: `${hexw(addr)} ${d.name} = ${d.val}`, state: S(id), tone: o.tone }, EBOX));
              nodes.push(Object.assign({ id: id + "-g", x, y: yData(i), label: objLabel, state: "muted" }, BOX));
            } else nodes.push(Object.assign({ id, x, y: yData(i), label: objLabel, state: S(id), tone: o.tone }, BOX));
          });
          o.sym.forEach((s, i) => {
            const id = k + "-s" + i;
            const label = s.seg === "undef" ? `${s.name}  未定義` : `${s.name}  ${s.seg} ${hx2(s.off)}`;
            nodes.push(Object.assign({ id, x, y: ySym(i), label, state: S(id), tone: o.tone }, BOX));
          });
          o.rel.forEach((r, i) => {
            const id = k + "-r" + i;
            nodes.push(Object.assign({ id, x, y: yRel(i), label: `${hx2(r.off)}  ${o.text[r.off / 4].asm.split(" ")[0]}  ${r.sym}`, state: S(id), tone: o.tone }, BOX));
          });
        });
        labels.push({ id: "E-title", x: EXE, y: 16, text: "a.out（執行檔）", cls: "strong" });
        if (M.header) labels.push({ id: "E-hdr", x: EXE, y: 40, text: `header：text ${hx(list.reduce((s, o) => s + o.textSize, 0))} bytes、data ${hx(list.reduce((s, o) => s + o.dataSize, 0))} bytes` });
        labels.push({ id: "E-lt", x: EXE, y: 62, text: "TEXT SEGMENT", cls: "title" });
        labels.push({ id: "E-ld", x: EXE, y: 368, text: M.gp == null ? "DATA SEGMENT" : `DATA SEGMENT（$gp = ${hex8(M.gp)}）`, cls: "title" });
        labels.push({ id: "E-lg", x: EXE, y: 452, text: "查到的符號位址", cls: "title" });
        M.globals.forEach((g, i) => {
          nodes.push(Object.assign({ id: "G-" + g.name, x: EXE, y: yGlob(i), label: `${g.name} = ${hex8(g.addr)}`, state: S("G-" + g.name), tone: g.tone }, EBOX));
        });
        return { nodes, edges, labels, caption, line };
      }

      const r = new Recorder();
      const clear = () => (M.st = {});
      // 0. 初始
      r.push(frame(`${list.map((o) => `<b>${o.name}</b>`).join("、")}：每個目的檔都是單獨組譯的，text 和 data 的位址都<b>從 0 開始</b>。指令裡要用到別的檔案或絕對位址的欄位，組譯器先填 0，等 linker 決定位置後再修正。`, null));
      // 1. symbol table
      shown.forEach((o) => {
        clear();
        o.sym.forEach((s, i) => (M.st[o.key + "-s" + i] = "compare"));
        const def = o.sym.filter((s) => s.seg !== "undef").map((s) => s.name), und = o.sym.filter((s) => s.seg === "undef").map((s) => s.name);
        r.push(frame(`<b>${o.name} 的 symbol table</b>：定義了 ${def.join("、")}（記下在哪一段、段內位移）` + (und.length ? `；${und.join("、")} 在本檔被用到卻沒有定義，要靠其他檔案提供。` : "，沒有未定義的符號。"), LL("Symbol sym[8]; int nsym;")));
      });
      // 2. relocation
      clear();
      shown.forEach((o) => o.rel.forEach((x, i) => (M.st[o.key + "-r" + i] = "active")));
      M.st["A-t2"] = "compare";
      r.push(frame(`<b>Relocation information</b> 列出每一條「位址寫死在指令裡」的指令：j／jal 的 26 位目標、lw／sw 相對 $gp 的位移。藍框的 <code>beq</code> 用 PC-relative，和程式放在哪裡無關，所以<b>不在表上</b>。`, LL("Reloc rel[8]; int nrel;")));
      // 3. 決定起點
      let t = textStart, d = dataStart;
      list.forEach((o, idx) => {
        clear();
        o.textBase = t; t += o.textSize; o.dataBase = d; d += o.dataSize;
        M.based[o.key] = true;
        o.text.forEach((_, i) => (M.st[o.key + "-t" + i] = "compare"));
        o.data.forEach((_, i) => (M.st[o.key + "-d" + i] = "compare"));
        const why = idx === 0 ? `第一個檔案從起點開始：text ${hex8(o.textBase)}、data ${hex8(o.dataBase)}` : `接在前一個檔案後面：text = 前一個起點 + 前一個大小 = ${hex8(o.textBase)}，data = ${hex8(o.dataBase)}`;
        r.push(frame(`<b>決定 ${o.name} 的位置</b>：${why}。`, [LL("objs[i]->textBase = t;"), LL("objs[i]->dataBase = d;")]));
      });
      clear();
      M.gp = dataStart + 0x8000;
      r.push(frame(`$gp = data 起點 + 0x8000 = <b>${hex8(M.gp)}</b>。lw／sw 的 16 位位移可以是 −32768～32767，$gp 放在中間，一條指令就能存取 data 起點起 64 KB 內的全域變數。`, LL("*gp = dataStart + 0x8000;")));
      // 4. 合併
      list.forEach((o) => {
        clear();
        M.placed[o.key] = true;
        o.text.forEach((_, i) => (M.st[o.key + "-t" + i] = "new"));
        o.data.forEach((_, i) => (M.st[o.key + "-d" + i] = "new"));
        r.push(frame(`<b>合併</b>：把 ${o.name} 的 text 複製到 ${hex8(o.textBase)}、data 複製到 ${hex8(o.dataBase)}。這時指令還是原樣，j／jal／lw／sw 的欄位仍是 0。`, [LL("memcpy(&text["), LL("memcpy(&data[")]));
      });
      // 5. 重定位
      const symAddr = (name) => {
        for (const o of list) {
          const s = o.sym.find((x) => x.seg !== "undef" && x.name === name);
          if (s) return { o, s, addr: (s.seg === "text" ? o.textBase : o.dataBase) + s.off };
        }
        return null;
      };
      for (const o of list) {
        for (let k = 0; k < o.rel.length; k++) {
          const rel = o.rel[k], id = o.key + "-t" + rel.off / 4, ins = o.text[rel.off / 4], pc = o.textBase + rel.off;
          const op = ins.asm.split(" ")[0];
          clear();
          M.st[o.key + "-r" + k] = "compare"; M.st[id] = "active";
          const hit = symAddr(rel.sym);
          if (!hit) {
            M.st[o.key + "-r" + k] = "removed"; M.st[id] = "removed";
            r.push(frame(`${iconHTML("alert")} 要修正 ${hex8(pc)} 的 <code>${esc(op)}</code>，需要 <b>${rel.sym}</b> 的位址，但每個檔案的 symbol table 都只把它列為未定義 → <b>undefined reference to ${rel.sym}</b>，連結失敗，不會產生 a.out。把 sum.o 一起連結才行。`, [LL("uint32_t addr = symAddr(objs, n, r->sym);"), LL("if (addr == UNDEF) return -1;")]));
            return r.frames;
          }
          const si = hit.o.sym.indexOf(hit.s);
          M.st[hit.o.key + "-s" + si] = "compare";
          if (!M.globals.some((g) => g.name === rel.sym)) M.globals.push({ name: rel.sym, addr: hit.addr, tone: hit.o.tone });
          M.st["G-" + rel.sym] = "compare";
          r.push(frame(`修正 ${hex8(pc)} 的 <code>${esc(op)}</code>：查 symbol table，<b>${rel.sym}</b> 定義在 ${hit.o.name} 的 ${hit.s.seg} 段、位移 ${hx2(hit.s.off)} → ${hex8(hit.s.seg === "text" ? hit.o.textBase : hit.o.dataBase)} + ${hx2(hit.s.off)} = <b>${hex8(hit.addr)}</b>。`, [LL("uint32_t addr = symAddr(objs, n, r->sym);"), LL("return (s->seg == SEG_TEXT ?")]));
          M.st[hit.o.key + "-s" + si] = "default";
          if (rel.kind === "j") {
            const field = (hit.addr >>> 2) & 0x3ffffff;
            M.enc[id] = ((M.enc[id] & 0xfc000000) | field) >>> 0;
            M.patched[id] = ins.fix(hit.addr);
            M.st[id] = "found"; M.st[o.key + "-r" + k] = "found";
            r.push(frame(`<code>${esc(op)}</code> 用 pseudodirect：26 位欄位 = ${hex8(hit.addr)} ÷ 4 = <b>${hx(field)}</b>（PC + 4 的高 4 位同樣是 ${(pc + 4) >>> 28}，在同一個 256 MB 區塊），機器碼變成 ${hexw(M.enc[id])}。`, [LL("if (r->kind == R_JUMP) {"), LL("*ins = (*ins & 0xFC000000)")]));
          } else {
            const off = hit.addr - M.gp;
            M.enc[id] = ((M.enc[id] & 0xffff0000) | (off & 0xffff)) >>> 0;
            M.patched[id] = ins.fix(off);
            M.st[id] = "found"; M.st[o.key + "-r" + k] = "found";
            r.push(frame(`<code>${esc(op)}</code> 透過 $gp 存取：位移 = ${hex8(hit.addr)} − ${hex8(M.gp)} = <b>${off}</b>（16 位寫成 ${hx(off & 0xffff)}），落在 −32768～32767 之內。`, [LL("int32_t off = (int32_t)(addr - *gp);"), LL("*ins = (*ins & 0xFFFF0000)")]));
          }
        }
        if (o.key === "A") {
          clear();
          M.st["A-t2"] = "compare";
          r.push(frame(`${hex8(o.textBase + 8)} 的 <code>beq $v0, $zero, 1</code> 沒有出現在 relocation 表：offset 1 的意思是「跳過下一條」，整段程式搬到哪裡都一樣，<b>不用改</b>。`, null));
        }
      }
      // 6. 完成
      clear();
      M.header = true; M.hex = true;
      list.forEach((o) => o.rel.forEach((x, i) => (M.st[o.key + "-t" + x.off / 4] = "found")));
      const nIns = list.reduce((s, o) => s + o.textSize, 0) / 4, nRel = list.reduce((s, o) => s + o.rel.length, 0);
      r.push(frame(`${iconHTML("check-circle")} 產生 a.out：${nIns} 條指令中只有 ${nRel} 條被修正過（綠框），其他指令原封不動。右邊是每條指令的機器碼；header 記下 text、data 大小，loader 照著它把程式載入記憶體。`, LL("return (int)((t - textStart) / 4);")));
      return r.frames;
    }

    // ---------------- 控制列 ----------------
    const parseHex = (el, lo, hi) => {
      const s = el.value.trim();
      const bad = () => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); return null; };
      if (!/^(0x)?[0-9a-f]{1,8}$/i.test(s)) return bad();
      const v = parseInt(s.replace(/^0x/i, ""), 16);
      if (v % 4 || v < lo || v > hi) return bad();
      return v;
    };
    const inText = ui.input(player, { value: "0x00400000", width: 112, placeholder: "text 起點" });
    inText.setAttribute("aria-label", "text 起點");
    const inData = ui.input(player, { value: "0x10000000", width: 112, placeholder: "data 起點" });
    inData.setAttribute("aria-label", "data 起點");
    let order = ["A", "B"], onlyA = false;
    const go = () => {
      const ts = parseHex(inText, 0x00400000, 0x0ffffff0 - 0x28), ds = parseHex(inData, 0x10000000, 0x7fff0000);
      if (ts === null || ds === null) {
        player.load([{ caption: `${iconHTML("alert")} 起點要是 16 進位、4 的倍數：text 在 0x00400000～0x0FFFFFC8 之間（整段要在 data 之前），data 在 0x10000000～0x7FFF0000 之間。` }], { autoplay: false });
        return;
      }
      player.load(run(ts, ds, order, onlyA));
    };
    ui.button(player, "連結", go);
    const bOrder = ui.button(player, "順序：A → B", () => {
      order = order[0] === "A" ? ["B", "A"] : ["A", "B"];
      bOrder.textContent = "順序：" + order.join(" → ");
      go();
    }, "ghost");
    const bFiles = ui.button(player, "檔案：A＋B", () => {
      onlyA = !onlyA;
      bFiles.textContent = onlyA ? "檔案：只有 A" : "檔案：A＋B";
      go();
    }, "ghost");
    ui.button(player, "MIPS 慣例", () => {
      inText.value = "0x00400000"; inData.value = "0x10000000"; order = ["A", "B"]; onlyA = false;
      bOrder.textContent = "順序：A → B"; bFiles.textContent = "檔案：A＋B";
      go();
    }, "ghost");

    const demo = run(0x00400000, 0x10000000, ["A", "B"], false);
    demo[0].caption = iconHTML("play") + " 按播放看 linker 怎麼把兩個目的檔接成 a.out。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  //  虛擬指令展開器
  // =====================================================================
  const REGS = new Set(["$zero", "$at", "$v0", "$v1", "$a0", "$a1", "$a2", "$a3", "$t0", "$t1", "$t2", "$t3", "$t4", "$t5", "$t6", "$t7", "$t8", "$t9",
    "$s0", "$s1", "$s2", "$s3", "$s4", "$s5", "$s6", "$s7", "$gp", "$sp", "$fp", "$ra"]);
  const REAL = new Set(["add", "addu", "addi", "addiu", "sub", "subu", "and", "andi", "or", "ori", "nor", "slt", "slti", "sltu", "sll", "srl", "lw", "sw", "lb", "sb", "lui", "beq", "bne", "j", "jal", "jr"]);
  const PSEUDO = { move: "rr", li: "ri", la: "rl", blt: "rrl", bgt: "rrl", ble: "rrl", bge: "rrl" };
  const MEANING = { move: "複製暫存器", li: "載入常數", la: "載入位址", blt: "小於就跳", bgt: "大於就跳", ble: "小於等於就跳", bge: "大於等於就跳" };

  // 和 .c 的 expandPseudo() 同樣的規則。回傳依序發生的事：["say", 說明, 行號] 或 ["emit", 指令, 行號]
  function expand(op, a, b, c) {
    const seq = [];
    const say = (t, l) => seq.push(["say", t, l]), emit = (t, l) => seq.push(["emit", t, l]);
    const h4 = (v) => "0x" + v.toString(16).toUpperCase().padStart(4, "0");
    if (op === "move") {
      say("move 只是「把來源複製到目的」，加上 $zero 就做得到，不必另外設計一條指令。", LP('if (strcmp(op, "move") == 0)'));
      emit(`add  ${a}, $zero, ${b}`, LP('sprintf(out[n++], "add  %s, $zero, %s"'));
    } else if (op === "li") {
      const v = Number(b), u = v >>> 0, hi = u >>> 16, lo = u & 0xffff;
      say(`li 要把常數 ${v}（${hex8(u)}）放進 ${a}。立即值欄位只有 16 位，先看放不放得下。`, LP('} else if (strcmp(op, "li") == 0)'));
      if (v >= -32768 && v <= 32767) {
        say(`${v} 在 −32768～32767 之內：addi 會做符號延伸，<b>一條</b>就夠。`, LP("if (v >= -32768 && v <= 32767)"));
        emit(`addi ${a}, $zero, ${v}`, LP('sprintf(out[n++], "addi %s, $zero, %ld"'));
      } else if (hi === 0) {
        say(`${v} 超過 32767，但高 16 位是 0：用 <b>ori</b>（零延伸）一條就夠；用 addi 會被符號延伸成負數。`, LP("else if (hi == 0)"));
        emit(`ori  ${a}, $zero, ${h4(lo)}`, LP('sprintf(out[n++], "ori  %s, $zero, 0x%04X"'));
      } else {
        say(`高 16 位 = ${h4(hi)} 不是 0，要用兩條：先 lui 放高半` + (lo ? "，再 ori 補低半。" : "；低半是 0，lui 已經把低半清成 0，不用 ori。"), LP("需要 32 位元：lui + ori"));
        emit(`lui  ${a}, ${h4(hi)}`, LP('sprintf(out[n++], "lui  %s, 0x%04X"'));
        if (lo) emit(`ori  ${a}, ${a}, ${h4(lo)}`, LP("if (lo) sprintf("));
      }
    } else if (op === "la") {
      say(`la 要放入 ${esc(b)} 的<b>位址</b>。組譯時還不知道 data 最後放在哪，只能先寫「高半／低半」，再留一筆 relocation 給 linker 填。中間結果放 <b>$at</b>。`, LP('} else if (strcmp(op, "la") == 0)'));
      emit(`lui  $at, %hi(${b})`, LP('sprintf(out[n++], "lui  $at, %%hi(%s)"'));
      emit(`ori  ${a}, $at, %lo(${b})`, LP('sprintf(out[n++], "ori  %s, $at, %%lo(%s)"'));
    } else {
      const lt = op === "blt" || op === "bge";
      const [x, y] = lt ? [a, b] : [b, a];
      const br = op === "blt" || op === "bgt" ? "bne" : "beq";
      const brLine = lt ? LP("op[1] == 'l' ? \"bne\" : \"beq\"") : LP("op[1] == 'g' ? \"bne\" : \"beq\"");
      say(`MIPS 的分支只比「相等／不相等」。${op}（${MEANING[op]}）要先用 slt 算出 $at = (${x} &lt; ${y}) ? 1 : 0。` + (lt ? "" : `注意 ${op} 的兩個運算元要<b>對調</b>。`), lt ? LP('if (strcmp(op, "blt") == 0 ||') : LP('} else if (strcmp(op, "bgt") == 0 ||'));
      emit(`slt  $at, ${x}, ${y}`, lt ? LP('sprintf(out[n++], "slt  $at, %s, %s", a, b);') : LP('sprintf(out[n++], "slt  $at, %s, %s", b, a);'));
      say(`${op} 成立 ⇔ ${br === "bne" ? "$at = 1" : "$at = 0"}，所以接 <b>${br}</b> $at, $zero, ${esc(c)}。`, brLine);
      emit(`${br}  $at, $zero, ${c}`, brLine);
    }
    return seq;
  }

  register("tp-pseudo", function (root) {
    const player = new Player(root, {
      title: "Pseudoinstruction 虛擬指令展開",
      width: 640, height: 250, wide: true,
      code: CODE_PSEUDO,
      legend: [["compare", "讀進來的虛擬指令"], ["new", "剛產生的真正指令"], ["found", "展開完成"]],
    });

    function frame(inText, inState, outs, outState, caption, line, note) {
      const nodes = [{ id: "in", shape: "box", w: 340, h: 40, x: 320, y: 46, label: inText, state: inState }];
      const edges = [];
      const xs = outs.length === 1 ? [320] : [165, 475];
      outs.forEach((o, i) => {
        nodes.push({ id: "out" + i, shape: "box", w: 290, h: 40, x: xs[i], y: 170, label: o, state: outState[i] || "default" });
        edges.push({ from: "in", to: "out" + i, directed: true, state: outState[i] === "new" ? "active" : "default" });
      });
      const labels = [{ id: "t-in", x: 320, y: 12, text: "組語原始碼（給人看的）", cls: "title" }];
      if (outs.length) labels.push({ id: "t-out", x: 320, y: 128, text: "組譯器產生的真正指令", cls: "title" });
      if (note) labels.push({ id: "note", x: 320, y: 224, text: note, cls: "strong" });
      return { nodes, edges, labels, caption, line };
    }

    function run(src) {
      const r = new Recorder();
      const s = src.trim().replace(/\s+/g, " ");
      const m = s.match(/^([a-z]+) (\$\w+), ?([^,\s]+)(?:, ?([^,\s]+))?$/i);
      const fail = (msg) => [frame(s ? esc(s).slice(0, 30) : "（空白）", "removed", [], [], iconHTML("alert") + " " + msg, null)];
      if (!s) return fail("請輸入一行組語，例如 <code>blt $s0, $s1, Loop</code>。");
      const op = m ? m[1].toLowerCase() : s.split(" ")[0].toLowerCase();
      if (m && REAL.has(op)) {
        return [frame(esc(s), "found", [], [], `<b>${esc(op)}</b> 是真正的 MIPS 指令，硬體看得懂，組譯器直接編成機器碼，不用展開（expandPseudo 回傳 0）。`, LP("return n;"), "1 條指令 → 1 個 word")];
      }
      if (!m || !PSEUDO[op]) return fail(`看不懂「${esc(s).slice(0, 30)}」。這個展開器支援 move、li、la、blt、bgt、ble、bge，格式像 <code>li $t0, 0x12345678</code>。`);
      const [, , a, b, c] = m;
      const shape = PSEUDO[op];
      const isReg = (x) => REGS.has(x);
      const isLabel = (x) => /^[A-Za-z_]\w{0,9}$/.test(x || "");
      const okShape = shape === "rr" ? isReg(a) && isReg(b) && !c
        : shape === "ri" ? isReg(a) && /^-?(0x[0-9a-f]{1,8}|\d{1,10})$/i.test(b) && !c
          : shape === "rl" ? isReg(a) && isLabel(b) && !c
            : isReg(a) && isReg(b) && isLabel(c);
      if (!okShape) {
        const want = { rr: `${op} 暫存器, 暫存器`, ri: `${op} 暫存器, 常數`, rl: `${op} 暫存器, label`, rrl: `${op} 暫存器, 暫存器, label` }[shape];
        return fail(`運算元格式不對：${esc(op)} 要寫成「${want}」（暫存器用 $t0、$s1 這種名稱，label 最多 10 個字元）。`);
      }
      if (shape === "ri") {
        const v = Number(b.startsWith("-") ? -Number(b.slice(1)) : Number(b));
        if (!(v >= -2147483648 && v <= 0xffffffff)) return fail("常數要能放進 32 位元（−2147483648～4294967295）。");
      }
      if ([a, b, c].includes("$at")) return fail("<b>$at</b> 保留給組譯器展開虛擬指令用，程式自己不能拿它存值：展開 blt、la 時它會被蓋掉。請換一個暫存器。");
      if (a === "$zero") return fail("$zero 永遠是 0，寫進去的值會被丟掉，換一個目的暫存器吧。");
      const bb = shape === "ri" ? String(b.startsWith("-") ? -Number(b.slice(1)) : Number(b)) : b;
      const seq = expand(op, a, bb, c);
      const outs = seq.filter((x) => x[0] === "emit").map((x) => [x[1], x[2]]);
      const show = esc(s);
      r.push(frame(show, "compare", [], [], `讀進 <code>${show}</code>：op 是 <b>${esc(op)}</b>（${MEANING[op]}）。硬體沒有這條指令，組譯器要把它換成真正的指令。`, LP("int expandPseudo(")));
      const done = [];
      seq.forEach(([kind, text, line]) => {
        if (kind === "emit") done.push(text);
        const st = done.map((_, i) => (kind === "emit" && i === done.length - 1 ? "new" : "default"));
        r.push(frame(show, "compare", done.slice(), st, kind === "emit" ? `產生 <code>${esc(text)}</code>。` : text, line));
      });
      const usesAt = outs.some((o) => o[0].includes("$at"));
      r.push(frame(show, "found", outs.map((o) => o[0]), outs.map(() => "found"),
        `${iconHTML("check-circle")} 1 行虛擬指令 → <b>${outs.length} 條</b>真正的指令（${4 * outs.length} bytes）。` + (usesAt ? "中間結果放在 <b>$at</b>（assembler temporary），所以程式自己不能用 $at。" : "沒有用到 $at。") + " 算指令數、CPI 時要算展開後的條數。",
        LP("return n;"), `${outs.length} 條真正指令` + (usesAt ? "，用到 $at" : "")));
      return r.frames;
    }

    const input = ui.input(player, { value: "blt $s0, $s1, Loop", width: 190, placeholder: "例如 li $t0, 100" });
    input.setAttribute("aria-label", "虛擬指令");
    const go = () => player.load(run(input.value));
    ui.button(player, "展開", go);
    [["move", "move $t0, $s1"], ["li 大", "li $t0, 0x12345678"], ["li 小", "li $t0, -5"], ["la", "la $a0, X"], ["bgt", "bgt $s0, $s1, Loop"], ["bge", "bge $t1, $t2, Done"]].forEach(([t, v]) => {
      ui.button(player, t, () => { input.value = v; go(); }, "ghost");
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    const demo = run("blt $s0, $s1, Loop");
    demo[0].caption = iconHTML("play") + " 按播放看組譯器怎麼展開。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  //  靜態圖
  // =====================================================================
  // 圖 1：四個步驟
  figure("tp-pipeline", () => {
    const file = (id, x, y, label, sub) => ({ id, x, y, label, sub, shape: "box", w: 116, h: 40, state: "default" });
    const tool = (id, x, y, label) => ({ id, x, y, label, shape: "box", w: 116, h: 40, state: "active" });
    return {
      width: 760, height: 240,
      nodes: [
        file("c", 80, 50, "sum.c", "C 原始碼"), tool("cc", 230, 50, "Compiler"), file("s", 380, 50, "sum.s", "組合語言"),
        tool("as", 530, 50, "Assembler"), file("o", 680, 50, "sum.o", "目的檔"),
        file("lib", 680, 175, "lib.a", "函式庫目的檔"), tool("ld", 530, 175, "Linker"), file("exe", 380, 175, "a.out", "執行檔"),
        tool("ldr", 230, 175, "Loader"), file("mem", 80, 175, "記憶體", "開始執行"),
      ],
      edges: [["c", "cc"], ["cc", "s"], ["s", "as"], ["as", "o"], ["o", "ld"], ["lib", "ld"], ["ld", "exe"], ["exe", "ldr"], ["ldr", "mem"]]
        .map(([a, b]) => ({ from: a, to: b, directed: true })),
      labels: [{ id: "n", x: 380, y: 118, text: "橘色是工具、灰色是每一步的產物；同一個程式的其他 .o（main.o）也一起送進 linker", anchor: "middle" }],
    };
  });

  // 圖 2：目的檔的六個部分
  figure("tp-object-file", () => {
    const parts = [
      ["header", "各段的大小與位置：text 0x14、data 0x4", "default"],
      ["text segment", "機器碼：5 條指令，位址從 0 開始", "default"],
      ["data segment", "全域變數的初值：X = 5", "default"],
      ["relocation info", "要修正的指令：0x00 lw X、0x04 jal sum…", "active"],
      ["symbol table", "定義：main、X；未定義：sum、total、exit", "active"],
      ["debugging info", "C 原始碼行號、變數型別（給除錯器）", "muted"],
    ];
    return {
      width: 640, height: 300,
      nodes: parts.map(([n, , st], i) => ({ id: "p" + i, x: 110, y: 50 + 44 * i, label: n, shape: "box", w: 180, h: 38, state: st })),
      labels: [{ id: "t", x: 110, y: 10, text: "MAIN.O", cls: "title" }].concat(parts.map(([, d], i) => ({ id: "d" + i, x: 220, y: 50 + 44 * i, text: d, anchor: "start" }))),
    };
  });

  // 圖 3：兩階段組譯
  figure("tp-two-pass", () => {
    const lines = ["0x00       add  $t0, $zero, $zero", "0x04 loop: beq  $t0, $a1, done", "0x08       addi $t0, $t0, 1", "0x0C       j    loop", "0x10 done: jr   $ra"];
    const st = ["default", "active", "default", "active", "compare"];
    return {
      width: 700, height: 250,
      nodes: lines.map((l, i) => ({ id: "l" + i, x: 175, y: 50 + 38 * i, label: l, shape: "box", w: 330, h: 30, state: st[i] }))
        .concat([{ id: "a1", x: 352, y: 88, r: 3 }, { id: "a2", x: 352, y: 202, r: 3 },
          { id: "s0", x: 560, y: 70, label: "loop = 0x04", shape: "box", w: 180, h: 32, state: "found" },
          { id: "s1", x: 560, y: 112, label: "done = 0x10", shape: "box", w: 180, h: 32, state: "found" }]),
      edges: [{ from: "a1", to: "a2", directed: true, dashed: true, state: "active" }],
      labels: [
        { id: "t0", x: 175, y: 18, text: "原始碼", cls: "title" },
        { id: "t1", x: 560, y: 36, text: "第一階段做出的 SYMBOL TABLE", cls: "title" },
        { id: "n0", x: 370, y: 145, text: "forward reference", anchor: "start", cls: "warn" },
        { id: "n1", x: 470, y: 160, text: "第二階段：beq 的 offset", anchor: "start" },
        { id: "n2", x: 470, y: 180, text: "= (0x10 − 0x08) ÷ 4 = 2", anchor: "start", cls: "strong" },
        { id: "n3", x: 470, y: 205, text: "j loop 是絕對位址：要留 relocation", anchor: "start" },
      ],
    };
  });

  // 圖 4：lazy procedure linkage
  figure("tp-lazy-linkage", () => {
    const box = (id, x, y, label, st, w) => ({ id, x, y, label, shape: "box", w: w || 150, h: 36, state: st || "default" });
    return {
      width: 760, height: 300,
      nodes: [
        box("a-call", 90, 70, "jal sum_stub"), box("a-stub", 270, 70, "stub：lw + jr", "compare"), box("a-tab", 450, 70, "間接表[sum]", "active"),
        box("a-res", 640, 70, "dynamic linker", "active", 160), box("a-sum", 640, 140, "libSum（DLL）", "found", 160),
        box("b-call", 90, 230, "jal sum_stub"), box("b-stub", 270, 230, "stub：lw + jr", "compare"), box("b-tab", 450, 230, "間接表[sum]", "found"),
        box("b-sum", 640, 230, "libSum（DLL）", "found", 160),
      ],
      edges: [
        { from: "a-call", to: "a-stub", directed: true }, { from: "a-stub", to: "a-tab", directed: true }, { from: "a-tab", to: "a-res", directed: true },
        { from: "a-res", to: "a-sum", directed: true, state: "found" },
        { from: "b-call", to: "b-stub", directed: true }, { from: "b-stub", to: "b-tab", directed: true }, { from: "b-tab", to: "b-sum", directed: true },
      ],
      labels: [
        { id: "ta", x: 20, y: 24, text: "(A) 第一次呼叫：表裡還是 resolver 的位址", anchor: "start", cls: "strong" },
        { id: "na", x: 450, y: 122, text: "找到 libSum 後回填這一格", anchor: "middle", cls: "warn" },
        { id: "tb", x: 20, y: 186, text: "(B) 之後的呼叫：表裡已是 libSum 的位址", anchor: "start", cls: "strong" },
        { id: "nb", x: 450, y: 278, text: "每次只多一次 lw + jr 的間接跳躍", anchor: "middle" },
      ],
    };
  });

  // 圖 5：Java
  figure("tp-java", () => {
    const file = (id, x, y, label, sub) => ({ id, x, y, label, sub, shape: "box", w: 130, h: 40, state: "default" });
    const tool = (id, x, y, label, w) => ({ id, x, y, label, shape: "box", w: w || 130, h: 40, state: "active" });
    return {
      width: 760, height: 220,
      nodes: [
        file("j", 75, 50, "Sum.java", "Java 原始碼"), tool("javac", 235, 50, "javac"), file("cls", 395, 50, "Sum.class", "bytecode"),
        tool("interp", 610, 50, "直譯器", 150), tool("jit", 610, 165, "JIT compiler", 150), file("mc", 395, 165, "機器碼", "常用的方法"),
      ],
      edges: [
        { from: "j", to: "javac", directed: true }, { from: "javac", to: "cls", directed: true },
        { from: "cls", to: "interp", directed: true }, { from: "interp", to: "jit", directed: true, dashed: true, state: "active" },
        { from: "jit", to: "mc", directed: true },
      ],
      labels: [
        { id: "vm", x: 610, y: 12, text: "JVM（執行時）", cls: "title" },
        { id: "n1", x: 622, y: 108, text: "很熱的方法", anchor: "start" },
        { id: "n2", x: 235, y: 118, text: "可攜：任何有 JVM 的機器都能跑", anchor: "middle" },
      ],
    };
  });
})();
