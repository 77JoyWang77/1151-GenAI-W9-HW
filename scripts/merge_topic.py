#!/usr/bin/env python3
"""把子代理在 repo 複本裡做好的主題合併回主 repo（CLAUDE.md 第 11 節「平行製作多個主題」）。

用法：python scripts/merge_topic.py <複本路徑> <subject-id> <topic-id>

做的事：
1. 複製三個新檔案：code/<科目>/<主題>.c、assets/js/viz/<科目>/<主題>.js、subjects/<科目>/<章>/<主題>.html
2. data/<科目>.json：只把這個主題的條目換成複本裡的版本
3. data/questions/<科目>.json：把複本裡有、主 repo 沒有的題目追加到末尾
   題號由題目身分決定（scripts/qid.py），不同主題的題號不會撞，所以不重新編號；
   若同一個題號在兩邊內容不同，會停下來報錯，不會覆蓋。
合併完照流程執行 header.py、stamp.py、check.py。
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def save(p, d):
    Path(p).write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    wt, subj, topic = Path(sys.argv[1]), sys.argv[2], sys.argv[3]

    # 1. 主題條目
    main_meta, wt_meta = load(ROOT / f"data/{subj}.json"), load(wt / f"data/{subj}.json")
    entry = next(t for c in wt_meta["chapters"] for t in c["topics"] if t["id"] == topic)
    chapter = None
    for c in main_meta["chapters"]:
        for i, t in enumerate(c["topics"]):
            if t["id"] == topic:
                c["topics"][i] = entry
                chapter = c["id"]
    if chapter is None:
        sys.exit(f"主 repo 的 data/{subj}.json 找不到主題 {topic}")

    # 2. 題目
    qpath = ROOT / f"data/questions/{subj}.json"
    main_q, wt_q = load(qpath), load(wt / f"data/questions/{subj}.json")
    have = {q["id"]: q for q in main_q["questions"]}
    added, conflict = [], []
    for q in wt_q["questions"]:
        if q["id"] not in have:
            main_q["questions"].append(q)
            added.append(q["id"])
        elif have[q["id"]] != q and topic in q["topics"]:
            conflict.append(q["id"])
    if conflict:
        sys.exit(f"這些題號在主 repo 已存在但內容不同，請人工確認：{conflict}")

    # 3. 檔案
    files = [f"code/{subj}/{topic}.c", f"assets/js/viz/{subj}/{topic}.js", f"subjects/{subj}/{chapter}/{topic}.html"]
    for f in files:
        (ROOT / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(wt / f, ROOT / f)

    save(ROOT / f"data/{subj}.json", main_meta)
    save(qpath, main_q)
    print(f"{topic}：複製 {len(files)} 個檔案，新增 {len(added)} 題（{added[0] if added else '-'} …）")


if __name__ == "__main__":
    main()
