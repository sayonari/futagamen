/* TROLL BURNER（デモ）2画面目（土台は kit.js）．MOXY（体力）が 0 になるとタイトルへ戻る */
(function () {
  "use strict";
  var K = KIT, MAXM = 6, LIM = 12, T0 = 200;      // 開始時の MOXY は 6（画面のゲージ 12 目もりが満タン＝1 につき 2 目もり）
  function d(x) { return x <= 9 ? x : 0; }
  function time(V) { return d(V.t2) * 100 + d(V.t1) * 10 + d(V.t0); }
  function tstr(t) { return (t / 100 | 0) + ":" + ("0" + t % 100).slice(-2); }       // ゲームの表示と同じ形（2:00 から 1:99，1:98 … と減る）
  function alive(V) { return V.on === 1 && V.moxy >= 1 && V.moxy <= LIM; }
  function pace(V) { var el = T0 - time(V); return el >= 5 ? Math.round(V.trolls * T0 / el) : -1; }
  var best = 0;
  K.start({
    key: "trollburner_ds", stageWord: "面",
    defaults: { moxy: 0, t0: 0, t1: 0, t2: 2, trolls: 0, on: 0 },
    stages: ["デモ（1 面だけ）"],
    stage: function () { return 0; },
    playing: function () { return true; },
    lives: null,
    // MOXY が 3 以下まで減っていて，次に見たらプレイ中でなくなっていた＝やられた（0 になった瞬間は値に出ないことがある）
    died: function (V, last) { return alive(last) && !alive(V) && last.moxy <= 3; },
    fresh: function () { return { most: 0, runs: 0, total: 0, lowT: T0, lastN: 0, lastT: T0 }; },
    onDeath: function (lastV, K) {
      K.save.runs++; K.save.lastN = lastV.trolls; K.save.lastT = time(lastV);
      K.say("MOXY が尽きた！ だまらせたトロル " + lastV.trolls + " 体（残り時間 " + tstr(time(lastV)) + "）", 80); K.persist();
    },
    head: function (V) {
      if (!alive(V)) return [["TROLL BURNER", "n"]];
      return [["MOXY " + V.moxy, V.moxy <= 2 ? "r" : "p"], ["時間 " + tstr(time(V)), "w"], ["トロル " + V.trolls, "y"]];
    },
    update: function (V, first, K) {
      if (!alive(V)) { best = 0; return; }
      if (V.trolls > best && V.trolls < 250) { K.save.total += V.trolls - best; best = V.trolls; if (best > K.save.most) K.save.most = best; K.persist(); }
      if (time(V) < K.save.lowT && time(V) > 0) { K.save.lowT = time(V); K.persist(); }
    },
    record: function (K) {
      return [["1 回でだまらせた最多", K.save.most + " 体"], ["だまらせた合計", K.save.total + " 体"], ["前回", K.save.runs ? K.save.lastN + " 体（残り " + tstr(K.save.lastT) + "）" : "―"], ["いちばん長く生きた", "残り " + tstr(K.save.lowT) + " まで"]];
    },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        var on = alive(V), m = on ? V.moxy : 0, low = on && m <= 2, t = on ? time(V) : 0, p = on ? pace(V) : -1;
        K.panel(2, 24, 316, 62, "MOXY（体力．0 でおしまい）");
        K.cells(12, 44, m, Math.max(MAXM, m), low ? (K.blink() ? "y" : "r") : "p", m > MAXM ? 24 : 48, 16);
        DS.sys(on ? m + " / " + Math.max(MAXM, m) : "―", 308, 29, 11, low ? "r" : "w", "right");
        if (on) DS.sys(low ? "あぶない！ トロルから はなれよう" : "トロルに ふれ続けると どんどん へる", 12, 66, 10, low ? "r" : "g");
        K.panel(2, 88, 104, 56, "残り時間");
        DS.sys(on ? tstr(t) : "―", 98, 106, 20, on && t <= 30 ? "r" : "w", "right");
        K.panel(108, 88, 104, 56, "TROLLS SILENCED");
        DS.sys(on ? V.trolls + "" : "―", 204, 106, 20, "y", "right");
        K.panel(214, 88, 104, 56, "このペースだと");
        DS.sys(p >= 0 ? "約 " + p + " 体" : "―", 310, 108, 16, p > K.save.most ? "n" : "c", "right");
        DS.sys("時間いっぱいまでの見こみ", 310, 130, 8, "g", "right");
        K.panel(2, 146, 316, K.VB - 148, "きろく");
        K.line("1 回でだまらせた最多", K.save.most + " 体", 10, 164, "y", 140); K.line("やられた回数", K.save.deaths[0] || 0, 166, 164, "w", 144);
        K.line("前回", K.save.runs ? K.save.lastN + " 体" : "―", 10, 180, "w", 140); K.line("だまらせた合計", K.save.total + " 体", 166, 180, "o", 144);
      }
    }]
  });
})();
