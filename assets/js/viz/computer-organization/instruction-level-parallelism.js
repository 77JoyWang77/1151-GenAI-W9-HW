/* =====================================================================
   Instruction-Level Parallelism（指令層級平行）主題的視覺化
   - dual-issue-schedule : MIPS 雙發射靜態排程。先把原本的迴圈逐 cycle 排進
                           ALU/branch 槽與 load/store 槽，再做 loop unrolling（+ register renaming）
                           後重排，比較 IPC
   - tomasulo-rob        : 動態排程（Tomasulo + reorder buffer 簡化版）逐 cycle 狀態表
   - 靜態圖：issue packet 時序、renaming 前後、動態管線結構、推測執行與 flush
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/computer-organization/instruction-level-parallelism.c 原封不動抽出
  const CODE_SCHED = [
    "int ready(const Inst *in, int n, int j, int c, const int *cyc) {",
    "  for (int i = 0; i < j; i++) {",
    "    int w = edge(in, n, i, j);",
    "    if (w == NONE) continue;",
    "    if (cyc[i] == 0 || cyc[i] + w > c) return 0;   /* 前面有相依的指令還沒排，或延遲還沒過 */",
    "  }",
    "  return 1;",
    "}",
    "",
    "int pickSlot(const Inst *in, int n, int c, const int *cyc, int isMem) {",
    "  int best = NONE;",
    "  for (int j = 0; j < n; j++) {",
    "    int mem = in[j].kind == LOAD || in[j].kind == STORE;",
    "    if (cyc[j] || mem != isMem || !ready(in, n, j, c, cyc)) continue;",
    "    if (best == NONE || height[j] > height[best]) best = j;      /* 同高度取原本順序較前的 */",
    "  }",
    "  return best;",
    "}",
    "",
    "int schedule(const Inst *in, int n, int slot[][2], int *cyc) {",
    "  int done = 0, c = 0;",
    "  computeHeight(in, n);",
    "  memset(cyc, 0, sizeof(int) * n);",
    "  while (done < n) {",
    "    c++;",
    "    int m = pickSlot(in, n, c, cyc, 1);             /* 先填 load/store 槽 */",
    "    if (m != NONE) { cyc[m] = c; done++; }",
    "    int a = pickSlot(in, n, c, cyc, 0);             /* 再填 ALU/branch 槽 */",
    "    if (a != NONE) { cyc[a] = c; done++; }",
    "    slot[c][0] = a;",
    "    slot[c][1] = m;",
    "  }",
    "  return c;",
    "}",
    "",
    "int newOffset(const Inst *in, int n, int j, const int *cyc) {   /* 搬過指標更新後的位移 */",
    "  int p = ptrUpdate(in, n), off = in[j].imm;",
    "  if (p == NONE || (in[j].kind != LOAD && in[j].kind != STORE) || in[j].src[0] != in[p].dst) return off;",
    "  int before = j < p, after = cyc[j] > cyc[p];      /* 原本看到舊值？排完後看到新值？ */",
    "  if (before && after) off -= in[p].imm;",
    "  if (!before && !after) off += in[p].imm;",
    "  return off;",
    "}",
    "",
    "int unroll(const Inst *body, int n, int k, int rename, Inst *out) {",
    "  int p = ptrUpdate(body, n), m = 0;",
    "  int used[32] = {0}, local[32] = {0}, seen[32] = {0};",
    "  for (int i = 0; i < n; i++) {",
    "    for (int s = 0; s < 2; s++) if (body[i].src[s] > 0) { used[body[i].src[s]] = 1; seen[body[i].src[s]] = 1; }",
    "    if (body[i].dst > 0) {",
    "      if (!seen[body[i].dst] && i != p) local[body[i].dst] = 1;   /* 先寫後讀：這一圈自己的暫存值 */",
    "      used[body[i].dst] = seen[body[i].dst] = 1;",
    "    }",
    "  }",
    "  int next = T0;",
    "  for (int t = 0; t < k; t++) {",
    "    int map[32];",
    "    for (int r = 0; r < 32; r++) map[r] = r;",
    "    if (rename && t > 0)",
    "      for (int r = 0; r < 32; r++) if (local[r]) {",
    "        while (next <= T9 && used[next]) next++;                 /* 從 $t0 往上找沒用過的（到 $t9） */",
    "        if (next > T9) return NONE;                              /* 暫存器不夠用 */",
    "        map[r] = next; used[next] = 1;",
    "      }",
    "    for (int i = 0; i < n; i++) {",
    "      if (i == p || body[i].kind == BRANCH) continue;",
    "      Inst x = body[i];",
    "      if (x.dst > 0) x.dst = map[x.dst];",
    "      for (int s = 0; s < 2; s++) if (x.src[s] > 0) x.src[s] = map[x.src[s]];",
    "      if (p != NONE && (x.kind == LOAD || x.kind == STORE) && x.src[0] == body[p].dst)",
    "        x.imm += (t + (i > p)) * body[p].imm;                    /* 第 t 份要看到指標往前 t 步 */",
    "      out[m++] = x;",
    "    }",
    "  }",
    "  if (p != NONE) { out[m] = body[p]; out[m].imm = k * body[p].imm; m++; }",
    "  for (int i = 0; i < n; i++) if (body[i].kind == BRANCH) out[m++] = body[i];",
    "  return m;",
    "}"
  ];
  const CODE_TOMA = [
    "int tomasulo(const Inst *in, int n, Times *t) {",
    "  int busy[32];                    /* register status：哪一個 ROB 項目會寫這個暫存器 */",
    "  int cdb[256] = {0};              /* 每個 cycle 的 CDB 是否已被佔用（只有一條） */",
    "  for (int r = 0; r < 32; r++) busy[r] = NONE;",
    "  int last = 0;",
    "  for (int j = 0; j < n; j++) {",
    "    t[j].issue = j + 1;                                   /* 依序發出，一個 cycle 一條 */",
    "    int start = t[j].issue + 1;",
    "    for (int s = 0; s < 2; s++) {",
    "      int r = in[j].src[s], q = r > 0 ? busy[r] : NONE;",
    "      if (q != NONE && t[q].wb + 1 > start) start = t[q].wb + 1;   /* 等 CDB 廣播後下一個 cycle */",
    "    }",
    "    t[j].exS = start;",
    "    t[j].exE = start + in[j].lat - 1;",
    "    if (in[j].kind == STORE) t[j].wb = NONE;              /* sw 不寫暫存器，不用 CDB */",
    "    else {",
    "      int w = t[j].exE + 1;",
    "      while (cdb[w]) w++;                                 /* CDB 被較早的指令用了：等下一個 cycle */",
    "      cdb[w] = 1;",
    "      t[j].wb = w;",
    "    }",
    "    if (in[j].dst > 0) busy[in[j].dst] = j;               /* rename：之後讀這個暫存器的都等 ROB j */",
    "    int ok = (t[j].wb == NONE ? t[j].exE : t[j].wb) + 1;",
    "    t[j].commit = ok > last + 1 ? ok : last + 1;          /* 依序 commit，一個 cycle 一條 */",
    "    last = t[j].commit;",
    "  }",
    "  return last;",
    "}"
  ];
  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lnS = lnIn(CODE_SCHED), lnT = lnIn(CODE_TOMA);
  const LS = {
    memSlot: lnS("int m = pickSlot(in, n, c, cyc, 1);"),
    aluSlot: lnS("int a = pickSlot(in, n, c, cyc, 0);"),
    ready: lnS("if (cyc[i] == 0 || cyc[i] + w > c) return 0;"),
    prio: lnS("if (best == NONE || height[j] > height[best]) best = j;"),
    newCycle: lnS("c++;"),
    height: lnS("computeHeight(in, n);"),
    off: [lnS("if (before && after) off -= in[p].imm;"), lnS("if (!before && !after) off += in[p].imm;")],
    done: lnS("return c;"),
    copy: lnS("x.imm += (t + (i > p)) * body[p].imm;"),
    rename: lnS("map[r] = next; used[next] = 1;"),
    local: lnS("if (!seen[body[i].dst] && i != p) local[body[i].dst] = 1;"),
    ptr: lnS("if (p != NONE) { out[m] = body[p]; out[m].imm = k * body[p].imm; m++; }"),
  };
  const LT = {
    issue: lnT("t[j].issue = j + 1;"),
    wait: lnT("if (q != NONE && t[q].wb + 1 > start) start = t[q].wb + 1;"),
    ex: [lnT("t[j].exS = start;"), lnT("t[j].exE = start + in[j].lat - 1;")],
    cdb: lnT("while (cdb[w]) w++;"),
    wb: lnT("t[j].wb = w;"),
    rename: lnT("if (in[j].dst > 0) busy[in[j].dst] = j;"),
    commit: lnT("t[j].commit = ok > last + 1 ? ok : last + 1;"),
    done: lnT("return last;"),
  };

  // ---------- 指令解析 ----------
  const ALU = 0, LOAD = 1, STORE = 2, BRANCH = 3, NONE = -1;
  const NAMES = "zero at v0 v1 a0 a1 a2 a3 t0 t1 t2 t3 t4 t5 t6 t7 s0 s1 s2 s3 s4 s5 s6 s7 t8 t9 k0 k1 gp sp fp ra".split(" ");
  const T0 = 8, T9 = 25;
  const REG = "\\$(?:zero|at|v[01]|a[0-3]|t[0-9]|s[0-7]|k[01]|gp|sp|fp|ra|[12]?[0-9]|3[01])";
  const RE_R = new RegExp(`^(add|addu|sub|subu|and|or|slt|mul) (${REG}),(${REG}),(${REG})$`);
  const RE_I = new RegExp(`^(addi|addiu|andi|ori|slti) (${REG}),(${REG}),(-?\\d{1,4})$`);
  const RE_M = new RegExp(`^(lw|sw) (${REG}),(-?\\d{1,4})\\((${REG})\\)$`);
  const RE_B = new RegExp(`^(bne|beq) (${REG}),(${REG}),([A-Za-z_]\\w{0,7})$`);
  const num = (r) => { const s = r.slice(1), k = NAMES.indexOf(s); return k >= 0 ? k : +s; };
  const rn = (k) => "$" + NAMES[k];
  const norm = (s) => s.trim().replace(/^[A-Za-z_]\w*:\s*/, "").replace(/\s*,\s*/g, ",").replace(/\s*\(\s*/g, "(").replace(/\s*\)/g, ")").replace(/\s+/g, " ");

  function parseLine(s) {
    let m;
    if ((m = s.match(RE_R))) return { op: m[1], kind: ALU, dst: num(m[2]), src: [num(m[3]), num(m[4])], imm: 0, lat: m[1] === "mul" ? 3 : 1 };
    if ((m = s.match(RE_I))) return { op: m[1], kind: ALU, dst: num(m[2]), src: [num(m[3]), NONE], imm: +m[4], lat: 1 };
    if ((m = s.match(RE_M))) {
      if (m[1] === "lw") return { op: "lw", kind: LOAD, dst: num(m[2]), src: [num(m[4]), NONE], imm: +m[3], lat: 2 };
      return { op: "sw", kind: STORE, dst: NONE, src: [num(m[4]), num(m[2])], imm: +m[3], lat: 1 };
    }
    if ((m = s.match(RE_B))) return { op: m[1], kind: BRANCH, dst: NONE, src: [num(m[2]), num(m[3])], imm: 0, lat: 1, label: m[4] };
    return null;
  }
  function show(x, imm) {
    const v = imm === undefined ? x.imm : imm;
    if (x.kind === LOAD) return `lw ${rn(x.dst)},${v}(${rn(x.src[0])})`;
    if (x.kind === STORE) return `sw ${rn(x.src[1])},${v}(${rn(x.src[0])})`;
    if (x.kind === BRANCH) return `${x.op} ${rn(x.src[0])},${rn(x.src[1])},${x.label}`;
    if (x.src[1] === NONE) return `${x.op} ${rn(x.dst)},${rn(x.src[0])},${v}`;
    return `${x.op} ${rn(x.dst)},${rn(x.src[0])},${rn(x.src[1])}`;
  }
  const isMem = (x) => x.kind === LOAD || x.kind === STORE;
  const reads = (x, r) => r > 0 && (x.src[0] === r || x.src[1] === r);
  function readProgram(input, lo, hi) {
    const lines = input.value.split(/[;\n]/).map(norm).filter(Boolean);
    if (lines.length < lo || lines.length > hi) return { err: `請輸入 ${lo}～${hi} 行指令，用分號 ; 隔開（目前 ${lines.length} 行）。` };
    const ins = [];
    for (let k = 0; k < lines.length; k++) {
      const x = parseLine(lines[k].replace(/\$zero\b/g, "$0"));
      if (!x) return { err: `第 ${k + 1} 行「${esc(lines[k])}」格式不對。支援：add/addu/sub/subu/and/or/slt $rd,$rs,$rt、addi/addiu/andi/ori/slti $rt,$rs,常數、lw/sw $rt,位移($rs)、bne/beq $rs,$rt,標籤；暫存器寫成 $t0、$s1、$zero 或 $8。` };
      ins.push(x);
    }
    return { ins };
  }

  // ---------- 相依與排程（和 C 的 depKind()、edge()、schedule() 相同） ----------
  function depKind(ins, i, j) {
    let k = 0;
    const a = ins[i], b = ins[j];
    if (a.dst > 0 && reads(b, a.dst)) {
      let newest = true;
      for (let m = i + 1; m < j; m++) if (ins[m].dst === a.dst) newest = false;
      if (newest) k |= 1;
    }
    if (b.dst > 0 && reads(a, b.dst)) k |= 2;
    if (a.dst > 0 && a.dst === b.dst) k |= 4;
    return k;
  }
  function ptrUpdate(ins) {
    let p = NONE, cnt = 0;
    ins.forEach((x, i) => { if (x.kind === ALU && x.src[1] === NONE && x.dst > 0 && x.dst === x.src[0]) { p = i; cnt++; } });
    return cnt === 1 ? p : NONE;
  }
  // 回傳 { w, why }：j 至少要比 i 晚 w 個 cycle（w = NONE 表示沒有限制）
  function edge(ins, i, j) {
    const a = ins[i], b = ins[j], p = ptrUpdate(ins);
    let w = NONE, why = "";
    if (b.kind === BRANCH) { w = 0; why = "分支要放在最後一個 packet"; }
    if (p !== NONE && (i === p || j === p)) {
      const m = i === p ? b : a;
      if (isMem(m) && m.src[0] === ins[p].dst && m.src[1] !== ins[p].dst && m.dst !== ins[p].dst) return { w, why };
    }
    const k = depKind(ins, i, j);
    if (k & 1) { w = a.kind === LOAD ? 2 : 1; why = `RAW ${rn(a.dst)}：${a.kind === LOAD ? "lw 的結果要隔一個 cycle" : "ALU 結果下一個 cycle 才能用"}`; }
    else if (k & 4) { if (w < 1) { w = 1; why = `WAW ${rn(a.dst)}：要晚一個 cycle 寫`; } }
    else if ((k & 2) && w < 0) { w = 0; why = `WAR ${rn(b.dst)}`; }
    if (isMem(a) && isMem(b) && (a.kind === STORE || b.kind === STORE)) {
      let ea = a.imm, eb = b.imm;
      if (p !== NONE && a.src[0] === ins[p].dst) { if (i > p) ea += ins[p].imm; if (j > p) eb += ins[p].imm; }
      if (a.src[0] !== b.src[0] || ea === eb) { if (w < 1) { w = 1; why = a.src[0] !== b.src[0] ? "base 不同，可能是同一個位址" : "同一個記憶體位址"; } }
    }
    return { w, why };
  }
  function heights(ins) {
    const n = ins.length, h = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--)
      for (let j = i + 1; j < n; j++) { const e = edge(ins, i, j); if (e.w !== NONE && e.w + h[j] > h[i]) h[i] = e.w + h[j]; }
    return h;
  }
  // 回傳 null 表示可以放；否則回傳被誰擋住
  function blocker(ins, j, c, cyc) {
    for (let i = 0; i < j; i++) {
      const e = edge(ins, i, j);
      if (e.w === NONE) continue;
      if (cyc[i] === 0) return `要用到還沒排的 I${i + 1}（${e.why}）`;
      if (cyc[i] + e.w > c) return `I${i + 1} 在第 ${cyc[i]} cycle，${e.why}，最早第 ${cyc[i] + e.w} cycle`;
    }
    return null;
  }
  function newOffset(ins, j, cyc) {
    const p = ptrUpdate(ins);
    let off = ins[j].imm;
    if (p === NONE || !isMem(ins[j]) || ins[j].src[0] !== ins[p].dst) return off;
    const before = j < p, after = cyc[j] > cyc[p];
    if (before && after) off -= ins[p].imm;
    if (!before && !after) off += ins[p].imm;
    return off;
  }
  // 逐 cycle 排程，順便記下每個 cycle 每個槽檢查了誰、為什麼
  function schedule(ins) {
    const n = ins.length, h = heights(ins), cyc = new Array(n).fill(0), rows = [];
    const order = ins.map((_, j) => j).sort((x, y) => h[y] - h[x] || x - y);
    let done = 0, c = 0;
    while (done < n && c < 80) {
      c++;
      const row = { c, slot: [NONE, NONE], why: [[], []], off: NONE };
      for (const s of [1, 0]) {          // 先填 load/store 槽，再填 ALU/branch 槽
        let best = NONE;
        for (const j of order) {
          if (cyc[j] || (isMem(ins[j]) ? 1 : 0) !== s) continue;
          const b = blocker(ins, j, c, cyc);
          if (best !== NONE) { if (!b) row.why[s].push({ j, t: "也可以，但優先序較低" }); continue; }
          if (b) row.why[s].push({ j, t: b, blocked: true });
          else { best = j; row.why[s].push({ j, t: "可以放", pick: true }); }
        }
        if (best !== NONE) { cyc[best] = c; done++; }
        row.slot[s] = best;
      }
      if (row.slot[1] !== NONE) row.off = newOffset(ins, row.slot[1], cyc);
      rows.push(row);
    }
    return { rows, cyc: cyc.slice(), cycles: c, h };
  }

  // ---------- loop unrolling + renaming（和 C 的 unroll() 相同） ----------
  function unroll(body, k, rename) {
    const n = body.length, p = ptrUpdate(body), out = [], maps = [];
    const used = [], local = [], seen = [];
    body.forEach((x, i) => {
      x.src.forEach((r) => { if (r > 0) used[r] = seen[r] = true; });
      if (x.dst > 0) { if (!seen[x.dst] && i !== p) local[x.dst] = true; used[x.dst] = seen[x.dst] = true; }
    });
    let next = T0;
    for (let t = 0; t < k; t++) {
      const map = NAMES.map((_, r) => r), pairs = [];
      if (rename && t > 0)
        for (let r = 0; r < 32; r++) if (local[r]) {
          while (next <= T9 && used[next]) next++;
          if (next > T9) return { err: "暫存器不夠用（$t0～$t9 都被用掉了），請減少展開次數。" };
          map[r] = next; used[next] = true; pairs.push([r, next]);
        }
      maps.push(pairs);
      body.forEach((x, i) => {
        if (i === p || x.kind === BRANCH) return;
        const y = Object.assign({}, x, { src: x.src.slice(), copy: t });
        if (y.dst > 0) y.dst = map[y.dst];
        y.src = y.src.map((r) => (r > 0 ? map[r] : r));
        if (p !== NONE && isMem(y) && y.src[0] === body[p].dst) y.imm += (t + (i > p ? 1 : 0)) * body[p].imm;
        out.push(y);
      });
    }
    if (p !== NONE) out.push(Object.assign({}, body[p], { src: body[p].src.slice(), imm: k * body[p].imm, copy: -1 }));
    body.forEach((x) => { if (x.kind === BRANCH) out.push(Object.assign({}, x, { copy: -1 })); });
    return { out, maps, loopCarried: NAMES.map((_, r) => r).filter((r) => seen[r] && !local[r] && r > 0 && body.some((x) => x.dst === r) && r !== (p !== NONE ? body[p].dst : -9)) };
  }

  // =================================================================
  // 動畫 1：雙發射靜態排程 + loop unrolling
  // =================================================================
  register("dual-issue-schedule", function (root) {
    const W = 880;
    const player = new Player(root, {
      title: "Dual-Issue Scheduling 雙發射靜態排程",
      width: W, height: 420, code: CODE_SCHED, wide: true,
      legend: [["found", "這個 cycle 放入"], ["active", "被相依擋住"], ["compare", "可以放但優先序較低"], ["muted", "已排好"], ["ghost", "nop（空槽）"], ["new", "展開時改名的暫存器"]],
    });
    const LXc = 150, BW = 268, TX = 372, AX = 532, MX = 762, CW = 214, Y0 = 72;
    let RH = 30;
    let rename = true;

    function frame(P, S, upto, caption, line, opt) {
      opt = opt || {};
      const { ins, tag } = P, nodes = [], labels = [];
      const cyc = new Array(ins.length).fill(0);
      S.rows.slice(0, upto).forEach((r) => r.slot.forEach((j) => { if (j !== NONE) cyc[j] = r.c; }));
      const cur = upto > 0 ? S.rows[upto - 1] : null;
      labels.push({ id: "lt", x: 16, y: 30, text: opt.leftTitle || P.title, cls: "strong", anchor: "start" });
      labels.push({ id: "th0", x: TX, y: 50, text: "CYCLE", cls: "title", anchor: "middle" });
      labels.push({ id: "th1", x: AX, y: 50, text: "ALU / BRANCH 槽", cls: "title", anchor: "middle" });
      labels.push({ id: "th2", x: MX, y: 50, text: "LOAD / STORE 槽", cls: "title", anchor: "middle" });
      ins.forEach((x, j) => {
        let st = "default";
        if (cyc[j] && (!cur || cyc[j] < cur.c)) st = "muted";
        if (cur && cyc[j] === cur.c) st = "found";
        if (cur && !cyc[j]) {
          const w = cur.why[0].concat(cur.why[1]).find((q) => q.j === j);
          if (w) st = w.blocked ? "active" : "compare";
        }
        if (opt.listStates && opt.listStates[j]) st = opt.listStates[j];
        const label = opt.listText ? opt.listText[j] : `I${j + 1} ${show(x)}`;
        nodes.push({ id: `${tag}l${j}`, shape: "box", x: LXc, y: Y0 + j * RH, w: BW, h: RH - 5, label, state: st });
        if (cyc[j]) labels.push({ id: `${tag}lc${j}`, x: LXc + BW / 2 + 8, y: Y0 + j * RH, text: "c" + cyc[j], cls: "", anchor: "start" });
      });
      (opt.extra || []).forEach((t, q) => labels.push({ id: "ex" + q, x: TX - 30, y: Y0 + q * 24, text: t.text, cls: t.cls || "", anchor: "start" }));
      if (!opt.extra) S.rows.slice(0, upto).forEach((r) => {
        const y = Y0 + (r.c - 1) * RH, now = cur && r.c === cur.c;
        labels.push({ id: `${tag}c${r.c}`, x: TX, y, text: String(r.c), cls: now ? "strong" : "", anchor: "middle" });
        const a = r.slot[0], m = r.slot[1];
        nodes.push({ id: `${tag}a${r.c}`, shape: "box", x: AX, y, w: CW, h: RH - 5, label: a === NONE ? "nop" : show(ins[a]), state: a === NONE ? "ghost" : now ? "found" : "default" });
        nodes.push({ id: `${tag}m${r.c}`, shape: "box", x: MX, y, w: CW, h: RH - 5, label: m === NONE ? "nop" : show(ins[m], r.off), state: m === NONE ? "ghost" : now ? "found" : "default" });
      });
      if (opt.result) labels.push({ id: "res", x: (TX + MX + CW / 2) / 2, y: Y0 + Math.max(S.cycles, 1) * RH + 10, text: opt.result, cls: "strong", anchor: "middle" });
      return { nodes, edges: [], labels, caption, line };
    }

    function slotText(P, row, s) {
      const { ins } = P, j = row.slot[s];
      const name = s ? "load/store 槽" : "ALU/branch 槽";
      const bl = row.why[s].filter((q) => q.blocked).slice(0, 2).map((q) => `I${q.j + 1} ${esc(q.t)}`);
      let t;
      if (j === NONE) t = `${name}：${bl.length ? bl.join("；") + "，" : "沒有指令了，"}只能放 <b>nop</b>`;
      else {
        t = `${name}：放 I${j + 1} <code>${esc(show(ins[j], s ? row.off : undefined))}</code>`;
        if (bl.length) t += `（${bl.join("；")}）`;
        if (s && row.off !== ins[j].imm) t += `；它原本在指標更新 addi ${j < ptrUpdate(ins) ? "前面、現在排到 addi 之後" : "後面、現在和 addi 同一個 cycle 或更早"}，位移 ${ins[j].imm} → <b>${row.off}</b>`;
      }
      return t;
    }

    function phase(r, P, S, introCaption) {
      r.push(frame(P, S, 0, introCaption, LS.height));
      S.rows.forEach((row, q) => {
        const parts = [slotText(P, row, 1), slotText(P, row, 0)];
        const offChanged = row.slot[1] !== NONE && row.off !== P.ins[row.slot[1]].imm;
        const line = offChanged ? [LS.memSlot, LS.aluSlot].concat(LS.off) : row.slot[0] === NONE && row.slot[1] === NONE ? LS.ready : [LS.memSlot, LS.aluSlot, LS.prio];
        r.push(frame(P, S, q + 1, `<b>Cycle ${row.c}</b>：${parts.join("。")}。`, line));
      });
    }

    function run(body, k) {
      const n = body.length;
      const S0 = schedule(body);
      const U = unroll(body, k, rename);
      if (U.err) return { err: U.err };
      if (U.out.length > 14) return { err: `展開 ${k} 次後有 ${U.out.length} 條指令，最多 14 條才畫得下，請減少展開次數或指令數。` };
      const S1 = schedule(U.out);
      const rows = Math.max(n, S0.cycles, U.out.length, S1.cycles);
      RH = rows > 16 ? 24 : 30;
      player.resize(W, Y0 + rows * RH + 34);
      const P0 = { ins: body, tag: "o", title: "原本的迴圈本體" };
      const P1 = { ins: U.out, tag: "u", title: `展開 ${k} 次${rename ? " + renaming" : "（不 renaming）"}` };
      const r = new Recorder();
      const ipc0 = n / S0.cycles, ipc1 = U.out.length / S1.cycles;
      const p = ptrUpdate(body);
      phase(r, P0, S0, `雙發射：每個 cycle 發出一個 <b>issue packet</b>，一個 ALU/branch 指令 ＋ 一個 load/store 指令。規則：同一個 packet 裡不能有 RAW；ALU 結果下一個 cycle 就能用，<b>lw 的結果要隔一個 cycle</b>；分支放在最後一個 packet。每個槽依「離迴圈結束最遠（height 最大）」的順序挑第一條可以放的指令。`);
      r.push(frame(P0, S0, S0.rows.length, `原本的迴圈：${n} 條指令用了 <b>${S0.cycles}</b> 個 cycle，IPC = ${n} / ${S0.cycles} = <b>${ipc0.toFixed(2)}</b>（理想是 2）。${2 * S0.cycles - n} 個槽是 nop：指令之間大多互相相依，同一圈裡找不到能一起發出的指令。`, LS.done, { result: `${n} 條 / ${S0.cycles} cycles → IPC ${ipc0.toFixed(2)}` }));
      if (k > 1) {
        const list = U.out.map((x, j) => `I${j + 1} ${show(x)}`);
        const ls = {};
        U.out.forEach((x, j) => { if (x.copy > 0 && U.maps[x.copy].some(([a, b]) => x.dst === b || x.src.includes(b))) ls[j] = "new"; });
        const ex = [{ text: `把本體複製 ${k} 份，指標更新合併成一條：`, cls: "strong" }, { text: `  addi ${rn(body[p].dst)} 每份 ${body[p].imm} → 合併成 ${k * body[p].imm}` }, { text: `  第 t 份的 lw/sw 位移再加 t × (${body[p].imm})` }, { text: "" }];
        if (rename) {
          U.maps.forEach((pairs, t) => { if (t > 0 && pairs.length) ex.push({ text: `第 ${t + 1} 份：${pairs.map(([a, b]) => `${rn(a)} → ${rn(b)}`).join("、")}`, cls: "" }); });
          if (!U.maps.some((q) => q.length)) ex.push({ text: "沒有可以改名的暫存器", cls: "warn" });
        } else ex.push({ text: "不 renaming：每份都用同一組暫存器", cls: "warn" }, { text: "→ 份與份之間有 WAR、WAW" });
        if (U.loopCarried.length) ex.push({ text: `${U.loopCarried.map(rn).join("、")} 先讀後寫：跨圈相依，不能改名`, cls: "warn" });
        const capRen = rename
          ? (U.maps.some((q) => q.length) ? `每份自己算的暫存值（先寫後讀的暫存器）改用新的暫存器，這就是 <b>register renaming</b>：份與份之間的 WAR、WAW（name dependence）消失，只剩真正的 RAW。` : `這段迴圈沒有「先寫後讀」的暫存值可以改名。`)
          : `<b>沒有 renaming</b>：每一份都寫同一組暫存器，第 2 份的 lw 要等第 1 份讀完、寫完同一個暫存器（WAR、WAW），等於還是一份接一份做。`;
        r.push(frame(P1, { rows: [], cycles: 0 }, 0, `<b>Loop unrolling</b>：把迴圈本體複製 ${k} 份（假設圈數是 ${k} 的倍數），${k} 條 addi 合併成一條 <code>addi ${rn(body[p].dst)},${rn(body[p].dst)},${k * body[p].imm}</code> 放在最後、分支也只剩一條：每 ${k} 個元素省下 ${2 * (k - 1)} 條 overhead 指令。第 t 份 lw/sw 的位移改成「原位移 + t × (${body[p].imm})」。${capRen}${U.loopCarried.length ? `${U.loopCarried.map(rn).join("、")} 每份都先讀上一份的值（loop-carried），不能改名，這條相依鏈展開後仍然存在。` : ""}`, rename ? [LS.local, LS.rename, LS.copy, LS.ptr] : [LS.copy, LS.ptr], { listText: list, listStates: ls, extra: ex, leftTitle: P1.title }));
        phase(r, P1, S1, `重新排程展開後的 ${U.out.length} 條指令。指標更新 addi 可以提早：之後的 lw/sw 位移要扣回它減掉的量。${rename ? "改名後不同份的指令互不相干，lw 可以連續發出，把 load 的延遲藏在別份的指令後面。" : "沒有改名，注意看 WAR、WAW 怎麼擋住下一份的 lw。"}`);
        const per0 = S0.cycles, per1 = S1.cycles / k;
        r.push(frame(P1, S1, S1.rows.length, `展開 ${k} 次${rename ? " + renaming" : "、不 renaming"}：${U.out.length} 條用 <b>${S1.cycles}</b> 個 cycle，IPC = ${U.out.length} / ${S1.cycles} = <b>${ipc1.toFixed(2)}</b>（原本 ${ipc0.toFixed(2)}）。換算每個元素（原本的一圈）：${per0} → <b>${+per1.toFixed(2)}</b> cycles，${per0 / per1 > 1.001 ? `快了 ${(per0 / per1).toFixed(2)} 倍` : "沒有變快"}。${rename ? "代價是程式變長、多用了暫存器。" : "可以切換成「rename：開」比較差多少。"}`, LS.done, { result: `${U.out.length} 條 / ${S1.cycles} cycles → IPC ${ipc1.toFixed(2)}（每個元素 ${+per1.toFixed(2)} cycles）`, leftTitle: P1.title }));
      }
      return { frames: r.frames };
    }

    const inp = ui.input(player, { placeholder: "迴圈本體，指令用 ; 隔開", value: "", width: 270 });
    const sp = document.createElement("span");
    sp.textContent = "展開";
    player.toolbar.appendChild(sp);
    const kin = ui.input(player, { value: "4", width: 48, placeholder: "1～4" });
    const DEMO = "lw $t0,0($s1); addu $t0,$t0,$s2; sw $t0,0($s1); addi $s1,$s1,-4; bne $s1,$zero,Loop";
    inp.value = DEMO;
    const bad = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function build() {
      const pr = readProgram(inp, 2, 8);
      if (pr.err) return { el: inp, err: pr.err };
      const ins = pr.ins;
      const br = ins.filter((x) => x.kind === BRANCH).length;
      if (br !== 1 || ins[ins.length - 1].kind !== BRANCH) return { el: inp, err: "迴圈本體的最後一條要是分支（bne 或 beq），而且只能有一條分支。" };
      if (ptrUpdate(ins) === NONE) return { el: inp, err: "迴圈裡要剛好有一條移動指標的指令，例如 addi $s1,$s1,-4（目的和來源是同一個暫存器）。" };
      const k = ui.int(kin, { min: 1, max: 4 });
      if (k === null) return { el: kin, err: "展開次數請輸入 1～4 的整數（1 表示不展開）。" };
      const R = run(ins, k);
      if (R.err) return { el: kin, err: R.err };
      return R;
    }
    function go() { const R = build(); if (R.err) return bad(R.el, R.err); player.load(R.frames); }
    ui.button(player, "排程", go);
    const tg = ui.button(player, "rename：開", () => { rename = !rename; tg.textContent = rename ? "rename：開" : "rename：關"; go(); }, "ghost");
    const ex = (s, k) => () => { inp.value = s; kin.value = String(k); go(); };
    ui.button(player, "標準範例", ex(DEMO, 4), "ghost");
    ui.button(player, "累加（跨圈相依）", ex("lw $t0,0($s1); addu $s2,$s2,$t0; addi $s1,$s1,-4; bne $s1,$zero,Loop", 2), "ghost");
    ui.button(player, "兩個 load", ex("lw $t0,0($s1); lw $t1,400($s1); addu $t0,$t0,$t1; sw $t0,0($s1); addi $s1,$s1,-4; bne $s1,$zero,Loop", 2), "ghost");
    ui.button(player, "相依鏈", ex("lw $t0,0($s1); addu $t1,$t0,$s2; subu $t2,$t1,$s3; sw $t2,0($s1); addi $s1,$s1,-4; bne $s1,$zero,Loop", 2), "ghost");
    [inp, kin].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = build().frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：先把 5 條指令的迴圈排進雙發射的兩個槽（IPC 只有 1.25），再展開 4 次並做 register renaming，重排後 14 條只要 8 個 cycle（IPC 1.75）。可以改程式、展開次數，或按「rename」看不改名時會怎樣。<br>" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫 2：Tomasulo + Reorder Buffer（簡化版）
  // =================================================================
  // 和 C 的 tomasulo() 相同，另外記下每條指令等的是誰
  function tomasulo(ins) {
    const n = ins.length, busy = new Array(32).fill(NONE), cdb = [], t = [];
    let last = 0;
    for (let j = 0; j < n; j++) {
      const x = { issue: j + 1, waitOn: [], srcTag: [] };
      let start = x.issue + 1;
      ins[j].src.forEach((r) => {
        const q = r > 0 ? busy[r] : NONE;
        x.srcTag.push(q);
        if (q !== NONE) { x.waitOn.push(q); if (t[q].wb + 1 > start) start = t[q].wb + 1; }
      });
      x.exS = start; x.exE = start + ins[j].lat - 1;
      if (ins[j].kind === STORE) { x.wb = NONE; x.cdbWait = 0; }
      else { let w = x.exE + 1; while (cdb[w]) w++; cdb[w] = true; x.wb = w; x.cdbWait = w - (x.exE + 1); }
      if (ins[j].dst > 0) busy[ins[j].dst] = j;
      const ok = (x.wb === NONE ? x.exE : x.wb) + 1;
      x.ready = ok; x.commit = Math.max(ok, last + 1);
      last = x.commit;
      t.push(x);
    }
    return { t, total: last };
  }
  // 對照：依序執行（前一條開始執行之前不能開始，沒有改名）
  function inOrder(ins) {
    const n = ins.length, writer = new Array(32).fill(NONE), t = [];
    let last = 0, prevS = 0;
    const cdb = [];
    for (let j = 0; j < n; j++) {
      let start = Math.max(j + 2, prevS);
      ins[j].src.forEach((r) => { const q = r > 0 ? writer[r] : NONE; if (q !== NONE && t[q].wb + 1 > start) start = t[q].wb + 1; });
      const e = start + ins[j].lat - 1;
      let wb = NONE;
      if (ins[j].kind !== STORE) { wb = e + 1; while (cdb[wb]) wb++; cdb[wb] = true; }
      if (ins[j].dst > 0) writer[ins[j].dst] = j;
      const commit = Math.max((wb === NONE ? e : wb) + 1, last + 1);
      t.push({ exS: start, wb }); last = commit; prevS = start;
    }
    return { total: last, exS: t.map((q) => q.exS) };
  }

  register("tomasulo-rob", function (root) {
    const W = 880;
    const player = new Player(root, {
      title: "Tomasulo and ROB 動態排程與重排序緩衝區",
      width: W, height: 380, code: CODE_TOMA, wide: true,
      legend: [["default", "已發出，等運算元"], ["active", "執行中"], ["new", "結果已寫回 ROB（還沒 commit）"], ["found", "已 commit"], ["compare", "這個 cycle 有事件"]],
    });
    const COL = { rob: 34, ins: 178, issue: 344, ex: 428, wb: 512, cm: 590 }, Y0 = 76, RH = 36, RX = 664;

    function frame(ins, S, c, caption, line, opt) {
      opt = opt || {};
      const nodes = [], labels = [], n = ins.length;
      labels.push({ id: "cy", x: 14, y: 22, text: c ? `Cycle ${c}` : "指令依序進入 ROB", cls: "strong", anchor: "start" });
      [["rob", "ROB"], ["ins", "指令"], ["issue", "ISSUE"], ["ex", "EXECUTE"], ["wb", "WRITE"], ["cm", "COMMIT"]].forEach(([k, t]) =>
        labels.push({ id: "h" + k, x: COL[k], y: 50, text: t, cls: "title", anchor: "middle" }));
      const status = [];
      ins.forEach((x, j) => {
        const T = S.t[j], y = Y0 + j * RH;
        let st = "ghost";
        if (c >= T.issue) st = "default";
        if (c >= T.exS && c <= T.exE) st = "active";
        if (T.wb !== NONE ? c >= T.wb : c > T.exE) st = "new";
        if (c >= T.commit) st = "found";
        if (opt.final) st = "found";
        status.push(st);
        const ev = c && [T.issue, T.exS, T.wb, T.commit].includes(c);
        labels.push({ id: "r" + j, x: COL.rob, y, text: "#" + (j + 1), cls: ev ? "strong" : "", anchor: "middle" });
        nodes.push({ id: "n" + j, shape: "box", x: COL.ins, y, w: 236, h: RH - 8, label: show(x), state: ev && !opt.final ? "compare" : st });
        const cell = (k, v, on) => { if (v !== "") labels.push({ id: `${k}${j}`, x: COL[k], y, text: v, cls: on ? "warn" : "", anchor: "middle" }); };
        if (c >= T.issue || opt.final) cell("issue", String(T.issue), c === T.issue);
        if (c >= T.exS || opt.final) { const e = opt.final ? T.exE : Math.min(T.exE, c); cell("ex", e > T.exS ? `${T.exS}–${e}` : String(T.exS), c >= T.exS && c <= T.exE); }
        if (opt.final || (T.wb !== NONE ? c >= T.wb : c > T.exE)) cell("wb", T.wb === NONE ? "—" : String(T.wb), c === T.wb);
        if (c >= T.commit || opt.final) cell("cm", String(T.commit), c === T.commit);
      });
      // 右邊：register status（rename 表）
      labels.push({ id: "rs", x: RX, y: 50, text: "REGISTER STATUS", cls: "title", anchor: "start" });
      const map = {};
      ins.forEach((x, j) => { if (x.dst > 0 && c >= S.t[j].issue && c < S.t[j].commit) map[x.dst] = j; });
      const regs = Object.keys(map).map(Number).sort((a, b) => a - b);
      if (!regs.length) labels.push({ id: "rs0", x: RX, y: Y0, text: c ? "全部都在暫存器檔" : "（還沒有指令）", cls: "", anchor: "start" });
      regs.forEach((r, q) => labels.push({ id: "rs" + r, x: RX, y: Y0 + q * 26, text: `${rn(r)} ← ROB #${map[r] + 1}${status[map[r]] === "new" ? "（值在 ROB）" : ""}`, cls: "", anchor: "start" }));
      if (opt.result) labels.push({ id: "res", x: 14, y: Y0 + n * RH + 6, text: opt.result, cls: "strong", anchor: "start" });
      return { nodes, edges: [], labels, caption, line };
    }

    function run(ins) {
      const S = tomasulo(ins), n = ins.length, r = new Recorder();
      player.resize(W, Math.max(300, Y0 + n * RH + 36));
      r.push(frame(ins, S, 0, `規則（簡化版）：每個 cycle <b>依序發出（issue）</b>一條指令到 reservation station 與 ROB；運算元都到齊就開始執行，所以可以<b>亂序執行</b>；執行完的下一個 cycle 經 CDB（一個 cycle 只能一條）把結果廣播給等它的指令並寫進 ROB；ROB 頭的指令結果好了才 <b>commit</b>，一個 cycle 一條，<b>依序</b>寫回暫存器。延遲：add/sub 類 1、lw 2、mul 3 個 cycle；功能單元與 reservation station 都假設夠用，load 和 store 的位址也假設不衝突。`, null));
      for (let c = 1; c <= S.total; c++) {
        const ev = [], line = [];
        ins.forEach((x, j) => {
          const T = S.t[j], I = `#${j + 1} <code>${esc(show(x))}</code>`;
          if (T.issue === c) {
            const w = T.srcTag.map((q, s) => (q !== NONE && T.exS > c + 1 ? `${rn(x.src[s])} 等 #${q + 1}` : null)).filter(Boolean);
            ev.push(`發出 ${I}${w.length ? `（${w.join("、")}，在 reservation station 裡等）` : ""}${x.dst > 0 ? `；之後讀 ${rn(x.dst)} 的指令改等 ROB #${j + 1}` : ""}`);
            line.push(LT.issue, LT.rename);
          }
          if (T.exS === c) {
            const late = T.exS > T.issue + 1;
            const why = late ? `等到 #${T.waitOn.filter((q) => S.t[q].wb + 1 === c).map((q) => q + 1).join("、#")} 在 cycle ${c - 1} 廣播` : "";
            const ooo = ins.some((_, i) => i < j && S.t[i].exS > c) ? "，比前面的指令先執行（亂序）" : "";
            const note = [x.lat > 1 ? `執行 ${x.lat} 個 cycle` : "", why].filter(Boolean).join("，");
            ev.push(`${I} 開始執行${note ? `（${note}）` : ""}${ooo}`);
            line.push(late ? LT.wait : LT.ex[0], LT.ex[1]);
          }
          if (T.wb === c) { ev.push(`${I} 經 CDB 廣播結果、寫進 ROB${T.cdbWait ? `（CDB 被佔用，晚 ${T.cdbWait} 個 cycle）` : ""}`); line.push(T.cdbWait ? LT.cdb : LT.wb); }
          if (T.commit === c) { ev.push(`<b>commit</b> ${I}${x.kind === STORE ? "，這時才真的寫進記憶體" : `，${rn(x.dst)} 寫回暫存器檔`}`); line.push(LT.commit); }
        });
        const waiting = ins.map((_, j) => j).filter((j) => S.t[j].ready <= c && S.t[j].commit > c);
        if (waiting.length) ev.push(`${waiting.map((j) => "#" + (j + 1)).join("、")} 結果已經好了，但前面還有指令沒 commit，只能在 ROB 裡等（依序 commit）`);
        r.push(frame(ins, S, c, `<b>Cycle ${c}</b>：${ev.length ? ev.join("；") : "沒有新事件，執行中的指令繼續算"}。`, line.length ? [...new Set(line)] : LT.wait));
      }
      const IO = inOrder(ins), io = IO.total;
      const early = ins.map((_, j) => j).filter((j) => S.t[j].exS < IO.exS[j]).map((j) => "#" + (j + 1));
      const cmp = io > S.total ? `，亂序執行省下 ${io - S.total} 個 cycle` : "，總時間一樣：最後被相依鏈和依序 commit 卡住";
      r.push(frame(ins, S, S.total, `全部 commit，共 <b>${S.total}</b> 個 cycle。若改成依序執行（前一條開始執行之前不能開始，也沒有改名），要 ${io} 個 cycle${cmp}${early.length ? `；${early.join("、")} 比依序執行提早開始` : ""}。Execute、Write 欄是亂序的，Commit 欄一定由小到大：例外或分支猜錯時，ROB 裡還沒 commit 的指令可以整批丟掉。`, LT.done, { final: true, result: `動態排程 ${S.total} cycles；依序執行 ${io} cycles` }));
      return r.frames;
    }

    const inp = ui.input(player, { placeholder: "指令用 ; 隔開，2～7 行，不含分支", value: "", width: 270 });
    const DEMO = "lw $t0,0($s0); mul $t1,$t0,$s1; sub $t0,$s4,$s5; mul $t2,$t0,$s2; add $t3,$t1,$t2; sw $t3,4($s0)";
    inp.value = DEMO;
    const bad = (msg) => {
      inp.classList.add("is-error"); setTimeout(() => inp.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function read() {
      const pr = readProgram(inp, 2, 7);
      if (pr.err) return pr;
      if (pr.ins.some((x) => x.kind === BRANCH)) return { err: "這個動畫不處理分支，請拿掉 bne / beq（推測執行看下方的圖說明）。" };
      return pr;
    }
    function go() { const pr = read(); if (pr.err) return bad(pr.err); player.load(run(pr.ins)); }
    ui.button(player, "執行", go);
    const ex = (s) => () => { inp.value = s; go(); };
    ui.button(player, "CDB 衝突", ex("mul $t0,$s0,$s1; lw $t1,0($s2); add $t2,$s3,$s4; add $t3,$t0,$t1"), "ghost");
    ui.button(player, "WAR / WAW 改名", ex("mul $t0,$s0,$s1; add $t1,$t0,$s2; add $t0,$s3,$s4; sub $t2,$t0,$s5"), "ghost");
    ui.button(player, "全部相依", ex("lw $t0,0($s0); add $t1,$t0,$s1; mul $t2,$t1,$t1; sw $t2,0($s0)"), "ghost");
    inp.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run(DEMO.split(";").map(norm).map(parseLine));
    demo[0].caption = iconHTML("play") + " 按播放看示範：#2 mul 要等 #1 lw；#3 sub 寫 $t0，和 #1 撞名（WAW）、和 #2 要讀的 $t0 撞名（WAR），靠改名成 ROB 編號不用等，比 #2 先執行；#4 讀的 $t0 是 #3 的新值。結果亂序算出來，但 commit 一定照順序。<br>" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h) => ({ id, label, shape: "box", x, y, w, h: h || 30, state: st || "default" });
  const arrow = (from, to, st, dashed) => ({ from, to, state: st || "default", directed: true, dashed: !!dashed });

  // 圖 1：雙發射的 issue packet 時序
  figure("ilp-issue-packet", () => {
    const nodes = [], labels = [];
    const ST = ["IF", "ID", "EX", "MEM", "WB"], CW = 70, X0 = 250, cx = (c) => X0 + (c - 0.5) * CW, ry = (j) => 66 + j * 36;
    const P = [["ALU/branch", "addi $s1,$s1,-4"], ["load/store", "lw $t0,0($s1)"], ["ALU/branch", "nop"], ["load/store", "lw $t1,12($s1)"], ["ALU/branch", "addu $t0,$t0,$s2"], ["load/store", "lw $t2,8($s1)"]];
    for (let c = 1; c <= 7; c++) labels.push({ id: "c" + c, x: cx(c), y: 32, text: String(c), cls: "title", anchor: "middle" });
    P.forEach(([slot, t], j) => {
      const pk = Math.floor(j / 2);
      labels.push({ id: "i" + j, x: 16, y: ry(j), text: t, cls: t === "nop" ? "" : "strong", anchor: "start" });
      ST.forEach((s, k) => nodes.push(box(`n${j}_${k}`, s, cx(pk + k + 1), ry(j), CW - 8, t === "nop" ? "ghost" : slot === "ALU/branch" ? "compare" : "active", 28)));
    });
    labels.push({ id: "k0", x: 16, y: ry(6) + 8, text: "藍色：ALU/branch 槽　橘色：load/store 槽　每兩列是同一個 packet，一起前進", anchor: "start" });
    labels.push({ id: "k1", x: 16, y: ry(6) + 32, text: "第 5～7 cycle 每個 cycle 有 2 條指令完成 → 理想 CPI = 0.5、IPC = 2", cls: "warn", anchor: "start" });
    return { width: 760, height: 330, nodes, labels, edges: [] };
  });

  // 圖 2：renaming 前後
  figure("ilp-rename", () => {
    const L = ["I1 add $t1,$t2,$t3", "I2 sub $t4,$t1,$t5", "I3 add $t1,$t6,$t7", "I4 or  $t2,$t1,$t4"];
    const R2 = ["I1 add $t1,$t2,$t3", "I2 sub $t4,$t1,$t5", "I3 add $s0,$t6,$t7", "I4 or  $t2,$s0,$t4"];
    const nodes = [], labels = [], edges = [];
    const pos = [[215, 66], [98, 156], [332, 156], [215, 246]];
    [[L, 0, "改名前"], [R2, 430, "I3、I4 的 $t1 改成 $s0"]].forEach(([P, dx, title], g) => {
      labels.push({ id: "t" + g, x: 215 + dx, y: 24, text: title, cls: "title", anchor: "middle" });
      P.forEach((t, j) => nodes.push(box(`${g}n${j}`, t, pos[j][0] + dx, pos[j][1], 180, g && j >= 2 ? "new" : !g && j === 2 ? "active" : "default", 32)));
      const e = (i, j, st, txt, lx, ly, anc) => {
        edges.push(arrow(`${g}n${i}`, `${g}n${j}`, st, st === "removed"));
        labels.push({ id: `${g}e${i}${j}`, x: lx + dx, y: ly, text: txt, cls: st === "removed" ? "warn" : "ok", anchor: anc });
      };
      e(0, 1, "found", "RAW $t1", 150, 106, "end");
      if (!g) { e(0, 2, "removed", "WAW $t1", 282, 106, "start"); e(1, 2, "removed", "WAR $t1", 215, 188, "middle"); }
      e(1, 3, "found", "RAW $t4", 150, 210, "end");
      e(2, 3, "found", g ? "RAW $s0" : "RAW $t1", 282, 210, "start");
    });
    labels.push({ id: "w1", x: 16, y: 300, text: "綠色實線：RAW（真的要等）　紅色虛線：WAR、WAW（只是名字撞到）", anchor: "start" });
    labels.push({ id: "w2", x: 16, y: 324, text: "改名後 I3 和 I1、I2 無關，可以和 I1 同時執行；RAW 的箭頭一條都沒少", cls: "warn", anchor: "start" });
    return { width: 860, height: 340, nodes, labels, edges };
  });

  // 圖 3：動態排程管線
  figure("ilp-dynamic-pipeline", () => {
    const nodes = [
      box("f", "Instruction fetch + decode（依序發出）", 380, 40, 440, "compare", 36),
      box("r1", "保留站 RS", 130, 130, 120, "default", 34), box("r2", "保留站 RS", 300, 130, 120, "default", 34),
      box("r3", "保留站 RS", 460, 130, 120, "default", 34), box("r4", "保留站 RS", 630, 130, 140, "default", 34),
      box("u1", "Integer", 130, 210, 120, "active", 34), box("u2", "Integer", 300, 210, 120, "active", 34),
      box("u3", "FP / mul", 460, 210, 120, "active", 34), box("u4", "Load / Store", 630, 210, 140, "active", 34),
      box("c", "Commit unit：Reorder Buffer（依序 commit）", 380, 310, 480, "found", 36),
    ];
    const edges = [arrow("f", "r1"), arrow("f", "r2"), arrow("f", "r3"), arrow("f", "r4"),
      arrow("r1", "u1"), arrow("r2", "u2"), arrow("r3", "u3"), arrow("r4", "u4"),
      arrow("u1", "c", "new"), arrow("u2", "c", "new"), arrow("u3", "c", "new"), arrow("u4", "c", "new")];
    const labels = [
      { id: "l0", x: 16, y: 90, text: "依序", cls: "title", anchor: "start" },
      { id: "l2", x: 16, y: 172, text: "亂序", cls: "title", anchor: "start" },
      { id: "l3", x: 16, y: 270, text: "結果經 CDB 廣播", cls: "", anchor: "start" },
      { id: "l4", x: 16, y: 360, text: "依序", cls: "title", anchor: "start" },
      { id: "l5", x: 380, y: 360, text: "commit 時才寫暫存器檔與記憶體", cls: "warn", anchor: "middle" },
    ];
    return { width: 760, height: 380, nodes, labels, edges };
  });

  // 圖 4：推測執行與 flush
  figure("ilp-speculation", () => {
    const rows = [["#1 lw $t0,0($s0)", "found", "已 commit"], ["#2 beq $t0,$zero,L", "active", "猜 not taken，還在算"], ["#3 add $t1,$t1,$t2", "removed", "推測執行：結果已算好"], ["#4 sw $t1,0($s1)", "removed", "推測執行：還沒寫記憶體"], ["#5 sub $t3,$t3,$t4", "removed", "推測執行"]];
    const nodes = [], labels = [];
    labels.push({ id: "h", x: 200, y: 26, text: "ROB（上面是頭）", cls: "title", anchor: "middle" });
    rows.forEach(([t, st, note], j) => {
      nodes.push(box("r" + j, t, 200, 62 + j * 46, 290, st, 34));
      labels.push({ id: "n" + j, x: 366, y: 62 + j * 46, text: note, cls: "", anchor: "start" });
    });
    labels.push({ id: "a", x: 16, y: 300, text: "beq 算出來其實 taken → #3～#5 整批清掉，暫存器檔與記憶體都沒被動過", cls: "warn", anchor: "start" });
    labels.push({ id: "b", x: 16, y: 324, text: "猜對 → 照順序 commit，推測的結果直接生效，沒有損失", anchor: "start" });
    return { width: 700, height: 340, nodes, labels, edges: [] };
  });
})();
