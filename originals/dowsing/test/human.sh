#!/bin/bash
# 人なみの自動操作で，層ごとに倒れる回数を測る（同時 2 本まで）：test/human.sh "1 2 3 4 5 6" "1 2 3"
cd "$(dirname "$0")/.."; export PYTHONDONTWRITEBYTECODE=1
for l in $1; do for s in $2; do echo "$l $s"; done; done | xargs -P 2 -L 1 sh -c 'python3 test/integration.py --from $(($0-1)) --to $(($0-1)) --human $1 >test/results/human_$0_$1.txt 2>&1'
python3 - "$1" "$2" <<'P'
import json,sys,collections,os
for l in sys.argv[1].split():
    D=[];H=[];C=collections.Counter()
    for s in sys.argv[2].split():
        try:r=json.load(open('test/results/human_%s_%s.json'%(l,s)))
        except Exception as e:print(l,s,'なし');continue
        D.append(str(r.get('deaths',0))+('' if r['layers'] and r['layers'][-1]['frames'] else '×'));H.append(len(r['hits']));C.update(h[2] for h in r['hits'])
    print('層',l,'倒れた',D,'当たった',H,dict(C))
P
