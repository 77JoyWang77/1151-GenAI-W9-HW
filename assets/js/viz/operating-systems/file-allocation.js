/* =====================================================================
   Allocation Methods（檔案配置方法與 inode）主題的視覺化
   - file-allocation-inode   : 輸入 block 大小、指標大小、direct 個數與 byte offset，
                               逐步算出落在哪一層、走過哪些 index block、共幾次磁碟 I/O
   - file-allocation-methods : 32 個 block 的小磁碟上比較 contiguous / linked / FAT / indexed
                               的配置結果，以及存取第 k 塊要讀哪些 block
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/file-allocation.c 原封不動取出
  const CODE_INODE = [
    "int inodeLookup(Inode f, long long offset, int path[3]) {",
    "  long long N = f.B / f.p;",
    "  long long n = offset / f.B;             /* 第幾個邏輯 block */",
    "  if (n < f.D) return 1;                  /* direct：直接讀 data block */",
    "  n -= f.D;",
    "  long long span = N;                     /* 這一層能涵蓋幾個 block */",
    "  for (int level = 1; level <= 3; level++) {",
    "    if (n < span) {",
    "      for (int i = level - 1; i >= 0; i--) {",
    "        path[i] = (int)(n % N);           /* 每層 index block 裡的第幾項 */",
    "        n /= N;",
    "      }",
    "      return level + 1;                   /* level 個 index block + 1 個 data block */",
    "    }",
    "    n -= span;                            /* 跳過這一層，換下一層 */",
    "    span *= N;",
    "  }",
    "  return -1;                              /* 超過最大檔案大小 */",
    "}"
  ];
  const CODE_CONTIG = [
    "int contigBlock(int start, int length, int k) {",
    "  if (k < 0 || k >= length) return NIL;   /* 超出檔案範圍 */",
    "  diskReads++;                            /* 只讀目標那一塊 */",
    "  return start + k;",
    "}"
  ];
  const CODE_LINKED = [
    "int linkedBlock(int start, int k) {",
    "  int b = start;",
    "  for (int i = 0; i < k; i++) {",
    "    if (b == NIL) return NIL;",
    "    diskReads++;                          /* 讀進 block b 才知道下一塊在哪 */",
    "    b = nextPtr[b];",
    "  }",
    "  if (b != NIL) diskReads++;              /* 讀目標那一塊 */",
    "  return b;",
    "}"
  ];
  const CODE_FAT = [
    "int fatBlock(int start, int k) {",
    "  int b = start;",
    "  for (int i = 0; i < k && b != NIL; i++)",
    "    b = fat[b];                           /* 查表在記憶體，不用讀磁碟 */",
    "  if (b != NIL) diskReads++;              /* 只讀目標那一塊 */",
    "  return b;",
    "}"
  ];
  const CODE_INDEXED = [
    "int indexedBlock(const int index[], int nEntries, int k) {",
    "  if (k < 0 || k >= nEntries) return NIL;",
    "  diskReads++;                            /* 第 1 次：讀 index block */",
    "  int b = index[k];                       /* 第 k 項就是第 k 塊的位置 */",
    "  diskReads++;                            /* 第 2 次：讀 data block */",
    "  return b;",
    "}"
  ];

  const box = (id, label, x, y, w, state, h, sub) => ({ id, label, x, y, w, h: h || 30, shape: "box", state: state || "default", sub: sub || "" });
  const errFrame = (msg) => ({ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null });
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };

  /* ---------- 數字格式 ---------- */
  const commas = (v) => v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const UNITS = [["EB", 60n], ["PB", 50n], ["TB", 40n], ["GB", 30n], ["MB", 20n], ["KB", 10n]];
  function human(v) {             // BigInt bytes → 「8 MB」或「約 4.0 TB」
    for (const [u, s] of UNITS) {
      const one = 1n << s;
      if (v >= one) {
        if (v % one === 0n) return `${commas(v / one)} ${u}`;
        return `約 ${(Number(v) / Number(one)).toFixed(2)} ${u}`;
      }
    }
    return `${commas(v)} B`;
  }
  function parseSize(s) {         // 「8M」「4KB」「49152」→ BigInt；不合法回傳 null
    const m = /^(\d{1,16})\s*([KMGT]?)(I?B)?$/i.exec(s.trim());
    if (!m) return null;
    const sh = { "": 0n, K: 10n, M: 20n, G: 30n, T: 40n }[m[2].toUpperCase()];
    return BigInt(m[1]) << sh;
  }

  /* =================================================================
     動畫 1：inode 的 byte offset → 幾次磁碟 I/O
     ================================================================= */
  register("file-allocation-inode", function (root) {
    const W = 760, H = 450;
    const player = new Player(root, {
      title: "inode Lookup inode 位址計算",
      width: W, height: H, code: CODE_INODE, wide: true,
      legend: [["compare", "正在判斷／讀取"], ["visited", "已經讀過"], ["found", "目標 data block"], ["muted", "跳過的層"]],
    });
    const ln = (s) => CODE_INODE.findIndex((l) => l.includes(s)) + 1;
    const LV = ["direct", "single", "double", "triple"];
    const COLX = [255, 410, 565], DATAX = 698;
    const ROWS = [175, 205, 235, 265, 295];

    function entries(i, N) {        // 一個 index block 只畫出 [0]、[i]、[N-1] 與省略號
      const keep = [...new Set([0, i, N - 1])].sort((a, b) => a - b), out = [];
      keep.forEach((v, k) => {
        if (k > 0 && v - keep[k - 1] > 1) out.push({ dots: true });
        out.push({ v });
      });
      return out;
    }

    function run(B, p, D, off, cached) {
      const N = B / p, r = new Recorder();
      const starts = [0n, D, D + N, D + N + N * N, D + N + N * N + N * N * N];
      const maxBytes = starts[4] * B;
      const st = { strip: ["default", "default", "default", "default"], slot: {}, cols: [], data: null, io: [], calc: "", warn: "" };
      const ioText = () => {
        if (!st.io.length) return "磁碟 I/O：0 次";
        const total = st.io.reduce((a, x) => a + x[1], 0);
        return `磁碟 I/O：${st.io.map((x) => `${x[0]} ${x[1]}`).join(" + ")} = ${total} 次`;
      };

      function frame(caption, line) {
        const nodes = [], labels = [], edges = [];
        labels.push({ id: "cfg", x: 20, y: 22, text: `B = ${commas(B)} B、指標 ${p} B → 每個 index block 放 N = ${commas(N)} 個指標；direct ${D} 個`, cls: "title", anchor: "start" });
        if (st.calc) labels.push({ id: "calc", x: 20, y: 46, text: st.calc, cls: "strong", anchor: "start" });
        labels.push({ id: "max", x: 20, y: 70, text: `最大檔案 = (D + N + N² + N³) × B = ${commas(starts[4])} 塊 × ${commas(B)} B ≈ ${human(maxBytes).replace("約 ", "")}`, anchor: "start" });
        // inode
        labels.push({ id: "it", x: 80, y: 104, text: "inode", cls: "title" });
        nodes.push(box("attr", "屬性…", 80, 135, 130, "muted", 30));
        const slotLabel = ["direct ×" + D, "single", "double", "triple"];
        if (st.slot.directIdx != null) slotLabel[0] = `direct[${st.slot.directIdx}]`;
        LV.forEach((nm, k) => nodes.push(box("slot" + k, slotLabel[k], 80, 175 + 40 * k, 130, st.slot[k] || "default", 30)));
        // index blocks
        st.cols.forEach((c, j) => {
          const x = COLX[j];
          labels.push({ id: "ct" + j, x, y: 104, text: `第 ${j + 1} 層 index block`, cls: "title" });
          nodes.push(box("ch" + j, "index block", x, 135, 120, c.state, 28));
          entries(c.idx, Number(N)).forEach((e, k) => {
            const y = ROWS[k];
            if (e.dots) labels.push({ id: `cd${j}_${k}`, x, y, text: "⋮" });
            else nodes.push(box(`ce${j}_${e.v}`, `[${e.v}]`, x, y, 120, e.v === c.idx ? c.state : "default", 24));
          });
          const fromId = j === 0 ? "slot" + c.level : `ce${j - 1}_${st.cols[j - 1].idx}`;
          edges.push({ from: fromId, to: "ch" + j, directed: true, state: c.state === "compare" ? "compare" : "visited" });
        });
        if (st.data) {
          labels.push({ id: "dt", x: DATAX, y: 104, text: "data block", cls: "title" });
          nodes.push(box("data", "data", DATAX, 215, 96, st.data.state, 40, `第 ${commas(st.data.n)} 塊`));
          labels.push({ id: "doff", x: DATAX, y: 268, text: `塊內偏移 ${commas(st.data.r)}` });
          const fromId = st.cols.length ? `ce${st.cols.length - 1}_${st.cols[st.cols.length - 1].idx}` : "slot0";
          edges.push({ from: fromId, to: "data", directed: true, state: "found" });
        }
        // 範圍條
        labels.push({ id: "rt", x: 20, y: 330, text: "邏輯 block 編號的範圍（offset ÷ B 落在哪一段）", cls: "title", anchor: "start" });
        LV.forEach((nm, k) => {
          const cnt = starts[k + 1] - starts[k];
          nodes.push(box("rg" + k, nm, 105 + 180 * k, 362, 170, st.strip[k], 32, cnt === 0n ? "（沒有）" : `第 ${commas(starts[k])} 塊起`));
        });
        labels.push({ id: "io", x: 20, y: 425, text: st.warn ? "超過最大檔案大小：無法存取" : ioText(), cls: st.warn ? "warn" : "strong", anchor: "start" });
        return { nodes, labels, edges, caption, line };
      }

      r.push(frame(`一個 index block 有 B ÷ p = ${commas(B)} ÷ ${p} = <b>${commas(N)}</b> 個指標。direct 涵蓋前 ${D} 塊，single 多 N 塊，double 多 N² 塊，triple 多 N³ 塊。`, ln("long long N = f.B / f.p;")));
      if (!cached) {
        LV.forEach((_, k) => (st.slot[k] = "compare"));
        st.io.push(["inode", 1]);
        r.push(frame("題目說 inode <b>不在</b>記憶體，第一件事是把 inode 所在的 block 讀進來，才看得到裡面的指標：多 1 次 I/O。", ln("int inodeLookup(")));
        LV.forEach((_, k) => (st.slot[k] = "default"));
      }
      let n = off / B;
      const rem = off % B;
      st.calc = `n = ⌊${commas(off)} ÷ ${commas(B)}⌋ = ${commas(n)}，塊內偏移 ${commas(rem)}`;
      r.push(frame(`offset ${commas(off)} 除以 block 大小，得到它在檔案的<b>第 ${commas(n)} 個邏輯 block</b>（從 0 起算），餘數 ${commas(rem)} 是在那一塊裡的位置。`, ln("long long n = offset / f.B;")));

      const target = n;
      st.strip[0] = "compare";
      if (n < D) {
        r.push(frame(`n = ${commas(n)} &lt; D = ${D}：落在 direct，inode 裡的 direct[${commas(n)}] 直接存著 data block 的位置，不用讀任何 index block。`, ln("if (n < f.D) return 1;")));
        st.strip[0] = "found"; st.slot[0] = "visited"; st.slot.directIdx = Number(n);
        st.data = { n: target, r: rem, state: "found" };
        st.io.push(["data", 1]);
        r.push(frame(`讀 direct[${commas(n)}] 指到的 data block：1 次 I/O。`, ln("if (n < f.D) return 1;")));
      } else {
        r.push(frame(`n = ${commas(n)} ≥ D = ${D}：不在 direct，先扣掉 direct 涵蓋的 ${D} 塊，再往 single 找。`, ln("if (n < f.D) return 1;")));
        st.strip[0] = "muted";
        n -= D;
        let span = N, level = 0;
        st.calc = `n − D = ${commas(n)}；single 能涵蓋 N = ${commas(N)} 塊`;
        r.push(frame(`n 變成 ${commas(n)}，代表「在 single 這一段裡的第幾塊」。single 能涵蓋 N = ${commas(N)} 塊。`, [ln("n -= f.D;"), ln("long long span = N;")]));
        for (let lv = 1; lv <= 3; lv++) {
          st.strip[lv] = "compare";
          if (n < span) {
            r.push(frame(`n = ${commas(n)} &lt; ${commas(span)}：落在 <b>${LV[lv]} indirect</b>，要經過 ${lv} 個 index block。`, ln("if (n < span) {")));
            level = lv;
            break;
          }
          r.push(frame(`n = ${commas(n)} ≥ ${commas(span)}：${LV[lv]} 裝不下，扣掉這一段的 ${commas(span)} 塊，換下一層（容量 × N）。`, ln("if (n < span) {")));
          st.strip[lv] = "muted";
          n -= span; span *= N;
          if (lv < 3) {
            st.calc = `n = ${commas(n)}；${LV[lv + 1]} 能涵蓋 ${commas(span)} 塊`;
            r.push(frame(`n 變成 ${commas(n)}；下一層 ${LV[lv + 1]} 能涵蓋 N${lv + 1 === 2 ? "²" : "³"} = ${commas(span)} 塊。`, [ln("n -= span;"), ln("span *= N;")]));
          }
        }
        if (!level) {
          st.warn = "1";
          st.calc = `第 ${commas(target)} 塊 ≥ 最大 ${commas(starts[4])} 塊`;
          r.push(frame(`${iconHTML("alert")} 三層都裝不下：offset ${commas(off)} 超過最大檔案大小 ${human(maxBytes)}（${commas(maxBytes)} bytes），這個 inode 無法表示，回傳 −1。`, ln("return -1;")));
          return r.frames;
        }
        // 每層的索引：n 寫成 N 進位
        const idx = [];
        let t = n;
        for (let i = level - 1; i >= 0; i--) { idx[i] = Number(t % N); t /= N; }
        st.strip[level] = "found";
        const exprs = idx.map((v, i) => `第 ${i + 1} 層 [${v}]`).join("、");
        st.calc = `n = ${commas(n)} 寫成 ${commas(N)} 進位 → ${idx.map((v) => `[${v}]`).join("")}`;
        r.push(frame(`把 n = ${commas(n)} 寫成 N = ${commas(N)} 進位，每一位就是每層 index block 裡要查的項：${exprs}。`, [ln("path[i] = (int)(n % N);"), ln("n /= N;")]));
        st.slot[level] = "visited";
        for (let j = 0; j < level; j++) {
          st.cols.push({ level, idx: idx[j], state: "compare" });
          if (j > 0) st.cols[j - 1].state = "visited";
          st.io.push([`index${level > 1 ? j + 1 : ""}`, 1]);
          const from = j === 0 ? `inode 的 ${LV[level]} 指標` : `上一層第 [${idx[j - 1]}] 項`;
          r.push(frame(`依 ${from} 讀第 ${j + 1} 層 index block（1 次 I/O），取出第 [${idx[j]}] 項：${j + 1 < level ? "它指向下一層 index block" : "它就是 data block 的位置"}。`, ln("return level + 1;")));
        }
        st.cols[level - 1].state = "visited";
        st.data = { n: target, r: rem, state: "found" };
        st.io.push(["data", 1]);
        r.push(frame(`最後讀 data block（1 次 I/O）。${level} 個 index block + 1 個 data block = ${level + 1} 次。`, ln("return level + 1;")));
      }
      const total = st.io.reduce((a, x) => a + x[1], 0);
      r.push(frame(`總結：offset ${commas(off)} 在第 ${commas(target)} 塊，共 <b>${total} 次</b>磁碟 I/O${cached ? "（inode 已在記憶體，不算）" : "（含讀 inode 1 次）"}。題目沒說 inode 在不在記憶體時，兩種都寫出來最保險。`, null));
      return r.frames;
    }

    /* ---------- 輸入 ---------- */
    const lab = (t) => { const s = document.createElement("span"); s.textContent = t; player.toolbar.appendChild(s); };
    lab("block");
    const inB = ui.input(player, { value: "4096", width: 64 });
    lab("指標");
    const inP = ui.input(player, { value: "4", width: 40 });
    lab("direct");
    const inD = ui.input(player, { value: "12", width: 40 });
    lab("offset");
    const inOff = ui.input(player, { value: "8M", width: 110, placeholder: "例如 49152 或 8M" });
    let cached = true;
    const cBtn = ui.button(player, "inode：已在記憶體", () => { cached = !cached; cBtn.textContent = "inode：" + (cached ? "已在記憶體" : "要先讀"); go(); }, "ghost");
    ui.button(player, "計算", () => go());
    const ex = (b, p, d, o) => () => { inB.value = b; inP.value = p; inD.value = d; inOff.value = o; go(); };
    ui.button(player, "例：direct", ex("4096", "4", "12", "40000"), "ghost");
    ui.button(player, "例：single 第一個 byte", ex("4096", "4", "12", "48K"), "ghost");
    ui.button(player, "例：double", ex("4096", "4", "12", "8M"), "ghost");
    ui.button(player, "例：triple", ex("4096", "4", "12", "5G"), "ghost");
    ui.button(player, "例：超過上限", ex("1024", "4", "10", "20G"), "ghost");

    function parse() {
      const B = parseSize(inB.value);
      if (B === null || B < 64n || B > 65536n || (B & (B - 1n)) !== 0n) { flash(inB); return { err: "block 大小要是 64～65536 之間的 2 的次方（bytes），可以寫 4096 或 4K。" }; }
      const pv = ui.int(inP, { min: 1, max: 64 });
      if (pv === null) return { err: "指標大小要是 1～64 的整數（bytes）。" };
      const p = BigInt(pv);
      if (B % p !== 0n || B / p < 2n) { flash(inP); return { err: `block ${B} B 要能被指標 ${pv} B 整除，而且至少放得下 2 個指標。` }; }
      const dv = ui.int(inD, { min: 0, max: 20 });
      if (dv === null) return { err: "direct 個數要是 0～20 的整數。" };
      if (inOff.value.trim() === "") { flash(inOff); return { err: "請輸入 offset（從 0 起算的 byte 位置），例如 49152 或 8M。" }; }
      const off = parseSize(inOff.value);
      if (off === null) { flash(inOff); return { err: `「${esc(inOff.value.trim())}」不是合法的 offset。請輸入非負整數，可加 K、M、G、T（2 的次方單位），例如 49152、48K、8M。` }; }
      return { B, p, D: BigInt(dv), off };
    }
    function go() {
      const q = parse();
      if (q.err) { player.load([errFrame(q.err)]); return; }
      player.load(run(q.B, q.p, q.D, q.off, cached));
    }
    const demo = run(4096n, 4n, 12n, 8n << 20n, true);
    demo[0].caption = iconHTML("play") + " 按播放看 offset 8 MB（4 KB block、4 B 指標、12 個 direct）怎麼落到 double indirect；也可以自己改參數，或按「inode：已在記憶體」切換要不要算讀 inode 的那一次。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     動畫 2：四種配置方法在 32 個 block 的磁碟上
     ================================================================= */
  const NB = 32, COLS = 8;
  const USED = new Set([0, 1, 5, 6, 12, 13, 16, 17, 18, 23, 24, 25, 28, 29]);   // 其他檔案佔用
  const FREE_ORDER = [9, 20, 3, 27, 14, 30, 8, 21, 2, 11, 26, 19, 15, 31, 4, 7, 10, 22]; // 空閒串列的順序（故意零散）
  const cellX = (b) => 75 + (b % COLS) * 82;
  const cellY = (b) => 132 + Math.floor(b / COLS) * 64;
  const fatY = (b) => 474 + Math.floor(b / COLS) * 46;

  register("file-allocation-methods", function (root) {
    const W = 720, H0 = 430, HF = 660;
    const player = new Player(root, {
      title: "Allocation Methods 配置方法比較",
      width: W, height: H0, code: CODE_CONTIG, wide: true,
      legend: [["new", "這個檔案的 block"], ["compare", "正在讀"], ["visited", "已經讀過"], ["found", "目標第 k 塊"], ["active", "放不下的空洞"], ["muted", "其他檔案"]],
    });
    const NAME = { contig: "Contiguous", linked: "Linked", fat: "FAT", indexed: "Indexed" };
    const CODES = { contig: CODE_CONTIG, linked: CODE_LINKED, fat: CODE_FAT, indexed: CODE_INDEXED };
    let method = "contig";

    function allocate(m, L) {        // 回傳 { blocks, index, err }
      if (m === "contig") {
        for (let s = 0; s + L <= NB; s++) {
          let ok = true;
          for (let b = s; b < s + L; b++) if (USED.has(b)) { ok = false; break; }
          if (ok) return { blocks: Array.from({ length: L }, (_, i) => s + i) };
        }
        return { err: true };
      }
      if (m === "indexed") return { index: FREE_ORDER[0], blocks: FREE_ORDER.slice(1, L + 1) };
      return { blocks: FREE_ORDER.slice(0, L) };
    }

    function run(m, L, k) {
      const code = CODES[m];
      const ln = (s) => code.findIndex((l) => l.includes(s)) + 1;
      const r = new Recorder();
      const a = allocate(m, L);
      const st = { cell: {}, reads: [], fat: {}, calc: "", dir: "" };
      const role = {};
      if (!a.err) {
        a.blocks.forEach((b, i) => {
          role[b] = m === "linked" ? (i + 1 < a.blocks.length ? `第${i}塊→${a.blocks[i + 1]}` : `第${i}塊→EOF`) : `第${i}塊`;
        });
        if (a.index != null) role[a.index] = "index";
      }
      function frame(caption, line) {
        const nodes = [], labels = [];
        labels.push({ id: "dir", x: 20, y: 24, text: st.dir, cls: "title", anchor: "start" });
        if (st.calc) labels.push({ id: "calc", x: 20, y: 52, text: st.calc, cls: "strong", anchor: "start" });
        labels.push({ id: "io", x: 20, y: 80, text: `讀了 ${st.reads.length} 個磁碟 block`, cls: st.err ? "warn" : "strong", anchor: "start" });
        for (let b = 0; b < NB; b++) {
          const mine = role[b] != null;
          const s = st.cell[b] || (USED.has(b) ? "muted" : mine ? "new" : "ghost");
          nodes.push(box("b" + b, "#" + b, cellX(b), cellY(b), 66, s, 34, USED.has(b) ? "其他檔案" : mine ? role[b] : "空閒"));
        }
        labels.push({ id: "rl", x: 20, y: 402, text: "讀取順序", cls: "title", anchor: "start" });
        st.reads.forEach((b, i) => nodes.push(box("r" + i, "#" + b, 130 + i * 48, 402, 42, i === st.reads.length - 1 && st.done ? "found" : "visited", 26)));
        if (m === "fat") {
          labels.push({ id: "ft", x: 20, y: 444, text: "FAT（開機時讀進記憶體；一個 block 一格，格子位置 = block 編號，內容 = 下一塊）", cls: "title", anchor: "start" });
          for (let b = 0; b < NB; b++) {
            const i = a.blocks.indexOf(b);
            const val = USED.has(b) ? "…" : i < 0 ? "free" : i + 1 < a.blocks.length ? String(a.blocks[i + 1]) : "EOF";
            nodes.push(box("f" + b, val, cellX(b), fatY(b), 66, st.fat[b] || (USED.has(b) ? "muted" : i < 0 ? "ghost" : "new"), 26, `[${b}]`));
          }
        }
        return { nodes, labels, edges: [], caption, line };
      }

      if (a.err) {
        st.dir = `要放一個 ${L} 塊的檔案；空閒 ${NB - USED.size} 塊，但最長的連續空洞只有 5 塊`;
        st.err = true;
        st.calc = "找不到連續 " + L + " 塊 → 配置失敗";
        for (let b = 0; b < NB; b++) if (!USED.has(b)) st.cell[b] = "active";
        r.push(frame(`${iconHTML("alert")} 空閒 block 加起來有 ${NB - USED.size} 塊，比 ${L} 多，但被其他檔案切成 3、5、2、4、2、2 塊的小洞，沒有一段連續 ${L} 塊：這就是 <b>external fragmentation（外部碎片）</b>。要放進去只能做 compaction（搬動其他檔案），或改用 linked／indexed。`, ln("int contigBlock(")));
        return r.frames;
      }
      const tgt = a.blocks[k];
      st.dir = m === "contig" ? `目錄項：start = ${a.blocks[0]}、length = ${L}`
        : m === "indexed" ? `目錄項：index block = ${a.index}（裡面依序存 ${L} 個 data block 的編號）`
        : `目錄項：start = ${a.blocks[0]}、end = ${a.blocks[L - 1]}`;
      const how = {
        contig: `第一個夠大的連續空洞（first fit）從 #${a.blocks[0]} 開始，${L} 塊排在一起。`,
        linked: "從空閒串列依序拿 block，散在各處；每一塊的最後幾個 byte 存「下一塊在哪」。",
        fat: "data block 和 linked 一樣散在各處，但「下一塊」不寫在 block 裡，而是集中在下面的 FAT。",
        indexed: `先拿一個 block #${a.index} 當 index block，再拿 ${L} 個 data block；第 i 塊的位置寫在 index block 的第 i 項。`,
      };
      r.push(frame(`配置完成：${how[m]} 接下來要存取檔案的<b>第 ${k} 塊</b>（從 0 起算），看要讀幾個磁碟 block。`, 1));

      if (m === "contig") {
        st.calc = `位置 = start + k = ${a.blocks[0]} + ${k} = ${tgt}`;
        r.push(frame(`連續配置可以直接算：start + k = ${a.blocks[0]} + ${k} = ${tgt}，不必讀別的 block。`, ln("if (k < 0 || k >= length) return NIL;")));
        st.cell[tgt] = "found"; st.reads.push(tgt); st.done = true;
        r.push(frame(`讀 #${tgt}：共 1 次。不管 k 多大都只要 1 次，所以 contiguous 隨機存取最快。`, [ln("diskReads++;"), ln("return start + k;")]));
      } else if (m === "linked") {
        for (let i = 0; i < k; i++) {
          const b = a.blocks[i];
          st.cell[b] = "compare"; st.reads.push(b);
          st.calc = `第 ${i} 塊在 #${b}，裡面的指標 → #${a.blocks[i + 1]}`;
          r.push(frame(`要知道第 ${i + 1} 塊在哪，只能先把第 ${i} 塊 #${b} 讀進來，看它尾端的指標：下一塊是 #${a.blocks[i + 1]}。`, [ln("diskReads++;"), ln("b = nextPtr[b];")]));
          st.cell[b] = "visited";
        }
        st.cell[tgt] = "found"; st.reads.push(tgt); st.done = true;
        st.calc = `共讀 k + 1 = ${k} + 1 = ${k + 1} 塊`;
        r.push(frame(`讀目標 #${tgt}。前面 ${k} 塊都只是為了拿指標，共 k + 1 = <b>${k + 1}</b> 次；k 越大越慢，所以 linked 只適合循序存取。`, ln("if (b != NIL) diskReads++;")));
      } else if (m === "fat") {
        let b = a.blocks[0];
        st.calc = `從 start = ${b} 開始查 FAT`;
        for (let i = 0; i < k; i++) {
          st.fat[b] = "compare";
          const nx = a.blocks[i + 1];
          st.calc = `FAT[${b}] = ${nx}（在記憶體，不算磁碟 I/O）`;
          r.push(frame(`查 FAT[${b}] = ${nx}：第 ${i + 1} 塊在 #${nx}。FAT 在記憶體裡，查表不用讀磁碟。`, ln("b = fat[b];")));
          st.fat[b] = "visited";
          b = nx;
        }
        st.fat[b] = "found";
        st.cell[tgt] = "found"; st.reads.push(tgt); st.done = true;
        st.calc = `走了 ${k} 格 FAT，磁碟只讀 1 塊`;
        r.push(frame(`在記憶體裡走了 ${k} 格 FAT 找到 #${tgt}，磁碟只讀 <b>1</b> 次。FAT 沒有快取在記憶體時，查表也要讀磁碟，就會退化得像 linked。`, ln("if (b != NIL) diskReads++;")));
      } else {
        st.cell[a.index] = "compare"; st.reads.push(a.index);
        st.calc = `index block #${a.index} 的第 ${k} 項 = ${tgt}`;
        r.push(frame(`第 1 次：讀 index block #${a.index}，第 ${k} 項寫著 ${tgt}。`, [ln("/* 第 1 次"), ln("int b = index[k];")]));
        st.cell[a.index] = "visited";
        st.cell[tgt] = "found"; st.reads.push(tgt); st.done = true;
        r.push(frame(`第 2 次：讀 data block #${tgt}。不管 k 是多少都是 2 次（index block 已在記憶體時只要 1 次），代價是多佔一個 index block。`, [ln("/* 第 2 次"), ln("return b;")]));
      }
      const cmp = `同樣存取第 ${k} 塊：contiguous ${allocate("contig", L).err ? `放不下（沒有連續 ${L} 塊）` : "1 次"}、linked ${k + 1} 次、FAT 1 次（FAT 在記憶體）、indexed 2 次。`;
      r.push(frame(`${NAME[m]} 共讀 <b>${st.reads.length}</b> 個 block。${cmp}`, null));
      return r.frames;
    }

    /* ---------- 輸入 ---------- */
    const btns = {};
    Object.keys(NAME).forEach((m) => { btns[m] = ui.button(player, NAME[m], () => { method = m; paint(); go(); }, m === method ? "primary" : "ghost"); });
    const paint = () => Object.keys(btns).forEach((m) => { btns[m].className = "vop " + (m === method ? "primary" : "ghost"); });
    const lab = (t) => { const s = document.createElement("span"); s.textContent = t; player.toolbar.appendChild(s); };
    lab("檔案長度");
    const inL = ui.input(player, { value: "5", width: 44 });
    lab("存取第 k 塊");
    const inK = ui.input(player, { value: "3", width: 44 });
    ui.button(player, "執行", () => go());
    const ex = (m, L, k) => () => { method = m; paint(); inL.value = L; inK.value = k; go(); };
    ui.button(player, "例：linked 走到最後一塊", ex("linked", "8", "7"), "ghost");
    ui.button(player, "例：連續放不下", ex("contig", "7", "2"), "ghost");
    ui.button(player, "例：FAT 查表", ex("fat", "6", "4"), "ghost");

    function go() {
      player.setCode(CODES[method]);
      player.resize(W, method === "fat" ? HF : H0);
      const L = ui.int(inL, { min: 1, max: 12 });
      if (L === null) { player.load([errFrame("檔案長度要是 1～12 的整數（block 數）。小磁碟只有 18 個空閒 block，indexed 還要多一個 index block。")]); return; }
      const k = ui.int(inK, { min: 0, max: L - 1 });
      if (k === null) { player.load([errFrame(`k 要是 0～${L - 1} 的整數：長度 ${L} 的檔案，block 從第 0 塊編到第 ${L - 1} 塊。`)]); return; }
      player.load(run(method, L, k));
    }
    const demo = run("contig", 5, 3);
    demo[0].caption = iconHTML("play") + " 按播放看 contiguous 怎麼存取第 3 塊；切換上方的四種方法，比較同一個檔案、同一個 k 要讀幾個磁碟 block。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  // 圖 1：連續配置、目錄項與外部碎片
  figure("file-allocation-contiguous", () => {
    const nodes = [], labels = [];
    const files = { 0: "A", 1: "A", 2: "A", 5: "B", 6: "B", 9: "C", 10: "C", 11: "C", 12: "C", 15: "D", 16: "D" };
    for (let b = 0; b < 18; b++) {
      const x = 46 + b * 38;
      nodes.push(box("d" + b, files[b] || "", x, 70, 34, files[b] ? "default" : "ghost", 34));
      labels.push({ id: "n" + b, x, y: 100, text: String(b) });
    }
    labels.push({ id: "t", x: 20, y: 30, text: "磁碟上的 18 個 block（A～D 是四個檔案，空白是空閒）", cls: "title", anchor: "start" });
    labels.push({ id: "h1", x: 179, y: 124, text: "空洞 2 塊", cls: "warn" });
    labels.push({ id: "h2", x: 331, y: 124, text: "空洞 2 塊", cls: "warn" });
    labels.push({ id: "h3", x: 559, y: 124, text: "空洞 2 塊", cls: "warn" });
    labels.push({ id: "h4", x: 692, y: 124, text: "1 塊", cls: "warn" });
    labels.push({ id: "dt", x: 20, y: 164, text: "目錄項只要記 (start, length)", cls: "title", anchor: "start" });
    const rows = [["A", 0, 3], ["B", 5, 2], ["C", 9, 4], ["D", 15, 2]];
    labels.push({ id: "c1", x: 60, y: 190, text: "檔名", cls: "title" }, { id: "c2", x: 140, y: 190, text: "start", cls: "title" }, { id: "c3", x: 220, y: 190, text: "length", cls: "title" });
    rows.forEach(([f, s, l], i) => {
      const y = 218 + i * 30;
      nodes.push(box("r" + i, f, 60, y, 60, "default", 26), box("s" + i, String(s), 140, y, 70, "default", 26), box("l" + i, String(l), 220, y, 70, "default", 26));
    });
    labels.push({ id: "e1", x: 330, y: 200, text: "存取 C 的第 2 塊：start + 2 = 9 + 2 = 11，直接算出，讀 1 次", cls: "ok", anchor: "start" });
    labels.push({ id: "e2", x: 330, y: 236, text: "新檔案要 3 塊：空閒共 7 塊，卻沒有連續 3 塊", cls: "warn", anchor: "start" });
    labels.push({ id: "e3", x: 330, y: 262, text: "→ external fragmentation（外部碎片）", cls: "warn", anchor: "start" });
    labels.push({ id: "e4", x: 330, y: 298, text: "C 想變大也不行：後面的 13、14 夠，但再多就撞到 D", anchor: "start" });
    return { width: 740, height: 330, nodes, labels, edges: [] };
  });

  // 圖 2：linked 與 FAT
  figure("file-allocation-linked-fat", () => {
    const nodes = [], labels = [], edges = [];
    const chain = [9, 16, 1, 10, 25];
    labels.push({ id: "t1", x: 20, y: 26, text: "(a) Linked：指標寫在每個 data block 的尾端", cls: "title", anchor: "start" });
    labels.push({ id: "dir", x: 20, y: 58, text: "目錄項：start = 9、end = 25", cls: "strong", anchor: "start" });
    chain.forEach((b, i) => {
      const x = 90 + i * 140;
      nodes.push(box("c" + i, "#" + b, x, 110, 92, "new", 40, `next = ${i + 1 < chain.length ? chain[i + 1] : "−1"}`));
      if (i) edges.push({ from: "c" + (i - 1), to: "c" + i, directed: true });
    });
    labels.push({ id: "w", x: 370, y: 162, text: "第 k 塊要先讀前面 k 塊才拿得到指標：共讀 k + 1 塊", cls: "warn" });
    labels.push({ id: "t2", x: 20, y: 204, text: "(b) FAT：把所有「下一塊」集中成一張表，格子位置 = block 編號", cls: "title", anchor: "start" });
    const rows = [0, 1, 2, "…", 9, 10, "…", 16, "…", 25];
    const val = { 0: "free", 1: "10", 2: "free", 9: "16", 10: "25", 16: "1", 25: "EOF" };
    rows.forEach((b, i) => {
      const x = 74 + i * 66;
      if (b === "…") { labels.push({ id: "fd" + i, x, y: 246, text: "…" }); return; }
      const mine = chain.includes(b);
      nodes.push(box("f" + b, val[b], x, 246, 58, mine ? "new" : "ghost", 30, `[${b}]`));
    });
    labels.push({ id: "w2", x: 370, y: 300, text: "FAT 放在記憶體：沿表走 k 格不用讀磁碟，再讀 1 次 data block", cls: "ok" });
    return { width: 740, height: 320, nodes, labels, edges };
  });

  // 圖 3：indexed 配置
  figure("file-allocation-indexed", () => {
    const nodes = [], labels = [], edges = [];
    labels.push({ id: "dir", x: 20, y: 26, text: "目錄項：index block = 19", cls: "strong", anchor: "start" });
    labels.push({ id: "it", x: 130, y: 62, text: "index block #19", cls: "title" });
    const ent = [9, 16, 1, 10, 25, -1, -1];
    ent.forEach((b, i) => {
      nodes.push(box("e" + i, b < 0 ? "−1" : String(b), 130, 92 + i * 32, 90, b < 0 ? "ghost" : i === 3 ? "compare" : "default", 28));
      labels.push({ id: "ei" + i, x: 72, y: 92 + i * 32, text: `[${i}]`, anchor: "end", cls: i === 3 ? "strong" : "" });
    });
    [9, 16, 1, 10, 25].forEach((b, i) => {
      const y = 92 + i * 56;
      nodes.push(box("d" + i, "#" + b, 420, y, 90, i === 3 ? "found" : "new", 34, `第 ${i} 塊`));
      edges.push({ from: "e" + i, to: "d" + i, directed: true, state: i === 3 ? "compare" : "default" });
    });
    labels.push({ id: "c1", x: 500, y: 110, text: "第 3 塊：讀 index block，", anchor: "start", cls: "ok" });
    labels.push({ id: "c2", x: 500, y: 134, text: "看 [3] = 10，再讀 #10", anchor: "start", cls: "ok" });
    labels.push({ id: "c3", x: 500, y: 158, text: "→ 共 2 次，和 k 無關", anchor: "start", cls: "ok" });
    labels.push({ id: "c4", x: 500, y: 222, text: "沒用到的項（−1）也佔空間：", anchor: "start", cls: "warn" });
    labels.push({ id: "c5", x: 500, y: 246, text: "小檔案浪費一整個 block", anchor: "start", cls: "warn" });
    return { width: 740, height: 370, nodes, labels, edges };
  });

  // 圖 4：UNIX inode
  figure("file-allocation-inode-tree", () => {
    const nodes = [], labels = [], edges = [];
    labels.push({ id: "it", x: 90, y: 24, text: "inode", cls: "title" });
    nodes.push(box("a", "屬性、size…", 90, 56, 160, "muted", 30));
    const slots = [["d0", "direct 0"], ["dd", "⋮"], ["d11", "direct 11"], ["s", "single"], ["db", "double"], ["t", "triple"]];
    slots.forEach(([id, nm], i) => nodes.push(box(id, nm, 90, 96 + i * 38, 160, i < 3 ? "found" : "compare", 30)));
    // direct → data
    nodes.push(box("x0", "data", 330, 70, 70, "found", 26), box("x11", "data", 330, 120, 70, "found", 26));
    edges.push({ from: "d0", to: "x0", directed: true, state: "found" }, { from: "d11", to: "x11", directed: true, state: "found" });
    // single
    nodes.push(box("s1", "index", 330, 210, 70, "compare", 26));
    nodes.push(box("s1d", "data ×N", 480, 210, 90, "found", 26));
    edges.push({ from: "s", to: "s1", directed: true, state: "compare" }, { from: "s1", to: "s1d", directed: true, state: "found" });
    // double
    nodes.push(box("b1", "index", 330, 262, 70, "compare", 26), box("b2", "index ×N", 480, 262, 90, "compare", 26), box("b3", "data ×N²", 630, 262, 96, "found", 26));
    edges.push({ from: "db", to: "b1", directed: true, state: "compare" }, { from: "b1", to: "b2", directed: true, state: "compare" }, { from: "b2", to: "b3", directed: true, state: "found" });
    // triple
    nodes.push(box("t1", "index", 330, 314, 70, "compare", 26), box("t2", "index ×N", 455, 314, 90, "compare", 26), box("t3", "index ×N²", 580, 314, 96, "compare", 26), box("t4", "data ×N³", 690, 360, 90, "found", 26));
    edges.push({ from: "t", to: "t1", directed: true, state: "compare" }, { from: "t1", to: "t2", directed: true, state: "compare" }, { from: "t2", to: "t3", directed: true, state: "compare" }, { from: "t3", to: "t4", directed: true, state: "found" });
    labels.push({ id: "n1", x: 480, y: 70, text: "小檔案：只用 direct，1 次 I/O", anchor: "start", cls: "ok" });
    labels.push({ id: "n2", x: 480, y: 120, text: "N = block 大小 ÷ 指標大小", anchor: "start", cls: "strong" });
    labels.push({ id: "n3", x: 20, y: 380, text: "最大檔案 = (direct 數 + N + N² + N³) × block 大小", anchor: "start", cls: "strong" });
    return { width: 760, height: 400, nodes, labels, edges };
  });

  // 圖 5：空閒空間管理四種做法
  figure("file-allocation-free-space", () => {
    const nodes = [], labels = [], edges = [];
    const free = [2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 17, 18];
    labels.push({ id: "t0", x: 20, y: 22, text: "空閒 block：2 3 4 5 8 9 10 11 12 13 17 18", cls: "strong", anchor: "start" });
    labels.push({ id: "t1", x: 20, y: 54, text: "(a) Bit vector：每個 block 1 個 bit，1 = 空閒", cls: "title", anchor: "start" });
    for (let b = 0; b < 20; b++) {
      const x = 40 + b * 34;
      nodes.push(box("v" + b, free.includes(b) ? "1" : "0", x, 86, 30, free.includes(b) ? "found" : "default", 28));
      labels.push({ id: "vn" + b, x, y: 114, text: String(b) });
    }
    labels.push({ id: "t2", x: 20, y: 148, text: "(b) Linked list：每個空閒 block 指向下一個", cls: "title", anchor: "start" });
    [2, 3, 4, 5, 8].forEach((b, i) => {
      nodes.push(box("l" + i, "#" + b, 70 + i * 76, 182, 52, "found", 28));
      if (i) edges.push({ from: "l" + (i - 1), to: "l" + i, directed: true });
    });
    labels.push({ id: "ld", x: 440, y: 182, text: "… 一次只知道一塊", anchor: "start" });
    labels.push({ id: "t3", x: 20, y: 228, text: "(c) Grouping：第一塊存 n 個空閒位址（n = 4），最後一個是下一組", cls: "title", anchor: "start" });
    nodes.push(box("g1", "3 4 5 → 8", 120, 264, 150, "found", 30, "存在 #2"), box("g2", "9 10 11 → 12", 340, 264, 170, "found", 30, "存在 #8"), box("g3", "13 17 18", 560, 264, 150, "found", 30, "存在 #12"));
    edges.push({ from: "g1", to: "g2", directed: true }, { from: "g2", to: "g3", directed: true });
    labels.push({ id: "t4", x: 20, y: 318, text: "(d) Counting：記 (第一塊, 連續幾塊)", cls: "title", anchor: "start" });
    [["(2, 4)", 120], ["(8, 6)", 260], ["(17, 2)", 400]].forEach(([t, x], i) => nodes.push(box("c" + i, t, x, 350, 110, "found", 30)));
    labels.push({ id: "cn", x: 480, y: 350, text: "12 個空閒 block 只要 3 筆", anchor: "start", cls: "ok" });
    return { width: 740, height: 380, nodes, labels, edges };
  });
})();
