/* ドラゴンクエスト 2画面目
 *  ちず     … 世界地図と現在地・足あと・行ったことのある町の名前．町や洞窟の中ではその場所の全体図
 *  つよさ   … レベル・HP・MP・ゴールド・経験値・次のレベルまで・能力・装備
 *  もちもの … 道具（やくそう・かぎの数も）と，覚えた呪文（消費 MP つき）
 *  ふっかつ … 王様が言った「ふっかつのじゅもん」を自動で控える（日時つきの履歴）
 *  ずかん   … 出会った敵・倒した数
 *  戦闘中は自動で「たたかい」画面（敵の名前・HP・強さ・ダメージのめやす）に切り替わる
 * 名前や数値の表（敵・道具・呪文・経験値・出入口）は build.py が ROM から作る assets/data.js（window.DQ1）を使う．
 * この中に書いてあるのは，場所の呼び名（マップ番号ごと）と画面の文だけ．
 */
(function () {
  "use strict";
  var W = 320, H = 240, HEAD = 20, VIEW_Y = HEAD, VIEW_H = H - DS.TAB_H - HEAD;   // 表示域 y=20〜214（高さ 194）
  var D = window.DQ1 || { exp: [0], mons: [], spells: [], mp: [], weapons: [""], armors: [""], shields: [""], items: [""], herb: "やくそう", key: "かぎ", places: [], maps: {}, world: [120, 120] };
  var TABS = ["ちず", "つよさ", "もちもの", "ふっかつ", "ずかん"];
  var tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 0), page = +(DS.q.get("page") || 0), sel = +(DS.q.get("sel") || 0), pwSel = +(DS.q.get("pw") || 0);
  var showWorld = DS.q.get("world") === "1", peek = false;
  var HOME = { x: 43, y: 43 };      // ラダトームの城（世界地図上．出入口の表で確認）

  // 場所の呼び名（マップ番号 → 名前）．地名は build.py が ROM の文から読む．番号と場所の対応は ROM の出入口の表で確かめた（NOTES.md）
  var MAPN = D.mapn || { 1: "せかいちず" };
  function placeName(m) { return String(MAPN[m] || "？").split(" ")[0]; }

  // ---- 保存するもの ----
  var save = DS.load("dq1_ds", { seen: {}, kills: {}, pw: [], visited: {}, lastWorld: { x: 43, y: 43 } });
  var trails = {}, trailDirty = false;
  function persist() { DS.save("dq1_ds", save); }
  function mapSize(m) { return m === 1 ? D.world : D.maps[m]; }
  function trail(m) {
    if (trails[m]) return trails[m];
    var sz = mapSize(m); if (!sz) return null;
    var t = new Uint8Array(sz[0] * sz[1]), s = DS.load("dq1_trail_" + m, null);
    if (s) { try { var bin = atob(s); for (var i = 0; i < bin.length && i < t.length; i++) t[i] = bin.charCodeAt(i); } catch (e) {} }
    return (trails[m] = t);
  }
  function saveTrails() {
    if (!trailDirty) return; trailDirty = false;
    for (var m in trails) if (trails[m].dirty) {
      var s = "", t = trails[m]; for (var i = 0; i < t.length; i++) s += String.fromCharCode(t[i]);
      DS.save("dq1_trail_" + m, btoa(s)); t.dirty = false;
    }
  }
  setInterval(saveTrails, 5000);

  // ---- 小物 ----
  var msg = "", msgT = 0;
  function say(s) { msg = s; msgT = 75; }
  function T(s, x, y, c) { return DS.text(s, x, y, c || "w"); }
  function R(s, rx, y, c) { return DS.rtext(String(s), rx, y, c || "w"); }
  function hpColor(v, m) { var r = m > 0 ? v / m : 0; return r > 0.5 ? "n" : r > 0.25 ? "y" : "r"; }
  function bits(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
  function nameGlyphs(V, x, y, c) { [V.n0, V.n1, V.n2, V.n3].forEach(function (b, i) { if (b < 0x70) DS.glyph(b, x + i * 8, y, c || "w"); }); }
  function inBattle(V) { return V.bwin !== 0xFF && V.bwin !== undefined; }
  function level(V) { return Math.max(1, Math.min(30, V.lv || 1)); }
  function nextExp(V) { var l = level(V); return l >= 30 ? 0 : Math.max(0, D.exp[l] - V.exp); }
  function spellBits(V) { return (V.spells | ((V.flags & 3) << 8)); }
  function inventory(V) {
    var out = [];
    [V.inv0, V.inv1, V.inv2, V.inv3].forEach(function (b) { [b & 15, b >> 4].forEach(function (n) { if (n) out.push(n); }); });
    return out;
  }

  // ---- ふっかつのじゅもん：会話の枠の中身（ゲームが RAM に持っている，画面の文字の控え）から読む ----
  // w<行>_<k> は枠の中の 8 行×14 列（$0669 から．2 バイトずつ）．文字の行と，その上の濁点の行が交互に並ぶ
  var KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ";   // タイル $0A〜$35
  var DAKU_OK = "かきくけこさしすせそたちつてとはひふへほ", DAKU_TO = "がぎぐげござじずぜぞだぢづでどばびぶべぼ";
  var BLANK = 0x5F, MARK = 0x51;
  function winRows(V) {
    var rows = [];
    for (var r = 0; r < 8; r++) {
      var row = [];
      for (var k = 0; k < 7; k++) { var v = V["w" + r + "_" + k]; if (v === undefined) return null; row.push(v & 255, v >> 8); }
      rows.push(row);
    }
    return rows;
  }
  function kanaAt(rows, r, c) {
    var b = rows[r][c]; if (b < 0x0A || b > 0x35) return null;
    var ch = KANA[b - 0x0A], d = rows[r - 1][c];
    if (d === MARK) { var i = DAKU_OK.indexOf(ch); if (i < 0) return null; return DAKU_TO[i]; }
    return d === BLANK ? ch : null;
  }
  function group(rows, r, c0, n) {
    var s = "";
    for (var i = 0; i < n; i++) { var ch = kanaAt(rows, r, c0 + i); if (!ch) return null; s += ch; }
    return s;
  }
  function blank(rows, r, c0, c1) { for (var c = c0; c <= c1; c++) if (rows[r][c] !== BLANK || rows[r - 1][c] !== BLANK) return false; return true; }
  // 5 文字・7 文字／5 文字・3 文字 の形で並んでいる所を探す
  function readPassword(V) {
    var rows = winRows(V); if (!rows) return null;
    for (var r = 1; r <= 5; r++) {
      var a = group(rows, r, 0, 5), b = group(rows, r, 6, 7), c = group(rows, r + 2, 0, 5), d = group(rows, r + 2, 6, 3);
      if (a && b && c && d && blank(rows, r, 5, 5) && blank(rows, r, 13, 13) && blank(rows, r + 2, 5, 5) && blank(rows, r + 2, 9, 13)) return a + b + c + d;
    }
    return null;
  }
  function pwLines(s) { return [s.slice(0, 5) + " " + s.slice(5, 12), s.slice(12, 17) + " " + s.slice(17, 20)]; }
  function stamp(t) {
    var d = new Date(t), p = function (n) { return DS.pad(n, 2, "0"); };
    return d.getFullYear() + "." + p(d.getMonth() + 1) + "." + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  // ---- 値が届くたび ----
  var pwCand = null, pwCount = 0, battle = null, wasBattle = false;
  function update(V, first) {
    var m = V.map, sz = mapSize(m), bt = inBattle(V);
    // 足あと・行った場所
    if (sz && !bt && V.px < sz[0] && V.py < sz[1]) {
      var t = trail(m), i = V.py * sz[0] + V.px;
      if (t && !t[i]) { t[i] = 1; t.dirty = true; trailDirty = true; }
      if (m === 1) { if (save.lastWorld.x !== V.px || save.lastWorld.y !== V.py) save.lastWorld = { x: V.px, y: V.py }; }
      else if (!save.visited[m]) { save.visited[m] = 1; persist(); }
    }
    // 戦闘：敵の窓が出ている間．HP が入ったら「出会った」，窓が消えたとき HP が 0 なら「倒した」
    if (bt) {
      if (!battle) battle = { id: -1, max: 0, hp: 0 };
      if (battle.id < 0 && V.foe_hp > 0 && V.foe < D.mons.length) {
        battle.id = V.foe; battle.max = V.foe_hp;
        save.seen[V.foe] = (save.seen[V.foe] || 0) + 1; persist();
      }
      if (battle.id >= 0) battle.hp = V.foe_hp;
    } else if (battle) {
      if (battle.id >= 0 && battle.hp === 0) { save.kills[battle.id] = (save.kills[battle.id] || 0) + 1; persist(); }
      battle = null; peek = false;
    }
    wasBattle = bt;
    // ふっかつのじゅもん：同じ読みが 3 回つづいたら控える（表示の途中を拾わないため）
    var pw = readPassword(V);
    if (pw && pw === pwCand) pwCount++; else { pwCand = pw; pwCount = pw ? 1 : 0; }
    if (pw && pwCount === 3 && !(save.pw.length && save.pw[0].s === pw)) {
      save.pw.unshift({ s: pw, t: Date.now(), lv: V.lv, g: V.gold, e: V.exp });
      if (save.pw.length > 50) save.pw.length = 50;
      persist(); pwSel = 0; tab = 3; say("ふっかつのじゅもんを ひかえました");
    }
  }

  // ---- 上の帯：いつでも見える つよさ ----
  function header(V) {
    DS.rect(0, 0, W, HEAD, "#000"); DS.rect(0, HEAD - 1, W, 1, "#fff");
    var y = 9;
    nameGlyphs(V, 4, y, "y");
    var x = T("レベル", 44, y, "c"); R(level(V), x + 16, y);
    x = T("HP", 92, y, "c"); R(V.hp, x + 24, y, hpColor(V.hp, V.mhp));
    x = T("MP", 140, y, "c"); R(V.mp, x + 24, y);
    x = T("G", 188, y, "c"); R(V.gold, x + 40, y);
    x = T("E", 244, y, "c"); R(V.exp, x + 40, y);
    if (V.keys) { DS.rect(300, 9, 3, 3, "y"); DS.rect(301, 12, 1, 5, "y"); DS.rect(302, 14, 2, 1, "y"); DS.rect(302, 16, 2, 1, "y"); R(V.keys, 316, y, "y"); }   // かぎの数
  }

  // ---- ちず ----
  // 現在地の印．大きいとき（1 マス 12 画素以上）は枠だけにして下の絵を隠さない
  function marker(x, y, s) {
    var b = (DS.tick >> 2) & 1, g = DS.g; x = Math.round(x); y = Math.round(y);
    if (s >= 12) {
      g.fillStyle = "#000"; g.fillRect(x - 3, y - 3, s + 6, 1); g.fillRect(x - 3, y + s + 2, s + 6, 1); g.fillRect(x - 3, y - 3, 1, s + 6); g.fillRect(x + s + 2, y - 3, 1, s + 6);
      g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(x - 2, y - 2, s + 4, 2); g.fillRect(x - 2, y + s, s + 4, 2); g.fillRect(x - 2, y - 2, 2, s + 4); g.fillRect(x + s, y - 2, 2, s + 4);
      return;
    }
    s = Math.max(5, s);
    g.fillStyle = "#000"; g.fillRect(x - 1, y - 1, s + 2, s + 2);
    g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(x, y, s, s);
    g.fillStyle = b ? "#f83800" : "#fff"; g.fillRect(x + 1, y + 1, s - 2, s - 2);
  }
  // 町・洞窟の印（ひろく・ぜんたい用）：行ったことがあれば黄，まだなら灰
  function dot(x, y, s, vis) {
    var g = DS.g; x = Math.round(x); y = Math.round(y);
    if (s >= 7) { g.fillStyle = vis ? "#f8d878" : "#bcbcbc"; g.fillRect(x - 1, y - 1, s + 2, 1); g.fillRect(x - 1, y + s, s + 2, 1); g.fillRect(x - 1, y - 1, 1, s + 2); g.fillRect(x + s, y - 1, 1, s + 2); return; }
    g.fillStyle = "#000"; g.fillRect(x - 1, y - 1, 5, 5); g.fillStyle = vis ? "#f8d878" : "#bcbcbc"; g.fillRect(x, y, 3, 3);
  }
  // 枠つきのボタン（濁点の段を含めて高さ 20）
  function btn(id, x, y, w, label, c) {
    DS.frame(x, y, w, 20, c || "w", "#000"); DS.ctext(label, x + w / 2, y + 9, c || "w"); DS.hit(id, x, y, w, 20);
  }
  function label(s, cx, y) {
    var w = DS.textW(s) + 4, x = Math.max(0, Math.min(W - w, Math.round(cx - w / 2)));
    DS.g.fillStyle = "rgba(0,0,0,.72)"; DS.g.fillRect(x, y, w, 17); T(s, x + 2, y + 8, "w");
  }
  function nearest(px, py) {
    var best = null, bd = 1e9;
    D.places.forEach(function (p) { var d = Math.abs(p.x - px) + Math.abs(p.y - py); if (d < bd) { bd = d; best = p; } });
    return best ? { p: best, d: bd } : null;
  }
  function compass(px, py) {
    var dx = px - HOME.x, dy = py - HOME.y, s = "ラダトームから";
    if (!dx && !dy) return "ラダトームのしろ";
    if (dy) s += (dy < 0 ? " きた" : " みなみ") + Math.abs(dy);
    if (dx) s += (dx < 0 ? " にし" : " ひがし") + Math.abs(dx);
    return s;
  }
  function drawMapImage(img, m, px, py, areaW) {
    // 表示域（0, VIEW_Y, areaW, mh）に，zoom に応じて描く．返り値＝マス(tx,ty)の画面上の位置を出す関数
    var g = DS.g, sz = mapSize(m), mw = sz[0] * 16, mhh = sz[1] * 16, mh = VIEW_H - 17;
    var fit = Math.min(areaW / mw, mh / mhh), scale = zoom === 0 ? 1 : zoom === 1 ? Math.max(0.5, fit) : fit;
    if (scale >= 1 && fit >= 1) scale = 1;
    var vw = Math.min(mw, areaW / scale), vh = Math.min(mhh, mh / scale);
    var sx = Math.max(0, Math.min(mw - vw, px * 16 + 8 - vw / 2)), sy = Math.max(0, Math.min(mhh - vh, py * 16 + 8 - vh / 2));
    var ox = Math.round((areaW - vw * scale) / 2), oy = VIEW_Y + Math.round((mh - vh * scale) / 2);
    if (img && img.naturalWidth) { g.imageSmoothingEnabled = scale < 1; g.drawImage(img, sx, sy, vw, vh, ox, oy, vw * scale, vh * scale); g.imageSmoothingEnabled = false; }
    var f = function (tx, ty) { return [ox + (tx * 16 - sx) * scale, oy + (ty * 16 - sy) * scale]; };
    f.scale = scale; f.x0 = Math.floor(sx / 16); f.y0 = Math.floor(sy / 16); f.x1 = Math.min(sz[0] - 1, Math.ceil((sx + vw) / 16)); f.y1 = Math.min(sz[1] - 1, Math.ceil((sy + vh) / 16));
    f.clip = [ox, oy, vw * scale, vh * scale];
    // 足あと
    var t = trail(m), d = Math.max(1.5, 4 * scale), cs = 16 * scale;
    if (t) {
      g.fillStyle = "rgba(248,216,120,.85)";
      for (var ty = f.y0; ty <= f.y1; ty++) for (var tx = f.x0; tx <= f.x1; tx++) if (t[ty * sz[0] + tx]) {
        var p = f(tx, ty), qx = p[0] + (cs - d) / 2, qy = p[1] + (cs - d) / 2;
        if (qx >= ox && qy >= oy && qx < ox + vw * scale && qy < oy + vh * scale) g.fillRect(qx, qy, d, d);
      }
    }
    return f;
  }
  var mapImgs = {};
  function mapImg(m) {
    if (m === 1) return DS.img.world;
    var e = mapImgs[m];
    if (!e) { e = mapImgs[m] = new Image(); e.src = "assets/maps/" + m + ".png"; }
    return e;
  }
  function drawMap(V) {
    var g = DS.g, m = V.map, known = !!mapSize(m);
    var world = m === 1 || showWorld || !known;
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var infoY = H - DS.TAB_H - 17;
    if (world) {
      var px = m === 1 ? V.px : save.lastWorld.x, py = m === 1 ? V.py : save.lastWorld.y;
      var side = zoom === 2, f = drawMapImage(mapImg(1), 1, px, py, side ? 180 : W), cs = 16 * f.scale;
      D.places.forEach(function (p) {
        if (p.x < f.x0 || p.x > f.x1 || p.y < f.y0 || p.y > f.y1) return;
        var q = f(p.x, p.y), vis = save.visited[p.m];
        if (zoom === 0) { if (q[1] + 16 < infoY - 16) label(vis ? placeName(p.m) : "？", q[0] + 8, q[1] + 16); }
        else dot(q[0], q[1], Math.round(cs), vis);
      });
      var q0 = f(px, py); marker(q0[0], q0[1], Math.round(cs));
      if (side) {
        var x = 184; DS.frame(x, VIEW_Y + 1, W - x - 2, VIEW_H - 19, "w");
        T("げんざいち", x + 8, VIEW_Y + 12, "y");
        var dx = px - HOME.x, dy = py - HOME.y;
        DS.sys("ラダトームの城から", x + 8, VIEW_Y + 24, 10, "g");
        T(dy < 0 ? "きた" : "みなみ", x + 8, VIEW_Y + 46); R(Math.abs(dy), x + 96, VIEW_Y + 46);
        T(dx < 0 ? "にし" : "ひがし", x + 8, VIEW_Y + 62); R(Math.abs(dx), x + 96, VIEW_Y + 62);
        var nr = nearest(px, py);
        T("ちかく", x + 8, VIEW_Y + 86, "y");
        if (nr) { var nm = save.visited[nr.p.m] ? placeName(nr.p.m) : "？？？"; T(nm.slice(0, 14), x + 8, VIEW_Y + 102); if (nm.length > 14) T(nm.slice(14), x + 8, VIEW_Y + 118); }
        var t = trail(1), n = 0; if (t) for (var i = 0; i < t.length; i++) n += t[i];
        T("あしあと", x + 8, VIEW_Y + 142, "y"); R(n, x + 96, VIEW_Y + 158);
      }
      DS.rect(0, infoY, W, 17, "#000");
      if (m !== 1 && known) { T("せかいちず", 4, infoY + 8, "y"); btn("here", W - 64, infoY - 3, 64, "もどる", "c"); }
      else { T(compass(px, py), 4, infoY + 8, "w"); T(["ちかく", "ひろく", "ぜんたい"][zoom], W - 68, infoY + 8, "y"); }
      DS.hit("zoom", 0, VIEW_Y, W, VIEW_H - 18);
    } else {
      var f2 = drawMapImage(mapImg(m), m, V.px, V.py, W), cs2 = 16 * f2.scale, q2 = f2(V.px, V.py);
      marker(q2[0], q2[1], Math.round(cs2));
      DS.rect(0, infoY, W, 17, "#000");
      T(MAPN[m] || "？", 4, infoY + 8, "w");
      btn("world", W - 92, infoY - 3, 92, "せかいちず", "c");
      DS.hit("zoom", 0, VIEW_Y, W, VIEW_H - 18);
    }
  }

  // ---- つよさ ----
  function drawStatus(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, l = level(V), nx = nextExp(V);
    DS.frame(4, y0, 312, 100, "w");
    nameGlyphs(V, 14, y0 + 12, "y"); var x = T("レベル", 62, y0 + 12, "c"); R(l, x + 24, y0 + 12);
    T("つぎのレベルまで", 124, y0 + 12, "c"); R(l >= 30 ? "‥" : nx, 306, y0 + 12);
    var lo = D.exp[l - 1] || 0, hi = D.exp[l] || lo;
    DS.bar(124, y0 + 22, 182, 8, V.exp - lo, Math.max(1, hi - lo), "y");
    T("HP", 14, y0 + 40, "c"); R(V.hp, 62, y0 + 40, hpColor(V.hp, V.mhp)); DS.bar(70, y0 + 39, 204, 10, V.hp, V.mhp, hpColor(V.hp, V.mhp)); R(V.mhp, 306, y0 + 40);
    T("MP", 14, y0 + 58, "c"); R(V.mp, 62, y0 + 58); DS.bar(70, y0 + 57, 204, 10, V.mp, V.mmp, "c"); R(V.mmp, 306, y0 + 58);
    T("G", 14, y0 + 82, "c"); R(V.gold, 86, y0 + 82); T("E", 124, y0 + 82, "c"); R(V.exp, 196, y0 + 82);
    T(D.key, 228, y0 + 82, "c"); R(V.keys, 306, y0 + 82);
    var y1 = y0 + 104;
    DS.frame(4, y1, 136, 88, "w");
    [["ちから", V.str], ["すばやさ", V.agi], ["こうげきカ", V.atk], ["しゅびカ", V.def]].forEach(function (r, i) { T(r[0], 14, y1 + 14 + i * 18, "c"); R(r[1], 130, y1 + 14 + i * 18); });
    DS.frame(144, y1, 172, 88, "w");
    var eq = V.equip, rows = [["ぶき", D.weapons[eq >> 5]], ["よろい", D.armors[(eq >> 2) & 7]], ["たて", D.shields[eq & 3]]];
    rows.forEach(function (r, i) { T(r[0], 154, y1 + 14 + i * 18, "c"); T(r[1] || "なし", 202, y1 + 14 + i * 18, r[1] ? "w" : "g"); });
    T(D.herb, 154, y1 + 68, "c"); R(V.herbs, 226, y1 + 68); T("じゅもん", 240, y1 + 68, "c"); R(bits(spellBits(V)), 306, y1 + 68);
  }

  // ---- もちもの（道具と呪文） ----
  function drawItems(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2;
    DS.frame(4, y0, 164, 190, "w"); T("どうぐ", 14, y0 + 12, "y");
    var list = [];
    if (V.herbs) list.push([D.herb, V.herbs]);
    if (V.keys) list.push([D.key, V.keys]);
    inventory(V).forEach(function (n) { list.push([D.items[n] || "？", ""]); });
    if (!list.length) T("なにも もっていない", 14, y0 + 30, "g");
    list.slice(0, 10).forEach(function (r, i) { T(r[0], 14, y0 + 30 + i * 16); if (r[1] !== "") R(r[1], 160, y0 + 30 + i * 16, "y"); });
    DS.frame(172, y0, 144, 190, "w"); T("じゅもん", 182, y0 + 12, "y"); T("MP", 290, y0 + 12, "g");
    var sb = spellBits(V), any = false;
    D.spells.forEach(function (s, i) {
      var on = (sb >> i) & 1, y = y0 + 30 + i * 16; any = any || on;
      if (on) { T(s, 182, y, V.mp >= D.mp[i] ? "w" : "g"); R(D.mp[i], 306, y, V.mp >= D.mp[i] ? "c" : "g"); }
      else T("‥‥", 182, y, "d");
    });
  }

  // ---- ふっかつのじゅもん ----
  function big(s, x, y, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(2, 2); T(s, 0, 8, c); g.restore(); }
  function drawPassword(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, n = save.pw.length;
    DS.frame(4, y0, 312, 112, "y"); T("ふっかつのじゅもん", 14, y0 + 12, "y");
    if (!n) {
      DS.sysWrap("まだ控えがありません．\n王様に話しかけて「ふっかつのじゅもん」を聞くと，画面に出た呪文をここに自動で控えます．", 14, y0 + 30, 290, 11, "w", 15);
    } else {
      pwSel = Math.max(0, Math.min(n - 1, pwSel));
      var e = save.pw[pwSel], ls = pwLines(e.s);
      DS.sys(stamp(e.t) + (pwSel === 0 ? "（最新）" : "（" + pwSel + " つ前）"), 306, y0 + 9, 10, "c", "right");
      big(ls[0], 56, y0 + 20, "w"); big(ls[1], 56, y0 + 52, "w");
      var x = T("このときの つよさ", 14, y0 + 96, "g");
      x = T("レベル", 150, y0 + 96, "c"); R(e.lv, x + 16, y0 + 96); x = T("G", 206, y0 + 96, "c"); R(e.g, x + 40, y0 + 96); x = T("E", 258, y0 + 96, "c"); R(e.e, x + 40, y0 + 96);
    }
    // 履歴（新しい順に 3 件ずつ）
    var y1 = y0 + 116, top = Math.max(0, Math.min(Math.max(0, n - 3), pwSel - 1));
    DS.frame(4, y1, 248, 76, "w");
    for (var i = 0; i < 3 && top + i < n; i++) {
      var k = top + i, p = save.pw[k], y = y1 + 8 + i * 21;
      if (k === pwSel) DS.rect(8, y - 2, 240, 20, "#203060");
      DS.sys(stamp(p.t).slice(5), 12, y + 3, 10, k === pwSel ? "y" : "g");
      T(p.s.slice(0, 5) + " " + p.s.slice(5, 12) + "‥", 84, y + 8, k === pwSel ? "w" : "g");
      DS.hit("pw:" + k, 8, y - 2, 240, 20);
    }
    DS.button("pwprev", 256, y1, 60, 36, "あたらしい", false, pwSel > 0 ? "w" : "d");
    DS.button("pwnext", 256, y1 + 40, 60, 36, "ふるい", false, pwSel < n - 1 ? "w" : "d");
  }

  // ---- ずかん ----
  function drawBook(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, per = 14, pages = Math.ceil(D.mons.length / per) || 1; page = Math.max(0, Math.min(pages - 1, page));
    var seen = 0, kills = 0; D.mons.forEach(function (_, i) { if (save.seen[i]) seen++; kills += save.kills[i] || 0; });
    T("であった", 8, y0 + 10, "y"); R(seen, 96, y0 + 10); T("たおした", 112, y0 + 10, "y"); R(kills, 216, y0 + 10);
    btn("page", 248, y0, 68, (page + 1) + "‥" + pages + " ▶", "c");
    for (var i = 0; i < per; i++) {
      var id = page * per + i; if (id >= D.mons.length) break;
      var x = 4 + ((i / 7) | 0) * 158, y = y0 + 24 + (i % 7) * 16, s = save.seen[id], on = id === sel;
      if (on) DS.rect(x, y + 1, 154, 16, "#203060");
      T(s ? D.mons[id].n : "？？？", x + 4, y + 9, s ? (on ? "y" : "w") : "d");
      if (save.kills[id]) R(save.kills[id], x + 150, y + 9, "c");
      DS.hit("mon:" + id, x, y, 154, 16);
    }
    var y1 = y0 + 140; DS.frame(4, y1, 312, 52, "w");
    var mn = D.mons[sel];
    if (mn && save.seen[sel]) {
      T(mn.n, 12, y1 + 14, "y"); var x2 = T("であった", 150, y1 + 14, "g"); R(save.seen[sel], x2 + 24, y1 + 14);
      x2 = T("たおした", 232, y1 + 14, "g"); R(save.kills[sel] || 0, x2 + 24, y1 + 14);
      var xx = T("HP", 12, y1 + 34, "c"); R(mn.hp, xx + 28, y1 + 34);
      xx = T("こうげき", 64, y1 + 34, "c"); R(mn.atk, xx + 28, y1 + 34); xx = T("しゅび", 132, y1 + 34, "c"); R(mn.def, xx + 28, y1 + 34);
      xx = T("E", 196, y1 + 34, "c"); R(mn.exp, xx + 28, y1 + 34); xx = T("G", 252, y1 + 34, "c"); R(mn.g, xx + 28, y1 + 34);
    } else DS.sys("出会った敵をタッチすると強さを表示します", 12, y1 + 19, 11, "g");
  }

  // ---- たたかい ----
  // ダメージのめやす：攻撃側の攻撃力 −（守備側の守備力÷2）の 1/4〜1/2（北米版の解析資料の式．NOTES.md）
  function range(a, d) { var b = a - d / 2; if (b < 2) return [0, 1]; return [Math.floor(b / 4), Math.floor(b / 2)]; }
  function drawBattle(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, id = battle && battle.id >= 0 ? battle.id : -1, mn = id >= 0 ? D.mons[id] : null;
    var max = battle ? Math.max(battle.max, V.foe_hp) : 0, c = hpColor(V.foe_hp, max);
    DS.frame(4, y0, 312, 94, mn ? c : "w");
    if (!mn) { T("‥‥", 14, y0 + 20, "g"); }
    else {
      big(mn.n, 14, y0 + 4, "w");
      T("HP", 14, y0 + 44, "c"); R(V.foe_hp, 62, y0 + 44, c); DS.bar(70, y0 + 42, 204, 12, V.foe_hp, max, c); R(max, 306, y0 + 44);
      var x = T("こうげき", 14, y0 + 64, "c"); R(mn.atk, x + 28, y0 + 64); x = T("しゅび", 86, y0 + 64, "c"); R(mn.def, x + 28, y0 + 64);
      x = T("E", 174, y0 + 64, "c"); R(mn.exp, x + 28, y0 + 64); x = T("G", 222, y0 + 64, "c"); R(mn.g, x + 28, y0 + 64);
      x = T("たおした かず", 14, y0 + 80, "g"); R(save.kills[id] || 0, x + 36, y0 + 80);
      x = T("さいだいHP", 174, y0 + 80, "g"); R(mn.hp, x + 28, y0 + 80);
    }
    var y1 = y0 + 96; DS.frame(4, y1, 312, 96, "w");
    nameGlyphs(V, 14, y1 + 12, "y");
    T("HP", 14, y1 + 30, "c"); R(V.hp, 62, y1 + 30, hpColor(V.hp, V.mhp)); DS.bar(70, y1 + 29, 204, 10, V.hp, V.mhp, hpColor(V.hp, V.mhp)); R(V.mhp, 306, y1 + 30);
    T("MP", 14, y1 + 46, "c"); R(V.mp, 62, y1 + 46); DS.bar(70, y1 + 45, 204, 10, V.mp, V.mmp, "c"); R(V.mmp, 306, y1 + 46);
    if (mn) {
      var a = range(V.atk, mn.def), b = V.def >= mn.atk ? [0, Math.floor((mn.atk + 4) / 6)] : range(mn.atk, V.def);
      T("ダメージのめやす", 60, y1 + 12, "g");
      var x3 = T("あたえる", 14, y1 + 64, "c"); T(a[0] + "‥" + a[1], x3 + 8, y1 + 64, "w");
      x3 = T("うける", 150, y1 + 64, "c"); T(b[0] + "‥" + b[1], x3 + 8, y1 + 64, b[1] >= V.hp ? "r" : "w");
      if (a[1] > 0 && V.foe_hp > 0) { x3 = T("あと", 14, y1 + 80, "g"); T(Math.ceil(V.foe_hp / a[1]) + "かい いじょうで たおせる", x3 + 8, y1 + 80, "g"); }
    }
  }

  function toast() {
    if (msgT <= 0) return; msgT--;
    var w = DS.textW(msg) + 16, x = (W - w) >> 1, y = H - DS.TAB_H - 26;
    DS.frame(x, y, w, 24, "y", "#000"); T(msg, x + 8, y + 11, "y");
  }

  DS.start({
    assets: { font: "assets/font.png", world: "assets/world.png" },
    font: { rows: ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ",
                   "らりるれろわをんっゃゅょ\u0000\u0000\u0000メ", "ラロドルレコンタシホイマカムー。", "、\u0000\u0000゛゜＊▶▼：\u0000\u0000\u0000\u0000\u0000\u0000 ", "？！「HMPGEミスキト‥"],
            daku: "above", dakuIdx: 0x51, handakuIdx: 0x52,
            alias: { "リ": "り", "ヘ": "へ", "?": "？", "!": "！", ":": "：", "　": " ", "…": "‥" } },
    init: function (V) {
      var d = { map: 1, px: 43, py: 43, n0: 0x5F, n1: 0x5F, n2: 0x5F, n3: 0x5F, exp: 0, gold: 0, equip: 0, keys: 0, herbs: 0, inv0: 0, inv1: 0, inv2: 0, inv3: 0,
                hp: 0, mp: 0, lv: 1, str: 0, agi: 0, mhp: 0, mmp: 0, atk: 0, def: 0, spells: 0, flags: 0, light: 0, foe: 0, foe_hp: 0, bwin: 0xFF };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("demo")) {       // 画面確認用の仮の記録（?demo=1）
        save = { seen: { 0: 5, 1: 3, 2: 2, 4: 1, 9: 1 }, kills: { 0: 4, 1: 3, 2: 1 }, visited: { 4: 1, 8: 1, 9: 1 }, lastWorld: { x: 43, y: 43 },
                 pw: [{ s: "あいうえおかきくけこさしすせそたちつてと", t: 1798300800000, lv: 1, g: 0, e: 0 }, { s: "なにぬねのはひふへほまみむめもやゆよらり", t: 1798214400000, lv: 3, g: 120, e: 47 }] };
        persist = function () {}; trails = {}; trailDirty = false;
        var t = (trails[1] = new Uint8Array(D.world[0] * D.world[1])); for (var x = 40; x < 49; x++) t[43 * D.world[0] + x] = 1; for (var y = 41; y < 44; y++) t[y * D.world[0] + 48] = 1;
      }
    },
    update: update,
    draw: function (g, V) {
      if (inBattle(V) && !peek) drawBattle(V); else [drawMap, drawStatus, drawItems, drawPassword, drawBook][tab](V);
      header(V);
      DS.tabs(inBattle(V) && !peek ? ["ちず", "つよさ", "もちもの", "ふっかつ", "ずかん"] : TABS, inBattle(V) && !peek ? -1 : tab);
      toast();
    },
    tap: function (id) {
      var V = DS.V, bt = inBattle(V);
      if (id && id.indexOf("tab:") === 0) { var t = +id.slice(4); if (bt && peek && t === tab) peek = false; else { tab = t; if (bt) peek = true; } return; }
      if (bt && !peek) return;
      if (bt && peek && !id) { peek = false; return; }
      if (id === "zoom") zoom = (zoom + 1) % (V.map === 1 || showWorld ? 3 : 2);
      else if (id === "world") { showWorld = true; zoom = 2; }
      else if (id === "here") { showWorld = false; zoom = 0; }
      else if (id === "page") page = (page + 1) % Math.max(1, Math.ceil(D.mons.length / 14));
      else if (id === "pwprev") pwSel = Math.max(0, pwSel - 1);
      else if (id === "pwnext") pwSel = Math.min(save.pw.length - 1, pwSel + 1);
      else if (id && id.indexOf("pw:") === 0) pwSel = +id.slice(3);
      else if (id && id.indexOf("mon:") === 0) sel = +id.slice(4);
    },
    closed: saveTrails
  });
})();
