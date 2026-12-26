/* =====================================================================
   Vector Spaces and Subspaces（向量空間與子空間）主題的視覺化
   - subspace-checker : 從選單挑一個集合 W（ℝ²、ℝ³ 的條件式、2×2 矩陣、P₂ 多項式），
                        用 W 的兩個成員 u、v 和純量 c 逐步檢查三條件：
                        0 ∈ W、u + v ∈ W、c·u ∈ W；也可以切換成一步檢查 c·u + v ∈ W。
                        失敗時停在反例；ℝ² 時畫出集合（直線、半平面、兩條軸、拋物線）與向量。
   - 靜態圖：subspaces-r2-sets、subspaces-union-sum、subspaces-affine、subspaces-three-lines
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/gen_code.py 從 code/linear-algebra/subspaces.c 原封不動取出
  const CODE_A = /*CODE-A-BEGIN*/[
      "/* 用 W 的兩個成員 u、v 和純量 c 檢查三條件；回傳 0 表示找到反例，*fail 記下是第幾條 */",
      "int checkSubspace(InSet inW, const long u[N], const long v[N], long c, int *fail) {",
      "  long zero[N] = {0}, t[N];",
      "  *fail = 0;",
      "  if (!inW(zero)) { *fail = 1; return 0; }     /* 條件 1：零向量不在 W 裡 */",
      "  vadd(u, v, t);                               /* t = u + v */",
      "  if (!inW(t)) { *fail = 2; return 0; }        /* 條件 2：u + v 跑出 W */",
      "  vscale(c, u, t);                             /* t = c·u */",
      "  if (!inW(t)) { *fail = 3; return 0; }        /* 條件 3：c·u 跑出 W */",
      "  return 1;                                    /* 這組樣本都通過（不是證明，只是沒找到反例） */",
      "}"
  ]/*CODE-A-END*/;
  const CODE_B = /*CODE-B-BEGIN*/[
      "/* 一步檢查：W 非空（看 0 在不在）且 c·u + v ∈ W；c = 1 就是加法、v = 0 就是純量乘法 */",
      "int checkOneStep(InSet inW, const long u[N], const long v[N], long c, int *fail) {",
      "  long zero[N] = {0}, t[N];",
      "  *fail = 0;",
      "  if (!inW(zero)) { *fail = 1; return 0; }     /* 子空間一定含 0；不含就不用再檢查 */",
      "  vscale(c, u, t);                             /* t = c·u */",
      "  vadd(t, v, t);                               /* t = c·u + v */",
      "  if (!inW(t)) { *fail = 4; return 0; }        /* c·u + v 跑出 W */",
      "  return 1;",
      "}"
  ]/*CODE-B-END*/;
  const lnA = (s) => CODE_A.findIndex((l) => l.includes(s)) + 1;
  const lnB = (s) => CODE_B.findIndex((l) => l.includes(s)) + 1;
  const LA = {
    start: lnA("int checkSubspace("), zero: lnA("*fail = 1; return 0;"), add: lnA("vadd(u, v, t);"), addChk: lnA("*fail = 2; return 0;"),
    scale: lnA("vscale(c, u, t);"), scaleChk: lnA("*fail = 3; return 0;"), pass: lnA("return 1;"),
  };
  const LB = {
    start: lnB("int checkOneStep("), zero: lnB("*fail = 1; return 0;"), scale: lnB("vscale(c, u, t);"), add: lnB("vadd(t, v, t);"),
    chk: lnB("*fail = 4; return 0;"), pass: lnB("return 1;"),
  };

  // ---------- 數字與物件的顯示 ----------
  const MINUS = "−";
  const sn = (n) => (n < 0 ? MINUS + -n : String(n));           // −3
  const fm = (n) => (n < 0 ? "(" + MINUS + -n + ")" : String(n)); // (−3)，放在運算式中間
  function poly(v) {
    const t = [];
    [[v[0], ""], [v[1], "x"], [v[2], "x²"]].forEach(([c, x]) => {
      if (c === 0) return;
      const a = Math.abs(c), body = x && a === 1 ? x : a + x;
      t.push(t.length ? (c < 0 ? " − " : " + ") + body : (c < 0 ? MINUS : "") + body);
    });
    return t.length ? t.join("") : "0";
  }
  const SPACES = {
    R2: { n: 2, name: "ℝ²", show: (v) => `(${sn(v[0])}, ${sn(v[1])})`, fmt: "2 個數，例如 1 -1; 2 -2" },
    R3: { n: 3, name: "ℝ³", show: (v) => `(${sn(v[0])}, ${sn(v[1])}, ${sn(v[2])})`, fmt: "3 個數，例如 1 2 -3; 0 1 -1" },
    M2: { n: 4, name: "M₂ₓ₂", show: (v) => `[${sn(v[0])}, ${sn(v[1])}; ${sn(v[2])}, ${sn(v[3])}]`, fmt: "4 個數 a b c d 代表 [a, b; c, d]，例如 1 2 2 3; 0 1 1 0" },
    P2: { n: 3, name: "P₂", show: poly, fmt: "3 個數 a b c 代表 a + bx + cx²，例如 1 -1 0; 0 1 -1" },
  };
  const eqs = (ok) => (ok ? "" : "，不成立");

  // ---------- 集合 W ----------
  // test：v 在不在 W；expl：把條件代入的過程；proof：是子空間時的一般證明；why：不是子空間的原因
  const SETS = [
    { id: "L0", sp: "R2", opt: "ℝ²：x + y = 0", def: "W = {(x, y) : x + y = 0}", sub: true, draw: { line: [1, -1], at: [0, 0] },
      test: (v) => v[0] + v[1] === 0, expl: (v) => `x + y = ${sn(v[0])} + ${fm(v[1])} = ${sn(v[0] + v[1])}${v[0] + v[1] === 0 ? "" : " ≠ 0"}`,
      pre: [[2, -2], [-3, 3], -2], proof: "u = (x₁, y₁)、v = (x₂, y₂) 都滿足 x + y = 0，則 (cx₁ + x₂) + (cy₁ + y₂) = c(x₁ + y₁) + (x₂ + y₂) = c·0 + 0 = 0。齊次線性方程式的解集合一定是子空間（過原點的直線）。" },
    { id: "L1", sp: "R2", opt: "ℝ²：x + y = 1", def: "W = {(x, y) : x + y = 1}", sub: false, draw: { line: [1, -1], at: [1, 0] },
      test: (v) => v[0] + v[1] === 1, expl: (v) => `x + y = ${sn(v[0])} + ${fm(v[1])} = ${sn(v[0] + v[1])}${v[0] + v[1] === 1 ? "" : " ≠ 1"}`,
      pre: [[1, 0], [0, 1], 2], why: "右邊是非零常數 1，直線沒有通過原點；兩個成員相加會變成 x + y = 2。" },
    { id: "AX", sp: "R2", opt: "ℝ²：xy = 0（兩條座標軸）", def: "W = {(x, y) : xy = 0}", sub: false, draw: { axes: true },
      test: (v) => v[0] * v[1] === 0, expl: (v) => `xy = ${fm(v[0])}·${fm(v[1])} = ${sn(v[0] * v[1])}${v[0] * v[1] === 0 ? "" : " ≠ 0"}`,
      pre: [[1, 0], [0, 1], 3], why: "W 是 x 軸 ∪ y 軸。乘上純量還留在同一條軸上，但一條軸上的向量加另一條軸上的向量會跑到兩軸之外。" },
    { id: "HP", sp: "R2", opt: "ℝ²：x ≥ 0（右半平面）", def: "W = {(x, y) : x ≥ 0}", sub: false, draw: { half: true },
      test: (v) => v[0] >= 0, expl: (v) => `x = ${sn(v[0])} ${v[0] >= 0 ? "≥" : "<"} 0`,
      pre: [[2, 1], [1, -2], -1], why: "加法封閉（非負 + 非負還是非負），但不等式乘上負數會反向，c = −1 就跑到左半平面。" },
    { id: "Q1", sp: "R2", opt: "ℝ²：x ≥ 0 且 y ≥ 0（第一象限）", def: "W = {(x, y) : x ≥ 0, y ≥ 0}", sub: false, draw: { quad: true },
      test: (v) => v[0] >= 0 && v[1] >= 0, expl: (v) => `x = ${sn(v[0])} ${v[0] >= 0 ? "≥" : "<"} 0，y = ${sn(v[1])} ${v[1] >= 0 ? "≥" : "<"} 0`,
      pre: [[1, 2], [2, 0], -1], why: "和半平面一樣：加法封閉，但乘上負數就離開第一象限。" },
    { id: "X2Y", sp: "R2", opt: "ℝ²：x = 2y", def: "W = {(x, y) : x = 2y}", sub: true, draw: { line: [2, 1], at: [0, 0] },
      test: (v) => v[0] === 2 * v[1], expl: (v) => `x = ${sn(v[0])}，2y = ${sn(2 * v[1])}${eqs(v[0] === 2 * v[1])}`,
      pre: [[2, 1], [-4, -2], 3], proof: "x₁ = 2y₁、x₂ = 2y₂ ⇒ cx₁ + x₂ = 2(cy₁ + y₂)。W = span{(2, 1)}，是過原點的直線。" },
    { id: "PAR", sp: "R2", opt: "ℝ²：y = x²（拋物線）", def: "W = {(x, y) : y = x²}", sub: false, draw: { parabola: true },
      test: (v) => v[1] === v[0] * v[0], expl: (v) => `y = ${sn(v[1])}，x² = ${sn(v[0] * v[0])}${eqs(v[1] === v[0] * v[0])}`,
      pre: [[1, 1], [-1, 1], 2], why: "拋物線通過原點，但條件不是線性的：(x₁ + x₂)² ≠ x₁² + x₂²。" },
    { id: "Z", sp: "R2", opt: "ℝ²：{0}（只有零向量）", def: "W = {(0, 0)}", sub: true, draw: { zero: true },
      test: (v) => v[0] === 0 && v[1] === 0, expl: (v) => (v[0] === 0 && v[1] === 0 ? "是零向量" : "不是零向量"),
      pre: [[0, 0], [0, 0], 5], proof: "W 唯一的成員是 0，c·0 + 0 = 0。{0} 是最小的子空間（零子空間）。" },
    { id: "R3L", sp: "R3", opt: "ℝ³：x = 2y 且 z = 0", def: "W = {(x, y, z) : x = 2y, z = 0}", sub: true,
      test: (v) => v[0] === 2 * v[1] && v[2] === 0, expl: (v) => `x = ${sn(v[0])}，2y = ${sn(2 * v[1])}，z = ${sn(v[2])}`,
      pre: [[2, 1, 0], [-4, -2, 0], -1], form: ["成員：(2t, t, 0)", "兩條齊次方程式的交集", "= span{(2, 1, 0)}，直線"],
      proof: "兩條齊次方程式 x − 2y = 0、z = 0 的解集合；每一條都對 c·u + v 封閉，交集也封閉。W = span{(2, 1, 0)}，ℝ³ 中過原點的直線。" },
    { id: "R3P", sp: "R3", opt: "ℝ³：x + y + z = 0", def: "W = {(x, y, z) : x + y + z = 0}", sub: true,
      test: (v) => v[0] + v[1] + v[2] === 0, expl: (v) => `x + y + z = ${sn(v[0])} + ${fm(v[1])} + ${fm(v[2])} = ${sn(v[0] + v[1] + v[2])}`,
      pre: [[1, 2, -3], [2, -1, -1], 2], form: ["成員：(a, b, −a − b)", "一條齊次方程式", "→ 過原點的平面"],
      proof: "x + y + z 是線性的：(cx₁ + x₂) + (cy₁ + y₂) + (cz₁ + z₂) = c·0 + 0 = 0。過原點的平面，dim = 2。" },
    { id: "R3Z", sp: "R3", opt: "ℝ³：z = 1", def: "W = {(x, y, z) : z = 1}", sub: false,
      test: (v) => v[2] === 1, expl: (v) => `z = ${sn(v[2])}${v[2] === 1 ? "" : " ≠ 1"}`,
      pre: [[1, 0, 1], [0, 1, 1], 2], form: ["成員：(a, b, 1)", "平行 xy 平面、高度 1", "的平面，不過原點"], why: "平面 z = 1 不過原點；兩個成員相加 z 變成 2。" },
    { id: "CONE", sp: "R3", opt: "ℝ³：x² + y² = z²（圓錐）", def: "W = {(x, y, z) : x² + y² = z²}", sub: false,
      test: (v) => v[0] * v[0] + v[1] * v[1] === v[2] * v[2], expl: (v) => `x² + y² = ${sn(v[0] * v[0] + v[1] * v[1])}，z² = ${sn(v[2] * v[2])}${eqs(v[0] * v[0] + v[1] * v[1] === v[2] * v[2])}`,
      pre: [[1, 0, 1], [0, 1, 1], -3], form: ["含 0、對純量乘法封閉", "（兩邊同乘 c²）", "但條件是二次的"], why: "含零向量、純量乘法也封閉（兩邊同乘 c²），但加法不封閉：條件是二次式，不是線性的。" },
    { id: "SYM", sp: "M2", opt: "M₂ₓ₂：Aᵀ = A（對稱）", def: "W = {A ∈ M₂ₓ₂ : Aᵀ = A}", sub: true,
      test: (v) => v[1] === v[2], expl: (v) => `b = ${sn(v[1])}，c = ${sn(v[2])}${v[1] === v[2] ? "，相等" : "，不相等"}`,
      pre: [[1, 2, 2, 3], [0, -1, -1, 4], -2], form: ["成員：[a, b; b, d]", "Aᵀ = A ⇔ b = c", "轉置是線性的"],
      proof: "(cA + B)ᵀ = cAᵀ + Bᵀ = cA + B。轉置保持加法與純量乘法，所以對稱矩陣對 c·A + B 封閉。" },
    { id: "SKEW", sp: "M2", opt: "M₂ₓ₂：Aᵀ = −A（反對稱）", def: "W = {A ∈ M₂ₓ₂ : Aᵀ = −A}", sub: true,
      test: (v) => v[0] === 0 && v[3] === 0 && v[1] === -v[2], expl: (v) => `a = ${sn(v[0])}，d = ${sn(v[3])}，b + c = ${sn(v[1] + v[2])}`,
      pre: [[0, 1, -1, 0], [0, -3, 3, 0], 2], form: ["成員：[0, b; −b, 0]", "對角線必須是 0", "b = −c"],
      proof: "(cA + B)ᵀ = cAᵀ + Bᵀ = −cA − B = −(cA + B)。" },
    { id: "TR0", sp: "M2", opt: "M₂ₓ₂：tr A = 0", def: "W = {A ∈ M₂ₓ₂ : a + d = 0}", sub: true,
      test: (v) => v[0] + v[3] === 0, expl: (v) => `tr A = ${sn(v[0])} + ${fm(v[3])} = ${sn(v[0] + v[3])}`,
      pre: [[1, 2, 3, -1], [2, 0, 1, -2], 3], form: ["成員：[a, b; c, −a]", "trace 是線性函數", ""],
      proof: "tr(cA + B) = c·tr A + tr B = c·0 + 0 = 0。trace 是線性函數，「線性函數 = 0」的集合一定是子空間。" },
    { id: "TR1", sp: "M2", opt: "M₂ₓ₂：tr A = 1", def: "W = {A ∈ M₂ₓ₂ : a + d = 1}", sub: false,
      test: (v) => v[0] + v[3] === 1, expl: (v) => `tr A = ${sn(v[0])} + ${fm(v[3])} = ${sn(v[0] + v[3])}${v[0] + v[3] === 1 ? "" : " ≠ 1"}`,
      pre: [[1, 0, 0, 0], [0, 0, 0, 1], 2], form: ["線性函數 = 非零常數", "零矩陣的 trace 是 0", ""], why: "零矩陣的 trace 是 0 ≠ 1；而且 tr(A + B) = 2。" },
    { id: "DET0", sp: "M2", opt: "M₂ₓ₂：det A = 0（奇異）", def: "W = {A ∈ M₂ₓ₂ : det A = 0}", sub: false,
      test: (v) => v[0] * v[3] - v[1] * v[2] === 0, expl: (v) => `det = ${fm(v[0])}·${fm(v[3])} − ${fm(v[1])}·${fm(v[2])} = ${sn(v[0] * v[3] - v[1] * v[2])}`,
      pre: [[1, 0, 0, 0], [0, 0, 0, 1], 2], form: ["含零矩陣、cA 也奇異", "（det(cA) = c²det A）", "但 det 不是線性的"], why: "det(cA) = c²·det A，所以含 0、純量乘法封閉；但 det(A + B) ≠ det A + det B，兩個奇異矩陣可以加成單位矩陣。" },
    { id: "INV", sp: "M2", opt: "M₂ₓ₂：可逆矩陣", def: "W = {A ∈ M₂ₓ₂ : det A ≠ 0}", sub: false,
      test: (v) => v[0] * v[3] - v[1] * v[2] !== 0, expl: (v) => `det = ${fm(v[0])}·${fm(v[3])} − ${fm(v[1])}·${fm(v[2])} = ${sn(v[0] * v[3] - v[1] * v[2])}${v[0] * v[3] - v[1] * v[2] === 0 ? "，不可逆" : ""}`,
      pre: [[1, 0, 0, 1], [-1, 0, 0, -1], 2], form: ["零矩陣不可逆", "I + (−I) = 0 也不可逆", ""], why: "零矩陣不可逆，第一條就不成立；而且 I + (−I) = 0 也說明加法不封閉。" },
    { id: "SQ0", sp: "M2", opt: "M₂ₓ₂：A² = 0", def: "W = {A ∈ M₂ₓ₂ : A² = 0}", sub: false,
      test: (v) => { const [a, b, c, d] = v; return a * a + b * c === 0 && a * b + b * d === 0 && c * a + d * c === 0 && c * b + d * d === 0; },
      expl: (v) => { const [a, b, c, d] = v; const s = [a * a + b * c, a * b + b * d, c * a + d * c, c * b + d * d]; return `A² = [${s.map(sn).slice(0, 2).join(", ")}; ${s.map(sn).slice(2).join(", ")}]`; },
      pre: [[0, 1, 0, 0], [0, 0, 1, 0], 5], form: ["含零矩陣、(cA)² = c²A²", "但 (A + B)² 有交叉項", "AB + BA"], why: "(cA)² = c²A² 所以純量乘法封閉；但 (A + B)² = A² + AB + BA + B²，交叉項 AB + BA 不一定是 0。" },
    { id: "P1", sp: "P2", opt: "P₂：p(1) = 0", def: "W = {p ∈ P₂ : p(1) = 0}", sub: true,
      test: (v) => v[0] + v[1] + v[2] === 0, expl: (v) => `p(1) = ${sn(v[0])} + ${fm(v[1])} + ${fm(v[2])} = ${sn(v[0] + v[1] + v[2])}`,
      pre: [[1, -1, 0], [0, 1, -1], -2], form: ["成員：(x − 1)(αx + β)", "代值 p ↦ p(1) 是線性的", ""],
      proof: "(cp + q)(1) = c·p(1) + q(1) = c·0 + 0 = 0。「在某點的值 = 0」是線性條件。" },
    { id: "P0", sp: "P2", opt: "P₂：p(0) = 1", def: "W = {p ∈ P₂ : p(0) = 1}", sub: false,
      test: (v) => v[0] === 1, expl: (v) => `p(0) = ${sn(v[0])}${v[0] === 1 ? "" : " ≠ 1"}`,
      pre: [[1, 1, 0], [1, 0, -1], 2], form: ["常數項固定是 1", "零多項式的 p(0) = 0", ""], why: "零多項式 p(0) = 0 ≠ 1；兩個成員相加常數項變成 2。" },
  ];
  const byId = Object.fromEntries(SETS.map((s) => [s.id, s]));

  // 在小範圍（每個分量 −3～3）窮舉 W 的成員，給「隨機成員」用
  function membersOf(S) {
    const n = SPACES[S.sp].n, out = [], v = new Array(n).fill(-3);
    for (;;) {
      if (S.test(v)) out.push(v.slice());
      let i = 0;
      while (i < n && v[i] === 3) v[i++] = -3;
      if (i === n) break;
      v[i]++;
    }
    return out;
  }

  // ---------- 版面 ----------
  const W = 660, H = 430;
  const RX = 120, RW = 214, ROW0 = 128, RH = 58;          // 左邊每一列：方框中心 x、寬、第一列 y、列高
  const PX0 = 362, PX1 = 646, PY0 = 112, PY1 = 396;       // 右邊座標平面的範圍
  const Pt = (id, x, y, st) => ({ id, label: "", x, y, r: 0.5, state: st || "muted" });

  register("subspace-checker", function (root) {
    const player = new Player(root, {
      title: "Subspace Checker 子空間檢查器",
      width: W, height: H, code: CODE_A, wide: true,
      legend: [["compare", "W 的成員 u、v"], ["active", "正在檢查"], ["found", "仍在 W 裡"], ["removed", "反例：跑出 W"], ["visited", "集合 W"]],
    });

    // 下拉選單（viz-core 沒有 select 元件，照其他主題的做法直接加在工具列）
    const sel = document.createElement("select");
    sel.className = "vinput";
    sel.setAttribute("aria-label", "選擇集合 W");
    SETS.forEach((s) => { const o = document.createElement("option"); o.value = s.id; o.textContent = s.opt; sel.appendChild(o); });
    player.toolbar.appendChild(sel);
    const inUV = ui.input(player, { value: "", width: 170, placeholder: "u; v" });
    inUV.setAttribute("aria-label", "W 的兩個成員 u; v");
    const inC = ui.input(player, { value: "", width: 52, placeholder: "c" });
    inC.setAttribute("aria-label", "純量 c");
    let oneStep = false;

    function frameFor(S, st) {
      const sp = SPACES[S.sp], nodes = [], edges = [], labels = [];
      const isR2 = S.sp === "R2";
      labels.push({ id: "def", x: 16, y: 22, text: `${S.def}  ⊆ ${sp.name}`, cls: "strong", anchor: "start" });
      // 條件清單
      const conds = oneStep ? [["c1", "① 0 ∈ W"], ["c4", "② c·u + v ∈ W"]] : [["c1", "① 0 ∈ W"], ["c2", "② u + v ∈ W"], ["c3", "③ c·u ∈ W"]];
      const cw = oneStep ? 200 : 140;
      conds.forEach(([k, t], i) => nodes.push({ id: "ck" + k, label: t, shape: "box", x: 16 + cw / 2 + i * (cw + 14), y: 62, w: cw, h: 32, state: st.cond[k] || "default" }));
      // 左邊每一列：名稱 = 值、∈/∉、代入的過程
      const rw = isR2 ? RW : 292, rx = isR2 ? RX : 16 + rw / 2;   // 矩陣、多項式比較長，右邊沒有座標平面，方框加寬
      st.rows.forEach((r, i) => {
        const y = ROW0 + i * RH;
        nodes.push({ id: "rw" + r.key, label: `${r.name} = ${sp.show(r.v)}`, shape: "box", x: rx, y, w: rw, h: 32, state: r.state });
        if (r.mark != null) labels.push({ id: "rm" + r.key, x: rx + rw / 2 + 8, y, text: r.mark ? "∈ W" : "∉ W", cls: r.mark ? "ok" : "warn", anchor: "start" });
        if (r.expl) labels.push({ id: "re" + r.key, x: rx - rw / 2 + 4, y: y + 26, text: r.expl, anchor: "start", cls: r.mark === false ? "warn" : "" });
      });
      if (isR2) drawPlane(S, st, nodes, edges, labels);
      else {
        labels.push({ id: "fT", x: PX0 + 4, y: PY0 + 16, text: "看 W 的條件", cls: "title", anchor: "start" });
        (S.form || []).forEach((t, i) => t && labels.push({ id: "fL" + i, x: PX0 + 4, y: PY0 + 48 + i * 28, text: t, anchor: "start", cls: i === 0 ? "strong" : "" }));
        if (st.verdict) labels.push({ id: "fV", x: PX0 + 4, y: PY0 + 160, text: st.verdict[0], cls: st.verdict[1], anchor: "start" });
      }
      return { nodes, edges, labels };
    }

    // ℝ² 的座標平面：集合 W 用青色，u、v 藍色，正在檢查的結果橘色，最後綠色（在 W）或紅色（反例）
    let scale = 1;
    function drawPlane(S, st, nodes, edges, labels) {
      const R = scale, cx = (PX0 + PX1) / 2, cy = (PY0 + PY1) / 2, U = (PX1 - PX0) / 2 / R;
      const P = (x, y) => [cx + x * U, cy - y * U];
      const inBox = (p) => p[0] >= PX0 - 0.5 && p[0] <= PX1 + 0.5 && p[1] >= PY0 - 0.5 && p[1] <= PY1 + 0.5;
      // 座標軸
      nodes.push(Pt("gxl", ...P(-R, 0)), Pt("gxr", ...P(R, 0)), Pt("gyb", ...P(0, -R)), Pt("gyt", ...P(0, R)));
      const ax = S.draw.axes;
      edges.push({ from: "gxl", to: "gxr", state: ax ? "visited" : "muted", dashed: !ax }, { from: "gyb", to: "gyt", state: ax ? "visited" : "muted", dashed: !ax });
      labels.push({ id: "gx", x: PX1 - 4, y: cy - 12, text: "x", anchor: "end" }, { id: "gy", x: cx + 10, y: PY0 + 8, text: "y", anchor: "start" });
      labels.push({ id: "gR", x: PX1, y: PY1 + 18, text: `範圍 −${R}～${R}`, anchor: "end" });
      const d = S.draw;
      if (d.line) {          // 直線 at + t·dir，裁切到方框
        const [a, b] = d.line, [x0, y0] = d.at, ts = [];
        [[a, x0, R], [a, x0, -R], [b, y0, R], [b, y0, -R]].forEach(([k, s0, lim]) => { if (k) ts.push((lim - s0) / k); });
        const pts = ts.map((t) => [x0 + a * t, y0 + b * t]).filter(([x, y]) => Math.abs(x) <= R + 1e-9 && Math.abs(y) <= R + 1e-9);
        pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
        nodes.push(Pt("gl0", ...P(...pts[0])), Pt("gl1", ...P(...pts[pts.length - 1])));
        edges.push({ from: "gl0", to: "gl1", state: "visited" });
      }
      if (d.half) {          // 右半平面：邊界 + 幾條直的陰影線
        nodes.push(Pt("gh0", ...P(0, -R)), Pt("gh1", ...P(0, R)));
        edges.push({ from: "gh0", to: "gh1", state: "visited" });
        for (let k = 1; k <= 4; k++) {
          const x = (R * k) / 4.4;
          nodes.push(Pt("gha" + k, ...P(x, -R)), Pt("ghb" + k, ...P(x, R)));
          edges.push({ from: "gha" + k, to: "ghb" + k, state: "visited", dashed: true });
        }
      }
      if (d.quad) {
        nodes.push(Pt("gq0", ...P(0, 0)), Pt("gq1", ...P(R, 0)), Pt("gq2", ...P(0, R)));
        edges.push({ from: "gq0", to: "gq1", state: "visited" }, { from: "gq0", to: "gq2", state: "visited" });
        for (let k = 1; k <= 4; k++) {
          const x = (R * k) / 4.4;
          nodes.push(Pt("gqa" + k, ...P(x, 0)), Pt("gqb" + k, ...P(x, R)));
          edges.push({ from: "gqa" + k, to: "gqb" + k, state: "visited", dashed: true });
        }
      }
      if (d.parabola) {
        const M = Math.sqrt(R), K = 16;
        for (let i = 0; i <= K; i++) {
          const x = -M + (2 * M * i) / K;
          nodes.push(Pt("gp" + i, ...P(x, x * x)));
          if (i) edges.push({ from: "gp" + (i - 1), to: "gp" + i, state: "visited" });
        }
      }
      if (d.zero) nodes.push({ id: "gz", label: "", x: cx, y: cy, r: 5, state: "visited" });
      // 向量
      nodes.push(Pt("gO", cx, cy));
      // 零向量都畫在原點：合併成一個點、一個標籤，避免文字疊在一起
      const zeros = st.rows.filter((r) => r.plot && r.v[0] === 0 && r.v[1] === 0);
      if (zeros.length) {
        const zs = zeros.some((r) => r.state === "removed") ? "removed" : zeros.some((r) => r.state === "active") ? "active" : zeros.some((r) => r.state === "found") ? "found" : "compare";
        nodes.push({ id: "gvZ", label: "", x: cx, y: cy, r: 5, state: zs });
        const names = zeros.map((r) => r.name).filter((nm) => nm !== "0");
        labels.push({ id: "gnZ", x: cx + 8, y: cy + 16, text: names.length ? names.join(" = ") + " = 0" : "0", anchor: "start", cls: zs === "removed" ? "warn" : "" });
      }
      st.rows.forEach((r) => {
        if (!r.plot || (r.v[0] === 0 && r.v[1] === 0)) return;
        const p = P(r.v[0], r.v[1]);
        if (!inBox(p)) return;
        const es = r.pstate || (r.state === "default" ? "compare" : r.state);
        nodes.push(Pt("gv" + r.key, ...p, "default"));
        edges.push({ from: "gO", to: "gv" + r.key, state: es, directed: true, dashed: es === "muted" });
        const dx = p[0] - cx, dy = p[1] - cy, len = Math.hypot(dx, dy) || 1;
        // 標籤放在箭頭尖端外側；估計字寬，超出畫面就改放到尖端的另一側
        let lx = p[0] + (dx / len) * 14, ly = p[1] + (dy / len) * 12, an = dx < -3 ? "end" : dx > 3 ? "start" : "middle";
        const tw = r.name.length * 8;
        if (an === "start" && lx + tw > W - 4) { an = "end"; lx = p[0] - 10; ly = p[1] + (dy > 0 ? 16 : -16); }
        if (an === "end" && lx - tw < PX0 - 16) { an = "start"; lx = p[0] + 10; ly = p[1] + (dy > 0 ? 16 : -16); }
        labels.push({ id: "gn" + r.key, x: lx, y: ly, text: r.name, anchor: an, cls: r.state === "removed" ? "warn" : r.state === "found" ? "ok" : "" });
      });
    }

    const add = (u, v) => u.map((x, i) => x + v[i]);
    const mul = (c, u) => u.map((x) => c * x);

    function run(S, u, v, c) {
      player.setCode(oneStep ? CODE_B : CODE_A);
      const sp = SPACES[S.sp], L = oneStep ? LB : LA, n = sp.n;
      const zero = new Array(n).fill(0);
      const r = new Recorder();
      const st = { cond: {}, rows: [] };
      const row = (key, name, vec, state, plot = true) => ({ key, name, v: vec, state, plot, mark: null, expl: "" });
      const rows = {
        u: Object.assign(row("u", "u", u, "compare"), { mark: true, expl: S.expl(u) }),
        v: Object.assign(row("v", "v", v, "compare"), { mark: true, expl: S.expl(v) }),
      };
      const out = (cap, line) => r.push(Object.assign(frameFor(S, st), { caption: cap, line }));
      // 依 c、u、v 決定 ℝ² 的縮放（整段固定，畫面才不會跳）
      if (S.sp === "R2") {
        const all = [u, v, add(u, v), mul(c, u), add(mul(c, u), v)];
        const m = Math.max(2.5, ...all.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]))));
        scale = Math.ceil(m * 1.25);
      }
      st.rows = [rows.u, rows.v];
      out(`檢查 <b>${esc(S.def)}</b> 是不是 ${sp.name} 的子空間。${oneStep ? "用一步檢查：<b>0 ∈ W</b>，以及<b>對任意 c 與 u、v ∈ W，c·u + v ∈ W</b>（c = 1 就是加法封閉、v = 0 就是純量乘法封閉）。" : "子空間要同時滿足三條：<b>含零向量、加法封閉、純量乘法封閉</b>。"}先選好 W 的兩個成員 u、v（代入條件確認它們都在 W 裡）和純量 c = ${sn(c)}。`, L.start);

      // 條件 1：零向量
      const z = Object.assign(row("z", "0", zero, "active"), { expl: S.expl(zero) });
      st.rows = [rows.u, rows.v, z];
      st.cond.c1 = "active";
      out(`條件 ①：子空間一定含零向量（取任意成員乘 0 就得到 0，所以封閉的集合必含 0）。把 0 = ${esc(sp.show(zero))} 代入：${esc(S.expl(zero))}。`, L.zero);
      const z0 = S.test(zero);
      z.state = z0 ? "found" : "removed"; z.mark = z0; st.cond.c1 = z0 ? "found" : "removed";
      if (!z0) {
        st.verdict = ["不是子空間：0 ∉ W", "warn"];
        out(`<b>0 ∉ W</b>，第一條就不成立，<b>W 不是子空間</b>，後面不用再檢查。${esc(S.why || "")}`, L.zero);
        st.verdict = null;
        return r.frames;
      }
      out(`${esc(S.expl(zero))}，<b>0 ∈ W</b>。這條只說明 W 非空、有機會是子空間；含 0 不代表一定是子空間。`, L.zero);

      let fails = null;
      if (!oneStep) {
        // 條件 2：加法
        const s = row("s", "u + v", add(u, v), "active");
        st.rows = [rows.u, rows.v, z, s]; st.cond.c2 = "active";
        out(`條件 ②：u + v = ${esc(sp.show(u))} + ${esc(sp.show(v))} = <b>${esc(sp.show(s.v))}</b>（逐個分量相加），還在 W 裡嗎？`, L.add);
        const ok2 = S.test(s.v);
        s.state = ok2 ? "found" : "removed"; s.mark = ok2; s.expl = S.expl(s.v); st.cond.c2 = ok2 ? "found" : "removed";
        if (!ok2) fails = ["②", s];
        else out(`${esc(S.expl(s.v))}，<b>u + v ∈ W</b>，這組 u、v 沒有違反加法封閉。`, L.addChk);
        if (!fails) {
          // 條件 3：純量乘法
          const m = row("m", "c·u", mul(c, u), "active");
          st.rows = [rows.u, rows.v, z, s, m]; st.cond.c3 = "active";
          out(`條件 ③：c·u = ${fm(c)}·${esc(sp.show(u))} = <b>${esc(sp.show(m.v))}</b>（每個分量乘 ${sn(c)}）${c < 0 ? "，c 是負數，方向會反過來" : ""}，還在 W 裡嗎？`, L.scale);
          const ok3 = S.test(m.v);
          m.state = ok3 ? "found" : "removed"; m.mark = ok3; m.expl = S.expl(m.v); st.cond.c3 = ok3 ? "found" : "removed";
          if (!ok3) fails = ["③", m];
          else out(`${esc(S.expl(m.v))}，<b>c·u ∈ W</b>。`, L.scaleChk);
        }
      } else {
        const m = Object.assign(row("m", "c·u", mul(c, u), "active"), { expl: `先算 ${fm(c)}·${sp.show(u)}` });
        st.rows = [rows.u, rows.v, z, m]; st.cond.c4 = "active";
        out(`先算 c·u = ${fm(c)}·${esc(sp.show(u))} = <b>${esc(sp.show(m.v))}</b>（中間結果，不用檢查）。`, L.scale);
        const t = row("t", "c·u + v", add(m.v, v), "active");
        m.state = "default"; m.pstate = "muted";
        st.rows = [rows.u, rows.v, z, m, t];
        out(`再加上 v：c·u + v = ${esc(sp.show(m.v))} + ${esc(sp.show(v))} = <b>${esc(sp.show(t.v))}</b>，還在 W 裡嗎？`, L.add);
        const ok = S.test(t.v);
        t.state = ok ? "found" : "removed"; t.mark = ok; t.expl = S.expl(t.v); st.cond.c4 = ok ? "found" : "removed";
        if (!ok) fails = ["②", t];
        else out(`${esc(S.expl(t.v))}，<b>c·u + v ∈ W</b>。`, L.chk);
      }

      if (fails) {
        const [k, x] = fails;
        st.verdict = ["不是子空間：找到反例", "warn"];
        out(`${esc(S.expl(x.v))}，<b>${esc(x.name)} = ${esc(sp.show(x.v))} ∉ W</b>。條件 ${k} 不成立，這就是一個<b>反例</b>：u、v 都在 W 裡，${esc(x.name)} 卻跑出去了，所以 <b>W 不是子空間</b>。要否定只需要一個具體反例。${esc(S.why || "")}`,
          oneStep ? LB.chk : k === "②" ? LA.addChk : LA.scaleChk);
        st.verdict = null;
        return r.frames;
      }
      if (S.sub) {
        st.verdict = ["是子空間（見下方一般證明）", "ok"];
        out(`這組 u、v、c 都通過了。但<b>例子通過不是證明</b>：要證明 W 是子空間，要用<b>一般的</b> u、v ∈ W 和任意純量 c。一般證明：${esc(S.proof)}`, L.pass);
      } else {
        st.verdict = ["沒找到反例，但 W 不是子空間", "warn"];
        out(`這組 u、v、c 剛好都通過，<b>沒有找到反例</b>，但 W 其實<b>不是</b>子空間：${esc(S.why)} 按「示範反例」看會失敗的例子。這也說明：樣本通過不能當證明。`, L.pass);
      }
      st.verdict = null;
      return r.frames;
    }

    // ---------- 輸入 ----------
    const fail = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    function parseUV(S, text) {
      const sp = SPACES[S.sp], parts = text.split(";").map((s) => s.trim()).filter((s) => s !== "");
      if (parts.length !== 2) return `請輸入 W 的兩個成員 u、v，用 ; 隔開（${sp.name}：${sp.fmt}）。`;
      const vs = [];
      for (let k = 0; k < 2; k++) {
        const t = parts[k].split(/[\s,]+/).filter((s) => s !== "");
        if (t.length !== sp.n) return `${k ? "v" : "u"} 要有 ${sp.n} 個數（${sp.name}：${sp.fmt}），現在是 ${t.length} 個。`;
        const x = t.map((s) => (/^[-−]?\d+$/.test(s) ? Number(s.replace("−", "-")) : NaN));
        if (x.some((y) => !Number.isInteger(y) || Math.abs(y) > 9)) return `「${esc(parts[k])}」裡有不是整數或超出 −9～9 的數，請改成 −9～9 的整數。`;
        vs.push(x);
      }
      for (let k = 0; k < 2; k++)
        if (!S.test(vs[k])) return `${k ? "v" : "u"} = ${esc(sp.show(vs[k]))} 不在 W 裡（${esc(S.expl(vs[k]))}）。u、v 必須是 W 的成員才能檢查封閉性，可以按「隨機成員」挑。`;
      return vs;
    }
    function go(autoplay = true) {
      const S = byId[sel.value];
      const uv = parseUV(S, inUV.value);
      if (typeof uv === "string") return fail(inUV, uv);
      inC.value = inC.value.replace(/−/g, "-");
      const c = ui.int(inC, { min: -9, max: 9 });
      if (c === null) return fail(inC, "純量 c 請輸入 −9～9 的整數（可以是負數或 0）。");
      player.load(run(S, uv[0], uv[1], c), { autoplay });
    }
    const fill = (S, u, v, c) => {
      inUV.value = u.join(" ") + "; " + v.join(" ");
      inC.value = String(c);
      inUV.placeholder = SPACES[S.sp].fmt.replace(/^.*例如 /, "");
    };
    const preset = () => { const S = byId[sel.value]; fill(S, ...S.pre); };
    ui.button(player, "檢查", () => go());
    ui.button(player, "隨機成員", () => {
      const S = byId[sel.value], M = membersOf(S);
      const pick = () => M[Math.floor(Math.random() * M.length)];
      const cs = [-3, -2, -1, 2, 3];
      fill(S, pick(), pick(), cs[Math.floor(Math.random() * cs.length)]);
      go();
    }, "ghost");
    ui.button(player, "示範反例", () => { preset(); go(); }, "ghost");
    const modeBtn = ui.button(player, "方式：三條件", () => {
      oneStep = !oneStep;
      modeBtn.textContent = oneStep ? "方式：一步 c·u + v" : "方式：三條件";
      go();
    }, "ghost");
    sel.addEventListener("change", () => { preset(); go(); });
    [inUV, inC].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    sel.value = "HP";
    preset();
    const S0 = byId.HP;
    const demo = run(S0, S0.pre[0], S0.pre[1], S0.pre[2]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：右半平面 x ≥ 0 含零向量、加法也封閉，但乘上 c = −1 就跑到左半平面。可以從選單換別的集合（ℝ²、ℝ³、2×2 矩陣、多項式），自己輸入 W 的兩個成員 u; v 和純量 c，或按「隨機成員」；「方式」切換成一步檢查 c·u + v。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  // 小座標平面：回傳把 (x, y) 換成畫面座標的函式，並畫好兩軸
  function plane(nodes, edges, tag, ox, oy, U, R) {
    const P = (x, y) => [ox + x * U, oy - y * U];
    nodes.push(Pt(tag + "xl", ...P(-R, 0)), Pt(tag + "xr", ...P(R, 0)), Pt(tag + "yb", ...P(0, -R)), Pt(tag + "yt", ...P(0, R)), Pt(tag + "O", ox, oy));
    edges.push({ from: tag + "xl", to: tag + "xr", state: "muted", dashed: true }, { from: tag + "yb", to: tag + "yt", state: "muted", dashed: true });
    return P;
  }
  function arrow(nodes, edges, labels, tag, P, id, x, y, st, text, dx = 0, dy = 0) {
    const p = P(x, y);
    nodes.push(Pt(tag + id, ...p, "default"));
    edges.push({ from: tag + "O", to: tag + id, state: st, directed: true });
    const ox = p[0] - P(0, 0)[0], oy = p[1] - P(0, 0)[1], len = Math.hypot(ox, oy) || 1;
    labels.push({ id: tag + "t" + id, x: p[0] + (ox / len) * 13 + dx, y: p[1] + (oy / len) * 11 + dy, text, anchor: ox < -3 ? "end" : ox > 3 ? "start" : "middle", cls: st === "removed" ? "warn" : st === "found" ? "ok" : "" });
  }
  function seg(nodes, edges, P, id, a, b, st, dashed) {
    nodes.push(Pt(id + "a", ...P(...a)), Pt(id + "b", ...P(...b)));
    edges.push({ from: id + "a", to: id + "b", state: st, dashed: !!dashed });
  }

  // 圖：ℝ² 中四種集合
  figure("subspaces-r2-sets", () => {
    const nodes = [], edges = [], labels = [];
    const R = 2.7, U = 26;
    const panels = [
      { t: "(a) x + y = 0", s: "是子空間", ok: true },
      { t: "(b) x + y = 1", s: "0 不在線上", ok: false },
      { t: "(c) xy = 0", s: "u + v 跑出兩軸", ok: false },
      { t: "(d) x ≥ 0", s: "(−1)·u 跑到左邊", ok: false },
    ];
    panels.forEach((pn, q) => {
      const tag = "p" + q, ox = 88 + q * 168, oy = 136;
      const P = plane(nodes, edges, tag, ox, oy, U, R);
      if (q === 0) {
        seg(nodes, edges, P, tag + "L", [-R, R], [R, -R], "visited");
        arrow(nodes, edges, labels, tag, P, "u", 2, -2, "compare", "u", 4, 0);
        arrow(nodes, edges, labels, tag, P, "v", -1, 1, "compare", "v", -4, 0);
        arrow(nodes, edges, labels, tag, P, "s", 1, -1, "found", "u + v", -38, 14);
      } else if (q === 1) {
        seg(nodes, edges, P, tag + "L", [1 - R, R], [R, 1 - R], "visited");
        nodes.push({ id: tag + "Z", label: "", x: ox, y: oy, r: 5, state: "removed" });
        labels.push({ id: tag + "z", x: ox - 8, y: oy + 16, text: "0", cls: "warn", anchor: "end" });
      } else if (q === 2) {
        seg(nodes, edges, P, tag + "X", [-R, 0], [R, 0], "visited");
        seg(nodes, edges, P, tag + "Y", [0, -R], [0, R], "visited");
        arrow(nodes, edges, labels, tag, P, "u", 2, 0, "compare", "u", 0, 12);
        arrow(nodes, edges, labels, tag, P, "v", 0, 2, "compare", "v", 8, 0);
        arrow(nodes, edges, labels, tag, P, "s", 2, 2, "removed", "u + v");
      } else {
        seg(nodes, edges, P, tag + "B", [0, -R], [0, R], "visited");
        for (let k = 1; k <= 3; k++) seg(nodes, edges, P, tag + "H" + k, [k * 0.8, -R], [k * 0.8, R], "visited", true);
        arrow(nodes, edges, labels, tag, P, "u", 2, 1, "compare", "u");
        arrow(nodes, edges, labels, tag, P, "m", -2, -1, "removed", "−u");
      }
      labels.push({ id: tag + "T", x: ox, y: 20, text: pn.t, cls: "strong" });
      labels.push({ id: tag + "S", x: ox, y: 228, text: pn.s, cls: pn.ok ? "ok" : "warn" });
    });
    return { width: 680, height: 246, nodes, edges, labels };
  });

  // 圖：U ∪ W 不封閉、U + W 是整個平面
  figure("subspaces-union-sum", () => {
    const nodes = [], edges = [], labels = [];
    const R = 2.8, U = 30;
    [0, 1].forEach((q) => {
      const tag = "q" + q, ox = 170 + q * 340, oy = 128;
      const P = plane(nodes, edges, tag, ox, oy, U, R);
      seg(nodes, edges, P, tag + "U", [-R, -R / 2], [R, R / 2], "visited");
      seg(nodes, edges, P, tag + "W", [-R / 2, R], [R / 2, -R], "visited");
      labels.push({ id: tag + "lu", x: P(R, R / 2)[0] + 4, y: P(R, R / 2)[1] - 10, text: "U", cls: "strong", anchor: "end" });
      labels.push({ id: tag + "lw", x: P(-R / 2, R)[0] - 8, y: P(-R / 2, R)[1] + 4, text: "W", cls: "strong", anchor: "end" });
      if (q === 0) {
        arrow(nodes, edges, labels, tag, P, "u", 2, 1, "compare", "u", 0, 6);
        arrow(nodes, edges, labels, tag, P, "w", -0.5, 1, "compare", "w");
        arrow(nodes, edges, labels, tag, P, "s", 1.5, 2, "removed", "u + w");
        seg(nodes, edges, P, tag + "d1", [2, 1], [1.5, 2], "muted", true);
        seg(nodes, edges, P, tag + "d2", [-0.5, 1], [1.5, 2], "muted", true);
        labels.push({ id: tag + "T", x: ox, y: 20, text: "(a) U ∪ W：u + w 不在任何一條線上", cls: "strong" });
        labels.push({ id: tag + "S", x: ox, y: 236, text: "聯集對加法不封閉，不是子空間", cls: "warn" });
      } else {
        arrow(nodes, edges, labels, tag, P, "u", 1.6, 0.8, "compare", "u", 0, 8);
        arrow(nodes, edges, labels, tag, P, "w", 0.6, -1.2, "compare", "w", 0, 4);
        arrow(nodes, edges, labels, tag, P, "x", 2.2, -0.4, "found", "x = u + w", 0, 10);
        seg(nodes, edges, P, tag + "d1", [1.6, 0.8], [2.2, -0.4], "muted", true);
        seg(nodes, edges, P, tag + "d2", [0.6, -1.2], [2.2, -0.4], "muted", true);
        labels.push({ id: tag + "T", x: ox, y: 20, text: "(b) U + W：每個 x 都拆成 u + w", cls: "strong" });
        labels.push({ id: tag + "S", x: ox, y: 236, text: "U ∩ W = {0}，拆法唯一：ℝ² = U ⊕ W", cls: "ok" });
      }
    });
    return { width: 680, height: 254, nodes, edges, labels };
  });

  // 圖：齊次解集合是子空間，非齊次是平移
  figure("subspaces-affine", () => {
    const nodes = [], edges = [], labels = [];
    const R = 4.4, U = 26, ox = 190, oy = 132;
    const P = plane(nodes, edges, "a", ox, oy, U, R);
    seg(nodes, edges, P, "aN", [-R, R], [R, -R], "visited");
    seg(nodes, edges, P, "aB", [2 - R, R], [R, 2 - R], "active");
    seg(nodes, edges, P, "aC", [4 - R + 0.2, R - 0.2], [R, 4 - R], "removed", true);
    arrow(nodes, edges, labels, "a", P, "x1", 2, 0, "compare", "x₁", 0, 10);
    arrow(nodes, edges, labels, "a", P, "x2", 0, 2, "compare", "x₂", 8, 0);
    arrow(nodes, edges, labels, "a", P, "s", 2, 2, "removed", "x₁ + x₂");
    labels.push(
      { id: "aLN", x: P(R, -R)[0] + 6, y: P(R, -R)[1] - 6, text: "x + y = 0", cls: "ok", anchor: "start" },
      { id: "aLB", x: P(R, 2 - R)[0] + 6, y: P(R, 2 - R)[1] - 2, text: "x + y = 2", anchor: "start" },
      { id: "aLC", x: P(R, 4 - R)[0] + 6, y: P(R, 4 - R)[1] - 4, text: "x + y = 4", cls: "warn", anchor: "start" },
      { id: "aT1", x: 400, y: 44, text: "青色：Ax = 0 的解（過原點，是子空間）", anchor: "start" },
      { id: "aT2", x: 400, y: 74, text: "橘色：Ax = b 的解（b = 2，不過原點）", anchor: "start" },
      { id: "aT3", x: 400, y: 104, text: "x₁、x₂ 都是 Ax = b 的解，", anchor: "start" },
      { id: "aT4", x: 400, y: 128, text: "x₁ + x₂ 卻滿足 x + y = 4", cls: "warn", anchor: "start" },
      { id: "aT5", x: 400, y: 168, text: "解集合 = x_p + N(A)：", cls: "strong", anchor: "start" },
      { id: "aT6", x: 400, y: 194, text: "把子空間平移，不是子空間", anchor: "start" },
    );
    return { width: 680, height: 262, nodes, edges, labels };
  });

  // 圖：三條直線兩兩交集為 {0}，和卻不是直和
  figure("subspaces-three-lines", () => {
    const nodes = [], edges = [], labels = [];
    const R = 2.6, U = 36, ox = 170, oy = 124;
    const P = plane(nodes, edges, "t", ox, oy, U, R);
    seg(nodes, edges, P, "tA", [-R, 0], [R, 0], "visited");
    seg(nodes, edges, P, "tB", [0, -R], [0, R], "visited");
    seg(nodes, edges, P, "tC", [-R, -R], [R, R], "visited");
    labels.push({ id: "tl1", x: P(-R, 0)[0], y: P(-R, 0)[1] - 14, text: "U₁", cls: "strong", anchor: "start" },
      { id: "tl2", x: P(0, R)[0] + 8, y: P(0, R)[1] + 6, text: "U₂", cls: "strong", anchor: "start" },
      { id: "tl3", x: P(R, R)[0] - 8, y: P(R, R)[1], text: "U₃", cls: "strong", anchor: "end" });
    arrow(nodes, edges, labels, "t", P, "e1", 1.5, 0, "compare", "(1, 0)", 0, 10);
    arrow(nodes, edges, labels, "t", P, "e2", 0, 1.5, "compare", "(0, 1)", -30, 10);
    arrow(nodes, edges, labels, "t", P, "s", 1.5, 1.5, "removed", "(1, 1)");
    seg(nodes, edges, P, "td1", [1.5, 0], [1.5, 1.5], "muted", true);
    seg(nodes, edges, P, "td2", [0, 1.5], [1.5, 1.5], "muted", true);
    labels.push(
      { id: "tT1", x: 360, y: 40, text: "U₁ ∩ U₂ = U₁ ∩ U₃ = U₂ ∩ U₃ = {0}", anchor: "start", cls: "strong" },
      { id: "tT2", x: 360, y: 80, text: "(1, 1) 有兩種拆法：", anchor: "start" },
      { id: "tT3", x: 360, y: 108, text: "(1, 0) + (0, 1) + 0", anchor: "start" },
      { id: "tT4", x: 360, y: 134, text: "0 + 0 + (1, 1)", anchor: "start" },
      { id: "tT5", x: 360, y: 174, text: "拆法不唯一 → 不是直和", cls: "warn", anchor: "start" },
      { id: "tT6", x: 360, y: 202, text: "維度 1 + 1 + 1 = 3 > dim ℝ² = 2", anchor: "start" },
    );
    return { width: 680, height: 248, nodes, edges, labels };
  });
})();
