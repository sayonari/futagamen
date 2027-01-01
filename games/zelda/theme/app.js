/* ゼルダの伝説1（ファミコン カセット版） 2画面目：羊皮紙の宝の地図と，革の道具袋
 *  地図 … 地上の全体図（16×8 画面）．現在地，入った洞窟，迷宮の入口，やられた場所，自分で付ける印．下に道具袋
 *  迷宮 … 入った部屋を記録して自動で地図にする（レベルごと）．迷宮に入ると自動でこの画面に，出ると地図に替わる
 *         DS.ext のときは，部屋の床や扉を本物の画面の並びから写し，地図・コンパスを持っていれば まだの部屋とトライフォースの場所も出す
 *  道具 … B ボタンの道具をタッチで持ち替える（$0656 へ書く）．持ち物とトライフォース
 *  記録 … やられた回数，見つけた洞窟の一覧
 * 入った部屋・洞窟・印は 2画面目が自分で覚える（記録1〜3，表／裏ごとに別々）．地上の「歩いた所」は区別しない（何度も行き来するので，地図が見づらくなるだけ）．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VIEW_B = H - DS.TAB_H, K = window.DK;
  var TABS = ["地図", "迷宮", "道具", "記録"], tab = +(DS.q.get("tab") || 0), AUTO = !DS.q.get("tab");      // ?tab= で開いたとき（撮影用）は自動で切り替えない
  var C = { ink: "#3a2210", sub: "#80592c", red: "#b02a14", blue: "#1c5c9c", green: "#2f6e22", gold: "#ffd860", cream: "#fff0c8" };
  var store = DS.load("zelda1_ds", { v: 1, files: {} });
  if (DS.q.get("store")) { var q0 = JSON.parse(DS.q.get("store")); store = q0.zelda1_ds || (q0.files ? q0 : store); }      // 撮影用
  var sel = DS.q.get("sel") ? parseInt(DS.q.get("sel"), 16) : null;      // 地上マップで選んでいる画面（null＝現在地を追う）
  var viewLv = DS.q.get("lv") ? +DS.q.get("lv") : null;                  // 迷宮タブで見ているレベル（null＝今いる迷宮を追う）
  var page = +(DS.q.get("page") || 0), confirmReset = 0, msg = "", msgT = 0, pendB = -1, pendT = 0;
  var prevMode = null, prevLevel = null, prevRoom = null, cand = -1, candN = 0, dirty = false;

  // 洞窟の種類（$0350 の値）→ [名前, 分類]．名前は画面で見た内容を自分の言葉で短く書いたもの
  var CAVE = {
    0x6A: ["剣をもらえる", "o"], 0x6B: ["薬かハートの器をえらぶ", "p"], 0x6C: ["ホワイトソード", "o"], 0x6D: ["マジカルソード", "o"],
    0x6E: ["ワープの階段", "w"], 0x6F: ["ヒント（行き止まりの木）", "c"], 0x70: ["ルピーをふやすゲーム", "b"], 0x71: ["ドアの修理代をとられる", "r"],
    0x72: ["手紙をもらえる", "p"], 0x73: ["ヒント（墓場のじいさん）", "c"], 0x74: ["薬屋 青40 赤68（手紙が要る）", "p"],
    0x75: ["有料ヒント 5/10/20", "c"], 0x76: ["有料ヒント 10/30/50", "c"],
    0x77: ["店 盾130 爆弾20 矢80", "y"], 0x78: ["店 盾160 鍵100 ろうそく60", "y"], 0x79: ["店 盾90 肉100 ハート10", "y"], 0x7A: ["店 鍵80 指輪250 肉60", "y"],
    0x7B: ["ひみつのルピー", "n"], 0x7C: ["ひみつのルピー", "n"], 0x7D: ["ひみつのルピー", "n"]
  };
  // B ボタンの道具：[$0656 に書く番号, 名前]
  var SLOTS = [[0, "ブーメラン"], [1, "バクダン"], [2, "ユミヤ"], [4, "ロウソク"], [5, "フエ"], [6, "エサ"], [7, "クスリ"], [8, "ロッド"]];
  var KIND = { o: "#d87818", p: "#c03890", w: "#6a4a9c", c: "#1878a8", b: "#2850c0", r: "#c02818", y: "#b08400", n: "#2f7e22" };      // 洞窟の分類の色
  var RMARK = ["", "!", "K", "B", "?"];      // 部屋の印（タッチで順に切り替え）

  function say(s) { msg = s; msgT = 45; }
  function persist() { DS.save("zelda1_ds", store); dirty = false; }
  function file(V) {
    var s = V.slot > 2 ? 0 : V.slot, k = "s" + s + "q" + (V["quest" + s] ? 1 : 0), f = store.files[k];
    if (!f) f = store.files[k] = { caves: {}, ent: {}, marks: {}, dead: {}, lv: {}, last: 0x77, lastLv: 0 };
    delete f.ow;            // 前の版の「歩いた画面」
    return f;
  }
  function lvl(F, n) { return F.lv[n] || (F.lv[n] = { rooms: {}, links: {}, warps: {}, marks: {} }); }
  function posName(scr) { return "ABCDEFGHIJKLMNOP".charAt(scr & 15) + "-" + ((scr >> 4) + 1); }
  function count(o) { var n = 0; for (var k in o) n++; return n; }
  function playing(V) { return V.mode === 5; }
  function inCave(V) { return V.mode === 11 || V.mode === 12; }
  function curScreen(V, F) { return V.level === 0 && (playing(V) || inCave(V)) ? V.room & 0x7F : F.last; }

  // ---- 持ち物 ----
  function owned(V, slot) {
    switch (slot) {
      case 0: return V.boom || V.mboom;
      case 1: return V.bombs > 0;
      case 2: return V.arrow > 0 && V.bow > 0;
      case 4: return V.candle > 0;
      case 5: return V.recorder > 0;
      case 6: return V.food > 0;
      case 7: return V.potion > 0 || V.letter === 1;
      case 8: return V.rod > 0;
    }
    return false;
  }
  function slotIcon(V, slot) {
    switch (slot) {
      case 0: return V.mboom ? "boom2" : "boom1";
      case 1: return "bomb";
      case 2: return V.arrow === 2 ? "arrow2" : "arrow1";
      case 4: return V.candle === 2 ? "candle2" : "candle1";
      case 5: return "recorder";
      case 6: return "food";
      case 7: return V.potion === 2 ? "potion2" : V.potion === 1 ? "potion1" : "letter";
      case 8: return "rod";
    }
    return null;
  }
  function selectB(V, slot) {
    if (!owned(V, slot)) { say("まだ持っていません"); return; }
    if (!(playing(V) || inCave(V) || V.mode === 9)) { say("いまは持ちかえられません"); return; }
    DS.write(0x656, slot);                     // 選んでいる道具の番号を書くだけで，次のコマから B の道具が替わる
    pendB = slot; pendT = 12;
    for (var i = 0; i < SLOTS.length; i++) if (SLOTS[i][0] === slot) say(SLOTS[i][1] + " に持ちかえた");
  }

  // ---- 記録 ----
  function update(V, first) {
    var F = file(V), m = V.mode;
    if (playing(V)) {
      // 画面の切り替え中は画面番号が一瞬ゆれるので，2回つづけて同じ値のときだけ採用する
      var key = V.level * 256 + V.room;
      if (key === cand) candN++; else { cand = key; candN = 1; }
      if (candN >= 2) {
        if (V.level === 0) {
          var s = V.room & 0x7F;
          if (F.last !== s) { F.last = s; dirty = true; }
          if (AUTO && tab === 1 && prevLevel > 0) { tab = 0; viewLv = null; }          // 迷宮から出た → 地図へ
          prevLevel = 0; prevRoom = null;
        } else {
          var L = lvl(F, V.level), r = V.room;
          if (prevLevel === 0 && !(V.level in F.ent)) { F.ent[V.level] = F.last; dirty = true; }     // 地上から入った → 入口の場所を覚える
          if (prevLevel !== V.level) { prevRoom = null; if (AUTO) { tab = 1; viewLv = null; sel = null; } }      // 迷宮に入った（続きから始めた）→ 迷宮の地図へ
          takeSnap(V);
          if (!L.rooms[r]) { L.rooms[r] = 1; dirty = true; }
          if (prevRoom !== null && prevRoom !== r) {
            var a = Math.min(prevRoom, r), b = Math.max(prevRoom, r), k = a + "-" + b;
            var adj = (b - a === 16) || (b - a === 1 && (a & 15) !== 15);
            var set = adj ? L.links : L.warps;      // となりの部屋＝出入口，離れた部屋＝階段でつながる
            if (!set[k]) { set[k] = 1; dirty = true; }
          }
          if (F.lastLv !== V.level) { F.lastLv = V.level; dirty = true; }
          prevRoom = r; prevLevel = V.level;
        }
      }
    } else { cand = -1; candN = 0; snapCand = null; }
    if (inCave(V) && V.level === 0 && CAVE[V.cave]) {
      var cs = V.room & 0x7F;
      if (F.caves[cs] !== V.cave) { F.caves[cs] = V.cave; dirty = true; say("洞窟をメモしました"); }
    }
    if (m === 17 && prevMode !== null && prevMode !== 17) {         // やられた
      var dk = V.level === 0 ? "0:" + F.last : V.level + ":" + V.room;
      F.dead[dk] = (F.dead[dk] || 0) + 1; dirty = true;
    }
    if (m === 18 && V.level > 0) { var Lc = lvl(F, V.level); if (!Lc.clear) { Lc.clear = 1; dirty = true; } }
    prevMode = m;
    if (pendB >= 0 && (V.bsel === pendB || --pendT <= 0)) pendB = -1;
    if (dirty) persist();
  }

  // ---- 迷宮の部屋の写し（DS.ext のときだけ） ----
  //   画面の並び（nt）の 8〜29 行目が部屋．タイル 704 枚と配色 176 マスを文字列にして，レベルごとに覚える
  var snaps = {}, snapCand = null, snapN = 0, thumbs = {};
  // 裏では，中の番号（$10，地図・コンパス・トライフォースのビット）と，ゲームが画面に出す LEVEL の数字が 2と3，4と5，7と8 で入れ替わる（裏の迷宮 9 つに入って $6BB1 と見比べた）
  function lab(V, n) { return V["quest" + (V.slot > 2 ? 0 : V.slot)] ? [0, 1, 3, 2, 5, 4, 6, 8, 7, 9][n] : +n; }
  function snapKey(V, n) { var s = V.slot > 2 ? 0 : V.slot; return "zelda1_room_" + s + (V["quest" + s] ? "r" : "") + "_" + n; }
  function snapOf(V, n) { var k = snapKey(V, n); return snaps[k] || (snaps[k] = DS.load(k, { pal: null, r: {} })); }
  function lum(p) { var n = 0; for (var i = 0; i < 16; i++) { var q = DS_PAL[p[i] & 63]; n += q[0] + q[1] + q[2]; } return n; }
  function takeSnap(V) {
    var nt = V.nt, pal = V.pal; if (!DS.ext || !nt || nt.length < 1024 || !pal || pal.length < 16) return;
    var s = "", i, x, y; for (i = 256; i < 960; i++) s += String.fromCharCode(nt[i]);
    for (y = 8; y < 30; y += 2) for (x = 0; x < 32; x += 2) s += String.fromCharCode(K.attr(nt.slice(960), x, y));
    if (s !== snapCand) { snapCand = s; snapN = 0; return; }
    if (++snapN !== 2) return;                       // 同じ中身が続いたときだけ（描いている途中を写さない）
    var S = snapOf(V, V.level), b = btoa(s), ch = false;
    if (!S.pal || lum(pal) > lum(S.pal)) { S.pal = pal.slice(0, 16); ch = true; thumbs = {}; }      // 暗い部屋では色が落ちるので，いちばん明るい配色を使う
    if (S.r[V.room] !== b) { S.r[V.room] = b; delete thumbs[V.level + ":" + V.room]; ch = true; }
    if (ch) DS.save(snapKey(V, V.level), S);
  }
  function thumb(V, n, r) {
    var S = snapOf(V, n), k = n + ":" + r; if (!S.r[r] || !S.pal) return null; if (thumbs[k]) return thumbs[k];
    var b = atob(S.r[r]), nt = [], i; for (i = 0; i < 704; i++) nt.push(b.charCodeAt(i));
    return (thumbs[k] = K.nt("room", DS.img.dun, nt, 32, 22, S.pal, function (x, y) { return b.charCodeAt(704 + (y >> 1) * 16 + (x >> 1)); }) || null);
  }
  // 地図を持っているとき，上の画面の小さな地図から「まだの部屋」を読む．印（リンクの点）の位置で横のずれが分かる．部屋の列は 0〜15（レベル2・3・6・7・8 は右半分 8〜15 にある）
  // START で道具の画面を開く・閉じる間は，上の帯ごと下へずれる．リンクの点の Y が今の部屋の段と合わないときは，その前に読んだものを使う
  var hudLast = null;
  function hudRooms(V) {
    if (V.hudmk && (V.hudmk[1] !== 62 || V.hudmk[0] !== 23 + 4 * (V.room >> 4 & 7))) return hudLast && hudLast.level === V.level ? hudLast : null;
    var nt = V.nt, m = V.hudmk, out = { rooms: [], tri: -1 }; if (!DS.ext || !nt || nt.length < 1024 || !m || m.length < 8 || V.level < 1 || m[1] !== 62 || !playing(V)) return null;
    var off = ((m[3] + 3) >> 3) - (V.room & 15), r, c;
    if (V.level === 9 ? V.map9 : V.map & (1 << (V.level - 1))) for (r = 0; r < 8; r++) for (c = 0; c < 16; c++) { if (c + off < 1 || c + off > 10) continue; var t = nt[(3 + (r >> 1)) * 32 + c + off]; if (t === 255 || t === (r & 1 ? 251 : 103)) out.rooms.push(r * 16 + c); }
    if ((V.level === 9 ? V.compass9 : V.compass & (1 << (V.level - 1))) && m[5] === 62) out.tri = (7 - ((51 - m[4]) >> 2)) * 16 + ((m[7] + 3) >> 3) - off;
    out.level = V.level; return (hudLast = out);
  }

  // ---- 部品 ----
  function box(x, y, w, h, c, t) { var g = DS.g; t = t || 1; g.fillStyle = DS.COLORS[c] || c; g.fillRect(x, y, w, t); g.fillRect(x, y + h - t, w, t); g.fillRect(x, y, t, h); g.fillRect(x + w - t, y, t, h); }
  function blink() { return (DS.tick >> 2) & 1; }
  function im(n) { var i = DS.img[n]; return i && i.width && i.naturalWidth !== 0 ? i : null; }
  function serif(s, x, y, z, c, al, mx, edge) {
    var g = DS.g, t = DS.tr(s); g.font = "900 " + z + "px 'Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP','Hiragino Kaku Gothic ProN','Noto Sans CJK JP',serif"; g.textBaseline = "top"; g.textAlign = al || "left"; mx = mx || 300;
    if (edge) { g.lineJoin = "round"; g.lineWidth = z / 4; g.strokeStyle = edge; g.strokeText(t, x, y, mx); } g.fillStyle = c; g.fillText(t, x, y, mx); g.textAlign = "left";
  }
  function table() { K.bg("wood", { n: 7, c: ["#4a2c18", "#402513", "#53331c"], more: function (g, w, h) { g.fillStyle = K.rad(g, w / 2, h * 0.4, 60, 230, ["rgba(0,0,0,0)", "rgba(0,0,0,.6)"]); g.fillRect(0, 0, w, h); } }); }
  // 立てかけた木札のボタン（紙の上に置く）
  function plate(id, x, y, w, h, s, on) { K.btn(id, x, y, w, h, s, on, { c: "#8c5628", c2: "#5a3314", line: "#2c1606", ink: "#fff0c8", z: 11 }); }
  function hearts(V, x, y, s) {
    var n = (V.hearts >> 4) + 1, full = V.hearts & 15, half = 0; if (V.partial >= 0x80) full++; else if (V.partial > 0) half = 1;
    for (var i = 0; i < n; i++) K.art(i < full ? "heart2" : (i === full && half) ? "heart1" : "heart0", x + (i % 8) * (8 * s + 1), y + (i >> 3) * (8 * s), s, i < full || (i === full && half) ? null : { sil: "#6a4a3a" });
    return n;
  }
  function strip(V, y) {
    var n = (V.hearts >> 4) + 1, two = n > 8;
    hearts(V, 8, two ? y - 1 : y + 1, two ? 1 : 1.667);
    function one(n, x, t, w) { K.artc(n, x, y + 8, 1.667); K.num(t, x + 10, y + 3, 1.333, "#fff4d4", { sh: "#1a0c04" }); }
    one("rupee", 162, String(V.rupees)); one("key", 214, V.mkey ? "A" : String(V.keys)); one("sbomb", 252, V.bombs + "/" + V.maxbombs);
  }
  // 革のポケット：道具を1つ入れる
  function pocket(V, i, x, y, w, h, s, name) {
    var g = DS.g, slot = SLOTS[i][0], has = owned(V, slot), bsel = pendB >= 0 ? pendB : V.bsel, on = has && bsel === slot, k = "pk" + [w, h, has ? 1 : 0, on ? 1 : 0].join("_");
    g.drawImage(K.tex(k, w + 12, h + 12, function (g) {
      g.translate(6, 6); g.save(); g.shadowColor = on ? "rgba(255,200,70,.95)" : "rgba(0,0,0,.6)"; g.shadowBlur = on ? 14 : 6; g.shadowOffsetY = on ? 0 : 3; K.rr(g, 0, 0, w, h, 6); g.fillStyle = "#000"; g.fill(); g.restore();
      K.rr(g, 0, 0, w, h, 6); g.fillStyle = K.grad(g, 0, 0, 0, h, on ? ["#ffeeb0", "#f0b840", "#c07c18"] : has ? ["#c68a4e", "#9a5e2c", "#70401a"] : ["#3c2413", "#2c190c", "#24140a"]); g.fill();
      g.strokeStyle = on ? "#fff6d0" : has ? "#e6b87c" : "#4e3019"; g.lineWidth = on ? 1.6 : 0.9; K.rr(g, 0.6, 0.6, w - 1.2, h - 1.2, 5.6); g.stroke();
      g.setLineDash([2, 1.6]); g.lineWidth = 0.7; g.strokeStyle = on ? "#8a5410" : has ? "#f0d0a0" : "#5a3a20"; K.rr(g, 2.8, 2.8, w - 5.6, h - 5.6, 4); g.stroke(); g.setLineDash([]);
      if (has) { g.fillStyle = K.rad(g, w / 2, h * 0.42, 2, w * 0.6, on ? ["rgba(255,255,255,.75)", "rgba(255,255,255,0)"] : ["rgba(30,12,2,.55)", "rgba(30,12,2,0)"]); g.fillRect(3, 3, w - 6, h - 6); }
    }), x - 6, y - 6, w + 12, h + 12);
    var cy = y + (name ? (h - 11) / 2 + (s > 2 ? -0.6 : 0.6) : h / 2), up = on ? -1 - K.pulse(16) * 1.4 : 0, o = has ? null : { sil: "#4c301a" };
    if (slot === 2) { var part = V.arrow > 0 || V.bow > 0; if (!has && part) o = { a: 0.45 }; K.artc(V.arrow === 2 ? "arrow2" : "arrow1", x + w / 2 - 4 * s, cy + up, s, V.arrow || has ? o : { sil: "#4c301a" }); K.artc("bow", x + w / 2 + 3 * s, cy + up, s, V.bow || has ? o : { sil: "#4c301a" }); }
    else K.artc(slotIcon(V, slot), x + w / 2, cy + up, s, o);
    if (slot === 1 && has) K.num(String(V.bombs), x + w - 4, y + (name ? h * 0.52 : h - 14), 1.333, "#fff", { al: "right", edge: "#201008" });
    if (name) K.fitx(SLOTS[i][1], x + w / 2, y + h - (s > 2 ? 11.4 : 12.5), 8.5, on ? "#4a2400" : has ? "#fff0d0" : "#6a4a2c", "center", w - 5, true);
    if (on) { g.fillStyle = C.red; g.beginPath(); g.arc(x + w - 5, y + 5, 6, 0, 7); g.fill(); g.strokeStyle = "#fff4d0"; g.lineWidth = 1; g.stroke(); DS.text("B", x + w - 8.7, y + 1.3, "w"); }
    DS.hit("b:" + slot, x - 1, y - 2, w + 2, h + 4);
  }
  function belt(V, y) { for (var i = 0; i < 8; i++) pocket(V, i, 5 + i * 39, y, 37, 54, 2, true); }
  function toast() { if (msgT <= 0) return; var w = Math.min(230, K.fitw(msg, 12) + 24); K.card(160 - w / 2, 122, w, 22, { c: "#fff4cc", c2: "#f0d488", line: "#8a5a1c", r: 11 }); K.fitx(msg, 160, 126.5, 12, C.ink, "center", w - 12, true); }

  // ---- 地上マップ ----
  // 羊皮紙の絵は 320×136．その中の地図の位置（build.py の PAD と同じ：左右 4，上 14 マス，1 マス 3.636 画素÷3）
  var U = 960 / 264 / 3, MX = 4 * U, MY = 14 * U, CW = 16 * U, CH = 11 * U, MAP_W = 16 * CW, MAP_H = 8 * CH;
  function label(s, x, y, c, al, z) { serif(s, x, y, z || 11, c || C.ink, al, 130); }
  function drawMap(V, F) {
    var g = DS.g, cur = curScreen(V, F), s, x, y, p = im("map1"), bob = Math.abs(Math.sin(DS.tick * 0.28)) * 2;
    table(); g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 8; g.shadowOffsetY = 4; if (p) g.drawImage(p, 0, 0, 320, 136); g.restore();
    serif("ハイラル全体図", 160, 4.4, 11.5, C.ink, "center", 130); g.fillStyle = C.sub; [[106, 1], [214, -1]].forEach(function (a) { g.beginPath(); g.moveTo(a[0], 10.4); g.lineTo(a[0] - a[1] * 26, 9.9); g.lineTo(a[0] - a[1] * 26, 10.9); g.fill(); });
    K.num(posName(cur), 14, 5.6, 1.333, C.red);
    for (s = 0; s < 128; s++) {
      x = MX + (s & 15) * CW; y = MY + (s >> 4) * CH;
      if (F.caves[s]) pin(x + CW - 4.5, y + 4.5, KIND[CAVE[F.caves[s]][1]]);
      if (F.marks[s]) { K.star(x + 5, y + 5.5, 5.4, C.ink); K.star(x + 5, y + 5.5, 4.2, "#ffd020"); }
      if (F.dead["0:" + s]) { g.strokeStyle = "#fff0d0"; g.lineWidth = 2.6; cross(x + 4.5, y + CH - 4.5, 2.6); g.strokeStyle = C.red; g.lineWidth = 1.5; cross(x + 4.5, y + CH - 4.5, 2.6); }
    }
    g.strokeStyle = "rgba(74,40,14,.7)"; g.lineWidth = 0.8; g.strokeRect(MX, MY, MAP_W, MAP_H);
    for (var lv in F.ent) { s = F.ent[lv]; medal(MX + (s & 15) * CW + CW / 2, MY + (s >> 4) * CH + CH / 2, lab(V, lv)); }
    if (sel !== null && sel !== cur) { x = MX + (sel & 15) * CW; y = MY + (sel >> 4) * CH; box(x - 1, y - 1, CW + 2, CH + 2, "#fff", 1.3); box(x - 0.4, y - 0.4, CW + 0.8, CH + 0.8, C.blue, 1); }
    // いまの場所：光の輪と，リンク
    x = MX + (cur & 15) * CW; y = MY + (cur >> 4) * CH; var lx = x + CW / 2, ly = y + CH / 2;
    if (V.level === 0 && playing(V)) { lx = x + V.x / 256 * CW + 0.6; ly = y + Math.max(0, V.y - 0x3D) / 176 * CH + 0.6; }
    var t = (DS.tick % 24) / 24; g.strokeStyle = "rgba(255,255,255," + (1 - t) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(lx, ly, 6 + t * 17, 0, 7); g.stroke();
    g.fillStyle = K.rad(g, lx, ly, 1, 17, ["rgba(255,250,170,.95)", "rgba(255,225,90,0)"]); g.fillRect(lx - 17, ly - 17, 34, 34);
    g.fillStyle = "rgba(40,16,0,.45)"; g.beginPath(); g.ellipse(lx, ly + 1.4, 5.4, 2, 0, 0, 7); g.fill();
    K.sticker("link" + (V.ring > 2 ? 0 : V.ring), lx, Math.max(9, ly - 7 - bob), 1, { edge: 1.3, color: "#fffbe0", flat: true });
    DS.hit("ow", MX, MY, MAP_W, MAP_H);
    if (sel === null) { strip(V, 137); belt(V, 156); } else detail(V, F, cur);
  }
  function cross(x, y, r) { var g = DS.g; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
  function pin(x, y, c) { var g = DS.g; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fillStyle = "#fff6d8"; g.fill(); g.beginPath(); g.arc(x, y, 2.3, 0, 7); g.fillStyle = c; g.fill(); }
  function medal(x, y, n) {
    var g = DS.g; g.beginPath(); g.arc(x, y, 6.6, 0, 7); g.fillStyle = "#2a1204"; g.fill(); g.beginPath(); g.arc(x, y, 5.7, 0, 7); g.fillStyle = K.grad(g, 0, y - 6, 0, y + 6, ["#ffe48a", "#d08a18"]); g.fill(); DS.text(String(n), x - 3.7, y - 3.7, "#4a1800");
  }
  // 選んだ画面の写真と，そこで分かったこと
  function detail(V, F, cur) {
    var g = DS.g, t = sel, y = 138, tx = 124, line = y + 24, lvHere = null, l2, m = im("map");
    K.card(4, y, 312, 74, { kind: "paper", key: "detail", r: 4, line: "#7a5020" });
    g.fillStyle = "#fffaf0"; g.fillRect(9, y + 4, 106, 66); g.fillStyle = "#3a2a1c"; g.fillRect(11, y + 6, 102, 62);
    if (m) g.drawImage(m, (t & 15) * 128, (t >> 4) * 88 + 5, 128, 78, 11, y + 6, 102, 62);
    K.num(posName(t), tx, y + 6, 1.667, C.red); if (t === cur) K.fitx("いまここ", tx + 48, y + 8, 11, C.red, "left", 90, true);
    for (l2 in F.ent) if (F.ent[l2] === t) lvHere = l2;
    if (lvHere) { K.fitx("迷宮 LEVEL-" + lab(V, lvHere) + " の入口", tx, line, 11, C.blue, "left", 184, true); line += 13; }
    if (F.caves[t]) { K.fitx("洞窟：" + CAVE[F.caves[t]][0], tx, line, 11, KIND[CAVE[F.caves[t]][1]], "left", 184, true); line += 13; }
    if (F.dead["0:" + t]) { K.fitx("ここでやられた回数 " + F.dead["0:" + t], tx, line, 10, C.red, "left", 184); line += 13; }
    if (line === y + 24) K.fitx("洞窟に入ると中身をメモします", tx, line, 10, C.sub, "left", 184);
    plate("mark", tx, y + 50, 100, 20, F.marks[t] ? "しるしを外す" : "しるしを付ける", !!F.marks[t]); plate("here", tx + 106, y + 50, 78, 20, "とじる", false);
  }

  // ---- 迷宮マップ ----
  var roomHits = null;
  function blank(g, w, h) {        // 部屋の写しが無いとき（DS.ext でないとき）の部屋の絵
    g.fillStyle = "#0a4a54"; g.fillRect(0, 0, w, h); g.fillStyle = "#127684"; g.fillRect(w * .03, h * .04, w * .94, h * .92); g.strokeStyle = "#06343c"; g.lineWidth = w / 60; var x, y;
    [[0, 0], [w, 0], [0, h], [w, h]].forEach(function (p) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(w / 2 + (p[0] - w / 2) * .75, h / 2 + (p[1] - h / 2) * .64); g.stroke(); });
    g.fillStyle = "#2a9aa8"; g.fillRect(w * .125, h * .18, w * .75, h * .64); g.strokeStyle = "#0c5a66"; g.lineWidth = w / 110; for (x = 0; x <= 12; x++) { g.beginPath(); g.moveTo(w * (.125 + x / 16), h * .18); g.lineTo(w * (.125 + x / 16), h * .82); g.stroke(); } for (y = 0; y <= 7; y++) { g.beginPath(); g.moveTo(w * .125, h * (.18 + y / 11)); g.lineTo(w * .875, h * (.18 + y / 11)); g.stroke(); }
  }
  function owned2(name, on, x, y, draw) { var g = DS.g; g.globalAlpha = on ? 1 : 0.28; draw(g, x, y); g.globalAlpha = 1; K.fitx(name, x, y + 10.5, 8, on ? C.ink : C.sub, "center", 48, on); }
  function triangle(x, y, r, c) { var g = DS.g; g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 1.08, y + r * .85); g.lineTo(x - r * 1.08, y + r * .85); g.closePath(); g.fill(); }
  function drawLevel(V, F) {
    var g = DS.g, n = viewLv !== null ? viewLv : (V.level > 0 ? V.level : (F.lastLv || 1)), L = F.lv[n] || { rooms: {}, links: {}, warps: {}, marks: {} }, k, p = im("sheet"), here = V.level === n;
    table(); g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 8; g.shadowOffsetY = 4; if (p) g.drawImage(p, 0, 0, 320, 136); g.restore();
    var bit = 1 << (n - 1), hasMap = n === 9 ? V.map9 : V.map & bit, hasComp = n === 9 ? V.compass9 : V.compass & bit, tri = n < 9 && (V.triforce & bit), RX = 290;
    // 右の欄：レベルと，この迷宮の宝
    serif("LEVEL", RX, 8, 9, C.sub, "center"); K.num(String(lab(V, n)), RX, 17, 3, C.red, { al: "center" });
    K.btn("lv-", RX - 28, 18, 14, 22, "◀", false, { z: 9 }); K.btn("lv+", RX + 14, 18, 14, 22, "▶", false, { z: 9 });
    owned2("地図", hasMap, RX, 52, function (g, x, y) { g.fillStyle = "#fffaf0"; g.fillRect(x - 6, y - 7, 12, 15); g.strokeStyle = C.ink; g.lineWidth = 1; g.strokeRect(x - 6, y - 7, 12, 15); g.fillStyle = C.blue; [[-4, -4], [0, -4], [0, 0], [0, 4], [-4, 4]].forEach(function (a) { g.fillRect(x + a[0], y + a[1], 3.2, 3); }); });
    owned2("コンパス", hasComp, RX, 80, function (g, x, y) { g.beginPath(); g.arc(x, y, 7.4, 0, 7); g.fillStyle = "#fffaf0"; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 1.2; g.stroke(); g.save(); g.translate(x, y); g.rotate(0.6 + Math.sin(DS.tick * .12) * .12); g.fillStyle = C.red; g.beginPath(); g.moveTo(0, -6.4); g.lineTo(2, 0); g.lineTo(-2, 0); g.fill(); g.fillStyle = C.blue; g.beginPath(); g.moveTo(0, 6.4); g.lineTo(2, 0); g.lineTo(-2, 0); g.fill(); g.restore(); });
    if (n < 9) owned2("トライフォース", tri, RX, 109, function (g, x, y) { triangle(x, y, 9.4, C.ink); triangle(x, y + .3, 7.6, tri ? "#ffc820" : "#b89a60"); if (tri) K.glint(x - 4, y - 3, 3 + K.pulse(20) * 2, "#fff"); });
    var ids = [], ghost = [], hr = here ? hudRooms(V) : null, triRoom = hr ? hr.tri : -1; for (k in L.rooms) ids.push(+k);
    if (hr) hr.rooms.forEach(function (r) { if (!L.rooms[r]) ghost.push(r); }); if (triRoom >= 0 && !L.rooms[triRoom] && ghost.indexOf(triRoom) < 0) ghost.push(triRoom);
    var ax = 10, ay = 9, aw = 250, ah = 118, all = ids.concat(ghost); roomHits = null;
    if (!ids.length) { serif("この迷宮には まだ入っていません", ax + aw / 2, ay + 40, 13, C.sub, "center", 230); K.fitx("部屋に入ると 自動で地図になります", ax + aw / 2, ay + 60, 11, C.sub, "center", 230); }
    else {
      var c0 = 15, c1 = 0, r0 = 7, r1 = 0; all.forEach(function (r) { c0 = Math.min(c0, r & 15); c1 = Math.max(c1, r & 15); r0 = Math.min(r0, (r >> 4) & 7); r1 = Math.max(r1, (r >> 4) & 7); });
      var cols = c1 - c0 + 1, rows = r1 - r0 + 1, ch = Math.min(52, ah / rows, aw / cols / 1.42), cw = ch * 1.42; ch = Math.floor(ch * 3) / 3; cw = Math.floor(cw * 3) / 3;
      var ox = Math.round((ax + (aw - cols * cw) / 2 - c0 * cw) * 3) / 3, oy = Math.round((ay + (ah - rows * ch) / 2 - r0 * ch) * 3) / 3, rx = function (r) { return ox + (r & 15) * cw; }, ry = function (r) { return oy + ((r >> 4) & 7) * ch; };
      var gap = cw >= 40 ? 2 : cw >= 25 ? 1.333 : 1, cur = here && playing(V) ? V.room : -1, rw = cw - gap * 2, rh = ch - gap * 2;
      ghost.forEach(function (r) { g.setLineDash([2.4, 1.8]); g.strokeStyle = "rgba(110,70,30,.75)"; g.lineWidth = 0.9; g.strokeRect(rx(r) + gap, ry(r) + gap, rw, rh); g.setLineDash([]); g.fillStyle = "rgba(110,70,30,.13)"; g.fillRect(rx(r) + gap, ry(r) + gap, rw, rh); });
      g.save(); g.shadowColor = "rgba(50,20,0,.55)"; g.shadowBlur = 5; g.shadowOffsetY = 3; g.fillStyle = "#1c0e06"; ids.forEach(function (r) { g.fillRect(rx(r) + gap - .7, ry(r) + gap - .7, rw + 1.4, rh + 1.4); }); g.restore();
      for (k in L.links) { var a = k.split("-"), p0 = +a[0], p1 = +a[1]; g.fillStyle = "#1c0e06"; if (p1 - p0 === 1) g.fillRect(rx(p1) - gap - 1, ry(p0) + ch / 2 - 2.6, gap * 2 + 2, 5.2); else g.fillRect(rx(p0) + cw / 2 - 2.6, ry(p1) - gap - 1, 5.2, gap * 2 + 2); }
      ids.forEach(function (r) {
        var t = thumb(V, n, r), x = rx(r) + gap, y = ry(r) + gap, isCur = r === cur; g.imageSmoothingEnabled = true; if (g.imageSmoothingQuality) g.imageSmoothingQuality = "high";
        g.drawImage(t || K.tex("blankroom", 85, 58, blank), x, y, rw, rh); g.imageSmoothingEnabled = false; g.fillStyle = isCur ? "rgba(255,255,255,.2)" : "rgba(255,255,255,.1)"; g.fillRect(x, y, rw, rh);
      });
      for (k in L.links) { a = k.split("-"); p0 = +a[0]; p1 = +a[1]; g.fillStyle = "#ffe9a8"; if (p1 - p0 === 1) g.fillRect(rx(p1) - gap - .7, ry(p0) + ch / 2 - 1.3, gap * 2 + 1.4, 2.6); else g.fillRect(rx(p0) + cw / 2 - 1.3, ry(p1) - gap - .7, 2.6, gap * 2 + 1.4); }
      for (k in L.warps) {                        // 階段でつながる部屋
        var q = k.split("-"), wa = +q[0], wb = +q[1]; g.strokeStyle = "#c03890"; g.lineWidth = 1.6; g.setLineDash([4, 2.4]); g.beginPath(); g.moveTo(rx(wa) + cw / 2, ry(wa) + ch / 2); g.lineTo(rx(wb) + cw / 2, ry(wb) + ch / 2); g.stroke(); g.setLineDash([]); [wa, wb].forEach(function (w) { pin(rx(w) + cw / 2, ry(w) + ch / 2, "#c03890"); });
      }
      ids.forEach(function (r) {
        var mk = L.marks[r] || 0, x = rx(r) + cw / 2, y = ry(r) + ch / 2;
        if (mk) { g.beginPath(); g.arc(x, y, 7.4, 0, 7); g.fillStyle = "#3a1c08"; g.fill(); g.beginPath(); g.arc(x, y, 6.4, 0, 7); g.fillStyle = "#ffe08a"; g.fill(); if (mk === 2) K.artc("key", x, y, 1.333); else if (mk === 3) K.artc("sbomb", x, y, 1.333); else serif(RMARK[mk], x, y - 6, 11, C.red, "center"); }
        if (F.dead[n + ":" + r]) { g.strokeStyle = "#fff"; g.lineWidth = 2.8; cross(rx(r) + gap + 5, ry(r) + ch - gap - 5, 2.6); g.strokeStyle = "#e02010"; g.lineWidth = 1.6; cross(rx(r) + gap + 5, ry(r) + ch - gap - 5, 2.6); }
      });
      if (triRoom >= 0 && !tri) { var ty = ry(triRoom) + ch / 2 + 1; triangle(rx(triRoom) + cw / 2, ty, 7.4 + K.pulse(16), "#3a1c04"); triangle(rx(triRoom) + cw / 2, ty + .2, 5.8 + K.pulse(16), "#ffc820"); }
      if (cur >= 0 && L.rooms[cur]) {
        var X = rx(cur) + gap, Y = ry(cur) + gap; box(X - 2, Y - 2, rw + 4, rh + 4, "#fff6c0", 1); box(X - 1.2, Y - 1.2, rw + 2.4, rh + 2.4, blink() ? "#ffd020" : "#ff8a10", 1.6);
        var lx = X + V.x / 256 * rw + rw * .03, ly = Y + Math.max(0, V.y - 0x3D) / 176 * rh + rh * .045; g.fillStyle = K.rad(g, lx, ly, 1, 14, ["rgba(255,250,170,.9)", "rgba(255,225,90,0)"]); g.fillRect(lx - 14, ly - 14, 28, 28);
        K.sticker("link" + (V.ring > 2 ? 0 : V.ring), lx, ly - 4 - Math.abs(Math.sin(DS.tick * .28)) * 1.6, 1, { edge: 1.3, color: "#fffbe0", flat: true });
      }
      roomHits = { ox: ox, oy: oy, cw: cw, ch: ch, n: n }; DS.hit("rooms", ax, ay, aw, ah);
    }
    strip(V, 137); belt(V, 156);
  }

  // ---- 道具 ----
  function drawItems(V) {
    var g = DS.g, i, x;
    K.bg("wood", { key: "bag", n: 1, c: ["#6a3d1c"], line: "#4c2a10", more: function (g, w, h) {      // 広げた革袋
      g.fillStyle = K.rad(g, 130, 80, 30, 240, ["rgba(190,120,60,.55)", "rgba(20,8,2,.72)"]); g.fillRect(0, 0, w, h); g.strokeStyle = "#e0b070"; g.lineWidth = 1; g.setLineDash([4, 3]); K.rr(g, 4, 18, w - 8, 194, 8); g.stroke(); g.setLineDash([]); } });
    strip(V, 1);
    for (i = 0; i < 8; i++) pocket(V, i, 10 + (i & 3) * 58, 24 + (i >> 2) * 55, 55, 51, 2.333, true);
    // いま手にしている B と A
    var bsel = pendB >= 0 ? pendB : V.bsel;
    K.card(245, 24, 66, 106, { kind: "paper", key: "hand", r: 5, line: "#4a2408" }); serif("手にした物", 278, 27, 9.5, C.ink, "center", 60);
    [["B", 262], ["A", 294]].forEach(function (p, j) {
      K.well(p[1] - 14, 52, 28, 60, "#1c2a5c", 4); box(p[1] - 14, 52, 28, 60, "#5a80f0", 1.2); K.num(p[0], p[1], 40, 1.333, C.ink, { al: "center" });
      if (j) { if (V.sword >= 1 && V.sword <= 3) K.artc("sword" + V.sword, p[1], 82, 2.333); } else if (owned(V, bsel)) { if (bsel === 2) { K.artc(slotIcon(V, 2), p[1] - 6, 82, 2); K.artc("bow", p[1] + 5, 82, 2); } else K.artc(slotIcon(V, bsel), p[1], 82, 2.333); }
    });
    K.fitx("タッチで持ちかえ", 278, 115, 9, C.red, "center", 60, true);
    // そのほかの持ち物
    var pas = [["raft", V.raft], ["book", V.book], [V.ring === 2 ? "ring2" : "ring1", V.ring], ["ladder", V.ladder], ["mkey", V.mkey], ["bracelet", V.bracelet], ["letter", V.letter], [null, V.shield]];
    for (i = 0; i < 8; i++) {
      x = 10 + i * 38; K.well(x, 137, 34, 32, pas[i][1] ? "#c89858" : "#24140a", 4); if (pas[i][1]) box(x, 137, 34, 32, "#f4d49c", .8);
      if (pas[i][0]) K.artc(pas[i][0], x + 17, 153, 1.667, pas[i][1] ? null : { sil: "#4c301a" }); else shield(x + 17, 153, pas[i][1]);
    }
    // トライフォース 8 枚
    var cnt = 0; for (i = 0; i < 8; i++) { var hasT = V.triforce >> lab(V, i + 1) - 1 & 1; x = 113 + i * 23; if (hasT) cnt++; triangle(x, 193, 11.4, hasT ? "#fff2b0" : "#5a3a1c"); triangle(x, 193.4, 9.6, hasT ? "#ffb818" : "#2c190c"); DS.text(String(i + 1), x - 3.7, 193, hasT ? "#6a3000" : "#6a4a2c"); if (hasT) K.glint(x - 5, 187, 2 + K.pulse(18 + i * 3) * 2.4, "#fff"); }
    serif("トライフォース", 52, 180, 11, C.gold, "center", 82, "#2a1204"); K.num(cnt + "/8", 52, 194, 1.667, "#fff", { al: "center", sh: "#1a0c04" });
  }
  function shield(x, y, on) { var g = DS.g; g.beginPath(); g.moveTo(x - 8, y - 10); g.lineTo(x + 8, y - 10); g.lineTo(x + 8, y + 1); g.quadraticCurveTo(x + 7, y + 8, x, y + 11); g.quadraticCurveTo(x - 7, y + 8, x - 8, y + 1); g.closePath(); g.fillStyle = on ? "#b03018" : "#4c301a"; g.fill(); if (!on) return; g.strokeStyle = "#ffe0a0"; g.lineWidth = 1.4; g.stroke(); g.fillStyle = "#ffe0a0"; g.fillRect(x - 1.3, y - 7, 2.6, 13); g.fillRect(x - 5, y - 4, 10, 2.6); }

  // ---- 記録 ----
  function drawRecord(V, F) {
    var g = DS.g, k, n, s = V.slot > 2 ? 0 : V.slot, i;
    table(); K.card(5, 5, 152, 206, { kind: "paper", key: "bookL", seed: 5, r: 3 }); K.card(160, 5, 155, 206, { kind: "paper", key: "bookR", seed: 8, r: 3 }); g.fillStyle = K.grad(g, 148, 0, 169, 0, ["rgba(60,30,0,0)", "rgba(40,18,0,.6)", "rgba(60,30,0,0)"]); g.fillRect(148, 5, 21, 206);
    serif("冒険の記録 " + (s + 1) + (V["quest" + s] ? "（裏）" : ""), 14, 11, 12.5, C.red, "left", 130);
    var rooms = 0, lvs = 0; for (k in F.lv) { n = count(F.lv[k].rooms); rooms += n; if (n) lvs++; }
    [["やられた回数", V["deaths" + s], C.red], ["迷宮の入口", count(F.ent) + "/9", C.ink], ["入った部屋", rooms, C.ink], ["洞窟メモ", count(F.caves), C.ink], ["しるし", count(F.marks), C.ink]].forEach(function (r, i) {
      var y = 34 + i * 20; K.fitx(r[0], 14, y, 11, C.ink, "left", 84); K.num(String(r[1]), 148, y + 1, 1.333, r[2], { al: "right" }); g.fillStyle = "rgba(110,70,30,.35)"; g.fillRect(14, y + 14.5, 134, .6); });
    var worst = null; for (k in F.dead) if (!worst || F.dead[k] > F.dead[worst]) worst = k;
    K.fitx("よくやられる所", 14, 143, 10, C.sub, "left", 130);
    if (worst) { var p = worst.split(":"); K.fitx((p[0] === "0" ? "地上 " + posName(+p[1]) : "LEVEL-" + lab(V, p[0])) + "（" + F.dead[worst] + " 回）", 14, 156, 13, C.red, "left", 130, true); } else K.fitx("まだありません", 14, 156, 12, C.sub, "left", 130);
    plate("reset", 30, 182, 102, 21, confirmReset > 0 ? "本当に消す？" : "記録を消す", confirmReset > 0); if (confirmReset > 0) confirmReset--;
    // 洞窟メモの一覧
    var list = []; for (k in F.caves) list.push(+k); list.sort(function (a, b) { return a - b; }); var per = 9, pages = Math.max(1, Math.ceil(list.length / per)); if (page >= pages) page = 0;
    serif("洞窟メモ", 172, 11, 12.5, C.red, "left", 80);
    if (!list.length) K.wrap("洞窟に入ると，中身がここに並びます", 172, 40, 134, 11, C.sub, 16);
    list.slice(page * per, page * per + per).forEach(function (scr, i) { var c = CAVE[F.caves[scr]], y = 31 + i * 16.6; pin(174, y + 5, KIND[c[1]]); DS.text(posName(scr), 181, y + 1, C.ink); K.fitx(c[0], 209, y, 10.5, KIND[c[1]], "left", 100, true); g.fillStyle = "rgba(110,70,30,.25)"; g.fillRect(170, y + 13.4, 138, .5); });
    if (pages > 1) { plate("page", 238, 182, 70, 21, "つぎ", false); K.num((page + 1) + "/" + pages, 200, 187, 1.333, C.sub, { al: "center" }); }
  }

  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png", map1: "assets/hyrule.png", sheet: "assets/sheet.png", map: "assets/map.png", dun: "assets/dun.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ.+ーァィゥェォャュョッ", "アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフヘホマミ", "ムメモヤユヨラリルレロワヲン"].map(function (r) { return DS.tag === "us" ? r.replace(/[ぁ-ゟァ-ヺ]/g, "\u0000") : r; }),
            daku: "above", dakuIdx: 94, handakuIdx: 95, alias: { "-": "ー" } },
    init: function (V) {
      var d = { mode: 0, level: 0, room: 0x77, x: 0x78, y: 0x8D, slot: 0, quest0: 0, quest1: 0, quest2: 0, deaths0: 0, deaths1: 0, deaths2: 0, cave: 0,
                bsel: 0, sword: 0, bombs: 0, arrow: 0, bow: 0, candle: 0, recorder: 0, food: 0, potion: 0, rod: 0, raft: 0, book: 0, ring: 0, ladder: 0, mkey: 0,
                bracelet: 0, letter: 0, compass: 0, map: 0, compass9: 0, map9: 0, rupees: 0, keys: 0, hearts: 0x22, partial: 0xFF, triforce: 0, boom: 0, mboom: 0,
                shield: 0, maxbombs: 8 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      var F = file(V);
      if (msgT > 0) msgT--;
      [drawMap, drawLevel, drawItems, drawRecord][tab](V, F);
      toast();
      K.tabs(TABS, tab, { on: "#ffeebc", on2: "#e8c884", off: "#8a5426", off2: "#5c3416", inkOn: "#7a1c08", inkOff: "#ffe6b8", bg: "#1c0e06", line: "#2c1606", z: 13, icons: ["link0", "key", "bomb", "book"] });
    },
    tap: function (id, x, y) {
      var V = DS.V, F = file(V);
      if (id !== "reset") confirmReset = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 0) sel = null; }
      else if (id === "ow") { var s = Math.max(0, Math.min(7, Math.floor((y - MY) / CH))) * 16 + Math.max(0, Math.min(15, Math.floor((x - MX) / CW))); sel = s === sel ? null : s; }
      else if (id === "here") sel = null;
      else if (id === "mark") { var t = sel === null ? curScreen(V, F) : sel; if (F.marks[t]) delete F.marks[t]; else F.marks[t] = 1; persist(); }
      else if (id === "lv-" || id === "lv+") {
        var n = viewLv !== null ? viewLv : (V.level > 0 ? V.level : (F.lastLv || 1));
        viewLv = lab(V, (lab(V, n) - 1 + (id === "lv+" ? 1 : 8)) % 9 + 1); if (viewLv === V.level) viewLv = null;
      }
      else if (id === "rooms" && roomHits) {
        var c = Math.floor((x - roomHits.ox) / roomHits.cw), r = Math.floor((y - roomHits.oy) / roomHits.ch), room = r * 16 + c, L = F.lv[roomHits.n];
        if (L && c >= 0 && c < 16 && r >= 0 && r < 8 && L.rooms[room]) { L.marks[room] = ((L.marks[room] || 0) + 1) % RMARK.length; persist(); }
      }
      else if (id.indexOf("b:") === 0) selectB(V, +id.slice(2));
      else if (id === "page") page++;
      else if (id === "reset") {
        if (confirmReset > 0) {
          var s2 = V.slot > 2 ? 0 : V.slot; delete store.files["s" + s2 + "q" + (V["quest" + s2] ? 1 : 0)]; for (var lv = 1; lv < 10; lv++) if (count(snapOf(V, lv).r)) { delete snaps[snapKey(V, lv)]; DS.save(snapKey(V, lv), { pal: null, r: {} }); } thumbs = {};
          persist(); confirmReset = 0; sel = null; say("記録を消しました");
        }
        else confirmReset = 45;
      }
    }
  });
})();
