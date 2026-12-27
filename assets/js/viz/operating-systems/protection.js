/* =====================================================================
   Protection and Access Matrix（保護與存取矩陣）主題的視覺化
   - protection-matrix : 對存取矩陣下指令（存取、switch、copy、owner、control、直接設定格子），
                         逐步檢查格子判斷允許或拒絕並更新矩陣；
                         可切換成 ACL（依欄）或 capability list（依列）呈現同一個查詢
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：用 .work/extract.py 從 code/operating-systems/protection.c 原封不動取出
  /*CODE-BEGIN*/
  const CODE = {
    allowed: [
      "int allowed(int d, int o, unsigned right) {",
      "  return (A[d][o] & right) == right;    /* 格子裡有這個權利才允許 */",
      "}"
    ],
    switchDomain: [
      "int switchDomain(int *cur, int target) {",
      "  if (!allowed(*cur, NF + target, SWITCH)) return 0;   /* 要有 switch 權 */",
      "  *cur = target;                        /* 之後用 Dtarget 那一列的權利 */",
      "  return 1;",
      "}"
    ],
    copyRight: [
      "int copyRight(int from, int to, int o, unsigned r, int mode) {",
      "  if (!allowed(from, o, COPY(r))) return 0;            /* 來源格要有 r* */",
      "  if (mode == LIMITED) A[to][o] |= r;                  /* 只給 r，不能再往下傳 */",
      "  else A[to][o] |= r | COPY(r);                        /* 連 * 一起給 */",
      "  if (mode == TRANSFER) A[from][o] &= ~(r | COPY(r));  /* 轉移：來源失去這個權利 */",
      "  return 1;",
      "}"
    ],
    ownerSet: [
      "int ownerSet(int d, int o, int target, unsigned rights, int add) {",
      "  if (!allowed(d, o, OWNER)) return 0;                 /* 要是這個物件的 owner */",
      "  if (add) A[target][o] |= rights;                     /* 同一欄裡任意加權 */",
      "  else A[target][o] &= ~(rights | COPY(rights));       /* 或拿掉權利（連 * 一起） */",
      "  return 1;",
      "}"
    ],
    controlRemove: [
      "int controlRemove(int d, int target, int o, unsigned rights) {",
      "  if (!allowed(d, NF + target, CONTROL)) return 0;     /* 要對 Dtarget 有 control */",
      "  A[target][o] &= ~(rights | COPY(rights));            /* 只能拿掉 Dtarget 列的權利 */",
      "  return 1;",
      "}"
    ],
    aclCheck: [
      "int aclCheck(const Entry acl[], int n, int d, unsigned right, int *steps) {",
      "  for (int i = 0; i < n; i++) {         /* 從物件的 ACL 找這個 domain */",
      "    (*steps)++;",
      "    if (acl[i].who == d) return (acl[i].rights & right) == right;",
      "  }",
      "  return 0;                             /* 串列裡沒有這個 domain：拒絕 */",
      "}"
    ],
    capCheck: [
      "int capCheck(const Entry cl[], int n, int o, unsigned right, int *steps) {",
      "  for (int i = 0; i < n; i++) {         /* 從 domain 的 capability list 找這個物件 */",
      "    (*steps)++;",
      "    if (cl[i].who == o) return (cl[i].rights & right) == right;",
      "  }",
      "  return 0;                             /* 手上沒有這個物件的 capability：拒絕 */",
      "}"
    ]
  };
  /*CODE-END*/
  const lnIn = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  // ---------- 和 C 程式相同的權利位元 ----------
  const R = 1, W = 2, X = 4, PR = 8, OWNER = 16, SWITCH = 32, CONTROL = 64;
  const COPY = (r) => r << 8;
  const ND = 3, NF = 4, NO = NF + ND;
  const ONAME = ["F1", "F2", "F3", "P", "D1", "D2", "D3"];
  const BITS = [[OWNER, "o"], [R, "r"], [W, "w"], [X, "x"], [PR, "p"], [SWITCH, "s"], [CONTROL, "c"]];
  const RNAME = { [R]: "read", [W]: "write", [X]: "execute", [PR]: "print", [OWNER]: "owner", [SWITCH]: "switch", [CONTROL]: "control" };
  function rstr(v) {
    const out = [];
    BITS.forEach(([b, c]) => { if (v & b) out.push(c + (v & COPY(b) ? "*" : "")); });
    return out.join(" ");
  }
  const rset = (v) => (v ? "{" + rstr(v) + "}" : "空的");
  const rlong = (v) => BITS.filter(([b]) => v & b).map(([b]) => RNAME[b] + (v & COPY(b) ? "*" : "")).join("、");

  function initial() {
    const A = Array.from({ length: ND }, () => Array(NO).fill(0));
    A[0][0] = OWNER | R | COPY(R) | W; A[0][1] = R; A[0][NF + 1] = SWITCH;
    A[1][1] = R | W | COPY(W); A[1][2] = X; A[1][3] = PR; A[1][NF + 2] = SWITCH | CONTROL;
    A[2][2] = OWNER | R; A[2][3] = PR;
    return A;
  }

  register("protection-matrix", function (root) {
    const player = new Player(root, {
      title: "Access Matrix 存取矩陣",
      width: 720, height: 320, wide: true, code: CODE.allowed,
      legend: [["compare", "正在檢查"], ["found", "允許／有這個權利"], ["removed", "拒絕／被拿掉"], ["new", "剛改變"], ["active", "目前所在的 domain"]],
    });

    // ---------- 資料模型 ----------
    let A = initial(), cur = 0;          // 矩陣、目前 process 所在的 domain
    let view = "matrix";                 // matrix | acl | clist
    let copyMode = "limited";            // limited | propagate | transfer
    const VIEW_NAME = { matrix: "存取矩陣", acl: "ACL（依欄）", clist: "capability list（依列）" };

    // ---------- 版面 ----------
    const cx = (o) => 130 + o * 88, rowY = (d) => 128 + d * 50;
    const entW = (txt) => Math.max(44, txt.length * 9 + 18);
    function size() {
      if (view === "matrix") return [720, 330];
      let w = 720;
      const rows = view === "acl" ? NO : ND;
      for (let i = 0; i < rows; i++) {
        let x = 100;
        for (let j = 0; j < (view === "acl" ? ND : NO); j++) {
          const v = view === "acl" ? A[j][i] : A[i][j];
          if (v) x += entW(entTxt(view === "acl" ? j : i, view === "acl" ? i : j, v)) + 26;
        }
        w = Math.max(w, x + 20);
      }
      return [w, view === "acl" ? 404 : 330];
    }
    const entTxt = (d, o, v) => (view === "acl" ? "D" + (d + 1) : ONAME[o]) + ": " + rstr(v);

    // st：e{d}_{o} / h{d} / c{o} → state
    function frame(caption, line, st = {}, status) {
      const nodes = [], edges = [], labels = [];
      const [W0, H0] = size();
      const curTxt = status || `目前 process 在 D${cur + 1}，只能使用 D${cur + 1} 那一列的權利`;
      if (view === "matrix") {
        labels.push({ id: "g1", x: (cx(0) + cx(3)) / 2, y: 36, text: "一般物件", cls: "title" },
          { id: "g2", x: (cx(4) + cx(6)) / 2, y: 36, text: "domain 也是物件（switch、control）", cls: "title" });
        for (let o = 0; o < NO; o++) nodes.push({ id: "c" + o, label: ONAME[o], shape: "box", x: cx(o), y: 72, w: 80, h: 32, state: st["c" + o] || "default" });
        for (let d = 0; d < ND; d++) {
          nodes.push({ id: "h" + d, label: "D" + (d + 1), shape: "box", x: 46, y: rowY(d), w: 56, h: 40, state: st["h" + d] || (d === cur ? "active" : "default") });
          for (let o = 0; o < NO; o++) {
            const v = A[d][o], k = `e${d}_${o}`;
            nodes.push({ id: k, label: rstr(v), shape: "box", x: cx(o), y: rowY(d), w: 80, h: 40, state: st[k] || (v ? "default" : "ghost") });
          }
        }
        labels.push({ id: "cur", x: 20, y: 300, text: curTxt, cls: "strong", anchor: "start" });
      } else if (view === "acl") {
        labels.push({ id: "g1", x: 20, y: 22, text: "ACL：每個物件一串 <domain, rights>（把矩陣依欄切開，空格不存）", cls: "title", anchor: "start" });
        for (let o = 0; o < NO; o++) {
          const y = 56 + o * 44;
          nodes.push({ id: "c" + o, label: ONAME[o], shape: "box", x: 46, y, w: 50, h: 32, state: st["c" + o] || "default" });
          let x = 100, prev = "c" + o;
          for (let d = 0; d < ND; d++) {
            const v = A[d][o], k = `e${d}_${o}`;
            if (!v && !st[k]) continue;
            const t = v ? entTxt(d, o, v) : "D" + (d + 1) + ": —", w = entW(t);
            nodes.push({ id: k, label: t, shape: "box", x: x + w / 2, y, w, h: 32, state: st[k] || "default" });
            edges.push({ from: prev, to: k, directed: true, state: "default" });
            prev = k; x += w + 26;
          }
        }
        labels.push({ id: "cur", x: 20, y: 384, text: curTxt, cls: "strong", anchor: "start" });
      } else {
        labels.push({ id: "g1", x: 20, y: 22, text: "Capability list：每個 domain 一串 <object, rights>（把矩陣依列切開）", cls: "title", anchor: "start" });
        for (let d = 0; d < ND; d++) {
          const y = 80 + d * 66;
          nodes.push({ id: "h" + d, label: "D" + (d + 1), shape: "box", x: 46, y, w: 56, h: 36, state: st["h" + d] || (d === cur ? "active" : "default") });
          let x = 100, prev = "h" + d;
          for (let o = 0; o < NO; o++) {
            const v = A[d][o], k = `e${d}_${o}`;
            if (!v && !st[k]) continue;
            const t = v ? entTxt(d, o, v) : ONAME[o] + ": —", w = entW(t);
            nodes.push({ id: k, label: t, shape: "box", x: x + w / 2, y, w, h: 36, state: st[k] || "default" });
            edges.push({ from: prev, to: k, directed: true, state: "default" });
            prev = k; x += w + 26;
          }
        }
        labels.push({ id: "cur", x: 20, y: 300, text: curTxt, cls: "strong", anchor: "start" });
      }
      return { nodes, edges, labels, caption, line, _w: W0, _h: H0 };
    }

    // ---------- 查一格：依目前的檢視方式，逐步找 ----------
    // 回傳 true/false；pre 是 caption 前綴，need 是要檢查的位元，what 是權利名稱
    function lookup(r, d, o, need, what, line, pre = "") {
      const has = (A[d][o] & need) === need, k = `e${d}_${o}`, D = "D" + (d + 1), O = ONAME[o];
      if (view === "matrix") {
        r.push(frame(`${pre}存取矩陣直接用 (列 ${D}, 欄 ${O}) 找到格子 access(${D}, ${O}) = ${rset(A[d][o])}，只看這一格。`, line, { ["h" + d]: "compare", ["c" + o]: "compare", [k]: "compare" }));
        r.push(frame(`${pre}${has ? `格子裡有 <b>${what}</b>，<b>允許</b>。` : `格子裡沒有 <b>${what}</b>，<b>拒絕</b>（OS 回傳錯誤或發出例外）。`}`, line, { ["h" + d]: "compare", ["c" + o]: "compare", [k]: has ? "found" : "removed" }));
        return has;
      }
      if (view === "acl") {
        const L = lnIn(CODE.aclCheck), loopL = [L("for (int i = 0; i < n; i++) {"), L("(*steps)++")], cmpL = L("if (acl[i].who == d)"), noL = L("return 0;");
        const ents = []; for (let j = 0; j < ND; j++) if (A[j][o]) ents.push(j);
        r.push(frame(`${pre}ACL 實作：權利存在物件身上。先找到 <b>${O}</b> 的 ACL（${ents.length} 筆），從頭找 ${D} 的那一筆。`, line || loopL, { ["c" + o]: "compare" }));
        for (let i = 0; i < ents.length; i++) {
          const j = ents[i], kk = `e${j}_${o}`;
          if (j !== d) { r.push(frame(`${pre}第 ${i + 1} 筆是 D${j + 1}，不是 ${D}，往下找。`, line || cmpL, { ["c" + o]: "compare", [kk]: "compare" })); continue; }
          r.push(frame(`${pre}第 ${i + 1} 筆就是 ${D}：rights = ${rset(A[d][o])}，${has ? `有 <b>${what}</b>，<b>允許</b>` : `沒有 <b>${what}</b>，<b>拒絕</b>`}。共看了 ${i + 1} 筆。`, line || cmpL, { ["c" + o]: "compare", [kk]: has ? "found" : "removed" }));
          return has;
        }
        r.push(frame(`${pre}${O} 的 ACL 走到底都沒有 ${D}（看了 ${ents.length} 筆），代表 ${D} 對 ${O} 沒有任何權利，<b>拒絕</b>。`, line || noL, { ["c" + o]: "removed" }));
        return false;
      }
      const L = lnIn(CODE.capCheck), loopL = [L("for (int i = 0; i < n; i++) {"), L("(*steps)++")], cmpL = L("if (cl[i].who == o)"), noL = L("return 0;");
      const ents = []; for (let j = 0; j < NO; j++) if (A[d][j]) ents.push(j);
      r.push(frame(`${pre}Capability list 實作：權利存在 domain 身上。看 <b>${D}</b> 手上的 capability（${ents.length} 個），從頭找 ${O} 的那一個。`, line || loopL, { ["h" + d]: "compare" }));
      for (let i = 0; i < ents.length; i++) {
        const j = ents[i], kk = `e${d}_${j}`;
        if (j !== o) { r.push(frame(`${pre}第 ${i + 1} 個是 ${ONAME[j]} 的 capability，不是 ${O}，往下找。`, line || cmpL, { ["h" + d]: "compare", [kk]: "compare" })); continue; }
        r.push(frame(`${pre}第 ${i + 1} 個就是 ${O} 的 capability：rights = ${rset(A[d][o])}，${has ? `有 <b>${what}</b>，<b>允許</b>` : `沒有 <b>${what}</b>，<b>拒絕</b>`}。共看了 ${i + 1} 個。`, line || cmpL, { ["h" + d]: "compare", [kk]: has ? "found" : "removed" }));
        return has;
      }
      r.push(frame(`${pre}${D} 手上沒有 ${O} 的 capability（看了 ${ents.length} 個）：沒有 capability 就連物件都碰不到，<b>拒絕</b>。`, line || noL, { ["h" + d]: "removed" }));
      return false;
    }

    // 改一格並記錄畫面
    function change(r, d, o, nv, caption, line) {
      const old = A[d][o], k = `e${d}_${o}`;
      if (nv === old) { r.push(frame(`access(D${d + 1}, ${ONAME[o]}) 本來就是 ${rset(old)}，這次操作沒有改變它。`, line, { [k]: "found" })); return; }
      if (!nv) {
        r.push(frame(caption, line, { [k]: "removed" }));
        A[d][o] = 0;
        r.push(frame(`access(D${d + 1}, ${ONAME[o]}) 變成空的。${view === "matrix" ? "" : view === "acl" ? `${ONAME[o]} 的 ACL 少了一筆。` : `D${d + 1} 的 capability list 少了一個。`}`, line));
        return;
      }
      A[d][o] = nv;
      const where = view === "acl" ? `（改的是 ${ONAME[o]} 的 ACL）` : view === "clist" ? `（改的是 D${d + 1} 的 capability list）` : "";
      r.push(frame(caption + where, line, { [k]: "new" }));
    }

    // ---------- 各種指令 ----------
    function opAccess(d, o, right) {
      cur = d;                           // 下指令的 domain 就是 process 目前所在的 domain
      player.setCode(view === "matrix" ? CODE.allowed : view === "acl" ? CODE.aclCheck : CODE.capCheck);
      const r = new Recorder(), nm = RNAME[right];
      r.push(frame(`在 D${d + 1} 執行的 process 要對 ${ONAME[o]} 做 <b>${nm}</b>。OS 要確認 access(D${d + 1}, ${ONAME[o]}) 裡有 ${nm}。`, null));
      const line = view === "matrix" ? lnIn(CODE.allowed)("return (A[d][o] & right)") : null;
      lookup(r, d, o, right, nm, line);
      return r.frames;
    }

    function opSwitch(d, t) {
      player.setCode(CODE.switchDomain);
      const L = lnIn(CODE.switchDomain), r = new Recorder();
      cur = d;
      r.push(frame(`process 目前在 D${d + 1}，想切換到 D${t + 1}。domain 本身也是矩陣的一欄：要看 access(D${d + 1}, D${t + 1}) 有沒有 <b>switch</b>。`, null));
      if (d === t) { r.push(frame(`本來就在 D${t + 1}，不用切換。`, null)); return r.frames; }
      const ok = lookup(r, d, NF + t, SWITCH, "switch", L("if (!allowed(*cur, NF + target, SWITCH))"));
      if (ok) {
        cur = t;
        r.push(frame(`切換成功：之後這個 process 改用 <b>D${t + 1} 那一列</b>的權利，D${d + 1} 的權利暫時不能用。`, L("*cur = target;"), { ["h" + t]: "active" }));
      } else {
        r.push(frame(`沒有 switch 權，切換失敗，process 仍在 D${d + 1}。`, L("if (!allowed(*cur, NF + target, SWITCH))")));
      }
      return r.frames;
    }

    function opCopy(d, right, o, t) {
      cur = d;                           // 下指令的 domain 就是 process 目前所在的 domain
      player.setCode(CODE.copyRight);
      const L = lnIn(CODE.copyRight), r = new Recorder(), nm = RNAME[right];
      const modeTxt = { limited: "只給 " + nm + "（不帶 *，不能再往下傳）", propagate: "連 * 一起給（" + nm + "*，對方還能再傳）", transfer: "轉移（對方拿到 " + nm + "*，自己失去）" }[copyMode];
      r.push(frame(`D${d + 1} 要把 ${ONAME[o]} 的 <b>${nm}</b> 複製給 D${t + 1}，模式：${modeTxt}。copy 只能在<b>同一欄</b>裡進行，而且來源格要有 <b>${nm}*</b>。`, null));
      if (o >= NF) { r.push(frame(`${ONAME[o]} 是 domain 欄，這個示範只對一般物件的 read／write／execute／print 做 copy。`, null)); return r.frames; }
      if (d === t) { r.push(frame(`來源和目標是同一個 domain，複製沒有意義。`, null)); return r.frames; }
      const ok = lookup(r, d, o, COPY(right), nm + "*", L("if (!allowed(from, o, COPY(r)))"), "檢查來源：");
      if (!ok) {
        const plain = (A[d][o] & right) === right;
        r.push(frame(plain ? `D${d + 1} 雖然有 ${nm}，但<b>沒有 * </b>，只能自己用、不能給別人。複製失敗。` : `D${d + 1} 連 ${nm} 都沒有，當然不能給別人。複製失敗。`, L("if (!allowed(from, o, COPY(r)))")));
        return r.frames;
      }
      if (copyMode === "limited") change(r, t, o, A[t][o] | right, `access(D${t + 1}, ${ONAME[o]}) 加上 <b>${nm}</b>（不帶 *）：D${t + 1} 可以用，但不能再複製給別人，權利的擴散被限制住。`, L("if (mode == LIMITED)"));
      else change(r, t, o, A[t][o] | right | COPY(right), `access(D${t + 1}, ${ONAME[o]}) 加上 <b>${nm}*</b>：D${t + 1} 之後也能再複製給別人。`, L("else A[to][o] |= r | COPY(r);"));
      if (copyMode === "transfer") change(r, d, o, A[d][o] & ~(right | COPY(right)), `轉移：來源 access(D${d + 1}, ${ONAME[o]}) 拿掉 ${nm}*，權利從 D${d + 1} 搬到 D${t + 1}。`, L("if (mode == TRANSFER)"));
      return r.frames;
    }

    function opOwner(d, add, right, o, t) {
      cur = d;                           // 下指令的 domain 就是 process 目前所在的 domain
      player.setCode(CODE.ownerSet);
      const L = lnIn(CODE.ownerSet), r = new Recorder(), nm = rlong(right);
      r.push(frame(`D${d + 1} 要${add ? "給" : "拿掉"} D${t + 1} 對 ${ONAME[o]} 的 <b>${nm}</b>。owner 權可以改<b>同一欄</b>的任何格子（加或減），所以要先確認 D${d + 1} 是 ${ONAME[o]} 的 owner。`, null));
      if (o >= NF) { r.push(frame(`${ONAME[o]} 是 domain 欄；domain 列的修改用 control 權，不是 owner。`, null)); return r.frames; }
      const ok = lookup(r, d, o, OWNER, "owner", L("if (!allowed(d, o, OWNER))"), "檢查 owner：");
      if (!ok) { r.push(frame(`D${d + 1} 不是 ${ONAME[o]} 的 owner，不能改這一欄的權利，操作失敗。`, L("if (!allowed(d, o, OWNER))"))); return r.frames; }
      if (add) change(r, t, o, A[t][o] | right, `owner 加權：access(D${t + 1}, ${ONAME[o]}) 加上 <b>${nm}</b>。`, L("if (add) A[target][o] |= rights;"));
      else change(r, t, o, A[t][o] & ~(right | COPY(right)), `owner 撤銷：access(D${t + 1}, ${ONAME[o]}) 拿掉 <b>${nm}</b>（連 * 一起）。${view === "clist" ? "capability list 實作下，要找到 D" + (t + 1) + " 手上那個 capability 才拿得掉，這就是撤銷困難的地方。" : ""}`, L("else A[target][o] &= ~(rights | COPY(rights));"));
      return r.frames;
    }

    function opControl(d, right, o, t) {
      cur = d;                           // 下指令的 domain 就是 process 目前所在的 domain
      player.setCode(CODE.controlRemove);
      const L = lnIn(CODE.controlRemove), r = new Recorder(), nm = rlong(right);
      r.push(frame(`D${d + 1} 要拿掉 D${t + 1} 對 ${ONAME[o]} 的 <b>${nm}</b>。control 權作用在<b>一整列</b>：access(D${d + 1}, D${t + 1}) 有 control，D${d + 1} 就能拿掉 D${t + 1} 列的任何權利。`, null));
      const ok = lookup(r, d, NF + t, CONTROL, "control", L("if (!allowed(d, NF + target, CONTROL))"), "檢查 control：");
      if (!ok) { r.push(frame(`D${d + 1} 對 D${t + 1} 沒有 control 權，操作失敗。`, L("if (!allowed(d, NF + target, CONTROL))"))); return r.frames; }
      change(r, t, o, A[t][o] & ~(right | COPY(right)), `control：access(D${t + 1}, ${ONAME[o]}) 拿掉 <b>${nm}</b>。control 只能拿掉、不能新增。`, L("A[target][o] &= ~(rights | COPY(rights));"));
      return r.frames;
    }

    function opSet(d, o, v) {
      player.setCode(CODE.allowed);
      const r = new Recorder();
      r.push(frame(`直接把 access(D${d + 1}, ${ONAME[o]}) 設成 ${rset(v)}（相當於系統管理者建立保護政策，不經過任何權利檢查）。`, null, { [`e${d}_${o}`]: "compare" }));
      change(r, d, o, v, `access(D${d + 1}, ${ONAME[o]}) = ${rset(v)}。`, null);
      return r.frames;
    }

    // ---------- 指令解析 ----------
    const RIGHT = { read: R, r: R, write: W, w: W, execute: X, exec: X, x: X, print: PR, p: PR };
    const HELP = "格式：<code>D1 read F2</code>、<code>D1 switch D2</code>、<code>D1 copy read F1 D3</code>、<code>D3 owner +write F3 D1</code>（或 -read）、<code>D2 control -print P D3</code>、<code>D1 F2 = r* w</code>。";
    const isD = (s) => /^d[1-3]$/.test(s), dIdx = (s) => Number(s[1]) - 1;
    const oIdx = (s) => { const k = ONAME.findIndex((n) => n.toLowerCase() === s); return k; };
    function parse(text) {
      const tk = text.trim().toLowerCase().replace(/printer/g, "p").split(/\s+/).filter(Boolean);
      if (!tk.length) return { err: "請輸入一個指令。" + HELP };
      if (tk.length > 12 || text.length > 60) return { err: "指令太長了。" + HELP };
      if (!isD(tk[0])) return { err: `第一個字要是發出操作的 domain（D1～D3），收到「${esc(tk[0])}」。` + HELP };
      const d = dIdx(tk[0]);
      const obj = (s, nm) => { const k = s == null ? -1 : oIdx(s); return k < 0 ? { err: `${nm}要是 F1、F2、F3、P 或 D1～D3，收到「${esc(s || "（空的）")}」。` } : { k }; };
      const dom = (s, nm) => (s != null && isD(s) ? { k: dIdx(s) } : { err: `${nm}要是 D1～D3，收到「${esc(s || "（空的）")}」。` });
      const op = tk[1];
      if (op == null) return { err: "缺少操作。" + HELP };
      if (tk[2] === "=") {
        const o = obj(op, "第二個字（要設定的物件）"); if (o.err) return o;
        let v = 0;
        for (const s of tk.slice(3)) {
          if (s === "-" || s === "{}") continue;
          const m = s.match(/^([orwxpsc])(\*?)$/);
          if (!m) return { err: `看不懂權利「${esc(s)}」：可用 o r w x p s c，r w x p 後面可以加 *。` };
          const b = BITS.find((x) => x[1] === m[1])[0];
          if (o.k < NF && (b === SWITCH || b === CONTROL)) return { err: "switch（s）、control（c）只能放在 domain 欄（D1～D3）。" };
          if (o.k >= NF && b !== SWITCH && b !== CONTROL) return { err: "domain 欄只能放 s（switch）或 c（control）。" };
          if (m[2] && !(b & (R | W | X | PR))) return { err: "只有 r w x p 可以加 *（copy 權）。" };
          v |= b | (m[2] ? COPY(b) : 0);
        }
        return { run: () => opSet(d, o.k, v) };
      }
      if (RIGHT[op]) {
        if (tk.length !== 3) return { err: `存取的格式是「D1 ${op} F2」，剛好三個字。` };
        const o = obj(tk[2], "物件"); if (o.err) return o;
        if (o.k >= NF) return { err: `${ONAME[o.k]} 是 domain，對 domain 的操作是 switch 或 control，不是 ${op}。` };
        return { run: () => opAccess(d, o.k, RIGHT[op]) };
      }
      if (op === "switch") {
        if (tk.length !== 3) return { err: "切換的格式是「D1 switch D2」。" };
        const t = dom(tk[2], "要切換到的目標"); if (t.err) return t;
        return { run: () => opSwitch(d, t.k) };
      }
      if (op === "copy") {
        if (tk.length !== 5 || !RIGHT[tk[2]]) return { err: "copy 的格式是「D1 copy read F1 D3」：權利（read／write／execute／print）、物件、目標 domain。" };
        const o = obj(tk[3], "物件"); if (o.err) return o;
        const t = dom(tk[4], "目標"); if (t.err) return t;
        return { run: () => opCopy(d, RIGHT[tk[2]], o.k, t.k) };
      }
      if (op === "owner" || op === "control") {
        const m = (tk[2] || "").match(/^([+-])([a-z]+)(\*?)$/);
        if (tk.length !== 5 || !m || !(RIGHT[m[2]] || m[2] === "owner")) return { err: `${op} 的格式是「${op === "owner" ? "D3 owner +write F3 D1" : "D2 control -print P D3"}」：+ 或 - 接權利名稱、物件、目標 domain。` };
        const rv = RIGHT[m[2]] || OWNER, star = m[3] === "*";
        if (op === "control" && m[1] === "+") return { err: "control 權只能拿掉權利（-read），不能新增；要新增請用 owner 或 copy。" };
        if (star && m[1] === "-") return { err: "拿掉權利時不用加 *：-read 會連 read* 一起拿掉。" };
        const o = obj(tk[3], "物件"); if (o.err) return o;
        if (o.k >= NF) return { err: "這個示範的 owner／control 只改一般物件（F1、F2、F3、P）的權利。" };
        const t = dom(tk[4], "目標"); if (t.err) return t;
        const right = rv | (star ? COPY(rv) : 0);
        return { run: () => (op === "owner" ? opOwner(d, m[1] === "+", right, o.k, t.k) : opControl(d, right, o.k, t.k)) };
      }
      return { err: `看不懂操作「${esc(op)}」。` + HELP };
    }

    // ---------- 執行與重播（切換檢視時，用同一個起始狀態重跑上一個指令） ----------
    let last = null;                     // { text, A, cur }
    const snap = () => ({ A: A.map((row) => row.slice()), cur });
    function show(frames, opts) {
      const f = frames[0];
      player.resize(f._w, f._h);
      player.load(frames, opts);
    }
    function exec(text, opts) {
      const p = parse(text);
      if (p.err) {
        inp.classList.add("is-error"); setTimeout(() => inp.classList.remove("is-error"), 700);
        player.load([Object.assign(frame(`${iconHTML("alert")} ${p.err}`, null), {})], { autoplay: false });
        return null;
      }
      last = Object.assign({ text }, snap());
      const frames = p.run();
      show(frames, opts);
      return frames;
    }
    function replay() {
      if (!last) { show([frame(`改用 ${VIEW_NAME[view]} 呈現。` + HELP, null)], { autoplay: false }); return; }
      A = last.A.map((row) => row.slice()); cur = last.cur;
      exec(last.text);
    }

    const inp = ui.input(player, { placeholder: "例如 D1 read F2", value: "D1 copy read F1 D3", width: 200 });
    ui.button(player, "執行", () => exec(inp.value));
    inp.addEventListener("keydown", (e) => e.key === "Enter" && exec(inp.value));
    const vb = ui.button(player, "檢視：存取矩陣", () => {
      view = view === "matrix" ? "acl" : view === "acl" ? "clist" : "matrix";
      vb.textContent = "檢視：" + VIEW_NAME[view];
      replay();
    }, "ghost");
    const cb = ui.button(player, "copy：只給 r", () => {
      copyMode = copyMode === "limited" ? "propagate" : copyMode === "propagate" ? "transfer" : "limited";
      cb.textContent = { limited: "copy：只給 r", propagate: "copy：連 * 一起", transfer: "copy：轉移" }[copyMode];
      if (last && /\bcopy\b/i.test(last.text)) replay();
    }, "ghost");
    const EX = [
      ["D1 讀 F2", "D1 read F2"], ["D3 寫 F1", "D3 write F1"], ["D1 切到 D2", "D1 switch D2"],
      ["D3 複製 read F1", "D3 copy read F1 D2"], ["owner 加權", "D3 owner +write F3 D1"], ["control 拿權", "D2 control -print P D3"],
    ];
    EX.forEach(([lb, cmd]) => ui.button(player, lb, () => { inp.value = cmd; exec(cmd); }, "ghost"));
    ui.button(player, "重設矩陣", () => {
      A = initial(); cur = 0; last = null;
      show([frame("矩陣回到初始狀態：D1 是 F1 的 owner、有 read*；D2 有 F2 的 write*、對 D3 有 switch 與 control；D3 是 F3 的 owner。" + HELP, null)], { autoplay: false });
    }, "ghost");

    const demo = exec("D1 copy read F1 D3", { autoplay: false });
    demo[0].caption = iconHTML("play") + " 按播放看示範：D1 有 F1 的 read*，把 read 複製給 D3。可以在輸入框打自己的指令，" + HELP + "「檢視」按鈕切換成 ACL 或 capability list，看同一個操作要查哪一串資料。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const box = (id, label, x, y, w, h, st) => ({ id, label, shape: "box", x, y, w, h, state: st || "default" });

  // 圖 1：三個 protection domain，可以共用同一個 access right
  figure("protection-domains", () => ({
    width: 680, height: 250,
    nodes: [
      box("d1", "", 130, 128, 220, 170, "ghost"), box("d2", "", 340, 128, 180, 170, "ghost"), box("d3", "", 550, 128, 220, 170, "ghost"),
      box("a1", "<F1, {r, w}>", 106, 96, 140, 34), box("a2", "<F2, {r}>", 106, 150, 140, 34),
      box("s12", "<P, {print}>", 236, 186, 128, 34, "active"),
      box("a3", "<F3, {x}>", 340, 96, 128, 34),
      box("s23", "<F2, {r, w}>", 444, 186, 128, 34, "active"),
      box("a4", "<F3, {r, w}>", 574, 96, 140, 34), box("a5", "<F4, {r}>", 574, 150, 140, 34),
    ],
    edges: [],
    labels: [
      { id: "t1", x: 130, y: 30, text: "D1", cls: "strong" }, { id: "t2", x: 340, y: 30, text: "D2", cls: "strong" }, { id: "t3", x: 550, y: 30, text: "D3", cls: "strong" },
      { id: "n", x: 340, y: 236, text: "橘色的 access right 跨在兩個 domain 的交界：同時屬於兩者", cls: "warn" },
    ],
  }));

  // 圖 2：(a) 保護環 (b) setuid 讓 euid 暫時變成檔案擁有者
  figure("protection-rings-setuid", () => ({
    width: 680, height: 290,
    nodes: [
      { id: "r3", label: "", x: 150, y: 150, r: 118, state: "muted" },
      { id: "r2", label: "", x: 150, y: 150, r: 88, state: "muted" },
      { id: "r1", label: "", x: 150, y: 150, r: 58, state: "muted" },
      { id: "r0", label: "0", x: 150, y: 150, r: 28, state: "active", sub: "kernel" },
      box("n1", "1", 150, 107, 24, 20), box("n2", "2", 150, 77, 24, 20), box("n3", "3", 150, 47, 24, 20),
      box("u", "Alice 的 shell", 500, 70, 150, 36, "compare"),
      box("pw", "passwd（owner root, setuid）", 500, 150, 250, 36, "active"),
      box("sh", "/etc/shadow（只有 root 能寫）", 500, 236, 250, 36, "found"),
    ],
    edges: [{ from: "u", to: "pw", directed: true, state: "visited" }, { from: "pw", to: "sh", directed: true, state: "found" }],
    labels: [
      { id: "ta", x: 150, y: 18, text: "(a) 同心保護環：數字越小權力越大", cls: "strong" },
      { id: "k3", x: 150, y: 284, text: "最外層 ring 3：使用者程式" },
      { id: "tb", x: 500, y: 18, text: "(b) setuid：domain 跟著程式切換", cls: "strong" },
      { id: "e1", x: 486, y: 112, text: "exec 後 euid = root", anchor: "end" },
      { id: "e3", x: 516, y: 112, text: "ruid 仍是 Alice", anchor: "start" },
      { id: "e2", x: 516, y: 196, text: "用 euid 檢查：允許寫入", anchor: "start", cls: "ok" },
    ],
  }));

  // 圖 3：存取矩陣依欄切 = ACL、依列切 = capability list
  figure("protection-matrix-slices", () => {
    const cols = ["F1", "F2", "F3", "P"], rows = ["D1", "D2", "D3"];
    const M = [["o r* w", "r", "", ""], ["", "r w*", "x", "p"], ["", "", "o r", "p"]];
    const nodes = [], labels = [];
    const X0 = 132, SX = 88, Y0 = 92, SY = 50;
    cols.forEach((c, j) => nodes.push(box("c" + j, c, X0 + j * SX, 46, 80, 30, j === 1 ? "compare" : "default")));
    rows.forEach((r, i) => {
      nodes.push(box("r" + i, r, 52, Y0 + i * SY, 50, 40, i === 1 ? "visited" : "default"));
      cols.forEach((c, j) => {
        const st = !M[i][j] ? "ghost" : j === 1 && i === 1 ? "active" : j === 1 ? "compare" : i === 1 ? "visited" : "default";
        nodes.push(box(`m${i}_${j}`, M[i][j], X0 + j * SX, Y0 + i * SY, 80, 40, st));
      });
    });
    labels.push(
      { id: "a1", x: 446, y: 56, text: "藍色一欄：F2 的 ACL", cls: "strong", anchor: "start" },
      { id: "a2", x: 446, y: 80, text: "(D1, {r}) → (D2, {r, w*})", anchor: "start" },
      { id: "b1", x: 446, y: 124, text: "青色一列：D2 的 C-list", cls: "strong", anchor: "start" },
      { id: "b2", x: 446, y: 148, text: "(F2, {r, w*}) → (F3, {x})", anchor: "start" },
      { id: "b3", x: 446, y: 170, text: "→ (P, {p})", anchor: "start" },
      { id: "c1", x: 330, y: 232, text: "橘色格子兩邊都有：同一份權利，看你從物件還是從 domain 去存", cls: "warn" },
      { id: "c2", x: 330, y: 256, text: "灰色虛線格是空的，實作時不存，所以矩陣再稀疏也不浪費空間" });
    return { width: 680, height: 272, nodes, edges: [], labels };
  });

  // 圖 4：同一欄 F1，copy 的三種模式
  figure("protection-copy-modes", () => {
    const st = [["o r* w", "", ""], ["o r* w", "", "r"], ["o r* w", "", "r*"], ["o w", "", "r*"]];
    const tt = ["原本", "limited copy", "copy（帶 *）", "transfer"];
    const nodes = [], labels = [];
    st.forEach((col, k) => {
      const x = 124 + k * 150;
      labels.push({ id: "t" + k, x, y: 24, text: tt[k], cls: "strong" });
      col.forEach((v, i) => {
        const changed = k > 0 && v !== st[0][i];
        nodes.push(box(`c${k}_${i}`, v, x, 64 + i * 48, 96, 38, changed ? (i === 0 ? "removed" : "new") : v ? "default" : "ghost"));
      });
    });
    ["D1", "D2", "D3"].forEach((d, i) => labels.push({ id: "d" + i, x: 36, y: 64 + i * 48, text: d, cls: "strong" }));
    labels.push({ id: "n1", x: 124 + 150, y: 222, text: "D3 不能再傳", cls: "ok" },
      { id: "n2", x: 124 + 300, y: 222, text: "D3 還能再傳", cls: "warn" },
      { id: "n3", x: 124 + 450, y: 222, text: "D1 失去 read", cls: "warn" },
      { id: "n4", x: 340, y: 254, text: "F1 這一欄：D1 把 read 給 D3，三種模式只差「* 有沒有跟過去、來源留不留」" });
    return { width: 680, height: 272, nodes, edges: [], labels };
  });

  // 圖 5：capability 的撤銷：indirection 與 key
  figure("protection-revocation", () => ({
    width: 680, height: 260,
    nodes: [
      box("ca", "D2 的 cap #7", 90, 80, 130, 36, "compare"), box("cb", "D3 的 cap #7", 90, 150, 130, 36, "compare"),
      box("g7", "表格第 7 項", 290, 115, 120, 36, "removed"), box("f", "F2", 440, 115, 60, 36),
      box("k1", "cap：key = K1", 90, 228, 150, 30, "compare"), box("mk", "F2 的 master key：K1 → K2", 420, 228, 250, 30, "active"),
    ],
    edges: [
      { from: "ca", to: "g7", directed: true, state: "visited" }, { from: "cb", to: "g7", directed: true, state: "visited" },
      { from: "g7", to: "f", directed: true, state: "removed", dashed: true },
      { from: "k1", to: "mk", directed: true, state: "removed", dashed: true },
    ],
    labels: [
      { id: "t1", x: 20, y: 26, text: "(a) indirection：capability 指向表格項，不直接指向物件", cls: "strong", anchor: "start" },
      { id: "t2", x: 520, y: 100, text: "刪掉第 7 項：", anchor: "start", cls: "warn" },
      { id: "t3", x: 520, y: 124, text: "所有 cap #7 一起失效", anchor: "start", cls: "warn" },
      { id: "t4", x: 20, y: 196, text: "(b) key：改掉 master key，舊 key 對不上", cls: "strong", anchor: "start" },
    ],
  }));

  // 圖 6：RBAC：使用者 → 角色 → privilege
  figure("protection-rbac", () => ({
    width: 680, height: 268,
    nodes: [
      box("u1", "Alice", 80, 70, 110, 34, "compare"), box("u2", "Amy", 80, 130, 110, 34, "compare"), box("u3", "Ken", 80, 190, 110, 34, "compare"),
      box("r1", "備份管理員", 330, 90, 150, 38, "active"), box("r2", "印表機管理員", 330, 170, 150, 38, "active"),
      box("p1", "讀所有檔案", 570, 50, 160, 32), box("p2", "掛載磁碟", 570, 100, 160, 32),
      box("p3", "管理列印佇列", 570, 160, 160, 32), box("p4", "重啟列印服務", 570, 210, 160, 32),
    ],
    edges: [
      { from: "u1", to: "r1", directed: true }, { from: "u2", to: "r1", directed: true }, { from: "u2", to: "r2", directed: true }, { from: "u3", to: "r2", directed: true },
      { from: "r1", to: "p1", directed: true, state: "found" }, { from: "r1", to: "p2", directed: true, state: "found" },
      { from: "r2", to: "p3", directed: true, state: "found" }, { from: "r2", to: "p4", directed: true, state: "found" },
    ],
    labels: [
      { id: "h1", x: 80, y: 26, text: "使用者", cls: "title" }, { id: "h2", x: 330, y: 26, text: "角色（role）", cls: "title" }, { id: "h3", x: 570, y: 22, text: "privilege", cls: "title" },
      { id: "n", x: 330, y: 254, text: "沒有人拿到完整的 root；離職換人只要改「誰扮演哪個角色」", cls: "warn" },
    ],
  }));
})();
