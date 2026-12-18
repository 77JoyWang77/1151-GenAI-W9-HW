/* =====================================================================
   Disk Scheduling（磁碟排程）主題的圖與動畫
   - disk-scheduling-sim : 輸入起點、方向、磁柱範圍與請求序列，切換 FCFS／SSTF／SCAN／
                           C-SCAN／LOOK／C-LOOK，在磁柱數線下方逐步畫出磁頭軌跡、累計移動量；
                           「全部比較」列出六種演算法的總移動距離；回程（C-SCAN、C-LOOK）是否計入可切換
   - 靜態圖：磁碟結構、存取時間組成、四種掃描軌跡、SSD 的異地更新與 GC
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/disk-scheduling.c 原封不動取出（.work/build_js.py 產生）
  // <codes>
  const CODES = {
    "fcfs": [
      "/* FCFS：照到達順序服務，不管遠近 */",
      "int fcfs(int head, const int req[], int n, int order[]) {",
      "  Arm arm = { head, 0 };",
      "  for (int i = 0; i < n; i++) {",
      "    moveTo(&arm, req[i]);                /* 佇列裡的下一個 */",
      "    order[i] = req[i];",
      "  }",
      "  return arm.total;",
      "}"
    ],
    "sstf": [
      "/* SSTF：每次挑離磁頭最近的請求；距離平手時挑沿目前方向的 */",
      "int sstf(int head, int up, const int req[], int n, int order[]) {",
      "  Arm arm = { head, 0 };",
      "  int done[MAXQ] = { 0 };",
      "  for (int k = 0; k < n; k++) {",
      "    int best = -1;",
      "    for (int i = 0; i < n; i++) {",
      "      if (done[i]) continue;",
      "      if (best < 0) { best = i; continue; }",
      "      int d = abs(req[i] - arm.pos), bd = abs(req[best] - arm.pos);",
      "      if (d < bd || (d == bd && (up ? req[i] > req[best] : req[i] < req[best])))",
      "        best = i;                        /* 更近，或一樣近但在前進方向上 */",
      "    }",
      "    done[best] = 1;",
      "    if (req[best] != arm.pos) up = req[best] > arm.pos;   /* 記下這次往哪走 */",
      "    moveTo(&arm, req[best]);",
      "    order[k] = req[best];",
      "  }",
      "  return arm.total;",
      "}"
    ],
    "scan": [
      "/* SCAN（電梯）：沿目前方向服務到磁碟盡頭，再反向；maxCyl 是最大磁柱編號 */",
      "int scan(int head, int up, int maxCyl, const int req[], int n, int order[]) {",
      "  int s[MAXQ], k = 0;",
      "  Arm arm = { head, 0 };",
      "  sortedCopy(req, n, s);",
      "  if (up) {",
      "    int m = splitAt(s, n, head);         /* s[m..] 在前方 */",
      "    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    if (m > 0) moveTo(&arm, maxCyl);     /* 背後還有請求：先走到盡頭 */",
      "    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "  } else {",
      "    int m = splitAt(s, n, head + 1);     /* s[..m-1] 在前方（<= head） */",
      "    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    if (m < n) moveTo(&arm, 0);          /* 背後還有請求：先走到磁柱 0 */",
      "    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "  }",
      "  return arm.total;",
      "}"
    ],
    "look": [
      "/* LOOK：和 SCAN 一樣來回掃，但只走到最遠的請求就回頭 */",
      "int look(int head, int up, const int req[], int n, int order[]) {",
      "  int s[MAXQ], k = 0;",
      "  Arm arm = { head, 0 };",
      "  sortedCopy(req, n, s);",
      "  if (up) {",
      "    int m = splitAt(s, n, head);",
      "    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }   /* 直接回頭 */",
      "  } else {",
      "    int m = splitAt(s, n, head + 1);",
      "    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }        /* 直接回頭 */",
      "  }",
      "  return arm.total;",
      "}"
    ],
    "cscan": [
      "/* C-SCAN：只在一個方向服務；到盡頭後跳回另一端，繼續同方向",
      "   countJump = 1：回程算進移動距離；0：不算 */",
      "int cscan(int head, int up, int maxCyl, const int req[], int n, int order[], int countJump) {",
      "  int s[MAXQ], k = 0;",
      "  Arm arm = { head, 0 };",
      "  sortedCopy(req, n, s);",
      "  if (up) {",
      "    int m = splitAt(s, n, head);",
      "    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    if (m > 0) {",
      "      moveTo(&arm, maxCyl);              /* 走到盡頭 */",
      "      if (countJump) moveTo(&arm, 0);    /* 回程：一路回到磁柱 0，途中不服務 */",
      "      else arm.pos = 0;",
      "      for (int i = 0; i < m; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }       /* 繼續往大 */",
      "    }",
      "  } else {",
      "    int m = splitAt(s, n, head + 1);",
      "    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    if (m < n) {",
      "      moveTo(&arm, 0);",
      "      if (countJump) moveTo(&arm, maxCyl);",
      "      else arm.pos = maxCyl;",
      "      for (int i = n - 1; i >= m; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }  /* 繼續往小 */",
      "    }",
      "  }",
      "  return arm.total;",
      "}"
    ],
    "clook": [
      "/* C-LOOK：C-SCAN 不走到盡頭的版本；服務完前方最遠的請求，直接跳到另一側最遠的請求 */",
      "int clook(int head, int up, const int req[], int n, int order[], int countJump) {",
      "  int s[MAXQ], k = 0;",
      "  Arm arm = { head, 0 };",
      "  sortedCopy(req, n, s);",
      "  if (up) {",
      "    int m = splitAt(s, n, head);",
      "    for (int i = m; i < n; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    if (m > 0) {",
      "      if (countJump) moveTo(&arm, s[0]); /* 回程：跳到最小的請求 */",
      "      else arm.pos = s[0];",
      "      for (int i = 0; i < m; i++) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    }",
      "  } else {",
      "    int m = splitAt(s, n, head + 1);",
      "    for (int i = m - 1; i >= 0; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    if (m < n) {",
      "      if (countJump) moveTo(&arm, s[n - 1]);",
      "      else arm.pos = s[n - 1];",
      "      for (int i = n - 1; i >= m; i--) { moveTo(&arm, s[i]); order[k++] = s[i]; }",
      "    }",
      "  }",
      "  return arm.total;",
      "}"
    ]
  };
  // </codes>

  const NAME = { fcfs: "FCFS", sstf: "SSTF", scan: "SCAN", cscan: "C-SCAN", look: "LOOK", clook: "C-LOOK" };
  const ORDER = ["fcfs", "sstf", "scan", "cscan", "look", "clook"];

  // 行號用內容找：nth(alg, s, k) = 第 k 個包含 s 的行；exact 用 trim 後完全相同比對
  const nth = (alg, s, k = 1) => {
    let c = 0;
    const code = CODES[alg] || [];
    for (let i = 0; i < code.length; i++) if (code[i].includes(s) && ++c === k) return i + 1;
    return null;
  };
  const exact = (alg, s) => {
    const i = (CODES[alg] || []).findIndex((l) => l.trim() === s);
    return i < 0 ? null : i + 1;
  };

  // 各演算法、各方向對應的程式碼行
  function linesOf(alg, up) {
    const L = (s, k) => nth(alg, s, k);
    const fwd = "for (int i = m; i < n; i++)", back = "for (int i = m - 1; i >= 0; i--)";
    if (alg === "fcfs") return { init: L("Arm arm"), serve: L("moveTo(&arm, req[i]);") };
    if (alg === "sstf") return { init: L("Arm arm"), serve: [L("best = i;"), L("moveTo(&arm, req[best]);")] };
    const init = up ? L("int m = splitAt(s, n, head);") : L("int m = splitAt(s, n, head + 1);");
    if (alg === "scan") return up
      ? { init, pass1: L(fwd, 1), end: L("if (m > 0) moveTo(&arm, maxCyl);"), pass2: L(back, 1) }
      : { init, pass1: L(back, 2), end: L("if (m < n) moveTo(&arm, 0);"), pass2: L(fwd, 2) };
    if (alg === "look") return up
      ? { init, pass1: L(fwd, 1), pass2: L(back, 1) }
      : { init, pass1: L(back, 2), pass2: L(fwd, 2) };
    if (alg === "cscan") return up
      ? { init, pass1: L(fwd), end: L("/* 走到盡頭 */"), jumpC: L("if (countJump) moveTo(&arm, 0);"), jumpN: L("else arm.pos = 0;"), pass2: L("for (int i = 0; i < m; i++)") }
      : { init, pass1: L(back), end: exact(alg, "moveTo(&arm, 0);"), jumpC: L("if (countJump) moveTo(&arm, maxCyl);"), jumpN: L("else arm.pos = maxCyl;"), pass2: L("for (int i = n - 1; i >= m; i--)") };
    // clook
    return up
      ? { init, pass1: L(fwd), jumpC: L("if (countJump) moveTo(&arm, s[0]);"), jumpN: L("else arm.pos = s[0];"), pass2: L("for (int i = 0; i < m; i++)") }
      : { init, pass1: L(back), jumpC: L("if (countJump) moveTo(&arm, s[n - 1]);"), jumpN: L("else arm.pos = s[n - 1];"), pass2: L("for (int i = n - 1; i >= m; i--)") };
  }

  /* ---------- 模擬：和 .c 的六個函式同一套規則 ----------
     回傳 events：{ kind: "serve"|"end"|"jump", to, dist, counted, idx(請求在佇列中的位置), pass, info } */
  function simulate(alg, head, up, maxCyl, req, countJump) {
    const ev = [];
    let pos = head, total = 0;
    const served = req.map(() => false);
    const serve = (idx, pass, info) => {
      const d = Math.abs(req[idx] - pos);
      total += d; pos = req[idx]; served[idx] = true;
      ev.push({ kind: "serve", to: pos, dist: d, counted: true, idx, pass, info, total });
    };
    const move = (kind, to, counted) => {
      const d = Math.abs(to - pos);
      if (counted) total += d;
      pos = to;
      ev.push({ kind, to, dist: d, counted, total });
    };
    // 依磁柱排序的索引；同磁柱依到達順序（穩定排序，和插入排序一致）
    const idxs = req.map((_, i) => i).sort((a, b) => req[a] - req[b] || a - b);
    if (alg === "fcfs") { req.forEach((_, i) => serve(i, 1)); return { ev, total }; }
    if (alg === "sstf") {
      let dir = up;
      for (let k = 0; k < req.length; k++) {
        let best = -1;
        const cand = [];
        for (let i = 0; i < req.length; i++) {
          if (served[i]) continue;
          cand.push(i);
          if (best < 0) { best = i; continue; }
          const d = Math.abs(req[i] - pos), bd = Math.abs(req[best] - pos);
          if (d < bd || (d === bd && (dir ? req[i] > req[best] : req[i] < req[best]))) best = i;
        }
        const bd = Math.abs(req[best] - pos);
        const tie = cand.some((i) => i !== best && Math.abs(req[i] - pos) === bd && req[i] !== req[best]);
        const info = { cand: cand.map((i) => [req[i], Math.abs(req[i] - pos)]), tie, dir };
        if (req[best] !== pos) dir = req[best] > pos;
        serve(best, 1, info);
      }
      return { ev, total };
    }
    const ahead = up ? idxs.filter((i) => req[i] >= head) : idxs.filter((i) => req[i] <= head).reverse();
    const behind = up ? idxs.filter((i) => req[i] < head) : idxs.filter((i) => req[i] > head);
    ahead.forEach((i) => serve(i, 1));
    if (!behind.length) return { ev, total };
    const back = up ? behind.slice().reverse() : behind;      // 回頭後：往大的回頭是由大到小，往小的回頭是由小到大
    if (alg === "scan") { move("end", up ? maxCyl : 0, true); back.forEach((i) => serve(i, 2)); }
    else if (alg === "look") back.forEach((i) => serve(i, 2));
    else if (alg === "cscan") {
      move("end", up ? maxCyl : 0, true);
      move("jump", up ? 0 : maxCyl, countJump);
      (up ? behind : behind.slice().reverse()).forEach((i) => serve(i, 2));
    } else { // clook
      const first = up ? behind[0] : behind[behind.length - 1];
      move("jump", req[first], countJump);
      (up ? behind : behind.slice().reverse()).forEach((i) => serve(i, 2));
    }
    return { ev, total };
  }

  const errFrame = (msg) => ({ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null });
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
  const dirText = (up) => (up ? "往大（磁柱編號變大）" : "往小（磁柱編號變小）");

  /* =================================================================
     動畫：disk-scheduling-sim
     ================================================================= */
  register("disk-scheduling-sim", function (root) {
    const W = 720, AX0 = 128, AX1 = 592, AY = 112, TY0 = 176, RH = 26;   // 數線左右各留約 120px 給軌跡旁的文字
    const player = new Player(root, {
      title: "Disk Scheduling 磁頭軌跡模擬",
      width: W, height: 420, code: [], wide: true,
      legend: [["compare", "這一步的目標"], ["found", "已服務"], ["active", "走到盡頭／跳回"], ["default", "等待中"]],
    });

    let alg = "scan", up = true, countJump = true;

    function layoutH(rows) { return TY0 + rows * RH + 18; }

    // st：{ head, up, maxCyl, req, ev, cur(已完成的事件數) }
    function frameTrack(st, caption, line) {
      const { head, maxCyl, req, ev, cur } = st;
      const X = (c) => AX0 + (maxCyl ? (c / maxCyl) * (AX1 - AX0) : 0);
      const nodes = [], edges = [], labels = [];
      const total = cur > 0 ? ev[cur - 1].total : 0;
      const pos = cur > 0 ? ev[cur - 1].to : head;
      labels.push({ id: "ti", x: 12, y: 16, anchor: "start", cls: "title", text: `${NAME[alg]} · 起點 ${head} · ${st.up ? "往大" : "往小"} · 磁柱 0–${maxCyl}${alg === "cscan" || alg === "clook" ? (countJump ? " · 回程計入" : " · 回程不計") : ""}` });
      labels.push({ id: "tot", x: W - 12, y: 16, anchor: "end", cls: "strong", text: `累計移動 ${total}` });
      // 佇列（到達順序）
      labels.push({ id: "ql", x: 12, y: 52, anchor: "start", text: "佇列" });
      const servedAt = {};
      ev.forEach((e, k) => { if (e.kind === "serve") servedAt[e.idx] = k; });
      const target = cur > 0 ? ev[cur - 1] : null;   // 這一步剛完成的事件
      req.forEach((c, i) => {
        const k = servedAt[i];
        const state = target && target.kind === "serve" && target.idx === i ? "compare" : k < cur ? "found" : "default";
        nodes.push({ id: "q" + i, label: String(c), shape: "box", x: 72 + i * 42, y: 52, w: 38, h: 28, state });
      });
      // 數線
      nodes.push({ id: "ax0", label: "", shape: "box", x: AX0, y: AY, w: 3, h: 14, state: "muted" });
      nodes.push({ id: "ax1", label: "", shape: "box", x: AX1, y: AY, w: 3, h: 14, state: "muted" });
      edges.push({ from: "ax0", to: "ax1", state: "muted" });
      labels.push({ id: "a0", x: AX0, y: AY + 20, text: "0" });
      labels.push({ id: "a1", x: AX1, y: AY + 20, text: String(maxCyl) });
      req.forEach((c, i) => {
        const k = servedAt[i];
        const state = target && target.kind === "serve" && target.idx === i ? "compare" : k < cur ? "found" : "default";
        nodes.push({ id: "m" + i, label: "", shape: "circle", r: 6, x: X(c), y: AY, state });
      });
      // 磁頭（在數線上移動）
      nodes.push({ id: "hd", label: "", shape: "box", x: X(pos), y: AY, w: 10, h: 24, state: "active" });
      const hx = X(pos);
      labels.push({ id: "hdl", x: Math.min(Math.max(hx, 60), W - 60), y: AY - 24, text: `磁頭 ${pos}`, cls: "ok" });
      // 軌跡
      labels.push({ id: "tl", x: 12, y: TY0 - 16, anchor: "start", cls: "title", text: "磁頭軌跡（往下是時間）" });
      nodes.push({ id: "d0", label: "", shape: "circle", r: 6, x: X(head), y: TY0, state: "active" });
      // 文字放在沒有連線的一側：前後兩點都在右邊（或重合）時放左邊；一左一右時放連線較陡的一側；其餘放右邊
      const px = (k) => (k === 0 ? X(head) : X(ev[k - 1].to));
      const lab = (id, k, y, text, cls) => {
        const x = px(k), nb = [];
        if (k > 0) nb.push(px(k - 1));
        if (k < cur) nb.push(px(k + 1));
        let left = nb.length > 0 && nb.every((v) => v >= x) && nb.some((v) => v > x);
        if (nb.length === 2 && (nb[0] - x) * (nb[1] - x) < 0) {
          // 一左一右：放在水平距離較近（連線較陡、較不擋字）的那一側
          const l = nb.find((v) => v < x), r = nb.find((v) => v > x);
          left = x - l < r - x;
        }
        labels.push({ id, x: left ? x - 12 : x + 12, y, text, cls, anchor: left ? "end" : "start" });
      };
      lab("dl0", 0, TY0, `起點 ${head}`);
      for (let k = 0; k < cur; k++) {
        const e = ev[k], y = TY0 + (k + 1) * RH, x = X(e.to);
        const isLast = k === cur - 1;
        let state = e.kind === "serve" ? (isLast ? "compare" : "found") : "active";
        nodes.push({ id: "d" + (k + 1), label: "", shape: "circle", r: 6, x, y, state });
        const es = e.kind === "jump" ? (e.counted ? "active" : "muted") : e.kind === "end" ? "active" : "visited";
        edges.push({ from: "d" + k, to: "d" + (k + 1), state: es, dashed: e.kind === "jump", directed: false });
        let t;
        if (e.kind === "serve") t = `${e.to}（+${e.dist}）`;
        else if (e.kind === "end") t = `盡頭 ${e.to}（+${e.dist}）`;
        else t = e.counted ? `跳回 ${e.to}（+${e.dist}）` : `跳回 ${e.to}（不計）`;
        lab("dl" + (k + 1), k + 1, y, t, e.kind === "serve" ? "" : "warn");
      }
      return { nodes, edges, labels, caption, line };
    }

    function run(head, up0, maxCyl, req) {
      const { ev, total } = simulate(alg, head, up0, maxCyl, req, countJump);
      const L = linesOf(alg, up0);
      const r = new Recorder();
      const st = { head, up: up0, maxCyl, req, ev, cur: 0 };
      const push = (cur, cap, line) => r.push(frameTrack(Object.assign({}, st, { cur }), cap, line));
      const sorted = req.slice().sort((a, b) => a - b);
      const below = sorted.filter((c) => c < head), above = sorted.filter((c) => c > head), at = sorted.filter((c) => c === head);
      const split = `${below.length ? below.join(", ") : "（無）"} ｜ 磁頭 ${head}${at.length ? "（" + at.join(", ") + " 就在磁頭上）" : ""} ｜ ${above.length ? above.join(", ") : "（無）"}`;
      const intro = {
        fcfs: "照到達順序服務，不排序。",
        sstf: "每次挑離磁頭最近的請求（距離平手時挑沿目前方向的）。",
        scan: `先沿${up0 ? "往大" : "往小"}方向服務，背後還有請求時要走到盡頭 ${up0 ? maxCyl : 0} 才回頭。`,
        look: `先沿${up0 ? "往大" : "往小"}方向服務，走到前方最遠的請求就回頭，不必走到盡頭。`,
        cscan: `只在${up0 ? "往大" : "往小"}方向服務；走到盡頭 ${up0 ? maxCyl : 0} 後直接回到另一端 ${up0 ? 0 : maxCyl}，再繼續同方向服務。回程${countJump ? "計入" : "不計入"}移動距離。`,
        clook: `只在${up0 ? "往大" : "往小"}方向服務；前方最遠的請求服務完，直接跳到另一側最遠的請求，再繼續同方向。回程${countJump ? "計入" : "不計入"}移動距離。`,
      }[alg];
      push(0, `<b>${NAME[alg]}</b>：磁頭在 ${head}，方向${dirText(up0)}，${req.length} 個請求。依磁柱排序：${split}。${intro}`, L.init);
      ev.forEach((e, k) => {
        const from = k ? ev[k - 1].to : head;
        let cap, line;
        if (e.kind === "serve") {
          const mv = `從 ${from} 移到 ${e.to}，移動 |${from} − ${e.to}| = ${e.dist}，累計 ${e.total}。`;
          if (alg === "fcfs") { cap = `佇列裡第 ${e.idx + 1} 個到達的是 ${e.to}，FCFS 不管遠近直接去：${mv}`; line = L.serve; }
          else if (alg === "sstf") {
            const list = e.info.cand.map(([c, d]) => `${c}（${d}）`).join("、");
            const tie = e.info.tie ? `有距離一樣近的請求，挑沿目前方向（${e.info.dir ? "往大" : "往小"}）的那個。` : "";
            cap = `尚未服務的請求與距離：${list}。最近的是 <b>${e.to}</b>。${tie}${mv}`; line = L.serve;
          } else {
            const dirNow = e.pass === 1 ? up0 : (alg === "cscan" || alg === "clook" ? up0 : !up0);
            const tag = e.pass === 1 ? "前方" : alg === "scan" || alg === "look" ? "回頭後" : "回到另一端後";
            cap = `${tag}沿${dirNow ? "往大" : "往小"}方向遇到的下一個請求是 <b>${e.to}</b>：${mv}`;
            line = e.pass === 1 ? L.pass1 : L.pass2;
          }
        } else if (e.kind === "end") {
          const rest = ev.filter((x, j) => j > k && x.kind === "serve").map((x) => x.to);
          cap = `前方已經沒有請求，但另一側還有 ${rest.join(", ")}。${NAME[alg]} 要先走到盡頭 ${e.to}：移動 ${e.dist}，累計 ${e.total}。${alg === "scan" ? "（LOOK 在這裡就會直接回頭。）" : ""}`;
          line = L.end;
        } else {
          const what = alg === "cscan" ? `從盡頭 ${from} 直接回到另一端 ${e.to}` : `前方最遠的請求 ${from} 服務完，直接跳到另一側最遠的請求 ${e.to}`;
          cap = e.counted
            ? `${what}，途中<b>不服務</b>任何請求。手臂真的移動了 ${e.dist} 個磁柱，題目問總移動距離時要算進去：累計 ${e.total}。`
            : `${what}，途中<b>不服務</b>任何請求。依「回程不計」的約定，這 ${e.dist} 個磁柱不算，累計維持 ${e.total}。`;
          line = e.counted ? L.jumpC : L.jumpN;
        }
        push(k + 1, cap, line);
      });
      const order = ev.filter((e) => e.kind === "serve").map((e) => e.to).join(" → ");
      const jump = ev.find((e) => e.kind === "jump");
      const note = jump ? (jump.counted ? `（含回程 ${jump.dist}；回程不計時是 ${total - jump.dist}）` : `（不含回程 ${jump.dist}；回程計入時是 ${total + jump.dist}）`) : "";
      push(ev.length, `全部 ${req.length} 個請求服務完，總移動距離 <b>${total}</b> 個磁柱${note}。服務順序：${order}。按「全部比較」看六種演算法的差別。`, null);
      return r.frames;
    }

    /* ---------- 全部比較：長條圖 ---------- */
    function runCompare(head, up0, maxCyl, req) {
      const res = ORDER.map((a) => ({ a, ...simulate(a, head, up0, maxCyl, req, countJump) }));
      const max = Math.max(1, ...res.map((x) => x.total));
      const best = Math.min(...res.map((x) => x.total));
      const RY = 58, RS = 56, BX = 110, BW = 470;
      const frame = (k, cap) => {
        const nodes = [], labels = [];
        labels.push({ id: "ti", x: 12, y: 20, anchor: "start", cls: "title", text: `總移動距離比較 · 起點 ${head} · ${up0 ? "往大" : "往小"} · 磁柱 0–${maxCyl} · 回程${countJump ? "計入" : "不計"}` });
        res.forEach((x, i) => {
          const y = RY + i * RS;
          labels.push({ id: "n" + i, x: 12, y, anchor: "start", cls: "strong", text: NAME[x.a] });
          if (i > k) return;
          const w = Math.max(3, (x.total / max) * BW);
          const state = k === res.length - 1 ? (x.total === best ? "found" : "default") : i === k ? "compare" : "default";
          nodes.push({ id: "b" + i, label: "", shape: "box", x: BX + w / 2, y, w, h: 22, state });
          labels.push({ id: "v" + i, x: BX + w + 8, y, anchor: "start", cls: "strong", text: String(x.total) });
          const ord = x.ev.filter((e) => e.kind === "serve").map((e) => e.to).join(" → ");
          labels.push({ id: "o" + i, x: BX, y: y + 22, anchor: "start", text: ord });
        });
        return { nodes, edges: [], labels, caption: cap, line: null };
      };
      const r = new Recorder();
      const why = {
        fcfs: "照到達順序，忽左忽右，通常最長。",
        sstf: "每次挑最近的，距離通常很短，但遠處的請求可能一直被插隊（starvation）。",
        scan: "來回掃，背後有請求時要先走到盡頭。",
        cscan: "只單向服務，要走到盡頭再回到另一端，通常最長的掃描類，但等待時間最平均。",
        look: "只走到最遠的請求就回頭，比 SCAN 少走「最遠請求到盡頭」的來回。",
        clook: "C-SCAN 不走到盡頭的版本，回程只跳到另一側最遠的請求。",
      };
      res.forEach((x, i) => r.push(frame(i, `<b>${NAME[x.a]}</b>：總移動 ${x.total}。${why[x.a]}`)));
      const rank = res.slice().sort((p, q) => p.total - q.total).map((x) => `${NAME[x.a]} ${x.total}`).join(" &lt; ");
      r.push(frame(res.length - 1, `由少到多：${rank}。綠色是這組資料最少的。總距離少不代表最好：SSTF 可能讓遠處請求餓死，C-SCAN／C-LOOK 是用較長距離換取較平均的等待時間。`));
      return r.frames;
    }

    /* ---------- 輸入與按鈕 ---------- */
    const lab = (t) => { const s = document.createElement("span"); s.textContent = t; player.toolbar.appendChild(s); };
    lab("起點");
    const inHead = ui.input(player, { value: "50", width: 52 });
    lab("最大磁柱");
    const inMax = ui.input(player, { value: "199", width: 60 });
    lab("請求");
    const inReq = ui.input(player, { value: "82 170 43 140 24 16 190", width: 220, placeholder: "例如 98 183 37 122" });
    const dirBtn = ui.button(player, "方向：往大", () => { up = !up; dirBtn.textContent = "方向：" + (up ? "往大" : "往小"); go(); }, "ghost");
    const jumpBtn = ui.button(player, "回程：計入", () => { countJump = !countJump; jumpBtn.textContent = "回程：" + (countJump ? "計入" : "不計"); go(lastCompare); }, "ghost");
    const algBtns = {};
    ORDER.forEach((a) => {
      algBtns[a] = ui.button(player, NAME[a], () => { alg = a; paint(); go(false); }, a === alg ? "primary" : "ghost");
    });
    const paint = () => Object.keys(algBtns).forEach((a) => { algBtns[a].className = "vop " + (a === alg ? "primary" : "ghost"); });
    ui.button(player, "全部比較", () => go(true), "ghost");
    const setDir = (v) => { up = v; dirBtn.textContent = "方向：" + (up ? "往大" : "往小"); };
    ui.button(player, "例：本頁例子", () => { inHead.value = "50"; inMax.value = "199"; inReq.value = "82 170 43 140 24 16 190"; setDir(true); go(false); }, "ghost");
    ui.button(player, "例：中山 110", () => { inHead.value = "175"; inMax.value = "1000"; inReq.value = "50 500 225 825 350 550 400 600 100"; setDir(true); go(true); }, "ghost");
    ui.button(player, "例：請求全在背後", () => { inHead.value = "100"; inMax.value = "199"; inReq.value = "30 60 10"; setDir(true); alg = "scan"; paint(); go(false); }, "ghost");

    let lastCompare = false;
    function parse() {
      const maxCyl = ui.int(inMax, { min: 1, max: 9999 });
      if (maxCyl === null) return { err: "最大磁柱要是 1～9999 的整數（磁柱編號從 0 到這個數）。" };
      const head = ui.int(inHead, { min: 0, max: maxCyl });
      if (head === null) return { err: `起點要是 0～${maxCyl} 的整數。` };
      const toks = inReq.value.trim().split(/[\s,，、]+/).filter((s) => s !== "");
      if (!toks.length) { flash(inReq); return { err: "請輸入請求序列，用空白或逗號分隔，例如 98 183 37 122。" }; }
      const bad = toks.find((s) => !/^\d{1,4}$/.test(s));
      if (bad !== undefined) { flash(inReq); return { err: `「${esc(bad)}」不是磁柱編號。請求只能放 0～${maxCyl} 的整數。` }; }
      const req = toks.map(Number);
      const out = req.find((c) => c > maxCyl);
      if (out !== undefined) { flash(inReq); return { err: `請求 ${out} 超出磁柱範圍 0～${maxCyl}。` }; }
      if (req.length > 15) { flash(inReq); return { err: `請求有 ${req.length} 個，最多 15 個，否則畫面放不下。` }; }
      return { head, maxCyl, req };
    }

    function go(compare) {
      lastCompare = !!compare;
      player.setCode(CODES[alg]);
      const p = parse();
      if (p.err) { player.resize(W, 200); player.load([errFrame(p.err)]); return; }
      if (compare) {
        player.resize(W, 58 + 6 * 56 + 4);
        player.load(runCompare(p.head, up, p.maxCyl, p.req));
      } else {
        const rows = simulate(alg, p.head, up, p.maxCyl, p.req, countJump).ev.length;
        player.resize(W, layoutH(rows));
        player.load(run(p.head, up, p.maxCyl, p.req));
      }
    }

    // 初始示範：本頁例子 SCAN
    player.setCode(CODES[alg]);
    const req0 = [82, 170, 43, 140, 24, 16, 190];
    player.resize(W, layoutH(simulate(alg, 50, true, 199, req0, true).ev.length));
    const demo = run(50, true, 199, req0);
    demo[0].caption = iconHTML("play") + " 按播放看 SCAN 的示範；切換上方的演算法、方向、回程計不計，或按「全部比較」看六種演算法的總移動距離。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  // 圖：磁碟結構（俯視 + 側視）；文字都放在圓外，避免被盤片蓋住
  figure("disk-scheduling-structure", () => {
    const nodes = [], edges = [], labels = [];
    const cx = 140, cy = 152;
    labels.push({ id: "ta", x: cx, y: 14, text: "(a) 俯視：一面盤片", cls: "strong" });
    [118, 92, 66].forEach((r, i) => nodes.push({ id: "tr" + i, label: "", shape: "circle", r, x: cx, y: cy, state: i === 1 ? "compare" : "default" }));
    nodes.push({ id: "spin", label: "", shape: "circle", r: 16, x: cx, y: cy, state: "muted" });
    nodes.push({ id: "sec", label: "", shape: "box", x: cx, y: cy - 92, w: 30, h: 16, state: "active" });
    // 讀寫臂：從右下的支點伸到磁軌上
    nodes.push({ id: "piv", label: "", shape: "circle", r: 9, x: cx + 150, y: cy + 116, state: "muted" });
    nodes.push({ id: "head", label: "", shape: "box", x: cx + 65, y: cy + 65, w: 14, h: 14, state: "found" });
    edges.push({ from: "piv", to: "head", state: "found" });
    labels.push({ id: "lsec", x: 266, y: 44, text: "橘：磁區 sector", anchor: "start", cls: "warn" });
    labels.push({ id: "ltr", x: 266, y: 68, text: "藍：磁軌 track", anchor: "start" });
    labels.push({ id: "lhead", x: 266, y: 190, text: "綠：讀寫頭", anchor: "start", cls: "ok" });
    labels.push({ id: "larm", x: cx + 164, y: cy + 116, text: "讀寫臂", anchor: "start" });
    labels.push({ id: "lsp", x: cx, y: cy + 30, text: "主軸" });

    // (b) 側視：3 片盤片，6 個讀寫頭固定在同一支臂上
    const bx = 520;
    labels.push({ id: "tb", x: bx, y: 14, text: "(b) 側視：磁柱 = 各面同一半徑的磁軌", cls: "strong" });
    nodes.push({ id: "sp", label: "", shape: "box", x: bx - 90, y: 150, w: 14, h: 200, state: "muted" });
    [80, 150, 220].forEach((y, i) => {
      nodes.push({ id: "pl" + i, label: "", shape: "box", x: bx - 30, y, w: 150, h: 10, state: "default" });
      [-1, 1].forEach((sg) => {
        const id = `h${i}${sg > 0 ? "b" : "t"}`;
        nodes.push({ id, label: "", shape: "box", x: bx + 20, y: y + sg * 13, w: 12, h: 8, state: "found" });
        nodes.push({ id: id + "a", label: "", shape: "box", x: bx + 110, y: y + sg * 13, w: 4, h: 4, state: "muted" });
        edges.push({ from: id, to: id + "a", state: "found" });
      });
    });
    nodes.push({ id: "act", label: "", shape: "box", x: bx + 118, y: 150, w: 14, h: 180, state: "muted" });
    nodes.push({ id: "cyT", label: "", shape: "box", x: bx + 20, y: 46, w: 2, h: 2, state: "compare" });
    nodes.push({ id: "cyB", label: "", shape: "box", x: bx + 20, y: 254, w: 2, h: 2, state: "compare" });
    edges.push({ from: "cyT", to: "cyB", state: "compare", dashed: true });
    labels.push({ id: "lcy", x: bx + 20, y: 34, text: "磁柱 cylinder", cls: "ok" });
    labels.push({ id: "lpl", x: bx - 30, y: 274, text: "盤片 platter（上下兩面都可存資料）" });
    labels.push({ id: "lact", x: bx + 134, y: 150, text: "臂", anchor: "start" });
    return { width: 680, height: 290, nodes, edges, labels };
  });

  // 圖：一次存取的時間組成（隨機 4 KB vs 循序 1 MB）
  figure("disk-scheduling-access-time", () => {
    const nodes = [], labels = [];
    const X0 = 120, S = 30;                       // 1 ms = 30 px
    const bar = (id, x0, ms, y, state, text) => {
      const w = Math.max(3, ms * S);
      nodes.push({ id, label: w > 90 ? text : "", shape: "box", x: x0 + w / 2, y, w, h: 30, state });
      return x0 + w;
    };
    labels.push({ id: "t", x: 340, y: 16, text: "平均 seek 5 ms、7200 RPM、傳輸率 200 MB/s", cls: "strong" });
    labels.push({ id: "r1", x: X0 - 10, y: 62, text: "隨機讀 4 KB", anchor: "end" });
    let x = bar("a1", X0, 5, 62, "compare", "seek 5");
    x = bar("a2", x, 4.17, 62, "active", "旋轉 4.17");
    const xe = bar("a3", x, 0.02, 62, "found", "");
    labels.push({ id: "a3t", x: xe + 8, y: 62, text: "傳輸 0.02 → 共 9.19 ms", anchor: "start" });
    labels.push({ id: "r2", x: X0 - 10, y: 122, text: "循序讀 1 MB", anchor: "end" });
    x = bar("b1", X0, 5, 122, "compare", "seek 5");
    x = bar("b2", x, 4.17, 122, "active", "旋轉 4.17");
    x = bar("b3", x, 5, 122, "found", "傳輸 5");
    labels.push({ id: "b3t", x: x + 8, y: 122, text: "共 14.17 ms", anchor: "start" });
    labels.push({ id: "n1", x: X0, y: 166, anchor: "start", text: "隨機 4 KB：99.8% 的時間在定位，有效頻寬只有約 0.43 MB/s" });
    labels.push({ id: "n2", x: X0, y: 190, anchor: "start", text: "循序 1 MB：定位只付一次，有效頻寬約 71 MB/s", cls: "ok" });
    return { width: 680, height: 208, nodes, labels };
  });

  // 圖：同一組請求的 SCAN、LOOK、C-SCAN、C-LOOK 軌跡（回程計入）
  figure("disk-scheduling-sweeps", () => {
    const req = [82, 170, 43, 140, 24, 16, 190], head = 50, maxCyl = 199;
    const nodes = [], edges = [], labels = [];
    const panels = [["scan", 0, 0], ["look", 1, 0], ["cscan", 0, 1], ["clook", 1, 1]];
    panels.forEach(([a, c, r]) => {
      const ox = 20 + c * 340, oy = 10 + r * 230, x0 = ox + 20, x1 = ox + 300;
      const X = (v) => x0 + (v / maxCyl) * (x1 - x0);
      const { ev, total } = simulate(a, head, true, maxCyl, req, true);
      labels.push({ id: a + "t", x: ox + 160, y: oy + 10, text: `${NAME[a]}：共 ${total}`, cls: "strong" });
      nodes.push({ id: a + "a0", label: "", shape: "box", x: x0, y: oy + 40, w: 2, h: 10, state: "muted" });
      nodes.push({ id: a + "a1", label: "", shape: "box", x: x1, y: oy + 40, w: 2, h: 10, state: "muted" });
      edges.push({ from: a + "a0", to: a + "a1", state: "muted" });
      labels.push({ id: a + "l0", x: x0, y: oy + 56, text: "0" });
      labels.push({ id: a + "l1", x: x1, y: oy + 56, text: "199" });
      labels.push({ id: a + "lh", x: X(head), y: oy + 56, text: "50" });
      req.forEach((v, i) => nodes.push({ id: a + "m" + i, label: "", shape: "circle", r: 4, x: X(v), y: oy + 40, state: "default" }));
      const RY = 15;
      nodes.push({ id: a + "d0", label: "", shape: "circle", r: 5, x: X(head), y: oy + 76, state: "active" });
      ev.forEach((e, k) => {
        const id = a + "d" + (k + 1);
        nodes.push({ id, label: "", shape: "circle", r: 5, x: X(e.to), y: oy + 76 + (k + 1) * RY, state: e.kind === "serve" ? "found" : "active" });
        edges.push({ from: a + "d" + k, to: id, state: e.kind === "serve" ? "visited" : "active", dashed: e.kind === "jump" });
      });
    });
    labels.push({ id: "note", x: 340, y: 462, text: "橘點：走到盡頭或跳回的位置（虛線是回程，途中不服務）" });
    return { width: 680, height: 476, nodes, edges, labels };
  });

  // 圖：SSD 的異地更新與 garbage collection；說明文字放在每列右側，避開箭頭
  figure("disk-scheduling-ssd-gc", () => {
    const nodes = [], edges = [], labels = [];
    const page = (id, x, y, label, state) => nodes.push({ id, label, shape: "box", x, y, w: 44, h: 30, state });
    const px = (i) => 34 + i * 50;
    labels.push({ id: "ta", x: 170, y: 14, text: "(a) 改寫 LBA 1：寫到新的 page", cls: "strong" });
    ["L0", "L1", "L2", "L3"].forEach((t, i) => page("l" + i, px(i), 60, t, i === 1 ? "compare" : "default"));
    labels.push({ id: "lb", x: 214, y: 60, text: "邏輯位址", anchor: "start" });
    ["L0", "L1", "L2", "L3"].forEach((t, i) => page("a" + i, px(i), 150, t, i === 1 ? "removed" : "default"));
    labels.push({ id: "blA", x: 214, y: 150, text: "block A：舊 L1 無效", anchor: "start", cls: "warn" });
    page("b0", px(0), 234, "L1′", "new");
    [1, 2, 3].forEach((i) => page("b" + i, px(i), 234, "", "ghost"));
    labels.push({ id: "blB", x: 214, y: 234, text: "block B：新資料", anchor: "start" });
    edges.push({ from: "l1", to: "b0", state: "compare", directed: true });
    labels.push({ id: "ftl", x: 214, y: 105, text: "FTL 改對應", anchor: "start", cls: "ok" });

    const qx = (i) => 412 + i * 52;
    labels.push({ id: "tb", x: 515, y: 14, text: "(b) GC 回收 block A", cls: "strong" });
    labels.push({ id: "blA2", x: 390, y: 40, text: "block A（3 有效、1 無效）", anchor: "start" });
    ["L0", "×", "L2", "L3"].forEach((t, i) => page("g" + i, qx(i), 72, t, i === 1 ? "removed" : "visited"));
    labels.push({ id: "blC", x: 440, y: 120, text: "搬到 block C", anchor: "start" });
    ["L0", "L2", "L3"].forEach((t, i) => page("c" + i, qx(i), 156, t, "new"));
    page("c3", qx(3), 156, "", "ghost");
    edges.push({ from: "g0", to: "c0", state: "visited", directed: true });
    labels.push({ id: "er", x: 390, y: 206, text: "block A 整塊抹除後才能再寫", anchor: "start", cls: "warn" });
    labels.push({ id: "wa", x: 390, y: 234, text: "多寫了 3 個 page → write amplification", anchor: "start" });
    return { width: 680, height: 262, nodes, edges, labels };
  });
})();
