/* =====================================================================
   Virtual Memory and TLB（虛擬記憶體與 TLB）主題的視覺化
   - vm-fields : 輸入位址長度、頁大小、TLB 與快取組態，把一個虛擬位址一路切到快取欄位，判斷能不能 VIPT
   - vm-trace  : 輸入一串虛擬位址，模擬 TLB（2 格全關聯）＋頁表＋直接映射快取的命中情況
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/computer-organization/virtual-memory.c 原封不動取出
  const CODE_F = [
    "int vmFields(Config c, long va, long ppn) {",
    "  int offset = log2i(c.pageBytes);                  /* page offset 位元數 */",
    "  long vpn = va >> offset;                          /* 虛擬頁號：offset 以上的位元 */",
    "  long pageOff = va & (c.pageBytes - 1);            /* 頁內位移，轉換前後不變 */",
    "  int tlbIndexBits = log2i(c.tlbEntries / c.tlbWays);",
    "  long tlbIndex = vpn & ((1L << tlbIndexBits) - 1); /* VPN 的低位元選 TLB set */",
    "  long tlbTag = vpn >> tlbIndexBits;                /* VPN 其餘位元當 TLB tag */",
    "  long pa = (ppn << offset) | pageOff;              /* TLB 給出 PPN，接上原本的 offset */",
    "  int blockOff = log2i(c.blockBytes);",
    "  int indexBits = log2i(c.cacheBytes / c.blockBytes / c.cacheWays);",
    "  long cIndex = (pa >> blockOff) & ((1L << indexBits) - 1);",
    "  long cTag = pa >> (blockOff + indexBits);",
    "  int over = indexBits + blockOff - offset;         /* cache index 超出 page offset 幾位 */",
    "  printf(\"VA 0x%lX：VPN 0x%lX（%d 位）| offset 0x%lX（%d 位）\\n\", va, vpn, c.vaBits - offset, pageOff, offset);",
    "  printf(\"  TLB：tag 0x%lX（%d 位）| index %ld（%d 位）\\n\", tlbTag, c.vaBits - offset - tlbIndexBits, tlbIndex, tlbIndexBits);",
    "  printf(\"  PA 0x%lX：cache tag 0x%lX（%d 位）| index %ld（%d 位）| offset %d 位\\n\",",
    "         pa, cTag, c.paBits - indexBits - blockOff, cIndex, indexBits, blockOff);",
    "  if (over <= 0) printf(\"  index + offset = %d ≤ %d：可以 VIPT\\n\", indexBits + blockOff, offset);",
    "  else printf(\"  index + offset = %d > %d：有 %d 位 index 來自 VPN，會有 synonym\\n\", indexBits + blockOff, offset, over);",
    "  return over;",
    "}"
  ];
  const CODE_A = [
    "int access(int va) {",
    "  int vpn = va / PAGE, off = va % PAGE;",
    "  int r = 0;",
    "  now++;",
    "  int ppn = tlbLookup(vpn);                 /* 1. 先查 TLB */",
    "  if (ppn >= 0) r |= TLB_HIT;",
    "  else {",
    "    if (!pt[vpn].valid) {                   /* 2. 頁不在記憶體：page fault */",
    "      r |= PAGE_FAULT;",
    "      pageFault(vpn);                       /* 交給 OS：載入這一頁、更新頁表 */",
    "    }",
    "    ppn = pt[vpn].ppn;                      /* 3. 讀頁表拿 PPN */",
    "    tlbInsert(vpn, ppn);                    /* 填回 TLB，滿了換掉 LRU */",
    "  }",
    "  frameUsed[ppn] = now;",
    "  int pa = ppn * PAGE + off;                /* 4. 實體位址 = PPN 接上 offset */",
    "  int block = pa / BLOCK, idx = block % LINES, tag = block / LINES;",
    "  if (cache[idx].valid && cache[idx].tag == tag) r |= CACHE_HIT;",
    "  else { cache[idx].valid = 1; cache[idx].tag = tag; }   /* 5. 用實體位址查快取 */",
    "  return r;",
    "}"
  ];
  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lnF = lnIn(CODE_F), lnA = lnIn(CODE_A);

  const P2 = (k) => Math.pow(2, k);
  const bitsOf = (v, lo, len) => Math.floor(v / P2(lo)) % P2(len);   // 取出 v 的第 lo 位起 len 個位元
  const hex = (v) => "0x" + v.toString(16).toUpperCase();
  const log2 = (x) => Math.round(Math.log2(x));
  const isPow2 = (x) => Number.isInteger(x) && x >= 1 && Number.isInteger(Math.log2(x));
  const sizeText = (b) => (b >= P2(30) && b % P2(30) === 0 ? b / P2(30) + " GiB" : b >= P2(20) && b % P2(20) === 0 ? b / P2(20) + " MiB" : b >= 1024 && b % 1024 === 0 ? b / 1024 + " KiB" : b + " B");
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
  const field = (player, lab, val, w) => {
    const s = document.createElement("span");
    s.textContent = lab;
    player.toolbar.appendChild(s);
    return ui.input(player, { value: val, width: w, placeholder: lab });
  };
  // "4K"、"32KiB"、"4096" → byte 數；不是 2 的次方回傳 null
  function parseSize(s) {
    const m = String(s).trim().match(/^(\d+)\s*([KMG]?)(?:i?B)?$/i);
    if (!m) return null;
    const v = Number(m[1]) * { "": 1, K: 1024, M: P2(20), G: P2(30) }[m[2].toUpperCase()];
    return v >= 1 && Number.isInteger(Math.log2(v)) ? v : null;
  }
  function parseHex(s) {
    const t = String(s).trim().replace(/^0x/i, "");
    return /^[0-9a-f]{1,12}$/i.test(t) ? parseInt(t, 16) : null;
  }

  /* =================================================================
     動畫 1：一個虛擬位址切到底
     ================================================================= */
  const LF = {
    off: [lnF("int offset = log2i"), lnF("long vpn = va >> offset"), lnF("long pageOff = va &")],
    tlb: [lnF("int tlbIndexBits"), lnF("long tlbIndex ="), lnF("long tlbTag =")],
    pa: [lnF("long pa = (ppn << offset)")],
    cache: [lnF("int blockOff = log2i"), lnF("int indexBits ="), lnF("long cIndex ="), lnF("long cTag =")],
    over: [lnF("int over =")],
    ok: [lnF("if (over <= 0)")],
    bad: [lnF("else printf(\"  index + offset")],
  };

  register("vm-fields", function (root) {
    const W = 720, H = 480, RIGHT = 700;
    const player = new Player(root, {
      title: "Address Fields 位址一路切到底",
      width: W, height: H, code: CODE_F, wide: true,
      legend: [["active", "VPN／PPN／tag"], ["compare", "index"], ["found", "offset（轉換前後不變）"], ["new", "TLB 給出的 PPN"], ["removed", "超出 page offset 的 index 位元"]],
    });

    let C = null;   // 目前的組態與計算結果
    const ROW = { va: 82, tsp: 152, tlb: 222, pa: 292, csp: 362 };

    // 一段位元：從第 hi 位到第 lo 位（含），右對齊在 RIGHT
    function seg(id, y, lo, len, name, val, state) {
      const ppb = C.ppb, w = len * ppb, x = RIGHT - (lo + len) * ppb + w / 2;
      const tries = [val == null ? name : `${name} ${val}`, name, String(len)];
      const label = tries.find((t) => t.length * 9 + 10 <= w) || "";
      return { id, label, shape: "box", x, y, w: Math.max(w - 3, 2), h: 34, state, sub: w >= 44 ? `${len} 位` : "" };
    }

    function frame(caption, line, stage, opt = {}) {
      const nodes = [], labels = [], edges = [];
      labels.push({ id: "cfg", x: 14, y: 22, text: C.cfgText, cls: "title", anchor: "start" });
      const rowT = (id, y, t) => labels.push({ id, x: 14, y, text: t, anchor: "start", cls: "strong" });
      // 第 1 列：虛擬位址
      rowT("tva", ROW.va, "VA");
      if (stage === 0) nodes.push(seg("va-all", ROW.va, 0, C.vaBits, "VA", hex(C.va), "default"));
      else {
        nodes.push(seg("va-vpn", ROW.va, C.off, C.vpnBits, "VPN", hex(C.vpn), "active"));
        nodes.push(seg("va-off", ROW.va, 0, C.off, "offset", hex(C.pageOff), "found"));
      }
      // 第 2 列：VPN 切成 TLB tag / index
      if (stage >= 2) {
        rowT("ttsp", ROW.tsp, "TLB 用");
        nodes.push(seg("t-tag", ROW.tsp, C.off + C.tIdx, C.vpnBits - C.tIdx, "TLB tag", hex(C.tTag), "active"));
        if (C.tIdx > 0) nodes.push(seg("t-idx", ROW.tsp, C.off, C.tIdx, "index", String(C.tIndex), "compare"));
      }
      // 第 3 列：TLB
      if (stage >= 3) {
        rowT("ttlb", ROW.tlb, "TLB");
        const vpnL = RIGHT - C.vaBits * C.ppb, vpnR = RIGHT - C.off * C.ppb;
        // TLB 方塊放在 VPN 上方，盡量不要跨過 page offset 的邊界
        const fit = vpnR - 100 >= 320, bw = fit ? Math.min(400, vpnR - 104) : 400;
        const cx = fit ? vpnR - 4 - bw / 2 : Math.min(Math.max((vpnL + vpnR) / 2, 100 + bw / 2), RIGHT - bw / 2);
        nodes.push({ id: "tlb", label: `${C.tIdx ? "set " + C.tIndex : "全部格子"}：tag ${hex(C.tTag)} → PPN ${hex(C.ppn)}`, shape: "box", x: cx, y: ROW.tlb, w: bw, h: 34, state: stage >= 4 ? "found" : "compare" });
        edges.push({ from: "t-tag", to: "tlb", directed: true, state: "compare" });
      }
      // 第 4 列：實體位址
      if (stage >= 4) {
        rowT("tpa", ROW.pa, "PA");
        nodes.push(seg("pa-ppn", ROW.pa, C.off, C.ppnBits, "PPN", hex(C.ppn), "new"));
        nodes.push(seg("pa-off", ROW.pa, 0, C.off, "offset", hex(C.pageOff), "found"));
        edges.push({ from: "tlb", to: "pa-ppn", directed: true, state: "active" });
      }
      // 第 5 列：實體位址切成快取欄位
      if (stage >= 5) {
        rowT("tcsp", ROW.csp, "快取用");
        nodes.push(seg("c-tag", ROW.csp, C.bOff + C.cIdx, C.paBits - C.bOff - C.cIdx, "tag", hex(C.cTag), "active"));
        if (stage >= 6 && C.over > 0) {
          nodes.push(seg("c-idx", ROW.csp, C.bOff, C.cIdx - C.over, "index", null, "compare"));
          nodes.push(seg("c-ov", ROW.csp, C.off, C.over, "VPN", null, "removed"));
        } else if (C.cIdx > 0) nodes.push(seg("c-idx", ROW.csp, C.bOff, C.cIdx, "index", String(C.cIndex), "compare"));
        nodes.push(seg("c-off", ROW.csp, 0, C.bOff, "offset", null, "found"));
      }
      // VIPT 判斷：page offset 的邊界
      if (stage >= 6) {
        const bx = RIGHT - C.off * C.ppb;
        nodes.push({ id: "b1", label: "", shape: "box", x: bx, y: 52, w: 2, h: 2, state: "muted" });
        nodes.push({ id: "b2", label: "", shape: "box", x: bx, y: 400, w: 2, h: 2, state: "muted" });
        edges.push({ from: "b1", to: "b2", dashed: true, state: C.over > 0 ? "removed" : "found" });
        labels.push({ id: "bl", x: Math.min(Math.max(bx, 160), RIGHT - 150), y: 418, text: `page offset 邊界（右邊 ${C.off} 位轉換前後相同）`, anchor: "middle" });
        labels.push({ id: "vd", x: W / 2, y: 452, anchor: "middle", cls: C.over > 0 ? "warn" : "ok",
          text: C.over > 0 ? `index + offset = ${C.cIdx + C.bOff} > ${C.off}：${C.over} 位 index 來自 VPN，不能直接 VIPT` : `index + offset = ${C.cIdx + C.bOff} ≤ ${C.off}：可以 VIPT` });
      }
      return { nodes, edges, labels, caption, line };
    }

    function run(c) {
      C = c;
      const r = new Recorder();
      const tlbName = c.tlbWays === c.tlbE ? "全關聯" : c.tlbWays + "-way";
      r.push(frame(`虛擬位址 <b>${hex(c.va)}</b> 共 ${c.vaBits} 位。MMU 要先把它轉成實體位址，快取再用實體位址找資料。先看頁大小決定 offset 有幾位。`, null, 0));
      r.push(frame(`頁大小 ${sizeText(c.page)} = 2<sup>${c.off}</sup> B，所以最低 <b>${c.off} 位</b>是 page offset（${hex(c.pageOff)}），剩下 ${c.vaBits} − ${c.off} = <b>${c.vpnBits} 位</b>是 VPN（${hex(c.vpn)}），虛擬空間共有 2<sup>${c.vpnBits}</sup> 頁。`, LF.off, 1));
      r.push(frame(c.tIdx > 0
        ? `TLB 有 ${c.tlbE} 格、${tlbName}，共 ${c.tlbE} / ${c.tlbWays} = ${c.tlbE / c.tlbWays} 個 set，用 VPN 最低 <b>${c.tIdx} 位</b>當 TLB index（= ${c.tIndex}），VPN 其餘 ${c.vpnBits - c.tIdx} 位當 TLB tag（${hex(c.tTag)}）。TLB 只看 VPN，page offset 根本不進 TLB。`
        : `TLB 有 ${c.tlbE} 格、<b>全關聯</b>：只有 1 個 set，沒有 index，整個 VPN（${c.vpnBits} 位）都是 TLB tag，所有格子同時比對。`, LF.tlb, 2));
      r.push(frame(`到 TLB ${c.tIdx ? `的 set ${c.tIndex}` : ""} 比對 tag ${hex(c.tTag)}。這裡假設 <b>TLB 命中</b>，拿到 PPN = ${hex(c.ppn)}（${c.ppnBits} 位）。若 TLB miss，就要讀頁表（硬體 page walker 或 OS 處理），流程見下面的第二個動畫。`, LF.tlb.slice(1), 3));
      r.push(frame(`實體位址 = PPN 接上原本的 offset：${hex(c.ppn)} × 2<sup>${c.off}</sup> + ${hex(c.pageOff)} = <b>${hex(c.pa)}</b>（${c.paBits} 位）。offset 那 ${c.off} 位完全沒變，只有頁號被換掉。`, LF.pa, 4));
      r.push(frame(`快取 ${sizeText(c.cache)}、區塊 ${c.block} B、${c.cWays === c.lines ? "全關聯" : c.cWays === 1 ? "直接映射" : c.cWays + "-way"}：block offset = log<sub>2</sub>${c.block} = <b>${c.bOff} 位</b>；set 數 = ${sizeText(c.cache)} / ${c.block} / ${c.cWays} = ${c.sets}，index <b>${c.cIdx} 位</b>（= ${c.cIndex}）；tag = ${c.paBits} − ${c.cIdx} − ${c.bOff} = <b>${c.paBits - c.cIdx - c.bOff} 位</b>（${hex(c.cTag)}）。`, LF.cache, 5));
      if (c.over > 0) {
        const vaIdx = bitsOf(c.va, c.bOff, c.cIdx);
        r.push(frame(`VIPT 想在查 TLB 的<b>同時</b>就用 VA 選 set，但 index + offset = ${c.cIdx} + ${c.bOff} = ${c.cIdx + c.bOff} 位，超過 page offset ${c.off} 位：最高的 <b>${c.over} 位 index 落在 VPN 裡</b>，轉換前後可能不同。這個例子用 VA 算出 index ${vaIdx}，用 PA 算出 ${c.cIndex}${vaIdx === c.cIndex ? "（這次剛好一樣，換一個 PPN 就可能不同）" : "，兩者不同"}。同一個實體區塊可能出現在 2<sup>${c.over}</sup> = ${P2(c.over)} 個不同的 set（synonym）。`, LF.over.concat(LF.bad), 6));
        r.push(frame(`要變成可以 VIPT，任選一種：關聯度提高到 ${c.cWays} × ${P2(c.over)} = <b>${c.cWays * P2(c.over)} 路</b>（容量不變、每路 ≤ 頁大小）；或快取縮小到 ${sizeText(c.cache / P2(c.over))}；或頁放大到 ${sizeText(c.page * P2(c.over))}。不改的話要靠 OS 的 page coloring 或硬體偵測 alias。`, LF.bad, 6));
      } else {
        r.push(frame(`index + offset = ${c.cIdx} + ${c.bOff} = ${c.cIdx + c.bOff} 位 ≤ page offset ${c.off} 位：選 set 用到的位元<b>全部在 page offset 裡</b>，VA 和 PA 的這幾位一模一樣。所以可以 VIPT：一邊查 TLB、一邊用 VA 讀出 set，TLB 給出 PPN 後再比對實體 tag。每一路大小 = ${sizeText(c.cache / c.cWays)} ≤ 頁大小 ${sizeText(c.page)}。`, LF.over.concat(LF.ok), 6));
      }
      return r.frames;
    }

    // ---------- 輸入 ----------
    const inp = {
      va: field(player, "VA 位", "32", 40), pa: field(player, "PA 位", "30", 40), page: field(player, "頁", "4K", 46),
      tlbE: field(player, "TLB 格", "64", 44), tlbW: field(player, "TLB 路", "4", 40),
      cache: field(player, "快取", "32K", 50), block: field(player, "區塊", "64", 40), cWays: field(player, "快取路", "4", 40),
      vaddr: field(player, "VA", "12345678", 90), ppn: field(player, "PPN", "2ABCC", 70),
    };
    const bad = (el, msg) => {
      flash(el);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    };
    function build() {
      const vaBits = Number(inp.va.value.trim()), paBits = Number(inp.pa.value.trim());
      if (!/^\d+$/.test(inp.va.value.trim()) || vaBits < 8 || vaBits > 48) return bad(inp.va, "虛擬位址位元數請輸入 8～48 的整數。");
      if (!/^\d+$/.test(inp.pa.value.trim()) || paBits < 8 || paBits > 48) return bad(inp.pa, "實體位址位元數請輸入 8～48 的整數。");
      const page = parseSize(inp.page.value);
      if (!page) return bad(inp.page, "頁大小要是 2 的次方，例如 4K、8KiB、4096。");
      const off = log2(page);
      if (off >= vaBits || off >= paBits) return bad(inp.page, `頁大小 2^${off} 太大：page offset 要比 VA（${vaBits} 位）和 PA（${paBits} 位）都短，才留得下頁號。`);
      const tlbE = Number(inp.tlbE.value.trim()), tlbW = Number(inp.tlbW.value.trim());
      if (!/^\d+$/.test(inp.tlbE.value.trim()) || !isPow2(tlbE) || tlbE > 4096) return bad(inp.tlbE, "TLB 格數請輸入 1～4096 之間 2 的次方。");
      if (!/^\d+$/.test(inp.tlbW.value.trim()) || !isPow2(tlbW) || tlbW > tlbE) return bad(inp.tlbW, "TLB 路數要是 2 的次方，而且不超過 TLB 格數（等於格數就是全關聯）。");
      const tIdx = log2(tlbE / tlbW);
      if (tIdx > vaBits - off) return bad(inp.tlbE, `TLB 有 ${tlbE / tlbW} 個 set，需要 ${tIdx} 位 index，但 VPN 只有 ${vaBits - off} 位。`);
      const cache = parseSize(inp.cache.value), block = parseSize(inp.block.value);
      if (!cache) return bad(inp.cache, "快取容量要是 2 的次方，例如 32K、16KiB。");
      if (!block) return bad(inp.block, "區塊大小要是 2 的次方（byte），例如 32、64。");
      if (block > cache) return bad(inp.block, "區塊不能比整個快取還大。");
      if (block > page) return bad(inp.block, "區塊不能比一頁還大（一個區塊必須落在同一頁裡）。");
      const lines = cache / block, cWays = Number(inp.cWays.value.trim());
      if (!/^\d+$/.test(inp.cWays.value.trim()) || !isPow2(cWays) || cWays > lines) return bad(inp.cWays, `快取路數要是 2 的次方，最多 ${lines}（= 區塊數，全關聯）。`);
      if (log2(cache / cWays) > paBits) return bad(inp.cache, `每一路 ${sizeText(cache / cWays)} 比整個實體位址空間（2^${paBits} B）還大。`);
      const va = parseHex(inp.vaddr.value);
      if (va === null || va >= P2(vaBits)) return bad(inp.vaddr, `虛擬位址請輸入 16 進位，而且小於 2^${vaBits}（最多 ${Math.ceil(vaBits / 4)} 位 16 進位數）。`);
      const ppnBits = paBits - off, ppn = parseHex(inp.ppn.value);
      if (ppn === null || ppn >= P2(ppnBits)) return bad(inp.ppn, `PPN 有 ${ppnBits} 位，請輸入小於 2^${ppnBits} 的 16 進位數。`);
      const vpnBits = vaBits - off, bOff = log2(block), sets = cache / block / cWays, cIdx = log2(sets);
      const vpn = Math.floor(va / page), pageOff = va % page, pa = ppn * page + pageOff;
      const c = {
        vaBits, paBits, page, off, tlbE, tlbWays: tlbW, tIdx, cache, block, cWays, lines, sets, cIdx, bOff, va, ppn, ppnBits, vpnBits,
        vpn, pageOff, pa, tIndex: vpn % P2(tIdx), tTag: Math.floor(vpn / P2(tIdx)),
        cIndex: bitsOf(pa, bOff, cIdx), cTag: Math.floor(pa / P2(bOff + cIdx)), over: cIdx + bOff - off,
        ppb: Math.min(18, 590 / Math.max(vaBits, paBits)),
      };
      c.cfgText = `VA ${vaBits} 位、PA ${paBits} 位、頁 ${sizeText(page)}；TLB ${tlbE} 格 ${tlbW === tlbE ? "全關聯" : tlbW + "-way"}；快取 ${sizeText(cache)}、${cWays === lines ? "全關聯" : cWays === 1 ? "直接映射" : cWays + "-way"}、區塊 ${block} B`;
      return run(c);
    }
    const go = () => { const f = build(); if (f) player.load(f); };
    const set = (o) => { Object.keys(o).forEach((k) => (inp[k].value = o[k])); go(); };
    ui.button(player, "切欄位", go);
    ui.button(player, "剛好 VIPT（8-way）", () => set({ va: "32", pa: "30", page: "4K", tlbE: "64", tlbW: "4", cache: "32K", block: "64", cWays: "8", vaddr: "12345678", ppn: "2ABCC" }), "ghost");
    ui.button(player, "直接映射超出 2 位", () => set({ va: "32", pa: "32", page: "4K", tlbE: "32", tlbW: "32", cache: "16K", block: "32", cWays: "1", vaddr: "00403A7C", ppn: "001F2" }), "ghost");
    ui.button(player, "36/30 位、8K 頁", () => set({ va: "36", pa: "30", page: "8K", tlbE: "128", tlbW: "2", cache: "64K", block: "64", cWays: "8", vaddr: "9ABCDE012", ppn: "1234" }), "ghost");
    Object.values(inp).forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    // 示範：32 位 VA、30 位 PA、4 KiB 頁、64 格 4-way TLB、32 KiB 4-way 快取、64 B 區塊 → 超出 1 位
    const demo = build();
    demo[0].caption = iconHTML("play") + " 按播放看示範：32 位虛擬位址 0x12345678，一路切成 VPN／offset、TLB tag／index，換成實體位址後再切成快取的 tag／index／offset，最後判斷能不能 VIPT（這組 32 KiB 4-way 快取超出 1 位）。可以改上面任何一格，或按快捷例子。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     動畫 2：TLB + 頁表 + 快取
     ================================================================= */
  const LA = {
    split: [lnA("int vpn = va / PAGE")],
    tlb: [lnA("int ppn = tlbLookup(vpn)"), lnA("if (ppn >= 0) r |= TLB_HIT;")],
    ptHit: [lnA("ppn = pt[vpn].ppn;")],
    fault: [lnA("if (!pt[vpn].valid)"), lnA("r |= PAGE_FAULT;"), lnA("pageFault(vpn);")],
    ins: [lnA("ppn = pt[vpn].ppn;"), lnA("tlbInsert(vpn, ppn);")],
    cache: [lnA("int pa = ppn * PAGE + off;"), lnA("int block = pa / BLOCK"), lnA("if (cache[idx].valid && cache[idx].tag == tag)")],
  };
  const PAGE = 512, VPAGES = 8, FRAMES = 4, TLBN = 2, BLOCK = 32, LINES = 8;

  register("vm-trace", function (root) {
    const W = 720, H = 430;
    const player = new Player(root, {
      title: "TLB + Page Table + Cache 一次存取的全程",
      width: W, height: H, code: CODE_A, wide: true,
      legend: [["compare", "正在查"], ["found", "命中"], ["removed", "失誤／被換掉"], ["new", "剛填入"], ["muted", "在磁碟"], ["ghost", "空格"]],
    });

    let pt, tlb, cache, owner, used, now, trace, res;
    function reset(t) {
      const init = [1, -1, 3, -1, 0, -1, -1, -1];
      now = 0; trace = t; res = t.map(() => null);
      owner = [-1, -1, -1, -1]; used = [0, 0, 0, 0];
      pt = init.map((f, v) => { if (f >= 0) owner[f] = v; return { valid: f >= 0, ppn: Math.max(f, 0) }; });
      tlb = [{ valid: 1, vpn: 2, ppn: 3, last: 0 }, { valid: 1, vpn: 4, ppn: 0, last: 0 }];
      cache = Array.from({ length: LINES }, () => ({ valid: 0, tag: 0 }));
    }

    const ptY = (v) => 104 + v * 28, cY = (i) => 104 + i * 28, fY = (f) => 112 + f * 44, tY = (i) => 112 + i * 44;
    function frame(caption, line, opt = {}) {
      const st = opt.st || {}, nodes = [], labels = [], edges = [];
      labels.push({ id: "cfg", x: 14, y: 20, text: "VA 12 位、頁 512 B、TLB 2 格全關聯（LRU）、4 個 frame、快取 8 格 × 32 B 直接映射", cls: "title", anchor: "start" });
      if (opt.calc) labels.push({ id: "calc", x: 14, y: 48, text: opt.calc, cls: "strong", anchor: "start" });
      labels.push({ id: "h1", x: 90, y: 80, text: "TLB", cls: "title" }, { id: "h2", x: 285, y: 80, text: "頁表（VPN → frame）", cls: "title" },
        { id: "h3", x: 465, y: 80, text: "實體記憶體", cls: "title" }, { id: "h4", x: 640, y: 80, text: "快取（index：tag）", cls: "title" });
      tlb.forEach((e, i) => nodes.push({ id: "tlb" + i, label: e.valid ? `VPN ${e.vpn} → F${e.ppn}` : "", shape: "box", x: 90, y: tY(i), w: 140, h: 32, state: st["tlb" + i] || (e.valid ? "default" : "ghost") }));
      pt.forEach((e, v) => {
        labels.push({ id: "ptl" + v, x: 262, y: ptY(v), text: "VPN " + v, anchor: "end" });
        nodes.push({ id: "pt" + v, label: e.valid ? "F" + e.ppn : "磁碟", shape: "box", x: 310, y: ptY(v), w: 74, h: 24, state: st["pt" + v] || (e.valid ? "default" : "muted") });
      });
      owner.forEach((v, f) => nodes.push({ id: "fr" + f, label: v >= 0 ? `F${f}：VPN ${v}` : `F${f}：空`, shape: "box", x: 465, y: fY(f), w: 124, h: 32, state: st["fr" + f] || (v >= 0 ? "default" : "ghost") }));
      cache.forEach((e, i) => {
        labels.push({ id: "cl" + i, x: 605, y: cY(i), text: String(i), anchor: "end" });
        nodes.push({ id: "c" + i, label: e.valid ? "tag " + e.tag : "", shape: "box", x: 656, y: cY(i), w: 84, h: 24, state: st["c" + i] || (e.valid ? "default" : "ghost") });
      });
      // 存取序列與結果
      const TY = 340, DX = Math.min(82, 640 / Math.max(trace.length, 1));
      trace.forEach((a, k) => {
        const x = 60 + k * DX, r = res[k];
        nodes.push({ id: "t" + k, label: a.toString(16).toUpperCase().padStart(3, "0"), shape: "box", x, y: TY, w: DX - 8, h: 26, state: k === opt.cur ? "active" : r ? "visited" : "muted" });
        if (r) {
          labels.push({ id: "r1" + k, x, y: TY + 28, text: r.tlb ? "TLB 命中" : "TLB 失誤", cls: r.tlb ? "ok" : "warn" });
          labels.push({ id: "r2" + k, x, y: TY + 46, text: r.tlb ? "不查頁表" : r.fault ? "page fault" : "頁表命中", cls: r.fault ? "warn" : r.tlb ? "" : "ok" });
          labels.push({ id: "r3" + k, x, y: TY + 64, text: r.cache ? "快取命中" : "快取失誤", cls: r.cache ? "ok" : "warn" });
        }
      });
      return { nodes, edges, labels, caption, line };
    }

    function run(t) {
      reset(t);
      const r = new Recorder();
      r.push(frame(`起始狀態：VPN 0、2、4 在記憶體（F1、F3、F0），F2 空著，其餘頁在磁碟；TLB 只記得 VPN 2、4；快取是空的。每個位址都走一遍：<b>查 TLB → （失誤才）查頁表 → （不在記憶體才）page fault → 用實體位址查快取</b>。`, null));
      t.forEach((va, k) => {
        const vpn = Math.floor(va / PAGE), off = va % PAGE;
        now++;
        const split = `VA ${hex(va)} = VPN ${vpn} | offset ${hex(off)}`;
        const ti = tlb.findIndex((e) => e.valid && e.vpn === vpn);
        const out = { tlb: ti >= 0, fault: false, cache: false };
        let ppn;
        if (ti >= 0) {
          tlb[ti].last = now; ppn = tlb[ti].ppn;
          r.push(frame(`存取 <b>${hex(va)}</b>：512 B 的頁 → offset 9 位，VPN = ${hex(va)} / 512 = ${vpn}。TLB 裡有 VPN ${vpn}：<b>TLB 命中</b>，直接拿到 frame ${ppn}，完全不用讀頁表。`, LA.split.concat(LA.tlb), { calc: split, cur: k, st: { ["tlb" + ti]: "found" } }));
        } else {
          const stT = {}; tlb.forEach((e, i) => (stT["tlb" + i] = e.valid ? "compare" : "ghost"));
          if (pt[vpn].valid) {
            ppn = pt[vpn].ppn;
            r.push(frame(`存取 <b>${hex(va)}</b>：VPN = ${vpn}。TLB 的 ${TLBN} 格都不是 VPN ${vpn}：<b>TLB 失誤</b>，要到記憶體讀頁表第 ${vpn} 格（多一次記憶體存取）。`, LA.split.concat(LA.tlb), { calc: split, cur: k, st: Object.assign(stT, { ["pt" + vpn]: "compare" }) }));
          } else {
            out.fault = true;
            r.push(frame(`存取 <b>${hex(va)}</b>：VPN = ${vpn}。TLB 沒有 → 讀頁表第 ${vpn} 格，valid = 0（頁在磁碟）：<b>page fault</b>，產生例外交給 OS 處理。TLB miss 本身不是 page fault，是頁表也說「不在記憶體」才是。`, LA.split.concat(LA.fault), { calc: split, cur: k, st: Object.assign(stT, { ["pt" + vpn]: "removed" }) }));
            let f = owner.indexOf(-1), why;
            if (f >= 0) why = `F${f} 是空的，直接用它`;
            else {
              f = 0; used.forEach((u, i) => { if (u < used[f]) f = i; });
              const old = owner[f];
              why = `沒有空 frame，換掉最久沒用的 F${f}（VPN ${old}）：頁表第 ${old} 格改成在磁碟、它的 TLB entry 和快取區塊也一起作廢`;
              const stV = { ["fr" + f]: "removed", ["pt" + old]: "removed" };
              tlb.forEach((e, i) => { if (e.valid && e.vpn === old) stV["tlb" + i] = "removed"; });
              cache.forEach((e, i) => { if (e.valid && Math.floor(e.tag * LINES * BLOCK / PAGE) === f) stV["c" + i] = "removed"; });
              r.push(frame(`OS 找 frame 放 VPN ${vpn}：4 個 frame 都滿了，挑最久沒被存取的 <b>F${f}</b>（目前放 VPN ${old}）換出去。紅色是會跟著作廢的頁表格、TLB entry 與快取區塊（快取用實體位址，F${f} 的區塊之後會被別的頁使用）。`, LA.fault, { calc: split, cur: k, st: stV }));
              pt[old].valid = false;
              tlb.forEach((e) => { if (e.valid && e.vpn === old) e.valid = 0; });
              cache.forEach((e) => { if (e.valid && Math.floor(e.tag * LINES * BLOCK / PAGE) === f) e.valid = 0; });
            }
            owner[f] = vpn; pt[vpn] = { valid: true, ppn: f };
            ppn = f;
            r.push(frame(`${why}。OS 從磁碟把 VPN ${vpn} 讀進 <b>F${f}</b>（要等幾百萬個 cycle，期間 CPU 會切去跑別的行程），更新頁表第 ${vpn} 格 = F${f}、valid = 1，然後重新執行這個存取。`, LA.fault, { calc: split, cur: k, st: { ["fr" + f]: "new", ["pt" + vpn]: "new" } }));
          }
          // 填回 TLB
          let v = tlb.findIndex((e) => !e.valid), note;
          if (v >= 0) note = `TLB 還有空格，放進去`;
          else { v = 0; tlb.forEach((e, i) => { if (e.last < tlb[v].last) v = i; }); note = `TLB 滿了，換掉最久沒用的 VPN ${tlb[v].vpn}`; }
          tlb[v] = { valid: 1, vpn, ppn, last: now };
          r.push(frame(`頁表第 ${vpn} 格 = F${ppn}${out.fault ? "（剛由 OS 填好）" : "，valid = 1，頁在記憶體，<b>不是 page fault</b>"}。把（VPN ${vpn} → F${ppn}）填回 TLB：${note}。`, LA.ins, { calc: split, cur: k, st: { ["pt" + vpn]: "found", ["tlb" + v]: "new" } }));
        }
        used[ppn] = now;
        const pa = ppn * PAGE + off, blk = Math.floor(pa / BLOCK), idx = blk % LINES, tag = Math.floor(blk / LINES);
        const calc = `${split} → PA ${hex(pa)}：index ${idx}、tag ${tag}`;
        if (cache[idx].valid && cache[idx].tag === tag) {
          out.cache = true; res[k] = out;
          r.push(frame(`實體位址 = F${ppn} × 512 + ${hex(off)} = <b>${hex(pa)}</b>。區塊 32 B → offset 5 位、8 格 → index 3 位：index = ${idx}、tag = ${tag}。快取第 ${idx} 格的 tag 正是 ${tag}：<b>快取命中</b>。${out.tlb ? "" : "TLB 失誤不影響資料是否在快取：資料一直在，只是位址轉換多花了時間。"}`, LA.cache, { calc, cur: k, st: { ["c" + idx]: "found", ["fr" + ppn]: "compare" } }));
        } else {
          const was = cache[idx].valid ? `原本的 tag ${cache[idx].tag} 被換掉` : "這一格原本是空的";
          cache[idx] = { valid: 1, tag }; res[k] = out;
          r.push(frame(`實體位址 = F${ppn} × 512 + ${hex(off)} = <b>${hex(pa)}</b>，index = ${idx}、tag = ${tag}。快取第 ${idx} 格沒有這個 tag：<b>快取失誤</b>，從主記憶體搬整個 32 B 區塊進來（${was}）。${out.fault ? "剛從磁碟載入的頁，資料不可能已經在快取裡。" : ""}`, LA.cache, { calc, cur: k, st: { ["c" + idx]: "new", ["fr" + ppn]: "compare" } }));
        }
      });
      const n = t.length, th = res.filter((x) => x.tlb).length, pf = res.filter((x) => x.fault).length, ch = res.filter((x) => x.cache).length;
      r.push(frame(`全部 ${n} 次存取：TLB 命中 ${th} 次、page fault ${pf} 次、快取命中 ${ch} 次。注意沒有出現「TLB 命中卻 page fault」或「page fault 卻快取命中」，這兩種組合不可能發生。`, null));
      return r.frames;
    }

    const inT = ui.input(player, { placeholder: "虛擬位址（16 進位），用空白隔開", value: "4A0 4A8 010 8F0 4B0 3C0 3C8 E40", width: 290 });
    function go() {
      const t = inT.value.trim().split(/[\s,]+/).filter(Boolean);
      const okTok = (x) => /^(0x)?[0-9a-f]{1,3}$/i.test(x);
      if (!t.length || t.length > 8 || !t.every(okTok)) {
        flash(inT);
        trace = []; res = [];
        reset([]);
        return player.load([frame(`${iconHTML("alert")} 請輸入 1～8 個 12 位元的虛擬位址（16 進位 000～FFF），用空白隔開，例如 4A0 010 3C0。`, null)], { autoplay: false });
      }
      player.load(run(t.map((x) => parseInt(x.replace(/^0x/i, ""), 16))));
    }
    ui.button(player, "執行", go);
    ui.button(player, "各種組合", () => { inT.value = "4A0 4A8 010 8F0 4B0 3C0 3C8 E40"; go(); }, "ghost");
    ui.button(player, "TLB 太小", () => { inT.value = "010 4A0 8F0 018 4A8 8F8"; go(); }, "ghost");
    ui.button(player, "Thrashing", () => { inT.value = "200 600 A00 E00 000 200 600"; go(); }, "ghost");
    inT.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run([0x4A0, 0x4A8, 0x010, 0x8F0, 0x4B0, 0x3C0, 0x3C8, 0xE40]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：8 個位址剛好走過所有可能的組合，包括 TLB 失誤但快取命中（0x4B0）、page fault 時換掉別的頁（0xE40）。也可以輸入自己的位址，或按「TLB 太小」「Thrashing」看極端情況。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h) => ({ id, label, shape: "box", x, y, w, h: h || 34, state: st || "default" });

  // 圖 1：一次存取的流程
  figure("vm-translation-flow", () => {
    const nodes = [
      box("cpu", "CPU 送出 VA", 80, 60, 124),
      box("tlb", "查 TLB", 250, 60, 110, "compare"),
      box("pa", "實體位址 PA", 420, 60, 124, "found"),
      box("ca", "用 PA 查快取", 590, 60, 124),
      box("mem", "主記憶體", 590, 170, 124),
      box("pt", "讀頁表", 250, 170, 110, "active"),
      box("os", "page fault：OS 從磁碟載入", 330, 270, 230, "removed"),
    ];
    const edges = [
      { from: "cpu", to: "tlb", directed: true }, { from: "tlb", to: "pa", directed: true, state: "found" },
      { from: "pa", to: "ca", directed: true }, { from: "ca", to: "mem", directed: true, dashed: true },
      { from: "tlb", to: "pt", directed: true, state: "active" }, { from: "pt", to: "pa", directed: true, state: "found" },
      { from: "pt", to: "os", directed: true, state: "removed" },
    ];
    const labels = [
      { id: "l1", x: 335, y: 44, text: "TLB hit" },
      { id: "l2", x: 260, y: 115, text: "TLB miss", anchor: "start" },
      { id: "l3", x: 372, y: 130, text: "valid：填回 TLB", anchor: "start" },
      { id: "l4", x: 600, y: 115, text: "cache miss", anchor: "start" },
      { id: "l5", x: 305, y: 215, text: "invalid", anchor: "start" },
      { id: "n1", x: 170, y: 205, text: "硬體 walker 或 OS", anchor: "middle", cls: "title" },
      { id: "n2", x: 330, y: 300, text: "一定交給 OS；更新頁表後重新執行指令", anchor: "middle", cls: "title" },
    ];
    return { width: 680, height: 320, nodes, edges, labels };
  });

  // 圖 2：VPN 切成 TLB tag / index
  figure("vm-tlb-fields", () => {
    const PX = 18, R = 660, nodes = [], labels = [];
    const seg = (id, y, lo, len, name, st) => box(id, `${name} ${len}`, R - (lo + len / 2) * PX, y, len * PX - 3, st);
    labels.push({ id: "t1", x: 14, y: 30, text: "32 位 VA、4 KiB 頁", cls: "strong", anchor: "start" });
    nodes.push(seg("v1", 60, 12, 20, "VPN", "active"), seg("v2", 60, 0, 12, "page offset", "found"));
    labels.push({ id: "t2", x: 14, y: 110, text: "TLB 64 格 4-way（16 set）", cls: "strong", anchor: "start" });
    nodes.push(seg("a1", 140, 16, 16, "TLB tag", "active"), seg("a2", 140, 12, 4, "idx", "compare"), box("a3", "不進 TLB", R - 6 * PX, 140, 12 * PX - 3, "ghost"));
    labels.push({ id: "t3", x: 14, y: 190, text: "TLB 64 格全關聯（1 set）", cls: "strong", anchor: "start" });
    nodes.push(seg("b1", 220, 12, 20, "TLB tag", "active"), box("b3", "不進 TLB", R - 6 * PX, 220, 12 * PX - 3, "ghost"));
    labels.push({ id: "t4", x: 14, y: 270, text: "30 位 PA", cls: "strong", anchor: "start" });
    nodes.push(seg("p1", 300, 12, 18, "PPN", "new"), seg("p2", 300, 0, 12, "page offset", "found"));
    labels.push({ id: "e1", x: 340, y: 340, text: "TLB 的 index 取 VPN 的低位元；offset 從頭到尾不經過 TLB", cls: "warn" });
    return { width: 680, height: 356, nodes, labels, edges: [] };
  });

  // 圖 3：PIPT / VIPT / VIVT 的查找順序
  figure("vm-cache-addressing", () => {
    const nodes = [], edges = [], labels = [];
    const E = (a, b, o) => edges.push(Object.assign({ from: a, to: b, directed: true }, o || {}));
    // PIPT
    labels.push({ id: "h1", x: 14, y: 40, text: "PIPT", cls: "strong", anchor: "start" });
    nodes.push(box("a0", "VA", 110, 40, 60), box("a1", "TLB", 230, 40, 90, "compare"), box("a2", "PA", 350, 40, 60, "found"), box("a3", "快取：PA 的 index＋tag", 520, 40, 200));
    E("a0", "a1"); E("a1", "a2"); E("a2", "a3");
    labels.push({ id: "n1", x: 420, y: 74, text: "TLB 和快取串接：hit time 最長", cls: "title" });
    // VIPT
    labels.push({ id: "h2", x: 14, y: 150, text: "VIPT", cls: "strong", anchor: "start" });
    nodes.push(box("b0", "VA", 110, 150, 60), box("b1", "TLB → PPN", 260, 115, 130, "compare"), box("b2", "用 offset 選 set", 260, 185, 150, "found"), box("b3", "比對：PPN == tag？", 520, 150, 200, "active"));
    E("b0", "b1"); E("b0", "b2"); E("b1", "b3"); E("b2", "b3");
    labels.push({ id: "n2", x: 420, y: 218, text: "兩邊同時進行；tag 用實體位址", cls: "title" });
    // VIVT
    labels.push({ id: "h3", x: 14, y: 268, text: "VIVT", cls: "strong", anchor: "start" });
    nodes.push(box("c0", "VA", 110, 268, 60), box("c1", "快取：VA 的 index＋tag", 300, 268, 210, "found"), box("c2", "miss 才查 TLB", 560, 268, 150, "compare"));
    E("c0", "c1"); E("c1", "c2", { dashed: true });
    labels.push({ id: "n3", x: 380, y: 302, text: "最快，但有 synonym、切換行程要清快取", cls: "title" });
    return { width: 680, height: 320, nodes, edges, labels };
  });

  // 圖 4：VIPT 條件：index + offset 是否落在 page offset 裡
  figure("vm-vipt-bits", () => {
    const PX = 18, R = 660, nodes = [], labels = [], edges = [];
    const seg = (id, y, lo, len, name, st) => box(id, len * PX >= 70 ? `${name} ${len}` : String(len), R - (lo + len / 2) * PX, y, len * PX - 3, st);
    const bx = R - 12 * PX;
    labels.push({ id: "t0", x: 14, y: 26, text: "4 KiB 頁：VA = VPN 20 | page offset 12", cls: "strong", anchor: "start" });
    nodes.push(seg("v1", 58, 12, 20, "VPN", "active"), seg("v2", 58, 0, 12, "page offset", "found"));
    labels.push({ id: "t1", x: 14, y: 106, text: "(a) 16 KiB 4-way、32 B 區塊：每路 4 KiB", cls: "strong", anchor: "start" });
    nodes.push(seg("a1", 138, 12, 20, "tag", "default"), seg("a2", 138, 5, 7, "index", "compare"), seg("a3", 138, 0, 5, "offset", "found"));
    labels.push({ id: "a4", x: 14, y: 172, text: "index + offset = 12 ≤ 12：可以 VIPT", cls: "ok", anchor: "start" });
    labels.push({ id: "t2", x: 14, y: 210, text: "(b) 16 KiB 直接映射、32 B 區塊：每路 16 KiB", cls: "strong", anchor: "start" });
    nodes.push(seg("b1", 242, 14, 18, "tag", "default"), seg("b2", 242, 12, 2, "", "removed"), seg("b3", 242, 5, 7, "index 低", "compare"), seg("b4", 242, 0, 5, "offset", "found"));
    labels.push({ id: "b5", x: 14, y: 276, text: "index + offset = 14 > 12：紅色 2 位 index 來自 VPN", cls: "warn", anchor: "start" });
    nodes.push(box("k1", "", bx, 40, 2, "muted", 2), box("k2", "", bx, 262, 2, "muted", 2));
    edges.push({ from: "k1", to: "k2", dashed: true, state: "removed" });
    labels.push({ id: "k3", x: bx, y: 300, text: "page offset 邊界", cls: "title" });
    return { width: 680, height: 314, nodes, labels, edges };
  });

  // 圖 5：synonym：兩個虛擬位址對到同一個實體區塊，卻被放進不同的 set
  figure("vm-synonym", () => {
    const nodes = [
      box("va1", "VA1 0x10A40", 100, 70, 150, "active"),
      box("va2", "VA2 0x23A40", 100, 210, 150, "visited"),
      box("pa", "PA 0x5A40（F5）", 340, 140, 170, "found"),
      box("s1", "set 0x52", 590, 70, 120, "removed"),
      box("s2", "set 0xD2", 590, 210, 120, "removed"),
    ];
    const edges = [
      { from: "va1", to: "pa", directed: true, state: "found" }, { from: "va2", to: "pa", directed: true, state: "found" },
      { from: "va1", to: "s1", directed: true, dashed: true, state: "active" }, { from: "va2", to: "s2", directed: true, dashed: true, state: "visited" },
    ];
    const labels = [
      { id: "l1", x: 340, y: 28, text: "8 KiB 直接映射、32 B 區塊、4 KiB 頁：index 取 VA 的第 5～12 位", cls: "title" },
      { id: "l2", x: 100, y: 108, text: "VPN 0x10，第 12 位 = 0" },
      { id: "l3", x: 100, y: 248, text: "VPN 0x23，第 12 位 = 1" },
      { id: "l4", x: 340, y: 178, text: "頁表把兩頁對到同一個 frame" },
      { id: "l5", x: 590, y: 140, text: "同一份資料兩份副本", cls: "warn" },
      { id: "l6", x: 340, y: 286, text: "寫入 set 0x52 那份，另一份就過時了", cls: "warn" },
    ];
    return { width: 680, height: 300, nodes, edges, labels };
  });
})();
