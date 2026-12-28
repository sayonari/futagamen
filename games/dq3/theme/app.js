/* ドラゴンクエストIII 2画面目
 *  ちず     … 世界地図（本物の絵）と現在地・足あと・昼夜．町や洞窟の中は，歩いた所を塗っていく自動地図
 *  つよさ   … 4 人ぶんの 職業・レベル・HP・MP・能力・経験値
 *  もちもの … 4 人ぶんの持ち物（E＝装備中），ゴールド，持っている かぎ・オーブ
 *  じゅもん … 覚えた呪文（タッチで人を切り替え）
 *  ずかん   … 出会った敵・倒した数・見た最大 HP
 *  戦闘中は自動で「たたかい」画面（敵のグループ・残りの数・1 体ごとの HP，味方の HP・MP）に切り替わる
 * 名前の表（道具・呪文・敵・職業），呪文の並び順，世界地図のデータは build.py が ROM から作る assets/data.js（window.DQ3）を使う．
 * この中に書いてあるのは，画面の文と，場所の種類の呼び名だけ．
 */
(function () {
  "use strict";
  var W = 320, H = 240, HEAD = 20, VIEW_Y = HEAD, VIEW_H = H - DS.TAB_H - HEAD;   // 表示域 y=20〜214（高さ 194）
  var D = window.DQ3 || { items: [], spells: [], mons: [], classes: [], order: [[], [], []], places: [], ntiles: 0, ids: "" };
  var TABS = ["ちず", "つよさ", "もちもの", "じゅもん", "ずかん", "くわしく"];
  var tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 0), page = +(DS.q.get("page") || 0), sel = +(DS.q.get("sel") || 0), who = +(DS.q.get("who") || 0), spPage = 0;
  var showWorld = DS.q.get("world") === "1", peek = false;
  var N = 256, IDS = new Uint8Array(N * N);
  try { var bin = atob(D.ids); for (var i = 0; i < bin.length && i < IDS.length; i++) IDS[i] = bin.charCodeAt(i); } catch (e) {}

  // 場所の種類の呼び名（世界地図の絵から分けたもの）と，実際に歩いて確かめたマップ番号の呼び名（NOTES.md）
  var KIND = { town: "まち", castle: "しろ", cave: "どうくつ", hokora: "ほこら", tower: "とう", pyramid: "ピラミッド", hole: "あな" };
  var HOME = D.home || "まち", MAPN = { 0: HOME, 65: HOME + " じたく 2かい", 70: HOME + "のしろ 1かい", 71: HOME + "のしろ 2かい" };      // 地名は build.py が ROM の地名の表から読む
  function placeLabel(p, i) { if (!save.visited[i]) return "？"; return p.map === 0 ? MAPN[0] : KIND[p.kind] || "？"; }

  // ---- 保存するもの ----
  var save = DS.load("dq3_ds", { seen: {}, kills: {}, maxhp: {}, visited: {}, lastWorld: { x: 169, y: 218 } });
  var trails = {}, trailDirty = false;
  function persist() { DS.save("dq3_ds", save); }
  function trail(key, n) {
    if (trails[key]) return trails[key];
    var t = new Uint8Array(n), s = DS.load("dq3_trail_" + key, null);
    if (s) { try { var b = atob(s); for (var i = 0; i < b.length && i < n; i++) t[i] = b.charCodeAt(i); } catch (e) {} }
    return (trails[key] = t);
  }
  function saveTrails() {
    if (!trailDirty) return; trailDirty = false;
    for (var k in trails) if (trails[k].dirty) {
      var s = "", t = trails[k]; for (var i = 0; i < t.length; i++) s += String.fromCharCode(t[i]);
      DS.save("dq3_trail_" + k, btoa(s)); t.dirty = false;
    }
  }
  setInterval(saveTrails, 10000);

  // ---- 小物 ----
  function T(s, x, y, c) { return DS.text(s, x, y, c || "w"); }
  function R(s, rx, y, c) { return DS.rtext(String(s), rx, y, c || "w"); }
  function hpColor(v, m) { if (!v) return "r"; var r = m > 0 ? v / m : 0; return r > 0.5 ? "n" : r > 0.25 ? "y" : "r"; }
  function btn(id, x, y, w, label, c) { DS.frame(x, y, w, 20, c || "w", "#000"); DS.ctext(label, x + w / 2, y + 9, c || "w"); DS.hit(id, x, y, w, 20); }
  // 仲間 k（0〜3）．$07B1+k が $FF なら居ない
  function has(V, k) { return V["pt" + k] !== 0xFF && V["pt" + k] !== undefined; }
  function members(V) { var o = []; for (var k = 0; k < 4; k++) if (has(V, k)) o.push(k); return o; }
  function alive(V, k) { return ((V["st" + k] >> 8) & 0x80) !== 0; }
  function condition(V, k) {
    if (!alive(V,k)) return "しに";
    var st=V["st"+k]>>8, names=[];
    if(st&0x20) names.push("どく");
    if(st&0x40) names.push("まひ");
    return names.length?names.join("・"):"生存";
  }
  function nameGlyphs(V, k, x, y, c) {
    [V["nm" + k + "_0"] & 255, V["nm" + k + "_0"] >> 8, V["nm" + k + "_1"] & 255, V["nm" + k + "_1"] >> 8].forEach(function (b, i) { if (b > 0 && b < 0x90) DS.glyph(b, x + i * 8, y, c || "w"); });
  }
  function exp(V, k) { return V["ex" + k] + V["exh" + k] * 65536; }
  function gold(V) { return V.gold + V.goldh * 65536; }
  function itemsOf(V, k) {
    var o = [];
    for (var j = 0; j < 4; j++) { var v = V["it" + k + "_" + j]; [v & 255, v >> 8].forEach(function (b) { if (b !== 0xFF) o.push({ id: b & 0x7F, e: b >> 7 }); }); }
    return o;
  }
  // 覚えた呪文：1 人 8 バイト．勇者は表 0 の 32 個（戦闘 24＋移動中 8）を前半 4 バイトに，
  // ほかの職業は魔法使い系（表 1）を前半 4 バイト，僧侶系（表 2）を後半 4 バイトに持つ
  function spellsOf(V, k) {
    var bytes = [], o = [], seenId = {};
    for (var j = 0; j < 4; j++) { var v = V["sp" + k + "_" + j]; bytes.push(v & 255, v >> 8); }
    var hero = V["cls" + k] === 0, tabs = hero ? [[0, 0]] : [[1, 0], [2, 4]];
    tabs.forEach(function (tb) {
      for (var i = 0; i < 32; i++) if ((bytes[tb[1] + (i >> 3)] >> (i & 7)) & 1) {
        var id = D.order[tb[0]][i]; if (id === undefined || id === 0xFF) continue;
        if (seenId[id]) { if (i >= 24) seenId[id].f = 1; continue; }
        o.push(seenId[id] = { id: id, f: i >= 24 ? 1 : 0, b: i < 24 ? 1 : 0 });
      }
    });
    return o;
  }
  // 昼夜：$06DF は世界地図を 1 歩あるくごとに 1 増え，203 の次は 0．画面の色が変わる境目（31，61，91，121，151，181）は実測
  function phase(t) { return t <= 30 ? "あさ" : t <= 90 ? "ひる" : t <= 120 ? "ゆうがた" : t <= 180 ? "よる" : "よあけまえ"; }
  function isNight(t) { return t > 120; }
  function sun(x, y, night) {
    var g = DS.g;
    if (night) { g.fillStyle = "#f8d878"; g.fillRect(x + 2, y, 4, 8); g.fillRect(x + 1, y + 1, 6, 6); g.fillRect(x, y + 2, 8, 4); g.fillStyle = "#000"; g.fillRect(x + 4, y, 4, 5); g.fillRect(x + 3, y + 1, 4, 3); }
    else { g.fillStyle = "#fca044"; g.fillRect(x + 2, y, 4, 8); g.fillRect(x, y + 2, 8, 4); g.fillRect(x + 1, y + 1, 6, 6); g.fillStyle = "#f8d878"; g.fillRect(x + 2, y + 2, 4, 4); }
  }

  // ---- 戦闘 ----
  // $32 が $FD の間を戦闘中とする（実測．NOTES.md）．敵は最大 8 枠：HP は $0500+2k，生きている印は $0531+2k のビット 7．
  // グループ（最大 4）の敵の番号は $056D〜，出たときの数は $0571〜．枠はグループ順に前から詰めて割り当てられる
  function inBattle(V) { return V.bf === 0xFD; }
  var battle = null;
  function groupsOf(V) {
    var o = [], s = 0;
    for (var g = 0; g < 4; g++) { var id = V["gm" + g], n = V["gc" + g]; if (id === 0xFF || id === undefined || !n || id >= D.mons.length) continue; o.push({ id: id, n: n, s: s }); s += n; }
    return o;
  }
  function sig(gs) { return gs.map(function (g) { return g.id + ":" + g.n; }).join(","); }
  function update(V, first) {
    if (!DS.ext && tab >= 5) tab = 0;
    var bt = inBattle(V), world = V.area === 0;
    // 足あと・入った場所
    if (!bt && world) {
      var t = trail("w", N * N), i = V.wy * N + V.wx;
      if (!t[i]) { t[i] = 1; t.dirty = true; trailDirty = true; }
      save.lastWorld = { x: V.wx, y: V.wy };
    } else if (!bt && V.mw && V.mh && V.px < V.mw && V.py < V.mh) {
      var t2 = trail("m" + V.map + "_" + V.mw + "x" + V.mh, V.mw * V.mh), i2 = V.py * V.mw + V.px;
      if (!t2[i2]) { t2[i2] = 1; t2.dirty = true; trailDirty = true; }
      if (wasWorld) {         // 世界地図から中へ入った：すぐそばの場所を「行った」にする
        var lw = save.lastWorld;
        D.places.forEach(function (p, k) {
          if (lw.x >= p.x - 1 && lw.x <= p.x + p.w && lw.y >= p.y - 1 && lw.y <= p.y + p.h && !save.visited[k]) { save.visited[k] = 1; persist(); }
        });
      }
    }
    if (!bt) wasWorld = world;
    // 戦闘：始まったらグループと HP を控え，終わったときに「出会った」「倒した」を数える
    if (bt) {
      var gs = groupsOf(V), any = false, k;
      for (k = 0; k < 8; k++) if (V["eh" + k] > 0 && (V["es" + k] & 0x80)) any = true;
      if (gs.length && (any || battle) && (!battle || (battle.sig !== sig(gs) && !battle.hit))) battle = { sig: sig(gs), gs: gs, max: [0, 0, 0, 0, 0, 0, 0, 0], hp: [0, 0, 0, 0, 0, 0, 0, 0], hit: false };
      if (battle) for (k = 0; k < 8; k++) {
        var hp = V["eh" + k];
        if (battle.max[k] && hp < battle.hp[k]) battle.hit = true;
        if (hp > battle.max[k]) battle.max[k] = hp;
        battle.hp[k] = hp;
      }
    } else if (battle) {
      battle.gs.forEach(function (g) {
        save.seen[g.id] = (save.seen[g.id] || 0) + 1;
        for (var k = g.s; k < g.s + g.n && k < 8; k++) {
          if (battle.max[k] > (save.maxhp[g.id] || 0)) save.maxhp[g.id] = battle.max[k];
          if (battle.max[k] && battle.hp[k] === 0) save.kills[g.id] = (save.kills[g.id] || 0) + 1;
        }
      });
      persist(); battle = null; peek = false;
    }
  }
  var wasWorld = true;

  // ---- 上の帯：4 人の HP，ゴールド，昼夜 ----
  function header(V) {
    DS.rect(0, 0, W, HEAD, "#000"); DS.rect(0, HEAD - 1, W, 1, "#fff");
    var y = 9;
    members(V).forEach(function (k, i) {
      var x = 4 + i * 54, b = V["nm" + k + "_0"] & 255;
      if (b > 0 && b < 0x90) DS.glyph(b, x, y, "y");
      if (alive(V, k)) R(V["hp" + k], x + 44, y, hpColor(V["hp" + k], V["mhp" + k])); else R("しに", x + 44, y, "r");
    });
    T("G", 222, y, "c"); R(gold(V), 290, y);
    sun(302, 9, isNight(V.time));
  }

  // ---- ちず ----
  function marker(x, y, s) {
    var b = (DS.tick >> 2) & 1, g = DS.g; x = Math.round(x); y = Math.round(y);
    if (s >= 12) {
      g.fillStyle = "#000"; g.fillRect(x - 3, y - 3, s + 6, 1); g.fillRect(x - 3, y + s + 2, s + 6, 1); g.fillRect(x - 3, y - 3, 1, s + 6); g.fillRect(x + s + 2, y - 3, 1, s + 6);
      g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(x - 2, y - 2, s + 4, 2); g.fillRect(x - 2, y + s, s + 4, 2); g.fillRect(x - 2, y - 2, 2, s + 4); g.fillRect(x + s, y - 2, 2, s + 4);
      return;
    }
    s = Math.max(5, s); x -= (s > 4 ? ((s - 4) >> 1) : 0); y -= (s > 4 ? ((s - 4) >> 1) : 0);
    g.fillStyle = "#000"; g.fillRect(x - 1, y - 1, s + 2, s + 2);
    g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(x, y, s, s);
    g.fillStyle = b ? "#f83800" : "#fff"; g.fillRect(x + 1, y + 1, s - 2, s - 2);
  }
  function label(s, cx, y) {
    var w = DS.textW(s) + 4, x = Math.max(0, Math.min(W - w, Math.round(cx - w / 2)));
    DS.g.fillStyle = "rgba(0,0,0,.72)"; DS.g.fillRect(x, y, w, 17); T(s, x + 2, y + 8, "w");
  }
  function wrapD(a, b) { var d = ((a - b) % N + N) % N; return d > N / 2 ? d - N : d; }      // 地図は上下左右がつながっている
  function drawWorld(V, px, py, here) {
    var g = DS.g, mh = VIEW_H - 17, infoY = H - DS.TAB_H - 17, tr = trail("w", N * N), x, y;
    if (zoom === 0) {                 // ちかく：16 画素の絵を 1 マスずつ並べる
      var ox = 152 - px * 16, oy = VIEW_Y + 80 - py * 16, im = DS.img.tiles;
      g.save(); g.beginPath(); g.rect(0, VIEW_Y, W, mh); g.clip();
      for (y = py - 6; y <= py + 6; y++) for (x = px - 10; x <= px + 11; x++) {
        var mx = (x % N + N) % N, my = (y % N + N) % N, id = IDS[my * N + mx], dx = ox + x * 16, dy = oy + y * 16;
        if (im && im.naturalWidth) g.drawImage(im, (id & 15) * 16, (id >> 4) * 16, 16, 16, dx, dy, 16, 16);
        if (tr[my * N + mx]) { g.fillStyle = "rgba(248,216,120,.85)"; g.fillRect(dx + 6, dy + 6, 4, 4); }
      }
      D.places.forEach(function (p, k) {
        var qx = ox + (px + wrapD(p.x, px)) * 16, qy = oy + (py + wrapD(p.y, py)) * 16;
        if (qx < -40 || qx > W + 8 || qy < VIEW_Y - 20 || qy + p.h * 16 > infoY - 16) return;
        label(placeLabel(p, k), qx + p.w * 8, qy + p.h * 16);
      });
      marker(ox + px * 16, oy + py * 16, 16);
      g.restore();
    } else {                          // ひろく（1 マス 4 画素）／ぜんたい（177 画素に収める）
      var sm = DS.img.small, side = zoom === 2, sc = side ? mh / 1024 : 1, cs = 4 * sc;
      var vw = side ? N : 80, vh = side ? N : mh / 4, x0 = side ? 0 : px - 40, y0 = side ? 0 : py - vh / 2, ax = 0, ay = VIEW_Y;
      g.save(); g.beginPath(); g.rect(ax, ay, side ? mh : W, mh); g.clip();
      if (sm && sm.naturalWidth) {
        g.imageSmoothingEnabled = side;
        for (var qy2 = -1; qy2 <= 1; qy2++) for (var qx2 = -1; qx2 <= 1; qx2++) g.drawImage(sm, ax + (qx2 * N - x0) * cs, ay + (qy2 * N - y0) * cs, 1024 * sc, 1024 * sc);
        g.imageSmoothingEnabled = false;
      }
      var pos = function (tx, ty) { return [ax + (side ? tx : px + wrapD(tx, px) - x0) * cs, ay + (side ? ty : py + wrapD(ty, py) - y0) * cs]; };
      g.fillStyle = "rgba(248,216,120,.9)";
      if (side) { for (i = 0; i < N * N; i++) if (tr[i]) g.fillRect(ax + (i & 255) * cs, ay + (i >> 8) * cs, 1, 1); }
      else for (y = Math.floor(y0); y < y0 + vh; y++) for (x = x0; x < x0 + vw; x++) if (tr[((y % N + N) % N) * N + ((x % N + N) % N)]) g.fillRect(ax + (x - x0) * cs + 1, ay + (y - y0) * cs + 1, 2, 2);
      D.places.forEach(function (p, k) {
        var q = pos(p.x, p.y), s = side ? 2 : 4, c = save.visited[k] ? "#f8d878" : "#fcfcfc";
        g.fillStyle = "#000"; g.fillRect(Math.round(q[0]) - 1, Math.round(q[1]) - 1, s + 2, s + 2); g.fillStyle = c; g.fillRect(Math.round(q[0]), Math.round(q[1]), s, s);
      });
      var q0 = pos(px, py); marker(q0[0], q0[1], Math.round(cs));
      g.restore();
      if (side) {
        x = mh + 4; DS.frame(x, VIEW_Y + 1, W - x - 2, mh - 2, "w");
        T("げんざいち", x + 8, VIEW_Y + 12, "y");
        T("よこ", x + 8, VIEW_Y + 30, "c"); R(px, x + 126, VIEW_Y + 30); T("たて", x + 8, VIEW_Y + 46, "c"); R(py, x + 126, VIEW_Y + 46);
        var nv = 0; D.places.forEach(function (_, k) { if (save.visited[k]) nv++; });
        T("いった ばしょ", x + 8, VIEW_Y + 70, "y"); R(nv, x + 94, VIEW_Y + 86); T("の", x + 98, VIEW_Y + 86, "g"); R(D.places.length, x + 126, VIEW_Y + 86, "g");
        var n = 0; for (i = 0; i < tr.length; i++) n += tr[i];
        T("あしあと", x + 8, VIEW_Y + 110, "y"); R(n, x + 126, VIEW_Y + 110);
        T("じかん", x + 8, VIEW_Y + 134, "y"); R(V.time, x + 126, VIEW_Y + 134); T(phase(V.time), x + 8, VIEW_Y + 150);
      }
    }
    DS.rect(0, infoY, W, 17, "#000");
    if (!here) { T("せかいちず", 4, infoY + 8, "y"); btn("here", W - 64, infoY - 3, 64, "もどる", "c"); }
    else {
      var t = V.time, left = t <= 120 ? 121 - t : 204 - t, xx = T(phase(t), 4, infoY + 8, isNight(t) ? "c" : "y");
      xx = T(isNight(t) ? "あさまで" : "よるまで", xx + 8, infoY + 8, "g"); xx = T(String(left), xx + 4, infoY + 8); T("ぽ", xx, infoY + 8, "g");
      T(["ちかく", "ひろく", "ぜんたい"][zoom], W - 68, infoY + 8, "y");
    }
    DS.hit("zoom", 0, VIEW_Y, W, VIEW_H - 18);
  }
  // 町・城・洞窟の中：絵は持っていないので，歩いたマスを塗っていく
  function drawInside(V) {
    var g = DS.g, mh = VIEW_H - 17, infoY = H - DS.TAB_H - 17, mw = V.mw, hh = V.mh;
    if (mw && hh) {
      var cs = Math.max(2, Math.min(8, Math.floor(Math.min(312 / mw, (mh - 8) / hh)))), ox = Math.round((W - mw * cs) / 2), oy = VIEW_Y + Math.round((mh - hh * cs) / 2);
      g.fillStyle = "#202020"; g.fillRect(ox - 1, oy - 1, mw * cs + 2, hh * cs + 2); g.fillStyle = "#000"; g.fillRect(ox, oy, mw * cs, hh * cs);
      var t = trail("m" + V.map + "_" + mw + "x" + hh, mw * hh);
      g.fillStyle = "#a08040";
      for (var i = 0; i < t.length; i++) if (t[i]) g.fillRect(ox + (i % mw) * cs, oy + ((i / mw) | 0) * cs, cs, cs);
      if (V.px < mw && V.py < hh) marker(ox + V.px * cs, oy + V.py * cs, cs);
    }
    DS.rect(0, infoY, W, 17, "#000");
    var nm = MAPN[V.map], x;
    if (nm) T(nm, 4, infoY + 8); else { x = T("マップ", 4, infoY + 8, "g"); T(String(V.map), x + 4, infoY + 8); }
    btn("world", W - 92, infoY - 3, 92, "せかいちず", "c");
  }
  function drawMap(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    if (V.area === 0) drawWorld(V, V.wx, V.wy, true);
    else if (showWorld) drawWorld(V, save.lastWorld.x, save.lastWorld.y, false);
    else drawInside(V);
  }

  // ---- つよさ ----
  function col(i) { return 4 + i * 78; }
  function drawStatus(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var ms = members(V), y0 = VIEW_Y + 12;
    ms.forEach(function (k, i) {
      var x = col(i), a = alive(V, k), y = y0;
      DS.frame(x, VIEW_Y + 1, 78, VIEW_H - 2, a ? "w" : "r");
      nameGlyphs(V, k, x + 8, y, "y"); if (!a) R("しに", x + 72, y, "r");
      T(D.classes[V["cls" + k] & 7] || "？", x + 8, y += 16, "c");
      T("LV", x + 8, y += 16, "c"); R(V["lv" + k], x + 72, y);
      T("H", x + 8, y += 16, "c"); R(V["hp" + k], x + 44, y, hpColor(V["hp" + k], V["mhp" + k])); R(V["mhp" + k], x + 72, y, "g");
      T("M", x + 8, y += 16, "c"); R(V["mp" + k], x + 44, y); R(V["mmp" + k], x + 72, y, "g");
      [["ちから", "str"], ["すばやさ", "agi"], ["たいりょく", "vit"], ["かしこさ", "int"], ["うんのよさ", "luk"]].forEach(function (r) { T(r[0], x + 8, y += 16, "c"); R(V[r[1] + k], x + 72, y); });
      T("E", x + 8, y += 16, "c"); R(exp(V, k), x + 72, y);
    });
    if (!ms.length) T("‥‥", 14, y0, "g");
  }

  // $94AE/$951F と同じ計算．能力は現在の値，装備の係数は手元のROMから生成．
  function combatStats(V, k) {
    if (!D.equipPower) return null;
    var its = itemsOf(V,k).filter(function (it) { return it.e; }), eq = [null,null,null,null];
    its.forEach(function (it) {
      var n=it.id, slot=n<0x20 || n===0x4A ? 0 : n<0x38 ? 1 : n<0x3F ? 2 : n<0x47 ? 3 : -1;
      if (slot>=0 && eq[slot]===null) eq[slot]=n;
    });
    var str=V["str"+k], agi=V["agi"+k], cls=V["cls"+k]&7;
    if (its.some(function(it){return it.id===0x4B;})) agi=Math.min(255,agi*2);
    var attack=str, defense=agi>>1, weapon=eq[0];
    if (weapon!==null) {
      var p=D.equipPower[weapon];
      attack=cls!==6 || weapon===9 ? str+p : weapon===0x4A ? str+55 : Math.max(0,str-(p>>1));
    }
    for(var i=1;i<4;i++) if(eq[i]!==null) defense+=D.equipPower[eq[i]];
    return {attack:attack,defense:defense};
  }
  function drawDetails(V) {
    DS.rect(0,VIEW_Y,W,VIEW_H,"#000");
    if(!DS.ext) { DS.sys("自前アプリで使えます",12,60,13,"g");return; }
    members(V).forEach(function(k,i){
      var x=col(i), stats=combatStats(V,k), next=V.nextExp;
      DS.frame(x,22,78,172,alive(V,k)?"w":"r"); nameGlyphs(V,k,x+7,34,"y");
      DS.sys("こうげき",x+7,57,10,"c");DS.sys(stats?String(stats.attack):"--",x+70,74,17,"w","right");
      DS.sys("しゅび",x+7,100,10,"c");DS.sys(stats?String(stats.defense):"--",x+70,117,17,"w","right");
      DS.sys("次のLVまで",x+7,143,9,"c");
      var value="--";
      if (V["lv"+k]>=99) value="最大LV";
      else if(Array.isArray(next)&&next.length===12) { var n=next[k*3]+next[k*3+1]*256+next[k*3+2]*65536; if(n>=exp(V,k)&&n<10000000) value=String(n-exp(V,k)); }
      DS.sys(value,x+70,160,11,"w","right");
      DS.sys(condition(V,k),x+7,181,9,condition(V,k)==="生存"?"g":"r");
    });
    DS.sys("装備込みの基本値．戦闘中の呪文補正は含みません",8,201,9,"g");
  }

  // ---- もちもの ----
  function drawItems(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var ms = members(V), y0 = VIEW_Y + 12, keys = 0, orbs = 0;
    ms.forEach(function (k, i) {
      var x = col(i), its = itemsOf(V, k);
      DS.frame(x, VIEW_Y + 1, 78, 150, "w"); nameGlyphs(V, k, x + 8, y0, "y");
      its.forEach(function (it, j) {
        var y = y0 + 16 + j * 16, key = it.id >= 88 && it.id <= 90, orb = it.id >= 119 && it.id <= 124;
        if (key) keys++; if (orb) orbs++;
        if (it.e) T("E", x + 4, y, "y");
        T(D.items[it.id] || "？", x + 14, y, key || orb ? "c" : "w");
      });
      if (!its.length) T("なし", x + 14, y0 + 16, "g");
    });
    var y1 = VIEW_Y + 153; DS.frame(4, y1, 312, 40, "w");
    var x = T("G", 14, y1 + 14, "c"); R(gold(V), x + 64, y1 + 14);
    x = T("かぎ", 110, y1 + 14, "c"); R(keys, x + 20, y1 + 14); x = T("オーブ", 170, y1 + 14, "c"); R(orbs, x + 20, y1 + 14);
    DS.sys("E＝装備中．かぎ・オーブは いま持っている数", 14, y1 + 24, 9, "g");
  }

  // ---- じゅもん ----
  function drawSpells(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var ms = members(V), y0 = VIEW_Y + 2;
    if (ms.indexOf(who) < 0) who = ms[0] || 0;
    ms.forEach(function (k, i) {
      var x = col(i), on = k === who;
      DS.frame(x, y0, 78, 22, on ? "y" : "w", on ? "#303030" : "#000"); nameGlyphs(V, k, x + 8, y0 + 10, on ? "y" : "w");
      R(V["mp" + k], x + 72, y0 + 10, "c"); DS.hit("who:" + k, x, y0, 78, 22);
    });
    var sp = spellsOf(V, who), per = 30, pages = Math.max(1, Math.ceil(sp.length / per)); spPage = spPage % pages;
    DS.frame(4, y0 + 24, 312, 168, "w");
    if (!sp.length) T("じゅもんを おぼえていない", 14, y0 + 40, "g");
    sp.slice(spPage * per, spPage * per + per).forEach(function (s, i) {
      var x = 14 + ((i / 10) | 0) * 100, y = y0 + 38 + (i % 10) * 15;
      T(D.spells[s.id] || "？", x, y, s.b ? "w" : "c"); if (s.f && s.b) DS.rect(x - 5, y + 2, 3, 3, "c");
    });
    DS.sys("白＝戦闘で使える　青＝移動中だけ　青い点＝どちらでも", 14, y0 + 179, 9, "g");
    if (pages > 1) { R((spPage + 1) + "‥" + pages, 306, y0 + 180, "y"); DS.hit("sppage", 4, y0 + 24, 312, 168); }
  }

  // ---- ずかん ----
  function drawBook(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, per = 14, pages = Math.ceil(D.mons.length / per) || 1; page = Math.max(0, Math.min(pages - 1, page));
    var seen = 0, kills = 0; D.mons.forEach(function (_, i) { if (save.seen[i]) seen++; kills += save.kills[i] || 0; });
    T("であった", 8, y0 + 10, "y"); R(seen, 96, y0 + 10); T("たおした", 112, y0 + 10, "y"); R(kills, 216, y0 + 10);
    btn("page", 240, y0, 76, (page + 1) + "‥" + pages + " ▶", "c");
    for (var i = 0; i < per; i++) {
      var id = page * per + i; if (id >= D.mons.length) break;
      var x = 4 + ((i / 7) | 0) * 158, y = y0 + 24 + (i % 7) * 16, s = save.seen[id], on = id === sel;
      if (on) DS.rect(x, y + 1, 154, 16, "#203060");
      T(s ? D.mons[id] : "？？？", x + 4, y + 9, s ? (on ? "y" : "w") : "d");
      if (save.kills[id]) R(save.kills[id], x + 150, y + 9, "c");
      DS.hit("mon:" + id, x, y, 154, 16);
    }
    var y1 = y0 + 140; DS.frame(4, y1, 312, 52, "w");
    if (D.mons[sel] && save.seen[sel]) {
      T(D.mons[sel], 12, y1 + 14, "y");
      var x2 = T("であった", 12, y1 + 34, "c"); R(save.seen[sel], x2 + 28, y1 + 34);
      x2 = T("たおした", 112, y1 + 34, "c"); R(save.kills[sel] || 0, x2 + 28, y1 + 34);
      T("みた さいだいHP", 196, y1 + 34, "c"); R(save.maxhp[sel] || 0, 306, y1 + 34);
    } else DS.sys("出会った敵をタッチすると記録を表示します", 12, y1 + 19, 11, "g");
  }

  // ---- たたかい ----
  function drawBattle(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2; DS.frame(4, y0, 312, 112, "w");
    if (!battle) T("‥‥", 14, y0 + 20, "g");
    else battle.gs.forEach(function (g, i) {
      var y = y0 + 14 + i * 25, left = 0, k, n = Math.min(g.n, 8 - g.s);
      for (k = g.s; k < g.s + n; k++) if (V["eh" + k] > 0) left++;
      T(D.mons[g.id], 14, y, left ? "y" : "g"); R(left, 150, y, left ? "w" : "g"); T("ひき", 152, y, "g");
      // 1 体ごとの HP（数字と帯）．体数が多いときは幅を詰め，3 桁以上の数字は省く
      var sw = Math.min(34, Math.floor(136 / Math.max(1, n)));
      for (k = 0; k < n; k++) {
        var hp = V["eh" + (g.s + k)], mx = battle.max[g.s + k] || hp, x = 176 + k * sw, c = hpColor(hp, mx);
        if (hp <= 0) R("‥", x + sw - 2, y, "d"); else if (sw >= 26 || hp < 100) R(hp, x + sw - 2, y, c);
        DS.rect(x + 2, y + 10, sw - 4, 3, "#404040"); if (hp > 0) DS.rect(x + 2, y + 10, Math.max(1, Math.round((sw - 4) * hp / Math.max(1, mx))), 3, c);
      }
    });
    var y1 = y0 + 114; DS.frame(4, y1, 312, 78, "w");
    members(V).forEach(function (k, i) {
      var x = 10 + i * 76, a = alive(V, k);
      nameGlyphs(V, k, x, y1 + 12, "y");
      T("H", x, y1 + 30, "c"); if (a) R(V["hp" + k], x + 44, y1 + 30, hpColor(V["hp" + k], V["mhp" + k])); else R("しに", x + 44, y1 + 30, "r");
      R(V["mhp" + k], x + 70, y1 + 30, "g");
      T("M", x, y1 + 46, "c"); R(V["mp" + k], x + 44, y1 + 46); R(V["mmp" + k], x + 70, y1 + 46, "g");
      DS.bar(x, y1 + 60, 70, 8, V["hp" + k], V["mhp" + k], hpColor(V["hp" + k], V["mhp" + k]));
    });
  }

  DS.start({
    assets: { font: "assets/font.png", tiles: "assets/world_tiles.png", small: "assets/world_small.png" },
    font: { rows: ["\u00000123456789あいうえお", "かきくけこさしすせそたちつてとな", "にぬねのはひふへほまみむめもやゆ", "よらりるれろわをんっゃゅょアイオ",
                   "カキクコサシスタテトナソヌハヒフ", "ホマミムメモラルレロンエニネノャ", "ッ\u0000\u0000LMPV×。.\u0000\u0000\u0000\u0000？！", "「＊▶▼：‥\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000ー",
                   "\u0000\u0000\u0000\u0000→ABCDEFGH"],
            daku: "above", dakuIdx: 0x6A, handakuIdx: 0x6B,
            alias: { "リ": "り", "ヘ": "へ", "?": "？", "!": "！", ":": "：", "　": " ", "…": "‥", "X": "×" } },
    init: function (V) {
      var d = { wx: 169, wy: 218, px: 0, py: 0, mw: 0, mh: 0, map: 0, area: 0, time: 0, night: 0, bf: 0, mus: 0, gold: 0, goldh: 0 }, k, j;
      for (k = 0; k < 4; k++) {
        d["pt" + k] = 0xFF;
        ["lv", "str", "agi", "int", "luk", "vit", "cls", "hp", "mhp", "mp", "mmp", "st", "ex", "exh"].forEach(function (n) { d[n + k] = 0; });
        d["nm" + k + "_0"] = 0; d["nm" + k + "_1"] = 0;
        for (j = 0; j < 4; j++) { d["it" + k + "_" + j] = 0xFFFF; d["sp" + k + "_" + j] = 0; }
        d["gm" + k] = 0xFF; d["gc" + k] = 0;
      }
      for (k = 0; k < 8; k++) { d["eh" + k] = 0; d["es" + k] = 0; }
      for (k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("demo")) {       // 画面確認用の仮の記録（?demo=1）
        save = { seen: { 0: 5, 1: 3, 2: 2, 4: 1, 9: 1 }, kills: { 0: 14, 1: 5, 2: 1 }, maxhp: { 0: 8, 1: 9, 2: 12 }, visited: {}, lastWorld: { x: 169, y: 218 } };
        D.places.forEach(function (p, i) { if (p.map === 0 || (p.x > 150 && p.x < 180 && p.y > 190)) save.visited[i] = 1; });
        persist = function () {}; trails = {}; trailDirty = false;
        var t = (trails.w = new Uint8Array(N * N)); for (var x = 163; x < 172; x++) t[218 * N + x] = 1; for (var y = 205; y < 219; y++) t[y * N + 169] = 1;
      }
    },
    update: update,
    draw: function (g, V) {
      var bt = inBattle(V) && !peek;
      if (bt) drawBattle(V); else [drawMap, drawStatus, drawItems, drawSpells, drawBook, drawDetails][tab](V);
      header(V);
      DS.tabs(DS.ext ? TABS : TABS.slice(0, 5), bt ? -1 : tab);
    },
    tap: function (id) {
      var V = DS.V, bt = inBattle(V);
      if (id && id.indexOf("tab:") === 0) { var t = +id.slice(4); if (bt && peek && t === tab) peek = false; else { tab = t; if (bt) peek = true; } return; }
      if (bt && !peek) return;
      if (bt && peek && !id) { peek = false; return; }
      if (id === "zoom") zoom = (zoom + 1) % 3;
      else if (id === "world") { showWorld = true; zoom = 2; }
      else if (id === "here") { showWorld = false; zoom = 0; }
      else if (id === "page") page = (page + 1) % Math.max(1, Math.ceil(D.mons.length / 14));
      else if (id === "sppage") spPage++;
      else if (id && id.indexOf("who:") === 0) { who = +id.slice(4); spPage = 0; }
      else if (id && id.indexOf("mon:") === 0) sel = +id.slice(4);
    },
    closed: saveTrails
  });
})();
