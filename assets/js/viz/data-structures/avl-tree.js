/* =====================================================================
   AVL Tree（AVL 樹）主題的視覺化
   - avl : insert（LL / RR / LR / RL）、delete（可能一路往上旋轉；L0 / R0）
   節點下方的數字是平衡因子 BF = 左子樹高 − 右子樹高（空樹高 0、葉子高 1）。
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // CODE 由 .work/gen_code.py 從 code/data-structures/avl-tree.c 抽出，不要手改
  // ==CODE-BEGIN==
  const CODE = {
    insert: [
      "Node *insert(Node *t, int key) {",
      "  if (t == NULL) {                             /* 找到空位：新節點一定是葉子 */",
      "    Node *n = malloc(sizeof(Node));",
      "    if (n == NULL) exit(1);",
      "    n->key = key;",
      "    n->height = 1;",
      "    n->left = n->right = NULL;",
      "    return n;",
      "  }",
      "  if (key < t->key) t->left = insert(t->left, key);",
      "  else if (key > t->key) t->right = insert(t->right, key);",
      "  else return t;                               /* 重複的 key 不插入 */",
      "  return rebalance(t);                         /* 遞迴返回時一路往上檢查 */",
      "}",
      "",
      "Node *rebalance(Node *t) {",
      "  updateHeight(t);",
      "  int bf = balanceFactor(t);",
      "  if (bf > 1) {                                /* 左邊太高 */",
      "    if (balanceFactor(t->left) < 0)            /* LR：先對左子左旋，變成 LL */",
      "      t->left = rotateLeft(t->left);",
      "    return rotateRight(t);                     /* LL：對 t 右旋 */",
      "  }",
      "  if (bf < -1) {                               /* 右邊太高 */",
      "    if (balanceFactor(t->right) > 0)           /* RL：先對右子右旋，變成 RR */",
      "      t->right = rotateRight(t->right);",
      "    return rotateLeft(t);                      /* RR：對 t 左旋 */",
      "  }",
      "  return t;                                    /* |BF| <= 1，不用動 */",
      "}",
      "",
      "Node *rotateRight(Node *a) {      /* 左子 b 轉上來（LL 用） */",
      "  Node *b = a->left;",
      "  a->left = b->right;             /* b 的右子樹改掛到 a 的左邊 */",
      "  b->right = a;                   /* a 變成 b 的右子 */",
      "  updateHeight(a);                /* 先更新變低的 a，再更新 b */",
      "  updateHeight(b);",
      "  return b;                       /* b 是這棵子樹的新根 */",
      "}",
      "",
      "Node *rotateLeft(Node *a) {       /* 右子 b 轉上來（RR 用） */",
      "  Node *b = a->right;",
      "  a->right = b->left;             /* b 的左子樹改掛到 a 的右邊 */",
      "  b->left = a;                    /* a 變成 b 的左子 */",
      "  updateHeight(a);",
      "  updateHeight(b);",
      "  return b;",
      "}",
    ],
    deletePred: [
      "Node *deleteNode(Node *t, int key) {",
      "  if (t == NULL) return NULL;                  /* 找不到，什麼都不做 */",
      "  if (key < t->key) t->left = deleteNode(t->left, key);",
      "  else if (key > t->key) t->right = deleteNode(t->right, key);",
      "  else if (t->left != NULL && t->right != NULL) {",
      "    Node *s = t->left;                         /* 左子樹最大（中序前驅） */",
      "    while (s->right != NULL) s = s->right;",
      "    t->key = s->key;                           /* 複製前驅的值 */",
      "    t->left = deleteNode(t->left, s->key);     /* 再到左子樹刪掉前驅 */",
      "  } else {",
      "    Node *child = t->left != NULL ? t->left : t->right;",
      "    free(t);                                   /* 最多一個子節點：子節點頂上來 */",
      "    return child;",
      "  }",
      "  return rebalance(t);                         /* 返回途中每一層都要檢查 */",
      "}",
      "",
      "Node *rebalance(Node *t) {",
      "  updateHeight(t);",
      "  int bf = balanceFactor(t);",
      "  if (bf > 1) {                                /* 左邊太高 */",
      "    if (balanceFactor(t->left) < 0)            /* LR：先對左子左旋，變成 LL */",
      "      t->left = rotateLeft(t->left);",
      "    return rotateRight(t);                     /* LL：對 t 右旋 */",
      "  }",
      "  if (bf < -1) {                               /* 右邊太高 */",
      "    if (balanceFactor(t->right) > 0)           /* RL：先對右子右旋，變成 RR */",
      "      t->right = rotateRight(t->right);",
      "    return rotateLeft(t);                      /* RR：對 t 左旋 */",
      "  }",
      "  return t;                                    /* |BF| <= 1，不用動 */",
      "}",
      "",
      "Node *rotateRight(Node *a) {      /* 左子 b 轉上來（LL 用） */",
      "  Node *b = a->left;",
      "  a->left = b->right;             /* b 的右子樹改掛到 a 的左邊 */",
      "  b->right = a;                   /* a 變成 b 的右子 */",
      "  updateHeight(a);                /* 先更新變低的 a，再更新 b */",
      "  updateHeight(b);",
      "  return b;                       /* b 是這棵子樹的新根 */",
      "}",
      "",
      "Node *rotateLeft(Node *a) {       /* 右子 b 轉上來（RR 用） */",
      "  Node *b = a->right;",
      "  a->right = b->left;             /* b 的左子樹改掛到 a 的右邊 */",
      "  b->left = a;                    /* a 變成 b 的左子 */",
      "  updateHeight(a);",
      "  updateHeight(b);",
      "  return b;",
      "}",
    ],
    deleteSucc: [
      "Node *deleteSucc(Node *t, int key) {",
      "  if (t == NULL) return NULL;",
      "  if (key < t->key) t->left = deleteSucc(t->left, key);",
      "  else if (key > t->key) t->right = deleteSucc(t->right, key);",
      "  else if (t->left != NULL && t->right != NULL) {",
      "    Node *s = t->right;                        /* 右子樹最小（中序後繼） */",
      "    while (s->left != NULL) s = s->left;",
      "    t->key = s->key;                           /* 複製後繼的值 */",
      "    t->right = deleteSucc(t->right, s->key);   /* 再到右子樹刪掉後繼 */",
      "  } else {",
      "    Node *child = t->left != NULL ? t->left : t->right;",
      "    free(t);",
      "    return child;",
      "  }",
      "  return rebalance(t);",
      "}",
      "",
      "Node *rebalance(Node *t) {",
      "  updateHeight(t);",
      "  int bf = balanceFactor(t);",
      "  if (bf > 1) {                                /* 左邊太高 */",
      "    if (balanceFactor(t->left) < 0)            /* LR：先對左子左旋，變成 LL */",
      "      t->left = rotateLeft(t->left);",
      "    return rotateRight(t);                     /* LL：對 t 右旋 */",
      "  }",
      "  if (bf < -1) {                               /* 右邊太高 */",
      "    if (balanceFactor(t->right) > 0)           /* RL：先對右子右旋，變成 RR */",
      "      t->right = rotateRight(t->right);",
      "    return rotateLeft(t);                      /* RR：對 t 左旋 */",
      "  }",
      "  return t;                                    /* |BF| <= 1，不用動 */",
      "}",
      "",
      "Node *rotateRight(Node *a) {      /* 左子 b 轉上來（LL 用） */",
      "  Node *b = a->left;",
      "  a->left = b->right;             /* b 的右子樹改掛到 a 的左邊 */",
      "  b->right = a;                   /* a 變成 b 的右子 */",
      "  updateHeight(a);                /* 先更新變低的 a，再更新 b */",
      "  updateHeight(b);",
      "  return b;                       /* b 是這棵子樹的新根 */",
      "}",
      "",
      "Node *rotateLeft(Node *a) {       /* 右子 b 轉上來（RR 用） */",
      "  Node *b = a->right;",
      "  a->right = b->left;             /* b 的左子樹改掛到 a 的右邊 */",
      "  b->left = a;                    /* a 變成 b 的左子 */",
      "  updateHeight(a);",
      "  updateHeight(b);",
      "  return b;",
      "}",
    ],
  };
  // ==CODE-END==

  const fmtBF = (b) => (b > 0 ? "+" + b : b < 0 ? "−" + -b : "0");

  register("avl", function (root) {
    const W = 700, H = 470, MAX_N = 20, TOP = 84, DY = 60;
    const player = new Player(root, {
      title: "AVL Tree AVL 樹",
      width: W, height: H, code: CODE.insert, wide: true,
      legend: [["compare", "正在檢查的節點"], ["active", "失衡節點（|BF| = 2）"], ["visited", "走過的路徑"], ["new", "新插入"], ["removed", "將被刪除"], ["found", "旋轉後的新子樹根 / 完成"]],
    });
    let cur = CODE.insert;
    function useCode(name) { cur = CODE[name]; player.setCode(cur); }
    // 行號用內容找；from：從哪一行（函式開頭）之後開始找，用來分辨兩個旋轉函式裡相同的行
    const ln = (s, from) => {
      const start = from ? cur.findIndex((l) => l.includes(from)) : 0;
      return cur.findIndex((l, i) => i >= start && l.includes(s)) + 1;
    };
    const RB = "Node *rotateRight(Node *a)", LB = "Node *rotateLeft(Node *a)";

    // ---------- 模型：T[id] = { id, v, l, r, p } ----------
    let T = {}, rootId = null, uid = 0;
    const N = (id) => (id === null ? null : T[id]);
    const ht = (id) => (id === null ? 0 : 1 + Math.max(ht(T[id].l), ht(T[id].r)));
    const bf = (id) => ht(T[id].l) - ht(T[id].r);
    const name = (id) => (id === null ? "空" : String(T[id].v));
    const size = () => Object.keys(T).length;
    function minNodes(h) { let a = 0, b = 1; if (h <= 0) return 0; for (let i = 2; i <= h; i++) [a, b] = [b, a + b + 1]; return b; }

    function setChild(parId, oldId, newId) {
      if (parId === null) rootId = newId;
      else if (T[parId].l === oldId) T[parId].l = newId;
      else T[parId].r = newId;
      if (newId !== null) T[newId].p = parId;
    }
    function rotR(aId) { const a = T[aId], bId = a.l, b = T[bId]; a.l = b.r; if (b.r !== null) T[b.r].p = aId; setChild(a.p, aId, bId); b.r = aId; a.p = bId; return bId; }
    function rotL(aId) { const a = T[aId], bId = a.r, b = T[bId]; a.r = b.l; if (b.l !== null) T[b.l].p = aId; setChild(a.p, aId, bId); b.l = aId; a.p = bId; return bId; }
    function plant(list) { // 照 BST 規則放進去，不做平衡（建立指定的樹）
      T = {}; rootId = null;
      list.forEach((v) => {
        const id = "k" + uid++;
        T[id] = { id, v, l: null, r: null, p: null };
        if (rootId === null) { rootId = id; return; }
        let x = T[rootId];
        for (;;) {
          const k = v < x.v ? "l" : "r";
          if (x[k] === null) { x[k] = id; T[id].p = x.id; return; }
          x = T[x[k]];
        }
      });
    }
    function find(v) { let x = N(rootId); while (x && x.v !== v) x = N(v < x.v ? x.l : x.r); return x ? x.id : null; }
    function depthOf(v) { let x = N(rootId), d = 0; while (x) { x = N(v < x.v ? x.l : x.r); d++; } return d; }

    // ---------- 繪製 ----------
    function layout() {
      const order = [];
      (function walk(id, d) { if (id === null) return; walk(T[id].l, d + 1); order.push([id, d]); walk(T[id].r, d + 1); })(rootId, 0);
      const n = order.length, step = Math.min(64, (W - 60) / Math.max(n, 1));
      const pos = {};
      order.forEach(([id, d], i) => (pos[id] = { x: W / 2 + (i - (n - 1) / 2) * step, y: TOP + d * DY }));
      return pos;
    }
    const info = () => {
      if (rootId === null) return "空樹";
      const h = ht(rootId), bad = Object.keys(T).some((id) => Math.abs(bf(id)) > 1);
      return bad ? `n = ${size()}，樹高 h = ${h}（還有節點失衡）` : `n = ${size()}，樹高 h = ${h}（高度 ${h} 最少要 N(${h}) = ${minNodes(h)} 個點）`;
    };
    function frame(caption, line, opt = {}) {
      const pos = layout(), st = opt.st || {};
      const nodes = Object.values(T).map((n) => {
        const b = bf(n.id);
        return { id: n.id, label: n.v, x: pos[n.id].x, y: pos[n.id].y, r: 20, state: st[n.id] || (Math.abs(b) > 1 && opt.showBad ? "active" : "default"), sub: fmtBF(b) };
      });
      const edges = [];
      Object.values(T).forEach((n) => ["l", "r"].forEach((k) => n[k] && edges.push({ from: n.id, to: n[k], state: (opt.est || {})[n[k]] || "default" })));
      const labels = [{ id: "info", x: W - 14, y: H - 16, text: opt.info === false ? "" : info(), anchor: "end", cls: "strong" },
        { id: "hint", x: 14, y: H - 16, text: "節點下方數字 = BF（左高 − 右高）", anchor: "start" }];
      if (rootId === null) labels.push({ id: "empty", x: W / 2, y: 170, text: "（空樹 root = NULL）" });
      const byT = {};
      (opt.ptr || []).forEach(([label, target]) => { if (target !== null && target !== undefined && T[target]) (byT[target] = byT[target] || []).push(label); });
      const pointers = Object.entries(byT).map(([target, ls]) => ({ id: "p-" + ls.join("-"), label: ls.join(", "), target, dir: "up", state: "active" }));
      if (rootId !== null && !byT[rootId]) pointers.push({ id: "root", label: "root", target: rootId, dir: "left", state: "default" });
      return { nodes, edges, pointers, labels, caption, line };
    }

    // ---------- 共用：回到某個節點時的 rebalance ----------
    // mode："insert" 或 "delete"；preH：操作前各節點子樹高度（用來說明旋轉後高度有沒有變）
    // 回傳這棵子樹（可能換了）新的根 id
    function rebalance(r, t, ctx) {
      const hl = ht(T[t].l), hr = ht(T[t].r), b = hl - hr, quick = ctx.quick;
      if (Math.abs(b) <= 1) {
        if (!quick) r.push(frame(`回到 <b>${name(t)}</b>：更新高度 = max(${hl}, ${hr}) + 1 = ${Math.max(hl, hr) + 1}，BF = ${hl} − ${hr} = ${fmtBF(b)}，|BF| ≤ 1，不用動。`, ln("return t;", "Node *rebalance"), { st: Object.assign({}, ctx.path, { [t]: "compare" }), est: ctx.path, ptr: [["t", t]] }));
        return t;
      }
      const left = b > 0, X = left ? "L" : "R";
      const c = left ? T[t].l : T[t].r, bc = bf(c);
      const oldH = ctx.preH[t];
      const first = ctx.mode === "insert" ? "這是新節點往上遇到的<b>第一個（最近的）失衡祖先</b>，只要在這裡修。" : "要在這裡修。";
      r.push(frame(`回到 <b>${name(t)}</b>：左高 ${hl}、右高 ${hr}，BF = ${fmtBF(b)} → <b>失衡</b>（${left ? "左" : "右"}邊太高）。${first}`, ln(left ? "if (bf > 1)" : "if (bf < -1)", "Node *rebalance"), { st: Object.assign({}, ctx.path, { [t]: "active" }), est: ctx.path, ptr: [["t", t]] }));
      const inner = left ? bc < 0 : bc > 0;
      let type;
      if (inner) type = left ? "LR" : "RL";
      else if (bc === 0) type = X + "0";
      else type = X + X;
      const why = inner
        ? `${left ? "左" : "右"}子 ${name(c)} 的 BF = ${fmtBF(bc)}，偏向${left ? "右" : "左"}邊（和 ${name(t)} 偏的方向相反，是<b>折線</b>）→ <b>${type} 型</b>，要雙旋轉：先轉 ${name(c)}，再轉 ${name(t)}。`
        : bc === 0
          ? `${left ? "左" : "右"}子 ${name(c)} 的 BF = 0（兩邊一樣高，只有刪除才會出現）→ 當成 ${X}${X} 處理，做<b>單旋轉</b>（${type} 型）。轉完 ${name(c)} 的 BF 會變 ${left ? "−1" : "+1"}，子樹高度不變。`
          : `${left ? "左" : "右"}子 ${name(c)} 的 BF = ${fmtBF(bc)}，和 ${name(t)} 偏同一邊（<b>直線</b>）→ <b>${type} 型</b>，對 ${name(t)} 做一次${left ? "右" : "左"}旋。`;
      const lineType = inner ? ln(left ? "LR：先對左子左旋" : "RL：先對右子右旋", "Node *rebalance") : ln(left ? "return rotateRight(t);" : "return rotateLeft(t);", "Node *rebalance");
      r.push(frame(why, lineType, { st: Object.assign({}, ctx.path, { [t]: "active", [c]: "compare" }), est: ctx.path, ptr: [["t", t]] }));
      ctx.rot.push(type + "@" + name(t));
      if (inner) {
        const g = left ? T[c].r : T[c].l;
        if (left) rotL(c); else rotR(c);
        r.push(frame(`第一步：對 ${name(c)} ${left ? "左" : "右"}旋，${name(g)} 轉上來。現在 ${name(t)} → ${name(g)} → ${name(c)} 是一直線，變成 ${X}${X} 型。`, left ? [ln("a->right = b->left;", LB), ln("b->left = a;", LB)] : [ln("a->left = b->right;", RB), ln("b->right = a;", RB)], { st: Object.assign({}, ctx.path, { [t]: "active", [g]: "compare", [c]: "compare" }), est: ctx.path, ptr: [["t", t]] }));
      }
      const nr = left ? rotR(t) : rotL(t);
      const nh = ht(nr);
      let tail;
      if (ctx.mode === "insert") tail = `子樹高度 = ${nh}，和插入前一樣，<b>上面的祖先不會再失衡</b>，插入最多就這一次（單或雙）旋轉。`;
      else if (nh < oldH) tail = `子樹高度從 ${oldH} 變成 ${nh}，<b>少了 1</b>，上面的祖先可能跟著失衡，要繼續往上檢查。`;
      else tail = `子樹高度維持 ${nh}，和刪除前一樣，上面的祖先不會再因此失衡。`;
      r.push(frame(`${inner ? "第二步：" : ""}對 ${name(t)} ${left ? "右" : "左"}旋，<b>${name(nr)}</b> 成為這棵子樹的新根，${name(t)} 降為它的${left ? "右" : "左"}子；中序順序不變。${tail}`, left ? [ln("b->right = a;", RB), ln("return b;", RB)] : [ln("b->left = a;", LB), ln("return b;", LB)], { st: Object.assign({}, ctx.path, { [nr]: "found" }), est: ctx.path, ptr: [["新根", nr]] }));
      return nr;
    }
    function heightsNow() { const m = {}; Object.keys(T).forEach((id) => (m[id] = ht(id))); return m; }

    // ---------- insert ----------
    function insertOne(r, v, quick) {
      const ctx = { mode: "insert", quick, path: {}, preH: heightsNow(), rot: [] };
      const stack = [];
      let t = rootId, par = null;
      while (t !== null) {
        if (v === T[t].v) {
          r.push(frame(`<b>${v}</b> 已經在樹中，AVL 和 BST 一樣不收重複的 key，不插入。`, ln("else return t;", "Node *insert("), { st: { [t]: "found" } }));
          return null;
        }
        const go = v < T[t].v ? "l" : "r";
        if (!quick) r.push(frame(`${v} ${go === "l" ? "<" : ">"} ${T[t].v}，往${go === "l" ? "左" : "右"}子樹遞迴。`, ln(go === "l" ? "if (key < t->key) t->left = insert" : "else if (key > t->key) t->right = insert"), { st: Object.assign({}, ctx.path, { [t]: "compare" }), est: ctx.path, ptr: [["t", t]] }));
        ctx.path[t] = "visited"; stack.push(t); par = t; t = T[t][go];
      }
      const id = "k" + uid++;
      T[id] = { id, v, l: null, r: null, p: par };
      if (par === null) rootId = id; else if (v < T[par].v) T[par].l = id; else T[par].r = id;
      const where = par === null ? "成為根" : `成為 ${name(par)} 的${v < T[par].v ? "左" : "右"}子`;
      const bad = stack.slice().reverse().find((a) => Math.abs(bf(a)) > 1);
      r.push(frame(`走到空位，<b>${v}</b> ${where}（新節點一定是葉子，高度 1、BF 0）。${bad ? `注意路徑上 ${name(bad)} 的 BF 已經變成 ${fmtBF(bf(bad))}。` : ""}接著遞迴一層一層返回，每一層都呼叫 rebalance。`, [ln("n->height = 1;"), ln("return n;")], { st: Object.assign({}, ctx.path, { [id]: "new" }), est: ctx.path, ptr: [["n", id]] }));
      // 返回：由下往上
      while (stack.length) {
        const a = stack.pop();
        delete ctx.path[a];
        if (quick) {
          if (Math.abs(bf(a)) > 1) {
            ctx.quick = false;
            rebalance(r, a, ctx);
            ctx.quick = true;
          }
          continue;
        }
        rebalance(r, a, ctx);
      }
      return ctx;
    }

    function doInsert(list) {
      useCode("insert");
      const r = new Recorder();
      const quick = list.length > 1;
      if (quick) r.push(frame(`依序插入 ${list.join(", ")}。多筆插入時省略往下比較的步驟，只停在「插入後」和「旋轉」的畫面。`, null));
      const rots = [];
      let stopped = null;
      for (const v of list) {
        if (find(v) === null && size() >= MAX_N) { stopped = v; r.push(frame(`樹裡已經有 ${MAX_N} 個節點，畫面放不下，<b>${v}</b> 之後的插入不做。可以先清空或刪掉一些節點。`, null)); break; }
        if (!quick) r.push(frame(`insert(${v})：先像 BST 一樣從根往下找空位。`, ln("Node *insert(Node *t, int key)"), { ptr: rootId ? [["t", rootId]] : [] }));
        const c = insertOne(r, v, quick);
        if (!c) continue;
        rots.push(...c.rot);
        if (!quick) r.push(frame(`insert(${v}) 完成：${c.rot.length ? `做了 <b>${c.rot[0].split("@")[0]}</b> 旋轉（失衡節點 ${c.rot[0].split("@")[1]}）` : "一路上 |BF| 都 ≤ 1，不用旋轉"}。每個節點的 BF 都在 −1～+1。`, null, { st: { [find(v)]: "found" } }));
      }
      if (quick) r.push(frame(`${stopped === null ? "全部插入完成" : `插入到 ${stopped} 之前就停止（最多 ${MAX_N} 個節點）`}。旋轉：${rots.length ? rots.map((s) => s.replace("@", " 在 ")).join("、") : "沒有"}。`, null));
      return r.frames;
    }

    // ---------- delete ----------
    let usePred = true; // 預設：兩個子節點時用左子樹最大（中序前驅）
    function deleteOne(r, v) {
      const code = usePred ? "deletePred" : "deleteSucc";
      useCode(code);
      const fn = usePred ? "Node *deleteNode(" : "Node *deleteSucc(";
      const ctx = { mode: "delete", quick: false, path: {}, preH: heightsNow(), rot: [] };
      r.push(frame(`delete(${v})：先往下找 ${v}。`, ln(fn), { ptr: rootId ? [["t", rootId]] : [] }));
      const stack = [];
      let t = rootId, key = v;
      for (;;) {
        if (t === null) {
          r.push(frame(`走到空指標，樹中沒有 <b>${esc(String(key))}</b>，不用刪除。`, ln("if (t == NULL) return NULL;"), { st: ctx.path, est: ctx.path }));
          return false;
        }
        if (key !== T[t].v) {
          const go = key < T[t].v ? "l" : "r";
          r.push(frame(`${key} ${go === "l" ? "<" : ">"} ${T[t].v}，往${go === "l" ? "左" : "右"}子樹遞迴。`, ln(go === "l" ? "if (key < t->key)" : "else if (key > t->key)", fn), { st: Object.assign({}, ctx.path, { [t]: "compare" }), est: ctx.path, ptr: [["t", t]] }));
          ctx.path[t] = "visited"; stack.push(t); t = T[t][go];
          continue;
        }
        if (T[t].l !== null && T[t].r !== null) {
          const a = usePred ? "l" : "r", b = usePred ? "r" : "l";
          let s = T[t][a];
          while (T[s][b] !== null) s = T[s][b];
          r.push(frame(`找到 ${key}，它有兩個子節點 → 找<b>${usePred ? "左子樹最大（中序前驅）" : "右子樹最小（中序後繼）"}</b>：${name(s)}。`, ln(usePred ? "while (s->right != NULL) s = s->right;" : "while (s->left != NULL) s = s->left;"), { st: Object.assign({}, ctx.path, { [t]: "compare", [s]: "removed" }), est: ctx.path, ptr: [["t", t], ["s", s]] }));
          T[t].v = T[s].v;
          r.push(frame(`把 ${name(s)} 複製到 t，問題變成「到${usePred ? "左" : "右"}子樹刪掉 ${name(s)}」，它最多只有一個子節點。`, [ln(usePred ? "複製前驅的值" : "複製後繼的值"), ln(usePred ? "t->left = deleteNode(t->left, s->key);" : "t->right = deleteSucc(t->right, s->key);")], { st: Object.assign({}, ctx.path, { [t]: "found", [s]: "removed" }), est: ctx.path, ptr: [["t", t], ["s", s]] }));
          ctx.path[t] = "visited"; stack.push(t);
          key = T[s].v; t = T[t][a];
          while (t !== s) { ctx.path[t] = "visited"; stack.push(t); t = T[t][b]; }
          continue;
        }
        const child = T[t].l !== null ? T[t].l : T[t].r;
        r.push(frame(`要刪的節點 ${name(t)} ${child === null ? "是葉子，直接拿掉" : `只有一個子節點 ${name(child)}，讓它頂上來`}。`, ln("Node *child = t->left != NULL ? t->left : t->right;", fn), { st: Object.assign({}, ctx.path, { [t]: "removed" }), est: Object.assign({}, ctx.path, { [t]: "removed" }), ptr: [["t", t]] }));
        setChild(T[t].p, t, child); delete T[t];
        const bad = stack.slice().reverse().find((a) => Math.abs(bf(a)) > 1);
        r.push(frame(`拿掉後，路徑上的節點高度可能變小。${bad ? `${name(bad)} 的 BF 變成 ${fmtBF(bf(bad))}。` : ""}遞迴往上返回，每一層呼叫 rebalance。`, ln("return child;", fn), { st: Object.assign({}, ctx.path, child ? { [child]: "compare" } : {}), est: ctx.path }));
        break;
      }
      while (stack.length) {
        const a = stack.pop();
        delete ctx.path[a];
        rebalance(r, a, ctx);
      }
      r.push(frame(`delete(${v}) 完成：${ctx.rot.length ? `旋轉 ${ctx.rot.length} 處（${ctx.rot.map((s) => s.replace("@", " 在 ")).join("、")}）。刪除和插入不同，可能每一層都要修` : "一路上 |BF| 都 ≤ 1，不用旋轉"}。`, null));
      return true;
    }
    function doDelete(list) {
      const r = new Recorder();
      list.forEach((v) => deleteOne(r, v));
      useCode(usePred ? "deletePred" : "deleteSucc");
      return r.frames;
    }

    // ---------- 控制列 ----------
    const input = ui.input(player, { placeholder: "key 或 5,2,7", value: "25", width: 110 });
    function parse() {
      const parts = input.value.split(/[,，\s]+/).filter((s) => s !== "");
      const nums = parts.map((s) => (/^-?\d+$/.test(s) ? Number(s) : NaN));
      const bad = !parts.length || nums.some((v) => !Number.isInteger(v) || v < 0 || v > 999) || parts.length > 12;
      if (bad) {
        input.classList.add("is-error");
        setTimeout(() => input.classList.remove("is-error"), 700);
        const why = !parts.length ? "請先輸入 key" : parts.length > 12 ? "一次最多 12 個 key" : "key 要是 0～999 的整數，多個 key 用逗號隔開";
        player.load([frame(`${iconHTML("alert")} ${esc(why)}（目前輸入：「${esc(input.value)}」）。`, null)], { autoplay: false });
        return null;
      }
      return nums;
    }
    ui.button(player, "insert", () => { const v = parse(); if (v) player.load(doInsert(v)); });
    ui.button(player, "delete", () => { const v = parse(); if (v) player.load(doDelete(v)); });
    const modeBtn = ui.button(player, "", () => {
      usePred = !usePred;
      modeBtn.textContent = usePred ? "刪除用：左子樹最大" : "刪除用：右子樹最小";
      useCode(usePred ? "deletePred" : "deleteSucc");
      player.load([frame(`兩個子節點的刪除改用<b>${usePred ? "左子樹最大（中序前驅）" : "右子樹最小（中序後繼）"}</b>。替代者不同，被拿掉的位置就不同，要修的節點和結果可能也不一樣。`, null)], { autoplay: false });
    }, "ghost");
    modeBtn.textContent = "刪除用：左子樹最大";
    modeBtn.title = "切換兩個子節點時的替代者：左子樹最大（預設）或右子樹最小";

    function example(tree, kind, vals, intro) {
      plant(tree);
      input.value = vals.join(",");
      if (kind === "delete" && !usePred) modeBtn.click();
      const f = kind === "insert" ? doInsert(vals) : doDelete(vals);
      f[0].caption = intro + "<br>" + f[0].caption;
      player.load(f, { autoplay: false });
    }
    const FIB5 = [8, 5, 11, 3, 7, 10, 12, 2, 4, 6, 9, 1];
    ui.button(player, "例：依序插入 1～7", () => example([], "insert", [1, 2, 3, 4, 5, 6, 7], "遞增序列在一般 BST 會退化成鏈；AVL 連續做 RR 旋轉，最後是一棵完美平衡的樹。"), "ghost");
    ui.button(player, "例：LR（插入 25）", () => example([50, 20, 80, 10, 30], "insert", [25], "插入 25 後 50 的 BF = +2，而左子 20 偏右（BF = −1）：LR 型，雙旋轉。"), "ghost");
    ui.button(player, "例：RL（插入 75）", () => example([50, 20, 80, 70, 90], "insert", [75], "插入 75 後 50 的 BF = −2，而右子 80 偏左（BF = +1）：RL 型，雙旋轉。"), "ghost");
    ui.button(player, "例：四種都有", () => example([], "insert", [40, 20, 10, 30, 35, 50, 45], "依序插入 40, 20, 10, 30, 35, 50, 45，會依序遇到 LL、LR、RR、RL。"), "ghost");
    ui.button(player, "例：刪除一路旋轉", () => example(FIB5, "delete", [12], "這是高度 5、節點最少（12 個）的 AVL 樹，每個非葉節點都是左邊高 1。刪掉 12 後，11 和 8 兩層都要旋轉。"), "ghost");
    ui.button(player, "例：刪除 L0", () => example([20, 10, 30, 5, 15], "delete", [30], "刪掉 30 後 20 失衡，而左子 10 的 BF = 0：這種情況只會在刪除出現，用單旋轉。"), "ghost");
    ui.button(player, "隨機建樹", () => {
      const vals = new Set();
      while (vals.size < 12) vals.add(Math.floor(Math.random() * 90) + 10);
      plant([]);
      useCode("insert");
      const r = new Recorder();
      [...vals].forEach((v) => insertOne(r, v, true));
      player.load([frame(`依序插入 ${[...vals].join(", ")} 建出一棵 AVL 樹。輸入 key 試試 insert 或 delete。`, null)], { autoplay: false });
    }, "ghost");
    ui.button(player, "清空", () => { plant([]); useCode("insert"); player.load([frame("樹已清空。輸入一個或多個 key（用逗號隔開）後按 insert。", null)], { autoplay: false }); }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && player.toolbar.querySelector(".vop").click());

    // 初始示範：LR 型插入
    plant([50, 20, 80, 10, 30]);
    const demo = doInsert([25]);
    demo[0].caption = iconHTML("play") + " 按播放看 <b>insert(25)</b>：插入後往上找第一個失衡的祖先 50，判斷是 LR 型，做雙旋轉。之後可以輸入 key（或 5,2,7 這樣的序列）試 insert、delete，或按下面的例子。";
    player.load(demo, { autoplay: false });

    // 測試用掛勾（只在 node 測試環境存在 window.__avlTest 時使用）
    if (window.__avlTest) window.__avlTest.push({ plant, doInsert, doDelete, setPred: (b) => (usePred = b), dump: () => { const s = (id) => (id === null ? "-" : !T[id].l && !T[id].r ? String(T[id].v) : `${T[id].v}(${s(T[id].l)}, ${s(T[id].r)})`); return s(rootId); } });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const nd = (id, label, x, y, state, sub) => ({ id, label, x, y, r: 20, state: state || "default", sub: sub || "" });
  const box = (id, label, x, y, state, sub) => ({ id, label, x, y, shape: "box", w: 40, h: 28, state: state || "muted", sub: sub || "" });
  const ed = (from, to, state) => ({ from, to, state: state || "default" });

  // 圖 1：合法與不合法的 AVL 樹，節點下方是 BF
  figure("avl-bf", () => ({
    width: 660, height: 290,
    nodes: [
      nd("a1", 30, 160, 50, "default", "+1"), nd("a2", 20, 90, 115, "default", "+1"), nd("a3", 40, 230, 115, "default", "0"),
      nd("a4", 10, 45, 180, "default", "0"), nd("a5", 35, 195, 180, "default", "0"), nd("a6", 50, 265, 180, "default", "0"),
      nd("b1", 30, 500, 50, "removed", "+2"), nd("b2", 20, 430, 115, "default", "+1"), nd("b3", 40, 570, 115, "default", "0"),
      nd("b4", 10, 385, 180, "default", "+1"), nd("b5", 25, 475, 180, "default", "0"), nd("b6", 5, 345, 245, "default", "0"),
    ],
    edges: [ed("a1", "a2"), ed("a1", "a3"), ed("a2", "a4"), ed("a3", "a5"), ed("a3", "a6"),
      ed("b1", "b2"), ed("b1", "b3"), ed("b2", "b4"), ed("b2", "b5"), ed("b4", "b6")],
    labels: [
      { id: "t1", x: 160, y: 262, text: "(a) 是 AVL：每個 |BF| ≤ 1", cls: "strong" },
      { id: "t2", x: 540, y: 220, text: "(b) 不是 AVL", cls: "strong" },
      { id: "t3", x: 540, y: 248, text: "30：左高 3、右高 1，BF = +2", anchor: "middle" },
    ],
  }));

  // 圖 2：最少節點的 AVL 樹（高度 1～4），N = 1, 2, 4, 7
  figure("avl-min-trees", () => {
    const nodes = [], edges = [];
    function grow(h, x, y, gap, pre) { // 左邊高 h-1、右邊高 h-2
      if (h <= 0) return null;
      const id = pre + "_" + nodes.length;
      nodes.push(nd(id, "", x, y));
      const l = grow(h - 1, x - gap, y + 52, gap / 2, pre);
      const r = grow(h - 2, x + gap, y + 52, gap / 2, pre);
      if (l) edges.push(ed(id, l));
      if (r) edges.push(ed(id, r));
      return id;
    }
    [[1, 60], [2, 185], [3, 330], [4, 540]].forEach(([h, x]) => grow(h, x, 40, h === 4 ? 70 : 34, "h" + h));
    nodes.forEach((n) => { n.r = 13; });
    const lab = [[60, "1", "N = 1"], [170, "2", "N = 2"], [330, "3", "N = 4"], [540, "4", "N = 7 = 4 + 2 + 1"]];
    return {
      width: 660, height: 300, nodes, edges,
      labels: lab.flatMap(([x, h, t]) => [
        { id: "h" + h, x, y: 232, text: "h = " + h, cls: "strong" },
        { id: "n" + h, x, y: 254, text: t },
      ]).concat([
        { id: "l5", x: 330, y: 284, text: "根 + 一棵高 h−1 的最少樹 + 一棵高 h−2 的最少樹", anchor: "middle" },
      ]),
    };
  });

  // 圖 3：LL 單旋轉（高度標在子樹下方）
  figure("avl-single", () => ({
    width: 660, height: 270,
    nodes: [
      nd("A", "A", 150, 45, "active", "+2"), nd("B", "B", 90, 110, "compare", "+1"), box("g", "T3", 210, 110, "muted", "h"),
      box("a", "T1", 45, 180, "muted", "h+1"), box("b", "T2", 135, 180, "found", "h"),
      nd("B2", "B", 500, 60, "found", "0"), box("a2", "T1", 430, 130, "muted", "h+1"), nd("A2", "A", 570, 130, "default", "0"),
      box("b2", "T2", 530, 200, "found", "h"), box("g2", "T3", 610, 200, "muted", "h"),
    ],
    edges: [ed("A", "B"), ed("A", "g"), ed("B", "a"), ed("B", "b", "found"), ed("B2", "a2"), ed("B2", "A2"), ed("A2", "b2", "found"), ed("A2", "g2")],
    labels: [
      { id: "r1", x: 320, y: 100, text: "對 A 右旋 →", cls: "strong" },
      { id: "c1", x: 130, y: 250, text: "LL：失衡 A，左子 B 偏左", anchor: "middle" },
      { id: "c2", x: 520, y: 250, text: "B 成為新根，高度回到 h+2", anchor: "middle" },
    ],
  }));

  // 圖 4：LR 雙旋轉
  figure("avl-double", () => ({
    width: 660, height: 320,
    nodes: [
      nd("A", "A", 120, 45, "active", "+2"), nd("B", "B", 60, 110, "compare", "−1"), box("d", "T4", 180, 110, "muted", "h"),
      box("a", "T1", 25, 180, "muted", "h"), nd("C", "C", 100, 180, "compare", "±1"),
      box("b", "T2", 70, 245, "muted", "h/h−1"), box("c", "T3", 135, 245, "muted", "h−1/h"),
      nd("C2", "C", 500, 60, "found", "0"), nd("B2", "B", 420, 130, "default", ""), nd("A2", "A", 580, 130, "default", ""),
      box("a2", "T1", 385, 200, "muted", "h"), box("b2", "T2", 455, 200, "muted", ""), box("c2", "T3", 545, 200, "muted", ""), box("d2", "T4", 615, 200, "muted", "h"),
    ],
    edges: [ed("A", "B"), ed("A", "d"), ed("B", "a"), ed("B", "C"), ed("C", "b"), ed("C", "c"),
      ed("C2", "B2"), ed("C2", "A2"), ed("B2", "a2"), ed("B2", "b2"), ed("A2", "c2"), ed("A2", "d2")],
    labels: [
      { id: "r1", x: 290, y: 85, text: "先左旋 B、", cls: "strong" },
      { id: "r2", x: 290, y: 110, text: "再右旋 A →", cls: "strong" },
      { id: "c1", x: 110, y: 306, text: "LR：失衡 A，左子 B 偏右", anchor: "middle" },
      { id: "c2", x: 500, y: 282, text: "孫子 C 直接升兩層當新根", anchor: "middle" },
      { id: "c3", x: 500, y: 306, text: "T2 給 B 當右子、T3 給 A 當左子", anchor: "middle" },
    ],
  }));
})();
