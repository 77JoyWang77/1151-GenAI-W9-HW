/* =====================================================================
   Basic Counting Principles（計數基本原理）主題的視覺化
   - cb-strings : 輸入字元集、長度（可給範圍）、開頭／結尾（且／或）、不重複、至少一個某字元，
                  逐步用乘法原理（一格一格數選擇）、減法原理（|A ∪ B|、全部 − 一個都沒有）、
                  加法原理（不同長度相加）拆解，小規模時畫出樹狀圖，最後和暴力列舉比對
   - 靜態圖：cb-tree-product、cb-function-arrows、cb-digit-blocks、cb-subtraction-strips、
             cb-division-circle、cb-tree-no11
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/discrete-math/counting-basics.c 原封不動取出（.work/sync_code.py）
  const CODE_STR = /*CODE:countStrings*/[
      "long long countStrings(int n, int k, int first, int last, int distinct, int ban) {",
      "  int avail = k - (ban >= 0);                    /* 可以用的字元數 */",
      "  int fixedPos = 0, used = 0;                    /* 指定了幾格、指定的字元用掉幾個 */",
      "  long long total = 1;",
      "  if (n == 1 && last >= 0) {                     /* 長度 1：頭和尾是同一格 */",
      "    if (first >= 0 && first != last) return 0;",
      "    first = last; last = -1;",
      "  }",
      "  if ((first >= 0 && first == ban) || (last >= 0 && last == ban)) return 0;",
      "  if (first >= 0) { fixedPos++; used++; }        /* 指定的格子只有 1 種選擇 */",
      "  if (last >= 0) {",
      "    if (distinct && last == first) return 0;     /* 不重複卻要求頭尾相同 */",
      "    fixedPos++;",
      "    if (last != first) used++;",
      "  }",
      "  for (int i = 0; i < n - fixedPos; i++) {       /* 其餘的格子一格一格乘 */",
      "    int c = distinct ? avail - used - i : avail; /* 不重複：每填一格少一種 */",
      "    if (c <= 0) return 0;",
      "    total *= c;",
      "  }",
      "  return total;",
      "}"
  ];
  const CODE_ONE = /*CODE:countOne*/[
      "long long countOne(int n, int k, int first, int last, int orMode, int distinct, int ban) {",
      "  if (orMode && first >= 0 && last >= 0)",
      "    return countStrings(n, k, first, -1, distinct, ban)",
      "         + countStrings(n, k, -1, last, distinct, ban)",
      "         - countStrings(n, k, first, last, distinct, ban);   /* 兩個都成立的被算了兩次 */",
      "  return countStrings(n, k, first, last, distinct, ban);",
      "}"
  ];
  const CODE_RULE = /*CODE:countRule*/[
      "long long countRule(int lo, int hi, int k, int first, int last, int orMode, int distinct, int need) {",
      "  long long sum = 0;",
      "  for (int n = lo; n <= hi; n++) {               /* 加法原理：長度不同的字串互斥 */",
      "    long long all = countOne(n, k, first, last, orMode, distinct, -1);",
      "    long long none = need >= 0 ? countOne(n, k, first, last, orMode, distinct, need) : 0;",
      "    sum += all - none;                           /* 至少一個 = 全部 − 一個都沒有 */",
      "  }",
      "  return sum;",
      "}"
  ];

  const MINUS = "−";
  const SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sup = (n) => String(n).split("").map((d) => SUPS[+d]).join("");

  // =====================================================================
  // 共用：畫一棵樹（每個節點 { id, label, children, state }），葉子平均分布
  // =====================================================================
  function layoutTree(root, x0, x1, y0, y1) {
    const leaves = [];
    let depth = 0;
    (function walk(n, d) {
      n.d = d; depth = Math.max(depth, d);
      if (!n.children || !n.children.length) leaves.push(n);
      else n.children.forEach((c) => walk(c, d + 1));
    })(root, 0);
    const step = (x1 - x0) / leaves.length;
    leaves.forEach((n, i) => (n.x = x0 + step * (i + 0.5)));
    (function place(n) {
      if (n.children && n.children.length) {
        n.children.forEach(place);
        n.x = (n.children[0].x + n.children[n.children.length - 1].x) / 2;
      }
      n.y = depth ? y0 + ((y1 - y0) * n.d) / depth : y0;
    })(root);
    const r = Math.max(8, Math.min(16, step / 2 - 1.5));
    const nodes = [], edges = [];
    (function emit(n) {
      nodes.push({ id: n.id, label: n.label, x: n.x, y: n.y, r: n.r || r, state: n.state || "default", sub: n.sub || "" });
      (n.children || []).forEach((c) => {
        edges.push({ from: n.id, to: c.id, state: c.edge || (c.state === "muted" ? "muted" : "default") });
        emit(c);
      });
    })(root);
    return { nodes, edges, r };
  }

  // =====================================================================
  // 1. cb-strings：字串計數
  // =====================================================================
  const CODE = [].concat(CODE_STR, [""], CODE_ONE, [""], CODE_RULE);
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    avail: ln("int avail = k - (ban >= 0);"),
    len1: ln("if (n == 1 && last >= 0) {"),
    len1bad: ln("if (first >= 0 && first != last) return 0;"),
    banned: ln("if ((first >= 0 && first == ban) || (last >= 0 && last == ban)) return 0;"),
    first: ln("if (first >= 0) { fixedPos++; used++; }"),
    same: ln("if (distinct && last == first) return 0;"),
    last: ln("    fixedPos++;"),
    loop: ln("for (int i = 0; i < n - fixedPos; i++) {"),
    c: ln("int c = distinct ? avail - used - i : avail;"),
    zero: ln("if (c <= 0) return 0;"),
    mul: ln("total *= c;"),
    ret: ln("return total;"),
    ieA: ln("return countStrings(n, k, first, -1, distinct, ban)"),
    ieB: ln("+ countStrings(n, k, -1, last, distinct, ban)"),
    ieAB: ln("- countStrings(n, k, first, last, distinct, ban);"),
    single: ln("return countStrings(n, k, first, last, distinct, ban);"),
    forN: ln("for (int n = lo; n <= hi; n++) {"),
    all: ln("long long all = countOne("),
    none: ln("long long none = need >= 0"),
    sub: ln("sum += all - none;"),
    retSum: ln("return sum;"),
  };

  const W1 = 720, H1 = 480;
  const MAXN = 8, MAXK = 26, MAXBRUTE = 2000000, MAXTREE = 27;

  // 乘法原理：和 C 的 countStrings 同一套規則，另外記下每一格的選擇數給畫面用
  function termBoxes(n, k, first, last, distinct, ban, ch) {
    const boxes = [];
    for (let p = 0; p < n; p++) boxes.push({ count: null, sub: "", state: "default" });
    const avail = k - (ban >= 0 ? 1 : 0);
    let used = 0;
    if (n === 1 && last >= 0) {
      if (first >= 0 && first !== last) {
        boxes[0] = { count: 0, sub: "衝突", state: "removed" };
        return { boxes, total: 0, why: `長度 1 時開頭和結尾是同一格，不可能同時是「${esc(ch[first])}」和「${esc(ch[last])}」`, lines: [L.len1, L.len1bad] };
      }
      first = last; last = -1;
    }
    if ((first >= 0 && first === ban) || (last >= 0 && last === ban)) {
      const c = first === ban ? first : last;
      const p = first === ban ? 0 : n - 1;
      boxes[p] = { count: 0, sub: "衝突", state: "removed" };
      return { boxes, total: 0, why: `指定的「${esc(ch[c])}」正好是這次不准出現的字元，一個都數不到`, lines: [L.banned] };
    }
    const fixed = new Set();
    const parts = [];
    if (first >= 0) { boxes[0] = { count: 1, sub: "固定 " + ch[first], state: "active" }; fixed.add(0); used++; parts.push(`第 1 格固定是「${esc(ch[first])}」`); }
    if (last >= 0) {
      if (distinct && last === first) {
        boxes[n - 1] = { count: 0, sub: "衝突", state: "removed" };
        return { boxes, total: 0, why: `字元不可重複，開頭和結尾卻都要是「${esc(ch[first])}」`, lines: [L.first, L.same] };
      }
      boxes[n - 1] = { count: 1, sub: "固定 " + ch[last], state: "active" }; fixed.add(n - 1);
      if (last !== first) used++;
      parts.push(`第 ${n} 格固定是「${esc(ch[last])}」`);
    }
    let total = 1, i = 0;
    const free = [];
    for (let p = 0; p < n; p++) {
      if (fixed.has(p)) continue;
      const c = distinct ? avail - used - i : avail;
      if (c <= 0) {
        boxes[p] = { count: 0, sub: "沒字可用", state: "removed" };
        return { boxes, total: 0, why: `字元不可重複，只有 ${avail} 個字元可用，填到第 ${p + 1} 格就用完了`, lines: [L.c, L.zero] };
      }
      boxes[p] = { count: c, sub: distinct ? (used + i ? `扣 ${used + i} 個` : "任選") : ban >= 0 ? "不用 " + ch[ban] : "任選", state: "compare" };
      free.push(c);
      total *= c; i++;
    }
    if (free.length) {
      if (distinct) parts.push(`其餘 ${free.length} 格不能和前面用過的重複，依序 ${free.join("、")} 種`);
      else parts.push(`其餘 ${free.length} 格每格 ${avail} 種${ban >= 0 ? `（${k} 個字元扣掉「${esc(ch[ban])}」）` : ""}`);
    }
    const lines = [];
    if (ban >= 0) lines.push(L.avail);
    if (first >= 0) lines.push(L.first);
    if (last >= 0) lines.push(L.last);
    lines.push(L.c, L.mul);
    return { boxes, total, why: parts.join("；"), lines };
  }

  function satisfies(s, m) {
    const n = s.length;
    const a = m.first < 0 || s[0] === m.first, b = m.last < 0 || s[n - 1] === m.last;
    if (m.first >= 0 && m.last >= 0 && m.orMode) { if (!(a || b)) return false; }
    else if (!(a && b)) return false;
    if (m.distinct && new Set(s).size !== n) return false;
    return m.need < 0 || s.includes(m.need);
  }

  // 暴力列舉長度 n 的全部 k^n 個字串
  function brute(n, m, keep) {
    const k = m.ch.length, s = new Array(n).fill(0);
    let cnt = 0;
    const ex = [];
    for (;;) {
      if (satisfies(s, m)) { cnt++; if (ex.length < keep) ex.push(s.map((c) => m.ch[c]).join("")); }
      let p = n - 1;
      while (p >= 0 && s[p] === k - 1) s[p--] = 0;
      if (p < 0) break;
      s[p]++;
    }
    return { cnt, ex };
  }

  function buildTree(n, m) {
    const k = m.ch.length;
    let valid = 0;
    function make(prefix) {
      const id = "t" + (prefix.length ? prefix.join(".") : "root");
      if (prefix.length === n) {
        const ok = satisfies(prefix, m);
        if (ok) valid++;
        return { id, label: m.ch[prefix[n - 1]], state: ok ? "found" : "muted", ok };
      }
      const children = [];
      for (let c = 0; c < k; c++) children.push(make(prefix.concat(c)));
      const any = children.some((c) => c.ok);
      return { id, label: prefix.length ? m.ch[prefix[prefix.length - 1]] : "", r: prefix.length ? null : 7, state: prefix.length ? (any ? "visited" : "muted") : "default", children, ok: any };
    }
    const root = make([]);
    const t = layoutTree(root, 20, W1 - 20, 318, 458);
    return { t, valid };
  }

  register("cb-strings", function (root) {
    const player = new Player(root, {
      title: "Counting Strings 字串計數",
      width: W1, height: H1, wide: true,
      code: CODE,
      legend: [["active", "指定的格子（1 種）"], ["compare", "自由的格子"], ["visited", "底下有符合的分支"], ["found", "符合條件"], ["muted", "不符合／剪掉"], ["removed", "不可能"]],
    });

    function condText(m, f, l) {
      const a = f >= 0 ? `開頭是 ${m.ch[f]}` : "", b = l >= 0 ? `結尾是 ${m.ch[l]}` : "";
      if (a && b) return `${a} 且 ${b}`;
      return a || b || "沒有頭尾限制";
    }

    function build(m) {
      const r = new Recorder();
      const k = m.ch.length;
      const ie = m.orMode && m.first >= 0 && m.last >= 0;
      const ch = m.ch;
      const N = (c) => esc(ch[c]);
      const rule = [];
      rule.push(`字元集 {${ch.map(esc).join(", ")}}（${k} 個）`);
      rule.push(m.lo === m.hi ? `長度 ${m.lo}` : `長度 ${m.lo}～${m.hi}`);
      if (m.first >= 0 && m.last >= 0) rule.push(`開頭是 ${N(m.first)} ${m.orMode ? "或" : "且"} 結尾是 ${N(m.last)}`);
      else if (m.first >= 0) rule.push(`開頭是 ${N(m.first)}`);
      else if (m.last >= 0) rule.push(`結尾是 ${N(m.last)}`);
      if (m.distinct) rule.push("字元不重複");
      if (m.need >= 0) rule.push(`至少一個 ${N(m.need)}`);
      const ruleText = rule.join("、");
      const titleLab = { id: "rule", x: 20, y: 22, text: ruleText.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'"), cls: "strong", anchor: "start" };
      const results = [];   // 每個長度的答案（加法原理用）

      const BX = (j, n) => {
        const gap = n <= 6 ? 92 : 78;
        return 60 + j * gap;
      };
      function boxFrame(n, tb, head, ledger, caption, line, extra) {
        const nodes = [], labels = [titleLab];
        labels.push({ id: "head", x: 20, y: 62, text: head, cls: "", anchor: "start" });
        tb.boxes.forEach((b, j) => {
          nodes.push({ id: "b" + j, label: b.count == null ? "" : String(b.count), x: BX(j, n), y: 112, shape: "box", w: 54, h: 40, state: b.state, sub: b.sub || `第 ${j + 1} 格` });
          if (j < n - 1) labels.push({ id: "x" + j, x: (BX(j, n) + BX(j + 1, n)) / 2, y: 112, text: "×", cls: "strong" });
        });
        labels.push({ id: "eq", x: BX(n - 1, n) + 40, y: 112, text: "= " + tb.total.toLocaleString("en-US"), cls: tb.total ? "strong" : "warn", anchor: "start" });
        ledger.forEach((t, i) => labels.push({ id: "led" + i, x: 20, y: 178 + 24 * i, text: t.text, cls: t.cls || "", anchor: "start" }));
        if (results.length && m.lo !== m.hi) labels.push({ id: "sumline", x: 20, y: 288, text: "加法原理（長度互斥）：" + results.map((x) => `長度 ${x.n} 有 ${x.v.toLocaleString("en-US")} 個`).join("，"), cls: "", anchor: "start" });
        const f = { nodes, edges: [], labels: labels.concat((extra && extra.labels) || []), caption, line };
        if (extra && extra.nodes) { f.nodes = f.nodes.concat(extra.nodes); f.edges = extra.edges; }
        return f;
      }

      // 開場
      {
        const tb0 = { boxes: Array.from({ length: m.lo }, () => ({ count: null, sub: "", state: "ghost" })), total: 0 };
        const f = boxFrame(m.lo, tb0, `每一格要填一個字元：先數每格有幾種選擇，再相乘`, [], "", null);
        f.labels = f.labels.filter((l) => l.id !== "eq");
        const plan = [];
        if (m.lo !== m.hi) plan.push(`長度 ${m.lo}～${m.hi} 的字串彼此不重疊，用<b>加法原理</b>：每個長度各自算再相加`);
        if (ie) plan.push(`「開頭 ${N(m.first)} <b>或</b>結尾 ${N(m.last)}」的兩種情況會重疊，用<b>減法原理</b> |A ∪ B| = |A| + |B| − |A ∩ B|`);
        if (m.need >= 0) plan.push(`「至少一個 ${N(m.need)}」直接數要分很多情況，改用<b>減法原理</b>：全部 − 一個 ${N(m.need)} 都沒有`);
        plan.push(`每一個「固定條件」的集合都用<b>乘法原理</b>一格一格數`);
        f.caption = `條件：${ruleText}。計畫：` + plan.join("；") + "。";
        f.line = L.forN;
        r.push(f);
      }

      for (let n = m.lo; n <= m.hi; n++) {
        const ledger = [];
        const sets = [{ ban: -1, name: "全部" }];
        if (m.need >= 0) sets.push({ ban: m.need, name: `一個 ${ch[m.need]} 都沒有` });
        const setVal = [];
        let lastTb = null;
        sets.forEach((st, si) => {
          const terms = ie
            ? [{ f: m.first, l: -1, nm: "|A|", sign: "+", line: L.ieA }, { f: -1, l: m.last, nm: "|B|", sign: "+", line: L.ieB }, { f: m.first, l: m.last, nm: "|A ∩ B|", sign: MINUS, line: L.ieAB }]
            : [{ f: m.first, l: m.last, nm: "", sign: "+", line: L.single }];
          const vals = [];
          terms.forEach((t, ti) => {
            const tb = termBoxes(n, k, t.f, t.l, m.distinct, st.ban, ch);
            lastTb = tb;
            vals.push(tb.total);
            const cond = condText(m, t.f, t.l);
            const banTxt = st.ban >= 0 ? `，而且一個 ${ch[st.ban]} 都沒有` : "";
            const head = `長度 ${n}｜${t.nm ? t.nm + "：" : ""}${cond}${banTxt}${m.distinct ? "，不重複" : ""}`;
            const single = terms.length === 1;
            const led = ledger.slice();
            if (single) led.push({ text: `${st.name}（${cond}）= ${tb.boxes.map((b) => b.count).join(" × ")} = ${tb.total.toLocaleString("en-US")}` });
            else led.push({ text: `${st.name}：` + vals.map((v, q) => `${terms[q].nm} = ${v.toLocaleString("en-US")}`).join("，") });
            let cap = `長度 ${n}，數「${esc(cond)}${esc(banTxt)}」${t.nm ? `（${t.nm}）` : ""}：`;
            if (tb.total === 0) cap += tb.why + "，所以是 <b>0</b>。";
            else cap += `${tb.why}。每一格的選擇數不受前面選了哪個字元影響，<b>乘法原理</b>：${tb.boxes.map((b) => b.count).join(" × ")} = <b>${tb.total.toLocaleString("en-US")}</b>。`;
            if (st.ban >= 0 && si === 1 && ti === 0) cap += ` 這是「至少一個 ${N(st.ban)}」的反面：字元集少了 ${N(st.ban)}，可用的字元從 ${k} 個變 ${k - 1} 個。`;
            if (ie && ti === 2) cap += ` A ∩ B 是開頭、結尾<b>同時</b>成立的字串，在 |A| 和 |B| 各被算了一次，等一下要扣掉一次。`;
            r.push(boxFrame(n, tb, head, led, cap, [t.line].concat(tb.lines)));
          });
          const v = ie ? vals[0] + vals[1] - vals[2] : vals[0];
          setVal.push(v);
          if (ie) {
            ledger.push({ text: `${st.name} = |A| + |B| − |A ∩ B| = ${vals[0].toLocaleString("en-US")} + ${vals[1].toLocaleString("en-US")} − ${vals[2].toLocaleString("en-US")} = ${v.toLocaleString("en-US")}` });
            r.push(boxFrame(n, lastTb, `長度 ${n}｜減法原理：|A ∪ B| = |A| + |B| − |A ∩ B|`, ledger, `「開頭 ${N(m.first)} 或結尾 ${N(m.last)}」= |A| + |B| − |A ∩ B| = ${vals[0]} + ${vals[1]} − ${vals[2]} = <b>${v}</b>。` + (vals[2] ? `只做 |A| + |B| = ${vals[0] + vals[1]} 的話，兩頭都符合的 ${vals[2]} 個字串會被算兩次。` : `這裡 A ∩ B 是空的（兩個條件不可能同時成立），減法原理退化成加法原理。`), [L.ieA, L.ieB, L.ieAB]));
          } else {
            const cond = condText(m, m.first, m.last);
            ledger.push({ text: `${st.name}（${cond}）= ${lastTb.boxes.map((b) => b.count).join(" × ")} = ${v.toLocaleString("en-US")}` });
          }
        });
        let ans = setVal[0];
        if (m.need >= 0) {
          ans = setVal[0] - setVal[1];
          ledger.push({ text: `至少一個 ${ch[m.need]} = 全部 − 一個都沒有 = ${setVal[0].toLocaleString("en-US")} − ${setVal[1].toLocaleString("en-US")} = ${ans.toLocaleString("en-US")}`, cls: "ok" });
          r.push(boxFrame(n, lastTb, `長度 ${n}｜減法原理：至少一個 = 全部 − 一個都沒有`, ledger, `「至少一個 ${N(m.need)}」的反面是「一個 ${N(m.need)} 都沒有」，兩者合起來剛好是全部。所以 ${setVal[0].toLocaleString("en-US")} − ${setVal[1].toLocaleString("en-US")} = <b>${ans.toLocaleString("en-US")}</b>。直接數「恰好 1 個、恰好 2 個……」也可以，但要分 ${n} 種情況。`, [L.none, L.sub]));
        } else ledger[ledger.length - 1].cls = "ok";

        // 列舉比對
        const bf = brute(n, m, 8);
        const same = bf.cnt === ans;
        results.push({ n, v: ans });
        const total = Math.pow(k, n);
        let extra = { labels: [] };
        let cap;
        if (total <= MAXTREE && n <= 4) {
          const tr = buildTree(n, m);
          extra = { nodes: tr.t.nodes, edges: tr.t.edges, labels: [{ id: "treecap", x: 20, y: 300, text: `樹狀圖：${k}${sup(n)} = ${total} 片葉子，綠色 ${tr.valid} 片符合條件`, cls: "", anchor: "start" }] };
          cap = `用<b>樹狀圖</b>把長度 ${n} 的 ${total} 個字串全部畫出來：從上往下每一層選一格的字元，每片葉子是一個字串。符合條件的葉子（綠色）有 <b>${bf.cnt}</b> 個，`;
          cap += same ? `和公式算的 ${ans} 一樣。整棵子樹都不符合的分支是灰色${m.first >= 0 && !ie ? `：開頭限制一出手，其他 ${k - 1} 個開頭的子樹整個被剪掉` : ""}。` : `<b>和公式 ${ans} 不一致</b>，請回報。`;
        } else {
          extra.labels.push({ id: "bf1", x: 20, y: 330, text: `暴力列舉長度 ${n} 的全部 ${k}${sup(n)} = ${total.toLocaleString("en-US")} 個字串，符合的有 ${bf.cnt.toLocaleString("en-US")} 個`, cls: same ? "ok" : "warn", anchor: "start" });
          if (bf.ex.length) extra.labels.push({ id: "bf2", x: 20, y: 358, text: "例如：" + bf.ex.join("、") + (bf.cnt > bf.ex.length ? "……" : ""), cls: "", anchor: "start" });
          cap = `${k}<sup>${n}</sup> = ${total.toLocaleString("en-US")} 個字串太多，樹狀圖畫不下，改用程式一個一個檢查：符合的有 <b>${bf.cnt.toLocaleString("en-US")}</b> 個，` + (same ? `和公式一樣。` : `<b>和公式 ${ans} 不一致</b>，請回報。`);
        }
        const fr = boxFrame(n, lastTb, `長度 ${n}｜答案 ${ans.toLocaleString("en-US")}，用列舉驗算`, ledger, cap, null, extra);
        fr.nodes = fr.nodes.filter((x) => !/^b\d+$/.test(x.id));     // 驗算畫面只留算式與列舉結果
        fr.labels = fr.labels.filter((l) => l.id !== "eq" && !/^x\d+$/.test(l.id));
        r.push(fr);
      }

      if (m.lo !== m.hi) {
        const tot = results.reduce((s, x) => s + x.v, 0);
        const f = boxFrame(m.hi, { boxes: [], total: 0 }, `加法原理：長度 ${m.lo}～${m.hi} 的答案相加`, [], `不同長度的字串不可能是同一個，各長度的集合<b>互斥</b>，<b>加法原理</b>：${results.map((x) => x.v.toLocaleString("en-US")).join(" + ")} = <b>${tot.toLocaleString("en-US")}</b>。每個長度都已經和暴力列舉比對過。`, [L.forN, L.sub, L.retSum]);
        f.nodes = [];                                   // 總結畫面不需要格子
        f.labels = f.labels.filter((l) => !/^(sumline|eq|x\d+|led\d+)$/.test(l.id));
        f.labels.push({ id: "led0", x: 20, y: 178, text: results.map((x) => `長度 ${x.n}：${x.v.toLocaleString("en-US")}`).join("，"), anchor: "start" });
        f.labels.push({ id: "led1", x: 20, y: 202, text: "合計 = " + results.map((x) => x.v.toLocaleString("en-US")).join(" + ") + " = " + tot.toLocaleString("en-US"), cls: "ok", anchor: "start" });
        r.push(f);
      }
      return r.frames;
    }
    // ---------- 輸入 ----------
    const field = (lab, val, w, ph) => {
      const s = document.createElement("span");
      s.textContent = lab;
      player.toolbar.appendChild(s);
      const el = ui.input(player, { value: val, width: w, placeholder: ph });
      el.setAttribute("aria-label", lab);
      return el;
    };
    const inCh = field("字元", "abc", 84, "例：01、a-e");
    const inN = field("長度", "3", 50, "3 或 2-4");
    const inF = field("開頭", "a", 38, "不限");
    const inL = field("結尾", "", 38, "不限");
    const inNeed = field("至少一個", "c", 38, "不限");
    let orMode = false, distinct = false;
    const btOr = ui.button(player, "頭尾：且", () => { orMode = !orMode; sync(); run(true); }, "ghost");
    const btD = ui.button(player, "可重複", () => { distinct = !distinct; sync(); run(true); }, "ghost");
    function sync() { btOr.textContent = orMode ? "頭尾：或" : "頭尾：且"; btD.textContent = distinct ? "不重複" : "可重複"; }

    function flash(el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
    function fail(el, msg) {
      if (el) flash(el);
      player.load([{ caption: iconHTML("alert") + " " + msg, line: null, labels: [] }], { autoplay: false });
    }
    function parseChars(raw) {
      const s = raw.trim();
      const m = s.match(/^(\S)\s*[-–~～]\s*(\S)$/);
      let arr;
      if (m) {
        const a = m[1].codePointAt(0), b = m[2].codePointAt(0);
        if (a > b) return { err: `範圍「${esc(s)}」的起點在終點後面` };
        if (b - a + 1 > MAXK) return { err: `範圍「${esc(s)}」超過 ${MAXK} 個字元` };
        arr = [];
        for (let c = a; c <= b; c++) arr.push(String.fromCodePoint(c));
      } else {
        arr = Array.from(s.replace(/[\s,，、]/g, ""));
      }
      if (!arr.length) return { err: "字元集是空的，至少要 1 個字元，例如 <code>01</code> 或 <code>a-e</code>" };
      if (arr.length > MAXK) return { err: `字元集最多 ${MAXK} 個字元` };
      const dup = arr.find((c, i) => arr.indexOf(c) !== i);
      if (dup) return { err: `字元「${esc(dup)}」重複出現了，字元集裡每個字元只能寫一次` };
      return { arr };
    }
    function pick(el, arr, what) {
      const s = el.value.trim();
      if (!s) return -1;
      if (Array.from(s).length !== 1) return { err: `${what}只能填一個字元（留空代表不限）` };
      const i = arr.indexOf(s);
      if (i < 0) return { err: `${what}的「${esc(s)}」不在字元集裡` };
      return i;
    }

    function run(autoplay) {
      const pc = parseChars(inCh.value);
      if (pc.err) return fail(inCh, pc.err);
      const ch = pc.arr;
      const nm = inN.value.trim().match(/^(\d+)(?:\s*[-–~～]\s*(\d+))?$/);
      if (!nm) return fail(inN, `長度要寫成一個整數（例如 <code>3</code>）或範圍（例如 <code>2-4</code>）`);
      const lo = +nm[1], hi = nm[2] ? +nm[2] : lo;
      if (lo < 1 || hi > MAXN || lo > hi) return fail(inN, `長度要在 1～${MAXN} 之間，範圍的起點不能大於終點`);
      if (hi - lo > 2) return fail(inN, `長度範圍最多 3 種（例如 4-6），畫面才放得下每個長度的步驟`);
      let sum = 0;
      for (let n = lo; n <= hi; n++) sum += Math.pow(ch.length, n);
      if (sum > MAXBRUTE) return fail(inN, `${ch.length} 個字元、長度到 ${hi} 共 ${sum.toLocaleString("en-US")} 個字串，超過 ${MAXBRUTE.toLocaleString("en-US")} 個，暴力驗算太慢。請縮短長度或減少字元。`);
      const f = pick(inF, ch, "開頭"); if (f.err) return fail(inF, f.err);
      const l = pick(inL, ch, "結尾"); if (l.err) return fail(inL, l.err);
      const nd = pick(inNeed, ch, "「至少一個」"); if (nd.err) return fail(inNeed, nd.err);
      player.load(build({ ch, lo, hi, first: f, last: l, orMode, distinct, need: nd }), { autoplay });
    }
    ui.button(player, "計數", () => run(true));
    [inCh, inN, inF, inL, inNeed].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && run(true)));
    const ex = (label, c, n, f, l, o, d, nd) => ui.button(player, label, () => {
      inCh.value = c; inN.value = n; inF.value = f; inL.value = l; inNeed.value = nd; orMode = o; distinct = d; sync(); run(true);
    }, "ghost");
    ex("abc：開頭 a、至少一個 c", "abc", "3", "a", "", false, false, "c");
    ex("bit：開頭 1 或結尾 0", "01", "4", "1", "0", true, false, "");
    ex("數字 4～6 位：至少一個 7", "0-9", "4-6", "", "", false, false, "7");
    ex("a–e 不重複：開頭或結尾是 a", "a-e", "3", "a", "a", true, true, "");

    run(false);
    const f0 = player.frames[0];
    if (f0) { f0.caption = iconHTML("play") + " 按播放看示範。" + f0.caption; player.show(0, true); }
  });

  // =====================================================================
  // 靜態圖
  // =====================================================================
  // 圖 1：乘法原理的樹狀圖：第 1 格 {A, B}、第 2 格 {1, 2, 3}
  figure("cb-tree-product", () => {
    const root = { id: "r", label: "", r: 7, children: ["A", "B"].map((a) => ({
      id: a, label: a, state: "compare",
      children: ["1", "2", "3"].map((d) => ({ id: a + d, label: d, state: "found", sub: a + d })),
    })) };
    const t = layoutTree(root, 150, 610, 40, 190);
    t.nodes.forEach((n) => { if (n.r !== 7) n.r = 18; });
    return {
      width: 640, height: 262,
      nodes: t.nodes, edges: t.edges,
      labels: [
        { id: "l1", x: 20, y: 115, text: "第 1 步：2 種", anchor: "start" },
        { id: "l2", x: 20, y: 190, text: "第 2 步：各 3 種", anchor: "start" },
        { id: "l3", x: 380, y: 246, text: "葉子 = 2 × 3 = 6 種結果", cls: "strong" },
      ],
    };
  });

  // 圖 2：函數 = 定義域每個元素各挑一個像
  figure("cb-function-arrows", () => {
    const A = ["a", "b", "c"], B = ["1", "2"];
    const nodes = [], edges = [], labels = [];
    A.forEach((x, i) => nodes.push({ id: "A" + x, label: x, x: 140, y: 60 + i * 70, state: "compare" }));
    B.forEach((y, j) => nodes.push({ id: "B" + y, label: y, x: 360, y: 95 + j * 70, state: "default" }));
    const chosen = { a: "1", b: "1", c: "2" };
    A.forEach((x) => B.forEach((y) => edges.push({ from: "A" + x, to: "B" + y, directed: true, dashed: chosen[x] !== y, state: chosen[x] === y ? "found" : "muted" })));
    labels.push({ id: "ta", x: 140, y: 18, text: "定義域 A（3 個）", cls: "title" });
    labels.push({ id: "tb", x: 360, y: 18, text: "對應域 B（2 個）", cls: "title" });
    A.forEach((x, i) => labels.push({ id: "c" + x, x: 72, y: 60 + i * 70, text: "2 種", anchor: "end" }));
    labels.push({ id: "f1", x: 420, y: 80, text: "a、b、c 各挑 1 個像：", anchor: "start" });
    labels.push({ id: "f2", x: 420, y: 108, text: "2 × 2 × 2 = 2³ = 8 個", cls: "strong", anchor: "start" });
    labels.push({ id: "f3", x: 420, y: 150, text: "綠色實線是其中一個：", anchor: "start" });
    labels.push({ id: "f4", x: 420, y: 174, text: "f(a) = 1、f(b) = 1、f(c) = 2", anchor: "start" });
    labels.push({ id: "f5", x: 420, y: 216, text: "指數是定義域大小 |A|", cls: "warn", anchor: "start" });
    return { width: 640, height: 250, nodes, edges, labels };
  });

  // 圖 3：依位數分段（加法原理）
  figure("cb-digit-blocks", () => {
    const blk = [
      { id: "d1", x: 90, w: 120, label: "0～8", sub: "5 個 × 1 位 = 5 位", st: "visited" },
      { id: "d2", x: 250, w: 150, label: "10～98", sub: "45 個 × 2 位 = 90 位", st: "visited" },
      { id: "d3", x: 470, w: 240, label: "100～998", sub: "450 個 × 3 位 = 1350 位", st: "active" },
    ];
    const nodes = blk.map((b) => ({ id: b.id, label: b.label, x: b.x, y: 100, shape: "box", w: b.w, h: 44, state: b.st, sub: b.sub }));
    return {
      width: 640, height: 230, nodes,
      pointers: [{ id: "p", label: "第 1000 位在這一段", target: "d3", dir: "up", state: "active" }],
      labels: [
        { id: "t1", x: 90, y: 160, text: "第 1～5 位" },
        { id: "t2", x: 250, y: 160, text: "第 6～95 位" },
        { id: "t3", x: 470, y: 160, text: "第 96～1445 位" },
        { id: "t4", x: 320, y: 205, text: "1000 − 95 = 905 = 3 × 301 + 2 → 第 302 個三位數偶數 702 的第 2 位：0", cls: "strong" },
      ],
    };
  });

  // 圖 4：減法原理：長度 8 的 bit string，開頭 1 或結尾 00
  figure("cb-subtraction-strips", () => {
    const rows = [
      { id: "A", y: 50, pat: "1??????? ".trim(), name: "|A| 開頭是 1", val: "+ 2⁷ = 128" },
      { id: "B", y: 110, pat: "??????00", name: "|B| 結尾是 00", val: "+ 2⁶ = 64" },
      { id: "AB", y: 170, pat: "1?????00", name: "|A ∩ B| 都成立", val: "− 2⁵ = 32" },
    ];
    const nodes = [], labels = [];
    rows.forEach((r) => {
      labels.push({ id: r.id + "n", x: 18, y: r.y, text: r.name, anchor: "start" });
      Array.from(r.pat).forEach((c, i) => nodes.push({ id: r.id + i, label: c === "?" ? "" : c, x: 175 + i * 38, y: r.y, shape: "box", w: 32, h: 32, state: c === "?" ? "compare" : r.id === "AB" ? "removed" : "active" }));
      labels.push({ id: r.id + "v", x: 480, y: r.y, text: r.val, cls: r.id === "AB" ? "warn" : "strong", anchor: "start" });
    });
    labels.push({ id: "tot", x: 480, y: 215, text: "= 160", cls: "strong", anchor: "start" });
    labels.push({ id: "q", x: 175 + 3.5 * 38, y: 215, text: "藍格可填 0 或 1（2 種）；固定的格子只有 1 種" });
    return { width: 640, height: 235, nodes, labels };
  });

  // 圖 5：除法原理：3 人圍圓桌，6 種直線排法每 3 種是同一種坐法
  figure("cb-division-circle", () => {
    const g1 = ["ABC", "BCA", "CAB"], g2 = ["ACB", "CBA", "BAC"];
    const nodes = [], labels = [];
    g1.forEach((s, i) => nodes.push({ id: "g1" + i, label: s, x: 80 + i * 80, y: 95, shape: "box", w: 62, h: 34, state: "compare" }));
    g2.forEach((s, i) => nodes.push({ id: "g2" + i, label: s, x: 80 + i * 80, y: 190, shape: "box", w: 62, h: 34, state: "active" }));
    // 圓桌：每組一個代表
    const circ = (id, y, order, st) => {
      const cx = 450, R = 30;
      order.forEach((p, i) => {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
        nodes.push({ id: id + p, label: p, x: cx + R * 1.6 * Math.cos(ang), y: y + R * 1.2 * Math.sin(ang), r: 15, state: st });
      });
    };
    circ("c1", 95, ["A", "B", "C"], "compare");
    circ("c2", 190, ["A", "C", "B"], "active");
    const edges = [
      { from: "c1A", to: "c1B", directed: true }, { from: "c1B", to: "c1C", directed: true }, { from: "c1C", to: "c1A", directed: true },
      { from: "c2A", to: "c2C", directed: true }, { from: "c2C", to: "c2B", directed: true }, { from: "c2B", to: "c2A", directed: true },
    ];
    labels.push({ id: "h1", x: 160, y: 22, text: "直線排法 3! = 6 種", cls: "title" });
    labels.push({ id: "h2", x: 450, y: 22, text: "圓桌坐法", cls: "title" });
    labels.push({ id: "a1", x: 340, y: 95, text: "→", cls: "strong" });
    labels.push({ id: "a2", x: 340, y: 190, text: "→", cls: "strong" });
    labels.push({ id: "r1", x: 520, y: 95, text: "順時針 A→B→C", anchor: "start" });
    labels.push({ id: "r2", x: 520, y: 190, text: "順時針 A→C→B", anchor: "start" });
    labels.push({ id: "t", x: 320, y: 250, text: "每種坐法被旋轉算了 3 次：6 ÷ 3 = 2 種", cls: "strong" });
    return { width: 640, height: 268, nodes, edges, labels };
  });

  // 圖 6：樹狀圖：長度 4、沒有連續兩個 1
  figure("cb-tree-no11", () => {
    function make(prefix) {
      const id = "n" + (prefix || "root");
      const last = prefix.slice(-1);
      const bad = prefix.endsWith("11");
      if (bad) return { id, label: last, state: "removed", edge: "removed", sub: "" };
      if (prefix.length === 4) return { id, label: last, state: "found", sub: prefix };
      const kids = [make(prefix + "0"), make(prefix + "1")];
      return { id, label: last, r: prefix ? null : 7, state: prefix ? "visited" : "default", children: kids };
    }
    const t = layoutTree(make(""), 20, 620, 30, 215);
    t.nodes.forEach((n) => { if (n.r !== 7) n.r = 13; if (n.sub) n.sub = n.sub; });
    return {
      width: 640, height: 270, nodes: t.nodes, edges: t.edges,
      labels: [{ id: "c", x: 320, y: 258, text: "綠色葉子 8 個；紅色是出現「11」被剪掉的分支（之後不再展開）", cls: "strong" }],
    };
  });
})();
