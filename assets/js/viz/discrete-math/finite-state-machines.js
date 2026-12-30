/* =====================================================================
   Languages, Grammars and Finite-State Machines（語言、文法與有限狀態機）主題的視覺化
   - fsm-dfa-run : DFA 執行。輸入轉移表（狀態 ≤ 6、字母 {0,1}）、接受狀態與字串，
                   逐字元走狀態，標出目前狀態、剛走的邊與走過的邊，最後顯示接受／拒絕
   - fsm-subset  : 子集構造。輸入 NFA（狀態 ≤ 4），逐步算出每個 DFA 狀態（NFA 狀態的集合）
                   讀 0、讀 1 後的集合，表格同步填寫，最後標出接受狀態
   - 靜態圖：fsm-chomsky、fsm-mealy-moore、fsm-nfa-dfa、fsm-minimize、fsm-pumping
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 由 .work/gen_code.py 從 code/discrete-math/finite-state-machines.c 抽出，不要手改
  // CODE-BEGIN
  const CODE = {
    dfa: [
      "int dfaRun(const DFA *m, const char *w) {",
      "  int s = 0;                                   /* 從起始狀態 s0 出發 */",
      "  for (int i = 0; w[i] != '\\0'; i++) {",
      "    int c = w[i] - '0';                        /* 字元 '0'／'1' 轉成 0／1 */",
      "    s = m->delta[s][c];                        /* 照轉移表走一步 */",
      "  }",
      "  return m->accept[s];                         /* 讀完停在接受狀態才接受 */",
      "}",
    ],
    subset: [
      "unsigned stepSet(const NFA *a, unsigned T, int c) {",
      "  unsigned U = 0;",
      "  for (int s = 0; s < a->n; s++)",
      "    if (T & (1u << s)) U |= a->move[s][c];     /* T 裡每個狀態能到的都收進來 */",
      "  return U;",
      "}",
      "",
      "int subsetConstruct(const NFA *a, DFA *d, unsigned set[]) {",
      "  int cnt = 0;",
      "  set[cnt++] = a->start;                       /* DFA 起始狀態 = NFA 的起始集合 */",
      "  for (int i = 0; i < cnt; i++) {              /* 依序處理還沒填轉移的 DFA 狀態 */",
      "    for (int c = 0; c < 2; c++) {",
      "      unsigned U = stepSet(a, set[i], c);",
      "      int j = 0;",
      "      while (j < cnt && set[j] != U) j++;      /* 這個集合出現過了嗎？ */",
      "      if (j == cnt) set[cnt++] = U;            /* 沒有：它成為新的 DFA 狀態 */",
      "      d->delta[i][c] = j;",
      "    }",
      "    d->accept[i] = (set[i] & a->accept) != 0;  /* 含任一個 NFA 接受狀態就接受 */",
      "  }",
      "  d->n = cnt;",
      "  return cnt;",
      "}",
    ],
  };
  // CODE-END

  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lnD = lnIn(CODE.dfa), lnS = lnIn(CODE.subset);
  const LD = { init: lnD("int s = 0;"), loop: lnD("for (int i = 0; w[i]"), step: lnD("s = m->delta[s][c];"), ret: lnD("return m->accept[s];") };
  const LS = {
    start: lnS("set[cnt++] = a->start;"), step: lnS("unsigned U = stepSet(a, set[i], c);"),
    fresh: lnS("if (j == cnt) set[cnt++] = U;"), fill: lnS("d->delta[i][c] = j;"),
    acc: lnS("d->accept[i] = (set[i] & a->accept) != 0;"), done: lnS("d->n = cnt;"),
  };

  // ---------- 狀態圖：圓形排列、自迴圈、一來一回的邊彎開、接受狀態雙圈、start 箭頭 ----------
  function circlePos(n, cx, cy, R) {
    if (n === 1) return [{ x: cx, y: cy, ux: -1, uy: 0 }];
    if (n === 2) return [{ x: cx - R * 0.85, y: cy, ux: -1, uy: 0 }, { x: cx + R * 0.85, y: cy, ux: 1, uy: 0 }];
    return Array.from({ length: n }, (_, i) => {
      const t = Math.PI + (2 * Math.PI * i) / n;      // q0 在最左邊，順時針排
      return { x: cx + R * Math.cos(t), y: cy + R * Math.sin(t), ux: Math.cos(t), uy: Math.sin(t) };
    });
  }
  // 同一對 (i, j) 的多個符號合成一條邊：[{i, j, sym}] → [{i, j, text, syms}]
  function mergeTr(list) {
    const m = new Map();
    list.forEach((t) => {
      const k = t.i + "," + t.j;
      if (!m.has(k)) m.set(k, { i: t.i, j: t.j, syms: [] });
      m.get(k).syms.push(t.sym);
    });
    return [...m.values()].map((e) => Object.assign(e, { text: e.syms.join(", ") }));
  }
  // cfg: {pos, st: [{label, accept, state, sub, tone}], tr: [{i, j, text, state, tone}], start, r, startDir}
  function drawFSM(pre, cfg) {
    const r = cfg.r || 21, nodes = [], edges = [], labels = [];
    const RING = 5;
    const end = (i) => (cfg.st[i].accept ? pre + "ring" + i : pre + i);   // 邊接到雙圈的外圈
    cfg.st.forEach((s, i) => {
      const p = cfg.pos[i];
      if (s.accept) nodes.push({ id: pre + "ring" + i, label: "", x: p.x, y: p.y, r: r + RING, state: s.state || "default" });
      nodes.push({ id: pre + i, label: s.label, x: p.x, y: p.y, r, state: s.state || "default", sub: s.sub || "", tone: s.tone });
    });
    if (cfg.start !== false) {
      const p = cfg.pos[0], ang = cfg.startDir == null ? (250 * Math.PI) / 180 : cfg.startDir;
      const L = r + (cfg.st[0].accept ? RING : 0) + 40;
      nodes.push({ id: pre + "st", label: "", x: p.x + Math.cos(ang) * L, y: p.y + Math.sin(ang) * L, r: 2, state: "muted" });
      edges.push({ from: pre + "st", to: end(0), directed: true, state: "muted" });
      labels.push({ id: pre + "stl", x: p.x + Math.cos(ang) * (L + 12), y: p.y + Math.sin(ang) * (L + 12) - 4, text: "start", anchor: Math.cos(ang) < -0.2 ? "end" : "middle" });
    }
    const has = new Set(cfg.tr.map((e) => e.i + "," + e.j));
    // 標籤離線的距離：依文字寬度與線的方向估算，斜線旁的長標籤（例如「0, 1」）才不會壓到線
    const gap = (text, nx, ny) => (String(text).length * 4.6) * Math.abs(nx) + 9 * Math.abs(ny) + 5;
    cfg.tr.forEach((e) => {
      const st = e.state || "default", tone = e.tone;
      const a = cfg.pos[e.i], b = cfg.pos[e.j];
      const lid = pre + "tl" + e.i + "_" + e.j;
      if (e.i === e.j) {                                   // 自迴圈：外側的小三角形
        const ux = a.lx != null ? a.lx : a.ux, uy = a.ly != null ? a.ly : a.uy;
        const rot = (ang) => [ux * Math.cos(ang) - uy * Math.sin(ang), ux * Math.sin(ang) + uy * Math.cos(ang)];
        const rr = r + (cfg.st[e.i].accept ? RING : 0);
        const [x1, y1] = rot(0.55), [x2, y2] = rot(-0.55), L = rr + 24;
        const p1 = pre + "la" + e.i, p2 = pre + "lb" + e.i;
        nodes.push({ id: p1, label: "", x: a.x + x1 * L, y: a.y + y1 * L, r: 2, state: st }, { id: p2, label: "", x: a.x + x2 * L, y: a.y + y2 * L, r: 2, state: st });
        edges.push({ from: end(e.i), to: p1, state: st, tone }, { from: p1, to: p2, state: st, tone }, { from: p2, to: end(e.i), state: st, tone, directed: true });
        const D = L + 13;
        labels.push({ id: lid, x: a.x + ux * D, y: a.y + uy * D, text: e.text, cls: "strong", anchor: Math.abs(ux) > 0.6 ? (ux < 0 ? "end" : "start") : "middle" });
        return;
      }
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = (b.y - a.y) / len, ny = -(b.x - a.x) / len;   // 前進方向的左手邊
      if (!has.has(e.j + "," + e.i)) {
        edges.push({ from: end(e.i), to: end(e.j), state: st, tone, directed: true });
        const t = len > 180 ? 0.36 : 0.5;   // 穿過中央的長邊把標籤放在靠起點處，避免在中央擠在一起
        const d = gap(e.text, nx, ny);
        labels.push({ id: lid, x: a.x + (b.x - a.x) * t + nx * d, y: a.y + (b.y - a.y) * t + ny * d, text: e.text, cls: "strong" });
        return;
      }
      const off = 20;                                      // 一來一回：各往自己的左手邊彎
      const bx = (a.x + b.x) / 2 + nx * off, by = (a.y + b.y) / 2 + ny * off;
      const bid = pre + "b" + e.i + "_" + e.j;
      nodes.push({ id: bid, label: "", x: bx, y: by, r: 2, state: st });
      edges.push({ from: end(e.i), to: bid, state: st, tone }, { from: bid, to: end(e.j), state: st, tone, directed: true });
      const d = gap(e.text, nx, ny);
      labels.push({ id: lid, x: bx + nx * d, y: by + ny * d, text: e.text, cls: "strong" });
    });
    return { nodes, edges, labels };
  }

  const setName = (mask, n) => {
    const a = [];
    for (let s = 0; s < n; s++) if (mask & (1 << s)) a.push("q" + s);
    return a.length ? "{" + a.join(",") + "}" : "∅";
  };
  const errFrame = (msg) => [{ caption: iconHTML("alert") + " " + msg, line: null }];

  // ---------- 輸入解析 ----------
  // DFA 轉移表：每列「讀 0 到哪、讀 1 到哪」，列之間用分號，例如 "1 0; 1 2; 1 0"
  function parseDFA(text) {
    const rows = text.split(/[;；]/).map((s) => s.trim()).filter((s) => s !== "");
    if (rows.length === 0) return "轉移表是空的：每個狀態寫一列「讀 0 到哪 讀 1 到哪」，列之間用分號，例如 <code>1 0; 1 2; 1 0</code>。";
    if (rows.length > 6) return `狀態有 ${rows.length} 個，畫面最多放 6 個狀態，請刪掉一些列。`;
    const n = rows.length, delta = [];
    for (let i = 0; i < n; i++) {
      const p = rows[i].split(/[\s,，]+/).filter((s) => s !== "");
      if (p.length !== 2 || !p.every((x) => /^\d+$/.test(x))) return `第 ${i + 1} 列「${esc(rows[i])}」看不懂：每列要剛好兩個狀態編號（讀 0、讀 1 之後的狀態），例如 <code>1 2</code>。`;
      const v = p.map(Number);
      const bad = v.find((x) => x >= n);
      if (bad != null) return `第 ${i + 1} 列（q${i}）寫了 q${bad}，但只有 q0～q${n - 1} 共 ${n} 個狀態。DFA 的每個轉移都要到一個存在的狀態。`;
      delta.push(v);
    }
    return { n, delta };
  }
  function parseSet(text, n, what) {
    const s = text.trim();
    if (s === "" || s === "-" || s === "∅") return [];
    const p = s.split(/[\s,，]+/).filter((x) => x !== "");
    if (!p.every((x) => /^\d+$/.test(x))) return `${what}「${esc(s)}」看不懂：寫狀態編號，例如 <code>2</code> 或 <code>0 2</code>，沒有就寫 <code>-</code>。`;
    const v = [...new Set(p.map(Number))];
    const bad = v.find((x) => x >= n);
    if (bad != null) return `${what}寫了 q${bad}，但只有 q0～q${n - 1}。`;
    return v;
  }
  // NFA：每列「讀 0 的目標集合, 讀 1 的目標集合」，集合寫成連續的數字，空集合寫 -，例如 "01,0; -,2; -,-"
  function parseNFA(text) {
    const rows = text.split(/[;；]/).map((s) => s.trim()).filter((s) => s !== "");
    if (rows.length === 0) return "NFA 是空的：每個狀態寫一列「讀 0 的集合, 讀 1 的集合」，例如 <code>01,0; -,2; -,-</code>。";
    if (rows.length > 4) return `NFA 有 ${rows.length} 個狀態，這裡最多 4 個（子集構造最多會產生 2⁴ = 16 個集合，表格放不下）。`;
    const n = rows.length, move = [];
    for (let i = 0; i < n; i++) {
      const p = rows[i].split(/[,，]/).map((x) => x.trim());
      if (p.length !== 2) return `第 ${i + 1} 列「${esc(rows[i])}」要用一個逗號分開「讀 0 的集合」和「讀 1 的集合」，例如 <code>01,2</code>；空集合寫 <code>-</code>。`;
      const m = [];
      for (let c = 0; c < 2; c++) {
        const f = p[c].replace(/\s+/g, "");
        if (f === "-" || f === "∅" || f === "") { m.push(0); continue; }
        if (!/^\d+$/.test(f)) return `第 ${i + 1} 列讀 ${c} 的集合「${esc(p[c])}」看不懂：把狀態編號連著寫，例如 <code>01</code> 表示 {q0, q1}。`;
        let mask = 0;
        for (const ch of f) {
          const v = +ch;
          if (v >= n) return `第 ${i + 1} 列讀 ${c} 寫了 q${v}，但只有 q0～q${n - 1}。`;
          mask |= 1 << v;
        }
        m.push(mask);
      }
      move.push(m);
    }
    return { n, move };
  }

  // ===================================================================
  // 動畫一：DFA 執行
  // ===================================================================
  register("fsm-dfa-run", function (root) {
    const W = 720, H = 440;
    const player = new Player(root, {
      title: "DFA Run DFA 執行", width: W, height: H, wide: true, code: CODE.dfa,
      legend: [["compare", "目前狀態"], ["active", "這一步走的邊／讀的字元"], ["visited", "走過的邊／讀過的字元"], ["found", "接受"], ["removed", "拒絕"]],
    });
    const tIn = ui.input(player, { value: "1 0; 1 2; 1 0", width: 170, placeholder: "1 0; 1 2; 1 0" });
    tIn.setAttribute("aria-label", "轉移表：每列讀 0、讀 1 的下一個狀態，列之間用分號");
    tIn.title = "轉移表：q0 那列、q1 那列…，每列寫「讀 0 到哪 讀 1 到哪」，用分號分開";
    const aIn = ui.input(player, { value: "2", width: 56, placeholder: "接受" });
    aIn.setAttribute("aria-label", "接受狀態（編號，空白分開）");
    aIn.title = "接受狀態（編號，空白分開；沒有就寫 -）";
    const wIn = ui.input(player, { value: "1001", width: 120, placeholder: "輸入字串" });
    wIn.setAttribute("aria-label", "輸入字串（0 與 1，最多 16 個字元，留空表示空字串）");
    wIn.title = "輸入字串：0 與 1，最多 16 個字元；留空表示空字串 λ";

    const CX = 235, CY = 262, R = 118;
    const TX = 470, TY = 118, CW = [62, 58, 58, 58], RH = 34;
    const colX = [TX, TX + 66, TX + 128, TX + 190];

    function frame(M, acc, w, o, caption, line) {
      const n = M.n, pos = circlePos(n, CX, CY, R);
      const tr = [];
      for (let s = 0; s < n; s++) for (let c = 0; c < 2; c++) tr.push({ i: s, j: M.delta[s][c], sym: String(c) });
      const merged = mergeTr(tr).map((e) => {
        const k = e.i + "," + e.j;
        return Object.assign(e, { state: o.now === k ? "active" : o.seen && o.seen.has(k) ? "visited" : "default" });
      });
      const st = Array.from({ length: n }, (_, s) => ({
        label: "q" + s, accept: acc.includes(s),
        state: s === o.cur ? (o.result === 1 ? "found" : o.result === 0 ? "removed" : "compare") : "default",
      }));
      const g = drawFSM("d" + gen + "_", { pos, st, tr: merged });   // 每次載入用新的 id：接受狀態的外圈要畫在內圈之前
      const nodes = g.nodes, labels = g.labels;
      // 輸入帶
      labels.push({ id: "tape-t", x: 20, y: 22, text: "輸入", cls: "title", anchor: "start" });
      if (w.length === 0) labels.push({ id: "tape-e", x: 64, y: 44, text: "λ（空字串）", anchor: "start" });
      const bw = 30;
      for (let k = 0; k < w.length; k++) {
        const stt = k < o.pos - 1 ? "visited" : k === o.pos - 1 ? "active" : "default";
        nodes.push({ id: "tp" + k, label: w[k], shape: "box", w: bw - 3, h: 28, x: 64 + k * bw, y: 44, state: stt });
      }
      // 轉移表
      ["狀態", "讀 0", "讀 1", "接受"].forEach((t, k) => labels.push({ id: "th" + k, x: colX[k], y: TY - 26, text: t, cls: "title" }));
      for (let s = 0; s < n; s++) {
        const y = TY + s * RH;
        const rowCur = s === o.cur && o.result == null;
        nodes.push({ id: "tr" + s + "_n", label: "q" + s, shape: "box", w: CW[0], h: RH - 6, x: colX[0], y, state: rowCur ? "compare" : "default" });
        for (let c = 0; c < 2; c++) {
          const cellOn = o.cell && o.cell[0] === s && o.cell[1] === c;
          nodes.push({ id: "tr" + s + "_" + c, label: "q" + M.delta[s][c], shape: "box", w: CW[c + 1], h: RH - 6, x: colX[c + 1], y, state: cellOn ? "active" : "muted" });
        }
        nodes.push({ id: "tr" + s + "_a", label: acc.includes(s) ? "是" : "", shape: "box", w: CW[3], h: RH - 6, x: colX[3], y, state: acc.includes(s) ? "default" : "muted" });
      }
      if (o.info) labels.push({ id: "info", x: TX - 32, y: TY + n * RH + 14, text: o.info, cls: o.result === 1 ? "ok" : o.result === 0 ? "warn" : "", anchor: "start" });
      return { nodes, edges: g.edges, labels, caption, line };
    }

    let gen = 0;
    function run(M, acc, w) {
      gen++;
      const r = new Recorder();
      const accTxt = acc.length ? "{" + acc.map((s) => "q" + s).join(", ") + "}" : "∅（沒有接受狀態）";
      r.push(frame(M, acc, w, { cur: 0, pos: 0, info: "目前狀態 q0" },
        `從起始狀態 <b>q0</b> 出發，準備讀 ${w.length ? `<code>${esc(w)}</code>（${w.length} 個字元）` : "空字串 λ"}。接受狀態集合 F = ${accTxt}。`, LD.init));
      let s = 0;
      const seen = new Set();
      for (let k = 0; k < w.length; k++) {
        const c = +w[k], t = M.delta[s][c], key = s + "," + t;
        r.push(frame(M, acc, w, { cur: t, pos: k + 1, now: key, seen: new Set(seen), cell: [s, c], info: `δ(q${s}, ${c}) = q${t}` },
          `第 ${k + 1} 個字元是 <b>${c}</b>：查表 δ(q${s}, ${c}) = <b>q${t}</b>，${s === t ? "留在原地" : `從 q${s} 走到 q${t}`}。DFA 每一步只有一個去處，不用猜。`, LD.step));
        seen.add(key);
        s = t;
      }
      const ok = acc.includes(s);
      r.push(frame(M, acc, w, { cur: s, pos: w.length + 1, seen, result: ok ? 1 : 0, info: ok ? `停在 q${s} ∈ F → 接受` : `停在 q${s} ∉ F → 拒絕` },
        (ok ? iconHTML("check-circle") : iconHTML("x-circle")) +
        ` 讀完了，停在 <b>q${s}</b>，${ok ? "它是接受狀態，所以字串被<b>接受</b>" : "它不是接受狀態，所以字串被<b>拒絕</b>"}。只看最後停在哪裡，中途經過接受狀態不算數。`, LD.ret));
      return r.frames;
    }

    function go() {
      const M = parseDFA(tIn.value);
      if (typeof M === "string") { tIn.classList.add("is-error"); setTimeout(() => tIn.classList.remove("is-error"), 700); return player.load(errFrame(M), { autoplay: false }); }
      const acc = parseSet(aIn.value, M.n, "接受狀態");
      if (typeof acc === "string") { aIn.classList.add("is-error"); setTimeout(() => aIn.classList.remove("is-error"), 700); return player.load(errFrame(acc), { autoplay: false }); }
      const w = wIn.value.replace(/\s+/g, "");
      if (!/^[01]*$/.test(w)) { wIn.classList.add("is-error"); setTimeout(() => wIn.classList.remove("is-error"), 700); return player.load(errFrame(`輸入字串只能有 0 和 1（字母表 Σ = {0, 1}），「${esc(wIn.value)}」裡有其他字元。`), { autoplay: false }); }
      if (w.length > 16) { wIn.classList.add("is-error"); setTimeout(() => wIn.classList.remove("is-error"), 700); return player.load(errFrame(`字串有 ${w.length} 個字元，畫面最多放 16 個，請縮短。`), { autoplay: false }); }
      player.load(run(M, acc, w));
    }
    ui.button(player, "執行", go);
    const EX = {
      "以 01 結尾": ["1 0; 1 2; 1 0", "2", "1001"],
      "偶數個 1": ["0 1; 1 0", "0", "10110"],
      "二進位 mod 3 = 0": ["0 1; 2 0; 1 2", "0", "1101"],
      "不含 11": ["0 1; 0 2; 2 2", "0 1", "10110"],
    };
    Object.keys(EX).forEach((k) => ui.button(player, k, () => { [tIn.value, aIn.value, wIn.value] = EX[k]; go(); }, "ghost"));

    const demo = run(parseDFA("1 0; 1 2; 1 0"), [2], "1001");
    demo[0].caption = iconHTML("play") + " 按播放看示範：「以 01 結尾」的 DFA 讀 <code>1001</code>。q1 表示「最後一個字元是 0」，q2 表示「最後兩個是 01」。可以改轉移表、接受狀態和字串後按「執行」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫二：子集構造 NFA → DFA
  // ===================================================================
  register("fsm-subset", function (root) {
    const W = 720, H = 440;
    const player = new Player(root, {
      title: "Subset Construction 子集構造", width: W, height: H, wide: true, code: CODE.subset,
      legend: [["compare", "目前處理的集合"], ["active", "這一步用到的轉移"], ["new", "新產生的 DFA 狀態"], ["found", "接受狀態"]],
    });
    const nIn = ui.input(player, { value: "01,0; -,2; -,-", width: 190, placeholder: "01,0; -,2; -,-" });
    nIn.setAttribute("aria-label", "NFA：每列寫讀 0 的集合、讀 1 的集合，逗號分開，列之間用分號");
    nIn.title = "NFA：q0 那列、q1 那列…，每列「讀 0 的集合, 讀 1 的集合」，集合把編號連著寫（01 = {q0,q1}），空集合寫 -";
    const aIn = ui.input(player, { value: "2", width: 56, placeholder: "接受" });
    aIn.setAttribute("aria-label", "NFA 的接受狀態");
    aIn.title = "NFA 的接受狀態（編號，空白分開）";

    const CX = 200, CY = 245, R = 105;
    const TX = 376, TY = 104, RH = 34;
    const colX = [TX, TX + 88, TX + 184, TX + 242, TX + 300];
    const colW = [44, 128, 52, 52, 52];

    function frame(A, acc, rows, o, caption, line) {
      const n = A.n, pos = circlePos(n, CX, CY, R);
      const tr = [];
      for (let s = 0; s < n; s++) for (let c = 0; c < 2; c++) for (let t = 0; t < n; t++) if (A.move[s][c] & (1 << t)) tr.push({ i: s, j: t, sym: String(c) });
      const merged = mergeTr(tr).map((e) => Object.assign(e, { state: o.T != null && (o.T & (1 << e.i)) && e.syms.includes(String(o.c)) && (A.move[e.i][o.c] & (1 << e.j)) ? "active" : "default" }));
      const st = Array.from({ length: n }, (_, s) => ({
        label: "q" + s, accept: acc.includes(s),
        state: o.T != null && (o.T & (1 << s)) ? "compare" : o.U != null && (o.U & (1 << s)) ? "new" : "default",
      }));
      const g = drawFSM("n" + gen + "_", { pos, st, tr: merged });   // 每次載入用新的 id：接受狀態的外圈要畫在內圈之前
      const nodes = g.nodes, labels = g.labels;
      labels.push({ id: "nt", x: CX, y: 26, text: "NFA", cls: "title" });
      labels.push({ id: "dt", x: TX + 150, y: 26, text: "DFA 轉移表", cls: "title" });
      ["DFA", "NFA 狀態集合", "讀 0", "讀 1", "接受"].forEach((t, k) => labels.push({ id: "th" + k, x: colX[k], y: TY - 28, text: t, cls: "title" }));
      rows.forEach((row, i) => {
        const y = TY + i * RH;
        const rs = o.row === i ? "compare" : o.newRow === i ? "new" : "default";
        nodes.push({ id: "r" + i + "_n", label: "D" + i, shape: "box", w: colW[0], h: RH - 6, x: colX[0], y, state: rs });
        nodes.push({ id: "r" + i + "_s", label: setName(row.set, n), shape: "box", w: colW[1], h: RH - 6, x: colX[1], y, state: rs === "default" ? "default" : rs });
        for (let c = 0; c < 2; c++) {
          const v = row.to[c];
          const on = o.row === i && o.c === c;
          nodes.push({ id: "r" + i + "_" + c, label: v == null ? "" : "D" + v, shape: "box", w: colW[2 + c], h: RH - 6, x: colX[2 + c], y, state: on ? "active" : v == null ? "ghost" : "default" });
        }
        const a = row.acc;
        nodes.push({ id: "r" + i + "_a", label: a == null ? "" : a ? "是" : "否", shape: "box", w: colW[4], h: RH - 6, x: colX[4], y, state: a == null ? "ghost" : a ? "found" : "muted" });
      });
      (o.info || []).forEach((t, k) => labels.push({ id: "info" + k, x: 24, y: 392 + k * 24, text: t, anchor: "start", cls: k === 0 ? "" : "" }));
      return { nodes, edges: g.edges, labels, caption, line };
    }

    let gen = 0;
    function build(A, acc) {
      gen++;
      // 先算出結果，確認表格放得下
      const sets = [1];
      for (let i = 0; i < sets.length; i++) for (let c = 0; c < 2; c++) {
        let U = 0;
        for (let s = 0; s < A.n; s++) if (sets[i] & (1 << s)) U |= A.move[s][c];
        if (!sets.includes(U)) sets.push(U);
      }
      if (sets.length > 8) return errFrame(`這個 NFA 轉出 ${sets.length} 個 DFA 狀態，表格最多放 8 列。可以少一個狀態再試；這也說明了子集構造最壞會產生 2ⁿ 個狀態。`);
      const accMask = acc.reduce((m, s) => m | (1 << s), 0);
      const r = new Recorder();
      const rows = [{ set: 1, to: [null, null], acc: null }];
      const snap = () => rows.map((x) => ({ set: x.set, to: x.to.slice(), acc: x.acc }));
      r.push(frame(A, acc, snap(), { newRow: 0, info: ["DFA 的起始狀態 D0 = NFA 的起始集合 {q0}"] },
        "DFA 的每個狀態是「NFA 此刻<b>可能</b>在的狀態集合」。一開始只可能在 q0，所以 D0 = {q0}。接著依序替每個集合算出讀 0、讀 1 之後的集合。", LS.start));
      for (let i = 0; i < rows.length; i++) {
        const T = rows[i].set;
        for (let c = 0; c < 2; c++) {
          let U = 0;
          const parts = [];
          for (let s = 0; s < A.n; s++) if (T & (1 << s)) { U |= A.move[s][c]; parts.push(setName(A.move[s][c], A.n)); }
          let j = rows.findIndex((x) => x.set === U);
          const fresh = j < 0;
          if (fresh) { rows.push({ set: U, to: [null, null], acc: null }); j = rows.length - 1; }
          rows[i].to[c] = j;
          const formula = `δ(D${i}, ${c}) = ` + (parts.length ? parts.join(" ∪ ") + " = " : "") + setName(U, A.n);
          const why = T === 0 ? "空集合讀什麼都還是空集合" : `把 ${setName(T, A.n)} 裡每個狀態讀 ${c} 能到的狀態全部聯集起來`;
          r.push(frame(A, acc, snap(), { T, U, c, row: i, newRow: fresh ? j : null, info: [formula, fresh ? `${setName(U, A.n)} 第一次出現 → 新的 DFA 狀態 D${j}` : `${setName(U, A.n)} 已經是 D${j}，直接填 D${j}`] },
            `處理 <b>D${i} = ${setName(T, A.n)}</b> 讀 <b>${c}</b>：${why}，得到 ${setName(U, A.n)}。` +
            (fresh ? ` 這個集合沒出現過，加進表格成為 <b>D${j}</b>${U === 0 ? "（∅ 就是 dead state：一旦進去就再也出不來，對應「所有猜法都失敗了」）" : ""}。` : ` 表格裡已經有它（D${j}），不用新增。`),
            fresh ? LS.fresh : LS.fill));
        }
        const a = (T & accMask) !== 0;
        rows[i].acc = a;
        r.push(frame(A, acc, snap(), { row: i, info: [a ? `${setName(T, A.n)} 含有 NFA 的接受狀態 → D${i} 是接受狀態` : `${setName(T, A.n)} 沒有 NFA 的接受狀態 → D${i} 不接受`] },
          `D${i} = ${setName(T, A.n)} ${a ? "裡面<b>有</b>" : "裡面<b>沒有</b>"} NFA 的接受狀態，所以 D${i} ${a ? "是" : "不是"} DFA 的接受狀態。NFA 只要<b>有一條</b>路走到接受就接受，所以集合裡有一個就夠。`, LS.acc));
      }
      r.push(frame(A, acc, snap(), { info: [`共 ${rows.length} 個 DFA 狀態（理論上限 2${"⁰¹²³⁴"[A.n]} = ${1 << A.n} 個）`, "只產生從 D0 走得到的集合，其他子集合用不到"] },
        iconHTML("check-circle") + ` 佇列處理完：沒有新集合出現，DFA 共有 <b>${rows.length}</b> 個狀態。` +
        (rows.length < (1 << A.n) ? `只從 D0 出發產生走得到的集合，所以比上限 2<sup>${A.n}</sup> = ${1 << A.n} 少了 ${(1 << A.n) - rows.length} 個。` : `這次剛好用到全部 2<sup>${A.n}</sup> = ${1 << A.n} 個子集合，是最壞情況。`) +
        "表格每一格都是唯一的去處，這就是一台 DFA。", LS.done));
      return r.frames;
    }

    function go() {
      const A = parseNFA(nIn.value);
      if (typeof A === "string") { nIn.classList.add("is-error"); setTimeout(() => nIn.classList.remove("is-error"), 700); return player.load(errFrame(A), { autoplay: false }); }
      const acc = parseSet(aIn.value, A.n, "接受狀態");
      if (typeof acc === "string") { aIn.classList.add("is-error"); setTimeout(() => aIn.classList.remove("is-error"), 700); return player.load(errFrame(acc), { autoplay: false }); }
      player.load(build(A, acc));
    }
    ui.button(player, "轉換", go);
    const EX = {
      "以 01 結尾": ["01,0; -,2; -,-", "2"],
      "倒數第 2 個是 1": ["0,01; 2,2; -,-", "2"],
      "結尾 11 或 01": ["01,01; -,2; -,-", "2"],
      "倒數第 3 個是 1": ["0,01; 2,2; 3,3; -,-", "3"],
    };
    Object.keys(EX).forEach((k) => ui.button(player, k, () => { [nIn.value, aIn.value] = EX[k]; go(); }, "ghost"));

    const demo = build(parseNFA("01,0; -,2; -,-"), [2]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：「以 01 結尾」的 NFA（q0 讀 0 時可以留下或猜「這是倒數第二個字元」跳到 q1）轉成 DFA。可以改 NFA 後按「轉換」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  figure("fsm-chomsky", () => {
    const nodes = [], labels = [];
    const T = [
      ["Type 3", "正規文法", "A → aB、A → a", "有限自動機"],
      ["Type 2", "上下文無關", "A → 任意字串", "下推自動機"],
      ["Type 1", "上下文相關", "|左邊| ≤ |右邊|", "線性有界自動機"],
      ["Type 0", "無限制", "左邊至少一個變數", "Turing machine"],
    ];
    T.forEach((t, k) => {
      const x = 92 + k * 172;
      nodes.push({ id: "b" + k, label: t[0] + " " + t[1], shape: "box", w: 150, h: 40, x, y: 60, state: k === 0 ? "compare" : "default" });
      labels.push({ id: "p" + k, x, y: 108, text: t[2] });
      labels.push({ id: "m" + k, x, y: 136, text: t[3], cls: "strong" });
      if (k < 3) labels.push({ id: "s" + k, x: x + 86, y: 60, text: "⊊", cls: "strong" });
    });
    labels.push({ id: "e0", x: 92, y: 172, text: "例：(01)*、以 01 結尾", anchor: "middle" });
    labels.push({ id: "e1", x: 264, y: 172, text: "例：0ⁿ1ⁿ、括號配對", anchor: "middle" });
    labels.push({ id: "e2", x: 436, y: 172, text: "例：0ⁿ1ⁿ2ⁿ", anchor: "middle" });
    labels.push({ id: "e3", x: 608, y: 172, text: "例：停機的程式", anchor: "middle" });
    return { width: 700, height: 196, nodes, labels };
  });

  figure("fsm-mealy-moore", () => {
    const ML = drawFSM("a", {
      pos: [{ x: 110, y: 140, ux: 0, uy: -1 }, { x: 260, y: 140, ux: 0, uy: -1 }],
      st: [{ label: "s0" }, { label: "s1" }],
      tr: [{ i: 0, j: 0, text: "0/0" }, { i: 0, j: 1, text: "1/0" }, { i: 1, j: 0, text: "0/0" }, { i: 1, j: 1, text: "1/1", state: "active" }],
      startDir: Math.PI,
    });
    const MO = drawFSM("b", {
      pos: [{ x: 440, y: 140, ux: 0, uy: -1 }, { x: 560, y: 140, ux: 0, uy: -1 }, { x: 680, y: 140, ux: 0, uy: -1 }],
      st: [{ label: "A/0" }, { label: "B/0" }, { label: "C/1", state: "active" }],
      tr: [{ i: 0, j: 0, text: "0" }, { i: 0, j: 1, text: "1" }, { i: 1, j: 0, text: "0" }, { i: 1, j: 2, text: "1" }, { i: 2, j: 2, text: "1" }],
      startDir: Math.PI, r: 23,
    });
    // C 讀 0 回到 A：從下方繞過去，避免和 A ⇄ B 重疊
    MO.nodes.push({ id: "bw1", label: "", x: 680, y: 205, r: 2 }, { id: "bw2", label: "", x: 440, y: 205, r: 2 });
    MO.edges.push({ from: "b2", to: "bw1" }, { from: "bw1", to: "bw2" }, { from: "bw2", to: "b0", directed: true });
    MO.labels.push({ id: "bwl", x: 560, y: 219, text: "0", cls: "strong" });
    const labels = ML.labels.concat(MO.labels, [
      { id: "t1", x: 170, y: 22, text: "Mealy：輸出寫在邊上（輸入/輸出）", cls: "title" },
      { id: "t2", x: 540, y: 22, text: "Moore：輸出寫在狀態上", cls: "title" },
      { id: "n1", x: 185, y: 215, text: "2 個狀態：s1 = 上一個是 1" },
      { id: "n2", x: 560, y: 244, text: "3 個狀態：「狀態/輸出」", },
    ]);
    return { width: 720, height: 262, nodes: ML.nodes.concat(MO.nodes), edges: ML.edges.concat(MO.edges), labels };
  });

  figure("fsm-nfa-dfa", () => {
    const N = drawFSM("a", {
      pos: [{ x: 100, y: 130, ux: 0, uy: -1 }, { x: 205, y: 130, ux: 0, uy: -1 }, { x: 310, y: 130, ux: 0, uy: -1 }],
      st: [{ label: "q0" }, { label: "q1" }, { label: "q2", accept: true }],
      tr: [{ i: 0, j: 0, text: "0, 1" }, { i: 0, j: 1, text: "0", state: "active" }, { i: 1, j: 2, text: "1" }],
      startDir: Math.PI * 0.75,
    });
    const D = drawFSM("b", {
      pos: [{ x: 440, y: 130, ux: 0, uy: -1 }, { x: 550, y: 130, ux: 0, uy: -1 }, { x: 660, y: 130, ux: 0, uy: -1 }],
      st: [{ label: "D0", sub: "{q0}" }, { label: "D1", sub: "{q0,q1}" }, { label: "D2", sub: "{q0,q2}", accept: true }],
      tr: [{ i: 0, j: 0, text: "1" }, { i: 0, j: 1, text: "0" }, { i: 1, j: 1, text: "0" }, { i: 1, j: 2, text: "1" }],
      startDir: Math.PI * 0.75,
    });
    // D2 讀 0 → D1、讀 1 → D0：畫在下方
    D.nodes.push({ id: "w1", label: "", x: 620, y: 196, r: 2 }, { id: "w2", label: "", x: 680, y: 196, r: 2 }, { id: "w3", label: "", x: 490, y: 214, r: 2 }, { id: "w4", label: "", x: 680, y: 214, r: 2 });
    D.edges.push({ from: "bring2", to: "w2" }, { from: "w2", to: "w1" }, { from: "w1", to: "b1", directed: true });
    D.labels.push({ id: "wl1", x: 597, y: 196, text: "0", cls: "strong" });
    D.edges.push({ from: "w2", to: "w4" }, { from: "w4", to: "w3" }, { from: "w3", to: "b0", directed: true });
    D.labels.push({ id: "wl2", x: 560, y: 228, text: "1", cls: "strong" });
    const labels = N.labels.concat(D.labels, [
      { id: "t1", x: 190, y: 22, text: "NFA：q0 讀 0 有兩個去處", cls: "title" },
      { id: "t2", x: 550, y: 22, text: "子集構造後的 DFA", cls: "title" },
      { id: "n1", x: 190, y: 200, text: "q1 讀 0、q2 讀任何字元：沒有轉移" },
      { id: "n2", x: 190, y: 222, text: "（那條猜測就此失敗）" },
    ]);
    return { width: 720, height: 246, nodes: N.nodes.concat(D.nodes), edges: N.edges.concat(D.edges), labels };
  });

  figure("fsm-minimize", () => {
    // 原 DFA：A B C D E（E 接受），化簡後 A、C 合併
    const tone = ["g1", "g2", "g1", "g3", "g4"];
    const L = drawFSM("a", {
      pos: [{ x: 85, y: 180, ux: -1, uy: 0 }, { x: 185, y: 100, ux: 0, uy: -1 }, { x: 185, y: 260, ux: 0, uy: 1 }, { x: 305, y: 100, ux: 0, uy: -1 }, { x: 305, y: 260, ux: 0, uy: 1 }],
      st: ["A", "B", "C", "D", "E"].map((l, k) => ({ label: l, tone: tone[k], accept: k === 4 })),
      tr: mergeTr([
        { i: 0, j: 1, sym: "0" }, { i: 0, j: 2, sym: "1" }, { i: 1, j: 1, sym: "0" }, { i: 1, j: 3, sym: "1" },
        { i: 2, j: 1, sym: "0" }, { i: 2, j: 2, sym: "1" }, { i: 3, j: 1, sym: "0" }, { i: 3, j: 4, sym: "1" },
        { i: 4, j: 1, sym: "0" }, { i: 4, j: 2, sym: "1" },
      ]),
      startDir: Math.PI * 0.7,
    });
    const R2 = drawFSM("b", {
      pos: [{ x: 460, y: 180, ux: 0, uy: 1 }, { x: 560, y: 100, ux: 0, uy: -1 }, { x: 660, y: 180, ux: 1, uy: 0 }, { x: 560, y: 260, ux: 0, uy: 1 }],
      st: [{ label: "AC", tone: "g1" }, { label: "B", tone: "g2" }, { label: "D", tone: "g3" }, { label: "E", tone: "g4", accept: true }],
      tr: mergeTr([
        { i: 0, j: 1, sym: "0" }, { i: 0, j: 0, sym: "1" }, { i: 1, j: 1, sym: "0" }, { i: 1, j: 2, sym: "1" },
        { i: 2, j: 1, sym: "0" }, { i: 2, j: 3, sym: "1" }, { i: 3, j: 1, sym: "0" }, { i: 3, j: 0, sym: "1" },
      ]),
      startDir: Math.PI * 1.25,
    });
    const labels = L.labels.concat(R2.labels, [
      { id: "t1", x: 195, y: 16, text: "原本 5 個狀態（同色 = 同一個等價類）", cls: "title" },
      { id: "t2", x: 560, y: 16, text: "化簡後 4 個狀態", cls: "title" },
      { id: "ar", x: 382, y: 180, text: "→", cls: "strong" },
    ]);
    return { width: 720, height: 330, nodes: L.nodes.concat(R2.nodes), edges: L.edges.concat(R2.edges), labels };
  });

  figure("fsm-pumping", () => {
    const nodes = [], labels = [];
    const p = 5, bw = 34, x0 = 120;
    // 第一列：w = 0^p 1^p，切成 x y z
    const w = "0".repeat(p) + "1".repeat(p);
    const part = (k) => (k < 1 ? "x" : k < 3 ? "y" : "z");   // x = 0, y = 00, z = 00 11111
    for (let k = 0; k < w.length; k++) nodes.push({ id: "a" + k, label: w[k], shape: "box", w: bw - 4, h: 30, x: x0 + k * bw, y: 70, state: part(k) === "y" ? "active" : "default" });
    labels.push({ id: "aw", x: 20, y: 70, text: "w = 0⁵1⁵", anchor: "start", cls: "strong" });
    labels.push({ id: "ax", x: x0, y: 34, text: "x", cls: "strong" });
    labels.push({ id: "ay", x: x0 + 1.5 * bw, y: 34, text: "y（非空）", cls: "strong" });
    labels.push({ id: "az", x: x0 + 6 * bw, y: 34, text: "z", cls: "strong" });
    labels.push({ id: "ab", x: x0 + 2 * bw, y: 106, text: "|xy| ≤ p = 5：y 一定落在前面的 0 裡", anchor: "middle" });
    // 第二列：x y y z
    const v = "0" + "00" + "00" + "00" + "11111";
    for (let k = 0; k < v.length; k++) nodes.push({ id: "b" + k, label: v[k], shape: "box", w: bw - 4, h: 30, x: x0 + k * bw, y: 170, state: k >= 1 && k < 5 ? "active" : "default" });
    labels.push({ id: "bw", x: 20, y: 170, text: "xy²z", anchor: "start", cls: "strong" });
    labels.push({ id: "bb", x: x0 + 5.5 * bw, y: 208, text: "7 個 0、5 個 1：不在 {0ⁿ1ⁿ} 裡 → 矛盾", cls: "warn" });
    return { width: 720, height: 230, nodes, labels };
  });
})();
