/* =====================================================================
   Exceptions（例外處理）主題的視覺化
   - exception-pipeline : 五級管線時序圖（指令 × 週期）。選一條或兩條指令發生例外，
                          逐週期看偵測、flush、EPC／Cause 存什麼、handler 從哪個週期開始抓；
                          可切換「偵測到就處理」與「記錄到 MEM 才依序處理」
   - 靜態圖：事件分類、MIPS 處理流程、多週期 datapath 的新增硬體與狀態、管線 datapath 的 flush 訊號
   右側程式碼由 .work/build.py 從 code/computer-organization/exceptions.c 原封不動抽出
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // @@CODE-BEGIN（由 .work/build.py 從 code/computer-organization/exceptions.c 原封不動抽出）
  const CODE = [
    "void takeException(CP0 *cp0, unsigned pcPlus4, ExcType t, int store) {",
    "  cp0->EPC = pcPlus4;                       /* 管線裡跟著指令走的是 PC + 4，handler 要再減 4 */",
    "  cp0->Cause = excCode(t, store) << 2;      /* 記錄原因，ExcCode 放在第 2～6 位元 */",
    "  cp0->PC = HANDLER;                        /* 下一個週期從 handler 的第一條開始抓 */",
    "}",
    "",
    "int simulate(Mode m, const Exc *e, int ne, Trace *tr, CP0 *cp0) {",
    "  ExcType pending[N + 1] = { NONE };",
    "  int fetchProg = 1;                        /* IF 還在照順序抓程式的指令 */",
    "  memset(tr, 0, sizeof *tr);",
    "  for (int c = 1; c <= MAXC; c++) {",
    "    if (fetchProg && c <= N) tr->fetched[c] = 1;      /* 第 c 條在第 c 週期進入 IF */",
    "    int take = 0;",
    "    ExcType tt = NONE;",
    "    for (int k = 1; k <= N; k++) {                    /* 由最早的指令往後找 */",
    "      int s = c - k + 1;",
    "      if (!tr->fetched[k] || tr->flushAt[k] || s < 1 || s > 5) continue;",
    "      for (int i = 0; i < ne; i++)",
    "        if (e[i].k == k && DETECT_STAGE[e[i].t] == s && pending[k] == NONE)",
    "          pending[k] = e[i].t;                        /* 偵測到：先記在管線暫存器裡 */",
    "      if (pending[k] == NONE) continue;",
    "      if (!take && (m == TAKE_AT_DETECT || s == 4)) { take = k; tt = pending[k]; }  /* 最早的優先 */",
    "    }",
    "    if (take) {",
    "      for (int k = take; k <= N; k++)                 /* 出錯的指令和它後面的全部 flush */",
    "        if (tr->fetched[k] && !tr->flushAt[k]) tr->flushAt[k] = c;",
    "      for (int h = 0; h < tr->nh; h++)                /* 已經抓進來的 handler 指令也要丟掉 */",
    "        if (!tr->hFlush[h] && c - tr->hFetch[h] < 5) tr->hFlush[h] = c;",
    "      takeException(cp0, prog[take].pc + 4, tt, prog[take].store);",
    "      Taken *t = &tr->taken[tr->ntaken++];",
    "      t->cycle = c; t->k = take; t->t = tt; t->epc = cp0->EPC; t->cause = cp0->Cause;",
    "      fetchProg = 0;",
    "      tr->nh = 0;                                     /* handler 從頭重新抓 */",
    "    } else if (!fetchProg && tr->nh < 2) {",
    "      tr->hFetch[tr->nh] = c; tr->hFlush[tr->nh] = 0; tr->nh++;",
    "    }",
    "    if (!fetchProg && tr->nh == 2 && c >= tr->hFetch[1]) {",
    "      int busy = 0;                                   /* 前面的指令都寫回了才停止模擬 */",
    "      for (int k = 1; k <= N; k++)",
    "        if (tr->fetched[k] && !tr->flushAt[k] && k + 4 > c) busy = 1;",
    "      if (!busy) { tr->lastCycle = c; break; }",
    "    }",
    "    if (tr->ntaken == 4) { tr->lastCycle = c; break; }",
    "  }",
    "  if (!tr->lastCycle) tr->lastCycle = MAXC;",
    "  return tr->ntaken;",
    "}"
  ];
  // @@CODE-END
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;

  const STAGE = ["", "IF", "ID", "EX", "MEM", "WB"];
  const DETECT = { IF: 1, ID: 2, EX: 3, MEM: 4 };
  const EXC = {
    IF: { name: "指令 page fault", why: "要抓的指令所在的頁不在記憶體（TLB／頁表找不到）" },
    ID: { name: "未定義指令", why: "解碼時發現 opcode 不是合法的指令" },
    EX: { name: "算術溢位", why: "ALU 算出的有號結果超出 32 位元範圍" },
    MEM: { name: "資料 page fault", why: "要讀寫的資料所在的頁不在記憶體" },
  };
  const HANDLER = 0x80000180;
  const PROG = [
    null,
    { text: "lw  $t0, 0($a0)", pc: 0x60, arith: 0, mem: 1, store: 0 },
    { text: "add $t1, $a1, $a2", pc: 0x64, arith: 1, mem: 0, store: 0 },
    { text: "sub $t2, $t1, $a3", pc: 0x68, arith: 1, mem: 0, store: 0 },
    { text: "sw  $t2, 4($a0)", pc: 0x6c, arith: 0, mem: 1, store: 1 },
    { text: "or  $t3, $a1, $a2", pc: 0x70, arith: 0, mem: 0, store: 0 },
    { text: "and $t4, $t3, $a3", pc: 0x74, arith: 0, mem: 0, store: 0 },
  ];
  const N = 6, MAXC = 16;
  const HTEXT = ["mfc0 $k0, $13", "mfc0 $k1, $14"];
  const HWHY = ["讀 Cause", "讀 EPC"];
  const hex = (v) => "0x" + v.toString(16).toUpperCase();
  const excCode = (t, store) => ({ IF: 2, MEM: store ? 3 : 2, ID: 10, EX: 12 }[t]);
  const CODE_NAME = { 2: "TLBL", 3: "TLBS", 10: "RI", 12: "Ov" };
  const canHappen = (k, t) => (t === "EX" ? !!PROG[k].arith : t === "MEM" ? !!PROG[k].mem : true);

  /** 和 C 的 simulate() 相同的邏輯，另外把每個週期發生的事記下來給動畫用 */
  function simulate(mode, exc) {
    const pending = {}, detAt = {}, fetched = {}, flushAt = {};
    const hAll = []; let hCur = [];                 // hAll：所有抓過的 handler 指令（含被 flush 的）
    const takes = [], log = [];
    let fetchProg = true, last = 0;
    for (let c = 1; c <= MAXC; c++) {
      const ev = { c, fetch: null, det: [], take: null, hfetch: null, hflush: [] };
      if (fetchProg && c <= N) { fetched[c] = true; ev.fetch = c; }
      let take = 0, tt = null;
      for (let k = 1; k <= N; k++) {
        const s = c - k + 1;
        if (!fetched[k] || flushAt[k] || s < 1 || s > 5) continue;
        for (const e of exc)
          if (e.k === k && DETECT[e.t] === s && !pending[k]) { pending[k] = e.t; detAt[k] = c; ev.det.push({ k, t: e.t }); }
        if (!pending[k]) continue;
        if (!take && (mode === "detect" || s === 4)) { take = k; tt = pending[k]; }
      }
      if (take) {
        const fl = [];
        for (let k = take; k <= N; k++) if (fetched[k] && !flushAt[k]) { flushAt[k] = c; fl.push(k); }
        for (const h of hCur) if (!h.flushAt && c - h.fetch < 5) { h.flushAt = c; ev.hflush.push(h); }
        const epc = PROG[take].pc + 4, cause = excCode(tt, PROG[take].store) << 2;
        ev.take = { k: take, t: tt, epc, cause, flushed: fl, stage: c - take + 1 };
        takes.push(Object.assign({ c }, ev.take));
        fetchProg = false;
        hCur = [];
      } else if (!fetchProg && hCur.length < 2) {
        const h = { n: hCur.length, fetch: c, flushAt: 0 };
        hCur.push(h); hAll.push(h); ev.hfetch = h;
      }
      log.push(ev);
      if (!fetchProg && hCur.length === 2 && c >= hCur[1].fetch) {
        let busy = false;
        for (let k = 1; k <= N; k++) if (fetched[k] && !flushAt[k] && k + 4 > c) busy = true;
        if (!busy) { last = c; break; }
      }
      if (takes.length === 4) { last = c; break; }
    }
    if (!last) last = MAXC;
    return { pending, detAt, fetched, flushAt, hAll, takes, log, last };
  }

  // ---------- 版面 ----------
  const X0 = 262, CW = 54, Y0 = 62, RH = 38;
  const cx = (c) => X0 + (c - 0.5) * CW;

  const rowsOf = (sim) => Object.keys(sim.fetched).length + sim.hAll.length;
  const heightOf = (sim) => Y0 + rowsOf(sim) * RH + (sim.takes.length > 1 ? 88 : 64);

  function buildFrame(sim, upto, opt) {
    // upto：畫到第幾個週期；opt.phase："det"（只標偵測）／"flush"／"regs"／"done"
    const nodes = [], labels = [], pointers = [];
    const cols = sim.last;
    for (let c = 1; c <= cols; c++)
      nodes.push({ id: "hd" + c, label: String(c), shape: "box", x: cx(c), y: 26, w: CW - 8, h: 26, state: c === upto ? "compare" : "muted" });
    labels.push({ id: "hdt", x: 14, y: 31, text: "指令 ＼ 週期", anchor: "start", cls: "strong" });
    let row = 0;
    const rowY = () => Y0 + row * RH;
    for (let k = 1; k <= N; k++) {
      if (!sim.fetched[k]) continue;
      const y = rowY();
      nodes.push({ id: "chip" + k, label: "I" + k, shape: "box", x: 26, y, w: 32, h: 26, tone: "g" + k });
      labels.push({ id: "rl" + k, x: 48, y: y + 5, text: `${hex(PROG[k].pc)}  ${PROG[k].text}`, anchor: "start" });
      for (let c = k; c <= Math.min(upto, k + 4); c++) {
        const s = c - k + 1, f = sim.flushAt[k];
        const flushKnown = f && (f < upto || (f === upto && opt.phase !== "det"));
        const node = { id: `c${k}_${c}`, shape: "box", x: cx(c), y, w: CW - 6, h: 28, label: STAGE[s], tone: "g" + k, state: "default" };
        if (sim.detAt[k] && c >= sim.detAt[k]) node.state = "active";
        if (flushKnown && c === f) node.state = "removed";
        if (flushKnown && c > f) { node.label = "nop"; node.state = "ghost"; delete node.tone; }
        nodes.push(node);
      }
      row++;
    }
    sim.hAll.forEach((h, i) => {
      if (h.fetch > upto) return;
      const y = rowY();
      nodes.push({ id: "hchip" + i, label: "H" + (h.n + 1), shape: "box", x: 26, y, w: 32, h: 26, state: "new" });
      labels.push({ id: "hl" + i, x: 48, y: y + 5, text: `${hex(HANDLER + 4 * h.n)}  ${HTEXT[h.n]}`, anchor: "start" });
      for (let c = h.fetch; c <= Math.min(upto, h.fetch + 4); c++) {
        const s = c - h.fetch + 1, f = h.flushAt;
        const flushKnown = f && (f < upto || (f === upto && opt.phase !== "det"));
        const node = { id: `h${i}_${c}`, shape: "box", x: cx(c), y, w: CW - 6, h: 28, label: STAGE[s], state: "new" };
        if (flushKnown && c === f) node.state = "removed";
        if (flushKnown && c > f) { node.label = "nop"; node.state = "ghost"; }
        nodes.push(node);
      }
      row++;
    });
    // 暫存器：只顯示到目前為止最後一次處理的結果
    const yR = Y0 + rowsOf(sim) * RH + 4;
    let epc = "—", cause = "—", pc;
    const done = sim.takes.filter((t) => t.c < upto || (t.c === upto && (opt.phase === "regs" || opt.phase === "done")));
    if (done.length) {
      const t = done[done.length - 1];
      epc = `${hex(t.epc)}（I${t.k} 的 PC + 4）`;
      cause = `${hex(t.cause)}（ExcCode ${t.cause >> 2} = ${CODE_NAME[t.cause >> 2]}）`;
    }
    const ev = sim.log[upto - 1];
    if (ev && ev.take && (opt.phase === "regs" || opt.phase === "done")) pc = hex(HANDLER) + "（handler 入口）";
    else if (done.length) {
      const hs = sim.hAll.filter((h) => h.fetch <= upto && !h.flushAt).length;
      pc = hex(HANDLER + 4 * hs);
    } else pc = hex(0x60 + 4 * Math.min(upto, N));
    labels.push({ id: "rp", x: 14, y: yR, text: `下一個週期要抓的 PC：${pc}`, anchor: "start" });
    labels.push({ id: "re", x: 14, y: yR + 24, text: `EPC：${epc}`, anchor: "start", cls: done.length ? "strong" : "" });
    labels.push({ id: "rc", x: 14, y: yR + 48, text: `Cause：${cause}`, anchor: "start", cls: done.length ? "strong" : "" });
    if (sim.takes.length > 1 && done.length > 1)
      labels.push({ id: "rw", x: 14, y: yR + 72, text: "第一次存的 EPC、Cause 已被覆寫", anchor: "start", cls: "warn" });
    return { nodes, edges: [], pointers, labels };
  }

  const nm = (k) => `I${k} <code>${esc(PROG[k].text.replace(/\s+/g, " "))}</code>`;

  function run(mode, exc) {
    const sim = simulate(mode, exc);
    const r = new Recorder();
    const W = X0 + sim.last * CW + 16;
    const push = (upto, phase, caption, line) => {
      const f = buildFrame(sim, upto, { phase });
      f.caption = caption; f.line = line; r.push(f);
    };
    const desc = exc.map((e) => `${nm(e.k)} 在 ${e.t} 發生${EXC[e.t].name}`).join("；");
    push(0, "det", `程式依序執行 6 條指令（假設沒有資料危障造成的 stall）。這次設定：${desc}。處理時機：${mode === "detect" ? "<b>偵測到就處理</b>" : "<b>先記錄，等指令走到 MEM 才依序處理</b>"}。`, null);
    for (const ev of sim.log) {
      const c = ev.c;
      const parts = [];
      if (ev.fetch) parts.push(`IF 抓 ${nm(ev.fetch)}`);
      if (ev.hfetch) parts.push(`IF 從 ${hex(HANDLER + 4 * ev.hfetch.n)} 抓 handler 的第 ${ev.hfetch.n + 1} 條 <code>${HTEXT[ev.hfetch.n]}</code>（${HWHY[ev.hfetch.n]}）`);
      if (!ev.det.length && !ev.take) {
        let extra = "";
        const wb = [];
        for (let k = 1; k <= N; k++) if (sim.fetched[k] && !(sim.flushAt[k] && sim.flushAt[k] <= c) && k + 4 === c) wb.push(k);
        if (wb.length && sim.takes.length && sim.takes[0].c < c) extra = `；I${wb[0]} 在出錯指令之前，照常在 WB 寫回`;
        const carry = Object.keys(sim.detAt).filter((k) => sim.detAt[k] < c && !(sim.flushAt[k] && sim.flushAt[k] < c)).map(Number);
        if (mode === "mem" && carry.length && !ev.hfetch) extra += `；I${carry[0]} 帶著例外記錄往下走，寫入動作都被關掉`;
        push(c, "det", `週期 ${c}：${parts.join("；") || "沒有新指令進入 IF"}${extra}。`, ev.hfetch ? ln("tr->hFetch[tr->nh] = c;") : ln("if (fetchProg && c <= N)"));
        continue;
      }
      for (const d of ev.det) {
        const s = c - d.k + 1;
        let cap = `週期 ${c}：${nm(d.k)} 在 ${STAGE[s]} 偵測到<b>${EXC[d.t].name}</b>：${EXC[d.t].why}。`;
        let line = ln("pending[k] = e[i].t;");
        if (mode === "mem" && s !== 4) { cap += `先記在 ${STAGE[s]}/${STAGE[s + 1]} 管線暫存器裡、關掉它的寫入，等它走到 MEM 再處理。`; line = ln("if (!take && (m == TAKE_AT_DETECT || s == 4))"); }
        else if (ev.take && ev.take.k !== d.k) cap += `但同一個週期 I${ev.take.k} 也有例外，而且它比較早，<b>先處理最早的指令</b>，I${d.k} 會跟著被 flush。`;
        else if (ev.take) cap += "這個週期就要處理。";
        const others = parts.filter((_, i) => !(i === 0 && ev.fetch === d.k));
        if (others.length) cap += `（同時：${others.join("；")}）`;
        push(c, "det", cap, line);
      }
      if (ev.take) {
        const t = ev.take;
        const later = t.flushed.filter((k) => k !== t.k);
        const before = [];
        for (let k = 1; k < t.k; k++) if (sim.fetched[k] && !(sim.flushAt[k] && sim.flushAt[k] <= c)) before.push("I" + k);
        if (!ev.det.some((d) => d.k === t.k))
          push(c, "det", `週期 ${c}：${nm(t.k)} 帶著先前記錄的${EXC[t.t].name}走到 MEM，前面的指令都已經離開管線，現在依程式順序處理它。`, ln("if (!take && (m == TAKE_AT_DETECT || s == 4))"));
        let cap = `flush：${nm(t.k)} 本身${t.stage < 5 ? "還沒寫回，" : ""}變成 bubble，不會改到暫存器或記憶體`;
        if (later.length) cap += `；它後面的 ${later.map((k) => "I" + k).join("、")} 也全部清成 bubble`;
        if (ev.hflush.length) cap += `；已經抓進來的 handler 指令也被丟掉`;
        cap += before.length ? `。前面的 ${before.join("、")} 照常做完，這就是 precise exception。` : "。";
        if (sim.takes.length > 1 && sim.takes[0].c < c) cap += ` 注意：I${t.k} 比上一次處理的指令更早，硬體只好再處理一次，上一次存的 EPC 被蓋掉。`;
        push(c, "flush", cap, ln(ev.hflush.length ? "已經抓進來的 handler" : "for (int k = take; k <= N; k++)"));
        push(c, "regs", `同一個週期寫入：EPC ← ${hex(t.epc)}（I${t.k} 的 PC + 4，handler 要減 4 才得到出錯指令 ${hex(PROG[t.k].pc)}）；Cause ← ${hex(t.cause)}（ExcCode ${t.cause >> 2} = ${CODE_NAME[t.cause >> 2]}，${EXC[t.t].name}）；PC ← ${hex(HANDLER)}。`, [ln("cp0->EPC = pcPlus4;"), ln("cp0->Cause ="), ln("cp0->PC = HANDLER;")]);
      }
    }
    const t = sim.takes[sim.takes.length - 1];
    let sum = `總結：共處理 ${sim.takes.length} 次例外，最後由 I${t.k} 的${EXC[t.t].name}進入 handler，EPC − 4 = ${hex(PROG[t.k].pc)} 就是出錯的指令。`;
    sum += t.t === "IF" || t.t === "MEM" ? ` OS 把需要的頁讀進記憶體後，用 eret 回到 ${hex(PROG[t.k].pc)} 重新執行 I${t.k}。` : " 溢位、未定義指令沒辦法「修好再重做」，OS 通常回報錯誤並終止程式。";
    if (sim.takes.length > 1) sum += " 先被處理的是比較晚的指令，又被更早的指令蓋掉：白做一次、EPC 被覆寫。改用「記錄到 MEM 才處理」就只會處理一次。";
    else if (exc.length > 1) {
      const lost = exc.find((e) => e.k !== t.k);
      sum += ` I${lost.k} 的${EXC[lost.t].name}被 flush 掉了，重新執行到它時會再發生一次，到時候再處理。`;
    }
    push(sim.last, "done", sum, ln("if (!busy)"));
    return { frames: r.frames, W, H: heightOf(sim) };
  }

  register("exception-pipeline", function (root) {
    const player = new Player(root, {
      title: "Exception in Pipeline 管線中的例外",
      width: X0 + 10 * CW + 16, height: Y0 + 9 * RH + 64,
      wide: true,
      code: CODE,
      legend: [["active", "偵測到例外"], ["removed", "在這個週期被 flush"], ["ghost", "bubble（nop）"], ["new", "handler 的指令"], ["compare", "目前週期"],
        ["g1", "I1"], ["g2", "I2"], ["g3", "I3"], ["g4", "I4"], ["g5", "I5"], ["g6", "I6"]],
    });
    let mode = "detect";
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    const errFrame = (msg) => [{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }];
    const inp = ui.input(player, { value: "3EX", width: 130, placeholder: "例：3EX 或 1MEM 3IF" });
    const show = (exc) => {
      const out = run(mode, exc);
      player.resize(out.W, out.H);
      player.load(out.frames);
    };
    function parse(s) {
      const toks = s.trim().toUpperCase().split(/[\s,，、]+/).filter(Boolean);
      if (!toks.length) return "請輸入「第幾條指令＋階段」，例如 3EX（第 3 條在 EX 溢位）或 1MEM 3IF（兩個例外）。";
      if (toks.length > 2) return "最多同時設定 2 個例外。";
      const exc = [];
      for (const tk of toks) {
        const m = /^I?([1-6])[:：]?(IF|ID|EX|MEM)$/.exec(tk);
        if (!m) return `看不懂「${esc(tk)}」：格式是 1～6 的指令編號加上 IF、ID、EX、MEM，例如 3EX。`;
        const k = +m[1], t = m[2];
        if (!canHappen(k, t)) return t === "EX" ? `I${k} <code>${esc(PROG[k].text)}</code> 不會溢位：只有 add、sub（I2、I3）會檢查有號溢位。` : `I${k} <code>${esc(PROG[k].text)}</code> 不存取資料記憶體，MEM 不會有 page fault：只有 lw、sw（I1、I4）會。`;
        if (exc.some((e) => e.k === k)) return "同一條指令只設定一個例外（它在第一個例外就被處理或記錄了）。";
        exc.push({ k, t });
      }
      return exc;
    }
    ui.button(player, "執行", () => {
      const r = parse(inp.value);
      if (typeof r === "string") { flash(inp); player.load(errFrame(r), { autoplay: false }); return; }
      show(r);
    });
    const bm = ui.button(player, "", () => { mode = mode === "detect" ? "mem" : "detect"; sync(); const r = parse(inp.value); if (typeof r !== "string") show(r); }, "ghost");
    const sync = () => (bm.textContent = mode === "detect" ? "處理時機：偵測到就處理" : "處理時機：記錄到 MEM 才處理");
    sync();
    const ex = (s, m) => () => { inp.value = s; if (m) { mode = m; sync(); } show(parse(s)); };
    ui.button(player, "I3 溢位", ex("3EX"), "ghost");
    ui.button(player, "I4 sw page fault", ex("4MEM"), "ghost");
    ui.button(player, "同一週期兩個例外", ex("2EX 3ID"), "ghost");
    ui.button(player, "晚的指令先出錯", ex("1MEM 2IF"), "ghost");
    const demo = run("detect", [{ k: 3, t: "EX" }]);
    player.resize(demo.W, demo.H);
    demo.frames[0].caption = iconHTML("play") + " 按播放看示範：I3 sub 在 EX 溢位。" + demo.frames[0].caption;
    player.load(demo.frames, { autoplay: false });
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  const box = (id, label, x, y, w, h, state) => ({ id, label, shape: "box", x, y, w, h, state: state || "default" });
  const dot = (id, x, y) => ({ id, label: "", shape: "circle", r: 1, x, y, state: "muted" });

  // 圖 1：事件分類
  figure("exceptions-taxonomy", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push(box("root", "改變正常執行流程的事件", 330, 34, 250, 36, "compare"));
    nodes.push(box("exc", "Exception 例外：內部、同步", 170, 112, 260, 36, "active"));
    nodes.push(box("int", "Interrupt 中斷：外部、非同步", 500, 112, 260, 36, "visited"));
    edges.push({ from: "root", to: "exc", directed: true }, { from: "root", to: "int", directed: true });
    const L = [["e1", "算術溢位（add、sub）", 196], ["e2", "未定義指令", 240], ["e3", "page fault、TLB miss", 284], ["e4", "syscall（故意的，又叫 trap）", 328]];
    L.forEach(([id, t, y]) => { nodes.push(box(id, t, 170, y, 240, 32)); edges.push({ from: "exc", to: id, directed: true }); });
    const R = [["i1", "I/O 裝置完成、要求服務", 196], ["i2", "timer 到期", 240]];
    R.forEach(([id, t, y]) => { nodes.push(box(id, t, 500, y, 240, 32)); edges.push({ from: "int", to: id, directed: true }); });
    nodes.push(box("hw", "硬體故障：兩邊都可能", 500, 300, 240, 32, "muted"));
    labels.push({ id: "n1", x: 170, y: 372, text: "某條指令造成：同樣的程式再跑一次，", anchor: "middle" });
    labels.push({ id: "n2", x: 170, y: 394, text: "會在同一條指令再發生", anchor: "middle" });
    labels.push({ id: "n3", x: 500, y: 372, text: "和正在執行哪條指令無關，", anchor: "middle" });
    labels.push({ id: "n4", x: 500, y: 394, text: "隨時可能來，在指令之間處理", anchor: "middle" });
    return { width: 670, height: 410, nodes, edges, labels };
  });

  // 圖 2：MIPS 的處理流程
  figure("exceptions-mips-flow", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push(box("f1", "0x68 sub 溢位", 90, 60, 150, 36, "removed"));
    nodes.push(box("f2", "EPC ← 0x6C（PC + 4）", 330, 30, 240, 30, "active"));
    nodes.push(box("f3", "Cause ← ExcCode 12（Ov）", 330, 66, 240, 30, "active"));
    nodes.push(box("f4", "PC ← 0x80000180", 330, 102, 240, 30, "active"));
    labels.push({ id: "hw", x: 330, y: 140, text: "硬體在同一個週期完成，並切到 kernel mode", anchor: "middle" });
    nodes.push(box("f5", "handler：mfc0 讀 Cause", 330, 196, 240, 34, "new"));
    nodes.push(dot("d1", 190, 60), dot("d2", 190, 66), dot("d3", 190, 102), dot("d4", 190, 30));
    edges.push({ from: "f1", to: "d1" }, { from: "d1", to: "d4" }, { from: "d1", to: "d3" });
    edges.push({ from: "d4", to: "f2", directed: true }, { from: "d1", to: "f3", directed: true }, { from: "d3", to: "f4", directed: true });
    edges.push({ from: "f4", to: "f5", directed: true });
    nodes.push(box("f6", "可以修正（page fault）", 140, 280, 220, 34, "found"));
    nodes.push(box("f7", "不能修正（溢位、未定義指令）", 520, 280, 250, 34, "removed"));
    edges.push({ from: "f5", to: "f6", directed: true }, { from: "f5", to: "f7", directed: true });
    labels.push({ id: "o1", x: 140, y: 330, text: "處理完 eret：回到 EPC − 4，", anchor: "middle" });
    labels.push({ id: "o2", x: 140, y: 352, text: "重新執行出錯的那一條", anchor: "middle" });
    labels.push({ id: "o3", x: 520, y: 330, text: "回報錯誤、終止程式", anchor: "middle" });
    labels.push({ id: "o4", x: 520, y: 352, text: "（syscall 則做完服務回到下一條）", anchor: "middle" });
    return { width: 660, height: 368, nodes, edges, labels };
  });

  // 圖 3：多週期 datapath 加上例外支援
  figure("exceptions-multicycle-hw", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push(box("pc", "PC", 60, 120, 70, 40, "compare"));
    nodes.push(box("alu", "ALU（PC − 4）", 250, 120, 140, 44));
    nodes.push(box("four", "常數 4", 250, 40, 90, 30, "muted"));
    nodes.push(box("epc", "EPC", 470, 120, 90, 40, "active"));
    nodes.push(box("m0", "IntCause 選 0／1", 250, 220, 160, 34, "active"));
    nodes.push(box("cause", "Cause", 470, 220, 90, 40, "active"));
    nodes.push(box("mux", "PC 來源 mux：0 ALU、1 ALUOut、2 jump、3 常數", 330, 336, 480, 34, "default"));
    nodes.push(box("hc", "0x80000180", 560, 396, 140, 30, "new"));
    edges.push({ from: "pc", to: "alu", directed: true }, { from: "four", to: "alu", directed: true }, { from: "alu", to: "epc", directed: true });
    edges.push({ from: "m0", to: "cause", directed: true });
    nodes.push(dot("p1", 60, 336));
    edges.push({ from: "hc", to: "mux", directed: true }, { from: "mux", to: "p1" }, { from: "p1", to: "pc", directed: true });
    labels.push({ id: "s1", x: 470, y: 160, text: "EPCWrite", cls: "strong", anchor: "middle" });
    labels.push({ id: "s2", x: 470, y: 260, text: "CauseWrite", cls: "strong", anchor: "middle" });
    labels.push({ id: "s3", x: 250, y: 168, text: "ALUSrcA = 0、ALUSrcB = 1、ALUOp = 減", anchor: "middle" });
    labels.push({ id: "s4", x: 330, y: 304, text: "PCSource = 3（新增的第 4 個輸入）、PCWrite = 1", cls: "strong", anchor: "middle" });
    return { width: 660, height: 424, nodes, edges, labels };
  });

  // 圖 4：多週期控制的有限狀態機多兩個狀態
  figure("exceptions-multicycle-fsm", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push(box("s0", "0 抓指令", 90, 50, 130, 36, "default"));
    nodes.push(box("s1", "1 解碼", 90, 150, 130, 36, "default"));
    nodes.push(box("rt", "R-type 執行", 330, 150, 150, 36, "default"));
    nodes.push(box("rw", "R-type 寫回", 330, 250, 150, 36, "default"));
    nodes.push(box("u", "未定義指令狀態", 125, 300, 170, 40, "active"));
    nodes.push(box("o", "溢位狀態", 560, 250, 130, 40, "active"));
    edges.push({ from: "s0", to: "s1", directed: true }, { from: "s1", to: "rt", directed: true }, { from: "rt", to: "rw", directed: true });
    nodes.push(dot("b4", 125, 169));
    edges.push({ from: "b4", to: "u", directed: true, state: "removed" }, { from: "rt", to: "o", directed: true, state: "removed" });
    nodes.push(dot("b0", 644, 250), dot("b1", 644, 50), dot("b2", 14, 300), dot("b3", 14, 50));
    edges.push({ from: "o", to: "b0" }, { from: "b0", to: "b1" }, { from: "b1", to: "s0", directed: true, dashed: true });
    edges.push({ from: "u", to: "b2" }, { from: "b2", to: "b3" }, { from: "b3", to: "s0", directed: true, dashed: true });
    labels.push({ id: "l1", x: 139, y: 232, text: "opcode 不認得", anchor: "start", cls: "warn" });
    labels.push({ id: "l2", x: 490, y: 186, text: "ALU 的 Overflow = 1", anchor: "start", cls: "warn" });
    labels.push({ id: "l3", x: 560, y: 340, text: "（不寫回暫存器）", anchor: "middle" });
    labels.push({ id: "l4", x: 330, y: 40, text: "兩個例外狀態做完都回到第 0 步，", anchor: "start" });
    labels.push({ id: "l5", x: 330, y: 62, text: "從 0x80000180 抓 handler", anchor: "start" });
    labels.push({ id: "l6", x: 125, y: 340, text: "IntCause = 0", anchor: "middle", cls: "strong" });
    labels.push({ id: "l7", x: 560, y: 292, text: "IntCause = 1", anchor: "middle", cls: "strong" });
    return { width: 660, height: 370, nodes, edges, labels };
  });

  // 圖 5：管線 datapath 的 flush 訊號
  figure("exceptions-pipeline-hw", () => {
    const nodes = [], edges = [], labels = [];
    const xs = [80, 210, 340, 470, 600], st = ["IF", "ID", "EX", "MEM", "WB"], Y = 100;
    xs.forEach((x, i) => nodes.push(box("st" + i, st[i], x, Y, 70, 44, i === 2 ? "compare" : "default")));
    const regs = ["IF/ID", "ID/EX", "EX/MEM", "MEM/WB"];
    regs.forEach((t, i) => {
      const x = (xs[i] + xs[i + 1]) / 2;
      nodes.push(box("pr" + i, "", x, Y, 16, 84, "muted"));
      labels.push({ id: "pl" + i, x, y: 48, text: t, anchor: "middle" });
      edges.push({ from: "st" + i, to: "pr" + i, directed: true }, { from: "pr" + i, to: "st" + (i + 1), directed: true });
    });
    [["IF.Flush", 0], ["ID.Flush", 1], ["EX.Flush", 2]].forEach(([t, i]) => {
      const x = (xs[i] + xs[i + 1]) / 2;
      nodes.push(box("fl" + i, t, x, 200, 92, 28, "removed"));
      edges.push({ from: "fl" + i, to: "pr" + i, directed: true, state: "removed" });
    });
    nodes.push(box("epc", "EPC ← PC + 4", 440, 262, 140, 30, "active"));
    nodes.push(box("cause", "Cause ← 原因", 590, 262, 130, 30, "active"));
    nodes.push(box("hc", "PC mux 多一個輸入：0x80000180", 175, 262, 260, 30, "new"));
    nodes.push(dot("q1", 26, 262), dot("q2", 26, Y));
    edges.push({ from: "hc", to: "q1" }, { from: "q1", to: "q2" }, { from: "q2", to: "st0", directed: true, state: "new" });
    labels.push({ id: "t1", x: 340, y: 20, text: "EX 偵測到溢位：清掉 IF/ID、ID/EX、EX/MEM 裡的控制訊號", anchor: "middle", cls: "strong" });
    labels.push({ id: "t2", x: 340, y: 312, text: "被清掉的三條變成 bubble：之後不會寫暫存器、不會寫記憶體", anchor: "middle" });
    return { width: 680, height: 328, nodes, edges, labels };
  });
})();
