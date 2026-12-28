/* マイティボンジャック 2画面目（読むだけ．メモリへは書かない）
 *  パワー   … マイティコインの数，マイティパワーの段階と「あと何回ジャンプすると1段さがるか」，取りすぎの警告
 *  ラウンド … いまのラウンド（部屋番号から割り出す）と部屋の種類，王家の間で取ったボム，拷問部屋の残り回数，王家の間 16 部屋の記録
 *  きろく   … やられた回数，コインと時間のいちばん多かった値，見つけた小部屋，拷問部屋へ送られた回数など
 * 文字はすべて本体フォント．部屋番号→ラウンドの表は build.py が ROM から作る（assets/data.js）．
 */
(function () {
  "use strict";
  var W = 320, H = 240, TAB_H = 26, VIEW_B = H - TAB_H;
  var TABS = ["パワー", "ラウンド", "きろく"], tab = +(DS.q.get("tab") || 0);
  var DATA = window.MBJ_DATA || { round: {}, kind: {}, side: [] };
  // マイティパワーの段階：色と，$03E1（ジャンプの残り回数）がこの値まで減ると1段さがる（実測：緑は 30 まで，オレンジは 20 まで，青は 1 まで）
  var LV = [
    { name: "ふつう", col: "#f8f8f8", base: 0, note: "コインを使う（B ボタン）と 1段あがる" },
    { name: "青", col: "#3cbcfc", base: 0, note: "オレンジ色の宝箱を開けられる" },
    { name: "オレンジ", col: "#fca044", base: 19, note: "どの宝箱も さわるだけで開く" },
    { name: "緑", col: "#58d854", base: 29, note: "敵がしばらく コインに変わる" }
  ];
  var COIN_MAX = 9, TIME_ADD = 10, TIME_LIMIT = 100, ROUNDS = 17, PALACES = 16, TORTURE = 0xAC;
  var KIND = { P: "王家の間", T: "拷問部屋", F: "最後の部屋", S: "小部屋", C: "通路" };
  function fresh() { return { deaths: 0, maxCoins: 0, maxTime: 0, powerUps: 0, nearMiss: 0, palaces: [], sides: [], torture: 0, maxRound: 0, maxBombs: 0 }; }
  var save = DS.load("mightybombjack_ds", null) || fresh();
  (function () { var f = fresh(); for (var k in f) if (!(k in save)) save[k] = f[k]; })();
  var last = null, confirmReset = 0;

  function persist() { DS.save("mightybombjack_ds", save); }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function running(V) { return V.lives > 0 && V.lives < 100 && V.power <= 3; }
  function time(V) { return bcd(V.time); }
  function left(V) { return Math.max(0, V.jumps - LV[V.power].base); }       // いまの段階があと何回のジャンプで終わるか
  function kind(V) { return DATA.kind[V.room] || ""; }
  function isPalace(V) { return V.room >= 0x90 && V.room <= 0x9F; }
  function inTorture(V) { return V.room === TORTURE; }
  function round(V) {                                                      // 0＝分からない
    if (isPalace(V)) return V.room - 0x8F;
    if (inTorture(V)) return 0;
    return DATA.round[V.room] || 0;
  }

  function update(V, first) {
    if (!running(V)) { last = null; return; }
    var t = time(V), ch = false, r = round(V);
    if (last) {
      if (V.lives === last.lives - 1) { save.deaths++; ch = true; }
      if (V.power > last.power) { save.powerUps++; ch = true; }
      if (V.coins >= COIN_MAX && last.coins < COIN_MAX) { save.nearMiss++; ch = true; }
      if (inTorture(V) && last.room !== TORTURE) { save.torture++; ch = true; }
    }
    if (V.coins > save.maxCoins && V.coins < 100) { save.maxCoins = V.coins; ch = true; }
    if (t > save.maxTime) { save.maxTime = t; ch = true; }
    if (V.mode === 5) {                                                    // 操作できる場面のときだけ部屋を記録する
      if (isPalace(V)) {
        var n = V.room - 0x90;
        if (save.palaces.indexOf(n) < 0) { save.palaces.push(n); ch = true; }
        if (V.bombs > save.maxBombs && V.bombs < 30) { save.maxBombs = V.bombs; ch = true; }
      }
      if (kind(V) === "S" && save.sides.indexOf(V.room) < 0) { save.sides.push(V.room); ch = true; }
      if (r > save.maxRound) { save.maxRound = r; ch = true; }
    }
    if (ch) persist();
    last = { lives: V.lives, power: V.power, coins: V.coins, room: V.room };
  }

  function tabs() {
    var n = TABS.length, w = W / n, y = VIEW_B;
    for (var i = 0; i < n; i++) {
      var x = Math.round(i * w), x2 = Math.round((i + 1) * w), on = i === tab;
      DS.rect(x, y, x2 - x, TAB_H, on ? "#fff" : "#000"); DS.rect(x, y, x2 - x, 1, "#fff"); DS.rect(x, y, 1, TAB_H, "#fff"); DS.rect(x2 - 1, y, 1, TAB_H, "#fff");
      DS.sys(TABS[i], (x + x2) / 2, y + 7, 12, on ? "k" : "w", "center");
      DS.hit("tab:" + i, x, y, x2 - x, TAB_H);
    }
  }
  function header(V) {
    DS.rect(0, 0, W, 22, "#000"); DS.rect(0, 21, W, 1, "g");
    if (!running(V)) { DS.sys("マイティボンジャック", 6, 5, 11, "g"); return; }
    var t = time(V), blink = (DS.tick >> 2) & 1, r = round(V);
    DS.sys("R", 4, 6, 9, "g"); DS.sys(inTorture(V) ? "拷問" : r ? "" + r : "?", 13, 3, inTorture(V) ? 11 : 14, inTorture(V) ? "r" : "y");
    DS.sys("タイム", 46, 6, 9, "g"); DS.sys("" + t, 78, 3, 14, t <= 10 ? (blink ? "r" : "y") : t + TIME_ADD >= TIME_LIMIT ? "o" : "w");
    DS.sys("コイン", 112, 6, 9, "g"); DS.sys("" + V.coins, 144, 3, 14, V.coins >= COIN_MAX ? (blink ? "r" : "y") : V.coins >= 7 ? "o" : "w");
    DS.sys("のこり", 170, 6, 9, "g"); DS.sys("×" + V.lives, 202, 3, 14, "w");
    DS.sys("シークレット", 240, 6, 9, "g"); DS.sys("" + V.secret, 304, 3, 14, "c");
  }
  function warnings(V) {
    var out = [], t = time(V);
    if (V.coins >= COIN_MAX) out.push(["r", "コインが 9 枚！ 次の 1 枚を取ると 拷問部屋行き"]);
    else if (V.coins >= 7) out.push(["o", "コインは 9 枚まで．あと " + (COIN_MAX - V.coins) + " 枚で上限"]);
    if (t + TIME_ADD >= TIME_LIMIT) out.push(["r", "タイム " + t + "！ 時間のアイテムを取ると 拷問部屋行き"]);
    else if (t >= 80) out.push(["o", "タイムは 100 になると拷問部屋．時間のアイテムはあと 1 個まで"]);
    return out;
  }

  function drawPower(V) {
    DS.rect(0, 22, W, VIEW_B - 22, "#000");
    if (!running(V)) { DS.frame(4, 25, 312, 186, "w"); DS.sys("ゲームを始めると 表示されます", W / 2, 110, 11, "g", "center"); return; }
    // コイン
    DS.frame(2, 24, 316, 48, "w");
    DS.sys("マイティコイン", 10, 28, 11, "y");
    for (var i = 0; i < COIN_MAX; i++) {
      var x = 12 + i * 22, has = i < V.coins;
      DS.g.fillStyle = has ? (i >= 6 ? "#fca044" : "#f8d878") : "#303030"; DS.g.beginPath(); DS.g.arc(x + 8, 54, 8, 0, 6.3); DS.g.fill();
      if (has) DS.sys("M", x + 8, 48, 10, "k", "center");
    }
    DS.sys(V.coins + " / " + COIN_MAX, 308, 46, 13, V.coins >= COIN_MAX ? "r" : "w", "right");
    // パワー
    DS.frame(2, 74, 316, 70, "w");
    DS.sys("マイティパワー", 10, 78, 11, "y");
    for (var k = 0; k < 4; k++) {
      var bx = 10 + k * 76, on = V.power === k;
      DS.rect(bx, 94, 70, 20, on ? LV[k].col : "#202020"); DS.rect(bx + 1, 95, 68, 18, on ? LV[k].col : "#000");
      DS.sys(LV[k].name, bx + 35, 98, 11, on ? "k" : "g", "center");
    }
    if (V.power > 0) {
      var n = left(V);
      DS.sys("あと " + n + " 回ジャンプすると 1段さがる", 10, 116, 11, n <= 3 ? ((DS.tick >> 2) & 1 ? "r" : "y") : "w");
      DS.sys(LV[V.power].note, 10, 130, 9, "g");
    } else DS.sys(LV[0].note + "（いまコイン " + V.coins + " 枚）", 10, 120, 10, V.coins ? "c" : "g");
    // 警告
    var ws = warnings(V), any = ws.length > 0, red = any && ws[0][0] === "r";
    if (inTorture(V)) { tortureBox(V, 146); return; }
    DS.frame(2, 146, 316, 66, red ? ((DS.tick >> 3) & 1 ? "r" : "y") : any ? "o" : "g", red ? "#300000" : "#000");
    DS.sys("取りすぎの注意", 10, 150, 11, any ? "y" : "g");
    if (!any) { DS.sys("コイン 10 枚め，またはタイム 100 以上で 拷問部屋へ送られます", 10, 168, 9, "g"); DS.sys("いまは だいじょうぶ（コイン " + V.coins + "，タイム " + time(V) + "）", 10, 184, 10, "n"); }
    else ws.forEach(function (w, i) { DS.sys(w[1], 10, 168 + i * 18, 11, w[0]); });
  }
  function tortureBox(V, y) {
    var n = bcd(V.tleft);
    DS.frame(2, y, 316, 66, "r", "#300000");
    DS.sys("拷問部屋", 10, y + 4, 11, "r");
    DS.sys("あと", 10, y + 30, 11, "w"); DS.sys("" + n, 60, y + 20, 26, "y", "center"); DS.sys("回 ジャンプすると 出られる", 86, y + 30, 11, "w");
    DS.sys("ジャンプするたびに 1 ずつ減ります（はじめは 49）", 10, y + 50, 9, "g");
  }

  function drawRound(V) {
    DS.rect(0, 22, W, VIEW_B - 22, "#000");
    DS.frame(2, 24, 316, 84, "w");
    if (!running(V)) DS.sys("ゲームを始めると いまのラウンドが出ます", W / 2, 58, 11, "g", "center");
    else if (inTorture(V)) tortureBox(V, 34);
    else {
      var r = round(V), k = kind(V);
      DS.sys("ラウンド", 10, 30, 11, "y"); DS.sys(r ? "" + r : "?", 84, 26, 26, "w", "center"); DS.sys("/ " + ROUNDS, 104, 38, 11, "g");
      DS.sys(KIND[k] || "？", 308, 30, 13, k === "P" ? "y" : k === "S" ? "c" : "w", "right");
      DS.sys("部屋番号 $" + ("0" + V.room.toString(16).toUpperCase()).slice(-2), 308, 48, 9, "g", "right");
      // ラウンドの進みぐあい
      for (var i = 1; i <= ROUNDS; i++) {
        var x = 10 + (i - 1) * 17.6, cur = i === r;
        DS.rect(x, 62, 15, 8, cur ? "#f8d878" : i < r ? "#58d854" : "#303030");
      }
      if (k === "P") {
        DS.sys("王家の間 " + (V.room - 0x8F) + "： 取ったボム " + V.bombs + " 個（うち火のついたボム " + V.fire + " 個）", 10, 76, 10, "y");
        DS.sys("ここではマイティパワーは ふつうに戻ります", 10, 92, 9, "g");
      } else if (k === "F") DS.sys("ピラミッドのいちばん奥．王家の間 16 部屋をぬけた先です", 10, 80, 10, "c");
      else if (k === "S") DS.sys("通路からわきに入った 1 画面の部屋です", 10, 80, 10, "c");
      else if (r && r <= PALACES) DS.sys("この通路の先に 王家の間 " + r + " があります", 10, 80, 10, "g");
      else if (r === ROUNDS) DS.sys("王家の間はすべてぬけました．あとは最後の部屋へ", 10, 80, 10, "g");
    }
    // 王家の間の記録
    DS.frame(2, 110, 316, 102, "w");
    DS.sys("王家の間の記録（入ったことのある部屋）", 10, 114, 11, "y");
    DS.sys(save.palaces.length + " / " + PALACES, 308, 114, 11, "c", "right");
    for (var n = 0; n < PALACES; n++) {
      var px = 12 + (n % 8) * 37, py = 134 + (n >> 3) * 30, got = save.palaces.indexOf(n) >= 0, here = running(V) && V.room === 0x90 + n;
      DS.rect(px, py, 33, 24, here ? "#f8d878" : got ? "#58d854" : "#404040"); DS.rect(px + 1, py + 1, 31, 22, here ? "#403000" : got ? "#002800" : "#000");
      DS.sys("" + (n + 1), px + 16, py + 5, 12, here ? "y" : got ? "n" : "g", "center");
    }
    DS.sys("見つけた小部屋 " + save.sides.length + " / " + DATA.side.length + "    拷問部屋 " + save.torture + " 回", 10, 196, 10, "w");
  }

  function drawRecord(V) {
    DS.rect(0, 22, W, VIEW_B - 22, "#000");
    DS.frame(4, 25, 312, 152, "w");
    DS.sys("きろく", 12, 28, 11, "y");
    var rows = [["いちばん進んだラウンド", save.maxRound ? save.maxRound + " / " + ROUNDS : "—"], ["入った王家の間", save.palaces.length + " / " + PALACES],
                ["王家の間で取ったボムの最多", save.maxBombs + " 個"], ["見つけた小部屋", save.sides.length + " / " + DATA.side.length],
                ["拷問部屋へ送られた回数", save.torture], ["やられた回数", save.deaths], ["マイティパワーを上げた回数", save.powerUps],
                ["コインの最多 ／ タイムの最多", save.maxCoins + " 枚 ／ " + save.maxTime], ["コインが 9 枚になった回数", save.nearMiss]];
    rows.forEach(function (r, i) { DS.sys(r[0], 16, 44 + i * 14, 10, "w"); DS.sys("" + r[1], 300, 44 + i * 14, 11, "c", "right"); });
    DS.frame(226, 182, 86, 26, confirmReset ? "r" : "g");
    DS.sys(confirmReset ? "もう一度で消去" : "記録を消す", 269, 189, 10, confirmReset ? "r" : "g", "center");
    DS.hit("reset", 226, 182, 86, 26);
  }

  DS.dbg = function () { return save; };
  DS.start({
    assets: {},
    init: function (V) {
      var d = { time: 0, power: 0, jumps: 0, coins: 0, lives: 0, secret: 0, mode: 0, room: 0, palace: 0, tflag: 0, tleft: 0, bombs: 0, fire: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) { [drawPower, drawRound, drawRecord][tab](V); header(V); tabs(); },
    tap: function (id) {
      if (id !== "reset") confirmReset = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "reset") {
        if (confirmReset) { save = fresh(); persist(); confirmReset = 0; }
        else confirmReset = 1;
      }
    }
  });
})();
