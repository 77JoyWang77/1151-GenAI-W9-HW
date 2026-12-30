/* =====================================================================
   Memory Technology（記憶體技術）主題的圖與動畫
   - memtech-dram : DRAM 存取模擬：輸入一串位址（≤ 10 個），拆成 row／bank／column，
                    逐步顯示 row buffer hit（只要 CAS）、row buffer 空（RAS + CAS）、
                    row 衝突（precharge + RAS + CAS），累計 cycle 數；可切換 open-page／close-page
   - 靜態圖：記憶體階層、SRAM／DRAM 記憶單元、DRAM 的組織、bank 內部與 row buffer、SDR／DDR 傳輸
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/computer-organization/memory-technology.c 原封不動取出
  const CODE = [
    "Access dramAccess(int openRow[], unsigned addr, int openPage, Timing t) {",
    "  Access a;",
    "  a.col  = addr % COLS;                            /* 低位元：column */",
    "  a.bank = (addr / COLS) % BANKS;                  /* 中間位元：bank */",
    "  a.row  = addr / (COLS * BANKS);                  /* 高位元：row */",
    "  a.cycles = 0;",
    "  if (openRow[a.bank] == a.row) {                  /* row buffer 裡就是這個 row */",
    "    a.kind = HIT;",
    "    a.cycles = t.cas;                              /* 只要送 CAS 選 column */",
    "  } else {",
    "    a.kind = EMPTY;",
    "    if (openRow[a.bank] != NO_ROW) {               /* 開著別的 row：row 衝突 */",
    "      a.kind = CONFLICT;",
    "      a.cycles += t.rp;                            /* 先 precharge，把舊 row 寫回並關掉 */",
    "    }",
    "    a.cycles += t.rcd;                             /* RAS：把整個 row 讀進 row buffer */",
    "    a.cycles += t.cas;                             /* CAS：從 row buffer 選出 column */",
    "    openRow[a.bank] = a.row;",
    "  }",
    "  if (!openPage)                                   /* close-page：用完立刻 precharge */",
    "    openRow[a.bank] = NO_ROW;",
    "  return a;",
    "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    split: [ln("a.col  = addr % COLS;"), ln("a.bank = (addr / COLS) % BANKS;"), ln("a.row  = addr / (COLS * BANKS);")],
    check: ln("if (openRow[a.bank] == a.row) {"),
    hit: [ln("if (openRow[a.bank] == a.row) {"), ln("a.cycles = t.cas;")],
    conflict: [ln("if (openRow[a.bank] != NO_ROW) {"), ln("a.cycles += t.rp;")],
    ras: ln("a.cycles += t.rcd;"),
    cas: ln("a.cycles += t.cas;"),
    open: ln("openRow[a.bank] = a.row;"),
    close: [ln("if (!openPage)"), ln("openRow[a.bank] = NO_ROW;")],
    ret: ln("return a;"),
  };

  // 和 C 程式相同的參數
  const BANKS = 4, COLS = 8, ROWS = 8, MAXADDR = COLS * BANKS * ROWS - 1;   // 位址 0～255
  const T = { rp: 3, rcd: 3, cas: 2 };                                     // precharge、RAS→CAS、CAS（cycle）
  const TONE = ["g1", "g2", "g3", "g4"];
  const BX = (b) => 100 + b * 160;        // 第 b 個 bank 的中心 x
  const RY = (r) => 146 + r * 24;         // 第 r 個 row 的中心 y
  const BUF_Y = 368;
  const AX = (i) => 52 + i * 64;          // 位址列

  const split = (a) => ({ col: a % COLS, bank: Math.floor(a / COLS) % BANKS, row: Math.floor(a / (COLS * BANKS)) });

  // 和 C 程式的 runSequence() 同樣的算法，只回傳總 cycle 數（用來比較兩種策略）
  function total(addrs, openPage) {
    const open = Array(BANKS).fill(-1);
    let sum = 0;
    addrs.forEach((x) => {
      const s = split(x);
      if (open[s.bank] === s.row) sum += T.cas;
      else { if (open[s.bank] !== -1) sum += T.rp; sum += T.rcd + T.cas; open[s.bank] = s.row; }
      if (!openPage) open[s.bank] = -1;
    });
    return sum;
  }

  register("memtech-dram", function (root) {
    const player = new Player(root, {
      title: "DRAM Row Buffer 存取模擬",
      width: 640, height: 440, code: CODE, wide: true,
      legend: [["g1", "Bank 0"], ["g2", "Bank 1"], ["g3", "Bank 2"], ["g4", "Bank 3"],
               ["compare", "要存取的 row"], ["found", "row buffer hit"], ["active", "RAS 讀進來"], ["removed", "precharge 關掉"]],
    });

    // st：{ addrs, cur, done, open[], rowState{bank:{row:state}}, bufState[], edge, total, counts, policy, head }
    function frame(caption, line, st) {
      const nodes = [], edges = [], labels = [];
      labels.push({ id: "title", x: 20, y: 16, text: "位址序列（" + (st.policy ? "open-page" : "close-page") + "）", cls: "title", anchor: "start" });
      st.addrs.forEach((a, i) => {
        nodes.push({ id: "a" + i, label: String(a), shape: "box", x: AX(i), y: 50, w: 52, h: 30,
          state: i === st.cur ? "compare" : i < st.done ? "visited" : "default" });
      });
      if (st.head) labels.push({ id: "head", x: 320, y: 100, text: st.head, cls: "strong", anchor: "middle" });
      for (let b = 0; b < BANKS; b++) {
        nodes.push({ id: "bk" + b, label: "Bank " + b, shape: "box", x: BX(b), y: 124, w: 116, h: 18, tone: TONE[b] });
        for (let r = 0; r < ROWS; r++) {
          const s = (st.rowState[b] && st.rowState[b][r]) || "default";
          nodes.push({ id: "r" + b + "_" + r, label: "row " + r, shape: "box", x: BX(b), y: RY(r) + 6, w: 104, h: 20, state: s });
        }
        const open = st.open[b];
        nodes.push({ id: "buf" + b, label: open === -1 ? "（空）" : "row " + open, sub: "row buffer", shape: "box",
          x: BX(b), y: BUF_Y, w: 116, h: 32, tone: open === -1 ? undefined : TONE[b],
          state: st.bufState[b] || (open === -1 ? "ghost" : "default") });
      }
      if (st.edge) edges.push({ from: "r" + st.edge.bank + "_" + st.edge.row, to: "buf" + st.edge.bank, directed: true, state: st.edge.state });
      const c = st.counts;
      labels.push({ id: "sum", x: 20, y: 424, anchor: "start", cls: "strong",
        text: "累計 " + st.total + " cycles　hit " + c[0] + "、空 " + c[1] + "、衝突 " + c[2] + "　（CL " + T.cas + "、tRCD " + T.rcd + "、tRP " + T.rp + "）" });
      return { nodes, edges, labels, caption, line };
    }

    function run(addrs, policy) {
      const r = new Recorder();
      const open = Array(BANKS).fill(-1);
      const counts = [0, 0, 0];
      let sum = 0;
      const base = (extra) => Object.assign({ addrs, cur: null, done: 0, open: open.slice(), rowState: {}, bufState: [], edge: null, total: sum, counts: counts.slice(), policy }, extra);
      r.push(frame("共 " + addrs.length + " 個位址，每個位址拆成 row（高位元）| bank（中間 2 位元）| column（低 3 位元）。一開始所有 bank 都已 precharge，row buffer 是空的。採用 <b>" +
        (policy ? "open-page" : "close-page") + "</b>：" + (policy ? "存取完 row 保持開著，下一次同一個 row 就能直接命中。" : "每次存取完立刻 precharge，row buffer 永遠是空的。"), null, base({})));

      addrs.forEach((a, i) => {
        const s = split(a);
        const head = "addr " + a + " → row " + s.row + "、bank " + s.bank + "、col " + s.col;
        const rs = (state) => ({ [s.bank]: { [s.row]: state } });
        r.push(frame("位址 " + a + "：col = " + a + " % 8 = " + s.col + "，bank = (" + a + " / 8) % 4 = " + s.bank + "，row = " + a + " / 32 = " + s.row + "。到 Bank " + s.bank + " 看它的 row buffer。",
          L.split, base({ cur: i, done: i, head, rowState: rs("compare") })));
        const prev = open[s.bank];
        let cost = 0, kind;
        if (prev === s.row) {
          kind = 0; cost = T.cas;
          sum += cost; counts[0]++;
          r.push(frame("Bank " + s.bank + " 的 row buffer 正開著 row " + s.row + " → <b>row buffer hit</b>：資料已經在 row buffer 裡，只要送 CAS 選 column " + s.col + "，+CL " + T.cas + " = " + cost + " cycles。",
            L.hit, base({ cur: i, done: i, head, rowState: rs("found"), bufState: { [s.bank]: "found" } })));
        } else {
          if (prev !== -1) {
            kind = 2; cost += T.rp;
            const rsC = { [s.bank]: { [s.row]: "compare", [prev]: "removed" } };
            sum += T.rp;
            r.push(frame("Bank " + s.bank + " 的 row buffer 開著 row " + prev + "，不是要的 row " + s.row + " → <b>row 衝突</b>：同一個 bank 一次只能開一個 row，先 precharge 把 row " + prev + " 寫回陣列並關掉，+tRP " + T.rp + "。",
              L.conflict, base({ cur: i, done: i, head, rowState: rsC, bufState: { [s.bank]: "removed" } })));
            open[s.bank] = -1;
          } else kind = 1;
          open[s.bank] = s.row;
          cost += T.rcd + T.cas;
          sum += T.rcd + T.cas; counts[kind]++;
          const why = kind === 1 ? "row buffer 是空的，不用 precharge。" : "precharge 完成後，";
          const tail = policy ? "row " + s.row + " 留在 row buffer 裡（open-page）。"
            : "close-page：用完立刻 precharge，row buffer 清空（假設在下一個請求到來前就做完，不算進延遲）。";
          if (!policy) open[s.bank] = -1;
          const shown = open.slice(); shown[s.bank] = s.row;      // 這一格畫面先顯示讀進來的 row
          r.push(frame(why + "RAS 把 row " + s.row + " 整列讀進 row buffer（+tRCD " + T.rcd + "），再用 CAS 選出 column " + s.col + "（+CL " + T.cas + "）。這次共 " + cost + " cycles。" + tail,
            policy ? [L.ras, L.cas, L.open] : [L.ras, L.cas].concat(L.close),
            base({ cur: i, done: i, head, open: shown, rowState: rs("active"), bufState: { [s.bank]: "new" }, edge: { bank: s.bank, row: s.row, state: "active" } })));
        }
      });
      const other = total(addrs, !policy);
      const name = policy ? "open-page" : "close-page", oname = policy ? "close-page" : "open-page";
      const cmp = sum < other ? name + " 比較快" : sum > other ? oname + " 比較快" : "兩者一樣";
      r.push(frame(iconHTML("check-circle") + " 完成：" + name + " 共 <b>" + sum + " cycles</b>（hit " + counts[0] + " 次、空 " + counts[1] + " 次、衝突 " + counts[2] + " 次）；同一串位址改用 " + oname + " 是 " + other + " cycles，" + cmp + "。" +
        (policy ? "連續存取同一個 row 越多，open-page 越划算；同一個 bank 裡不同 row 交替出現時，每次都要多付 precharge。" : "close-page 每次都是 RAS + CAS，不會命中也不會衝突，時間穩定。"),
        L.ret, Object.assign(base({ done: addrs.length }), { cur: null })));
      return r.frames;
    }

    function parse(s) {
      const parts = s.trim().split(/[\s,，]+/).filter(Boolean);
      if (!parts.length) return { err: "請輸入至少一個位址" };
      if (parts.length > 10) return { err: "最多 10 個位址，畫面才放得下" };
      const out = [];
      for (const p of parts) {
        if (!/^\d+$/.test(p)) return { err: "「" + p + "」不是非負整數" };
        const v = Number(p);
        if (v > MAXADDR) return { err: "位址要在 0～" + MAXADDR + "（4 個 bank × 8 個 row × 8 個 column）" };
        out.push(v);
      }
      return { addrs: out };
    }

    let policy = true;      // 預設 open-page
    let last = [0, 1, 2, 40, 128, 3, 41];
    const input = ui.input(player, { value: last.join(", "), width: 220 });
    function go(addrs) {
      last = addrs;
      input.value = addrs.join(", ");
      player.load(run(addrs, policy));
    }
    ui.button(player, "執行", () => {
      const p = parse(input.value);
      if (p.err) {
        input.classList.add("is-error");
        setTimeout(() => input.classList.remove("is-error"), 700);
        player.load([frame(iconHTML("alert") + " " + esc(p.err) + "。輸入範例：0, 1, 2, 40, 128", null,
          { addrs: [], cur: null, done: 0, open: Array(BANKS).fill(-1), rowState: {}, bufState: [], edge: null, total: 0, counts: [0, 0, 0], policy })], { autoplay: false });
        return;
      }
      go(p.addrs);
    });
    const pbtn = ui.button(player, "策略：open-page", () => {
      policy = !policy;
      pbtn.textContent = "策略：" + (policy ? "open-page" : "close-page");
      go(last);
    }, "ghost");
    ui.button(player, "示範", () => go([0, 1, 2, 40, 128, 3, 41]), "ghost");
    ui.button(player, "循序存取", () => go([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), "ghost");
    ui.button(player, "同 bank 交替", () => go([0, 128, 1, 129, 2, 130]), "ghost");

    const demo = run(last, policy);
    demo[0].caption = iconHTML("play") + " 按播放看示範：7 個位址在 open-page 下的 hit、空、衝突三種情況。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ---------- 靜態圖 ----------
  // 圖 1：記憶體階層（速度與每 GB 成本只標數量級）
  figure("memtech-hierarchy", () => {
    const L1 = [
      ["Register", "暫存器", "1 ns 以下", "最貴"],
      ["SRAM（cache）", "", "約 1～10 ns", "非常貴"],
      ["DRAM（主記憶體）", "", "約數十 ns", "中等"],
      ["Flash（SSD）", "", "約數十 µs", "便宜"],
      ["Magnetic disk", "磁碟", "約數 ms", "最便宜"],
    ];
    const nodes = [], labels = [];
    L1.forEach((l, i) => {
      const w = 150 + i * 70;
      nodes.push({ id: "h" + i, label: l[0] + (l[1] ? " " + l[1] : ""), shape: "box", x: 320, y: 58 + i * 44, w, h: 34, state: i === 2 ? "compare" : "default" });
      labels.push({ id: "s" + i, x: 320 - w / 2 - 12, y: 58 + i * 44, text: l[2], anchor: "end" });
      labels.push({ id: "c" + i, x: 320 + w / 2 + 12, y: 58 + i * 44, text: l[3], anchor: "start" });
    });
    labels.push({ id: "t1", x: 96, y: 20, text: "存取時間（數量級）", cls: "strong" });
    labels.push({ id: "t2", x: 560, y: 20, text: "每 GB 成本（示意）", cls: "strong" });
    labels.push({ id: "t3", x: 320, y: 20, text: "越上層越快、越小、越貴", cls: "title" });
    labels.push({ id: "t4", x: 320, y: 290, text: "相鄰兩層的速度常差 1 個數量級以上；Flash 和磁碟是非揮發性儲存", cls: "warn" });
    return { width: 640, height: 310, nodes, labels };
  });

  // 圖 2：SRAM 6T 與 DRAM 1T1C 記憶單元（示意）
  figure("memtech-cells", () => {
    const nodes = [
      // SRAM
      { id: "inv1", label: "INV", shape: "box", x: 150, y: 120, w: 60, h: 34, state: "compare" },
      { id: "inv2", label: "INV", shape: "box", x: 150, y: 190, w: 60, h: 34, state: "compare" },
      { id: "ta", label: "T", shape: "box", x: 60, y: 155, w: 36, h: 30, state: "active" },
      { id: "tb", label: "T", shape: "box", x: 240, y: 155, w: 36, h: 30, state: "active" },
      { id: "bl", label: "BL", shape: "box", x: 20, y: 155, w: 30, h: 150, state: "muted" },
      { id: "blb", label: "BL'", shape: "box", x: 280, y: 155, w: 30, h: 150, state: "muted" },
      // DRAM
      { id: "dt", label: "T", shape: "box", x: 470, y: 120, w: 40, h: 34, state: "active" },
      { id: "dc", label: "C", shape: "box", x: 470, y: 205, w: 60, h: 40, state: "new" },
      { id: "dbl", label: "BL", shape: "box", x: 400, y: 155, w: 30, h: 150, state: "muted" },
    ];
    const edges = [
      { from: "inv1", to: "inv2", directed: true }, { from: "inv2", to: "inv1", directed: true },
      { from: "ta", to: "inv1" }, { from: "tb", to: "inv2" },
      { from: "bl", to: "ta" }, { from: "tb", to: "blb" },
      { from: "dbl", to: "dt" }, { from: "dt", to: "dc" },
    ];
    const labels = [
      { id: "s1", x: 150, y: 28, text: "(a) SRAM：6 個電晶體", cls: "title" },
      { id: "s2", x: 150, y: 56, text: "WL 打開兩個存取電晶體 T", anchor: "middle" },
      { id: "s3", x: 150, y: 258, text: "兩個 inverter 互鎖（4T）：", anchor: "middle" },
      { id: "s4", x: 150, y: 278, text: "有電就一直保持，不用 refresh", anchor: "middle" },
      { id: "d1", x: 500, y: 28, text: "(b) DRAM：1 電晶體 + 1 電容", cls: "title" },
      { id: "d2", x: 500, y: 56, text: "WL 打開 T，電容接到 bit line", anchor: "middle" },
      { id: "d3", x: 510, y: 258, text: "電容的電荷會慢慢漏掉：", anchor: "middle" },
      { id: "d4", x: 510, y: 278, text: "要定期 refresh；讀取也會破壞電荷", anchor: "middle", cls: "warn" },
    ];
    return { width: 640, height: 300, nodes, edges, labels };
  });

  // 圖 3：DRAM 的組織：channel → rank → chip → bank
  figure("memtech-dram-org", () => {
    const nodes = [], edges = [], labels = [];
    const CX = (i) => 50 + i * 46;          // 晶片與 bank 的 x
    nodes.push({ id: "mc", label: "Memory controller", shape: "box", x: 360, y: 30, w: 190, h: 32, state: "compare" });
    nodes.push({ id: "ch0", label: "Channel 0", shape: "box", x: 281, y: 92, w: 120, h: 30, state: "active" });
    nodes.push({ id: "ch1", label: "Channel 1", shape: "box", x: 525, y: 92, w: 120, h: 30, state: "active" });
    edges.push({ from: "mc", to: "ch0", directed: true }, { from: "mc", to: "ch1", directed: true });
    [["rk00", 211, "ch0"], ["rk01", 351, "ch0"], ["rk10", 470, "ch1"], ["rk11", 580, "ch1"]].forEach(([id, x, p], k) => {
      nodes.push({ id, label: "Rank " + (k % 2), shape: "box", x, y: 152, w: 100, h: 30 });
      edges.push({ from: p, to: id });
    });
    // 展開 Channel 0 / Rank 0：8 個晶片
    for (let i = 0; i < 8; i++) {
      nodes.push({ id: "chip" + i, label: "x8", shape: "box", x: CX(i), y: 222, w: 40, h: 30, state: "visited" });
    }
    edges.push({ from: "rk00", to: "chip0" }, { from: "rk00", to: "chip7" });
    for (let b = 0; b < 8; b++) {
      nodes.push({ id: "bank" + b, label: "B" + b, shape: "box", x: CX(b), y: 302, w: 40, h: 30, tone: "g" + ((b % 6) + 1) });
    }
    edges.push({ from: "chip0", to: "bank0", dashed: true });
    labels.push({ id: "l1", x: 410, y: 214, text: "Rank 0 = 8 顆 x8 晶片", anchor: "start" });
    labels.push({ id: "l1b", x: 410, y: 234, text: "並排成 64-bit 匯流排", anchor: "start" });
    labels.push({ id: "l2", x: 410, y: 294, text: "chip 0 內有 8 個 bank", anchor: "start" });
    labels.push({ id: "l3", x: 410, y: 314, text: "（底色表示第幾個 bank）", anchor: "start" });
    labels.push({ id: "l4", x: 320, y: 356, text: "每個 bank：很多 row × 很多 column，加一個 row buffer", cls: "warn" });
    return { width: 640, height: 375, nodes, edges, labels };
  });

  // 圖 4：一個 bank 的內部：row decoder、陣列、row buffer、column mux
  figure("memtech-bank", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push({ id: "dec", label: "Row decoder", shape: "box", x: 90, y: 130, w: 110, h: 200, state: "default" });
    for (let r = 0; r < 6; r++) {
      nodes.push({ id: "row" + r, label: "row " + r, shape: "box", x: 320, y: 50 + r * 32, w: 250, h: 26, state: r === 2 ? "active" : "default" });
    }
    nodes.push({ id: "buf", label: "Row buffer：row 2", sub: "", shape: "box", x: 320, y: 262, w: 250, h: 32, state: "found" });
    nodes.push({ id: "mux", label: "Column mux", shape: "box", x: 320, y: 318, w: 150, h: 28, state: "compare" });
    nodes.push({ id: "out", label: "資料", shape: "box", x: 570, y: 318, w: 70, h: 28 });
    edges.push({ from: "dec", to: "row2", directed: true, state: "active" });
    edges.push({ from: "row5", to: "buf", directed: true, state: "active" });
    edges.push({ from: "buf", to: "mux", directed: true });
    edges.push({ from: "mux", to: "out", directed: true });
    labels.push({ id: "ras", x: 90, y: 16, text: "RAS + row 位址", cls: "strong" });
    labels.push({ id: "cas", x: 150, y: 318, text: "CAS + column 位址", cls: "strong" });
    labels.push({ id: "n1", x: 470, y: 120, text: "activate：整列", anchor: "start" });
    labels.push({ id: "n2", x: 470, y: 140, text: "讀進 row buffer", anchor: "start" });
    labels.push({ id: "n3", x: 470, y: 232, text: "（sense amplifiers）", anchor: "start" });
    labels.push({ id: "n4", x: 470, y: 262, text: "同 row 再讀", anchor: "start", cls: "strong" });
    labels.push({ id: "n5", x: 470, y: 284, text: "只要 CAS", anchor: "start", cls: "strong" });
    return { width: 640, height: 345, nodes, edges, labels };
  });

  // 圖 5：SDR 與 DDR：同一個時脈，DDR 在上升緣與下降緣都傳資料
  figure("memtech-ddr", () => {
    const nodes = [], labels = [];
    const X0 = 150, HALF = 56;
    for (let k = 0; k < 8; k++) {
      nodes.push({ id: "clk" + k, label: k % 2 ? "低" : "高", shape: "box", x: X0 + HALF / 2 + k * HALF, y: 50, w: HALF - 4, h: 26, state: k % 2 ? "muted" : "compare" });
    }
    for (let k = 0; k < 4; k++) {
      nodes.push({ id: "sdr" + k, label: "D" + k, shape: "box", x: X0 + HALF + k * 2 * HALF, y: 120, w: 2 * HALF - 6, h: 30, state: "active" });
    }
    for (let k = 0; k < 8; k++) {
      nodes.push({ id: "ddr" + k, label: "D" + k, shape: "box", x: X0 + HALF / 2 + k * HALF, y: 190, w: HALF - 6, h: 30, state: "new" });
    }
    labels.push({ id: "lc", x: 20, y: 50, text: "時脈（4 個週期）", anchor: "start", cls: "strong" });
    labels.push({ id: "ls", x: 20, y: 120, text: "SDR：每週期 1 次", anchor: "start" });
    labels.push({ id: "ld", x: 20, y: 190, text: "DDR：每週期 2 次", anchor: "start" });
    labels.push({ id: "n1", x: 320, y: 240, text: "時脈頻率不變，傳輸次數加倍 → 頻寬加倍", cls: "warn" });
    return { width: 640, height: 260, nodes, labels };
  });
})();
