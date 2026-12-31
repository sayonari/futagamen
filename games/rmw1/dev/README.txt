ロックマンワールドの調べもの用の道具（作業の根元で python3 games/rmw1/dev/名前.py …）
boot.py <作> <面,面,…>   面へ入った状態 st<面>.st と sel.st を .cache/rmw<作>/ に作る
boss.py <作> <面,…> [再開地点]   ボスの部屋の状態 boss<面>.st（2 は b2s.py）
walk.py <作> <面,…> 出力.png   出口をたどって部屋を回り，地図と画面の並びを照合する
recipe.py <作>   絵が ROM のどこにあるかだけを ../rmw<作>/recipe.json に書く（boot と boss の後に）
dtest.py <作> <面:武器,…>   効き目の表を，実際に撃って確かめる
rooms2.py <作> [x]   面と部屋の表を出す
