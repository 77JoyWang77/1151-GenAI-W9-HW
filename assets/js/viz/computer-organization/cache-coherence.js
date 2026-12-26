/* =====================================================================
   Cache Coherence（快取一致性）主題的圖與動畫
   - cc-snoop : snooping 協定逐步追蹤：輸入讀寫序列（P0 R x, P1 W x…），2～4 個核心，
                協定可切換 MSI／MESI／MOESI／Dragon（write-update）；
                逐步畫出各快取的狀態、bus 上的交易、誰被作廢、資料由記憶體還是哪個快取提供，
                下方累積成整段的狀態表
   - 靜態圖：write-invalidate vs write-update、MSI 狀態圖、MESI 狀態圖、directory
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 行號用內容找：先找整行完全相同的，再找包含的
  const finder = (code) => (s) => {
    let i = code.findIndex((l) => l.trim() === s.trim());
    if (i < 0) i = code.findIndex((l) => l.includes(s));
    if (i < 0) throw new Error("找不到程式碼：" + s);
    return i + 1;
  };
  const bad = (player, el, msg) => {
    if (el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
    player.load([{ caption: iconHTML("alert") + " " + msg }], { autoplay: false });
  };

  /* =================================================================
     cc-snoop：snooping 協定逐步追蹤
     ================================================================= */
  // 右側程式碼：從 code/computer-organization/cache-coherence.c 原封不動取出
  // write-invalidate（MSI／MESI／MOESI）：snoopBusRd、snoopInvalidate、prRead、prWrite
  const INV_CODE = [
    "/* ---------- 監聽端：看到別人送出 BusRd（要讀） ---------- */",
    "void snoopBusRd(int p) {",
    "  for (int q = 0; q < nproc; q++) {",
    "    if (q == p) continue;",
    "    switch (st[q]) {",
    "      case M:                                         /* 最新值只在我這裡 */",
    "        supplier = q; c2c++;",
    "        if (proto == MOESI) st[q] = O;                /* 不寫回，改當擁有者 */",
    "        else if (proto == DRAGON) st[q] = SM;",
    "        else { flushes++; st[q] = S; }                /* MSI／MESI：flush 寫回並降成 S */",
    "        break;",
    "      case O: case SM:                                /* 擁有者繼續負責提供資料 */",
    "        supplier = q; c2c++;",
    "        break;",
    "      case E:                                         /* 乾淨，記憶體提供即可 */",
    "        st[q] = S;",
    "        break;",
    "      default:                                        /* S、I：不用動 */",
    "        break;",
    "    }",
    "  }",
    "}",
    "",
    "/* ---------- 監聽端：看到別人送出 BusRdX／BusUpgr（要寫） ---------- */",
    "void snoopInvalidate(int p, int needData) {",
    "  for (int q = 0; q < nproc; q++) {",
    "    if (q == p || st[q] == I) continue;",
    "    if (needData && (st[q] == M || st[q] == O)) {     /* BusRdX：擁有者把最新值交出去 */",
    "      supplier = q; c2c++;",
    "      if (proto != MOESI) flushes++;                  /* MSI／MESI 同時寫回記憶體 */",
    "    }",
    "    st[q] = I;                                        /* 其他副本全部作廢 */",
    "    invals++;",
    "  }",
    "}",
    "",
    "/* ---------- 請求端：自己的處理器讀（PrRd） ---------- */",
    "void prRead(int p) {",
    "  supplier = -1;",
    "  if (st[p] != I) return;                             /* S、E、O、M、Sm 都是 read hit */",
    "  busTx++;                                            /* read miss：送出 BusRd */",
    "  int shared = othersHave(p);                         /* 其他快取拉起 shared 訊號線 */",
    "  snoopBusRd(p);",
    "  st[p] = (proto != MSI && !shared) ? E : S;          /* 沒人有副本就拿 E（MSI 沒有 E） */",
    "}",
    "",
    "/* ---------- 請求端：自己的處理器寫（PrWr），write-invalidate ---------- */",
    "void prWrite(int p) {",
    "  supplier = -1;",
    "  if (st[p] == M) return;                             /* write hit，不必通知別人 */",
    "  if (st[p] == E) { st[p] = M; return; }              /* 獨占：悄悄升成 M，不上 bus */",
    "  busTx++;                                            /* I：BusRdX；S、O：BusUpgr */",
    "  snoopInvalidate(p, st[p] == I);                     /* 只有 I 需要對方送資料 */",
    "  st[p] = M;",
    "}"
  ];
  // write-update（Dragon）：snoopBusRd、prRead、dragonWrite
  const DRG_CODE = [
    "/* ---------- 監聽端：看到別人送出 BusRd（要讀） ---------- */",
    "void snoopBusRd(int p) {",
    "  for (int q = 0; q < nproc; q++) {",
    "    if (q == p) continue;",
    "    switch (st[q]) {",
    "      case M:                                         /* 最新值只在我這裡 */",
    "        supplier = q; c2c++;",
    "        if (proto == MOESI) st[q] = O;                /* 不寫回，改當擁有者 */",
    "        else if (proto == DRAGON) st[q] = SM;",
    "        else { flushes++; st[q] = S; }                /* MSI／MESI：flush 寫回並降成 S */",
    "        break;",
    "      case O: case SM:                                /* 擁有者繼續負責提供資料 */",
    "        supplier = q; c2c++;",
    "        break;",
    "      case E:                                         /* 乾淨，記憶體提供即可 */",
    "        st[q] = S;",
    "        break;",
    "      default:                                        /* S、I：不用動 */",
    "        break;",
    "    }",
    "  }",
    "}",
    "",
    "/* ---------- 請求端：自己的處理器讀（PrRd） ---------- */",
    "void prRead(int p) {",
    "  supplier = -1;",
    "  if (st[p] != I) return;                             /* S、E、O、M、Sm 都是 read hit */",
    "  busTx++;                                            /* read miss：送出 BusRd */",
    "  int shared = othersHave(p);                         /* 其他快取拉起 shared 訊號線 */",
    "  snoopBusRd(p);",
    "  st[p] = (proto != MSI && !shared) ? E : S;          /* 沒人有副本就拿 E（MSI 沒有 E） */",
    "}",
    "",
    "/* ---------- 請求端：Dragon（write-update）的寫入 ---------- */",
    "void dragonWrite(int p) {",
    "  supplier = -1;",
    "  if (st[p] == I) {                                   /* write miss：先用 BusRd 讀進來 */",
    "    busTx++;",
    "    int shared = othersHave(p);",
    "    snoopBusRd(p);",
    "    st[p] = shared ? S : E;",
    "  }",
    "  if (st[p] == E || st[p] == M) { st[p] = M; return; } /* 只有自己有：直接寫，不上 bus */",
    "  busTx++;                                            /* Sc／Sm：廣播 BusUpd，把新值送出去 */",
    "  for (int q = 0; q < nproc; q++) {",
    "    if (q == p || st[q] == I) continue;",
    "    if (st[q] == SM) st[q] = S;                       /* 原本的擁有者讓位成 Sc */",
    "    updates++;                                        /* 其他副本直接改成新值，不作廢 */",
    "  }",
    "  st[p] = othersHave(p) ? SM : M;                     /* 寫的人成為新的擁有者 */",
    "}"
  ];
  const lnI = finder(INV_CODE), lnD = finder(DRG_CODE);
  const LINES = (ln, dragon) => ({
    rHit: ln("if (st[p] != I) return;"),
    rMiss: [ln("read miss：送出 BusRd"), ln("其他快取拉起 shared")],
    snM: [ln("case M:"), ln("supplier = q; c2c++;")],
    snMflush: ln("else { flushes++; st[q] = S; }"),
    snMO: ln("if (proto == MOESI) st[q] = O;"),
    snMSm: ln("else if (proto == DRAGON) st[q] = SM;"),
    snO: ln("case O: case SM:"),
    snE: [ln("case E:"), ln("st[q] = S;")],
    rSet: ln("st[p] = (proto != MSI && !shared) ? E : S;"),
    wM: dragon ? null : ln("if (st[p] == M) return;"),
    wE: dragon ? null : ln("if (st[p] == E) { st[p] = M; return; }"),
    wBus: dragon ? null : [ln("I：BusRdX；S、O：BusUpgr"), ln("snoopInvalidate(p, st[p] == I);")],
    inv: dragon ? null : [ln("其他副本全部作廢"), ln("invals++;")],
    invData: dragon ? null : [ln("if (needData && (st[q] == M || st[q] == O)) {"), ln("if (proto != MOESI) flushes++;")],
    wSet: dragon ? null : ln("st[p] = M;"),
    dMiss: dragon ? [ln("if (st[p] == I) {"), ln("busTx++;")] : null,
    dMissSet: dragon ? ln("st[p] = shared ? S : E;") : null,
    dExcl: dragon ? ln("if (st[p] == E || st[p] == M) { st[p] = M; return; }") : null,
    dUpd: dragon ? ln("廣播 BusUpd") : null,
    dUpdOthers: dragon ? [ln("if (st[q] == SM) st[q] = S;"), ln("updates++;")] : null,
    dSet: dragon ? ln("st[p] = othersHave(p) ? SM : M;") : null,
  });
  const LI = LINES(lnI, false), LD = LINES(lnD, true);

  const PROTOS = ["MSI", "MESI", "MOESI", "Dragon"];
  const COLOR = { I: "ghost", S: "compare", E: "new", O: "found", M: "active", SM: "visited" };
  const W = 780;

  register("cc-snoop", function (root) {
    const player = new Player(root, {
      title: "Snooping Protocol Trace 監聽式協定逐步追蹤",
      width: W, height: 490, code: INV_CODE, wide: true,
      legend: [["active", "M：已修改、唯一"], ["new", "E：獨占、乾淨"], ["compare", "S（Dragon 為 Sc）：共享"], ["found", "O：擁有者（MOESI）"], ["visited", "Sm：共享且擁有（Dragon）"], ["ghost", "I：無效"], ["removed", "這一步被作廢"]],
    });
    let proto = "MSI";

    function run(trace, n) {
      const dragon = proto === "Dragon", L = dragon ? LD : LI;
      const nm = (s) => (s === "S" && dragon ? "Sc" : s === "SM" ? "Sm" : s);
      const st = Array(n).fill("I"), val = Array(n).fill(null);
      let mem = 0, next = 1;
      const cnt = { bus: 0, inv: 0, flush: 0, c2c: 0, upd: 0 };
      const rows = [];
      const r = new Recorder();
      const colX = (i) => 80 + i * 150;
      const TY = 222, RH = 24;
      const cellX = (i) => 140 + i * 62;
      const owner = () => st.findIndex((s) => s === "M" || s === "O" || s === "SM");

      const F = (caption, line, o = {}) => {
        const nodes = [], edges = [], labels = [];
        labels.push({ id: "proto", x: 16, y: 14, text: `${proto}${dragon ? "（write-update）" : "（write-invalidate）"} · ${n} 個核心 · 只追蹤 x 所在的 block`, cls: "title", anchor: "start" });
        labels.push({ id: "cnt", x: W - 14, y: 14, text: `bus 交易 ${cnt.bus} · 作廢 ${cnt.inv} · 寫回 ${cnt.flush} · 快取供應 ${cnt.c2c}` + (dragon ? ` · 更新 ${cnt.upd}` : ""), cls: "title", anchor: "end" });
        for (let i = 0; i < n; i++) {
          const x = colX(i);
          nodes.push({ id: "p" + i, label: "P" + i, shape: "box", x, y: 48, w: 64, h: 26, state: o.req === i ? "active" : "default" });
          const ov = o.mark && o.mark[i];
          nodes.push({ id: "c" + i, label: nm(st[i]), shape: "box", x, y: 102, w: 124, h: 38, state: ov || COLOR[st[i]],
            sub: st[i] === "I" ? "沒有有效資料" : `x = ${val[i]}` });
          nodes.push({ id: "tap" + i, label: "", shape: "circle", r: 3, x, y: 170, state: "muted" });
          edges.push({ from: "p" + i, to: "c" + i, state: o.req === i ? "active" : "default" });
          let es = "muted";
          if (o.from === i || o.to === i) es = "found";
          else if (ov === "removed") es = "removed";
          else if (o.upd && o.upd.includes(i)) es = "new";
          else if (o.hl && o.hl.includes(i)) es = "visited";
          else if (o.req === i && o.tx) es = "active";
          edges.push({ from: "c" + i, to: "tap" + i, state: es });
        }
        const ow = owner();
        nodes.push({ id: "mem", label: `記憶體 x = ${mem}`, shape: "box", x: 690, y: 102, w: 150, h: 38,
          state: o.memW ? "new" : o.from === "mem" ? "found" : ow >= 0 ? "muted" : "default",
          sub: ow >= 0 ? `過期：最新值在 P${ow}` : "最新" });
        nodes.push({ id: "mtap", label: "", shape: "circle", r: 3, x: 690, y: 170, state: "muted" });
        edges.push({ from: "mem", to: "mtap", state: o.memW ? "new" : o.from === "mem" ? "found" : "default" });
        nodes.push({ id: "bl", label: "", shape: "circle", r: 3, x: 24, y: 170, state: "muted" });
        nodes.push({ id: "br", label: "", shape: "circle", r: 3, x: W - 20, y: 170, state: "muted" });
        edges.push({ from: "bl", to: "br", state: o.tx ? "active" : "default" });
        labels.push({ id: "busname", x: 24, y: 156, text: "bus", cls: "title", anchor: "start" });
        if (o.tx) labels.push({ id: "tx", x: 330, y: 192, text: o.tx, cls: "strong" });
        // 狀態表
        const hy = TY;
        labels.push({ id: "h-k", x: 28, y: hy, text: "步", cls: "title" });
        labels.push({ id: "h-op", x: 82, y: hy, text: "存取", cls: "title" });
        for (let i = 0; i < n; i++) labels.push({ id: "h-p" + i, x: cellX(i), y: hy, text: "P" + i, cls: "title" });
        labels.push({ id: "h-bus", x: 372, y: hy, text: "bus 動作", cls: "title", anchor: "start" });
        labels.push({ id: "h-src", x: 566, y: hy, text: "資料來源", cls: "title", anchor: "start" });
        labels.push({ id: "h-mem", x: 736, y: hy, text: "記憶體", cls: "title" });
        const all = rows.slice();
        if (o.partial) all.push(o.partial);
        all.forEach((row, k) => {
          const y = TY + RH * (k + 1);
          const curRow = o.partial && k === all.length - 1;
          labels.push({ id: "r-k" + k, x: 28, y, text: String(k + 1), cls: curRow ? "strong" : "" });
          labels.push({ id: "r-op" + k, x: 82, y, text: row.op, cls: curRow ? "strong" : "" });
          row.st.forEach((s, i) => nodes.push({ id: `r${k}c${i}`, label: nm(s), shape: "box", x: cellX(i), y, w: 50, h: 20,
            state: row.mark && row.mark[i] ? row.mark[i] : COLOR[s] }));
          labels.push({ id: "r-bus" + k, x: 372, y, text: row.bus, anchor: "start" });
          labels.push({ id: "r-src" + k, x: 566, y, text: row.src, anchor: "start" });
          labels.push({ id: "r-mem" + k, x: 736, y, text: row.mem, cls: row.mem === "過期" ? "warn" : "" });
        });
        return { nodes, edges, labels, caption, line };
      };
      const rowOf = (t, bus, src, mark) => ({ op: `P${t.p} ${t.w ? "W" : "R"}`, st: st.slice(), bus, src, mem: owner() >= 0 ? "過期" : "最新", mark });

      r.push(F(`一開始 ${n} 個快取都沒有 x（I），記憶體裡 x = 0。` +
        (dragon ? "Dragon 是 <b>write-update</b>：寫共享資料時把新值廣播給其他副本，不作廢。" : proto === "MSI" ? "MSI：每個 block 只有 M、S、I 三種狀態，寫共享資料要先作廢別人。" :
          proto === "MESI" ? "MESI 比 MSI 多一個 E：讀的時候如果沒有別人有副本，就拿到獨占又乾淨的 E。" : "MOESI 再多一個 O：被別人讀時，M 不寫回記憶體，改當「擁有者」負責供應資料。") +
        "寫入時寫進一個遞增的新值（1、2、3…），方便看出誰拿著最新的資料。", null, {}));

      trace.forEach((t, k) => {
        const p = t.p, who = `P${p} ${t.w ? "寫" : "讀"} x`;
        const shared = st.some((s, q) => q !== p && s !== "I");
        // ---------- 讀 ----------
        const busRead = (why) => {
          cnt.bus++;
          r.push(F(`${who}：${why}在 bus 上送出 <b>BusRd</b>。其他快取都在監聽，` + (shared ? "有副本的會拉起 <b>shared</b> 訊號線。" : "沒有人有副本，shared 訊號線不會被拉起。"),
            dragon && t.w ? L.dMiss : L.rMiss, { req: p, tx: `BusRd ← P${p}`, partial: rowOf(t, "BusRd…", "", null) }));
          // 監聽端反應
          let sup = -1, flushed = -1, lnSel = null;
          const hl = [], notes = [];
          st.forEach((s, q) => {
            if (q === p) return;
            if (s === "M") {
              sup = q; cnt.c2c++; hl.push(q);
              if (proto === "MOESI") { st[q] = "O"; lnSel = L.snMO; notes.push(`P${q} 是 M：直接把資料送給 P${p}，<b>不寫回記憶體</b>，自己變成 <b>O</b>（擁有者，之後負責供應）`); }
              else if (dragon) { st[q] = "SM"; lnSel = L.snMSm; notes.push(`P${q} 是 M：送出資料，自己變成 <b>Sm</b>（共享但由它負責寫回）`); }
              else { cnt.flush++; flushed = q; mem = val[q]; st[q] = "S"; lnSel = L.snMflush; notes.push(`P${q} 是 M（記憶體是舊的）：<b>flush</b>，把 block 放上 bus 給 P${p}，記憶體同時更新，自己降成 <b>S</b>`); }
            } else if (s === "O" || s === "SM") {
              sup = q; cnt.c2c++; hl.push(q); lnSel = L.snO;
              notes.push(`P${q} 是 ${nm(s)}（擁有者）：由它供應資料，狀態不變，記憶體仍是舊的`);
            } else if (s === "E") {
              st[q] = "S"; hl.push(q); if (!lnSel) lnSel = L.snE;
              notes.push(`P${q} 是 E（乾淨）：不用供應也不用寫回，降成 ${nm("S")}`);
            }
          });
          const srcTxt = sup >= 0 ? `P${sup} 快取` + (flushed >= 0 ? "（flush）" : "") : "記憶體";
          if (notes.length) r.push(F(notes.join("；") + "。" + (sup < 0 ? `資料由<b>記憶體</b>供應（x = ${mem}）。` : ""), lnSel, { req: p, tx: `BusRd ← P${p}`, hl, from: sup >= 0 ? sup : "mem", to: p, memW: flushed >= 0, partial: rowOf(t, "BusRd", srcTxt, null) }));
          else r.push(F(`沒有快取持有修改過的資料，由<b>記憶體</b>供應 x = ${mem}。`, null, { req: p, tx: `BusRd ← P${p}`, from: "mem", to: p, partial: rowOf(t, "BusRd", srcTxt, null) }));
          val[p] = sup >= 0 ? val[sup] : mem;
          return { srcTxt, mark: null };
        };
        if (!t.w) {
          if (st[p] !== "I") {
            const row = rowOf(t, "—（read hit）", "—", null);
            rows.push(row);
            r.push(F(`${who}：自己是 ${nm(st[p])}，資料有效 → <b>read hit</b>，直接讀到 x = ${val[p]}，不上 bus，別人也不知道。`, L.rHit, { req: p }));
            return;
          }
          const { srcTxt, mark } = busRead("自己是 I → <b>read miss</b>，");
          st[p] = proto !== "MSI" && !shared ? "E" : "S";
          rows.push(rowOf(t, "BusRd", srcTxt, mark));
          r.push(F(`P${p} 拿到 x = ${val[p]}，狀態 <b>${nm(st[p])}</b>：` + (st[p] === "E" ? "shared 線沒被拉起，沒有別人有副本，拿到獨占的 E，之後寫入不用上 bus。" : shared ? "別人也有副本，所以是共享狀態。" : "MSI 沒有 E，就算只有自己一份也只能是 S。"),
            L.rSet, { req: p }));
          return;
        }
        // ---------- 寫：Dragon ----------
        if (dragon) {
          let srcTxt = "—", mark0 = null, missed = false;
          if (st[p] === "I") {
            missed = true;
            const res = busRead("自己是 I → <b>write miss</b>。Dragon 沒有「讀並作廢」，先用 BusRd 把 block 讀進來，");
            srcTxt = res.srcTxt; mark0 = res.mark;
            st[p] = shared ? "S" : "E";
            r.push(F(`P${p} 讀到 block，暫時是 ${nm(st[p])}，接著才真正寫入。`, L.dMissSet, { req: p, partial: rowOf(t, "BusRd…", srcTxt, mark0) }));
          }
          if (st[p] === "E" || st[p] === "M") {
            const was = st[p];
            st[p] = "M"; val[p] = next++;
            rows.push(rowOf(t, missed ? "BusRd" : "—（write hit）", srcTxt, mark0));
            r.push(F(`${who}：自己是 ${was}，確定沒有別人有副本 → 直接寫成 x = ${val[p]}，變成 <b>M</b>，不上 bus。`, L.dExcl, { req: p }));
            return;
          }
          cnt.bus++;
          const v = next++;
          val[p] = v;
          const targets = [];
          st.forEach((s, q) => { if (q !== p && s !== "I") { if (s === "SM") st[q] = "S"; val[q] = v; targets.push(q); cnt.upd++; } });
          st[p] = targets.length ? "SM" : "M";
          const busTxt = (missed ? "BusRd、" : "") + `BusUpd→${targets.map((q) => "P" + q).join("、")}`;
          r.push(F(`${who}：自己是共享狀態，別人也有副本 → 廣播 <b>BusUpd</b>（帶著新值 x = ${v}）。${targets.map((q) => "P" + q).join("、")} <b>直接更新</b>成 ${v}，不作廢；原本的擁有者讓位成 Sc。` +
            (missed ? `這次 write miss 共用了 2 次 bus 交易（BusRd + BusUpd）。` : ""), L.dUpdOthers, { req: p, tx: `BusUpd(x = ${v}) ← P${p}`, upd: targets, partial: rowOf(t, busTxt, srcTxt, null) }));
          rows.push(rowOf(t, busTxt, srcTxt, null));
          r.push(F(`P${p} 變成 <b>${nm(st[p])}</b>（負責之後寫回記憶體的擁有者）。記憶體沒有跟著更新（Dragon 是 write-back）。`, L.dSet, { req: p }));
          return;
        }
        // ---------- 寫：write-invalidate ----------
        if (st[p] === "M") {
          val[p] = next++;
          rows.push(rowOf(t, "—（write hit）", "—", null));
          r.push(F(`${who}：自己是 <b>M</b>（唯一的副本）→ <b>write hit</b>，直接寫成 x = ${val[p]}，不用通知任何人。`, L.wM, { req: p }));
          return;
        }
        if (st[p] === "E") {
          st[p] = "M"; val[p] = next++;
          rows.push(rowOf(t, "—（E→M，不上 bus）", "—", null));
          r.push(F(`${who}：自己是 <b>E</b>，確定沒有別人有副本 → 不上 bus，悄悄升成 <b>M</b>，x = ${val[p]}。MSI 在這裡要多送一次 BusUpgr。`, L.wE, { req: p }));
          return;
        }
        const wasI = st[p] === "I", tx = wasI ? "BusRdX" : "BusUpgr";
        cnt.bus++;
        r.push(F(`${who}：自己是 ${nm(st[p])}，` + (wasI ? "沒有資料 → <b>write miss</b>，送出 <b>BusRdX</b>（把 block 讀進來，並要求其他人作廢）。" : `有資料但不是獨占 → 不能直接寫，送出 <b>BusUpgr</b>（只要求作廢，不需要資料）。`),
          L.wBus, { req: p, tx: `${tx} ← P${p}`, partial: rowOf(t, tx + "…", "", null) }));
        const victims = [];
        let sup = -1, flushed = -1;
        st.forEach((s, q) => {
          if (q === p || s === "I") return;
          if (wasI && (s === "M" || s === "O")) { sup = q; cnt.c2c++; if (proto !== "MOESI") { cnt.flush++; flushed = q; mem = val[q]; } }
          victims.push(q); cnt.inv++;
        });
        const mark = {};
        victims.forEach((q) => (mark[q] = "removed"));
        const srcTxt = !wasI ? "—（已有資料）" : sup >= 0 ? `P${sup} 快取` + (flushed >= 0 ? "（flush）" : "") : "記憶體";
        if (wasI) val[p] = sup >= 0 ? val[sup] : mem;
        const busTxt = tx + (victims.length ? `：作廢 ${victims.map((q) => "P" + q).join("、")}` : "");
        if (victims.length) {
          r.push(F(`${victims.map((q) => "P" + q).join("、")} 監聽到 ${tx}，把副本改成 <b>I</b>。` +
            (sup >= 0 ? (flushed >= 0 ? `P${sup} 原本是 M，先 <b>flush</b>：資料交給 P${p}，記憶體同時更新。` : `P${sup} 原本是 ${st[sup]}，直接把資料交給 P${p}（MOESI 不寫回，所有權跟著轉移）。`) : wasI ? `沒有人持有修改過的資料，由記憶體供應。` : ""),
            sup >= 0 ? L.invData : L.inv, { req: p, tx: `${tx} ← P${p}`, mark, from: wasI ? (sup >= 0 ? sup : "mem") : undefined, to: wasI ? p : undefined, memW: flushed >= 0, partial: rowOf(t, busTxt, srcTxt, mark) }));
          victims.forEach((q) => (st[q] = "I"));
        } else {
          r.push(F(`沒有其他快取有副本，不用作廢任何人，由記憶體供應資料。`, L.inv, { req: p, tx: `${tx} ← P${p}`, from: "mem", to: p, partial: rowOf(t, busTxt, srcTxt, null) }));
        }
        st[p] = "M"; val[p] = next++;
        rows.push(rowOf(t, busTxt, srcTxt, mark));
        r.push(F(`P${p} 變成 <b>M</b>，寫入 x = ${val[p]}。現在它是唯一的有效副本，記憶體裡的是舊值（write-back）。`, L.wSet, { req: p }));
      });
      r.push(F(`全部做完：bus 交易 <b>${cnt.bus}</b> 次、作廢 <b>${cnt.inv}</b> 次、寫回記憶體 <b>${cnt.flush}</b> 次、由別的快取供應資料 <b>${cnt.c2c}</b> 次` + (dragon ? `、更新別人的副本 <b>${cnt.upd}</b> 次` : "") +
        `。下方就是整段的狀態表，考卷上的追蹤題照這個格式寫。換一個協定再按執行，比較 bus 交易數。`, null, {}));
      return r.frames;
    }

    const inT = ui.input(player, { placeholder: "例如 P0 R x, P1 W x", value: "P0 R x, P1 R x, P0 W x, P2 R x, P1 W x, P0 R x", width: 290 });
    const inN = ui.input(player, { placeholder: "核心數", value: "3", width: 56 });
    const btnP = ui.button(player, "協定：MSI", () => { proto = PROTOS[(PROTOS.indexOf(proto) + 1) % PROTOS.length]; sync(); go(); }, "ghost");
    function sync() {
      btnP.textContent = "協定：" + proto;
      player.setCode(proto === "Dragon" ? DRG_CODE : INV_CODE);
    }

    function parse() {
      const n = ui.int(inN, { min: 2, max: 4 });
      if (n === null) { bad(player, inN, "核心數要是 2～4 的整數"); return null; }
      const toks = inT.value.split(/[,，;；]+/).map((s) => s.trim()).filter(Boolean);
      if (!toks.length) { bad(player, inT, "請輸入讀寫序列，例如「P0 R x, P1 W x」"); return null; }
      if (toks.length > 10) { bad(player, inT, `最多 10 個存取（狀態表放不下），目前有 ${toks.length} 個`); return null; }
      const trace = [];
      for (const s of toks) {
        const m = s.match(/^[Pp]?\s*(\d+)\s*[:：]?\s*([RWrw])\s*([A-Za-z]\w*)?$/);
        if (!m) { bad(player, inT, `看不懂「${esc(s)}」：每個存取寫成「P0 R x」（核心編號、R 讀或 W 寫、變數可省略）`); return null; }
        if (m[3] && m[3].toLowerCase() !== "x") { bad(player, inT, `「${esc(s)}」用到變數 ${esc(m[3])}：這個動畫只追蹤 x 所在的一個 block，請都寫 x（或省略）`); return null; }
        const p = +m[1];
        if (p >= n) { bad(player, inT, `「${esc(s)}」用到 P${p}，但只有 ${n} 個核心（P0～P${n - 1}）`); return null; }
        trace.push({ p, w: /w/i.test(m[2]) });
      }
      return { trace, n };
    }
    function go(autoplay = true) {
      const x = parse();
      if (!x) return;
      player.resize(W, 250 + 24 * x.trace.length);
      player.load(run(x.trace, x.n), { autoplay });
    }
    ui.button(player, "執行", () => go());
    const preset = (t, n, p) => () => { inT.value = t; inN.value = String(n); proto = p; sync(); go(); };
    ui.button(player, "教學例", preset("P0 R x, P1 R x, P0 W x, P2 R x, P1 W x, P0 R x", 3, "MSI"), "ghost");
    ui.button(player, "E 的好處", preset("P0 R x, P0 W x, P1 R x, P1 W x, P0 R x", 2, "MESI"), "ghost");
    ui.button(player, "O 的好處", preset("P0 W x, P1 R x, P2 R x, P1 W x, P0 R x", 3, "MOESI"), "ghost");
    ui.button(player, "生產者／消費者", preset("P1 R x, P0 W x, P1 R x, P0 W x, P1 R x, P0 W x, P1 R x", 2, "Dragon"), "ghost");

    const x = parse();
    player.resize(W, 250 + 24 * x.trace.length);
    const demo = run(x.trace, x.n);
    demo[0].caption = iconHTML("play") + " 按播放看示範：三個核心輪流讀寫 x（MSI）。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  const box = (id, label, x, y, w, h, state, sub) => ({ id, label, shape: "box", x, y, w, h: h || 34, state: state || "default", sub });
  const circ = (id, label, x, y, state, sub) => ({ id, label, shape: "circle", r: 24, x, y, state, sub });
  const dot = (id, x, y) => ({ id, label: "", shape: "circle", r: 3, x, y, state: "muted" });
  const T = (id, x, y, text, anchor, cls) => ({ id, x, y, text, anchor: anchor || "middle", cls });

  // write-invalidate vs write-update：P0 寫 x = 5 時，P1、P2 的副本怎麼處理
  figure("cc-invalidate-update", () => {
    const nodes = [], edges = [], labels = [];
    const panel = (pre, x0, title, upd) => {
      labels.push(T(pre + "t", x0 + 170, 16, title, "middle", "title"));
      for (let i = 0; i < 3; i++) {
        const x = x0 + 60 + i * 110;
        nodes.push(box(pre + "p" + i, "P" + i, x, 52, 56, 26, i === 0 ? "active" : "default"));
        const st = i === 0 ? "active" : upd ? "new" : "removed";
        const lab = i === 0 ? "x = 5" : upd ? "x = 5" : "I（作廢）";
        nodes.push(box(pre + "c" + i, lab, x, 104, 96, 34, st, i === 0 ? (upd ? "Sm" : "M") : upd ? "Sc：拿到新值" : "下次讀要 miss"));
        nodes.push(dot(pre + "d" + i, x, 168));
        edges.push({ from: pre + "p" + i, to: pre + "c" + i, state: i === 0 ? "active" : "default" });
        edges.push({ from: pre + "c" + i, to: pre + "d" + i, state: i === 0 ? "active" : upd ? "new" : "removed" });
      }
      nodes.push(dot(pre + "bl", x0 + 14, 168), dot(pre + "br", x0 + 326, 168));
      edges.push({ from: pre + "bl", to: pre + "br", state: "active" });
      labels.push(T(pre + "bus", x0 + 170, 190, upd ? "BusUpd(x = 5)：帶著新值廣播" : "BusUpgr／BusRdX：只送位址", "middle", "strong"));
      labels.push(T(pre + "n1", x0 + 170, 216, upd ? "P0 每寫一次就要再廣播一次" : "之後 P0 再寫都是 write hit，不上 bus"));
      labels.push(T(pre + "n2", x0 + 170, 236, upd ? "別人下次讀直接 hit" : "別人下次讀要 miss，再從 P0 拿資料"));
    };
    panel("a", 10, "(a) write-invalidate：作廢其他副本", false);
    panel("b", 380, "(b) write-update：更新其他副本", true);
    return { width: 740, height: 250, nodes, edges, labels };
  });

  // MSI 狀態圖
  figure("cc-msi-diagram", () => {
    const nodes = [], edges = [], labels = [];
    labels.push(T("ta", 190, 14, "(a) 自己的處理器發出（PrRd／PrWr）", "middle", "title"));
    nodes.push(circ("aM", "M", 190, 84, "active"));
    labels.push(T("aMs", 190, 44, "PrRd、PrWr：不變"));
    nodes.push(circ("aI", "I", 70, 236, "ghost"));
    nodes.push(circ("aS", "S", 310, 236, "compare", "PrRd：不變"));
    edges.push({ from: "aI", to: "aS", directed: true }, { from: "aI", to: "aM", directed: true }, { from: "aS", to: "aM", directed: true });
    labels.push(T("a1", 190, 222, "PrRd / BusRd"));
    labels.push(T("a2", 116, 158, "PrWr / BusRdX", "end"));
    labels.push(T("a3", 264, 158, "PrWr / BusUpgr", "start"));
    labels.push(T("tb", 590, 14, "(b) 監聽到別人的交易（Bus 事件 / 我的回應）", "middle", "title"));
    nodes.push(circ("bM", "M", 450, 70, "active"));
    nodes.push(circ("bS", "S", 650, 70, "compare", "BusRd：不變"));
    nodes.push(circ("bI", "I", 550, 236, "ghost", "任何 bus 事件：不理會"));
    edges.push({ from: "bM", to: "bS", directed: true }, { from: "bM", to: "bI", directed: true }, { from: "bS", to: "bI", directed: true });
    labels.push(T("b1", 550, 54, "BusRd / Flush"));
    labels.push(T("b2", 492, 160, "BusRdX / Flush", "end"));
    labels.push(T("b3", 610, 150, "BusRdX、BusUpgr", "start"));
    labels.push(T("b4", 610, 168, "/ —", "start"));
    return { width: 760, height: 290, nodes, edges, labels };
  });

  // MESI 狀態圖
  figure("cc-mesi-diagram", () => {
    const nodes = [], edges = [], labels = [];
    labels.push(T("ta", 200, 14, "(a) 自己的處理器發出", "middle", "title"));
    nodes.push(circ("aI", "I", 60, 170, "ghost"));
    nodes.push(circ("aE", "E", 210, 70, "new", "PrRd：不變"));
    nodes.push(circ("aS", "S", 210, 270, "compare", "PrRd：不變"));
    nodes.push(circ("aM", "M", 360, 170, "active"));
    labels.push(T("aMs", 336, 208, "PrRd、PrWr：不變", "start"));
    edges.push({ from: "aI", to: "aE", directed: true }, { from: "aI", to: "aS", directed: true }, { from: "aI", to: "aM", directed: true },
      { from: "aE", to: "aM", directed: true }, { from: "aS", to: "aM", directed: true });
    labels.push(T("a1", 126, 100, "PrRd / BusRd", "end"));
    labels.push(T("a1b", 126, 118, "（沒人共享）", "end"));
    labels.push(T("a2", 126, 232, "PrRd / BusRd", "end"));
    labels.push(T("a2b", 126, 250, "（有人共享）", "end"));
    labels.push(T("a3", 210, 156, "PrWr / BusRdX"));
    labels.push(T("a4", 294, 104, "PrWr / —", "start"));
    labels.push(T("a5", 294, 238, "PrWr / BusUpgr", "start"));
    labels.push(T("tb", 600, 14, "(b) 監聽到別人的交易", "middle", "title"));
    nodes.push(circ("bM", "M", 460, 80, "active"));
    nodes.push(circ("bS", "S", 600, 80, "compare"));
    nodes.push(circ("bE", "E", 740, 80, "new"));
    nodes.push(circ("bI", "I", 600, 270, "ghost"));
    edges.push({ from: "bM", to: "bS", directed: true }, { from: "bE", to: "bS", directed: true }, { from: "bM", to: "bI", directed: true },
      { from: "bE", to: "bI", directed: true }, { from: "bS", to: "bI", directed: true });
    labels.push(T("b1", 530, 60, "BusRd / Flush"));
    labels.push(T("b2", 670, 60, "BusRd / —"));
    labels.push(T("b3", 512, 186, "BusRdX / Flush", "end"));
    labels.push(T("b4", 688, 186, "BusRdX / —", "start"));
    labels.push(T("b5", 608, 160, "BusRdX", "start"));
    labels.push(T("b6", 608, 178, "BusUpgr", "start"));
    labels.push(T("b7", 608, 196, "/ —", "start"));
    return { width: 780, height: 316, nodes, edges, labels };
  });

  // directory：4 個節點，x 的 home 在節點 0
  figure("cc-directory", () => {
    const nodes = [], edges = [], labels = [];
    const pos = [[90, 70], [290, 70], [90, 250], [290, 250]];
    pos.forEach(([x, y], i) => {
      nodes.push(box("p" + i, `P${i} + cache`, x, y - 20, 120, 28, i === 3 ? "active" : i === 1 || i === 2 ? "removed" : "compare",
        i === 0 ? "" : undefined));
      nodes.push(box("m" + i, i === 0 ? "記憶體 + 目錄" : "記憶體 + 目錄", x, y + 16, 120, 28, i === 0 ? "found" : "default"));
      edges.push({ from: "p" + i, to: "m" + i });
    });
    nodes.push(box("net", "互連網路", 190, 160, 90, 30, "default"));
    [0, 1, 2, 3].forEach((i) => edges.push({ from: "m" + i, to: "net" }));
    labels.push(T("home", 90, 20, "x 的 home node", "middle", "strong"));
    // 目錄項
    labels.push(T("dt", 560, 26, "home 上 x 的目錄項（寫入前）", "middle", "title"));
    nodes.push(box("dst", "Shared", 440, 62, 90, 30, "compare", "狀態"));
    [0, 1, 1, 0].forEach((b, i) => nodes.push(box("pb" + i, String(b), 520 + i * 40, 62, 34, 30, b ? "active" : "ghost", "P" + i)));
    labels.push(T("pbn", 700, 62, "presence bits", "start"));
    labels.push(T("st", 440, 130, "P3 寫 x（write miss）的訊息：", "start", "title"));
    const msgs = ["1. P3 → home：寫入請求", "2. home → P1、P2：invalidate（只送 bit = 1 的）", "3. P1、P2 → home：ack", "4. home → P3：資料，目錄改成 Exclusive、只剩 P3"];
    msgs.forEach((m, k) => labels.push(T("ms" + k, 440, 156 + k * 24, m, "start")));
    labels.push(T("res", 440, 266, "寫入後：Exclusive，presence = 0001", "start", "strong"));
    return { width: 800, height: 290, nodes, edges, labels };
  });
})();
