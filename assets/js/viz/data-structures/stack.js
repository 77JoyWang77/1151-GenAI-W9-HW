/* =====================================================================
   Stack（堆疊）主題的視覺化
   - stack-ops     : 陣列實作的 push / pop / peek
   - infix-postfix : 中序轉後序（Infix → Postfix），isp / icp 寫法
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML } = window.DSViz;

  // ===================================================================
  // 1) stack-ops
  // ===================================================================
  register("stack-ops", function (root) {
    const MAX = 6;
    const SX = 270, BOTTOM = 280, STEP = 42, W = 70, H = 36, SIDE = 500;
    const slotY = (i) => BOTTOM - i * STEP;

    const code = [
      "#define MAX 6                          /* 堆疊大小（示範用） */",
      "int stack[MAX];",
      "int top = -1;                         /* -1 表示空堆疊 */",
      "",
      "int isEmpty(void) { return top == -1; }",
      "int isFull(void)  { return top == MAX - 1; }",
      "",
      "void push(int x) {",
      "  if (isFull()) { printf(\"Stack Overflow\\n\"); exit(1); }",
      "  stack[++top] = x;                   /* 先把 top 加 1，再放入 */",
      "}",
      "",
      "int pop(void) {",
      "  if (isEmpty()) { printf(\"Stack Underflow\\n\"); exit(1); }",
      "  return stack[top--];                /* 先取出，再把 top 減 1 */",
      "}",
      "",
      "int peek(void) {",
      "  if (isEmpty()) { printf(\"Stack Underflow\\n\"); exit(1); }",
      "  return stack[top];",
      "}",
    ];

    const player = new Player(root, {
      title: "Array-based Stack 陣列實作堆疊",
      width: 640, height: 320, code,
      legend: [["new", "新加入"], ["active", "正在處理"], ["removed", "被移除"], ["found", "查看 / 回傳"]],
    });

    // 模型：items = [{id, v}]，索引即位置
    let items = [{ id: "a", v: 3 }, { id: "b", v: 8 }];
    let uid = 0;

    function frame(extra = {}) {
      const nodes = [];
      for (let i = 0; i < MAX; i++) nodes.push({ id: "slot" + i, shape: "box", x: SX, y: slotY(i), w: W, h: H, state: "ghost" });
      items.forEach((it, i) => nodes.push({ id: it.id, label: it.v, shape: "box", x: SX, y: slotY(i), w: W - 8, h: H - 8, state: (extra.states || {})[it.id] || "default" }));
      (extra.floating || []).forEach((n) => nodes.push(Object.assign({ shape: "box", w: W - 8, h: H - 8 }, n)));

      const labels = [];
      for (let i = 0; i < MAX; i++) labels.push({ id: "idx" + i, x: SX + W / 2 + 12, y: slotY(i), text: `[${i}]`, anchor: "start" });
      labels.push({ id: "cap", x: SX, y: BOTTOM + 34, text: `MAX = ${MAX}`, cls: "title" });
      if (extra.warn) labels.push({ id: "warn", x: SIDE, y: 60, text: extra.warn, cls: "warn" });

      const top = extra.top !== undefined ? extra.top : items.length - 1;
      const pointers = [top >= 0
        ? { id: "top", label: `top = ${top}`, target: top < items.length ? items[top].id : "slot" + top, dir: "left", state: extra.topState || "default" }
        : { id: "top", label: "top = -1", x: SX - W / 2 - 6, y: BOTTOM + STEP, dir: "left", state: extra.topState || "default" }];

      return { nodes, labels, pointers, caption: extra.caption, line: extra.line };
    }

    function idle(caption) { return frame({ caption }); }

    function push(v) {
      const r = new Recorder();
      const top = items.length - 1;
      r.push(frame({ caption: `呼叫 <b>push(${v})</b>，先檢查堆疊是否已滿。`, line: [8, 9] }));
      if (top === MAX - 1) {
        r.push(frame({ caption: `top = ${top} = MAX − 1，堆疊已滿 → <b>Stack Overflow（堆疊溢位）</b>，${v} 無法放入。`, line: 9, warn: "Overflow!", topState: "removed" }));
        return r.frames;
      }
      const id = "n" + uid++;
      const ghost = { id, label: v, x: SIDE, y: slotY(top + 1), state: "new" };
      r.push(frame({ caption: `top = ${top}，還沒滿（MAX − 1 = ${MAX - 1}），可以放入。`, line: 9, floating: [ghost] }));
      r.push(frame({ caption: `<b>++top</b>：top 先加 1 變成 ${top + 1}，指向下一個空位。`, line: 10, floating: [ghost], top: top + 1, topState: "active" }));
      items.push({ id, v });
      r.push(frame({ caption: `stack[${top + 1}] = ${v}，資料放進 top 指的位置。`, line: 10, states: { [id]: "new" }, topState: "active" }));
      r.push(idle(`push(${v}) 完成。目前有 ${items.length} 個元素，top = ${items.length - 1}。`));
      return r.frames;
    }

    function pop() {
      const r = new Recorder();
      const top = items.length - 1;
      r.push(frame({ caption: "呼叫 <b>pop()</b>，先檢查堆疊是否為空。", line: [13, 14] }));
      if (top === -1) {
        r.push(frame({ caption: "top = −1，堆疊是空的 → <b>Stack Underflow（堆疊下溢）</b>。", line: 14, warn: "Underflow!", topState: "removed" }));
        return r.frames;
      }
      const it = items[top];
      r.push(frame({ caption: `top = ${top}，取出 stack[${top}] = <b>${it.v}</b>。`, line: 15, states: { [it.id]: "active" }, topState: "active" }));
      items.pop();
      r.push(frame({ caption: `<b>top--</b>：top 變成 ${top - 1}。注意陣列裡的值不用真的清掉，top 以上的位置都視為空的。`, line: 15, floating: [{ id: it.id, label: it.v, x: SIDE, y: slotY(top), state: "removed" }], topState: "active" }));
      r.push(idle(`pop() 回傳 <b>${it.v}</b>。後進先出（LIFO）：最後 push 的最先被 pop。`));
      return r.frames;
    }

    function peek() {
      const r = new Recorder();
      const top = items.length - 1;
      if (top === -1) {
        r.push(frame({ caption: "堆疊是空的，peek() 沒有東西可看（實作上應先檢查 isEmpty）。", line: 19, warn: "Empty", topState: "removed" }));
        return r.frames;
      }
      r.push(frame({ caption: `peek() 只「看」最上面的元素 <b>${items[top].v}</b>，不移除，top 不變。`, line: 20, states: { [items[top].id]: "found" }, topState: "found" }));
      r.push(idle(`peek() 回傳 ${items[top].v}，堆疊內容不變。`));
      return r.frames;
    }

    const input = ui.input(player, { placeholder: "數值", value: "5", width: 64 });
    ui.button(player, "push", () => {
      const v = ui.int(input, { min: -99, max: 999 });
      if (v === null) return;
      player.load(push(v));
      input.value = String(Math.floor(Math.random() * 90) + 10);
    });
    ui.button(player, "pop", () => player.load(pop()));
    ui.button(player, "peek", () => player.load(peek()), "ghost");
    ui.button(player, "清空", () => { items = []; player.load([idle("堆疊已清空，top = −1。")], { autoplay: false }); }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && player.toolbar.querySelector(".vop").click());

    // 初始載入一段 push(5) 示範，讓播放鍵一按就能播放
    const demo = push(5);
    demo[0].caption = iconHTML("play") + " 按播放看 <b>push(5)</b> 的示範；之後可以自己輸入數值按 <b>push</b>，或試試 <b>pop</b> / <b>peek</b>。也可以用 ← → 鍵逐步看。";
    player.load(demo, { autoplay: false });
    input.value = "12";
  });

  // ===================================================================
  // 2) infix-postfix — in-stack precedence (isp) / incoming precedence (icp)
  // ===================================================================
  register("infix-postfix", function (root) {
    // ^ 為右結合：isp < icp
    const ISP = { "(": 0, "+": 12, "-": 12, "*": 13, "/": 13, "%": 13, "^": 14, eos: 0 };
    const ICP = { "(": 20, "+": 12, "-": 12, "*": 13, "/": 13, "%": 13, "^": 15, eos: 0 };
    const ROWS = [["(", "(", "0", "20"], ["+-", "+  -", "12", "12"], ["*/%", "*  /  %", "13", "13"], ["^", "^", "14", "15"], ["eos", "eos", "0", "0"]];
    const rowOf = (t) => (t === "(" ? 0 : "+-".includes(t) ? 1 : "*/%".includes(t) ? 2 : t === "^" ? 3 : 4);

    const code = [
      "void infixToPostfix(const char *in, char *out) {",
      "  char ops[EXPR_MAX];                 /* 運算子堆疊 */",
      "  int otop = 0, k = 0;",
      "  ops[0] = '#';                       /* 堆疊底放 eos */",
      "  for (int i = 0; in[i] != '\\0'; i++) {",
      "    char t = in[i];",
      "    if (isalnum((unsigned char)t)) {",
      "      out[k++] = t;                   /* 運算元直接輸出 */",
      "    } else if (t == ')') {",
      "      while (ops[otop] != '(') out[k++] = ops[otop--];",
      "      otop--;                         /* 丟掉 '(' */",
      "    } else {",
      "      while (isp(ops[otop]) >= icp(t)) out[k++] = ops[otop--];",
      "      ops[++otop] = t;",
      "    }",
      "  }",
      "  while (ops[otop] != '#') out[k++] = ops[otop--];",
      "  out[k] = '\\0';",
      "}",
    ];

    const player = new Player(root, {
      title: "Infix → Postfix 中序轉後序",
      width: 680, height: 340, code,
      legend: [["active", "目前讀入的 token"], ["compare", "比較 isp / icp"], ["new", "剛輸出"], ["removed", "括號被丟棄"], ["muted", "eos（堆疊底）"]],
    });

    function tokenize(s) {
      const out = [];
      const re = /\s*([A-Za-z_][A-Za-z0-9_]*|\d+|[+\-*/%^()])/y;
      let m, pos = 0;
      s = s.trim();
      while (pos < s.length) {
        re.lastIndex = pos;
        m = re.exec(s);
        if (!m) return { error: `看不懂第 ${pos + 1} 個字元「${esc(s[pos])}」` };
        out.push(m[1]);
        pos = re.lastIndex;
        while (s[pos] === " ") pos++;
      }
      let depth = 0;
      for (const t of out) { if (t === "(") depth++; if (t === ")") depth--; if (depth < 0) return { error: "括號不對稱" }; }
      if (depth) return { error: "括號不對稱" };
      if (out.length > 13) return { error: "為了畫得下，請限制在 13 個 token 以內" };
      if (!out.length) return { error: "請輸入運算式" };
      return { tokens: out };
    }

    function run(expr) {
      const tk = tokenize(expr);
      if (tk.error) return [{ caption: `${iconHTML("alert")} <b>${tk.error}</b>`, labels: [{ id: "err", x: 340, y: 170, text: tk.error, cls: "warn" }] }];
      const toks = tk.tokens.map((t, i) => ({ id: "t" + i, t }));
      const n = toks.length;
      const inStep = Math.min(40, 440 / n);
      const outLen = toks.filter((x) => x.t !== "(" && x.t !== ")").length;
      const outStep = Math.min(40, 420 / Math.max(outLen, 1));
      const EOS = { id: "eos", t: "eos" };

      const where = {};
      toks.forEach((x) => (where[x.id] = "in"));
      const stack = [EOS], output = [];
      const r = new Recorder();
      const top = () => stack[stack.length - 1];

      function frame(caption, line, opt = {}) {
        const st = opt.states || {};
        const nodes = [];
        toks.forEach((x, i) => {
          if (where[x.id] === "in") nodes.push({ id: x.id, label: x.t, shape: "box", x: 30 + i * inStep, y: 92, w: inStep - 6, h: 34, state: st[x.id] || "default" });
        });
        const sStep = stack.length > 5 ? 150 / stack.length : 34;
        stack.forEach((x, i) => nodes.push({ id: x.id, label: x.t, shape: "box", x: 100, y: 296 - i * sStep, w: 56, h: Math.min(30, sStep - 4), state: st[x.id] || (x === EOS ? "muted" : "default") }));
        output.forEach((x, i) => nodes.push({ id: x.id, label: x.t, shape: "box", x: 230 + i * outStep, y: 296, w: outStep - 6, h: 34, state: st[x.id] || "default" }));

        const hl = new Set(opt.rows || []);
        const labels = [
          { id: "lin", x: 12, y: 16, text: "INPUT（中序 Infix）", cls: "title", anchor: "start" },
          { id: "lst", x: 100, y: 330, text: "STACK", cls: "title" },
          { id: "lout", x: 210, y: 252, text: "OUTPUT（後序 Postfix）", cls: "title", anchor: "start" },
          { id: "th0", x: 540, y: 26, text: "token", cls: "title" },
          { id: "th1", x: 600, y: 26, text: "isp", cls: "title" },
          { id: "th2", x: 650, y: 26, text: "icp", cls: "title" },
          { id: "tnote", x: 595, y: 182, text: "')'：pop 到 '(' 為止", anchor: "middle" },
        ];
        ROWS.forEach((row, k) => {
          const c = hl.has(k) ? "strong" : "";
          labels.push({ id: "tr" + k + "a", x: 540, y: 52 + k * 24, text: row[1], cls: c });
          labels.push({ id: "tr" + k + "b", x: 600, y: 52 + k * 24, text: row[2], cls: c });
          labels.push({ id: "tr" + k + "c", x: 650, y: 52 + k * 24, text: row[3], cls: c });
        });
        if (opt.result) labels.push({ id: "res", x: 210, y: 214, text: "結果：" + opt.result, cls: "strong", anchor: "start" });
        const pointers = [];
        if (opt.cur) pointers.push({ id: "cur", label: "token", target: opt.cur, dir: "up", state: "active" });
        pointers.push({ id: "top", label: "top", target: top().id, dir: "right" });
        r.push({ nodes, labels, pointers, caption, line });
      }

      frame(`把中序式 <code>${esc(tk.tokens.join(" "))}</code> 由左到右讀入。堆疊底先放 <b>eos</b>（isp = 0），之後就不用特別判斷「堆疊是否為空」。`, 4);

      for (const x of toks) {
        const t = x.t;
        if (/^[A-Za-z0-9_]+$/.test(t)) {
          frame(`讀到運算元 <b>${esc(t)}</b>。`, [6, 7], { cur: x.id, states: { [x.id]: "active" } });
          where[x.id] = "out"; output.push(x);
          frame(`運算元直接輸出，順序和原式相同。`, 8, { states: { [x.id]: "new" } });
        } else if (t === ")") {
          frame("讀到 <b>)</b>：把堆疊一路 pop 到遇見 <b>(</b> 為止。", 9, { cur: x.id, states: { [x.id]: "active" } });
          while (top().t !== "(") {
            const y = stack.pop(); where[y.id] = "out"; output.push(y);
            frame(`top 是 <b>${esc(y.t)}</b>，不是 (，pop 出來輸出。`, 10, { states: { [y.id]: "new", [x.id]: "active" } });
          }
          const lp = top();
          frame("遇到 <b>(</b>，把它和 ) 一起丟掉——括號不會出現在後序式中。", 11, { states: { [lp.id]: "removed", [x.id]: "removed" } });
          stack.pop(); where[lp.id] = "gone"; where[x.id] = "gone";
          frame("括號處理完畢。", 11);
        } else {
          frame(`讀到 <b>${esc(t)}</b>，icp[${esc(t)}] = ${ICP[t]}。和堆疊頂端的 isp 比較。`, 12, { cur: x.id, states: { [x.id]: "active" }, rows: [rowOf(t)] });
          for (;;) {
            const y = top();
            const a = ISP[y.t], b = ICP[t];
            const rows = [rowOf(y.t), rowOf(t)];
            const st = { [x.id]: "active", [y.id]: "compare" };
            if (a >= b) {
              frame(`isp[${esc(y.t)}] = ${a} ≥ icp[${esc(t)}] = ${b}：top 的運算子要先算，pop 出來輸出。`, 13, { cur: x.id, states: st, rows });
              stack.pop(); where[y.id] = "out"; output.push(y);
              frame(`輸出 <b>${esc(y.t)}</b>。`, 13, { cur: x.id, states: { [x.id]: "active", [y.id]: "new" }, rows });
            } else {
              let why = "";
              if (t === "(") why = "（icp[(] = 20 比誰都大，所以 ( 一定直接 push）";
              else if (y.t === "(") why = "（isp[(] = 0 比誰都小，所以 ( 在堆疊裡像一道牆）";
              else if (y.t === "eos") why = "（碰到堆疊底 eos）";
              else if (t === "^" && y.t === "^") why = "（^ 右結合：isp 14 < icp 15，同級不 pop）";
              frame(`isp[${esc(y.t)}] = ${a} < icp[${esc(t)}] = ${b}，停止 pop ${why}。`, 13, { cur: x.id, states: st, rows });
              break;
            }
          }
          where[x.id] = "stack"; stack.push(x);
          frame(`把 <b>${esc(t)}</b> push 進堆疊。`, 14, { states: { [x.id]: "new" } });
        }
      }
      if (stack.length > 1) frame("輸入讀完（token = eos），把堆疊 pop 到 eos 為止。", 17);
      while (stack.length > 1) {
        const y = stack.pop(); where[y.id] = "out"; output.push(y);
        frame(`pop 出 <b>${esc(y.t)}</b> 並輸出。`, 17, { states: { [y.id]: "new" } });
      }
      const result = output.map((x) => x.t).join(" ");
      const st = {}; output.forEach((x) => (st[x.id] = "found"));
      frame(`完成！後序式為 <b>${esc(result)}</b>。驗算：從左到右掃，遇到運算子就拿前兩個運算元計算。`, null, { states: st, result });
      return r.frames;
    }

    const input = ui.input(player, { value: "a*(b+c)*d", width: 160, placeholder: "例如 a+b*c" });
    const go = () => player.load(run(input.value));
    ui.button(player, "開始轉換", go);
    ["a+b*c", "a/b-c+d*e-a*c", "2^3^2"].forEach((ex) => ui.button(player, ex, () => { input.value = ex; go(); }, "ghost"));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    player.load(run(input.value), { autoplay: false });
  });
  // ===================================================================
  // 3) 靜態圖解（DSViz.figure）
  // ===================================================================
  const { figure } = window.DSViz;
  const box = (id, label, x, y, extra) => Object.assign({ id, label, shape: "box", x, y, w: 70, h: 34 }, extra || {});

  // 圖：Stack 只能從 top 進出
  figure("stack-concept", () => ({
    width: 560, height: 244,
    nodes: [box("a", "A", 280, 196), box("b", "B", 280, 158), box("c", "C", 280, 120, { state: "active" })],
    labels: [
      { id: "bt", x: 280, y: 226, text: "bottom", cls: "title" },
      { id: "order", x: 455, y: 150, text: "push 順序：A → B → C", anchor: "middle" },
      { id: "order2", x: 455, y: 176, text: "pop 順序：C → B → A", anchor: "middle" },
    ],
    pointers: [
      { id: "top", label: "top", target: "c", dir: "left", state: "default" },
      { id: "io", label: "push 從這裡放入 / pop 從這裡取出", target: "c", dir: "up", state: "active" },
    ],
  }));

  // 圖：陣列實作的三種狀態
  figure("stack-array-states", () => {
    const nodes = [], labels = [], pointers = [];
    const cols = [
      { x: 120, items: [], title: "(a) 空堆疊", topText: "top = -1" },
      { x: 320, items: ["3", "8", "5"], title: "(b) 放了 3 個", topText: "top = 2" },
      { x: 520, items: ["3", "8", "5", "1", "9"], title: "(c) 已滿", topText: "top = 4" },
    ];
    cols.forEach((c, k) => {
      for (let i = 0; i < 5; i++) {
        nodes.push({ id: `s${k}-${i}`, shape: "box", x: c.x, y: 210 - i * 38, w: 66, h: 32, state: "ghost" });
        labels.push({ id: `ix${k}-${i}`, x: c.x + 46, y: 210 - i * 38, text: `[${i}]`, anchor: "start" });
      }
      c.items.forEach((v, i) => nodes.push(box(`v${k}-${i}`, v, c.x, 210 - i * 38, { w: 58, h: 26, state: k === 2 ? "removed" : "default" })));
      labels.push({ id: `t${k}`, x: c.x, y: 246, text: c.title, cls: "strong" });
      if (c.items.length) pointers.push({ id: `p${k}`, label: c.topText, target: `v${k}-${c.items.length - 1}`, dir: "left" });
      else labels.push({ id: `e${k}`, x: c.x, y: 20, text: c.topText, cls: "title" });
    });
    labels.push({ id: "full", x: 520, y: 20, text: "再 push → Overflow", cls: "warn" });
    return { width: 640, height: 262, nodes, labels, pointers };
  });

  // 圖：鏈結串列實作
  figure("stack-linked", () => ({
    width: 640, height: 150,
    nodes: [
      box("c", "C", 170, 75, { state: "active" }), box("b", "B", 300, 75), box("a", "A", 430, 75),
      { id: "nil", label: "NULL", shape: "box", x: 560, y: 75, w: 70, h: 34, state: "muted" },
    ],
    edges: [{ from: "c", to: "b", directed: true }, { from: "b", to: "a", directed: true }, { from: "a", to: "nil", directed: true }],
    pointers: [{ id: "top", label: "top", target: "c", dir: "left" }],
    labels: [
      { id: "n1", x: 170, y: 125, text: "最後 push", anchor: "middle" },
      { id: "n2", x: 430, y: 125, text: "最早 push", anchor: "middle" },
    ],
  }));

  // 圖：遞迴的 call stack
  figure("call-stack", () => ({
    width: 640, height: 230,
    nodes: [
      box("m", "main()", 190, 196, { w: 230 }),
      box("f3", "fact(3)：3 × fact(2)", 190, 156, { w: 230 }),
      box("f2", "fact(2)：2 × fact(1)", 190, 116, { w: 230 }),
      box("f1", "fact(1)：回傳 1", 190, 76, { w: 230, state: "active" }),
    ],
    pointers: [{ id: "top", label: "top", target: "f1", dir: "left" }],
    labels: [
      { id: "c1", x: 322, y: 76, text: "← 最後呼叫，最先回傳 1", anchor: "start" },
      { id: "c2", x: 322, y: 116, text: "← 拿到 1，回傳 2 × 1 = 2", anchor: "start" },
      { id: "c3", x: 322, y: 156, text: "← 拿到 2，回傳 3 × 2 = 6", anchor: "start" },
      { id: "c4", x: 322, y: 196, text: "← 得到 fact(3) = 6", anchor: "start" },
      { id: "ttl", x: 190, y: 30, text: "CALL STACK", cls: "title" },
    ],
  }));

  // 圖：一個陣列放多個堆疊（兩端往中間長；n 個等分＋借位搬移）
  figure("stack-multi", () => {
    const nodes = [], labels = [], pointers = [];
    const CW = 46, X0 = 120, cx = (k) => X0 + k * CW;
    const row = (pre, y, vals, states) => vals.forEach((v, k) => {
      nodes.push({ id: pre + k, label: v === null ? "" : String(v), shape: "box", x: cx(k), y, w: 40, h: 32, state: v === null ? "ghost" : (states[k] || "default") });
      labels.push({ id: pre + "i" + k, x: cx(k), y: y + 28, text: `[${k}]` });
    });
    const region = (pre, y, ranges) => ranges.forEach(([a, b], i) => labels.push({ id: pre + "r" + i, x: (cx(a) + cx(b)) / 2, y, text: `S${i}：[${a}..${b}]`, cls: "strong" }));
    // (a) 兩個堆疊從兩端往中間長
    labels.push({ id: "ta", x: 20, y: 16, text: "(a) TWO_MAX = 8，S0 依序 push 1～5、S1 依序 push 6～8", anchor: "start", cls: "strong" });
    row("a", 90, [1, 2, 3, 4, 5, 8, 7, 6], { 4: "active", 5: "active" });
    pointers.push({ id: "pt0", label: "t0", target: "a4", dir: "up" }, { id: "pt1", label: "t1", target: "a5", dir: "up" });
    labels.push({ id: "fa", x: 480, y: 90, text: "t0 = 4、t1 = 5", anchor: "start" }, { id: "fa2", x: 480, y: 114, text: "t0 + 1 == t1：滿了", anchor: "start", cls: "warn" });
    labels.push({ id: "ga", x: 480, y: 62, text: "S0 →", anchor: "start" }, { id: "gb", x: 620, y: 62, text: "← S1", anchor: "end" });
    // (b) 3 個堆疊等分 12 格
    labels.push({ id: "tb", x: 20, y: 150, text: "(b) MEM = 12、3 個堆疊等分：boundary = {−1, 3, 7, 11}，top = {3, 4, 7}", anchor: "start", cls: "strong" });
    row("b", 186, [1, 2, 3, 4, 10, null, null, null, null, null, null, null], { 3: "removed" });
    region("b", 236, [[0, 3], [4, 7], [8, 11]]);
    labels.push({ id: "fb", x: 20, y: 262, text: "S0 已滿：top[0] == boundary[1] == 3，這時要再 push 5 到 S0", anchor: "start", cls: "warn" });
    // (c) S1 右移一格
    labels.push({ id: "tc", x: 20, y: 302, text: "(c) S1 整段右移一格：boundary = {−1, 4, 7, 11}，top = {4, 5, 7}", anchor: "start", cls: "strong" });
    row("c", 338, [1, 2, 3, 4, 5, 10, null, null, null, null, null, null], { 4: "new", 5: "active" });
    region("c", 388, [[0, 4], [5, 7], [8, 11]]);
    labels.push({ id: "fc", x: 20, y: 414, text: "紫色 5 是新 push 的；橘色 10 從 [4] 搬到 [5]", anchor: "start" });
    return { width: 680, height: 432, nodes, labels, pointers };
  });

  // 圖：迷宮回溯
  figure("stack-maze", () => {
    const M = [
      [0, 0, 1, 0, 0, 0],
      [1, 0, 1, 0, 1, 0],
      [0, 0, 0, 0, 1, 0],
      [0, 1, 1, 0, 1, 0],
      [0, 1, 1, 1, 1, 0],
    ];
    const path = [[1, 1], [1, 2], [2, 2], [3, 2], [3, 3], [3, 4], [2, 4], [1, 4], [1, 5], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6]];
    const order = {};
    path.forEach(([r, c], k) => { order[r + "," + c] = k + 1; });
    const nodes = [], labels = [];
    const X = (c) => 92 + (c - 1) * 48, Y = (r) => 66 + (r - 1) * 48;
    M.forEach((rowv, r0) => rowv.forEach((v, c0) => {
      const r = r0 + 1, c = c0 + 1, k = order[r + "," + c];
      let state = "default", label = "";
      if (v) { nodes.push({ id: `m${r}-${c}`, label: "", shape: "box", x: X(c), y: Y(r), w: 44, h: 44, tone: "black" }); return; }
      if (k) { state = "found"; label = String(k); }
      else if (r === 4 && c === 4) { state = "removed"; label = "pop"; }
      nodes.push({ id: `m${r}-${c}`, label, shape: "box", x: X(c), y: Y(r), w: 44, h: 44, state });
    }));
    for (let c = 1; c <= 6; c++) labels.push({ id: "cc" + c, x: X(c), y: 26, text: String(c) });
    for (let r = 1; r <= 5; r++) labels.push({ id: "rr" + r, x: 50, y: Y(r), text: String(r) });
    labels.push(
      { id: "s", x: 400, y: 50, text: "起點 (1,1)，終點 (5,6)", anchor: "start", cls: "strong" },
      { id: "o", x: 400, y: 84, text: "試的順序：東 → 南 → 西 → 北", anchor: "start" },
      { id: "g", x: 400, y: 118, text: "綠色數字：路徑上第幾格", anchor: "start", cls: "ok" },
      { id: "g2", x: 400, y: 142, text: "（= 堆疊由底到頂的內容）", anchor: "start" },
      { id: "d", x: 400, y: 176, text: "(4,4)：四面都走不通，pop", anchor: "start", cls: "warn" },
      { id: "d2", x: 400, y: 200, text: "退回 (3,4) 改試北邊", anchor: "start" },
      { id: "w", x: 400, y: 234, text: "黑色是牆；沒上色的空格沒走到", anchor: "start" },
    );
    return { width: 680, height: 290, nodes, labels };
  });
})();
