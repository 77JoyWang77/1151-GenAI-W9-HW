/* =====================================================================
   Amdahl's Law（Amdahl 定律）主題的圖與動畫
   - amdahl-calc : 輸入一段或多段「比例:加速倍數」，長條圖逐步縮短被改良的部分，
                   算出加速與上限，畫出 speedup–s 曲線；平行化模式畫 speedup–n 曲線，
                   可加通訊成本，也可和 Gustafson 定律對照
   - 靜態圖：改良前後時間、指令比例與時間比例、speedup–n 曲線、Amdahl 與 Gustafson 對照
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/computer-organization/amdahls-law.c 原封不動取出（.work/build.py 產生）
  const CODE = [
    "/* 比例 f 的時間快了 s 倍，其他 1 - f 不變 */",
    "double amdahl(double f, double s) {",
    "  double unchanged = 1 - f;              /* 沒被改良的部分，時間不變 */",
    "  double improved = f / s;               /* 被改良的部分，時間變成 1/s */",
    "  double newTime = unchanged + improved; /* 原本時間當 1 */",
    "  return 1 / newTime;                    /* speedup = 舊時間 ÷ 新時間 */",
    "}",
    "",
    "/* s 趨近無限大時的上限；f = 1 沒有上限，回傳 -1 */",
    "double amdahlLimit(double f) {",
    "  if (f >= 1) return -1;",
    "  return 1 / (1 - f);                    /* 被改良的部分變成 0，只剩 1 - f */",
    "}",
    "",
    "/* 多項改良同時做：f[i] 互不重疊，都是原本總時間的比例 */",
    "double amdahlMulti(const double f[], const double s[], int k) {",
    "  double newTime = 1;",
    "  for (int i = 0; i < k; i++) {",
    "    newTime -= f[i];                     /* 拿掉這部分原本的時間 */",
    "    newTime += f[i] / s[i];              /* 換成加速後的時間 */",
    "  }",
    "  return 1 / newTime;",
    "}",
    "",
    "/* 平行化：比例 p 可以平均分給 n 個核心，overhead 是額外的通訊時間（原本時間的比例） */",
    "double parallelSpeedup(double p, int n, double overhead) {",
    "  double newTime = (1 - p) + p / n + overhead;",
    "  return 1 / newTime;",
    "}",
    "",
    "/* 每次核心數加倍，通訊成本多 c（原本時間的比例） */",
    "double doublingOverhead(int n, double c) {",
    "  int times = 0;",
    "  while ((1 << times) < n) times++;      /* 加倍了幾次：log2(n)，不是 2 的冪次就進位 */",
    "  return times * c;",
    "}",
    "",
    "/* Gustafson：在 n 核心上量到序列部分佔 s，同樣的工作給 1 個核心做要多久 */",
    "double gustafson(double s, int n) {",
    "  return s + (1 - s) * n;                /* 平行系統上的時間當 1 */",
    "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    unchanged: ln("double unchanged = 1 - f;"),
    improved: ln("double improved = f / s;"),
    newTime: ln("double newTime = unchanged + improved;"),
    ret: ln("/* speedup = 舊時間 ÷ 新時間 */"),
    limitNone: ln("if (f >= 1) return -1;"),
    limit: ln("return 1 / (1 - f);"),
    mSub: ln("newTime -= f[i];"),
    mAdd: ln("newTime += f[i] / s[i];"),
    pTime: ln("double newTime = (1 - p) + p / n + overhead;"),
    times: ln("while ((1 << times) < n) times++;"),
    ovRet: ln("return times * c;"),
    gus: ln("return s + (1 - s) * n;"),
  };
  // amdahlMulti 與 parallelSpeedup 的 return 1 / newTime; 各有一行，用所在函式往下找
  const after = (start, s) => { for (let i = start; i < CODE.length; i++) if (CODE[i].includes(s)) return i + 1; return 0; };
  L.mRet = after(L.mAdd, "return 1 / newTime;");
  L.pRet = after(L.pTime, "return 1 / newTime;");

  // ---------- 數字格式 ----------
  const num = (x) => {
    if (!isFinite(x)) return "∞";
    const a = Math.abs(x);
    const d = a >= 100 ? 1 : a >= 1 ? 3 : 4;
    return String(Math.round(x * Math.pow(10, d)) / Math.pow(10, d));
  };
  const pct = (x) => String(Math.round(x * 10000) / 100) + "%";

  // 和 C 程式同樣的算法
  const amdahl = (f, s) => 1 / ((1 - f) + f / s);
  const amdahlMulti = (segs) => 1 / segs.reduce((t, g) => t - g.f + g.f / g.s, 1);
  const parallelSpeedup = (p, n, ov) => 1 / ((1 - p) + p / n + ov);
  const doublingOverhead = (n, c) => { let t = 0; while ((1 << t) < n) t++; return t * c; };
  const gustafson = (s, n) => s + (1 - s) * n;

  // ---------- 畫面配置 ----------
  const W = 720, BX = 150, BW = 500;
  const CX = 90, CW = 560, CH = 170;            // 曲線圖：左下角 (CX, cy0)，寬 CW、高 CH

  function niceMax(v) {
    const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    const e = Math.pow(10, Math.floor(Math.log10(v)));
    for (const k of steps) if (k * e >= v) return k * e;
    return 10 * e;
  }

  register("amdahl-calc", function (root) {
    const player = new Player(root, {
      title: "Amdahl's Law Calculator Amdahl 定律計算器",
      width: W, height: 480, code: CODE, wide: true,
      legend: [["default", "沒被改良（時間不變）"], ["compare", "被改良的部分（原本）"], ["found", "改良後"], ["removed", "通訊成本／上限"], ["active", "Gustafson"]],
    });

    // st: { title, right, bars: [{name, segs: [{v, label, state}], text}], scale, chart, rows }
    function frame(caption, line, st) {
      const nodes = [], edges = [], labels = [];
      labels.push({ id: "title", x: 20, y: 20, text: st.title, cls: "title", anchor: "start" });
      if (st.right) labels.push({ id: "right", x: W - 20, y: 20, text: st.right, cls: "ok", anchor: "end" });
      let y = 58;
      (st.bars || []).forEach((bar, k) => {
        labels.push({ id: "bn" + k, x: BX - 12, y, text: bar.name, cls: "strong", anchor: "end" });
        let x = BX;
        bar.segs.forEach((sg, j) => {
          const w = Math.max(sg.v * st.scale, 2);
          nodes.push({ id: `b${bar.key || k}_${sg.key || j}`, label: w >= 56 ? sg.label : "", shape: "box", x: x + w / 2, y, w, h: 28, state: sg.state || "default" });
          x += w;
        });
        labels.push({ id: "bt" + k, x: BX, y: y + 25, text: bar.text, anchor: "start" });
        y += 60;
      });
      (st.rows || []).forEach((t, i) => {
        labels.push({ id: "row" + i, x: 20, y: y - 14 + i * 22, text: t, cls: i === st.rows.length - 1 ? "strong" : "", anchor: "start" });
      });
      if (st.rows && st.rows.length) y += st.rows.length * 22;
      let h = y;
      if (st.chart) h = drawChart(st.chart, y + 14, nodes, edges, labels);
      return { nodes, edges, labels, caption, line, _h: Math.max(h + 10, 200) };
    }

    // chart: { xName, xMax, yMax, series: [{key, fn, state, name}], asym, ideal, cur: {x, y}, xTicks }
    function drawChart(c, top, nodes, edges, labels) {
      const y0 = top + 20 + CH;
      const px = (x) => CX + ((x - c.xMin) / (c.xMax - c.xMin)) * CW;
      const py = (v) => y0 - (Math.min(v, c.yMax) / c.yMax) * CH;
      const dot = (id, x, y, st, r) => nodes.push({ id, label: "", shape: "circle", r: r || 0.5, x, y, state: st || "muted" });
      dot("ax0", CX, y0); dot("axX", CX + CW + 10, y0); dot("axY", CX, top + 4);
      edges.push({ from: "ax0", to: "axX" }, { from: "ax0", to: "axY" });
      labels.push({ id: "axXn", x: CX + CW + 10, y: y0 + 34, text: c.xName, anchor: "end" });
      labels.push({ id: "axYn", x: CX - 8, y: top + 2, text: "speedup", cls: "title", anchor: "end" });
      [0, c.yMax / 2, c.yMax].forEach((v, i) => labels.push({ id: "yt" + i, x: CX - 8, y: py(v), text: num(v), anchor: "end" }));
      c.xTicks.forEach((v, i) => labels.push({ id: "xt" + i, x: px(v), y: y0 + 14, text: String(v) }));
      // 理想線（虛線）
      if (c.ideal) {
        const xe = Math.min(c.xMax, c.yMax);
        dot("id0", px(c.xMin), py(c.xMin)); dot("id1", px(xe), py(xe));
        edges.push({ from: "id0", to: "id1", dashed: true, state: "muted" });
        labels.push({ id: "idn", x: px(xe) + 8, y: py(xe) + 12, text: c.ideal, anchor: "start" });
      }
      // 漸近上限
      if (c.asym && c.asym.v <= c.yMax) {
        dot("as0", px(c.xMin), py(c.asym.v)); dot("as1", CX + CW, py(c.asym.v));
        edges.push({ from: "as0", to: "as1", dashed: true, state: "removed" });
        labels.push({ id: "asn", x: CX + CW, y: py(c.asym.v) - 12, text: c.asym.text, cls: "warn", anchor: "end" });
      }
      // 曲線：取樣點用小圓點連起來
      const K = 48;
      c.series.forEach((sr) => {
        let prev = null;
        for (let i = 0; i <= K; i++) {
          const x = c.xMin + ((c.xMax - c.xMin) * i) / K;
          const v = sr.fn(x);
          if (v > c.yMax * 1.0001) break;
          const id = `${sr.key}${i}`;
          dot(id, px(x), py(v), sr.state, 1.5);
          if (prev) edges.push({ from: prev, to: id, state: sr.state });
          prev = id;
        }
        if (sr.name) {
          const xl = sr.labelAt, vl = sr.fn(xl);
          labels.push({ id: sr.key + "n", x: px(xl), y: py(Math.min(vl, c.yMax)) + (sr.below ? 16 : -14), text: sr.name, cls: "strong", anchor: "end" });
        }
      });
      (c.cur || []).forEach((p, i) => {
        dot("cur" + i, px(p.x), py(p.y), p.state || "found", 6);
        labels.push({ id: "curn" + i, x: px(p.x) + 10, y: py(p.y) + (p.dy || 14), text: p.text, cls: "strong", anchor: "start" });
      });
      return y0 + 36;
    }

    function load(frames) {
      const h = Math.max(...frames.map((f) => f._h || 0));
      player.resize(W, Math.max(260, h));
      frames.forEach((f) => delete f._h);
      player.load(frames);
    }

    // ---------- 單段或多段改良 ----------
    function runAmdahl(segs) {
      const r = new Recorder();
      const F = segs.reduce((a, g) => a + g.f, 0), rest = 1 - F;
      const multi = segs.length > 1;
      const sp = amdahlMulti(segs);
      const newT = 1 / sp;
      const scale = BW / Math.max(1, newT);
      const title = multi ? `${segs.length} 項改良同時做` : `比例 f = ${pct(segs[0].f)} 的時間快 s = ${num(segs[0].s)} 倍`;
      const name = (i) => (multi ? `第 ${i + 1} 項` : "可改良");
      const orig = { name: "原本", key: "o", segs: [{ v: rest, label: `不變 ${pct(rest)}`, key: "u" }].concat(segs.map((g, i) => ({ v: g.f, label: `${name(i)} ${pct(g.f)}`, state: "compare", key: "e" + i }))),
        text: `時間 1 = ${[num(rest)].concat(segs.map((g) => num(g.f))).join(" + ")}` };
      if (rest < 1e-12) orig.segs.shift();
      const bars = [orig];
      const push = (cap, line, extra) => r.push(frame(cap, line, Object.assign({ title, bars: bars.slice(), scale }, extra)));
      push(`把原本的執行時間當成 1。${multi ? `${segs.length} 項改良各自佔原本時間的 ${segs.map((g) => pct(g.f)).join("、")}（彼此不重疊）` : `會被改良的部分佔 <b>${pct(segs[0].f)}</b>`}，剩下 <b>${pct(rest)}</b> 完全沒被改良。比例一定要是<b>執行時間</b>的比例，不是指令數的比例。`, multi ? null : L.unchanged);
      // 逐段縮短
      const afterSegs = orig.segs.map((sg) => Object.assign({}, sg));
      const aBar = { name: "改良後", key: "a", segs: afterSegs, text: "" };
      bars.push(aBar);
      if (!multi) {
        afterSegs.forEach((sg) => { if (sg.key === "e0") sg.state = "compare"; });
        aBar.text = `沒被改良的 ${num(rest)} 原封不動`;
        push(`沒被改良的 1 − f = <b>${num(rest)}</b>：不管 s 多大，這段時間都還在。`, L.unchanged);
      }
      let t = 1;
      segs.forEach((g, i) => {
        const sg = afterSegs.find((x) => x.key === "e" + i);
        sg.v = g.f / g.s; sg.state = "found"; sg.label = `${num(g.f / g.s)}`;
        t = t - g.f + g.f / g.s;
        aBar.text = multi ? `目前時間 = ${num(t)}` : `${num(rest)} + ${num(g.f)} ÷ ${num(g.s)} = ${num(t)}`;
        const slow = g.s < 1 ? `（s < 1 代表這部分<b>變慢</b>了，時間反而變長）` : "";
        push(multi
          ? `${name(i)}：拿掉原本的 ${num(g.f)}，換成 ${num(g.f)} ÷ ${num(g.s)} = <b>${num(g.f / g.s)}</b>${slow}。目前總時間 ${num(t)}。`
          : `被改良的部分快了 ${num(g.s)} 倍，時間從 ${num(g.f)} 變成 f ÷ s = ${num(g.f)} ÷ ${num(g.s)} = <b>${num(g.f / g.s)}</b>${slow}。`,
        multi ? [L.mSub, L.mAdd] : L.improved);
      });
      aBar.text = `新時間 = ${[num(rest)].concat(segs.map((g) => num(g.f / g.s))).join(" + ")} = ${num(newT)}（原本的 ${pct(newT)}）`;
      push(`新時間 = 沒改的 + 各部分改良後的 = <b>${num(newT)}</b>，也就是原本的 ${pct(newT)}，${newT <= 1 ? `時間<b>減少 ${pct(1 - newT)}</b>` : `時間<b>增加 ${pct(newT - 1)}</b>`}。注意「時間減少多少 %」和「快幾倍」是兩件事。`, multi ? L.mAdd : L.newTime);
      const right = `speedup ${num(sp)}`;
      push(`speedup = 舊時間 ÷ 新時間 = 1 ÷ ${num(newT)} = <b>${num(sp)}</b> 倍${sp < 1 ? "（小於 1，整體變慢）" : ""}。${multi ? "" : `被改良的部分自己快了 ${num(segs[0].s)} 倍，整體只快 ${num(sp)} 倍。`}`, multi ? L.mRet : L.ret, { right });
      // 上限
      const lim = rest > 1e-12 ? 1 / rest : Infinity;
      if (isFinite(lim)) {
        bars.push({ name: "上限", key: "l", segs: [{ v: rest, label: `不變 ${pct(rest)}`, key: "u" }].concat(segs.map((g, i) => ({ v: 0, label: "", state: "ghost", key: "e" + i }))),
          text: `被改良的都變成 0，只剩 ${num(rest)}：最多快 1 ÷ ${num(rest)} = ${num(lim)} 倍` });
        push(`再極端一點：就算被改良的部分完全不花時間（s → ∞），也還剩 ${num(rest)}，整體<b>最多</b>快 1 ÷ (1 − ${multi ? "Σf" : "f"}) = <b>${num(lim)}</b> 倍。要快超過 ${num(lim)} 倍，只改這${multi ? "幾" : ""}部分是不可能的。`, L.limit, { right: `${right}，上限 ${num(lim)}` });
      } else {
        push(`f = 100%：整個程式都被改良，沒有「不變的部分」，所以整體就快 s = ${num(sp)} 倍，沒有上限。只要還有一點點沒被改良，就會出現上限 1 ÷ (1 − f)。`, L.limitNone, { right });
      }
      if (multi) {
        const rows = segs.map((g, i) => `只做${name(i)}（${pct(g.f)} 快 ${num(g.s)} 倍）：${num(amdahl(g.f, g.s))} 倍`);
        rows.push(`全部一起做：${num(sp)} 倍（不是各自 speedup 相乘或相加）`);
        const best = segs.reduce((b, g, i) => (amdahl(g.f, g.s) > amdahl(segs[b].f, segs[b].s) ? i : b), 0);
        push(`如果只能選一項：各自代入公式，<b>${name(best)}</b> 最好（${num(amdahl(segs[best].f, segs[best].s))} 倍）。倍數大不一定贏，比例大才是關鍵。全部一起做時要把新時間加起來再取倒數，不能把各自的 speedup 相乘。`, null, { right: `speedup ${num(sp)}`, rows });
        return r.frames;
      }
      // 曲線 speedup–s
      const f = segs[0].f, s = segs[0].s;
      const xMax = Math.max(20, niceMax(s * 1.5));
      const yMax = niceMax(Math.max(isFinite(lim) ? lim * 1.1 : amdahl(f, xMax), sp * 1.1, 1.2));
      const xTicks = [1].concat([0.25, 0.5, 0.75, 1].map((k) => Math.round(xMax * k)));
      const s2 = s * 2, sp2 = amdahl(f, s2);
      const chart = { xName: "被改良部分的加速倍數 s", xMin: 1, xMax, yMax, xTicks,
        series: [{ key: "c", fn: (x) => amdahl(f, x), state: "compare" }],
        asym: isFinite(lim) ? { v: lim, text: `上限 1 ÷ (1 − f) = ${num(lim)}` } : null,
        cur: s >= 1 && s <= xMax ? [{ x: s, y: sp, text: `s = ${num(s)}：${num(sp)}` }] : [] };
      const rightL = isFinite(lim) ? `speedup ${num(sp)}，上限 ${num(lim)}` : right;
      push(`把 s 從 1 開始增加，畫出整體 speedup：一開始上升很快，之後越來越平，貼著紅色虛線 ${isFinite(lim) ? num(lim) : ""} 卻永遠碰不到。${s >= 1 ? `s 再加倍到 ${num(s2)}，整體只從 ${num(sp)} 變成 ${num(sp2)}（多 ${pct(sp2 / sp - 1)}）。` : "s < 1 是變慢，不在這張圖的範圍。"}`, L.limit, { right: rightL, chart });
      push(`結論：要讓整體快，先找<b>佔時間最多</b>的部分（f 大），再想怎麼加速它；f 小的部分 s 再大也沒用。改上面的數字再按「計算」，多段用逗號隔開，例如 <code>0.2:4, 0.1:2</code>。`, null, { right: rightL, chart });
      return r.frames;
    }

    // ---------- 平行化 ----------
    function runParallel(p, n, c) {
      const r = new Recorder();
      const ov = doublingOverhead(n, c), sp = parallelSpeedup(p, n, ov), newT = 1 / sp;
      const scale = BW;
      const title = `可平行 p = ${pct(p)}，${n} 個核心${c > 0 ? `，每加倍通訊 +${pct(c)}` : ""}`;
      const orig = { name: "1 核心", key: "o", segs: [{ v: 1 - p, label: `循序 ${pct(1 - p)}`, key: "u" }, { v: p, label: `可平行 ${pct(p)}`, state: "compare", key: "e0" }], text: `時間 1 = 循序 ${num(1 - p)} + 可平行 ${num(p)}` };
      if (p >= 1) orig.segs.shift();
      if (p <= 0) orig.segs.pop();
      const bars = [orig];
      const push = (cap, line, extra) => r.push(frame(cap, line, Object.assign({ title, bars: bars.slice(), scale }, extra)));
      push(`平行化是 Amdahl 定律最常見的用法：可以平行的部分 p 就是「被改良的部分」，核心數 n 就是加速倍數 s。原本 1 個核心的時間當 1，其中 <b>${pct(1 - p)}</b> 只能一個核心做（循序），<b>${pct(p)}</b> 可以平均分給 ${n} 個核心。`, L.pTime);
      const aSegs = orig.segs.map((sg) => Object.assign({}, sg));
      const aBar = { name: `${n} 核心`, key: "a", segs: aSegs, text: "" };
      bars.push(aBar);
      const ps = aSegs.find((x) => x.key === "e0");
      if (ps) { ps.v = p / n; ps.state = "found"; ps.label = num(p / n); }
      aBar.text = `${num(1 - p)} + ${num(p)} ÷ ${n} = ${num(1 - p + p / n)}`;
      push(`可平行的 ${num(p)} 平均分給 ${n} 個核心，每個核心做 p ÷ n = <b>${num(p / n)}</b>，大家同時做完；循序的 ${num(1 - p)} 還是只有一個核心能做，其他核心在等。`, L.pTime);
      if (ov > 0) {
        let tms = 0; while ((1 << tms) < n) tms++;
        aSegs.push({ v: ov, label: `通訊 ${num(ov)}`, state: "removed", key: "ov" });
        aBar.text = `${num(1 - p)} + ${num(p / n)} + 通訊 ${num(ov)} = ${num(newT)}`;
        push(`核心之間要交換資料、同步。從 1 到 ${n} 個核心加倍了 ${tms} 次，每次多 ${pct(c)}，通訊成本 = ${tms} × ${num(c)} = <b>${num(ov)}</b>（紅色），這段是單核心時沒有的。`, [L.times, L.ovRet]);
      }
      const eff = sp / n;
      push(`speedup = 1 ÷ ${num(newT)} = <b>${num(sp)}</b> 倍；效率 = speedup ÷ n = ${pct(eff)}，${eff < 0.999 ? `平均每個核心有 ${pct(1 - eff)} 的時間沒在做有用的事` : "每個核心都沒有閒著"}。`, L.pRet, { right: `speedup ${num(sp)}` });
      const lim = p < 1 ? 1 / (1 - p) : Infinity;
      if (isFinite(lim)) {
        bars.push({ name: "n → ∞", key: "l", segs: [{ v: 1 - p, label: `循序 ${pct(1 - p)}`, key: "u" }, { v: 0, label: "", state: "ghost", key: "e0" }], text: `核心再多，循序的 ${num(1 - p)} 也省不掉：最多 ${num(lim)} 倍${c > 0 ? "（還沒算通訊）" : ""}` });
        push(`核心無限多時，可平行的部分趨近 0，只剩循序的 ${num(1 - p)}：<b>上限 = 1 ÷ (1 − p) = ${num(lim)}</b> 倍。${c > 0 ? "有通訊成本時更糟：核心多到某個程度，通訊增加的比平行省下的還多，speedup 反而下降。" : ""}`, L.pTime, { right: `speedup ${num(sp)}，上限 ${num(lim)}` });
      }
      // 曲線 speedup–n
      const fn = (x) => parallelSpeedup(p, x, doublingOverheadReal(x, c));
      let peak = 0, peakN = 1;               // 只比 2 的冪次，和 C 程式的 doublingOverhead() 一致
      for (let k = 1; k <= 1024; k *= 2) { const v = parallelSpeedup(p, k, doublingOverhead(k, c)); if (v > peak + 1e-12) { peak = v; peakN = k; } }
      let xMax = [8, 16, 32, 64, 128, 256, 512, 1024].find((v) => v >= n * 1.5) || 1024;
      if (c > 0) xMax = Math.max(xMax, Math.min(1024, peakN * 4));   // 有通訊成本時，讓最高點和之後的下降都看得到
      const yMax = niceMax(Math.max(Math.min(isFinite(lim) ? lim * 1.1 : xMax, xMax), sp * 1.1, 2));
      const xTicks = [1].concat([0.25, 0.5, 0.75, 1].map((k) => Math.round(xMax * k)));
      const chart = { xName: "核心數 n", xMin: 1, xMax, yMax, xTicks, ideal: "理想：快 n 倍",
        series: [{ key: "c", fn, state: "compare" }],
        asym: isFinite(lim) ? { v: lim, text: `上限 1 ÷ (1 − p) = ${num(lim)}` } : null,
        cur: [{ x: n, y: sp, text: `n = ${n}：${num(sp)}` }] };
      let tail;
      if (p >= 1) tail = "整個程式都能平行、又沒有通訊成本時，speedup 就是 n，曲線和理想線重疊。只要有一點循序部分，曲線就會往下彎。";
      else if (p <= 0) tail = "完全沒有可平行的部分，核心再多 speedup 都是 1。";
      else {
        const n2 = n * 2, sp2 = parallelSpeedup(p, n2, doublingOverhead(n2, c));
        tail = `核心數從 ${n} 加倍到 ${n2}，speedup ${sp2 >= sp ? `只從 ${num(sp)} 變成 ${num(sp2)}` : `反而從 ${num(sp)} 掉到 ${num(sp2)}`}。`;
        if (c > 0) tail += peakN < 1024 ? `有通訊成本時，n 取 2 的冪次中以 <b>n = ${peakN}</b> 最高（${num(peak)} 倍），之後通訊增加的比平行省下的多，曲線往下掉。` : `通訊成本還不夠大，到 n = 1024 曲線都還在上升，但已經比沒有通訊時低。`;
      }
      push(`speedup–n 曲線（灰色虛線是理想的「n 個核心快 n 倍」${isFinite(lim) ? "，紅色虛線是上限" : ""}）。${tail}`, L.pRet, { right: `speedup ${num(sp)}`, chart });
      return r.frames;
    }
    // 曲線用連續的 log2(n)，讓線條平滑；整數點和 C 程式的進位版本在 2 的冪次相同
    const doublingOverheadReal = (x, c) => Math.log2(Math.max(1, x)) * c;

    // ---------- Gustafson 對照 ----------
    function runGustafson(p, n) {
      const r = new Recorder();
      const s = 1 - p, g = gustafson(s, n), a = parallelSpeedup(p, n, 0);
      const scale = BW / Math.max(g, 1);
      const title = `Gustafson：在 ${n} 核心上量到循序佔 ${pct(s)}`;
      const bars = [{ name: `${n} 核心`, key: "o", segs: [{ v: s, label: `循序 ${num(s)}`, key: "u" }, { v: p, label: `平行 ${num(p)}`, state: "compare", key: "e0" }], text: `在 ${n} 核心上實際跑的時間當 1` }];
      const push = (cap, line, extra) => r.push(frame(cap, line, Object.assign({ title, bars: bars.slice(), scale }, extra)));
      push(`Gustafson 定律換一個角度：核心變多時，我們通常會<b>把問題做大</b>，讓執行時間差不多。這次的比例是在 <b>${n} 核心的系統上量的</b>：時間 1 裡，循序 ${pct(s)}、平行 ${pct(p)}（${n} 個核心同時在做）。`, null);
      bars.push({ name: "1 核心", key: "a", segs: [{ v: s, label: `循序 ${num(s)}`, key: "u" }, { v: p * n, label: `平行 ${num(p)} × ${n}`, state: "active", key: "e0" }], text: `同樣的工作給 1 個核心：${num(s)} + ${num(p)} × ${n} = ${num(g)}` });
      push(`如果把<b>同樣大</b>的工作交給 1 個核心：循序部分一樣是 ${num(s)}，平行部分原本是 ${n} 個核心各做 ${num(p)}，1 個核心要做 ${num(p)} × ${n} = <b>${num(p * n)}</b>。`, L.gus);
      push(`scaled speedup = 1 核心的時間 ÷ ${n} 核心的時間 = s + (1 − s) × n = <b>${num(g)}</b> 倍，隨 n <b>線性</b>成長，沒有上限。`, L.gus, { right: `Gustafson ${num(g)}` });
      push(`對照 Amdahl：如果把同一個數字 ${pct(s)} 當成「在<b>單核心</b>上量的循序比例」、問題大小固定，speedup = 1 ÷ (${num(s)} + ${num(p)} ÷ ${n}) = <b>${num(a)}</b> 倍。兩條定律不矛盾：Amdahl 固定問題大小（strong scaling），Gustafson 固定每個核心的工作量（weak scaling），比例量的地方不同。`, L.pRet, { right: `Gustafson ${num(g)}、Amdahl ${num(a)}` });
      const xMax = [8, 16, 32, 64, 128, 256, 512, 1024].find((v) => v >= n * 1.5) || 1024;
      const yMax = niceMax(Math.max(gustafson(s, xMax), 2));
      const xTicks = [1].concat([0.25, 0.5, 0.75, 1].map((k) => Math.round(xMax * k)));
      const lim = s > 0 ? 1 / s : Infinity;
      const chart = { xName: "核心數 n", xMin: 1, xMax, yMax, xTicks,
        series: [{ key: "g", fn: (x) => gustafson(s, x), state: "active", name: "Gustafson", labelAt: xMax * 0.72 },
          { key: "c", fn: (x) => parallelSpeedup(p, x, 0), state: "compare", name: "Amdahl", labelAt: xMax, below: true }],
        asym: isFinite(lim) ? { v: lim, text: `Amdahl 上限 ${num(lim)}` } : null,
        cur: [{ x: n, y: g, text: `${num(g)}`, state: "active", dy: 16 }, { x: n, y: a, text: `${num(a)}` }] };
      push(`兩條曲線放在一起：Gustafson（橘）是直線，${isFinite(lim) ? `Amdahl（藍）被 1 ÷ s = ${num(lim)} 壓住` : "s = 0 時兩條都是 n，完全重疊"}。考題給比例時，先看清楚是<b>單核心上量的</b>（用 Amdahl）還是<b>平行系統上量的</b>（用 Gustafson）。`, L.gus, { right: `Gustafson ${num(g)}、Amdahl ${num(a)}`, chart });
      return r.frames;
    }

    // ---------- 輸入 ----------
    const field = (lab, val, w, ph) => {
      const s = document.createElement("span");
      s.textContent = lab;
      player.toolbar.appendChild(s);
      return ui.input(player, { value: val, width: w, placeholder: ph || lab });
    };
    const inp = {
      segs: field("比例:倍數", "0.4:10", 150, "0.4:10 或 0.2:4, 0.1:2"),
      p: field("可平行 p", "0.9", 50),
      n: field("核心 n", "16", 50),
      c: field("每加倍通訊 %", "0", 40),
    };
    const bad = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.resize(W, 260);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    };
    const NUM = /^\d+(\.\d+)?%?$/;
    const frac = (t) => (t.endsWith("%") ? Number(t.slice(0, -1)) / 100 : Number(t));

    function readSegs() {
      const items = inp.segs.value.split(/[,，]/).map((t) => t.trim()).filter((t) => t !== "");
      if (items.length < 1 || items.length > 4) return bad(inp.segs, "請輸入 1～4 段「比例:倍數」，用逗號隔開，例如 0.4:10 或 0.2:4, 0.1:2。");
      const segs = [];
      for (const it of items) {
        const m = it.split(/[:：]/).map((t) => t.trim());
        if (m.length !== 2 || !NUM.test(m[0]) || !/^\d+(\.\d+)?$/.test(m[1])) return bad(inp.segs, `「${esc(it)}」看不懂：每段寫成「比例:倍數」，比例可寫 0.4 或 40%，倍數是正數。`);
        const f = frac(m[0]), s = Number(m[1]);
        if (!(f > 0 && f <= 1)) return bad(inp.segs, "比例要大於 0、不超過 1（或 100%）。");
        if (!(s >= 0.1 && s <= 10000)) return bad(inp.segs, "加速倍數請輸入 0.1～10000；小於 1 代表那部分變慢。");
        segs.push({ f, s });
      }
      const F = segs.reduce((a, g) => a + g.f, 0);
      if (F > 1 + 1e-9) return bad(inp.segs, `各段比例加起來是 ${pct(F)}，超過 100%。多項改良的比例必須都是原本總時間的比例，而且彼此不重疊。`);
      return segs;
    }
    function readPar(needC) {
      const pt = inp.p.value.trim();
      if (!NUM.test(pt) || !(frac(pt) >= 0 && frac(pt) <= 1)) return bad(inp.p, "可平行比例 p 請輸入 0～1（或 0%～100%），例如 0.9。");
      const nt = inp.n.value.trim();
      if (!/^\d+$/.test(nt) || Number(nt) < 1 || Number(nt) > 1024) return bad(inp.n, "核心數 n 請輸入 1～1024 的整數。");
      let c = 0;
      if (needC) {
        const ct = inp.c.value.trim();
        if (ct !== "" && (!/^\d+(\.\d+)?$/.test(ct) || Number(ct) > 20)) return bad(inp.c, "每加倍增加的通訊成本請輸入 0～20（單位 %，原本時間的百分比），空白當 0。");
        c = ct === "" ? 0 : Number(ct) / 100;
      }
      return { p: frac(pt), n: Number(nt), c };
    }
    const goA = () => { const s = readSegs(); if (s) load(runAmdahl(s)); };
    const goP = () => { const v = readPar(true); if (v) load(runParallel(v.p, v.n, v.c)); };
    const goG = () => { const v = readPar(false); if (v) load(runGustafson(v.p, v.n)); };
    const set = (v) => Object.keys(v).forEach((k) => (inp[k].value = v[k]));
    ui.button(player, "計算", goA);
    ui.button(player, "平行化", goP);
    ui.button(player, "Gustafson 對照", goG);
    ui.button(player, "40% 快 10 倍", () => { set({ segs: "0.4:10" }); goA(); }, "ghost");
    ui.button(player, "二選一", () => { set({ segs: "0.6:1.5, 0.15:8" }); goA(); }, "ghost");
    ui.button(player, "能快 2 倍嗎", () => { set({ p: "0.4", n: "64", c: "0" }); goP(); }, "ghost");
    ui.button(player, "加通訊成本", () => { set({ p: "0.9", n: "32", c: "0.5" }); goP(); }, "ghost");
    inp.segs.addEventListener("keydown", (e) => e.key === "Enter" && goA());
    [inp.p, inp.n, inp.c].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && goP()));

    const demo = runAmdahl([{ f: 0.4, s: 10 }]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：佔原本時間 40% 的部分快 10 倍，逐步算出新時間 0.64、speedup 1.5625 和上限 1.667，最後畫出 speedup–s 曲線。「比例:倍數」可以輸入多段（逗號隔開）；「平行化」用 p 和 n 算 n 核心的 speedup；「Gustafson 對照」把 p 當成在 n 核心上量的比例。";
    const h = Math.max(...demo.map((f) => f._h || 0));
    demo.forEach((f) => delete f._h);
    player.resize(W, Math.max(260, h));
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, st, h) => ({ id, label, shape: "box", x, y, w, h: h || 30, state: st || "default" });
  function hbar(nodes, labels, id, y, name, segs, txt, X0, S) {
    let x = X0;
    segs.forEach(([lab, v, st], j) => {
      const w = Math.max(v * S, 2);
      nodes.push(box(`${id}${j}`, w >= 50 ? lab : "", x + w / 2, y, w, st));
      x += w;
    });
    labels.push({ id: id + "n", x: X0 - 12, y, text: name, cls: "strong", anchor: "end" });
    if (txt) labels.push({ id: id + "t", x: x + 12, y, text: txt, anchor: "start" });
  }

  // 圖 1：改良前、後與上限
  figure("amdahl-before-after", () => {
    const nodes = [], labels = [], X0 = 120, S = 400;
    hbar(nodes, labels, "a", 60, "原本", [["不變 0.7", 0.7], ["可改良 0.3", 0.3, "compare"]], "時間 1", X0, S);
    hbar(nodes, labels, "b", 120, "s = 3", [["不變 0.7", 0.7], ["", 0.1, "found"]], "0.8 → 快 1.25 倍", X0, S);
    hbar(nodes, labels, "c", 180, "s = 30", [["不變 0.7", 0.7], ["", 0.01, "found"]], "0.71 → 快 1.408 倍", X0, S);
    hbar(nodes, labels, "d", 240, "s → ∞", [["不變 0.7", 0.7]], "0.7 → 最多 1.429 倍", X0, S);
    labels.push({ id: "h", x: 20, y: 22, text: "長條 = 執行時間（原本當 1），f = 0.3", cls: "title", anchor: "start" });
    labels.push({ id: "w", x: 350, y: 286, text: "s 從 3 變成 30（10 倍），整體只從 1.25 進步到 1.408", cls: "warn" });
    return { width: 700, height: 306, nodes, labels, edges: [] };
  });

  // 圖 2：指令比例 vs 時間比例
  figure("amdahl-inst-vs-time", () => {
    const nodes = [], labels = [], X0 = 150, S = 440;
    hbar(nodes, labels, "a", 64, "指令數", [["FP 20%", 0.2, "compare"], ["其他 80%", 0.8]], "", X0, S);
    hbar(nodes, labels, "b", 140, "時間（cycle）", [["FP 1.2 ÷ 2.4 = 50%", 0.5, "compare"], ["其他 50%", 0.5]], "", X0, S);
    labels.push({ id: "at", x: X0, y: 90, text: "FP 的 CPI = 6、其他 CPI = 1.5", anchor: "start" });
    labels.push({ id: "bt", x: X0, y: 166, text: "FP 貢獻 0.2 × 6 = 1.2，其他 0.8 × 1.5 = 1.2，平均 CPI 2.4", anchor: "start" });
    labels.push({ id: "h", x: 20, y: 22, text: "同一個程式的兩種比例", cls: "title", anchor: "start" });
    labels.push({ id: "w", x: 370, y: 208, text: "Amdahl 定律的 f 要用下面那條：50%，不是 20%", cls: "warn" });
    return { width: 700, height: 228, nodes, labels, edges: [] };
  });

  // 圖 3、4 共用：曲線圖（log：橫軸對數刻度；否則線性），每條曲線的名稱寫在右端
  function curveFig(opt) {
    const nodes = [], edges = [], labels = [];
    const X0 = 64, Y0 = opt.h - 50, PW = 450, PH = opt.h - 100;
    const px = (n) => X0 + (opt.log ? Math.log2(n) / Math.log2(opt.xMax) : (n - 1) / (opt.xMax - 1)) * PW;
    const py = (v) => Y0 - (Math.min(v, opt.yMax) / opt.yMax) * PH;
    const dot = (id, x, y, st, r) => nodes.push({ id, label: "", shape: "circle", r: r || 0.5, x, y, state: st || "muted" });
    dot("o", X0, Y0); dot("xe", X0 + PW + 10, Y0); dot("ye", X0, Y0 - PH - 10);
    edges.push({ from: "o", to: "xe" }, { from: "o", to: "ye" });
    opt.xTicks.forEach((v, i) => labels.push({ id: "xt" + i, x: px(v), y: Y0 + 16, text: String(v) }));
    opt.yTicks.forEach((v, i) => labels.push({ id: "yt" + i, x: X0 - 8, y: py(v), text: String(v), anchor: "end" }));
    labels.push({ id: "xn", x: X0 + PW + 10, y: Y0 + 36, text: opt.log ? "核心數 n（對數刻度）" : "核心數 n", anchor: "end" });
    labels.push({ id: "yn", x: X0 + 8, y: Y0 - PH - 10, text: "speedup", cls: "title", anchor: "start" });
    opt.series.forEach((sr) => {
      let prev = null, last = null;
      for (let i = 0; i <= 40; i++) {
        const n = opt.log ? Math.pow(2, (Math.log2(opt.xMax) * i) / 40) : 1 + ((opt.xMax - 1) * i) / 40;
        const v = sr.fn(n);
        if (v > opt.yMax * 1.0001) break;
        const id = sr.key + i;
        dot(id, px(n), py(v), sr.state, 1.5);
        if (prev) edges.push({ from: prev, to: id, state: sr.state, dashed: !!sr.dashed });
        prev = id; last = [px(n), py(v)];
      }
      const lx = sr.lx != null ? sr.lx : last[0] + 12, ly = sr.ly != null ? sr.ly : last[1] + (sr.dy || 0);
      labels.push({ id: sr.key + "n", x: lx, y: ly, text: sr.name, cls: sr.cls != null ? sr.cls : "strong", anchor: sr.anchor || "start" });
    });
    (opt.notes || []).forEach((t, i) => labels.push(Object.assign({ id: "note" + i }, t)));
    return { width: 700, height: opt.h, nodes, edges, labels };
  }
  figure("amdahl-speedup-n", () => curveFig({
    h: 330, log: true, xMax: 1024, xTicks: [1, 4, 16, 64, 256, 1024], yMax: 100, yTicks: [0, 20, 50, 100],
    series: [
      { key: "i", fn: (n) => n, state: "muted", dashed: true, name: "理想：快 n 倍", lx: 300, ly: 60, cls: "", anchor: "end" },
      { key: "a", fn: (n) => parallelSpeedup(0.99, n, 0), state: "found", name: "p = 99%：91.2" },
      { key: "b", fn: (n) => parallelSpeedup(0.95, n, 0), state: "compare", name: "p = 95%：19.6", dy: -8 },
      { key: "c", fn: (n) => parallelSpeedup(0.9, n, 0), state: "active", name: "p = 90%：9.9", dy: 8 },
    ],
    notes: [{ x: 680, y: 40, text: "n = 1024 時的 speedup", cls: "title", anchor: "end" }],
  }));
  figure("amdahl-vs-gustafson", () => curveFig({
    h: 300, xMax: 64, xTicks: [1, 16, 32, 48, 64], yMax: 60, yTicks: [0, 10, 30, 60],
    series: [
      { key: "i", fn: (n) => n, state: "muted", dashed: true, name: "理想：快 n 倍", lx: 300, ly: 90, cls: "", anchor: "end" },
      { key: "g", fn: (n) => gustafson(0.1, n), state: "active", name: "Gustafson：57.7" },
      { key: "a", fn: (n) => parallelSpeedup(0.9, n, 0), state: "compare", name: "Amdahl：8.77" },
    ],
    notes: [{ x: 680, y: 40, text: "n = 64 時的 speedup", cls: "title", anchor: "end" }],
  }));
})();
