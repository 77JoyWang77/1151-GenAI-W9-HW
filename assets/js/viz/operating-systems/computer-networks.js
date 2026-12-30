/* =====================================================================
   Computer Networks（計算機網路）主題的視覺化
   - cn-arp : 區網上的 ARP：判斷同網段或走 gateway、查快取、廣播 request、
              unicast reply、更新快取；可以讓攻擊者 M 偽造 reply（ARP spoofing）
   - cn-dns : local DNS server 從 root 開始的反覆式查詢，看每一層只回 referral，
              最後由 authoritative server 回答；第二次查同名稱會命中快取
   - 靜態圖：cn-layers、cn-encap、cn-translate、cn-dns-tree、cn-frag、cn-as-routing、cn-sdn
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：由 .work/build_js.py 從 code/operating-systems/computer-networks.c 原封不動取出
  const CODE_ARP = [
    "/* 決定要 ARP 誰：同網段問目的端本人，否則問預設閘道 */",
    "unsigned nextHop(unsigned dst, unsigned self, unsigned mask, unsigned gateway) {",
    "  if (sameSubnet(dst, self, mask)) return dst;",
    "  return gateway;                                /* 封包交給路由器轉出去 */",
    "}",
    "",
    "const char *arpLookup(unsigned ip) {",
    "  for (int i = 0; i < ARP_SIZE; i++)",
    "    if (arpCache[i].valid && arpCache[i].ip == ip) return arpCache[i].mac;  /* 命中 */",
    "  return NULL;",
    "}",
    "",
    "/* 收到 ARP reply：不驗證是誰送的，直接寫進快取（ARP spoofing 就是利用這點） */",
    "void arpUpdate(unsigned ip, const char *mac) {",
    "  int slot = -1;",
    "  for (int i = 0; i < ARP_SIZE; i++)",
    "    if (arpCache[i].valid && arpCache[i].ip == ip) { slot = i; break; }     /* 已有：覆蓋 */",
    "  for (int i = 0; slot < 0 && i < ARP_SIZE; i++)",
    "    if (!arpCache[i].valid) slot = i;                                       /* 找空位 */",
    "  if (slot < 0) slot = 0;                        /* 滿了：簡化成蓋掉第 0 筆 */",
    "  arpCache[slot].ip = ip;",
    "  strcpy(arpCache[slot].mac, mac);",
    "  arpCache[slot].valid = 1;",
    "}",
    "",
    "/* ARP request 的目的 MAC 是 FF:FF:FF:FF:FF:FF，區網上每台都會收到 */",
    "void broadcastRequest(unsigned target) {",
    "  requests++;",
    "  for (int i = 0; i < NHOST; i++)",
    "    if (lan[i].ip == target)                     /* 只有 IP 相符的那台回覆 */",
    "      arpUpdate(lan[i].ip, lan[i].mac);          /* reply 是 unicast，直接回給詢問者 */",
    "}",
    "",
    "/* 要送 IP 封包到 dst：先找出下一跳的 MAC，快取沒有就廣播 ARP request */",
    "const char *resolveMac(unsigned dst) {",
    "  unsigned hop = nextHop(dst, MY_IP, MASK, GATEWAY);",
    "  const char *mac = arpLookup(hop);",
    "  if (mac != NULL) return mac;                   /* 快取命中，不用問 */",
    "  broadcastRequest(hop);",
    "  return arpLookup(hop);                         /* 沒人回就是 NULL：送不出去 */",
    "}",
  ];
  const CODE_DNS = [
    "/* 去掉最左邊一個 label：\"www.ncu.edu.tw\" → \"ncu.edu.tw\"，只剩一個 label 時回傳 \".\" */",
    "const char *parentOf(const char *name) {",
    "  const char *dot = strchr(name, '.');",
    "  return dot ? dot + 1 : \".\";",
    "}",
    "",
    "/* 負責 zone 的伺服器怎麼回答 name：",
    "   name 直接屬於這個 zone → 查自己的資料回答；否則回 referral，叫你去問下一層 */",
    "Reply askServer(const char *zone, const char *name) {",
    "  Reply r = { 0, 0, 0, \"\" };",
    "  if (strcmp(parentOf(name), zone) == 0) {       /* 我就是 authoritative server */",
    "    r.isAnswer = 1;",
    "    for (int i = 0; i < NREC; i++)",
    "      if (strcmp(zoneData[i].name, name) == 0) { r.found = 1; r.ip = zoneData[i].ip; }",
    "    return r;                                    /* found = 0 就是 NXDOMAIN（沒有這個名稱） */",
    "  }",
    "  const char *p = name;                          /* 找出「zone 往下多一個 label」的子 zone */",
    "  while (strcmp(parentOf(p), zone) != 0) p = parentOf(p);",
    "  strcpy(r.nextZone, p);",
    "  return r;",
    "}",
    "",
    "/* 反覆式（iterative）查詢：local DNS server 從 root 開始，一層一層往下問；",
    "   回傳問了幾台伺服器，找不到名稱回傳 -1 */",
    "int resolveIterative(const char *name, unsigned *ip) {",
    "  char zone[NAME_LEN] = \".\";                     /* 從 root 開始 */",
    "  int queries = 0;",
    "  if (dnsCacheLookup(name, ip)) return 0;        /* 快取命中：一台都不用問 */",
    "  for (;;) {",
    "    Reply r = askServer(zone, name);             /* 問負責 zone 的伺服器 */",
    "    queries++;",
    "    if (r.isAnswer) {",
    "      if (!r.found) return -1;                   /* NXDOMAIN */",
    "      *ip = r.ip;",
    "      dnsCacheStore(name, r.ip);                 /* 記起來，下次直接回答 */",
    "      return queries;",
    "    }",
    "    strcpy(zone, r.nextZone);                    /* referral：往下一層問 */",
    "  }",
    "}",
  ];
  const lnOf = (code) => (s) => {
    const i = code.findIndex((l) => l.includes(s));
    if (i < 0) throw new Error("找不到程式碼行：" + s);
    return i + 1;
  };

  const box = (id, label, x, y, w, h, state, extra) => Object.assign({ id, label, x, y, w, h, shape: "box", state: state || "default" }, extra || {});
  const txt = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls, anchor });
  const flash = (el) => { el.classList.add("is-error"); setTimeout(() => el.classList.remove("is-error"), 700); };

  /* ---------- IPv4 小工具 ---------- */
  function parseIp(s) {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s.trim());
    if (!m) return null;
    const p = m.slice(1).map(Number);
    if (p.some((v) => v > 255)) return null;
    return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
  }
  const ipStr = (v) => [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join(".");

  /* ==================================================================
     動畫一：ARP
     ================================================================== */
  const MASK = 0xFFFFFF00 >>> 0;
  const SELF = parseIp("192.168.1.10"), GW = parseIp("192.168.1.1");
  const HOSTS = [
    { id: "A", name: "A（自己）", ip: "192.168.1.10", mac: "AA:AA:AA:AA:AA:10", x: 110, y: 170, tone: "g1" },
    { id: "B", name: "B", ip: "192.168.1.20", mac: "BB:BB:BB:BB:BB:20", x: 540, y: 70, tone: "g2" },
    { id: "R", name: "R（gateway）", ip: "192.168.1.1", mac: "11:11:11:11:11:01", x: 540, y: 170, tone: "g4" },
    { id: "M", name: "M（攻擊者）", ip: "192.168.1.66", mac: "66:66:66:66:66:66", x: 470, y: 300, tone: "g5" },
  ];
  const HOST = Object.fromEntries(HOSTS.map((h) => [h.id, h]));
  const SW = { x: 330, y: 170 }, NET = { x: 655, y: 170 };
  const short = (mac) => mac.slice(0, 2) + ":…:" + mac.slice(-2);
  const hostByIp = (ip) => HOSTS.find((h) => h.ip === ipStr(ip));
  const hostByMac = (mac) => HOSTS.find((h) => h.mac === mac);

  register("cn-arp", function (root) {
    const CODE = CODE_ARP;
    const ln = lnOf(CODE);
    const player = new Player(root, {
      title: "ARP 位址解析",
      width: 700, height: 400, wide: true,
      code: CODE,
      legend: [["g1", "A（自己）"], ["g2", "B"], ["g4", "R：預設閘道"], ["g5", "M：攻擊者"], ["active", "封包／正在處理"], ["compare", "正在比對"], ["found", "符合、命中"], ["new", "剛寫入快取"], ["muted", "不是給我的，丟掉"]],
    });

    let cache = [];   // [{ ip, mac, poisoned }]，跨操作保留，第二次送才看得到快取命中

    const posAbove = (p) => ({ x: p.x, y: p.y - 40 });

    function frame(m, caption, line, o = {}) {
      const nodes = [], edges = [], labels = [];
      HOSTS.forEach((h) => {
        const st = (o.host && o.host[h.id]) || "default";
        nodes.push(box(h.id, h.name, h.x, h.y, 132, 40, st, { tone: h.tone, sub: h.ip + " · " + short(h.mac) }));
      });
      nodes.push(box("SW", "Switch", SW.x, SW.y, 96, 40, o.sw || "default"));
      nodes.push(box("NET", "外部網路", NET.x, NET.y, 82, 40, o.net || "muted"));
      const eSt = o.edge || {};
      ["A", "B", "R", "M"].forEach((id) => {
        const key = id === "A" ? "A-SW" : "SW-" + id;
        edges.push(id === "A" ? { from: "A", to: "SW", state: eSt[key] || "default" } : { from: "SW", to: id, state: eSt[key] || "default" });
      });
      edges.push({ from: "R", to: "NET", state: eSt["R-NET"] || "default" });
      (o.pkts || []).forEach((p) => {
        const at = p.at === "SW" ? posAbove(SW) : p.at === "NET" ? posAbove(NET) : posAbove(HOST[p.at]);
        nodes.push(box(p.id, p.label, Math.min(Math.max(at.x, 102), 598), at.y, 196, 26, p.state || "active"));
      });
      // A 的 ARP 快取
      labels.push(txt("ct", 20, 252, "A 的 ARP 快取（IP → MAC）", "strong", "start"));
      if (!m.cache.length) nodes.push(box("c-empty", "（空的）", 182, 284, 324, 26, "ghost"));
      m.cache.forEach((e, i) => {
        const y = 284 + i * 32;
        const st = (o.row && o.row[e.ip]) || (e.poisoned ? "active" : "default");
        nodes.push(box("ci" + e.ip, e.ip, 82, y, 124, 26, st));
        nodes.push(box("cm" + e.ip, e.mac, 252, y, 192, 26, st));
      });
      labels.push(txt("t1", 20, 18, m.title || "", "strong", "start"));
      labels.push(txt("t2", 20, 40, m.sub || "", "", "start"));
      return { nodes, edges, pointers: [], labels, caption, line };
    }

    const cloneCache = () => cache.map((e) => Object.assign({}, e));

    function send(dstStr) {
      const dst = parseIp(dstStr);
      const r = new Recorder();
      const m = { cache: cloneCache(), title: "A 要送 IP 封包到 " + ipStr(dst), sub: "子網路 192.168.1.0/24，mask 255.255.255.0" };
      const same = ((dst & MASK) >>> 0) === ((SELF & MASK) >>> 0);
      const hop = same ? dst : GW;
      const hopS = ipStr(hop);
      r.push(frame(m, `A 手上只有目的 <b>IP</b> ${esc(ipStr(dst))}，但乙太網路的 frame 要填的是<b>目的 MAC</b>。先決定這個 frame 要交給區網上的哪一台（下一跳）。`, ln("unsigned hop = nextHop(dst, MY_IP, MASK, GATEWAY);"), { host: { A: "active" } }));
      if (same) {
        r.push(frame(m, `${esc(ipStr(dst))} AND 255.255.255.0 = ${ipStr((dst & MASK) >>> 0)}，和 A 的網路位址 192.168.1.0 <b>相同</b> → 同一個子網路，下一跳就是目的端本人，要問的是 <b>${esc(hopS)}</b> 的 MAC。`, ln("if (sameSubnet(dst, self, mask)) return dst;"), { host: { A: "active" } }));
      } else {
        r.push(frame(m, `${esc(ipStr(dst))} AND 255.255.255.0 = ${ipStr((dst & MASK) >>> 0)}，和 A 的網路位址 192.168.1.0 <b>不同</b> → 不在這個區網，frame 要交給預設閘道 R，所以要問的是 <b>gateway ${hopS}</b> 的 MAC，不是 ${esc(ipStr(dst))} 的。`, ln("return gateway;"), { host: { A: "active", R: "compare" } }));
      }
      const row = {}; m.cache.forEach((e) => (row[e.ip] = "compare"));
      const hit = m.cache.find((e) => e.ip === hopS);
      if (hit) {
        row[hopS] = hit.poisoned ? "active" : "found";
        r.push(frame(m, `查 ARP 快取：有 ${hopS} → <b>${hit.mac}</b>，命中，不用廣播。` + (hit.poisoned ? `（這一筆其實是 M 偽造的！A 沒辦法分辨。）` : ""), ln("if (arpCache[i].valid && arpCache[i].ip == ip) return arpCache[i].mac;"), { host: { A: "active" }, row }));
        deliver(r, m, dst, hit.mac, ln("if (mac != NULL) return mac;"));
        return { frames: r.frames, cache: m.cache };
      }
      r.push(frame(m, m.cache.length ? `查 ARP 快取：逐筆比對，沒有 ${hopS} 這一筆 → 沒命中，只好問整個區網。` : `查 ARP 快取：快取是空的，沒有 ${hopS} → 沒命中，只好問整個區網。`, ln("const char *mac = arpLookup(hop);"), { host: { A: "active" }, row }));
      const req = { id: "pkt", label: "request：誰是 ." + (hop & 255) + "？", state: "active" };
      r.push(frame(m, `A 送出 <b>ARP request</b>：「誰是 ${hopS}？請告訴 ${HOST.A.ip}」。目的 MAC 填 <b>FF:FF:FF:FF:FF:FF</b>（廣播），因為 A 根本不知道對方的 MAC。`, ln("broadcastRequest(hop);"), { host: { A: "active" }, pkts: [Object.assign({ at: "A" }, req)] }));
      r.push(frame(m, `frame 到了 switch。目的 MAC 是廣播位址，switch 不會只送一個 port，而是<b>送給除了來源以外的每一個 port</b>。`, ln("void broadcastRequest(unsigned target) {"), { sw: "active", edge: { "A-SW": "active" }, pkts: [Object.assign({ at: "SW" }, req)] }));
      const others = HOSTS.filter((h) => h.id !== "A");
      const copies = others.map((h) => ({ id: "pkt" + (h.id === "B" ? "" : h.id), at: h.id, label: req.label, state: "active" }));
      const fan = {}; others.forEach((h) => (fan["SW-" + h.id] = "active"));
      r.push(frame(m, `區網上的 B、R、M <b>每一台都收到</b>同一個 ARP request。這就是為什麼 ARP request 是 broadcast 封包。（R 不會把廣播轉到外部網路：廣播只在這個區網裡。）`, ln("for (int i = 0; i < NHOST; i++)"), { sw: "active", edge: fan, pkts: copies }));
      const owner = hostByIp(hop);
      const verdict = {};
      others.forEach((h) => (verdict[h.id] = owner && h.id === owner.id ? "found" : "muted"));
      const copiesJudged = copies.map((p) => Object.assign({}, p, { state: verdict[p.at] === "found" ? "found" : "muted" }));
      if (!owner) {
        r.push(frame(m, `每台都拿 request 裡的目標 IP ${hopS} 和自己的 IP 比，<b>沒有一台相符</b>，大家都把它丟掉，沒有人回覆。`, ln("if (lan[i].ip == target)"), { host: verdict, pkts: copiesJudged }));
        r.push(frame(m, `等不到 reply：A 查不到 ${hopS} 的 MAC，這個 IP 封包<b>送不出去</b>（實際系統會重試幾次，再回報 host unreachable）。快取也不會多出東西。`, ln("return arpLookup(hop);"), { host: { A: "active" } }));
        return { frames: r.frames, cache: m.cache };
      }
      r.push(frame(m, `每台都拿目標 IP ${hopS} 和自己的 IP 比：只有 <b>${owner.name}</b> 相符，其他台丟掉這個 request。`, ln("if (lan[i].ip == target)"), { host: verdict, pkts: copiesJudged }));
      const rep = { id: "pkt", label: "reply：." + (hop & 255) + " 是 " + short(owner.mac), state: "new" };
      const ownerEdge = {}; ownerEdge["SW-" + owner.id] = "active";
      r.push(frame(m, `${owner.name} 回 <b>ARP reply</b>：「${hopS} 的 MAC 是 ${owner.mac}」。request 裡有 A 的 MAC，所以 reply 是 <b>unicast</b>，直接送給 A，不用廣播。`, ln("arpUpdate(lan[i].ip, lan[i].mac);"), { host: { [owner.id]: "found" }, edge: ownerEdge, pkts: [Object.assign({ at: owner.id }, rep)] }));
      r.push(frame(m, `switch 看目的 MAC 是 A 的，只往 A 那個 port 送。`, ln("arpUpdate(lan[i].ip, lan[i].mac);"), { sw: "active", edge: ownerEdge, pkts: [Object.assign({ at: "SW" }, rep)] }));
      const old = m.cache.find((e) => e.ip === hopS);
      if (old) { old.mac = owner.mac; old.poisoned = false; } else m.cache.push({ ip: hopS, mac: owner.mac, poisoned: false });
      r.push(frame(m, `A 收到 reply，把 ${hopS} → ${owner.mac} 寫進 ARP 快取。之後一段時間內再送給它就不用再問（快取項目過一陣子會過期）。`, ln("arpCache[slot].valid = 1;"), { host: { A: "active" }, edge: { "A-SW": "active" }, row: { [hopS]: "new" }, pkts: [Object.assign({ at: "A" }, rep)] }));
      deliver(r, m, dst, owner.mac, ln("return arpLookup(hop);"));
      return { frames: r.frames, cache: m.cache };
    }

    /* 有了下一跳的 MAC 之後，真正送出 IP 封包 */
    function deliver(r, m, dst, mac, line) {
      const to = hostByMac(mac);
      const label = "IP …" + ipStr(dst).split(".").slice(-2).join(".") + "｜MAC " + short(mac);
      const pk = (at) => ({ id: "pkt", at, label, state: "active" });
      r.push(frame(m, `A 送出真正的 IP 封包：IP header 的目的位址是 <b>${esc(ipStr(dst))}</b>，乙太網路 header 的目的 MAC 是 <b>${mac}</b>（${to.name}）。`, line, { host: { A: "active" }, pkts: [pk("A")] }));
      r.push(frame(m, `switch 依目的 MAC 只送往 ${to.name} 那個 port。`, line, { sw: "active", edge: { "A-SW": "active", ["SW-" + to.id]: "active" }, pkts: [pk("SW")] }));
      if (to.id === "M" && dst !== parseIp(HOST.M.ip)) {
        r.push(frame(m, `封包被送到 <b>M</b>：A 的快取把下一跳的 IP 對到了 M 的 MAC，於是把封包交給了攻擊者。M 可以偷看、竄改後再轉給 R，A 完全察覺不到，這就是 <b>ARP spoofing</b> 造成的中間人攻擊。`, null, { host: { M: "active" }, edge: { "SW-M": "active" }, pkts: [pk("M")] }));
        return;
      }
      if (to.id === "R" && dst !== GW) {
        r.push(frame(m, `R 收到 frame，看 IP header 的目的位址 ${esc(ipStr(dst))} 不在這個區網，查自己的路由表轉往外部網路。<b>MAC 只在一個區網內有效</b>，出了 R 之後會換成下一段網路的 MAC；IP 位址則一路不變（沒有 NAT 時）。`, null, { host: { R: "found" }, net: "active", edge: { "SW-R": "active", "R-NET": "active" }, pkts: [pk("NET")] }));
        return;
      }
      r.push(frame(m, `${to.name} 收到封包，完成。整個過程中 IP 位址決定「最後要送到誰」，MAC 位址決定「這一段交給誰」。`, null, { host: { [to.id]: "found" }, edge: { ["SW-" + to.id]: "active" }, pkts: [Object.assign(pk(to.id), { state: "found" })] }));
    }

    function spoof() {
      const r = new Recorder();
      const m = { cache: cloneCache(), title: "M 偽造 ARP reply", sub: "「192.168.1.1（gateway）的 MAC 是 66:66:66:66:66:66」" };
      const rep = { id: "pkt", label: "假 reply：.1 是 66:…:66", state: "active" };
      r.push(frame(m, `攻擊者 M <b>沒有被問</b>，就主動送出一個 ARP reply 給 A，聲稱 gateway 192.168.1.1 的 MAC 是自己的 66:66:66:66:66:66。`, null, { host: { M: "active" }, edge: { "SW-M": "active" }, pkts: [Object.assign({ at: "M" }, rep)] }));
      r.push(frame(m, `switch 照目的 MAC 把它送到 A。從封包本身看不出它是假的：ARP 沒有任何認證欄位。`, ln("void arpUpdate(unsigned ip, const char *mac) {"), { sw: "active", edge: { "SW-M": "active", "A-SW": "active" }, pkts: [Object.assign({ at: "SW" }, rep)] }));
      const old = m.cache.find((e) => e.ip === HOST.R.ip);
      const had = !!old;
      if (old) { old.mac = HOST.M.mac; old.poisoned = true; } else m.cache.push({ ip: HOST.R.ip, mac: HOST.M.mac, poisoned: true });
      r.push(frame(m, had
        ? `A 收到 reply 就照單全收：快取原本有 192.168.1.1 → 11:…:01（R 的真 MAC），被<b>直接覆蓋</b>成 M 的 MAC。`
        : `A 收到 reply 就照單全收（即使 A 從沒問過）：快取多了一筆 192.168.1.1 → 66:…:66，其實是 M 的 MAC。`,
        had ? ln("if (arpCache[i].valid && arpCache[i].ip == ip) { slot = i; break; }") : ln("arpCache[slot].valid = 1;"),
        { host: { A: "active", M: "active" }, row: { [HOST.R.ip]: "active" }, pkts: [Object.assign({ at: "A" }, rep)] }));
      r.push(frame(m, `快取被「毒化」（ARP cache poisoning）：IP 對到了錯誤的 MAC。現在按「外部 203.0.113.5」再送一次，看封包被送到哪裡。防法：靜態 ARP 項目、switch 的 Dynamic ARP Inspection，或在上層加密（TLS）讓 M 看不懂內容。`, null, { host: { M: "active" }, row: { [HOST.R.ip]: "active" } }));
      return { frames: r.frames, cache: m.cache };
    }

    const input = ui.input(player, { value: "192.168.1.20", width: 128 });
    function run(v) {
      const s = v.trim();
      const ip = parseIp(s);
      if (ip === null || ip === SELF) {
        flash(input);
        const msg = ip === null
          ? `「${esc(s)}」不是合法的 IPv4 位址：要寫成四段 0～255 的數字，例如 192.168.1.20。`
          : `192.168.1.10 是 A 自己的位址，送給自己走 loopback，不需要 ARP。請換一個目的 IP。`;
        player.load([frame({ cache: cloneCache(), title: "輸入有誤", sub: "" }, `${iconHTML("alert")} ${msg}`, null)], { autoplay: false });
        return;
      }
      const out = send(s);
      player.load(out.frames);
      cache = out.cache;          // 下一次操作接著用這次結束時的快取
    }
    ui.button(player, "送封包", () => run(input.value));
    ui.button(player, "同網段 .20", () => { input.value = "192.168.1.20"; run(input.value); }, "ghost");
    ui.button(player, "外部 203.0.113.5", () => { input.value = "203.0.113.5"; run(input.value); }, "ghost");
    ui.button(player, "不存在 .99", () => { input.value = "192.168.1.99"; run(input.value); }, "ghost");
    ui.button(player, "M 偽造 reply", () => {
      const out = spoof();
      player.load(out.frames);
      cache = out.cache;
    }, "ghost");
    ui.button(player, "清空快取", () => {
      cache = [];
      player.load([frame({ cache: [], title: "ARP 快取已清空", sub: "" }, `快取清空了。下一次送封包一定要先廣播 ARP request。`, null)], { autoplay: false });
    }, "ghost");

    const demo = send("192.168.1.20");
    demo.frames[0].caption = iconHTML("play") + " 按播放看示範：A 第一次送封包給同網段的 B。播完再按一次「送封包」，就會看到快取命中。";
    player.load(demo.frames, { autoplay: false });
    cache = demo.cache;
  });

  /* ==================================================================
     動畫二：DNS 反覆式查詢
     ================================================================== */
  const RECORDS = { "www.ncu.edu.tw": "203.0.113.10", "www.example.com": "198.51.100.7", "example.com": "198.51.100.8", "www.cs.ncu.edu.tw": "203.0.113.30" };
  const parentOf = (name) => { const i = name.indexOf("."); return i >= 0 ? name.slice(i + 1) : "."; };

  register("cn-dns", function (root) {
    const CODE = CODE_DNS;
    const ln = lnOf(CODE);
    const player = new Player(root, {
      title: "DNS 反覆式查詢",
      width: 700, height: 380, wide: true,
      code: CODE,
      legend: [["g1", "你的電腦"], ["g2", "Local DNS server"], ["g3", "root server"], ["g4", "TLD／中間層（回 referral）"], ["g5", "authoritative server"], ["active", "查詢中的訊息"], ["new", "回覆"], ["found", "得到答案"], ["removed", "查無此名稱"]],
    });
    let cache = [];   // [{ name, ip }]

    function zonesOf(name) {        // root → … → 名稱的上一層（authoritative zone）
      const auth = parentOf(name);
      const chain = [];
      for (let z = auth; z !== "."; z = parentOf(z)) chain.unshift(z);
      return ["."].concat(chain);
    }

    const HOSTP = { x: 90, y: 200 }, LOCAL = { x: 280, y: 200 };

    function frame(m, caption, line, o = {}) {
      const nodes = [], edges = [], labels = [];
      const zs = m.zones, n = zs.length;
      nodes.push(box("host", "你的電腦", HOSTP.x, HOSTP.y, 120, 44, o.host || "default", { tone: "g1", sub: "（stub resolver）" }));
      nodes.push(box("local", "Local DNS", LOCAL.x, LOCAL.y, 130, 44, o.local || "default", { tone: "g2", sub: "學校／ISP 的 DNS server" }));
      edges.push({ from: "host", to: "local", state: (o.edge && o.edge.host) || "default" });
      const ys = zs.map((_, i) => (n === 1 ? 200 : 76 + i * (248 / (n - 1))));
      zs.forEach((z, i) => {
        const auth = i === n - 1;
        const tone = i === 0 ? "g3" : auth ? "g5" : "g4";
        const name = i === 0 ? "root（.）" : z + (auth ? "（權威）" : i === 1 ? "（TLD）" : "");
        nodes.push(box("z" + z, name, 560, ys[i], 210, 32, (o.zone && o.zone[z]) || "default", { tone }));
        edges.push({ from: "local", to: "z" + z, state: (o.edge && o.edge[z]) || "default", dashed: !(o.edge && o.edge[z]) });
      });
      if (o.msg) {
        let p;
        if (o.msg.at === "host") p = { x: 160, y: HOSTP.y - 44 };
        else if (o.msg.at === "local") p = { x: LOCAL.x, y: LOCAL.y - 44 };
        else p = { x: 548, y: ys[zs.indexOf(o.msg.at)] - 34 };
        nodes.push(box("msg", o.msg.label, p.x, p.y, 290, 24, o.msg.state || "active"));
      }
      labels.push(txt("ct", 30, 274, "Local DNS 的快取：", "strong", "start"));
      const shown = m.cache.slice(-3);
      for (let i = 0; i < 3; i++) {
        const e = shown[i];
        const t = e ? e.name + " → " + e.ip : i === 0 ? "（空的）" : "";
        labels.push(txt("c" + i, 30, 298 + i * 22, t, e && o.hitRow === e.name ? "strong" : "", "start"));
      }
      labels.push(txt("t1", 20, 18, m.title, "strong", "start"));
      labels.push(txt("t2", 20, 40, m.sub || "", "", "start"));
      return { nodes, edges, pointers: [], labels, caption, line };
    }

    function resolve(name) {
      const r = new Recorder();
      const m = { zones: zonesOf(name), cache: cache.map((e) => Object.assign({}, e)), title: "查詢 " + name, sub: "你的電腦 → Local DNS：遞迴式；Local DNS → 各層：反覆式" };
      const N = esc(name);
      const ask = (at) => ({ at, label: "問：" + name + "？", state: "active" });
      r.push(frame(m, `你的電腦要連 <b>${N}</b>，先得知道它的 IP。電腦把問題丟給 Local DNS server，並期待它「直接給我最後答案」，這段是 <b>recursive query（遞迴式）</b>。`, null, { host: "active", edge: { host: "active" }, msg: ask("host") }));
      const hit = m.cache.find((e) => e.name === name);
      if (hit) {
        r.push(frame(m, `Local DNS 先查快取：<b>有 ${N} → ${hit.ip}</b>（之前查過，還沒過期），命中，一台伺服器都不用問。`, ln("if (dnsCacheLookup(name, ip)) return 0;"), { local: "found", hitRow: name, edge: { host: "active" }, msg: ask("local") }));
        r.push(frame(m, `直接把 ${hit.ip} 回給你的電腦，共問了 <b>0</b> 台伺服器。這就是快取讓 DNS 撐得住全世界查詢量的原因：熱門名稱大多在 local 就答掉了。`, ln("if (dnsCacheLookup(name, ip)) return 0;"), { host: "found", edge: { host: "active" }, msg: { at: "host", label: "答案：" + hit.ip, state: "found" } }));
        return r.frames;
      }
      r.push(frame(m, `Local DNS 查快取：沒有 ${N}，只好自己去問，<b>從 root 開始</b>。`, ln("char zone[NAME_LEN] = \".\";"), { local: "active", edge: { host: "active" }, msg: ask("local") }));
      const zs = m.zones;
      let queries = 0;
      for (let i = 0; i < zs.length; i++) {
        const z = zs[i], zname = z === "." ? "root" : z;
        queries++;
        const zst = { [z]: "compare" };
        r.push(frame(m, `第 ${queries} 次查詢：Local DNS 問負責 <b>${esc(zname)}</b> 的伺服器「${N} 的 IP 是多少？」` + (i === 0 ? "（root server 的位址是預先設定在每台 DNS server 上的）" : ""), ln("Reply r = askServer(zone, name);"), { local: "active", zone: zst, edge: { [z]: "active" }, msg: ask(z) }));
        if (i < zs.length - 1) {
          const next = zs[i + 1];
          r.push(frame(m, `${esc(zname)} 伺服器<b>不知道答案</b>，它只知道下一層：「${esc(next)} 歸某某伺服器管，你去問它」。這種回覆叫 <b>referral</b>。每一層只管自己那一段名稱，這就是 DNS 的<b>階層式、分散式</b>設計。`, ln("strcpy(r.nextZone, p);"), { local: "active", zone: { [z]: "default", [next]: "compare" }, edge: { [z]: "active" }, msg: { at: "local", label: "referral：去問 " + next, state: "new" } }));
        } else {
          const ip = RECORDS[name];
          if (!ip) {
            r.push(frame(m, `${esc(zname)} 就是 ${N} 的 <b>authoritative server</b>（名稱直接屬於它的 zone），它查自己的資料：<b>沒有這個名稱</b>，回覆 NXDOMAIN。`, ln("if (!r.found) return -1;"), { local: "removed", zone: { [z]: "removed" }, edge: { [z]: "active" }, msg: { at: "local", label: "NXDOMAIN：查無此名稱", state: "removed" } }));
            r.push(frame(m, `Local DNS 回報你的電腦「查無此名稱」。共問了 ${queries} 台伺服器；referral 的路照樣走完了，只是最後一層說沒有。`, ln("if (!r.found) return -1;"), { host: "removed", edge: { host: "active" }, msg: { at: "host", label: "查無此名稱", state: "removed" } }));
            return r.frames;
          }
          r.push(frame(m, `${esc(zname)} 是 ${N} 的 <b>authoritative server</b>，它直接回答：${N} = <b>${ip}</b>（示意位址）。`, ln("if (strcmp(parentOf(name), zone) == 0) {"), { local: "found", zone: { [z]: "found" }, edge: { [z]: "active" }, msg: { at: "local", label: "答案：" + ip, state: "found" } }));
          m.cache.push({ name, ip });
          r.push(frame(m, `Local DNS 把答案存進快取（存多久由紀錄的 TTL 決定），下次有人查同一個名稱就直接回答。`, ln("dnsCacheStore(name, r.ip);"), { local: "found", hitRow: name, msg: { at: "local", label: "答案：" + ip, state: "found" } }));
          r.push(frame(m, `把 ${ip} 回給你的電腦。這次 Local DNS 共問了 <b>${queries}</b> 台伺服器（root ＋ ${queries - 1} 層），你的電腦只問了 1 次。`, ln("return queries;"), { host: "found", edge: { host: "active" }, msg: { at: "host", label: "答案：" + ip, state: "found" } }));
          return r.frames;
        }
        // 下一輪
      }
      return r.frames;
    }

    function validate(s) {
      const name = s.trim().toLowerCase().replace(/\.$/, "");
      if (!name) return { err: "請輸入一個網域名稱，例如 www.ncu.edu.tw" };
      if (name.length > 24) return { err: `名稱最多 24 個字元（目前 ${name.length} 個），畫面才放得下` };
      const labels = name.split(".");
      if (labels.length < 2 || labels.length > 5) return { err: "名稱要有 2～5 段（用 . 分開），例如 example.com、www.ncu.edu.tw" };
      if (labels.some((l) => !/^[a-z0-9]([a-z0-9-]{0,10}[a-z0-9])?$/.test(l))) return { err: "每一段只能用英文字母、數字和連字號 -，長度 1～12，且不能以 - 開頭或結尾" };
      return { name };
    }

    const input = ui.input(player, { value: "www.ncu.edu.tw", width: 150 });
    function go(s) {
      const v = validate(s);
      if (v.err) {
        flash(input);
        player.load([frame({ zones: ["."], cache, title: "輸入有誤", sub: "" }, `${iconHTML("alert")} ${esc(v.err)}`, null)], { autoplay: false });
        return;
      }
      player.load(resolve(v.name));
      if (RECORDS[v.name] && !cache.find((e) => e.name === v.name)) cache.push({ name: v.name, ip: RECORDS[v.name] });
    }
    ui.button(player, "查詢", () => go(input.value));
    ui.button(player, "www.ncu.edu.tw", () => { input.value = "www.ncu.edu.tw"; go(input.value); }, "ghost");
    ui.button(player, "example.com", () => { input.value = "example.com"; go(input.value); }, "ghost");
    ui.button(player, "不存在 ftp.ncu.edu.tw", () => { input.value = "ftp.ncu.edu.tw"; go(input.value); }, "ghost");
    ui.button(player, "清空快取", () => {
      cache = [];
      player.load([frame({ zones: zonesOf("www.ncu.edu.tw"), cache: [], title: "Local DNS 快取已清空", sub: "" }, `快取清空了，下一次查詢會從 root 重新問起。`, null)], { autoplay: false });
    }, "ghost");

    const demo = resolve("www.ncu.edu.tw");
    demo[0].caption = iconHTML("play") + " 按播放看示範：第一次查 www.ncu.edu.tw。播完再按「查詢」查同一個名稱，就會命中快取。";
    player.load(demo, { autoplay: false });
    cache = [{ name: "www.ncu.edu.tw", ip: RECORDS["www.ncu.edu.tw"] }];
  });

  /* ==================================================================
     靜態圖
     ================================================================== */
  figure("cn-layers", () => {
    const L = [
      ["Application 應用層", "HTTP、FTP、SMTP、POP3、DNS、DHCP", "message", "g1"],
      ["Transport 傳輸層", "TCP（可靠、連線導向）、UDP（不保證送達）", "segment", "g2"],
      ["Network 網路層", "IP（IPv4／IPv6）、ICMP；路由：OSPF、BGP", "datagram（packet）", "g3"],
      ["Link 資料鏈結層", "Ethernet、Wi-Fi、ARP；switch 在這層", "frame", "g4"],
      ["Physical 實體層", "網路線、光纖、無線電的訊號", "bit", "g6"],
    ];
    const nodes = [], labels = [];
    L.forEach(([n, p, pdu, tone], i) => {
      const y = 62 + i * 50;
      nodes.push(box("l" + i, n, 110, y, 180, 40, "default", { tone }));
      labels.push(txt("p" + i, 216, y, p, "", "start"));
      labels.push(txt("d" + i, 620, y, pdu, "strong", "middle"));
    });
    labels.push(txt("h1", 110, 22, "TCP/IP 五層", "strong", "middle"));
    labels.push(txt("h2", 216, 22, "代表協定與設備", "strong", "start"));
    labels.push(txt("h3", 620, 22, "這層的資料單位", "strong", "middle"));
    labels.push(txt("tls", 216, 86, "TLS 夾在應用層和 TCP 之間：HTTPS = HTTP over TLS", "warn", "start"));
    return { width: 700, height: 300, nodes, edges: [], pointers: [], labels };
  });

  figure("cn-encap", () => {
    const rows = [
      [["HTTP 資料", 250, "g1"]],
      [["TCP hdr", 76, "g2"], ["HTTP 資料", 250, "g1"]],
      [["IP hdr", 76, "g3"], ["TCP hdr", 76, "g2"], ["HTTP 資料", 250, "g1"]],
      [["Eth hdr", 76, "g4"], ["IP hdr", 76, "g3"], ["TCP hdr", 76, "g2"], ["HTTP 資料", 250, "g1"], ["FCS", 48, "g4"]],
    ];
    const names = ["應用層：message", "傳輸層：segment", "網路層：datagram", "鏈結層：frame"];
    const nodes = [], labels = [];
    rows.forEach((r, i) => {
      const y = 40 + i * 52;
      const total = r.reduce((s, c) => s + c[1], 0);
      let x = 690 - total;
      r.forEach(([t, w, tone], k) => {
        nodes.push(box(`e${i}-${k}`, t, x + w / 2, y, w - 4, 34, "default", { tone }));
        x += w;
      });
      labels.push(txt("n" + i, 16, y, names[i], "strong", "start"));
    });
    labels.push(txt("down", 16, 236, "送出：由上往下，每層在前面加上自己的 header（封裝）；收到：由下往上，每層拆掉自己的 header（解封裝）", "", "start"));
    return { width: 700, height: 252, nodes, edges: [], pointers: [], labels };
  });

  figure("cn-translate", () => {
    const R = [
      ["DNS", "www.ncu.edu.tw", "名稱", "203.0.113.10", "IP（第 3 層）", "g1"],
      ["ARP", "192.168.1.20", "IP（第 3 層）", "BB:BB:…:20", "MAC（第 2 層）", "g4"],
      ["NAT", "192.168.1.10:5000", "私有 IP:port", "198.51.100.1:40001", "公有 IP:port", "g3"],
      ["DHCP", "剛開機、沒有 IP", "新加入的主機", "192.168.1.10", "配到的 IP＋gateway＋DNS", "g2"],
    ];
    const nodes = [], edges = [], labels = [];
    R.forEach(([p, a, an, b, bn, tone], i) => {
      const y = 44 + i * 66;
      nodes.push(box("p" + i, p, 60, y, 80, 36, "default", { tone }));
      nodes.push(box("a" + i, a, 240, y, 190, 36, "default", { sub: an }));
      nodes.push(box("b" + i, b, 560, y, 190, 36, "default", { sub: bn }));
      edges.push({ from: "a" + i, to: "b" + i, directed: true, state: "visited" });
    });
    labels.push(txt("nat", 400, 160, "雙向", "strong", "middle"));
    return { width: 700, height: 300, nodes, edges, pointers: [], labels };
  });

  figure("cn-dns-tree", () => {
    const N = [
      ["root", "root（.）", 350, 36], ["com", "com", 200, 112], ["tw", "tw", 400, 112], ["org", "org", 600, 112],
      ["ex", "example.com", 200, 188], ["edu", "edu.tw", 330, 188], ["comtw", "com.tw", 500, 188],
      ["ncu", "ncu.edu.tw", 250, 264], ["ntu", "ntu.edu.tw", 420, 264],
    ];
    const path = new Set(["root", "tw", "edu", "ncu"]);
    const tone = { root: "g3", com: "g4", tw: "g4", org: "g4", ex: "g5", edu: "g4", comtw: "g4", ncu: "g5", ntu: "g5" };
    const nodes = N.map(([id, l, x, y]) => box(id, l, x, y, 124, 34, path.has(id) ? "visited" : "default", { tone: tone[id] }));
    const E = [["root", "com"], ["root", "tw"], ["root", "org"], ["com", "ex"], ["tw", "edu"], ["tw", "comtw"], ["edu", "ncu"], ["edu", "ntu"]];
    const edges = E.map(([a, b]) => ({ from: a, to: b, state: path.has(a) && path.has(b) ? "visited" : "default" }));
    const labels = [
      txt("l1", 20, 36, "root server", "strong", "start"),
      txt("l2", 20, 112, "TLD server", "strong", "start"),
      txt("l3", 20, 264, "authoritative", "strong", "start"),
      txt("l4", 20, 284, "server", "strong", "start"),
      txt("ann", 690, 264, "查 www.ncu.edu.tw 走的路", "", "end"),
    ];
    return { width: 700, height: 300, nodes, edges, pointers: [], labels };
  });

  figure("cn-frag", () => {
    const nodes = [
      box("s4", "來源", 70, 70, 90, 36, "default", { tone: "g1" }),
      box("r4", "路由器", 300, 70, 110, 36, "active"),
      box("f1", "片段 1", 500, 40, 110, 26, "new"), box("f2", "片段 2", 500, 70, 110, 26, "new"), box("f3", "片段 3", 500, 100, 110, 26, "new"),
      box("d4", "目的端重組", 640, 70, 100, 36, "found", { tone: "g2" }),
      box("s6", "來源", 70, 210, 90, 36, "default", { tone: "g1" }),
      box("r6", "路由器", 300, 210, 110, 36, "removed"),
      box("x6", "丟掉", 500, 210, 110, 30, "removed"),
    ];
    const edges = [
      { from: "s4", to: "r4", directed: true }, { from: "r4", to: "f2", directed: true, state: "new" },
      { from: "f2", to: "d4", directed: true, state: "found" },
      { from: "s6", to: "r6", directed: true }, { from: "r6", to: "x6", directed: true, state: "removed" },
    ];
    const labels = [
      txt("h4", 20, 18, "IPv4：太大的封包，路由器自己切", "strong", "start"),
      txt("h6", 20, 156, "IPv6：路由器不分段，丟掉並回報", "strong", "start"),
      txt("m4", 185, 54, "4000 B", "", "middle"),
      txt("m6", 185, 194, "4000 B", "", "middle"),
      txt("mtu4", 400, 132, "下一段 MTU 1500", "", "middle"),
      txt("ic", 300, 256, "回傳 ICMPv6 Packet Too Big（附上 MTU）", "warn", "middle"),
      txt("ic2", 300, 278, "→ 來源自己切小再送（path MTU discovery）", "", "middle"),
    ];
    return { width: 700, height: 296, nodes, edges, pointers: [], labels };
  });

  figure("cn-as-routing", () => {
    const AS = [["AS1", 120, "g1"], ["AS2", 350, "g2"], ["AS3", 580, "g3"]];
    const nodes = [], edges = [], labels = [];
    AS.forEach(([n, cx, tone], i) => {
      labels.push(txt("an" + i, cx, 34, n + "（例如某個 ISP）", "strong", "middle"));
      nodes.push(box(`a${i}`, "R", cx - 50, 90, 44, 34, "default", { tone }));
      nodes.push(box(`b${i}`, "R", cx + 50, 90, 44, 34, "default", { tone }));
      nodes.push(box(`c${i}`, "R", cx, 170, 44, 34, "default", { tone }));
      edges.push({ from: `a${i}`, to: `c${i}`, tone }, { from: `b${i}`, to: `c${i}`, tone }, { from: `a${i}`, to: `b${i}`, tone });
    });
    edges.push({ from: "b0", to: "a1", state: "active", dashed: true }, { from: "b1", to: "a2", state: "active", dashed: true });
    labels.push(txt("in", 120, 222, "AS 內部：OSPF、RIP（intra-AS）", "", "middle"));
    labels.push(txt("bg", 350, 250, "AS 之間的虛線：BGP（inter-AS）", "warn", "middle"));
    return { width: 700, height: 270, nodes, edges, pointers: [], labels };
  });

  figure("cn-sdn", () => {
    const nodes = [
      box("ctl", "SDN Controller", 350, 44, 200, 40, "active"),
      box("s1", "交換器", 140, 190, 110, 36, "default"), box("s2", "交換器", 350, 190, 110, 36, "default"), box("s3", "交換器", 560, 190, 110, 36, "default"),
    ];
    const edges = [
      { from: "ctl", to: "s1", directed: true, state: "active", dashed: true }, { from: "ctl", to: "s2", directed: true, state: "active", dashed: true },
      { from: "ctl", to: "s3", directed: true, state: "active", dashed: true },
      { from: "s1", to: "s2" }, { from: "s2", to: "s3" },
    ];
    const labels = [
      txt("cp", 20, 108, "control plane：邏輯上集中", "strong", "start"),
      txt("cp2", 20, 128, "算路徑、下 flow table", "", "start"),
      txt("dp", 20, 246, "data plane：交換器只照 flow table 轉送封包", "strong", "start"),
      txt("ann", 690, 108, "傳統網路：每台路由器各自算路由", "", "end"),
      txt("ann2", 690, 128, "（control plane 分散在每一台裡）", "", "end"),
    ];
    return { width: 700, height: 262, nodes, edges, pointers: [], labels };
  });
})();
