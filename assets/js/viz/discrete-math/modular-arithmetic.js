/* =====================================================================
   Divisibility and Modular Arithmetic（整除與同餘）主題的視覺化
   - mod-pow : 輸入 a、n、m，逐步做平方乘法（列出 n 的二進位、每步的平方與乘入），
               gcd(a, m) = 1 時再用 Euler 定理把指數降到 mod φ(m) 對照
   - mod-crt : 輸入 2～3 條同餘式，逐步算 M、M_i、y_i = M_i⁻¹ mod m_i（擴展歐幾里得簡表），
               組合出解並驗算；模數不互質時改用兩兩合併，判斷有無解
   - 靜態圖：mod-div-negative、mod-residue-classes、mod-power-cycle、mod-inverse-rows、mod-crt-grid
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/modular-arithmetic.c 原封不動取出（.work/extract.py）
  const CODE_POW = /*CODE:powmod*/[
    "long long powmod(long long a, long long n, long long m) {",
    "  long long result = 1 % m;",
    "  a = mod(a, m);",
    "  while (n > 0) {",
    "    if (n & 1) result = result * a % m;  /* 這一位是 1：乘入 a^(2^k) */",
    "    a = a * a % m;                       /* 底數平方：a^(2^k) → a^(2^(k+1)) */",
    "    n >>= 1;                             /* 看下一個二進位位元 */",
    "  }",
    "  return result;",
    "}"
  ];
  const CODE_CRT_A = /*CODE:crt*/[
    "long long crt(int n, const long long a[], const long long m[], long long *Mout) {",
    "  long long M = 1, x = 0;",
    "  for (int i = 0; i < n; i++) M *= m[i];",
    "  for (int i = 0; i < n; i++) {",
    "    long long Mi = M / m[i];             /* 其他模數的乘積 */",
    "    long long yi = modinv(Mi, m[i]);     /* Mi yi ≡ 1 (mod m[i]) */",
    "    x = (x + mod(a[i], m[i]) * Mi % M * yi) % M;  /* 這一項 mod m[i] 是 a[i]，mod 其他 m[j] 是 0 */",
    "  }",
    "  *Mout = M;",
    "  return x;",
    "}"
  ];
  const CODE_CRT_B = /*CODE:crtMerge*/[
    "int crtMerge(long long a1, long long m1, long long a2, long long m2, long long *a, long long *m) {",
    "  long long p, q;",
    "  long long g = extgcd(m1, m2, &p, &q);  /* m1 p + m2 q = g */",
    "  if (mod(a2 - a1, g) != 0) return 0;    /* g 不整除 a2 − a1：兩條互相矛盾 */",
    "  long long L = m1 / g * m2;             /* lcm(m1, m2) */",
    "  long long t = mod(mod((a2 - a1) / g, m2 / g) * mod(p, m2 / g), m2 / g); /* m1 t ≡ a2 − a1 (mod m2) */",
    "  *a = mod(a1 + m1 * t, L);",
    "  *m = L;",
    "  return 1;",
    "}"
  ];
  const CODE_CRT = [].concat(CODE_CRT_A, [""], CODE_CRT_B);

  const MINUS = "−";
  const istr = (v) => (v < 0 ? MINUS + String(-v) : String(v));
  const mod = (a, m) => ((a % m) + m) % m;
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sup = (n) => String(n).split("").map((c) => SUP[+c]).join("");
  function factor(n) {
    const f = [];
    for (let d = 2; d * d <= n; d++) {
      if (n % d) continue;
      let e = 0;
      while (n % d === 0) { n /= d; e++; }
      f.push([d, e]);
    }
    if (n > 1) f.push([n, 1]);
    return f;
  }
  const phi = (n) => factor(n).reduce((r, [p]) => r / p * (p - 1), n);
  function powmod(a, n, m) {           // Number 安全：m ≤ 999
    let r = 1 % m, b = mod(a, m);
    while (n > 0) { if (n & 1) r = r * b % m; b = b * b % m; n = Math.floor(n / 2); }
    return r;
  }

  // =================================================================
  // 動畫一：快速冪
  // =================================================================
  register("mod-pow", function (root) {
    const W = 680, H = 352;
    const ln = (s) => CODE_POW.findIndex((l) => l.includes(s)) + 1;
    const L = {
      init: [ln("long long result = 1 % m;"), ln("a = mod(a, m);")],
      loop: ln("while (n > 0)"),
      mul: ln("if (n & 1) result = result * a % m;"),
      sq: ln("a = a * a % m;"),
      shift: ln("n >>= 1;"),
      ret: ln("return result;"),
    };
    const player = new Player(root, {
      title: "Square-and-Multiply 快速冪", width: W, height: H, code: CODE_POW, wide: true,
      legend: [["active", "目前處理的位元"], ["found", "位元是 1：乘進 result"], ["new", "剛平方得到的 a^(2^k)"], ["muted", "位元是 0：不乘"], ["removed", "硬套 Euler 得到的錯誤值"]],
    });

    let curW = W;
    function build(a0, n, m) {
      const A = mod(a0, m);
      const bits = n.toString(2), nb = n === 0 ? 0 : bits.length;
      const pw = [A];
      for (let k = 1; k <= nb; k++) pw.push(pw[k - 1] * pw[k - 1] % m);
      const need = String(m - 1).length * 9.5 + 14;               // 三位數的餘數要比較寬的格子
      const cw = nb ? Math.max(need, Math.min(56, (W - 130) / nb)) : 56;
      curW = Math.max(W, Math.ceil(130 + nb * cw));
      const X = (k) => 118 + (nb - 1 - k) * cw + cw / 2;
      const head = `${istr(a0)}^${n} mod ${m}`;
      const sub = `n = ${n}` + (nb ? ` = (${bits})₂，共 ${nb} 個位元` : "") + (A !== a0 ? `；先把 a 化成 ${istr(a0)} mod ${m} = ${A}` : "");

      function frame(caption, line, o) {
        const nodes = [], labels = [];
        labels.push({ id: "head", x: 16, y: 22, text: head, cls: "strong", anchor: "start" });
        labels.push({ id: "sub", x: 16, y: 48, text: sub, anchor: "start" });
        if (nb) {
          labels.push({ id: "tk", x: 16, y: 82, text: "k", cls: "title", anchor: "start" });
          labels.push({ id: "tb", x: 16, y: 114, text: "n 的位元", cls: "title", anchor: "start" });
          labels.push({ id: "tp", x: 16, y: 160, text: "a^(2^k) mod m", cls: "title", anchor: "start" });
          for (let k = 0; k < nb; k++) {
            const bit = (n >> k) & 1;
            labels.push({ id: "k" + k, x: X(k), y: 82, text: String(k) });
            const st = k === o.k ? "active" : o.mult.has(k) ? "found" : k < o.k || o.done ? (bit ? "found" : "muted") : "default";
            nodes.push({ id: "b" + k, label: String(bit), shape: "box", x: X(k), y: 114, w: cw - 6, h: 28, state: st });
            const known = k <= o.known;
            const ps = !known ? "ghost" : k === o.fresh ? "new" : o.mult.has(k) ? "found" : k === o.k ? "active" : "default";
            nodes.push({ id: "p" + k, label: known ? String(pw[k]) : "", shape: "box", x: X(k), y: 160, w: cw - 6, h: 30, state: ps });
          }
        }
        labels.push({ id: "tr", x: 16, y: 214, text: "result", cls: "title", anchor: "start" });
        nodes.push({ id: "res", label: String(o.res), shape: "box", x: 150, y: 214, w: 72, h: 32, state: o.done ? "found" : o.resNew ? "new" : "default" });
        labels.push({ id: "rs", x: 200, y: 214, text: `= ${A}^${o.s} mod ${m}` + (o.sNote || ""), anchor: "start" });
        (o.euler || []).forEach((e, i) => labels.push({ id: "e" + i, x: 16, y: 258 + i * 30, text: e.text, cls: e.cls || "", anchor: "start" }));
        if (o.cmp) {
          nodes.push({ id: "eu", label: String(o.cmp.v), shape: "box", x: curW - 60, y: 258 + o.cmp.row * 30, w: 64, h: 28, state: o.cmp.state });
        }
        return { nodes, labels, caption, line };
      }

      const r = new Recorder();
      let res = 1 % m, s = 0;
      const mult = new Set();
      const st = (o) => Object.assign({ k: -1, known: 0, fresh: -1, res, s, mult: new Set(mult) }, o);
      r.push(frame(`要算 ${istr(a0)}<sup>${n}</sup> mod ${m}。直接連乘要做 ${Math.max(n - 1, 0)} 次乘法；平方乘法把 n 寫成二進位，只做「位元數」次平方加「1 的個數」次乘法。先把 result 設成 1${A !== a0 ? `，a 化成 ${istr(a0)} mod ${m} = ${A}（同餘的數可以互換，先化小比較好算）` : ""}。`, L.init, st({ known: nb ? 0 : -1 })));
      if (nb === 0) {
        r.push(frame(`n = 0：迴圈一次都不跑，a<sup>0</sup> = 1，所以答案是 1 mod ${m} = <b>${res}</b>。`, [L.loop, L.ret], st({ done: true, known: -1 })));
      }
      for (let k = 0; k < nb; k++) {
        const bit = (n >> k) & 1, old = res;
        let cap;
        if (bit) {
          res = res * pw[k] % m; s += 2 ** k; mult.add(k);
          cap = `第 ${k} 位是 <b>1</b>（代表 2<sup>${k}</sup> = ${2 ** k}）：result = ${old} × ${pw[k]} mod ${m} = <b>${res}</b>。`;
        } else {
          cap = `第 ${k} 位是 <b>0</b>：a<sup>2<sup>${k}</sup></sup> 不乘進去，result 維持 ${res}。`;
        }
        if (k + 1 < nb) cap += ` 接著底數平方：${pw[k]}² mod ${m} = <b>${pw[k + 1]}</b>，得到 a<sup>2<sup>${k + 1}</sup></sup>，給下一位用。`;
        else cap += ` 這是最高位，迴圈裡最後一次平方（${pw[k]}² mod ${m} = ${pw[k + 1]}）用不到，n 右移後變 0，迴圈結束。`;
        r.push(frame(cap, bit ? [L.mul, L.sq, L.shift] : [L.loop, L.sq, L.shift], st({ k, known: Math.min(k + 1, nb - 1), fresh: k + 1 < nb ? k + 1 : -1, resNew: !!bit })));
      }
      const ones = [...bits].filter((c) => c === "1").length;
      if (nb) {
        r.push(frame(`結束：${istr(a0)}<sup>${n}</sup> mod ${m} = <b>${res}</b>。綠色的位元對應的 a<sup>2<sup>k</sup></sup> 相乘就是答案（指數 ${[...Array(nb).keys()].filter((k) => (n >> k) & 1).map((k) => 2 ** k).join(" + ")} = ${n}）。共做了 ${nb} 次平方、${ones} 次乘入，連乘則要 ${n - 1} 次。`, L.ret, st({ done: true, known: nb - 1 })));
      }

      // Euler 對照
      const g = gcd(A, m), ph = phi(m);
      const fs = factor(m).map(([p, e]) => p + (e > 1 ? sup(e) : "")).join(" × ");
      const fin = st({ done: true, known: nb - 1 });
      if (g === 1) {
        const n2 = n % ph, v = powmod(A, n2, m);
        const isP = ph === m - 1;
        const e1 = [{ text: `Euler 對照：gcd(${A}, ${m}) = 1，可以用 a^φ(m) ≡ 1。` + (isP ? `${m} 是質數，φ(${m}) = ${ph}` : `${m} = ${fs}，φ(${m}) = ${ph}`) }];
        r.push(frame(`<b>用 Euler 定理對照</b>：gcd(${A}, ${m}) = 1，所以 a<sup>φ(${m})</sup> ≡ 1 (mod ${m})，指數每 ${ph} 一個循環。φ(${m}) 由質因數分解 ${m} = ${fs} 算出${factor(m).length === 1 && factor(m)[0][1] === 1 ? `（${m} 是質數，φ = ${m} − 1，這就是 Fermat 小定理）` : ""}。`, null, Object.assign({}, fin, { euler: e1 })));
        const e2 = e1.concat([{ text: `n mod φ(m) = ${n} mod ${ph} = ${n2}，所以 ${A}^${n} ≡ ${A}^${n2} (mod ${m})` }, { text: `${A}^${n2} mod ${m} = ${v}，和平方乘法的 ${res} ${v === res ? "一致" : "不一致"}`, cls: v === res ? "ok" : "warn" }]);
        r.push(frame((n < ph ? `n = ${n} 比 φ(${m}) = ${ph} 小，降指數不會改變什麼，` : `n = ${ph} × ${Math.floor(n / ph)} + ${n2}，前面 ${Math.floor(n / ph)} 組 a<sup>${ph}</sup> 都 ≡ 1，只剩 a<sup>${n2}</sup>：`) + `${A}<sup>${n2}</sup> mod ${m} = <b>${v}</b>，和平方乘法的結果一致。注意指數是對 <b>φ(m) = ${ph}</b> 取餘數，不是對 m = ${m}。`, null, Object.assign({}, fin, { euler: e2, cmp: { v, row: 2, state: "found" } })));
      } else {
        const n2 = n % ph, v = powmod(A, n2, m);
        const e1 = [{ text: `Euler 對照：gcd(${A}, ${m}) = ${g} ≠ 1，Euler 定理不能用`, cls: "warn" }];
        const bad = v !== res;
        e1.push({ text: `若硬套：φ(${m}) = ${ph}，${n} mod ${ph} = ${n2}，${A}^${n2} mod ${m} = ${v}` });
        e1.push({ text: bad ? `${v} ≠ 正確答案 ${res}：gcd ≠ 1 時指數不能對 φ(m) 取餘數` : `剛好也是 ${res}，但這只是巧合，不能當作理由`, cls: bad ? "warn" : "" });
        r.push(frame(`<b>Euler 定理要求 gcd(a, m) = 1</b>，這裡 gcd(${A}, ${m}) = ${g}，a 和 m 有公因數 ${g}，a 的任何正次方都不會 ≡ 1 (mod ${m})。${bad ? `硬把指數換成 ${n} mod ${ph} = ${n2} 會得到 ${v}，和正確的 ${res} 不同。` : `硬套剛好得到同樣的 ${v}，但換個 n 就可能出錯。`}這種情況直接用平方乘法，或把 m 拆成互質的因數分開算，再用中國剩餘定理合併。`, null, Object.assign({}, fin, { euler: e1, cmp: { v, row: 1, state: bad ? "removed" : "muted" } })));
      }
      return r.frames;
    }

    const inA = ui.input(player, { value: "9", width: 70, placeholder: "a" });
    inA.title = "底數 a（−99999～99999）";
    const inN = ui.input(player, { value: "7776", width: 70, placeholder: "n" });
    inN.title = "指數 n（0～99999）";
    const inM = ui.input(player, { value: "11", width: 56, placeholder: "m" });
    inM.title = "模數 m（2～999）";
    function run(a, n, m, autoplay = true) {
      if (a === undefined) {
        a = ui.int(inA, { min: -99999, max: 99999 });
        n = ui.int(inN, { min: 0, max: 99999 });
        m = ui.int(inM, { min: 2, max: 999 });
        if (a === null || n === null || m === null) {
          player.load([{ caption: `${iconHTML("alert")} 請輸入整數：底數 a 是 −99999～99999、指數 n 是 0～99999（最多 17 個位元，畫面放得下）、模數 m 是 2～999（m = 1 時任何數 mod 1 都是 0，沒什麼好算）。`, line: null,
            labels: [{ id: "head", x: 16, y: 22, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
          return;
        }
      } else { inA.value = a; inN.value = n; inM.value = m; }
      const fr = build(a, n, m);
      player.resize(curW, H);
      player.load(fr, { autoplay });
    }
    ui.button(player, "計算", () => run());
    const ex = (label, a, n, m, tip) => { const b = ui.button(player, label, () => run(a, n, m), "ghost"); b.title = tip; };
    ex("9^7776 mod 11", 9, 7776, 11, "函數個數取 mod 11：指數對 φ(11) = 10 取餘數");
    ex("2^100 mod 7", 2, 100, 7, "週期 3 的經典例子");
    ex("7^2026 mod 10", 7, 2026, 10, "末位數：φ(10) = 4");
    ex("6^100 mod 8", 6, 100, 8, "gcd(6, 8) = 2，Euler 不能用");
    ex("負底數", -3, 5, 7, "−3 先化成 4");
    const demo = build(9, 7776, 11);
    player.resize(curW, H);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫二：中國剩餘定理
  // =================================================================
  register("mod-crt", function (root) {
    const W = 680, H = 420;
    const ln = (s, after = 0) => CODE_CRT.findIndex((l, k) => k >= after && l.includes(s)) + 1;
    const mergeAt = ln("int crtMerge(");
    const L = {
      M: ln("for (int i = 0; i < n; i++) M *= m[i];"),
      Mi: ln("long long Mi = M / m[i];"),
      yi: ln("long long yi = modinv(Mi, m[i]);"),
      add: ln("x = (x + mod(a[i], m[i]) * Mi % M * yi) % M;"),
      ret: ln("return x;"),
      head: mergeAt,
      g: ln("long long g = extgcd(m1, m2, &p, &q);"),
      chk: ln("if (mod(a2 - a1, g) != 0) return 0;"),
      t: ln("long long t = mod("),
      na: ln("*a = mod(a1 + m1 * t, L);"),
      lcm: ln("long long L = m1 / g * m2;"),
      ok: ln("return 1;", mergeAt),
    };
    const player = new Player(root, {
      title: "Chinese Remainder Theorem 中國剩餘定理", width: W, height: H, code: CODE_CRT, wide: true,
      legend: [["active", "正在處理"], ["new", "剛算出來"], ["found", "完成／驗算符合"], ["compare", "gcd = 1 那一欄"], ["removed", "矛盾、無解"], ["muted", "r = 0，停止"]],
    });
    const RY = [70, 108, 146];
    const COL = { cg: 95, Mi: 262, Mr: 352, y: 440, t: 580 };

    // 擴展歐幾里得簡表：r 欄從 c、m 開始，s 是 c 的係數（每一欄 r ≡ s·c (mod m)）
    function euclid(c, m) {
      const r = [c, m], q = [null, null], s = [1, 0];
      while (r[r.length - 1] !== 0) {
        const j = r.length, qq = Math.floor(r[j - 2] / r[j - 1]);
        q.push(qq); r.push(r[j - 2] - qq * r[j - 1]); s.push(s[j - 2] - qq * s[j - 1]);
      }
      return { r, q, s, g: r.length - 2 };
    }

    function build(a0, m) {
      const k = m.length, a = a0.map((v, i) => mod(v, m[i]));
      const rec = new Recorder();
      const pairs = [];
      for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) pairs.push([i, j, gcd(m[i], m[j])]);
      const coprime = pairs.every((p) => p[2] === 1);
      const sys = a.map((v, i) => `x ≡ ${v} (mod ${m[i]})`);
      const reduced = a0.map((v, i) => (v !== a[i] ? `${istr(v)} mod ${m[i]} = ${a[i]}` : null)).filter(Boolean);

      function frame(caption, line, o) {
        const nodes = [], labels = [];
        labels.push({ id: "hcg", x: COL.cg, y: 34, text: "同餘式", cls: "title" });
        if (o.cols) {
          labels.push({ id: "hMi", x: COL.Mi, y: 34, text: "Mᵢ = M / mᵢ", cls: "title" });
          labels.push({ id: "hMr", x: COL.Mr, y: 34, text: "Mᵢ mod mᵢ", cls: "title" });
          labels.push({ id: "hy", x: COL.y, y: 34, text: "yᵢ = Mᵢ⁻¹", cls: "title" });
          labels.push({ id: "ht", x: COL.t, y: 34, text: "aᵢ·Mᵢ·yᵢ", cls: "title" });
        }
        for (let i = 0; i < k; i++) {
          const cs = (o.cst || [])[i] || "default";
          nodes.push({ id: "c" + i, label: sys[i], shape: "box", x: COL.cg, y: RY[i], w: 156, h: 30, state: cs });
          const row = (o.rows || [])[i];
          if (!row) continue;
          [["Mi", 70], ["Mr", 64], ["y", 56], ["t", 120]].forEach(([key, w]) => {
            if (row[key] == null) return;
            nodes.push({ id: key + i, label: String(row[key]), shape: "box", x: COL[key], y: RY[i], w, h: 30, state: (row.st || {})[key] || "default" });
          });
        }
        (o.lines || []).forEach((t, i) => labels.push({ id: "L" + i, x: 16, y: t.y, text: t.text, cls: t.cls || "", anchor: "start" }));
        if (o.tab) {
          const T = o.tab, n = T.r.length, cw = Math.min(54, (W - 120) / n);
          const X = (j) => 104 + j * cw + cw / 2;
          labels.push({ id: "tt", x: 16, y: 236, text: T.title, anchor: "start" });
          [["r", 268], ["q", 300], ["s", 332]].forEach(([name, y]) => labels.push({ id: "tn" + name, x: 40, y, text: name, cls: "title" }));
          for (let j = 0; j < n; j++) {
            const st = j === T.g ? "compare" : T.r[j] === 0 ? "muted" : "default";
            nodes.push({ id: "tr" + j, label: istr(T.r[j]), shape: "box", x: X(j), y: 268, w: cw - 6, h: 26, state: st });
            if (T.q[j] != null) labels.push({ id: "tq" + j, x: X(j), y: 300, text: String(T.q[j]) });
            nodes.push({ id: "ts" + j, label: istr(T.s[j]), shape: "box", x: X(j), y: 332, w: cw - 6, h: 26, state: j === T.g ? "found" : T.r[j] === 0 ? "muted" : "default" });
          }
        }
        return { nodes, labels, caption, line };
      }

      rec.push(frame(`要找同時滿足 ${k} 條同餘式的 x。${reduced.length ? `餘數先化到 0～m−1：${reduced.join("、")}。` : ""}${coprime ? "先檢查模數是否兩兩互質，互質就能用構造法一次組出答案。" : "先檢查模數是否兩兩互質。"}`, null, { cols: coprime }));

      const gtxt = pairs.map(([i, j, g]) => `gcd(${m[i]}, ${m[j]}) = ${g}`).join("、");
      if (coprime) {
        const M = m.reduce((x, y) => x * y, 1);
        const rows = [];
        const base = [{ y: 190, text: `${gtxt}：兩兩互質`, cls: "ok" }, { y: 212, text: `M = ${m.join(" × ")} = ${M}，答案在 mod ${M} 下唯一`, cls: "strong" }];
        rec.push(frame(`${gtxt}，模數<b>兩兩互質</b>，所以中國剩餘定理保證在 mod M = ${m.join(" × ")} = <b>${M}</b> 下恰有一個解。`, L.M, { cols: true, lines: base }));
        let x = 0;
        const terms = [];
        for (let i = 0; i < k; i++) {
          const Mi = M / m[i], c = Mi % m[i];
          rows[i] = { Mi, Mr: c, st: { Mi: "new", Mr: "new" } };
          const cst = Array(k).fill("default"); cst[i] = "active";
          const snap = () => rows.map((rw) => rw && Object.assign({}, rw, { st: Object.assign({}, rw.st) }));
          rec.push(frame(`第 ${i + 1} 條：M<sub>${i + 1}</sub> = ${M} / ${m[i]} = <b>${Mi}</b>，是其他模數的乘積，所以它 mod 其他模數都是 0。它 mod ${m[i]} 是 ${Mi} mod ${m[i]} = ${c}，接下來要找 y 使 ${c}y ≡ 1 (mod ${m[i]})。`, L.Mi, { cols: true, cst, rows: snap(), lines: base }));
          const T = euclid(c, m[i]), yi = mod(T.s[T.g], m[i]);
          T.title = `求 ${c}⁻¹ mod ${m[i]}：從 r = ${c}、${m[i]} 開始輾轉相除，s 跟著 r 用同一條式子更新`;
          rows[i].y = yi; rows[i].st = { Mi: "default", Mr: "default", y: "new" };
          rec.push(frame(`擴展歐幾里得：每一欄都滿足 r ≡ s × ${c} (mod ${m[i]})${T.q[2] === 0 ? "（第一步 q = 0 只是把兩數對調）" : ""}。做到 r = 0 為止，前一欄 r = <b>1</b>（gcd = 1），它的 s = ${istr(T.s[T.g])}，所以 ${c} × ${T.s[T.g] < 0 ? `(${istr(T.s[T.g])})` : T.s[T.g]} ≡ 1，y<sub>${i + 1}</sub> = ${istr(T.s[T.g])} mod ${m[i]} = <b>${yi}</b>。驗算：${Mi} × ${yi} = ${Mi * yi} = ${Math.floor(Mi * yi / m[i])} × ${m[i]} + 1。`, L.yi, { cols: true, cst, rows: snap(), lines: base, tab: T }));
          const term = a[i] * Mi * yi;
          terms.push(term); x = (x + term) % M;
          rows[i].t = term; rows[i].st = { Mi: "default", Mr: "default", y: "default", t: "new" };
          rec.push(frame(`這一項 a<sub>${i + 1}</sub>M<sub>${i + 1}</sub>y<sub>${i + 1}</sub> = ${a[i]} × ${Mi} × ${yi} = <b>${term}</b>：mod ${m[i]} 是 ${a[i]} × 1 = ${a[i]}（M<sub>${i + 1}</sub>y<sub>${i + 1}</sub> ≡ 1），mod 其他模數是 0（M<sub>${i + 1}</sub> 是它們的倍數）。所以每一項只負責自己那一條，互不干擾。`, L.add, { cols: true, cst, rows: snap(), lines: base }));
        }
        const sum = terms.reduce((p, q) => p + q, 0);
        const fin = rows.map((rw) => Object.assign({}, rw, { st: { t: "found" } }));
        const resLine = { y: 376, text: `x = ${terms.join(" + ")} = ${sum} ≡ ${x} (mod ${M})`, cls: "strong" };
        rec.push(frame(`三項相加再 mod M：x = ${terms.join(" + ")} = ${sum} ≡ <b>${x}</b> (mod ${M})。所有解是 x = ${x} + ${M}t，最小正整數解是 ${x === 0 ? M : x}。`.replace("三項", k === 2 ? "兩項" : "三項"), L.ret, { cols: true, rows: fin, lines: base.concat([resLine]) }));
        const ver = a.map((v, i) => `${x} mod ${m[i]} = ${x % m[i]}`).join("、");
        rec.push(frame(`驗算：${ver}，每一條都符合。`, null, { cols: true, rows: fin, cst: Array(k).fill("found"), lines: base.concat([resLine, { y: 404, text: `驗算：${ver}，全部符合`, cls: "ok" }]) }));
        return rec.frames;
      }

      // ---------- 模數不互質：兩兩合併 ----------
      const badPairs = pairs.filter((p) => p[2] > 1);
      const cst0 = Array(k).fill("default");
      badPairs.forEach(([i, j]) => { cst0[i] = "active"; cst0[j] = "active"; });
      const lines = [{ y: 196, text: `${gtxt}：不是兩兩互質`, cls: "warn" }];
      rec.push(frame(`${gtxt}。有模數<b>不互質</b>（${badPairs.map(([i, j, g]) => `${m[i]} 和 ${m[j]} 有公因數 ${g}`).join("、")}），M<sub>i</sub> 在 mod m<sub>i</sub> 下可能沒有反元素，構造公式不能直接用。改成<b>兩條兩條合併</b>：x ≡ a<sub>1</sub> (mod m<sub>1</sub>) 寫成 x = a<sub>1</sub> + m<sub>1</sub>t 代進下一條解 t；有解的條件是 gcd(m<sub>1</sub>, m<sub>2</sub>) 整除 a<sub>2</sub> − a<sub>1</sub>，合併後的模數是 lcm。`, L.head, { cst: cst0, lines }));
      let A = a[0], Mc = m[0];
      const tag = ["①", "②"];
      for (let j = 1; j < k; j++) {
        const g = gcd(Mc, m[j]), diff = a[j] - A;
        const cst = Array(k).fill("default");
        for (let i = 0; i < j; i++) cst[i] = "found";
        cst[j] = "active";
        const y0 = 230 + (j - 1) * 64;
        const cur = j === 1 ? `x ≡ ${A} (mod ${Mc})` : `目前的 x ≡ ${A} (mod ${Mc})`;
        if (mod(diff, g) !== 0) {
          for (let i = 0; i <= j; i++) cst[i] = "removed";
          lines.push({ y: y0, text: `合併${tag[j - 1]}：${cur} 與 x ≡ ${a[j]} (mod ${m[j]})，g = gcd(${Mc}, ${m[j]}) = ${g}`, cls: "" });
          lines.push({ y: y0 + 24, text: `${istr(diff)} 不是 ${g} 的倍數：mod ${g} 時一條說 x ≡ ${mod(A, g)}、另一條說 x ≡ ${mod(a[j], g)}，矛盾 → 無解`, cls: "warn" });
          rec.push(frame(`g = gcd(${Mc}, ${m[j]}) = ${g}。兩條同時 mod ${g} 來看：第一條推出 x ≡ ${A === mod(A, g) ? "" : A + " ≡ "}${mod(A, g)} (mod ${g})，第二條推出 x ≡ ${a[j] === mod(a[j], g) ? "" : a[j] + " ≡ "}${mod(a[j], g)} (mod ${g})，兩者不同，所以 <b>無解</b>。等價的判斷：a<sub>2</sub> − a<sub>1</sub> = ${istr(diff)} 不被 g = ${g} 整除。${m.some((v, i) => m.indexOf(v) !== i) ? "模數相同（例如兩個都是同一個質數）時就是這種情況：「m<sub>i</sub> 都是質數」不夠，還要兩兩<b>相異</b>。" : ""}`, L.chk, { cst, lines: lines.slice() }));
          return rec.frames;
        }
        const m2 = m[j] / g, Lc = Mc / g * m[j];
        const t = (m2 === 1) ? 0 : mod((diff / g) * mod(euclid(mod(Mc / g, m2), m2).s[euclid(mod(Mc / g, m2), m2).g], m2), m2);
        const nA = mod(A + Mc * t, Lc);
        lines.push({ y: y0, text: `合併${tag[j - 1]}：x = ${A} + ${Mc}t 代入 x ≡ ${a[j]} (mod ${m[j]})：${Mc}t ≡ ${istr(diff)} (mod ${m[j]})，g = ${g} 整除 ${istr(diff)}` });
        lines.push({ y: y0 + 24, text: `→ t ≡ ${t} (mod ${m2})，x = ${A} + ${Mc} × ${t} = ${A + Mc * t} → x ≡ ${nA} (mod ${Lc})`, cls: "strong" });
        rec.push(frame(`${cur} 寫成 x = ${A} + ${Mc}t，代入 x ≡ ${a[j]} (mod ${m[j]})：${Mc}t ≡ ${istr(diff)} (mod ${m[j]})。g = gcd(${Mc}, ${m[j]}) = ${g} 整除 ${istr(diff)}，<b>有解</b>${g > 1 ? `；兩邊連同模數除以 ${g}：${Mc / g}t ≡ ${istr(diff / g)} (mod ${m2})` : ""}，解得 t ≡ ${t} (mod ${m2})。代回 x = ${A} + ${Mc} × ${t} = ${A + Mc * t}，合併成 <b>x ≡ ${nA} (mod ${Lc})</b>，模數是 lcm(${Mc}, ${m[j]}) = ${Lc}${g > 1 ? `，比乘積 ${Mc * m[j]} 小` : ""}。`, [L.chk, L.t, L.na], { cst, lines: lines.slice() }));
        A = nA; Mc = Lc;
      }
      const ver = a.map((v, i) => `${A} mod ${m[i]} = ${A % m[i]}`).join("、");
      lines.push({ y: 376, text: `x ≡ ${A} (mod ${Mc})，最小正整數解 ${A === 0 ? Mc : A}`, cls: "strong" });
      lines.push({ y: 404, text: `驗算：${ver}，全部符合`, cls: "ok" });
      rec.push(frame(`全部合併完：<b>x ≡ ${A} (mod ${Mc})</b>。模數不互質時解若存在，在 mod lcm(m<sub>1</sub>, …) = ${Mc} 下唯一（不是 mod 乘積）。驗算：${ver}。`, L.ok, { cst: Array(k).fill("found"), lines: lines.slice() }));
      return rec.frames;
    }

    const inA = ui.input(player, { value: "2, 3, 2", width: 110, placeholder: "餘數 a" });
    inA.title = "餘數 a₁, a₂(, a₃)，−999～999，以逗號分隔";
    const inM = ui.input(player, { value: "3, 5, 7", width: 110, placeholder: "模數 m" });
    inM.title = "模數 m₁, m₂(, m₃)，2～99，以逗號分隔";
    function fail(el, msg) {
      el.classList.add("is-error");
      setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ caption: `${iconHTML("alert")} ${msg}`, line: null,
        labels: [{ id: "head", x: 16, y: 22, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
    }
    const split = (s) => s.trim().split(/[\s,，;；]+/).filter((x) => x !== "");
    function run(as, ms, autoplay = true) {
      if (as !== undefined) { inA.value = as; inM.value = ms; }
      const pa = split(inA.value), pm = split(inM.value);
      if (pm.length < 2 || pm.length > 3) return fail(inM, `模數要 2～3 個（目前 ${pm.length} 個），以逗號分隔，例如「3, 5, 7」。超過 3 條畫面放不下。`);
      if (pa.length !== pm.length) return fail(inA, `餘數有 ${pa.length} 個、模數有 ${pm.length} 個，個數要一樣（每條同餘式一個餘數、一個模數）。`);
      const badM = pm.find((s) => !/^\d+$/.test(s) || +s < 2 || +s > 99);
      if (badM !== undefined) return fail(inM, `模數「${esc(badM)}」不是 2～99 的整數。模數 1 沒有意義（任何數 mod 1 都一樣）。`);
      const badA = pa.find((s) => !/^-?\d+$/.test(s) || +s < -999 || +s > 999);
      if (badA !== undefined) return fail(inA, `餘數「${esc(badA)}」不是 −999～999 的整數。`);
      player.load(build(pa.map(Number), pm.map(Number)), { autoplay });
    }
    ui.button(player, "求解", () => run());
    const ex = (label, as, ms, tip) => { const b = ui.button(player, label, () => run(as, ms), "ghost"); b.title = tip; };
    ex("3、5、7", "2, 3, 2", "3, 5, 7", "三三數之剩二、五五數之剩三、七七數之剩二");
    ex("兩條", "3, 4", "5, 7", "x ≡ 3 (mod 5)、x ≡ 4 (mod 7)");
    ex("5、6、7", "1, 2, 3", "5, 6, 7", "三條、M = 210");
    ex("不互質有解", "1, 3", "4, 6", "gcd(4, 6) = 2 整除 3 − 1");
    ex("不互質無解", "1, 2", "4, 6", "gcd(4, 6) = 2 不整除 2 − 1");
    ex("相同質數", "0, 1", "2, 2", "模數都是質數但不相異");
    const demo = build([2, 3, 2], [3, 5, 7]);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 靜態圖
  // =================================================================
  figure("mod-div-negative", () => {
    const X = (v) => 40 + (v + 21) * 26;
    const nodes = [
      { id: "L", label: "", x: X(-21.5), y: 120, r: 3, state: "muted" },
      { id: "R", label: "", x: X(1.5), y: 120, r: 3, state: "muted" },
    ];
    [-20, -15, -10, -5, 0].forEach((v) => nodes.push({ id: "m" + v, label: istr(v), shape: "box", x: X(v), y: 120, w: 44, h: 28,
      state: v === -20 ? "found" : v === -15 ? "compare" : "default", sub: v === -20 ? "5 × (−4)" : v === -15 ? "5 × (−3)" : "" }));
    nodes.push({ id: "x", label: "−17", x: X(-17), y: 120, r: 19, state: "active" });
    return {
      width: 640, height: 200, nodes,
      edges: [{ from: "L", to: "R", state: "muted" }],
      labels: [
        { id: "t1", x: 16, y: 26, text: "數學（除法演算法）：−17 = 5 × (−4) + 3，餘數 r = 3", cls: "ok", anchor: "start" },
        { id: "t2", x: 16, y: 52, text: "C、Java：−17 / 5 = −3、−17 % 5 = −2（商向 0 截斷）", cls: "warn", anchor: "start" },
        { id: "a1", x: (X(-20) + X(-17)) / 2, y: 88, text: "+3", cls: "ok" },
        { id: "a2", x: (X(-15) + X(-17)) / 2 + 4, y: 88, text: "−2", cls: "warn" },
        { id: "t3", x: 320, y: 180, text: "數學的 q 取「不超過 −17 的最大倍數」−20，所以 r 一定在 0～4" },
      ],
    };
  });

  figure("mod-residue-classes", () => {
    const nodes = [], labels = [];
    for (let r = 0; r < 5; r++) {
      const x = 80 + r * 120;
      nodes.push({ id: "h" + r, label: `[${r}]`, shape: "box", x, y: 50, w: 70, h: 32, state: "compare" });
      for (let t = -2; t <= 3; t++) {
        const v = r + 5 * t;
        const hot = r === 2 && (v === -3 || v === 17);
        nodes.push({ id: `v${r}_${t}`, label: istr(v), shape: "box", x, y: 110 + (t + 2) * 26, w: 52, h: 22, state: hot ? "active" : "default" });
      }
      labels.push({ id: "d" + r, x, y: 86, text: "⋮" });
    }
    labels.push({ id: "b1", x: 320, y: 270, text: "同一欄的數除以 5 餘數相同、兩兩相差 5 的倍數：17 ≡ 2 ≡ −3 (mod 5)" });
    return { width: 640, height: 290, nodes, labels };
  });

  figure("mod-power-cycle", () => {
    const nodes = [], labels = [];
    const X = (k) => 214 + k * 42;
    labels.push({ id: "hk", x: 16, y: 34, text: "k", cls: "title", anchor: "start" });
    labels.push({ id: "r1", x: 16, y: 82, text: "2^k mod 7（週期 3）", anchor: "start" });
    labels.push({ id: "r2", x: 16, y: 134, text: "7^k mod 10（週期 4）", anchor: "start" });
    for (let k = 0; k < 10; k++) {
      labels.push({ id: "k" + k, x: X(k), y: 34, text: String(k) });
      const v1 = powmod(2, k, 7), v2 = powmod(7, k, 10);
      nodes.push({ id: "a" + k, label: String(v1), shape: "box", x: X(k), y: 82, w: 36, h: 30, state: v1 === 1 ? "found" : "default" });
      nodes.push({ id: "b" + k, label: String(v2), shape: "box", x: X(k), y: 134, w: 36, h: 30, state: v2 === 1 ? "found" : "default" });
    }
    labels.push({ id: "f1", x: 16, y: 180, text: "綠色的 1 出現後就開始重複：2^100 = 2^(3·33 + 1) ≡ 2 (mod 7)", anchor: "start" });
    labels.push({ id: "f2", x: 16, y: 204, text: "7^2026 = 7^(4·506 + 2) ≡ 7² = 49 ≡ 9 (mod 10)，末位數是 9", anchor: "start" });
    return { width: 640, height: 220, nodes, labels };
  });

  figure("mod-inverse-rows", () => {
    const nodes = [], labels = [];
    const X = (x) => 210 + x * 56;
    labels.push({ id: "hx", x: 16, y: 30, text: "x", cls: "title", anchor: "start" });
    labels.push({ id: "r1", x: 16, y: 74, text: "4x mod 6", anchor: "start" });
    labels.push({ id: "r2", x: 16, y: 122, text: "3x mod 7", anchor: "start" });
    for (let x = 0; x < 7; x++) {
      labels.push({ id: "x" + x, x: X(x), y: 30, text: String(x) });
      if (x < 6) nodes.push({ id: "a" + x, label: String(4 * x % 6), shape: "box", x: X(x), y: 74, w: 42, h: 30, state: "muted" });
      const v = 3 * x % 7;
      nodes.push({ id: "b" + x, label: String(v), shape: "box", x: X(x), y: 122, w: 42, h: 30, state: v === 1 ? "found" : "default" });
    }
    labels.push({ id: "n1", x: 16, y: 166, text: "gcd(4, 6) = 2：4x mod 6 只會是 0、2、4（2 的倍數），永遠到不了 1，4 沒有反元素", anchor: "start" });
    labels.push({ id: "n2", x: 16, y: 190, text: "gcd(3, 7) = 1：3x 把 0～6 全部走過一次，x = 5 時是 1，所以 3⁻¹ ≡ 5 (mod 7)", anchor: "start" });
    return { width: 640, height: 206, nodes, labels };
  });

  figure("mod-crt-grid", () => {
    const nodes = [], labels = [];
    const X = (c) => 220 + c * 78, Y = (r) => 74 + r * 46;
    for (let c = 0; c < 5; c++) labels.push({ id: "c" + c, x: X(c), y: 36, text: `mod 5 = ${c}` });
    for (let r = 0; r < 3; r++) labels.push({ id: "r" + r, x: 170, y: Y(r), text: `mod 3 = ${r}`, anchor: "end" });
    for (let x = 0; x < 15; x++) {
      nodes.push({ id: "v" + x, label: String(x), shape: "box", x: X(x % 5), y: Y(x % 3), w: 60, h: 34, state: x === 8 ? "found" : "default" });
    }
    labels.push({ id: "b1", x: 16, y: 206, text: "0～14 的 15 個數剛好填滿 3 × 5 = 15 格、每格恰好一個：", anchor: "start" });
    labels.push({ id: "b2", x: 16, y: 230, text: "給定 (x mod 3, x mod 5) 就唯一決定 x mod 15，例如 (2, 3) → 8", anchor: "start" });
    return { width: 640, height: 246, nodes, labels };
  });
})();
