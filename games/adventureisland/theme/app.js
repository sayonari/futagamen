/* 高橋名人の冒険島 2画面目
 *  じょうたい … 体力（食べ物ゲージ）の大きな表示と「あと何秒」，武器（斧・ファイアー），スケボー，エリア・ラウンド，残り人数
 *  きろく     … エリア×ラウンドの表：やられた回数，クリアしたか．いちばん先まで進んだところ
 *  まめちしき … 遊び方の覚え書き（かくす／見せる）
 * メモリへの書き込みはしない（読むだけ）．文字は本体フォント（ゲームのフォントは使っていない）．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VIEW_H = H - DS.TAB_H;
  var TABS = ["じょうたい", "きろく", "まめちしき"], tab = +(DS.q.get("tab") || 0);
  var KEY = "adventureisland_ds";
  var save = DS.load(KEY, { deaths: {}, clear: {}, seen: {}, total: 0, far: 0, tips: 0, lowest: {} });
  if (DS.q.get("tips") !== null) save.tips = +DS.q.get("tips");
  var prev = null, resetArm = 0, flash = 0;
  var TICK = 256;                       // 体力1目盛りが減るまでのコマ数（実測）
  var WEAPON = ["なし", "石斧", "ファイアー", "ファイアー"];
  var TIPS = [
    "体力（食べ物ゲージ）は何もしなくても減り，1目盛りは約4.3秒．くだものを取ると回復する",
    "ゲージが少なくなったら，下画面の「あと◯秒」を見て，次のくだものまで走るか決める",
    "卵を割ると，石斧・スケボー・ミルクなどが出る．なすびが出ると体力がどんどん減る",
    "スケボーは速いが止まれない．敵や岩に当たるとスケボーを失うかわりに1回助かる",
    "やられると武器とスケボーを失う（下画面の表示も「なし」に戻る）",
    "各エリアは4ラウンド．4ラウンド目の最後にボスがいる"
  ];

  function persist() { DS.save(KEY, save); }
  function key(a, r) { return (a + 1) + "-" + (r + 1); }
  function playing(V) { return V.lives > 0 && V.energy <= 32; }
  function secs(V) { return Math.max(0, (V.energy * TICK + V.etick) / 60); }

  function update(V, first) {
    if (prev && playing(V)) {
      var k = key(V.area, V.round);
      if (V.dying && !prev.dying) {          // やられた（$44 が立つ．最後の1人でも立つので，残り人数の差ではなくこちらで数える）
        save.deaths[k] = (save.deaths[k] || 0) + 1; save.total++; flash = 20; persist();
      }
      if (V.area * 4 + V.round === prev.area * 4 + prev.round + 1) {        // 次のラウンドへ進んだ
        save.clear[key(prev.area, prev.round)] = 1; persist();
      }
      if (!save.seen[k]) { save.seen[k] = 1; persist(); }
      if (V.area * 4 + V.round > save.far) { save.far = V.area * 4 + V.round; persist(); }
    }
    prev = { lives: V.lives, area: V.area, round: V.round, dying: V.dying };
  }

  function box(x, y, w, h, c, t) { t = t || 1; DS.rect(x, y, w, t, c); DS.rect(x, y + h - t, w, t, c); DS.rect(x, y, t, h, c); DS.rect(x + w - t, y, t, h, c); }
  function header(V) {
    DS.rect(0, 0, W, 20, "#000");
    DS.sys("AREA " + (V.area + 1) + "  ROUND " + (V.round + 1), 6, 4, 12, "y");
    DS.sys("のこり " + Math.max(0, V.lives - 1) + " 人", W - 6, 5, 11, "w", "right");
    if (V.bonus) DS.sys("ボーナスステージ", 160, 5, 10, "p", "center");
  }

  function drawMain(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    var e = Math.min(16, V.energy + 1), s = secs(V), low = V.energy <= 2, blink = (DS.tick >> 2) & 1;
    // 体力ゲージ（16 目盛り）
    DS.frame(4, 22, 312, 92, low ? "r" : "n");
    DS.sys("たいりょく", 12, 27, 11, low ? "r" : "n");
    for (var i = 0; i < 16; i++) {
      var x = 12 + i * 18.5, on = i < e;
      DS.rect(x, 44, 15, 26, on ? (low ? (blink ? "r" : "o") : i < 4 ? "o" : "n") : "#202020");
      if (on && i === e - 1) { var part = 1 - V.etick / TICK; DS.g.fillStyle = "rgba(0,0,0,0.6)"; DS.g.fillRect(x, 44, 15, Math.round(26 * part)); }   // いちばん右の目盛りの減り具合
    }
    DS.sys("あと", 14, 84, 12, "w");
    DS.sys(String(Math.floor(s)), 96, 72, 34, low ? (blink ? "r" : "y") : "w", "right");
    DS.sys("秒", 102, 88, 14, "w");
    DS.sys(low ? "くだものを いそいで！" : V.energy >= 11 ? "まんぷく" : "", 306, 86, 12, low ? "r" : "n", "right");
    // 武器・スケボー
    var wp = V.weapon | 0;
    DS.frame(4, 118, 154, 50, wp ? "y" : "d"); DS.sys("ぶき", 12, 123, 10, "g");
    DS.sys(WEAPON[wp] || ("? " + wp), 81, 138, 18, wp ? "y" : "d", "center");
    DS.frame(162, 118, 154, 50, V.skate ? "c" : "d"); DS.sys("スケボー", 170, 123, 10, "g");
    DS.sys(V.skate ? "のっている" : "なし", 239, 138, 18, V.skate ? "c" : "d", "center");
    // このラウンド
    var k = key(V.area, V.round), d = save.deaths[k] || 0;
    DS.frame(4, 172, 312, 40, flash > 0 && (flash & 2) ? "r" : "w");
    DS.sys("このラウンドで やられた回数", 12, 178, 10, "g"); DS.sys(d + " 回", 180, 175, 14, d ? "o" : "w");
    DS.sys("ぜんぶで " + save.total + " 回", 12, 194, 10, "w");
    DS.sys("いちばん先： " + key((save.far / 4) | 0, save.far % 4), 180, 194, 10, "w");
    if (flash > 0) flash--;
  }

  function drawRecord(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    DS.frame(4, 22, 312, 162, "w");
    DS.sys("ラウンドごとの やられた回数（緑＝クリア）", 12, 27, 10, "y");
    for (var r = 0; r < 4; r++) DS.sys("R" + (r + 1), 78 + r * 60, 42, 10, "g", "center");
    for (var a = 0; a < 8; a++) {
      var y = 56 + a * 15;
      DS.sys("AREA " + (a + 1), 12, y, 10, a === V.area ? "y" : "g");
      for (var r2 = 0; r2 < 4; r2++) {
        var k = key(a, r2), cur = a === V.area && r2 === V.round, d = save.deaths[k] || 0;
        var txt = save.seen[k] || d ? d + " 回" : "--";
        DS.sys(txt, 78 + r2 * 60, y, 10, save.clear[k] ? "n" : d ? "o" : save.seen[k] ? "w" : "d", "center");
        if (cur) box(52 + r2 * 60, y - 2, 52, 14, "y");
      }
    }
    DS.sys("やられた回数（合計） " + save.total, 12, 190, 10, "w");
    DS.button("reset", 190, 188, 126, 22, "", resetArm > 0, "g"); DS.sys(resetArm > 0 ? "もう一度押すと消えます" : "記録を消す", 253, 193, 10, resetArm > 0 ? "y" : "g", "center");
    if (resetArm > 0) resetArm--;
  }

  function drawTips(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    DS.frame(W - 104, 21, 102, 19, save.tips ? "y" : "w", save.tips ? "#302800" : "#000");
    DS.sys(save.tips ? "見せている" : "かくしている", W - 53, 25, 10, save.tips ? "y" : "w", "center"); DS.hit("tips", W - 104, 20, 102, 21);
    DS.sys("まめちしき", 8, 25, 11, "y");
    if (!save.tips) { DS.sysWrap("自力で遊びたいとき用に かくしてあります．右上のボタンで見せる／かくすを切りかえます．", 12, 80, 296, 11, "g", 16); return; }
    var y = 46;
    TIPS.forEach(function (t) { DS.sys("・", 6, y, 10, "y"); y += DS.sysWrap(t, 18, y, 294, 10, "w", 13) * 13 + 3; });
  }

  DS.start({
    init: function (V) {
      var d = { area: 0, round: 0, lives: 3, energy: 10, etick: 255, weapon: 0, skate: 0, bonus: 0, dying: 0, mode: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) { [drawMain, drawRecord, drawTips][tab](V); header(V); DS.tabs(TABS, tab); },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "tips") { save.tips = save.tips ? 0 : 1; persist(); }
      else if (id === "reset") {
        if (resetArm > 0) { save.deaths = {}; save.clear = {}; save.seen = {}; save.total = 0; save.far = 0; persist(); resetArm = 0; }
        else resetArm = 45;
      }
    }
  });
})();
