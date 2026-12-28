/* 忍者くん（魔城の冒険／阿修羅ノ章 共通の作り） 2画面目（土台は kit.js）．ゲームごとの違いは NK_CFG に書く */
window.NK_CFG = {
  key: "ninjakun1_ds", title: "忍者くん 魔城の冒険", maxTime: 120, enemies: 8,
  defaults: { mode: 64, lives: 0, scene: 0, time: 0, kill: 0, sl: 0, sh: 0 },
  stages: (function () { var a = []; for (var i = 1; i <= 16; i++) a.push("シーン " + i + (i === 16 ? "〜" : "")); return a; })(),
  playing: function (V) { return V.mode === 0 && V.lives <= 9; },
  stage: function (V) { return Math.min(V.scene, 15); },
  stageName: function (V) { return "シーン " + (V.scene + 1); },
  time: function (V) { return V.time; },
  score: function (V) { return (V.sh * 256 + V.sl) * 10; },
  extra: function (V) { return { title: "敵（この面）", big: Math.max(0, 8 - V.kill), unit: "のこり", sub: "倒した数 " + Math.min(V.kill, 8) + " / 8", cells: [Math.min(V.kill, 8), 8] }; }
};
(function () {
  "use strict";
  var K = KIT, C = window.NK_CFG, lastT = 0;
  K.start({
    key: C.key, stageWord: "面",
    defaults: C.defaults, stages: C.stages, stage: C.stage, playing: C.playing,
    lives: function (V) { return V.lives; },
    fresh: function () { return { hi: 0, tout: 0, hit: 0, far: 0 }; },
    onDeath: function (lastV, K) {
      // 工夫：やられた理由の内訳．やられる直前の残り時間が 0〜1 なら「時間切れ」，それ以外は「敵・わな」
      if (C.time(lastV) <= 1) { K.save.tout++; K.say("時間切れ！", 60); } else { K.save.hit++; K.say("やられた！ 残り時間 " + C.time(lastV), 60); }
      K.persist();
    },
    head: function (V) {
      if (!C.playing(V)) return [[C.title, "y"]];
      var t = C.time(V);
      return [[C.stageName(V), "c"], ["のこり " + V.lives, V.lives === 0 ? "r" : "w"], ["時間 " + t, t <= 20 ? "r" : "y"], [C.score(V) + "", "w"]];
    },
    update: function (V, first, K) {
      if (!C.playing(V)) return;
      var d = false, s = C.score(V), f = C.stage(V) + 1;
      if (s > K.save.hi && s < 10000000) { K.save.hi = s; d = true; }
      if (f > K.save.far) { K.save.far = f; d = true; }
      if (d) K.persist();
    },
    record: function (K) { return [["最高スコア", K.save.hi], ["時間切れ", K.save.tout + " 回"], ["敵・わな", K.save.hit + " 回"]]; },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        var on = C.playing(V), t = on ? C.time(V) : 0, low = on && t <= 20, e = C.extra(V);
        K.panel(2, 24, 316, 58, "残り時間");
        DS.sys(t + "", 74, 40, 26, low ? (K.blink() ? "y" : "r") : "w", "right");
        DS.bar(84, 50, 224, 14, Math.min(t, C.maxTime), C.maxTime, low ? "r" : "n");
        if (low) DS.sys("いそげ！", 308, 30, 11, "r", "right");
        K.panel(2, 84, 156, 62, e.title);
        DS.sys(e.big + "", 60, 100, 24, "y", "right"); DS.sys(e.unit, 64, 114, 10, "g"); DS.sys(e.sub, 150, 90, 9, "g", "right");
        if (e.cells) K.cells(12, 130, e.cells[0], e.cells[1], "o", 17, 9);
        K.panel(162, 84, 156, 62, "のこり人数");
        K.hearts(172, 108, Math.min(V.lives, 6), Math.max(2, Math.min(V.lives, 6)), "r", 2);
        K.panel(2, 148, 316, K.VB - 150, "いまの面　" + (on ? C.stageName(V) : "――"));
        K.line("スコア", C.score(V), 10, 166, "w", 140); K.line("最高スコア", K.save.hi, 166, 166, "y", 144);
        K.line("ここでやられた回数", on ? K.save.deaths[C.stage(V)] || 0 : 0, 10, 182, "w", 140);
        K.line("時間切れ／敵", K.save.tout + " ／ " + K.save.hit, 166, 182, "o", 144);
      }
    }]
  });
})();
