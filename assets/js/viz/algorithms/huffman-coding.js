/* Huffman Coding 霍夫曼編碼：建樹動畫（min-heap 取兩個最小合併）、編碼表、解碼，以及靜態圖 */
(function () {
  const { Player, Recorder, ui, register, figure, esc, iconHTML } = window.DSViz;

  // 從 code/algorithms/huffman-coding.c 原封不動取出（.work/extract.py）
  const CODE = [
      "int huffman(const char ch[], const long freq[], int n) {",
      "  poolSize = heapSize = 0;",
      "  for (int i = 0; i < n; i++)",
      "    heapPush(newNode(ch[i], freq[i], -1, -1));   /* 逐一插入 O(n log n)；也可以 build-heap O(n) */",
      "  for (int k = 1; k < n; k++) {                  /* n - 1 次合併 */",
      "    int x = heapPop();                           /* 最小的 → 左子（碼字補 0） */",
      "    int y = heapPop();                           /* 第二小的 → 右子（碼字補 1） */",
      "    heapPush(newNode(0, pool[x].freq + pool[y].freq, x, y));",
      "  }",
      "  return heapPop();                              /* 剩下的唯一一棵樹就是根 */",
      "}",
      "",
      "void assignCodes(int v, char buf[], int depth) {",
      "  if (pool[v].left == -1) {                      /* 葉節點：路徑就是碼字 */",
      "    buf[depth] = '\\0';",
      "    strcpy(code[(unsigned char)pool[v].ch], depth ? buf : \"0\");   /* 只有一種字元時給它 \"0\" */",
      "    return;",
      "  }",
      "  buf[depth] = '0'; assignCodes(pool[v].left, buf, depth + 1);",
      "  buf[depth] = '1'; assignCodes(pool[v].right, buf, depth + 1);",
      "}"
  ];
  const DCODE = [
      "int decode(int root, const char *bits, char out[]) {",
      "  int v = root, len = 0;",
      "  for (const char *p = bits; *p; p++) {",
      "    v = (*p == '0') ? pool[v].left : pool[v].right;",
      "    if (pool[v].left == -1) {                    /* 到葉子：一個字元解完 */",
      "      out[len++] = pool[v].ch;",
      "      v = root;",
      "    }",
      "  }",
      "  out[len] = '\\0';",
      "  return v == root;                              /* 停在根才表示最後一個碼字完整 */",
      "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const dn = (s) => DCODE.findIndex((l) => l.includes(s)) + 1;

  // -------------------------------------------------------------------
  // 共用：一般樹的排版（葉子等距、內部節點在第一個與最後一個子節點中間）
  // t = { id, label, sub, st, leaf, kids: [...] }
  // -------------------------------------------------------------------
  function drawTree(t, o) {
    const { x0, x1, y0, lh, bits } = o;
    const nodes = [], edges = [], labels = [];
    const leaves = [];
    (function count(v) { if (!v.kids || !v.kids.length) leaves.push(v); else v.kids.forEach(count); })(t);
    const step = leaves.length > 1 ? (x1 - x0) / (leaves.length - 1) : 0;
    let slot = 0;
    (function place(v, d) {
      if (!v.kids || !v.kids.length) {
        v._x = leaves.length > 1 ? x0 + step * slot++ : (x0 + x1) / 2;
      } else {
        v.kids.forEach((c) => place(c, d + 1));
        v._x = (v.kids[0]._x + v.kids[v.kids.length - 1]._x) / 2;
      }
      v._y = y0 + d * lh;
    })(t, 0);
    (function emit(v) {
      const leaf = !v.kids || !v.kids.length;
      nodes.push(leaf && !v.circle
        ? { id: v.id, label: v.label, sub: v.sub, shape: "box", w: 34, h: 30, x: v._x, y: v._y, state: v.st || "default" }
        : { id: v.id, label: v.label, sub: v.sub, r: 18, x: v._x, y: v._y, state: v.st || "default" });
      (v.kids || []).forEach((c, i) => {
        edges.push({ from: v.id, to: c.id, state: c.est || "default", dashed: !!c.dashed });
        if (bits) {
          const k = v.kids.length, mx = (v._x + c._x) / 2, my = (v._y + c._y) / 2;
          const dx = c._x < v._x ? -10 : 10;
          labels.push({ id: v.id + "b" + i, x: mx + dx, y: my - 2, text: c.bit != null ? c.bit : String(i), cls: "strong" });
        }
        emit(c);
      });
    })(t);
    return { nodes, edges, labels };
  }
  function merge(...fs) {
    const out = { nodes: [], edges: [], labels: [] };
    fs.forEach((f) => { out.nodes.push(...f.nodes); out.edges.push(...f.edges); out.labels.push(...(f.labels || [])); });
    return out;
  }
  // 簡寫：L("A", 30) 葉子；I(18, kids) 內部節點
  let uid = 0;
  const L = (ch, f, st) => ({ id: "f" + uid++, label: ch, sub: f === "" ? "" : String(f), st });
  const I = (f, kids, st) => ({ id: "f" + uid++, label: String(f), kids, st });

  // ===================================================================
  // 互動動畫：建樹 → 編碼表 → 解碼
  // ===================================================================
  const PRESETS = {
    "頁面例子": "A:30 B:8 C:12 D:25 E:15 F:10",
    "NCKU 110": "A:12 L:3 G:13 O:23 R:1 I:5 T:16 H:21 M:6",
    "平手 1,1,2,2": "a:1 b:1 c:2 d:2",
    "字串 abracadabra": "abracadabra",
    "Fibonacci 偏斜": "a:1 b:1 c:2 d:3 e:5 f:8 g:13",
  };

  register("huffman-build", function (root) {
    const W = 780;
    const player = new Player(root, {
      title: "Huffman Coding 霍夫曼編碼",
      width: W, height: 420, code: CODE, wide: true,
      legend: [["active", "這一步取出"], ["new", "剛合併放回"], ["found", "完成 / 解出的字元"], ["visited", "解碼走過的路徑"], ["compare", "解碼目前所在"]],
    });

    const QX = 78, QW = 132, QY0 = 66, QH = 34;     // 左欄：優先佇列 / 編碼表
    const FX0 = 176, FX1 = W - 16, TY0 = 72;        // 右邊：森林

    let N = [];          // 節點 { id, ch, f, L, R }
    let merges = [];     // 每次合併：{ x, y, z, pq（合併前的佇列，已排序） }
    let rootId = -1, bitsLeft0 = true, tieNew = false, total = 0;
    let colW = 60, LH = 52, H = 420;

    const isLeaf = (v) => N[v].L === -1;
    const cmp = (a, b) => N[a].f - N[b].f || (tieNew ? (isLeaf(a) - isLeaf(b)) || a - b : a - b);
    const name = (v) => (isLeaf(v) ? `${esc(N[v].ch)}(${N[v].f})` : `[${N[v].f}]`);
    const bit = (i) => String(bitsLeft0 ? i : 1 - i);

    function depthOf(v) { return isLeaf(v) ? 0 : 1 + Math.max(depthOf(N[v].L), depthOf(N[v].R)); }
    function leavesOf(v) { return isLeaf(v) ? 1 : leavesOf(N[v].L) + leavesOf(N[v].R); }

    // 依目前的佇列（森林的根，已排序）排版
    function layout(pq) {
      const pos = {};
      const gap = 0.35;
      const nl = pq.reduce((s, r) => s + leavesOf(r), 0);
      const width = (nl - 1 + gap * (pq.length - 1)) * colW;
      let x = FX0 + (FX1 - FX0 - width) / 2, first = true;
      function place(v, d) {
        if (isLeaf(v)) { pos[v] = { x, y: TY0 + d * LH }; x += colW; return; }
        place(N[v].L, d + 1); place(N[v].R, d + 1);
        pos[v] = { x: (pos[N[v].L].x + pos[N[v].R].x) / 2, y: TY0 + d * LH };
      }
      pq.forEach((r) => { if (!first) x += gap * colW; first = false; place(r, 0); });
      return pos;
    }

    // opt: pq（森林的根）、st（節點狀態）、est（邊狀態）、list（左欄）、bits（畫 0/1）、info、ptr、listTitle
    function frame(caption, line, opt = {}) {
      const pq = opt.pq, st = opt.st || {}, est = opt.est || {};
      const pos = layout(pq);
      const nodes = [], edges = [], labels = [];
      labels.push({ id: "qt", x: QX, y: 30, text: opt.listTitle || "min-heap（小 → 大）", cls: "title" });
      labels.push({ id: "ft", x: (FX0 + FX1) / 2, y: 30, text: pq.length > 1 ? `森林：${pq.length} 棵樹` : "Huffman tree", cls: "title" });
      (opt.list || []).forEach((it, i) => nodes.push({ id: it.id, label: it.label, shape: "box", w: QW, h: 28, x: QX, y: QY0 + i * QH, state: it.st || "default" }));
      function emit(v) {
        const p = pos[v];
        if (isLeaf(v)) nodes.push({ id: "n" + v, label: N[v].ch, sub: String(N[v].f), shape: "box", w: 34, h: 30, x: p.x, y: p.y, state: st[v] || "default" });
        else {
          nodes.push({ id: "n" + v, label: String(N[v].f), r: 19, x: p.x, y: p.y, state: st[v] || "default" });
          [N[v].L, N[v].R].forEach((c, i) => {
            edges.push({ from: "n" + v, to: "n" + c, state: est[c] || "default" });
            const q = pos[c];
            labels.push({ id: "b" + c, x: (p.x + q.x) / 2 + (i ? 10 : -10), y: (p.y + q.y) / 2 - 3, text: bit(i), cls: "strong" });
            emit(c);
          });
        }
      }
      pq.forEach(emit);
      (opt.info || []).forEach((t, k) => labels.push({ id: "in" + k, x: 14, y: H - 18 - ((opt.info.length - 1 - k) * 22), text: t[0], cls: t[1] || "", anchor: "start" }));
      const f = { nodes, edges, labels, caption, line };
      if (opt.ptr !== undefined) f.pointers = [{ id: "cur", label: "v", target: "n" + opt.ptr, dir: "up", state: "compare" }];
      return f;
    }

    const qItem = (v, s) => ({ id: "q" + v, label: isLeaf(v) ? `${N[v].ch} : ${N[v].f}` : `[${N[v].f}]`, st: s });

    function build(items) {
      N = items.map((it, i) => ({ id: i, ch: it.ch, f: it.f, L: -1, R: -1 }));
      merges = [];
      let pq = N.map((n) => n.id).sort(cmp);
      while (pq.length > 1) {
        const before = pq.slice();
        const x = pq.shift(), y = pq.shift();
        const z = N.length;
        N.push({ id: z, ch: "", f: N[x].f + N[y].f, L: x, R: y });
        pq.push(z); pq.sort(cmp);
        merges.push({ x, y, z, before, after: pq.slice() });
      }
      rootId = pq[0];
      total = N.slice(0, items.length).reduce((s, n) => s + n.f, 0);
    }

    function codesOf() {
      const code = {};
      (function walk(v, s) {
        if (isLeaf(v)) { code[v] = s || "0"; return; }
        walk(N[v].L, s + bit(0)); walk(N[v].R, s + bit(1));
      })(rootId, "");
      return code;
    }

    function stats(n) {
      const code = codesOf();
      let bits = 0;
      for (let v = 0; v < n; v++) bits += N[v].f * code[v].length;
      let fl = 0; while ((1 << fl) < n) fl++; fl = Math.max(1, fl);
      const fixed = fl * total;
      return { code, bits, fl, fixed };
    }

    function sizeFor(n) {
      const depth = depthOf(rootId);
      colW = Math.min(64, (FX1 - FX0 - 10) / Math.max(1, n - 1 + 0.35 * (n - 1)));
      LH = depth > 6 ? 46 : 54;
      H = Math.max(TY0 + depth * LH + 46, QY0 + n * QH) + 74;
      player.resize(W, H);
    }

    function runBuild(items) {
      build(items);
      const n = items.length;
      sizeFor(n);
      const r = new Recorder();
      const leaves = N.slice(0, n).map((x) => x.id).sort(cmp);
      r.push(frame(`${n} 個字元各自是一棵只有一個節點的樹，依頻率放進 min-heap（左欄由小到大排，越上面越先被取出）。總共 ${total} 個字元。`, ln("heapPush(newNode(ch[i]"), { pq: leaves, list: leaves.map((v) => qItem(v)) }));
      if (n === 1) {
        r.push(frame(`只有一種字元，不用合併：heap 裡唯一的樹就是根。碼字慣例給 "0"，每個字元 1 bit。`, ln("return heapPop();"), { pq: [rootId], st: { [rootId]: "found" } }));
      }
      merges.forEach((m, k) => {
        const rest = m.before.slice(2);
        const tie = rest.length && N[rest[0]].f === N[m.y].f
          ? ` 注意 ${name(rest[0])} 和 ${name(m.y)} 一樣大，這裡${tieNew ? "讓合併出來的節點優先" : "讓先放進 heap 的優先"}；換另一個也是最佳解，只是樹長得不同。` : "";
        r.push(frame(`第 ${k + 1} 次合併：heapPop 取出最小的 ${name(m.x)}，它會當左子（碼字這一位補 ${bit(0)}）。`, ln("int x = heapPop();"),
          { pq: m.before, st: { [m.x]: "active" }, list: m.before.map((v, i) => qItem(v, i === 0 ? "active" : "default")) }));
        r.push(frame(`再取出第二小的 ${name(m.y)} 當右子（補 ${bit(1)}）。兩個都是目前頻率最小的，交換論證保證它們可以是最佳樹中最深的一對兄弟。${tie}`, ln("int y = heapPop();"),
          { pq: m.before, st: { [m.x]: "active", [m.y]: "active" }, list: m.before.map((v, i) => qItem(v, i < 2 ? "active" : "default")) }));
        const after = m.after;
        const left = after.length;
        r.push(frame(`建立新節點 ${N[m.x].f} + ${N[m.y].f} = <b>${N[m.z].f}</b>，放回 heap。森林少了一棵樹，剩 ${left} 棵${left > 1 ? `，還要再合併 ${left - 1} 次` : "，合併完成"}。`, ln("heapPush(newNode(0, pool[x].freq"),
          { pq: after, st: { [m.z]: "new", [m.x]: "default", [m.y]: "default" }, list: after.map((v) => qItem(v, v === m.z ? "new" : "default")) }));
      });
      const s = stats(n);
      if (n > 1) {
        r.push(frame(`做了 n − 1 = ${n - 1} 次合併，heap 只剩一棵樹，heapPop 取出的就是根，頻率 ${N[rootId].f} 等於字元總數。`, ln("return heapPop();"), { pq: [rootId], st: { [rootId]: "found" }, list: [qItem(rootId, "found")] }));
      }
      // 編碼表
      const order = N.slice(0, n).map((x) => x.id);
      const list = order.map((v) => ({ id: "c" + v, label: `${N[v].ch} : ${s.code[v]}`, st: "found" }));
      const st = {}; order.forEach((v) => (st[v] = "found"));
      const lens = order.map((v) => `${esc(N[v].ch)}=${s.code[v]}`).join("、");
      r.push(frame(`從根往下走，往左補 ${bit(0)}、往右補 ${bit(1)}，走到葉子得到碼字：${lens}。字元都在葉子上，所以沒有碼字是另一個的前綴。`, ln("buf[depth] = '0'; assignCodes"), { pq: [rootId], st, list, listTitle: "編碼表" }));
      const save = s.fixed - s.bits, pct = s.fixed ? ((save / s.fixed) * 100).toFixed(1) : "0";
      const terms = order.map((v) => `${N[v].f}×${s.code[v].length}`).join(" + ");
      const internal = n > 1 ? merges.map((m) => N[m.z].f).join(" + ") : "（沒有內部節點）";
      const info = [
        [`總位元數 Σ f×碼長 = ${s.bits}，平均 ${(s.bits / total).toFixed(2)} bits/字元`, "strong"],
        [`固定長度：${n} 種字元要 ⌈lg ${n}⌉ = ${s.fl} bits，共 ${s.fl}×${total} = ${s.fixed}；Huffman 省 ${save} bits（${pct}%）`, save > 0 ? "ok" : ""],
      ];
      if (n === 1) {
        r.push(frame(`只有一種字元 ${esc(N[0].ch)}：碼字慣例給 "0"，每個字元 1 bit，共 ${total} bits。固定長度也至少要 1 bit，兩者一樣，沒有東西可以省。`, null,
          { pq: [rootId], st, list, listTitle: "編碼表", info: [[`總位元數 = ${total}×1 = ${total}`, "strong"]] }));
        return r.frames;
      }
      r.push(frame(`<b>總位元數</b> = ${terms} = <b>${s.bits}</b>，也等於每次合併的和相加：${internal}${n > 1 ? " = " + s.bits : ""}。固定長度編碼每個字元要 ⌈lg ${n}⌉ = ${s.fl} bits，共 ${s.fixed} bits；Huffman 少用 ${save} bits，約 ${pct}%，${save > 0 ? "因為高頻字元拿到比較短的碼字" : "頻率差不多時變長編碼就沒什麼好處"}。`, null,
        { pq: [rootId], st, list, listTitle: "編碼表", info }));
      return r.frames;
    }

    function runDecode(bits) {
      const n = (N.length + 1) / 2;
      const s = stats(n);
      player.setCode(DCODE);
      const r = new Recorder();
      const list = N.slice(0, n).map((x) => ({ id: "c" + x.id, label: `${x.ch} : ${s.code[x.id]}`, st: "found" }));
      let out = "", v = rootId, path = [], used = "";
      const info = () => [[`輸出：${out || "（空）"}`, "strong"], [`已讀：${used || "—"}　剩下：${bits.slice(used.length) || "—"}`, ""]];
      const base = (extra) => Object.assign({ pq: [rootId], list, listTitle: "編碼表", info: info() }, extra);
      r.push(frame(`從根出發，一位一位讀 <code>${esc(bits)}</code>：${bit(0)} 往左、${bit(1)} 往右，走到葉子就輸出一個字元並回到根。`, dn("int v = root"), base({ ptr: rootId, st: { [rootId]: "compare" } })));
      if (n === 1) {
        for (const b of bits) {
          used += b;
          if (b !== "0") { r.push(frame(`只有一種字元時唯一的碼字是 "0"，讀到 ${b} 不是合法碼字，停止。`, null, base({ ptr: rootId }))); return r.frames; }
          out += N[rootId].ch;
          r.push(frame(`讀到 0：唯一的字元 ${esc(N[rootId].ch)}，輸出。`, dn("out[len++]"), base({ ptr: rootId, st: { [rootId]: "found" } })));
        }
        r.push(frame(`解碼完成：${esc(out)}。`, dn("return v == root;"), base({})));
        return r.frames;
      }
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        used += b;
        const goLeft = (b === "0") === bitsLeft0;
        const c = goLeft ? N[v].L : N[v].R;
        path.push(c);
        const est = {}; path.forEach((p) => (est[p] = "visited"));
        const stp = {}; path.forEach((p) => (stp[p] = "visited"));
        if (isLeaf(c)) {
          out += N[c].ch;
          stp[c] = "found";
          r.push(frame(`讀到 ${b}，往${goLeft ? "左" : "右"}走到葉子 <b>${esc(N[c].ch)}</b>（碼字 ${s.code[c]}），輸出它，下一位從根重新開始。`, dn("out[len++]"), base({ ptr: c, st: stp, est })));
          v = rootId; path = [];
        } else {
          stp[c] = "compare";
          r.push(frame(`讀到 ${b}，往${goLeft ? "左" : "右"}走到內部節點 [${N[c].f}]，還沒到葉子，繼續讀。`, dn("v = (*p == '0')"), base({ ptr: c, st: stp, est })));
          v = c;
        }
      }
      if (v === rootId) r.push(frame(`全部讀完，停在根，解碼結果是 <b>${esc(out)}</b>。因為是 prefix code，每次走到葉子就能確定一個字元，不需要往後看，結果唯一。`, dn("return v == root;"), base({ ptr: rootId, st: { [rootId]: "found" } })));
      else r.push(frame(`${iconHTML("alert")} 讀完了卻停在內部節點 [${N[v].f}]，最後幾個位元不是完整的碼字（傳輸被截斷或資料有錯）。已解出：${esc(out) || "（空）"}。`, dn("return v == root;"), base({ ptr: v, st: { [v]: "removed" } })));
      return r.frames;
    }

    // ---------- 輸入 ----------
    function parse(text) {
      const s = text.trim();
      if (!s) return "請輸入字元與頻率（例如 A:30 B:8 C:12），或直接輸入一段字串讓程式自動統計。";
      const items = [];
      if (s.includes(":")) {
        const toks = s.split(/[\s,，]+/).filter(Boolean);
        for (const t of toks) {
          const m = /^(\S):(\d{1,3})$/u.exec(t);
          if (!m) return `「${esc(t)}」看不懂：每個字元寫成 字元:頻率（例如 A:30），頻率是 1～999 的整數，多個用空白隔開。`;
          if (items.some((it) => it.ch === m[1])) return `字元「${esc(m[1])}」重複出現了，每個字元只能寫一次。`;
          if (+m[2] < 1) return `「${esc(t)}」的頻率要至少 1（頻率 0 的字元不會出現，不用編碼）。`;
          items.push({ ch: m[1], f: +m[2] });
        }
      } else {
        const chars = Array.from(s.replace(/\s+/g, ""));
        if (chars.length > 60) return `字串最多 60 個字元（不含空白），目前有 ${chars.length} 個。`;
        chars.forEach((c) => { const it = items.find((x) => x.ch === c); if (it) it.f++; else items.push({ ch: c, f: 1 }); });
      }
      if (items.length > 10) return `最多 10 種字元（畫面放得下的葉子數），目前有 ${items.length} 種。`;
      return items;
    }

    let items = [];
    const input = ui.input(player, { value: PRESETS["頁面例子"], width: 230, placeholder: "A:30 B:8 … 或一段字串" });
    const bad = (el, msg) => {
      el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700);
      player.resize(W, 140);
      player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const go = (autoplay = true) => {
      const res = parse(input.value);
      if (typeof res === "string") { items = []; return bad(input, res); }
      items = res;
      player.setCode(CODE);
      player.load(runBuild(items), { autoplay });
      // 解碼框預設放前三個字元的編碼
      const s = stats(items.length);
      bitsIn.value = items.slice(0, 3).map((_, i) => s.code[i]).join("");
    };
    ui.button(player, "建樹", () => go());
    const bitBtn = ui.button(player, "", () => { bitsLeft0 = !bitsLeft0; sync(); go(); }, "ghost");
    const tieBtn = ui.button(player, "", () => { tieNew = !tieNew; sync(); go(); }, "ghost");
    const bitsIn = ui.input(player, { value: "", width: 150, placeholder: "0/1 位元串" });
    const decBtn = ui.button(player, "解碼", () => {
      if (!items.length) return bad(input, "先建好一棵樹（上面的輸入要合法），才能解碼。");
      const b = bitsIn.value.replace(/\s+/g, "");
      if (!b) return bad(bitsIn, "請輸入要解碼的 0/1 位元串，例如 11000101。");
      if (!/^[01]+$/.test(b)) return bad(bitsIn, `位元串只能有 0 和 1，「${esc(b)}」裡有其他字元。`);
      if (b.length > 36) return bad(bitsIn, `位元串最多 36 個位元（一次操作的步數上限），目前有 ${b.length} 個。`);
      player.load(runDecode(b), { autoplay: true });
    });
    function sync() {
      bitBtn.textContent = bitsLeft0 ? "碼字：左 0 右 1" : "碼字：左 1 右 0";
      tieBtn.textContent = tieNew ? "平手：合併節點優先" : "平手：先放入的優先";
    }
    Object.keys(PRESETS).forEach((k) => ui.button(player, k, () => { input.value = PRESETS[k]; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    bitsIn.addEventListener("keydown", (e) => e.key === "Enter" && decBtn.click());
    sync();

    go(false);
    const demo = player.frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：6 個字元每次從 min-heap 取出頻率最小的兩個合併、放回，5 次合併後長成一棵樹，再從根往下得到編碼表，最後和固定長度比較。可以輸入「字元:頻率」或一段字串；建好樹後在位元串框輸入 0/1 按「解碼」看怎麼沿著樹走。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================

  // 圖 1：固定長度（3 bits）vs Huffman，同一組頻率 A30 B8 C12 D25 E15 F10
  figure("huffman-fixed-vs-huffman", () => {
    uid = 0;
    const fixed = I(100, [
      I(75, [I(38, [L("A", 30), L("B", 8)]), I(37, [L("C", 12), L("D", 25)])]),
      I(25, [I(25, [L("E", 15), L("F", 10)])], "removed"),
    ]);
    const huff = I(100, [
      I(43, [I(18, [L("B", 8), L("F", 10)]), L("D", 25)]),
      I(57, [I(27, [L("C", 12), L("E", 15)]), L("A", 30)]),
    ]);
    const a = drawTree(fixed, { x0: 30, x1: 340, y0: 60, lh: 56, bits: true });
    const b = drawTree(huff, { x0: 420, x1: 730, y0: 60, lh: 56, bits: true });
    const f = merge(a, b);
    f.width = 760; f.height = 300;
    f.labels.push(
      { id: "ta", x: 185, y: 20, text: "(a) 固定長度：每個字元 3 bits", cls: "title" },
      { id: "tb", x: 575, y: 20, text: "(b) Huffman：高頻字元碼字短", cls: "title" },
      { id: "ca", x: 185, y: 282, text: "3 × 100 = 300 bits", cls: "strong" },
      { id: "cb", x: 575, y: 282, text: "Σ f×深度 = 245 bits", cls: "ok" },
      { id: "wa", x: 334, y: 90, text: "只有一個子節點", cls: "warn", anchor: "start" }
    );
    return f;
  });

  // 圖 2：不是 prefix code（A 在內部節點） vs prefix code（字元都在葉子）
  figure("huffman-prefix", () => {
    uid = 0;
    const bad = I("", [I("A", [L("B", "")], "removed"), L("C", "")]);
    bad.kids[0].kids[0].bit = "1";
    const good = I("", [L("A", ""), I("", [L("B", ""), L("C", "")])]);
    const a = drawTree(bad, { x0: 50, x1: 270, y0: 64, lh: 62, bits: true });
    const b = drawTree(good, { x0: 400, x1: 600, y0: 64, lh: 62, bits: true });
    const f = merge(a, b);
    f.width = 660; f.height = 270;
    f.labels.push(
      { id: "ta", x: 160, y: 20, text: "(a) A=0, B=01, C=1：不是 prefix code", cls: "title" },
      { id: "tb", x: 500, y: 20, text: "(b) A=0, B=10, C=11：prefix code", cls: "title" },
      { id: "ca", x: 160, y: 236, text: "「01」= B？還是 A C？", cls: "warn" },
      { id: "cb", x: 500, y: 236, text: "字元都在葉子，讀到葉子就確定", cls: "ok" }
    );
    return f;
  });

  // 圖 3：頁面例子的建樹過程（5 次合併）
  figure("huffman-example-steps", () => {
    uid = 0;
    const f = { nodes: [], edges: [], labels: [] };
    const steps = [
      ["B:8 + F:10 = 18", "取 8、10"],
      ["C:12 + E:15 = 27", "取 12、15"],
      ["[18] + D:25 = 43", "取 18、25"],
      ["[27] + A:30 = 57", "取 27、30"],
      ["[43] + [57] = 100", "取 43、57"],
    ];
    const tree = I(100, [
      I(43, [I(18, [L("B", 8), L("F", 10)], "new"), L("D", 25)], "new"),
      I(57, [I(27, [L("C", 12), L("E", 15)], "new"), L("A", 30)], "new"),
    ], "found");
    const t = drawTree(tree, { x0: 330, x1: 640, y0: 50, lh: 58, bits: true });
    f.nodes.push(...t.nodes); f.edges.push(...t.edges); f.labels.push(...t.labels);
    steps.forEach((s, i) => {
      f.labels.push({ id: "s" + i, x: 14, y: 52 + i * 44, text: `${i + 1}. ${s[0]}`, cls: "strong", anchor: "start" });
    });
    f.labels.push({ id: "sum", x: 14, y: 52 + 5 * 44, text: "18+27+43+57+100 = 245", cls: "ok", anchor: "start" });
    f.width = 660; f.height = 300;
    return f;
  });

  // 圖 4：平手 a1 b1 c2 d2 的兩棵不同最佳樹
  figure("huffman-ties", () => {
    uid = 0;
    const t1 = I(6, [L("d", 2), I(4, [L("c", 2), I(2, [L("a", 1), L("b", 1)])])]);
    const t2 = I(6, [I(2, [L("a", 1), L("b", 1)]), I(4, [L("c", 2), L("d", 2)])]);
    const a = drawTree(t1, { x0: 40, x1: 300, y0: 56, lh: 56, bits: true });
    const b = drawTree(t2, { x0: 410, x1: 650, y0: 56, lh: 56, bits: true });
    const f = merge(a, b);
    f.width = 700; f.height = 300;
    f.labels.push(
      { id: "ta", x: 170, y: 18, text: "(a) [ab]=2 先和 c 合併", cls: "title" },
      { id: "tb", x: 530, y: 18, text: "(b) c、d 先合併", cls: "title" },
      { id: "ca", x: 170, y: 278, text: "碼長 1,2,3,3 → 2+4+3+3 = 12", cls: "strong" },
      { id: "cb", x: 530, y: 278, text: "碼長 2,2,2,2 → 2+2+4+4 = 12", cls: "strong" }
    );
    return f;
  });

  // 圖 5：交換論證：把最小的 x、y 換到最深的兄弟 a、b 的位置
  figure("huffman-exchange", () => {
    uid = 0;
    const T = I("", [L("x", "", "active"), I("", [L("y", "", "active"), I("", [L("a", "", "compare"), L("b", "", "compare")])])]);
    const T2 = I("", [L("a", "", "compare"), I("", [L("b", "", "compare"), I("", [L("x", "", "found"), L("y", "", "found")])])]);
    const A = drawTree(T, { x0: 60, x1: 290, y0: 60, lh: 58 });
    const B = drawTree(T2, { x0: 420, x1: 650, y0: 60, lh: 58 });
    const f = merge(A, B);
    f.width = 700; f.height = 290;
    f.labels.push(
      { id: "ta", x: 175, y: 20, text: "T：最小的 x、y 不在最深層", cls: "title" },
      { id: "tb", x: 535, y: 20, text: "T″：x、y 換到最深的兄弟位置", cls: "title" },
      { id: "ar", x: 355, y: 150, text: "交換 →", cls: "strong" },
      { id: "ca", x: 350, y: 268, text: "f(x) ≤ f(a)、d(x) ≤ d(a) → 交換後成本變化 = −(f(a)−f(x))(d(a)−d(x)) ≤ 0", cls: "" }
    );
    return f;
  });

  // 圖 6：三元 Huffman，6 個字元補 1 個 0 頻率的虛擬字元
  figure("huffman-ternary", () => {
    uid = 0;
    const dummy = L("∅", 0, "ghost");
    const t = I(16, [L("a", 5), L("b", 5), I(6, [L("c", 2), L("d", 2), I(2, [dummy, L("e", 1), L("f", 1)], "new")])]);
    const d = drawTree(t, { x0: 60, x1: 560, y0: 50, lh: 62, bits: true });
    d.width = 620; d.height = 320;
    d.labels.push(
      { id: "c1", x: 310, y: 298, text: "(6 − 1) mod 2 = 1 → 補 1 個 0 頻率字元；成本 2 + 6 + 16 = 24", cls: "strong" }
    );
    return d;
  });
})();
