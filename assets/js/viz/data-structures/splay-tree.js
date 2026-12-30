/* =====================================================================
   Splay Tree（伸展樹）主題的視覺化
   - splay : search / insert / delete（bottom-up splay：zig、zig-zig、zig-zag）
             可切換「單純 rotate-to-root」對照；delete 可切換兩種寫法
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // CODE 由 .work/gen_code.py 從 code/data-structures/splay-tree.c 抽出，不要手改
  // ==CODE-BEGIN==
  const CODE = {
    search: [
      "Node *search(int key) {",
      "  Node *t = root, *last = NULL;",
      "  while (t != NULL && t->key != key) {",
      "    last = t;",
      "    t = key < t->key ? t->left : t->right;",
      "  }",
      "  if (t != NULL) splay(t);                /* 找到：把它轉到根 */",
      "  else if (last != NULL) splay(last);     /* 找不到：把最後走到的節點轉到根 */",
      "  return t;",
      "}",
      "",
      "void splay(Node *x) {             /* 把 x 轉到根 */",
      "  while (x->parent != NULL) {",
      "    Node *p = x->parent, *g = p->parent;",
      "    if (g == NULL) {                              /* zig：父節點就是根 */",
      "      rotate(x);",
      "    } else if ((x == p->left) == (p == g->left)) { /* zig-zig：x、p 同一邊 */",
      "      rotate(p);                                  /* 先轉父節點（p 升到 g 的位置） */",
      "      rotate(x);                                  /* 再轉 x */",
      "    } else {                                      /* zig-zag：x、p 不同邊 */",
      "      rotate(x);                                  /* x 連續往上轉兩次 */",
      "      rotate(x);",
      "    }",
      "  }",
      "}",
      "",
      "void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */",
      "  Node *p = x->parent, *g = p->parent;",
      "  rotCount++;",
      "  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */",
      "    p->left = x->right;",
      "    if (x->right != NULL) x->right->parent = p;",
      "    x->right = p;",
      "  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */",
      "    p->right = x->left;",
      "    if (x->left != NULL) x->left->parent = p;",
      "    x->left = p;",
      "  }",
      "  p->parent = x;",
      "  x->parent = g;",
      "  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */",
      "  else if (g->left == p) g->left = x;",
      "  else g->right = x;",
      "}",
    ],
    searchR2R: [
      "Node *search(int key) {",
      "  Node *t = root, *last = NULL;",
      "  while (t != NULL && t->key != key) {",
      "    last = t;",
      "    t = key < t->key ? t->left : t->right;",
      "  }",
      "  if (t != NULL) splay(t);                /* 找到：把它轉到根 */",
      "  else if (last != NULL) splay(last);     /* 找不到：把最後走到的節點轉到根 */",
      "  return t;",
      "}",
      "",
      "void rotateToRoot(Node *x) {      /* 對照組：每次只把 x 往上轉一層，直到根 */",
      "  while (x->parent != NULL) rotate(x);",
      "}",
      "",
      "void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */",
      "  Node *p = x->parent, *g = p->parent;",
      "  rotCount++;",
      "  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */",
      "    p->left = x->right;",
      "    if (x->right != NULL) x->right->parent = p;",
      "    x->right = p;",
      "  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */",
      "    p->right = x->left;",
      "    if (x->left != NULL) x->left->parent = p;",
      "    x->left = p;",
      "  }",
      "  p->parent = x;",
      "  x->parent = g;",
      "  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */",
      "  else if (g->left == p) g->left = x;",
      "  else g->right = x;",
      "}",
    ],
    insert: [
      "void insert(int key) {",
      "  Node *t = root, *par = NULL;",
      "  while (t != NULL) {",
      "    if (key == t->key) { splay(t); return; }   /* 已存在：不插入，只把它轉到根 */",
      "    par = t;",
      "    t = key < t->key ? t->left : t->right;",
      "  }",
      "  Node *n = malloc(sizeof(Node));",
      "  if (n == NULL) exit(1);",
      "  n->key = key;",
      "  n->left = n->right = NULL;",
      "  n->parent = par;",
      "  if (par == NULL) root = n;",
      "  else if (key < par->key) par->left = n;",
      "  else par->right = n;",
      "  splay(n);                                    /* 新節點轉到根 */",
      "}",
      "",
      "void splay(Node *x) {             /* 把 x 轉到根 */",
      "  while (x->parent != NULL) {",
      "    Node *p = x->parent, *g = p->parent;",
      "    if (g == NULL) {                              /* zig：父節點就是根 */",
      "      rotate(x);",
      "    } else if ((x == p->left) == (p == g->left)) { /* zig-zig：x、p 同一邊 */",
      "      rotate(p);                                  /* 先轉父節點（p 升到 g 的位置） */",
      "      rotate(x);                                  /* 再轉 x */",
      "    } else {                                      /* zig-zag：x、p 不同邊 */",
      "      rotate(x);                                  /* x 連續往上轉兩次 */",
      "      rotate(x);",
      "    }",
      "  }",
      "}",
      "",
      "void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */",
      "  Node *p = x->parent, *g = p->parent;",
      "  rotCount++;",
      "  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */",
      "    p->left = x->right;",
      "    if (x->right != NULL) x->right->parent = p;",
      "    x->right = p;",
      "  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */",
      "    p->right = x->left;",
      "    if (x->left != NULL) x->left->parent = p;",
      "    x->left = p;",
      "  }",
      "  p->parent = x;",
      "  x->parent = g;",
      "  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */",
      "  else if (g->left == p) g->left = x;",
      "  else g->right = x;",
      "}",
    ],
    insertR2R: [
      "void insert(int key) {",
      "  Node *t = root, *par = NULL;",
      "  while (t != NULL) {",
      "    if (key == t->key) { splay(t); return; }   /* 已存在：不插入，只把它轉到根 */",
      "    par = t;",
      "    t = key < t->key ? t->left : t->right;",
      "  }",
      "  Node *n = malloc(sizeof(Node));",
      "  if (n == NULL) exit(1);",
      "  n->key = key;",
      "  n->left = n->right = NULL;",
      "  n->parent = par;",
      "  if (par == NULL) root = n;",
      "  else if (key < par->key) par->left = n;",
      "  else par->right = n;",
      "  splay(n);                                    /* 新節點轉到根 */",
      "}",
      "",
      "void rotateToRoot(Node *x) {      /* 對照組：每次只把 x 往上轉一層，直到根 */",
      "  while (x->parent != NULL) rotate(x);",
      "}",
      "",
      "void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */",
      "  Node *p = x->parent, *g = p->parent;",
      "  rotCount++;",
      "  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */",
      "    p->left = x->right;",
      "    if (x->right != NULL) x->right->parent = p;",
      "    x->right = p;",
      "  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */",
      "    p->right = x->left;",
      "    if (x->left != NULL) x->left->parent = p;",
      "    x->left = p;",
      "  }",
      "  p->parent = x;",
      "  x->parent = g;",
      "  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */",
      "  else if (g->left == p) g->left = x;",
      "  else g->right = x;",
      "}",
    ],
    deleteJoin: [
      "void deleteKey(int key) {",
      "  Node *x = search(key);                  /* 找到的話 x 已經被轉到根 */",
      "  if (x == NULL) return;                  /* 找不到，不刪 */",
      "  Node *L = x->left, *R = x->right;",
      "  free(x);                                /* 拿掉根，剩下 L、R 兩棵樹 */",
      "  if (L == NULL) {                        /* 沒有左子樹：R 直接當整棵樹 */",
      "    root = R;",
      "    if (R != NULL) R->parent = NULL;",
      "    return;",
      "  }",
      "  L->parent = NULL;",
      "  root = L;                               /* 先只看左子樹 L */",
      "  Node *m = L;",
      "  while (m->right != NULL) m = m->right;  /* L 的最大值 */",
      "  splay(m);                               /* 轉到 L 的根後，m 一定沒有右子 */",
      "  m->right = R;                           /* 把 R 接在 m 的右邊 */",
      "  if (R != NULL) R->parent = m;",
      "}",
      "",
      "void splay(Node *x) {             /* 把 x 轉到根 */",
      "  while (x->parent != NULL) {",
      "    Node *p = x->parent, *g = p->parent;",
      "    if (g == NULL) {                              /* zig：父節點就是根 */",
      "      rotate(x);",
      "    } else if ((x == p->left) == (p == g->left)) { /* zig-zig：x、p 同一邊 */",
      "      rotate(p);                                  /* 先轉父節點（p 升到 g 的位置） */",
      "      rotate(x);                                  /* 再轉 x */",
      "    } else {                                      /* zig-zag：x、p 不同邊 */",
      "      rotate(x);                                  /* x 連續往上轉兩次 */",
      "      rotate(x);",
      "    }",
      "  }",
      "}",
      "",
      "void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */",
      "  Node *p = x->parent, *g = p->parent;",
      "  rotCount++;",
      "  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */",
      "    p->left = x->right;",
      "    if (x->right != NULL) x->right->parent = p;",
      "    x->right = p;",
      "  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */",
      "    p->right = x->left;",
      "    if (x->left != NULL) x->left->parent = p;",
      "    x->left = p;",
      "  }",
      "  p->parent = x;",
      "  x->parent = g;",
      "  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */",
      "  else if (g->left == p) g->left = x;",
      "  else g->right = x;",
      "}",
    ],
    deleteJoinR2R: [
      "void deleteKey(int key) {",
      "  Node *x = search(key);                  /* 找到的話 x 已經被轉到根 */",
      "  if (x == NULL) return;                  /* 找不到，不刪 */",
      "  Node *L = x->left, *R = x->right;",
      "  free(x);                                /* 拿掉根，剩下 L、R 兩棵樹 */",
      "  if (L == NULL) {                        /* 沒有左子樹：R 直接當整棵樹 */",
      "    root = R;",
      "    if (R != NULL) R->parent = NULL;",
      "    return;",
      "  }",
      "  L->parent = NULL;",
      "  root = L;                               /* 先只看左子樹 L */",
      "  Node *m = L;",
      "  while (m->right != NULL) m = m->right;  /* L 的最大值 */",
      "  splay(m);                               /* 轉到 L 的根後，m 一定沒有右子 */",
      "  m->right = R;                           /* 把 R 接在 m 的右邊 */",
      "  if (R != NULL) R->parent = m;",
      "}",
      "",
      "void rotateToRoot(Node *x) {      /* 對照組：每次只把 x 往上轉一層，直到根 */",
      "  while (x->parent != NULL) rotate(x);",
      "}",
      "",
      "void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */",
      "  Node *p = x->parent, *g = p->parent;",
      "  rotCount++;",
      "  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */",
      "    p->left = x->right;",
      "    if (x->right != NULL) x->right->parent = p;",
      "    x->right = p;",
      "  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */",
      "    p->right = x->left;",
      "    if (x->left != NULL) x->left->parent = p;",
      "    x->left = p;",
      "  }",
      "  p->parent = x;",
      "  x->parent = g;",
      "  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */",
      "  else if (g->left == p) g->left = x;",
      "  else g->right = x;",
      "}",
    ],
    deleteBST: [
      "void deleteBST(int key) {                 /* 另一種寫法：照 BST 刪除，再 splay 被拿掉節點的父節點 */",
      "  Node *t = root, *last = NULL;",
      "  while (t != NULL && t->key != key) {",
      "    last = t;",
      "    t = key < t->key ? t->left : t->right;",
      "  }",
      "  if (t == NULL) {                        /* 找不到：把最後走到的節點轉到根 */",
      "    if (last != NULL) splay(last);",
      "    return;",
      "  }",
      "  if (t->left != NULL && t->right != NULL) {   /* 兩個子節點：用左子樹最大取代 */",
      "    Node *s = t->left;",
      "    while (s->right != NULL) s = s->right;",
      "    t->key = s->key;",
      "    t = s;                                     /* 改成拿掉 s（它最多只有左子） */",
      "  }",
      "  Node *child = t->left != NULL ? t->left : t->right;",
      "  Node *p = t->parent;",
      "  if (child != NULL) child->parent = p;",
      "  if (p == NULL) root = child;",
      "  else if (p->left == t) p->left = child;",
      "  else p->right = child;",
      "  free(t);",
      "  if (p != NULL) splay(p);                     /* 被拿掉節點的父節點轉到根 */",
      "}",
      "",
      "void splay(Node *x) {             /* 把 x 轉到根 */",
      "  while (x->parent != NULL) {",
      "    Node *p = x->parent, *g = p->parent;",
      "    if (g == NULL) {                              /* zig：父節點就是根 */",
      "      rotate(x);",
      "    } else if ((x == p->left) == (p == g->left)) { /* zig-zig：x、p 同一邊 */",
      "      rotate(p);                                  /* 先轉父節點（p 升到 g 的位置） */",
      "      rotate(x);                                  /* 再轉 x */",
      "    } else {                                      /* zig-zag：x、p 不同邊 */",
      "      rotate(x);                                  /* x 連續往上轉兩次 */",
      "      rotate(x);",
      "    }",
      "  }",
      "}",
      "",
      "void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */",
      "  Node *p = x->parent, *g = p->parent;",
      "  rotCount++;",
      "  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */",
      "    p->left = x->right;",
      "    if (x->right != NULL) x->right->parent = p;",
      "    x->right = p;",
      "  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */",
      "    p->right = x->left;",
      "    if (x->left != NULL) x->left->parent = p;",
      "    x->left = p;",
      "  }",
      "  p->parent = x;",
      "  x->parent = g;",
      "  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */",
      "  else if (g->left == p) g->left = x;",
      "  else g->right = x;",
      "}",
    ],
    deleteBSTR2R: [
      "void deleteBST(int key) {                 /* 另一種寫法：照 BST 刪除，再 splay 被拿掉節點的父節點 */",
      "  Node *t = root, *last = NULL;",
      "  while (t != NULL && t->key != key) {",
      "    last = t;",
      "    t = key < t->key ? t->left : t->right;",
      "  }",
      "  if (t == NULL) {                        /* 找不到：把最後走到的節點轉到根 */",
      "    if (last != NULL) splay(last);",
      "    return;",
      "  }",
      "  if (t->left != NULL && t->right != NULL) {   /* 兩個子節點：用左子樹最大取代 */",
      "    Node *s = t->left;",
      "    while (s->right != NULL) s = s->right;",
      "    t->key = s->key;",
      "    t = s;                                     /* 改成拿掉 s（它最多只有左子） */",
      "  }",
      "  Node *child = t->left != NULL ? t->left : t->right;",
      "  Node *p = t->parent;",
      "  if (child != NULL) child->parent = p;",
      "  if (p == NULL) root = child;",
      "  else if (p->left == t) p->left = child;",
      "  else p->right = child;",
      "  free(t);",
      "  if (p != NULL) splay(p);                     /* 被拿掉節點的父節點轉到根 */",
      "}",
      "",
      "void rotateToRoot(Node *x) {      /* 對照組：每次只把 x 往上轉一層，直到根 */",
      "  while (x->parent != NULL) rotate(x);",
      "}",
      "",
      "void rotate(Node *x) {            /* 把 x 往上轉一層：x 是左子就右旋，是右子就左旋 */",
      "  Node *p = x->parent, *g = p->parent;",
      "  rotCount++;",
      "  if (x == p->left) {             /* 右旋：x 的右子樹改掛到 p 的左邊 */",
      "    p->left = x->right;",
      "    if (x->right != NULL) x->right->parent = p;",
      "    x->right = p;",
      "  } else {                        /* 左旋：x 的左子樹改掛到 p 的右邊 */",
      "    p->right = x->left;",
      "    if (x->left != NULL) x->left->parent = p;",
      "    x->left = p;",
      "  }",
      "  p->parent = x;",
      "  x->parent = g;",
      "  if (g == NULL) root = x;        /* p 原本是根，x 成為新根 */",
      "  else if (g->left == p) g->left = x;",
      "  else g->right = x;",
      "}",
    ],
  };
  // ==CODE-END==

  register("splay", function (root) {
    const W = 700, H = 470, MAX_N = 15, TOP = 66;
    const player = new Player(root, {
      title: "Splay Tree 伸展樹",
      width: W, height: H, code: CODE.search, wide: true,
      legend: [["active", "x：要轉到根的節點"], ["compare", "p、g：父、祖父（比較中）"], ["visited", "往下走過的路徑"], ["new", "新插入"], ["removed", "將被刪除"], ["found", "轉到根 / 完成"], ["g1", "刪除時的左子樹 L"], ["g2", "刪除時的右子樹 R"]],
    });

    // ---------- 狀態 ----------
    let mode = "splay";          // "splay" 或 "r2r"（單純 rotate-to-root，對照用）
    let delJoin = true;          // 預設：splay 要刪的點後合併 L、R；另一種：BST 刪除後 splay 父節點
    let cur = CODE.search;
    function useCode(op) { cur = CODE[op + (mode === "r2r" ? "R2R" : "")]; player.setCode(cur); }
    // 行號用內容找；from：從哪一行（函式開頭）之後開始找
    const ln = (s, from) => {
      const start = from ? cur.findIndex((l) => l.includes(from)) : 0;
      const i = cur.findIndex((l, k) => k >= start && l.includes(s));
      return i < 0 ? null : i + 1;
    };
    const SPLAY = "void splay(Node *x)", R2R = "void rotateToRoot(";

    // ---------- 模型：T[id] = { id, v, l, r, p }；rootR 只在刪除合併時暫時存在 ----------
    let T = {}, rootId = null, rootR = null, uid = 0;
    const name = (id) => String(T[id].v);
    const ht = (id) => (id === null ? 0 : 1 + Math.max(ht(T[id].l), ht(T[id].r)));
    const size = () => Object.keys(T).length;
    function setChild(parId, oldId, newId) {
      if (parId === null) { if (rootId === oldId) rootId = newId; else rootR = newId; }
      else if (T[parId].l === oldId) T[parId].l = newId;
      else T[parId].r = newId;
      if (newId !== null) T[newId].p = parId;
    }
    let rotN = 0;
    function rotate(x) { // 和 C 的 rotate() 相同：x 往上轉一層
      const p = T[x].p, g = T[p].p;
      rotN++;
      if (T[p].l === x) { T[p].l = T[x].r; if (T[x].r !== null) T[T[x].r].p = p; T[x].r = p; }
      else { T[p].r = T[x].l; if (T[x].l !== null) T[T[x].l].p = p; T[x].l = p; }
      T[p].p = x; T[x].p = g;
      if (g === null) { if (rootId === p) rootId = x; else rootR = x; }
      else if (T[g].l === p) T[g].l = x; else T[g].r = x;
    }
    function plant(list) { // 照 BST 規則放進去，不做 splay
      T = {}; rootId = null; rootR = null;
      list.forEach((v) => {
        if (find(v) !== null) return;
        const id = "k" + uid++;
        T[id] = { id, v, l: null, r: null, p: null };
        if (rootId === null) { rootId = id; return; }
        let x = rootId;
        for (;;) {
          const k = v < T[x].v ? "l" : "r";
          if (T[x][k] === null) { T[x][k] = id; T[id].p = x; return; }
          x = T[x][k];
        }
      });
    }
    function find(v) { let x = rootId; while (x !== null && T[x].v !== v) x = v < T[x].v ? T[x].l : T[x].r; return x; }
    const snap = () => ({ T: JSON.parse(JSON.stringify(T)), rootId, rootR });
    const restore = (s) => { T = JSON.parse(JSON.stringify(s.T)); rootId = s.rootId; rootR = s.rootR; };

    // ---------- 繪製 ----------
    function layout() {
      const order = [];
      let maxD = 0;
      const walk = (id, d) => { if (id === null) return; walk(T[id].l, d + 1); order.push([id, d]); maxD = Math.max(maxD, d); walk(T[id].r, d + 1); };
      walk(rootId, 0);
      const gapAt = order.length;
      walk(rootR, 0);
      const slots = order.length + (rootR !== null && gapAt > 0 ? 1 : 0);
      const step = Math.min(58, (W - 60) / Math.max(slots, 1));
      const dy = Math.min(58, (H - TOP - 64) / Math.max(maxD, 1));
      const pos = {};
      order.forEach(([id, d], i) => {
        const k = i + (rootR !== null && gapAt > 0 && i >= gapAt ? 1 : 0);
        pos[id] = { x: W / 2 + (k - (slots - 1) / 2) * step, y: TOP + d * dy };
      });
      return pos;
    }
    function frame(caption, line, opt = {}) {
      const pos = layout(), st = opt.st || {}, sub = opt.sub || {}, tone = opt.tone || {};
      const nodes = Object.values(T).map((n) => ({ id: n.id, label: n.v, x: pos[n.id].x, y: pos[n.id].y, r: 18, state: st[n.id] || "default", sub: sub[n.id] || "", tone: tone[n.id] }));
      const edges = [];
      Object.values(T).forEach((n) => ["l", "r"].forEach((k) => n[k] !== null && edges.push({ from: n.id, to: n[k], state: (opt.est || {})[n[k]] || "default", tone: tone[n.id] && tone[n.id] === tone[n[k]] ? tone[n.id] : undefined })));
      const info = rootId === null && rootR === null ? "空樹" : rootR === null ? `n = ${size()}，樹高 h = ${ht(rootId)}` : `n = ${size()}，L 高 ${ht(rootId)}、R 高 ${ht(rootR)}`;
      const labels = [
        { id: "info", x: W - 14, y: H - 14, text: info, anchor: "end", cls: "strong" },
        { id: "mode", x: 14, y: H - 14, text: mode === "splay" ? "做法：splay（zig / zig-zig / zig-zag）" : "做法：rotate-to-root（對照組）", anchor: "start", cls: mode === "splay" ? "" : "warn" },
      ];
      if (rootId === null && rootR === null) labels.push({ id: "empty", x: W / 2, y: 170, text: "（空樹 root = NULL）" });
      const pointers = [];
      if (rootId !== null) pointers.push({ id: "root", label: rootR !== null ? "L" : "root", target: rootId, dir: "up", state: "default" });
      if (rootR !== null) pointers.push({ id: "rootR", label: "R", target: rootR, dir: "up", state: "default" });
      return { nodes, edges, pointers, labels, caption, line };
    }
    const side = (c, par) => (T[par].l === c ? "左" : "右");

    // ---------- splay(x)：逐步畫出每一個 zig / zig-zig / zig-zag ----------
    // ctx：{ quick, detail（3 = 每次旋轉都畫；2 = 只畫判斷和結果）, cases: [], base: 其他固定要上的狀態, tone }
    function splayFrames(r, x, ctx) {
      const base = ctx.base || {}, tone = ctx.tone || {};
      const S = (m) => Object.assign({}, base, m);
      const FN = mode === "splay" ? SPLAY : R2R;
      if (T[x].p === null) {
        if (!ctx.quick) r.push(frame(`<b>${name(x)}</b> 已經是根，splay 不用轉。`, ln("while (x->parent != NULL)", FN), { st: S({ [x]: "found" }), tone }));
        return;
      }
      while (T[x].p !== null) {
        const p = T[x].p, g = T[p].p, X = name(x), P = name(p);
        if (mode === "r2r") {
          const sd = side(x, p);
          ctx.cases.push("rotate");
          if (!ctx.quick) r.push(frame(`rotate-to-root：${X} 是 ${P} 的${sd}子 → ${sd === "左" ? "右" : "左"}旋一次，${X} 升一層。<b>不看祖父</b>，每次都只轉 x 自己。`, ln("while (x->parent != NULL) rotate(x);", R2R), { st: S({ [x]: "active", [p]: "compare" }), sub: { [x]: "x", [p]: "p" }, tone }));
          rotate(x);
          continue;
        }
        if (g === null) {
          ctx.cases.push("zig");
          const sd = side(x, p);
          if (!ctx.quick) r.push(frame(`<b>zig</b>：${X} 的父節點 ${P} 就是根（沒有祖父）→ 只轉一次。${X} 是${sd}子，所以對 ${P} ${sd === "左" ? "右" : "左"}旋。`, ln("if (g == NULL)", SPLAY), { st: S({ [x]: "active", [p]: "compare" }), sub: { [x]: "x", [p]: "p" }, tone }));
          rotate(x);
          if (!ctx.quick) r.push(frame(`zig 完成：${X} 成為根，${P} 降為它的${sd === "左" ? "右" : "左"}子；${X} 原本的${sd === "左" ? "右" : "左"}子樹改掛到 ${P} 底下（中序順序不變）。`, ln("rotate(x);", SPLAY), { st: S({ [x]: "active" }), sub: { [x]: "x" }, tone }));
          continue;
        }
        const G = name(g), sx = side(x, p), sp = side(p, g);
        if (sx === sp) {
          ctx.cases.push("zig-zig");
          if (!ctx.quick) r.push(frame(`<b>zig-zig</b>：${X} 是 ${P} 的${sx}子，${P} 也是 ${G} 的${sp}子（<b>同一邊</b>，一直線）→ <b>先轉父節點 ${P}</b>，再轉 ${X}。`, ln("zig-zig：x、p 同一邊", SPLAY), { st: S({ [x]: "active", [p]: "compare", [g]: "compare" }), sub: { [x]: "x", [p]: "p", [g]: "g" }, tone }));
          rotate(p);
          if (!ctx.quick && ctx.detail === 3) r.push(frame(`第一步：轉 ${P}（對 ${G} ${sp === "左" ? "右" : "左"}旋），${P} 升到 ${G} 原本的位置，${G} 降為 ${P} 的${sp === "左" ? "右" : "左"}子。${X} 跟著 ${P} 一起上來。`, ln("rotate(p);", SPLAY), { st: S({ [x]: "active", [p]: "compare", [g]: "compare" }), sub: { [x]: "x", [p]: "p", [g]: "g" }, tone }));
          rotate(x);
          if (!ctx.quick) r.push(frame(`${ctx.detail === 3 ? "第二步：" : ""}再轉 ${X}，${X} 共升兩層。結果 ${X} → ${P} → ${G} 排成往${sx === "左" ? "右" : "左"}的一直線：原本 ${X} 底下那一側的子樹跟著往上提，這就是 zig-zig 讓路徑變短的關鍵。`, ln("再轉 x", SPLAY), { st: S({ [x]: "active", [p]: "compare", [g]: "compare" }), sub: { [x]: "x", [p]: "p", [g]: "g" }, tone }));
        } else {
          ctx.cases.push("zig-zag");
          if (!ctx.quick) r.push(frame(`<b>zig-zag</b>：${X} 是 ${P} 的${sx}子，但 ${P} 是 ${G} 的${sp}子（<b>不同邊</b>，折線）→ ${X} 連續往上轉兩次（和 AVL 的雙旋轉一樣）。`, ln("zig-zag：x、p 不同邊", SPLAY), { st: S({ [x]: "active", [p]: "compare", [g]: "compare" }), sub: { [x]: "x", [p]: "p", [g]: "g" }, tone }));
          rotate(x);
          const two = ln("x 連續往上轉兩次", SPLAY);
          if (!ctx.quick && ctx.detail === 3) r.push(frame(`第一步：轉 ${X}（對 ${P} ${sx === "左" ? "右" : "左"}旋），${X} 升到 ${P} 的位置。`, two, { st: S({ [x]: "active", [p]: "compare", [g]: "compare" }), sub: { [x]: "x", [p]: "p", [g]: "g" }, tone }));
          rotate(x);
          if (!ctx.quick) r.push(frame(`${ctx.detail === 3 ? "第二步：" : ""}再轉 ${X}（對 ${G} ${sp === "左" ? "右" : "左"}旋），${X} 升到 ${G} 原本的位置，${P}、${G} 分站兩邊當它的子節點。`, two === null ? null : two + 1, { st: S({ [x]: "active", [p]: "compare", [g]: "compare" }), sub: { [x]: "x", [p]: "p", [g]: "g" }, tone }));
        }
      }
    }
    function caseText(cases) {
      if (!cases.length) return "不用旋轉";
      if (mode === "r2r") return `單純往上轉 ${cases.length} 次`;
      const g = []; // 連續相同的情況合併成「zig-zig ×3」
      cases.forEach((c) => (g.length && g[g.length - 1][0] === c ? g[g.length - 1][1]++ : g.push([c, 1])));
      return g.map(([c, k]) => (k > 1 ? `${c} ×${k}` : c)).join("、");
    }

    // ---------- 往下找：一張畫面畫出整條路徑 ----------
    function walk(v) {
      const path = [], steps = [];
      let t = rootId, last = null;
      while (t !== null && T[t].v !== v) {
        steps.push(`${v} ${v < T[t].v ? "&lt;" : "&gt;"} ${T[t].v} 往${v < T[t].v ? "左" : "右"}`);
        path.push(t); last = t; t = v < T[t].v ? T[t].l : T[t].r;
      }
      return { t, last, path, steps };
    }
    const visitMap = (ids) => { const m = {}; ids.forEach((id) => (m[id] = "visited")); return m; };

    // ---------- 操作 ----------
    function opSearch(r, v, quick) {
      useCode("search");
      const w = walk(v), cases = [];
      const target = w.t !== null ? w.t : w.last;
      if (!quick) {
        const st = visitMap(w.path);
        if (w.t !== null) st[w.t] = "compare";
        const msg = w.t !== null
          ? `search(${v})：從根往下比較${w.steps.length ? "（" + w.steps.join("、") + "）" : ""}，<b>找到 ${v}</b>，深度 ${w.path.length}。接著把它 splay 到根。`
          : rootId === null ? `search(${v})：空樹，什麼都不做。` : `search(${v})：從根往下比較（${w.steps.join("、")}）走到空指標，<b>找不到</b>。仍然要把<b>最後走到的節點 ${name(w.last)}</b> splay 到根，這次走過的路徑才會被「整理」。`;
        r.push(frame(msg, w.t !== null ? ln("if (t != NULL) splay(t);") : ln("else if (last != NULL) splay(last);"), { st, est: visitMap(w.path.concat(w.t !== null ? [w.t] : [])) }));
      }
      if (target !== null) splayFrames(r, target, { quick, detail: 3, cases });
      return { found: w.t !== null, target, cases };
    }
    function opInsert(r, v, quick) {
      useCode("insert");
      const w = walk(v), cases = [];
      if (w.t !== null) {
        if (!quick) r.push(frame(`insert(${v})：${v} 已經在樹中，不插入，只把它 splay 到根（等於做一次 search）。`, ln("已存在：不插入"), { st: Object.assign(visitMap(w.path), { [w.t]: "compare" }) }));
        splayFrames(r, w.t, { quick, detail: 3, cases });
        return { cases, dup: true };
      }
      if (size() >= MAX_N) {
        r.push(frame(`樹裡已經有 ${MAX_N} 個節點，畫面放不下，<b>${v}</b> 不插入。可以先 delete 幾個或清空。`, null));
        return { cases, full: true };
      }
      const id = "k" + uid++, par = w.last;
      T[id] = { id, v, l: null, r: null, p: par };
      if (par === null) rootId = id; else if (v < T[par].v) T[par].l = id; else T[par].r = id;
      if (!quick) r.push(frame(`insert(${v})：先照 BST 規則往下找空位${w.steps.length ? "（" + w.steps.join("、") + "）" : ""}，${par === null ? "空樹，直接當根" : `接在 ${name(par)} 的${v < T[par].v ? "左" : "右"}邊`}。接著把新節點 splay 到根。`, [ln("n->parent = par;"), ln("splay(n);")], { st: Object.assign(visitMap(w.path), { [id]: "new" }), est: visitMap(w.path.concat([id])) }));
      splayFrames(r, id, { quick, detail: 3, cases, base: {} });
      return { cases };
    }
    function opDeleteJoin(r, v, quick) {
      const res = opSearch(r, v, quick);
      useCode("deleteJoin");
      if (!res.found) {
        if (!quick) r.push(frame(`delete(${v})：search 找不到 ${v}${res.target !== null ? `，但已經把最後走到的 ${name(res.target)} 轉到根` : ""}，不用刪。`, ln("if (x == NULL) return;", "void deleteKey")));
        return { cases: res.cases, miss: true };
      }
      const x = rootId, L = T[x].l, R = T[x].r;
      if (!quick) r.push(frame(`delete(${v})：search 已經把 ${v} 轉到根，現在直接拿掉根，剩下左子樹 L 和右子樹 R。`, ln("free(x);", "void deleteKey"), { st: { [x]: "removed" } }));
      delete T[x];
      if (L === null) {
        rootId = R; if (R !== null) T[R].p = null;
        if (!quick) r.push(frame(`沒有左子樹，右子樹 R 直接當整棵樹${R === null ? "（刪完變成空樹）" : ""}。`, ln("if (L == NULL)", "void deleteKey"), { st: R !== null ? { [R]: "found" } : {} }));
        return { cases: res.cases };
      }
      rootId = L; T[L].p = null; rootR = R; if (R !== null) T[R].p = null;
      const tone = {};
      const paint = (id, t) => { if (id === null) return; tone[id] = t; paint(T[id].l, t); paint(T[id].r, t); };
      paint(L, "g1"); paint(R, "g2");
      let m = L; const spine = [];
      while (T[m].r !== null) { spine.push(m); m = T[m].r; }
      if (!quick) r.push(frame(`拿掉根後分成兩棵：<b>L（黃色，第 1 組）</b>的 key 全部小於 <b>R（粉紅色，第 2 組）</b>${R === null ? "（這裡 R 是空的）" : ""}。從 L 的根一直往右走，找到 L 的最大值 <b>${name(m)}</b>。`, ln("while (m->right != NULL) m = m->right;"), { st: Object.assign(visitMap(spine), { [m]: "compare" }), tone }));
      const c2 = [];
      splayFrames(r, m, { quick, detail: 2, cases: c2, tone });
      if (!quick) r.push(frame(`${name(m)} 是 L 的最大值，轉到 L 的根後<b>一定沒有右子</b>（比它大的都在 R 裡），右邊剛好空出來。`, ln("splay(m);"), { st: { [m]: "active" }, tone }));
      T[m].r = R; if (R !== null) T[R].p = m; rootR = null;
      if (!quick) r.push(frame(`把 R 接在 ${name(m)} 的右邊，兩棵樹合併完成。`, [ln("m->right = R;"), ln("if (R != NULL) R->parent = m;")], { st: { [m]: "found" } }));
      return { cases: res.cases, cases2: c2, m };
    }
    function opDeleteBST(r, v, quick) {
      useCode("deleteBST");
      const w = walk(v), cases = [];
      const FN = "void deleteBST";
      if (w.t === null) {
        if (!quick) r.push(frame(rootId === null ? `delete(${v})：空樹，什麼都不做。` : `delete(${v})：往下比較（${w.steps.join("、")}）找不到 ${v}，把最後走到的 ${name(w.last)} splay 到根。`, ln("if (last != NULL) splay(last);", FN), { st: visitMap(w.path), est: visitMap(w.path) }));
        if (w.last !== null) splayFrames(r, w.last, { quick, detail: 3, cases });
        return { cases, miss: true };
      }
      let t = w.t;
      if (T[t].l !== null && T[t].r !== null) {
        let s = T[t].l; const sp = [t];
        while (T[s].r !== null) { sp.push(s); s = T[s].r; }
        if (!quick) r.push(frame(`delete(${v})：找到 ${v}，它有兩個子節點 → 用<b>左子樹最大</b> ${name(s)} 取代（和 BST 刪除一樣）。`, ln("while (s->right != NULL) s = s->right;", FN), { st: Object.assign(visitMap(w.path.concat(sp)), { [t]: "compare", [s]: "removed" }) }));
        T[t].v = T[s].v;
        if (!quick) r.push(frame(`把 ${name(s)} 複製到原本 ${v} 的位置，改成拿掉 ${name(s)} 那個節點（它最多只有左子）。`, [ln("t->key = s->key;", FN), ln("t = s;", FN)], { st: { [t]: "found", [s]: "removed" } }));
        t = s;
      }
      const child = T[t].l !== null ? T[t].l : T[t].r, p = T[t].p;
      if (!quick && T[t].v === v) r.push(frame(`delete(${v})：找到 ${v}${w.steps.length ? "（" + w.steps.join("、") + "）" : ""}，它${child === null ? "是葉子，直接拿掉" : `只有一個子節點 ${name(child)}，讓它頂上來`}。`, ln("free(t);", FN), { st: Object.assign(visitMap(w.path), { [t]: "removed" }) }));
      else if (!quick) r.push(frame(`拿掉節點 ${name(t)}${child === null ? "（葉子）" : `，子節點 ${name(child)} 頂上來`}。`, ln("free(t);", FN), { st: { [t]: "removed" } }));
      setChild(p, t, child); delete T[t];
      if (p === null) {
        if (!quick) r.push(frame(`被拿掉的是根，沒有父節點可以 splay。`, ln("if (p != NULL) splay(p);", FN)));
        return { cases };
      }
      if (!quick) r.push(frame(`被拿掉節點的父節點是 <b>${name(p)}</b>，把它 splay 到根。`, ln("if (p != NULL) splay(p);", FN), { st: { [p]: "active" } }));
      splayFrames(r, p, { quick, detail: 3, cases });
      return { cases, p };
    }
    const OPS = { search: opSearch, insert: opInsert, delete: (r, v, q) => (delJoin ? opDeleteJoin : opDeleteBST)(r, v, q) };
    const NULLREC = { push() {} };

    // 同一個操作改用另一種做法（splay ↔ rotate-to-root）時的樹高
    function altHeight(op, v, pre) {
      const now = snap(), m0 = mode, c0 = cur, n0 = rotN;
      restore(pre); mode = mode === "splay" ? "r2r" : "splay";
      OPS[op](NULLREC, v, true);
      const hAlt = ht(rootId), rAlt = rotN - n0;
      mode = m0; cur = c0; restore(now); rotN = n0;
      return { h: hAlt, rot: rAlt };
    }

    function run(op, list) {
      const r = new Recorder();
      const quick = list.length > 1;
      if (quick) r.push(frame(`依序做 ${op}(${list.join(")、" + op + "(")})。多個 key 時每個操作只畫結果，想看每一步請一次輸入一個 key。`, null));
      list.forEach((v) => {
        const pre = snap(), h0 = ht(rootId);
        rotN = 0;
        const res = OPS[op](r, v, quick);
        const rots = rotN;
        if (res.full) return;
        if (h0 === 0 && op !== "insert") return; // 空樹的 search / delete：前面已經說明「什麼都不做」
        const h1 = ht(rootId);
        const desc = res.cases2
          ? `splay(${v})：${caseText(res.cases)}；L 裡 splay ${name(res.m)}：${caseText(res.cases2)}`
          : `${res.dup ? `${v} 已存在，只做 splay：` : ""}${caseText(res.cases)}`;
        const alt = altHeight(op, v, pre);
        const other = mode === "splay" ? "rotate-to-root" : "splay";
        const cmp = h1 === alt.h ? `改用 ${other} 樹高一樣是 ${alt.h}` : `改用 ${other} 樹高會是 <b>${alt.h}</b>`;
        const st = {}; if (rootId !== null) st[rootId] = "found";
        r.push(frame(`${op}(${v}) 完成：${desc}（共 ${rots} 次旋轉）。樹高 ${h0} → <b>${h1}</b>；${cmp}。`, null, { st }));
      });
      useCode(op === "delete" ? (delJoin ? "deleteJoin" : "deleteBST") : op);
      return r.frames;
    }

    // ---------- 控制列 ----------
    const input = ui.input(player, { placeholder: "key 或 5,2,7", value: "1", width: 110 });
    function parse(maxLen) {
      const parts = input.value.split(/[,，\s]+/).filter((s) => s !== "");
      const nums = parts.map((s) => (/^\d+$/.test(s) ? Number(s) : NaN));
      const bad = !parts.length || nums.some((v) => !Number.isInteger(v) || v > 999) || parts.length > maxLen;
      if (bad) {
        input.classList.add("is-error");
        setTimeout(() => input.classList.remove("is-error"), 700);
        const why = !parts.length ? "請先輸入 key" : parts.length > maxLen ? `一次最多 ${maxLen} 個 key` : "key 要是 0～999 的整數，多個 key 用逗號隔開";
        player.load([frame(`${iconHTML("alert")} ${esc(why)}（目前輸入：「${esc(input.value)}」）。`, null)], { autoplay: false });
        return null;
      }
      return nums;
    }
    ui.button(player, "search", () => { const v = parse(MAX_N); if (v) player.load(run("search", v)); });
    ui.button(player, "insert", () => { const v = parse(MAX_N); if (v) player.load(run("insert", v)); });
    ui.button(player, "delete", () => { const v = parse(MAX_N); if (v) player.load(run("delete", v)); });
    ui.button(player, "建 BST（不 splay）", () => {
      const v = parse(MAX_N); if (!v) return;
      plant(v);
      player.load([frame(`照 BST 規則依序放入 ${v.map(esc).join(", ")}，<b>不做 splay</b>（用來重現題目給的初始樹，重複的 key 略過）。接著輸入 key 試 search / insert / delete。`, null)], { autoplay: false });
    }, "ghost");
    const modeBtn = ui.button(player, "做法：splay", () => {
      mode = mode === "splay" ? "r2r" : "splay";
      modeBtn.textContent = mode === "splay" ? "做法：splay" : "做法：rotate-to-root";
      useCode("search");
      player.load([frame(mode === "splay" ? "改回 <b>splay</b>：每次看 x、父、祖父的方向，分成 zig、zig-zig、zig-zag。" : "改用對照組 <b>rotate-to-root</b>：每次只把 x 往上轉一層，不分情況。用同一組操作比較兩種做法的樹高（每個操作結束時也會寫出另一種做法的樹高）。", null)], { autoplay: false });
    }, "ghost");
    modeBtn.title = "切換 splay（預設）與單純 rotate-to-root 對照";
    const delBtn = ui.button(player, "刪除：splay 後合併", () => {
      delJoin = !delJoin;
      delBtn.textContent = delJoin ? "刪除：splay 後合併" : "刪除：BST 刪除後 splay 父節點";
      useCode(delJoin ? "deleteJoin" : "deleteBST");
      player.load([frame(delJoin ? "delete 改回預設：先把要刪的點 splay 到根、拿掉，再把左子樹最大值 splay 上來接右子樹。" : "delete 改用另一種寫法：照 BST 刪除（兩個子節點用左子樹最大取代），再把<b>被拿掉節點的父節點</b> splay 到根。兩種寫法的結果可能不同。", null)], { autoplay: false });
    }, "ghost");
    delBtn.title = "切換兩種刪除寫法";

    function example(tree, op, vals, intro, wantMode) {
      if (wantMode && wantMode !== mode) modeBtn.click();
      plant(tree);
      input.value = vals.join(",");
      const f = run(op, vals);
      f[0].caption = intro + "<br>" + f[0].caption;
      player.load(f, { autoplay: false });
    }
    const CHAIN7 = [7, 6, 5, 4, 3, 2, 1];
    const EX = [50, 30, 70, 20, 40, 60, 80, 10, 25];
    ui.button(player, "例：遞增插入 1～7", () => example([], "insert", [1, 2, 3, 4, 5, 6, 7], "每次插入的新 key 都是最大值，接在根的右邊，一次 zig 就轉到根，結果是一條往左的鏈（樹高 7）。每次插入都很便宜，但樹變得很高。"), "ghost");
    ui.button(player, "例：鏈上 search(1)", () => example(CHAIN7, "search", [1], "從一條往左的鏈（1～7）找最深的 1：連續三次 zig-zig，樹高從 7 降到 5。切換成 rotate-to-root 再按一次，樹高仍然是 7。"), "ghost");
    ui.button(player, "例：zig-zag 再 zig", () => example(EX, "search", [25], "25 是 20 的右子、20 是 30 的左子：折線，先做 zig-zag；之後父節點 50 是根，再做一次 zig。"), "ghost");
    ui.button(player, "例：找不到也要 splay", () => example(EX, "search", [65], "65 不在樹中：走到 60 的右邊是空指標，把最後走到的 60 轉到根。"), "ghost");
    ui.button(player, "例：delete 合併", () => { if (!delJoin) delBtn.click(); example([60, 30, 90, 20, 40, 80, 100, 35, 45], "delete", [60], "刪除根 60：拿掉後分成 L、R，把 L 的最大值 45 splay 上來（一次 zig-zig），再把 R 接在 45 的右邊。切換刪除寫法再試一次，結果不同。"); }, "ghost");
    ui.button(player, "隨機建樹", () => {
      const vals = new Set();
      while (vals.size < 10) vals.add(Math.floor(Math.random() * 90) + 10);
      plant([]);
      [...vals].forEach((v) => opInsert(NULLREC, v, true));
      useCode("search");
      player.load([frame(`依序 insert ${[...vals].join(", ")}（每次都 splay）。最後插入的 key 在根。輸入 key 試試 search、insert、delete。`, null)], { autoplay: false });
    }, "ghost");
    ui.button(player, "清空", () => { plant([]); useCode("insert"); player.load([frame("樹已清空。輸入一個或多個 key（用逗號隔開）後按 insert。", null)], { autoplay: false }); }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && player.toolbar.querySelector(".vop").click());

    // 初始示範：鏈上 search(1)，三次 zig-zig
    plant(CHAIN7);
    const demo = run("search", [1]);
    demo[0].caption = iconHTML("play") + " 按播放看 <b>search(1)</b>：遞增插入 1～7 得到的鏈上找最深的 1，連續三次 zig-zig，樹高從 7 降到 5。之後可以輸入 key（或 5,2,7 這樣的序列）試 search / insert / delete，或切換成 rotate-to-root 比較。<br>" + demo[0].caption;
    player.load(demo, { autoplay: false });

    if (window.__splayTest) window.__splayTest.push({ plant, run, setMode: (m) => (mode = m), setJoin: (b) => (delJoin = b), dump: () => { const s = (id) => (id === null ? "-" : T[id].l === null && T[id].r === null ? String(T[id].v) : `${T[id].v}(${s(T[id].l)}, ${s(T[id].r)})`); return s(rootId); } });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const nd = (id, label, x, y, state, sub) => ({ id, label, x, y, r: 19, state: state || "default", sub: sub || "" });
  const box = (id, label, x, y) => ({ id, label, x, y, shape: "box", w: 34, h: 26, state: "muted" });
  const ed = (from, to, state) => ({ from, to, state: state || "default" });

  // 解析 "k(l, r)" 寫法的樹，依中序排位置
  function parse(str) {
    let i = 0;
    function node() {
      while (str[i] === " ") i++;
      if (str[i] === "-") { i++; return null; }
      let k = "";
      while (i < str.length && /\d/.test(str[i])) k += str[i++];
      const n = { k: Number(k), l: null, r: null };
      if (str[i] === "(") { i++; n.l = node(); i++; n.r = node(); i++; }
      return n;
    }
    return node();
  }
  function place(str, pre, x0, x1, y0, dy, st) {
    const t = parse(str), order = [], nodes = [], edges = [];
    (function w(n, d) { if (!n) return; w(n.l, d + 1); order.push([n, d]); w(n.r, d + 1); })(t, 0);
    const step = order.length > 1 ? (x1 - x0) / (order.length - 1) : 0;
    order.forEach(([n, d], i) => { n.id = pre + n.k; nodes.push(nd(n.id, n.k, order.length > 1 ? x0 + i * step : (x0 + x1) / 2, y0 + d * dy, (st || {})[n.k])); });
    (function w(n) { if (!n) return; [n.l, n.r].forEach((c) => { if (c) { edges.push(ed(n.id, c.id)); w(c); } }); })(t);
    return { nodes, edges };
  }

  // 圖 1：zig
  figure("splay-zig", () => ({
    width: 600, height: 230,
    nodes: [
      nd("p", "p", 160, 45, "compare"), nd("x", "x", 100, 110, "active"), box("c", "C", 220, 110),
      box("a", "A", 60, 175), box("b", "B", 140, 175),
      nd("x2", "x", 440, 45, "found"), box("a2", "A", 380, 110), nd("p2", "p", 500, 110, "compare"),
      box("b2", "B", 460, 175), box("c2", "C", 540, 175),
    ],
    edges: [ed("p", "x"), ed("p", "c"), ed("x", "a"), ed("x", "b"), ed("x2", "a2"), ed("x2", "p2"), ed("p2", "b2"), ed("p2", "c2")],
    labels: [
      { id: "r", x: 300, y: 92, text: "轉 x（右旋）→", cls: "strong" },
      { id: "c1", x: 140, y: 218, text: "p 是根、x 是左子", anchor: "middle" },
      { id: "c2", x: 460, y: 218, text: "B 改掛到 p 的左邊", anchor: "middle" },
    ],
  }));

  // 圖 2：zig-zig（三個畫面：原本 → 先轉 p → 再轉 x）
  figure("splay-zigzig", () => ({
    width: 700, height: 300,
    nodes: [
      nd("g", "g", 120, 40, "compare"), nd("p", "p", 80, 100, "compare"), box("d", "D", 160, 100),
      nd("x", "x", 45, 160, "active"), box("c", "C", 115, 160), box("a", "A", 20, 220), box("b", "B", 72, 220),
      nd("p2", "p", 350, 40, "compare"), nd("x2", "x", 300, 100, "active"), nd("g2", "g", 400, 100, "compare"),
      box("a2", "A", 272, 160), box("b2", "B", 328, 160), box("c2", "C", 375, 160), box("d2", "D", 428, 160),
      nd("x3", "x", 560, 40, "found"), box("a3", "A", 520, 100), nd("p3", "p", 600, 100, "compare"),
      box("b3", "B", 565, 160), nd("g3", "g", 640, 160, "compare"), box("c3", "C", 610, 220), box("d3", "D", 670, 220),
    ],
    edges: [ed("g", "p"), ed("g", "d"), ed("p", "x"), ed("p", "c"), ed("x", "a"), ed("x", "b"),
      ed("p2", "x2"), ed("p2", "g2"), ed("x2", "a2"), ed("x2", "b2"), ed("g2", "c2"), ed("g2", "d2"),
      ed("x3", "a3"), ed("x3", "p3"), ed("p3", "b3"), ed("p3", "g3"), ed("g3", "c3"), ed("g3", "d3")],
    labels: [
      { id: "r1", x: 222, y: 56, text: "① 先轉 p →", cls: "strong" },
      { id: "r2", x: 478, y: 56, text: "② 再轉 x →", cls: "strong" },
      { id: "c1", x: 90, y: 270, text: "x、p 同在左邊", anchor: "middle" },
      { id: "c2", x: 350, y: 222, text: "p 先升到 g 的位置", anchor: "middle" },
      { id: "c3", x: 595, y: 270, text: "x 升兩層，p、g 往右下排", anchor: "middle" },
    ],
  }));

  // 圖 3：zig-zag
  figure("splay-zigzag", () => ({
    width: 600, height: 270,
    nodes: [
      nd("g", "g", 150, 40, "compare"), nd("p", "p", 90, 100, "compare"), box("d", "D", 210, 100),
      box("a", "A", 50, 160), nd("x", "x", 130, 160, "active"), box("b", "B", 100, 220), box("c", "C", 160, 220),
      nd("x2", "x", 450, 50, "found"), nd("p2", "p", 390, 115, "compare"), nd("g2", "g", 510, 115, "compare"),
      box("a2", "A", 360, 180), box("b2", "B", 420, 180), box("c2", "C", 480, 180), box("d2", "D", 540, 180),
    ],
    edges: [ed("g", "p"), ed("g", "d"), ed("p", "a"), ed("p", "x"), ed("x", "b"), ed("x", "c"),
      ed("x2", "p2"), ed("x2", "g2"), ed("p2", "a2"), ed("p2", "b2"), ed("g2", "c2"), ed("g2", "d2")],
    labels: [
      { id: "r1", x: 300, y: 92, text: "x 連轉兩次 →", cls: "strong" },
      { id: "c1", x: 140, y: 258, text: "x 是右子、p 是左子（折線）", anchor: "middle" },
      { id: "c2", x: 450, y: 230, text: "x 當根，B 給 p、C 給 g", anchor: "middle" },
    ],
  }));

  // 圖 4：同一條鏈上存取 1：splay vs rotate-to-root（樹的形狀由 code/ 的程式算出）
  figure("splay-vs-r2r", () => {
    const a = place("7(6(5(4(3(2(1, -), -), -), -), -), -)", "a", 30, 200, 40, 34, { 1: "active" });
    const b = place("1(-, 6(4(2(-, 3), 5), 7))", "b", 255, 445, 40, 50, { 1: "found" });
    const c = place("1(-, 7(6(5(4(3(2, -), -), -), -), -))", "c", 490, 670, 40, 34, { 1: "found" });
    return {
      width: 700, height: 340,
      nodes: [...a.nodes, ...b.nodes, ...c.nodes], edges: [...a.edges, ...b.edges, ...c.edges],
      labels: [
        { id: "t1", x: 115, y: 300, text: "(a) 遞增插入 1～7，h = 7", cls: "strong" },
        { id: "t2", x: 350, y: 300, text: "(b) splay(1)，h = 5", cls: "strong" },
        { id: "t3", x: 580, y: 300, text: "(c) rotate-to-root，h = 7", cls: "strong" },
        { id: "u2", x: 350, y: 326, text: "下次存取 2：往下 3 層" },
        { id: "u3", x: 580, y: 326, text: "下次存取 2：往下 6 層" },
      ],
    };
  });

  // 圖 5：delete 的合併（L、R 用分組色）
  figure("splay-delete-join", () => {
    const tone = (o, t) => { o.nodes.forEach((n) => (n.tone = t)); o.edges.forEach((e) => (e.tone = t)); return o; };
    const a = place("60(30(20, 40(35, 45)), 90(80, 100))", "a", 22, 250, 40, 48, { 60: "removed", 45: "compare" });
    const bL = tone(place("30(20, 40(35, 45))", "bL", 300, 420, 70, 48, { 45: "active" }), "g1");
    const bR = tone(place("90(80, 100)", "bR", 470, 550, 70, 48), "g2");
    const cL = tone(place("45(40(30(20, 35), -), -)", "cL", 590, 700, 40, 48, { 45: "found" }), "g1");
    const cR = tone(place("90(80, 100)", "cR", 715, 775, 88, 48), "g2");
    return {
      width: 800, height: 300,
      nodes: [...a.nodes, ...bL.nodes, ...bR.nodes, ...cL.nodes, ...cR.nodes],
      edges: [...a.edges, ...bL.edges, ...bR.edges, ...cL.edges, ...cR.edges, { from: "cL45", to: "cR90", state: "found" }],
      labels: [
        { id: "t1", x: 136, y: 250, text: "(a) 60 已在根，拿掉它", cls: "strong" },
        { id: "t2", x: 425, y: 250, text: "(b) 剩下 L、R 兩棵", cls: "strong" },
        { id: "t3", x: 682, y: 250, text: "(c) L 的最大 45 轉上來", cls: "strong" },
        { id: "u1", x: 136, y: 276, text: "要找的 L 最大值是 45" },
        { id: "u2", x: 425, y: 276, text: "黃 = L（第 1 組），粉紅 = R（第 2 組）" },
        { id: "u3", x: 682, y: 276, text: "45 沒有右子，接上 R" },
      ],
    };
  });
})();
