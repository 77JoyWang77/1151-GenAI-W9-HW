/* =====================================================================
   Multiplication and Division Hardware（乘法與除法硬體）主題的視覺化
   - booth-trace  : 預設 Booth；可切換改良版乘法器、restoring／non-restoring 除法
   - booth-divide : 同一個模擬器，預設 restoring 除法（放在除法那一節）
   每一步畫出暫存器的每個位元，下方累積成考題常見的追蹤表。
   - 靜態圖：第一版與改良版乘法器、Booth 的重新編碼、加法器樹、乘除共用的暫存器
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // @@CODE-BEGIN（由 .work/build.py 從 code/computer-organization/booth-multiplication.c 原封不動抽出）
  const CODE_IMP = [
    "uint32_t mulImproved(uint32_t mcand, uint32_t mplier, int n) {",
    "  uint32_t maskN = (1u << n) - 1;",
    "  uint32_t hi = 0, lo = mplier & maskN;       /* Product：左半清 0，右半放 Multiplier */",
    "  for (int i = 0; i < n; i++) {",
    "    uint32_t carry = 0;",
    "    if (lo & 1u) {                            /* 看 Product 最右邊那一位 */",
    "      hi += mcand;                            /* 左半 + Multiplicand（n 位元 ALU） */",
    "      carry = hi >> n;                        /* ALU 的進位，右移時補進最左邊 */",
    "      hi &= maskN;",
    "    }",
    "    lo = (lo >> 1) | ((hi & 1u) << (n - 1));  /* Product 整個右移 1 位 */",
    "    hi = (hi >> 1) | (carry << (n - 1));",
    "  }",
    "  return (hi << n) | lo;                      /* 2n 位元乘積 */",
    "}"
  ];
  const CODE_BOOTH = [
    "int32_t booth(int32_t m, int32_t q, int n, int *adds, int *subs) {",
    "  uint32_t mask = (1u << n) - 1, sign = 1u << (n - 1);",
    "  uint32_t M = (uint32_t)m & mask;",
    "  uint32_t A = 0, Q = (uint32_t)q & mask, Q_1 = 0;  /* A 清 0，Q 放乘數，Q-1 補 0 */",
    "  *adds = *subs = 0;",
    "  for (int i = 0; i < n; i++) {",
    "    uint32_t pair = ((Q & 1u) << 1) | Q_1;          /* 看 (Q0, Q-1) */",
    "    if (pair == 2u) {                               /* 10：一串 1 的開頭 */",
    "      A = (A - M) & mask; (*subs)++;                /*     A = A - M */",
    "    } else if (pair == 1u) {                        /* 01：一串 1 的結尾 */",
    "      A = (A + M) & mask; (*adds)++;                /*     A = A + M */",
    "    }                                               /* 00、11：不加不減 */",
    "    Q_1 = Q & 1u;                                   /* A、Q、Q-1 一起算術右移 1 位 */",
    "    Q = (Q >> 1) | ((A & 1u) << (n - 1));",
    "    A = (A >> 1) | (A & sign);                      /* A 的符號位複製一份 */",
    "  }",
    "  return toSigned((A << n) | Q, 2 * n);             /* 2n 位元乘積 = A:Q */",
    "}"
  ];
  const CODE_RDIV = [
    "void restoringDiv(uint32_t dividend, uint32_t divisor, int n,",
    "                  uint32_t *quo, uint32_t *rem, int *adds, int *subs) {",
    "  uint32_t maskN = (1u << n) - 1;",
    "  int32_t A = 0, M = (int32_t)divisor;          /* A 多 1 位當符號，判斷夠不夠減 */",
    "  uint32_t Q = dividend & maskN;                /* Q 一開始放被除數 */",
    "  *adds = *subs = 0;",
    "  for (int i = 0; i < n; i++) {",
    "    A = A * 2 + (int32_t)((Q >> (n - 1)) & 1u); /* 1. A:Q 一起左移 1 位 */",
    "    Q = (Q << 1) & maskN;",
    "    A -= M; (*subs)++;                          /* 2. 試減：A = A - M */",
    "    if (A < 0) {                                /* 3a. 不夠減：商 0 */",
    "      A += M; (*adds)++;                        /*     加回去還原 */",
    "    } else {",
    "      Q |= 1u;                                  /* 3b. 夠減：商 1 */",
    "    }",
    "  }",
    "  *quo = Q; *rem = (uint32_t)A;                 /* Q 是商，A 是餘數 */",
    "}"
  ];
  const CODE_NRDIV = [
    "void nonRestoringDiv(uint32_t dividend, uint32_t divisor, int n,",
    "                     uint32_t *quo, uint32_t *rem, int *adds, int *subs) {",
    "  uint32_t maskN = (1u << n) - 1;",
    "  int32_t A = 0, M = (int32_t)divisor;",
    "  uint32_t Q = dividend & maskN;",
    "  *adds = *subs = 0;",
    "  for (int i = 0; i < n; i++) {",
    "    int wasNeg = A < 0;                         /* 記下上一輪結束時 A 的正負 */",
    "    A = A * 2 + (int32_t)((Q >> (n - 1)) & 1u); /* 1. A:Q 一起左移 1 位 */",
    "    Q = (Q << 1) & maskN;",
    "    if (wasNeg) {",
    "      A += M; (*adds)++;                        /* 2a. 上一輪是負的：A = A + M */",
    "    } else {",
    "      A -= M; (*subs)++;                        /* 2b. 上一輪 ≥ 0：A = A - M */",
    "    }",
    "    if (A >= 0) Q |= 1u;                        /* 3. A ≥ 0 商 1，否則商 0 */",
    "  }",
    "  if (A < 0) {                                  /* 4. 最後 A 是負的：加回一次 */",
    "    A += M; (*adds)++;",
    "  }",
    "  *quo = Q; *rem = (uint32_t)A;",
    "}"
  ];
  // @@CODE-END

  const ln = (code, s) => code.findIndex((l) => l.includes(s)) + 1;
  const M_ = (v) => (v < 0 ? "−" + -v : String(v));            // 負號用 U+2212
  const P_ = (v) => (v < 0 ? "(" + M_(v) + ")" : String(v));
  const mask = (n) => (1 << n) - 1;
  const bits = (u, n) => (u & mask(n)).toString(2).padStart(n, "0");
  const sbits = (v, n) => bits(v < 0 ? v + (1 << n) : v, n);    // 有號值 → n 位元 pattern
  const toS = (u, n) => ((u >> (n - 1)) & 1 ? u - (1 << n) : u);
  const errFrame = (msg) => [{ nodes: [], edges: [], labels: [{ id: "e", x: 380, y: 60, text: "輸入有誤，請看下方說明", cls: "warn" }], caption: `${iconHTML("alert")} ${msg}`, line: null }];

  // =================================================================
  // 共用的畫法：暫存器（一格一位元）＋ 追蹤表
  // =================================================================
  const CW = 26, CP = 28, CH = 28;                 // 格子寬、間距、高
  const ROW0 = 176, RH = 21;                       // 追蹤表第一列的 y、列高

  // cells：在 (x0, y) 畫一排位元；states：每一位的狀態（索引 0 = 最左邊）
  function cells(nodes, id, x0, y, str, states) {
    for (let i = 0; i < str.length; i++) {
      nodes.push({ id: `${id}${i}`, shape: "box", x: x0 + i * CP + CW / 2, y, w: CW, h: CH, label: str[i], state: (states && states[i]) || "default" });
    }
  }
  const allSt = (n, s) => Array(n).fill(s);

  // =================================================================
  // 模擬：每個模式產生「事件」序列，再統一畫成 frames
  // =================================================================
  function runImproved(mc, mp, n) {
    const C = CODE_IMP, ev = [];
    let hi = 0, lo = mp, carry = 0;
    const snap = () => ({ c: carry, hi, lo });
    ev.push({ kind: "init", row: ["0", "", "初始：左半清 0，右半放 multiplier"], ...snap(), line: ln(C, "uint32_t hi = 0, lo"),
      cap: `Product 暫存器左半清 0、右半放 multiplier ${bits(mp, n)}（${mp}），Multiplicand = ${bits(mc, n)}（${mc}）。每一輪看 Product <b>最右邊那一位</b>，共做 ${n} 輪。` });
    let adds = 0;
    for (let i = 1; i <= n; i++) {
      carry = 0;
      if (lo & 1) {
        ev.push({ kind: "test", i, ...snap(), line: ln(C, "if (lo & 1u)"), cap: `第 ${i} 輪：Product 最右邊是 <b>1</b>，所以要把 Multiplicand 加到左半。` });
        hi += mc; carry = hi >> n; hi &= mask(n); adds++;
        ev.push({ kind: "add", i, row: [String(i), "", "最右位 1 → 左半 + Mcand"], ...snap(), line: [ln(C, "hi += mcand"), ln(C, "carry = hi >> n")],
          cap: `左半 + Multiplicand = ${bits(hi + (carry << n) - mc, n)} + ${bits(mc, n)} = ${carry ? "<b>1</b> " : ""}${bits(hi, n)}。${carry ? "n 位元 ALU 產生<b>進位</b>，先放在左邊多出來的那一格，右移時會補進最左邊，所以 Product 其實要 2n + 1 位。" : "沒有進位。"}` });
      } else {
        ev.push({ kind: "test", i, row: [String(i), "", "最右位 0 → 不加"], ...snap(), line: ln(C, "if (lo & 1u)"), cap: `第 ${i} 輪：Product 最右邊是 <b>0</b>，這一位乘出來的部分積是 0，不必加，直接右移。` });
      }
      lo = (lo >> 1) | ((hi & 1) << (n - 1));
      hi = (hi >> 1) | (carry << (n - 1));
      const c0 = carry; carry = 0;
      ev.push({ kind: "shift", i, row: ["", "", "整個右移 1 位"], ...snap(), line: [ln(C, "lo = (lo >> 1)"), ln(C, "hi = (hi >> 1)")],
        cap: `Product 整個<b>右移 1 位</b>（邏輯右移，左邊補${c0 ? "剛才的進位 1" : " 0"}）：用過的 multiplier 位元從右邊掉出去；部分積往右挪一位，相對來說等於被乘數往左挪一位，下一輪加進來的權重是這一輪的 2 倍。` });
    }
    const p = (hi << n) | lo;
    ev.push({ kind: "done", ...snap(), line: ln(C, "return (hi << n) | lo"),
      cap: `${n} 輪做完，Product = ${bits(hi, n)} ${bits(lo, n)} = <b>${p}</b> = ${mc} × ${mp}。一共做了 ${adds} 次加法（multiplier 有幾個 1 就加幾次）。` });
    return { ev, n, adds };
  }

  function runBooth(m, q, n) {
    const C = CODE_BOOTH, ev = [];
    const Mu = m & mask(n);
    let A = 0, Q = q & mask(n), Q1 = 0, adds = 0, subs = 0;
    const snap = () => ({ A, Q, Q1 });
    ev.push({ kind: "init", row: ["0", "", "初始"], ...snap(), line: ln(C, "uint32_t A = 0, Q"),
      cap: `M = ${bits(Mu, n)}（${M_(m)}），−M = ${bits(-m, n)}。A 清 0、Q 放乘數 ${bits(Q, n)}（${M_(q)}）、Q<sub>−1</sub> 補 0。每一輪看 (Q<sub>0</sub>, Q<sub>−1</sub>)，共 ${n} 輪。` });
    for (let i = 1; i <= n; i++) {
      const pair = `${Q & 1}${Q1}`;
      const why = { "10": "一串 1 的<b>開頭</b>（從右往左看，0 → 1），要減 M", "01": "一串 1 的<b>結尾</b>（1 → 0），要加 M", "00": "在一串 0 的中間，不加不減", "11": "在一串 1 的中間，不加不減" }[pair];
      ev.push({ kind: "test", i, pair, ...snap(), line: ln(C, "uint32_t pair"),
        cap: `第 ${i} 輪：(Q<sub>0</sub>, Q<sub>−1</sub>) = (${pair[0]}, ${pair[1]})，${why}。` });
      let did = false;
      if (pair === "10") {
        const old = A; A = (A - Mu) & mask(n); subs++; did = true;
        ev.push({ kind: "add", i, pair, row: [String(i), pair, "A = A − M"], ...snap(), line: ln(C, "A = (A - M)"),
          cap: `A = A − M = ${bits(old, n)} + ${bits(-m, n)}（加 −M）= <b>${bits(A, n)}</b>，進位丟掉。` });
      } else if (pair === "01") {
        const old = A; A = (A + Mu) & mask(n); adds++; did = true;
        ev.push({ kind: "add", i, pair, row: [String(i), pair, "A = A + M"], ...snap(), line: ln(C, "A = (A + M)"),
          cap: `A = A + M = ${bits(old, n)} + ${bits(Mu, n)} = <b>${bits(A, n)}</b>，進位丟掉。` });
      }
      const sign = (A >> (n - 1)) & 1;
      Q1 = Q & 1;
      Q = (Q >> 1) | ((A & 1) << (n - 1));
      A = (A >> 1) | (sign << (n - 1));
      ev.push({ kind: "shift", i, pair, row: did ? ["", "", "算術右移"] : [String(i), pair, "只算術右移"], ...snap(), line: [ln(C, "Q_1 = Q & 1u;"), ln(C, "Q = (Q >> 1)"), ln(C, "A = (A >> 1)")],
        cap: `A、Q、Q<sub>−1</sub> 一起<b>算術右移</b> 1 位：A 最左邊補原本的符號位 ${sign}（不是補 0，否則負的部分積會變成正的），A<sub>0</sub> 移進 Q 的最左邊，Q<sub>0</sub> 移進 Q<sub>−1</sub>。` });
    }
    const p = toS((A << n) | Q, 2 * n);
    const ones = (q & mask(n)).toString(2).split("").filter((c) => c === "1").length;
    ev.push({ kind: "done", ...snap(), line: ln(C, "return toSigned"),
      cap: `${n} 輪做完，A:Q = ${bits(A, n)} ${bits(Q, n)}，當 ${2 * n} 位元二補數讀 = <b>${M_(p)}</b> = ${M_(m)} × ${P_(q)}。共 ${adds} 次加法、${subs} 次減法（乘數 pattern 有 ${ones} 個 1，移位相加要加 ${ones} 次${q < 0 ? "，而且負的乘數不能直接當無號數乘，要另外處理符號" : ""}）。` });
    return { ev, n, adds, subs, M: Mu };
  }

  function runDiv(dd, dv, n, restore) {
    const C = restore ? CODE_RDIV : CODE_NRDIV, ev = [];
    let A = 0, Q = dd, adds = 0, subs = 0;
    const snap = () => ({ A, Q });
    const W = n + 1;
    ev.push({ kind: "init", row: ["0", "初始"], ...snap(), line: ln(C, "int32_t A = 0, M"),
      cap: `A（${W} 位元，多 1 位當符號）清 0，Q 放被除數 ${bits(dd, n)}（${dd}），M = ${sbits(dv, W)}（${dv}）。共做 ${n} 輪，每一輪產生 1 個商位元。` });
    for (let i = 1; i <= n; i++) {
      const wasNeg = A < 0;
      const top = (Q >> (n - 1)) & 1;
      A = A * 2 + top; Q = (Q << 1) & mask(n);
      ev.push({ kind: "shift", i, row: [String(i), "A:Q 左移"], ...snap(), line: ln(C, "A = A * 2 +"),
        cap: `第 ${i} 輪：A:Q 一起<b>左移 1 位</b>，Q 最左邊的 ${top} 移進 A，Q 最右邊空出來等著放商位元。現在 A = ${M_(A)}。` });
      if (restore || !wasNeg) {
        const old = A; A -= dv; subs++;
        ev.push({ kind: "add", i, row: ["", "A = A − M"], ...snap(), line: restore ? ln(C, "A -= M; (*subs)++;") : ln(C, "2b."),
          cap: restore ? `試減：A = ${M_(old)} − ${dv} = <b>${M_(A)}</b>。先減了再看夠不夠。` : `上一輪結束時 A ≥ 0（${i === 1 ? "一開始是 0" : "夠減"}），這一輪做<b>減法</b>：A = ${M_(old)} − ${dv} = <b>${M_(A)}</b>。` });
      } else {
        const old = A; A += dv; adds++;
        ev.push({ kind: "add", i, row: ["", "A = A + M"], ...snap(), line: ln(C, "2a."),
          cap: `上一輪結束時 A 是負的、而且<b>沒有還原</b>，所以這一輪改做<b>加法</b>：A = ${M_(old)} + ${dv} = <b>${M_(A)}</b>。（左移後的 2A + M 正好等於「還原後再左移、再減」的 2(A + M) − M。）` });
      }
      if (restore) {
        if (A < 0) {
          const old = A; A += dv; adds++;
          ev.push({ kind: "fix", i, row: ["", "A < 0：還原，Q0 = 0"], ...snap(), line: [ln(C, "if (A < 0) {"), ln(C, "加回去還原")],
            cap: `A = ${M_(old)} &lt; 0，代表不夠減：商位元是 <b>0</b>，把 M 加回去還原成 ${M_(A)}。` });
        } else {
          Q |= 1;
          ev.push({ kind: "fix", i, row: ["", "A ≥ 0：Q0 = 1"], ...snap(), line: ln(C, "Q |= 1u;"),
            cap: `A = ${M_(A)} ≥ 0，夠減：商位元是 <b>1</b>，保留減完的值。` });
        }
      } else {
        if (A >= 0) Q |= 1;
        ev.push({ kind: "fix", i, row: ["", A >= 0 ? "A ≥ 0：Q0 = 1" : "A < 0：Q0 = 0（不還原）"], ...snap(), line: ln(C, "if (A >= 0) Q |= 1u;"),
          cap: A >= 0 ? `A = ${M_(A)} ≥ 0：商位元是 <b>1</b>。` : `A = ${M_(A)} &lt; 0：商位元是 <b>0</b>，但<b>不還原</b>，留到下一輪用加法補回來。` });
      }
    }
    if (!restore && A < 0) {
      const old = A; A += dv; adds++;
      ev.push({ kind: "fix", i: n + 1, row: ["修正", "A < 0：A = A + M"], ...snap(), line: [ln(C, "4. 最後"), ln(C, "4. 最後") + 1],
        cap: `最後一輪結束時 A = ${M_(old)} 是負的，餘數不能是負的，所以<b>最後再加一次 M</b>：A = ${M_(A)}。` });
    }
    ev.push({ kind: "done", ...snap(), line: ln(C, "*quo = Q; *rem"),
      cap: `做完：Q = ${bits(Q, n)} = <b>${Q}</b> 是商，A = ${M_(A)} 是餘數。驗算 ${Q} × ${dv} + ${A} = ${Q * dv + A}。共 ${subs} 次減法、${adds} 次加法。` });
    return { ev, n, adds, subs };
  }

  // =================================================================
  // 把事件畫成 frames
  // =================================================================
  const LEGEND = [["compare", "正在檢查的位元"], ["active", "剛被加減改到"], ["new", "移位移進來的位元"], ["found", "結果"]];

  function drawFrames(mode, res, inp) {
    const n = res.n, r = new Recorder();
    const rows = [];                              // 追蹤表累積的列
    const header = mode === "imp" ? ["步驟", "", "動作", "Multiplicand", "Product"]
      : mode === "booth" ? ["步驟", "Q0 Q−1", "動作", "A", "Q", "Q−1"]
      : ["步驟", "動作", "A", "Q"];
    const X0 = 170;                               // 暫存器第一格的 x

    res.ev.forEach((e, k) => {
      const nodes = [], labels = [];
      const last = k === res.ev.length - 1;
      if (mode === "imp") {
        // 第一列：Multiplicand 對齊 Product 左半；第二列：進位格 + 左半 + 右半
        labels.push({ id: "rm", x: 20, y: 52, text: "Multiplicand", anchor: "start" });
        cells(nodes, "m", X0 + CP, 52, bits(inp.x, n), allSt(n, e.kind === "add" ? "compare" : "default"));
        labels.push({ id: "rp", x: 20, y: 120, text: "Product", anchor: "start" });
        labels.push({ id: "hc", x: X0 + CW / 2, y: 92, text: "進位", anchor: "middle" });
        labels.push({ id: "hh", x: X0 + CP + (n * CP) / 2, y: 92, text: "左半：部分積", anchor: "middle" });
        labels.push({ id: "hl", x: X0 + CP + n * CP + 8 + (n * CP) / 2, y: 92, text: "右半：乘數", anchor: "middle" });
        const hiSt = allSt(n, e.kind === "add" ? "active" : last ? "found" : "default");
        const loSt = allSt(n, last ? "found" : "default");
        if (e.kind === "test") loSt[n - 1] = "compare";
        if (e.kind === "shift") { hiSt[0] = "new"; loSt[0] = "new"; }
        nodes.push({ id: "pc", shape: "box", x: X0 + CW / 2, y: 120, w: CW, h: CH, label: String(e.c), state: e.c ? "active" : "ghost" });
        cells(nodes, "ph", X0 + CP, 120, bits(e.hi, n), hiSt);
        cells(nodes, "pl", X0 + CP + n * CP + 8, 120, bits(e.lo, n), loSt);
      } else if (mode === "booth") {
        labels.push({ id: "rm", x: 20, y: 52, text: `M = ${M_(inp.x)}`, anchor: "start" });
        cells(nodes, "m", X0, 52, bits(res.M, n), allSt(n, e.kind === "add" ? "compare" : "default"));
        labels.push({ id: "ra", x: 20, y: 120, text: "A : Q : Q−1", anchor: "start" });
        const qx = X0 + n * CP + 12, q1x = qx + n * CP + 12;
        labels.push({ id: "ha", x: X0 + (n * CP) / 2, y: 92, text: "A", cls: "title" });
        labels.push({ id: "hq", x: qx + (n * CP) / 2, y: 92, text: "Q", cls: "title" });
        labels.push({ id: "hq1", x: q1x + CW / 2, y: 92, text: "Q−1", cls: "title" });
        const aSt = allSt(n, e.kind === "add" ? "active" : last ? "found" : "default");
        const qSt = allSt(n, last ? "found" : "default");
        let q1St = "default";
        if (e.kind === "test") { qSt[n - 1] = "compare"; q1St = "compare"; }
        if (e.kind === "shift") { aSt[0] = "new"; qSt[0] = "new"; q1St = "new"; }
        cells(nodes, "a", X0, 120, bits(e.A, n), aSt);
        cells(nodes, "q", qx, 120, bits(e.Q, n), qSt);
        nodes.push({ id: "qm1", shape: "box", x: q1x + CW / 2, y: 120, w: CW, h: CH, label: String(e.Q1), state: q1St });
        labels.push({ id: "cnt", x: 740, y: 52, text: `目前：加 ${countUpTo(res.ev, k, "add", "+")} 次、減 ${countUpTo(res.ev, k, "add", "-")} 次`, anchor: "end" });
      } else {
        const W = n + 1;
        labels.push({ id: "rm", x: 20, y: 52, text: `M = ${inp.y}`, anchor: "start" });
        cells(nodes, "m", X0, 52, sbits(inp.y, W), allSt(W, e.kind === "add" ? "compare" : "default"));
        labels.push({ id: "ra", x: 20, y: 120, text: "A : Q", anchor: "start" });
        const qx = X0 + W * CP + 12;
        labels.push({ id: "ha", x: X0 + (W * CP) / 2, y: 92, text: "A（餘數，多 1 位當符號）", cls: "" });
        labels.push({ id: "hq", x: qx + (n * CP) / 2, y: 92, text: "Q（被除數 → 商）", cls: "" });
        const aSt = allSt(W, e.kind === "add" ? "active" : last ? "found" : "default");
        const qSt = allSt(n, last ? "found" : "default");
        if (e.kind === "fix") { aSt[0] = "compare"; qSt[n - 1] = "new"; }
        if (e.kind === "shift") { aSt[W - 1] = "new"; }
        cells(nodes, "a", X0, 120, sbits(e.A, W), aSt);
        cells(nodes, "q", qx, 120, bits(e.Q, n), qSt);
      }

      // 追蹤表
      if (e.row) {
        if (mode === "imp") rows.push([e.row[0], e.row[2], bits(inp.x, n), `${e.c} ${bits(e.hi, n)} ${bits(e.lo, n)}`]);
        else if (mode === "booth") rows.push([e.row[0], e.row[1], e.row[2], bits(e.A, n), bits(e.Q, n), String(e.Q1)]);
        else rows.push([e.row[0], e.row[1], sbits(e.A, n + 1), bits(e.Q, n)]);
      }
      const COLS = mode === "imp" ? [[34, "middle"], [80, "start"], [420, "middle"], [610, "middle"]]
        : mode === "booth" ? [[34, "middle"], [100, "middle"], [150, "start"], [430, "middle"], [560, "middle"], [660, "middle"]]
        : [[34, "middle"], [80, "start"], [470, "middle"], [620, "middle"]];
      const head = mode === "imp" ? [header[0], header[2], header[3], header[4]] : header;
      head.forEach((t, c) => labels.push({ id: `th${c}`, x: COLS[c][0], y: ROW0 - 24, text: t, cls: "title", anchor: COLS[c][1] }));
      rows.forEach((row, ri) => {
        const cur = ri === rows.length - 1 && e.row;
        row.forEach((t, c) => {
          const isBits = /^[01 ]+$/.test(t) && t.length > 2;
          labels.push({ id: `t${ri}-${c}`, x: COLS[c][0], y: ROW0 + ri * RH, text: t, cls: cur && (isBits || c === 0) ? "strong" : "", anchor: COLS[c][1] });
        });
      });
      r.push({ nodes, edges: [], labels, caption: e.cap, line: e.line == null ? null : e.line });
    });
    return { frames: r.frames, rows: rows.length };
  }

  function countUpTo(ev, k, kind, sign) {
    let c = 0;
    for (let j = 0; j <= k; j++) if (ev[j].kind === kind && ev[j].row && (sign === "-" ? ev[j].row[2] === "A = A − M" : ev[j].row[2] === "A = A + M")) c++;
    return c;
  }

  // =================================================================
  // 動畫：輸入、模式切換、快捷例子
  // =================================================================
  const MODES = {
    imp: { name: "改良版乘法器", code: () => CODE_IMP, xl: "被乘數", yl: "乘數" },
    booth: { name: "Booth", code: () => CODE_BOOTH, xl: "被乘數 M", yl: "乘數 Q" },
    rdiv: { name: "Restoring 除法", code: () => CODE_RDIV, xl: "被除數", yl: "除數" },
    nrdiv: { name: "Non-restoring 除法", code: () => CODE_NRDIV, xl: "被除數", yl: "除數" },
  };

  function makeViz(defaultMode, demo) {
    return function (root) {
      let mode = defaultMode;
      const player = new Player(root, {
        title: "Multiplication and Division Trace 乘除法逐步追蹤",
        width: 760, height: 400, wide: true,
        code: MODES[mode].code(),
        legend: LEGEND,
      });
      const span = (t) => { const s = document.createElement("span"); s.textContent = t; player.toolbar.appendChild(s); return s; };
      const modeBtns = {};
      Object.keys(MODES).forEach((k) => {
        modeBtns[k] = ui.button(player, MODES[k].name, () => { setMode(k); run(); }, k === mode ? "primary" : "ghost");
      });
      span("n");
      const inN = ui.input(player, { value: String(demo.n), width: 46 });
      const lx = span(MODES[mode].xl);
      const inX = ui.input(player, { value: String(demo.x), width: 64 });
      const ly = span(MODES[mode].yl);
      const inY = ui.input(player, { value: String(demo.y), width: 64 });
      ui.button(player, "執行", () => run());
      const EX = [
        ["例：2 × (−3)", "booth", 4, 2, -3],
        ["例：5 × 9（5 位元）", "booth", 5, 5, 9],
        ["例：3 × 0b01010101", "booth", 8, 3, 85],
        ["例：6 × 5 改良版", "imp", 4, 6, 5],
        ["例：11 ÷ 3", defaultMode === "nrdiv" ? "nrdiv" : "rdiv", 4, 11, 3],
        ["例：7 ÷ 2 不還原", "nrdiv", 4, 7, 2],
      ];
      EX.forEach(([t, md, n, x, y]) => ui.button(player, t, () => { setMode(md); inN.value = n; inX.value = x; inY.value = y; run(); }, "ghost"));

      function setMode(k) {
        mode = k;
        Object.keys(modeBtns).forEach((j) => { modeBtns[j].className = "vop " + (j === k ? "primary" : "ghost"); });
        lx.textContent = MODES[k].xl; ly.textContent = MODES[k].yl;
        player.setCode(MODES[k].code());
      }

      // 解析一個運算元：十進位或 0b 位元；signed 時 0b 依 n 位元二補數解讀
      function parse(el, n, signed, name) {
        const s = el.value.trim().replace(/[−–]/g, "-").replace(/\s+/g, "");
        if (s === "") return { err: `「${name}」是空的，請輸入整數。` };
        if (/^0b[01]+$/i.test(s)) {
          const b = s.slice(2);
          if (b.length > n) return { err: `${name} ${esc(s)} 有 ${b.length} 位，超過 n = ${n}。` };
          const u = parseInt(b, 2);
          return { v: signed ? toS(u, n) : u };
        }
        if (!/^-?\d+$/.test(s)) return { err: `${name}「${esc(s)}」不是整數（可以寫 13、-3 或 0b1101）。` };
        return { v: Number(s) };
      }
      function flash(el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }

      function build() {
        const n = ui.int(inN, { min: 4, max: 8 });
        if (n === null) return errFrame("位元數 n 要是 4～8 的整數（再大畫面放不下；考題通常是 4～6 位元）。");
        const signed = mode === "booth";
        const a = parse(inX, n, signed, MODES[mode].xl), b = parse(inY, n, signed, MODES[mode].yl);
        if (a.err) { flash(inX); return errFrame(a.err); }
        if (b.err) { flash(inY); return errFrame(b.err); }
        const x = a.v, y = b.v, top = (1 << n) - 1, lo = -(1 << (n - 1)), hi = (1 << (n - 1)) - 1;
        let res;
        if (mode === "imp") {
          if (x < 0 || x > top) { flash(inX); return errFrame(`改良版乘法器做的是<b>無號</b>乘法，${n} 位元的被乘數要在 0～${top}。有號數請切換到 Booth。`); }
          if (y < 0 || y > top) { flash(inY); return errFrame(`乘數要在 0～${top}（${n} 位元無號）。`); }
          res = runImproved(x, y, n);
        } else if (mode === "booth") {
          if (y < lo || y > hi) { flash(inY); return errFrame(`乘數 Q 要在 ${M_(lo)}～${hi}（${n} 位元二補數）。`); }
          if (x === lo) { flash(inX); return errFrame(`被乘數 M = ${M_(lo)} 時，−M = ${-lo} 超出 ${n} 位元的範圍（最大 ${hi}），n 位元的 A 做 A − M 會溢位、算錯。硬體要把 A 和 M 多加 1 位才能處理，這個模擬器照考題用 n 位元的 A，所以請改用 ${M_(lo + 1)}～${hi}。`); }
          if (x < lo || x > hi) { flash(inX); return errFrame(`被乘數 M 要在 ${M_(lo + 1)}～${hi}（${n} 位元二補數）。`); }
          res = runBooth(x, y, n);
        } else {
          if (x < 0 || x > top) { flash(inX); return errFrame(`被除數要在 0～${top}（${n} 位元無號）。有號除法先取絕對值做無號除法，再補符號，見本頁「有號除法、除以 0 與 MIPS div」。`); }
          if (y === 0) { flash(inY); return errFrame(`<b>除以 0</b>：每一輪 A − 0 都 ≥ 0，商會變成全 1（${bits(top, n)}）、餘數是被除數，結果沒有意義。MIPS 的 div 不會因此產生例外，要由軟體在除法前先檢查。`); }
          if (y < 0 || y > top) { flash(inY); return errFrame(`除數要在 1～${top}（${n} 位元無號）。`); }
          res = runDiv(x, y, n, mode === "rdiv");
        }
        const out = drawFrames(mode, res, { x, y });
        player.resize(760, ROW0 + out.rows * RH + 6);
        return out.frames;
      }
      function run(opts) {
        const f = build();
        if (f.length === 1) player.resize(760, 160);
        player.load(f, opts);
        return f;
      }
      const f = run({ autoplay: false });
      if (f.length > 1) { f[0].caption = iconHTML("play") + " 按播放看示範，或直接按下一步。" + f[0].caption; player.load(f, { autoplay: false }); }
    };
  }

  register("booth-trace", makeViz("booth", { n: 4, x: 2, y: -3 }));
  register("booth-divide", makeViz("rdiv", { n: 4, x: 11, y: 3 }));

  // =================================================================
  // 靜態圖 1：第一版與改良版乘法器
  // =================================================================
  figure("booth-multiplication-hardware", () => {
    const nodes = [], edges = [], labels = [];
    const box = (id, x, y, w, label, sub, state) => nodes.push({ id, shape: "box", x, y, w, h: 40, label, sub, state: state || "default" });
    const dot = (id, x, y) => nodes.push({ id, shape: "circle", x, y, r: 3, label: "", state: "muted" });
    const E = (from, to, directed, state) => edges.push({ from, to, directed: directed !== false, state: state || "default" });
    labels.push({ id: "ta", x: 20, y: 20, text: "(a) 第一版：2n 位元的 Multiplicand 和 ALU", cls: "title", anchor: "start" });
    box("a-mc", 160, 70, 190, "Multiplicand（2n）", "", "muted");
    box("a-mp", 360, 70, 150, "Multiplier（n）", "", "compare");
    box("a-alu", 160, 160, 150, "2n-bit ALU", "", "muted");
    box("a-p", 190, 260, 190, "Product（2n）", "", "default");
    box("a-ct", 360, 160, 100, "Control", "", "default");
    dot("a-j1", 60, 260); dot("a-j2", 60, 160);
    E("a-mc", "a-alu"); E("a-alu", "a-p"); E("a-p", "a-j1", false); E("a-j1", "a-j2", false); E("a-j2", "a-alu");
    E("a-mp", "a-ct", true, "compare"); E("a-ct", "a-p");
    labels.push({ id: "a-n", x: 20, y: 308, text: "Multiplicand 每輪左移、Multiplier 每輪右移", anchor: "start" });
    labels.push({ id: "a-n2", x: 20, y: 330, text: "加法用 2n 位元，但每次只有 n 位有用", anchor: "start" });

    labels.push({ id: "tb", x: 450, y: 20, text: "(b) 改良版：n 位元 ALU，multiplier 放 Product 右半", cls: "title", anchor: "start" });
    box("b-mc", 580, 70, 190, "Multiplicand（n）", "", "default");
    box("b-alu", 580, 160, 150, "n-bit ALU", "", "default");
    box("b-p", 650, 260, 250, "Product（2n）", "", "active");
    box("b-ct", 790, 160, 100, "Control", "", "default");
    dot("b-j1", 480, 260); dot("b-j2", 480, 160); dot("b-j3", 830, 260);
    E("b-mc", "b-alu"); E("b-alu", "b-p"); E("b-p", "b-j1", false); E("b-j1", "b-j2", false); E("b-j2", "b-alu");
    E("b-p", "b-j3", false, "compare"); E("b-j3", "b-ct", true, "compare"); E("b-ct", "b-p");
    labels.push({ id: "b-n", x: 450, y: 308, text: "Product 每輪右移：左半是部分積、右半是 multiplier", anchor: "start" });
    labels.push({ id: "b-n2", x: 450, y: 330, text: "Multiplicand 不動；藍線：測試 Product 最低位", anchor: "start" });
    return { width: 860, height: 346, nodes, edges, labels };
  });

  // =================================================================
  // 靜態圖 2：Booth 的重新編碼（一串 1 = 開頭減、結尾加）
  // =================================================================
  figure("booth-multiplication-recoding", () => {
    const nodes = [], labels = [];
    const q = "00111100", n = 8, x0 = 150;
    labels.push({ id: "h0", x: 20, y: 40, text: "乘數 Q", anchor: "start" });
    labels.push({ id: "h1", x: 20, y: 90, text: "(Qi, Qi−1)", anchor: "start" });
    labels.push({ id: "h2", x: 20, y: 136, text: "Booth 位數", anchor: "start" });
    for (let i = 0; i < n; i++) {
      const bit = n - 1 - i;                      // 位元編號（左邊是 7）
      const x = x0 + i * 52;
      const qi = q[i], qm = i + 1 < n ? q[i + 1] : "0";
      const pair = qi + qm;
      const d = pair === "10" ? "−1" : pair === "01" ? "+1" : "0";
      labels.push({ id: "w" + i, x, y: 14, text: `2^${bit}`, anchor: "middle" });
      nodes.push({ id: "b" + i, shape: "box", x, y: 40, w: 40, h: 32, label: qi, state: qi === "1" ? "active" : "default" });
      labels.push({ id: "p" + i, x, y: 90, text: pair, cls: "strong", anchor: "middle" });
      nodes.push({ id: "d" + i, shape: "box", x, y: 136, w: 40, h: 32, label: d, state: d === "−1" ? "removed" : d === "+1" ? "found" : "muted" });
    }
    nodes.push({ id: "qm", shape: "box", x: x0 + n * 52, y: 40, w: 40, h: 32, label: "0", state: "ghost" });
    labels.push({ id: "qml", x: x0 + n * 52, y: 14, text: "Q−1", anchor: "middle" });
    labels.push({ id: "f1", x: 20, y: 184, text: "00111100 = 60 = 64 − 4 = 2^6 − 2^2：四個 1 只要一次減法（位元 2）和一次加法（位元 6）", anchor: "start" });
    labels.push({ id: "f2", x: 20, y: 208, text: "所以 Q × M = M × 2^6 − M × 2^2；一般的移位相加要做 4 次加法", anchor: "start" });
    return { width: 640, height: 226, nodes, labels };
  });

  // =================================================================
  // 靜態圖 3：快速乘法器（加法器樹）
  // =================================================================
  figure("booth-multiplication-tree", () => {
    const nodes = [], edges = [], labels = [];
    for (let i = 0; i < 8; i++) nodes.push({ id: "pp" + i, shape: "box", x: 60 + i * 80, y: 40, w: 66, h: 32, label: `PP${i}`, state: "compare" });
    for (let i = 0; i < 4; i++) {
      nodes.push({ id: "l1-" + i, shape: "box", x: 100 + i * 160, y: 120, w: 56, h: 32, label: "+", state: "default" });
      edges.push({ from: "pp" + 2 * i, to: "l1-" + i, directed: true }, { from: "pp" + (2 * i + 1), to: "l1-" + i, directed: true });
    }
    for (let i = 0; i < 2; i++) {
      nodes.push({ id: "l2-" + i, shape: "box", x: 180 + i * 320, y: 196, w: 56, h: 32, label: "+", state: "default" });
      edges.push({ from: "l1-" + 2 * i, to: "l2-" + i, directed: true }, { from: "l1-" + (2 * i + 1), to: "l2-" + i, directed: true });
    }
    nodes.push({ id: "l3", shape: "box", x: 340, y: 266, w: 56, h: 32, label: "+", state: "active" });
    edges.push({ from: "l2-0", to: "l3", directed: true }, { from: "l2-1", to: "l3", directed: true });
    nodes.push({ id: "out", shape: "box", x: 340, y: 330, w: 150, h: 32, label: "Product", state: "found" });
    edges.push({ from: "l3", to: "out", directed: true });
    labels.push({ id: "c1", x: 690, y: 120, text: "第 1 層：4 個", anchor: "end" });
    labels.push({ id: "c2", x: 690, y: 196, text: "第 2 層：2 個", anchor: "end" });
    labels.push({ id: "c3", x: 690, y: 266, text: "第 3 層：1 個", anchor: "end" });
    labels.push({ id: "n1", x: 20, y: 372, text: "PPi = Multiplier 第 i 位 AND Multiplicand（再左移 i 位）。8 個部分積：7 個加法器、log2 8 = 3 層", anchor: "start" });
    return { width: 700, height: 390, nodes, edges, labels };
  });

  // =================================================================
  // 靜態圖 4：乘除法共用的 2n 位元暫存器
  // =================================================================
  figure("booth-multiplication-shared-register", () => {
    const nodes = [], labels = [];
    const row = (id, y, l, r, ls, rs, title) => {
      labels.push({ id: id + "t", x: 20, y, text: title, anchor: "start" });
      nodes.push({ id: id + "l", shape: "box", x: 330, y, w: 170, h: 34, label: l, state: ls });
      nodes.push({ id: id + "r", shape: "box", x: 506, y, w: 170, h: 34, label: r, state: rs });
    };
    labels.push({ id: "hl", x: 330, y: 18, text: "左半（Hi）", cls: "title" });
    labels.push({ id: "hr", x: 506, y: 18, text: "右半（Lo）", cls: "title" });
    row("m0", 52, "0", "multiplier", "muted", "compare", "乘法開始");
    row("m1", 96, "乘積高 n 位", "乘積低 n 位", "found", "found", "乘法結束（每輪右移）");
    row("d0", 150, "0", "dividend", "muted", "compare", "除法開始");
    row("d1", 194, "remainder", "quotient", "found", "found", "除法結束（每輪左移）");
    labels.push({ id: "n1", x: 20, y: 236, text: "乘法看右半最低位決定加不加；除法看左半減完的符號決定商位元。MIPS 的 Hi、Lo 就是這兩半", anchor: "start" });
    return { width: 640, height: 256, nodes, labels };
  });
})();
