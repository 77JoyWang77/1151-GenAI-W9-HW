/* =====================================================================
   String Pattern Matching (KMP) 字串比對 主題的圖與動畫
   - kmp-failure : 逐步計算 failure function（π 長度版／f −1 版切換），表格同步填
   - kmp-search  : 逐步比對 text 與 pattern（KMP／暴力法切換），統計比較次數
   靜態圖：kmp-brute、kmp-shift、kmp-border、kmp-fallback、kmp-period
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, figure, esc, iconHTML } = window.DSViz;

  // 程式碼由 code/data-structures/kmp.c 抽出（.work/build.py 產生，不要手改）
  const CODE = {"bruteForceAll": ["/* 暴力比對：找出 p 在 t 中所有出現的位置，回傳個數 */", "int bruteForceAll(const char *t, const char *p, int pos[]) {", "  int n = strlen(t), m = strlen(p), cnt = 0;", "  for (int s = 0; s + m <= n; s++) {     /* s：pattern 對齊在 t 的第 s 格 */", "    int j = 0;", "    while (j < m && t[s + j] == p[j])    /* 從頭一個一個比 */", "      j++;", "    if (j == m)", "      pos[cnt++] = s;                    /* 整段相符 */", "  }                                      /* 失敗時 s 只加 1，t 的位置倒退回 s + 1 */", "  return cnt;", "}"], "computePi": ["/* pi[i] = p[0..i] 最長「相等真前綴與後綴」的長度 */", "void computePi(const char *p, int m, int pi[]) {", "  pi[0] = 0;                             /* 只有一個字元時沒有真前綴 */", "  int k = 0;                             /* k：前一格的答案 pi[i - 1] */", "  for (int i = 1; i < m; i++) {", "    while (k > 0 && p[k] != p[i])", "      k = pi[k - 1];                     /* 接不上：退到次長的相等前後綴 */", "    if (p[k] == p[i])", "      k++;                               /* 接得上：長度加 1 */", "    pi[i] = k;", "  }", "}"], "computeFailure": ["/* f[j] = p[0..j] 最長相等真前綴後綴的「最後一個位置」，沒有則為 -1 */", "void computeFailure(const char *p, int m, int f[]) {", "  f[0] = -1;", "  for (int j = 1; j < m; j++) {", "    int i = f[j - 1];                    /* 前一格的答案 */", "    while (i >= 0 && p[i + 1] != p[j])", "      i = f[i];                          /* 接不上：退到次長的 */", "    if (p[i + 1] == p[j])", "      f[j] = i + 1;", "    else", "      f[j] = -1;                         /* 退到底還是不同 */", "  }", "}"], "computeNext": ["/* next[j]：在 p[j] 比對失敗時，下一個要拿來比的 pattern 位置（-1 代表 t 往前一格） */", "void computeNext(const int pi[], int m, int next[]) {", "  next[0] = -1;", "  for (int j = 1; j < m; j++)", "    next[j] = pi[j - 1];                 /* 前 j 個字元的最長相等前後綴長度 */", "}"], "computeNextval": ["/* nextval：退過去要比的字元如果和 p[j] 一樣，一定又失敗，直接再退一次 */", "void computeNextval(const char *p, const int next[], int m, int nv[]) {", "  nv[0] = -1;", "  for (int j = 1; j < m; j++) {", "    int k = next[j];", "    if (p[k] == p[j])", "      nv[j] = nv[k];                     /* 字元相同：沿用 k 的退法 */", "    else", "      nv[j] = k;", "  }", "}"], "kmpSearch": ["/* KMP 比對（pi 版）：找出所有出現的位置，回傳個數 */", "int kmpSearch(const char *t, const char *p, const int pi[], int pos[]) {", "  int n = strlen(t), m = strlen(p), cnt = 0;", "  int k = 0;                             /* k：pattern 已經相符的長度 */", "  for (int i = 0; i < n; i++) {          /* i 只往前走，不倒退 */", "    while (k > 0 && p[k] != t[i])", "      k = pi[k - 1];                     /* 失敗：pattern 往右滑，保留 pi[k-1] 個 */", "    if (p[k] == t[i])", "      k++;", "    if (k == m) {", "      pos[cnt++] = i - m + 1;            /* 找到一個 */", "      k = pi[k - 1];                     /* 繼續找下一個（允許重疊） */", "    }", "  }", "  return cnt;", "}"], "kmpNext": ["/* KMP 比對（next 版）：回傳第一次出現的位置，找不到回傳 -1；nx 可以是 next 或 nextval */", "int kmpNext(const char *t, const char *p, const int nx[]) {", "  int n = strlen(t), m = strlen(p), i = 0, j = 0;", "  while (i < n && j < m) {", "    if (j == -1 || t[i] == p[j]) {", "      i++;                               /* 相符（或 j 退到 -1）：兩邊都往前 */", "      j++;", "    } else", "      j = nx[j];                         /* 失敗：只動 j，i 不動 */", "  }", "  return j == m ? i - m : -1;", "}"], "shortestPeriod": ["/* 最短週期 p：s[i] = s[i + p] 對所有合法的 i 成立；m 是 p 的倍數時 s 由長度 p 的單位重複而成 */", "int shortestPeriod(int m, const int pi[]) {", "  return m - pi[m - 1];", "}"]};
  const lnOf = (code, s) => code.findIndex((l) => l.includes(s)) + 1;

  function piOf(p) {
    const m = p.length, pi = new Array(m).fill(0);
    let k = 0;
    for (let i = 1; i < m; i++) {
      while (k > 0 && p[k] !== p[i]) k = pi[k - 1];
      if (p[k] === p[i]) k++;
      pi[i] = k;
    }
    return pi;
  }
  const nextOf = (pi) => [-1].concat(pi.slice(0, -1));
  function nextvalOf(p, nx) {
    const nv = [-1];
    for (let j = 1; j < p.length; j++) nv[j] = p[nx[j]] === p[j] ? nv[nx[j]] : nx[j];
    return nv;
  }
  function flash(el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
  const warn = (msg) => [{ caption: iconHTML("alert") + " " + msg }];

  /* ==================================================================
     靜態圖
     ================================================================== */
  // 一列字元格子：cells 是字串，x0 是第 0 格中心，st(i) 回傳 state
  function row(prefix, s, x0, y, cw, st, opt) {
    const o = opt || {};
    return s.split("").map((c, i) => ({
      id: prefix + i, shape: "box", x: x0 + i * cw, y, w: cw - 4, h: o.h || 34, label: c,
      state: st ? st(i) : "default", sub: o.sub ? String(i) : undefined,
    }));
  }

  figure("kmp-brute", () => {
    const T = "aaaaaab", P = "aab", cw = 40, x0 = 150;
    const nodes = row("t", T, x0, 44, cw, null, { sub: true }), labels = [];
    labels.push({ id: "lt", x: 20, y: 44, text: "T", anchor: "start", cls: "title" });
    let total = 0;
    for (let s = 0; s + P.length <= T.length; s++) {
      const y = 112 + s * 44;
      let j = 0;
      while (j < P.length && T[s + j] === P[j]) j++;
      const used = Math.min(j + 1, P.length);
      total += used;
      P.split("").forEach((c, k) => nodes.push({
        id: `p${s}-${k}`, shape: "box", x: x0 + (s + k) * cw, y, w: cw - 4, h: 32, label: c,
        state: k < j ? "visited" : k === j && j < P.length ? "removed" : j === P.length ? "found" : "ghost",
      }));
      labels.push({ id: "ls" + s, x: 20, y, text: `s = ${s}`, anchor: "start" });
      labels.push({ id: "lc" + s, x: x0 + T.length * cw - 6, y, text: j === P.length ? `比 ${used} 次，找到` : `比 ${used} 次`, anchor: "start" });
    }
    labels.push({ id: "sum", x: 330, y: 112 + 5 * 44 + 4, text: `共 ${total} 次比較；每次失敗，T 的位置都退回 s + 1 重比`, cls: "strong" });
    return { width: 640, height: 360, nodes, labels };
  });

  figure("kmp-shift", () => {
    const T = "ababacab", P = "ababc", cw = 44, x0 = 150, labels = [];
    const nodes = row("t", T, x0, 44, cw, (i) => (i < 4 ? "visited" : i === 4 ? "removed" : "default"), { sub: true });
    nodes.push(...row("a", P, x0, 120, cw, (i) => (i < 4 ? "visited" : i === 4 ? "removed" : "default")));
    nodes.push(...row("b", P, x0 + 2 * cw, 196, cw, (i) => (i < 2 ? "found" : i === 2 ? "compare" : "default")));
    labels.push({ id: "l1", x: 20, y: 44, text: "T", anchor: "start", cls: "title" });
    labels.push({ id: "l2", x: 20, y: 120, text: "失敗前", anchor: "start", cls: "title" });
    labels.push({ id: "l3", x: 20, y: 196, text: "滑動後", anchor: "start", cls: "title" });
    labels.push({ id: "n1", x: x0 + 5 * cw + 20, y: 120, text: "T[4] = a ≠ P[4] = c", anchor: "start", cls: "warn" });
    labels.push({ id: "n2", x: x0 + 7 * cw - 4, y: 196, text: "直接比 T[4] 和 P[2]", anchor: "start" });
    labels.push({ id: "n3", x: 330, y: 254, text: "已相符的 abab 最長相等前後綴是 ab：pattern 右移 4 − 2 = 2 格，i 不動", cls: "strong" });
    return { width: 680, height: 280, nodes, labels };
  });

  figure("kmp-border", () => {
    const S = "ababa", cw = 48, x0 = 190, labels = [];
    const nodes = row("s", S, x0, 44, cw, null, { sub: true });
    nodes.push(...row("p", "aba", x0, 124, cw, () => "visited"));
    nodes.push(...row("q", "aba", x0 + 2 * cw, 190, cw, () => "visited"));
    nodes.push(...row("x", "abab", x0 + 7.5 * cw, 124, cw, () => "removed"));
    nodes.push(...row("y", "baba", x0 + 7.5 * cw, 190, cw, () => "removed"));
    labels.push({ id: "l0", x: 20, y: 44, text: "P[0..4]", anchor: "start", cls: "title" });
    labels.push({ id: "l1", x: 20, y: 124, text: "前綴", anchor: "start", cls: "title" });
    labels.push({ id: "l2", x: 20, y: 190, text: "後綴", anchor: "start", cls: "title" });
    labels.push({ id: "ok", x: x0 + 2 * cw, y: 236, text: "長度 3 相等 → π = 3", cls: "ok" });
    labels.push({ id: "ng", x: x0 + 9 * cw, y: 236, text: "長度 4 不相等", cls: "warn" });
    labels.push({ id: "hd", x: x0 + 9 * cw, y: 44, text: "再長一格試試", anchor: "middle" });
    return { width: 760, height: 260, nodes, labels };
  });

  figure("kmp-fallback", () => {
    const P = "abacabab", cw = 46, x0 = 160, labels = [];
    const nodes = row("s", P, x0, 44, cw, (i) => (i === 7 ? "compare" : i >= 4 ? "visited" : "default"), { sub: true });
    // 第一次：長度 3 的 aba 想延伸
    nodes.push(...row("a", "abac", x0 + 4 * cw, 120, cw, (i) => (i < 3 ? "visited" : "removed")));
    // 第二次：退到長度 π[2] = 1 的 a
    nodes.push(...row("b", "ab", x0 + 6 * cw, 196, cw, (i) => (i < 1 ? "visited" : "found")));
    labels.push({ id: "l0", x: 20, y: 44, text: "P", anchor: "start", cls: "title" });
    labels.push({ id: "l1", x: 20, y: 120, text: "k = 3", anchor: "start", cls: "title" });
    labels.push({ id: "l2", x: 20, y: 196, text: "k = π[2] = 1", anchor: "start", cls: "title" });
    labels.push({ id: "n1", x: x0 + 8 * cw + 2, y: 120, text: "P[3] = c ≠ P[7] = b", anchor: "start", cls: "warn" });
    labels.push({ id: "n2", x: x0 + 8 * cw + 2, y: 196, text: "P[1] = b = P[7]", anchor: "start", cls: "ok" });
    labels.push({ id: "n3", x: 340, y: 250, text: "aba 自己的最長相等前後綴是 a，所以次長的候選就是長度 1 → π[7] = 2", cls: "strong" });
    return { width: 700, height: 276, nodes, labels };
  });

  figure("kmp-period", () => {
    const S = "abcabcab", cw = 44, x0 = 170, labels = [];
    const nodes = row("s", S, x0, 44, cw, (i) => (i >= 3 ? "visited" : "default"), { sub: true });
    nodes.push(...row("t", S, x0 + 3 * cw, 120, cw, (i) => (i < 5 ? "visited" : "ghost")));
    labels.push({ id: "l0", x: 20, y: 44, text: "s", anchor: "start", cls: "title" });
    labels.push({ id: "l1", x: 20, y: 120, text: "右移 p = 3", anchor: "start", cls: "title" });
    labels.push({ id: "n1", x: 330, y: 178, text: "重疊的 5 格完全相同：π[7] = 5，最短週期 p = 8 − 5 = 3", cls: "strong" });
    labels.push({ id: "n2", x: 330, y: 206, text: "8 不是 3 的倍數，所以 s 不是 abc 剛好重複幾次", anchor: "middle" });
    return { width: 660, height: 226, nodes, labels };
  });

  /* ==================================================================
     動畫一：kmp-failure
     ================================================================== */
  register("kmp-failure", function (root) {
    const CW = 46, X0 = 120, YT = 66, YB = 128, YR = 220, RH = 40;
    const player = new Player(root, {
      title: "Failure Function 失敗函數",
      width: 690, height: 370, wide: true, code: CODE.computePi,
      legend: [["compare", "正在比較"], ["visited", "已相符的前後綴"], ["found", "相符"], ["removed", "不相符"], ["new", "剛填入"]],
    });
    let mode = "pi";
    const input = ui.input(player, { value: "ababaca", width: 150, placeholder: "pattern（≤ 12 字）" });
    ui.button(player, "計算", () => run());
    const btnMode = ui.button(player, "定義：π（長度）", () => {
      mode = mode === "pi" ? "f" : "pi";
      btnMode.textContent = mode === "pi" ? "定義：π（長度）" : "定義：f（−1 版）";
      run();
    }, "ghost");
    ui.button(player, "例：AAABAAAABAAA", () => { input.value = "AAABAAAABAAA"; run(); }, "ghost");
    ui.button(player, "例：wuwvwuuv", () => { input.value = "wuwvwuuv"; run(); }, "ghost");
    ui.button(player, "例：abacabab", () => { input.value = "abacabab"; run(); }, "ghost");

    const cx = (c) => X0 + c * CW + CW / 2;

    function build(p) {
      const m = p.length, pi = piOf(p), code = mode === "pi" ? CODE.computePi : CODE.computeFailure;
      const L = mode === "pi"
        ? { init: lnOf(code, "pi[0] = 0;"), wh: lnOf(code, "while (k > 0"), back: lnOf(code, "k = pi[k - 1];"), iff: lnOf(code, "if (p[k] == p[i])"), inc: lnOf(code, "k++;"), set: lnOf(code, "pi[i] = k;") }
        : { init: lnOf(code, "f[0] = -1;"), start: lnOf(code, "int i = f[j - 1];"), wh: lnOf(code, "while (i >= 0"), back: lnOf(code, "i = f[i];"), iff: lnOf(code, "if (p[i + 1] == p[j])"), inc: lnOf(code, "f[j] = i + 1;"), set: lnOf(code, "f[j] = -1;") };
      const nm = mode === "pi" ? "π" : "f";
      const cell = (x) => (mode === "pi" ? `π[${x}]` : `f(${x})`);
      const val = (len) => (mode === "pi" ? len : len - 1);       // 長度換成這個定義的值
      const filled = new Array(m).fill(null);
      const r = new Recorder();

      // 畫一個畫面：i 是目前算的格子，k 是正在比的長度（比 P[k] 與 P[i]），res：null／"ok"／"bad"
      function frame(caption, line, i, k, res, newCell, summary) {
        const nodes = [], labels = [], pointers = [];
        p.split("").forEach((c, x) => {
          let st = x > i ? "muted" : "default";
          if (i != null && k != null && x >= i - k && x < i) st = "visited";
          if (x === i) st = res === "ok" ? "found" : res === "bad" ? "removed" : "compare";
          nodes.push({ id: "t" + x, shape: "box", x: cx(x), y: YT, w: CW - 6, h: 36, label: c, state: summary ? "default" : st, sub: String(x) });
        });
        if (!summary && i != null && k != null) {
          for (let x = 0; x <= k; x++) {
            const st = x < k ? "visited" : res === "ok" ? "found" : res === "bad" ? "removed" : "compare";
            nodes.push({ id: "b" + x, shape: "box", x: cx(i - k + x), y: YB, w: CW - 6, h: 36, label: p[x], state: st });
          }
          pointers.push({ id: "pi", label: mode === "pi" ? "i" : "j", target: "t" + i, dir: "up", state: "compare" });
          pointers.push({ id: "pk", label: mode === "pi" ? `k = ${k}` : `i + 1 = ${k}`, target: "b" + k, dir: "down", state: "active" });
        }
        labels.push({ id: "lp", x: 12, y: YT, text: "P", anchor: "start", cls: "title" });
        if (!summary) labels.push({ id: "lb", x: 12, y: YB, text: "前綴", anchor: "start", cls: "title" });
        // 四種表都畫出來：選定的定義逐格填，其他三列在最後一步一起填
        const empty = new Array(m).fill(null), nx = nextOf(pi);
        const rows = [["π[i]", summary ? pi : empty], ["f(i)", summary ? pi.map((v) => v - 1) : empty],
          ["next[i]", summary ? nx : empty], ["nextval[i]", summary ? nextvalOf(p, nx) : empty]];
        rows[mode === "pi" ? 0 : 1][1] = summary ? rows[mode === "pi" ? 0 : 1][1] : filled;
        if (mode === "f") [rows[0], rows[1]] = [rows[1], rows[0]];
        rows.forEach(([name, arr], ri) => {
          const y = YR + ri * RH;
          labels.push({ id: "rl" + ri, x: 12, y, text: name, anchor: "start", cls: "title" });
          arr.forEach((v, x) => nodes.push({
            id: `r${ri}-${x}`, shape: "box", x: cx(x), y, w: CW - 6, h: 32, label: v == null ? "" : String(v),
            state: v == null ? "ghost" : x === newCell && !summary && ri === 0 ? "new" : summary && ri === 0 ? "found" : "default",
          }));
        });
        return { nodes, labels, pointers, caption, line };
      }

      filled[0] = val(0);
      r.push(frame(`${cell(0)} = ${val(0)}：只有一個字元時沒有<b>真</b>前綴${mode === "f" ? "，用 −1 表示「沒有」" : ""}。接著從第 1 格開始，每格都先試著把前一格的答案延伸一個字元。`, L.init, 0, null, null, 0));
      let k = 0;
      for (let i = 1; i < m; i++) {
        let first = true;
        for (;;) {
          const same = p[k] === p[i];
          const head = first
            ? (mode === "pi" ? `算 π[${i}]：前一格 k = π[${i - 1}] = ${k}。` : `算 f(${i})：前一格 i = f(${i - 1}) = ${k - 1}。`)
            : "";
          const cmp = mode === "pi" ? `比 P[${k}] = ${esc(p[k])} 與 P[${i}] = ${esc(p[i])}` : `比 P[i + 1] = P[${k}] = ${esc(p[k])} 與 P[${i}] = ${esc(p[i])}`;
          if (!same && k > 0) {
            const nk = pi[k - 1];
            const back = mode === "pi" ? `k = π[${k - 1}] = ${nk}` : `i = f(${k - 1}) = ${nk - 1}`;
            r.push(frame(`${head}${cmp}：不同，長度 ${k} 的前後綴接不上。退到它自己的次長相等前後綴：<b>${back}</b>，前綴往右滑 ${k - nk} 格再比。`,
              first && mode === "f" ? [L.start, L.wh, L.back] : [L.wh, L.back], i, k, "bad"));
            k = nk; first = false;
            continue;
          }
          if (same) {
            k++;
            filled[i] = val(k);
            r.push(frame(`${head}${cmp}：相同，長度 ${k - 1} 的前後綴延伸成 ${k}，<b>${cell(i)} = ${val(k)}</b>。`,
              first && mode === "f" ? [L.start, L.iff, L.inc] : [L.iff, L.inc].concat(mode === "pi" ? [L.set] : []), i, k - 1, "ok", i));
          } else {
            filled[i] = val(0);
            r.push(frame(`${head}${cmp}：不同，而且${mode === "pi" ? "k 已經是 0" : "已經退到 −1"}，沒有更短的可以退，<b>${cell(i)} = ${val(0)}</b>。`,
              first && mode === "f" ? [L.start, L.iff, L.set] : [L.iff, L.set], i, 0, "bad", i));
          }
          break;
        }
      }
      r.push(frame(`完成，共 ${r.frames.length - 1} 次字元比較（不超過 2(m − 1) = ${2 * (m - 1)}）。下方對照四種表：f = π − 1；next 是 π 右移一格、開頭補 −1；nextval 在 P[next[j]] = P[j] 時再往前退。最短週期 = m − π[m − 1] = ${m} − ${pi[m - 1]} = ${m - pi[m - 1]}。`,
        null, null, null, null, null, true));
      return { frames: r.frames, code };
    }

    function run(isDemo) {
      const p = input.value.trim();
      if (!/^[A-Za-z0-9]{1,12}$/.test(p)) {
        flash(input);
        player.load(warn("pattern 請輸入 1～12 個英文字母或數字（不含空白），例如 ababaca。"), { autoplay: false });
        return;
      }
      const { frames, code } = build(p);
      player.setCode(code);
      if (isDemo) frames[0].caption = iconHTML("play") + " 按播放看示範：計算 ababaca 的 failure function。" + frames[0].caption;
      player.load(frames, { autoplay: !isDemo });
    }
    run(true);
  });

  /* ==================================================================
     動畫二：kmp-search
     ================================================================== */
  register("kmp-search", function (root) {
    const CW = 30, X0 = 96, YT = 70, YP = 140, YQ = 236, LIMIT = 40;
    const player = new Player(root, {
      title: "KMP Matching KMP 比對",
      width: 840, height: 330, wide: true, code: CODE.kmpSearch,
      legend: [["compare", "正在比較"], ["visited", "已相符"], ["found", "相符／找到"], ["removed", "不相符"]],
    });
    let algo = "kmp";
    const inT = ui.input(player, { value: "abababcabababcab", width: 200, placeholder: "text（≤ 24 字）" });
    const inP = ui.input(player, { value: "ababcab", width: 110, placeholder: "pattern（≤ 12 字）" });
    ui.button(player, "比對", () => run());
    const btnAlgo = ui.button(player, "演算法：KMP", () => {
      algo = algo === "kmp" ? "brute" : "kmp";
      btnAlgo.textContent = algo === "kmp" ? "演算法：KMP" : "演算法：暴力法";
      run();
    }, "ghost");
    ui.button(player, "例：暴力法最壞", () => { inT.value = "aaaaaaaaaa"; inP.value = "aaab"; run(); }, "ghost");
    ui.button(player, "例：重疊出現", () => { inT.value = "abababab"; inP.value = "abab"; run(); }, "ghost");
    ui.button(player, "例：找不到", () => { inT.value = "abcabcabcabc"; inP.value = "abd"; run(); }, "ghost");

    const cx = (c) => X0 + c * CW + CW / 2;

    function counts(t, p) {
      const pi = piOf(p), m = p.length;
      let k = 0, kmp = 0, brute = 0;
      for (let i = 0; i < t.length; i++) {
        for (;;) {
          kmp++;
          if (p[k] !== t[i] && k > 0) { k = pi[k - 1]; continue; }
          if (p[k] === t[i]) k++;
          break;
        }
        if (k === m) k = pi[m - 1];
      }
      for (let s = 0; s + m <= t.length; s++) {
        let j = 0;
        while (j < m) { brute++; if (t[s + j] !== p[j]) break; j++; }
      }
      return { kmp, brute };
    }

    function build(t, p) {
      const n = t.length, m = p.length, pi = piOf(p), r = new Recorder();
      const code = algo === "kmp" ? CODE.kmpSearch : CODE.bruteForceAll;
      const L = algo === "kmp"
        ? { wh: lnOf(code, "while (k > 0"), back: lnOf(code, "k = pi[k - 1];"), iff: lnOf(code, "if (p[k] == t[i])"), inc: lnOf(code, "k++;"), hit: lnOf(code, "if (k == m)"), save: lnOf(code, "pos[cnt++] = i - m + 1;"), cont: lnOf(code, "k = pi[k - 1];                     /* 繼續") }
        : { loop: lnOf(code, "for (int s = 0;"), wh: lnOf(code, "while (j < m &&"), inc: lnOf(code, "j++;"), hit: lnOf(code, "if (j == m)"), save: lnOf(code, "pos[cnt++] = s;") };
      const found = [];
      let cmp = 0;
      // s：pattern 對齊的起點；j：正在比 P[j] 與 T[s + j]；res："ok"／"bad"／"hit"
      function frame(caption, line, s, j, res, summary) {
        const nodes = [], labels = [], pointers = [];
        t.split("").forEach((c, x) => {
          let st = "default";
          if (!summary && s != null) {
            if (x >= s && x < s + j) st = "visited";
            if (x === s + j) st = res === "bad" ? "removed" : res ? "found" : "compare";
            if (res === "hit" && x >= s && x < s + m) st = "found";
          }
          if (summary && found.some((f) => x >= f && x < f + m)) st = "found";
          nodes.push({ id: "t" + x, shape: "box", x: cx(x), y: YT, w: CW - 4, h: 32, label: c, state: st, sub: String(x) });
        });
        if (!summary && s != null) {
          p.split("").forEach((c, x) => {
            let st = "default";
            if (x < j) st = "visited";
            if (x === j) st = res === "bad" ? "removed" : res ? "found" : "compare";
            if (res === "hit") st = "found";
            nodes.push({ id: "p" + x, shape: "box", x: cx(s + x), y: YP, w: CW - 4, h: 32, label: c, state: st });
          });
          if (j < m) {
            pointers.push({ id: "pi", label: algo === "kmp" ? "i" : "s + j", target: "t" + (s + j), dir: "up", state: "compare" });
            pointers.push({ id: "pj", label: algo === "kmp" ? `k = ${j}` : `j = ${j}`, target: "p" + j, dir: "down", state: "active" });
          }
        }
        labels.push({ id: "lt", x: 12, y: YT, text: "T", anchor: "start", cls: "title" });
        if (!summary) labels.push({ id: "lp", x: 12, y: YP, text: "P", anchor: "start", cls: "title" });
        if (algo === "kmp") {
          labels.push({ id: "lq", x: 12, y: YQ, text: "P", anchor: "start", cls: "title" });
          labels.push({ id: "lr", x: 12, y: YQ + 38, text: "π", anchor: "start", cls: "title" });
          p.split("").forEach((c, x) => {
            nodes.push({ id: "q" + x, shape: "box", x: cx(x), y: YQ, w: CW - 4, h: 30, label: c, state: "muted" });
            nodes.push({ id: "r" + x, shape: "box", x: cx(x), y: YQ + 38, w: CW - 4, h: 30, label: String(pi[x]), state: "muted", sub: String(x) });
          });
        } else {
          labels.push({ id: "lq", x: 12, y: YQ + 18, text: "暴力法不需要前處理；失敗時 s 加 1，文字位置退回 s + 1", anchor: "start" });
        }
        // KMP 時統計放在 π 表右邊；暴力法沒有 π 表，統計放在說明文字下方
        const sx = algo === "kmp" ? X0 + m * CW + 40 : 12, sy = algo === "kmp" ? YQ + 18 : YQ + 52;
        labels.push({ id: "cnt", x: sx, y: sy, text: `比較次數：${cmp}`, anchor: "start", cls: "strong" });
        if (found.length) labels.push({ id: "fd", x: sx, y: sy + 30, text: `找到：${found.join(", ")}`, anchor: "start" });
        return { nodes, labels, pointers, caption, line };
      }

      if (algo === "kmp") {
        let k = 0;
        for (let i = 0; i < n; i++) {
          for (;;) {
            cmp++;
            const same = p[k] === t[i];
            const c = `比 T[${i}] = ${esc(t[i])} 與 P[${k}] = ${esc(p[k])}`;
            if (!same && k > 0) {
              const nk = pi[k - 1];
              r.push(frame(`${c}：不同。i <b>不倒退</b>，pattern 往右滑 ${k - nk} 格：k = π[${k - 1}] = ${nk}，前 ${nk} 個字元已經對齊、不必重比。`, [L.wh, L.back], i - k, k, "bad"));
              k = nk;
              continue;
            }
            if (same) {
              k++;
              if (k === m) {
                found.push(i - m + 1);
                r.push(frame(`${c}：相同，k = ${m} = m，<b>在位置 ${i - m + 1} 找到</b>。接著 k = π[${m - 1}] = ${pi[m - 1]}，保留重疊的部分繼續找。`, [L.iff, L.inc, L.hit, L.save, L.cont], i - m + 1, m - 1, "hit"));
                k = pi[m - 1];
              } else {
                r.push(frame(`${c}：相同，k = ${k}，i 往前一格。`, [L.iff, L.inc], i - k + 1, k - 1, "ok"));
              }
            } else {
              r.push(frame(`${c}：不同，而且 k = 0 沒有可以保留的部分，pattern 往右一格，i 往前一格。`, [L.wh, L.iff], i, 0, "bad"));
            }
            break;
          }
          if (r.frames.length > LIMIT) return null;
        }
      } else {
        for (let s = 0; s + m <= n; s++) {
          let j = 0;
          for (;;) {
            cmp++;
            const c = `s = ${s}：比 T[${s + j}] = ${esc(t[s + j])} 與 P[${j}] = ${esc(p[j])}`;
            if (t[s + j] !== p[j]) {
              r.push(frame(`${c}：不同，這次對齊失敗。s 加 1，<b>文字位置退回 ${s + 1}</b> 從 P[0] 重比，前面比過的 ${j} 個字元白比了。`, [L.wh, L.loop], s, j, "bad"));
              break;
            }
            j++;
            if (j === m) {
              found.push(s);
              r.push(frame(`${c}：相同，整段相符，<b>在位置 ${s} 找到</b>。s 加 1 繼續找。`, [L.wh, L.hit, L.save], s, m - 1, "hit"));
              break;
            }
            r.push(frame(`${c}：相同，j = ${j}。`, [L.wh, L.inc], s, j - 1, "ok"));
          }
          if (r.frames.length > LIMIT) return null;
        }
      }
      if (r.frames.length >= LIMIT) return null;
      const cc = counts(t, p);
      r.push(frame(`完成：${found.length ? `找到 ${found.length} 處，位置 ${found.join(", ")}` : "找不到"}。字元比較次數 KMP ${cc.kmp} 次（≤ 2n = ${2 * n}）、暴力法 ${cc.brute} 次（最壞 (n − m + 1)·m = ${(n - m + 1) * m}）。`, null, null, null, null, true));
      return { frames: r.frames, code };
    }

    function run(isDemo) {
      const t = inT.value.trim(), p = inP.value.trim();
      const re = /^[A-Za-z0-9]+$/;
      if (!re.test(t) || t.length > 24) { flash(inT); player.load(warn("text 請輸入 1～24 個英文字母或數字（不含空白）。"), { autoplay: false }); return; }
      if (!re.test(p) || p.length > 12) { flash(inP); player.load(warn("pattern 請輸入 1～12 個英文字母或數字（不含空白）。"), { autoplay: false }); return; }
      if (p.length > t.length) { flash(inP); player.load(warn("pattern 比 text 長，不可能出現，請縮短 pattern。"), { autoplay: false }); return; }
      const out = build(t, p);
      if (!out) { flash(inT); player.load(warn(`這組輸入的步數超過 ${LIMIT} 步，畫面會太長。請縮短 text 或 pattern（${algo === "brute" ? "暴力法最壞要 (n − m + 1)·m 步" : "KMP 最多約 2n 步"}）。`), { autoplay: false }); return; }
      player.setCode(out.code);
      if (isDemo) out.frames[0].caption = iconHTML("play") + " 按播放看示範：在 abababcabababcab 中找 ababcab。" + out.frames[0].caption;
      player.load(out.frames, { autoplay: !isDemo });
    }
    run(true);
  });
})();
