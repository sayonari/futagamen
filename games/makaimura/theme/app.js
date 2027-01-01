/* 魔界村 2画面目
 *  ブキ   … 武器5種のボタン（タッチで持ち替え），鎧，十字架の注意
 *  マップ … ステージ7つの進み具合と，歩いた画面の自動地図（やられた場所つき）
 *  きろく … ステージごとのやられた回数など
 * 武器の持ち替え：$0553（絵の色）→ $C5+プレイヤー番号（やられたあとに戻る控え）→ $053A（いまの武器）の順に書く．
 * 文字はすべて本体フォント（このゲームの字は CHR-RAM に送られるので下画面からは使えない）．
 */
(function () {
  "use strict";
  var ITEM5 = DS.tag === "us" ? "盾" : "十字架";      // 5 つめの武器は，米国版では盾の絵（はたらきは同じ）
  var W = 320, H = 240, TAB_H = 26, VIEW_B = H - TAB_H;
  var TABS = ["ブキ", "マップ", "きろく"], tab = +(DS.q.get("tab") || 0);
  // $053A の値，絵の色（$0553），名前，ひとこと
  var WP = [
    { id: 0x40, pal: 0, name: "ヤリ", note: "まっすぐ飛ぶ．2発まで" },
    { id: 0x42, pal: 0, name: "短剣", note: "速くて連射がきく" },
    { id: 0x44, pal: 2, name: "たいまつ", note: "山なりに飛び，地面で燃える" },
    { id: 0x36, pal: 1, name: "オノ", note: "山なりに飛び，敵をつらぬく" },
    { id: 0x4F, pal: 0, name: ITEM5, note: "近くまでしか飛ばない．敵の弾を消せる" }
  ];
  var CROSS = 0x4F;
  var STAGE_NAME = ["墓場と森", "氷の塔と町", "洞窟", "火の橋", "魔王の城・下", "魔王の城・上", "大魔王の間"];
  var AREA_STAGE = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 5, 6];       // エリア番号 → ステージ（ROM の表 $CC72 と同じ並び）
  var save = DS.load("makaimura_ds", null) || {};
  if (!save.deaths) save = { deaths: [0, 0, 0, 0, 0, 0, 0], seen: {}, spots: {}, swaps: 0, reached: 0, back: 0 };
  var msg = "", msgT = 0, lastLives = -1, lastPl = -1, lastStage = -1, armor = true, lastPos = null, confirmReset = 0;

  function persist() { DS.save("makaimura_ds", save); }
  function say(s) { msg = s; msgT = 45; }
  function widx(id) { for (var i = 0; i < WP.length; i++) if (WP[i].id === id) return i; return -1; }
  function playing(V) { return V.mode === 3 && widx(V.weapon) >= 0; }
  function lives(V) { return V.pl ? V.lives2 : V.lives1; }
  function loops(V) { return V.pl ? V.loop2 : V.loop1; }
  function stage(V) { return Math.max(0, Math.min(6, V.stage)); }
  function time(V) { return V.tm * 60 + V.ts10 * 10 + V.ts1; }
  function skey(V) { return "s" + stage(V); }

  // ---- 武器の持ち替え ----
  function swap(V, i) {
    var w = WP[i];
    if (!playing(V)) { say("いまは 持ち替えられません"); return; }
    if (V.demo) { say("デモ中は 持ち替えられません"); return; }
    if (V.weapon === w.id) { say("もう " + w.name + " を持っています"); return; }
    DS.writes([[0x553, w.pal], [0xC5 + (V.pl ? 1 : 0), w.id], [0x53A, w.id]]);
    save.swaps++; persist(); say(w.name + " に 持ち替えた！");
  }

  function update(V, first) {
    if (V.demo) { lastLives = -1; return; }             // デモ画面の値は記録しない
    var on = playing(V), st = stage(V);
    // 鎧：プレイヤー（枠0）のフラグのビット5 が立っていれば はだか．
    // 絵を描く処理の途中では枠0 と枠3 が入れ替わっているので，絵の番号が自機のもの（$36 未満）になっている側を見る
    if (on) {
      if (V.s0 < 0x36 && (V.f0 & 0x80)) armor = !(V.f0 & 0x20);
      else if (V.s3 < 0x36 && (V.f3 & 0x80)) armor = !(V.f3 & 0x20);
    }
    // やられた回数
    var lv = lives(V);
    if (lastPl === V.pl && lastLives >= 0 && lv === lastLives - 1) {
      save.deaths[lastStage >= 0 ? lastStage : st]++;
      if (lastPos) { var k = "s" + lastPos.st, a = save.spots[k] || (save.spots[k] = []); a.push([lastPos.x, lastPos.y]); if (a.length > 40) a.shift(); }
      persist();
    }
    lastLives = lv; lastPl = V.pl;
    if (on) {
      // 歩いた画面の記録（世界は 画面＝256×256 ドットのマス目）
      var m = save.seen[skey(V)] || (save.seen[skey(V)] = {}), c = V.xh + "," + V.yh;
      if (!m[c]) { m[c] = 1; persist(); }
      if (lastStage >= 0 && st === 4 && lastStage === 5) { save.back++; persist(); say(ITEM5 + "がなく ステージ5へ 戻された…"); }
      if (st > save.reached) { save.reached = st; persist(); }
      lastStage = st; lastPos = { st: st, x: V.xh * 256 + V.xl, y: V.yh * 256 + V.yl };
    }
  }

  // ---- 描画の部品 ----
  function tabs() {
    var n = TABS.length, w = W / n, y = VIEW_B, g = DS.g;
    for (var i = 0; i < n; i++) {
      var x = Math.round(i * w), x2 = Math.round((i + 1) * w), on = i === tab;
      DS.rect(x, y, x2 - x, TAB_H, on ? "#fff" : "#000"); DS.rect(x, y, x2 - x, 1, "#fff"); DS.rect(x, y, 1, TAB_H, "#fff"); DS.rect(x2 - 1, y, 1, TAB_H, "#fff");
      DS.sys(TABS[i], (x + x2) / 2, y + 7, 12, on ? "k" : "w", "center");
      DS.hit("tab:" + i, x, y, x2 - x, TAB_H);
    }
  }
  function header(V) {
    var on = playing(V), t = time(V), st = stage(V);
    DS.rect(0, 0, W, 22, "#000"); DS.rect(0, 21, W, 1, "g");
    DS.sys("ステージ" + (st + 1), 4, 5, 11, "y");
    if (loops(V) > 0) DS.sys((loops(V) + 1) + "周目", 62, 6, 9, "o");
    var low = on && t <= 30;
    DS.sys("タイム", 104, 6, 9, "g"); DS.sys(V.tm + ":" + V.ts10 + V.ts1, 136, 4, 13, low && (DS.tick >> 2) & 1 ? "r" : low ? "y" : "w");
    DS.sys("残り", 180, 6, 9, "g"); DS.sys("×" + Math.max(0, lives(V) - 1), 202, 4, 13, "w");
    DS.sys("ヨロイ", 240, 6, 9, "g");
    DS.sys(armor ? "あり" : "なし", 276, 4, 13, armor ? "c" : (DS.tick >> 2) & 1 ? "r" : "y");
  }
  function icon(i, x, y, s) { DS.g.drawImage(DS.img.items, i * 24, 0, 24, 16, x, y, 24 * s, 16 * s); }
  function needCross(V) { return (stage(V) === 4 || stage(V) === 5) && V.weapon !== CROSS; }      // 調べられるのは ステージ6 の終わりだけ．ステージ7 に入ったあとは注意を出さない

  function drawWeapon(V) {
    var cur = widx(V.weapon), bw = 62, by = 28;
    for (var i = 0; i < 5; i++) {
      var x = 2 + i * 63.2 | 0, on = i === cur;
      DS.frame(x, by, bw, 62, on ? "y" : i === 4 ? "c" : "w", on ? "#3a2800" : "#000");
      icon(i, x + 7, by + 8, 2);
      DS.sys(WP[i].name, x + bw / 2, by + 44, 11, on ? "y" : "w", "center");
      DS.hit("w:" + i, x, by, bw, 62);
    }
    // 説明の枠
    DS.frame(2, 94, 316, 62, "w");
    if (armor) DS.g.drawImage(DS.img.arthur, 0, 0, 32, 40, 8, 102, 32, 40);
    else { DS.sys("はだか", 24, 108, 10, (DS.tick >> 2) & 1 ? "r" : "y", "center"); DS.sys("次で アウト", 26, 124, 8, "w", "center"); }
    if (msgT > 0) DS.sys(msg, 50, 104, 12, "y");
    else if (cur >= 0) { DS.sys("いまの武器：" + WP[cur].name, 50, 100, 12, "y"); DS.sys(WP[cur].note, 50, 118, 10, "w"); DS.sys("上のボタンをタッチすると その武器に持ち替えます", 50, 136, 9, "g"); }
    else { DS.sys("ゲームが始まると 武器が表示されます", 50, 104, 11, "g"); DS.sys("上のボタンをタッチすると その武器に持ち替えます", 50, 124, 9, "g"); }
    // 十字架の注意
    var warn = needCross(V) && playing(V);
    DS.frame(2, 158, 316, 54, warn ? ((DS.tick >> 3) & 1 ? "r" : "y") : "g", warn ? "#300000" : "#000");
    icon(4, 8, 168, 2);
    DS.sys(warn ? ITEM5 + "を持っていません！" : ITEM5 + "について", 62, 162, 11, warn ? "y" : "c");
    DS.sys("ステージ6 の最後は " + ITEM5 + "を持っていないと", 62, 178, 9, "w");
    DS.sys("先へ進めず，ステージ5 の最初へ戻されます", 62, 191, 9, "w");
  }

  function drawMap(V) {
    var st = stage(V), g = DS.g, i;
    DS.rect(0, 22, W, VIEW_B - 22, "#000");
    // ステージ7つ
    for (i = 0; i < 7; i++) {
      var x = 3 + i * 45, cur = i === st, d = save.deaths[i];
      DS.frame(x, 25, 43, 34, cur ? "y" : i <= save.reached ? "w" : "d", cur ? "#3a2800" : "#000");
      DS.sys("" + (i + 1), x + 21, 27, 13, cur ? "y" : i <= save.reached ? "w" : "g", "center");
      DS.sys(d ? "×" + d : "−", x + 21, 44, 9, d ? "r" : "d", "center");
    }
    // エリア（再開地点）14か所の点
    for (i = 0; i < 14; i++) {
      var ax = 3 + AREA_STAGE[i] * 45, n = 0, k = 0, j;
      for (j = 0; j < 14; j++) if (AREA_STAGE[j] === AREA_STAGE[i]) { if (j < i) k++; n++; }
      DS.rect(ax + 4 + k * 9, 61, 7, 3, i === V.area && playing(V) ? "y" : i < V.area ? "n" : "d");
    }
    DS.sys("ステージ" + (st + 1) + "  " + STAGE_NAME[st], 6, 68, 11, "y");
    DS.sys("歩いた画面の地図（自動で記録）", 314, 70, 9, "g", "right");
    // 自動地図
    var m = save.seen[skey(V)] || {}, cells = [], x0 = 99, x1 = -1, y0 = 99, y1 = -1;
    for (var c in m) { var p = c.split(","), cx = +p[0], cy = +p[1]; cells.push([cx, cy]); x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy); }
    var bx = 4, by = 84, bw = 312, bh = VIEW_B - by - 3;
    DS.frame(bx, by, bw, bh, "w", "#080810");
    if (!cells.length) { DS.sys("ゲームを進めると，歩いた画面がここに並びます", W / 2, by + bh / 2 - 6, 10, "g", "center"); return; }
    var nx = x1 - x0 + 1, ny = y1 - y0 + 1, cs = Math.max(6, Math.min(40, Math.floor((bw - 12) / nx), Math.floor((bh - 12) / ny)));
    var ox = bx + ((bw - nx * cs) >> 1), oy = by + ((bh - ny * cs) >> 1);
    cells.forEach(function (e) { DS.rect(ox + (e[0] - x0) * cs, oy + (e[1] - y0) * cs, cs - 1, cs - 1, "#2c4a2c"); DS.rect(ox + (e[0] - x0) * cs + 1, oy + (e[1] - y0) * cs + 1, cs - 3, cs - 3, "#1c301c"); });
    (save.spots[skey(V)] || []).forEach(function (s) {
      var sx = ox + (s[0] / 256 - x0) * cs, sy = oy + (s[1] / 256 - y0) * cs;
      if (sx < bx + 3 || sx > bx + bw - 6 || sy < by + 3 || sy > by + bh - 6) return;
      DS.sys("×", sx, sy - 5, 9, "r", "center");
    });
    if (playing(V)) {
      var px = ox + ((V.xh * 256 + V.xl) / 256 - x0) * cs, py = oy + ((V.yh * 256 + V.yl) / 256 - y0) * cs, b = (DS.tick >> 2) & 1;
      DS.rect(Math.round(px) - 2, Math.round(py) - 2, 5, 5, b ? "#fff" : "r"); DS.rect(Math.round(px) - 1, Math.round(py) - 1, 3, 3, b ? "r" : "#fff");
    }
  }

  function drawRecord(V) {
    DS.rect(0, 22, W, VIEW_B - 22, "#000");
    DS.frame(4, 25, 312, 122, "w");
    DS.sys("ステージごとの やられた回数", 12, 30, 11, "y");
    var total = 0;
    for (var i = 0; i < 7; i++) {
      var y = 48 + i * 13, cur = i === stage(V), d = save.deaths[i]; total += d;
      DS.sys((i + 1) + "  " + STAGE_NAME[i], 14, y, 10, cur ? "y" : i <= save.reached ? "w" : "g");
      DS.rect(140, y + 3, Math.min(120, d * 6), 6, "r");
      DS.sys(d + " 回", 306, y, 10, d ? "w" : "g", "right");
    }
    DS.frame(4, 149, 312, 62, "w");
    DS.sys("やられた回数の合計  " + total, 12, 155, 10, "w");
    DS.sys("武器を持ち替えた回数  " + save.swaps, 12, 169, 10, "w");
    DS.sys(ITEM5 + "がなくて戻された回数  " + save.back, 12, 183, 10, "w");
    DS.sys("いちばん進んだステージ  " + (save.reached + 1), 170, 155, 10, "w");
    DS.frame(226, 180, 86, 26, confirmReset ? "r" : "g");
    DS.sys(confirmReset ? "もう一度で消去" : "記録を消す", 269, 187, 10, confirmReset ? "r" : "g", "center");
    DS.hit("reset", 226, 180, 86, 26);
  }

  DS.start({
    assets: { items: "assets/items.png", arthur: "assets/arthur.png" },
    init: function (V) {
      var d = { mode: 2, demo: 0, pl: 0, area: 0, stage: 0, loop1: 0, loop2: 0, weapon: 0, wkeep1: 0x40, wkeep2: 0x40, f0: 0, f3: 0, s0: 0, s3: 0,
                xh: 0, xl: 0, yh: 0, yl: 0, tm: 0, ts10: 0, ts1: 0, lives1: 3, lives2: 3, boss: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawWeapon, drawMap, drawRecord][tab](V);
      header(V); tabs();
    },
    tap: function (id) {
      if (id !== "reset") confirmReset = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("w:") === 0) swap(DS.V, +id.slice(2));
      else if (id === "reset") {
        if (confirmReset) { save = { deaths: [0, 0, 0, 0, 0, 0, 0], seen: {}, spots: {}, swaps: 0, reached: 0, back: 0 }; persist(); confirmReset = 0; }
        else confirmReset = 1;
      }
    }
  });
})();
