/* =====================================================================
   C Programming for Data Structures（C 語言與資料結構程式基礎）的視覺化
   - ccpp-memory : 記憶體示意圖，逐行執行內建的短程式（陣列走訪、swap、malloc 串列、字串反轉、const 指標）
   - ccpp-bits   : 位元運算小工具（8 / 16 位元，逐位顯示）
   - 靜態圖：ccpp-array-pointer、ccpp-string-layout、ccpp-swap、ccpp-heap-errors、ccpp-bit-tricks
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  /* CODE-BEGIN（由 .work/gen_code.py 從 code/data-structures/c-cpp-programming.c 抽出，不要手改） */
  const CODE = {
    walk: [
      "int sumByPointer(int *a, int n) {",
      "  int *p = a;",
      "  int sum = 0;",
      "  while (p < a + n) {                  /* a + n 是最後一格的下一格 */",
      "    sum += *p;",
      "    p++;                               /* 往後一個 int，不是 1 byte */",
      "  }",
      "  return sum;",
      "}",
    ],
    swap: [
      "void swapByValue(int x, int y) {",
      "  int t = x;                           /* x、y 是 a、b 的複本 */",
      "  x = y;",
      "  y = t;",
      "}",
      "",
      "void swapByAddress(int *x, int *y) {",
      "  int t = *x;                          /* x、y 存的是 a、b 的位址 */",
      "  *x = *y;",
      "  *y = t;",
      "}",
      "",
      "void swapDemo(int a, int b) {",
      "  swapByValue(a, b);",
      "  printf(\"%d %d\\n\", a, b);             /* 沒換：只換了複本 */",
      "  swapByAddress(&a, &b);",
      "  printf(\"%d %d\\n\", a, b);             /* 換了 */",
      "}",
    ],
    listOk: [
      "Node *buildList(int *v, int n) {",
      "  Node *head = NULL;",
      "  for (int i = n - 1; i >= 0; i--) {",
      "    Node *p = malloc(sizeof(Node));",
      "    p->data = v[i];",
      "    p->next = head;",
      "    head = p;",
      "  }",
      "  return head;",
      "}",
      "",
      "void freeList(Node *head) {",
      "  while (head != NULL) {",
      "    Node *next = head->next;           /* 先記住下一個 */",
      "    free(head);",
      "    head = next;",
      "  }",
      "}",
    ],
    listLeak: [
      "Node *buildList(int *v, int n) {",
      "  Node *head = NULL;",
      "  for (int i = n - 1; i >= 0; i--) {",
      "    Node *p = malloc(sizeof(Node));",
      "    p->data = v[i];",
      "    p->next = head;",
      "    head = p;",
      "  }",
      "  return head;",
      "}",
      "",
      "void freeHeadOnly(Node *head) {",
      "  free(head);                          /* 只放掉第一個，其他節點沒人指著：memory leak */",
      "}",
    ],
    rev: [
      "void reverseStr(char *str) {",
      "  char *end = str;",
      "  char temp;",
      "  if (str) {",
      "    while (*end)",
      "      ++end;                           /* end 走到 '\\0' */",
      "    --end;                             /* 退回最後一個字元 */",
      "    while (str < end) {",
      "      temp = *str;",
      "      *str++ = *end;",
      "      *end-- = temp;",
      "    }",
      "  }",
      "}",
    ],
    const: [
      "void constDemo(int a, int b) {",
      "  const int *p1 = &a;                  /* 不能透過 p1 改內容，p1 可以改指別處 */",
      "  int *const p2 = &b;                  /* p2 不能改指別處，可以透過 p2 改內容 */",
      "  /* *p1 = 5;   編譯錯誤：p1 指向 const int */",
      "  /* p2 = &a;   編譯錯誤：p2 是 const 指標 */",
      "  p1 = &b;                             /* 合法：改 p1 自己 */",
      "  *p2 *= 2;                            /* 合法：透過 p2 改 b */",
      "  printf(\"%d %d %d\\n\", a, b, *p1);",
      "}",
    ],
  };
  /* CODE-END */

  const lnOf = (key) => (s) => CODE[key].findIndex((l) => l.includes(s)) + 1;
  const hex = (n) => "0x" + n.toString(16);

  // ===================================================================
  // 記憶體模型：方塊（變數、陣列格、heap 欄位）＋指標箭頭＋標題＋輸出
  // ===================================================================
  const R1 = 112, R2 = 236, R3 = 340;  // 三列的 y：呼叫端、被呼叫的函式、heap

  function Mem() {
    return { boxes: {}, order: [], ptr: {}, titles: {}, out: [], outLabel: "輸出" };
  }
  function add(m, id, o) {
    if (!m.boxes[id]) m.order.push(id);
    m.boxes[id] = Object.assign({ w: 64, val: "?", st: "default" }, m.boxes[id] || {}, o);
  }
  function del(m, id) {
    delete m.boxes[id];
    m.order = m.order.filter((k) => k !== id);
    delete m.ptr[id];
  }
  function set(m, id, val) { m.boxes[id].val = String(val); }
  function point(m, id, to, st) {
    if (to == null) delete m.ptr[id];
    else m.ptr[id] = { to, st: st || "default" };
  }
  // 名稱與位址的位置：上排一律寫在格子上方（箭頭從下方進來）；其他列寫在沒有箭頭經過的那一側
  function snap(m, caption, line, hl) {
    hl = hl || {};
    const nodes = [], labels = [], edges = [];
    const up = {}, down = {};
    for (const id in m.ptr) {
      const p = m.ptr[id], a = m.boxes[id], b = m.boxes[p.to];
      if (!a || !b) continue;
      edges.push({ from: id, to: p.to, directed: true, state: hl["e:" + id] || p.st });
      if (b.y < a.y) { up[id] = 1; down[p.to] = 1; }
      if (b.y > a.y) { down[id] = 1; up[p.to] = 1; }
    }
    for (const k in m.titles) labels.push({ id: "t-" + k, x: 16, y: m.titles[k].y, text: m.titles[k].text, anchor: "start", cls: "strong" });
    m.order.forEach((id) => {
      const b = m.boxes[id];
      const tag = [b.name, b.addr].filter(Boolean).join("  ");
      let sub = "";
      if (b.y === R1) {
        if (b.name) labels.push({ id: "nm-" + id, x: b.x, y: b.y - 44, text: b.name, anchor: "middle" });
        if (b.addr) labels.push({ id: "ad-" + id, x: b.x, y: b.y - 26, text: b.addr, anchor: "middle" });
      } else if (down[id] && !up[id]) {
        if (tag) labels.push({ id: "nm-" + id, x: b.x, y: b.y - 30, text: tag, anchor: "middle" });
      } else sub = tag;
      nodes.push({ id, label: b.val, x: b.x, y: b.y, shape: "box", w: b.w, h: 34, state: hl[id] || b.st, sub });
    });
    labels.push({ id: "out", x: 16, y: 396, text: `${m.outLabel}：${m.out.length ? m.out.join("  |  ") : "（還沒有）"}`, anchor: "start", cls: "strong" });
    return { nodes, edges, labels, caption, line: line || null };
  }

  // ---------- 程式 1：sumByPointer ----------
  function progWalk(vals) {
    const L = lnOf("walk"), r = new Recorder(), m = Mem(), n = vals.length;
    const cell = (i) => "a" + i, cx = (i) => 290 + i * 62;
    m.titles.main = { y: R1, text: "main()" };
    add(m, "mn", { name: "n", val: n, x: 200, y: R1, addr: hex(0x220) });
    vals.forEach((v, i) => add(m, cell(i), { name: `a[${i}]`, val: v, x: cx(i), y: R1, w: 54, addr: hex(0x200 + 4 * i) }));
    add(m, cell(n), { name: "a+n", val: "", x: cx(n), y: R1, w: 54, st: "ghost", addr: hex(0x200 + 4 * n) });
    r.push(snap(m, `main 有一個 ${n} 個 int 的陣列 a，每格 4 bytes，位址連續：0x200、0x204、…。接著呼叫 <code>sumByPointer(a, n)</code>。虛線格是「最後一格的下一格」a + n。`, null));
    m.titles.f = { y: R2, text: "sumByPointer()" };
    add(m, "a", { name: "a", val: hex(0x200), x: 290, y: R2, addr: hex(0x1c0) });
    add(m, "n", { name: "n", val: n, x: 380, y: R2, addr: hex(0x1c8) });
    point(m, "a", cell(0));
    r.push(snap(m, "呼叫時陣列名稱 a 退化成 <code>&amp;a[0]</code>：函式拿到的只是位址 0x200（一個指標），不是整個陣列。所以函式不知道陣列多長，長度 n 要另外傳。", L("int sumByPointer("), { a: "new", n: "new", "e:a": "active" }));
    add(m, "p", { name: "p", val: hex(0x200), x: 470, y: R2, addr: hex(0x1cc) });
    point(m, "p", cell(0));
    r.push(snap(m, "<code>p = a</code>：p 也存 0x200，和 a 指向同一格 a[0]。", L("int *p = a;"), { p: "new", "e:p": "active" }));
    add(m, "sum", { name: "sum", val: 0, x: 560, y: R2, addr: hex(0x1d4) });
    r.push(snap(m, "<code>sum = 0</code>。", L("int sum = 0;"), { sum: "new" }));
    let sum = 0;
    for (let i = 0; i <= n; i++) {
      const addr = 0x200 + 4 * i, end = 0x200 + 4 * n;
      if (i === n) {
        r.push(snap(m, `p = ${hex(addr)} 等於 a + n = ${hex(end)}，條件不成立，跳出迴圈。a + n 可以拿來比較，但不能用 <code>*p</code> 讀它（已經在陣列外）。`, L("while (p < a + n)"), { p: "compare", [cell(n)]: "removed" }));
        break;
      }
      r.push(snap(m, `p = ${hex(addr)} &lt; a + n = ${hex(end)}，條件成立，進入迴圈。`, L("while (p < a + n)"), { p: "compare" }));
      const old = sum; sum += vals[i];
      set(m, "sum", sum);
      r.push(snap(m, `<code>*p</code> 就是 a[${i}] = ${vals[i]}，sum = ${old} + ${vals[i]} = ${sum}。`, L("sum += *p;"), { [cell(i)]: "active", sum: "new" }));
      set(m, "p", hex(addr + 4));
      point(m, "p", cell(i + 1));
      r.push(snap(m, `<code>p++</code>：位址加 4（一個 int 的大小），從 ${hex(addr)} 變成 ${hex(addr + 4)}，指到下一格。指標 +1 是「往後一個元素」，不是 1 byte。`, L("p++;"), { p: "new", "e:p": "active" }));
    }
    m.out.push(`sum = ${sum}`);
    r.push(snap(m, `回傳 sum = ${sum}，main 印出 <code>sum = ${sum}</code>。整個過程只用指標走訪，沒有用到下標。`, L("return sum;"), { sum: "found" }));
    return r.frames;
  }

  // ---------- 程式 2：swap 的兩種寫法 ----------
  function progSwap([a, b]) {
    const L = lnOf("swap"), r = new Recorder(), m = Mem();
    m.titles.main = { y: R1, text: "swapDemo(a, b)" };
    add(m, "A", { name: "a", val: a, x: 230, y: R1, addr: hex(0x200) });
    add(m, "B", { name: "b", val: b, x: 330, y: R1, addr: hex(0x204) });
    r.push(snap(m, `swapDemo 的 a = ${a}、b = ${b}，位址是 0x200、0x204。先用傳值的版本試試看。`, L("void swapDemo(")));
    m.titles.f = { y: R2, text: "swapByValue()" };
    add(m, "x", { name: "x", val: a, x: 230, y: R2, addr: hex(0x1c0) });
    add(m, "y", { name: "y", val: b, x: 330, y: R2, addr: hex(0x1c4) });
    r.push(snap(m, `<b>傳值</b>：呼叫時把 a、b 的<b>值</b>複製給新的變數 x、y，它們在另一個 stack frame，位址 0x1c0、0x1c4 和 a、b 無關。`, L("swapByValue(a, b);"), { x: "new", y: "new" }));
    add(m, "t", { name: "t", val: a, x: 430, y: R2, addr: hex(0x1c8) });
    r.push(snap(m, `t = x = ${a}。`, L("int t = x;"), { t: "new" }));
    set(m, "x", b);
    r.push(snap(m, `x = y = ${b}。改的是複本 x，main 的 a 還是 ${a}。`, L("x = y;"), { x: "active" }));
    set(m, "y", a);
    r.push(snap(m, `y = t = ${a}。複本對調完成，但 a、b 完全沒動。`, L("y = t;"), { y: "active", A: "compare", B: "compare" }));
    ["x", "y", "t"].forEach((k) => del(m, k)); delete m.titles.f;
    m.out.push(`${a} ${b}`);
    r.push(snap(m, `swapByValue 結束，x、y、t 跟著整個 frame 消失。印出 <code>${a} ${b}</code>：沒有交換。`, L("/* 沒換"), { A: "removed", B: "removed" }));
    m.titles.f = { y: R2, text: "swapByAddress()" };
    add(m, "x", { name: "x", val: hex(0x200), x: 230, y: R2, addr: hex(0x1c0) });
    add(m, "y", { name: "y", val: hex(0x204), x: 330, y: R2, addr: hex(0x1c8) });
    point(m, "x", "A"); point(m, "y", "B");
    r.push(snap(m, `<b>傳址</b>：傳的是 <code>&amp;a</code>、<code>&amp;b</code>，x、y 存的是 a、b 的<b>位址</b>，箭頭直接指回 main 的變數。`, L("swapByAddress(&a, &b);"), { x: "new", y: "new", "e:x": "active", "e:y": "active" }));
    add(m, "t", { name: "t", val: a, x: 430, y: R2, addr: hex(0x1d0) });
    r.push(snap(m, `<code>*x</code> 就是 x 指到的 a，t = ${a}。`, L("int t = *x;"), { A: "compare", t: "new" }));
    set(m, "A", b);
    r.push(snap(m, `<code>*x = *y</code>：沿著箭頭把 b 的值 ${b} 寫進 a。這次改到的是 main 的變數本身。`, L("*x = *y;"), { A: "active" }));
    set(m, "B", a);
    r.push(snap(m, `<code>*y = t</code>：b = ${a}。`, L("*y = t;"), { B: "active" }));
    ["x", "y", "t"].forEach((k) => del(m, k)); delete m.titles.f;
    m.out.push(`${b} ${a}`);
    r.push(snap(m, `swapByAddress 結束，印出 <code>${b} ${a}</code>：交換成功。要讓函式改到呼叫端的變數，就要傳它的位址。`, L("/* 換了"), { A: "found", B: "found" }));
    return r.frames;
  }

  // ---------- 程式 3：malloc 建串列，再 free（正確 / 只 free 第一個） ----------
  function progList(vals, mode) {
    const key = mode === "ok" ? "listOk" : "listLeak";
    const L = lnOf(key), r = new Recorder(), m = Mem(), n = vals.length;
    const vx = (i) => 290 + i * 62, hx = (k) => 200 + k * 135;
    m.titles.main = { y: R1, text: "main()" };
    add(m, "list", { name: "list", val: "?", x: 200, y: R1, addr: hex(0x220) });
    vals.forEach((v, i) => add(m, "v" + i, { name: `v[${i}]`, val: v, x: vx(i), y: R1, w: 54, addr: hex(0x200 + 4 * i) }));
    m.titles.heap = { y: R3, text: "heap" };
    r.push(snap(m, `main 呼叫 <code>list = buildList(v, ${n})</code>。下方是 heap，malloc 配置的節點都放在那裡。`, null));
    m.titles.f = { y: R2, text: "buildList()" };
    add(m, "fv", { name: "v", val: hex(0x200), x: 460, y: R2, addr: hex(0x1c0) });
    add(m, "fn", { name: "n", val: n, x: 540, y: R2, addr: hex(0x1c8) });
    add(m, "head", { name: "head", val: "NULL", x: 270, y: R2, addr: hex(0x1cc) });
    point(m, "fv", "v0");
    r.push(snap(m, "進入 buildList：v 是指向 main 陣列的指標，head 先設成 NULL（空串列）。", L("Node *head = NULL;"), { head: "new" }));
    const addrOf = {};
    let alloc = 0;
    for (let i = n - 1; i >= 0; i--) {
      const a = 0x5a0 + 0x20 * alloc++;
      addrOf[i] = a;
      add(m, "fi", { name: "i", val: i, x: 620, y: R2, addr: hex(0x1d4) });
      add(m, "fp", { name: "p", val: hex(a), x: 360, y: R2, addr: hex(0x1d8) });
      add(m, `h${i}d`, { name: "data", val: "?", x: hx(i), y: R3, w: 50, addr: hex(a) });
      add(m, `h${i}n`, { name: "next", val: "?", x: hx(i) + 58, y: R3, w: 66 });
      point(m, "fp", `h${i}d`);
      r.push(snap(m, `i = ${i}：<code>malloc(sizeof(Node))</code> 在 heap 配置一個節點，位址 ${hex(a)}，內容還沒初始化（?）。從最後一個元素開始建。`, L("Node *p = malloc(sizeof(Node));"), { [`h${i}d`]: "new", [`h${i}n`]: "new", fp: "new", "e:fp": "active" }));
      set(m, `h${i}d`, vals[i]);
      r.push(snap(m, `<code>p-&gt;data = v[${i}]</code> = ${vals[i]}。p 是指標，所以用 <code>-&gt;</code>。`, L("p->data = v[i];"), { ["v" + i]: "compare", [`h${i}d`]: "active" }));
      const old = m.boxes.head.val;
      set(m, `h${i}n`, old);
      if (i < n - 1) point(m, `h${i}n`, `h${i + 1}d`);
      r.push(snap(m, `<code>p-&gt;next = head</code>：新節點接在目前的第一個前面（${old === "NULL" ? "head 是 NULL，所以 next = NULL，它會是最後一個" : "next = " + old}）。`, L("p->next = head;"), { [`h${i}n`]: "active", ["e:" + `h${i}n`]: "active" }));
      set(m, "head", hex(a));
      point(m, "head", `h${i}d`);
      r.push(snap(m, `<code>head = p</code>：新節點變成第一個。`, L("head = p;"), { head: "active", "e:head": "active" }));
    }
    const first = hex(addrOf[0]);
    ["fv", "fn", "head", "fi", "fp"].forEach((k) => del(m, k)); delete m.titles.f;
    set(m, "list", first); point(m, "list", "h0d");
    r.push(snap(m, `回傳 head = ${first}。buildList 的區域變數 p、head 跟著 frame 消失，但 heap 上的 ${n} 個節點還在，只剩 main 的 list 指著第一個。`, L("return head;"), { list: "active", "e:list": "active" }));

    if (mode === "ok") {
      m.titles.f = { y: R2, text: "freeList()" };
      add(m, "head", { name: "head", val: first, x: 290, y: R2, addr: hex(0x1c0) });
      point(m, "head", "h0d");
      r.push(snap(m, "呼叫 <code>freeList(list)</code>：head 是 list 的複本，指向第一個節點。", L("void freeList("), { head: "new" }));
      for (let i = 0; i < n; i++) {
        const nx = i + 1 < n ? hex(addrOf[i + 1]) : "NULL";
        add(m, "next", { name: "next", val: nx, x: 380, y: R2, addr: hex(0x1c8) });
        if (i + 1 < n) point(m, "next", `h${i + 1}d`); else point(m, "next", null);
        r.push(snap(m, `head 不是 NULL。先記住下一個：next = head-&gt;next = ${nx}。一定要在 free 之前讀。`, L("Node *next = head->next;"), { next: "new", [`h${i}n`]: "compare" }));
        m.boxes[`h${i}d`].st = "muted"; m.boxes[`h${i}n`].st = "muted";
        m.boxes[`h${i}d`].addr = "已 free"; m.boxes[`h${i}d`].name = ""; m.boxes[`h${i}n`].name = "";
        point(m, `h${i}n`, null);
        point(m, "head", `h${i}d`, "removed");
        r.push(snap(m, `<code>free(head)</code>：${hex(addrOf[i])} 這塊還給系統（變灰）。head 的值沒變，現在是 <b>dangling pointer</b>（紅色箭頭），不能再透過它讀寫。`, L("free(head);"), { head: "removed" }));
        set(m, "head", nx);
        if (i + 1 < n) point(m, "head", `h${i + 1}d`); else point(m, "head", null);
        r.push(snap(m, `<code>head = next</code> = ${nx}，往下一個走。`, L("head = next;"), { head: "active" }));
      }
      point(m, "list", "h0d", "removed");
      r.push(snap(m, `head 是 NULL，迴圈結束。malloc ${n} 次、free ${n} 次，沒有 leak。注意 main 的 list 還存著 ${first}，也成了 dangling pointer，習慣上接著寫 <code>list = NULL;</code>。`, L("while (head != NULL)"), { list: "removed" }));
    } else {
      m.titles.f = { y: R2, text: "freeHeadOnly()" };
      add(m, "head", { name: "head", val: first, x: 290, y: R2, addr: hex(0x1c0) });
      point(m, "head", "h0d");
      r.push(snap(m, "錯誤示範：呼叫 <code>freeHeadOnly(list)</code>，只打算 free 一次。", L("void freeHeadOnly("), { head: "new" }));
      m.boxes.h0d.st = "muted"; m.boxes.h0n.st = "muted"; m.boxes.h0d.addr = "已 free"; m.boxes.h0d.name = ""; m.boxes.h0n.name = "";
      point(m, "h0n", null);
      point(m, "head", "h0d", "removed");
      r.push(snap(m, `<code>free(head)</code> 只放掉第一個節點。它的 next 欄位已經失效，<b>沒有人記得</b>第二個節點在哪裡。`, L("free(head);")));
      del(m, "head"); delete m.titles.f;
      point(m, "list", "h0d", "removed");
      for (let i = 1; i < n; i++) {
        m.boxes[`h${i}d`].st = "removed"; m.boxes[`h${i}n`].st = "removed"; m.boxes[`h${i}d`].addr = "leak"; m.boxes[`h${i}d`].name = ""; m.boxes[`h${i}n`].name = "";
      }
      r.push(snap(m, n > 1
        ? `函式結束。其餘 ${n - 1} 個節點（紅色）還佔著 heap，卻沒有任何指標指著它們，再也 free 不掉：這就是 <b>memory leak</b>。正確做法要邊走邊 free（換「串列：正確 free」看看）。`
        : "函式結束。只有 1 個節點時剛好不會 leak；多幾個節點就會留下沒人指著的節點（memory leak）。", null));
    }
    return r.frames;
  }

  // ---------- 程式 4：字串原地反轉 ----------
  function progRev(s) {
    const L = lnOf("rev"), r = new Recorder(), m = Mem(), n = s.length;
    const chars = s.split("").concat(["\\0"]);
    const cx = (i) => 200 + i * 58, cid = (i) => "s" + i;
    m.titles.main = { y: R1, text: "main()" };
    chars.forEach((c, i) => add(m, cid(i), { name: `s[${i}]`, val: c === "\\0" ? "\\0" : `'${c}'`, x: cx(i), y: R1, w: 48, addr: hex(0x200 + i), st: c === "\\0" ? "muted" : "default" }));
    m.outLabel = "s 的內容";
    m.out = [`"${s}"`];
    r.push(snap(m, `main 的 <code>char s[] = "${esc(s)}"</code> 是陣列：${n} 個字元再加 <code>'\\0'</code>，共 ${n + 1} 格，內容可以改。呼叫 <code>reverseStr(s)</code>。`, null));
    m.titles.f = { y: R2, text: "reverseStr()" };
    add(m, "str", { name: "str", val: hex(0x200), x: 300, y: R2, addr: hex(0x1c0) });
    add(m, "end", { name: "end", val: hex(0x200), x: 400, y: R2, addr: hex(0x1c8) });
    add(m, "temp", { name: "temp", val: "?", x: 500, y: R2, addr: hex(0x1d0) });
    point(m, "str", cid(0)); point(m, "end", cid(0));
    r.push(snap(m, "str 拿到 s 的開頭位址 0x200；<code>end = str</code>，兩個指標都指向 s[0]。", L("char *end = str;"), { str: "new", end: "new", "e:end": "active" }));
    r.push(snap(m, "str 不是 NULL，繼續。", L("if (str)"), { str: "compare" }));
    let e = 0;
    while (e < n) {
      e++;
      set(m, "end", hex(0x200 + e)); point(m, "end", cid(e));
      r.push(snap(m, `*end 是 '${esc(chars[e - 1])}'，不是 '\\0'，<code>++end</code> 移到 s[${e}]。char 一格 1 byte，所以位址加 1。`, L("++end;"), { end: "active", "e:end": "active", [cid(e - 1)]: "compare" }));
    }
    r.push(snap(m, `*end 是 '\\0'，第一個迴圈結束。end 停在結束字元上，走了 ${n} 步 = 字串長度（這就是 strlen 的做法）。`, L("while (*end)"), { [cid(n)]: "compare" }));
    e--;
    set(m, "end", hex(0x200 + e)); point(m, "end", cid(e));
    r.push(snap(m, "<code>--end</code> 退回最後一個字元。不能拿 '\\0' 去交換，否則字串開頭會變成結束字元。", L("--end;"), { end: "active", "e:end": "active" }));
    const a = chars.slice(0, n);
    let st = 0;
    while (true) {
      if (!(st < e)) {
        r.push(snap(m, st === e ? `str 和 end 都指向 s[${st}]（中間那個字元），str &lt; end 不成立，結束。` : `str 已經跑到 end 後面，str &lt; end 不成立，結束。`, L("while (str < end)"), { str: "compare", end: "compare" }));
        break;
      }
      r.push(snap(m, `str（s[${st}]）&lt; end（s[${e}]），還沒相遇，交換這兩格。`, L("while (str < end)"), { str: "compare", end: "compare" }));
      set(m, "temp", `'${a[st]}'`);
      r.push(snap(m, `temp = *str = '${esc(a[st])}'。`, L("temp = *str;"), { temp: "new", [cid(st)]: "compare" }));
      const t = a[st]; a[st] = a[e];
      set(m, cid(st), `'${a[st]}'`);
      st++; set(m, "str", hex(0x200 + st)); point(m, "str", cid(st));
      m.out = [`"${a.join("")}"`];
      r.push(snap(m, `<code>*str++ = *end</code>：先把 '${esc(a[st - 1])}' 寫進 s[${st - 1}]，str 再往後一格（後置 ++ 作用在指標）。`, L("*str++ = *end;"), { [cid(st - 1)]: "active", str: "active", "e:str": "active" }));
      a[e] = t;
      set(m, cid(e), `'${t}'`);
      e--; set(m, "end", hex(0x200 + e)); point(m, "end", cid(e));
      m.out = [`"${a.join("")}"`];
      r.push(snap(m, `<code>*end-- = temp</code>：把 '${esc(t)}' 寫進 s[${e + 1}]，end 再往前一格。`, L("*end-- = temp;"), { [cid(e + 1)]: "active", end: "active", "e:end": "active" }));
    }
    for (let i = 0; i < n; i++) m.boxes[cid(i)].st = "found";
    r.push(snap(m, `反轉完成，s 變成 <code>"${esc(a.join(""))}"</code>，'\\0' 沒有動。交換 ${Math.floor(n / 2)} 次 = ⌊${n}/2⌋。`, null));
    return r.frames;
  }

  // ---------- 程式 5：const 與指標 ----------
  function progConst([a, b]) {
    const L = lnOf("const"), r = new Recorder(), m = Mem();
    m.titles.main = { y: R1, text: "constDemo(a, b)" };
    add(m, "A", { name: "a", val: a, x: 230, y: R1, addr: hex(0x200) });
    add(m, "B", { name: "b", val: b, x: 330, y: R1, addr: hex(0x204) });
    r.push(snap(m, `a = ${a}、b = ${b}，兩個都是普通的 int（不是 const）。`, L("void constDemo(")));
    add(m, "p1", { name: "p1", val: hex(0x200), x: 230, y: R2, addr: hex(0x1c0) });
    point(m, "p1", "A");
    r.push(snap(m, "<code>const int *p1 = &amp;a</code>：const 在 * 的<b>左邊</b>，鎖的是「透過 p1 看到的 int」，p1 自己可以改。", L("const int *p1 = &a;"), { p1: "new", "e:p1": "active" }));
    add(m, "p2", { name: "p2", val: hex(0x204), x: 330, y: R2, addr: hex(0x1c8) });
    point(m, "p2", "B");
    r.push(snap(m, "<code>int *const p2 = &amp;b</code>：const 在 * 的<b>右邊</b>，鎖的是 p2 這個指標，它永遠指著 b，但可以透過它改 b。", L("int *const p2 = &b;"), { p2: "new", "e:p2": "active" }));
    r.push(snap(m, `${iconHTML("alert")} <code>*p1 = 5;</code> 是<b>編譯錯誤</b>：p1 是 pointer to const int，不能透過它寫入（a 本身不是 const，直接寫 <code>a = 5</code> 是可以的）。`, L("/* *p1 = 5;"), { A: "removed", "e:p1": "removed" }));
    r.push(snap(m, `${iconHTML("alert")} <code>p2 = &amp;a;</code> 是<b>編譯錯誤</b>：p2 本身是 const，宣告後不能改指別處。`, L("/* p2 = &a;"), { p2: "removed" }));
    set(m, "p1", hex(0x204)); point(m, "p1", "B");
    r.push(snap(m, "<code>p1 = &amp;b</code> 合法：改的是 p1 自己存的位址，不是它指到的內容。", L("p1 = &b;"), { p1: "active", "e:p1": "active" }));
    set(m, "B", b * 2);
    r.push(snap(m, `<code>*p2 *= 2</code> 合法：b = ${b} × 2 = ${b * 2}。`, L("*p2 *= 2;"), { B: "active", "e:p2": "active" }));
    m.out.push(`${a} ${b * 2} ${b * 2}`);
    r.push(snap(m, `印出 <code>${a} ${b * 2} ${b * 2}</code>：a 沒動、b 變兩倍，*p1 現在讀的是 b。`, L("printf("), { A: "found", B: "found" }));
    return r.frames;
  }

  // ---------- 輸入解析 ----------
  const ints = (s) => s.trim().split(/[\s,]+/).filter(Boolean);
  const PROG = {
    walk: { def: "3 1 4 1 5", hint: "1～6 個整數", code: "walk",
      parse(s) {
        const t = ints(s);
        if (!t.length || t.some((x) => !/^-?\d+$/.test(x))) return "請輸入 1～6 個整數，用空白隔開，例如 3 1 4 1 5。";
        if (t.length > 6) return `輸入了 ${t.length} 個數，畫面最多放 6 格，請刪掉一些。`;
        const v = t.map(Number);
        if (v.some((x) => Math.abs(x) > 999)) return "每個數請在 -999～999 之間，方格才放得下。";
        return v;
      }, run: (v) => progWalk(v) },
    swap: { def: "3 7", hint: "兩個整數 a b", code: "swap",
      parse(s) {
        const t = ints(s);
        if (t.length !== 2 || t.some((x) => !/^-?\d+$/.test(x))) return "請輸入兩個整數 a b，例如 3 7。";
        const v = t.map(Number);
        if (v.some((x) => Math.abs(x) > 9999)) return "請輸入 -9999～9999 之間的整數。";
        return v;
      }, run: (v) => progSwap(v) },
    listOk: { def: "4 7 1", hint: "1～4 個整數", code: "listOk",
      parse(s) {
        const v = PROG.walk.parse(s);
        if (typeof v === "string") return v.replace("1～6", "1～4").replace("3 1 4 1 5", "4 7 1");
        if (v.length > 4) return `串列最多 4 個節點（輸入了 ${v.length} 個），heap 才放得下。`;
        return v;
      },
      run: (v) => progList(v, "ok") },
    listLeak: { def: "4 7 1", hint: "1～4 個整數", code: "listLeak",
      parse(s) { return PROG.listOk.parse(s); }, run: (v) => progList(v, "leak") },
    rev: { def: "13579", hint: "1～8 個字元", code: "rev",
      parse(s) {
        const t = s.trim();
        if (!t.length) return "請輸入要反轉的字串（1～8 個字元），例如 13579。";
        if (t.length > 8) return `字串有 ${t.length} 個字元，畫面最多放 8 個。`;
        if (!/^[\x21-\x7e]+$/.test(t)) return "請用英數字或一般符號，不要有空白或中文。";
        return [t];
      }, run: (v) => progRev(v[0]) },
    const: { def: "10 20", hint: "兩個整數 a b", code: "const",
      parse(s) { return PROG.swap.parse(s); }, run: (v) => progConst(v) },
  };

  register("ccpp-memory", function (root) {
    const player = new Player(root, {
      title: "Memory Diagram 記憶體示意圖",
      width: 720, height: 412, wide: true,
      code: CODE.walk,
      legend: [["compare", "正在比較 / 讀取"], ["active", "剛被修改"], ["new", "剛建立"], ["found", "結果"], ["muted", "已 free"], ["removed", "錯誤 / dangling / leak"], ["ghost", "陣列外"]],
    });
    let cur = "walk";
    const input = ui.input(player, { value: PROG.walk.def, width: 130, placeholder: PROG.walk.hint });
    const run = () => {
      const P = PROG[cur];
      const v = P.parse(input.value);
      player.setCode(CODE[P.code]);
      if (typeof v === "string") {
        input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${esc(v)}`, line: null }], { autoplay: false });
        return;
      }
      player.load(P.run(v));
    };
    ui.button(player, "執行", run);
    const pick = (k) => () => { cur = k; input.value = PROG[k].def; input.placeholder = PROG[k].hint; run(); };
    ui.button(player, "陣列走訪", pick("walk"), "ghost");
    ui.button(player, "swap", pick("swap"), "ghost");
    ui.button(player, "串列：正確 free", pick("listOk"), "ghost");
    ui.button(player, "串列：只 free(head)", pick("listLeak"), "ghost");
    ui.button(player, "字串反轉", pick("rev"), "ghost");
    ui.button(player, "const 指標", pick("const"), "ghost");
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
    const demo = progWalk([3, 1, 4, 1, 5]);
    demo[0].caption = iconHTML("play") + " 按播放看 <code>sumByPointer</code> 用指標走訪陣列的示範。上方按鈕可以換成 swap、malloc 建串列再 free、字串反轉、const 指標；在輸入框改資料後按「執行」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 位元運算小工具
  // ===================================================================
  register("ccpp-bits", function (root) {
    const player = new Player(root, {
      title: "Bitwise Operations 位元運算",
      width: 720, height: 300,
      legend: [["compare", "正在看的位元"], ["new", "剛算出的結果位元"], ["found", "結果 / 留下的 1"], ["removed", "被擠出去"], ["active", "補進來的位元"]],
    });
    let W = 8, op = "xor";
    const STEP = 34, ROWS = { a: 70, b: 152, r: 236 };
    const x0 = () => 150 + (16 - W) * STEP / 2;
    const col = (k) => x0() + (W - 1 - k) * STEP;   // 第 k 位（0 = 最右邊）的 x
    const mod = () => 2 ** W;
    const pat = (v) => ((v % mod()) + mod()) % mod();
    const sgn = (p) => (p >= mod() / 2 ? p - mod() : p);
    const bitsOf = (v) => { const p = pat(v); return Array.from({ length: W }, (_, k) => (p >> k) & 1); };
    const oct = (p) => p.toString(8), hx = (p) => p.toString(16).toUpperCase();
    const desc = (v) => { const p = pat(v); return `%d = ${sgn(p)} ｜ %o = ${oct(p)} ｜ %X = ${hx(p)}（${W} 位元樣式）`; };

    function row(nodes, labels, key, name, v, opt) {
      opt = opt || {};
      const y = ROWS[key];
      labels.push({ id: "rn-" + key, x: 20, y, text: name, anchor: "start", cls: "strong" });
      if (v === null) {
        for (let k = 0; k < W; k++) nodes.push({ id: `${key}${k}`, label: "", x: col(k), y, shape: "box", w: 30, h: 34, state: "ghost" });
        return;
      }
      const b = opt.bits || bitsOf(v);
      for (let k = 0; k < W; k++) {
        if (opt.skip && opt.skip(k)) continue;
        nodes.push({ id: `${key}${k}`, label: b[k] == null ? "" : String(b[k]), x: col(k), y, shape: "box", w: 30, h: 34, state: (opt.st && opt.st(k)) || (b[k] == null ? "ghost" : "default") });
      }
      if (opt.desc !== false) labels.push({ id: "rd-" + key, x: x0() - 15, y: y + 32, text: opt.descText || desc(v), anchor: "start" });
    }
    function head(labels) {
      for (let k = 0; k < W; k++) labels.push({ id: "ix" + k, x: col(k), y: 28, text: String(k), anchor: "middle" });
    }
    function fr(rows, caption) {
      const nodes = [], labels = [];
      head(labels);
      rows.forEach((r) => row(nodes, labels, ...r));
      return { nodes, edges: [], labels, caption, line: null };
    }

    const OPS = {
      and: { name: "x & y", f: (a, b) => a & b, sym: "&", rule: "兩個都是 1 才是 1" },
      or: { name: "x | y", f: (a, b) => a | b, sym: "|", rule: "有一個是 1 就是 1" },
      xor: { name: "x ^ y", f: (a, b) => a ^ b, sym: "^", rule: "不同才是 1（相同是 0）" },
    };

    function binary(x, y, key) {
      const O = OPS[key], r = new Recorder(), xb = bitsOf(x), yb = bitsOf(y), res = Array(W).fill(null);
      r.push(fr([["a", "x", x], ["b", "y", y], ["r", O.name, null]], `x = ${x}、y = ${y}，寫成 ${W} 位元的二補數。<code>${O.sym}</code> 是<b>逐位</b>運算：${O.rule}，從最右邊（第 0 位）開始一位一位算。`));
      for (let k = 0; k < W; k++) {
        res[k] = O.f(xb[k], yb[k]);
        r.push(fr([
          ["a", "x", x, { st: (j) => (j === k ? "compare" : null) }],
          ["b", "y", y, { st: (j) => (j === k ? "compare" : null) }],
          ["r", O.name, 0, { bits: res.slice(), st: (j) => (j === k ? "new" : null), desc: false }],
        ], `第 ${k} 位：${xb[k]} ${O.sym} ${yb[k]} = ${res[k]}（${O.rule}）。`));
      }
      const v = sgn(pat(O.f(pat(x), pat(y))));
      const extra = key === "xor" ? " XOR 的性質：x ^ x = 0、x ^ 0 = x，所以一串 XOR 只要數每個數出現奇數次還是偶數次。" : key === "or" ? " 注意 OR 不是加法：兩邊同一位都是 1 時只算一次。" : " AND 常用來「取出」某幾位，例如 x &amp; 1 看最低位判斷奇偶。";
      r.push(fr([["a", "x", x], ["b", "y", y], ["r", O.name, v, { st: (j) => (bitsOf(v)[j] ? "found" : null) }]], `結果 ${O.name} = <b>${v}</b>。${extra}`));
      return r.frames;
    }

    function not(x) {
      const r = new Recorder(), v = sgn(pat(~x));
      r.push(fr([["a", "x", x], ["r", "~x", null]], `<code>~x</code> 把 x 的每一位取反（0 變 1、1 變 0）。`));
      r.push(fr([["a", "x", x], ["r", "~x", v, { st: () => "new" }]], `~${x} = <b>${v}</b>。在二補數裡永遠有 <b>~x = −x − 1</b>（${-x} − 1 = ${-x - 1}），所以 −x = ~x + 1。`));
      return r.frames;
    }

    function shift(x, s, dir) {
      const r = new Recorder(), xb = bitsOf(x), neg = xb[W - 1] === 1;
      const name = dir === "l" ? `x << ${s}` : `x >> ${s}`;
      r.push(fr([["a", "x", x], ["r", name, null]], `x = ${x}，要${dir === "l" ? "左" : "右"}移 ${s} 位。`));
      // 先複製一份到結果列
      const nodesCopy = () => {
        const nodes = [], labels = [];
        head(labels);
        row(nodes, labels, "a", "x", x);
        labels.push({ id: "rn-r", x: 20, y: ROWS.r, text: name, anchor: "start", cls: "strong" });
        return { nodes, labels };
      };
      let f = nodesCopy();
      for (let k = 0; k < W; k++) {
        const out = dir === "l" ? k + s >= W : k - s < 0;
        f.nodes.push({ id: "m" + k, label: String(xb[k]), x: col(k), y: ROWS.r, shape: "box", w: 30, h: 34, state: out ? "removed" : "compare" });
      }
      r.push({ nodes: f.nodes, edges: [], labels: f.labels, caption: `把 x 的位元搬到結果列。紅色的 ${s} 位會被擠出 ${W} 位元的範圍而丟掉。`, line: null });
      f = nodesCopy();
      const res = Array(W).fill(0);
      for (let k = 0; k < W; k++) {
        const to = dir === "l" ? k + s : k - s;
        if (to < 0 || to >= W) continue;
        res[to] = xb[k];
        f.nodes.push({ id: "m" + k, label: String(xb[k]), x: col(to), y: ROWS.r, shape: "box", w: 30, h: 34, state: "default" });
      }
      const fill = dir === "l" ? 0 : (neg ? 1 : 0);
      for (let j = 0; j < s; j++) {
        const pos = dir === "l" ? j : W - 1 - j;
        res[pos] = fill;
        f.nodes.push({ id: "z" + j, label: String(fill), x: col(pos), y: ROWS.r, shape: "box", w: 30, h: 34, state: "active" });
      }
      const v = sgn(res.reduce((acc, b, k) => acc + b * 2 ** k, 0));
      let cap;
      if (dir === "l") cap = `每一位往左移 ${s} 格，右邊補 ${s} 個 0（橘色）。結果 = <b>${v}</b>。沒有溢位時，左移 ${s} 位等於乘以 2<sup>${s}</sup> = ${2 ** s}${v !== x * 2 ** s ? `；這裡 ${x} × ${2 ** s} = ${x * 2 ** s} 超出 ${W} 位元的範圍，被截斷了` : ""}。${x < 0 ? "（注意：C 標準裡對負數左移是未定義行為，這裡只示範位元怎麼移動。）" : ""}`;
      else cap = neg
        ? `每一位往右移 ${s} 格。x 是負數（最高位是 1），gcc 等多數編譯器做 <b>arithmetic shift</b>，左邊補符號位元 1（橘色），結果 = <b>${v}</b> = ⌊${x} / ${2 ** s}⌋。C 標準規定有號負數右移是 implementation-defined；unsigned 一定補 0。`
        : `每一位往右移 ${s} 格，左邊補 0（橘色）。結果 = <b>${v}</b>，等於 ${x} / ${2 ** s} 無條件捨去。`;
      f.labels.push({ id: "rd-r", x: x0() - 15, y: ROWS.r + 32, text: desc(v), anchor: "start" });
      r.push({ nodes: f.nodes, edges: [], labels: f.labels, caption: cap, line: null });
      return r.frames;
    }

    function lowbit(x) {
      const r = new Recorder(), nx = sgn(pat(~x)), m = sgn(pat(-x)), v = sgn(pat(x & -x));
      r.push(fr([["a", "x", x], ["b", "-x", null], ["r", "x & -x", null]], `<code>x &amp; -x</code> 只留下 x 最右邊的那個 1（lowbit）。先算 −x。`));
      r.push(fr([["a", "x", x], ["b", "~x", nx, { st: () => "active" }], ["r", "x & -x", null]], `二補數的 −x = ~x + 1。先取反：~x = ${nx}。`));
      const low = x === 0 ? -1 : bitsOf(x).indexOf(1);
      r.push(fr([["a", "x", x, { st: (k) => (k === low ? "compare" : null) }], ["b", "-x", m, { st: (k) => (k <= low ? "compare" : null) }], ["r", "x & -x", null]],
        x === 0 ? "加 1 之後 −0 還是 0。" : `再加 1：~x 右邊那串 1 進位變成 0，進位停在第 ${low} 位。所以 −x = ${m}：第 ${low} 位以右和 x 一樣（藍色），左邊全部相反。`));
      r.push(fr([["a", "x", x], ["b", "-x", m], ["r", "x & -x", v, { st: (k) => (k === low ? "found" : null) }]],
        x === 0 ? "x = 0 沒有任何 1，結果是 0。" : `AND 之後，左邊一定是一個 1 一個 0，全部消掉，只剩第 ${low} 位：x &amp; -x = <b>${v}</b> = 2<sup>${low}</sup>。${low === W - 1 ? `（x 是最小的負數 ${x}，−x 溢位成自己，結果仍是最高位。）` : ""}`));
      return r.frames;
    }

    function clearLow(x) {
      const r = new Recorder(), m = sgn(pat(x - 1)), v = sgn(pat(x & (x - 1)));
      const low = x === 0 ? -1 : bitsOf(x).indexOf(1);
      r.push(fr([["a", "x", x], ["b", "x - 1", null], ["r", "x & (x-1)", null]], "<code>x &amp; (x - 1)</code> 把最右邊的 1 清掉。先算 x − 1。"));
      r.push(fr([["a", "x", x, { st: (k) => (k <= low ? "compare" : null) }], ["b", "x - 1", m, { st: (k) => (k <= low ? "active" : null) }], ["r", "x & (x-1)", null]],
        x === 0 ? `x = 0 時 x − 1 = −1，全部是 1。` : `減 1 時要向第 ${low} 位借位：最右邊的 1 變 0，它右邊的 0 全變 1（橘色），更左邊不變。x − 1 = ${m}。`));
      r.push(fr([["a", "x", x], ["b", "x - 1", m], ["r", "x & (x-1)", v, { st: (k) => (k === low ? "removed" : null) }]],
        x === 0 ? "0 &amp; −1 = 0。" : `AND 後第 ${low} 位以右全是 0，左邊照抄：x &amp; (x − 1) = <b>${v}</b>，最右邊的 1（紅框）被清掉。結果是 0 代表 x 只有一個 1，也就是 2 的次方（x &gt; 0 時）；重複做到 0 的次數 = 1 的個數。`));
      return r.frames;
    }

    const xIn = ui.input(player, { value: "40", width: 70, placeholder: "x" });
    const yIn = ui.input(player, { value: "24", width: 70, placeholder: "y" });
    const lo = () => -(2 ** (W - 1)), hi = () => 2 ** (W - 1) - 1;
    const fail = (el, msg) => {
      if (el) { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); }
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    };
    const run = () => {
      const x = ui.int(xIn, { min: lo(), max: hi() });
      if (x === null) return fail(xIn, `x 要是 ${lo()}～${hi()} 的整數（${W} 位元有號數的範圍）。`);
      if (["and", "or", "xor"].includes(op)) {
        const y = ui.int(yIn, { min: lo(), max: hi() });
        if (y === null) return fail(yIn, `y 要是 ${lo()}～${hi()} 的整數。`);
        return player.load(binary(x, y, op));
      }
      if (op === "shl" || op === "shr") {
        const s = ui.int(yIn, { min: 0, max: W - 1 });
        if (s === null) return fail(yIn, `移位的位數 y 要是 0～${W - 1}（負數或 ≥ 位元數的位移量在 C 裡是未定義行為）。`);
        return player.load(shift(x, s, op === "shl" ? "l" : "r"));
      }
      if (op === "not") return player.load(not(x));
      if (op === "low") return player.load(lowbit(x));
      return player.load(clearLow(x));
    };
    const wBtn = ui.button(player, "8 位元", () => {
      W = W === 8 ? 16 : 8;
      wBtn.textContent = W + " 位元";
      run();
    }, "ghost");
    const setOp = (k) => () => { op = k; run(); };
    ui.button(player, "x & y", setOp("and"));
    ui.button(player, "x | y", setOp("or"));
    ui.button(player, "x ^ y", setOp("xor"));
    ui.button(player, "~x", setOp("not"));
    ui.button(player, "x << y", setOp("shl"));
    ui.button(player, "x >> y", setOp("shr"));
    ui.button(player, "x & -x", setOp("low"));
    ui.button(player, "x & (x-1)", setOp("clr"));
    ui.button(player, "例：48 & -48", () => { xIn.value = "48"; op = "low"; run(); }, "ghost");
    ui.button(player, "例：-8 >> 1", () => { xIn.value = "-8"; yIn.value = "1"; op = "shr"; run(); }, "ghost");
    [xIn, yIn].forEach((el) => el.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); }));
    const demo = binary(40, 24, "xor");
    demo[0].caption = iconHTML("play") + " 按播放看 40 ^ 24 逐位計算（中山 112 的 (a&amp;~b)|(~a&amp;b) 就是 XOR）。上方可以改 x、y、切換 8 / 16 位元，或按其他運算。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================

  // 圖 1：陣列與指標
  figure("ccpp-array-pointer", () => {
    const nodes = [], edges = [], labels = [];
    const vals = [10, 20, 30, 40, 50], cx = (i) => 170 + i * 80;
    vals.forEach((v, i) => {
      nodes.push({ id: "c" + i, label: String(v), x: cx(i), y: 84, shape: "box", w: 70, h: 38, state: i === 3 ? "active" : "default" });
      labels.push({ id: "n" + i, x: cx(i), y: 26, text: `a[${i}]`, anchor: "middle" });
      labels.push({ id: "ad" + i, x: cx(i), y: 46, text: hex(0x200 + 4 * i), anchor: "middle" });
    });
    nodes.push({ id: "p", label: hex(0x200), x: 170, y: 200, shape: "box", w: 80, h: 38, state: "compare", sub: "p" });
    nodes.push({ id: "q", label: hex(0x20c), x: 410, y: 200, shape: "box", w: 80, h: 38, state: "active", sub: "p + 3" });
    edges.push({ from: "p", to: "c0", directed: true, state: "compare" });
    edges.push({ from: "q", to: "c3", directed: true, state: "active" });
    labels.push({ id: "l1", x: 20, y: 84, text: "int a[5]", anchor: "start", cls: "strong" });
    labels.push({ id: "l2", x: 20, y: 200, text: "int *p = a", anchor: "start", cls: "strong" });
    labels.push({ id: "l3", x: 480, y: 184, text: "p + 3 = 0x200 + 3 × 4 = 0x20c", anchor: "start" });
    labels.push({ id: "l4", x: 480, y: 210, text: "a[3] ≡ *(a + 3) ≡ p[3] ≡ *(p + 3) = 40", anchor: "start" });
    labels.push({ id: "l5", x: 20, y: 270, text: "sizeof(a) = 20（整個陣列）　sizeof(p) = 8（一個位址）", anchor: "start", cls: "strong" });
    return { width: 720, height: 288, nodes, edges, labels };
  });

  // 圖 2：char 陣列 vs 指向字串常數
  figure("ccpp-string-layout", () => {
    const nodes = [], edges = [], labels = [];
    const chs = ["'h'", "'e'", "'l'", "'l'", "'o'", "\\0"], cx = (i) => 210 + i * 60;
    chs.forEach((c, i) => {
      nodes.push({ id: "s" + i, label: c, x: cx(i), y: 60, shape: "box", w: 52, h: 36, state: i === 5 ? "active" : "default", sub: hex(0x200 + i) });
      nodes.push({ id: "r" + i, label: c, x: cx(i), y: 200, shape: "box", w: 52, h: 36, state: i === 5 ? "active" : "muted", sub: hex(0x4000 + i) });
    });
    labels.push({ id: "a", x: 20, y: 60, text: "char s[] = \"hello\"", anchor: "start", cls: "strong" });
    labels.push({ id: "a2", x: 20, y: 98, text: "6 格陣列在 stack，可以改", anchor: "start" });
    nodes.push({ id: "t", label: hex(0x4000), x: 100, y: 200, shape: "box", w: 80, h: 36, state: "compare", sub: "t" });
    edges.push({ from: "t", to: "r0", directed: true, state: "compare" });
    labels.push({ id: "b", x: 20, y: 150, text: "const char *t = \"hello\"", anchor: "start", cls: "strong" });
    labels.push({ id: "b2", x: 210, y: 250, text: "字串常數在唯讀區：t[0] = 'H' 是未定義行為", anchor: "start", cls: "warn" });
    labels.push({ id: "c", x: 560, y: 60, text: "sizeof(s) = 6", anchor: "start" });
    labels.push({ id: "c2", x: 560, y: 84, text: "strlen(s) = 5", anchor: "start" });
    labels.push({ id: "c3", x: 560, y: 200, text: "sizeof(t) = 8", anchor: "start" });
    return { width: 720, height: 270, nodes, edges, labels };
  });

  // 圖 3：傳值 vs 傳址
  figure("ccpp-swap", () => {
    const nodes = [], edges = [], labels = [];
    const panel = (ox, title, byAddr) => {
      labels.push({ id: "t" + ox, x: ox + 160, y: 22, text: title, anchor: "middle", cls: "strong" });
      labels.push({ id: "m" + ox, x: ox + 10, y: 84, text: "main", anchor: "start" });
      labels.push({ id: "f" + ox, x: ox + 10, y: 184, text: byAddr ? "swapByAddress" : "swapByValue", anchor: "start" });
      nodes.push({ id: "a" + ox, label: byAddr ? "7" : "3", x: ox + 170, y: 84, shape: "box", w: 58, h: 36, state: byAddr ? "found" : "default" });
      nodes.push({ id: "b" + ox, label: byAddr ? "3" : "7", x: ox + 260, y: 84, shape: "box", w: 58, h: 36, state: byAddr ? "found" : "default" });
      labels.push({ id: "an" + ox, x: ox + 170, y: 54, text: "a", anchor: "middle" });
      labels.push({ id: "bn" + ox, x: ox + 260, y: 54, text: "b", anchor: "middle" });
      nodes.push({ id: "x" + ox, label: byAddr ? "&a" : "7", x: ox + 170, y: 184, shape: "box", w: 58, h: 36, state: byAddr ? "compare" : "active", sub: "x" });
      nodes.push({ id: "y" + ox, label: byAddr ? "&b" : "3", x: ox + 260, y: 184, shape: "box", w: 58, h: 36, state: byAddr ? "compare" : "active", sub: "y" });
      if (byAddr) {
        edges.push({ from: "x" + ox, to: "a" + ox, directed: true, state: "compare" });
        edges.push({ from: "y" + ox, to: "b" + ox, directed: true, state: "compare" });
      }
      labels.push({ id: "n" + ox, x: ox + 160, y: 246, text: byAddr ? "透過位址改到 a、b：換了" : "只換了複本 x、y：a、b 不變", anchor: "middle", cls: byAddr ? "ok" : "warn" });
    };
    panel(10, "(a) 傳值 swapByValue(a, b)", false);
    panel(370, "(b) 傳址 swapByAddress(&a, &b)", true);
    return { width: 720, height: 264, nodes, edges, labels };
  });

  // 圖 4：heap 的三種錯誤
  figure("ccpp-heap-errors", () => {
    const nodes = [], edges = [], labels = [];
    const P = [
      { ox: 0, t: "(a) memory leak", c: "p = malloc(...); 第二次", d: "舊的那塊沒人指著" },
      { ox: 240, t: "(b) dangling pointer", c: "free(p); 之後 *q = 5", d: "指向已釋放的記憶體" },
      { ox: 480, t: "(c) double free", c: "free(p); free(q);", d: "同一塊釋放兩次" },
    ];
    P.forEach(({ ox, t, c, d }, i) => {
      labels.push({ id: "t" + i, x: ox + 120, y: 22, text: t, anchor: "middle", cls: "strong" });
      labels.push({ id: "c" + i, x: ox + 120, y: 230, text: c, anchor: "middle" });
      labels.push({ id: "d" + i, x: ox + 120, y: 254, text: d, anchor: "middle", cls: "warn" });
    });
    // (a)
    nodes.push({ id: "ap", label: "p", x: 60, y: 76, shape: "box", w: 50, h: 34, state: "compare" });
    nodes.push({ id: "ah1", label: "舊", x: 170, y: 76, shape: "box", w: 60, h: 34, state: "removed", sub: "leak" });
    nodes.push({ id: "ah2", label: "新", x: 170, y: 160, shape: "box", w: 60, h: 34, state: "default" });
    edges.push({ from: "ap", to: "ah2", directed: true, state: "compare" });
    // (b)
    nodes.push({ id: "bp", label: "p", x: 300, y: 76, shape: "box", w: 50, h: 34, state: "default" });
    nodes.push({ id: "bq", label: "q", x: 300, y: 160, shape: "box", w: 50, h: 34, state: "default" });
    nodes.push({ id: "bh", label: "已 free", x: 420, y: 118, shape: "box", w: 76, h: 34, state: "muted" });
    edges.push({ from: "bp", to: "bh", directed: true, state: "removed" });
    edges.push({ from: "bq", to: "bh", directed: true, state: "removed" });
    // (c)
    nodes.push({ id: "cp", label: "p", x: 540, y: 76, shape: "box", w: 50, h: 34, state: "default" });
    nodes.push({ id: "cq", label: "q", x: 540, y: 160, shape: "box", w: 50, h: 34, state: "default" });
    nodes.push({ id: "ch", label: "free ×2", x: 660, y: 118, shape: "box", w: 80, h: 34, state: "removed" });
    edges.push({ from: "cp", to: "ch", directed: true, state: "removed" });
    edges.push({ from: "cq", to: "ch", directed: true, state: "removed" });
    return { width: 720, height: 272, nodes, edges, labels };
  });

  // 圖 5：x = 52 的位元技巧
  figure("ccpp-bit-tricks", () => {
    const nodes = [], labels = [];
    const W = 8, bits = (v) => Array.from({ length: W }, (_, k) => ((v & 255) >> (W - 1 - k)) & 1);
    const rows = [
      ["x", 52, null],
      ["-x = ~x + 1", -52, null],
      ["x & -x", 4, "found"],
      ["x - 1", 51, null],
      ["x & (x-1)", 48, "removed"],
    ];
    rows.forEach(([name, v, st], r) => {
      const y = 30 + r * 46;
      labels.push({ id: "n" + r, x: 20, y, text: name, anchor: "start", cls: "strong" });
      bits(v).forEach((b, k) => {
        const lowIdx = 5; // 52 最右邊的 1 在第 2 位 → 從左數第 5 格
        let s = "default";
        if (st === "found" && k === lowIdx) s = "found";
        if (st === "removed" && k === lowIdx) s = "removed";
        if (r === 1 && k >= lowIdx) s = "compare";
        if (r === 3 && k >= lowIdx) s = "active";
        nodes.push({ id: `b${r}-${k}`, label: String(b), x: 200 + k * 38, y, shape: "box", w: 32, h: 32, state: s });
      });
      labels.push({ id: "v" + r, x: 520, y, text: `= ${v}`, anchor: "start", cls: "strong" });
    });
    labels.push({ id: "f1", x: 360, y: 262, text: "x & -x 只留最右邊的 1（綠）；x & (x-1) 把它清掉（紅框那格變 0）", anchor: "middle" });
    return { width: 720, height: 280, nodes, labels };
  });
})();
