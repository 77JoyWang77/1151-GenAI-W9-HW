/* =====================================================================
   Carry-Lookahead Adder（前瞻進位加法器）主題的視覺化
   - cla-adder : 4／8／16 位元加法，模式一 ripple（逐位傳進位、累計 gate delay），
                 模式二 CLA（先同時算 g、p，再算組的 G、P、第二層進位、組內進位），
                 每個訊號標出在第幾個 gate delay 出現，最後比較兩種做法
   - 靜態圖：漣波進位鏈、4 位元 CLA 單元、16 位元兩層 CLA、carry-select
   延遲模型（全頁固定）：AND、OR、XOR 各 1 個 gate delay（不限輸入數），反相器不計
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // @@CODE-BEGIN（由 .work/build.py 從 code/computer-organization/carry-lookahead-adder.c 原封不動抽出）
  const CODE_RIPPLE = [
    "unsigned rippleAdd(unsigned a, unsigned b, unsigned c0, int n, unsigned *cout) {",
    "  unsigned sum = 0, c = c0;",
    "  for (int i = 0; i < n; i++) {",
    "    unsigned ai = (a >> i) & 1u, bi = (b >> i) & 1u;",
    "    sum |= (ai ^ bi ^ c) << i;                 /* s(i) = a ⊕ b ⊕ c(i) */",
    "    c = (ai & bi) | (ai & c) | (bi & c);       /* c(i+1)：AND-OR 兩層，2 個 gate delay */",
    "  }",
    "  *cout = c;",
    "  return sum;",
    "}"
  ];
  const CODE_CLA4 = [
    "void cla4(const unsigned g[4], const unsigned p[4], unsigned c0,",
    "          unsigned c[5], unsigned *G, unsigned *P) {",
    "  c[0] = c0;",
    "  c[1] = g[0] | (p[0] & c0);",
    "  c[2] = g[1] | (p[1] & g[0]) | (p[1] & p[0] & c0);",
    "  c[3] = g[2] | (p[2] & g[1]) | (p[2] & p[1] & g[0]) | (p[2] & p[1] & p[0] & c0);",
    "  c[4] = g[3] | (p[3] & g[2]) | (p[3] & p[2] & g[1]) | (p[3] & p[2] & p[1] & g[0])",
    "       | (p[3] & p[2] & p[1] & p[0] & c0);",
    "  *P = p[3] & p[2] & p[1] & p[0];                          /* 4 位都 propagate，c0 才傳得出去 */",
    "  *G = g[3] | (p[3] & g[2]) | (p[3] & p[2] & g[1]) | (p[3] & p[2] & p[1] & g[0]);",
    "}",
    "",
    "unsigned claAdd4(unsigned a, unsigned b, unsigned c0, unsigned *cout) {",
    "  unsigned g[4], p[4], c[5], G, P, sum = 0;",
    "  for (int i = 0; i < 4; i++) {                            /* t1：4 組 g、p 同時算 */",
    "    g[i] = (a >> i) & (b >> i) & 1u;",
    "    p[i] = ((a >> i) | (b >> i)) & 1u;",
    "  }",
    "  cla4(g, p, c0, c, &G, &P);                               /* t3：c1～c4 同時算出 */",
    "  for (int i = 0; i < 4; i++)",
    "    sum |= (((a >> i) ^ (b >> i) ^ c[i]) & 1u) << i;       /* t4：s(i) = a ⊕ b ⊕ c(i) */",
    "  *cout = c[4];",
    "  return sum;",
    "}"
  ];
  const CODE_CLA2 = [
    "unsigned claTwoLevel(unsigned a, unsigned b, unsigned c0, int n, unsigned *cout) {",
    "  unsigned g[16], p[16], c[17], Gk[4] = {0}, Pk[4] = {0}, cg[5], t[5], sum = 0, unusedG, unusedP;",
    "  int m = n / 4;                                           /* 組數 */",
    "  for (int i = 0; i < n; i++) {                            /* 第 1 個 gate delay：所有 g、p 同時算 */",
    "    unsigned ai = (a >> i) & 1u, bi = (b >> i) & 1u;",
    "    g[i] = ai & bi;                                        /* generate：自己就會產生進位 */",
    "    p[i] = ai | bi;                                        /* propagate：進位進來就傳出去 */",
    "  }",
    "  for (int k = 0; k < m; k++)                              /* 第一層：每組的 G、P（和進位無關） */",
    "    cla4(&g[4 * k], &p[4 * k], 0, t, &Gk[k], &Pk[k]);",
    "  cla4(Gk, Pk, c0, cg, &unusedG, &unusedP);                /* 第二層：c4、c8、c12、c16 */",
    "  for (int k = 0; k < m; k++) {                            /* 回到第一層：用 c(4k) 算組內進位 */",
    "    cla4(&g[4 * k], &p[4 * k], cg[k], t, &unusedG, &unusedP);",
    "    for (int j = 0; j < 4; j++) c[4 * k + j] = t[j];",
    "  }",
    "  c[n] = cg[m];",
    "  for (int i = 0; i < n; i++)",
    "    sum |= (((a >> i) ^ (b >> i) ^ c[i]) & 1u) << i;       /* s(i) = a ⊕ b ⊕ c(i) */",
    "  *cout = c[n];",
    "  return sum;",
    "}"
  ];
  // @@CODE-END

  const ln = (code, s) => code.findIndex((l) => l.includes(s)) + 1;
  const bitsStr = (u, n) => u.toString(2).padStart(n, "0");
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
  const errFrame = (msg) => [{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }];
  const bit = (x, i) => (x >> i) & 1;

  // 版面：MSB 在左；最左邊多一欄放 c(n)
  const PITCH = 42, BW = 32, BH = 30, LEFT = 118, RIGHT = 150;
  function geom(n) {
    const content = (n + 1) * PITCH;
    const W = Math.max(720, LEFT + content + RIGHT);
    const X0 = LEFT + (W - LEFT - content - RIGHT) / 2 + PITCH / 2;
    return { W, col: (i) => X0 + (n - i) * PITCH, xR: X0 + n * PITCH + PITCH / 2 + 6 };
  }

  // =================================================================
  // 模式一：Ripple-carry
  // =================================================================
  function rippleFrames(a, b, c0, n) {
    const r = new Recorder();
    const L = (s) => ln(CODE_RIPPLE, s);
    const { col, xR } = geom(n);
    const Y = { idx: 30, a: 68, b: 110, c: 172, s: 240 };
    const carry = Array(n + 1).fill(null), cT = Array(n + 1).fill(null);
    const sum = Array(n).fill(null), sT = Array(n).fill(null);
    const st = { a: Array(n).fill("default"), b: Array(n).fill("default"), c: Array(n + 1).fill("default"), s: Array(n).fill("default") };
    carry[0] = c0; cT[0] = 0;
    let done = false;
    const draw = (caption, line) => {
      const nodes = [], labels = [];
      labels.push({ id: "li", x: 16, y: Y.idx, text: "位元 i", anchor: "start" });
      labels.push({ id: "la", x: 16, y: Y.a, text: "A", anchor: "start", cls: "strong" });
      labels.push({ id: "lb", x: 16, y: Y.b, text: "B", anchor: "start", cls: "strong" });
      labels.push({ id: "lc", x: 16, y: Y.c, text: "進位 c(i)", anchor: "start", cls: "strong" });
      labels.push({ id: "ls", x: 16, y: Y.s, text: "和 s(i)", anchor: "start", cls: "strong" });
      for (let i = 0; i < n; i++) {
        labels.push({ id: "ix" + i, x: col(i), y: Y.idx, text: String(i) });
        nodes.push({ id: "a" + i, label: String(bit(a, i)), x: col(i), y: Y.a, shape: "box", w: BW, h: BH, state: st.a[i] });
        nodes.push({ id: "b" + i, label: String(bit(b, i)), x: col(i), y: Y.b, shape: "box", w: BW, h: BH, state: st.b[i] });
        if (sum[i] != null) nodes.push({ id: "s" + i, label: String(sum[i]), x: col(i), y: Y.s, shape: "box", w: BW, h: BH, state: st.s[i], sub: "t" + sT[i] });
      }
      labels.push({ id: "ixn", x: col(n), y: Y.idx, text: "c" + n });
      for (let i = 0; i <= n; i++)
        if (carry[i] != null) nodes.push({ id: "c" + i, label: String(carry[i]), x: col(i), y: Y.c, shape: "box", w: BW, h: BH, state: st.c[i], sub: "t" + cT[i] });
      labels.push({ id: "va", x: xR, y: Y.a, text: `= ${a}`, anchor: "start" });
      labels.push({ id: "vb", x: xR, y: Y.b, text: `= ${b}`, anchor: "start" });
      labels.push({ id: "vt", x: xR, y: Y.c, text: "t = gate delay", anchor: "start" });
      if (done) {
        let s = 0; sum.forEach((v, i) => (s |= v << i));
        labels.push({ id: "vs", x: xR, y: Y.s, text: `= ${s}`, anchor: "start", cls: "strong" });
      }
      r.push({ nodes, labels, edges: [], caption, line });
    };

    draw(`${n} 位元 ripple-carry：A = ${bitsStr(a, n)}、B = ${bitsStr(b, n)}、c<sub>0</sub> = ${c0}（t0：一開始就有）。延遲模型：AND、OR、XOR 各 1 個 gate delay。全加器的進位 c(i+1) = a·b + a·c + b·c 是 AND 再 OR，<b>每一位 2 個 gate delay</b>；時間一律用<b>最壞情況</b>算，電路不知道 a·b 是不是 1，只能等 c(i) 穩定。`, L("unsigned sum = 0, c = c0;"));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (st.a[j] === "compare") st.a[j] = "default";
        if (st.b[j] === "compare") st.b[j] = "default";
        if (st.s[j] === "new") st.s[j] = "found";
      }
      for (let j = 0; j <= n; j++) if (st.c[j] === "new" || st.c[j] === "compare") st.c[j] = "muted";
      const ai = bit(a, i), bi = bit(b, i), ci = carry[i];
      st.a[i] = st.b[i] = "compare"; st.c[i] = "compare";
      sum[i] = ai ^ bi ^ ci; sT[i] = Math.max(1, cT[i]) + 1;
      carry[i + 1] = (ai & bi) | (ai & ci) | (bi & ci); cT[i + 1] = 2 * (i + 1);
      st.s[i] = "new"; st.c[i + 1] = "new";
      const why = ai & bi ? "a、b 都是 1，自己就產生進位" : ai | bi ? (ci ? "a、b 只有一個 1，把進來的 c 傳出去" : "a、b 只有一個 1，但進來的 c 是 0") : "a、b 都是 0，進位到這裡被吸收";
      const tail = i === 0 ? "" : `（c${i} 在 t${cT[i]} 才到，所以 c${i + 1} 只能在 t${cT[i]} + 2 = t${cT[i + 1]}）`;
      draw(`第 ${i} 位：a = ${ai}、b = ${bi}、c${i} = ${ci}。s${i} = a ⊕ b ⊕ c${i} = <b>${sum[i]}</b>（a ⊕ b 在 t1 就好，再 XOR c${i}：t${sT[i]}）；c${i + 1} = <b>${carry[i + 1]}</b>：${why}${tail}。`, [L("sum |= (ai ^ bi ^ c) << i;"), L("c = (ai & bi) | (ai & c) | (bi & c);")]);
    }
    for (let j = 0; j < n; j++) { st.a[j] = st.b[j] = "default"; st.s[j] = "found"; }
    st.c = st.c.map(() => "muted"); st.c[n] = "found";
    done = true;
    const cl = claTimes(n);
    draw(`完成：S = ${bitsStr(sum.reduce((s, v, i) => s | (v << i), 0), n)}，c${n} = ${carry[n]}。ripple 的進位一位一位傳，<b>c${n} 在 t${2 * n}</b>、最慢的和 s${n - 1} 在 t${2 * n - 1}，延遲和位元數 n 成正比（2n）。同樣 ${n} 位元換成 CLA：c${n} 在 t${cl.cout}、最慢的和在 t${cl.sum}（按「CLA 前瞻」看）。`, L("*cout = c;"));
    return r.frames;
  }

  // 每個訊號的時間（和 .c 檔的 claDelay 相同）：n = 4 單層；n = 8、16 兩層
  function claTimes(n) {
    if (n === 4) return { cout: 3, sum: 4 };
    return { cout: 5, sum: 8 };
  }

  // =================================================================
  // 模式二：Carry-lookahead
  // =================================================================
  function claFrames(a, b, c0, n) {
    const r = new Recorder();
    const two = n > 4, m = n / 4;
    const CODE = two ? CODE_CLA2 : CODE_CLA4;
    const L = (s) => ln(CODE, s);
    const { W, col, xR } = geom(n);
    const Y = two ? { idx: 28, a: 62, b: 100, g: 146, p: 184, grp: 236, top: 286, c: 340, s: 404 }
      : { idx: 28, a: 62, b: 100, g: 146, p: 184, grp: 236, c: 296, s: 360 };
    const g = [], p = [];
    for (let i = 0; i < n; i++) { g[i] = bit(a, i) & bit(b, i); p[i] = bit(a, i) | bit(b, i); }
    const G = [], P = [];
    for (let k = 0; k < m; k++) {
      const q = 4 * k;
      P[k] = p[q] & p[q + 1] & p[q + 2] & p[q + 3];
      G[k] = g[q + 3] | (p[q + 3] & g[q + 2]) | (p[q + 3] & p[q + 2] & g[q + 1]) | (p[q + 3] & p[q + 2] & p[q + 1] & g[q]);
    }
    const c = [c0];
    for (let i = 0; i < n; i++) c[i + 1] = g[i] | (p[i] & c[i]);   // 和展開式等價，用來對答案
    // 為什麼 c(i) 是這個值：找最近一個產生進位、而且一路被傳上來的位置
    const rng = (x, lo, hi) => (lo === hi ? `${x}${lo}` : `${x}${lo}～${x}${hi}`);
    const whyBit = (i) => {
      for (let j = i - 1; j >= 0; j--) {
        if (g[j]) return `g${j} = 1${j < i - 1 ? `，${rng("p", j + 1, i - 1)} = 1 把它傳上來` : ""}`;
        if (!p[j]) return `p${j} = 0 把下面的進位擋住${j < i - 1 ? `，${rng("g", j + 1, i - 1)} 也都是 0` : ""}`;
      }
      return c0 ? `${rng("p", 0, i - 1)} 全是 1，c0 = 1 一路傳上來` : `${rng("p", 0, i - 1)} 全是 1，但 c0 = 0`;
    };
    const whyGrp = (k) => {      // c(4k)
      for (let j = k - 1; j >= 0; j--) {
        if (G[j]) return `G${j} = 1${j < k - 1 ? `，${rng("P", j + 1, k - 1)} = 1 傳上來` : ""}`;
        if (!P[j]) return `P${j} = 0 擋住${j < k - 1 ? `，${rng("G", j + 1, k - 1)} = 0` : ""}`;
      }
      return c0 ? `${rng("P", 0, k - 1)} 全是 1，c0 = 1 傳上來` : `${rng("P", 0, k - 1)} 全是 1，但 c0 = 0`;
    };
    const cT = Array(n + 1).fill(null), sT = Array(n).fill(null);
    const show = { gp: false, P: false, G: false, top: false };
    const st = { g: "default", p: "default", grp: Array(m).fill("default"), c: Array(n + 1).fill("default"), s: Array(n).fill("default"), top: "default" };
    const known = Array(n + 1).fill(false), sKnown = Array(n).fill(false);
    known[0] = true; cT[0] = 0;
    let done = false;
    const draw = (caption, line) => {
      const nodes = [], labels = [];
      const rowL = (id, y, t, cls) => labels.push({ id, x: 16, y, text: t, anchor: "start", cls: cls || "strong" });
      labels.push({ id: "li", x: 16, y: Y.idx, text: "位元 i", anchor: "start" });
      rowL("la", Y.a, "A"); rowL("lb", Y.b, "B");
      if (show.gp) { rowL("lg", Y.g, "g = a·b"); rowL("lp", Y.p, "p = a + b"); }
      if (show.P) rowL("lgr", Y.grp, two ? "組 G、P" : "G、P");
      if (two && show.top) rowL("ltop", Y.top, "第二層");
      rowL("lc", Y.c, "進位 c(i)"); rowL("ls", Y.s, "和 s(i)");
      for (let i = 0; i < n; i++) {
        labels.push({ id: "ix" + i, x: col(i), y: Y.idx, text: String(i) });
        nodes.push({ id: "a" + i, label: String(bit(a, i)), x: col(i), y: Y.a, shape: "box", w: BW, h: BH, state: "default" });
        nodes.push({ id: "b" + i, label: String(bit(b, i)), x: col(i), y: Y.b, shape: "box", w: BW, h: BH, state: "default" });
        if (show.gp) {
          nodes.push({ id: "g" + i, label: String(g[i]), x: col(i), y: Y.g, shape: "box", w: BW, h: BH, state: st.g === "new" ? "new" : g[i] ? "active" : "default" });
          nodes.push({ id: "p" + i, label: String(p[i]), x: col(i), y: Y.p, shape: "box", w: BW, h: BH, state: st.p === "new" ? "new" : p[i] ? "visited" : "default" });
        }
        if (sKnown[i]) nodes.push({ id: "s" + i, label: String(c[i] ^ bit(a, i) ^ bit(b, i)), x: col(i), y: Y.s, shape: "box", w: BW, h: BH, state: st.s[i], sub: "t" + sT[i] });
      }
      labels.push({ id: "ixn", x: col(n), y: Y.idx, text: "c" + n });
      for (let i = 0; i <= n; i++)
        if (known[i]) nodes.push({ id: "c" + i, label: String(c[i]), x: col(i), y: Y.c, shape: "box", w: BW, h: BH, state: st.c[i], sub: "t" + cT[i] });
      if (show.P) for (let k = 0; k < m; k++) {
        const x = (col(4 * k) + col(4 * k + 3)) / 2;
        const lab = show.G ? `G${k}=${G[k]}  P${k}=${P[k]}` : `P${k}=${P[k]}`;
        nodes.push({ id: "grp" + k, label: lab, x, y: Y.grp, shape: "box", w: 4 * PITCH - 8, h: 32, state: st.grp[k], sub: show.G ? "P: t2　G: t3" : "P: t2" });
      }
      if (two && show.top) {
        const x1 = col(n - 1) - PITCH / 2 + 4, x2 = col(0) + PITCH / 2 - 4;
        nodes.push({ id: "top", label: `用 G、P、c0 算 ${Array.from({ length: m }, (_, k) => "c" + 4 * (k + 1)).join("、")}`, x: (x1 + x2) / 2, y: Y.top, shape: "box", w: x2 - x1, h: 30, state: st.top });
      }
      labels.push({ id: "va", x: xR, y: Y.a, text: `= ${a}`, anchor: "start" });
      labels.push({ id: "vb", x: xR, y: Y.b, text: `= ${b}`, anchor: "start" });
      if (show.gp) labels.push({ id: "vgp", x: xR, y: (Y.g + Y.p) / 2, text: "t1（同時）", anchor: "start" });
      labels.push({ id: "vt", x: xR, y: Y.c, text: "t = gate delay", anchor: "start" });
      if (done) {
        let s = 0; for (let i = 0; i < n; i++) s |= (c[i] ^ bit(a, i) ^ bit(b, i)) << i;
        labels.push({ id: "vs", x: xR, y: Y.s, text: `= ${s}`, anchor: "start", cls: "strong" });
      }
      r.push({ nodes, labels, edges: [], caption, line });
    };
    const settle = () => {
      st.c = st.c.map((s) => (s === "new" || s === "active" ? "found" : s));
      st.s = st.s.map((s) => (s === "new" ? "found" : s));
      st.grp = st.grp.map((s) => (s === "new" ? "default" : s));
      if (st.top === "active") st.top = "default";
    };
    const vals = (from, to) => { const o = []; for (let i = from; i <= to; i++) o.push(`c${i} = ${c[i]}`); return o.join("、"); };

    draw(`${n} 位元 CLA：A = ${bitsStr(a, n)}、B = ${bitsStr(b, n)}、c<sub>0</sub> = ${c0}。ripple 慢在 c(i+1) 要等 c(i)；CLA 的想法是<b>直接從 a、b、c0 算出每個進位</b>，不用等下面一位。延遲模型和 ripple 相同：AND、OR、XOR 各 1 個 gate delay。`, null);
    show.gp = true; st.g = st.p = "new";
    const ng = g.filter((x) => x).length, np = p.filter((x) => x).length;
    draw(`<b>t1</b>：每一位<b>同時</b>算 g(i) = a·b、p(i) = a + b，各只要一個閘，所以 ${n} 位全部在 t1 就好。g = 1（橘，${ng} 位）代表這一位自己會產生進位；p = 1（青，${np} 位）代表進位進來會被傳出去。`, two ? [L("g[i] = ai & bi;"), L("p[i] = ai | bi;")] : [L("g[i] = (a >> i) & (b >> i) & 1u;"), L("p[i] = ((a >> i) | (b >> i)) & 1u;")]);
    st.g = st.p = "default";

    if (!two) {
      // ---------- 單層 4 位元 ----------
      for (let i = 1; i <= 4; i++) { known[i] = true; cT[i] = 3; st.c[i] = "new"; }
      show.P = show.G = true; st.grp[0] = "new";
      draw(`<b>t3</b>：前瞻單元把 c1～c4 的展開式<b>同時</b>算完：每個式子都是 g、p、c0 的 AND（t2）再 OR（t3）。${vals(1, 4)}；例如 c4：${whyBit(4)}。同一個單元也輸出整組的 P = p3p2p1p0（t2）和 G（t3），給更大的加法器用。`, [L("cla4(g, p, c0, c, &G, &P);"), L("c[1] = g[0] | (p[0] & c0);"), L("c[2] = g[1]"), L("c[3] = g[2]"), L("c[4] = g[3]"), L("| (p[3] & p[2] & p[1] & p[0] & c0);"), L("*P = p[3]"), L("*G = g[3]")]);
      settle();
      for (let i = 0; i < 4; i++) { sKnown[i] = true; sT[i] = Math.max(1, cT[i]) + 1; st.s[i] = "new"; }
      draw(`<b>t4</b>：和 s(i) = (a ⊕ b) ⊕ c(i)。a ⊕ b 在 t1 就有，c1～c3 在 t3，所以 s1～s3 在 t4；s0 只等 c0，t2 就好了。`, L("sum |= (((a >> i) ^ (b >> i) ^ c[i]) & 1u) << i;"));
      settle();
    } else {
      // ---------- 兩層 ----------
      show.P = true; st.grp = st.grp.map(() => "new");
      draw(`<b>t2</b>：第一層每 4 位一組，先算組的 <b>P = p3·p2·p1·p0</b>（只要一個 AND）：整組每一位都會傳，進到這組的進位才會整個傳出去。${P.map((v, k) => `P${k} = ${v}`).join("、")}。`, L("cla4(&g[4 * k], &p[4 * k], 0, t, &Gk[k], &Pk[k]);"));
      show.G = true; st.grp = st.grp.map(() => "new");
      for (let i = 1; i <= 3; i++) { known[i] = true; cT[i] = 3; st.c[i] = "new"; }
      draw(`<b>t3</b>：組的 <b>G = g3 + p3·g2 + p3·p2·g1 + p3·p2·p1·g0</b>（AND 再 OR）：這組自己就會送出進位。${G.map((v, k) => `G${k} = ${v}`).join("、")}。同時，第 0 組的 c1～c3 只需要 g、p 和 c0（t0 就有），也在 t3 算好：${vals(1, 3)}。`, [L("cla4(&g[4 * k], &p[4 * k], 0, t, &Gk[k], &Pk[k]);")]);
      settle();
      show.top = true; st.top = "active";
      for (let k = 1; k <= m; k++) { known[4 * k] = true; cT[4 * k] = 5; st.c[4 * k] = "active"; }
      draw(`<b>t5</b>：第二層用<b>同一套前瞻邏輯</b>，把 g、p 換成 G、P：c4 = G0 + P0·c0、c8 = G1 + P1·G0 + P1·P0·c0……，等 G（t3）再 AND、OR 兩層 → t5。${Array.from({ length: m }, (_, k) => `c${4 * (k + 1)} = ${c[4 * (k + 1)]}（${whyGrp(k + 1)}）`).join("；")}。`, L("cla4(Gk, Pk, c0, cg, &unusedG, &unusedP);"));
      settle();
      for (let k = 1; k < m; k++) {
        for (let j = 1; j <= 3; j++) { known[4 * k + j] = true; cT[4 * k + j] = 7; st.c[4 * k + j] = "new"; }
        st.grp[k] = "new";
        draw(`<b>t7</b>：回到第 ${k} 組，把 c${4 * k} = ${c[4 * k]}（t5）當進位輸入，和自己的 g、p 一起算 c${4 * k + 1}～c${4 * k + 3}，再兩層 → t5 + 2 = t7。${vals(4 * k + 1, 4 * k + 3)}；c${4 * k + 3}：${whyBit(4 * k + 3)}。${k === 1 && m > 2 ? "各組同時進行，都在 t7。" : ""}`, [L("cla4(&g[4 * k], &p[4 * k], cg[k], t, &unusedG, &unusedP);"), L("c[4 * k + j] = t[j];")]);
        settle();
      }
      for (let i = 0; i < n; i++) { sKnown[i] = true; sT[i] = Math.max(1, cT[i]) + 1; st.s[i] = "new"; }
      draw(`<b>t8</b>：和 s(i) = (a ⊕ b) ⊕ c(i)，每一位等自己的進位到了再 1 個閘：s0 在 t2、s1～s3 在 t4、${Array.from({ length: m - 1 }, (_, k) => "s" + 4 * (k + 1)).join("、")} 在 t6，其餘在 <b>t8</b>，所以整個加法在 t8 完成。`, L("sum |= (((a >> i) ^ (b >> i) ^ c[i]) & 1u) << i;"));
      settle();
    }
    done = true;
    st.c = st.c.map(() => "found"); st.s = st.s.map(() => "found");
    const t = claTimes(n), S = c.slice(0, n).reduce((s, v, i) => s | ((v ^ bit(a, i) ^ bit(b, i)) << i), 0);
    draw(`完成：S = ${bitsStr(S, n)}，c${n} = ${c[n]}。CLA：c${n} 在 <b>t${t.cout}</b>、最慢的和在 <b>t${t.sum}</b>；同樣 ${n} 位元的 ripple：c${n} 在 t${2 * n}、最慢的和在 t${2 * n - 1}，CLA 快了約 ${((2 * n - 1) / t.sum).toFixed(1)} 倍（以最慢的和比）。代價是更多的閘${two ? "；位元再多，就再疊一層，每層只多幾個 gate delay" : ""}。`, null);
    return r.frames;
  }

  function parseNum(text, n, name) {
    const s = String(text).trim(), hi = (1 << n) - 1;
    if (s === "") return { err: `請輸入 ${name}（十進位，或 0b、0x 開頭）。` };
    let v;
    if (/^0b[01]+$/i.test(s)) {
      const bits = s.slice(2);
      if (bits.length > n) return { err: `${name} = ${esc(s)} 有 ${bits.length} 位，超過 ${n} 位元。` };
      v = parseInt(bits, 2);
    } else if (/^0x[0-9a-f]+$/i.test(s)) v = parseInt(s.slice(2), 16);
    else if (/^\d+$/.test(s)) v = Number(s);
    else if (/^-\d+$/.test(s)) return { err: `${name} = ${esc(s)}：請輸入 0～${hi} 的無號數。負數可以先換成二補數的位元（例如 4 位元的 −3 是 0b1101）。` };
    else return { err: `${name} = 「${esc(s)}」看不懂：請輸入十進位整數，或 0b、0x 開頭的數。` };
    if (!(v >= 0 && v <= hi)) return { err: `${name} = ${esc(s)} 超出 ${n} 位元無號數的範圍 0～${hi}。` };
    return { v };
  }

  register("cla-adder", function (root) {
    let n = 16, mode = "cla", c0 = 0;
    const player = new Player(root, {
      title: "Ripple vs Carry-Lookahead 漣波與前瞻進位",
      width: geom(16).W, height: 440, wide: true,
      code: CODE_CLA2,
      legend: [["compare", "正在算的這一位"], ["active", "g = 1／第二層算出的進位"], ["visited", "p = 1"], ["new", "這一步出現的訊號"], ["found", "完成"]],
    });
    const inA = ui.input(player, { placeholder: "A", value: "23100", width: 92 });
    const inB = ui.input(player, { placeholder: "B", value: "14313", width: 92 });
    inA.title = inB.title = "十進位，或 0b、0x 開頭";
    const DEF = { 4: ["11", "6"], 8: ["90", "60"], 16: ["23100", "14313"] };
    const nBtn = ui.button(player, "位元數：16", () => {
      n = n === 4 ? 8 : n === 8 ? 16 : 4; nBtn.textContent = "位元數：" + n;
      // 原本的數放不進新的位元數時，換成這個位元數的預設例子，避免一切換就出錯
      if (parseNum(inA.value, n, "A").err || parseNum(inB.value, n, "B").err) [inA.value, inB.value] = DEF[n];
      go();
    }, "ghost");
    const cBtn = ui.button(player, "c0 = 0", () => { c0 ^= 1; cBtn.textContent = "c0 = " + c0; go(); }, "ghost");
    function go() {
      const A = parseNum(inA.value, n, "A");
      if (A.err) { flash(inA); player.load(errFrame(A.err), { autoplay: false }); return; }
      const B = parseNum(inB.value, n, "B");
      if (B.err) { flash(inB); player.load(errFrame(B.err), { autoplay: false }); return; }
      const W = geom(n).W;
      if (mode === "ripple") { player.setCode(CODE_RIPPLE); player.resize(W, 290); player.load(rippleFrames(A.v, B.v, c0, n)); }
      else { player.setCode(n === 4 ? CODE_CLA4 : CODE_CLA2); player.resize(W, n === 4 ? 396 : 440); player.load(claFrames(A.v, B.v, c0, n)); }
    }
    ui.button(player, "Ripple 逐位", () => { mode = "ripple"; go(); });
    ui.button(player, "CLA 前瞻", () => { mode = "cla"; go(); });
    const ex = (x, y, k, cc) => () => { inA.value = x; inB.value = y; n = k; c0 = cc; nBtn.textContent = "位元數：" + n; cBtn.textContent = "c0 = " + c0; go(); };
    ui.button(player, "最長進位鏈 65535 + 1", ex("65535", "1", 16, 0), "ghost");
    ui.button(player, "4 位元 1011 + 0110", ex("0b1011", "0b0110", 4, 0), "ghost");
    ui.button(player, "8 位元 0x5A + 0x3C", ex("0x5A", "0x3C", 8, 0), "ghost");
    [inA, inB].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));
    const demo = claFrames(23100, 14313, 0, 16);
    demo[0].caption = iconHTML("play") + " 按播放看示範：16 位元兩層 CLA 計算 23100 + 14313，每個訊號下方的 t 是它在第幾個 gate delay 出現。按「Ripple 逐位」看同一組數字用漣波進位要多久；可以改位元數（4／8／16）、c0，或輸入自己的數（十進位、0b、0x）。";
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 靜態圖
  // =================================================================
  // 圖 1：4 位元漣波進位鏈
  figure("cla-ripple-chain", () => {
    const nodes = [], edges = [], labels = [];
    const X = (i) => 600 - i * 150;
    nodes.push({ id: "c4", label: "c4", x: 46, y: 120, shape: "circle", r: 20, state: "found" });
    nodes.push({ id: "c0", label: "c0", x: 700, y: 120, shape: "circle", r: 20, state: "default", sub: "t0" });
    for (let i = 0; i < 4; i++) {
      nodes.push({ id: "in" + i, label: `a${i} b${i}`, x: X(i), y: 36, shape: "box", w: 70, h: 28, state: "default" });
      nodes.push({ id: "fa" + i, label: "FA" + i, x: X(i), y: 120, shape: "box", w: 84, h: 52, state: "compare" });
      nodes.push({ id: "s" + i, label: "s" + i, x: X(i), y: 200, shape: "box", w: 52, h: 28, state: "default", sub: "t" + (i === 0 ? 2 : 2 * i + 1) });
      edges.push({ from: "in" + i, to: "fa" + i, directed: true });
      edges.push({ from: "fa" + i, to: "s" + i, directed: true });
    }
    edges.push({ from: "c0", to: "fa0", directed: true, state: "active" });
    for (let i = 0; i < 3; i++) edges.push({ from: "fa" + i, to: "fa" + (i + 1), directed: true, state: "active" });
    edges.push({ from: "fa3", to: "c4", directed: true, state: "active" });
    for (let i = 1; i <= 4; i++) labels.push({ id: "lc" + i, x: i === 4 ? 46 : X(i - 1) - 75, y: i === 4 ? 84 : 98, text: `c${i}：t${2 * i}`, cls: "warn" });
    labels.push({ id: "note", x: 370, y: 252, text: "進位只能一位一位往左傳：每經過一個全加器多 2 個 gate delay", cls: "strong" });
    return { width: 740, height: 270, nodes, edges, labels };
  });

  // 圖 2：4 位元 CLA 單元
  figure("cla-4bit-structure", () => {
    const nodes = [], edges = [], labels = [];
    const X = (i) => 530 - i * 120;
    nodes.push({ id: "unit", label: "前瞻進位單元：c1～c4 同時算出", x: 350, y: 186, shape: "box", w: 460, h: 46, state: "active" });
    nodes.push({ id: "c0", label: "c0", x: 650, y: 186, shape: "circle", r: 20, state: "default" });
    nodes.push({ id: "GP", label: "G、P", x: 62, y: 186, shape: "box", w: 64, h: 32, state: "visited", sub: "P t2，G t3" });
    nodes.push({ id: "c4", label: "c4", x: 62, y: 276, shape: "circle", r: 20, state: "found", sub: "t3" });
    edges.push({ from: "c0", to: "unit", directed: true });
    edges.push({ from: "unit", to: "GP", directed: true });
    for (let i = 0; i < 4; i++) {
      nodes.push({ id: "in" + i, label: `a${i} b${i}`, x: X(i), y: 34, shape: "box", w: 70, h: 28, state: "default" });
      nodes.push({ id: "gp" + i, label: `g${i} p${i}`, x: X(i), y: 104, shape: "box", w: 70, h: 30, state: "visited" });
      nodes.push({ id: "s" + i, label: "s" + i, x: X(i), y: 276, shape: "box", w: 60, h: 30, state: "default" });
      edges.push({ from: "in" + i, to: "gp" + i, directed: true });
      edges.push({ from: "gp" + i, to: "unit", directed: true });
      edges.push({ from: "unit", to: "s" + i, directed: true });
    }
    edges.push({ from: "unit", to: "c4", directed: true, state: "active" });
    labels.push({ id: "t1", x: 610, y: 104, text: "t1", cls: "strong", anchor: "start" });
    labels.push({ id: "t3", x: 610, y: 150, text: "c1～c4：t3", cls: "strong", anchor: "start" });
    labels.push({ id: "t4", x: 610, y: 276, text: "t4", cls: "strong", anchor: "start" });
    labels.push({ id: "pp", x: 350, y: 322, text: "s(i) = (a ⊕ b) ⊕ c(i)：a ⊕ b 在 t1 就算好；s0 只等 c0，t2 就好", anchor: "middle" });
    return { width: 700, height: 340, nodes, edges, labels };
  });

  // 圖 3：16 位元兩層 CLA
  figure("cla-two-level-16", () => {
    const nodes = [], edges = [], labels = [];
    const GX = (k) => 140 + (3 - k) * 165;
    nodes.push({ id: "top", label: "第二層前瞻單元（邏輯和 4 位元 CLA 單元相同）", x: 380, y: 46, shape: "box", w: 560, h: 44, state: "active" });
    nodes.push({ id: "c0", label: "c0", x: 720, y: 150, shape: "circle", r: 20, state: "default", sub: "t0" });
    nodes.push({ id: "c16", label: "c16", x: 46, y: 46, shape: "circle", r: 22, state: "found", sub: "t5" });
    edges.push({ from: "top", to: "c16", directed: true, state: "active" });
    edges.push({ from: "c0", to: "top", directed: true });
    for (let k = 0; k < 4; k++) {
      const x = GX(k);
      nodes.push({ id: "g" + k, label: `CLA ${k}（${4 * k + 3}～${4 * k}）`, x, y: 250, shape: "box", w: 150, h: 44, state: "compare" });
      nodes.push({ id: "gp" + k, label: `G${k} P${k}`, x: x - 36, y: 150, shape: "box", w: 66, h: 28, state: "visited" });
      edges.push({ from: "g" + k, to: "gp" + k, directed: true });
      edges.push({ from: "gp" + k, to: "top", directed: true });
      if (k > 0) {
        nodes.push({ id: "ci" + k, label: "c" + 4 * k, x: x + 38, y: 150, shape: "box", w: 50, h: 28, state: "active", sub: "t5" });
        edges.push({ from: "top", to: "ci" + k, directed: true, state: "active" });
        edges.push({ from: "ci" + k, to: "g" + k, directed: true, state: "active" });
      }
      labels.push({ id: "in" + k, x, y: 300, text: k === 0 ? "c1～c3：t3" : `c${4 * k + 1}～c${4 * k + 3}：t7`, cls: k === 0 ? "" : "warn" });
    }
    edges.push({ from: "c0", to: "g0", directed: true });
    labels.push({ id: "bot", x: 380, y: 340, text: "g、p：t1　→　G、P：t2／t3　→　c4、c8、c12、c16：t5　→　組內進位：t7　→　和：t8", cls: "strong" });
    return { width: 760, height: 360, nodes, edges, labels };
  });

  // 圖 4：16 位元 carry-select
  figure("cla-carry-select", () => {
    const nodes = [], edges = [], labels = [];
    nodes.push({ id: "lo", label: "低 8 位元 ripple", x: 590, y: 110, shape: "box", w: 180, h: 46, state: "compare", sub: "c8：t16" });
    nodes.push({ id: "c0", label: "c0", x: 720, y: 110, shape: "circle", r: 20, state: "default" });
    nodes.push({ id: "h0", label: "高 8 位元（進位 0）", x: 120, y: 110, shape: "box", w: 200, h: 42, state: "visited", sub: "t16" });
    nodes.push({ id: "h1", label: "高 8 位元（進位 1）", x: 340, y: 110, shape: "box", w: 200, h: 42, state: "visited", sub: "t16" });
    nodes.push({ id: "mux", label: "MUX", x: 230, y: 216, shape: "box", w: 110, h: 38, state: "active", sub: "t18" });
    nodes.push({ id: "out", label: "s15～s8、c16", x: 230, y: 296, shape: "box", w: 150, h: 30, state: "found" });
    nodes.push({ id: "lout", label: "s7～s0", x: 590, y: 296, shape: "box", w: 110, h: 30, state: "found" });
    edges.push({ from: "c0", to: "lo", directed: true });
    edges.push({ from: "h0", to: "mux", directed: true });
    edges.push({ from: "h1", to: "mux", directed: true });
    edges.push({ from: "lo", to: "mux", directed: true, state: "active" });
    edges.push({ from: "mux", to: "out", directed: true });
    edges.push({ from: "lo", to: "lout", directed: true });
    labels.push({ id: "sel", x: 452, y: 186, text: "c8 選哪一組", cls: "warn" });
    labels.push({ id: "n", x: 380, y: 40, text: "三個 8 位元加法器同時開始", cls: "strong" });
    return { width: 760, height: 330, nodes, edges, labels };
  });
})();
