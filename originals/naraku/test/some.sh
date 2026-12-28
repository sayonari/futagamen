#!/bin/bash
# 演目をいくつか，同時 2 本までで自動で通す：test/some.sh "0 1 2" 下画面(1/0) 種 [コマ間隔] [から]
cd "$(dirname "$0")/.."; C=../../.cache/naraku
echo $1 | tr ' ' '\n' | xargs -P 2 -I{} sh -c "timeout ${LIM:-560} python3 test/duo.py {} $2 $3 $C/p{}.png ${4:-0} ${5:-0} > $C/p{}.txt 2>&1; echo '== {}'; tail -12 $C/p{}.txt"
