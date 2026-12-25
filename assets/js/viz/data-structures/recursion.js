/* =====================================================================
   Recursion（遞迴）主題的視覺化
   - recursion-trace : 逐步畫出遞迴樹與呼叫堆疊（Fibonacci、河內塔、印前印後、Ackermann、兩次遞迴）
   - 靜態圖：recursion-fact-unwind、recursion-call-stack、recursion-fib-tree、recursion-hanoi-phases
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  const CODE = {
    fib: [
      "int fib(int n) {",
      "  if (n <= 1) return n;                          /* fib(0) = 0, fib(1) = 1 */",
      "  return fib(n - 1) + fib(n - 2);                /* 兩個遞迴呼叫：先算完 fib(n-1) 才算 fib(n-2) */",
      "}",
    ],
    hanoi: [
      "void hanoi(int n, char from, char via, char to) {",
      "  if (n == 1) {                                  /* base case：只剩一個盤子，直接搬 */",
      "    printf(\"%c->%c \", from, to);",
      "    return;",
      "  }",
      "  hanoi(n - 1, from, to, via);                   /* ① 上面 n-1 個先搬到 via */",
      "  printf(\"%c->%c \", from, to);                   /* ② 最大的盤子搬到 to */",
      "  hanoi(n - 1, via, from, to);                   /* ③ n-1 個從 via 搬到 to */",
      "}",
    ],
    prePost: [
      "void prePost(int n) {",
      "  if (n == 0) return;",
      "  printf(\"%d \", n);                              /* 呼叫前印 */",
      "  prePost(n - 1);",
      "  printf(\"%d \", n);                              /* 呼叫後印 */",
      "}",
    ],
    ack: [
      "int ack(int m, int n) {",
      "  if (m == 0) return n + 1;",
      "  if (n == 0) return ack(m - 1, 1);",
      "  return ack(m - 1, ack(m, n - 1));              /* 先算內層 ack(m, n-1)，結果當外層的參數 */",
      "}",
    ],
    twice: [
      "void twice(int n) {",
      "  if (n <= 0) return;",
      "  twice(n - 1);",
      "  printf(\"%d \", n);                              /* 第一個呼叫整個做完才印 */",
      "  twice(n - 2);",
      "}",
    ],
  };

  const lnOf = (key) => (s) => CODE[key].findIndex((l) => l.includes(s)) + 1;
  const LN = {
    fib: { base: lnOf("fib")("if (n <= 1)"), call: lnOf("fib")("return fib(n - 1)") },
    hanoi: { base: lnOf("hanoi")("if (n == 1)"), basePrint: lnOf("hanoi")("printf"), baseRet: lnOf("hanoi")("return;"), c1: lnOf("hanoi")("/* ①"), mid: lnOf("hanoi")("/* ②"), c3: lnOf("hanoi")("/* ③") },
    prePost: { base: lnOf("prePost")("if (n == 0)"), pre: lnOf("prePost")("/* 呼叫前印 */"), call: lnOf("prePost")("prePost(n - 1);"), post: lnOf("prePost")("/* 呼叫後印 */") },
    ack: { m0: lnOf("ack")("if (m == 0)"), n0: lnOf("ack")("if (n == 0)"), rec: lnOf("ack")("return ack(m - 1, ack(") },
    twice: { base: lnOf("twice")("if (n <= 0)"), c1: lnOf("twice")("twice(n - 1);"), pr: lnOf("twice")("printf"), c2: lnOf("twice")("twice(n - 2);") },
  };

  // ---------- 事件記錄器：先把整個遞迴跑一遍，記下 call / print / ar / ret ----------
  function makeRec() {
    const ev = [];
    let nid = 0;
    return {
      ev,
      call(parent, site, label, ar, sub, body) {
        const id = nid++;
        ev.push({ t: "call", id, parent, site, label, ar, sub });
        return body(id);
      },
      ar(id, text) { ev.push({ t: "ar", id, text }); },
      print(id, text, line, cap) { ev.push({ t: "print", id, text, line, cap }); },
      ret(id, val, line, cap, print) { ev.push({ t: "ret", id, val, line, cap, print }); return val; },
    };
  }

  const EX = {
    fib: {
      title: "fib(n)", def: "5", hint: "n（0～5）", pure: true,
      parse(s) {
        if (!/^\s*-?\d+\s*$/.test(s)) return "請輸入一個整數 n，例如 5。";
        const n = +s;
        if (n < 0) return "fib 的 n 不能是負數。";
        if (n > 5) return `fib(${n}) 要呼叫 ${2 * fibv(n + 1) - 1} 次，畫面放不下；請輸入 0～5（fib(5) 已經要 15 次）。`;
        return [n];
      },
      run(E, [n]) {
        let res;
        (function f(n, parent, site) {
          return E.call(parent, site, `f(${n})`, `fib(n=${n})`, "", (id) => {
            if (n <= 1) return E.ret(id, n, LN.fib.base, `n = ${n} ≤ 1 是 base case，不再呼叫，直接回傳 ${n}`);
            E.ar(id, `fib(n=${n}) ? + ?`);
            const a = f(n - 1, id, LN.fib.call);
            E.ar(id, `fib(n=${n}) ${a} + ?`);
            const b = f(n - 2, id, LN.fib.call);
            return E.ret(id, a + b, LN.fib.call, `fib(${n - 1}) + fib(${n - 2}) = ${a} + ${b} = ${a + b}`);
          });
        })(n, null, 1);
        res = fibv(n);
        return `fib(${n}) = ${res}`;
      },
    },
    hanoi: {
      title: "hanoi(n, A, B, C)", def: "3", hint: "盤數 n（1～4）",
      parse(s) {
        if (!/^\s*-?\d+\s*$/.test(s)) return "請輸入盤子數 n，例如 3。";
        const n = +s;
        if (n < 1) return "至少要有 1 個盤子。";
        if (n > 4) return `n = ${n} 要搬 ${2 ** n - 1} 次，畫面放不下；請輸入 1～4。`;
        return [n];
      },
      run(E, [n]) {
        (function H(n, f, v, t, parent, site) {
          return E.call(parent, site, `h(${n})`, `hanoi(${n},${f},${v},${t})`, `${f}→${t}`, (id) => {
            if (n === 1) return E.ret(id, undefined, LN.hanoi.basePrint, `n = 1 是 base case：只剩一個盤子，直接從 ${f} 搬到 ${t}`, `${f}->${t}`);
            E.ar(id, `hanoi(${n},${f},${v},${t}) ①`);
            H(n - 1, f, t, v, id, LN.hanoi.c1);
            E.print(id, `${f}->${t}`, LN.hanoi.mid, `① 回來了：上面 ${n - 1} 個已經在 ${v}，現在把最大的第 ${n} 號盤從 ${f} 搬到 ${t}`);
            E.ar(id, `hanoi(${n},${f},${v},${t}) ③`);
            H(n - 1, v, f, t, id, LN.hanoi.c3);
            return E.ret(id, undefined, LN.hanoi.c3, `③ 也回來了：${n} 個盤子都疊在 ${t} 上`);
          });
        })(n, "A", "B", "C", null, 1);
        return `共搬 ${2 ** n - 1} 次 = 2^${n} − 1`;
      },
    },
    prePost: {
      title: "prePost(n)", def: "3", hint: "n（0～6）",
      parse(s) {
        if (!/^\s*-?\d+\s*$/.test(s)) return "請輸入一個整數 n，例如 3。";
        const n = +s;
        if (n < 0) return "n 是負數時 n == 0 永遠不成立，會無限遞迴（stack overflow）；請輸入 0～6。";
        if (n > 6) return "請輸入 0～6，呼叫堆疊才放得下。";
        return [n];
      },
      run(E, [n]) {
        (function P(n, parent, site) {
          return E.call(parent, site, `p(${n})`, `prePost(n=${n})`, "", (id) => {
            if (n === 0) return E.ret(id, undefined, LN.prePost.base, "n = 0 是 base case，什麼都不印就 return");
            E.print(id, String(n), LN.prePost.pre, `呼叫前印：一進來就印 ${n}（往下走的路上印，所以是 ${n}, ${n - 1}, … 由大到小）`);
            P(n - 1, id, LN.prePost.call);
            E.print(id, String(n), LN.prePost.post, `呼叫後印：prePost(${n - 1}) 整個做完回來，才印 ${n}（返回的路上印，順序反過來）`);
            return E.ret(id, undefined, LN.prePost.post, `prePost(${n}) 做完了`);
          });
        })(n, null, 1);
        return "前半是呼叫前印的（由大到小），後半是呼叫後印的（由小到大）";
      },
    },
    ack: {
      title: "ack(m, n)", def: "1 2", hint: "m n，例如 2 1",
      pure: true,
      parse(s) {
        const t = s.trim().split(/[\s,]+/);
        if (t.length !== 2 || !t.every((x) => /^-?\d+$/.test(x))) return "請輸入兩個整數 m n，用空白隔開，例如 1 2。";
        const [m, n] = t.map(Number);
        if (m < 0 || n < 0) return "Ackermann 函數只定義在非負整數。";
        const c = ackCount(m, n, 40);
        if (c.calls > 15 || c.depth > 7) return `ack(${m}, ${n}) 要呼叫${c.calls > 40 ? "超過 40" : " " + c.calls} 次、深度${c.depth > 40 ? "超過 40" : " " + c.depth}，畫面放不下；試試 1 2、2 1、3 0（呼叫 ≤ 15 次）。`;
        return [m, n];
      },
      run(E, [m, n]) {
        let res;
        res = (function A(m, n, parent, site) {
          return E.call(parent, site, `A(${m},${n})`, `ack(m=${m},n=${n})`, "", (id) => {
            if (m === 0) return E.ret(id, n + 1, LN.ack.m0, `m = 0 是 base case，直接回傳 n + 1 = ${n + 1}`);
            if (n === 0) {
              E.ar(id, `ack(${m},0) → A(${m - 1},1)`);
              const v = A(m - 1, 1, id, LN.ack.n0);
              return E.ret(id, v, LN.ack.n0, `n = 0：結果就是 ack(${m - 1}, 1) = ${v}`);
            }
            E.ar(id, `ack(${m},${n}) 等內層`);
            const inner = A(m, n - 1, id, LN.ack.rec);
            E.ar(id, `ack(${m},${n}) → A(${m - 1},${inner})`);
            const v = A(m - 1, inner, id, LN.ack.rec);
            return E.ret(id, v, LN.ack.rec, `內層 ack(${m}, ${n - 1}) = ${inner}，外層 ack(${m - 1}, ${inner}) = ${v}`);
          });
        })(m, n, null, 1);
        return `ack(${m}, ${n}) = ${res}`;
      },
    },
    twice: {
      title: "twice(n)", def: "3", hint: "n（≤ 4）",
      parse(s) {
        if (!/^\s*-?\d+\s*$/.test(s)) return "請輸入一個整數 n，例如 3。";
        const n = +s;
        if (n < -1) return "請輸入 −1～4（n ≤ 0 都直接 return）。";
        if (n > 4) return `twice(${n}) 要呼叫 ${twiceCalls(n)} 次，畫面放不下；請輸入 −1～4。`;
        return [n];
      },
      run(E, [n]) {
        (function T(n, parent, site) {
          return E.call(parent, site, `t(${n})`, `twice(n=${n})`, "", (id) => {
            if (n <= 0) return E.ret(id, undefined, LN.twice.base, `n = ${n} ≤ 0 是 base case，直接 return`);
            E.ar(id, `twice(n=${n}) 第1個`);
            T(n - 1, id, LN.twice.c1);
            E.print(id, String(n), LN.twice.pr, `第一個呼叫 twice(${n - 1}) 整個做完了，才輪到印 ${n}`);
            E.ar(id, `twice(n=${n}) 第2個`);
            T(n - 2, id, LN.twice.c2);
            return E.ret(id, undefined, LN.twice.c2, `第二個呼叫 twice(${n - 2}) 也做完了`);
          });
        })(n, null, 1);
        return "印的位置在兩個呼叫中間，等於遞迴樹的「中序」";
      },
    },
  };
  function fibv(n) { let a = 0, b = 1; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; return a; }
  function twiceCalls(n) { return n <= 0 ? 1 : 1 + twiceCalls(n - 1) + twiceCalls(n - 2); }
  function ackCount(m, n, cap) {   // 先數呼叫次數與深度，超過 cap 就停
    let calls = 0, maxD = 0;
    try {
      (function A(m, n, d) {
        calls++; if (d > maxD) maxD = d;
        if (calls > cap || d > cap) throw new Error("too big");
        if (m === 0) return n + 1;
        if (n === 0) return A(m - 1, 1, d + 1);
        return A(m - 1, A(m, n - 1, d + 1), d + 1);
      })(m, n, 1);
    } catch (e) { return { calls: cap + 1, depth: cap + 1 }; }
    return { calls, depth: maxD };
  }

  // ---------- 版面 ----------
  const W = 860, H = 440;
  const TX0 = 16, TW = 600, TY0 = 62, TY1 = 340;       // 遞迴樹區
  const SX = 744, SW = 208, SY0 = 356, SGAP = 36;       // 呼叫堆疊區（box 中心 x、底部 main 的 y）

  function layout(ev) {
    const kids = {}, par = {}, lab = {};
    let rootId = null;
    ev.forEach((e) => {
      if (e.t !== "call") return;
      kids[e.id] = []; par[e.id] = e.parent; lab[e.id] = e.label;
      if (e.parent === null) rootId = e.id; else kids[e.parent].push(e.id);
    });
    const ux = {}, dep = {};
    let leaf = 0, maxDep = 0;
    (function go(id, d) {
      dep[id] = d; if (d > maxDep) maxDep = d;
      if (!kids[id].length) { ux[id] = leaf++; return; }
      kids[id].forEach((k) => go(k, d + 1));
      const ks = kids[id];
      ux[id] = (ux[ks[0]] + ux[ks[ks.length - 1]]) / 2;
    })(rootId, 0);
    const retv = {};
    ev.forEach((e) => { if (e.t === "ret" && e.val !== undefined) retv[e.id] = "=" + e.val; });
    const maxLab = Math.max(...Object.keys(lab).map((id) => lab[id].length + (retv[id] || "").length));   // 回傳後標籤會變成 f(3)=2
    const bw = maxLab * 9 + 14;
    const sp = Math.min(Math.max(84, bw + 8), TW / Math.max(leaf, 1));
    const x0 = TX0 + (TW - sp * leaf) / 2;
    const gap = maxDep ? Math.min(58, (TY1 - TY0) / maxDep) : 0;
    const pos = {};
    for (const id in ux) pos[id] = { x: x0 + (ux[id] + 0.5) * sp, y: TY0 + dep[id] * gap };
    return { pos, par, bw: Math.min(bw, sp - 4), fits: bw <= sp - 4, maxDep };
  }

  register("recursion-trace", function (root) {
    const player = new Player(root, {
      title: "Recursion 遞迴樹與呼叫堆疊",
      width: W, height: H, code: CODE.fib, wide: true,
      legend: [["compare", "正在執行（堆疊頂端）"], ["active", "在堆疊裡等子呼叫回來"], ["found", "已經 return"]],
    });

    let cur = "fib";

    function build(key, args) {
      const ex = EX[key];
      const E = makeRec();
      const summary = ex.run(E, args);
      const { pos, par, bw, fits } = layout(E.ev);
      root.dataset.fits = fits;
      const node = {};            // id -> {label, state, sub}
      const stack = [];           // [{id, ar}]
      const out = [];
      let calls = 0, maxD = 0;
      const doneLabels = {};      // 已經 return 過的呼叫（看重複計算）
      const r = new Recorder();

      const frame = (caption, line) => {
        const nodes = [], edges = [], labels = [];
        for (const id in node) {
          const n = node[id], p = pos[id];
          nodes.push({ id: "t" + id, label: n.label, x: p.x, y: p.y, shape: "box", w: bw, h: 26, state: n.state, sub: n.sub });
          if (par[id] !== null) edges.push({ from: "t" + par[id], to: "t" + id, state: n.state === "found" ? "default" : "active" });
        }
        nodes.push({ id: "main", label: "main()", x: SX, y: SY0, shape: "box", w: SW, h: 30, state: stack.length ? "default" : "compare" });
        stack.forEach((s, i) => nodes.push({ id: "s" + s.id, label: s.ar, x: SX, y: SY0 - (i + 1) * SGAP, shape: "box", w: SW, h: 30, state: i === stack.length - 1 ? "compare" : "active" }));
        labels.push({ id: "ttl", x: TX0 + 4, y: 24, text: "遞迴樹（每個方塊是一次呼叫）", cls: "title", anchor: "start" });
        labels.push({ id: "stl", x: SX, y: 24, text: "呼叫堆疊（頂端在上）", cls: "title", anchor: "middle" });
        const txt = out.join(" ");
        labels.push({ id: "out", x: TX0 + 4, y: 388, text: "輸出：" + (txt || "（還沒有）"), cls: "strong", anchor: "start" });
        labels.push({ id: "cnt", x: TX0 + 4, y: 420, text: `呼叫次數 ${calls}　目前深度 ${stack.length}　最大深度 ${maxD}`, anchor: "start" });
        return { nodes, edges, labels, caption, line };
      };

      r.push(frame(`準備呼叫 <code>${esc(ex.title.replace(/\(.*\)/, "(" + args.join(", ") + ")"))}</code>。只有 main() 在呼叫堆疊上。`, 1));
      E.ev.forEach((e) => {
        if (e.t === "call") {
          calls++;
          const pid = e.parent;
          if (stack.length) node[stack[stack.length - 1].id].state = "active";
          node[e.id] = { label: e.label, base: e.label, state: "compare", sub: e.sub };
          stack.push({ id: e.id, ar: e.ar });
          if (stack.length > maxD) maxD = stack.length;
          const who = pid === null ? "main()" : node[pid].base;
          let cap = `${esc(who)} 呼叫 <b>${esc(e.label)}</b>：push 一筆新的 activation record（參數、返回位置），${pid === null ? "" : esc(who) + " 停在這一行等它回來；"}深度變成 ${stack.length}。`;
          if (ex.pure && doneLabels[e.label]) cap += ` <b>${esc(e.label)} 之前已經算過 ${doneLabels[e.label]} 次</b>，又從頭重算一次——這就是重複計算。`;
          r.push(frame(cap, e.site));
        } else if (e.t === "ar") {
          const s = stack.find((x) => x.id === e.id);
          if (s) s.ar = e.text;
        } else if (e.t === "print") {
          out.push(e.text);
          r.push(frame(`${e.cap}，輸出 <b>${esc(e.text)}</b>。`, e.line));
        } else if (e.t === "ret") {
          if (e.print) out.push(e.print);
          const n = node[e.id];
          n.state = "found";
          if (e.val !== undefined) n.label = n.label + "=" + e.val;
          doneLabels[n.base] = (doneLabels[n.base] || 0) + 1;
          stack.pop();
          const pid = stack.length ? stack[stack.length - 1].id : null;
          if (pid !== null) node[pid].state = "compare";
          const to = pid === null ? "main()" : node[pid].base;
          const val = e.val !== undefined ? `回傳 <b>${e.val}</b> 給 ${esc(to)}` : `回到 ${esc(to)}`;
          r.push(frame(`${e.cap}${e.print ? `（輸出 <b>${esc(e.print)}</b>）` : ""}。${esc(n.base)} 結束，${val}，pop 掉它的 activation record。`, e.line));
        }
      });
      r.push(frame(`完成：${esc(summary)}。總共呼叫 <b>${calls}</b> 次（遞迴樹的方塊數），最大深度 <b>${maxD}</b>（最長那條路徑，也是堆疊最高時有幾筆）。`, null));
      return r.frames;
    }

    const input = ui.input(player, { value: EX.fib.def, width: 80, placeholder: EX.fib.hint });
    const run = () => {
      const ex = EX[cur];
      const args = ex.parse(input.value);
      if (typeof args === "string") {
        input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
        player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${esc(args)}`, line: null }], { autoplay: false });
        return;
      }
      player.setCode(CODE[cur]);
      player.load(build(cur, args));
    };
    ui.button(player, "執行", run);
    const pick = (key) => () => { cur = key; input.value = EX[key].def; input.placeholder = EX[key].hint; run(); };
    ui.button(player, "Fibonacci", pick("fib"), "ghost");
    ui.button(player, "河內塔", pick("hanoi"), "ghost");
    ui.button(player, "印前印後", pick("prePost"), "ghost");
    ui.button(player, "Ackermann", pick("ack"), "ghost");
    ui.button(player, "兩次遞迴", pick("twice"), "ghost");
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });

    const demo = build("fib", [4]);
    input.value = "4";
    demo[0].caption = iconHTML("play") + " 按播放看 <code>fib(4)</code> 的示範：左邊的遞迴樹一個呼叫一個呼叫長出來，右邊的呼叫堆疊同步 push / pop。上面的按鈕可以換成河內塔、印前印後、Ackermann、兩次遞迴，或在輸入框改參數後按「執行」。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================

  // 圖 1：fact(4) 往下展開、往上回傳
  figure("recursion-fact-unwind", () => {
    const nodes = [], edges = [], labels = [];
    const rows = [["fact(4)", "4 × fact(3)", "24"], ["fact(3)", "3 × fact(2)", "6"], ["fact(2)", "2 × fact(1)", "2"], ["fact(1)", "base case", "1"]];
    rows.forEach(([f, body, v], i) => {
      const x = 90 + i * 70, y = 44 + i * 56;
      nodes.push({ id: "f" + i, label: f, x, y, shape: "box", w: 96, h: 32, state: i === 3 ? "found" : "compare" });
      labels.push({ id: "b" + i, x: x + 60, y: y + 5, text: body, anchor: "start" });
      labels.push({ id: "v" + i, x: 620, y: y + 5, text: "回傳 " + v, anchor: "end", cls: "strong" });
      if (i) edges.push({ from: "f" + (i - 1), to: "f" + i, directed: true, state: "compare" });
    });
    labels.push({ id: "d", x: 30, y: 262, text: "遞：參數一路變小，直到 base case", anchor: "start", cls: "strong" });
    labels.push({ id: "u", x: 630, y: 262, text: "歸：回傳值一路乘回去 1 → 2 → 6 → 24", anchor: "end", cls: "strong" });
    return { width: 660, height: 280, nodes, edges, labels };
  });

  // 圖 2：fact(3) 執行時呼叫堆疊的三個時刻
  figure("recursion-call-stack", () => {
    const nodes = [], labels = [];
    const cols = [
      { x: 115, title: "(a) main 呼叫 fact(3)", st: ["fact n=3 回 main"] },
      { x: 335, title: "(b) 最深：fact(1)", st: ["fact n=3 回 main", "fact n=2 回 n=3", "fact n=1 回 n=2"] },
      { x: 555, title: "(c) fact(1) 回傳 1 後", st: ["fact n=3 回 main", "fact n=2 回 n=3"] },
    ];
    const base = 236, gap = 40;
    cols.forEach((c, ci) => {
      labels.push({ id: "t" + ci, x: c.x, y: 24, text: c.title, anchor: "middle", cls: "strong" });
      nodes.push({ id: "m" + ci, label: "main()", x: c.x, y: base, shape: "box", w: 190, h: 32, state: "default" });
      c.st.forEach((s, i) => nodes.push({ id: `a${ci}-${i}`, label: s, x: c.x, y: base - (i + 1) * gap, shape: "box", w: 190, h: 32, state: i === c.st.length - 1 ? "compare" : "active" }));
    });
    labels.push({ id: "n", x: 335, y: 280, text: "每筆 activation record 有自己的 n；頂端（藍）正在執行，其他（橘）停在呼叫處等", anchor: "middle" });
    return { width: 670, height: 296, nodes, labels };
  });

  // 圖 3：fib(5) 的遞迴樹與重複計算
  figure("recursion-fib-tree", () => {
    const nodes = [], edges = [];
    let leaf = 0;
    const sp = 74, x0 = 40, y0 = 36, gy = 52;
    const color = { 3: "compare", 2: "active" };
    let id = 0;
    (function go(n, d, parent) {
      const me = id++;
      let x;
      if (n <= 1) x = x0 + (leaf++ + 0.5) * sp;
      else { const a = go(n - 1, d + 1, me), b = go(n - 2, d + 1, me); x = (a + b) / 2; }
      nodes.push({ id: "n" + me, label: `f(${n})`, x, y: y0 + d * gy, shape: "box", w: 56, h: 28, state: color[n] || "default" });
      if (parent !== null) edges.push({ from: "n" + parent, to: "n" + me });
      nodes[nodes.length - 1]._x = x;
      return x;
    })(5, 0, null);
    nodes.forEach((n) => delete n._x);
    return {
      width: 680, height: 330, nodes, edges,
      labels: [
        { id: "a", x: 20, y: 286, text: "f(3) 算 2 次（藍）、f(2) 算 3 次（橘）、f(1) 5 次、f(0) 3 次", anchor: "start", cls: "strong" },
        { id: "b", x: 20, y: 314, text: "方塊共 15 個 = 呼叫 15 次 = 2·F(6) − 1；最長路徑 5 層 = 最大深度", anchor: "start" },
      ],
    };
  });

  // 圖 4：河內塔的三個步驟（n = 3）
  figure("recursion-hanoi-phases", () => {
    const nodes = [], labels = [];
    const panels = [
      { t: "開始", pegs: [[3, 2, 1], [], []] },
      { t: "① 上面 2 個 A→B", pegs: [[3], [2, 1], []] },
      { t: "② 最大的 A→C", pegs: [[], [2, 1], [3]] },
      { t: "③ 2 個 B→C", pegs: [[], [], [3, 2, 1]] },
    ];
    const PW = 165, base = 150;
    panels.forEach((p, pi) => {
      const cx = 12 + pi * PW + PW / 2;
      ["A", "B", "C"].forEach((name, k) => {
        const x = cx - 50 + k * 50;
        nodes.push({ id: `peg${pi}${k}`, label: "", x, y: base - 40, shape: "box", w: 6, h: 88, state: "muted" });
        labels.push({ id: `pn${pi}${k}`, x, y: base + 26, text: name, anchor: "middle" });
        p.pegs[k].forEach((d, j) => nodes.push({ id: `d${pi}-${d}`, label: "", x, y: base - 8 - j * 18, shape: "box", w: 12 + d * 12, h: 14, state: d === 3 ? "compare" : "active" }));
      });
      nodes.push({ id: `floor${pi}`, label: "", x: cx, y: base + 4, shape: "box", w: 150, h: 6, state: "muted" });
      labels.push({ id: `pt${pi}`, x: cx, y: 22, text: p.t, anchor: "middle", cls: "strong" });
    });
    labels.push({ id: "f", x: 340, y: 210, text: "搬 n 個 = 搬 n−1 個 + 搬 1 個 + 再搬 n−1 個：M(n) = 2M(n−1) + 1 = 2ⁿ − 1", anchor: "middle" });
    return { width: 680, height: 228, nodes, labels };
  });
})();
