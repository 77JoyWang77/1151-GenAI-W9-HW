/* =====================================================================
   Fast Fourier Transform（快速傅立葉轉換）主題的視覺化
   - fft-multiply : 輸入兩個多項式的係數（各 1～4 項），用 FFT 求值 → 點值相乘 → 逆 FFT 插值，
                    遞迴樹每一列是一層子問題（分組色 = 第幾組子問題），由下往上做 butterfly；
                    最後和直接相乘比對。複數顯示到小數 3 位。
   - 靜態圖：fft-pipeline、fft-unit-circle、fft-recursion-tree、fft-butterfly
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/fft.c 原封不動取出（.work/gen_code.py）
  /*CODE-BEGIN*/
  const CODE = [
    "void polyMultiply(const int *A, int na, const int *B, int nb, long long *c) {",
    "  int n = 1;",
    "  while (n < na + nb - 1) n *= 2;           /* n ≥ 乘積的項數，取 2 的冪 */",
    "  cplx *fa = calloc(n, sizeof(cplx));",
    "  cplx *fb = calloc(n, sizeof(cplx));",
    "  for (int i = 0; i < na; i++) fa[i] = A[i];    /* 其餘補 0 */",
    "  for (int i = 0; i < nb; i++) fb[i] = B[i];",
    "  fft(fa, n, 0);                            /* 求值：A(ω^k)，k = 0..n-1 */",
    "  fft(fb, n, 0);                            /* 求值：B(ω^k) */",
    "  for (int k = 0; k < n; k++)",
    "    fa[k] *= fb[k];                         /* 點值相乘：C(ω^k) = A(ω^k)·B(ω^k) */",
    "  fft(fa, n, 1);                            /* 插值：用 ω⁻¹ 再做一次 FFT */",
    "  for (int i = 0; i < na + nb - 1; i++)",
    "    c[i] = llround(creal(fa[i]) / n);       /* 除以 n，四捨五入去掉浮點誤差 */",
    "  free(fa);",
    "  free(fb);",
    "}",
    "",
    "void fft(cplx *a, int n, int invert) {",
    "  if (n == 1) return;                       /* 長度 1：DFT 就是自己 */",
    "  cplx *even = malloc(n / 2 * sizeof(cplx));",
    "  cplx *odd = malloc(n / 2 * sizeof(cplx));",
    "  for (int i = 0; i < n / 2; i++) {",
    "    even[i] = a[2 * i];                     /* 偶數項 a0, a2, a4, ... */",
    "    odd[i] = a[2 * i + 1];                  /* 奇數項 a1, a3, a5, ... */",
    "  }",
    "  fft(even, n / 2, invert);                 /* y^even = A_even 在 n/2 個 n/2 次單位根的值 */",
    "  fft(odd, n / 2, invert);                  /* y^odd  = A_odd  在 n/2 個 n/2 次單位根的值 */",
    "  double ang = (invert ? -2 : 2) * PI / n;  /* ω_n = e^(2πi/n)；逆轉換用 ω_n⁻¹ */",
    "  for (int k = 0; k < n / 2; k++) {",
    "    cplx w = cexp(I * ang * k);             /* 旋轉因子 ω_n^k */",
    "    cplx t = w * odd[k];                    /* ω^k · y_k^odd */",
    "    a[k] = even[k] + t;                     /* y_k       = y_k^even + ω^k y_k^odd */",
    "    a[k + n / 2] = even[k] - t;             /* y_(k+n/2) = y_k^even − ω^k y_k^odd */",
    "  }",
    "  free(even);",
    "  free(odd);",
    "}"
  ];
  /*CODE-END*/
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;

  // ---------- 小工具：複數與格式 ----------
  const MINUS = "−";
  const SUBS = "₀₁₂₃₄₅₆₇₈₉", SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sub = (k) => String(k).split("").map((d) => SUBS[+d]).join("");
  const sup = (k) => String(k).split("").map((d) => SUPS[+d]).join("");
  const C = (re, im) => ({ re, im: im || 0 });
  const add = (a, b) => C(a.re + b.re, a.im + b.im);
  const subC = (a, b) => C(a.re - b.re, a.im - b.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const omega = (m, k, inv) => { const t = ((inv ? -2 : 2) * Math.PI * k) / m; return C(Math.cos(t), Math.sin(t)); };
  const r3 = (x) => { const v = Math.round(x * 1000) / 1000; return Math.abs(v) < 5e-4 ? 0 : v; };
  const num = (x) => { const v = r3(x); return (v < 0 ? MINUS : "") + Math.abs(v).toFixed(3).replace(/\.?0+$/, ""); };
  const imAbs = (x) => { const s = num(Math.abs(x)); return (s === "1" ? "" : s) + "i"; };
  /** 複數的兩格顯示：[實部, 虛部]；虛部是 0 時第二格空白 */
  function parts(z) {
    const re = r3(z.re), im = r3(z.im);
    return [num(re), im === 0 ? "" : (im < 0 ? MINUS : "+") + imAbs(im)];
  }
  /** 一行的複數字串 a + bi */
  function lines(z) {
    const re = r3(z.re), im = r3(z.im);
    if (im === 0) return [num(re)];
    if (re === 0) return [(im < 0 ? MINUS : "") + imAbs(im)];
    return [num(re), (im < 0 ? MINUS : "+") + imAbs(im)];
  }
  const fmtC = (z) => lines(z).join("");
  const par = (z) => { const s = fmtC(z); return /^[−]?[\d.]+i?$/.test(s) && !s.startsWith(MINUS) ? s : "(" + s + ")"; };
  function poly(a, v) {
    const t = [];
    a.forEach((c, i) => {
      if (c === 0 && a.length > 1) return;
      const mono = i === 0 ? "" : i === 1 ? v : v + sup(i);
      const abs = Math.abs(c);
      const body = i === 0 ? String(abs) : (abs === 1 ? "" : String(abs)) + mono;
      t.push({ neg: c < 0, body });
    });
    if (!t.length) return "0";
    return t.map((x, i) => (i === 0 ? (x.neg ? MINUS : "") + x.body : (x.neg ? " − " : " + ") + x.body)).join("");
  }
  function parse(s, name) {
    const parts = s.trim().split(/[\s,，]+/).filter(Boolean);
    if (!parts.length) return `${name} 沒有輸入係數。請輸入 1～4 個整數，用逗號分開，例如 1, 2, 3（代表 1 + 2x + 3x²）。`;
    if (parts.length > 4) return `${name} 有 ${parts.length} 個係數，最多 4 個（兩個 4 項相乘最多 7 項，n = 8 剛好放得下）。`;
    const out = [];
    for (const p of parts) {
      const q = p.replace(MINUS, "-");
      if (!/^-?\d+$/.test(q)) return `${name} 的「${esc(p)}」不是整數。係數請用整數，用逗號分開。`;
      const v = Number(q);
      if (v < -9 || v > 9) return `${name} 的係數 ${esc(p)} 超出範圍，請用 −9～9（複數值才放得進格子）。`;
      out.push(v);
    }
    return out;
  }

  // =================================================================
  // 動畫：FFT 多項式乘法
  // =================================================================
  register("fft-multiply", function (root) {
    const W = 820, BW = 88, STEP = 92, BH = 48;
    const player = new Player(root, {
      title: "FFT Polynomial Multiplication FFT 多項式乘法", width: W, height: 700, code: CODE, wide: true,
      legend: [["g1", "第 1 組子問題"], ["g2", "第 2 組"], ["g3", "第 3 組"], ["g4", "第 4 組"],
        ["compare", "正在拆"], ["active", "butterfly 的輸入"], ["new", "剛算出"], ["found", "完成／相符"], ["muted", "這一步用不到"]],
    });

    function build(A, B, big) {
      const na = A.length, nb = B.length, terms = na + nb - 1;
      let n = 1;
      while (n < terms) n *= 2;
      const L = Math.round(Math.log2(n));
      const cx = (j) => 128 + ((8 - n) * STEP) / 2 + j * STEP;
      const rowY = (r) => 108 + r * 82;
      const stripTop = rowY(L) + BH / 2 + 34;
      const stripY = (s) => stripTop + 58 + s * 58;
      const cmpY = stripY(3) + 42;
      player.resize(W, cmpY + 22);

      const direct = new Array(terms).fill(0);
      A.forEach((x, i) => B.forEach((y, j) => (direct[i + j] += x * y)));

      const rec = new Recorder();
      const rows = [];                       // rows[r] = { vals, idx }
      let visible = 0;                       // 顯示幾列
      const strips = [null, null, null, null];
      const STRIP_NAME = ["A(ωᵏ)", "B(ωᵏ)", "C(ωᵏ)", "c = ÷ n"];
      const head = `A(x) = ${poly(A, "x")}，B(x) = ${poly(B, "x")}，n = ${n}`;

      // 遞迴樹每一列的排列：每一組拆成「偶數位置、奇數位置」
      const perms = [Array.from({ length: n }, (_, i) => i)];
      for (let r = 0; r < L; r++) {
        const m = n >> r, prev = perms[r], next = [];
        for (let s = 0; s < n; s += m) {
          const blk = prev.slice(s, s + m);
          next.push(...blk.filter((_, i) => i % 2 === 0), ...blk.filter((_, i) => i % 2 === 1));
        }
        perms.push(next);
      }
      const tone = (r, j) => { const m = n >> r; return m === 1 ? undefined : "g" + ((Math.floor(j / m) % 6) + 1); };

      function frame(caption, line, o) {
        const nodes = [], labels = [], edges = o.edges || [];
        // 一格 = 上下兩個相連的方塊：上半是實部、下半是虛部（文字要放在節點 label 才會畫在方塊上面）
        const cell = (id, x, y, z, state, tn) => {
          const [re, im] = parts(z);
          nodes.push({ id, label: re, shape: "box", x, y: y - BH / 4, w: BW, h: BH / 2, state, tone: tn });
          nodes.push({ id: id + "b", label: im, shape: "box", x, y: y + BH / 4, w: BW, h: BH / 2, state, tone: tn });
        };
        labels.push({ id: "head", x: 16, y: 22, text: head, cls: "strong", anchor: "start" });
        labels.push({ id: "tw", x: 16, y: 52, text: o.tw || "每一格上半是實部、下半是虛部（空白代表虛部是 0）", anchor: "start" });
        for (let r = 0; r < visible; r++) {
          const y = rowY(r);
          labels.push({ id: "rl" + r, x: 16, y, text: `長度 ${n >> r}`, anchor: "start", cls: "title" });
          rows[r].vals.forEach((z, j) => {
            const id = `t${r}-${j}`;
            cell(id, cx(j), y, z, (o.rs || {})[r] || "default", tone(r, j));
            if (o.idx) labels.push({ id: id + "i", x: cx(j), y: y - BH / 2 - 10, text: o.idx + sub(rows[r].idx[j]) });
          });
        }
        if (strips.some(Boolean)) {
          labels.push({ id: "sh", x: 16, y: stripTop, anchor: "start", cls: "title",
            text: `下方是在 ${n} 個 ${n} 次單位根上的值（第 k 格是 x = ω${sub(n)}ᵏ；每格上半實部、下半虛部）` });
          for (let j = 0; j < n; j++) labels.push({ id: "k" + j, x: cx(j), y: stripTop + 24, text: "k = " + j });
        }
        strips.forEach((vals, s) => {
          if (!vals) return;
          const y = stripY(s);
          labels.push({ id: "sn" + s, x: 16, y, text: STRIP_NAME[s], anchor: "start", cls: "strong" });
          vals.forEach((z, j) => {
            const id = `s${s}-${j}`;
            let st = (o.ss || {})[s] || "default";
            if (s === 3 && j >= terms) st = "muted";
            cell(id, cx(j), y, z, st);
          });
        });
        if (o.cmp) labels.push({ id: "cmp", x: 16, y: cmpY, text: o.cmp, anchor: "start", cls: o.cmpCls || "" });
        rec.push({ nodes, edges, labels, caption, line });
      }

      // 一次 FFT：拆 L 次、合併 L 次
      function runFFT(input, inv, tag, idxName, startCaption, startLine) {
        for (let r = 0; r <= L; r++) rows[r] = { vals: perms[r].map((i) => input[i]), idx: perms[r] };
        visible = 1;
        frame(startCaption, startLine, { rs: { 0: "compare" }, idx: idxName, ss: {} });
        const nm = idxName;
        for (let r = 0; r < L; r++) {
          visible = r + 2;
          const m = n >> r, h = m / 2;
          const rs = {};
          for (let q = 0; q < r; q++) rs[q] = "muted";
          rs[r] = "compare"; rs[r + 1] = "new";
          const blk = perms[r].slice(0, m), ev = blk.filter((_, i) => i % 2 === 0), od = blk.filter((_, i) => i % 2 === 1);
          const show = (arr) => arr.map((i) => nm + "<sub>" + i + "</sub>").join(" ");
          let cap = `長度 ${m} 的子問題（${n / m} 組，每組一個顏色）各拆成兩半：偶數位置放左半、奇數位置放右半。例如第 1 組 [${show(blk)}] → 偶 [${show(ev)}]、奇 [${show(od)}]。`;
          let line = [ln("even[i] = a[2 * i];"), ln("odd[i] = a[2 * i + 1];")];
          if (h === 1) {
            cap += "拆到長度 1：只有一項的多項式就是常數，它的 DFT 就是自己，遞迴在這裡停下。";
            line = line.concat(ln("if (n == 1) return;"));
          }
          frame(cap, line, { rs, idx: idxName, ss: {} });
        }
        for (let r = L - 1; r >= 0; r--) {
          const m = n >> r, h = m / 2;
          const out = new Array(n), edges = [];
          let ex = null;
          for (let s = 0; s < n; s += m) {
            for (let k = 0; k < h; k++) {
              const w = omega(m, k, inv), E = rows[r + 1].vals[s + k], O = rows[r + 1].vals[s + k + h];
              const t = mul(w, O);
              out[s + k] = add(E, t);
              out[s + k + h] = subC(E, t);
              if (s === 0 && k === (h > 1 ? 1 : 0)) ex = { k, w, E, O, t, y0: out[k], y1: out[k + h] };
              [s + k, s + k + h].forEach((from) => [s + k, s + k + h].forEach((to) =>
                edges.push({ from: `t${r + 1}-${from}`, to: `t${r}-${to}b`, state: "active", directed: true })));
            }
          }
          rows[r] = { vals: out, idx: rows[r].idx };
          const rs = {};
          for (let q = 0; q < visible; q++) rs[q] = "muted";
          rs[r + 1] = "active"; rs[r] = "new";
          const wsym = `ω${sub(m)}${inv ? "⁻ᵏ" : "ᵏ"}`;
          const tw = `這一層的旋轉因子 ${wsym}（k = 0～${h - 1}）：` + Array.from({ length: h }, (_, k) => fmtC(omega(m, k, inv))).join("，");
          const wk = `ω<sub>${m}</sub><sup>${inv ? "−" : ""}${ex.k}</sup>`;
          let cap = `由下往上合併長度 ${m} 的子問題：下一列每組的左半是偶數項的 DFT（E），右半是奇數項的 DFT（O）。` +
            `butterfly：y<sub>k</sub> = E<sub>k</sub> + ${inv ? "ω<sup>−k</sup>" : "ω<sup>k</sup>"}O<sub>k</sub>、y<sub>k+${h}</sub> = E<sub>k</sub> − ${inv ? "ω<sup>−k</sup>" : "ω<sup>k</sup>"}O<sub>k</sub>` +
            `（因為 ω<sup>k+${h}</sup> = −ω<sup>k</sup>，兩個輸出共用同一個乘積）。` +
            `例：第 1 組 k = ${ex.k}，${wk} = ${fmtC(ex.w)}，${wk}·O<sub>${ex.k}</sub> = ${par(ex.w)}·${par(ex.O)} = ${fmtC(ex.t)}，` +
            `y<sub>${ex.k}</sub> = ${par(ex.E)} + ${par(ex.t)} = ${fmtC(ex.y0)}，y<sub>${ex.k + h}</sub> = ${par(ex.E)} − ${par(ex.t)} = ${fmtC(ex.y1)}。`;
          if (r === 0) cap += inv ? `最上面一列是 n·c，還要除以 n = ${n}。` : `最上面一列就是 ${tag} 在 ${n} 個單位根的值。`;
          frame(cap, [ln("cplx t = w * odd[k];"), ln("a[k] = even[k] + t;"), ln("a[k + n / 2] = even[k] - t;")], { rs, tw, edges, ss: {} });
        }
        const rs = {};
        for (let q = 0; q < visible; q++) rs[q] = "muted";
        return rs;
      }

      // ---- 1. FFT(A) ----
      const pad = (a) => Array.from({ length: n }, (_, i) => C(i < a.length ? a[i] : 0));
      let rs = runFFT(pad(A), false, "A", "a",
        `乘積 C = A·B 最多 ${na} + ${nb} − 1 = ${terms} 項，至少要 ${terms} 個點才能決定它，所以 n 取 ≥ ${terms} 的最小 2 的冪 = ${n}，A 的係數補 0 到 ${n} 項。` +
        `先對 A 做 FFT（求值）：把 ${n} 個係數拆成偶數項與奇數項，一路拆到長度 1。`,
        [ln("while (n < na + nb - 1)"), ln("fa[i] = A[i];"), ln("fft(fa, n, 0);")]);
      strips[0] = rows[0].vals;
      frame(`FFT(A) 完成：${L} 層、每層 ${n / 2} 次 butterfly，A(ω${sub(n)}ᵏ) 存到下方第一列。直接用 Horner 求這 ${n} 個值要 ${n} × ${n} = ${n * n} 次乘加。`,
        ln("fft(fa, n, 0);"), { rs, ss: { 0: "found" } });

      // ---- 2. FFT(B) ----
      rs = runFFT(pad(B), false, "B", "b",
        `再對 B 做同樣的 FFT：B 也補 0 到 ${n} 項。遞迴樹的形狀只看 n，和係數是多少無關，所以拆法和 A 完全一樣。`,
        [ln("fb[i] = B[i];"), ln("fft(fb, n, 0);")]);
      strips[1] = rows[0].vals;
      frame(`FFT(B) 完成，B(ω${sub(n)}ᵏ) 存到第二列。現在兩個多項式都換成了點值表示，而且是在同一組 ${n} 個點上。`,
        ln("fft(fb, n, 0);"), { rs, ss: { 1: "found" } });

      // ---- 3. 點值相乘 ----
      strips[2] = strips[0].map((z, k) => mul(z, strips[1][k]));
      const k1 = n > 1 ? 1 : 0;
      frame(`點值相乘：C(ω<sup>k</sup>) = A(ω<sup>k</sup>)·B(ω<sup>k</sup>)，${n} 個點各乘一次，只要 Θ(n)。` +
        `例如 k = ${k1}：${par(strips[0][k1])}·${par(strips[1][k1])} = ${fmtC(strips[2][k1])}。這正是點值表示的好處：乘法不用交叉相乘每一對係數。`,
        ln("fa[k] *= fb[k];"), { rs, ss: { 0: "active", 1: "active", 2: "new" } });

      // ---- 4. 逆 FFT ----
      rs = runFFT(strips[2], true, "C", "y",
        `插值：把 C 的 ${n} 個點值換回係數。逆 DFT 和 DFT 幾乎一樣，只要把 ω 換成 ω⁻¹，最後每項除以 n，所以直接呼叫同一個 fft()，invert = 1。`,
        [ln("fft(fa, n, 1);"), ln("double ang = (invert ? -2 : 2) * PI / n;")]);
      const top = rows[0].vals;
      strips[3] = top.map((z) => C(z.re / n, z.im / n));
      const got = strips[3].slice(0, terms).map((z) => Math.round(z.re));
      frame(`最上面一列除以 n = ${n} 得到 C 的係數，例如 c<sub>0</sub> = ${fmtC(top[0])} ÷ ${n} = ${fmtC(strips[3][0])}。` +
        `浮點運算會留下很小的誤差（例如 0.0000001i），實部四捨五入成整數就是答案。第 ${terms} 格以後是補的 0。`,
        ln("c[i] = llround("), { rs, ss: { 2: "muted", 3: "new" } });

      // ---- 5. 和直接乘比對 ----
      const ok = got.every((v, i) => v === direct[i]);
      const dstr = direct.map((v) => (v < 0 ? MINUS + -v : String(v))).join(", ");
      let cap = `C(x) = ${esc(poly(got, "x"))}。直接相乘要 ${na} × ${nb} = ${na * nb} 次係數乘法，結果 ${dstr}，${ok ? "和 FFT 完全相同" : "和 FFT 不一致（浮點誤差太大）"}。` +
        `項數多的時候差距才明顯：直接乘 Θ(n²)，FFT 是 3 次 Θ(n log n) 的轉換加上 Θ(n) 的點值相乘。`;
      if (big) {
        const digits = direct.slice();
        for (let i = 0; i + 1 < digits.length || digits[i] >= 10; i++) {
          if (i + 1 >= digits.length) digits.push(0);
          digits[i + 1] += Math.floor(digits[i] / 10);
          digits[i] %= 10;
        }
        while (digits.length > 1 && digits[digits.length - 1] === 0) digits.pop();
        const x = Number(A.slice().reverse().join("")), y = Number(B.slice().reverse().join(""));
        cap += ` 大整數乘法：把 x = 10 代入，係數 (${direct.join(", ")}) 由個位往上進位，得到 ${x} × ${y} = ${digits.slice().reverse().join("")}。`;
      }
      frame(cap, null, { rs, ss: { 3: ok ? "found" : "removed" }, cmp: `直接相乘：c = (${dstr})　${ok ? "相符" : "不一致"}`, cmpCls: ok ? "ok" : "warn" });
      return rec.frames;
    }

    const errFrame = (msg) => [{ caption: `${iconHTML("alert")} ${msg}`, line: null,
      labels: [{ id: "head", x: 16, y: 22, anchor: "start", cls: "warn", text: "輸入不正確" }] }];

    const inA = ui.input(player, { value: "1, 2, 3", width: 110, placeholder: "A 的係數" });
    inA.title = "A 的係數，由低次到高次：1, 2, 3 代表 1 + 2x + 3x²（1～4 個整數，−9～9）";
    const inB = ui.input(player, { value: "4, 5, 6", width: 110, placeholder: "B 的係數" });
    inB.title = "B 的係數，由低次到高次（1～4 個整數，−9～9）";
    let big = false;
    function run(a, b, isBig, autoplay = true) {
      if (a) { inA.value = a; inB.value = b; }
      big = !!isBig;
      const A = parse(inA.value, "A"), B = parse(inB.value, "B");
      for (const [v, el] of [[A, inA], [B, inB]]) {
        if (typeof v === "string") {
          el.classList.add("is-error");
          setTimeout(() => el.classList.remove("is-error"), 700);
          player.load(errFrame(v), { autoplay: false });
          return null;
        }
      }
      const frames = build(A, B, big);
      player.load(frames, { autoplay });
      return frames;
    }
    ui.button(player, "相乘", () => run(null, null, false));
    ui.button(player, "(1 + 2x)(3 + 4x)", () => run("1, 2", "3, 4", false), "ghost");
    ui.button(player, "4 項 × 4 項", () => run("1, -2, 3, 4", "2, 0, -1, 5", false), "ghost");
    ui.button(player, "大整數 123 × 456", () => run("3, 2, 1", "6, 5, 4", true), "ghost");

    const demo = run(null, null, false, false);
    demo[0].caption = iconHTML("play") + " 按播放看示範：(1 + 2x + 3x²)(4 + 5x + 6x²)。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 靜態圖
  // =================================================================
  // 圖：兩種表示與轉換成本
  figure("fft-pipeline", () => {
    const box = (id, x, y, label, state) => ({ id, label, x, y, shape: "box", w: 240, h: 46, state });
    return {
      width: 640, height: 300,
      nodes: [
        box("tl", 150, 60, "係數：a、b", "default"),
        box("tr", 490, 60, "係數：c = a·b", "found"),
        box("bl", 150, 240, "點值：A(ωᵏ)、B(ωᵏ)", "compare"),
        box("br", 490, 240, "點值：C(ωᵏ)", "compare"),
      ],
      edges: [
        { from: "tl", to: "tr", state: "muted", directed: true, dashed: true },
        { from: "tl", to: "bl", state: "found", directed: true },
        { from: "bl", to: "br", state: "found", directed: true },
        { from: "br", to: "tr", state: "found", directed: true },
      ],
      labels: [
        { id: "l1", x: 320, y: 40, text: "直接相乘 Θ(n²)" },
        { id: "l2", x: 160, y: 140, text: "求值：FFT", anchor: "start", cls: "strong" },
        { id: "l2b", x: 160, y: 162, text: "Θ(n log n)", anchor: "start" },
        { id: "l3", x: 320, y: 222, text: "逐點相乘 Θ(n)" },
        { id: "l4", x: 480, y: 140, text: "插值：逆 FFT", anchor: "end", cls: "strong" },
        { id: "l4b", x: 480, y: 162, text: "Θ(n log n)", anchor: "end" },
        { id: "l5", x: 320, y: 290, text: "點值要在 2n 個點（n 次單位根 ωᵏ = ω₂ₙᵏ）上取，才能決定 2n − 1 項的乘積" },
      ],
    };
  });

  // 圖：8 次單位根與折半引理
  figure("fft-unit-circle", () => {
    const cx = 165, cy = 172, R = 104, cx2 = 490, R2 = 78;
    const nodes = [{ id: "c8", label: "", x: cx, y: cy, r: R, state: "ghost" }, { id: "c4", label: "", x: cx2, y: cy, r: R2, state: "ghost" }];
    const labels = [];
    for (let k = 0; k < 8; k++) {
      const t = (2 * Math.PI * k) / 8;
      nodes.push({ id: "w" + k, label: "ω" + sup(k), x: cx + R * Math.cos(t), y: cy - R * Math.sin(t), r: 19, tone: "g" + ((k % 4) + 1) });
    }
    for (let k = 0; k < 4; k++) {
      const t = (2 * Math.PI * k) / 4;
      nodes.push({ id: "v" + k, label: "ω₄" + sup(k), x: cx2 + R2 * Math.cos(t), y: cy - R2 * Math.sin(t), r: 21, tone: "g" + (k + 1) });
    }
    labels.push({ id: "t1", x: cx, y: 18, text: "8 次單位根 ω₈ᵏ（下標省略）", cls: "strong" });
    labels.push({ id: "t2", x: cx2, y: 18, text: "平方後：4 次單位根", cls: "strong" });
    labels.push({ id: "a1", x: cx + R, y: cy + 34, text: "1" });
    labels.push({ id: "a2", x: cx + 26, y: cy - R, text: "i", anchor: "start" });
    labels.push({ id: "a3", x: cx - R - 26, y: cy, text: "−1", anchor: "end" });
    labels.push({ id: "a4", x: cx + R * 0.707 + 22, y: cy - R * 0.707 - 18, text: "(0.707, 0.707)", anchor: "start" });
    labels.push({ id: "m", x: 345, y: cy, text: "平方 →", cls: "strong" });
    labels.push({ id: "b1", x: 320, y: 316, text: "相對的兩點（ωᵏ 與 ωᵏ⁺⁴ = −ωᵏ）同一個顏色：平方後落在同一個 ω₄ᵏ" });
    return { width: 640, height: 330, nodes, labels };
  });

  // 圖：遞迴樹與 bit-reversal
  figure("fft-recursion-tree", () => {
    const n = 8, L = 3, cx = (j) => 132 + j * 66, rowY = (r) => 36 + r * 72;
    const perms = [[0, 1, 2, 3, 4, 5, 6, 7]];
    for (let r = 0; r < L; r++) {
      const m = n >> r, prev = perms[r], next = [];
      for (let s = 0; s < n; s += m) {
        const blk = prev.slice(s, s + m);
        next.push(...blk.filter((_, i) => i % 2 === 0), ...blk.filter((_, i) => i % 2 === 1));
      }
      perms.push(next);
    }
    const nodes = [], edges = [], labels = [];
    for (let r = 0; r <= L; r++) {
      const m = n >> r;
      labels.push({ id: "r" + r, x: 12, y: rowY(r), text: "長度 " + m, anchor: "start", cls: "title" });
      perms[r].forEach((i, j) => {
        nodes.push({ id: `n${r}-${i}`, label: "a" + sub(i), x: cx(j), y: rowY(r), shape: "box", w: 52, h: 34,
          tone: m === 1 ? undefined : "g" + (Math.floor(j / m) + 1), state: m === 1 ? "found" : "default" });
        if (r > 0) edges.push({ from: `n${r - 1}-${i}`, to: `n${r}-${i}`, state: "default" });
      });
    }
    perms[L].forEach((i, j) => {
      labels.push({ id: "b" + j, x: cx(j), y: rowY(L) + 36, text: i.toString(2).padStart(3, "0") });
      labels.push({ id: "c" + j, x: cx(j), y: rowY(L) + 58, text: j.toString(2).padStart(3, "0") });
    });
    labels.push({ id: "bl", x: 12, y: rowY(L) + 36, text: "索引", anchor: "start", cls: "title" });
    labels.push({ id: "cl", x: 12, y: rowY(L) + 58, text: "位置", anchor: "start", cls: "title" });
    labels.push({ id: "note", x: 330, y: rowY(L) + 88, text: "葉子的順序 0 4 2 6 1 5 3 7：把位置 j 的 3 個位元反過來，就是放在那裡的索引" });
    return { width: 660, height: rowY(L) + 104, nodes, edges, labels };
  });

  // 圖：一個 butterfly
  figure("fft-butterfly", () => ({
    width: 640, height: 272,
    nodes: [
      { id: "E", label: "Eₖ", x: 90, y: 70, shape: "box", w: 96, h: 44, sub: "例：−2", state: "active" },
      { id: "O", label: "Oₖ", x: 90, y: 180, shape: "box", w: 96, h: 44, sub: "例：−2", state: "active" },
      { id: "M", label: "×ωᵏ", x: 270, y: 180, r: 28, sub: "t = −2i", state: "compare" },
      { id: "Y0", label: "yₖ", x: 540, y: 70, shape: "box", w: 120, h: 44, sub: "E + t = −2 − 2i", state: "new" },
      { id: "Y1", label: "yₖ₊ₙ/₂", x: 540, y: 180, shape: "box", w: 120, h: 44, sub: "E − t = −2 + 2i", state: "new" },
    ],
    edges: [
      { from: "E", to: "Y0", directed: true }, { from: "E", to: "Y1", directed: true },
      { from: "O", to: "M", directed: true }, { from: "M", to: "Y0", directed: true }, { from: "M", to: "Y1", directed: true },
    ],
    labels: [
      { id: "p", x: 448, y: 116, text: "+t", cls: "strong" },
      { id: "q", x: 452, y: 166, text: "−t", cls: "warn" },
      { id: "n1", x: 320, y: 20, text: "n = 4、k = 1：E₁ = −2、O₁ = −2、ω₄¹ = i", cls: "strong" },
      { id: "n2", x: 320, y: 256, text: "一次複數乘法 t = ωᵏ·Oₖ，同時給出兩個輸出" },
    ],
  }));
})();
