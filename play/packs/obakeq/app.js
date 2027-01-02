/* オバケのQ太郎 ワンワンパニック 2画面目（土台は kit.js）．要は「おなかのへり具合」：POWER が 0 になるとやられる */
(function () {
  "use strict";
  var K = KIT, MAXP = 63, STAGES = [];
  for (var i = 1; i <= 12; i++) STAGES.push("ステージ " + i);
  function playing(V) { return V.mode === 0 && V.lives <= 9 && V.power <= MAXP; }
  function score(V) { return (V.sh * 256 + V.sl) * 10; }
  function d(x) { return x <= 9 ? x : 0; }
  function secs(V) { return (d(V.m1) * 10 + d(V.m0)) * 60 + d(V.s1) * 10 + d(V.s0); }
  function mmss(s) { return (s / 60 | 0) + ":" + ("0" + s % 60).slice(-2); }
  // おなかのへる速さ：POWER が 1 減るのに かかった時間（直近 4 回の平均）から，空になるまでの見こみを出す
  var lastP = -1, lastT = 0, gaps = [];
  function eta(V) { if (!gaps.length) return -1; var a = 0; gaps.forEach(function (g) { a += g; }); return Math.round(V.power * (a / gaps.length) / 1000); }
  K.start({
    key: "obakeq_ds", stageWord: "面",
    defaults: { mode: 128, lives: 0, stage: 0, power: 0, m1: 0, m0: 0, s1: 0, s0: 0, gau: 0, sl: 0, sh: 0 },
    stages: STAGES,
    stage: function (V) { return V.stage < 12 ? V.stage : 11; },
    playing: playing,
    lives: function (V) { return V.lives; },
    fresh: function () { return { hi: 0, hungry: 0, hit: 0 }; },
    onDeath: function (lastV, K) {
      if (lastV.power <= 1) { K.save.hungry++; K.say("おなかがへって 力つきた！", 60); } else { K.save.hit++; K.say("やられた！ おなかは " + lastV.power + " 残っていた", 60); }
      K.persist();
    },
    head: function (V) {
      if (!playing(V)) return [["オバケのQ太郎", "y"]];
      return [[STAGES[Math.min(V.stage, 11)], "c"], ["のこり " + V.lives, "w"], ["おなか " + V.power, V.power <= 12 ? "r" : "n"], ["時間 " + mmss(secs(V)), "y"]];
    },
    update: function (V, first, K) {
      if (!playing(V)) { lastP = -1; gaps = []; return; }
      var now = Date.now();
      if (lastP >= 0 && V.power === lastP - 1) { gaps.push(now - lastT); if (gaps.length > 4) gaps.shift(); lastT = now; }
      else if (V.power !== lastP) { lastT = now; if (V.power > lastP) gaps = gaps.slice(-2); }
      lastP = V.power;
      if (score(V) > K.save.hi) { K.save.hi = score(V); K.persist(); }
    },
    record: function (K) { return [["最高スコア", K.save.hi], ["おなかがへって", K.save.hungry + " 回"], ["敵にやられて", K.save.hit + " 回"]]; },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        var on = playing(V), p = on ? V.power : 0, low = on && p <= 12, e = on ? eta(V) : -1;
        K.panel(2, 24, 316, 66, "おなかのへり具合（POWER）");
        DS.bar(12, 44, 296, 16, p, MAXP, low ? (K.blink() ? "y" : "r") : p <= 30 ? "o" : "n");
        DS.sys(p + " / " + MAXP, 308, 29, 11, low ? "r" : "w", "right");
        if (on) DS.sys(low ? "はやく 食べ物を！" : p <= 30 ? "そろそろ 食べ物をさがそう" : "まだ だいじょうぶ", 12, 68, 11, low ? "r" : p <= 30 ? "o" : "g");
        DS.sys(e >= 0 ? "このままだと あと約 " + e + " 秒で空" : "", 308, 69, 10, low ? "r" : "w", "right");
        K.panel(2, 92, 104, 50, "のこり人数");
        K.hearts(10, 114, Math.min(V.lives, 5), Math.max(2, Math.min(V.lives, 5)), "r", 2);
        K.panel(108, 92, 104, 50, "残り時間");
        DS.sys(on ? mmss(secs(V)) : "―", 204, 110, 18, on && secs(V) < 60 ? "r" : "y", "right");
        K.panel(214, 92, 104, 50, "ガウ（ほえ声）");
        DS.sys(on ? V.gau + "" : "―", 310, 110, 18, "c", "right");
        K.panel(2, 144, 316, K.VB - 146, on ? STAGES[Math.min(V.stage, 11)] : "――");
        K.line("スコア", score(V), 10, 162, "w", 140); K.line("最高スコア", K.save.hi, 166, 162, "y", 144);
        K.line("ここでやられた回数", on ? K.save.deaths[Math.min(V.stage, 11)] || 0 : 0, 10, 178, "w", 140);
        K.line("おなか／敵", K.save.hungry + " ／ " + K.save.hit, 166, 178, "o", 144);
      }
    }]
  });
})();
