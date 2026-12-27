/* =====================================================================
   Cardinality of Sets（集合的基數與可數性）主題的視覺化
   - card-enum   : 對角線列舉。模式一 ℕ × ℕ：逐格標上 Cantor 配對函數 π(m, n)；
                   模式二 ℚ⁺：沿 p + q = s 的對角線走，跳過非最簡分數，標出第幾個。
                   也可以查詢 π(m, n)、反查 z，或查某個分數 p/q 排第幾
   - card-cantor : Cantor 對角線法。給一張 (0,1) 小數的「完整列表」（可編輯或隨機），
                   逐列取第 i 位改掉（≠ 5 改 5、= 5 改 4），組出不在列表裡的新數
   - 靜態圖：card-n-even、card-z-zigzag、card-sb、card-power-set、card-hierarchy
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/cardinality.c 原封不動取出（.work/sync_code.py）
  const CODE_PAIR = /*CODE:pairCantor*/[
      "long pairCantor(long m, long n) {",
      "  long w = m + n;                        /* 第 w 條對角線 */",
      "  return w * (w + 1) / 2 + n;            /* 前面 w 條共 w(w+1)/2 個點 */",
      "}"
  ];
  const CODE_UNPAIR = /*CODE:unpairCantor*/[
      "void unpairCantor(long z, long *m, long *n) {",
      "  long w = 0;",
      "  while ((w + 1) * (w + 2) / 2 <= z) w++; /* 找最大的 w 使 w(w+1)/2 ≤ z */",
      "  *n = z - w * (w + 1) / 2;",
      "  *m = w - *n;",
      "}"
  ];
  const CODE_GCD = /*CODE:gcd*/[
      "int gcd(int a, int b) {",
      "  while (b != 0) { int t = a % b; a = b; b = t; }",
      "  return a;",
      "}"
  ];
  const CODE_RAT = /*CODE:ratAt*/[
      "void ratAt(int k, int *p, int *q) {",
      "  int cnt = 0;",
      "  for (int s = 2; ; s++) {               /* 第 s 條對角線：p + q = s */",
      "    for (int a = 1; a < s; a++) {        /* p 由小到大 */",
      "      int b = s - a;",
      "      if (gcd(a, b) != 1) continue;      /* 2/2、2/4 這類重複的值跳過 */",
      "      if (++cnt == k) { *p = a; *q = b; return; }",
      "    }",
      "  }",
      "}"
  ];
  const CODE_DIAG = /*CODE:cantorDiag*/[
      "void cantorDiag(char rows[][MAXD + 1], int k, char out[]) {",
      "  for (int i = 0; i < k; i++) {",
      "    char d = rows[i][i];                 /* 第 i 列的第 i 位 */",
      "    out[i] = (d != '5') ? '5' : '4';     /* 只用 4、5，避開 0.0999… = 0.1 的問題 */",
      "  }",
      "  out[k] = '\\0';",
      "}"
  ];

  const MINUS = "−";
  const gcd = (a, b) => { while (b) { const t = a % b; a = b; b = t; } return a; };
  const tri = (w) => (w * (w + 1)) / 2;

  // =====================================================================
  // 動畫一：對角線列舉（ℕ × ℕ 的 Cantor 配對／ℚ⁺ 跳過非最簡分數）
  // =====================================================================
  register("card-enum", function (root) {
    const CODE_NN = [...CODE_PAIR, "", ...CODE_UNPAIR];
    const CODE_Q = [...CODE_GCD, "", ...CODE_RAT];
    let mode = "nn";
    let CODE = CODE_NN;
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
    const player = new Player(root, {
      title: "Diagonal Enumeration 對角線列舉",
      width: 640, height: 480, wide: true,
      code: CODE_NN,
      legend: [["active", "目前這一格"], ["visited", "已編號"], ["compare", "同一條對角線"], ["removed", "非最簡、跳過"], ["muted", "還沒走到"]],
    });

    const PX = 66, PY = 54, BW = 56, BH = 32;   // 格距與格子大小
    const GX = 92, GY = 128;                     // 左上角格子的中心
    const TEXTG = { W: 600, H: 240, cx: () => 0, cy: () => 0 };   // 只有算式、沒有表格的畫面
    function geom(k) {
      const W = Math.max(600, GX + (k - 1) * PX + BW / 2 + 40);
      const H = GY + (k - 1) * PY + BH / 2 + 62;
      return { W, H, cx: (c) => GX + c * PX, cy: (r) => GY + r * PY };
    }

    // ---------- 模式一：ℕ × ℕ ----------
    // 格子 (m, n)：第 m 行（往右）、第 n 列（往下）
    function frameNN(k, G, val, caption, line, opt = {}) {
      const nodes = [], labels = [], edges = [];
      for (let n = 0; n < k; n++) for (let m = 0; m < k; m++) {
        const id = `c-${m}-${n}`;
        const z = val[id];
        let st = z === undefined ? "muted" : "visited";
        if (opt.diag !== undefined && m + n === opt.diag && z === undefined) st = "compare";
        if (opt.prev && opt.prev.has(m + n)) st = "found";
        if (opt.cur === id) st = "active";
        nodes.push({ id, shape: "box", w: BW, h: BH, x: G.cx(m), y: G.cy(n), label: z === undefined ? "" : String(z), state: st });
      }
      // 換對角線的長跳躍只在「剛跳過去」那一步畫（虛線），其餘時間不畫，免得斜線蓋住格子
      (opt.path || []).forEach(([a, b], i) => {
        const last = i === opt.path.length - 1 && opt.cur;
        if (opt.jump && opt.jump.has(i) && !last) return;
        edges.push({ from: a, to: b, directed: true, state: last ? "active" : "visited", dashed: !!(opt.jump && opt.jump.has(i)) });
      });
      for (let m = 0; m < k; m++) labels.push({ id: `ax-m-${m}`, x: G.cx(m), y: GY - 34, text: `m=${m}` });
      for (let n = 0; n < k; n++) labels.push({ id: `ax-n-${n}`, x: GX - 40, y: G.cy(n), text: `n=${n}`, anchor: "end" });
      labels.push({ id: "head", x: 20, y: 24, anchor: "start", cls: "strong", text: opt.head || "π(m, n) = w(w + 1)/2 + n，w = m + n" });
      labels.push({ id: "sub", x: 20, y: 50, anchor: "start", text: opt.sub || "" });
      (opt.foot || []).forEach((t, i) => labels.push({ id: "foot" + i, x: 20, y: G.H - 40 + i * 22, anchor: "start", cls: t.cls || "", text: t.text }));
      (opt.lines || []).forEach((t, i) => labels.push({ id: "line" + i, x: 40, y: 96 + i * 30, anchor: "start", text: t }));
      return { nodes, labels, edges, caption, line };
    }

    function walkNN(k) {
      const G = geom(k);
      player.resize(G.W, G.H);
      const val = {}, path = [], jump = new Set();
      const rec = new Recorder();
      rec.push(frameNN(k, G, val,
        `ℕ × ℕ 是無限的表格。一列一列數（先數完 n = 0 那一列）永遠數不完第一列，(0, 1) 永遠輪不到；改成<b>一條一條對角線</b>走：第 w 條對角線是 m + n = w 的點，只有 w + 1 個，走完一定能換下一條。`,
        ln("long w = m + n;"), { sub: `顯示 ${k} × ${k} 格，走完前 ${k} 條對角線（共 ${tri(k)} 格）` }));
      let prevId = null;
      for (let w = 0; w < k; w++) {
        for (let n = 0; n <= w; n++) {
          const m = w - n, id = `c-${m}-${n}`, z = tri(w) + n;
          val[id] = z;
          if (prevId) { path.push([prevId, id]); if (n === 0) jump.add(path.length - 1); }
          prevId = id;
          const why = n === 0
            ? `換到第 ${w} 條對角線（m + n = ${w}）。前面第 0～${w - 1} 條共 1 + 2 + … + ${w} = ${w}·${w + 1}/2 = ${tri(w)} 個點，所以這條的第一個點 (${m}, ${n}) 編號 ${tri(w)} + 0 = <b>${z}</b>。`
            : `同一條對角線往左下走一格：(${m}, ${n})，n 增加 1、m 減少 1，編號 ${tri(w)} + ${n} = <b>${z}</b>。`;
          rec.push(frameNN(k, G, val, w === 0 ? `第 0 條對角線只有 (0, 0)，編號 π(0, 0) = 0。` : why,
            [ln("long w = m + n;"), ln("return w * (w + 1) / 2 + n;")],
            { cur: id, diag: w, path: path.slice(), jump, sub: `(${m}, ${n})：w = ${w}，π = ${tri(w)} + ${n} = ${z}` }));
        }
      }
      rec.push(frameNN(k, G, val,
        `每個 (m, n) 都在第 m + n 條對角線上，前面只有有限多個點，所以一定會在有限步內被編號；不同的點編號不同、每個自然數也都用到。π 是 ℕ × ℕ → ℕ 的<b>雙射</b>，所以 |ℕ × ℕ| = |ℕ| = ℵ<sub>0</sub>。`,
        null, { path: path.slice(), jump, sub: "每一格的數字就是 π(m, n)",
          foot: [{ text: "ℕ × ℕ 可數：ℵ₀ · ℵ₀ = ℵ₀", cls: "ok" }] }));
      return rec.frames;
    }

    function queryPair(m, n) {
      const w = m + n, z = tri(w) + n;
      const onGrid = w < 8;                      // 第 8 條以後畫不下：只顯示算式
      const k = onGrid ? Math.max(4, w + 1) : 0;
      const G = onGrid ? geom(k) : TEXTG;
      player.resize(G.W, G.H);
      const val = {};
      const prev = new Set();
      const rec = new Recorder();
      const id = `c-${m}-${n}`;
      const LS = [`w = m + n = ${m} + ${n} = ${w}`, `前面第 0～${w - 1} 條共 ${w}·${w + 1}/2 = ${tri(w)} 個點`, `π(${m}, ${n}) = ${tri(w)} + ${n} = ${z}`];
      const L = (c) => (onGrid ? undefined : LS.slice(0, c));
      rec.push(frameNN(k, G, val, `查 π(${m}, ${n})：先看它在哪一條對角線。w = m + n = ${m} + ${n} = <b>${w}</b>。${onGrid ? "" : `（第 ${w} 條超出畫面，只用公式算）`}`,
        ln("long w = m + n;"), { diag: onGrid ? w : undefined, cur: onGrid ? id : undefined, head: `π(${m}, ${n}) = ?`, sub: `w = ${w}`, lines: L(1) }));
      for (let i = 0; i < Math.min(w, k); i++) prev.add(i);
      rec.push(frameNN(k, G, val, `第 0～${w - 1} 條對角線分別有 1, 2, …, ${w} 個點，全部排在它前面：共 ${w}·${w + 1}/2 = <b>${tri(w)}</b> 個（綠色）。${w === 0 ? "w = 0 時前面沒有任何點。" : ""}`,
        ln("return w * (w + 1) / 2 + n;"), { prev, cur: onGrid ? id : undefined, head: `π(${m}, ${n}) = ?`, sub: `前面 ${tri(w)} 個點`, lines: L(2) }));
      if (onGrid) val[id] = z;
      rec.push(frameNN(k, G, val, `在第 ${w} 條對角線上從 (${w}, 0) 往左下數，(${m}, ${n}) 是第 n = ${n} 個（從 0 算），所以 π(${m}, ${n}) = ${tri(w)} + ${n} = <b>${z}</b>。`,
        ln("return w * (w + 1) / 2 + n;"), { prev, cur: onGrid ? id : undefined, head: `π(${m}, ${n}) = ${z}`, sub: `${tri(w)} + ${n} = ${z}`, lines: L(3),
          foot: [{ text: `π(${m}, ${n}) = ${z}`, cls: "ok" }] }));
      return rec.frames;
    }

    function queryUnpair(z) {
      let w = 0;
      while (tri(w + 1) <= z) w++;
      const n = z - tri(w), m = w - n;
      const onGrid = w < 8;                      // 第 8 條以後畫不下：只顯示算式
      const k = onGrid ? Math.max(4, w + 1) : 0;
      const G = onGrid ? geom(k) : TEXTG;
      player.resize(G.W, G.H);
      const id = `c-${m}-${n}`;
      const LS = [`找最大的 w 使 w(w + 1)/2 ≤ ${z}`, `${w}·${w + 1}/2 = ${tri(w)} ≤ ${z} < ${tri(w + 1)} = ${w + 1}·${w + 2}/2 → w = ${w}`, `n = ${z} ${MINUS} ${tri(w)} = ${n}，m = ${w} ${MINUS} ${n} = ${m}`];
      const L = (c) => (onGrid ? undefined : LS.slice(0, c));
      const rec = new Recorder();
      rec.push(frameNN(k, G, {}, `反查 z = ${z}：要找最大的 w 使 w(w + 1)/2 ≤ ${z}，也就是「前 w 條對角線用掉的編號」還沒超過 z。`,
        ln("long w = 0;"), { head: `π⁻¹(${z}) = ?`, sub: "三角數 0, 1, 3, 6, 10, 15, 21, 28, …", lines: L(1) }));
      rec.push(frameNN(k, G, {}, `${w}·${w + 1}/2 = ${tri(w)} ≤ ${z}，而 ${w + 1}·${w + 2}/2 = ${tri(w + 1)} &gt; ${z}，所以 z 落在第 w = <b>${w}</b> 條對角線。${onGrid ? "" : "（超出畫面，只用公式算）"}`,
        ln("while ((w + 1) * (w + 2) / 2 <= z) w++;"), { diag: onGrid ? w : undefined, head: `π⁻¹(${z}) = ?`, sub: `${tri(w)} ≤ ${z} < ${tri(w + 1)} → w = ${w}`, lines: L(2) }));
      const val = {};
      if (onGrid) val[id] = z;
      rec.push(frameNN(k, G, val, `n = z ${MINUS} ${tri(w)} = ${z} ${MINUS} ${tri(w)} = <b>${n}</b>，m = w ${MINUS} n = ${w} ${MINUS} ${n} = <b>${m}</b>。驗算：π(${m}, ${n}) = ${tri(w)} + ${n} = ${z}。`,
        [ln("*n = z - w * (w + 1) / 2;"), ln("*m = w - *n;")], { cur: onGrid ? id : undefined, diag: onGrid ? w : undefined, head: `π⁻¹(${z}) = (${m}, ${n})`, sub: `n = ${n}，m = ${m}`, lines: L(3),
          foot: [{ text: `z = ${z} 對到 (m, n) = (${m}, ${n})`, cls: "ok" }] }));
      return rec.frames;
    }

    // ---------- 模式二：ℚ⁺ ----------
    // 格子 p/q：第 p 行（往右，p = 1..k）、第 q 列（往下）
    function frameQ(k, G, info, caption, line, opt = {}) {
      const nodes = [], labels = [], edges = [];
      for (let q = 1; q <= k; q++) for (let p = 1; p <= k; p++) {
        const id = `c-${p}-${q}`, f = info[id];
        let st = "muted", sub = "";
        if (f) { st = f.skip ? "removed" : "visited"; sub = f.skip ? `= ${f.eq}` : `#${f.no}`; }
        if (opt.diag !== undefined && p + q === opt.diag && !f) st = "compare";
        if (opt.cur === id) st = f && f.skip ? "removed" : "active";
        nodes.push({ id, shape: "box", w: BW, h: BH - 4, x: G.cx(p - 1), y: G.cy(q - 1) - 6, label: `${p}/${q}`, state: st, sub });
      }
      (opt.path || []).forEach(([a, b], i) => {
        const last = i === opt.path.length - 1 && opt.cur;
        if (opt.jump && opt.jump.has(i) && (!last || a === "c-1-1")) return;   // 換對角線的長跳躍只在當步畫；1/1 → 1/2 是正下方一格，畫了會蓋住 #1
        edges.push({ from: a, to: b, directed: true, state: last ? "active" : "visited", dashed: !!(opt.jump && opt.jump.has(i)) });
      });
      for (let p = 1; p <= k; p++) labels.push({ id: `ax-p-${p}`, x: G.cx(p - 1), y: GY - 34, text: `p=${p}` });
      for (let q = 1; q <= k; q++) labels.push({ id: `ax-q-${q}`, x: GX - 40, y: G.cy(q - 1) - 6, text: `q=${q}`, anchor: "end" });
      labels.push({ id: "head", x: 20, y: 24, anchor: "start", cls: "strong", text: opt.head || "正有理數 p/q：沿 p + q = s 的對角線" });
      labels.push({ id: "sub", x: 20, y: 50, anchor: "start", text: opt.sub || "" });
      (opt.foot || []).forEach((t, i) => labels.push({ id: "foot" + i, x: 20, y: G.H - 40 + i * 22, anchor: "start", cls: t.cls || "", text: t.text }));
      (opt.lines || []).forEach((t, i) => labels.push({ id: "line" + i, x: 40, y: 96 + i * 30, anchor: "start", text: t }));
      return { nodes, labels, edges, caption, line };
    }

    function walkQ(k, target) {
      const G = geom(k);
      player.resize(G.W, G.H);
      const info = {}, path = [], seq = [], jump = new Set();
      let prevS = 0;
      const rec = new Recorder();
      rec.push(frameQ(k, G, info,
        target
          ? `查 ${target[0]}/${target[1]} 排第幾：照列舉順序一格一格走，數到它為止。每條對角線 p + q = s 只有 s ${MINUS} 1 格，p 由小到大。`
          : `每個正有理數都能寫成 p/q，排成無限表格：第 p 行、第 q 列放 p/q。沿 p + q = 2, 3, 4, … 的對角線走，每條只有有限多格；遇到不是最簡分數的（例如 2/2 = 1/1）就<b>跳過</b>，免得同一個數被列兩次。`,
        ln("for (int s = 2; ; s++) {"), { sub: target ? `目標 ${target[0]}/${target[1]}（p + q = ${target[0] + target[1]}）` : `顯示 ${k} × ${k} 格，走完 s = 2～${k + 1}（${tri(k)} 格）` }));
      let prevId = null, cnt = 0, done = false;
      for (let s = 2; s <= k + 1 && !done; s++) {
        for (let p = 1; p < s; p++) {
          const q = s - p, id = `c-${p}-${q}`, g = gcd(p, q);
          const tail = () => seq.slice(-8).join(", ");
          if (g !== 1) {
            info[id] = { skip: true, eq: `${p / g}/${q / g}` };
            rec.push(frameQ(k, G, info,
              `${p}/${q}：gcd(${p}, ${q}) = ${g} ≠ 1，它等於 ${p / g}/${q / g}，前面已經在第 ${p / g + q / g} 條對角線列過了，<b>跳過</b>，編號不增加。`,
              [ln("if (gcd(a, b) != 1) continue;")], { cur: id, diag: s, path: path.slice(), jump, sub: `已列出 ${cnt} 個：${seq.length > 8 ? "…, " : ""}${tail()}` }));
            continue;
          }
          cnt++;
          info[id] = { no: cnt };
          seq.push(`${p}/${q}`);
          if (prevId) { path.push([prevId, id]); if (s !== prevS) jump.add(path.length - 1); }
          prevId = id; prevS = s;
          const hit = target && p === target[0] && q === target[1];
          rec.push(frameQ(k, G, info,
            hit
              ? `走到 ${p}/${q}：gcd = 1，是最簡分數，編號 <b>#${cnt}</b>。所以 ${p}/${q} 是列表中的第 ${cnt} 個正有理數。`
              : `${p}/${q}${p === 1 ? `：換到第 s = ${s} 條對角線（p + q = ${s}），從 p = 1 開始` : ""}；gcd(${p}, ${q}) = 1 是最簡分數，給它編號 <b>#${cnt}</b>。`,
            [ln("int b = s - a;"), ln("if (++cnt == k) { *p = a; *q = b; return; }")],
            { cur: id, diag: s, path: path.slice(), jump, sub: `已列出 ${cnt} 個：${seq.length > 8 ? "…, " : ""}${tail()}`,
              foot: hit ? [{ text: `${p}/${q} 是第 ${cnt} 個`, cls: "ok" }] : [] }));
          if (hit) { done = true; break; }
        }
      }
      if (!target) {
        const skipped = Object.values(info).filter((f) => f.skip).length;
        rec.push(frameQ(k, G, info,
          `走完 ${tri(k)} 格：${cnt} 個最簡分數依序編號，${skipped} 個非最簡的跳過。任何正有理數化成最簡分數 p/q 後，都會在第 p + q 條對角線被列到，而且只列一次，所以「第 n 個」是 ℤ⁺ → ℚ⁺ 的雙射：ℚ⁺ 可數。`,
          null, { path: path.slice(), jump, sub: `前 ${cnt} 個：${seq.slice(0, 12).join(", ")}${cnt > 12 ? ", …" : ""}`,
            foot: [{ text: "ℚ⁺ 可數（ℚ 再用 0, r₁, −r₁, r₂, −r₂, … 合併）", cls: "ok" }] }));
      }
      return rec.frames;
    }

    function qIndex(p, q) {        // p/q（最簡）在列舉中的編號
      let cnt = 0;
      for (let s = 2; s < p + q; s++) for (let a = 1; a < s; a++) if (gcd(a, s - a) === 1) cnt++;
      for (let a = 1; a <= p; a++) if (gcd(a, p + q - a) === 1) cnt++;
      return cnt;
    }
    function queryQBig(p, q) {     // 不在畫面上：直接算
      const G = TEXTG;
      player.resize(G.W, G.H);
      const s = p + q;
      let before = 0;
      for (let t = 2; t < s; t++) for (let a = 1; a < t; a++) if (gcd(a, t - a) === 1) before++;
      let within = 0;
      for (let a = 1; a <= p; a++) if (gcd(a, s - a) === 1) within++;
      const LS = [`p + q = ${s}：在第 ${s} 條對角線`, `s = 2～${s - 1} 共有 ${before} 個最簡分數`, `第 ${s} 條上 p = 1～${p} 最簡的有 ${within} 個 → 第 ${before + within} 個`];
      const rec = new Recorder();
      rec.push(frameQ(0, G, {}, `${p}/${q} 在第 s = p + q = ${s} 條對角線，超出畫面，改用數的：先數 s = 2～${s - 1} 這些對角線上有幾個最簡分數。`,
        ln("for (int s = 2; ; s++) {"), { head: `${p}/${q} 排第幾？`, sub: `s = ${s}`, lines: LS.slice(0, 1) }));
      rec.push(frameQ(0, G, {}, `前 ${s - 2} 條對角線共有 <b>${before}</b> 個最簡分數（每條 s 上的個數是 1～s ${MINUS} 1 中和 s 互質的個數）。`,
        ln("if (gcd(a, b) != 1) continue;"), { head: `${p}/${q} 排第幾？`, sub: `前面 ${before} 個`, lines: LS.slice(0, 2) }));
      rec.push(frameQ(0, G, {}, `第 ${s} 條對角線上，p = 1～${p} 之中最簡的有 ${within} 個（含 ${p}/${q} 自己），所以 ${p}/${q} 是第 ${before} + ${within} = <b>${before + within}</b> 個。`,
        ln("if (++cnt == k) { *p = a; *q = b; return; }"), { head: `${p}/${q} 是第 ${before + within} 個`, sub: `${before} + ${within} = ${before + within}`, lines: LS,
          foot: [{ text: `${p}/${q} 是第 ${before + within} 個`, cls: "ok" }] }));
      return rec.frames;
    }

    // ---------- 控制列 ----------
    const modeBtn = ui.button(player, "模式：ℕ × ℕ", () => setMode(mode === "nn" ? "q" : "nn"), "ghost");
    modeBtn.title = "切換 ℕ × ℕ（Cantor 配對）／ℚ⁺（跳過非最簡分數）";
    const inK = ui.input(player, { value: "6", width: 48, placeholder: "格數" });
    inK.title = "表格大小 k（3～8）";
    ui.button(player, "走對角線", () => runWalk());
    const inQ = ui.input(player, { value: "3,4", width: 96, placeholder: "m,n 或 z" });
    inQ.title = "ℕ × ℕ：輸入 m,n 查 π(m,n)，或輸入一個數 z 反查；ℚ⁺：輸入 p/q 查排第幾";
    ui.button(player, "查詢", () => runQuery());
    const exBtns = [];
    function ex(label, fn, tip) { const b = ui.button(player, label, fn, "ghost"); b.title = tip; exBtns.push(b); return b; }
    const exA = ex("π(3,4)", () => { inQ.value = mode === "nn" ? "3,4" : "3/4"; runQuery(); }, "");
    const exB = ex("反查 100", () => { inQ.value = mode === "nn" ? "100" : "5/3"; runQuery(); }, "");
    const exC = ex("考古題 465", () => {
      inQ.value = "464";
      runQuery(`考古題的編號從 1 開始、座標 (x, y) 從 1 開始，而且同一條對角線 x 由小到大：f(x, y) = π(y ${MINUS} 1, x ${MINUS} 1) + 1。所以 465 對應 z = 464，算出 (m, n) 後 (x, y) = (n + 1, m + 1)。`);
    }, "");

    function fail(msg, el) {
      if (el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
      player.load([{ caption: `${iconHTML("alert")} ${msg}`, line: null,
        labels: [{ id: "head", x: 20, y: 24, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
    }
    function setMode(m) {
      mode = m;
      CODE = m === "nn" ? CODE_NN : CODE_Q;
      player.setCode(CODE);
      modeBtn.textContent = m === "nn" ? "模式：ℕ × ℕ" : "模式：ℚ⁺";
      inQ.placeholder = m === "nn" ? "m,n 或 z" : "p/q";
      if (m === "nn") {
        exA.textContent = "π(3,4)"; exA.title = "Cantor 配對 π(3, 4)";
        exB.textContent = "反查 100"; exB.title = "哪一個 (m, n) 的 π 值是 100";
        exC.style.display = ""; exC.title = "考古題從 1 開始編號的 465，就是從 0 開始的 464（座標要對調、各加 1）";
        inQ.value = "3,4";
      } else {
        exA.textContent = "3/4 排第幾"; exA.title = "3/4 在列舉中的位置";
        exB.textContent = "5/3 排第幾"; exB.title = "5/3 在列舉中的位置";
        exC.style.display = "none";
        inQ.value = "3/4";
      }
      runWalk(false);
    }
    function readK() { return ui.int(inK, { min: 3, max: 8 }); }
    function runWalk(autoplay = true) {
      const k = readK();
      if (k === null) return fail("表格大小請輸入 3～8 的整數（太大畫面放不下）。");
      player.load(mode === "nn" ? walkNN(k) : walkQ(k), { autoplay });
    }
    function runQuery(note0) {
      const s = inQ.value.trim().replace(/\s+/g, "").replace(/，/g, ",").replace(/[()]/g, "");
      if (mode === "nn") {
        let mm;
        if ((mm = s.match(/^(\d+),(\d+)$/))) {
          const m = Number(mm[1]), n = Number(mm[2]);
          if (m > 9999 || n > 9999) return fail("m、n 請在 0～9999 之間。", inQ);
          return player.load(queryPair(m, n), { autoplay: true });
        }
        if (/^\d+$/.test(s)) {
          const z = Number(s);
          if (z > 99999999) return fail("z 請在 0～99999999 之間。", inQ);
          const fr = queryUnpair(z);
          if (note0) {
            fr[0].caption = `${iconHTML("bulb")} ${note0}` + fr[0].caption;
            const last = fr[fr.length - 1];
            let w = 0; while (tri(w + 1) <= z) w++;
            const n = z - tri(w), m = w - n;
            last.caption += `換回考古題的座標：(x, y) = (n + 1, m + 1) = <b>(${n + 1}, ${m + 1})</b>。`;
          }
          return player.load(fr, { autoplay: true });
        }
        return fail(`「${esc(inQ.value)}」看不懂。ℕ × ℕ 模式請輸入「m,n」（例如 3,4，m、n 從 0 開始）查 π，或輸入一個自然數 z 反查。`, inQ);
      }
      const mm = s.match(/^(\d+)\/(\d+)$/);
      if (!mm) return fail(`「${esc(inQ.value)}」看不懂。ℚ⁺ 模式請輸入正的分數 p/q，例如 3/4。`, inQ);
      let p = Number(mm[1]), q = Number(mm[2]);
      if (p < 1 || q < 1) return fail("p、q 都要是正整數（ℚ⁺ 只列正有理數，分母也不能是 0）。", inQ);
      if (p > 500 || q > 500) return fail("p、q 請在 1～500 之間。", inQ);
      const g = gcd(p, q);
      let note = "";
      if (g !== 1) { note = `${p}/${q} 不是最簡分數，列舉時會被跳過；它的值等於 ${p / g}/${q / g}，改查 ${p / g}/${q / g}。`; p /= g; q /= g; }
      const frames = p + q <= 9 ? walkQ(Math.max(p + q - 1, 3), [p, q]) : queryQBig(p, q);
      if (note) frames[0].caption = `${iconHTML("alert")} ${note}` + frames[0].caption;
      player.load(frames, { autoplay: true });
    }

    const demo = walkNN(6);
    demo[0].caption = iconHTML("play") + " 按播放看示範：沿對角線替 ℕ × ℕ 編號。" + demo[0].caption;
    player.load(demo, { autoplay: false });
    // 供測試：qIndex 與 C 程式的 ratAt 一致
    root.dataset.q34 = String(qIndex(3, 4));
  });

  // =====================================================================
  // 動畫二：Cantor 對角線法
  // =====================================================================
  register("card-cantor", function (root) {
    const CODE = CODE_DIAG;
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
    const D = 8;                                      // 每列顯示 8 位
    const player = new Player(root, {
      title: "Cantor Diagonal 對角線法",
      width: 640, height: 500, wide: true,
      code: CODE,
      legend: [["active", "第 i 列的第 i 位"], ["compare", "目前這一列"], ["new", "新數剛填的位"], ["found", "和新數不同的位"], ["muted", "其他位"]],
    });
    const RX = 150, DX = 44, BW = 36, BH = 32, RY0 = 92, PY = 40;

    function frame(rows, out, caption, line, opt = {}) {
      const k = rows.length;
      const H = RY0 + k * PY + 112;
      const nodes = [], labels = [];
      rows.forEach((r, i) => {
        labels.push({ id: `rl-${i}`, x: RX - 26, y: RY0 + i * PY, anchor: "end", text: `r${i + 1} = 0.` });
        for (let j = 0; j < D; j++) {
          let st = "muted";
          if (opt.row === i) st = "compare";
          if (j === i && (opt.done || 0) > i) st = "active";
          if (opt.row === i && j === i) st = "active";
          if (opt.check === i && j === i) st = "found";
          nodes.push({ id: `d-${i}-${j}`, shape: "box", w: BW, h: BH, x: RX + j * DX, y: RY0 + i * PY, label: r[j], state: st });
        }
        labels.push({ id: `rd-${i}`, x: RX + D * DX - 18, y: RY0 + i * PY, anchor: "start", text: "…" });
        if (opt.notes && opt.notes[i]) labels.push({ id: `rn-${i}`, x: RX + D * DX + 4, y: RY0 + i * PY, anchor: "start", cls: opt.notes[i].cls || "", text: opt.notes[i].text });
      });
      const ny = RY0 + k * PY + 36;
      labels.push({ id: "nl", x: RX - 26, y: ny, anchor: "end", cls: "strong", text: "d = 0." });
      for (let j = 0; j < k; j++) {
        const has = j < out.length;
        nodes.push({ id: `o-${j}`, shape: "box", w: BW, h: BH, x: RX + j * DX, y: ny, label: has ? out[j] : "", state: !has ? "ghost" : (opt.newAt === j ? "new" : (opt.check === j ? "found" : "visited")) });
      }
      labels.push({ id: "nd", x: RX + k * DX - 18, y: ny, anchor: "start", text: k < D ? "…（之後隨便填 4 或 5）" : "…" });
      labels.push({ id: "head", x: 20, y: 24, anchor: "start", cls: "strong", text: opt.head || "假設 (0,1) 的實數能列成 r1, r2, r3, …" });
      labels.push({ id: "sub", x: 20, y: 50, anchor: "start", text: opt.sub || "規則：第 i 位 ≠ 5 改成 5，= 5 改成 4" });
      if (opt.foot) labels.push({ id: "foot", x: 20, y: H - 22, anchor: "start", cls: opt.foot.cls || "", text: opt.foot.text });
      return { nodes, labels, caption, line };
    }

    function build(rows) {
      const k = rows.length;
      const H = RY0 + k * PY + 112;
      player.resize(640, H);
      const rec = new Recorder();
      rec.push(frame(rows, "",
        `反證法：假設 (0,1) 可數，那它的元素能列成 r1, r2, r3, …，<b>每一個</b> (0,1) 裡的數都在列表中。這裡畫出列表的前 ${k} 列（每列只畫前 ${D} 位）。接下來要造出一個在 (0,1) 裡、卻不在列表中的數 d。`,
        ln("for (int i = 0; i < k; i++) {")));
      let out = "";
      for (let i = 0; i < k; i++) {
        const c = rows[i][i];
        const nd = c !== "5" ? "5" : "4";
        out += nd;
        rec.push(frame(rows, out,
          `第 ${i + 1} 列取第 ${i + 1} 位：${c}。${c !== "5" ? `${c} ≠ 5，新數的第 ${i + 1} 位填 <b>5</b>` : `剛好是 5，新數的第 ${i + 1} 位填 <b>4</b>`}。這樣 d 和 r${i + 1} 在第 ${i + 1} 位一定不同。`,
          [ln("char d = rows[i][i];"), ln("out[i] = (d != '5') ? '5' : '4';")],
          { row: i, done: i, newAt: i, head: `第 ${i + 1} 步：看 r${i + 1} 的第 ${i + 1} 位` }));
      }
      const notes = {};
      for (let i = 0; i < k; i++) {
        notes[i] = { text: `第 ${i + 1} 位 ${rows[i][i]} ≠ ${out[i]}`, cls: "ok" };
        const partial = {};
        for (let t = 0; t <= i; t++) partial[t] = notes[t];
        rec.push(frame(rows, out,
          `d 會不會就是 r${i + 1}？不會：r${i + 1} 的第 ${i + 1} 位是 ${rows[i][i]}，d 的第 ${i + 1} 位是 ${out[i]}，兩個小數在這一位不同。${i === k - 1 ? "" : "（只要有一位不同，兩數就不相等，因為 d 只用 4、5，沒有 0.0999… = 0.1 這種一數兩寫的情況。）"}`,
          ln("out[k] = '\\0';"), { check: i, done: k, notes: partial, head: `d ≠ r${i + 1}`, sub: `d = 0.${out}…` }));
      }
      rec.push(frame(rows, out,
        `d = 0.${out}… 只用 4、5，所以在 (0,1) 裡；但它和第 i 列在第 i 位不同，<b>不等於列表中任何一個數</b>。不管列表怎麼排，都能這樣造出漏掉的數，和「列表包含全部」矛盾，所以 (0,1) <b>不可數</b>。`,
        null, { done: k, notes, head: `d = 0.${out}… 不在列表中`, sub: "列表一定不完整 → (0,1) 不可數",
          foot: { text: "|(0,1)| > ℵ₀", cls: "ok" } }));
      return rec.frames;
    }

    const inp = ui.input(player, { value: "14159265 50000000 71828182 33333333 41421356 12345678 55555555 98765432", width: 300, placeholder: "每列 1～8 位數字，空白分隔" });
    inp.title = "2～8 列，每列是 0. 後面的 1～8 位數字（不足 8 位補 0），以空白分隔";
    function fail(msg) {
      inp.classList.add("is-error");
      setTimeout(() => inp.classList.remove("is-error"), 700);
      player.load([{ caption: `${iconHTML("alert")} ${msg}`, line: null,
        labels: [{ id: "head", x: 20, y: 24, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
    }
    function run(text, autoplay = true) {
      if (text !== undefined) inp.value = text;
      const parts = inp.value.trim().split(/[\s,，]+/).filter((s) => s !== "").map((s) => s.replace(/^0?\./, ""));
      if (parts.length < 2 || parts.length > 8) return fail(`請輸入 2～8 列（目前 ${parts.length} 列），以空白分隔。`);
      const bad = parts.find((s) => !/^\d{1,8}$/.test(s));
      if (bad !== undefined) return fail(`「${esc(bad)}」不是 1～8 位的數字。每列只寫小數點後面的數字，例如 0.25 寫成 25。`);
      const zero = parts.find((s) => /^0+$/.test(s));
      if (zero !== undefined) return fail(`「${esc(zero)}」代表 0，不在 (0,1) 裡。`);
      const rows = parts.map((s) => s.padEnd(D, "0"));
      player.load(build(rows), { autoplay });
    }
    ui.button(player, "造出新數", () => run());
    const ex = (label, fn, tip) => { const b = ui.button(player, label, fn, "ghost"); b.title = tip; };
    ex("隨機列表", () => {
      const rows = [];
      for (let i = 0; i < 8; i++) {
        let s = "";
        for (let j = 0; j < D; j++) s += String(Math.floor(Math.random() * 10));
        if (/^0+$/.test(s)) s = "1" + s.slice(1);
        rows.push(s);
      }
      run(rows.join(" "));
    }, "隨機產生 8 列");
    ex("1/2～1/9", () => run("5 33333333 25 2 16666666 14285714 125 11111111"), "列表全是有理數：造出的新數不一定是有理數，所以這招不能證明 ℚ 不可數");
    ex("全是 5", () => run("55555555 55555555 55555555 55555555 55555555"), "對角線全是 5：新數每位都填 4");
    ex("含 0.4999…", () => run("49999999 5 45 95"), "0.4999… = 0.5：新數只用 4、5，不會撞上這種一數兩寫");
    const demo = build(inp.value.trim().split(/\s+/));
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  // 圖：ℕ 和偶數一樣多：n ↦ 2n
  figure("card-n-even", () => {
    const nodes = [], labels = [], edges = [];
    for (let n = 0; n <= 6; n++) {
      const x = 110 + n * 72;
      nodes.push({ id: "a" + n, shape: "circle", r: 18, x, y: 70, label: String(n), state: "compare" });
      nodes.push({ id: "b" + n, shape: "circle", r: 18, x, y: 160, label: String(2 * n), state: "found" });
      edges.push({ from: "a" + n, to: "b" + n, directed: true, state: "visited" });
    }
    labels.push({ id: "la", x: 50, y: 70, text: "ℕ", cls: "strong" });
    labels.push({ id: "lb", x: 50, y: 160, text: "偶數", cls: "strong" });
    labels.push({ id: "da", x: 640, y: 70, text: "…" });
    labels.push({ id: "db", x: 640, y: 160, text: "…" });
    labels.push({ id: "m", x: 50, y: 115, text: "f(n) = 2n" });
    labels.push({ id: "t", x: 340, y: 22, cls: "strong", text: "偶數只是 ℕ 的一部分，卻和 ℕ 一樣多" });
    labels.push({ id: "b", x: 340, y: 206, text: "每個 n 配一個 2n，不重複、不遺漏 → 雙射" });
    return { width: 680, height: 226, nodes, labels, edges };
  });

  // 圖：ℤ 可數：0, 1, −1, 2, −2, …
  figure("card-z-zigzag", () => {
    const nodes = [], labels = [], edges = [];
    const at = (n) => (n % 2 === 1 ? (n + 1) / 2 : -(n / 2));
    for (let n = 0; n <= 8; n++) nodes.push({ id: "n" + n, shape: "circle", r: 17, x: 90 + n * 64, y: 66, label: String(n), state: "compare" });
    for (let z = -4; z <= 4; z++) nodes.push({ id: "z" + (z + 4), shape: "box", w: 44, h: 32, x: 346 + z * 64, y: 170, label: z < 0 ? MINUS + -z : String(z), state: z === 0 ? "active" : z > 0 ? "found" : "new" });
    for (let n = 0; n <= 8; n++) edges.push({ from: "n" + n, to: "z" + (at(n) + 4), directed: true, state: n % 2 ? "found" : "new" });
    labels.push({ id: "la", x: 36, y: 66, text: "ℕ", cls: "strong" });
    labels.push({ id: "lb", x: 36, y: 170, text: "ℤ", cls: "strong" });
    labels.push({ id: "t", x: 346, y: 22, cls: "strong", text: "0, 1, −1, 2, −2, 3, −3, …" });
    labels.push({ id: "b", x: 346, y: 216, text: "奇數位置放正數、偶數位置放 0 和負數" });
    return { width: 680, height: 236, nodes, labels, edges };
  });

  // 圖：Schröder–Bernstein：[0,1] 與 (0,1)
  figure("card-sb", () => {
    const nodes = [], labels = [], edges = [];
    const X0 = 140, L = 400;
    const X = (t) => X0 + t * L;
    // 上：[0,1]；下：(0,1)
    nodes.push({ id: "a0", shape: "circle", r: 7, x: X(0), y: 70, label: "", state: "found" });
    nodes.push({ id: "a1", shape: "circle", r: 7, x: X(1), y: 70, label: "", state: "found" });
    edges.push({ from: "a0", to: "a1", state: "found" });
    nodes.push({ id: "b0", shape: "circle", r: 7, x: X(0), y: 190, label: "", state: "ghost" });
    nodes.push({ id: "b1", shape: "circle", r: 7, x: X(1), y: 190, label: "", state: "ghost" });
    edges.push({ from: "b0", to: "b1", state: "compare" });
    // g：[0,1] → [1/3, 2/3]
    nodes.push({ id: "g0", shape: "circle", r: 6, x: X(1 / 3), y: 190, label: "", state: "active" });
    nodes.push({ id: "g1", shape: "circle", r: 6, x: X(2 / 3), y: 190, label: "", state: "active" });
    edges.push({ from: "a0", to: "g0", directed: true, state: "active" });
    edges.push({ from: "a1", to: "g1", directed: true, state: "active" });
    labels.push({ id: "l1", x: 60, y: 70, text: "[0, 1]", cls: "strong" });
    labels.push({ id: "l2", x: 60, y: 190, text: "(0, 1)", cls: "strong" });
    labels.push({ id: "t0", x: X(0), y: 44, text: "0" });
    labels.push({ id: "t1", x: X(1), y: 44, text: "1" });
    labels.push({ id: "u0", x: X(0), y: 216, text: "0（不含）" });
    labels.push({ id: "u1", x: X(1), y: 216, text: "1（不含）" });
    labels.push({ id: "u3", x: X(1 / 3), y: 216, text: "1/3" });
    labels.push({ id: "u4", x: X(2 / 3), y: 216, text: "2/3" });
    labels.push({ id: "g", x: X(0.5), y: 130, text: "g(x) = (x + 1)/3：一對一" });
    labels.push({ id: "f", x: 560, y: 120, anchor: "start", text: "f(x) = x" });
    labels.push({ id: "f2", x: 560, y: 142, anchor: "start", text: "(0,1) → [0,1]" });
    labels.push({ id: "f3", x: 560, y: 164, anchor: "start", text: "也是一對一" });
    labels.push({ id: "b", x: 340, y: 254, cls: "ok", text: "兩個方向都有單射 → |[0,1]| = |(0,1)|" });
    return { width: 680, height: 274, nodes, labels, edges };
  });

  // 圖：Cantor 定理：A = {1,2,3}，對角集合 D = {a : a ∉ f(a)}
  figure("card-power-set", () => {
    const nodes = [], labels = [];
    const rows = [["1", "{1, 2}", "是", false], ["2", "{1, 3}", "否", true], ["3", "∅", "否", true]];
    labels.push({ id: "h1", x: 110, y: 40, cls: "strong", text: "a" });
    labels.push({ id: "h2", x: 250, y: 40, cls: "strong", text: "f(a)" });
    labels.push({ id: "h3", x: 400, y: 40, cls: "strong", text: "a ∈ f(a)？" });
    labels.push({ id: "h4", x: 550, y: 40, cls: "strong", text: "放進 D？" });
    rows.forEach(([a, fa, inn, put], i) => {
      const y = 84 + i * 50;
      nodes.push({ id: "a" + i, shape: "circle", r: 18, x: 110, y, label: a, state: "compare" });
      nodes.push({ id: "f" + i, shape: "box", w: 100, h: 34, x: 250, y, label: fa, state: "default" });
      nodes.push({ id: "q" + i, shape: "box", w: 70, h: 34, x: 400, y, label: inn, state: put ? "muted" : "active" });
      nodes.push({ id: "d" + i, shape: "box", w: 70, h: 34, x: 550, y, label: put ? "放" : "不放", state: put ? "found" : "muted" });
    });
    labels.push({ id: "r1", x: 330, y: 248, cls: "ok", text: "D = {2, 3}：和 f(1)、f(2)、f(3) 都不同" });
    labels.push({ id: "r2", x: 330, y: 274, text: "D 和 f(a) 在「a 在不在裡面」這一點剛好相反" });
    return { width: 660, height: 294, nodes, labels };
  });

  // 圖：基數的階層
  figure("card-hierarchy", () => {
    const nodes = [], labels = [], edges = [];
    const cols = [
      ["fin", "有限", "0, 1, 2, …", ["{1,…,n}", "P({1,…,n})"], "default"],
      ["a0", "ℵ₀", "可數無限", ["ℕ, ℤ, ℚ", "ℕ × ℕ", "{0,1}*、程式"], "found"],
      ["c", "c = 2^ℵ₀", "連續統", ["ℝ, (0,1), 無理數", "P(ℕ)", "ℕ → {0,1}"], "active"],
      ["c2", "2^c", "更大", ["P(ℝ)", "ℝ → ℝ 的函數"], "removed"],
    ];
    cols.forEach(([id, t, s, ex, st], i) => {
      const x = 95 + i * 160;
      nodes.push({ id, shape: "box", w: 128, h: 46, x, y: 70, label: t, state: st });
      labels.push({ id: id + "s", x, y: 116, text: s });
      ex.forEach((e, j) => labels.push({ id: `${id}e${j}`, x, y: 150 + j * 24, text: e }));
      if (i) edges.push({ from: cols[i - 1][0], to: id, directed: true, state: "visited" });
    });
    labels.push({ id: "lt", x: 340, y: 24, cls: "strong", text: "每一層都嚴格比前一層大（Cantor 定理）" });
    labels.push({ id: "lb", x: 340, y: 238, text: "ℵ₀ 是最小的無限；ℵ₀ 和 c 之間有沒有別的大小 → 連續統假設" });
    return { width: 680, height: 258, nodes, labels, edges };
  });
})();
