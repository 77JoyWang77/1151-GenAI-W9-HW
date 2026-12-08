/* =====================================================================
   Generating Functions（生成函數）主題的視覺化
   - gf-multiply  : 輸入每個變數允許的值（範圍、≥、偶數、奇數、倍數、集合、係數）與目標 r，
                    逐一乘上因式、追蹤 x^r 的係數怎麼由卷積組成，最後列出所有分配
   - gf-recurrence: 輸入 2 階遞迴 a(n) = c1·a(n−1) + c2·a(n−2) 與 a0、a1，
                    逐步列 G(x) 的方程 → 分母因式分解 → 部分分式 → 展開 → 和遞迴比對
   - 靜態圖：gf-clothesline、gf-shift、gf-convolution、gf-partition
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/generating-functions.c 原封不動取出（.work/sync_code.py）
  const CODE_MUL = /*CODE:polyMul*/[
      "void polyMul(const long long a[], const long long b[], long long c[], int R) {",
      "  long long t[MAXR + 1] = {0};",
      "  for (int i = 0; i <= R; i++) {",
      "    if (a[i] == 0) continue;",
      "    for (int j = 0; i + j <= R; j++)",
      "      t[i + j] += a[i] * b[j];                   /* x^i · x^j = x^(i+j) */",
      "  }",
      "  for (int k = 0; k <= R; k++) c[k] = t[k];       /* 只保留到 x^R */",
      "}"
  ];
  const CODE_COUNT = /*CODE:countSolutions*/[
      "long long countSolutions(int m, int allow[][MAXR + 1], int R) {",
      "  long long prod[MAXR + 1] = {1};                 /* 一開始是常數 1 */",
      "  for (int i = 0; i < m; i++) {",
      "    long long f[MAXR + 1];",
      "    for (int v = 0; v <= R; v++) f[v] = allow[i][v];",
      "    polyMul(prod, f, prod, R);                    /* 乘上第 i 個因式 */",
      "  }",
      "  return prod[R];                                 /* x^R 的係數 = 解的個數 */",
      "}"
  ];
  const CODE_RECGF = /*CODE:recGF*/[
      "void recGF(int k, const long long c[], const long long init[], long long P[], long long Q[]) {",
      "  Q[0] = 1;",
      "  for (int i = 1; i <= k; i++) Q[i] = -c[i];      /* Q(x) = 1 − c1 x − … − ck x^k */",
      "  for (int j = 0; j < k; j++) {                   /* P 只剩前 k 項：P_j = a_j − Σ c_i a_{j−i} */",
      "    P[j] = init[j];",
      "    for (int i = 1; i <= j; i++) P[j] -= c[i] * init[j - i];",
      "  }",
      "}"
  ];
  const CODE_DIV = /*CODE:seriesDiv*/[
      "void seriesDiv(const long long P[], int np, const long long Q[], int nq, long long a[], int N) {",
      "  for (int n = 0; n < N; n++) {",
      "    long long v = n < np ? P[n] : 0;",
      "    for (int i = 1; i < nq && i <= n; i++) v -= Q[i] * a[n - i];",
      "    a[n] = v;",
      "  }",
      "}"
  ];
  const CODE_P2 = /*CODE:partial2*/[
      "void partial2(const long long P[], long long r1, long long r2, Frac *A, Frac *B) {",
      "  *A = mkFrac(P[0] * r1 + P[1], r1 - r2);         /* 蓋住 (1 − r1 x)，代 x = 1/r1 */",
      "  *B = mkFrac(P[0] * r2 + P[1], r2 - r1);         /* 蓋住 (1 − r2 x)，代 x = 1/r2 */",
      "}"
  ];
  const CODE_PREP = /*CODE:partialRep*/[
      "void partialRep(const long long P[], long long r, Frac *A, Frac *B) {",
      "  *A = mkFrac(-P[1], r);                          /* 比較 x 的係數：−A r = P1 */",
      "  *B = mkFrac(P[0] * r + P[1], r);                /* 比較常數項：A + B = P0 */",
      "}"
  ];

  const MINUS = "−";
  const SUB = "₀₁₂₃₄₅₆₇₈₉", SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sub = (n) => String(n).split("").map((d) => SUB[+d]).join("");
  const sup = (n) => String(n).split("").map((d) => (d === "-" ? "⁻" : SUPS[+d])).join("");
  const istr = (v) => (v < 0 ? MINUS + -v : String(v));
  const xp = (k) => (k === 0 ? "1" : k === 1 ? "x" : "x" + sup(k));

  // =====================================================================
  // 1. gf-multiply：多項式相乘取係數
  // =====================================================================
  const CODE1 = [].concat(CODE_MUL, [""], CODE_COUNT);
  const ln1 = (s) => CODE1.findIndex((l) => l.includes(s)) + 1;
  const L1 = {
    init: ln1("long long prod[MAXR + 1] = {1};"),
    factor: ln1("f[v] = allow[i][v];"),
    call: ln1("polyMul(prod, f, prod, R);"),
    conv: ln1("t[i + j] += a[i] * b[j];"),
    copy: ln1("for (int k = 0; k <= R; k++) c[k] = t[k];"),
    ret: ln1("return prod[R];"),
  };

  const MAXR = 20, MAXM = 4;

  // 解析一個變數的限制，回傳 { coef, vals(值的陣列), desc } 或 { err }
  function parseSpec(raw, R) {
    let s = raw.trim().replace(/\s+/g, "").replace(/[≥]/g, ">=").replace(/[≤]/g, "<=").replace(/[～~–—]/g, "-").replace(/[，、]/g, ",");
    if (!s) return { err: "有一個變數的限制是空的" };
    let coef = 1;
    const cm = s.match(/^(\d+)[*×·](.+)$/);
    if (cm) { coef = +cm[1]; s = cm[2]; }
    if (coef < 1 || coef > 5) return { err: `係數 ${coef} 不合法（只接受 1～5）` };
    let test = null, desc = "";
    let m;
    if ((m = s.match(/^(\d+)-(\d+)$/))) {
      const a = +m[1], b = +m[2];
      if (a > b) return { err: `範圍 ${a}-${b} 的下限大於上限` };
      test = (v) => v >= a && v <= b; desc = `${a}–${b}`;
    } else if ((m = s.match(/^(?:>=)?(\d+)\+?$/)) && (s.endsWith("+") || s.startsWith(">="))) {
      const a = +m[1]; test = (v) => v >= a; desc = `≥ ${a}`;
    } else if (/^(even|偶數?)$/i.test(s)) { test = (v) => v % 2 === 0; desc = "偶數"; }
    else if (/^(odd|奇數?)$/i.test(s)) { test = (v) => v % 2 === 1; desc = "奇數"; }
    else if ((m = s.match(/^(\d+)k$/i))) {
      const d = +m[1];
      if (d < 2 || d > 10) return { err: `倍數 ${d}k 只接受 2k～10k` };
      test = (v) => v % d === 0; desc = `${d} 的倍數`;
    } else if ((m = s.match(/^\{([\d,]+)\}$/))) {
      const set = m[1].split(",").filter((t) => t !== "").map(Number);
      if (!set.length) return { err: "集合是空的" };
      test = (v) => set.includes(v); desc = "{" + [...new Set(set)].sort((a, b) => a - b).join(",") + "}";
    } else if ((m = s.match(/^(\d+)$/))) {
      const a = +m[1]; test = (v) => v === a; desc = `= ${a}`;
    } else {
      return { err: `看不懂「${esc(raw.trim())}」。可用的寫法：0-4、2+、even、odd、3k、{0,2,5}，前面可加係數如 2*3-6` };
    }
    const vals = [];
    for (let v = 0; coef * v <= R; v++) if (test(v)) vals.push(v);
    return { coef, vals, desc: (coef > 1 ? coef + "×" : "") + desc };
  }

  function mulPoly(a, f, R) {
    const t = new Array(R + 1).fill(0);
    for (let i = 0; i <= R; i++) {
      if (!a[i]) continue;
      for (let j = 0; i + j <= R; j++) t[i + j] += a[i] * f[j];
    }
    return t;
  }

  function enumerate(specs, R, limit) {
    const out = [];
    let total = 0;
    const cur = [];
    (function go(i, left) {
      if (i === specs.length) {
        if (left === 0) { total++; if (out.length < limit) out.push(cur.slice()); }
        return;
      }
      for (const v of specs[i].vals) {
        const c = specs[i].coef * v;
        if (c > left) break;
        cur.push(v); go(i + 1, left - c); cur.pop();
      }
    })(0, R);
    return { out, total };
  }

  register("gf-multiply", function (root) {
    const LX = 100, CWID = 38, BOX = 34;
    const widthFor = (R) => Math.max(560, LX + (R + 1) * CWID + 14);
    const player = new Player(root, {
      title: "Multiplying Generating Functions 多項式相乘取係數", width: widthFor(10), height: 312, code: CODE1, wide: true,
      legend: [["active", "因式中允許的次方"], ["compare", "對 xʳ 有貢獻的項"], ["new", "新算出的 xʳ 係數"], ["found", "答案"], ["muted", "係數 0"]],
    });
    const Y = { head: 34, f: 86, p: 162, q: 238 };
    const cx = (k) => LX + k * CWID + CWID / 2;

    function rowNodes(prefix, arr, y, R, stateOf) {
      const nodes = [];
      for (let k = 0; k <= R; k++) {
        nodes.push({ id: prefix + k, label: String(arr[k]), x: cx(k), y, shape: "box", w: BOX, h: 34, state: stateOf(k) });
      }
      return nodes;
    }
    function headLabels(R) {
      const ls = [];
      for (let k = 0; k <= R; k++) ls.push({ id: "h" + k, x: cx(k), y: Y.head, text: xp(k), cls: k === R ? "strong" : "" });
      return ls;
    }

    function build(specs, R) {
      const r = new Recorder();
      player.resize(widthFor(R), 312);
      const m = specs.length;
      const name = (i) => "x" + sub(i + 1);
      const eq = specs.map((s, i) => (s.coef > 1 ? s.coef : "") + name(i)).join(" + ") + " = " + R;
      let prod = new Array(R + 1).fill(0); prod[0] = 1;
      let gen = 0;
      const base = () => ({ labels: headLabels(R) });

      // 初始
      {
        const f = base();
        f.nodes = rowNodes(`P${gen}_`, prod, Y.p, R, (k) => (prod[k] ? "default" : "muted"));
        f.labels.push({ id: "lp", x: 10, y: Y.p, text: "目前乘積", anchor: "start", cls: "title" });
        f.labels.push({ id: "lsum", x: 10, y: Y.q + 50, text: `求 ${eq} 的解數 = 乘積中 ${xp(R)} 的係數`, anchor: "start" });
        f.caption = `要數 <b>${esc(eq)}</b> 的解：每個變數給一個因式，指數就是它能貢獻的值。乘積一開始是常數 1（還沒選任何變數時，「總和 0」有 1 種方法）。`;
        f.line = L1.init;
        r.push(f);
      }
      for (let i = 0; i < m; i++) {
        const sp = specs[i];
        const fac = new Array(R + 1).fill(0);
        sp.vals.forEach((v) => { fac[sp.coef * v] = 1; });
        const next = mulPoly(prod, fac, R);
        const facStr = sp.vals.length ? sp.vals.slice(0, 6).map((v) => xp(sp.coef * v)).join(" + ") + (sp.vals.length > 6 ? " + …" : "") : "0";
        const fLabel = `${name(i)}：${sp.desc.length > 9 ? sp.desc.slice(0, 8) + "…" : sp.desc}`;
        // (a) 列出因式
        {
          const f = base();
          f.nodes = rowNodes(`F${i}_`, fac, Y.f, R, (k) => (fac[k] ? "active" : "muted"))
            .concat(rowNodes(`P${gen}_`, prod, Y.p, R, (k) => (prod[k] ? "default" : "muted")));
          f.labels.push({ id: "lf", x: 10, y: Y.f, text: fLabel, anchor: "start", cls: "title" });
          f.labels.push({ id: "lp", x: 10, y: Y.p, text: "目前乘積", anchor: "start", cls: "title" });
          f.labels.push({ id: "lsum", x: 10, y: Y.q + 50, text: `f${sub(i + 1)}(x) = ${facStr}`, anchor: "start" });
          const why = sp.coef > 1 ? `係數是 ${sp.coef}，${name(i)} = v 時貢獻 ${sp.coef}v，所以只放 ${xp(sp.coef)} 的倍數次方` : `${name(i)} 可以取 ${esc(sp.desc)}，取 v 就放一項 x<sup>v</sup>`;
          f.caption = `第 ${i + 1} 個變數：${why}（只需要到 ${xp(R)}，更高的次方不影響答案）。`;
          f.line = L1.factor;
          r.push(f);
        }
        // (b) 相乘：x^R 的係數由哪些項組成
        {
          const contrib = [];
          for (let v = 0; v <= R; v++) if (fac[v] && prod[R - v]) contrib.push(v);
          const f = base();
          f.nodes = rowNodes(`F${i}_`, fac, Y.f, R, (k) => (contrib.includes(k) ? "compare" : fac[k] ? "active" : "muted"))
            .concat(rowNodes(`P${gen}_`, prod, Y.p, R, (k) => (contrib.includes(R - k) ? "compare" : prod[k] ? "default" : "muted")))
            .concat(rowNodes(`P${gen + 1}_`, next, Y.q, R, (k) => (k === R ? "new" : next[k] ? "default" : "muted")));
          f.edges = contrib.map((v) => ({ from: `P${gen}_${R - v}`, to: `F${i}_${v}`, state: "compare", dashed: true }));
          f.labels.push({ id: "lf", x: 10, y: Y.f, text: fLabel, anchor: "start", cls: "title" });
          f.labels.push({ id: "lp", x: 10, y: Y.p, text: "目前乘積", anchor: "start", cls: "title" });
          f.labels.push({ id: "lq", x: 10, y: Y.q, text: "相乘後", anchor: "start", cls: "title" });
          f.labels.push({ id: "lsum", x: 10, y: Y.q + 50, text: `新的 ${xp(R)} 係數 = ${contrib.length ? contrib.slice(0, 7).map((v) => prod[R - v]).join(" + ") + (contrib.length > 7 ? " + …" : "") : "0"} = ${next[R]}`, anchor: "start", cls: "strong" });
          const detail = contrib.length
            ? contrib.map((v) => `x<sup>${R - v}</sup>（${prod[R - v]} 種）× x<sup>${v}</sup>`).slice(0, 6).join("、") + (contrib.length > 6 ? "、…" : "")
            : "沒有任何一對次方加起來剛好是 " + R;
          f.caption = `卷積：x<sup>${R}</sup> 只能由「乘積的 x<sup>${R}−v</sup>」乘「因式的 x<sup>v</sup>」得到，${name(i)} = v 各是一類。${detail}${contrib.length ? `，共 ${next[R]} 種` : ""}。其他次方也照同樣規則算出整列。`;
          f.line = [L1.call, L1.conv];
          r.push(f);
        }
        prod = next; gen++;
      }
      // 最後
      {
        const f = base();
        f.nodes = rowNodes(`P${gen}_`, prod, Y.p, R, (k) => (k === R ? "found" : prod[k] ? "default" : "muted"));
        f.labels.push({ id: "lp", x: 10, y: Y.p, text: "最後乘積", anchor: "start", cls: "title" });
        f.labels.push({ id: "lsum", x: 10, y: Y.q + 50, text: `${xp(R)} 的係數 = ${prod[R]} → ${eq} 有 ${prod[R]} 組解`, anchor: "start", cls: "strong" });
        const { out, total } = enumerate(specs, R, 24);
        const list = out.map((t) => "(" + t.join(", ") + ")").join("、");
        const vars = "(" + specs.map((_, i) => name(i)).join(", ") + ")";
        f.caption = total
          ? `${iconHTML("check-circle")} 乘完 ${m} 個因式，x<sup>${R}</sup> 的係數是 <b>${prod[R]}</b>。對應的分配 ${vars}：${list}${total > out.length ? `……（只列前 ${out.length} 組）` : ""}。逐一列舉也是 ${total} 組，和係數一致。`
          : `${iconHTML("alert")} x<sup>${R}</sup> 的係數是 0：在這些限制下沒有任何分配能湊出 ${R}。`;
        f.line = L1.ret;
        r.push(f);
      }
      return r.frames;
    }

    function fail(msg) {
      player.resize(widthFor(10), 312);
      player.load([{ caption: iconHTML("alert") + " " + msg, line: null, labels: [] }], { autoplay: false });
    }

    const inSpec = ui.input(player, { value: "0-4; 0-4; 0-4", width: 190, placeholder: "例：2-5; 2*3-6; 4-7" });
    inSpec.setAttribute("aria-label", "每個變數的限制，用分號隔開");
    const inR = ui.input(player, { value: "10", width: 52, placeholder: "r" });
    inR.setAttribute("aria-label", "目標總和 r");

    function run(autoplay) {
      const R = ui.int(inR, { min: 0, max: MAXR });
      if (R === null) return fail(`目標 r 要是 0～${MAXR} 的整數（畫面最多放到 x<sup>${MAXR}</sup>）。`);
      const parts = inSpec.value.split(/[;；]/).filter((t) => t.trim() !== "");
      if (!parts.length || parts.length > MAXM) {
        inSpec.classList.add("is-error"); setTimeout(() => inSpec.classList.remove("is-error"), 700);
        return fail(`請輸入 1～${MAXM} 個變數的限制，用分號「;」隔開，例如 <code>0-4; 0-4; 0-4</code>。`);
      }
      const specs = [];
      for (const p of parts) {
        const s = parseSpec(p, R);
        if (s.err) {
          inSpec.classList.add("is-error"); setTimeout(() => inSpec.classList.remove("is-error"), 700);
          return fail(s.err);
        }
        specs.push(s);
      }
      player.load(build(specs, R), { autoplay });
    }
    ui.button(player, "相乘取係數", () => run(true));
    const ex = (label, spec, R) => ui.button(player, label, () => { inSpec.value = spec; inR.value = String(R); run(true); }, "ghost");
    ex("每個 ≤ 4", "0-4; 0-4; 0-4", 10);
    ex("成大 114", "2-5; 2*3-6; 4-7", 17);
    ex("偶數／≤2／3 的倍數", "even; 0-2; 3k", 12);
    ex("四顆骰子", "1-6; 1-6; 1-6; 1-6", 10);

    run(false);
    const f0 = player.frames[0];
    if (f0) { f0.caption = iconHTML("play") + " 按播放看示範：x₁ + x₂ + x₃ = 10、每個 0 ≤ xᵢ ≤ 4。" + f0.caption; player.show(0, true); }
  });

  // =====================================================================
  // 2. gf-recurrence：用生成函數解 2 階線性遞迴
  // =====================================================================
  const CODE2 = [].concat(CODE_RECGF, [""], CODE_P2, [""], CODE_PREP, [""], CODE_DIV);
  const ln2 = (s) => CODE2.findIndex((l) => l.includes(s)) + 1;
  const L2 = {
    q: ln2("Q[i] = -c[i];"),
    p: [ln2("P[j] = init[j];"), ln2("P[j] -= c[i] * init[j - i];")],
    p2: [ln2("*A = mkFrac(P[0] * r1 + P[1], r1 - r2);"), ln2("*B = mkFrac(P[0] * r2 + P[1], r2 - r1);")],
    p2head: ln2("void partial2("),
    prep: [ln2("*A = mkFrac(-P[1], r);"), ln2("*B = mkFrac(P[0] * r + P[1], r);")],
    prephead: ln2("void partialRep("),
    div: [ln2("long long v = n < np ? P[n] : 0;"), ln2("v -= Q[i] * a[n - i];")],
  };

  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  function Q(p, q = 1) { if (q < 0) { p = -p; q = -q; } const g = gcd(p, q) || 1; return { p: p / g, q: q / g }; }
  const qstr = (f) => (f.q === 1 ? istr(f.p) : istr(f.p) + "/" + f.q);
  // 「1 − r x」：r 為負時寫成 1 + |r|x
  const oneMinus = (r) => (r === 1 ? "1 − x" : r === -1 ? "1 + x" : r > 0 ? `1 − ${r}x` : `1 + ${-r}x`);
  // 多項式 Σ c_k x^k（整數）轉字串
  function polyStr(cs) {
    let s = "";
    cs.forEach((c, k) => {
      if (c === 0) return;
      const a = Math.abs(c), body = k === 0 ? String(a) : (a === 1 ? "" : a) + xp(k);
      s += s === "" ? (c < 0 ? MINUS : "") + body : (c < 0 ? " − " : " + ") + body;
    });
    return s || "0";
  }
  // 係數 A（分數）乘上 body；body 為空字串時只有係數。回傳 "符號|內容"
  const termStr = (A, body) => {
    if (A.p === 0) return "";
    const neg = A.p < 0, a = Q(Math.abs(A.p), A.q), one = a.p === 1 && a.q === 1;
    const cs = a.q === 1 ? String(a.p) : body ? "(" + qstr(a) + ")" : qstr(a);
    const dot = /^[A-Za-z]/.test(body) ? "" : "·";            // 5x、6x²G 不加點；2·3ⁿ、3·(−2)ⁿ 要加
    return (neg ? "−" : "+") + "|" + (!body ? cs : one ? body : cs + dot + body);
  };
  // 係數 A 放在分子：A/(den)
  const overStr = (A, den) => {
    if (A.p === 0) return "";
    const neg = A.p < 0, a = Q(Math.abs(A.p), A.q);
    return (neg ? "−" : "+") + "|" + (a.q === 1 ? a.p : "(" + qstr(a) + ")") + "/" + den;
  };
  function joinTerms(ts) {
    let s = "";
    ts.filter(Boolean).forEach((t) => { const [sg, b] = t.split("|"); s += s === "" ? (sg === "−" ? MINUS : "") + b : (sg === "−" ? " − " : " + ") + b; });
    return s || "0";
  }
  const pw = (r) => (r === 1 ? "" : r < 0 ? `(${MINUS}${-r})ⁿ` : r + "ⁿ");
  const times = (a, b) => (!b ? a : !a ? b : a + "·" + b);
  const fracDiv = (A, B) => { const p = A.p * B.q, q = A.q * B.p; return Q(p, q); };

  register("gf-recurrence", function (root) {
    const W = 680, H = 372;
    const player = new Player(root, {
      title: "Solving Recurrences with Generating Functions 用生成函數解遞迴", width: W, height: H, code: CODE2, wide: true,
      legend: [["active", "正在做的步驟"], ["found", "完成／比對一致"], ["removed", "比對不一致"], ["muted", "還沒算"]],
    });
    const STEP = ["定義", "乘 xⁿ 加總", "整理", "分母分解", "部分分式", "展開取係數"];
    const SY = [96, 128, 160, 192, 224, 256];
    const NMAX = 8, CX = (n) => 150 + n * 66;

    function build(c1, c2, a0, a1) {
      const r = new Recorder();
      // 方框放得下 5 位數：數值超過 ±99999 的項就不列（至少會有 a0～a3）
      const a = [a0, a1];
      while (a.length < NMAX) {
        const v = c1 * a[a.length - 1] + c2 * a[a.length - 2];
        if (Math.abs(v) > 99999) break;
        a.push(v);
      }
      const N = a.length;
      const cut = N < NMAX ? `（a${sub(N)} 起超過 5 位數，畫面只列前 ${N} 項）` : "";
      const P0 = a0, P1 = a1 - c1 * a0;
      const D = c1 * c1 + 4 * c2;
      const sq = D >= 0 ? Math.round(Math.sqrt(D)) : -1;
      const intRoots = D >= 0 && sq * sq === D && (c1 + sq) % 2 === 0;
      const r1 = intRoots ? (c1 + sq) / 2 : null, r2 = intRoots ? (c1 - sq) / 2 : null;
      const recStr = `aₙ = ${joinTerms([termStr(Q(c1), "aₙ₋₁"), termStr(Q(c2), "aₙ₋₂")])}`;
      const lines = [];
      const series = []; // 下方第二列：由 G 展開得到的係數
      const rowA = (state) => a.map((v, n) => ({ id: "a" + n, label: istr(v), x: CX(n), y: 44, shape: "box", w: 58, h: 30, state: state(n) }));
      const rowG = () => series.map((s, n) => ({ id: "g" + n, label: s.label, x: CX(n), y: 316, shape: "box", w: 58, h: 30, state: s.state }));
      const frame = (caption, line, opt = {}) => {
        const labels = [
          { id: "ta", x: 14, y: 44, text: "遞迴直接算", anchor: "start", cls: "title" },
          { id: "tg", x: 14, y: 316, text: "G(x) 展開", anchor: "start", cls: "title" },
        ];
        for (let n = 0; n < N; n++) labels.push({ id: "n" + n, x: CX(n), y: 18, text: "a" + sub(n), cls: "" });
        lines.forEach((t, i) => {
          labels.push({ id: "s" + i, x: 14, y: SY[i], text: STEP[i], anchor: "start", cls: "title" });
          labels.push({ id: "e" + i, x: 120, y: SY[i], text: t, anchor: "start", cls: i === lines.length - 1 && !opt.done ? "strong" : "" });
        });
        if (opt.warn) labels.push({ id: "warn", x: 120, y: SY[lines.length], text: opt.warn, anchor: "start", cls: "warn" });
        return { nodes: rowA(opt.aState || (() => "default")).concat(rowG()), labels, caption, line };
      };

      lines.push("G(x) = a₀ + a₁x + a₂x² + … = Σ aₙxⁿ");
      r.push(frame(`遞迴 <b>${esc(recStr)}</b>（n ≥ 2），a₀ = ${istr(a0)}、a₁ = ${istr(a1)}。上排是照遞迴直接算的前 ${N} 項${cut}；目標是把整個數列裝進一個函數 G(x)，解出 G 再取係數。`, null));

      const lhs = joinTerms(["+|G", termStr(Q(-a0), ""), termStr(Q(-a1), "x")]);
      const inner = a0 === 0 ? "G" : `(${joinTerms(["+|G", termStr(Q(-a0), "")])})`;
      lines.push(`${lhs} = ${joinTerms([termStr(Q(c1), "x" + inner), termStr(Q(c2), "x²G")])}`);
      r.push(frame(`把遞迴兩邊乘 xⁿ、對 n ≥ 2 加總。左邊 Σ aₙxⁿ 少了 n = 0、1 兩項，是 G − a₀ − a₁x；Σ aₙ₋₁xⁿ = x(G − a₀)（少了 a₀ 那一項）；Σ aₙ₋₂xⁿ = x²G（一項都不少）。`, L2.q));

      lines.push(`(${polyStr([1, -c1, -c2])})·G = ${polyStr([P0, P1])}`);
      r.push(frame(`G 移到同一邊：分母 Q(x) = 1 − c₁x − c₂x² = <b>${polyStr([1, -c1, -c2])}</b>；右邊只剩初始條件的項：P₀ = a₀ = ${istr(P0)}、P₁ = a₁ − c₁a₀ = ${istr(a1)} − (${istr(c1)})(${istr(a0)}) = ${istr(P1)}。<b>右邊不是 0</b>，初始條件就藏在這裡。`, L2.p));

      if (!intRoots) {
        const why = D < 0 ? `判別式 c₁² + 4c₂ = ${istr(D)} < 0，是共軛複根` : `判別式 c₁² + 4c₂ = ${D} 不是完全平方數（或根不是整數），是無理根`;
        for (let n = 0; n < N; n++) series.push({ label: istr(a[n]), state: "found" });
        r.push(frame(`${why}。方法完全一樣（分母分解成 (1 − r₁x)(1 − r₂x)，r₁、r₂ 就是特徵根），只是 A、B 會帶根號，這個動畫只處理整數根。下排用冪級數除法 P(x)/Q(x) 直接展開，和遞迴算的完全相同。`, L2.div, { warn: "特徵根不是整數：動畫只做到這裡", aState: () => "found" }));
        return r.frames;
      }

      let A, B, closed;
      if (r1 !== r2) {
        lines.push(`${polyStr([1, -c1, -c2])} = (${oneMinus(r1)})(${oneMinus(r2)})`);
        r.push(frame(`分母因式分解。1 − c₁x − c₂x² = (1 − r₁x)(1 − r₂x) 的 r₁、r₂ 正好是特徵方程式 ${joinTerms(["+|r²", termStr(Q(-c1), "r"), termStr(Q(-c2), "")])} = 0 的根：<b>r₁ = ${istr(r1)}、r₂ = ${istr(r2)}</b>。注意分母的「根」（讓分母為 0 的 x）是 1/r₁、1/r₂，是特徵根的倒數。`, L2.p2head));
        A = Q(P0 * r1 + P1, r1 - r2); B = Q(P0 * r2 + P1, r2 - r1);
        lines.push(`G = ${joinTerms([overStr(A, "(" + oneMinus(r1) + ")"), overStr(B, "(" + oneMinus(r2) + ")")])}`);
        r.push(frame(`部分分式（掩蓋法）：蓋住 (${oneMinus(r1)})、代 x = 1/${r1 < 0 ? "(" + istr(r1) + ")" : r1}，A = (P₀r₁ + P₁)/(r₁ − r₂) = (${istr(P0)}·${istr(r1)} + ${istr(P1)})/(${istr(r1)} − (${istr(r2)})) = <b>${qstr(A)}</b>；同理 B = (P₀r₂ + P₁)/(r₂ − r₁) = <b>${qstr(B)}</b>。檢查 A + B = ${qstr(Q(A.p * B.q + B.p * A.q, A.q * B.q))} = a₀。`, L2.p2));
        closed = (n) => (A.p * Math.pow(r1, n)) / A.q + (B.p * Math.pow(r2, n)) / B.q;
        lines.push(`aₙ = ${joinTerms([termStr(A, pw(r1)), termStr(B, pw(r2))])}`);
        for (let n = 0; n < N; n++) series.push({ label: "?", state: "muted" });
        r.push(frame(`每一項用 1/(1 − rx) = Σ rⁿxⁿ 展開，xⁿ 的係數就是 <b>${esc(lines[5])}</b>。這和特徵方程式法得到的通解、係數完全一樣。`, L2.div));
      } else {
        lines.push(`${polyStr([1, -c1, -c2])} = (${oneMinus(r1)})²`);
        r.push(frame(`分母是完全平方：(${oneMinus(r1)})²，對應特徵方程式的<b>重根 r = ${istr(r1)}</b>。重根時部分分式要放 A/(1 − rx) + B/(1 − rx)² 兩項。`, L2.prephead));
        A = Q(-P1, r1); B = Q(P0 * r1 + P1, r1);
        lines.push(`G = ${joinTerms([overStr(A, "(" + oneMinus(r1) + ")"), overStr(B, "(" + oneMinus(r1) + ")²")])}`);
        r.push(frame(`A(1 − rx) + B = P₀ + P₁x：比較 x 係數 −A·${istr(r1)} = ${istr(P1)}，得 <b>A = ${qstr(A)}</b>；比較常數 A + B = ${istr(P0)}，得 <b>B = ${qstr(B)}</b>。`, L2.prep));
        closed = (n) => (A.p * Math.pow(r1, n)) / A.q + (B.p * (n + 1) * Math.pow(r1, n)) / B.q;
        lines.push(`aₙ = ${joinTerms([termStr(A, pw(r1)), termStr(B, times("(n+1)", pw(r1)))])}`);
        for (let n = 0; n < N; n++) series.push({ label: "?", state: "muted" });
        r.push(frame(`1/(1 − rx)² = Σ (n + 1)rⁿxⁿ（就是 C(n + 1, n)·rⁿ），所以 <b>${esc(lines[5])}</b>。${A.q === 1 && B.q === 1 ? `整理成 ${esc(times("(" + joinTerms([termStr(Q(A.p + B.p), ""), termStr(B, "n")]) + ")", pw(r1)))}，` : ""}和特徵方程式法重根的 (α + βn)rⁿ 是同一個形式。`, L2.div));
      }
      // 逐項比對
      for (let n = 0; n < N; n++) {
        const v = closed(n);
        const ok = Math.abs(v - a[n]) < 1e-6;
        series[n] = { label: Number.isInteger(Math.round(v * 1e6) / 1e6) ? istr(Math.round(v)) : v.toFixed(2), state: ok ? "found" : "removed" };
      }
      const allOk = series.every((s) => s.state === "found");
      r.push(frame(allOk
        ? `${iconHTML("check-circle")} 把 n = 0～${N - 1} 代進閉合式，${N} 項都和上排遞迴直接算的一樣。這個比對很重要：n = 0、1 是用來解 A、B 的，一定對；n ≥ 2 才真的在檢查。`
        : `${iconHTML("alert")} 有項目不一致，表示前面某一步算錯了。`, L2.div, { done: true, aState: () => (allOk ? "found" : "default") }));
      return r.frames;
    }

    const inC = ui.input(player, { value: "1, 6", width: 80, placeholder: "c1, c2" });
    inC.setAttribute("aria-label", "遞迴係數 c1, c2");
    const inA = ui.input(player, { value: "1, 8", width: 80, placeholder: "a0, a1" });
    inA.setAttribute("aria-label", "初始條件 a0, a1");
    const fail = (msg, el) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ caption: iconHTML("alert") + " " + msg, line: null }], { autoplay: false });
    };
    function pair(el, lo, hi) {
      const ps = el.value.split(/[,，\s]+/).filter((t) => t !== "");
      if (ps.length !== 2) return null;
      const v = ps.map((t) => Number(t));
      if (!v.every((x) => Number.isInteger(x) && x >= lo && x <= hi)) return null;
      return v;
    }
    function run(autoplay) {
      const c = pair(inC, -12, 12);
      if (!c) return fail("係數要輸入兩個 −12～12 的整數，用逗號隔開，例如 <code>1, 6</code> 代表 aₙ = aₙ₋₁ + 6aₙ₋₂。", inC);
      if (c[1] === 0) return fail("c₂ 不能是 0：那樣是 1 階遞迴（aₙ = c₁aₙ₋₁，G = a₀/(1 − c₁x)），這個動畫示範 2 階。", inC);
      const a = pair(inA, -50, 50);
      if (!a) return fail("初始條件要輸入兩個 −50～50 的整數，例如 <code>1, 8</code> 代表 a₀ = 1、a₁ = 8。", inA);
      player.load(build(c[0], c[1], a[0], a[1]), { autoplay });
    }
    ui.button(player, "解遞迴", () => run(true));
    const ex = (label, c, a) => ui.button(player, label, () => { inC.value = c; inA.value = a; run(true); }, "ghost");
    ex("中央 115", "-1, 6", "0, 5");
    ex("重根", "4, -4", "1, 6");
    ex("河內塔", "3, -2", "0, 1");
    ex("Fibonacci", "1, 1", "0, 1");

    run(false);
    const f0 = player.frames[0];
    if (f0) { f0.caption = iconHTML("play") + " 按播放看示範。" + f0.caption; player.show(0, true); }
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  // 圖 1：數列掛在 x 的次方上
  figure("gf-clothesline", () => {
    const seq = [1, 1, 1, 1, 1, 1, 0, 0, 0];
    const X = (k) => 70 + k * 64;
    const nodes = seq.map((v, k) => ({ id: "c" + k, label: String(v), x: X(k), y: 92, shape: "box", w: 50, h: 40, state: v ? "found" : "muted" }));
    const labels = [{ id: "t", x: 20, y: 28, text: "數列 aₖ", anchor: "start", cls: "title" }];
    seq.forEach((_, k) => {
      labels.push({ id: "k" + k, x: X(k), y: 56, text: "a" + sub(k), cls: "" });
      labels.push({ id: "x" + k, x: X(k), y: 132, text: xp(k), cls: "strong" });
    });
    labels.push({ id: "tx", x: 20, y: 160, text: "掛在 xᵏ 上", anchor: "start", cls: "title" });
    labels.push({ id: "g", x: 320, y: 196, text: "G(x) = 1 + x + x² + x³ + x⁴ + x⁵ = (1 − x⁶)/(1 − x)", cls: "strong" });
    labels.push({ id: "n", x: 320, y: 226, text: "x⁶ 以後係數 0：分子的 −x⁶ 把無限等比級數從第 6 項切掉", cls: "" });
    return { width: 640, height: 250, nodes, labels };
  });

  // 圖 2：平移與微分
  figure("gf-shift", () => {
    const X = (k) => 210 + k * 62;
    const rows = [
      { name: "G(x)", seq: ["a₀", "a₁", "a₂", "a₃", "a₄", "a₅"], st: () => "default" },
      { name: "G − a₀ − a₁x", seq: ["0", "0", "a₂", "a₃", "a₄", "a₅"], st: (k) => (k < 2 ? "muted" : "default") },
      { name: "x²(G − a₀ − a₁x)", seq: ["0", "0", "0", "0", "a₂", "a₃"], st: (k) => (k < 4 ? "muted" : k === 4 ? "active" : "default") },
      { name: "G′(x)", seq: ["a₁", "2a₂", "3a₃", "4a₄", "5a₅", "6a₆"], st: () => "compare" },
    ];
    const nodes = [], labels = [];
    for (let k = 0; k < 6; k++) labels.push({ id: "h" + k, x: X(k), y: 24, text: xp(k), cls: "strong" });
    rows.forEach((r, i) => {
      const y = 66 + i * 54;
      labels.push({ id: "r" + i, x: 20, y, text: r.name, anchor: "start", cls: "strong" });
      r.seq.forEach((s, k) => nodes.push({ id: `n${i}_${k}`, label: s, x: X(k), y, shape: "box", w: 54, h: 36, state: r.st(k) }));
    });
    labels.push({ id: "note", x: 20, y: 286, text: "乘 x 往右移一格；去掉前兩項再乘 x²，a₂ 落在 x⁴。微分：第 k 項變成 (k+1)aₖ₊₁，整列往左移", anchor: "start", cls: "" });
    return { width: 640, height: 304, nodes, labels };
  });

  // 圖 3：乘積的係數是卷積
  figure("gf-convolution", () => {
    const X = (k) => 150 + k * 92;
    const nodes = [], edges = [], labels = [];
    for (let k = 0; k <= 4; k++) {
      nodes.push({ id: "a" + k, label: "a" + sub(k), x: X(k), y: 60, shape: "box", w: 56, h: 36, state: "compare" });
      nodes.push({ id: "b" + k, label: "b" + sub(k), x: X(k), y: 178, shape: "box", w: 56, h: 36, state: "active" });
      labels.push({ id: "xa" + k, x: X(k), y: 28, text: xp(k), cls: "" });
      labels.push({ id: "xb" + k, x: X(k), y: 210, text: xp(k), cls: "" });
    }
    for (let i = 0; i <= 4; i++) edges.push({ from: "a" + i, to: "b" + (4 - i), state: "compare" });
    labels.push({ id: "A", x: 20, y: 60, text: "A(x)", anchor: "start", cls: "strong" });
    labels.push({ id: "B", x: 20, y: 178, text: "B(x)", anchor: "start", cls: "strong" });
    labels.push({ id: "c", x: 340, y: 246, text: "A(x)B(x) 的 x⁴ 係數 c₄ = a₀b₄ + a₁b₃ + a₂b₂ + a₃b₁ + a₄b₀", cls: "strong" });
    return { width: 640, height: 266, nodes, edges, labels };
  });

  // 圖 4：n = 6 的相異部分分割 ↔ 奇數部分分割
  figure("gf-partition", () => {
    const L = ["6", "5 + 1", "4 + 2", "3 + 2 + 1"];
    const R = ["3 + 3", "5 + 1", "1 + 1 + 1 + 1 + 1 + 1", "3 + 1 + 1 + 1"];
    const why = ["6 = 2·3 → 兩個 3", "都是奇數，不動", "4 = 4·1、2 = 2·1 → 六個 1", "2 = 2·1 → 兩個 1"];
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "tl", x: 110, y: 22, text: "相異部分（4 種）", cls: "title" });
    labels.push({ id: "tr", x: 500, y: 22, text: "奇數部分（4 種）", cls: "title" });
    L.forEach((s, i) => {
      const y = 62 + i * 56;
      nodes.push({ id: "l" + i, label: s, x: 110, y, shape: "box", w: 150, h: 36, state: "compare" });
      nodes.push({ id: "r" + i, label: R[i], x: 500, y, shape: "box", w: 228, h: 36, state: "found" });
      edges.push({ from: "l" + i, to: "r" + i, directed: true, state: "default" });
      labels.push({ id: "w" + i, x: 295, y: y - 13, text: why[i], cls: "" });
    });
    labels.push({ id: "n", x: 320, y: 290, text: "偶數部分 2ᵗ·m 拆成 2ᵗ 個奇數 m；反過來把相同的奇數兩兩合併，就變回相異部分", cls: "" });
    return { width: 640, height: 310, nodes, edges, labels };
  });
})();
