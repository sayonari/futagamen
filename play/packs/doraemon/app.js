/* ドラえもん（ハドソン）2画面目（土台は kit.js）
 * ワールド＝$17 の下 2 ビット（0 開拓編，1 魔境編，2 海底編，3 タイトル）．ゼロページの変数はワールドごとに意味が違うので，ワールドを見てから読む．
 * 書き込み：開拓編の武器 $7B，魔境編のスモールライト $7E，マイクの代わり $24（どれも 1 バイト）．
 */
(function () {
  "use strict";
  var K = KIT, VB = K.VB;
  var WORLDS = ["開拓編", "魔境編", "海底編"];
  var W1WPN = ["", "ショックガン", "空気砲", "強力うちわ"];
  var W1SCENE = ["地上 1", "地上 2", "さいごの基地", "地下 1", "地下 2", "地下 3", "地下 4", "地下 5", "地下 6", "地下 7", "地下 8", "地下 9"];
  var BOSS = { 0x11: "エリア1のボス", 0x12: "エリア2のボス", 0x13: "エリア3のボス" }, BOSS_HP = 32;
  var off = true, expect = null, expectT = 0, prevWpn = -1, prevRoom = null, radarHit = false;

  function world(V) { return V.bank & 3; }
  function playing(V) { return world(V) < 3 && V.demo === 0; }
  function maxHp(V) { var c = 8 - V.mx; return c >= 1 && c <= 8 ? c * 4 : 8; }
  function boss(V) {
    for (var i = 0; i < 7; i++) if (BOSS[V["e" + i]]) return { name: BOSS[V["e" + i]], hp: Math.max(0, BOSS_HP - V["h" + i]) };
    return null;
  }
  function here(V) {   // 海底編：いまの部屋にある物（宝箱・道具）の数
    var n = 0;
    for (var i = 0; i < 13; i++) if (V["or" + i] === V.zdf && V["ot" + i] >= 0x14 && V["ot" + i] <= 0x1B) n++;
    return n;
  }
  var OBJ = { 0x18: "お守り", 0x19: "通りぬけフープ", 0x1A: "カギ", 0x1B: "とりよせバッグ" };
  function hereNames(V) {
    var out = [];
    for (var i = 0; i < 13; i++) if (V["or" + i] === V.zdf && V["ot" + i] >= 0x14 && V["ot" + i] <= 0x1B) out.push(OBJ[V["ot" + i]] || "宝箱");
    return out.join("・");
  }
  function count(o) { var n = 0; for (var k in o) n++; return n; }

  // ---- 書き込み ----
  function setW1(lv, V) {
    var S = K.save;
    if (!playing(V) || world(V) !== 0) return K.say("開拓編のプレイ中だけ 持ち替えられます");
    if (V.hp === 0) return K.say("いまは 持ち替えられません");
    if (S.w1own < 1 || V.z7b < 1) return K.say("まだ 武器を 持っていません");
    if (lv > S.w1own) return K.say(W1WPN[lv] + " は まだ 手に入れていません");
    if (lv === V.z7b) return;
    DS.write(0x7B, lv); expect = lv; expectT = 12; S.swaps++; K.persist(); K.say(W1WPN[lv] + " に持ち替え");
  }
  function setW2(light, V) {
    var S = K.save;
    if (!playing(V) || world(V) !== 1) return K.say("魔境編のプレイ中だけ 持ち替えられます");
    if (V.hp === 0) return K.say("いまは 持ち替えられません");
    if (light) {
      if (V.z7e === 3) return;
      if (!S.w2stash) return K.say("スモールライト は 持っていません");
      if (V.z7e !== 0) return K.say("いまは 持ち替えられません");
      DS.write(0x7E, 3); S.w2stash = 0; S.swaps++; K.persist(); K.say("スモールライト に持ち替え");
    } else {
      if (V.z7e !== 3) return;
      DS.write(0x7E, 0); S.w2stash = 1; S.swaps++; K.persist(); K.say("ショックガン に持ち替え（ライトは ポケットへ）");
    }
  }
  function mic(V) {
    var w = world(V), S = K.save;
    if (!playing(V) || V.hp === 0) return K.say("プレイ中だけ つかえます");
    if (V.mic > 20) return K.say("いま マイクに 声を入れています…");
    if (w === 1) {
      if (V.z7c !== 3) return K.say("ジャイアンが いないと 歌えない");
      if (V.zba) return K.say("リサイタルは もう使った");
      DS.write(0x24, 140); S.mics++; K.persist(); return K.say("♪ ボエ〜〜〜！（ジャイアンリサイタル）", 60);
    }
    if (w === 2) {
      // 部屋 0 にはマイクで止まってしまう開発用の仕掛けが残っているので，効く部屋（$16）以外では書かない
      if (V.zdf !== 0x16 || V.zd0) return K.say("ここでは なにも おきない");
      DS.write(0x24, 90); S.mics++; K.persist(); return K.say("マイクに 声を入れた！", 60);
    }
    DS.write(0x24, 120); S.mics++; K.persist(); K.say("マイクに 声を入れた！（2秒）", 60);
  }

  // ---- 部品 ----
  function energy(V) {
    var mx = maxHp(V), hp = Math.min(V.hp, mx), low = hp <= 4;
    K.panel(2, 24, 316, 34, "エネルギー");
    for (var i = 0; i < mx; i++) DS.rect(70 + i * 6 + (i >> 2) * 3, 29, 5, 11, i < hp ? (low && K.blink() ? "y" : "c") : "#402030");
    DS.sys(hp + " / " + mx, 310, 29, 11, low ? "r" : "w", "right");
    DS.sys("目盛り " + (mx >> 2) + "（元気キャンディーで ふえる．さいだい 8）", 10, 44, 9, "g");
  }
  function wbtn(id, x, y, w, label, have, cur) {
    DS.frame(x, y, w, 28, cur ? "y" : have ? "w" : "d", cur ? "#303000" : "#000");
    DS.sys(have ? label : "？？？", x + w / 2, y + 4, 11, cur ? "y" : have ? "w" : "d", "center");
    DS.sys(cur ? "そうび中" : have ? "タッチで持つ" : "まだ ない", x + w / 2, y + 17, 8, cur ? "y" : "g", "center");
    DS.hit(id, x, y, w, 28);
  }
  function micBtn(V, label, sub) {
    var on = V.mic > 20;
    DS.frame(206, 174, 110, 36, on ? "y" : "p", on ? "#402000" : "#200020");
    DS.sys(on ? "♪ マイク中 ♪" : "🎤 " + label, 261, 178, 12, on ? "y" : "p", "center");
    DS.sys(sub, 261, 195, 8, "g", "center"); DS.hit("mic", 206, 174, 110, 36);
  }
  function lamp(x, y, on, label, c) { DS.rect(x, y + 2, 7, 7, on ? (c || "n") : "#303030"); DS.sys(label, x + 11, y, 10, on ? "w" : "g"); }

  function drawW1(V) {
    var S = K.save, own = S.w1own;
    K.panel(2, 60, 316, 112, "ひみつ道具（タッチで持ち替え）");
    for (var i = 1; i <= 3; i++) wbtn("w1:" + i, 8 + (i - 1) * 102, 76, 98, W1WPN[i], own >= i, V.z7b === i);
    DS.sys(own < 1 ? "さいしょの武器は スタートの ちかくに ある" : "強さ：ショックガン 1 ＜ 空気砲 2 ＜ 強力うちわ 3", 10, 108, 9, "g");
    DS.sys("連射", 10, 124, 10, "g");
    for (var j = 0; j < 4; j++) DS.rect(40 + j * 12, 125, 9, 8, own >= 1 && j <= V.z84 ? "y" : "#303030");
    DS.sys((own >= 1 ? Math.min(4, V.z84 + 1) : 0) + " 発", 92, 124, 10, "w");
    lamp(140, 124, V.z82 !== 0, "むてき中", "y");
    lamp(10, 142, V.sl !== 0, "スモールライト（魔境編へ 持ちこし）", "c");
    DS.sys("いまの場面：" + (W1SCENE[V.z29] || "？"), 10, 157, 10, "w");
    DS.sys("ブルロボを たおして のび太を たすけよう", 10, 180, 9, "g");
    DS.sys("歩いた場面 " + count(S.w1seen) + " / 12", 10, 194, 9, "g");
    micBtn(V, "マイク", "2コンのマイクの かわり");
  }
  function drawW2(V) {
    var S = K.save, haveL = V.z7e === 3 || S.w2stash, b = boss(V);
    K.panel(2, 60, 316, 112, "ひみつ道具（タッチで持ち替え）");
    wbtn("w2:0", 8, 76, 148, "ショックガン", true, V.z7e !== 3);
    wbtn("w2:1", 164, 76, 148, "スモールライト", haveL, V.z7e === 3);
    lamp(10, 110, V.z80 === 3, "ヒラリマント" + (V.z80 === 3 ? "（あと " + Math.max(0, 5 - V.za5) + " 回 よける）" : ""), "c");
    lamp(200, 110, V.hoop !== 0, "フープ 持ちこし", "c");
    DS.sys("なかま", 10, 127, 10, "g");
    lamp(50, 127, V.z7c === 3, "ジャイアン（岩なげ）", "o");
    lamp(180, 127, V.z7d === 3, "スネ夫（ななめ撃ち）", "n");
    if (V.z80 !== 3 && (haveL || V.z7c === 3 || V.z7d === 3)) DS.sys("あと " + Math.max(1, 4 - V.za5) + " 回 当たると 道具か なかまを 1つ 失う", 10, 142, 9, V.za5 >= 3 ? "r" : "g");
    if (b) {
      DS.sys(b.name, 10, 156, 10, "r");
      for (var i = 0; i < BOSS_HP; i++) DS.rect(100 + i * 6, 157, 5, 9, i < b.hp ? "r" : "#402030");
      DS.sys(b.hp + "", 310, 156, 10, "w", "right");
    } else DS.sys("エリア " + (Math.min(2, V.za9) + 1) + " / 3", 10, 156, 10, "w");
    var can = V.z7c === 3 && !V.zba;
    DS.sys(V.zba ? "リサイタルは 使用ずみ" : can ? "ジャイアンリサイタル つかえる！" : "ジャイアンが いると 歌える", 10, 180, 9, can ? "y" : "g");
    DS.sys(can ? "画面の敵を いちどだけ 全めつ" : "", 10, 194, 9, "g");
    micBtn(V, can ? "リサイタル" : "マイク", "2コンのマイクの かわり");
  }
  function drawW3(V) {
    var S = K.save, n = here(V);
    K.panel(2, 60, 316, 112, "海底たんけん");
    DS.sys("いまの部屋", 10, 78, 10, "g"); DS.sys("No. " + V.zdf, 80, 76, 13, "y");
    DS.sys("歩いた部屋 " + count(S.w3pos), 150, 78, 10, "w");
    lamp(10, 96, V.zd0 !== 0, "ドラミに 道具を あつめてもらった", "y");
    K.button("radar", 8, 114, 120, 24, "おたからレーダー " + (S.radar ? "ON" : "OFF"), !!S.radar);
    if (S.radar) DS.sys(n ? "ピコーン！ " + hereNames(V) : "この部屋には なにも ない", 136, 120, 10, n ? (K.blink() ? "y" : "o") : "g");
    else DS.sys("宝箱や道具が あるか 分かる", 136, 121, 9, "g");
    DS.sys("のび太・スネ夫・ジャイアンを さがして，鬼岩城の しずかを たすけよう", 10, 146, 9, "g");
    DS.sys("地図は「すすみ」タブ", 10, 159, 9, "g");
    DS.sys("ある部屋では マイクが 役に立つ", 10, 187, 9, "g");
    micBtn(V, "マイク", "2コンのマイクの かわり");
  }

  // ---- すすみ ----
  function drawMap(V, x0, y0, w, h) {
    var S = K.save, pos = S.w3pos, ids = Object.keys(pos);
    if (!ids.length) { DS.sys("歩いた部屋が ここに 地図になります", x0 + w / 2, y0 + h / 2 - 6, 10, "g", "center"); return; }
    var a = 99, b = -99, c = 99, d = -99;
    ids.forEach(function (k) { var p = pos[k]; a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); });
    var nx = b - a + 1, ny = d - c + 1, cw = Math.max(8, Math.min(26, Math.floor(w / nx))), ch = Math.max(7, Math.min(20, Math.floor(h / ny)));
    var ox = x0 + ((w - nx * cw) >> 1), oy = y0 + ((h - ny * ch) >> 1), cur = playing(V) && world(V) === 2 ? V.zdf : -1;
    ids.forEach(function (k) {
      var p = pos[k], x = ox + (p[0] - a) * cw, y = oy + (p[1] - c) * ch, me = +k === cur;
      DS.rect(x, y, cw - 1, ch - 1, me ? (K.blink() ? "y" : "o") : "#104870");
      if (p[2] & 1) DS.rect(x + cw - 1, y + (ch >> 1) - 1, 1, 2, "c");
      if (p[2] & 2) DS.rect(x + (cw >> 1) - 1, y + ch - 1, 2, 1, "c");
      if (cw >= 14) DS.sys(k, x + (cw >> 1), y + ((ch - 9) >> 1), 8, me ? "k" : "c", "center");
      if (S.radar && S.w3obj[k]) DS.rect(x + cw - 5, y + 1, 3, 3, "y");
    });
  }
  function drawProgress(V) {
    var S = K.save, w = playing(V) ? world(V) : -1;
    if (w === 2) {
      K.panel(2, 24, 316, VB - 26, "海底編の地図  歩いた部屋 " + count(S.w3pos));
      drawMap(V, 8, 42, 304, VB - 62);
      DS.sys("黄色＝いまいる部屋" + (S.radar ? "　黄色い点＝なにか あった部屋" : ""), 10, VB - 16, 9, "g");
      return;
    }
    K.panel(2, 24, 316, 62, "ワールド1 開拓編", w === 0 ? "y" : "w");
    for (var i = 0; i < 12; i++) {
      var x = 8 + (i % 6) * 51, y = 40 + ((i / 6) | 0) * 15, seen = S.w1seen[i], me = w === 0 && V.z29 === i;
      DS.frame(x, y, 49, 13, me ? "y" : seen ? "n" : "d", me ? "#303000" : "#000");
      DS.sys(seen || me ? W1SCENE[i] : "・・・", x + 24, y + 2, 8, me ? "y" : seen ? "w" : "d", "center");
    }
    DS.sys("武器 " + (S.w1own ? W1WPN[S.w1own] : "なし") + (S.clear[0] ? "　★クリア（のび太を たすけた）" : ""), 10, 72, 9, S.clear[0] ? "y" : "g");
    K.panel(2, 88, 316, 44, "ワールド2 魔境編", w === 1 ? "y" : "w");
    for (var j = 0; j < 3; j++) {
      var on = S.w2area > j || S.clear[1], cur = w === 1 && Math.min(2, V.za9) === j;
      DS.frame(120 + j * 64, 92, 60, 14, cur ? "y" : on ? "n" : "d", cur ? "#303000" : "#000");
      DS.sys("エリア" + (j + 1) + (S.clear[1] || S.w2area > j + 1 ? " ★" : ""), 150 + j * 64, 94, 9, cur ? "y" : on ? "w" : "d", "center");
    }
    DS.sys("ボスを たおした数 " + (S.clear[1] ? 3 : Math.max(0, S.w2area - 1)) + " / 3" + (S.clear[1] ? "　★クリア" : ""), 10, 114, 9, S.clear[1] ? "y" : "g");
    K.panel(2, 134, 316, VB - 136, "ワールド3 海底編  歩いた部屋 " + count(S.w3pos));
    drawMap(V, 8, 150, 304, VB - 156);
  }

  var HINTS = [
    { name: "ワールド1 開拓編", stage: 0, hints: [
      { t: "武器の強さ", h: "ショックガン→空気砲（2倍）→強力うちわ（3倍）の順に強い．連射ドリンクで 連射が1発ずつふえる（4発まで）．" },
      { t: "かくしアイテム スモールライト", h: "開拓編のどこかに かくれている．取ると，魔境編を スモールライトを持って 始められる．" },
      { t: "元気キャンディー", h: "エネルギーが全回復し，目盛りが1つふえる．次のワールドにも ひきつがれる．" },
      { t: "マイクを使うと…", h: "マイクに声を入れている間だけ さわれる かくれキャラがいる．マイク ボタンで代用できる．" }] },
    { name: "ワールド2 魔境編", stage: 1, hints: [
      { t: "ジャイアンリサイタル", h: "ジャイアンがいるときに マイクを使うと 画面の敵が全めつ（ボスにも効く）．1回だけ．" },
      { t: "ボスには ショックガン", h: "スモールライトは 画面に1発だけで，ボスは一撃にならない．ボス戦は 4連射のショックガンで．" },
      { t: "4回 当たると…", h: "4回 当たるごとに 道具か なかまを 1つ失う．ヒラリマントは 5回まで よけてくれる．" },
      { t: "かくし部屋の 通りぬけフープ", h: "魔境編の かくし部屋で取ると，海底編を フープを持って 始められる．" }] },
    { name: "ワールド3 海底編", stage: 2, hints: [
      { t: "ドラミのたすけ", h: "22番の部屋で マイクを1秒使うと，ドラミが 4つの道具を その部屋に集めてくれる．1回だけ．" },
      { t: "とりよせバッグ", h: "持っていると，ほかの道具や なかまを 2つまで いっしょに運べる．" },
      { t: "ドラゴンには お守り", h: "ドラゴンは お守りが無いと たおせない．" }] },
    { name: "うらわざ", stage: -9, hints: [
      { t: "ワールドをえらんで始める", h: "タイトルで セレクトを1回（魔境編）か2回（海底編）押し，2コンの A＋B を押したまま スタート．" }] }
  ];

  K.start({
    key: "doraemon_ds", stageWord: "ワールド",
    defaults: (function () {
      var d = { bank: 3, demo: 0, lives: 2, hp: 8, mx: 6, mic: 0, sl: 0, hoop: 0, z7b: 0, z7c: 0, z7d: 0, z7e: 0, z80: 0, z82: 0, z84: 0, z29: 0, za5: 0, za9: 0, zb9: 0, zba: 0, zdf: 0, z8c: 0, z8d: 0, zd0: 0 };
      for (var i = 0; i < 7; i++) { d["e" + i] = 0; d["h" + i] = 0; }
      for (var j = 0; j < 13; j++) { d["or" + j] = 0xFF; d["ot" + j] = 0; }
      return d;
    })(),
    stages: WORLDS.map(function (w, i) { return "ワールド" + (i + 1) + " " + w; }),
    stage: function (V) { return world(V) < 3 ? world(V) : -1; },
    playing: playing,
    lives: null,
    died: function (V, last) {
      if (off) { off = false; return false; }
      if (world(V) !== (last.bank & 3)) return false;
      // 残機が 1 減ったら 1 回．残機 0 でエネルギーが尽きたとき（ゲームオーバー）も 1 回
      return V.lives === last.lives - 1 || (V.lives === 0 && last.lives === 0 && V.hp === 0 && last.hp > 0);
    },
    head: function (V) {
      if (!playing(V)) return [[V.demo && world(V) < 3 ? "デモ画面" : "タイトル", "g"]];
      var w = world(V), h = [["W" + (w + 1) + " " + WORLDS[w], "y"], ["のこり " + V.lives, "w"]];
      h.push(w === 0 ? [W1SCENE[V.z29] || "", "c"] : w === 1 ? ["エリア " + (Math.min(2, V.za9) + 1), "c"] : ["部屋 " + V.zdf, "c"]);
      return h;
    },
    fresh: function () { return { w1own: 0, w1seen: {}, w2area: 0, w2stash: 0, w3pos: {}, w3obj: {}, clear: [0, 0], radar: 0, swaps: 0, mics: 0 }; },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        if (!playing(V)) {
          K.panel(2, 24, 316, 186, "ドラえもん");
          DS.sys("ゲームを はじめると，ワールドに合わせた画面に かわります", 160, 90, 10, "w", "center");
          DS.sys("W1 開拓編：武器の持ち替え", 160, 116, 10, "g", "center");
          DS.sys("W2 魔境編：スモールライトの出し入れ・なかま・ボスの体力", 160, 132, 10, "g", "center");
          DS.sys("W3 海底編：部屋の自動地図・おたからレーダー", 160, 148, 10, "g", "center");
          DS.sys("どのワールドでも「マイク」ボタンが 2コンのマイクの代わりになります", 160, 172, 9, "p", "center");
          return;
        }
        energy(V);
        [drawW1, drawW2, drawW3][world(V)](V);
      },
      tap: function (id, V) {
        if (id === "mic") mic(V);
        else if (id === "radar") { K.save.radar = K.save.radar ? 0 : 1; K.persist(); }
        else if (id.indexOf("w1:") === 0) setW1(+id.slice(3), V);
        else if (id.indexOf("w2:") === 0) setW2(id === "w2:1", V);
      }
    }, { name: "すすみ", draw: drawProgress }, K.hintTab("ヒント", HINTS)],
    update: function (V) {
      var S = K.save, w = world(V), dirty = false;
      if (!playing(V)) { off = true; prevWpn = -1; prevRoom = null; expect = null; return; }
      if (w === 0) {
        if (!S.w1seen[V.z29] && V.z29 < 12) { S.w1seen[V.z29] = 1; dirty = true; }
        // 武器：ゲームが 0 に戻したら（新しいゲーム）手持ちも 0．持ち替えで下げている間に拾ったら，本当の段階へ上げ直す
        if (expect !== null) { if (V.z7b === expect || --expectT <= 0) expect = null; }
        else if (V.z7b === 0) { if (S.w1own) { S.w1own = 0; dirty = true; } }
        else if (V.z7b <= 3) {
          if (V.z7b > S.w1own) { S.w1own = V.z7b; dirty = true; }
          else if (prevWpn > 0 && V.z7b === prevWpn + 1 && S.w1own < 3) { S.w1own++; dirty = true; DS.write(0x7B, S.w1own); expect = S.w1own; expectT = 12; }
          else if (prevWpn > 0 && V.z7b === prevWpn + 1 && V.z7b < S.w1own) { DS.write(0x7B, S.w1own); expect = S.w1own; expectT = 12; }
        }
        prevWpn = V.z7b;
      } else prevWpn = -1;
      if (w === 1) {
        if (S.clear[0] === 0 && S.lastW === 0) { S.clear[0] = 1; dirty = true; }
        var a = Math.min(2, V.za9) + 1; if (a > S.w2area) { S.w2area = a; dirty = true; }
        if (S.w2stash && (V.z7e === 3 || V.hp === 0)) { S.w2stash = 0; dirty = true; }
      } else if (S.w2stash) { S.w2stash = 0; dirty = true; }
      if (w === 2) {
        if (S.clear[1] === 0 && S.lastW === 1) { S.clear[1] = 1; dirty = true; }
        var r = V.zdf, pos = S.w3pos;
        if (!count(pos) && r === 0) { pos[0] = [0, 0, 0]; dirty = true; }
        if (prevRoom && prevRoom.r !== r && pos[prevRoom.r]) {
          var p = pos[prevRoom.r], dx = 0, dy = 0;
          if (prevRoom.x > 176 && V.z8c < 80) dx = 1; else if (prevRoom.x < 80 && V.z8c > 176) dx = -1;
          else if (prevRoom.y > 150 && V.z8d < 90) dy = 1; else if (prevRoom.y < 90 && V.z8d > 150) dy = -1;
          if (dx || dy) {
            if (!pos[r]) pos[r] = [p[0] + dx, p[1] + dy, 0];
            if (dx === 1) p[2] |= 1; else if (dx === -1) pos[r][2] |= 1; else if (dy === 1) p[2] |= 2; else pos[r][2] |= 2;
            dirty = true;
          }
        }
        prevRoom = { r: r, x: V.z8c, y: V.z8d };
        var n = here(V); if (n && !S.w3obj[r]) { S.w3obj[r] = 1; dirty = true; } else if (!n && S.w3obj[r]) { delete S.w3obj[r]; dirty = true; }
      } else prevRoom = null;
      if (S.lastW !== w) { S.lastW = w; dirty = true; }
      if (dirty) K.persist();
    },
    record: function (K) {
      var S = K.save;
      return [["持ち替えた回数", S.swaps], ["マイクを使った回数", S.mics], ["開拓編の場面", count(S.w1seen) + "/12"], ["海底編の部屋", count(S.w3pos)]];
    }
  });
})();
