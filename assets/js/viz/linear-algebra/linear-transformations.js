/* =====================================================================
   Linear Transformations（線性變換）主題的視覺化
   - lt-plane : 輸入 2×2 矩陣（或 rot / ref / proj / shear / scale 指令、用 > 串成合成），
                把單位方格、e₁、e₂ 與一面小旗子逐步變換過去；T(e₁)、T(e₂) 就是矩陣的兩行，
                面積縮放 |det|；不可逆時壓成直線並標出 ker T 與 range T
   - lt-basis : 輸入 T 在一組基底 v₁、v₂ 上的像，用 A = W V⁻¹ 逐步解出標準矩陣（分數精確計算）
   - 靜態圖：線性與非線性的格線、ℝ² 幾何變換一覽、合成順序、kernel 與 range 示意
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/linear-algebra/linear-transformations.c 原封不動取出
  const CODE_PLANE = [
    "Vec2 apply(Mat2 A, Vec2 v) {                    /* T(v) = Av */",
    "  Vec2 w = { A.a * v.x + A.b * v.y, A.c * v.x + A.d * v.y };",
    "  return w;",
    "}",
    "double det2(Mat2 A) { return A.a * A.d - A.b * A.c; }   /* 面積縮放倍率 = |det A| */",
    "",
    "Mat2 compose(Mat2 S, Mat2 T) {",
    "  Mat2 C = { S.a * T.a + S.b * T.c, S.a * T.b + S.b * T.d,",
    "             S.c * T.a + S.d * T.c, S.c * T.b + S.d * T.d };",
    "  return C;",
    "}",
    "",
    "int classify(Mat2 A, Vec2 *kerDir, Vec2 *rangeDir) {",
    "  if (fabs(det2(A)) > EPS) return 2;            /* 可逆：ker = {0}、range = ℝ² */",
    "  if (fabs(A.a) < EPS && fabs(A.b) < EPS && fabs(A.c) < EPS && fabs(A.d) < EPS)",
    "    return 0;                                   /* 零變換：ker = ℝ²、range = {0} */",
    "  Vec2 col1 = { A.a, A.c }, col2 = { A.b, A.d };",
    "  *rangeDir = (fabs(A.a) + fabs(A.c) > EPS) ? col1 : col2;    /* range = 非零那一行的 span */",
    "  if (fabs(A.a) + fabs(A.b) > EPS) { kerDir->x = -A.b; kerDir->y = A.a; }   /* 和第 1 列垂直 */",
    "  else { kerDir->x = -A.d; kerDir->y = A.c; }                               /* 第 1 列是 0：改用第 2 列 */",
    "  return 1;",
    "}",
    "",
    "int showTransform(Mat2 A, Vec2 *kerDir, Vec2 *rangeDir) {",
    "  Vec2 c1 = apply(A, E1);                       /* T(e1) = A 的第 1 行 */",
    "  Vec2 c2 = apply(A, E2);                       /* T(e2) = A 的第 2 行 */",
    "  for (int i = 0; i < NPTS; i++)                /* 其他點：x = x1·e1 + x2·e2 */",
    "    img[i] = add(scale(pts[i].x, c1), scale(pts[i].y, c2));   /* T(x) = x1·T(e1) + x2·T(e2) */",
    "  double area = fabs(det2(A));                  /* 單位正方形 → 平行四邊形，面積 |det A| */",
    "  printf(\"  T(e1) = (%g, %g), T(e2) = (%g, %g), area = %g\\n\", c1.x, c1.y, c2.x, c2.y, area);",
    "  return classify(A, kerDir, rangeDir);         /* rank 2：可逆；rank 1：壓成直線；rank 0：壓成原點 */",
    "}"
  ];
  const CODE_BASIS = [
    "int fromBasisImages(Vec2 v1, Vec2 v2, Vec2 w1, Vec2 w2, Mat2 *A) {",
    "  Mat2 V = { v1.x, v2.x, v1.y, v2.y };          /* V = [v1 v2] */",
    "  Mat2 W = { w1.x, w2.x, w1.y, w2.y };          /* W = [T(v1) T(v2)]，AV = W */",
    "  double dv = det2(V);",
    "  if (fabs(dv) < EPS) return 0;                 /* v1, v2 相依：不是基底，T 不能唯一決定 */",
    "  Mat2 Vinv = { V.d / dv, -V.b / dv, -V.c / dv, V.a / dv };   /* V⁻¹ 的第 j 行 = e_j 在 {v1, v2} 的座標 */",
    "  *A = compose(W, Vinv);                        /* A = W V⁻¹ */",
    "  return 1;",
    "}",
    "",
    "/* 另一種寫法：先把 x 寫成 c1·v1 + c2·v2，再用線性 T(x) = c1·T(v1) + c2·T(v2) */",
    "int imageByCoords(Vec2 v1, Vec2 v2, Vec2 w1, Vec2 w2, Vec2 x, Vec2 *out) {",
    "  double dv = v1.x * v2.y - v2.x * v1.y;",
    "  if (fabs(dv) < EPS) return 0;",
    "  double c1 = (x.x * v2.y - v2.x * x.y) / dv;   /* Cramer 法則解 c1 v1 + c2 v2 = x */",
    "  double c2 = (v1.x * x.y - x.x * v1.y) / dv;",
    "  *out = add(scale(c1, w1), scale(c2, w2));",
    "  return 1;",
    "}"
  ];

  const fmt = (v) => {
    if (Math.abs(v) < 1e-9) return "0";
    const r = Math.round(v);
    const s = Math.abs(v - r) < 1e-9 ? String(Math.abs(r)) : String(+Math.abs(v).toFixed(3));
    return (v < 0 ? "−" : "") + s;
  };
  const vec = (v) => `(${fmt(v[0])}, ${fmt(v[1])})`;
  const mul = (A, B) => [[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
                         [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]];
  const ap = (A, v) => [A[0][0] * v[0] + A[0][1] * v[1], A[1][0] * v[0] + A[1][1] * v[1]];
  const det = (A) => A[0][0] * A[1][1] - A[0][1] * A[1][0];
  const I2 = [[1, 0], [0, 1]];
  const matStr = (A) => `[${fmt(A[0][0])} ${fmt(A[0][1])}; ${fmt(A[1][0])} ${fmt(A[1][1])}]`;
  const box = (id, label, x, y, st, w, h) => ({ id, label, shape: "box", x, y, w: w || 56, h: h || 34, state: st || "default" });
  const dot = (id, x, y, st) => ({ id, label: "", x, y, r: 0.5, state: st || "muted" });

  // 2×2 的 kernel 與 range（和 .c 的 classify 相同）
  function classify(A) {
    const EPS = 1e-9;
    if (Math.abs(det(A)) > EPS) return { rank: 2 };
    if ([A[0][0], A[0][1], A[1][0], A[1][1]].every((v) => Math.abs(v) < EPS)) return { rank: 0 };
    const c1 = [A[0][0], A[1][0]], c2 = [A[0][1], A[1][1]];
    const range = Math.abs(c1[0]) + Math.abs(c1[1]) > EPS ? c1 : c2;
    const ker = Math.abs(A[0][0]) + Math.abs(A[0][1]) > EPS ? [-A[0][1], A[0][0]] : [-A[1][1], A[1][0]];
    // span 不受正負號影響：顯示時讓第一個非零分量為正，(−1, 0) 寫成 (1, 0)
    const pos = (v) => ((Math.abs(v[0]) > EPS ? v[0] : v[1]) < 0 ? [-v[0] + 0, -v[1] + 0] : v);
    return { rank: 1, ker: pos(ker), range: pos(range) };
  }

  // ===================================================================
  // 動畫 1：lt-plane
  // ===================================================================
  register("lt-plane", function (root) {
    const ln = (s) => CODE_PLANE.findIndex((l) => l.includes(s)) + 1;
    const player = new Player(root, {
      title: "Linear Transformation on ℝ² 平面上的線性變換",
      width: 640, height: 400, wide: true,
      code: CODE_PLANE,
      legend: [["active", "e₁ → T(e₁)：矩陣第 1 行"], ["new", "e₂ → T(e₂)：矩陣第 2 行"], ["compare", "單位正方形"], ["visited", "小旗子"], ["removed", "ker T"], ["found", "range T"]],
    });

    const CX = 195, CY = 200, R = 178, G = 2;
    const FLAG = [[-1.5, 0], [-1.5, 1.5], [-0.7, 1.2], [-1.5, 0.9]];
    let U = 40;
    const P = (v) => [CX + v[0] * U, CY - v[1] * U];

    function fitScale(mats) {
      let ext = 2.25;
      mats.forEach((M) => [[G, G], [G, -G], [-G, G], [-G, -G]].forEach((p) => {
        const q = ap(M, p);
        ext = Math.max(ext, Math.abs(q[0]), Math.abs(q[1]));
      }));
      U = (R - 8) / ext;
    }

    // o：{ M（格線、正方形、旗子用的矩陣）, t1, t2（兩個箭頭尖端）, sq（正方形狀態）, ker, range, panel（右側節點與文字） }
    function frame(caption, line, o) {
      const nodes = [], edges = [], labels = [];
      const M = o.M;
      // 固定的參考座標軸（虛線，不跟著變換）
      nodes.push(dot("ra0", CX - R, CY), dot("ra1", CX + R, CY), dot("rb0", CX, CY - R), dot("rb1", CX, CY + R));
      edges.push({ from: "ra0", to: "ra1", state: "muted", dashed: true }, { from: "rb0", to: "rb1", state: "muted", dashed: true });
      // 格線：格點 (i, j) 經過 M
      for (let i = -G; i <= G; i++) for (let j = -G; j <= G; j++) {
        const [x, y] = P(ap(M, [i, j]));
        nodes.push(dot(`g${i}_${j}`, x, y));
      }
      for (let i = -G; i <= G; i++) for (let j = -G; j <= G; j++) {
        if (i < G) edges.push({ from: `g${i}_${j}`, to: `g${i + 1}_${j}`, state: j === 0 ? "default" : "muted" });
        if (j < G) edges.push({ from: `g${i}_${j}`, to: `g${i}_${j + 1}`, state: i === 0 ? "default" : "muted" });
      }
      // kernel / range 直線
      const line2 = (id, d, st) => {
        const n = Math.hypot(d[0], d[1]);
        const ux = d[0] / n, uy = d[1] / n, L = R - 6;
        nodes.push(dot(id + "a", CX - ux * L, CY + uy * L, st), dot(id + "b", CX + ux * L, CY - uy * L, st));
        edges.push({ from: id + "a", to: id + "b", state: st });
      };
      if (o.range) line2("rg", o.range, "found");
      if (o.ker) line2("kr", o.ker, "removed");
      // 單位正方形
      [["s00", [0, 0]], ["s10", [1, 0]], ["s11", [1, 1]], ["s01", [0, 1]]].forEach(([id, p]) => {
        const [x, y] = P(ap(M, p)); nodes.push(dot(id, x, y, o.sq || "compare"));
      });
      const sq = o.sq || "compare";
      edges.push({ from: "s00", to: "s10", state: sq }, { from: "s10", to: "s11", state: sq }, { from: "s11", to: "s01", state: sq }, { from: "s01", to: "s00", state: sq });
      // 小旗子
      FLAG.forEach((p, k) => { const [x, y] = P(ap(M, p)); nodes.push(dot("f" + k, x, y, "visited")); });
      edges.push({ from: "f0", to: "f1", state: "visited" }, { from: "f1", to: "f2", state: "visited" }, { from: "f2", to: "f3", state: "visited" });
      // e₁、e₂ 箭頭
      nodes.push({ id: "o", label: "", x: CX, y: CY, r: 3.5, state: "default" });
      const tip = (id, v, st, name) => {
        const [x, y] = P(v);
        nodes.push(dot(id, x, y, st));
        edges.push({ from: "o", to: id, state: st, directed: true });
        const n = Math.hypot(v[0], v[1]);
        let lx, ly;
        if (n < 1e-9) { lx = CX + (id === "t1" ? 26 : -26); ly = CY + 18; }
        else { lx = x + (v[0] / n) * 16; ly = y - (v[1] / n) * 16; }
        lx = Math.max(14, Math.min(CX + R - 4, lx)); ly = Math.max(12, Math.min(CY + R + 10, ly));
        labels.push({ id: "lb" + id, x: lx, y: ly, text: name, cls: "strong", anchor: v[0] < -1e-9 ? "end" : (n < 1e-9 ? "middle" : "start") });
      };
      tip("t1", o.t1, "active", o.n1 || "e₁");
      tip("t2", o.t2, "new", o.n2 || "e₂");
      // 兩個標籤太近（例如 T(e₁)、T(e₂) 共線）時上下錯開
      const l1 = labels.find((l) => l.id === "lbt1"), l2 = labels.find((l) => l.id === "lbt2");
      if (Math.hypot(l1.x - l2.x, l1.y - l2.y) < 44) { l1.y += 13; l2.y -= 13; if (l1.anchor === l2.anchor && Math.abs(l1.x - l2.x) < 60) { l1.x += 10; l2.x -= 10; l2.anchor = "end"; l1.anchor = "start"; } }
      // 右側面板
      (o.panel || []).forEach((x) => (x.shape ? nodes.push(x) : labels.push(x)));
      return { nodes, edges, labels, caption, line };
    }

    const PX = 470; // 右側面板矩陣的左上角 x
    function matPanel(key, title, A, y0, cols) {
      const out = [{ id: key + "t", x: PX - 52, y: y0 + 20, text: title, cls: "strong", anchor: "end" }];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++)
        out.push(box(`${key}${i}${j}`, fmt(A[i][j]), PX + j * 62, y0 + i * 40, cols ? cols[j] : "default", 58, 34));
      return out;
    }
    const txt = (id, y, text, cls) => ({ id, x: 408, y, text, cls: cls || "", anchor: "start" });

    function single(A, name) {
      fitScale([I2, A]);
      const r = new Recorder();
      const c1 = [A[0][0], A[1][0]], c2 = [A[0][1], A[1][1]], d = det(A), cl = classify(A);
      const base = matPanel("A", "A =", A, 30, ["active", "new"]);
      const info = [];
      r.push(frame(`${esc(name)}：A = ${matStr(A)}。先看原本的平面：藍色單位正方形、橘色 e₁ = (1, 0)、紫色 e₂ = (0, 1)、青色小旗子。等一下每個點 x 都會被送到 Ax。`, ln("int showTransform("), { M: I2, t1: [1, 0], t2: [0, 1], panel: base }));
      info.push(txt("i1", 130, `T(e₁) = ${vec(c1)}`));
      r.push(frame(`T(e₁) = Ae₁ = ${vec(c1)}：A 乘 (1, 0) 只會挑出<b>第 1 行</b>，所以橘色箭頭直接跑到 A 的第 1 行。`, ln("Vec2 c1 = apply(A, E1);"), { M: I2, t1: c1, t2: [0, 1], n1: "T(e₁)", panel: base.concat(info) }));
      info.push(txt("i2", 154, `T(e₂) = ${vec(c2)}`));
      r.push(frame(`T(e₂) = Ae₂ = ${vec(c2)}：同理是 A 的<b>第 2 行</b>。兩個基底向量去哪裡，整個變換就決定了。`, ln("Vec2 c2 = apply(A, E2);"), { M: I2, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", panel: base.concat(info) }));
      r.push(frame(`其他點都由線性推出：x = x₁e₁ + x₂e₂ ⇒ T(x) = x₁T(e₁) + x₂T(e₂)。所以格線仍是<b>直線、平行、等距</b>，原點不動；例如小旗子的頂點 (−1.5, 1.5) 被送到 ${vec(ap(A, [-1.5, 1.5]))}。`, [ln("for (int i = 0; i < NPTS"), ln("img[i] = add(")], { M: A, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", panel: base.concat(info) }));
      const areaMsg = Math.abs(d) < 1e-9
        ? `det A = 0：單位正方形被壓扁，面積變成 0，所以 A 不可逆。`
        : `det A = ${fmt(d)}：單位正方形變成平行四邊形，面積從 1 變成 |det A| = ${fmt(Math.abs(d))}，任何圖形的面積都乘上這個倍率。` + (d < 0 ? `det &lt; 0 代表方向反轉：小旗子被翻面了（像照鏡子）。` : "");
      info.push(txt("i3", 186, `det A = ${fmt(d)}`), txt("i4", 210, `面積倍率 |det| = ${fmt(Math.abs(d))}`, Math.abs(d) < 1e-9 ? "warn" : ""));
      r.push(frame(areaMsg, ln("double area = fabs("), { M: A, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", sq: "found", panel: base.concat(info) }));
      if (cl.rank === 2) {
        info.push(txt("i5", 242, "rank = 2：可逆", "ok"), txt("i6", 266, "ker T = {0}"), txt("i7", 290, "range T = ℝ²"));
        r.push(frame(`det ≠ 0，rank = 2：只有 0 被送到 0，所以 ker T = {0}（一對一）；兩行張成整個平面，range T = ℝ²（映成）。這種變換可逆，A⁻¹ 把一切變回去。`, ln("if (fabs(det2(A)) > EPS) return 2;"), { M: A, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", sq: "found", panel: base.concat(info) }));
      } else if (cl.rank === 1) {
        info.push(txt("i5", 242, "rank = 1：不可逆", "warn"), txt("i6", 266, `ker T = span{${vec(cl.ker)}}`), txt("i7", 290, `range T = span{${vec(cl.range)}}`));
        r.push(frame(`rank = 1：整個平面被壓到<b>綠色直線</b> range T = span{${vec(cl.range)}} 上（兩行平行）。紅色虛線是 ker T = span{${vec(cl.ker)}}：A·${vec(cl.ker)} = ${vec(ap(A, cl.ker))}，這方向上的向量全被送到 0。nullity 1 + rank 1 = 2 = dim ℝ²。`, [ln("*rangeDir ="), ln("if (fabs(A.a) + fabs(A.b) > EPS)")], { M: A, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", sq: "found", ker: cl.ker, range: cl.range, panel: base.concat(info) }));
      } else {
        info.push(txt("i5", 242, "rank = 0：零變換", "warn"), txt("i6", 266, "ker T = ℝ²"), txt("i7", 290, "range T = {0}"));
        r.push(frame(`A = 0：每個點都被送到原點，ker T = ℝ²（nullity 2）、range T = {0}（rank 0），2 + 0 = 2。`, ln("return 0;"), { M: A, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", sq: "found", panel: base.concat(info) }));
      }
      return r.frames;
    }

    function composite(A, nameA, B, nameB) {
      const C = mul(B, A), Rv = mul(A, B);
      fitScale([I2, A, C]);
      const r = new Recorder();
      const a1 = [A[0][0], A[1][0]], a2 = [A[0][1], A[1][1]], c1 = [C[0][0], C[1][0]], c2 = [C[0][1], C[1][1]];
      const pa = matPanel("A", "T₁", A, 24);
      const pb = matPanel("B", "T₂", B, 120);
      r.push(frame(`合成：先 T₁（${esc(nameA)}），再 T₂（${esc(nameB)}）。原本的平面：橘色 e₁、紫色 e₂、青色小旗子。`, ln("Mat2 compose("), { M: I2, t1: [1, 0], t2: [0, 1], panel: pa.concat(pb) }));
      r.push(frame(`先做 T₁：e₁ → ${vec(a1)}、e₂ → ${vec(a2)}，整個平面跟著動。`, [ln("Vec2 c1 = apply(A, E1);"), ln("Vec2 c2 = apply(A, E2);"), ln("img[i] = add(")], { M: A, t1: a1, t2: a2, panel: pa.map((x) => (x.shape ? Object.assign({}, x, { state: "compare" }) : x)).concat(pb) }));
      r.push(frame(`再對<b>結果</b>做 T₂：e₁ 最後到 ${vec(c1)}、e₂ 最後到 ${vec(c2)}。`, [ln("Vec2 c1 = apply(A, E1);"), ln("Vec2 c2 = apply(A, E2);"), ln("img[i] = add(")], { M: C, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", panel: pa.concat(pb.map((x) => (x.shape ? Object.assign({}, x, { state: "compare" }) : x))) }));
      const same = Math.abs(C[0][0] - Rv[0][0]) + Math.abs(C[0][1] - Rv[0][1]) + Math.abs(C[1][0] - Rv[1][0]) + Math.abs(C[1][1] - Rv[1][1]) < 1e-9;
      const pc = matPanel("C", "T₂T₁", C, 216, ["active", "new"]);
      const note = [txt("i1", 318, `反過來 T₁T₂ = ${matStr(Rv)}`, same ? "" : "warn"), txt("i2", 342, same ? "這組剛好可以交換" : "和 T₂T₁ 不同：順序不能換", same ? "ok" : "warn")];
      r.push(frame(`合成的矩陣是 <b>T₂T₁ = ${matStr(C)}</b>（先做的 T₁ 放<b>右邊</b>），它的兩行正好是 e₁、e₂ 最後的位置。若順序反過來，矩陣是 T₁T₂ = ${matStr(Rv)}，` + (same ? "這組剛好相同。" : "結果不同：矩陣乘法一般不能交換。"), [ln("Mat2 compose("), ln("Mat2 C = {"), ln("S.c * T.a + S.d * T.c")], { M: C, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", sq: "found", panel: pa.concat(pb, pc, note) }));
      const d = det(C), cl = classify(C);
      const more = [txt("i3", 372, `det = ${fmt(det(B))} × ${fmt(det(A))} = ${fmt(d)}，rank ${cl.rank}`, cl.rank < 2 ? "warn" : "")];
      r.push(frame(`det(T₂T₁) = det T₂ · det T₁ = ${fmt(det(B))} × ${fmt(det(A))} = ${fmt(d)}：面積倍率相乘。` + (cl.rank === 2 ? "兩個都可逆，合成也可逆。" : `合成後 rank = ${cl.rank}，不可逆。`), cl.rank === 2 ? ln("if (fabs(det2(A)) > EPS) return 2;") : ln("return classify("), { M: C, t1: c1, t2: c2, n1: "T(e₁)", n2: "T(e₂)", sq: "found", ker: cl.ker, range: cl.range, panel: pa.concat(pb, pc, note, more) }));
      return r.frames;
    }

    // ---------- 輸入解析 ----------
    const num = (s) => {
      const m = String(s).match(/^(-?\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/);
      if (!m) return NaN;
      return m[2] !== undefined ? (+m[2] === 0 ? NaN : +m[1] / +m[2]) : +m[1];
    };
    const rad = (deg) => (deg * Math.PI) / 180;
    const clean = (A) => A.map((row) => row.map((v) => (Math.abs(v - Math.round(v)) < 1e-12 ? Math.round(v) : v) + 0));
    function parseOne(s) {
      const t = s.trim().toLowerCase().replace(/\s+/g, " ");
      if (!t) return "有一段是空的。格式例如 2 1; 1 1、rot 30、ref 45、proj 0、shear 1、scale 2 0.5，合成用 > 串起來。";
      const w = t.split(" ");
      const kw = { rot: 2, ref: 2, proj: 2, shear: 2, scale: 3 };
      if (kw[w[0]] !== undefined) {
        if (w.length !== kw[w[0]]) return `「${esc(t)}」的參數個數不對：rot / ref / proj 後面接一個角度，shear 接一個 k，scale 接兩個倍率。`;
        const a = num(w[1]), b = w[2] !== undefined ? num(w[2]) : 0;
        if (!isFinite(a) || !isFinite(b)) return `「${esc(t)}」裡有看不懂的數字。`;
        const c = Math.cos(rad(a)), s2 = Math.sin(rad(a));
        if (w[0] === "rot") return { M: clean([[c, -s2], [s2, c]]), name: `逆時針旋轉 ${fmt(a)}°` };
        if (w[0] === "ref") return { M: clean([[Math.cos(rad(2 * a)), Math.sin(rad(2 * a))], [Math.sin(rad(2 * a)), -Math.cos(rad(2 * a))]]), name: `對與 x 軸夾 ${fmt(a)}° 的直線鏡射` };
        if (w[0] === "proj") return { M: clean([[c * c, c * s2], [c * s2, s2 * s2]]), name: `投影到與 x 軸夾 ${fmt(a)}° 的直線` };
        if (w[0] === "shear") { if (Math.abs(a) > 3) return "shear 的 k 請在 −3 到 3 之間，不然圖形會超出畫面太多。"; return { M: [[1, a], [0, 1]], name: `水平剪切 k = ${fmt(a)}` }; }
        if (Math.abs(a) > 3 || Math.abs(b) > 3) return "scale 的倍率請在 −3 到 3 之間，不然圖形會超出畫面太多。";
        return { M: [[a, 0], [0, b]], name: `x 方向 × ${fmt(a)}、y 方向 × ${fmt(b)}` };
      }
      const rows = t.split(";").map((r) => r.trim().split(/[\s,]+/).filter(Boolean));
      if (rows.length !== 2 || rows.some((r) => r.length !== 2)) return `看不懂「${esc(t)}」。2×2 矩陣請寫成 a b; c d（列用分號隔開），或用 rot 30 這類指令。`;
      const M = rows.map((r) => r.map(num));
      if (M.flat().some((v) => !isFinite(v))) return `「${esc(t)}」裡有不是數字的項目（可用整數、小數或分數如 1/2）。`;
      if (M.flat().some((v) => Math.abs(v) > 3)) return "矩陣元素請在 −3 到 3 之間，不然變換後的方格會小到看不清楚。";
      return { M, name: "自訂矩陣" };
    }

    const PRESETS = {
      "旋轉 30°": "rot 30",
      "鏡射 y = x": "ref 45",
      "投影到 x 軸": "proj 0",
      "剪切": "shear 1",
      "伸縮": "scale 2 0.5",
      "不可逆": "1 2; 0.5 1",
      "合成": "rot 90 > ref 45",
    };
    const input = ui.input(player, { placeholder: "例如 2 1; 1 1 或 rot 30 > ref 0", value: "1 1; -1 1", width: 210 });
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function build(s) {
      const parts = s.split(">");
      if (parts.length > 2) return "合成一次只接受兩個變換（T₁ > T₂）。";
      const p = parts.map(parseOne);
      const bad = p.find((x) => typeof x === "string");
      if (bad) return bad;
      if (p.length === 2 && [mul(p[1].M, p[0].M)].flat(2).some((v) => Math.abs(v) > 6)) return "合成後的矩陣元素太大（超過 6），畫面放不下。請換小一點的變換。";
      return p.length === 1 ? single(p[0].M, p[0].name) : composite(p[0].M, p[0].name, p[1].M, p[1].name);
    }
    const go = () => {
      const f = build(input.value);
      if (typeof f === "string") return fail(f);
      player.load(f);
    };
    ui.button(player, "變換", go);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const demo = build("1 1; -1 1");
    demo[0].caption = iconHTML("play") + " 按播放看示範：A = [1 1; −1 1] 怎麼把 e₁、e₂ 送到它的兩行，整個方格跟著變形（順時針轉 45° 再放大 √2 倍），面積乘上 |det A| = 2。也可以輸入自己的 2×2 矩陣（列用 ; 隔開），或用 rot 30、ref 45、proj 0、shear 1、scale 2 0.5 這些指令，兩個變換用 > 串起來就是合成（先左後右）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：lt-basis（分數精確計算）
  // ===================================================================
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const F = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
  const fadd = (a, b) => F(a.n * b.d + b.n * a.d, a.d * b.d);
  const fsub = (a, b) => F(a.n * b.d - b.n * a.d, a.d * b.d);
  const fmulq = (a, b) => F(a.n * b.n, a.d * b.d);
  const fdiv = (a, b) => F(a.n * b.d, a.d * b.n);
  const fs = (a) => (a.n < 0 ? "−" : "") + Math.abs(a.n) + (a.d === 1 ? "" : "/" + a.d);
  const fv = (v) => `(${fs(v[0])}, ${fs(v[1])})`;
  const term = (c, name, first) => {      // 係數 c 乘上 name，寫成「+ 3x₁」「− x₂」
    if (c.n === 0) return "";
    const a = { n: Math.abs(c.n), d: c.d };
    const coef = a.n === 1 && a.d === 1 ? "" : a.d === 1 ? fs(a) : "(" + fs(a) + ")";   // 分數係數加括號：(2/5)x₁
    return (c.n < 0 ? (first ? "−" : " − ") : first ? "" : " + ") + coef + name;
  };
  const lin = (a, b) => { const s = term(a, "x₁", true) + term(b, "x₂", a.n === 0); return s || "0"; };

  register("lt-basis", function (root) {
    const ln = (s) => CODE_BASIS.findIndex((l) => l.includes(s)) + 1;
    const player = new Player(root, {
      title: "Standard Matrix from Basis Images 由基底的像求標準矩陣",
      width: 640, height: 400, wide: true,
      code: CODE_BASIS,
      legend: [["compare", "V 與 V⁻¹"], ["active", "正在用的那一行"], ["new", "剛算出的"], ["found", "驗算通過"], ["removed", "不是基底"]],
    });

    const mat = (key, M, x0, y0, st, w) => {
      const out = [];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const s = typeof st === "function" ? st(i, j) : st;
        if (s === null) continue;
        out.push(box(`${key}${i}${j}`, M[i][j] === null ? "?" : fs(M[i][j]), x0 + j * (w || 62), y0 + i * 40, s, (w || 62) - 4, 34));
      }
      return out;
    };
    const L = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls: cls || "", anchor: anchor || "middle" });

    function run(v1, v2, w1, w2, x) {
      const r = new Recorder();
      const V = [[v1[0], v2[0]], [v1[1], v2[1]]], W = [[w1[0], w2[0]], [w1[1], w2[1]]];
      const given = L("g", 320, 22, `v₁ = ${fv(v1)}，v₂ = ${fv(v2)}，T(v₁) = ${fv(w1)}，T(v₂) = ${fv(w2)}` + (x ? `，求 T${fv(x)}` : ""), "", "middle");
      const base = [given, L("vt", 96, 64, "V = [v₁ v₂]", "title"), L("wt", 96, 168, "W = [T(v₁) T(v₂)]", "title")];
      const Vn = (st) => mat("V", V, 66, 96, st), Wn = (st) => mat("W", W, 66, 200, st);
      const frame = (caption, line, extra) => ({ nodes: extra.nodes || [], edges: [], labels: base.concat(extra.labels || []), caption, line });

      r.push(frame(`已知 T 在 v₁、v₂ 上的像。把它們排成矩陣：V = [v₁ v₂]、W = [T(v₁) T(v₂)]。標準矩陣 A 要滿足 Av₁ = T(v₁)、Av₂ = T(v₂)，合起來就是 <b>AV = W</b>。`, [ln("Mat2 V = {"), ln("Mat2 W = {")], { nodes: Vn("compare").concat(Wn("default")) }));
      const dv = fsub(fmulq(V[0][0], V[1][1]), fmulq(V[0][1], V[1][0]));
      const detTxt = `det V = ${fs(V[0][0])}·${fs(V[1][1])} − ${fs(V[0][1])}·${fs(V[1][0])} = ${fs(dv)}`;
      if (dv.n === 0) {
        r.push(frame(`${detTxt}：v₁、v₂ <b>線性相依</b>，不是 ℝ² 的基底。只知道 T 在一條直線上的值，另一個方向完全沒有資訊，所以 T 無法唯一決定（如果 T(v₁)、T(v₂) 不滿足同樣的倍數關係，甚至根本不存在這樣的線性 T）。`, ln("if (fabs(dv) < EPS) return 0;"), { nodes: Vn("removed").concat(Wn("default")), labels: [L("d", 330, 116, detTxt, "warn", "start")] }));
        return r.frames;
      }
      const Vi = [[fdiv(V[1][1], dv), fdiv(F(-V[0][1].n, V[0][1].d), dv)], [fdiv(F(-V[1][0].n, V[1][0].d), dv), fdiv(V[0][0], dv)]];
      const dLab = L("d", 330, 100, detTxt, "", "start");
      r.push(frame(`${detTxt} ≠ 0，v₁、v₂ 是基底，T 被唯一決定。`, ln("double dv = det2(V);"), { nodes: Vn("compare").concat(Wn("default")), labels: [dLab] }));
      const viL = [L("vit", 380, 168, "V⁻¹", "title"), L("dot", 210, 220, "·", "strong")];
      const Vin = (st) => mat("I", Vi, 290, 200, st);
      r.push(frame(`2×2 反矩陣公式：V⁻¹ = (1/det V)·[d −b; −c a]。<b>V⁻¹ 的第 j 行就是 e<sub>j</sub> 在 {v₁, v₂} 下的座標</b>：e₁ = ${fs(Vi[0][0])}·v₁ + ${fs(Vi[1][0])}·v₂，e₂ = ${fs(Vi[0][1])}·v₁ + ${fs(Vi[1][1])}·v₂。`, ln("Mat2 Vinv = {"), { nodes: Vn("compare").concat(Wn("default"), Vin("new")), labels: [dLab].concat(viL) }));
      const A = [[null, null], [null, null]];
      const colA = (j) => [fadd(fmulq(W[0][0], Vi[0][j]), fmulq(W[0][1], Vi[1][j])), fadd(fmulq(W[1][0], Vi[0][j]), fmulq(W[1][1], Vi[1][j]))];
      const aL = [L("at", 540, 168, "A = W V⁻¹", "title"), L("eq", 450, 220, "=", "strong")];
      const An = (st) => mat("A", A, 510, 200, st);
      for (let j = 0; j < 2; j++) {
        const c = colA(j);
        A[0][j] = c[0]; A[1][j] = c[1];
        const e = j === 0 ? "e₁" : "e₂";
        r.push(frame(`A 的第 ${j + 1} 行 = T(${e})。${e} = ${fs(Vi[0][j])}·v₁ + ${fs(Vi[1][j])}·v₂，由線性 T(${e}) = ${fs(Vi[0][j])}·T(v₁) + ${fs(Vi[1][j])}·T(v₂) = ${fv(c)}。這正是 W 乘上 V⁻¹ 的第 ${j + 1} 行。`, ln("*A = compose(W, Vinv);"), { nodes: Vn("compare").concat(Wn("active"), Vin((i, jj) => (jj === j ? "active" : "compare")), An((i, jj) => (jj === j ? "new" : jj < j ? "default" : null))), labels: [dLab].concat(viL, aL) }));
      }
      const av1 = [fadd(fmulq(A[0][0], v1[0]), fmulq(A[0][1], v1[1])), fadd(fmulq(A[1][0], v1[0]), fmulq(A[1][1], v1[1]))];
      const av2 = [fadd(fmulq(A[0][0], v2[0]), fmulq(A[0][1], v2[1])), fadd(fmulq(A[1][0], v2[0]), fmulq(A[1][1], v2[1]))];
      const chk = [L("c1", 330, 280, `驗算 Av₁ = ${fv(av1)} = T(v₁)`, "ok", "start"), L("c2", 330, 304, `驗算 Av₂ = ${fv(av2)} = T(v₂)`, "ok", "start")];
      const formula = `T(x₁, x₂) = (${lin(A[0][0], A[0][1])}, ${lin(A[1][0], A[1][1])})`;
      const fL = L("fm", 24, 334, formula, "strong", "start");
      r.push(frame(`驗算：A 乘回 v₁、v₂ 確實得到 T(v₁)、T(v₂)。寫成公式就是 <b>${formula}</b>。`, ln("return 1;"), { nodes: Vn("compare").concat(Wn("default"), Vin("compare"), An("found")), labels: [dLab].concat(viL, aL, [fL], chk) }));
      if (x) {
        const c1 = fadd(fmulq(Vi[0][0], x[0]), fmulq(Vi[0][1], x[1])), c2 = fadd(fmulq(Vi[1][0], x[0]), fmulq(Vi[1][1], x[1]));
        const tx = [fadd(fmulq(A[0][0], x[0]), fmulq(A[0][1], x[1])), fadd(fmulq(A[1][0], x[0]), fmulq(A[1][1], x[1]))];
        const xL = [L("x1", 24, 362, `T${fv(x)} = A${fv(x)} = ${fv(tx)}`, "strong", "start"), L("x2", 24, 386, `或：x = ${fs(c1)}·v₁ + ${fs(c2)}·v₂ ⇒ T(x) = ${fs(c1)}·T(v₁) + ${fs(c2)}·T(v₂)`, "", "start")];
        r.push(frame(`求 T${fv(x)}：直接用 A 乘，得到 ${fv(tx)}。另一種不求 A 的做法：先解 x = c₁v₁ + c₂v₂（c₁ = ${fs(c1)}、c₂ = ${fs(c2)}），再用線性 T(x) = c₁T(v₁) + c₂T(v₂)，答案一樣。`, [ln("double c1 = (x.x"), ln("double c2 = (v1.x"), ln("*out = add(")], { nodes: Vn("compare").concat(Wn("default"), Vin("compare"), An("found")), labels: [dLab].concat(viL, aL, [fL], chk, xL) }));
      }
      return r.frames;
    }

    const PRESETS = {
      "例 1：T(1,1)、T(1,0)": "1 1; 1 0; 1 -2; -4 1; 5 -3",
      "例 2：T(1,1)、T(2,3)": "1 1; 2 3; 1 -2; -2 5",
      "分數答案": "1 2; 3 1; 2 0; 1 1",
      "相依（非法）": "1 2; 2 4; 1 0; 2 0",
    };
    const input = ui.input(player, { placeholder: "v1; v2; T(v1); T(v2) [; x]", value: PRESETS["例 1：T(1,1)、T(1,0)"], width: 220 });
    const fail = (msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function parse(s) {
      const parts = s.split(";").map((p) => p.trim()).filter((p, i, a) => p !== "" || i < a.length - 1);
      if (parts.length < 4 || parts.length > 5) return "請依序輸入 4 或 5 個向量，用分號隔開：v₁; v₂; T(v₁); T(v₂)，最後可以再加一個要求的 x。例如 1 1; 1 0; 1 -2; -4 1; 5 -3。";
      const vs = [];
      for (const p of parts) {
        const t = p.split(/[\s,]+/).filter(Boolean);
        if (t.length !== 2) return `「${esc(p)}」不是 2 維向量，每個向量要剛好兩個數字。`;
        if (!t.every((z) => /^-?\d+$/.test(z))) return `「${esc(p)}」裡有不是整數的數字，這個動畫只接受整數。`;
        const v = t.map(Number);
        if (v.some((z) => Math.abs(z) > 20)) return "每個分量請在 −20 到 20 之間，數字太大分數會放不進格子。";
        vs.push(v.map((z) => F(z)));
      }
      return vs;
    }
    const go = () => {
      const p = parse(input.value);
      if (typeof p === "string") return fail(p);
      const frames = run(p[0], p[1], p[2], p[3], p[4]);
      const long = frames.flatMap((f) => f.nodes).find((n) => n.label && n.label.length > 6);
      if (long) return fail(`計算過程會出現 ${esc(long.label)} 這種太長的數，格子放不下，請換小一點的數字。`);
      player.load(frames);
    };
    ui.button(player, "求標準矩陣", go);
    Object.keys(PRESETS).forEach((key) => ui.button(player, key, () => { input.value = PRESETS[key]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());

    const p0 = parse(PRESETS["例 1：T(1,1)、T(1,0)"]);
    const demo = run(p0[0], p0[1], p0[2], p0[3], p0[4]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：已知 T(1, 1) = (1, −2)、T(1, 0) = (−4, 1)，怎麼用 A = W V⁻¹ 求出標準矩陣與 T(5, −3)。也可以自己輸入：v₁; v₂; T(v₁); T(v₂)，最後可加一個 x（整數，用分號隔開）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  // 迷你平面：回傳 { nodes, edges, labels } 的 push 函式
  function mini(key, ox, oy, U) {
    const nodes = [], edges = [], labels = [];
    const P = (v) => [ox + v[0] * U, oy - v[1] * U];
    const pt = (id, v, st) => { const [x, y] = P(v); nodes.push(dot(key + id, x, y, st)); return key + id; };
    const seg = (a, b, st, dashed, directed) => edges.push({ from: key + a, to: key + b, state: st, dashed: !!dashed, directed: !!directed });
    const lab = (id, x, y, text, cls, anchor) => labels.push({ id: key + id, x, y, text, cls: cls || "", anchor: anchor || "middle" });
    return { nodes, edges, labels, P, pt, seg, lab };
  }

  // 圖 1：線性 vs 非線性
  figure("lt-linear-test", () => {
    const all = { nodes: [], edges: [], labels: [] };
    const panels = [
      { key: "a", ox: 110, title: "(a) 剪切：線性", f: (p) => [p[0] + 0.5 * p[1], p[1]], note1: "原點不動", note2: "格線仍直、平行、等距", cls: "ok" },
      { key: "b", ox: 320, title: "(b) 平移：不是線性", f: (p) => [p[0] + 0.6, p[1] + 0.4], note1: "T(0) = (0.6, 0.4) ≠ 0", note2: "原點被移走了", cls: "warn" },
      { key: "c", ox: 530, title: "(c) y + x²/2：不是線性", f: (p) => [p[0], p[1] + 0.5 * p[0] * p[0]], note1: "T(0) = 0 但格線彎了", note2: "T(2x) ≠ 2T(x)", cls: "warn" },
    ];
    panels.forEach((pn) => {
      const m = mini(pn.key, pn.ox, 150, 34);
      // 參考軸
      m.pt("ax0", [-2.2, 0]); m.pt("ax1", [2.2, 0]); m.pt("ay0", [0, -1.9]); m.pt("ay1", [0, 2.6]);
      m.seg("ax0", "ax1", "muted", true); m.seg("ay0", "ay1", "muted", true);
      // 變換後的格線：每條線用小段折線畫（彎曲才看得出來）
      const S = 8;
      for (let k = -1; k <= 1; k++) {
        for (let s = 0; s < S; s++) {
          const t0 = -1.4 + (2.8 * s) / S, t1 = -1.4 + (2.8 * (s + 1)) / S;
          const st = k === 0 ? "compare" : "visited";
          m.pt(`h${k}_${s}`, pn.f([t0, k])); m.pt(`h${k}_${s + 1}`, pn.f([t1, k]));
          m.seg(`h${k}_${s}`, `h${k}_${s + 1}`, st);
          m.pt(`v${k}_${s}`, pn.f([k, t0])); m.pt(`v${k}_${s + 1}`, pn.f([k, t1]));
          m.seg(`v${k}_${s}`, `v${k}_${s + 1}`, st);
        }
      }
      const [ox0, oy0] = m.P(pn.f([0, 0]));
      m.nodes.push({ id: pn.key + "o", label: "", x: ox0, y: oy0, r: 5, state: pn.key === "b" ? "removed" : "found" });
      m.lab("t", pn.ox, 22, pn.title, "strong");
      m.lab("n1", pn.ox, 248, pn.note1, pn.cls);
      m.lab("n2", pn.ox, 272, pn.note2, "");
      all.nodes.push(...m.nodes); all.edges.push(...m.edges); all.labels.push(...m.labels);
    });
    return { width: 640, height: 290, ...all };
  });

  // 圖 2：ℝ² 幾何變換一覽
  figure("lt-geometry-gallery", () => {
    const all = { nodes: [], edges: [], labels: [] };
    const c30 = Math.cos(Math.PI / 6), s30 = 0.5;
    const items = [
      ["a", "旋轉 30°", [[c30, -s30], [s30, c30]], "[cos θ −sin θ; sin θ cos θ]"],
      ["b", "鏡射 y = x", [[0, 1], [1, 0]], "[0 1; 1 0]"],
      ["c", "投影到 x 軸", [[1, 0], [0, 0]], "[1 0; 0 0]"],
      ["d", "水平剪切 k = 1", [[1, 1], [0, 1]], "[1 k; 0 1]"],
      ["e", "伸縮 (2, 0.5)", [[2, 0], [0, 0.5]], "[2 0; 0 0.5]"],
      ["f", "鏡射 x 軸", [[1, 0], [0, -1]], "[1 0; 0 −1]"],
    ];
    items.forEach(([key, title, A, ms], idx) => {
      const col = idx % 3, row = Math.floor(idx / 3);
      const ox = 62 + col * 213, oy = 118 + row * 212;
      const m = mini(key, ox, oy, 46);
      m.pt("ax0", [-1.1, 0]); m.pt("ax1", [2.9, 0]); m.pt("ay0", [0, -1.4]); m.pt("ay1", [0, 1.75]);
      m.seg("ax0", "ax1", "muted"); m.seg("ay0", "ay1", "muted");
      // 原本的單位正方形（虛線）
      m.pt("q1", [1, 0]); m.pt("q2", [1, 1]); m.pt("q3", [0, 1]); m.pt("q0", [0, 0]);
      m.seg("q0", "q1", "muted", true); m.seg("q1", "q2", "muted", true); m.seg("q2", "q3", "muted", true); m.seg("q3", "q0", "muted", true);
      // 變換後
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map((p) => ap(A, p));
      corners.forEach((c, k) => m.pt("p" + k, c));
      m.seg("p1", "p2", "compare"); m.seg("p2", "p3", "compare");
      const o = m.P([0, 0]);
      m.nodes.push({ id: key + "o", label: "", x: o[0], y: o[1], r: 3, state: "default" });
      m.pt("t1", corners[1]); m.pt("t2", corners[3]);
      // 被壓成 0 的箭頭（例如投影的 T(e₂)）不畫，免得原點上出現一個方向亂指的箭頭
      if (Math.hypot(...corners[1]) > 1e-9) m.edges.push({ from: key + "o", to: key + "t1", state: "active", directed: true });
      if (Math.hypot(...corners[3]) > 1e-9) m.edges.push({ from: key + "o", to: key + "t2", state: "new", directed: true });
      m.lab("t", ox + 40, oy - 96, title, "strong");
      m.lab("m", ox + 40, oy + 82, ms, "");
      all.nodes.push(...m.nodes); all.edges.push(...m.edges); all.labels.push(...m.labels);
    });
    return { width: 640, height: 430, ...all };
  });

  // 圖 3：合成順序
  figure("lt-composition", () => {
    const all = { nodes: [], edges: [], labels: [] };
    const R90 = [[0, -1], [1, 0]], M45 = [[0, 1], [1, 0]];
    const FL = [[0, 0], [0, 1.5], [0.8, 1.2], [0, 0.9]];
    const rows = [
      { y: 92, mats: [I2, R90, mul(M45, R90)], names: ["原圖", "先轉 90°", "再鏡射 y = x"], res: ["= 鏡射 x 軸", "[1 0; 0 −1]"] },
      { y: 262, mats: [I2, M45, mul(R90, M45)], names: ["原圖", "先鏡射 y = x", "再轉 90°"], res: ["= 鏡射 y 軸", "[−1 0; 0 1]"] },
    ];
    rows.forEach((rw, ri) => {
      rw.mats.forEach((A, k) => {
        const key = `r${ri}${k}`, ox = 62 + k * 140, oy = rw.y;
        const m = mini(key, ox, oy, 34);
        m.pt("ax0", [-1.7, 0]); m.pt("ax1", [1.7, 0]); m.pt("ay0", [0, -1.7]); m.pt("ay1", [0, 1.7]);
        m.seg("ax0", "ax1", "muted"); m.seg("ay0", "ay1", "muted");
        FL.forEach((p, i) => m.pt("f" + i, ap(A, p), "visited"));
        m.seg("f0", "f1", "visited"); m.seg("f1", "f2", "visited"); m.seg("f2", "f3", "visited");
        m.lab("n", ox, oy + 72, rw.names[k], k === 2 ? "strong" : "");
        if (k < 2) m.lab("ar", ox + 70, oy, "→", "title");
        all.nodes.push(...m.nodes); all.edges.push(...m.edges); all.labels.push(...m.labels);
      });
      all.labels.push({ id: "res" + ri, x: 420, y: rw.y - 24, text: rw.res[0], cls: "strong", anchor: "start" });
      all.labels.push({ id: "rm" + ri, x: 420, y: rw.y + 2, text: rw.res[1], cls: "strong", anchor: "start" });
      all.labels.push({ id: "mat" + ri, x: 420, y: rw.y + 28, text: ri === 0 ? "矩陣 = M·R（R 先做，放右邊）" : "矩陣 = R·M（M 先做，放右邊）", anchor: "start" });
    });
    return { width: 640, height: 350, ...all };
  });

  // 圖 4：kernel 與 range（外框用折線畫，裡面不填色，文字才不會被蓋住）
  figure("lt-kernel-range", () => {
    const nodes = [], edges = [];
    const ring = (id, cx, cy, rx, ry, st) => {
      const N = 36;
      for (let k = 0; k < N; k++) {
        const t = (2 * Math.PI * k) / N;
        nodes.push(dot(`${id}${k}`, cx + rx * Math.cos(t), cy + ry * Math.sin(t), st));
      }
      for (let k = 0; k < N; k++) edges.push({ from: `${id}${k}`, to: `${id}${(k + 1) % N}`, state: st });
    };
    ring("V", 160, 160, 120, 110, "muted");
    ring("W", 480, 160, 120, 110, "muted");
    ring("K", 135, 196, 50, 38, "removed");
    ring("R", 480, 170, 78, 66, "found");
    nodes.push(
      { id: "z0", label: "0", x: 135, y: 200, r: 14, state: "default" },
      { id: "z", label: "0", x: 480, y: 194, r: 14, state: "default" },
      { id: "u", label: "v", x: 205, y: 104, r: 15, state: "compare" },
      { id: "tu", label: "T(v)", x: 470, y: 132, r: 22, state: "compare" },
    );
    edges.push({ from: "z0", to: "z", state: "removed", directed: true }, { from: "u", to: "tu", state: "compare", directed: true });
    const labels = [
      { id: "lv", x: 160, y: 30, text: "V（定義域）", cls: "strong" },
      { id: "lw", x: 480, y: 30, text: "W（對應域）", cls: "strong" },
      { id: "lk", x: 135, y: 172, text: "ker T", cls: "warn" },
      { id: "lr", x: 480, y: 222, text: "range T", cls: "ok" },
      { id: "n1", x: 320, y: 298, text: "ker T 整個被送到 W 的 0；所有輸出 T(v) 落在 range T 裡", anchor: "middle" },
      { id: "n2", x: 320, y: 322, text: "兩者都是子空間，而且都含 0；range T = W 時才是映成", anchor: "middle" },
    ];
    return { width: 640, height: 336, nodes, edges, labels };
  });
})();
