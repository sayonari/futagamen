/* チャレンジャー（ファミコン） 2画面目
 *  MAP    … シーン2（地上）の全体マップ（ゲーム自身に描かせて撮った絵）と現在地．タッチで ぜんたい ⇔ ちかく．
 *            行った画面は明るく，まだの画面は暗く．洞窟 9 か所・ピラミッド・偽のピラミッドの位置，やられた場所
 *  TREASURE … キーワード 3 つ（鍵・王冠・指輪）を持っているか，洞窟ごとの中身と済みかどうか，次の目的地への方角と距離
 *  RECORD … シーンごとのやられた回数，行った画面の数，洞窟・ラウンドのクリア回数
 * 上端の帯：シーン，残り時間，残り人数，難易度レベル，シーン2 の体力ゲージ．
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var W = 320, H = 240, TOP = 20, VIEW_B = H - DS.TAB_H, VH = VIEW_B - TOP;
  var D = window.CHALLENGER_DATA || { x0: 256, w: 2304, h: 2560, ent: [] };
  var TABS = ["MAP", "TREASURE", "RECORD"], tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 0);
  var save = DS.load("challenger_ds", null) || { hide: false, seen: {}, dead: [], deaths: {}, caves: 0, rounds: 0, top: 0, total: 0 };
  var where = 0, prev = null, resetArm = 0, dirty = false;
  var COLS = 9, ROWS = 10, CELL = 256;
  var KNAME = ["鍵", "王冠", "指輪"], KCOL = ["y", "c", "p"];

  // 洞窟の中身をかくすか．ゲームが始まる前は中身がまだ決まっていないので，かくしたのと同じ表示にする
  function hid() { return save.hide || !where; }
  function persist() { DS.save("challenger_ds", save); dirty = false; }
  function blink() { return (DS.tick >> 2) & 1; }
  function px(V) { return V.xh * 256 + V.xl - D.x0 + 8; }       // 全体マップの中での自機の位置
  function py(V) { return V.yh * 256 + V.yl + 8; }
  function cellName(x, y) { return "ABCDEFGHI".charAt(Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)))) + "-" + (Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL))) + 1); }
  // いまどのシーンか．1〜4，0＝タイトルなど．$B4 の値と，直前に居た場所から決める
  function sceneOf(V, was) {
    var s = V.scene;
    if (V.lives === 0 || V.lives > 99) return 0;
    if (s === 0x10) return 2;
    if (s === 0x00) return 1;
    if (s === 0x2A || s === 0x2B) return 4;
    if ((s >= 0x21 && s <= 0x28) || (s >= 0x2C && s <= 0x2E)) return 3;
    if (s === 0x20 && (was === 2 || was === 3) && V.ac === 0) return 3;      // レベル 9 以上の洞窟 0 番は $B4 が $20 のまま
    if (s === 0x29) return 2;                                               // 偽のピラミッドに入った（すぐシーン2 に戻る）
    return was === 1 || was === 4 ? was : 0;
  }
  function keyOwned(V, k) { return !!V["k" + k]; }
  function caveKind(V, i) { var c = V["c" + i]; return c <= 2 ? c : -1; }   // 0 鍵，1 王冠，2 指輪，-1 済み
  // 次の目的地：まだ持っていないキーワードのある，いちばん近い洞窟．3 つそろっていればピラミッド
  function target(V) {
    if (keyOwned(V, 0) && keyOwned(V, 1) && keyOwned(V, 2)) return 10;
    var best = -1, bd = 1e9, x = px(V), y = py(V);
    for (var i = 0; i < 9; i++) {
      var k = caveKind(V, i); if (k < 0 || keyOwned(V, k)) continue;
      var e = D.ent[i], d = Math.hypot(e[0] - x, e[1] - y);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function dirName(dx, dy) {
    var a = Math.atan2(dy, dx) * 180 / Math.PI, n = ["東", "南東", "南", "南西", "西", "北西", "北", "北東"];
    return n[((Math.round(a / 45) % 8) + 8) % 8];
  }
  function keyIcon(k, x, y, s) { var im = DS.img.keys; if (im && im.naturalWidth) DS.g.drawImage(im, k * 16, 0, 16, 16, x, y, 16 * (s || 1), 16 * (s || 1)); }
  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function box(x, y, w, h, c) { var g = DS.g; g.fillStyle = DS.COLORS[c] || c; g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); }

  // ---- 記録 ----
  function update(V, first) {
    var sc = sceneOf(V, where), now = { sc: sc, lives: V.lives, round: V.round, x: px(V), y: py(V) }, i;
    for (i = 0; i < 9; i++) now["c" + i] = V["c" + i];
    if (sc === 2 && V.scene === 0x10 && V.fourway === 1) {
      var cx = Math.floor(now.x / CELL), cy = Math.floor(now.y / CELL);
      if (cx >= 0 && cx < COLS && cy >= 0 && cy < ROWS) { var id = cy * COLS + cx; if (!save.seen[id]) { save.seen[id] = 1; dirty = true; } }
    }
    if (prev && !first && prev.sc) {
      if (V.lives === prev.lives - 1) {            // やられた
        save.deaths[prev.sc] = (save.deaths[prev.sc] || 0) + 1; save.total++;
        if (prev.sc === 2) { save.dead.push([prev.x, prev.y]); if (save.dead.length > 40) save.dead.shift(); }
        dirty = true;
      }
      for (i = 0; i < 9; i++) if (prev["c" + i] <= 2 && V["c" + i] === 255) { save.caves++; dirty = true; }     // 洞窟のキーワードを持ち帰った
      if (V.round === prev.round + 1 && sc) { save.rounds++; dirty = true; }                                    // ピラミッドをクリアして次のラウンドへ
    }
    if (sc && V.round > save.top) { save.top = V.round; dirty = true; }
    where = sc; prev = now;
    if (dirty) persist();
  }

  // ---- 上端の帯 ----
  function header(V) {
    DS.rect(0, 0, W, TOP, "#000");
    if (!where) { DS.text("CHALLENGER", 6, 6, "o"); DS.sys("ゲームが始まると表示されます", 96, 5, 10, "g"); DS.rect(0, TOP - 1, W, 1, "d"); return; }
    DS.text("SCENE " + where, 4, 6, "y");
    DS.text("TIME", 68, 6, "g"); DS.text(DS.pad(V.time, 2), 104, 6, V.time <= 20 ? "r" : "w");
    DS.text("REST", 128, 6, "g"); DS.text(String(V.lives), 164, 6, "w");
    DS.text("LV", 184, 6, "g"); DS.text(DS.pad(V.level, 2), 204, 6, "w");
    if (where === 2) { DS.bar(228, 5, 60, 10, V.gauge, 16, V.gauge <= 4 ? "r" : "y"); DS.text(DS.pad(V.gauge, 2), 292, 6, "w"); }
    else for (var k = 0; k < 3; k++) { if (keyOwned(V, k)) keyIcon(k, 232 + k * 20, 2, 1); else box(234 + k * 20, 5, 12, 10, "d"); }
    DS.rect(0, TOP - 1, W, 1, "d");
  }

  // ---- MAP ----
  // 入口の印．sx,sy＝画面上の位置，big＝ちかく表示
  function entMark(V, i, sx, sy, big) {
    var g = DS.g, r = big ? 7 : 3;
    if (i === 10) {                                  // ピラミッド（シーン4）
      g.fillStyle = "#000"; g.fillRect(sx - r - 1, sy - r - 1, r * 2 + 3, r * 2 + 3);
      g.fillStyle = DS.COLORS.n; g.beginPath(); g.moveTo(sx, sy - r); g.lineTo(sx + r + 1, sy + r); g.lineTo(sx - r - 1, sy + r); g.closePath(); g.fill();
      return;
    }
    if (i === 9) {                                   // 偽のピラミッド（入ると 1 ミス）
      if (hid()) { g.fillStyle = "#000"; g.fillRect(sx - r - 1, sy - r - 1, r * 2 + 3, r * 2 + 3); g.fillStyle = DS.COLORS.n; g.beginPath(); g.moveTo(sx, sy - r); g.lineTo(sx + r + 1, sy + r); g.lineTo(sx - r - 1, sy + r); g.closePath(); g.fill(); return; }
      g.fillStyle = "#000"; g.fillRect(sx - r - 1, sy - r - 1, r * 2 + 3, r * 2 + 3); g.fillStyle = DS.COLORS.r;
      for (var d = -r; d <= r; d++) { g.fillRect(sx + d, sy + d, 1, 1); g.fillRect(sx + d, sy - d, 1, 1); g.fillRect(sx + d + 1, sy + d, 1, 1); g.fillRect(sx + d + 1, sy - d, 1, 1); }
      return;
    }
    var k = caveKind(V, i);
    g.fillStyle = "#000"; g.fillRect(sx - r - 1, sy - r - 1, r * 2 + 3, r * 2 + 3);
    if (k < 0) { box(sx - r, sy - r, r * 2 + 1, r * 2 + 1, "g"); return; }                                  // 済み
    if (hid()) { g.fillStyle = "#fff"; g.fillRect(sx - r, sy - r, r * 2 + 1, r * 2 + 1); g.fillStyle = "#000"; g.fillRect(sx - 1, sy - 1, 3, 3); return; }
    if (big) { g.fillStyle = "#101820"; g.fillRect(sx - 9, sy - 9, 18, 18); keyIcon(k, sx - 8, sy - 8, 1); box(sx - 10, sy - 10, 20, 20, keyOwned(V, k) ? "g" : KCOL[k]); return; }
    g.fillStyle = DS.COLORS[KCOL[k]]; g.fillRect(sx - r, sy - r, r * 2 + 1, r * 2 + 1);
    if (keyOwned(V, k)) { g.fillStyle = "#000"; g.fillRect(sx - r + 2, sy - r + 2, r * 2 - 3, r * 2 - 3); }
  }
  function drawWorld(V, x, y, w, h, sc, ox, oy, big) {
    // sc＝世界の 1 ドットが画面の何ドットか．ox,oy＝表示する範囲の左上（世界の座標）
    var g = DS.g, im = big ? DS.img.map : DS.img.maps, k = big ? 2 : 8, i;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    DS.rect(x, y, w, h, "#001058");
    if (im && im.naturalWidth) { g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, x - ox * sc, y - oy * sc, D.w * sc, D.h * sc); }
    for (i = 0; i < COLS * ROWS; i++) {               // まだ行っていない画面は暗く
      if (save.seen[i]) continue;
      var cx = (i % COLS) * CELL, cy = Math.floor(i / COLS) * CELL;
      g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(Math.round(x + (cx - ox) * sc), Math.round(y + (cy - oy) * sc), Math.ceil(CELL * sc), Math.ceil(CELL * sc));
    }
    g.fillStyle = "rgba(255,255,255,0.18)";            // 画面の区切り
    for (i = 1; i < COLS; i++) g.fillRect(Math.round(x + (i * CELL - ox) * sc), y, 1, h);
    for (i = 1; i < ROWS; i++) g.fillRect(x, Math.round(y + (i * CELL - oy) * sc), w, 1);
    save.dead.forEach(function (d) {                  // やられた場所
      var sx = Math.round(x + (d[0] - ox) * sc), sy = Math.round(y + (d[1] - oy) * sc), r = big ? 3 : 1;
      g.fillStyle = DS.COLORS.r; for (var q = -r; q <= r; q++) { g.fillRect(sx + q, sy + q, 1, 1); g.fillRect(sx + q, sy - q, 1, 1); }
    });
    for (i = 0; i < D.ent.length; i++) entMark(V, i, Math.round(x + (D.ent[i][0] - ox) * sc), Math.round(y + (D.ent[i][1] - oy) * sc), big);
    if (where === 2 || where === 3) {                 // 現在地（洞窟の中に居る間は，入った洞窟の場所）
      var wx = px(V), wy = py(V);
      if (where === 3 && D.ent[V.ad]) { wx = D.ent[V.ad][0]; wy = D.ent[V.ad][1]; }
      var mx = Math.round(x + (wx - ox) * sc), my = Math.round(y + (wy - oy) * sc), r2 = big ? 5 : 3;
      var t = target(V);
      if (where === 2 && t >= 0 && !hid()) {      // 次の目的地へ線を引く
        g.strokeStyle = "rgba(255,255,255,0.7)"; g.setLineDash([3, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(mx + 0.5, my + 0.5);
        g.lineTo(Math.round(x + (D.ent[t][0] - ox) * sc) + 0.5, Math.round(y + (D.ent[t][1] - oy) * sc) + 0.5); g.stroke(); g.setLineDash([]);
      }
      g.fillStyle = "#000"; g.fillRect(mx - r2 - 1, my - r2 - 1, r2 * 2 + 3, r2 * 2 + 3);
      g.fillStyle = blink() ? "#fff" : DS.COLORS.r; g.fillRect(mx - r2, my - r2, r2 * 2 + 1, r2 * 2 + 1);
      g.fillStyle = "#000"; g.fillRect(mx - 1, my - 1, 3, 3);
    }
    g.restore();
  }
  function drawMap(V) {
    DS.rect(0, TOP, W, VH, "#000");
    var wx = where === 2 ? px(V) : (where === 3 && D.ent[V.ad] ? D.ent[V.ad][0] : D.w * 0.8), wy = where === 2 ? py(V) : (where === 3 && D.ent[V.ad] ? D.ent[V.ad][1] : D.h * 0.9);
    if (zoom) {                                       // ちかく：世界の半分の縮尺で，自機を中心に
      var sc = 0.5, vw = W / sc, vh = VH / sc;
      drawWorld(V, 0, TOP, W, VH, sc, Math.max(0, Math.min(D.w - vw, wx - vw / 2)), Math.max(0, Math.min(D.h - vh, wy - vh / 2)), true);
      DS.frame(W - 62, TOP + 2, 60, 16, "w"); DS.sys("ちかく", W - 32, TOP + 4, 10, "y", "center");
      DS.rect(0, VIEW_B - 12, 60, 12, "rgba(0,0,0,.7)"); DS.sys("いま " + cellName(wx, wy), 3, VIEW_B - 12, 9, "w");
    } else {                                          // ぜんたい：左に全体，右に説明
      var mh = VH - 2, sc2 = mh / D.h, mw = Math.round(D.w * sc2);
      drawWorld(V, 2, TOP + 1, mw, mh, sc2, 0, 0, false);
      var x = mw + 8, y = TOP + 3;
      DS.frame(W - 62, y - 1, 60, 16, "w"); DS.sys("ぜんたい", W - 32, y + 1, 10, "y", "center");
      DS.sys(where === 2 ? "いま " + cellName(wx, wy) : where === 3 ? "洞窟の中" : where === 1 ? "列車の上" : where === 4 ? "ピラミッド" : "", x, y + 1, 10, "y");
      y += 20;
      if (where === 1) { DS.sysWrap("シーン1（列車）をぬけると，この島に出ます．出発点は右下の町です．", x, y, W - x - 4, 10, "w", 13); y += 44; }
      var n = 0; for (var k in save.seen) n++;
      DS.sys("行った画面 " + n + "/" + COLS * ROWS, x, y, 10, "w"); y += 14;
      var t = target(V);
      if (where === 2 && t >= 0 && !hid()) {
        var e = D.ent[t], dx = e[0] - wx, dy = e[1] - wy;
        DS.sys("つぎは " + cellName(e[0], e[1]), x, y, 10, "c"); y += 13;
        DS.sys(dirName(dx, dy) + "へ " + (Math.hypot(dx, dy) / CELL).toFixed(1) + " 画面", x, y, 10, "c"); y += 16;
      } else y += 4;
      // 凡例
      var L = hid() ? [["w", "洞窟"], ["g", "済みの洞窟"], ["n", "ピラミッド"]] : [["y", "洞窟（鍵）"], ["c", "洞窟（王冠）"], ["p", "洞窟（指輪）"], ["g", "済みの洞窟"], ["n", "ピラミッド"], ["r", "偽ピラミッド"]];
      L.forEach(function (l) { if (l[0] === "g") box(x, y + 2, 7, 7, "g"); else DS.rect(x, y + 2, 7, 7, l[0]); DS.sys(l[1], x + 11, y, 9, "w"); y += 11; });
      DS.rect(x + 1, y + 5, 5, 1, "r"); DS.rect(x + 3, y + 3, 1, 5, "r"); DS.sys("やられた所", x + 11, y, 9, "w");
      sysButton("hide", x, VIEW_B - 24, W - x - 3, 22, save.hide ? "中身を見せる" : "中身をかくす", save.hide);
    }
    DS.hit("zoom", 0, TOP, zoom ? W : Math.round(D.w * (VH - 2) / D.h) + 4, VH);
  }

  // ---- TREASURE ----
  function drawTreasure(V) {
    DS.rect(0, TOP, W, VH, "#000");
    var y = TOP + 3, i, k;
    DS.sys("キーワード（3つそろえてピラミッドへ）", 6, y, 10, "y"); y += 14;
    for (k = 0; k < 3; k++) {
      var x = 6 + k * 104, own = keyOwned(V, k);
      DS.frame(x, y, 100, 40, own ? KCOL[k] : "d", own ? "#101820" : "#000");
      if (!own) DS.g.globalAlpha = 0.3; keyIcon(k, x + 6, y + 4, 2); DS.g.globalAlpha = 1;
      DS.sys(KNAME[k], x + 44, y + 6, 12, own ? "w" : "g"); DS.sys(own ? "持っている" : "まだ", x + 44, y + 23, 9, own ? "n" : "g");
    }
    y += 45;
    DS.sys("洞窟", 6, y, 10, "y"); DS.sys("中身", 64, y, 10, "y"); DS.sys("ここから", 150, y, 10, "y");
    sysButton("hide", 226, y - 3, 90, 18, save.hide ? "中身を見せる" : "中身をかくす", save.hide);
    y += 15;
    var wx = px(V), wy = py(V), t = where === 2 ? target(V) : -1;
    for (i = 0; i < 9; i++) {
      var e = D.ent[i]; if (!e) continue;
      var kk = caveKind(V, i), yy = y + i * 11;
      if (i === t && !hid()) DS.rect(2, yy - 1, W - 4, 11, "#202838");
      DS.text(cellName(e[0], e[1]), 8, yy + 1, kk < 0 ? "d" : "w");
      if (kk < 0) DS.sys("済み（入口は消えた）", 64, yy - 1, 9, "g");
      else if (hid()) DS.sys("？", 64, yy - 1, 9, "g");
      else { DS.g.drawImage(DS.img.keys, kk * 16, 3, 16, 10, 62, yy, 16, 10); DS.sys(KNAME[kk] + (keyOwned(V, kk) ? "（もう持っている）" : ""), 82, yy - 1, 9, keyOwned(V, kk) ? "g" : KCOL[kk]); }
      if (where === 2 && kk >= 0) { var dx = e[0] - wx, dy = e[1] - wy; DS.sys(dirName(dx, dy) + " " + (Math.hypot(dx, dy) / CELL).toFixed(1) + " 画面", 226, yy - 1, 9, i === t && !hid() ? "c" : "w"); }
    }
    y += 9 * 11 + 3;
    if (!where) DS.sys("中身はラウンドごとに入れかわります", 6, y, 9, "g");
    else if (t === 10) DS.sys("3つそろった！ ピラミッドは " + cellName(D.ent[10][0], D.ent[10][1]) + "（南西の島）", 6, y, 10, "n");
    else if (t >= 0 && !hid()) DS.sys("水色の行＝いちばん近い「まだ持っていないキーワード」の洞窟", 6, y, 9, "c");
    else DS.sys("中身はラウンドごとに入れかわります" + (hid() ? "" : "．偽ピラミッドは " + (D.ent[9] ? cellName(D.ent[9][0], D.ent[9][1]) : "")), 6, y, 9, "g");
  }

  // ---- RECORD ----
  function drawRecord(V) {
    DS.rect(0, TOP, W, VH, "#000");
    var y = TOP + 6, n = 0, k;
    for (k in save.seen) n++;
    DS.frame(4, y, 312, 74, "w");
    DS.sys("やられた回数", 12, y + 6, 11, "y"); DS.sys("合計 " + save.total, 308, y + 6, 11, "w", "right");
    var names = ["", "シーン1 列車", "シーン2 島", "シーン3 洞窟", "シーン4 ピラミッド"];
    for (var s = 1; s <= 4; s++) {
      var x = 12 + ((s - 1) % 2) * 152, yy = y + 26 + ((s - 1) >> 1) * 20, d = save.deaths[s] || 0;
      DS.sys(names[s], x, yy, 10, where === s ? "y" : "w"); DS.sys(d ? String(d) : "-", x + 132, yy, 10, d ? "r" : "d", "right");
    }
    y += 80;
    DS.frame(4, y, 312, 58, "w");
    DS.sys("行った画面 " + n + " / " + COLS * ROWS, 12, y + 6, 10, "w"); DS.sys("洞窟から持ち帰った回数 " + save.caves, 160, y + 6, 10, "w");
    DS.sys("ラウンドクリア " + save.rounds + " 回", 12, y + 22, 10, "w"); DS.sys("最高ラウンド " + (save.top || "-"), 160, y + 22, 10, "w");
    if (where) DS.sys("いま ラウンド " + V.round + "　難易度レベル " + V.level + "（1〜16）　点数 " + (V.sc1 * 256 + V.sc0 ? (V.sc1 * 256 + V.sc0) + "00" : "0"), 12, y + 38, 10, "g");
    else DS.sys("タイトルで選んだ難易度レベル " + V.sel + "（1〜16）", 12, y + 38, 10, "g");
    sysButton("reset", 226, VIEW_B - 26, 90, 22, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
  }

  var DEF = { scene: 0x20, fourway: 0, xl: 0xA0, xh: 8, yl: 0x60, yh: 9, time: 99, lives: 0, level: 8, sel: 8, round: 1, gauge: 16, k0: 0, k1: 0, k2: 0, sc0: 0, sc1: 0, ac: 0, ad: 0 };
  DS.start({
    assets: { font: "assets/font.png", keys: "assets/keys.png", maps: "assets/map_s.png", map: "assets/map.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (var i = 0; i < 10; i++) if (!(("c" + i) in V)) V["c" + i] = 0;
      if (DS.q.get("hide")) save.hide = DS.q.get("hide") === "1";
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      [drawMap, drawTreasure, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id !== "reset") resetArm = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "zoom") zoom = zoom ? 0 : 1;
      else if (id === "hide") { save.hide = !save.hide; persist(); }
      else if (id === "reset") {
        if (resetArm > 0) { save.seen = {}; save.dead = []; save.deaths = {}; save.caves = 0; save.rounds = 0; save.top = 0; save.total = 0; resetArm = 0; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
