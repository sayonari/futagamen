/* 鉄腕アトム 2画面目（土台は kit.js）．このゲームに残機は無く，アトムのウラン（時間と共に減る）と博士のウラン（組み立て直しの元手）で決まる */
(function () {
  "use strict";
  var K = KIT, STAGES = [];
  for (var i = 1; i <= 10; i++) STAGES.push("ステージ " + i);
  function dg(x) { return x <= 9 ? x : 0; }
  function uran(V) { return dg(V.u3) * 1000 + dg(V.u2) * 100 + dg(V.u1) * 10 + dg(V.u0); }
  function hakase(V) { return dg(V.h3) * 1000 + dg(V.h2) * 100 + dg(V.h1) * 10 + dg(V.h0); }
  function playing(V) { return V.u3 <= 9 && V.u2 <= 9 && V.u1 <= 9 && V.u0 <= 9 && (uran(V) > 0 || hakase(V) > 0); }
  function stage(V) { return Math.max(0, Math.min(V.stage - 1, STAGES.length - 1)); }   // $5D は 1 始まり
  // ウランが 1 減るのにかかった実時間（直近 4 回の平均）から，時間切れまでの見こみを出す
  var lastU = -1, lastT = 0, gaps = [], lastH = -1;
  function eta(V) { if (!gaps.length) return -1; var a = 0; gaps.forEach(function (g) { a += g; }); return Math.round(uran(V) * (a / gaps.length) / 1000); }
  K.start({
    key: "atom_ds", stageWord: "面",
    defaults: { u0: 255, u1: 255, u2: 255, u3: 255, h0: 0, h1: 0, h2: 0, h3: 0, coin: 0, stage: 1 },
    stages: STAGES, stage: stage, playing: playing,
    lives: null,
    // 博士のウランが 100 以上減った＝アトムを組み立て直した＝やられた（敵・落下・時間切れ）
    died: function (V, last) { var h0 = hakase(last), h1 = hakase(V); return h1 <= h0 - 100; },
    fresh: function () { return { coinMax: 0, timeout: 0, hit: 0 }; },
    onDeath: function (lastV, K) {
      if (uran(lastV) <= 1) { K.save.timeout++; K.say("ウランが切れた！ 博士が組み立て直す", 60); } else { K.save.hit++; K.say("やられた！ ウランは " + uran(lastV) + " 残っていた", 60); }
      K.persist();
    },
    head: function (V) {
      if (!playing(V)) return [["鉄腕アトム", "y"]];
      return [[STAGES[stage(V)], "c"], ["ウラン " + uran(V), uran(V) <= 50 ? "r" : "n"], ["博士 " + hakase(V), "y"], ["コイン " + V.coin, "w"]];
    },
    update: function (V, first, K) {
      if (!playing(V)) { lastU = -1; gaps = []; return; }
      var u = uran(V), now = Date.now();
      if (lastU >= 0 && u === lastU - 1) { gaps.push(now - lastT); if (gaps.length > 4) gaps.shift(); lastT = now; }
      else if (u !== lastU) lastT = now;
      lastU = u;
      if (V.coin > K.save.coinMax && V.coin < 10000) { K.save.coinMax = V.coin; K.persist(); }
    },
    record: function (K) { return [["コインの最多", K.save.coinMax], ["ウラン切れで", K.save.timeout + " 回"], ["敵・落下で", K.save.hit + " 回"]]; },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        var on = playing(V), u = on ? uran(V) : 0, h = on ? hakase(V) : 0, low = on && u <= 50, e = on ? eta(V) : -1, again = Math.floor(h / 300);
        K.panel(2, 24, 316, 66, "アトムのウラン（エネルギー．時間でへる）");
        DS.bar(12, 44, 296, 16, u, 300, low ? (K.blink() ? "y" : "r") : u <= 120 ? "o" : "n");
        DS.sys(u + "", 308, 28, 12, low ? "r" : "w", "right");
        if (on) DS.sys(low ? "もうすぐ ウラン切れ！" : u <= 120 ? "ウランが へってきた" : "まだ だいじょうぶ", 12, 68, 11, low ? "r" : u <= 120 ? "o" : "g");
        DS.sys(e >= 0 ? "このままだと あと約 " + e + " 秒で切れる" : "", 308, 69, 10, low ? "r" : "w", "right");
        K.panel(2, 92, 156, 56, "博士のウラン");
        DS.sys(on ? h + "" : "―", 150, 106, 18, h < 300 ? "r" : "y", "right");
        DS.sys(on ? (again > 0 ? "あと " + again + " 回 組み立て直せる" : "次にやられると おわり") : "", 10, 131, 10, again > 0 ? "w" : "r");
        K.panel(162, 92, 156, 56, "コイン（スタートで見られる）");
        DS.sys(on ? V.coin + "" : "―", 310, 106, 18, "c", "right");
        DS.sys("コインの最多 " + K.save.coinMax, 170, 131, 10, "g");
        K.panel(2, 150, 316, K.VB - 152, on ? STAGES[stage(V)] : "――");
        K.line("ここでやられた回数", on ? K.save.deaths[stage(V)] || 0 : 0, 10, 168, "w", 140);
        K.line("ウラン切れ／敵・落下", K.save.timeout + " ／ " + K.save.hit, 166, 168, "o", 144);
        DS.sys("やられると 博士のウランを 300 使って組み立て直す", 10, 186, 9, "g");
      }
    }]
  });
})();
