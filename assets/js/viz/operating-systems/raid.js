/* =====================================================================
   RAID 主題的圖與動畫
   - raid-sim : 選 RAID 0／1／4／5／6／1+0 與碟數，畫出 4 個 stripe 在各碟上的 block 排列
                （每個 block 4 bits）。操作：小寫入（逐步顯示每次 I/O 與新 parity 的 XOR）、
                連續讀取（哪些碟可以同一輪平行讀）、讓 1～2 顆碟故障後由 hot spare 逐 stripe 重建
   - 靜態圖：bit-level 與 block-level striping、六種等級的配置、RAID 1+0 與 0+1 壞兩顆
   顏色：P、Q 是 block 的「角色」，用分組色 g1、g2；RAID 1+0 的鏡像組用 g3～g5；
         讀取、計算、寫入、故障、重建完成才用狀態色（CLAUDE.md 9.4）
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/operating-systems/raid.c 原封不動取出（.work/build_js.py 產生）
  const CODES = {
    "layout": [
      "/* parity 放在哪顆磁碟：RAID 4 固定最後一顆，RAID 5／6 每個 stripe 往前輪一顆 */",
      "int parityDisk(int level, int s, int n) {",
      "  if (level == RAID4) return n - 1;",
      "  return (n - 1) - s % n;",
      "}",
      "",
      "/* RAID 6 的 Q 放在 P 的下一顆（超過最後一顆就繞回第 0 顆） */",
      "int qDisk(int s, int n) {",
      "  return (parityDisk(RAID6, s, n) + 1) % n;",
      "}",
      "",
      "/* 第 b 個資料 block 放在第幾個 stripe、哪顆磁碟（有鏡像的回傳第一份） */",
      "void locate(int level, int n, int b, int *stripe, int *disk) {",
      "  int k;                                   /* 每個 stripe 有幾個資料 block */",
      "  if (level == RAID0) k = n;",
      "  else if (level == RAID1) k = 1;",
      "  else if (level == RAID10) k = n / 2;",
      "  else if (level == RAID6) k = n - 2;",
      "  else k = n - 1;                          /* RAID 4、5 */",
      "  *stripe = b / k;",
      "  int j = b % k;                           /* 它是這個 stripe 的第幾個資料 block */",
      "  if (level == RAID0) { *disk = j; return; }",
      "  if (level == RAID1) { *disk = 0; return; }      /* 每顆都有一份 */",
      "  if (level == RAID10) { *disk = 2 * j; return; } /* 鏡像組 j 的第一顆 */",
      "  int p = parityDisk(level, *stripe, n);",
      "  int q = level == RAID6 ? qDisk(*stripe, n) : -1;",
      "  for (int d = 0; d < n; d++) {            /* 依序跳過 parity（和 Q）那幾顆 */",
      "    if (d == p || d == q) continue;",
      "    if (j-- == 0) { *disk = d; return; }",
      "  }",
      "}"
    ],
    "write": [
      "/* 小寫入（read-modify-write）：只改一個資料 block，不必讀整個 stripe */",
      "int smallWrite(Block *data, Block *parity, Block newData) {",
      "  int io = 0;",
      "  Block oldData = *data;     io++;       /* 1. 讀舊資料 */",
      "  Block oldParity = *parity; io++;       /* 2. 讀舊 parity */",
      "  Block newParity = oldParity ^ oldData ^ newData;   /* 3. 算新 parity（不用 I/O） */",
      "  *data = newData;           io++;       /* 4. 寫新資料 */",
      "  *parity = newParity;       io++;       /* 5. 寫新 parity */",
      "  return io;                             /* 4 次 I/O，牽涉 2 顆磁碟 */",
      "}"
    ],
    "write6": [
      "/* RAID 6 小寫入：資料、P、Q 各讀一次、寫一次，共 6 次 I/O */",
      "int smallWrite6(Block *data, Block *p, Block *q, int j, Block newData) {",
      "  int io = 0;",
      "  Block oldData = *data; io++;             /* 讀舊資料、舊 P、舊 Q */",
      "  Block oldP = *p;       io++;",
      "  Block oldQ = *q;       io++;",
      "  Block delta = oldData ^ newData;         /* 資料改了哪些位元 */",
      "  Block g = 1;",
      "  for (int i = 0; i < j; i++) g = gfMul(g, 2);   /* 第 j 個資料 block 的係數 g^j */",
      "  *data = newData;              io++;",
      "  *p = oldP ^ delta;            io++;",
      "  *q = oldQ ^ gfMul(g, delta);  io++;",
      "  return io;",
      "}"
    ],
    "rebuild": [
      "/* 一個 block 遺失：把同一 stripe 其他所有 block（含 parity）XOR 起來就是它 */",
      "Block rebuild(const Block stripe[], int n, int lost) {",
      "  Block x = 0;",
      "  for (int i = 0; i < n; i++)",
      "    if (i != lost) x ^= stripe[i];",
      "  return x;",
      "}"
    ],
    "rebuild6": [
      "/* 一個 block 遺失：把同一 stripe 其他所有 block（含 parity）XOR 起來就是它 */",
      "Block rebuild(const Block stripe[], int n, int lost) {",
      "  Block x = 0;",
      "  for (int i = 0; i < n; i++)",
      "    if (i != lost) x ^= stripe[i];",
      "  return x;",
      "}",
      "",
      "/* Q = g^0·D0 ⊕ g^1·D1 ⊕ g^2·D2 ⊕ …（g = 2）：每個資料 block 乘上不同的係數 */",
      "Block qOf(const Block data[], int k) {",
      "  Block q = 0, g = 1;",
      "  for (int i = 0; i < k; i++) {",
      "    q ^= gfMul(g, data[i]);",
      "    g = gfMul(g, 2);",
      "  }",
      "  return q;",
      "}",
      "",
      "/* RAID 6：資料 x 和 P 一起壞了，只剩 Q 可用 */",
      "Block rebuildWithQ(const Block data[], int k, int x, Block Q) {",
      "  Block rest = Q, g = 1, gx = 1;",
      "  for (int i = 0; i < k; i++) {",
      "    if (i == x) gx = g;",
      "    else rest ^= gfMul(g, data[i]);        /* 扣掉其他資料的貢獻，剩 gx·Dx */",
      "    g = gfMul(g, 2);",
      "  }",
      "  return gfMul(rest, gfInv(gx));",
      "}",
      "",
      "/* RAID 6：兩個資料 block x、y 同時遺失，用 P、Q 兩個方程式解兩個未知數 */",
      "void rebuildTwo(Block data[], int k, int x, int y, Block P, Block Q) {",
      "  Block px = P, qx = Q, gx = 1, gy = 1, g = 1;",
      "  for (int i = 0; i < k; i++) {",
      "    if (i == x) gx = g;",
      "    else if (i == y) gy = g;",
      "    else { px ^= data[i]; qx ^= gfMul(g, data[i]); }",
      "    g = gfMul(g, 2);",
      "  }",
      "  /* px = Dx ⊕ Dy，qx = gx·Dx ⊕ gy·Dy → Dx = (qx ⊕ gy·px) / (gx ⊕ gy) */",
      "  data[x] = gfMul(qx ^ gfMul(gy, px), gfInv(gx ^ gy));",
      "  data[y] = px ^ data[x];",
      "}"
    ],
    "mirror": [
      "/* 鏡像：壞掉的磁碟 d 從同一組裡還活著的另一顆複製；-1 表示整組都壞了 */",
      "int mirrorSource(int level, int n, int d, const int failed[]) {",
      "  if (level == RAID10) return failed[d ^ 1] ? -1 : (d ^ 1);   /* 一組只有兩顆 */",
      "  for (int i = 1; i < n; i++)                                 /* RAID 1：任一份都行 */",
      "    if (!failed[(d + i) % n]) return (d + i) % n;",
      "  return -1;",
      "}"
    ]
  };

  const ln = (code, s) => {
    const i = code.findIndex((l) => l.includes(s));
    if (i < 0) throw new Error("找不到程式碼行：" + s);
    return i + 1;
  };

  /* ---------- 和 raid.c 相同的計算 ---------- */
  const bits = (v) => v.toString(2).padStart(4, "0");
  function gfMul(a, b) {
    let r = 0;
    while (b) {
      if (b & 1) r ^= a;
      b >>= 1;
      a = (a << 1) & 0xff;
      if (a & 0x10) a ^= 0x13;
    }
    return r;
  }
  function gfInv(a) { for (let b = 1; b < 16; b++) if (gfMul(a, b) === 1) return b; return 0; }
  const gPow = (j) => { let g = 1; for (let i = 0; i < j; i++) g = gfMul(g, 2); return g; };

  const NAME = { "0": "RAID 0", "1": "RAID 1", "4": "RAID 4", "5": "RAID 5", "6": "RAID 6", "10": "RAID 1+0" };
  const LEVELS = ["0", "1", "4", "5", "6", "10"];
  const ROWS = 4;
  const VAL = [11, 6, 12, 9, 5, 14, 3, 10, 7, 13, 2, 15, 4, 8, 1, 11, 6, 12, 9, 5, 14, 3, 10, 7];

  const perStripe = (lv, n) => ({ "0": n, "1": 1, "10": n / 2, "6": n - 2 })[lv] || n - 1;
  const parityDisk = (lv, s, n) => (lv === "4" ? n - 1 : (n - 1) - (s % n));
  const qDisk = (s, n) => (parityDisk("6", s, n) + 1) % n;
  function checkN(lv, n) {
    if (lv === "0" || lv === "1") return n >= 2 && n <= 6 ? null : `${NAME[lv]} 的碟數要是 2～6。`;
    if (lv === "4" || lv === "5") return n >= 3 && n <= 6 ? null : `${NAME[lv]} 至少要 3 顆（2 顆資料 + 1 顆 parity 的空間），這裡最多 6 顆。`;
    if (lv === "6") return n >= 4 && n <= 6 ? null : "RAID 6 至少要 4 顆（每個 stripe 有 P、Q 兩個 block），這裡最多 6 顆。";
    return n === 4 || n === 6 ? null : "RAID 1+0 要兩顆一組鏡像，碟數只能是 4 或 6。";
  }

  register("raid-sim", function (root) {
    const W = 720, H = 350;
    const player = new Player(root, {
      title: "RAID Layout and Operations RAID 配置、寫入、讀取與重建",
      width: W, height: H, wide: true,
      code: CODES.write,
      legend: [["g1", "parity P"], ["g2", "Q（RAID 6）"], ["compare", "讀取"], ["active", "計算／準備寫入"], ["new", "剛寫入"], ["removed", "故障"], ["found", "重建完成"], ["visited", "已讀過"]],
    });

    /* ---------- 資料模型 ---------- */
    let lv = "5", n = 4, grid = [], lost = new Set(), spare = new Set(), failed = new Set();
    function build(level, count) {
      lv = level; n = count; lost = new Set(); spare = new Set(); failed = new Set();
      const k = perStripe(lv, n);
      grid = [];
      for (let s = 0; s < ROWS; s++) {
        const row = [];
        if (lv === "0") for (let d = 0; d < n; d++) row.push({ kind: "D", b: s * n + d, j: d });
        else if (lv === "1") for (let d = 0; d < n; d++) row.push({ kind: "D", b: s, j: 0 });
        else if (lv === "10") for (let d = 0; d < n; d++) row.push({ kind: "D", b: s * k + (d >> 1), j: d >> 1 });
        else {
          const p = parityDisk(lv, s, n), q = lv === "6" ? qDisk(s, n) : -1;
          let j = 0;
          for (let d = 0; d < n; d++) {
            if (d === p) row.push({ kind: "P" });
            else if (d === q) row.push({ kind: "Q" });
            else { row.push({ kind: "D", b: s * k + j, j }); j++; }
          }
        }
        row.forEach((c) => { if (c.kind === "D") c.val = VAL[c.b % VAL.length]; });
        grid.push(row);
        recompute(s);
      }
    }
    const dataOf = (s) => grid[s].filter((c) => c.kind === "D").sort((a, b) => a.j - b.j);
    const uniq = (s) => { const seen = new Set(); return dataOf(s).filter((c) => (seen.has(c.j) ? false : seen.add(c.j))); };
    function recompute(s) {
      const ds = uniq(s);
      grid[s].forEach((c) => {
        if (c.kind === "P") c.val = ds.reduce((x, c2) => x ^ c2.val, 0);
        if (c.kind === "Q") c.val = ds.reduce((x, c2) => x ^ gfMul(gPow(c2.j), c2.val), 0);
      });
    }
    const totalData = () => ROWS * perStripe(lv, n);
    const cellName = (s, d) => { const c = grid[s][d]; return c.kind === "D" ? "D" + c.b : c.kind + s; };
    const diskOfKind = (s, kind) => grid[s].findIndex((c) => c.kind === kind);
    const copies = (b) => {
      const out = [];
      grid.forEach((row, s) => row.forEach((c, d) => { if (c.kind === "D" && c.b === b) out.push([s, d]); }));
      return out;
    };

    /* ---------- 畫面 ---------- */
    const colX = (d) => 110 + (610 - n * 100) / 2 + d * 100 + 50;
    const rowY = (s) => 104 + s * 44;
    function frame(caption, line, o = {}) {
      const st = o.st || {}, nodes = [], labels = [];
      for (let d = 0; d < n; d++) {
        const tone = lv === "10" ? ["g3", "g4", "g5"][d >> 1] : undefined;
        const hs = o.hdr && o.hdr[d] ? o.hdr[d] : failed.has(d) ? "removed" : "default";
        nodes.push({ id: "h" + d, label: spare.has(d) ? "Spare→" + d : "Disk " + d, x: colX(d), y: 46, shape: "box", w: 90, h: 30, state: hs, tone });
        for (let s = 0; s < ROWS; s++) {
          const c = grid[s][d], key = s + "," + d;
          const tn = c.kind === "P" ? "g1" : c.kind === "Q" ? "g2" : undefined;
          const unk = lost.has(key);
          nodes.push({
            id: "c" + key, label: cellName(s, d) + " " + (unk ? "????" : bits(c.val)), x: colX(d), y: rowY(s), shape: "box", w: 90, h: 34,
            state: st[key] || (unk ? "removed" : "default"), tone: tn,
          });
        }
      }
      if (lv === "10") for (let j = 0; j < n / 2; j++) labels.push({ id: "pair" + j, x: (colX(2 * j) + colX(2 * j + 1)) / 2, y: 16, text: `鏡像組 ${j}` });
      for (let s = 0; s < ROWS; s++) labels.push({ id: "r" + s, x: 58, y: rowY(s), text: "Stripe " + s });
      labels.push({ id: "lv", x: 58, y: 46, text: `${NAME[lv]}`, cls: "strong" });
      if (o.calc) labels.push({ id: "calc", x: W / 2, y: 294, text: o.calc, cls: "strong" });
      if (o.io) labels.push({ id: "io", x: W / 2, y: 326, text: o.io, cls: o.ioCls || "" });
      return { nodes, edges: [], labels, caption, line: line == null ? null : line };
    }
    const errFrame = (msg) => frame(`${iconHTML("alert")} ${msg}`, null);
    function summaryText() {
      const k = perStripe(lv, n);
      const tol = { "0": "0 顆：任何一顆壞掉就掉資料", "1": `${n - 1} 顆：只要還剩一份就好`, "4": "1 顆", "5": "1 顆", "6": "任兩顆", "10": `保證 1 顆；運氣好（每組各壞一顆）最多 ${n / 2} 顆` }[lv];
      const cap = lv === "1" ? `1/${n}` : lv === "10" ? "1/2" : `${k}/${n}`;
      return `每個 stripe 有 ${k} 個資料 block，可用容量 = ${cap}；可容忍 ${tol}。`;
    }

    /* ---------- 小寫入 ---------- */
    function writeOp(b, v) {
      const r = new Recorder();
      const cs = copies(b), [s, d] = cs[0], j = grid[s][d].j;
      const nm = "D" + b, old = grid[s][d].val;
      const keyOf = ([a, c]) => a + "," + c;
      const mark = (list, state, extra = {}) => { const m = Object.assign({}, extra); list.forEach((x) => (m[keyOf(x)] = state)); return m; };
      const where = cs.map(([, c]) => "Disk " + c).join("、");
      if (lv === "0" || lv === "1" || lv === "10") {
        const code = CODES.layout;
        player.setCode(code);
        const lineLv = ln(code, lv === "0" ? "if (level == RAID0) { *disk" : lv === "1" ? "if (level == RAID1) { *disk" : "if (level == RAID10) { *disk");
        r.push(frame(`要把 <b>${nm}</b> 從 ${bits(old)} 改成 <b>${bits(v)}</b>。${nm} 在 stripe ${s}，存放在 ${where}。`, lineLv, { st: mark(cs, "active") }));
        cs.forEach(([a, c]) => (grid[a][c].val = v));
        const io = cs.length;
        const why = lv === "0" ? "RAID 0 沒有冗餘，只要寫這一塊。" : `每一份副本都要寫，${io} 次寫入在不同的碟上，可以同時進行，不必先讀任何東西。`;
        r.push(frame(`寫入 ${where}。${why}`, lineLv, { st: mark(cs, "new"), io: `I/O：寫 ${io} 次，牽涉 ${io} 顆碟` }));
        r.push(frame(`完成。${lv === "0" ? "寫入最快，但沒有任何保護。" : "鏡像的小寫入不用讀，比 RAID 5 的 4 次 I/O 少；代價是容量只剩 " + (lv === "1" ? `1/${n}` : "一半") + "。"}`, null, { st: mark(cs, "found"), io: `I/O：寫 ${io} 次，牽涉 ${io} 顆碟` }));
        return r.frames;
      }
      const pd = diskOfKind(s, "P"), P = grid[s][pd];
      if (lv === "4" || lv === "5") {
        const code = CODES.write;
        player.setCode(code);
        r.push(frame(`要把 <b>${nm}</b> 改成 <b>${bits(v)}</b>。${nm} 在 stripe ${s} 的 Disk ${d}，這個 stripe 的 parity P${s} 在 Disk ${pd}。不重算整個 stripe，只用舊值算差異。`, ln(code, "int smallWrite("), { st: mark(cs, "active") }));
        r.push(frame(`第 1 次 I/O：讀舊資料 ${nm} = ${bits(old)}。`, ln(code, "1. 讀舊資料"), { st: mark(cs, "compare"), io: "I/O：讀 1" }));
        r.push(frame(`第 2 次 I/O：讀舊 parity P${s} = ${bits(P.val)}。它和 ${nm} 在不同碟，這兩次讀可以同時做。`, ln(code, "2. 讀舊 parity"), { st: mark(cs, "compare", { [s + "," + pd]: "compare" }), io: "I/O：讀 2" }));
        const np = P.val ^ old ^ v;
        r.push(frame(`在記憶體算新 parity：舊 P ⊕ 舊 D 把舊資料的貢獻消掉，再 ⊕ 新 D 加上新資料。不需要讀其他 ${perStripe(lv, n) - 1} 個資料 block。`, ln(code, "3. 算新 parity"), { st: mark(cs, "visited", { [s + "," + pd]: "active" }), calc: `新 P${s} = ${bits(P.val)} ⊕ ${bits(old)} ⊕ ${bits(v)} = ${bits(np)}`, io: "I/O：讀 2" }));
        grid[s][d].val = v;
        r.push(frame(`第 3 次 I/O：寫新資料 ${nm} = ${bits(v)}。`, ln(code, "4. 寫新資料"), { st: mark(cs, "new", { [s + "," + pd]: "active" }), calc: `新 P${s} = ${bits(np)}`, io: "I/O：讀 2、寫 1" }));
        P.val = np;
        r.push(frame(`第 4 次 I/O：寫新 parity P${s} = ${bits(np)}。`, ln(code, "5. 寫新 parity"), { st: mark(cs, "new", { [s + "," + pd]: "new" }), io: `I/O：讀 2、寫 2，共 4 次，牽涉 Disk ${d}、Disk ${pd} 兩顆`, ioCls: "warn" }));
        const all = uniq(s).map((c) => bits(c.val)).join(" ⊕ ");
        const tail = lv === "4"
          ? `RAID 4 的 parity 全在 Disk ${n - 1}：任何一個 stripe 的小寫入都要讀寫它，它就成了瓶頸，其他碟再閒也只能排隊。`
          : `RAID 5 的 parity 輪流放：另一個 stripe 的小寫入 parity 在別顆碟，只要兩次寫入用到的碟不重疊，就能同時進行。`;
        r.push(frame(`完成，驗算：整個 stripe 的資料重新 XOR 也是 ${bits(np)}。${tail}`, ln(code, "return io;"), { st: mark(cs, "found", { [s + "," + pd]: "found" }), calc: `${all} = ${bits(np)}`, io: "I/O：讀 2、寫 2，共 4 次" }));
        return r.frames;
      }
      // RAID 6
      const code = CODES.write6;
      player.setCode(code);
      const qd = diskOfKind(s, "Q"), Q = grid[s][qd];
      const kp = s + "," + pd, kq = s + "," + qd;
      r.push(frame(`要把 <b>${nm}</b> 改成 <b>${bits(v)}</b>。${nm} 是 stripe ${s} 的第 ${j} 個資料 block（Disk ${d}），P${s} 在 Disk ${pd}、Q${s} 在 Disk ${qd}，三個都要更新。`, ln(code, "int smallWrite6("), { st: mark(cs, "active") }));
      r.push(frame(`第 1～3 次 I/O：讀舊資料 ${bits(old)}、舊 P ${bits(P.val)}、舊 Q ${bits(Q.val)}，三顆碟可以同時讀。`, [ln(code, "Block oldData = *data; io++;"), ln(code, "Block oldP = *p;"), ln(code, "Block oldQ = *q;")], { st: mark(cs, "compare", { [kp]: "compare", [kq]: "compare" }), io: "I/O：讀 3" }));
      const delta = old ^ v, g = gPow(j);
      r.push(frame(`Δ 記下資料改了哪些位元。P 是純 XOR，直接 ⊕ Δ；Q 裡 ${nm} 的係數是 g<sup>${j}</sup> = ${g}（GF(2<sup>4</sup>) 的乘法），所以 Q 要 ⊕ g<sup>${j}</sup>·Δ。`, [ln(code, "Block delta ="), ln(code, "g = gfMul(g, 2);   /* 第 j")], { st: mark(cs, "visited", { [kp]: "active", [kq]: "active" }), calc: `Δ = ${bits(old)} ⊕ ${bits(v)} = ${bits(delta)}，g^${j}·Δ = ${bits(gfMul(g, delta))}`, io: "I/O：讀 3" }));
      grid[s][d].val = v;
      r.push(frame(`第 4 次 I/O：寫新資料 ${nm} = ${bits(v)}。`, ln(code, "*data = newData;              io++;"), { st: mark(cs, "new", { [kp]: "active", [kq]: "active" }), io: "I/O：讀 3、寫 1" }));
      const np = P.val ^ delta; P.val = np;
      r.push(frame(`第 5 次 I/O：寫新 P${s} = 舊 P ⊕ Δ = ${bits(np)}。`, ln(code, "*p = oldP ^ delta;"), { st: mark(cs, "new", { [kp]: "new", [kq]: "active" }), calc: `新 P = ${bits(np ^ delta)} ⊕ ${bits(delta)} = ${bits(np)}`, io: "I/O：讀 3、寫 2" }));
      const oq = Q.val, nq = oq ^ gfMul(g, delta); Q.val = nq;
      r.push(frame(`第 6 次 I/O：寫新 Q${s} = 舊 Q ⊕ g<sup>${j}</sup>·Δ = ${bits(nq)}。RAID 6 一次小寫入要 6 次 I/O、牽涉 3 顆碟，比 RAID 5 多一讀一寫，這是多容忍一顆碟的代價。`, ln(code, "*q = oldQ ^ gfMul(g, delta);"), { st: mark(cs, "found", { [kp]: "found", [kq]: "found" }), calc: `新 Q = ${bits(oq)} ⊕ ${bits(gfMul(g, delta))} = ${bits(nq)}`, io: `I/O：讀 3、寫 3，共 6 次，牽涉 Disk ${d}、${pd}、${qd}`, ioCls: "warn" }));
      return r.frames;
    }

    /* ---------- 連續讀取 ---------- */
    function readOp(c) {
      const code = CODES.layout;
      player.setCode(code);
      const r = new Recorder(), queue = Array.from({ length: n }, () => []);
      for (let b = 0; b < c; b++) {
        const cs = copies(b);
        let pick = cs[0];
        if (lv === "1") pick = cs[b % n];                     // 每顆都有一份：輪流分給不同碟
        if (lv === "10") pick = cs[cs[0][0] % 2];              // 同一組兩顆輪流
        queue[pick[1]].push(pick);
      }
      const rounds = Math.max(...queue.map((q) => q.length));
      const lineLoc = ln(code, "void locate(");
      r.push(frame(`讀 D0～D${c - 1} 共 ${c} 個 block。每顆碟一次只能讀一個 block，不同碟可以同時讀，所以看「最忙的那顆要讀幾塊」。${lv === "1" || lv === "10" ? "鏡像的每一份都能讀，讀取可以分給不同的副本。" : ""}`, lineLoc));
      const done = {};
      for (let k = 0; k < rounds; k++) {
        const st = Object.assign({}, done), busy = [], idle = [];
        queue.forEach((q, d) => {
          if (q[k]) { st[q[k][0] + "," + q[k][1]] = "compare"; busy.push(`Disk ${d}（${cellName(q[k][0], d)}）`); }
          else idle.push(d);
        });
        const why = idle.length
          ? `Disk ${idle.join("、")} 這一輪沒事做${lv === "4" && idle.includes(n - 1) ? `（Disk ${n - 1} 只放 parity，正常讀取用不到它）` : ""}。`
          : "所有碟都在工作。";
        r.push(frame(`第 ${k + 1} 輪：${busy.join("、")} 同時讀。${why}`, lv === "0" ? ln(code, "if (level == RAID0) { *disk") : lv === "1" ? ln(code, "if (level == RAID1) { *disk") : lv === "10" ? ln(code, "if (level == RAID10) { *disk") : ln(code, "if (j-- == 0)"), { st, io: `已讀 ${Object.keys(done).length + busy.length} / ${c} 塊` }));
        queue.forEach((q, d) => { if (q[k]) done[q[k][0] + "," + d] = "visited"; });
      }
      const per = c / rounds;
      r.push(frame(`共 ${rounds} 輪讀完 ${c} 塊，平均每輪 ${+per.toFixed(2)} 塊。若每顆碟 100 MB/s，這次讀取的吞吐量約 ${Math.round(per * 100)} MB/s（${+per.toFixed(2)} 顆碟的速度）。${lv === "4" ? "RAID 4 的 parity 碟不參與讀取，最多只有 " + (n - 1) + " 顆一起讀。" : lv === "5" || lv === "6" ? "parity 分散在每顆碟，每顆碟也都存著資料，大量讀取時所有碟都能出力。" : ""}`, null, { st: done, io: `${c} 塊 ÷ ${rounds} 輪 ≈ ${Math.round(per * 100)} MB/s`, ioCls: "strong" }));
      return r.frames;
    }

    /* ---------- 故障與重建 ---------- */
    function failOp(list) {
      const r = new Recorder();
      list.forEach((d) => { failed.add(d); for (let s = 0; s < ROWS; s++) lost.add(s + "," + d); });
      const names = list.map((d) => "Disk " + d).join("、");
      const code = lv === "6" ? CODES.rebuild6 : lv === "1" || lv === "10" ? CODES.mirror : CODES.rebuild;
      player.setCode(code);
      const head = lv === "6" ? ln(code, "Block rebuild(") : lv === "1" || lv === "10" ? ln(code, "int mirrorSource(") : ln(code, "Block rebuild(");
      r.push(frame(`${names} 故障，上面的 block 都讀不到了（????）。`, head));
      // 能不能救
      let fatal = null;
      if (lv === "0") fatal = "RAID 0 沒有任何冗餘，壞掉的碟上的 block 再也找不回來，<b>資料遺失</b>。";
      else if ((lv === "4" || lv === "5") && list.length > 1) fatal = `每個 stripe 只有一份 parity，一個方程式只解得出一個未知數；同一個 stripe 少了兩個 block（${names}），<b>資料遺失</b>。`;
      else if (lv === "1" && list.length >= n) fatal = "所有副本都壞了，<b>資料遺失</b>。";
      else if (lv === "10") {
        const bad = [];
        for (let j = 0; j < n / 2; j++) if (failed.has(2 * j) && failed.has(2 * j + 1)) bad.push(j);
        if (bad.length) fatal = `鏡像組 ${bad.join("、")} 的兩顆都壞了，這一組負責的 block 沒有任何一份留下，<b>資料遺失</b>。如果壞的兩顆分在不同組，就救得回來。`;
      }
      if (fatal) {
        r.push(frame(fatal, null, { io: "無法重建", ioCls: "warn" }));
        r.push(frame(`故障數超過 ${NAME[lv]} 能承受的範圍，RAID 就救不回來了；重要資料一定要另外備份。（按其他操作會重新建立陣列）`, null, { io: "無法重建", ioCls: "warn" }));
        build(lv, n);
        return r.frames;
      }
      list.forEach((d) => spare.add(d));
      const left = lv === "1" ? n - 1 - list.length : lv === "6" ? 2 - list.length : 0;
      r.push(frame(`hot spare 自動接手 ${names} 的位置，開始重建。重建期間陣列照常服務（degraded mode），但比較慢；${left > 0 ? `這段時間還能再承受 ${left} 顆故障` : lv === "10" ? "這段時間若壞掉那顆的鏡像夥伴也壞了，就會掉資料" : "這段時間若再壞一顆就會掉資料"}。`, head, { hdr: Object.fromEntries(list.map((d) => [d, "active"])) }));
      for (let s = 0; s < ROWS; s++) {
        const lostD = list.slice(), keys = lostD.map((d) => s + "," + d);
        const finish = (msg, line, extra = {}) => {
          keys.forEach((k) => lost.delete(k));
          r.push(frame(msg, line, Object.assign({ st: Object.fromEntries(keys.map((k) => [k, "found"])) }, extra)));
        };
        if (lv === "1" || lv === "10") {
          const st = {};
          const src = lostD.map((d) => {
            let sd = -1;
            if (lv === "10") sd = failed.has(d ^ 1) ? -1 : d ^ 1;
            else for (let i = 1; i < n; i++) if (!failed.has((d + i) % n)) { sd = (d + i) % n; break; }
            st[s + "," + sd] = "compare"; st[s + "," + d] = "active";
            return `Disk ${sd} → Disk ${d}`;
          });
          const lineM = ln(code, lv === "10" ? "if (level == RAID10) return" : "if (!failed[(d + i) % n]) return");
          r.push(frame(`Stripe ${s}：從同一組還活著的副本直接複製（${src.join("、")}），不用任何計算。`, lineM, { st }));
          finish(`Stripe ${s} 重建完成。`, lineM);
          continue;
        }
        if (lv === "4" || lv === "5") {
          const d = lostD[0], st = {};
          grid[s].forEach((c, dd) => { if (dd !== d) st[s + "," + dd] = "compare"; });
          st[s + "," + d] = "active";
          const others = grid[s].map((c, dd) => (dd === d ? null : bits(c.val))).filter((x) => x);
          r.push(frame(`Stripe ${s}：讀其他 ${n - 1} 顆碟上的 block（包括 parity），全部 XOR 起來就是遺失的 ${cellName(s, d)}。因為整個 stripe 的 XOR 等於 0，少一個就能補回來。`, ln(code, "if (i != lost) x ^= stripe[i];"), { st, calc: `${cellName(s, d)} = ${others.join(" ⊕ ")} = ${bits(grid[s][d].val)}`, io: `讀 ${n - 1} 塊、寫 1 塊` }));
          finish(`Stripe ${s}：把算出的 ${cellName(s, d)} = ${bits(grid[s][d].val)} 寫到 spare。`, ln(code, "return x;"), { calc: `${cellName(s, d)} = ${bits(grid[s][d].val)}` });
          continue;
        }
        // RAID 6
        const roles = lostD.map((d) => grid[s][d]);
        const isD = roles.filter((c) => c.kind === "D"), hasP = roles.some((c) => c.kind === "P"), hasQ = roles.some((c) => c.kind === "Q");
        const pd = diskOfKind(s, "P"), qd = diskOfKind(s, "Q");
        const readSt = (skipQ, skipP) => {
          const st = {};
          grid[s].forEach((c, dd) => {
            if (lostD.includes(dd)) st[s + "," + dd] = "active";
            else if ((skipQ && c.kind === "Q") || (skipP && c.kind === "P")) return;
            else st[s + "," + dd] = "compare";
          });
          return st;
        };
        const xorLine = ln(code, "if (i != lost) x ^= stripe[i];");
        const qLine = ln(code, "q ^= gfMul(g, data[i]);");
        if (isD.length === 2) {
          const [x, y] = isD.sort((a, b) => a.j - b.j);
          const others = uniq(s).filter((c) => c !== x && c !== y);
          let px = grid[s][pd].val, qx = grid[s][qd].val;
          others.forEach((c) => { px ^= c.val; qx ^= gfMul(gPow(c.j), c.val); });
          r.push(frame(`Stripe ${s}：少了兩個資料 block ${cellName(s, grid[s].indexOf(x))}、${cellName(s, grid[s].indexOf(y))}。先用 P、Q 扣掉其他資料的貢獻：P′ = D<sub>x</sub> ⊕ D<sub>y</sub>，Q′ = g<sup>${x.j}</sup>·D<sub>x</sub> ⊕ g<sup>${y.j}</sup>·D<sub>y</sub>，兩個方程式解兩個未知數。`, ln(code, "else { px ^= data[i]; qx ^= gfMul(g, data[i]); }"), { st: readSt(false, false), calc: `P′ = ${bits(px)}，Q′ = ${bits(qx)}` }));
          finish(`Stripe ${s}：D<sub>x</sub> = (Q′ ⊕ g<sup>${y.j}</sup>·P′) ÷ (g<sup>${x.j}</sup> ⊕ g<sup>${y.j}</sup>) = ${bits(x.val)}，D<sub>y</sub> = P′ ⊕ D<sub>x</sub> = ${bits(y.val)}，寫到 spare。只靠 XOR 做不到，這就是 Q 要用 GF 乘法的原因。`, [ln(code, "data[x] = gfMul("), ln(code, "data[y] = px ^ data[x];")], { calc: `D${x.b} = ${bits(x.val)}，D${y.b} = ${bits(y.val)}` });
          continue;
        }
        if (isD.length === 1 && hasP) {
          const x = isD[0];
          const rest = uniq(s).reduce((acc, c) => (c === x ? acc : acc ^ gfMul(gPow(c.j), c.val)), grid[s][qd].val);
          r.push(frame(`Stripe ${s}：資料 D${x.b} 和 P${s} 一起壞了，只剩 Q 能用。Q 扣掉其他資料的 g<sup>i</sup>·D<sub>i</sub>，剩下 g<sup>${x.j}</sup>·D${x.b}，再乘反元素。`, ln(code, "else rest ^= gfMul(g, data[i]);"), { st: readSt(false, true), calc: `D${x.b} = ${bits(rest)} · (g^${x.j})⁻¹ = ${bits(x.val)}` }));
          lost.delete(s + "," + grid[s].indexOf(x));
          r.push(frame(`Stripe ${s}：D${x.b} 回來了，P${s} 就是所有資料的 XOR。`, xorLine, { st: Object.assign(readSt(true, true), { [s + "," + grid[s].indexOf(x)]: "found", [s + "," + pd]: "active" }), calc: `P${s} = ${uniq(s).map((c) => bits(c.val)).join(" ⊕ ")} = ${bits(grid[s][pd].val)}` }));
          finish(`Stripe ${s} 重建完成。`, ln(code, "return x;"));
          continue;
        }
        if (isD.length === 1) {   // 資料（可能加上 Q）：先用 P 做 XOR
          const x = isD[0], xd = grid[s].indexOf(x);
          const others = grid[s].filter((c, dd) => dd !== xd && c.kind !== "Q").map((c) => bits(c.val));
          r.push(frame(`Stripe ${s}：只少一個資料 block，和 RAID 5 一樣用 P：其他資料與 P${s} 全部 XOR（不需要 Q）。`, xorLine, { st: readSt(true, false), calc: `D${x.b} = ${others.join(" ⊕ ")} = ${bits(x.val)}` }));
          if (hasQ) {
            lost.delete(s + "," + xd);
            r.push(frame(`Stripe ${s}：Q${s} 也壞了，資料都齊了就重算 Q = Σ g<sup>i</sup>·D<sub>i</sub>。`, qLine, { st: Object.assign(readSt(true, true), { [s + "," + xd]: "found", [s + "," + qd]: "active" }), calc: `Q${s} = ${bits(grid[s][qd].val)}` }));
          }
          finish(`Stripe ${s} 重建完成。`, hasQ ? ln(code, "return q;") : ln(code, "return x;"));
          continue;
        }
        // 只少 P 和／或 Q：資料都在，直接重算
        const parts = [];
        if (hasP) parts.push(`P${s} = 資料的 XOR = ${bits(grid[s][pd].val)}`);
        if (hasQ) parts.push(`Q${s} = Σ g^i·D_i = ${bits(grid[s][qd].val)}`);
        r.push(frame(`Stripe ${s}：資料 block 都還在，壞的只是 ${hasP && hasQ ? "P 和 Q" : hasP ? "P" : "Q"}，讀出資料重算即可。`, hasQ ? qLine : xorLine, { st: readSt(true, true), calc: parts.join("，") }));
        finish(`Stripe ${s} 重建完成。`, hasQ ? ln(code, "return q;") : ln(code, "return x;"));
      }
      failed = new Set(); spare = new Set();
      const per = lv === "1" || lv === "10" ? "每個 stripe 只要讀一份副本" : `每個 stripe 都要讀其餘 ${n - list.length} 顆碟`;
      r.push(frame(`重建完成，陣列恢復正常。${per}，等於把整顆碟的容量讀過一遍，碟越大重建越久；這段期間是最危險的時候。`, null, { io: `重建了 ${list.length} 顆碟 × ${ROWS} 個 stripe`, ioCls: "ok" }));
      return r.frames;
    }

    /* ---------- 輸入與按鈕 ---------- */
    const lab = (t) => { const s = document.createElement("span"); s.textContent = t; player.toolbar.appendChild(s); };
    const lvBtns = {};
    LEVELS.forEach((l) => { lvBtns[l] = ui.button(player, NAME[l], () => apply(l), l === lv ? "primary" : "ghost"); });
    const paint = () => LEVELS.forEach((l) => { lvBtns[l].className = "vop " + (l === lv ? "primary" : "ghost"); });
    lab("碟數");
    const inN = ui.input(player, { value: "4", width: 44 });
    ui.button(player, "套用", () => apply(lv), "ghost");
    lab("寫 D");
    const inB = ui.input(player, { value: "4", width: 44 });
    lab("新值");
    const inV = ui.input(player, { value: "1010", width: 60 });
    ui.button(player, "小寫入", () => doWrite());
    lab("從 D0 連續讀");
    const inC = ui.input(player, { value: "12", width: 44 });
    ui.button(player, "讀取", () => doRead());
    lab("故障碟");
    const inF = ui.input(player, { value: "1", width: 60, placeholder: "例如 1 或 0,2" });
    ui.button(player, "故障並重建", () => doFail());
    ui.button(player, "例：交大 112 寫 1 byte", () => { setup("5", 4); inB.value = "4"; inV.value = "1010"; doWrite(); }, "ghost");
    ui.button(player, "例：RAID 5 讀 12 塊", () => { setup("5", 4); inC.value = "12"; doRead(); }, "ghost");
    ui.button(player, "例：RAID 4 讀 12 塊", () => { setup("4", 4); inC.value = "12"; doRead(); }, "ghost");
    ui.button(player, "例：RAID 6 壞兩顆", () => { setup("6", 5); inF.value = "1,3"; doFail(); }, "ghost");
    ui.button(player, "例：1+0 同組壞兩顆", () => { setup("10", 4); inF.value = "0,1"; doFail(); }, "ghost");

    const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };
    function setup(l, count) { inN.value = String(count); build(l, count); paint(); }
    function apply(l) {
      const v = ui.int(inN, { min: 1, max: 99 });
      if (v === null) { player.setCode(CODES.layout); player.load([errFrame("碟數要是整數（2～6，依等級而定）。")]); return; }
      const err = checkN(l, v);
      if (err) { flash(inN); player.setCode(CODES.layout); player.load([errFrame(err + `（目前仍是 ${NAME[lv]}、${n} 顆）`)]); return; }
      build(l, v); paint();
      player.setCode(CODES.layout);
      player.load([frame(`${NAME[lv]}、${n} 顆碟。${summaryText()}`, ln(CODES.layout, "void locate("))]);
    }
    function doWrite() {
      player.setCode(CODES.write);
      const tot = totalData();
      const b = ui.int(inB, { min: 0, max: tot - 1 });
      if (b === null) { player.load([errFrame(`要寫的 block 編號要是 0～${tot - 1}（畫面上的 D0～D${tot - 1}）。`)]); return; }
      const s = inV.value.trim();
      if (!/^[01]{4}$/.test(s)) { flash(inV); player.load([errFrame(`新值「${esc(s)}」不對：要是 4 個 0 或 1，例如 1010。`)]); return; }
      const v = parseInt(s, 2);
      const [s0, d0] = copies(b)[0];
      if (grid[s0][d0].val === v) { player.load([errFrame(`D${b} 本來就是 ${s}，換一個新值看看 parity 怎麼變。`)]); return; }
      player.load(writeOp(b, v));
    }
    function doRead() {
      player.setCode(CODES.layout);
      const tot = totalData();
      const c = ui.int(inC, { min: 1, max: tot });
      if (c === null) { player.load([errFrame(`要讀的塊數要是 1～${tot}（從 D0 開始連續讀）。`)]); return; }
      player.load(readOp(c));
    }
    function doFail() {
      player.setCode(CODES.rebuild);
      const toks = inF.value.trim().split(/[\s,，、]+/).filter((x) => x !== "");
      const bad = toks.find((x) => !/^\d+$/.test(x) || +x >= n);
      if (!toks.length || bad !== undefined) { flash(inF); player.load([errFrame(`故障碟要是 0～${n - 1} 的碟號，兩顆用逗號分開，例如 1 或 0,2。${bad !== undefined ? `「${esc(bad)}」不是合法的碟號。` : ""}`)]); return; }
      const list = [...new Set(toks.map(Number))];
      if (list.length !== toks.length) { flash(inF); player.load([errFrame("同一顆碟寫了兩次，請輸入不同的碟號。")]); return; }
      if (list.length > 2) { flash(inF); player.load([errFrame("這裡最多讓 2 顆碟同時故障。")]); return; }
      player.load(failOp(list.sort((a, b) => a - b)));
    }

    // 初始示範：RAID 5、4 顆，把 D4 改成 1010（交大 112 的「寫一個 byte 牽涉幾顆碟」）
    build("5", 4);
    const demo = writeOp(4, 0b1010);   // 示範結束後模型停在寫入後的狀態，和最後一個畫面一致
    demo[0].caption = iconHTML("play") + " 按播放看 RAID 5 的小寫入：" + demo[0].caption + " 也可以切換等級、碟數，或試試讀取與故障重建。";
    player.load(demo, { autoplay: false });
  });

  /* =================================================================
     靜態圖
     ================================================================= */
  const box = (id, label, x, y, w, h, o = {}) => Object.assign({ id, label, x, y, shape: "box", w, h }, o);

  // 圖：bit-level 與 block-level striping
  figure("raid-striping", () => {
    const nodes = [], labels = [];
    labels.push({ id: "ta", x: 180, y: 16, text: "(a) bit-level：每個資料單位拆成位元", cls: "strong" });
    labels.push({ id: "tb", x: 540, y: 16, text: "(b) block-level：整塊輪流放", cls: "strong" });
    const A = [11, 6];
    A.forEach((v, i) => {
      nodes.push(box("a" + i, `B${i} = ${bits(v)}`, 70, 92 + i * 52, 104, 34, { tone: i ? "g5" : "g3" }));
      for (let d = 0; d < 4; d++) nodes.push(box(`ab${i}${d}`, String((v >> (3 - d)) & 1), 170 + d * 54, 92 + i * 52, 44, 34, { tone: i ? "g5" : "g3" }));
    });
    for (let d = 0; d < 4; d++) labels.push({ id: "ah" + d, x: 170 + d * 54, y: 54, text: "Disk " + d });
    labels.push({ id: "an1", x: 251, y: 196, text: "讀一個 B 要 4 顆一起轉" });
    labels.push({ id: "an2", x: 251, y: 218, text: "一次只能服務一個請求" });
    for (let d = 0; d < 4; d++) {
      labels.push({ id: "bh" + d, x: 444 + d * 64, y: 54, text: "Disk " + d });
      for (let s = 0; s < 3; s++) nodes.push(box(`bb${s}${d}`, "D" + (s * 4 + d), 444 + d * 64, 92 + s * 44, 54, 32, { tone: ["g3", "g5", "g4"][s] }));
    }
    labels.push({ id: "bn1", x: 540, y: 240, text: "讀 D5 只動 Disk 1；不同碟的小請求可同時服務" });
    return { width: 720, height: 260, nodes, edges: [], labels };
  });

  // 圖：六種等級的配置（各 3 個 stripe）
  figure("raid-levels", () => {
    const nodes = [], labels = [];
    const panels = [
      ["RAID 0：striping", 4, (s, d) => ["D" + (s * 4 + d)], "容量 100%，容忍 0 顆"],
      ["RAID 1：mirroring", 2, (s) => ["D" + s], "容量 50%，容忍 1 顆"],
      ["RAID 4：固定 parity 碟", 4, (s, d) => (d === 3 ? ["P" + s, "g1"] : ["D" + (s * 3 + d)]), "容量 3/4，容忍 1 顆"],
      ["RAID 5：parity 輪流放", 4, (s, d) => { const p = 3 - s; return d === p ? ["P" + s, "g1"] : ["D" + (s * 3 + (d < p ? d : d - 1))]; }, "容量 3/4，容忍 1 顆"],
      ["RAID 6：P + Q", 4, (s, d) => { const p = 3 - s, q = (p + 1) % 4; if (d === p) return ["P" + s, "g1"]; if (d === q) return ["Q" + s, "g2"]; const rest = [0, 1, 2, 3].filter((x) => x !== p && x !== q); return ["D" + (s * 2 + rest.indexOf(d))]; }, "容量 2/4，容忍任 2 顆"],
      ["RAID 1+0：先鏡像再 stripe", 4, (s, d) => ["D" + (s * 2 + (d >> 1)), d < 2 ? "g3" : "g4"], "容量 50%，每組可壞 1 顆"],
    ];
    panels.forEach(([title, nd, f, note], i) => {
      const ox = 10 + (i % 3) * 240, oy = (i < 3 ? 0 : 168);
      const sp = 54, x0 = ox + 120 - (nd * sp) / 2 + sp / 2;
      labels.push({ id: "t" + i, x: ox + 120, y: oy + 14, text: title, cls: "strong" });
      for (let d = 0; d < nd; d++) {
        labels.push({ id: `h${i}${d}`, x: x0 + d * sp, y: oy + 38, text: "Disk " + d });
        for (let s = 0; s < 3; s++) {
          const [lab, tone] = f(s, d);
          nodes.push(box(`n${i}${s}${d}`, lab, x0 + d * sp, oy + 62 + s * 30, 48, 26, { tone }));
        }
      }
      labels.push({ id: "f" + i, x: ox + 120, y: oy + 150, text: note });
    });
    return { width: 720, height: 330, nodes, edges: [], labels };
  });

  // 圖：RAID 1+0 與 0+1 同樣壞 Disk 0、Disk 2
  figure("raid-nested", () => {
    const nodes = [], labels = [], edges = [];
    const draw = (ox, title, groups, ok, note) => {
      labels.push({ id: "t" + ox, x: ox + 165, y: 16, text: title, cls: "strong" });
      groups.forEach(([gname, disks, tone], gi) => {
        const gx = ox + 85 + gi * 160;
        labels.push({ id: `g${ox}${gi}`, x: gx, y: 46, text: gname });
        disks.forEach(([dno, blocks], k) => {
          const x = gx - 36 + k * 72, fail = dno === 0 || dno === 2;
          nodes.push(box(`d${ox}${dno}`, "Disk " + dno, x, 82, 64, 30, { state: fail ? "removed" : "default", tone }));
          blocks.forEach((b, s) => nodes.push(box(`b${ox}${dno}${s}`, b, x, 124 + s * 34, 56, 28, { state: fail ? "removed" : "default" })));
        });
      });
      labels.push({ id: "r" + ox, x: ox + 165, y: 210, text: ok, cls: ok.startsWith("存活") ? "ok" : "warn" });
      labels.push({ id: "n" + ox, x: ox + 165, y: 236, text: note });
    };
    draw(10, "(a) RAID 1+0：兩組鏡像，再 stripe", [["鏡像組 0", [[0, ["D0", "D2"]], [1, ["D0", "D2"]]], "g3"], ["鏡像組 1", [[2, ["D1", "D3"]], [3, ["D1", "D3"]]], "g4"]], "存活：每組都還有一顆", "D0、D2 在 Disk 1；D1、D3 在 Disk 3");
    draw(380, "(b) RAID 0+1：兩組 stripe，再鏡像", [["stripe 組 A", [[0, ["D0", "D2"]], [1, ["D1", "D3"]]], "g3"], ["stripe 組 B", [[2, ["D0", "D2"]], [3, ["D1", "D3"]]], "g4"]], "資料遺失：兩組都不完整", "D0、D2 的兩份都在壞掉的碟上");
    return { width: 720, height: 252, nodes, edges, labels };
  });
})();
