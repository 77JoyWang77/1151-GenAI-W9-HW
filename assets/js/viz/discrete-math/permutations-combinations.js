/* =====================================================================
   Permutations, Combinations and Binomial Coefficients（排列、組合與二項式係數）主題的視覺化
   - pc-balls  : 分球入箱計數器。球相同／不同 × 箱子相同／有編號 × 可空／不可空共 8 格，
                 輸入 n、k，逐步說明用哪個公式，再暴力列舉所有分法驗算（數量小時畫出來）
   - pc-pascal : Pascal 三角形逐列填寫，並高亮曲棍球棒恆等式、列和 2^n 與交錯和
   - 靜態圖：pc-multiset-perm、pc-circle、pc-stars-bars、pc-lattice、pc-reflection
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/permutations-combinations.c 原封不動取出（.work/sync_code.py）
  const CODE_DIST = /*CODE:distribute*/[
      "long long distribute(int n, int k, int ballsSame, int boxesSame, int allowEmpty) {",
      "  long long sum = 0;",
      "  if (!ballsSame && !boxesSame) {",
      "    if (allowEmpty) return power(k, n);          /* 每個球各自挑箱子：k^n */",
      "    return factorial(k) * S2[n][k];              /* 先分成 k 組，再把組排給箱子 */",
      "  }",
      "  if (!ballsSame && boxesSame) {",
      "    if (!allowEmpty) return S2[n][k];            /* 分成恰好 k 個非空的組 */",
      "    for (int j = 0; j <= k; j++) sum += S2[n][j];/* 用到幾個箱子分情況 */",
      "    return sum;",
      "  }",
      "  if (ballsSame && !boxesSame) {",
      "    if (allowEmpty) return binom(n + k - 1, k - 1);   /* stars and bars */",
      "    return binom(n - 1, k - 1);                  /* 先每箱發一個，或在 n-1 個空隙插 k-1 根棒 */",
      "  }",
      "  if (allowEmpty) return Pk[n][k];               /* 分割數：最多 k 個部分 */",
      "  return n >= k ? Pk[n - k][k] : 0;              /* 先每箱發一個，剩下的最多 k 個部分 */",
      "}"
  ];
  const CODE_TAB = /*CODE:buildTables*/[
      "void buildTables(void) {",
      "  memset(S2, 0, sizeof S2);",
      "  memset(Pk, 0, sizeof Pk);",
      "  S2[0][0] = 1;",
      "  for (int n = 1; n < MAXN; n++)",
      "    for (int k = 1; k <= n; k++)",
      "      S2[n][k] = k * S2[n - 1][k] + S2[n - 1][k - 1];   /* 第 n 個球：加入舊組或自成一組 */",
      "  for (int k = 0; k < MAXN; k++) Pk[0][k] = 1;",
      "  for (int n = 1; n < MAXN; n++)",
      "    for (int k = 1; k < MAXN; k++)",
      "      Pk[n][k] = Pk[n][k - 1] + (n >= k ? Pk[n - k][k] : 0);  /* 少於 k 部分 + 恰好 k 部分 */",
      "}"
  ];
  const CODE_PASCAL = /*CODE:pascal*/[
      "void pascal(int rows, long long C[][MAXN]) {",
      "  for (int n = 0; n < rows; n++) {",
      "    C[n][0] = C[n][n] = 1;                       /* 兩邊都是 1 */",
      "    for (int k = 1; k < n; k++)",
      "      C[n][k] = C[n - 1][k - 1] + C[n - 1][k];   /* Pascal 規則：上一列左上 + 正上 */",
      "  }",
      "}"
  ];
  const CODE_HOCKEY = /*CODE:hockeyStick*/[
      "long long hockeyStick(long long C[][MAXN], int m, int n) {",
      "  long long sum = 0;",
      "  for (int k = m; k <= n; k++) sum += C[k][m];   /* 沿著同一條斜線往下加 */",
      "  return sum;                                    /* 等於 C[n+1][m+1]：棒頭在右下 */",
      "}"
  ];
  const CODE_ROW = /*CODE:rowSum*/[
      "long long rowSum(long long C[][MAXN], int n, long long *alt) {",
      "  long long s = 0;",
      "  *alt = 0;",
      "  for (int k = 0; k <= n; k++) {",
      "    s += C[n][k];                                /* 子集依大小分類，全部加起來 */",
      "    *alt += (k % 2 ? -1 : 1) * C[n][k];          /* 偶數大小 − 奇數大小 */",
      "  }",
      "  return s;                                      /* 2^n；alt 在 n >= 1 時是 0，n = 0 時是 1 */",
      "}"
  ];

  const MINUS = "−";
  const SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sup = (n) => String(n).split("").map((d) => SUPS[+d]).join("");
  const fmt = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  // ---------- 和 C 程式同一套公式 ----------
  const MAXT = 21;
  function binom(n, k) {
    if (k < 0 || k > n) return 0;
    if (k > n - k) k = n - k;
    let c = 1;
    for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
    return c;
  }
  const fact = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
  const S2 = [], PK = [];
  for (let n = 0; n < MAXT; n++) { S2.push(new Array(MAXT).fill(0)); PK.push(new Array(MAXT).fill(0)); }
  S2[0][0] = 1;
  for (let n = 1; n < MAXT; n++) for (let k = 1; k <= n; k++) S2[n][k] = k * S2[n - 1][k] + S2[n - 1][k - 1];
  for (let k = 0; k < MAXT; k++) PK[0][k] = 1;
  for (let n = 1; n < MAXT; n++) for (let k = 1; k < MAXT; k++) PK[n][k] = PK[n][k - 1] + (n >= k ? PK[n - k][k] : 0);

  // =====================================================================
  // 1. pc-balls：分球入箱
  // =====================================================================
  const CODE_B = [].concat(CODE_DIST, [""], CODE_TAB);
  const lnB = (s) => CODE_B.findIndex((l) => l.includes(s)) + 1;
  const LB = {
    dd: lnB("if (!ballsSame && !boxesSame) {"),
    ddE: lnB("if (allowEmpty) return power(k, n);"),
    ddN: lnB("return factorial(k) * S2[n][k];"),
    ds: lnB("if (!ballsSame && boxesSame) {"),
    dsN: lnB("if (!allowEmpty) return S2[n][k];"),
    dsE: lnB("for (int j = 0; j <= k; j++) sum += S2[n][j];"),
    dsRet: lnB("    return sum;"),
    sd: lnB("if (ballsSame && !boxesSame) {"),
    sdE: lnB("if (allowEmpty) return binom(n + k - 1, k - 1);"),
    sdN: lnB("return binom(n - 1, k - 1);"),
    ssE: lnB("if (allowEmpty) return Pk[n][k];"),
    ssN: lnB("return n >= k ? Pk[n - k][k] : 0;"),
    s2rec: lnB("S2[n][k] = k * S2[n - 1][k] + S2[n - 1][k - 1];"),
    pkrec: lnB("Pk[n][k] = Pk[n][k - 1] + (n >= k ? Pk[n - k][k] : 0);"),
  };

  const COLS = [
    { t1: "箱有編號", t2: "可空", xs: false, em: true },
    { t1: "箱有編號", t2: "不可空", xs: false, em: false },
    { t1: "箱相同", t2: "可空", xs: true, em: true },
    { t1: "箱相同", t2: "不可空", xs: true, em: false },
  ];
  const ROWS = [{ t: "球不同", bs: false }, { t: "球相同", bs: true }];
  const CELL = [
    ["k" + "ⁿ", "k!·S(n,k)", "Σ S(n,j)", "S(n,k)"],
    ["C(n+k" + MINUS + "1,k" + MINUS + "1)", "C(n" + MINUS + "1,k" + MINUS + "1)", "p(n, ≤k)", "p(n" + MINUS + "k, ≤k)"],
  ];
  const WB = 690, CX = (c) => 155 + c * 150, RY = (r) => 78 + r * 46;
  const BOXL = "ABCDEF";
  const MAXN_B = 8, MAXK_B = 6, MAXENUM = 400000, MAXDRAW = 24, SAMPLE = 8, CHUNK = 6;

  function formulaValue(n, k, bs, xs, em) {
    if (!bs && !xs) return em ? Math.pow(k, n) : fact(k) * S2[n][k];
    if (!bs && xs) { if (!em) return S2[n][k]; let s = 0; for (let j = 0; j <= k; j++) s += S2[n][j]; return s; }
    if (bs && !xs) return em ? binom(n + k - 1, k - 1) : binom(n - 1, k - 1);
    return em ? PK[n][k] : (n >= k ? PK[n - k][k] : 0);
  }

  // 暴力列舉：所有 k^n 個「球 → 箱」的函數，依情況正規化後去重
  function enumerate(n, k, bs, xs, em) {
    const seen = new Map();
    const total = Math.pow(k, n);
    const f = new Array(n);
    for (let code = 0; code < total; code++) {
      let c = code;
      const cnt = new Array(k).fill(0);
      for (let i = 0; i < n; i++) { f[i] = c % k; c = Math.floor(c / k); cnt[f[i]]++; }
      if (!em && cnt.some((x) => x === 0)) continue;
      let groups;
      if (!bs && !xs) {
        groups = []; for (let j = 0; j < k; j++) groups.push([]);
        for (let i = 0; i < n; i++) groups[f[i]].push(i + 1);
      } else if (!bs && xs) {
        const map = new Array(k).fill(-1); let next = 0;
        groups = [];
        for (let i = 0; i < n; i++) {
          if (map[f[i]] < 0) { map[f[i]] = next++; groups.push([]); }
          groups[map[f[i]]].push(i + 1);
        }
        while (groups.length < k) groups.push([]);
      } else if (bs && !xs) {
        groups = cnt.slice();
      } else {
        groups = cnt.slice().sort((a, b) => b - a);
      }
      const key = JSON.stringify(groups);
      if (!seen.has(key)) seen.set(key, groups);
    }
    return [...seen.values()];
  }

  register("pc-balls", function (root) {
    const player = new Player(root, {
      title: "Balls into Boxes 分球入箱",
      width: WB, height: 320, wide: true,
      code: CODE_B,
      legend: [["active", "目前的情況"], ["new", "剛列舉到"], ["found", "已列舉／公式值"], ["ghost", "空箱"]],
    });
    const st = { bs: false, xs: true, em: true };

    function tableNodes(state) {
      const nodes = [], labels = [];
      COLS.forEach((c, ci) => {
        const on = state && c.xs === state.xs && c.em === state.em;
        labels.push({ id: "ch1-" + ci, x: CX(ci), y: 22, text: c.t1, cls: on ? "strong" : "" });
        labels.push({ id: "ch2-" + ci, x: CX(ci), y: 42, text: c.t2, cls: on ? "strong" : "" });
      });
      ROWS.forEach((r, ri) => {
        const on = state && r.bs === state.bs;
        labels.push({ id: "rh-" + ri, x: 42, y: RY(ri), text: r.t, cls: on ? "strong" : "" });
        COLS.forEach((c, ci) => {
          const hit = state && r.bs === state.bs && c.xs === state.xs && c.em === state.em;
          nodes.push({ id: `cell-${ri}-${ci}`, shape: "box", w: 140, h: 36, x: CX(ci), y: RY(ri),
            label: CELL[ri][ci], state: hit ? state.cell : "default" });
        });
      });
      return { nodes, labels };
    }

    // 一種分法 = k 個箱子；groups 是每箱的球（陣列）或每箱的個數
    function itemNodes(list, n, k, bs, xs, states, y0) {
      const text = (g) => (bs ? "●".repeat(g) : g.join(""));
      let maxLen = 1;
      list.forEach((gs) => gs.forEach((g) => (maxLen = Math.max(maxLen, bs ? g : g.length))));
      const bw = Math.max(26, 10 + maxLen * (bs ? 10 : 9.5));
      const itemW = k * (bw + 4) - 4 + 22;
      const perRow = Math.max(1, Math.floor((WB - 20) / itemW));
      const nodes = [], labels = [];
      list.forEach((gs, idx) => {
        const row = Math.floor(idx / perRow), col = idx % perRow;
        const x0 = 10 + 11 + col * itemW + bw / 2;
        const y = y0 + row * (xs ? 48 : 58);
        gs.forEach((g, j) => {
          const empty = bs ? g === 0 : g.length === 0;
          nodes.push({ id: `it-${idx}-${j}`, shape: "box", w: bw, h: 30, x: x0 + j * (bw + 4), y,
            label: empty ? "" : text(g), state: empty ? "ghost" : states[idx], sub: xs ? "" : BOXL[j] });
        });
      });
      const rows = Math.ceil(list.length / perRow);
      return { nodes, labels, height: y0 + rows * (xs ? 48 : 58) + 4 };
    }

    function build(n, k) {
      const { bs, xs, em } = st;
      const r = new Recorder();
      const ri = bs ? 1 : 0, ci = (xs ? 2 : 0) + (em ? 0 : 1);
      const value = formulaValue(n, k, bs, xs, em);
      const caseName = `${ROWS[ri].t}、${COLS[ci].t1}、${COLS[ci].t2}`;
      const list = enumerate(n, k, bs, xs, em);
      const draw = list.length <= MAXDRAW ? list : list.slice(0, SAMPLE);
      const Y0 = 256;
      const probe = itemNodes(draw, n, k, bs, xs, draw.map(() => "found"), Y0);
      const H = Math.max(300, draw.length ? probe.height : 250);
      player.resize(WB, H);

      const fr = (caption, line, opt) => {
        const t = tableNodes({ bs, xs, em, cell: opt.cell || "active" });
        const nodes = t.nodes.slice(), labels = t.labels.slice();
        (opt.lines || []).forEach((s, i) => labels.push({ id: "f" + i, x: 20, y: 168 + i * 24, text: s, cls: i === 0 ? "strong" : "", anchor: "start" }));
        if (opt.items) {
          const it = itemNodes(opt.items, n, k, bs, xs, opt.itemStates, Y0);
          nodes.push(...it.nodes); labels.push(...it.labels);
        }
        if (opt.note) labels.push({ id: "note", x: 20, y: 224, text: opt.note, cls: opt.noteCls || "", anchor: "start" });
        return { nodes, labels, caption, line };
      };

      const why = [
        bs ? "球相同：只看每個箱子<b>有幾個</b>球" : "球不同：要看<b>哪一個</b>球在哪個箱子",
        xs ? "箱子相同：把箱子互換算同一種，只看「怎麼分堆」" : "箱子有編號：同樣的分堆放進不同箱子算不同",
        em ? "箱子可以空" : "每個箱子至少一個球",
      ].join("；");
      r.push(fr(`n = ${n} 個球、k = ${k} 個箱子。先判斷是 8 格裡的哪一格：${why}。所以查「${caseName}」那一格：<b>${CELL[ri][ci]}</b>。`,
        bs && xs ? (em ? LB.ssE : LB.ssN) : bs ? LB.sd : xs ? LB.ds : LB.dd, { lines: [`n = ${n}，k = ${k}：${caseName}`] }));

      const L0 = `n = ${n}，k = ${k}：${caseName}`;
      if (!bs && !xs && em) {
        r.push(fr(`每個球獨立挑一個箱子，各有 k = ${k} 種選擇；乘法原理：k${sup("n")} = ${k}${sup(n)}。這也就是「n 個元素到 k 個元素的函數個數」。`, LB.ddE,
          { lines: [L0, `k${sup("n")} = ${k}${sup(n)} = ${fmt(value)}`], cell: "found" }));
      } else if (!bs && !xs) {
        r.push(fr(`箱子不能空：先把 n 個球分成 k 個<b>不分順序</b>的非空組，有 S(${n},${k}) 種（第二類 Stirling 數）。遞迴：第 n 個球要嘛加入前 n${MINUS}1 個球分好的 k 組之一（k 種），要嘛自己一組。`, LB.s2rec,
          { lines: [L0, `S(${n},${k}) = ${k}·S(${n - 1},${k}) + S(${n - 1},${k - 1}) = ${k}·${S2[n - 1][k]} + ${S2[n - 1][k - 1]} = ${S2[n][k]}`] }));
        r.push(fr(`再把 k 組一對一放進 k 個有編號的箱子：k! = ${fact(k)} 種。組都非空、內容都不同，所以每種放法都不一樣，直接相乘。這個數就是「映成函數」的個數。`, LB.ddN,
          { lines: [L0, `k!·S(n,k) = ${fact(k)} × ${S2[n][k]} = ${fmt(value)}`], cell: "found" }));
      } else if (!bs && xs && !em) {
        r.push(fr(`箱子相同、不能空：就是把 n 個球分成恰好 k 個非空組，S(${n},${k})。遞迴：第 n 個球加入舊的 k 組之一（k 種）或自成一組。`, LB.s2rec,
          { lines: [L0, `S(${n},${k}) = ${k}·S(${n - 1},${k}) + S(${n - 1},${k - 1}) = ${k}·${S2[n - 1][k]} + ${S2[n - 1][k - 1]} = ${S2[n][k]}`] }));
        r.push(fr(`答案就是 S(${n},${k}) = ${fmt(value)}。${k > n ? "箱子比球多，不可能每箱都有球，所以是 0。" : ""}`, LB.dsN,
          { lines: [L0, `S(${n},${k}) = ${fmt(value)}`], cell: "found" }));
      } else if (!bs && xs) {
        const terms = [];
        for (let j = 1; j <= Math.min(k, n); j++) terms.push(S2[n][j]);
        r.push(fr(`箱子相同、可以空：空的箱子彼此也一樣，不能用 k${sup("n")} ÷ k!。改成依「用到 j 個箱子」分情況，每種情況是 S(${n},j)，加法原理加起來。`, LB.dsE,
          { lines: [L0, `Σ S(${n},j), j = 1..${Math.min(k, n)}：${terms.join(" + ")}`] }));
        r.push(fr(`合計 ${fmt(value)} 種。對照：k${sup("n")} ÷ k! = ${fmt(Math.pow(k, n))} ÷ ${fact(k)} ${Math.pow(k, n) % fact(k) ? "連整數都不是" : "剛好是整數也只是巧合"}，因為有空箱的分法沒有被算 k! 次。`, LB.dsRet,
          { lines: [L0, `Σ S(${n},j) = ${fmt(value)}`], cell: "found" }));
      } else if (bs && !xs && em) {
        r.push(fr(`球相同、箱子有編號、可空：只看每箱個數 (x₁,…,x${"ₖ"})，就是 x₁ + ⋯ + x${"ₖ"} = ${n} 的非負整數解。stars and bars：${n} 顆星、k${MINUS}1 = ${k - 1} 根棒排成一列，選棒的位置。`, LB.sdE,
          { lines: [L0, `C(n+k${MINUS}1, k${MINUS}1) = C(${n + k - 1}, ${k - 1}) = ${fmt(value)}`], cell: "found" }));
      } else if (bs && !xs) {
        r.push(fr(`每箱至少一個：先每箱發 1 個（剩 ${n - k} 個${n < k ? "，不夠發" : ""}），或想成 ${n} 顆星之間有 ${n - 1} 個空隙，挑 k${MINUS}1 = ${k - 1} 個插棒，每段都非空。`, LB.sdN,
          { lines: [L0, `C(n${MINUS}1, k${MINUS}1) = C(${n - 1}, ${k - 1}) = ${fmt(value)}`], cell: "found" }));
      } else {
        const m = em ? n : n - k;
        if (!em) r.push(fr(`球、箱都相同、每箱至少一個：先每箱發 1 個，剩下 ${n} ${MINUS} ${k} = ${m} 個${m < 0 ? "（不夠發，答案 0）" : "再隨意分成最多 k 堆"}。`, LB.ssN,
          { lines: [L0, `p(n${MINUS}k, ≤k) = p(${m}, ≤${k})`] }));
        if (m >= 0) r.push(fr(`只看「分成幾堆、每堆幾個」，就是整數 ${m} 的<b>分割</b>，最多 ${k} 個部分。遞迴 p(n, ≤k) = p(n, ≤k${MINUS}1) + p(n${MINUS}k, ≤k)：少於 k 個部分，或恰好 k 個部分（每部分先拿掉 1）。`, LB.pkrec,
          { lines: [L0, `p(${m}, ≤${k}) = p(${m}, ≤${k - 1}) + p(${m - k}, ≤${k}) = ${PK[m][k - 1]} + ${m >= k ? PK[m - k][k] : 0}`] }));
        r.push(fr(`答案 ${fmt(value)} 種。分割數沒有簡單的封閉公式，考題都是小數字，直接列舉或用這個遞迴。`, em ? LB.ssE : LB.ssN,
          { lines: [L0, `p = ${fmt(value)}`], cell: "found" }));
      }

      // 列舉
      const Lf = `公式：${fmt(value)}　列舉：${fmt(list.length)}`;
      if (!list.length) {
        r.push(fr(`程式列舉全部 ${fmt(Math.pow(k, n))} 個「球 → 箱」的對應，一個合法的分法都沒有，和公式的 0 一致。`, null,
          { lines: [L0, Lf], cell: "found", note: "沒有任何合法分法", noteCls: "warn" }));
      } else if (draw.length === list.length) {
        for (let s = 0; s < draw.length; s += CHUNK) {
          const items = draw.slice(0, Math.min(draw.length, s + CHUNK));
          const states = items.map((_, i) => (i >= s ? "new" : "found"));
          r.push(fr(`列舉第 ${s + 1}～${items.length} 種（共 ${list.length} 種）。${bs ? "球相同，箱子裡只畫個數" : "球用 1～" + n + " 編號"}${xs ? "；箱子相同，沒有標箱名，分堆的順序不重要" : "；箱子 A、B、C… 有編號"}${em ? "；虛線框是空箱" : ""}。`, null,
            { lines: [L0, Lf], items, itemStates: states, note: "列舉出的分法：" }));
        }
        r.push(fr(`列舉 ${list.length} 種 = 公式 ${fmt(value)}，驗算成功。`, null,
          { lines: [L0, Lf], cell: "found", items: draw, itemStates: draw.map(() => "found"), note: "全部的分法：", noteCls: "ok" }));
      } else {
        r.push(fr(`程式列舉全部 ${fmt(Math.pow(k, n))} 個「球 → 箱」的對應，依情況把相同的分法合併，得到 ${fmt(list.length)} 種 = 公式 ${fmt(value)}。種類太多，只畫出前 ${SAMPLE} 種當例子。`, null,
          { lines: [L0, Lf], cell: "found", items: draw, itemStates: draw.map(() => "found"), note: `前 ${SAMPLE} 種（共 ${fmt(list.length)} 種）：`, noteCls: "ok" }));
      }
      return r.frames;
    }

    const inN = ui.input(player, { value: "4", width: 52, placeholder: "n" });
    inN.title = "球數 n（1～8）";
    const inK = ui.input(player, { value: "3", width: 52, placeholder: "k" });
    inK.title = "箱子數 k（1～6）";
    const tb = ui.button(player, "", () => { st.bs = !st.bs; run(); }, "ghost");
    const tx = ui.button(player, "", () => { st.xs = !st.xs; run(); }, "ghost");
    const te = ui.button(player, "", () => { st.em = !st.em; run(); }, "ghost");
    const sync = () => {
      tb.textContent = st.bs ? "球：相同" : "球：不同";
      tx.textContent = st.xs ? "箱：相同" : "箱：有編號";
      te.textContent = st.em ? "可空" : "不可空";
    };
    function run(autoplay = true) {
      sync();
      const n = ui.int(inN, { min: 1, max: MAXN_B });
      const k = ui.int(inK, { min: 1, max: MAXK_B });
      if (n === null || k === null) {
        player.load([{ caption: `${iconHTML("alert")} 請輸入整數：球數 n 是 1～${MAXN_B}、箱子數 k 是 1～${MAXK_B}。`, ...tableNodes(null), line: null }], { autoplay: false });
        return;
      }
      if (Math.pow(k, n) > MAXENUM) {
        player.load([{ caption: `${iconHTML("alert")} k${sup("n")} = ${k}${sup(n)} = ${fmt(Math.pow(k, n))} 超過 ${fmt(MAXENUM)}，暴力列舉會太慢，請把 n 或 k 調小。`, ...tableNodes(st && { ...st, cell: "active" }), line: null }], { autoplay: false });
        return;
      }
      player.load(build(n, k), { autoplay });
    }
    ui.button(player, "計算", () => run());
    const ex = (label, n, k, bs, xs, em) => ui.button(player, label, () => {
      inN.value = n; inK.value = k; Object.assign(st, { bs, xs, em }); run();
    }, "ghost");
    ex("8 工作→3 台相同伺服器", 8, 3, false, true, true);
    ex("6 個相同球→3 箱", 6, 3, true, false, true);
    ex("分割 6 成 3 堆", 6, 3, true, true, false);

    sync();
    run(false);
    if (player.frames.length) player.frames[0].caption = iconHTML("play") + " 按播放看示範：4 個不同的球放進 3 個相同的箱子、可以空。" + player.frames[0].caption;
    player.show(0, true);
  });

  // =====================================================================
  // 2. pc-pascal：Pascal 三角形與恆等式
  // =====================================================================
  const CODE_P = [].concat(CODE_PASCAL, [""], CODE_HOCKEY, [""], CODE_ROW);
  const lnP = (s) => CODE_P.findIndex((l) => l.includes(s)) + 1;
  const LP = {
    edge: lnP("C[n][0] = C[n][n] = 1;"),
    rule: lnP("C[n][k] = C[n - 1][k - 1] + C[n - 1][k];"),
    hLoop: lnP("for (int k = m; k <= n; k++) sum += C[k][m];"),
    hRet: lnP("return sum;                                    /* 等於 C[n+1][m+1]"),
    rSum: lnP("s += C[n][k];"),
    rAlt: lnP("*alt += (k % 2 ? -1 : 1) * C[n][k];"),
    rRet: lnP("return s;                                      /* 2^n"),
  };
  const WP = 660, DX = 54, DY = 40, CW = 46;

  register("pc-pascal", function (root) {
    const player = new Player(root, {
      title: "Pascal's Triangle 巴斯卡三角形",
      width: WP, height: 320, wide: true,
      code: CODE_P,
      legend: [["new", "剛填好的一列"], ["compare", "相加的兩格"], ["active", "加進總和"], ["found", "結果"]],
    });
    const T = [];
    for (let n = 0; n <= 11; n++) { T.push([]); for (let k = 0; k <= n; k++) T[n].push(binom(n, k)); }

    const pos = (n, k) => ({ x: WP / 2 + 14 + (k - n / 2) * DX, y: 30 + n * DY });
    function tri(rows, stateOf, extraLabels) {
      const nodes = [], labels = [];
      for (let n = 0; n <= rows; n++) {
        labels.push({ id: "rl" + n, x: 8, y: pos(n, 0).y, text: "n=" + n, anchor: "start" });
        for (let k = 0; k <= n; k++) {
          const p = pos(n, k);
          const s = stateOf(n, k);
          if (s === null) continue;
          nodes.push({ id: `p-${n}-${k}`, shape: "box", w: CW, h: 30, x: p.x, y: p.y, label: String(T[n][k]), state: s });
        }
      }
      return { nodes, labels: labels.concat(extraLabels || []) };
    }
    const bottomY = (rows) => 30 + rows * DY + 34;

    function fill(N) {
      const r = new Recorder();
      player.resize(WP, Math.max(220, bottomY(N) + 34));
      for (let row = 0; row <= N; row++) {
        let edges = [], cap, line;
        const mid = Math.floor(row / 2);
        const st = (n, k) => (n > row ? null : n === row ? (row >= 2 && k === mid ? "active" : "new") : row >= 2 && n === row - 1 && (k === mid - 1 || k === mid) ? "compare" : "default");
        if (row < 2) {
          cap = row === 0 ? "第 0 列只有 C(0,0) = 1：從 0 個東西選 0 個，只有「什麼都不選」一種。" : "第 1 列：兩端一律是 1（C(n,0) = C(n,n) = 1，全不選或全選）。";
          line = LP.edge;
        } else {
          edges = [{ from: `p-${row - 1}-${mid - 1}`, to: `p-${row}-${mid}`, directed: true, state: "compare" },
                   { from: `p-${row - 1}-${mid}`, to: `p-${row}-${mid}`, directed: true, state: "compare" }];
          cap = `第 ${row} 列：兩端是 1，中間每格 = 左上 + 正上。例如 C(${row},${mid}) = C(${row - 1},${mid - 1}) + C(${row - 1},${mid}) = ${T[row - 1][mid - 1]} + ${T[row - 1][mid]} = ${T[row][mid]}：從 ${row} 個選 ${mid} 個，依「第 ${row} 個有沒有被選」分成兩類。`;
          line = [LP.edge, LP.rule];
        }
        const t = tri(N, st, [{ id: "cap", x: WP / 2, y: bottomY(N), text: `第 ${row} 列的和 = ${fmt(T[row].reduce((a, b) => a + b, 0))} = 2${sup(row)}`, cls: "strong" }]);
        r.push({ nodes: t.nodes, labels: t.labels, edges, caption: cap, line });
      }
      const t = tri(N, () => "found", [{ id: "cap", x: WP / 2, y: bottomY(N), text: `填到第 ${N} 列；每一列左右對稱：C(n,k) = C(n,n${MINUS}k)`, cls: "strong" }]);
      r.push({ nodes: t.nodes, labels: t.labels, caption: `完成。每格都只用加法，不會溢位、不用除法；對稱性 C(n,k) = C(n,n${MINUS}k) 是因為「選 k 個」和「選 n${MINUS}k 個不要的」一一對應。`, line: null });
      return r.frames;
    }

    function hockey(n, m) {
      const r = new Recorder();
      const rows = n + 1;
      player.resize(WP, Math.max(220, bottomY(rows) + 34));
      let sum = 0;
      const terms = [];
      let t = tri(rows, () => "default", [{ id: "cap", x: WP / 2, y: bottomY(rows), text: `Σ C(k,${m})，k = ${m}..${n}`, cls: "strong" }]);
      r.push({ nodes: t.nodes, labels: t.labels, caption: `曲棍球棒恆等式：Σ<sub>k=${m}</sub><sup>${n}</sup> C(k,${m}) = C(${n + 1},${m + 1})。沿著「第 ${m} 斜行」從 C(${m},${m}) 往下加到 C(${n},${m})。`, line: LP.hLoop });
      for (let k = m; k <= n; k++) {
        sum += T[k][m]; terms.push(T[k][m]);
        const cur = k;
        t = tri(rows, (a, b) => (b === m && a >= m && a <= cur ? (a === cur ? "new" : "active") : "default"),
          [{ id: "cap", x: WP / 2, y: bottomY(rows), text: `${terms.join(" + ")} = ${fmt(sum)}`, cls: "strong" }]);
        r.push({ nodes: t.nodes, labels: t.labels, caption: `加上 C(${k},${m}) = ${T[k][m]}，目前總和 ${fmt(sum)}。`, line: LP.hLoop });
      }
      t = tri(rows, (a, b) => (b === m && a >= m && a <= n ? "active" : a === n + 1 && b === m + 1 ? "found" : "default"),
        [{ id: "cap", x: WP / 2, y: bottomY(rows), text: `${fmt(sum)} = C(${n + 1},${m + 1})`, cls: "strong" }]);
      const edges = [{ from: `p-${n}-${m}`, to: `p-${n + 1}-${m + 1}`, directed: true, state: "found" }];
      r.push({ nodes: t.nodes, labels: t.labels, edges, caption: `總和 ${fmt(sum)} 剛好是「棒頭」C(${n + 1},${m + 1}) = ${T[n + 1][m + 1]}，在最後一格的右下方。組合證明：從 {1,…,${n + 1}} 選 ${m + 1} 個，依「選到的最大數 = k+1」分類，其餘 ${m} 個從 {1,…,k} 選，有 C(k,${m}) 種。`, line: LP.hRet });
      return r.frames;
    }

    function rowsum(n) {
      const r = new Recorder();
      player.resize(WP, Math.max(220, bottomY(n) + 60));
      let s = 0, alt = 0;
      const plus = [], signed = [];
      for (let k = 0; k <= n; k++) {
        s += T[n][k]; alt += (k % 2 ? -1 : 1) * T[n][k];
        plus.push(T[n][k]); signed.push((k ? (k % 2 ? ` ${MINUS} ` : " + ") : "") + T[n][k]);
        const cur = k;
        const t = tri(n, (a, b) => (a === n ? (b < cur ? "active" : b === cur ? "new" : "default") : "muted"), [
          { id: "cap", x: WP / 2, y: bottomY(n), text: `和：${fmt(s)}`, cls: "strong" },
          { id: "cap2", x: WP / 2, y: bottomY(n) + 26, text: `交錯和：${signed.join("")} = ${alt}`, cls: "" },
        ]);
        r.push({ nodes: t.nodes, labels: t.labels, caption: `第 ${n} 列第 ${k} 格 C(${n},${k}) = ${T[n][k]}：大小為 ${k} 的子集個數。${k % 2 ? "奇數大小，交錯和要減" : "偶數大小，交錯和要加"}。`, line: [LP.rSum, LP.rAlt] });
      }
      const t = tri(n, (a) => (a === n ? "found" : "muted"), [
        { id: "cap", x: WP / 2, y: bottomY(n), text: `和 = ${fmt(s)} = 2${sup(n)}`, cls: "strong" },
        { id: "cap2", x: WP / 2, y: bottomY(n) + 26, text: `交錯和 = ${alt}`, cls: n === 0 ? "warn" : "ok" },
      ]);
      r.push({ nodes: t.nodes, labels: t.labels, caption: n === 0
        ? `n = 0 時列和 1 = 2⁰，但交錯和是 <b>1 不是 0</b>：Σ(${MINUS}1)<sup>k</sup>C(n,k) = (1 ${MINUS} 1)<sup>n</sup> = 0 只在 n ≥ 1 成立，0⁰ = 1。考題常拿這點出陷阱。`
        : `列和 = (1 + 1)<sup>${n}</sup> = 2${sup(n)}：每個子集依大小分類。交錯和 = (1 ${MINUS} 1)<sup>${n}</sup> = 0：偶數大小的子集和奇數大小的一樣多（${n} ≥ 1 時，把元素 1 放進或拿出就是一一對應）。`, line: LP.rRet });
      return r.frames;
    }

    const inN = ui.input(player, { value: "6", width: 52, placeholder: "n" });
    inN.title = "n：填寫的列數或曲棍球棒的最後一列";
    const inM = ui.input(player, { value: "2", width: 52, placeholder: "m" });
    inM.title = "m：曲棍球棒的斜行（0 ≤ m ≤ n）";
    const bad = (msg) => player.load([{ caption: iconHTML("alert") + " " + msg, line: null }], { autoplay: false });
    ui.button(player, "逐列填寫", () => {
      const n = ui.int(inN, { min: 0, max: 10 });
      if (n === null) return bad("逐列填寫：n 請輸入 0～10 的整數。");
      player.load(fill(n));
    });
    ui.button(player, "曲棍球棒", () => {
      const n = ui.int(inN, { min: 0, max: 9 });
      const m = ui.int(inM, { min: 0, max: 9 });
      if (n === null || m === null) return bad("曲棍球棒：n 請輸入 0～9（要畫到第 n+1 列），m 請輸入 0～9。");
      if (m > n) { inM.classList.add("is-error"); setTimeout(() => inM.classList.remove("is-error"), 700); return bad(`m = ${m} 大於 n = ${n}：從 C(${m},${m}) 加到 C(${n},${m}) 沒有任何一項，請讓 m ≤ n。`); }
      player.load(hockey(n, m));
    }, "ghost");
    ui.button(player, "列和與交錯和", () => {
      const n = ui.int(inN, { min: 0, max: 10 });
      if (n === null) return bad("列和：n 請輸入 0～10 的整數。");
      player.load(rowsum(n));
    }, "ghost");

    const demo = fill(6);
    demo[0].caption = iconHTML("play") + " 按播放看示範：逐列填到第 6 列。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  // 圖：A₁A₂B 的 6 種排列，去掉下標後兩兩相同 → 3!/2! = 3
  figure("pc-multiset-perm", () => {
    const left = ["A₁A₂B", "A₂A₁B", "A₁BA₂", "A₂BA₁", "BA₁A₂", "BA₂A₁"];
    const right = ["AAB", "ABA", "BAA"];
    const nodes = [], edges = [];
    left.forEach((s, i) => nodes.push({ id: "l" + i, shape: "box", w: 96, h: 30, x: 150, y: 56 + i * 38, label: s, state: i % 2 ? "compare" : "default" }));
    right.forEach((s, i) => {
      nodes.push({ id: "r" + i, shape: "box", w: 80, h: 34, x: 470, y: 75 + i * 76, label: s, state: "found", sub: "被算 2 次" });
      edges.push({ from: "l" + 2 * i, to: "r" + i, directed: true }, { from: "l" + (2 * i + 1), to: "r" + i, directed: true });
    });
    return {
      width: 640, height: 290, nodes, edges,
      labels: [
        { id: "t1", x: 150, y: 20, text: "把兩個 A 當成不同：3! = 6 種", cls: "title" },
        { id: "t2", x: 470, y: 20, text: "去掉下標：6 ÷ 2! = 3 種", cls: "title" },
      ],
    };
  });

  // 圖：環狀排列——旋轉相同（圓桌）、翻面相同（項鍊）
  figure("pc-circle", () => {
    const nodes = [], edges = [], labels = [];
    const ring = (id, cx, order, state, title, note) => {
      order.forEach((ch, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / order.length;
        nodes.push({ id: id + ch, x: cx + 54 * Math.cos(a), y: 118 + 54 * Math.sin(a), r: 18, label: ch, state });
      });
      order.forEach((ch, i) => edges.push({ from: id + ch, to: id + order[(i + 1) % order.length], directed: true }));
      labels.push({ id: id + "t", x: cx, y: 24, text: title, cls: "title" });
      labels.push({ id: id + "n", x: cx, y: 210, text: note, cls: "" });
    };
    ring("a", 112, ["A", "B", "C", "D"], "default", "(a) 順時針 A→B→C→D", "基準");
    ring("b", 320, ["B", "C", "D", "A"], "found", "(b) 轉一格", "圓桌：和 (a) 同一種");
    ring("c", 528, ["A", "D", "C", "B"], "active", "(c) 翻面", "圓桌不同，項鍊相同");
    return { width: 640, height: 232, nodes, edges, labels };
  });

  // 圖：stars and bars —— ●●|●||●●● ↔ (2,1,0,3)
  figure("pc-stars-bars", () => {
    const seq = ["●", "●", "|", "●", "|", "|", "●", "●", "●"];
    const nodes = [], labels = [];
    const x0 = 120, step = 50;
    seq.forEach((s, i) => nodes.push({ id: "s" + i, shape: "box", w: 40, h: 40, x: x0 + i * step, y: 80, label: s, state: s === "|" ? "active" : "compare" }));
    const groups = [[0, 1, "x₁ = 2"], [3, 3, "x₂ = 1"], [4.5, 4.5, "x₃ = 0"], [6, 8, "x₄ = 3"]];
    groups.forEach(([a, b, t], i) => labels.push({ id: "g" + i, x: x0 + ((a + b) / 2) * step, y: 130, text: t, cls: "strong" }));
    labels.push({ id: "t", x: 320, y: 26, text: "6 顆星、3 根棒排成一列：9 個位置選 3 個放棒", cls: "title" });
    labels.push({ id: "b", x: 320, y: 172, text: "x₁ + x₂ + x₃ + x₄ = 6 的一組非負解 ↔ 一種排法：C(9, 3) = 84", cls: "" });
    return { width: 640, height: 196, nodes, labels };
  });

  // 圖：格子路徑 6 × 4，經過 x = (3,2)
  figure("pc-lattice", () => {
    const nodes = [], edges = [], labels = [];
    const X = (i) => 150 + i * 60, Y = (j) => 250 - j * 50;
    const path = [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2], [4, 2], [4, 3], [5, 3], [6, 3], [6, 4]];
    const onPath = new Set(path.map(([i, j]) => i + "," + j));
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) {
      const key = i + "," + j;
      let state = onPath.has(key) ? "visited" : "default";
      let label = "";
      if (i === 0 && j === 0) { state = "found"; label = "m"; }
      if (i === 6 && j === 4) { state = "found"; label = "n"; }
      if (i === 3 && j === 2) { state = "active"; label = "x"; }
      nodes.push({ id: `g${i}-${j}`, x: X(i), y: Y(j), r: label ? 13 : 6, label, state });
    }
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) {
      if (i < 6) edges.push({ from: `g${i}-${j}`, to: `g${i + 1}-${j}`, state: "muted" });
      if (j < 4) edges.push({ from: `g${i}-${j}`, to: `g${i}-${j + 1}`, state: "muted" });
    }
    for (let s = 0; s + 1 < path.length; s++) {
      const [a, b] = path[s], [c, d] = path[s + 1];
      const e = edges.find((x) => (x.from === `g${a}-${b}` && x.to === `g${c}-${d}`));
      if (e) { e.state = "visited"; e.directed = true; }
    }
    labels.push({ id: "t", x: 330, y: 22, text: "路徑 = 右右右右右右上上上上 的一種排列：RURRURURRU", cls: "title" });
    labels.push({ id: "b", x: 330, y: 286, text: "m → n：C(10, 4) = 210；經過 x：C(5, 2) × C(5, 2) = 100", cls: "" });
    return { width: 660, height: 304, nodes, edges, labels };
  });

  // 圖：反射原理 —— 碰到 −1 的路徑，從第一次碰到之後翻面
  figure("pc-reflection", () => {
    const nodes = [], edges = [], labels = [];
    const X = (s) => 110 + s * 72, Y = (h) => 120 - h * 40;
    const orig = [0, 1, 0, -1, -2, -1, 0];
    const refl = [0, 1, 0, -1, 0, -1, -2];
    orig.forEach((h, s) => nodes.push({ id: "o" + s, x: X(s), y: Y(h), r: 8, label: "", state: s <= 3 ? "removed" : "compare" }));
    refl.forEach((h, s) => { if (s > 3) nodes.push({ id: "f" + s, x: X(s), y: Y(h), r: 8, label: "", state: "active" }); });
    for (let s = 0; s < 6; s++) {
      edges.push({ from: "o" + s, to: "o" + (s + 1), state: s < 3 ? "removed" : "compare" });
      if (s >= 3) edges.push({ from: s === 3 ? "o3" : "f" + s, to: "f" + (s + 1), state: "active", dashed: true });
    }
    nodes.push({ id: "z0", x: X(0) - 40, y: Y(-1), r: 2, label: "", state: "muted" }, { id: "z1", x: X(6) + 40, y: Y(-1), r: 2, label: "", state: "muted" });
    edges.push({ from: "z0", to: "z1", state: "muted", dashed: true });
    labels.push({ id: "l0", x: X(0) - 48, y: Y(0), text: "0", anchor: "end" });
    labels.push({ id: "l1", x: X(0) - 48, y: Y(-1), text: "−1", anchor: "end" });
    labels.push({ id: "lo", x: X(6) + 16, y: Y(0), text: "終點 0", anchor: "start" });
    labels.push({ id: "lf", x: X(6) + 16, y: Y(-2), text: "終點 −2", anchor: "start" });
    labels.push({ id: "t", x: 330, y: 22, text: "第一次碰到 −1 之後的每一步翻面：終點 0 → −2", cls: "title" });
    return { width: 660, height: 228, nodes, edges, labels };
  });
})();
