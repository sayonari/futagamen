/* カラテカ 2画面目
 *  プレイ … 自分と相手の体力（大きなバーと数値），何人めの相手か，倒した数
 *  きろく … 記録帳（1 ゲームで倒した最多，プレイ回数，最近のゲーム）
 *  あいて … 何人めの相手ごとの挑戦・勝ち・負け・最速
 * 読むだけ（書き込みなし）．番地は games/karateka/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "あいて"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "karateka_ds", stages: null, hiLabel: "倒した最多", scoreLabel: "倒した", gainLabel: "-", lastLife: false });
  var kills = 0, prevE = 0, eMax = 0, pMax = 15, msg = "", msgT = 0, wasOn = false;

  function on(V) { return V.play === 1; }
  function update(V) {
    var o = on(V);
    if (o && !wasOn) { kills = 0; prevE = 0; eMax = 0; }
    if (o) {
      if (V.hp > pMax && V.hp < 64) pMax = V.hp;
      if (V.ehp > 0 && (prevE === 0 || V.ehp > eMax) && V.ehp < 64) eMax = Math.max(V.ehp, prevE === 0 ? 0 : eMax);   // 新しい相手が出た
      if (prevE > 0 && V.ehp === 0 && V.hp > 0) { kills++; REC.add("kill"); msg = kills + " 人めを たおした！"; msgT = 40; }
      prevE = V.ehp;
    }
    wasOn = o;
    REC.feed({ on: o, score: kills, order: kills, stage: kills + 1, name: (kills + 1) + "人め", dead: o && V.hp === 0, keep: true });
  }
  function hpBar(label, v, max, x, y, c) {
    var low = v > 0 && v <= 4;
    DS.sys(label, x, y, 11, "y");
    DS.bar(x, y + 18, 296, 18, v, max, low ? ((DS.tick >> 2) & 1 ? "r" : c) : c);
    for (var i = 1; i < max; i++) DS.rect(x + 2 + Math.round(292 * i / max), y + 20, 1, 14, "#000");
    REC.rbig(String(v), x + 296, y - 2, 2, low ? "r" : "w"); DS.sys("/ " + max, x + 250, y + 4, 9, "g", "right");
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess;
    REC.box(4, 4, 312, 106, "");
    hpBar("じぶんの体力", o ? V.hp : 0, pMax, 12, 10, "p");
    var fight = o && V.ehp > 0;
    hpBar(fight ? "あいての体力" : "あいての体力（いまは相手がいません）", fight ? V.ehp : 0, Math.max(eMax, 1), 12, 60, "c");
    REC.box(4, 112, 154, 100, "このゲーム");
    DS.sys("いまの相手", 12, 130, 10, "w"); REC.rbig(o ? String(kills + 1) : "-", 120, 128, 3, "y"); DS.sys("人め", 124, 142, 10, "w");
    DS.sys("たおした数", 12, 164, 10, "w"); REC.rbig(o ? String(kills) : "-", 120, 160, 3, "n"); DS.sys("人", 124, 174, 10, "w");
    REC.row("この相手との時間", o ? REC.time(REC.stageTime()) : "-", 12, 194, 138, "w");
    REC.box(162, 112, 154, 100, "メモ");
    DS.sysWrap(o ? "体力は時間がたつと少しずつ戻ります．走ったまま相手にぶつかると一撃でやられます．" : "ゲームをはじめてね", 170, 128, 138, 10, o ? "w" : "g", 13);
    DS.sys("倒した最多 " + save.hi + " 人", 170, 196, 10, "c");
    if (msgT > 0) { DS.rect(60, 92, 200, 14, "#000"); DS.sys(msg, 160, 93, 11, (DS.tick >> 1) & 1 ? "y" : "w", "center"); }
    if (o && V.hp === 0) { DS.rect(60, 44, 200, 14, "#000"); DS.sys("やられた…", 160, 45, 11, "r", "center"); }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789", "\u0000ABCDEFGHIJKLMNO", "PQRSTUVWXYZ"], daku: "none" },
    init: function (V) { var d = { play: 0, hp: 0, ehp: 0, eon: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["たおした数の合計", save.x.kill || 0, "n"]]);
      else REC.drawStages("相手べつの記録（何人めか）", on(V) ? kills + 1 : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
