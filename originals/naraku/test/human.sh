#!/bin/bash
# 人なみの自動操作で，演目ごとに倒れる回数を測る（同時 2 本まで）：test/human.sh "0 1 2 3 4 5" "難しさ" "下画面" "種…"
cd "$(dirname "$0")/.."; O=../../.cache/naraku/human.txt; : > $O
for a in $1; do for d in $2; do for u in $3; do for s in $4; do echo $a $d $u $s; done; done; done; done | xargs -P ${J:-2} -L 1 python3 test/human.py >> $O 2>../../.cache/naraku/human.err
python3 - $O <<'P'
import json, sys, collections
G = collections.defaultdict(list)
for l in open(sys.argv[1]): r = json.loads(l); G[r["幕"], r["難しさ"], r["下画面"]].append(r)
for k in sorted(G):
    v = sorted(G[k], key=lambda r: r["種"]); c = collections.Counter(); [c.update(r["場所"]) for r in v]
    print("幕%d %s 下画面%d" % k, "倒れた", [str(r["倒れた"]) + ("" if r["済んだ"] else "×") for r in v], "平均 %.1f" % (sum(r["倒れた"] for r in v) / len(v)), "当たった 平均 %.1f" % (sum(r["当たった"] for r in v) / len(v)), dict(c), "所", [r["所"] for r in v if r["所"]])
P
