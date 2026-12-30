/* =====================================================================
   Modular Exponentiation and RSA（模指數與 RSA）主題的視覺化
   - modexp-squaring  : 輸入 a、b、n，repeated squaring 逐位元平方／乘 a，可切換由左到右／由右到左，
                        最後和直接連乘比對結果與乘法次數
   - modexp-ext-euclid: 輸入 a、n，遞迴 extended Euclid 往下呼叫、往上回傳 (d, x, y)，得到 gcd 與反元素
   - modexp-rsa       : 輸入 p、q、e、M，產生金鑰、加密、解密、簽章，並統計每一步的成本
   - 靜態圖：modexp-input-size、modexp-l2r-r2l、modexp-rsa-pipeline、modexp-miller-rabin
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/modular-exponentiation.c 原封不動取出（.work/gen_code.py）
  /*CODE-BEGIN*/
  const CODE = {
    modExpL2R: [
      "long long modExpL2R(long long a, long long b, long long n) {",
      "  if (b == 0) return 1 % n;",
      "  int k = 62;",
      "  while (((b >> k) & 1) == 0) k--;       /* k = 最高位元的位置，b 有 k + 1 個位元 */",
      "  long long d = a % n;                   /* 讀完最高位元：c = 1 */",
      "  for (int i = k - 1; i >= 0; i--) {",
      "    d = d * d % n;                       /* 平方：c 變成 2c */",
      "    if ((b >> i) & 1)",
      "      d = d * (a % n) % n;               /* 位元是 1：c 變成 2c + 1 */",
      "  }",
      "  return d;",
      "}"
    ],
    modExpR2L: [
      "long long modExpR2L(long long a, long long b, long long n) {",
      "  long long r = 1 % n, base = a % n, e = b;",
      "  while (e > 0) {",
      "    if (e & 1) r = r * base % n;         /* 最低位元是 1：把 base 乘進答案 */",
      "    base = base * base % n;              /* base 從 a^(2^i) 變成 a^(2^(i+1)) */",
      "    e >>= 1;                             /* 丟掉最低位元 */",
      "  }",
      "  return r;",
      "}"
    ],
    extEuclid: [
      "long long extEuclid(long long a, long long b, long long *x, long long *y) {",
      "  if (b == 0) {                          /* gcd(a, 0) = a = a·1 + 0·0 */",
      "    *x = 1; *y = 0;",
      "    return a;",
      "  }",
      "  long long x1, y1;",
      "  long long d = extEuclid(b, a % b, &x1, &y1);  /* d = b x1 + (a mod b) y1 */",
      "  *x = y1;                               /* a mod b = a − ⌊a/b⌋ b，代入整理 */",
      "  *y = x1 - (a / b) * y1;",
      "  return d;",
      "}"
    ],
    modInverse: [
      "long long modInverse(long long a, long long n) {",
      "  long long x, y;",
      "  long long d = extEuclid(a % n, n, &x, &y);",
      "  if (d != 1) return -1;",
      "  return (x % n + n) % n;                /* x 可能是負的，調整到 0..n-1 */",
      "}"
    ],
    rsaKeygen: [
      "int rsaKeygen(long long p, long long q, long long e, PublicKey *pub, PrivateKey *priv) {",
      "  long long n = p * q, phi = (p - 1) * (q - 1);",
      "  if (euclid(e, phi) != 1) return 0;     /* e 不合格：沒有反元素 */",
      "  long long d = modInverse(e, phi);      /* e d ≡ 1 (mod φ(n)) */",
      "  pub->n = n;  pub->e = e;",
      "  priv->n = n; priv->d = d;",
      "  return 1;",
      "}"
    ],
    rsaEncrypt: [
      "long long rsaEncrypt(long long m, PublicKey pub)   { return modExpL2R(m, pub.e, pub.n); }"
    ],
    rsaDecrypt: [
      "long long rsaDecrypt(long long c, PrivateKey priv) { return modExpL2R(c, priv.d, priv.n); }"
    ]
  };
  /*CODE-END*/

  const MINUS = "−";
  const istr = (v) => (v < 0 ? MINUS + String(-v) : String(v));
  const par = (v) => (v < 0 ? "(" + istr(v) + ")" : String(v));
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  const lnIn = (code, s) => code.findIndex((l) => l.includes(s)) + 1;
  const bitLen = (b) => (b === 0 ? 0 : b.toString(2).length);
  const ones = (b) => b.toString(2).split("").filter((c) => c === "1").length;
  const naive = (a, b, n) => { let d = 1 % n; for (let i = 0; i < b; i++) d = (d * (a % n)) % n; return d; };
  const modexp = (a, b, n) => { let r = 1 % n, x = a % n; while (b > 0) { if (b & 1) r = (r * x) % n; x = (x * x) % n; b = Math.floor(b / 2); } return r; };
  const errFrame = (msg) => [{ caption: `${iconHTML("alert")} ${msg}`, line: null,
    labels: [{ id: "head", x: 16, y: 22, anchor: "start", cls: "warn", text: "輸入不正確" }] }];

  // =================================================================
  // 動畫一：repeated squaring
  // =================================================================
  register("modexp-squaring", function (root) {
    const W = 700, MAXB = 16383, MAXN = 999999;
    const CODES = { l2r: CODE.modExpL2R, r2l: CODE.modExpR2L };
    const player = new Player(root, {
      title: "Repeated Squaring 反覆平方法", width: W, height: 520, code: CODES.l2r, wide: true,
      legend: [["compare", "目前的位元"], ["visited", "已處理的位元"], ["active", "平方"], ["new", "乘 a／乘進答案"], ["found", "結果"], ["muted", "沒用到"]],
    });
    let mode = "l2r", curH = 520;
    const COLS = {
      l2r: [["i", 44, "位元 i"], ["bit", 104, "bᵢ"], ["c", 180, "c（指數）"], ["sq", 300, "平方 d·d"], ["mul", 440, "乘 a：d·a"], ["d", 590, "d = aᶜ mod n"]],
      r2l: [["i", 44, "位元 i"], ["bit", 104, "bᵢ"], ["e", 190, "剩下的 e"], ["base", 330, "base = a^(2ⁱ)"], ["mul", 470, "r·base"], ["r", 600, "r"]],
    };
    const BW = 34, RH = 27, Y0 = 156;

    function build(a, b, n) {
      const code = CODES[mode];
      const ln = (s) => lnIn(code, s);
      const bits = b.toString(2).split("").map(Number);      // MSB → LSB
      const beta = bits.length, k = beta - 1;
      const am = a % n;
      const rec = new Recorder();
      const rows = [];                                       // 每列：{ key: [text, state] }
      const cols = COLS[mode];
      const bx = (j) => W / 2 - (beta * BW) / 2 + j * BW + BW / 2;   // j：MSB 起算
      const bottom = Y0 + (beta + (mode === "r2l" ? 1 : 0)) * RH + 6;
      curH = bottom + 3 * 24 + 6;
      let squares = 0, muls = 0;

      function frame(caption, line, o) {
        const nodes = [], labels = [], pointers = [];
        labels.push({ id: "head", x: 16, y: 22, text: `計算 ${a}^${b} mod ${n}（${mode === "l2r" ? "由左到右" : "由右到左"}）`, cls: "strong", anchor: "start" });
        labels.push({ id: "inv", x: 16, y: 48, text: o.inv || "", anchor: "start" });
        labels.push({ id: "bl", x: bx(0) - BW / 2 - 10, y: 84, text: `b = ${b} =`, anchor: "end" });
        bits.forEach((v, j) => {
          const st = (o.bitSt || {})[j] || "default";
          nodes.push({ id: "b" + j, label: String(v), shape: "box", x: bx(j), y: 84, w: BW - 4, h: 26, state: st });
          labels.push({ id: "bi" + j, x: bx(j), y: 110, text: String(k - j) });
        });
        labels.push({ id: "br", x: bx(beta - 1) + BW / 2 + 6, y: 84, text: "₂", anchor: "start" });
        labels.push({ id: "bb", x: 16, y: 110, text: `β = ${beta} 位元`, anchor: "start" });
        if (o.cur !== undefined) pointers.push({ id: "p", label: "", target: "b" + o.cur, dir: "up", state: "compare" });
        cols.forEach(([key, x, t]) => labels.push({ id: "h" + key, x, y: 134, text: t, cls: "title" }));
        rows.forEach((r, i) => {
          const y = Y0 + i * RH;
          cols.forEach(([key, x]) => {
            const cell = r[key];
            if (!cell) return;
            if (key === "i" || key === "bit" || key === "e" || key === "c") labels.push({ id: `r${i}${key}`, x, y, text: cell[0], cls: cell[1] === "label-strong" ? "strong" : "" });
            else nodes.push({ id: `r${i}${key}`, label: cell[0], shape: "box", x, y, w: 104, h: 23, state: cell[1] || "default" });
          });
        });
        (o.lines || []).forEach((t, j) => labels.push({ id: "L" + j, x: 16, y: bottom + 16 + j * 24, text: t.text, cls: t.cls || "", anchor: "start" }));
        return { nodes, labels, pointers, caption, line };
      }
      const settle = () => rows.forEach((r) => Object.keys(r).forEach((key) => { if (r[key][1] && r[key][1] !== "muted" && r[key][1] !== "label-strong") r[key][1] = "default"; }));
      const bitSt = (doneTo, cur) => { const s = {}; bits.forEach((_, j) => { s[j] = j === cur ? "compare" : doneTo >= beta || (cur >= 0 && (mode === "l2r" ? j < cur : j > cur)) ? "visited" : "default"; }); return s; };
      const countLine = () => ({ text: `目前：平方 ${squares} 次、乘法 ${muls} 次，共 ${squares + muls} 次`, cls: "" });

      if (mode === "l2r") {
        const intro = `把 b 寫成二進位，由最高位元往下讀。<b>不變量</b>：d = a<sup>c</sup> mod n，c 是「目前讀過的位元」組成的數。每讀一個位元，c 先變 2c（d 平方），位元是 1 再變 2c + 1（d 乘 a）。讀完全部 β = ${beta} 個位元時 c = b。`;
        rec.push(frame(intro, ln("while (((b >> k) & 1) == 0) k--;"), { bitSt: bitSt(-1, -1), inv: "不變量：d ≡ a^c (mod n)，c = b 的前幾個位元", lines: [countLine()] }));
        let c = 1, d = am;
        rows.push({ i: [String(k)], bit: ["1"], c: ["1"], sq: ["—", "muted"], mul: ["—", "muted"], d: [String(d), "new"] });
        rec.push(frame(`最高位元一定是 1，直接令 d = a mod n = ${a} mod ${n} = <b>${d}</b>，這時 c = 1。不用從 d = 1 開始再平方，省下沒意義的 1·1。`,
          ln("long long d = a % n;"), { bitSt: bitSt(-1, 0), cur: 0, inv: `d = ${a}^1 mod ${n} = ${d}`, lines: [countLine()] }));
        for (let j = 1; j < beta; j++) {
          settle();
          const i = k - j, v = bits[j];
          const old = d, sq = (d * d) % n;
          c = 2 * c; d = sq; squares++;
          const row = { i: [String(i)], bit: [String(v)], c: [String(c)], sq: [String(sq), "active"], mul: v ? ["", "default"] : ["—", "muted"], d: [String(d), v ? "default" : "new"] };
          if (v) delete row.mul;
          rows.push(row);
          rec.push(frame(`讀位元 b<sub>${i}</sub> = ${v}。先平方：d = ${old} × ${old} mod ${n} = ${old * old} mod ${n} = <b>${sq}</b>，指數 c 從 ${c / 2} 變成 ${c}。${v ? "這個位元是 1，下一步還要乘 a。" : `位元是 0，不用乘 a，d = ${a}<sup>${c}</sup> mod ${n} = ${d}。`}`,
            v ? ln("d = d * d % n;") : [ln("d = d * d % n;"), ln("if ((b >> i) & 1)")], { bitSt: bitSt(-1, j), cur: j, inv: `d = ${a}^${c} mod ${n} = ${d}`, lines: [countLine()] }));
          if (v) {
            settle();
            const m = (d * am) % n;
            const prod = d * am;
            c = c + 1; d = m; muls++;
            row.mul = [String(m), "new"]; row.c = [String(c)]; row.d = [String(d), "new"];
            rec.push(frame(`位元是 1，再乘 a：d = ${sq} × ${am} mod ${n} = ${prod} mod ${n} = <b>${m}</b>，指數 c 變成 ${c}。（二進位的 c 正好是 b 的前 ${j + 1} 個位元 ${bits.slice(0, j + 1).join("")}<sub>2</sub> = ${c}）`,
              ln("d = d * (a % n) % n;"), { bitSt: bitSt(-1, j), cur: j, inv: `d = ${a}^${c} mod ${n} = ${d}`, lines: [countLine()] }));
          }
        }
        settle();
        rows[rows.length - 1].d = [String(d), "found"];
        const nv = naive(a, b, n);
        rec.push(frame(`讀完全部位元，c = ${c} = b，答案 <b>${a}<sup>${b}</sup> mod ${n} = ${d}</b>。平方次數 = β − 1 = ${squares}，乘 a 的次數 = （1 的個數）− 1 = ${muls}，共 ${squares + muls} 次；直接連乘要 b − 1 = ${Math.max(b - 1, 0)} 次。β 每多 1，repeated squaring 最多多 2 次乘法，連乘的次數卻翻倍。`,
          ln("return d;"), { bitSt: bitSt(beta, -1), inv: `d = ${a}^${b} mod ${n} = ${d}`,
            lines: [{ text: `repeated squaring：平方 ${squares} 次 + 乘 a ${muls} 次 = ${squares + muls} 次乘法（≤ 2(β − 1) = ${2 * (beta - 1)}）`, cls: "ok" },
              { text: `直接連乘：b − 1 = ${Math.max(b - 1, 0)} 次乘法，結果 ${nv}${nv === d ? "，兩者相同" : "（不一致）"}`, cls: nv === d ? "" : "warn" }] }));
        return rec.frames;
      }

      // ---------- 由右到左 ----------
      let r = 1 % n, base = am, e = b;
      rec.push(frame(`由最低位元往上讀。<b>不變量</b>：r · base<sup>e</sup> ≡ a<sup>b</sup> (mod n)。一開始 r = 1、base = a、e = b，當然成立；e 變成 0 時 r 就是答案。每一圈：e 的最低位元是 1 就把 base 乘進 r，然後 base 平方、e 右移一位。`,
        ln("long long r = 1 % n, base = a % n, e = b;"), { bitSt: bitSt(-1, -1), inv: `不變量：r · base^e ≡ ${a}^${b} (mod ${n})`, lines: [countLine()] }));
      rows.push({ i: ["0"], bit: [String(bits[k])], e: [String(e)], base: [String(base), "active"] });
      for (let i = 0; i < beta; i++) {
        settle();
        const j = k - i, v = bits[j], row = rows[i];
        if (v) {
          const old = r; r = (r * base) % n; muls++;
          row.mul = [String(r), "new"]; row.r = [String(r), "new"];
          rec.push(frame(`第 ${i} 個位元 b<sub>${i}</sub> = 1（e = ${e} 是奇數）：r = ${old} × ${base} mod ${n} = <b>${r}</b>，把 a<sup>${2 ** i}</sup> 乘進答案。${old === 1 ? "（r 還是 1，這次其實可以省掉）" : ""}`,
            ln("if (e & 1) r = r * base % n;"), { bitSt: bitSt(-1, j), cur: j, inv: `r · base^e = ${r} · ${base}^${e}（mod ${n}）`, lines: [countLine()] }));
          settle();
        } else {
          row.mul = ["—", "muted"]; row.r = [String(r)];
        }
        const ob = base; base = (base * base) % n; squares++; e = Math.floor(e / 2);
        const last = e === 0;
        rows.push(last ? { e: [String(e)], base: [String(base), "muted"] } : { i: [String(i + 1)], bit: [String(bits[j - 1])], e: [String(e)], base: [String(base), "active"] });
        rec.push(frame(`${v ? "" : `第 ${i} 個位元 b<sub>${i}</sub> = 0（e = ${e * 2} 是偶數），不乘。`}base 平方：${ob} × ${ob} mod ${n} = <b>${base}</b>，現在 base = a<sup>${2 ** (i + 1)}</sup> mod ${n}；e 右移變成 ${e}。${last ? "e = 0，迴圈結束；這最後一次平方沒有被用到。" : ""}`,
          v ? [ln("base = base * base % n;"), ln("e >>= 1;")] : [ln("if (e & 1) r = r * base % n;"), ln("base = base * base % n;"), ln("e >>= 1;")], { bitSt: bitSt(-1, j), cur: j, inv: `r · base^e = ${r} · ${base}^${e}（mod ${n}）`, lines: [countLine()] }));
      }
      settle();
      for (let t = rows.length - 1; t >= 0; t--) if (rows[t].r) { rows[t].r = [String(r), "found"]; break; }
      const nv = naive(a, b, n);
      rec.push(frame(`e = 0，不變量變成 r · base<sup>0</sup> = r ≡ a<sup>b</sup>，答案 <b>${a}<sup>${b}</sup> mod ${n} = ${r}</b>。這個寫法做了 β = ${squares} 次平方（最後一次沒用）和「1 的個數」= ${muls} 次乘法（第一次乘的是 r = 1），共 ${squares + muls} 次；直接連乘要 ${Math.max(b - 1, 0)} 次。`,
        ln("return r;"), { bitSt: bitSt(beta, -1), inv: `r = ${a}^${b} mod ${n} = ${r}`,
          lines: [{ text: `repeated squaring：平方 ${squares} 次 + 乘入 ${muls} 次 = ${squares + muls} 次乘法（≤ 2β = ${2 * beta}）`, cls: "ok" },
            { text: `直接連乘：b − 1 = ${Math.max(b - 1, 0)} 次乘法，結果 ${nv}${nv === r ? "，兩者相同" : "（不一致）"}`, cls: nv === r ? "" : "warn" }] }));
      return rec.frames;
    }

    const inA = ui.input(player, { value: "5", width: 72, placeholder: "a" });
    inA.title = "底數 a：0～999999";
    const inB = ui.input(player, { value: "117", width: 72, placeholder: "b" });
    inB.title = "指數 b：1～16383（最多 14 個位元）";
    const inN = ui.input(player, { value: "23", width: 80, placeholder: "n" });
    inN.title = "模數 n：2～999999";
    function run(v, autoplay = true) {
      if (v) { inA.value = v[0]; inB.value = v[1]; inN.value = v[2]; }
      const a = ui.int(inA, { min: 0, max: MAXN }), b = ui.int(inB, { min: 1, max: MAXB }), n = ui.int(inN, { min: 2, max: MAXN });
      if (a === null || b === null || n === null) {
        player.resize(W, 200);
        player.load(errFrame(`a 要是 0～${MAXN}、b 要是 1～${MAXB}（最多 14 個位元，表格才放得下）、n 要是 2～${MAXN} 的整數。`), { autoplay: false });
        return;
      }
      const fr = build(a, b, n);
      player.resize(W, curH);
      player.load(fr, { autoplay });
    }
    ui.button(player, "計算", () => run());
    const sw = ui.button(player, "做法：由左到右", () => {
      mode = mode === "l2r" ? "r2l" : "l2r";
      sw.textContent = mode === "l2r" ? "做法：由左到右" : "做法：由右到左";
      player.setCode(CODES[mode]);
      run(undefined, false);
    }, "ghost");
    sw.title = "切換由左到右（從最高位元讀）或由右到左（從最低位元讀）";
    const ex = (label, v, tip) => { const bt = ui.button(player, label, () => run(v), "ghost"); bt.title = tip; };
    ex("2^560 mod 561", [2, 560, 561], "561 是合數，結果卻是 1（Carmichael 數）");
    ex("143^235 mod 391", [143, 235, 391], "RSA 小例子的解密");
    ex("全是 1：b = 8191", [3, 8191, 1000], "13 個位元全是 1：乘法次數最多");
    ex("b = 2^13", [3, 8192, 1000], "只有最高位元是 1：只要平方");
    const demo = build(5, 117, 23);
    player.resize(W, curH);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫二：遞迴 extended Euclid 求模反元素
  // =================================================================
  register("modexp-ext-euclid", function (root) {
    const W = 700, MAXV = 2000;
    const CODE_E = [].concat(CODE.extEuclid, [""], CODE.modInverse);
    const ln = (s) => lnIn(CODE_E, s);
    const L = {
      base: [ln("if (b == 0) {"), ln("*x = 1; *y = 0;")],
      call: ln("long long d = extEuclid(b, a % b, &x1, &y1);"),
      back: [ln("*x = y1;"), ln("*y = x1 - (a / b) * y1;")],
      inv0: ln("long long d = extEuclid(a % n, n, &x, &y);"),
      chk: ln("if (d != 1) return -1;"),
      ret: ln("return (x % n + n) % n;"),
    };
    const player = new Player(root, {
      title: "Extended Euclid 擴展歐幾里得（遞迴）", width: W, height: 460, code: CODE_E, wide: true,
      legend: [["compare", "目前這一層"], ["active", "往下呼叫"], ["new", "剛回傳的 (d, x, y)"], ["found", "反元素"], ["removed", "gcd ≠ 1，沒有反元素"]],
    });
    const C = { k: 40, a: 112, b: 196, q: 280, d: 384, x: 468, y: 552, chk: 640 };
    const RH = 28, Y0 = 104;
    let curH = 460;

    function build(a0, n) {
      const calls = [];
      let a = a0 % n, b = n;
      for (;;) { calls.push({ a, b, q: b ? Math.floor(a / b) : null }); if (!b) break; [a, b] = [b, a % b]; }
      const m = calls.length;
      const ret = new Array(m);
      ret[m - 1] = { d: calls[m - 1].a, x: 1, y: 0 };
      for (let i = m - 2; i >= 0; i--) { const r = ret[i + 1]; ret[i] = { d: r.d, x: r.y, y: r.x - calls[i].q * r.y }; }
      const bottom = Y0 + m * RH + 6;
      curH = bottom + 3 * 24 + 8;
      const rec = new Recorder();

      function frame(caption, line, o) {
        const nodes = [], labels = [];
        labels.push({ id: "head", x: 16, y: 22, text: `求 ${a0} 在 mod ${n} 下的反元素：呼叫 extEuclid(${a0 % n}, ${n})`, cls: "strong", anchor: "start" });
        labels.push({ id: "sub", x: 16, y: 48, text: "往下：(a, b) → (b, a mod b)；往上：x = y′、y = x′ − ⌊a/b⌋·y′", anchor: "start" });
        [["k", "層"], ["a", "a"], ["b", "b"], ["q", "⌊a/b⌋"], ["d", "d"], ["x", "x"], ["y", "y"], ["chk", "a·x + b·y"]].forEach(([key, t]) =>
          labels.push({ id: "h" + key, x: C[key], y: 80, text: t, cls: "title" }));
        for (let i = 0; i < o.down; i++) {
          const y = Y0 + i * RH, c = calls[i];
          const st = i === o.cur ? "compare" : (o.st || {})[i] || "default";
          labels.push({ id: "k" + i, x: C.k, y, text: String(i) });
          nodes.push({ id: "a" + i, label: String(c.a), shape: "box", x: C.a, y, w: 70, h: 24, state: st });
          nodes.push({ id: "b" + i, label: String(c.b), shape: "box", x: C.b, y, w: 70, h: 24, state: st });
          labels.push({ id: "q" + i, x: C.q, y, text: c.q === null ? "—" : String(c.q) });
          if (i >= o.up) {
            const r = ret[i], rs = i === o.up ? "new" : (o.rst || {})[i] || "default";
            nodes.push({ id: "d" + i, label: String(r.d), shape: "box", x: C.d, y, w: 64, h: 24, state: rs });
            nodes.push({ id: "x" + i, label: istr(r.x), shape: "box", x: C.x, y, w: 64, h: 24, state: (o.xst || {})[i] || rs });
            nodes.push({ id: "y" + i, label: istr(r.y), shape: "box", x: C.y, y, w: 64, h: 24, state: rs });
            labels.push({ id: "c" + i, x: C.chk, y, text: String(c.a * r.x + c.b * r.y), cls: "ok" });
          }
        }
        (o.lines || []).forEach((t, j) => labels.push({ id: "L" + j, x: 16, y: bottom + 16 + j * 24, text: t.text, cls: t.cls || "", anchor: "start" }));
        return { nodes, labels, caption, line };
      }

      rec.push(frame(`模反元素 a<sup>−1</sup> 就是 a·x + n·y = 1 裡的 x。Extended Euclid 和 Euclid 一樣往下呼叫 (b, a mod b)，<b>回來的路上</b>順便把係數算出來：每一層回傳 (d, x, y)，滿足 d = a·x + b·y。`,
        L.inv0, { down: 1, up: m, cur: 0 }));
      for (let i = 1; i < m; i++) {
        const p = calls[i - 1], c = calls[i];
        rec.push(frame(`第 ${i - 1} 層 b = ${p.b} ≠ 0，往下呼叫 extEuclid(${p.b}, ${p.a} mod ${p.b}) = extEuclid(${c.a}, ${c.b})。⌊${p.a}/${p.b}⌋ = ${p.q} 先記下來，回來時要用。${p.q === 0 ? "（a &lt; b 時商是 0，這一層只是把兩數對調）" : ""}`,
          L.call, { down: i + 1, up: m, cur: i, st: { [i - 1]: "active" } }));
      }
      const lb = calls[m - 1];
      rec.push(frame(`第 ${m - 1} 層 b = 0，遞迴終止：gcd(${lb.a}, 0) = ${lb.a} = ${lb.a}·1 + 0·0，回傳 (d, x, y) = (${lb.a}, 1, 0)。往下共呼叫 ${m - 1} 次，次數就是 Euclid 的除法次數，O(log n)。`,
        L.base, { down: m, up: m - 1, cur: m - 1 }));
      for (let i = m - 2; i >= 0; i--) {
        const c = calls[i], r = ret[i], s = ret[i + 1];
        rec.push(frame(`回到第 ${i} 層 (a, b) = (${c.a}, ${c.b})：下一層給的是 (d, x′, y′) = (${s.d}, ${istr(s.x)}, ${istr(s.y)})。x = y′ = ${istr(r.x)}，y = x′ − ⌊a/b⌋·y′ = ${istr(s.x)} − ${c.q} × ${par(s.y)} = <b>${istr(r.y)}</b>。驗算：${c.a} × ${par(r.x)} + ${c.b} × ${par(r.y)} = ${c.a * r.x + c.b * r.y}。`,
          L.back, { down: m, up: i, cur: i }));
      }
      const d = ret[0].d, x = ret[0].x;
      if (d !== 1) {
        rec.push(frame(`gcd(${a0}, ${n}) = ${d} ≠ 1：${a0}·x 永遠是 ${d} 的倍數，不可能 ≡ 1 (mod ${n})，<b>反元素不存在</b>，回傳 −1。`,
          L.chk, { down: m, up: 0, st: {}, rst: {}, xst: { 0: "removed" },
            lines: [{ text: `gcd(${a0}, ${n}) = ${d}：${a0} 在 mod ${n} 下沒有反元素`, cls: "warn" }] }));
        return rec.frames;
      }
      const inv = ((x % n) + n) % n;
      rec.push(frame(`最上層回傳 d = 1、x = ${istr(x)}：${a0 % n} × ${par(x)} + ${n} × ${par(ret[0].y)} = 1，兩邊 mod ${n} 得 ${a0} × ${par(x)} ≡ 1。${x < 0 ? `x 是負的，加上 ${n} 調整到 0～${n - 1}：` : ""}<b>${a0}<sup>−1</sup> mod ${n} = ${inv}</b>。驗算 ${a0} × ${inv} = ${a0 * inv} = ${Math.floor((a0 * inv) / n)} × ${n} + ${(a0 * inv) % n}。`,
        [L.chk, L.ret], { down: m, up: 0, xst: { 0: "found" },
          lines: [{ text: `${a0}⁻¹ mod ${n} = ${inv}（所有解是 ${inv} + ${n}k）`, cls: "ok" },
            { text: `遞迴深度 ${m - 1} 層 = Euclid 的除法次數，每層 O(1) 次算術運算`, cls: "" }] }));
      return rec.frames;
    }

    const inA = ui.input(player, { value: "55", width: 72, placeholder: "a" });
    inA.title = `a：1～${MAXV}`;
    const inN = ui.input(player, { value: "101", width: 72, placeholder: "n" });
    inN.title = `模數 n：2～${MAXV}`;
    function run(v, autoplay = true) {
      if (v) { inA.value = v[0]; inN.value = v[1]; }
      const a = ui.int(inA, { min: 1, max: MAXV }), n = ui.int(inN, { min: 2, max: MAXV });
      if (a === null || n === null) {
        player.resize(W, 200);
        player.load(errFrame(`a 要是 1～${MAXV}、n 要是 2～${MAXV} 的整數（數字再大，遞迴的層數會超過畫面）。`), { autoplay: false });
        return;
      }
      const fr = build(a, n);
      player.resize(W, curH);
      player.load(fr, { autoplay });
    }
    ui.button(player, "求反元素", () => run());
    const ex = (label, v, tip) => { const bt = ui.button(player, label, () => run(v), "ghost"); bt.title = tip; };
    ex("55⁻¹ mod 101", [55, 101], "考古題：答案 90");
    ex("3⁻¹ mod 352", [3, 352], "RSA 小例子求 d");
    ex("6⁻¹ mod 15", [6, 15], "gcd = 3，沒有反元素");
    ex("987⁻¹ mod 1597", [987, 1597], "相鄰 Fibonacci 數：層數最多");
    const demo = build(55, 101);
    player.resize(W, curH);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫三：RSA 小數字
  // =================================================================
  register("modexp-rsa", function (root) {
    const W = 700, H = 430;
    const CODE_R = [].concat(CODE.rsaKeygen, [""], CODE.rsaEncrypt, CODE.rsaDecrypt);
    const ln = (s) => lnIn(CODE_R, s);
    const player = new Player(root, {
      title: "RSA 金鑰產生與加解密", width: W, height: H, code: CODE_R, wide: true,
      legend: [["active", "這一步算出來的值"], ["found", "公開"], ["removed", "保密"], ["new", "密文／簽章"], ["visited", "還原的明文"]],
    });
    const isPrime = (v) => { if (v < 2) return false; for (let i = 2; i * i <= v; i++) if (v % i === 0) return false; return true; };
    const egSteps = (a, b) => { let c = 0; while (b) { [a, b] = [b, a % b]; c++; } return c; };
    const inv = (a, m) => { let [r0, r1, t0, t1] = [m, a % m, 0, 1]; while (r1) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; } return ((t0 % m) + m) % m; };
    const mulCount = (e) => bitLen(e) - 1 + ones(e) - 1;

    function build(p, q, e, M) {
      const n = p * q, phi = (p - 1) * (q - 1);
      const rec = new Recorder();
      const X = [70, 170, 270, 390, 510, 630];
      const keys = ["p", "q", "n", "φ(n)", "e", "d"];
      function frame(caption, line, o) {
        const nodes = [], labels = [];
        labels.push({ id: "head", x: 16, y: 22, text: `RSA：p = ${p}、q = ${q}、e = ${e}、明文 M = ${M}`, cls: "strong", anchor: "start" });
        keys.forEach((k, j) => {
          if (!(k in o.v)) return;
          labels.push({ id: "kh" + j, x: X[j], y: 62, text: k, cls: "title" });
          nodes.push({ id: "k" + j, label: String(o.v[k]), shape: "box", x: X[j], y: 92, w: 92, h: 30, state: (o.st || {})[k] || "default" });
        });
        if (o.keys) {
          nodes.push({ id: "pub", label: `公鑰 (n, e) = (${n}, ${e})`, shape: "box", x: 190, y: 156, w: 300, h: 32, state: "found" });
          nodes.push({ id: "priv", label: `私鑰 d = ${o.v.d}（p、q、φ(n) 也要保密）`, shape: "box", x: 520, y: 156, w: 320, h: 32, state: "removed" });
        }
        (o.flow || []).forEach((f, j) => {
          const y = 222 + j * 50;
          nodes.push({ id: "fa" + j, label: f[0], shape: "box", x: 110, y, w: 160, h: 30, state: f[3] || "default" });
          nodes.push({ id: "fb" + j, label: f[2], shape: "box", x: 590, y, w: 160, h: 30, state: f[4] || "default" });
          labels.push({ id: "fl" + j, x: 350, y: y - 11, text: f[1] });
          labels.push({ id: "fc" + j, x: 350, y: y + 13, text: f[5] || "" });
        });
        const edges = (o.flow || []).map((f, j) => ({ from: "fa" + j, to: "fb" + j, directed: true, state: f[4] || "default" }));
        (o.lines || []).forEach((t, j) => labels.push({ id: "L" + j, x: 16, y: H - 64 + j * 24, text: t.text, cls: t.cls || "", anchor: "start" }));
        return { nodes, labels, edges, caption, line };
      }
      const v = { p, q };
      const kg = ln("long long n = p * q, phi = (p - 1) * (q - 1);");
      rec.push(frame(`第 1 步：選兩個相異的質數 p = ${p}、q = ${q}（實際上各約 1024 位元，用亂數加 Miller–Rabin 找）。n = pq = <b>${n}</b>，是公開的模數。`,
        kg, { v: Object.assign(v, { n }), st: { n: "active" } }));
      rec.push(frame(`第 2 步：φ(n) = (p − 1)(q − 1) = ${p - 1} × ${q - 1} = <b>${phi}</b>。只有知道 p、q 的人算得出 φ(n)；只知道 n 的人要先分解 n。`,
        kg, { v: Object.assign(v, { "φ(n)": phi }), st: { "φ(n)": "active" } }));
      const g = gcd(e, phi);
      if (g !== 1) {
        rec.push(frame(`第 3 步：e 要和 φ(n) 互質。用 Euclid 算 gcd(${e}, ${phi}) = <b>${g}</b> ≠ 1，e 在 mod φ(n) 下沒有反元素，找不到 d，<b>這個 e 不能用</b>，換一個（例如 3、17、65537 中和 φ(n) 互質的）。`,
          ln("if (euclid(e, phi) != 1) return 0;"), { v: Object.assign(v, { e }), st: { e: "removed" },
            lines: [{ text: `gcd(${e}, ${phi}) = ${g}：e 不合格`, cls: "warn" }] }));
        return rec.frames;
      }
      rec.push(frame(`第 3 步：檢查 gcd(e, φ(n)) = gcd(${e}, ${phi})，Euclid 做 ${egSteps(phi, e)} 次除法得 <b>1</b>，e 合格。e 公開，常取 3 或 65537 這種 1 很少的數，加密只要很少次乘法。`,
        ln("if (euclid(e, phi) != 1) return 0;"), { v: Object.assign(v, { e }), st: { e: "active" } }));
      const d = inv(e, phi);
      rec.push(frame(`第 4 步：d = e<sup>−1</sup> mod φ(n)，用 extended Euclid（上一節的動畫）得 <b>d = ${d}</b>。驗算 e·d = ${e} × ${d} = ${e * d} = ${Math.floor((e * d) / phi)} × ${phi} + 1。`,
        ln("long long d = modInverse(e, phi);"), { v: Object.assign(v, { d }), st: { d: "active" } }));
      const st = { p: "removed", q: "removed", "φ(n)": "removed", d: "removed", n: "found", e: "found" };
      rec.push(frame(`金鑰完成：<b>公鑰 (n, e) = (${n}, ${e})</b> 公開給所有人，<b>私鑰 d = ${d}</b> 自己保管。p、q、φ(n) 用完也要保密（或銷毀），任何一個外流都能算出 d。`,
        [ln("pub->n = n;  pub->e = e;"), ln("priv->n = n; priv->d = d;")], { v, st, keys: true }));
      const C = modexp(M, e, n), M2 = modexp(C, d, n);
      const flow = [[`明文 M = ${M}`, `C = M^e mod n`, `密文 C = ${C}`, "default", "new", `${mulCount(e)} 次乘法（e = ${e}）`]];
      rec.push(frame(`加密（任何人都可以，只要公鑰）：C = M<sup>e</sup> mod n = ${M}<sup>${e}</sup> mod ${n} = <b>${C}</b>。用 repeated squaring，e = ${e} 有 ${bitLen(e)} 個位元，只要 ${mulCount(e)} 次乘法。`,
        ln("long long rsaEncrypt("), { v, st, keys: true, flow }));
      flow.push([`密文 C = ${C}`, `M = C^d mod n`, `還原 M = ${M2}`, "new", "visited", `${mulCount(d)} 次乘法（d = ${d}）`]);
      rec.push(frame(`解密（只有私鑰擁有者）：M = C<sup>d</sup> mod n = ${C}<sup>${d}</sup> mod ${n} = <b>${M2}</b>${M2 === M ? "，和原本的明文相同" : ""}。d 有 ${bitLen(d)} 個位元，要 ${mulCount(d)} 次乘法；直接連乘要 ${d - 1} 次。`,
        ln("long long rsaDecrypt("), { v, st, keys: true, flow }));
      const S = modexp(M, d, n), V = modexp(S, e, n);
      flow.push([`M = ${M}`, `簽章 S = M^d mod n`, `簽章 S = ${S}`, "default", "new", V === M ? `S^e mod n = ${V} = M，驗證通過` : ""]);
      rec.push(frame(`為什麼解得回來：e·d = 1 + k·φ(n)，所以 C<sup>d</sup> = M<sup>ed</sup> = M · (M<sup>φ(n)</sup>)<sup>k</sup> ≡ M (mod n)（Euler 定理；M 和 n 不互質時用 Fermat 分別在 mod p、mod q 證）。順序反過來也成立：用私鑰算 S = M<sup>d</sup> mod n = ${S}，任何人用公鑰算 S<sup>e</sup> mod n = ${V}，這就是<b>數位簽章</b>。`,
        null, { v, st, keys: true, flow,
          lines: [{ text: `攻擊者知道 n = ${n}、e = ${e}；要算 d 得先分解 n（試除到 √n ≈ ${Math.floor(Math.sqrt(n))}）`, cls: "" },
            { text: `n 是 2048 位元時，√n 約 2^1024：分解目前不可行，這就是 RSA 的安全性`, cls: "strong" }] }));
      return rec.frames;
    }

    const inP = ui.input(player, { value: "17", width: 56, placeholder: "p" });
    inP.title = "質數 p：3～199";
    const inQ = ui.input(player, { value: "23", width: 56, placeholder: "q" });
    inQ.title = "質數 q：3～199，且 q ≠ p";
    const inE = ui.input(player, { value: "3", width: 64, placeholder: "e" });
    inE.title = "公開指數 e：2 ≤ e < φ(n)";
    const inM = ui.input(player, { value: "65", width: 72, placeholder: "M" });
    inM.title = "明文 M：0 ≤ M < n";
    function run(v, autoplay = true) {
      if (v) { inP.value = v[0]; inQ.value = v[1]; inE.value = v[2]; inM.value = v[3]; }
      const p = ui.int(inP, { min: 3, max: 199 }), q = ui.int(inQ, { min: 3, max: 199 });
      let msg = "";
      if (p === null || q === null) msg = "p、q 要是 3～199 的整數。";
      else if (!isPrime(p) || !isPrime(q)) msg = `${!isPrime(p) ? p : q} 不是質數；RSA 的 p、q 一定要是質數，φ(n) = (p − 1)(q − 1) 才成立。`;
      else if (p === q) msg = "p、q 要相異：p = q 時 n = p²，φ(n) = p(p − 1)，而且 √n 直接洩漏 p。";
      let e = null, M = null;
      if (!msg) {
        const n = p * q, phi = (p - 1) * (q - 1);
        e = ui.int(inE, { min: 2, max: phi - 1 });
        M = ui.int(inM, { min: 0, max: n - 1 });
        if (e === null) msg = `e 要是 2～${phi - 1} 的整數（φ(n) = ${phi}）。`;
        else if (M === null) msg = `明文 M 要是 0～${n - 1} 的整數：M ≥ n 時 M mod n 會遺失資訊，解不回原本的 M。`;
      }
      if (msg) {
        player.resize(W, 200);
        player.load(errFrame(esc(msg)), { autoplay: false });
        return;
      }
      player.resize(W, H);
      player.load(build(p, q, e, M), { autoplay });
    }
    ui.button(player, "產生金鑰並加解密", () => run());
    const ex = (label, v, tip) => { const bt = ui.button(player, label, () => run(v), "ghost"); bt.title = tip; };
    ex("p = 11, q = 13, e = 7", [11, 13, 7, 9], "n = 143、d = 103");
    ex("e 不合格", [17, 23, 11, 65], "gcd(11, 352) = 11");
    ex("M = 0", [17, 23, 3, 0], "邊界：0 加密還是 0");
    const demo = build(17, 23, 3, 65);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 靜態圖
  // =================================================================
  figure("modexp-input-size", () => {
    const nodes = [], labels = [];
    const X = [60, 190, 370, 570];
    [["β（位元數）", 0], ["n 約是", 1], ["試除：約 √n = 2^(β/2) 次", 2], ["反覆平方：≤ 2β 次乘法", 3]].forEach(([t, j]) =>
      labels.push({ id: "h" + j, x: X[j], y: 26, text: t, cls: "title" }));
    const rows = [["8", "256", "16", "16"], ["32", "4.3 × 10⁹", "65,536", "64"], ["64", "1.8 × 10¹⁹", "4.3 × 10⁹", "128"], ["1024", "1.8 × 10³⁰⁸", "1.3 × 10¹⁵⁴", "2,048"], ["2048", "3.2 × 10⁶¹⁶", "1.8 × 10³⁰⁸", "4,096"]];
    rows.forEach((r, i) => {
      const y = 62 + i * 38;
      labels.push({ id: "b" + i, x: X[0], y, text: r[0], cls: "strong" });
      labels.push({ id: "n" + i, x: X[1], y, text: r[1] });
      nodes.push({ id: "t" + i, label: r[2], shape: "box", x: X[2], y, w: 150, h: 28, state: i >= 3 ? "removed" : "default" });
      nodes.push({ id: "s" + i, label: r[3], shape: "box", x: X[3], y, w: 120, h: 28, state: "found" });
    });
    labels.push({ id: "f1", x: 16, y: 260, text: "試除：β 加倍，次數變成平方 → 指數時間", cls: "warn", anchor: "start" });
    labels.push({ id: "f2", x: 16, y: 286, text: "反覆平方：β 加倍，次數也只加倍 → 多項式時間", cls: "ok", anchor: "start" });
    return { width: 700, height: 302, nodes, labels };
  });

  figure("modexp-l2r-r2l", () => {
    const nodes = [], labels = [], edges = [];
    labels.push({ id: "t1", x: 16, y: 22, text: "(a) 由左到右：讀 1、1、0、1，指數 c 先 ×2 再視位元 +1", cls: "title", anchor: "start" });
    const cs = [["1", "a¹", "found"], ["2", "a²", "active"], ["3", "a³", "new"], ["6", "a⁶", "active"], ["12", "a¹²", "active"], ["13", "a¹³", "new"]];
    cs.forEach((c, j) => {
      nodes.push({ id: "c" + j, label: c[1], shape: "box", x: 60 + j * 104, y: 62, w: 64, h: 30, state: c[2] });
      labels.push({ id: "cl" + j, x: 60 + j * 104, y: 94, text: "c = " + c[0] });
      if (j) {
        edges.push({ from: "c" + (j - 1), to: "c" + j, directed: true, state: c[2] });
        labels.push({ id: "ce" + j, x: 60 + j * 104 - 52, y: 48, text: c[2] === "active" ? "平方" : "×a" });
      }
    });
    labels.push({ id: "t2", x: 16, y: 136, text: "(b) 由右到左：base 依序平方，位元是 1 的乘進 r", cls: "title", anchor: "start" });
    const bs = [["a¹", 1], ["a²", 0], ["a⁴", 1], ["a⁸", 1]];
    bs.forEach((b, j) => {
      const x = 60 + j * 130;
      nodes.push({ id: "p" + j, label: b[0], shape: "box", x, y: 176, w: 64, h: 30, state: b[1] ? "new" : "muted" });
      labels.push({ id: "pb" + j, x, y: 208, text: `b${j} = ${b[1]}` });
      if (j) { edges.push({ from: "p" + (j - 1), to: "p" + j, directed: true, state: "active" }); labels.push({ id: "pe" + j, x: x - 65, y: 162, text: "平方" }); }
    });
    nodes.push({ id: "r", label: "r = a¹·a⁴·a⁸ = a¹³", shape: "box", x: 590, y: 176, w: 190, h: 30, state: "found" });
    labels.push({ id: "sum", x: 16, y: 246, text: "b = 13 = (1101)₂：兩種做法都只要 5 次左右的乘法，連乘要 12 次", anchor: "start" });
    return { width: 700, height: 262, nodes, labels, edges };
  });

  figure("modexp-rsa-pipeline", () => {
    const nodes = [], labels = [], edges = [];
    const steps = [
      ["選質數 p、q", "亂數 + Miller–Rabin", "Θ(β) 個候選 × s 次測試"],
      ["n = pq、φ(n)", "乘法", "O(β²)"],
      ["檢查 gcd(e, φ(n)) = 1", "Euclid", "O(β) 次除法"],
      ["d = e⁻¹ mod φ(n)", "extended Euclid", "O(β) 次除法"],
      ["C = Mᵉ、M = Cᵈ mod n", "repeated squaring", "O(β) 次乘法"],
    ];
    steps.forEach((s, j) => {
      const y = 40 + j * 56;
      nodes.push({ id: "s" + j, label: s[0], shape: "box", x: 150, y, w: 230, h: 34, state: j === 4 ? "new" : "active" });
      labels.push({ id: "a" + j, x: 300, y, text: s[1], anchor: "start" });
      labels.push({ id: "c" + j, x: 470, y, text: s[2], cls: "strong", anchor: "start" });
      if (j) edges.push({ from: "s" + (j - 1), to: "s" + j, directed: true });
    });
    labels.push({ id: "h1", x: 300, y: 12, text: "用到的演算法", cls: "title", anchor: "start" });
    labels.push({ id: "h2", x: 470, y: 12, text: "成本（β = n 的位元數）", cls: "title", anchor: "start" });
    labels.push({ id: "foot", x: 16, y: 318, text: "全部都是 β 的多項式；攻擊者要分解 n，目前最好的方法對 β 仍是超多項式", anchor: "start", cls: "ok" });
    return { width: 680, height: 334, nodes, labels, edges };
  });

  figure("modexp-miller-rabin", () => {
    const nodes = [], labels = [], edges = [];
    labels.push({ id: "t", x: 16, y: 22, text: "n = 561 = 3 · 11 · 17，n − 1 = 560 = 2⁴ · 35，a = 2", cls: "strong", anchor: "start" });
    const xs = [["2³⁵", "263", "default"], ["2⁷⁰", "166", "default"], ["2¹⁴⁰", "67", "removed"], ["2²⁸⁰", "1", "active"], ["2⁵⁶⁰", "1", "active"]];
    xs.forEach((x, j) => {
      const cx = 80 + j * 128;
      labels.push({ id: "e" + j, x: cx, y: 64, text: x[0] });
      nodes.push({ id: "x" + j, label: x[1], shape: "box", x: cx, y: 96, w: 76, h: 30, state: x[2] });
      if (j) { edges.push({ from: "x" + (j - 1), to: "x" + j, directed: true }); labels.push({ id: "q" + j, x: cx - 64, y: 82, text: "平方" }); }
    });
    labels.push({ id: "f1", x: 16, y: 150, text: "Fermat 測試只看最後一格：2⁵⁶⁰ ≡ 1，561 被誤判成「可能是質數」", anchor: "start" });
    labels.push({ id: "f2", x: 16, y: 178, text: "Miller–Rabin 看整串：67² ≡ 1 但 67 不是 ±1 → 1 的非平凡平方根 → 561 一定是合數", anchor: "start", cls: "warn" });
    return { width: 680, height: 196, nodes, labels, edges };
  });
})();
