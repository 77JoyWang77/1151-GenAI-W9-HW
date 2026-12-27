/* Amortized Analysis 攤銷分析：三種模式的互動動畫（binary counter、dynamic table、multipop stack）與靜態圖 */
(function () {
  const { Player, Recorder, ui, register, figure, esc, iconHTML } = window.DSViz;

  // 從 code/algorithms/amortized-analysis.c 原封不動取出（.work/build_viz.py）
  const CODE_CNT = [
      "int increment(void) {           /* 回傳這次翻轉了幾個位元（實際成本） */",
      "  int i = 0, flips = 0;",
      "  while (i < K && A[i] == 1) {  /* 尾端連續的 1 全部變 0 */",
      "    A[i] = 0;",
      "    i++; flips++;",
      "  }",
      "  if (i < K) {                  /* 第一個 0 變 1（全 1 時溢位歸零） */",
      "    A[i] = 1;",
      "    flips++;",
      "  }",
      "  return flips;",
      "}",
      "",
      "int decrement(void) {           /* 對稱：尾端連續的 0 全部變 1，第一個 1 變 0 */",
      "  int i = 0, flips = 0;",
      "  while (i < K && A[i] == 0) {",
      "    A[i] = 1;",
      "    i++; flips++;",
      "  }",
      "  if (i < K) {",
      "    A[i] = 0;",
      "    flips++;",
      "  }",
      "  return flips;",
      "}"
  ];
  const CODE_TBL = [
      "int nextSize(int s) {",
      "  if (growMode == 1) return s + (s + 1) / 2;        /* ⌈1.5·s⌉ */",
      "  if (growMode == 2) return s + 4;                  /* 每次只多 4 格 */",
      "  return 2 * s;",
      "}",
      "",
      "int tooEmpty(const Table *T) {",
      "  if (shrinkAtHalf) return 2 * T->num <= T->size;   /* 剩一半就縮：會抖動 */",
      "  return 4 * T->num < T->size;                      /* 不到 1/4 才縮（正確做法） */",
      "}",
      "",
      "void resize(Table *T, int newSize) {",
      "  int *d = malloc(sizeof(int) * newSize);",
      "  for (int i = 0; i < T->num; i++) d[i] = T->data[i];   /* 搬 num 個元素 */",
      "  free(T->data);",
      "  T->data = d;",
      "  T->size = newSize;",
      "}",
      "",
      "int tableInsert(Table *T, int x) {   /* 回傳實際成本：放入 1 + 搬移的元素數 */",
      "  int c = 1;",
      "  if (T->size == 0) {",
      "    resize(T, 1);                    /* 空表：配置 1 格 */",
      "  } else if (T->num == T->size) {    /* 滿了：擴張，舊的 num 個都要搬 */",
      "    c += T->num;",
      "    resize(T, nextSize(T->size));",
      "  }",
      "  T->data[T->num++] = x;",
      "  return c;",
      "}",
      "",
      "int tableDelete(Table *T) {          /* 刪掉最後一個，回傳實際成本 */",
      "  if (T->num == 0) return 0;",
      "  T->num--;",
      "  int c = 1;",
      "  if (T->size > 1 && tooEmpty(T)) {  /* 太空了：容量減半，剩下的 num 個要搬 */",
      "    c += T->num;",
      "    resize(T, T->size / 2);",
      "  }",
      "  return c;",
      "}"
  ];
  const CODE_STK = [
      "void push(int x) {",
      "  S[++top] = x;",
      "  cost += 1;",
      "}",
      "",
      "int pop(void) {",
      "  if (top < 0) return -1;       /* 空 stack：不做事，成本 0 */",
      "  cost += 1;",
      "  return S[top--];",
      "}",
      "",
      "void multipop(int k) {",
      "  while (top >= 0 && k > 0) {   /* 最多彈出 min(k, s) 個 */",
      "    pop();",
      "    k--;",
      "  }",
      "}"
  ];
  // ln("內容", "從哪一行之後找")：用內容找行號，第二個參數用來區分同樣內容出現在不同函式
  const lnIn = (code) => (s, from) => {
    const st = from ? Math.max(0, code.findIndex((l) => l.includes(from))) : 0;
    return code.findIndex((l, i) => i >= st && l.includes(s)) + 1;
  };
  const cn = lnIn(CODE_CNT), tn = lnIn(CODE_TBL), sn = lnIn(CODE_STK);

  const W = 720;
  const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const sgn = (v) => (v >= 0 ? "+ " + fmt(v) : "− " + fmt(-v));
  const delta = (v) => (v >= 0 ? "+" + fmt(v) : "−" + fmt(-v));
  const T = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls, anchor: anchor || "start" });

  // 下拉選單、文字標籤
  function span(player, text) {
    const s = document.createElement("span");
    s.textContent = text;
    player.toolbar.appendChild(s);
    return s;
  }
  function select(player, items, value) {
    const el = document.createElement("select");
    el.className = "vinput";
    items.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; el.appendChild(o); });
    el.value = value;
    player.toolbar.appendChild(el);
    return el;
  }
  function flash(el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }

  // 長條圖：vals[i] = { h: 高度, st, ref: 參考框高度, refSt }；x0..x1、底線 base、可用高度 hMax
  function bars(prefix, vals, o) {
    const { x0, x1, base, hMax, vmax, every } = o;
    const n = Math.max(vals.length, o.slots || 0);
    const step = (x1 - x0) / Math.max(n, 1);
    const bw = Math.max(4, Math.min(26, step - 4));
    const sc = hMax / Math.max(vmax, 1);
    const nodes = [], labels = [];
    vals.forEach((v, i) => {
      const x = x0 + step * (i + 0.5);
      if (v.ref != null) {
        const rh = Math.max(2, v.ref * sc);
        nodes.push({ id: prefix + "r" + i, shape: "box", w: bw + 6, h: rh, x, y: base - rh / 2, state: v.refSt || "muted" });
      }
      const hh = Math.max(2, v.h * sc);
      nodes.push({ id: prefix + "b" + i, shape: "box", w: bw, h: hh, x, y: base - hh / 2, state: v.st || "compare" });
      if (n <= 16 || (i + 1) % (every || 4) === 0 || i === 0) labels.push(T(prefix + "x" + i, x, base + 12, String(i + 1), null, "middle"));
    });
    return { nodes, labels };
  }

  // ===================================================================
  // 模式 1：binary counter
  // ===================================================================
  const KB = 5;                       // 動畫用 5 個位元（0～31）
  function counterFrames(start, ops) {
    const A = []; for (let i = 0; i < KB; i++) A.push((start >> i) & 1);
    const r = new Recorder();
    const hist = [];                  // { c, sum }
    let sum = 0, nInc = 0, overflowed = false;
    const BX = 70, BY = 96, BG = 58;
    const bitX = (i) => BX + (KB - 1 - i) * BG;
    const val = () => A.reduce((s, b, i) => s + (b << i), 0);
    const ones = () => A.reduce((s, b) => s + b, 0);

    function draw(st, cap, line, info) {
      const nodes = [], labels = [];
      labels.push(T("t-bits", BX - 24, 30, "計數器 A[4..0]（左邊是最高位）", "title"));
      for (let i = 0; i < KB; i++) {
        const x = bitX(i);
        nodes.push({ id: "bit" + i, shape: "box", w: 46, h: 40, x, y: BY, label: String(A[i]), state: (st && st[i]) || (A[i] ? "compare" : "default") });
        labels.push(T("ix" + i, x, BY + 34, `A[${i}]`, null, "middle"));
        if (A[i]) nodes.push({ id: "coin" + i, r: 9, x, y: BY - 38, label: "", state: (st && st["c" + i]) || "active" });
      }
      labels.push(T("val", BX - 24, BY + 62, `值 = ${val()}`, "strong"));
      // 右側數字
      const RX = 380;
      (info || []).forEach((s, k) => labels.push(T("inf" + k, RX, 52 + k * 26, s, k === 0 ? "strong" : null)));
      // 長條圖：累計實際成本 vs 2n
      const vmax = Math.max(2 * Math.max(nInc, 1), ...hist.map((h) => h.sum), 4);
      const b = bars("cb", hist.map((h) => ({ h: h.sum, ref: 2 * h.inc, st: h.sum >= 2 * h.inc && h.inc ? "removed" : "compare" })), { x0: 40, x1: W - 20, base: 372, hMax: 150, vmax, slots: Math.max(8, hist.length) });
      nodes.push(...b.nodes); labels.push(...b.labels);
      labels.push(T("t-chart", 40, 198, "長條：前 i 個操作的累計實際成本 Σc（藍）；灰框：2 ×（INCREMENT 次數）", "title"));
      r.push({ nodes, labels, caption: cap, line });
    }

    const b0 = ones();
    draw(null, `起始值 ${start}（二進位 ${A.slice().reverse().join("")}），Φ = 1 的個數 = ${ones()}。每個 1 上放一枚硬幣（橘色），就是 accounting method 存的 credit。按播放開始。`, null,
      ["準備開始", `Φ = ${ones()}`]);
    ops.forEach((op, k) => {
      const before = ones(), v0 = val();
      const st = {};
      let flips = 0, i = 0;
      if (op === "I") {
        while (i < KB && A[i] === 1) { A[i] = 0; st[i] = "removed"; i++; flips++; }
        if (i < KB) { A[i] = 1; st[i] = "new"; st["c" + i] = "new"; flips++; }
        nInc++;
      } else {
        while (i < KB && A[i] === 0) { A[i] = 1; st[i] = "new"; st["c" + i] = "new"; i++; flips++; }
        if (i < KB) { A[i] = 0; st[i] = "removed"; flips++; }
      }
      sum += flips;
      hist.push({ c: flips, sum, inc: nInc });
      const dphi = ones() - before, hat = flips + dphi;
      const name = op === "I" ? "INCREMENT" : "DECREMENT";
      const over = op === "I" && i === KB;
      if (over || (op === "D" && i === KB)) overflowed = true;
      let why;
      if (op === "I") {
        why = over ? `全部是 1，${KB} 個 1 都變 0（溢位歸零），沒有可以變 1 的位元。`
          : (flips === 1 ? `A[0] 是 0，直接變 1，只翻 1 個位元。` : `尾端連續 ${flips - 1} 個 1 都變 0（紅色），它們身上的 ${flips - 1} 枚硬幣剛好付掉這些翻轉；A[${i}] 由 0 變 1（紫色），花 1 元並放上 1 枚新硬幣，所以 INCREMENT 收 2 就夠。`);
      } else {
        why = i === KB ? `全部是 0，${KB} 個 0 都變 1（下溢）。`
          : `尾端連續 ${flips - 1} 個 0 都變 1，A[${i}] 由 1 變 0。新增的 1 沒有人付硬幣，Φ 反而增加 ${dphi}，ĉ = ${hat}：DECREMENT 會讓均攤失效。`;
      }
      const INC = "int increment", DEC = "int decrement";
      const line = op === "I"
        ? (over ? [cn("while (i < K && A[i] == 1)"), cn("A[i] = 0;", INC)] : flips > 1 ? [cn("while (i < K && A[i] == 1)"), cn("A[i] = 0;", INC), cn("A[i] = 1;", INC)] : [cn("A[i] = 1;", INC)])
        : (i === KB ? [cn("while (i < K && A[i] == 0)"), cn("A[i] = 1;", DEC)] : [cn("while (i < K && A[i] == 0)"), cn("A[i] = 1;", DEC), cn("A[i] = 0;", DEC)]);
      const info = [
        `第 ${k + 1} 個操作：${name}（${v0} → ${val()}）`,
        `實際成本 cᵢ = ${flips}（翻轉 ${flips} 個位元）`,
        `Φ = 1 的個數：${before} → ${ones()}（ΔΦ = ${delta(dphi)}）`,
        `ĉᵢ = cᵢ + ΔΦ = ${flips} ${sgn(dphi)} = ${hat}`,
        `累計 Σc = ${sum}，2 × INCREMENT 次數 = ${2 * nInc}`,
      ];
      draw(st, `<b>${name}</b>：${why}`, line, info);
    });
    const allInc = ops.every((o) => o === "I");
    const n = ops.length;
    const tail = allInc
      ? `${n} 次 INCREMENT 共翻轉 ${sum} 個位元，${sum < 2 * n ? "&lt;" : "≥"} 2n = ${2 * n}，平均每次 ${(sum / n).toFixed(2)}。${start ? `起始值不是 0，Φ(D₀) = ${b0}，不能直接說 Σc ≤ 2n；正確的式子是 Σc = Σĉ − Φ(Dₙ) + Φ(D₀)${overflowed ? "" : ` = ${2 * n} − ${ones()} + ${b0} = ${sum}`}。` : "沒有溢位時每次 ĉ 都是 2（溢位那次 ĉ = 0），而 Φ(D₀) = 0，所以 Σc ≤ 2n。"}`
      : `共 ${n} 個操作、翻轉 ${sum} 個位元，平均每次 ${(sum / n).toFixed(2)}。混入 DECREMENT 之後，可以在 01111 ↔ 10000 之間來回，讓每一次都翻 ${KB} 個位元，均攤是 Θ(k) 而不是 O(1)。`;
    const last = r.frames[r.frames.length - 1];
    r.push(Object.assign({}, last, { caption: iconHTML("check-circle") + " " + tail, line: null }));
    return r.frames;
  }

  // ===================================================================
  // 模式 2：dynamic table
  // ===================================================================
  const GROW = { "2": ["×2", (s) => 2 * s], "1.5": ["×1.5", (s) => s + Math.floor((s + 1) / 2)], "+4": ["+4", (s) => s + 4] };
  function tableFrames(ops, grow, half) {
    const r = new Recorder();
    let num = 0, size = 0, gen = 0, uid = 0;
    let data = [];                    // 元素 id
    const hist = [];
    let sum = 0;
    const showPhi = grow === "2" && !half;
    const phi = () => (2 * num >= size ? 2 * num - size : size / 2 - num);
    const TY = 140, NY = 206;
    const slotW = (s) => Math.min(40, (W - 60) / Math.max(s, 1));

    function row(y, s, g, ids, st) {
      const nodes = [];
      const sw = slotW(s), x0 = (W - sw * s) / 2 + sw / 2;
      for (let j = 0; j < s; j++) nodes.push({ id: `s${g}-${j}`, shape: "box", w: sw - 2, h: 34, x: x0 + j * sw, y, state: "ghost" });
      ids.forEach((id, j) => nodes.push({ id, shape: "box", w: sw - 6, h: 28, x: x0 + j * sw, y, label: sw >= 22 ? id.slice(1) : "", state: (st && st[id]) || "default" }));
      return nodes;
    }
    function draw(rows, cap, line, info) {
      const nodes = [], labels = [];
      rows.forEach((rw) => nodes.push(...rw));
      (info || []).forEach((s, k) => labels.push(T("inf" + k, k < 3 ? 24 : 380, 34 + (k % 3) * 24, s, k === 0 ? "strong" : null)));
      const vmax = Math.max(4, ...hist.map((h) => Math.max(h.c, h.hat || 0)));
      const b = bars("tb", hist.map((h) => ({ h: h.c, st: h.resize ? "active" : "compare", ref: showPhi ? h.hat : null })), { x0: 40, x1: W - 20, base: 398, hMax: 120, vmax, slots: Math.max(8, hist.length) });
      nodes.push(...b.nodes); labels.push(...b.labels);
      labels.push(T("t-chart", 40, 256, showPhi ? "長條：每個操作的實際成本 cᵢ（橘色 = 有搬家）；灰框：均攤成本 ĉᵢ" : "長條：每個操作的實際成本 cᵢ（橘色 = 有搬家）", "title"));
      r.push({ nodes, labels, caption: cap, line });
    }
    const stat = () => `num = ${num}，size = ${size}，α = ${size ? (num / size).toFixed(2) : "—"}`;
    const phiTxt = (p0, c) => showPhi ? `Φ：${fmt(p0)} → ${fmt(phi())}，ĉᵢ = ${c} ${sgn(phi() - p0)} = ${fmt(c + phi() - p0)}` : "";

    draw([row(TY, size, gen, data)], `空表（size = 0）。擴張：${GROW[grow][0]}；收縮：${half ? "剩一半就減半（錯誤示範）" : "不到 1/4 才減半"}。${showPhi ? "位能 Φ = 2·num − size（α ≥ 1/2）或 size/2 − num（α &lt; 1/2）。" : "這個設定下不顯示位能，只看實際成本。"}按播放開始。`, null, ["準備開始", stat()]);
    ops.forEach((op, k) => {
      const p0 = phi();
      let c = 1, resized = false;
      const head = `第 ${k + 1} 個操作：${op === "I" ? "INSERT" : "DELETE"}`;
      if (op === "I") {
        const id = "e" + (++uid);
        if (size === 0) {
          size = 1; gen++;
          data.push(id); num++;
          sum += c; hist.push({ c, hat: c + phi() - p0, resize: false });
          draw([row(TY, size, gen, data, { [id]: "new" })], `<b>INSERT ${uid}</b>：表的容量是 0，先配置 1 格再放入，成本 1。`, [tn("resize(T, 1);"), tn("T->data[T->num++] = x;")], [head, stat(), `cᵢ = 1`, phiTxt(p0, 1)]);
          return;
        }
        if (num === size) {
          const ns = GROW[grow][1](size);
          const g0 = gen; gen++;
          draw([row(TY, size, g0, data), row(NY, ns, gen, [])], `<b>INSERT ${uid}</b>：表滿了（num = size = ${size}），配置容量 ${ns} 的新表（${GROW[grow][0]}），接著要把 ${num} 個舊元素搬過去。`, [tn("} else if (T->num == T->size) {"), tn("resize(T, nextSize(T->size));")], [head, stat(), `表滿了：要搬 ${num} 個元素`]);
          c += num; size = ns; resized = true;
          const st = {}; data.forEach((d) => (st[d] = "active"));
          data.push(id); num++; st[id] = "new";
          sum += c; hist.push({ c, hat: c + phi() - p0, resize: true });
          draw([row(NY, size, gen, data, st)], `搬移 ${num - 1} 個元素（橘色），再放入 ${uid}（紫色）：實際成本 cᵢ = 1 + ${num - 1} = ${c}。${showPhi ? `擴張前表是滿的，Φ = 2·${num - 1} − ${size / 2} = ${p0} 正好存了要搬的量，搬完後 Φ 降到 ${phi()}，ĉᵢ 仍是 ${c + phi() - p0}。` : ""}`, [tn("for (int i = 0; i < T->num; i++) d[i] = T->data[i];"), tn("T->data[T->num++] = x;")], [head, stat(), `cᵢ = 1 + ${num - 1}（搬移）= ${c}`, phiTxt(p0, c)]);
          return;
        }
        data.push(id); num++;
        sum += c; hist.push({ c, hat: c + phi() - p0, resize: false });
        draw([row(TY, size, gen, data, { [id]: "new" })], `<b>INSERT ${uid}</b>：還有空位，直接放在第 ${num - 1} 格，成本 1。${showPhi ? `num 加 1 讓 Φ 增加 ${fmt(phi() - p0)}，存起來給之後的搬家。` : ""}`, [tn("T->data[T->num++] = x;")], [head, stat(), `cᵢ = 1`, phiTxt(p0, 1)]);
        return;
      }
      // DELETE
      if (num === 0) {
        hist.push({ c: 0, hat: 0, resize: false });
        draw([row(TY, size, gen, data)], `<b>DELETE</b>：表是空的，什麼都不做（成本 0）。`, [tn("if (T->num == 0) return 0;")], [head, stat(), "cᵢ = 0（空表）"]);
        return;
      }
      const gone = data[data.length - 1];
      draw([row(TY, size, gen, data, { [gone]: "removed" })], `<b>DELETE</b>：刪掉最後一個元素 ${gone.slice(1)}（紅色）。`, [tn("T->num--;")], [head, stat(), "刪除最後一個"]);
      data.pop(); num--;
      const too = half ? 2 * num <= size : 4 * num < size;
      if (size > 1 && too) {
        const ns = Math.floor(size / 2), g0 = gen; gen++;
        c += num; resized = true;
        const st = {}; data.forEach((d) => (st[d] = "active"));
        draw([row(TY, size, g0, data), row(NY, ns, gen, [])], `刪除後 num = ${num}，${half ? `≤ size/2 = ${size / 2}` : `&lt; size/4 = ${size / 4}`}：太空了，配置容量 ${ns} 的新表，要搬 ${num} 個元素。`, [tn("if (T->size > 1 && tooEmpty(T)) {"), half ? tn("if (shrinkAtHalf)") : tn("return 4 * T->num < T->size;")], [head, stat(), `要搬 ${num} 個元素`]);
        size = ns;
        sum += c; hist.push({ c, hat: c + phi() - p0, resize: true });
        draw([row(NY, size, gen, data, st)], `收縮完成：實際成本 cᵢ = 1 + ${num} = ${c}。${half ? `現在 num = ${num}、size = ${size}，${num === size ? "表又是滿的，下一個 INSERT 立刻又要擴張：這就是抖動（thrashing）。" : ""}` : `收縮後 α 回到約 1/2，離下一次擴張或收縮都還很遠。${showPhi ? `Φ 從 ${fmt(p0)} 降到 ${fmt(phi())}，ĉᵢ = ${fmt(c + phi() - p0)}。` : ""}`}`, [tn("resize(T, T->size / 2);")], [head, stat(), `cᵢ = 1 + ${num}（搬移）= ${c}`, phiTxt(p0, c)]);
        return;
      }
      sum += c; hist.push({ c, hat: c + phi() - p0, resize: false });
      draw([row(TY, size, gen, data)], `刪除完成，num = ${num}，${half ? `仍大於 size/2 = ${size / 2}` : `沒有低於 size/4 = ${size / 4}`}，不收縮，成本 1。${showPhi ? `Φ：${fmt(p0)} → ${fmt(phi())}。` : ""}`, [tn("int c = 1;", "int tableDelete")], [head, stat(), "cᵢ = 1", phiTxt(p0, 1)]);
    });
    const n = ops.length;
    const last = r.frames[r.frames.length - 1];
    const maxHat = hist.reduce((m, h) => Math.max(m, h.hat), 0);
    r.push(Object.assign({}, last, {
      caption: iconHTML("check-circle") + ` ${n} 個操作的實際總成本 Σc = ${sum}，平均每個 ${(sum / n).toFixed(2)}。` +
        (showPhi ? `每個操作的 ĉᵢ 最多 ${fmt(maxHat)}（INSERT ≤ 3、DELETE ≤ 2），所以均攤 O(1)。`
          : grow === "+4" ? "每次只多 4 格，大約每 4 次插入就要搬全部元素，n 次插入總成本 Θ(n²/4)，平均成本會隨 n 線性變大。"
          : half ? "剩一半就縮時，在邊界上交替 INSERT / DELETE 會讓每次都搬家，平均成本隨表的大小變大。"
          : "倍率 1.5 仍是常數倍，均攤 O(1)，只是常數比 ×2 大（上界約 4）。"),
      line: null,
    }));
    return r.frames;
  }

  // ===================================================================
  // 模式 3：multipop stack
  // ===================================================================
  const MAXH = 10;
  function stackFrames(ops) {
    const r = new Recorder();
    const S = [];
    let uid = 0, sum = 0, charged = 0;
    const hist = [];
    const SX = 96, SB = 372, EH = 28;
    function draw(st, cap, line, info) {
      const nodes = [], labels = [];
      labels.push(T("t-st", 30, 30, "Stack 與 credit 硬幣", "title"));
      nodes.push({ id: "floor", shape: "box", w: 96, h: 4, x: SX, y: SB + 2, state: "muted" });
      S.forEach((id, j) => {
        const y = SB - EH / 2 - 2 - j * (EH + 4);
        nodes.push({ id, shape: "box", w: 76, h: EH, x: SX, y, label: id.slice(1), state: (st && st[id]) || "default" });
        nodes.push({ id: "c" + id, r: 8, x: SX + 58, y, label: "", state: (st && st["c" + id]) || "active" });
      });
      (info || []).forEach((s, k) => labels.push(T("inf" + k, 250, 34 + k * 24, s, k === 0 ? "strong" : null)));
      const vmax = Math.max(4, ...hist.map((h) => Math.max(h.sum, h.ch)));
      const b = bars("sb", hist.map((h) => ({ h: h.sum, ref: h.ch })), { x0: 250, x1: W - 20, base: 372, hMax: 150, vmax, slots: Math.max(8, hist.length) });
      nodes.push(...b.nodes); labels.push(...b.labels);
      labels.push(T("t-chart", 250, 196, "長條：累計實際成本 Σc（藍）；灰框：累計收費 Σĉ（PUSH 收 2）", "title"));
      r.push({ nodes, labels, caption: cap, line });
    }
    draw(null, "空的 stack。accounting method：PUSH 收 2（1 元付自己、1 元當硬幣放在元素上），POP 與 MULTIPOP 收 0，彈出時用元素身上的硬幣付帳。按播放開始。", null, ["準備開始", "|S| = 0，credit = 0"]);
    ops.forEach((op, k) => {
      const head = `第 ${k + 1} 個操作：${op.t === "P" ? "PUSH" : op.t === "O" ? "POP" : `MULTIPOP(${op.k})`}`;
      if (op.t === "P") {
        const id = "v" + (++uid);
        S.push(id); sum += 1; charged += 2;
        hist.push({ sum, ch: charged });
        draw({ [id]: "new", ["c" + id]: "new" }, `<b>PUSH ${uid}</b>：實際成本 1，收 2，多的 1 元變成新元素旁的硬幣。`, [sn("S[++top] = x;"), sn("cost += 1;")],
          [head, "實際成本 cᵢ = 1，收費 ĉᵢ = 2", `Φ = |S|：${S.length - 1} → ${S.length}，ĉᵢ = 1 + 1 = 2`, `credit = Σĉ − Σc = ${charged - sum}（= |S|）`]);
        return;
      }
      const want = op.t === "O" ? 1 : op.k;
      const m = Math.min(want, S.length);
      if (m === 0) {
        hist.push({ sum, ch: charged });
        draw(null, `<b>${op.t === "O" ? "POP" : `MULTIPOP(${op.k})`}</b>：stack 是空的${op.t === "M" && op.k === 0 ? "（或 k = 0）" : ""}，什麼都不彈出，成本 0。`, op.t === "O" ? [sn("if (top < 0) return -1;")] : [sn("while (top >= 0 && k > 0)")],
          [head, "實際成本 cᵢ = 0", `credit = ${charged - sum}`]);
        return;
      }
      const st = {};
      S.slice(S.length - m).forEach((id) => { st[id] = "removed"; st["c" + id] = "removed"; });
      draw(st, `<b>${op.t === "O" ? "POP" : `MULTIPOP(${op.k})`}</b>：${op.t === "M" ? `stack 有 ${S.length} 個，實際彈出 min(${op.k}, ${S.length}) = ${m} 個` : "彈出頂端 1 個"}（紅色），每個都用自己身上的硬幣付 1 元。`, op.t === "O" ? [sn("return S[top--];")] : [sn("while (top >= 0 && k > 0)"), sn("pop();")],
        [head, `實際成本 cᵢ = ${m}，收費 ĉᵢ = 0`, `Φ = |S|：${S.length} → ${S.length - m}，ĉᵢ = ${m} − ${m} = 0`, "用掉 " + m + " 枚硬幣"]);
      for (let j = 0; j < m; j++) S.pop();
      sum += m;
      hist.push({ sum, ch: charged });
      draw(null, `彈出完成。credit 從 ${charged - sum + m} 降到 ${charged - sum}，仍然等於 |S| = ${S.length}，不會變成負的。`, op.t === "O" ? [sn("return S[top--];")] : [sn("k--;")],
        [head, `實際成本 cᵢ = ${m}，收費 ĉᵢ = 0`, `|S| = ${S.length}`, `credit = Σĉ − Σc = ${charged - sum}`]);
    });
    const n = ops.length, last = r.frames[r.frames.length - 1];
    r.push(Object.assign({}, last, { caption: iconHTML("check-circle") + ` ${n} 個操作：實際總成本 ${sum}，收費總和 ${charged}，${sum <= charged ? "收費一直不少於實際成本" : ""}。每個元素最多被推入一次、彈出一次，所以總成本 ≤ 2 × PUSH 次數 ≤ 2n，均攤 O(1)。`, line: null }));
    return r.frames;
  }

  // ===================================================================
  // 註冊：一個 Player、三種模式
  // ===================================================================
  register("amortized-modes", function (root) {
    const player = new Player(root, {
      title: "Amortized Analysis 攤銷分析",
      width: W, height: 420, code: CODE_CNT, wide: true,
      legend: [["compare", "目前值 / 實際成本"], ["new", "剛變成 1 / 剛加入"], ["removed", "剛清成 0 / 被刪除"], ["active", "硬幣（credit）/ 搬移"], ["muted", "上界或收費"]],
    });
    let mode = "cnt";
    const groups = { cnt: [], tbl: [], stk: [] };
    const add = (g, el) => { groups[g].push(el); return el; };
    const modeBtns = {};
    [["cnt", "模式：計數器"], ["tbl", "模式：動態表"], ["stk", "模式：Multipop"]].forEach(([m, t]) => {
      modeBtns[m] = ui.button(player, t, () => { mode = m; sync(); runDefault(); }, "ghost");
    });
    const bad = (el, msg) => { flash(el); player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false }); };

    // --- counter ---
    add("cnt", span(player, "起始值"));
    const cStart = add("cnt", ui.input(player, { value: "0", width: 56 }));
    add("cnt", span(player, "操作"));
    const cOps = add("cnt", ui.input(player, { value: "16", width: 120, placeholder: "16 或 IIDID" }));
    function runCnt(autoplay = true) {
      player.setCode(CODE_CNT);
      player.resize(W, 420);
      const s = ui.int(cStart, { min: 0, max: 31 });
      if (s === null) return bad(cStart, "起始值請輸入 0～31 的整數（動畫用 5 個位元）。");
      const txt = cOps.value.replace(/\s+/g, "").toUpperCase();
      let ops;
      if (/^\d+$/.test(txt)) {
        const n = +txt;
        if (n < 1 || n > 32) return bad(cOps, "INCREMENT 次數請在 1～32 之間。");
        ops = Array(n).fill("I");
      } else if (/^[ID]+$/.test(txt)) {
        if (txt.length > 32) return bad(cOps, `最多 32 個操作，目前有 ${txt.length} 個。`);
        ops = txt.split("");
      } else return bad(cOps, "操作請輸入次數（例如 16），或由 I（INCREMENT）、D（DECREMENT）組成的字串（例如 IDIDID）。");
      player.load(counterFrames(s, ops), { autoplay });
    }
    add("cnt", ui.button(player, "執行", () => runCnt()));
    [["16 次 INC", "0", "16"], ["32 次（含溢位）", "0", "32"], ["從 15 交替 I/D", "15", "IDIDIDIDID"]].forEach(([t, a, b]) =>
      add("cnt", ui.button(player, t, () => { cStart.value = a; cOps.value = b; runCnt(); }, "ghost")));

    // --- table ---
    add("tbl", span(player, "操作"));
    const tOps = add("tbl", ui.input(player, { value: "17", width: 140, placeholder: "17 或 I8 D3" }));
    add("tbl", span(player, "擴張"));
    const tGrow = add("tbl", select(player, [["2", "×2"], ["1.5", "×1.5"], ["+4", "+4（錯誤示範）"]], "2"));
    add("tbl", span(player, "收縮"));
    const tShr = add("tbl", select(player, [["q", "不到 1/4 才減半"], ["h", "剩一半就減半（錯誤示範）"]], "q"));
    function runTbl(autoplay = true) {
      player.setCode(CODE_TBL);
      player.resize(W, 420);
      const txt = tOps.value.replace(/\s+/g, "").toUpperCase();
      let ops = [];
      if (/^\d+$/.test(txt)) {
        const n = +txt;
        if (n < 1 || n > 32) return bad(tOps, "INSERT 次數請在 1～32 之間。");
        ops = Array(n).fill("I");
      } else if (/^([ID]\d{0,2})+$/.test(txt)) {
        txt.replace(/([ID])(\d{0,2})/g, (_, c, d) => { for (let i = 0; i < (d === "" ? 1 : +d); i++) ops.push(c); });
        if (!ops.length) return bad(tOps, "至少要有一個操作。");
        if (ops.length > 32) return bad(tOps, `最多 32 個操作，目前展開後有 ${ops.length} 個。`);
      } else return bad(tOps, "操作請輸入次數（例如 17），或由 I（INSERT）、D（DELETE）組成，字母後可接重複次數（例如 I8 D3 或 IIDID）。");
      player.load(tableFrames(ops, tGrow.value, tShr.value === "h"), { autoplay });
    }
    add("tbl", ui.button(player, "執行", () => runTbl()));
    [["17 次插入", "17", "2", "q"], ["插 9 再刪 7", "I9 D7", "2", "q"], ["抖動示範", "I8 IDIDIDID", "2", "h"], ["同序列 1/4 規則", "I8 IDIDIDID", "2", "q"], ["×1.5", "20", "1.5", "q"], ["+4 擴張", "24", "+4", "q"]].forEach(([t, a, g, h]) =>
      add("tbl", ui.button(player, t, () => { tOps.value = a; tGrow.value = g; tShr.value = h; runTbl(); }, "ghost")));

    // --- stack ---
    add("stk", span(player, "操作"));
    const sOps = add("stk", ui.input(player, { value: "P*4 O M2 P*3 M10", width: 170, placeholder: "P*4 O M2" }));
    function runStk(autoplay = true) {
      player.setCode(CODE_STK);
      player.resize(W, 400);
      const toks = sOps.value.trim().split(/\s+/).filter(Boolean);
      if (!toks.length) return bad(sOps, "請輸入操作：P = PUSH、O = POP、Mk = MULTIPOP(k)，後面加 *n 代表重複 n 次（例如 P*4 O M2）。");
      const ops = [];
      for (const t of toks) {
        const m = /^(P|O|M(\d{1,2}))(?:\*(\d{1,2}))?$/i.exec(t);
        if (!m) return bad(sOps, `「${esc(t)}」看不懂：P = PUSH、O = POP、Mk = MULTIPOP(k)（k 為 0～99），可加 *n 重複（例如 P*4）。`);
        const rep = m[3] === undefined ? 1 : +m[3];
        const c = m[1][0].toUpperCase();
        for (let i = 0; i < rep; i++) ops.push(c === "M" ? { t: "M", k: +m[2] } : { t: c });
      }
      if (ops.length > 20) return bad(sOps, `最多 20 個操作，目前展開後有 ${ops.length} 個。`);
      let h = 0;
      for (const o of ops) { if (o.t === "P") h++; else h = Math.max(0, h - (o.t === "O" ? 1 : o.k)); if (h > MAXH) return bad(sOps, `stack 最多畫 ${MAXH} 個元素，這串操作會讓它超過 ${MAXH} 個。`); }
      player.load(stackFrames(ops), { autoplay });
    }
    add("stk", ui.button(player, "執行", () => runStk()));
    [["頁面例子", "P*4 O M2 P*3 M10"], ["空 stack 彈出", "O M3 P*2 M5"], ["推滿再一次清空", "P*10 M10"]].forEach(([t, a]) =>
      add("stk", ui.button(player, t, () => { sOps.value = a; runStk(); }, "ghost")));

    [cOps, cStart, tOps, sOps].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && runDefault()));
    function sync() {
      Object.keys(groups).forEach((g) => groups[g].forEach((el) => (el.hidden = g !== mode)));
      Object.keys(modeBtns).forEach((m) => (modeBtns[m].className = "vop " + (m === mode ? "primary" : "ghost")));
    }
    function runDefault(autoplay = true) { ({ cnt: runCnt, tbl: runTbl, stk: runStk })[mode](autoplay); }
    sync();
    runCnt(false);
    const demo = player.frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：5-bit 計數器從 0 做 16 次 INCREMENT，每個 1 上放一枚硬幣，下方長條是累計成本，一直在 2n 的灰框底下。上方三個「模式」按鈕切換計數器、動態表、Multipop Stack 三個例子。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  // 圖 1：倍增動態表 17 次插入的實際成本 vs 均攤 3
  figure("amortized-table-costs", () => {
    const vals = [];
    let num = 0, size = 0;
    for (let i = 1; i <= 17; i++) {
      let c = 1;
      if (size === 0) size = 1; else if (num === size) { c += num; size *= 2; }
      num++;
      vals.push({ h: c, st: c > 1 ? "active" : "compare", ref: 3 });
    }
    const b = bars("f1", vals, { x0: 50, x1: 690, base: 250, hMax: 190, vmax: 17 });
    const labels = b.labels.concat([
      T("f1t", 50, 22, "第 i 次插入的實際成本 cᵢ（灰框高度 = 3）", "title"),
      T("f1a", 645, 70, "第 17 次：搬 16 個 + 放入 1 = 17", "warn", "end"),
      T("f1b", 690, 285, "17 次合計 48 ≤ 3 × 17 = 51", "strong", "end"),
      T("f1c", 20, 262, "i =", null, "start"),
    ]);
    b.labels.forEach((l) => (l.y = 262));
    return { width: 720, height: 300, nodes: b.nodes, labels };
  });

  // 圖 2：counter 01011 → 01100，硬幣付掉翻轉
  figure("amortized-counter-coins", () => {
    const nodes = [], labels = [];
    const draw = (pre, x0, bits, st, title) => {
      labels.push(T(pre + "t", x0 + 116, 24, title, "title", "middle"));
      bits.forEach((b, j) => {
        const x = x0 + j * 58, i = 4 - j;
        nodes.push({ id: pre + j, shape: "box", w: 46, h: 40, x, y: 110, label: String(b), state: st[j] || (b ? "compare" : "default") });
        labels.push(T(pre + "i" + j, x, 144, `A[${i}]`, null, "middle"));
        if (b) nodes.push({ id: pre + "c" + j, r: 9, x, y: 70, state: st["c" + j] || "active" });
      });
    };
    draw("a", 40, [0, 1, 0, 1, 1], { 3: "removed", 4: "removed", c3: "removed", c4: "removed", 2: "compare" }, "(a) INCREMENT 前：01011 = 11");
    draw("b", 400, [0, 1, 1, 0, 0], { 2: "new", c2: "new", 3: "removed", 4: "removed" }, "(b) INCREMENT 後：01100 = 12");
    labels.push(T("m1", 360, 110, "→", "strong", "middle"));
    labels.push(T("n1", 40, 186, "紅色的兩個 1 變 0：用它們身上的 2 枚硬幣付翻轉", null, "start"));
    labels.push(T("n2", 40, 210, "A[2] 由 0 變 1：收 2 元，1 元付翻轉、1 元變成新硬幣（紫色）", null, "start"));
    labels.push(T("n3", 40, 234, "實際成本 3，Φ 從 3 降到 2：ĉ = 3 + (2 − 3) = 2", "strong", "start"));
    return { width: 720, height: 256, nodes, labels };
  });

  // 圖 3：收縮門檻 1/2 vs 1/4 的抖動對照
  figure("amortized-thrashing", () => {
    const run = (half) => {
      let num = 0, size = 0; const cs = [];
      const ins = () => { let c = 1; if (size === 0) size = 1; else if (num === size) { c += num; size *= 2; } num++; return c; };
      const del = () => { num--; let c = 1; const too = half ? 2 * num <= size : 4 * num < size; if (size > 1 && too) { c += num; size /= 2; } return c; };
      for (let i = 0; i < 8; i++) ins();
      for (let i = 0; i < 6; i++) { cs.push(ins()); cs.push(del()); }
      return cs;
    };
    const a = bars("ta", run(true).map((c) => ({ h: c, st: c > 1 ? "removed" : "compare" })), { x0: 60, x1: 360, base: 200, hMax: 130, vmax: 9 });
    const b = bars("tb", run(false).map((c) => ({ h: c, st: c > 1 ? "active" : "compare" })), { x0: 400, x1: 700, base: 200, hMax: 130, vmax: 9 });
    const labels = a.labels.concat(b.labels, [
      T("h1", 210, 26, "(a) 剩一半就減半", "title", "middle"),
      T("h2", 550, 26, "(b) 不到 1/4 才減半", "title", "middle"),
      T("s1", 210, 236, "12 次全部成本 9，合計 108", "warn", "middle"),
      T("s2", 550, 236, "只有第 1 次擴張成本 9，合計 20", "ok", "middle"),
      T("s3", 380, 262, "表先插滿 8 個（size 8），之後交替 INSERT、DELETE 各 6 次；長條是每次的實際成本", null, "middle"),
    ]);
    return { width: 760, height: 280, nodes: a.nodes.concat(b.nodes), labels };
  });
})();
