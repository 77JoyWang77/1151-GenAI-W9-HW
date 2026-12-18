/* =====================================================================
   IEEE 754 Floating Point（IEEE 754 浮點數）主題的視覺化
   - ieee754-convert : 十進位 → 半／單／雙精度位元（逐步：sign、正規化、
                       exponent + bias、取 fraction、G R S 捨入），
                       或輸入 0x… / 0b… 位元 → 十進位（含 ±0、∞、NaN、denormal）
   - ieee754-add     : 浮點加法：對齊（小的往右移）、相加、正規化、捨入
   - 靜態圖：欄位配置、數線上的可表示數、round to nearest even
   數值一律用 BigInt 有理數精確計算，不受 JS double 誤差影響。
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // @@CODE-BEGIN（由 .work/build.py 從 code/computer-organization/ieee-754.c 原封不動抽出）
  const CODE_ENC = [
    "uint64_t encode(double x, Format F) {",
    "  int bias = (1 << (F.ebits - 1)) - 1;",
    "  uint64_t expAll1 = (1ull << F.ebits) - 1;",
    "  uint64_t sign = signbit(x) ? 1 : 0;                /* -0.0 的 sign 也是 1 */",
    "  uint64_t signBit = sign << (F.ebits + F.fbits);",
    "  if (isnan(x)) return signBit | expAll1 << F.fbits | 1ull << (F.fbits - 1);  /* quiet NaN */",
    "  if (isinf(x)) return signBit | expAll1 << F.fbits;                          /* ±∞ */",
    "  x = fabs(x);",
    "  if (x == 0.0) return signBit;                      /* +0 或 -0：全部是 0 */",
    "  int E;",
    "  frexp(x, &E);",
    "  E -= 1;                                            /* x = 1.xxx × 2^E */",
    "  if (E < 1 - bias) E = 1 - bias;                    /* 比最小 normal 小：denormal，指數固定 1 - bias */",
    "  double s = ldexp(x, F.fbits + 2 - E);              /* 小數點後取 fbits 位，再多留 G、R 兩位 */",
    "  uint64_t t = (uint64_t)s;",
    "  int sticky = (s != (double)t);                     /* R 後面還有沒有 1 */",
    "  uint64_t sig = t >> 2;                             /* 含隱藏位的 significand */",
    "  int g = (int)(t >> 1 & 1), r = (int)(t & 1);",
    "  if (g && (r || sticky || (sig & 1))) sig++;        /* round to nearest even */",
    "  if (sig >> (F.fbits + 1)) { sig >>= 1; E++; }      /* 進位成 10.000…，重新正規化 */",
    "  if (E > bias) return signBit | expAll1 << F.fbits; /* 超過最大的指數：溢位成 ∞ */",
    "  uint64_t expField = (sig >> F.fbits) ? (uint64_t)(E + bias) : 0;  /* 沒有隱藏位 → denormal */",
    "  return signBit | expField << F.fbits | (sig & ((1ull << F.fbits) - 1));",
    "}"
  ];
  const CODE_DEC = [
    "double decode(uint64_t u, Format F) {",
    "  int bias = (1 << (F.ebits - 1)) - 1;               /* 2^(k-1) - 1：單精度 127 */",
    "  uint64_t expAll1 = (1ull << F.ebits) - 1;",
    "  uint64_t s = (u >> (F.ebits + F.fbits)) & 1;       /* 最高位是 sign */",
    "  uint64_t e = (u >> F.fbits) & expAll1;             /* 中間 ebits 位是 exponent */",
    "  uint64_t f = u & ((1ull << F.fbits) - 1);          /* 最低 fbits 位是 fraction */",
    "  double sg = s ? -1.0 : 1.0;",
    "  if (e == expAll1) return f ? NAN : sg * INFINITY;  /* 指數全 1：∞ 或 NaN */",
    "  if (e == 0)                                        /* 指數全 0：±0 或 denormal */",
    "    return sg * ldexp((double)f, 1 - bias - F.fbits);            /* 0.f × 2^(1-bias) */",
    "  return sg * ldexp((double)(f | 1ull << F.fbits), (int)e - bias - F.fbits); /* 1.f × 2^(e-bias) */",
    "}"
  ];
  const CODE_ADD = [
    "uint64_t fpAdd(uint64_t a, uint64_t b, Format F) {",
    "  int fb = F.fbits, sh = F.ebits + F.fbits;",
    "  uint64_t expAll1 = (1ull << F.ebits) - 1, hidden = 1ull << fb;",
    "  uint64_t sa = a >> sh & 1, sb = b >> sh & 1;",
    "  int ea = (int)(a >> fb & expAll1), eb = (int)(b >> fb & expAll1);",
    "  uint64_t ma = a & (hidden - 1), mb = b & (hidden - 1);",
    "  if (ea) ma |= hidden; else ea = 1;                 /* normal 補回隱藏的 1；denormal 指數當 1 */",
    "  if (eb) mb |= hidden; else eb = 1;",
    "  ma <<= 3; mb <<= 3;                                /* 後面多留 G、R、S 三位 */",
    "  if (ea < eb || (ea == eb && ma < mb)) {            /* 讓 a 是絕對值較大的那個 */",
    "    uint64_t t = sa; sa = sb; sb = t;",
    "    t = ma; ma = mb; mb = t;",
    "    int te = ea; ea = eb; eb = te;",
    "  }",
    "  int d = ea - eb;                                   /* 1. 對齊：指數小的往右移 d 位 */",
    "  if (d > fb + 3) mb = (mb != 0);                    /*    全部移出去，只留下 sticky */",
    "  else if (d > 0) mb = (mb >> d) | ((mb & ((1ull << d) - 1)) != 0);  /* 移出去的 OR 進 sticky */",
    "  uint64_t m = (sa == sb) ? ma + mb : ma - mb;       /* 2. 同號相加、異號相減 */",
    "  if (m == 0) return (sa & sb) << sh;                /*    x - x = +0（兩個 -0 相加才是 -0） */",
    "  int e = ea;",
    "  if (m >> (fb + 4)) { m = (m >> 1) | (m & 1); e++; }   /* 3. 正規化：進位成 1x.xxx → 右移 1 */",
    "  while (!(m >> (fb + 3)) && e > 1) { m <<= 1; e--; }   /*    開頭是 0 → 左移，最多到 denormal */",
    "  uint64_t sig = m >> 3;",
    "  int g = (int)(m >> 2 & 1), r = (int)(m >> 1 & 1), s = (int)(m & 1);",
    "  if (g && (r || s || (sig & 1))) sig++;             /* 4. round to nearest even */",
    "  if (sig >> (fb + 1)) { sig >>= 1; e++; }           /*    捨入又進位 → 再右移 1 */",
    "  if (e >= (int)expAll1) return sa << sh | expAll1 << fb;   /* 5. 指數超出範圍：溢位成 ∞ */",
    "  uint64_t expField = (sig & hidden) ? (uint64_t)e : 0;     /*    沒有隱藏位 → denormal */",
    "  return sa << sh | expField << fb | (sig & (hidden - 1));",
    "}"
  ];
  // @@CODE-END

  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lnE = lnIn(CODE_ENC), lnD = lnIn(CODE_DEC), lnA = lnIn(CODE_ADD);

  // ---------------- 格式 ----------------
  const FMTS = {
    half: { key: "half", name: "半精度", bits: 16, eb: 5, fb: 10 },
    single: { key: "single", name: "單精度", bits: 32, eb: 8, fb: 23 },
    double: { key: "double", name: "雙精度", bits: 64, eb: 11, fb: 52 },
  };
  Object.values(FMTS).forEach((F) => { F.bias = (1 << (F.eb - 1)) - 1; F.emin = 1 - F.bias; F.digits = { half: 5, single: 9, double: 17 }[F.key]; });

  // ---------------- 小工具 ----------------
  const B = BigInt;
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const sup = (k) => String(k).split("").map((c) => SUP[c]).join("");
  const p2 = (k) => "2" + sup(k);
  const minus = (s) => String(s).replace(/-/g, "−");
  const bitlen = (n) => (n === 0n ? 0 : n.toString(2).length);
  const binN = (v, n) => B(v).toString(2).padStart(n, "0").slice(-n);
  const group4 = (s) => s.replace(/(.{4})(?=.)/g, "$1 ");
  function floorLog2(n, d) {
    let e = bitlen(n) - bitlen(d);
    if (e >= 0 ? n < d << B(e) : n << B(-e) < d) e--;
    return e;
  }
  const mulPow2 = (n, d, k) => (k >= 0 ? [n << B(k), d] : [n, d << B(-k)]);
  function ratToNum(n, d) {
    if (n === 0n) return 0;
    const neg = n < 0n; if (neg) n = -n;
    const k = 64 - (bitlen(n) - bitlen(d));
    const [nn, dd] = mulPow2(n, d, k);
    let x = Number(nn / dd);
    const h = Math.trunc(-k / 2);
    x = x * 2 ** h * 2 ** (-k - h);
    return neg ? -x : x;
  }
  // M × 2^k 的精確十進位；太長回傳 null
  function exactDec(M, k, maxLen) {
    let s;
    if (k >= 0) s = (M << B(k)).toString();
    else {
      const digits = (M * 5n ** B(-k)).toString().padStart(-k + 1, "0");
      s = (digits.slice(0, digits.length + k) + "." + digits.slice(digits.length + k)).replace(/0+$/, "").replace(/\.$/, "");
    }
    return s.length <= (maxLen || 26) ? s : null;
  }
  const eq = (t) => (String(t).startsWith("≈") ? " " + t : " = " + t);   // 近似值寫成「≈ x」，不要出現「= ≈」
  const approx = (x, dg) => {
    if (x === 0) return "0";
    let s = x.toPrecision(dg);
    if (s.includes("e")) { const [m, e] = s.split("e"); s = m.replace(/\.?0+$/, "") + " × 10" + sup(+e); }
    else if (s.includes(".")) s = s.replace(/\.?0+$/, "");
    return minus(s);
  };

  // ---------------- 輸入解析 ----------------
  // 回傳 { kind: "num", sign, n, d, text } | { kind: "inf" | "nan", sign } | { kind: "bits", v, padded } | { err }
  function parseValue(raw, F, allowBits) {
    let s = raw.trim().replace(/[−–]/g, "-").replace(/[×xX]\s*2\s*\^/g, "*2^").replace(/\s+/g, "");
    if (s === "") return { err: "請輸入一個數，例如 -13.25、0.1、1e-40、1.625*2^-130。" };
    if (/^[+-]?(inf|infinity|∞)$/i.test(s)) return { kind: "inf", sign: s[0] === "-" ? 1 : 0 };
    if (/^[+-]?nan$/i.test(s)) return { kind: "nan", sign: 0 };
    if (/^0x/i.test(s) || /^0b/i.test(s)) {
      if (!allowBits) return { err: "這裡只能輸入十進位數（例如 0.5、-0.4375），不接受 0x／0b 位元。" };
      const hex = /^0x/i.test(s), body = s.slice(2).replace(/_/g, "");
      if (hex) {
        if (!/^[0-9a-f]+$/i.test(body)) return { err: `「${esc(raw)}」不是合法的十六進位（0x 後面只能是 0～9、A～F）。` };
        if (body.length > F.bits / 4) return { err: `${F.name}只有 ${F.bits} 位元，十六進位最多 ${F.bits / 4} 位數，「${esc(raw)}」有 ${body.length} 位數。` };
        return { kind: "bits", v: B("0x" + body), padded: 0 };
      }
      if (!/^[01]+$/.test(body)) return { err: `「${esc(raw)}」不是合法的二進位（0b 後面只能是 0、1，可用空白分隔）。` };
      if (body.length > F.bits) return { err: `${F.name}只有 ${F.bits} 位元，「${esc(raw)}」有 ${body.length} 位元。` };
      const pad = F.bits - body.length;
      return { kind: "bits", v: B("0b" + body) << B(pad), padded: pad };
    }
    const m = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d+))?(?:\*2\^([+-]?\d+))?$/i.exec(s);
    if (!m) return { err: `看不懂「${esc(raw)}」。可輸入十進位（-13.25）、科學記號（1e-40）、a*2^k（1.625*2^-130）、inf、nan${allowBits ? "，或 0x／0b 開頭的位元" : ""}。` };
    if (m[2].replace(".", "").length > 40) return { err: "數字最多 40 位數。" };
    const e10 = m[3] ? +m[3] : 0, e2 = m[4] ? +m[4] : 0;
    if (Math.abs(e10) > 400 || Math.abs(e2) > 1200) return { err: "指數太大：10 的次方限 ±400、2 的次方限 ±1200。" };
    const [ip, fp = ""] = m[2].split(".");
    let n = B((ip || "0") + fp), d = 10n ** B(fp.length);
    if (e10 >= 0) n *= 10n ** B(e10); else d *= 10n ** B(-e10);
    [n, d] = mulPow2(n, d, e2);
    return { kind: "num", sign: m[1] === "-" ? 1 : 0, n, d, text: raw.trim() };
  }

  // ---------------- 精確編碼（和 .c 的 encode() 同一套步驟） ----------------
  function encodeExact(sign, n, d, F) {
    const o = { sign, F };
    const fbB = B(F.fb), all1 = (1n << B(F.eb)) - 1n, sB = B(sign) << B(F.eb + F.fb);
    const inf = () => { o.overflow = true; o.expField = all1; o.frac = 0n; o.bits = sB | (all1 << fbB); return o; };
    if (n === 0n) { o.zero = true; o.expField = 0n; o.frac = 0n; o.bits = sB; return o; }
    o.E = floorLog2(n, d);
    o.Eu = Math.max(o.E, F.emin);
    o.denorm = o.E < F.emin;
    if (o.E > F.bias) { o.early = true; return inf(); }
    const [nn, dd] = mulPow2(n, d, F.fb + 2 - o.Eu);
    o.t = nn / dd;
    o.sticky = nn % dd !== 0n;
    o.sig0 = o.t >> 2n;
    o.g = Number((o.t >> 1n) & 1n); o.r = Number(o.t & 1n);
    o.lsb = Number(o.sig0 & 1n);
    o.up = o.g === 1 && (o.r === 1 || o.sticky || o.lsb === 1);
    o.tie = o.g === 1 && o.r === 0 && !o.sticky;
    let sig = o.sig0 + (o.up ? 1n : 0n), E = o.Eu;
    o.carry = sig >> B(F.fb + 1) !== 0n;
    if (o.carry) { sig >>= 1n; E++; }
    o.Ef = E;
    if (E > F.bias) return inf();
    o.sig = sig;
    o.expField = sig >> fbB ? B(E + F.bias) : 0n;
    o.frac = sig & ((1n << fbB) - 1n);
    o.bits = sB | (o.expField << fbB) | o.frac;
    o.becameNormal = o.denorm && o.expField !== 0n;
    o.toZero = sig === 0n;
    o.k = (o.expField ? E : F.emin) - F.fb;          // 存的值 = sig × 2^k
    return o;
  }
  // 位元 → 欄位與數值
  function splitBits(v, F) {
    const fbB = B(F.fb), all1 = (1n << B(F.eb)) - 1n;
    const s = Number((v >> B(F.eb + F.fb)) & 1n), e = (v >> fbB) & all1, f = v & ((1n << fbB) - 1n);
    const o = { s, e, f, all1 };
    if (e === all1) o.kind = f ? "nan" : "inf";
    else if (e === 0n) { o.kind = f ? "denorm" : "zero"; o.sig = f; o.k = F.emin - F.fb; }
    else { o.kind = "normal"; o.sig = f | (1n << fbB); o.k = Number(e) - F.bias - F.fb; }
    return o;
  }
  function valueText(sig, k, sign, F) {
    const ex = exactDec(sig, k, 30);
    const sg = sign ? "−" : "";
    if (ex !== null) return { text: sg + ex, exact: true };
    const [n, d] = mulPow2(sig, 1n, k);
    return { text: "≈ " + sg + approx(ratToNum(n, d), F.digits).replace(/^−/, ""), exact: false };
  }
  // x = n/d 的二進位寫法（整數部分 + 小數最多 maxF 位）
  function binaryOf(n, d, maxF) {
    const ip = n / d; let rem = n % d, fs = "";
    while (rem !== 0n && fs.length < maxF) { rem *= 2n; fs += rem >= d ? "1" : "0"; if (rem >= d) rem -= d; }
    return ip.toString(2) + (fs ? "." + fs : "") + (rem !== 0n ? "…" : "");
  }

  // =================================================================
  // 動畫一：十進位 ↔ 位元
  // =================================================================
  const W = 760, X0 = 28;
  function geom(F) {
    const dbl = F.bits === 64;
    const fieldP = 704 / F.bits;                       // 欄位列每位元寬
    const bitP = dbl ? 22 : fieldP;                     // 位元列每位元寬
    const rows = dbl ? 2 : 1;
    const hexY = dbl ? 230 : 182;
    const resY = hexY + (dbl ? 34 : 42);
    const noteY = resY + 32;
    return { dbl, fieldP, bitP, rows, hexY, resY, noteY, H: noteY + 6 * 24 };
  }
  const FIELD_NAMES = ["sign", "exponent", "fraction"];
  function fieldRange(F, name) {
    if (name === "sign") return [F.bits - 1, F.bits - 1];
    if (name === "exponent") return [F.bits - 2, F.fb];
    return [F.fb - 1, 0];
  }

  function newModel(F, title) {
    return { F, title, val: {}, st: {}, bits: new Array(F.bits).fill(null), hex: null, hexState: "new", result: "", resultCls: "strong", notes: [] };
  }
  function drawConv(S) {
    const F = S.F, G = geom(F), nodes = [], labels = [];
    labels.push({ id: "ttl", x: W / 2, y: 18, text: S.title, cls: "strong" });
    const fx = (i) => X0 + (F.bits - 1 - i) * G.fieldP + G.fieldP / 2;
    const fmid = (hi, lo) => (fx(hi) + fx(lo)) / 2;
    const bitState = {};
    // 雙精度的 sign 只有 11px 太窄，欄位列改用固定的左右邊界（sign 20px，其餘照比例）
    const DBL_BOX = { sign: [28, 48], exponent: [50, 171], fraction: [173, 732] };
    FIELD_NAMES.forEach((name) => {
      const [hi, lo] = fieldRange(F, name);
      const st = S.st[name] || "default";
      const cx = G.dbl ? (DBL_BOX[name][0] + DBL_BOX[name][1]) / 2 : fmid(hi, lo);
      const w = G.dbl ? DBL_BOX[name][1] - DBL_BOX[name][0] - 2 : (hi - lo + 1) * G.fieldP - 3;
      const shortName = name === "sign" && G.fieldP < 30 ? "s" : name;
      labels.push({ id: "fn-" + name, x: cx, y: 48, text: name === "sign" ? shortName : `${name}（${hi - lo + 1}）` });
      nodes.push({ id: "f-" + name, shape: "box", x: cx, y: 78, w, h: 32, label: S.val[name] == null ? "" : S.val[name], state: S.val[name] == null ? "ghost" : st });
      for (let i = lo; i <= hi; i++) bitState[i] = S.val[name] == null ? "default" : st;
    });
    for (let i = F.bits - 1; i >= 0; i--) {
      const row = G.dbl && i < 32 ? 1 : 0;
      const col = G.dbl ? 31 - (i % 32) : F.bits - 1 - i;
      const x = X0 + col * G.bitP + G.bitP / 2, y = 126 + row * 48;
      const b = S.bits[i];
      nodes.push({ id: "b" + i, shape: "box", x, y, w: Math.min(G.bitP - 2, 30), h: 24, label: b == null ? "" : String(b), state: b == null ? "ghost" : bitState[i] || "default" });
      const edge = i === F.bits - 1 || i === F.bits - 2 || i === F.fb || i === F.fb - 1 || i === 0 || (G.dbl && (i === 32 || i === 31));
      if (edge) labels.push({ id: "bi" + i, x, y: y + 22, text: String(i) });
    }
    if (S.hex) {
      if (G.dbl) labels.push({ id: "hex", x: W / 2, y: G.hexY, text: "0x" + S.hex, cls: "strong" });
      else for (let k = 0; k < F.bits / 4; k++) {
        const hi = F.bits - 1 - 4 * k;
        nodes.push({ id: "h" + k, shape: "box", x: (fx(hi) + fx(hi - 3)) / 2, y: G.hexY, w: 4 * G.fieldP - 6, h: 28, label: S.hex[k], state: S.hexState });
      }
    }
    if (S.result) labels.push({ id: "res", x: W / 2, y: G.resY, text: S.result, cls: S.resultCls });
    S.notes.forEach((n, k) => labels.push({ id: "n" + k, x: X0, y: G.noteY + k * 24, text: n.t, anchor: "start", cls: n.c || "" }));
    return { nodes, labels };
  }
  const setField = (S, name, v) => {
    const [hi, lo] = fieldRange(S.F, name);
    for (let i = lo; i <= hi; i++) S.bits[i] = Number((B(v) >> B(i - lo)) & 1n);
  };
  const markDone = (S) => Object.keys(S.st).forEach((k) => { if (S.st[k] === "active") S.st[k] = "found"; });
  const fracText = (F, f) => (F.fb > 30 ? "0x" + B(f).toString(16).toUpperCase().padStart(Math.ceil(F.fb / 4), "0") : group4(binN(f, F.fb)));
  const expText = (F, e) => binN(e, F.eb);
  const hexOf = (F, v) => B(v).toString(16).toUpperCase().padStart(F.bits / 4, "0");

  function encodeFrames(p, F) {
    const r = new Recorder();
    const xs = p.kind === "num" ? p.text : p.kind === "inf" ? (p.sign ? "−∞" : "+∞") : "NaN";
    const S = newModel(F, `編碼：${minus(xs)} → ${F.name}`);
    const push = (cap, line) => { const d = drawConv(S); r.push({ nodes: d.nodes, labels: d.labels, edges: [], caption: cap, line }); };
    const fill = (name, v, text, cap, line, st) => { markDone(S); setField(S, name, v); S.val[name] = text; S.st[name] = st || "active"; push(cap, line); };
    S.notes = [{ t: `${F.name}：1 位 sign + ${F.eb} 位 exponent + ${F.fb} 位 fraction，bias = 2${sup(F.eb - 1)} − 1 = ${F.bias}` },
      { t: `normal：(−1)ˢ × 1.f × 2^(e − ${F.bias})；指數欄可用 1～${2 * F.bias}，全 0、全 1 保留給特殊值` }];
    push(`把 <b>${esc(xs)}</b> 存成 ${F.name}。步驟：sign → 化成二進位 → 正規化成 1.xxx × 2<sup>E</sup> → exponent 存 E + bias → fraction 取小數點後 ${F.fb} 位並捨入。`, lnE("uint64_t encode("));

    const sign = p.kind === "nan" ? 0 : p.sign;
    fill("sign", sign, String(sign), p.kind === "nan" ? "NaN 的 sign 沒有意義，這裡填 0。" : sign ? `負數 → sign = <b>1</b>。浮點數用 <b>sign-magnitude</b>：正負只看這一位，之後只處理絕對值（不是 2's complement）。` : `正數 → sign = <b>0</b>。`, lnE("uint64_t sign = signbit(x)"));
    const all1 = (1n << B(F.eb)) - 1n;
    const finish = (bits, cap, line, resText, notes, cls) => {
      markDone(S);
      S.hex = hexOf(F, bits); S.hexState = "new";
      push(`位元每 4 個一組換成十六進位：<b>0x${S.hex}</b>。`, line);
      S.result = resText; S.resultCls = cls || "strong"; S.hexState = "found";
      Object.keys(S.st).forEach((k) => (S.st[k] = S.st[k] === "removed" ? "removed" : "found"));
      S.notes = notes;
      push(cap, null);
      return r.frames;
    };
    if (p.kind === "nan") {
      fill("exponent", all1, expText(F, all1), `NaN（Not a Number）：exponent <b>全 1</b>，例如 0/0、∞ − ∞、√−1 的結果。`, lnE("if (isnan(x))"));
      const q = 1n << B(F.fb - 1);
      fill("fraction", q, fracText(F, q), `fraction <b>不是 0</b> 就是 NaN（是 0 的話就變成 ∞）。慣例把 fraction 最高位設 1，叫 quiet NaN。`, lnE("if (isnan(x))"));
      return finish(splitBitsVal(sign, all1, q, F), `完成：NaN = 0x${hexOf(F, splitBitsVal(sign, all1, q, F))}。NaN 和任何數比較（包括自己）都是 false，所以 x != x 可以用來判斷 NaN。`, lnE("if (isnan(x))"), `NaN = 0x${hexOf(F, splitBitsVal(sign, all1, q, F))}`, [{ t: "指數全 1 + fraction ≠ 0 → NaN；有很多種位元樣式都代表 NaN" }, { t: "NaN == NaN 是 false；NaN 參與的運算結果還是 NaN", c: "warn" }]);
    }
    if (p.kind === "inf") {
      fill("exponent", all1, expText(F, all1), `∞：exponent <b>全 1</b>（${all1}），這個值不拿來表示一般的數。`, lnE("if (isinf(x))"));
      fill("fraction", 0n, fracText(F, 0n), `fraction <b>全 0</b>。指數全 1 且 fraction = 0 才是 ∞，fraction ≠ 0 就變成 NaN。`, lnE("if (isinf(x))"));
      const bits = splitBitsVal(sign, all1, 0n, F);
      return finish(bits, `完成：${sign ? "−" : "+"}∞ = 0x${hexOf(F, bits)}。溢位（結果太大）和 1/0 都會得到 ∞。`, lnE("if (isinf(x))"), `${sign ? "−" : "+"}∞ = 0x${hexOf(F, bits)}`, [{ t: "指數全 1 + fraction 全 0 → ∞" }, { t: `例：1.0 / 0.0 = +∞、−1.0 / 0.0 = −∞、∞ − ∞ = NaN` }]);
    }
    const o = encodeExact(p.sign, p.n, p.d, F);
    if (o.zero) {
      fill("exponent", 0n, expText(F, 0n), `0 沒辦法寫成 1.xxx × 2<sup>E</sup>（沒有開頭的 1），所以用<b>特殊值</b>表示：exponent 全 0。`, lnE("if (x == 0.0)"));
      fill("fraction", 0n, fracText(F, 0n), `fraction 也全 0。sign 可以是 0 或 1，所以有 <b>+0 和 −0 兩種表示</b>，比較時 +0 == −0 為真。`, lnE("if (x == 0.0)"));
      return finish(o.bits, `完成：${p.sign ? "−0" : "+0"} = 0x${hexOf(F, o.bits)}。`, lnE("if (x == 0.0)"), `${p.sign ? "−0" : "+0"} = 0x${hexOf(F, o.bits)}`, [{ t: "+0 = 全 0；−0 = 只有 sign 是 1" }, { t: "兩者比較相等，但 1/(+0) = +∞、1/(−0) = −∞" }]);
    }
    // 1. 化成二進位
    const showRaw = o.E >= -12 && o.E <= 40;
    const raw = showRaw ? binaryOf(p.n, p.d, Math.max(4, Math.min(24, F.fb + 3 - o.E))) : null;
    S.notes = [{ t: showRaw ? `|x| = ${minus(p.text.replace(/^[+-]/, ""))} = ${raw}₂` : `|x| 介於 ${p2(o.E)} 和 ${p2(o.E + 1)} 之間（數太${o.E > 0 ? "大" : "小"}，直接寫成 1.xxx × 2^E）` }];
    push(showRaw ? `整數部分除以 2 取餘數、小數部分乘以 2 取整數，化成二進位：<b>${raw}₂</b>${raw.endsWith("…") ? "。小數部分<b>無限循環</b>，一定要捨入，存進去的值會有誤差。" : "。"}` : `找出 E 使 2<sup>E</sup> ≤ |x| &lt; 2<sup>E+1</sup>：E = ${minus(o.E)}。`, lnE("frexp(x, &E);"));
    // 2. 正規化
    const nb = Math.min(F.fb + 2, 30);
    const tb = o.early ? "" : o.t.toString(2).padStart(F.fb + 3, "0");      // 隱藏位 + fb 位 + G R
    let after = tb.slice(1, 1 + nb).replace(/0+$/, "");
    const more = o.sticky || /1/.test(tb.slice(1 + nb));
    if (after === "" && !more) after = "0";
    const sigStr = o.early ? "1.xxx₂" : `${tb[0]}.${after}${more ? "…" : ""}₂`;
    if (o.denorm) {
      S.notes.push({ t: `= 1.xxx × ${p2(o.E)}，但 E = ${minus(o.E)} 小於最小 normal 的指數 ${minus(F.emin)}` });
      S.notes.push({ t: `改寫成 ${sigStr} × ${p2(F.emin)}（denormal：開頭是 0）` });
      push(`E = ${minus(o.E)} &lt; ${minus(F.emin)}，比最小的 normal 數 2<sup>${F.emin}</sup> 還小 → 用 <b>denormal</b>：指數固定在 ${minus(F.emin)}，significand 改成 0.xxx（往右移 ${F.emin - o.E} 位）。`, lnE("if (E < 1 - bias)"));
    } else {
      S.notes.push({ t: `= ${sigStr} × ${p2(o.E)}` });
      push(`<b>正規化</b>：移動小數點讓整數部分只剩一個 1，得到 ${sigStr} × 2<sup>${o.E}</sup>（E = ${minus(o.E)}）。`, lnE("E -= 1;"));
    }
    if (o.early) {
      S.notes.push({ t: `E = ${o.E} > 最大指數 ${F.bias} → 溢位（overflow）`, c: "warn" });
      fill("exponent", all1, expText(F, all1), `${iconHTML("alert")} E = ${o.E} 超過最大的指數 ${F.bias}（${F.name}最大約 ${approx(ratToNum(...mulPow2((1n << B(F.fb + 1)) - 1n, 1n, F.bias - F.fb)), 4)}），放不下 → <b>溢位成 ∞</b>：exponent 全 1。`, lnE("if (E > bias) return"), "removed");
      fill("fraction", 0n, fracText(F, 0n), "∞ 的 fraction 全 0。", lnE("if (E > bias) return"), "removed");
      return finish(o.bits, `完成：${minus(p.text)} 超出${F.name}範圍，存成 ${p.sign ? "−" : "+"}∞ = 0x${hexOf(F, o.bits)}。`, lnE("if (E > bias) return"), `${p.sign ? "−" : "+"}∞（溢位）= 0x${hexOf(F, o.bits)}`, [{ t: `${F.name}最大的有限數 = (2 − ${p2(-F.fb)}) × ${p2(F.bias)}`, c: "warn" }, { t: "超過它（再加上半個 ulp）就溢位成 ∞" }], "warn");
    }
    // 3. exponent
    if (o.denorm) {
      fill("exponent", 0n, expText(F, 0n), `denormal 的 exponent 欄<b>全 0</b>。注意實際指數是 1 − bias = ${minus(F.emin)}，不是 0 − bias = ${minus(-F.bias)}，這樣才能和最小的 normal 數接得起來。`, lnE("uint64_t expField = (sig >> F.fbits)"));
    } else {
      const ef = B(o.E + F.bias);
      S.notes.push({ t: `exponent = E + bias = ${minus(o.E)} + ${F.bias} = ${o.E + F.bias} = ${expText(F, ef)}₂` });
      fill("exponent", ef, expText(F, ef), `exponent 欄存的是 <b>E + bias</b> = ${minus(o.E)} + ${F.bias} = ${o.E + F.bias} = ${expText(F, ef)}₂（加 bias 讓指數變成無號數，不用 2's complement）。`, lnE("uint64_t expField = (sig >> F.fbits)"));
    }
    // 4. fraction 與 G R S
    const fracBits = tb.slice(1, 1 + F.fb);
    const fShow = F.fb > 30 ? fracBits.slice(0, 28) + "…" : group4(fracBits);
    S.notes = S.notes.slice(-2);
    S.notes.push({ t: `小數點後 ${F.fb} 位：${fShow}` });
    S.notes.push({ t: `後面：G = ${o.g}，R = ${o.r}，S = ${o.sticky ? 1 : 0}（S = R 後面全部 OR 起來）` });
    markDone(S);
    push(`fraction 只存<b>小數點後的 ${F.fb} 位</b>，開頭的 ${o.denorm ? "0（denormal）" : "1 是隱藏位（hidden bit）不存，等於多賺 1 位精度"}。放不下的部分看 <b>G</b>（guard，下一位）、<b>R</b>（round，再下一位）、<b>S</b>（sticky，後面只要有 1 就是 1）。`, lnE("double s = ldexp(x, F.fbits + 2 - E);"));
    // 5. 捨入
    let why;
    if (o.g === 0 && o.r === 0 && !o.sticky) why = "G = R = S = 0：剛好放得下，<b>不用捨入</b>，存進去的值完全精確。";
    else if (o.g === 0) why = `G = 0：被捨掉的部分 &lt; 半個 ulp，<b>直接捨去</b>（round down）。`;
    else if (!o.tie) why = `G = 1 且 R 或 S 有 1：被捨掉的部分 &gt; 半個 ulp，<b>進位</b>（最後一位 + 1）。`;
    else why = `G = 1、R = S = 0：剛好在<b>正中間</b>（平手）。round to nearest <b>even</b>：最後一位是 ${o.lsb}，${o.lsb ? "是奇數 → 進位變成偶數" : "已經是偶數 → 捨去"}。`;
    const f1 = o.sig0 & ((1n << B(F.fb)) - 1n);
    if (o.up) {
      S.notes[S.notes.length - 1] = { t: `G R S = ${o.g} ${o.r} ${o.sticky ? 1 : 0} → 進位：最後一位 + 1${o.carry ? "，一路進位到最前面" : ""}`, c: "warn" };
      fill("fraction", o.carry ? 0n : o.frac, fracText(F, o.carry ? 0n : o.frac), why + (o.becameNormal ? " 進位後 significand 變成 1.000…，剛好是最小的 normal 數。" : ""), lnE("if (g && (r || sticky || (sig & 1))) sig++;"));
    } else {
      fill("fraction", f1, fracText(F, f1), why, lnE("if (g && (r || sticky || (sig & 1))) sig++;"));
    }
    if (o.carry) {
      if (o.Ef > F.bias) {
        S.notes.push({ t: `進位後指數變成 ${o.Ef} > ${F.bias} → 溢位成 ∞`, c: "warn" });
        fill("exponent", all1, expText(F, all1), `${iconHTML("alert")} 捨入進位後 significand 變成 10.000…，指數 +1 = ${o.Ef} 超過最大值 ${F.bias} → <b>溢位成 ∞</b>。`, lnE("if (E > bias) return"), "removed");
        setField(S, "fraction", 0n); S.val.fraction = fracText(F, 0n);
        return finish(o.bits, `完成：捨入後溢位，存成 ${p.sign ? "−" : "+"}∞。`, lnE("if (E > bias) return"), `${p.sign ? "−" : "+"}∞（捨入後溢位）= 0x${hexOf(F, o.bits)}`, [{ t: "比最大有限數再大半個 ulp 以上，捨入就會變成 ∞", c: "warn" }], "warn");
      }
      S.notes.push({ t: `進位成 10.000…₂ → 右移 1 位，E 變 ${o.Ef}，exponent = ${o.Ef + F.bias}`, c: "warn" });
      fill("exponent", o.expField, expText(F, o.expField), `進位一路傳到最前面，significand 變成 10.000…₂，要<b>再正規化一次</b>：右移 1 位、指數 +1 → exponent = ${o.Ef + F.bias}。`, lnE("if (sig >> (F.fbits + 1))"));
    } else if (o.becameNormal) {
      fill("exponent", o.expField, expText(F, o.expField), `原本是 denormal，捨入進位後隱藏位變成 1，exponent 欄改成 1（實際指數一樣是 ${minus(F.emin)}）。`, lnE("uint64_t expField = (sig >> F.fbits)"));
    }
    // 6. 結果
    const vt = valueText(o.sig, o.k, p.sign, F);
    const [en, ed] = mulPow2(o.sig, 1n, o.k);              // 存的值（絕對值）的有理數
    const errN = en * p.d - p.n * ed, errD = ed * p.d;      // 存的值 − |x|
    const errAbs = Math.abs(ratToNum(errN, errD));
    const rel = errAbs / ratToNum(p.n, p.d);
    const ulpK = (o.expField ? o.Ef : F.emin) - F.fb;
    const notes = [{ t: `實際存的值${eq(vt.text)}` }];
    if (o.toZero) notes.push({ t: `太小，捨入後變成 0（underflow），連 denormal 都放不下`, c: "warn" });
    else if (errN === 0n) notes.push({ t: "精確：存進去的值和輸入完全相同，沒有誤差", c: "ok" });
    else notes.push({ t: `捨入誤差 ≈ ${approx(errAbs, 3)}（相對誤差 ≈ ${approx(rel, 3)}）`, c: "warn" });
    notes.push({ t: `這附近相鄰兩個${F.name}數的間距（1 ulp）= ${p2(ulpK)}${o.denorm && !o.becameNormal && !o.toZero ? "（denormal 區間距都一樣）" : ""}` });
    if (!o.toZero) notes.push({ t: `種類：${o.expField ? "normal" : "denormal"}` });
    const capEnd = o.toZero ? `完成：${esc(minus(p.text))} 太小，存成 ${p.sign ? "−" : "+"}0。` : errN === 0n ? `完成：${esc(minus(p.text))} = <b>0x${hexOf(F, o.bits)}</b>，精確表示。` : `完成：${esc(minus(p.text))} 存成 <b>0x${hexOf(F, o.bits)}</b>，實際值${eq(vt.text)}，和輸入差了約 ${approx(errAbs, 3)}。`;
    return finish(o.bits, capEnd, lnE("return signBit | expField << F.fbits | (sig"), `${minus(p.text)} → 0x${hexOf(F, o.bits)}`, notes);
  }
  function splitBitsVal(sign, e, f, F) { return (B(sign) << B(F.eb + F.fb)) | (B(e) << B(F.fb)) | B(f); }

  function decodeFrames(v, F, padded) {
    const r = new Recorder();
    const S = newModel(F, `解碼：0x${hexOf(F, v)}（${F.name}）`);
    const push = (cap, line) => { const d = drawConv(S); r.push({ nodes: d.nodes, labels: d.labels, edges: [], caption: cap, line }); };
    for (let i = 0; i < F.bits; i++) S.bits[i] = Number((v >> B(i)) & 1n);
    S.hex = hexOf(F, v); S.hexState = "compare";
    S.notes = [{ t: `${F.name}：sign 1 位 | exponent ${F.eb} 位 | fraction ${F.fb} 位，bias = ${F.bias}` }];
    if (padded) S.notes.push({ t: `輸入的位元不足 ${F.bits} 位，後面補了 ${padded} 個 0`, c: "warn" });
    push(`先把 0x${S.hex} 展開成 ${F.bits} 個位元，再照 1 | ${F.eb} | ${F.fb} 切成三段。${padded ? `（輸入只有 ${F.bits - padded} 位，fraction 後面補 0。）` : ""}`, lnD("double decode("));
    const o = splitBits(v, F);
    const take = (name, val, text, cap, line) => { markDone(S); S.val[name] = text; S.st[name] = "active"; push(cap, line); };
    take("sign", o.s, String(o.s), `sign = ${o.s} → <b>${o.s ? "負" : "正"}</b>數。`, lnD("uint64_t s = (u >>"));
    const eNum = Number(o.e);
    const eCap = o.kind === "inf" || o.kind === "nan" ? `exponent = ${expText(F, o.e)}₂ <b>全 1</b> → 特殊值（∞ 或 NaN），要看 fraction。` : o.e === 0n ? `exponent = ${expText(F, o.e)}₂ <b>全 0</b> → 0 或 denormal，要看 fraction。` : `exponent = ${expText(F, o.e)}₂ = ${eNum}，介於 1～${2 * F.bias} → normal，實際指數 E = ${eNum} − ${F.bias} = <b>${eNum - F.bias}</b>。`;
    if (o.kind === "normal") S.notes.push({ t: `E = exponent − bias = ${eNum} − ${F.bias} = ${minus(eNum - F.bias)}` });
    take("exponent", o.e, expText(F, o.e), eCap, lnD("uint64_t e = (u >> F.fbits)"));
    const fb = binN(o.f, F.fb);
    const fTrim = fb.replace(/0+$/, "") || "0";
    take("fraction", o.f, fracText(F, o.f), `fraction = ${F.fb > 30 ? fracText(F, o.f) : group4(fb)}${o.f ? "" : "（全 0）"}。`, lnD("uint64_t f = u &"));
    markDone(S);
    let res, notes = S.notes.slice(), cap, line, cls = "strong";
    if (o.kind === "nan") {
      res = "NaN"; cls = "warn"; line = lnD("if (e == expAll1)");
      notes.push({ t: "指數全 1 且 fraction ≠ 0 → NaN（Not a Number）", c: "warn" });
      cap = `指數全 1、fraction ≠ 0 → <b>NaN</b>。`;
    } else if (o.kind === "inf") {
      res = (o.s ? "−" : "+") + "∞"; line = lnD("if (e == expAll1)");
      notes.push({ t: "指數全 1 且 fraction = 0 → ∞" });
      cap = `指數全 1、fraction = 0 → <b>${res}</b>。`;
    } else if (o.kind === "zero") {
      res = o.s ? "−0" : "+0"; line = lnD("return sg * ldexp((double)f, 1 - bias");
      notes.push({ t: "指數全 0 且 fraction = 0 → 0（sign 決定 +0 或 −0）" });
      cap = `指數全 0、fraction = 0 → <b>${res}</b>。`;
    } else {
      const vt = valueText(o.sig, o.k, o.s, F);
      res = vt.text;
      if (o.kind === "denorm") {
        line = lnD("return sg * ldexp((double)f, 1 - bias");
        notes.push({ t: `denormal：值 = (−1)ˢ × 0.f × ${p2(F.emin)}（指數固定 1 − bias = ${minus(F.emin)}）` });
        notes.push({ t: `= ${o.s ? "−" : ""}0.${F.fb > 30 ? fTrim.slice(0, 30) + (fTrim.length > 30 ? "…" : "") : fTrim}₂ × ${p2(F.emin)} = ${o.s ? "−" : ""}${o.f} × ${p2(F.emin - F.fb)}` });
        cap = `指數全 0、fraction ≠ 0 → <b>denormal</b>：沒有隱藏的 1，值 = 0.f × 2<sup>${F.emin}</sup>（不是 2<sup>${-F.bias}</sup>）${eq(res)}。`;
      } else {
        line = lnD("return sg * ldexp((double)(f | 1ull");
        const sgStr = "1." + (F.fb > 30 ? fTrim.slice(0, 30) + (fTrim.length > 30 ? "…" : "") : fTrim);
        const sv = valueText(o.sig, -F.fb, 0, F);
        notes.push({ t: `significand = 1.f = ${sgStr}₂ ${eq(sv.text)}（補回隱藏的 1）` });
        notes.push({ t: `值 = ${o.s ? "−" : "+"}${sv.text.replace("≈ ", "")} × ${p2(eNum - F.bias)}${eq(res)}` });
        cap = `normal：補回隱藏的 1，值 = (−1)<sup>${o.s}</sup> × ${sgStr}₂ × 2<sup>${eNum - F.bias}</sup>${res.startsWith("≈") ? " ≈ <b>" + res.slice(2) + "</b>" : " = <b>" + res + "</b>"}。`;
      }
    }
    S.notes = notes.slice(-5);
    S.result = `0x${hexOf(F, v)}${eq(res)}`; S.resultCls = cls; S.hexState = "found";
    Object.keys(S.st).forEach((k) => (S.st[k] = "found"));
    push(cap, line);
    return r.frames;
  }

  register("ieee754-convert", function (root) {
    let F = FMTS.single;
    const player = new Player(root, {
      title: "IEEE 754 Converter 十進位與位元互轉",
      width: W, height: geom(F).H, wide: true,
      code: CODE_ENC,
      legend: [["active", "正在處理"], ["found", "已完成"], ["new", "十六進位結果"], ["compare", "輸入的位元"], ["removed", "溢位"], ["ghost", "還沒填"]],
    });
    const inp = ui.input(player, { placeholder: "十進位、0x…、0b…", value: "", width: 200 });
    inp.title = "十進位（-13.25、1e-40、1.625*2^-130、inf、nan、-0），或 0x／0b 開頭的位元（解碼）";
    const fmtBtn = ui.button(player, "格式：單精度", () => {
      F = F === FMTS.half ? FMTS.single : F === FMTS.single ? FMTS.double : FMTS.half;
      fmtBtn.textContent = "格式：" + F.name;
      go();
    }, "ghost");
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    function build(text) {
      const p = parseValue(text, F, true);
      if (p.err) return { err: p.err };
      if (p.kind === "bits") return { mode: "dec", frames: decodeFrames(p.v, F, p.padded) };
      return { mode: "enc", frames: encodeFrames(p, F) };
    }
    function go() {
      const b = build(inp.value);
      player.resize(W, geom(F).H);
      if (b.err) {
        flash(inp);
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${b.err}`, line: null }], { autoplay: false });
        return;
      }
      player.setCode(b.mode === "dec" ? CODE_DEC : CODE_ENC);
      player.load(b.frames);
    }
    ui.button(player, "轉換", go);
    const ex = (s, fk) => () => { inp.value = s; F = FMTS[fk]; fmtBtn.textContent = "格式：" + F.name; go(); };
    ui.button(player, "−0.75", ex("-0.75", "single"), "ghost");
    ui.button(player, "0.1 要捨入", ex("0.1", "single"), "ghost");
    ui.button(player, "denormal", ex("1.625*2^-130", "single"), "ghost");
    ui.button(player, "平手取偶", ex("16777217", "single"), "ghost");
    ui.button(player, "溢位", ex("1e39", "single"), "ghost");
    ui.button(player, "半精度 −5", ex("-5", "half"), "ghost");
    ui.button(player, "雙精度 0.1", ex("0.1", "double"), "ghost");
    ui.button(player, "解碼 −0.875", ex("0b1 01111110 11", "single"), "ghost");
    ui.button(player, "最小 denormal", ex("0x00000001", "single"), "ghost");
    ui.button(player, "−0", ex("-0", "single"), "ghost");
    ui.button(player, "∞", ex("inf", "single"), "ghost");
    ui.button(player, "NaN", ex("0x7FC00000", "single"), "ghost");
    inp.addEventListener("keydown", (e) => e.key === "Enter" && go());

    inp.value = "-13.25";
    const demo = build(inp.value).frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：把 −13.25 存成單精度。也可以自己輸入十進位（0.1、1e-40、1.625*2^-130、inf、-0），或輸入 0x／0b 開頭的位元看解碼；「格式」按鈕切換半／單／雙精度。";
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫二：浮點加法
  // =================================================================
  const AW = 800;
  function addGeom(F) {
    const P = F.fb > 12 ? 22 : 34;
    const L = 1 + (F.fb + 1) + 3;
    const XS = 136;
    const colX = (c) => XS + c * P + P / 2 + (c >= 2 ? 10 : 0) + (c >= F.fb + 2 ? 12 : 0);
    return { P, L, colX, H: 392 };
  }
  // cells：長度 L 的陣列 { id, v }；第 0 欄是進位、第 1 欄是隱藏位、最後 3 欄是 G R S
  function cellsFromSig(prefix, m, F) {
    const L = F.fb + 5, out = [];
    for (let c = 0; c < L; c++) {
      const bitPos = L - 1 - c;                    // m 的第幾位（m 已經左移 3）
      out.push({ id: `${prefix}${c}`, v: Math.floor(m / 2 ** bitPos) % 2 });
    }
    return out;
  }
  const cellsVal = (cells) => cells.reduce((a, c) => a * 2 + c.v, 0);
  let uid = 0;
  function shiftRight(cells, k, prefix) {          // 右移 k 位，掉出去的 OR 進 S
    let c = cells.slice();
    const dead = [];
    for (let i = 0; i < k; i++) {
      const L = c.length, s = c[L - 1], rr = c[L - 2];
      const ns = { id: rr.id, v: rr.v | s.v };
      dead.push(s.id);
      c = [{ id: `${prefix}n${uid++}`, v: 0 }].concat(c.slice(0, L - 2), [ns]);
    }
    return { cells: c, dead };
  }
  function shiftLeft(cells, k, prefix) {
    let c = cells.slice();
    for (let i = 0; i < k; i++) c = c.slice(1).concat([{ id: `${prefix}n${uid++}`, v: 0 }]);
    return c;
  }

  function addFrames(pa, pb, F) {
    const r = new Recorder();
    const G = addGeom(F), L = G.L;
    const fbB = B(F.fb);
    const enc = (p) => encodeExact(p.sign, p.n, p.d, F);
    const oa = enc(pa), ob = enc(pb);
    const sp = (o) => {
      const t = splitBits(o.bits, F);
      const e = t.e === 0n ? 1 : Number(t.e);
      return { s: t.s, e, m: Number(t.sig || 0n) * 8, kind: t.kind, bits: o.bits };
    };
    let A = sp(oa), Bv = sp(ob);
    const name = (p) => minus(p.text);
    const rows = {};                                 // A、B、R 三列
    const notes = [];
    let res = "", resCls = "strong", grs = null;
    const rowY = { A: 96, B: 146, R: 210 };
    const rowState = { A: "default", B: "default", R: "default" };
    const expLabel = (x) => `（${x.s ? "−" : "+"}）× ${p2(x.e - F.bias)}`;
    const rowLbl = {};
    function frame(cap, line) {
      const nodes = [], labels = [];
      labels.push({ id: "ttl", x: AW / 2, y: 18, text: `浮點加法（${F.name}，significand ${F.fb + 1} 位 + G R S）`, cls: "strong" });
      labels.push({ id: "hc", x: G.colX(0), y: 56, text: "c" });
      labels.push({ id: "hh", x: G.colX(1), y: 56, text: "1" });
      labels.push({ id: "hf", x: (G.colX(2) + G.colX(F.fb + 1)) / 2, y: 56, text: `fraction（${F.fb} 位）` });
      ["G", "R", "S"].forEach((t, i) => labels.push({ id: "h" + t, x: G.colX(F.fb + 2 + i), y: 56, text: t, cls: "strong" }));
      Object.keys(rows).forEach((k) => {
        const cells = rows[k];
        labels.push({ id: "rl" + k, x: 20, y: rowY[k], text: rowLbl[k], anchor: "start", cls: "strong" });
        labels.push({ id: "pt" + k, x: G.colX(1) + G.P / 2 + 5, y: rowY[k] + 6, text: ".", cls: "strong" });
        cells.forEach((c, i) => {
          const isG = i >= L - 3;
          let st = rowState[k];
          if (grs && k === "R" && isG) st = "active";
          if (i === 0 && c.v === 0 && k !== "R") st = "muted";
          nodes.push({ id: c.id, shape: "box", x: G.colX(i), y: rowY[k], w: G.P - 3, h: 28, label: String(c.v), state: isG && st === "default" ? "muted" : st });
        });
      });
      if (res) labels.push({ id: "res", x: AW / 2, y: 256, text: res, cls: resCls });
      notes.forEach((n, i) => labels.push({ id: "n" + i, x: 20, y: 290 + i * 24, text: n.t, anchor: "start", cls: n.c || "" }));
      r.push({ nodes, labels, edges: [], caption: cap, line });
    }
    // 0. 兩個數拆成 sign、指數、significand
    rows.A = cellsFromSig("a", A.m, F); rows.B = cellsFromSig("b", Bv.m, F);
    rowLbl.A = "A " + expLabel(A); rowLbl.B = "B " + expLabel(Bv);
    const rounded = (o, p, nm) => {
      const [en, ed] = mulPow2(o.sig || 0n, 1n, o.k || 0);
      return en * p.d !== p.n * ed ? `${nm} = ${name(p)} 不能精確表示，先捨入成 ${valueText(o.sig, o.k, p.sign, F).text}` : null;
    };
    const ra = rounded(oa, pa, "A"), rb = rounded(ob, pb, "B");
    notes.push({ t: `A = ${name(pa)}，B = ${name(pb)}：補回隱藏位（denormal 補 0），後面多留 G、R、S 三位` });
    if (ra) notes.push({ t: ra, c: "warn" });
    if (rb) notes.push({ t: rb, c: "warn" });
    frame(`把兩個數拆成 sign、指數、significand（補回隱藏的 1）。A = ${esc(name(pa))}、B = ${esc(name(pb))}。significand 後面多留 <b>G、R、S</b> 三位，對齊時移出去的位元先存在這裡，最後才捨入。`, lnA("if (ea) ma |= hidden;"));
    // 1. 讓 A 是絕對值較大的
    if (A.e < Bv.e || (A.e === Bv.e && A.m < Bv.m)) {
      [A, Bv] = [Bv, A];
      [rows.A, rows.B] = [rows.B, rows.A];
      rowLbl.A = "A " + expLabel(A); rowLbl.B = "B " + expLabel(Bv);
      notes.length = 0; notes.push({ t: "交換：讓上面那列是絕對值較大的數，結果的 sign 跟它一樣" });
      frame("B 的絕對值比 A 大，先<b>交換</b>，讓上面是較大的那個：對齊時永遠移動較小的那個，結果的 sign 也取較大者。", lnA("if (ea < eb || (ea == eb && ma < mb))"));
    }
    // 2. 對齊
    const d = A.e - Bv.e;
    notes.length = 0;
    if (d === 0) {
      notes.push({ t: "兩個指數相同，不用對齊" });
      frame("兩個數的指數相同，小數點已經對齊，<b>不用移位</b>。", lnA("int d = ea - eb;"));
    } else {
      rowState.B = "active";
      const sr = shiftRight(rows.B, Math.min(d, L), "b");
      rows.B = sr.cells;
      if (d > L) rows.B[L - 1].v = Bv.m ? 1 : 0;
      Bv.m = cellsVal(rows.B); Bv.e = A.e;
      rowLbl.B = "B " + expLabel(Bv);
      notes.push({ t: `指數差 d = ${minus(A.e - F.bias)} − (${minus(A.e - d - F.bias)}) = ${d}：B 的 significand 右移 ${d} 位，指數變成 ${minus(A.e - F.bias)}` });
      notes.push({ t: d > 2 ? `移出 R 之後的位元全部 OR 進 S（sticky），S = ${rows.B[L - 1].v}` : "移出去的位元進到 G、R" });
      frame(`<b>對齊</b>：指數差 ${d}，把指數<b>較小</b>的 B 右移 ${d} 位（指數 +${d}）。移小的只會丟掉最低位、影響很小；如果反過來把大的左移，最高位會被擠出去，錯得很嚴重。${d > F.fb + 3 ? " 差太多，B 整個移出去，只剩 sticky。" : ""}`, d > F.fb + 3 ? lnA("if (d > fb + 3) mb = (mb != 0);") : lnA("else if (d > 0) mb = (mb >> d)"));
      rowState.B = "default";
    }
    // 3. 相加或相減
    const same = A.s === Bv.s;
    let m = same ? A.m + Bv.m : A.m - Bv.m;
    let e = A.e;
    rows.R = cellsFromSig("r", m, F);
    rowState.R = "new";
    rowLbl.R = `和（${A.s ? "−" : "+"}）× ${p2(e - F.bias)}`;
    notes.length = 0;
    notes.push({ t: same ? "同號：significand 直接相加，sign 不變" : "異號：大的減小的，sign 取絕對值較大的那個" });
    frame(same ? "<b>相加</b>：兩數同號，significand 直接相加（G、R、S 也一起加）。" : "<b>相減</b>：兩數異號，用大的 significand 減小的，結果的 sign 跟著較大的數。", lnA("uint64_t m = (sa == sb) ? ma + mb : ma - mb;"));
    if (m === 0) {
      rowState.R = "found";
      const negZero = A.s === 1 && Bv.s === 1;
      res = negZero ? "結果 = −0（0x" + hexOf(F, B(1) << B(F.eb + F.fb)) + "）" : "結果 = +0（0x" + hexOf(F, 0n) + "）";
      notes.push(negZero ? { t: "兩個 −0 相加，結果是 −0", c: "ok" } : { t: "x + (−x) 在 round to nearest 下是 +0", c: "ok" });
      frame(negZero ? "兩個 −0 相加，結果是 <b>−0</b>。" : "significand 相減得到 0：結果是 <b>+0</b>（只有兩個 −0 相加才得到 −0）。", lnA("if (m == 0) return (sa & sb) << sh;"));
      return r.frames;
    }
    // 4. 正規化
    rowState.R = "active";
    notes.length = 0;
    if (m >= 2 ** (F.fb + 4)) {
      const sr = shiftRight(rows.R, 1, "r");
      rows.R = sr.cells; e++; m = cellsVal(rows.R);
      rowLbl.R = `和（${A.s ? "−" : "+"}）× ${p2(e - F.bias)}`;
      notes.push({ t: `相加進位成 1x.xxx：右移 1 位、指數 +1 → ${p2(e - F.bias)}` });
      frame("<b>正規化</b>：相加進位，整數部分變成 1x，significand 右移 1 位、指數 +1。最低位一樣 OR 進 sticky。", lnA("if (m >> (fb + 4))"));
    } else {
      let k = 0;
      while (m < 2 ** (F.fb + 3) && e > 1) { m *= 2; e--; k++; }
      if (k > 0) {
        rows.R = shiftLeft(rows.R, k, "r");
        rowLbl.R = `和（${A.s ? "−" : "+"}）× ${p2(e - F.bias)}`;
        const den = m < 2 ** (F.fb + 3);
        notes.push({ t: `開頭有 ${k} 個 0：左移 ${k} 位、指數 −${k} → ${p2(e - F.bias)}` });
        if (den) notes.push({ t: `指數已到最小值 ${minus(F.emin)}，不能再左移 → 結果是 denormal`, c: "warn" });
        frame(`<b>正規化</b>：相減後開頭出現 ${k} 個 0（大量抵消），significand 左移 ${k} 位、指數 −${k}${den ? "，但指數到 " + F.emin + " 就停，結果是 denormal" : ""}。`, lnA("while (!(m >> (fb + 3)) && e > 1)"));
      } else {
        notes.push({ t: "已經是 1.xxx 的形式，不用移位" });
        frame("<b>正規化</b>：結果已經是 1.xxx，不用移位。", lnA("while (!(m >> (fb + 3)) && e > 1)"));
      }
    }
    // 5. 捨入
    const g = rows.R[L - 3].v, rr = rows.R[L - 2].v, s = rows.R[L - 1].v, lsb = rows.R[L - 4].v;
    const up = g === 1 && (rr === 1 || s === 1 || lsb === 1);
    grs = true;
    rowState.R = "default";
    notes.length = 0;
    notes.push({ t: `G R S = ${g} ${rr} ${s}，最後一位（LSB）= ${lsb}` });
    let why;
    if (!g && !rr && !s) why = "G = R = S = 0：沒有東西被捨掉，結果精確。";
    else if (!g) why = "G = 0：捨掉的部分不到半個 ulp → 捨去。";
    else if (rr || s) why = "G = 1 且 R、S 有 1：超過半個 ulp → 進位。";
    else why = `G = 1、R = S = 0：剛好一半（平手）→ round to nearest even，LSB = ${lsb}，${lsb ? "奇數要進位成偶數" : "已是偶數，捨去"}。`;
    notes.push({ t: why.replace(/<[^>]+>/g, ""), c: up ? "warn" : "" });
    frame(`<b>捨入</b>：看 G、R、S。${why}`, lnA("if (g && (r || s || (sig & 1))) sig++;"));
    let sig = Math.floor(m / 8) + (up ? 1 : 0);
    let carry = false;
    if (sig >= 2 ** (F.fb + 1)) { sig /= 2; e++; carry = true; }
    grs = false;
    rows.R = cellsFromSig("r", sig * 8, F).map((c, i) => ({ id: rows.R[i].id, v: c.v }));
    if (up || carry) {
      notes.push({ t: carry ? `進位成 10.000… → 再右移 1 位、指數 +1` : "最後一位 + 1，G R S 清掉", c: "warn" });
      rowLbl.R = `和（${A.s ? "−" : "+"}）× ${p2(e - F.bias)}`;
      frame(carry ? "捨入進位一路傳到最前面，變成 10.000…，<b>再正規化一次</b>（右移 1、指數 +1）。" : "進位：最後一位 + 1，G、R、S 用完就丟掉。", carry ? lnA("if (sig >> (fb + 1))") : lnA("if (g && (r || s || (sig & 1))) sig++;"));
    }
    // 6. 溢位與結果
    const all1 = (1 << F.eb) - 1;
    rowState.R = "found";
    notes.length = 0;
    let bits;
    if (e >= all1) {
      rowState.R = "removed";
      bits = (B(A.s) << B(F.eb + F.fb)) | (B(all1) << fbB);
      res = `結果 = ${A.s ? "−" : "+"}∞（溢位）`; resCls = "warn";
      notes.push({ t: `指數 ${e - F.bias} 超過最大值 ${F.bias} → 溢位成 ∞`, c: "warn" });
      frame(`${iconHTML("alert")} 指數超過最大值 ${F.bias}，<b>溢位</b>，結果是 ${A.s ? "−" : "+"}∞。`, lnA("if (e >= (int)expAll1)"));
      return r.frames;
    }
    const expField = sig >= 2 ** F.fb ? e : 0;
    bits = (B(A.s) << B(F.eb + F.fb)) | (B(expField) << fbB) | (B(sig) & ((1n << fbB) - 1n));
    const k = (expField ? e : 1) - F.bias - F.fb;
    const vt = valueText(B(sig), k, A.s, F);
    // 精確和
    const ra2 = (p) => [p.sign ? -p.n : p.n, p.d];
    const [an, ad] = ra2({ sign: oa.sign, n: (oa.sig || 0n) << B(Math.max(0, oa.k || 0)), d: 1n << B(Math.max(0, -(oa.k || 0))) });
    const [bn, bd] = ra2({ sign: ob.sign, n: (ob.sig || 0n) << B(Math.max(0, ob.k || 0)), d: 1n << B(Math.max(0, -(ob.k || 0))) });
    const exN = an * bd + bn * ad, exD = ad * bd;
    const [rn0, rd] = mulPow2(B(sig), 1n, k);
    const rn = A.s ? -rn0 : rn0;
    const diff = rn * exD - exN * rd;
    const exText = (() => { const neg = exN < 0n; const nn = neg ? -exN : exN; const kk = -(bitlen(exD) - 1); const t = exactDec(nn, kk, 30); return t !== null ? (neg ? "−" : "") + t : "≈ " + approx(ratToNum(exN, exD), F.digits + 2); })();
    res = `結果${eq(vt.text)}（0x${hexOf(F, bits)}）`;
    notes.push({ t: `兩數（${F.name}）的精確和${eq(exText)}` });
    notes.push(diff === 0n ? { t: "結果剛好等於精確和，沒有捨入誤差", c: "ok" } : { t: `捨入誤差 ≈ ${approx(Math.abs(ratToNum(diff, exD * rd)), 3)}`, c: "warn" });
    if (!expField) notes.push({ t: "結果沒有隱藏位 → denormal", c: "warn" });
    frame(`完成：A + B${eq(vt.text)}（0x${hexOf(F, bits)}）${diff === 0n ? "，沒有誤差。" : "，和精確和有捨入誤差。"}`, lnA("return sa << sh | expField << fb | (sig & (hidden - 1));"));
    return r.frames;
  }

  register("ieee754-add", function (root) {
    let F = FMTS.single;
    const player = new Player(root, {
      title: "Floating-Point Addition 浮點加法",
      width: AW, height: addGeom(F).H, wide: true,
      code: CODE_ADD,
      legend: [["active", "正在移動／G R S"], ["new", "相加結果"], ["found", "完成"], ["muted", "G R S／空的進位位"], ["removed", "溢位"]],
    });
    const ia = ui.input(player, { placeholder: "A", value: "", width: 110 });
    const ib = ui.input(player, { placeholder: "B", value: "", width: 110 });
    ia.title = "A（十進位）"; ib.title = "B（十進位，減法就輸入負數）";
    const fmtBtn = ui.button(player, "格式：單精度", () => {
      F = F === FMTS.single ? FMTS.half : FMTS.single;
      fmtBtn.textContent = "格式：" + F.name;
      go();
    }, "ghost");
    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    function build() {
      const ps = [];
      for (const [el, nm] of [[ia, "A"], [ib, "B"]]) {
        const p = parseValue(el.value, F, false);
        if (p.err) return { el, err: `${nm}：${p.err}` };
        if (p.kind !== "num") return { el, err: `${nm}：本動畫只做有限數的加法；∞、NaN 的運算規則見上面的表格。` };
        const o = encodeExact(p.sign, p.n, p.d, F);
        if (o.overflow) return { el, err: `${nm} = ${esc(p.text)} 超出${F.name}的範圍（會變成 ∞），請輸入小一點的數。` };
        ps.push(p);
      }
      return { frames: addFrames(ps[0], ps[1], F) };
    }
    function go() {
      player.resize(AW, addGeom(F).H);
      const b = build();
      if (b.err) {
        flash(b.el);
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${b.err}`, line: null }], { autoplay: false });
        return;
      }
      player.load(b.frames);
    }
    ui.button(player, "相加", go);
    const ex = (a, b, fk) => () => { ia.value = a; ib.value = b; F = FMTS[fk]; fmtBtn.textContent = "格式：" + F.name; go(); };
    ui.button(player, "0.5 + (−0.4375)", ex("0.5", "-0.4375", "single"), "ghost");
    ui.button(player, "進位：1.75 + 1.75", ex("1.75", "1.75", "single"), "ghost");
    ui.button(player, "平手：2²⁴ + 1", ex("16777216", "1", "single"), "ghost");
    ui.button(player, "平手：2²⁴ + 3", ex("16777216", "3", "single"), "ghost");
    ui.button(player, "被吃掉：1e8 + 1", ex("1e8", "1", "single"), "ghost");
    ui.button(player, "抵消：1 − 0.99999994", ex("1", "-0.99999994", "single"), "ghost");
    ui.button(player, "溢位", ex("3.4e38", "3.4e38", "single"), "ghost");
    ui.button(player, "半精度 2048 + 1", ex("2048", "1", "half"), "ghost");
    [ia, ib].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    ia.value = "0.5"; ib.value = "-0.4375";
    const demo = build().frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：0.5 + (−0.4375)。輸入 A、B（十進位，減法輸入負數）後按「相加」；「格式」切換單／半精度。看 B 的位元怎麼右移對齊、G R S 怎麼決定捨入。";
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 靜態圖
  // =================================================================
  figure("ieee754-layout", () => {
    const nodes = [], labels = [];
    const rowsDef = [
      ["單精度 32 位元", 74, [["sign", 1, "compare"], ["exponent", 8, "active"], ["fraction", 23, "visited"]], 32, "bias = 127", 18],
      ["雙精度 64 位元", 178, [["sign", 1, "compare"], ["exponent", 11, "active"], ["fraction", 52, "visited"]], 64, "bias = 1023", 9],
    ];
    rowsDef.forEach(([title, y, fs, total, bias, p]) => {
      labels.push({ id: "t" + y, x: 24, y: y - 40, text: title + "（" + bias + "）", anchor: "start", cls: "strong" });
      let x = 160, hi = total - 1;
      fs.forEach(([nm, n, st]) => {
        const w = Math.max(n * p, 30);
        nodes.push({ id: nm + y, shape: "box", x: x + w / 2, y, w: w - 3, h: 34, label: nm === "sign" ? "s" : nm, state: st, sub: n === 1 ? String(hi) : `${hi}…${hi - n + 1}（${n}）` });
        x += w; hi -= n;
      });
    });
    labels.push({ id: "f1", x: 24, y: 252, text: "normal（exponent 1～最大−1）：值 = (−1)ˢ × 1.fraction × 2^(exponent − bias)", anchor: "start" });
    labels.push({ id: "f2", x: 24, y: 278, text: "denormal（exponent 全 0）：值 = (−1)ˢ × 0.fraction × 2^(1 − bias)", anchor: "start" });
    return { width: 760, height: 296, nodes, labels };
  });

  figure("ieee754-number-line", () => {
    // 玩具格式：1 sign、3 exponent（bias 3）、2 fraction；畫 0～2
    const nodes = [], labels = [];
    const X = (v) => 40 + v * 340, Y = 116;
    const vals = [];
    for (let f = 0; f < 4; f++) vals.push({ v: f / 16, kind: f ? "den" : "zero" });
    for (let e = 1; e <= 3; e++) for (let f = 0; f < 4; f++) vals.push({ v: (1 + f / 4) * 2 ** (e - 3), kind: "norm" });
    vals.push({ v: 2, kind: "norm" });
    const st = { zero: "found", den: "active", norm: "compare" };
    vals.forEach((o, i) => nodes.push({ id: "v" + i, shape: "circle", r: 6, x: X(o.v), y: Y, state: st[o.kind], label: "" }));
    [0, 0.25, 0.5, 1, 2].forEach((v) => labels.push({ id: "t" + v, x: X(v), y: 146, text: String(v) }));
    const seg = [["denormal", 0, 0.1875, "間距 1/16"], ["2⁻² 區間", 0.25, 0.4375, "間距 1/16"], ["2⁻¹ 區間", 0.5, 0.875, "間距 1/8"], ["2⁰ 區間", 1, 1.75, "間距 1/4"]];
    seg.forEach(([t, lo, hi, g], i) => {
      labels.push({ id: "s" + i, x: (X(lo) + X(hi)) / 2, y: 82, text: t, cls: "strong" });
      labels.push({ id: "g" + i, x: (X(lo) + X(hi)) / 2, y: 58, text: g });
    });
    labels.push({ id: "n1", x: 24, y: 188, text: "玩具格式：1 位 sign、3 位 exponent（bias 3）、2 位 fraction，只畫 0～2 的正數", anchor: "start" });
    labels.push({ id: "n2", x: 24, y: 214, text: "每往右一個 2 的次方區間，個數一樣（4 個）、間距加倍：相對精度固定，絕對誤差隨大小變大", anchor: "start" });
    labels.push({ id: "n3", x: 24, y: 240, text: "denormal 把 0 到最小 normal（1/4）之間等距補滿，間距和第一個 normal 區間相同", anchor: "start" });
    return { width: 760, height: 258, nodes, labels };
  });

  figure("ieee754-rounding", () => {
    const nodes = [], labels = [];
    const X = (v) => 80 + v * 600;          // 兩個相鄰可表示數 a（偶）、b（奇）之間
    nodes.push({ id: "a", shape: "box", x: X(0), y: 92, w: 92, h: 32, label: "…1010", state: "found", sub: "LSB 0（偶）" });
    nodes.push({ id: "b", shape: "box", x: X(1), y: 92, w: 92, h: 32, label: "…1011", state: "compare", sub: "LSB 1（奇）" });
    nodes.push({ id: "m", shape: "circle", r: 6, x: X(0.5), y: 92, state: "active", label: "" });
    nodes.push({ id: "p1", shape: "circle", r: 5, x: X(0.25), y: 92, state: "default", label: "" });
    nodes.push({ id: "p2", shape: "circle", r: 5, x: X(0.75), y: 92, state: "default", label: "" });
    labels.push({ id: "t", x: 24, y: 22, text: "被捨掉的部分落在哪裡：G R S 決定往哪邊捨", anchor: "start", cls: "strong" });
    labels.push({ id: "l1", x: X(0.25), y: 62, text: "G = 0 → 捨去" });
    labels.push({ id: "l2", x: X(0.5), y: 140, text: "G=1, R=S=0：正中間", cls: "strong" });
    labels.push({ id: "l2b", x: X(0.5), y: 164, text: "平手 → 取 LSB 為偶數的那個" });
    labels.push({ id: "l3", x: X(0.75), y: 62, text: "G = 1 且 R|S = 1 → 進位" });
    labels.push({ id: "e1", x: 24, y: 206, text: "例：…1010 | 100 → 平手，留 …1010（已是偶數）；…1011 | 100 → 平手，進位成 …1100", anchor: "start" });
    labels.push({ id: "e2", x: 24, y: 232, text: "長期來看進位、捨去各一半，不會像「平手一律進位」那樣累積往上偏的誤差", anchor: "start" });
    return { width: 760, height: 250, nodes, labels };
  });
})();
