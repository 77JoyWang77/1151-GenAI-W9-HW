/* =====================================================================
   Pigeonhole Principle（鴿籠原理）主題的視覺化
   - php-guarantee : 輸入籠子數 k 與目標 r，模擬「最壞情況」（對手一直平均分配），
                     逐一放入物品，直到被迫出現一籠 r 個，得到最少個數 k(r − 1) + 1
   - php-es        : 輸入一串相異整數，逐一標上 (以它結尾的最長遞增長, 最長遞減長)，
                     標籤放進格子（籠子），說明標籤兩兩不同，最後高亮找到的單調子序列
   - 靜態圖：php-basic、php-pairs、php-odd-part、php-square、php-ramsey、php-es-tight
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/pigeonhole-principle.c 原封不動取出（.work/sync_code.py）
  const CODE_CEIL = /*CODE:ceilDiv*/[
      "int ceilDiv(int n, int k) {",
      "  return (n + k - 1) / k;",
      "}"
  ];
  const CODE_MIN = /*CODE:minGuarantee*/[
      "int minGuarantee(int k, int r) {",
      "  return k * (r - 1) + 1;",
      "}"
  ];
  const CODE_WORST = /*CODE:worstCase*/[
      "int worstCase(int k, int r, int cnt[]) {",
      "  int n = 0;",
      "  for (int i = 0; i < k; i++) cnt[i] = 0;",
      "  while (1) {",
      "    int c = n % k;                       /* 對手策略：放進目前最少的籠子 */",
      "    cnt[c]++;",
      "    n++;",
      "    if (cnt[c] == r) return n;           /* 被迫出現 r 個 */",
      "  }",
      "}"
  ];
  const CODE_ES = /*CODE:esLabels*/[
      "void esLabels(const int a[], int m, int inc[], int dec[], int pi[], int pd[]) {",
      "  for (int i = 0; i < m; i++) {",
      "    inc[i] = dec[i] = 1;",
      "    pi[i] = pd[i] = -1;",
      "    for (int j = 0; j < i; j++) {",
      "      if (a[j] < a[i] && inc[j] + 1 > inc[i]) { inc[i] = inc[j] + 1; pi[i] = j; }",
      "      if (a[j] > a[i] && dec[j] + 1 > dec[i]) { dec[i] = dec[j] + 1; pd[i] = j; }",
      "    }",
      "  }",
      "}"
  ];
  const CODE_TRACE = /*CODE:esTrace*/[
      "int esTrace(const int prev[], int end, int out[]) {",
      "  int len = 0;",
      "  for (int i = end; i != -1; i = prev[i]) len++;",
      "  int k = len;",
      "  for (int i = end; i != -1; i = prev[i]) out[--k] = i;",
      "  return len;",
      "}"
  ];

  const MINUS = "−";

  // =====================================================================
  // 動畫一：反推「最少要放幾個才保證有一籠 r 個」
  // =====================================================================
  register("php-guarantee", function (root) {
    const CODE = [...CODE_WORST, "", ...CODE_MIN, "", ...CODE_CEIL];
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
    const W = 720;
    const player = new Player(root, {
      title: "Worst Case 最壞情況反推",
      width: W, height: 330, wide: true,
      code: CODE,
      legend: [["new", "剛放進去"], ["default", "已經放的"], ["ghost", "第 r 格（目標）"], ["active", "每籠都是 r − 1 個"], ["found", "被迫湊滿 r 個"]],
    });

    function layout(k, r) {
      const W = Math.min(720, Math.max(460, k * 72 + 40));   // 籠子少時縮小畫面，手機上字才不會太小
      const gap = 8;
      const cw = Math.min(64, Math.floor((W - 40) / k) - gap);
      const step = 30;
      const ch = r * step + 14;
      const top = 92;
      const H = top + ch + 74;
      const cx = (c) => W / 2 + (c - (k - 1) / 2) * (cw + gap);
      const iy = (j) => top + ch - 7 - step / 2 - j * step;      // 第 j 個（0 起）物品的高度，由下往上疊
      return { W, cw, ch, top, H, cx, iy, rad: Math.min(12, cw / 2 - 3) };
    }

    // cnt：每籠目前個數；opt.newCage：剛放進的籠子；opt.cage：籠子的狀態
    function frame(k, r, L, cnt, n, caption, line, opt = {}) {
      const nodes = [], labels = [];
      const cageState = opt.cageState || (() => "default");
      for (let c = 0; c < k; c++) {
        nodes.push({ id: `cage-${c}`, shape: "box", w: L.cw, h: L.ch, x: L.cx(c), y: L.top + L.ch / 2,
          label: "", state: cageState(c), sub: `${cnt[c]} 個` });
      }
      for (let c = 0; c < k; c++) {
        for (let j = 0; j < cnt[c]; j++) {
          const isNew = opt.newCage === c && j === cnt[c] - 1;
          const st = j === r - 1 ? "found" : isNew ? "new" : "default";
          nodes.push({ id: `it-${c}-${j}`, shape: "circle", r: L.rad, x: L.cx(c), y: L.iy(j), label: "", state: st });
        }
        if (cnt[c] < r) nodes.push({ id: `slot-${c}`, shape: "circle", r: L.rad, x: L.cx(c), y: L.iy(r - 1), label: "", state: "ghost" });
      }
      for (let c = 0; c < k; c++) labels.push({ id: `cl-${c}`, x: L.cx(c), y: L.top - 12, text: `籠${c + 1}` });
      labels.push({ id: "head", x: 20, y: 24, anchor: "start", cls: "strong", text: `k = ${k} 個籠子，目標：某一籠 r = ${r} 個` });
      labels.push({ id: "cnt", x: 20, y: 52, anchor: "start", text: opt.status || `已放 n = ${n} 個` });
      (opt.foot || []).forEach((t, i) => labels.push({ id: "foot" + i, x: 20, y: L.H - 38 + i * 22, anchor: "start", cls: t.cls || "", text: t.text }));
      return { nodes, labels, caption, line };
    }

    function build(k, r) {
      const L = layout(k, r);
      player.resize(L.W, L.H);
      const N = k * (r - 1) + 1;
      const per = N <= 40;                       // 太多個時一輪（k 個）合成一步
      const cnt = new Array(k).fill(0);
      const rec = new Recorder();
      rec.push(frame(k, r, L, cnt, 0,
        `把自己當成「對手」：要讓某一籠湊到 ${r} 個盡量晚發生，最好的辦法是<b>每次都放進目前最少的籠子</b>（平均分配）。對手撐得越久，撐不下去的那一刻就是答案。`,
        ln("for (int i = 0; i < k; i++) cnt[i] = 0;"),
        { foot: [{ text: `每籠最多忍到 r ${MINUS} 1 = ${r - 1} 個；第 ${r} 格（虛線圈）一被放進去就失敗。` }] }));
      let n = 0;
      while (n < N - 1) {
        if (per) {
          const c = n % k;
          cnt[c]++; n++;
          const full = n === k * (r - 1);
          rec.push(frame(k, r, L, cnt, n,
            full
              ? `第 ${n} 個放進籠${c + 1}。現在<b>每一籠都剛好 ${r - 1} 個</b>：這是對手能撐到的極限，${n} = k(r ${MINUS} 1) = ${k} × ${r - 1} 個還<b>沒有</b>任何一籠到 ${r} 個，所以 ${n} 個不夠。`
              : `第 ${n} 個放進籠${c + 1}：它是目前最少的籠子之一（放之前 ${cnt[c] - 1} 個），放進去後仍然沒有籠子到 ${r} 個。`,
            [ln("int c = n % k;"), ln("cnt[c]++;")],
            { newCage: c, cageState: (x) => (full ? "active" : x === c ? "compare" : "default"),
              foot: full ? [{ text: `k(r ${MINUS} 1) = ${k} × ${r - 1} = ${n} 個：最壞情況下仍然撐住`, cls: "warn" }] : [] }));
        } else {
          for (let c = 0; c < k; c++) cnt[c]++;
          n += k;
          const round = n / k;
          const full = round === r - 1;
          rec.push(frame(k, r, L, cnt, n,
            `一次看一整輪：第 ${n - k + 1}～${n} 個平均放進 ${k} 個籠子，每籠變成 ${round} 個${full ? `。<b>每一籠都 ${r - 1} 個</b>，${n} = k(r ${MINUS} 1) 個還沒有任何一籠到 ${r} 個，這是對手的極限` : `，仍然都少於 ${r} 個`}。`,
            [ln("int c = n % k;"), ln("cnt[c]++;")],
            { cageState: () => (full ? "active" : "compare"),
              foot: full ? [{ text: `k(r ${MINUS} 1) = ${k} × ${r - 1} = ${n} 個：最壞情況下仍然撐住`, cls: "warn" }] : [] }));
        }
      }
      // 最後一個：不管放哪裡都會湊滿 r 個
      cnt[0]++; n++;
      const foot = [
        { text: `最少要 k(r ${MINUS} 1) + 1 = ${k} × ${r - 1} + 1 = ${N} 個`, cls: "ok" },
        { text: `驗算：⌈${N} / ${k}⌉ = ${Math.ceil(N / k)} = r，而 ⌈${N - 1} / ${k}⌉ = ${Math.ceil((N - 1) / k)} < r` },
      ];
      if (N === 1) foot[1] = { text: `r = 1：放 1 個，那一籠就有 1 個了` };
      rec.push(frame(k, r, L, cnt, n,
        r === 1
          ? `r = 1 時不用等：第 1 個不管放哪一籠，那一籠就有 1 個，答案 k(r ${MINUS} 1) + 1 = 1。`
          : `第 ${n} 個沒地方躲了：每一籠都已經有 ${r - 1} 個，<b>放進哪一籠都會變成 ${r} 個</b>（這裡畫成放進籠1）。所以「保證某一籠有 ${r} 個」最少要 ${N} 個；而上一步說明 ${N - 1} 個時有反例，${N} 是最小的。`,
        [ln("if (cnt[c] == r) return n;"), ln("return k * (r - 1) + 1;")],
        { newCage: 0, cageState: (x) => (x === 0 ? "found" : "active"), status: `已放 n = ${n} 個`, foot }));
      return rec.frames;
    }

    const inK = ui.input(player, { value: "5", width: 52, placeholder: "k" });
    inK.title = "籠子數 k（1～12）";
    const inR = ui.input(player, { value: "3", width: 52, placeholder: "r" });
    inR.title = "目標 r：某一籠至少 r 個（1～8）";
    function run(k, r, autoplay = true) {
      if (k === undefined) {
        k = ui.int(inK, { min: 1, max: 12 });
        r = ui.int(inR, { min: 1, max: 8 });
        if (k === null || r === null) {
          player.load([{ caption: `${iconHTML("alert")} 請輸入整數：籠子數 k 是 1～12、目標 r 是 1～8（畫面放得下的範圍）。`, line: null,
            labels: [{ id: "head", x: 20, y: 24, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
          return;
        }
      } else { inK.value = k; inR.value = r; }
      player.load(build(k, r), { autoplay });
    }
    ui.button(player, "開始放", () => run());
    const ex = (label, k, r, tip) => { const b = ui.button(player, label, () => run(k, r), "ghost"); b.title = tip; };
    ex("襪子 5 色要 3 隻同色", 5, 3, "k = 5 種顏色、r = 3");
    ex("生日 4 人同月", 12, 4, "k = 12 個月、r = 4");
    ex("和為 11 的一對", 5, 2, "1～10 分成 5 組和為 11 的配對，r = 2");
    ex("座標奇偶型態", 8, 2, "(x, y, z) 的奇偶有 2³ = 8 種，r = 2");
    const demo = build(5, 3);
    demo[0].caption = iconHTML("play") + " 按播放看示範：5 個籠子、要保證某一籠有 3 個。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 動畫二：Erdős–Szekeres 標記法
  // =====================================================================
  register("php-es", function (root) {
    const CODE = [...CODE_ES, "", ...CODE_TRACE];
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
    const W = 720;
    const MAXM = 17;
    const player = new Player(root, {
      title: "Erdős–Szekeres 單調子序列",
      width: W, height: 380, wide: true,
      code: CODE,
      legend: [["active", "目前這個數"], ["compare", "前一個（接在誰後面）"], ["new", "剛放進的格子"], ["default", "已標記"], ["ghost", "空格子"], ["found", "超過 n／找到的子序列"]],
    });

    function labelsOf(a) {
      const m = a.length, inc = [], dec = [], pi = [], pd = [];
      for (let i = 0; i < m; i++) {
        inc[i] = dec[i] = 1; pi[i] = pd[i] = -1;
        for (let j = 0; j < i; j++) {
          if (a[j] < a[i] && inc[j] + 1 > inc[i]) { inc[i] = inc[j] + 1; pi[i] = j; }
          if (a[j] > a[i] && dec[j] + 1 > dec[i]) { dec[i] = dec[j] + 1; pd[i] = j; }
        }
      }
      return { inc, dec, pi, pd };
    }
    const trace = (prev, end) => { const out = []; for (let i = end; i !== -1; i = prev[i]) out.unshift(i); return out; };

    function build(a) {
      const m = a.length;
      const n = Math.floor(Math.sqrt(m - 1));      // 最大的 n 使 n² + 1 ≤ m
      const { inc, dec, pi, pd } = labelsOf(a);
      const C = Math.max(n + 1, ...inc), R = Math.max(n + 1, ...dec);
      const W = Math.min(720, Math.max(500, m * 40 + 40));     // 數字少時縮小畫面
      const step = Math.min(40, Math.floor((W - 40) / m));
      const bx = (i) => W / 2 + (i - (m - 1) / 2) * step;
      const SY = 86;
      const cs = Math.max(24, Math.min(38, Math.floor((W - 160) / C), Math.floor(260 / R)));
      const GX = 120, GY = 196;
      const gx = (c) => GX + (c - 0.5) * cs, gy = (d) => GY + (d - 0.5) * cs;
      const H = GY + R * cs + 26;
      player.resize(W, H);

      // done：已標記到第幾個（不含）；opt：cur, prevI, prevD, hiCells, path
      function frame(done, caption, line, opt = {}) {
        const nodes = [], labels = [], pointers = [];
        const path = new Set(opt.path || []);
        for (let i = 0; i < m; i++) {
          let st = i < done ? "default" : "muted";
          if (i === opt.cur) st = "active";
          if (i === opt.prevI || i === opt.prevD) st = "compare";
          if (path.has(i)) st = "found";
          nodes.push({ id: `s-${i}`, shape: "box", w: Math.min(34, step - 4), h: 32, x: bx(i), y: SY, label: String(a[i]), state: st,
            sub: i < done ? (inc[i] > 9 || dec[i] > 9 ? `${inc[i]},${dec[i]}` : `(${inc[i]},${dec[i]})`) : "" });
        }
        if (opt.prevI >= 0) pointers.push({ id: "pi", label: "inc", target: `s-${opt.prevI}`, dir: "up", state: "default" });
        if (opt.prevD >= 0) pointers.push({ id: "pd", label: "dec", target: `s-${opt.prevD}`, dir: "up", state: "active" });
        // 格子
        const cellOf = {};
        for (let i = 0; i < done; i++) cellOf[`${inc[i]},${dec[i]}`] = i;
        for (let c = 1; c <= C; c++) {
          labels.push({ id: `gc-${c}`, x: gx(c), y: GY - 14, text: String(c), cls: c > n ? "warn" : "" });
          for (let d = 1; d <= R; d++) {
            const i = cellOf[`${c},${d}`];
            let st = i === undefined ? "ghost" : "default";
            if (i !== undefined && i === opt.cur) st = "new";
            if (i !== undefined && opt.hiCells && (c > n || d > n)) st = "found";
            if (i !== undefined && path.has(i)) st = "found";
            nodes.push({ id: `g-${c}-${d}`, shape: "box", w: cs - 4, h: cs - 4, x: gx(c), y: gy(d), label: i === undefined ? "" : String(a[i]), state: st });
          }
        }
        for (let d = 1; d <= R; d++) labels.push({ id: `gr-${d}`, x: GX - 12, y: gy(d), text: String(d), cls: d > n ? "warn" : "", anchor: "end" });
        labels.push({ id: "gx", x: GX, y: GY - 36, anchor: "start", text: "→ 以它結尾的最長遞增長 inc" });
        labels.push({ id: "gy1", x: 20, y: GY + 4, anchor: "start", text: "↓ 遞減長" });
        labels.push({ id: "gy2", x: 20, y: GY + 24, anchor: "start", text: "dec" });
        labels.push({ id: "head", x: 20, y: 22, anchor: "start", cls: "strong",
          text: `m = ${m} 個數 ≥ n² + 1 = ${n * n + 1}（n = ${n}）→ 保證長度 ${n + 1}` });
        return { nodes, labels, pointers, caption, line };
      }

      const rec = new Recorder();
      rec.push(frame(0,
        `共 ${m} 個相異的數。最大的 n 使 n² + 1 ≤ ${m} 是 n = ${n}，所以定理保證有長度 <b>${n + 1}</b> 的遞增或遞減子序列。做法：替每個數貼標籤 (inc, dec)，再把標籤當成格子（籠子）。紅色編號是超過 n 的長度。`,
        ln("for (int i = 0; i < m; i++) {")));
      for (let i = 0; i < m; i++) {
        const smaller = [], larger = [];
        for (let j = 0; j < i; j++) (a[j] < a[i] ? smaller : larger).push(j);
        const sI = smaller.length
          ? `前面比 ${a[i]} 小的 ${smaller.map((j) => a[j]).join("、")} 中，inc 最大的是 ${a[pi[i]]}（inc = ${inc[pi[i]]}），接在它後面得 inc = ${inc[i]}`
          : `前面沒有比 ${a[i]} 小的，inc = 1`;
        const sD = larger.length
          ? `比 ${a[i]} 大的 ${larger.map((j) => a[j]).join("、")} 中 dec 最大的是 ${a[pd[i]]}（dec = ${dec[pd[i]]}），得 dec = ${dec[i]}`
          : `前面沒有比 ${a[i]} 大的，dec = 1`;
        const why = i === 0 ? "第一個數只有自己，標籤 (1,1)。"
          : `${esc(sI)}；${esc(sD)}。標籤 (${inc[i]},${dec[i]}) 這格原本是空的：對任何前面的 a[j]，a[j] &lt; ${a[i]} 就有 inc 比它大，a[j] &gt; ${a[i]} 就有 dec 比它大，所以<b>不會和前面任何標籤相同</b>。`;
        rec.push(frame(i + 1, `a[${i}] = ${a[i]}：${why}`,
          [ln("inc[i] = dec[i] = 1;"), ln("if (a[j] < a[i]"), ln("if (a[j] > a[i]")],
          { cur: i, prevI: pi[i], prevD: pd[i] }));
      }
      const maxInc = Math.max(...inc), maxDec = Math.max(...dec);
      const over = [];
      for (let i = 0; i < m; i++) if (inc[i] > n || dec[i] > n) over.push(i);
      const tight = m === (n + 1) * (n + 1) && Math.max(maxInc, maxDec) === n + 1
        ? `另外，這裡有 ${n + 1}² = ${m} 個數，最長單調卻只有 ${n + 1}、沒有長度 ${n + 2}：所以要保證長度 ${n + 2}，${n + 1}² 個不夠，一定要 ${n + 1}² + 1 = ${m + 1} 個，n² + 1 不能再少。` : "";
      rec.push(frame(m,
        `${m} 個標籤兩兩不同，每個數佔一個格子。如果 inc、dec 都 ≤ n = ${n}，只有 n × n = ${n * n} 個格子，但有 ${m} &gt; ${n * n} 個數，鴿籠原理說一定有兩個擠在同一格，矛盾。所以至少一個標籤的某個座標 ≥ n + 1 = ${n + 1}（綠色：${over.map((i) => a[i]).join("、")}）。${tight}`,
        null, { hiCells: true }));
      const useInc = maxInc >= maxDec;
      const end = (useInc ? inc : dec).indexOf(useInc ? maxInc : maxDec);
      const path = trace(useInc ? pi : pd, end);
      rec.push(frame(m,
        `從 ${(useInc ? "inc" : "dec")} 最大的 ${a[end]} 沿著「接在誰後面」往回走，取出最長的${useInc ? "遞增" : "遞減"}子序列：<b>${path.map((i) => a[i]).join(", ")}</b>，長度 ${path.length}${path.length > n + 1 ? `，比保證的 ${n + 1} 還長` : path.length === n + 1 ? `，剛好是保證的 ${n + 1}` : ""}。`,
        ln("for (int i = end; i != -1; i = prev[i]) out[--k] = i;"), { path }));
      return rec.frames;
    }

    const inp = ui.input(player, { value: "5 2 8 6 3 9 1 7 4 10", width: 230, placeholder: "相異整數，以空白分隔" });
    inp.title = `2～${MAXM} 個相異整數（-99～999），以空白或逗號分隔`;
    function fail(msg) {
      inp.classList.add("is-error");
      setTimeout(() => inp.classList.remove("is-error"), 700);
      player.load([{ caption: `${iconHTML("alert")} ${msg}`, line: null,
        labels: [{ id: "head", x: 20, y: 22, anchor: "start", cls: "warn", text: "輸入不正確" }] }], { autoplay: false });
    }
    function run(text, autoplay = true) {
      if (text !== undefined) inp.value = text;
      const parts = inp.value.trim().split(/[\s,，]+/).filter((s) => s !== "");
      if (parts.length < 2 || parts.length > MAXM) return fail(`請輸入 2～${MAXM} 個整數（目前 ${parts.length} 個）。超過 ${MAXM} 個畫面放不下。`);
      const a = parts.map(Number);
      const bad = parts.find((s, i) => !/^-?\d+$/.test(s) || a[i] < -99 || a[i] > 999);
      if (bad !== undefined) return fail(`「${esc(bad)}」不是 -99～999 的整數。`);
      const dup = a.find((x, i) => a.indexOf(x) !== i);
      if (dup !== undefined) return fail(`${dup} 出現了兩次。定理要求數字<b>兩兩相異</b>（有相同的數時「遞增」「遞減」都不能接，標籤可能相同）。`);
      player.load(build(a), { autoplay });
    }
    ui.button(player, "標記", () => run());
    const ex = (label, s, tip) => { const b = ui.button(player, label, () => run(s), "ghost"); b.title = tip; };
    ex("最緊的 9 個", "3 2 1 6 5 4 9 8 7", "3² = 9 個數，最長單調只有 3");
    ex("17 個數", "4 3 2 1 8 7 6 5 12 11 10 9 16 15 14 13 17", "4² + 1 = 17，保證長度 5");
    ex("5 個數", "2 4 1 5 3", "2² + 1 = 5，保證長度 3");
    ex("遞增", "1 2 3 4 5 6", "完全遞增：標籤 (1,1)、(2,1)…");
    const demo = build([5, 2, 8, 6, 3, 9, 1, 7, 4, 10]);
    demo[0].caption = iconHTML("play") + " 按播放看示範。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  // 圖：5 隻鴿子、4 個籠子
  figure("php-basic", () => {
    const nodes = [], labels = [];
    const xs = [110, 250, 390, 530];
    const put = [[1, 5], [2], [3], [4]];
    xs.forEach((x, c) => {
      nodes.push({ id: "c" + c, shape: "box", w: 110, h: 80, x, y: 110, label: "", state: c === 0 ? "found" : "default", sub: `籠 ${c + 1}` });
    });
    xs.forEach((x, c) => put[c].forEach((p, j) => {
      const off = put[c].length === 2 ? (j ? 22 : -22) : 0;
      nodes.push({ id: "p" + p, shape: "circle", r: 17, x: x + off, y: 110, label: String(p), state: c === 0 ? "found" : "compare" });
    }));
    labels.push({ id: "t", x: 320, y: 30, cls: "strong", text: "5 隻鴿子 → 4 個籠子" });
    labels.push({ id: "b", x: 320, y: 196, text: "不管怎麼放，至少一籠有 ⌈5/4⌉ = 2 隻（綠色）" });
    return { width: 640, height: 220, nodes, labels };
  });

  // 圖：1～10 依「和為 11」分成 5 組；最壞情況各拿一個
  figure("php-pairs", () => {
    const nodes = [], labels = [];
    const pairs = [[1, 10], [2, 9], [3, 8], [4, 7], [5, 6]];
    const pick = new Set([1, 2, 3, 4, 5]);
    pairs.forEach(([a, b], c) => {
      const x = 80 + c * 120;
      nodes.push({ id: "g" + c, shape: "box", w: 100, h: 60, x, y: 100, label: "", state: c === 4 ? "found" : "default", sub: `和 = 11` });
      [a, b].forEach((v, j) => {
        let st = pick.has(v) ? "active" : "muted";
        if (v === 6) st = "found";
        if (c === 4) st = "found";
        nodes.push({ id: "n" + v, shape: "circle", r: 16, x: x + (j ? 22 : -22), y: 100, label: String(v), state: st });
      });
    });
    labels.push({ id: "t", x: 320, y: 30, cls: "strong", text: "5 個籠子：{1,10} {2,9} {3,8} {4,7} {5,6}" });
    labels.push({ id: "b1", x: 320, y: 172, text: "最壞情況：先拿 1, 2, 3, 4, 5（橘色），5 個數、0 對" });
    labels.push({ id: "b2", x: 320, y: 196, cls: "ok", text: "第 6 個（例如 6）一定落進已經有人的籠子 → 湊成一對" });
    return { width: 640, height: 220, nodes, labels };
  });

  // 圖：1～12 依奇數部分分成 6 條鏈
  figure("php-odd-part", () => {
    const nodes = [], labels = [], edges = [];
    const chains = [[1, 2, 4, 8], [3, 6, 12], [5, 10], [7], [9], [11]];
    const pick = new Set([6, 7, 8, 9, 10, 11, 12]);
    chains.forEach((ch, r) => {
      const y = 46 + r * 40;
      labels.push({ id: "m" + r, x: 120, y, anchor: "end", text: `奇數部分 ${ch[0]}：` });
      ch.forEach((v, j) => {
        const st = v === 6 || v === 12 ? "found" : pick.has(v) ? "active" : "muted";
        nodes.push({ id: "v" + v, shape: "box", w: 44, h: 30, x: 160 + j * 70, y, label: String(v), state: st });
        if (j) edges.push({ from: "v" + ch[j - 1], to: "v" + v, directed: true, state: v === 12 ? "found" : "default" });
      });
    });
    labels.push({ id: "r1", x: 450, y: 70, anchor: "start", text: "每條鏈 = 一個籠子" });
    labels.push({ id: "r2", x: 450, y: 94, anchor: "start", text: "鏈上後一個是前一個的 2 倍" });
    labels.push({ id: "r3", x: 450, y: 130, anchor: "start", text: "選 7 個（橘色、綠色）" });
    labels.push({ id: "r4", x: 450, y: 154, anchor: "start", text: "放進 6 條鏈" });
    labels.push({ id: "r5", x: 450, y: 190, anchor: "start", cls: "ok", text: "6 和 12 同一條：6 | 12" });
    return { width: 640, height: 280, nodes, labels, edges };
  });

  // 圖：邊長 2 的正方形切成 4 塊，放 5 點
  figure("php-square", () => {
    const nodes = [], labels = [];
    const S = 100, X0 = 70, Y0 = 30;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      nodes.push({ id: `q${r}${c}`, shape: "box", w: S - 4, h: S - 4, x: X0 + c * S + S / 2, y: Y0 + r * S + S / 2, label: "",
        state: r === 0 && c === 1 ? "found" : "default" });
    }
    const pts = [[0.4, 0.5], [1.25, 0.3], [1.75, 0.8], [0.6, 1.6], [1.5, 1.4]];
    pts.forEach(([x, y], i) => nodes.push({ id: "pt" + i, shape: "circle", r: 9, x: X0 + x * S, y: Y0 + y * S, label: "",
      state: i === 1 || i === 2 ? "found" : "compare" }));
    labels.push({ id: "t1", x: 300, y: 60, anchor: "start", cls: "strong", text: "邊長 2 → 切成 4 個 1 × 1" });
    labels.push({ id: "t2", x: 300, y: 92, anchor: "start", text: "5 個點放進 4 塊：必有一塊 2 個點" });
    labels.push({ id: "t3", x: 300, y: 120, anchor: "start", text: "同一塊內最遠是對角線 √2" });
    labels.push({ id: "t4", x: 300, y: 156, anchor: "start", cls: "ok", text: "綠色兩點距離 ≤ √2" });
    labels.push({ id: "t5", x: 300, y: 192, anchor: "start", text: "（點在分界線上時，任選一塊放）" });
    return { width: 640, height: 240, nodes, labels };
  });

  // 圖：(a) K5 五邊形反例 (b) 固定 A，5 條邊至少 3 條同色
  figure("php-ramsey", () => {
    const nodes = [], labels = [], edges = [];
    const R = 70, CX = 150, CY = 130;
    const pos = (i, cx, cy) => [cx + R * Math.sin((2 * Math.PI * i) / 5), cy - R * Math.cos((2 * Math.PI * i) / 5)];
    for (let i = 0; i < 5; i++) {
      const [x, y] = pos(i, CX, CY);
      nodes.push({ id: "a" + i, shape: "circle", r: 15, x, y, label: String(i + 1), state: "default" });
    }
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const adj = j - i === 1 || j - i === 4;
      edges.push({ from: "a" + i, to: "a" + j, tone: adj ? "g5" : "g2", dashed: !adj }); // 邊的兩種顏色是分類（認識／陌生），用分組色
    }
    labels.push({ id: "ta", x: CX, y: 24, cls: "strong", text: "(a) 5 人：沒有同色三角形" });
    // (b)
    const AX = 420, AY = 120;
    nodes.push({ id: "A", shape: "circle", r: 17, x: AX, y: AY, label: "A", state: "active" });
    const others = [["X", 550, 50], ["Y", 630, 110], ["Z", 550, 170], ["U", 340, 200], ["V", 450, 215]];
    others.forEach(([t, x, y], i) => {
      nodes.push({ id: "b" + t, shape: "circle", r: 15, x, y, label: t, state: i < 3 ? "compare" : "default" });
      edges.push({ from: "A", to: "b" + t, tone: i < 3 ? "g5" : "g2", dashed: i >= 3 });
    });
    edges.push({ from: "bX", to: "bY", state: "muted", dashed: true });
    edges.push({ from: "bY", to: "bZ", state: "muted", dashed: true });
    edges.push({ from: "bX", to: "bZ", state: "muted", dashed: true });
    labels.push({ id: "tb", x: 480, y: 22, cls: "strong", text: "(b) 6 人：固定 A" });
    labels.push({ id: "tb2", x: 615, y: 205, text: "X、Y、Z 同色" });
    labels.push({ id: "lg", x: 320, y: 252, text: "實線靛 = 認識，虛線粉紅 = 陌生；⌈5/2⌉ = 3 條同色" });
    return { width: 680, height: 270, nodes, labels, edges };
  });

  // 圖：n² 個數沒有長度 n + 1 的單調子序列（n = 3）
  figure("php-es-tight", () => {
    const nodes = [], labels = [];
    const a = [3, 2, 1, 6, 5, 4, 9, 8, 7];
    const inc = [1, 1, 1, 2, 2, 2, 3, 3, 3], dec = [1, 2, 3, 1, 2, 3, 1, 2, 3];
    a.forEach((v, i) => {
      const blk = Math.floor(i / 3);
      nodes.push({ id: "e" + i, shape: "box", w: 44, h: 34, x: 70 + i * 56 + blk * 24, y: 90, label: String(v),
        tone: ["g1", "g2", "g3"][blk], state: "default", sub: `(${inc[i]},${dec[i]})` });
    });
    labels.push({ id: "t", x: 340, y: 30, cls: "strong", text: "3 段，段內遞減、段與段之間遞增" });
    labels.push({ id: "b1", x: 340, y: 150, text: "遞增最多每段取 1 個 → 長 3；遞減只能在同一段 → 長 3" });
    labels.push({ id: "b2", x: 340, y: 176, text: "9 個標籤剛好填滿 3 × 3 格，再多 1 個就放不下" });
    return { width: 680, height: 200, nodes, labels };
  });
})();
