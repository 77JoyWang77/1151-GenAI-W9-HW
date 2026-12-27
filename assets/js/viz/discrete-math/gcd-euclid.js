/* =====================================================================
   GCD and Euclidean Algorithm（最大公因數與輾轉相除法）主題的視覺化
   - gcd-ext  : 輸入 a、b（最多 7 位數），逐步輾轉相除並同時填擴展歐幾里得的 (r, q, s, t) 表，
                最後寫出 Bézout 等式並驗算；「解 ax + by = c」模式再求通解與非負解
   - gcd-lame : 輸入 n，用相鄰 Fibonacci 數 (F(n+1), F(n)) 展示每一步商都是 1 的最壞情況，
                再和同樣位數的隨機數對比除法次數與 Lamé 上界
   - 靜態圖：gcd-euclid-exponents、gcd-euclid-squares、gcd-euclid-lattice
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/gcd-euclid.c 原封不動取出（.work/extract.py）
  const CODE_EXT = /*CODE:extgcd*/[
    "long long extgcd(long long a, long long b, long long *x, long long *y) {",
    "  long long r0 = a, r1 = b;              /* 每一列都滿足 r = s a + t b */",
    "  long long s0 = 1, s1 = 0;              /* a = 1·a + 0·b */",
    "  long long t0 = 0, t1 = 1;              /* b = 0·a + 1·b */",
    "  while (r1 != 0) {",
    "    long long q = r0 / r1, tmp;",
    "    tmp = r0 - q * r1; r0 = r1; r1 = tmp; /* r(i+1) = r(i-1) − q r(i) */",
    "    tmp = s0 - q * s1; s0 = s1; s1 = tmp; /* s、t 用同一條式子更新 */",
    "    tmp = t0 - q * t1; t0 = t1; t1 = tmp;",
    "  }",
    "  *x = s0; *y = t0;                      /* r1 = 0 時，r0 那一列就是 gcd */",
    "  return r0;",
    "}"
  ];
  const CODE_DIO = /*CODE:solveDiophantine*/[
    "int solveDiophantine(long long a, long long b, long long c,",
    "                     long long *x0, long long *y0, long long *g) {",
    "  long long s, t;",
    "  *g = extgcd(a, b, &s, &t);             /* a s + b t = g */",
    "  if (c % *g != 0) return 0;             /* g 不整除 c：無解 */",
    "  *x0 = s * (c / *g);                    /* 兩邊乘 c/g */",
    "  *y0 = t * (c / *g);",
    "  return 1;",
    "}"
  ];
  const CODE_FLOOR = /*CODE:floorDiv*/[
    "long long floorDiv(long long n, long long d) {",
    "  long long q = n / d;",
    "  if (n % d != 0 && n < 0) q--;",
    "  return q;",
    "}"
  ];
  const CODE_CNT = /*CODE:countNonneg*/[
    "long long countNonneg(long long a, long long b, long long c) {",
    "  long long x0, y0, g;",
    "  if (!solveDiophantine(a, b, c, &x0, &y0, &g)) return 0;",
    "  long long db = b / g, da = a / g;      /* x 每次加 b/g、y 每次減 a/g */",
    "  long long kmin = -floorDiv(x0, db);    /* x0 + k db ≥ 0 ⇔ k ≥ ⌈−x0/db⌉ */",
    "  long long kmax = floorDiv(y0, da);     /* y0 − k da ≥ 0 ⇔ k ≤ ⌊y0/da⌋ */",
    "  return kmax >= kmin ? kmax - kmin + 1 : 0;",
    "}"
  ];
  const CODE_STEPS = /*CODE:gcdSteps*/[
    "int gcdSteps(long long a, long long b) {",
    "  int steps = 0;",
    "  while (b != 0) {",
    "    long long r = a % b;",
    "    a = b; b = r;",
    "    steps++;",
    "  }",
    "  return steps;",
    "}"
  ];

  const MINUS = "−";
  const istr = (v) => (v < 0 ? MINUS + String(-v) : String(v));
  const par = (v) => (v < 0 ? "(" + istr(v) + ")" : String(v));          // 負數相乘時加括號
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const floorDiv = (n, d) => Math.floor(n / d);
  const MAXV = 9999999;

  // 擴展歐幾里得表：每一列 r[i] = s[i]·a + t[i]·b
  function extTable(a, b) {
    const r = [a, b], s = [1, 0], t = [0, 1], q = [null];
    while (r[r.length - 1] !== 0) {
      const i = r.length - 1, qq = Math.floor(r[i - 1] / r[i]);
      q[i] = qq;
      r.push(r[i - 1] - qq * r[i]); s.push(s[i - 1] - qq * s[i]); t.push(t[i - 1] - qq * t[i]);
    }
    return { r, s, t, q, k: r.length - 2 };                                 // r[k] 是 gcd
  }

  // =================================================================
  // 動畫一：輾轉相除 + 擴展歐幾里得表
  // =================================================================
  register("gcd-ext", function (root) {
    const W = 700;
    const MAXSTEP = 24;
    const CODE_D = [].concat(CODE_EXT, [""], CODE_DIO, [""], CODE_FLOOR, [""], CODE_CNT);
    const lnIn = (code, s, after = 0) => code.findIndex((l, k) => k >= after && l.includes(s)) + 1;
    const lines = (code) => {
      const ln = (s, after) => lnIn(code, s, after);
      const dio = ln("int solveDiophantine(");
      const cnt = ln("long long countNonneg(");
      return {
        init: [ln("long long r0 = a, r1 = b;"), ln("long long s0 = 1, s1 = 0;"), ln("long long t0 = 0, t1 = 1;")],
        step: [ln("long long q = r0 / r1, tmp;"), ln("tmp = r0 - q * r1;"), ln("tmp = s0 - q * s1;"), ln("tmp = t0 - q * t1;")],
        stop: ln("while (r1 != 0)"),
        ret: [ln("*x = s0; *y = t0;"), ln("return r0;")],
        chk: dio ? ln("if (c % *g != 0) return 0;", dio) : 0,
        x0: dio ? [ln("*x0 = s * (c / *g);", dio), ln("*y0 = t * (c / *g);", dio)] : 0,
        k: cnt ? [ln("long long kmin", cnt), ln("long long kmax", cnt)] : 0,
        cnt: cnt ? ln("return kmax >= kmin", cnt) : 0,
      };
    };
    const LE = lines(CODE_EXT), LD = lines(CODE_D);
    const player = new Player(root, {
      title: "Extended Euclidean Algorithm 擴展歐幾里得", width: W, height: 420, code: CODE_EXT, wide: true,
      legend: [["active", "這一步的除數 rᵢ 與商 q"], ["new", "剛算出的一列"], ["found", "gcd 那一列／驗算符合"], ["muted", "r = 0，停止"], ["removed", "無解"]],
    });

    const COL = { i: 36, r: 130, q: 232, s: 340, t: 456, e: 530 };
    const RH = 28, Y0 = 122;
    let curH = 420;

    function build(a, b, c) {
      const dio = c !== undefined;
      const L = dio ? LD : LE;
      const T = extTable(a, b), n = T.r.length, k = T.k, g = T.r[k];
      const rec = new Recorder();
      const bottom = Y0 + (n - 1) * RH + 30;
      const extra = dio ? 6 : 3;
      curH = Math.max(360, bottom + extra * 26 + 10);
      const head = dio ? `解 ${a}x + ${b}y = ${istr(c)}：先求 gcd(${a}, ${b}) 和 Bézout 係數` : `gcd(${a}, ${b})，同時求 s、t 使 ${a}s + ${b}t = gcd`;

      function frame(caption, line, o) {
        const nodes = [], labels = [];
        labels.push({ id: "head", x: 16, y: 22, text: head, cls: "strong", anchor: "start" });
        if (o.eq) labels.push({ id: "eq", x: 16, y: 54, text: o.eq, anchor: "start", cls: o.eqCls || "" });
        [["i", "i"], ["r", "rᵢ"], ["q", "qᵢ"], ["s", "sᵢ"], ["t", "tᵢ"]].forEach(([key, txt]) =>
          labels.push({ id: "h" + key, x: COL[key], y: 92, text: txt, cls: "title" }));
        labels.push({ id: "he", x: COL.e, y: 92, text: "rᵢ = sᵢ·a + tᵢ·b", cls: "title", anchor: "start" });
        for (let i = 0; i < o.rows; i++) {
          const y = Y0 + i * RH;
          const st = (o.st || {})[i] || (T.r[i] === 0 ? "muted" : "default");
          labels.push({ id: "ri" + i, x: COL.i, y, text: String(i) });
          nodes.push({ id: "r" + i, label: istr(T.r[i]), shape: "box", x: COL.r, y, w: 96, h: 24, state: (o.rst || {})[i] || st });
          if (i >= 1 && T.q[i] != null && i < o.qrows) nodes.push({ id: "q" + i, label: String(T.q[i]), shape: "box", x: COL.q, y, w: 64, h: 24, state: (o.qst || {})[i] || "default" });
          nodes.push({ id: "s" + i, label: istr(T.s[i]), shape: "box", x: COL.s, y, w: 96, h: 24, state: st });
          nodes.push({ id: "t" + i, label: istr(T.t[i]), shape: "box", x: COL.t, y, w: 96, h: 24, state: st });
          if (i === 0) labels.push({ id: "e0", x: COL.e, y, text: `a = 1·a + 0·b`, anchor: "start" });
          if (i === 1) labels.push({ id: "e1", x: COL.e, y, text: `b = 0·a + 1·b`, anchor: "start" });
        }
        (o.lines || []).forEach((t, j) => labels.push({ id: "L" + j, x: 16, y: bottom + j * 26, text: t.text, cls: t.cls || "", anchor: "start" }));
        return { nodes, labels, caption, line };
      }

      const swap = a < b && a !== 0;
      rec.push(frame(`表格的前兩列是 a、b 自己：a = 1·a + 0·b、b = 0·a + 1·b，所以 (s, t) 分別是 (1, 0)、(0, 1)。之後每一列都用 <b>新列 = 前前列 − q × 前列</b>，r、s、t 三欄用同一條式子，所以「r = s·a + t·b」會一直成立。${swap ? `a &lt; b，第一步的商會是 0，等於把兩數對調。` : ""}${b === 0 ? "b = 0，不用做任何除法：gcd(a, 0) = a。" : ""}`,
        L.init, { rows: 2, qrows: 0, st: { 0: "new", 1: "new" } }));

      for (let i = 1; i <= k && T.r[i] !== 0; i++) {
        const q = T.q[i];
        const eq = `${T.r[i - 1]} = ${q} × ${T.r[i]} + ${T.r[i + 1]}`;
        const st = { [i + 1]: "new", [i]: "active" };
        const sTxt = `s = ${istr(T.s[i - 1])} − ${q} × ${par(T.s[i])} = ${istr(T.s[i + 1])}`;
        const tTxt = `t = ${istr(T.t[i - 1])} − ${q} × ${par(T.t[i])} = ${istr(T.t[i + 1])}`;
        const why = q === 0 ? "（商是 0：r 比除數小，這一步只是把兩數對調）" : T.r[i + 1] === 0 ? "，餘數是 0，停止" : "";
        rec.push(frame(`第 ${i} 次除法：r<sub>${i - 1}</sub> ÷ r<sub>${i}</sub>，<b>${eq}</b>${why}。新列 r<sub>${i + 1}</sub> = ${T.r[i + 1]}；${sTxt}、${tTxt}。${T.r[i + 1] !== 0 ? `驗算這一列：${par(T.s[i + 1])} × ${a} + ${par(T.t[i + 1])} × ${b} = ${T.r[i + 1]}。` : ""}`,
          L.step, { rows: i + 2, qrows: i + 1, st, qst: { [i]: "active" }, eq, eqCls: "strong" }));
      }

      const sx = T.s[k], ty = T.t[k];
      const fin = { [k]: "found" };
      const bez = `${a} × ${par(sx)} + ${b} × ${par(ty)} = ${g}`;
      const verify = `驗算：${istr(a * sx)} + ${par(b * ty)} = ${a * sx + b * ty}`;
      const baseLines = [{ text: `gcd(${a}, ${b}) = ${g}（餘數 0 的前一列）`, cls: "ok" }, { text: `Bézout：${bez}`, cls: "strong" }];
      const stopEq = k >= 1 ? `${T.r[k - 1]} = ${T.q[k]} × ${T.r[k]} + 0` : `b = 0`;
      rec.push(frame(`r<sub>${k + 1}</sub> = 0，迴圈停止。<b>最後一個非零餘數</b> r<sub>${k}</sub> = <b>${g}</b> 就是 gcd(${a}, ${b})${k === 1 && b !== 0 ? "（b 整除 a）" : ""}。這一列的 s = ${istr(sx)}、t = ${istr(ty)}，代表 <b>${bez}</b>。`,
        [L.stop].concat(L.ret), { rows: k + 2 > n ? n : k + 2, qrows: k + 1, st: fin, eq: stopEq, lines: baseLines }));
      const ok = a * sx + b * ty === g;
      rec.push(frame(`把 Bézout 等式乘開驗算：${a} × ${par(sx)} = ${istr(a * sx)}，${b} × ${par(ty)} = ${istr(b * ty)}，相加得 ${a * sx + b * ty}${ok ? "，等於 gcd，正確" : ""}。${g === 1 && b > 1 ? `gcd = 1，所以 ${a} 在 mod ${b} 下的反元素是 ${istr(sx)} mod ${b} = ${((sx % b) + b) % b}。` : ""}係數不唯一：(s + k·${b / g}, t − k·${a / g}) 也都成立。`,
        null, { rows: Math.min(n, k + 2), qrows: k + 1, st: fin, eq: stopEq, lines: baseLines.concat([{ text: verify, cls: "ok" }]) }));

      if (!dio) return rec.frames;

      // ---------- ax + by = c ----------
      const ls = baseLines.concat([{ text: verify, cls: "ok" }]);
      if (c % g !== 0) {
        ls.push({ text: `${istr(c)} 不是 gcd = ${g} 的倍數 → ${a}x + ${b}y = ${istr(c)} 沒有整數解`, cls: "warn" });
        rec.push(frame(`有解的條件是 gcd 整除 c。左邊 ${a}x + ${b}y 不管 x、y 取什麼整數都是 ${g} 的倍數，但 ${istr(c)} ÷ ${g} 餘 ${((c % g) + g) % g}，所以 <b>無解</b>。`,
          L.chk, { rows: Math.min(n, k + 2), qrows: k + 1, st: Object.assign({}, fin, { [k]: "removed" }), eq: stopEq, lines: ls }));
        return rec.frames;
      }
      const m = c / g, x0 = sx * m, y0 = ty * m, db = b / g, da = a / g;
      ls.push({ text: `${g} | ${istr(c)}：Bézout 兩邊乘 ${istr(m)} → 特解 x₀ = ${istr(x0)}、y₀ = ${istr(y0)}`, cls: "strong" });
      rec.push(frame(`gcd = ${g} 整除 c = ${istr(c)}，<b>有解</b>。把 Bézout 等式兩邊乘 c/g = ${istr(m)}：${a} × ${par(x0)} + ${b} × ${par(y0)} = ${istr(c)}，得到一組特解 x₀ = ${istr(x0)}、y₀ = ${istr(y0)}。`,
        [L.chk].concat(L.x0), { rows: Math.min(n, k + 2), qrows: k + 1, st: fin, eq: stopEq, lines: ls.slice() }));
      ls.push({ text: `通解 x = ${istr(x0)} + ${db}k，y = ${istr(y0)} − ${da}k（k 為任意整數）`, cls: "strong" });
      rec.push(frame(`其他解：x 加 b/g = ${db}、y 同時減 a/g = ${da}，左邊變化 ${a}·${db} − ${b}·${da} = 0，等號仍成立；而且所有解都長這樣。注意間隔是 b/g、a/g，不是 b、a${g > 1 ? `（用 ${b}、${a} 會漏掉一半以上的解）` : ""}。`,
        null, { rows: Math.min(n, k + 2), qrows: k + 1, st: fin, eq: stopEq, lines: ls.slice() }));
      if (c <= 0) return rec.frames;
      const kmin = -floorDiv(x0, db), kmax = floorDiv(y0, da), cnt = kmax >= kmin ? kmax - kmin + 1 : 0;
      let list = "";
      if (cnt > 0) {
        const show = [];
        for (let kk = kmin; kk <= kmax && show.length < 4; kk++) show.push(`(${x0 + kk * db}, ${y0 - kk * da})`);
        list = show.join("、") + (cnt > 4 ? "…" : "");
      }
      ls.push({ text: `非負解：x ≥ 0 ⇔ k ≥ ${istr(kmin)}，y ≥ 0 ⇔ k ≤ ${istr(kmax)} → 共 ${cnt} 組${cnt ? "：" + list : ""}`, cls: cnt ? "ok" : "warn" });
      rec.push(frame(`要 x、y 都 ≥ 0：${istr(x0)} + ${db}k ≥ 0 ⇔ k ≥ ⌈${istr(-x0)}/${db}⌉ = ${istr(kmin)}；${istr(y0)} − ${da}k ≥ 0 ⇔ k ≤ ⌊${istr(y0)}/${da}⌋ = ${istr(kmax)}。${cnt ? `k = ${istr(kmin)}～${istr(kmax)}，共 <b>${cnt}</b> 組非負解：${list}。` : `k 的範圍是空的，<b>沒有非負解</b>（有整數解，但一定有一個是負的）。`}`,
        L.k.concat([L.cnt]), { rows: Math.min(n, k + 2), qrows: k + 1, st: fin, eq: stopEq, lines: ls.slice() }));
      return rec.frames;
    }

    const inA = ui.input(player, { value: "1066601", width: 92, placeholder: "a" });
    inA.title = "a：0～9999999 的整數";
    const inB = ui.input(player, { value: "343033", width: 92, placeholder: "b" });
    inB.title = "b：0～9999999 的整數";
    const inC = ui.input(player, { value: "", width: 92, placeholder: "c（解方程用）" });
    inC.title = "c：解 ax + by = c 時才需要，−9999999～9999999";
    function fail(el, msg) {
      el.classList.add("is-error");
      setTimeout(() => el.classList.remove("is-error"), 700);
      player.resize(W, 200);
      player.load([{ caption: `${iconHTML("alert")} ${msg}`, line: null,
        labels: [{ id: "head", x: 16, y: 22, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
    }
    function readInt(el, name, lo, hi) {
      const s = el.value.trim().replace(/,/g, "");
      if (!/^-?\d+$/.test(s)) { fail(el, `${name}「${esc(el.value)}」不是整數。`); return null; }
      const v = Number(s);
      if (v < lo || v > hi) {
        fail(el, v < 0 && lo === 0 ? `${name} = ${istr(v)} 是負數。gcd 只看絕對值（gcd(−a, b) = gcd(a, b)），請輸入 0～${hi}。`
          : v < lo && lo === 1 ? `${name} = ${istr(v)}：解 ax + by = c 時 a、b 要是正整數（1～${hi}）；a 或 b 是 0 時方程退化成一個變數。`
          : `${name} = ${istr(v)} 超出範圍 ${istr(lo)}～${hi}（最多 7 位數，數字太大表格放不下）。`);
        return null;
      }
      return v;
    }
    function run(mode, a, b, c, autoplay = true) {
      if (a !== undefined) { inA.value = a; inB.value = b; inC.value = c === undefined ? "" : c; }
      const dio = mode === "dio";
      const A = readInt(inA, "a", dio ? 1 : 0, MAXV); if (A === null) return;
      const B = readInt(inB, "b", dio ? 1 : 0, MAXV); if (B === null) return;
      if (A === 0 && B === 0) return fail(inA, "a、b 不能同時是 0：每個正整數都整除 0，沒有「最大」公因數，gcd(0, 0) 沒有定義。");
      let C;
      if (dio) {
        if (inC.value.trim() === "") return fail(inC, "解 ax + by = c 要輸入 c，例如 a = 3、b = 5、c = 47。");
        C = readInt(inC, "c", -MAXV, MAXV); if (C === null) return;
      }
      const steps = extTable(A, B).k;
      if (steps > MAXSTEP) return fail(inA, `這組數要做 ${steps} 次除法，超過 ${MAXSTEP} 次表格放不下。這通常是相鄰 Fibonacci 數這種最壞情況，請改用上方「要除幾次：Lamé 定理」那一節的動畫觀察。`);
      player.setCode(dio ? CODE_D : CODE_EXT);
      const fr = build(A, B, C);
      player.resize(W, curH);
      player.load(fr, { autoplay });
    }
    ui.button(player, "求 gcd 與 Bézout", () => run("gcd"));
    ui.button(player, "解 ax + by = c", () => run("dio"));
    const ex = (label, mode, a, b, c, tip) => { const bt = ui.button(player, label, () => run(mode, a, b, c), "ghost"); bt.title = tip; };
    ex("1066601, 343033", "gcd", 1066601, 343033, undefined, "7 位數的考古題：gcd = 1103");
    ex("252, 198", "gcd", 252, 198, undefined, "gcd = 18，經典的 Bézout 例子");
    ex("233, 72", "gcd", 233, 72, undefined, "gcd = 1：求 72⁻¹ mod 233");
    ex("a < b", "gcd", 72, 233, undefined, "第一步商是 0，自動對調");
    ex("3x + 5y = 47", "dio", 3, 5, 47, "有 3 組非負解");
    ex("6x + 15y = 7", "dio", 6, 15, 7, "gcd = 3 不整除 7：無解");
    ex("12x + 18y = 30", "dio", 12, 18, 30, "gcd = 6，通解間隔 3 和 2");
    const demo = build(1066601, 343033);
    player.resize(W, curH);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫二：Lamé 定理（相鄰 Fibonacci 數 vs 隨機數）
  // =================================================================
  register("gcd-lame", function (root) {
    const W = 700;
    const ln = (s) => CODE_STEPS.findIndex((l) => l.includes(s)) + 1;
    const L = { loop: ln("while (b != 0)"), body: [ln("long long r = a % b;"), ln("a = b; b = r;"), ln("steps++;")], ret: ln("return steps;") };
    const player = new Player(root, {
      title: "Lamé's Theorem 最壞情況", width: W, height: 420, code: CODE_STEPS, wide: true,
      legend: [["active", "這一步的除數"], ["new", "剛算出的餘數"], ["found", "Fibonacci 數對"], ["compare", "同位數的隨機數對"], ["ghost", "Lamé 上界"]],
    });
    const fib = [0, 1];
    for (let i = 2; i <= 40; i++) fib.push(fib[i - 1] + fib[i - 2]);
    const steps = (a, b) => { let c = 0; while (b) { [a, b] = [b, a % b]; c++; } return c; };
    const digits = (v) => String(v).length;
    let seed = 12345;
    const rnd = () => {                                // mulberry32：固定種子讓示範每次一樣
      seed = (seed + 0x6D2B79F5) | 0;
      let z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
    const randIn = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    let curH = 420;

    function build(n) {
      const a = fib[n + 1], b = fib[n];
      const chain = [];                                 // 餘數序列 r0 = a, r1 = b, ...
      for (let i = n + 1; i >= 2; i--) chain.push(fib[i]);
      chain.push(0);                                    // F(3) = 2 × F(2) + 0：最後一步餘數 0
      const PER = 7, CW = 92, cx = (j) => 60 + (j % PER) * CW, cy = (j) => 84 + Math.floor(j / PER) * 52;
      const chainRows = Math.ceil(chain.length / PER);
      const barTop = 84 + chainRows * 52 + 20;
      // 隨機數對：位數和 F(n+1)、F(n) 相同，b ≤ a
      const da = digits(a), db = digits(b);
      const pairs = [];
      for (let j = 0; j < 5; j++) {
        const A = randIn(da === 1 ? 1 : Math.pow(10, da - 1), Math.pow(10, da) - 1);
        let B = randIn(db === 1 ? 1 : Math.pow(10, db - 1), Math.pow(10, db) - 1);
        if (B > A) B = A;
        pairs.push([A, B, steps(A, B)]);
      }
      const fs = n - 1, bound = 5 * db;
      const rowsY = (j) => barTop + 36 + j * 34;
      const maxv = Math.max(bound, fs, ...pairs.map((p) => p[2]));
      const BX = 250, BW = W - BX - 60, scale = BW / maxv;
      curH = rowsY(7) + 10;

      function frame(caption, line, o) {
        const nodes = [], labels = [], edges = [];
        labels.push({ id: "head", x: 16, y: 22, text: `相鄰 Fibonacci 數：gcd(F${n + 1}, F${n}) = gcd(${a}, ${b})`, cls: "strong", anchor: "start" });
        labels.push({ id: "sub", x: 16, y: 48, text: "每一步 F(k+1) = 1 × F(k) + F(k−1)：商永遠是 1，餘數縮得最慢", anchor: "start" });
        for (let j = 0; j < Math.min(o.shown, chain.length); j++) {
          const st = j === o.cur ? "active" : j === o.cur + 1 ? "new" : j === chain.length - 1 ? "muted" : "found";
          nodes.push({ id: "c" + j, label: String(chain[j]), shape: "box", x: cx(j), y: cy(j), w: CW - 10, h: 26, state: o.done ? (j === chain.length - 1 ? "muted" : "found") : st, sub: j === chain.length - 1 ? "" : `F${n + 1 - j}` });
        }
        if (o.bars) {
          labels.push({ id: "bh", x: 16, y: barTop + 6, text: `同樣位數（${da} 位、${db} 位）的數對要做幾次除法`, cls: "title", anchor: "start" });
          const rows = [[`F${n + 1}, F${n}`, fs, "found"]].concat(pairs.map((p) => [`${p[0]}, ${p[1]}`, p[2], "compare"]));
          rows.slice(0, o.bars).forEach((rw, j) => {
            const w = Math.max(rw[1] * scale, 6);
            labels.push({ id: "bl" + j, x: 16, y: rowsY(j), text: rw[0], anchor: "start" });
            nodes.push({ id: "b" + j, label: "", shape: "box", x: BX + w / 2, y: rowsY(j), w, h: 22, state: rw[2] });
            labels.push({ id: "bv" + j, x: BX + w + 8, y: rowsY(j), text: String(rw[1]), anchor: "start", cls: j === 0 ? "ok" : "" });
          });
          if (o.bound) {
            const w = bound * scale;
            labels.push({ id: "bl6", x: 16, y: rowsY(6), text: `Lamé 上界 5 × ${db} 位`, anchor: "start" });
            nodes.push({ id: "b6", label: "", shape: "box", x: BX + w / 2, y: rowsY(6), w, h: 22, state: "ghost" });
            labels.push({ id: "bv6", x: BX + w + 8, y: rowsY(6), text: String(bound), anchor: "start", cls: "strong" });
          }
        }
        return { nodes, labels, edges, caption, line };
      }

      const rec = new Recorder();
      rec.push(frame(`F${n + 1} = ${a}、F${n} = ${b}。Lamé 定理說：輾轉相除要做 k 次除法，較小的數至少是 F(k+1)。反過來，相鄰 Fibonacci 數剛好「卡在」這個下界上，是最壞情況：gcd(F${n + 1}, F${n}) 需要 ${fs} 次除法。`, null, { shown: 2, cur: 0 }));
      for (let j = 0; j + 2 < chain.length; j++) {
        const last = j + 2 === chain.length - 1;
        rec.push(frame(`第 ${j + 1} 次除法：${chain[j]} = ${last ? Math.floor(chain[j] / chain[j + 1]) : 1} × ${chain[j + 1]} + ${chain[j + 2]}。${last ? `餘數 0，停止；gcd = ${chain[j + 1]}（相鄰 Fibonacci 數一定互質）。` : `商是 1，新餘數 ${chain[j + 2]} 約是除數的 ${(chain[j + 2] / chain[j + 1]).toFixed(3)} 倍（趨近 1/φ ≈ 0.618），每次只縮小一點點。`}`,
          L.body, { shown: j + 3, cur: j + 1 }));
      }
      rec.push(frame(`共 <b>${fs}</b> 次除法：每算出一個新餘數就是一次除法，a、b 之後一共算出 ${chain.length - 2} 個餘數（含最後的 0）。接下來和同樣位數的隨機數比一比。`, L.ret, { shown: chain.length, done: true, bars: 1 }));
      rec.push(frame(`隨機取 5 組位數一樣的數對（a 是 ${da} 位、b 是 ${db} 位），除法次數是 ${pairs.map((p) => p[2]).join("、")}，${pairs.every((p) => p[2] <= fs) ? "都不超過" : "大多不超過"} Fibonacci 數對的 ${fs} 次。隨機數對常常一步就出現較大的商，餘數縮得快。`, null, { shown: chain.length, done: true, bars: 6 }));
      rec.push(frame(`Lamé 上界：除法次數 ≤ 5 × (b 的十進位位數) = 5 × ${db} = <b>${bound}</b>。Fibonacci 數對 ${fs} 次，${fs <= bound ? "沒有超過" : "超過（不應發生）"}；所以步數是 O(log min(a, b))，b 每多一位數，最多只多 5 步。`, null, { shown: chain.length, done: true, bars: 6, bound: true }));
      return rec.frames;
    }

    const inN = ui.input(player, { value: "13", width: 64, placeholder: "n" });
    inN.title = "n：3～30，數對是 (F(n+1), F(n))";
    function run(n, autoplay = true, toEnd = false) {
      if (n !== undefined) inN.value = n;
      const v = ui.int(inN, { min: 3, max: 30 });
      if (v === null) {
        player.resize(W, 200);
        player.load([{ caption: `${iconHTML("alert")} n 要是 3～30 的整數（F31 = 1346269 已經是 7 位數，再大餘數序列放不下）。`, line: null,
          labels: [{ id: "head", x: 16, y: 22, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
        return;
      }
      const fr = build(v);
      player.resize(W, curH);
      player.load(fr, { autoplay, start: toEnd ? fr.length - 1 : 0 });
    }
    ui.button(player, "比較", () => run());
    const rr = ui.button(player, "換一組隨機數", () => { seed = (seed ^ Date.now()) | 0; run(undefined, false, true); }, "ghost");
    rr.title = "保留 n，重新抽 5 組隨機數對";
    const ex = (label, n, tip) => { const bt = ui.button(player, label, () => run(n), "ghost"); bt.title = tip; };
    ex("F6, F5", 5, "8 和 5：4 次除法");
    ex("F14, F13", 13, "377 和 233：12 次除法");
    ex("F31, F30", 30, "7 位數：29 次除法");
    const demo = build(13);
    player.resize(W, curH);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 靜態圖
  // =================================================================
  figure("gcd-euclid-exponents", () => {
    const P = [2, 3, 5, 7], ea = [3, 2, 1, 0], eb = [2, 1, 0, 1];
    const X = (j) => 250 + j * 92, nodes = [], labels = [];
    labels.push({ id: "hp", x: 16, y: 30, text: "質數 p", cls: "title", anchor: "start" });
    const rows = [["a = 360 的次方", ea, "default"], ["b = 84 的次方", eb, "default"], ["gcd：取較小", null, "found"], ["lcm：取較大", null, "new"]];
    rows.forEach(([name], i) => labels.push({ id: "rn" + i, x: 16, y: 70 + i * 40, text: name, anchor: "start" }));
    P.forEach((p, j) => {
      labels.push({ id: "p" + j, x: X(j), y: 30, text: String(p) });
      nodes.push({ id: "a" + j, label: String(ea[j]), shape: "box", x: X(j), y: 70, w: 56, h: 28 });
      nodes.push({ id: "b" + j, label: String(eb[j]), shape: "box", x: X(j), y: 110, w: 56, h: 28 });
      nodes.push({ id: "g" + j, label: String(Math.min(ea[j], eb[j])), shape: "box", x: X(j), y: 150, w: 56, h: 28, state: "found" });
      nodes.push({ id: "l" + j, label: String(Math.max(ea[j], eb[j])), shape: "box", x: X(j), y: 190, w: 56, h: 28, state: "new" });
    });
    labels.push({ id: "f1", x: 16, y: 236, text: "gcd = 2²·3¹ = 12，lcm = 2³·3²·5·7 = 2520", cls: "strong", anchor: "start" });
    labels.push({ id: "f2", x: 16, y: 262, text: "min + max = 兩個次方的和，所以 12 × 2520 = 30240 = 360 × 84", anchor: "start" });
    return { width: 640, height: 280, nodes, labels };
  });

  figure("gcd-euclid-squares", () => {
    const U = 6, ox = 30, oy = 40;                    // 42 × 30 的長方形，每單位 6px
    const sq = (id, x, y, s, st, label) => ({ id, label, shape: "box", x: ox + (x + s / 2) * U, y: oy + (y + s / 2) * U, w: s * U - 2, h: s * U - 2, state: st });
    const nodes = [
      sq("A", 0, 0, 30, "compare", "30 × 30"),
      sq("B1", 30, 0, 12, "active", "12"),
      sq("B2", 30, 12, 12, "active", "12"),
      sq("C1", 30, 24, 6, "found", "6"),
      sq("C2", 36, 24, 6, "found", "6"),
    ];
    const tx = ox + 42 * U + 30;
    const labels = [
      { id: "t0", x: ox, y: 20, text: "42 × 30 的長方形，每次切掉能放的最大正方形", anchor: "start", cls: "title" },
      { id: "e1", x: tx, y: 70, text: "42 = 1 × 30 + 12", anchor: "start", cls: "strong" },
      { id: "d1", x: tx, y: 94, text: "切 1 個 30 × 30（藍），剩 12 × 30", anchor: "start" },
      { id: "e2", x: tx, y: 130, text: "30 = 2 × 12 + 6", anchor: "start", cls: "strong" },
      { id: "d2", x: tx, y: 154, text: "切 2 個 12 × 12（橘），剩 12 × 6", anchor: "start" },
      { id: "e3", x: tx, y: 190, text: "12 = 2 × 6 + 0", anchor: "start", cls: "strong" },
      { id: "d3", x: tx, y: 214, text: "2 個 6 × 6（綠）剛好鋪滿：gcd = 6", anchor: "start", cls: "ok" },
    ];
    return { width: 640, height: 240, nodes, labels };
  });

  figure("gcd-euclid-lattice", () => {
    const UX = 26, UY = 22, OX = 70, OY = 300;        // 原點位置；x 從 −2 到 19，y 從 −3 到 11
    const P = (x, y) => [OX + x * UX, OY - y * UY];
    const nodes = [], edges = [], labels = [];
    const pt = (id, x, y) => { const [px, py] = P(x, y); nodes.push({ id, label: "", x: px, y: py, r: 1, state: "muted" }); };
    pt("xl", -2, 0); pt("xr", 21, 0); pt("yb", 0, -2); pt("yt", 0, 11.5);
    edges.push({ from: "xl", to: "xr", state: "muted" }, { from: "yb", to: "yt", state: "muted" });
    for (let x = 5; x <= 20; x += 5) { const [px, py] = P(x, 0); labels.push({ id: "tx" + x, x: px, y: py + 16, text: String(x) }); }
    for (let y = 5; y <= 5; y += 5) { /* y = 10 的刻度會被 (−1, 10) 蓋住，只標 5 */ const [px, py] = P(0, y); labels.push({ id: "ty" + y, x: px - 14, y: py, text: String(y), anchor: "end" }); }
    labels.push({ id: "ax", x: P(21, 0)[0], y: P(21, 0)[1] - 14, text: "x" });
    labels.push({ id: "ay", x: P(0, 11.5)[0] + 14, y: P(0, 11.5)[1], text: "y" });
    // 直線 3x + 5y = 47 的兩個端點（x = −1 … 19 在畫面內）
    pt("l1", -1.5, 10.3); pt("l2", 19.8, -2.48);
    edges.push({ from: "l1", to: "l2", state: "compare", dashed: true });
    [[-1, 10], [4, 7], [9, 4], [14, 1], [19, -2]].forEach(([x, y], j) => {
      const [px, py] = P(x, y), ok = x >= 0 && y >= 0;
      nodes.push({ id: "s" + j, label: "", x: px, y: py, r: 7, state: ok ? "found" : "removed" });
      labels.push({ id: "sl" + j, x: px + 10, y: py - 16, text: `(${istr(x)}, ${istr(y)})`, anchor: "start", cls: ok ? "ok" : "warn" });
    });
    labels.push({ id: "t1", x: 610, y: 40, text: "3x + 5y = 47 的整數解", anchor: "end", cls: "strong" });
    labels.push({ id: "t2", x: 610, y: 66, text: "相鄰兩解：x + 5、y − 3", anchor: "end" });
    labels.push({ id: "t3", x: 610, y: 92, text: "綠色 3 組是非負解", anchor: "end", cls: "ok" });
    return { width: 640, height: 360, nodes, edges, labels };
  });
})();
