/* Advanced String Matching 進階字串比對：字串比對自動機、Rabin–Karp、Boyer–Moore 的圖與動畫 */
(function () {
  const { Player, Recorder, ui, register, figure, esc, iconHTML } = window.DSViz;

  /* 右側程式碼：由 .work/gen.py 從 code/algorithms/string-automata.c 抽出，不要手改 */
  /* <gen> */
  const SRC = {
    buildNaive: ["void buildNaive(const char *P, int m, const char *sigma, int delta[][MAXSIG]) {", "  int s = (int)strlen(sigma);", "  for (int q = 0; q <= m; q++)", "    for (int c = 0; c < s; c++) {", "      int k = (m < q + 1) ? m : q + 1;               /* 最長只可能是 min(m, q+1) */", "      while (!isSuffix(P, k, q, sigma[c]))", "        k--;                                         /* 由長往短試，k = 0 一定成立 */", "      delta[q][c] = k;", "    }", "}"],
    buildFast: ["void buildFast(const char *P, int m, const char *sigma, int delta[][MAXSIG]) {", "  int s = (int)strlen(sigma), pi[MAXM + 1];", "  prefixFunction(P, m, pi);", "  for (int q = 0; q <= m; q++)", "    for (int c = 0; c < s; c++) {", "      if (q < m && P[q] == sigma[c]) delta[q][c] = q + 1;  /* 下一個字元對上：前進一格 */", "      else if (q == 0) delta[q][c] = 0;                    /* 狀態 0 對不上：留在 0 */", "      else delta[q][c] = delta[pi[q]][c];                  /* 對不上：抄 π[q] 那一列 */", "    }", "}"],
    automatonMatch: ["int automatonMatch(const char *T, const char *sigma, int delta[][MAXSIG], int m, int out[]) {", "  int q = 0, cnt = 0;", "  for (int i = 0; T[i] != '\\0'; i++) {", "    int c = sigmaIndex(sigma, T[i]);", "    q = (c < 0) ? 0 : delta[q][c];                   /* 每個字元恰好走一步 */", "    if (q == m) out[cnt++] = i - m + 1;              /* 到達狀態 m：位移 i-m+1 是一個出現位置 */", "  }", "  return cnt;", "}"],
    rabinKarp: ["int rabinKarp(const char *T, const char *P, int d, int q, int out[], int *spurious) {", "  int n = (int)strlen(T), m = (int)strlen(P), cnt = 0;", "  long long h = 1, p = 0, t = 0;", "  *spurious = 0;", "  if (m == 0 || m > n) return 0;", "  for (int i = 0; i < m - 1; i++) h = h * d % q;    /* h = d^(m-1) mod q */", "  for (int i = 0; i < m; i++) {                      /* Horner 法算 p 和 t0 */", "    p = (d * p + (P[i] - '0')) % q;", "    t = (d * t + (T[i] - '0')) % q;", "  }", "  for (int s = 0; s <= n - m; s++) {", "    if (p == t) {                                    /* 雜湊相同才逐字確認 */", "      if (strncmp(T + s, P, m) == 0) out[cnt++] = s;", "      else (*spurious)++;                            /* 雜湊相同、字串不同：spurious hit */", "    }", "    if (s < n - m)                                   /* 滾動：去掉最高位，補上新的最低位 */", "      t = (d * (t - (T[s] - '0') * h % q + q) + (T[s + m] - '0')) % q;", "  }", "  return cnt;", "}"],
  };
  /* </gen> */

  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const SUBD = "₀₁₂₃₄₅₆₇₈₉";
  const sb = (n) => String(n).split("").map((c) => SUBD[+c]).join("");
  const errFrame = (msg) => ({ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null });
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };

  /* ---------- 和 C 程式相同的計算 ---------- */
  function isSuffix(P, k, q, a) {          // P_k 是不是 P_q a 的後綴
    if (k === 0) return true;
    if (P[k - 1] !== a) return false;
    for (let i = 0; i < k - 1; i++) if (P[i] !== P[q - k + 1 + i]) return false;
    return true;
  }
  function prefixFn(P) {                    // pi[q]：P_q 的最長真前綴＝後綴長度
    const m = P.length, pi = Array(m + 1).fill(0);
    let k = 0;
    for (let q = 2; q <= m; q++) {
      while (k > 0 && P[k] !== P[q - 1]) k = pi[k];
      if (P[k] === P[q - 1]) k++;
      pi[q] = k;
    }
    return pi;
  }
  function naiveCell(P, q, a) {             // 回傳 { k, tried }：tried 是試過但失敗的 k
    const m = P.length, tried = [];
    let k = Math.min(m, q + 1);
    while (!isSuffix(P, k, q, a)) { tried.push(k); k--; }
    return { k, tried };
  }
  function fullTable(P, SIG) {
    return Array.from({ length: P.length + 1 }, (_, q) => SIG.split("").map((a) => naiveCell(P, q, a).k));
  }

  /* ---------- 共用的畫法：狀態圖、轉移表 ---------- */
  const DY = 74;                            // 狀態圖的 y
  function geo(m) {
    const gap = Math.min(96, 620 / m), off = 30 + (620 - gap * m) / 2;
    const cw = Math.min(64, 560 / (m + 1));
    return { sx: (q) => off + q * gap, cx: (q) => 100 + q * cw + cw / 2, cw };
  }
  /** 狀態 0..m 排成一列；forward 邊畫在上面那條直線，edge 不是往前一格時畫成下方的繞線 */
  function diagram(f, P, cur, edge) {
    const m = P.length, g = geo(m);
    for (let q = 0; q <= m; q++) {
      f.nodes.push({ id: "s" + q, label: String(q), x: g.sx(q), y: DY, r: m > 7 ? 15 : 17, state: q === cur ? "compare" : "default" });
      if (q < m) {
        const on = edge && edge.from === q && edge.to === q + 1;
        f.edges.push({ from: "s" + q, to: "s" + (q + 1), directed: true, state: on ? "active" : "default" });
        f.labels.push({ id: "sp" + q, x: (g.sx(q) + g.sx(q + 1)) / 2, y: DY - 14, text: P[q], cls: on ? "strong" : "" });
      }
    }
    f.labels.push({ id: "acc", x: g.sx(m), y: DY - 34, text: "接受" });
    if (edge && edge.to !== edge.from + 1) {
      const a = g.sx(edge.from), b = g.sx(edge.to), YY = 124;
      const w1 = edge.from === edge.to ? [a + 13, YY - 6] : [a, YY];
      const w2 = edge.from === edge.to ? [a - 13, YY - 6] : [b, YY];
      f.nodes.push({ id: "w1", label: "", shape: "box", x: w1[0], y: w1[1], w: 1, h: 1, state: "ghost" });
      f.nodes.push({ id: "w2", label: "", shape: "box", x: w2[0], y: w2[1], w: 1, h: 1, state: "ghost" });
      f.edges.push({ from: "s" + edge.from, to: "w1", state: "active" });
      f.edges.push({ from: "w1", to: "w2", state: "active" });
      f.edges.push({ from: "w2", to: "s" + edge.to, state: "active", directed: true });
      f.labels.push({ id: "arcl", x: (w1[0] + w2[0]) / 2, y: YY + 14, text: edge.ch, cls: "strong" });
    }
  }
  /** 轉移表：欄是狀態 q，列是字元（和考題的畫法相同）；pi 給的話多一列 π[q] */
  function table(f, P, SIG, tbl, opt) {
    const m = P.length, g = geo(m);
    let y = 254;
    f.labels.push({ id: "thq", x: 62, y, text: "q", cls: "strong" });
    for (let q = 0; q <= m; q++) f.labels.push({ id: "th" + q, x: g.cx(q), y, text: String(q), cls: q === opt.col ? "strong" : "" });
    if (opt.pi) {
      y += 30;
      f.labels.push({ id: "tpi", x: 62, y, text: "π[q]", cls: "strong" });
      for (let q = 0; q <= m; q++) f.labels.push({ id: "pi" + q, x: g.cx(q), y, text: q === 0 ? "–" : String(opt.pi[q]) });
    }
    SIG.split("").forEach((a, c) => {
      y += 34;
      f.labels.push({ id: "tr" + c, x: 62, y, text: a, cls: "strong" });
      for (let q = 0; q <= m; q++) {
        const v = tbl[q][c], key = q + "," + c;
        let st = v == null ? "ghost" : "default";
        if (opt.cell === key) st = "new";
        if (opt.ref === key) st = "active";
        if (opt.look === key) st = "compare";
        f.nodes.push({ id: `c${q}-${c}`, label: v == null ? "" : String(v), shape: "box", x: g.cx(q), y, w: g.cw - 6, h: 28, state: st });
      }
    });
  }

  /* ---------- 動畫一：建轉移表、用自動機比對 ---------- */
  register("sa-automaton", function (root) {
    const player = new Player(root, {
      title: "String-Matching Automaton 字串比對自動機",
      width: 680, height: 420, code: SRC.buildNaive, wide: true,
      legend: [["compare", "目前的狀態、字元、查的格子"], ["active", "這一步走的轉移、抄來的格子"], ["new", "剛填好的格子"], ["found", "最長後綴＝前綴、找到的出現位置"]],
    });
    let P = "abaab", SIG = "ab", T = "abaabaabab", fast = false;

    function blank() { return { nodes: [], edges: [], labels: [] }; }

    function buildFrames() {
      const m = P.length, S = SIG.length, r = new Recorder();
      const code = fast ? SRC.buildFast : SRC.buildNaive, ln = lnOf(code);
      player.setCode(code);
      const tbl = Array.from({ length: m + 1 }, () => Array(S).fill(null));
      const pi = prefixFn(P);
      const piOpt = fast ? pi : null;
      let f = blank();
      diagram(f, P, null, null);
      table(f, P, SIG, tbl, { pi: piOpt });
      f.caption = fast
        ? `P = <code>${esc(P)}</code>，先算 π（failure function）：π[q] 是 P<sub>q</sub> 的最長真前綴＝後綴長度。之後每格只要 O(1)：對上就前進，對不上就抄 π[q] 那一列。`
        : `P = <code>${esc(P)}</code>（m = ${m}），字母表 {${SIG.split("").map(esc).join(", ")}}。要填 ${m + 1} × ${S} 格：δ(q, a) = 「P<sub>q</sub>a 的後綴中，最長也是 P 前綴的長度」。上面的直線是一路對上的轉移 q → q + 1。`;
      f.line = ln(fast ? "prefixFunction(P, m, pi)" : "for (int q = 0; q <= m; q++)");
      r.push(f);
      for (let q = 0; q <= m; q++) {
        for (let c = 0; c < S; c++) {
          const a = SIG[c], { k, tried } = naiveCell(P, q, a);
          tbl[q][c] = k;
          f = blank();
          diagram(f, P, q, { from: q, to: k, ch: a });
          let ref = null, cap, line;
          if (fast) {
            if (q < m && P[q] === a) { cap = `P[${q + 1}] = ${esc(a)} 對上，直接前進：δ(${q}, ${esc(a)}) = ${q + 1}。`; line = ln("delta[q][c] = q + 1"); }
            else if (q === 0) { cap = `狀態 0 讀 ${esc(a)}：P[1] = ${esc(P[0])} ≠ ${esc(a)}，連第一個字元都對不上，留在 0。`; line = ln("delta[q][c] = 0;"); }
            else {
              ref = pi[q] + "," + c;
              cap = `${q === m ? `q = m，已經整個對上；` : `P[${q + 1}] = ${esc(P[q])} ≠ ${esc(a)}；`}P${sb(q)} 的最長真前綴＝後綴是 P${sb(pi[q])}（π[${q}] = ${pi[q]}），從那裡讀 ${esc(a)} 結果一樣，所以抄那一格：δ(${q}, ${esc(a)}) = δ(${pi[q]}, ${esc(a)}) = <b>${k}</b>。`;
              line = ln("delta[pi[q]][c]");
            }
          } else {
            const s = P.slice(0, q) + a;
            cap = `δ(${q}, ${esc(a)})：P${sb(q)}${esc(a)} = <code>${esc(s)}</code>，k 最長只能是 min(m, q + 1) = ${Math.min(m, q + 1)}。`;
            const tr = k === 0 ? tried.filter((x) => x > 1) : tried;   // k = 1 失敗的理由下一句會講
            if (tr.length) cap += `試 k = ${tr.join("、")} 都不是後綴；`;
            cap += k > 0
              ? `k = ${k} 時 P${sb(k)} = <code>${esc(P.slice(0, k))}</code> 是 <code>${esc(s)}</code> 的後綴，所以 δ = <b>${k}</b>${k === q + 1 ? "（剛好往前走一格）" : ""}。`
              : `連 P${sb(1)} = ${esc(P[0])} 都不等於最後的 ${esc(a)}，所以 δ = <b>0</b>。`;
            line = [ln("while (!isSuffix"), ln("delta[q][c] = k;")];
          }
          // 中間：P_q a 與找到的 P_k，右端對齊
          const s = P.slice(0, q) + a;
          f.labels.push({ id: "r1l", x: 20, y: 172, text: `P${sb(q)}${a}`, anchor: "start", cls: "strong" });
          for (let i = 0; i < s.length; i++) f.nodes.push({ id: "r1-" + i, label: s[i], shape: "box", x: 100 + i * 30, y: 172, w: 26, h: 26, state: i === q ? "active" : "default" });
          f.labels.push({ id: "r2l", x: 20, y: 208, text: k ? `P${sb(k)}` : `P${sb(0)} = 空字串`, anchor: "start", cls: "strong" });
          for (let i = 0; i < k; i++) f.nodes.push({ id: "r2-" + i, label: P[i], shape: "box", x: 100 + (q + 1 - k + i) * 30, y: 208, w: 26, h: 26, state: "found" });
          table(f, P, SIG, tbl, { pi: piOpt, col: q, cell: q + "," + c, ref });
          f.caption = cap;
          f.line = line;
          r.push(f);
        }
      }
      f = blank();
      diagram(f, P, null, null);
      table(f, P, SIG, tbl, { pi: piOpt });
      f.caption = `表格填完：${m + 1} 個狀態 × ${S} 個字元 = ${(m + 1) * S} 格。定義法每格最多試 m + 1 個 k、每次比較 O(m)，共 O(m³|Σ|)；用 π 每格 O(1)，共 O(m|Σ|)。按「比對 T」用這張表掃描文字。`;
      f.line = null;
      r.push(f);
      return r.frames;
    }

    function matchFrames() {
      const m = P.length, n = T.length, r = new Recorder(), ln = lnOf(SRC.automatonMatch);
      player.setCode(SRC.automatonMatch);
      const tbl = fullTable(P, SIG), states = [], hits = [];
      let q = 0;
      const textRow = (f, cur) => {
        f.labels.push({ id: "tl", x: 20, y: 172, text: "T", anchor: "start", cls: "strong" });
        for (let i = 0; i < n; i++) {
          const inHit = hits.some((s) => i >= s && i < s + m && s + m - 1 <= cur);
          f.nodes.push({ id: "t" + i, label: T[i], shape: "box", x: 100 + i * 28, y: 172, w: 24, h: 26, sub: i <= cur ? String(states[i]) : "", state: i === cur ? "compare" : inHit ? "found" : "default" });
        }
        f.labels.push({ id: "tsl", x: 20, y: 202, text: "讀完後的 q", anchor: "start" });
      };
      let f = blank();
      diagram(f, P, 0, null);
      textRow(f, -1);
      table(f, P, SIG, tbl, { col: 0 });
      f.caption = `轉移表已建好（P = <code>${esc(P)}</code>，m = ${m}）。從狀態 0 開始，T 的每個字元查一次表；字元下方的數字是讀完它之後的狀態，到達 ${m} 就是找到一次。`;
      f.line = ln("int q = 0, cnt = 0;");
      r.push(f);
      for (let i = 0; i < n; i++) {
        const a = T[i], c = SIG.indexOf(a), prev = q;
        q = tbl[prev][c];
        states.push(q);
        let cap = `讀 T[${i + 1}] = ${esc(a)}：查 δ(${prev}, ${esc(a)}) = <b>${q}</b>。`;
        if (q === prev + 1) cap += `P[${prev + 1}] = ${esc(a)} 對上，往前一格。`;
        else cap += `${prev === m ? "上一步已經整個對上，" : `P[${prev + 1}] = ${esc(P[prev])} ≠ ${esc(a)}，`}文字不倒退，直接跳到狀態 ${q}：剛讀的最後 ${q} 個字元${q ? ` <code>${esc(T.slice(i - q + 1, i + 1))}</code> = P${sb(q)}` : "對不上任何非空前綴"}，再長就不是 P 的前綴。`;
        if (q === m) { hits.push(i - m + 1); cap += ` 到達狀態 m = ${m}：找到一次，位移 s = ${i + 1} − ${m} = <b>${i - m + 1}</b>。`; }
        f = blank();
        diagram(f, P, q, { from: prev, to: q, ch: a });
        textRow(f, i);
        f.labels.push({ id: "qnow", x: 20, y: 228, text: q ? `目前 q = ${q}：已讀文字的最長後綴＝P 前綴是 P${sb(q)} = ${P.slice(0, q)}` : "目前 q = 0：已讀文字的後綴和 P 的前綴完全對不上", anchor: "start", cls: "strong" });
        table(f, P, SIG, tbl, { col: q, look: prev + "," + c });
        f.caption = cap;
        f.line = q === m ? [ln("q = (c < 0)"), ln("if (q == m)")] : [ln("int c = sigmaIndex"), ln("q = (c < 0)")];
        r.push(f);
      }
      f = blank();
      diagram(f, P, q, null);
      textRow(f, n);
      table(f, P, SIG, tbl, {});
      f.caption = `讀完 ${n} 個字元、查表 ${n} 次，每個字元恰好一步：比對 Θ(n)。` + (hits.length ? `找到 ${hits.length} 次，位移 s = ${hits.join("、")}（重疊的出現也找得到）。` : "沒有找到 P。");
      f.line = ln("return cnt;");
      r.push(f);
      return r.frames;
    }

    const inP = ui.input(player, { value: P, width: 110, placeholder: "pattern" });
    const inS = ui.input(player, { value: SIG, width: 52, placeholder: "Σ" });
    const inT = ui.input(player, { value: T, width: 170, placeholder: "text" });
    function readPS() {
      const s = inS.value.trim(), p = inP.value.trim();
      if (!/^[A-Za-z0-9]{1,3}$/.test(s) || new Set(s).size !== s.length) { flash(inS); player.load([errFrame("字母表請輸入 1～3 個不重複的英文字母或數字，例如 ab、abc。")], { autoplay: false }); return false; }
      if (!/^[A-Za-z0-9]{1,10}$/.test(p) || [...p].some((ch) => !s.includes(ch))) { flash(inP); player.load([errFrame(`pattern 請輸入 1～10 個字元，而且只能用字母表 {${esc(s.split("").join(", "))}} 裡的字元（最多 11 × 3 = 33 格，動畫約 35 步）。`)], { autoplay: false }); return false; }
      P = p; SIG = s; return true;
    }
    ui.button(player, "建表", () => { if (readPS()) player.load(buildFrames()); });
    ui.button(player, "比對 T", () => {
      if (!readPS()) return;
      const t = inT.value.trim();
      if (!/^[A-Za-z0-9]{1,20}$/.test(t) || [...t].some((ch) => !SIG.includes(ch))) { flash(inT); player.load([errFrame(`text 請輸入 1～20 個字元，只能用字母表 {${esc(SIG.split("").join(", "))}} 裡的字元。`)], { autoplay: false }); return; }
      T = t;
      player.load(matchFrames());
    });
    const tg = ui.button(player, "建表：定義法", () => {
      fast = !fast;
      tg.textContent = fast ? "建表：π 加速" : "建表：定義法";
      if (readPS()) player.load(buildFrames());
    }, "ghost");
    const ex = (p, s, t) => () => { inP.value = p; inS.value = s; inT.value = t; if (readPS()) { T = t; player.load(buildFrames()); } };
    ui.button(player, "例：abaab", ex("abaab", "ab", "abaabaabab"), "ghost");
    ui.button(player, "例：aab", ex("aab", "ab", "abaaabaab"), "ghost");
    ui.button(player, "考古題 10 字元", ex("AABAAABAAC", "ABC", "AABAAABAACAABAAABAAC"), "ghost");

    const demo = buildFrames();
    demo[0].caption = iconHTML("play") + " 按播放看示範：" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* ---------- 動畫二：Rabin–Karp ---------- */
  function mod(a, q) { return ((a % q) + q) % q; }
  register("sa-rabin-karp", function (root) {
    const player = new Player(root, {
      title: "Rabin–Karp 滾動雜湊比對",
      width: 680, height: 280, code: SRC.rabinKarp, wide: true,
      legend: [["compare", "目前的視窗"], ["found", "雜湊相同、逐字確認也相同"], ["removed", "spurious hit：雜湊相同但字串不同"]],
    });
    const ln = lnOf(SRC.rabinKarp);
    const X = (i) => 80 + i * 28;

    function frames(T, P, q) {
      const n = T.length, m = P.length, d = 10, r = new Recorder();
      let h = 1, p = 0;
      for (let i = 0; i < m - 1; i++) h = (h * d) % q;
      for (let i = 0; i < m; i++) p = (d * p + +P[i]) % q;
      const t = [];
      let tv = 0;
      for (let i = 0; i < m; i++) tv = (d * tv + +T[i]) % q;
      t.push(tv);
      for (let s = 0; s < n - m; s++) t.push(mod(d * (t[s] - ((+T[s] * h) % q)) + +T[s + m], q));
      const res = t.map((v, s) => (v !== p ? "no" : T.substr(s, m) === P ? "hit" : "spur"));

      const draw = (cur, lines, fin) => {
        const f = { nodes: [], edges: [], labels: [] };
        f.labels.push({ id: "par", x: 20, y: 20, text: `d = 10，q = ${q}，m = ${m}，h = 10^${m - 1} mod ${q} = ${h}`, anchor: "start" });
        for (let i = 0; i < n; i++) {
          const inWin = !fin && cur != null && i >= cur && i < cur + m;
          const done = res.some((x, s) => x === "hit" && s <= (cur == null ? -1 : cur) && i >= s && i < s + m);
          f.labels.push({ id: "ix" + i, x: X(i), y: 50, text: String(i + 1) });
          f.nodes.push({ id: "d" + i, label: T[i], shape: "box", x: X(i), y: 78, w: 24, h: 28, state: inWin ? (res[cur] === "hit" ? "found" : res[cur] === "spur" ? "removed" : "compare") : done ? "found" : "default" });
        }
        f.labels.push({ id: "tl", x: 20, y: 78, text: "T", anchor: "start", cls: "strong" });
        f.labels.push({ id: "tsl", x: 20, y: 134, text: "tₛ", anchor: "start", cls: "strong" });
        for (let s = 0; s <= (cur == null ? -1 : cur); s++) {
          const st = s === cur && !fin ? (res[s] === "hit" ? "found" : res[s] === "spur" ? "removed" : "compare") : res[s] === "hit" ? "found" : res[s] === "spur" ? "removed" : "default";
          f.nodes.push({ id: "ts" + s, label: String(t[s]), shape: "box", x: X(s), y: 134, w: 26, h: 26, state: st });
        }
        f.labels.push({ id: "pv", x: 20, y: 170, text: `p = ${P} mod ${q} = ${p}`, anchor: "start", cls: "strong" });
        (lines || []).forEach((tx, k) => f.labels.push({ id: "fx" + k, x: 20, y: 206 + k * 30, text: tx, anchor: "start", cls: k === 0 ? "" : "strong" }));
        return f;
      };

      let f = draw(null, [`Horner 法：p = ${P} mod ${q} = ${p}，t₀ = ${T.slice(0, m)} mod ${q} = ${t[0]}`, `每個視窗先比雜湊，相同才逐字比（d·q = ${10 * q} 放得進一個 word）`]);
      f.caption = `P = ${esc(P)}、T 長 ${n}，共有 n − m + 1 = ${n - m + 1} 個視窗。先用 Horner 法 O(m) 算出 h = 10^(m−1) mod q、p 和第一個視窗的 t₀，之後每移一格只要 O(1) 更新。`;
      f.line = [ln("h = h * d % q"), ln("p = (d * p")];
      r.push(f);
      for (let s = 0; s <= n - m; s++) {
        const lines = [];
        let cap = "";
        if (s === 0) { lines.push(`t₀ = ${T.slice(0, m)} mod ${q} = ${t[0]}`); cap = `位移 s = 0：視窗 ${esc(T.slice(0, m))}，t₀ = ${t[0]}。`; }
        else {
          const out = +T[s - 1], inn = +T[s + m - 1];
          lines.push(`t${sb(s)} = (10 × (t${sb(s - 1)} − ${out}·h) + ${inn}) mod ${q} = (10 × (${t[s - 1]} − ${out * h}) + ${inn}) mod ${q} = ${t[s]}`);
          cap = `視窗右移一格：去掉最高位 ${out}（減 ${out}·h），乘 10，補上新的最低位 ${inn}，t${sb(s)} = ${t[s]}。`;
        }
        let line;
        if (res[s] === "no") { lines.push(`t${sb(s)} = ${t[s]} ≠ p = ${p}：不可能對上，不用逐字比`); cap += ` ${t[s]} ≠ ${p}，跳過。`; line = [ln("if (p == t)")]; }
        else if (res[s] === "hit") { lines.push(`t${sb(s)} = p = ${p}，逐字比 ${T.substr(s, m)} = ${P}：真的對上，位移 ${s}`); cap += ` 雜湊相同，花 O(m) 逐字確認：<b>${esc(T.substr(s, m))} = ${esc(P)}，位移 s = ${s} 是出現位置</b>。`; line = [ln("if (p == t)"), ln("strncmp")]; }
        else { lines.push(`t${sb(s)} = p = ${p}，但 ${T.substr(s, m)} ≠ ${P}：spurious hit`); cap += ` 雜湊相同，逐字確認卻發現 <b>${esc(T.substr(s, m))} ≠ ${esc(P)}</b>：兩個不同的數 mod ${q} 剛好同餘，這是 spurious hit，白花了 O(m)。`; line = [ln("if (p == t)"), ln("(*spurious)++")]; }
        if (s > 0) line.unshift(ln("t = (d * (t"));
        f = draw(s, lines);
        f.caption = cap;
        f.line = line;
        r.push(f);
      }
      const hits = res.map((x, s) => (x === "hit" ? s : -1)).filter((s) => s >= 0);
      const spur = res.filter((x) => x === "spur").length;
      f = draw(n - m, [`雜湊相同 ${hits.length + spur} 次：真的對上 ${hits.length} 次、spurious hit ${spur} 次`, `期望 spurious 約 (n − m + 1)/q = ${n - m + 1}/${q} ≈ ${((n - m + 1) / q).toFixed(2)} 次`], true);
      f.caption = `${n - m + 1} 個視窗都看完。${hits.length ? `出現位置：s = ${hits.join("、")}。` : "沒有找到 P。"}每個雜湊相同的視窗要多花 O(m)，所以 q 越大、spurious hit 越少；把 q 改小（例如 3）再跑一次，幾乎每個視窗都要逐字比，退化成 O(nm)。` + (hits.length * 2 > n - m + 1 ? "這組輸入大部分視窗都是真的出現位置，q 再大也要逐字比，這就是最壞 Θ((n − m + 1)m) 的情況。" : "");
      f.line = ln("return cnt;");
      r.push(f);
      return r.frames;
    }

    const inT = ui.input(player, { value: "3141592653589793", width: 170, placeholder: "text（數字）" });
    const inP = ui.input(player, { value: "26", width: 80, placeholder: "pattern" });
    const inQ = ui.input(player, { value: "11", width: 56, placeholder: "q", type: "number" });
    function run() {
      const T = inT.value.trim(), P = inP.value.trim();
      if (!/^[0-9]{1,20}$/.test(T)) { flash(inT); player.load([errFrame("text 請輸入 1～20 個數字（0～9），每個字元當成一位十進位數。")], { autoplay: false }); return; }
      if (!/^[0-9]{1,8}$/.test(P) || P.length > T.length) { flash(inP); player.load([errFrame(`pattern 請輸入 1～8 個數字，而且不能比 text（${T.length} 個字元）長。`)], { autoplay: false }); return; }
      const q = ui.int(inQ, { min: 2, max: 97 });
      if (q === null) { player.load([errFrame("q 請輸入 2～97 的整數（通常選質數；動畫限制兩位數，雜湊值才放得進格子）。")], { autoplay: false }); return; }
      player.load(frames(T, P, q));
    }
    ui.button(player, "比對", run);
    const ex = (t, p, q) => () => { inT.value = t; inP.value = p; inQ.value = String(q); run(); };
    ui.button(player, "例：q = 11", ex("3141592653589793", "26", 11), "ghost");
    ui.button(player, "例：出現兩次", ex("85203852019", "52", 13), "ghost");
    ui.button(player, "q 太小：q = 3", ex("3141592653589793", "26", 3), "ghost");

    const demo = frames("3141592653589793", "26", 11);
    demo[0].caption = iconHTML("play") + " 按播放看示範：" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* ---------- 圖 1：P = aab 的完整自動機 ---------- */
  figure("sa-dfa-aab", () => {
    const X = [100, 240, 380, 520], Y = 92, nodes = [], edges = [], labels = [];
    X.forEach((x, q) => nodes.push({ id: "q" + q, label: String(q), x, y: Y, r: 22, state: q === 3 ? "found" : "default" }));
    labels.push({ id: "acc", x: X[3], y: Y - 40, text: "接受（找到 aab）" });
    ["a", "a", "b"].forEach((ch, q) => {
      edges.push({ from: "q" + q, to: "q" + (q + 1), directed: true });
      labels.push({ id: "f" + q, x: (X[q] + X[q + 1]) / 2, y: Y - 13, text: ch, cls: "strong" });
    });
    const dot = (id, x, y) => nodes.push({ id, label: "", shape: "box", x, y, w: 1, h: 1, state: "ghost" });
    const loop = (q, ch) => {          // 自己轉回自己：畫在狀態上方
      dot("u" + q + "a", X[q] + 14, Y - 50); dot("u" + q + "b", X[q] - 14, Y - 50);
      edges.push({ from: "q" + q, to: "u" + q + "a" }, { from: "u" + q + "a", to: "u" + q + "b" }, { from: "u" + q + "b", to: "q" + q, directed: true });
      labels.push({ id: "lu" + q, x: X[q], y: Y - 62, text: ch, cls: "strong" });
    };
    const back = (from, to, ch, y, dxa, dxb) => {   // 往回的轉移：畫在下方
      const id = "b" + from + to;
      dot(id + "a", X[from] + dxa, y); dot(id + "b", X[to] + dxb, y);
      edges.push({ from: "q" + from, to: id + "a" }, { from: id + "a", to: id + "b" }, { from: id + "b", to: "q" + to, directed: true });
      labels.push({ id: "l" + id, x: (X[from] + X[to]) / 2, y: y - 10, text: ch, cls: "strong" });
    };
    loop(0, "b");
    loop(2, "a");
    back(1, 0, "b", 146, -6, 6);
    back(3, 1, "a", 172, -6, 6);
    back(3, 0, "b", 204, 6, -6);
    labels.push({ id: "n1", x: 320, y: 234, text: "2 讀 a：aaa 的最長後綴＝前綴是 aa，留在 2" });
    labels.push({ id: "n2", x: 320, y: 256, text: "3 讀 a：aaba 的最長後綴＝前綴是 a，回到 1" });
    return { width: 640, height: 272, nodes, edges, labels };
  });

  /* ---------- 圖 2：Rabin–Karp 的滾動更新 ---------- */
  figure("sa-rk-rolling", () => {
    const D = "7264183", X = (i) => 150 + i * 48, nodes = [], labels = [];
    for (let i = 0; i < D.length; i++) {
      const st = i === 0 ? "removed" : i <= 2 ? "compare" : i === 3 ? "new" : "default";
      nodes.push({ id: "d" + i, label: D[i], shape: "box", x: X(i), y: 82, w: 38, h: 34, state: st });
      labels.push({ id: "i" + i, x: X(i), y: 54, text: String(i + 1) });
    }
    labels.push({ id: "w0", x: X(1), y: 26, text: "視窗 s = 0：726 mod 13 = 11", cls: "strong" });
    labels.push({ id: "w1", x: X(2), y: 124, text: "視窗 s = 1：264 mod 13 = 4", cls: "strong" });
    labels.push({ id: "f1", x: 320, y: 162, text: "h = 10² mod 13 = 9；t₁ = (10 × (t₀ − 7·h) + 4) mod 13", cls: "" });
    labels.push({ id: "f2", x: 320, y: 190, text: "= (10 × (11 − 63) + 4) mod 13 = (−516) mod 13 = 4", cls: "strong" });
    labels.push({ id: "f3", x: 320, y: 218, text: "只用到 t₀、離開的 7、進來的 4：O(1)，不必重算 264", cls: "" });
    return { width: 640, height: 236, nodes, labels };
  });

  /* ---------- 圖 3：Boyer–Moore 的兩個規則 ---------- */
  figure("sa-bm-rules", () => {
    const nodes = [], labels = [];
    const row = (pre, x0, y, str, off, states) => {
      for (let i = 0; i < str.length; i++) nodes.push({ id: pre + i, label: str[i], shape: "box", x: x0 + (off + i) * 30, y, w: 26, h: 26, state: states[i] || "default" });
    };
    // (a) 壞字元：T = AABACABCAB，P = ABCAB
    labels.push({ id: "ta", x: 16, y: 22, text: "(a) 壞字元規則", anchor: "start", cls: "title" });
    labels.push({ id: "aT", x: 16, y: 62, text: "T", anchor: "start", cls: "strong" });
    labels.push({ id: "a0", x: 16, y: 100, text: "s=0", anchor: "start" });
    labels.push({ id: "a2", x: 16, y: 138, text: "s=2", anchor: "start" });
    row("aT", 66, 62, "AABACABCAB", 0, { 4: "compare" });
    row("aP", 66, 100, "ABCAB", 0, { 4: "removed" });
    row("aQ", 66, 138, "ABCAB", 2, { 2: "found" });
    labels.push({ id: "ax1", x: 16, y: 178, text: "P[5] = B 對 T 的 C 失配；C 在 P 最後出現在第 3 格", anchor: "start" });
    labels.push({ id: "ax2", x: 16, y: 202, text: "右移 5 − 3 = 2，讓兩個 C 對齊", anchor: "start", cls: "strong" });
    // (b) 好後綴：T = CABABCAB，P = ABCAB
    const bx = 380;
    labels.push({ id: "tb", x: bx, y: 22, text: "(b) 好後綴規則", anchor: "start", cls: "title" });
    labels.push({ id: "bT", x: bx, y: 62, text: "T", anchor: "start", cls: "strong" });
    labels.push({ id: "b0", x: bx, y: 100, text: "s=0", anchor: "start" });
    labels.push({ id: "b3", x: bx, y: 138, text: "s=3", anchor: "start" });
    row("bT", bx + 50, 62, "CABABCAB", 0, { 2: "compare", 3: "visited", 4: "visited" });
    row("bP", bx + 50, 100, "ABCAB", 0, { 2: "removed", 3: "visited", 4: "visited" });
    row("bQ", bx + 50, 138, "ABCAB", 3, { 0: "found", 1: "found", 2: "found", 3: "found", 4: "found" });
    labels.push({ id: "bx1", x: bx, y: 178, text: "AB 已對上、P[3] = C 失配；AB 也是 P 的前綴", anchor: "start" });
    labels.push({ id: "bx2", x: bx, y: 202, text: "右移 3；壞字元 B 只給 3 − 5 = −2", anchor: "start", cls: "strong" });
    return { width: 680, height: 220, nodes, labels };
  });
})();
