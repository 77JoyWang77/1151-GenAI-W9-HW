/* =====================================================================
   Boolean Functions and Karnaugh Maps（布林函數與卡諾圖）主題的視覺化
   - boolean-functions-kmap : 輸入變數數、minterm、don't care，逐步找 prime implicant、
                              essential prime implicant、最簡 SOP（可切換成 POS：圈 0），最後逐列驗證
   - 靜態圖：boolean-functions-nand、boolean-functions-full-adder、boolean-functions-kmap-layout、
             boolean-functions-term-cells、boolean-functions-groups、boolean-functions-primes
   群組一律用分組色 tone g1～g6（CLAUDE.md 9.4），每個群組在格子下方放一個寫著組號的小圓點
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, register, ui, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 code/discrete-math/boolean-functions.c 抽出（不要手改）
  // CODE-BEGIN
  const CODE = [
    "/* 拿掉任何一個 literal（群組擴大一倍）都會碰到 0，才是 prime implicant */",
    "int isPrime(Cube c, int n, const int f[]) {",
    "  for (int b = 0; b < n; b++)",
    "    if (c.care >> b & 1) {",
    "      Cube big = { c.care & ~(1 << b), c.val & ~(1 << b) };",
    "      if (isImplicant(big, n, f)) return 0;   /* 還能再擴大 */",
    "    }",
    "  return 1;",
    "}",
    "",
    "/* 由大群組到小群組，列出所有 prime implicant（只蓋到 don't care 的不要） */",
    "int findPrimes(int n, const int f[], Cube pi[]) {",
    "  int k = 0;",
    "  for (int lit = 0; lit <= n; lit++)          /* literal 越少 = 群組越大 */",
    "    for (int care = 0; care < (1 << n); care++) {",
    "      if (bits(care) != lit) continue;",
    "      int val = 0;",
    "      do {",
    "        Cube c = { care, val };",
    "        if (isImplicant(c, n, f) && hasOne(c, n, f) && isPrime(c, n, f)) pi[k++] = c;",
    "        val = (val - care) & care;            /* 下一個 care 的子集合 */",
    "      } while (val != 0);",
    "    }",
    "  return k;",
    "}",
    "",
    "/* 某個 1 只被一個 prime implicant 蓋到，那個 PI 就是 essential */",
    "int essential(int n, const int f[], const Cube pi[], int k, int chosen[]) {",
    "  int cnt = 0;",
    "  for (int i = 0; i < k; i++) chosen[i] = 0;",
    "  for (int m = 0; m < (1 << n); m++) {",
    "    if (f[m] != 1) continue;                  /* don't care 不用蓋 */",
    "    int who = -1, c = 0;",
    "    for (int i = 0; i < k; i++)",
    "      if (covers(pi[i], m)) { who = i; c++; }",
    "    if (c == 1 && !chosen[who]) { chosen[who] = 1; cnt++; }",
    "  }",
    "  return cnt;",
    "}",
    "",
    "static int bestCnt, bestLit, best[MAXPI];",
    "",
    "/* 剩下的 1：找「項數最少，再來 literal 最少」的 PI 組合 */",
    "void search(int n, const int f[], const Cube pi[], int k, int chosen[], int cnt, int lit) {",
    "  if (cnt > bestCnt || (cnt == bestCnt && lit >= bestLit)) return;   /* 不會更好，剪掉 */",
    "  int m = uncovered(n, f, pi, k, chosen);",
    "  if (m < 0) {                                /* 全部蓋好：記下目前最好的答案 */",
    "    bestCnt = cnt; bestLit = lit;",
    "    memcpy(best, chosen, sizeof(int) * k);",
    "    return;",
    "  }",
    "  for (int i = 0; i < k; i++)",
    "    if (!chosen[i] && covers(pi[i], m)) {     /* m 總要有人蓋：逐一試 */",
    "      chosen[i] = 1;",
    "      search(n, f, pi, k, chosen, cnt + 1, lit + bits(pi[i].care));",
    "      chosen[i] = 0;",
    "    }",
    "}",
  ];
  // CODE-END
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;

  // ---------- 和 C 程式相同的演算法 ----------
  const bits = (x) => { let c = 0; for (; x; x &= x - 1) c++; return c; };
  const covers = (c, m) => (m & c.care) === c.val;
  const cellsOf = (c, n) => [...Array(1 << n).keys()].filter((m) => covers(c, m));
  const isImplicant = (c, n, f) => cellsOf(c, n).every((m) => f[m] !== 0);
  const hasOne = (c, n, f) => cellsOf(c, n).some((m) => f[m] === 1);
  const isPrime = (c, n, f) => {
    for (let b = 0; b < n; b++)
      if (c.care >> b & 1) {
        if (isImplicant({ care: c.care & ~(1 << b), val: c.val & ~(1 << b) }, n, f)) return false;
      }
    return true;
  };
  function findPrimes(n, f) {
    const pi = [];
    for (let lit = 0; lit <= n; lit++)
      for (let care = 0; care < (1 << n); care++) {
        if (bits(care) !== lit) continue;
        let val = 0;
        do {
          const c = { care, val };
          if (isImplicant(c, n, f) && hasOne(c, n, f) && isPrime(c, n, f)) pi.push(c);
          val = (val - care) & care;
        } while (val !== 0);
      }
    return pi;
  }
  // 回傳 [{ pi: 編號, m: 只被它蓋到的那個 1 }]，順序和 C 的 essential() 掃描順序相同
  function essentials(n, f, pi) {
    const out = [], chosen = pi.map(() => false);
    for (let m = 0; m < (1 << n); m++) {
      if (f[m] !== 1) continue;
      const who = pi.map((c, i) => (covers(c, m) ? i : -1)).filter((i) => i >= 0);
      if (who.length === 1 && !chosen[who[0]]) { chosen[who[0]] = true; out.push({ pi: who[0], m }); }
    }
    return { out, chosen };
  }
  function uncovered(n, f, pi, chosen) {
    for (let m = 0; m < (1 << n); m++)
      if (f[m] === 1 && !pi.some((c, i) => chosen[i] && covers(c, m))) return m;
    return -1;
  }
  function cover(n, f, pi, chosen0) {
    let bestCnt = pi.length + 1, bestLit = 0, best = chosen0.slice();
    const chosen = chosen0.slice();
    (function search(cnt, lit) {
      if (cnt > bestCnt || (cnt === bestCnt && lit >= bestLit)) return;
      const m = uncovered(n, f, pi, chosen);
      if (m < 0) { bestCnt = cnt; bestLit = lit; best = chosen.slice(); return; }
      for (let i = 0; i < pi.length; i++)
        if (!chosen[i] && covers(pi[i], m)) {
          chosen[i] = true;
          search(cnt + 1, lit + bits(pi[i].care));
          chosen[i] = false;
        }
    })(chosen0.filter(Boolean).length, pi.reduce((s, c, i) => s + (chosen0[i] ? bits(c.care) : 0), 0));
    return best;
  }

  // ---------- 文字：變數 A 是最高位；補數用 ′ ----------
  const VARS = "ABCD";
  function termStr(c, n) {
    if (c.care === 0) return "1";
    let s = "";
    for (let i = 0; i < n; i++) {
      const b = n - 1 - i;
      if (c.care >> b & 1) s += VARS[i] + (c.val >> b & 1 ? "" : "′");
    }
    return s;
  }
  function sumStr(c, n) {                 // F′ 的乘積項 → F 的和項（De Morgan）
    if (c.care === 0) return "0";
    const lits = [];
    for (let i = 0; i < n; i++) {
      const b = n - 1 - i;
      if (c.care >> b & 1) lits.push(VARS[i] + (c.val >> b & 1 ? "′" : ""));
    }
    return "(" + lits.join(" + ") + ")";
  }
  const mList = (arr) => arr.map((m) => "m" + m).join("、");

  // ---------- K-map 版面 ----------
  const GRAY = { 1: [0, 1], 2: [0, 1, 3, 2] };
  const binStr = (v, k) => v.toString(2).padStart(k, "0");
  // 回傳 { rows, cols, nr, nc, pos(m) -> [r, c] }
  function layout(n) {
    const nr = n >> 1, nc = n - nr;      // n=2：1+1；n=3：1+2；n=4：2+2
    const rows = GRAY[nr], cols = GRAY[nc];
    const pos = {};
    rows.forEach((rv, r) => cols.forEach((cv, c) => { pos[(rv << nc) | cv] = [r, c]; }));
    return { rows, cols, nr, nc, pos };
  }
  const toneOf = (g) => "g" + ((g % 6) + 1);
  // 群組小圓點的位置：先放格子四個角，再放左右兩邊中間，避開中央的值（一格最多被 C(4,2) = 6 個 prime implicant 蓋到）
  const SLOT = [[-1, 1], [1, 1], [-1, -1], [1, -1], [-1, 0], [1, 0]];

  /**
   * 畫一張 K-map，回傳 { nodes, labels }
   * opt: { x0, y0, cw, ch, idPre, f, show(m)->顯示文字, cellState(m), groups:[{ g: 組號, cube, state }] , title }
   */
  function drawKmap(n, opt) {
    const L = layout(n), cw = opt.cw || 72, ch = opt.ch || 56, x0 = opt.x0, y0 = opt.y0, P = opt.idPre || "";
    const nodes = [], labels = [];
    const cx = (c) => x0 + c * cw, cy = (r) => y0 + r * ch;
    const rowVar = VARS.slice(0, L.nr), colVar = VARS.slice(L.nr, n);
    labels.push({ id: P + "corner", x: x0 - cw / 2 - 6, y: y0 - (ch - 20) / 2 - 16, text: rowVar + " \\ " + colVar, cls: "strong", anchor: "end" });
    L.cols.forEach((v, c) => labels.push({ id: P + "ch" + c, x: cx(c), y: y0 - (ch - 20) / 2 - 16, text: binStr(v, L.nc), cls: "strong" }));
    L.rows.forEach((v, r) => labels.push({ id: P + "rh" + r, x: x0 - cw / 2 - 14, y: cy(r), text: binStr(v, L.nr), cls: "strong", anchor: "end" }));
    if (opt.title) labels.push({ id: P + "title", x: x0 - cw / 2, y: y0 - (ch - 20) / 2 - 44, text: opt.title, cls: "title", anchor: "start" });
    const slotUsed = {};
    for (let m = 0; m < (1 << n); m++) {
      const [r, c] = L.pos[m];
      const v = opt.show ? opt.show(m) : "";
      // 格子之間留空隙，minterm 編號寫在格子下方（sub）；labels 圖層在節點底下，寫在格子裡會被蓋住
      nodes.push({ id: P + "c" + m, shape: "box", w: cw - 6, h: ch - 20, x: cx(c), y: cy(r), label: v, sub: "m" + m, state: opt.cellState ? opt.cellState(m) : "default" });
      slotUsed[m] = 0;
    }
    (opt.groups || []).forEach((gr) => {
      cellsOf(gr.cube, n).forEach((m) => {
        const [r, c] = L.pos[m], s = SLOT[slotUsed[m]++] || SLOT[5];
        nodes.push({ id: P + "g" + gr.g + "m" + m, r: 8, x: cx(c) + s[0] * ((cw - 6) / 2 - 10), y: cy(r) + s[1] * ((ch - 20) / 2 - 9), label: String(gr.g + 1), tone: toneOf(gr.g), state: gr.state || "default" });
      });
    });
    return { nodes, labels, L };
  }

  // ===================================================================
  // 動畫：K-map 化簡
  // ===================================================================
  register("boolean-functions-kmap", function (root) {
    const LN = {
      prime: ln("&& isPrime(c, n, f)) pi[k++] = c;"),
      expand: ln("if (isImplicant(big, n, f)) return 0;"),
      ess: ln("if (c == 1 && !chosen[who])"),
      unc: ln("int m = uncovered(n, f, pi, k, chosen);"),
      best: ln("bestCnt = cnt; bestLit = lit;"),
      tryi: ln("if (!chosen[i] && covers(pi[i], m))"),
    };
    const W = 780, H = 506;
    const KX = 130, KY = 104, CW = 72, CH = 70;         // K-map 左上格子的中心
    const PX = [520, 680], PY = 92, PDY = 38;            // 右側 PI 清單
    const VX = 92, VDX = 42, VY1 = 446, VY2 = 482;       // 下方驗證列
    const player = new Player(root, {
      title: "Karnaugh Map 卡諾圖化簡", width: W, height: H, code: CODE, wide: true,
      legend: [["g1", "第 1 組"], ["g2", "第 2 組"], ["g3", "第 3 組"], ["g4", "第 4 組"], ["g5", "第 5 組"], ["g6", "第 6 組"],
        ["compare", "目前的群組"], ["active", "只被一組蓋到的格子／還沒蓋到"], ["found", "選進答案"], ["muted", "沒選"]],
    });

    let pos = false;                                     // false：SOP（圈 1）；true：POS（圈 0）
    const inN = ui.input(player, { value: "4", width: 44, placeholder: "變數" });
    const inM = ui.input(player, { value: "0 4 5 7 8 9 13 15", width: 170, placeholder: "minterm，例如 1 3 5" });
    const inD = ui.input(player, { value: "", width: 90, placeholder: "don't care" });
    ui.button(player, "化簡", () => run());
    const btnMode = ui.button(player, "", () => { pos = !pos; setMode(); run(); }, "ghost");
    const setMode = () => { btnMode.textContent = pos ? "做法：POS（圈 0）" : "做法：SOP（圈 1）"; };
    setMode();
    const PRESETS = [
      ["例：essential", 4, "0 4 5 7 8 9 13 15", ""],
      ["例：四角環繞", 4, "0 2 5 7 8 10 13 15", ""],
      ["例：don't care", 4, "1 3 7 11 15", "0 2 5"],
      ["例：cyclic", 3, "0 1 2 5 6 7", ""],
    ];
    PRESETS.forEach(([name, n, m, d]) => ui.button(player, name, () => {
      inN.value = n; inM.value = m; inD.value = d; run();
    }, "ghost"));

    const errFrame = (msg) => [{ caption: iconHTML("alert") + " " + msg, line: null }];

    function parseList(text, n, what) {
      const toks = text.trim().split(/[\s,，、]+/).filter(Boolean);
      const out = [];
      for (const t of toks) {
        if (!/^\d+$/.test(t) || +t >= (1 << n)) return `${what} 裡的「${esc(t)}」不合法：${n} 個變數時 minterm 編號要是 0～${(1 << n) - 1} 的整數。`;
        if (out.includes(+t)) return `${what} 裡的 ${esc(t)} 重複了，每個編號只要寫一次。`;
        out.push(+t);
      }
      return out;
    }

    function run(autoplay = true) {
      const s = inN.value.trim();
      if (!/^[234]$/.test(s)) { inN.classList.add("is-error"); setTimeout(() => inN.classList.remove("is-error"), 700); return player.load(errFrame("變數個數請輸入 2、3 或 4：K-map 超過 4 個變數就不再是平面上的格子，要改用 Quine–McCluskey。")); }
      const n = +s;
      const ms = parseList(inM.value, n, "minterm");
      if (typeof ms === "string") return player.load(errFrame(ms));
      const ds = parseList(inD.value, n, "don't care");
      if (typeof ds === "string") return player.load(errFrame(ds));
      const both = ms.filter((m) => ds.includes(m));
      if (both.length) return player.load(errFrame(`${both.map((m) => "m" + m).join("、")} 同時出現在 minterm 和 don't care：一格只能是 1 或 X，請擇一。`));
      const frames = build(n, ms, ds);
      if (typeof frames === "string") return player.load(errFrame(frames));
      player.load(frames, { autoplay });
    }

    function build(n, ms, ds) {
      const N = 1 << n;
      const f = Array(N).fill(0);
      ms.forEach((m) => { f[m] = 1; });
      ds.forEach((m) => { f[m] = 2; });
      // POS：0 和 1 對調化簡 F′，再用 De Morgan；g 是實際拿去圈的表
      const g = f.map((v) => (v === 2 ? 2 : pos ? 1 - v : v));
      const pi = findPrimes(n, g);
      if (pi.length > 12) return `這個函數有 ${pi.length} 個 prime implicant，右側清單最多畫 12 個，請換一個函數（或少用一些 don't care）。`;
      const { out: ess, chosen: essSel } = essentials(n, g, pi);
      const sel = cover(n, g, pi, essSel);
      const ONE = pos ? "0" : "1";
      const ones = [...Array(N).keys()].filter((m) => g[m] === 1);
      const shown = { val: false, dc: false, zero: false };
      const show = (m) => {
        if (f[m] === 2) return shown.dc ? "X" : "";
        if (f[m] === 1) return shown.val ? "1" : "";
        return shown.zero ? "0" : "";
      };
      const groupState = {};                 // 組號 -> state
      const piState = {};
      const extraLabels = [];
      let cellState = () => "default";
      const r = new Recorder();
      const L = layout(n);

      function frame(caption, line) {
        const groups = pi.map((c, i) => ({ g: i, cube: c, state: groupState[i] })).filter((gr) => gr.state !== undefined);
        const km = drawKmap(n, { x0: KX, y0: KY, cw: CW, ch: CH, show, cellState, groups,
          title: (pos ? "圈 0（化簡 F′）" : "圈 1") + "，" + n + " 個變數" });
        const nodes = km.nodes, labels = km.labels.concat(extraLabels);
        labels.push({ id: "pih", x: PX[0] - 65, y: PY - 34, text: "PRIME IMPLICANT", cls: "title", anchor: "start" });
        pi.forEach((c, i) => {
          if (piState[i] === undefined) return;
          const col = i % 2, row = i >> 1;
          nodes.push({ id: "p" + i, shape: "box", w: 140, h: 30, x: PX[col], y: PY + row * PDY,
            label: "G" + (i + 1) + "：" + termStr(c, n), tone: toneOf(i), state: piState[i] });
        });
        r.push({ nodes, labels, caption, line });
      }

      // 1. 空白 K-map：格雷碼排列
      const grayTxt = n === 2 ? "列是 A、行是 B" : n === 3 ? "列是 A，行是 BC，依 00、01、11、10 排" : "列是 AB、行是 CD，都依 00、01、11、10 排";
      frame(`${n} 個變數有 2<sup>${n}</sup> = ${N} 列真值表，K-map 就畫 ${N} 格：${grayTxt}（格雷碼），所以<b>上下左右相鄰的兩格只差一個變數</b>，最左和最右、最上和最下也算相鄰。`, null);
      // 2. 填 1、X、0
      shown.val = true;
      cellState = (m) => (f[m] === 1 ? "new" : "default");
      frame(`把 f = 1 的 ${ms.length} 個 minterm（${ms.length ? mList(ms) : "沒有"}）填進格子：格子左上角的 m<i>k</i> 就是真值表第 k 列（k 的二進位 = ${VARS.slice(0, n)} 的值）。`, null);
      shown.dc = true; shown.zero = true;
      cellState = (m) => (f[m] === 2 ? "active" : f[m] === 0 ? "muted" : "default");
      frame(ds.length
        ? `don't care ${mList(ds)} 填 X：這幾列的輸出無所謂，圈群組時<b>可以借用</b>讓群組變大，但不必非蓋到不可。其他格子填 0。`
        : `其他格子填 0。${pos ? "這次要圈的是 <b>0</b>：把 0 當成 F′ 的 1 來化簡，最後再用 De Morgan 變回 F。" : "接下來只圈 1，群組裡不能有 0。"}`, null);
      cellState = (m) => (g[m] === 1 ? "default" : "muted");

      if (!ones.length) {
        frame(`K-map 上沒有任何${ONE}（don't care 不必蓋），${pos ? "F′ = 0，所以 F = 1" : "所以 F = 0"}：不用圈任何群組。`, null);
        return verifyFrames();
      }

      // 3. 由大到小找 prime implicant
      pi.forEach((c, i) => {
        const cells = cellsOf(c, n), sz = cells.length;
        cellState = (m) => (covers(c, m) ? "compare" : g[m] === 1 ? "default" : "muted");
        for (let j = 0; j < i; j++) groupState[j] = "default";
        groupState[i] = "compare";
        piState[i] = "compare";
        const why = [];
        for (let b = n - 1; b >= 0; b--) {
          if (!(c.care >> b & 1)) continue;
          const big = { care: c.care & ~(1 << b), val: c.val & ~(1 << b) };
          const z = cellsOf(big, n).find((m) => g[m] === 0);
          why.push(`拿掉 ${VARS[n - 1 - b]}${c.val >> b & 1 ? "" : "′"} 會碰到 ${pos ? "1" : "0"} 的 m${z}`);
        }
        const rs = new Set(cells.map((m) => L.pos[m][0])), cs = new Set(cells.map((m) => L.pos[m][1]));
        const wrapC = cs.has(0) && cs.has(L.cols.length - 1) && cs.size < L.cols.length;
        const wrapR = rs.has(0) && rs.has(L.rows.length - 1) && rs.size < L.rows.length;
        const wrap = wrapC || wrapR ? `（${[wrapC ? "左右" : "", wrapR ? "上下" : ""].filter(Boolean).join("、")}邊界相鄰，環繞成一組）` : "";
        const fixed = n - bits(c.care);
        frame(`第 ${i + 1} 組（G${i + 1}，第 ${i + 1} 種分組色）：${mList(cells)} 共 ${sz} = 2<sup>${fixed}</sup> 格${wrap}，裡面沒有 ${pos ? "1" : "0"}，` +
          (fixed ? `組內有 ${fixed} 個變數在變、會被消掉，剩下 <b>${termStr(c, n)}</b>。` : `整張圖都是一組，<b>${pos ? "F′" : "F"} = 1</b>。`) +
          (why.length ? `再擴大一倍不行：${why.join("；")}，所以是 <b>prime implicant</b>。` : ""), why.length ? [LN.prime, LN.expand] : LN.prime);
      });
      for (let j = 0; j < pi.length; j++) { groupState[j] = "default"; piState[j] = "default"; }
      cellState = (m) => (g[m] === 1 ? "default" : "muted");
      frame(`共找到 ${pi.length} 個 prime implicant：${pi.map((c, i) => "G" + (i + 1) + " = " + termStr(c, n)).join("、")}。只蓋到 X 的群組不算，因為它對答案沒有貢獻。接著看哪些一定要選。`, LN.prime);

      // 4. essential prime implicant
      ess.forEach(({ pi: i, m }) => {
        cellState = (k) => (k === m ? "active" : covers(pi[i], k) ? "compare" : g[k] === 1 ? "default" : "muted");
        groupState[i] = "found"; piState[i] = "found";
        frame(`m${m} 只被 G${i + 1} 一組蓋到：不選 G${i + 1} 就沒有人蓋 m${m}，所以 <b>G${i + 1} = ${termStr(pi[i], n)} 是 essential prime implicant</b>，一定要選。`, LN.ess);
      });
      if (!ess.length) {
        cellState = (m) => (g[m] === 1 ? "active" : "muted");
        frame(`每個${ONE}都至少被兩組蓋到，<b>沒有 essential prime implicant</b>（cyclic 的情況）：沒有哪一組非選不可，只能比較不同的組合。`, LN.ess);
      }

      // 5. 剩下沒蓋到的格子
      const essSet = essSel.slice();
      const left = ones.filter((m) => !pi.some((c, i) => essSet[i] && covers(c, m)));
      if (ess.length && !left.length) {
        cellState = (m) => (g[m] === 1 ? "found" : "muted");
        frame(`essential 已經蓋住全部的${ONE}，不必再選別組。`, LN.unc);
      } else if (left.length) {
        if (ess.length) {
          cellState = (m) => (left.includes(m) ? "active" : g[m] === 1 ? "found" : "muted");
          frame(`essential 蓋完之後還剩 ${mList(left)} 沒蓋到，要從其他 prime implicant 補。`, LN.unc);
        }
        const extra = pi.map((c, i) => i).filter((i) => sel[i] && !essSel[i]);
        extra.forEach((i) => { groupState[i] = "found"; piState[i] = "found"; });
        cellState = (m) => (g[m] === 1 ? "found" : "muted");
        const lits = extra.reduce((s, i) => s + bits(pi[i].care), 0);
        frame(`逐一試能蓋 ${"m" + left[0]} 的組，找<b>組數最少、再來 literal 最少</b>的組合：加選 ${extra.map((i) => "G" + (i + 1) + " = " + termStr(pi[i], n)).join("、")}（${extra.length} 組、${lits} 個 literal）就蓋滿了。`, [LN.tryi, LN.best]);
      }
      pi.forEach((c, i) => { if (!sel[i]) { groupState[i] = "muted"; piState[i] = "muted"; } });

      // 6. 寫出答案
      const chosen = pi.map((c, i) => i).filter((i) => sel[i]);
      const sop = chosen.map((i) => termStr(pi[i], n)).join(" + ");
      const ans = pos ? "F = " + chosen.map((i) => sumStr(pi[i], n)).join(" ") : "F = " + sop;
      // 答案太長時分行（右側寬度約 34 個字）
      const pieces = pos ? chosen.map((i) => sumStr(pi[i], n)) : chosen.map((i) => termStr(pi[i], n));
      const wrap = (max) => {
        const lines = [];
        pieces.forEach((p, k) => {
          const add = k === 0 ? "F = " + p : (pos ? " " : " + ") + p;
          if (k && lines[lines.length - 1].length + add.length > max) lines.push("    " + add.trimStart());
          else if (k) lines[lines.length - 1] += add;
          else lines.push(add);
        });
        return lines;
      };
      // 粗體每行約 34 字；超過 4 行時改用較小的字（每行約 42 字），避免壓到下方的驗證列
      let lines = wrap(34), cls = "strong";
      if (lines.length > 4) { lines = wrap(42); cls = ""; }
      lines.forEach((t, k) => extraLabels.push({ id: "ans" + k, x: PX[0] - 65, y: 342 + k * 22, text: t, cls, anchor: "start" }));
      // F′ 只在一行放得下時才畫（太長時 caption 裡仍有完整的 F′）
      if (pos && sop.length <= 40) extraLabels.push({ id: "ansp", x: PX[0] - 65, y: 316, text: "F′ = " + sop, anchor: "start" });
      const litTotal = chosen.reduce((s, i) => s + bits(pi[i].care), 0);
      frame(pos
        ? `F′ = ${sop}；兩邊取補數，用 De Morgan 把每個乘積項變成和項（每個 literal 取反、· 換 +）：<b>${ans}</b>，共 ${chosen.length} 個和項、${litTotal} 個 literal。`
        : `最簡 SOP：<b>${ans}</b>，共 ${chosen.length} 項、${litTotal} 個 literal。灰色的 prime implicant 沒有用到，因為它蓋的格子已經被選中的組蓋住了。`, null);
      return verifyFrames(chosen);

      // 7. 逐列驗證
      function verifyFrames(chosen0) {
        const ch = chosen0 || [];
        const F = [...Array(N).keys()].map((m) => {
          const v = ch.some((i) => covers(pi[i], m)) ? 1 : 0;   // 圈到的格子：SOP 是 1；POS 時是 F′ = 1
          return pos ? 1 - v : v;
        });
        const last = r.frames[r.frames.length - 1];
        const nodes = last.nodes.slice(), labels = last.labels.slice();
        const vx = (m) => VX + 30 + m * (N === 16 ? VDX : 2 * VDX);
        labels.push({ id: "vf", x: VX - 10, y: VY1, text: "f", cls: "strong", anchor: "end" });
        labels.push({ id: "vF", x: VX - 10, y: VY2, text: "化簡後", anchor: "end" });
        for (let m = 0; m < N; m++) {
          labels.push({ id: "vi" + m, x: vx(m), y: VY1 - 26, text: "m" + m });
          nodes.push({ id: "vf" + m, shape: "box", w: 34, h: 28, x: vx(m), y: VY1, label: f[m] === 2 ? "X" : String(f[m]), state: f[m] === 2 ? "muted" : "found" });
          nodes.push({ id: "vg" + m, shape: "box", w: 34, h: 28, x: vx(m), y: VY2, label: String(F[m]), state: f[m] === 2 ? "muted" : F[m] === f[m] ? "found" : "removed" });
        }
        const bad = [...Array(N).keys()].filter((m) => f[m] !== 2 && F[m] !== f[m]);
        const dcTxt = ds.length ? `；don't care 的 ${mList(ds)} 化簡後是 ${ds.map((m) => F[m]).join("、")}，怎樣都可以` : "";
        r.push({ nodes, labels, line: null,
          caption: bad.length ? `${iconHTML("alert")} ${mList(bad)} 不相同（不應該發生）。`
            : `用真值表驗證：把化簡後的式子代入全部 ${N} 列，和原函數逐列比較，<b>每一列都相同</b>（綠色）${dcTxt}。` });
        return r.frames;
      }
    }

    run(false);
    const fr = player.frames;
    if (fr && fr.length) { fr[0].caption = iconHTML("play") + " 按播放看示範：" + fr[0].caption; player.show(0, true); }
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  const gate = (id, x, y, label, w = 64, extra = {}) => Object.assign({ id, shape: "box", w, h: 40, x, y, label }, extra);
  const pin = (id, x, y, label, extra = {}) => Object.assign({ id, r: 18, x, y, label }, extra);
  const E = (from, to, extra = {}) => Object.assign({ from, to, directed: true }, extra);

  // 圖：只用 NAND 做出 NOT、AND、OR
  figure("boolean-functions-nand", () => {
    const nodes = [], edges = [], labels = [];
    // NOT
    nodes.push(pin("a-x", 40, 120, "x"), gate("a-g", 140, 120, "NAND"), pin("a-o", 240, 120, "x′", { state: "found" }));
    edges.push(E("a-x", "a-g"), E("a-g", "a-o"));
    labels.push({ id: "a-t", x: 140, y: 30, text: "(a) NOT", cls: "strong" }, { id: "a-f", x: 140, y: 190, text: "(x · x)′ = x′" }, { id: "a-n", x: 140, y: 214, text: "兩個輸入接同一條線" });
    // AND
    nodes.push(pin("b-x", 310, 90, "x"), pin("b-y", 310, 150, "y"), gate("b-g1", 405, 120, "NAND"), gate("b-g2", 520, 120, "NAND"), pin("b-o", 612, 120, "xy", { state: "found" }));
    edges.push(E("b-x", "b-g1"), E("b-y", "b-g1"), E("b-g1", "b-g2"), E("b-g2", "b-o"));
    labels.push({ id: "b-t", x: 460, y: 30, text: "(b) AND", cls: "strong" }, { id: "b-f", x: 460, y: 190, text: "((xy)′)′ = xy" }, { id: "b-n", x: 460, y: 214, text: "NAND 後面再接一個 NOT" });
    // OR
    nodes.push(pin("c-x", 680, 70, "x"), pin("c-y", 680, 170, "y"), gate("c-g1", 775, 70, "NAND"), gate("c-g2", 775, 170, "NAND"), gate("c-g3", 885, 120, "NAND"), pin("c-o", 975, 120, "x+y", { state: "found", r: 22 }));
    edges.push(E("c-x", "c-g1"), E("c-y", "c-g2"), E("c-g1", "c-g3"), E("c-g2", "c-g3"), E("c-g3", "c-o"));
    labels.push({ id: "c-t", x: 830, y: 30, text: "(c) OR", cls: "strong" }, { id: "c-f", x: 830, y: 214, text: "(x′ · y′)′ = x + y" }, { id: "c-a", x: 836, y: 84, text: "x′" }, { id: "c-b", x: 836, y: 160, text: "y′" }, { id: "b-a", x: 462, y: 100, text: "(xy)′" });
    return { width: 1010, height: 236, nodes, edges, labels };
  });

  // 圖：兩個半加器 + OR 組成全加器
  figure("boolean-functions-full-adder", () => {
    const nodes = [
      pin("x", 40, 60, "x"), pin("y", 40, 130, "y"), pin("ci", 40, 230, "cin"),
      gate("x1", 170, 60, "XOR"), gate("a1", 170, 140, "AND"),
      gate("x2", 340, 110, "XOR"), gate("a2", 340, 200, "AND"),
      gate("o", 480, 180, "OR"),
      pin("s", 600, 110, "S", { state: "found" }), pin("co", 600, 180, "cout", { state: "found", r: 24 }),
    ];
    const edges = [E("x", "x1"), E("y", "x1"), E("x", "a1"), E("y", "a1"), E("x1", "x2"), E("ci", "x2"), E("x1", "a2"), E("ci", "a2"), E("x2", "s"), E("a1", "o"), E("a2", "o"), E("o", "co")];
    const labels = [
      { id: "l1", x: 252, y: 70, text: "x ⊕ y" }, { id: "l2", x: 420, y: 160, text: "xy" }, { id: "l3", x: 410, y: 214, text: "(x ⊕ y)cin" },
      { id: "t1", x: 170, y: 20, text: "半加器 1", cls: "title" }, { id: "t2", x: 340, y: 20, text: "半加器 2", cls: "title" },
      { id: "f1", x: 330, y: 262, text: "S = x ⊕ y ⊕ cin，cout = xy + (x ⊕ y)cin", cls: "strong" },
    ];
    return { width: 640, height: 286, nodes, edges, labels };
  });

  // 圖：3、4 變數 K-map 的格雷碼排列與相鄰
  figure("boolean-functions-kmap-layout", () => {
    const nb4 = [0, 1, 2, 4, 8];
    const a = drawKmap(3, { x0: 110, y0: 110, cw: 64, ch: 62, idPre: "a", show: () => "", title: "(a) 3 個變數",
      cellState: (m) => (m === 4 ? "compare" : m === 0 || m === 5 || m === 6 ? "visited" : "default") });
    const b = drawKmap(4, { x0: 480, y0: 110, cw: 64, ch: 62, idPre: "b", show: () => "", title: "(b) 4 個變數",
      cellState: (m) => (m === 0 ? "compare" : nb4.includes(m) ? "visited" : "default") });
    const labels = a.labels.concat(b.labels, [
      { id: "na", x: 206, y: 262, text: "m4 的鄰居：m0、m5、m6（左右環繞）" },
      { id: "nb", x: 576, y: 396, text: "m0 的鄰居：m1、m4，以及環繞的 m2、m8" },
    ]);
    return { width: 760, height: 414, nodes: a.nodes.concat(b.nodes), labels };
  });

  // 圖：台大考題 (¬w∧x∧¬y∧¬z) ∨ (¬w∧¬x∧y) ∨ (¬w∧¬x∧z) 在 K-map 上（A B C D = w x y z）
  figure("boolean-functions-term-cells", () => {
    const f = Array(16).fill(0);
    [4, 2, 3, 1].forEach((m) => { f[m] = 1; });
    const k = drawKmap(4, { x0: 120, y0: 104, cw: 68, ch: 64, show: (m) => String(f[m]), cellState: (m) => (f[m] ? "default" : "muted"),
      groups: [{ g: 0, cube: { care: 15, val: 4 } }, { g: 1, cube: { care: 14, val: 2 } }, { g: 2, cube: { care: 13, val: 1 } }] });
    k.labels.find((l) => l.id === "corner").text = "wx \\ yz";
    const labels = k.labels.concat([
      { id: "k1", x: 440, y: 80, text: "組 1：w′xy′z′ 4 個 literal → 2⁰ = 1 格", anchor: "start" },
      { id: "k2", x: 440, y: 112, text: "組 2：w′x′y 3 個 literal → 2¹ = 2 格", anchor: "start" },
      { id: "k3", x: 440, y: 144, text: "組 3：w′x′z 3 個 literal → 2¹ = 2 格", anchor: "start" },
      { id: "k4", x: 440, y: 188, text: "組 2、組 3 重疊在 m3", anchor: "start", cls: "warn" },
      { id: "k5", x: 440, y: 222, text: "1 + 2 + 2 − 1 = 4 格為 1", cls: "strong", anchor: "start" },
    ]);
    return { width: 760, height: 380, nodes: k.nodes, labels };
  });

  // 圖：合法與不合法的群組
  figure("boolean-functions-groups", () => {
    const fa = Array(16).fill(0), fb = Array(16).fill(0);
    [0, 2, 8, 10, 5, 13].forEach((m) => { fa[m] = 1; });
    [5, 7, 13].forEach((m) => { fb[m] = 1; });
    const a = drawKmap(4, { x0: 118, y0: 110, cw: 62, ch: 62, idPre: "a", title: "(a) 合法",
      show: (m) => String(fa[m]), cellState: (m) => (fa[m] ? "default" : "muted"),
      groups: [{ g: 0, cube: { care: 5, val: 0 } }, { g: 1, cube: { care: 7, val: 5 } }] });
    const b = drawKmap(4, { x0: 484, y0: 110, cw: 62, ch: 62, idPre: "b", title: "(b) 不合法",
      show: (m) => String(fb[m]), cellState: (m) => (fb[m] ? (m === 5 ? "removed" : "default") : "muted") });
    const labels = a.labels.concat(b.labels, [
      { id: "la", x: 211, y: 390, text: "組 1：四個角 = B′D′；組 2：m5、m13 = BC′D" },
      { id: "lb1", x: 577, y: 390, text: "m5、m7、m13 是 L 形 3 格，不是 2 的冪", cls: "warn" },
      { id: "lb2", x: 577, y: 414, text: "要拆成 BC′D（m5、m13）與 A′BD（m5、m7）" },
    ]);
    return { width: 760, height: 432, nodes: a.nodes.concat(b.nodes), labels };
  });

  // 圖：prime implicant 與 essential（m(0,4,5,7,8,9,13,15)）
  figure("boolean-functions-primes", () => {
    const f = Array(16).fill(0);
    [0, 4, 5, 7, 8, 9, 13, 15].forEach((m) => { f[m] = 1; });
    const pi = findPrimes(4, f), { chosen } = essentials(4, f, pi), sel = cover(4, f, pi, chosen);
    const k = drawKmap(4, { x0: 110, y0: 104, cw: 68, ch: 66, show: (m) => String(f[m]), cellState: (m) => (f[m] ? "default" : "muted"),
      groups: pi.map((c, i) => ({ g: i, cube: c, state: sel[i] ? "found" : "default" })) });
    const nodes = k.nodes.slice(), labels = k.labels.slice();
    pi.forEach((c, i) => {
      nodes.push({ id: "p" + i, shape: "box", w: 128, h: 30, x: 500 + (i % 2) * 140, y: 80 + (i >> 1) * 40, label: "G" + (i + 1) + "：" + termStr(c, 4), tone: toneOf(i), state: sel[i] ? "found" : "default" });
    });
    labels.push({ id: "e1", x: 430, y: 214, text: "G1 = BD 是 essential（m7、m15 只有它蓋）", anchor: "start" },
      { id: "e2", x: 430, y: 242, text: "剩 m0、m4、m8、m9：選 G3、G6 兩組最少", anchor: "start" },
      { id: "e3", x: 430, y: 280, text: "F = BD + A′C′D′ + AB′C′", cls: "strong", anchor: "start" });
    return { width: 760, height: 390, nodes, labels };
  });
})();
