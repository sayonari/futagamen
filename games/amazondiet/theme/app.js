/* みんなでまもって騎士 アマゾンのダイエット大作戦 2画面目（土台は kit.js）．WATER が空になるとゲームオーバー */
(function () {
  "use strict";
  var K = KIT, STAGES = [], FULL = 200;
  for (var i = 1; i <= 10; i++) STAGES.push("STAGE " + ("0" + i).slice(-2));
  function run(V) { return V.scene === 3; }                         // 走っている最中
  function playing(V) { return V.scene === 3 || V.scene === 14; }   // 14＝ゲームオーバーの画面
  function stage(V) { return Math.max(0, Math.min(V.stage - 1, STAGES.length - 1)); }
  var over = false, lastW = -1, lastT = 0, rate = [], food = 0, drink = 0, DT = +(DS.q.get("dt") || 0), fake = 0;
  function now() { return DT ? fake : Date.now(); }
  // 水が少しずつ減る速さ（直近の平均）から，空になるまでの見こみを出す
  function eta(V) { if (rate.length < 3) return -1; var a = 0; rate.forEach(function (g) { a += g; }); a /= rate.length; return a > 0 ? Math.round(V.water / a) : -1; }
  K.start({
    key: "amazondiet_ds", stageWord: "ステージ",
    defaults: { scene: 0, water: 0, drops: 0, stage: 1, hit: 0 },
    stages: STAGES, stage: stage, playing: playing,
    lives: null,
    died: function (V, last) { return V.scene === 14 && last.scene === 3; },
    fresh: function () { return { food: 0, drink: 0, games: 0, bestFood: -1 }; },
    onDeath: function (lastV, K) {
      K.save.games++; if (K.save.bestFood < 0 || food < K.save.bestFood) K.save.bestFood = food;
      over = true; K.persist(); K.say("WATER が空になった！（" + STAGES[stage(lastV)] + "）", 70);
    },
    head: function (V) {
      if (!run(V)) return [[V.scene === 14 ? "ゲームオーバー" : "アマゾンのダイエット大作戦", "y"]];
      return [[STAGES[stage(V)], "c"], ["WATER " + V.drops, V.drops <= 3 ? "r" : "n"], ["食べた " + food, "o"], ["飲んだ " + drink, "c"]];
    },
    update: function (V, first, K) {
      fake += DT;
      if (!run(V)) { lastW = -1; rate = []; if (V.scene === 0) over = true; return; }
      if (over) { food = 0; drink = 0; over = false; }       // 新しいゲームが始まった
      var t = now(), w = V.water;
      if (lastW >= 0 && t > lastT) {
        var dw = lastW - w;
        if (dw >= 16) { food++; K.save.food++; K.persist(); K.say("食べ物を食べてしまった！ WATER −" + dw, 40); }
        else if (dw <= -16) { drink++; K.save.drink++; K.persist(); K.say("水を飲んだ！ WATER ＋" + (-dw), 40); }
        else if (dw >= 0) { rate.push(dw * 1000 / (t - lastT)); if (rate.length > 30) rate.shift(); }
      }
      lastW = w; lastT = t;
    },
    record: function (K) { return [["ゲームオーバー", K.save.games + " 回"], ["食べてしまった数", K.save.food], ["飲んだ水の数", K.save.drink], ["食べた数の最少", K.save.bestFood < 0 ? "―" : K.save.bestFood]]; },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        var on = run(V), w = on ? V.water : 0, low = on && V.drops <= 3, e = on ? eta(V) : -1;
        K.panel(2, 24, 316, 70, "WATER（空になるとゲームオーバー）");
        DS.bar(12, 44, 296, 16, w, Math.max(FULL, w), low ? (K.blink() ? "y" : "r") : V.drops <= 6 ? "o" : "c");
        DS.sys(on ? "しずく " + V.drops + " こ（" + w + "）" : "―", 308, 29, 11, low ? "r" : "w", "right");
        if (on) DS.sys(low ? "はやく 水を！" : V.drops <= 6 ? "水が へってきた" : "まだ だいじょうぶ", 12, 68, 11, low ? "r" : V.drops <= 6 ? "o" : "g");
        DS.sys(e >= 0 ? "このままだと あと約 " + e + " 秒で空" : "", 308, 69, 10, low ? "r" : "w", "right");
        K.panel(2, 96, 104, 52, "食べてしまった");
        DS.sys(on ? food + "" : "―", 98, 114, 18, "o", "right");
        K.panel(108, 96, 104, 52, "水を飲んだ");
        DS.sys(on ? drink + "" : "―", 204, 114, 18, "c", "right");
        K.panel(214, 96, 104, 52, "ふとり具合");
        DS.sys(on ? V.hit + "" : "―", 310, 114, 18, V.hit >= 9 ? "r" : "y", "right");
        K.panel(2, 150, 316, K.VB - 152, on ? STAGES[stage(V)] : "――");
        K.line("ここでのゲームオーバー", on ? K.save.deaths[stage(V)] || 0 : 0, 10, 168, "w", 140);
        K.line("いちばん先", STAGES[Math.min(K.save.reached, 9)], 166, 168, "y", 144);
        DS.sys("赤い食べ物で水がへる（ふとるほど多くへる）．青い水で回復", 10, 186, 9, "g");
      }
    }]
  });
})();
