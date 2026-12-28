/* 新人類 THE NEW TYPE 2画面目（土台は kit.js）．1 発でやられるゲームなので，要は「1 人でどれだけ長く生きのびたか」 */
(function () {
  "use strict";
  var K = KIT, STAGES = [];
  for (var i = 1; i <= 8; i++) STAGES.push("ステージ " + i);
  function d(x) { return x <= 9 ? x : 0; }
  function score(V) { return ((((d(V.s5) * 10 + d(V.s4)) * 10 + d(V.s3)) * 10 + d(V.s2)) * 10 + d(V.s1)) * 10 + d(V.s0); }
  // 残り 0 でやられると $7D は 255 になる（ゲームオーバー）．その 1 回も数えるため，255 を「-1 人」として扱う
  function playing(V) { return (V.lives <= 9 || V.lives === 255) && V.world >= 1 && V.world <= 99; }
  function inGame(V) { return playing(V) && V.lives <= 9; }
  function stage(V) { return Math.max(0, Math.min(V.world - 1, STAGES.length - 1)); }
  function name(V) { return "ステージ " + V.world + " - " + V.area; }
  // 生きている時間：実時間で計る．?dt=ミリ秒 を付けると値が届くたびにその分だけ進む仮の時計（確認用）
  var DT = +(DS.q.get("dt") || 0), fake = 0, t0 = 0, sc0 = 0;
  function now() { return DT ? fake : Date.now(); }
  function alive() { return t0 ? Math.round((now() - t0) / 1000) : 0; }
  function mmss(s) { return (s / 60 | 0) + ":" + ("0" + s % 60).slice(-2); }
  K.start({
    key: "shinjinrui_ds", stageWord: "面",
    defaults: { lives: 255, world: 0, area: 0, s5: 0, s4: 0, s3: 0, s2: 0, s1: 0, s0: 0 },
    stages: STAGES, stage: stage, playing: playing,
    lives: function (V) { return V.lives === 255 ? -1 : V.lives; },
    fresh: function () { return { hi: 0, longest: 0, lastLife: 0, lifeN: 0, lifeSum: 0, bestGain: 0 }; },
    onDeath: function (lastV, K) {
      var s = alive(), gain = Math.max(0, score(lastV) - sc0);
      K.save.lastLife = s; K.save.lifeN++; K.save.lifeSum += s;
      if (gain > K.save.bestGain) K.save.bestGain = gain;
      if (s > K.save.longest) { K.save.longest = s; K.say("やられた！ " + mmss(s) + " 生きのびた（最長記録）", 70); } else K.say("やられた！ " + mmss(s) + " 生きのびた", 70);
      K.persist(); t0 = now(); sc0 = score(lastV);
    },
    head: function (V) {
      if (!inGame(V)) return [[playing(V) ? "新人類　ゲームオーバー" : "新人類", "y"]];
      return [[name(V), "c"], ["のこり " + V.lives, V.lives === 0 ? "r" : "w"], ["スコア " + score(V), "y"]];
    },
    update: function (V, first, K) {
      fake += DT;
      if (!inGame(V)) { t0 = 0; return; }
      if (!t0) { t0 = now(); sc0 = score(V); }
      if (score(V) > K.save.hi) { K.save.hi = score(V); K.persist(); }
    },
    record: function (K) {
      return [["最高スコア", K.save.hi], ["1 人の最長", mmss(K.save.longest)], ["1 人の平均", K.save.lifeN ? mmss(Math.round(K.save.lifeSum / K.save.lifeN)) : "―"], ["1 人でかせいだ最高", K.save.bestGain + " 点"]];
    },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        var on = inGame(V), s = on ? alive() : 0, best = K.save.longest;
        K.panel(2, 24, 316, 70, "いまの 1 人の生存時間");
        DS.sys(on ? mmss(s) : "―", 100, 44, 26, on && best && s > best ? "y" : "w", "right");
        DS.bar(112, 50, 196, 14, s, Math.max(best, 30), on && best && s > best ? "y" : "n");
        DS.sys("最長 " + mmss(best) + "　前回 " + mmss(K.save.lastLife), 308, 30, 10, "g", "right");
        DS.sys(on ? (best && s > best ? "最長記録を こうしん中！" : best ? "最長まで あと " + mmss(best - s) : "やられると ここに記録が残ります") : "", 112, 72, 11, on && best && s > best ? (K.blink() ? "y" : "o") : "g");
        K.panel(2, 96, 104, 50, "のこり人数");
        K.hearts(10, 118, Math.min(on ? V.lives : 0, 5), Math.max(2, Math.min(on ? V.lives : 0, 5)), "r", 2);
        K.panel(108, 96, 104, 50, "面");
        DS.sys(on ? V.world + " - " + V.area : "―", 204, 114, 18, "c", "right");
        K.panel(214, 96, 104, 50, "この 1 人のスコア");
        DS.sys(on ? Math.max(0, score(V) - sc0) + "" : "―", 310, 114, 18, "y", "right");
        K.panel(2, 148, 316, K.VB - 150, on ? name(V) : "――");
        K.line("スコア", score(V), 10, 166, "w", 140); K.line("最高スコア", K.save.hi, 166, 166, "y", 144);
        K.line("この面でやられた回数", on ? K.save.deaths[stage(V)] || 0 : 0, 10, 182, "w", 140);
        K.line("1 人の平均", K.save.lifeN ? mmss(Math.round(K.save.lifeSum / K.save.lifeN)) : "―", 166, 182, "o", 144);
      }
    }]
  });
})();
