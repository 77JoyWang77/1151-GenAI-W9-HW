/* =====================================================================
   File-System Interface（檔案系統介面與目錄結構）主題的視覺化
   - dir-tree        : 一棵目錄樹，輸入 mkdir / touch / ln / ln -s / rm / rmdir / mv / cat 指令，
                       逐步看 inode 的 link count、symlink 失效（dangling）、路徑解析經過哪些節點
   - open-file-table : per-process fd 表 → system-wide open-file table → in-memory inode，
                       看 open / read / write / lseek / dup / fork / close 怎麼改 offset、refs、open count
   - 靜態圖：fsi-dir-structures、fsi-hard-vs-soft、fsi-access-methods、fsi-permission-bits、fsi-mount
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/file-system-interface.c 原封不動取出
  const CODE_TREE = [
      "/* 路徑解析：從根目錄一段一段找；follow = 最後一段是 symlink 時要不要跟過去 */",
      "int namei(const char *path, int follow, int depth) {",
      "  if (depth > 8) return -2;                       /* 跟了太多層 symlink，可能有環（ELOOP） */",
      "  int cur = 0;                                    /* 只處理絕對路徑：從 / 開始 */",
      "  const char *p = path;",
      "  while (*p == '/') p++;",
      "  while (*p) {",
      "    char comp[12];",
      "    int len = 0;",
      "    while (*p && *p != '/' && len < 11) comp[len++] = *p++;",
      "    comp[len] = '\\0';",
      "    while (*p == '/') p++;",
      "    if (it[cur].type != DIR_T) return -1;         /* 中間這段不是目錄（ENOTDIR） */",
      "    int next = dirlookup(cur, comp);              /* 讀目錄內容，找這個名字 */",
      "    if (next < 0) return -1;                      /* 找不到（ENOENT） */",
      "    if (it[next].type == SYMLINK_T && (follow || *p)) {",
      "      next = namei(it[next].target, 1, depth + 1); /* symlink：改去解析它存的路徑 */",
      "      if (next < 0) return next;                  /* 目標不存在：dangling */",
      "    }",
      "    cur = next;",
      "  }",
      "  return cur;",
      "}",
      "",
      "/* 把路徑拆成「父目錄的 inode」和「最後一段名字」 */",
      "int parentOf(const char *path, char name[12]) {",
      "  const char *slash = strrchr(path, '/');",
      "  char dir[64];",
      "  size_t n = (size_t)(slash - path);",
      "  if (n > 63) n = 63;",
      "  memcpy(dir, path, n);",
      "  dir[n] = '\\0';",
      "  strncpy(name, slash + 1, 11);",
      "  name[11] = '\\0';",
      "  return namei(dir, 1, 0);",
      "}",
      "",
      "int addEntry(int dir, const char *name, int ino) {",
      "  if (it[dir].type != DIR_T || it[dir].n == NENT || dirlookup(dir, name) >= 0) return -1;",
      "  strcpy(it[dir].e[it[dir].n].name, name);",
      "  it[dir].e[it[dir].n++].ino = ino;",
      "  it[ino].nlink++;                                /* 多一個名字指向它 */",
      "  return 0;",
      "}",
      "",
      "void removeEntry(int dir, int k) {",
      "  it[dir].e[k] = it[dir].e[--it[dir].n];          /* 用最後一項補位 */",
      "}",
      "",
      "/* mkdir 與 touch：配一個新的 inode，在父目錄加一個目錄項 */",
      "int fs_create(const char *path, int type) {",
      "  char name[12];",
      "  int dir = parentOf(path, name);",
      "  if (dir < 0 || name[0] == '\\0' || dirlookup(dir, name) >= 0) return -1;",
      "  int ino = ialloc(type);",
      "  if (ino < 0) return -1;",
      "  if (addEntry(dir, name, ino) < 0) {             /* 父目錄已滿或不是目錄：把 inode 還回去 */",
      "    it[ino].type = FREE;",
      "    return -1;",
      "  }",
      "  if (type == DIR_T) {",
      "    it[ino].nlink++;                              /* 新目錄自己的 \".\" */",
      "    it[dir].nlink++;                              /* 新目錄的 \"..\" 指回父目錄 */",
      "  }",
      "  return ino;",
      "}",
      "",
      "/* ln old new：hard link，新名字指向同一個 inode */",
      "int fs_link(const char *old, const char *newp) {",
      "  char name[12];",
      "  int ino = namei(old, 0, 0);",
      "  if (ino < 0 || it[ino].type == DIR_T) return -1; /* 不准 hard link 到目錄：避免產生環 */",
      "  int dir = parentOf(newp, name);",
      "  if (dir < 0) return -1;",
      "  return addEntry(dir, name, ino);                /* nlink + 1，沒有新的 inode */",
      "}",
      "",
      "/* ln -s target new：symbolic link，配一個新 inode 存路徑字串 */",
      "int fs_symlink(const char *target, const char *newp) {",
      "  char name[12];",
      "  int dir = parentOf(newp, name);",
      "  if (dir < 0 || dirlookup(dir, name) >= 0) return -1;",
      "  int ino = ialloc(SYMLINK_T);",
      "  if (ino < 0) return -1;",
      "  strncpy(it[ino].target, target, 39);            /* 只存字串，不檢查目標存不存在 */",
      "  if (addEntry(dir, name, ino) < 0) {",
      "    it[ino].type = FREE;",
      "    return -1;",
      "  }",
      "  return ino;",
      "}",
      "",
      "/* rm（unlink）：刪掉一個目錄項；nlink 歸零才釋放 inode */",
      "int fs_unlink(const char *path) {",
      "  char name[12];",
      "  int dir = parentOf(path, name);",
      "  if (dir < 0) return -1;",
      "  int k = 0;",
      "  while (k < it[dir].n && strcmp(it[dir].e[k].name, name) != 0) k++;",
      "  if (k == it[dir].n) return -1;                  /* 沒有這個名字 */",
      "  int ino = it[dir].e[k].ino;",
      "  if (it[ino].type == DIR_T && it[ino].n > 0) return -1; /* 非空目錄不能刪 */",
      "  removeEntry(dir, k);",
      "  it[ino].nlink--;",
      "  if (it[ino].type == DIR_T) {",
      "    it[ino].nlink--;                              /* 自己的 \".\" 也不見了 */",
      "    it[dir].nlink--;                              /* 它的 \"..\" 不再指向父目錄 */",
      "  }",
      "  if (it[ino].nlink == 0) it[ino].type = FREE;    /* 沒有名字指向它（也沒人開著）才釋放 */",
      "  return 0;",
      "}",
      "",
      "/* mv old new（同一個檔案系統）：加新目錄項、刪舊目錄項，資料不動 */",
      "int fs_rename(const char *old, const char *newp) {",
      "  char name[12];",
      "  int ino = namei(old, 0, 0);",
      "  if (ino < 0 || it[ino].type == DIR_T) return -1; /* 這個模擬只搬檔案 */",
      "  int dir = parentOf(newp, name);",
      "  if (dir < 0 || addEntry(dir, name, ino) < 0) return -1;",
      "  return fs_unlink(old);                          /* nlink 先 +1 再 −1，最後不變 */",
      "}"
  ];
  const CODE_OFT = [
      "struct ofile { int ino, offset, refs; };          /* system-wide：每次 open() 一項，offset 在這裡 */",
      "struct ofile ftab[NFILE];",
      "int fdt[NPROC][NFD];                              /* per-process fd 表：存 ftab 的索引，-1 = 空 */",
      "int icount[NINODE];                               /* in-memory inode 的 open count */",
      "int fsize[NINODE];",
      "",
      "int sys_open(int p, int ino) {",
      "  int f = 0, fd = 0;",
      "  while (f < NFILE && ftab[f].refs > 0) f++;      /* 找一個空的 open-file 項目 */",
      "  while (fd < NFD && fdt[p][fd] != -1) fd++;      /* 最小可用的 fd */",
      "  if (f == NFILE || fd == NFD) return -1;",
      "  ftab[f].ino = ino;",
      "  ftab[f].offset = 0;                             /* 每次 open 都有自己的 offset，從 0 開始 */",
      "  ftab[f].refs = 1;",
      "  fdt[p][fd] = f;",
      "  icount[ino]++;                                  /* 這個檔案又多一個人開著 */",
      "  return fd;",
      "}",
      "",
      "int sys_read(int p, int fd, int n) {",
      "  struct ofile *o = &ftab[fdt[p][fd]];",
      "  int left = fsize[o->ino] - o->offset;",
      "  if (left < 0) left = 0;                         /* lseek 到檔尾之後：沒有東西可讀 */",
      "  if (n > left) n = left;                         /* 到檔尾就回傳 0 */",
      "  o->offset += n;",
      "  return n;",
      "}",
      "",
      "int sys_write(int p, int fd, int n) {",
      "  struct ofile *o = &ftab[fdt[p][fd]];",
      "  o->offset += n;",
      "  if (o->offset > fsize[o->ino]) fsize[o->ino] = o->offset; /* 寫過檔尾，檔案變大 */",
      "  return n;",
      "}",
      "",
      "int sys_lseek(int p, int fd, int off) {",
      "  ftab[fdt[p][fd]].offset = off;                  /* 只改 offset，不碰磁碟 */",
      "  return off;",
      "}",
      "",
      "int sys_dup(int p, int fd) {",
      "  int nfd = 0;",
      "  while (nfd < NFD && fdt[p][nfd] != -1) nfd++;",
      "  if (nfd == NFD) return -1;",
      "  fdt[p][nfd] = fdt[p][fd];                       /* 指向同一個 open-file 項目 */",
      "  if (fdt[p][fd] >= 0) ftab[fdt[p][fd]].refs++;",
      "  return nfd;",
      "}",
      "",
      "void sys_fork(int parent, int child) {",
      "  for (int fd = 0; fd < NFD; fd++) {",
      "    fdt[child][fd] = fdt[parent][fd];             /* 複製 fd 表，指向同樣的項目 */",
      "    if (fdt[child][fd] >= 0) ftab[fdt[child][fd]].refs++; /* 所以 offset 共用 */",
      "  }",
      "}",
      "",
      "int sys_close(int p, int fd) {",
      "  int f = fdt[p][fd];",
      "  fdt[p][fd] = -1;",
      "  if (f >= 0 && --ftab[f].refs == 0)              /* 最後一個指向它的 fd 關掉了 */",
      "    icount[ftab[f].ino]--;                        /* open count 歸零時 inode 才能移出記憶體 */",
      "  return 0;",
      "}"
  ];

  // 在 code 裡找「從含 fn 的那一行開始，第一個含 s 的行」（同一段字在不同函式出現時用 fn 區分）
  function finder(code) {
    return (fn, s) => {
      const a = code.findIndex((l) => l.includes(fn));
      const k = code.findIndex((l, i) => i >= a && l.includes(s));
      return k + 1;
    };
  }

  // ===================== dir-tree：迷你目錄樹 =====================
  const FREE = 0, DIR = 1, FIL = 2, SYM = 3;
  const NINODE = 16, NENT = 6;

  register("dir-tree", function (root) {
    const L = finder(CODE_TREE);
    const player = new Player(root, {
      title: "Directory Tree 目錄樹與 Link",
      width: 720, height: 420, code: CODE_TREE, wide: true,
      legend: [["compare", "正在查的目錄"], ["visited", "路徑走過"], ["found", "解析結果"], ["new", "剛建立／剛改"], ["removed", "刪除／dangling"], ["active", "symlink"]],
    });

    let it = [];
    function fsInit() {
      it = Array.from({ length: NINODE }, () => ({ type: FREE, nlink: 0, e: [], target: "" }));
      it[0].type = DIR; it[0].nlink = 2;
    }
    function ialloc(type) {
      for (let i = 1; i < NINODE; i++) if (it[i].type === FREE) { it[i] = { type, nlink: 0, e: [], target: "" }; return i; }
      return -1;
    }
    const dirlookup = (dir, name) => { const x = it[dir].e.find((d) => d.name === name); return x ? x.ino : -1; };
    // 和 C 的 namei() 相同；tr 收集每一步（畫動畫用）
    function namei(path, follow, depth, tr) {
      if (depth > 8) { tr && tr.push({ k: "loop" }); return -2; }
      let cur = 0;
      const comps = path.split("/").filter(Boolean);
      for (let i = 0; i < comps.length; i++) {
        const comp = comps[i], last = i === comps.length - 1;
        if (it[cur].type !== DIR) { tr && tr.push({ k: "notdir", cur, comp }); return -1; }
        let next = dirlookup(cur, comp);
        if (next < 0) { tr && tr.push({ k: "noent", cur, comp }); return -1; }
        tr && tr.push({ k: "step", cur, comp, next, depth });
        if (it[next].type === SYM && (follow || !last)) {
          tr && tr.push({ k: "sym", ino: next, target: it[next].target, depth });
          const t = namei(it[next].target, true, depth + 1, tr);
          if (t < 0) { tr && tr.push({ k: "dangling", ino: next, target: it[next].target, code: t, depth }); return t; }
          next = t;
        }
        cur = next;
      }
      return cur;
    }
    function parentOf(path) {
      const s = path.lastIndexOf("/");
      return { dir: namei(path.slice(0, s), true, 0), name: path.slice(s + 1), dpath: path.slice(0, s) || "/" };
    }
    function addEntry(dir, name, ino) {
      if (it[dir].type !== DIR || it[dir].e.length === NENT || dirlookup(dir, name) >= 0) return -1;
      it[dir].e.push({ name, ino });
      it[ino].nlink++;
      return 0;
    }
    function initTree() {
      fsInit();
      const mk = (p, t) => { const { dir, name } = parentOf(p); const ino = ialloc(t); addEntry(dir, name, ino); if (t === DIR) { it[ino].nlink++; it[dir].nlink++; } };
      mk("/home", DIR); mk("/home/amy", DIR); mk("/home/amy/a.txt", FIL); mk("/tmp", DIR);
    }
    // 每個 inode 的所有路徑名稱（給底下的說明用）
    function allNames() {
      const names = Array.from({ length: NINODE }, () => []);
      (function walk(d, pre) {
        it[d].e.forEach((x) => { names[x.ino].push(pre + "/" + x.name); if (it[x.ino].type === DIR) walk(x.ino, pre + "/" + x.name); });
      })(0, "");
      return names;
    }

    // ---------- 畫面 ----------
    function frame(caption, line, opt) {
      opt = opt || {};
      const st = opt.st || {};
      // 版面：從根目錄 DFS，第一次遇到的目錄項決定位置；之後的 hard link 只多畫一條邊
      const kids = {}, prim = {}, extra = [], depthOf = { 0: 0 }, seen = new Set([0]);
      (function build(d, depth) {
        kids[d] = [];
        it[d].e.forEach((x) => {
          if (seen.has(x.ino)) { extra.push([d, x.ino]); return; }
          seen.add(x.ino); kids[d].push(x.ino); prim[x.ino] = x.name; depthOf[x.ino] = depth + 1;
          if (it[x.ino].type === DIR) build(x.ino, depth + 1); else kids[x.ino] = [];
        });
      })(0, 0);
      const pos = {};
      let slot = 0;
      (function place(d) {
        const ks = kids[d];
        if (!ks.length) { pos[d] = { s: slot++, d: depthOf[d] }; return; }
        ks.forEach(place);
        pos[d] = { s: (pos[ks[0]].s + pos[ks[ks.length - 1]].s) / 2, d: depthOf[d] };
      })(0);
      const maxD = Math.max(...Object.values(depthOf));
      const ghostIno = opt.ghost; // 剛被釋放的 inode：最後再畫一次（紅色）
      const gap = 112, W = Math.max(720, slot * gap + 60);
      const x0 = W / 2 - ((slot - 1) * gap) / 2;
      const P = (i) => ({ x: x0 + pos[i].s * gap, y: 56 + pos[i].d * 82 });
      const names = allNames();
      const nodes = [], edges = [], labels = [];
      const syms = [];
      Object.keys(pos).forEach((k) => {
        const i = +k, n = it[i], p = P(i);
        let state = n.type === SYM ? "active" : "default";
        let dang = false;
        if (n.type === SYM) { const rr = namei(n.target, true, 0); dang = rr < 0; syms.push([i, dang, rr]); if (dang) state = "removed"; }
        if (st[i]) state = st[i];
        nodes.push({ id: "i" + i, label: i === 0 ? "/" : prim[i] + (n.type === DIR ? "/" : ""), shape: "box", w: 80, h: 32, x: p.x, y: p.y, state,
          sub: `i${i} · link ${n.nlink}` });
      });
      Object.keys(kids).forEach((d) => kids[d].forEach((c) => edges.push({ from: "i" + d, to: "i" + c, directed: true, state: st["e" + c] || "default" })));
      extra.forEach(([d, c]) => edges.push({ from: "i" + d, to: "i" + c, directed: true, state: st["x" + d + "_" + c] || "default" }));
      // symlink → 目標（虛線）
      syms.forEach(([i, dang]) => {
        if (dang) return;
        const t = namei(it[i].target, true, 0);
        if (pos[t] !== undefined) edges.push({ from: "i" + i, to: "i" + t, directed: true, dashed: true, state: "active" });
      });
      if (ghostIno !== undefined && opt.ghostPos) nodes.push({ id: "i" + ghostIno, label: opt.ghostLabel, shape: "box", w: 80, h: 32, x: opt.ghostPos.x, y: opt.ghostPos.y, state: "removed", sub: `i${ghostIno} · link 0 · 釋放` });
      // 底下的說明：hard link 的多個名字、symlink 的目標
      let y = Math.max(56 + maxD * 82, opt.ghostPos ? opt.ghostPos.y : 0) + 58;
      const info = [];
      names.forEach((ns, i) => { if (ns.length > 1 && it[i].type !== DIR) info.push(`i${i} 有 ${ns.length} 個名字（hard link）：${ns.join("、")}`); });
      syms.forEach(([i, dang, rr]) => info.push(`${names[i][0]} → ${it[i].target}${rr === -2 ? "　解析會繞圈：ELOOP" : dang ? "　目標不存在：dangling" : ""}`));
      if (opt.cmd) labels.push({ id: "cmd", x: 16, y: 18, text: "$ " + opt.cmd, cls: "title", anchor: "start" });
      labels.push({ id: "cnt", x: W - 16, y: 18, text: `inode 使用 ${it.filter((n) => n.type !== FREE).length}/${NINODE}`, cls: "strong", anchor: "end" });
      info.slice(0, 5).forEach((t, k) => labels.push({ id: "inf" + k, x: 16, y: y + k * 22, text: t, cls: t.includes("dangling") || t.includes("ELOOP") ? "warn" : "", anchor: "start" }));
      const H = y + Math.max(1, Math.min(info.length, 5)) * 22;
      return { nodes, edges, labels, caption, line, W, H };
    }

    // ---------- 指令 ----------
    const NAME_RE = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,7}$/;
    function checkPath(p, allowRoot) {
      if (p === "/" && allowRoot) return null;
      if (!p || p[0] !== "/") return `路徑「${esc(p || "")}」要用 / 開頭的絕對路徑（這個模擬沒有目前工作目錄）。`;
      const cs = p.split("/").slice(1);
      if (cs.some((c) => c === "." || c === "..")) return `這個模擬不處理 . 和 ..，請寫完整路徑。`;
      if (cs.length > 4) return `「${esc(p)}」太深：最多 4 層，畫面才放得下。`;
      const bad = cs.find((c) => !NAME_RE.test(c));
      if (bad === "") return `「${esc(p)}」中間有空的段（//），請寫成一般的路徑。`;
      if (bad !== undefined) return `「${esc(bad)}」不是合法名稱：每段 1～8 個英數字、. _ -（不可用 . 開頭），中間不可有空的段（//）。`;
      return null;
    }
    const pathOf = (ino) => allNames()[ino][0] || "/";

    function run(cmds) {
      initTree();
      const r = new Recorder();
      const push = (f) => r.push(f);
      push(frame(`初始的目錄樹：根目錄 / 底下有 home、tmp，/home/amy/a.txt 是一個一般檔案。每個方框是一個 <b>inode</b>，方框下的 link 是 <b>link count</b>（有幾個目錄項指向它）。目錄的 link count = 2 + 子目錄數：父目錄裡的名字、自己的「.」、每個子目錄的「..」。接下來執行 ${cmds.length} 個指令。`, null, {}));
      for (let ci = 0; ci < cmds.length; ci++) {
        const c = cmds[ci], cmd = c.raw;
        const fail = (msg, line, st) => { push(frame(`${iconHTML("alert")} <b>${esc(cmd)} 失敗</b>：${msg}`, line, { cmd, st })); };
        if (c.op === "cat") {
          const e = checkPath(c.a, true); if (e) { fail(e, null); continue; }
          const tr = [];
          const res = namei(c.a, true, 0, tr);
          const vis = {};
          push(frame(`<b>${esc(cmd)}</b>：open() 要先做路徑解析（namei）。從根目錄 / 開始，一段一段在目錄內容裡找名字。`, L("int namei(", "int cur = 0;"), { cmd, st: { 0: "compare" } }));
          let steps = 0;
          tr.forEach((t) => {
            if (t.k === "step") {
              steps++; vis[t.cur] = "visited"; const s = Object.assign({}, vis); s[t.next] = "compare";
              push(frame(`讀目錄 ${esc(pathOf(t.cur))} 的內容，找到「${esc(t.comp)}」→ inode i${t.next}${it[t.next].type === DIR ? "（目錄，繼續往下）" : it[t.next].type === SYM ? "（是 symlink）" : "（一般檔案）"}。${t.depth ? `（這是在解析第 ${t.depth} 層 symlink 的內容）` : ""}`, L("int namei(", "int next = dirlookup(cur, comp);"), { cmd, st: s }));
            } else if (t.k === "sym") {
              vis[t.ino] = "active";
              push(frame(`i${t.ino} 是 symbolic link，內容是路徑字串 <code>${esc(t.target)}</code>。symlink 本身沒有資料，要<b>從根目錄重新解析這個路徑</b>，所以會多讀好幾個目錄。`, L("int namei(", "next = namei(it[next].target, 1, depth + 1);"), { cmd, st: Object.assign({}, vis) }));
            } else if (t.k === "noent") {
              const s = Object.assign({}, vis); s[t.cur] = "removed";
              push(frame(`目錄 ${esc(pathOf(t.cur))} 裡<b>沒有</b>「${esc(t.comp)}」→ ENOENT（No such file or directory）。`, L("int namei(", "if (next < 0) return -1;"), { cmd, st: s }));
            } else if (t.k === "notdir") {
              const s = Object.assign({}, vis); s[t.cur] = "removed";
              push(frame(`${esc(pathOf(t.cur))} 不是目錄，不能在裡面找「${esc(t.comp)}」→ ENOTDIR。`, L("int namei(", "if (it[cur].type != DIR_T) return -1;"), { cmd, st: s }));
            } else if (t.k === "dangling" && t.depth === 0) {
              const s = Object.assign({}, vis); s[t.ino] = "removed";
              push(frame(t.code === -2 ? `symlink 互相指來指去，跟了超過 8 層還沒結束 → <b>ELOOP</b>。核心用「最多跟幾層」來擋 symlink 造成的環。` : `i${t.ino} 存的路徑 <code>${esc(t.target)}</code> 已經找不到：這就是 <b>dangling link</b>（懸置連結）。symlink 只記路徑，目標被刪掉它也不知道。`, L("int namei(", "if (next < 0) return next;"), { cmd, st: s }));
            } else if (t.k === "loop") {
              // 由 dangling（code −2）說明
            }
          });
          if (res >= 0) {
            const s = Object.assign({}, vis); s[res] = "found";
            const isDir = it[res].type === DIR;
            push(frame(isDir ? `解析完成，結果是 inode i${res}，但它是<b>目錄</b>：cat 會回報 Is a directory。` : `解析完成：<b>${esc(c.a)}</b> → inode i${res}。共比對 ${steps} 段名字，每經過一個目錄都要讀它的內容（快取沒命中就是一次磁碟讀取）。接著 open() 才在 open-file table 建立項目。`, L("int namei(", "return cur;"), { cmd, st: s }));
          }
          continue;
        }
        if (c.op === "mkdir" || c.op === "touch") {
          const type = c.op === "mkdir" ? DIR : FIL;
          const e = checkPath(c.a); if (e) { fail(e, null); continue; }
          const { dir, name, dpath } = parentOf(c.a);
          if (dir < 0) { fail(`父目錄 ${esc(dpath)} 不存在。`, L("int fs_create(", "if (dir < 0 ||")); continue; }
          if (it[dir].type !== DIR) { fail(`${esc(dpath)} 不是目錄。`, L("int fs_create(", "if (addEntry(dir, name, ino) < 0) {"), { [dir]: "removed" }); continue; }
          if (dirlookup(dir, name) >= 0) { fail(`${esc(dpath)} 裡已經有「${esc(name)}」，同一個目錄內名字不能重複。`, L("int fs_create(", "if (dir < 0 ||"), { [dir]: "removed" }); continue; }
          if (it[dir].e.length === NENT) { fail(`目錄 ${esc(dpath)} 已經有 ${NENT} 項（這個模擬每個目錄最多 ${NENT} 項）。`, L("int fs_create(", "if (addEntry(dir, name, ino) < 0) {"), { [dir]: "removed" }); continue; }
          const ino = ialloc(type);
          if (ino < 0) { fail(`inode 用完了（最多 ${NINODE} 個）。`, L("int fs_create(", "if (ino < 0) return -1;")); continue; }
          addEntry(dir, name, ino);
          if (type === DIR) { it[ino].nlink++; it[dir].nlink++; }
          push(frame(type === DIR
            ? `配一個新的 inode i${ino}（目錄），在 ${esc(dpath)} 的目錄內容加一項「${esc(name)} → i${ino}」。新目錄 link count = <b>2</b>（父目錄裡的名字＋自己的「.」）；父目錄 ${esc(dpath)} 的 link count 也 +1 變成 ${it[dir].nlink}，因為新目錄的「..」指回它。`
            : `配一個新的 inode i${ino}（一般檔案），在 ${esc(dpath)} 加一項「${esc(name)} → i${ino}」。link count = <b>1</b>：只有一個名字指向它。`,
          type === DIR ? [L("int fs_create(", "it[ino].nlink++;"), L("int fs_create(", "it[dir].nlink++;")] : L("int fs_create(", "if (addEntry(dir, name, ino) < 0) {"), { cmd, st: { [ino]: "new", ["e" + ino]: "new", [dir]: type === DIR ? "new" : "default" } }));
          continue;
        }
        if (c.op === "ln") {
          let e = checkPath(c.a) || checkPath(c.b); if (e) { fail(e, null); continue; }
          const ino = namei(c.a, false, 0);
          if (ino < 0) { fail(`${esc(c.a)} 不存在，沒有 inode 可以連。`, L("int fs_link(", "if (ino < 0 || it[ino].type == DIR_T) return -1;")); continue; }
          if (it[ino].type === DIR) { fail(`<b>不准對目錄建 hard link</b>。若允許，就能在目錄底下放一個指回祖先的名字，目錄結構出現<b>環</b>：走訪會無限迴圈，而且刪除後 reference count 也不會歸零（變成 general graph，需要 garbage collection）。要共享目錄請用 ln -s。`, L("int fs_link(", "if (ino < 0 || it[ino].type == DIR_T) return -1;"), { [ino]: "removed" }); continue; }
          const { dir, name, dpath } = parentOf(c.b);
          if (dir < 0 || it[dir].type !== DIR) { fail(`父目錄 ${esc(dpath)} 不存在或不是目錄。`, L("int fs_link(", "if (dir < 0) return -1;")); continue; }
          if (addEntry(dir, name, ino) < 0) { fail(dirlookup(dir, name) >= 0 ? `${esc(dpath)} 裡已經有「${esc(name)}」。` : `目錄 ${esc(dpath)} 滿了（最多 ${NENT} 項）。`, L("int fs_link(", "return addEntry(dir, name, ino);"), { [dir]: "removed" }); continue; }
          push(frame(`<b>hard link</b>：在 ${esc(dpath)} 加一項「${esc(name)} → i${ino}」，指向<b>同一個 inode</b>，沒有配新的 inode，也沒有複製資料。i${ino} 的 link count 變成 <b>${it[ino].nlink}</b>。兩個名字地位完全相同，沒有誰是「本尊」。`, L("int fs_link(", "return addEntry(dir, name, ino);"), { cmd, st: { [ino]: "new", ["x" + dir + "_" + ino]: "new" } }));
          continue;
        }
        if (c.op === "lns") {
          let e = checkPath(c.a, true) || checkPath(c.b); if (e) { fail(e, null); continue; }
          const { dir, name, dpath } = parentOf(c.b);
          if (dir < 0 || it[dir].type !== DIR) { fail(`父目錄 ${esc(dpath)} 不存在或不是目錄。`, L("int fs_symlink(", "if (dir < 0 ||")); continue; }
          if (dirlookup(dir, name) >= 0) { fail(`${esc(dpath)} 裡已經有「${esc(name)}」。`, L("int fs_symlink(", "if (dir < 0 ||"), { [dir]: "removed" }); continue; }
          if (it[dir].e.length === NENT) { fail(`目錄 ${esc(dpath)} 滿了（最多 ${NENT} 項）。`, L("int fs_symlink(", "if (addEntry(dir, name, ino) < 0) {"), { [dir]: "removed" }); continue; }
          const ino = ialloc(SYM);
          if (ino < 0) { fail(`inode 用完了（最多 ${NINODE} 個）。`, L("int fs_symlink(", "if (ino < 0) return -1;")); continue; }
          it[ino].target = c.a; addEntry(dir, name, ino);
          const rr = namei(c.a, true, 0), ok = rr >= 0;
          push(frame(`<b>symbolic link</b>：配一個<b>新的 inode</b> i${ino}，內容只是路徑字串 <code>${esc(c.a)}</code>。目標的 link count <b>不變</b>（symlink 不算 link count）。${ok ? "目標目前存在，虛線表示 symlink 會被解析到哪裡。" : rr === -2 ? "目標存在，但順著它解析會繞回自己（symlink 互指），使用時會得到 ELOOP；建立時不檢查這件事。" : "<b>目標不存在也照樣建立</b>：建立時不檢查，所以一出生就是 dangling。"}`, L("int fs_symlink(", "strncpy(it[ino].target, target, 39);"), { cmd, st: { [ino]: ok ? "new" : "removed", ["e" + ino]: "new" } }));
          continue;
        }
        if (c.op === "rm" || c.op === "rmdir") {
          const e = checkPath(c.a); if (e) { fail(e, null); continue; }
          const { dir, name, dpath } = parentOf(c.a);
          const ino = dir >= 0 && it[dir].type === DIR ? dirlookup(dir, name) : -1;
          if (ino < 0) { fail(`沒有 ${esc(c.a)} 這個名字。`, L("int fs_unlink(", "if (k == it[dir].n) return -1;")); continue; }
          if (c.op === "rm" && it[ino].type === DIR) { fail(`${esc(c.a)} 是目錄，rm 不刪目錄；空目錄用 rmdir，整棵刪要 rm -r（先把裡面一項一項刪掉）。`, null, { [ino]: "removed" }); continue; }
          if (c.op === "rmdir" && it[ino].type !== DIR) { fail(`${esc(c.a)} 不是目錄，用 rm。`, null, { [ino]: "removed" }); continue; }
          if (it[ino].type === DIR && it[ino].e.length > 0) { fail(`目錄 ${esc(c.a)} 不是空的（還有 ${it[ino].e.length} 項）。直接刪掉會讓裡面的檔案變成沒有路徑可到的孤兒，所以要先刪光內容。`, L("int fs_unlink(", "if (it[ino].type == DIR_T && it[ino].n > 0) return -1;"), { [ino]: "removed" }); continue; }
          const before = frame("", null, {});
          const gpos = before.nodes.find((n) => n.id === "i" + ino);
          const label = gpos ? gpos.label : name;
          const k = it[dir].e.findIndex((x) => x.name === name);
          it[dir].e.splice(k, 1);
          it[ino].nlink--;
          if (it[ino].type === DIR) { it[ino].nlink--; it[dir].nlink--; }
          const left = it[ino].nlink;
          const wasSym = it[ino].type === SYM;
          if (left === 0) {
            const dangl = [];
            it[ino].type = FREE;
            push(frame(`<b>unlink</b>：從 ${esc(dpath)} 刪掉「${esc(name)}」這一項，i${ino} 的 link count 變成 <b>0</b>${c.op === "rmdir" ? `（父目錄裡的名字和自己的「.」都沒了；父目錄 ${esc(dpath)} 也少一個「..」指向它，link count 變成 ${it[dir].nlink}）` : ""}，沒有任何名字指向它（假設也沒有行程開著它），inode 和資料 block 才真的釋放。${wasSym ? "刪 symlink 只刪掉它自己，目標完全不受影響。" : ""}`, L("int fs_unlink(", "if (it[ino].nlink == 0) it[ino].type = FREE;"), { cmd, ghost: ino, ghostPos: gpos ? { x: gpos.x, y: gpos.y } : null, ghostLabel: label }));
            it.forEach((n, i) => { if (n.type === SYM && namei(n.target, true, 0) < 0) dangl.push(i); });
            push(frame(dangl.length ? `i${ino} 已釋放。注意 ${dangl.map((i) => esc(pathOf(i))).join("、")} 這個 symlink 還在，但它存的路徑已經找不到 → <b>dangling</b>（紅色）。symlink 不會被通知，要等有人去用它才發現。` : `i${ino} 已釋放。`, null, { cmd, st: Object.fromEntries(dangl.map((i) => [i, "removed"])) }));
          } else {
            push(frame(`<b>unlink</b>：從 ${esc(dpath)} 刪掉「${esc(name)}」這一項，i${ino} 的 link count ${left + 1} → <b>${left}</b>。還有別的名字指向它，所以<b>資料完全不動</b>，用其他名字照樣讀得到。rm 其實只是「刪掉一個名字」。`, L("int fs_unlink(", "it[ino].nlink--;"), { cmd, st: { [ino]: "new" } }));
          }
          continue;
        }
        if (c.op === "mv") {
          let e = checkPath(c.a) || checkPath(c.b); if (e) { fail(e, null); continue; }
          const ino = namei(c.a, false, 0);
          if (ino < 0) { fail(`${esc(c.a)} 不存在。`, L("int fs_rename(", "if (ino < 0 || it[ino].type == DIR_T) return -1;")); continue; }
          if (it[ino].type === DIR) { fail(`這個模擬的 mv 只搬檔案（搬目錄還要檢查不能搬進自己底下、改「..」）。`, L("int fs_rename(", "if (ino < 0 || it[ino].type == DIR_T) return -1;"), { [ino]: "removed" }); continue; }
          const { dir, name, dpath } = parentOf(c.b);
          if (dir < 0 || it[dir].type !== DIR) { fail(`父目錄 ${esc(dpath)} 不存在或不是目錄。`, L("int fs_rename(", "if (dir < 0 || addEntry(dir, name, ino) < 0) return -1;")); continue; }
          if (addEntry(dir, name, ino) < 0) { fail(dirlookup(dir, name) >= 0 ? `${esc(dpath)} 裡已經有「${esc(name)}」。` : `目錄 ${esc(dpath)} 滿了。`, L("int fs_rename(", "if (dir < 0 || addEntry(dir, name, ino) < 0) return -1;"), { [dir]: "removed" }); continue; }
          push(frame(`<b>mv 第 1 步</b>：在 ${esc(dpath)} 加一項「${esc(name)} → i${ino}」，暫時有兩個名字，link count ${it[ino].nlink}。`, L("int fs_rename(", "if (dir < 0 || addEntry(dir, name, ino) < 0) return -1;"), { cmd, st: { [ino]: "new", ["x" + dir + "_" + ino]: "new" } }));
          const op = parentOf(c.a);
          const k = it[op.dir].e.findIndex((x) => x.name === op.name);
          it[op.dir].e.splice(k, 1); it[ino].nlink--;
          push(frame(`<b>mv 第 2 步</b>：刪掉舊的目錄項「${esc(op.name)}」，link count 回到 ${it[ino].nlink}。同一個檔案系統內的 mv <b>只改目錄</b>：inode 編號 i${ino} 和資料 block 都沒動，所以搬多大的檔案都一樣快。跨檔案系統才需要複製資料再刪除。`, L("int fs_rename(", "return fs_unlink(old);"), { cmd, st: { [ino]: "found", ["e" + ino]: "found" } }));
          continue;
        }
      }
      push(frame(`<b>總結</b>：hard link 是「多一個名字指向同一個 inode」（link count +1，不能指向目錄、不能跨檔案系統）；symlink 是「一個存路徑字串的新檔案」（不影響 link count，可以指向目錄、跨檔案系統，但目標刪掉就 dangling）。rm 只減 link count，歸零才釋放。`, null, {}));
      return r.frames;
    }

    function parse(raw) {
      const parts = raw.split(/[;\n；]+/).map((s) => s.trim()).filter(Boolean);
      if (!parts.length) return { err: "請輸入至少一個指令，例如 <code>ln /home/amy/a.txt /tmp/b</code>。" };
      if (parts.length > 8) return { err: `指令有 ${parts.length} 個，最多 8 個，請分段執行。` };
      const out = [];
      for (const s of parts) {
        const t = s.split(/\s+/);
        const raw1 = t.join(" ");
        if ((t[0] === "mkdir" || t[0] === "touch" || t[0] === "rm" || t[0] === "rmdir" || t[0] === "cat") && t.length === 2) out.push({ op: t[0], a: t[1], raw: raw1 });
        else if (t[0] === "ln" && t[1] === "-s" && t.length === 4) out.push({ op: "lns", a: t[2], b: t[3], raw: raw1 });
        else if ((t[0] === "ln" || t[0] === "mv") && t.length === 3 && t[1] !== "-s") out.push({ op: t[0], a: t[1], b: t[2], raw: raw1 });
        else return { err: `看不懂「${esc(s)}」。可用：mkdir 路徑、touch 路徑、ln 舊 新、ln -s 目標 新、rm 路徑、rmdir 路徑、mv 舊 新、cat 路徑，用分號隔開。` };
      }
      return { cmds: out };
    }
    function load(frames, opt) {
      let W = 720, H = 300;
      frames.forEach((f) => { if (f.W) W = Math.max(W, f.W); if (f.H) H = Math.max(H, f.H); });
      player.resize(W, H);
      player.load(frames, opt);
    }
    function err(msg) {
      load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    const inp = ui.input(player, { placeholder: "指令，用 ; 隔開", value: "", width: 300 });
    inp.title = "mkdir、touch、ln、ln -s、rm、rmdir、mv、cat；路徑用 / 開頭，用分號隔開（最多 8 個）";
    function go() {
      const p = parse(inp.value.trim());
      if (p.err) return err(p.err);
      load(run(p.cmds));
    }
    const EX = [
      ["例：hard link", "ln /home/amy/a.txt /tmp/b; rm /home/amy/a.txt; cat /tmp/b"],
      ["例：symlink 失效", "ln -s /home/amy/a.txt /tmp/s; cat /tmp/s; rm /home/amy/a.txt; cat /tmp/s"],
      ["例：目錄與 link count", "mkdir /home/bob; mkdir /home/bob/docs; rmdir /home/bob; rmdir /home/bob/docs; rmdir /home/bob"],
      ["例：hard link 到目錄", "ln /home /tmp/h; ln -s /home /tmp/h; cat /tmp/h/amy/a.txt"],
      ["例：mv", "mv /home/amy/a.txt /tmp/a.txt; cat /tmp/a.txt"],
      ["例：symlink 環", "ln -s /tmp/y /tmp/x; ln -s /tmp/x /tmp/y; cat /tmp/x"],
    ];
    ui.button(player, "執行", go);
    EX.forEach(([t, v]) => ui.button(player, t, () => { inp.value = v; go(); }, "ghost"));
    inp.value = EX[1][1];
    const demo = run(parse(EX[1][1]).cmds);
    demo[0].caption = iconHTML("play") + " 按播放看示範：建一個 symlink、透過它讀檔，再刪掉原檔。輸入框可以自己下指令（mkdir、touch、ln、ln -s、rm、rmdir、mv、cat，路徑用 / 開頭、分號隔開），每次都從同一棵初始樹開始。";
    load(demo, { autoplay: false });
  });

  // ===================== open-file-table：兩層表 =====================
  register("open-file-table", function (root) {
    const L = finder(CODE_OFT);
    const W = 720, H = 452;
    const player = new Player(root, {
      title: "Open-File Table 開檔表",
      width: W, height: H, code: CODE_OFT, wide: true,
      legend: [["compare", "這次用到的 fd／項目"], ["new", "剛建立或剛改"], ["removed", "剛釋放"], ["muted", "終端機 fd 0～2"], ["ghost", "空的"]],
    });
    const NPROC = 3, NFD = 6, NFILE = 6, TTY = -2;
    const FN = ["f", "g"];
    let ftab, fdt, icount, fsize, alive, cParent = 0;
    function init() {
      ftab = Array.from({ length: NFILE }, () => ({ ino: 0, offset: 0, refs: 0 }));
      fdt = Array.from({ length: NPROC }, (_, p) => Array.from({ length: NFD }, (_, fd) => (fd < 3 && p < 2 ? TTY : -1)));
      icount = [0, 0]; fsize = [10, 5]; alive = [true, true, false]; cParent = 0;
    }
    const PN = ["A", "B", "C"];
    const PX = [120, 360, 600];
    const fdX = (p, fd) => PX[p] - 90 + fd * 36;
    const fX = (f) => 188 + f * 94;
    const iX = [290, 560];

    function frame(caption, line, opt) {
      opt = opt || {};
      const st = opt.st || {};
      const nodes = [], edges = [], labels = [];
      for (let p = 0; p < NPROC; p++) {
        labels.push({ id: "ph" + p, x: PX[p], y: 30, text: p === 2 ? (alive[2] ? `行程 C（${PN[cParent]} 的 child）` : "行程 C（還沒 fork）") : `行程 ${PN[p]} 的 fd 表`, cls: "strong" });
        for (let fd = 0; fd < NFD; fd++) {
          const v = fdt[p][fd];
          const s = st["p" + p + "_" + fd] || (!alive[p] || v === -1 ? "ghost" : v === TTY ? "muted" : "default");
          nodes.push({ id: `fd${p}_${fd}`, label: String(fd), shape: "box", w: 30, h: 30, x: fdX(p, fd), y: 70, state: s });
          if (alive[p] && v >= 0) edges.push({ from: `fd${p}_${fd}`, to: "of" + v, directed: true, state: st["p" + p + "_" + fd] || "default" });
        }
      }
      labels.push({ id: "fh", x: 16, y: 196, text: "open-file 表", cls: "strong", anchor: "start" });
      for (let f = 0; f < NFILE; f++) {
        const o = ftab[f];
        const s = st["f" + f] || (o.refs ? "default" : "ghost");
        nodes.push({ id: "of" + f, label: o.refs || st["f" + f] === "removed" ? `off ${o.offset}` : "空", shape: "box", w: 88, h: 34, x: fX(f), y: 196, state: s, sub: o.refs ? `${FN[o.ino]} · refs ${o.refs}` : st["f" + f] === "removed" ? `${FN[o.ino]} · refs 0` : "" });
        if (o.refs) edges.push({ from: "of" + f, to: "in" + o.ino, directed: true, state: st["f" + f] || "default" });
      }
      labels.push({ id: "ih", x: 16, y: 318, text: "inode 表", cls: "strong", anchor: "start" });
      for (let i = 0; i < 2; i++)
        nodes.push({ id: "in" + i, label: `inode ${FN[i]} · open count ${icount[i]}`, shape: "box", w: 236, h: 34, x: iX[i], y: 318, state: st["i" + i] || (icount[i] ? "default" : "muted"), sub: `檔案大小 ${fsize[i]} bytes` });
      if (opt.cmd) labels.push({ id: "cmd", x: 16, y: 384, text: opt.cmd, cls: "title", anchor: "start" });
      if (opt.ret !== undefined) labels.push({ id: "ret", x: W - 16, y: 384, text: opt.ret, cls: "strong", anchor: "end" });
      labels.push({ id: "tip", x: 16, y: 412, text: "灰色的 fd 0、1、2 是 stdin、stdout、stderr（終端機），所以第一次 open() 拿到 3", anchor: "start" });
      labels.push({ id: "tip2", x: 16, y: 436, text: "中間是 system-wide open-file 表（每次 open() 一項，offset 在這裡）；下面是記憶體中的 inode", anchor: "start" });
      return { nodes, edges, labels, caption, line };
    }

    function run(cmds) {
      init();
      const r = new Recorder();
      r.push(frame(`初始狀態：行程 A、B 各有自己的 fd 表，fd 0～2 已經接到終端機。中間是整個系統共用的 open-file table，下面是記憶體中的 inode（f 有 10 bytes、g 有 5 bytes）。接下來執行 ${cmds.length} 個操作。`, null));
      for (const c of cmds) {
        const p = c.p, cmd = c.raw;
        const fail = (msg, line) => r.push(frame(`${iconHTML("alert")} <b>${esc(cmd)} 失敗</b>：${msg}`, line || null, { cmd }));
        if (!alive[p]) { fail(p === 2 ? "行程 C 還不存在，要先執行 <code>A fork</code>（或 <code>B fork</code>）。" : "這個行程不存在。"); continue; }
        if (c.op === "fork") {
          if (alive[2]) { fail("這個模擬只有一個 child（C），畫面放不下更多行程。"); continue; }
          if (p === 2) { fail("C 是 child，這個模擬不讓它再 fork。"); continue; }
          for (let fd = 0; fd < NFD; fd++) { fdt[2][fd] = fdt[p][fd]; if (fdt[2][fd] >= 0) ftab[fdt[2][fd]].refs++; }
          alive[2] = true; cParent = p;
          const st = {}; for (let fd = 0; fd < NFD; fd++) if (fdt[2][fd] >= 0) { st["p2_" + fd] = "new"; st["f" + fdt[2][fd]] = "new"; }
          r.push(frame(`<b>fork()</b>：child C 複製 ${PN[p]} 的 fd 表，<b>同一個 fd 指向同一個 open-file 項目</b>（不是再 open 一次），所以那些項目的 refs 各 +1。結果：parent 和 child <b>共用 offset</b>，一方讀寫之後另一方接著從新位置開始。inode 的 open count 不變，因為沒有新的 open。`, [L("void sys_fork(", "fdt[child][fd] = fdt[parent][fd];"), L("void sys_fork(", "ftab[fdt[child][fd]].refs++;")], { cmd, st }));
          continue;
        }
        if (c.op === "open") {
          let f = 0, fd = 0;
          while (f < NFILE && ftab[f].refs > 0) f++;
          while (fd < NFD && fdt[p][fd] !== -1) fd++;
          if (f === NFILE || fd === NFD) { fail(f === NFILE ? "system-wide open-file table 滿了（這個模擬最多 6 項）。" : `行程 ${PN[p]} 的 fd 表滿了（最多 ${NFD} 個）。`, L("int sys_open(", "if (f == NFILE || fd == NFD) return -1;")); continue; }
          ftab[f] = { ino: c.ino, offset: 0, refs: 1 }; fdt[p][fd] = f; icount[c.ino]++;
          r.push(frame(`<b>open("${FN[c.ino]}")</b>：先做路徑解析找到 inode（檔案已經開著就直接用記憶體裡那份，open count +1 → ${icount[c.ino]}）；在 system-wide 表配一個<b>新項目</b>，offset 從 0 開始；再在 ${PN[p]} 的 fd 表找<b>最小的空位</b> fd ${fd} 指向它。回傳 ${fd}。`, [L("int sys_open(", "while (fd < NFD && fdt[p][fd] != -1) fd++;"), L("int sys_open(", "ftab[f].offset = 0;"), L("int sys_open(", "icount[ino]++;")], { cmd, ret: `回傳 fd = ${fd}`, st: { ["p" + p + "_" + fd]: "new", ["f" + f]: "new", ["i" + c.ino]: "new" } }));
          continue;
        }
        // 其餘操作都要一個有效的 fd
        const fd = c.fd, v = fd >= 0 && fd < NFD ? fdt[p][fd] : -1;
        if (fd < 0 || fd >= NFD || v === -1) { fail(`行程 ${PN[p]} 沒有開著 fd ${fd}（EBADF）。`); continue; }
        if (v === TTY && c.op !== "close" && c.op !== "dup") { fail(`fd ${fd} 接的是終端機，這個模擬只追蹤檔案 f、g 的 offset。`); continue; }
        if (c.op === "read" || c.op === "write") {
          const o = ftab[v], before = o.offset;
          let n = c.n;
          let grew = false;
          if (c.op === "read") { n = Math.min(n, Math.max(0, fsize[o.ino] - o.offset)); o.offset += n; }
          else { o.offset += n; if (o.offset > fsize[o.ino]) { fsize[o.ino] = o.offset; grew = true; } }
          const sharers = [];
          for (let q = 0; q < NPROC; q++) for (let k = 0; k < NFD; k++) if (fdt[q][k] === v && !(q === p && k === fd)) sharers.push(`${PN[q]} 的 fd ${k}`);
          const share = sharers.length ? `${sharers.join("、")} 也指著這個項目，所以${sharers.length > 1 ? "它們" : "它"}的 offset 也一起變成 ${o.offset}。` : "";
          const st = { ["p" + p + "_" + fd]: "compare", ["f" + v]: "new" };
          if (c.op === "read")
            r.push(frame(n === 0 ? `<b>read(${fd}, buf, ${c.n})</b>：offset ${before} 已經在檔尾（檔案大小 ${fsize[o.ino]}）${c.n === 0 ? "，而且要求讀 0 bytes" : ""}，沒有資料可讀，<b>回傳 0</b> 表示讀到檔尾（EOF）。cat 就是靠這個 0 結束迴圈。` : `<b>read(${fd}, buf, ${c.n})</b>：從 offset ${before} 開始讀。檔案只剩 ${fsize[o.ino] - before} bytes，所以<b>回傳實際讀到的 ${n}</b>${n < c.n ? "（比要求的少，不是錯誤）" : ""}；offset ${before} → ${o.offset}。${share}`, L("int sys_read(", n < c.n ? "if (n > left) n = left;" : "o->offset += n;"), { cmd, ret: `回傳 ${n}`, st }));
          else {
            if (o.offset === fsize[o.ino] && o.offset > before && grew) st["i" + o.ino] = "new";
            r.push(frame(`<b>write(${fd}, buf, ${n})</b>：從 offset ${before} 開始寫 ${n} bytes（覆蓋原本的內容），offset → ${o.offset}${grew ? `；寫過檔尾，檔案大小變成 ${fsize[o.ino]}` : ""}。${share}`, L("int sys_write(", "o->offset += n;"), { cmd, ret: `回傳 ${n}`, st }));
          }
          continue;
        }
        if (c.op === "lseek") {
          ftab[v].offset = c.n;
          r.push(frame(`<b>lseek(${fd}, ${c.n}, SEEK_SET)</b>：只改 open-file 項目裡的 offset（→ ${c.n}），不讀也不寫磁碟。下一次 read／write 從這裡開始。${c.n > fsize[ftab[v].ino] ? "offset 可以超過檔尾，之後 write 會在中間留下空洞（hole）。" : ""}`, L("int sys_lseek(", "ftab[fdt[p][fd]].offset = off;"), { cmd, ret: `回傳 ${c.n}`, st: { ["p" + p + "_" + fd]: "compare", ["f" + v]: "new" } }));
          continue;
        }
        if (c.op === "dup") {
          let nfd = 0; while (nfd < NFD && fdt[p][nfd] !== -1) nfd++;
          if (nfd === NFD) { fail(`fd 表滿了。`, L("int sys_dup(", "if (nfd == NFD) return -1;")); continue; }
          fdt[p][nfd] = v; if (v >= 0) ftab[v].refs++;
          r.push(frame(`<b>dup(${fd})</b>：在同一個行程找最小空位 fd ${nfd}，指向<b>和 fd ${fd} 同一個</b>項目${v >= 0 ? `（refs → ${ftab[v].refs}）` : "（終端機）"}。兩個 fd 共用 offset，shell 的輸出重導向（&gt;）就是靠 dup2 把檔案接到 fd 1。`, [L("int sys_dup(", "fdt[p][nfd] = fdt[p][fd];"), L("int sys_dup(", "ftab[fdt[p][fd]].refs++;")], { cmd, ret: `回傳 fd = ${nfd}`, st: { ["p" + p + "_" + fd]: "compare", ["p" + p + "_" + nfd]: "new", ["f" + v]: v >= 0 ? "new" : undefined } }));
          continue;
        }
        if (c.op === "close") {
          fdt[p][fd] = -1;
          if (v === TTY) { r.push(frame(`<b>close(${fd})</b>：關掉接終端機的 fd ${fd}，之後 open() 會優先拿到 ${fd}（最小空位）。`, L("int sys_close(", "fdt[p][fd] = -1;"), { cmd, ret: "回傳 0", st: { ["p" + p + "_" + fd]: "removed" } })); continue; }
          const o = ftab[v];
          o.refs--;
          if (o.refs === 0) {
            icount[o.ino]--;
            r.push(frame(`<b>close(${fd})</b>：fd ${fd} 清空；open-file 項目的 refs 變成 <b>0</b>，沒有 fd 再指著它，項目釋放，inode ${FN[o.ino]} 的 open count −1 → ${icount[o.ino]}。${icount[o.ino] === 0 ? "open count 歸零：如果檔案已經被 unlink（link count 也是 0），這時才真正釋放資料。" : ""}`, [L("int sys_close(", "if (f >= 0 && --ftab[f].refs == 0)"), L("int sys_close(", "icount[ftab[f].ino]--;")], { cmd, ret: "回傳 0", st: { ["p" + p + "_" + fd]: "removed", ["f" + v]: "removed", ["i" + o.ino]: "new" } }));
          } else
            r.push(frame(`<b>close(${fd})</b>：只清掉 ${PN[p]} 的 fd ${fd}。這個 open-file 項目還有 ${o.refs} 個 fd 指著（refs ${o.refs + 1} → ${o.refs}），所以項目和 offset 都留著，inode 的 open count 也不變。`, L("int sys_close(", "if (f >= 0 && --ftab[f].refs == 0)"), { cmd, ret: "回傳 0", st: { ["p" + p + "_" + fd]: "removed", ["f" + v]: "new" } }));
          continue;
        }
      }
      r.push(frame(`<b>總結</b>：每呼叫一次 open() 就有一個新的 open-file 項目和自己的 offset；fork 和 dup 只是多一個 fd 指向同一個項目，所以共用 offset。refs 數「有幾個 fd 指著這個項目」，open count 數「這個檔案有幾個 open-file 項目」。`, null));
      return r.frames;
    }

    function parse(raw) {
      const parts = raw.split(/[;\n；]+/).map((s) => s.trim()).filter(Boolean);
      if (!parts.length) return { err: "請輸入至少一個操作，例如 <code>A open f</code>。" };
      if (parts.length > 10) return { err: `操作有 ${parts.length} 個，最多 10 個。` };
      const out = [];
      for (const s of parts) {
        const t = s.split(/\s+/);
        const p = PN.indexOf((t[0] || "").toUpperCase());
        const op = (t[1] || "").toLowerCase();
        const num = (x, max) => (/^\d+$/.test(x || "") && Number(x) <= max ? Number(x) : null);
        const bad = () => ({ err: `看不懂「${esc(s)}」。格式：<code>行程 操作 參數</code>，行程是 A、B、C；操作有 open f／g、read fd n、write fd n、lseek fd 位置、dup fd、close fd、fork。` });
        if (p < 0) return bad();
        if (op === "fork" && t.length === 2) out.push({ p, op, raw: s });
        else if (op === "open" && t.length === 3 && (t[2] === "f" || t[2] === "g")) out.push({ p, op, ino: t[2] === "f" ? 0 : 1, raw: s });
        else if ((op === "read" || op === "write") && t.length === 4) {
          const fd = num(t[2], 99), n = num(t[3], 9999);
          if (fd === null || n === null) return { err: `「${esc(s)}」的 fd 和位元組數要是非負整數（位元組數最多 9999）。` };
          out.push({ p, op, fd, n, raw: s });
        } else if (op === "lseek" && t.length === 4) {
          const fd = num(t[2], 99), n = num(t[3], 999);
          if (fd === null || n === null) return { err: `「${esc(s)}」的 fd 和位置要是非負整數（位置最多 999）。` };
          out.push({ p, op, fd, n, raw: s });
        } else if ((op === "dup" || op === "close") && t.length === 3) {
          const fd = num(t[2], 99);
          if (fd === null) return { err: `「${esc(s)}」的 fd 要是非負整數。` };
          out.push({ p, op, fd, raw: s });
        } else return bad();
      }
      return { cmds: out };
    }
    function err(msg) {
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    const inp = ui.input(player, { placeholder: "例如 A open f; A fork", value: "", width: 300 });
    inp.title = "行程 A、B、C；open f／g、read fd n、write fd n、lseek fd 位置、dup fd、close fd、fork；用分號隔開（最多 10 個）";
    function go() {
      const p = parse(inp.value.trim());
      if (p.err) return err(p.err);
      player.load(run(p.cmds));
    }
    const EX = [
      ["例：兩次 open", "A open f; B open f; A write 3 4; B write 3 2"],
      ["例：fork 共用 offset", "A open f; A fork; C write 3 4; A write 3 2"],
      ["例：dup", "A open f; A dup 3; A read 3 4; A read 4 4; A lseek 4 0"],
      ["例：cat", "A open f; A read 3 4096; A read 3 4096; A close 3"],
      ["例：close 與 open count", "A open f; A open g; A fork; A close 3; C close 3; B open f"],
    ];
    ui.button(player, "執行", go);
    EX.forEach(([t, v]) => ui.button(player, t, () => { inp.value = v; go(); }, "ghost"));
    inp.value = EX[1][1];
    const demo = run(parse(EX[1][1]).cmds);
    demo[0].caption = iconHTML("play") + " 按播放看示範：A 開檔後 fork，child C 先寫 4 bytes，A 再寫 2 bytes。輸入框可以自己排操作（例如 <code>A open f; B open f; A read 3 4</code>），快捷鍵是幾個經典情境。";
    player.load(demo, { autoplay: false });
  });

  // ===================== 靜態圖 =====================
  // 圖：五種目錄結構
  figure("fsi-dir-structures", () => {
    const nodes = [], edges = [], labels = [];
    const box = (id, t, x, y, st, w) => nodes.push({ id, label: t, shape: "box", w: w || 64, h: 28, x, y, state: st || "default" });
    const fl = (id, t, x, y, st) => nodes.push({ id, label: t, shape: "circle", r: 23, x, y, state: st || "found" });
    const e = (a, b, st, dashed) => edges.push({ from: a, to: b, directed: true, state: st || "default", dashed: !!dashed });
    // (a) single-level
    labels.push({ id: "ta", x: 170, y: 18, text: "(a) single-level", cls: "title" });
    box("a0", "目錄", 170, 56, "compare");
    ["a", "b", "test", "x", "data"].forEach((t, i) => { fl("a" + (i + 1), t, 50 + i * 60, 136); e("a0", "a" + (i + 1)); });
    labels.push({ id: "na", x: 170, y: 192, text: "所有人共用一層：檔名不能重複", anchor: "middle" });
    // (b) two-level
    labels.push({ id: "tb", x: 540, y: 18, text: "(b) two-level（MFD → UFD）", cls: "title" });
    box("b0", "MFD", 540, 56, "compare");
    box("b1", "user1", 450, 104, "default", 70); box("b2", "user2", 630, 104, "default", 70);
    e("b0", "b1"); e("b0", "b2");
    fl("b3", "a", 410, 152); fl("b4", "test", 490, 152); fl("b5", "a", 590, 152); fl("b6", "x", 670, 152);
    e("b1", "b3"); e("b1", "b4"); e("b2", "b5"); e("b2", "b6");
    labels.push({ id: "nb", x: 540, y: 192, text: "不同使用者可以同名；不能自建子目錄", anchor: "middle" });
    // (c) tree
    labels.push({ id: "tc", x: 120, y: 222, text: "(c) tree", cls: "title" });
    box("c0", "/", 120, 260, "compare");
    box("c1", "bin", 60, 316); box("c2", "home", 180, 316);
    fl("c3", "ls", 60, 376); box("c4", "amy", 180, 376);
    fl("c5", "a.c", 180, 436);
    e("c0", "c1"); e("c0", "c2"); e("c1", "c3"); e("c2", "c4"); e("c4", "c5");
    labels.push({ id: "nc", x: 120, y: 476, text: "每個檔案只有一條路徑", anchor: "middle" });
    // (d) acyclic graph
    labels.push({ id: "td", x: 360, y: 222, text: "(d) acyclic graph", cls: "title" });
    box("d0", "/", 360, 260, "compare");
    box("d1", "amy", 300, 316); box("d2", "bob", 420, 316);
    fl("d3", "proj", 360, 396, "active");
    e("d0", "d1"); e("d0", "d2"); e("d1", "d3", "active"); e("d2", "d3", "active");
    labels.push({ id: "nd", x: 360, y: 450, text: "共享：兩條路徑到同一個檔案", anchor: "middle" });
    labels.push({ id: "nd2", x: 360, y: 476, text: "刪除要靠 reference count", anchor: "middle" });
    // (e) general graph
    labels.push({ id: "te", x: 600, y: 222, text: "(e) general graph", cls: "title" });
    box("e0", "/", 600, 260, "compare");
    box("e1", "amy", 540, 336); box("e2", "sub", 670, 336);
    fl("e3", "f", 670, 416);
    e("e0", "e1"); e("e1", "e2"); e("e2", "e3");
    e("e2", "e0", "removed", true);
    labels.push({ id: "ne", x: 650, y: 284, text: "指回祖先", cls: "warn", anchor: "start" });
    labels.push({ id: "ne2", x: 600, y: 476, text: "有環：走訪會繞圈、count 不歸零", anchor: "middle" });
    return { width: 720, height: 494, nodes, edges, labels };
  });

  // 圖：hard link 與 symbolic link
  figure("fsi-hard-vs-soft", () => {
    const nodes = [], edges = [], labels = [];
    const box = (id, t, x, y, st, w) => nodes.push({ id, label: t, shape: "box", w: w || 150, h: 30, x, y, state: st || "default" });
    labels.push({ id: "ta", x: 180, y: 18, text: "(a) hard link：兩個名字、同一個 inode", cls: "title" });
    box("a1", "amy/a.txt → i3", 90, 64, "compare", 140); box("a2", "tmp/b → i3", 270, 64, "compare", 140);
    box("a3", "i3（link count 2）", 180, 140, "found", 170);
    box("a4", "資料 block", 180, 210, "default", 120);
    edges.push({ from: "a1", to: "a3", directed: true }); edges.push({ from: "a2", to: "a3", directed: true }); edges.push({ from: "a3", to: "a4", directed: true });
    labels.push({ id: "na", x: 180, y: 254, text: "rm amy/a.txt → count 1，b 照樣讀得到", anchor: "middle" });
    labels.push({ id: "ta2", x: 550, y: 18, text: "(b) symbolic link：存路徑字串的新檔案", cls: "title" });
    box("b1", "tmp/s → i5", 440, 64, "compare", 130); box("b2", "amy/a.txt → i3", 650, 64, "compare", 150);
    box("b3", "i5：\"/home/amy/a.txt\"", 440, 140, "active", 232); box("b4", "i3（link count 1）", 650, 140, "found", 164);
    edges.push({ from: "b1", to: "b3", directed: true }); edges.push({ from: "b2", to: "b4", directed: true });
    edges.push({ from: "b3", to: "b2", directed: true, dashed: true, state: "active" });
    box("b5", "rm amy/a.txt 之後", 550, 210, "removed", 170);
    labels.push({ id: "nb", x: 550, y: 254, text: "i5 還在，路徑卻找不到 → dangling", cls: "warn", anchor: "middle" });
    return { width: 740, height: 272, nodes, edges, labels };
  });

  // 圖：三種存取方式
  figure("fsi-access-methods", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "ta", x: 16, y: 18, text: "(a) sequential：只能從目前位置往後讀寫，或倒回開頭", cls: "title", anchor: "start" });
    for (let i = 0; i < 8; i++) nodes.push({ id: "s" + i, label: "R" + i, shape: "box", w: 52, h: 30, x: 60 + i * 64, y: 62, state: i < 3 ? "visited" : i === 3 ? "compare" : "default" });
    labels.push({ id: "sp", x: 252, y: 98, text: "↑ 目前位置 cp", anchor: "middle" });
    labels.push({ id: "sn", x: 590, y: 62, text: "read next → cp + 1", anchor: "start" });
    labels.push({ id: "tb", x: 16, y: 134, text: "(b) direct（relative）：給記錄編號 n，直接算出位置", cls: "title", anchor: "start" });
    for (let i = 0; i < 8; i++) nodes.push({ id: "d" + i, label: "B" + i, shape: "box", w: 52, h: 30, x: 60 + i * 64, y: 176, state: i === 5 ? "found" : "default" });
    labels.push({ id: "dn", x: 380, y: 212, text: "↑ read(5)：不必經過 B0～B4", anchor: "middle" });
    labels.push({ id: "tc", x: 16, y: 248, text: "(c) indexed（ISAM）：記憶體的 master index → 磁碟的 secondary index → 資料", cls: "title", anchor: "start" });
    nodes.push({ id: "m", label: "master index（記憶體）", shape: "box", w: 190, h: 32, x: 120, y: 300, state: "compare" });
    ["A–F", "G–M", "N–Z"].forEach((t, i) => nodes.push({ id: "x" + i, label: "secondary " + t, shape: "box", w: 150, h: 30, x: 360, y: 290 + i * 46 - 20, state: i === 1 ? "active" : "default" }));
    ["G–H", "I–K", "L–M"].forEach((t, i) => nodes.push({ id: "y" + i, label: "資料 " + t, shape: "box", w: 110, h: 30, x: 600, y: 290 + i * 46 - 20, state: i === 1 ? "found" : "default" }));
    for (let i = 0; i < 3; i++) edges.push({ from: "m", to: "x" + i, directed: true, state: i === 1 ? "active" : "default" });
    for (let i = 0; i < 3; i++) edges.push({ from: "x1", to: "y" + i, directed: true, state: i === 1 ? "found" : "default" });
    labels.push({ id: "cn", x: 360, y: 386, text: "找 key「J」：記憶體二分搜尋 → 讀 1 次 secondary → 讀 1 次資料 = 2 次磁碟 I/O", anchor: "middle" });
    return { width: 720, height: 404, nodes, edges, labels };
  });

  // 圖：UNIX 權限的 9 個位元
  figure("fsi-permission-bits", () => {
    const nodes = [], labels = [];
    const ch = ["-", "r", "w", "x", "r", "-", "x", "-", "-", "-"];
    const grp = ["類型", "owner", "owner", "owner", "group", "group", "group", "others", "others", "others"];
    ch.forEach((c, i) => nodes.push({ id: "c" + i, label: c, shape: "box", w: 44, h: 36, x: 90 + i * 54, y: 70, state: i === 0 ? "muted" : i <= 3 ? "compare" : i <= 6 ? "active" : "found" }));
    labels.push({ id: "t", x: 16, y: 22, text: "ls -l 顯示：-rwxr-x---　（chmod 750）", cls: "title", anchor: "start" });
    [[2, "owner（u）"], [5, "group（g）"], [8, "others（o）"]].forEach(([i, t]) => labels.push({ id: "g" + i, x: 90 + i * 54, y: 30 + 14, text: t, cls: "strong" }));
    labels.push({ id: "g0", x: 90, y: 44, text: grp[0], cls: "strong" });
    const bits = ["", "1", "1", "1", "1", "0", "1", "0", "0", "0"];
    bits.forEach((b, i) => { if (i) labels.push({ id: "b" + i, x: 90 + i * 54, y: 112, text: b }); });
    labels.push({ id: "bl", x: 16, y: 112, text: "二進位", anchor: "start" });
    [[2, "4+2+1 = 7"], [5, "4+0+1 = 5"], [8, "0+0+0 = 0"]].forEach(([i, t]) => labels.push({ id: "o" + i, x: 90 + i * 54, y: 140, text: t, cls: "strong" }));
    labels.push({ id: "ol", x: 16, y: 140, text: "八進位", anchor: "start" });
    labels.push({ id: "n", x: 16, y: 176, text: "每組三個位元 r = 4、w = 2、x = 1；檢查時只用第一個符合身分的那一組", anchor: "start" });
    return { width: 640, height: 194, nodes, edges: [], labels };
  });

  // 圖：mount 前後
  figure("fsi-mount", () => {
    const nodes = [], edges = [], labels = [];
    const box = (id, t, x, y, st) => nodes.push({ id, label: t, shape: "box", w: 76, h: 28, x, y, state: st || "default" });
    const e = (a, b, st, dashed) => edges.push({ from: a, to: b, directed: true, state: st || "default", dashed: !!dashed });
    labels.push({ id: "ta", x: 130, y: 18, text: "(a) 根檔案系統", cls: "title" });
    box("r", "/", 130, 56, "compare"); box("h", "home", 60, 116); box("m", "mnt", 200, 116, "active");
    box("old", "old.txt", 200, 176, "muted");
    e("r", "h"); e("r", "m"); e("m", "old", "muted");
    labels.push({ id: "tb", x: 340, y: 18, text: "(b) USB 上的檔案系統", cls: "title" });
    box("u", "（根）", 340, 56, "found"); box("u1", "photos", 290, 116, "found"); box("u2", "doc", 390, 116, "found");
    e("u", "u1"); e("u", "u2");
    labels.push({ id: "tc", x: 580, y: 18, text: "(c) mount 到 /mnt 之後", cls: "title" });
    box("R", "/", 580, 56, "compare"); box("H", "home", 510, 116); box("M", "mnt", 650, 116, "active");
    box("P", "photos", 600, 176, "found"); box("D", "doc", 700, 176, "found");
    e("R", "H"); e("R", "M"); e("M", "P"); e("M", "D");
    labels.push({ id: "n1", x: 200, y: 214, text: "old.txt 被蓋住（卸載後才看得到）", anchor: "middle" });
    labels.push({ id: "n2", x: 610, y: 214, text: "/mnt/photos 就是 USB 的 /photos", anchor: "middle" });
    return { width: 740, height: 232, nodes, edges, labels };
  });
})();
