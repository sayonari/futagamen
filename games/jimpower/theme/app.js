/* ジム・パワー（Jim Power: The Lost Dimension．2021 年に出たファミコン版）2画面目
 *  プレイ … 得点（大きく），自己ベストとの差，いまの挑戦の時間，きょうやられた回数
 *  きろく … 記録帳（ハイスコア，プレイ回数，やられた回数，最近のゲーム）
 * このゲームは 1 回当たるとすぐ GAME OVER（CONTINUE で得点 0 から）なので，1 回の挑戦を 1 ゲームとして記録する．
 * 読むだけ（書き込みなし）．番地は games/jimpower/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "jimpower_ds", stages: [{ k: 0, name: "LEVEL 1-1〜" }], offWait: 8 });
  var tries = 0, wasOn = false;
  function score(V) { var n = 0; for (var i = 0; i < 6; i++) n = n * 10 + (V["s" + i] & 15); return n; }
  function on(V) { return V.play === 1; }
  function update(V) {
    var o = on(V);
    if (o && !wasOn) tries++;
    wasOn = o;
    REC.feed({ on: o, score: score(V), order: 0, stage: 0, name: "-", dead: o && V.alive === 0 });
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess, sc = score(V), dying = o && V.alive === 0;
    REC.box(4, 4, 312, 76, "得点");
    DS.sys(DS.pad(sc, 6, "0"), 160, 22, 40, dying ? "r" : o ? "w" : "g", "center");
    REC.box(4, 82, 154, 62, "自己ベスト");
    DS.sys(String(save.hi), 150, 100, 22, "y", "right");
    var d = sc - save.hi; DS.sys(o ? (d >= 0 ? "ベスト更新中！" : "あと " + (-d) + " 点") : "", 150, 128, 10, d >= 0 ? "n" : "w", "right");
    REC.box(162, 82, 154, 62, "この挑戦");
    DS.sys("時間", 170, 102, 10, "w"); DS.sys(s ? REC.time(Math.round((s.tl - s.t0) / 100)) : "-", 308, 98, 16, "c", "right");
    DS.sys(dying ? "やられた！" : o ? "" : "", 308, 126, 10, "r", "right");
    REC.box(4, 146, 312, 66, "きょうの記録");
    DS.sys("挑戦した回数", 12, 166, 10, "w"); DS.sys(String(tries), 150, 162, 16, "w", "right");
    DS.sys("やられた回数（合計）", 170, 166, 10, "w"); DS.sys(String(save.deaths), 308, 162, 16, save.deaths ? "o" : "w", "right");
    DS.sys(o ? "1 回当たると GAME OVER．CONTINUE で 0 点からやり直し" : "ゲームをはじめてね（START → 難しさをえらぶ → START）", 12, 192, 10, "g");
  }
  DS.start({
    init: function (V) { var d = { play: 0, alive: 1 }; for (var k in d) if (!(k in V)) V[k] = d[k]; for (var i = 0; i < 6; i++) if (!(("s" + i) in V)) V["s" + i] = 0; },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V); else REC.drawSummary([]);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
