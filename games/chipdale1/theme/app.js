/* チップとデールの大作戦 2画面目（土台は kit.js）
 *  じょうたい … ハート，のこり，花と星（1UP まであと何個），いま持っている物と使い方のコツ
 *  ゾーン     … ゾーン 0〜J の進み具合（クリア済み・いまいる所）とやられた回数
 *  きろく     … ゾーンごとのやられた回数
 * 読むだけで，ゲームのメモリへは書かない．
 */
(function () {
  "use strict";
  var CFG = {
    key: "chipdale1_ds",
    zones: ["0", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J"],
    heartTile: 0x2B, iconTile: 0x28, maxHearts: 3,
    // 持っている物：物体の絵の番号（$420＋枠番号）→ 名前とコツ
    items: {
      0x22: ["木箱", "投げて敵をたおす．下を押すと箱の中にかくれて，さわった敵をはね返す"],
      0x2D: ["木箱", "投げて敵をたおす．下を押すと箱の中にかくれて，さわった敵をはね返す"],
      0x26: ["りんご", "重いので動きがにぶくなる．投げると強い"]
    },
    cleared: function (V, z) { return z < 8 ? (V.clr0 >> z) & 1 : (V.clr1 >> (z - 8)) & 1; },
    flowerStep: function (V) { return V.two ? 50 : 100; },   // 花：この数ごとに 1UP の星が出てくる
    starStep: function (V) { return V.two ? 10 : 20; },      // 星：この数ごとに残りが 1 増える
    defaults: { icy: 16, ic: 0x28, hy1: 24, ht1: 0x2B, hy2: 24, ht2: 0x2B, hy3: 24, ht3: 0x2B, f100: 0x80, f10: 0x80, f1: 0x80, s10: 0x80, s1: 0x80,
      l10: 0x80, l1: 0x82, zone: 0, clr0: 0, clr1: 0, two: 0, map: 0, act: 0, held: 0, inv: 0 }
  };
  var K = KIT, Z = CFG.zones;
  function dg(v) { return v >= 0x80 && v <= 0x89 ? v - 0x80 : 0; }
  function hud(V) { return V.ic === CFG.iconTile && V.icy < 0xF0; }
  function hearts(V) {
    var n = 0;
    for (var i = 1; i <= CFG.maxHearts; i++) if (V["ht" + i] === CFG.heartTile && V["hy" + i] < 0xF0) n++;
    return n;
  }
  function flowers(V) { return dg(V.f100) * 100 + dg(V.f10) * 10 + dg(V.f1); }
  function stars(V) { return dg(V.s10) * 10 + dg(V.s1); }
  function lives(V) { return dg(V.l10) * 10 + dg(V.l1); }
  function left(n, step) { return step - (n % step); }
  function heldItem(V) {
    if (!(V.held & 0x80)) return null;
    var a = V["a" + (V.held & 15)];
    return CFG.items[a] || ["なにか（番号 " + a.toString(16).toUpperCase() + "）", "B で投げる．上を押しながらだと真上へ"];
  }
  function gauge(x, y, w, n, step, c) {
    DS.rect(x, y, w, 8, "#303030"); DS.rect(x, y, Math.round(w * (n % step) / step), 8, c);
  }
  function drawStatus(V) {
    var on = K.playing(), h = hearts(V);
    K.panel(2, 24, 316, 40, "ハート");
    K.hearts(62, 33, on ? h : 0, CFG.maxHearts, h <= 1 && K.blink() ? "y" : "r", 3);
    if (on && V.inv && V.act !== 9) DS.sys("むてき中", 62 + CFG.maxHearts * 24 + 8, 38, 11, "c");
    else if (on && h === 1) DS.sys("あと1回で やられる！", 62 + CFG.maxHearts * 24 + 8, 38, 11, K.blink(3) ? "r" : "y");
    DS.sys("のこり", 262, 29, 10, "c"); DS.sys("× " + lives(V), 262, 43, 13, "w");
    // 花と星
    var f = flowers(V), s = stars(V), fs = CFG.flowerStep(V), ss = CFG.starStep(V);
    K.panel(2, 66, 316, 62, "1UP まで");
    DS.sys("花", 12, 84, 12, "p"); DS.sys(String(f), 70, 84, 12, "w", "right"); gauge(78, 87, 84, f, fs, "p");
    DS.sys("あと " + left(f, fs) + " 個で 1UP の星が出る", 170, 85, 10, left(f, fs) <= 5 ? "y" : "w");
    DS.sys("星", 12, 104, 12, "y"); DS.sys(String(s), 70, 104, 12, "w", "right"); gauge(78, 107, 84, s, ss, "y");
    DS.sys("あと " + left(s, ss) + " 個で のこり＋1", 170, 105, 10, left(s, ss) <= 3 ? "y" : "w");
    // 持っている物
    var it = heldItem(V);
    K.panel(2, 130, 316, VB() - 132, "持っている物");
    if (!on) DS.sys("―", 90, 135, 11, "g");
    else if (it) { DS.sys(it[0], 90, 134, 12, "y"); DS.sysWrap(it[1], 12, 153, 296, 10, "w", 14); }
    else { DS.sys("なし", 90, 134, 12, "g"); DS.sysWrap("箱やりんごの前で B を押すと持ち上げる．もう一度 B で投げる", 12, 153, 296, 10, "g", 14); }
  }
  function VB() { return K.VB; }
  function drawZones(V) {
    var cur = V.zone, on = K.playing() || V.map;
    K.panel(2, 24, 316, 104, "ゾーンの進み具合");
    for (var i = 0; i < Z.length; i++) {
      var row = i < 8 ? 0 : 1, col = i < 8 ? i : i - 8, x = 10 + col * 38, y = 42 + row * 42, cl = CFG.cleared(V, i), here = on && cur === i && !V.map;
      DS.frame(x, y, 34, 36, here ? "y" : cl ? "n" : "g", here ? "#3a2800" : cl ? "#0c2c0c" : "#000");
      DS.sys(Z[i], x + 17, y + 4, 14, here ? "y" : cl ? "n" : "w", "center");
      DS.sys(cl ? "クリア" : here ? "いま" : "", x + 17, y + 22, 8, here ? (K.blink() ? "y" : "o") : "n", "center");
      var d = K.save.deaths[i]; if (d) DS.sys("×" + d, x + 31, y + 4, 8, "r", "right");
    }
    var n = 0; for (var j = 0; j < Z.length; j++) n += CFG.cleared(V, j);
    DS.sys("クリアしたゾーン " + n + " / " + (Z.length - 1) + "（J は最後）", 132, 92, 10, "w");
    DS.sys(V.map ? "地図でゾーンをえらんでいます" : "", 132, 106, 10, "c");
    K.panel(2, 130, 316, VB() - 132, "メモ");
    DS.sysWrap(CFG.memo, 12, 147, 296, 10, "w", 14);
  }
  CFG.memo = CFG.memo || "ゾーン 0 のあとは地図で行き先をえらべます（下＝A，左＝B）．赤い数字は そのゾーンでやられた回数です．";
  K.start({
    key: CFG.key, stageWord: "ゾーン", defaults: CFG.defaults,
    stages: Z.map(function (z) { return "ゾーン " + z; }),
    stage: function (V) { return V.zone; },
    playing: function (V) { return hud(V) && !V.map; },
    lives: lives,
    head: function (V) { return [["ゾーン " + (Z[V.zone] || "?"), "y"], ["のこり " + lives(V), "w"], ["花 " + flowers(V), "p"], ["星 " + stars(V), "y"], [V.two ? "2人プレイ" : "", "c"]]; },
    tabs: [{ name: "じょうたい", draw: drawStatus }, { name: "ゾーン", draw: drawZones }],
    record: function () { return [["いちばん進んだゾーン", Z[K.save.reached]]]; }
  });
})();
