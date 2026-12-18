/* =====================================================================
   Inner Products and Projections（內積與投影）主題的視覺化
   - ip-proj  : 輸入 a、b（2 或 3 維，可用分數），逐步算 a·b、a·a、係數、投影 p、誤差 e，
                驗證 e·a = 0；可切換成「投影到平面」（兩個正交向量逐方向相加，不正交時示範錯誤）
   - ip-check : 判斷 ℝ² 上的式子是不是內積：逐條檢查對稱、線性、正定，失敗時給出反例向量，
                並畫出「單位圓」{u : ⟨u, u⟩ = 1}
   - 靜態圖：夾角三種情形、不同內積的單位圓、投影到向量、投影到平面、函數空間的投影
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/linear-algebra/inner-product-projection.c 原封不動取出
  const CODE_P = [
    "Frac dot(const Frac x[], const Frac y[], int n) {",
    "  Frac s = frac(0, 1);",
    "  for (int i = 0; i < n; i++) s = fadd(s, fmul(x[i], y[i]));",
    "  return s;",
    "}",
    "int projOnto(const Frac a[], const Frac b[], int n, Frac *c, Frac p[], Frac e[]) {",
    "  Frac ab = dot(a, b, n);                      /* a·b：b 在 a 方向上有多少 */",
    "  Frac aa = dot(a, a, n);                      /* a·a = ‖a‖²：用來把 a 的長度除掉 */",
    "  if (isZero(aa)) return 0;                    /* a = 0 沒有方向，投影無定義 */",
    "  *c = fdiv(ab, aa);                           /* p 是 a 的幾倍 */",
    "  for (int i = 0; i < n; i++) {",
    "    p[i] = fmul(*c, a[i]);                     /* 投影 p 落在 a 所在的直線上 */",
    "    e[i] = fsub(b[i], p[i]);                   /* 誤差 e = b − p，會和 a 垂直 */",
    "  }",
    "  return 1;",
    "}",
    "int projPlane(const Frac u1[], const Frac u2[], const Frac b[], int n, Frac p[], Frac e[]) {",
    "  Frac c1, c2, p1[MAXN], p2[MAXN], tmp[MAXN];",
    "  if (!isZero(dot(u1, u2, n))) return 0;       /* 不正交：逐方向相加會算錯 */",
    "  if (!projOnto(u1, b, n, &c1, p1, tmp)) return 0;",
    "  if (!projOnto(u2, b, n, &c2, p2, tmp)) return 0;",
    "  for (int i = 0; i < n; i++) {",
    "    p[i] = fadd(p1[i], p2[i]);                 /* p = c1·u1 + c2·u2 */",
    "    e[i] = fsub(b[i], p[i]);                   /* e 同時垂直於 u1 和 u2 */",
    "  }",
    "  return 1;",
    "}"
  ];
  const CODE_C = [
    "int checkSymmetric(IP ip, int bad[2][2]) {",
    "  for (int i = 0; i < NG; i++)",
    "    for (int j = 0; j < NG; j++)",
    "      if (ip(G[i], G[j]) != ip(G[j], G[i])) {  /* ⟨u, v⟩ ≠ ⟨v, u⟩ */",
    "        bad[0][0] = G[i][0]; bad[0][1] = G[i][1];",
    "        bad[1][0] = G[j][0]; bad[1][1] = G[j][1];",
    "        return 0;",
    "      }",
    "  return 1;",
    "}",
    "int checkLinear(IP ip, int bad[3][2], int *k) {",
    "  const int ks[2] = { -1, 2 };",
    "  for (int i = 0; i < NS; i++)",
    "    for (int j = 0; j < NS; j++) {",
    "      for (int t = 0; t < 2; t++) {            /* 純量倍：⟨ku, v⟩ = k⟨u, v⟩ */",
    "        int ku[2] = { ks[t] * G[i][0], ks[t] * G[i][1] };",
    "        if (ip(ku, G[j]) != ks[t] * ip(G[i], G[j])) {",
    "          *k = ks[t];",
    "          bad[0][0] = G[i][0]; bad[0][1] = G[i][1];",
    "          bad[1][0] = G[j][0]; bad[1][1] = G[j][1];",
    "          return 0;",
    "        }",
    "      }",
    "      for (int l = 0; l < NS; l++) {           /* 加法：⟨u + w, v⟩ = ⟨u, v⟩ + ⟨w, v⟩ */",
    "        int s[2] = { G[i][0] + G[l][0], G[i][1] + G[l][1] };",
    "        if (ip(s, G[j]) != ip(G[i], G[j]) + ip(G[l], G[j])) {",
    "          *k = 0;",
    "          bad[0][0] = G[i][0]; bad[0][1] = G[i][1];",
    "          bad[1][0] = G[j][0]; bad[1][1] = G[j][1];",
    "          bad[2][0] = G[l][0]; bad[2][1] = G[l][1];",
    "          return 0;",
    "        }",
    "      }",
    "    }",
    "  return 1;",
    "}",
    "int checkPositive(IP ip, int bad[2]) {",
    "  const int z[2] = { 0, 0 };",
    "  if (ip(z, z) != 0) { bad[0] = 0; bad[1] = 0; return 0; }   /* ⟨0, 0⟩ 必須是 0 */",
    "  for (int i = 0; i < NG; i++)",
    "    if (ip(G[i], G[i]) <= 0) {                 /* u ≠ 0 卻 ⟨u, u⟩ ≤ 0 */",
    "      bad[0] = G[i][0]; bad[1] = G[i][1];",
    "      return 0;",
    "    }",
    "  return 1;",
    "}",
    "long long matIP(const int u[2], const int v[2]) {",
    "  long long s = 0;",
    "  for (int i = 0; i < 2; i++)",
    "    for (int j = 0; j < 2; j++) s += (long long)u[i] * M[i][j] * v[j];",
    "  return s;",
    "}"
  ];
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lp = lnOf(CODE_P), lc = lnOf(CODE_C);
  // 第 k 次出現的行（三個檢查函式都有 return 1;）
  const lcNth = (s, k) => { let c = 0; return CODE_C.findIndex((l) => l.includes(s) && ++c === k) + 1; };
  const LP = {
    ab: [lp("Frac ab = dot(a, b, n);"), lp("s = fadd(s, fmul(x[i], y[i]));")],
    aa: lp("Frac aa = dot(a, a, n);"),
    c: lp("*c = fdiv(ab, aa);"),
    p: lp("p[i] = fmul(*c, a[i]);"),
    e: lp("e[i] = fsub(b[i], p[i]);"),
    ret: lp("return 1;"),
    orth: lp("if (!isZero(dot(u1, u2, n))) return 0;"),
    p1: lp("if (!projOnto(u1, b, n, &c1, p1, tmp)) return 0;"),
    p2: lp("if (!projOnto(u2, b, n, &c2, p2, tmp)) return 0;"),
    sum: lp("p[i] = fadd(p1[i], p2[i]);"),
    pe: lp("/* e 同時垂直於 u1 和 u2 */"),
  };
  const LC = {
    sym: [lc("int checkSymmetric"), lc("if (ip(G[i], G[j]) != ip(G[j], G[i]))")],
    symBad: lc("bad[0][0] = G[i][0]; bad[0][1] = G[i][1];"),
    symOk: lcNth("return 1;", 1),
    linOk: lcNth("return 1;", 2),
    posOk: lcNth("return 1;", 3),
    linK: lc("if (ip(ku, G[j]) != ks[t] * ip(G[i], G[j]))"),
    linAdd: lc("if (ip(s, G[j]) != ip(G[i], G[j]) + ip(G[l], G[j]))"),
    linBadK: lc("*k = ks[t];"),
    linBadAdd: lc("*k = 0;"),
    pos0: lc("if (ip(z, z) != 0)"),
    pos: lc("if (ip(G[i], G[i]) <= 0)"),
    posBad: lc("bad[0] = G[i][0]; bad[1] = G[i][1];"),
    mat: lc("s += (long long)u[i] * M[i][j] * v[j];"),
  };

  // ---------- BigInt 分數（精確計算，不怕溢位）----------
  const babs = (a) => (a < 0n ? -a : a);
  const bgcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a || 1n; };
  const F = (n, d = 1n) => { n = BigInt(n); d = BigInt(d); if (d < 0n) { n = -n; d = -d; } const g = bgcd(n, d); return { n: n / g, d: d / g }; };
  const add = (x, y) => F(x.n * y.d + y.n * x.d, x.d * y.d);
  const sub = (x, y) => F(x.n * y.d - y.n * x.d, x.d * y.d);
  const mul = (x, y) => F(x.n * y.n, x.d * y.d);
  const div = (x, y) => F(x.n * y.d, x.d * y.n);
  const isZ = (x) => x.n === 0n;
  const num = (x) => Number(x.n) / Number(x.d);
  const S = (x) => (x.d === 1n ? String(x.n) : `${x.n}/${x.d}`).replace("-", "−");
  const PS = (x) => (x.n < 0n || x.d !== 1n ? `(${S(x)})` : S(x));       // 乘法裡加括號
  const V = (v) => "(" + v.map(S).join(", ") + ")";
  const dotF = (x, y) => x.reduce((s, xi, i) => add(s, mul(xi, y[i])), F(0));
  const scale = (c, v) => v.map((x) => mul(c, x));
  const vsub = (x, y) => x.map((xi, i) => sub(xi, y[i]));
  const vadd = (x, y) => x.map((xi, i) => add(xi, y[i]));
  const isZV = (v) => v.every(isZ);
  // 「x·y = x₁y₁ + ⋯ = 值」：展開式太長就只寫結果
  const dotText = (name, x, y) => {
    const val = S(dotF(x, y));
    const terms = x.map((xi, i) => `${PS(xi)}·${PS(y[i])}`).join(" + ");
    const full = `${name} = ${terms} = ${val}`;
    return full.length <= 38 ? full : `${name} = ${val}`;
  };
  const vecText = (lhs, v) => { const s = `${lhs} = ${V(v)}`; return s.length <= 40 ? s : `${lhs} ≈ (${v.map((x) => num(x).toFixed(2).replace("-", "−")).join(", ")})`; };
  const SUBS = ["₁", "₂", "₃"];

  // 「2,1; 1,3」→ 向量陣列；錯誤時回傳中文訊息
  function parseVecs(text, count, names) {
    const parts = text.trim().split(/\s*;\s*/).filter(Boolean);
    if (parts.length !== count) return `要輸入 ${count} 個向量（${names.join("、")}），向量之間用分號 ; 隔開，例如 ${count === 2 ? "2,1; 1,3" : "-1,0,1; 2,1,2; 12,-1,2"}。`;
    const vs = [];
    for (const p of parts) {
      const toks = p.split(/[\s,]+/).filter(Boolean);
      if (toks.length < 2 || toks.length > 3) return `「${esc(p)}」要是 2 維或 3 維向量，分量用逗號隔開。`;
      const v = [];
      for (const t of toks) {
        const m = /^(-?\d+)(?:\/(-?\d+))?$/.exec(t);
        if (!m) return `「${esc(t)}」不是整數或分數（例如 3、-2、1/2）。`;
        const d = m[2] ? +m[2] : 1;
        if (d === 0) return "分母不能是 0。";
        if (Math.abs(+m[1]) > 99 || Math.abs(d) > 99) return "分子、分母請在 −99～99 之間。";
        const f = F(+m[1], d);
        if (Math.abs(num(f)) > 30) return "每個分量請在 −30～30 之間，圖才畫得清楚。";
        v.push(f);
      }
      vs.push(v);
    }
    if (vs.some((v) => v.length !== vs[0].length)) return "所有向量的維度要相同（都是 2 維或都是 3 維）。";
    return vs;
  }

  // ---------- 2D / 3D 座標：3D 用斜投影，x₁ 往左下、x₂ 往右、x₃ 往上 ----------
  const DIR = { 2: [[1, 0], [0, -1]], 3: [[-0.55, 0.42], [1, 0], [0, -1]] };
  const flat = (v, dim) => { let x = 0, y = 0; v.forEach((c, i) => { x += c * DIR[dim][i][0]; y += c * DIR[dim][i][1]; }); return [x, y]; };
  function makeView(proj, pts, box) {         // proj：3D/2D 點 → 平面座標（尚未縮放）
    const [X0, Y0, X1, Y1] = box;
    const fl = pts.map(proj).concat([[0, 0]]);
    let xmin = Math.min(...fl.map((p) => p[0])), xmax = Math.max(...fl.map((p) => p[0]));
    let ymin = Math.min(...fl.map((p) => p[1])), ymax = Math.max(...fl.map((p) => p[1]));
    const w = Math.max(xmax - xmin, 1e-9), h = Math.max(ymax - ymin, 1e-9);
    const s = Math.min((X1 - X0) / w, (Y1 - Y0) / h, 160);
    const ox = (X0 + X1) / 2 - s * (xmin + xmax) / 2, oy = (Y0 + Y1) / 2 - s * (ymin + ymax) / 2;
    return (v) => { const [x, y] = proj(v); return [ox + s * x, oy + s * y]; };
  }

  // =====================================================================
  // 動畫 1：投影到向量／投影到平面
  // =====================================================================
  register("ip-proj", function (root) {
    const W = 860, H = 440, BOX = [40, 40, 420, 410], RX = 465;
    const player = new Player(root, {
      title: "Orthogonal Projection 正交投影",
      width: W, height: H, code: CODE_P, wide: true,
      legend: [["compare", "a（或 u₁、u₂）"], ["visited", "b"], ["new", "各方向的投影"], ["found", "投影 p"], ["removed", "誤差 e = b − p"], ["active", "錯誤做法"]],
    });

    // 每次執行換一個 tag，避免上一段動畫的元素補間到新位置
    // fl：要放得進畫面的點（浮點數）；cam：自訂的投影（投影到平面時讓平面當「地板」），有 cam 時不畫座標軸
    function scene(dim, fl, tag, cam) {
      const ext = cam ? [] : [0, 1, 2].slice(0, dim).map((i) => Math.max(1, ...fl.map((v) => Math.abs(v[i]))) * 1.15);
      const axisPts = [];
      ext.forEach((e, i) => { const p = [0, 0, 0].slice(0, dim), q = p.slice(); p[i] = e; q[i] = -e * (dim === 3 ? 0.35 : 1); axisPts.push(p, q); });
      const view = makeView(cam || ((v) => flat(v, dim)), fl.concat(axisPts), BOX);
      return { view, ext, tag };
    }

    function frameBase(sc, dim, caption, line, items, rows) {
      const nodes = [], edges = [], labels = [], T = sc.tag;
      const node = (id, xy, st, r) => nodes.push({ id: id + T, label: "", x: xy[0], y: xy[1], r: r || 0.5, state: st || "muted" });
      const O = sc.view([0, 0, 0].slice(0, dim));
      node("O", O, "default", 3);
      // 座標軸
      sc.ext.forEach((e, i) => {
        const p = [0, 0, 0].slice(0, dim), q = p.slice(); p[i] = e; q[i] = -e * (dim === 3 ? 0.35 : 1);
        const P = sc.view(p), Q = sc.view(q);
        node("ax+" + i, P); node("ax-" + i, Q);
        edges.push({ from: "ax-" + i + T, to: "ax+" + i + T, state: "muted" });
        labels.push({ id: "axl" + i, x: P[0] + (i === 0 && dim === 3 ? -12 : 10), y: P[1] + (i === 0 && dim === 3 ? 10 : i === dim - 1 ? -10 : 0), text: "x" + SUBS[i], anchor: "middle" });
      });
      // 箭頭尖端的標籤：沿箭頭方向往外推，side = ±1 時再往垂直方向偏，避免和重疊的箭頭撞在一起
      const tipLabel = (id, v, text, cls, side) => {
        const P = sc.view(v.map(num)); let dx = P[0] - O[0], dy = P[1] - O[1]; const L = Math.hypot(dx, dy);
        if (L < 1) { dx = 0.7; dy = 0.7; } else { dx /= L; dy /= L; }
        const sd = side || 0, along = sd ? 6 : 16;
        labels.push({ id, x: P[0] + dx * along - dy * sd * 16, y: P[1] + dy * along + dx * sd * 16, text, cls: cls == null ? "strong" : cls });
      };
      items.forEach((it) => {
        if (it.kind === "vec") {               // 從原點出發的箭頭
          const P = sc.view(it.v.map(num));
          node(it.id, P);
          if (!isZV(it.v)) edges.push({ from: "O" + T, to: it.id + T, state: it.st, directed: true });
          if (it.label && !isZV(it.v)) tipLabel("l" + it.id, it.v, it.label, it.cls, it.side);   // 零向量不畫箭頭也不標
        } else if (it.kind === "seg") {        // 兩點之間（誤差、平行四邊形補線）
          const A = sc.view(it.from.map(num)), B = sc.view(it.to.map(num));
          node(it.id + "s", A); node(it.id + "t", B);
          edges.push({ from: it.id + "s" + T, to: it.id + "t" + T, state: it.st, dashed: !!it.dashed, directed: !!it.arrow });
          if (it.label) {
            const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2; let nx = -(B[1] - A[1]), ny = B[0] - A[0]; const L = Math.hypot(nx, ny) || 1;
            const sgn = it.side || 1;
            labels.push({ id: "l" + it.id, x: mx + sgn * nx / L * 16, y: my + sgn * ny / L * 16, text: it.label, cls: it.cls || "strong" });
          }
        } else if (it.kind === "line") {       // 經過原點的直線 span{a}
          const d = it.v.map(num), L = Math.hypot(...d), R = it.len / L;
          const A = sc.view(d.map((x) => -x * R)), B = sc.view(d.map((x) => x * R));
          node(it.id + "s", A); node(it.id + "t", B);
          edges.push({ from: it.id + "s" + T, to: it.id + "t" + T, state: "muted", dashed: true });
          labels.push({ id: "l" + it.id, x: A[0], y: A[1] + (A[1] > B[1] ? 16 : -16), text: it.label, anchor: "middle" });   // 標在負方向那一端，離 a 遠一點
        } else if (it.kind === "plane") {      // span{u1, u2} 畫成平行四邊形
          const c = it.corners.map((q) => sc.view(q));
          c.forEach((p, i) => node("pl" + i, p));
          for (let i = 0; i < 4; i++) edges.push({ from: "pl" + i + T, to: "pl" + ((i + 1) % 4) + T, state: "muted", dashed: true });
          const top = c.reduce((m, q) => (q[1] < m[1] ? q : m));
          labels.push({ id: "lpl", x: top[0], y: top[1] - 12, text: "span{u₁, u₂}", anchor: "middle" });
        } else if (it.kind === "right") {      // 直角記號：在 p 點，沿 a 方向與 e 方向各 10px
          const P = sc.view(it.at.map(num)), A = sc.view(it.at.map((x, i) => num(x) + num(it.d1[i]))), B = sc.view(it.at.map((x, i) => num(x) + num(it.d2[i])));
          const u = [A[0] - P[0], A[1] - P[1]], w = [B[0] - P[0], B[1] - P[1]];
          const lu = Math.hypot(...u) || 1, lw = Math.hypot(...w) || 1;
          const q1 = [P[0] + u[0] / lu * 10, P[1] + u[1] / lu * 10], q3 = [P[0] + w[0] / lw * 10, P[1] + w[1] / lw * 10];
          const q2 = [q1[0] + w[0] / lw * 10, q1[1] + w[1] / lw * 10];
          node("ra1", q1); node("ra2", q2); node("ra3", q3);
          edges.push({ from: "ra1" + T, to: "ra2" + T, state: "muted" }, { from: "ra2" + T, to: "ra3" + T, state: "muted" });
        }
      });
      // r[2]：完整式子太長（分數很長）時改用的短版，避免超出畫面
      rows.forEach((r, k) => labels.push({ id: "row" + k, x: RX, y: 48 + k * 28, text: r[0].length > 44 && r[2] ? r[2] : r[0], cls: r[1] || "", anchor: "start" }));
      return { nodes, edges, labels, caption, line };
    }

    // ---------- 投影到一個向量 ----------
    function runVector(a, b) {
      const dim = a.length, tag = Math.random().toString(36).slice(2, 6);
      const ab = dotF(a, b), aa = dotF(a, a), c = div(ab, aa);
      const p = scale(c, a), e = vsub(b, p), ea = dotF(e, a);
      const bb = dotF(b, b), pp = dotF(p, p), ee = dotF(e, e);
      const len = 1.15 * Math.max(Math.hypot(...a.map(num)), Math.hypot(...p.map(num)), Math.hypot(...b.map(num)));
      const la = len / Math.hypot(...a.map(num));
      const sc = scene(dim, [a, b, p].map((v) => v.map(num)).concat([a.map((x) => num(x) * la), a.map((x) => -num(x) * la)]), tag);
      const rec = new Recorder();
      const rows = [[`a = ${V(a)}`, "title"], [`b = ${V(b)}`, "title"]];
      const base = (o) => {
        const it = [{ kind: "line", id: "ln", v: a, len, label: "span{a}" }];
        if (o.e) it.push({ kind: "seg", id: "e", from: p, to: b, st: "removed", label: "e", cls: "warn" });
        if (o.right && !isZV(p) && !isZV(e)) it.push({ kind: "right", at: p, d1: scale(F(-1), p), d2: e });
        it.push({ kind: "vec", id: "a", v: a, st: o.aSt || "compare", label: "a" });
        it.push({ kind: "vec", id: "b", v: b, st: o.bSt || "visited", label: "b" });
        if (o.p) it.push({ kind: "vec", id: "p", v: p, st: "found", label: "p", cls: "ok", side: 1 });
        return it;
      };
      const push = (cap, line, o) => rec.push(frameBase(sc, dim, cap, line, base(o), rows.slice()));

      push(`要把 b 投影到 a 所在的直線 span{a}：找直線上離 b 最近的點 p = c·a。關鍵條件是誤差 e = b − p 要和 a <b>垂直</b>，也就是 (b − c·a)·a = 0，解出 c = (a·b)/(a·a)。`, null, {});
      rows.push([dotText("a·b", a, b)]);
      push(`a·b = ${S(ab)}：${isZ(ab) ? "等於 0，b 和 a 已經垂直，投影會是零向量。" : ab.n > 0n ? "大於 0，b 和 a 夾銳角，投影會落在 a 的同方向。" : "小於 0，b 和 a 夾鈍角，投影會落在 a 的反方向。"}`, LP.ab, { aSt: "active", bSt: "active" });
      rows.push([dotText("a·a", a, a)]);
      push(`a·a = ‖a‖² = ${S(aa)}。除以它是為了把 a 自己的長度消掉：a 放大幾倍，投影都不會變。`, LP.aa, { aSt: "active" });
      rows.push([`c = a·b / a·a = ${S(ab)}/${S(aa)} = ${S(c)}`, "", `c = a·b / a·a = ${S(c)}`]);
      push(`係數 c = (a·b)/(a·a) = <b>${S(c)}</b>：p 是 a 的 ${S(c)} 倍。純量投影（帶正負號的長度）是 a·b/‖a‖ = c‖a‖。`, LP.c, {});
      rows.push([vecText("p = c·a", p), "ok"]);
      push(`投影 p = c·a = <b>${V(p)}</b>，一定落在直線 span{a} 上。${isZ(c) ? "c = 0，p 是零向量：b ⟂ a 時，b 在 a 方向上沒有分量。" : ""}`, LP.p, { p: true });
      rows.push([vecText("e = b − p", e), "warn"]);
      push(`誤差 e = b − p = <b>${V(e)}</b>，也就是 b 「垂直於 a 的分量」。b = p + e 把 b 拆成平行 a 和垂直 a 兩部分。${isZV(e) ? "e = 0：b 本來就在直線上，投影就是 b 自己。" : ""}`, LP.e, { p: true, e: true });
      rows.push([dotText("e·a", e, a), isZ(ea) ? "ok" : "warn"]);
      rows.push([`‖b‖² = ‖p‖² + ‖e‖²：${S(bb)} = ${S(pp)} + ${S(ee)}`, "", "‖b‖² = ‖p‖² + ‖e‖²（成立）"]);
      push(`驗證 e·a = ${S(ea)}：e 和 a 垂直，這就是 c 的定義條件。所以畢氏定理成立：‖b‖² = ${S(bb)} = ${S(pp)} + ${S(ee)}。`, LP.ret, { p: true, e: true, right: true });
      rows.push([`b 到直線的距離² = ‖e‖² = ${S(ee)}`, "ok", `距離² ‖e‖² ≈ ${num(ee).toFixed(4)}`]);
      push(`總結：直線上離 b 最近的點是 p = ${V(p)}，最短距離平方 ‖e‖² = ${S(ee)}。直線上任一其他點 q 都有 ‖b − q‖² = ‖e‖² + ‖p − q‖² &gt; ‖e‖²。`, null, { p: true, e: true, right: true });
      return rec.frames;
    }

    // ---------- 投影到 span{u1, u2} ----------
    function runPlane(u1, u2, b) {
      const dim = b.length, tag = Math.random().toString(36).slice(2, 6);
      const d12 = dotF(u1, u2), b1 = dotF(b, u1), n1 = dotF(u1, u1), b2 = dotF(b, u2), n2 = dotF(u2, u2);
      const c1 = div(b1, n1), c2 = div(b2, n2), p1 = scale(c1, u1), p2 = scale(c2, u2);
      const naive = vadd(p1, p2);
      // 正確的投影：解 Gram 方程組 [u1·u1 u1·u2; u2·u1 u2·u2] c = [u1·b; u2·b]
      const det = sub(mul(n1, n2), mul(d12, d12));
      const indep = !isZ(det);
      const g1 = indep ? div(sub(mul(b1, n2), mul(d12, b2)), det) : null;
      const g2 = indep ? div(sub(mul(n1, b2), mul(d12, b1)), det) : null;
      const p = indep ? vadd(scale(g1, u1), scale(g2, u2)) : naive;
      const e = vsub(b, p), ee = dotF(e, e);
      const ew = vsub(b, naive);
      // 平行四邊形只要包住 0、u₁、u₂ 和各個投影就好（在 u₁、u₂ 座標下取範圍再留邊）
      const cs = [[0, 0], [1, 0], [0, 1], [num(c1), 0], [0, num(c2)], [num(c1), num(c2)]];
      if (indep) cs.push([num(g1), num(g2)]);
      const rng = (k) => { const lo = Math.min(...cs.map((q) => q[k])), hi = Math.max(...cs.map((q) => q[k])), m = 0.18 * (hi - lo) + 0.15; return [lo - m, hi + m]; };
      const [lo1, hi1] = rng(0), [lo2, hi2] = rng(1);
      const corner = (s1, s2) => u1.map((x, i) => s1 * num(x) + s2 * num(u2[i]));
      const corners = [corner(hi1, hi2), corner(hi1, lo2), corner(lo1, lo2), corner(lo1, hi2)];
      // 3D 且 u₁、u₂ 獨立時換個視角：平面當地板（w₁ 往右、w₂ 往右上），法向量朝上，b 在平面上方
      let cam = null;
      if (dim === 3 && indep) {
        const f1 = u1.map(num), f2 = u2.map(num), dd = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
        const w1 = f1.map((x) => x / Math.sqrt(dd(f1, f1)));
        const t2 = f2.map((x, i) => x - dd(f2, w1) * w1[i]), w2 = t2.map((x) => x / Math.sqrt(dd(t2, t2)));
        let nv = [w1[1] * w2[2] - w1[2] * w2[1], w1[2] * w2[0] - w1[0] * w2[2], w1[0] * w2[1] - w1[1] * w2[0]];
        if (dd(nv, b.map(num)) < 0) nv = nv.map((x) => -x);
        cam = (v) => { const a1 = dd(v, w1), a2 = dd(v, w2), a3 = dd(v, nv); return [a1 + 0.5 * a2, -0.5 * a2 - a3]; };
      }
      const sc = scene(dim, [u1, u2, b, p, p1, p2, naive].map((v) => v.map(num)).concat(corners), tag, cam);
      const rec = new Recorder();
      const rows = [[`u₁ = ${V(u1)}`, "title"], [`u₂ = ${V(u2)}`, "title"], [`b = ${V(b)}`, "title"]];
      const base = (o) => {
        const it = [{ kind: "plane", corners }];
        if (o.comp) it.push({ kind: "seg", id: "c1", from: p1, to: o.comp, st: "muted", dashed: true }, { kind: "seg", id: "c2", from: p2, to: o.comp, st: "muted", dashed: true });
        if (o.ew) it.push({ kind: "seg", id: "ew", from: naive, to: b, st: "active", dashed: true, label: "e′", cls: "warn", side: -1 });
        if (o.e) it.push({ kind: "seg", id: "e", from: p, to: b, st: "removed", label: "e", cls: "warn" });
        if (o.right && !isZV(e) && !isZV(p)) it.push({ kind: "right", at: p, d1: scale(F(-1), p), d2: e });
        it.push({ kind: "vec", id: "u1", v: u1, st: o.u1St || "compare", label: "u₁" });
        it.push({ kind: "vec", id: "u2", v: u2, st: o.u2St || "compare", label: "u₂" });
        it.push({ kind: "vec", id: "b", v: b, st: "visited", label: "b" });
        if (o.p1) it.push({ kind: "vec", id: "p1", v: p1, st: "new", label: "p₁", cls: "", side: -1 });
        if (o.p2) it.push({ kind: "vec", id: "p2", v: p2, st: "new", label: "p₂", cls: "", side: -1 });
        if (o.pw) it.push({ kind: "vec", id: "pw", v: naive, st: "active", label: "p′", cls: "warn", side: 1 });
        if (o.p) it.push({ kind: "vec", id: "p", v: p, st: "found", label: "p", cls: "ok", side: 1 });
        return it;
      };
      const push = (cap, line, o) => rec.push(frameBase(sc, dim, cap, line, base(o), rows.slice()));

      push(`要把 b 投影到 u₁、u₂ 張成的平面上。如果 u₁ ⟂ u₂，投影 = b 在 u₁ 方向的投影 + b 在 u₂ 方向的投影，兩個方向各算各的；先檢查它們是否正交。`, null, {});
      rows.push([dotText("u₁·u₂", u1, u2), isZ(d12) ? "ok" : "warn"]);
      if (!isZ(d12)) {
        push(`u₁·u₂ = ${S(d12)} ≠ 0：兩個方向<b>不正交</b>，projPlane() 直接回傳 0。下面示範如果硬要逐方向相加，會錯在哪裡。`, LP.orth, { u1St: "active", u2St: "active" });
        rows.push([`c₁ = ${S(b1)}/${S(n1)} = ${S(c1)}，c₂ = ${S(b2)}/${S(n2)} = ${S(c2)}`, "", `c₁ = ${S(c1)}，c₂ = ${S(c2)}`]);
        rows.push([vecText("p′ = c₁u₁ + c₂u₂", naive), "warn"]);
        push(`錯誤做法：各自投影再相加，得 p′ = ${V(naive)}（橘色）。u₁、u₂ 有重疊的方向，這部分被重複計算了。`, null, { p1: true, p2: true, pw: true });
        const ew1 = dotF(ew, u1), ew2 = dotF(ew, u2);
        rows.push([`e′ = b − p′：e′·u₁ = ${S(ew1)}，e′·u₂ = ${S(ew2)}`, "warn", "e′ = b − p′ 沒有垂直於 u₁、u₂"]);
        push(`檢查 e′ = b − p′：e′·u₁ = ${S(ew1)}、e′·u₂ = ${S(ew2)}，${isZ(ew1) && isZ(ew2) ? "剛好都為 0（b 的位置特殊），但一般不會這麼巧。" : "<b>不全為 0</b>，e′ 沒有垂直於平面，p′ 不是最近點。"}`, null, { pw: true, ew: true });
        if (!indep) {
          rows.push(["u₁、u₂ 平行：只張成一條直線", "warn"]);
          push(`u₁、u₂ 互為倍數，只張成一條直線，請改用「投影到向量」模式。`, null, { pw: true });
          return rec.frames;
        }
        rows.push([`解 Gram 方程組：c = (${S(g1)}, ${S(g2)})`, "", "解 Gram 方程組得 c₁、c₂"]);
        rows.push([vecText("p = c₁u₁ + c₂u₂", p), "ok"]);
        rows.push([`e = ${V(e)}，‖e‖² = ${S(ee)}`, "ok", `‖e‖² = ${S(ee).length > 20 ? num(ee).toFixed(4) : S(ee)}`]);
        push(`正確做法：讓誤差同時垂直 u₁、u₂，解 [u₁·u₁ u₁·u₂; u₂·u₁ u₂·u₂]c = [u₁·b; u₂·b]，得 c = (${S(g1)}, ${S(g2)})，p = <b>${V(p)}</b>（綠色）。也可以先用 Gram–Schmidt 把 u₂ 正交化再逐方向相加。`, null, { pw: true, p: true, e: true, right: true });
        return rec.frames;
      }
      push(`u₁·u₂ = 0：兩個方向互相垂直，可以各算各的再相加。`, LP.orth, { u1St: "active", u2St: "active" });
      rows.push([`c₁ = b·u₁ / u₁·u₁ = ${S(b1)}/${S(n1)} = ${S(c1)}`, "", `c₁ = b·u₁ / u₁·u₁ = ${S(c1)}`]);
      rows.push([vecText("p₁ = c₁u₁", p1)]);
      push(`b 投影到 u₁：c₁ = (b·u₁)/(u₁·u₁) = ${S(b1)}/${S(n1)} = ${S(c1)}，p₁ = ${V(p1)}（紫色，在 u₁ 的直線上）。`, LP.p1, { u1St: "active", p1: true });
      rows.push([`c₂ = b·u₂ / u₂·u₂ = ${S(b2)}/${S(n2)} = ${S(c2)}`, "", `c₂ = b·u₂ / u₂·u₂ = ${S(c2)}`]);
      rows.push([vecText("p₂ = c₂u₂", p2)]);
      push(`b 投影到 u₂：c₂ = (b·u₂)/(u₂·u₂) = ${S(b2)}/${S(n2)} = ${S(c2)}，p₂ = ${V(p2)}。`, LP.p2, { u2St: "active", p1: true, p2: true });
      rows.push([vecText("p = p₁ + p₂", p), "ok"]);
      push(`相加：p = p₁ + p₂ = <b>${V(p)}</b>（平行四邊形的對角線）。${dim === 2 ? "在 ℝ² 中兩個正交的非零向量張成整個平面，所以 p 就是 b 本身。" : ""}`, LP.sum, { p1: true, p2: true, comp: p, p: true });
      const e1 = dotF(e, u1), e2 = dotF(e, u2);
      rows.push([vecText("e = b − p", e), "warn"]);
      rows.push([`e·u₁ = ${S(e1)}，e·u₂ = ${S(e2)}`, "ok"]);
      push(`誤差 e = b − p = ${V(e)}：e·u₁ = ${S(e1)}、e·u₂ = ${S(e2)}，e 垂直於 u₁ 和 u₂，所以垂直於整個平面。`, LP.pe, { p1: true, p2: true, comp: p, p: true, e: true, right: true });
      rows.push([`b 到平面的距離² = ‖e‖² = ${S(ee)}`, "ok", `距離² ‖e‖² ≈ ${num(ee).toFixed(4)}`]);
      push(`總結：平面上離 b 最近的點是 p = ${V(p)}，距離平方 ${S(ee)}；‖b‖² = ${S(dotF(b, b))} = ‖p‖² + ‖e‖² = ${S(dotF(p, p))} + ${S(ee)}。這就是「正交基底 ⇒ 逐方向投影相加」，Gram–Schmidt 正是先把基底變成正交再用這個公式。`, null, { p: true, e: true, right: true });
      return rec.frames;
    }

    let mode = "vec";
    const DEF = { vec: "2,1; 1,3", plane: "-1,0,1; 2,1,2; 12,-1,2" };
    const PRESETS = [
      ["示範 2D", "vec", "2,1; 1,3"],
      ["3D 分數", "vec", "2,1,2; 1,2,2"],
      ["鈍角（c < 0）", "vec", "3,1; -2,1"],
      ["b ⟂ a", "vec", "1,2,2; 2,-1,0"],
      ["b 在直線上", "vec", "1,1/2; -2,-1"],
      ["平面（nycu-110-math-9-e）", "plane", "-1,0,1; 2,1,2; 12,-1,2"],
      ["平面（不正交）", "plane", "1,0,0; 1,1,0; 2,3,4"],
    ];
    const input = ui.input(player, { placeholder: "a; b，例如 2,1; 1,3", value: DEF.vec, width: 220 });
    const showErr = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = () => {
      if (mode === "vec") {
        const vs = parseVecs(input.value, 2, ["a", "b"]);
        if (typeof vs === "string") return showErr(vs);
        if (isZV(vs[0])) return showErr("a 不能是零向量：零向量沒有方向，a·a = 0，係數 (a·b)/(a·a) 無定義。");
        player.load(runVector(vs[0], vs[1]));
      } else {
        const vs = parseVecs(input.value, 3, ["u₁", "u₂", "b"]);
        if (typeof vs === "string") return showErr(vs);
        if (isZV(vs[0]) || isZV(vs[1])) return showErr("u₁、u₂ 都不能是零向量（u·u = 0 無法除）。");
        player.load(runPlane(vs[0], vs[1], vs[2]));
      }
    };
    ui.button(player, "投影", go);
    const tog = ui.button(player, "模式：投影到向量", () => {
      mode = mode === "vec" ? "plane" : "vec";
      tog.textContent = mode === "vec" ? "模式：投影到向量" : "模式：投影到平面";
      input.placeholder = mode === "vec" ? "a; b，例如 2,1; 1,3" : "u₁; u₂; b";
      input.value = DEF[mode]; go();
    }, "ghost");
    PRESETS.forEach(([k, m, v]) => ui.button(player, k, () => {
      mode = m; tog.textContent = m === "vec" ? "模式：投影到向量" : "模式：投影到平面";
      input.placeholder = m === "vec" ? "a; b，例如 2,1; 1,3" : "u₁; u₂; b";
      input.value = v; go();
    }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const vs0 = parseVecs(DEF.vec, 2, ["a", "b"]);
    const demo = runVector(vs0[0], vs0[1]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：b = (1, 3) 投影到 a = (2, 1) 的直線上，逐步算 a·b、a·a、係數 c、投影 p、誤差 e，最後驗證 e ⟂ a。可以自己輸入「a; b」（2 或 3 維，可用分數），或按「模式」切換成投影到兩個正交向量張成的平面（輸入「u₁; u₂; b」）。";
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 動畫 2：這個式子是不是內積？
  // =====================================================================
  const R = 9;
  const GRID = (() => {                        // 和 buildGrid() 相同的順序：|x| + |y| 由小到大
    const g = []; let ns = 0;
    for (let s = 1; s <= 2 * R; s++) {
      if (s === 3) ns = g.length;
      for (let x = R; x >= -R; x--) {
        const r = s - Math.abs(x);
        if (r < 0 || r > R) continue;
        g.push([x, r]); if (r > 0) g.push([x, -r]);
      }
    }
    return { g, ns };
  })();
  const VI = (u) => `(${u[0]}, ${u[1]})`.replace(/-/g, "−");
  const NI = (x) => String(x).replace("-", "−");

  function checkAll(ip) {
    const { g, ns } = GRID, res = {};
    sym: {
      for (let i = 0; i < g.length; i++) for (let j = 0; j < g.length; j++)
        if (ip(g[i], g[j]) !== ip(g[j], g[i])) { res.sym = { u: g[i], v: g[j] }; break sym; }
    }
    lin: {
      for (let i = 0; i < ns; i++) for (let j = 0; j < ns; j++) {
        for (const k of [-1, 2]) {
          const ku = [k * g[i][0], k * g[i][1]];
          if (ip(ku, g[j]) !== k * ip(g[i], g[j])) { res.lin = { k, u: g[i], v: g[j] }; break lin; }
        }
        for (let l = 0; l < ns; l++) {
          const s = [g[i][0] + g[l][0], g[i][1] + g[l][1]];
          if (ip(s, g[j]) !== ip(g[i], g[j]) + ip(g[l], g[j])) { res.lin = { k: 0, u: g[i], v: g[j], w: g[l] }; break lin; }
        }
      }
    }
    if (ip([0, 0], [0, 0]) !== 0) res.pos = { u: [0, 0], zero: true };
    else for (const u of g) if (ip(u, u) <= 0) { res.pos = { u }; break; }
    return res;
  }

  register("ip-check", function (root) {
    const W = 860, H = 420, CX = 210, CY = 215, HALF = 175, BXc = 640;
    const player = new Player(root, {
      title: "Inner Product Checker 內積檢查器",
      width: W, height: H, code: CODE_C, wide: true,
      legend: [["compare", "檢查中"], ["found", "成立／單位圓"], ["removed", "不成立／反例"], ["active", "⟨u,u⟩ = 1（非內積）"]],
    });

    const matName = (M) => {
      const terms = [];
      [[0, 0, "u₁v₁"], [0, 1, "u₁v₂"], [1, 0, "u₂v₁"], [1, 1, "u₂v₂"]].forEach(([i, j, t]) => {
        const m = M[i][j]; if (!m) return;
        const a = Math.abs(m) === 1 ? "" : String(Math.abs(m));
        terms.push((m < 0 ? (terms.length ? " − " : "−") : (terms.length ? " + " : "")) + a + t);
      });
      return "⟨u, v⟩ = " + (terms.join("") || "0");
    };
    const matForm = (M) => ({
      name: matName(M), mat: M,
      ip: (u, v) => u[0] * M[0][0] * v[0] + u[0] * M[0][1] * v[1] + u[1] * M[1][0] * v[0] + u[1] * M[1][1] * v[1],
      q: (x, y) => M[0][0] * x * x + (M[0][1] + M[1][0]) * x * y + M[1][1] * y * y,
      symWhy: "M 對稱（m₁₂ = m₂₁），所以 vᵀMu = (vᵀMu)ᵀ = uᵀMv",
      linWhy: "uᵀMv 對 u 是矩陣乘法，純量倍、加法都一定成立",
      posWhy: `m₁₁ = ${NI(M[0][0])} > 0 且 det M = ${NI(M[0][0] * M[1][1] - M[0][1] * M[1][0])} > 0，配方後 ⟨u, u⟩ > 0`,
    });
    const FORMS = {
      abs: { name: "⟨u, v⟩ = |u₁v₁| + |u₂v₂|", ip: (u, v) => Math.abs(u[0] * v[0]) + Math.abs(u[1] * v[1]), q: (x, y) => x * x + y * y,
        symWhy: "|u₁v₁| = |v₁u₁|，交換 u、v 不變", posWhy: "⟨u, u⟩ = u₁² + u₂²，只有 u = 0 時是 0" },
      plus1: { name: "⟨u, v⟩ = u₁v₁ + u₂v₂ + 1", ip: (u, v) => u[0] * v[0] + u[1] * v[1] + 1, q: null,
        symWhy: "u·v + 1 交換 u、v 不變" },
    };

    function run(form) {
      const tag = Math.random().toString(36).slice(2, 6), res = checkAll(form.ip);
      const isIP = !res.sym && !res.lin && !res.pos;
      // 單位圓 {u : ⟨u, u⟩ = 1}：沿 120 個方向，q(d) > 0 時半徑 1/√q(d)
      const K = 120, samp = [];
      let rmax = 1.2;
      if (form.q) for (let k = 0; k < K; k++) {
        const t = 2 * Math.PI * k / K, dx = Math.cos(t), dy = Math.sin(t), q = form.q(dx, dy);
        const r = q > 1e-9 ? 1 / Math.sqrt(q) : null;
        samp.push(r === null ? null : [dx * r, dy * r, r]);
        if (r !== null) rmax = Math.max(rmax, Math.min(r, 4));
      }
      if (res.pos && !res.pos.zero) rmax = Math.max(rmax, Math.min(Math.hypot(...res.pos.u), 4));
      const VIEW = rmax * 1.12, s = HALF / VIEW;
      const P = (x, y) => [CX + x * s, CY - y * s];
      const inView = (x, y) => Math.abs(x) <= VIEW && Math.abs(y) <= VIEW;

      function frame(caption, line, o) {
        const nodes = [], edges = [], labels = [], T = tag;
        const node = (id, xy, st, r) => nodes.push({ id: id + T, label: "", x: xy[0], y: xy[1], r: r || 0.5, state: st || "muted" });
        node("ax0", P(-VIEW, 0)); node("ax1", P(VIEW, 0)); node("ay0", P(0, -VIEW)); node("ay1", P(0, VIEW));
        edges.push({ from: "ax0" + T, to: "ax1" + T, state: "muted" }, { from: "ay0" + T, to: "ay1" + T, state: "muted" });
        labels.push({ id: "lx", x: P(VIEW, 0)[0] - 4, y: P(VIEW, 0)[1] + 14, text: "u₁", anchor: "end" }, { id: "ly", x: P(0, VIEW)[0] + 10, y: P(0, VIEW)[1] + 4, text: "u₂", anchor: "start" });
        // 標準單位圓（虛線）當作對照
        const C = 48;
        for (let k = 0; k < C; k++) { const t = 2 * Math.PI * k / C; node("sc" + k, P(Math.cos(t), Math.sin(t))); }
        for (let k = 0; k < C; k += 2) edges.push({ from: "sc" + k + T, to: "sc" + ((k + 1) % C) + T, state: "muted" });
        labels.push({ id: "one", x: P(1, 0)[0] + 4, y: P(1, 0)[1] + 12, text: "1", anchor: "start" });
        if (o.curve && form.q) {
          const st = isIP ? "found" : "active";
          samp.forEach((pt, k) => { if (pt && inView(pt[0], pt[1])) node("q" + k, P(pt[0], pt[1])); });
          for (let k = 0; k < K; k++) {
            const a = samp[k], b = samp[(k + 2) % K];
            if (a && b && inView(a[0], a[1]) && inView(b[0], b[1])) edges.push({ from: "q" + k + T, to: "q" + ((k + 2) % K) + T, state: st });
          }
          const any = samp.some((q) => q);
          labels.push({ id: "lq", x: 30, y: 395, text: isIP ? "綠線：這個內積下的單位圓 ⟨u, u⟩ = 1" : any ? "橘線：⟨u, u⟩ = 1 的點（不是封閉曲線）" : "沒有任何 u 使 ⟨u, u⟩ = 1", anchor: "start", cls: isIP ? "ok" : "" });
        }
        if (o.bad) {
          const u = res.pos.u;
          if (res.pos.zero) { node("bad", P(0, 0), "removed", 7); labels.push({ id: "lbad", x: P(0, 0)[0] + 12, y: P(0, 0)[1] - 14, text: "u = 0：⟨0, 0⟩ = " + NI(form.ip([0, 0], [0, 0])), anchor: "start", cls: "warn" }); }
          else {
            const k = Math.min(1, VIEW / Math.max(Math.abs(u[0]), Math.abs(u[1])));
            const tip = P(u[0] * k, u[1] * k);
            node("bad", tip, "removed", 5);
            edges.push({ from: "O0" + T, to: "bad" + T, state: "removed", directed: true });
            // 標籤放在尖端上方；尖端在右半邊就往左對齊，免得壓到右邊的公理方框
            const anc = tip[0] > CX + 40 ? "end" : tip[0] < CX - 40 ? "start" : "middle";
            labels.push({ id: "lbad", x: tip[0] + (anc === "end" ? 6 : anc === "start" ? -6 : 0), y: tip[1] - 18, text: `u = ${VI(u)}：⟨u, u⟩ = ${NI(form.ip(u, u))}`, anchor: anc, cls: "warn" });
          }
        }
        node("O0", P(0, 0), "default", 3);
        // 右側三條公理
        labels.push({ id: "form", x: BXc, y: 26, text: form.name, cls: "strong" });
        const AX = [["sym", "1. 對稱 ⟨u, v⟩ = ⟨v, u⟩"], ["lin", "2. 線性 ⟨ku + w, v⟩ = k⟨u, v⟩ + ⟨w, v⟩"], ["pos", "3. 正定 ⟨u, u⟩ > 0（u ≠ 0）"]];
        AX.forEach(([k, t], i) => {
          const y = 76 + i * 104;
          nodes.push({ id: "box" + k + T, label: t, shape: "box", x: BXc, y, w: 400, h: 36, state: o.st[k] || "muted" });
          (o.detail[k] || []).forEach((d, j) => labels.push({ id: "d" + k + j, x: BXc - 196, y: y + 32 + j * 22, text: d[0], cls: d[1] || "", anchor: "start" }));
        });
        if (o.verdict) labels.push({ id: "ver", x: BXc, y: 398, text: o.verdict[0], cls: o.verdict[1] });
        return { nodes, edges, labels, caption, line };
      }

      const rec = new Recorder(), st = {}, detail = {};
      const push = (cap, line, o = {}) => rec.push(frame(cap, line, Object.assign({ st: Object.assign({}, st), detail: Object.assign({}, detail) }, o)));
      push(`要判斷 ${esc(form.name)} 是不是 ℝ² 上的內積：三條公理（對稱、線性、正定）要<b>全部</b>成立，只要找到一個反例就不是。程式在 −9～9 的整數向量上逐一測試，找到反例就停。`, form.mat ? LC.mat : null);

      st.sym = "compare"; push("檢查對稱：所有測試向量對 (u, v) 比較 ⟨u, v⟩ 和 ⟨v, u⟩。", LC.sym);
      if (res.sym) {
        const { u, v } = res.sym; st.sym = "removed";
        detail.sym = [[`反例 u = ${VI(u)}、v = ${VI(v)}`, "warn"], [`⟨u, v⟩ = ${NI(form.ip(u, v))}，⟨v, u⟩ = ${NI(form.ip(v, u))}`, "warn"]];
        push(`<b>不對稱</b>：u = ${VI(u)}、v = ${VI(v)} 時 ⟨u, v⟩ = ${NI(form.ip(u, v))}，但 ⟨v, u⟩ = ${NI(form.ip(v, u))}。${form.mat ? "uᵀMv 型的式子對稱 ⇔ M 對稱，這裡 m₁₂ ≠ m₂₁。" : ""}`, LC.symBad);
      } else {
        st.sym = "found"; detail.sym = [["360 × 360 組測試都相等", "ok"], [form.symWhy || "", ""]];
        push(`對稱成立：${form.symWhy}。`, LC.symOk);
      }

      st.lin = "compare"; push("檢查線性：先試純量倍 ⟨ku, v⟩ = k⟨u, v⟩（k = −1、2），再試加法 ⟨u + w, v⟩ = ⟨u, v⟩ + ⟨w, v⟩。", [LC.linK, LC.linAdd]);
      if (res.lin) {
        const { k, u, v, w } = res.lin; st.lin = "removed";
        if (k) {
          const ku = [k * u[0], k * u[1]];
          const kk = k === -1 ? "−" : NI(k);
          detail.lin = [[`反例 k = ${NI(k)}、u = ${VI(u)}、v = ${VI(v)}`, "warn"], [`⟨${kk}u, v⟩ = ${NI(form.ip(ku, v))}，${kk}⟨u, v⟩ = ${NI(k * form.ip(u, v))}`, "warn"]];
          push(`<b>不線性</b>：k = ${NI(k)}、u = ${VI(u)}、v = ${VI(v)} 時，⟨ku, v⟩ = ${NI(form.ip(ku, v))}，但 k⟨u, v⟩ = ${NI(k * form.ip(u, v))}。`, LC.linBadK);
        } else {
          const s2 = [u[0] + w[0], u[1] + w[1]];
          detail.lin = [[`反例 u = ${VI(u)}、w = ${VI(w)}、v = ${VI(v)}`, "warn"], [`⟨u + w, v⟩ = ${NI(form.ip(s2, v))} ≠ ${NI(form.ip(u, v) + form.ip(w, v))}`, "warn"]];
          push(`<b>不線性</b>：⟨u + w, v⟩ = ${NI(form.ip(s2, v))}，但 ⟨u, v⟩ + ⟨w, v⟩ = ${NI(form.ip(u, v) + form.ip(w, v))}。`, LC.linBadAdd);
        }
      } else {
        st.lin = "found"; detail.lin = [["純量倍、加法的測試都成立", "ok"], [form.linWhy || "", ""]];
        push(`線性成立：${form.linWhy}。（配合對稱性，對第二個位置也線性。）`, LC.linOk);
      }

      st.pos = "compare"; push("檢查正定：先看 ⟨0, 0⟩ 是不是 0，再對每個非零測試向量看 ⟨u, u⟩ 是否 > 0。", [LC.pos0, LC.pos]);
      if (res.pos) {
        st.pos = "removed";
        if (res.pos.zero) {
          detail.pos = [[`⟨0, 0⟩ = ${NI(form.ip([0, 0], [0, 0]))} ≠ 0`, "warn"], ["內積一定有 ⟨0, v⟩ = 0（由線性推得）", ""]];
          push(`<b>不正定</b>：⟨0, 0⟩ = ${NI(form.ip([0, 0], [0, 0]))} ≠ 0。內積由線性可推出 ⟨0, v⟩ = ⟨0·v, v⟩ = 0·⟨v, v⟩ = 0，這個式子做不到。注意它的 ⟨u, u⟩ 永遠 &gt; 0，光看「會不會負」是不夠的。`, LC.pos0, { bad: true });
        } else {
          const u = res.pos.u, val = form.ip(u, u);
          detail.pos = [[`反例 u = ${VI(u)} ≠ 0`, "warn"], [val < 0 ? `⟨u, u⟩ = ${NI(val)} < 0` : "⟨u, u⟩ = 0，但 u 不是零向量", "warn"]];
          push(`<b>不正定</b>：u = ${VI(u)} 不是零向量，但 ⟨u, u⟩ = ${NI(val)}${val < 0 ? " &lt; 0（「長度平方」變成負的）" : "：非零向量的「長度」是 0"}。${form.mat ? `uᵀMv 型要正定 ⇔ m₁₁ &gt; 0 且 det M &gt; 0；這裡 m₁₁ = ${NI(form.mat[0][0])}、det M = ${NI(form.mat[0][0] * form.mat[1][1] - form.mat[0][1] * form.mat[1][0])}。` : ""}`, LC.posBad, { bad: true, curve: true });
        }
      } else {
        st.pos = "found"; detail.pos = [["所有非零測試向量 ⟨u, u⟩ > 0", "ok"], [form.posWhy || "", ""]];
        push(`正定成立：${form.posWhy}。左邊綠線是這個內積下的「單位圓」{u : ⟨u, u⟩ = 1}。`, LC.posOk, { curve: true });
      }

      const failed = ["sym", "lin", "pos"].filter((k) => res[k]).map((k) => ({ sym: "對稱", lin: "線性", pos: "正定" })[k]);
      const verdict = isIP ? ["三條都成立：是內積", "ok"] : [`不是內積：違反${failed.join("、")}`, "warn"];
      push(isIP
        ? `結論：<b>是內積</b>。整數格點測試只是找反例的工具，真正的證明靠上面三個理由。${form.mat ? "uᵀMv 型的式子是內積 ⇔ M 是對稱正定矩陣。" : ""}綠色橢圓就是這個內積的單位圓，和虛線的標準單位圓不同。`
        : `結論：<b>不是內積</b>（違反${failed.join("、")}）。考試寫「disprove」時，舉出<b>一個</b>具體反例就夠了。`, null, { curve: true, bad: !!res.pos, verdict });
      return rec.frames;
    }

    const PRESETS = [
      ["2u₁v₁ + 3u₂v₂", "2 0; 0 3"],
      ["u₁v₁ − u₂v₂", "1 0; 0 -1"],
      ["u₁v₂ + u₂v₁", "0 1; 1 0"],
      ["不對稱 [1 1; 0 1]", "1 1; 0 1"],
      ["u₁v₁（只有一項）", "1 0; 0 0"],
      ["[4 2; 2 1]（det = 0）", "4 2; 2 1"],
    ];
    const input = ui.input(player, { placeholder: "M，例如 2 1; 1 3", value: "2 1; 1 3", width: 150 });
    const showErr = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const parseM = (text) => {
      const rows = text.trim().split(/\s*;\s*/).filter(Boolean);
      if (rows.length !== 2) return "請輸入 2×2 整數矩陣 M（⟨u, v⟩ = uᵀMv），兩列用分號隔開，例如 2 1; 1 3。";
      const M = [];
      for (const r of rows) {
        const t = r.split(/[\s,]+/).filter(Boolean);
        if (t.length !== 2) return `「${esc(r)}」要剛好 2 個數。`;
        const row = [];
        for (const x of t) {
          if (!/^-?\d+$/.test(x)) return `「${esc(x)}」不是整數：這裡只收整數（−9～9），分數請先把整個矩陣乘上分母（正倍數不影響是不是內積）。`;
          const v = +x; if (Math.abs(v) > 9) return "元素請在 −9～9 之間。";
          row.push(v);
        }
        M.push(row);
      }
      return M;
    };
    const go = () => { const M = parseM(input.value); if (typeof M === "string") return showErr(M); player.load(run(matForm(M))); };
    ui.button(player, "檢查 uᵀMv", go);
    PRESETS.forEach(([k, v]) => ui.button(player, k, () => { input.value = v; go(); }, "ghost"));
    ui.button(player, "|u₁v₁| + |u₂v₂|", () => player.load(run(FORMS.abs)), "ghost");
    ui.button(player, "u·v + 1", () => player.load(run(FORMS.plus1)), "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = run(matForm([[2, 1], [1, 3]]));
    demo[0].caption = iconHTML("play") + " 按播放看示範：⟨u, v⟩ = uᵀMv，M = [2 1; 1 3]，逐條檢查對稱、線性、正定，最後畫出這個內積的「單位圓」。輸入框可以改 M（2×2 整數），或按快捷按鈕試常見的反例：ac − bd 型、不對稱、半正定、|u₁v₁| + |u₂v₂|、u·v + 1。";
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 靜態圖解
  // =====================================================================
  const pt = (id, x, y, st, r) => ({ id, label: "", x, y, r: r || 0.5, state: st || "muted" });

  // 圖 1：夾角的三種情形，a·b 的正負號
  figure("ipp-angle-cases", () => {
    const nodes = [], edges = [], labels = [];
    const cases = [
      ["銳角：a·b > 0", [3, 0], [2, 2], "ok", "cos θ > 0"],
      ["直角：a·b = 0", [3, 0], [0, 2.4], "", "cos θ = 0，a ⟂ b"],
      ["鈍角：a·b < 0", [3, 0], [-2, 1.8], "warn", "cos θ < 0"],
    ];
    cases.forEach(([title, a, b, cls, note], k) => {
      const OX = 70 + k * 235 + (k === 2 ? 30 : 0), OY = 190, U = 40;
      const P = (v) => [OX + v[0] * U, OY - v[1] * U];
      nodes.push(pt("o" + k, OX, OY, "default", 3), pt("a" + k, ...P(a)), pt("b" + k, ...P(b)));
      edges.push({ from: "o" + k, to: "a" + k, state: "compare", directed: true }, { from: "o" + k, to: "b" + k, state: "visited", directed: true });
      // 角度弧：用 8 段折線
      const ta = 0, tb = Math.atan2(b[1], b[0]);
      for (let i = 0; i <= 8; i++) { const t = ta + (tb - ta) * i / 8; nodes.push(pt("arc" + k + i, OX + 22 * Math.cos(t), OY - 22 * Math.sin(t))); }
      for (let i = 0; i < 8; i++) edges.push({ from: "arc" + k + i, to: "arc" + k + (i + 1), state: "active" });
      const tm = tb / 2;
      labels.push({ id: "th" + k, x: OX + 36 * Math.cos(tm), y: OY - 36 * Math.sin(tm), text: "θ" });
      labels.push({ id: "la" + k, x: P(a)[0] + 10, y: P(a)[1] + 14, text: "a", cls: "strong" });
      labels.push({ id: "lb" + k, x: P(b)[0] + (b[0] < 0 ? -10 : 10), y: P(b)[1] - 10, text: "b", cls: "strong" });
      labels.push({ id: "t" + k, x: OX + 50, y: 30, text: title, cls: cls || "strong" });
      labels.push({ id: "n" + k, x: OX + 50, y: 232, text: note });
    });
    return { width: 720, height: 250, nodes, edges, labels };
  });

  // 圖 2：不同內積（範數）下的「單位圓」
  figure("ipp-unit-circles", () => {
    const nodes = [], edges = [], labels = [];
    const panels = [
      ["標準內積 u·v", (t) => [Math.cos(t), Math.sin(t)], "found", "x² + y² = 1：圓"],
      ["⟨u, v⟩ = u₁v₁/4 + u₂v₂", (t) => [2 * Math.cos(t), Math.sin(t)], "found", "x²/4 + y² = 1：橢圓"],
      ["1-norm |x| + |y|", (t) => { const c = Math.cos(t), s = Math.sin(t), d = Math.abs(c) + Math.abs(s); return [c / d, s / d]; }, "removed", "菱形：不是由內積導出"],
    ];
    panels.forEach(([title, f, st, note], k) => {
      const OX = 110 + k * 250, OY = 140, U = 45;
      nodes.push(pt("x0" + k, OX - 2.4 * U, OY), pt("x1" + k, OX + 2.4 * U, OY), pt("y0" + k, OX, OY - 1.6 * U), pt("y1" + k, OX, OY + 1.6 * U));
      edges.push({ from: "x0" + k, to: "x1" + k, state: "muted" }, { from: "y0" + k, to: "y1" + k, state: "muted" });
      const N = 64;
      for (let i = 0; i < N; i++) { const [x, y] = f(2 * Math.PI * i / N); nodes.push(pt("c" + k + "_" + i, OX + x * U, OY - y * U)); }
      for (let i = 0; i < N; i++) edges.push({ from: "c" + k + "_" + i, to: "c" + k + "_" + ((i + 2) % N), state: st });
      labels.push({ id: "t" + k, x: OX, y: 30, text: title, cls: "strong" });
      labels.push({ id: "n" + k, x: OX, y: 238, text: note, cls: k === 2 ? "warn" : "" });
      labels.push({ id: "one" + k, x: OX + U + 4, y: OY + 12, text: "1", anchor: "start" });
      if (k === 1) labels.push({ id: "two", x: OX + 2 * U + 4, y: OY + 12, text: "2", anchor: "start" });
    });
    return { width: 720, height: 260, nodes, edges, labels };
  });

  // 圖 3：投影到向量
  figure("ipp-proj-vector", () => {
    const nodes = [], edges = [], labels = [];
    const O = [60, 240], d = [0.894, -0.447], U = 70;           // a 的方向 (2, 1) 單位化，螢幕 y 向下
    const at = (t) => [O[0] + d[0] * t * U, O[1] + d[1] * t * U];
    const a = at(Math.sqrt(5)), p = at(Math.sqrt(5)), b = [O[0] + 1 * U, O[1] - 3 * U], q = at(3.4);
    nodes.push(pt("O", ...O, "default", 3), pt("L0", ...at(-0.6)), pt("L1", ...at(4.6)), pt("a", ...at(Math.sqrt(5) * 0.62)), pt("p", ...p, "found", 4), pt("b", ...b), pt("q", ...q, "active", 4));
    edges.push({ from: "L0", to: "L1", state: "muted", dashed: true });
    edges.push({ from: "O", to: "b", state: "visited", directed: true });
    edges.push({ from: "O", to: "a", state: "compare", directed: true });
    edges.push({ from: "p", to: "b", state: "removed" });
    edges.push({ from: "q", to: "b", state: "active", dashed: true });
    // 直角記號
    const e = [b[0] - p[0], b[1] - p[1]], le = Math.hypot(...e);
    const r1 = [p[0] - d[0] * 11, p[1] - d[1] * 11], r3 = [p[0] + e[0] / le * 11, p[1] + e[1] / le * 11], r2 = [r1[0] + e[0] / le * 11, r1[1] + e[1] / le * 11];
    nodes.push(pt("r1", ...r1), pt("r2", ...r2), pt("r3", ...r3));
    edges.push({ from: "r1", to: "r2", state: "muted" }, { from: "r2", to: "r3", state: "muted" });
    labels.push(
      { id: "la", x: at(Math.sqrt(5) * 0.62)[0] - 2, y: at(Math.sqrt(5) * 0.62)[1] + 18, text: "a", cls: "strong" },
      { id: "lb", x: b[0] - 16, y: b[1] - 8, text: "b", cls: "strong" },
      { id: "lp", x: p[0] + 6, y: p[1] + 20, text: "p", cls: "ok" },
      { id: "le", x: (p[0] + b[0]) / 2 - 16, y: (p[1] + b[1]) / 2 + 2, text: "e", cls: "warn" },
      { id: "lq", x: q[0] + 8, y: q[1] + 18, text: "q", anchor: "start" },
      { id: "lL", x: at(4.6)[0], y: at(4.6)[1] + 16, text: "span{a}" },
      { id: "n1", x: 400, y: 40, text: "p = (a·b / a·a) a", anchor: "start", cls: "strong" },
      { id: "n2", x: 400, y: 72, text: "e = b − p，且 e·a = 0", anchor: "start" },
      { id: "n3", x: 400, y: 98, text: "例：a = (2, 1)、b = (1, 3)", anchor: "start" },
      { id: "n4", x: 400, y: 122, text: "a·b = 5、a·a = 5 ⇒ p = (2, 1)", anchor: "start" },
      { id: "n5", x: 400, y: 146, text: "e = (−1, 2)，e·a = 0", anchor: "start", cls: "ok" },
      { id: "n6", x: 400, y: 182, text: "‖b‖² = ‖p‖² + ‖e‖²：10 = 5 + 5", anchor: "start" },
      { id: "n7", x: 400, y: 208, text: "橘：直線上其他點 q，", anchor: "start" },
      { id: "n8", x: 400, y: 232, text: "‖b − q‖² = ‖e‖² + ‖p − q‖² 比較長", anchor: "start" },
    );
    return { width: 700, height: 270, nodes, edges, labels };
  });

  // 圖 4：投影到兩個正交向量張成的平面（nycu-110-math-9-e 的數字）
  figure("ipp-proj-plane", () => {
    const nodes = [], edges = [], labels = [];
    const O = [190, 200];
    // 平面畫成水平的平行四邊形，u1 往右、u2 往右上（斜投影），b 在平面上方
    const U1 = [70, 0], U2 = [40, -28];
    const at = (c1, c2, h) => [O[0] + c1 * U1[0] + c2 * U2[0], O[1] + c1 * U1[1] + c2 * U2[1] - (h || 0)];
    [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]].forEach(([a, b], i) => nodes.push(pt("c" + i, ...at(a, b))));
    for (let i = 0; i < 4; i++) edges.push({ from: "c" + i, to: "c" + ((i + 1) % 4), state: "muted" });
    const p1 = at(1.6, 0), p2 = at(0, 1.3), p = at(1.6, 1.3), b = at(1.6, 1.3, 110);
    nodes.push(pt("O", ...O, "default", 3), pt("u1", ...at(1, 0)), pt("u2", ...at(0, 1)), pt("p1", ...p1, "new", 4), pt("p2", ...p2, "new", 4), pt("p", ...p, "found", 5), pt("b", ...b));
    edges.push({ from: "O", to: "u1", state: "compare", directed: true }, { from: "O", to: "u2", state: "compare", directed: true });
    edges.push({ from: "p1", to: "p", state: "muted", dashed: true }, { from: "p2", to: "p", state: "muted", dashed: true });
    edges.push({ from: "O", to: "p", state: "found", directed: true }, { from: "O", to: "b", state: "visited", directed: true });
    edges.push({ from: "p", to: "b", state: "removed" });
    nodes.push(pt("r1", p[0] - 11, p[1]), pt("r2", p[0] - 11, p[1] - 11), pt("r3", p[0], p[1] - 11));
    edges.push({ from: "r1", to: "r2", state: "muted" }, { from: "r2", to: "r3", state: "muted" });
    labels.push(
      { id: "lu1", x: at(1, 0)[0] - 4, y: at(1, 0)[1] + 16, text: "u₁", cls: "strong" },
      { id: "lu2", x: at(0, 1)[0] - 24, y: at(0, 1)[1] - 4, text: "u₂", cls: "strong" },
      { id: "lp1", x: p1[0] + 4, y: p1[1] + 18, text: "p₁ = c₁u₁" },
      { id: "lp2", x: p2[0] - 14, y: p2[1] - 12, text: "p₂", anchor: "end" },
      { id: "lp", x: p[0] + 10, y: p[1] + 14, text: "p = p₁ + p₂", cls: "ok", anchor: "start" },
      { id: "lb", x: b[0] + 10, y: b[1], text: "b", cls: "strong", anchor: "start" },
      { id: "le", x: b[0] + 10, y: (b[1] + p[1]) / 2, text: "e ⟂ 平面", cls: "warn", anchor: "start" },
      { id: "lW", x: at(-2.2, -2.2)[0] + 6, y: at(-2.2, -2.2)[1] + 16, text: "W = span{u₁, u₂}", anchor: "start" },
      { id: "n1", x: 480, y: 40, text: "u₁ ⟂ u₂ 時：", anchor: "start", cls: "strong" },
      { id: "n2", x: 480, y: 68, text: "p = (b·u₁/u₁·u₁)u₁ + (b·u₂/u₂·u₂)u₂", anchor: "start" },
      { id: "n3", x: 480, y: 104, text: "u₁ = (−1, 0, 1)、u₂ = (2, 1, 2)", anchor: "start" },
      { id: "n4", x: 480, y: 128, text: "b = (12, −1, 2)", anchor: "start" },
      { id: "n5", x: 480, y: 152, text: "c₁ = −10/2 = −5，c₂ = 27/9 = 3", anchor: "start" },
      { id: "n6", x: 480, y: 176, text: "p = (5, 0, −5) + (6, 3, 6) = (11, 3, 1)", anchor: "start", cls: "ok" },
      { id: "n7", x: 480, y: 200, text: "e = (1, −4, 1) ⟂ u₁、u₂", anchor: "start" },
      { id: "n8", x: 480, y: 236, text: "不正交時不能這樣相加！", anchor: "start", cls: "warn" },
    );
    return { width: 780, height: 260, nodes, edges, labels };
  });

  // 圖 5：函數空間的投影：x² 在 [−1, 1] 上投影到 span{1, x} 得 1/3
  figure("ipp-function-proj", () => {
    const nodes = [], edges = [], labels = [];
    const OX = 190, OY = 210, UX = 140, UY = 150;
    const P = (x, y) => [OX + x * UX, OY - y * UY];
    nodes.push(pt("ax0", ...P(-1.2, 0)), pt("ax1", ...P(1.2, 0)), pt("ay0", ...P(0, -0.15)), pt("ay1", ...P(0, 1.15)));
    edges.push({ from: "ax0", to: "ax1", state: "muted" }, { from: "ay0", to: "ay1", state: "muted" });
    const N = 40;
    for (let i = 0; i <= N; i++) { const x = -1 + 2 * i / N; nodes.push(pt("f" + i, ...P(x, x * x))); }
    for (let i = 0; i < N; i++) edges.push({ from: "f" + i, to: "f" + Math.min(i + 2, N), state: "visited" });
    nodes.push(pt("g0", ...P(-1, 1 / 3)), pt("g1", ...P(1, 1 / 3)));
    edges.push({ from: "g0", to: "g1", state: "found" });
    [-1, -0.6, 0, 0.6, 1].forEach((x, i) => {
      if (Math.abs(x * x - 1 / 3) < 0.05) return;
      nodes.push(pt("e0" + i, ...P(x, 1 / 3)), pt("e1" + i, ...P(x, x * x)));
      edges.push({ from: "e0" + i, to: "e1" + i, state: "removed", dashed: true });
    });
    labels.push(
      { id: "lf", x: P(1, 1)[0] + 8, y: P(1, 1)[1], text: "f(x) = x²", cls: "strong", anchor: "start" },
      { id: "lg", x: P(1, 1 / 3)[0] + 8, y: P(1, 1 / 3)[1], text: "p(x) = 1/3", cls: "ok", anchor: "start" },
      { id: "x0", x: P(-1, 0)[0], y: OY + 16, text: "−1" }, { id: "x1", x: P(1, 0)[0], y: OY + 16, text: "1" }, { id: "x00", x: OX - 8, y: OY + 14, text: "0", anchor: "end" },
      { id: "n1", x: 460, y: 40, text: "⟨f, g⟩ = ∫₋₁¹ f(x)g(x) dx", anchor: "start", cls: "strong" },
      { id: "n2", x: 460, y: 72, text: "⟨1, x⟩ = 0：1、x 正交", anchor: "start" },
      { id: "n3", x: 460, y: 98, text: "係數 ⟨x², 1⟩/⟨1, 1⟩ = (2/3)/2 = 1/3", anchor: "start" },
      { id: "n4", x: 460, y: 122, text: "係數 ⟨x², x⟩/⟨x, x⟩ = 0/(2/3) = 0", anchor: "start" },
      { id: "n5", x: 460, y: 158, text: "p(x) = 1/3（x² 的平均值）", anchor: "start", cls: "ok" },
      { id: "n6", x: 460, y: 184, text: "紅虛線：誤差 x² − 1/3", anchor: "start" },
      { id: "n7", x: 460, y: 208, text: "‖x² − 1/3‖² = 8/45（最小）", anchor: "start" },
    );
    return { width: 720, height: 250, nodes, edges, labels };
  });
})();
