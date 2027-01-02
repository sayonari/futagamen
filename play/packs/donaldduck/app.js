/* ドナルドダック（運動会ゲーム）2画面目
 *  しゅもく … 6 種目の一覧（いまの種目は黄色），残り時間，かかった時間，「自己ベストまで あと何秒」
 *  きろく   … 種目ごとの遊んだ回数と自己ベスト（時間を計る 3 種目は，ゴールしたときの残り時間から計算した「かかった時間」）
 * 書き込みは無し．文字は本体フォント．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VB = H - DS.TAB_H, KEY = "donaldduck_ds";
  // 種目の番号（$428）は，種目選びの画面の左の列を上から 0,1,2，右の列を上から 3,4,5
  var EV = [
    { n: "みのむし", d: "ふくろに入って とびはねる競走", timed: 1 },
    { n: "くつなげ", d: "くつを遠くへ投げる", timed: 0 },
    { n: "ホッピング", d: "ホッピングで進む", timed: 0 },
    { n: "おとしっこ", d: "ボートの上で相手を落とす", timed: 1 },
    { n: "ピザはこび", d: "ピザを落とさずに運ぶ", timed: 1 },
    { n: "かわとび", d: "棒で川をとびこえる", timed: 0 }
  ];
  var START = { 0: 500, 3: 500, 4: 800 };
  var GRID = [0, 3, 1, 4, 2, 5];     // 画面と同じ並び（左右 2 列）
  function fresh() { return { plays: [0, 0, 0, 0, 0, 0], best: [0, 0, 0, 0, 0, 0], last: [0, 0, 0, 0, 0, 0], out: [0, 0, 0, 0, 0, 0], total: 0 }; }
  var save = DS.load(KEY, null) || fresh(), tab = +(DS.q.get("tab") || 0), cur = null, msg = "", msgT = 0, arm = 0;
  function persist() { DS.save(KEY, save); }
  function sec(t) { return (t / 10).toFixed(1); }
  function inEvent(V) { return V.scene === 6 && V.ev <= 5; }
  function timed(V) { return V.time <= 2000; }

  function update(V) {
    if (inEvent(V)) {
      // 持ち時間は画面で確かめた値（みのむし・おとしっこ 50.0 秒，ピザはこび 80.0 秒）．途中から見始めても計算が狂わないように固定で持つ
      if (!cur || cur.ev !== V.ev) cur = { ev: V.ev, max: START[V.ev] || 0, t: -1 };
      if (timed(V)) { if (V.time > cur.max) cur.max = V.time; cur.t = V.time; }
    } else if (cur) {
      // 種目の画面から出た．結果の画面（場面 2）へ移ったときだけ 1 回と数える
      if (V.scene === 2) {
        var e = cur.ev; save.plays[e]++; save.total++;
        if (EV[e].timed && cur.max > 0 && cur.t >= 0) {
          var used = cur.max - cur.t;
          if (cur.t === 0) { save.out[e]++; msg = EV[e].n + "：時間切れ"; }
          else if (used > 0) {
            save.last[e] = used;
            if (!save.best[e] || used < save.best[e]) { save.best[e] = used; msg = EV[e].n + "：" + sec(used) + " 秒　自己ベスト！"; }
            else msg = EV[e].n + "：" + sec(used) + " 秒（ベスト " + sec(save.best[e]) + "）";
          }
        } else msg = EV[e].n + "：おわり";
        msgT = 90; persist();
      }
      cur = null;
    }
  }
  function panel(x, y, w, h, t, c) { DS.frame(x, y, w, h, c || "w"); if (t) DS.sys(t, x + 8, y + 5, 10, "c"); }
  function drawMain(V) {
    var on = inEvent(V), e = on ? V.ev : -1;
    for (var i = 0; i < 6; i++) {
      var k = GRID[i], x = 4 + (i % 2) * 158, y = 24 + (i >> 1) * 26, c = k === e;
      DS.rect(x, y, 154, 24, c ? "#303000" : "#101018"); DS.rect(x, y, 154, 1, c ? "y" : "d"); DS.rect(x, y + 23, 154, 1, c ? "y" : "d");
      DS.sys(EV[k].n, x + 6, y + 5, 12, c ? "y" : "w");
      DS.sys(EV[k].timed ? (save.best[k] ? "ベスト " + sec(save.best[k]) : "ベスト ―") : save.plays[k] + " 回", x + 148, y + 7, 10, c ? "y" : "g", "right");
    }
    panel(4, 104, 312, 106, on ? EV[e].n + "：" + EV[e].d : "種目を選んでください");
    if (!on) { DS.sys("種目が始まると，残り時間と自己ベストまでの残りを出します", 160, 150, 10, "g", "center"); return; }
    if (!timed(V) || !EV[e].timed) { DS.sys("この種目は 時間を計りません", 160, 140, 11, "g", "center"); DS.sys("遊んだ回数 " + save.plays[e] + " 回", 160, 160, 12, "w", "center"); return; }
    var t = V.time, max = cur ? cur.max : t, used = Math.max(0, max - t), b = save.best[e];
    DS.sys("のこり時間", 14, 124, 10, "g"); DS.sys(sec(t), 150, 134, 26, t <= 100 ? "r" : "w", "right"); DS.sys("秒", 154, 148, 10, "g");
    DS.sys("かかった時間", 170, 124, 10, "g"); DS.sys(sec(used), 300, 134, 26, "c", "right"); DS.sys("秒", 304, 148, 10, "g");
    DS.bar(14, 168, 292, 10, t, max || 1, t <= 100 ? "r" : "n");
    if (b) {
      var left = b - used;
      if (left > 0) { DS.rect(14 + Math.round(288 * (max - b) / (max || 1)) + 1, 165, 2, 16, "y"); DS.sys("自己ベスト " + sec(b) + " 秒まで あと " + sec(left) + " 秒（黄色の線）", 160, 186, 11, left <= 30 ? ((DS.tick >> 2) & 1 ? "y" : "o") : "y", "center"); }
      else DS.sys("自己ベスト " + sec(b) + " 秒を こえてしまった", 160, 186, 11, "g", "center");
    } else DS.sys("ゴールすると ここに自己ベストが残ります", 160, 186, 10, "g", "center");
  }
  function drawRecord(V) {
    panel(4, 24, 312, 132, "種目ごとの記録");
    DS.sys("遊んだ回数", 150, 29, 9, "g", "right"); DS.sys("自己ベスト", 220, 29, 9, "g", "right"); DS.sys("前回", 270, 29, 9, "g", "right"); DS.sys("時間切れ", 310, 29, 9, "g", "right");
    for (var k = 0; k < 6; k++) {
      var y = 46 + k * 17, c = inEvent(V) && V.ev === k;
      DS.sys(EV[k].n, 12, y, 11, c ? "y" : "w"); DS.sys(save.plays[k] + " 回", 150, y, 11, save.plays[k] ? "w" : "g", "right");
      if (EV[k].timed) {
        DS.sys(save.best[k] ? sec(save.best[k]) + " 秒" : "―", 220, y, 11, save.best[k] ? "y" : "g", "right");
        DS.sys(save.last[k] ? sec(save.last[k]) : "―", 270, y, 11, "w", "right"); DS.sys(save.out[k] + "", 310, y, 11, save.out[k] ? "o" : "g", "right");
      } else DS.sys("（記録は読めません）", 310, y + 1, 9, "g", "right");
    }
    panel(4, 158, 312, 52);
    DS.sys("遊んだ回数の合計 " + save.total + " 回", 12, 164, 11, "w");
    DS.sys("時間は ゴールしたときの残り時間から計算しています", 12, 180, 9, "g");
    DS.frame(232, 184, 80, 22, arm ? "r" : "g"); DS.sys(arm ? "もう一度で消去" : "記録を消す", 272, 189, 10, arm ? "r" : "g", "center"); DS.hit("reset", 232, 184, 80, 22);
  }
  DS.start({
    font: { rows: [], daku: "none" },
    init: function (V) { var d = { scene: 0, ev: 0, time: 65535 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, H, "#000");
      [drawMain, drawRecord][tab](V);
      if (msgT > 0) { msgT--; DS.rect(0, VB - 18, W, 18, "#000"); DS.rect(0, VB - 18, W, 1, "y"); DS.sys(msg, 160, VB - 14, 11, "y", "center"); }
      DS.rect(0, 0, W, 22, "#000"); DS.rect(0, 21, W, 1, "g");
      DS.sys(inEvent(V) ? EV[V.ev].n : "ドナルドダック", 6, 5, 11, "y");
      if (inEvent(V) && timed(V)) DS.sys("のこり " + sec(V.time) + " 秒", 314, 5, 11, "w", "right");
      var n = 2, names = ["しゅもく", "きろく"];
      for (var i = 0; i < n; i++) { var x = i * 160, on = i === tab; DS.rect(x, VB, 160, DS.TAB_H, on ? "#fff" : "#000"); DS.rect(x, VB, 160, 1, "#fff"); DS.rect(x, VB, 1, DS.TAB_H, "#fff"); DS.rect(x + 159, VB, 1, DS.TAB_H, "#fff"); DS.sys(names[i], x + 80, VB + 7, 12, on ? "k" : "w", "center"); DS.hit("tab:" + i, x, VB, 160, DS.TAB_H); }
    },
    tap: function (id) {
      if (id !== "reset") arm = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "reset") { if (arm) { save = fresh(); persist(); arm = 0; } else arm = 1; }
    }
  });
})();
