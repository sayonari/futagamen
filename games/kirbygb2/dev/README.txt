調べた時の道具（作業の一番上の場所で動かす．絵などは .cache/kirbygb2/kr/ に出る．先に mkdir -p .cache/kirbygb2/kr と states.py door）
  kb.py      部屋・扉・物の読み出しの試し版（本番は ../k2.py）
  kgo.py     部屋 x y "操作" 出力.png [状態名]：好きな部屋に入って操作し，変わった番地を出す
  kabil.py / kaball.py  敵を目の前へ寄せて吸い込み，もらえる能力を調べる（kaball.py 番号,番号…）
  kbag.py    中ボスを倒して袋を落とし，出てくる仲間を調べる（kbag.py 部屋 x y 0 出力.png）
  kcap.py → kfind.py    物の絵の並びを集め，ROM（縮めた絵の中も）のどこにあるかを探す．結果をまとめた物が ../recipe.json
