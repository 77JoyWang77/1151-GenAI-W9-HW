/* =====================================================================
   Functions（函數：一對一、映成）主題的視覺化
   - functions-check   : 兩排點，逐步檢查「是不是函數 → 一對一 → 映成」
   - functions-compose : 三排點，逐步算出 g∘f，再比較 f、g、g∘f 的性質
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/gen_js.py 從 code/discrete-math/functions.c 抽出
  const CODE_CHECK = [
    "int isFunction(int m, int n, int rel[MAXN][MAXN]) {",
    "  for (int i = 0; i < m; i++) {",
    "    int cnt = 0;                                 /* i 有幾個像 */",
    "    for (int j = 0; j < n; j++) cnt += rel[i][j];",
    "    if (cnt != 1) return 0;                      /* 沒有像，或像不只一個：不是函數 */",
    "  }",
    "  return 1;                                      /* 每個 i 恰好一個像 */",
    "}",
    "",
    "int isInjective(int m, const int f[]) {",
    "  int hit[MAXN] = {0};                           /* hit[j]：j 是否已經被打到 */",
    "  for (int i = 0; i < m; i++) {",
    "    if (hit[f[i]]) return 0;                     /* f(i) 早就被別人打過：兩個元素同一個像 */",
    "    hit[f[i]] = 1;",
    "  }",
    "  return 1;",
    "}",
    "",
    "int isSurjective(int m, int n, const int f[]) {",
    "  int hit[MAXN] = {0};",
    "  for (int i = 0; i < m; i++) hit[f[i]] = 1;     /* 把每個像標起來 */",
    "  for (int j = 0; j < n; j++)",
    "    if (!hit[j]) return 0;                       /* j 沒有被任何元素打到 */",
    "  return 1;",
    "}",
  ];
  const CODE_COMPOSE = [
    "void compose(int m, const int f[], const int g[], int h[]) {",
    "  for (int i = 0; i < m; i++)",
    "    h[i] = g[f[i]];                              /* (g∘f)(i) = g(f(i))：先做 f 再做 g */",
    "}",
    "",
    "int isInjective(int m, const int f[]) {",
    "  int hit[MAXN] = {0};                           /* hit[j]：j 是否已經被打到 */",
    "  for (int i = 0; i < m; i++) {",
    "    if (hit[f[i]]) return 0;                     /* f(i) 早就被別人打過：兩個元素同一個像 */",
    "    hit[f[i]] = 1;",
    "  }",
    "  return 1;",
    "}",
    "",
    "int isSurjective(int m, int n, const int f[]) {",
    "  int hit[MAXN] = {0};",
    "  for (int i = 0; i < m; i++) hit[f[i]] = 1;     /* 把每個像標起來 */",
    "  for (int j = 0; j < n; j++)",
    "    if (!hit[j]) return 0;                       /* j 沒有被任何元素打到 */",
    "  return 1;",
    "}",
  ];
  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const ln = lnIn(CODE_CHECK), lc = lnIn(CODE_COMPOSE);
  // 在某一行（after）之後第一個包含 s 的行號，用來分辨好幾個函數裡相同的 return 1;
  const lnAfter = (after, s) => { const a = CODE_CHECK.findIndex((l) => l.includes(after)); return CODE_CHECK.findIndex((l, k) => k > a && l.includes(s)) + 1; };

  const A_NAMES = ["1", "2", "3", "4", "5"];
  const B_NAMES = ["a", "b", "c", "d", "e"];
  const C_NAMES = ["p", "q", "r", "s", "t"];
  const colY = (k, cnt, mid) => mid + (k - (cnt - 1) / 2) * 62;
  const flash = (input) => { input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700); };

  // 解析「1a 2b 3b」：from 名稱、to 名稱；回傳 pairs 陣列或錯誤字串
  function parsePairs(text, fromNames, toNames, fromSize, toSize, what) {
    const toks = text.replace(/\(\s*(\w)\s*,\s*(\w)\s*\)/g, "$1$2").replace(/[(),]/g, " ").trim().split(/[\s;]+/).filter(Boolean);   // (1,a) 也接受
    const pairs = [];
    for (const raw of toks) {
      const t = raw.toLowerCase().replace(/->|→|-|>/g, "");
      if (t.length !== 2) return `「${esc(raw)}」看不懂：每一組寫成兩個字元，例如 ${fromNames[0]}${toNames[0]}（代表 ${fromNames[0]} → ${toNames[0]}）。`;
      const i = fromNames.indexOf(t[0]), j = toNames.indexOf(t[1]);
      if (i < 0 || i >= fromSize) return `「${esc(raw)}」的 ${esc(t[0])} 不在 ${what[0]} 裡：${what[0]} 目前是 {${fromNames.slice(0, fromSize).join(", ")}}。`;
      if (j < 0 || j >= toSize) return `「${esc(raw)}」的 ${esc(t[1])} 不在 ${what[1]} 裡：${what[1]} 目前是 {${toNames.slice(0, toSize).join(", ")}}。`;
      if (!pairs.some((p) => p[0] === i && p[1] === j)) pairs.push([i, j]);
    }
    return pairs;
  }

  // ===================================================================
  // 動畫 1：是不是函數、一對一、映成
  // ===================================================================
  register("functions-check", function (root) {
    const player = new Player(root, {
      title: "Function Checker 函數判斷",
      width: 680, height: 380, code: CODE_CHECK, wide: true,
      legend: [["compare", "正在檢查"], ["visited", "已被打到"], ["found", "符合"], ["removed", "違反"]],
    });
    const AX = 110, BX = 320, MID = 200, IX = 420;
    let m = 3, n = 4, pairs = [];

    function frame(caption, line, o = {}) {
      const nodes = [], edges = [], labels = [];
      const as = o.a || {}, bs = o.b || {}, es = o.e || {}, asub = o.asub || {}, bsub = o.bsub || {};
      labels.push({ id: "ta", x: AX, y: 22, text: "A（定義域）", cls: "title" }, { id: "tb", x: BX, y: 22, text: "B（對應域）", cls: "title" });
      for (let i = 0; i < m; i++) nodes.push({ id: "a" + i, label: A_NAMES[i], x: AX, y: colY(i, m, MID), r: 20, state: as[i] || "default", sub: asub[i] || "" });
      for (let j = 0; j < n; j++) nodes.push({ id: "b" + j, label: B_NAMES[j], x: BX, y: colY(j, n, MID), r: 20, state: bs[j] || "default", sub: bsub[j] || "" });
      pairs.forEach(([i, j]) => edges.push({ from: "a" + i, to: "b" + j, directed: true, state: es[i + "-" + j] || "default" }));
      (o.info || []).forEach((t, k) => labels.push({ id: "i" + k, x: IX, y: 58 + k * 30, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, labels, caption, line };
    }

    const imgs = (i) => pairs.filter((p) => p[0] === i).map((p) => p[1]);
    const pairText = () => pairs.length ? pairs.map(([i, j]) => A_NAMES[i] + "→" + B_NAMES[j]).join("、") : "（沒有任何箭頭）";

    function check() {
      const r = new Recorder();
      const head = [`|A| = ${m}，|B| = ${n}`, "strong"];
      let info = [head];
      r.push(frame(`要檢查的對應：${pairText()}。先看它是不是<b>函數</b>：A 的<b>每一個</b>元素都要<b>恰好一支</b>箭頭射出去。`, null, { info }));

      // ---- 第 1 關：isFunction ----
      const aDone = {}, eDone = {};
      let firstBad = -1;
      for (let i = 0; i < m; i++) {
        const im = imgs(i);
        const eCur = Object.assign({}, eDone); im.forEach((j) => (eCur[i + "-" + j] = "compare"));
        r.push(frame(`看 ${A_NAMES[i]}：數它射出幾支箭頭，cnt = <b>${im.length}</b>${im.length ? `（→ ${im.map((j) => B_NAMES[j]).join("、")}）` : ""}。`,
          [ln("int cnt = 0;"), ln("for (int j = 0; j < n; j++) cnt += rel[i][j];")], { a: Object.assign({}, aDone, { [i]: "compare" }), e: eCur, asub: { [i]: `${im.length} 個像` }, info }));
        if (im.length !== 1) { firstBad = i; break; }
        aDone[i] = "found"; eDone[i + "-" + im[0]] = "found";
      }
      if (firstBad >= 0) {
        const bad = {}, asub = {}, es = Object.assign({}, eDone);
        for (let i = 0; i < m; i++) {
          const k = imgs(i).length;
          if (k !== 1) { bad[i] = "removed"; asub[i] = `${k} 個像`; imgs(i).forEach((j) => (es[i + "-" + j] = "removed")); }
        }
        const im = imgs(firstBad);
        const why = im.length === 0 ? `${A_NAMES[firstBad]} <b>沒有像</b>（一支箭頭都沒有），f(${A_NAMES[firstBad]}) 沒有定義` :
          `${A_NAMES[firstBad]} 有 <b>${im.length} 個像</b>（${im.map((j) => B_NAMES[j]).join("、")}），f(${A_NAMES[firstBad]}) 不知道該是哪一個`;
        const others = Object.keys(bad).filter((i) => +i !== firstBad).map((i) => A_NAMES[i]);
        info = [head, ["不是函數", "warn"], [`違反的點：${Object.keys(bad).map((i) => A_NAMES[i]).join("、")}`, "warn"], ["一對一、映成都無從談起", ""]];
        r.push(frame(`cnt ≠ 1：${why}，所以<b>不是函數</b>，程式直接 return 0。${others.length ? `（其他違反的點 ${others.join("、")} 也一併標紅。）` : ""}一對一、映成是「函數」的性質，不是函數就不用再檢查。`,
          ln("if (cnt != 1) return 0;"), { a: Object.assign({}, aDone, bad), e: es, asub, info }));
        return r.frames;
      }
      const f = []; for (let i = 0; i < m; i++) f[i] = imgs(i)[0];
      const allA = {}; for (let i = 0; i < m; i++) allA[i] = "found";
      const allE = {}; for (let i = 0; i < m; i++) allE[i + "-" + f[i]] = "found";
      info = [head, ["是函數", "ok"]];
      r.push(frame(`A 的 ${m} 個元素都恰好一個像，<b>是函數</b>。注意：B 裡有沒有元素沒被打到、或被打很多次，都不影響「是不是函數」。`, ln("每個 i 恰好一個像"), { a: allA, e: allE, info }));

      // ---- 第 2 關：isInjective ----
      const hit = {}, owner = {}, bs = {};
      let inj = true;
      for (let i = 0; i < m; i++) {
        const j = f[i];
        const e = {}; for (let k = 0; k < i; k++) e[k + "-" + f[k]] = "visited";
        if (hit[j]) {
          inj = false;
          e[owner[j] + "-" + j] = "removed"; e[i + "-" + j] = "removed";
          info = [head, ["是函數", "ok"], [`一對一：否（${A_NAMES[owner[j]]}、${A_NAMES[i]} → ${B_NAMES[j]}）`, "warn"]];
          r.push(frame(`f(${A_NAMES[i]}) = ${B_NAMES[j]}，但 hit[${B_NAMES[j]}] 早就是 1：f(${A_NAMES[owner[j]]}) = f(${A_NAMES[i]}) = ${B_NAMES[j]}，兩個<b>不同</b>的元素打到<b>同一個</b>像，所以<b>不是一對一</b>。`,
            ln("if (hit[f[i]]) return 0;"), { a: { [owner[j]]: "removed", [i]: "removed" }, b: Object.assign({}, bs, { [j]: "removed" }), e, bsub: { [j]: "被打 2 次" }, info }));
          break;
        }
        hit[j] = 1; owner[j] = i; bs[j] = "visited";
        e[i + "-" + j] = "compare";
        r.push(frame(`f(${A_NAMES[i]}) = ${B_NAMES[j]}，${B_NAMES[j]} 還沒被打過，標記 hit[${B_NAMES[j]}] = 1。`, [ln("if (hit[f[i]]) return 0;"), ln("hit[f[i]] = 1;")],
          { a: { [i]: "compare" }, b: Object.assign({}, bs, { [j]: "compare" }), e, info: [head, ["是函數", "ok"], ["一對一：檢查中…", ""]] }));
      }
      if (inj) {
        info = [head, ["是函數", "ok"], ["一對一：是", "ok"]];
        r.push(frame(`${m} 個元素打到 ${m} 個<b>互不相同</b>的像，沒有任何兩個撞在一起：<b>是一對一</b>（injective）。這也表示 |A| ≤ |B|。`, lnAfter("int isInjective(", "return 1;"),
          { a: allA, b: bs, e: allE, info }));
      }
      const infoInj = info[2];

      // ---- 第 3 關：isSurjective ----
      const hitAll = {}, cnt = {};
      f.forEach((j) => { hitAll[j] = "visited"; cnt[j] = (cnt[j] || 0) + 1; });
      const bsub = {}; for (let j = 0; j < n; j++) bsub[j] = `被打 ${cnt[j] || 0} 次`;
      r.push(frame(`檢查映成：先把每個像都標起來（青色），再看 B 的每個元素有沒有被打到。`, ln("for (int i = 0; i < m; i++) hit[f[i]] = 1;"),
        { a: allA, b: hitAll, e: allE, bsub, info: [head, ["是函數", "ok"], infoInj, ["映成：檢查中…", ""]] }));
      const missed = [];
      for (let j = 0; j < n; j++) if (!cnt[j]) missed.push(j);
      let sur = !missed.length;
      if (!sur) {
        const b = Object.assign({}, hitAll); missed.forEach((j) => (b[j] = "removed"));
        info = [head, ["是函數", "ok"], infoInj, [`映成：否（${missed.map((j) => B_NAMES[j]).join("、")} 沒被打到）`, "warn"]];
        r.push(frame(`${B_NAMES[missed[0]]} 沒有被任何元素打到（hit = 0），值域 f(A) ≠ B，所以<b>不是映成</b>。${missed.length > 1 ? `沒被打到的還有 ${missed.slice(1).map((j) => B_NAMES[j]).join("、")}，一併標紅。` : ""}`,
          ln("if (!hit[j]) return 0;"), { a: allA, b, e: allE, bsub, info }));
      } else {
        const b = {}; for (let j = 0; j < n; j++) b[j] = "found";
        info = [head, ["是函數", "ok"], infoInj, ["映成：是", "ok"]];
        r.push(frame(`B 的 ${n} 個元素都至少被打到一次：值域 f(A) = B，<b>是映成</b>（surjective）。這也表示 |A| ≥ |B|。`, lnAfter("int isSurjective(", "return 1;"), { a: allA, b, e: allE, bsub, info }));
      }

      // ---- 結論 ----
      const verdict = inj && sur ? "雙射（一一對應）" : inj ? "一對一，但不是映成" : sur ? "映成，但不是一對一" : "既不一對一、也不映成";
      const extra = inj && sur ? `有反函數 f⁻¹：把 ${m} 支箭頭全部反過來就是。` :
        inj ? `|A| = ${m} < |B| = ${n}，一對一的函數不可能映成。` :
        sur ? `|A| = ${m} > |B| = ${n}，映成一定會有元素擠在一起。` :
        m === n ? `|A| = |B| = ${m} 時，一對一和映成會同時成立或同時不成立，這個例子兩個都不成立。` : "沒有反函數。";
      r.push(frame(`結論：f 是<b>${verdict}</b>。${extra}`, null, { a: allA, b: Object.fromEntries([...Array(n).keys()].map((j) => [j, cnt[j] ? "found" : "removed"])), e: allE,
        info: info.slice(0, 4).concat([[`→ ${verdict}`, inj && sur ? "ok" : "strong"]]) }));
      return r.frames;
    }

    // ---- 控制列 ----
    const field = (lab, val, w, ph) => {
      const s = document.createElement("span"); s.textContent = lab; player.toolbar.appendChild(s);
      return ui.input(player, { value: val, width: w, placeholder: ph });
    };
    const inM = field("|A|", "3", 40, "1～5"), inN = field("|B|", "4", 40, "1～5");
    const inR = field("對應", "1a 2c 3c", 170, "例：1a 2b 3b");
    const PRESETS = {
      "一對一": [3, 4, "1b 2d 3a"],
      "映成": [4, 3, "1a 2b 3c 4b"],
      "雙射": [4, 4, "1c 2a 3d 4b"],
      "沒有像": [3, 3, "1a 3b"],
      "兩個像": [3, 3, "1a 2b 2c 3c"],
    };
    function load(show) {
      const mm = ui.int(inM, { min: 1, max: 5 }), nn = ui.int(inN, { min: 1, max: 5 });
      if (mm === null || nn === null) {
        player.load([frame(`${iconHTML("alert")} |A|、|B| 要填 1～5 的整數（畫面最多放 5 個點）。`, null)], { autoplay: false });
        return;
      }
      const p = parsePairs(inR.value, A_NAMES, B_NAMES, mm, nn, ["A", "B"]);
      if (typeof p === "string") { flash(inR); player.load([frame(`${iconHTML("alert")} ${p}`, null)], { autoplay: false }); return; }
      m = mm; n = nn; pairs = p;
      player.load(check(), { autoplay: show });
    }
    ui.button(player, "檢查", () => load(true));
    ui.button(player, "隨機函數", () => {
      const mm = 2 + Math.floor(Math.random() * 4), nn = 2 + Math.floor(Math.random() * 4);
      inM.value = mm; inN.value = nn;
      inR.value = [...Array(mm).keys()].map((i) => A_NAMES[i] + B_NAMES[Math.floor(Math.random() * nn)]).join(" ");
      load(true);
    }, "ghost");
    ui.button(player, "隨機關係", () => {
      const mm = 2 + Math.floor(Math.random() * 4), nn = 2 + Math.floor(Math.random() * 4), out = [];
      for (let i = 0; i < mm; i++) {
        const k = [0, 1, 1, 1, 2][Math.floor(Math.random() * 5)];
        const js = [...Array(nn).keys()].sort(() => Math.random() - 0.5).slice(0, k);
        js.forEach((j) => out.push(A_NAMES[i] + B_NAMES[j]));
      }
      inM.value = mm; inN.value = nn; inR.value = out.join(" ");
      load(true);
    }, "ghost");
    Object.keys(PRESETS).forEach((name) => ui.button(player, name, () => {
      const [a, b, s] = PRESETS[name];
      inM.value = a; inN.value = b; inR.value = s;
      load(true);
    }, "ghost"));
    [inM, inN, inR].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && load(true)));

    pairs = parsePairs(inR.value, A_NAMES, B_NAMES, m, n, ["A", "B"]);
    const demo = check();
    demo[0].caption = iconHTML("play") + " 按播放看示範：1→a、2→c、3→c 是函數，但 2、3 撞在 c，而且 b、d 沒被打到。也可以自己填 |A|、|B| 和對應（例如 <code>1a 2b 3b</code>，代表 1→a、2→b、3→b），或點上方的例子按鈕、隨機產生。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 動畫 2：合成函數 g∘f
  // ===================================================================
  register("functions-compose", function (root) {
    const player = new Player(root, {
      title: "Composition 合成函數 g∘f",
      width: 680, height: 380, code: CODE_COMPOSE, wide: true,
      legend: [["compare", "正在計算"], ["found", "算好 / 成立"], ["active", "關鍵的點"], ["removed", "違反"]],
    });
    const AX = 60, BX = 210, CX = 360, MID = 200, IX = 430;
    let sz = [2, 3, 2], f = [0, 1], g = [0, 1, 1];

    const injective = (arr) => new Set(arr).size === arr.length;
    const missedOf = (arr, size) => [...Array(size).keys()].filter((j) => !arr.includes(j));
    const collideOf = (arr) => { const seen = {}; for (let i = 0; i < arr.length; i++) { if (seen[arr[i]] !== undefined) return [seen[arr[i]], i]; seen[arr[i]] = i; } return null; };

    function frame(caption, line, o = {}) {
      const nodes = [], edges = [], labels = [];
      const st = o.st || {}, es = o.e || {};
      [["A", AX, A_NAMES, 0], ["B", BX, B_NAMES, 1], ["C", CX, C_NAMES, 2]].forEach(([nm, x, names, c]) => {
        labels.push({ id: "t" + nm, x, y: 22, text: nm, cls: "title" });
        for (let k = 0; k < sz[c]; k++) nodes.push({ id: nm + k, label: names[k], x, y: colY(k, sz[c], MID), r: 19, state: st[nm + k] || "default" });
      });
      labels.push({ id: "tf", x: (AX + BX) / 2, y: 22, text: "f", cls: "strong" }, { id: "tg", x: (BX + CX) / 2, y: 22, text: "g", cls: "strong" });
      f.forEach((j, i) => edges.push({ from: "A" + i, to: "B" + j, directed: true, state: es["f" + i] || "default" }));
      g.forEach((k, j) => edges.push({ from: "B" + j, to: "C" + k, directed: true, state: es["g" + j] || "default" }));
      // info 每列可以是 [文字, cls] 或 { cols: [...], cls }（表格：三欄對齊）
      (o.info || []).forEach((t, k) => {
        const y = 50 + k * 27;
        if (Array.isArray(t)) labels.push({ id: "i" + k, x: IX, y, text: t[0], cls: t[1] || "", anchor: "start" });
        else t.cols.forEach((c, q) => labels.push({ id: "i" + k + "-" + q, x: IX + [0, 100, 170][q], y, text: c, cls: t.cls || "", anchor: "start" }));
      });
      return { nodes, edges, labels, caption, line };
    }

    function run() {
      const r = new Recorder();
      const m = sz[0], h = [];
      const rows = [];
      r.push(frame(`f：A → B、g：B → C，合成 <b>g∘f：A → C</b> 定義成 (g∘f)(x) = g(f(x))：<b>先做 f、再做 g</b>（讀的時候從右往左）。g∘f 要有定義，f 的對應域必須落在 g 的定義域裡（這裡都是 B）。`, lc("void compose("), { info: [["(g∘f)(x) = g(f(x))", "strong"]] }));
      for (let i = 0; i < m; i++) {
        h[i] = g[f[i]];
        rows.push([`(g∘f)(${A_NAMES[i]}) = g(${B_NAMES[f[i]]}) = ${C_NAMES[h[i]]}`, ""]);
        r.push(frame(`${A_NAMES[i]} 先沿 f 走到 <b>${B_NAMES[f[i]]}</b>，再沿 g 走到 <b>${C_NAMES[h[i]]}</b>，所以 (g∘f)(${A_NAMES[i]}) = g(f(${A_NAMES[i]})) = g(${B_NAMES[f[i]]}) = ${C_NAMES[h[i]]}。`, lc("h[i] = g[f[i]];"),
          { st: { ["A" + i]: "compare", ["B" + f[i]]: "compare", ["C" + h[i]]: "found" }, e: { ["f" + i]: "compare", ["g" + f[i]]: "compare" }, info: rows.slice() }));
      }
      // 性質比較
      const P = {
        f: { inj: injective(f), sur: !missedOf(f, sz[1]).length },
        g: { inj: injective(g), sur: !missedOf(g, sz[2]).length },
        h: { inj: injective(h), sur: !missedOf(h, sz[2]).length },
      };
      const yn = (b) => (b ? "是" : "否");
      const table = [{ cols: ["函數", "一對一", "映成"], cls: "title" },
        { cols: ["f", yn(P.f.inj), yn(P.f.sur)] }, { cols: ["g", yn(P.g.inj), yn(P.g.sur)] }, { cols: ["g∘f", yn(P.h.inj), yn(P.h.sur)], cls: "strong" }];
      const used = {}; f.forEach((j) => (used["B" + j] = true));
      r.push(frame(`算完了：g∘f = {${h.map((k, i) => A_NAMES[i] + "→" + C_NAMES[k]).join(", ")}}。接著用 isInjective、isSurjective 分別檢查 f、g、g∘f。`,
        [lc("int isInjective("), lc("int isSurjective(")], { info: table }));
      const notes = [];
      const st = {}, es = {};
      if (P.h.inj) {
        notes.push(`g∘f 一對一 ⇒ <b>f 一定一對一</b>：若 f(x₁) = f(x₂)，則 g(f(x₁)) = g(f(x₂))，g∘f 一對一就逼出 x₁ = x₂。`);
        if (!P.g.inj) {
          const [b1, b2] = collideOf(g);
          const out = [b1, b2].filter((j) => !used["B" + j]);
          st["B" + b1] = st["B" + b2] = "active"; es["g" + b1] = es["g" + b2] = "removed";
          notes.push(`但 <b>g 不必一對一</b>：g(${B_NAMES[b1]}) = g(${B_NAMES[b2]})，撞在一起的${out.length ? ` ${out.map((j) => B_NAMES[j]).join("、")} 根本不是 f 的像` : "點"}，g∘f 看不到這次碰撞。`);
        }
      } else if (!P.f.inj) {
        notes.push(`f 不是一對一 ⇒ g∘f 也不可能一對一（在 f 撞在一起的兩點，g∘f 一定也撞在一起）。`);
      }
      if (P.h.sur) {
        notes.push(`g∘f 映成 ⇒ <b>g 一定映成</b>：C 的每個元素都等於某個 g(f(x))，也就是 g 的像。`);
        if (!P.f.sur) {
          const miss = missedOf(f, sz[1]);
          miss.forEach((j) => (st["B" + j] = "active"));
          notes.push(`但 <b>f 不必映成</b>：${miss.map((j) => B_NAMES[j]).join("、")} 沒被 f 打到也沒關係，只要 g 從 f 打到的點就能蓋滿 C。`);
        }
      }
      if (P.f.inj && P.g.inj) notes.push("f、g 都一對一 ⇒ g∘f 一對一。");
      if (P.f.sur && P.g.sur) notes.push("f、g 都映成 ⇒ g∘f 映成。");
      if (!notes.length) notes.push("這個例子的 g∘f 既不一對一也不映成，從它推不出 f、g 的性質；可以試試上方的例子按鈕。");
      const verdictLine = [P.h.inj && P.h.sur ? "g∘f 是雙射" : P.h.inj ? "g∘f 一對一" : P.h.sur ? "g∘f 映成" : "g∘f 都不是", P.h.inj || P.h.sur ? "ok" : ""];
      r.push(frame(notes.join(" "), [lc("int isInjective("), lc("int isSurjective(")], { st, e: es, info: table.concat([verdictLine, [`|A| = ${sz[0]}、|B| = ${sz[1]}、|C| = ${sz[2]}`, ""]]) }));
      if (P.h.sur) {
        r.push(frame(`大小關係：g∘f 映成時 |C| ≤ |A|（A 的 ${sz[0]} 個元素要蓋滿 C 的 ${sz[2]} 個），但 |B| 可以比 |A| 大或小，沒有限制。`, null,
          { st, e: es, info: table.concat([verdictLine, [`|C| = ${sz[2]} ≤ |A| = ${sz[0]}`, "strong"]]) }));
      }
      return r.frames;
    }

    const field = (lab, val, w, ph) => {
      const s = document.createElement("span"); s.textContent = lab; player.toolbar.appendChild(s);
      return ui.input(player, { value: val, width: w, placeholder: ph });
    };
    const inA = field("|A|", "2", 36, "1～5"), inB = field("|B|", "3", 36, "1～5"), inC = field("|C|", "2", 36, "1～5");
    const inF = field("f", "1a 2b", 110, "例：1a 2b"), inG = field("g", "ap bq cq", 110, "例：ap bq");
    const PRESETS = {
      "g∘f 雙射、g 不是": [2, 3, 2, "1a 2b", "ap bq cq"],
      "|A| > |C| 映成": [4, 3, 2, "1a 2b 3c 4c", "ap bq cq"],
      "兩個雙射": [3, 3, 3, "1b 2c 3a", "aq br cp"],
      "都不是": [3, 3, 3, "1a 2a 3b", "ap bp cq"],
    };
    function asFunction(pairs, size, names, nm) {
      const out = [];
      for (let i = 0; i < size; i++) {
        const im = pairs.filter((p) => p[0] === i);
        if (im.length !== 1) return `${nm} 不是函數：${names[i]} 有 ${im.length} 個像（每個元素要恰好一個）。`;
        out.push(im[0][1]);
      }
      return out;
    }
    function load(show) {
      const s = [inA, inB, inC].map((el) => ui.int(el, { min: 1, max: 5 }));
      if (s.includes(null)) { player.load([frame(`${iconHTML("alert")} |A|、|B|、|C| 要填 1～5 的整數。`, null)], { autoplay: false }); return; }
      const pf = parsePairs(inF.value, A_NAMES, B_NAMES, s[0], s[1], ["A", "B"]);
      if (typeof pf === "string") { flash(inF); player.load([frame(`${iconHTML("alert")} f：${pf}`, null)], { autoplay: false }); return; }
      const pg = parsePairs(inG.value, B_NAMES, C_NAMES, s[1], s[2], ["B", "C"]);
      if (typeof pg === "string") { flash(inG); player.load([frame(`${iconHTML("alert")} g：${pg}`, null)], { autoplay: false }); return; }
      const ff = asFunction(pf, s[0], A_NAMES, "f"), gg = asFunction(pg, s[1], B_NAMES, "g");
      if (typeof ff === "string") { flash(inF); player.load([frame(`${iconHTML("alert")} ${ff}`, null)], { autoplay: false }); return; }
      if (typeof gg === "string") { flash(inG); player.load([frame(`${iconHTML("alert")} ${gg}`, null)], { autoplay: false }); return; }
      sz = s; f = ff; g = gg;
      player.load(run(), { autoplay: show });
    }
    ui.button(player, "合成", () => load(true));
    ui.button(player, "隨機", () => {
      const s = [0, 1, 2].map(() => 2 + Math.floor(Math.random() * 3));
      [inA, inB, inC].forEach((el, k) => (el.value = s[k]));
      inF.value = [...Array(s[0]).keys()].map((i) => A_NAMES[i] + B_NAMES[Math.floor(Math.random() * s[1])]).join(" ");
      inG.value = [...Array(s[1]).keys()].map((j) => B_NAMES[j] + C_NAMES[Math.floor(Math.random() * s[2])]).join(" ");
      load(true);
    }, "ghost");
    Object.keys(PRESETS).forEach((name) => ui.button(player, name, () => {
      const p = PRESETS[name];
      [inA, inB, inC].forEach((el, k) => (el.value = p[k]));
      inF.value = p[3]; inG.value = p[4];
      load(true);
    }, "ghost"));
    [inA, inB, inC, inF, inG].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && load(true)));

    const demo = run();
    demo[0].caption = iconHTML("play") + " 按播放看示範：f = {1→a, 2→b}、g = {a→p, b→q, c→q}。g∘f 是雙射，但 g 不是一對一（b、c 都到 q）、f 不是映成（c 沒被打到），正好是兩個常考的反例。可以自己填 f、g（例如 <code>1a 2b</code>、<code>ap bq cq</code>），或點上方的例子按鈕。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const V = (id, label, x, y, st, sub) => ({ id, label, x, y, r: 16, state: st || "default", sub: sub || "" });
  const D = (a, b, st) => ({ from: a, to: b, directed: true, state: st || "default" });
  // 一組「兩排點」：左排 names1、右排 names2，左上角 (x0, y0)，欄距 dx
  function mini(prefix, x0, names1, names2, arrows, st, est) {
    const nodes = [], edges = [];
    const y = (k, c) => 120 + (k - (c - 1) / 2) * 50;
    names1.forEach((nm, k) => nodes.push(V(prefix + "a" + k, nm, x0, y(k, names1.length), (st || {})["a" + k])));
    names2.forEach((nm, k) => nodes.push(V(prefix + "b" + k, nm, x0 + 100, y(k, names2.length), (st || {})["b" + k])));
    arrows.forEach(([i, j]) => edges.push(D(prefix + "a" + i, prefix + "b" + j, (est || {})[i + "-" + j])));
    return { nodes, edges };
  }
  const merge = (...parts) => ({ nodes: [].concat(...parts.map((p) => p.nodes)), edges: [].concat(...parts.map((p) => p.edges)) });

  // 圖 1：是不是函數
  figure("functions-definition", () => {
    const p1 = mini("p", 70, ["1", "2", "3"], ["a", "b", "c"], [[0, 0], [1, 2], [2, 2]], { a0: "found", a1: "found", a2: "found" });
    const p2 = mini("q", 300, ["1", "2", "3"], ["a", "b", "c"], [[0, 1], [2, 0]], { a1: "removed" });
    const p3 = mini("r", 530, ["1", "2", "3"], ["a", "b", "c"], [[0, 0], [0, 2], [1, 1], [2, 1]], { a0: "removed" }, { "0-0": "removed", "0-2": "removed" });
    return Object.assign({ width: 700, height: 260 }, merge(p1, p2, p3), {
      labels: [
        { id: "l1", x: 120, y: 222, text: "(a) 是函數", cls: "ok" }, { id: "l1b", x: 120, y: 246, text: "b 沒被打到也沒關係" },
        { id: "l2", x: 350, y: 222, text: "(b) 不是：2 沒有像", cls: "warn" }, { id: "l2b", x: 350, y: 246, text: "f(2) 沒有定義" },
        { id: "l3", x: 580, y: 222, text: "(c) 不是：1 有兩個像", cls: "warn" }, { id: "l3b", x: 580, y: 246, text: "f(1) 不知道是 a 還是 c" },
      ],
    });
  });

  // 圖 2：四種情況
  figure("functions-four-types", () => {
    const p1 = mini("p", 40, ["1", "2", "3"], ["a", "b", "c", "d"], [[0, 1], [1, 3], [2, 0]], { b2: "removed" });
    const p2 = mini("q", 225, ["1", "2", "3", "4"], ["a", "b", "c"], [[0, 0], [1, 1], [2, 2], [3, 1]], { b1: "active" });
    const p3 = mini("r", 410, ["1", "2", "3"], ["a", "b", "c"], [[0, 2], [1, 0], [2, 1]], { b0: "found", b1: "found", b2: "found" });
    const p4 = mini("s", 595, ["1", "2", "3"], ["a", "b", "c"], [[0, 0], [1, 0], [2, 2]], { b0: "active", b1: "removed" });
    return Object.assign({ width: 760, height: 270 }, merge(p1, p2, p3, p4), {
      labels: [
        { id: "l1", x: 90, y: 230, text: "(a) 一對一、非映成", cls: "strong" }, { id: "l1b", x: 90, y: 254, text: "c 沒被打到" },
        { id: "l2", x: 275, y: 230, text: "(b) 映成、非一對一", cls: "strong" }, { id: "l2b", x: 275, y: 254, text: "2、4 撞在 b" },
        { id: "l3", x: 460, y: 230, text: "(c) 雙射", cls: "ok" }, { id: "l3b", x: 460, y: 254, text: "一對一且映成" },
        { id: "l4", x: 645, y: 230, text: "(d) 兩者都不是", cls: "warn" }, { id: "l4b", x: 645, y: 254, text: "撞在 a、b 沒被打到" },
      ],
    });
  });

  // 圖 3：合成的反例
  figure("functions-compose-counter", () => {
    const y = (k, c) => 115 + (k - (c - 1) / 2) * 60;
    const nodes = [
      V("a0", "1", 80, y(0, 2)), V("a1", "2", 80, y(1, 2)),
      V("b0", "a", 250, y(0, 3)), V("b1", "b", 250, y(1, 3), "active"), V("b2", "c", 250, y(2, 3), "active"),
      V("c0", "p", 420, y(0, 2), "found"), V("c1", "q", 420, y(1, 2), "found"),
    ];
    const edges = [D("a0", "b0"), D("a1", "b1"), D("b0", "c0"), D("b1", "c1"), D("b2", "c1", "removed")];
    return {
      width: 680, height: 250, nodes, edges,
      labels: [
        { id: "ta", x: 80, y: 22, text: "A", cls: "title" }, { id: "tb", x: 250, y: 22, text: "B", cls: "title" }, { id: "tc", x: 420, y: 22, text: "C", cls: "title" },
        { id: "tf", x: 165, y: 22, text: "f", cls: "strong" }, { id: "tg", x: 335, y: 22, text: "g", cls: "strong" },
        { id: "r1", x: 480, y: 60, text: "g∘f：1→p、2→q", cls: "strong", anchor: "start" },
        { id: "r2", x: 480, y: 88, text: "→ 一對一且映成", cls: "ok", anchor: "start" },
        { id: "r3", x: 480, y: 128, text: "g 不是一對一", cls: "warn", anchor: "start" },
        { id: "r4", x: 480, y: 152, text: "（b、c 都到 q）", anchor: "start" },
        { id: "r5", x: 480, y: 188, text: "f 不是映成", cls: "warn", anchor: "start" },
        { id: "r6", x: 480, y: 212, text: "（c 沒被 f 打到）", anchor: "start" },
      ],
    };
  });

  // 圖 4：f(S∩T) 可能比 f(S)∩f(T) 小
  figure("functions-image-intersection", () => {
    const y = (k, c) => 115 + (k - (c - 1) / 2) * 60;
    const nodes = [
      V("a0", "1", 90, y(0, 3), "compare"), V("a1", "2", 90, y(1, 3), "active"), V("a2", "3", 90, y(2, 3)),
      V("b0", "x", 260, y(0, 2), "found"), V("b1", "y", 260, y(1, 2)),
    ];
    const edges = [D("a0", "b0", "found"), D("a1", "b0", "found"), D("a2", "b1")];
    return {
      width: 640, height: 240, nodes, edges,
      labels: [
        { id: "ta", x: 90, y: 22, text: "A", cls: "title" }, { id: "tb", x: 260, y: 22, text: "B", cls: "title" },
        { id: "s", x: 50, y: y(0, 3), text: "S", cls: "strong", anchor: "end" }, { id: "t", x: 50, y: y(1, 3), text: "T", cls: "strong", anchor: "end" },
        { id: "r1", x: 340, y: 56, text: "S = {1}，T = {2}", cls: "strong", anchor: "start" },
        { id: "r2", x: 340, y: 90, text: "S ∩ T = ∅ → f(S ∩ T) = ∅", anchor: "start" },
        { id: "r3", x: 340, y: 120, text: "f(S) = f(T) = {x}", anchor: "start" },
        { id: "r4", x: 340, y: 150, text: "→ f(S) ∩ f(T) = {x}", anchor: "start" },
        { id: "r5", x: 340, y: 190, text: "∅ ⊊ {x}：等號不成立", cls: "warn", anchor: "start" },
        { id: "r6", x: 340, y: 216, text: "原因：1、2 撞在 x（非一對一）", anchor: "start" },
      ],
    };
  });

  // 圖 5：floor 與 ceiling 在數線上
  figure("functions-floor-ceiling", () => {
    const X = (v) => 90 + (v + 3) * 85;   // -3..3
    const nodes = [], edges = [], pointers = [], labels = [];
    for (let v = -3; v <= 3; v++) nodes.push({ id: "z" + v, label: String(v), x: X(v), y: 120, r: 15, state: [-2, -1, 2, 3].includes(v) ? "found" : "default" });
    for (let v = -3; v < 3; v++) edges.push({ from: "z" + v, to: "z" + (v + 1), state: "muted" });
    nodes.push({ id: "p", label: "2.3", shape: "box", x: X(2.3), y: 60, w: 44, h: 26, state: "compare" });
    nodes.push({ id: "q", label: "−1.5", shape: "box", x: X(-1.5), y: 60, w: 50, h: 26, state: "active" });
    labels.push(
      { id: "l1", x: X(2), y: 168, text: "⌊2.3⌋ = 2", cls: "strong" }, { id: "l2", x: X(3), y: 196, text: "⌈2.3⌉ = 3", cls: "strong" },
      { id: "l3", x: X(-2), y: 168, text: "⌊−1.5⌋ = −2", cls: "strong" }, { id: "l4", x: X(-1), y: 196, text: "⌈−1.5⌉ = −1", cls: "strong" },
      { id: "l5", x: 365, y: 236, text: "floor 往左（往下）找最近的整數，ceiling 往右（往上）找；負數時「無條件捨去」≠ 去掉小數", cls: "" },
    );
    return { width: 700, height: 256, nodes, edges, pointers, labels };
  });
})();
