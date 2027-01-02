/* 宴のビンゴのマスと，お題（ドラゴンクエスト 1〜4 で同じ物を使う．直すときは 4 本そろえる）．どれも utage.js の出来事と数で，自動で判定できる物だけ（番地の確かめ方は NOTES.md）
 *   UTD.cells({party 仲間がいる作品か, night, call 敵が仲間を呼ぶ文を確かめたか, sleep 眠りの文を確かめたか, poison, heal やくそうがあるか, metal:[番号…], foes:[[番号, 札の名前, 段階]…]})
 *   段階 l：0 はじめ／1 なかば／2 後半（物語の先が分かる言葉は，どの段階にも入れない） */
window.UTD = {
  cells: function (o) {
    "use strict";
    var L = [];
    function ev(l, i, t, d, e, f, m) { L.push({ i: i, l: l, t: t, d: d, e: e, f: f, msg: m }); }
    function num(l, i, t, d, k, m, g) { L.push({ i: i, l: l, t: t, d: d, n: k, m: m, msg: g }); }
    function is(l, i, t, d, f) { L.push({ i: i, l: l, t: t, d: d, s: f }); }
    function lead(S) { return S.g[0] || { lv: 0, mhp: 0 }; }
    // 戦い
    ev(0, "w3", "3連勝", "とちゅうで にげずに 3回つづけて 勝つ", "win", function (d, S, c) { return c.strk >= 3; });
    ev(1, "w8", "8連勝", "とちゅうで にげずに 8回つづけて 勝つ", "win", function (d, S, c) { return c.strk >= 8; });
    ev(2, "w15", "15連勝", "とちゅうで にげずに 15回つづけて 勝つ", "win", function (d, S, c) { return c.strk >= 15; });
    num(0, "k10", "10ぴき\nたおす", "敵を あわせて 10ぴき たおす", "kill", 10); num(0, "k25", "25ひき\nたおす", "敵を あわせて 25ひき たおす", "kill", 25); num(1, "k60", "60ぴき\nたおす", "敵を あわせて 60ぴき たおす", "kill", 60); num(2, "k120", "120ぴき\nたおす", "敵を あわせて 120ぴき たおす", "kill", 120);
    num(0, "sl5", "スライム\n5ひき", "スライムの なかまを 5ひき たおす", "slm", 5); num(1, "sl12", "スライム\n12ひき", "スライムの なかまを 12ひき たおす", "slm", 12);
    ev(0, "slw", "スライムに\nやられる", "スライムの なかまが いる戦いで だれかが たおれる", "die", function (d) { return d.slime; });
    ev(1, "hp1", "HP1で\n勝つ", "いちばん 弱っている人の HPが 1の まま 勝つ", "win", function (d) { return d.hp === 1; });
    ev(0, "hp5", "HP5以下で\n勝つ", "いちばん 弱っている人の HPが 5以下で 勝つ", "win", function (d) { return d.hp <= 5; });
    ev(0, "cln", "むきずで\n勝つ", "ダメージを 一度も 受けずに 勝つ", "win", function (d) { return !d.dmg && !d.mid; });
    ev(0, "one", "一撃で\nたおす", "むきずの 敵を 一度で たおす", "kill", function (d) { return d.one; });
    ev(1, "lng", "10回当てて\nやっと勝つ", "一度の 戦いで こうげきを 10回 当てて 勝つ", "win", function (d) { return d.hits >= 10; });
    ev(0, "och", "HP半分を\n一度に失う", "さいだいHPの 半分以上を 一度に 失う", "ouch");
    ev(0, "crt", "会心の\n一撃", "会心の 一撃を 出す", "crit", null, 1); num(1, "cr3", "会心の\n一撃 3回", "会心の 一撃を あわせて 3回 出す", "crit", 3, 1);
    ev(0, "trp", "まわり\nこまれる", "にげようとして まわりこまれる", "trap", null, 1); num(1, "tr3", "まわりこまれ\n3回", "にげようとして あわせて 3回 まわりこまれる", "trap", 3, 1);
    ev(0, "ddg", "ひらりと\nかわす", "敵か 味方が こうげきを かわす", "dodge", null, 1);
    ev(0, "fle", "にげる", "戦いから にげる", "flee"); ev(1, "fl3", "3回つづけて\nにげる", "つづけて 3回 戦いから にげる", "flee", function (d, S, c) { return c.fstr >= 3; });
    ev(1, "ran", "敵に\nにげられる", "敵が にげて 戦いが おわる", "ran", null, 1);
    ev(0, "wip", "全滅\nする", "全滅する（くじけない こと）", "wipe"); num(1, "wi2", "2回\n全滅", "あわせて 2回 全滅する", "wipe", 2);
    ev(1, "agn", "1歩で\nまた 戦い", "戦いの あと 1歩以内に つぎの 敵が 出る", "enc", function (d) { return d.gap <= 1; }); ev(0, "ag4", "4歩以内に\nまた 戦い", "戦いの あと 4歩以内に つぎの 敵が 出る", "enc", function (d) { return d.gap <= 4; });
    ev(0, "clm", "40歩\n敵に会わず", "外や 洞窟を 40歩 つづけて 敵に 会わずに 歩く", "step", function (d) { return d.gap >= 40; }); ev(1, "cl8", "80歩\n敵に会わず", "外や 洞窟を 80歩 つづけて 敵に 会わずに 歩く", "step", function (d) { return d.gap >= 80; });
    num(0, "kd3", "新しい敵\n3種類", "はじめて 会う 敵が 3種類 出る", "kind", 3); num(1, "kd8", "新しい敵\n8種類", "はじめて 会う 敵が 8種類 出る", "kind", 8);
    ev(1, "big", "大物を\nたおす", "とくべつに 強い 敵を たおす", "kill", function (d) { return o.boss && o.boss[d.id]; });
    // お金と持ち物
    is(0, "g77", "所持金の\n末尾が 77", "ゴールドの 下2けたが ちょうど 77に なる", function (S) { return S.gold % 100 === 77; }); is(1, "gzo", "所持金が\nぞろ目", "ゴールドが 111や 222の ような 3けた以上の ぞろ目に なる", function (S) { return S.gold > 99 && /^(\d)\1+$/.test(S.gold); });
    is(0, "g00", "所持金の\n末尾が 00", "ゴールドの 下2けたが ちょうど 00に なる（100以上）", function (S) { return S.gold > 99 && S.gold % 100 === 0; }); is(0, "gno", "所持金\n10以下", "ゴールドが 10以下に なる", function (S) { return S.gold <= 10; });
    is(0, "g300", "300ゴールド\nためる", "ゴールドを 300以上 持つ", function (S) { return S.gold >= 300; }); is(0, "g1k", "1000G\nためる", "ゴールドを 1000以上 持つ", function (S) { return S.gold >= 1000; }); is(1, "g3k", "3000G\nためる", "ゴールドを 3000以上 持つ", function (S) { return S.gold >= 3000; }); is(2, "g10k", "10000G\nためる", "ゴールドを 10000以上 持つ", function (S) { return S.gold >= 10000; });
    ev(0, "buy", "買い物を\nする", "お店で なにかを 買う", "buy"); ev(1, "b1k", "1000G以上の\n買い物", "1000ゴールド以上の 品を 買う", "buy", function (d) { return d.g >= 1000; }); ev(2, "b5k", "5000G以上の\n買い物", "5000ゴールド以上の 品を 買う", "buy", function (d) { return d.g >= 5000; });
    ev(0, "sel", "持ち物を\n売る", "お店で 持ち物を 売る", "sell"); ev(0, "box", "お金を\nひろう", "宝箱などから ゴールドを 手に入れる（戦い・売った お金は 別）", "box"); ev(0, "fnd", "道具を\nひろう", "買わずに 道具を 手に入れる", "find"); num(1, "fn4", "道具を\n4つ ひろう", "買わずに 道具を あわせて 4つ 手に入れる", "find", 4);
    ev(0, "use", "道具を\n使う", "道具を 使って なくす", "use"); if (o.heal) ev(0, "hrb", "やくそうを\n使う", "やくそうを 使う", "use", function (d) { return d.heal; });
    // 旅
    ev(0, "inn", "宿屋に\n泊まる", "HPか MPが 減っているときに 宿屋に 泊まる", "inn"); num(1, "in3", "宿屋に\n3回", "HPか MPが 減っているときに あわせて 3回 泊まる", "inn", 3);
    num(0, "s200", "200歩\nあるく", "あわせて 200歩 あるく", "step", 200); num(0, "s600", "600歩\nあるく", "あわせて 600歩 あるく", "step", 600); num(1, "s1500", "1500歩\nあるく", "あわせて 1500歩 あるく", "step", 1500); num(2, "s3000", "3000歩\nあるく", "あわせて 3000歩 あるく", "step", 3000);
    num(0, "ar3", "町や洞窟に\n3回 入る", "町・城・洞窟などに あわせて 3回 入る", "arr", 3); num(1, "ar8", "町や洞窟に\n8回 入る", "町・城・洞窟などに あわせて 8回 入る", "arr", 8);
    num(0, "nw1", "はじめての\n場所へ", "まだ 行ったことの ない 町や 洞窟に 着く", "plc", 1); num(1, "nw3", "はじめての\n場所 3つ", "まだ 行ったことの ない 場所に 3つ 着く", "plc", 3); num(2, "nw6", "はじめての\n場所 6つ", "まだ 行ったことの ない 場所に 6つ 着く", "plc", 6);
    ev(1, "wrp", "ルーラか翼で\nとぶ", "外で ルーラか キメラの つばさを 使って とぶ", "warp");
    // 成長
    num(0, "lv1", "レベルが\n上がる", "だれかの レベルが 上がる", "lv", 1); num(0, "lv3", "レベルが\n3 上がる", "レベルを あわせて 3 上げる", "lv", 3); num(1, "lv8", "レベルが\n8 上がる", "レベルを あわせて 8 上げる", "lv", 8);
    is(1, "l10", "レベル10", "先頭の人の レベルが 10に なる", function (S) { return lead(S).lv >= 10; }); is(2, "l20", "レベル20", "先頭の人の レベルが 20に なる", function (S) { return lead(S).lv >= 20; }); is(1, "h100", "さいだいHP\n100", "先頭の人の さいだいHPが 100を こえる", function (S) { return lead(S).mhp >= 100; }); is(2, "h200", "さいだいHP\n200", "先頭の人の さいだいHPが 200を こえる", function (S) { return lead(S).mhp >= 200; });
    ev(0, "cst", "じゅもんを\nとなえる", "だれかが じゅもんを となえる", "cast"); num(1, "cs10", "じゅもん\n10回", "じゅもんを あわせて 10回 となえる", "cast", 10); num(2, "cs30", "じゅもん\n30回", "じゅもんを あわせて 30回 となえる", "cast", 30); ev(0, "lrn", "じゅもんを\nおぼえる", "新しい じゅもんを おぼえる", "learn"); is(1, "mp0", "MPを\n使いきる", "だれかの MPが ちょうど 0に なる", function (S) { return S.g.some(function (m) { return m.on && m.mmp > 0 && m.mp === 0; }); });
    if (o.party) {
      ev(0, "die", "だれかが\nたおれる", "仲間の だれかが たおれる", "die"); ev(1, "sol", "ひとりで\n勝つ", "ひとりだけ 生きのこって 勝つ（2人以上の とき）", "win", function (d, S) { return S.g.length > 1 && S.g.filter(function (m) { return m.on && !m.w; }).length === 1; }); ev(1, "joi", "仲間が\n増える", "新しい 仲間が くわわる", "join");
      ev(0, "m3", "3びき以上に\n勝つ", "3びき以上の 群れに 勝つ", "win", function (d) { return d.size >= 3; }); ev(1, "m5", "5ひき以上に\n勝つ", "5ひき以上の 群れに 勝つ", "win", function (d) { return d.size >= 5; }); ev(0, "mix", "2種類の\n群れに勝つ", "ちがう 種類の 敵が まざった 群れに 勝つ", "win", function (d) { return d.ids.length > 1; });
      is(0, "ful", "持ち物が\nいっぱい", "だれかの 持ち物が 8個 いっぱいに なる", function (S) { return S.full; });
    }
    if (o.poison) ev(0, "psn", "どくに\nおかされる", "だれかが どくに おかされる", "poison"); if (o.sleep) ev(1, "slp", "ねむって\nしまう", "敵か 味方が ねむる", "sleep", null, 1); if (o.call) ev(0, "cal", "敵が 仲間を\nよぶ", "戦いの 途中で 敵が 仲間を よぶ", "call", null, 1);
    if (o.night) { ev(0, "ngt", "夜に なる", "外を 歩いていて 夜に なる", "night"); ev(0, "ngw", "夜の\n戦いに勝つ", "夜の あいだに 勝つ", "win", function (d, S) { return S.night; }); ev(1, "mrn", "朝を\nむかえる", "夜が 明ける", "morning"); }
    (o.foes || []).forEach(function (f) { num(f[2] || 0, "f" + f[0], f[1] + "を\nたおす", f[1] + "を たおす", "k" + f[0], 1); });
    if (o.metal) { ev(1, "mtm", "メタル系に\n会う", "かたくて すばやい メタルの スライムに 会う", "meet", function (d) { return o.metal.indexOf(d.id) >= 0; }); ev(2, "mtk", "メタル系を\nたおす", "かたくて すばやい メタルの スライムを たおす", "kill", function (d) { return o.metal.indexOf(d.id) >= 0; }); }
    return L.concat(o.more || []);
  },
  odai: function (o) {
    "use strict";
    return [
      { i: "nf1", t: "つぎの戦い\nにげない", d: "つぎの 戦いは にげずに 最後まで 戦う", til: "end", no: ["flee"] },
      { i: "nf3", t: "3戦\nにげない", d: "3回の 戦いを にげずに 切りぬける", til: "end", m: 3, no: ["flee"] },
      { i: "ns3", t: "じゅもん\n禁止 3戦", d: "3回 戦いが おわるまで じゅもんを となえない", til: "end", m: 3, no: ["cast"] },
      { i: "ns5", t: "じゅもん\n禁止 5戦", d: "5回 戦いが おわるまで じゅもんを となえない", til: "end", m: 5, no: ["cast"] },
      { i: "nu3", t: "道具\n禁止 3戦", d: "3回 戦いが おわるまで 道具を 使わない", til: "end", m: 3, no: ["use"] },
      { i: "wlk", t: "つぎの町まで\n歩き切る", d: "ルーラや 翼を 使わずに どこかの 町か 城に 入る", til: "arr", f: function (d) { return d.kind === "town" || d.kind === "castle"; }, soft: 1, no: ["warp"] },
      { i: "nil", t: "宿屋なしで\nレベル上げ", d: "宿屋に 泊まらずに だれかの レベルを 上げる", til: "lv", no: ["inn"] },
      { i: "inn", t: "無事に\n宿屋まで", d: "全滅せずに 宿屋に 泊まる（HPか MPが 減っている とき）", til: "inn", no: [] },
      { i: "nb5", t: "買い物なしで\n5勝", d: "なにも 買わずに 5回 勝つ", til: "win", m: 5, no: ["buy"] },
      { i: "w3", t: "3連勝\nせよ", d: "にげずに 3回 つづけて 勝つ", til: "win", m: 3, no: ["flee"] },
      { i: "cln", t: "つぎの戦い\nむきずで勝つ", d: "つぎの 戦いで ダメージを 受けずに 勝つ", til: "end", f: function (d) { return d.win && !d.dmg; } },
      { i: "ht3", t: "こうげき\n3回で勝つ", d: "つぎの 戦いで こうげきを 当てるのは 3回まで", til: "end", f: function (d) { return d.win && d.hits <= 3; } },
      { i: "nsw", t: "じゅもんなしで\nつぎに勝つ", d: "つぎの 戦いに じゅもんを 使わずに 勝つ", til: "end", f: function (d) { return d.win; }, no: ["cast"] },
      { i: "w60", t: "60歩\n戦わず歩く", d: "60歩 歩くあいだ 敵に 会わない．運まかせ", walk: 60, no: ["enc"] },
      { i: "new", t: "400歩で\n新しい場所", d: "400歩以内に まだ 行ったことの ない 場所へ 着く", til: "newplace", step: 400 },
      { i: "py1", t: "10分で\n100G 使う", d: "10分以内に あわせて 100ゴールド 使う", til: "pay", sum: "d", m: 100, min: 10 },
      { i: "t3w", t: "5分で\n3勝", d: "5分以内に 3回 勝つ", til: "win", m: 3, min: 5 },
      { i: "tlv", t: "15分で\nレベル上げ", d: "15分以内に だれかの レベルを 上げる", til: "lv", min: 15 },
      { i: "sls", t: "スライムを\n見のがす", d: "つぎに 出た スライムの なかまからは にげる", til: "end", f: function (d) { return d.ids.some(function (q) { return o.slime[q[0]]; }) ? !d.win : null; } },
      { i: "mc1", man: 1, t: "実況\nアナウンサー", d: "つぎの 戦いを スポーツの 実況ふうに 語る" },
      { i: "mc2", man: 1, t: "語尾に\n「ござる」", d: "つぎの 町に 着くまで 語尾に「ござる」を 付けて 話す" },
      { i: "mc3", man: 1, t: "町の人に\n声をあてる", d: "つぎに 話す 町の人 3人の せりふを 声色を 変えて 読む" },
      { i: "mc4", man: 1, t: "行き先は\nみんなで", d: "つぎに 行く 方角を 見ている人に 決めてもらう" },
      { i: "mc5", man: 1, t: "買う物は\nみんなで", d: "つぎの 買い物を 見ている人に 決めてもらう" },
      { i: "mc6", man: 1, t: "名前の\n由来を語る", d: "勇者の 名前を どうやって 決めたかを 話す" },
      { i: "mc7", man: 1, t: "無言で\n1戦", d: "つぎの 戦いは ひとことも 話さずに 戦う" },
      { i: "mc8", man: 1, t: "思い出を\nひとつ", d: "この ゲームの 思い出か 第一印象を ひとつ 話す" },
      { i: "mc9", man: 1, t: "目標を\n宣言する", d: "きょう ここまでは 進む，という 目標を 宣言する" }
    ];
  }
};
