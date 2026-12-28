/* ゼルダの伝説1（ファミコン カセット版） 2画面目
 *  チズ     … 地上の全体マップ（16×8 画面）．現在地，歩いた画面，入った洞窟の中身，迷宮の入口，やられた場所，自分で付ける印
 *  メイキュウ … 入った部屋を記録して自動で地図にする（レベルごと）．通った出入口，階段でつながる部屋，部屋ごとの印
 *  ドウグ   … B ボタンの道具をタッチで持ち替える（$0656 へ書く）．持ち物とトライフォース
 *  キロク   … やられた回数，歩いた画面の数，見つけた洞窟の一覧
 * ハート・ルピー・鍵・爆弾は上端の帯に常に出す．
 * ゲーム側の「行ったことのある画面」の記録は電池バックアップ側（$6000〜）にあって読めないので，
 * 歩いた画面・入った部屋は 2画面目が自分で覚える（記録1〜3，表／裏ごとに別々）．
 */
(function () {
  "use strict";
  var W = 320, H = 240, TOP = 13, VIEW_B = H - DS.TAB_H;
  var TABS = ["チズ", "メイキュウ", "ドウグ", "キロク"], tab = +(DS.q.get("tab") || 0);
  var ICONS = window.ZELDA_ICONS || [];
  var store = DS.load("zelda1_ds", { v: 1, files: {}, hide: false });
  if (DS.q.get("store")) store = JSON.parse(DS.q.get("store"));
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
  var DIM = "#606060";
  var RMARK = ["", "!", "K", "B", "?"];      // 部屋の印（タッチで順に切り替え）

  function say(s) { msg = s; msgT = 45; }
  function persist() { DS.save("zelda1_ds", store); dirty = false; }
  function file(V) {
    var s = V.slot > 2 ? 0 : V.slot, k = "s" + s + "q" + (V["quest" + s] ? 1 : 0), f = store.files[k];
    if (!f) f = store.files[k] = { ow: {}, caves: {}, ent: {}, marks: {}, dead: {}, lv: {}, last: 0x77, lastLv: 0 };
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
          if (!F.ow[s]) { F.ow[s] = 1; dirty = true; }
          if (F.last !== s) { F.last = s; dirty = true; }
          prevLevel = 0; prevRoom = null;
        } else {
          var L = lvl(F, V.level), r = V.room;
          if (prevLevel === 0 && !(V.level in F.ent)) { F.ent[V.level] = F.last; dirty = true; }     // 地上から入った → 入口の場所を覚える
          if (prevLevel !== V.level) prevRoom = null;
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
    } else { cand = -1; candN = 0; }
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

  // ---- 部品 ----
  function icon(name, x, y, s) {
    var i = ICONS.indexOf(name); if (i < 0) return;
    DS.g.drawImage(DS.img.icons, (i & 7) * 16, (i >> 3) * 16, 16, 16, x, y, 16 * s, 16 * s);
  }
  function small(name, x, y) {
    var i = ICONS.indexOf(name); if (i < 0) return;
    DS.g.drawImage(DS.img.icons, (i & 7) * 16 + 4, (i >> 3) * 16 + 4, 8, 8, x, y, 8, 8);
  }
  function box(x, y, w, h, c) { var g = DS.g; g.fillStyle = DS.COLORS[c] || c; g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); }
  function blink() { return (DS.tick >> 2) & 1; }

  function header(V, F) {
    DS.rect(0, 0, W, TOP, "#000");
    var n = (V.hearts >> 4) + 1, full = V.hearts & 15, half = 0;
    if (V.partial >= 0x80) full++; else if (V.partial > 0) half = 1;
    for (var i = 0; i < n; i++) small(i < full ? "heart2" : (i === full && half) ? "heart1" : "heart0", 2 + i * 8, 2);
    small("rupee", 136, 2); DS.text(DS.pad(V.rupees, 3), 145, 2, "w");
    small("key", 176, 2); DS.text(V.mkey ? "A" : String(V.keys), 185, 2, "w");
    small("sbomb", 204, 2); DS.text(V.bombs + "/" + V.maxbombs, 213, 2, "w");
    var where = V.level > 0 ? "LEVEL-" + V.level : posName(curScreen(V, F));
    DS.rtext(where, W - 3, 2, V.level > 0 ? "c" : "y");
    DS.rect(0, TOP - 1, W, 1, "d");
  }

  // ---- 地上マップ ----
  var MY = TOP + 1, CW = 20, CH = 14, MAP_H = CH * 8;
  function drawMap(V, F) {
    var g = DS.g, cur = curScreen(V, F), s, x, y;
    DS.rect(0, TOP, W, VIEW_B - TOP, "#000");
    if (DS.img.maps && DS.img.maps.naturalWidth) g.drawImage(DS.img.maps, 0, 0, 640, 224, 0, MY, W, MAP_H);
    for (s = 0; s < 128; s++) {
      x = (s & 15) * CW; y = MY + (s >> 4) * CH;
      if (!F.ow[s]) {
        if (store.hide) { g.fillStyle = "#101018"; g.fillRect(x, y, CW, CH); g.fillStyle = "#202030"; g.fillRect(x, y, CW, 1); g.fillRect(x, y, 1, CH); }
        else { g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(x, y, CW, CH); }
      }
      if (F.caves[s]) { g.fillStyle = "#000"; g.fillRect(x + CW - 7, y + 1, 6, 6); g.fillStyle = DS.COLORS[CAVE[F.caves[s]][1]]; g.fillRect(x + CW - 6, y + 2, 4, 4); }
      if (F.marks[s]) { g.fillStyle = "#000"; g.fillRect(x + 1, y + 1, 7, 7); g.fillStyle = DS.COLORS.y; g.fillRect(x + 4, y + 2, 1, 5); g.fillRect(x + 2, y + 4, 5, 1); g.fillRect(x + 3, y + 3, 3, 3); }
      if (F.dead["0:" + s]) { g.fillStyle = "#000"; g.fillRect(x + 1, y + CH - 6, 5, 5); g.fillStyle = DS.COLORS.r; g.fillRect(x + 2, y + CH - 5, 3, 3); }
    }
    for (var lv in F.ent) {                       // 迷宮の入口：レベルの数字
      s = F.ent[lv]; x = (s & 15) * CW; y = MY + (s >> 4) * CH;
      g.fillStyle = "#000"; g.fillRect(x + 5, y + 2, 10, 10); DS.text(String(lv), x + 6, y + 3, "c");
    }
    if (sel !== null && sel !== cur) box((sel & 15) * CW, MY + (sel >> 4) * CH, CW, CH, "c");
    x = (cur & 15) * CW; y = MY + (cur >> 4) * CH;
    box(x, y, CW, CH, blink() ? "w" : "r");
    if (V.level === 0 && playing(V)) {
      var lx = x + Math.round(V.x / 256 * CW), ly = y + Math.round(Math.max(0, V.y - 0x3D) / 176 * CH);
      g.fillStyle = "#000"; g.fillRect(lx - 1, ly - 1, 4, 4); g.fillStyle = blink() ? "#fff" : DS.COLORS.n; g.fillRect(lx, ly, 2, 2);
    }
    DS.hit("ow", 0, MY, W, MAP_H);

    // 下の欄：選んだ画面（選んでいなければ現在地）の拡大と情報
    var t = sel === null ? cur : sel, py = MY + MAP_H + 3, pw = 120, ph = 82, seen = !!F.ow[t];
    DS.rect(2, py, pw, ph, "#101018");
    if (seen || !store.hide) {
      if (DS.img.map && DS.img.map.naturalWidth) g.drawImage(DS.img.map, (t & 15) * 128, (t >> 4) * 88, 128, 88, 2, py, pw, ph);
      if (!seen) { g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(2, py, pw, ph); }
    } else DS.sys("？", 2 + pw / 2, py + 30, 20, "g", "center");
    if (t === cur && V.level === 0 && playing(V)) {
      var qx = 2 + Math.round(V.x / 256 * pw), qy = py + Math.round(Math.max(0, V.y - 0x3D) / 176 * ph);
      g.fillStyle = "#000"; g.fillRect(qx - 1, qy - 1, 9, 9); g.fillStyle = blink() ? "#fff" : DS.COLORS.n; g.fillRect(qx, qy, 7, 7);
    }
    box(1, py - 1, pw + 2, ph + 2, t === cur ? "w" : "c");
    var tx = 128;
    DS.text("チズ " + posName(t), tx, py + 9, "w");
    DS.text(t === cur ? (V.level > 0 ? "メイキュウ ノ イリグチ" : "イマココ") : seen ? "アルイタ" : "マダ", tx + 68, py + 9, t === cur ? "y" : seen ? "n" : "g");
    var line = py + 22, lvHere = null;
    for (var l2 in F.ent) if (F.ent[l2] === t) lvHere = l2;
    if (lvHere) { DS.sys("迷宮 LEVEL-" + lvHere + " の入口", tx, line, 10, "c"); line += 13; }
    if (F.caves[t]) { DS.sys("洞窟：" + CAVE[F.caves[t]][0], tx, line, 10, CAVE[F.caves[t]][1]); line += 13; }
    if (!lvHere && !F.caves[t]) { DS.sys("洞窟に入ると中身をメモします", tx, line, 10, "g"); line += 13; }
    if (F.dead["0:" + t]) { DS.sys("ここでやられた回数 " + F.dead["0:" + t], tx, line, 10, "r"); line += 13; }
    if (msgT > 0 && line < py + 54) DS.sys(msg, tx, line, 10, "y");
    var by = VIEW_B - 26;
    DS.button("mark", tx, by, 58, 24, "シルシ", !!F.marks[t]);
    DS.button("hide", tx + 62, by, 58, 24, store.hide ? "ミセル" : "カクス", false);
    DS.button("here", tx + 124, by, 66, 24, "イマココ", sel === null, sel === null ? "w" : "c");
  }

  // ---- 迷宮マップ ----
  var roomHits = null;
  function drawLevel(V, F) {
    var g = DS.g, n = viewLv !== null ? viewLv : (V.level > 0 ? V.level : (F.lastLv || 1)), L = F.lv[n] || { rooms: {}, links: {}, warps: {}, marks: {} };
    DS.rect(0, TOP, W, VIEW_B - TOP, "#000");
    DS.button("lv-", 2, TOP + 3, 26, 22, "", false); DS.text("<", 11, TOP + 10, "w");
    DS.button("lv+", 94, TOP + 3, 26, 22, "", false); DS.text(">", 103, TOP + 10, "w");
    DS.text("LEVEL-" + n, 33, TOP + 10, V.level === n ? "y" : "w");
    var bit = 1 << (n - 1), hasMap = n === 9 ? V.map9 : V.map & bit, hasComp = n === 9 ? V.compass9 : V.compass & bit, tri = n < 9 && (V.triforce & bit);
    DS.text("チズ", 128, TOP + 12, hasMap ? "y" : DIM); DS.text("コンパス", 152, TOP + 12, hasComp ? "y" : DIM);
    if (n < 9) DS.text("トライフォース", 192, TOP + 12, tri ? "o" : DIM);
    if (F.ent[n] !== undefined) DS.rtext(posName(F.ent[n]), W - 3, TOP + 12, "c");
    var ids = [], k; for (k in L.rooms) ids.push(+k);
    var ax = 4, ay = TOP + 30, aw = W - 8, ah = VIEW_B - 16 - ay;
    roomHits = null;
    if (!ids.length) {
      DS.sys("この迷宮には まだ入っていません", W / 2, ay + 50, 11, "g", "center");
      DS.sys("部屋に入ると 自動で地図になります", W / 2, ay + 68, 10, "g", "center");
    } else {
      var c0 = 15, c1 = 0, r0 = 7, r1 = 0;
      ids.forEach(function (r) { c0 = Math.min(c0, r & 15); c1 = Math.max(c1, r & 15); r0 = Math.min(r0, (r >> 4) & 7); r1 = Math.max(r1, (r >> 4) & 7); });
      var cols = Math.max(4, c1 - c0 + 1), rows = Math.max(3, r1 - r0 + 1);
      var cw = Math.min(46, Math.floor(aw / cols)), ch = Math.min(30, Math.floor(ah / rows));
      cw = Math.min(cw, Math.round(ch * 1.6)); ch = Math.min(ch, Math.round(cw * 0.7));
      var ox = ax + ((aw - cols * cw) >> 1) - c0 * cw, oy = ay + ((ah - rows * ch) >> 1) - r0 * ch;
      var rx = function (r) { return ox + (r & 15) * cw; }, ry = function (r) { return oy + ((r >> 4) & 7) * ch; };
      var gap = cw >= 30 ? 3 : 2, cur = V.level === n && playing(V) ? V.room : -1;
      ids.forEach(function (r) {
        var isCur = r === cur;
        g.fillStyle = isCur ? "#1c74d8" : "#083c8c"; g.fillRect(rx(r) + gap, ry(r) + gap, cw - gap * 2, ch - gap * 2);
        box(rx(r) + gap, ry(r) + gap, cw - gap * 2, ch - gap * 2, isCur ? (blink() ? "w" : "y") : "c");
      });
      for (k in L.links) {                        // 通った出入口
        var p = k.split("-"), a = +p[0], b = +p[1]; g.fillStyle = DS.COLORS.w;
        if (b - a === 1) g.fillRect(rx(b) - gap, ry(a) + (ch >> 1) - 2, gap * 2, 4);
        else g.fillRect(rx(a) + (cw >> 1) - 2, ry(b) - gap, 4, gap * 2);
      }
      for (k in L.warps) {                        // 階段でつながる部屋
        var q = k.split("-"), wa = +q[0], wb = +q[1];
        g.strokeStyle = DS.COLORS.p; g.lineWidth = 1; g.setLineDash([3, 2]); g.beginPath();
        g.moveTo(rx(wa) + cw / 2 + 0.5, ry(wa) + ch / 2 + 0.5); g.lineTo(rx(wb) + cw / 2 + 0.5, ry(wb) + ch / 2 + 0.5); g.stroke(); g.setLineDash([]);
        g.fillStyle = DS.COLORS.p; g.fillRect(rx(wa) + (cw >> 1) - 2, ry(wa) + (ch >> 1) - 2, 5, 5); g.fillRect(rx(wb) + (cw >> 1) - 2, ry(wb) + (ch >> 1) - 2, 5, 5);
      }
      ids.forEach(function (r) {
        var mk = RMARK[L.marks[r] || 0];
        if (mk) DS.text(mk, rx(r) + (cw >> 1) - 4, ry(r) + (ch >> 1) - 4, "y");
        if (F.dead[n + ":" + r]) { g.fillStyle = DS.COLORS.r; g.fillRect(rx(r) + gap + 2, ry(r) + ch - gap - 5, 3, 3); }
        if (r === cur) {
          var lx = rx(r) + gap + Math.round(V.x / 256 * (cw - gap * 2 - 3)), ly = ry(r) + gap + Math.round(Math.max(0, V.y - 0x3D) / 176 * (ch - gap * 2 - 3));
          g.fillStyle = "#000"; g.fillRect(lx - 1, ly - 1, 5, 5); g.fillStyle = blink() ? "#fff" : DS.COLORS.n; g.fillRect(lx, ly, 3, 3);
        }
      });
      roomHits = { ox: ox, oy: oy, cw: cw, ch: ch, n: n };
      DS.hit("rooms", ax, ay, aw, ah);
    }
    var dead = 0; for (k in F.dead) if (k.indexOf(n + ":") === 0) dead += F.dead[k];
    DS.sys("部屋 " + ids.length + "　やられた " + dead + (L.clear ? "　クリア済み" : ""), 4, VIEW_B - 14, 10, "w");
    DS.sys("部屋をタッチ：印 ! K B ?", W - 4, VIEW_B - 14, 10, "g", "right");
  }

  // ---- 道具 ----
  function drawItems(V) {
    var g = DS.g, i;
    DS.rect(0, TOP, W, VIEW_B - TOP, "#000");
    DS.sys("Bボタンの道具（タッチで持ちかえ）", 6, TOP + 3, 10, "y");
    var bsel = pendB >= 0 ? pendB : V.bsel;
    for (i = 0; i < 8; i++) {
      var slot = SLOTS[i][0], x = 6 + (i & 3) * 48, y = TOP + 17 + (i >> 2) * 43, has = owned(V, slot), on = has && bsel === slot;
      DS.frame(x, y, 46, 41, on ? "y" : has ? "w" : "d", on ? "#302800" : "#000");
      if (has) {
        if (slot === 2) { icon(slotIcon(V, 2), x + 1, y + 4, 2); icon("bow", x + 13, y + 4, 2); }
        else icon(slotIcon(V, slot), x + 7, y + 4, 2);
        if (slot === 1) DS.rtext(String(V.bombs), x + 42, y + 29, "w");
        DS.hit("b:" + slot, x, y, 46, 41);
      } else if (slot === 2 && (V.arrow > 0 || V.bow > 0)) {       // 矢か弓の片方だけ：まだ使えない
        g.globalAlpha = 0.45; if (V.arrow > 0) icon(slotIcon(V, 2), x + 1, y + 4, 2); if (V.bow > 0) icon("bow", x + 13, y + 4, 2); g.globalAlpha = 1;
        DS.hit("b:" + slot, x, y, 46, 41);
      } else DS.hit("b:" + slot, x, y, 46, 41);
    }
    // いま持っている B と A
    var rx = 204;
    DS.frame(rx, TOP + 17, 112, 84, "c", "#000820");
    DS.text("B", rx + 24, TOP + 24, "w"); DS.text("A", rx + 78, TOP + 24, "w");
    box(rx + 10, TOP + 35, 36, 44, "b"); box(rx + 64, TOP + 35, 36, 44, "b");
    if (owned(V, bsel)) { if (bsel === 2) { icon(slotIcon(V, 2), rx + 6, TOP + 41, 2); icon("bow", rx + 18, TOP + 41, 2); } else icon(slotIcon(V, bsel), rx + 12, TOP + 41, 2); }
    if (V.sword >= 1 && V.sword <= 3) icon("sword" + V.sword, rx + 66, TOP + 41, 2);
    // そのほかの持ち物
    var py = TOP + 106;
    DS.sys("持ち物", 6, py, 10, "y");
    var pas = [["raft", V.raft], ["book", V.book], [V.ring === 2 ? "ring2" : "ring1", V.ring], ["ladder", V.ladder], ["mkey", V.mkey], ["bracelet", V.bracelet], ["letter", V.letter], [null, V.shield]];
    for (i = 0; i < pas.length; i++) {
      var px = 6 + i * 39;
      DS.rect(px, py + 13, 36, 36, pas[i][1] ? "#000820" : "#000"); box(px, py + 13, 36, 36, pas[i][1] ? "c" : "d");
      if (!pas[i][1]) continue;
      if (pas[i][0]) icon(pas[i][0], px + 2, py + 15, 2);
      else { DS.sys("盾", px + 18, py + 17, 13, "w", "center"); DS.sys("マジック", px + 18, py + 34, 8, "g", "center"); }
    }
    // トライフォース
    var ty = py + 54, cnt = 0;
    DS.sys("トライフォース", 6, ty, 10, "y");
    for (i = 0; i < 8; i++) {
      var hasT = V.triforce >> i & 1, tx = 84 + i * 24; if (hasT) cnt++;
      g.fillStyle = hasT ? DS.COLORS.o : "#303030";
      g.beginPath(); g.moveTo(tx + 10, ty - 1); g.lineTo(tx + 20, ty + 15); g.lineTo(tx, ty + 15); g.closePath(); g.fill();
      DS.text(String(i + 1), tx + 6, ty + 7, hasT ? "k" : "g");
    }
    DS.text(cnt + "/8", W - 30, ty + 6, "w");
    if (msgT > 0) DS.sys(msg, W / 2, ty + 23, 11, "y", "center");
    else DS.sys("持っている道具だけ選べます．サブ画面を開かずに持ちかえられます", W / 2, ty + 24, 9, "g", "center");
  }

  // ---- 記録 ----
  function drawRecord(V, F) {
    var k, n, y = TOP + 4, s = V.slot > 2 ? 0 : V.slot;
    DS.rect(0, TOP, W, VIEW_B - TOP, "#000");
    DS.frame(2, TOP + 1, W - 4, 62, "w");
    DS.sys("記録 " + (s + 1) + (V["quest" + s] ? "（裏）" : "") + "　やられた回数 " + V["deaths" + s], 9, y + 2, 11, "y");
    var rooms = 0, lvs = 0; for (k in F.lv) { n = count(F.lv[k].rooms); rooms += n; if (n) lvs++; }
    DS.sys("歩いた画面 " + count(F.ow) + "/128　　洞窟メモ " + count(F.caves) + "　　印 " + count(F.marks), 9, y + 17, 10, "w");
    DS.sys("迷宮の入口 " + count(F.ent) + "/9　　入った部屋 " + rooms + "（" + lvs + " レベル）", 9, y + 30, 10, "w");
    var worst = null; for (k in F.dead) if (!worst || F.dead[k] > F.dead[worst]) worst = k;
    if (worst) { var p = worst.split(":"); DS.sys("よくやられる所：" + (p[0] === "0" ? "地上 " + posName(+p[1]) : "LEVEL-" + p[0]) + "（" + F.dead[worst] + " 回）", 9, y + 43, 10, "r"); }
    else DS.sys("よくやられる所：まだありません", 9, y + 43, 10, "g");
    // 洞窟メモの一覧
    var list = []; for (k in F.caves) list.push(+k); list.sort(function (a, b) { return a - b; });
    var per = 7, pages = Math.max(1, Math.ceil(list.length / per)); if (page >= pages) page = 0;
    var ly = TOP + 66;
    DS.frame(2, ly, W - 4, VIEW_B - ly - 28, "w");
    DS.sys("洞窟メモ（入った洞窟の中身）" + (pages > 1 ? "　" + (page + 1) + "/" + pages : ""), 9, ly + 5, 10, "y");
    if (!list.length) DS.sys("洞窟に入ると ここに並びます", 9, ly + 22, 10, "g");
    list.slice(page * per, page * per + per).forEach(function (scr, i) {
      var c = CAVE[F.caves[scr]];
      DS.text(posName(scr), 10, ly + 21 + i * 12, "w"); DS.sys(c[0], 46, ly + 19 + i * 12, 10, c[1]);
    });
    var by = VIEW_B - 26;
    if (pages > 1) DS.button("page", 4, by, 60, 24, "ツギ", false);
    DS.button("reset", W - 124, by, 120, 24, confirmReset > 0 ? "ホントニ ケス?" : "キロクヲ ケス", confirmReset > 0, "r");
    if (confirmReset > 0) confirmReset--;
  }

  DS.start({
    assets: { font: "assets/font.png", icons: "assets/icons.png", maps: "assets/map_s.png", map: "assets/map.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ.+ーァィゥェォャュョッ", "アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフヘホマミ", "ムメモヤユヨラリルレロワヲン"],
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
      header(V, F);
      DS.tabs(TABS, tab);
    },
    tap: function (id, x, y) {
      var V = DS.V, F = file(V);
      if (id !== "reset") confirmReset = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "ow") { var s = Math.min(7, Math.floor((y - MY) / CH)) * 16 + Math.min(15, Math.floor(x / CW)); sel = (s === curScreen(V, F)) ? null : s; }
      else if (id === "here") sel = null;
      else if (id === "hide") { store.hide = !store.hide; persist(); }
      else if (id === "mark") { var t = sel === null ? curScreen(V, F) : sel; if (F.marks[t]) delete F.marks[t]; else F.marks[t] = 1; persist(); }
      else if (id === "lv-" || id === "lv+") {
        var n = viewLv !== null ? viewLv : (V.level > 0 ? V.level : (F.lastLv || 1));
        viewLv = (n - 1 + (id === "lv+" ? 1 : 8)) % 9 + 1; if (viewLv === V.level) viewLv = null;
      }
      else if (id === "rooms" && roomHits) {
        var c = Math.floor((x - roomHits.ox) / roomHits.cw), r = Math.floor((y - roomHits.oy) / roomHits.ch), room = r * 16 + c, L = F.lv[roomHits.n];
        if (L && c >= 0 && c < 16 && r >= 0 && r < 8 && L.rooms[room]) { L.marks[room] = ((L.marks[room] || 0) + 1) % RMARK.length; persist(); }
      }
      else if (id.indexOf("b:") === 0) selectB(V, +id.slice(2));
      else if (id === "page") page++;
      else if (id === "reset") {
        if (confirmReset > 0) { var s2 = V.slot > 2 ? 0 : V.slot; delete store.files["s" + s2 + "q" + (V["quest" + s2] ? 1 : 0)]; persist(); confirmReset = 0; sel = null; say("記録を消しました"); }
        else confirmReset = 45;
      }
    }
  });
})();
