/* まじかる☆タルるートくん2 まほうだいぼうけん 2画面目（土台は kit.js） */
(function () {
  "use strict";
  var K = KIT, NCH = 8, NST = 8, STAGES = [], WHO = ["ほんまる", "タルるート", "ミモラ"], WC = ["c", "y", "p"];
  for (var c = 1; c <= NCH; c++) for (var s = 1; s <= NST; s++) STAGES.push(c + "-" + s);
  function act(V) { return V.mode === 0x0B; }
  function tako(V) { return V.tk0 + V.tk1 * 256; }
  function score(V) { return V.s0 + V.s1 * 256 + V.s2 * 65536; }
  function chap(V) { return V.chap < NCH ? V.chap : 0; }
  function stageNo(V) { return V.stage >= 1 && V.stage <= NST ? V.stage : 0; }
  function sidx(V) { var s = stageNo(V); return s ? chap(V) * NST + s - 1 : -1; }
  function who(V) { return V.who < 3 ? V.who : 0; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  K.start({
    key: "taruruuto2_ds", stageWord: "ステージ",
    defaults: { mode: 0, chap: 0, stage: 1, lives: 0, tk0: 0, tk1: 0, s0: 0, s1: 0, s2: 0, sec: 0, min: 0, who: 0 },
    stages: STAGES,
    fresh: function () { return { lost: 0, lostMax: 0, peak: 0, by: [0, 0, 0], lastLost: 0 }; },
    stage: sidx,
    playing: function (V) { return V.mode === 0x06 || V.mode === 0x0B || V.mode === 0x14 || V.mode === 0x15; },
    lives: function (V) { return V.lives; },
    onDeath: function (Vb) {
      // やられると たこやき が半分になる．直前の数から失った数を計算して記録する
      var b = tako(Vb), lost = b - Math.floor(b / 2);
      K.save.lost += lost; K.save.lastLost = lost; if (lost > K.save.lostMax) K.save.lostMax = lost;
      K.save.by[who(Vb)]++; K.persist();
      K.say("たこやき " + lost + " こ を落とした…", 60);
    },
    head: function (V) {
      return [[(chap(V) + 1) + "-" + (stageNo(V) || "?"), "y"], ["のこり " + V.lives, "w"], ["たこやき " + tako(V), "o"], [act(V) ? WHO[who(V)] : "", WC[who(V)]]];
    },
    update: function (V) { var t = tako(V); if (K.playing() && t > K.save.peak) { K.save.peak = t; K.persist(); } },
    recordIdx: function () { var o = [], c = chap(DS.V); for (var i = 0; i < NST; i++) o.push(c * NST + i); return o; },
    recordTitle: function () { return "第" + (chap(DS.V) + 1) + "話"; },
    record: function () {
      return [["落とした たこやき", K.save.lost + " こ"], ["キャラ別", "ほ" + K.save.by[0] + " タ" + K.save.by[1] + " ミ" + K.save.by[2]], ["たこやき最高", K.save.peak + " こ"]];
    },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        var a = act(V), low = a && V.min === 0 && V.sec <= 30, t = tako(V), lose = t - Math.floor(t / 2);
        K.panel(2, 24, 156, 76, "いまの面");
        DS.sys("第" + (chap(V) + 1) + "話  ステージ " + (stageNo(V) || "?"), 80, 44, 13, "y", "center");
        DS.sys(a ? "アクション中" : V.mode === 0x06 ? "マップ" : V.mode === 0x14 ? "キャラえらび" : V.mode === 0x15 ? "たまちゃんから ひとこと" : "タイトル", 80, 64, 10, "g", "center");
        if (a) DS.sys("つかっているのは " + WHO[who(V)], 80, 80, 10, WC[who(V)], "center");
        K.panel(162, 24, 156, 76, "のこり時間");
        DS.sys(V.min + ":" + pad2(V.sec), 240, 40, 28, low && K.blink() ? "r" : a ? "w" : "g", "center");
        K.line("とくてん", score(V), 172, 82, "w", 136);
        K.panel(2, 102, 316, 40, "のこり人数");
        K.cells(60, 118, Math.min(V.lives, 12), 12, "c", 14, 14); DS.sys("" + V.lives, 250, 117, 14, V.lives <= 1 && K.blink() ? "r" : "w");
        K.panel(2, 144, 316, 68, "たこやき見張り");
        DS.sys("いま " + t + " こ", 12, 164, 14, "o");
        DS.bar(110, 166, 196, 10, Math.floor(t / 2), Math.max(t, 1), "o");
        DS.sys("やられると " + lose + " こ 落として " + Math.floor(t / 2) + " こ に", 12, 184, 11, lose >= 10 ? (K.blink(3) ? "r" : "y") : "w");
        DS.sys("これまでに落とした数  " + K.save.lost + " こ（1回で最高 " + K.save.lostMax + " こ）", 12, 199, 9, "g");
      }
    }]
  });
})();
