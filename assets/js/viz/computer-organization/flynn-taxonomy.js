/* =====================================================================
   Flynn's Taxonomy and Multithreading（Flynn 分類與硬體多執行緒）的視覺化
   - mt-issue-slots : issue slot 圖模擬器。輸入 2～4 個 thread 的指令流
                      （每個 cycle 能發幾條，0 = 停頓），選擇處理器寬度與
                      superscalar／fine-grained／coarse-grained／SMT，
                      逐 cycle 填發射槽，標出垂直與水平浪費，最後統計
   - 靜態圖：Flynn 四類、SIMD mask、四種做法的 issue slot 對照
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/computer-organization/flynn-taxonomy.c 的 simulate() 原封不動取出
  const CODE = [
    "int simulate(const Thread th[], int nt, int width, int mode, int switchCost,",
    "             int fixedRR, int grid[][MAXW]) {",
    "  State st[MAXT];",
    "  for (int t = 0; t < nt; t++) {",
    "    st[t].next = 0; st[t].left = th[t].k[0]; st[t].ready = 1 + th[t].gap[0];",
    "  }",
    "  int cycle = 0, cur = 0, last = nt - 1, penalty = 0, done = 0;",
    "  while (!done && cycle < MAXC) {",
    "    cycle++;",
    "    int *row = grid[cycle - 1], used = 0;",
    "    for (int s = 0; s < width; s++) row[s] = EMPTY;",
    "",
    "    if (mode == SUPERSCALAR) {                    /* 一次只有一個 thread，做完才換下一個 */",
    "      if (isDone(&st[cur], &th[cur])) {",
    "        cur++;",
    "        st[cur].ready = cycle + th[cur].gap[0];   /* 下一個 thread 現在才開始 */",
    "      }",
    "      if (st[cur].ready <= cycle) {",
    "        int k = issue(&st[cur], &th[cur], width, cycle);",
    "        while (k--) row[used++] = cur;",
    "      }",
    "    } else if (mode == FINE) {                    /* 每個 cycle 換一個 thread */",
    "      for (int i = 1; i <= nt; i++) {",
    "        int u = (last + i) % nt;",
    "        if (isDone(&st[u], &th[u])) continue;",
    "        if (!fixedRR && st[u].ready > cycle) continue;   /* 跳過正在停頓的 thread */",
    "        last = u;",
    "        if (st[u].ready <= cycle) {",
    "          int k = issue(&st[u], &th[u], width, cycle);",
    "          while (k--) row[used++] = u;",
    "        }",
    "        break;",
    "      }",
    "    } else if (mode == COARSE) {                  /* 遇到長停頓才換 thread */",
    "      if (penalty > 0) {",
    "        penalty--;",
    "        for (int s = 0; s < width; s++) row[s] = SWITCH;",
    "      } else if (!isDone(&st[cur], &th[cur]) && st[cur].ready <= cycle) {",
    "        int k = issue(&st[cur], &th[cur], width, cycle);",
    "        while (k--) row[used++] = cur;",
    "      } else if (isDone(&st[cur], &th[cur]) || st[cur].ready - cycle > switchCost) {",
    "        for (int i = 1; i < nt; i++) {            /* 找切過去後就能發的 thread */",
    "          int u = (cur + i) % nt;",
    "          if (isDone(&st[u], &th[u]) || st[u].ready > cycle + switchCost) continue;",
    "          cur = u;",
    "          if (switchCost == 0) {",
    "            int k = issue(&st[u], &th[u], width, cycle);",
    "            while (k--) row[used++] = u;",
    "          } else {",
    "            penalty = switchCost - 1;             /* 清空管線：這個 cycle 起共 switchCost 個 cycle */",
    "            for (int s = 0; s < width; s++) row[s] = SWITCH;",
    "          }",
    "          break;",
    "        }",
    "      }",
    "    } else {                                      /* SMT：同一個 cycle 多個 thread 一起發 */",
    "      int start = (cycle - 1) % nt;               /* 優先順序每個 cycle 輪換，比較公平 */",
    "      for (int i = 0; i < nt && used < width; i++) {",
    "        int u = (start + i) % nt;",
    "        if (isDone(&st[u], &th[u]) || st[u].ready > cycle) continue;",
    "        int k = issue(&st[u], &th[u], width - used, cycle);",
    "        while (k--) row[used++] = u;",
    "      }",
    "    }",
    "",
    "    done = 1;",
    "    for (int t = 0; t < nt; t++)",
    "      if (!isDone(&st[t], &th[t])) done = 0;",
    "  }",
    "  return cycle;",
    "}"
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const L = {
    init: [ln("st[t].next = 0; st[t].left")],
    cycle: [ln("cycle++;")],
    ssDone: [ln("if (isDone(&st[cur], &th[cur])) {"), ln("cur++;"), ln("st[cur].ready = cycle + th[cur].gap[0];")],
    ssIssue: [ln("if (st[cur].ready <= cycle) {"), ln("int k = issue(&st[cur], &th[cur], width, cycle);")],
    ssStall: [ln("if (st[cur].ready <= cycle) {")],
    fnSkip: [ln("if (!fixedRR && st[u].ready > cycle) continue;")],
    fnIssue: [ln("last = u;"), ln("if (st[u].ready <= cycle) {"), ln("int k = issue(&st[u], &th[u], width, cycle);")],
    fnFixedStall: [ln("last = u;"), ln("if (st[u].ready <= cycle) {")],
    fnNone: [ln("int u = (last + i) % nt;"), ln("if (!fixedRR && st[u].ready > cycle) continue;")],
    cgPenalty: [ln("if (penalty > 0) {"), ln("penalty--;")],
    cgIssue: [ln("} else if (!isDone(&st[cur], &th[cur]) && st[cur].ready <= cycle) {")],
    cgWait: [ln("} else if (isDone(&st[cur], &th[cur]) || st[cur].ready - cycle > switchCost) {")],
    cgSwitch: [ln("cur = u;"), ln("penalty = switchCost - 1;")],
    cgSwitch0: [ln("cur = u;"), ln("if (switchCost == 0) {")],
    cgNoCand: [ln("if (isDone(&st[u], &th[u]) || st[u].ready > cycle + switchCost) continue;")],
    smt: [ln("int start = (cycle - 1) % nt;"), ln("int k = issue(&st[u], &th[u], width - used, cycle);")],
    done: [ln("return cycle;")],
  };

  const MODES = ["superscalar", "fine", "coarse", "smt"];
  const MODE_NAME = { superscalar: "Superscalar（單執行緒）", fine: "Fine-grained", coarse: "Coarse-grained", smt: "SMT" };
  const TTONE = ["g1", "g2", "g3", "g4"];   // 每個 thread 一種分組色（CLAUDE.md 9.4），不借用狀態色
  const TN = (t) => "ABCD"[t];
  const MAXC = 64, MAXSHOW = 40, MAXG = 12;
  const EMPTY = -1, SWITCH = -2;

  // ---------- 解析指令流（和 C 的 parseStream() 相同：0 累積成下一組前的停頓，結尾的 0 忽略） ----------
  function parseStream(s, width) {
    const tok = s.trim().split(/[\s,]+/).filter(Boolean);
    if (!tok.length) return { err: "沒有輸入任何數字" };
    if (tok.length > MAXG) return { err: `每個 thread 最多 ${MAXG} 個數字（目前 ${tok.length} 個）` };
    const raw = [];
    for (const x of tok) {
      if (!/^\d+$/.test(x)) return { err: `「${esc(x)}」不是非負整數；每個數字代表這個 cycle 能發幾條，0 代表停頓` };
      const v = Number(x);
      if (v > width) return { err: `「${v}」超過處理器寬度 ${width}：單一 thread 一個 cycle 最多只能發 ${width} 條` };
      raw.push(v);
    }
    const k = [], gap = [], owner = [];   // owner[i]：第 i 個數字屬於哪一組（0 則是那一組前面的停頓）
    let g = 0, trail = 0;
    raw.forEach((v) => {
      owner.push(k.length);
      if (v === 0) { g++; return; }
      k.push(v); gap.push(g); g = 0;
    });
    trail = g;
    if (!k.length) return { err: "全部都是 0，沒有任何指令可以發" };
    return { raw, k, gap, owner, trail };
  }

  // ---------- 模擬（和 C 的 simulate() 相同），另外記下每個 cycle 的理由 ----------
  function simulate(th, width, mode, S, fixedRR) {
    const nt = th.length;
    const st = th.map((t) => ({ next: 0, left: t.k[0], ready: 1 + t.gap[0], prev: 0, groupDone: [], started: mode !== "superscalar" }));
    if (mode === "superscalar") st[0].started = true;
    const issue = (t, room, cycle) => {
      const s = st[t], k = Math.min(s.left, room);
      s.left -= k;
      if (s.left === 0) {
        s.groupDone[s.next] = cycle;
        s.next++;
        if (s.next < th[t].k.length) { s.left = th[t].k[s.next]; s.ready = cycle + 1 + th[t].gap[s.next]; }
      }
      return k;
    };
    const done = (t) => st[t].next >= th[t].k.length;
    const rows = [], why = [], lines = [], snaps = [];
    let cycle = 0, cur = 0, last = nt - 1, penalty = 0, all = false;
    while (!all && cycle < MAXC) {
      cycle++;
      const row = new Array(width).fill(EMPTY);
      let used = 0, msg = "", line = L.cycle;
      const put = (t, k) => { for (let i = 0; i < k; i++) row[used++] = t; };
      if (mode === "superscalar") {
        let pre = "";
        if (done(cur)) {
          cur++;
          st[cur].ready = cycle + th[cur].gap[0];
          st[cur].started = true; st[cur].prev = cycle - 1;
          pre = `${TN(cur - 1)} 做完了，換 ${TN(cur)} 從頭開始（沒有硬體多執行緒，一次只能跑一個 thread）。`;
        }
        if (st[cur].ready <= cycle) {
          const k = issue(cur, width, cycle);
          put(cur, k);
          msg = pre + `${TN(cur)} 的下一組 ${k} 條已經可以發 → 發 ${k} 條` + (k < width ? `，剩 ${width - k} 個槽沒人能用（水平浪費）` : "，剛好填滿");
          line = pre ? L.ssDone.concat(L.ssIssue) : L.ssIssue;
        } else {
          msg = pre + `${TN(cur)} 正在停頓，要到 cycle ${st[cur].ready} 才能再發；其他 thread 不在核心上，整個 cycle ${width} 個槽全空（垂直浪費）`;
          line = pre ? L.ssDone : L.ssStall;
        }
      } else if (mode === "fine") {
        const skipped = [];
        let chosen = -1;
        for (let i = 1; i <= nt; i++) {
          const u = (last + i) % nt;
          if (done(u)) continue;
          if (!fixedRR && st[u].ready > cycle) { skipped.push(u); continue; }
          chosen = u; last = u;
          if (st[u].ready <= cycle) {
            const k = issue(u, width, cycle);
            put(u, k);
            msg = (skipped.length ? skipped.map((x) => `${TN(x)} 停頓到 cycle ${st[x].ready}，跳過；`).join("") : "") +
              `輪到 ${TN(u)}，它可以發 ${k} 條` + (k < width ? `，剩 ${width - k} 個槽浪費（一個 cycle 只能給一個 thread → 水平浪費）` : "，剛好填滿");
            line = skipped.length ? L.fnSkip.concat(L.fnIssue) : L.fnIssue;
          } else {
            msg = `固定輪流：這個 cycle 輪到 ${TN(u)}，但它停頓到 cycle ${st[u].ready}；固定輪流不跳過，整個 cycle 浪費（垂直浪費 ${width} 槽）`;
            line = L.fnFixedStall;
          }
          break;
        }
        if (chosen < 0) {
          msg = skipped.map((x) => `${TN(x)} 停頓到 cycle ${st[x].ready}`).join("、") + `：所有 thread 都在停頓，沒人能發 → 垂直浪費 ${width} 槽`;
          line = L.fnNone;
        }
      } else if (mode === "coarse") {
        if (penalty > 0) {
          penalty--;
          row.fill(SWITCH);
          msg = `切換到 ${TN(cur)} 還在清空、重填管線，這個 cycle 什麼都不能發（切換成本的一部分）`;
          line = L.cgPenalty;
        } else if (!done(cur) && st[cur].ready <= cycle) {
          const k = issue(cur, width, cycle);
          put(cur, k);
          msg = `目前的 thread 是 ${TN(cur)}，它沒有停頓 → 繼續發 ${k} 條` + (k < width ? `，剩 ${width - k} 個槽水平浪費` : "");
          line = L.cgIssue;
        } else {
          const wait = done(cur) ? 0 : st[cur].ready - cycle;
          if (done(cur) || wait > S) {
            let cand = -1;
            const notReady = [];
            for (let i = 1; i < nt; i++) {
              const u = (cur + i) % nt;
              if (done(u)) continue;
              if (st[u].ready > cycle + S) { notReady.push(u); continue; }
              cand = u; break;
            }
            const head = done(cur) ? `${TN(cur)} 做完了` : `${TN(cur)} 碰到長停頓，還要等 ${wait} 個 cycle > 切換成本 ${S}`;
            if (cand >= 0) {
              const from = cur;
              cur = cand;
              if (S === 0) {
                const k = issue(cand, width, cycle);
                put(cand, k);
                msg = `${head} → 切到 ${TN(cand)}，切換成本 0，這個 cycle 就發 ${TN(cand)} 的 ${k} 條`;
                line = L.cgWait.concat(L.cgSwitch0);
              } else {
                penalty = S - 1;
                row.fill(SWITCH);
                msg = `${head} → 切到 ${TN(cand)}；要清空 ${TN(from)} 留在管線裡的指令、重新填入 ${TN(cand)} 的，從這個 cycle 起 ${S} 個 cycle 不能發`;
                line = L.cgWait.concat(L.cgSwitch);
              }
            } else {
              msg = `${head}，但其他 thread ` + (notReady.length ? notReady.map((x) => `${TN(x)} 要到 cycle ${st[x].ready}`).join("、") + "，切過去也還不能發" : "都做完了") + ` → 不切換，原地等（垂直浪費 ${width} 槽）`;
              line = L.cgNoCand;
            }
          } else {
            msg = `${TN(cur)} 停頓，只要再等 ${wait} 個 cycle ≤ 切換成本 ${S}：切過去不划算 → 不切換，原地等（垂直浪費 ${width} 槽）`;
            line = L.cgWait;
          }
        }
      } else {
        const start = (cycle - 1) % nt;
        const parts = [];
        for (let i = 0; i < nt; i++) {
          const u = (start + i) % nt;
          if (done(u)) continue;
          if (used >= width) { parts.push(`${TN(u)} 沒有槽了`); continue; }
          if (st[u].ready > cycle) { parts.push(`${TN(u)} 停頓`); continue; }
          const want = st[u].left;
          const k = issue(u, width - used, cycle);
          put(u, k);
          parts.push(`${TN(u)} 發 ${k}` + (k < want ? `（${want - k} 條放不下，下個 cycle 再發）` : ""));
        }
        const order = [];
        for (let i = 0; i < nt; i++) order.push(TN((start + i) % nt));
        msg = `優先順序 ${order.join("→")}（每個 cycle 輪換）：${parts.join("，")}` +
          (used === 0 ? ` → 所有 thread 都停頓，垂直浪費 ${width} 槽` : used < width ? ` → 剩 ${width - used} 槽水平浪費` : " → 全部填滿");
        line = L.smt;
      }
      rows.push(row); why.push(msg); lines.push(line);
      snaps.push(st.map((s) => ({ next: s.next, left: s.left, ready: s.ready, started: s.started, prev: s.prev, groupDone: s.groupDone.slice() })));
      all = th.every((_, t) => done(t));
    }
    return { rows, why, lines, snaps, cycles: cycle, over: !all };
  }

  function stats(rows, width) {
    let used = 0, vert = 0, horiz = 0;
    rows.forEach((r) => {
      const u = r.filter((x) => x >= 0).length;
      used += u;
      if (u === 0) vert += width; else horiz += width - u;
    });
    return { used, vert, horiz, cycles: rows.length, util: rows.length ? used / (rows.length * width) : 0, ipc: rows.length ? used / rows.length : 0 };
  }

  // ---------- 畫格子：一個 cycle 一列、一個槽一欄（時間往下） ----------
  function gridGeom(width, total) {
    const cw = width <= 4 ? 30 : width <= 6 ? 26 : 22;
    const blockW = 44 + width * cw + 76;
    const maxBlocks = Math.max(1, Math.floor(880 / blockW));
    const nb = Math.min(maxBlocks, Math.max(1, Math.ceil(total / 12)));
    const rowsPer = Math.ceil(total / nb);
    return { cw, blockW, nb, rowsPer };
  }

  function drawGrid(out, rows, width, upto, geo, x0, y0, opt = {}) {
    const { cw, blockW, rowsPer } = geo;
    const RH = opt.rh || 26;
    for (let b = 0; b * rowsPer < rows.length; b++) {
      const bx = x0 + b * blockW;
      for (let s = 0; s < width; s++)
        out.labels.push({ id: `${opt.p || ""}sh${b}-${s}`, x: bx + 44 + s * cw + cw / 2, y: y0 - 16, text: String(s + 1), cls: "", anchor: "middle" });
      if (!opt.noHead) out.labels.push({ id: `${opt.p || ""}chd${b}`, x: bx + 30, y: y0 - 16, text: "cycle", cls: "", anchor: "end" });
    }
    rows.forEach((r, c) => {
      if (c >= upto) return;
      const b = Math.floor(c / rowsPer), rr = c % rowsPer;
      const bx = x0 + b * blockW, y = y0 + rr * RH + RH / 2 - 4;
      const u = r.filter((x) => x >= 0).length, sw = r[0] === SWITCH;
      out.labels.push({ id: `${opt.p || ""}cl${c}`, x: bx + 30, y, text: String(c + 1), cls: c === upto - 1 && opt.cur ? "warn" : "", anchor: "end" });
      r.forEach((t, s) => {
        let st, label = "", tone;
        if (t >= 0) { st = "default"; tone = TTONE[t]; label = TN(t); }
        else if (sw) st = "muted";
        else if (u === 0) st = "removed";
        else st = "ghost";
        out.nodes.push({ id: `${opt.p || ""}g${c}-${s}`, shape: "box", x: bx + 44 + s * cw + cw / 2, y, w: cw - 4, h: RH - 6, label, state: st, tone });
      });
      if (!opt.noNote) {
        const note = sw ? "切換" : u === 0 ? "垂直 " + width : u < width ? "水平 " + (width - u) : "";
        if (note) out.labels.push({ id: `${opt.p || ""}nt${c}`, x: bx + 44 + width * cw + 8, y, text: note, cls: u === 0 ? "warn" : "", anchor: "start" });
      }
    });
  }

  // ---------- 動畫 ----------
  register("mt-issue-slots", function (root) {
    const player = new Player(root, {
      title: "Issue Slot 多執行緒模擬器",
      width: 760, height: 520, code: CODE, wide: true,
      legend: [["g1", "thread A"], ["g2", "thread B"], ["g3", "thread C"], ["g4", "thread D"],
        ["ghost", "水平浪費：這個 cycle 有發，但沒填滿"], ["removed", "垂直浪費：整個 cycle 都空"], ["muted", "coarse 切換 thread、清空管線"]],
    });

    const DEF = { s: "3 1 0 0 0 0 2 1 / 2 2 1 0 0 0 0 3 / 1 3 0 0 0 0 0 2", w: "4", c: "2" };
    const inS = ui.input(player, { placeholder: "每個 thread 的指令流，用 / 隔開", value: DEF.s, width: 290 });
    const inW = ui.input(player, { placeholder: "寬度", value: DEF.w, width: 52 });
    const inC = ui.input(player, { placeholder: "切換成本", value: DEF.c, width: 64 });
    inW.title = "處理器寬度（每個 cycle 有幾個 issue slot，1～8）";
    inC.title = "coarse-grained 的切換成本（cycle 數，0～4）";
    let fixedRR = false, mode = "smt";

    function read() {
      const W = ui.int(inW, { min: 1, max: 8 });
      if (W === null) return { err: "處理器寬度要是 1～8 的整數" };
      const S = ui.int(inC, { min: 0, max: 4 });
      if (S === null) return { err: "切換成本要是 0～4 的整數（coarse-grained 切換 thread 時清空管線的 cycle 數）" };
      const parts = inS.value.split("/").map((x) => x.trim());
      if (parts.length < 2 || parts.length > 4) return { err: `要 2～4 個 thread，用「/」隔開（目前 ${parts.length} 個）` };
      const th = [];
      for (let i = 0; i < parts.length; i++) {
        const p = parseStream(parts[i], W);
        if (p.err) return { err: `thread ${TN(i)}：${p.err}` };
        th.push(p);
      }
      return { W, S, th };
    }

    function build(cfg, md) {
      const { W, S, th } = cfg;
      const sim = simulate(th, W, md, S, fixedRR);
      if (sim.over || sim.cycles > MAXSHOW)
        return { err: `${MODE_NAME[md]} 要跑 ${sim.over ? "超過 " + MAXC : sim.cycles} 個 cycle，畫面放不下（最多 ${MAXSHOW} 個）；請縮短指令流或減少 thread` };
      const all = {};
      MODES.forEach((m) => {
        const r = m === md ? sim : simulate(th, W, m, S, fixedRR);
        all[m] = r.over ? null : stats(r.rows, W);
      });
      const nt = th.length;
      const maxLen = Math.max(...th.map((t) => t.raw.length));
      const geo = gridGeom(W, sim.cycles);
      const SX = 40, BW = 26;
      const panelW = SX + maxLen * (BW + 4) + 150;
      const gridTop = 58 + nt * 30 + 50;
      const tableTop = gridTop + geo.rowsPer * 26 + 24;
      const width = Math.max(680, panelW, 20 + geo.nb * geo.blockW);
      const height = tableTop + 4 * 24 + 18;
      player.resize(width, height);
      const total = sim.cycles;
      const fname = md === "fine" ? (fixedRR ? "Fine-grained（固定輪流）" : "Fine-grained（跳過停頓的 thread）") : md === "coarse" ? `Coarse-grained（切換成本 ${S}）` : MODE_NAME[md];

      function frame(upto, caption, line, final) {
        const out = { nodes: [], labels: [], edges: [] };
        out.labels.push({ id: "mode", x: 12, y: 20, text: `${fname}，${W}-issue`, cls: "title", anchor: "start" });
        out.labels.push({ id: "now", x: width - 12, y: 20, text: upto ? `cycle ${upto} / ${total}` : `共 ${total} 個 cycle`, cls: "strong", anchor: "end" });
        // 指令流面板
        const snap = upto ? sim.snaps[upto - 1] : null;
        th.forEach((t, ti) => {
          const y = 58 + ti * 30;
          out.labels.push({ id: "tn" + ti, x: 16, y, text: TN(ti), cls: "title", anchor: "middle" });
          const s = snap ? snap[ti] : null;
          t.raw.forEach((v, j) => {
            const g = t.owner[j];
            let state = "default", tone;
            if (v === 0) {
              // 停頓：照真實時間經過；superscalar 還沒輪到的 thread 不會經過
              let pass = false;
              if (s && s.started) {
                const prevDone = g === 0 ? s.prev : s.groupDone[g - 1];
                if (prevDone !== undefined) {
                  let off = 0;
                  for (let q = j - 1; q >= 0 && t.raw[q] === 0; q--) off++;
                  pass = upto >= prevDone + 1 + off;
                }
              }
              state = pass ? "muted" : "ghost";
            } else if (s) {
              if (g < s.next) state = "muted";
              else if (g === s.next && s.started) tone = TTONE[ti];
            } else if (g === 0 && (md !== "superscalar" || ti === 0)) tone = TTONE[ti];
            out.nodes.push({ id: `s${ti}-${j}`, shape: "box", x: SX + j * (BW + 4) + BW / 2, y, w: BW, h: 22, label: String(v), state, tone });
          });
          let stTxt;
          if (!s) stTxt = md === "superscalar" && ti > 0 ? "等前面的 thread 做完" : `第一組 cycle ${1 + t.gap[0]} 可發`;
          else if (s.next >= t.k.length) stTxt = `做完（cycle ${s.groupDone[t.k.length - 1]}）`;
          else if (!s.started) stTxt = "還沒開始";
          else stTxt = (s.left < t.k[s.next] ? `這組還剩 ${s.left} 條，` : "") + (s.ready <= upto + 1 ? "下個 cycle 可發" : `停頓到 cycle ${s.ready}`);
          out.labels.push({ id: "ts" + ti, x: SX + t.raw.length * (BW + 4) + 8, y, text: stTxt, cls: "", anchor: "start" });
        });
        out.labels.push({ id: "slotT", x: 12, y: gridTop - 40, text: "issue slot（時間往下，一列一個 cycle）", cls: "strong", anchor: "start" });
        drawGrid(out, sim.rows, W, upto, geo, 12, gridTop, { cur: !final });
        // 統計表
        const cols = [12, 230, 300, 370, 450, 530, 610];
        const head = ["模式", "cycles", "用掉", "垂直浪費", "水平浪費", "使用率", "IPC"];
        const show = final || upto === total;
        head.forEach((h, i) => out.labels.push({ id: "th" + i, x: cols[i], y: tableTop, text: show ? h : "", cls: "strong", anchor: i ? "middle" : "start" }));
        MODES.forEach((m, r) => {
          const a = all[m], y = tableTop + 24 * (r + 1);
          const nm = m === "fine" ? (fixedRR ? "Fine（固定輪流）" : "Fine（跳過停頓）") : m === "coarse" ? `Coarse（切換 ${S}）` : m === "smt" ? "SMT" : "Superscalar（依序跑完）";
          const cells = a ? [nm, a.cycles, a.used, a.vert, a.horiz, (a.util * 100).toFixed(1) + "%", a.ipc.toFixed(2)] : [nm, "> " + MAXC, "", "", "", "", ""];
          cells.forEach((v, i) => out.labels.push({ id: `tb${r}-${i}`, x: cols[i], y, text: show ? String(v) : "", cls: m === md ? "warn" : "", anchor: i ? "middle" : "start" }));
        });
        return { nodes: out.nodes, labels: out.labels, caption, line };
      }

      const rec = new Recorder();
      const rule = {
        superscalar: "沒有硬體多執行緒：一次只跑一個 thread，它停頓時整個 cycle 空著；跑完才換下一個（不算切換成本）。",
        fine: fixedRR ? "固定輪流：每個 cycle 換下一個 thread，不管它有沒有停頓。" : "每個 cycle 換下一個 thread，正在停頓的 thread 直接跳過。",
        coarse: `只在目前的 thread 碰到比切換成本（${S} cycle）還長的停頓、或做完時才換；換的時候要花 ${S} 個 cycle 清空管線。`,
        smt: "同一個 cycle 可以同時發好幾個 thread 的指令，只要槽還有空、thread 沒有停頓。",
      }[md];
      const trail = th.some((t) => t.trail) ? "（結尾的 0 不影響結果，已忽略）" : "";
      rec.push(frame(0, `<b>${esc(fname)}</b>：${rule}上方是每個 thread 的指令流：數字 = 那個 cycle 能發幾條，0 = 停頓一個 cycle（例如等 cache miss）。${trail}`, L.init));
      sim.rows.forEach((_, c) => rec.push(frame(c + 1, `<b>cycle ${c + 1}</b>：${esc(sim.why[c])}`, sim.lines[c])));
      const a = all[md];
      rec.push(frame(total, `<b>結果</b>：${total} 個 cycle、${W} × ${total} = ${W * total} 個槽，用掉 ${a.used} 個（使用率 ${(a.util * 100).toFixed(1)}%，IPC = ${a.used} ÷ ${total} = ${a.ipc.toFixed(2)}）；垂直浪費 ${a.vert}、水平浪費 ${a.horiz}。下表是同一組輸入在四種做法下的對照。`, L.done, true));
      return { frames: rec.frames };
    }

    function err(msg) {
      player.load([{ caption: iconHTML("alert") + " " + msg, nodes: [], labels: [] }], { autoplay: false });
    }
    function go(md, autoplay = true) {
      mode = md;
      const cfg = read();
      if (cfg.err) return err(cfg.err);
      const r = build(cfg, md);
      if (r.err) return err(r.err);
      player.load(r.frames, { autoplay });
    }
    MODES.forEach((m) => ui.button(player, { superscalar: "Superscalar", fine: "Fine-grained", coarse: "Coarse-grained", smt: "SMT" }[m], () => go(m)));
    const btnF = ui.button(player, "Fine：跳過停頓", () => { fixedRR = !fixedRR; btnF.textContent = "Fine：" + (fixedRR ? "固定輪流" : "跳過停頓"); go("fine"); }, "ghost");
    const preset = (s, w, c, m) => () => { inS.value = s; inW.value = w; inC.value = c; go(m); };
    ui.button(player, "預設例子", preset(DEF.s, DEF.w, DEF.c, "smt"), "ghost");
    ui.button(player, "長停頓", preset("4 0 0 0 0 0 0 4 / 1 1 1 1 1 1", "4", "2", "coarse"), "ghost");
    ui.button(player, "短停頓", preset("2 0 2 0 2 0 2 / 2 0 2 0 2 0 2", "4", "2", "coarse"), "ghost");
    ui.button(player, "每個 cycle 只有 1 條", preset("1 1 1 1 1 1 / 1 1 1 1 1 1 / 1 1 1 1 1 1 / 1 1 1 1 1 1", "4", "1", "smt"), "ghost");

    const cfg = read();
    const demo = build(cfg, "smt").frames;
    demo[0].caption = iconHTML("play") + " 按播放看 SMT 怎麼把三個 thread 的指令塞進同一個 cycle；再按上方其他模式比較。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  // ---------- 靜態圖 1：Flynn 四類 ----------
  figure("flynn-four-classes", () => {
    const nodes = [], labels = [];
    const cx = [270, 500], cy = [92, 196];
    labels.push({ id: "dh", x: 385, y: 22, text: "資料流（data stream）", cls: "title", anchor: "middle" });
    labels.push({ id: "d1", x: cx[0], y: 46, text: "單一", cls: "strong", anchor: "middle" });
    labels.push({ id: "d2", x: cx[1], y: 46, text: "多個", cls: "strong", anchor: "middle" });
    labels.push({ id: "ih", x: 20, y: 144, text: "指令流", cls: "title", anchor: "start" });
    labels.push({ id: "i1", x: 130, y: cy[0], text: "單一", cls: "strong", anchor: "middle" });
    labels.push({ id: "i2", x: 130, y: cy[1], text: "多個", cls: "strong", anchor: "middle" });
    const box = [
      ["SISD", "傳統單核心（含管線、superscalar）", "g1", 0, 0],
      ["SIMD", "向量處理器、SSE/AVX/NEON、GPU", "g2", 1, 0],
      ["MISD", "幾乎沒有商用產品", "g3", 0, 1],
      ["MIMD", "多核心、多處理器、叢集", "g4", 1, 1],
    ];
    // 四大類是「分組」不是狀態：各用一個分組色 tone（CLAUDE.md 9.4），state 一律 default
    box.forEach(([nm, ex, tn, c, r], i) => {
      nodes.push({ id: "b" + i, shape: "box", x: cx[c], y: cy[r] - 12, w: 200, h: 40, label: nm, state: "default", tone: tn });
      labels.push({ id: "e" + i, x: cx[c], y: cy[r] + 24, text: ex, cls: "", anchor: "middle" });
    });
    return { width: 640, height: 250, nodes, labels };
  });

  // ---------- 靜態圖 2：SIMD 的 mask ----------
  figure("flynn-simd-mask", () => {
    const x = [3, -1, 0, 2, -5, 4, 1, -2], y = [1, 2, 3, 4, 5, 6, 7, 8];
    const nodes = [], labels = [];
    const X0 = 172, DX = 58;
    const rows = [["x[i]", 46], ["mask（x > 0）", 100], ["y[i] 原本", 154], ["y[i] + x[i]（每個 lane 都算）", 208], ["寫回後的 y[i]", 262]];
    rows.forEach(([t, yy], r) => labels.push({ id: "r" + r, x: 12, y: yy, text: r === 3 ? "y+x（都算）" : t, cls: "strong", anchor: "start" }));
    for (let i = 0; i < 8; i++) {
      const m = x[i] > 0, px = X0 + i * DX;
      labels.push({ id: "ln" + i, x: px, y: 16, text: "lane " + i, cls: "", anchor: "middle" });
      nodes.push({ id: "x" + i, shape: "box", x: px, y: 46, w: 46, h: 30, label: String(x[i]), state: "default" });
      nodes.push({ id: "m" + i, shape: "box", x: px, y: 100, w: 46, h: 30, label: m ? "1" : "0", state: m ? "compare" : "muted" });
      nodes.push({ id: "y" + i, shape: "box", x: px, y: 154, w: 46, h: 30, label: String(y[i]), state: "default" });
      nodes.push({ id: "s" + i, shape: "box", x: px, y: 208, w: 46, h: 30, label: String(y[i] + x[i]), state: m ? "active" : "ghost" });
      nodes.push({ id: "o" + i, shape: "box", x: px, y: 262, w: 46, h: 30, label: String(m ? y[i] + x[i] : y[i]), state: m ? "found" : "default" });
    }
    return { width: 640, height: 290, nodes, labels };
  });

  // ---------- 靜態圖 3：四種做法的 issue slot 對照（同一組輸入） ----------
  figure("flynn-mt-compare", () => {
    const th = [parseStream("2 3 0 0 1", 4), parseStream("3 1 0 0 2", 4)];
    const out = { nodes: [], labels: [] };
    const sets = [["superscalar", "Superscalar"], ["coarse", "Coarse（切換 1）"], ["fine", "Fine-grained"], ["smt", "SMT"]];
    const cw = 26, RH = 24, bw = 4 * cw + 40, gap = 40, X0 = 20, Y0 = 60;
    let maxRows = 0;
    sets.forEach(([m, nm], i) => {
      const sim = simulate(th, 4, m, 1, false);
      const a = stats(sim.rows, 4);
      maxRows = Math.max(maxRows, sim.rows.length);
      const geo = { cw, blockW: bw, rowsPer: 99 };
      const bx = X0 + i * 155;
      out.labels.push({ id: "t" + i, x: bx + 30 + 2 * cw, y: 18, text: nm, cls: "title", anchor: "middle" });
      drawGrid(out, sim.rows, 4, sim.rows.length, geo, bx - 14, Y0, { p: m, rh: RH, noNote: true, noHead: true });
      out.labels.push({ id: "c" + i, x: bx + 30 + 2 * cw, y: Y0 + 10 * RH + 8, text: `${a.cycles} cycles`, cls: "strong", anchor: "middle" });
      out.labels.push({ id: "w" + i, x: bx + 30 + 2 * cw, y: Y0 + 10 * RH + 30, text: `垂直 ${a.vert}／水平 ${a.horiz}`, cls: "", anchor: "middle" });
    });
    return { width: 640, height: Y0 + 10 * RH + 46, nodes: out.nodes, labels: out.labels };
  });
})();
