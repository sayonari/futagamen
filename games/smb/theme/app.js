/* スーパーマリオブラザーズ 2画面目
 *  STOCK … アイテムストック（しまう／タッチで上から落とす）＋コースの先読み図
 *  MAP   … コース全体図（タッチで ちかく → ひろく → ぜんたい）
 *  RECORD… コースごとの記録（クリア時の残りタイム），やられた回数など
 * ストックのきまり（スーパーマリオワールドと同じ考え方）
 *  - スーパー／ファイアのときにキノコを取る → キノコをしまう
 *  - スーパーのときにフラワーを取る → ファイアになり，キノコをしまう
 *  - ファイアのときにフラワーを取る → フラワーをしまう
 *  - スター中にスターを取る → スターをしまう
 *  より良いもの（スター＞フラワー＞キノコ）が入っているときは入れ替えない
 */
(function () {
  "use strict";
  var W = 320, H = 240, VIEW_H = H - DS.TAB_H;
  var TABS = ["STOCK", "MAP", "RECORD"], tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 0);
  var ITEM = { MUSH: 0, FLOWER: 1, STAR: 2 }, RANK = [1, 2, 3], NAME = ["キノコ", "フラワー", "スター"];
  var save = DS.load("smb_ds", { stock: -1, best: {}, clear: {}, deaths: 0, drops: 0, stocked: 0 });
  var prev = null, msg = "", msgT = 0, dropping = null, flash = 0, lastLives = -1, cleared = false;
  var levelImgs = {}, LV = window.SMB_LEVELS || [];

  function persist() { DS.save("smb_ds", save); }
  function say(s) { msg = s; msgT = 40; }
  function level(V) { for (var i = 0; i < LV.length; i++) if (LV[i].w === V.world && LV[i].a === V.area) return LV[i]; return null; }
  function levelImg(lv) {
    if (!lv) return null;
    var e = levelImgs[lv.file];
    if (!e) { e = levelImgs[lv.file] = new Image(); e.src = "assets/levels/" + lv.file; }
    return e.complete && e.naturalWidth ? e : null;
  }
  function playing(V) { return V.oper === 1 && V.task === 3; }
  // 土管の先・ボーナス面にいるか（コースの種類が全体図を撮ったときと違う）
  function inBonus(V, lv) { return !lv || V.atype !== lv.type; }
  function playerX(V) { return V.ppage * 256 + V.px; }
  function timeLeft(V) { return V.t0 * 100 + V.t1 * 10 + V.t2; }
  function key(V) { return (V.world + 1) + "-" + (V.lvl + 1); }

  // ---- ストック ----
  function stockIn(t) {
    if (save.stock >= 0 && RANK[save.stock] > RANK[t]) { say(NAME[t] + "は しまえなかった"); return; }
    save.stock = t; save.stocked++; flash = 12; persist(); say(NAME[t] + "を しまった！");
  }
  function collected(type, statusBefore, starBefore) {
    if (type === 0 && statusBefore >= 1) stockIn(ITEM.MUSH);
    else if (type === 1 && statusBefore === 1) stockIn(ITEM.MUSH);
    else if (type === 1 && statusBefore === 2) stockIn(ITEM.FLOWER);
    else if (type === 2 && starBefore > 0) stockIn(ITEM.STAR);
  }
  function drop(V) {
    if (save.stock < 0) { say("ストックは からっぽ"); return; }
    if (!playing(V) || V.pstate !== 8) { say("いまは だせません"); return; }
    if (V.pu_flag) { say("いまは だせません"); return; }     // アイテム用の枠が使用中（ゴールの旗もここを使う）
    var t = save.stock, x = playerX(V), y = 0x20;
    // アイテム用の枠（5番）に直接書く．最後の1つ（$14）で出現する
    DS.writes([[0x1B, 0x2E], [0x39, t], [0x73, (x >> 8) & 255], [0x8C, x & 255], [0xBB, 1], [0xD4, y], [0x23, 0x80],
               [0x49F, 3], [0x3CA, 0], [0x5D, 0], [0xA5, 0], [0x4B, 1], [0x14, 1]]);
    if (t === ITEM.FLOWER) dropping = { y: y, to: Math.max(0x30, Math.min(0xB0, V.py)), wait: 3 };   // フラワーは自分では落ちないので下画面が下ろす
    save.stock = -1; save.drops++; persist(); say(NAME[t] + "を だした！");
  }

  function update(V, first) {
    if (first) lastLives = V.lives;
    // 取ったかどうか：前回あったアイテムが消え，そのときマリオがすぐそばにいた
    if (prev && prev.pu_flag && prev.pu_id === 0x2E && !(V.pu_flag && V.pu_id === 0x2E) && prev.pu_hi === 1 && playing(V)) {
      var dx = Math.abs(prev.pu_page * 256 + prev.pu_x - playerX(V)), dy = Math.abs(prev.pu_y - V.py);
      if (dx < 40 && dy < 56) collected(prev.pu_type, prev.status, prev.star);
    }
    // フラワーをゆっくり下ろす
    if (dropping) {
      if (dropping.wait > 0) dropping.wait--;
      else if (!(V.pu_flag && V.pu_id === 0x2E && V.pu_type === 1)) dropping = null;
      else if (dropping.y < dropping.to) { dropping.y = Math.min(dropping.to, dropping.y + 8); DS.write(0xD4, dropping.y); }
      else dropping = null;
    }
    // 記録
    if (lastLives >= 0 && V.lives < lastLives && V.oper === 1) { save.deaths++; persist(); }
    lastLives = V.lives;
    var goal = V.oper === 1 && (V.pstate === 4 || V.pstate === 5) || V.oper === 2;
    if (goal && !cleared) {
      cleared = true;
      var k = key(V), t = timeLeft(V);
      save.clear[k] = (save.clear[k] || 0) + 1;
      if (!(k in save.best) || t > save.best[k]) { save.best[k] = t; say("しんきろく！ のこり " + t); }
      persist();
    }
    if (!goal && playing(V) && V.pstate === 8) cleared = false;
    prev = { pu_flag: V.pu_flag, pu_id: V.pu_id, pu_type: V.pu_type, pu_page: V.pu_page, pu_x: V.pu_x, pu_y: V.pu_y, pu_hi: V.pu_hi, status: V.status, star: V.star };
  }

  // ---- 描画 ----
  function header(V) {
    DS.rect(0, 0, W, 20, "#000");
    DS.text("WORLD " + (V.world + 1) + "-" + (V.lvl + 1), 6, 6, "w");
    DS.g.drawImage(DS.img.font, 0, 0, 1, 1, 0, 0, 0, 0);
    DS.text("×" + DS.pad(V.lives + 1, 2), 110, 6, "w");
    DS.text("COIN " + DS.pad(V.coins, 2, "0"), 160, 6, "y");
    var t = timeLeft(V);
    DS.text("TIME " + DS.pad(t, 3, "0"), 240, 6, playing(V) && t < 100 ? "r" : "w");
  }
  function item(t, x, y, s) { DS.g.drawImage(DS.img.items, t * 16, 0, 16, 16, x, y, 16 * s, 16 * s); }

  // コース図の一部を描く．ox＝コース上の左端，scale＝縮尺
  function strip(V, x, y, w, h, scale, ox) {
    var g = DS.g, lv = level(V), im = levelImg(lv);
    DS.rect(x, y, w, h, "#101018");
    if (!lv) { DS.sys("コース図は ゲーム中に表示されます", x + w / 2, y + h / 2 - 6, 10, "g", "center"); return; }
    if (inBonus(V, lv)) { DS.sys("土管の先・ボーナス面（地図なし）", x + w / 2, y + h / 2 - 6, 10, "y", "center"); return; }
    if (!im) return;
    var sw = w / scale, sh = Math.min(208, h / scale);
    ox = Math.max(0, Math.min(Math.max(0, lv.width - sw), ox));
    var cw = Math.min(sw, lv.width - ox);
    g.imageSmoothingEnabled = scale < 1; g.drawImage(im, ox, 0, cw, sh, x, y, cw * scale, sh * scale); g.imageSmoothingEnabled = false;
    marker(V, x + (playerX(V) - ox) * scale, y + (V.py - 32) * scale, scale, x, y, w, h);
    return ox;
  }
  function marker(V, mx, my, scale, x, y, w, h) {
    if (mx < x - 4 || mx > x + w) return;
    var g = DS.g, s = Math.max(4, Math.round(16 * scale)), blink = (DS.tick >> 2) & 1;
    my = Math.max(y, Math.min(y + h - s, V.phi === 1 ? my : y));
    g.fillStyle = blink ? "#fff" : "#f83800"; g.fillRect(Math.round(mx), Math.round(my), s, s);
    g.fillStyle = "#000"; g.fillRect(Math.round(mx) + 1, Math.round(my) + 1, s - 2, s - 2);
    g.fillStyle = blink ? "#f83800" : "#fff"; g.fillRect(Math.round(mx) + 2, Math.round(my) + 2, Math.max(1, s - 4), Math.max(1, s - 4));
  }
  function progress(V, x, y, w) {
    var lv = level(V); DS.rect(x, y, w, 5, "#fff"); DS.rect(x + 1, y + 1, w - 2, 3, "#000");
    if (!lv || inBonus(V, lv)) return;
    var end = lv.flag || lv.width, r = Math.max(0, Math.min(1, playerX(V) / end));
    DS.rect(x + 1, y + 1, Math.round((w - 2) * r), 3, "n");
    DS.rect(x + w - 3, y - 3, 2, 8, "y");
  }

  function drawStock(V) {
    // ストックの箱
    var bx = 8, by = 26, bs = 84, on = save.stock >= 0;
    DS.frame(bx, by, bs, bs, flash > 0 && (flash & 2) ? "y" : "c", "#000820");
    DS.text("STOCK", bx + 22, by + 6, "c");
    if (on) { var bob = (DS.tick >> 3) & 1; item(save.stock, bx + 18, by + 20 + bob, 3); }
    else DS.sys("からっぽ", bx + bs / 2, by + 40, 10, "g", "center");
    DS.hit("drop", bx, by, bs, bs);
    if (flash > 0) flash--;
    // 右側：マリオの状態と説明
    DS.frame(98, 26, 214, 84, "w");
    var st = ["SMALL", "SUPER", "FIRE"][V.status] || "";
    DS.text("MARIO", 108, 34, "y"); DS.text(st, 156, 34, V.status === 2 ? "o" : V.status === 1 ? "n" : "w");
    if (V.star > 0) DS.text("STAR " + V.star, 220, 34, (DS.tick >> 1) & 1 ? "y" : "w");
    if (msgT > 0) { DS.sys(msg, 108, 52, 12, "y"); }
    else if (on) { DS.sys("箱をタッチすると", 108, 50, 11, "w"); DS.sys(NAME[save.stock] + "が上から落ちてきます", 108, 64, 11, "w"); }
    else { DS.sys("パワーアップ中にアイテムを取ると", 108, 50, 10, "g"); DS.sys("ここにしまっておけます", 108, 63, 10, "g"); }
    var k = key(V); DS.text("BEST", 108, 92, "g"); DS.text(k in save.best ? DS.pad(save.best[k], 3, "0") : "---", 148, 92, "w");
    DS.text("DROP " + save.drops, 196, 92, "g");
    // 先読みのコース図（半分の大きさ．マリオを左から 1/4 に置く）
    progress(V, 8, 116, 304);
    strip(V, 0, 124, W, 90, 90 / 208, playerX(V) - 185);
  }

  function drawMap(V) {
    var lv = level(V), g = DS.g;
    if (zoom === 0) strip(V, 0, 20, W, VIEW_H - 20, (VIEW_H - 20) / 208, playerX(V) - 60);          // ちかく：ゲーム画面より先まで見える
    else if (zoom === 1) { DS.rect(0, 20, W, VIEW_H - 20, "#000"); strip(V, 0, 60, W, 104, 0.5, playerX(V) - 160); progress(V, 8, 176, 304); }
    else {
      // ぜんたい：コースを段に折り返して全部見せる
      DS.rect(0, 20, W, VIEW_H - 20, "#000");
      var im = levelImg(lv);
      if (!lv || inBonus(V, lv) || !im) strip(V, 0, 20, W, VIEW_H - 20, 1, 0);
      else {
        var rows = lv.width > 2600 ? 3 : lv.width > 1300 ? 2 : 1, per = Math.ceil(lv.width / rows), sc = Math.min(W / per, (VIEW_H - 24) / rows / 208), rh = Math.floor(208 * sc);
        var y0 = 22 + ((VIEW_H - 24 - rows * rh) >> 1);
        g.imageSmoothingEnabled = true;
        for (var r = 0; r < rows; r++) {
          var cw = Math.min(per, lv.width - r * per);
          g.drawImage(im, r * per, 0, cw, 208, 0, y0 + r * rh, cw * sc, rh - 2);
        }
        g.imageSmoothingEnabled = false;
        var px = playerX(V), pr = Math.min(rows - 1, Math.floor(px / per));
        marker(V, (px - pr * per) * sc - 2, y0 + pr * rh + (V.py - 32) * sc, 0.4, 0, y0 + pr * rh, W, rh);
      }
    }
    DS.frame(W - 70, 22, 68, 18, "w"); DS.sys(["ちかく", "ひろく", "ぜんたい"][zoom], W - 36, 25, 10, "y", "center");
    DS.hit("zoom", 0, 20, W, VIEW_H - 20);
  }

  function drawRecord(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    DS.frame(4, 22, 312, 150, "w");
    DS.sys("クリアしたときの残りタイム（最高記録）", 12, 27, 10, "y");
    for (var w = 0; w < 8; w++) for (var l = 0; l < 4; l++) {
      var k = (w + 1) + "-" + (l + 1), x = 12 + (w % 4) * 76, y = 44 + (w >> 2) * 64 + l * 14, cur = V.world === w && V.lvl === l;
      DS.text(k, x, y, cur ? "y" : "g");
      DS.text(k in save.best ? DS.pad(save.best[k], 3, "0") : "---", x + 32, y, k in save.best ? "w" : "d");
    }
    DS.frame(4, 174, 312, 38, "w");
    var n = 0; for (var kk in save.clear) n++;
    DS.sys("クリアしたコース " + n + "/32", 12, 179, 10, "w"); DS.sys("やられた回数 " + save.deaths, 170, 179, 10, "w");
    DS.sys("しまった回数 " + save.stocked, 12, 194, 10, "w"); DS.sys("だした回数 " + save.drops, 170, 194, 10, "w");
  }

  DS.start({
    assets: { font: "assets/font.png", items: "assets/items.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ \u0000\u0000\u0000-×\u0000!"], daku: "none" },
    init: function (V) {
      var d = { oper: 0, task: 0, pstate: 0, status: 0, world: 0, lvl: 0, area: 0, atype: 1, lives: 2, coins: 0, t0: 0, t1: 0, t2: 0, ppage: 0, px: 40, py: 176, phi: 1,
                spage: 0, sx: 0, pu_flag: 0, pu_id: 0, pu_type: 0, pu_page: 0, pu_x: 0, pu_y: 0, pu_hi: 0, star: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("stock")) save.stock = +DS.q.get("stock");
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawStock, drawMap, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id && id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "drop") drop(DS.V);
      else if (id === "zoom") zoom = (zoom + 1) % 3;
    }
  });
})();
