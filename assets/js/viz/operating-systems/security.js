/* =====================================================================
   Security（安全）主題的視覺化
   - sec-overflow : 用陣列模擬 stack frame，輸入字串後逐 byte 寫入，看何時蓋到
                    canary、saved fp、return address；可切換有無 canary、strcpy／限制長度
   - sec-rsa      : RSA 小數字：保密傳送、數位簽章、簽章被竄改、用私鑰「加密」四種情境，
                    看每一步用的是誰的哪一把鑰匙
   - 靜態圖：sec-attack-kinds、sec-stack-compare、sec-nx-aslr、sec-sym-asym、
             sec-sign-flow、sec-cert-mitm、sec-salt、sec-firewall-dmz
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/security.c 原封不動取出
  const CODE_STACK = [
    "/* 呼叫 vulnerable(str) 時的 stack frame（低位址 → 高位址）：",
    "   buffer[8] | canary（有開保護才有） | saved fp | return address | 參數 str */",
    "void pushFrame(Frame *f, int useCanary) {",
    "  int off = BUF_SIZE;",
    "  memset(f->mem, 0xCC, sizeof f->mem);       /* buffer 裡原本是殘留的垃圾值 */",
    "  f->useCanary = useCanary;",
    "  f->canaryOff = -1;",
    "  if (useCanary) { f->canaryOff = off; putWord(f->mem + off, CANARY); off += 4; }",
    "  f->fpOff = off;  putWord(f->mem + off, SAVED_FP); off += 4;",
    "  f->retOff = off; putWord(f->mem + off, RET_ADDR); off += 4;",
    "  f->argOff = off; putWord(f->mem + off, ARG_PTR);  off += 4;",
    "  f->top = off;",
    "}",
    "",
    "/* strcpy(buffer, str)：一直複製到 '\\0'（含），完全不看 buffer 有多大 */",
    "int copyUnsafe(Frame *f, const char *str) {",
    "  int i = 0;",
    "  for (;;) {",
    "    if (i >= f->top) return -1;              /* 超出模擬範圍（真的程式會繼續往上蓋） */",
    "    f->mem[i] = (unsigned char)str[i];       /* 第 i 個 byte 寫到 buffer 起點 + i */",
    "    if (str[i] == '\\0') return i + 1;        /* 連 '\\0' 共寫了 i + 1 個 byte */",
    "    i++;",
    "  }",
    "}",
    "",
    "/* 有長度檢查的版本：最多寫 BUF_SIZE − 1 個字元，最後一定補 '\\0'（像 snprintf） */",
    "int copyBounded(Frame *f, const char *str) {",
    "  int i = 0;",
    "  while (i < BUF_SIZE - 1 && str[i] != '\\0') {",
    "    f->mem[i] = (unsigned char)str[i];",
    "    i++;",
    "  }",
    "  f->mem[i] = '\\0';                          /* 超過的部分直接截掉 */",
    "  return i + 1;",
    "}",
    "",
    "/* epilogue：return 前先檢查 canary，再取出 return address 跳回去 */",
    "int returnFrom(const Frame *f, unsigned *jumpTo) {",
    "  if (f->useCanary && getWord(f->mem + f->canaryOff) != CANARY)",
    "    return SMASHED;                          /* __stack_chk_fail：直接終止程式 */",
    "  *jumpTo = getWord(f->mem + f->retOff);",
    "  if (*jumpTo != RET_ADDR) return HIJACKED;  /* 跳到攻擊者寫進去的位址 */",
    "  if (getWord(f->mem + f->fpOff) != SAVED_FP) return FP_BROKEN;  /* 回得去，但呼叫者的 frame 壞了 */",
    "  return RET_OK;",
    "}",
  ];
  const CODE_RSA = [
    "/* 平方乘法：算 b^e mod m（詳細推導見離散數學的同餘頁） */",
    "long modPow(long b, long e, long m) {",
    "  long r = 1;",
    "  b %= m;",
    "  while (e > 0) {",
    "    if (e & 1) r = r * b % m;                /* 這個 bit 是 1：乘進答案 */",
    "    b = b * b % m;                           /* 底數平方 */",
    "    e >>= 1;",
    "  }",
    "  return r;",
    "}",
    "",
    "/* 擴展歐幾里得求 e 在 mod phi 下的反元素；不互質時回傳 -1 */",
    "long modInverse(long e, long phi) {",
    "  long r0 = phi, r1 = e % phi, t0 = 0, t1 = 1;",
    "  while (r1 != 0) {",
    "    long q = r0 / r1, tmp;",
    "    tmp = r0 - q * r1; r0 = r1; r1 = tmp;",
    "    tmp = t0 - q * t1; t0 = t1; t1 = tmp;",
    "  }",
    "  if (r0 != 1) return -1;                    /* gcd(e, phi) ≠ 1，e 不能用 */",
    "  return (t0 % phi + phi) % phi;",
    "}",
    "",
    "typedef struct { long n, e; } PublicKey;     /* 公開給所有人 */",
    "typedef struct { long n, d; } PrivateKey;    /* 只有本人知道 */",
    "",
    "/* 產生金鑰：n = pq、phi = (p−1)(q−1)、d = e^(−1) mod phi */",
    "int rsaKeygen(long p, long q, long e, PublicKey *pub, PrivateKey *priv) {",
    "  long n = p * q, phi = (p - 1) * (q - 1);",
    "  long d = modInverse(e, phi);",
    "  if (d < 0) return 0;",
    "  pub->n = n;  pub->e = e;",
    "  priv->n = n; priv->d = d;",
    "  return 1;",
    "}",
    "",
    "/* 保密：用「收件人」的公鑰加密，只有收件人的私鑰解得開 */",
    "long rsaEncrypt(long m, PublicKey pub)   { return modPow(m, pub.e, pub.n); }",
    "long rsaDecrypt(long c, PrivateKey priv) { return modPow(c, priv.d, priv.n); }",
    "",
    "/* 簽章：用「寄件人」的私鑰簽，任何人都能用寄件人的公鑰驗證 */",
    "long rsaSign(long h, PrivateKey priv)    { return modPow(h, priv.d, priv.n); }",
    "int rsaVerify(long h, long s, PublicKey pub) { return modPow(s, pub.e, pub.n) == h; }",
  ];
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;

  /* ------------------------------------------------------------------
     共用小工具
     ------------------------------------------------------------------ */
  const hex2 = (b) => b.toString(16).toUpperCase().padStart(2, "0");
  const hex8 = (v) => "0x" + (v >>> 0).toString(16).toUpperCase().padStart(8, "0");
  const box = (id, label, x, y, w, h, state) => ({ id, label, x, y, w, h, shape: "box", state: state || "default" });
  const txt = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls, anchor });

  /* ==================================================================
     動畫一：buffer overflow
     ================================================================== */
  const BUF = 8, CANARY = 0x5A3C9E17, SAVED_FP = 0xBFFFF6F8, RET = 0x08048456, ARG = 0xBFFFF820;
  const MAXB = 19;   // 最多 19 byte + '\0'：兩種 frame 都畫得下

  function layout(useCanary) {
    const regs = [{ name: "buffer[0..3]", off: 0, kind: "buf" }, { name: "buffer[4..7]", off: 4, kind: "buf" }];
    let off = BUF;
    if (useCanary) { regs.push({ name: "canary", off, kind: "canary", word: CANARY }); off += 4; }
    regs.push({ name: "saved fp", off, kind: "fp", word: SAVED_FP }); off += 4;
    regs.push({ name: "return address", off, kind: "ret", word: RET }); off += 4;
    regs.push({ name: "參數 str", off, kind: "arg", word: ARG }); off += 4;
    return { regs, top: off };
  }

  /* 解析輸入：一般 ASCII 字元，或 \xNN 表示一個 byte；遇到 0x00 就是字串結尾 */
  function parseInput(s) {
    const out = [];
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (s[i] === "\\" && s[i + 1] === "x") {
        const h = s.slice(i + 2, i + 4);
        if (!/^[0-9a-fA-F]{2}$/.test(h)) return { err: "\\x 後面要接兩位十六進位數字，例如 \\x41" };
        out.push(parseInt(h, 16));
        i += 3;
      } else if (c < 0x20 || c > 0x7e) {
        return { err: "只接受英數字與標點（中文字一個字就佔 3 個 byte），其他 byte 請用 \\xNN" };
      } else out.push(c);
    }
    const z = out.indexOf(0);
    const cut = z >= 0 ? out.slice(0, z) : out;   // strcpy 看到 0x00 就停
    if (cut.length > MAXB) return { err: `最多 ${MAXB} 個 byte（加上 '\\0' 共 20 byte），目前有 ${cut.length} 個` };
    return { bytes: cut, cutAtZero: z >= 0 };
  }

  register("sec-overflow", function (root) {
    const CODE = CODE_STACK;
    const ln = lnOf(CODE);
    const player = new Player(root, {
      title: "Buffer Overflow 緩衝區溢位",
      width: 660, height: 390, wide: true,
      code: CODE,
      legend: [["muted", "buffer 原本的垃圾值"], ["new", "寫進 buffer"], ["removed", "寫出界、蓋掉別的資料"], ["active", "正在寫"], ["compare", "正在檢查"], ["found", "檢查通過"]],
    });
    let useCanary = false, bounded = false;

    const CX = 214, CW = 56, GAP = 62, RH = 44, TOP = 92;

    function frame(m, caption, line, opt = {}) {
      const L = m.L, rows = L.regs.length;
      const nodes = [], labels = [];
      L.regs.forEach((r, ri) => {
        const y = TOP + (rows - 1 - ri) * RH + 18;
        for (let k = 0; k < 4; k++) {
          const i = r.off + k, b = m.mem[i], wr = m.written[i];
          let state = r.kind === "buf" ? (wr ? "new" : "muted") : (wr ? "removed" : "default");
          if (i === opt.cur) state = "active";
          if (opt.rowState && opt.rowState[r.kind]) state = opt.rowState[r.kind];
          let label = hex2(b);
          if (wr) label = b === 0 ? "\\0" : b === 0x20 ? "空白" : (b > 0x20 && b < 0x7f) ? `'${String.fromCharCode(b)}'` : hex2(b);
          nodes.push(box("b" + i, label, CX + k * GAP, y, CW, 34, state));
        }
        labels.push(txt("n" + ri, CX - 44, y, r.name, r.kind === "buf" ? "" : "strong", "end"));
        if (r.word !== undefined) {
          const v = word(m.mem, r.off);
          const same = v === r.word >>> 0;
          labels.push(txt("v" + ri, CX + 3 * GAP + 44, same ? y : y - 9, hex8(v), same ? "" : "warn", "start"));
          labels.push(txt("o" + ri, CX + 3 * GAP + 44, y + 10, same ? "" : "原本 " + hex8(r.word), "", "start"));
        } else {
          labels.push(txt("v" + ri, CX + 3 * GAP + 44, y, "buffer+" + r.off + " ～ +" + (r.off + 3), "", "start"));
          labels.push(txt("o" + ri, CX + 3 * GAP + 44, y + 10, "", "", "start"));
        }
      });
      const yLast = TOP + (rows - 1) * RH + 18;
      labels.push(txt("t1", 20, 18, m.title, "strong", "start"));
      labels.push(txt("t2", 20, 42, m.sub, "", "start"));
      labels.push(txt("t3", 20, 64, m.sub2, "", "start"));
      labels.push(txt("hi", CX + 1.5 * GAP, TOP - 6, "高位址", "", "middle"));
      labels.push(txt("lo", CX + 1.5 * GAP, yLast + 34, "低位址：buffer[0]（寫入從這裡開始，一格一格往右、往上）", "", "middle"));
      return { nodes, edges: [], pointers: [], labels, caption, line };
    }

    function word(mem, off) { return (mem[off] | mem[off + 1] << 8 | mem[off + 2] << 16 | mem[off + 3] << 24) >>> 0; }
    function regionOf(L, i) { return L.regs.find((r) => i >= r.off && i < r.off + 4); }

    function run(raw) {
      const p = parseInput(raw);
      if (p.err) return { err: p.err };
      const L = layout(useCanary);
      const mem = new Array(L.top).fill(0xcc), written = new Array(L.top).fill(false);
      L.regs.forEach((r) => { if (r.word !== undefined) for (let k = 0; k < 4; k++) mem[r.off + k] = (r.word >>> (8 * k)) & 0xff; });
      const m = { L, mem, written,
        title: `str = "${raw}"`,
        sub: `${p.bytes.length} 個 byte + '\\0' = ${p.bytes.length + 1} byte，buffer 只有 ${BUF} byte${p.cutAtZero ? "（遇到 \\x00 就停）" : ""}`,
        sub2: `保護：${useCanary ? "有 canary" : "沒有 canary"}；複製：${bounded ? "限制長度（最多 7 個字元 + '\\0'）" : "strcpy（不檢查長度）"}` };
      const r = new Recorder();
      r.push(frame(m, `呼叫 vulnerable(str)：依序 push 參數、return address、saved fp${useCanary ? "，prologue 再放一個隨機的 <b>canary</b>" : ""}，最後留 ${BUF} byte 給 buffer。stack 往低位址長，但<b>字串是從 buffer[0] 往高位址寫</b>，所以寫過頭就會往上蓋到 ${useCanary ? "canary" : "saved fp、return address"}。`,
        useCanary ? ln("if (useCanary) { f->canaryOff") : ln("f->fpOff = off;")));
      const src = p.bytes.concat([0]);
      const loops = bounded ? Math.min(src.length - 1, BUF - 1) : src.length - 1;
      for (let i = 0; i <= loops; i++) {
        const isEnd = !bounded && i === src.length - 1;
        const b = bounded && i === loops ? 0 : src[i];
        mem[i] = b; written[i] = true;
        const reg = regionOf(L, i);
        let why;
        const ch = b === 0 ? "'\\0'" : (b > 0x20 && b < 0x7f) ? `'${esc(String.fromCharCode(b))}'（0x${hex2(b)}）` : `0x${hex2(b)}`;
        if (reg.kind === "buf") why = `寫進 buffer[${i}]，還在 buffer 範圍內`;
        else why = `<b>已經超出 buffer</b>：蓋掉 ${reg.name} 的第 ${i - reg.off} 個 byte（原本 0x${hex2((reg.word >>> (8 * (i - reg.off))) & 0xff)}）`;
        let line, cap;
        if (bounded && i === loops) {
          line = ln("f->mem[i] = '\\0';");
          cap = src.length - 1 > BUF - 1
            ? `已寫 ${BUF - 1} 個字元，到上限 BUF_SIZE − 1 就停，剩下 ${src.length - 1 - (BUF - 1)} 個字元截掉；在 buffer[${i}] 補 '\\0'。${why}。`
            : `字串結束，在 buffer[${i}] 補 '\\0'。${why}。`;
        } else if (isEnd) {
          line = ln("if (str[i] == '\\0') return i + 1;");
          cap = `寫入字串結尾 ${ch}：${why}。strcpy 寫完 '\\0' 才停，共寫了 ${i + 1} byte${i + 1 > BUF ? `，比 buffer 多 ${i + 1 - BUF} byte` : ""}。`;
        } else {
          line = bounded ? CODE.indexOf("    f->mem[i] = (unsigned char)str[i];") + 1 : ln("/* 第 i 個 byte 寫到 buffer 起點 + i */");
          cap = `str[${i}] = ${ch}：${why}。`;
        }
        r.push(frame(m, cap, line, { cur: i }));
      }
      // epilogue
      if (useCanary) {
        const ok = word(mem, 8) === CANARY >>> 0;
        r.push(frame(m, `準備 return：先比對 canary。目前是 ${hex8(word(mem, 8))}，原本放的是 ${hex8(CANARY)}${ok ? "，一樣" : "，<b>不一樣</b>"}。`,
          ln("if (f->useCanary && getWord(f->mem + f->canaryOff) != CANARY)"), { rowState: { canary: "compare" } }));
        if (!ok) {
          r.push(frame(m, `${iconHTML("alert")} canary 被改了，代表 buffer 曾經寫出界：呼叫 __stack_chk_fail <b>直接終止程式</b>，根本不會去用 return address${word(mem, 16) !== RET >>> 0 ? `（它已經被改成 ${hex8(word(mem, 16))}，但攻擊沒機會生效）` : ""}。canary 只能<b>偵測</b>，不能阻止寫入。`,
            ln("return SMASHED;"), { rowState: { canary: "removed" } }));
          return { frames: r.frames };
        }
      }
      const retOff = L.regs.find((x) => x.kind === "ret").off, fpOff = L.regs.find((x) => x.kind === "fp").off;
      const ra = word(mem, retOff);
      r.push(frame(m, `從 stack 取出 return address = ${hex8(ra)}，準備跳回去。`, ln("*jumpTo = getWord(f->mem + f->retOff);"), { rowState: { ret: "compare" } }));
      if (ra !== RET >>> 0) {
        r.push(frame(m, `${iconHTML("alert")} return address 被改成 ${hex8(ra)}，CPU 會<b>跳到攻擊者寫的位址</b>：可能是塞在 buffer 裡的 shellcode（code injection）或 libc 裡的函式（return-to-libc）；位址不合法就 segmentation fault。`,
          ln("if (*jumpTo != RET_ADDR) return HIJACKED;"), { rowState: { ret: "removed" } }));
      } else if (word(mem, fpOff) !== SAVED_FP >>> 0) {
        r.push(frame(m, `return address 沒被改，能回到 main；但 saved fp 被改成 ${hex8(word(mem, fpOff))}，main 之後用 frame pointer 存取區域變數、或再 return 時就會出錯。只多寫 1 byte（off-by-one）也會造成這種破壞。`,
          ln("if (getWord(f->mem + f->fpOff) != SAVED_FP) return FP_BROKEN;"), { rowState: { ret: "found", fp: "removed" } }));
      } else {
        r.push(frame(m, `return address 與 saved fp 都沒被動到，正常回到 main（${hex8(RET)}）。${bounded && p.bytes.length > BUF - 1 ? "多的字元被截掉，資料不完整但 stack 安全。" : ""}`,
          ln("return RET_OK;"), { rowState: { ret: "found", fp: "found", canary: "found" } }));
      }
      return { frames: r.frames };
    }

    const input = ui.input(player, { value: "AAAAAAAAAAAAAAAA", width: 230, placeholder: "字串，可用 \\xNN" });
    function go(autoplay) {
      const res = run(input.value);
      if (res.err) {
        input.classList.add("is-error");
        setTimeout(() => input.classList.remove("is-error"), 700);
        player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${esc(res.err)}`, line: null }], { autoplay: false });
        return;
      }
      player.load(res.frames, autoplay === false ? { autoplay: false } : undefined);
    }
    ui.button(player, "複製進 buffer", () => go());
    const cBtn = ui.button(player, "保護：沒有 canary", () => {
      useCanary = !useCanary;
      cBtn.textContent = "保護：" + (useCanary ? "有 canary" : "沒有 canary");
      go();
    }, "ghost");
    const bBtn = ui.button(player, "複製：strcpy", () => {
      bounded = !bounded;
      bBtn.textContent = "複製：" + (bounded ? "限制長度" : "strcpy");
      go();
    }, "ghost");
    [["例：hello", "hello"], ["例：剛好 8 字", "ABCDEFGH"], ["例：16 個 A", "AAAAAAAAAAAAAAAA"], ["例：寫入指定位址", "AAAAAAAABBBB\\x10\\x20\\x40\\x01"]]
      .forEach(([n, v]) => ui.button(player, n, () => { input.value = v; go(); }, "ghost"));

    const demo = run(input.value).frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：16 個 'A' 寫進 8 byte 的 buffer。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* ==================================================================
     動畫二：RSA 誰用誰的鑰匙
     ================================================================== */
  const isPrime = (n) => { if (n < 2) return false; for (let k = 2; k * k <= n; k++) if (n % k === 0) return false; return true; };
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  function modPow(b, e, m) { let r = 1; b %= m; while (e > 0) { if (e & 1) r = r * b % m; b = b * b % m; e >>= 1; } return r; }
  function modInverse(e, phi) {
    let r0 = phi, r1 = e % phi, t0 = 0, t1 = 1;
    while (r1 !== 0) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; }
    return r0 !== 1 ? -1 : ((t0 % phi) + phi) % phi;
  }

  register("sec-rsa", function (root) {
    const CODE = CODE_RSA;
    const ln = lnOf(CODE);
    const player = new Player(root, {
      title: "RSA 加密與數位簽章",
      width: 660, height: 330, wide: true,
      code: CODE,
      legend: [["active", "正在計算"], ["new", "傳送中的資料"], ["compare", "攻擊者看到的"], ["found", "成功"], ["removed", "失敗"], ["muted", "沒用到的鑰匙"]],
    });
    let mode = "enc";
    const MODES = { enc: "保密傳送", sign: "數位簽章", tamper: "簽章被竄改", privenc: "用私鑰「加密」" };

    const AX = 130, BX = 530, PY = 120, EX = 330, EY = 270;

    function frame(s, caption, line) {
      const owner = s.owner;   // 這次用到誰的金鑰
      const nodes = [
        box("alice", "Alice", AX, PY, 110, 44, s.alice || "default"),
        box("bob", "Bob", BX, PY, 110, 44, s.bob || "default"),
        box("eve", "Eve（竊聽者）", EX, EY, 150, 40, s.eve || "muted"),
        box("pub", `${owner} 公鑰 (n=${s.n}, e=${s.e})`, s.pubX, s.pubY, 230, 30, s.pubState || "default"),
        box("priv", `${owner} 私鑰 d = ${s.d}`, owner === "Alice" ? AX : BX, PY + 62, 170, 30, s.privState || "default"),
      ];
      if (s.msg) nodes.push(box("msg", s.msg, s.msgX, s.msgY, 150, 34, s.msgState || "new"));
      const edges = [{ from: "alice", to: "bob", state: "muted", dashed: true }];
      const labels = [
        txt("t1", 20, 20, `${MODES[mode]}：M = ${s.M}；${owner} 的金鑰 p = ${s.p}、q = ${s.q}、φ(n) = ${s.phi}`, "strong", "start"),
        txt("t2", 20, 46, s.calc || "", s.calcCls || "", "start"),
        txt("ch", EX, PY - 34, "公開的網路", "", "middle"),
      ];
      return { nodes, edges, pointers: [], labels, caption, line };
    }

    function run(Mraw, keyRaw) {
      const M = Number(Mraw.trim());
      const parts = keyRaw.trim().split(/[\s,]+/).map(Number);
      if (parts.length !== 3 || parts.some((x) => !Number.isInteger(x))) return { err: "金鑰請輸入三個整數 p q e，例如 7 13 5", which: "key" };
      const [p, q, e] = parts;
      if (!isPrime(p) || !isPrime(q) || p > 97 || q > 97) return { err: "p、q 要是 100 以內的質數（數字太大畫面放不下）", which: "key" };
      if (p === q) return { err: "p 和 q 要不一樣，否則 n = p² 很容易被開根號破解", which: "key" };
      const n = p * q, phi = (p - 1) * (q - 1);
      if (!(e > 1 && e < phi) || gcd(e, phi) !== 1) return { err: `e 要滿足 1 < e < φ(n) = ${phi} 且和 φ(n) 互質`, which: "key" };
      if (Mraw.trim() === "" || !Number.isInteger(M) || M < 0 || M >= n) return { err: `M 要是 0 ～ n − 1 = ${n - 1} 的整數（RSA 只能處理比 n 小的數）`, which: "m" };
      const d = modInverse(e, phi);
      const owner = mode === "enc" ? "Bob" : "Alice";
      const ox = owner === "Alice" ? AX : BX;
      const s = { M, p, q, n, e, d, phi, owner, pubX: ox, pubY: PY - 50 };
      const r = new Recorder();
      const S = (patch) => Object.assign(s, patch);

      S({ calc: `n = ${p} × ${q} = ${n}，φ(n) = ${p - 1} × ${q - 1} = ${phi}，d = e⁻¹ mod φ(n) = ${d}（${e} × ${d} = ${e * d} ≡ 1）`, privState: "active", pubState: "active", [owner === "Alice" ? "alice" : "bob"]: "active" });
      r.push(frame(s, `${owner} 產生金鑰：公開 (n, e)，d 自己保管。d 用擴展歐幾里得求出；只知道 n 和 e 的人要先把 n 分解成 p × q 才算得出 d。`, ln("long d = modInverse(e, phi);")));
      S({ privState: "default", pubState: "default", alice: "default", bob: "default" });

      if (mode === "enc") {
        S({ pubX: AX, pubY: PY - 50, pubState: "active", alice: "active", calc: `Alice 拿到 Bob 的公鑰 (${n}, ${e})` });
        r.push(frame(s, "Alice 要送秘密給 Bob：公鑰本來就是公開的，Alice 直接拿 <b>Bob 的公鑰</b>來用。（公鑰是不是真的屬於 Bob，要靠憑證確認，見下一節）", null));
        const C = modPow(M, e, n);
        S({ msg: `C = ${C}`, msgX: AX + 140, msgY: PY, calc: `C = M^e mod n = ${M}^${e} mod ${n} = ${C}`, calcCls: "strong" });
        r.push(frame(s, `Alice 加密：C = ${M}<sup>${e}</sup> mod ${n} = <b>${C}</b>。`, ln("long rsaEncrypt(long m, PublicKey pub)")));
        S({ msgX: EX, msgY: PY, msgState: "compare", eve: "compare", alice: "default", pubState: "default", calc: `Eve 看到 C = ${C} 和公鑰 (${n}, ${e})，但沒有 d`, calcCls: "" });
        r.push(frame(s, `C 在網路上傳送，Eve 攔得到 C = ${C}。她知道公鑰 (${n}, ${e})，卻不知道 d；要算出 d 得先把 n 分解成 p × q，n 有幾百位數時做不到。`, null));
        const back = modPow(C, d, n);
        S({ msgX: BX - 140, msgState: "new", eve: "muted", bob: "active", privState: "active", calc: `M = C^d mod n = ${C}^${d} mod ${n} = ${back}`, calcCls: "strong" });
        r.push(frame(s, `Bob 用<b>自己的私鑰</b>解密：${C}<sup>${d}</sup> mod ${n} = ${back}。`, ln("long rsaDecrypt(long c, PrivateKey priv)")));
        S({ msg: `M = ${back}`, msgState: "found", bob: "found", privState: "default" });
        r.push(frame(s, `Bob 得到 M = ${back}（和原文 ${M} 相同）。<b>保密用收件人的公鑰加密</b>，世界上只有收件人解得開。`, null));
      } else {
        const Sg = modPow(M, d, n);
        const sent = mode === "privenc" ? `C = ${Sg}` : `(M=${M}, S=${Sg})`;
        S({ msg: sent, msgX: AX + 150, msgY: PY, privState: "active", alice: "active",
          calc: (mode === "privenc" ? "C" : "S") + ` = M^d mod n = ${M}^${d} mod ${n} = ${Sg}`, calcCls: "strong" });
        r.push(frame(s, mode === "privenc"
          ? `Alice 想「加密」，卻用了<b>自己的私鑰</b>：C = ${M}<sup>${d}</sup> mod ${n} = ${Sg}，只送 C。`
          : `Alice 用<b>自己的私鑰</b>簽：S = ${M}<sup>${d}</sup> mod ${n} = ${Sg}，把 M 和 S 一起送出。（實際上簽的是 M 的雜湊值 H(M)，這裡直接用 M 代表）`, ln("long rsaSign(long h, PrivateKey priv)")));
        S({ privState: "default", alice: "default", msgX: EX, msgState: "compare", eve: "compare", pubX: EX, pubY: EY - 56 });
        if (mode === "privenc") {
          const got = modPow(Sg, e, n);
          S({ calc: `Eve：C^e mod n = ${Sg}^${e} mod ${n} = ${got}`, calcCls: "warn", eve: "removed" });
          r.push(frame(s, `${iconHTML("alert")} Alice 的公鑰是公開的，<b>Eve 也拿得到</b>：${Sg}<sup>${e}</sup> mod ${n} = ${got}，M 直接被看光。用私鑰加密<b>沒有保密效果</b>。`, ln("int rsaVerify(long h, long s, PublicKey pub)")));
          S({ msgX: BX - 150, msgState: "new", eve: "muted", bob: "found", pubX: BX, pubY: PY - 50, calc: `Bob：${Sg}^${e} mod ${n} = ${got}，確定是 Alice 做的`, calcCls: "strong" });
          r.push(frame(s, `Bob 一樣用 Alice 的公鑰解開。能解開代表這是持有 Alice 私鑰的人做的：私鑰運算提供的是<b>認證（authentication）</b>，這正是數位簽章的原理，不是保密。`, null));
          S({ msg: `M = ${got}`, msgState: "found" });
          r.push(frame(s, "結論：要保密，用<b>收件人的公鑰</b>；要證明身分，用<b>自己的私鑰</b>。兩個都要時，先用自己的私鑰簽，再用收件人的公鑰加密。", null));
        } else {
          let Mrecv = M;
          if (mode === "tamper") {
            Mrecv = (M + 1) % n;
            S({ msg: `(M=${Mrecv}, S=${Sg})`, msgState: "removed", eve: "removed", calc: `Eve 把 M 從 ${M} 改成 ${Mrecv}，S 沒辦法跟著改（她沒有 d）`, calcCls: "warn" });
            r.push(frame(s, `${iconHTML("alert")} Eve 在中途把 M 改成 ${Mrecv}。要讓簽章對得上，她得算 ${Mrecv}<sup>d</sup> mod ${n}，但她沒有 Alice 的私鑰，只能讓 S = ${Sg} 保持原樣。`, null));
          } else {
            S({ calc: `Eve 看得到 M = ${M}（簽章不保密），但改不了 S`, calcCls: "" });
            r.push(frame(s, `(M, S) 在網路上傳送。簽章<b>不加密</b>，Eve 看得到 M；但她算不出別的 M 對應的 S。`, null));
          }
          const v = modPow(Sg, e, n), ok = v === Mrecv;
          S({ msgX: BX - 150, msgState: "new", eve: "muted", pubX: BX, pubY: PY - 50, pubState: "active", bob: "active", calc: `Bob：S^e mod n = ${Sg}^${e} mod ${n} = ${v}，收到的 M = ${Mrecv}`, calcCls: "strong" });
          r.push(frame(s, `Bob 用 <b>Alice 的公鑰</b>驗證：${Sg}<sup>${e}</sup> mod ${n} = ${v}，和收到的 M = ${Mrecv} 比較。`, ln("int rsaVerify(long h, long s, PublicKey pub)")));
          S({ msgState: ok ? "found" : "removed", bob: ok ? "found" : "removed", pubState: "default" });
          r.push(frame(s, ok
            ? "相等，驗證通過：訊息確實是 Alice 簽的（authentication）、內容沒被改過（integrity），而且 Alice 事後不能否認（non-repudiation），因為只有她有私鑰。"
            : `${iconHTML("alert")} ${v} ≠ ${Mrecv}，驗證失敗：Bob 知道訊息被改過，丟掉它。簽章只能<b>偵測</b>竄改，不能阻止 Eve 動手。`, ok ? null : ln("int rsaVerify(long h, long s, PublicKey pub)")));
        }
      }
      return { frames: r.frames };
    }

    const mIn = ui.input(player, { value: "42", width: 64, placeholder: "M" });
    const kIn = ui.input(player, { value: "7 13 5", width: 96, placeholder: "p q e" });
    function go() {
      const res = run(mIn.value, kIn.value);
      if (res.err) {
        const el = res.which === "m" ? mIn : kIn;
        el.classList.add("is-error");
        setTimeout(() => el.classList.remove("is-error"), 700);
        player.load([{ nodes: [], labels: [], caption: `${iconHTML("alert")} ${esc(res.err)}`, line: null }], { autoplay: false });
        return;
      }
      player.load(res.frames);
    }
    ui.button(player, "執行", go);
    Object.keys(MODES).forEach((k) => ui.button(player, MODES[k], () => { mode = k; go(); }, "ghost"));
    ui.button(player, "例：p=61 q=53 e=17, M=65", () => { mIn.value = "65"; kIn.value = "61 53 17"; go(); }, "ghost");

    const demo = run(mIn.value, kIn.value).frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：Alice 把 M = 42 秘密地傳給 Bob。" + demo[0].caption;
    player.load(demo, { autoplay: false });
  });

  /* ==================================================================
     靜態圖
     ================================================================== */
  const P = (id, label, x, y, state) => ({ id, label, x, y, r: 18, state: state || "default" });

  // 圖：四種常見的攻擊手法
  figure("sec-attack-kinds", () => {
    const nodes = [], edges = [], labels = [];
    const panel = (k, ox, oy, title, cap, build) => {
      labels.push(txt("pt" + k, ox + 150, oy, title, "strong", "middle"));
      build(ox, oy);
      labels.push(txt("pc" + k, ox + 150, oy + 130, cap, "", "middle"));
    };
    panel(1, 10, 20, "(a) Masquerading 偽裝", "E 假裝是 A，騙 B 給權限", (x, y) => {
      nodes.push(P("a1", "A", x + 40, y + 50, "muted"), P("b1", "B", x + 260, y + 50), P("e1", "E", x + 150, y + 82, "removed"));
      edges.push({ from: "e1", to: "b1", directed: true, state: "removed" });
      labels.push(txt("q1", x + 150, y + 40, "「我是 A」", "warn", "middle"));
    });
    panel(2, 340, 20, "(b) Replay 重送", "E 錄下合法訊息，之後原封不動再送", (x, y) => {
      nodes.push(P("a2", "A", x + 40, y + 50), P("b2", "B", x + 260, y + 50), P("e2", "E", x + 150, y + 82, "removed"));
      edges.push({ from: "a2", to: "b2", directed: true, state: "default" }, { from: "e2", to: "b2", directed: true, state: "removed", dashed: true });
      labels.push(txt("q2", x + 150, y + 32, "「轉帳 100」", "", "middle"));
    });
    panel(3, 10, 178, "(c) Man-in-the-Middle 中間人", "E 夾在中間，兩邊都以為在跟對方講話", (x, y) => {
      nodes.push(P("a3", "A", x + 40, y + 50), P("e3", "E", x + 150, y + 50, "removed"), P("b3", "B", x + 260, y + 50));
      edges.push({ from: "a3", to: "e3", directed: true, state: "removed" }, { from: "e3", to: "b3", directed: true, state: "removed" });
      labels.push(txt("q3", x + 150, y + 86, "可以偷看、竄改", "warn", "middle"));
    });
    panel(4, 340, 178, "(d) Denial of Service 阻斷服務", "灌爆資源，正常使用者 U 擠不進去", (x, y) => {
      nodes.push(P("s4", "S", x + 260, y + 60, "removed"), P("u4", "U", x + 170, y + 106, "muted"));
      [32, 68, 104].forEach((dy, i) => { const z = "z" + i; nodes.push(Object.assign(P(z, "E", x + 50, y + dy, "removed"), { r: 16 })); edges.push({ from: z, to: "s4", directed: true, state: "removed" }); });
      edges.push({ from: "u4", to: "s4", directed: true, state: "muted", dashed: true });
    });
    return { width: 660, height: 330, nodes, edges, labels };
  });

  // 圖：stack frame 三種狀態對照
  figure("sec-stack-compare", () => {
    const nodes = [], labels = [];
    const cols = [
      { x: 110, title: "(a) 正常", rows: [["參數 str", "default"], ["return address", "default"], ["saved fp", "default"], ["buffer[8]：\"hello\"", "new"]] },
      { x: 330, title: "(b) 16 個 A、沒 canary", rows: [["參數：低位被 '\\0' 蓋", "removed"], ["ret = 0x41414141", "removed"], ["saved fp = AAAA", "removed"], ["buffer：AAAAAAAA", "new"]] },
      { x: 550, title: "(c) 16 個 A、有 canary", rows: [["參數 str", "default"], ["ret：低位被 '\\0' 蓋", "removed"], ["saved fp = AAAA", "removed"], ["canary = AAAA → 偵測到", "compare"], ["buffer：AAAAAAAA", "new"]] },
    ];
    cols.forEach((c, ci) => {
      labels.push(txt("h" + ci, c.x, 20, c.title, "strong", "middle"));
      const n = c.rows.length;
      c.rows.forEach(([lab, st], ri) => nodes.push(box(`c${ci}r${ri}`, lab, c.x, 56 + (ri + (5 - n)) * 42, 196, 34, st)));
    });
    labels.push(txt("note", 330, 260, "上方是高位址。字串從最下面的 buffer 往上寫：", "", "middle"));
    labels.push(txt("note2", 330, 282, "寫過頭先碰到 canary（有的話）、saved fp，然後才是 return address", "", "middle"));
    return { width: 660, height: 298, nodes, edges: [], labels };
  });

  // 圖：NX 與 ASLR
  figure("sec-nx-aslr", () => {
    const nodes = [], labels = [];
    const segs = [["stack  rw-", "removed"], ["共享函式庫 libc  r-x", "default"], ["heap  rw-", "removed"], ["data  rw-", "removed"], ["text（程式碼）r-x", "found"]];
    const runs = [{ x: 130, t: "第 1 次執行", addr: ["0x7ffc4460…", "0x7f8b71a8…", "0x00e7a000", "0x0060b000", "0x00400000"] },
                  { x: 430, t: "第 2 次執行（ASLR）", addr: ["0x7ffd1b28…", "0x7f3c0e55…", "0x01c9f000", "0x0060b000", "0x00400000"] }];
    runs.forEach((r, ri) => {
      labels.push(txt("t" + ri, r.x, 18, r.t, "strong", "middle"));
      segs.forEach(([s, st], k) => {
        nodes.push(box(`s${ri}${k}`, s, r.x, 54 + k * 44, 176, 34, st));
        labels.push(txt(`a${ri}${k}`, r.x + 96, 54 + k * 44, r.addr[k], "", "start"));
      });
    });
    labels.push(txt("n1", 330, 270, "NX：可寫（w）的區域都不可執行（沒有 x）；ASLR：stack、heap、函式庫的起點每次都不同", "", "middle"));
    labels.push(txt("n2", 330, 292, "（text、data 沒有編成 PIE 時位置固定，這也是攻擊者常利用的地方）", "", "middle"));
    return { width: 660, height: 306, nodes, edges: [], labels };
  });

  // 圖：對稱與非對稱加密
  figure("sec-sym-asym", () => {
    const nodes = [
      box("a1", "Alice", 70, 60, 90, 36), box("e1", "E(K, M)", 230, 60, 110, 36, "active"), box("d1", "D(K, C)", 430, 60, 110, 36, "active"), box("b1", "Bob", 590, 60, 90, 36),
      box("k1", "同一把 K（事先祕密分享）", 330, 112, 240, 30, "compare"),
      box("a2", "Alice", 70, 200, 90, 36), box("e2", "E(Bob 公鑰, M)", 230, 200, 140, 36, "active"), box("d2", "D(Bob 私鑰, C)", 430, 200, 140, 36, "active"), box("b2", "Bob", 590, 200, 90, 36),
      box("k2", "Bob 公鑰：公開", 230, 252, 170, 30, "found"), box("k3", "Bob 私鑰：只有 Bob 有", 450, 252, 190, 30, "removed"),
    ];
    const edges = [["a1", "e1"], ["e1", "d1"], ["d1", "b1"], ["a2", "e2"], ["e2", "d2"], ["d2", "b2"]].map(([f, t]) => ({ from: f, to: t, directed: true }));
    edges.push({ from: "k1", to: "e1", dashed: true }, { from: "k1", to: "d1", dashed: true }, { from: "k2", to: "e2", dashed: true }, { from: "k3", to: "d2", dashed: true });
    const labels = [txt("t1", 20, 18, "(a) 對稱式：加解密用同一把 key，快，但 key 要先安全地送到對方手上", "strong", "start"),
      txt("t2", 20, 158, "(b) 非對稱式：公鑰加密、私鑰解密，不用事先分享祕密，但慢很多", "strong", "start"),
      txt("c1", 330, 46, "C", "", "middle"), txt("c2", 330, 186, "C", "", "middle")];
    return { width: 660, height: 280, nodes, edges, labels };
  });

  // 圖：數位簽章的產生與驗證
  figure("sec-sign-flow", () => {
    const nodes = [
      box("m1", "M", 60, 70, 70, 36), box("h1", "Hash", 170, 70, 80, 36, "compare"), box("hm1", "H(M)", 290, 70, 90, 36),
      box("sk", "Alice 私鑰運算", 440, 70, 140, 36, "active"), box("s1", "簽章 S", 592, 70, 90, 36, "new"),
      box("m2", "收到的 M", 60, 200, 100, 36), box("h2", "Hash", 170, 200, 80, 36, "compare"), box("hm2", "H(M)", 270, 200, 80, 36),
      box("r2", "還原值", 410, 200, 90, 36), box("pk", "Alice 公鑰運算", 410, 260, 140, 32, "found"), box("s2", "收到的 S", 592, 200, 100, 36, "new"),
    ];
    const E = (f, t, o) => Object.assign({ from: f, to: t, directed: true }, o || {});
    const edges = [E("m1", "h1"), E("h1", "hm1"), E("hm1", "sk"), E("sk", "s1"), E("m1", "m2", { dashed: true }), E("s1", "s2", { dashed: true }),
      E("m2", "h2"), E("h2", "hm2"), E("s2", "pk"), E("pk", "r2"), { from: "hm2", to: "r2", state: "compare" }];
    const labels = [txt("t1", 20, 22, "Alice 簽章：只有她有私鑰，所以只有她做得出 S", "strong", "start"),
      txt("t2", 20, 146, "Bob 驗證：任何人都能用 Alice 的公鑰做", "strong", "start"),
      txt("send", 330, 120, "送出 (M, S)，M 本身沒有加密", "", "middle"),
      txt("cmp", 340, 168, "相等才通過", "strong", "middle")];
    return { width: 660, height: 290, nodes, edges, labels };
  });

  // 圖：中間人換公鑰 vs 憑證
  figure("sec-cert-mitm", () => {
    const nodes = [
      box("a1", "Alice", 70, 70, 90, 36), box("e1", "Eve", 330, 70, 90, 36, "removed"), box("b1", "Bob", 590, 70, 90, 36),
      box("a2", "Alice", 70, 220, 90, 36), box("c2", "CA", 330, 170, 90, 36, "found"), box("b2", "Bob", 590, 220, 90, 36),
      box("cert", "憑證：Bob 的公鑰＋CA 的簽章", 330, 240, 250, 34, "found"),
    ];
    const edges = [{ from: "b1", to: "e1", directed: true, state: "default" }, { from: "e1", to: "a1", directed: true, state: "removed" },
      { from: "c2", to: "cert", directed: true, state: "found" }, { from: "b2", to: "cert", directed: true }, { from: "cert", to: "a2", directed: true, state: "found" }];
    const labels = [txt("t1", 20, 18, "(a) 沒有憑證：Eve 把 Bob 的公鑰換成自己的，Alice 用「Eve 的公鑰」加密", "strong", "start"),
      txt("e", 460, 50, "Bob 公鑰", "", "middle"), txt("f", 200, 50, "Eve 公鑰（冒充）", "warn", "middle"),
      txt("t2", 20, 132, "(b) 有 CA：Alice 用內建的 CA 公鑰驗證憑證簽章，Eve 換掉公鑰就驗不過", "strong", "start")];
    return { width: 660, height: 270, nodes, edges, labels };
  });

  // 圖：salt
  figure("sec-salt", () => {
    const nodes = [], labels = [];
    const xs = [90, 220, 470];
    ["使用者", "salt（明文存）", "hash(salt + 密碼)"].forEach((h, k) => labels.push(txt("h" + k, xs[k], 18, h, "strong", "middle")));
    [["alice", "x7", "867C2367"], ["bob", "Q2", "8B699C55"]].forEach((r, i) => r.forEach((c, k) =>
      nodes.push(box(`r${i}c${k}`, c, xs[k], 56 + i * 48, k === 2 ? 220 : 110, 36, k === 1 ? "compare" : k === 2 ? "found" : "default"))));
    labels.push(txt("n1", 330, 160, "兩人的密碼都是 123456，因為 salt 不同，存下來的 hash 完全不一樣", "", "middle"));
    labels.push(txt("n2", 330, 184, "攻擊者偷到檔案也看不出誰的密碼相同，預先算好的 hash 表（rainbow table）也要依每個 salt 重算", "", "middle"));
    return { width: 660, height: 200, nodes, edges: [], labels };
  });

  // 圖：防火牆與 DMZ
  figure("sec-firewall-dmz", () => {
    const nodes = [box("net", "Internet", 70, 125, 110, 40), box("fw", "Firewall", 230, 125, 110, 44, "active"),
      box("dmz", "DMZ：Web、Mail", 520, 50, 200, 40, "compare"), box("in", "公司內部網路", 520, 200, 200, 40, "found")];
    const edges = [{ from: "net", to: "fw", directed: true }, { from: "fw", to: "dmz", directed: true, state: "compare" },
      { from: "fw", to: "in", directed: true, state: "removed", dashed: true }];
    const labels = [txt("l1", 520, 86, "允許：外 → DMZ 的 80／443", "", "middle"), txt("l2", 330, 196, "禁止：外 → 內", "warn", "middle"),
      txt("l3", 508, 125, "DMZ → 內：只開少數必要連線", "", "end"), txt("l4", 330, 246, "DMZ 被攻破，攻擊者也還隔著一道防火牆才進得了內部網路", "", "middle")];
    return { width: 660, height: 262, nodes, edges, labels };
  });
})();
