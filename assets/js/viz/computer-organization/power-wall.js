/* =====================================================================
   Power Wall and Multicore（功耗牆與多核心）主題的圖與動畫
   - power-calc    : 輸入電壓、頻率的調整比例、核心數、可平行比例與漏電比例，
                     逐步算出新的功耗、執行時間、能量，長條圖比較調整前後
   - dennard-scale : 每一代尺寸縮小 1/k，比較電壓有沒有跟著降時功率密度怎麼變
   - 靜態圖：時脈與功耗的趨勢（示意）、一次切換的能量、race-to-idle、同功耗下的雙核心
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/computer-organization/power-wall.c 原封不動取出（.work/build_js.py 產生）
  const CODES = {
    "calc": [
      "/* 原本是 1 顆核心：總功耗當 1（其中 s 是漏電功耗），時間當 1，可平行的時間比例是 p。",
      "   調整後電壓變成 vr 倍、頻率變成 fr 倍、用 k 顆核心；沒在工作的核心 power gating */",
      "Result scaleDesign(double vr, double fr, int k, double p, double s) {",
      "  Result r;",
      "  double dyn = (1 - s) * vr * vr * fr;   /* 每顆核心的動態功耗：∝ V² f */",
      "  double stat = s * vr;                  /* 每顆核心的漏電功耗：簡化成 ∝ V */",
      "  double core = dyn + stat;              /* 一顆核心工作時的功耗 */",
      "  double tSerial = (1 - p) / fr;         /* 循序部分：只有 1 顆核心在跑 */",
      "  double tPar = p / (k * fr);            /* 平行部分：k 顆核心分工 */",
      "  r.time = tSerial + tPar;",
      "  r.energy = core * tSerial + k * core * tPar;",
      "  r.peak = k * core;",
      "  r.avg = r.energy / r.time;             /* 平均功耗 = 能量 ÷ 時間 */",
      "  r.edp = r.energy * r.time;",
      "  return r;",
      "}"
    ],
    "dennard": [
      "/* 只看比例：電容、電壓、頻率各變成原本的 cr、vr、fr 倍，功耗變成幾倍 */",
      "double powerRatio(double cr, double vr, double fr) {",
      "  return cr * vr * vr * fr;",
      "}",
      "",
      "/* Dennard scaling：每一代尺寸變成 1/k，走 gen 代之後單位面積的功耗（功率密度）變成幾倍",
      "   vScale = 1 表示電壓跟著縮小；fScale = 1 表示時脈跟著提高 k 倍 */",
      "double powerDensity(double k, int gen, int vScale, int fScale) {",
      "  double density = 1;",
      "  for (int g = 0; g < gen; g++) {",
      "    double vr = vScale ? 1 / k : 1;      /* 電壓跟著縮小，或卡住不動 */",
      "    double fr = fScale ? k : 1;          /* 電晶體變小變快，時脈提高 k 倍 */",
      "    double perTr = powerRatio(1 / k, vr, fr); /* 每顆電晶體：電容變成 1/k */",
      "    density *= perTr * k * k;            /* 單位面積的電晶體數變成 k² 倍 */",
      "  }",
      "  return density;",
      "}"
    ]
  };

  // ---------- 數字格式 ----------
  const num = (x, d) => {
    if (!isFinite(x)) return "∞";
    if (d === undefined) d = Math.abs(x) >= 100 ? 1 : Math.abs(x) >= 10 ? 2 : 4;
    return String(Math.round(x * Math.pow(10, d)) / Math.pow(10, d));
  };
  const pct = (x) => String(Math.round(x * 1000) / 10) + "%";
  const times = (x) => num(x, 3) + " 倍";

  // 和 C 程式同樣的算法
  function scaleDesign(vr, fr, k, p, s) {
    const dyn = (1 - s) * vr * vr * fr, stat = s * vr, core = dyn + stat;
    const tSerial = (1 - p) / fr, tPar = p / (k * fr);
    const time = tSerial + tPar, energy = core * tSerial + k * core * tPar;
    return { dyn, stat, core, tSerial, tPar, time, energy, peak: k * core, avg: energy / time, edp: energy * time };
  }
  const powerRatio = (cr, vr, fr) => cr * vr * vr * fr;

  // ---------- 共用：讀數字輸入 ----------
  function field(player, lab, val, w) {
    const s = document.createElement("span");
    s.textContent = lab;
    player.toolbar.appendChild(s);
    return ui.input(player, { value: val, width: w, placeholder: lab });
  }
  function flash(el) {
    el.classList.add("is-error");
    setTimeout(() => el.classList.remove("is-error"), 700);
  }

  /* =================================================================
     動畫一：功耗、時間、能量計算器
     ================================================================= */
  const W = 720, BX = 170, BW = 380;

  register("power-calc", function (root) {
    const CODE = CODES.calc;
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
    const L = {
      sig: ln("Result scaleDesign("),
      dyn: ln("double dyn ="), stat: ln("double stat ="), core: ln("double core ="),
      ts: ln("double tSerial ="), tp: ln("double tPar ="), time: ln("r.time = tSerial"),
      energy: ln("r.energy ="), peak: ln("r.peak ="), avg: ln("r.avg ="), edp: ln("r.edp ="),
    };
    const player = new Player(root, {
      title: "Power, Time and Energy Calculator 功耗、時間與能量計算器",
      width: W, height: 470, code: CODE, wide: true,
      legend: [["g1", "動態功耗／能量"], ["g2", "漏電功耗／能量"], ["g3", "循序部分的時間"], ["g4", "平行部分的時間"],
        ["active", "這一步算出的值"], ["found", "調整後（算完）"]],
    });

    // st: { title, scale, groups: [{name, bars: [{key, name, segs: [{key, v, tone, label}], state, text}]}], rows }
    function frame(caption, line, st) {
      const nodes = [], labels = [];
      labels.push({ id: "title", x: 20, y: 20, text: st.title, cls: "title", anchor: "start" });
      let y = 58;
      st.groups.forEach((g, gi) => {
        const y0 = y;
        g.bars.forEach((b, bi) => {
          labels.push({ id: `bn${gi}_${bi}`, x: BX - 10, y, text: b.name, anchor: "end" });
          if (b.segs) {
            let x = BX;
            b.segs.forEach((sg) => {
              const w = Math.max(sg.v * st.scale, sg.v > 0 ? 3 : 0);
              if (w <= 0) return;
              nodes.push({ id: `seg_${b.key}_${sg.key}`, label: w >= 74 ? sg.label : "", shape: "box", x: x + w / 2, y, w, h: 26, state: b.state || "default", tone: sg.tone });
              x += w;
            });
            labels.push({ id: `bv${gi}_${bi}`, x: x + 8, y, text: b.text, cls: b.state === "default" ? "" : "strong", anchor: "start" });
          }
          y += 32;
        });
        labels.push({ id: "gn" + gi, x: 20, y: (y0 + y - 32) / 2, text: g.name, cls: "strong", anchor: "start" });
        y += 14;
      });
      // 計算過程：兩欄
      (st.rows || []).forEach((t, i) => {
        const col = i < 5 ? 0 : 1, row = i % 5;
        labels.push({ id: "row" + i, x: 20 + col * 350, y: y + 6 + row * 22, text: t, anchor: "start", cls: i === st.rows.length - 1 ? "ok" : "" });
      });
      return { nodes, edges: [], labels, caption, line };
    }

    function run(o) {
      const vr = 1 - o.v / 100, fr = 1 - o.f / 100, k = o.k, p = o.p / 100, s = o.s / 100;
      const R = scaleDesign(vr, fr, k, p, s);
      const r = new Recorder();
      const maxV = Math.max(1, R.peak, R.time, R.energy);
      const scale = BW / maxV;
      const title = `V ×${num(vr, 4)}、f ×${num(fr, 4)}、${k} 顆核心、可平行 p = ${pct(p)}、漏電 s = ${pct(s)}`;
      const rows = [];
      // 調整前的長條：功耗 1（動態 1 − s、漏電 s）、時間 1（循序 1 − p、平行 p）、能量 1
      const before = {
        power: { key: "p0", name: "調整前", segs: [{ key: "d", v: 1 - s, tone: "g1", label: `動態 ${num(1 - s, 2)}` }, { key: "s", v: s, tone: "g2", label: `漏電 ${num(s, 2)}` }], text: "1" },
        time: { key: "t0", name: "調整前", segs: [{ key: "a", v: 1 - p, tone: "g3", label: `循序 ${num(1 - p, 2)}` }, { key: "b", v: p, tone: "g4", label: `平行 ${num(p, 2)}` }], text: "1" },
        energy: { key: "e0", name: "調整前", segs: [{ key: "d", v: 1 - s, tone: "g1", label: `動態 ${num(1 - s, 2)}` }, { key: "s", v: s, tone: "g2", label: `漏電 ${num(s, 2)}` }], text: "1" },
      };
      const after = { peak: { key: "p1", name: "調整後（峰值）" }, avg: { key: "p2", name: "調整後（平均）" }, time: { key: "t1", name: "調整後" }, energy: { key: "e1", name: "調整後" } };
      const snap = () => [
        { name: "功耗", bars: [before.power, Object.assign({}, after.peak), Object.assign({}, after.avg)] },
        { name: "時間", bars: [before.time, Object.assign({}, after.time)] },
        { name: "能量", bars: [before.energy, Object.assign({}, after.energy)] },
      ];
      const push = (cap, line) => r.push(frame(cap, line, { title, scale, groups: snap(), rows: rows.slice() }));
      const powerSegs = (m, d, st) => [{ key: "d", v: m * d, tone: "g1", label: `動態 ${num(m * d, 2)}` }, { key: "s", v: m * st, tone: "g2", label: `漏電 ${num(m * st, 2)}` }];

      push(`把<b>原本單核心</b>的總功耗當成 1（動態 ${num(1 - s, 2)}、漏電 ${num(s, 2)}），執行時間也當成 1（循序 ${num(1 - p, 2)}、可平行 ${num(p, 2)}），所以原本的能量 = 1 × 1 = 1。接下來調整電壓、頻率、核心數，看三者各變成幾倍。`, L.sig);

      // 動態功耗
      rows.push(`dyn = ${num(1 - s, 2)} × ${num(vr, 4)}² × ${num(fr, 4)} = ${num(R.dyn)}`);
      push(`每顆核心的動態功耗 ∝ V² × f：每次切換的能量是 C·V²，每秒切換的次數和 f 成正比。電壓 ×${num(vr, 4)} 讓每次切換的能量變成 ${num(vr * vr)} 倍，頻率 ×${num(fr, 4)} 讓每秒切換次數變成 ${num(fr)} 倍，所以動態功耗從 ${num(1 - s, 2)} 變成 <b>${num(R.dyn)}</b>。`, L.dyn);

      // 漏電
      rows.push(`stat = ${num(s, 2)} × ${num(vr, 4)} = ${num(R.stat)}`);
      push(s > 0
        ? `漏電功耗 = 漏電流 × V，這裡把漏電流當成不變，所以只跟著電壓變成 ${num(vr, 4)} 倍：${num(s, 2)} → <b>${num(R.stat)}</b>。注意漏電和頻率<b>無關</b>：降頻不會減少漏電功耗，只會讓漏電的時間變長。`
        : `漏電比例 s = 0，表示先忽略靜態功耗，stat = 0。（可以在「漏電 %」輸入例如 30，看降頻時漏電能量怎麼變多。）`, L.stat);

      // 一顆核心的功耗
      after.peak.segs = powerSegs(1, R.dyn, R.stat); after.peak.state = "active"; after.peak.text = `每顆 ${num(R.core)}`;
      rows.push(`core = ${num(R.dyn)} + ${num(R.stat)} = ${num(R.core)}`);
      push(`一顆核心工作時的功耗 = 動態 + 漏電 = <b>${num(R.core)}</b>，是原本的 ${pct(R.core)}。${R.core < 1 ? `功耗下降了 ${pct(1 - R.core)}。` : R.core > 1 ? `功耗上升了 ${pct(R.core - 1)}：升頻通常要加壓，功耗漲得比頻率快。` : ""}`, L.core);

      // 時間：循序
      after.time.segs = [{ key: "a", v: R.tSerial, tone: "g3", label: `循序 ${num(R.tSerial, 2)}` }]; after.time.state = "active"; after.time.text = num(R.tSerial);
      rows.push(`tSerial = ${num(1 - p, 2)} ÷ ${num(fr, 4)} = ${num(R.tSerial)}`);
      push(`工作量（指令數、CPI）固定，所以需要的 cycle 數不變；頻率 ×${num(fr, 4)}，每個 cycle 變成 ${num(1 / fr)} 倍長。循序部分只能 1 顆核心做：${num(1 - p, 2)} ÷ ${num(fr, 4)} = <b>${num(R.tSerial)}</b>。`, L.ts);

      // 時間：平行
      after.time.segs = after.time.segs.concat([{ key: "b", v: R.tPar, tone: "g4", label: `平行 ${num(R.tPar, 2)}` }]); after.time.text = num(R.time);
      rows.push(`tPar = ${num(p, 2)} ÷ (${k} × ${num(fr, 4)}) = ${num(R.tPar)}`);
      push(p === 0
        ? `可平行比例 p = 0，平行部分的時間是 0；${k > 1 ? `多出來的 ${k - 1} 顆核心完全用不上。` : "只有 1 顆核心。"}`
        : `可平行的部分平均分給 ${k} 顆核心：${num(p, 2)} ÷ (${k} × ${num(fr, 4)}) = <b>${num(R.tPar)}</b>。${k === 1 ? "只有 1 顆核心時平行部分也只是變慢。" : "這就是 Amdahl 定律裡 p ÷ n 那一項。"}`, L.tp);

      // 總時間
      after.time.state = "found";
      rows.push(`time = ${num(R.tSerial)} + ${num(R.tPar)} = ${num(R.time)}`);
      push(`總時間 = <b>${num(R.time)}</b>，${R.time > 1 ? `是原本的 ${times(R.time)}，<b>慢了 ${pct(R.time - 1)}</b>` : R.time < 1 ? `speedup = 1 ÷ ${num(R.time)} = <b>${num(1 / R.time, 3)}</b>` : "和原本一樣"}。${k > 1 && p > 0 && p < 1 ? `循序部分佔新時間的 ${pct(R.tSerial / R.time)}，比原本的 ${pct(1 - p)} 大：平行部分被分掉了，循序的比重就變大。` : ""}`, L.time);

      // 能量
      const eDyn = R.dyn * (R.tSerial + k * R.tPar), eStat = R.stat * (R.tSerial + k * R.tPar);
      after.energy.segs = [{ key: "d", v: eDyn, tone: "g1", label: `動態 ${num(eDyn, 2)}` }, { key: "s", v: eStat, tone: "g2", label: `漏電 ${num(eStat, 2)}` }];
      after.energy.state = "active"; after.energy.text = num(R.energy);
      rows.push(`energy = ${num(R.core)} × ${num(R.tSerial)} + ${k} × ${num(R.core)} × ${num(R.tPar)} = ${num(R.energy)}`);
      push(`能量 = 功耗 × 時間${k > 1 ? `，分段相加：循序時 1 顆核心工作，平行時 ${k} 顆一起工作，閒置的核心 power gating 不耗電` : "：只有 1 顆核心，功耗乘上總時間"}。能量 = <b>${num(R.energy)}</b>（動態 ${num(eDyn)}、漏電 ${num(eStat)}）。動態能量 = ${num(1 - s, 2)} × ${num(vr, 4)}² = ${num(eDyn)}，只和電壓有關，和頻率、核心數無關${s > 0 ? "；漏電能量 = 漏電功耗 × 時間，時間越長漏越多" : ""}。`, L.energy);

      // 峰值功耗
      after.peak.segs = powerSegs(k, R.dyn, R.stat); after.peak.text = num(R.peak); after.peak.state = "found";
      after.time.state = "found";
      rows.push(`peak = ${k} × ${num(R.core)} = ${num(R.peak)}`);
      push(`${k > 1 ? `${k} 顆核心同時工作時的功耗 = ${k} × ${num(R.core)} = <b>${num(R.peak)}</b>` : `只有 1 顆核心，峰值功耗就是 <b>${num(R.peak)}</b>`}。晶片的散熱設計要撐得住這個峰值（TDP），${R.peak > 1 + 1e-9 ? `是原本的 ${times(R.peak)}，散熱要更好。` : "沒有超過原本的單核心，散熱不用加強。"}`, L.peak);

      // 平均功耗
      after.avg.segs = powerSegs(R.avg / R.core, R.dyn, R.stat); after.avg.text = num(R.avg); after.avg.state = "found";
      rows.push(`avg = ${num(R.energy)} ÷ ${num(R.time)} = ${num(R.avg)}`);
      push(`平均功耗 = 總能量 ÷ 總時間 = <b>${num(R.avg)}</b>。${k > 1 && p > 0 && p < 1 ? "有循序部分時，平均功耗介於 1 顆和 " + k + " 顆核心的功耗之間，不能直接用比例加權功耗，要用<b>時間</b>加權。" : "這裡全程同樣數量的核心在工作，平均功耗就等於工作時的功耗。"}`, L.avg);

      // EDP
      after.energy.state = "found";
      rows.push(`EDP = ${num(R.energy)} × ${num(R.time)} = ${num(R.edp)}`);
      push(`Energy-delay product = 能量 × 時間 = <b>${num(R.edp)}</b>（原本是 1）。只看能量會偏好「很慢但省電」的設計，EDP 把速度也算進去，越小越好。`, L.edp);

      // 總結
      const verdict = [];
      verdict.push(`功耗（峰值）變成 ${pct(R.peak)}、時間變成 ${pct(R.time)}、能量變成 ${pct(R.energy)}`);
      let lesson = "";
      if (o.v === 0 && o.f > 0) lesson = s === 0
        ? "只降頻不降壓：功耗下降，但時間等比例變長，動態能量完全沒省。"
        : "只降頻不降壓又有漏電：動態能量沒省，漏電能量還因為時間變長而增加，能量反而變多，這就是 race-to-idle 的理由。";
      else if (R.time > 1 && R.energy < 1) lesson = `慢了 ${pct(R.time - 1)}，換到省下 ${pct(1 - R.energy)} 的能量：能量省多少主要看電壓降多少（V²）。`;
      else if (R.time <= 1 && R.energy <= 1) lesson = k > 1
        ? "時間和能量都比原本好：用多顆比較慢、比較低壓的核心換掉一顆快的核心，就是多核心的出發點；可平行的比例越大越划算。"
        : "電壓降了、時脈沒變慢，功耗和能量都省下來；但電壓降低後電路會變慢，實際上通常要一起降頻（DVFS）。";
      else if (R.time < 1 && R.energy > 1) lesson = o.v < 0
        ? "快了，但能量變多：升頻要加壓，功耗漲得比時間省得快，這就是功耗牆。"
        : "快了，但能量變多：速度是用額外的能量換來的。";
      else lesson = "又慢又多耗能量：電壓沒有降低時，降頻與漏電只會讓情況更糟。";
      r.push(frame(`${iconHTML("check-circle")} ${verdict.join("")}。${lesson}`, null, { title, scale, groups: snap(), rows: rows.slice() }));
      return r.frames;
    }

    // ---------- 輸入 ----------
    const inp = {
      v: field(player, "V 降 %", "15", 56),
      f: field(player, "f 降 %", "15", 56),
      k: field(player, "核心 k", "1", 44),
      p: field(player, "可平行 %", "0", 50),
      s: field(player, "漏電 %", "0", 50),
    };
    const RULE = {
      v: [-30, 60, "電壓的調整請輸入 −30～60（單位 %，正數是降低、負數是提高），例如 15 代表電壓降 15%。"],
      f: [-100, 90, "頻率的調整請輸入 −100～90（單位 %，正數是降頻、負數是升頻），例如 −20 代表頻率提高 20%。"],
      k: [1, 16, "核心數請輸入 1～16 的整數。"],
      p: [0, 100, "可平行比例請輸入 0～100（單位 %，原本單核心時間的比例）。"],
      s: [0, 90, "漏電比例請輸入 0～90（單位 %，原本總功耗中漏電佔多少）。"],
    };
    const bad = (el, msg) => {
      flash(el);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    };
    function read() {
      const o = {};
      for (const key of Object.keys(inp)) {
        const t = inp[key].value.trim().replace(/%$/, "").replace(/^−/, "-");
        const [lo, hi, msg] = RULE[key];
        const okFmt = key === "k" ? /^\d+$/.test(t) : /^-?\d+(\.\d+)?$/.test(t);
        const x = Number(t);
        if (!okFmt || !(x >= lo && x <= hi)) return bad(inp[key], msg);
        o[key] = x;
      }
      return o;
    }
    const go = () => { const o = read(); if (o) player.load(run(o)); };
    const set = (v) => Object.keys(v).forEach((k) => (inp[k].value = String(v[k])));
    ui.button(player, "計算", go);
    ui.button(player, "V、f 各降 15%", () => { set({ v: 15, f: 15, k: 1, p: 0, s: 0 }); go(); }, "ghost");
    ui.button(player, "1.3 V → 1.1 V", () => { set({ v: 15.3846, f: 0, k: 1, p: 0, s: 0 }); go(); }, "ghost");
    ui.button(player, "升頻要加壓", () => { set({ v: -10, f: -20, k: 1, p: 0, s: 0 }); go(); }, "ghost");
    ui.button(player, "只降頻＋漏電", () => { set({ v: 0, f: 50, k: 1, p: 0, s: 30 }); go(); }, "ghost");
    ui.button(player, "雙核心各降 20%", () => { set({ v: 20, f: 20, k: 2, p: 90, s: 0 }); go(); }, "ghost");
    Object.values(inp).forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go()));

    const demo = run({ v: 15, f: 15, k: 1, p: 0, s: 0 });
    demo[0].caption = iconHTML("play") + " 按播放看示範：電壓、頻率各降 15%，逐步算出功耗剩 0.85³ ≈ 61%、時間變成 1.18 倍、能量剩 0.85² ≈ 72%。可以自己改五個欄位後按「計算」，或按右邊的例子。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     動畫二：Dennard scaling 與它的結束
     ================================================================= */
  register("dennard-scale", function (root) {
    const CODE = CODES.dennard;
    const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
    const L = { init: ln("double density = 1;"), vr: ln("double vr ="), fr: ln("double fr ="), per: ln("double perTr ="), den: ln("density *= perTr"), ret: ln("return density;") };
    const DX = 230, UNIT = 52, BASE = 36;
    const player = new Player(root, {
      title: "Dennard Scaling Simulator Dennard 縮放模擬",
      width: W, height: 380, code: CODE, wide: true,
      legend: [["new", "這一代剛算出"], ["found", "功率密度維持不變"], ["removed", "功率密度上升（散熱撐不住）"]],
    });
    const MODES = {
      dennard: { v: 1, f: 1, name: "Dennard：V 跟著降、f 提高" },
      vstuck: { v: 0, f: 1, name: "V 卡住、f 照樣提高" },
      both: { v: 0, f: 0, name: "V 卡住、f 也不提高" },
    };
    const barLen = (d) => BASE + UNIT * Math.log2(Math.max(d, 1));

    function frame(st, caption, line) {
      const nodes = [], labels = [];
      labels.push({ id: "title", x: 20, y: 20, text: `${st.mode.name}；每代尺寸 ×1/${num(st.k, 3)}`, cls: "title", anchor: "start" });
      labels.push({ id: "axis", x: DX, y: 44, text: "功率密度（長條用對數刻度：每多 " + UNIT + " px 代表 ×2）", anchor: "start" });
      st.rows.forEach((rw, i) => {
        const y = 76 + i * 42;
        labels.push({ id: "gn" + i, x: 20, y: y - 8, text: `第 ${rw.g} 代`, cls: "strong", anchor: "start" });
        labels.push({ id: "gd" + i, x: 20, y: y + 10, text: rw.g === 0 ? "起點" : `V ×${num(rw.V, 3)}、f ×${num(rw.F, 3)}`, anchor: "start" });
        if (rw.d != null) {
          const w = barLen(rw.d);
          nodes.push({ id: "bar" + i, label: "", shape: "box", x: DX + w / 2, y, w, h: 24, state: rw.state });
          labels.push({ id: "bv" + i, x: DX + w + 8, y, text: `${num(rw.d, 3)} 倍`, cls: rw.state === "removed" ? "warn" : "strong", anchor: "start" });
        }
      });
      return { nodes, edges: [], labels, caption, line };
    }

    function run(k, n, modeKey) {
      const mode = MODES[modeKey];
      const r = new Recorder();
      const rows = [{ g: 0, V: 1, F: 1, d: 1, state: "found" }];
      const push = (cap, line) => r.push(frame({ k, mode, rows: rows.map((x) => Object.assign({}, x)) }, cap, line));
      push(`起點：單位面積的功耗（功率密度）當成 1。每一代把電晶體尺寸縮成 1/${num(k, 3)}，電容跟著變成 1/${num(k, 3)}，同樣面積能放 ${num(k, 3)}² = ${num(k * k, 3)} 倍的電晶體。`, L.init);
      let density = 1, V = 1, F = 1;
      for (let g = 1; g <= n; g++) {
        const vr = mode.v ? 1 / k : 1, fr = mode.f ? k : 1;
        const perTr = powerRatio(1 / k, vr, fr);
        V *= vr; F *= fr;
        rows.forEach((x) => { if (x.state === "new") x.state = x.d > 1 + 1e-9 ? "removed" : "found"; });
        rows.push({ g, V, F, d: null, state: "new" });
        push(`第 ${g} 代：電容 ×1/${num(k, 3)}，電壓${mode.v ? `也 ×1/${num(k, 3)}` : "<b>不變</b>（再降漏電就太大）"}，頻率${mode.f ? `×${num(k, 3)}（電晶體變小、切換變快）` : "不變"}。每顆電晶體的功耗 = ${num(1 / k, 4)} × ${num(vr, 4)}² × ${num(fr, 4)} = <b>${num(perTr)}</b> 倍。`, [L.vr, L.fr, L.per]);
        density *= perTr * k * k;
        rows[rows.length - 1].d = density;
        const same = Math.abs(density - 1) < 1e-9;
        push(same
          ? `每顆功耗 ${num(perTr)} 倍 × 數量 ${num(k * k, 3)} 倍 = ${num(perTr * k * k)}：功率密度維持 <b>1</b>。電晶體多了、時脈快了，同樣面積的功耗卻不變，這就是 Dennard scaling 讓時脈年年提高的原因。`
          : `每顆功耗 ${num(perTr)} 倍 × 數量 ${num(k * k, 3)} 倍 = 每代 ×${num(perTr * k * k)}，累積到 <b>${num(density, 3)} 倍</b>。同樣面積的熱越來越多，散熱很快就撐不住：這就是功耗牆。`, L.den);
      }
      rows.forEach((x) => { if (x.state === "new") x.state = x.d > 1 + 1e-9 ? "removed" : "found"; });
      const fin = modeKey === "dennard"
        ? `${n} 代之後時脈是 ${num(F, 3)} 倍，功率密度仍是 1。前提是電壓每代都能降；電壓降不下去時就換成「V 卡住」的情況。`
        : modeKey === "vstuck"
          ? `電壓卡住、時脈照樣提高：${n} 代後功率密度是 ${num(density, 3)} 倍（每代 ×${num(k * k, 3)}）。現實中散熱撐不住，所以 2000 年代中期之後時脈停止提高。`
          : `連時脈也不提高，功率密度每代仍 ×${num(k, 3)}，${n} 代後是 ${num(density, 3)} 倍。即使把多出來的電晶體做成更多核心，也不能讓它們全部同時全速工作，部分只能關著（dark silicon）。`;
      r.push(frame({ k, mode, rows: rows.map((x) => Object.assign({}, x)) }, `${iconHTML("check-circle")} ${fin}`, L.ret));
      return r.frames;
    }

    const ik = field(player, "每代縮小 k", "1.4", 50);
    const ig = field(player, "代數", "4", 40);
    const bad = (el, msg) => {
      flash(el);
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
      return null;
    };
    function read() {
      const kt = ik.value.trim();
      if (!/^\d+(\.\d+)?$/.test(kt) || !(Number(kt) >= 1.1 && Number(kt) <= 1.5)) return bad(ik, "每代縮小的倍數 k 請輸入 1.1～1.5，例如 1.4 代表尺寸變成 1/1.4 ≈ 0.7 倍。");
      const g = ui.int(ig, { min: 1, max: 6 });
      if (g === null) return bad(ig, "代數請輸入 1～6 的整數（畫面最多放 6 代）。");
      return { k: Number(kt), n: g };
    }
    const go = (m) => { const o = read(); if (o) player.load(run(o.k, o.n, m)); };
    ui.button(player, "Dennard（V 跟著降）", () => go("dennard"));
    ui.button(player, "V 卡住、f 照升", () => go("vstuck"));
    ui.button(player, "V、f 都卡住", () => go("both"));
    [ik, ig].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && go("vstuck")));

    const demo = run(1.4, 4, "vstuck");
    demo[0].caption = iconHTML("play") + " 按播放看示範：每代尺寸 ×1/1.4，但電壓卡住不降、時脈照樣提高，功率密度每代變成約 2 倍。按「Dennard（V 跟著降）」比較電壓也跟著降的情況。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  const dot = (nodes, id, x, y) => nodes.push({ id, label: "", shape: "circle", r: 0.5, x, y, state: "muted" });

  // 圖：時脈、功耗、電壓、核心數的趨勢（示意）
  figure("power-wall-trend", () => {
    const nodes = [], edges = [], labels = [];
    const X0 = 70, X1 = 620, Y0 = 270, Y1 = 50;
    const px = (t) => X0 + t * (X1 - X0), py = (v) => Y0 - v * (Y0 - Y1);
    dot(nodes, "o", X0, Y0); dot(nodes, "xe", X1 + 10, Y0); dot(nodes, "ye", X0, Y1 - 14);
    edges.push({ from: "o", to: "xe" }, { from: "o", to: "ye" });
    labels.push({ id: "xn", x: X1 + 10, y: Y0 + 18, text: "年代 →", anchor: "end" });
    labels.push({ id: "yn", x: X0 + 8, y: Y1 - 20, text: "相對大小（示意，非實際數據）", cls: "title", anchor: "start" });
    const TB = 0.5; // 轉折點：2000 年代中期
    dot(nodes, "m0", px(TB), Y0); dot(nodes, "m1", px(TB), Y1 - 6);
    edges.push({ from: "m0", to: "m1", dashed: true, state: "muted" });
    labels.push({ id: "mt", x: px(TB), y: Y0 + 18, text: "2000 年代中期", anchor: "middle" });
    labels.push({ id: "e1", x: px(0.22), y: Y0 + 38, text: "Dennard scaling：時脈年年提高", anchor: "middle" });
    labels.push({ id: "e2", x: px(0.76), y: Y0 + 38, text: "功耗牆之後：改加核心", anchor: "middle" });
    const curve = (key, tone, pts, name, dy) => {
      pts.forEach(([t, v], i) => {
        dot(nodes, key + i, px(t), py(v));
        if (i) edges.push({ from: key + (i - 1), to: key + i, tone });
      });
      const [tl, vl] = pts[pts.length - 1];
      labels.push({ id: key + "n", x: px(tl) + 8, y: py(vl) + (dy || 0), text: name, cls: "strong", anchor: "start" });
    };
    curve("f", "g1", [[0, 0.05], [0.25, 0.25], [0.45, 0.62], [0.5, 0.66], [0.7, 0.68], [1, 0.7]], "時脈");
    curve("p", "g2", [[0, 0.04], [0.25, 0.2], [0.45, 0.5], [0.5, 0.55], [0.7, 0.55], [1, 0.55]], "功耗", 4);
    curve("v", "g5", [[0, 0.42], [0.25, 0.3], [0.45, 0.2], [0.5, 0.18], [0.7, 0.17], [1, 0.16]], "電壓");
    curve("c", "g3", [[0, 0.02], [0.45, 0.02], [0.5, 0.04], [0.7, 0.4], [1, 0.92]], "核心數");
    dot(nodes, "h0", px(0.3), py(0.6)); dot(nodes, "h1", X1, py(0.6));
    edges.push({ from: "h0", to: "h1", dashed: true, state: "removed" });
    labels.push({ id: "hn", x: px(0.3) - 4, y: py(0.6) - 2, text: "功耗的散熱上限", cls: "warn", anchor: "end" });
    return { width: 720, height: 330, nodes, edges, labels };
  });

  // 圖：一次 0 → 1 → 0 切換的能量
  figure("power-wall-switch-energy", () => {
    const nodes = [], edges = [], labels = [];
    const panel = (ox, title, from, to, lines, st) => {
      labels.push({ id: title, x: ox + 150, y: 22, text: title, cls: "title", anchor: "middle" });
      nodes.push({ id: title + "s", label: from, shape: "box", x: ox + 60, y: 80, w: 100, h: 40, state: "default" });
      nodes.push({ id: title + "c", label: to, shape: "box", x: ox + 240, y: 80, w: 100, h: 40, state: st });
      edges.push({ from: title + "s", to: title + "c", directed: true, state: st });
      lines.forEach((t, i) => labels.push({ id: title + "l" + i, x: ox + 150, y: 132 + i * 22, text: t, anchor: "middle" }));
    };
    panel(20, "(a) 充電：輸出 0 → 1", "電源 V", "電容 C", ["從電源拿出 C·V²", "½·C·V² 存進電容", "½·C·V² 在電晶體上變成熱"], "active");
    panel(380, "(b) 放電：輸出 1 → 0", "電容 C", "接地", ["電容裡的 ½·C·V²", "全部在電晶體上變成熱", "不再從電源拿能量"], "compare");
    labels.push({ id: "sum", x: 360, y: 226, text: "一次 0→1→0 共消耗 C·V²，和頻率無關；每秒切換 α·f 次 → 動態功耗 α·C·V²·f", cls: "strong", anchor: "middle" });
    return { width: 720, height: 250, nodes, edges, labels };
  });

  // 圖：race-to-idle 與慢慢做（2 秒的時間窗）
  figure("power-wall-race-to-idle", () => {
    const nodes = [], edges = [], labels = [];
    const X0 = 150, SX = 230, SY = 26; // 1 秒 = 230 px，1 W = 26 px
    const lane = (key, y0, name, segs, total) => {
      labels.push({ id: key + "n", x: X0 - 12, y: y0 - 50, text: name, cls: "strong", anchor: "end" });
      labels.push({ id: key + "e", x: X0 - 12, y: y0 - 28, text: total, anchor: "end" });
      dot(nodes, key + "a", X0, y0); dot(nodes, key + "b", X0 + 2 * SX + 16, y0);
      edges.push({ from: key + "a", to: key + "b" });
      segs.forEach((s, i) => {
        const w = s.t * SX, h = Math.max(s.p * SY, 4);
        nodes.push({ id: key + i, label: h >= 20 && w >= 90 ? s.label : "", shape: "box", x: X0 + s.t0 * SX + w / 2, y: y0 - s.p0 * SY - h / 2, w, h, state: "default", tone: s.tone });
        if (s.out) labels.push({ id: key + "o" + i, x: X0 + s.t0 * SX + w / 2, y: y0 - s.p0 * SY - h - 10, text: s.out, anchor: "middle" });
      });
      [0, 1, 2].forEach((t) => labels.push({ id: key + "t" + t, x: X0 + t * SX, y: y0 + 14, text: t + " s", anchor: "middle" }));
    };
    lane("f", 172, "全速做完再睡", [
      { t0: 0, t: 1, p0: 0, p: 4, tone: "g1", label: "動態 4 W" },
      { t0: 0, t: 1, p0: 4, p: 1, tone: "g2", label: "漏電 1 W" },
      { t0: 1, t: 1, p0: 0, p: 0.1, tone: "g6", out: "閒置 0.1 W" }], "能量 5.1 J");
    lane("s", 330, "降頻降壓慢慢做", [
      { t0: 0, t: 2, p0: 0, p: 1.28, tone: "g1", label: "動態 1.28 W" },
      { t0: 0, t: 2, p0: 1.28, p: 0.8, tone: "g2", label: "漏電 0.8 W" }], "能量 4.16 J");
    labels.push({ id: "note", x: 360, y: 366, text: "面積 = 能量；這組數字慢慢做比較省，漏電變大時結果會反過來", anchor: "middle" });
    return { width: 720, height: 384, nodes, edges, labels };
  });

  // 圖：同樣的功耗，一顆快核心 vs 兩顆慢核心
  figure("power-wall-multicore-budget", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "ta", x: 180, y: 22, text: "(a) 單核心：V、f", cls: "title", anchor: "middle" });
    labels.push({ id: "tb", x: 540, y: 22, text: "(b) 雙核心：各 0.8 V、0.8 f", cls: "title", anchor: "middle" });
    nodes.push({ id: "ca", label: "核心 1.0 f", shape: "box", x: 180, y: 80, w: 150, h: 64, state: "compare" });
    nodes.push({ id: "cb1", label: "核心 0.8 f", shape: "box", x: 470, y: 80, w: 120, h: 52, state: "compare" });
    nodes.push({ id: "cb2", label: "核心 0.8 f", shape: "box", x: 610, y: 80, w: 120, h: 52, state: "compare" });
    const SX = 110;
    const bar = (id, x0, y, v, text, st) => {
      nodes.push({ id, label: "", shape: "box", x: x0 + (v * SX) / 2, y, w: v * SX, h: 22, state: st });
      labels.push({ id: id + "t", x: x0 + v * SX + 8, y, text, anchor: "start", cls: "strong" });
    };
    labels.push({ id: "pa", x: 90, y: 146, text: "功耗", anchor: "end" });
    labels.push({ id: "ha", x: 90, y: 180, text: "throughput", anchor: "end" });
    bar("bpa", 100, 146, 1, "1", "default");
    bar("bha", 100, 180, 1, "1", "default");
    labels.push({ id: "pb", x: 440, y: 146, text: "功耗", anchor: "end" });
    labels.push({ id: "hb", x: 440, y: 180, text: "throughput", anchor: "end" });
    bar("bpb", 450, 146, 1.024, "1.024", "default");
    bar("bhb", 450, 180, 1.6, "最多 1.6", "found");
    labels.push({ id: "note", x: 360, y: 222, text: "功耗幾乎一樣，可以平行的工作最多快 1.6 倍；循序的部分反而慢了 25%", anchor: "middle" });
    return { width: 720, height: 240, nodes, edges, labels };
  });
})();
