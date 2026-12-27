/* =====================================================================
   Two's Complement and Overflow（二補數與溢位）主題的視覺化
   - twos-convert : 十進位 → sign-magnitude、one's complement、two's complement；
                    或輸入 0b… 位元，看同一串位元在四種解讀下各是多少
   - twos-add     : n 位元（4～8）二補數加減法，逐位做全加器，
                    最後判斷 CarryOut（無號溢位／借位）與 Overflow（有號溢位）
   - 靜態圖：4 位元 16 種 pattern 的四種解讀、數字輪、符號延伸、32 位元 ALU 的 Set／Less
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // @@CODE-BEGIN（由 .work/build.py 從 code/computer-organization/twos-complement-overflow.c 原封不動抽出）
  const CODE_ENC = [
    "unsigned toSignMag(int x, int n) {",
    "  unsigned mag = (unsigned)(x < 0 ? -x : x);           /* 先取絕對值 */",
    "  return x < 0 ? (1u << (n - 1)) | mag : mag;          /* 負數：最高位放 1 */",
    "}",
    "",
    "unsigned toOnes(int x, int n) {",
    "  unsigned mask = (1u << n) - 1;",
    "  return x < 0 ? ~(unsigned)(-x) & mask : (unsigned)x; /* 負數：|x| 每一位取反 */",
    "}",
    "",
    "unsigned toTwos(int x, int n) {",
    "  unsigned mask = (1u << n) - 1;",
    "  return x < 0 ? (~(unsigned)(-x) + 1) & mask : (unsigned)x; /* 取反再加 1 */",
    "}"
  ];
  const CODE_DEC = [
    "int fromSignMag(unsigned u, int n) {",
    "  int mag = (int)(u & ((1u << (n - 1)) - 1));          /* 去掉符號位，剩下的是絕對值 */",
    "  return (u >> (n - 1)) & 1u ? -mag : mag;",
    "}",
    "",
    "int fromOnes(unsigned u, int n) {",
    "  unsigned mask = (1u << n) - 1;",
    "  return (u >> (n - 1)) & 1u ? -(int)(~u & mask) : (int)u; /* 負數：取反得到絕對值 */",
    "}",
    "",
    "int fromTwos(unsigned u, int n) {",
    "  return (u >> (n - 1)) & 1u ? (int)u - (1 << n) : (int)u; /* MSB 的權重是 -2^(n-1) */",
    "}"
  ];
  const CODE_ADD = [
    "typedef struct { unsigned sum, carry, overflow; } AddResult;",
    "",
    "AddResult addSub(unsigned a, unsigned b, int sub, int n) {",
    "  AddResult r = {0, 0, 0};",
    "  unsigned c = (unsigned)sub;                          /* 減法：CarryIn = 1（+1） */",
    "  unsigned cinMsb = 0;",
    "  for (int i = 0; i < n; i++) {",
    "    unsigned ai = (a >> i) & 1u;",
    "    unsigned bi = ((b >> i) & 1u) ^ (unsigned)sub;     /* 減法：B 每一位反相 */",
    "    if (i == n - 1) cinMsb = c;                        /* 記下進入最高位的進位 */",
    "    unsigned s = ai ^ bi ^ c;                          /* 全加器的和 */",
    "    c = (ai & bi) | (ai & c) | (bi & c);               /* 全加器的進位 */",
    "    r.sum |= s << i;",
    "  }",
    "  r.carry = c;                                         /* 最高位送出的 CarryOut */",
    "  r.overflow = cinMsb ^ c;                             /* 有號溢位：C_in XOR C_out */",
    "  return r;",
    "}"
  ];
  // @@CODE-END

  const ln = (code, s) => code.findIndex((l) => l.includes(s)) + 1;
  const M = (v) => (v < 0 ? "−" + -v : String(v));               // 負號用 U+2212
  const P = (v) => (v < 0 ? "(" + M(v) + ")" : String(v));     // 負數加括號
  const bitsStr = (u, n) => u.toString(2).padStart(n, "0");
  const mask = (n) => (1 << n) - 1;
  const toSM = (x, n) => (x < 0 ? (1 << (n - 1)) | -x : x);
  const toOnes = (x, n) => (x < 0 ? ~-x & mask(n) : x);
  const toTwos = (x, n) => (x < 0 ? (~-x + 1) & mask(n) : x);
  const fromSM = (u, n) => { const m = u & mask(n - 1); return (u >> (n - 1)) & 1 ? -m : m; };
  const fromOnes = (u, n) => ((u >> (n - 1)) & 1 ? -(~u & mask(n)) : u);
  const fromTwos = (u, n) => ((u >> (n - 1)) & 1 ? u - (1 << n) : u);
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
  const errFrame = (msg) => [{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }];

  // 讀一個輸入：十進位整數或 0b 開頭的位元；回傳 { u（n 位元 pattern）, text } 或 { err }
  function parseOperand(s, n, lo, hi, name) {
    s = s.trim().replace(/[−–]/g, "-").replace(/\s+/g, "");
    if (s === "") return { err: `${name} 是空的，請輸入整數（例如 5、-3）或 0b 開頭的位元。` };
    if (/^0b[01]+$/i.test(s)) {
      const b = s.slice(2);
      if (b.length > n) return { err: `${name} = ${esc(s)} 有 ${b.length} 位，超過目前的 ${n} 位元。` };
      return { u: parseInt(b, 2), bin: true, pad: n - b.length };
    }
    if (!/^-?\d+$/.test(s)) return { err: `${name} = 「${esc(s)}」不是整數，也不是 0b 開頭的位元。` };
    const v = Number(s);
    if (v < lo || v > hi) return { err: `${name} = ${M(v)} 超出範圍：${n} 位元只能輸入 ${M(lo)}～${hi}。` };
    return { u: v & mask(n), v, bin: false };
  }

  // =================================================================
  // 靜態圖 1：4 位元 16 種 pattern 在四種解讀下的值
  // =================================================================
  figure("twos-complement-overflow-readings", () => {
    const nodes = [], labels = [];
    const X0 = 172, P = 39;
    const rows = [
      ["無號 unsigned", (u) => u],
      ["Sign-magnitude", (u) => fromSM(u, 4)],
      ["One's complement", (u) => fromOnes(u, 4)],
      ["Two's complement", (u) => fromTwos(u, 4)],
    ];
    labels.push({ id: "hd", x: 16, y: 30, text: "pattern", cls: "title", anchor: "start" });
    for (let u = 0; u < 16; u++) labels.push({ id: "p" + u, x: X0 + u * P, y: 30, text: bitsStr(u, 4) });
    rows.forEach(([name, f], r) => {
      const y = 72 + r * 46;
      labels.push({ id: "r" + r, x: 16, y, text: name, anchor: "start" });
      for (let u = 0; u < 16; u++) {
        const v = f(u);
        let state = "default", label = M(v);
        if (r === 1 && u === 8) { label = "−0"; state = "active"; }
        if (r === 2 && u === 15) { label = "−0"; state = "active"; }
        if (r > 0 && u === 0) state = "found";
        if (r === 3 && u === 8) state = "new";
        if (r === 0) state = "muted";
        nodes.push({ id: `c${r}-${u}`, label, x: X0 + u * P, y, shape: "box", w: 35, h: 32, state });
      }
    });
    labels.push({ id: "n1", x: 16, y: 262, text: "橘色：多出來的 −0（sign-magnitude、one's complement 各有兩個 0）", anchor: "start" });
    labels.push({ id: "n2", x: 16, y: 286, text: "紫色：二補數的 1000 = −8，沒有對應的 +8，所以範圍是 −8～7", anchor: "start" });
    return { width: 800, height: 306, nodes, labels };
  });

  // =================================================================
  // 靜態圖 2：4 位元的數字輪
  // =================================================================
  figure("twos-complement-overflow-wheel", () => {
    const nodes = [], edges = [], labels = [];
    const cx = 330, cy = 250, R = 170;
    const pos = (u, r) => {
      const t = -Math.PI / 2 + (u / 16) * 2 * Math.PI;
      return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
    };
    for (let u = 0; u < 16; u++) {
      const p = pos(u, R);
      const st = u === 7 || u === 8 ? "removed" : u === 15 || u === 0 ? "active" : "default";
      nodes.push({ id: "w" + u, label: bitsStr(u, 4), x: p.x, y: p.y, shape: "box", w: 48, h: 28, state: st });
      const o = pos(u, R + 48), i = pos(u, R - 46);
      labels.push({ id: "s" + u, x: o.x, y: o.y, text: M(fromTwos(u, 4)), cls: "strong" });
      labels.push({ id: "u" + u, x: i.x, y: i.y, text: String(u) });
    }
    for (let u = 0; u < 16; u++) {
      const v = (u + 1) % 16;
      edges.push({ from: "w" + u, to: "w" + v, directed: true, state: u === 7 ? "removed" : u === 15 ? "active" : "default" });
    }
    labels.push({ id: "t1", x: cx, y: cy - 14, text: "外圈：二補數的值", cls: "title" });
    labels.push({ id: "t2", x: cx, y: cy + 10, text: "內圈：無號的值", cls: "title" });
    labels.push({ id: "t3", x: cx, y: cy + 34, text: "箭頭方向 = 加 1", cls: "title" });
    labels.push({ id: "top", x: 16, y: 500, text: "橘色 1111 → 0000：無號數繞回（15 + 1 = 0，CarryOut = 1）", anchor: "start" });
    labels.push({ id: "bot", x: 16, y: 524, text: "紅色 0111 → 1000：有號數繞回（7 + 1 = −8，Overflow）", cls: "warn", anchor: "start" });
    return { width: 660, height: 540, nodes, edges, labels };
  });

  // =================================================================
  // 靜態圖 3：符號延伸與零延伸
  // =================================================================
  figure("twos-complement-overflow-extension", () => {
    const nodes = [], labels = [];
    const X0 = 200, P = 44;
    const row = (id, y, pattern, from, stOf, name, val, cls) => {
      labels.push({ id: id + "n", x: 16, y, text: name, anchor: "start" });
      for (let c = 0; c < 8; c++) {
        if (c < from) continue;
        nodes.push({ id: `${id}${c}`, label: pattern[c - from], x: X0 + c * P, y, shape: "box", w: 38, h: 34, state: stOf(c) });
      }
      labels.push({ id: id + "v", x: X0 + 8 * P, y, text: val, cls: cls || "strong", anchor: "start" });
    };
    row("a", 46, "1010", 4, (c) => (c === 4 ? "active" : "default"), "原本 4 位元", "= −6");
    row("b", 106, "11111010", 0, (c) => (c < 4 ? "new" : c === 4 ? "active" : "default"), "符號延伸 → 8 位元", "= −6 數值不變", "ok");
    row("c", 166, "00001010", 0, (c) => (c < 4 ? "removed" : "default"), "零延伸 → 8 位元", "= +10 變成正數", "warn");
    labels.push({ id: "k", x: 16, y: 214, text: "紫色：複製原本的符號位元（橘色）；紅色：補 0，有號負數會被改掉", anchor: "start" });
    return { width: 720, height: 234, nodes, labels };
  });

  // =================================================================
  // 靜態圖 4：32 位元漣波 ALU 的 CarryIn、Set、Less、Overflow
  // =================================================================
  figure("twos-complement-overflow-alu", () => {
    const nodes = [], edges = [], labels = [];
    const X = 300, ys = [100, 170, 240, 330];
    const names = ["ALU0", "ALU1", "ALU2", "ALU31"];
    nodes.push({ id: "binv", label: "Binvert", x: X, y: 34, shape: "box", w: 110, h: 30, state: "active" });
    names.forEach((nm, k) => {
      nodes.push({ id: nm, label: nm, x: X, y: ys[k], shape: "box", w: 120, h: 44, state: k === 3 ? "compare" : "default" });
      const i = k === 3 ? 31 : k;
      labels.push({ id: "in" + k, x: X - 78, y: ys[k], text: `a${i}, b${i}`, anchor: "end" });
      labels.push({ id: "out" + k, x: 560, y: ys[k], text: `Result${i}`, anchor: "start" });
      if (k > 0) labels.push({ id: "less" + k, x: X + 70, y: ys[k] - 12, text: "Less = 0", anchor: "start" });
    });
    labels.push({ id: "dots", x: X, y: 287, text: "⋮", cls: "strong" });
    edges.push({ from: "binv", to: "ALU0", directed: true, state: "active" });
    labels.push({ id: "cin", x: X + 10, y: 67, text: "CarryIn0 = Binvert（減法的 +1）", anchor: "start" });
    edges.push({ from: "ALU0", to: "ALU1", directed: true });
    edges.push({ from: "ALU1", to: "ALU2", directed: true });
    labels.push({ id: "cc", x: X - 10, y: 205, text: "CarryOut → CarryIn", anchor: "end" });
    nodes.push({ id: "j1", label: "", x: 500, y: 330, shape: "circle", r: 3, state: "found" });
    nodes.push({ id: "j2", label: "", x: 500, y: 100, shape: "circle", r: 3, state: "found" });
    edges.push({ from: "ALU31", to: "j1", state: "found" });
    edges.push({ from: "j1", to: "j2", state: "found" });
    edges.push({ from: "j2", to: "ALU0", directed: true, state: "found" });
    labels.push({ id: "set", x: 420, y: 346, text: "Set（加法器的和）", cls: "ok" });
    labels.push({ id: "l0", x: 420, y: 86, text: "Less0", cls: "ok" });
    nodes.push({ id: "ovf", label: "Overflow", x: X, y: 404, shape: "box", w: 120, h: 30, state: "removed" });
    edges.push({ from: "ALU31", to: "ovf", directed: true, state: "removed" });
    labels.push({ id: "ov", x: X + 70, y: 372, text: "C_in ⊕ C_out（只有最高位有）", anchor: "start" });
    return { width: 680, height: 430, nodes, edges, labels };
  });

  // =================================================================
  // 動畫一：表示法轉換
  // =================================================================
  const CW = 740, CX0 = 236, CP = 44;
  const ROWY = [92, 152, 212, 272];
  function convertFrames(input, n) {
    const r = new Recorder();
    const rows = [{}, {}, {}, {}];        // 每列：{ name, bits（數字 pattern 或 null）, st: [] , val, valCls }
    const hi = (1 << (n - 1)) - 1;
    let weights = null;
    const draw = (caption, line) => {
      const nodes = [], labels = [];
      labels.push({ id: "ttl", x: 16, y: 26, text: `${n} 位元`, cls: "title", anchor: "start" });
      if (weights) for (let i = 0; i < n; i++) labels.push({ id: "w" + i, x: CX0 + (n - 1 - i) * CP, y: 52, text: weights[i] });
      rows.forEach((R, k) => {
        if (!R.name) return;
        labels.push({ id: "rn" + k, x: 16, y: ROWY[k], text: R.name, anchor: "start" });
        if (R.bits != null) {
          for (let i = 0; i < n; i++) {
            nodes.push({ id: `b${k}-${i}`, label: String((R.bits >> i) & 1), x: CX0 + (n - 1 - i) * CP, y: ROWY[k], shape: "box", w: 38, h: 34, state: (R.st && R.st[i]) || "default" });
          }
        }
        if (R.val) labels.push({ id: "rv" + k, x: CX0 + n * CP - 4, y: ROWY[k], text: R.val, cls: R.valCls || "strong", anchor: "start" });
      });
      r.push({ nodes, labels, edges: [], caption, line });
    };
    const fill = (st, u, prev) => { const a = []; for (let i = 0; i < n; i++) a[i] = prev != null && ((prev >> i) & 1) !== ((u >> i) & 1) ? "new" : st; return a; };
    const allSt = (R, s) => { R.st = Array(n).fill(s); };

    if (!input.bin) {
      // ---------- 十進位 → 三種表示法 ----------
      const x = input.v, a = Math.abs(x), neg = x < 0;
      const lnE = (s) => ln(CODE_ENC, s);
      const smOK = a <= hi;
      rows[0] = { name: `|x| = ${a}`, bits: a & mask(n), st: Array(n).fill("compare"), val: `= ${a}` };
      draw(`把 x = ${M(x)} 轉成 ${n} 位元的三種表示法，共同的起點是 |x|：${a} 化成二進位 = ${bitsStr(a, n)}${a > hi ? `。它需要用到第 ${n - 1} 位（最高位），sign-magnitude 和 one's complement 都沒有位置放符號了` : "，最高位是 0，留給符號位元"}。`, lnE("unsigned mag = (unsigned)(x < 0"));
      // sign-magnitude
      if (smOK) {
        const sm = toSM(x, n);
        rows[1] = { name: "Sign-magnitude", bits: sm, st: fill("default", sm, a), val: `= ${M(x)}` };
        rows[1].st[n - 1] = "active";
        draw(neg ? `<b>Sign-magnitude</b>：最高位放符號 1，其餘 ${n - 1} 位照抄 |x|。結果 ${bitsStr(sm, n)}。` : `<b>Sign-magnitude</b>：正數最高位是 0，其餘照抄，結果就是 ${bitsStr(sm, n)}。`, lnE("return x < 0 ? (1u << (n - 1)) | mag : mag;"));
      } else {
        rows[1] = { name: "Sign-magnitude", bits: null, val: "無法表示", valCls: "warn" };
        draw(`<b>Sign-magnitude</b> 的範圍只有 ${M(-hi)}～${hi}（有 +0、−0 兩個 0，少了一個數），${M(x)} 放不下。`, lnE("return x < 0 ? (1u << (n - 1)) | mag : mag;"));
      }
      // one's complement
      if (smOK) {
        const o = toOnes(x, n);
        rows[2] = { name: "One's complement", bits: o, st: fill("default", o, a), val: `= ${M(x)}` };
        rows[2].st[n - 1] = neg ? "new" : "active";
        draw(neg ? `<b>One's complement</b>：把 |x| = ${bitsStr(a, n)} <b>每一位取反</b>（紫色是改變的位元），得到 ${bitsStr(o, n)}。最高位自然變成 1。` : `<b>One's complement</b>：正數不用取反，和 |x| 一樣。`, lnE("return x < 0 ? ~(unsigned)(-x) & mask : (unsigned)x;"));
      } else {
        rows[2] = { name: "One's complement", bits: null, val: "無法表示", valCls: "warn" };
        draw(`<b>One's complement</b> 的範圍也是 ${M(-hi)}～${hi}（11…1 是 −0），${M(x)} 放不下。`, lnE("return x < 0 ? ~(unsigned)(-x) & mask : (unsigned)x;"));
      }
      // two's complement
      const t = toTwos(x, n), oc = ~a & mask(n);
      if (neg) {
        rows[3] = { name: "Two's complement", bits: t, st: fill("default", t, oc), val: `= ${M(x)}` };
        const k = (() => { let i = 0; while (i < n && !((a >> i) & 1)) i++; return i; })();
        draw(`<b>Two's complement</b>：取反（${bitsStr(oc, n)}）再 <b>+1</b>：從最右邊往左，1 變 0 繼續進位，遇到第一個 0 變 1 就停（紫色是 +1 改到的位元），得到 ${bitsStr(t, n)}。捷徑：|x| 從右數到第一個 1（第 ${k} 位）照抄，左邊全部取反。`, lnE("return x < 0 ? (~(unsigned)(-x) + 1) & mask : (unsigned)x;"));
      } else {
        rows[3] = { name: "Two's complement", bits: t, st: Array(n).fill("default"), val: `= ${M(x)}` };
        rows[3].st[n - 1] = "active";
        draw(`<b>Two's complement</b>：正數一樣直接用 |x|。<b>三種表示法對正數完全相同</b>，差別只在負數。`, lnE("return x < 0 ? (~(unsigned)(-x) + 1) & mask : (unsigned)x;"));
      }
      // 總結
      rows.forEach((R, k) => { if (R.bits != null) allSt(R, k === 0 ? "muted" : "found"); });
      weights = null;
      const cap = !smOK
        ? `完成：${M(x)} = −2<sup>${n - 1}</sup> 只有 <b>two's complement</b> 表示得出來（${bitsStr(t, n)}），它取負還是自己，這就是二補數範圍 ${M(-hi - 1)}～${hi} 不對稱的原因。`
        : neg
          ? `完成：${M(x)} 的三種表示是 SM ${bitsStr(toSM(x, n), n)}、1's ${bitsStr(toOnes(x, n), n)}、2's ${bitsStr(t, n)}。2's = 1's + 1，兩者只差在 +1。`
          : `完成：正數 ${x} 三種表示都是 ${bitsStr(t, n)}。`;
      draw(cap, null);
      return { frames: r.frames, code: CODE_ENC };
    }

    // ---------- 一串位元 → 四種解讀 ----------
    const u = input.u, sgn = (u >> (n - 1)) & 1;
    const lnD = (s) => ln(CODE_DEC, s);
    rows[0] = { name: "無號 unsigned", bits: u, st: Array(n).fill("compare") };
    draw(`同一串 ${n} 位元 <b>${bitsStr(u, n)}</b>${input.pad ? `（前面補了 ${input.pad} 個 0）` : ""}，用四種規則解讀會得到不同的值。最高位 = ${sgn}${sgn ? "，有號的三種解讀都是負數" : "，有號的三種解讀都是正數、而且相同"}。`, null);
    const terms = []; for (let i = n - 1; i >= 0; i--) if ((u >> i) & 1) terms.push(i);
    weights = []; for (let i = 0; i < n; i++) weights[i] = String(1 << i);
    rows[0].val = `= ${u}`;
    draw(`<b>無號</b>：每一位的權重是 2<sup>i</sup>（上面一排），全部加起來：${terms.length ? terms.map((i) => 1 << i).join(" + ") : "0"} = <b>${u}</b>。`, null);
    const sm = fromSM(u, n), mag = u & mask(n - 1);
    rows[1] = { name: "Sign-magnitude", bits: u, st: Array(n).fill("default"), val: sgn && !mag ? "= −0" : `= ${M(sm)}` };
    rows[1].st[n - 1] = "active";
    draw(`<b>Sign-magnitude</b>：最高位只是符號，其餘 ${n - 1} 位 ${bitsStr(mag, n - 1)} = ${mag} 是絕對值 → <b>${sgn && !mag ? "−0" : M(sm)}</b>${sgn && !mag ? "（負零）" : ""}。`, lnD("int mag = (int)(u & ((1u << (n - 1)) - 1));"));
    const on = fromOnes(u, n), inv = ~u & mask(n);
    rows[2] = { name: "One's complement", bits: u, st: Array(n).fill("default"), val: sgn && inv === 0 ? "= −0" : `= ${M(on)}` };
    rows[2].st[n - 1] = "active";
    draw(sgn ? `<b>One's complement</b>：最高位是 1 → 負數，<b>整串取反</b> ${bitsStr(inv, n)} = ${inv} 就是絕對值 → <b>${inv === 0 ? "−0" : M(on)}</b>${inv === 0 ? "（全 1 是負零）" : ""}。` : `<b>One's complement</b>：最高位是 0，直接當正數 = <b>${on}</b>。`, lnD("return (u >> (n - 1)) & 1u ? -(int)(~u & mask) : (int)u;"));
    const tw = fromTwos(u, n);
    weights = []; for (let i = 0; i < n; i++) weights[i] = i === n - 1 ? M(-(1 << i)) : String(1 << i);
    rows[3] = { name: "Two's complement", bits: u, st: Array(n).fill("default"), val: `= ${M(tw)}` };
    rows[3].st[n - 1] = sgn ? "new" : "active";
    draw(`<b>Two's complement</b>：最高位的權重改成 <b>${M(-(1 << (n - 1)))}</b>（上面一排），其他不變：${terms.length ? terms.map((i) => (i === n - 1 ? M(-(1 << i)) : String(1 << i))).join(" + ") : "0"} = <b>${M(tw)}</b>${sgn ? `，也就是無號值 ${u} − 2<sup>${n}</sup> = ${M(tw)}` : ""}。`, lnD("return (u >> (n - 1)) & 1u ? (int)u - (1 << n) : (int)u;"));
    rows.forEach((R) => { if (R.bits != null) allSt(R, "found"); });
    draw(sgn ? `完成：${bitsStr(u, n)} 是 無號 ${u}、SM ${rows[1].val.slice(2)}、1's ${rows[2].val.slice(2)}、2's ${M(tw)}。負數時，同一串位元的 1's 值永遠比 2's 大 1（取反後少加的那個 1）；SM 則是把後 ${n - 1} 位直接當絕對值，和另外兩種沒有固定的差距。` : `完成：最高位是 0，四種解讀都是 ${u}。`, null);
    return { frames: r.frames, code: CODE_DEC };
  }

  register("twos-convert", function (root) {
    let n = 8;
    const player = new Player(root, {
      title: "Signed Representations 有號數表示法轉換",
      width: CW, height: 300, wide: true,
      code: CODE_ENC,
      legend: [["compare", "輸入的位元"], ["active", "符號位元"], ["new", "這一步改變的位元"], ["found", "完成"]],
    });
    const inp = ui.input(player, { placeholder: "十進位或 0b…", value: "", width: 130 });
    inp.title = "十進位整數（例如 -13），或 0b 開頭的位元（例如 0b1011），看四種解讀";
    const nBtn = ui.button(player, "位元數：8", () => { n = n === 8 ? 4 : n + 1; nBtn.textContent = "位元數：" + n; go(); }, "ghost");
    function build(text) {
      const lo = -(1 << (n - 1)), hi = (1 << (n - 1)) - 1;
      const p = parseOperand(text, n, lo, hi, "x");
      if (p.err) return { err: p.err };
      return convertFrames(p, n);
    }
    function go() {
      const b = build(inp.value);
      if (b.err) { flash(inp); player.load(errFrame(b.err), { autoplay: false }); return; }
      player.setCode(b.code);
      player.load(b.frames);
    }
    ui.button(player, "轉換", go);
    const ex = (s, k) => () => { inp.value = s; n = k; nBtn.textContent = "位元數：" + n; go(); };
    ui.button(player, "−13", ex("-13", 8), "ghost");
    ui.button(player, "+13", ex("13", 8), "ghost");
    ui.button(player, "−128（只有 2's）", ex("-128", 8), "ghost");
    ui.button(player, "−1", ex("-1", 4), "ghost");
    ui.button(player, "解讀 1011", ex("0b1011", 4), "ghost");
    ui.button(player, "解讀 1000", ex("0b1000", 4), "ghost");
    ui.button(player, "解讀 1111", ex("0b1111", 4), "ghost");
    inp.addEventListener("keydown", (e) => e.key === "Enter" && go());
    inp.value = "-13";
    const demo = build(inp.value).frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：把 −13 轉成 8 位元的三種表示法。也可以輸入 0b 開頭的位元（例如 0b1011）看同一串位元的四種解讀；「位元數」切換 4～8 位。";
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫二：逐位加減法、CarryOut 與 Overflow
  // =================================================================
  const AW = 780, AX0 = 214, AP = 48;
  const RY = { idx: 40, c: 78, a: 130, b: 182, s: 252 };
  function addFrames(a, b, sub, n) {
    const r = new Recorder();
    const lnA = (s) => ln(CODE_ADD, s);
    const M2 = 1 << n, lo = -(1 << (n - 1)), hi = (1 << (n - 1)) - 1;
    const st = { a: Array(n).fill("default"), b: Array(n).fill("default"), s: Array(n).fill("ghost"), c: Array(n + 1).fill("ghost") };
    const carry = Array(n + 1).fill(null);
    let bShown = b, sum = 0, sumShown = Array(n).fill(null), notes = [], cBox = null, colHi = -1;
    const op = sub ? "−" : "+";
    const sa = fromTwos(a, n), sb = fromTwos(b, n);
    const col = (i) => AX0 + (n - 1 - i) * AP;
    const draw = (caption, line) => {
      const nodes = [], labels = [], edges = [];
      for (let i = 0; i < n; i++) labels.push({ id: "ix" + i, x: col(i), y: RY.idx, text: "b" + i, cls: i === colHi ? "strong" : "" });
      labels.push({ id: "lc", x: 16, y: RY.c, text: "進位 c", anchor: "start" });
      labels.push({ id: "li", x: 16, y: RY.idx, text: "位元", anchor: "start" });
      labels.push({ id: "la", x: 16, y: RY.a, text: "A", anchor: "start", cls: "strong" });
      labels.push({ id: "lb", x: 16, y: RY.b, text: sub ? (bShown === b ? "B" : "~B（反相）") : "B", anchor: "start", cls: "strong" });
      labels.push({ id: "op", x: AX0 - 52, y: RY.b, text: sub && bShown !== b ? "+" : op, cls: "strong" });
      labels.push({ id: "ls", x: 16, y: RY.s, text: sub ? "A − B" : "A + B", anchor: "start", cls: "strong" });
      labels.push({ id: "bar", x: AX0 + ((n - 1) * AP) / 2, y: (RY.b + RY.s) / 2 + 2, text: "─".repeat(n * 3) });
      for (let i = 0; i <= n; i++) {
        if (carry[i] == null && st.c[i] === "ghost") continue;
        const x = i === n ? col(n - 1) - AP : col(i);
        nodes.push({ id: "c" + i, label: carry[i] == null ? "" : String(carry[i]), x, y: RY.c, shape: "box", w: 30, h: 26, state: st.c[i] });
      }
      if (cBox) labels.push({ id: "cl", x: col(n - 1) - AP, y: RY.c - 26, text: "CarryOut", cls: cBox });
      for (let i = 0; i < n; i++) {
        nodes.push({ id: "a" + i, label: String((a >> i) & 1), x: col(i), y: RY.a, shape: "box", w: 40, h: 36, state: st.a[i] });
        nodes.push({ id: "b" + i, label: String((bShown >> i) & 1), x: col(i), y: RY.b, shape: "box", w: 40, h: 36, state: st.b[i] });
        if (sumShown[i] != null) nodes.push({ id: "s" + i, label: String(sumShown[i]), x: col(i), y: RY.s, shape: "box", w: 40, h: 36, state: st.s[i] });
      }
      const VX = AX0 + n * AP - 10;
      labels.push({ id: "vh", x: VX, y: RY.idx, text: "無號 ｜ 有號", cls: "title", anchor: "start" });
      labels.push({ id: "va", x: VX, y: RY.a, text: `${a} ｜ ${M(sa)}`, anchor: "start" });
      labels.push({ id: "vb", x: VX, y: RY.b, text: `${bShown} ｜ ${M(fromTwos(bShown, n))}`, anchor: "start" });
      if (sumShown.every((v) => v != null)) labels.push({ id: "vs", x: VX, y: RY.s, text: `${sum} ｜ ${M(fromTwos(sum, n))}`, anchor: "start", cls: "strong" });
      notes.forEach((t, k) => labels.push({ id: "nt" + k, x: 16, y: 304 + k * 26, text: t.t, cls: t.c || "", anchor: "start" }));
      r.push({ nodes, labels, edges, caption, line });
    };

    draw(`${n} 位元：A = ${bitsStr(a, n)}（無號 ${a}／有號 ${M(sa)}），B = ${bitsStr(b, n)}（無號 ${b}／有號 ${M(sb)}），計算 A ${op} B。硬體不知道你把它們當有號還是無號，加法器只看位元。`, lnA("AddResult addSub("));
    if (sub) {
      bShown = ~b & (M2 - 1);
      st.b = Array(n).fill("active");
      draw(`減法改成加法：<b>A − B = A + ~B + 1</b>。第一步把 B 每一位反相（Binvert = 1）：${bitsStr(b, n)} → ${bitsStr(bShown, n)}。`, lnA("unsigned bi = ((b >> i) & 1u) ^ (unsigned)sub;"));
    }
    carry[0] = sub; st.c[0] = "new";
    draw(sub ? `+1 不用另外一個加法器：直接讓最低位的進位 <b>c<sub>0</sub> = 1</b>（CarryIn = 1）。` : `加法時最低位的進位 c<sub>0</sub> = 0。接著從第 0 位往左，每一位都是一個全加器。`, lnA("unsigned c = (unsigned)sub;"));
    st.b = Array(n).fill("default");
    let c = sub;
    for (let i = 0; i < n; i++) {
      const ai = (a >> i) & 1, bi = (bShown >> i) & 1;
      const s = ai ^ bi ^ c, co = (ai & bi) | (ai & c) | (bi & c);
      for (let j = 0; j < n; j++) { if (st.a[j] === "compare") st.a[j] = "default"; if (st.b[j] === "compare") st.b[j] = "default"; if (st.s[j] === "new") st.s[j] = "found"; }
      for (let j = 0; j <= n; j++) if (st.c[j] === "new" || st.c[j] === "compare") st.c[j] = "muted";
      st.a[i] = "compare"; st.b[i] = "compare"; st.c[i] = i === n - 1 ? "active" : "compare";
      colHi = i;
      sumShown[i] = s; st.s[i] = "new"; sum |= s << i;
      carry[i + 1] = co; st.c[i + 1] = "new";
      const msb = i === n - 1 ? `這是最高位，進入它的進位 c<sub>${i}</sub> = ${c} 先記下來（橘色），等一下判斷溢位要用。` : "";
      draw(`第 ${i} 位：${ai} + ${bi} + 進位 ${c} = ${ai + bi + c} → 和 <b>${s}</b>、往左進位 <b>${co}</b>。${msb}`, i === n - 1 ? [lnA("if (i == n - 1) cinMsb = c;"), lnA("unsigned s = ai ^ bi ^ c;"), lnA("c = (ai & bi) | (ai & c) | (bi & c);")] : [lnA("unsigned s = ai ^ bi ^ c;"), lnA("c = (ai & bi) | (ai & c) | (bi & c);")]);
      c = co;
    }
    colHi = -1;
    for (let j = 0; j < n; j++) { st.a[j] = "default"; st.b[j] = "default"; st.s[j] = "found"; }
    for (let j = 0; j < n; j++) if (st.c[j] !== "active") st.c[j] = "muted";
    const cinMsb = carry[n - 1], cout = carry[n];
    const V = cinMsb ^ cout;
    // CarryOut：無號的觀點
    st.c[n] = cout ? (sub ? "found" : "removed") : (sub ? "removed" : "found");
    cBox = (sub ? !cout : cout) ? "warn" : "ok";
    const uExact = sub ? a - b : a + b;
    let cMsg;
    if (!sub) cMsg = cout ? `無號：${a} + ${b} = ${uExact} > ${M2 - 1}，CarryOut = 1 → <b>無號溢位</b>，只留下 ${uExact} − ${M2} = ${sum}。` : `無號：${a} + ${b} = ${uExact} ≤ ${M2 - 1}，CarryOut = 0 → 無號結果正確。`;
    else cMsg = cout ? `無號：${a} ≥ ${b}，CarryOut = 1 代表<b>沒有借位</b>，無號差 ${sum} 正確。` : `無號：${a} < ${b}，減法的 CarryOut = 0 代表<b>借位</b>（無號結果錯，得到 ${M(uExact)} + ${M2} = ${sum}）。`;
    notes = [{ t: sub ? `CarryOut = ${cout}：減法時 1 = 沒借位、0 = 借位（${a} ${cout ? "≥" : "<"} ${b}）` : `CarryOut = ${cout}：${cout ? "無號溢位（和超過 " + (M2 - 1) + "）" : "無號沒有溢位"}`, c: (sub ? !cout : cout) ? "warn" : "ok" }];
    draw(`最高位送出的進位就是 <b>CarryOut = ${cout}</b>，它只對<b>無號數</b>有意義。${cMsg}`, lnA("r.carry = c;"));
    // Overflow：有號的觀點
    const sExact = sub ? sa - sb : sa + sb;
    st.c[n - 1] = V ? "removed" : "found";
    const sameSign = sub ? ((a >> (n - 1)) & 1) !== ((b >> (n - 1)) & 1) : ((a >> (n - 1)) & 1) === ((b >> (n - 1)) & 1);
    const why = V
      ? (sub ? `A、B 異號（減法等於加上 −B，變成同號相加），差的符號卻和 A 不同` : `兩個${sa >= 0 ? "正" : "負"}數相加，結果卻是${fromTwos(sum, n) >= 0 ? "正" : "負"}的`)
      : sameSign ? `${sub ? "A、B 異號" : "同號相加"}，但結果的符號和預期相同，沒有超出範圍` : `${sub ? "A、B 同號相減" : "一正一負相加"}，結果一定在 ${M(lo)}～${hi} 之間，不可能溢位`;
    notes.push({ t: `Overflow = c${n - 1} ⊕ c${n} = ${cinMsb} ⊕ ${cout} = ${V}：${V ? "有號溢位" : "有號結果正確"}`, c: V ? "warn" : "ok" });
    draw(`有號溢位看最高位的進位<b>進</b>與<b>出</b>：V = c<sub>${n - 1}</sub> ⊕ c<sub>${n}</sub> = ${cinMsb} ⊕ ${cout} = <b>${V}</b>。等價的看法：${why}。真正的答案 ${M(sa)} ${op} ${P(sb)} = ${M(sExact)}，${V ? `超出 ${M(lo)}～${hi}，${n} 位元只留下 ${M(fromTwos(sum, n))}` : `在範圍內，結果 ${M(fromTwos(sum, n))} 正確`}。`, lnA("r.overflow = cinMsb ^ c;"));
    const both = `無號${(sub ? !cout : cout) ? "錯" : "對"}、有號${V ? "錯" : "對"}`;
    notes.push({ t: `結論：${both}（carry 和 overflow 是兩件獨立的事）` });
    draw(`完成：結果 ${bitsStr(sum, n)}，${both}。${(sub ? !cout : cout) !== !!V ? "這一題剛好只有一邊出錯，可以看出 CarryOut 和 Overflow 是不同的訊號。" : V ? "兩邊都出錯。" : "兩邊都正確。"}MIPS 的 add／sub 只在 V = 1 時產生例外，addu／subu 不檢查。`, lnA("return r;"));
    return r.frames;
  }

  register("twos-add", function (root) {
    let n = 4, sub = 0;
    const player = new Player(root, {
      title: "Two's Complement Adder 二補數加減法與溢位",
      width: AW, height: 390, wide: true,
      code: CODE_ADD,
      legend: [["compare", "正在算的這一位"], ["new", "剛算出的和、進位"], ["active", "反相後的 B／進入最高位的進位"], ["found", "完成、沒有溢位"], ["removed", "溢位、借位"]],
    });
    const ia = ui.input(player, { placeholder: "A", value: "", width: 80 });
    const opBtn = ui.button(player, "運算：+", () => { sub = 1 - sub; opBtn.textContent = "運算：" + (sub ? "−" : "+"); go(); }, "ghost");
    const ib = ui.input(player, { placeholder: "B", value: "", width: 80 });
    ia.title = ib.title = "整數（範圍 −2^(n−1)～2^n − 1，負數用二補數，大於 2^(n−1) − 1 的當無號），或 0b 開頭的位元";
    const nBtn = ui.button(player, "位元數：4", () => { n = n === 8 ? 4 : n + 1; nBtn.textContent = "位元數：" + n; go(); }, "ghost");
    function build() {
      const lo = -(1 << (n - 1)), hi = (1 << n) - 1;
      const pa = parseOperand(ia.value, n, lo, hi, "A");
      if (pa.err) return { err: pa.err, el: ia };
      const pb = parseOperand(ib.value, n, lo, hi, "B");
      if (pb.err) return { err: pb.err, el: ib };
      return { frames: addFrames(pa.u, pb.u, sub, n) };
    }
    function go() {
      const b = build();
      if (b.err) { flash(b.el); player.load(errFrame(b.err), { autoplay: false }); return; }
      player.load(b.frames);
    }
    ui.button(player, "計算", go);
    const ex = (x, y, s, k) => () => { ia.value = x; ib.value = y; sub = s; n = k; opBtn.textContent = "運算：" + (sub ? "−" : "+"); nBtn.textContent = "位元數：" + n; go(); };
    ui.button(player, "正溢位 7 + 1", ex("7", "1", 0, 4), "ghost");
    ui.button(player, "只有 carry −1 + 1", ex("-1", "1", 0, 4), "ghost");
    ui.button(player, "兩者都有 −8 + −1", ex("-8", "-1", 0, 4), "ghost");
    ui.button(player, "異號 5 + −3", ex("5", "-3", 0, 4), "ghost");
    ui.button(player, "減法借位 3 − 5", ex("3", "5", 1, 4), "ghost");
    ui.button(player, "減法溢位 7 − (−8)", ex("7", "-8", 1, 4), "ghost");
    ui.button(player, "8 位元 80 − (−80)", ex("80", "-80", 1, 8), "ghost");
    [ia, ib].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    ia.value = "6"; ib.value = "3";
    const demo = build().frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：4 位元 6 + 3，兩個正數加出負數（有號溢位）。可以自己輸入 A、B（負數或 0b 位元），切換加減與位元數 4～8。";
    player.load(demo, { autoplay: false });
  });
})();
