/* 東方老桜夢（ファミコン用の同人シューティング）2画面目
 *  プレイ … 残機，ボム，パワー，グレイズ，点アイテム（次のエクステンドまで），桜点，このゲームでやられた回数・ボムを使った回数
 *  きろく … 記録帳（最高グレイズ，プレイ回数，やられた回数，最近のゲーム）
 * 読むだけ（書き込みなし）．得点は CPU RAM に見つからなかったので出していない．番地は games/touhou/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "touhou_ds", lastLife: true, hiLabel: "最高グレイズ", scoreLabel: "グレイズ", stages: [{ k: 0, name: "ゲーム" }] });
  var prevBomb = -1, prevLives = -1;

  function on(V) { return V.play >= 1 && V.lives !== 0xFF; }
  function stars(n, x, y, c) { for (var i = 0; i < 8; i++) DS.sys(i < n ? "★" : "・", x + i * 15, y, 14, i < n ? c : "d"); }
  function update(V) {
    var o = on(V);
    REC.feed({ on: o, score: V.graze, order: 0, stage: 0, name: "パワー " + V.power, lives: V.lives, keep: true });
    var s = REC.sess;
    if (o && s) {
      if (prevBomb >= 0 && V.bomb === prevBomb - 1 && V.lives === prevLives) { s.x.bomb = (s.x.bomb || 0) + 1; REC.add("bomb"); }   // ボムが 1 減った（やられて戻るときは残機も変わる）
      REC.max("power", V.power); REC.max("cherry", V.cherry * 10);
    }
    prevBomb = o ? V.bomb : -1; prevLives = V.lives;
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess;
    REC.box(4, 4, 312, 58, "博麗 霊夢");
    DS.sys("のこり", 12, 24, 10, "w"); stars(o ? V.lives : 0, 60, 20, "y"); DS.sys(o ? String(V.lives) : "-", 308, 20, 14, "y", "right");
    DS.sys("ボム", 12, 44, 10, "w"); stars(o ? V.bomb : 0, 60, 40, "n"); DS.sys(o ? String(V.bomb) : "-", 308, 40, 14, "n", "right");
    REC.box(4, 64, 154, 84, "パワーとグレイズ");
    DS.sys("パワー", 12, 84, 10, "w"); DS.sys(o ? String(V.power) : "-", 150, 78, 20, "r", "right");
    DS.sys("グレイズ", 12, 108, 10, "w"); DS.sys(o ? String(V.graze) : "-", 150, 102, 20, "c", "right");
    DS.sys("最高グレイズ " + save.hi, 12, 132, 9, "g");
    REC.box(162, 64, 154, 84, "点アイテム");
    DS.sys(o ? V.point + " / " + V.ptarget : "-", 308, 80, 18, "c", "right");
    DS.bar(170, 108, 138, 10, o ? V.point : 0, Math.max(1, V.ptarget), "c");
    DS.sys(o && V.ptarget > V.point ? "あと " + (V.ptarget - V.point) + " こ" : "", 308, 126, 10, "w", "right");
    REC.box(4, 150, 312, 62, "桜点");
    var ch = V.cherry * 10, mx = V.cmax * 10;
    DS.sys(o ? String(ch) : "-", 120, 164, 18, "p", "right"); DS.sys(o ? "/ " + mx : "", 126, 170, 10, "w");
    DS.sys("＋", 232, 170, 10, "w"); DS.sys(o ? String(V.cplus * 10) : "-", 308, 164, 18, "y", "right");
    DS.bar(12, 190, 296, 8, o ? ch : 0, Math.max(1, mx), "p");
    DS.sys("やられた " + (s ? s.deaths : 0) + " 回　ボムを使った " + (s && s.x.bomb ? s.x.bomb : 0) + " 回", 12, 200, 9, "w");
    if (!o) DS.sys(V.lives === 0xFF ? "ゲームオーバー" : "ゲームをはじめてね", 308, 200, 9, "g", "right");
  }
  DS.start({
    init: function (V) {
      var d = { play: 0, lives: 0, bomb: 0, power: 0, cherry: 0, cplus: 0, cmax: 20000, graze: 0, point: 0, ptarget: 25 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else REC.drawSummary([["ボムを使った回数", save.x.bomb || 0, "n"], ["最高パワー", save.x.power || 0, "r"], ["最高の桜点", save.x.cherry || 0, "p"]]);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
