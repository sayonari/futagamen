/* グーニーズ（ファミコン版） 2画面目
 *  MAP    … 今いるエリアの全体図（ゲーム自身に描かせて撮った絵）と現在地．タッチで ぜんたい ⇔ ちかく．
 *            行ったページは明るく，まだのページは暗く．やられた場所に赤い印．ヒントを見せているときは隠しアイテム・牢屋の中身も出る
 *  ITEM   … なかま・鍵・爆弾・パチンコ・ダイヤ・体力，隠しアイテム 7 種（タッチで説明）
 *  HINT   … この面の隠しアイテムの出し方（押すボタン）と一覧，牢屋の中身．「ヒントをかくす／見せる」
 *  RECORD … 面ごとの記録（出口を開けた回数，そのときの残りタイムの最高，やられた回数，なかまを助けたか）
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var W = 320, H = 240, TOP = 20, VIEW_B = H - DS.TAB_H, VH = VIEW_B - TOP;
  var D = window.GOONIES_DATA || { areas: {}, icons: [], btn: [[], []] }, T = window.GOONIES_TEXT;
  var TABS = ["MAP", "ITEM", "HINT", "RECORD"], tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 0);
  var save = DS.load("goonies_ds", null) || { hide: true, seen: {}, dead: {}, deaths: {}, clear: {}, best: {}, rescued: {}, total: 0 };
  var reveal = {}, sel = DS.q.get("sel") ? +DS.q.get("sel") : -1, prev = null, resetArm = 0, lastTime = 0, imgs = {}, dirty = false;
  var MAXLIFE = 23;

  function persist() { DS.save("goonies_ds", save); dirty = false; }
  function inGame(V) { return V.mode >= 4 && V.mode <= 6 && !V.demo && V.area >= 1 && V.area <= 9; }
  function area(V) { return D.areas[V.area] || null; }
  function timeOf(V) { return (V.t1 & 15) * 100 + (V.t0 >> 4) * 10 + (V.t0 & 15); }
  function hidden(a) { return save.hide && !reveal[a]; }
  function bits(v) { var n = 0; for (var i = 0; i < 8; i++) if (v >> i & 1) n++; return n; }
  function areaImg(n) {
    var e = imgs[n];
    if (!e) { e = imgs[n] = new Image(); e.src = "assets/map/area" + n + ".png"; }
    return e.complete && e.naturalWidth ? e : null;
  }
  // 自機の，全体図の中での位置（絵の中のドット）．分からなければ null
  function playerPos(V) {
    var A = area(V); if (!A) return null;
    var p = A.pages[V.page]; if (!p) return null;
    return [p[0] + V.scroll + V.px + 8, p[1] + V.py - 48 + 12];
  }
  // 隠しアイテムを出すために押すボタン（1周目と2周目で違う．ステージ5 はパチンコを撃つ）
  function buttonText(V) {
    if (V.area === 7) return "パチンコを持って B（撃つ）";
    var m = (D.btn[V.loop & 1] || [])[V.area] || 0, out = [];
    if (m & 0x08) out.push("上"); if (m & 0x04) out.push("下"); if (m & 0x02) out.push("左"); if (m & 0x01) out.push("右");
    if (m & 0x40) out.push("B（キック）"); if (m & 0x80) out.push("A（ジャンプ）");
    return out.length ? out.join(" ＋ ") : "ボタンなし（通るだけ）";
  }
  function spotFound(V, t) {
    var b = 1 << (t & 7);
    if (t < 8) return !!(V.fdia & b);
    if (t < 16) return !!((V.fbag | V.items) & b);
    return !!(V.fchr & b);
  }
  // 牢屋の中身．$07E8＋番号 に入っている（エリアに入るたびに入れかわる）．
  // ステージ3 のページ $4D の牢屋だけは，開けるときに必ず「なかま」に書きかえられる（PRG $B4E3）
  function cageContent(V, cg) { return cg[1] === 0x4D ? 1 : V["c" + cg[0]]; }
  function cageOpen(V, cg) { return V["o" + cg[0]] === 3 && (cg[1] === 0x4D) === (V.page === 0x4D); }
  function icon(name, x, y, s) {
    var i = D.icons.indexOf(name), im = DS.img.icons; if (i < 0 || !im || !im.naturalWidth) return;
    DS.g.drawImage(im, i * 16, 0, 16, 16, x, y, 16 * (s || 1), 16 * (s || 1));
  }
  function small(name, x, y) {
    var i = D.icons.indexOf(name), im = DS.img.icons; if (i < 0 || !im || !im.naturalWidth) return;
    DS.g.drawImage(im, i * 16 + 4, 4, 8, 8, x, y, 8, 8);
  }
  function box(x, y, w, h, c) { var g = DS.g; g.fillStyle = DS.COLORS[c] || c; g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); }
  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function blink() { return (DS.tick >> 2) & 1; }

  // ---- 記録 ----
  function update(V, first) {
    var now = { g: inGame(V), area: V.area, lives: V.lives, goonies: V.goonies, mode: V.mode, pos: playerPos(V), exit: V.exit, time: timeOf(V) };
    if (now.g) {
      var a = V.area, S = save.seen[a] || (save.seen[a] = {});
      if (V.mode === 5) {
        if (!S[V.page]) { S[V.page] = 1; dirty = true; }
        if (V.scroll > 0 && !S[V.page + 1]) { S[V.page + 1] = 1; dirty = true; }
      }
      if (prev && prev.g && !first) {
        // やられた：残り人数が 1 減った（最後の 1 人は 0 → 255）
        if (V.lives === prev.lives - 1 || (prev.lives === 0 && V.lives === 255)) {
          save.deaths[prev.area] = (save.deaths[prev.area] || 0) + 1; save.total++;
          if (prev.pos) { var L = save.dead[prev.area] || (save.dead[prev.area] = []); L.push([prev.pos[0], prev.pos[1]]); if (L.length > 30) L.shift(); }
          dirty = true;
        }
        // 鍵 3 本で出口を開けた（$0337 が 0 でなくなる）＝この面をクリア．このあと残りタイムは点数に変わって 0 になるので，直前の値を記録する
        if (a === prev.area && !prev.exit && V.exit) {
          save.clear[a] = (save.clear[a] || 0) + 1;
          if (!(save.best[a] >= prev.time)) save.best[a] = prev.time;
          dirty = true;
        }
        if (V.goonies > prev.goonies && a === prev.area) { save.rescued[a] = 1; dirty = true; }
      }
      if (prev && prev.area !== a) { reveal = {}; }
      if (V.mode === 5) lastTime = timeOf(V);
    }
    // ステージ6 を出てエンディングへ（モード 7）
    if (prev && prev.g && prev.area === 9 && V.mode === 7 && prev.mode !== 7) {
      save.clear[9] = (save.clear[9] || 0) + 1; if (!(save.best[9] >= lastTime)) save.best[9] = lastTime; dirty = true;
    }
    prev = now;
    if (dirty) persist();
  }

  // ---- 上端の帯 ----
  function header(V) {
    DS.rect(0, 0, W, TOP, "#000");
    if (!inGame(V)) { DS.text("THE GOONIES", 6, 6, "o"); DS.sys("ゲームが始まると表示されます", 104, 5, 10, "g"); DS.rect(0, TOP - 1, W, 1, "d"); return; }
    DS.text(T.areaE[V.area], 4, 6, "y");
    DS.bar(66, 5, 58, 10, V.life, MAXLIFE, V.life <= 5 ? "r" : "o");
    small("key", 130, 6); DS.text(V.keys + "-3", 140, 6, V.keys >= 3 ? "n" : "w");
    small("goonie", 170, 6); DS.text(String(V.goonies), 180, 6, "w");
    var t = timeOf(V);
    DS.text("T", 200, 6, "g"); DS.text(DS.pad(t, 3), 210, 6, t <= 50 ? "r" : "w");
    DS.text("REST", 246, 6, "g"); DS.text(String(V.lives > 99 ? 0 : V.lives), 282, 6, "w");
    DS.rect(0, TOP - 1, W, 1, "d");
  }

  // ---- MAP ----
  function drawMap(V) {
    var g = DS.g, A = area(V), im = A && areaImg(V.area);
    DS.rect(0, TOP, W, VH, "#000");
    if (!inGame(V) || !A) { DS.sys("ゲームが始まると，面の全体図が出ます", W / 2, 100, 11, "g", "center"); return; }
    if (!im) return;
    var pos = playerPos(V), sc, ox, oy, a = V.area, seen = save.seen[a] || {};
    if (zoom === 0) {                    // ぜんたい：エリア全部が入る縮尺
      sc = Math.min(W / A.w, (VH - 12) / A.h, 1); ox = Math.round((W - A.w * sc) / 2); oy = TOP + Math.round((VH - 12 - A.h * sc) / 2);
    } else {                             // ちかく：等倍で，今いる段を中心に
      sc = 1;
      var cx = pos ? pos[0] : 0, row = pos ? Math.floor(pos[1] / A.ph) : 0;
      ox = -Math.max(0, Math.min(A.w - W, cx - W / 2)); if (A.w < W) ox = (W - A.w) >> 1;
      oy = TOP + ((VH - A.ph) >> 1) - row * A.ph;
    }
    g.save(); g.beginPath(); g.rect(0, TOP, W, VH); g.clip();
    g.imageSmoothingEnabled = sc < 1; g.drawImage(im, 0, 0, A.w, A.h, ox, oy, A.w * sc, A.h * sc); g.imageSmoothingEnabled = false;
    var k, p;
    for (k in A.pages) {                 // まだ行っていないページは暗く
      if (seen[k]) continue; p = A.pages[k];
      g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(ox + p[0] * sc, oy + p[1] * sc, 256 * sc + 0.5, A.ph * sc + 0.5);
    }
    if (A.back && A.front && zoom === 0) {   // 表と裏の境
      var by = Math.round(oy + A.front * A.ph * sc);
      g.fillStyle = DS.COLORS.p; for (var bx = 0; bx < W; bx += 6) g.fillRect(bx, by, 3, 1);
      DS.sys("↑表　↓裏（ドアで行き来）", 3, by - 12, 9, "p");
    }
    A.exits.forEach(function (e) {       // 出口（鍵 3 本で開く）
      var x = Math.round(ox + (e[1] + 8) * sc), y = Math.round(oy + (e[2] + 8) * sc);
      g.fillStyle = "#000"; g.fillRect(x - 4, y - 4, 9, 9); g.fillStyle = DS.COLORS.n; g.fillRect(x - 3, y - 3, 7, 7); g.fillStyle = "#000"; g.fillRect(x - 1, y - 1, 3, 4);
    });
    if (!hidden(a)) {
      A.spots.forEach(function (s) {     // 隠しアイテムの出る場所
        if (spotFound(V, s[0])) return;
        var x = Math.round(ox + (s[2] + 8) * sc), y = Math.round(oy + (s[3] + 8) * sc), c = s[0] < 8 ? "c" : s[0] < 16 ? "y" : "p";
        if (sc === 1 && s[0] >= 8 && s[0] < 15) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(x - 9, y - 9, 18, 18); icon(T.bags[s[0] - 8].id, x - 8, y - 8, 1); box(x - 9, y - 9, 18, 18, "y"); return; }
        var r = s[0] < 8 ? 2 : 3;
        g.fillStyle = "#000"; g.fillRect(x - r - 1, y - r - 1, r * 2 + 3, r * 2 + 3); g.fillStyle = DS.COLORS[c]; g.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
        if (s[0] >= 8) { g.fillStyle = "#000"; g.fillRect(x - 1, y - 1, 3, 3); }
      });
      A.cages.forEach(function (cg) {    // 牢屋の中身
        var ct = cageContent(V, cg), open = cageOpen(V, cg), x = Math.round(ox + (cg[2] + 8) * sc), y = Math.round(oy + (cg[3] + 12) * sc);
        if (!ct || open) return;
        if (sc === 1 && (ct === 1 || ct === 2)) { g.fillStyle = "rgba(0,0,0,.7)"; g.fillRect(x - 6, y - 6, 12, 12); small(ct === 1 ? "goonie" : "key", x - 4, y - 4); box(x - 6, y - 6, 12, 12, ct === 1 ? "o" : "w"); return; }
        g.fillStyle = "#000"; g.fillRect(x - 3, y - 3, 7, 7); g.fillStyle = ct === 1 ? DS.COLORS.o : ct === 2 ? "#fff" : DS.COLORS.g; g.fillRect(x - 2, y - 2, 5, 5);
      });
    }
    (save.dead[a] || []).forEach(function (d) {   // やられた場所
      var x = Math.round(ox + d[0] * sc), y = Math.round(oy + d[1] * sc);
      g.fillStyle = DS.COLORS.r; for (var i = -2; i <= 2; i++) { g.fillRect(x + i, y + i, 1, 1); g.fillRect(x + i, y - i, 1, 1); }
    });
    if (pos) {                           // 現在地
      var mx = Math.round(ox + pos[0] * sc), my = Math.round(oy + pos[1] * sc), s = zoom ? 6 : 3;
      g.fillStyle = "#000"; g.fillRect(mx - s - 1, my - s - 1, s * 2 + 3, s * 2 + 3);
      g.fillStyle = blink() ? DS.COLORS.y : DS.COLORS.r; g.fillRect(mx - s, my - s, s * 2 + 1, s * 2 + 1);
      g.fillStyle = "#000"; g.fillRect(mx - 1, my - 1, 3, 3);
    } else DS.sys("（地図にない場所）", W / 2, TOP + 4, 10, "y", "center");
    g.restore();
    // 下の説明
    var ly = VIEW_B - 12; DS.rect(0, ly - 1, W, 13, "rgba(0,0,0,.75)");
    DS.rect(3, ly + 2, 6, 6, "n"); DS.sys("出口", 11, ly, 9, "w");
    DS.rect(38, ly + 4, 5, 1, "r"); DS.rect(40, ly + 2, 1, 5, "r"); DS.sys("やられた", 46, ly, 9, "w");
    if (!hidden(a)) { DS.rect(90, ly + 3, 5, 5, "c"); DS.sys("ダイヤ", 97, ly, 9, "w"); DS.rect(128, ly + 2, 6, 6, "y"); DS.sys("道具", 136, ly, 9, "w"); DS.rect(160, ly + 2, 6, 6, "o"); DS.sys("なかま", 168, ly, 9, "w"); DS.rect(200, ly + 2, 6, 6, "w"); DS.sys("鍵", 208, ly, 9, "w"); }
    else DS.sys("ヒントは かくしてあります（HINT で切りかえ）", 90, ly, 9, "g");
    DS.frame(W - 62, TOP + 2, 60, 16, "w"); DS.sys(zoom ? "ちかく" : "ぜんたい", W - 32, TOP + 4, 10, "y", "center");
    DS.hit("zoom", 0, TOP, W, VH);
  }

  // ---- ITEM ----
  function slots(name, n, max, x, y, step) {
    for (var i = 0; i < max; i++) {
      DS.rect(x + i * step, y, step - 2, step - 2, i < n ? "#202838" : "#0c0c0c");
      if (i < n) small(name, x + i * step + ((step - 10) >> 1), y + ((step - 10) >> 1));
    }
  }
  function drawItem(V) {
    DS.rect(0, TOP, W, VH, "#000");
    var y = TOP + 4, x2 = 166;
    DS.sys("なかま", 6, y, 10, "y"); slots("goonie", Math.min(V.goonies, 7), 7, 46, y - 1, 14); DS.text(String(V.goonies), 150, y + 2, "w");
    DS.sys("鍵", x2 + 6, y, 10, "y"); slots("key", Math.min(V.keys, 3), 3, x2 + 26, y - 1, 14); DS.text(V.keys + "-3", x2 + 76, y + 2, V.keys >= 3 ? "n" : "w");
    y += 18;
    DS.sys("ダイヤ", 6, y, 10, "y"); slots("diamond", V.dia & 7, 8, 46, y - 1, 12); DS.sys("8個で体力全回復", 146, y, 9, "g");
    DS.sys("通算 " + V.dia, 262, y, 9, "g");
    y += 18;
    DS.sys("体力", 6, y, 10, "y"); DS.bar(46, y, 100, 11, V.life, MAXLIFE, V.life <= 5 ? "r" : "o"); DS.text(DS.pad(V.life, 2) + "-" + MAXLIFE, 150, y + 2, "w");
    if (V.inv) DS.sys("無敵中", 204, y, 10, blink() ? "y" : "w");
    y += 18;
    var maxB = V.items & 0x10 ? 2 : 1;
    DS.frame(4, y, 100, 30, "w"); icon("bomb", 10, y + 7, 1); DS.sys("爆弾", 30, y + 4, 10, "y"); DS.text(V.bombs + "-" + maxB, 62, y + 6, V.bombs ? "w" : "g"); DS.sys("下＋B で置く", 30, y + 16, 8, "g");
    DS.frame(108, y, 100, 30, "w"); icon("sling", 114, y + 7, 1); DS.sys("パチンコ", 134, y + 4, 10, "y");
    if (V.sling) DS.sys("あと " + V.sling + " 発", 134, y + 16, 9, "w"); else DS.sys("持っていない", 134, y + 16, 9, "g");
    DS.frame(212, y, 104, 30, "w"); DS.sys("かくれキャラ", 218, y + 4, 10, "y"); DS.sys("見つけた " + bits(V.fchr & 0x7F) + " / 7", 218, y + 16, 9, "w");
    y += 34;
    DS.sys("隠しアイテム（タッチで説明）", 6, y, 10, "y"); y += 13;
    for (var i = 0; i < 7; i++) {
      var own = V.items >> i & 1, x = 6 + i * 44;
      DS.frame(x, y, 42, 38, sel === i ? "y" : own ? "c" : "d", own ? "#001830" : "#000");
      if (own) icon(T.bags[i].id, x + 5, y + 3, 2); else { DS.g.globalAlpha = 0.22; icon(T.bags[i].id, x + 5, y + 3, 2); DS.g.globalAlpha = 1; }
      DS.hit("bag:" + i, x, y, 42, 38);
    }
    y += 41;
    if (sel >= 0 && sel < 7) {
      var b = T.bags[sel], o2 = V.items >> sel & 1;
      DS.sys(b.n, 6, y, 11, "y"); DS.sys(o2 ? "持っている" : "持っていない", 314, y, 10, o2 ? "n" : "g", "right");
      DS.sysWrap(b.e, 6, y + 14, 308, 10, "w", 12);
    } else DS.sys("持っている " + bits(V.items & 0x7F) + " / 7　　このゲームに経験値はありません", 6, y + 4, 10, "g");
  }

  // ---- HINT ----
  function drawHint(V) {
    DS.rect(0, TOP, W, VH, "#000");
    sysButton("hide", 232, TOP + 3, 84, 22, save.hide ? "ヒントを見せる" : "ヒントをかくす", save.hide);
    var a = V.area, A = area(V), y = TOP + 6;
    if (!inGame(V) || !A) { DS.sysWrap("隠しアイテムの出し方と場所，牢屋の中身は，面に入ると自動で切りかわります．右上のボタンでかくせます．", 8, TOP + 34, 300, 11, "w", 16); return; }
    DS.sys(T.areaJ[a], 6, y, 12, "y"); y += 22;
    if (hidden(a)) {
      DS.frame(20, y + 10, 280, 62, "g");
      DS.sys("ヒントは かくしてあります", 160, y + 20, 13, "w", "center");
      sysButton("reveal", 90, y + 42, 140, 22, "この面だけ見る");
      return;
    }
    DS.sys("隠しアイテムの出し方" + (V.loop & 1 ? "（偶数周）" : ""), 6, y, 10, "c"); y += 13;
    DS.sys(buttonText(V), 12, y, 12, "w"); y += 16;
    DS.sys("印（MAP タブ）の場所に体を重ねて，このボタンを押したままにする", 12, y, 9, "g"); y += 15;
    var nd = 0, fd = 0, bags = [], chars = [];
    A.spots.forEach(function (s) {
      if (s[0] < 8) { nd++; if (spotFound(V, s[0])) fd++; }
      else if (s[0] < 15) bags.push(s); else if (s[0] < 0x17) chars.push(s);
    });
    DS.sys("ダイヤ", 6, y, 10, "c");
    for (var i = 0; i < nd; i++) { DS.rect(50 + i * 12, y, 10, 10, i < fd ? "#202838" : "#0c0c0c"); if (i < fd) small("diamond", 51 + i * 12, y + 1); }
    DS.sys(fd + " / " + nd + " 個 出した", 50 + nd * 12 + 6, y, 10, "w"); y += 15;
    DS.sys("道具", 6, y, 10, "c");
    if (!bags.length) DS.sys("この面には ありません", 50, y, 10, "g");
    bags.forEach(function (s, j) {
      var b = T.bags[s[0] - 8], own = V.items >> (s[0] - 8) & 1;
      icon(b.id, 48 + j * 134, y - 3, 1); DS.sys(b.n, 66 + j * 134, y, 10, own ? "g" : "y"); if (own) DS.sys("済", 66 + j * 134 + DS.sysW(b.n, 10) + 3, y, 9, "n");
    });
    y += 15;
    DS.sys("キャラ", 6, y, 10, "c");
    if (!chars.length) DS.sys("この面には いません", 50, y, 10, "g");
    chars.forEach(function (s, j) { var f = spotFound(V, s[0]); DS.sys(T.chars[s[0] - 16] + "（5000点）", 50 + j * 130, y, 10, f ? "g" : "p"); if (f) DS.sys("済", 50 + j * 130 + DS.sysW(T.chars[s[0] - 16] + "（5000点）", 10) + 3, y, 9, "n"); });
    y += 17;
    DS.sys("牢屋の中身（この面に入るたびに入れかわる）", 6, y, 10, "c"); y += 14;
    var n = { 1: 0, 2: 0, 3: 0, 4: 0 }, left = { 1: 0, 2: 0, 3: 0, 4: 0 };
    A.cages.forEach(function (cg) { var ct = cageContent(V, cg); if (ct > 4) ct = 4; if (!n.hasOwnProperty(ct)) return; n[ct]++; if (!cageOpen(V, cg)) left[ct]++; });
    if (!A.cages.length) { DS.sys("この面に牢屋はありません", 12, y, 10, "g"); return; }
    var xs = 12;
    [[1, "なかま", "o"], [2, V.area === 9 ? "宝" : "鍵", "w"], [3, "パチンコか薬", "g"], [4, "薬", "g"]].forEach(function (e) {
      if (!n[e[0]]) return;
      DS.rect(xs, y + 2, 6, 6, e[2]); var s2 = e[1] + " " + left[e[0]] + "/" + n[e[0]]; DS.sys(s2, xs + 9, y, 10, left[e[0]] ? "w" : "g"); xs += DS.sysW(s2, 10) + 20;
    });
    y += 13;
    DS.sys("数字は「まだ開けていない数 / 全部の数」．場所は MAP タブの印", 12, y, 9, "g");
  }

  // ---- RECORD ----
  function drawRecord(V) {
    DS.rect(0, TOP, W, VH, "#000");
    var y = TOP + 3;
    DS.sys("面", 8, y, 9, "g"); DS.sys("クリア", 150, y, 9, "g", "right"); DS.sys("残りタイム最高", 218, y, 9, "g", "right"); DS.sys("やられた", 262, y, 9, "g", "right"); DS.sys("なかま", 312, y, 9, "g", "right");
    y += 12;
    for (var a = 1; a <= 9; a++) {
      var cur = inGame(V) && V.area === a, c = save.clear[a] || 0, d = save.deaths[a] || 0, yy = y + (a - 1) * 15;
      if (cur) DS.rect(2, yy - 1, W - 4, 14, "#202020");
      DS.sys(T.areaJ[a], 8, yy, 10, cur ? "y" : "w");
      DS.sys(c ? c + " 回" : "-", 150, yy, 10, c ? "n" : "d", "right");
      DS.sys(a in save.best ? String(save.best[a]) : "-", 218, yy, 10, a in save.best ? "w" : "d", "right");
      DS.sys(d ? String(d) : "-", 262, yy, 10, d ? "r" : "d", "right");
      var hasG = (D.areas[a] && [1, 2, 4, 5, 7, 9].indexOf(a) >= 0);
      DS.sys(hasG ? (save.rescued[a] ? "助けた" : "まだ") : "", 312, yy, 10, save.rescued[a] ? "o" : "d", "right");
    }
    y += 9 * 15 + 4;
    var pages = 0, all = 0, k, k2; for (k in save.seen) for (k2 in save.seen[k]) pages++;
    for (k in D.areas) for (k2 in D.areas[k].pages) all++;
    DS.sys("やられた回数 合計 " + save.total + "　　行ったページ " + pages + " / " + all, 8, y, 10, "w");
    sysButton("reset", 226, y + 14, 90, 22, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
    if (inGame(V)) DS.sys("周回 " + (V.round + 1) + " 周目　点数 " + score(V), 8, y + 18, 10, "g");
  }
  function score(V) {
    var s = "", d = [V.s2 >> 4, V.s2 & 15, V.s1 >> 4, V.s1 & 15, V.s0 >> 4, V.s0 & 15];
    d.forEach(function (x) { if (s || x) s += x; });
    return s || "0";
  }

  var DEF = { mode: 0, demo: 0, area: 1, page: 0x6A, scroll: 0, px: 0x40, py: 0x5E, life: 23, lives: 2, t0: 0x80, t1: 1, s0: 0, s1: 0, s2: 0, keys: 0, bombs: 0, sling: 0,
              goonies: 0, dia: 0, items: 0, fdia: 0, fbag: 0, fchr: 0, loop: 0, round: 0, inv: 0, exit: 0 };
  DS.start({
    assets: { font: "assets/font.png", icons: "assets/icons.png" },
    font: { rows: ["0123456789", "\u0000ABCDEFGHIJKLMNO", "PQRSTUVWXYZ-"], daku: "none" },
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (var i = 0; i < 8; i++) { if (!(("c" + i) in V)) V["c" + i] = 0; if (!(("o" + i) in V)) V["o" + i] = 0; }
      if (DS.q.get("hide")) save.hide = DS.q.get("hide") === "1";
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      [drawMap, drawItem, drawHint, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id !== "reset") resetArm = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "zoom") zoom = zoom ? 0 : 1;
      else if (id === "hide") { save.hide = !save.hide; reveal = {}; persist(); }
      else if (id === "reveal") reveal[DS.V.area] = true;
      else if (id.indexOf("bag:") === 0) { var i = +id.slice(4); sel = sel === i ? -1 : i; }
      else if (id === "reset") {
        if (resetArm > 0) { save.seen = {}; save.dead = {}; save.deaths = {}; save.clear = {}; save.best = {}; save.rescued = {}; save.total = 0; resetArm = 0; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
