/* =====================================================================
   Systems of Linear Differential Equations（線性微分方程組）主題的視覺化
   - lde-solve : 輸入 2×2 整數矩陣 A 與初值 x(0)，逐步：特徵值（分三種情況）→ 特徵向量 →
                 一般解 → 用初值解係數 → x(t) → 原點的類型與穩定性 → 相平面軌跡
                 （特徵值、係數是有理數時精確顯示；軌跡用 e<sup>At</sup> 的封閉式數值計算）
   - 靜態圖：耦合的兩個水槽、解耦示意、六種相平面、trace–det 分類圖、連續 vs 離散的穩定區
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/linear-algebra/linear-differential-equations.c 原封不動取出
  const CODE = /*CODE-BEGIN*/[
    "Eig eigen2(long long A[2][2]) {",
    "  Eig e;",
    "  e.tr = A[0][0] + A[1][1];",
    "  e.det = A[0][0] * A[1][1] - A[0][1] * A[1][0];",
    "  e.disc = e.tr * e.tr - 4 * e.det;            /* 判別式決定是哪一種情況 */",
    "  e.l1 = e.l2 = 0;",
    "  if (e.disc > 0) {",
    "    long long s = isqrtll(e.disc);",
    "    if (s * s == e.disc) { e.kind = 0; e.l1 = (e.tr + s) / 2; e.l2 = (e.tr - s) / 2; }   /* 整數矩陣的有理特徵值一定是整數 */",
    "    else e.kind = 1;                           /* λ = (tr ± √disc)/2 是無理數 */",
    "  } else if (e.disc == 0) {",
    "    e.kind = 2; e.l1 = e.l2 = e.tr / 2;        /* disc = 0 ⇒ tr² = 4det，tr 是偶數 */",
    "  } else e.kind = 3;                           /* λ = α ± βi，α = tr/2，β = √(−disc)/2 */",
    "  return e;",
    "}",
    "",
    "void eigvec2(long long A[2][2], long long lam, long long v[2]) {   /* 解 (A − λI)v = 0，λ 是整數特徵值 */",
    "  long long a = A[0][0] - lam, b = A[0][1], c = A[1][0], d = A[1][1] - lam;",
    "  if (a != 0 || b != 0) { v[0] = b; v[1] = -a; }   /* 第 1 列 (a, b) 不全為 0：取 v = (b, −a)，a·b + b·(−a) = 0 */",
    "  else if (c != 0 || d != 0) { v[0] = d; v[1] = -c; }   /* 第 1 列全 0：改用第 2 列 */",
    "  else { v[0] = 1; v[1] = 0; }                 /* A − λI = 0：每個方向都是特徵向量 */",
    "  long long g = gcdll(v[0], v[1]);",
    "  v[0] /= g; v[1] /= g;",
    "  if (v[0] < 0 || (v[0] == 0 && v[1] < 0)) { v[0] = -v[0]; v[1] = -v[1]; }   /* 約分並讓第一個非零分量為正 */",
    "}",
    "",
    "int solveCoef(long long v1[2], long long v2[2], long long x0[2], Frac c[2]) {   /* 解 c₁v₁ + c₂v₂ = x(0)（Cramer） */",
    "  long long D = v1[0] * v2[1] - v2[0] * v1[1]; /* det P，P = [v₁ v₂] */",
    "  if (D == 0) return 0;                        /* v₁、v₂ 平行：特徵向量不夠，不能這樣寫 */",
    "  c[0] = frac(x0[0] * v2[1] - v2[0] * x0[1], D);",
    "  c[1] = frac(v1[0] * x0[1] - x0[0] * v1[1], D);",
    "  return 1;                                    /* x(t) = c₁e^{λ₁t}v₁ + c₂e^{λ₂t}v₂ */",
    "}",
    "",
    "void repeatedCoef(long long A[2][2], long long lam, long long x0[2], long long w[2]) {   /* 重根：x(t) = e^{λt}(x₀ + t·w) */",
    "  w[0] = (A[0][0] - lam) * x0[0] + A[0][1] * x0[1];   /* w = (A − λI)x₀：由 x′(0) = Ax₀ = λx₀ + w 得到 */",
    "  w[1] = A[1][0] * x0[0] + (A[1][1] - lam) * x0[1];",
    "}",
    "",
    "void complexCoef(long long A[2][2], long long x0[2], Frac w[2]) {   /* 複數根：x(t) = e^{αt}[cos βt·x₀ + (sin βt / β)·w] */",
    "  Frac al = frac(A[0][0] + A[1][1], 2);        /* α = tr/2 */",
    "  Frac x = frac(x0[0], 1), y = frac(x0[1], 1);",
    "  w[0] = fadd(fmul(fsub(frac(A[0][0], 1), al), x), fmul(frac(A[0][1], 1), y));   /* w = (A − αI)x₀：由 x′(0) = Ax₀ = αx₀ + w 得到 */",
    "  w[1] = fadd(fmul(frac(A[1][0], 1), x), fmul(fsub(frac(A[1][1], 1), al), y));",
    "}",
    "",
    "const char *phaseType(Eig e) {                 /* 原點（平衡點）的類型與穩定性 */",
    "  if (e.det < 0) return \"鞍點（不穩定）\";      /* det = λ₁λ₂ < 0：一正一負的實特徵值 */",
    "  if (e.det == 0) return \"退化：有特徵值 0，一整條直線都是平衡點\";",
    "  if (e.disc < 0) {                            /* 複數根：繞著原點轉 */",
    "    if (e.tr < 0) return \"穩定螺旋（漸近穩定）\";",
    "    if (e.tr > 0) return \"不穩定螺旋\";",
    "    return \"中心（有界，但不趨近 0）\";          /* 純虛數特徵值：週期解 */",
    "  }",
    "  if (e.disc == 0) return e.tr < 0 ? \"穩定的重根節點（漸近穩定）\" : \"不穩定的重根節點\";",
    "  if (e.tr < 0) return \"穩定節點（漸近穩定）\"; /* 兩個實根都 < 0 */",
    "  return \"不穩定節點\";                         /* 兩個實根都 > 0 */",
    "}"
  ]/*CODE-END*/;
  const at = (s) => { const k = CODE.findIndex((l) => l.includes(s)); return k < 0 ? null : k + 1; };
  const LN = {
    eig: [at("e.tr = A[0][0] + A[1][1];"), at("e.det = A[0][0] * A[1][1]"), at("e.disc = e.tr * e.tr - 4 * e.det;")],
    real: [at("if (e.disc > 0) {"), at("if (s * s == e.disc) { e.kind = 0;")],
    irr: [at("if (e.disc > 0) {"), at("else e.kind = 1;")],
    rep: [at("} else if (e.disc == 0) {"), at("e.kind = 2; e.l1 = e.l2 = e.tr / 2;")],
    cpx: at("} else e.kind = 3;"),
    vec: [at("long long a = A[0][0] - lam"), at("if (a != 0 || b != 0) { v[0] = b;")],
    vec2: [at("long long a = A[0][0] - lam"), at("else if (c != 0 || d != 0)")],
    vecAll: at("else { v[0] = 1; v[1] = 0; }"),
    vnorm: [at("long long g = gcdll(v[0], v[1]);"), at("if (v[0] < 0 ||")],
    general: at("x(t) = c₁e^{λ₁t}v₁"),
    cramer: [at("long long D = v1[0] * v2[1]"), at("c[0] = frac(x0[0] * v2[1]"), at("c[1] = frac(v1[0] * x0[1]")],
    repW: [at("void repeatedCoef("), at("w[0] = (A[0][0] - lam) * x0[0]"), at("w[1] = A[1][0] * x0[0] + (A[1][1] - lam)")],
    cpxW: [at("void complexCoef("), at("Frac al = frac(A[0][0] + A[1][1], 2);"), at("w[0] = fadd(fmul(fsub(frac(A[0][0], 1), al), x)"), at("w[1] = fadd(fmul(frac(A[1][0], 1), x)")],
    saddle: at("if (e.det < 0) return"),
    zero: at("if (e.det == 0) return"),
    spS: [at("if (e.disc < 0) {"), at("if (e.tr < 0) return \"穩定螺旋")],
    spU: [at("if (e.disc < 0) {"), at("if (e.tr > 0) return \"不穩定螺旋")],
    center: [at("if (e.disc < 0) {"), at("return \"中心")],
    repNode: at("if (e.disc == 0) return e.tr < 0"),
    nodeS: at("if (e.tr < 0) return \"穩定節點"),
    nodeU: at("return \"不穩定節點\";"),
  };

  // ---------- 分數（精確計算）----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const F = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
  const S = (x) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const fv = (x) => x.n / x.d;
  const N = (v) => { if (Math.abs(v) < 5e-4) return "0"; return (+v.toFixed(3)).toString().replace("-", "−"); };
  const isqrt = (x) => { let r = Math.floor(Math.sqrt(x)); while (r * r > x) r--; while ((r + 1) * (r + 1) <= x) r++; return r; };
  const ssign = (v) => String(v).replace("-", "−");

  // √m 化簡成 s√r（r 不含平方因子）
  function surd(m) {
    let s = 1, r = m;
    for (let k = 2; k * k <= r; k++) while (r % (k * k) === 0) { r /= k * k; s *= k; }
    return { s, r };
  }
  // (p ± s√r)/q 的文字
  function surdText(p, s, r, q, pm) {
    const g = gcd(gcd(p, s), q);
    p /= g; s /= g; q /= g;
    const rt = (s === 1 ? "" : s) + "√" + r;
    if (q === 1) return p === 0 ? pm + rt : ssign(p) + " " + pm + " " + rt;
    return p === 0 ? pm + rt + "/" + q : "(" + ssign(p) + " " + pm + " " + rt + ")/" + q;
  }

  // ---------- 文字：上標、指數、向量 ----------
  const SUPM = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "−": "⁻", "t": "ᵗ" };
  const sup = (s) => ([...s].every((c) => SUPM[c]) ? [...s].map((c) => SUPM[c]).join("") : "^(" + s + ")");
  // e<sup>λt</sup>，λ 是分數
  function ex(l) {
    if (l.n === 0) return "";
    if (l.d === 1) return "e" + sup(l.n === 1 ? "t" : l.n === -1 ? "−t" : ssign(l.n) + "t");
    return "e^(" + (l.n === 1 ? "" : l.n === -1 ? "−" : ssign(l.n)) + "t/" + l.d + ")";
  }
  // caption 用的 HTML 版 e^{λt}
  function exH(l) {
    if (l.n === 0) return "1";
    const k = l.n === 1 ? "" : l.n === -1 ? "−" : ssign(l.n);
    return "e<sup>" + k + "t" + (l.d === 1 ? "" : "/" + l.d) + "</sup>";
  }
  // A − λI 的寫法：λ = 3 → A − 3I，λ = −1 → A + I
  const shiftI = (l) => (l === 0 ? "A" : l === 1 ? "A − I" : l === -1 ? "A + I" : l > 0 ? `A − ${l}I` : `A + ${-l}I`);
  const vecF = (v) => "(" + v.map(S).join(", ") + ")";
  const vecI = (v) => "(" + v.map(ssign).join(", ") + ")";
  const vecN = (v) => "(" + v.map(N).join(", ") + ")";
  // 係數 c 乘上一個「項」：c = 1 不寫、c = −1 寫 −
  function cterm(c, body, first) {
    if (c.n === 0) return "";
    const ab = F(Math.abs(c.n), c.d);
    const k = body === "" ? S(ab) : (ab.n === 1 && ab.d === 1 ? "" : ab.d === 1 ? S(ab) : "(" + S(ab) + ")") + body;   // 分數係數加括號：(3/5)e⁵ᵗ
    if (first) return (c.n < 0 ? "−" : "") + k;
    return (c.n < 0 ? " − " : " + ") + k;
  }
  // 一次式 p + q·t
  function linT(p, q) {
    let s = p === 0 ? "" : ssign(p);
    if (q !== 0) {
      const qt = (Math.abs(q) === 1 ? "" : Math.abs(q)) + "t";
      s += s === "" ? (q < 0 ? "−" : "") + qt : (q < 0 ? " − " : " + ") + qt;
    }
    return s || "0";
  }
  // βt（β 是有理數 p/q 或 s√r/q）
  function betaT(B) {
    if (B.r === 1) { const b = F(B.s, B.q); return b.d === 1 ? (b.n === 1 ? "t" : b.n + "t") : "(" + (b.n === 1 ? "" : b.n) + "t/" + b.d + ")"; }
    const g = gcd(B.s, B.q), s = B.s / g, q = B.q / g;
    return "(" + (s === 1 ? "" : s) + "√" + B.r + (q === 1 ? "t" : "t/" + q) + ")";
  }

  // ---------- e<sup>At</sup>：和 .c 的 expAt() 相同的封閉式 ----------
  function expAt(A, t) {
    const al = (A[0][0] + A[1][1]) / 2;
    const dl = (A[0][0] - al) * (A[0][0] - al) + A[0][1] * A[1][0];
    let f, g;
    if (dl > 1e-12) { const m = Math.sqrt(dl); f = Math.cosh(m * t); g = Math.sinh(m * t) / m; }
    else if (dl < -1e-12) { const m = Math.sqrt(-dl); f = Math.cos(m * t); g = Math.sin(m * t) / m; }
    else { f = 1; g = t; }
    const s = Math.exp(al * t);
    return [[s * (f + g * (A[0][0] - al)), s * g * A[0][1]], [s * g * A[1][0], s * (f + g * (A[1][1] - al))]];
  }
  const app = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1], M[1][0] * v[0] + M[1][1] * v[1]];
  const inf = (v) => Math.max(Math.abs(v[0]), Math.abs(v[1]));

  // 從 p 出發沿時間方向 dir（+1 往未來、−1 往過去）描軌跡：回傳 [{p, t}]
  // R：方框半寬（世界座標）；H：方框半寬（像素）；step：取點的像素間距
  function traj(A, p, dir, R, H, step, opt = {}) {
    const k = H / R, out = [{ p: p.slice(), t: 0 }];
    const Tmax = opt.Tmax || 30, period = opt.period || Infinity;
    let t = 0, last = p.slice(), it = 0;
    while (Math.abs(t) < Tmax && it++ < 6000 && out.length < 400) {
      const cur = app(expAt(A, t), p);
      const v = app(A, cur);
      const speed = Math.hypot(v[0], v[1]) * k;           // 像素／單位時間
      const dt = Math.min(0.25, Math.max(1e-4, (step * 0.4) / (speed || 1e-9)));
      t += dir * dt;
      if (Math.abs(t) > period) { out.reason = "period"; break; }
      const q = app(expAt(A, t), p);
      if (!isFinite(q[0]) || !isFinite(q[1])) break;
      if (inf(q) > R) {                                    // 出界：二分找邊界上的點
        let a = 0, b = 1;
        for (let s = 0; s < 30; s++) { const m = (a + b) / 2; const r = [cur[0] + (q[0] - cur[0]) * m, cur[1] + (q[1] - cur[1]) * m]; if (inf(r) > R) b = m; else a = m; }
        out.push({ p: [cur[0] + (q[0] - cur[0]) * a, cur[1] + (q[1] - cur[1]) * a], t });
        out.reason = "out"; break;
      }
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) * k >= step) { out.push({ p: q, t }); last = q; }
      if (Math.hypot(q[0], q[1]) * k < (opt.stopPx || Math.max(1.5, step * 0.6))) { out.push({ p: q, t }); out.reason = "origin"; break; }   // 已經到原點
    }
    if (!out.reason) out.reason = "time";
    return out;
  }

  // 數值特徵值、特徵方向（畫圖用）
  function eigNum(A) {
    const tr = A[0][0] + A[1][1], det = A[0][0] * A[1][1] - A[0][1] * A[1][0], disc = tr * tr - 4 * det;
    const dirOf = (l) => {
      const a = A[0][0] - l, b = A[0][1], c = A[1][0], d = A[1][1] - l;
      let v = Math.abs(a) + Math.abs(b) > 1e-9 ? [b, -a] : Math.abs(c) + Math.abs(d) > 1e-9 ? [d, -c] : null;
      if (!v) return null;
      const n = Math.hypot(v[0], v[1]); return [v[0] / n, v[1] / n];
    };
    if (disc < -1e-12) return { tr, det, disc, cpx: true, lam: [], dirs: [] };
    const s = Math.sqrt(Math.max(disc, 0)), l1 = (tr + s) / 2, l2 = (tr - s) / 2;
    if (Math.abs(disc) <= 1e-12) { const d = dirOf(l1); return { tr, det, disc, lam: [l1], dirs: d ? [d] : [] }; }
    return { tr, det, disc, lam: [l1, l2], dirs: [dirOf(l1), dirOf(l2)] };
  }

  // 小箭頭（＞ 形）：用兩條短邊畫，比 marker 小、方向清楚；tip 是螢幕座標、(ux, uy) 是前進方向
  function chevron(nodes, edges, id, tip, ux, uy, st) {
    const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
    const nx = -uy, ny = ux, L = 10, W = 6;
    nodes.push({ id: id + "t", label: "", x: tip[0], y: tip[1], r: 0.5, state: st },
      { id: id + "a", label: "", x: tip[0] - ux * L + nx * W, y: tip[1] - uy * L + ny * W, r: 0.5, state: st },
      { id: id + "b", label: "", x: tip[0] - ux * L - nx * W, y: tip[1] - uy * L - ny * W, r: 0.5, state: st });
    edges.push({ from: id + "a", to: id + "t", state: st }, { from: id + "b", to: id + "t", state: st });
  }

  // 一個相平面：背景軌跡（muted，每條一個箭頭）+ 特徵方向（分組色 g1、g2）+ 座標軸
  function portrait(key, A, cx, cy, H, R, o = {}) {
    const nodes = [], edges = [], labels = [];
    const P = (v) => [cx + (v[0] / R) * H, cy - (v[1] / R) * H];
    const dot = (id, v, st) => { const [x, y] = P(v); nodes.push({ id: key + id, label: "", x, y, r: 0.5, state: st || "muted" }); return key + id; };
    // 外框與座標軸
    nodes.push({ id: key + "box", label: "", shape: "box", x: cx, y: cy, w: 2 * H, h: 2 * H, state: "ghost" });
    dot("ax0", [-R, 0], "default"); dot("ax1", [R, 0], "default"); dot("ay0", [0, -R], "default"); dot("ay1", [0, R], "default");
    edges.push({ from: key + "ax0", to: key + "ax1", state: "default" }, { from: key + "ay0", to: key + "ay1", state: "default" });
    const E = eigNum(A);
    // 特徵方向：一條穿過原點的直線，從方框一邊到另一邊
    if (o.eig !== false) E.dirs.forEach((d, i) => {
      if (!d) return;
      const s = R / Math.max(Math.abs(d[0]), Math.abs(d[1]));
      dot("e" + i + "a", [-d[0] * s, -d[1] * s], "default"); dot("e" + i + "b", [d[0] * s, d[1] * s], "default");
      edges.push({ from: key + "e" + i + "a", to: key + "e" + i + "b", tone: i === 0 ? "g1" : "g2" });
    });
    // 背景軌跡
    const nStart = o.starts || 8, step = o.step || 9;
    const isCenter = E.cpx && Math.abs(E.tr) < 1e-12;
    const period = isCenter ? (2 * Math.PI) / Math.sqrt(-E.disc / 4) : Infinity;
    for (let s = 0; s < nStart; s++) {
      const th = ((s + 0.5) / nStart) * 2 * Math.PI;
      const rad = isCenter ? R * (0.25 + 0.7 * ((s % 4) + 1) / 4) : R * 0.97;
      const p0 = [rad * Math.cos(th), rad * Math.sin(th)];
      if (isCenter && s >= 4) continue;                   // 中心：同心的封閉曲線，4 條就夠
      const dirs = isCenter ? [1] : [1, -1];
      const runs = dirs.map((dir) => ({ dir, pts: traj(A, p0, dir, R, H, step, { period: period * 1.02, Tmax: o.Tmax || 30, stopPx: 9 }) }));
      // 每個起點只畫一個箭頭，放在比較長的那一段（往未來或往過去描的都可以），箭頭一律指向時間前進的方向
      const longest = runs.reduce((m, r) => (r.pts.length > m.pts.length ? r : m), runs[0]);
      runs.forEach(({ dir, pts }) => {
        if (pts.length < 2) return;
        const ids = pts.map((q, k) => dot(`b${s}${dir > 0 ? "f" : "r"}${k}`, q.p));
        const mid = pts === longest.pts && pts.length >= 4 ? Math.floor(pts.length / 2) : -1;
        for (let k = 0; k + 1 < ids.length; k++) edges.push({ from: ids[k], to: ids[k + 1], state: "muted" });
        if (mid > 0) {
          // 時間前進的方向：往未來描時是 k−1 → k；往過去描時反過來
          const a = P(pts[mid - 1].p), b = P(pts[mid].p);
          const tip = dir > 0 ? b : a, ux = (b[0] - a[0]) * dir, uy = (b[1] - a[1]) * dir;
          chevron(nodes, edges, `${key}ar${s}`, tip, ux, uy, "default");
        }
      });
    }
    // 原點
    const [ox, oy] = P([0, 0]);
    nodes.push({ id: key + "o", label: "", x: ox, y: oy, r: 3.5, state: "default" });
    return { nodes, edges, labels, P, E };
  }

  // ===================================================================
  // 動畫：lde-solve
  // ===================================================================
  function parseA(text) {
    const rows = text.replace(/−/g, "-").trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length !== 2) return "請輸入 2×2 矩陣，兩列之間用分號 ; 隔開，例如 -2 1; 1 -2。";
    const M = [];
    for (const r of rows) {
      const toks = r.split(/[\s,]+/).filter(Boolean);
      if (toks.length !== 2) return "每一列要剛好 2 個整數（這個動畫只處理 2×2）。";
      const row = [];
      for (const t of toks) {
        if (!/^-?\d+$/.test(t)) return `「${esc(t)}」不是整數。請輸入 −9～9 的整數。`;
        const v = +t;
        if (Math.abs(v) > 9) return "矩陣元素請在 −9～9 之間，相平面才畫得清楚。";
        row.push(v);
      }
      M.push(row);
    }
    return M;
  }
  function parseX(text) {
    const toks = text.replace(/−/g, "-").replace(/[()]/g, "").trim().split(/[\s,]+/).filter(Boolean);
    if (toks.length !== 2) return "初值 x(0) 要輸入 2 個整數，例如 3, 1。";
    const v = [];
    for (const t of toks) {
      if (!/^-?\d+$/.test(t)) return `「${esc(t)}」不是整數。初值請輸入 −9～9 的整數。`;
      if (Math.abs(+t) > 9) return "初值請在 −9～9 之間。";
      v.push(+t);
    }
    if (v[0] === 0 && v[1] === 0) return "x(0) = (0, 0) 時解永遠是 0（原點是平衡點），換一個非零的初值才看得到軌跡。";
    return v;
  }

  register("lde-solve", function (root) {
    const W = 760, Hh = 450;
    const player = new Player(root, {
      title: "Solving x′ = Ax 解線性微分方程組",
      width: W, height: Hh, code: CODE, wide: true,
      legend: [["g1", "第 1 個特徵方向 v₁"], ["g2", "第 2 個特徵方向 v₂"], ["active", "x(t) 的軌跡（t ≥ 0）"], ["new", "初值 x(0)"], ["compare", "t = 1 的位置"], ["muted", "其他初值的軌跡"]],
    });
    const CX = 592, CY = 222, H = 150, TX = 18;

    function run(A, x0) {
      const r = new Recorder();
      const [a, b] = A[0], [c, d] = A[1];
      const tr = a + d, det = a * d - b * c, disc = tr * tr - 4 * det;
      const R = Math.max(Math.abs(x0[0]), Math.abs(x0[1])) * 2;
      const txt = [];
      let eigLines = [], bg = null, trajUpto = -1, typeLab = null, marks = false;
      const say = (t, cls) => { txt.forEach((l) => { if (l[1] === "strong") l[1] = ""; }); txt.push([t, cls || "strong"]); };

      // 使用者的軌跡（t ≥ 0）
      const En = eigNum(A);
      const isCenter = En.cpx && tr === 0;
      const period = isCenter ? (2 * Math.PI) / Math.sqrt(-disc / 4) : Infinity;
      const path = traj(A, x0, 1, R, H, 6, { period: period * 1.01, Tmax: 30 });
      const P = (v) => [CX + (v[0] / R) * H, CY - (v[1] / R) * H];

      function frame(caption, line) {
        const nodes = [], edges = [], labels = [];
        // 左側：推導文字
        txt.forEach((l, k) => labels.push({ id: "L" + k, x: TX, y: 40 + k * 27, text: l[0], cls: l[1] || "", anchor: "start" }));
        // 右側：相平面
        const pf = bg ? bg : portrait("p", [[0, 0], [0, 0]], CX, CY, H, R, { eig: false, starts: 0 });
        nodes.push(...pf.nodes); edges.push(...pf.edges);
        eigLines.forEach((e, i) => {
          const s = R / Math.max(Math.abs(e.v[0]), Math.abs(e.v[1]));
          const pa = P([-e.v[0] * s, -e.v[1] * s]), pb = P([e.v[0] * s, e.v[1] * s]);
          nodes.push({ id: "ev" + i + "a", label: "", x: pa[0], y: pa[1], r: 0.5, state: "default" }, { id: "ev" + i + "b", label: "", x: pb[0], y: pb[1], r: 0.5, state: "default" });
          edges.push({ from: "ev" + i + "a", to: "ev" + i + "b", tone: i === 0 ? "g1" : "g2" });
          // 短標籤 v₁、v₂ 放在線的上端內側、偏離線 14px，避免壓到色帶與座標軸標籤
          const top = pb[1] < pa[1] || (pb[1] === pa[1] && pb[0] > pa[0]) ? pb : pa, oth = top === pb ? pa : pb;
          const L = Math.hypot(top[0] - oth[0], top[1] - oth[1]) || 1, ux = (top[0] - oth[0]) / L, uy = (top[1] - oth[1]) / L;
          let px = -uy, py = ux; if (px < 0) { px = -px; py = -py; }   // 垂直方向取往右的那一邊
          labels.push({ id: "evl" + i, x: top[0] - ux * 26 + px * 20, y: top[1] - uy * 26 + py * 20, text: e.label, cls: "strong", anchor: "middle" });
        });
        labels.push({ id: "pt", x: CX, y: 46, text: "相平面：橫軸 x₁、縱軸 x₂", cls: "title" });
        labels.push({ id: "px1", x: CX + H - 4, y: CY + 14, text: "x₁", cls: "strong", anchor: "end" });
        labels.push({ id: "px2", x: CX + 10, y: CY - H + 12, text: "x₂", cls: "strong", anchor: "start" });
        labels.push({ id: "prg", x: CX, y: CY + H + 18, text: `方框範圍：|x₁|, |x₂| ≤ ${N(R)}`, cls: "" });
        if (typeLab) labels.push({ id: "ptype", x: CX, y: CY + H + 44, text: typeLab[0], cls: typeLab[1] });
        // 初值與軌跡
        const p0 = P(x0);
        nodes.push({ id: "x0", label: "", x: p0[0], y: p0[1], r: 6, state: "new" });
        labels.push({ id: "x0l", x: p0[0] + (p0[0] > CX + H - 50 ? -10 : 10), y: p0[1] - 19, text: "x(0)", cls: "strong", anchor: p0[0] > CX + H - 50 ? "end" : "start" });
        let last = 0;
        for (let k = 1; k < path.length && k <= trajUpto; k++) {
          const q = P(path[k].p), pq = P(path[k - 1].p);
          nodes.push({ id: "tr" + k, label: "", x: q[0], y: q[1], r: 0.5, state: "active" });
          if (k === 1) nodes.push({ id: "tr0", label: "", x: pq[0], y: pq[1], r: 0.5, state: "active" });
          edges.push({ from: "tr" + (k - 1), to: "tr" + k, state: "active" });
          last = k;
        }
        if (last >= 3 && last === path.length - 1 && path.reason !== "origin") {   // 完整軌跡的終點畫箭頭，看出前進方向
          const a = P(path[last - 1].p), b = P(path[last].p);
          chevron(nodes, edges, "trar", b, b[0] - a[0], b[1] - a[1], "active");
        }
        if (marks) {
          const k1 = path.findIndex((q) => q.t >= 1);
          if (k1 > 0 && k1 <= last) {
            const q = P(path[k1].p);
            nodes.push({ id: "m1", label: "", x: q[0], y: q[1], r: 5, state: "compare" });
            // 不加文字標籤：標籤層在線的下面，會被軌跡蓋住；圖例與說明列已寫出藍點是 t = 1
          }
        }
        return { nodes, edges, labels, caption, line };
      }

      const AS = `A = [${ssign(a)} ${ssign(b)}; ${ssign(c)} ${ssign(d)}]`;
      say(AS + `，x(0) = ${vecI(x0)}`);
      say(`tr A = ${ssign(tr)}，det A = ${ssign(det)}`, "");
      r.push(frame(`輸入 x′ = Ax、x(0) = ${vecI(x0)}。${b === 0 && c === 0 ? "A 是對角矩陣，兩條方程式其實沒有耦合，可以各自解；這裡照一般流程走一遍。" : "A 的非對角元素不是 0，x₁、x₂ 的變化率互相牽連（耦合），不能一個一個解。"}先記下 tr A = ${ssign(tr)}、det A = ${ssign(det)}，特徵多項式只需要這兩個數。`, null));

      const pchar = "λ²" + (tr === 0 ? "" : tr > 0 ? ` − ${tr === 1 ? "" : tr}λ` : ` + ${tr === -1 ? "" : -tr}λ`) + (det === 0 ? "" : det > 0 ? ` + ${det}` : ` − ${-det}`) + " = 0";
      say("特徵方程式 " + pchar);
      say(`判別式 = tr² − 4det = ${ssign(disc)}`, "");
      r.push(frame(`試 x(t) = e<sup>λt</sup>v 代進 x′ = Ax 得 λe<sup>λt</sup>v = e<sup>λt</sup>Av，也就是 <b>Av = λv</b>：解的指數就是 A 的特徵值。2×2 的特徵方程式是 λ² − (tr A)λ + det A = 0；判別式 ${ssign(disc)} ${disc > 0 ? "&gt; 0：兩個相異實根" : disc === 0 ? "= 0：重根" : "&lt; 0：一對共軛複數根"}。`, LN.eig));

      let kind;
      if (disc > 0) kind = isqrt(disc) ** 2 === disc ? 0 : 1; else kind = disc === 0 ? 2 : 3;

      // ----- 相異實根 -----
      if (kind === 0 || kind === 1) {
        let l1, l2, v1, v2, lt1, lt2, V1n, V2n;
        if (kind === 0) {
          const s = isqrt(disc); l1 = (tr + s) / 2; l2 = (tr - s) / 2;
          lt1 = ssign(l1); lt2 = ssign(l2);
          say(`λ₁ = ${lt1}，λ₂ = ${lt2}（相異實根）`);
          r.push(frame(`判別式 ${disc} = ${s}² 是完全平方數，所以 λ = (${ssign(tr)} ± ${s})/2，得 <b>λ₁ = ${lt1}、λ₂ = ${lt2}</b>（整數矩陣的有理特徵值一定是整數）。檢查：λ₁ + λ₂ = ${ssign(l1 + l2)} = tr A，λ₁λ₂ = ${ssign(l1 * l2)} = det A。`, LN.real));
          const ev = (l) => {
            const aa = a - l, bb = b, cc = c, dd = d - l;
            let v = aa !== 0 || bb !== 0 ? [bb, -aa] : cc !== 0 || dd !== 0 ? [dd, -cc] : [1, 0];
            const g = gcd(v[0], v[1]); v = [v[0] / g, v[1] / g];
            if (v[0] < 0 || (v[0] === 0 && v[1] < 0)) v = [-v[0], -v[1]];
            return { v, row1: aa !== 0 || bb !== 0, aa, bb, cc, dd };
          };
          const e1 = ev(l1), e2 = ev(l2);
          v1 = e1.v; v2 = e2.v; V1n = v1; V2n = v2;
          say(`v₁ = ${vecI(v1)}：${l1 === 0 ? "Av" : "(" + shiftI(l1) + ")v"} = 0`);
          eigLines = [{ v: v1, label: "v₁" }];
          r.push(frame(`λ₁ = ${lt1}：A − λ₁I = [${ssign(e1.aa)} ${ssign(e1.bb)}; ${ssign(e1.cc)} ${ssign(e1.dd)}] 的 rank 是 1，${e1.row1 ? `第 1 列 (${ssign(e1.aa)}, ${ssign(e1.bb)}) 和 v = (b, −a) 內積為 0` : "第 1 列全為 0，改用第 2 列"}，約分得 <b>v₁ = ${vecI(v1)}</b>。相平面上的黃色帶就是 v₁ 的方向：從這條線上出發的解永遠留在線上，只做 ${exH(F(l1))} 倍的伸縮。`, e1.row1 ? LN.vec.concat(LN.vnorm) : LN.vec2.concat(LN.vnorm)));
          say(`v₂ = ${vecI(v2)}：${l2 === 0 ? "Av" : "(" + shiftI(l2) + ")v"} = 0`);
          eigLines.push({ v: v2, label: "v₂" });
          r.push(frame(`λ₂ = ${lt2}：同樣解 (A − λ₂I)v = 0 得 <b>v₂ = ${vecI(v2)}</b>（粉紅色帶）。相異特徵值的特徵向量一定線性獨立，所以 v₁、v₂ 可以組成 ℝ² 的基底，A 可以對角化。`, e2.row1 ? LN.vec.concat(LN.vnorm) : LN.vec2.concat(LN.vnorm)));
        } else {
          const sr = surd(disc);
          lt1 = surdText(tr, sr.s, sr.r, 2, "+"); lt2 = surdText(tr, sr.s, sr.r, 2, "−");
          l1 = (tr + Math.sqrt(disc)) / 2; l2 = (tr - Math.sqrt(disc)) / 2;
          say(`λ = ${surdText(tr, sr.s, sr.r, 2, "±")}（無理數）`);
          r.push(frame(`判別式 ${disc} 不是完全平方數，λ = (${ssign(tr)} ± √${disc})/2${sr.s === 1 ? "" : ` = <b>${esc(surdText(tr, sr.s, sr.r, 2, "±"))}</b>`}，約為 ${N(l1)} 與 ${N(l2)}。兩根相異，仍可對角化；以下的特徵向量與係數是無理數，用小數（3 位）顯示。`, LN.irr));
          const evn = (l) => { const aa = a - l; const v = Math.abs(aa) + Math.abs(b) > 1e-9 ? [b, -aa] : [d - l, -c]; const s = v[0] < 0 || (Math.abs(v[0]) < 1e-12 && v[1] < 0) ? -1 : 1; return [v[0] * s, v[1] * s]; };
          V1n = evn(l1); V2n = evn(l2);
          say(`v₁ ≈ ${vecN(V1n)}，v₂ ≈ ${vecN(V2n)}`);
          eigLines = [{ v: V1n, label: "v₁" }, { v: V2n, label: "v₂" }];
          r.push(frame(`和整數特徵值一樣解 (A − λI)v = 0：取 v = (b, λ − a) 讓第 1 列的內積為 0，得 v₁ ≈ ${vecN(V1n)}、v₂ ≈ ${vecN(V2n)}（黃、粉紅兩條色帶）。`, LN.vec));
        }
        say(kind === 0 ? `x(t) = c₁${ex(F(l1))}v₁ + c₂${ex(F(l2))}v₂` : "x(t) = c₁e^(λ₁t)v₁ + c₂e^(λ₂t)v₂");
        r.push(frame(`每個特徵對 (λᵢ, vᵢ) 給一個解 e<sup>λᵢt</sup>vᵢ；x′ = Ax 是線性的，解的線性組合還是解，而且 2 個獨立的解就構成全部的解（解空間是 2 維），所以<b>一般解</b>是 c₁e<sup>λ₁t</sup>v₁ + c₂e<sup>λ₂t</sup>v₂。${kind === 0 && (l1 === 0 || l2 === 0) ? "特徵值 0 對應的項 e<sup>0t</sup> = 1 是常數：那條線上每一點都是平衡點。" : ""}剩下 c₁、c₂ 由初值決定。`, LN.general));
        let cc1, cc2, ctext;
        if (kind === 0) {
          const D = v1[0] * v2[1] - v2[0] * v1[1];
          cc1 = F(x0[0] * v2[1] - v2[0] * x0[1], D); cc2 = F(v1[0] * x0[1] - x0[0] * v1[1], D);
          ctext = `c₁ = ${S(cc1)}，c₂ = ${S(cc2)}`;
          say(`t = 0：c₁v₁ + c₂v₂ = x(0) ⇒ ${ctext}`);
          r.push(frame(`代 t = 0（e⁰ = 1）：c₁${vecI(v1)} + c₂${vecI(v2)} = ${vecI(x0)}，也就是 Pc = x(0)、P = [v₁ v₂]。det P = ${ssign(D)} ≠ 0，用 Cramer 法則：c₁ = ${ssign(x0[0] * v2[1] - v2[0] * x0[1])}/${ssign(D)} = <b>${S(cc1)}</b>、c₂ = ${ssign(v1[0] * x0[1] - x0[0] * v1[1])}/${ssign(D)} = <b>${S(cc2)}</b>。`, LN.cramer));
          const term = (cf, l, v, first) => cterm(cf, (ex(F(l)) || "") + vecI(v), first);
          let xs = term(cc1, l1, v1, true) + term(cc2, l2, v2, cc1.n === 0);
          say("x(t) = " + xs);
          const comp = (i) => {
            const t1 = F(cc1.n * v1[i], cc1.d), t2 = F(cc2.n * v2[i], cc2.d);
            const s1 = cterm(t1, ex(F(l1)), true), s2 = cterm(t2, ex(F(l2)), t1.n === 0);
            return (s1 + s2) || "0";
          };
          say(`x₁ = ${comp(0)}，x₂ = ${comp(1)}`, "");
          r.push(frame(`代回一般解：<b>x(t) = ${esc(xs)}</b>。展開成分量 x₁(t) = ${esc(comp(0))}、x₂(t) = ${esc(comp(1))}。驗算 t = 0：得到 ${vecI(x0)}，符合初值。${cc1.n === 0 || cc2.n === 0 ? "有一個係數是 0：x(0) 剛好在一條特徵方向上，軌跡是直線。" : ""}`, null));
        } else {
          const D = V1n[0] * V2n[1] - V2n[0] * V1n[1];
          const n1 = (x0[0] * V2n[1] - V2n[0] * x0[1]) / D, n2 = (V1n[0] * x0[1] - x0[0] * V1n[1]) / D;
          say(`c₁ ≈ ${N(n1)}，c₂ ≈ ${N(n2)}`);
          r.push(frame(`代 t = 0：c₁v₁ + c₂v₂ = x(0)，用 Cramer 法則（det P ≈ ${N(D)}）得 c₁ ≈ ${N(n1)}、c₂ ≈ ${N(n2)}。`, LN.cramer));
          say(`x(t) ≈ ${N(n1)}e^(${N(l1)}t)v₁ + ${N(n2)}e^(${N(l2)}t)v₂`.replace("+ −", "− "));
          r.push(frame(`得到 x(t) ≈ ${N(n1)}·e<sup>${N(l1)}t</sup>v₁ + ${N(n2)}·e<sup>${N(l2)}t</sup>v₂。指數是無理數，考試時保留根號寫法即可。`, null));
        }
      } else if (kind === 2) {
        // ----- 重根 -----
        const l = tr / 2, lt = ssign(l);
        const Nm = [[a - l, b], [c, d - l]];
        const Nzero = Nm.every((row) => row.every((v) => v === 0));
        say(`λ = ${lt}（二重根）`);
        r.push(frame(`判別式 = 0：λ = tr/2 = <b>${lt}</b> 是二重根（tr² = 4det，tr 一定是偶數）。重根時要先看特徵向量夠不夠兩個。`, LN.rep));
        if (Nzero) {
          say(`${shiftI(l)} = 0 ⇒ A = ${lt}I`);
          r.push(frame(`A − λI 全為 0，也就是 A = ${lt}I：每個非零向量都是特徵向量（幾何重數 2），A 本來就是對角矩陣，兩個方程式根本沒有耦合。`, LN.vecAll));
          say(`x(t) = ${ex(F(l)) || "1·"}${vecI(x0)}`);
          r.push(frame(`x₁′ = ${lt}x₁、x₂′ = ${lt}x₂ 各自解：<b>x(t) = ${esc(ex(F(l)) || "")}x(0) = ${esc((ex(F(l)) || "") + vecI(x0))}</b>。${l === 0 ? "A = 0：x′ = 0，每一點都不動。" : "每條軌跡都是從原點出發的射線（星形節點）。"}`, null));
        } else {
          const ev = (() => { const aa = a - l; let v = aa !== 0 || b !== 0 ? [b, -aa] : [d - l, -c]; const g = gcd(v[0], v[1]); v = [v[0] / g, v[1] / g]; if (v[0] < 0 || (v[0] === 0 && v[1] < 0)) v = [-v[0], -v[1]]; return v; })();
          eigLines = [{ v: ev, label: "v" }];
          say(`N = ${shiftI(l)} = [${ssign(Nm[0][0])} ${ssign(Nm[0][1])}; ${ssign(Nm[1][0])} ${ssign(Nm[1][1])}]，rank 1`);
          r.push(frame(`N = A − λI = [${ssign(Nm[0][0])} ${ssign(Nm[0][1])}; ${ssign(Nm[1][0])} ${ssign(Nm[1][1])}] 不是 0，rank 1，所以特徵空間只有 1 維：v = ${vecI(ev)}（黃色帶）。只有一個獨立特徵向量 ⇒ <b>不能對角化</b>，c₁e<sup>λt</sup>v₁ + c₂e<sup>λt</sup>v₂ 湊不出全部的解。`, LN.vec.concat(LN.vnorm)));
          say(`x(t) = ${ex(F(l))}(u + t·w)`);
          r.push(frame(`改用 e<sup>At</sup> = e<sup>λt</sup>(I + tN)（由 Cayley–Hamilton 得 N² = 0，級數只剩兩項），所以解的形狀是 <b>x(t) = e<sup>λt</sup>(u + t·w)</b>：多了「t 乘指數」的項，這是重根不能對角化的特徵。`, null));
          const w = [Nm[0][0] * x0[0] + Nm[0][1] * x0[1], Nm[1][0] * x0[0] + Nm[1][1] * x0[1]];
          say(`u = x(0)，w = (A − λI)x(0) = ${vecI(w)}`);
          r.push(frame(`用初值決定 u、w：t = 0 得 u = x(0) = ${vecI(x0)}；再看導數 x′(0) = λu + w，它又等於 Ax(0)，所以 <b>w = (A − λI)x(0) = ${vecI(w)}</b>。${w[0] === 0 && w[1] === 0 ? "w = 0：x(0) 本身就是特徵向量，軌跡是直線。" : ""}`, LN.repW));
          const xs = `${ex(F(l))}(${linT(x0[0], w[0])}, ${linT(x0[1], w[1])})`;
          say(`x(t) = ${xs}`);
          r.push(frame(`整理：<b>x(t) = ${esc(xs)}</b>。驗算 t = 0 得 ${vecI(x0)}。${w[0] === 0 && w[1] === 0 ? (l === 0 ? "λ = 0 且 w = 0：x(0) 是平衡點，解永遠不動。" : "") : l === 0 ? "λ = 0：e⁰ = 1，解沿著 w 方向（平行於特徵方向 v）等速移動。" : `t 很大時 t·w 那項主導，所以軌跡最後會${l < 0 ? "沿著" : "貼著"}唯一的特徵方向 v ${l < 0 ? "進入原點" : "往外跑"}。`}`, null));
        }
      } else {
        // ----- 複數根 -----
        const al = F(tr, 2), m = -disc;                    // β = √m / 2
        const sr = surd(m), B = { s: sr.s, r: sr.r, q: 2 };
        const bt = B.r === 1 ? S(F(B.s, 2)) : surdText(0, B.s, B.r, 2, "");
        const bti = B.r === 1 ? (bt === "1" ? "" : bt) + "i" : "(" + bt + ")i";   // βi 的寫法：2i、(√3/2)i
        say(`λ = ${al.n === 0 ? "±" : S(al) + " ± "}${bti}，α = ${S(al)}，β = ${bt}`);
        r.push(frame(`判別式 &lt; 0：λ = (${ssign(tr)} ± √(${ssign(disc)}))/2 = <b>${al.n === 0 ? "±" : S(al) + " ± "}${esc(bti)}</b>。實部 α = tr/2 = ${S(al)} 決定振幅是 e<sup>αt</sup> 放大或衰減；虛部 β = ${esc(bt)} 決定旋轉的快慢。沒有實數特徵向量，所以相平面上沒有不動的直線方向。`, LN.cpx));
        const BT0 = betaT(B), BT = BT0.startsWith("(") ? BT0 : " " + BT0, ea = ex(al);   // cos 2t、cos(√3t/2)
        const wrap = (body) => (ea ? `${ea}[${body}]` : body);
        say(`x(t) = ${wrap(`cos${BT}·u + sin${BT}·u′`)}`);
        r.push(frame(`複數解 e<sup>λt</sup>v 的實部與虛部都是實數解，展開 e<sup>(α+βi)t</sup> = e<sup>αt</sup>(cos βt + i sin βt) 後，一般解可以寫成 <b>x(t) = e<sup>αt</sup>[cos βt·u + sin βt·u′]</b>（u、u′ 是實向量）。`, null));
        const w = [F((2 * a - tr) * x0[0] + 2 * b * x0[1], 2), F(2 * c * x0[0] + (2 * d - tr) * x0[1], 2)];   // (A − αI)x₀
        let uText, uNum;
        if (B.r === 1) { const be = F(B.s, 2); const u = w.map((x) => F(x.n * be.d, x.d * be.n)); uText = vecF(u); uNum = u.map(fv); }
        else { const be = (B.s * Math.sqrt(B.r)) / 2; uNum = w.map((x) => fv(x) / be); uText = vecN(uNum); }
        const uEq = B.r === 1 ? " = " : " ≈ ";
        say(`u = x(0)，u′ = (A − αI)x(0)/β${uEq}${uText}`);
        r.push(frame(`代 t = 0 得 u = x(0) = ${vecI(x0)}；再看導數：x′(0) = αu + βu′ 又等於 Ax(0)，所以 βu′ = (A − αI)x(0) = ${vecF(w)}，<b>u′${uEq}${esc(uText)}</b>。`, LN.cpxW));
        const xs = wrap(`cos${BT}·${vecI(x0)} + sin${BT}·${B.r === 1 ? uText : "u′"}`);
        say(`x(t) = ${xs}`);
        const dirTxt = c > 0 ? "逆時針" : "順時針";
        r.push(frame(`<b>x(t) = ${esc(xs)}</b>。cos、sin 讓軌跡繞著原點轉，週期 2π/β；在 (1, 0) 這一點 x′ = (a, c) = (${ssign(a)}, ${ssign(c)})，c ${c > 0 ? "&gt;" : "&lt;"} 0，所以是<b>${dirTxt}</b>旋轉。`, null));
      }

      // ----- 類型與穩定性 -----
      let type, cls, ln, why;
      if (det < 0) { type = "鞍點（不穩定）"; cls = "warn"; ln = LN.saddle; why = `det = λ₁λ₂ = ${ssign(det)} &lt; 0：一正一負。只有 x(0) 剛好在負特徵值的方向上才會趨近 0，其他初值都會沿著正特徵值的方向跑掉。`; }
      else if (det === 0) {
        type = "退化：有一條平衡點直線"; cls = "strong"; ln = LN.zero;
        if (a === 0 && b === 0 && c === 0 && d === 0) { type = "退化：每一點都是平衡點"; why = "A = 0：x′ = 0，每一點都不動。"; }
        else if (tr === 0) why = "det = 0 且 tr = 0：特徵值 0 是二重根、A 冪零。ker A 那條線上每一點都是平衡點，其他點沿著平行於這條線的直線等速移動（x(t) = x(0) + t·Ax(0)），不是漸近穩定。";
        else why = `det = 0：有一個特徵值是 0，它的特徵方向上每一點都是平衡點（x′ = 0）。另一個特徵值 tr A = ${ssign(tr)} ${tr < 0 ? "&lt; 0，其他點沿著它的方向衰減，停到這條平衡點直線上" : "&gt; 0，其他點沿著它的方向離開這條直線"}；不是漸近穩定。`;
      }
      else if (disc < 0) {
        if (tr < 0) { type = "穩定螺旋（漸近穩定）"; cls = "ok"; ln = LN.spS; why = `實部 α = ${S(F(tr, 2))} &lt; 0：e<sup>αt</sup> → 0，一邊轉一邊縮進原點。`; }
        else if (tr > 0) { type = "不穩定螺旋"; cls = "warn"; ln = LN.spU; why = `實部 α = ${S(F(tr, 2))} &gt; 0：一邊轉一邊往外放大。`; }
        else { type = "中心（有界，不趨近 0）"; cls = "strong"; ln = LN.center; why = "實部 0：純虛數特徵值，cos、sin 不衰減也不放大，軌跡是封閉曲線（週期解）。穩定但<b>不是</b>漸近穩定。"; }
      } else if (disc === 0) { type = tr < 0 ? "穩定的重根節點（漸近穩定）" : "不穩定的重根節點"; cls = tr < 0 ? "ok" : "warn"; ln = LN.repNode; why = tr < 0 ? "重根 λ &lt; 0：e<sup>λt</sup> 衰減得比 t 增加快，te<sup>λt</sup> → 0，所有解趨近 0。" : "重根 λ &gt; 0：所有非零解都往外跑。"; }
      else if (tr < 0) { type = "穩定節點（漸近穩定）"; cls = "ok"; ln = LN.nodeS; why = "兩個實特徵值都 &lt; 0：每一項都衰減。t 大時衰減較慢（|λ| 較小）的那一項留得最久，所以軌跡沿著它的方向進入原點。"; }
      else { type = "不穩定節點"; cls = "warn"; ln = LN.nodeU; why = "兩個實特徵值都 &gt; 0：每一項都放大，軌跡從原點往外散開。"; }
      typeLab = [type, cls];
      bg = portrait("bg", A, CX, CY, H, R, { eig: false, starts: 8, step: 10 });
      say(type, cls);
      r.push(frame(`判斷原點的類型：${why}灰色細線是其他初值的軌跡，箭頭是時間前進的方向。<b>結論：${type}</b>。`, ln));

      // ----- 軌跡逐段畫出 -----
      const upto = (T) => { let k = 0; while (k + 1 < path.length && path[k + 1].t <= T) k++; return k; };
      const tEnd = path[path.length - 1].t;
      const stops = [0.5, 1.5].filter((T) => T < tEnd && upto(T) >= 2);
      stops.forEach((T) => {
        trajUpto = upto(T); marks = T >= 1;
        const q = path[trajUpto].p;
        r.push(frame(`畫出 x(t)（橘色）：t 從 0 到 ${T}，x(${T}) ≈ ${vecN(q)}。${T >= 1 ? "藍點是 t = 1 的位置。" : ""}`, null));
      });
      trajUpto = path.length - 1; marks = true;
      const lastP = path[path.length - 1];
      const endWhy = path.length <= 1 ? "x(0) 是平衡點，解一直停在原地。"
        : path.reason === "out" ? `t ≈ ${N(lastP.t)} 時離開方框，之後繼續往外跑。`
        : path.reason === "origin" ? `t ≈ ${N(lastP.t)} 時已經和原點重疊，x(t) → 0。`
        : path.reason === "period" ? `繞一圈（週期 2π/β ≈ ${N(period)}）回到 x(0)，之後重複同一條封閉曲線。` : `t = ${N(lastP.t)} 之後幾乎不再移動，停在平衡點 ${vecN(lastP.p)} 附近。`;
      r.push(frame(`完整軌跡：${endWhy}把每一步合起來：特徵值決定<b>形狀與穩定性</b>，初值決定<b>走哪一條</b>。換其他矩陣或初值試試看。`, null));
      return r.frames;
    }

    const PRESETS = {
      "穩定節點": ["-2 1; 1 -2", "3, 1"],
      "鞍點": ["1 1; 4 1", "2, 0"],
      "重根": ["3 1; -1 1", "1, 0"],
      "螺旋": ["0 1; -5 -2", "1, 0"],
      "中心": ["0 1; -1 0", "1, 0"],
    };
    const inA = ui.input(player, { placeholder: "A，例如 -2 1; 1 -2", value: PRESETS["穩定節點"][0], width: 140 });
    const inX = ui.input(player, { placeholder: "x(0)", value: PRESETS["穩定節點"][1], width: 64 });
    const fail = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function go() {
      const A = parseA(inA.value);
      if (typeof A === "string") return fail(inA, A);
      const x0 = parseX(inX.value);
      if (typeof x0 === "string") return fail(inX, x0);
      player.load(run(A, x0));
    }
    ui.button(player, "求解", go);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { inA.value = PRESETS[key][0]; inX.value = PRESETS[key][1]; go(); }, "ghost"));
    const demo = run(parseA(PRESETS["穩定節點"][0]), parseX(PRESETS["穩定節點"][1]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [−2 1; 1 −2]、x(0) = (3, 1)。也可以輸入自己的 A 與 x(0)，或按右邊的經典例子。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  const box = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 120, h: h || 40, state: st || "default" });
  const pt = (id, x, y) => ({ id, label: "", x, y, r: 0.5, state: "muted" });

  // 圖 1：兩個互相流通的水槽
  figure("lde-tanks", () => {
    const nodes = [
      box("t1", "槽 1：x₁(t)", 130, 110, "compare", 130, 70),
      box("t2", "槽 2：x₂(t)", 370, 110, "compare", 130, 70),
      pt("a1", 195, 92), pt("a2", 305, 92), pt("b2", 305, 128), pt("b1", 195, 128),
      pt("d1", 130, 145), pt("d1e", 130, 205), pt("d2", 370, 145), pt("d2e", 370, 205),
    ];
    const edges = [
      { from: "a1", to: "a2", state: "active", directed: true },
      { from: "b2", to: "b1", state: "new", directed: true },
      { from: "d1", to: "d1e", state: "muted", directed: true },
      { from: "d2", to: "d2e", state: "muted", directed: true },
    ];
    const labels = [
      { id: "l12", x: 250, y: 74, text: "每單位時間 1·x₁", cls: "" },
      { id: "l21", x: 250, y: 150, text: "每單位時間 1·x₂", cls: "" },
      { id: "ld1", x: 140, y: 182, text: "流出 1·x₁", anchor: "start" },
      { id: "ld2", x: 380, y: 182, text: "流出 1·x₂", anchor: "start" },
      { id: "e0", x: 470, y: 60, text: "x₁′ = −2x₁ + x₂", cls: "strong", anchor: "start" },
      { id: "e1", x: 470, y: 90, text: "x₂′ = x₁ − 2x₂", cls: "strong", anchor: "start" },
      { id: "e2", x: 470, y: 130, text: "x′ = Ax，", anchor: "start" },
      { id: "e3", x: 470, y: 156, text: "A = [−2 1; 1 −2]", cls: "strong", anchor: "start" },
      { id: "e4", x: 470, y: 196, text: "x₁′ 裡有 x₂：耦合", cls: "warn", anchor: "start" },
      { id: "n", x: 250, y: 238, text: "每個槽每單位時間流失 2·xᵢ：一半流進另一槽、一半流出系統", cls: "" },
    ];
    return { width: 640, height: 260, nodes, edges, labels };
  });

  // 圖 2：x = Py 解耦
  figure("lde-decouple", () => {
    const nodes = [
      box("x1", "x′ = Ax（耦合）", 110, 60, "removed", 170, 40),
      box("x2", "x(t) = Σ cᵢe^(λᵢt)vᵢ", 500, 60, "found", 220, 40),
      box("y1", "y′ = Dy（各自獨立）", 110, 200, "compare", 170, 40),
      box("y2", "yᵢ(t) = cᵢe^(λᵢt)", 500, 200, "compare", 220, 40),
    ];
    const edges = [
      { from: "x1", to: "y1", state: "active", directed: true },
      { from: "y1", to: "y2", state: "compare", directed: true },
      { from: "y2", to: "x2", state: "active", directed: true },
      { from: "x1", to: "x2", state: "muted", directed: true, dashed: true },
    ];
    const labels = [
      { id: "l1", x: 102, y: 130, text: "x = Py", cls: "strong", anchor: "end" },
      { id: "l1b", x: 120, y: 130, text: "（P = [v₁ ⋯ vₙ]）", anchor: "start" },
      { id: "l2", x: 300, y: 222, text: "y₁′ = λ₁y₁、y₂′ = λ₂y₂", anchor: "middle" },
      { id: "l3", x: 510, y: 130, text: "x = Py", cls: "strong", anchor: "start" },
      { id: "l4", x: 300, y: 40, text: "直接解：方程式互相牽連", anchor: "middle" },
      { id: "l5", x: 300, y: 270, text: "c = P⁻¹x(0)：用初值決定係數", cls: "strong", anchor: "middle" },
    ];
    return { width: 640, height: 290, nodes, edges, labels };
  });

  // 圖 3：六種相平面
  figure("lde-portraits", () => {
    const all = { nodes: [], edges: [], labels: [] };
    const items = [
      ["a", "(a) 穩定節點", [[-2, 1], [1, -2]], "λ = −1, −3", "ok"],
      ["b", "(b) 不穩定節點", [[2, 1], [1, 2]], "λ = 3, 1", "warn"],
      ["c", "(c) 鞍點", [[1, 1], [4, 1]], "λ = 3, −1", "warn"],
      ["d", "(d) 穩定螺旋", [[0, 1], [-5, -2]], "λ = −1 ± 2i", "ok"],
      ["e", "(e) 中心", [[0, 1], [-1, 0]], "λ = ±i", "strong"],
      ["f", "(f) 重根節點（不可對角化）", [[-3, 1], [-1, -1]], "λ = −2（二重）", "ok"],
    ];
    items.forEach(([k, title, A, lam, cls], idx) => {
      const col = idx % 3, row = Math.floor(idx / 3);
      const cx = 112 + col * 208, cy = 108 + row * 228;
      const pf = portrait(k, A, cx, cy, 76, 1, { starts: 8, step: 8 });
      all.nodes.push(...pf.nodes); all.edges.push(...pf.edges);
      all.labels.push({ id: k + "t", x: cx, y: cy - 92, text: title, cls: "strong" });
      all.labels.push({ id: k + "l", x: cx, y: cy + 94, text: lam, cls });
    });
    return { width: 640, height: 450, ...all };
  });

  // 圖 4：trace–det 平面的分類
  figure("lde-tr-det", () => {
    const OX = 320, OY = 210, UX = 62, UY = 36;
    const P = (tr, det) => [OX + tr * UX, OY - det * UY];
    const nodes = [], edges = [];
    const dot = (id, x, y, st) => nodes.push({ id, label: "", x, y, r: 0.5, state: st || "muted" });
    dot("tx0", ...P(-4.6, 0), "default"); dot("tx1", ...P(4.6, 0), "default");
    dot("dy0", ...P(0, -1.8), "default"); dot("dy1", ...P(0, 0), "default");
    edges.push({ from: "tx0", to: "tx1", state: "default", directed: true }, { from: "dy0", to: "dy1", state: "default" });
    // det > 0 的縱軸：中心
    dot("cy1", ...P(0, 5.3), "found");
    edges.push({ from: "dy1", to: "cy1", state: "found" });
    // 拋物線 det = tr²/4
    const K = 40;
    for (let i = 0; i <= K; i++) { const tr = -4.6 + (9.2 * i) / K; dot("pb" + i, ...P(tr, (tr * tr) / 4)); }
    for (let i = 0; i < K; i++) edges.push({ from: "pb" + i, to: "pb" + (i + 1), state: "compare" });
    nodes.push({ id: "o", label: "", x: OX, y: OY, r: 3.5, state: "default" });
    const L = (id, tr, det, text, cls, anchor) => ({ id, x: P(tr, det)[0], y: P(tr, det)[1], text, cls: cls || "", anchor: anchor || "middle" });
    const labels = [
      L("ax", 4.75, 0, "tr", "strong", "start"), L("ay", 0.12, 5.15, "det", "strong", "start"),
      L("sp1", -1.5, 4.3, "穩定螺旋", "ok"), L("sp2", 1.5, 4.3, "不穩定螺旋", "warn"),
      L("nd1", -3.7, 1.2, "穩定節點", "ok"), L("nd2", 3.7, 1.2, "不穩定節點", "warn"),
      L("sd", 2.3, -1.1, "det < 0：鞍點（不穩定）", "warn"),
      L("ct", 0.12, 2.4, "tr = 0：中心", "strong", "start"),
      L("pa", -3.05, 3.55, "det = tr²/4（重根）", "", "end"),
      L("st", -2.4, -1.1, "穩定 ⟺ tr < 0 且 det > 0", "strong"),
    ];
    return { width: 640, height: 290, nodes, edges, labels };
  });

  // 圖 5：連續 vs 離散的穩定區
  figure("lde-cont-disc", () => {
    const nodes = [], edges = [], labels = [];
    const dot = (id, x, y, st) => nodes.push({ id, label: "", x, y, r: 0.5, state: st || "muted" });
    // 左：λ 平面，Re λ < 0
    const LX = 160, LY = 150, U = 40;
    dot("lx0", LX - 120, LY, "default"); dot("lx1", LX + 120, LY, "default");
    dot("ly0", LX, LY - 110, "found"); dot("ly1", LX, LY + 110, "found");
    edges.push({ from: "lx0", to: "lx1", state: "default" }, { from: "ly0", to: "ly1", state: "found" });
    const lam = [[-1, 2], [-1, -2], [-2, 0], [0.5, 0]];
    lam.forEach(([re, im], i) => nodes.push({ id: "lp" + i, label: "", x: LX + re * U, y: LY - im * U, r: 5, state: re < 0 ? "found" : "removed" }));
    labels.push({ id: "lt", x: LX, y: 22, text: "連續 x′ = Ax：看 λ", cls: "strong" },
      { id: "ll", x: LX - 70, y: LY + 108, text: "Re λ < 0：穩定", cls: "ok" },
      { id: "lr", x: LX + 70, y: LY - 80, text: "Re λ > 0", cls: "warn" },
      { id: "lim", x: LX + 8, y: LY - 100, text: "Im", anchor: "start" }, { id: "lre", x: LX + 116, y: LY - 12, text: "Re", anchor: "end" },
      { id: "lp0l", x: LX - U - 8, y: LY - 2 * U, text: "−1 + 2i", anchor: "end" },
      { id: "lp3l", x: LX + 0.5 * U, y: LY + 18, text: "1/2", anchor: "middle" });
    // 右：μ 平面，|μ| < 1
    const RX = 480, RY = 150, RU = 90;
    dot("rx0", RX - 130, RY, "default"); dot("rx1", RX + 130, RY, "default");
    dot("ry0", RX, RY - 120, "default"); dot("ry1", RX, RY + 120, "default");
    edges.push({ from: "rx0", to: "rx1", state: "default" }, { from: "ry0", to: "ry1", state: "default" });
    const NC = 48;
    for (let k = 0; k < NC; k++) dot("c" + k, RX + RU * Math.cos((2 * Math.PI * k) / NC), RY - RU * Math.sin((2 * Math.PI * k) / NC), "found");
    for (let k = 0; k < NC; k++) edges.push({ from: "c" + k, to: "c" + ((k + 1) % NC), state: "found" });
    lam.forEach(([re, im], i) => { const m = Math.exp(re); nodes.push({ id: "rp" + i, label: "", x: RX + m * Math.cos(im) * RU, y: RY - m * Math.sin(im) * RU, r: 5, state: re < 0 ? "found" : "removed" }); });
    labels.push({ id: "rt", x: RX, y: 22, text: "離散 xₖ₊₁ = Mxₖ：看 μ", cls: "strong" },
      { id: "rin", x: RX + 8, y: RY + 40, text: "|μ| < 1：穩定", cls: "ok", anchor: "start" },
      { id: "r1", x: RX + RU + 6, y: RY - 12, text: "1", anchor: "start" },
      { id: "rl", x: RX + Math.exp(0.5) * RU + 4, y: RY + 22, text: "e^(1/2)", anchor: "end" },
      { id: "map", x: 320, y: 285, text: "取樣 t = 0, 1, 2, …：M = eᴬ，μ = e^λ，|e^λ| = e^(Re λ) < 1 ⟺ Re λ < 0", cls: "" });
    return { width: 640, height: 300, nodes, edges, labels };
  });
})();
