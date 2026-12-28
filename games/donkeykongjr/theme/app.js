/* ドンキーコングJR. 2画面目
 *  プレイ  … ボーナスタイマー（大きく），4つの面の進み具合と周回，登った高さ，フルーツで倒した数
 *  きろく  … 記録帳      めんべつ … 面ごとの最高得点・最速クリア・ミス
 * 読むだけ（書き込みなし）．番地は games/donkeykongjr/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "めんべつ"], tab = +(DS.q.get("tab") || 0);
  var ZN = { 1: "1 ツル", 2: "2 ジャンプ台", 3: "3 アジト", 4: "4 カギ" }, ZS = { 1: "ツル", 2: "バネ", 3: "アジト", 4: "カギ" };
  var save = REC.init({ key: "donkeykongjr_ds", lastLife: true, stages: [1, 2, 3, 4].map(function (k) { return { k: k, name: ZN[k] }; }) });
  var prevScore = -1, top = 0, msg = "", msgT = 0;

  function score(V) { return REC.bcd(V.sc0) * 10000 + REC.bcd(V.sc1) * 100 + REC.bcd(V.sc2); }
  function on(V) { return V.title === 0 && V.demo === 0 && V.zone >= 1 && V.zone <= 4; }
  function hpct(V) { return Math.max(0, Math.min(100, Math.round((0xC7 - V.jy) * 100 / (0xC7 - 0x27)))); }
  function update(V) {
    var o = on(V), sc = score(V), s0 = REC.sess, ord0 = s0 ? s0.order : -1;
    REC.feed({ on: o, score: sc, order: V.loop * 4 + V.zone - 1, stage: V.zone, name: "L=" + (V.loop + 1) + " " + ZS[V.zone], lives: V.lives });
    var s = REC.sess;
    if (o && s) {
      if (s.order !== ord0) top = 0;
      var d = sc - prevScore;
      if (prevScore >= 0 && (d === 400 || d === 800 || d === 1200)) {          // フルーツを落として敵に当てた（400→800→1200）
        s.x.fruit = (s.x.fruit || 0) + 1; REC.add("fruit"); msg = "フルーツ命中！ +" + d; msgT = 20;
        if (d === 1200) REC.add("triple");
      }
      var h = hpct(V); if (h > top) top = h;
      REC.max("loop", V.loop + 1);
    }
    prevScore = o ? sc : -1;
  }

  function drawPlay(V) {
    var o = on(V), s = REC.sess, demo = V.demo === 1, live = o || demo, i;
    var b = REC.bcd(V.bonus) * 100, low = live && b <= 1000, bc = !live ? "g" : low ? ((DS.tick >> 2) & 1 ? "r" : "y") : "c";
    REC.box(4, 4, 152, 70, "ボーナス");
    REC.rbig(live ? DS.pad(b, 4, "0") : "----", 146, 22, 4, bc);
    if (o) DS.sys(low ? "いそげ！" : "クリアすると得点に入ります", 12, 57, 9, low ? "r" : "g");
    else DS.sys(demo ? "デモ中" : "ゲームをはじめてね", 12, 57, 9, "g");
    // 4つの面
    REC.box(4, 76, 152, 62, "パパのところまで");
    for (i = 1; i <= 4; i++) {
      var x = 10 + (i - 1) * 36, done = live && i < V.zone, cur = live && i === V.zone;
      DS.frame(x, 92, 34, 26, cur ? "y" : done ? "n" : "g", cur ? "#303000" : "#000");
      DS.ctext(String(i), x + 17, 96, cur ? "y" : done ? "n" : "g");
      DS.sys(ZS[i], x + 17, 105, 8, cur ? "y" : done ? "n" : "g", "center");
    }
    DS.sys("周回", 12, 122, 9, "w"); DS.text("L=" + (V.loop + 1), 40, 123, "w");
    DS.sys("のこり", 96, 122, 9, "w"); DS.text(String(V.lives), 134, 123, "w");
    // このゲーム
    REC.box(4, 140, 152, 72, "このゲーム");
    var x2 = s ? s.x : {}, rec = REC.stageRec(V.zone);
    REC.row("フルーツで倒した", x2.fruit || 0, 12, 155, 136, "n");
    REC.row("やられた", s ? s.deaths : 0, 12, 168, 136, s && s.deaths ? "r" : "w");
    REC.row("この面のタイム", o ? REC.time(REC.stageTime()) : "-", 12, 181, 136, "w");
    REC.row("この面の最速", REC.time(rec.t), 12, 194, 136, "y");
    if (msgT > 0) { DS.rect(8, 142, 144, 12, "#000"); DS.sys(msg, 12, 143, 10, (DS.tick >> 1) & 1 ? "y" : "w"); }

    DS.frame(160, 4, 156, 34, "w");
    DS.sys(live ? ZN[V.zone] || "" : "", 168, 8, 10, "o");
    DS.text("SCORE", 168, 23, "g"); DS.rtext(DS.pad(score(V), 6, "0"), 308, 23, "w");
    // 高さ
    REC.box(160, 40, 156, 172, "どこまで登った？");
    var tx = 176, ty = 60, th = 124, hp = live ? hpct(V) : 0;
    DS.rect(tx, ty, 22, th, "#181818");
    DS.rect(tx + 1, ty + th - Math.round(top * th / 100), 20, Math.round(top * th / 100), "#204020");
    DS.rect(tx + 1, ty + th - Math.round(hp * th / 100), 20, Math.round(hp * th / 100), "n");
    for (i = 0; i <= 4; i++) DS.rect(tx - 4, ty + Math.round(i * th / 4), 4, 1, "g");
    DS.sys("てっぺん", tx + 28, ty - 2, 9, "g"); DS.sys("地面", tx + 28, ty + th - 8, 9, "g");
    if (live) {
      DS.sys("いまの高さ", 240, 84, 10, "w"); REC.rbig(String(hp), 290, 98, 3, "y"); DS.sys("%", 292, 110, 12, "y");
      DS.sys("この面の最高", 240, 132, 10, "w"); DS.rtext(String(top), 290, 148, "n"); DS.sys("%", 292, 146, 10, "n");
    }
    DS.sys("最高到達 " + (save.bestName || "-"), 204, 196, 9, "c");
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { sc0: 0, sc1: 0, sc2: 0, bonus: 0, jx: 0, jy: 0xC7, title: 1, zone: 1, loop: 0, lives: 0, demo: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["最高の周回", "L=" + (save.x.loop || 1), "c"], ["フルーツで倒した", save.x.fruit || 0, "n"], ["3びき連続", save.x.triple || 0, "o"]]);
      else REC.drawStages("面べつの記録", on(V) ? V.zone : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
