/* =====================================================================
   Multiprocessor and Real-Time Scheduling（多處理器與即時排程）主題的視覺化
   - rt-sched : 輸入 2～4 個週期任務（t, p），用 RM 或 EDF 排到 LCM（最多 60），標出釋放、搶占、完成與 deadline miss
   - 靜態圖：rt-smp-queues、rt-memory-stall、rt-latency、rt-periodic、rt-rm-edf
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/realtime-scheduling.c 原封不動取出（pick() 與 schedule()）
  const CODE = [
      "int pick(int alg) {",
      "  int best = -1;",
      "  for (int i = 0; i < n; i++) {",
      "    if (task[i].remain == 0) continue;      /* 這個任務目前沒有待做的 job */",
      "    if (best == -1) { best = i; continue; }",
      "    if (alg == RM ? task[i].p < task[best].p",
      "                  : task[i].deadline < task[best].deadline) best = i;",
      "  }",
      "  return best;",
      "}",
      "",
      "int schedule(int alg, int len) {            /* 模擬 [0, len)，回傳 deadline miss 次數 */",
      "  int miss = 0;",
      "  for (int i = 0; i < n; i++) task[i].remain = 0;",
      "  for (int now = 0; now < len; now++) {",
      "    for (int i = 0; i < n; i++) {",
      "      if (now % task[i].p != 0) continue;   /* 不是任務 i 的釋放時間 */",
      "      if (task[i].remain > 0) {             /* 上一個 job 到 deadline 還沒做完 */",
      "        miss++;",
      "        printf(\"  t=%d: T%d 錯過 deadline（還差 %d）\\n\", now, i + 1, task[i].remain);",
      "      }",
      "      task[i].remain = task[i].t;           /* 釋放新的 job（沒做完的舊 job 直接丟棄） */",
      "      task[i].deadline = now + task[i].p;",
      "    }",
      "    int i = pick(alg);",
      "    gantt[now] = i;",
      "    if (i != -1) task[i].remain--;          /* 跑一個時間單位；被更急的 job 搶走就換人 */",
      "  }",
      "  for (int i = 0; i < n; i++)",
      "    if (task[i].remain > 0) miss++;         /* len 是所有週期的公倍數：每個 job 的 deadline 都已到 */",
      "  return miss;",
      "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    release: [ln("now % task[i].p != 0"), ln("task[i].remain = task[i].t;"), ln("task[i].deadline = now + task[i].p;")],
    miss: [ln("if (task[i].remain > 0) {"), ln("miss++;")],
    rm: [ln("int i = pick(alg);"), ln("if (alg == RM ? task[i].p")],
    edf: [ln("int i = pick(alg);"), ln(": task[i].deadline < task[best].deadline")],
    idle: [ln("int i = pick(alg);"), ln("return best;"), ln("gantt[now] = i;")],
    end: [ln("if (task[i].remain > 0) miss++;"), ln("return miss;")],
  };
  const HMAX = 60;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const rmBound = (k) => k * (Math.pow(2, 1 / k) - 1);
  const f3 = (x) => x.toFixed(3);

  function parse(text) {
    const rows = text.trim().split(/\s*[;\n]\s*/).filter(Boolean);
    if (rows.length < 2 || rows.length > 4) return "請輸入 2～4 個任務，每個寫「執行時間 t 週期 p」，用分號 ; 隔開，例如：2 5; 4 7";
    const T = [];
    for (let k = 0; k < rows.length; k++) {
      const v = rows[k].split(/[\s,]+/).map(Number);
      if (v.length !== 2 || v.some((x) => !Number.isInteger(x))) return `第 ${k + 1} 個任務「${esc(rows[k])}」格式不對：要寫「t p」兩個整數。`;
      const [t, p] = v;
      if (p < 2 || p > 30) return `第 ${k + 1} 個任務的週期 p 請在 2～30 之間。`;
      if (t < 1 || t > p) return `第 ${k + 1} 個任務的執行時間 t 要在 1～p 之間（t > p 時一個週期內根本做不完）。`;
      T.push({ name: "T" + (k + 1), t, p });
    }
    return T;
  }

  register("rt-sched", function (root) {
    const player = new Player(root, {
      title: "Rate-Monotonic 與 EDF 排程模擬",
      width: 720, height: 400, code: CODE, wide: true,
      legend: [["compare", "正在執行"], ["active", "job 進行中"], ["found", "job 準時完成"], ["removed", "deadline miss"], ["new", "釋放（= 上一個 deadline）"]],
    });

    const X0 = 100, GW = 600, LANE = 50, TOP = 92;
    let T = [], len = 1, lcm = 1, alg = "rm";
    const gx = (t) => X0 + (t / len) * GW;
    const laneY = (i) => TOP + i * LANE;
    const cpuY = () => TOP + T.length * LANE + 14;
    const height = () => cpuY() + 104;

    // jobs：{ task, k, rel, dl, segs: [[s, e]], done, miss }
    function frame(S, caption, line) {
      const nodes = [], labels = [];
      const { now, jobs, cpu, run, result } = S;
      const tickStep = len <= 20 ? 1 : len <= 40 ? 2 : 5;
      labels.push({ id: "alg", x: 8, y: 18, text: alg === "rm" ? "RM：週期越短越優先（固定優先權）" : "EDF：絕對 deadline 越早越優先（動態優先權）", anchor: "start", cls: "title" });
      labels.push({ id: "u", x: 8, y: 42, text: S.uText, anchor: "start" });
      labels.push({ id: "now", x: 712, y: 18, text: `t = ${now}`, anchor: "end", cls: "strong" });
      T.forEach((tk, i) => {
        const y = laneY(i);
        const pending = jobs.some((j) => j.task === i && !j.done && !j.miss && j.rel <= now);
        const missNow = S.missNow && S.missNow.includes(i);
        nodes.push({ id: "tn" + i, label: `${tk.name} (${tk.t}, ${tk.p})`, shape: "box", x: 48, y, w: 84, h: 28,
          state: missNow ? "removed" : run === i ? "compare" : pending ? "active" : "default" });
        nodes.push({ id: "lane" + i, label: "", shape: "box", x: X0 + GW / 2, y, w: GW, h: 26, state: "ghost" });
        for (let r = 0; r <= len; r += tk.p) nodes.push({ id: `rel${i}_${r}`, label: "", shape: "box", x: gx(r), y, w: 3, h: 38, state: r <= now ? "new" : "muted" });
      });
      jobs.forEach((j) => {
        j.segs.forEach(([s, e], k) => {
          if (s >= now && !(j.live && k === j.segs.length - 1)) return;
          const ee = Math.min(e, now);
          if (ee <= s) return;
          const st = j.miss ? "removed" : j.done ? "found" : run === j.task && k === j.segs.length - 1 && e >= now ? "compare" : "active";
          nodes.push({ id: `seg${j.task}_${j.k}_${k}`, label: "", shape: "box", x: (gx(s) + gx(ee)) / 2, y: laneY(j.task), w: Math.max(gx(ee) - gx(s) - 1, 2), h: 22, state: st });
        });
        if (j.miss && j.dl <= now) labels.push({ id: `miss${j.task}_${j.k}`, x: gx(j.dl), y: laneY(j.task) - 25, text: "miss", cls: "warn" });
      });
      // CPU 甘特圖（合併成段）
      const cy = cpuY();
      labels.push({ id: "cpul", x: 48, y: cy, text: "CPU", cls: "strong" });
      nodes.push({ id: "cpubase", label: "", shape: "box", x: X0 + GW / 2, y: cy, w: GW, h: 30, state: "ghost" });
      const merged = [];
      for (let t = 0; t < now; t++) {
        const last = merged[merged.length - 1];
        if (last && last.who === cpu[t]) last.e = t + 1; else merged.push({ who: cpu[t], s: t, e: t + 1 });
      }
      merged.forEach((m, k) => {
        const w = gx(m.e) - gx(m.s);
        nodes.push({ id: `cpu${m.s}`, label: m.who === -1 ? "" : w >= 22 ? T[m.who].name : "", shape: "box", x: (gx(m.s) + gx(m.e)) / 2, y: cy, w: Math.max(w - 1, 2), h: 30,
          state: m.who === -1 ? "muted" : k === merged.length - 1 && m.who === run ? "compare" : "default" });
      });
      for (let t = 0; t <= len; t += tickStep) {
        if (len % tickStep && len - t < tickStep && gx(len) - gx(t) < 24) continue;   // 太靠近終點的刻度讓給 len，避免數字重疊
        labels.push({ id: "tk" + t, x: gx(t), y: cy + 30, text: String(t) });
      }
      if (len % tickStep) labels.push({ id: "tk" + len, x: gx(len), y: cy + 30, text: String(len) });
      nodes.push({ id: "nowline", label: "", shape: "box", x: gx(now), y: (laneY(0) - 22 + cy + 16) / 2, w: 2, h: cy + 16 - laneY(0) + 22, state: "compare" });
      (result || []).forEach((r, k) => labels.push({ id: "res" + k, x: 8, y: cy + 58 + k * 22, text: r, anchor: "start", cls: k === 0 ? (S.anyMiss ? "warn" : "ok") : "" }));
      return { nodes, labels, edges: [], caption, line };
    }

    function simulate(input, which) {
      T = input; alg = which;
      lcm = T.reduce((l, tk) => (l / gcd(l, tk.p)) * tk.p, 1);
      len = Math.min(lcm, HMAX);
      player.resize(720, height());
      const U = T.reduce((s, tk) => s + tk.t / tk.p, 0), B = rmBound(T.length);
      const uText = `U = ${T.map((tk) => `${tk.t}/${tk.p}`).join(" + ")} = ${f3(U)}　RM 上限 ${T.length}(2^(1/${T.length}) − 1) = ${f3(B)}`;
      const jobs = [], cpu = [], cur = T.map(() => null);
      const r = new Recorder();
      const S = { now: 0, jobs, cpu, run: null, uText };
      const push = (cap, line, extra = {}) => r.push(frame(Object.assign({}, S, extra), cap, line));
      push(`${alg === "rm" ? "RM" : "EDF"}：所有任務在時間 0 同時釋放，deadline = 下一次釋放。${lcm > HMAX ? `LCM = ${lcm} 太長，只模擬到 ${HMAX}。` : `排到所有週期的 LCM = ${lcm}，之後會一直重複。`}`, null);
      let prev = null, anyMiss = false, firstMiss = null;
      const pendingRel = [];
      for (let now = 0; now <= len; now++) {
        S.now = now;
        const rel = [], missed = [];
        T.forEach((tk, i) => {
          if (now % tk.p !== 0) return;
          const j = cur[i];
          if (j && !j.done) { j.miss = true; missed.push(i); anyMiss = true; if (!firstMiss) firstMiss = { t: now, i, left: j.left }; }
          if (now < len) { const nj = { task: i, k: now / tk.p, rel: now, dl: now + tk.p, left: tk.t, segs: [], done: false, miss: false }; jobs.push(nj); cur[i] = nj; rel.push(i); }
        });
        if (now === len) break;
        const ready = T.map((tk, i) => i).filter((i) => cur[i] && !cur[i].done);
        let pick = null;
        ready.forEach((i) => {
          if (pick === null) { pick = i; return; }
          if (alg === "rm" ? T[i].p < T[pick].p : cur[i].dl < cur[pick].dl) pick = i;
        });
        const prevJob = prev !== null ? cur[prev] : null;
        const preempt = prev !== null && pick !== prev && prevJob && !prevJob.done && !prevJob.miss;
        // 只在「換人、有人 miss、時間 0」時產生一步；沒影響執行者的釋放先記下來，併到下一步的說明
        if (rel.length && !(pick !== prev || missed.length || now === 0)) pendingRel.push(`${rel.map((i) => T[i].name).join("、")} 在 ${now} 釋放`);
        if (pick !== prev || missed.length || now === 0) {
          const parts = [];
          if (pendingRel.length) { parts.push(`（期間 ${pendingRel.join("；")}，都不影響正在跑的任務。）`); pendingRel.length = 0; }
          if (missed.length) parts.push(missed.map((i) => `<b>${T[i].name}</b> 的 job 到 deadline ${now} 還差 ${jobs.filter((j) => j.task === i && j.miss && j.dl === now)[0].left} 沒做完 → <b>deadline miss</b>（丟棄）`).join("；") + "。");
          if (rel.length) parts.push(`${rel.map((i) => `${T[i].name}`).join("、")} 釋放新 job（deadline ${rel.map((i) => now + T[i].p).join("、")}）。`);
          if (pick === null) {
            const nt = Math.min(...T.map((tk) => Math.ceil((now + 1) / tk.p) * tk.p));
            parts.push(`沒有待做的 job，CPU <b>閒置</b>到 ${Math.min(nt, len)}。`);
          } else {
            const desc = ready.map((i) => alg === "rm" ? `${T[i].name}(p=${T[i].p})` : `${T[i].name}(d=${cur[i].dl})`).join("、");
            parts.push(ready.length > 1 ? `待做：${desc}，${alg === "rm" ? "週期最短" : "deadline 最早"}的是 <b>${T[pick].name}</b>${preempt ? `，<b>搶占</b>還沒做完的 ${T[prev].name}` : ""}。` : `只有 <b>${T[pick].name}</b> 有待做的 job，讓它跑。`);
          }
          const line = missed.length ? L.miss : pick === null ? L.idle : rel.length && !preempt && pick === prev ? L.release : L[alg];
          push(parts.join(" "), line, { run: pick, missNow: missed });
        }
        cpu[now] = pick === null ? -1 : pick;
        if (pick !== null) {
          const j = cur[pick];
          const last = j.segs[j.segs.length - 1];
          if (last && last[1] === now) last[1] = now + 1; else j.segs.push([now, now + 1]);
          j.left--;
          if (j.left === 0) j.done = true;
        }
        prev = pick;
        S.run = pick;
      }
      S.now = len; S.run = null;
      const nMiss = jobs.filter((j) => j.miss).length;
      const res = [];
      res.push(nMiss ? `${alg === "rm" ? "RM" : "EDF"} 排不出來：第一次 miss 在 t = ${firstMiss.t}（${T[firstMiss.i].name}），到 ${len} 共 ${nMiss} 次。`
        : `${alg === "rm" ? "RM" : "EDF"} 排得出來：到 ${len} 為止每個 job 都在 deadline 前完成${lcm > HMAX ? `（LCM = ${lcm}，只驗到 ${HMAX}，後面待確認）` : "，之後每個 LCM 重複一次"}。`);
      res.push(U > 1 + 1e-9 ? `U = ${f3(U)} > 1：CPU 工作量超過 100%，任何演算法都排不出來。`
        : alg === "edf" ? `U = ${f3(U)} ≤ 1：deadline = 週期時，EDF 一定排得出來（充要條件）。`
        : U <= B + 1e-9 ? `U = ${f3(U)} ≤ RM 上限 ${f3(B)}：不用畫就能保證 RM 可排。`
        : `U = ${f3(U)} 介於 RM 上限 ${f3(B)} 和 1 之間：上限判斷不出來，要實際排（或算最差回應時間）。`);
      S.anyMiss = anyMiss; S.result = res;
      const doneCap = nMiss ? `排到 ${len}。紅色是錯過 deadline 的 job。可以換 ${alg === "rm" ? "EDF" : "RM"} 比較同一組任務。` : `排到 ${len}，全部準時。`;
      push(doneCap, L.end, { result: res, anyMiss });
      return r.frames;
    }

    // ---------- 控制列 ----------
    const PRESETS = { a: "2 5; 4 7", b: "2 5; 3 10; 9 30", c: "1 4; 2 6; 3 12", d: "3 5; 3 6" };
    const input = ui.input(player, { placeholder: "t p; t p; …", value: PRESETS.a, width: 170 });
    const go = (which) => {
      const v = parse(input.value);
      if (typeof v === "string") {
        input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
        player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${v}`, line: null }], { autoplay: false });
        return;
      }
      player.load(simulate(v, which));
    };
    ui.button(player, "RM", () => go("rm"));
    ui.button(player, "EDF", () => go("edf"));
    ui.button(player, "RM 失敗、EDF 成功", () => { input.value = PRESETS.a; go(alg); }, "ghost");
    ui.button(player, "U = 1 倍數週期", () => { input.value = PRESETS.b; go("rm"); }, "ghost");
    ui.button(player, "超過上限仍可排", () => { input.value = PRESETS.c; go("rm"); }, "ghost");
    ui.button(player, "U > 1", () => { input.value = PRESETS.d; go(alg); }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && go(alg));

    const demo = simulate(parse(PRESETS.a), "rm");
    demo[0].caption = iconHTML("play") + " 按播放看 <b>RM</b> 排 T1 (t=2, p=5)、T2 (t=4, p=7)：U ≈ 0.971 超過 RM 上限 0.828，T2 會在 t = 7 錯過 deadline。再按 <b>EDF</b> 看同一組任務怎麼全部趕上。也可以自己輸入 2～4 個任務（每個寫「t p」，用 ; 隔開）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h) => ({ id, label, shape: "box", x, y, w, h: h || 32, state: st || "default" });

  // 圖 1：共用 ready queue vs 每顆 CPU 自己的 queue
  figure("rt-smp-queues", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "ta", x: 170, y: 20, text: "(a) 共用一條 ready queue", cls: "title" });
    labels.push({ id: "tb", x: 510, y: 20, text: "(b) 每顆 CPU 各自一條 queue", cls: "title" });
    ["T1", "T2", "T3", "T4"].forEach((s, k) => nodes.push(box("aq" + k, s, 60 + k * 48, 120, 42, "active")));
    for (let c = 0; c < 3; c++) {
      nodes.push(box("ac" + c, "CPU" + c, 290, 60 + c * 60, 70, "compare"));
      edges.push({ from: "aq3", to: "ac" + c, directed: true });
    }
    labels.push({ id: "al", x: 170, y: 228, text: "取任務要上鎖，CPU 一多就塞車", cls: "warn" });
    const qs = [["T1", "T2", "T3"], ["T4"], []];
    qs.forEach((q, c) => {
      const y = 60 + c * 60;
      for (let k = 0; k < 3; k++) nodes.push(box(`bs${c}${k}`, q[k] || "", 430 + k * 46, y, 40, q[k] ? "active" : "ghost"));
      nodes.push(box("bc" + c, "CPU" + c, 630, y, 70, c === 2 ? "muted" : "compare"));
      edges.push({ from: `bs${c}2`, to: "bc" + c, directed: true });
    });
    edges.push({ from: "bs02", to: "bs22", directed: true, dashed: true, state: "visited" });
    labels.push({ id: "mig", x: 530, y: 228, text: "CPU2 閒著：push 或 pull 把 T3 搬過去", cls: "warn" });
    return { width: 700, height: 250, nodes, edges, labels };
  });

  // 圖 2：memory stall 與兩個硬體執行緒
  figure("rt-memory-stall", () => {
    const nodes = [], labels = [];
    const U = 34, x0 = 130;
    const row = (pfx, y, parts) => { let t = 0; parts.forEach(([kind, d], k) => { if (kind) nodes.push(box(pfx + k, kind === "C" ? "算" : "等記憶體", x0 + (t + d / 2) * U, y, d * U - 2, kind === "C" ? "compare" : "muted", 30)); t += d; }); };
    labels.push({ id: "r1", x: 120, y: 50, text: "單一執行緒", anchor: "end", cls: "strong" });
    row("a", 50, [["C", 2], ["M", 3], ["C", 2], ["M", 3], ["C", 2]]);
    labels.push({ id: "r2", x: 120, y: 130, text: "thread 0", anchor: "end", cls: "strong" });
    labels.push({ id: "r3", x: 120, y: 172, text: "thread 1", anchor: "end", cls: "strong" });
    row("b", 130, [["C", 2], ["M", 3], ["C", 2], ["M", 3], ["C", 2]]);
    row("c", 172, [[null, 2], ["C", 2], ["M", 3], ["C", 2], ["M", 3]]);
    labels.push({ id: "n1", x: x0, y: 92, text: "CPU 有一半以上時間在等記憶體", anchor: "start", cls: "warn" });
    labels.push({ id: "n2", x: x0, y: 214, text: "一個 thread 等記憶體時，核心切到另一個 thread 繼續算", anchor: "start", cls: "ok" });
    return { width: 560, height: 236, nodes, labels };
  });

  // 圖 3：event latency 的組成
  figure("rt-latency", () => {
    const nodes = [], labels = [], edges = [];
    nodes.push(box("ev", "事件發生", 60, 70, 96, "removed"));
    nodes.push(box("il", "interrupt latency", 200, 70, 160, "active"));
    nodes.push(box("isr", "ISR", 320, 70, 70, "compare"));
    nodes.push(box("cf", "conflict", 420, 70, 100, "active"));
    nodes.push(box("dp", "dispatch", 525, 70, 100, "active"));
    nodes.push(box("rt", "即時行程執行", 640, 70, 120, "found"));
    nodes.push(box("br2", "", 472, 116, 205, "active", 6));
    nodes.push(box("br3", "", 344, 164, 472, "compare", 6));
    labels.push({ id: "a", x: 200, y: 104, text: "關中斷越久越大" });
    labels.push({ id: "b", x: 420, y: 30, text: "搶占 kernel、要回資源" });
    labels.push({ id: "c", x: 560, y: 30, text: "context switch" });
    labels.push({ id: "d", x: 472, y: 136, text: "dispatch latency", cls: "strong" });
    labels.push({ id: "e", x: 344, y: 184, text: "event latency：事件發生 → 即時行程開始執行", cls: "strong" });
    return { width: 720, height: 204, nodes, labels, edges };
  });

  // 圖 4：週期性任務的 p、t、d
  figure("rt-periodic", () => {
    const nodes = [], labels = [];
    const x0 = 60, s = 32, y = 90;
    nodes.push(box("base", "", x0 + 9 * s, y, 18 * s, "ghost", 30));
    [0, 6, 12, 18].forEach((r, k) => {
      nodes.push(box("rel" + k, "", x0 + r * s, y, 3, "new", 46));
      labels.push({ id: "rl" + k, x: x0 + r * s, y: y + 38, text: String(r) });
    });
    [[0, 2], [6, 1], [8, 1], [12, 2]].forEach(([st, d], k) => nodes.push(box("run" + k, "", x0 + (st + d / 2) * s, y, d * s - 2, "compare", 24)));
    labels.push({ id: "p", x: x0 + 3 * s, y: 40, text: "週期 p = 6（每 6 釋放一次）", cls: "strong" });
    labels.push({ id: "t", x: x0 + 1 * s, y: y + 64, text: "t = 2", cls: "ok" });
    labels.push({ id: "t2", x: x0 + 7.5 * s, y: y + 64, text: "中間被搶走，加起來仍是 2", cls: "ok" });
    labels.push({ id: "d", x: x0 + 15 * s, y: 40, text: "deadline d = 下一次釋放", cls: "warn" });
    labels.push({ id: "u", x: x0 + 9 * s, y: y + 92, text: "CPU 使用率 t / p = 2 / 6 ≈ 0.33：這個任務長期吃掉三分之一的 CPU" });
    return { width: 700, height: 210, nodes, labels };
  });

  // 圖 5：同一組任務，RM 失敗、EDF 成功
  figure("rt-rm-edf", () => {
    const nodes = [], labels = [];
    const x0 = 80, s = 40;
    const row = (pfx, y, seq) => {
      let t = 0;
      seq.forEach(([who, d, st], k) => {
        nodes.push(box(pfx + k, who, x0 + (t + d / 2) * s, y, d * s - 2, st || (who === "T1" ? "compare" : "active"), 30));
        t += d;
      });
      for (let x = 0; x <= 14; x += 1) labels.push({ id: `${pfx}t${x}`, x: x0 + x * s, y: y + 28, text: String(x) });
    };
    labels.push({ id: "ra", x: 8, y: 50, text: "RM", anchor: "start", cls: "strong" });
    row("a", 50, [["T1", 2], ["T2", 3], ["T1", 2]]);
    nodes.push(box("amiss", "", x0 + 7 * s, 50, 4, "removed", 44));
    labels.push({ id: "ma2", x: x0 + 7 * s + 12, y: 50, text: "T2 還差 1 → miss", anchor: "start", cls: "warn" });
    labels.push({ id: "ma", x: x0 + 7 * s, y: 18, text: "t = 7：T2 的 deadline 到了", anchor: "start", cls: "warn" });
    labels.push({ id: "rb", x: 8, y: 140, text: "EDF", anchor: "start", cls: "strong" });
    row("b", 140, [["T1", 2], ["T2", 4], ["T1", 2], ["T2", 4], ["T1", 2]]);
    labels.push({ id: "mb", x: x0 + 2 * s, y: 196, text: "t = 5：T1 新 job 的 deadline 10 晚於 T2 的 7，不搶占，T2 在 6 完成", anchor: "start", cls: "ok" });
    return { width: 700, height: 214, nodes, labels };
  });
})();
