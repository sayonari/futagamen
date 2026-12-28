/* 忍者じゃじゃ丸くん 2画面目
 *  じょうたい … 面（SCENE），残り人数，タイム，持っているアイテム 4 種（薬・トロッコ・赤玉・手裏剣），さくら姫の花びら（3 まいでボーナス）
 *  きろく     … 面ごとのやられた回数，いちばん先の面，集めた花びら・アイテムの数
 * メモリへの書き込みはしない（読むだけ）．文字は本体フォント．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VIEW_H = H - DS.TAB_H;
  var TABS = ["じょうたい", "きろく"], tab = +(DS.q.get("tab") || 0);
  var KEY = "jajamaru_ds";
  var save = DS.load(KEY, { deaths: {}, seen: {}, total: 0, far: 0, petals: 0, items: [0, 0, 0, 0], bonus: 0 });
  var prev = null, resetArm = 0, flash = 0;
  // $2F のビット：0＝薬，1＝トロッコ，2＝赤玉，3＝手裏剣（表示欄に出る絵で確認）
  var ITEMS = [{ n: "くすり", c: "o", e: "しばらく無敵" }, { n: "トロッコ", c: "r", e: "乗って体当たり" }, { n: "あかだま", c: "p", e: "足が速くなる" }, { n: "しゅりけん", c: "c", e: "手裏剣が遠くまで飛ぶ" }];

  function persist() { DS.save(KEY, save); }
  function bits(v) { var n = 0; for (var i = 0; i < 4; i++) if (v >> i & 1) n++; return n; }
  function update(V, first) {
    if (prev) {
      if (V.lives === prev.lives - 1) { save.deaths[V.scene] = (save.deaths[V.scene] || 0) + 1; save.total++; flash = 20; persist(); }
      if (V.petals === prev.petals + 1) { save.petals++; if (V.petals === 3) save.bonus++; persist(); }
      for (var i = 0; i < 4; i++) if ((V.items >> i & 1) && !(prev.items >> i & 1)) { save.items[i]++; persist(); }
    }
    if (!save.seen[V.scene]) { save.seen[V.scene] = 1; persist(); }
    if (V.scene > save.far && V.scene < 100) { save.far = V.scene; persist(); }
    prev = { lives: V.lives, petals: V.petals, items: V.items };
  }
  function box(x, y, w, h, c, t) { t = t || 1; DS.rect(x, y, w, t, c); DS.rect(x, y + h - t, w, t, c); DS.rect(x, y, t, h, c); DS.rect(x + w - t, y, t, h, c); }
  function header(V) {
    DS.rect(0, 0, W, 20, "#000");
    DS.sys("SCENE " + ("0" + (V.scene + 1)).slice(-2), 6, 3, 13, "y");
    DS.sys("のこり " + V.lives + " 人", 170, 5, 11, "w", "center");
    DS.sys("TIME " + V.time, W - 6, 5, 11, V.time < 30 ? "r" : "w", "right");
  }
  function petal(x, y, on) {
    var g = DS.g; g.fillStyle = on ? "#f878f8" : "#303030";
    g.beginPath(); g.ellipse(x, y, 9, 15, 0.5, 0, 6.3); g.fill();
    if (on) { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x - 2, y - 3, 3, 6, 0.5, 0, 6.3); g.fill(); }
  }
  function drawMain(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    // アイテム
    var n = bits(V.items);
    DS.frame(4, 22, 312, 96, n >= 3 ? "n" : "w");
    DS.sys("もっているアイテム", 12, 27, 10, "g"); DS.sys(n + " しゅるい", 308, 27, 10, n >= 3 ? "n" : "w", "right");
    for (var i = 0; i < 4; i++) {
      var x = 10 + i * 76, on = V.items >> i & 1, it = ITEMS[i];
      DS.rect(x, 42, 72, 50, on ? "#202020" : "#080808"); box(x, 42, 72, 50, on ? it.c : "d", on ? 2 : 1);
      DS.sys(it.n, x + 36, 50, 12, on ? it.c : "d", "center"); DS.sys(on ? "もっている" : "ない", x + 36, 70, 9, on ? "w" : "d", "center");
    }
    DS.sys(n >= 3 ? "3 しゅるい そろった！（ガマパックンを呼べるとされる数）" : "ちがう種類を 3 つ集めると ガマパックンが来るとされる", 160, 100, 9, n >= 3 ? "n" : "g", "center");
    // 花びら
    DS.frame(4, 122, 154, 90, V.petals >= 3 ? "p" : "w");
    DS.sys("さくら姫の花びら", 12, 127, 10, "g");
    for (var k = 0; k < 3; k++) petal(40 + k * 40, 162, k < V.petals);
    DS.sys(V.petals >= 3 ? "ボーナスステージ！" : "あと " + (3 - Math.min(3, V.petals)) + " まいでボーナス", 81, 192, 10, V.petals >= 3 ? "p" : "w", "center");
    // この面
    var d = save.deaths[V.scene] || 0;
    DS.frame(162, 122, 154, 90, flash > 0 && (flash & 2) ? "r" : "w");
    DS.sys("この面で やられた回数", 170, 127, 10, "g"); DS.sys(d + " 回", 239, 142, 20, d ? "o" : "w", "center");
    DS.sys("ぜんぶで " + save.total + " 回", 170, 172, 10, "w"); DS.sys("いちばん先 SCENE " + (save.far + 1), 170, 190, 10, "w");
    if (flash > 0) flash--;
  }
  function drawRecord(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    DS.frame(4, 22, 312, 118, "w");
    DS.sys("面ごとの やられた回数", 12, 27, 10, "y");
    var base = Math.max(0, Math.min(V.scene - 11, 100)) - (Math.max(0, Math.min(V.scene - 11, 100)) % 6);
    for (var s = 0; s < 24; s++) {
      var sc = base + s, x = 12 + (s % 6) * 51, y = 44 + ((s / 6) | 0) * 23, d = save.deaths[sc] || 0, cur = sc === V.scene;
      DS.sys(String(sc + 1), x + 14, y, 10, cur ? "y" : save.seen[sc] ? "w" : "d", "right");
      DS.sys(save.seen[sc] || d ? d + "回" : "--", x + 20, y, 10, d ? "o" : save.seen[sc] ? "w" : "d");
    }
    DS.frame(4, 142, 312, 44, "w");
    DS.sys("やられた回数（合計） " + save.total + "　花びら " + save.petals + " まい　ボーナス " + save.bonus + " 回", 12, 148, 10, "w");
    DS.sys("取った数： くすり " + save.items[0] + "　トロッコ " + save.items[1] + "　あかだま " + save.items[2] + "　しゅりけん " + save.items[3], 12, 166, 9, "w");
    DS.button("reset", 190, 188, 126, 22, "", resetArm > 0, "g"); DS.sys(resetArm > 0 ? "もう一度押すと消えます" : "記録を消す", 253, 193, 10, resetArm > 0 ? "y" : "g", "center");
    if (resetArm > 0) resetArm--;
  }
  DS.start({
    init: function (V) { var d = { scene: 0, lives: 2, petals: 0, items: 0, time: 120 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) { [drawMain, drawRecord][tab](V); header(V); DS.tabs(TABS, tab); },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "reset") {
        if (resetArm > 0) { save = { deaths: {}, seen: {}, total: 0, far: 0, petals: 0, items: [0, 0, 0, 0], bonus: 0 }; persist(); resetArm = 0; }
        else resetArm = 45;
      }
    }
  });
})();
