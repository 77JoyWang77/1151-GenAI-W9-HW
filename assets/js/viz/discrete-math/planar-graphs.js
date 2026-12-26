/* =====================================================================
   Planar Graphs（平面圖）主題的視覺化
   - planar-check : 邊數上界 → 三角形 / 2v − 4 → Kuratowski 子圖 → 平面嵌入、面度數、Euler 公式
   - 靜態圖：planar-k4-drawings、planar-faces、planar-k5-k33、planar-subdivision、planar-petersen、planar-dual
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, register, ui, esc, iconHTML, figure } = window.DSViz;

  const CODE = [
    "int planarCheck(void) {                        /* 1：平面圖，0：不是 */",
    "  int v = n, e = edgeCount();",
    "  if (v < 3) return 1;                         /* 1、2 個點一定畫得出來 */",
    "  if (e > 3 * v - 6) return 0;                 /* 違反 e ≤ 3v − 6 */",
    "  if (!hasTriangle() && e > 2 * v - 4) return 0;   /* 沒有三角形卻違反 e ≤ 2v − 4 */",
    "  if (hasK5Subdivision() || hasK33Subdivision()) return 0;   /* Kuratowski 定理 */",
    "  return 1;                                    /* 沒有 K5、K3,3 細分 ⇔ 平面圖 */",
    "}",
    "",
    "int eulerCheck(int f, const int fdeg[], int k) {",
    "  int sum = 0, e = edgeCount();",
    "  for (int i = 0; i < f; i++) sum += fdeg[i];  /* 每條邊的兩側各算一次（橋的兩側是同一個面） */",
    "  if (sum != 2 * e) return 0;                  /* 面度數總和 = 2e */",
    "  return n - e + f == k + 1;                   /* 連通時 k = 1：v − e + f = 2 */",
    "}",
  ];
  const ln = (s) => CODE.findIndex((l) => l.includes(s)) + 1;
  const LN = {
    count: ln("int v = n, e = edgeCount();"),
    small: ln("if (v < 3) return 1;"),
    b3: ln("if (e > 3 * v - 6) return 0;"),
    b2: ln("if (!hasTriangle() && e > 2 * v - 4)"),
    kur: ln("hasK5Subdivision() || hasK33Subdivision()"),
    planar: ln("沒有 K5、K3,3 細分"),
    fsum: ln("sum += fdeg[i]"),
    fchk: ln("if (sum != 2 * e)"),
    euler: ln("return n - e + f == k + 1;"),
  };

  const L = (i) => String.fromCharCode(65 + i);
  const MAX_V = 10, MAX_E = 20;
  const GX0 = 30, GX1 = 420, GY0 = 34, GY1 = 384;   // 圖的區域；右邊 x ≥ 440 放說明文字
  const IX = 446;

  // ---------- 內建例子：edges、初始畫法 pos、（平面圖）漂亮的嵌入 embed ----------
  const ring = (k, cx, cy, r, rot = -90) => Array.from({ length: k }, (_, i) => {
    const a = (rot + (360 / k) * i) * Math.PI / 180;
    return [Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))];
  });
  const PRESETS = {
    "K4": { edges: "AB AC AD BC BD CD", pos: [[100, 70], [340, 70], [340, 320], [100, 320]],
      embed: [[220, 46], [70, 350], [370, 350], [220, 240]] },
    "K5": { edges: "AB AC AD AE BC BD BE CD CE DE", pos: ring(5, 220, 210, 160) },
    "K3,3": { edges: "AD AE AF BD BE BF CD CE CF", pos: [[90, 80], [220, 80], [350, 80], [90, 320], [220, 320], [350, 320]] },
    "Petersen": { edges: "AB BC CD DE EA AF BG CH DI EJ FH HJ JG GI IF", pos: ring(5, 220, 214, 165).concat(ring(5, 220, 214, 78)) },
    "立方體": { edges: "AB BC CD DA EF FG GH HE AE BF CG DH",
      pos: [[70, 150], [270, 150], [270, 350], [70, 350], [170, 50], [370, 50], [370, 250], [170, 250]],
      embed: [[50, 50], [390, 50], [390, 370], [50, 370], [150, 150], [290, 150], [290, 270], [150, 270]] },
    "3v−6 剛好": { edges: "AB AC AD AG BC BE BH CD CE CF DE DF EF DG GF GH FH EH",
      pos: [[80, 40], [360, 40], [220, 115], [150, 190], [290, 190], [220, 265], [80, 340], [360, 340]] },
    "兩塊": { edges: "AB AC AD BC BD CD EF FG GE", pos: [[60, 120], [250, 120], [250, 320], [60, 320], [330, 110], [400, 300], [300, 260]],
      embed: [[150, 60], [40, 330], [260, 330], [150, 245], [355, 120], [410, 300], [300, 300]] },
  };

  // ---------- 解析輸入 ----------
  function parse(text) {
    const toks = text.trim().toUpperCase().split(/[\s,]+/).filter(Boolean);
    if (!toks.length) return "請輸入邊，例如：AB BC CA";
    if (toks.length > MAX_E) return `最多 ${MAX_E} 條邊，動畫才放得下。`;
    const edges = [], seen = {};
    let n = 0;
    for (const t of toks) {
      if (!/^[A-J][A-J]$/.test(t)) return `「${esc(t)}」不是合法的邊：請用兩個 A～J 的字母，例如 AB（最多 10 個頂點）。`;
      const u = t.charCodeAt(0) - 65, v = t.charCodeAt(1) - 65;
      if (u === v) return `「${esc(t)}」是自迴圈（loop）。邊數上界只對簡單圖成立，本動畫只處理簡單圖。`;
      const key = Math.min(u, v) + "-" + Math.max(u, v);
      if (seen[key]) return `「${esc(t)}」重複了：重邊會讓 e ≤ 3v − 6 失效（例如兩點之間 10 條平行邊也畫得出來），本動畫只處理簡單圖。`;
      seen[key] = 1;
      edges.push({ id: "e" + key, u: Math.min(u, v), v: Math.max(u, v) });
      n = Math.max(n, u + 1, v + 1);
    }
    if (n < 2) return "至少要有一條邊。";
    return { n, edges };
  }

  // ---------- 圖論小工具 ----------
  function makeAdj(G) {
    const A = Array.from({ length: G.n }, () => Array(G.n).fill(0));
    G.edges.forEach((e) => { A[e.u][e.v] = A[e.v][e.u] = 1; });
    return A;
  }
  function comps(G, A) {
    const id = Array(G.n).fill(-1), list = [];
    for (let s = 0; s < G.n; s++) {
      if (id[s] >= 0) continue;
      const c = [s]; id[s] = list.length;
      for (let i = 0; i < c.length; i++) for (let y = 0; y < G.n; y++) if (A[c[i]][y] && id[y] < 0) { id[y] = list.length; c.push(y); }
      list.push(c.sort((a, b) => a - b));
    }
    return list;
  }
  function findTriangle(G, A) {
    for (let a = 0; a < G.n; a++) for (let b = a + 1; b < G.n; b++) if (A[a][b])
      for (let c = b + 1; c < G.n; c++) if (A[a][c] && A[b][c]) return [a, b, c];
    return null;
  }
  function girth(G, A) {
    let best = 0;
    for (let s = 0; s < G.n; s++) {
      const dist = Array(G.n).fill(-1), par = Array(G.n).fill(-1), q = [s]; dist[s] = 0;
      for (let h = 0; h < q.length; h++) {
        const x = q[h];
        for (let y = 0; y < G.n; y++) {
          if (!A[x][y]) continue;
          if (dist[y] < 0) { dist[y] = dist[x] + 1; par[y] = x; q.push(y); }
          else if (par[x] !== y) { const len = dist[x] + dist[y] + 1; if (!best || len < best) best = len; }
        }
      }
    }
    return best;
  }

  // Kuratowski：和 C 程式同一套回溯（找分支點，再找內部不相交的路徑）
  function kuratowski(G, A) {
    const n = G.n, deg = A.map((r) => r.reduce((s, x) => s + x, 0));
    let budget = 3e6;
    function tryB(Aset, Bset) {
      const isB = Array(n).fill(false), inner = Array(n).fill(false);
      Aset.concat(Bset).forEach((v) => (isB[v] = true));
      const pairs = [];
      if (!Bset.length) { for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) pairs.push([Aset[i], Aset[j]]); }
      else Aset.forEach((a) => Bset.forEach((b) => pairs.push([a, b])));
      const routes = [];
      function walk(x, t, k, path) {
        if (--budget < 0) return false;
        path.push(x);
        if (A[x][t]) { routes[k] = path.concat([t]); if (link(k + 1)) return true; }
        for (let y = 0; y < n; y++) if (A[x][y] && !isB[y] && !inner[y]) {
          inner[y] = true;
          if (walk(y, t, k, path)) return true;
          inner[y] = false;
        }
        path.pop();
        return false;
      }
      function link(k) { return k === pairs.length ? true : walk(pairs[k][0], pairs[k][1], k, []); }
      return link(0) ? routes.map((r) => r.slice()) : null;
    }
    const comb = (arr, k, start = 0, cur = [], out = []) => {
      if (cur.length === k) { out.push(cur.slice()); return out; }
      for (let i = start; i < arr.length; i++) { cur.push(arr[i]); comb(arr, k, i + 1, cur, out); cur.pop(); }
      return out;
    };
    const d4 = [...Array(n).keys()].filter((v) => deg[v] >= 4);
    for (const s of comb(d4, 5)) {
      const r = tryB(s, []);
      if (r) return { type: "K5", A: s, B: [], routes: r };
      if (budget < 0) return { type: "timeout" };
    }
    const d3 = [...Array(n).keys()].filter((v) => deg[v] >= 3);
    for (const s of comb(d3, 6)) {
      for (const rest of comb(s.slice(1), 2)) {
        const As = [s[0]].concat(rest), Bs = s.filter((v) => !As.includes(v));
        const r = tryB(As, Bs);
        if (r) return { type: "K33", A: As, B: Bs, routes: r };
        if (budget < 0) return { type: "timeout" };
      }
    }
    return null;
  }

  // ---------- 幾何：交叉、嵌入、面 ----------
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function segX(p1, p2, p3, p4) {     // 兩線段是否在內部相交（共用端點不算）
    const d1 = cross(p3, p4, p1), d2 = cross(p3, p4, p2), d3 = cross(p1, p2, p3), d4 = cross(p1, p2, p4);
    return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
  }
  function crossings(G, P) {
    const out = [];
    for (let i = 0; i < G.edges.length; i++) for (let j = i + 1; j < G.edges.length; j++) {
      const a = G.edges[i], b = G.edges[j];
      if (a.u === b.u || a.u === b.v || a.v === b.u || a.v === b.v) continue;
      if (segX(P[a.u], P[a.v], P[b.u], P[b.v])) out.push([a, b]);
    }
    return out;
  }
  function distSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function valid(G, P) {
    for (let i = 0; i < G.n; i++) {
      const [x, y] = P[i];
      if (!(x >= GX0 && x <= GX1 && y >= GY0 && y <= GY1)) return false;
      for (let j = i + 1; j < G.n; j++) if (Math.hypot(x - P[j][0], y - P[j][1]) < 44) return false;
      for (const e of G.edges) if (e.u !== i && e.v !== i && distSeg(P[i], P[e.u], P[e.v]) < 16) return false;
    }
    return crossings(G, P).length === 0;
  }
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // 找一個不交叉的直線畫法：每個連通分量一塊區域；先試 Tutte（外圈固定在凸多邊形、其他點取鄰居平均），不行再隨機彈簧
  function findEmbedding(G, A, compList) {
    const P = Array(G.n);
    const big = compList.filter((c) => c.length > 1), iso = compList.filter((c) => c.length === 1);
    iso.forEach((c, i) => (P[c[0]] = [GX1 - 8, GY0 + 10 + 52 * i]));   // 孤立點排在最右邊一直行
    const total = big.reduce((s, c) => s + c.length + 1, 0), W = GX1 - GX0 - (iso.length ? 56 : 0);   // +1：小分量也要有地方放
    let x0 = GX0;
    for (const c of big) {
      const w = (W * (c.length + 1)) / total, cx = x0 + w / 2, cy = (GY0 + GY1) / 2;
      const R = Math.max(10, Math.min(w / 2 - 26, (GY1 - GY0) / 2 - 8));   // 相鄰兩塊之間至少留 52px
      x0 += w;
      const sub = embedComp(G, A, c, cx, cy, R);
      if (!sub) return null;
      c.forEach((v) => (P[v] = sub[v]));
    }
    return valid(G, P) ? P.map((p) => [Math.round(p[0]), Math.round(p[1])]) : null;
  }
  function embedComp(G, A, c, cx, cy, R) {
    const inC = new Set(c), edgesC = G.edges.filter((e) => inC.has(e.u));
    const H = { n: G.n, edges: edgesC };
    const ok = (P) => {
      for (const i of c) {
        const [x, y] = P[i];
        if (!isFinite(x) || Math.abs(x - cx) > R + 4 || Math.abs(y - cy) > R + 4) return false;
        for (const j of c) if (j > i && Math.hypot(x - P[j][0], y - P[j][1]) < 44) return false;
        for (const e of edgesC) if (e.u !== i && e.v !== i && distSeg(P[i], P[e.u], P[e.v]) < 16) return false;
      }
      return crossings(H, P).length === 0;
    };
    // 拔掉葉子，剩下 2-core
    const deg = {}; c.forEach((v) => (deg[v] = c.filter((u) => A[v][u]).length));
    const removed = [], alive = new Set(c);
    let changed = true;
    while (changed) {
      changed = false;
      for (const v of [...alive]) if (deg[v] <= 1) {
        alive.delete(v); removed.push(v); changed = true;
        c.forEach((u) => { if (A[v][u] && alive.has(u)) deg[u]--; });
      }
    }
    const core = [...alive];
    const attach = (P) => {       // 把拔掉的點（樹枝）依反順序掛回去：放在父點旁邊最空的方向
      for (let k = removed.length - 1; k >= 0; k--) {
        const v = removed[k];
        const par = c.find((u) => A[v][u] && P[u]);
        if (par === undefined) { P[v] = [cx, cy]; continue; }
        const angs = c.filter((u) => A[par][u] && P[u] && u !== v).map((u) => Math.atan2(P[u][1] - P[par][1], P[u][0] - P[par][0])).sort((a, b) => a - b);
        let best = Math.atan2(P[par][1] - cy, P[par][0] - cx);
        if (angs.length) {
          let gap = -1;
          for (let i = 0; i < angs.length; i++) {
            const a = angs[i], b = i + 1 < angs.length ? angs[i + 1] : angs[0] + 2 * Math.PI;
            if (b - a > gap) { gap = b - a; best = (a + b) / 2; }
          }
        }
        const len = Math.max(48, Math.min(80, R * 0.45));
        P[v] = [P[par][0] + len * Math.cos(best), P[par][1] + len * Math.sin(best)];
      }
      return P;
    };
    const cands = [];
    if (!core.length) {           // 樹：從 c[0] 開始一層一層排
      const P = {}; const root = c[0]; P[root] = [cx, cy - R + 20];
      const layer = [[root]], seen = new Set([root]);
      while (layer[layer.length - 1].length) {
        const nx = [];
        layer[layer.length - 1].forEach((v) => c.forEach((u) => { if (A[v][u] && !seen.has(u)) { seen.add(u); nx.push(u); } }));
        layer.push(nx);
      }
      const L = layer.filter((l) => l.length);
      L.forEach((l, d) => l.forEach((v, i) => (P[v] = [cx - R + ((i + 1) * 2 * R) / (l.length + 1), cy - R + 20 + (d * (2 * R - 40)) / Math.max(1, L.length - 1)])));
      cands.push(P);
    } else {
      // 列出 2-core 裡的 cycle 當外圈（最多 400 個）
      const cycles = [], cs = core.slice().sort((a, b) => a - b);
      for (const s of cs) {
        const path = [s], on = new Set([s]);
        (function dfs(x) {
          if (cycles.length > 400) return;
          for (const y of cs) {
            if (!A[x][y] || y < s) continue;
            if (y === s && path.length >= 3 && path[1] < path[path.length - 1]) cycles.push(path.slice());
            else if (!on.has(y) && y !== s) { on.add(y); path.push(y); dfs(y); path.pop(); on.delete(y); }
          }
        })(s);
      }
      cycles.sort((a, b) => b.length - a.length);
      for (const cyc of cycles) {
        const P = {};
        const pts = ring(cyc.length, cx, cy, R * (removed.length ? 0.72 : 1));
        cyc.forEach((v, i) => (P[v] = pts[i]));
        const inner = core.filter((v) => !cyc.includes(v));
        inner.forEach((v) => (P[v] = [cx, cy]));
        for (let it = 0; it < 400; it++) inner.forEach((v) => {
          let sx = 0, sy = 0, k = 0;
          core.forEach((u) => { if (A[v][u]) { sx += P[u][0]; sy += P[u][1]; k++; } });
          P[v] = [sx / k, sy / k];
        });
        cands.push(attach(P));
      }
    }
    for (const P of cands) if (ok(P)) return P;
    // 退火：目標 = 1000 × 交叉數 + 點太近的懲罰；每次隨機搬一個點，變好（或偶爾變差）就接受。固定種子，結果可重現
    const rand = rng(7 + c.length * 31 + edgesC.length);
    const cost = (P) => {
      let s = 1000 * crossings(H, P).length;
      for (const i of c) {
        for (const j of c) if (j > i) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d < 70) s += (d < 46 ? 60 : 0) + 70 - d; }
        for (const e of edgesC) if (e.u !== i && e.v !== i) { const d = distSeg(P[i], P[e.u], P[e.v]); if (d < 30) s += (d < 18 ? 60 : 0) + 3 * (30 - d); }
      }
      return s;
    };
    const starts = cands.slice(0, 6).map((P) => {
      const Q = {}; c.forEach((v) => (Q[v] = [Math.max(cx - R, Math.min(cx + R, P[v][0] + rand() * 6 - 3)), Math.max(cy - R, Math.min(cy + R, P[v][1] + rand() * 6 - 3))])); return Q;
    });
    const t0 = Date.now();
    for (let si = 0; si < 40 && (si < 10 || Date.now() - t0 < 800); si++) {   // 至少 10 個起點，最多試 0.8 秒
      const S = starts[si] || (() => { const Q = {}; c.forEach((v) => (Q[v] = [cx + (rand() * 2 - 1) * R, cy + (rand() * 2 - 1) * R])); return Q; })();
      const P = {}; c.forEach((v) => (P[v] = S[v].slice()));
      let cur = cost(P), T = 60;
      for (let it = 0; it < 3000; it++, T *= 0.998) {
        if (cur < 1000 && ok(P) && (cur === 0 || it > 1500)) break;   // 不交叉、間距夠就停（給 1500 步讓它再撐開一點）
        const v = c[Math.floor(rand() * c.length)], old = P[v];
        P[v] = rand() < 0.3 ? [cx + (rand() * 2 - 1) * R, cy + (rand() * 2 - 1) * R]
          : [Math.max(cx - R, Math.min(cx + R, old[0] + (rand() * 2 - 1) * 40)), Math.max(cy - R, Math.min(cy + R, old[1] + (rand() * 2 - 1) * 40))];
        const nc = cost(P);
        if (nc <= cur || rand() < Math.exp((cur - nc) / T)) cur = nc; else P[v] = old;
      }
      if (ok(P)) return P;
    }
    return null;
  }

  // 依直線畫法找出所有面：每個頂點的鄰居依角度排序，沿著「下一條」邊繞
  function traceFaces(G, P, compList) {
    const nb = Array.from({ length: G.n }, () => []);
    G.edges.forEach((e) => { nb[e.u].push(e.v); nb[e.v].push(e.u); });
    const ang = (a, b) => Math.atan2(P[b][1] - P[a][1], P[b][0] - P[a][0]);
    nb.forEach((l, v) => l.sort((a, b) => ang(v, a) - ang(v, b)));
    const used = new Set(), faces = [];
    G.edges.forEach((e) => [[e.u, e.v], [e.v, e.u]].forEach(([a, b]) => {
      if (used.has(a + ">" + b)) return;
      const darts = [];
      let u = a, v = b;
      while (!used.has(u + ">" + v)) {
        used.add(u + ">" + v); darts.push([u, v]);
        const l = nb[v], i = l.indexOf(u), w = l[(i - 1 + l.length) % l.length];
        u = v; v = w;
      }
      let area = 0;
      darts.forEach(([x, y]) => (area += P[x][0] * P[y][1] - P[y][0] * P[x][1]));
      faces.push({ darts, area: area / 2 });
    }));
    // 每個有邊的分量：面積「最負」的那個面是它的外圍；所有分量的外圍合成同一個外部面
    const compOf = Array(G.n); compList.forEach((c, k) => c.forEach((v) => (compOf[v] = k)));
    const outerIdx = new Set();
    compList.forEach((c, k) => {
      const fs = faces.map((f, i) => [f, i]).filter(([f]) => compOf[f.darts[0][0]] === k);
      if (!fs.length) return;
      fs.sort((x, y) => x[0].area - y[0].area);
      outerIdx.add(fs[0][1]);
    });
    const inner = faces.filter((f, i) => !outerIdx.has(i));
    const outerDarts = [].concat(...faces.filter((f, i) => outerIdx.has(i)).map((f) => f.darts));
    return { inner, outer: { darts: outerDarts } };
  }
  function labelPoint(face, G, P) {   // 面內離所有邊最遠的格點
    const poly = face.darts.map(([u]) => P[u]);
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const inside = (x, y) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    let best = null, bd = -1;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 4) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 4) {
      if (!inside(x, y)) continue;
      let d = Infinity;
      G.edges.forEach((e) => (d = Math.min(d, distSeg([x, y], P[e.u], P[e.v]))));
      for (let v = 0; v < G.n; v++) d = Math.min(d, Math.hypot(x - P[v][0], y - P[v][1]) - 14);
      if (d > bd) { bd = d; best = [x, y]; }
    }
    return best ? [best[0], best[1], bd] : [poly[0][0], poly[0][1], 0];
  }

  // ===================================================================
  register("planar-check", function (root) {
    const player = new Player(root, {
      title: "Planar Graphs 平面圖判斷",
      width: 690, height: 420, code: CODE, wide: true,
      legend: [["compare", "目前檢查 / 這個面"], ["active", "三角形 / K3,3 一側"], ["visited", "細分路徑"], ["found", "成立"], ["removed", "違反 / 交叉"], ["muted", "沒用到"]],
    });

    let G = null, P = null, A = null, name = "";
    const deg = (v) => G.edges.filter((e) => e.u === v || e.v === v).length;

    function frame(caption, line, opt = {}) {
      const vs = opt.v || {}, es = opt.e || {}, pos = opt.pos || P;
      const nodes = [], edges = [], labels = [];
      for (let i = 0; i < G.n; i++) nodes.push({ id: "v" + i, label: L(i), x: pos[i][0], y: pos[i][1], r: 17, state: vs[i] || opt.vdef || "default", sub: opt.showDeg ? `deg ${deg(i)}` : "" });
      G.edges.forEach((e) => edges.push({ id: e.id, from: "v" + e.u, to: "v" + e.v, state: es[e.id] || opt.edef || "default", dashed: (opt.dash || {})[e.id] || false }));
      (opt.flabels || []).forEach((f, k) => labels.push({ id: "f" + k, x: f.x, y: f.y + 5, text: f.text, cls: f.cls || "strong", anchor: "middle" }));
      (opt.info || []).forEach((t, k) => labels.push({ id: "i" + k, x: IX, y: 40 + k * 27, text: t[0], cls: t[1] || "", anchor: "start" }));
      return { nodes, edges, pointers: [], labels, caption, line };
    }

    function run() {
      player.setCode(CODE);
      const r = new Recorder();
      const v = G.n, e = G.edges.length;
      const CL = comps(G, A), k = CL.length;
      const iso = CL.filter((c) => c.length === 1).map((c) => L(c[0]));
      const info = [[`v = ${v}，e = ${e}`, "strong"], [`連通分量 k = ${k}`, ""]];
      const sumDeg = [...Array(v).keys()].reduce((s, i) => s + deg(i), 0);
      r.push(frame(`先數：<b>v = ${v}</b> 個頂點、<b>e = ${e}</b> 條邊（度數總和 ${sumDeg} = 2e）。${k > 1 ? `圖有 <b>${k}</b> 個連通分量${iso.length ? `（${iso.join("、")} 是孤立點）` : ""}，後面的 Euler 公式要用 v − e + f = k + 1。` : "圖是連通的。"}`, LN.count, { showDeg: true, info }));
      if (v < 3) {
        r.push(frame(`只有 ${v} 個頂點，怎麼畫都不會交叉，一定是平面圖。注意 e ≤ 3v − 6 在 v &lt; 3 時不適用：v = 2、e = 1 時 3v − 6 = 0 &lt; 1。`, LN.small, { info: info.concat([["v < 3 → 平面圖", "ok"]]) }));
        return planarPart(r, info, CL);
      }
      const b3 = 3 * v - 6;
      if (e > b3) {
        r.push(frame(`簡單平面圖（v ≥ 3）一定滿足 e ≤ 3v − 6 = ${b3}。這裡 e = ${e} &gt; ${b3}，<b>違反上界，一定不是平面圖</b>，不用再找子圖。邊太多：每個面至少要 3 條邊圍，${e} 條邊圍不出 Euler 公式要的 f = ${e - v + k + 1} 個面。`, LN.b3,
          { edef: "removed", showDeg: true, info: info.concat([[`3v − 6 = ${b3}`, ""], [`e = ${e} > ${b3}`, "warn"], ["→ 不是平面圖", "warn"]]) }));
        return r.frames;
      }
      const inf2 = info.concat([[`e = ${e} ≤ 3v − 6 = ${b3}`, "ok"]]);
      r.push(frame(`e = ${e} ≤ 3v − 6 = ${b3}，沒有違反。但這只是<b>必要條件</b>：符合不代表就是平面圖，繼續檢查。`, LN.b3, { showDeg: true, info: inf2 }));
      const tri = findTriangle(G, A);
      let inf3;
      if (tri) {
        const vs = {}, es = {};
        tri.forEach((x) => (vs[x] = "active"));
        G.edges.forEach((ed) => { if (tri.includes(ed.u) && tri.includes(ed.v)) es[ed.id] = "active"; });
        inf3 = inf2.concat([[`有三角形 ${tri.map(L).join("")}`, ""], ["→ 2v − 4 不適用", ""]]);
        r.push(frame(`圖裡有三角形 <b>${tri.map(L).join("–")}</b>，面可能只有 3 條邊，所以更緊的 e ≤ 2v − 4 <b>不能用</b>。`, LN.b2, { v: vs, e: es, info: inf3 }));
      } else {
        const b2 = 2 * v - 4;
        if (e > b2) {
          r.push(frame(`找不到三角形，每個面至少 4 條邊：4f ≤ 2e，代入 Euler 公式得 e ≤ 2v − 4 = ${b2}。這裡 e = ${e} &gt; ${b2}，<b>違反，一定不是平面圖</b>。${name === "K3,3" ? "這就是 K3,3 非平面的標準證法：只用 3v − 6 = 12 判不出來。" : ""}`, LN.b2,
            { edef: "removed", info: inf2.concat([["沒有三角形", ""], [`2v − 4 = ${b2}`, ""], [`e = ${e} > ${b2}`, "warn"], ["→ 不是平面圖", "warn"]]) }));
          return r.frames;
        }
        inf3 = inf2.concat([["沒有三角形", ""], [`e = ${e} ≤ 2v − 4 = ${b2}`, "ok"]]);
        const gg = girth(G, A);
        const extra = gg >= 5 && e * (gg - 2) > gg * (v - 2) ? `（其實 girth = ${gg}，用推廣的 e ≤ g(v − 2)/(g − 2) = ${(gg * (v - 2) / (gg - 2)).toFixed(1)} 就能判出非平面；這裡示範另一種證法。）` : "";
        r.push(frame(`找不到三角形，所以可以用更緊的 e ≤ 2v − 4 = ${b2}。e = ${e} 還是沒違反。${extra}`, LN.b2, { info: inf3 }));
      }
      // Kuratowski
      const K = kuratowski(G, A);
      if (K && K.type === "timeout") {
        r.push(frame(`${iconHTML("alert")} 搜尋 Kuratowski 子圖的步數太多，動畫先停在這裡。請換一個小一點的圖。`, LN.kur, { info: inf3 }));
        return r.frames;
      }
      if (K) return kurPart(r, K, inf3);
      r.push(frame(`不等式判不出來，就用 <b>Kuratowski 定理</b>：把所有可能的分支點組合都試過（K5 要 5 個度數 ≥ 4 的點、K3,3 要 6 個度數 ≥ 3 的點），都接不出 K5 或 K3,3 的細分，所以<b>是平面圖</b>。`, [LN.kur, LN.planar],
        { info: inf3.concat([["沒有 K5、K3,3 細分", "ok"], ["→ 平面圖", "ok"]]) }));
      return planarPart(r, inf3, CL);
    }

    function kurPart(r, K, inf) {
      const is5 = K.type === "K5";
      const vs = {};
      K.A.forEach((x) => (vs[x] = "active")); K.B.forEach((x) => (vs[x] = "compare"));
      const tname = is5 ? "K5" : "K3,3";
      const head = is5 ? `分支點 ${K.A.map(L).join("、")}` : `${K.A.map(L).join("")} | ${K.B.map(L).join("")}`;
      const infK = inf.concat([[`找 ${tname} 細分`, "strong"], [head, ""]]);
      r.push(frame(`不等式判不出來，改用 <b>Kuratowski 定理</b>：只要找到 ${tname} 的細分（subdivision）就不是平面圖。先選分支點：${is5 ? `5 個度數 ≥ 4 的點 <b>${K.A.map(L).join("、")}</b>，要兩兩用路徑接起來（10 條）` : `兩組各 3 個度數 ≥ 3 的點：橘色 <b>${K.A.map(L).join("、")}</b>、藍色 <b>${K.B.map(L).join("、")}</b>，每個橘點要連到每個藍點（9 條路徑）`}。`, LN.kur,
        { v: vs, vdef: "muted", edef: "muted", showDeg: true, info: infK }));
      const es = {}, vs2 = Object.assign({}, vs);
      K.routes.forEach((rt, i) => {
        const cur = {};
        for (let j = 1; j < rt.length; j++) {
          const id = "e" + Math.min(rt[j - 1], rt[j]) + "-" + Math.max(rt[j - 1], rt[j]);
          es[id] = "visited"; cur[id] = "compare";
        }
        const mids = rt.slice(1, -1);
        mids.forEach((x) => (vs2[x] = "visited"));
        r.push(frame(`第 ${i + 1} 條：${L(rt[0])} 到 ${L(rt[rt.length - 1])}，路徑 <b>${rt.map(L).join("–")}</b>${mids.length ? `，中間點 ${mids.map(L).join("、")} 只給這條路徑用（度數 2 的點，抹平後就是一條邊）` : "，直接有邊"}。`, LN.kur,
          { v: vs2, vdef: "muted", e: Object.assign({}, es, cur), edef: "muted", showDeg: true, info: infK.concat([[`路徑 ${i + 1} / ${K.routes.length}`, ""]]) }));
      });
      // 搬到標準位置：分支點排成 K5 / K3,3，中間點放在路徑上
      const pos = P.map((p) => p.slice());
      const bpos = {};
      if (is5) ring(5, 220, 210, 160).forEach((p, i) => (bpos[K.A[i]] = p));
      else { K.A.forEach((x, i) => (bpos[x] = [90 + 130 * i, 70])); K.B.forEach((x, i) => (bpos[x] = [90 + 130 * i, 340])); }
      Object.keys(bpos).forEach((x) => (pos[x] = bpos[x]));
      K.routes.forEach((rt) => {
        const a = bpos[rt[0]], b = bpos[rt[rt.length - 1]], m = rt.length - 1;
        rt.slice(1, -1).forEach((x, j) => (pos[x] = [a[0] + ((b[0] - a[0]) * (j + 1)) / m, a[1] + ((b[1] - a[1]) * (j + 1)) / m]));
      });
      const usedV = new Set([].concat(...K.routes));
      let slot = 0;
      for (let x = 0; x < G.n; x++) if (!usedV.has(x)) { pos[x] = [415, 40 + 46 * slot++]; }
      const fin = {}; Object.keys(es).forEach((id) => (fin[id] = "found"));
      const dash = {}; G.edges.forEach((ed) => { if (!es[ed.id]) dash[ed.id] = true; });
      const unused = G.edges.length - Object.keys(es).length;
      r.push(frame(`${K.routes.length} 條路徑互不共用中間點，接出了 ${tname} 的細分。把分支點搬到 ${tname} 的標準位置、中間點排在路徑上就看得出來${unused ? `（虛線是沒用到的 ${unused} 條邊，${G.n - usedV.size ? `${[...Array(G.n).keys()].filter((x) => !usedV.has(x)).map(L).join("、")} 沒用到；` : ""}子圖只要「包含」就夠）` : ""}。依 Kuratowski 定理，<b>這個圖不是平面圖</b>。`, LN.kur,
        { pos, v: Object.assign({}, vs2), vdef: "muted", e: fin, edef: "muted", dash, info: infK.concat([[`含 ${tname} 細分`, "warn"], ["→ 不是平面圖", "warn"]]) }));
      return r.frames;
    }

    function planarPart(r, inf, CL) {
      const k = CL.length, v = G.n, e = G.edges.length;
      let E = null;
      const preset = PRESETS[name];
      if (preset && preset.embed && preset.embed.length === v && valid(G, preset.embed)) E = preset.embed;
      else if (valid(G, P)) E = P;
      else E = findEmbedding(G, A, CL);
      const X = crossings(G, P);
      if (X.length) {
        const es = {}; X.forEach(([a, b]) => { es[a.id] = "removed"; es[b.id] = "removed"; });
        r.push(frame(`目前的畫法有 <b>${X.length}</b> 處交叉（紅色），但「這樣畫會交叉」不代表不是平面圖，只要<b>存在</b>一種不交叉的畫法就算。${E ? "下一步把頂點搬到不交叉的位置。" : ""}`, LN.planar, { e: es, info: inf.concat([[`目前畫法交叉 ${X.length} 處`, "warn"]]) }));
      }
      if (!E) {
        const f = e - v + k + 1;
        r.push(frame(`${iconHTML("alert")} 動畫沒有自動找到不交叉的直線畫法（圖是平面圖，但自動排版失敗）。仍可用 Euler 公式直接算面數：f = e − v + k + 1 = ${e} − ${v} + ${k} + 1 = <b>${f}</b>。`, LN.euler, { info: inf.concat([[`f = ${f}`, "strong"]]) }));
        return r.frames;
      }
      if (E !== P) r.push(frame(`搬成<b>平面嵌入</b>（plane drawing）：邊只在端點相交。同一個圖、同樣的邊，只是位置不同。`, LN.planar, { pos: E, e: {}, info: inf.concat([["平面嵌入：沒有交叉", "ok"]]) }));
      const F = traceFaces(G, E, CL);
      const fl = [];
      const listF = F.inner.slice();
      const counted = [];
      listF.forEach((face, i) => {
        const es = {};
        const cnt = {};
        face.darts.forEach(([a, b]) => { const id = "e" + Math.min(a, b) + "-" + Math.max(a, b); es[id] = "compare"; cnt[id] = (cnt[id] || 0) + 1; });
        const twice = Object.keys(cnt).filter((id) => cnt[id] === 2).map((id) => id.slice(1).split("-").map((x) => L(+x)).join(""));
        const pt = labelPoint(face, G, E);
        fl.push({ x: pt[0], y: pt[1], text: pt[2] >= 22 ? `f${i + 1}:${face.darts.length}` : `${face.darts.length}` });   // 面太小時只寫度數
        counted.push(face.darts.length);
        const walk = face.darts.map(([a]) => L(a)).join("–") + "–" + L(face.darts[0][0]);
        r.push(frame(`面 <b>f${i + 1}</b>：沿邊界繞一圈 ${walk}，經過 <b>${face.darts.length}</b> 條邊，deg(f${i + 1}) = ${face.darts.length}。${twice.length ? `邊 ${twice.join("、")} 兩側都是這個面，<b>算 2 次</b>。` : ""}`, LN.fsum,
          { pos: E, e: es, flabels: fl.slice(0, -1).map((x) => Object.assign({}, x, { cls: "" })).concat([fl[fl.length - 1]]), info: inf.concat([[`已數 ${i + 1} 個有界面`, ""]]) }));
      });
      // 外部面
      const od = F.outer.darts.length;
      const es = {}, cnt = {};
      F.outer.darts.forEach(([a, b]) => { const id = "e" + Math.min(a, b) + "-" + Math.max(a, b); es[id] = "compare"; cnt[id] = (cnt[id] || 0) + 1; });
      const twice = Object.keys(cnt).filter((id) => cnt[id] === 2).map((id) => id.slice(1).split("-").map((x) => L(+x)).join(""));
      const f = listF.length + 1;
      const flAll = fl.map((x) => Object.assign({}, x, { cls: "" }));
      r.push(frame(`最後是外面那個<b>無界的面</b>（外部面）f${f}，它也要算！${od ? `邊界共 ${od} 條邊${twice.length ? `（${twice.join("、")} 兩側都是外部面，各算 2 次）` : ""}，deg = ${od}。` : "沒有邊圍住它，deg = 0。"}${k > 1 ? `${k} 個分量共用同一個外部面。` : ""}`, LN.fsum,
        { pos: E, e: es, flabels: flAll, info: inf.concat([[`外部面 f${f}：deg ${od}`, "strong"]]) }));
      const sum = counted.reduce((s, x) => s + x, 0) + od;
      const okSum = sum === 2 * e, okE = v - e + f === k + 1;
      const fin = {}; G.edges.forEach((ed) => (fin[ed.id] = "found"));
      r.push(frame(`驗算：面度數總和 ${counted.concat([od]).join(" + ")} = <b>${sum}</b> ${okSum ? "=" : "≠"} 2e = 2 × ${e}（每條邊的兩側各被數一次）。Euler 公式：v − e + f = ${v} − ${e} + ${f} = <b>${v - e + f}</b>${k > 1 ? `，剛好是 k + 1（${k} 個連通分量共用一個外部面）` : ""}。${okSum && okE ? "兩個都成立。" : ""}`, [LN.fchk, LN.euler],
        { pos: E, e: fin, vdef: "found", flabels: flAll, info: inf.concat([[`f = ${f}（含外部面）`, "strong"], [`外部面 f${f}：deg ${od}`, ""], [`Σdeg(f) = ${sum} = 2e`, okSum ? "ok" : "warn"], [`v − e + f = ${v - e + f}${k > 1 ? " = k + 1" : ""}`, okE ? "ok" : "warn"]]) }));
      return r.frames;
    }

    // ---------- 控制列 ----------
    const input = ui.input(player, { placeholder: "邊，例如 AB BC CA", value: PRESETS["Petersen"].edges, width: 250 });
    let curPos = PRESETS["Petersen"].pos;
    input.addEventListener("input", () => { curPos = null; name = ""; });
    function build() {
      const g = parse(input.value);
      if (typeof g === "string") {
        input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700);
        if (G) player.load([frame(`${iconHTML("alert")} ${g}`, null)], { autoplay: false });
        return false;
      }
      G = g; A = makeAdj(G);
      P = curPos && curPos.length >= G.n ? curPos.slice(0, G.n) : ring(G.n, 220, 210, 165);
      return true;
    }
    ui.button(player, "判斷", () => build() && player.load(run()));
    Object.keys(PRESETS).forEach((nm) => ui.button(player, nm, () => {
      input.value = PRESETS[nm].edges; curPos = PRESETS[nm].pos; name = nm;
      if (build()) player.load(run());
    }, "ghost"));

    name = "Petersen";
    build();
    const demo = run();
    demo[0].caption = iconHTML("play") + " 按播放看示範：Petersen 圖的 v = 10、e = 15，兩個邊數上界都判不出來，最後要靠 Kuratowski 定理找出 K3,3 的細分。可以點下方的例子（K4、立方體會畫出平面嵌入並數面），或自己輸入邊（例如 <code>AB BC CA</code>，字母 A～J）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖解
  // ===================================================================
  const V = (id, label, x, y, st, sub, r) => ({ id, label, x, y, r: r || 17, state: st || "default", sub: sub || "" });
  const E = (a, b, st, dashed) => ({ from: a, to: b, state: st || "default", dashed: !!dashed });
  const T = (id, x, y, text, cls, anchor) => ({ id, x, y, text, cls: cls || "", anchor: anchor || "middle" });
  const dot = (id, x, y, st) => ({ id, label: "", x, y, r: 2, state: st || "muted" });

  // 圖 1：同一個 K4，兩種畫法
  figure("planar-k4-drawings", () => ({
    width: 640, height: 270,
    nodes: [
      V("a1", "A", 70, 40), V("b1", "B", 250, 40), V("c1", "C", 250, 200), V("d1", "D", 70, 200),
      { id: "x", label: "", x: 160, y: 120, r: 5, state: "removed" },
      V("a2", "A", 480, 30), V("b2", "B", 370, 210), V("c2", "C", 590, 210), V("d2", "D", 480, 145),
    ],
    edges: [E("a1", "b1"), E("b1", "c1"), E("c1", "d1"), E("d1", "a1"), E("a1", "c1", "removed"), E("b1", "d1", "removed"),
      E("a2", "b2", "found"), E("b2", "c2", "found"), E("c2", "a2", "found"), E("a2", "d2", "found"), E("b2", "d2", "found"), E("c2", "d2", "found")],
    labels: [T("l1", 160, 245, "(a) 對角線交叉", "warn"), T("l2", 480, 245, "(b) 平面嵌入：沒有交叉", "ok"), T("l3", 320, 130, "同一個圖", "strong")],
  }));

  // 圖 2：面與面的度數（含一條懸掛邊）
  figure("planar-faces", () => ({
    width: 660, height: 260,
    nodes: [V("a", "A", 60, 40), V("b", "B", 300, 40), V("c", "C", 300, 220), V("d", "D", 60, 220), V("e", "E", 230, 160)],
    edges: [E("a", "b"), E("b", "c"), E("c", "d"), E("d", "a"), E("b", "d"), E("c", "e", "active")],
    labels: [
      T("f1", 130, 95, "f1", "strong"), T("f2", 180, 192, "f2", "strong"), T("f3", 335, 130, "f3", "strong"),
      T("t0", 380, 40, "f1 = ABD：deg 3", "", "start"),
      T("t1", 380, 70, "f2 = B→C→E→C→D：deg 5", "", "start"),
      T("t1b", 380, 96, "（CE 兩側都是 f2，算 2 次）", "", "start"),
      T("t2", 380, 126, "f3 = 外部面 ABCD：deg 4", "", "start"),
      T("t3", 380, 166, "3 + 5 + 4 = 12 = 2e", "ok", "start"),
      T("t4", 380, 196, "v − e + f = 5 − 6 + 3 = 2", "ok", "start"),
    ],
  }));

  // 圖 3：K5 與 K3,3
  figure("planar-k5-k33", () => {
    const p = ring(5, 150, 125, 95);
    const ids = ["A", "B", "C", "D", "E"];
    const nodes = ids.map((s, i) => V("k" + i, s, p[i][0], p[i][1]));
    const edges = [];
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) edges.push(E("k" + i, "k" + j));
    ["A", "B", "C"].forEach((s, i) => nodes.push(V("u" + i, s, 400 + 100 * i, 50, "active")));
    ["D", "E", "F"].forEach((s, i) => nodes.push(V("w" + i, s, 400 + 100 * i, 200, "compare")));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) edges.push(E("u" + i, "w" + j));
    return {
      width: 660, height: 300, nodes, edges,
      labels: [T("l1", 150, 255, "K5：v = 5，e = 10", "strong"), T("l2", 150, 282, "10 > 3v − 6 = 9", "warn"),
        T("l3", 500, 255, "K3,3：v = 6，e = 9，沒有三角形", "strong"), T("l4", 500, 282, "9 > 2v − 4 = 8（3v − 6 = 12 判不出）", "warn")],
    };
  });

  // 圖 4：細分與同胚
  figure("planar-subdivision", () => {
    const nodes = [], edges = [];
    ["A", "B", "C"].forEach((s, i) => nodes.push(V("a" + i, s, 50 + 100 * i, 40, "active")));
    ["D", "E", "F"].forEach((s, i) => nodes.push(V("b" + i, s, 50 + 100 * i, 200, "compare")));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) edges.push(E("a" + i, "b" + j));
    ["A", "B", "C"].forEach((s, i) => nodes.push(V("c" + i, s, 400 + 100 * i, 40, "active")));
    ["D", "E", "F"].forEach((s, i) => nodes.push(V("d" + i, s, 400 + 100 * i, 200, "compare")));
    const sub = { "0-0": [["w", 400, 95], ["x", 400, 148]], "2-2": [["y", 600, 120]] };
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const mids = sub[i + "-" + j];
      if (!mids) { edges.push(E("c" + i, "d" + j)); continue; }
      let prev = "c" + i;
      mids.forEach(([id, x, y]) => { nodes.push(V(id, id, x, y, "new", "", 13)); edges.push(E(prev, id, "visited")); prev = id; });
      edges.push(E(prev, "d" + j, "visited"));
    }
    return {
      width: 660, height: 280, nodes, edges,
      labels: [T("l1", 150, 250, "(a) K3,3", "strong"), T("l2", 500, 250, "(b) 插入度數 2 的點 w、x、y", "strong"),
        T("l3", 500, 274, "抹平度數 2 的點又回到 (a)：兩圖同胚", "")],
    };
  });

  // 圖 5：Petersen 圖裡的 K3,3 細分
  figure("planar-petersen", () => {
    const P = ring(5, 170, 150, 120).concat(ring(5, 170, 150, 56));
    const st = { 0: "active", 2: "active", 8: "active", 1: "compare", 3: "compare", 5: "compare", 4: "visited", 7: "visited", 6: "visited", 9: "muted" };
    const nodes = P.map((p, i) => V("p" + i, L(i), p[0], p[1], st[i], "", i >= 5 ? 15 : 17));
    const used = ["AB", "AE", "ED", "AF", "CB", "CD", "CH", "HF", "IG", "GB", "ID", "IF"];
    const all = "AB BC CD DE EA AF BG CH DI EJ FH HJ JG GI IF".split(" ");
    const edges = all.map((s) => {
      const u = s.charCodeAt(0) - 65, v = s.charCodeAt(1) - 65;
      const on = used.some((t) => (t[0] === s[0] && t[1] === s[1]) || (t[0] === s[1] && t[1] === s[0]));
      return E("p" + u, "p" + v, on ? "visited" : "muted", !on);
    });
    return {
      width: 660, height: 300, nodes, edges,
      labels: [
        T("t0", 350, 40, "橘：A、C、I　藍：B、D、F", "strong", "start"),
        T("t1", 350, 70, "E、G、H：度數 2 的中間點", "", "start"),
        T("t2", 350, 96, "A–E–D、C–H–F、I–G–B", "", "start"),
        T("t3", 350, 126, "其餘 6 條直接相連", "", "start"),
        T("t4", 350, 156, "虛線：J 與它的 3 條邊不用", "", "start"),
        T("t5", 350, 196, "→ 含 K3,3 細分，非平面", "warn", "start"),
        T("t6", 350, 226, "v = 10、e = 15 ≤ 2v − 4 = 16", "", "start"),
        T("t7", 350, 252, "邊數上界判不出來", "", "start"),
      ],
    };
  });

  // 圖 6：對偶圖（K4 的對偶還是 K4）
  figure("planar-dual", () => ({
    width: 640, height: 330,
    nodes: [
      V("A", "A", 220, 30), V("B", "B", 80, 250), V("C", "C", 360, 250), V("D", "D", 220, 170),
      V("p", "1", 173, 150, "new", "", 12), V("q", "2", 267, 150, "new", "", 12), V("s", "3", 220, 220, "new", "", 12), V("o", "4", 220, 305, "new", "", 12),
      dot("l1", 100, 120), dot("l2", 40, 290), dot("r1", 340, 120), dot("r2", 400, 290),
    ],
    edges: [E("A", "B"), E("B", "C"), E("C", "A"), E("A", "D"), E("B", "D"), E("C", "D"),
      E("p", "q", "new", true), E("p", "s", "new", true), E("q", "s", "new", true), E("s", "o", "new", true),
      E("p", "l1", "new", true), E("l1", "l2", "new", true), E("l2", "o", "new", true),
      E("q", "r1", "new", true), E("r1", "r2", "new", true), E("r2", "o", "new", true)],
    labels: [
      T("t1", 440, 60, "實線：原圖 G（K4）", "", "start"),
      T("t2", 440, 88, "紫點：每個面放一個點", "", "start"),
      T("t3", 440, 116, "虛線：跨過每條邊連一條", "", "start"),
      T("t4", 440, 156, "v* = f = 4", "strong", "start"),
      T("t5", 440, 184, "e* = e = 6", "strong", "start"),
      T("t6", 440, 212, "f* = v = 4", "strong", "start"),
      T("t7", 440, 250, "4 號點是外部面", "", "start"),
    ],
  }));
})();
