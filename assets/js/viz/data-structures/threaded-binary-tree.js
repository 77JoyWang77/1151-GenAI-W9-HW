/* =====================================================================
   Threaded Binary Tree（引線二元樹）主題的視覺化
   - tbt-demo : 建立中序引線（inThreading）、用 insucc 做中序走訪、插入右子／左子
   - 靜態圖   : tbt-null-links、tbt-node-fields、tbt-full、tbt-insert-right
   畫法：節點的 x 位置照中序排（每個節點一欄），所以中序前驅、後繼一定在相鄰的欄。
         引線從節點出發，先走到兩欄中間的空隙、再垂直上去、最後水平接到目標，
         不會和樹的邊重疊。左引線用分組色 g1、右引線用 g2（CLAUDE.md 9.4：不借用狀態色）。
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 從 code/data-structures/threaded-binary-tree.c 用 .work/gen_code.py 抽出，不要手改
  const CODE = /*CODE-BEGIN*/{
    build: [
      "void inThreading(threadedPointer p, threadedPointer *pre) {",
      "  if (p == NULL) return;",
      "  inThreading(p->leftChild, pre);              /* 先處理左子樹 */",
      "  if (p->leftChild == NULL) {                  /* 左邊是空的：改成左引線 */",
      "    p->leftThread = TRUE;",
      "    p->leftChild = *pre;                       /* 指向中序前驅 */",
      "  }",
      "  if ((*pre)->rightChild == NULL) {            /* 前驅的右邊是空的：改成右引線 */",
      "    (*pre)->rightThread = TRUE;",
      "    (*pre)->rightChild = p;                    /* 指向中序後繼，也就是 p */",
      "  }",
      "  *pre = p;                                    /* p 成為下一個節點的前驅 */",
      "  inThreading(p->rightChild, pre);             /* 再處理右子樹 */",
      "}",
      "",
      "threadedPointer createThreaded(threadedPointer root) {",
      "  threadedPointer head = newNode('-');         /* head（dummy）節點 */",
      "  threadedPointer pre = head;",
      "  head->rightThread = FALSE;",
      "  head->rightChild = head;                     /* head 的右指標指向自己 */",
      "  if (root == NULL) {                          /* 空樹：左引線也指向自己 */",
      "    head->leftThread = TRUE;",
      "    head->leftChild = head;",
      "    return head;",
      "  }",
      "  head->leftThread = FALSE;",
      "  head->leftChild = root;                      /* 原本的根是 head 的左子 */",
      "  inThreading(root, &pre);",
      "  pre->rightThread = TRUE;                     /* 中序最後一個節點：右引線指回 head */",
      "  pre->rightChild = head;",
      "  return head;",
      "}",
    ],
    inorder: [
      "threadedPointer insucc(threadedPointer tree) {",
      "  threadedPointer temp = tree->rightChild;",
      "  if (!tree->rightThread)                      /* 有右子樹：往右一步，再一路往左 */",
      "    while (!temp->leftThread)",
      "      temp = temp->leftChild;",
      "  return temp;                                 /* 右邊是引線：直接就是後繼 */",
      "}",
      "",
      "void tinorder(threadedPointer tree) {",
      "  threadedPointer temp = tree;                 /* 從 head 出發 */",
      "  for (;;) {",
      "    temp = insucc(temp);",
      "    if (temp == tree) break;                   /* 繞回 head：走完了 */",
      "    printf(\"%c \", temp->data);",
      "  }",
      "}",
    ],
    insR: [
      "void insertRight(threadedPointer s, threadedPointer r) {",
      "  threadedPointer temp;",
      "  r->rightChild = s->rightChild;               /* r 接手 s 原本的右指標（子樹或引線） */",
      "  r->rightThread = s->rightThread;",
      "  r->leftChild = s;                            /* r 的中序前驅就是 s */",
      "  r->leftThread = TRUE;",
      "  s->rightChild = r;",
      "  s->rightThread = FALSE;",
      "  if (!r->rightThread) {                       /* s 原本有右子樹： */",
      "    temp = insucc(r);                          /* 子樹最左的節點，原本左引線指向 s */",
      "    temp->leftChild = r;                       /* 改成指向 r */",
      "  }",
      "}",
    ],
    insL: [
      "void insertLeft(threadedPointer s, threadedPointer l) {",
      "  threadedPointer temp;",
      "  l->leftChild = s->leftChild;                 /* l 接手 s 原本的左指標（子樹或引線） */",
      "  l->leftThread = s->leftThread;",
      "  l->rightChild = s;                           /* l 的中序後繼就是 s */",
      "  l->rightThread = TRUE;",
      "  s->leftChild = l;",
      "  s->leftThread = FALSE;",
      "  if (!l->leftThread) {                        /* s 原本有左子樹： */",
      "    temp = inpred(l);                          /* 子樹最右的節點，原本右引線指向 s */",
      "    temp->rightChild = l;                      /* 改成指向 l */",
      "  }",
      "}",
    ],
  }/*CODE-END*/;
  const ln = (set, s) => CODE[set].findIndex((l) => l.includes(s)) + 1;

  const HEAD = "hd";
  const X0 = 40, YH = 76, YTOP = 16, DY = 56, R = 17;
  const MAXN = 12, MAXD = 5;               // 最多 12 個節點、深度 0～5（6 層），畫面才放得下
  const W = 680, H = 506;
  const TL = "g1", TR = "g2";              // 左引線、右引線的分組色

  // ---------- 資料模型 ----------
  // m = { nodes: { id: { id, label, l, r, lt, rt } }, root, head: { l, r, lt, rt } | null }
  // l / r：子節點或引線目標的 id、HEAD、或 null（NULL 指標）；lt / rt：是否為引線
  const clone = (m) => ({ root: m.root, head: m.head ? Object.assign({}, m.head) : null, nodes: Object.fromEntries(Object.entries(m.nodes).map(([k, v]) => [k, Object.assign({}, v)])) });
  const lc = (m, id) => { const v = id === HEAD ? m.head : m.nodes[id]; return v && v.l && !v.lt ? v.l : null; };
  const rc = (m, id) => { const v = id === HEAD ? m.head : m.nodes[id]; return v && v.r && !v.rt && v.r !== HEAD ? v.r : null; };
  const name = (m, id) => (id === HEAD ? "head" : esc(m.nodes[id].label));

  function fromSlots(slots) {
    const m = { nodes: {}, root: "n0", head: null };
    slots.forEach((v, i) => { if (v !== null) m.nodes["n" + i] = { id: "n" + i, label: v, l: null, r: null, lt: false, rt: false }; });
    slots.forEach((v, i) => {
      if (v === null) return;
      if (slots[2 * i + 1] != null) m.nodes["n" + i].l = "n" + (2 * i + 1);
      if (slots[2 * i + 2] != null) m.nodes["n" + i].r = "n" + (2 * i + 2);
    });
    return m;
  }

  function inorderIds(m) {
    const out = [];
    (function walk(id) { if (!id) return; walk(lc(m, id)); out.push(id); walk(rc(m, id)); })(m.root);
    return out;
  }

  // 版面：x 照中序一欄一個節點，y 照深度；head 在最左上
  function layout(m, o = {}) {
    const ox = o.ox || 0, dx = o.dx || 48, hg = o.hg || 70;
    const pos = {}, depth = {};
    (function walk(id, d) { if (!id) return; depth[id] = d; walk(lc(m, id), d + 1); walk(rc(m, id), d + 1); })(m.root, 0);
    const order = inorderIds(m);
    order.forEach((id, k) => (pos[id] = { x: ox + X0 + hg + k * dx, y: YH + (depth[id] + 1) * DY }));
    pos[HEAD] = { x: ox + X0, y: YH };
    const maxD = Math.max(...Object.values(depth));
    return { pos, dx, order, maxD };
  }

  // 一條引線：v → 空隙 → 垂直到目標高度 → 水平接到目標（指向 head 的右引線改從最上方繞回去）
  function route(out, P, L, vid, side, target) {
    const a = L.pos[vid], tone = side === "L" ? TL : TR;
    const gx = a.x + (side === "L" ? -L.dx / 2 : L.dx / 2);
    const ids = [P + vid];
    const w = (k, x, y) => { const id = P + "w" + side + vid + k; out.nodes.push({ id, label: "", x, y, r: 0.01, tone }); ids.push(id); };
    w("a", gx, a.y);
    if (target === HEAD && side === "R") {               // 從 head 右上角垂直接進去，正上方留給指標
      w("b", gx, YTOP); w("c", L.pos[HEAD].x + 18, YTOP); w("d", L.pos[HEAD].x + 18, L.pos[HEAD].y - 15);
    } else { w("b", gx, L.pos[target].y); ids.push(P + target); }
    for (let i = 0; i + 1 < ids.length; i++) out.edges.push({ from: ids[i], to: ids[i + 1], tone, dashed: true });
  }

  function draw(m, L, opt = {}) {
    const st = opt.states || {}, P = opt.prefix || "";
    const out = { nodes: [], edges: [], pointers: [], labels: [] };
    if (m.head) {
      const p = L.pos[HEAD];
      out.nodes.push({ id: P + HEAD, label: "head", shape: "box", w: 50, h: 30, x: p.x, y: p.y, state: st[HEAD] || "default", sub: "右→自己" });
      if (m.head.l && !m.head.lt) out.edges.push({ from: P + HEAD, to: P + m.head.l, state: opt.estates && opt.estates[HEAD + m.head.l] || "default" });
    }
    for (const id in m.nodes) {
      const v = m.nodes[id], p = L.pos[id];
      if (!p) continue;
      out.nodes.push({ id: P + id, label: v.label, x: p.x, y: p.y, r: R, state: st[id] || "default" });
      [["L", v.l, v.lt, -1], ["R", v.r, v.rt, 1]].forEach(([side, t, th, sg]) => {
        if (t == null) {                                   // NULL 指標：畫成虛線小圈
          const zid = P + "z" + side + id;
          out.nodes.push({ id: zid, label: "", x: p.x + sg * 15, y: p.y + 31, r: 7, state: "ghost" });
          out.edges.push({ from: P + id, to: zid, dashed: true });
        } else if (!th) out.edges.push({ from: P + id, to: P + t, state: opt.estates && opt.estates[id + t] || "default" });
        else if (L.pos[t]) route(out, P, L, id, side, t);
      });
    }
    (opt.ptrs || []).forEach((q) => out.pointers.push({ id: P + q.id, label: q.label, target: P + q.target, dir: q.target === HEAD ? "up" : q.dir || "up", state: q.state || "compare" }));   // head 下方有說明文字，指向 head 的指標一律從上方指
    (opt.labels || []).forEach((l) => out.labels.push(Object.assign({}, l, { id: P + l.id })));
    return out;
  }

  // ---------- 動畫 ----------
  register("tbt-demo", function (root) {
    const player = new Player(root, {
      title: "Threaded Binary Tree 引線二元樹",
      width: W, height: H, wide: true,
      code: CODE.build,
      legend: [[TL, "左引線 → 中序前驅"], [TR, "右引線 → 中序後繼"], ["ghost", "NULL 指標"], ["compare", "目前節點"], ["active", "正在修改"], ["new", "新節點"], ["found", "已輸出"]],
    });

    let base = null;        // 輸入的一般二元樹（還沒加引線）
    let cur = null;         // 目前的引線二元樹（插入會改它）
    let curH = H;           // 依樹高調整畫面高度，矮的樹不要留一大片空白
    const fit = (maxD) => { curH = Math.min(H, YH + (maxD + 1) * DY + 94); player.resize(W, curH); };

    function frame(m, L, caption, line, opt = {}) {
      const f = draw(m, L, opt);
      if (opt.bottom) f.labels.push({ id: "bottom", x: 16, y: curH - 18, text: opt.bottom, cls: "strong", anchor: "start" });
      return Object.assign(f, { caption, line });
    }

    // ----- 建立引線（模擬 inThreading 的遞迴） -----
    function buildFrames(m0) {
      const rec = new Recorder();
      const m = clone(m0);
      const n = Object.keys(m.nodes).length;
      const L0 = layout(m);
      fit(L0.maxD);
      const order = inorderIds(m).map((id) => m.nodes[id].label);
      const seq = "中序：" + order.join(" ");
      rec.push(frame(m, L0, `${n} 個節點共有 ${2 * n} 個指標欄位，只有 ${n - 1} 個指向子節點（每個非根節點被父節點指一次），剩下 <b>${n + 1} 個是 NULL</b>（虛線小圈）。引線二元樹就是把它們拿來用。`, null));
      rec.push(frame(m, L0, `畫面上每個節點一欄，<b>由左到右就是中序順序</b>：${esc(order.join(" "))}。所以一個節點的中序前驅在左邊那一欄、後繼在右邊那一欄。`, null, { bottom: seq }));
      m.head = { l: m.root, lt: false, r: HEAD, rt: false };
      const L = layout(m);
      let pre = HEAD;
      rec.push(frame(m, L, `先建立 <b>head</b> 節點：head 的左子是原本的根 ${name(m, m.root)}，右指標指向自己。<code>pre</code> 從 head 開始，代表「中序的上一個節點」。`, [ln("build", "head->leftChild = root;"), ln("build", "threadedPointer pre = head;")], { bottom: seq, ptrs: [{ id: "pre", label: "pre", target: HEAD, dir: "down", state: "active" }], states: { [HEAD]: "active" } }));
      const done = new Set();
      (function visit(id) {
        if (!id) return;
        visit(lc(m, id));
        const v = m.nodes[id];
        const pv = pre === HEAD ? m.head : m.nodes[pre];
        const ptrs = () => [{ id: "p", label: "p", target: id, dir: "up", state: "compare" }, { id: "pre", label: "pre", target: pre, dir: "down", state: "active" }];
        const states = () => { const s = {}; done.forEach((d) => (s[d] = "visited")); s[pre] = "active"; s[id] = "compare"; return s; };
        let changed = false;
        if (v.l == null) {
          v.l = pre; v.lt = true; changed = true;
          rec.push(frame(m, L, `p = ${name(m, id)} 的左子樹處理完了，它的<b>左指標是 NULL</b> → 改成左引線，指向中序前驅 pre = ${name(m, pre)}（leftThread = 1）。`, ln("build", "p->leftChild = *pre;"), { bottom: seq, ptrs: ptrs(), states: states() }));
        }
        if (pv.r == null) {
          pv.r = id; pv.rt = true; changed = true;
          rec.push(frame(m, L, `pre = ${name(m, pre)} 的<b>右指標是 NULL</b> → 改成右引線，指向它的中序後繼，也就是 p = ${name(m, id)}（rightThread = 1）。`, ln("build", "(*pre)->rightChild = p;"), { bottom: seq, ptrs: ptrs(), states: states() }));
        }
        if (!changed) rec.push(frame(m, L, `p = ${name(m, id)}：左邊有子節點，pre = ${name(m, pre)} 的右邊${pre === HEAD ? "指向 head 自己" : "也有子節點"}，都不是 NULL，不用改。`, ln("build", "*pre = p;"), { bottom: seq, ptrs: ptrs(), states: states() }));
        done.add(id);
        pre = id;
        visit(rc(m, id));
      })(m.root);
      m.nodes[pre].r = HEAD; m.nodes[pre].rt = true;
      const st = {}; done.forEach((d) => (st[d] = "visited")); st[pre] = "active";
      rec.push(frame(m, L, `遞迴結束，pre 停在中序最後一個節點 ${name(m, pre)}：它的右指標還是 NULL，改成右引線<b>指回 head</b>。`, ln("build", "pre->rightChild = head;"), { bottom: seq, ptrs: [{ id: "pre", label: "pre", target: pre, dir: "down", state: "active" }], states: st }));
      const first = inorderIds(m)[0];
      rec.push(frame(m, L, `完成：原本的 ${n + 1} 個 NULL 全部變成引線。${n === 1 ? `唯一的節點 ${name(m, first)} 左、右引線都指向 head` : `中序第一個 ${name(m, first)} 的左引線、最後一個 ${name(m, pre)} 的右引線都指向 head`}，所以從任何節點出發都不會碰到 NULL。`, null, { bottom: seq }));
      cur = m;
      return rec.frames;
    }

    // ----- 中序走訪（tinorder + insucc） -----
    function inorderFrames(m) {
      player.setCode(CODE.inorder);
      const rec = new Recorder();
      const L = layout(m);
      fit(L.maxD);
      const out = [], st = {};
      const S = (extra) => Object.assign({}, st, extra);
      const bottom = () => "輸出：" + out.join(" ");
      const P = (t) => [{ id: "temp", label: "temp", target: t, dir: "up", state: "compare" }];
      let temp = HEAD;
      rec.push(frame(m, L, "從 head 出發，反覆呼叫 <code>insucc</code> 找中序後繼；不用 stack、也不用遞迴。", ln("inorder", "threadedPointer temp = tree;"), { bottom: bottom(), ptrs: P(temp), states: S({ [HEAD]: "compare" }) }));
      for (let guard = 0; guard < 40; guard++) {
        const v = temp === HEAD ? m.head : m.nodes[temp];
        let t;
        if (v.rt) {
          t = v.r;
          if (t === HEAD) {
            rec.push(frame(m, L, `${name(m, temp)} 的 rightThread = 1，右引線指回 <b>head</b>：insucc 回到 head，走訪結束，共輸出 ${out.length} 個節點。`, ln("inorder", "if (temp == tree) break;"), { bottom: bottom(), ptrs: P(HEAD), states: S({ [HEAD]: "compare" }) }));
            break;
          }
          out.push(m.nodes[t].label); st[t] = "found";
          rec.push(frame(m, L, `${name(m, temp)} 的 rightThread = 1：右引線直接就是後繼 → temp = ${name(m, t)}，輸出 ${name(m, t)}。`, [ln("inorder", "threadedPointer temp = tree->rightChild;"), ln("inorder", 'printf("%c ", temp->data);')], { bottom: bottom(), ptrs: P(t), states: S({ [t]: "compare" }) }));
          temp = t; continue;
        }
        t = v.r;
        const path = {};
        rec.push(frame(m, L, temp === HEAD
          ? "head 的 rightThread = 0：先往右走一步（head 的右指標指向自己），接下來一路往左，直到 leftThread = 1。"
          : `${name(m, temp)} 的 rightThread = 0，表示有右子樹：先往右走到 ${name(m, t)}，再一路往左。`, ln("inorder", "threadedPointer temp = tree->rightChild;"), { bottom: bottom(), ptrs: P(t), states: S({ [t]: "compare" }) }));
        while (!(t === HEAD ? m.head : m.nodes[t]).lt) {
          const nx = (t === HEAD ? m.head : m.nodes[t]).l;
          path[t] = "visited";
          rec.push(frame(m, L, `${name(m, t)} 的 leftThread = 0（左邊是子節點）→ 往左走到 ${name(m, nx)}。`, ln("inorder", "temp = temp->leftChild;"), { bottom: bottom(), ptrs: P(nx), states: S(Object.assign({}, path, { [nx]: "compare" })) }));
          t = nx;
        }
        if (t === HEAD) break;               // 空樹（這個動畫不會出現）
        out.push(m.nodes[t].label); st[t] = "found";
        rec.push(frame(m, L, `${name(m, t)} 的 leftThread = 1，左邊沒有子樹了，停下：${name(m, t)} 就是後繼，輸出 ${name(m, t)}。`, [ln("inorder", "return temp;"), ln("inorder", 'printf("%c ", temp->data);')], { bottom: bottom(), ptrs: P(t), states: S({ [t]: "compare" }) }));
        temp = t;
      }
      return rec.frames;
    }

    // ----- 插入右子 / 左子 -----
    function insertFrames(m0, sId, label, side) {
      const R_ = side === "R";
      player.setCode(R_ ? CODE.insR : CODE.insL);
      const set = R_ ? "insR" : "insL";
      const nv = R_ ? "r" : "l";
      const rec = new Recorder();
      const m = clone(m0);
      const L0 = layout(m);
      const s = m.nodes[sId];
      const nid = "x" + Object.keys(m.nodes).length + label;
      // 先算出最後的樹，取它的版面，讓新節點一開始就站在中序的位置
      const fin = clone(m0);
      applyInsert(fin, sId, nid, label, side);
      const L = layout(fin);
      fit(L.maxD);
      const sn = name(m, sId), xn = esc(label);
      const P = (extra = []) => [{ id: "s", label: "s", target: sId, dir: "up", state: "active" }, { id: "nw", label: nv, target: nid, dir: "down", state: "default" }].concat(extra);
      const old = R_ ? s.r : s.l, oldTh = R_ ? s.rt : s.lt;
      const oldDesc = oldTh ? `${R_ ? "右" : "左"}引線（指向 ${name(m, old)}）` : `${R_ ? "右" : "左"}子樹（根是 ${name(m, old)}）`;
      rec.push(frame(m, L0, `要讓新節點 ${xn} 成為 s = ${sn} 的<b>${R_ ? "右" : "左"}子</b>。${sn} 原本的${R_ ? "右" : "左"}指標是${oldDesc}。`, 1, { ptrs: [{ id: "s", label: "s", target: sId, dir: "up", state: "active" }], states: { [sId]: "active" }, bottom: "中序：" + inorderIds(m).map((i) => m.nodes[i].label).join(" ") }));
      m.nodes[nid] = { id: nid, label, l: null, r: null, lt: false, rt: false };
      const stx = { [sId]: "active", [nid]: "new" };
      rec.push(frame(m, L, `新節點 ${xn} 在中序裡會緊接在 ${sn} 的${R_ ? "後面" : "前面"}，先把位置空出來；它的兩個指標還沒設定。`, 1, { ptrs: P(), states: stx }));
      const x = m.nodes[nid];
      if (R_) { x.r = s.r; x.rt = s.rt; } else { x.l = s.l; x.lt = s.lt; }
      rec.push(frame(m, L, `${xn} 接手 ${sn} 原本的${R_ ? "右" : "左"}指標：${oldTh ? `同一條引線，${xn} 的${R_ ? "中序後繼" : "中序前驅"}就是 ${sn} 原本的那一個（${name(m, old)}）` : `${name(m, old)} 這棵子樹變成 ${xn} 的${R_ ? "右" : "左"}子樹`}。`, R_ ? [ln(set, "r->rightChild = s->rightChild;"), ln(set, "r->rightThread = s->rightThread;")] : [ln(set, "l->leftChild = s->leftChild;"), ln(set, "l->leftThread = s->leftThread;")], { ptrs: P(), states: stx }));
      if (R_) { x.l = sId; x.lt = true; } else { x.r = sId; x.rt = true; }
      rec.push(frame(m, L, `${xn} 的另一邊沒有子樹，改成引線指回 ${sn}：${sn} 正好是 ${xn} 的${R_ ? "中序前驅" : "中序後繼"}。`, R_ ? [ln(set, "r->leftChild = s;"), ln(set, "r->leftThread = TRUE;")] : [ln(set, "l->rightChild = s;"), ln(set, "l->rightThread = TRUE;")], { ptrs: P(), states: stx }));
      if (R_) { s.r = nid; s.rt = false; } else { s.l = nid; s.lt = false; }
      rec.push(frame(m, L, `${sn} 的${R_ ? "右" : "左"}指標改指向 ${xn}，${R_ ? "rightThread" : "leftThread"} = 0（現在是子節點，不是引線）。`, R_ ? [ln(set, "s->rightChild = r;"), ln(set, "s->rightThread = FALSE;")] : [ln(set, "s->leftChild = l;"), ln(set, "s->leftThread = FALSE;")], { ptrs: P(), states: stx }));
      if (!oldTh) {
        // 找 r 的中序後繼（右子樹最左）或 l 的中序前驅（左子樹最右）
        let t = old;
        const path = {};
        while (R_ ? !m.nodes[t].lt : !m.nodes[t].rt) { path[t] = "visited"; t = R_ ? m.nodes[t].l : m.nodes[t].r; }
        rec.push(frame(m, L, `${xn} 有${R_ ? "右" : "左"}子樹，還要修一條引線：temp = ${R_ ? "insucc" : "inpred"}(${xn}) 是${R_ ? "右子樹最左" : "左子樹最右"}的 ${name(m, t)}，它的${R_ ? "左" : "右"}引線原本指向 ${sn}。`, ln(set, R_ ? "temp = insucc(r);" : "temp = inpred(l);"), { ptrs: P([{ id: "temp", label: "temp", target: t, dir: "up", state: "compare" }]), states: Object.assign({}, stx, path, { [t]: "compare" }) }));
        if (R_) m.nodes[t].l = nid; else m.nodes[t].r = nid;
        rec.push(frame(m, L, `${name(m, t)} 的${R_ ? "左" : "右"}引線改指向 ${xn}：中序裡 ${R_ ? `${xn} 夾在 ${sn} 和 ${name(m, t)} 中間` : `${xn} 夾在 ${name(m, t)} 和 ${sn} 中間`}，${name(m, t)} 的${R_ ? "前驅" : "後繼"}變成 ${xn}。`, ln(set, R_ ? "temp->leftChild = r;" : "temp->rightChild = l;"), { ptrs: P([{ id: "temp", label: "temp", target: t, dir: "up", state: "compare" }]), states: Object.assign({}, stx, { [t]: "active" }) }));
      } else {
        rec.push(frame(m, L, `${sn} 原本的${R_ ? "右" : "左"}邊就是引線，${xn} 沒有${R_ ? "右" : "左"}子樹，其他節點的引線都不用動，O(1) 完成。`, ln(set, R_ ? "if (!r->rightThread)" : "if (!l->leftThread)"), { ptrs: P(), states: stx }));
      }
      rec.push(frame(m, L, `插入完成，中序變成 ${esc(inorderIds(m).map((i) => m.nodes[i].label).join(" "))}。可以按「中序走訪」確認引線都對。`, null, { states: { [nid]: "new" }, bottom: "中序：" + inorderIds(m).map((i) => m.nodes[i].label).join(" ") }));
      cur = m;
      return rec.frames;
    }

    function applyInsert(m, sId, nid, label, side) {
      const s = m.nodes[sId];
      const x = { id: nid, label, l: null, r: null, lt: false, rt: false };
      m.nodes[nid] = x;
      if (side === "R") {
        x.r = s.r; x.rt = s.rt; x.l = sId; x.lt = true; s.r = nid; s.rt = false;
        if (!x.rt) { let t = x.r; while (!m.nodes[t].lt) t = m.nodes[t].l; m.nodes[t].l = nid; }
      } else {
        x.l = s.l; x.lt = s.lt; x.r = sId; x.rt = true; s.l = nid; s.lt = false;
        if (!x.lt) { let t = x.l; while (!m.nodes[t].rt) t = m.nodes[t].r; m.nodes[t].r = nid; }
      }
    }

    // ---------- 輸入 ----------
    function parse(text) {
      const toks = text.trim().split(/[\s,]+/).filter(Boolean);
      if (!toks.length) return "請輸入至少一個節點，例如：A B C D E F G # H";
      const arr = toks.map((t) => (t === "#" ? null : t));
      if (arr[0] === null) return "第一格是根，不能是 #。";
      for (const t of toks) if (t !== "#" && t.length > 2) return `節點名稱最多 2 個字元：「${esc(t)}」太長了。`;
      for (let i = 1; i < arr.length; i++) if (arr[i] !== null && arr[Math.floor((i - 1) / 2)] === null) return `第 ${i + 1} 格「${esc(arr[i])}」的父節點是空的，接不上去。`;
      const labels = arr.filter((v) => v !== null);
      if (labels.length > MAXN) return `最多 ${MAXN} 個節點，畫面才放得下（目前 ${labels.length} 個）。`;
      if (new Set(labels).size !== labels.length) return "節點名稱不能重複（插入時要用名稱找節點）。";
      for (let i = 0; i < arr.length; i++) if (arr[i] !== null && Math.floor(Math.log2(i + 1)) > MAXD) return `「${esc(arr[i])}」在第 ${Math.floor(Math.log2(i + 1)) + 1} 層，最多 ${MAXD + 1} 層才放得下。`;
      return arr;
    }
    const fail = (input, msg) => {
      input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
      const m = cur || base;
      player.load([Object.assign(m ? draw(m, layout(m)) : { nodes: [] }, { caption: `${iconHTML("alert")} ${msg}`, line: null })], { autoplay: false });
      return null;
    };

    const input = ui.input(player, { placeholder: "層序，空的用 #", value: "A B C D E F G # H", width: 190 });
    function readTree() {
      const arr = parse(input.value);
      if (typeof arr === "string") return fail(input, arr);
      base = fromSlots(arr);
      return base;
    }
    function doBuild() {
      if (!readTree()) return;
      player.setCode(CODE.build);
      player.load(buildFrames(base));
    }
    const ensure = () => { if (!cur) { if (!readTree()) return false; buildFrames(base); } return true; };
    ui.button(player, "建立引線", doBuild);
    ui.button(player, "中序走訪", () => ensure() && player.load(inorderFrames(cur)));
    const ins = ui.input(player, { placeholder: "s 新節點", value: "B X", width: 80 });
    function doInsert(side) {
      if (!ensure()) return;
      const toks = ins.value.trim().split(/[\s,]+/).filter(Boolean);
      if (toks.length !== 2) return fail(ins, "插入要輸入兩個名稱：「s 新節點」，例如 <code>B X</code>。");
      const [sl, nl] = toks;
      const sId = Object.keys(cur.nodes).find((k) => cur.nodes[k].label === sl);
      if (!sId) return fail(ins, `樹裡沒有節點「${esc(sl)}」。`);
      if (nl === "#" || nl.length > 2) return fail(ins, "新節點名稱要是 1～2 個字元，不能是 #。");
      if (Object.values(cur.nodes).some((v) => v.label === nl)) return fail(ins, `「${esc(nl)}」已經在樹裡了，換一個名稱。`);
      if (Object.keys(cur.nodes).length >= MAXN) return fail(ins, `已經有 ${MAXN} 個節點，畫面放不下了；請重新建立一棵小一點的樹。`);
      const test = clone(cur);
      applyInsert(test, sId, "tmp", nl, side);
      if (layout(test).maxD > MAXD) return fail(ins, `插入後樹會超過 ${MAXD + 1} 層，畫面放不下。`);
      player.load(insertFrames(cur, sId, nl, side));
    }
    ui.button(player, "插入右子", () => doInsert("R"));
    ui.button(player, "插入左子", () => doInsert("L"));
    const ex = (v, s) => () => { input.value = v; ins.value = s; doBuild(); };
    ui.button(player, "例：一般樹", ex("A B C D E F G # H", "B X"), "ghost");
    ui.button(player, "例：右歪斜", ex("A # B # # # C", "B X"), "ghost");
    ui.button(player, "例：單一節點", ex("A", "A X"), "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && doBuild());
    ins.addEventListener("keydown", (e) => e.key === "Enter" && doInsert("R"));

    readTree();
    const demo = buildFrames(base);
    demo[0].caption = iconHTML("play") + " 按播放看怎麼把 NULL 指標改成<b>中序引線</b>。建好後可以按「中序走訪」看 insucc 怎麼走，或在右邊輸入「s 新節點」示範插入。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  const EX = ["A", "B", "C", "D", "E", "F", "G", null, "H"];
  function threaded(slots) {
    const m = fromSlots(slots);
    m.head = { l: m.root, lt: false, r: HEAD, rt: false };
    const ids = inorderIds(m);
    ids.forEach((id, k) => {
      const v = m.nodes[id];
      if (v.l == null) { v.l = k ? ids[k - 1] : HEAD; v.lt = true; }
      if (v.r == null) { v.r = k + 1 < ids.length ? ids[k + 1] : HEAD; v.rt = true; }
    });
    return m;
  }

  figure("tbt-null-links", () => {
    const m = fromSlots(EX);
    const L = layout(m, { ox: -40 });
    const f = draw(m, L);
    f.nodes.forEach((n) => (n.y -= 80));   // 這張圖沒有 head，把上方空白收掉
    f.labels.push({ id: "t1", x: 470, y: 46, text: "8 個節點、16 個指標欄位", anchor: "start", cls: "strong" });
    f.labels.push({ id: "t2", x: 470, y: 72, text: "7 個指向子節點（實線）", anchor: "start" });
    f.labels.push({ id: "t3", x: 470, y: 98, text: "9 個是 NULL（虛線小圈）", anchor: "start", cls: "warn" });
    f.labels.push({ id: "t4", x: 470, y: 124, text: "NULL 數 = n + 1 = 9", anchor: "start" });
    return Object.assign(f, { width: 660, height: 276 });
  });

  figure("tbt-node-fields", () => {
    const names = ["leftThread", "leftChild", "data", "rightChild", "rightThread"];
    const notes = [["1：引線", "0：子節點"], ["左子節點", "或中序前驅"], ["資料", ""], ["右子節點", "或中序後繼"], ["1：引線", "0：子節點"]];
    const nodes = [], labels = [];
    names.forEach((t, i) => {
      const x = 80 + i * 124;
      nodes.push({ id: "f" + i, label: t, shape: "box", w: 116, h: 42, x, y: 50, state: i === 2 ? "default" : (i === 0 || i === 4 ? "active" : "compare") });
      notes[i].forEach((s, k) => s && labels.push({ id: `n${i}${k}`, x, y: 96 + k * 22, text: s }));
    });
    return { width: 660, height: 150, nodes, edges: [], labels };
  });

  figure("tbt-full", () => {
    const m = threaded(EX);
    const L = layout(m);
    const f = draw(m, L);
    f.labels.push({ id: "k1", x: 495, y: 156, text: "黃色虛線：左引線（中序前驅）", anchor: "start" });
    f.labels.push({ id: "k2", x: 495, y: 182, text: "粉紅虛線：右引線（中序後繼）", anchor: "start" });
    f.labels.push({ id: "k3", x: 495, y: 216, text: "中序：D H B E A F C G", anchor: "start", cls: "strong" });
    return Object.assign(f, { width: 700, height: 326 });
  });

  figure("tbt-insert-right", () => {
    const before = threaded(["A", "B", "C", "D", "E"]);
    const after = clone(before);
    // B 插入右子 X：X 接手 B 的右子樹 E，E 的左引線改指向 X
    after.nodes.x = { id: "x", label: "X", l: "n1", lt: true, r: "n4", rt: false };
    after.nodes.n1.r = "x";
    after.nodes.n4.l = "x";
    const o = { dx: 44, hg: 60 };
    const L1 = layout(before, o), L2 = layout(after, Object.assign({ ox: 350 }, o));
    const a = draw(before, L1, { prefix: "a", states: { n1: "active" } });
    const b = draw(after, L2, { prefix: "b", states: { n1: "active", x: "new", n4: "active" } });
    const labels = a.labels.concat(b.labels, [
      { id: "h1", x: 16, y: 326, text: "插入前：中序 D B E A C", anchor: "start", cls: "strong" },
      { id: "h2", x: 366, y: 326, text: "插入後：中序 D B X E A C", anchor: "start", cls: "strong" },
      { id: "h3", x: 366, y: 352, text: "改了 B.right、E.left；X 接手 E", anchor: "start" },
    ]);
    return { width: 720, height: 371, nodes: a.nodes.concat(b.nodes), edges: a.edges.concat(b.edges), pointers: [], labels };
  });
})();
