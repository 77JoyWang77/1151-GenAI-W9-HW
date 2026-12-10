#!/usr/bin/env python3
"""題號（question id）的產生規則（CLAUDE.md 第 7 節）。

題號由題目本身的身分決定，不用流水號，所以多個子代理、多個 session 同時加題也不會撞號：

  考古題：<考卷 id>-<卷上題號>          例：ncu-113-software-3、ntu-112-math-1-a
  原創題：<科目縮寫>-<主題 id>-<兩位數>  例：ds-binary-search-tree-07

題號一旦產生就固定，之後題目改標別的主題、主題改名都不改題號。

用法（產生原創題題號）：
  python scripts/qid.py <subject-id> <topic-id> [數量]
  → 印出這個主題接下來可用的題號（會先讀整個題庫，跳過已用的號碼）
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

PREFIX = {
    "data-structures": "ds",
    "algorithms": "al",
    "computer-organization": "co",
    "operating-systems": "os",
    "discrete-math": "dm",
    "linear-algebra": "la",
}

# 卷上題號裡的中文部分名稱
WORDS = {"問答": "qa", "問題": "q", "簡答": "sa", "單選": "sc", "複選": "mc", "選擇": "c", "填充": "f", "計算": "calc", "證明": "pf",
         "甲": "jia", "乙": "yi", "丙": "bing", "丁": "ding"}

EXAM_RE = re.compile(r"[a-z]+-\d{3}-[a-z]+-[a-z0-9]+(-[a-z0-9]+)*")
ORIG_RE = re.compile(r"(ds|al|co|os|dm|la)-[a-z0-9]+(-[a-z0-9]+)*-\d{2,}")


def slug_no(no):
    """卷上題號 → 只含小寫英數與 - 的字串。例：'1-(a)' → '1-a'、'1-①' → '1-1'、'1-(1)~(4)' → '1-1-to-4'。"""
    s = str(no).strip()
    for k, v in WORDS.items():
        s = s.replace(k, v + "-")
    out = []
    for ch in s:
        if ch.isascii():
            out.append(ch)
        elif unicodedata.numeric(ch, None) is not None:  # ① ② … ㉑
            out.append("-" + str(int(unicodedata.numeric(ch))) + "-")
        else:
            raise ValueError(f"卷上題號「{no}」有無法轉換的字元「{ch}」，請在 qid.py 的 WORDS 加規則")
    s = "".join(out).lower()
    s = s.replace("~", "-to-")
    s = re.sub(r"[^a-z0-9]+", "-", s)  # 括號、逗號、小數點、空白 → -
    return s.strip("-")


def exam_qid(paper, no):
    return f"{paper}-{slug_no(no)}"


def all_ids():
    ids = set()
    for f in (ROOT / "data" / "questions").glob("*.json"):
        ids |= {q["id"] for q in json.loads(f.read_text(encoding="utf-8"))["questions"]}
    return ids


def next_original_ids(subject, topic, n=1, used=None):
    """這個主題接下來 n 個可用的原創題題號。"""
    used = all_ids() if used is None else used
    base = f"{PREFIX[subject]}-{topic}-"
    out, k = [], 1
    while len(out) < n:
        cand = f"{base}{k:02d}"
        if cand not in used:
            out.append(cand)
            used.add(cand)
        k += 1
    return out


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in PREFIX:
        sys.exit(__doc__)
    for qid in next_original_ids(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1):
        print(qid)
