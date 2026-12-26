/* =====================================================================
   System Calls and OS Structures（系統呼叫與作業系統結構）主題的視覺化
   - os-structures-compare  : 同一個 read()／getpid() 在 monolithic、layered、microkernel、
                              loadable modules 下逐步經過哪些元件，累計模式切換、訊息、層間呼叫，
                              最後並排比較
   - os-structures-classify : system call 分類測驗：挑一個函式（或自己輸入），看它屬於哪一類、
                              POSIX 與 Win32 的名稱
   - 靜態圖：os-structures-services、os-structures-api、os-structures-microkernel、
             os-structures-modules、os-structures-vm-stacks
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/os-structures.c 原封不動取出
  const CODE_CMP = [
    "typedef struct { int modeSwitch, msgs, calls, ctxSwitch; } Cost;",
    "",
    "void trapIn(Cost *c)  { c->modeSwitch++; }      /* user → kernel */",
    "void trapOut(Cost *c) { c->modeSwitch++; }      /* kernel → user */",
    "",
    "/* monolithic：kernel 內部都是普通函式呼叫 */",
    "void monoDriver(Cost *c) { c->calls++; }         /* 對磁碟控制器下命令 */",
    "void monoFs(Cost *c, int cached) {",
    "  c->calls++;                                    /* 檔案系統：先查 buffer cache */",
    "  if (!cached) monoDriver(c);                    /* 沒命中才叫 driver */",
    "}",
    "Cost monoRead(int cached) {",
    "  Cost c = { 0, 0, 0, 0 };",
    "  trapIn(&c);                                    /* syscall 進 kernel */",
    "  c.calls++;                                     /* system-call interface → sys_read */",
    "  monoFs(&c, cached);",
    "  trapOut(&c);                                   /* 回傳，回 user */",
    "  return c;",
    "}",
    "Cost monoGetpid(void) {",
    "  Cost c = { 0, 0, 0, 0 };",
    "  trapIn(&c);",
    "  c.calls++;                                     /* sys_getpid：直接讀 PCB */",
    "  trapOut(&c);",
    "  return c;",
    "}",
    "",
    "/* layered：L5 使用者、L4 檔案系統、L3 I/O 緩衝、L2 記憶體、L1 CPU 排程、L0 硬體 */",
    "#define TOP 5",
    "Cost layeredRead(int target) {                   /* target：最低要用到哪一層 */",
    "  Cost c = { 0, 0, 0, 0 };",
    "  trapIn(&c);",
    "  for (int k = TOP - 1; k >= target && k >= 1; k--)",
    "    c.calls++;                                   /* 每層只能呼叫下一層：一層一層往下 */",
    "  trapOut(&c);",
    "  return c;",
    "}",
    "",
    "/* microkernel：檔案系統、driver 都是 user space 的 server，靠 kernel 轉送訊息 */",
    "void sendMsg(Cost *c) {",
    "  c->modeSwitch += 2;                            /* 送出：user → kernel；遞送：kernel → 對方 user */",
    "  c->msgs++;",
    "  c->ctxSwitch++;                                /* 換到接收的那個 process 執行 */",
    "}",
    "Cost microRead(int cached) {",
    "  Cost c = { 0, 0, 0, 0 };",
    "  sendMsg(&c);                                   /* app → file server：請求 */",
    "  if (!cached) {",
    "    sendMsg(&c);                                 /* file server → disk driver */",
    "    sendMsg(&c);                                 /* disk driver → file server：資料好了 */",
    "  }",
    "  sendMsg(&c);                                   /* file server → app：回覆 */",
    "  return c;",
    "}",
    "Cost microGetpid(void) {                         /* 行程資訊由 microkernel 自己維護時 */",
    "  Cost c = { 0, 0, 0, 0 };",
    "  trapIn(&c);                                    /* kernel call，不必找 server */",
    "  trapOut(&c);",
    "  return c;",
    "}"
  ];
  const CODE_CLS = [
    "enum Cat { PROC, FILEM, DEV, INFO, COMM, PROT, LIB };",
    "const char *CAT_NAME[] = { \"行程控制\", \"檔案管理\", \"裝置管理\", \"資訊維護\", \"通訊\", \"保護\", \"不是 system call\" };",
    "",
    "typedef struct { const char *name; enum Cat cat; const char *posix; const char *win32; } SysEntry;",
    "",
    "const SysEntry TABLE[] = {",
    "  { \"fork\",     PROC,  \"fork()\",       \"CreateProcess()\" },",
    "  { \"exec\",     PROC,  \"execve()\",     \"CreateProcess()\" },",
    "  { \"exit\",     PROC,  \"exit()\",       \"ExitProcess()\" },",
    "  { \"wait\",     PROC,  \"wait()\",       \"WaitForSingleObject()\" },",
    "  { \"kill\",     PROC,  \"kill()\",       \"TerminateProcess()\" },",
    "  { \"brk\",      PROC,  \"brk()\",        \"VirtualAlloc()\" },",
    "  { \"open\",     FILEM, \"open()\",       \"CreateFile()\" },",
    "  { \"read\",     FILEM, \"read()\",       \"ReadFile()\" },",
    "  { \"write\",    FILEM, \"write()\",      \"WriteFile()\" },",
    "  { \"close\",    FILEM, \"close()\",      \"CloseHandle()\" },",
    "  { \"lseek\",    FILEM, \"lseek()\",      \"SetFilePointer()\" },",
    "  { \"unlink\",   FILEM, \"unlink()\",     \"DeleteFile()\" },",
    "  { \"ioctl\",    DEV,   \"ioctl()\",      \"DeviceIoControl()\" },",
    "  { \"getpid\",   INFO,  \"getpid()\",     \"GetCurrentProcessId()\" },",
    "  { \"alarm\",    INFO,  \"alarm()\",      \"SetTimer()\" },",
    "  { \"sleep\",    INFO,  \"sleep()\",      \"Sleep()\" },",
    "  { \"pipe\",     COMM,  \"pipe()\",       \"CreatePipe()\" },",
    "  { \"shm_open\", COMM,  \"shm_open()\",   \"CreateFileMapping()\" },",
    "  { \"shmget\",   COMM,  \"shmget()\",     \"CreateFileMapping()\" },",
    "  { \"mmap\",     COMM,  \"mmap()\",       \"MapViewOfFile()\" },",
    "  { \"chmod\",    PROT,  \"chmod()\",      \"SetFileSecurity()\" },",
    "  { \"umask\",    PROT,  \"umask()\",      \"InitializeSecurityDescriptor()\" },",
    "  { \"chown\",    PROT,  \"chown()\",      \"SetSecurityDescriptorGroup()\" },",
    "  { \"printf\",   LIB,   \"printf()\",     \"（C 函式庫，內部呼叫 write）\" },",
    "  { \"malloc\",   LIB,   \"malloc()\",     \"（C 函式庫，不夠時才呼叫 brk/mmap）\" },",
    "  { \"strlen\",   LIB,   \"strlen()\",     \"（純函式庫，不進 kernel）\" },",
    "};",
    "const int NTABLE = (int)(sizeof TABLE / sizeof TABLE[0]);",
    "",
    "const SysEntry *classify(const char *name) {",
    "  for (int i = 0; i < NTABLE; i++)          /* 依名稱查表 */",
    "    if (strcmp(TABLE[i].name, name) == 0)",
    "      return &TABLE[i];",
    "  return NULL;                               /* 查不到：不在表中 */",
    "}"
  ];
  // 用內容找行號；lnIn 從某一行（例如函式開頭）之後開始找
  const lnOf = (code, s) => code.findIndex((l) => l.includes(s)) + 1;
  const lnIn = (code, from, s) => {
    const i = code.findIndex((l) => l.includes(from));
    const j = code.findIndex((l, k) => k >= i && l.includes(s));
    return j + 1;
  };
  const lc = (s) => lnOf(CODE_CMP, s);
  const lcIn = (f, s) => lnIn(CODE_CMP, f, s);

  // ===================== 靜態圖 =====================
  figure("os-structures-services", () => {
    const sv = [["程式執行", 95], ["I/O 操作", 255], ["檔案系統", 415], ["通訊", 575]];
    const sv2 = [["錯誤偵測", 95], ["資源配置", 255], ["記帳／日誌", 415], ["保護與安全", 575]];
    return {
      width: 680, height: 330,
      nodes: [
        { id: "u", label: "使用者與其他系統程式", x: 340, y: 30, shape: "box", w: 620, h: 34, state: "compare" },
        { id: "gui", label: "GUI", x: 175, y: 82, shape: "box", w: 150, h: 32, state: "compare" },
        { id: "tch", label: "觸控", x: 340, y: 82, shape: "box", w: 150, h: 32, state: "compare" },
        { id: "cli", label: "CLI（shell）", x: 505, y: 82, shape: "box", w: 150, h: 32, state: "compare" },
        { id: "sc", label: "System Calls（程式進 kernel 的唯一入口）", x: 340, y: 136, shape: "box", w: 620, h: 34, state: "active" },
        ...sv.map(([t, x], i) => ({ id: "s" + i, label: t, x, y: 190, shape: "box", w: 140, h: 32, state: "found" })),
        ...sv2.map(([t, x], i) => ({ id: "t" + i, label: t, x, y: 236, shape: "box", w: 140, h: 32, state: i ? "new" : "found" })),
        { id: "hw", label: "硬體", x: 340, y: 300, shape: "box", w: 620, h: 34, state: "default" },
      ],
      labels: [
        { id: "l3", x: 340, y: 266, text: "綠色：方便使用者；紫色：讓系統本身有效率、安全地運作", anchor: "middle" },
      ],
    };
  });

  figure("os-structures-api", () => ({
    width: 720, height: 290,
    nodes: [
      { id: "app", label: "fd = open(\"a.txt\", O_RDONLY)", x: 150, y: 60, shape: "box", w: 260, h: 40, state: "compare" },
      { id: "lib", label: "libc 的 open()", x: 520, y: 60, shape: "box", w: 220, h: 40, state: "compare", sub: "編號 2 放進 rax，再執行 syscall" },
      { id: "sci", label: "system-call interface", x: 520, y: 190, shape: "box", w: 220, h: 40, state: "active", sub: "用編號查表：table[2]" },
      { id: "fn", label: "sys_open()", x: 150, y: 190, shape: "box", w: 260, h: 40, state: "found", sub: "檢查權限、配置 fd" },
    ],
    edges: [
      { from: "app", to: "lib", directed: true }, { from: "lib", to: "sci", directed: true },
      { from: "sci", to: "fn", directed: true }, { from: "fn", to: "app", directed: true, dashed: true },
    ],
    labels: [
      { id: "um", x: 10, y: 14, text: "USER MODE", anchor: "start", cls: "title" },
      { id: "km", x: 10, y: 276, text: "KERNEL MODE", anchor: "start", cls: "title" },
      { id: "rt", x: 160, y: 125, text: "回傳 fd（或 −1 與 errno）", anchor: "start" },
      { id: "apil", x: 290, y: 30, text: "程式設計師看到的 API（POSIX）", anchor: "end" },
      { id: "tr", x: 532, y: 125, text: "trap：mode bit 1 → 0", anchor: "start", cls: "warn" },
    ],
  }));

  figure("os-structures-microkernel", () => ({
    width: 700, height: 300,
    nodes: [
      { id: "app", label: "應用程式", x: 110, y: 70, shape: "box", w: 150, h: 44, state: "compare" },
      { id: "fs", label: "file server", x: 350, y: 70, shape: "box", w: 150, h: 44, state: "found" },
      { id: "drv", label: "device driver", x: 590, y: 70, shape: "box", w: 150, h: 44, state: "found" },
      { id: "mk", label: "Microkernel：IPC、排程、低階記憶體管理", x: 350, y: 190, shape: "box", w: 630, h: 46, state: "active" },
      { id: "hw", label: "硬體", x: 350, y: 270, shape: "box", w: 630, h: 34, state: "default" },
    ],
    edges: [
      { from: "app", to: "mk", directed: true, dashed: true }, { from: "mk", to: "fs", directed: true, dashed: true },
      { from: "fs", to: "mk", directed: true, dashed: true }, { from: "mk", to: "drv", directed: true, dashed: true },
    ],
    labels: [
      { id: "um", x: 10, y: 22, text: "USER MODE", anchor: "start", cls: "title" },
      { id: "km", x: 10, y: 152, text: "KERNEL MODE", anchor: "start", cls: "title" },
      { id: "m1", x: 175, y: 140, text: "訊息 1", anchor: "middle", cls: "warn" },
      { id: "m2", x: 530, y: 140, text: "訊息 2", anchor: "middle", cls: "warn" },
      { id: "n", x: 590, y: 22, text: "server 都是 user process", anchor: "middle" },
    ],
  }));

  figure("os-structures-modules", () => {
    const M = [
      ["m0", "排程類別", 110, 50], ["m1", "檔案系統", 350, 36], ["m2", "新的 system call", 590, 50],
      ["m3", "執行檔格式", 110, 210], ["m4", "device driver", 350, 224], ["m5", "其他（網路協定…）", 590, 210],
    ];
    return {
      width: 700, height: 260,
      nodes: [
        { id: "core", label: "核心 kernel（常駐）", x: 350, y: 130, shape: "box", w: 200, h: 50, state: "active" },
        ...M.map(([id, label, x, y]) => ({ id, label, x, y, shape: "box", w: 180, h: 38, state: "found" })),
      ],
      edges: M.map(([id]) => ({ from: "core", to: id })),
      labels: [
        { id: "a", x: 10, y: 130, text: "insmod 載入", anchor: "start", cls: "ok" },
        { id: "b", x: 690, y: 130, text: "rmmod 卸載", anchor: "end", cls: "warn" },
      ],
    };
  });

  figure("os-structures-vm-stacks", () => {
    const B = (id, label, x, y, w, state) => ({ id, label, x, y, shape: "box", w, h: 36, state });
    const Y = (i) => 255 - i * 46;
    return {
      width: 760, height: 320,
      nodes: [
        B("a0", "硬體", 130, Y(0), 220, "default"), B("a1", "Type 1 hypervisor", 130, Y(1), 220, "active"),
        B("a2", "guest A", 73, Y(2), 106, "compare"), B("a3", "guest B", 187, Y(2), 106, "compare"),
        B("a4", "app", 73, Y(3), 106, "compare"), B("a5", "app", 187, Y(3), 106, "compare"),
        B("b0", "硬體", 380, Y(0), 220, "default"), B("b1", "host OS", 380, Y(1), 220, "found"),
        B("b2", "hypervisor", 340, Y(2), 140, "active"), B("b3", "guest OS", 340, Y(3), 140, "compare"),
        B("b4", "app", 340, Y(4), 140, "compare"), B("b5", "app", 455, Y(2), 70, "found"),
        B("c0", "硬體", 630, Y(0), 220, "default"), B("c1", "host OS（共用 kernel）", 630, Y(1), 220, "found"),
        B("c2", "container engine", 630, Y(2), 220, "active"),
        B("c3", "libs + app", 573, Y(3), 106, "compare"), B("c4", "libs + app", 687, Y(3), 106, "compare"),
      ],
      labels: [
        { id: "t1", x: 130, y: 20, text: "Type 1（bare-metal）", anchor: "middle", cls: "title" },
        { id: "t2", x: 380, y: 20, text: "Type 2（hosted）", anchor: "middle", cls: "title" },
        { id: "t3", x: 630, y: 20, text: "Container", anchor: "middle", cls: "title" },
        { id: "e1", x: 130, y: 300, text: "每個 guest 有自己的 kernel", anchor: "middle" },
        { id: "e2", x: 380, y: 300, text: "hypervisor 是 host 上的程式", anchor: "middle" },
        { id: "e3", x: 630, y: 300, text: "沒有 guest kernel", anchor: "middle", cls: "warn" },
      ],
    };
  });

  // ===================== os-structures-compare =====================
  const STRUCT = {
    mono: "Monolithic", modules: "Loadable Modules", layered: "Layered", micro: "Microkernel",
  };
  const REQ = {
    disk: "read()：資料要從磁碟讀",
    cache: "read()：資料已在快取",
    getpid: "getpid()",
  };
  // 每種結構的元件位置（W = 760 的畫面左側 0～540）
  const LAYOUT = {
    mono: {
      app: ["應用程式", 270, 62, 300, "compare"], lib: ["libc 包裝", 270, 112, 300, "compare"],
      sci: ["system-call interface", 270, 190, 300, "default"], fs: ["檔案系統（buffer cache）", 270, 245, 300, "default"],
      drv: ["磁碟 driver", 270, 300, 300, "default"], disk: ["磁碟", 270, 385, 300, "default"],
    },
    modules: {
      app: ["應用程式", 270, 62, 300, "compare"], lib: ["libc 包裝", 270, 112, 300, "compare"],
      sci: ["核心：system-call interface", 270, 190, 300, "default"], fs: ["ext4 模組（.ko）", 270, 245, 300, "default"],
      drv: ["磁碟 driver 模組（.ko）", 270, 300, 300, "default"], disk: ["磁碟", 270, 385, 300, "default"],
    },
    layered: {
      app: ["L5 使用者程式", 270, 80, 340, "compare"], l4: ["L4 檔案系統", 270, 180, 340, "default"],
      l3: ["L3 I/O 緩衝與裝置管理", 270, 225, 340, "default"], l2: ["L2 記憶體管理", 270, 270, 340, "default"],
      l1: ["L1 CPU 排程（PCB）", 270, 315, 340, "default"], disk: ["L0 硬體（磁碟）", 270, 385, 340, "default"],
    },
    micro: {
      app: ["應用程式", 90, 80, 150, "compare"], fs: ["file server", 270, 80, 150, "found"],
      drv: ["disk driver", 450, 80, 150, "found"], mk: ["Microkernel：IPC、排程、記憶體", 270, 250, 500, "default"],
      disk: ["磁碟", 450, 385, 150, "default"],
    },
  };
  const ZERO = () => ({ ms: 0, msg: 0, call: 0, ctx: 0 });

  // 每一步：[元件 id 或 {x,y}, 權杖文字, 增加的計數, 說明, 程式碼行]
  function steps(st, rq) {
    const S = [];
    const add = (at, tok, inc, cap, line) => S.push({ at, tok, inc: inc || {}, cap, line });
    if (st === "mono" || st === "modules") {
      const fnL = rq === "getpid" ? "Cost monoGetpid" : "Cost monoRead";
      const mod = st === "modules";
      add("app", "req", null, rq === "getpid" ? "應用程式呼叫 <code>getpid()</code>。" : `應用程式呼叫 <code>read(fd, buf, 4096)</code>${rq === "disk" ? "，資料不在記憶體，要讀磁碟" : "，資料已經在 buffer cache"}。` +
        (mod ? "這裡的檔案系統和 driver 是開機後才載入的模組。" : "所有 kernel 元件都在同一個 kernel 位址空間。"), lcIn(fnL, "Cost c"));
      add("lib", "req", null, "libc 的包裝函式把 system call 編號和參數放進暫存器（流程見中斷與雙重模式頁），準備 trap。", lcIn(fnL, "trapIn"));
      add("sci", "req", { ms: 1 }, "執行 syscall 指令：<b>user → kernel</b>，模式切換第 1 次。", lcIn(fnL, "trapIn"));
      if (rq === "getpid") {
        add("sci", "PCB", { call: 1 }, "system-call interface 查表呼叫 <code>sys_getpid()</code>，直接讀目前 process 的 PCB：kernel 內一次普通函式呼叫。", lc("sys_getpid：直接讀 PCB"));
      } else {
        add("sci", "req", { call: 1 }, "system-call interface 用編號查表，呼叫 <code>sys_read()</code>：kernel 內的普通函式呼叫。", lc("system-call interface → sys_read"));
        add("fs", "req", { call: 1 }, (mod ? "呼叫 ext4 模組的函式。模組雖然是後來載入的，但已經連結進 kernel 位址空間，<b>呼叫方式和 kernel 自己的函式一樣</b>，不需要訊息。" : "呼叫檔案系統，") + `查 buffer cache：${rq === "disk" ? "沒命中" : "<b>命中</b>"}。`, lc("檔案系統：先查 buffer cache"));
        if (rq === "disk") {
          add("drv", "req", { call: 1 }, `沒命中才呼叫${mod ? " driver 模組" : " disk driver"}，一樣只是函式呼叫。`, lc("沒命中才叫 driver"));
          add("disk", "I/O", null, "driver 對磁碟控制器下命令。等待磁碟的時間三種結構都一樣，這裡不計。", lc("對磁碟控制器下命令"));
          add("fs", "data", null, "資料進到 buffer cache，檔案系統把它複製到 user 的 buf。", lc("沒命中才叫 driver"));
        } else add("fs", "data", null, "直接從 buffer cache 複製到 user 的 buf。", lc("檔案系統：先查 buffer cache"));
      }
      add("app", "ret", { ms: 1 }, "回傳結果，<b>kernel → user</b>，模式切換第 2 次。", rq === "getpid" ? lcIn(fnL, "trapOut") : lc("回傳，回 user"));
    } else if (st === "layered") {
      const target = rq === "cache" ? 3 : 1;
      const names = { 4: "L4 檔案系統", 3: "L3 I/O 緩衝", 2: "L2 記憶體管理", 1: "L1 CPU 排程" };
      const why = {
        4: rq === "getpid" ? "L4 沒有 PCB，只能往下一層問" : "檔案系統把檔案位置換成區塊編號",
        3: rq === "cache" ? "查 I/O 緩衝：<b>命中</b>，不必再往下" : rq === "getpid" ? "L3 也沒有，繼續往下" : "查 I/O 緩衝：沒命中",
        2: rq === "getpid" ? "L2 也沒有，繼續往下" : "要確認 buf 所在的頁在記憶體、配置 I/O 用的緩衝區",
        1: rq === "getpid" ? "PCB 在 L1：終於拿到 pid" : "嚴格分層下要碰硬體，還得經過 L1（發出 I/O 的 process 要被排程器 block）",
      };
      add("app", "req", null, `L5 的使用者程式呼叫 ${rq === "getpid" ? "<code>getpid()</code>" : "<code>read()</code>"}。規則：<b>每一層只能使用比它低一層的服務</b>。`, lc("Cost layeredRead"));
      add("l4", "req", { ms: 1, call: 1 }, `trap 進 kernel（模式切換 1），進入 L4（層間呼叫 1）：${why[4]}。`, lcIn("Cost layeredRead", "trapIn"));
      for (let k = 3; k >= target; k--) {
        add("l" + k, "req", { call: 1 }, `${names[k + 1]} → ${names[k]}（層間呼叫 ${5 - k}）：${why[k]}。`, lc("每層只能呼叫下一層"));
      }
      if (rq === "disk") add("disk", "I/O", null, "到 L0 硬體：對磁碟下命令。等待時間不計。", lc("每層只能呼叫下一層"));
      add("app", "ret", { ms: 1 }, "結果一層一層往上回傳，最後 <b>kernel → user</b>（模式切換 2）。", lcIn("Cost layeredRead", "trapOut"));
    } else {
      const mk = (x) => ({ x, y: 250 });
      if (rq === "getpid") {
        add("app", "req", null, "應用程式呼叫 <code>getpid()</code>。假設 PCB 由 microkernel 自己維護（行程管理是 microkernel 的基本功能之一）。", lcIn("Cost microGetpid", "Cost c"));
        add(mk(90), "req", { ms: 1 }, "kernel call：<b>user → kernel</b>（模式切換 1），microkernel 直接讀 PCB，不必找任何 server。", lcIn("Cost microGetpid", "trapIn"));
        add("app", "ret", { ms: 1 }, "回 user（模式切換 2）。只要不用 server，microkernel 的成本和 monolithic 一樣；若像 MINIX 把行程資訊放在 user space 的 process manager，就變成 2 則訊息、4 次模式切換。", lcIn("Cost microGetpid", "trapOut"));
      } else {
        add("app", "req", null, "file server 和 disk driver 都是 <b>user space 的 process</b>，kernel 只負責 IPC、排程、低階記憶體管理。應用程式要讀檔，只能送訊息給 file server。", lc("Cost microRead"));
        add(mk(90), "msg", { ms: 1 }, "<code>send()</code> 本身是 system call：<b>user → kernel</b>（模式切換 1），kernel 收下訊息。", lc("送出：user → kernel"));
        add("fs", "msg", { ms: 1, msg: 1, ctx: 1 }, "kernel 把訊息複製給 file server、切換到它執行：<b>kernel → user</b>（模式切換 2）、訊息 1、context switch 1。", lc("換到接收的那個 process"));
        if (rq === "disk") {
          add("fs", "msg", null, "file server 查自己的 cache：沒命中，要請 disk driver 讀。", lc("if (!cached)"));
          add(mk(270), "msg", { ms: 1 }, "file server 送訊息給 driver：再進 kernel（模式切換 3）。", lc("file server → disk driver"));
          add("drv", "msg", { ms: 1, msg: 1, ctx: 1 }, "kernel 遞送給 disk driver server（模式切換 4、訊息 2、context switch 2）。", lc("file server → disk driver"));
          add("disk", "I/O", null, "driver 用映射到自己位址空間的裝置暫存器下命令（這裡假設不必再呼叫 kernel）。等待時間不計。", lc("file server → disk driver"));
          add(mk(450), "msg", { ms: 1 }, "driver 回覆「資料好了」：進 kernel（模式切換 5）。", lc("disk driver → file server"));
          add("fs", "data", { ms: 1, msg: 1, ctx: 1 }, "遞送給 file server（模式切換 6、訊息 3、context switch 3）。", lc("disk driver → file server"));
        } else add("fs", "data", null, "file server 查自己的 cache：<b>命中</b>。", lc("if (!cached)"));
        add(mk(270), "data", { ms: 1 }, `file server 回覆應用程式：進 kernel（模式切換 ${rq === "disk" ? 7 : 3}），資料跟著訊息一起複製。`, lc("file server → app：回覆"));
        add("app", "data", { ms: 1, msg: 1, ctx: 1 }, `遞送給應用程式（模式切換 ${rq === "disk" ? 8 : 4}、訊息 ${rq === "disk" ? 4 : 2}）。`, lc("file server → app：回覆"));
      }
    }
    return S;
  }

  // 和 .c 的 monoRead／layeredRead／microRead 同樣的算法，用來畫比較表（數字已用 C 程式驗算）
  function total(st, rq) {
    const c = ZERO();
    steps(st, rq).forEach((s) => { for (const k in s.inc) c[k] += s.inc[k]; });
    return c;
  }

  register("os-structures-compare", function (root) {
    const W = 760, H = 420;
    const player = new Player(root, {
      title: "OS Structures 同一個請求走三種結構",
      width: W, height: H, code: CODE_CMP, wide: true,
      legend: [["active", "請求目前所在"], ["visited", "經過的元件"], ["found", "user space 的 server"], ["compare", "user 程式"]],
    });
    let curSt = "mono", curRq = "disk";

    function counters(c, inc) {
      const row = (id, y, name, k) => ({ id, x: 560, y, text: `${name}：${c[k]}`, anchor: "start", cls: inc && inc[k] ? "warn" : "strong" });
      return [
        { id: "ct", x: 560, y: 150, text: "累計", anchor: "start", cls: "title" },
        row("cms", 182, "模式切換", "ms"), row("cmsg", 214, "訊息", "msg"),
        row("ccall", 246, "層間呼叫", "call"), row("cctx", 278, "ctx switch", "ctx"),
      ];
    }

    function frameOf(st, rq, k, S, c, visited) {
      const L = LAYOUT[st];
      const nodes = [], labels = [];
      const s = k >= 0 ? S[k] : null;
      for (const id in L) {
        const [label, x, y, w, base] = L[id];
        let state = base;
        if (visited.has(id)) state = "visited";
        if (s && s.at === id) state = "active";
        nodes.push({ id: st + "-" + id, label, x, y, shape: "box", w, h: id === "mk" ? 46 : 36, state });
      }
      if (s) {
        // 權杖：microkernel 的 server 排在同一列，放在元件下方（磁碟放上方）；其他結構放在元件右邊
        const p = typeof s.at !== "string" ? { x: s.at.x, y: s.at.y - 42 }
          : st === "micro" ? { x: L[s.at][1], y: L[s.at][2] + (s.at === "disk" ? -40 : 40) } : { x: L[s.at][1] + L[s.at][3] / 2 + 22, y: L[s.at][2] };
        nodes.push({ id: "tok", label: s.tok, x: p.x, y: p.y, r: 17, state: "new" });
      }
      labels.push({ id: "um", x: 6, y: 22, text: "USER MODE", anchor: "start", cls: "title" });
      labels.push({ id: "km", x: 6, y: 148, text: "KERNEL MODE", anchor: "start", cls: "title" });
      labels.push({ id: "hw", x: 6, y: 352, text: "HARDWARE", anchor: "start", cls: "title" });
      labels.push({ id: "st", x: 560, y: 40, text: STRUCT[st], anchor: "start", cls: "strong" });
      labels.push({ id: "rq", x: 560, y: 70, text: REQ[rq], anchor: "start" });
      if (st === "mono" || st === "modules") labels.push({ id: "note", x: 560, y: 100, text: "kernel 是同一個位址空間", anchor: "start" });
      if (st === "layered") labels.push({ id: "note", x: 560, y: 100, text: "每層只能呼叫下一層", anchor: "start" });
      if (st === "micro") labels.push({ id: "note", x: 560, y: 100, text: "server 之間靠訊息", anchor: "start" });
      labels.push(...counters(c, s ? s.inc : null));
      return { nodes, labels };
    }

    function run(st, rq) {
      curSt = st; curRq = rq;
      const r = new Recorder();
      const S = steps(st, rq);
      const c = ZERO();
      const visited = new Set();
      S.forEach((s, k) => {
        for (const key in s.inc) c[key] += s.inc[key];
        const f = frameOf(st, rq, k, S, c, visited);
        f.caption = s.cap; f.line = s.line;
        r.push(f);
        if (typeof s.at === "string") visited.add(s.at);
      });
      const f = frameOf(st, rq, -1, S, c, visited);
      const tail = {
        mono: "monolithic 快在 kernel 內部全是函式呼叫；代價是 kernel 很大，任何一個元件（例如 driver）出錯都可能拖垮整個系統。",
        modules: "和 monolithic 的成本一模一樣：模組載入後就在 kernel 位址空間裡直接呼叫。好處是可以不重開機就加入新的檔案系統或 driver。",
        layered: "所有層都在 kernel 裡，模式切換仍是 2，但請求要一層一層往下轉呼叫，每層都多一點檢查與參數傳遞的負擔；難處是怎麼排定層次。",
        micro: rq === "getpid" ? "沒用到 server 時和 monolithic 一樣便宜。" : "每則訊息都要進出 kernel 兩次並複製資料，這就是 microkernel 的效能代價；換來的是 server 當掉不會拖垮 kernel、kernel 小容易移植與驗證。",
      }[st];
      f.caption = `合計：模式切換 <b>${c.ms}</b>、訊息 <b>${c.msg}</b>、層間呼叫 <b>${c.call}</b>、context switch <b>${c.ctx}</b>。${tail}`;
      f.line = null;
      r.push(f);
      return r.frames;
    }

    function compareAll(rq) {
      curRq = rq;
      const r = new Recorder();
      const order = ["mono", "modules", "layered", "micro"];
      const T = order.map((st) => [st, total(st, rq)]);
      const max = Math.max(...T.map(([, c]) => c.ms));
      const head = [
        { id: "h0", x: 30, y: 40, text: "結構", anchor: "start", cls: "title" },
        { id: "h1", x: 210, y: 40, text: "模式切換", anchor: "start", cls: "title" },
        { id: "h2", x: 470, y: 40, text: "訊息", anchor: "middle", cls: "title" },
        { id: "h3", x: 570, y: 40, text: "層間呼叫", anchor: "middle", cls: "title" },
        { id: "h4", x: 680, y: 40, text: "ctx switch", anchor: "middle", cls: "title" },
        { id: "rq", x: 380, y: 395, text: "請求：" + REQ[rq] + "（等待磁碟的時間不計）", anchor: "middle" },
      ];
      const rows = (n) => {
        const nodes = [], labels = [...head];
        T.slice(0, n).forEach(([st, c], i) => {
          const y = 90 + i * 70;
          const w = Math.max(8, Math.round((c.ms / max) * 150));
          const best = c.ms === Math.min(...T.map(([, d]) => d.ms));
          labels.push({ id: "n" + st, x: 30, y, text: STRUCT[st], anchor: "start", cls: "strong" });
          nodes.push({ id: "bar" + st, label: "", x: 210 + w / 2, y, shape: "box", w, h: 26, state: c.ms === max && max > 2 ? "removed" : best ? "found" : "compare" });
          labels.push({ id: "v" + st, x: 210 + w + 12, y, text: String(c.ms), anchor: "start", cls: "strong" });
          labels.push({ id: "m" + st, x: 470, y, text: String(c.msg), anchor: "middle", cls: "strong" });
          labels.push({ id: "c" + st, x: 570, y, text: String(c.call), anchor: "middle", cls: "strong" });
          labels.push({ id: "x" + st, x: 680, y, text: String(c.ctx), anchor: "middle", cls: "strong" });
        });
        return { nodes, labels };
      };
      const cap = {
        mono: "Monolithic：一次 trap 進、一次回，中間全是函式呼叫。",
        modules: "Loadable Modules：和 monolithic 相同，模組在 kernel 裡直接呼叫。",
        layered: "Layered：模式切換一樣是 2，但層間呼叫比較多，因為要一層一層往下。",
        micro: "Microkernel：每則訊息進出 kernel 兩次，模式切換最多。",
      };
      r.push(Object.assign(rows(0), { caption: `把四種結構處理「${REQ[rq]}」的成本並排比較。`, line: null }));
      order.forEach((st, i) => r.push(Object.assign(rows(i + 1), { caption: cap[st], line: null })));
      const mi = T.find(([st]) => st === "micro")[1], mo = T[0][1];
      const last = rows(4);
      last.caption = mi.ms > mo.ms
        ? `結論：microkernel 的模式切換是 monolithic 的 <b>${mi.ms / mo.ms} 倍</b>（${mi.ms} 對 ${mo.ms}），還多了 ${mi.msg} 則訊息的複製與 ${mi.ctx} 次 context switch，這就是「microkernel 效能較差」的來源。`
        : "結論：getpid 不需要任何 server，四種結構的模式切換都是 2；差別只在 layered 要穿過好幾層。結構的成本差異要看請求用到哪些元件。";
      r.push(last);
      return r.frames;
    }

    const sel = document.createElement("select");
    sel.className = "vinput";
    sel.setAttribute("aria-label", "選擇請求");
    for (const k in REQ) { const o = document.createElement("option"); o.value = k; o.textContent = REQ[k]; sel.appendChild(o); }
    player.toolbar.appendChild(sel);
    sel.addEventListener("change", () => player.load(run(curSt, sel.value)));
    ui.button(player, "Monolithic", () => player.load(run("mono", sel.value)));
    ui.button(player, "Layered", () => player.load(run("layered", sel.value)));
    ui.button(player, "Microkernel", () => player.load(run("micro", sel.value)));
    ui.button(player, "Modules", () => player.load(run("modules", sel.value)), "ghost");
    ui.button(player, "並排比較", () => player.load(compareAll(sel.value)), "ghost");

    const demo = run("micro", "disk");
    demo[0].caption = iconHTML("play") + " 按播放看示範：microkernel 讀一個不在快取的檔案。上方可換請求或結構，最後按「並排比較」。";
    player.load(demo, { autoplay: false });
  });

  // ===================== os-structures-classify =====================
  const CATS = ["行程控制", "檔案管理", "裝置管理", "資訊維護", "通訊", "保護", "不是 system call"];
  const CAT_POS = [[85, 120], [240, 120], [395, 120], [550, 120], [160, 185], [315, 185], [485, 185]];
  // [名稱, 類別, POSIX, Win32, 說明]：前四欄和 .c 的 TABLE 一致
  const ENT = [
    ["fork", 0, "fork()", "CreateProcess()", "建立一個新的 process（子行程是父行程的複本）。"],
    ["exec", 0, "execve()", "CreateProcess()", "把目前 process 的記憶體換成另一個程式。Windows 沒有單獨的 exec，CreateProcess 一次做完「建立＋載入」。"],
    ["exit", 0, "exit()", "ExitProcess()", "正常結束自己。"],
    ["wait", 0, "wait()", "WaitForSingleObject()", "等子行程結束、取回結束狀態；Windows 用等待物件的通用函式。"],
    ["kill", 0, "kill()", "TerminateProcess()", "送 signal 給另一個 process，最常見的用途是終止它，所以歸行程控制；signal 本身也算一種通知（通訊）。"],
    ["brk", 0, "brk()", "VirtualAlloc()", "向 OS 要更多 heap：配置與釋放記憶體歸在行程控制。"],
    ["open", 1, "open()", "CreateFile()", "開檔，回傳 fd（Windows 回傳 handle）。"],
    ["read", 1, "read()", "ReadFile()", "讀檔。對 /dev/tty 這種裝置檔用的也是同一個 read，UNIX 把檔案和裝置合併成同一套介面。"],
    ["write", 1, "write()", "WriteFile()", "寫檔；寫到裝置時一樣用它。"],
    ["close", 1, "close()", "CloseHandle()", "關檔；CloseHandle 也用來關 process、thread 等其他 handle。"],
    ["lseek", 1, "lseek()", "SetFilePointer()", "移動檔案的讀寫位置。"],
    ["unlink", 1, "unlink()", "DeleteFile()", "刪除檔名（最後一個連結消失才真的刪檔）。"],
    ["ioctl", 2, "ioctl()", "DeviceIoControl()", "對裝置下「讀寫以外」的控制命令，例如設定終端機模式、退出光碟。"],
    ["getpid", 3, "getpid()", "GetCurrentProcessId()", "取得自己的 pid：只讀資訊、不改變系統。"],
    ["alarm", 3, "alarm()", "SetTimer()", "設定多久後送 SIGALRM：和時間有關的呼叫歸資訊維護。"],
    ["sleep", 3, "sleep()", "Sleep()", "暫停一段時間。"],
    ["pipe", 4, "pipe()", "CreatePipe()", "建立 ordinary pipe：message passing 型的通訊。"],
    ["shm_open", 4, "shm_open()", "CreateFileMapping()", "建立 POSIX 共享記憶體物件：shared memory 型的通訊。"],
    ["shmget", 4, "shmget()", "CreateFileMapping()", "System V 的共享記憶體，和 shm_open 同一類。"],
    ["mmap", 4, "mmap()", "MapViewOfFile()", "把檔案或共享記憶體映射進位址空間；分類表放在通訊，也常被當成記憶體管理。"],
    ["chmod", 5, "chmod()", "SetFileSecurity()", "改檔案的存取權限。"],
    ["umask", 5, "umask()", "InitializeSecurityDescriptor()", "設定新檔案預設要拿掉的權限。"],
    ["chown", 5, "chown()", "SetSecurityDescriptorGroup()", "改檔案的擁有者與群組。"],
    ["printf", 6, "printf()", "（C 函式庫，內部呼叫 write）", "是 C 函式庫的 API：先在 user space 格式化、緩衝，滿了或遇到換行才呼叫 write，可能 0 次或多次。"],
    ["malloc", 6, "malloc()", "（C 函式庫，不夠時才呼叫 brk/mmap）", "在 user space 管理 heap，已有的空間夠用就完全不進 kernel。"],
    ["strlen", 6, "strlen()", "（純函式庫，不進 kernel）", "只是在自己的記憶體裡數字元，不需要任何特權。"],
  ];
  const QUIZ8 = ["fork", "open", "ioctl", "getpid", "kill", "chmod", "shmget", "wait", "mmap"];

  register("os-structures-classify", function (root) {
    const W = 640, H = 340;
    const player = new Player(root, {
      title: "System Call Classification 系統呼叫分類",
      width: W, height: H, code: CODE_CLS, wide: true,
      legend: [["compare", "要分類的函式"], ["found", "答案的類別"], ["visited", "POSIX／Win32 名稱"]],
    });
    const lt = (name) => lnOf(CODE_CLS, `{ "${name}",`);
    const hist = [];

    function frame(e, stage, cap, line) {
      const nodes = [], edges = [], labels = [];
      nodes.push({ id: "fn", label: e ? e[0] + "()" : "選一個函式", x: 320, y: 40, shape: "box", w: 200, h: 40, state: e ? "compare" : "ghost" });
      CATS.forEach((c, i) => nodes.push({ id: "c" + i, label: c, x: CAT_POS[i][0], y: CAT_POS[i][1], shape: "box", w: i === 6 ? 170 : 140, h: 38,
        state: stage >= 1 && e && e[1] === i ? "found" : i === 6 ? "muted" : "default" }));
      if (stage >= 1 && e) edges.push({ from: "fn", to: "c" + e[1], directed: true, state: "found" });
      if (stage >= 2 && e) {
        nodes.push({ id: "px", label: e[2], x: 165, y: 262, shape: "box", w: 270, h: 36, state: "visited" });
        nodes.push({ id: "wx", label: e[3], x: 475, y: 262, shape: "box", w: 290, h: 36, state: "visited" });
        labels.push({ id: "pl", x: 165, y: 232, text: "POSIX（UNIX、Linux、macOS）", anchor: "middle", cls: "title" });
        labels.push({ id: "wl", x: 475, y: 232, text: "Win32（Windows API）", anchor: "middle", cls: "title" });
      }
      if (hist.length) labels.push({ id: "hl", x: 10, y: 312, text: "看過：" + hist.slice(-8).join("、"), anchor: "start" });
      return { nodes, edges, labels, caption: cap, line };
    }

    function judge(r, e, quiz) {
      r.push(frame(e, 0, quiz ? `測驗：<b>${esc(e[0])}()</b> 屬於哪一類？先自己想，再按下一步看答案。` : `查表：<b>${esc(e[0])}()</b>。分類的依據是「這個呼叫替 process 管理什麼資源」。`, lnIn(CODE_CLS, "const SysEntry *classify", "for (int i")));
      r.push(frame(e, 1, `<b>${CATS[e[1]]}</b>${e[1] === 6 ? "" : "類"}：${e[4]}`, lt(e[0])));
      r.push(frame(e, 2, e[1] === 6
        ? `${esc(e[0])}() 是 API，不是 system call。程式設計師呼叫的是 API；真正進 kernel 的只有它裡面用到的 system call。`
        : `POSIX 叫 <code>${e[2]}</code>，Win32 叫 <code>${e[3]}</code>。名稱不同、功能相近；程式寫 API，由函式庫轉成各 OS 自己的 system call。`, lnIn(CODE_CLS, "const SysEntry *classify", "return &TABLE[i];")));
      hist.push(e[0]);
    }

    function show(names, intro, quiz) {
      const r = new Recorder();
      if (intro) r.push(frame(null, 0, intro, null));
      names.forEach((n) => judge(r, ENT.find((x) => x[0] === n), quiz));
      sel.value = names[names.length - 1];
      player.load(r.frames);
    }

    const sel = document.createElement("select");
    sel.className = "vinput";
    sel.setAttribute("aria-label", "選擇函式");
    ENT.forEach((e) => { const o = document.createElement("option"); o.value = e[0]; o.textContent = e[0] + "()"; sel.appendChild(o); });
    player.toolbar.appendChild(sel);
    sel.addEventListener("change", () => show([sel.value], null, false));
    const inp = ui.input(player, { placeholder: "輸入名稱，如 fork", value: "", width: 150 });
    function lookup() {
      const raw = inp.value.trim();
      const name = raw.toLowerCase().replace(/\(\s*\)$/, "").replace(/^sys_/, "");
      const e = ENT.find((x) => x[0] === name);
      if (!e) {
        inp.classList.add("is-error");
        setTimeout(() => inp.classList.remove("is-error"), 700);
        const r = new Recorder();
        r.push(frame(null, 0, raw === ""
          ? iconHTML("alert") + " 請先輸入一個函式名稱，例如 <code>fork</code>、<code>ioctl</code>。"
          : iconHTML("alert") + ` 查不到「${esc(raw)}」。這個表只收常考的 ${ENT.length} 個名稱，可以從左邊的選單挑。`, lnIn(CODE_CLS, "const SysEntry *classify", "return NULL;")));
        player.load(r.frames);
        return;
      }
      sel.value = e[0];
      show([e[0]], null, false);
    }
    ui.button(player, "查詢", lookup);
    inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") lookup(); });
    ui.button(player, "隨機測驗", () => {
      const e = ENT[Math.floor(Math.random() * ENT.length)];
      sel.value = e[0];
      show([e[0]], null, true);
    }, "ghost");
    ui.button(player, "例：常考的 9 個", () => show(QUIZ8, "常考的 9 個函式，一個一個分類：每個先停在題目，想好再看答案。", true), "ghost");
    ui.button(player, "例：不是 system call", () => show(["printf", "malloc", "strlen"], "API 不等於 system call：這三個都是 C 函式庫的函式。", false), "ghost");

    sel.value = "ioctl";
    const r = new Recorder();
    judge(r, ENT.find((x) => x[0] === "ioctl"), true);
    r.frames[0].caption = iconHTML("play") + " 按播放看示範：ioctl 屬於哪一類？也可以從選單挑、自己輸入名稱，或按「隨機測驗」。";
    player.load(r.frames, { autoplay: false });
  });
})();
