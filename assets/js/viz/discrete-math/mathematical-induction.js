/* =====================================================================
   Mathematical and Structural Induction（數學歸納法與結構歸納法）主題的視覺化
   - mi-domino : 骨牌模式。選命題（求和、平方和、不等式、整除、郵票）與起點 n0，
                 逐步顯示基底 → 歸納步驟的代數推導（標出用到歸納假設的那一行）→ 骨牌一張張倒下；
                 起點選錯時顯示在哪一步失敗
   - mi-stamps : 強歸納湊郵票。輸入面額 a、b 與目標 n，逐列標出哪些金額湊得出，
                 找到連續 a 個之後一路延伸，並算 Frobenius 數 ab − a − b
   - 靜態圖：mi-domino-idea、mi-ineq-table、mi-prime-tree、mi-equivalence、mi-horses、mi-full-tree
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/mathematical-induction.c 原封不動取出（.work/fill_code.py 產生）
  const C = {
    induct: /*CODE:induct*/[
        "int induct(const Prop *P, int n0, int N) {",
        "  long long v = P->first(n0);                /* 基底：直接算 */",
        "  if (!P->holds(n0, v)) return n0;           /* 基底不成立：第一張骨牌就沒倒 */",
        "  for (int k = n0; k < N; k++) {             /* 每一圈：已知 P(k)，推 P(k+1) */",
        "    v = P->next(k, v);                       /* 由第 k 項算第 k+1 項 */",
        "    if (!P->holds(k + 1, v)) return k + 1;   /* 骨牌鏈斷在 k+1 */",
        "  }",
        "  return -1;                                 /* n0..N 全部倒下 */",
        "}"
    ],
    sumNext: /*CODE:sumNext*/[
        "long long sumNext(int k, long long v) { return v + (k + 1); }      /* S(k+1) = S(k) + (k+1) */"
    ],
    sumHolds: /*CODE:sumHolds*/[
        "int sumHolds(int n, long long v) { return v == (long long)n * (n + 1) / 2; }"
    ],
    sqNext: /*CODE:sqNext*/[
        "long long sqNext(int k, long long v) { return v + (long long)(k + 1) * (k + 1); }"
    ],
    sqHolds: /*CODE:sqHolds*/[
        "int sqHolds(int n, long long v) { return v == (long long)n * (n + 1) * (2 * n + 1) / 6; }"
    ],
    powNext: /*CODE:powNext*/[
        "long long powNext(int k, long long v) { (void)k; return 2 * v; }   /* 2^(k+1) = 2·2^k */"
    ],
    powHolds: /*CODE:powHolds*/[
        "int powHolds(int n, long long v) { return v > (long long)n * n; }"
    ],
    factNext: /*CODE:factNext*/[
        "long long factNext(int k, long long v) { return v * (k + 1); }     /* (k+1)! = (k+1)·k! */"
    ],
    factHolds: /*CODE:factHolds*/[
        "int factHolds(int n, long long v) { return v > (1LL << n); }"
    ],
    sevenNext: /*CODE:sevenNext*/[
        "long long sevenNext(int k, long long v) { (void)k; return v * 8 % 7; }  /* 2^(3k+3) = 8·2^(3k) */"
    ],
    sevenHolds: /*CODE:sevenHolds*/[
        "int sevenHolds(int n, long long v) { (void)n; return (v - 1) % 7 == 0; }"
    ],
    cubeNext: /*CODE:cubeNext*/[
        "long long cubeNext(int k, long long v) { return v + 3LL * k * (k + 1); } /* (k+1)³−(k+1) = (k³−k) + 3k(k+1) */"
    ],
    cubeHolds: /*CODE:cubeHolds*/[
        "int cubeHolds(int n, long long v) { (void)n; return v % 6 == 0; }"
    ],
    stampNext: /*CODE:stampNext*/[
        "int stampNext(int *x, int *y) {",
        "  if (*x > 0) { (*x)--; (*y)++; return 1; }      /* 情況 1：拿掉一張 4、換成一張 5 */",
        "  if (*y >= 3) { *y -= 3; *x += 4; return 1; }   /* 情況 2：三張 5（15）換成四張 4（16） */",
        "  return 0;                                      /* 沒有 4、5 又少於三張：推不下去 */",
        "}"
    ],
    stampChain: /*CODE:stampChain*/[
        "int stampChain(int n0, int x, int y, int N) {",
        "  if (4 * x + 5 * y != n0) return n0;            /* 基底給的湊法要真的等於 n0 */",
        "  for (int k = n0; k < N; k++)",
        "    if (!stampNext(&x, &y)) return k + 1;        /* 骨牌鏈斷在 k+1 */",
        "  return -1;",
        "}"
    ],
    frobenius: /*CODE:frobenius*/[
        "int frobenius(int a, int b, int reach[], int maxM) {",
        "  int run = 0;",
        "  reach[0] = 1;",
        "  for (int m = 1; m <= maxM; m++) {",
        "    reach[m] = (m >= a && reach[m - a]) || (m >= b && reach[m - b]);",
        "    run = reach[m] ? run + 1 : 0;",
        "    if (run == a) return m - a;          /* m−a+1 .. m 連續 a 個：最大湊不出的是 m − a */",
        "  }",
        "  return -1;                             /* gcd(a, b) > 1：永遠湊不滿 a 個 */",
        "}"
    ],
    express: /*CODE:express*/[
        "int express(int n, int a, int b, int F, int *x, int *y) {",
        "  if (n <= F + a) {                                /* 基底：F+1..F+a（以及更小的）直接找 */",
        "    for (int j = 0; b * j <= n; j++)",
        "      if ((n - b * j) % a == 0) { *x = (n - b * j) / a; *y = j; return 1; }",
        "    return 0;                                      /* 湊不出 */",
        "  }",
        "  if (!express(n - a, a, b, F, x, y)) return 0;    /* 強歸納：用 P(n − a)，n − a ≥ F + 1 */",
        "  (*x)++;                                          /* 再加一張 a */",
        "  return 1;",
        "}"
    ],
  };
  const lnIn = (code, s, after = 0) => code.findIndex((l, k) => k >= after && l.includes(s)) + 1;
  const MINUS = "−";
  const istr = (v) => (v < 0 ? MINUS + String(-v) : String(v));

  // =====================================================================
  // 骨牌模式：每個命題提供 檢查 P(n)、代數推導、歸納步驟的成立條件
  // =====================================================================
  const B = BigInt;
  const fact = (n) => { let f = 1n; for (let i = 2n; i <= B(n); i++) f *= i; return f; };
  const short = (s, ok) => (s.length <= 11 ? s : ok ? "成立" : "不成立");
  function stampRep(n) {                       // 4x + 5y = n，y 取最小（4 用得最多）
    for (let y = 0; 5 * y <= n; y++) if ((n - 5 * y) % 4 === 0) return { x: (n - 5 * y) / 4, y };
    return null;
  }
  const repStr = (r) => (r.x && r.y ? `${r.x} 張 4 + ${r.y} 張 5` : r.x ? `${r.x} 張 4` : r.y ? `${r.y} 張 5` : "不用郵票");

  const PROPS = {
    sum: {
      btn: "求和", title: "P(n)：1 + 2 + … + n = n(n+1)/2", n0: 1, next: "sumNext", holds: "sumHolds",
      check(n) { const s = (n * (n + 1)) / 2; return { ok: true, sub: `${s}=${s}`, text: `1 + … + ${n} = ${s} = ${n}·${n + 1}/2` }; },
      steps: [
        ["目標", "要證 P(k+1)：1 + 2 + … + k + (k+1) = (k+1)(k+2)/2", "寫出要證的 P(k+1)：把 n 換成 k + 1，左右兩邊都要換。"],
        ["拆開", "左邊 = [1 + 2 + … + k] + (k+1)", "把 P(k+1) 的左邊拆成「P(k) 的左邊」加上新的一項 k + 1，這樣才接得上歸納假設。"],
        ["IH", "      = k(k+1)/2 + (k+1)", "<b>用到歸納假設</b>：括號裡就是 P(k) 的左邊，換成 k(k+1)/2。這是整個證明唯一用到 P(k) 的地方。"],
        ["整理", "      = (k+1)(k/2 + 1) = (k+1)(k+2)/2 = 右邊", "提出公因式 k + 1，剛好得到 P(k+1) 的右邊。推導過程對任意 k ≥ n0 都成立，沒有額外條件。"],
      ],
      stepVal: (k) => `S(${k + 1}) = S(${k}) + ${k + 1} = ${((k + 1) * (k + 2)) / 2}`,
    },
    sq: {
      btn: "平方和", title: "P(n)：1² + 2² + … + n² = n(n+1)(2n+1)/6", n0: 1, next: "sqNext", holds: "sqHolds",
      check(n) { const s = (n * (n + 1) * (2 * n + 1)) / 6; return { ok: true, sub: `${s}=${s}`, text: `1² + … + ${n}² = ${s} = ${n}·${n + 1}·${2 * n + 1}/6` }; },
      steps: [
        ["目標", "要證 1² + … + k² + (k+1)² = (k+1)(k+2)(2k+3)/6", "把 n 換成 k + 1：右邊的 2n + 1 變成 2k + 3。"],
        ["拆開", "左邊 = [1² + … + k²] + (k+1)²", "拆出 P(k) 的左邊，多出來的是 (k+1)²。"],
        ["IH", "      = k(k+1)(2k+1)/6 + (k+1)²", "<b>用到歸納假設</b>：括號換成 k(k+1)(2k+1)/6。"],
        ["整理", "      = (k+1)[k(2k+1) + 6(k+1)]/6 = (k+1)(2k² + 7k + 6)/6", "提出 (k+1)/6，括號裡展開成 2k² + 7k + 6。"],
        ["分解", "      = (k+1)(k+2)(2k+3)/6 = 右邊", "2k² + 7k + 6 = (k+2)(2k+3)，正是 P(k+1) 的右邊。"],
      ],
      stepVal: (k) => `S(${k + 1}) = S(${k}) + ${(k + 1) * (k + 1)} = ${((k + 1) * (k + 2) * (2 * k + 3)) / 6}`,
    },
    pow: {
      btn: "2ⁿ > n²", title: "P(n)：2ⁿ > n²", n0: 5, next: "powNext", holds: "powHolds", need: 3, trueFrom: 5,
      check(n) { const a = 2n ** B(n), b = B(n * n), ok = a > b; return { ok, sub: short(`${a}${ok ? ">" : "≤"}${b}`, ok), text: `2^${n} = ${a} ${ok ? ">" : "≤"} ${n}² = ${b}` }; },
      steps: [
        ["目標", "要證 2^(k+1) > (k+1)²", "目標是 P(k+1)。不等式的歸納通常是「左邊放大一倍、右邊只多一點」，要說明一倍夠用。"],
        ["IH", "2^(k+1) = 2·2^k > 2k²", "<b>用到歸納假設</b> 2^k > k²，兩邊乘 2。"],
        ["條件", "2k² ≥ (k+1)² ⇔ k² − 2k − 1 ≥ 0 ⇔ k ≥ 1 + √2，即 k ≥ 3", "還差一步：2k² 要 ≥ (k+1)²。這一步<b>只對 k ≥ 3 成立</b>（k = 1：2 &lt; 4；k = 2：8 &lt; 9）。"],
        ["結論", "k ≥ 3 時 2^(k+1) > 2k² ≥ (k+1)²", "兩段接起來就是 P(k+1)，但前提是 k ≥ 3。所以起點 n0 必須讓「基底成立」而且「n0 ≥ 3」。"],
      ],
      cond: (k) => k >= 3,
      condFail: (k) => `k = ${k} 時 2k² = ${2 * k * k}，(k+1)² = ${(k + 1) * (k + 1)}，${2 * k * k >= (k + 1) * (k + 1) ? "" : "2k² &lt; (k+1)²，"}放大一倍不夠用`,
      stepVal: (k) => `2^${k + 1} = 2·2^${k} = ${2n ** B(k + 1)} > ${(k + 1) * (k + 1)}`,
    },
    fact: {
      btn: "n! > 2ⁿ", title: "P(n)：n! > 2ⁿ", n0: 4, next: "factNext", holds: "factHolds", need: 1, trueFrom: 4,
      check(n) { const a = fact(n), b = 2n ** B(n), ok = a > b; return { ok, sub: short(`${a}${ok ? ">" : "≤"}${b}`, ok), text: `${n}! = ${a} ${ok ? ">" : "≤"} 2^${n} = ${b}` }; },
      steps: [
        ["目標", "要證 (k+1)! > 2^(k+1)", "目標是 P(k+1)。"],
        ["IH", "(k+1)! = (k+1)·k! > (k+1)·2^k", "<b>用到歸納假設</b> k! > 2^k，兩邊乘正數 k + 1。"],
        ["條件", "(k+1)·2^k ≥ 2·2^k = 2^(k+1)，需要 k + 1 ≥ 2，即 k ≥ 1", "左邊每次乘 k + 1、右邊每次只乘 2，k ≥ 1 時乘的倍數就夠大。歸納步驟很寬鬆，<b>難的是基底</b>：1!、2!、3! 都不大於 2ⁿ。"],
      ],
      cond: (k) => k >= 1,
      condFail: (k) => `k = ${k} 時 k + 1 = ${k + 1} &lt; 2`,
      stepVal: (k) => `${k + 1}! = ${k + 1}·${k}! = ${fact(k + 1)} > ${2n ** B(k + 1)}`,
    },
    seven: {
      btn: "7 | 2³ⁿ − 1", title: "P(n)：7 整除 2^(3n) − 1", n0: 0, next: "sevenNext", holds: "sevenHolds",
      check(n) { const v = 2n ** B(3 * n) - 1n; return { ok: true, sub: short(v === 0n ? "0" : `7·${v / 7n}`, true), text: `2^${3 * n} − 1 = ${v} = 7 × ${v / 7n}` }; },
      steps: [
        ["IH", "設 2^(3k) − 1 = 7m（m 是整數）", "整除的歸納假設要寫成等式：2^(3k) − 1 = 7m，後面才能代換。"],
        ["拆開", "2^(3(k+1)) − 1 = 8·2^(3k) − 1", "P(k+1) 的式子：指數多 3，等於乘 8。"],
        ["IH", "      = 8(2^(3k) − 1) + 7 = 8·7m + 7", "<b>用到歸納假設</b>：湊出 P(k) 的式子 2^(3k) − 1（減 8 再加 7），換成 7m。"],
        ["結論", "      = 7(8m + 1)，被 7 整除", "提出 7，P(k+1) 成立。對任意 k ≥ 0 都適用。"],
      ],
      stepVal: (k) => `2^${3 * k + 3} − 1 = 8·(2^${3 * k} − 1) + 7 = ${2n ** B(3 * k + 3) - 1n}`,
    },
    cube: {
      btn: "6 | n³ − n", title: "P(n)：6 整除 n³ − n", n0: 0, next: "cubeNext", holds: "cubeHolds",
      check(n) { const v = B(n) ** 3n - B(n); return { ok: true, sub: short(v === 0n ? "0" : `6·${v / 6n}`, true), text: `${n}³ − ${n} = ${v} = 6 × ${v / 6n}` }; },
      steps: [
        ["目標", "要證 6 | (k+1)³ − (k+1)", "目標是 P(k+1)。"],
        ["展開", "(k+1)³ − (k+1) = k³ + 3k² + 3k + 1 − k − 1", "展開後要「找出 P(k) 的式子 k³ − k」。"],
        ["拆開", "      = (k³ − k) + 3k(k+1)", "重新分組：k³ − k 加上 3k² + 3k = 3k(k+1)。"],
        ["IH", "k³ − k = 6m；k(k+1) 是相鄰兩數的積，一定是偶數", "<b>用到歸納假設</b>：第一項被 6 整除。第二項 3k(k+1)：k(k+1) 是偶數，所以 3k(k+1) 被 6 整除。"],
        ["結論", "兩項都是 6 的倍數，和也是", "P(k+1) 成立。注意第二項還用了一個小引理（相鄰兩數必有一個偶數），寫證明時要講出來。"],
      ],
      stepVal: (k) => `${k + 1}³ − ${k + 1} = (${k}³ − ${k}) + 3·${k}·${k + 1} = ${B(k + 1) ** 3n - B(k + 1)}`,
    },
    stamp: {
      btn: "郵票 4、5", title: "P(n)：n 元可以用 4 元和 5 元郵票湊出", n0: 12, trueFrom: 12, stamp: true,
      check(n) { const r = stampRep(n); return { ok: !!r, sub: r ? [r.x ? `${r.x}·4` : "", r.y ? `${r.y}·5` : ""].filter(Boolean).join("+") : "湊不出", text: r ? `${n} = ${repStr(r)}` : `${n} 湊不出來` }; },
      steps: [
        ["IH", "設 k 元可以湊出：k = 4x + 5y（x, y ≥ 0）", "這是弱歸納的寫法：只用 P(k) 推 P(k+1)。強歸納的寫法見下一個動畫。"],
        ["情況1", "若 x ≥ 1：拿掉一張 4、換成一張 5 → 4(x−1) + 5(y+1) = k + 1", "湊法裡有 4 元郵票時，4 換 5 剛好多 1 元。"],
        ["情況2", "若 x = 0：k = 5y，k ≥ 12 ⇒ y ≥ 3；三張 5 換成四張 4 → 15 換 16", "全是 5 元時，要至少三張 5 才能換。<b>k ≥ 12 正是保證這件事的條件</b>：k = 5 或 10 時只有一或兩張 5。"],
      ],
    },
  };
  const PROP_KEYS = ["sum", "sq", "pow", "fact", "seven", "cube", "stamp"];

  register("mi-domino", function (root) {
    const W = 720, H = 430, ND = 8;
    const player = new Player(root, {
      title: "Induction as Dominoes 骨牌：基底與歸納步驟", width: W, height: H, code: C.induct, wide: true,
      legend: [["compare", "正在檢查"], ["found", "已推倒（P(n) 已證得）"], ["active", "用到歸納假設／碰巧成立"], ["removed", "失敗"], ["default", "還沒推到"]],
    });
    const DX = (i) => 70 + i * 84, DY = 104;
    const TAGX = 66, LX = 128, LY = (i) => 222 + i * 34;

    function build(key, n0) {
      const P = PROPS[key];
      const code = P.stamp ? C.stampNext.concat([""], C.stampChain)
        : C.induct.concat([""], C[P.next], C[P.holds]);
      player.setCode(code);
      const L = P.stamp ? {
        basis: lnIn(code, "if (4 * x + 5 * y != n0)"), basisFail: lnIn(code, "if (4 * x + 5 * y != n0)"),
        c1: lnIn(code, "if (*x > 0)"), c2: lnIn(code, "if (*y >= 3)"), stuck: lnIn(code, "return 0;"),
        loop: lnIn(code, "if (!stampNext(&x, &y)) return k + 1;"), done: lnIn(code, "return -1;"),
      } : {
        basis: [lnIn(code, "long long v = P->first(n0);"), lnIn(code, "if (!P->holds(n0, v)) return n0;")],
        basisFail: lnIn(code, "if (!P->holds(n0, v)) return n0;"),
        next: lnIn(code, "long long " + P.next + "("),
        loop: [lnIn(code, "v = P->next(k, v);"), lnIn(code, "if (!P->holds(k + 1, v)) return k + 1;")],
        fail: lnIn(code, "if (!P->holds(k + 1, v)) return k + 1;"),
        done: lnIn(code, "return -1;"),
      };
      const ns = Array.from({ length: ND }, (_, i) => n0 + i);
      const truth = ns.map((n) => P.check(n));
      const dom = ns.map(() => ({ st: "default", fallen: false, sub: "" }));
      let shown = 0, tagState = {};

      function frame(caption, line, extra = {}) {
        const nodes = [], labels = [], edges = [];
        labels.push({ id: "title", x: 24, y: 24, text: P.title + `，n ≥ n0 = ${n0}`, anchor: "start", cls: "strong" });
        nodes.push({ id: "g0", label: "", x: 30, y: DY + 33, r: 1, state: "muted" }, { id: "g1", label: "", x: W - 30, y: DY + 33, r: 1, state: "muted" });
        edges.push({ from: "g0", to: "g1", state: "muted" });
        ns.forEach((n, i) => {
          const d = dom[i];
          nodes.push(d.fallen
            ? { id: "d" + i, label: String(n), shape: "box", x: DX(i) + 22, y: DY + 22, w: 64, h: 22, state: d.st, sub: d.sub }
            : { id: "d" + i, label: String(n), shape: "box", x: DX(i), y: DY, w: 32, h: 66, state: d.st, sub: d.sub });
        });
        labels.push({ id: "more", x: W - 24, y: DY - 44, text: "…一直到無窮", anchor: "end" });
        labels.push({ id: "sh", x: 24, y: 190, text: P.stamp ? "歸納步驟（對任意 k ≥ n0，已知 P(k)）" : "歸納步驟（對任意 k ≥ n0，已知 P(k) 成立）", anchor: "start", cls: "title" });
        P.steps.slice(0, shown).forEach((s, i) => {
          const isIH = s[0] === "IH";
          const st = tagState[i] || (isIH ? "active" : "default");
          nodes.push({ id: "t" + i, label: isIH ? "歸納假設" : s[0], shape: "box", x: TAGX, y: LY(i), w: 96, h: 26, state: st });
          labels.push({ id: "s" + i, x: LX, y: LY(i), text: s[1], anchor: "start", cls: isIH ? "strong" : "" });
        });
        if (extra.status) labels.push({ id: "status", x: 24, y: H - 18, text: extra.status, anchor: "start", cls: extra.statusCls || "" });
        return { nodes, labels, edges, caption, line };
      }

      const rec = new Recorder();
      rec.push(frame(`命題 ${esc(P.title)}，從 n0 = ${n0} 開始。歸納法分兩件事：(1) <b>基底</b>：第一張骨牌 P(${n0}) 會倒；(2) <b>歸納步驟</b>：任一張 P(k) 倒了，下一張 P(k+1) 也會倒。兩件都做到，所有 n ≥ ${n0} 都成立。`, null));

      // 基底
      dom[0].st = "compare"; dom[0].sub = truth[0].sub;
      rec.push(frame(`<b>基底</b> n = ${n0}：直接代入檢查，${esc(truth[0].text)}。`, L.basis));
      if (!truth[0].ok) {
        dom[0].st = "removed";
        const hint = P.trueFrom != null ? `真正能用的起點是 n0 = ${P.trueFrom}。` : "";
        rec.push(frame(`<b>基底不成立</b>：${esc(truth[0].text)}。第一張骨牌沒倒，後面的歸納步驟寫得再漂亮也推不到任何一張。${hint}`, L.basisFail, { status: `基底 P(${n0}) 不成立，證明失敗`, statusCls: "warn" }));
        ns.forEach((n, i) => { dom[i].st = truth[i].ok ? "found" : "removed"; dom[i].sub = truth[i].sub; dom[i].fallen = false; });
        rec.push(frame(`對照：這 ${ND} 個 n 的 P(n) 實際真假（綠 = 成立、紅 = 不成立）。${hint}${P.trueFrom != null && P.need != null && P.need > P.trueFrom ? "" : ""}`, null, { status: "圖上是逐一代入的結果，不是證明", statusCls: "" }));
        return rec.frames;
      }
      dom[0].st = "found"; dom[0].fallen = true;
      rec.push(frame(`P(${n0}) 成立，第一張骨牌倒下。接下來不再一張張代數字，而是對<b>任意</b> k ≥ ${n0} 證明 P(k) ⇒ P(k+1)。`, L.basis));

      // 歸納步驟：一行一行推導
      let condBad = false;
      P.steps.forEach((s, i) => {
        shown = i + 1;
        let cap = s[2];
        if (s[0] === "條件") {
          condBad = P.need != null && n0 < P.need;
          tagState[i] = condBad ? "removed" : "found";
          cap += condBad ? `<b>但起點 n0 = ${n0} &lt; ${P.need}</b>：k = ${n0} 時這一步不成立，骨牌鏈會在這裡斷掉。`
            : `起點 n0 = ${n0} ≥ ${P.need}，所有 k ≥ n0 都滿足條件。`;
        }
        if (P.stamp && s[0] === "情況2") {
          condBad = n0 < 12;
          tagState[i] = condBad ? "removed" : "found";
          cap += condBad ? `<b>但起點 n0 = ${n0} &lt; 12</b>，遇到 k = 5 或 10 這種「只有一、兩張 5」的湊法就換不下去。` : "";
        }
        rec.push(frame(cap, P.stamp ? (s[0] === "情況1" ? L.c1 : s[0] === "情況2" ? L.c2 : L.loop) : L.next));
      });

      // 骨牌一張張倒下
      let x = 0, y = 0;
      if (P.stamp) { const r = stampRep(n0); x = r.x; y = r.y; }
      for (let i = 0; i + 1 < ND; i++) {
        const k = n0 + i;
        let ok, why;
        if (P.stamp) {
          if (x > 0) { ok = true; why = `${k} = ${repStr({ x, y })}，有 4 → 換成 5：${k + 1} = ${repStr({ x: x - 1, y: y + 1 })}`; x--; y++; }
          else if (y >= 3) { ok = true; why = `${k} = ${repStr({ x, y })}，沒有 4 但有 ${y} 張 5 → 三張 5 換四張 4：${k + 1} = ${repStr({ x: x + 4, y: y - 3 })}`; x += 4; y -= 3; }
          else { ok = false; why = `${k} = ${repStr({ x, y })}，沒有 4、5 也不到三張，兩種換法都不能用`; }
        } else if (P.cond && !P.cond(k)) {
          ok = false; why = P.condFail(k);
        } else { ok = true; why = esc(P.stepVal(k)); }
        dom[i + 1].st = "compare";
        if (ok) {
          dom[i + 1].st = "found"; dom[i + 1].fallen = true; dom[i + 1].sub = truth[i + 1].sub;
          rec.push(frame(`k = ${k}：P(${k}) 已成立 ⇒ P(${k + 1})。具體看：${why}。`, P.stamp ? (why.includes("三張") ? L.c2 : L.c1) : L.loop, { status: `已推倒 ${n0} … ${k + 1}` }));
        } else {
          const real = truth[i + 1];
          dom[i + 1].sub = real.sub;
          dom[i + 1].st = real.ok ? "active" : "removed";
          const tail = real.ok
            ? `P(${k + 1}) 其實碰巧成立（${esc(real.text)}），但它<b>不是被推倒的</b>：歸納步驟在 k = ${k} 推不過去，證明到這裡就斷了。`
            : `而 P(${k + 1}) 也真的不成立（${esc(real.text)}），骨牌鏈斷在這裡。`;
          rec.push(frame(`k = ${k}：歸納步驟失效，${why}。${tail}`, P.stamp ? L.stuck : L.fail, { status: `骨牌鏈斷在 ${k} → ${k + 1}`, statusCls: "warn" }));
          ns.forEach((n, j) => { if (j > i + 1) { dom[j].st = truth[j].ok ? "found" : "removed"; dom[j].sub = truth[j].sub; } });
          const from = P.trueFrom != null ? `真正的起點要選 n0 = ${P.trueFrom}：基底成立${P.need != null ? `，而且 ≥ ${P.need} 讓歸納步驟每一步都成立` : "，而且之後每一步都換得下去"}。` : "";
          rec.push(frame(`對照：後面幾個 n 的實際真假（直接代入）。${from}`, null, { status: "後面的顏色是逐一代入的結果，不是證明", statusCls: "" }));
          return rec.frames;
        }
      }
      rec.push(frame(`基底 + 歸納步驟都成立，所以 <b>P(n) 對所有 n ≥ ${n0} 成立</b>。圖上只畫 ${ND} 張，但推導對任意 k 都適用，等於無限長的骨牌全部倒下。（右側程式只能檢查有限多個 n，數值驗證不等於證明。）`, L.done, { status: `所有 n ≥ ${n0} 成立` , statusCls: "ok" }));
      return rec.frames;
    }

    let cur = "pow";
    const btns = {};
    const inN0 = ui.input(player, { value: "1", width: 56, placeholder: "n0" });
    inN0.title = "起點 n0：0～20 的整數";
    function run(key, n0, autoplay = true) {
      if (key) cur = key;
      if (n0 !== undefined) inN0.value = n0;
      PROP_KEYS.forEach((k) => { btns[k].className = "vop " + (k === cur ? "primary" : "ghost"); });
      const v = ui.int(inN0, { min: 0, max: 20 });
      if (v === null) {
        player.load([{ caption: `${iconHTML("alert")} 起點 n0 要是 0～20 的整數（畫面一次畫 8 張骨牌：n0 … n0 + 7）。`, line: null,
          labels: [{ id: "title", x: 24, y: 24, anchor: "start", cls: "warn", text: "輸入不正確：n0 要是 0～20 的整數" }] }], { autoplay: false });
        return;
      }
      player.load(build(cur, v), { autoplay });
    }
    ui.button(player, "推倒骨牌", () => run());
    PROP_KEYS.forEach((k) => {
      btns[k] = ui.button(player, PROPS[k].btn, () => run(k, PROPS[k].n0), "ghost");
      btns[k].title = PROPS[k].title + `（預設起點 ${PROPS[k].n0}）`;
    });
    // 示範：2ⁿ > n² 從 n0 = 1 開始，基底成立但歸納步驟在 k = 1 失敗
    PROP_KEYS.forEach((k) => { btns[k].className = "vop " + (k === cur ? "primary" : "ghost"); });
    const demo = build("pow", 1);
    demo[0].caption = iconHTML("play") + " 按播放看示範：故意從錯的起點 n0 = 1 證 2ⁿ > n²（改起點後按「推倒骨牌」，或點上方命題）。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 強歸納湊郵票
  // =====================================================================
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  register("mi-stamps", function (root) {
    let W = 640, curH = 400;
    const code = C.frobenius.concat([""], C.express);
    const L = {
      reach: lnIn(code, "reach[m] = (m >= a && reach[m - a])"),
      run: lnIn(code, "if (run == a) return m - a;"),
      none: lnIn(code, "return -1;"),
      base: [lnIn(code, "if (n <= F + a) {"), lnIn(code, "if ((n - b * j) % a == 0)")],
      noRep: lnIn(code, "return 0;                                      /* 湊不出 */"),
      ih: lnIn(code, "if (!express(n - a, a, b, F, x, y)) return 0;"),
      add: lnIn(code, "(*x)++;"),
    };
    const player = new Player(root, {
      title: "Strong Induction with Stamps 強歸納：用兩種面額湊金額", width: W, height: curH, code, wide: true,
      legend: [["new", "這一欄第一次湊得出（靠 b）"], ["found", "湊得出（上一格 + a）"], ["removed", "湊不出"], ["compare", "連續 a 個：歸納基底"], ["active", "目標 n 往回推的路線"]],
    });

    function build(a0, b0, n) {
      const a = Math.min(a0, b0), b = Math.max(a0, b0), g = gcd(a, b);
      const coprime = g === 1, F = coprime ? a * b - a - b : -1;
      const need = Math.ceil((F + a) / a) + 1;               // 至少畫到連續 a 個基底的下一列
      const rows = coprime ? Math.max(need, Math.min(Math.ceil(n / a), 12)) : Math.max(Math.min(8, Math.ceil((2 * a * b) / g / a)), Math.min(Math.ceil(n / a), 12));
      const M = rows * a;
      const CW = 52, CH = 36, X0 = 40, Y0 = 92;
      W = Math.max(640, X0 + a * CW + 30);
      curH = Y0 + rows * CH + 50;
      const cx = (m) => X0 + ((m - 1) % a) * CW + CW / 2, cy = (m) => Y0 + Math.floor((m - 1) / a) * CH;
      const reach = [true], via = [null];
      for (let m = 1; m <= M; m++) {
        const ra = m >= a && reach[m - a], rb = m >= b && reach[m - b];
        reach.push(ra || rb); via.push(ra ? "a" : rb ? "b" : null);
      }
      const rep = (m) => { for (let j = 0; b * j <= m; j++) if ((m - b * j) % a === 0) return { x: (m - b * j) / a, y: j }; return null; };
      const rs = (m) => { const r = rep(m); if (!r) return ""; const p = []; if (r.x) p.push(`${a}·${r.x}`); if (r.y) p.push(`${b}·${r.y}`); return p.join(" + ") || "0"; };
      const state = new Array(M + 1).fill("ghost");
      let pathSet = new Set();

      function frame(caption, line, o = {}) {
        const nodes = [], labels = [];
        labels.push({ id: "h1", x: 16, y: 22, text: `a = ${a}、b = ${b}，gcd(a, b) = ${g}`, anchor: "start", cls: "strong" });
        labels.push({ id: "h2", x: 16, y: 50, text: `每一列 ${a} 個金額；同一欄差 ${a}，往下一格 = 多貼一張 ${a} 元`, anchor: "start" });
        for (let c = 0; c < a; c++) labels.push({ id: "col" + c, x: X0 + c * CW + CW / 2, y: Y0 - 26, text: `≡${(c + 1) % a}`, cls: "title" });
        for (let m = 1; m <= M; m++) {
          const st = pathSet.has(m) ? "active" : state[m];
          nodes.push({ id: "m" + m, label: String(m), shape: "box", x: cx(m), y: cy(m), w: CW - 8, h: CH - 8, state: st });
        }
        if (o.status) labels.push({ id: "st", x: 16, y: curH - 20, text: o.status, anchor: "start", cls: o.statusCls || "" });
        return { nodes, labels, caption, line };
      }

      const rec = new Recorder();
      rec.push(frame(`面額 a = ${a}、b = ${b}。reach[m] = reach[m − ${a}] 或 reach[m − ${b}]：m 湊得出，若且唯若拿掉一張 ${a} 或一張 ${b} 之後還湊得出。表格每列 ${a} 格，所以「m − ${a}」就是正上方那格。`, null, { status: "上方 ≡ r 表示這一欄的金額除以 " + a + " 餘 r" }));
      let runStart = -1, runEndRow = -1;
      if (coprime) runEndRow = Math.floor((F + a - 1) / a);
      for (let r = 0; r < rows; r++) {
        if (coprime && r > runEndRow) break;            // 之後的列交給強歸納步驟一次填滿
        const ms = [];
        for (let c = 0; c < a; c++) ms.push(r * a + c + 1);
        const fresh = [], up = [], no = [];
        ms.forEach((m) => {
          if (!reach[m]) { state[m] = "removed"; no.push(m); }
          else if (via[m] === "a") { state[m] = "found"; up.push(m); }
          else { state[m] = "new"; fresh.push(m); }
        });
        const parts = [];
        if (fresh.length) parts.push(`${fresh.map((m) => `${m} = ${rs(m)}`).join("、")} 是這一欄第一次湊得出（拿掉一張 ${b} 剩下的湊得出）`);
        if (up.length) parts.push(`${up.join("、")} 由正上方 + ${a} 得到`);
        if (no.length) parts.push(`${no.join("、")} 湊不出`);
        rec.push(frame(`第 ${r + 1} 列（${ms[0]}～${ms[ms.length - 1]}）：${parts.join("；")}。`, L.reach));
      }
      if (coprime) {
        runStart = F + 1;
        for (let m = runStart; m <= F + a; m++) state[m] = "compare";
        rec.push(frame(`${runStart}～${F + a} 連續 <b>${a}</b> 個都湊得出，而 ${F} 湊不出。這 ${a} 個就是強歸納的<b>基底</b>：之後任何 m 的正上方（m − ${a}）都已經成立。`, L.run, { status: `最大湊不出的金額 F = ${F}` }));
        for (let m = F + a + 1; m <= M; m++) state[m] = "found";
        rec.push(frame(`<b>強歸納步驟</b>：對 m &gt; ${F + a}，m − ${a} ≥ ${F + 1}，由歸納假設 m − ${a} 湊得出，再貼一張 ${a} 就得到 m。每一欄從藍色那格往下全部成立，所以所有 m ≥ ${F + 1} 都湊得出。`, L.ih));
        rec.push(frame(`互質時最大湊不出的金額是 <b>Frobenius 數 ab − a − b = ${a}·${b} − ${a} − ${b} = ${F}</b>，和表格一致。基底要放 ${a} 個（每次往回跳 ${a}），只驗證 ${F + 1} 一個是常見錯誤。`, L.run, { status: `F = ab − a − b = ${F}；湊不出的共 ${(a - 1) * (b - 1) / 2} 個 = (a−1)(b−1)/2` }));
        // 目標 n
        if (n <= F + a) {
          const r = rep(n);
          if (n <= M) pathSet = new Set([n]);
          rec.push(frame(r ? `目標 n = ${n} ≤ ${F + a}，在基底範圍內，直接找：${n} = ${rs(n)}。` : `目標 n = ${n} 湊不出（${n} ≤ F = ${F}，屬於那 ${(a - 1) * (b - 1) / 2} 個例外）。`, r ? L.base : L.noRep,
            { status: r ? `${n} = ${rs(n)}` : `${n} 湊不出`, statusCls: r ? "ok" : "warn" }));
        } else {
          const t = Math.ceil((n - (F + a)) / a), base = n - t * a;
          const path = [];
          for (let m = n; m >= base; m -= a) path.push(m);
          pathSet = new Set(path.filter((m) => m <= M));
          const shownNote = n > M ? `（${n} 超出表格，只畫得到 ${path.filter((m) => m <= M).length} 格）` : "";
          const rb = rep(base);
          rec.push(frame(`目標 n = ${n}：強歸納往回推 ${n} → ${n - a} → … → ${base}，共退 ${t} 次 ${a}，落在基底 ${F + 1}～${F + a} 裡${shownNote}。`, L.ih, { status: `往回推：${path.length > 6 ? path.slice(0, 3).join(" → ") + " → … → " + base : path.join(" → ")}` }));
          rec.push(frame(`基底 ${base} = ${rs(base)}，再加回 ${t} 張 ${a}：<b>${n} = ${a}·${rb.x + t}${rb.y ? ` + ${b}·${rb.y}` : ""}</b>。這就是強歸納證明「構造」出來的湊法（不一定是張數最少的）。`, L.add,
            { status: `${n} = ${a}·${rb.x + t}${rb.y ? ` + ${b}·${rb.y}` : ""}`, statusCls: "ok" }));
        }
      } else {
        rec.push(frame(`gcd(${a}, ${b}) = ${g} &gt; 1：a·x + b·y 一定是 ${g} 的倍數，不是 ${g} 倍數的欄永遠是紅的，<b>不可能連續 ${a} 個都湊得出</b>，也就沒有「最大湊不出的金額」（沒有 Frobenius 數）。`, L.none, { status: `只有 ${g} 的倍數可能湊得出`, statusCls: "warn" }));
        const r = n % g === 0 ? rep(n) : null;
        if (n <= M) pathSet = new Set([n]);
        rec.push(frame(r ? `目標 n = ${n}：${n} = ${rs(n)}。` : `目標 n = ${n}：${n % g ? `不是 ${g} 的倍數，` : ""}湊不出。`, r ? L.base : L.noRep, { status: r ? `${n} = ${rs(n)}` : `${n} 湊不出`, statusCls: r ? "ok" : "warn" }));
      }
      return rec.frames;
    }

    const inA = ui.input(player, { value: "4", width: 48, placeholder: "a" });
    const inB = ui.input(player, { value: "5", width: 48, placeholder: "b" });
    const inN = ui.input(player, { value: "30", width: 60, placeholder: "n" });
    inA.title = "面額 a：2～12"; inB.title = "面額 b：2～12，和 a 不同"; inN.title = "目標金額 n：1～999";
    function fail(msg) {
      player.resize(640, 120);
      player.load([{ caption: `${iconHTML("alert")} ${msg}`, line: null, labels: [{ id: "h1", x: 16, y: 22, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
    }
    function run(a, b, n, autoplay = true) {
      if (a !== undefined) { inA.value = a; inB.value = b; inN.value = n; }
      const va = ui.int(inA, { min: 2, max: 12 }), vb = ui.int(inB, { min: 2, max: 12 }), vn = ui.int(inN, { min: 1, max: 999 });
      if (va === null || vb === null) return fail("面額 a、b 要是 2～12 的整數（面額 1 什麼都湊得出，太大表格放不下）。");
      if (va === vb) { inB.classList.add("is-error"); setTimeout(() => inB.classList.remove("is-error"), 700); return fail("兩種面額要不同（a = b 時只湊得出 a 的倍數）。"); }
      if (vn === null) return fail("目標金額 n 要是 1～999 的整數。");
      const fr = build(va, vb, vn);
      player.resize(W, curH);
      player.load(fr, { autoplay });
    }
    ui.button(player, "湊湊看", () => run());
    const ex = (label, a, b, n, tip) => { const bt = ui.button(player, label, () => run(a, b, n), "ghost"); bt.title = tip; };
    ex("4, 5", 4, 5, 30, "n ≥ 12 都湊得出");
    ex("5, 7", 5, 7, 52, "n ≥ 24 都湊得出（考古題）");
    ex("3, 8", 3, 8, 40, "F = 13");
    ex("4, 6", 4, 6, 30, "不互質：沒有 Frobenius 數");
    const demo = build(4, 5, 30);
    player.resize(W, curH);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  figure("mi-domino-idea", () => {
    const nodes = [], edges = [], labels = [];
    const X = (i) => 80 + i * 96;
    for (let i = 0; i < 6; i++) {
      const st = i === 0 ? "found" : i === 3 ? "compare" : i === 4 ? "active" : "default";
      nodes.push({ id: "d" + i, label: i === 0 ? "n0" : i === 3 ? "k" : i === 4 ? "k+1" : "", shape: "box", x: X(i), y: 110, w: 40, h: 72, state: st });
    }
    nodes.push({ id: "g0", label: "", x: 40, y: 147, r: 1, state: "muted" }, { id: "g1", label: "", x: 620, y: 147, r: 1, state: "muted" });
    edges.push({ from: "g0", to: "g1", state: "muted" });
    edges.push({ from: "d3", to: "d4", state: "active", directed: true });
    labels.push({ id: "l0", x: X(0), y: 36, text: "基底", cls: "ok" });
    labels.push({ id: "l0b", x: X(0), y: 58, text: "P(n0) 成立" });
    labels.push({ id: "l3", x: (X(3) + X(4)) / 2, y: 36, text: "歸納步驟", cls: "strong" });
    labels.push({ id: "l3b", x: (X(3) + X(4)) / 2, y: 58, text: "P(k) ⇒ P(k+1)" });
    labels.push({ id: "dots", x: X(5) + 60, y: 110, text: "…" });
    labels.push({ id: "f1", x: 24, y: 186, text: "兩者都成立 ⇒ 對所有 n ≥ n0，P(n) 成立", anchor: "start", cls: "strong" });
    labels.push({ id: "f2", x: 24, y: 212, text: "歸納步驟的 k 是「任意一個」，不是某個特定的數", anchor: "start" });
    return { width: 640, height: 230, nodes, edges, labels };
  });

  figure("mi-ineq-table", () => {
    const nodes = [], labels = [];
    const X = (n) => 200 + n * 54;
    const rows = ["n", "2ⁿ", "n²", "2ⁿ > n²？", "2n² ≥ (n+1)²？"];
    rows.forEach((r, i) => labels.push({ id: "r" + i, x: 16, y: 34 + i * 40, text: r, anchor: "start", cls: i === 0 ? "title" : "" }));
    for (let n = 0; n <= 7; n++) {
      const p = 2 ** n, q = n * n, ok = p > q, st = 2 * n * n >= (n + 1) * (n + 1);
      labels.push({ id: "n" + n, x: X(n), y: 34, text: String(n), cls: "title" });
      nodes.push({ id: "p" + n, label: String(p), shape: "box", x: X(n), y: 74, w: 46, h: 28 });
      nodes.push({ id: "q" + n, label: String(q), shape: "box", x: X(n), y: 114, w: 46, h: 28 });
      nodes.push({ id: "h" + n, label: ok ? "是" : "否", shape: "box", x: X(n), y: 154, w: 46, h: 28, state: ok ? "found" : "removed" });
      nodes.push({ id: "s" + n, label: st ? "是" : "否", shape: "box", x: X(n), y: 194, w: 46, h: 28, state: st ? "found" : "removed" });
    }
    labels.push({ id: "c1", x: 16, y: 238, text: "n = 0、1 成立，2、3、4 不成立，5 以後一直成立", anchor: "start" });
    labels.push({ id: "c2", x: 16, y: 262, text: "起點要同時滿足：基底成立（第 4 列）＋ 歸納步驟成立（第 5 列，k ≥ 3）⇒ n0 = 5", anchor: "start", cls: "strong" });
    return { width: 640, height: 280, nodes, labels };
  });

  figure("mi-prime-tree", () => {
    const nodes = [
      { id: "a", label: "60", x: 320, y: 40, state: "compare" },
      { id: "b", label: "6", x: 200, y: 120, state: "active" },
      { id: "c", label: "10", x: 440, y: 120, state: "active" },
      { id: "d", label: "2", x: 140, y: 200, state: "found" },
      { id: "e", label: "3", x: 260, y: 200, state: "found" },
      { id: "f", label: "2", x: 380, y: 200, state: "found" },
      { id: "g", label: "5", x: 500, y: 200, state: "found" },
    ];
    const edges = [["a", "b"], ["a", "c"], ["b", "d"], ["b", "e"], ["c", "f"], ["c", "g"]].map(([f, t]) => ({ from: f, to: t }));
    const labels = [
      { id: "l1", x: 16, y: 40, text: "60 = 6 × 10", anchor: "start", cls: "strong" },
      { id: "l2", x: 16, y: 120, text: "6、10 都 < 60", anchor: "start" },
      { id: "l3", x: 16, y: 200, text: "質數：基底", anchor: "start", cls: "ok" },
      { id: "l4", x: 624, y: 40, text: "P(60) 要用 P(6) 和 P(10)", anchor: "end" },
      { id: "l5", x: 624, y: 64, text: "不是 P(59)", anchor: "end", cls: "warn" },
      { id: "f", x: 320, y: 252, text: "強歸納：假設所有比 n 小的都成立，因數是多少都能用", cls: "strong" },
    ];
    return { width: 640, height: 272, nodes, edges, labels };
  });

  figure("mi-equivalence", () => {
    const nodes = [
      { id: "w", label: "良序原理", shape: "box", x: 320, y: 50, w: 140, h: 40, state: "compare" },
      { id: "a", label: "弱歸納法", shape: "box", x: 130, y: 190, w: 140, h: 40, state: "found" },
      { id: "s", label: "強歸納法", shape: "box", x: 510, y: 190, w: 140, h: 40, state: "active" },
    ];
    const edges = [
      { from: "w", to: "a", directed: true },
      { from: "a", to: "s", directed: true },
      { from: "s", to: "w", directed: true },
    ];
    const labels = [
      { id: "e1", x: 196, y: 104, text: "最小反例 s，", anchor: "end" },
      { id: "e1b", x: 186, y: 126, text: "s − 1 不是反例", anchor: "end" },
      { id: "e2", x: 320, y: 148, text: "對 Q(n) = P(n0) ∧ … ∧ P(n)" },
      { id: "e2b", x: 320, y: 170, text: "做弱歸納" },
      { id: "e3", x: 446, y: 104, text: "「所有比 n 小的都有」", anchor: "start" },
      { id: "e3b", x: 466, y: 126, text: "⇒ n 也有，S 不可能缺", anchor: "start" },
      { id: "f", x: 320, y: 246, text: "三者可以互推，所以在自然數上「能力」一樣，選最好寫的", cls: "strong" },
    ];
    return { width: 640, height: 266, nodes, edges, labels };
  });

  figure("mi-horses", () => {
    const nodes = [], edges = [], labels = [];
    const row = (pref, n, y, ox) => {
      for (let i = 1; i <= n; i++) nodes.push({ id: pref + i, label: "馬" + i, x: ox + (i - 1) * 62, y, r: 22, state: "default" });
    };
    const bar = (id, x1, x2, y, st) => {
      nodes.push({ id: id + "a", label: "", x: x1, y, r: 1, state: "muted" }, { id: id + "b", label: "", x: x2, y, r: 1, state: "muted" });
      edges.push({ from: id + "a", to: id + "b", state: st });
    };
    labels.push({ id: "t1", x: 16, y: 20, text: "k + 1 = 5：兩群有重疊（馬 2～4），顏色可以傳過去", anchor: "start", cls: "title" });
    bar("Bb", 120, 370, 70, "active"); labels.push({ id: "lb", x: 245, y: 52, text: "後 4 匹：同色", cls: "strong" });
    row("a", 5, 106, 80);
    bar("A", 58, 308, 142, "compare"); labels.push({ id: "la", x: 183, y: 160, text: "前 4 匹：同色", cls: "strong" });
    labels.push({ id: "ok", x: 420, y: 106, text: "重疊非空，推論成立", anchor: "start", cls: "ok" });
    labels.push({ id: "t2", x: 16, y: 204, text: "k + 1 = 2：前 1 匹、後 1 匹沒有共同的馬", anchor: "start", cls: "title" });
    bar("D", 120, 164, 250, "active"); labels.push({ id: "ld", x: 142, y: 234, text: "{馬2}" });
    row("b", 2, 286, 80);
    bar("C", 58, 102, 322, "compare"); labels.push({ id: "lc", x: 80, y: 340, text: "{馬1}" });
    labels.push({ id: "bad", x: 230, y: 286, text: "重疊是空的：P(1) ⇒ P(2) 不成立，整條鏈從這裡斷掉", anchor: "start", cls: "warn" });
    return { width: 640, height: 356, nodes, edges, labels };
  });

  figure("mi-full-tree", () => {
    const nodes = [
      { id: "s", label: "r", x: 90, y: 90, state: "found" },
      { id: "r", label: "r", x: 420, y: 50, state: "compare" },
      { id: "t1", label: "T₁", shape: "box", x: 330, y: 150, w: 110, h: 54, state: "active", sub: "n₁ 個點，高 h₁" },
      { id: "t2", label: "T₂", shape: "box", x: 510, y: 150, w: 110, h: 54, state: "active", sub: "n₂ 個點，高 h₂" },
    ];
    const edges = [{ from: "r", to: "t1" }, { from: "r", to: "t2" }];
    const labels = [
      { id: "b1", x: 90, y: 30, text: "基底：單一節點", cls: "title" },
      { id: "b2", x: 90, y: 136, text: "n = 1，h = 0" },
      { id: "b3", x: 90, y: 160, text: "1 ≤ 2¹ − 1" },
      { id: "r1", x: 420, y: 14, text: "遞迴步：新根 r 接兩棵滿二元樹", cls: "title" },
      { id: "f1", x: 16, y: 226, text: "n = 1 + n₁ + n₂，h = 1 + max(h₁, h₂)", anchor: "start", cls: "strong" },
      { id: "f2", x: 16, y: 252, text: "令 m = max(h₁, h₂)：n ≤ 1 + 2(2^(m+1) − 1) = 2^(m+2) − 1 = 2^(h+1) − 1", anchor: "start" },
    ];
    return { width: 640, height: 272, nodes, edges, labels };
  });
})();
