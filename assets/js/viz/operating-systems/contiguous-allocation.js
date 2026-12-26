/* =====================================================================
   Contiguous Allocation, Fragmentation and Segmentation（連續配置、碎片與分段）主題的視覺化
   - contig-fit : 輸入空洞與一串配置／釋放請求，切換 first／best／worst／next fit，
                  逐步畫出記憶體條、選中的空洞與理由，失敗時算出外部碎片
   - contig-seg : 輸入 segment table（base:limit）與邏輯位址 <s,d>，逐步檢查 s < STLR、
                  d < limit，算出實體位址或 trap
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/contiguous-allocation.c 原封不動取出
  const CODE_FIT = [
    "int pickHole(int size, int strategy) {",
    "  int pick = -1;",
    "  if (strategy == NEXT) {            /* 從上次停下的地方往後找，繞一圈 */",
    "    int s = 0;",
    "    while (s < nb && mem[s].start + mem[s].size <= lastPos) s++;",
    "    for (int k = 0; k < nb; k++) {",
    "      int i = (s + k) % nb;",
    "      if (mem[i].owner == 0 && mem[i].size >= size) return i;",
    "    }",
    "    return -1;",
    "  }",
    "  for (int i = 0; i < nb; i++) {",
    "    if (mem[i].owner != 0 || mem[i].size < size) continue;  /* 不是空洞或太小 */",
    "    if (strategy == FIRST) return i;                         /* 第一個夠大的就用 */",
    "    if (pick < 0",
    "        || (strategy == BEST && mem[i].size < mem[pick].size)    /* 最小的夠大空洞 */",
    "        || (strategy == WORST && mem[i].size > mem[pick].size))  /* 最大的空洞 */",
    "      pick = i;",
    "  }",
    "  return pick;",
    "}",
    "",
    "int allocate(int pid, int size, int strategy) {",
    "  int i = pickHole(size, strategy);",
    "  if (i < 0) return -1;              /* 沒有夠大的空洞：配置失敗 */",
    "  if (mem[i].size > size) {          /* 切開：前段給行程，後段仍是空洞 */",
    "    for (int j = nb; j > i + 1; j--) mem[j] = mem[j - 1];",
    "    mem[i + 1].start = mem[i].start + size;",
    "    mem[i + 1].size = mem[i].size - size;",
    "    mem[i + 1].owner = 0;",
    "    nb++;",
    "  }",
    "  mem[i].size = size;",
    "  mem[i].owner = pid;",
    "  lastPos = mem[i].start + size;",
    "  return mem[i].start;",
    "}",
    "",
    "void freeBlock(int pid) {",
    "  for (int i = 0; i < nb; i++) {",
    "    if (mem[i].owner != pid) continue;",
    "    mem[i].owner = 0;                                /* 變回空洞 */",
    "    if (i + 1 < nb && mem[i + 1].owner == 0) {       /* 和後面的空洞合併 */",
    "      mem[i].size += mem[i + 1].size;",
    "      removeAt(i + 1);",
    "    }",
    "    if (i > 0 && mem[i - 1].owner == 0) {            /* 和前面的空洞合併 */",
    "      mem[i - 1].size += mem[i].size;",
    "      removeAt(i);",
    "    }",
    "    return;",
    "  }",
    "}"
  ];
  const CODE_SEG = [
    "int segTranslate(int s, int d) {",
    "  if (s >= segCount) return -1;      /* segment 編號超出 STLR：trap */",
    "  if (d >= segTable[s].limit)",
    "    return -1;                       /* offset 越界：trap（segmentation fault） */",
    "  return segTable[s].base + d;       /* 實體位址 = base + d（是相加，不是接起來） */",
    "}"
  ];

  const bad = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
  const NAMES = { first: "First Fit", best: "Best Fit", worst: "Worst Fit", next: "Next Fit" };
  const USED = 50; // 原本就被占用的區塊大小（畫成灰色，不按比例）

  // ===================================================================
  // 純模擬（和 C 程式同一套規則），回傳每一步的事件，動畫與總結都用它
  // ===================================================================
  function simulate(holes, reqs, st) {
    const mem = [];
    let a = 0;
    holes.forEach((h, k) => {
      mem.push({ start: a, size: h, owner: 0 }); a += h;
      if (k < holes.length - 1) { mem.push({ start: a, size: USED, owner: -1 }); a += USED; }
    });
    let lastPos = 0, pid = 0;
    const steps = [];
    const snap = () => mem.map((b) => Object.assign({}, b));
    reqs.forEach((r, k) => {
      if (r.kind === "free") {
        const i = mem.findIndex((b) => b.owner === r.pid);
        if (i < 0) { steps.push({ k, kind: "nofree", pid: r.pid, before: snap() }); return; }
        const before = snap();
        mem[i].owner = 0;
        let merged = [];
        let at = i;
        if (i + 1 < mem.length && mem[i + 1].owner === 0) { merged.push(mem[i + 1].size); mem[i].size += mem[i + 1].size; mem.splice(i + 1, 1); }
        if (i > 0 && mem[i - 1].owner === 0) { merged.push(mem[i - 1].size); mem[i - 1].size += mem[i].size; mem.splice(i, 1); at = i - 1; }
        steps.push({ k, kind: "free", pid: r.pid, idx: i, at, merged, before, after: snap() });
        return;
      }
      pid++;
      const size = r.size, before = snap();
      // 掃描：記下每個空洞的判斷
      const look = {}; // idx -> "small" | "fit"
      let pick = -1, start = 0;
      if (st === "next") {
        while (start < mem.length && mem[start].start + mem[start].size <= lastPos) start++;
        for (let t = 0; t < mem.length; t++) {
          const i = (start + t) % mem.length;
          if (mem[i].owner !== 0) continue;
          if (mem[i].size >= size) { look[i] = "fit"; pick = i; break; }
          look[i] = "small";
        }
      } else {
        for (let i = 0; i < mem.length; i++) {
          if (mem[i].owner !== 0) continue;
          if (mem[i].size < size) { look[i] = "small"; continue; }
          look[i] = "fit";
          if (st === "first") { pick = i; break; }
          if (pick < 0 || (st === "best" && mem[i].size < mem[pick].size) || (st === "worst" && mem[i].size > mem[pick].size)) pick = i;
        }
      }
      if (pick < 0) {
        const hs = mem.filter((b) => b.owner === 0).map((b) => b.size);
        steps.push({ k, kind: "fail", pid, size, look, start, before, total: hs.reduce((x, y) => x + y, 0), largest: hs.length ? Math.max(...hs) : 0, lastPos });
        return;
      }
      const hole = mem[pick].size, addr = mem[pick].start;
      if (hole > size) mem.splice(pick + 1, 0, { start: addr + size, size: hole - size, owner: 0 });
      mem[pick].size = size; mem[pick].owner = pid;
      const lp = lastPos;
      lastPos = addr + size;
      steps.push({ k, kind: "alloc", pid, size, look, pick, hole, addr, start, before, after: snap(), lastPos: lp });
    });
    return { steps, final: snap() };
  }

  // ===================================================================
  // 動畫 1：動態配置策略
  // ===================================================================
  register("contig-fit", function (root) {
    const player = new Player(root, {
      title: "Dynamic Storage Allocation 動態配置策略",
      width: 720, height: 370, code: CODE_FIT, wide: true,
      legend: [["ghost", "空洞"], ["muted", "原本就被占用"], ["compare", "夠大的候選"], ["found", "選中"], ["new", "剛配置"], ["removed", "太小／失敗／釋放"]],
    });
    const ln = (s) => CODE_FIT.findIndex((l) => l.includes(s)) + 1;
    const LN = {
      next: [ln("if (strategy == NEXT)"), ln("while (s < nb && mem[s].start"), ln("int i = (s + k) % nb;"), ln("if (mem[i].owner == 0 && mem[i].size >= size) return i;")],
      scan: [ln("for (int i = 0; i < nb; i++) {"), ln("if (mem[i].owner != 0 || mem[i].size < size) continue;")],
      first: [ln("if (strategy == FIRST) return i;")],
      best: [ln("|| (strategy == BEST"), ln("pick = i;")],
      worst: [ln("|| (strategy == WORST"), ln("pick = i;")],
      fail: [ln("if (i < 0) return -1;")],
      split: [ln("if (mem[i].size > size) {"), ln("mem[i + 1].start = mem[i].start + size;"), ln("mem[i + 1].size = mem[i].size - size;"), ln("mem[i].owner = pid;"), ln("lastPos = mem[i].start + size;")],
      exact: [ln("if (mem[i].size > size) {"), ln("mem[i].owner = pid;"), ln("lastPos = mem[i].start + size;")],
      free: [ln("mem[i].owner = 0;")],
      mergeR: [ln("if (i + 1 < nb && mem[i + 1].owner == 0)"), ln("mem[i].size += mem[i + 1].size;")],
      mergeL: [ln("if (i > 0 && mem[i - 1].owner == 0)"), ln("mem[i - 1].size += mem[i].size;")],
    };

    let HOLES = [], REQS = [], ST = "first", status = [];
    const X0 = 20, BW = 680, BY = 160, BH = 46;

    function widths(mem) {
      const nUsed = mem.filter((b) => b.owner < 0).length;
      const avail = BW - nUsed * 26 - (mem.length - 1) * 2;
      const sizes = mem.filter((b) => b.owner >= 0).map((b) => b.size);
      const MIN = 38;
      let scale = avail / sizes.reduce((x, y) => x + y, 0);
      for (let t = 0; t < 6; t++) {
        const small = sizes.filter((s) => s * scale < MIN);
        const big = sizes.filter((s) => s * scale >= MIN);
        if (!big.length) break;
        scale = (avail - small.length * MIN) / big.reduce((x, y) => x + y, 0);
      }
      return mem.map((b) => (b.owner < 0 ? 26 : Math.max(MIN, b.size * scale)));
    }

    function frame(caption, line, o = {}) {
      const nodes = [], labels = [], pointers = [];
      const mem = o.mem || [];
      labels.push({ id: "cfg", x: X0, y: 20, text: `${NAMES[ST]}｜單位 KB；左邊是低位址；灰色是原本就被占用的區塊（各 ${USED}，不按比例畫）`, cls: "title", anchor: "start" });
      labels.push({ id: "qt", x: X0, y: 48, text: "請求序列", cls: "title", anchor: "start" });
      REQS.forEach((r, k) => {
        const s = k === o.cur ? "active" : status[k] === "ok" ? "found" : status[k] === "fail" ? "removed" : status[k] === "skip" ? "muted" : "default";
        nodes.push({ id: "q" + k, label: r.kind === "free" ? `free P${r.pid}` : `P${r.pid} ${r.size}`, shape: "box", x: 130 + k * 80, y: 48, w: 74, h: 28, state: s });
      });
      // 記憶體條
      const W = widths(mem);
      let x = X0;
      const look = o.look || {}, hs = o.hs || {};
      mem.forEach((b, i) => {
        const w = W[i], cx = x + w / 2;
        // id 用起始位址，讓同一塊記憶體在前後畫面平滑移動
        const id = "m" + b.start;
        let st;
        if (b.owner < 0) st = "muted";
        else if (hs[i]) st = hs[i];
        else if (b.owner === 0) st = look[i] === "fit" ? "compare" : "ghost";
        else st = "default";
        nodes.push({ id, label: b.owner < 0 ? "" : String(b.size), shape: "box", x: cx, y: BY, w: w - 2, h: BH, state: st });
        if (b.owner > 0) labels.push({ id: "n" + b.start, x: cx, y: BY - 33, text: `P${b.owner}`, cls: "strong" });
        if (b.owner === 0 && look[i]) labels.push({ id: "lk" + b.start, x: cx, y: BY + 38, text: look[i] === "fit" ? "夠大" : "太小", cls: look[i] === "fit" ? "ok" : "warn" });
        if (o.pick === i) pointers.push({ id: "pk", label: "選這個", target: id, dir: "up", state: "found" });
        if (o.start != null && ST === "next" && o.start % mem.length === i) labels.push({ id: "np", x: cx, y: BY + 58, text: "從這裡找", cls: "strong" });
        x += w + 2;
      });
      // 統計
      const holes = mem.filter((b) => b.owner === 0).map((b) => b.size);
      const tot = holes.reduce((p, q) => p + q, 0), big = holes.length ? Math.max(...holes) : 0;
      labels.push({ id: "st", x: X0, y: 258, text: `空洞 ${holes.length} 個：${holes.join("、") || "無"}｜總空閒 ${tot}、最大 ${big}`, cls: "title", anchor: "start" });
      if (o.calc) labels.push({ id: "calc", x: X0, y: 286, text: o.calc, cls: o.calcCls || "strong", anchor: "start" });
      (o.summary || []).forEach((t, k) => labels.push({ id: "sm" + k, x: X0, y: 286 + k * 22, text: t.text, cls: t.cls, anchor: "start" }));
      return { nodes, labels, pointers, edges: [], caption, line };
    }

    function reason(s) {
      const fits = Object.keys(s.look).filter((i) => s.look[i] === "fit").map(Number);
      const smalls = Object.keys(s.look).filter((i) => s.look[i] === "small").map(Number);
      const sz = (i) => s.before[i].size;
      if (ST === "first") {
        return `First Fit 從低位址往高位址找，${smalls.length ? `先看到的 ${smalls.map(sz).join("、")} 都 &lt; ${s.size}，` : ""}第一個夠大的是 <b>${s.hole}</b>，立刻選它，後面的空洞不用再看。`;
      }
      if (ST === "next") {
        return `Next Fit 不從頭找，而是從上次配置結束的位置（${s.lastPos}）所在的空洞往後找，到底再繞回開頭。${smalls.length ? `${smalls.map(sz).join("、")} 太小，` : ""}第一個夠大的是 <b>${s.hole}</b>。`;
      }
      const left = fits.map((i) => `${sz(i)}（剩 ${sz(i) - s.size}）`).join("、");
      if (ST === "best") return `Best Fit 要看完<b>全部</b>空洞：夠大的有 ${left}，選剩下最少的 <b>${s.hole}</b>，把大空洞留給以後的大請求。`;
      return `Worst Fit 要看完<b>全部</b>空洞：夠大的有 ${left}，選最大的 <b>${s.hole}</b>，希望剩下的 ${s.hole - s.size} 還大到能給別人用。`;
    }

    function run(holes, reqs, st) {
      HOLES = holes; REQS = reqs; ST = st; status = reqs.map(() => null);
      const res = simulate(holes, reqs, st);
      const r = new Recorder();
      const L0 = res.steps.length ? res.steps[0].before : [];
      r.push(frame(`記憶體裡有 ${holes.length} 個空洞（${holes.join("、")} KB），中間隔著原本就被占用的區塊。接下來依序處理 ${reqs.length} 個請求，策略是 <b>${NAMES[st]}</b>。`, null, { mem: L0 }));
      res.steps.forEach((s) => {
        if (s.kind === "nofree") {
          status[s.k] = "skip";
          r.push(frame(`free P${s.pid}：P${s.pid} 先前沒有配置成功，記憶體裡沒有它，這個釋放什麼都不做。`, null, { mem: s.before, cur: s.k }));
          return;
        }
        if (s.kind === "free") {
          r.push(frame(`free P${s.pid}：P${s.pid} 的 ${s.before[s.idx].size} KB 還給系統，先標成空洞。`, LN.free, { mem: s.before, cur: s.k, hs: { [s.idx]: "removed" } }));
          status[s.k] = "ok";
          const msg = s.merged.length ? `它旁邊有空洞（${s.merged.join("、")} KB），立刻<b>合併</b>成一個 ${s.after[s.at].size} KB 的空洞；不合併的話，相鄰的小洞會被當成好幾個不夠大的洞。` : `它旁邊沒有相鄰的空洞（左右是行程、占用區或記憶體的邊界），沒辦法合併，只是多了一個 ${s.after[s.at].size} KB 的空洞。`;
          r.push(frame(`free P${s.pid}：${msg}`, s.merged.length ? LN.mergeR.concat(LN.mergeL) : LN.free, { mem: s.after, cur: s.k, hs: { [s.at]: "visited" } }));
          return;
        }
        const scanLine = st === "next" ? LN.next : st === "first" ? LN.scan.concat(LN.first) : LN.scan.concat(LN[st]);
        if (s.kind === "fail") {
          r.push(frame(`P${s.pid} 要 ${s.size} KB：${Object.keys(s.look).length ? `每個空洞都檢查過，全部 &lt; ${s.size}` : "記憶體裡已經沒有任何空洞"}，找不到可以放的地方。`, scanLine.concat(LN.fail), { mem: s.before, cur: s.k, look: s.look, start: s.start, calc: `需要 ${s.size}，最大空洞只有 ${s.largest}`, calcCls: "warn" }));
          status[s.k] = "fail";
          const hsAll = {};
          s.before.forEach((b, i) => { if (b.owner === 0) hsAll[i] = "removed"; });
          const ext = s.total >= s.size;
          r.push(frame(ext ? `<b>配置失敗：外部碎片</b>。空閒空間加起來 ${s.total} KB ≥ ${s.size} KB，總量明明夠，但被切成 ${Object.keys(hsAll).length} 個不相連的洞，最大只有 ${s.largest} KB。要放進去只能 compaction（把行程搬緊），或改用分頁。` : `<b>配置失敗：記憶體真的不夠</b>。空閒空間全部加起來只有 ${s.total} KB &lt; ${s.size} KB，就算 compaction 也放不下，只能等別的行程結束或換出。`, LN.fail, { mem: s.before, cur: s.k, hs: hsAll, calc: ext ? `外部碎片：空閒 ${s.total} ≥ 需要 ${s.size}，但最大空洞 ${s.largest} < ${s.size}` : `空閒總量 ${s.total} < 需要 ${s.size}`, calcCls: "warn" }));
          return;
        }
        r.push(frame(`P${s.pid} 要 ${s.size} KB。${reason(s)}`, scanLine, { mem: s.before, cur: s.k, look: s.look, pick: s.pick, start: s.start, hs: { [s.pick]: "found" }, calc: `選中的空洞起點 ${s.addr}、大小 ${s.hole}` }));
        status[s.k] = "ok";
        const rest = s.hole - s.size;
        r.push(frame(rest ? `把空洞切開：前面 ${s.size} KB 給 P${s.pid}（位址 ${s.addr}～${s.addr + s.size - 1}），後面剩下的 <b>${rest} KB</b> 仍然是空洞。${rest < 60 ? "剩下的洞很小，之後大概很難再用上，這就是外部碎片的來源。" : ""}` : `大小剛好 ${s.size} KB，整個空洞給 P${s.pid}，不留下碎片。`, rest ? LN.split : LN.exact, { mem: s.after, cur: s.k, hs: { [s.pick]: "new" }, calc: `P${s.pid} 放在位址 ${s.addr}` }));
      });
      // 總結：四種策略一起比
      const summary = ["first", "best", "worst", "next"].map((x) => {
        const sr = simulate(holes, reqs, x);
        const fails = sr.steps.filter((s) => s.kind === "fail");
        const hs = sr.final.filter((b) => b.owner === 0).map((b) => b.size);
        return { text: `${NAMES[x]}：${fails.length ? fails.map((f) => `P${f.pid} 失敗`).join("、") : "全部放得下"}；最後空洞 ${hs.join("、") || "無"}`, cls: x === st ? "strong" : fails.length ? "warn" : "ok" };
      });
      const fails = res.steps.filter((s) => s.kind === "fail").length;
      r.push(frame(`做完了。${NAMES[st]} ${fails ? `有 ${fails} 個請求失敗` : "全部請求都放得下"}。下方列出同一組輸入換成四種策略的結果，可以按上面的按鈕切換策略逐步看。`, null, { mem: res.final, summary }));
      return r.frames;
    }

    const inH = ui.input(player, { placeholder: "空洞大小，空白隔開", value: "450 150 350 200", width: 150 });
    const inR = ui.input(player, { placeholder: "請求：數字=配置，-k=釋放 Pk", value: "280 200 110 -1 140 360", width: 200 });
    let mode = "first";
    function fail(el, msg) {
      bad(el); REQS = []; status = [];
      player.load([frame(`${iconHTML("alert")} ${msg}`, null, { mem: [] })], { autoplay: false });
    }
    function go(st) {
      if (st) mode = st;
      const ht = inH.value.trim().split(/[\s,]+/).filter(Boolean);
      if (!ht.length || ht.length > 6 || ht.some((x) => !/^\d{1,3}$/.test(x) || Number(x) < 10))
        return fail(inH, `空洞請輸入 1～6 個 10～999 的整數（KB），用空白隔開。目前是「${esc(inH.value)}」。`);
      const rt = inR.value.trim().split(/[\s,]+/).filter(Boolean);
      if (!rt.length || rt.length > 7)
        return fail(inR, "請求請輸入 1～7 個：正整數表示配置（依序叫 P1、P2…），-k 表示釋放 Pk。");
      const reqs = [];
      let n = 0;
      const freed = new Set();
      for (const t of rt) {
        if (/^\d{1,3}$/.test(t) && Number(t) >= 1) { n++; reqs.push({ kind: "alloc", size: Number(t), pid: n }); continue; }
        const m = /^-[Pp]?(\d)$/.exec(t);
        if (!m) return fail(inR, `看不懂「${esc(t)}」：配置寫 1～999 的整數，釋放寫 -k（例如 -2 表示釋放 P2）。`);
        const k = Number(m[1]);
        if (k < 1 || k > n) return fail(inR, `「${esc(t)}」要釋放 P${k}，但在它之前只配置了 ${n} 個行程。`);
        if (freed.has(k)) return fail(inR, `P${k} 被釋放了兩次。`);
        freed.add(k); reqs.push({ kind: "free", pid: k });
      }
      player.load(run(ht.map(Number), reqs, mode));
    }
    ui.button(player, "First Fit", () => go("first"));
    ui.button(player, "Best Fit", () => go("best"));
    ui.button(player, "Worst Fit", () => go("worst"));
    ui.button(player, "Next Fit", () => go("next"));
    ui.button(player, "預設例子", () => { inH.value = "450 150 350 200"; inR.value = "280 200 110 -1 140 360"; go(); }, "ghost");
    ui.button(player, "Best Fit 也會輸", () => { inH.value = "350 250 250"; inR.value = "140 120 250 230"; go("best"); }, "ghost");
    ui.button(player, "釋放與合併", () => { inH.value = "300 200"; inR.value = "100 100 -1 -2 250"; go(); }, "ghost");
    [inH, inR].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = run([450, 150, 350, 200], [280, 200, 110, -1, 140, 360].map((v, i, a) => (v < 0 ? { kind: "free", pid: -v } : { kind: "alloc", size: v, pid: a.slice(0, i + 1).filter((x) => x > 0).length })), "first");
    demo[0].caption = iconHTML("play") + " 按播放看示範：4 個空洞 450、150、350、200 KB，依序配置 P1～P3、釋放 P1、再配置 P4、P5。First Fit 到 P5（360 KB）會失敗：空閒加起來 700 KB，卻沒有一個洞 ≥ 360，這就是外部碎片。左邊輸入框是空洞，右邊是請求（數字＝配置，-k＝釋放 Pk）；按上面四個策略按鈕切換，Best Fit 和 Next Fit 這組都放得下。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：segmentation 位址轉換
  // ===================================================================
  register("contig-seg", function (root) {
    const player = new Player(root, {
      title: "Segmentation 分段位址轉換",
      width: 720, height: 390, code: CODE_SEG, wide: true,
      legend: [["compare", "正在查"], ["active", "offset d"], ["found", "合法／實體位址"], ["removed", "trap"]],
    });
    const ln = (s) => CODE_SEG.findIndex((l) => l.includes(s)) + 1;
    const L = {
      stlr: [ln("if (s >= segCount)")],
      limit: [ln("if (d >= segTable[s].limit)")],
      trap: [ln("if (d >= segTable[s].limit)"), ln("/* offset 越界")],
      ok: [ln("return segTable[s].base + d;")],
    };
    let TAB = [], ADDR = [], res = [];

    function frame(caption, line, o = {}) {
      const nodes = [], labels = [], edges = [], pointers = [];
      labels.push({ id: "at", x: 20, y: 20, text: "邏輯位址 <s, d>", cls: "title", anchor: "start" });
      ADDR.forEach((a, k) => {
        const r = res[k];
        nodes.push({ id: "a" + k, label: `<${a[0]}, ${a[1]}>`, shape: "box", x: 60 + k * 106, y: 50, w: 98, h: 30,
          state: k === o.cur ? "active" : r === "T" ? "removed" : r != null ? "found" : "default" });
        if (r != null) labels.push({ id: "ar" + k, x: 60 + k * 106, y: 80, text: r === "T" ? "trap" : `→ ${r}`, cls: r === "T" ? "warn" : "ok" });
      });
      // segment table
      labels.push({ id: "tt", x: 30, y: 116, text: `Segment Table（STLR = ${TAB.length}）`, cls: "title", anchor: "start" });
      labels.push({ id: "h0", x: 40, y: 140, text: "s", cls: "title" }, { id: "h1", x: 110, y: 140, text: "base", cls: "title" }, { id: "h2", x: 200, y: 140, text: "limit", cls: "title" });
      const rs = o.row || {};
      TAB.forEach((t, i) => {
        const y = 166 + i * 34, s = rs[i] || "default";
        labels.push({ id: "si" + i, x: 40, y, text: String(i), cls: rs[i] ? "strong" : "" });
        nodes.push({ id: "sb" + i, label: String(t.base), shape: "box", x: 110, y, w: 80, h: 28, state: s });
        nodes.push({ id: "sl" + i, label: String(t.limit), shape: "box", x: 200, y, w: 80, h: 28, state: o.limState && i === o.s ? o.limState : s });
      });
      if (o.s != null && o.s >= TAB.length) labels.push({ id: "oob", x: 40, y: 166 + TAB.length * 34, text: `s = ${o.s} 不存在`, cls: "warn", anchor: "start" });
      // 檢查區
      if (o.calc) o.calc.forEach((t, k) => labels.push({ id: "c" + k, x: 290, y: 116 + k * 26, text: t.text, cls: t.cls || "strong", anchor: "start" }));
      // 實體記憶體（依 base 排序，不按比例）
      labels.push({ id: "pt", x: 590, y: 116, text: "實體記憶體（不按比例）", cls: "title" });
      const order = TAB.map((t, i) => i).sort((p, q) => TAB[p].base - TAB[q].base);
      order.forEach((i, k) => {
        const t = TAB[i], y = 150 + k * 40;
        const st = o.phys === i ? (o.trap ? "removed" : "found") : "muted";
        nodes.push({ id: "ph" + i, label: `seg ${i}`, shape: "box", x: 560, y, w: 86, h: 32, state: st });
        labels.push({ id: "pr" + i, x: 610, y: y - 6, text: `${t.base}～`, anchor: "start" });
        labels.push({ id: "pq" + i, x: 610, y: y + 12, text: `${t.base + t.limit - 1}`, anchor: "start" });
      });
      if (o.phys != null && !o.trap) edges.push({ from: "sl" + o.phys, to: "ph" + o.phys, directed: true, state: "found" });
      return { nodes, labels, edges, pointers, caption, line };
    }

    function run(tab, addrs) {
      TAB = tab; ADDR = addrs; res = addrs.map(() => null);
      const r = new Recorder();
      r.push(frame(`segment table 有 ${tab.length} 列，每列是一個 segment 的 base（在實體記憶體的起點）和 limit（長度）。邏輯位址寫成 &lt;s, d&gt;：s 選 segment，d 是 segment 內的 offset。`, null));
      addrs.forEach(([s, d], k) => {
        if (s >= tab.length) {
          r.push(frame(`&lt;${s}, ${d}&gt;：先檢查 s = ${s} &lt; STLR = ${tab.length}？不成立，這個行程根本沒有 segment ${s}。`, L.stlr, { cur: k, s, calc: [{ text: `s = ${s} ≥ STLR = ${tab.length}`, cls: "warn" }] }));
          res[k] = "T";
          r.push(frame(`segment 編號超出範圍，硬體發出 <b>trap</b>（addressing error），交給作業系統處理，通常終止行程。`, L.stlr, { cur: k, s, calc: [{ text: "trap：segment 不存在", cls: "warn" }] }));
          return;
        }
        const t = tab[s];
        r.push(frame(`&lt;${s}, ${d}&gt;：s = ${s} &lt; STLR = ${tab.length}，合法。用 s 當索引讀 segment table 第 ${s} 列：base = ${t.base}、limit = ${t.limit}。`, L.stlr, { cur: k, s, row: { [s]: "compare" }, calc: [{ text: `s = ${s} < ${tab.length}，讀第 ${s} 列` }] }));
        const okd = d < t.limit;
        r.push(frame(`檢查 offset：d = ${d} &lt; limit = ${t.limit}？${okd ? `成立，d 落在 0～${t.limit - 1} 之內。` : `不成立：segment ${s} 的合法 offset 只有 0～${t.limit - 1}${d === t.limit ? "，d 剛好等於 limit 也算越界（limit 是長度，最後一個合法 offset 是 limit − 1）" : ""}。`}`, L.limit, { cur: k, s, row: { [s]: "compare" }, limState: okd ? "found" : "removed", calc: [{ text: `d = ${d} ${okd ? "<" : "≥"} limit = ${t.limit}`, cls: okd ? "ok" : "warn" }] }));
        if (!okd) {
          res[k] = "T";
          r.push(frame(`offset 越界，硬體發出 <b>trap</b>，作業系統通常送出 segmentation fault 終止行程。注意<b>檢查是在加 base 之前</b>，越界的位址根本不會送到記憶體。`, L.trap, { cur: k, s, row: { [s]: "removed" }, phys: s, trap: true, calc: [{ text: `d = ${d} ≥ ${t.limit}`, cls: "warn" }, { text: "trap：segmentation fault", cls: "warn" }] }));
          return;
        }
        const pa = t.base + d;
        res[k] = pa;
        r.push(frame(`實體位址 = base + d = ${t.base} + ${d} = <b>${pa}</b>。是「相加」：base 不一定是 2 的次方的倍數，不能像分頁那樣把位元接起來。`, L.ok, { cur: k, s, row: { [s]: "found" }, phys: s, pa, calc: [{ text: `d = ${d} < ${t.limit}`, cls: "ok" }, { text: `${t.base} + ${d} = ${pa}` }] }));
      });
      const ok = res.filter((x) => x !== "T").length;
      r.push(frame(`全部做完：${addrs.length} 個位址中 ${ok} 個轉換成功、${addrs.length - ok} 個 trap。`, null));
      return r.frames;
    }

    const inT = ui.input(player, { placeholder: "segment table：base:limit", value: "1200:500 3000:200 600:300 2000:800 4200:150", width: 230 });
    const inA = ui.input(player, { placeholder: "位址 s,d，空白隔開", value: "0,430 1,250 2,99 3,800 4,120 5,10", width: 190 });
    function fail(el, msg) {
      bad(el); ADDR = []; res = [];
      player.load([frame(`${iconHTML("alert")} ${msg}`, null)], { autoplay: false });
    }
    function go() {
      const tt = inT.value.trim().split(/\s+/).filter(Boolean);
      if (!tt.length || tt.length > 6 || tt.some((x) => !/^\d{1,4}:\d{1,4}$/.test(x)))
        return fail(inT, `segment table 請輸入 1～6 個 base:limit（0～9999），例如 1200:500。目前是「${esc(inT.value)}」。`);
      const tab = tt.map((x) => { const [b, l] = x.split(":").map(Number); return { base: b, limit: l }; });
      if (tab.some((t) => t.limit < 1)) return fail(inT, "limit 是 segment 的長度，至少要 1。");
      for (let i = 0; i < tab.length; i++) for (let j = i + 1; j < tab.length; j++) {
        const a = tab[i], b = tab[j];
        if (a.base < b.base + b.limit && b.base < a.base + a.limit) return fail(inT, `segment ${i} 和 segment ${j} 在實體記憶體重疊了，請調整 base 或 limit。`);
      }
      const at = inA.value.trim().split(/\s+/).filter(Boolean);
      if (!at.length || at.length > 6 || at.some((x) => !/^<?\d,\d{1,4}>?$/.test(x)))
        return fail(inA, `邏輯位址請輸入 1～6 個 s,d（s 是 0～9、d 是 0～9999），用空白隔開，例如 0,430 2,99。`);
      player.load(run(tab, at.map((x) => x.replace(/[<>]/g, "").split(",").map(Number))));
    }
    ui.button(player, "轉換", go);
    ui.button(player, "預設例子", () => { inT.value = "1200:500 3000:200 600:300 2000:800 4200:150"; inA.value = "0,430 1,250 2,99 3,800 4,120 5,10"; go(); }, "ghost");
    ui.button(player, "邊界 d = limit", () => { inT.value = "1200:500 3000:200 600:300"; inA.value = "0,0 0,499 0,500 2,299 2,300"; go(); }, "ghost");
    [inT, inA].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = run([{ base: 1200, limit: 500 }, { base: 3000, limit: 200 }, { base: 600, limit: 300 }, { base: 2000, limit: 800 }, { base: 4200, limit: 150 }], [[0, 430], [1, 250], [2, 99], [3, 800], [4, 120], [5, 10]]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：5 個 segment、6 個邏輯位址，其中 &lt;1, 250&gt;、&lt;3, 800&gt; offset 越界，&lt;5, 10&gt; 的 segment 不存在，三個都會 trap。左邊輸入框是 segment table（base:limit），右邊是邏輯位址（s,d）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h, sub) => ({ id, label, shape: "box", x, y, w, h: h || 30, state: st || "default", sub });

  // 一列記憶體條：segs = [[名稱, 大小, state]]，回傳各塊中心
  function bar(nodes, pfx, segs, x0, y, scale, h) {
    let x = x0;
    return segs.map(([nm, sz, st], i) => {
      const w = Math.max(sz * scale, 26);   // 太小的塊保留最小寬度，字才放得下
      nodes.push(box(pfx + i, nm, x + w / 2, y, w - 2, st, h || 40));
      const c = x + w / 2; x += w; return c;
    });
  }

  // 圖 1：relocation／limit 暫存器（最簡單的 MMU）
  figure("contiguous-allocation-mmu", () => {
    const nodes = [], labels = [], edges = [];
    nodes.push(box("cpu", "CPU", 60, 90, 80, "default", 40));
    nodes.push(box("cmp", "730 < 1200 ?", 250, 90, 130, "compare", 44));
    nodes.push(box("add", "730 + 5000", 450, 90, 130, "active", 44));
    labels.push({ id: "r1", x: 250, y: 52, text: "limit 暫存器 = 1200", cls: "" });
    labels.push({ id: "r2", x: 450, y: 52, text: "relocation 暫存器 = 5000", cls: "" });
    nodes.push(box("mem", "記憶體", 650, 90, 90, "default", 60));
    nodes.push(box("trap", "trap：定址錯誤", 250, 210, 160, "removed", 36));
    edges.push({ from: "cpu", to: "cmp", directed: true }, { from: "cmp", to: "add", directed: true, state: "found" },
      { from: "add", to: "mem", directed: true, state: "found" }, { from: "cmp", to: "trap", directed: true, state: "removed" });
    labels.push({ id: "l1", x: 132, y: 116, text: "邏輯 730", cls: "strong" });
    labels.push({ id: "l2", x: 350, y: 116, text: "是", cls: "ok" });
    labels.push({ id: "l3", x: 556, y: 116, text: "實體 5730", cls: "strong" });
    labels.push({ id: "l4", x: 268, y: 160, text: "否", cls: "warn", anchor: "start" });
    labels.push({ id: "l5", x: 360, y: 24, text: "MMU（硬體，每次存取都做）", cls: "title" });
    labels.push({ id: "l6", x: 520, y: 210, text: "行程看到 0～1199，實際在 5000～6199", cls: "", anchor: "middle" });
    return { width: 720, height: 250, nodes, labels, edges };
  });

  // 圖 2：固定分割的內部碎片 vs 可變分割的外部碎片
  figure("contiguous-allocation-partitions", () => {
    const nodes = [], labels = [];
    const S = 1.4;
    labels.push({ id: "ta", x: 20, y: 28, text: "(a) 固定分割：每塊 100 KB", cls: "strong", anchor: "start" });
    bar(nodes, "a", [["OS", 60, "muted"], ["P1 70", 70, "default"], ["30", 30, "active"], ["P2 95", 95, "default"], ["5", 5, "active"], ["P3 40", 40, "default"], ["60", 60, "active"], ["空 100", 100, "ghost"]], 20, 70, S);
    labels.push({ id: "na", x: 20, y: 112, text: "橘色：分到的分割比需要的大，多出來的 30 + 5 + 60 = 95 KB 在分割內部、別人用不到 → 內部碎片", cls: "", anchor: "start" });
    labels.push({ id: "tb", x: 20, y: 160, text: "(b) 可變分割：要多少給多少", cls: "strong", anchor: "start" });
    bar(nodes, "b", [["OS", 60, "muted"], ["P1 70", 70, "default"], ["空 40", 40, "ghost"], ["P2 95", 95, "default"], ["空 45", 45, "ghost"], ["P3 40", 40, "default"], ["空 50", 50, "ghost"], ["P4 60", 60, "default"]], 20, 202, S);
    nodes.push(box("req", "P5 要 100", 630, 160, 110, "removed", 32));
    labels.push({ id: "nb", x: 20, y: 244, text: "空洞 40 + 45 + 50 = 135 KB ≥ 100，但沒有一個洞 ≥ 100 → 外部碎片", cls: "warn", anchor: "start" });
    return { width: 720, height: 264, nodes, labels, edges: [] };
  });

  // 圖 3：同一個請求，三種策略選不同的洞
  figure("contiguous-allocation-fit-compare", () => {
    const nodes = [], labels = [];
    const H = [120, 250, 180, 400], S = 0.5;
    const rows = [["First Fit", 1, "第一個夠大的：250，剩 80"], ["Best Fit", 2, "最小的夠大空洞：180，剩 10"], ["Worst Fit", 3, "最大的空洞：400，剩 230"]];
    labels.push({ id: "t", x: 20, y: 22, text: "空洞 120、250、180、400 KB（灰色是占用區），請求 170 KB", cls: "title", anchor: "start" });
    rows.forEach(([nm, pick, msg], r) => {
      const y = 70 + r * 78;
      labels.push({ id: "n" + r, x: 20, y, text: nm, cls: "strong", anchor: "start" });
      const segs = [];
      H.forEach((h, i) => {
        if (i === pick) { segs.push(["170", 170, "found"]); segs.push([String(h - 170), h - 170, "ghost"]); }
        else segs.push([String(h), h, "ghost"]);
        if (i < H.length - 1) segs.push(["", 40, "muted"]);
      });
      bar(nodes, "r" + r + "_", segs, 120, y, S, 36);
      labels.push({ id: "m" + r, x: 120, y: y + 32, text: msg, cls: "ok", anchor: "start" });
    });
    return { width: 720, height: 290, nodes, labels, edges: [] };
  });

  // 圖 4：compaction 前後
  figure("contiguous-allocation-compaction", () => {
    const nodes = [], labels = [], edges = [];
    const S = 1.25;
    labels.push({ id: "t1", x: 20, y: 26, text: "搬之前：空洞 60 + 90 + 50 = 200 KB，150 KB 的請求放不進去", cls: "strong", anchor: "start" });
    bar(nodes, "a", [["OS", 80, "muted"], ["P1 100", 100, "default"], ["空 60", 60, "ghost"], ["P2 90", 90, "compare"], ["空 90", 90, "ghost"], ["P3 80", 80, "compare"], ["空 50", 50, "ghost"]], 20, 66, S);
    labels.push({ id: "t2", x: 20, y: 214, text: "搬之後：P2、P3 往低位址搬，三個洞合成一個 200 KB", cls: "strong", anchor: "start" });
    bar(nodes, "b", [["OS", 80, "muted"], ["P1 100", 100, "default"], ["P2 90", 90, "compare"], ["P3 80", 80, "compare"], ["空 200", 200, "found"]], 20, 166, S);
    edges.push({ from: "a3", to: "b2", directed: true, state: "compare", dashed: true }, { from: "a5", to: "b3", directed: true, state: "compare", dashed: true });
    labels.push({ id: "c", x: 20, y: 240, text: "代價：要複製 90 + 80 = 170 KB，而且 P2、P3 的位址全變了 → 只有執行期繫結（relocation 暫存器）才做得到", cls: "", anchor: "start" });
    return { width: 720, height: 260, nodes, labels, edges };
  });

  // 圖 5：buddy system 對半切
  figure("contiguous-allocation-buddy", () => {
    const nodes = [], labels = [], edges = [];
    const lv = [[["256", 360, "default"]], [["128", 200, "default"], ["128", 520, "ghost"]], [["64", 120, "default"], ["64", 280, "ghost"]], [["32", 70, "found"], ["32", 170, "ghost"]]];
    const ids = [];
    lv.forEach((row, d) => {
      ids.push(row.map(([nm, x, st], i) => { const id = `b${d}_${i}`; nodes.push(box(id, nm + " KB", x, 50 + d * 70, 86, st, 34)); return id; }));
    });
    for (let d = 1; d < ids.length; d++) ids[d].forEach((id) => edges.push({ from: ids[d - 1][0], to: id }));
    labels.push({ id: "a", x: 70, y: 290, text: "給 21 KB 的請求", cls: "ok" });
    labels.push({ id: "b", x: 450, y: 190, text: "虛線框：切出來暫時沒用的 buddy，", anchor: "start" });
    labels.push({ id: "b2", x: 450, y: 212, text: "掛在各自大小的空閒串列", anchor: "start" });
    labels.push({ id: "c", x: 450, y: 262, text: "21 → 32 KB：內部碎片 11 KB", cls: "warn", anchor: "start" });
    return { width: 720, height: 310, nodes, labels, edges };
  });

  // 圖 6：分段：使用者看到的 segment 與實體位置
  figure("contiguous-allocation-seg-view", () => {
    const nodes = [], labels = [], edges = [];
    labels.push({ id: "t1", x: 90, y: 24, text: "邏輯（使用者的看法）", cls: "title" });
    const segs = [["0：main", "compare"], ["1：stack", "visited"], ["2：sqrt", "active"], ["3：data", "new"]];
    segs.forEach(([nm, st], i) => nodes.push(box("l" + i, nm, 90, 66 + i * 62, 120, st, 40)));
    labels.push({ id: "t2", x: 330, y: 24, text: "segment table", cls: "title" });
    labels.push({ id: "h1", x: 300, y: 48, text: "base", cls: "title" }, { id: "h2", x: 380, y: 48, text: "limit", cls: "title" });
    const tab = [[1200, 500], [3000, 200], [600, 300], [2000, 800]];
    tab.forEach(([b, l], i) => {
      nodes.push(box("b" + i, String(b), 300, 76 + i * 40, 76, segs[i][1], 30), box("m" + i, String(l), 380, 76 + i * 40, 76, segs[i][1], 30));
      edges.push({ from: "l" + i, to: "b" + i, directed: true, state: segs[i][1] });
    });
    labels.push({ id: "t3", x: 610, y: 24, text: "實體記憶體", cls: "title" });
    const phys = [["600～899", 2], ["1200～1699", 0], ["2000～2799", 3], ["3000～3199", 1]];
    phys.forEach(([rg, i], k) => {
      const y = 70 + k * 64;
      nodes.push(box("p" + i, segs[i][0].split("：")[1], 600, y, 100, segs[i][1], 40));
      labels.push({ id: "r" + k, x: 656, y, text: rg, anchor: "start" });
      edges.push({ from: "m" + i, to: "p" + i, directed: true, state: segs[i][1] });
    });
    labels.push({ id: "c", x: 360, y: 318, text: "每個 segment 各自連續、大小不同；segment 之間不必相鄰，順序也可以不同", cls: "strong" });
    return { width: 760, height: 336, nodes, labels, edges };
  });
})();
