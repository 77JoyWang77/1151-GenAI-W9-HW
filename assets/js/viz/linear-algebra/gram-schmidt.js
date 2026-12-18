/* =====================================================================
   Gram–Schmidt and QR（Gram–Schmidt 正交化與 QR 分解）主題的視覺化
   - gs-qr : 輸入 2～4 個 ℝⁿ 向量（可用分數，BigInt 分數精確計算），逐步扣掉投影，
             顯示每一步的係數，同時填出 Q 與 R；2D／3D 時畫出向量，相依時標出零向量
   - 靜態圖：二維的一步、三維扣掉平面上的投影、QR 的上三角結構、Legendre 多項式
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/linear-algebra/gram-schmidt.c 原封不動取出
  const CODE = [
    "int gramSchmidt(int m, int n) {",
    "  int rank = 0;",
    "  for (int k = 0; k < n; k++) {",
    "    for (int i = 0; i < m; i++) V[i][k] = A[i][k];      /* v_k 先複製 a_k */",
    "    for (int j = 0; j < k; j++) {",
    "      mu[j][k] = frac(0, 1);",
    "      if (isZero(s[j])) continue;                       /* v_j = 0（相依）：沒有方向可投影，跳過 */",
    "      Frac d = frac(0, 1);",
    "      for (int i = 0; i < m; i++) d = fadd(d, fmul(A[i][k], V[i][j]));   /* a_k · v_j */",
    "      mu[j][k] = fdiv(d, s[j]);                         /* 係數 = a_k·v_j / v_j·v_j */",
    "      for (int i = 0; i < m; i++) V[i][k] = fsub(V[i][k], fmul(mu[j][k], V[i][j]));   /* 扣掉 a_k 在 v_j 方向的投影 */",
    "    }",
    "    s[k] = frac(0, 1);",
    "    for (int i = 0; i < m; i++) s[k] = fadd(s[k], fmul(V[i][k], V[i][k]));   /* s_k = ‖v_k‖² */",
    "    if (isZero(s[k])) continue;                         /* v_k = 0：a_k 落在前面向量的 span 裡，捨去 */",
    "    rank++;                                             /* 單位化：q_k = v_k / √s_k，r_kk = √s_k */",
    "  }",
    "  return rank;",
    "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const LN = {
    copy: ln("V[i][k] = A[i][k];"),
    skip: ln("if (isZero(s[j])) continue;"),
    dot: [ln("/* a_k · v_j */"), ln("mu[j][k] = fdiv(d, s[j]);")],
    sub: ln("/* 扣掉 a_k 在 v_j 方向的投影 */"),
    len: ln("/* s_k = ‖v_k‖² */"),
    zero: ln("if (isZero(s[k])) continue;"),
    unit: ln("rank++;"),
    ret: ln("return rank;"),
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
  const dotF = (x, y) => x.reduce((s, xi, i) => add(s, mul(xi, y[i])), F(0));
  const scale = (c, v) => v.map((x) => mul(c, x));
  const vsub = (x, y) => x.map((xi, i) => sub(xi, y[i]));
  const isZV = (v) => v.every(isZ);
  const same = (x, y) => x.every((xi, i) => xi.n === y[i].n && xi.d === y[i].d);
  const dec = (v) => v.toFixed(3).replace(/\.?0+$/, "").replace("-", "−");
  const V = (v) => "(" + v.map(S).join(", ") + ")";
  const VD = (v) => "≈ (" + v.map((x) => dec(num(x))).join(", ") + ")";
  const SUB = ["₁", "₂", "₃", "₄", "₅", "₆"];
  const sb = (k) => SUB[k];

  // N = k²·m（m 無平方因數）；N 太大時回傳 null
  function sqf(N) {
    let k = 1n, m = N, p = 2n, steps = 0;
    while (p * p <= m) {
      if (++steps > 20000) return null;
      while (m % (p * p) === 0n) { m /= p * p; k *= p; }
      p += p === 2n ? 1n : 2n;
    }
    return [k, m];
  }
  // c·√s 化簡成「a√m/b」；化不簡時寫小數
  function rootForm(c, s) {
    if (isZ(c) || isZ(s)) return "0";
    const r = sqf(s.n * s.d);
    if (!r) return dec(num(c) * Math.sqrt(num(s)));
    const [k, m] = r, co = F(c.n * k, c.d * s.d);
    if (m === 1n) return S(co);
    const an = babs(co.n), sign = co.n < 0n ? "−" : "";
    const top = (an === 1n ? "" : String(an)) + "√" + m;
    return sign + top + (co.d === 1n ? "" : "/" + co.d);
  }
  // q = v/‖v‖ 寫成「(整數向量)/長度」，例如 (1, 1, 2, 0)/√6
  function qForm(v) {
    let L = 1n;
    v.forEach((x) => { L = L / bgcd(L, x.d) * x.d; });
    let w = v.map((x) => x.n * (L / x.d));
    const g = w.reduce((a, x) => bgcd(a, x), 0n) || 1n;
    w = w.map((x) => x / g);
    const N = w.reduce((a, x) => a + x * x, 0n);
    const r = sqf(N);
    const vec = "(" + w.map((x) => String(x).replace("-", "−")).join(", ") + ")";
    if (!r) return null;
    const [k, m] = r;
    if (m === 1n) return k === 1n ? vec : `${vec}/${k}`;
    return k === 1n ? `${vec}/√${m}` : `${vec}/(${k}√${m})`;
  }
  const fit = (s, alt, max) => (s.length <= (max || 52) ? s : alt);

  // 「1,1,0; 1,0,1」→ 向量陣列；錯誤時回傳中文訊息
  function parse(text) {
    const parts = text.trim().split(/\s*;\s*/).filter(Boolean);
    if (parts.length < 2 || parts.length > 4) return "請輸入 2～4 個向量，向量之間用分號 ; 隔開、分量用逗號隔開，例如 1,1,0; 1,0,1; 0,1,1。";
    const vs = [];
    for (const p of parts) {
      const toks = p.split(/[\s,]+/).filter(Boolean);
      if (toks.length < 2 || toks.length > 6) return `「${esc(p)}」要是 2～6 維的向量，分量用逗號隔開。`;
      const v = [];
      for (const t of toks) {
        const m = /^(-?\d+)(?:\/(-?\d+))?$/.exec(t);
        if (!m) return `「${esc(t)}」不是整數或分數（例如 3、-2、1/2）。`;
        const d = m[2] ? +m[2] : 1;
        if (d === 0) return "分母不能是 0。";
        if (Math.abs(+m[1]) > 99 || Math.abs(d) > 99) return "分子、分母請在 −99～99 之間。";
        v.push(F(+m[1], d));
      }
      vs.push(v);
    }
    if (vs.some((v) => v.length !== vs[0].length)) return "所有向量的維度要相同（例如都是 3 維）。";
    return vs;
  }

  // ---------- 2D / 3D 座標：3D 用斜投影，x₁ 往左下、x₂ 往右、x₃ 往上 ----------
  const DIR = { 2: [[1, 0], [0, -1]], 3: [[-0.8, 0.32], [1, 0], [0, -1]] };
  const flat = (v, dim) => { let x = 0, y = 0; v.forEach((c, i) => { x += c * DIR[dim][i][0]; y += c * DIR[dim][i][1]; }); return [x, y]; };
  function makeView(dim, pts, box) {
    const [X0, Y0, X1, Y1] = box;
    const fl = pts.map((v) => flat(v, dim)).concat([[0, 0]]);
    const xs = fl.map((p) => p[0]), ys = fl.map((p) => p[1]);
    const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
    const s = Math.min((X1 - X0) / Math.max(xmax - xmin, 1e-9), (Y1 - Y0) / Math.max(ymax - ymin, 1e-9), 150);
    const ox = (X0 + X1) / 2 - s * (xmin + xmax) / 2, oy = (Y0 + Y1) / 2 - s * (ymin + ymax) / 2;
    return (v) => { const [x, y] = flat(v, dim); return [ox + s * x, oy + s * y]; };
  }

  // =====================================================================
  // 動畫：逐步 Gram–Schmidt，同時填出 Q 與 R
  // =====================================================================
  register("gs-qr", function (root) {
    const W = 900, H = 540, BOX = [40, 60, 370, 450], RX = 410;
    const player = new Player(root, {
      title: "Gram–Schmidt and QR 正交化與 QR 分解",
      width: W, height: H, code: CODE, wide: true,
      legend: [["compare", "目前的 aₖ"], ["new", "投影（要扣掉）"], ["active", "扣到一半的 vₖ"], ["found", "完成的 vₖ／qₖ"], ["removed", "零向量（相依）"], ["muted", "還沒處理"]],
    });

    function run(a) {
      const n = a.length, dim = a[0].length, tag = Math.random().toString(36).slice(2, 6);
      const draw = dim <= 3;
      // 先把整段算完，決定座標範圍
      const v = [], s = [], mu = a.map(() => a.map(() => F(0)));
      for (let k = 0; k < n; k++) {
        let w = a[k].slice();
        for (let j = 0; j < k; j++) {
          if (isZ(s[j])) continue;
          mu[j][k] = div(dotF(a[k], v[j]), s[j]);
          w = vsub(w, scale(mu[j][k], v[j]));
        }
        v.push(w); s.push(dotF(w, w));
      }
      const projs = [];
      for (let k = 0; k < n; k++) for (let j = 0; j < k; j++) if (!isZ(s[j])) projs.push(scale(mu[j][k], v[j]));
      let view = null, axes = [];
      if (draw) {
        const pts = a.concat(v, projs).map((x) => x.map(num));
        const ext = [0, 1, 2].slice(0, dim).map((i) => Math.max(1, ...pts.map((p) => Math.abs(p[i]))) * 1.12);
        ext.forEach((e, i) => { const p = Array(dim).fill(0), q = p.slice(); p[i] = e; q[i] = -e * (dim === 3 ? 0.3 : 0.25); axes.push([q, p]); });
        view = makeView(dim, pts.concat(...axes), BOX);
      }

      // R 表格與 Q 的狀態
      const Rtxt = a.map(() => a.map(() => null)), Rst = a.map(() => a.map(() => "ghost"));
      const Qtxt = a.map(() => null), Qst = a.map(() => "muted");
      const log = [];
      const say = (t, cls) => { log.push([t, cls || ""]); };
      const rec = new Recorder();

      // cur：{ k, w（目前扣到哪）, proj（要扣掉的投影）, j }
      function frame(caption, line, cur) {
        const nodes = [], edges = [], labels = [], T = tag;
        const node = (id, xy, st, r) => nodes.push({ id: id + T, label: "", x: xy[0], y: xy[1], r: r || 0.5, state: st || "muted" });
        const after = cur && cur.done != null;   // 單位化後：第 k 個已完成，沒有「處理中」的向量
        const done = !cur ? n : after ? cur.done : cur.k;   // 0..done-1 已完成
        if (after) cur = null;
        if (draw) {
          const O = view(Array(dim).fill(0));
          node("O", O, "default", 3);
          const used = [];
          let zc = 0;
          axes.forEach(([q, p], i) => {
            const P = view(p), Q = view(q);
            node("ax+" + i, P); node("ax-" + i, Q);
            edges.push({ from: "ax-" + i + T, to: "ax+" + i + T, state: "muted" });
            const ax = P[0] + (i === 0 && dim === 3 ? -12 : 12), ay = P[1] + (i === 0 && dim === 3 ? 10 : i === dim - 1 ? -10 : 0);
            used.push([ax, ay]);
            labels.push({ id: "axl" + i, x: ax, y: ay, text: "x" + sb(i) });
          });
          const tip = (id, vec, text, cls) => {
            const P = view(vec.map(num));
            let dx = P[0] - O[0], dy = P[1] - O[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
            let x = P[0] + dx * 18, y = P[1] + dy * 16;
            // 和已放的標籤太近就往下挪
            for (let t = 0; t < 4 && used.some(([ux, uy]) => Math.abs(ux - x) < 46 && Math.abs(uy - y) < 16); t++) y += 18;
            used.push([x, y]);
            labels.push({ id, x, y, text, cls: cls || "strong" });
          };
          const arrow = (id, vec, st, text, cls) => {
            if (isZV(vec)) {
              node(id, O, st === "removed" ? "removed" : st, st === "removed" ? 9 : 0.5);
              // 零向量畫不出箭頭：只有「扣完變 0」要標出來，標籤往下疊，避免多個零向量重疊
              if (text && st === "removed") labels.push({ id: "l" + id, x: O[0] + 16, y: O[1] + 24 + 18 * zc++, text, cls: cls || "warn", anchor: "start" });
              return;
            }
            node(id, view(vec.map(num)));
            edges.push({ from: "O" + T, to: id + T, state: st, directed: true });
            if (text) tip("l" + id, vec, text, cls);
          };
          // 還沒處理的 a
          for (let k = done + (cur ? 1 : 0); k < n; k++) arrow("a" + k, a[k], "muted", "a" + sb(k), "");
          // 已完成：a 與 v
          for (let k = 0; k < done; k++) {
            if (isZ(s[k])) { arrow("a" + k, a[k], "muted", "a" + sb(k), ""); arrow("v" + k, v[k], "removed", `v${sb(k)} = 0`); continue; }
            if (same(a[k], v[k])) arrow("v" + k, v[k], "found", `v${sb(k)} = a${sb(k)}`, "ok");
            else { arrow("a" + k, a[k], "muted", "a" + sb(k), ""); arrow("v" + k, v[k], "found", "v" + sb(k), "ok"); }
          }
          // 目前處理中
          if (cur) {
            const k = cur.k;
            arrow("a" + k, a[k], "compare", "a" + sb(k));
            if (cur.proj) {
              arrow("p" + k, cur.proj, "new", "proj", "");
            }
            if (cur.w && !same(cur.w, a[k])) {
              if (isZV(cur.w)) arrow("w" + k, cur.w, "removed", `v${sb(k)} = 0`);
              else {
                arrow("w" + k, cur.w, "active", "v" + sb(k), "");
                // 平移的 vₖ：從投影的尖端連到 aₖ，看出 aₖ = 投影 + vₖ
                if (cur.base && !isZV(cur.base)) {
                  const B = view(cur.base.map(num)), Ak = view(a[k].map(num));
                  node("bs" + k, B); node("bt" + k, Ak);
                  edges.push({ from: "bs" + k + T, to: "bt" + k + T, state: "active", dashed: true });
                }
              }
            }
          }
          if (dim === 3) labels.push({ id: "dimn", x: BOX[0], y: H - 40, text: "三維用斜投影畫，長度與角度只是示意", anchor: "start" });
        } else {
          // 4 維以上不畫圖，改列出 aₖ 與 vₖ
          labels.push({ id: "lt", x: 40, y: 50, text: `ℝ${dim === 4 ? "⁴" : dim === 5 ? "⁵" : "⁶"} 畫不出來，改列出向量`, cls: "title", anchor: "start" });
          for (let k = 0; k < n; k++) {
            const y = 90 + k * 92;
            const isCur = cur && cur.k === k;
            labels.push({ id: "la" + k, x: 40, y, text: fit(`a${sb(k)} = ${V(a[k])}`, `a${sb(k)} ${VD(a[k])}`, 44), cls: isCur ? "strong" : "", anchor: "start" });
            let t = null, cls = "";
            if (k < done) { t = isZ(s[k]) ? `v${sb(k)} = 0（相依，捨去）` : fit(`v${sb(k)} = ${V(v[k])}`, `v${sb(k)} ${VD(v[k])}`, 44); cls = isZ(s[k]) ? "warn" : "ok"; }
            else if (isCur && cur.w) { t = fit(`v${sb(k)} = ${V(cur.w)}`, `v${sb(k)} ${VD(cur.w)}`, 44); cls = isZV(cur.w) ? "warn" : "strong"; }
            if (t) labels.push({ id: "lv" + k, x: 60, y: y + 28, text: "→ " + t, cls, anchor: "start" });
            if (isCur && cur.proj) labels.push({ id: "lp" + k, x: 60, y: y + 54, text: fit(`扣掉 ${V(cur.proj)}`, `扣掉 ${VD(cur.proj)}`, 44), anchor: "start" });
          }
        }

        // 右上：計算紀錄（最後 7 行）
        labels.push({ id: "logt", x: RX, y: 30, text: "計算紀錄", cls: "title", anchor: "start" });
        const shown = log.slice(-7);
        shown.forEach((r, i) => labels.push({ id: "log" + (log.length - shown.length + i), x: RX, y: 56 + i * 24, text: r[0], cls: r[1], anchor: "start" }));
        // 右中：R
        const GX = RX + 40, GY = 262, CW = 92, CH = 34;
        labels.push({ id: "Rt", x: RX, y: 230, text: "R（上三角，rⱼₖ = qⱼ·aₖ）", cls: "title", anchor: "start" });
        for (let j = 0; j < n; j++) labels.push({ id: "Rc" + j, x: GX + j * CW + CW / 2 - 4, y: GY - 6, text: "a" + sb(j) });
        for (let i = 0; i < n; i++) {
          labels.push({ id: "Rr" + i, x: RX + 14, y: GY + 18 + i * CH, text: "q" + sb(i) });
          for (let j = 0; j < n; j++) {
            const below = i > j;
            nodes.push({ id: `R${i}_${j}${T}`, shape: "box", w: CW - 8, h: CH - 6, x: GX + j * CW + CW / 2 - 4, y: GY + 18 + i * CH,
              label: below ? "0" : Rtxt[i][j] || "", state: below ? "muted" : Rst[i][j] });
          }
        }
        // 右下：Q 的各行
        const QY = GY + 18 + n * CH + 10;
        labels.push({ id: "Qt", x: RX, y: QY, text: "Q 的行（qₖ = vₖ / ‖vₖ‖）", cls: "title", anchor: "start" });
        for (let k = 0; k < n; k++) {
          const t = Qtxt[k];
          if (t) labels.push({ id: "Q" + k, x: RX, y: QY + 26 + k * 22, text: t, cls: Qst[k] === "removed" ? "warn" : Qst[k] === "found" ? "ok" : "", anchor: "start" });
        }
        return { nodes, edges, labels, caption, line };
      }

      say(`A 的行：${n} 個 ℝ${dim === 2 ? "²" : dim === 3 ? "³" : dim === 4 ? "⁴" : dim === 5 ? "⁵" : "⁶"} 向量`, "title");
      rec.push(frame(`依序處理 a${sb(0)}～a${sb(n - 1)}：每個 aₖ 扣掉它在前面 v${sb(0)}…vₖ₋₁ 方向的投影，剩下的 vₖ 就和前面全部垂直；最後把 vₖ 單位化成 qₖ。投影係數會填進 R 的對角線上方，長度填在對角線。`, null, { done: 0 }));

      for (let k = 0; k < n; k++) {
        let w = a[k].slice();
        say(`— 處理 a${sb(k)} = ${fit(V(a[k]), VD(a[k]), 36)}`, "strong");
        rec.push(frame(k === 0
          ? `第一個向量前面沒有東西要扣，v${sb(0)} = a${sb(0)}。`
          : `處理 a${sb(k)}：先令 v${sb(k)} = a${sb(k)}，接著依序扣掉它在 ${k === 1 ? "v₁" : `v${sb(0)}～v${sb(k - 1)}`} 方向的投影。`, LN.copy, { k, w }));
        for (let j = 0; j < k; j++) {
          if (isZ(s[j])) {
            Rtxt[j][k] = "0"; Rst[j][k] = "muted";
            rec.push(frame(`v${sb(j)} 是零向量（a${sb(j)} 相依、已捨去），沒有方向可以投影，跳過；r${sb(j)}${sb(k)} 記 0。`, LN.skip, { k, w }));
            continue;
          }
          const d = dotF(a[k], v[j]), c = mu[j][k], p = scale(c, v[j]);
          const rjk = rootForm(c, s[j]);
          Rtxt[j][k] = rjk; Rst[j][k] = "new";
          say(fit(`a${sb(k)}·v${sb(j)} = ${S(d)}，v${sb(j)}·v${sb(j)} = ${S(s[j])}，係數 ${S(c)}`, `係數 a${sb(k)}·v${sb(j)} / v${sb(j)}·v${sb(j)} ≈ ${dec(num(c))}`));
          rec.push(frame(isZ(d)
            ? `a${sb(k)}·v${sb(j)} = 0：a${sb(k)} 本來就和 v${sb(j)} 垂直，投影是零向量，不用扣。r${sb(j)}${sb(k)} = q${sb(j)}·a${sb(k)} = <b>0</b>。`
            : `投影係數 = a${sb(k)}·v${sb(j)} / v${sb(j)}·v${sb(j)} = ${S(d)} / ${S(s[j])} = <b>${S(c)}</b>。注意分母是 <b>v${sb(j)}</b> 的長度平方（已正交化的向量），不是 a${sb(j)}。換成單位向量：r${sb(j)}${sb(k)} = q${sb(j)}·a${sb(k)} = 係數 × ‖v${sb(j)}‖ = <b>${esc(rjk)}</b>。`,
            LN.dot, { k, w, proj: isZ(d) ? null : p }));
          Rst[j][k] = "found";
          if (isZ(d)) continue;
          w = vsub(w, p);
          say(fit(`v${sb(k)} ← v${sb(k)} − (${S(c)})v${sb(j)} = ${V(w)}`, `v${sb(k)} ${VD(w)}`));
          rec.push(frame(`扣掉投影：v${sb(k)} ← v${sb(k)} − (${S(c)})·v${sb(j)} = <b>${esc(fit(V(w), VD(w), 60))}</b>。${isZV(w) ? `全部扣光了：a${sb(k)} 等於它在前面方向上的投影總和。` : `扣完後 v${sb(k)}·v${sb(j)} = 0；虛線是平移過去的 v${sb(k)}，可以看出 a${sb(k)} = 各投影 + v${sb(k)}。`}`,
            LN.sub, { k, w, proj: p, base: vsub(a[k], w) }));
        }
        if (isZ(s[k])) {
          Rtxt[k][k] = "0"; Rst[k][k] = "removed";
          Qtxt[k] = `q${sb(k)}：沒有（v${sb(k)} = 0，捨去）`; Qst[k] = "removed";
          say(`v${sb(k)} = 0 → a${sb(k)} 相依，捨去`, "warn");
          rec.push(frame(`扣完變成<b>零向量</b>：a${sb(k)} 落在 span{${a.map((_, i) => "a" + sb(i)).slice(0, Math.max(k, 1)).join(", ")}} 裡（行相依）。零向量不能單位化，要<b>捨去</b>，正交基底少一個向量；r${sb(k)}${sb(k)} = 0，R 不可逆。${k === 0 ? "（a₁ 本身就是零向量。）" : ""}`, LN.zero, { k, w }));
          continue;
        }
        // 驗算垂直、長度
        const orth = [];
        for (let j = 0; j < k; j++) if (!isZ(s[j])) orth.push(`v${sb(k)}·v${sb(j)} = ${S(dotF(w, v[j]))}`);
        const rkk = rootForm(F(1), s[k]);
        Rtxt[k][k] = rkk; Rst[k][k] = "new";
        say(fit(`‖v${sb(k)}‖² = ${S(s[k])}，r${sb(k)}${sb(k)} = ${rkk}`, `r${sb(k)}${sb(k)} = ‖v${sb(k)}‖ ≈ ${dec(Math.sqrt(num(s[k])))}`));
        rec.push(frame(`v${sb(k)} = <b>${esc(fit(V(w), VD(w), 60))}</b>${orth.length ? "，驗算 " + orth.join("、") + "，確實和前面都垂直" : ""}。長度平方 ‖v${sb(k)}‖² = ${S(s[k])}，所以 r${sb(k)}${sb(k)} = ‖v${sb(k)}‖ = <b>${esc(rkk)}</b>（對角線一定是正的）。`, LN.len, { k, w }));
        Rst[k][k] = "found";
        const qf = qForm(w);
        const L = Math.sqrt(num(s[k]));
        Qtxt[k] = `q${sb(k)} = ` + (qf && qf.length <= 46 ? qf : "≈ (" + w.map((x) => dec(num(x) / L)).join(", ") + ")");
        Qst[k] = "found";
        rec.push(frame(`單位化：q${sb(k)} = v${sb(k)} / ‖v${sb(k)}‖ = <b>${esc(Qtxt[k].slice(Qtxt[k].indexOf("=") + 2))}</b>。v${sb(k)} 先乘個倍數化成整數向量再除長度，結果一樣：縮放不改變方向。`, LN.unit, { done: k + 1 }));
      }
      const rank = s.filter((x) => !isZ(x)).length;
      say(rank === n ? `完成：A = QR，rank = ${rank}` : `完成：rank = ${rank} < ${n}（行相依）`, rank === n ? "ok" : "warn");
      rec.push(frame(rank === n
        ? `完成：${n} 個向量線性獨立，得到單位正交的 q${sb(0)}～q${sb(n - 1)}，A = QR。R 是上三角、對角線為正：a${sb(n - 1)} 只用到 q${sb(0)}～q${sb(n - 1)}，所以 R 的對角線以下全是 0。${dim === n ? "A 是方陣，Q 是正交矩陣。" : `Q 是 ${dim}×${n}，QᵀQ = I 但 QQᵀ ≠ I。`}`
        : `完成：只得到 ${rank} 個單位正交向量（rank A = ${rank}），它們是 C(A) 的單位正交基底。A 的行相依，R 的對角線出現 0、不可逆，題目要求的「A = QR、R 可逆」不存在；捨去零向量後的 q 仍可用來投影。`, LN.ret, null));
      return rec.frames;
    }

    const DEF = "1,1,0; 1,0,1; 0,1,1";
    const input = ui.input(player, { placeholder: "向量用 ; 隔開，例如 1,1,0; 1,0,1", value: DEF, width: 230 });
    const showErr = (msg) => player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    const go = () => {
      const vs = parse(input.value);
      if (typeof vs === "string") { input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700); return showErr(vs); }
      if (vs[0].length <= 3 && vs.some((v) => v.some((x) => Math.abs(num(x)) > 30))) return showErr("2、3 維時每個分量請在 −30～30 之間，圖才畫得清楚。");
      player.load(run(vs));
    };
    ui.button(player, "正交化", go);
    const PRESETS = [
      ["ℝ² 例子", "3,1; 2,2"],
      ["ℝ³ 例子", "1,1,0; 1,0,1; 0,1,1"],
      ["ℝ³ 相依", "1,0,1; 2,1,0; 3,1,1"],
      ["已經正交", "1,2,1; 3,0,-3"],
      ["ℝ⁴ 考古題", "1,1,1,1; 1,1,2,4; 1,2,-4,-3"],
      ["ℝ⁴ 相依", "1,2,-1,0; 4,1,0,1; -2,3,-2,-1; 2,2,0,8"],
    ];
    PRESETS.forEach(([k, val]) => ui.button(player, k, () => { input.value = val; go(); }, "ghost"));
    const demo = run(parse(DEF));
    demo[0].caption = iconHTML("play") + " 按播放看示範：" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  const pt = (id, x, y, st, r) => ({ id, label: "", x, y, r: r || 0.5, state: st || "muted" });

  // 圖 1：二維的一步：a₂ 扣掉在 a₁ 方向的投影
  figure("gs-2d-step", () => {
    const nodes = [], edges = [], labels = [];
    const O = [110, 225], U = 62;
    const P = (x, y) => [O[0] + x * U, O[1] - y * U];
    // a₁ = (3, 1)、a₂ = (2, 2)：投影係數 8/10，proj = (2.4, 0.8)，v₂ = (−0.4, 1.2)
    nodes.push(pt("O", ...O, "default", 3), pt("a1", ...P(3, 1)), pt("a2", ...P(2, 2)), pt("pj", ...P(2.4, 0.8), "new", 4), pt("v2", ...P(-0.4, 1.2)));
    nodes.push(pt("L0", ...P(-0.9, -0.3)), pt("L1", ...P(4.3, 1.433)));
    edges.push({ from: "L0", to: "L1", state: "muted", dashed: true });
    edges.push({ from: "O", to: "a1", state: "compare", directed: true });
    edges.push({ from: "O", to: "a2", state: "visited", directed: true });
    edges.push({ from: "O", to: "pj", state: "new", directed: true });
    edges.push({ from: "pj", to: "a2", state: "active", dashed: true });
    edges.push({ from: "O", to: "v2", state: "found", directed: true });
    // 直角記號（在投影點）
    const d1 = [3 / Math.sqrt(10), 1 / Math.sqrt(10)], d2 = [-1 / Math.sqrt(10), 3 / Math.sqrt(10)], k = 0.22;
    nodes.push(pt("r1", ...P(2.4 - d1[0] * k, 0.8 - d1[1] * k)), pt("r2", ...P(2.4 - d1[0] * k + d2[0] * k, 0.8 - d1[1] * k + d2[1] * k)), pt("r3", ...P(2.4 + d2[0] * k, 0.8 + d2[1] * k)));
    edges.push({ from: "r1", to: "r2", state: "muted" }, { from: "r2", to: "r3", state: "muted" });
    labels.push(
      { id: "la1", x: P(3, 1)[0] + 16, y: P(3, 1)[1] + 4, text: "a₁ = v₁", cls: "strong", anchor: "start" },
      { id: "la2", x: P(2, 2)[0] + 4, y: P(2, 2)[1] - 14, text: "a₂", cls: "strong" },
      { id: "lpj", x: P(2.4, 0.8)[0] + 14, y: P(2.4, 0.8)[1] + 18, text: "proj = (8/10)v₁", anchor: "start" },
      { id: "lv2", x: P(-0.4, 1.2)[0] - 8, y: P(-0.4, 1.2)[1] - 14, text: "v₂ = a₂ − proj", cls: "ok" },
      { id: "lL", x: P(4.3, 1.433)[0] - 4, y: P(4.3, 1.433)[1] - 14, text: "span{v₁}" },
      { id: "n1", x: 430, y: 40, text: "a₁ = (3, 1)、a₂ = (2, 2)", anchor: "start", cls: "strong" },
      { id: "n2", x: 430, y: 72, text: "係數 = a₂·v₁ / v₁·v₁ = 8/10", anchor: "start" },
      { id: "n3", x: 430, y: 98, text: "proj = (8/10)(3, 1) = (12/5, 4/5)", anchor: "start" },
      { id: "n4", x: 430, y: 124, text: "v₂ = (2, 2) − (12/5, 4/5) = (−2/5, 6/5)", anchor: "start", cls: "ok" },
      { id: "n5", x: 430, y: 150, text: "驗算 v₂·v₁ = −6/5 + 6/5 = 0", anchor: "start" },
      { id: "n6", x: 430, y: 186, text: "橘色虛線 = 平移過去的 v₂：", anchor: "start" },
      { id: "n7", x: 430, y: 210, text: "a₂ = proj + v₂（平行 + 垂直）", anchor: "start" },
      { id: "n8", x: 430, y: 236, text: "span{v₁, v₂} = span{a₁, a₂}", anchor: "start" },
    );
    return { width: 760, height: 270, nodes, edges, labels };
  });

  // 圖 2：三維：a₃ 扣掉在平面 span{v₁, v₂} 上的投影
  figure("gs-3d-step", () => {
    const nodes = [], edges = [], labels = [];
    const O = [250, 200];
    const U1 = [70, 0], U2 = [-40, -26];
    const at = (c1, c2, h) => [O[0] + c1 * U1[0] + c2 * U2[0], O[1] + c1 * U1[1] + c2 * U2[1] - (h || 0)];
    [[-1.2, -1.2], [2.6, -1.2], [2.6, 2.4], [-1.2, 2.4]].forEach(([x, y], i) => nodes.push(pt("c" + i, ...at(x, y))));
    for (let i = 0; i < 4; i++) edges.push({ from: "c" + i, to: "c" + ((i + 1) % 4), state: "muted" });
    const p1 = at(2.2, 0), p2 = at(0, 1.6), p = at(2.2, 1.6), a3 = at(2.2, 1.6, 110), v3 = at(0, 0, 110);
    nodes.push(pt("O", ...O, "default", 3), pt("v1", ...at(1, 0)), pt("v2", ...at(0, 1)), pt("p1", ...p1, "new", 4), pt("p2", ...p2, "new", 4), pt("p", ...p, "new", 4), pt("a3", ...a3), pt("v3", ...v3));
    edges.push({ from: "O", to: "v1", state: "found", directed: true }, { from: "O", to: "v2", state: "found", directed: true });
    edges.push({ from: "p1", to: "p", state: "muted", dashed: true }, { from: "p2", to: "p", state: "muted", dashed: true });
    edges.push({ from: "O", to: "a3", state: "compare", directed: true });
    edges.push({ from: "p", to: "a3", state: "active", dashed: true });
    edges.push({ from: "O", to: "v3", state: "found", directed: true });
    labels.push(
      { id: "lv1", x: at(1, 0)[0] - 2, y: at(1, 0)[1] + 18, text: "v₁", cls: "strong" },
      { id: "lv2", x: at(0, 1)[0] - 6, y: at(0, 1)[1] + 18, text: "v₂", cls: "strong" },
      { id: "lp1", x: p1[0] + 2, y: p1[1] + 18, text: "c₁v₁" },
      { id: "lp2", x: p2[0] - 10, y: p2[1] - 4, text: "c₂v₂", anchor: "end" },
      { id: "lp", x: p[0] + 10, y: p[1] + 16, text: "p = c₁v₁ + c₂v₂", anchor: "start" },
      { id: "la3", x: a3[0] + 10, y: a3[1], text: "a₃", cls: "strong", anchor: "start" },
      { id: "lv3", x: v3[0] - 10, y: v3[1] - 4, text: "v₃ = a₃ − p", cls: "ok", anchor: "end" },
      { id: "lW", x: at(-1.2, -1.2)[0] + 4, y: at(-1.2, -1.2)[1] + 16, text: "span{v₁, v₂} = span{a₁, a₂}", anchor: "start" },
      { id: "n1", x: 540, y: 40, text: "v₁ ⟂ v₂，所以平面上的投影可以分開算：", anchor: "start", cls: "strong" },
      { id: "n2", x: 540, y: 72, text: "c₁ = a₃·v₁ / v₁·v₁", anchor: "start" },
      { id: "n3", x: 540, y: 98, text: "c₂ = a₃·v₂ / v₂·v₂", anchor: "start" },
      { id: "n4", x: 540, y: 132, text: "v₃ = a₃ − c₁v₁ − c₂v₂", anchor: "start", cls: "ok" },
      { id: "n5", x: 540, y: 158, text: "v₃ 垂直於整個平面", anchor: "start" },
      { id: "n6", x: 540, y: 194, text: "a₃ 在平面上 ⇒ p = a₃，v₃ = 0", anchor: "start", cls: "warn" },
      { id: "n7", x: 540, y: 218, text: "（相依：捨去）", anchor: "start", cls: "warn" },
    );
    return { width: 840, height: 270, nodes, edges, labels };
  });

  // 圖 3：QR 的結構：aₖ 只用到 q₁～qₖ，所以 R 是上三角
  figure("gs-qr-structure", () => {
    const nodes = [], edges = [], labels = [];
    const box = (id, x, y, text, st, w) => nodes.push({ id, label: text, shape: "box", x, y, w: w || 64, h: 32, state: st });
    // 左：A 的三行
    ["a₁", "a₂", "a₃"].forEach((t, j) => box("A" + j, 60 + j * 60, 120, t, "compare", 52));
    labels.push({ id: "eq", x: 255, y: 120, text: "=", cls: "strong" });
    ["q₁", "q₂", "q₃"].forEach((t, j) => box("Q" + j, 300 + j * 60, 120, t, "found", 52));
    labels.push({ id: "lA", x: 120, y: 70, text: "A（m×3）", cls: "title" });
    labels.push({ id: "lQ", x: 360, y: 70, text: "Q（m×3）", cls: "title" });
    labels.push({ id: "lR", x: 590, y: 30, text: "R（3×3）", cls: "title" });
    const R = [["q₁·a₁", "q₁·a₂", "q₁·a₃"], ["0", "q₂·a₂", "q₂·a₃"], ["0", "0", "q₃·a₃"]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const st = i > j ? "muted" : i === j ? "found" : "new";
      box(`R${i}${j}`, 500 + j * 90, 70 + i * 44, R[i][j], st, 82);
    }
    labels.push(
      { id: "c1", x: 40, y: 200, text: "第 k 行：aₖ = r₁ₖq₁ + r₂ₖq₂ + ⋯ + rₖₖqₖ", anchor: "start", cls: "strong" },
      { id: "c2", x: 40, y: 228, text: "aₖ 只用到前 k 個 q（Gram–Schmidt 的順序），所以 i > k 的 rᵢₖ = 0：上三角", anchor: "start" },
      { id: "c3", x: 40, y: 254, text: "紫：rⱼₖ = qⱼ·aₖ（投影係數 × ‖vⱼ‖）　綠：rₖₖ = ‖vₖ‖ > 0　灰：0", anchor: "start" },
    );
    return { width: 780, height: 280, nodes, edges, labels };
  });

  // 圖 4：Legendre 多項式（[−1, 1] 上的 ∫ 內積對 1, x, x², x³ 做 Gram–Schmidt）
  figure("gs-legendre", () => {
    const nodes = [], edges = [], labels = [];
    const OX = 210, OY = 150, UX = 150, UY = 100;
    const P = (x, y) => [OX + x * UX, OY - y * UY];
    nodes.push(pt("ax0", ...P(-1.15, 0)), pt("ax1", ...P(1.15, 0)), pt("ay0", ...P(0, -1.15)), pt("ay1", ...P(0, 1.2)));
    edges.push({ from: "ax0", to: "ax1", state: "muted" }, { from: "ay0", to: "ay1", state: "muted" });
    [-1, 1].forEach((x, i) => { nodes.push(pt("t" + i, ...P(x, 0), "default", 2)); labels.push({ id: "tl" + i, x: P(x, 0)[0] + (x < 0 ? -8 : 8), y: P(x, 0)[1] + 16, text: x < 0 ? "−1" : "1" }); });
    const curves = [
      ["c0", () => 1, "compare"],
      ["c1", (x) => x, "new"],
      ["c2", (x) => x * x - 1 / 3, "found"],
      ["c3", (x) => x * x * x - 0.6 * x, "active"],
    ];
    curves.forEach(([id, f, st]) => {
      const N = 40;
      for (let i = 0; i <= N; i++) { const x = -1 + 2 * i / N; nodes.push(pt(id + i, ...P(x, f(x)), st)); }
      // 每段連到隔一個點，線段互相重疊，避免節點把曲線切成虛線
      for (let i = 0; i < N; i++) edges.push({ from: id + i, to: id + Math.min(i + 2, N), state: st });
    });
    labels.push(
      { id: "l0", x: P(1, 1)[0] + 10, y: P(1, 1)[1] - 8, text: "φ₁ = 1", cls: "strong", anchor: "start" },
      { id: "l1", x: P(-1, -1)[0] + 14, y: P(-1, -1)[1] + 4, text: "φ₂ = x", cls: "strong", anchor: "start" },
      { id: "l2", x: P(1, 2 / 3)[0] + 10, y: P(1, 2 / 3)[1] - 2, text: "φ₃", cls: "strong", anchor: "start" },
      { id: "l3", x: P(1, 0.4)[0] + 10, y: P(1, 0.4)[1] + 4, text: "φ₄", cls: "strong", anchor: "start" },
      { id: "n1", x: 460, y: 40, text: "⟨f, g⟩ = ∫₋₁¹ f(x)g(x) dx", anchor: "start", cls: "strong" },
      { id: "n2", x: 460, y: 72, text: "φ₁ = 1（藍）", anchor: "start" },
      { id: "n3", x: 460, y: 96, text: "φ₂ = x（紫，⟨x, 1⟩ = 0 不用扣）", anchor: "start" },
      { id: "n4", x: 460, y: 120, text: "φ₃ = x² − 1/3（綠）", anchor: "start" },
      { id: "n5", x: 460, y: 144, text: "φ₄ = x³ − (3/5)x（橘）", anchor: "start" },
      { id: "n6", x: 460, y: 180, text: "偶函數 ⟂ 奇函數：一半的內積是 0", anchor: "start" },
      { id: "n7", x: 460, y: 204, text: "差一個倍數就是 Legendre 多項式", anchor: "start" },
    );
    return { width: 760, height: 280, nodes, edges, labels };
  });
})();
