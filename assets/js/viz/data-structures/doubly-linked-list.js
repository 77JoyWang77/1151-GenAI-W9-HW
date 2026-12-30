/* =====================================================================
   Doubly and Circular Linked Lists（雙向與環狀鏈結串列）主題的視覺化
   - cdll：可切換「環狀單向（last 指標）」與「雙向環狀（header 節點）」，
           操作：前端插入、尾端插入、insert after x、delete x、串接、反轉；
           可切換「錯誤順序示範」看指標順序寫錯時哪些節點變得走不到。
   - 靜態圖：cll-last-pointer、cll-concat、dll-header、dll-insert-order、dll-delete
   畫法：每條 link 都由看不見的小節點（port、轉折點）串成折線，
         所以可以畫出回繞的邊；雙向串列上排的箭頭往右、下排往左。
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, iconHTML, figure } = window.DSViz;

  /* SRC-BEGIN：由 code/data-structures/doubly-linked-list.c 自動抽出，不要手改 */
  const SRC = {
    insertFront: ["void insertFront(listPointer *last, int x) {", "  listPointer p = getNode();", "  p->data = x;", "  if (*last == NULL) {", "    p->link = p;                               /* 只有一個節點：自己接自己 */", "    *last = p;", "  } else {", "    p->link = (*last)->link;                   /* 先接上原本的第一個 */", "    (*last)->link = p;                         /* 再讓最後一個指向新節點 */", "  }", "}"],
    insertRear: ["void insertRear(listPointer *last, int x) {", "  insertFront(last, x);                        /* 先插在最前面 */", "  *last = (*last)->link;                       /* last 往前一格，新節點就變成最後一個 */", "}"],
    insertAfter: ["void insertAfter(listPointer *last, listPointer prev, int x) {", "  listPointer p = getNode();", "  p->data = x;", "  p->link = prev->link;                        /* 先接後面 */", "  prev->link = p;                              /* 再接前面 */", "  if (prev == *last) *last = p;                /* 接在最後一個後面：新節點變成 last */", "}"],
    cdelete: ["int cdelete(listPointer *last, int x) {", "  if (*last == NULL) return 0;", "  listPointer prev = *last, cur = (*last)->link; /* prev 從 last 出發，第一個也有前一個 */", "  while (cur->data != x) {", "    if (cur == *last) return 0;                /* 繞完一圈還沒找到 */", "    prev = cur;", "    cur = cur->link;", "  }", "  if (cur == prev) *last = NULL;               /* 刪掉唯一的節點 */", "  else {", "    prev->link = cur->link;                    /* 前一個跳過 cur */", "    if (cur == *last) *last = prev;            /* 刪的是最後一個：last 往前移 */", "  }", "  retNode(cur);", "  return 1;", "}"],
    cconcat: ["listPointer cconcat(listPointer last1, listPointer last2) {", "  if (last1 == NULL) return last2;", "  if (last2 == NULL) return last1;", "  listPointer first1 = last1->link;            /* 先記住第一串的頭 */", "  last1->link = last2->link;                   /* 第一串的尾接第二串的頭 */", "  last2->link = first1;                        /* 第二串的尾接回第一串的頭 */", "  return last2;                                /* 新的 last 是第二串的最後一個 */", "}"],
    creverse: ["listPointer creverse(listPointer last) {", "  if (last == NULL) return NULL;", "  listPointer first = last->link, prev = last, cur = first, next;", "  do {", "    next = cur->link;                          /* 先記住下一個 */", "    cur->link = prev;                          /* 箭頭反過來 */", "    prev = cur;", "    cur = next;", "  } while (cur != first);                      /* 繞回原本的第一個就停 */", "  return first;                                /* 原本的第一個變成新的 last */", "}"],
    insertFrontWrong: ["void insertFrontWrong(listPointer *last, int x) {", "  listPointer p = getNode();", "  p->data = x;", "  (*last)->link = p;                           /* 錯：先改掉 last->link */", "  p->link = (*last)->link;                     /* 讀到的是 p 自己 */", "}"],
    dinsert: ["void dinsert(nodePointer node, nodePointer newnode) {", "  newnode->llink = node;                       /* 1. 新節點的左邊是 node */", "  newnode->rlink = node->rlink;                /* 2. 新節點的右邊是 node 原本的右邊 */", "  node->rlink->llink = newnode;                /* 3. 原本右邊的節點往左指向新節點 */", "  node->rlink = newnode;                       /* 4. 最後才改 node->rlink */", "}"],
    insertFrontD: ["void insertFrontD(nodePointer header, int x) {", "  dinsert(header, newDNode(x));                /* 插在 header 右邊 = 最前面 */", "}"],
    insertRearD: ["void insertRearD(nodePointer header, int x) {", "  dinsert(header->llink, newDNode(x));         /* 插在最後一個右邊 = 最後面 */", "}"],
    dsearch: ["nodePointer dsearch(nodePointer header, int x) {", "  for (nodePointer p = header->rlink; p != header; p = p->rlink)", "    if (p->data == x) return p;", "  return NULL;                                 /* 繞回 header：找不到 */", "}"],
    ddelete: ["void ddelete(nodePointer header, nodePointer deleted) {", "  if (deleted == header) {", "    printf(\"Deletion of header node not permitted.\n\");", "    return;", "  }", "  deleted->llink->rlink = deleted->rlink;      /* 左邊的節點跳過 deleted */", "  deleted->rlink->llink = deleted->llink;      /* 右邊的節點跳過 deleted */", "  free(deleted);                               /* 指標都改完才 free */", "}"],
    dreverse: ["void dreverse(nodePointer header) {", "  nodePointer p = header, temp;", "  do {", "    temp = p->llink;                           /* 交換 llink 與 rlink */", "    p->llink = p->rlink;", "    p->rlink = temp;", "    p = p->llink;                              /* 交換後 llink 是原本的右邊 */", "  } while (p != header);", "}"],
    dconcat: ["void dconcat(nodePointer h1, nodePointer h2) {", "  if (h2->rlink == h2) return;                 /* 第二串是空的 */", "  h1->llink->rlink = h2->rlink;                /* 第一串的尾 → 第二串的頭 */", "  h2->rlink->llink = h1->llink;                /* 第二串的頭 ← 第一串的尾 */", "  h2->llink->rlink = h1;                       /* 第二串的尾 → h1 */", "  h1->llink = h2->llink;                       /* h1 ← 第二串的尾 */", "  h2->llink = h2->rlink = h2;                  /* h2 變回空串列 */", "}"],
    dinsertWrong: ["void dinsertWrong(nodePointer node, nodePointer newnode) {", "  node->rlink = newnode;                       /* 錯：太早改，原本的右邊沒人記得 */", "  newnode->llink = node;", "  newnode->rlink = node->rlink;                /* 讀到的是 newnode 自己 */", "  node->rlink->llink = newnode;                /* newnode->llink 也變成自己 */", "}"]
  };
  /* SRC-END */

  // 找出含有某段文字的行號（從 1 開始），避免手寫行號對不上
  const at = (code, text, nth = 0) => {
    let k = -1;
    for (let i = 0; i <= nth; i++) k = code.findIndex((l, j) => j > k && l.includes(text));
    return k + 1;
  };
  const join = (...parts) => parts.reduce((a, p, i) => (i ? a.concat([""], p) : p.slice()), []);
  const CODE = {
    sFront: SRC.insertFront, sFrontW: SRC.insertFrontWrong,
    sRear: join(SRC.insertFront, SRC.insertRear), sRearW: join(SRC.insertFrontWrong, SRC.insertRear),
    sAfter: SRC.insertAfter, sDel: SRC.cdelete, sCat: SRC.cconcat, sRev: SRC.creverse,
    dFront: join(SRC.insertFrontD, SRC.dinsert), dFrontW: join(SRC.insertFrontD, SRC.dinsertWrong),
    dRear: join(SRC.insertRearD, SRC.dinsert), dRearW: join(SRC.insertRearD, SRC.dinsertWrong),
    dAfter: join(SRC.dsearch, SRC.dinsert), dAfterW: join(SRC.dsearch, SRC.dinsertWrong),
    dDel: join(SRC.dsearch, SRC.ddelete), dCat: SRC.dconcat, dRev: SRC.dreverse,
  };

  // ===================================================================
  // 共用的畫圖工具：model → Frame 的 nodes / edges / pointers
  // model = { mode: "single" | "double", L: [{id, v, grp, hdr}], link | ll + rl,
  //           float: { id: {after | before | x} }, st, est: {"id.f": state}, ptr: {名稱: id} }
  // ===================================================================
  const C = { ROWY: 158, FY: 70, X0: 110, DX: 80, GAP: 34, NW: 48, NH: 34 };
  const HW = C.NW / 2, HH = C.NH / 2;

  function layout(m) {
    const rowY = m.rowY || C.ROWY, fy = m.floatY || C.FY, x0 = m.x0 || C.X0, dx = m.dx || C.DX, fl = m.float || {};
    const pos = {};
    let slot = 0, gap = 0, pg = null;
    m.L.forEach((e) => {
      if (fl[e.id]) return;
      if (pg !== null && e.grp !== pg) gap += C.GAP;
      pg = e.grp;
      pos[e.id] = { x: x0 + slot * dx + gap, y: rowY, slot, float: false };
      slot++;
    });
    m.L.forEach((e) => {
      const f = fl[e.id];
      if (!f) return;
      let x = f.x;
      if (f.after) x = pos[f.after].x + dx / 2;
      if (f.before) x = pos[f.before].x - dx / 2;
      pos[e.id] = { x, y: fy, slot: null, float: true };
    });
    return pos;
  }

  // 兩個節點之間沒有別的（排在橫列上的）節點，就畫成直線
  function adjacent(pos, a, b) {
    const pa = pos[a], pb = pos[b];
    if (!pa.float && !pb.float) return Math.abs(pa.slot - pb.slot) === 1;
    const lo = Math.min(pa.x, pb.x), hi = Math.max(pa.x, pb.x);
    return !Object.values(pos).some((p) => !p.float && p.x > lo + 1 && p.x < hi - 1);
  }

  // 同一類回繞的邊在水平方向重疊時，往下多繞一層，避免線疊在一起
  function assignLevels(wraps) {
    const placed = {};
    wraps.slice().sort((a, b) => (a.hi - a.lo) - (b.hi - b.lo)).forEach((w) => {
      const list = placed[w.cls] = placed[w.cls] || [];
      let k = 0;
      while (list.some((o) => o.k === k && o.lo < w.hi && w.lo < o.hi)) k++;
      w.k = k;
      list.push(w);
    });
  }

  function routeSingle(m, pos, s, t, wrap) {
    const ps = pos[s], pt = pos[t], rowY = m.rowY || C.ROWY;
    if (!wrap) {
      return pt.x > ps.x ? [[ps.x + HW, ps.y], [pt.x - HW, pt.y]] : [[ps.x - HW, ps.y], [pt.x + HW, pt.y]];
    }
    const k = wrap.k;
    if (wrap.cls === "up") {
      return [[ps.x + HW, ps.y], [ps.x + HW + 14, ps.y], [ps.x + HW + 14, ps.y - 44], [ps.x, ps.y - 44], [ps.x, ps.y - HH]];
    }
    if (s === t) {
      const D = rowY + 70 + 12 * k, xr = ps.x + HW + 14 + 6 * k, xl = ps.x - 10 - 8 * k;
      return [[ps.x + HW, ps.y], [xr, ps.y], [xr, D], [xl, D], [xl, ps.y + HH]];
    }
    const D = rowY + (wrap.cls === "back" ? 70 : 55) + 12 * k;
    const xa = ps.x + 10 + 8 * k, xb = pt.x - 10 - 8 * k;
    return [[xa, ps.y + HH], [xa, D], [xb, D], [xb, pt.y + HH]];
  }

  function routeDouble(m, pos, s, t, dir, wrap) {
    const ps = pos[s], pt = pos[t], rowY = m.rowY || C.ROWY;
    if (!wrap) {
      if (!ps.float && !pt.float) {
        return dir === "R" ? [[ps.x + HW, ps.y - 8], [pt.x - HW, pt.y - 8]] : [[ps.x - HW, ps.y + 8], [pt.x + HW, pt.y + 8]];
      }
      // 和浮起來的節點相連：從上緣／下緣接，兩個方向的線才不會疊在一起
      const sy = ps.float ? ps.y + HH : ps.y - HH, ty = pt.float ? pt.y + HH : pt.y - HH;
      return dir === "R" ? [[ps.x + 4, sy], [pt.x - 22, ty]] : [[ps.x - 4, sy], [pt.x + 22, ty]];
    }
    const k = wrap.k, x = ps.x, y = ps.y;
    if (wrap.cls === "upOuter") return [[x + HW, y - 8], [x + HW + 24, y - 8], [x + HW + 24, y - 50], [x - HW - 24, y - 50], [x - HW - 24, y - 8], [x - HW, y - 8]];
    if (wrap.cls === "upInner") return [[x - HW, y + 8], [x - HW - 12, y + 8], [x - HW - 12, y - 38], [x + HW + 12, y - 38], [x + HW + 12, y + 8], [x + HW, y + 8]];
    if (wrap.cls === "outer") {
      const st = 24 + 8 * k, D = rowY + 66 + 10 * k;
      return [[ps.x + HW, ps.y - 8], [ps.x + HW + st, ps.y - 8], [ps.x + HW + st, D], [pt.x - HW - st, D], [pt.x - HW - st, pt.y - 8], [pt.x - HW, pt.y - 8]];
    }
    const st = 12 + 6 * k, D = rowY + 48 + 8 * k;
    return [[ps.x - HW, ps.y + 8], [ps.x - HW - st, ps.y + 8], [ps.x - HW - st, D], [pt.x + HW + st, D], [pt.x + HW + st, pt.y + 8], [pt.x + HW, pt.y + 8]];
  }

  function build(m) {
    const pos = layout(m);
    const nodes = [], edges = [], pointers = [];
    const st = m.st || {}, est = m.est || {};
    m.L.forEach((e) => {
      nodes.push({ id: e.id, label: e.hdr ? "H" : String(e.v), shape: "box", x: pos[e.id].x, y: pos[e.id].y, w: C.NW, h: C.NH, state: st[e.id] || (e.hdr ? "muted" : "default") });
    });
    // 收集每一條 link，決定直線或回繞
    const links = [];
    const add = (s, f, t) => { if (t != null && pos[s] && pos[t]) links.push({ s, f, t, key: s + "." + f }); };
    if (m.mode === "single") m.L.forEach((e) => add(e.id, "l", m.link[e.id]));
    else m.L.forEach((e) => { add(e.id, "r", m.rl[e.id]); add(e.id, "L", m.ll[e.id]); });
    const wraps = [];
    links.forEach((k) => {
      const ps = pos[k.s], pt = pos[k.t];
      let cls = null;
      if (m.mode === "single") {
        if (k.s === k.t) cls = ps.float ? "up" : "back";
        else if (adjacent(pos, k.s, k.t) && (pt.x > ps.x || m.link[k.t] !== k.s)) cls = null;
        else cls = pt.x <= ps.x ? "back" : "fwd";
        if (cls) {
          const lo = Math.min(ps.x, pt.x) - 20, hi = Math.max(ps.x, pt.x) + (k.s === k.t ? HW + 20 : 20);
          k.wrap = { cls, lo, hi };
        }
      } else {
        k.dir = pt.x > ps.x ? "R" : "L";
        if (k.s === k.t) cls = (ps.float ? (k.f === "r" ? "upOuter" : "upInner") : (k.f === "r" ? "outer" : "inner"));
        else {
          const other = k.f === "r" ? m.ll[k.s] : m.rl[k.s];
          const secondary = other === k.t && ((k.dir === "R" && k.f === "L") || (k.dir === "L" && k.f === "r"));
          if (!adjacent(pos, k.s, k.t) || secondary) cls = k.dir === "R" ? "inner" : "outer";
        }
        if (cls) {
          const pad = cls.indexOf("uter") >= 0 ? HW + 24 : HW + 12;
          k.wrap = { cls, lo: Math.min(ps.x, pt.x) - pad, hi: Math.max(ps.x, pt.x) + pad };
        }
      }
      if (k.wrap) wraps.push(k.wrap);
    });
    assignLevels(wraps);
    links.forEach((k) => {
      const pts = m.mode === "single" ? routeSingle(m, pos, k.s, k.t, k.wrap) : routeDouble(m, pos, k.s, k.t, k.dir, k.wrap);
      const state = est[k.key] || "default";
      const ids = pts.map((p, i) => (i === 0 ? k.key + "#o" : i === pts.length - 1 ? k.key + "#i" : k.key + "#" + i));
      pts.forEach((p, i) => nodes.push({ id: ids[i], label: "", shape: "box", x: p[0], y: p[1], w: 0.01, h: 0.01, state: "ghost" }));
      for (let i = 0; i + 1 < ids.length; i++) edges.push({ from: ids[i], to: ids[i + 1], directed: i === ids.length - 2, state });
    });
    // 指標：同一個節點上的多個指標合併成一個標籤；浮起來的節點標在下方
    const byT = {};
    Object.keys(m.ptr || {}).forEach((name) => {
      const t = m.ptr[name];
      if (t == null || !pos[t]) return;
      (byT[t] = byT[t] || []).push(name);
    });
    Object.keys(byT).forEach((t) => {
      const names = byT[t];
      const hot = names.some((n) => (m.ptrHot || []).indexOf(n) >= 0);
      // 浮起來的節點：右邊沒有節點就標在右側；有自己指向自己的環（往上畫）時標在下方，否則標在上方
      const selfLoop = (id) => links.some((k) => k.s === id && k.t === id);
      const rightmost = !Object.values(pos).some((q) => !q.float && q.x > pos[t].x);
      pointers.push({ id: "p-" + t, label: names.join(", "), target: t, dir: pos[t].float ? (rightmost ? "right" : selfLoop(t) ? "down" : "up") : "up", state: hot ? "active" : "default" });
    });
    return { nodes, edges, pointers, pos };
  }

  // 從外部指標出發走得到哪些節點（單向沿 link；雙向從 header 沿 rlink）
  function reachable(m) {
    const seen = {};
    const go = (id, next) => { while (id != null && !seen[id]) { seen[id] = true; id = next(id); } };
    if (m.mode === "single") { if (m.last != null) go(m.last, (id) => m.link[id]); }
    else m.L.filter((e) => e.hdr).forEach((h) => go(h.id, (id) => m.rl[id]));
    return seen;
  }

  // ===================================================================
  // 互動動畫
  // ===================================================================
  const W = 800, H = 272, MAXS = 7, MAXD = 6;

  register("cdll", function (root) {
    const player = new Player(root, {
      title: "Circular and Doubly Linked Lists 環狀與雙向鏈結串列",
      width: W, height: H, wide: true, code: CODE.sRear,
      legend: [["new", "新節點"], ["compare", "目前節點"], ["visited", "已經走過"], ["active", "剛改的指標"], ["found", "完成"], ["removed", "要刪除／走不到"], ["muted", "header"]],
    });

    let mode = "single", wrong = false, uid = 0;
    let L = [], link = {}, ll = {}, rl = {}, last = null;
    const byId = (id) => L.find((e) => e.id === id);
    const val = (id) => (byId(id).hdr ? "header" : byId(id).v);
    const dataNodes = () => L.filter((e) => !e.hdr);
    const mk = (v, grp = 0, hdr = false) => ({ id: (hdr ? "h" : "n") + uid++, v, grp, hdr });
    const snap = () => JSON.stringify({ L, link, ll, rl, last });
    const restore = (s) => { const o = JSON.parse(s); L = o.L; link = o.link; ll = o.ll; rl = o.rl; last = o.last; };
    const HDR = () => L.find((e) => e.hdr && e.grp === 0);
    const geo = () => (mode === "double" ? { x0: 70, dx: 88 } : { x0: C.X0, dx: C.DX }); // 雙向的兩排箭頭需要寬一點的間隔

    function reset(vals) {
      L = []; link = {}; ll = {}; rl = {}; last = null;
      if (mode === "single") {
        vals.forEach((v) => L.push(mk(v)));
        L.forEach((e, i) => (link[e.id] = L[(i + 1) % L.length].id));
        last = L.length ? L[L.length - 1].id : null;
      } else {
        const h = mk(0, 0, true);
        L.push(h);
        vals.forEach((v) => L.push(mk(v)));
        L.forEach((e, i) => { rl[e.id] = L[(i + 1) % L.length].id; ll[e.id] = L[(i - 1 + L.length) % L.length].id; });
      }
    }

    function frame(caption, line, opt = {}) {
      const m = { mode, L, link, ll, rl, last, x0: geo().x0, dx: geo().dx, float: opt.float, st: Object.assign({}, opt.st), est: opt.est, ptr: opt.ptr || {}, ptrHot: opt.hot };
      if (mode === "single" && !("last" in m.ptr) && !opt.noLast) m.ptr = Object.assign({ last }, m.ptr);
      if (mode === "double" && HDR() && !opt.noHeader) m.ptr = Object.assign({ header: HDR().id }, m.ptr);
      const labels = [];
      if (opt.lost) {
        const seen = reachable(m);
        const lost = L.filter((e) => !seen[e.id] && !(opt.keep || []).includes(e.id));
        lost.forEach((e) => (m.st[e.id] = "removed"));
        if (lost.length) labels.push({ id: "lost", x: W / 2, y: 258, cls: "warn", text: mode === "single" ? "紅色節點：從 last 出發已經走不到了" : "紅色節點：從 header 沿 rlink 往右已經走不到了" });
      }
      const f = build(m);
      if (!L.length) labels.push({ id: "empty", x: W / 2, y: C.ROWY, text: "last = NULL（空串列）" });
      if (wrong) labels.push({ id: "mode", x: W - 14, y: 18, anchor: "end", cls: "warn", text: "錯誤順序示範" });
      return { nodes: f.nodes, edges: f.edges, pointers: f.pointers, labels, caption, line };
    }

    const listText = () => {
      const out = [];
      if (mode === "single") {
        if (last === null) return "（空串列）";
        let p = link[last], g = 0;
        do { out.push(val(p)); p = link[p]; g++; } while (p !== link[last] && g < 20);
        return out.join(" → ") + " →（回到 " + val(link[last]) + "）";
      }
      const h = HDR().id;
      for (let p = rl[h], g = 0; p !== h && g < 20; p = rl[p], g++) out.push(val(p));
      return "header ⇄ " + (out.length ? out.join(" ⇄ ") + " ⇄ header" : "header（空串列）");
    };
    const invOK = () => L.every((e) => rl[ll[e.id]] === e.id && ll[rl[e.id]] === e.id);
    const full = (msg) => [frame(`${iconHTML("alert")} ${msg}`, null)];
    const wrongNote = (r) => { if (wrong) r.push(frame(`${iconHTML("alert")} 錯誤順序只示範插入（前端、尾端${mode === "double" ? "、insert after" : ""}），這個操作照正確寫法執行。`, null)); };

    // ---------------- 環狀單向：insertFront / insertRear ----------------
    function sInsert(v, rear) {
      const c = rear ? (wrong ? CODE.sRearW : CODE.sRear) : (wrong ? CODE.sFrontW : CODE.sFront);
      player.setCode(c);
      const r = new Recorder();
      if (L.length >= MAXS) return full(`示範最多 ${MAXS} 個節點，先刪除幾個或按「重設」。`);
      if (wrong && last === null) return full("空串列時錯誤版本會對 NULL 取值（(*last)->link），先插入幾個節點再看錯誤順序。");
      const before = snap();
      const first = last === null ? null : link[last];
      const e = mk(v);
      if (rear) L.push(e); else L.unshift(e);
      const fl = { [e.id]: last === null ? { x: C.X0 } : rear ? { after: last } : { before: first } };
      const name = rear ? `insertRear(&last, ${v})` : `insertFront(&last, ${v})`;
      const base = (extra) => Object.assign({ float: fl, st: { [e.id]: "new" }, ptr: { p: e.id } }, extra);
      r.push(frame(`${name}：${rear ? "insertRear 先呼叫 insertFront。" : ""}getNode() 拿到一個節點 p（avail 有回收的節點就先用），p->data = ${v}。`, [at(c, "listPointer p = getNode();"), at(c, "p->data = x;")], base()));
      if (wrong) {
        link[last] = e.id;
        r.push(frame(`<code>(*last)-&gt;link = p</code>：<b>先</b>改掉最後一個節點的 link。原本只有 last-&gt;link 記得第一個節點 ${val(first)}，這一改就沒有任何指標指著它了。`, at(c, "(*last)->link = p;"), base({ est: { [last + ".l"]: "active" }, lost: true, keep: [e.id] })));
        link[e.id] = link[last];
        r.push(frame(`<code>p-&gt;link = (*last)-&gt;link</code>：本來想接上原本的第一個，但 last-&gt;link 已經是 p，結果 p 指向自己。`, at(c, "p->link = (*last)->link;"), base({ est: { [e.id + ".l"]: "active" }, lost: true })));
        if (rear) {
          last = e.id;
          r.push(frame(`<code>*last = (*last)-&gt;link</code>：last 移到 p。整條串列只剩 p 一個節點繞自己，其他節點全部遺失，也沒辦法 free（memory leak）。`, at(c, "*last = (*last)->link;"), base({ lost: true, hot: ["last"] })));
        }
        r.push(frame(`錯誤示範結束：改掉一個指標之前，要先確定它原本指的東西有別人記住。下一個操作會從插入前的串列重新開始。`, null, base({ lost: true })));
        restore(before);
        return r.frames;
      }
      if (last === null) {
        link[e.id] = e.id;
        r.push(frame(`串列是空的：<code>p-&gt;link = p</code>，唯一的節點自己接自己，形成一個環。`, at(c, "p->link = p;"), base({ est: { [e.id + ".l"]: "active" } })));
        last = e.id;
        r.push(frame(`<code>*last = p</code>：last 指向這個節點。它同時是第一個也是最後一個（last-&gt;link == last）。`, at(c, "*last = p;"), base({ hot: ["last"] })));
      } else {
        link[e.id] = first;
        r.push(frame(`<code>p-&gt;link = (*last)-&gt;link</code>：last-&gt;link 就是第一個節點 ${val(first)}，新節點<b>先</b>指向它。這時 last-&gt;link 還沒動，原本的環沒有斷。`, at(c, "p->link = (*last)->link;"), base({ est: { [e.id + ".l"]: "active" } })));
        link[last] = e.id;
        r.push(frame(`<code>(*last)-&gt;link = p</code>：<b>再</b>讓最後一個節點 ${val(last)} 指向 p，p 就接進環裡、成為新的第一個。只改 2 個指標，不用走訪，O(1)。`, at(c, "(*last)->link = p;"), base({ est: { [last + ".l"]: "active" } })));
        if (rear) {
          last = e.id;
          r.push(frame(`<code>*last = (*last)-&gt;link</code>：last 往前一格移到 p。環的節點順序沒變，只是「最後一個」換成 p，原本的第一個 ${val(first)} 仍然是 last-&gt;link。這就是尾端插入也 O(1) 的原因。`, at(c, "*last = (*last)->link;"), base({ hot: ["last"] })));
        }
      }
      r.push(frame(`完成：${listText()}，last = ${val(last)}。`, null, { st: { [e.id]: "found" } }));
      return r.frames;
    }

    // ---------------- 環狀單向：insertAfter ----------------
    function sAfter(x, v) {
      const c = CODE.sAfter;
      player.setCode(c);
      const r = new Recorder();
      wrongNote(r);
      if (L.length >= MAXS) return full(`示範最多 ${MAXS} 個節點，先刪除幾個或按「重設」。`);
      const prev = L.find((e) => e.v === x);
      if (!prev) { r.push(frame(`串列裡沒有 ${x}（用 csearch 繞一圈都沒找到），不插入。`, null)); return r.frames; }
      const pid = prev.id, e = mk(v);
      L.splice(L.indexOf(prev) + 1, 0, e);
      const fl = { [e.id]: { after: pid } };
      const base = (extra) => Object.assign({ float: fl, st: { [e.id]: "new", [pid]: "compare" }, ptr: { prev: pid, p: e.id } }, extra);
      r.push(frame(`insertAfter(&last, prev, ${v})：prev 是先用 csearch 找到的 ${x}（找的過程 O(n)）。配置新節點 p。`, [at(c, "listPointer p = getNode();"), at(c, "p->data = x;")], base()));
      link[e.id] = link[pid];
      r.push(frame(`<code>p-&gt;link = prev-&gt;link</code>：先接後面，p 指向 ${val(link[pid])}。`, at(c, "p->link = prev->link;"), base({ est: { [e.id + ".l"]: "active" } })));
      link[pid] = e.id;
      r.push(frame(`<code>prev-&gt;link = p</code>：再接前面，${x} 改指向 p。`, at(c, "prev->link = p;"), base({ est: { [pid + ".l"]: "active" } })));
      if (pid === last) {
        last = e.id;
        r.push(frame(`prev 原本是 last：新節點接在最後一個後面，它才是新的最後一個，所以 <code>*last = p</code>。忘了這行，last 就不再指著最後一個節點。`, at(c, "if (prev == *last) *last = p;"), base({ hot: ["last"] })));
      } else {
        r.push(frame(`prev 不是 last，last 不用改。`, at(c, "if (prev == *last) *last = p;"), base()));
      }
      r.push(frame(`完成：${listText()}。`, null, { st: { [e.id]: "found" } }));
      return r.frames;
    }

    // ---------------- 環狀單向：cdelete ----------------
    function sDelete(x) {
      const c = CODE.sDel;
      player.setCode(c);
      const r = new Recorder();
      wrongNote(r);
      if (last === null) { r.push(frame(`串列是空的，回傳 0。`, at(c, "if (*last == NULL) return 0;"))); return r.frames; }
      let prev = last, cur = link[last];
      const seen = {};
      const P = () => ({ prev, cur });
      r.push(frame(`cdelete(&last, ${x})：prev 從 last 出發、cur 從第一個出發。因為是環，第一個節點的前一個就是 last，不用像單向串列那樣特別處理「刪第一個」。`, at(c, "listPointer prev = *last, cur = (*last)->link;"), { ptr: P(), st: { [cur]: "compare" } }));
      while (byId(cur).v !== x) {
        if (cur === last) {
          r.push(frame(`cur 已經是 last，繞完一圈都沒找到 ${x}，回傳 0，串列不變。`, at(c, "if (cur == *last) return 0;"), { ptr: P(), st: Object.assign({}, seen, { [cur]: "compare" }) }));
          return r.frames;
        }
        seen[cur] = "visited";
        r.push(frame(`${val(cur)} ≠ ${x}，cur 還不是 last，prev 和 cur 一起往後移。`, [at(c, "while (cur->data != x)"), at(c, "prev = cur;"), at(c, "cur = cur->link;")], { ptr: P(), st: Object.assign({}, seen, { [cur]: "compare" }) }));
        prev = cur; cur = link[cur];
      }
      r.push(frame(`找到 ${x}，就是要刪的 cur；prev（${val(prev)}）是它的前一個。`, at(c, "while (cur->data != x)"), { ptr: P(), st: Object.assign({}, seen, { [cur]: "removed" }) }));
      if (cur === prev) {
        last = null;
        L = L.filter((e) => e.id !== cur); delete link[cur];
        r.push(frame(`cur == prev：它是唯一的節點（自己接自己），刪掉後串列變空，<code>*last = NULL</code>，再 retNode 還給 avail。`, [at(c, "if (cur == prev) *last = NULL;"), at(c, "retNode(cur);")], { noLast: true }));
        return r.frames;
      }
      const fl = { [cur]: { after: prev } };
      link[prev] = link[cur];
      r.push(frame(`<code>prev-&gt;link = cur-&gt;link</code>：${val(prev)} 直接跳過 ${x}，指向 ${val(link[cur])}。（畫面上把 ${x} 抬起來，方便看出它已經不在環裡。）`, at(c, "prev->link = cur->link;"), { float: fl, ptr: P(), st: { [cur]: "removed", [prev]: "compare" }, est: { [prev + ".l"]: "active" } }));
      if (cur === last) {
        last = prev;
        r.push(frame(`刪的是最後一個：<code>*last = prev</code>，last 往前移到 ${val(prev)}。這一步漏掉的話，last 會指著已經還回去的節點。`, at(c, "if (cur == *last) *last = prev;"), { float: fl, ptr: P(), st: { [cur]: "removed" }, hot: ["last"] }));
      }
      L = L.filter((e) => e.id !== cur); delete link[cur];
      r.push(frame(`<code>retNode(cur)</code>：節點還給 available space list。改指標只要 O(1)，但找到 ${x} 最多要繞一圈 O(n)。結果：${listText()}。`, at(c, "retNode(cur);"), {}));
      return r.frames;
    }

    // ---------------- 環狀單向：cconcat ----------------
    function sConcat() {
      const c = CODE.sCat;
      player.setCode(c);
      const r = new Recorder();
      wrongNote(r);
      if (L.length + 2 > MAXS) return full(`串接會再加上第二串 70 → 80，畫面最多 ${MAXS} 個節點，先刪到 ${MAXS - 2} 個以下。`);
      const b1 = mk(70, 1), b2 = mk(80, 1);
      L.push(b1, b2);
      link[b1.id] = b2.id; link[b2.id] = b1.id;
      const last1 = last, last2 = b2.id;
      r.push(frame(`cconcat(last1, last2)：右邊是第二串 70 → 80。兩串都只用指向最後一個節點的指標表示。`, at(c, "listPointer cconcat("), { noLast: true, ptr: { last1, last2 } }));
      if (last1 === null) {
        last = last2; L.forEach((e) => (e.grp = 0));
        r.push(frame(`第一串是空的，直接回傳 last2。`, at(c, "if (last1 == NULL) return last2;"), {}));
        return r.frames;
      }
      const first1 = link[last1];
      r.push(frame(`<code>first1 = last1-&gt;link</code>：<b>先</b>記住第一串的頭 ${val(first1)}。下一行會改掉 last1-&gt;link，不先存起來就找不到它了。`, at(c, "listPointer first1 = last1->link;"), { noLast: true, ptr: { last1, last2, first1 } }));
      link[last1] = link[last2];
      r.push(frame(`<code>last1-&gt;link = last2-&gt;link</code>：第一串的尾 ${val(last1)} 接到第二串的頭 70。`, at(c, "last1->link = last2->link;"), { noLast: true, ptr: { last1, last2, first1 }, est: { [last1 + ".l"]: "active" } }));
      link[last2] = first1;
      r.push(frame(`<code>last2-&gt;link = first1</code>：第二串的尾 80 接回第一串的頭 ${val(first1)}，兩個環合成一個。`, at(c, "last2->link = first1;"), { noLast: true, ptr: { last1, last2, first1 }, est: { [last2 + ".l"]: "active" } }));
      last = last2;
      L.forEach((e) => (e.grp = 0));
      r.push(frame(`回傳 last2：新的最後一個是 80。只改 2 個 link、不用走訪任何一串，O(1)。如果只有指向第一個節點的指標，要先走到第一串的尾巴，就變成 O(n)。結果：${listText()}。`, at(c, "return last2;"), { hot: ["last"] }));
      return r.frames;
    }

    // ---------------- 環狀單向：creverse ----------------
    function sReverse() {
      const c = CODE.sRev;
      player.setCode(c);
      const r = new Recorder();
      wrongNote(r);
      if (last === null) { r.push(frame(`串列是空的，回傳 NULL。`, at(c, "if (last == NULL) return NULL;"))); return r.frames; }
      const first = link[last];
      let prev = last, cur = first, next = null, round = 0;
      const done = {};
      const st = () => Object.assign({}, done, { [cur]: "compare" });
      r.push(frame(`creverse(last)：first 記住原本的第一個（反轉後它會變成最後一個）。prev 從 last 出發，因為環裡第一個節點的前一個就是 last。`, at(c, "listPointer first = last->link, prev = last, cur = first, next;"), { ptr: { first, prev, cur }, st: st() }));
      do {
        round++;
        next = link[cur];
        r.push(frame(`第 ${round} 輪：<code>next = cur-&gt;link</code>，先記住 ${val(cur)} 的下一個（${val(next)}）。`, at(c, "next = cur->link;"), { ptr: { first, prev, cur, next }, st: st() }));
        link[cur] = prev;
        r.push(frame(`<code>cur-&gt;link = prev</code>：${val(cur)} 的箭頭反過來，指向 ${val(prev)}。`, at(c, "cur->link = prev;"), { ptr: { first, prev, cur, next }, st: st(), est: { [cur + ".l"]: "active" } }));
        done[cur] = "found";
        prev = cur; cur = next;
        r.push(frame(cur === first ? `prev、cur 往後移；cur 回到 first，do-while 結束。每個節點處理一次，O(n)。` : `<code>prev = cur; cur = next;</code>：往後移一格。`, [at(c, "prev = cur;"), at(c, "cur = next;"), at(c, "} while (cur != first);")], { ptr: { first, prev, cur }, st: Object.assign({}, done) }));
      } while (cur !== first);
      last = first;
      L.reverse();
      r.push(frame(`回傳 first：原本的第一個 ${val(first)} 變成新的 last，呼叫端要寫 <code>last = creverse(last)</code>。結果：${listText()}。`, at(c, "return first;"), { st: Object.fromEntries(L.map((e) => [e.id, "found"])), hot: ["last"] }));
      return r.frames;
    }

    // ---------------- 雙向環狀：dinsert（前端、尾端、insert after） ----------------
    function dInsert(kind, x, v) {
      const c = kind === "front" ? (wrong ? CODE.dFrontW : CODE.dFront) : kind === "rear" ? (wrong ? CODE.dRearW : CODE.dRear) : (wrong ? CODE.dAfterW : CODE.dAfter);
      player.setCode(c);
      const r = new Recorder();
      if (dataNodes().length >= MAXD) return full(`示範最多 ${MAXD} 個資料節點，先刪除幾個或按「重設」。`);
      const h = HDR().id;
      let node;
      if (kind === "front") {
        node = h;
        r.push(frame(`insertFrontD(header, ${v})：插在 header 的右邊，就是插在最前面。`, at(c, "dinsert(header, newDNode(x));"), {}));
      } else if (kind === "rear") {
        node = ll[h];
        r.push(frame(`insertRearD(header, ${v})：header-&gt;llink 就是最後一個節點（${val(node)}），插在它右邊就是插在最後面，不用走訪。`, at(c, "dinsert(header->llink, newDNode(x));"), { st: { [node]: "compare" }, ptr: { node } }));
      } else {
        const seen = {};
        let p = rl[h];
        r.push(frame(`先用 dsearch 找 ${x}：p 從 header-&gt;rlink 出發，繞回 header 就代表找不到。`, at(c, "for (nodePointer p = header->rlink; p != header; p = p->rlink)"), { ptr: { p }, st: p !== h ? { [p]: "compare" } : {} }));
        while (p !== h && byId(p).v !== x) {
          seen[p] = "visited";
          p = rl[p];
          r.push(frame(`不是 ${x}，p 沿 rlink 往右走。`, at(c, "for (nodePointer p = header->rlink; p != header; p = p->rlink)"), { ptr: { p }, st: Object.assign({}, seen, p !== h ? { [p]: "compare" } : {}) }));
        }
        if (p === h) { r.push(frame(`p 繞回 header，找不到 ${x}，不插入。`, at(c, "return NULL;"), { st: seen })); return r.frames; }
        node = p;
        r.push(frame(`找到 ${x}，呼叫 dinsert(node, newnode)：新節點插在它右邊。`, at(c, "if (p->data == x) return p;"), { st: { [node]: "compare" }, ptr: { node } }));
      }
      const before = snap();
      const e = mk(v);
      L.splice(L.findIndex((q) => q.id === node) + 1, 0, e);
      const q = rl[node];
      const fl = { [e.id]: { after: node } };
      const base = (extra) => Object.assign({ float: fl, st: { [e.id]: "new", [node]: "compare" }, ptr: { node, newnode: e.id } }, extra);
      if (wrong) {
        rl[node] = e.id;
        r.push(frame(`<code>node-&gt;rlink = newnode</code>：<b>先</b>改 node-&gt;rlink。${q === h ? "原本 node-&gt;rlink 是 header，現在從最後一個節點往右再也繞不回 header" : "原本右邊的 " + val(q) + " 已經沒有任何 rlink 指著它，從 header 往右走不到了（只剩它自己的 llink 還指著 node）"}。`, at(c, "node->rlink = newnode;"), base({ est: { [node + ".r"]: "active" }, lost: true, keep: [e.id] })));
        ll[e.id] = node;
        r.push(frame(`<code>newnode-&gt;llink = node</code>：這行本身沒問題。`, at(c, "newnode->llink = node;"), base({ est: { [e.id + ".L"]: "active" }, lost: true })));
        rl[e.id] = rl[node];
        r.push(frame(`<code>newnode-&gt;rlink = node-&gt;rlink</code>：node-&gt;rlink 已經是 newnode，所以 newnode 的右邊指向自己。`, at(c, "newnode->rlink = node->rlink;"), base({ est: { [e.id + ".r"]: "active" }, lost: true })));
        ll[rl[node]] = e.id;
        r.push(frame(`<code>node-&gt;rlink-&gt;llink = newnode</code>：node-&gt;rlink 是 newnode，結果把 newnode-&gt;llink 也改成自己。${val(q)}-&gt;llink 還指著 node，不變式 node-&gt;rlink-&gt;llink == node 不成立了。`, at(c, "node->rlink->llink = newnode;"), base({ est: { [e.id + ".L"]: "active" }, lost: true })));
        r.push(frame(`錯誤示範結束：從 header 往右走會在 newnode 原地打轉，後半段遺失。規則：<b>node-&gt;rlink 要最後才改</b>，因為前面的步驟都要用到它原本的值。下一個操作會從插入前的串列重新開始。`, null, base({ lost: true })));
        restore(before);
        return r.frames;
      }
      r.push(frame(`newDNode(${v}) 配置新節點，llink、rlink 先是 NULL。要改的 4 個指標：newnode 的兩個、node-&gt;rlink、右邊節點 ${val(q)} 的 llink。`, at(c, "void dinsert(nodePointer node, nodePointer newnode) {"), base({ ptr: { node, newnode: e.id } })));
      ll[e.id] = node;
      r.push(frame(`① <code>newnode-&gt;llink = node</code>：新節點的左邊是 ${val(node)}。只改新節點自己的欄位，原本的串列完全沒動，最安全。`, at(c, "newnode->llink = node;"), base({ est: { [e.id + ".L"]: "active" }, ptr: { node, newnode: e.id } })));
      rl[e.id] = rl[node];
      r.push(frame(`② <code>newnode-&gt;rlink = node-&gt;rlink</code>：新節點的右邊是 ${val(q)}。這行要<b>讀</b> node-&gt;rlink，所以一定要在 ④ 之前。`, at(c, "newnode->rlink = node->rlink;"), base({ est: { [e.id + ".r"]: "active" }, ptr: { node, newnode: e.id } })));
      ll[q] = e.id;
      r.push(frame(`③ <code>node-&gt;rlink-&gt;llink = newnode</code>：node-&gt;rlink 還是 ${val(q)}，把它的 llink 改成新節點。這行也透過 node-&gt;rlink 找到 ${val(q)}，同樣要在 ④ 之前。`, at(c, "node->rlink->llink = newnode;"), base({ est: { [q + ".L"]: "active" }, ptr: { node, newnode: e.id } })));
      rl[node] = e.id;
      r.push(frame(`④ <code>node-&gt;rlink = newnode</code>：最後才改 node-&gt;rlink。前三行都用完它原本的值了，現在改不會讓任何節點遺失。`, at(c, "node->rlink = newnode;"), base({ est: { [node + ".r"]: "active" } })));
      r.push(frame(`完成：${listText()}。${invOK() ? "每個節點都滿足 p-&gt;llink-&gt;rlink == p == p-&gt;rlink-&gt;llink。" : ""}不管插在哪裡都是同一個 dinsert，header 讓「最前面」「最後面」「空串列」都不用特判，O(1)。`, null, { st: { [e.id]: "found" } }));
      return r.frames;
    }

    // ---------------- 雙向環狀：ddelete ----------------
    function dDelete(x) {
      const c = CODE.dDel;
      player.setCode(c);
      const r = new Recorder();
      wrongNote(r);
      const h = HDR().id, seen = {};
      let p = rl[h];
      r.push(frame(`先用 dsearch 找 ${x}。`, at(c, "for (nodePointer p = header->rlink; p != header; p = p->rlink)"), { ptr: { p }, st: p !== h ? { [p]: "compare" } : {} }));
      while (p !== h && byId(p).v !== x) {
        seen[p] = "visited";
        p = rl[p];
        r.push(frame(`不是 ${x}，p 往右走。`, at(c, "for (nodePointer p = header->rlink; p != header; p = p->rlink)"), { ptr: { p }, st: Object.assign({}, seen, p !== h ? { [p]: "compare" } : {}) }));
      }
      if (p === h) { r.push(frame(`繞回 header，找不到 ${x}，不刪除。（header 本身不能刪：ddelete 會擋下 deleted == header。）`, at(c, "return NULL;"), { st: seen })); return r.frames; }
      const d = p, a = ll[d], b = rl[d];
      r.push(frame(`找到 ${x}，呼叫 ddelete(header, deleted)。雙向串列的節點自己知道前一個（${val(a)}）和後一個（${val(b)}），不用再從頭找前一個。`, at(c, "if (p->data == x) return p;"), { st: { [d]: "removed" }, ptr: { deleted: d } }));
      r.push(frame(`deleted 不是 header，可以刪。`, at(c, "if (deleted == header) {"), { st: { [d]: "removed" }, ptr: { deleted: d } }));
      const fl = { [d]: { after: a } };
      rl[a] = b;
      r.push(frame(`<code>deleted-&gt;llink-&gt;rlink = deleted-&gt;rlink</code>：左邊的 ${val(a)} 往右直接跳到 ${val(b)}。`, at(c, "deleted->llink->rlink = deleted->rlink;"), { float: fl, st: { [d]: "removed" }, ptr: { deleted: d }, est: { [a + ".r"]: "active" } }));
      ll[b] = a;
      r.push(frame(`<code>deleted-&gt;rlink-&gt;llink = deleted-&gt;llink</code>：右邊的 ${val(b)} 往左直接跳到 ${val(a)}。這兩行只讀 deleted 自己的欄位，誰先誰後都可以。`, at(c, "deleted->rlink->llink = deleted->llink;"), { float: fl, st: { [d]: "removed" }, ptr: { deleted: d }, est: { [b + ".L"]: "active" } }));
      L = L.filter((e) => e.id !== d); delete rl[d]; delete ll[d];
      r.push(frame(`<code>free(deleted)</code>：指標都改完才 free；如果先 free，前兩行讀 deleted-&gt;llink、deleted-&gt;rlink 就是讀已釋放的記憶體。給定節點後刪除只要 O(1)。結果：${listText()}。`, at(c, "free(deleted);"), {}));
      return r.frames;
    }

    // ---------------- 雙向環狀：dconcat ----------------
    function dConcat() {
      const c = CODE.dCat;
      player.setCode(c);
      const r = new Recorder();
      wrongNote(r);
      if (dataNodes().length > MAXD - 2) return full(`串接會再加上第二串（header、70、80），畫面放不下，先刪到 ${MAXD - 2} 個資料節點以下。`);
      const h1 = HDR().id;
      const b1 = mk(70, 1), b2 = mk(80, 1), h2 = mk(0, 1, true);
      L.push(b1, b2, h2);
      rl[h2.id] = b1.id; rl[b1.id] = b2.id; rl[b2.id] = h2.id;
      ll[b1.id] = h2.id; ll[b2.id] = b1.id; ll[h2.id] = b2.id;
      const t1 = ll[h1];
      const P = { h1, h2: h2.id };
      r.push(frame(`dconcat(h1, h2)：右邊是第二串（它的 header 畫在右端，一樣是環）。目標：把第二串的節點接到第一串後面。`, at(c, "void dconcat(nodePointer h1, nodePointer h2) {"), { noHeader: true, ptr: P }));
      rl[t1] = b1.id;
      r.push(frame(`<code>h1-&gt;llink-&gt;rlink = h2-&gt;rlink</code>：第一串的尾（${val(t1)}）往右接到第二串的頭 70。`, at(c, "h1->llink->rlink = h2->rlink;"), { noHeader: true, ptr: P, est: { [t1 + ".r"]: "active" } }));
      ll[b1.id] = t1;
      r.push(frame(`<code>h2-&gt;rlink-&gt;llink = h1-&gt;llink</code>：70 往左接回 ${val(t1)}。`, at(c, "h2->rlink->llink = h1->llink;"), { noHeader: true, ptr: P, est: { [b1.id + ".L"]: "active" } }));
      rl[b2.id] = h1;
      r.push(frame(`<code>h2-&gt;llink-&gt;rlink = h1</code>：第二串的尾 80 往右繞回 h1。`, at(c, "h2->llink->rlink = h1;"), { noHeader: true, ptr: P, est: { [b2.id + ".r"]: "active" } }));
      ll[h1] = b2.id;
      r.push(frame(`<code>h1-&gt;llink = h2-&gt;llink</code>：h1 的左邊改成 80。h1-&gt;llink 放在最後改，因為第一行還要用它找到第一串的尾。`, at(c, "h1->llink = h2->llink;"), { noHeader: true, ptr: P, est: { [h1 + ".L"]: "active" } }));
      rl[h2.id] = h2.id; ll[h2.id] = h2.id;
      r.push(frame(`<code>h2-&gt;llink = h2-&gt;rlink = h2</code>：h2 變回空串列，左右都指向自己（畫面上把它抬起來）。共改 6 個指標，和兩串長度無關，O(1)。`, at(c, "h2->llink = h2->rlink = h2;"), { noHeader: true, ptr: P, float: { [h2.id]: { x: layout(Object.assign({ L, float: {} }, geo()))[h2.id].x - 60 } }, est: { [h2.id + ".r"]: "active", [h2.id + ".L"]: "active" } }));
      L = L.filter((e) => e.id !== h2.id); delete rl[h2.id]; delete ll[h2.id];
      L.forEach((e) => (e.grp = 0));
      r.push(frame(`完成：${listText()}。（空的 h2 之後不再畫出。）`, null, {}));
      return r.frames;
    }

    // ---------------- 雙向環狀：dreverse ----------------
    function dReverse() {
      const c = CODE.dRev;
      player.setCode(c);
      const r = new Recorder();
      wrongNote(r);
      const h = HDR().id, done = {};
      let p = h, temp;
      r.push(frame(`dreverse(header)：反轉雙向串列不用改節點順序，只要把<b>每個節點（包含 header）</b>的 llink 和 rlink 對調。p 從 header 出發。`, at(c, "nodePointer p = header, temp;"), { ptr: { p } }));
      do {
        temp = ll[p];
        r.push(frame(`<code>temp = p-&gt;llink</code>：先存 ${val(p)} 的 llink（指向 ${val(temp)}）。`, at(c, "temp = p->llink;"), { ptr: { p, temp }, st: Object.assign({}, done, { [p]: "compare" }) }));
        ll[p] = rl[p];
        r.push(frame(`<code>p-&gt;llink = p-&gt;rlink</code>：${val(p)} 的 llink 改成原本的右邊 ${val(rl[p])}（這時兩個欄位暫時指向同一個節點）。`, at(c, "p->llink = p->rlink;"), { ptr: { p, temp }, st: Object.assign({}, done, { [p]: "compare" }), est: { [p + ".L"]: "active" } }));
        rl[p] = temp;
        r.push(frame(`<code>p-&gt;rlink = temp</code>：rlink 改成原本的左邊 ${val(temp)}，${val(p)} 的兩個方向對調完成。`, at(c, "p->rlink = temp;"), { ptr: { p, temp }, st: Object.assign({}, done, { [p]: "compare" }), est: { [p + ".r"]: "active" } }));
        done[p] = "found";
        p = ll[p];
        r.push(frame(p === h ? `<code>p = p-&gt;llink</code> 回到 header，do-while 結束。每個節點做一次，O(n)。` : `<code>p = p-&gt;llink</code>：交換後 llink 是原本的右邊，所以 p 往原本的右邊走到 ${val(p)}。`, [at(c, "p = p->llink;"), at(c, "} while (p != header);")], { ptr: { p }, st: Object.assign({}, done) }));
      } while (p !== h);
      const hd = L.filter((e) => e.hdr), dn = L.filter((e) => !e.hdr).reverse();
      L = hd.concat(dn);
      r.push(frame(`把畫面依新的順序重排：${listText()}。${invOK() ? "不變式仍然成立。" : ""}`, null, { st: Object.fromEntries(dn.map((e) => [e.id, "found"])) }));
      return r.frames;
    }

    // ---------------- 控制列 ----------------
    const inV = ui.input(player, { placeholder: "新值", value: "50", width: 56 });
    const inX = ui.input(player, { placeholder: "x", value: "20", width: 48 });
    inV.title = "新值（插入用）"; inX.title = "x（insert after x、delete x 用）";
    const num = (el) => ui.int(el, { min: 0, max: 99 });
    const bad = (what) => player.load([frame(`${iconHTML("alert")} 請在「${what}」輸入 0～99 的整數。`, null)], { autoplay: false });
    const run = (fn) => player.load(fn());
    ui.button(player, "前端插入", () => { const v = num(inV); if (v === null) return bad("新值"); run(() => (mode === "single" ? sInsert(v, false) : dInsert("front", null, v))); });
    ui.button(player, "尾端插入", () => { const v = num(inV); if (v === null) return bad("新值"); run(() => (mode === "single" ? sInsert(v, true) : dInsert("rear", null, v))); }, "ghost");
    ui.button(player, "insert after x", () => {
      const v = num(inV), x = num(inX);
      if (v === null) return bad("新值");
      if (x === null) return bad("x");
      run(() => (mode === "single" ? sAfter(x, v) : dInsert("after", x, v)));
    }, "ghost");
    ui.button(player, "delete x", () => { const x = num(inX); if (x === null) return bad("x"); run(() => (mode === "single" ? sDelete(x) : dDelete(x))); }, "ghost");
    ui.button(player, "串接", () => run(() => (mode === "single" ? sConcat() : dConcat())), "ghost");
    ui.button(player, "反轉", () => run(() => (mode === "single" ? sReverse() : dReverse())), "ghost");
    ui.button(player, "重設", () => { reset([10, 20, 30, 40]); player.setCode(mode === "single" ? CODE.sRear : CODE.dFront); player.load([frame(`重設為 ${listText()}。`, null)], { autoplay: false }); }, "ghost");
    const modeBtn = ui.button(player, "", () => {
      mode = mode === "single" ? "double" : "single";
      setLabels();
      reset([10, 20, 30, 40]);
      player.setCode(mode === "single" ? CODE.sRear : CODE.dFront);
      player.load([frame(mode === "single"
        ? `環狀單向串列：最後一個節點接回第一個，外部只留一個 <b>last</b> 指標；last-&gt;link 就是第一個節點。`
        : `雙向環狀串列（有 header）：上排箭頭是 rlink（往右）、下排是 llink（往左）；header 不存資料，最後一個的 rlink 繞回 header，header 的 llink 繞到最後一個。`, null)], { autoplay: false });
    }, "ghost");
    const wrongBtn = ui.button(player, "", () => {
      wrong = !wrong;
      setLabels();
      player.load([frame(wrong
        ? `${iconHTML("alert")} 已開啟錯誤順序示範：按「前端插入」「尾端插入」${mode === "double" ? "或「insert after x」" : ""}，看指標順序寫錯時哪些節點會變得走不到。示範完串列會還原。`
        : `已關閉錯誤順序示範，插入照正確順序執行。`, null)], { autoplay: false });
    }, "ghost");
    function setLabels() {
      modeBtn.textContent = mode === "single" ? "結構：環狀單向（last）" : "結構：雙向環狀（header）";
      wrongBtn.textContent = wrong ? "錯誤順序示範：開" : "錯誤順序示範：關";
    }
    setLabels();
    [inV, inX].forEach((el) => el.addEventListener("keydown", (e) => e.key === "Enter" && player.toolbar.querySelector(".vop").click()));

    reset([10, 20, 30, 40]);
    const demo = sInsert(50, true);
    demo[0].caption = iconHTML("play") + " 按播放看 <b>insertRear(&amp;last, 50)</b>：只靠一個 last 指標，尾端插入也是 O(1)。上方可以切換成<b>雙向環狀（header）</b>，或開啟<b>錯誤順序示範</b>看指標順序寫錯會怎樣。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const fig = (m, extra) => {
    const f = build(Object.assign({ st: {}, est: {}, ptr: {} }, m));
    return Object.assign({ nodes: f.nodes, edges: f.edges, pointers: f.pointers, labels: [] }, extra(f.pos));
  };
  const nodesOf = (vals, grp = 0, pre = "f") => vals.map((v, i) => ({ id: pre + i, v, grp, hdr: v === "H" }));
  const ring = (ids) => Object.fromEntries(ids.map((id, i) => [id, ids[(i + 1) % ids.length]]));
  const ringBack = (ids) => Object.fromEntries(ids.map((id, i) => [id, ids[(i - 1 + ids.length) % ids.length]]));

  // 圖 1：環狀單向串列與 last 指標
  figure("cll-last-pointer", () => {
    const L = nodesOf([10, 20, 30, 40]);
    const ids = L.map((e) => e.id);
    return fig({ mode: "single", L, link: ring(ids), ptr: { "last->link（第一個）": "f0", last: "f3" }, rowY: 110, x0: 150, est: { "f3.l": "active" } }, () => ({
      width: 640, height: 230,
      labels: [
        { id: "a", x: 320, y: 214, text: "最後一個的 link 不是 NULL，而是繞回第一個（橘色）", anchor: "middle" },
      ],
    }));
  });

  // 圖 2：串接兩個環狀串列
  figure("cll-concat", () => {
    const L = nodesOf([10, 20, 30]).concat(nodesOf([70, 80], 1, "g"));
    return fig({ mode: "single", L, link: { f0: "f1", f1: "f2", f2: "g0", g0: "g1", g1: "f0" }, ptr: { first1: "f0", last1: "f2", last2: "g1" }, rowY: 110, x0: 120, est: { "f2.l": "active", "g1.l": "active" } }, (pos) => ({
      width: 640, height: 240,
      labels: [
        { id: "a", x: (pos.f2.x + pos.g0.x) / 2, y: 60, text: "①", anchor: "middle", cls: "strong" },
        { id: "b", x: 320, y: 224, text: "① last1->link = last2->link　② last2->link = first1（橘色是改過的兩條）", anchor: "middle" },
        { id: "c", x: pos.g1.x + 30, y: 166, text: "②", anchor: "middle", cls: "strong" },
      ],
    }));
  });

  // 圖 3：有 header 的雙向環狀串列：一般情況與空串列
  figure("dll-header", () => {
    const A = nodesOf(["H", 10, 20, 30]), B = [{ id: "e0", v: "H", grp: 1, hdr: true }];
    const ids = A.map((e) => e.id);
    const rl = Object.assign(ring(ids), { e0: "e0" }), ll = Object.assign(ringBack(ids), { e0: "e0" });
    return fig({ mode: "double", L: A.concat(B), rl, ll, ptr: { header: "f0", "header ": "e0" }, rowY: 110, x0: 90 }, (pos) => ({
      width: 640, height: 250,
      labels: [
        { id: "a", x: (pos.f0.x + pos.f3.x) / 2, y: 232, text: "(a) 3 個資料節點：上排 rlink 往右、下排 llink 往左", anchor: "middle" },
        { id: "b", x: pos.e0.x, y: 232, text: "(b) 空串列", anchor: "middle" },
        { id: "c", x: pos.e0.x, y: 30, text: "左右都指向自己", anchor: "middle" },
      ],
    }));
  });

  // 圖 4：dinsert 的四個步驟與錯誤順序
  figure("dll-insert-order", () => {
    const L = [{ id: "a", v: 20, grp: 0 }, { id: "n", v: 25, grp: 0 }, { id: "b", v: 30, grp: 0 },
      { id: "c", v: 20, grp: 1 }, { id: "m", v: 25, grp: 1 }, { id: "d", v: 30, grp: 1 }];
    const rl = { a: "n", n: "b", c: "m", m: "m" }, ll = { n: "a", b: "n", m: "m", d: "c" };
    return fig({ mode: "double", L, rl, ll, float: { n: { after: "a" }, m: { after: "c" } }, rowY: 160, x0: 70, dx: 140,
      st: { n: "new", m: "removed", d: "removed" }, est: { "n.L": "active", "n.r": "active", "b.L": "active", "a.r": "active", "c.r": "active" } }, (pos) => ({
      width: 640, height: 262,
      labels: [
        { id: "s4", x: pos.a.x + 12, y: 112, text: "④", anchor: "middle", cls: "strong" },
        { id: "s1", x: pos.a.x + 56, y: 112, text: "①", anchor: "middle", cls: "strong" },
        { id: "s2", x: pos.a.x + 84, y: 112, text: "②", anchor: "middle", cls: "strong" },
        { id: "s3", x: pos.a.x + 128, y: 112, text: "③", anchor: "middle", cls: "strong" },
        { id: "na", x: pos.a.x, y: 194, text: "node", anchor: "middle" },
        { id: "qa", x: pos.b.x, y: 194, text: "q", anchor: "middle" },
        { id: "nc", x: pos.c.x, y: 194, text: "node", anchor: "middle" },
        { id: "qc", x: pos.d.x, y: 194, text: "q", anchor: "middle" },
        { id: "t1", x: pos.n.x, y: 224, text: "(a) 照 ①②③④ 的順序", anchor: "middle", cls: "strong" },
        { id: "o1", x: pos.n.x, y: 246, text: "20 ⇄ 25 ⇄ 30 接好", anchor: "middle" },
        { id: "t2", x: pos.m.x, y: 224, text: "(b) 先做 ④", anchor: "middle", cls: "warn" },
        { id: "w1", x: pos.m.x, y: 246, text: "25 左右都指向自己，30 往右走不到", anchor: "middle" },
      ],
    }));
  });

  // 圖 5：ddelete 改兩個指標
  figure("dll-delete", () => {
    const L = nodesOf([10, 20, 30]);
    return fig({ mode: "double", L, rl: { f0: "f2", f1: "f2" }, ll: { f2: "f0", f1: "f0" }, float: { f1: { after: "f0" } }, rowY: 150, x0: 240, dx: 160,
      st: { f1: "removed" }, est: { "f0.r": "active", "f2.L": "active" } }, (pos) => ({
      width: 640, height: 240,
      labels: [
        { id: "d", x: pos.f1.x, y: 36, text: "deleted", anchor: "middle", cls: "strong" },
        { id: "l1", x: 320, y: 200, text: "上排：deleted->llink->rlink = deleted->rlink（10 往右跳過 20）", anchor: "middle" },
        { id: "l2", x: 320, y: 222, text: "下排：deleted->rlink->llink = deleted->llink（30 往左跳過 20）", anchor: "middle" },
      ],
    }));
  });
})();
