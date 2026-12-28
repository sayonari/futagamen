/* MOTHER（ファミコン） 2画面目
 *  ちず     … 世界全体（256×256 区画＝建物の中や洞窟も同じ 1 枚の上にある）の本物の絵と現在地．タッチで 4 段階に拡大縮小．
 *             行った区域の記録（まだの所は暗くする），町の名前（まだの所は「？」）
 *  なかま   … つよさ画面（B ボタン）を開いた人の LV・HP・PP・EX・つよさ・そうび・グッズ・PSI．戦闘中は HP・PP が生の値に変わる
 *  ばしょ   … 行った所の一覧
 *  ずかん   … 出会った敵（出会った数，倒した数，HP・オフェンス・ディフェンス・もらえる EX とお金）
 *  メロディ … 8 つのメロディーの入手状況（つよさ画面を開いたときに更新）と，さがす手がかり
 *  （戦闘中）… 敵の名前と HP，味方の HP・PP・状態．自動で切り替わる
 *
 * 自前アプリ（DS.ext）では電池バックアップ側（$7400〜）の正本を直接読み，なかま・お金・メロディーをいつも今の値で出す（live()）．
 * 従来の環境で読めるのは CPU RAM $0000〜$07FF だけ．仲間のデータ・お金・メロディーの正本（$7400〜）は読めない．
 * ただしゲームは「つよさ画面を開いた人のデータ 64 バイト」を $0600〜 に写し，戦闘中は全員ぶんの枠を $0600〜 に作るので，それを読む．
 */
(function () {
  "use strict";
  var D = window.MOTHER_DATA || { enemies: [], items: [], psi: [], dest: [], ch: [], z2: [], area: "" };
  var W = 320, H = 240, TOP = 13, BOT = H - DS.TAB_H, VH = BOT - TOP;
  var TABS = ["ちず", "なかま", "ばしょ", "ずかん", "メロディ"], tab = +(DS.q.get("tab") || 0);
  var zoom = +(DS.q.get("zoom") || 1), fogOn = DS.q.get("fog") !== "0";
  var selChar = DS.q.get("who") !== null ? +DS.q.get("who") : -1, sub = +(DS.q.get("sub") || 0), zpage = +(DS.q.get("page") || 0);
  var battleView = false, wasBattle = false, offN = 0, confirmReset = 0, dirty = false, msg = "", msgT = 0, curFoes = {};
  function blank() { return { v: 1, seen: "", places: {}, chars: {}, mel: null, melT: 0, zukan: {}, last: null, out: null }; }
  var store = DS.load("mother_ds", null) || blank();
  var seen = new Uint8Array(4096);
  (function () { for (var i = 0; i < 4096 && i < (store.seen || "").length; i++) seen[i] = store.seen.charCodeAt(i) === 49 ? 1 : 0; })();
  var AREA = new Uint8Array(4096);
  (function () { for (var i = 0; i < 4096; i++) AREA[i] = parseInt(D.area.substr(i * 2, 2), 16) || 0; })();

  // 役わりの呼び名（名前入力画面の聞き方にならった）．つよさ画面を開けば，付けた名前に置き換わる
  var ROLE = ["ぼく", "おんなのこ", "ともだち", "もうひとりのともだち", "ピッピ", "イヴ", "フライングマン"];
  // 外（地上）にあたる区域：1＝地上，2＝雪の町，$12＝山，$16＝マジカント
  var OUTDOOR = { 1: 1, 2: 1, 18: 1, 22: 1 };
  // 8つの町（マイホーム〜バレンタイン）の場所は，テレポーテーションの行き先の表と，実際に飛んで着いた所で確かめた（teleport_test.py）．
  // 記録（store.places）は番号で覚えているので，並び順は変えない
  // 場所の表（自分で書いた）：[名前, 区画の左, 上, 右, 下, 区域]．名前はゲームの立て札・行き先の表の呼び方
  var PLACES = [
    ["マザーズデイ", 38, 96, 57, 117, 1], ["シュークリームどうぶつえん", 22, 51, 57, 65, 1], ["マイホーム", 38, 76, 52, 83, 1],
    ["はかば", 34, 128, 66, 143, 1], ["サンクスギビング", 76, 100, 99, 127, 1], ["アドベントさばく", 104, 58, 172, 84, 1],
    ["ハロウィーン", 158, 196, 192, 226, 1], ["レインディア", 100, 206, 130, 246, 1], ["イースター", 166, 98, 190, 128, 1],
    ["しっちたい", 191, 90, 226, 134, 1], ["バレンタイン", 186, 52, 216, 80, 1], ["スノーマン", 200, 226, 256, 256, 2],
    ["ホーリーローリーマウンテン", 208, 144, 251, 228, 18], ["マジカント", 144, 144, 188, 177, 22], ["カナリアむら", 18, 74, 34, 86, 1]
  ];
  var MELODY = ["キューピーにんぎょう", "カナリア", "サル", "ピアノ", "サボテン", "ドラゴン", "イヴ", "さいごのメロディー"];
  var MELHINT = ["じぶんの いえの にんぎょう", "カナリアむらの おやこ", "どうぶつえんの うたうサル", "おばけやしきの ピアノ",
                 "さばくの うたうサボテン", "マジカントの ちかの ドラゴン", "やまの うえの ロボット イヴ", "やまの いただきの おはか"];

  function say(s) { msg = s; msgT = 40; }
  function persist() { var s = ""; for (var i = 0; i < 4096; i++) s += seen[i] ? "1" : "0"; store.seen = s; DS.save("mother_ds", store); dirty = false; }
  function hx(o) { return (o < 16 ? "0" : "") + o.toString(16).toUpperCase(); }
  function M(V, o) { return V["m" + hx(o)] | 0; }
  function M2(V, o) { return M(V, o) | M(V, o + 1) << 8; }
  function name(codes) { var s = ""; for (var i = 0; i < codes.length; i++) { if (!codes[i]) break; s += D.ch[codes[i]] || "?"; } return s; }
  function cname(k) { var c = store.chars[k]; return (c && c.name) || ROLE[k] || "?"; }

  // ---- いまの状態を読む ----
  function pos(V) {            // 主人公の位置（世界の画素）．$18〜$1B は画面の左上なので，画面の中の立ち位置を足す
    return { x: (V.x >> 2) + 136, y: (V.y >> 2) + 112 };
  }
  function valid(V) { return V.area > 0 && V.x !== undefined; }
  function inBattle(V) {
    if (V.chr0 !== 0x78 || V.chr2 !== 0x7C) return false;
    var p = M2(V, 0x18);
    return p >= 0x7440 && p <= 0x75C0 && (p & 0x3F) === 0;
  }
  function slot(V, i) {        // 戦闘中の味方の枠 i（0〜3）
    var g = function (o) { return i < 2 ? M(V, i * 32 + o) : V["p" + i + "_" + hx(o)] | 0; };
    var p = g(0x18) | g(0x19) << 8;
    if (p < 0x7440 || p > 0x75C0 || (p & 0x3F)) return null;
    return { k: (p - 0x7440) >> 6, st: g(1), hp: g(3) | g(4) << 8, pp: g(5) | g(6) << 8 };
  }
  function enemy(V, i) {
    var g = function (o) { return V["e" + i + "_" + hx(o)] | 0; };
    var p = g(0x18) | g(0x19) << 8;
    if (p < 0x8000 || p >= 0x9000 || (p & 0x1F)) return null;
    var id = (p - 0x8000) >> 5, e = D.enemies[id];
    if (!e) return null;
    // ＋0 が 0 の枠は「いない」．はじめから使われていない枠にも前の敵の番号が入っていることがあるので，一度でも居た枠だけを敵とみなす（update の curFoes）
    var hp = g(3) | g(4) << 8, on = g(0) !== 0;
    return { id: id, name: e[0], max: e[1], hp: hp, on: on, dead: !!(g(1) & 0x80) || (!on && hp === 0), gone: !on && hp > 0 && !(g(1) & 0x80) };
  }
  // 自前アプリ：電池側 $7400〜$761F の写し（V.sv）．読めない・まだゲームが始まっていないときは null
  function live(V) {
    var s = V.sv;
    if (!DS.ext || !s || s.length < 0x220 || !valid(V)) return null;
    if (s[0x58] !== 0x78 || s[0x59] !== 0x74 || s[8] < 1 || s[8] > 7) return null;      // 主人公の名前の番地が入っているか，先頭の仲間がいるか
    return s;
  }
  function parse(g, k) {       // その人のデータ 64 バイト（g(位置)）を読む．おかしければ null
    var w = function (o) { return g(o) | g(o + 1) << 8; }, lv = g(0x10), i;
    if (lv < 1 || lv > 99 || w(3) < 1 || w(3) > 999) return null;
    var c = { k: k, st: g(1), lv: lv, mhp: w(3), hp: w(0x14), mpp: w(5), pp: w(0x16), ex: g(0x11) | g(0x12) << 8 | g(0x13) << 16,
              s: [w(7), w(9), g(0x0B), g(0x0C), g(0x0D), g(0x0E), g(0x0F)], it: [], eq: [], psi: [], name: "" }, nm = [];
    for (i = 0; i < 8; i++) { c.it.push(g(0x20 + i)); c.psi.push(g(0x30 + i)); nm.push(g(0x38 + i)); }
    for (i = 0; i < 4; i++) c.eq.push(g(0x28 + i));
    c.name = name(nm);
    return c;
  }
  // 自前アプリ：仲間・お金・メロディーを今の値にする
  function readLive(V, b) {
    var s = live(V), i;
    if (!s) return false;
    var party = [];
    for (i = 0; i < 4; i++) if (s[8 + i] >= 1 && s[8 + i] <= 7) party.push(s[8 + i] - 1);
    var money = s[0x10] | s[0x11] << 8, bank = s[0x12] | s[0x13] << 8 | s[0x14] << 16;
    if (money !== store.money || bank !== store.bank || String(party) !== String(store.party)) { store.money = money; store.bank = bank; store.party = party; dirty = true; }
    party.forEach(function (k) {
      var c = parse(function (o) { return s[0x40 + k * 0x40 + o]; }, k);
      if (!c) return;
      var old = store.chars[k];
      if (b && old && old.bt) { c.hp = old.hp; c.pp = old.pp; c.st = old.st; c.bt = old.bt; }       // 戦闘中の HP・PP・状態は戦闘の枠が正しい
      c.t = 1; if (JSON.stringify(old) !== JSON.stringify(c)) { store.chars[k] = c; dirty = true; }
    });
    if (selChar < 0) selChar = party[0];
    var mel = []; for (i = 0; i < 8; i++) mel.push(V.melb >> i & 1);
    if (String(mel) !== String(store.mel)) { store.mel = mel; store.melT = Date.now(); dirty = true; }
    return true;
  }
  function stateCopy(V) {      // つよさ画面を開いたあとに残っている「その人のデータの写し」
    var p = M2(V, 0x18);
    if (p < 0x7478 || p > 0x75F8 || (p & 0x3F) !== 0x38) return null;
    var lv = M(V, 0x10), mh = M2(V, 3), hp = M2(V, 0x14), mp = M2(V, 5), pp = M2(V, 0x16);
    if (lv < 1 || lv > 99 || mh < 1 || mh > 999 || hp > mh || pp > mp) return null;
    var c = { k: (p - 0x7478) >> 6, st: M(V, 1), lv: lv, mhp: mh, hp: hp, mpp: mp, pp: pp, ex: M(V, 0x11) | M(V, 0x12) << 8 | M(V, 0x13) << 16,
              s: [M2(V, 7), M2(V, 9), M(V, 0x0B), M(V, 0x0C), M(V, 0x0D), M(V, 0x0E), M(V, 0x0F)], it: [], eq: [], psi: [], name: "" };
    var nm = [], i;
    for (i = 0; i < 8; i++) { c.it.push(M(V, 0x20 + i)); c.psi.push(M(V, 0x30 + i)); nm.push(M(V, 0x38 + i)); }
    for (i = 0; i < 4; i++) c.eq.push(M(V, 0x28 + i));
    for (i = 0; i < nm.length && nm[i]; i++) if (nm[i] < 0x40) return null;
    c.name = name(nm);
    return c;
  }
  function statusText(st) {
    if (st & 0x80) return ["きぜつ", "r"];
    if (st & 0x60) return ["うごけない", "r"];
    if (st & 0x10) return ["ねむり", "p"];
    if (st & 0x0C) return ["こんらん", "p"];
    if (st & 0x03) return ["ぐあいがわるい", "p"];
    return ["", "w"];
  }

  // ---- 記録 ----
  function countFoe(id) { var z = store.zukan[id] || (store.zukan[id] = [0, 0]); z[0]++; dirty = true; }
  function update(V, first) {
    if (!valid(V)) return;
    var b = inBattle(V), P = pos(V), cx = P.x >> 6, cy = P.y >> 6, i, e;
    if (!b && cx >= 0 && cx < 256 && cy >= 32 && cy < 256) {
      var si = (cy >> 2) * 64 + (cx >> 2);
      if (AREA[si] === V.area) {                    // 区域の番号が地図と合うときだけ記録する（場面の切り替え中の値を拾わないため）
        if (!seen[si]) { seen[si] = 1; dirty = true; fogDirty = true; }
        store.last = { x: P.x >> 4, y: P.y >> 4 };
        if (OUTDOOR[V.area]) {
          store.out = { x: P.x, y: P.y };
          for (i = 0; i < PLACES.length; i++) {
            var p = PLACES[i];
            if (p[5] === V.area && cx >= p[1] && cx < p[3] && cy >= p[2] && cy < p[4] && !store.places[i]) { store.places[i] = 1; dirty = true; say(p[0] + " を きろくした"); }
          }
        }
      }
    }
    var lv = readLive(V, b);
    if (b) {
      offN = 0;
      if (!wasBattle) { wasBattle = true; battleView = true; curFoes = {}; }
      for (i = 0; i < 4; i++) {
        e = enemy(V, i);
        if (e && e.on && !curFoes[i] && !e.dead) { countFoe(e.id); curFoes[i] = { id: e.id, dead: false }; }        // 出会った（途中で呼ばれた仲間も数える）
        if (e && curFoes[i] && curFoes[i].id === e.id && e.dead && !curFoes[i].dead) { curFoes[i].dead = true; store.zukan[e.id][1]++; dirty = true; }
      }
      for (i = 0; i < 4; i++) {                     // 味方の HP・PP は戦闘中の値で上書きする
        var s = slot(V, i); if (!s) continue;
        var c = store.chars[s.k] || (store.chars[s.k] = { k: s.k });
        if (c.hp !== s.hp || c.pp !== s.pp || c.st !== s.st) { c.hp = s.hp; c.pp = s.pp; c.st = s.st; c.bt = Date.now(); dirty = true; }
      }
    } else {
      if (wasBattle && ++offN >= 3) { wasBattle = false; battleView = false; }
      if (!wasBattle && !lv) {
        var sc = stateCopy(V);
        if (sc) {
          var old = store.chars[sc.k], key = function (o) { return JSON.stringify([o.lv, o.mhp, o.hp, o.mpp, o.pp, o.ex, o.it, o.psi, o.eq, o.name, o.s, o.st]); };
          if (!(old && old.t && key(old) === key(sc))) { sc.t = Date.now(); store.chars[sc.k] = sc; dirty = true; if (selChar < 0) selChar = sc.k; }
          var mel = [], ok = true;
          for (i = 0; i < 8; i++) { var mv = V["mel" + i]; if (mv !== 0x70 && mv !== 0x77) ok = false; mel.push(mv === 0x77 ? 1 : 0); }
          if (ok && JSON.stringify(mel) !== JSON.stringify(store.mel)) { store.mel = mel; store.melT = Date.now(); dirty = true; }
        }
      }
    }
    if (first && dirty) persist();
  }

  // ---- 部品 ----
  function shadow(str, x, y, size, c, align) { DS.sys(str, x + 1, y + 1, size, "#000", align); DS.sys(str, x - 1, y, size, "#000", align); DS.sys(str, x, y, size, c, align); }
  function ago(t) {
    if (!t) return "";
    var s = Math.max(0, (Date.now() - t) / 1000 | 0);
    return s < 60 ? "いま" : s < 3600 ? (s / 60 | 0) + "ふんまえ" : s < 86400 ? (s / 3600 | 0) + "じかんまえ" : (s / 86400 | 0) + "にちまえ";
  }
  function placeAt(V) {
    if (!valid(V)) return "";
    var P = pos(V), cx = P.x >> 6, cy = P.y >> 6;
    if (OUTDOOR[V.area]) {
      for (var i = 0; i < PLACES.length; i++) { var p = PLACES[i]; if (p[5] === V.area && cx >= p[1] && cx < p[3] && cy >= p[2] && cy < p[4]) return p[0]; }
      return "そと";
    }
    return V.area === 0x1E ? "マイホーム" : "たてもの・どうくつの なか";
  }
  function header(V) {
    DS.rect(0, 0, W, TOP, "#000");
    if (valid(V)) {
      DS.sys(placeAt(V), 3, 1, 10, "y");
      var P = pos(V);
      DS.sys("X" + (P.x >> 6) + " Y" + (P.y >> 6), W - 4, 1, 10, "g", "right");
      if (live(V) && !(inBattle(V) || wasBattle)) DS.sys("$" + store.money, W - 76, 1, 10, "w", "right");
    } else DS.sys("MOTHER", 3, 1, 10, "y");
    if ((inBattle(V) || wasBattle) && !battleView) { DS.rect(W - 140, 0, 64, TOP - 1, "r"); DS.sys("せんとうへ", W - 108, 1, 10, "w", "center"); DS.hit("battle", W - 140, 0, 64, TOP + 4); }
    DS.rect(0, TOP - 1, W, 1, "#fff");
  }

  // ---- 地図 ----
  var imgs = {}, order = [], fog = null, fogDirty = true;
  function tile(src) {
    var im = imgs[src];
    if (!im) {
      im = imgs[src] = new Image(); im.src = src; order.push(src);
      if (order.length > 14) { var o = order.shift(); delete imgs[o]; }
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  function fogCanvas() {
    if (!fog) { fog = document.createElement("canvas"); fog.width = fog.height = 64; }
    if (fogDirty) {
      var x = fog.getContext("2d"), d = x.createImageData(64, 64);
      for (var i = 0; i < 4096; i++) d.data[i * 4 + 3] = (!seen[i] && AREA[i]) ? 110 : 0;
      x.putImageData(d, 0, 0); fogDirty = false;
    }
    return fog;
  }
  function seenCount() { var n = 0, all = 0; for (var i = 0; i < 4096; i++) if (AREA[i]) { all++; if (seen[i]) n++; } return [n, all]; }
  var ZN = ["ちかく", "ふつう", "ひろく", "ぜんたい"], ZS = [0.5, 0.25, 0.0625, 0.75 / 64];
  function drawMap(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    var ok = valid(V), P = ok ? pos(V) : (store.last ? { x: store.last.x << 4, y: store.last.y << 4 } : { x: 47 * 64, y: 106 * 64 });
    var s = ZS[zoom], ox, oy, i;
    g.save(); g.beginPath(); g.rect(0, TOP, W, VH); g.clip();
    if (zoom === 3) {
      ox = 0; oy = TOP + 4 - 24;                      // 上の 32 行は空なので詰める
      g.drawImage(DS.img.wa, 0, 24, 192, 168, 0, TOP + 4, 192, 168);
      if (fogOn) g.drawImage(fogCanvas(), 0, 8, 64, 56, 0, TOP + 4, 192, 168);
    } else {
      ox = Math.round(W / 2 - P.x * s); oy = Math.round(TOP + VH / 2 - P.y * s);
      if (zoom === 2) {
        g.drawImage(DS.img.ws, ox, oy);
        if (fogOn) g.drawImage(fogCanvas(), ox, oy, 1024, 1024);
      } else {
        var n = zoom === 0 ? 8 : 4, dir = zoom === 0 ? "assets/z2/" : "assets/z4/";
        for (var ty = 0; ty < n; ty++) for (var tx = 0; tx < n; tx++) {
          var x = ox + tx * 1024, y = oy + ty * 1024;
          if (x >= W || y >= BOT || x + 1024 <= 0 || y + 1024 <= TOP) continue;
          if (zoom === 0 && D.z2.indexOf(ty * 8 + tx) < 0) continue;
          var im = tile(dir + ty + "_" + tx + ".png");
          if (im) g.drawImage(im, x, y);
        }
      }
    }
    if (zoom >= 1) for (i = 0; i < PLACES.length; i++) {             // 町の名前
      var p = PLACES[i], lx = ox + (p[1] + p[3]) * 32 * s, ly = oy + (p[2] + p[4]) * 32 * s;
      if (lx < -60 || lx > W + 60 || ly < TOP - 10 || ly > BOT) continue;
      if (zoom === 3) {
        g.fillStyle = store.places[i] ? "#f8d878" : "#9c9c9c"; g.fillRect(Math.round(lx) - 4, Math.round(ly) - 4, 9, 9);
        DS.sys(String.fromCharCode(65 + i), Math.round(lx) + 0.5, Math.round(ly) - 4, 8, "#000", "center");
      } else shadow(store.places[i] ? p[0] : "？", Math.round(lx), Math.round(ly) - 5, zoom === 1 ? 10 : 9, store.places[i] ? "y" : "#d0d0d0", "center");
    }
    if (ok && !OUTDOOR[V.area] && store.out && zoom >= 2) {          // さいごに外にいた場所（建物の中にいるとき）
      var qx = Math.round(ox + store.out.x * s), qy = Math.round(oy + store.out.y * s);
      g.strokeStyle = "#f8d878"; g.lineWidth = 1; g.strokeRect(qx - 3.5, qy - 3.5, 7, 7);
    }
    var mx = Math.round(ox + P.x * s), my = Math.round(oy + P.y * s), on = (DS.tick >> 2) & 1;      // 現在地
    g.fillStyle = "#000"; g.fillRect(mx - 4, my - 4, 9, 9);
    g.fillStyle = ok ? (on ? "#f83800" : "#fff") : "#7c7c7c"; g.fillRect(mx - 3, my - 3, 7, 7);
    g.restore();
    DS.hit("zoom", 0, TOP, W, VH);
    if (zoom === 3) {
      DS.rect(192, TOP, 128, VH, "#000"); DS.rect(192, TOP, 1, VH, "#fff");
      var sc = seenCount();
      DS.sys("あるいた ところ " + Math.floor(sc[0] * 100 / Math.max(1, sc[1])) + "%", 196, TOP + 3, 9, "w");
      for (i = 0; i < PLACES.length; i++) {
        var yy = TOP + 17 + i * 11;
        DS.sys(String.fromCharCode(65 + i), 196, yy, 9, store.places[i] ? "y" : "g");
        DS.sys(store.places[i] ? PLACES[i][0] : "？", 206, yy, PLACES[i][0].length > 11 ? 8 : 9, store.places[i] ? "w" : "g");
      }
      DS.sys("はなれた しかくは たてものの なか・どうくつ", 4, TOP + 175, 8, "g");
    }
    DS.rect(2, BOT - 15, 52, 13, "rgba(0,0,0,.75)"); DS.sys("▲ " + ZN[zoom], 5, BOT - 14, 9, "w");
    if (zoom >= 2) { DS.rect(58, BOT - 15, 74, 13, "rgba(0,0,0,.75)"); DS.sys(fogOn ? "■ きろくを だす" : "□ きろくを だす", 61, BOT - 14, 9, fogOn ? "y" : "g"); DS.hit("fog", 56, BOT - 19, 78, 19); }
    if (!ok) shadow("ゲームを はじめると げんざいちが でます", W / 2, TOP + 4, 10, "w", "center");
  }

  // ---- なかま ----
  var SN = ["オフェンス", "ディフェンス", "ファイト", "スピード", "かしこさ", "たいりょく", "フォース"];
  function known() { var a = []; for (var k = 0; k < 7; k++) if (store.chars[k]) a.push(k); return a; }
  function drawParty(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    var lv = !!live(V), ks = lv ? store.party.slice().concat(known().filter(function (k) { return store.party.indexOf(k) < 0; })) : known(), i;
    if (!ks.length) {
      DS.sysWrap("まだ よめて いません。\nゲームで B ボタンを おして「つよさ」の がめん（STATE）を ひらくと、その ひとの LV・HP・PP・EX・もちもの・PSI が ここに うつります。\nなかまが いるときは、なまえの ところで ひとりずつ きりかえて ください。\nせんとう中は、HP と PP が いまの あたいに かわります。", 10, TOP + 14, W - 20, 11, "w", 16);
      return;
    }
    if (ks.indexOf(selChar) < 0) selChar = ks[0];
    var bw = Math.floor(W / Math.max(ks.length, 3));
    for (i = 0; i < ks.length; i++) {
      var on = ks[i] === selChar; DS.rect(i * bw, TOP, bw - 1, 15, on ? "#fff" : "#303030");
      DS.sys(cname(ks[i]), i * bw + bw / 2, TOP + 2, cname(ks[i]).length > 6 ? 8 : 10, on ? "#000" : lv && store.party.indexOf(ks[i]) < 0 ? "#7c7c7c" : "#fff", "center"); DS.hit("who:" + ks[i], i * bw, TOP, bw, 17);
    }
    var c = store.chars[selChar], y = TOP + 19;
    if (!c) return;
    var st = statusText(c.st | 0), inB = inBattle(V) && c.bt, here = lv && store.party.indexOf(selChar) >= 0;
    DS.sys(cname(selChar), 6, y, 12, "y");
    if (c.lv) DS.sys("LV " + c.lv, 130, y + 1, 11, "w");
    if (st[0]) DS.sys(st[0], 180, y + 1, 11, st[1]);
    if (lv) { DS.sys("てもち $" + store.money, W - 4, y, 10, "y", "right"); DS.sys("よきん $" + store.bank, W - 4, y + 13, 10, "y", "right"); if (!here) DS.sys("いまは いっしょに いない", 6, y + 14, 8, "g"); }
    else DS.sys(inB ? "せんとう中の あたい" : c.t ? "つよさ画面を みたとき（" + ago(c.t) + "）" : "せんとうで よめた あたい", W - 4, y + 15, 8, inB ? "n" : "g", "right");
    y += 26;
    DS.sys("HP", 6, y, 11, "w"); DS.bar(30, y + 1, 150, 9, c.hp, c.mhp || c.hp, c.mhp && c.hp * 4 <= c.mhp ? "r" : "n"); DS.sys(c.hp + (c.mhp ? " / " + c.mhp : ""), 186, y, 11, "w");
    y += 14;
    DS.sys("PP", 6, y, 11, "w"); DS.bar(30, y + 1, 150, 9, c.pp, c.mpp || c.pp || 1, "c"); DS.sys(c.pp + (c.mpp !== undefined ? " / " + c.mpp : ""), 186, y, 11, "w");
    y += 14;
    if (c.ex !== undefined) DS.sys("EX " + c.ex, 6, y, 11, "w");
    y += 16;
    if (!c.t) { DS.sysWrap("B ボタンの「つよさ」がめんで この ひとを ひらくと、LV・もちもの・PSI も よめます。", 6, y + 4, W - 12, 10, "g", 14); return; }
    var SUB = ["つよさ", "グッズ", "PSI"];
    for (i = 0; i < 3; i++) { DS.rect(6 + i * 70, y, 66, 14, sub === i ? "#f8d878" : "#303030"); DS.sys(SUB[i], 39 + i * 70, y + 2, 10, sub === i ? "#000" : "#fff", "center"); DS.hit("sub:" + i, 6 + i * 70, y - 2, 68, 18); }
    y += 19;
    if (sub === 0) {
      for (i = 0; i < 7; i++) { var xx = 8 + (i % 2) * 156, yy = y + (i >> 1) * 14; DS.sys(SN[i], xx, yy, 10, "c"); DS.sys(String(c.s[i]), xx + 120, yy, 10, "w", "right"); }
    } else if (sub === 1) {
      DS.sys("そうび", 8, y, 9, "c");
      var eq = c.eq.filter(function (v) { return v; }).map(function (v) { return D.items[v] || "?" + v; });
      if (!eq.length) DS.sys("なし", 48, y, 9, "g");
      for (i = 0; i < eq.length; i++) DS.sys(eq[i], 48 + (i % 2) * 134, y + (i >> 1) * 11, 9, "w");
      var n = 0, iy = y + 25;
      DS.sys("グッズ", 8, iy, 9, "c");
      for (i = 0; i < 8; i++) if (c.it[i]) { DS.sys(D.items[c.it[i]] || "?" + c.it[i], 48 + (n % 2) * 134, iy + (n >> 1) * 12, 10, "w"); n++; }
      if (!n) DS.sys("なし", 48, iy, 9, "g");
      DS.sys(n + "/8", 8, iy + 12, 9, n >= 8 ? "r" : "g");
    } else {
      var ps = [];
      for (i = 0; i < 64; i++) if (c.psi[i >> 3] & (0x80 >> (i & 7)) && D.psi[i]) ps.push(D.psi[i]);
      if (!ps.length) DS.sys("PSI は おぼえて いない", 10, y, 10, "g");
      var per = 10, cols = Math.max(2, Math.ceil(ps.length / per)), cw = Math.floor((W - 8) / cols), fs = cols <= 2 ? 9 : cols === 3 ? 8 : 7;   // 4 列を超えるのは全部おぼえた場合だけ
      for (i = 0; i < ps.length; i++) DS.sys(ps[i], 5 + Math.floor(i / per) * cw, y - 1 + (i % per) * 9, fs, "w");
    }
  }

  // ---- ばしょ ----
  function drawPlaces(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    var n = 0, i; for (i = 0; i < PLACES.length; i++) if (store.places[i]) n++;
    DS.sys("いった ところ  " + n + " / " + PLACES.length, 6, TOP + 4, 11, "y");
    var cur = placeAt(V);
    for (i = 0; i < PLACES.length; i++) {
      var x = 8 + (i % 2) * 156, y = TOP + 22 + (i >> 1) * 18, v = store.places[i], here = v && cur === PLACES[i][0];
      DS.rect(x - 2, y - 2, 152, 17, here ? "#503000" : "#181818");
      DS.sys(v ? "●" : "○", x, y, 10, v ? "n" : "g");
      DS.sys(v ? PLACES[i][0] : "？？？", x + 14, y + (PLACES[i][0].length > 11 ? 1 : 0), PLACES[i][0].length > 11 ? 9 : 10, v ? (here ? "y" : "w") : "g");
    }
    var sc = seenCount();
    DS.sys("あるいた ところ  " + sc[0] + " / " + sc[1] + " くかく", 6, BOT - 30, 9, "w"); DS.sys("（たてものの なか・どうくつも ふくむ）", 6, BOT - 18, 8, "g");
    DS.button("reset", W - 100, BOT - 19, 96, 16, "", confirmReset > 0, "g"); DS.sys(confirmReset > 0 ? "もういちどで けす" : "きろくを けす", W - 52, BOT - 16, 9, confirmReset > 0 ? "r" : "g", "center");
  }

  // ---- ずかん ----
  function drawZukan(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    var ids = Object.keys(store.zukan).map(Number).sort(function (a, b) { return a - b; }), per = 9, pages = Math.max(1, Math.ceil(ids.length / per));
    if (zpage >= pages) zpage = pages - 1;
    DS.sys("であった てき  " + ids.length + " しゅるい", 6, TOP + 3, 11, "y");
    var hy = TOP + 19;
    DS.sys("あった", 138, hy, 8, "c", "right"); DS.sys("たおした", 172, hy, 8, "c", "right"); DS.sys("HP", 198, hy, 8, "c", "right");
    DS.sys("オフェ", 228, hy, 8, "c", "right"); DS.sys("ディフェ", 260, hy, 8, "c", "right"); DS.sys("EX", 286, hy, 8, "c", "right"); DS.sys("$", 314, hy, 8, "c", "right");
    if (!ids.length) DS.sys("たたかうと ここに きろくされます", 10, TOP + 40, 10, "g");
    for (var i = 0; i < per; i++) {
      var id = ids[zpage * per + i]; if (id === undefined) break;
      var e = D.enemies[id], z = store.zukan[id], y = TOP + 31 + i * 16;
      if (!e) continue;
      if (i & 1) DS.rect(0, y - 2, W, 16, "#141414");
      DS.sys(e[0], 6, y, e[0].length > 9 ? 9 : 11, "w");
      DS.sys(String(z[0]), 138, y, 10, "w", "right"); DS.sys(String(z[1]), 172, y, 10, "w", "right"); DS.sys(String(e[1]), 198, y, 10, "n", "right");
      DS.sys(String(e[2]), 228, y, 10, "w", "right"); DS.sys(String(e[3]), 260, y, 10, "w", "right"); DS.sys(String(e[4]), 286, y, 10, "y", "right"); DS.sys(String(e[5]), 314, y, 10, "y", "right");
    }
    if (pages > 1) { DS.sys((zpage + 1) + " / " + pages + "  ▶", W - 6, TOP + 3, 10, "w", "right"); DS.hit("zpage", W - 80, TOP, 80, 18); }
  }

  // ---- メロディ ----
  function drawMelody(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    var m = store.mel, n = 0, i;
    if (m) for (i = 0; i < 8; i++) n += m[i];
    DS.sys("メロディー  " + (m ? n + " / 8" : "？ / 8"), 6, TOP + 3, 11, "y");
    if (!live(V)) DS.sys(m ? "つよさ画面を みたとき（" + ago(store.melT) + "）" : "B ボタンの「つよさ」がめんを ひらくと よめます", W - 4, TOP + 5, 8, "g", "right");
    for (i = 0; i < 8; i++) {
      var x = 28 + i * 34, y = TOP + 21, on = m && m[i];
      DS.rect(x, y, 28, 24, on ? "#f8d878" : "#202020"); DS.sys(on ? "♪" : "・", x + 14, y + 4, 15, on ? "#000" : "#7c7c7c", "center");
      DS.sys(String(i + 1), x + 14, y + 26, 8, "g", "center");
    }
    DS.sys("さがす てがかり（うたの じゅんばん．まどの ならびと おなじとは かぎりません）", 6, TOP + 60, 8, "c");
    for (i = 0; i < 8; i++) { var yy = TOP + 73 + i * 14; DS.sys((i + 1) + ". " + MELODY[i], 8, yy, 10, "w"); DS.sys(MELHINT[i], 150, yy, 9, "#c0c0c0"); }
  }

  // ---- 戦闘 ----
  function drawBattle(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    var i, n = 0, y = TOP + 4;
    DS.sys("てき", 6, y, 10, "c");
    for (i = 0; i < 4; i++) {
      var e = enemy(V, i); if (!e || !curFoes[i]) continue;
      var yy = TOP + 18 + n * 22, max = Math.max(e.max, e.hp), c = e.dead || e.gone ? "g" : "w";
      DS.sys(String.fromCharCode(65 + n) + " " + e.name, 8, yy, e.name.length > 9 ? 10 : 12, c);
      if (e.dead || e.gone) DS.sys(e.dead ? "たおした" : "いなくなった", 150, yy + 1, 10, "g");
      else { DS.bar(150, yy + 2, 110, 10, e.hp, max, e.hp * 4 <= max ? "r" : e.hp * 2 <= max ? "y" : "n"); DS.sys(e.hp + "/" + max, 316, yy + 1, 10, "w", "right"); }
      n++;
    }
    if (!n) DS.sys("（てきの じょうほうを よみこみ中）", 40, TOP + 20, 10, "g");
    y = TOP + 110; DS.rect(0, y - 4, W, 1, "#fff");
    DS.sys("みかた", 6, y, 10, "c"); n = 0;
    for (i = 0; i < 4; i++) {
      var s = slot(V, i); if (!s) continue;
      var c2 = store.chars[s.k] || {}, yy2 = y + 14 + n * 20, st = statusText(s.st), nm = cname(s.k);
      DS.sys(nm, 8, yy2, nm.length > 6 ? 8 : 11, st[1] === "w" ? "y" : st[1]);
      DS.sys("HP", 84, yy2, 9, "w"); DS.bar(100, yy2 + 1, 70, 9, s.hp, c2.mhp || s.hp, c2.mhp && s.hp * 4 <= c2.mhp ? "r" : "n"); DS.sys(String(s.hp), 196, yy2, 10, "w", "right");
      DS.sys("PP", 204, yy2, 9, "w"); DS.bar(220, yy2 + 1, 50, 9, s.pp, c2.mpp || s.pp || 1, "c"); DS.sys(String(s.pp), 292, yy2, 10, "w", "right");
      if (st[0]) DS.sys(st[0], 316, yy2 + 10, 8, st[1], "right");
      n++;
    }
  }

  function draw(g, V) {
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    var b = battleView && (inBattle(V) || wasBattle);
    if (b) drawBattle(g, V);
    else [drawMap, drawParty, drawPlaces, drawZukan, drawMelody][tab](g, V);
    header(V);
    DS.tabs(TABS, b ? -1 : tab);
    if (msgT > 0) { msgT--; DS.rect(40, BOT - 34, W - 80, 16, "rgba(0,0,0,.85)"); DS.sys(msg, W / 2, BOT - 31, 10, "y", "center"); }
    if (confirmReset > 0) confirmReset--;
    if (dirty && (DS.tick % 30) === 0) persist();
  }
  function tap(id) {
    if (!id) return;
    if (id.indexOf("tab:") === 0) { tab = +id.substr(4); battleView = false; return; }
    if (id === "battle") { battleView = true; return; }
    if (id === "zoom") { zoom = (zoom + 1) % 4; return; }
    if (id === "fog") { fogOn = !fogOn; return; }
    if (id.indexOf("who:") === 0) { selChar = +id.substr(4); return; }
    if (id.indexOf("sub:") === 0) { sub = +id.substr(4); return; }
    if (id === "zpage") { zpage++; if (zpage * 9 >= Object.keys(store.zukan).length) zpage = 0; return; }
    if (id === "reset") {
      if (confirmReset > 0) { store = blank(); seen = new Uint8Array(4096); fogDirty = true; persist(); confirmReset = 0; say("きろくを けしました"); }
      else confirmReset = 45;
    }
  }

  DS.dbg = function () { return { store: store, battle: battleView, place: placeAt(DS.V) }; };      // 自動試験（tools/harness.js）用
  var rows = [];
  (function () { for (var r = 0; r < 16; r++) { var s = ""; for (var c = 0; c < 16; c++) { var i = r * 16 + c, ch = i >= 0x40 ? D.ch[i] : ""; s += ch && ch !== " " ? ch : "\u0000"; } rows.push(s); } })();
  DS.start({
    assets: { font: "assets/font.png", ws: "assets/world_s.png", wa: "assets/world_a.png" },
    font: { rows: rows, daku: "above", dakuIdx: 0xFE, handakuIdx: 0xFF },
    update: update, draw: draw, tap: tap
  });
})();
