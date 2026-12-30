/* =====================================================================
   Classic Divide-and-Conquer Problems（分治法經典問題）的視覺化
   - msa-lab        : Maximum Subarray。分治（左半、右半、跨中點三個候選取最大），
                      可切換成 Kadane 逐步掃描對照
   - closest-pair-lab : Closest Pair of Points。依 x 分半、遞迴、寬 2δ 的中間帶與帶內比較
   - 靜態圖：三種候選的位置、中間帶與 δ × 2δ 方框
   ===================================================================== */
(function () {
  "use strict";
  const { Player, Recorder, ui, register, esc, iconHTML, figure } = window.DSViz;

  // 右側程式碼：從 code/algorithms/maximum-subarray.c 原封不動取出（.work/gen_code.py 產生）
  const CODE_DC = /*CODE:DC*/[
    "Result maxCrossing(const int a[], int lo, int mid, int hi) {",
    "  long s = 0, leftSum = a[mid];",
    "  int maxLeft = mid;",
    "  for (int i = mid; i >= lo; i--) {     /* 從 mid 往左：找 a[i..mid] 的最大和 */",
    "    s += a[i];",
    "    if (s > leftSum) { leftSum = s; maxLeft = i; }",
    "  }",
    "  s = 0;",
    "  long rightSum = a[mid + 1];",
    "  int maxRight = mid + 1;",
    "  for (int j = mid + 1; j <= hi; j++) { /* 從 mid+1 往右：找 a[mid+1..j] 的最大和 */",
    "    s += a[j];",
    "    if (s > rightSum) { rightSum = s; maxRight = j; }",
    "  }",
    "  Result r = { maxLeft, maxRight, leftSum + rightSum };",
    "  return r;",
    "}",
    "",
    "Result maxSubarrayDC(const int a[], int lo, int hi) {",
    "  if (lo == hi) {                       /* 只有一個元素：它自己就是答案 */",
    "    Result r = { lo, hi, a[lo] };",
    "    return r;",
    "  }",
    "  int mid = (lo + hi) / 2;",
    "  Result L = maxSubarrayDC(a, lo, mid);",
    "  Result R = maxSubarrayDC(a, mid + 1, hi);",
    "  Result C = maxCrossing(a, lo, mid, hi);",
    "  if (L.sum >= R.sum && L.sum >= C.sum) return L;",
    "  if (R.sum >= L.sum && R.sum >= C.sum) return R;",
    "  return C;",
    "}"
  ];
  const CODE_KAD = /*CODE:KAD*/[
    "Result kadane(const int a[], int n) {",
    "  Result best = { 0, 0, a[0] };",
    "  long cur = a[0];",
    "  int start = 0;",
    "  for (int i = 1; i < n; i++) {",
    "    if (cur < 0) { cur = a[i]; start = i; }   /* 前綴是負的：從 a[i] 重新開始 */",
    "    else cur += a[i];                         /* 否則接在後面 */",
    "    if (cur > best.sum) { best.lo = start; best.hi = i; best.sum = cur; }",
    "  }",
    "  return best;",
    "}"
  ];
  const CODE_CP = /*CODE:CP*/[
    "long closestRec(Point p[], Point tmp[], int lo, int hi) {",
    "  int n = hi - lo + 1;",
    "  if (n <= 3) {                         /* 小問題：兩兩比較 */",
    "    long best = -1;",
    "    for (int i = lo; i <= hi; i++)",
    "      for (int j = i + 1; j <= hi; j++)",
    "        if (best < 0 || dist2(p[i], p[j]) < best) best = dist2(p[i], p[j]);",
    "    for (int i = lo + 1; i <= hi; i++)  /* 依 y 排好，讓上一層合併 */",
    "      for (int j = i; j > lo && p[j - 1].y > p[j].y; j--) {",
    "        Point t = p[j]; p[j] = p[j - 1]; p[j - 1] = t;",
    "      }",
    "    return best < 0 ? 0x7fffffffL : best;",
    "  }",
    "  int mid = (lo + hi) / 2;",
    "  int midX = p[mid].x;                  /* 分割線 x = midX */",
    "  long dl = closestRec(p, tmp, lo, mid);",
    "  long dr = closestRec(p, tmp, mid + 1, hi);",
    "  long d = dl < dr ? dl : dr;           /* δ² = min(δL², δR²) */",
    "  int i = lo, j = mid + 1, k = lo;      /* 兩半依 y 合併 */",
    "  while (i <= mid && j <= hi) tmp[k++] = p[i].y <= p[j].y ? p[i++] : p[j++];",
    "  while (i <= mid) tmp[k++] = p[i++];",
    "  while (j <= hi) tmp[k++] = p[j++];",
    "  memcpy(p + lo, tmp + lo, n * sizeof(Point));",
    "  int m = 0;",
    "  for (i = lo; i <= hi; i++) {          /* 帶狀區：|x − midX| < δ，依 y 排好 */",
    "    long dx = p[i].x - midX;",
    "    if (dx * dx < d) tmp[m++] = p[i];",
    "  }",
    "  for (i = 0; i < m; i++)               /* 每點只和 y 差 < δ 的後面幾點比（最多 7 個） */",
    "    for (j = i + 1; j < m && (long)(tmp[j].y - tmp[i].y) * (tmp[j].y - tmp[i].y) < d; j++)",
    "      if (dist2(tmp[i], tmp[j]) < d) d = dist2(tmp[i], tmp[j]);",
    "  return d;",
    "}"
  ];
  const lnOf = (code) => (s) => code.findIndex((l) => l.includes(s)) + 1;
  const lnD = lnOf(CODE_DC), lnK = lnOf(CODE_KAD), lnC = lnOf(CODE_CP);

  function bad(player, msg) {
    player.load([{ nodes: [], labels: [], caption: iconHTML("alert") + " " + msg, line: null }], { autoplay: false });
  }
  // 切換模式時換圖例（只改這個動畫自己的 .viz-legend，結構和 Player 產生的一樣）
  function setLegend(root, items) {
    const box = root.querySelector(".viz-legend");
    if (!box) return;
    box.innerHTML = items.map(([s, t]) => `<span class="lg"><i class="sw s-${s}"></i>${esc(t)}</span>`).join("");
  }
  function parseInts(s) {
    const t = s.trim().split(/[\s,，]+/).filter(Boolean);
    if (!t.length) return { err: "請輸入至少 1 個整數，用空白或逗號分隔。" };
    const v = t.map(Number);
    if (v.some((x) => !Number.isInteger(x))) return { err: "只能輸入整數，例如 2 -5 4 -1 3 6。" };
    if (v.length > 16) return { err: `最多 16 個數（目前 ${v.length} 個），畫面才放得下。` };
    if (v.some((x) => x < -99 || x > 99)) return { err: "每個數要在 −99～99 之間。" };
    return { v };
  }

  // =================================================================
  // 動畫一：Maximum Subarray
  // =================================================================
  const W1 = 700, H1 = 340, AY = 100, X0 = 110;
  const ROW = { L: 180, R: 228, C: 276 };

  register("msa-lab", function (root) {
    const LEG_DC = [["g1", "左半（第 1 組）"], ["g2", "右半（第 2 組）"], ["g3", "跨中點候選"], ["active", "正在掃描"], ["found", "選中的答案"]];
    const LEG_KAD = [["active", "目前的 a[i]"], ["compare", "以 a[i] 結尾的這一段"], ["found", "目前最佳"], ["muted", "已經不會再用到"]];
    const player = new Player(root, {
      title: "Maximum Subarray 最大子陣列",
      width: W1, height: H1, code: CODE_DC, wide: true, legend: LEG_DC,
    });
    let kadaneMode = false;

    function cellX(a, k) { const cw = Math.min(36, 570 / a.length); return X0 + cw / 2 + k * cw; }
    function cw(a) { return Math.min(36, 570 / a.length); }
    function cells(a, stFn, toneFn) {
      return a.map((v, k) => ({ id: "c" + k, label: String(v), x: cellX(a, k), y: AY, shape: "box", w: cw(a) - 4, h: 30,
        state: stFn(k), tone: toneFn ? toneFn(k) : undefined, sub: String(k) }));
    }
    function span(a, id, lo, hi, label, tone, state, y) {
      const x1 = cellX(a, lo), x2 = cellX(a, hi);
      return { id, label, x: (x1 + x2) / 2, y, shape: "box", w: x2 - x1 + cw(a) - 4, h: 28, tone, state: state || "default" };
    }
    const rowNames = (show) => [
      { id: "rn0", x: 14, y: AY, text: "a[ ]", anchor: "start", cls: "strong" },
      { id: "rn1", x: 14, y: ROW.L, text: show ? "左半最佳" : "", anchor: "start" },
      { id: "rn2", x: 14, y: ROW.R, text: show ? "右半最佳" : "", anchor: "start" },
      { id: "rn3", x: 14, y: ROW.C, text: show ? "跨中點" : "", anchor: "start" }];
    const sumTxt = (r) => `a[${r.lo}..${r.hi}] 和 = ${r.sum}`;

    // ---------- 分治：和 C 的 maxSubarrayDC / maxCrossing 一樣 ----------
    function runDC(a) {
      const rec = new Recorder(), n = a.length;
      const head = (t, d) => [{ id: "t1", x: 14, y: 22, text: t, cls: "strong", anchor: "start" },
        { id: "t2", x: W1 - 14, y: 22, text: d == null ? "" : `遞迴深度 ${d}`, anchor: "end" }];
      const inCall = (lo, hi) => (k) => (k >= lo && k <= hi ? "default" : "muted");
      const split = (lo, mid, hi) => (k) => (k >= lo && k <= mid ? "g1" : k > mid && k <= hi ? "g2" : undefined);

      if (n === 1) {
        rec.push({ nodes: cells(a, () => "found"), labels: head("只有 1 個元素", 0).concat(rowNames(false)),
          caption: `只有一個元素 a[0] = ${a[0]}：子陣列至少要有一個元素，所以答案就是它自己。`, line: lnD("if (lo == hi) {") });
        return rec.frames;
      }
      const m0 = Math.floor((n - 1) / 2);
      rec.push({ nodes: cells(a, () => "default", split(0, m0, n - 1)), labels: head(`maxSubarrayDC(0, ${n - 1})`, 0).concat(rowNames(true)),
        caption: `整個陣列 a[0..${n - 1}]，mid = ${m0}：左半 a[0..${m0}]（第 1 組底色）、右半 a[${m0 + 1}..${n - 1}]（第 2 組底色）。答案只有三種可能：完全在左半、完全在右半、或跨過中點。先遞迴解左右兩半（單一元素直接回傳），由下往上合併。`,
        line: lnD("int mid = (lo + hi) / 2;") });

      function pick(L, R, C) {
        if (L.sum >= R.sum && L.sum >= C.sum) return ["L", L];
        if (R.sum >= L.sum && R.sum >= C.sum) return ["R", R];
        return ["C", C];
      }
      const sl = (r) => (r.lo === r.hi ? String(r.sum) : "和 " + r.sum);   // 只有一格時框太窄，只寫數字
      function cands(L, R, C, win) {
        return [span(a, "kL", L.lo, L.hi, sl(L), "g1", win === "L" ? "found" : "default", ROW.L),
          span(a, "kR", R.lo, R.hi, sl(R), "g2", win === "R" ? "found" : "default", ROW.R),
          span(a, "kC", C.lo, C.hi, sl(C), "g3", win === "C" ? "found" : "default", ROW.C)];
      }
      const why = (w, L, R, C) => w === "L" ? `左半 ${L.sum} 最大（≥ 右半 ${R.sum}、≥ 跨中點 ${C.sum}）`
        : w === "R" ? `右半 ${R.sum} 最大（> 左半 ${L.sum}、≥ 跨中點 ${C.sum}）` : `跨中點 ${C.sum} 最大（> 左半 ${L.sum}、> 右半 ${R.sum}）`;
      const retLine = (w) => w === "L" ? lnD("if (L.sum >= R.sum && L.sum >= C.sum) return L;") : w === "R" ? lnD("if (R.sum >= L.sum && R.sum >= C.sum) return R;") : lnD("return C;");

      function cross(lo, mid, hi, detail, d) {
        let s = 0, leftSum = a[mid], maxLeft = mid;
        const T = `maxCrossing(${lo}, ${mid}, ${hi})`;
        for (let i = mid; i >= lo; i--) {
          s += a[i];
          const better = s > leftSum;
          if (better) { leftSum = s; maxLeft = i; }
          if (detail) {
            rec.push({ nodes: cells(a, (k) => (k === i ? "active" : k < lo || k > hi ? "muted" : "default"), split(lo, mid, hi))
              .concat([span(a, "kC", maxLeft, mid, `左段最佳 ${leftSum}`, "g3", "default", ROW.C)]),
            pointers: [{ id: "pi", label: "i", target: "c" + i, dir: "up", state: "active" }],
            labels: head(T, d).concat(rowNames(true), [{ id: "sm", x: W1 / 2, y: 316, text: `往左累加 s = a[${i}..${mid}] = ${s}　目前 leftSum = ${leftSum}`, anchor: "middle" }]),
            caption: `從 mid = ${mid} 往左：s 加上 a[${i}] = ${a[i]} 變成 ${s}，${better ? `比 leftSum 大，更新 leftSum = ${s}、maxLeft = ${i}` : i === mid ? `先當成 leftSum 的初值 ${s}` : `沒有超過 leftSum = ${leftSum}，不更新`}。跨中點的子陣列一定包含 a[${mid}]，所以左段只能從 mid 往左延伸。`,
            line: better ? lnD("if (s > leftSum) { leftSum = s; maxLeft = i; }") : lnD("s += a[i];") });
          }
        }
        s = 0;
        let rightSum = a[mid + 1], maxRight = mid + 1;
        for (let j = mid + 1; j <= hi; j++) {
          s += a[j];
          const better = s > rightSum;
          if (better) { rightSum = s; maxRight = j; }
          if (detail) {
            rec.push({ nodes: cells(a, (k) => (k === j ? "active" : k < lo || k > hi ? "muted" : "default"), split(lo, mid, hi))
              .concat([span(a, "kC", maxLeft, maxRight, `${leftSum} + ${rightSum} = ${leftSum + rightSum}`, "g3", "default", ROW.C)]),
            pointers: [{ id: "pi", label: "j", target: "c" + j, dir: "up", state: "active" }],
            labels: head(T, d).concat(rowNames(true), [{ id: "sm", x: W1 / 2, y: 316, text: `往右累加 s = a[${mid + 1}..${j}] = ${s}　目前 rightSum = ${rightSum}`, anchor: "middle" }]),
            caption: `從 mid + 1 = ${mid + 1} 往右：s 加上 a[${j}] = ${a[j]} 變成 ${s}，${better ? `更新 rightSum = ${s}、maxRight = ${j}` : j === mid + 1 ? `先當成 rightSum 的初值 ${s}` : `沒有超過 rightSum = ${rightSum}，不更新`}。左右兩段各自取最大再相加，就是跨中點的最大和（兩段互不影響）。`,
            line: better ? lnD("if (s > rightSum) { rightSum = s; maxRight = j; }") : lnD("s += a[j];") });
          }
        }
        return { lo: maxLeft, hi: maxRight, sum: leftSum + rightSum };
      }

      function dc(lo, hi, d) {
        if (lo === hi) return { lo, hi, sum: a[lo] };
        const mid = Math.floor((lo + hi) / 2);
        const L = dc(lo, mid, d + 1), R = dc(mid + 1, hi, d + 1);
        const T = `maxSubarrayDC(${lo}, ${hi})`;
        const nodesBase = () => cells(a, inCall(lo, hi), split(lo, mid, hi));
        let C;
        if (hi - lo + 1 <= 2) {
          C = cross(lo, mid, hi, false, d);
          const [w, res] = pick(L, R, C);
          rec.push({ nodes: nodesBase().concat(cands(L, R, C, w)), labels: head(T, d).concat(rowNames(true), [{ id: "sm", x: W1 / 2, y: 316, text: `回傳 ${sumTxt(res)}`, anchor: "middle" }]),
            caption: `[${lo}..${hi}] 只有兩個元素：左半 a[${lo}] = ${a[lo]}、右半 a[${hi}] = ${a[hi]} 都是單一元素直接回傳，跨中點就是兩個相加 = ${C.sum}。${why(w, L, R, C)}，回傳 ${sumTxt(res)}。`,
            line: retLine(w) });
          return res;
        }
        if (d === 0) {
          rec.push({ nodes: nodesBase().concat(cands(L, R, { lo: mid, hi: mid + 1, sum: 0 }, null).slice(0, 2)), labels: head(T, d).concat(rowNames(true)),
            caption: `回到最上層：左半遞迴回傳 ${sumTxt(L)}，右半回傳 ${sumTxt(R)}。這兩個都「不跨中點」，還差第三種候選：跨過 mid = ${mid} 的子陣列。下面一格一格掃描。`,
            line: lnD("Result R = maxSubarrayDC(a, mid + 1, hi);") });
          C = cross(lo, mid, hi, true, d);
        } else {
          C = cross(lo, mid, hi, false, d);
          rec.push({ nodes: nodesBase().concat(cands(L, R, C, null)), labels: head(T, d).concat(rowNames(true)),
            caption: `[${lo}..${hi}]，mid = ${mid}：左半回傳 ${sumTxt(L)}、右半回傳 ${sumTxt(R)}；maxCrossing 從 mid 往左、從 mid + 1 往右各掃一次（共 ${hi - lo + 1} 格，Θ(n)），得到跨中點 ${sumTxt(C)}。`,
            line: lnD("Result C = maxCrossing(a, lo, mid, hi);") });
        }
        const [w, res] = pick(L, R, C);
        rec.push({ nodes: nodesBase().concat(cands(L, R, C, w)), labels: head(T, d).concat(rowNames(true), [{ id: "sm", x: W1 / 2, y: 316, text: `回傳 ${sumTxt(res)}`, anchor: "middle" }]),
          caption: `三個候選取最大：${why(w, L, R, C)}，所以 [${lo}..${hi}] 的答案是 ${sumTxt(res)}${d > 0 ? "，交回上一層" : ""}。`,
          line: retLine(w) });
        return res;
      }
      const ans = dc(0, n - 1, 0);
      const calls = 2 * n - 1;
      rec.push({ nodes: cells(a, (k) => (k >= ans.lo && k <= ans.hi ? "found" : "muted")), labels: head(`完成：最大子陣列 ${sumTxt(ans)}`, null).concat(rowNames(false), [
          { id: "sm", x: W1 / 2, y: 200, text: `共 ${calls} 次遞迴呼叫（n 個葉子 + n − 1 次合併）`, anchor: "middle" },
          { id: "sm2", x: W1 / 2, y: 228, text: "每層合併合計掃 n 格、共 ⌈lg n⌉ 層 → T(n) = 2T(n/2) + Θ(n) = Θ(n log n)", anchor: "middle" }]),
        caption: `完成：最大子陣列是 <b>a[${ans.lo}..${ans.hi}]</b>，和 = <b>${ans.sum}</b>。每一層的 maxCrossing 加起來剛好掃過整個陣列一次，總共 ⌈lg ${n}⌉ = ${Math.ceil(Math.log2(n))} 層，所以是 Θ(n log n)。按「做法」切換成 Kadane，看 Θ(n) 怎麼做到。`,
        line: null });
      return rec.frames;
    }

    // ---------- Kadane ----------
    function runKadane(a) {
      const rec = new Recorder(), n = a.length;
      const head = (t) => [{ id: "t1", x: 14, y: 22, text: t, cls: "strong", anchor: "start" }];
      let cur = a[0], start = 0, best = { lo: 0, hi: 0, sum: a[0] };
      const frame = (i, cap, line) => ({
        nodes: cells(a, (k) => (k === i ? "active" : k >= best.lo && k <= best.hi ? "found" : k >= start && k <= i ? "compare" : k > i ? "default" : "muted"))
          .concat([span(a, "kcur", start, i, (start === i ? "" : "cur = ") + cur, undefined, "compare", ROW.L),
            span(a, "kbest", best.lo, best.hi, (best.lo === best.hi ? "" : "best = ") + best.sum, undefined, "found", ROW.R)]),
        pointers: [{ id: "pi", label: "i", target: "c" + i, dir: "up", state: "active" }],
        labels: head(`Kadane：i = ${i}`).concat([
          { id: "rn0", x: 14, y: AY, text: "a[ ]", anchor: "start", cls: "strong" },
          { id: "rn1", x: 14, y: ROW.L, text: "目前這段", anchor: "start" },
          { id: "rn2", x: 14, y: ROW.R, text: "最佳", anchor: "start" },
          { id: "sm", x: W1 / 2, y: 290, text: `cur = 以 a[${i}] 結尾的最大和 = ${cur}　best = ${best.sum}（a[${best.lo}..${best.hi}]）`, anchor: "middle" }]),
        caption: cap, line });
      rec.push(frame(0, `初始：cur = best = a[0] = ${a[0]}。cur 的意思是「以 a[i] 結尾的最大和」，best 是目前看過的最大值。之後每格只做常數次運算，共掃一次 → Θ(n)。`, lnK("long cur = a[0];")));
      for (let i = 1; i < n; i++) {
        const prev = cur, reset = cur < 0;
        if (reset) { cur = a[i]; start = i; } else cur += a[i];
        const better = cur > best.sum;
        if (better) best = { lo: start, hi: i, sum: cur };
        rec.push(frame(i, (reset
          ? `前面的 cur = ${prev} &lt; 0，接上去只會更小，丟掉，從 a[${i}] = ${a[i]} 重新開始：cur = ${cur}。`
          : `前面的 cur = ${prev} ≥ 0，接上去不吃虧：cur = ${prev} + (${a[i]}) = ${cur}。`)
          + (better ? ` cur 超過 best，更新 best = ${cur}（a[${start}..${i}]）。` : ` 沒超過 best = ${best.sum}。`),
          better ? lnK("if (cur > best.sum)") : reset ? lnK("if (cur < 0) { cur = a[i]; start = i; }") : lnK("else cur += a[i];")));
      }
      rec.push({ nodes: cells(a, (k) => (k >= best.lo && k <= best.hi ? "found" : "muted")), labels: head(`完成：最大子陣列 ${sumTxt(best)}`).concat([
          { id: "rn0", x: 14, y: AY, text: "a[ ]", anchor: "start", cls: "strong" },
          { id: "sm", x: W1 / 2, y: 200, text: `只掃一次、${n - 1} 次比較 cur 與 best → Θ(n)，比分治的 Θ(n log n) 快`, anchor: "middle" }]),
        caption: `完成：<b>a[${best.lo}..${best.hi}]</b>，和 = <b>${best.sum}</b>，和分治的答案一樣。Kadane 其實是 DP：cur(i) = max(a[i], cur(i − 1) + a[i])，只記前一格所以 O(1) 空間。`, line: null });
      return rec.frames;
    }

    const input = ui.input(player, { value: "2 -5 4 -1 3 6 -2 -8 7 -3", width: 230 });
    function go(autoplay = true) {
      const r = parseInts(input.value);
      if (r.err) { input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700); return bad(player, r.err); }
      player.load(kadaneMode ? runKadane(r.v) : runDC(r.v), { autoplay });
    }
    ui.button(player, "執行", () => go());
    const modeBtn = ui.button(player, "", () => { kadaneMode = !kadaneMode; sync(); go(); }, "ghost");
    const PRE = { "例：全負數": "-8 -3 -6 -2 -5 -4", "例：16 個": "5 -9 6 -2 3 -8 4 7 -3 2 -6 1 -4 8 -1 -5", "例：全正": "3 1 4 1 5" };
    Object.keys(PRE).forEach((k) => ui.button(player, k, () => { input.value = PRE[k]; go(); }, "ghost"));
    ui.button(player, "隨機", () => {
      const n = 6 + Math.floor(Math.random() * 9);
      input.value = Array.from({ length: n }, () => Math.floor(Math.random() * 21) - 10).join(" ");
      go();
    }, "ghost");
    function sync() {
      modeBtn.textContent = kadaneMode ? "做法：Kadane Θ(n)" : "做法：分治 Θ(n log n)";
      player.setCode(kadaneMode ? CODE_KAD : CODE_DC);
      setLegend(root, kadaneMode ? LEG_KAD : LEG_DC);
    }
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    sync();
    go(false);
    const demo = player.frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：10 個數用分治找最大子陣列。由下往上合併，每次比較左半、右半、跨中點三個候選；最上層會一格一格掃描跨中點的和。可以改輸入（最多 16 個整數）按「執行」，或按「做法」切換成 Kadane。";
    player.load(demo, { autoplay: false });
  });

  // =================================================================
  // 動畫二：Closest Pair of Points
  // =================================================================
  const W2 = 700, H2 = 440, PX0 = 70, PY0 = 404, SC = 28, YT = 58, YB = 416;
  const px = (x) => PX0 + x * SC, py = (y) => PY0 - y * SC;
  const dTxt = (d2) => { const r = Math.round(Math.sqrt(d2)); return r * r === d2 ? String(r) : `√${d2} ≈ ${Math.sqrt(d2).toFixed(2)}`; };
  const INF = 0x7fffffff;
  const d2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

  function parsePoints(s) {
    const t = s.trim().match(/-?\d+(\.\d+)?/g);
    if (!t) return { err: "請輸入點的座標，例如 2,3 12,10 5,1（x,y 一組，用空白分開）。" };
    if (t.length % 2) return { err: "座標要成對輸入（x,y），目前數字個數是奇數。" };
    const v = t.map(Number);
    if (v.some((x) => !Number.isInteger(x))) return { err: "座標只能是整數。" };
    const pts = [];
    for (let k = 0; k < v.length; k += 2) pts.push({ x: v[k], y: v[k + 1] });
    if (pts.length < 2) return { err: "至少要 2 個點。" };
    if (pts.length > 12) return { err: `最多 12 個點（目前 ${pts.length} 個），畫面才放得下。` };
    if (pts.some((p) => p.x < 0 || p.x > 20 || p.y < 0 || p.y > 12)) return { err: "x 要在 0～20、y 要在 0～12 之間。" };
    const seen = new Set();
    for (const p of pts) { const k = p.x + "," + p.y; if (seen.has(k)) return { err: `點 (${k}) 重複了，請刪掉重複的點。` }; seen.add(k); }
    pts.forEach((p, k) => (p.name = String.fromCharCode(65 + k)));
    return { pts };
  }

  register("closest-pair-lab", function (root) {
    const player = new Player(root, {
      title: "Closest Pair of Points 最近點對",
      width: W2, height: H2, code: CODE_CP, wide: true,
      legend: [["g1", "左半（第 1 組）"], ["g2", "右半（第 2 組）"], ["compare", "帶內的點／比較中"], ["active", "目前的點、分割線"], ["visited", "左右半各自的最近點對"], ["found", "最近的一對"]],
    });

    function runCP(input) {
      const rec = new Recorder();
      const P = input.slice().sort((p, q) => (p.x !== q.x ? p.x - q.x : p.y - q.y));
      const n = P.length;
      const head = (t, extra) => [{ id: "t1", x: 14, y: 22, text: t, cls: "strong", anchor: "start" },
        { id: "t2", x: W2 - 14, y: 22, text: extra || "", anchor: "end" },
        { id: "ax0", x: px(0), y: 432, text: "x = 0", anchor: "middle" }, { id: "ax1", x: px(20), y: 432, text: "x = 20", anchor: "middle" }];
      // 畫面：每個點的分組色與狀態；lines：垂直線；edges：連線
      function frame({ tone = {}, st = {}, lines = [], links = [], t, extra, cap, line, labels = [] }) {
        const nodes = [], edges = [];
        lines.forEach((L) => {
          nodes.push({ id: L.id + "t", x: px(L.x), y: YT, r: 1, state: "ghost" }, { id: L.id + "b", x: px(L.x), y: YB, r: 1, state: "ghost" });
          edges.push({ from: L.id + "t", to: L.id + "b", state: L.state, dashed: true });
          if (L.text) labels.push({ id: "lt" + L.id, x: px(L.x), y: YT - 10, text: L.text, anchor: "middle" });
        });
        input.forEach((p) => nodes.push({ id: "p" + p.name, label: p.name, x: px(p.x), y: py(p.y), r: 12, tone: tone[p.name], state: st[p.name] || (tone[p.name] ? "default" : "muted") }));
        links.forEach((k) => edges.push({ from: "p" + k.a, to: "p" + k.b, state: k.state }));
        return { nodes, edges, labels: head(t, extra).concat(labels), caption: cap, line };
      }
      const nameList = (arr) => arr.map((p) => `${p.name}(${p.x},${p.y})`).join("、");

      rec.push(frame({ st: Object.fromEntries(input.map((p) => [p.name, "default"])), t: `${n} 個點`, cap: `先把 ${n} 個點依 x 排序一次（Θ(n log n)）：${P.map((p) => p.name).join(" → ")}。之後每一層都直接從中間切開，左半、右半點數相同（差 1）。`, line: null }));
      // 和 C 的 closestRec 一樣：p[lo..hi] 依 x 排好，回傳後依 y 排好
      function rec2(p, lo, hi) {
        const cnt = hi - lo + 1, ids = p.slice(lo, hi + 1);
        const T = `closestRec(${lo}, ${hi})：${cnt} 個點`;
        if (cnt <= 3) {
          let best = INF, bp = null; const links = [];
          for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
            const dd = d2(ids[i], ids[j]);
            if (best === INF || dd < best) { best = dd; bp = [ids[i], ids[j]]; }
          }
          for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++)
            links.push({ a: ids[i].name, b: ids[j].name, state: bp && ids[i] === bp[0] && ids[j] === bp[1] ? "found" : "compare" });
          const stB = Object.fromEntries(ids.map((q) => [q.name, "default"]));
          if (bp) { stB[bp[0].name] = "found"; stB[bp[1].name] = "found"; }
          rec.push(frame({ st: stB, links, t: T,
            extra: best === INF ? "" : `δ = ${dTxt(best)}`,
            cap: cnt === 1 ? `只有 1 個點 ${nameList(ids)}：沒有點對，回傳 ∞。` : `n = ${cnt} ≤ 3：直接兩兩比較 ${cnt * (cnt - 1) / 2} 對，最近的是 ${bp[0].name}–${bp[1].name}，距離 ${dTxt(best)}。`,
            line: lnC("if (n <= 3) {") }));
          const sorted = ids.slice().sort((u, v) => u.y - v.y);  // 和 C 的插入排序（穩定）結果相同
          for (let k = 0; k < cnt; k++) p[lo + k] = sorted[k];
          return { d: best, pair: bp };
        }
        const mid = Math.floor((lo + hi) / 2), midX = p[mid].x;
        const left = p.slice(lo, mid + 1), right = p.slice(mid + 1, hi + 1);
        const tone = {};
        left.forEach((q) => (tone[q.name] = "g1")); right.forEach((q) => (tone[q.name] = "g2"));
        rec.push(frame({ tone, lines: [{ id: "m", x: midX, state: "active", text: `x = ${midX}` }], t: T,
          cap: `依 x 從中間切開：左半 ${left.length} 個 ${left.map((q) => q.name).join("")}（第 1 組底色）、右半 ${right.length} 個 ${right.map((q) => q.name).join("")}（第 2 組底色），分割線 x = ${midX}。先各自遞迴找最近點對。`,
          line: lnC("int midX = p[mid].x;") }));
        const L = rec2(p, lo, mid), R = rec2(p, mid + 1, hi);
        let d = Math.min(L.d, R.d), pair = L.d <= R.d ? L.pair : R.pair;
        // 依 y 合併
        const merged = []; let i = lo, j = mid + 1;
        while (i <= mid && j <= hi) merged.push(p[i].y <= p[j].y ? p[i++] : p[j++]);
        while (i <= mid) merged.push(p[i++]);
        while (j <= hi) merged.push(p[j++]);
        for (let k = 0; k < cnt; k++) p[lo + k] = merged[k];
        const strip = merged.filter((q) => (q.x - midX) ** 2 < d);
        const half = Math.sqrt(d);
        const lines = [{ id: "m", x: midX, state: "active", text: `x = ${midX}` }];
        if (d < INF) lines.push({ id: "sl", x: Math.max(-0.4, midX - half), state: "compare" }, { id: "sr", x: Math.min(20.4, midX + half), state: "compare" });
        const pairLinks = [];
        if (L.pair) pairLinks.push({ a: L.pair[0].name, b: L.pair[1].name, state: "visited" });
        if (R.pair) pairLinks.push({ a: R.pair[0].name, b: R.pair[1].name, state: "visited" });
        const stSet = Object.fromEntries(strip.map((q) => [q.name, "compare"]));
        rec.push(frame({ tone, st: stSet, lines, links: pairLinks, t: T, extra: `δ = ${dTxt(d)}`,
          cap: `左半回傳 δL = ${L.d === INF ? "∞" : dTxt(L.d)}、右半回傳 δR = ${R.d === INF ? "∞" : dTxt(R.d)}，δ = min = ${dTxt(d)}。更近的點對只可能一點在左、一點在右，而且兩點離分割線都 &lt; δ：只看寬 2δ 的中間帶（兩條虛線之間），帶內有 ${strip.length} 個點：${strip.map((q) => q.name).join("、") || "（沒有）"}，依 y 由下往上排好。`,
          line: lnC("if (dx * dx < d) tmp[m++] = p[i];") }));
        for (let a = 0; a < strip.length; a++) {
          const links = pairLinks.slice(), st = Object.assign({}, stSet);
          st[strip[a].name] = "active";
          const notes = [];
          let b = a + 1;
          for (; b < strip.length && (strip[b].y - strip[a].y) ** 2 < d; b++) {
            const dd = d2(strip[a], strip[b]);
            const better = dd < d;
            notes.push(`${strip[b].name}：${dTxt(dd)}${better ? "（更近！）" : ""}`);
            if (better) { d = dd; pair = [strip[a], strip[b]]; }
            links.push({ a: strip[a].name, b: strip[b].name, state: better ? "found" : "compare" });
          }
          if (!notes.length) continue;
          const stop = b < strip.length ? `；${strip[b].name} 的 y 差已 ≥ δ，後面的都不用看` : "";
          rec.push(frame({ tone, st, lines, links, t: T, extra: `δ = ${dTxt(d)}`,
            cap: `帶內的 ${strip[a].name}(${strip[a].x},${strip[a].y}) 只和 y 在它上方 δ 以內的點比：${notes.join("、")}${stop}。不管點有多少，每點最多只要比後面 7 個。`,
            line: lnC("if (dist2(tmp[i], tmp[j]) < d) d = dist2(tmp[i], tmp[j]);") }));
        }
        const fin = {}; if (pair) { fin[pair[0].name] = "found"; fin[pair[1].name] = "found"; }
        rec.push(frame({ tone, st: fin, lines: [{ id: "m", x: midX, state: "active", text: `x = ${midX}` }], links: pair ? [{ a: pair[0].name, b: pair[1].name, state: "found" }] : [], t: T, extra: `δ = ${dTxt(d)}`,
          cap: `這一層回傳 δ = ${dTxt(d)}（${pair[0].name}–${pair[1].name}）${pair && (pair[0].x - midX) * (pair[1].x - midX) <= 0 && L.pair !== pair && R.pair !== pair ? "：這一對跨過分割線，是在中間帶找到的" : "：中間帶沒有更近的點對"}。`,
          line: lnC("return d;") }));
        return { d, pair };
      }
      const work = P.slice();
      const res = rec2(work, 0, n - 1);
      let bf = INF; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) bf = Math.min(bf, d2(P[i], P[j]));
      rec.push(frame({ st: Object.assign(Object.fromEntries(input.map((p) => [p.name, "default"])), { [res.pair[0].name]: "found", [res.pair[1].name]: "found" }),
        links: [{ a: res.pair[0].name, b: res.pair[1].name, state: "found" }], t: `完成：${res.pair[0].name}–${res.pair[1].name}，距離 ${dTxt(res.d)}`, extra: `暴力驗算：${dTxt(bf)}`,
        cap: `完成：最近點對是 <b>${res.pair[0].name}(${res.pair[0].x},${res.pair[0].y})–${res.pair[1].name}(${res.pair[1].x},${res.pair[1].y})</b>，距離 ${dTxt(res.d)}，和暴力比較 ${n * (n - 1) / 2} 對的結果相同。每層的合併（依 y 合併、挑帶內點、每點比 ≤ 7 個）都是 Θ(n)，T(n) = 2T(n/2) + Θ(n) = Θ(n log n)。`, line: null }));
      return rec.frames;
    }

    const input = ui.input(player, { value: "1,2 2,8 4,5 5,11 7,2 9,8 11,7 13,1 14,10 16,5 18,9 19,2", width: 260 });
    function go(autoplay = true) {
      const r = parsePoints(input.value);
      if (r.err) { input.classList.add("is-error"); setTimeout(() => input.classList.remove("is-error"), 700); return bad(player, r.err); }
      player.load(runCP(r.pts), { autoplay });
    }
    ui.button(player, "執行", () => go());
    const PRE = { "例：最近的在同一半": "1,2 2,3 6,9 8,4 10,10 12,1 15,6 18,11", "例：同一條直線": "3,6 4,6 8,6 9,6 13,6 17,6", "例：2 個點": "5,5 15,7" };
    Object.keys(PRE).forEach((k) => ui.button(player, k, () => { input.value = PRE[k]; go(); }, "ghost"));
    ui.button(player, "隨機", () => {
      const n = 6 + Math.floor(Math.random() * 7), seen = new Set(), out = [];
      while (out.length < n) {
        const x = Math.floor(Math.random() * 21), y = Math.floor(Math.random() * 13);
        if (!seen.has(x + "," + y)) { seen.add(x + "," + y); out.push(x + "," + y); }
      }
      input.value = out.join(" ");
      go();
    }, "ghost");
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    go(false);
    const demo = player.frames;
    demo[0].caption = iconHTML("play") + " 按播放看示範：12 個點依 x 分半、遞迴到 ≤ 3 個點直接比，回來時只檢查寬 2δ 的中間帶。輸入格式「x,y」一組、用空白分開（最多 12 點，0 ≤ x ≤ 20、0 ≤ y ≤ 12）。";
    player.load(demo, { autoplay: false });
  });

  // ===================================================================
  // 靜態圖
  // ===================================================================
  // 圖 1：最大子陣列的三種位置
  figure("msa-three-cases", () => {
    const a = [2, -5, 4, -1, 3, 6, -2, -8, 7, -3], CW = 46, X = 170;
    const cx = (k) => X + k * CW;
    const nodes = a.map((v, k) => ({ id: "c" + k, label: String(v), x: cx(k), y: 50, shape: "box", w: 42, h: 30, tone: k <= 4 ? "g1" : "g2", state: "default", sub: String(k) }));
    const sp = (id, lo, hi, label, tone, y) => ({ id, label, x: (cx(lo) + cx(hi)) / 2, y, shape: "box", w: cx(hi) - cx(lo) + 42, h: 28, tone, state: "default" });
    nodes.push(sp("L", 2, 4, "4 − 1 + 3 = 6", "g1", 120), sp("R", 8, 8, "7", "g2", 166), sp("Cl", 2, 4, "a[2..4] = 6", "g3", 212), sp("Cr", 5, 5, "6", "g3", 212));
    return {
      width: 700, height: 262, nodes,
      labels: [{ id: "a", x: 16, y: 50, text: "a[0..9]", anchor: "start", cls: "strong" },
        { id: "b", x: 16, y: 120, text: "(1) 完全在左半", anchor: "start" },
        { id: "c", x: 16, y: 166, text: "(2) 完全在右半", anchor: "start" },
        { id: "d", x: 16, y: 212, text: "(3) 跨過中點", anchor: "start" },
        { id: "e", x: (cx(4) + cx(5)) / 2, y: 18, text: "mid = 4 | 5", anchor: "middle" },
        { id: "f", x: 430, y: 248, text: "(3) = 往左最大的 a[i..4] + 往右最大的 a[5..j] = 6 + 6 = 12（最大）", anchor: "middle" }],
    };
  });

  // 圖 2：中間帶與 δ × 2δ 方框
  figure("closest-pair-strip", () => {
    const S = 26, OX = 40, OY = 300, d = 4;               // 左半：示意點；δ = 4
    const P = (x, y) => [OX + x * S, OY - y * S];
    const nodes = [], edges = [], labels = [];
    const vline = (id, x, st, txt) => {
      const [X] = P(x, 0);
      nodes.push({ id: id + "t", x: X, y: 30, r: 1, state: "ghost" }, { id: id + "b", x: X, y: 306, r: 1, state: "ghost" });
      edges.push({ from: id + "t", to: id + "b", state: st, dashed: true });
      if (txt) labels.push({ id: "l" + id, x: X, y: 18, text: txt, anchor: "middle" });
    };
    // 方框（右側放大）：δ × 2δ，切成 8 個 δ/2 × δ/2 小格
    const BX = 430, BY = 60, C = 50;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++)
      nodes.push({ id: `b${r}${c}`, x: BX + c * C + C / 2, y: BY + r * C + C / 2, shape: "box", w: C, h: C, state: "muted" });
    vline("m", 6, "active", "分割線");
    vline("l", 6 - d, "compare", "x − δ");
    vline("r", 6 + d, "compare", "x + δ");
    const pts = [[1, 2, "g1"], [3, 8, "g1"], [4, 4, "g1"], [5, 9.5, "g1"], [7.5, 5.5, "g2"], [8, 1, "g2"], [9, 8, "g2"], [11, 6, "g2"]];
    pts.forEach(([x, y, t], k) => { const [X, Y] = P(x, y); nodes.push({ id: "p" + k, label: "", x: X, y: Y, r: 8, tone: t, state: Math.abs(x - 6) < d ? "compare" : "default" }); });
    // 方框內：中間一條分割線，每格最多 1 點
    const inBox = [[0, 1], [1, 0], [3, 1], [2, 0]];
    inBox.forEach(([r, c], k) => nodes.push({ id: "q" + k, label: "", x: BX + c * C + C / 2, y: BY + r * C + C / 2, r: 8, tone: c ? "g2" : "g1", state: k === 0 ? "active" : "compare" }));
    labels.push({ id: "bx1", x: BX + C, y: BY - 14, text: "δ × 2δ 方框", anchor: "middle", cls: "strong" },
      { id: "bx2", x: BX + 2 * C + 12, y: BY + C / 2, text: "δ/2", anchor: "start" },
      { id: "bx3", x: BX + 2 * C + 12, y: BY + 2 * C, text: "每格最多 1 點", anchor: "start" },
      { id: "bx4", x: BX + 2 * C + 12, y: BY + 2 * C + 22, text: "格內最遠 δ/√2 < δ", anchor: "start" },
      { id: "bx5", x: BX + 2 * C + 12, y: BY + 3.5 * C, text: "8 格 → 最多 8 點", anchor: "start" },
      { id: "s1", x: P(6 - d / 2, 0)[0], y: 322, text: "δ", anchor: "middle", cls: "strong" },
      { id: "s3", x: P(6 + d / 2, 0)[0], y: 322, text: "δ", anchor: "middle", cls: "strong" },
      { id: "s4", x: P(6, 0)[0], y: 338, text: "δ = min(δL, δR)", anchor: "middle" },
      { id: "s2", x: BX + C, y: BY + 4 * C + 22, text: "左 δ | 右 δ", anchor: "middle" });
    return { width: 700, height: 352, nodes, edges, labels };
  });
})();
