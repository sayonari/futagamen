/* マリオブラザーズ クラシック（欧州版 1993）2画面目．games/mariobros と同じ作り（番地は欧州版で実測して同じと確認）．
 *  欧州版で違うところ：ボーナス面（TEST YOUR SKILL）がフェーズ 4・9，ハエ（$30）と 2 種類目の火の玉（$B0）を確認，
 *  ボーナス面の残り時間は BCD，残りコイン（$4BC）も表示
 *  プレイ  … フェーズ（大きく），POW の残り，いま画面にいる敵（種類べつ），連続キック，ボーナス面のコイン
 *  きろく  … 記録帳      めんべつ … フェーズごとの最高得点・最速クリア・ミス
 * 読むだけ（書き込みなし）．番地は games/mariobrosclassic/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "めんべつ"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "mariobrosclassic_ds", lastLife: true });
  // 敵の番号（スロットの +$0F）→ 名前と色．カメ・カニ・ハエ・火の玉・コインは欧州版の画面と照合済み
  var KIND = [[0x10, "カメ", "#58d854"], [0x20, "カニ", "#f83800"], [0x30, "ハエ", "#fca044"], [0xA0, "火の玉", "#f878f8"], [0xB0, "火の玉", "#f878f8"], [0x40, "コイン", "#f8d878"], [0xF0, "コイン", "#f8d878"]];
  var prevScore = -1, chain = 0, msg = "", msgT = 0, bWas = 0, bCoin = 0;

  function score(V) { return REC.bcd(V.sc0) * 10000 + REC.bcd(V.sc1) * 100 + REC.bcd(V.sc2); }
  function on(V) { return V.attract === 0 && V.phase >= 1; }
  function pname(p) { return "フェーズ " + p; }
  function census(V) {
    var c = {}, other = 0, i, k;
    for (i = 0; i < 10; i++) if (V["e" + i]) {
      var id = V["t" + i], hit = false;
      for (k = 0; k < KIND.length; k++) if (KIND[k][0] === id) { c[KIND[k][1]] = (c[KIND[k][1]] || 0) + 1; hit = true; }
      if (!hit) other++;
    }
    return { c: c, other: other };
  }
  function coins(V) { var n = 0; for (var i = 0; i < 10; i++) if (V["e" + i] && V["t" + i] === 0xF0) n++; return n; }   // ボーナス面のコイン（$F0）
  function update(V) {
    var o = on(V), sc = score(V);
    REC.feed({ on: o, score: sc, order: V.phase, stage: V.phase, name: pname(V.phase), lives: V.lives });
    var s = REC.sess;
    if (o && s) {
      var d = sc - prevScore;
      if (prevScore >= 0 && d >= 1600 && d <= 3200 && d % 800 === 0) {        // 続けて蹴ると 800→1600→2400→3200 点
        chain = d / 800; s.x.chain = Math.max(s.x.chain || 0, chain); REC.max("chain", chain); msg = chain + " 連続キック！ +" + d; msgT = 25;
      }
      if (V.bstate === 2 || coins(V) > 0) { bCoin = V.bcoin; bWas = 1; }
      else if (bWas) { bWas = 0; REC.max("bcoin", bCoin); REC.add("bonus"); if (bCoin >= 10) REC.add("perfect"); s.x.bcoin = bCoin; }
    } else bWas = 0;
    prevScore = o ? sc : -1;
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess, live = V.phase >= 1, i, g = DS.g, bonus = V.bstate > 0 || coins(V) > 0;
    REC.box(4, 4, 152, 64, bonus ? "ボーナス面" : "フェーズ");
    REC.rbig(live ? String(V.phase) : "-", 146, 22, 4, bonus ? "y" : "c");
    DS.sys(o ? "" : V.attract ? "デモ中／タイトル" : "", 12, 52, 9, "g");
    // POW
    REC.box(4, 70, 152, 46, "POW");
    for (i = 0; i < 3; i++) {
      var x = 14 + i * 34, has = live && i < V.pow;
      DS.frame(x, 88, 30, 20, has ? "c" : "d", has ? "#002860" : "#000"); DS.sys("POW", x + 15, 92, 9, has ? "w" : "d", "center");
    }
    DS.sys("あと", 118, 88, 9, "w"); DS.rtext(String(live ? V.pow : 0), 146, 100, V.pow ? "c" : "r");
    // このゲーム
    REC.box(4, 118, 152, 94, "このゲーム");
    var x2 = s ? s.x : {};
    REC.row("連続キック（最高）", x2.chain || 0, 12, 134, 136, "o");
    REC.row("やられた", s ? s.deaths : 0, 12, 147, 136, s && s.deaths ? "r" : "w");
    REC.row("このフェーズのタイム", o ? REC.time(REC.stageTime()) : "-", 12, 160, 136, "w");
    REC.row("最速クリア", REC.time(REC.stageRec(V.phase).t), 12, 173, 136, "y");
    REC.row("ボーナス面の最高コイン", save.x.bcoin || 0, 12, 186, 136, "y");
    if (msgT > 0) { DS.rect(8, 198, 144, 12, "#000"); DS.sys(msg, 12, 198, 10, (DS.tick >> 1) & 1 ? "y" : "w"); }

    DS.frame(160, 4, 156, 34, "w");
    DS.sys("のこり", 168, 8, 9, "w"); DS.text(String(V.lives), 204, 10, "w");
    DS.sys("得点", 168, 21, 9, "g"); DS.rtext(DS.pad(score(V), 6, "0"), 308, 23, "w");
    if (bonus) {
      REC.box(160, 40, 156, 172, "コインをあつめろ！");
      REC.cbig(String(V.bcoin), 228, 70, 6, V.bcoin >= 10 ? "y" : "w"); DS.sys("/ 10 まい", 256, 104, 10, "w");
      for (i = 0; i < 10; i++) { g.fillStyle = i < V.bcoin ? "#f8d878" : "#303030"; g.fillRect(172 + i * 14, 130, 10, 14); }
      DS.sys("のこり時間", 172, 156, 10, "w"); DS.rtext(DS.pad(REC.bcd(V.bsec), 2, "0") + "." + (V.bdeci & 15), 300, 158, REC.bcd(V.bsec) < 5 ? "r" : "w");
      DS.sys(V.bleft > 0 && V.bleft <= 10 ? "あと " + V.bleft + " まいでパーフェクト" : "ぜんぶ取るとパーフェクト", 172, 180, 9, V.bleft > 0 && V.bleft <= 3 ? "y" : "g");
      DS.sys("これまでのパーフェクト " + (save.x.perfect || 0) + " 回", 172, 194, 9, "y");
    } else {
      REC.box(160, 40, 156, 172, "いま画面にいる敵");
      var cz = census(V), y = 62, seen = {}, total = 0;
      for (i = 0; i < KIND.length; i++) {
        var nm = KIND[i][1], n = cz.c[nm] || 0; if (seen[nm]) continue; seen[nm] = 1;
        g.fillStyle = n ? KIND[i][2] : "#303030"; g.fillRect(172, y + 2, 10, 10);
        DS.sys(nm, 188, y + 1, 10, n ? "w" : "g"); DS.rtext(String(n), 304, y + 3, n ? "w" : "g"); y += 18; total += n;
      }
      if (cz.other) { DS.sys("そのほか", 188, y + 1, 10, "w"); DS.rtext(String(cz.other), 304, y + 3, "w"); }
      DS.rect(168, 174, 140, 1, "g");
      DS.sys("倒す相手（ひき）", 172, 184, 10, "w"); REC.rbig(String(live ? V.alive : 0), 304, 180, 2, V.alive ? "o" : "n");
    }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { sc0: 0, sc1: 0, sc2: 0, attract: 1, phase: 0, alive: 0, lives: 0, pow: 0, bstate: 0, bsec: 0, bdeci: 0, bcoin: 0, bleft: 0 };
      for (var i = 0; i < 10; i++) { d["e" + i] = 0; d["t" + i] = 0; }
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["連続キックの最高", save.x.chain || 0, "o"], ["ボーナス面の最高コイン", save.x.bcoin || 0, "y"], ["パーフェクト", save.x.perfect || 0, "y"]]);
      else REC.drawStages("フェーズべつの記録", on(V) ? V.phase : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
