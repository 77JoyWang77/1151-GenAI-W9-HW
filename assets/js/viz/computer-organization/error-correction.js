/* =====================================================================
   Hamming Code（漢明碼）主題的圖與動畫
   - ecc-hamming : 輸入 4～11 個資料位元，逐步算出每個 check bit（分組色標出它負責的位置）
                   組成碼字；再翻轉 0～2 個位置，逐步重算 syndrome，判斷無錯／單一錯（更正）／雙錯。
                   預設 SEC/DED（多一個整體同位元 P），可切換成只有 SEC，看雙錯時會改錯位置
   - 靜態圖：parity 偵錯、Hamming distance、(7,4) 每個 check bit 負責的位置、ECC DIMM 的晶片
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/computer-organization/error-correction.c 原封不動取出
  const CODES = {
    "secded": [
      "/* 編碼：code[1..n] 是碼字（code[0] 不用），回傳 n = d + p */",
      "int hammingEncode(const int data[], int d, int code[]) {",
      "  int n = d + checkBitsNeeded(d), k = 0;",
      "  for (int pos = 1; pos <= n; pos++)        /* 資料依序放進非 2 的冪次位置 */",
      "    code[pos] = (pos & (pos - 1)) == 0 ? 0 : data[k++];",
      "  for (int c = 1; c <= n; c <<= 1) {        /* check bit 放在 1, 2, 4, 8… */",
      "    int par = 0;",
      "    for (int pos = c + 1; pos <= n; pos++)",
      "      if (pos & c)                          /* 位置的二進位含 c 這一位 */",
      "        par ^= code[pos];",
      "    code[c] = par;                          /* 讓這一組變成偶數個 1 */",
      "  }",
      "  return n;",
      "}",
      "",
      "/* SEC/DED：整體同位元 P 放在 code[n + 1]，讓 code[1..n+1] 共有偶數個 1 */",
      "void addOverallParity(int code[], int n) {",
      "  code[n + 1] = parityOf(code + 1, n);",
      "}",
      "",
      "/* syndrome：重算每一組（含 check bit 自己），奇數個 1 的組把 c 加進來 */",
      "int hammingSyndrome(const int code[], int n) {",
      "  int s = 0;",
      "  for (int c = 1; c <= n; c <<= 1) {",
      "    int par = 0;",
      "    for (int pos = c; pos <= n; pos++)",
      "      if (pos & c)",
      "        par ^= code[pos];",
      "    if (par)                                /* 這一組檢查失敗 */",
      "      s |= c;",
      "  }",
      "  return s;                                 /* 0 = 每一組都通過 */",
      "}",
      "",
      "/* SEC/DED 解碼：*where 回傳被更正的位置（n + 1 代表 P 自己錯） */",
      "int secdedDecode(int code[], int n, int *where) {",
      "  int s = hammingSyndrome(code, n);",
      "  int all = parityOf(code + 1, n + 1);      /* 含 P 的整體檢查，1 = 奇數個 1 */",
      "  *where = 0;",
      "  if (s == 0 && all == 0)",
      "    return NO_ERROR;                        /* 全部通過：沒有錯 */",
      "  if (all == 1) {                           /* 奇數個錯：當成單一錯 */",
      "    *where = s == 0 ? n + 1 : s;            /* s = 0：錯的是 P 本身 */",
      "    code[*where] ^= 1;",
      "    return SINGLE_FIXED;",
      "  }",
      "  return DOUBLE_ERROR;                      /* s != 0 但整體偶數：兩個錯，不能修 */",
      "}"
    ],
    "sec": [
      "/* 編碼：code[1..n] 是碼字（code[0] 不用），回傳 n = d + p */",
      "int hammingEncode(const int data[], int d, int code[]) {",
      "  int n = d + checkBitsNeeded(d), k = 0;",
      "  for (int pos = 1; pos <= n; pos++)        /* 資料依序放進非 2 的冪次位置 */",
      "    code[pos] = (pos & (pos - 1)) == 0 ? 0 : data[k++];",
      "  for (int c = 1; c <= n; c <<= 1) {        /* check bit 放在 1, 2, 4, 8… */",
      "    int par = 0;",
      "    for (int pos = c + 1; pos <= n; pos++)",
      "      if (pos & c)                          /* 位置的二進位含 c 這一位 */",
      "        par ^= code[pos];",
      "    code[c] = par;                          /* 讓這一組變成偶數個 1 */",
      "  }",
      "  return n;",
      "}",
      "",
      "/* syndrome：重算每一組（含 check bit 自己），奇數個 1 的組把 c 加進來 */",
      "int hammingSyndrome(const int code[], int n) {",
      "  int s = 0;",
      "  for (int c = 1; c <= n; c <<= 1) {",
      "    int par = 0;",
      "    for (int pos = c; pos <= n; pos++)",
      "      if (pos & c)",
      "        par ^= code[pos];",
      "    if (par)                                /* 這一組檢查失敗 */",
      "      s |= c;",
      "  }",
      "  return s;                                 /* 0 = 每一組都通過 */",
      "}",
      "",
      "/* 只有 SEC：syndrome 不是 0 就把那一位翻回來（兩個錯時會改錯位置） */",
      "int secCorrect(int code[], int n) {",
      "  int s = hammingSyndrome(code, n);",
      "  if (s != 0 && s <= n)                     /* s > n：指到不存在的位置 */",
      "    code[s] ^= 1;",
      "  return s;",
      "}"
    ]
  };

  // 行號用內容找；after：從某個函式的開頭之後開始找（同一行內容在不同函式都出現時用）
  function finder(code) {
    return (s, after) => {
      const from = after ? code.findIndex((l) => l.includes(after)) : 0;
      const i = code.findIndex((l, k) => k >= from && l.includes(s));
      return i + 1;
    };
  }

  const TONES = ["g1", "g2", "g3", "g4"];             // p1、p2、p4、p8 這四組
  const TONE_ALL = "g5";                               // 整體同位元 P 這一組
  const isPow2 = (x) => (x & (x - 1)) === 0;
  const pname = (c) => "p" + c;
  const bin = (v, w) => v.toString(2).padStart(w, "0");
  const ones = (arr) => arr.reduce((a, b) => a + b, 0);
  // check bit c 負責的位置：位置編號的二進位含 c 這一位（和 C 程式的 pos & c 相同）
  function covered(c, n) {
    const out = [];
    for (let pos = c; pos <= n; pos++) if (pos & c) out.push(pos);
    return out;
  }

  // ---------- 動畫 ----------
  register("ecc-hamming", function (root) {
    const player = new Player(root, {
      title: "Hamming Code 編碼與 SEC/DED 解碼",
      width: 690, height: 460, code: CODES.secded, wide: true,
      legend: [["g1", "p1 組"], ["g2", "p2 組"], ["g3", "p4 組"], ["g4", "p8 組"], ["g5", "整體 P 組"],
               ["compare", "這一組檢查的位置"], ["active", "正在計算／解碼器改動"], ["removed", "出錯的位元"], ["found", "已更正"]],
    });

    let secded = true;
    let L = lines();
    function lines() {
      const ln = finder(secded ? CODES.secded : CODES.sec);
      return {
        place: [ln("for (int pos = 1; pos <= n; pos++)"), ln("code[pos] = (pos & (pos - 1)) == 0 ? 0 : data[k++];")],
        enc: [ln("for (int c = 1; c <= n; c <<= 1) {"), ln("if (pos & c)"), ln("code[c] = par;")],
        overall: ln("code[n + 1] = parityOf(code + 1, n);"),
        syn: [ln("for (int pos = c; pos <= n; pos++)"), ln("if (par)", "int hammingSyndrome("), ln("s |= c;")],
        synRet: ln("return s;", "int hammingSyndrome("),
        all: ln("int all = parityOf(code + 1, n + 1);"),
        ok: secded ? [ln("if (s == 0 && all == 0)"), ln("return NO_ERROR;")] : ln("if (s != 0 && s <= n)"),
        fix: secded ? [ln("if (all == 1) {"), ln("*where = s == 0 ? n + 1 : s;"), ln("code[*where] ^= 1;")] : [ln("if (s != 0 && s <= n)"), ln("code[s] ^= 1;")],
        dbl: secded ? ln("return DOUBLE_ERROR;") : ln("if (s != 0 && s <= n)"),
      };
    }

    // 版面：位置 pos 的 x；rows：每一組一列
    const X0 = 110, DX = 40, ROW0 = 186, DY = 40;
    let geo = { nPos: 0, width: 690, height: 460 };
    const X = (pos) => X0 + (pos - 1) * DX;

    // st：{ n, word[1..n+1], data[], placed, checks[]（已顯示的組：{c, vals, res, mode}）, marks{pos:state},
    //       known{pos:true}（check bit 已算出）, status, status2 }
    function frame(caption, line, st) {
      const nodes = [], labels = [];
      const n = st.n, last = secded ? n + 1 : n;
      labels.push({ id: "title", x: 16, y: 20, text: secded ? "SEC/DED：(" + (n + 1) + ", " + st.data.length + ") 碼" : "SEC：(" + n + ", " + st.data.length + ") Hamming 碼", cls: "title", anchor: "start" });
      if (!st.placed) {
        labels.push({ id: "dlab", x: 16, y: 108, text: "資料", anchor: "start", cls: "strong" });
        st.data.forEach((b, k) => nodes.push({ id: "w" + dataPos(k), label: String(b), shape: "box", x: X(1) + k * DX, y: 108, w: 34, h: 34, sub: "d" + (k + 1) }));
      } else {
        labels.push({ id: "plab", x: 16, y: 50, text: "位置", anchor: "start" });
        labels.push({ id: "blab", x: 16, y: 70, text: "二進位", anchor: "start" });
        labels.push({ id: "dlab", x: 16, y: 108, text: "碼字", anchor: "start", cls: "strong" });
        const w = Math.max(1, Math.ceil(Math.log2(n + 1)));
        let k = 0;
        for (let pos = 1; pos <= last; pos++) {
          const isP = pos === n + 1;
          labels.push({ id: "pn" + pos, x: X(pos), y: 50, text: isP ? "P" : String(pos), cls: "strong" });
          if (!isP) labels.push({ id: "pb" + pos, x: X(pos), y: 70, text: bin(pos, w) });
          const check = isP || isPow2(pos);
          const tone = isP ? TONE_ALL : check ? TONES[Math.log2(pos)] : undefined;
          const known = !check || st.known[pos];
          nodes.push({ id: "w" + pos, label: known ? String(st.word[pos]) : "?", shape: "box", x: X(pos), y: 108, w: 34, h: 34,
            sub: isP ? "P" : check ? pname(pos) : "d" + (++k), tone, state: st.marks[pos] || (known ? "default" : "ghost") });
        }
      }
      // 每一組一列：分組色的小格子是這一組負責的位置
      st.checks.forEach((g, r) => {
        const y = ROW0 + r * DY;
        const isAll = g.c === 0;
        labels.push({ id: "gl" + g.c, x: 16, y, text: isAll ? "P 組" : pname(g.c) + " 組", anchor: "start", cls: "strong" });
        g.pos.forEach((pos, i) => {
          const hidden = g.mode === "enc" && pos === (isAll ? n + 1 : g.c) && g.res == null;
          nodes.push({ id: "g" + g.c + "_" + pos, label: hidden ? "?" : String(g.vals[i]), shape: "box", x: X(pos), y, w: 30, h: 26,
            tone: isAll ? TONE_ALL : TONES[Math.log2(g.c)], state: st.marks[pos] === "removed" && g.mode === "dec" ? "removed" : undefined });
        });
        if (g.res != null) labels.push({ id: "gr" + g.c, x: X(last) + 30, y, text: g.res, anchor: "start", cls: g.cls || "strong" });
      });
      const yS = ROW0 + Math.max(st.checks.length, 1) * DY + 10;
      if (st.status) labels.push({ id: "st1", x: 16, y: yS, text: st.status, anchor: "start", cls: st.statusCls || "strong" });
      if (st.status2) labels.push({ id: "st2", x: 16, y: yS + 26, text: st.status2, anchor: "start", cls: st.status2Cls || "" });
      return { nodes, edges: [], labels, caption, line };
    }

    // 第 k 個資料位元放在第幾個位置（跳過 2 的冪次）
    let posOf = [];
    const dataPos = (k) => posOf[k];

    function run(data, errs) {
      const r = new Recorder();
      const d = data.length;
      let p = 0;
      while ((1 << p) < d + p + 1) p++;
      const n = d + p;
      const last = secded ? n + 1 : n;
      posOf = [];
      for (let pos = 1, k = 0; pos <= n; pos++) if (!isPow2(pos)) posOf[k++] = pos;
      const word = Array(n + 2).fill(0);
      posOf.forEach((pos, k) => (word[pos] = data[k]));
      const width = Math.max(690, X(last) + 150);
      const rows = p + (secded ? 1 : 0);
      player.resize(width, ROW0 + rows * DY + 50);

      const known = {};
      let checks = [];
      const S = (extra) => Object.assign({ n, data, placed: true, word: word.slice(), checks: checks.map((g) => Object.assign({}, g)), marks: {}, known: Object.assign({}, known) }, extra);

      r.push(frame("資料有 <b>" + d + "</b> 個位元。check bit 數 p 要滿足 2<sup>p</sup> ≥ d + p + 1：p = " + p + " 時 2<sup>" + p + "</sup> = " + (1 << p) + " ≥ " + d + " + " + p + " + 1 = " + (d + p + 1) +
        (p > 1 ? "，p = " + (p - 1) + " 時 " + (1 << (p - 1)) + " < " + (d + p) + " 不夠" : "") + "。所以碼字有 " + n + " 個位置" + (secded ? "，SEC/DED 再加一個整體同位元 P，共 " + (n + 1) + " 位" : "") + "。",
        null, S({ placed: false })));
      r.push(frame("位置從 1 編號。<b>2 的冪次位置</b>（" + [1, 2, 4, 8].filter((c) => c <= n).join("、") + "）留給 check bit，資料位元依序填進其他位置（" + posOf.join("、") + "）。",
        L.place, S({})));

      // 編碼：一組一組算
      for (let c = 1; c <= n; c <<= 1) {
        const pos = covered(c, n);
        const others = pos.filter((x) => x !== c);
        const cnt = ones(others.map((x) => word[x]));
        const g = { c, pos, vals: pos.map((x) => word[x]), mode: "enc" };
        checks.push(g);
        const marks = {}; others.forEach((x) => (marks[x] = "compare")); marks[c] = "active";
        r.push(frame(pname(c) + " 負責<b>位置編號的二進位中，值 " + c + " 那一位是 1</b> 的位置：" + pos.join(", ") + "。除了自己以外，資料位元的值是 " + others.map((x) => word[x]).join(", ") + "，共 " + cnt + " 個 1。",
          L.enc, S({ marks })));
        word[c] = cnt % 2;
        known[c] = true;
        g.vals = pos.map((x) => word[x]);
        g.res = "→ " + pname(c) + " = " + word[c];
        r.push(frame(cnt + " 是" + (cnt % 2 ? "奇數，" + pname(c) + " 填 <b>1</b>" : "偶數，" + pname(c) + " 填 <b>0</b>") + "，讓這一組（含 " + pname(c) + "）剛好有偶數個 1。",
          L.enc[2], S({ marks: { [c]: "new" } })));
      }
      if (secded) {
        const all = [];
        for (let x = 1; x <= n; x++) all.push(x);
        const cnt = ones(all.map((x) => word[x]));
        word[n + 1] = cnt % 2;
        known[n + 1] = true;
        checks.push({ c: 0, pos: all.concat([n + 1]), vals: all.concat([n + 1]).map((x) => word[x]), mode: "enc", res: "→ P = " + word[n + 1] });
        r.push(frame("SEC/DED 再加整體同位元 P：位置 1～" + n + " 共有 " + cnt + " 個 1（" + (cnt % 2 ? "奇數" : "偶數") + "），P = <b>" + word[n + 1] + "</b>，讓整個碼字有偶數個 1。",
          L.overall, S({ marks: { [n + 1]: "new" } })));
      }
      const cw = word.slice(1, last + 1).join("");
      r.push(frame(iconHTML("check-circle") + " 編碼完成，碼字（位置 1 → " + (secded ? "P" : n) + "）= <code>" + cw + "</code>。接著把它存進記憶體，假設讀出來時有 " + errs.length + " 個位元翻轉。",
        null, S({ status: "碼字 = " + cw })));

      // 出錯
      const sent = word.slice();
      errs.forEach((x) => (word[x] ^= 1));
      const errMarks = {}; errs.forEach((x) => (errMarks[x] = "removed"));
      const nameOf = (x) => (x === n + 1 ? "P" : "位置 " + x);
      const recv = word.slice(1, last + 1).join("");
      r.push(frame(errs.length ? "讀出時 " + errs.map(nameOf).join("、") + " 翻轉了（紅框）。解碼器<b>不知道</b>哪裡錯，只看得到讀出的 <code>" + recv + "</code>。"
        : "這次沒有位元翻轉，讀出的仍是 <code>" + recv + "</code>。解碼器不知道有沒有錯，一樣要檢查。",
        null, S({ checks: [], marks: errMarks, status: "讀出 = " + recv })));

      // 解碼：重算每一組
      checks = [];
      let s = 0;
      for (let c = 1; c <= n; c <<= 1) {
        const pos = covered(c, n);
        const vals = pos.map((x) => word[x]);
        const cnt = ones(vals);
        const fail = cnt % 2 === 1;
        if (fail) s |= c;
        checks.push({ c, pos, vals, mode: "dec", res: fail ? "奇 → s" + c + " = 1" : "偶 → s" + c + " = 0", cls: fail ? "warn" : "ok" });
        const marks = Object.assign({}, errMarks); pos.forEach((x) => { if (!marks[x]) marks[x] = "compare"; });
        r.push(frame("重算 " + pname(c) + " 這一組（" + pos.join(", ") + "，<b>含 " + pname(c) + " 自己</b>）：值 " + vals.join(", ") + "，共 " + cnt + " 個 1，" +
          (fail ? "<b>奇數 → 檢查失敗</b>，syndrome 的 " + c + " 那一位 = 1。" : "偶數 → 通過，syndrome 的 " + c + " 那一位 = 0。"),
          fail ? L.syn : L.syn.slice(0, 2), S({ marks, status: "syndrome = " + bin(s, p) + "₂（目前）" })));
      }
      const synTxt = "syndrome = " + bin(s, p) + "₂ = " + s;
      let all = 0;
      if (secded) {
        const pos = []; for (let x = 1; x <= n + 1; x++) pos.push(x);
        const vals = pos.map((x) => word[x]);
        all = ones(vals) % 2;
        checks.push({ c: 0, pos, vals, mode: "dec", res: all ? "奇 → 有奇數個錯" : "偶", cls: all ? "warn" : "ok" });
        r.push(frame("syndrome = " + bin(s, p) + "₂ = <b>" + s + "</b>。再檢查整體同位元：位置 1～" + n + " 加上 P 共 " + ones(vals) + " 個 1，" +
          (all ? "<b>奇數</b> → 翻轉了奇數個位元。" : "偶數 → 翻轉了偶數個位元（0 或 2 個）。"),
          L.all, S({ marks: errMarks, status: synTxt, status2: "整體檢查：" + (all ? "奇數（失敗）" : "偶數（通過）"), status2Cls: all ? "warn" : "ok" })));
      }

      // 判斷
      const fixed = (x, extra) => S(Object.assign({ marks: Object.assign({}, errMarks, { [x]: errs.includes(x) ? "found" : "active" }) }, extra));
      if (secded) {
        if (s === 0 && all === 0) {
          r.push(frame(iconHTML("check-circle") + " syndrome = 0 而且整體是偶數 → 判斷<b>沒有錯</b>，直接取出資料。", L.ok,
            S({ marks: errMarks, status: synTxt, status2: "判斷：無錯", status2Cls: "ok" })));
        } else if (all === 1) {
          const x = s === 0 ? n + 1 : s;
          const why = s === 0 ? "syndrome = 0 代表 p1、p2、p4… 各組都通過，只有整體檢查失敗 → 錯的是 <b>P 自己</b>。" : "整體是奇數 → 單一錯；syndrome = " + s + " 直接就是錯誤的位置。";
          r.push(frame(why + "把 " + nameOf(x) + " 翻回來：" + word[x] + " → " + (word[x] ^ 1) + "。", L.fix,
            fixed(x, { status: synTxt, status2: "判斷：單一錯，更正" + nameOf(x), status2Cls: "ok" })));
          word[x] ^= 1;
        } else {
          r.push(frame(iconHTML("alert") + " syndrome = " + s + " ≠ 0，但整體是<b>偶數</b> → 不可能是單一錯（單一錯一定讓整體變奇數），判斷為<b>兩個錯</b>。syndrome 這時是兩個錯誤位置的 XOR，指不出錯在哪，只能回報無法更正的錯誤。",
            L.dbl, S({ marks: errMarks, status: synTxt, status2: "判斷：雙錯，無法更正（回報錯誤）", status2Cls: "warn" })));
        }
      } else {
        if (s === 0) {
          r.push(frame("syndrome = 0 → 解碼器認為<b>沒有錯</b>。" + (errs.length ? "" : "這次確實沒有錯。"), L.ok,
            S({ marks: errMarks, status: synTxt, status2: "判斷：無錯", status2Cls: "ok" })));
        } else if (s > n) {
          r.push(frame(iconHTML("alert") + " syndrome = " + s + " 超過最後一個位置 " + n + "：一定不只一個錯（兩個錯誤位置的 XOR 跑出範圍），只能回報錯誤，不能更正。", L.ok,
            S({ marks: errMarks, status: synTxt, status2: "判斷：指到不存在的位置，無法更正", status2Cls: "warn" })));
        } else {
          r.push(frame("syndrome = " + s + " ≠ 0 → SEC 解碼器一律當成「位置 " + s + " 錯了」，把它翻回來：" + word[s] + " → " + (word[s] ^ 1) + "。", L.fix,
            fixed(s, { status: synTxt, status2: "判斷：更正位置 " + s, status2Cls: errs.length === 1 ? "ok" : "warn" })));
          word[s] ^= 1;
        }
      }

      // 總結：和原本的碼字比較
      const outw = word.slice(1, last + 1).join("");
      const diff = []; for (let x = 1; x <= last; x++) if (word[x] !== sent[x]) diff.push(x);
      const outData = posOf.map((x) => word[x]).join("");
      const finMarks = {}; diff.forEach((x) => (finMarks[x] = "removed"));
      errs.forEach((x) => { if (!diff.includes(x)) finMarks[x] = "found"; });
      let msg;
      if (!diff.length) msg = iconHTML("check-circle") + " 結果：<code>" + outw + "</code>，和寫進去的碼字完全相同，取出的資料是 <b>" + outData + "</b>。";
      else if (secded || s === 0 || s > n) msg = iconHTML("alert") + " 結果：還有 " + diff.length + " 個位元和原本不同（" + diff.map(nameOf).join("、") + "）。" + (secded ? "SEC/DED 至少<b>知道</b>這筆資料壞了，可以回報給作業系統處理，不會默默用錯的資料。" : s === 0 ? "錯誤剛好讓 syndrome = 0，解碼器完全沒發現。" : "解碼器知道有錯但無法更正。");
      else msg = iconHTML("alert") + " 結果：解碼器以為修好了，其實改錯了位置：現在有 <b>" + diff.length + "</b> 個位元和原本不同（" + diff.map(nameOf).join("、") + "），取出的資料 " + outData + " 是錯的。這就是只有 SEC 時雙錯的危險，加上 P 變成 SEC/DED 就能偵測出來。";
      r.push(frame(msg, null, S({ checks: [], marks: finMarks, status: "解碼後 = " + outw, status2: "原本 = " + sent.slice(1, last + 1).join(""), status2Cls: "" })));
      return r.frames;
    }

    // ---------- 輸入 ----------
    function fail(input, msg) {
      input.classList.add("is-error");
      setTimeout(() => input.classList.remove("is-error"), 700);
      player.load([{ nodes: [], edges: [], labels: [], caption: iconHTML("alert") + " " + esc(msg), line: null }], { autoplay: false });
    }
    function parseData(s) {
      const t = s.replace(/[\s,，]/g, "");
      if (!t) return { err: "請輸入 4～11 個資料位元，例如 11001110" };
      if (!/^[01]+$/.test(t)) return { err: "資料只能輸入 0 和 1，例如 11001110" };
      if (t.length < 4 || t.length > 11) return { err: "資料要 4～11 個位元（畫面最多放 15 個位置加上 P），目前是 " + t.length + " 個" };
      return { data: t.split("").map(Number) };
    }
    function parseErrs(s, n) {
      const parts = s.trim().split(/[\s,，]+/).filter(Boolean);
      if (parts.length > 2) return { err: "最多翻轉 2 個位置（這一頁只討論 0～2 個錯）" };
      const out = [];
      for (const q of parts) {
        let v;
        if (/^p$/i.test(q)) {
          if (!secded) return { err: "只有 SEC/DED 模式才有整體同位元 P" };
          v = n + 1;
        } else if (/^\d+$/.test(q)) v = Number(q);
        else return { err: "「" + q + "」不是位置編號；請輸入 1～" + n + (secded ? " 或 P" : "") };
        if (v < 1 || v > (secded ? n + 1 : n)) return { err: "位置要在 1～" + n + (secded ? "（P 寫成 P 或 " + (n + 1) + "）" : "") };
        if (out.includes(v)) return { err: "同一個位置翻兩次等於沒翻，請輸入不同的位置" };
        out.push(v);
      }
      return { errs: out };
    }
    const nOf = (d) => { let p = 0; while ((1 << p) < d + p + 1) p++; return d + p; };

    const dIn = ui.input(player, { value: "11001110", width: 130, placeholder: "資料位元" });
    const eIn = ui.input(player, { value: "10", width: 80, placeholder: "錯誤位置" });
    function go() {
      const a = parseData(dIn.value);
      if (a.err) return fail(dIn, a.err);
      const b = parseErrs(eIn.value, nOf(a.data.length));
      if (b.err) return fail(eIn, b.err);
      player.load(run(a.data, b.errs));
    }
    ui.button(player, "執行", go);
    const mbtn = ui.button(player, "模式：SEC/DED", () => {
      secded = !secded;
      mbtn.textContent = "模式：" + (secded ? "SEC/DED" : "SEC");
      player.setCode(secded ? CODES.secded : CODES.sec);
      L = lines();
      if (!secded) eIn.value = eIn.value.replace(/(^|[\s,，]+)p(?=$|[\s,，])/ig, "").trim();
      go();
    }, "ghost");
    const preset = (label, data, errs) => ui.button(player, label, () => { dIn.value = data; eIn.value = errs; go(); }, "ghost");
    preset("例：無錯", "1011", "");
    preset("例：單一錯", "1011", "6");
    preset("例：雙錯", "1011", "2 5");
    preset("例：P 錯", "1011", "P");

    const demo = run([1, 1, 0, 0, 1, 1, 1, 0], [10]);
    demo[0].caption = iconHTML("play") + " 按播放看示範：資料 11001110 編碼成 12 位的 Hamming 碼加上 P，第 10 位翻轉後，syndrome 指出錯誤位置並更正。可以自己輸入資料（4～11 位）和錯誤位置（0～2 個，用空白分開，P 代表整體同位元）。<br>" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ---------- 靜態圖 ----------

  // 圖 1：parity 偵錯
  figure("ecc-parity", () => {
    const nodes = [], labels = [];
    const base = [1, 1, 0, 1, 0, 0, 1];
    const par = ones(base) % 2;
    const rows = [
      { tag: "(a) 寫入", flip: [] },
      { tag: "(b) 1 位翻轉", flip: [2] },
      { tag: "(c) 2 位翻轉", flip: [2, 5] },
    ];
    labels.push({ id: "h1", x: 150, y: 20, text: "資料 7 位", anchor: "start", cls: "title" });
    labels.push({ id: "h2", x: 150 + 7 * 40 + 12, y: 20, text: "parity", cls: "title" });
    rows.forEach((r, i) => {
      const y = 60 + i * 62;
      const bits = base.concat([par]);
      r.flip.forEach((k) => (bits[k] ^= 1));
      labels.push({ id: "t" + i, x: 16, y, text: r.tag, anchor: "start", cls: "strong" });
      bits.forEach((b, k) => nodes.push({ id: "b" + i + "_" + k, label: String(b), shape: "box", x: 150 + k * 40 + (k === 7 ? 12 : 0), y, w: 34, h: 34,
        state: r.flip.includes(k) ? "removed" : k === 7 ? "active" : "default" }));
      const cnt = ones(bits);
      const ok = cnt % 2 === 0;
      const msg = i === 0 ? cnt + " 個 1（偶）" : ok ? cnt + " 個 1（偶）→ 沒發現" : cnt + " 個 1（奇）→ 偵測到錯";
      labels.push({ id: "m" + i, x: 150 + 8 * 40 + 26, y, text: msg, anchor: "start", cls: i === 0 ? "strong" : ok ? "warn" : "ok" });
    });
    return { width: 680, height: 230, nodes, labels };
  });

  // 圖 2：Hamming distance 與能力
  figure("ecc-distance", () => {
    const nodes = [], edges = [], labels = [];
    const row = (id, y, words, tones, cw, tag, note) => {
      labels.push({ id: id + "t", x: 16, y: y - 34, text: tag, anchor: "start", cls: "strong" });
      const x0 = 70, span = 500;
      const dx = span / (words.length - 1);
      words.forEach((w, i) => {
        const isCw = cw.includes(i);
        nodes.push({ id: id + i, label: w, shape: "box", x: x0 + i * dx, y, w: 18 + w.length * 11, h: 30, tone: tones[i] || undefined, sub: isCw ? "碼字" : tones[i] ? "" : "兩邊一樣近" });
        if (i) edges.push({ from: id + (i - 1), to: id + i });
      });
      labels.push({ id: id + "n", x: 16, y: y + 50, text: note, anchor: "start" });
    };
    row("a", 64, ["00", "01", "11"], ["g1", null, "g2"], [0, 2], "(a) 最小距離 2（parity 碼）", "差 1 位的 01 離兩個碼字一樣近：知道有錯（偵測 1），但不知道該改成誰");
    row("b", 186, ["000", "001", "011", "111"], ["g1", "g1", "g2", "g2"], [0, 3], "(b) 最小距離 3（Hamming 碼）", "錯 1 位仍離原本的碼字最近 → 可以更正 1 位；錯 2 位就會被改成另一個碼字");
    row("c", 308, ["0000", "0001", "0011", "0111", "1111"], ["g1", "g1", null, "g2", "g2"], [0, 4], "(c) 最小距離 4（SEC/DED）", "錯 1 位可以更正；錯 2 位落在正中間，不會被誤改，可以偵測出來");
    return { width: 640, height: 372, nodes, edges, labels };
  });

  // 圖 3：(7,4) 每個 check bit 負責的位置
  figure("ecc-coverage", () => {
    const nodes = [], labels = [];
    const X = (pos) => 130 + (pos - 1) * 52;
    const names = ["p1", "p2", "d1", "p4", "d2", "d3", "d4"];
    labels.push({ id: "pl", x: 16, y: 24, text: "位置", anchor: "start" });
    labels.push({ id: "bl", x: 16, y: 46, text: "二進位", anchor: "start" });
    labels.push({ id: "nl", x: 16, y: 84, text: "名稱", anchor: "start" });
    for (let pos = 1; pos <= 7; pos++) {
      labels.push({ id: "p" + pos, x: X(pos), y: 24, text: String(pos), cls: "strong" });
      labels.push({ id: "b" + pos, x: X(pos), y: 46, text: bin(pos, 3) });
      const check = isPow2(pos);
      nodes.push({ id: "n" + pos, label: names[pos - 1], shape: "box", x: X(pos), y: 84, w: 42, h: 30, tone: check ? TONES[Math.log2(pos)] : undefined });
    }
    [1, 2, 4].forEach((c, r) => {
      const y = 136 + r * 42;
      labels.push({ id: "g" + c, x: 16, y, text: "p" + c + " 組", anchor: "start", cls: "strong" });
      const cov = covered(c, 7);
      cov.forEach((pos) => nodes.push({ id: "c" + c + "_" + pos, label: names[pos - 1], shape: "box", x: X(pos), y, w: 36, h: 26, tone: TONES[r] }));
      labels.push({ id: "r" + c, x: X(7) + 36, y, text: cov.join(", "), anchor: "start" });
    });
    return { width: 640, height: 250, nodes, labels };
  });

  // 圖 4：ECC DIMM
  figure("ecc-dimm", () => {
    const nodes = [], labels = [];
    for (let i = 0; i < 9; i++) {
      const ecc = i === 8;
      nodes.push({ id: "c" + i, label: ecc ? "ECC" : "D" + i, shape: "box", x: 46 + i * 60 + (ecc ? 14 : 0), y: 70, w: 54, h: 56, tone: ecc ? "g2" : "g1", sub: "x8" });
    }
    labels.push({ id: "t1", x: 46 + 3.5 * 60, y: 24, text: "8 顆資料晶片：64 bits 資料", cls: "strong" });
    labels.push({ id: "t2", x: 46 + 8 * 60 + 14, y: 24, text: "+1 顆：8 bits", cls: "strong" });
    labels.push({ id: "t3", x: 16, y: 140, text: "每次存取 72 bits = 64 資料 + 7（SEC）+ 1（整體 P）；多出 8 ÷ 64 = 12.5% 的晶片與容量", anchor: "start" });
    return { width: 640, height: 160, nodes, labels };
  });
})();
