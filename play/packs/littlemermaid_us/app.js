/* リトル・マーメイド 人魚姫 2画面目（土台は kit.js） */
(function () {
  "use strict";
  var K = KIT;
  // ステージの題はゲームの表示のまま（6 つめは題の表示が無い最後のたたかい）
  var STAGES = ["1 さんごのうみ", "2 ちんぼつせん", "3 こおりのうみ", "4 かいていかざん", "5 アースラのしろ", "さいごの たたかい"];
  // 泡がとどく距離（アリエルの前から泡の先まで．射程 0〜3 段階を実測．1 段階で 24 ドットのびる）
  var REACH = [57, 81, 105, 129], BODY = 24;
  var ITEMS = [["フォーク", "fork", "#b8f818", 0], ["パイプ", "pipe", "#f878f8", 4], ["赤いしんじゅ", "rp", "#d800cc", 8], ["緑のしんじゅ", "gp", "#58d854", 12]];
  function clamp(v, m) { return v > m ? m : v; }
  function score(V) { var s = 0; for (var i = 0; i < 7; i++) s = s * 10 + (V["s" + i] < 10 ? V["s" + i] : 0); return s; }
  function lives(V) { return V.lives === 255 ? -1 : V.lives; }
  // $9C：プレイ中 16（処理の途中で 13〜15 に見えることがある），ポーズ 24．ゲームオーバー画面（残機 255・$10＝1）も数えるために含める
  function playing(V) { return (V.sub >= 13 && V.sub <= 16) || V.sub === 0x18 || (V.lives === 255 && V.mode === 1); }
  function paused(V) { return V.sub === 0x18; }
  function pts(V, o) { var s = 0; for (var i = 0; i < 4; i++) s = s * 10 + (V["p" + (o + i)] < 10 ? V["p" + (o + i)] : 0); return s; }
  function pearl(x, y, c, on) {
    var g = DS.g; g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fillStyle = on ? c : "#202028"; g.fill();
    g.lineWidth = 1; g.strokeStyle = on ? "#fff" : "#505060"; g.stroke();
    if (on) DS.rect(x - 4, y - 4, 2, 2, "#fff");
  }
  function ariel(x, y) {   // 小さな目印（絵はゲームから取っていない）
    DS.rect(x, y + 2, 9, 9, "#d800cc"); DS.rect(x + 8, y + 4, 6, 6, "#fcd8a8"); DS.rect(x + 6, y + 10, 10, 5, "#fcd8a8");
    DS.rect(x + 4, y + 14, 14, 5, "#58d854"); DS.rect(x, y + 18, 8, 4, "#58d854");
  }
  function drawStatus(V) {
    var hp = clamp(V.hp, 8), mx = clamp(Math.max(V.hpmax, hp), 8) || 5, low = hp <= 1 && playing(V);
    K.panel(2, 24, 316, 34, "ハート");
    K.hearts(62, 31, hp, mx, low && K.blink() ? "y" : "p", 3);
    if (low) DS.sys("あと1回で やられる！", 312, 36, 10, "r", "right");
    K.panel(2, 60, 316, 152, "あわの ちから");
    var pw = clamp(V.pow, 3), rg = clamp(V.rng, 3), i;
    DS.sys("いりょく", 90, 66, 11, "w"); DS.sys("POWER", 140, 68, 9, "g");
    for (i = 0; i < 3; i++) pearl(200 + i * 22, 72, "#d800cc", i < pw);
    DS.sys(pw + " / 3", 306, 66, 11, pw ? "w" : "g", "right");
    DS.sys("とどく きょり", 66, 86, 11, "w"); DS.sys("RANGE", 140, 88, 9, "g");
    for (i = 0; i < 3; i++) pearl(200 + i * 22, 92, "#58d854", i < rg);
    DS.sys(rg + " / 3", 306, 86, 11, rg ? "w" : "g", "right");
    // とどく距離の図（ゲーム画面と同じ縮尺：1 ドット＝1 ドット）
    var x0 = 70, y0 = 106;
    DS.rect(10, y0, 300, 40, "#0c2c8c"); ariel(x0 - BODY + 4, y0 + 9);
    for (i = 0; i < 4; i++) {
      var x = x0 + REACH[i];
      DS.rect(x, y0 + 4, 1, 32, i === rg ? "y" : "#5878c8");
      DS.sys(String(i), x + 3, y0 + 28, 8, i === rg ? "y" : "#88a8f8");
    }
    for (var d = 6; d < REACH[rg] - 16; d += 8) DS.rect(x0 + d, y0 + 19, 4, 2, "#b8f8d8");
    var bx = x0 + REACH[rg] - 8, g = DS.g; g.beginPath(); g.arc(bx, y0 + 20, 8, 0, 6.3); g.fillStyle = "#b8f8d8"; g.fill();
    g.beginPath(); g.arc(bx, y0 + 20, 5, 0, 6.3); g.fillStyle = "#58d854"; g.fill();
    DS.sys("ゲームと同じ大きさ", 306, y0 + 3, 8, "#88a8f8", "right");
    DS.sys("いま 前へ " + REACH[rg] + " ドットとどく（ゲーム画面の よこはばの " + Math.round(REACH[rg] * 100 / 256) + "%）", 12, 151, 10, "w");
    DS.sys(rg < 3 ? "とどく きょりが 1 つ ふえると " + REACH[rg + 1] + " ドットに のびる" : "とどく きょりは さいだい！", 12, 166, 10, rg < 3 ? "n" : "y");
    var n = pw + rg;
    if (n > 0) DS.sys("やられると しんじゅ " + n + " こぶんが ぜんぶ 0 に もどる", 12, 186, 10, K.blink(3) ? "r" : "o");
    else DS.sys("しんじゅの ちからは やられると 0 に もどります", 12, 186, 10, "g");
  }
  function drawItems(V) {
    K.panel(2, 24, 316, 124, "このステージで あつめた たからもの");
    var total = 0, cnt = 0;
    ITEMS.forEach(function (it, i) {
      var y = 46 + i * 24, n = V[it[1]], p = pts(V, it[3]); total += p; cnt += n;
      DS.rect(14, y + 1, 12, 12, it[2]); DS.rect(16, y + 3, 3, 3, "#fff");
      DS.sys(it[0], 34, y, 12, n ? "w" : "g");
      DS.sys("× " + n, 170, y, 12, n ? "y" : "g", "right");
      DS.sys(p + " 点", 300, y, 12, p ? "w" : "g", "right");
    });
    K.panel(2, 150, 316, 62, "ステージクリアの しゅうけい（よそう）");
    DS.sys("たからものの 点の ごうけい", 14, 170, 11, "w"); DS.sys(total + " 点", 304, 170, 12, "y", "right");
    DS.sys(cnt ? "クリアすると しゅうけい画面で 得点に 足されます" : "たからものを とると ここに かぞえられます", 14, 190, 10, "g");
  }
  K.start({
    key: "littlemermaid_ds", stageWord: "ステージ",
    defaults: { mode: 0, sub: 0x10, stage: 0, lives: 2, hp: 3, hpmax: 5, pow: 0, rng: 0, fork: 0, pipe: 0, rp: 0, gp: 0,
      s0: 0, s1: 0, s2: 0, s3: 0, s4: 0, s5: 0, s6: 0, p0: 0, p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0, p8: 0, p9: 0, p10: 0, p11: 0, p12: 0, p13: 0, p14: 0, p15: 0 },
    stages: STAGES,
    stage: function (V) { return V.stage; },
    playing: playing,
    lives: lives,
    fresh: function () { return { best: 0, maxPearl: 0 }; },
    head: function (V) {
      var s = K.stage(), a = [[s >= 0 ? STAGES[s] : "―", "c"], ["のこり " + Math.max(0, lives(V)), "w"], ["得点 " + score(V), "y"]];
      if (paused(V)) a.push(["ポーズ", "o"]);
      return a;
    },
    update: function (V, first, K) {
      if (!playing(V)) return;
      var sc = score(V), n = clamp(V.pow, 3) + clamp(V.rng, 3), ch = false;
      if (sc > K.save.best) { K.save.best = sc; ch = true; }
      if (n > K.save.maxPearl) { K.save.maxPearl = n; ch = true; }
      if (ch) K.persist();
    },
    onDeath: function (Vold, K) { var n = clamp(Vold.pow, 3) + clamp(Vold.rng, 3); if (n) K.say("しんじゅ " + n + " こぶんの ちからを うしなった…", 60); },
    tabs: [{ name: "じょうたい", draw: drawStatus }, { name: "たからもの", draw: drawItems }],
    record: function (K) { return [["さいこう得点", K.save.best], ["しんじゅ さいだい", K.save.maxPearl + " / 6"]]; }
  });
})();
