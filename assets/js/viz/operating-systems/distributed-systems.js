/* =====================================================================
   Distributed Systems（分散式系統與檔案系統）主題的視覺化
   - ds-rpc   : RPC 逾時重送。輸入每次嘗試的結果（Q 請求遺失、R 回覆遺失、O 成功），
                切換 server「不去重」與「序號去重」，看 withdraw 被執行幾次、餘額變多少
   - ds-cache : DFS 的 client 快取。輸入 A、B 兩個 client 的讀／寫／關檔序列，
                切換 write-through／delayed write 與「讀前驗證」，看誰會讀到舊資料
   - 靜態圖：ds-nos-dos、ds-naming、ds-remote-cache、ds-stateless、ds-lamport
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/distributed-systems.c 原封不動取出
  const CODE_RPC = [
    "int server_handle(int seq, int amount, int dedup) {",
    "  if (dedup) {",
    "    for (int i = 0; i < done_n; i++)",
    "      if (done_log[i].seq == seq)",
    "        return done_log[i].result;  /* 重複的請求：不再執行，回傳上次的結果 */",
    "  }",
    "  int r = withdraw(amount);         /* 真正執行（不能重做的操作） */",
    "  if (dedup && done_n < LOG_MAX) {",
    "    done_log[done_n].seq = seq;     /* 記下這個序號已經處理過 */",
    "    done_log[done_n].result = r;",
    "    done_n++;",
    "  }",
    "  return r;",
    "}",
    "",
    "int client_call(int seq, int amount, const char *pattern, int dedup) {",
    "  for (const char *p = pattern; *p; p++) {",
    "    if (*p == 'Q') continue;                    /* server 沒收到，逾時重送 */",
    "    int r = server_handle(seq, amount, dedup);  /* server 收到並處理 */",
    "    if (*p == 'R') continue;                    /* 回覆遺失，逾時重送同一個 seq */",
    "    return r;                                   /* 收到回覆（ACK）：呼叫完成 */",
    "  }",
    "  return -1;                                    /* 重送次數用完：回報失敗 */",
    "}"
  ];
  const CODE_CACHE = [
    "int dfs_read(Cache *c, Server *s, int validate) {",
    "  if (!c->valid) {                    /* 沒有快取：向 server 取 */",
    "    c->val = s->val; c->ver = s->ver;",
    "    c->valid = 1; c->dirty = 0;",
    "  } else if (validate && !c->dirty && c->ver != s->ver) {",
    "    c->val = s->val; c->ver = s->ver; /* 版本過期：重新取 */",
    "  }",
    "  return c->val;                      /* 不驗證時可能讀到舊資料 */",
    "}",
    "",
    "void dfs_write(Cache *c, Server *s, int val, int write_through) {",
    "  c->val = val; c->valid = 1;",
    "  if (write_through) {                /* 立刻寫回 server */",
    "    s->val = val; s->ver++;",
    "    c->ver = s->ver; c->dirty = 0;",
    "  } else {",
    "    c->dirty = 1;                     /* delayed write：先留在快取 */",
    "  }",
    "}",
    "",
    "void dfs_close(Cache *c, Server *s) {",
    "  if (c->valid && c->dirty) {         /* 關檔（或被逐出）時才寫回 */",
    "    s->val = c->val; s->ver++;",
    "    c->ver = s->ver; c->dirty = 0;",
    "  }",
    "}"
  ];

  const lnIn = (code) => (s) => {
    const i = code.findIndex((l) => l.includes(s));
    if (i < 0) throw new Error("找不到程式碼行：" + s);
    return i + 1;
  };
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };

  // ===================== 動畫 1：RPC 逾時重送與去重 =====================
  register("ds-rpc", function (root) {
    const player = new Player(root, {
      title: "RPC Semantics 呼叫語意",
      width: 680, height: 330, code: CODE_RPC, wide: true,
      legend: [["compare", "傳送中的訊息"], ["removed", "遺失"], ["active", "真正執行"], ["found", "完成／命中紀錄"], ["muted", "不使用"]],
    });
    const ln = lnIn(CODE_RPC);
    const L = {
      loop: ln("for (const char *p = pattern"),
      lostQ: ln("if (*p == 'Q') continue;"),
      call: ln("int r = server_handle(seq, amount, dedup);"),
      check: ln("if (done_log[i].seq == seq)"),
      dup: ln("return done_log[i].result;"),
      exec: ln("int r = withdraw(amount);"),
      rec: ln("done_log[done_n].seq = seq;"),
      lostR: ln("if (*p == 'R') continue;"),
      ok: ln("收到回覆（ACK）"),
      fail: ln("return -1;"),
    };

    function run(pattern, dedup, start, amount) {
      const r = new Recorder();
      let bal = start, execs = 0, log = null, msg = null, result = null;
      const mode = dedup ? "序號去重" : "不去重";
      function frame(caption, line, hl) {
        hl = hl || {};
        const nodes = [], edges = [], labels = [];
        labels.push({ id: "tc", x: 110, y: 20, text: "client 機器", cls: "title" });
        labels.push({ id: "ts", x: 570, y: 20, text: "server 機器", cls: "title" });
        labels.push({ id: "tm", x: 340, y: 20, text: "server：" + mode, cls: "strong" });
        nodes.push({ id: "app", label: `withdraw(${amount})`, shape: "box", w: 170, h: 40, x: 110, y: 66, state: hl.app || "default", sub: result === null ? "等待回傳…" : "" });
        nodes.push({ id: "cs", label: "client stub", shape: "box", w: 170, h: 40, x: 110, y: 160, state: hl.cs || "default" });
        nodes.push({ id: "ss", label: "server stub", shape: "box", w: 170, h: 40, x: 570, y: 160, state: hl.ss || "default" });
        nodes.push({ id: "proc", label: `餘額 ${bal}`, shape: "box", w: 170, h: 40, x: 570, y: 66, state: hl.proc || "default", sub: `withdraw 執行 ${execs} 次` });
        nodes.push({ id: "log", label: dedup ? (log ? `已處理：seq 1 → ${log}` : "已處理：（空）") : "不記錄已處理的請求", shape: "box", w: 210, h: 40, x: 570, y: 262, state: dedup ? (hl.log || "default") : "muted" });
        edges.push({ from: "app", to: "cs", state: "default" });
        edges.push({ from: "proc", to: "ss", state: "default" });
        if (dedup) edges.push({ from: "ss", to: "log", state: hl.log ? hl.log : "default" });
        if (msg) nodes.push({ id: msg.id, label: msg.label, shape: "box", w: 190, h: 32, x: msg.x, y: msg.y, state: msg.state });
        if (hl.note) labels.push({ id: "note", x: 340, y: 236, text: hl.note, cls: hl.noteCls || "" });
        labels.push({ id: "res", x: 110, y: 262, text: result === null ? "client：尚未收到回覆" : `client 收到：${result}`, cls: result === null ? "" : "strong" });
        r.push({ nodes, edges, labels, caption, line });
      }

      frame(`client 呼叫 <code>withdraw(${amount})</code>，看起來像本地函式；client stub 把程序名稱、參數 amount = ${amount} 和<b>序號 seq = 1</b> marshal 成一則訊息。餘額一開始是 ${start}。`, L.loop, { app: "compare", cs: "active" });
      let k = 0, done = false;
      for (const ch of pattern) {
        k++;
        const qid = "q" + k, pid = "p" + k;
        const tag = k === 1 ? "送出請求" : `第 ${k} 次送出（重送同一個 seq = 1）`;
        msg = { id: qid, label: `請求 seq 1（第 ${k} 次）`, x: 280, y: 126, state: "compare" };
        frame(`${tag}：client stub 把訊息交給網路，同時開始計時，逾時還沒收到回覆就重送。`, L.loop, { cs: "compare" });
        if (ch === "Q") {
          msg = { id: qid, label: "請求遺失", x: 340, y: 126, state: "removed" };
          frame(`請求在網路上<b>遺失</b>：server 根本不知道有這個呼叫，什麼都沒做。client 逾時，準備重送。`, L.lostQ, { note: "server 沒收到 → 沒有執行", noteCls: "warn" });
          msg = null;
          continue;
        }
        msg = { id: qid, label: `請求 seq 1（第 ${k} 次）`, x: 400, y: 126, state: "compare" };
        frame(`server stub 收到請求，unmarshal 出 amount = ${amount}、seq = 1，準備交給 server 處理。`, L.call, { ss: "compare" });
        if (dedup && log !== null) {
          msg = null;
          frame(`查紀錄：seq 1 <b>已經處理過</b>（結果 ${log}），這是重送的請求，<b>不再執行</b> withdraw，直接回傳上次的結果。餘額維持 ${bal}。`, L.dup, { log: "found", ss: "found" });
        } else {
          msg = null;
          bal -= amount; execs++;
          const why = dedup ? "紀錄裡沒有 seq 1，是第一次收到" : "server 不記錄處理過哪些請求，收到就做";
          if (dedup) log = bal;
          frame(`${why}，<b>真正執行</b> withdraw：餘額 ${bal + amount} − ${amount} = ${bal}（第 ${execs} 次執行）${dedup ? "，並記下「seq 1 → " + bal + "」" : ""}。${!dedup && execs > 1 ? "同一筆提款被<b>重複扣款</b>了。" : ""}`, dedup ? [L.check, L.exec, L.rec] : L.exec, { proc: execs > 1 ? "removed" : "active", log: dedup ? "new" : undefined });
        }
        const val = dedup ? log : bal;
        if (ch === "R") {
          msg = { id: pid, label: "回覆遺失", x: 340, y: 196, state: "removed" };
          frame(`server 回覆 ${val}，但回覆在網路上<b>遺失</b>。server 已經做完了，client 卻不知道，逾時後會重送<b>同一個 seq</b>。`, L.lostR, { note: "server 做了，client 不知道", noteCls: "warn" });
          msg = null;
          continue;
        }
        msg = { id: pid, label: `回覆 ${val}`, x: 280, y: 196, state: "found" };
        result = val;
        frame(`client stub 收到回覆（相當於 ACK），unmarshal 出回傳值 ${val} 交給呼叫者，這次 RPC 完成，不再重送。`, L.ok, { cs: "found", app: "found" });
        done = true;
        break;
      }
      msg = null;
      if (!done) {
        frame(`嘗試 ${k} 次都沒收到回覆，client 放棄並回報失敗（回傳 −1）。注意：server 其實${execs ? "執行過 " + execs + " 次" : "一次都沒執行"}，client 無法分辨是哪一種。`, L.fail, { app: "removed" });
      }
      let sum;
      if (!done) sum = execs === 0 ? "一次都沒執行：去重只保證「不重複」，不保證一定執行（at most once）。" : `執行了 ${execs} 次但 client 不知道成功了。`;
      else if (execs > 1) sum = `withdraw 被執行 ${execs} 次，多扣了 ${(execs - 1) * amount} 元。只靠重送、server 不去重，只能保證<b>至少一次</b>（at least once）。`;
      else if (dedup) sum = "執行剛好 1 次：server 用序號去重（at most once）＋ client 重送到收到回覆為止，合起來就是 <b>exactly once</b>。";
      else sum = "這次沒有發生重送後重複執行，所以剛好 1 次；但不去重時只要有一次回覆遺失就會重複。";
      frame(`<b>結果</b>：餘額 ${start} → ${bal}。${sum}`, null, { proc: execs > 1 ? "removed" : "found" });
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inPat = ui.input(player, { placeholder: "例如 RRO", value: "RRO", width: 90 });
    inPat.title = "每個字元是一次嘗試：Q 請求遺失、R 回覆遺失、O 都送到（最多 6 次，O 要放最後）";
    const inAmt = ui.input(player, { placeholder: "金額", value: "100", width: 64, type: "number" });
    inAmt.title = "提款金額（1～300），餘額從 1000 開始";
    let dedup = false;
    const mBtn = [
      ui.button(player, "不去重", () => { dedup = false; go(); }, "primary"),
      ui.button(player, "序號去重", () => { dedup = true; go(); }, "ghost"),
    ];
    function sync() {
      mBtn[0].classList.toggle("primary", !dedup); mBtn[0].classList.toggle("ghost", dedup);
      mBtn[1].classList.toggle("primary", dedup); mBtn[1].classList.toggle("ghost", !dedup);
    }
    function err(msg) {
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    function go(autoplay = true) {
      sync();
      const raw = inPat.value.replace(/[\s,，]+/g, "").toUpperCase();
      if (raw === "") { flash(inPat); return err("請輸入每次嘗試的結果，例如 <code>RRO</code>：Q 請求遺失、R 回覆遺失、O 請求和回覆都送到。"); }
      if (!/^[QRO]+$/.test(raw)) { flash(inPat); return err(`看不懂「${esc(inPat.value)}」：只能用 Q、R、O 三個字母，例如 <code>QRO</code>。`); }
      if (raw.length > 6) { flash(inPat); return err("最多 6 次嘗試，畫面才放得下。"); }
      if (raw.indexOf("O") >= 0 && raw.indexOf("O") !== raw.length - 1) { flash(inPat); return err("O 代表這次呼叫已經成功，後面不會再重送；請把 O 放在最後，或拿掉 O 後面的字母。"); }
      const amt = ui.int(inAmt, { min: 1, max: 300 });
      if (amt === null) return err("提款金額請輸入 1～300 的整數。");
      player.load(run(raw, dedup, 1000, amt), { autoplay });
    }
    ui.button(player, "執行", () => go());
    ui.button(player, "例：回覆掉兩次", () => { inPat.value = "RRO"; go(); }, "ghost");
    ui.button(player, "例：請求掉、回覆掉", () => { inPat.value = "QRO"; go(); }, "ghost");
    ui.button(player, "例：全部遺失", () => { inPat.value = "QQQ"; go(); }, "ghost");

    const demo = run("RRO", false, 1000, 100);
    demo[0].caption = iconHTML("play") + " 按播放看示範：提款 100 元，前兩次的<b>回覆</b>都遺失，client 重送了 3 次，server 不去重。看完再按「序號去重」比較餘額。也可以自己輸入 Q（請求遺失）、R（回覆遺失）、O（成功）組成的序列。";
    player.load(demo, { autoplay: false });
  });

  // ===================== 動畫 2：DFS client 快取 =====================
  register("ds-cache", function (root) {
    const player = new Player(root, {
      title: "DFS Client Cache 分散式檔案快取",
      width: 680, height: 330, code: CODE_CACHE, wide: true,
      legend: [["g1", "client A"], ["g2", "client B"], ["active", "和 server 通訊"], ["compare", "讀取"], ["new", "改了還沒寫回（dirty）"], ["removed", "讀到舊資料"]],
    });
    const ln = lnIn(CODE_CACHE);
    const L = {
      miss: ln("if (!c->valid)"),
      val: ln("else if (validate"),
      refetch: ln("版本過期：重新取"),
      ret: ln("不驗證時可能讀到舊資料"),
      write: ln("c->val = val; c->valid = 1;"),
      wt: ln("立刻寫回 server"),
      delay: ln("delayed write：先留在快取"),
      close: ln("關檔（或被逐出）時才寫回"),
    };
    const NAME = { A: "A", B: "B" };

    function run(ops, wt, validate) {
      const r = new Recorder();
      const S = { val: 1, ver: 1 };
      const C = { A: { valid: false, val: 0, ver: 0, dirty: false }, B: { valid: false, val: 0, ver: 0, dirty: false } };
      let latest = 1, nextVal = 2, stale = 0;
      const policy = (wt ? "write-through" : "delayed write") + "，" + (validate ? "讀前向 server 驗證版本" : "讀快取不驗證");
      function frame(caption, line, hl) {
        hl = hl || {};
        const nodes = [], edges = [], labels = [];
        labels.push({ id: "pol", x: 340, y: 18, text: policy, cls: "strong" });
        nodes.push({ id: "srv", label: `server：f = ${S.val}`, sub: `版本 ver ${S.ver}`, shape: "box", w: 200, h: 44, x: 340, y: 70, state: hl.srv || "default" });
        ["A", "B"].forEach((x, i) => {
          const c = C[x];
          const px = i === 0 ? 130 : 550;
          labels.push({ id: "t" + x, x: px, y: 190, text: "client " + x, cls: "title" });
          nodes.push({
            id: "c" + x, shape: "box", w: 200, h: 44, x: px, y: 236, tone: i === 0 ? "g1" : "g2",
            label: c.valid ? `快取：f = ${c.val}` : "快取：（空）",
            sub: c.valid ? `ver ${c.ver}${c.dirty ? "，dirty（未寫回）" : ""}` : "",
            state: hl["c" + x] || (c.dirty ? "new" : "default"),
          });
          edges.push({ from: "srv", to: "c" + x, state: hl["e" + x] || "muted", dashed: !hl["e" + x] });
        });
        if (hl.msg) labels.push({ id: "msg", x: hl.msgX, y: 150, text: hl.msg, cls: hl.msgCls || "", anchor: hl.msgX < 340 ? "end" : "start" });
        if (hl.step) labels.push({ id: "step", x: 340, y: 312, text: hl.step });
        r.push({ nodes, edges, labels, caption, line });
      }
      const mx = (x) => (x === "A" ? 222 : 458);

      frame(`一開始 server 上的檔案 f = 1（ver 1），A、B 的快取都是空的。策略：<b>${policy}</b>。`, null);
      ops.forEach((op, idx) => {
        const x = op[0], kind = op[1], c = C[x], o = x === "A" ? "B" : "A";
        const step = `操作 ${idx + 1}／${ops.length}：${x} ${kind === "r" ? "讀 f" : kind === "w" ? "寫 f" : "關檔"}`;
        const base = { step };
        if (kind === "r") {
          if (!c.valid) {
            c.valid = true; c.val = S.val; c.ver = S.ver; c.dirty = false;
            const st = c.val !== latest;
            if (st) stale++;
            frame(`${x} 讀 f：快取是空的（miss），向 server 取回 f = ${c.val}（ver ${c.ver}）放進快取。${st ? `但最新的值 ${latest} 還留在 ${o} 的快取沒寫回，${x} 拿到的是<b>舊資料</b>。` : ""}`, [L.miss, L.ret],
              Object.assign(base, { ["e" + x]: "active", ["c" + x]: st ? "removed" : "compare", msg: `取回 f = ${c.val}`, msgX: mx(x), msgCls: st ? "warn" : "" }));
          } else if (validate && !c.dirty) {
            if (c.ver !== S.ver) {
              const old = c.ver;
              c.val = S.val; c.ver = S.ver;
              frame(`${x} 讀 f：先問 server 版本，快取是 ver ${old}、server 是 ver ${S.ver}，<b>過期了</b>，重新取回 f = ${c.val}。`, [L.val, L.refetch, L.ret],
                Object.assign(base, { ["e" + x]: "active", ["c" + x]: "compare", srv: "compare", msg: `ver ${old} ≠ ver ${S.ver} → 重取`, msgX: mx(x) }));
            } else {
              const st = c.val !== latest;
              if (st) stale++;
              frame(`${x} 讀 f：問 server 版本，都是 ver ${c.ver}，快取有效，直接用快取的 f = ${c.val}（驗證要一來一回，但不用傳資料）。${st ? `可是 ${o} 改成 ${latest} 後還沒寫回（delayed write），server 也不知道，${x} 讀到的仍是<b>舊資料</b>。` : ""}`, [L.val, L.ret],
                Object.assign(base, { ["e" + x]: "compare", ["c" + x]: st ? "removed" : "compare", msg: `ver ${c.ver} = ver ${S.ver} → 用快取`, msgX: mx(x), msgCls: st ? "warn" : "" }));
            }
          } else {
            const st = c.val !== latest;
            if (st) stale++;
            const why = c.dirty ? `${x} 自己改過、還沒寫回，讀自己快取裡的新值` : (validate ? "" : "不驗證，直接讀快取");
            frame(`${x} 讀 f：${why}，得到 f = ${c.val}，完全不用經過網路。${st ? `但 server 上已經是 ${S.val}（ver ${S.ver}），${x} 讀到的是<b>舊資料</b>：不驗證就不知道別人改過。` : ""}`, L.ret,
              Object.assign(base, { ["c" + x]: st ? "removed" : "compare" }));
          }
        } else if (kind === "w") {
          const v = nextVal++;
          c.val = v; c.valid = true; latest = v;
          if (wt) {
            S.val = v; S.ver++; c.ver = S.ver; c.dirty = false;
            const oc = C[o];
            const note = oc.valid && oc.ver !== S.ver ? `${o} 的快取還是 ver ${oc.ver} 的舊值，要靠驗證才會發現。` : "";
            frame(`${x} 寫 f = ${v}：write-through，<b>立刻</b>送到 server，server 變成 f = ${v}（ver ${S.ver}）。每次寫都要等網路，但 server 永遠是最新的。${note}`, [L.write, L.wt],
              Object.assign(base, { ["e" + x]: "active", ["c" + x]: "active", srv: "active", msg: `寫回 f = ${v}`, msgX: mx(x) }));
          } else {
            c.dirty = true;
            frame(`${x} 寫 f = ${v}：delayed write，先改在自己的快取（標成 dirty），<b>不送</b>給 server。寫很快，但 server 仍是 f = ${S.val}，別人看不到這個修改。`, [L.write, L.delay],
              Object.assign(base, { ["c" + x]: "new" }));
          }
        } else {
          if (c.valid && c.dirty) {
            const prev = S.val;
            S.val = c.val; S.ver++; c.ver = S.ver; c.dirty = false;
            let note = "";
            if (latest !== c.val && prev === latest) {
              note = `注意：${o} 寫的 ${prev} 已經先寫回了，${x} 比較晚關檔，把它<b>蓋掉</b>（最後關檔的版本留下）。`;
              latest = c.val;
            } else if (latest !== c.val) {
              note = `${o} 之後寫的 ${latest} 還在 ${o} 的快取裡沒寫回，等 ${o} 關檔時會再蓋掉這個值。`;
            }
            frame(`${x} 關檔：快取是 dirty，現在才把 f = ${c.val} 寫回 server（ver ${S.ver}）。之後別人 miss 或驗證時才拿得到新值。${note}`, L.close,
              Object.assign(base, { ["e" + x]: "active", ["c" + x]: "active", srv: "active", msg: `寫回 f = ${c.val}`, msgX: mx(x) }));
          } else {
            frame(`${x} 關檔：快取${c.valid ? "沒有未寫回的修改" : "是空的"}，不用送任何東西給 server。`, L.close, base);
          }
        }
      });
      frame(`<b>結果</b>：server 上 f = ${S.val}（ver ${S.ver}）。這段過程中有 <b>${stale}</b> 次讀到舊資料。${stale ? (validate ? "驗證只看得到 server 上的版本；delayed write 的修改還沒寫回時，驗證也發現不了。" : "不驗證時，別人的修改要等快取被換掉才看得到。") : "每次讀都拿到最新的值。"}`, null, { srv: "found" });
      return r.frames;
    }

    // ---------- 控制列 ----------
    const inOps = ui.input(player, { placeholder: "例如 Ar Br Aw Br Ac Br", value: "Ar Br Aw Br Ac Br", width: 170 });
    inOps.title = "每個操作兩個字：A 或 B ＋ r（讀）、w（寫，值自動加 1）、c（關檔，寫回 dirty 的快取）；最多 10 個";
    let wt = true, validate = true;
    const pBtn = [
      ui.button(player, "write-through", () => { wt = true; go(); }, "primary"),
      ui.button(player, "delayed write", () => { wt = false; go(); }, "ghost"),
    ];
    const vBtn = [
      ui.button(player, "讀前驗證", () => { validate = true; go(); }, "primary"),
      ui.button(player, "不驗證", () => { validate = false; go(); }, "ghost"),
    ];
    function sync() {
      pBtn[0].classList.toggle("primary", wt); pBtn[0].classList.toggle("ghost", !wt);
      pBtn[1].classList.toggle("primary", !wt); pBtn[1].classList.toggle("ghost", wt);
      vBtn[0].classList.toggle("primary", validate); vBtn[0].classList.toggle("ghost", !validate);
      vBtn[1].classList.toggle("primary", !validate); vBtn[1].classList.toggle("ghost", validate);
    }
    function err(msg) {
      player.load([{ nodes: [], edges: [], labels: [], caption: `${iconHTML("alert")} ${msg}`, line: null }], { autoplay: false });
    }
    function go(autoplay = true) {
      sync();
      const toks = inOps.value.trim().split(/[\s,，]+/).filter(Boolean);
      if (!toks.length) { flash(inOps); return err("請輸入操作序列，例如 <code>Ar Br Aw Br Ac Br</code>：A／B 是哪個 client，r 讀、w 寫、c 關檔。"); }
      const bad = toks.find((t) => !/^[ABab][RWCrwc]$/.test(t));
      if (bad) { flash(inOps); return err(`看不懂「${esc(bad)}」：每個操作是 A 或 B 加上 r（讀）、w（寫）、c（關檔），例如 <code>Aw</code>。`); }
      if (toks.length > 10) { flash(inOps); return err("最多 10 個操作，一次播放才不會太長。"); }
      player.load(run(toks.map((t) => t[0].toUpperCase() + t[1].toLowerCase()), wt, validate), { autoplay });
    }
    ui.button(player, "執行", () => go());
    ui.button(player, "例：A 寫 B 讀", () => { inOps.value = "Ar Br Aw Br Ac Br"; go(); }, "ghost");
    ui.button(player, "例：兩人都寫", () => { inOps.value = "Ar Br Aw Bw Ac Bc Ar"; go(); }, "ghost");

    const demo = run(["Ar", "Br", "Aw", "Br", "Ac", "Br"], true, true);
    demo[0].caption = iconHTML("play") + " 按播放看示範：A、B 都讀 f，A 改成 2，B 再讀。預設是 write-through ＋ 讀前驗證；切到 delayed write 或「不驗證」再播一次，看 B 什麼時候讀到舊資料。也可以自己輸入 A／B ＋ r、w、c 的序列。";
    player.load(demo, { autoplay: false });
  });

  // ===================== 靜態圖 =====================
  // 圖 1：網路作業系統 vs 分散式作業系統
  figure("ds-nos-dos", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "a", x: 170, y: 20, text: "(a) Network OS：使用者自己連過去", cls: "title" });
    labels.push({ id: "b", x: 510, y: 20, text: "(b) Distributed OS：看起來只有一台", cls: "title" });
    nodes.push({ id: "u1", label: "使用者", shape: "box", w: 110, h: 36, x: 170, y: 70, state: "compare" });
    nodes.push({ id: "m1", label: "機器 A", shape: "box", w: 110, h: 40, x: 80, y: 190, state: "default" });
    nodes.push({ id: "m2", label: "機器 B", shape: "box", w: 110, h: 40, x: 260, y: 190, state: "default" });
    edges.push({ from: "u1", to: "m1", directed: true, state: "compare" });
    edges.push({ from: "u1", to: "m2", directed: true, state: "compare" });
    labels.push({ id: "a1", x: 80, y: 125, text: "ssh A", anchor: "end" });
    labels.push({ id: "a2", x: 260, y: 125, text: "ftp B：抓檔案", anchor: "start" });
    labels.push({ id: "a3", x: 170, y: 250, text: "要知道檔案在哪台、自己下指令" });
    labels.push({ id: "a4", x: 170, y: 274, text: "各台 OS 獨立，只多了網路服務" });
    nodes.push({ id: "u2", label: "使用者", shape: "box", w: 110, h: 36, x: 510, y: 70, state: "compare" });
    nodes.push({ id: "os", label: "一個系統（分散式 OS）", shape: "box", w: 260, h: 40, x: 510, y: 140, state: "active" });
    nodes.push({ id: "n1", label: "機器 A", shape: "box", w: 110, h: 40, x: 420, y: 220, state: "default" });
    nodes.push({ id: "n2", label: "機器 B", shape: "box", w: 110, h: 40, x: 600, y: 220, state: "default" });
    edges.push({ from: "u2", to: "os", directed: true, state: "compare" });
    edges.push({ from: "os", to: "n1", state: "active" });
    edges.push({ from: "os", to: "n2", state: "active" });
    labels.push({ id: "b3", x: 510, y: 274, text: "OS 決定搬資料、搬計算或搬行程" });
    return { width: 680, height: 296, nodes, edges, labels };
  });

  // 圖 2：NFS 式命名：把遠端目錄 mount 到本地
  figure("ds-naming", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "tc", x: 170, y: 20, text: "client 的目錄樹", cls: "title" });
    labels.push({ id: "ts", x: 520, y: 20, text: "server S1 的目錄樹", cls: "title" });
    const box = (id, label, x, y, state) => nodes.push({ id, label, shape: "box", w: 96, h: 34, x, y, state: state || "default" });
    box("r", "/", 170, 60);
    box("usr", "usr", 100, 130);
    box("home", "home", 240, 130);
    box("loc", "local", 100, 200, "compare");
    box("a", "a.txt", 60, 270, "visited");
    box("b", "b.txt", 160, 270, "visited");
    edges.push({ from: "r", to: "usr" }, { from: "r", to: "home" }, { from: "usr", to: "loc" });
    edges.push({ from: "loc", to: "a", state: "visited", dashed: true }, { from: "loc", to: "b", state: "visited", dashed: true });
    box("sr", "/", 520, 60);
    box("ex", "export", 520, 130);
    box("sh", "shared", 520, 200, "active");
    box("sa", "a.txt", 470, 270, "active");
    box("sb", "b.txt", 570, 270, "active");
    edges.push({ from: "sr", to: "ex" }, { from: "ex", to: "sh" }, { from: "sh", to: "sa", state: "active" }, { from: "sh", to: "sb", state: "active" });
    edges.push({ from: "sh", to: "loc", directed: true, dashed: true, state: "compare" });
    labels.push({ id: "m", x: 330, y: 180, text: "mount S1:/export/shared", cls: "strong" });
    labels.push({ id: "n1", x: 340, y: 318, text: "client 用 /usr/local/a.txt 就能存取，名稱裡看不出 S1（location transparency）" });
    labels.push({ id: "n2", x: 340, y: 342, text: "但檔案搬到 S2，就要改 mount 設定（不是 location independent）", cls: "warn" });
    return { width: 680, height: 360, nodes, edges, labels };
  });

  // 圖 3：remote service vs caching
  figure("ds-remote-cache", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "a", x: 170, y: 20, text: "(a) Remote Service", cls: "title" });
    labels.push({ id: "b", x: 510, y: 20, text: "(b) Caching", cls: "title" });
    nodes.push({ id: "s1", label: "server", shape: "box", w: 120, h: 40, x: 170, y: 66, state: "active" });
    nodes.push({ id: "c1", label: "client", shape: "box", w: 120, h: 40, x: 170, y: 220, state: "compare" });
    edges.push({ from: "c1", to: "s1", directed: true, state: "active" });
    labels.push({ id: "a1", x: 180, y: 132, text: "read 1、read 2、read 3…", anchor: "start" });
    labels.push({ id: "a2", x: 180, y: 156, text: "每次存取都送一個請求", anchor: "start" });
    labels.push({ id: "a3", x: 170, y: 270, text: "簡單、語意和本機一樣；網路流量大" });
    nodes.push({ id: "s2", label: "server", shape: "box", w: 120, h: 40, x: 510, y: 66, state: "active" });
    nodes.push({ id: "c2", label: "client", shape: "box", w: 120, h: 40, x: 450, y: 220, state: "compare" });
    nodes.push({ id: "k2", label: "快取（記憶體／磁碟）", shape: "box", w: 170, h: 40, x: 590, y: 160, state: "found" });
    edges.push({ from: "s2", to: "k2", directed: true, state: "active" });
    edges.push({ from: "k2", to: "c2", directed: true, state: "found" });
    labels.push({ id: "b1", x: 535, y: 120, text: "第一次 miss：整塊抓回", anchor: "end" });
    labels.push({ id: "b2", x: 452, y: 160, text: "之後命中", anchor: "end" });
    labels.push({ id: "b3", x: 510, y: 270, text: "快、server 負擔小；要處理 cache consistency" });
    return { width: 680, height: 290, nodes, edges, labels };
  });

  // 圖 4：server 當機重開後，stateful 與 stateless 的差別
  figure("ds-stateless", () => {
    const nodes = [], edges = [], labels = [];
    labels.push({ id: "a", x: 170, y: 20, text: "(a) Stateful server", cls: "title" });
    labels.push({ id: "b", x: 510, y: 20, text: "(b) Stateless server（NFS v3）", cls: "title" });
    nodes.push({ id: "c1", label: "read(fd = 3, 100)", shape: "box", w: 200, h: 40, x: 170, y: 70, state: "compare" });
    nodes.push({ id: "s1", label: "server（剛重開）", shape: "box", w: 200, h: 40, x: 170, y: 170, state: "default", sub: "open-file 表：空的" });
    edges.push({ from: "c1", to: "s1", directed: true, state: "removed" });
    labels.push({ id: "a1", x: 170, y: 240, text: "fd 3 是哪個檔案、讀到哪？", cls: "warn" });
    labels.push({ id: "a2", x: 170, y: 264, text: "狀態隨當機消失 → 請求失敗" , cls: "warn" });
    nodes.push({ id: "c2", label: "read(handle, offset 200, 100)", shape: "box", w: 310, h: 40, x: 510, y: 70, state: "compare" });
    nodes.push({ id: "s2", label: "server（剛重開）", shape: "box", w: 200, h: 40, x: 510, y: 170, state: "found", sub: "不需要記任何東西" });
    edges.push({ from: "c2", to: "s2", directed: true, state: "found" });
    labels.push({ id: "b1", x: 510, y: 240, text: "請求自己帶齊檔案與位置" });
    labels.push({ id: "b2", x: 510, y: 264, text: "client 重送就好，照常回應" });
    return { width: 680, height: 284, nodes, edges, labels };
  });

  // 圖 5：Lamport logical clock，三個 process 用分組色區分
  figure("ds-lamport", () => {
    const nodes = [], edges = [], labels = [];
    const rows = [["P1", 70, "g1"], ["P2", 160, "g2"], ["P3", 250, "g3"]];
    rows.forEach(([p, y, tone]) => {
      nodes.push({ id: p, label: p, shape: "box", w: 50, h: 32, x: 40, y, tone });
      nodes.push({ id: p + "e", label: "", shape: "circle", r: 3, x: 650, y, state: "muted" });
      edges.push({ from: p, to: p + "e", tone, directed: true });
    });
    const ev = (id, name, t, x, row, state, below) => {
      const [, y, tone] = rows[row];
      nodes.push({ id, label: String(t), shape: "circle", r: 17, x, y, tone, state: state || "default" });
      labels.push({ id: "n" + id, x, y: below ? y + 30 : y - 28, text: name });
    };
    ev("a", "a", 1, 120, 0); ev("b", "b 送 m1", 2, 190, 0, "compare"); ev("c", "c 收 m3", 7, 590, 0, "active");
    ev("d", "d", 1, 120, 1); ev("e", "e 收 m1", 3, 270, 1, "active", true); ev("f", "f 送 m2", 4, 350, 1, "compare"); ev("g", "g", 5, 430, 1);
    ev("h", "h", 1, 120, 2); ev("i", "i", 2, 200, 2); ev("j", "j 收 m2", 5, 430, 2, "active", true); ev("k", "k 送 m3", 6, 510, 2, "compare", true);
    edges.push({ from: "b", to: "e", directed: true, state: "compare" });
    edges.push({ from: "f", to: "j", directed: true, state: "compare" });
    edges.push({ from: "k", to: "c", directed: true, state: "compare" });
    labels.push({ id: "r1", x: 340, y: 312, text: "收訊息：max(本地時鐘, 訊息時間) + 1，例如 e = max(1, 2) + 1 = 3、c = max(2, 6) + 1 = 7" });
    labels.push({ id: "r2", x: 340, y: 336, text: "g = 5、j = 5 時間相同：兩者沒有因果關係（concurrent）", cls: "strong" });
    return { width: 680, height: 352, nodes, edges, labels };
  });
})();
