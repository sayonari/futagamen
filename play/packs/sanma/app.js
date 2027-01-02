/* さんまの名探偵 2画面目 ―― 捜査手帳
 *  証言 … 上画面で読んだ会話を自動で書きとめる．場面の写真つき．ふせんを貼った証言は，手帳のふちからすぐ開ける（DS.ext のとき）
 *  場所 … 会話が読めない環境での1枚め．今いる所と，入ったことのある場所
 *  人物 … 話した人．さわると判子（あやしい → シロ → もう一度）
 *  証拠 … 持ち物 16 種（手に入れた順）と，どこで手に入れたか
 *  地図 … いまいる所と，入った場所のピンと名前．足あとは出さない（DS.ext のときは本物の地図の写真の上に）
 *  記録 … ミニゲームと，手帳を白紙に戻す
 * メモリへの書き込みはしない（読むだけ）．番地の意味と，できていないことは NOTES.md． */
(function () {
  "use strict";
  var W = 320, TOP = 24, VB = 214;
  var D = window.SANMA_DATA || { names: [], gridA: [], gridB: [] };
  var INK = "#3a2a1c", RED = "#c02c20", BLUE = "#2c5890", view = 0, follow = true, hint = 0, pg = 0, tab = +(DS.q.get("tab") || 0);
  // 場所番号（$1D）→ 呼び名．その場所に入ったとき最初に出る文から付けた．文の無い場所は番号で出す
  var SCENES = { 1: "さんまの じむしょ", 2: "たかゆきの へや", 3: "たかゆきの へや（2）", 4: "あやこさんの へや", 5: "きんこしつ", 6: "きんこしつ（2）",
                 7: "べっそうの ひみつの へや", 8: "せんりがおか", 10: "どうとんぼり", 11: "しんじゅく", 12: "ありまおんせん", 13: "すみのえ ボートレースじょう",
                 14: "スタジオカメダ", 15: "たこいち", 16: "かげつの がくや", 17: "いざかや みどり", 18: "まいあさテレビ", 19: "ぶんちんはんの へや",
                 20: "きょじんの いえのまえ", 21: "シローの いえのまえ", 24: "ほうせきしょう", 25: "クラブ ポピー", 33: "おはか（こうすけ）", 34: "げーむせんたー キャロット" };
  // 持ち物：$0409（上の 8 つ），$040A（下の 8 つ）のビット．ゲームの「もちもの」に出る名前（1 ビットずつ立てて画面で読んだ）
  var ITEMS = ["ディスク", "ペンダント", "たこやき", "ふなけん", "ねたほん", "りょうしゅうしょ", "レンズ", "しゃしん",
               "かきおき", "きょうはくじょう", "けいやくしょ", "ダイヤ", "ライター", "くさり", "かぎ", "せいめい"];
  var VILLA = { 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 35: 1 };          // この場所番号のとき，地図は別荘の中の升目（gridB）になる
  var SKIP = { "さんま": 1, "テレホン": 1, "マイコン": 1 };      // 人物として数えない話し手
  var MARKS = [["", "g"], ["あやしい", "r"], ["シロ", "n"], ["もう一度", "y"]];
  var EMPTY = function () { return { v: 2, scenes: {}, ns: 0, people: {}, np: 0, marks: {}, doors: {}, items: [], mini: { n: 0, best: 0, last: 0 } }; };
  var save = DS.load("sanma_ds", null);
  if (!save || save.v !== 2) save = EMPTY();          // 旧版（場面番号を別の番地で数えていた）の記録は使えないので作り直す
  delete save.trail; delete save.trailB;      // 前の版の足あとは捨てる
  var lastInv = -1;
  var prev = null, resetArm = 0, dirty = false, miniStart = 0, lastMap = null, lastSt = 0;

  function persist() { DS.save("sanma_ds", save); dirty = false; }
  function blink() { return (DS.tick >> 2) & 1; }
  function count(o) { var n = 0; for (var k in o) n++; return n; }
  // 0＝タイトルなど，1＝地図の上，2＝場面，4＝ミニゲーム
  // $FB（今のプログラムのバンク）：1＝地図，4＝場面，8＝こうすけの試練のミニゲーム，0＝タイトル．それ以外のバンクも「ミニゲームなど」として数える
  function state(V) {
    if (V.bank === 1) return 1;
    if (V.bank === 4) return V.place ? 2 : 0;
    if (V.bank === 0) return 0;
    return 4;
  }
  function sceneName(n) { return SCENES[n] || "名も知らぬ場所"; }
  function whoName(n) { return D.names[n] || ""; }
  function inv(V) { return V.inv1 | V.inv2 << 8; }
  function has(V, i) { return (inv(V) >> i & 1) === 1; }
  function villa(V) { return !!VILLA[V.place]; }

  function update(V, first) {
    if (EXT.update(V, first)) { if (follow) view = 0; DK.kick("note"); DS.buzz(12); }
    var st = state(V), now = { st: st, scene: V.place, who: V.who };
    V.scene = V.place;
    if (st === 2) {
      if (!prev || prev.st !== 2 || prev.scene !== V.scene) {            // 場面に入った
        var s = save.scenes[V.scene] || (save.scenes[V.scene] = { n: ++save.ns, c: 0 });
        s.c++; dirty = true;
        if (lastSt === 1 && lastMap) save.doors[V.scene] = [lastMap[0], lastMap[1]];
      }
      var nm = whoName(V.who);
      if (nm && !SKIP[nm] && !save.people[nm]) { save.people[nm] = { n: ++save.np, s: V.scene }; dirty = true; }
    }
    if (st === 1) {
      lastMap = [V.sx, V.sy];
    }
    if (st) {                                      // 持ち物：ビットが新しく立ったら，順番と場所を記録する
      var b = inv(V);
      if (b !== lastInv) {
        for (var i = 0; i < 16; i++) if (b >> i & 1) {
          var found = false; save.items.forEach(function (e) { if (e[0] === i) found = true; });
          if (!found) { save.items.push([i, lastInv < 0 ? 0 : V.place]); dirty = true; }       // 途中から起動したときにもう持っていた物は場所を空欄（0）にする
        }
        lastInv = b;
      }
    }
    if (st === 4 && (!prev || prev.st !== 4)) { miniStart = Date.now(); if (prev) { save.mini.n++; dirty = true; } }
    if (st && st !== 4 && prev && prev.st === 4 && miniStart) {
      var t = Math.round((Date.now() - miniStart) / 100) / 10; save.mini.last = t; if (t > save.mini.best) save.mini.best = t; miniStart = 0; dirty = true;
    }
    if (st) { lastSt = st; prev = now; }           // 切り替えの途中（0）は前の状態のままにする
    if (dirty) persist();
  }

  // ---- 紙と机 ----
  DK.skin({ colors: { w: INK, y: RED, g: "#8a765c", c: BLUE, r: RED, n: "#2c7c48", o: "#b0601c", d: "#c8b48c" } });
  function desk() {
    DK.put("desk", 0, 0, 320, 240, function (g, w, h) {
      DK.paint.wood(g, w, h, { c: ["#4a3020", "#412a1b", "#503524"], n: 6, line: "#22120a" });
      g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 12; g.shadowOffsetY = 6; g.fillStyle = "#1c2c48"; DK.rr(g, 3, 2, 314, 213, 6); g.fill(); g.restore();
      g.fillStyle = "#e8dcc0"; DK.rr(g, 8, 6, 306, 206, 3); g.fill(); g.fillStyle = "#f8f2e0"; DK.rr(g, 7, 4, 306, 206, 3); g.fill();
      g.strokeStyle = "#b8d0e0"; g.lineWidth = 0.5; for (var y = 40; y < 208; y += 16) { g.beginPath(); g.moveTo(8, y); g.lineTo(312, y); g.stroke(); }
      g.strokeStyle = "#e8a0a0"; g.beginPath(); g.moveTo(8, 23); g.lineTo(312, 23); g.stroke();
      var R = DK.rnd(4); g.globalAlpha = 0.12; g.strokeStyle = "#7a4a18"; g.lineWidth = 3; g.beginPath(); g.arc(282, 176, 19, 0.4, 5.9); g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(283, 177, 16, 0, 6.3); g.stroke(); g.globalAlpha = 1;      // コーヒーの輪じみ
      for (var x = 18; x < 310; x += 13) { g.fillStyle = "#1c2c48"; g.beginPath(); g.arc(x, 8.5, 1.9, 0, 6.3); g.fill(); g.strokeStyle = "#a8b0b8"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, 8.5); g.quadraticCurveTo(x + 2.5, 1, x, -1); g.stroke(); }
    });
  }
  function header(V, t) { DK.bold(t, 14, 11, 11, RED); var st = state(V); DS.sys(!st ? "さあ 捜査を はじめよう" : st === 2 ? "いま " + sceneName(V.place) : st === 1 ? "いま 移動中" : "いま 勝負の まっさいちゅう", 306, 12, 9, BLUE, "right"); }
  // 写真（白いふち・セロテープつき）
  function snapshot(key, x, y, w, rot, cap) {
    var g = DS.g, im = EXT.photo(key), h = w * 8 / 9, z = cap ? 12 : 0; g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot || 0);
    g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 7; g.shadowOffsetY = 4; g.fillStyle = "#fffef8"; g.fillRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8 + z); g.shadowColor = "transparent"; g.fillStyle = "#30343c"; g.fillRect(-w / 2, -h / 2, w, h);
    if (im && im.width) { g.imageSmoothingEnabled = w < 100; g.drawImage(im, -w / 2, -h / 2, w, h); } else { g.globalAlpha = 0.5; DK.artc("lens", 0, 0, w > 60 ? 1.33 : 0.67); g.globalAlpha = 1; }
    if (cap) DK.fitx(cap, 0, h / 2 + 2, 9, INK, "center", w, false); g.fillStyle = "rgba(240,225,150,.75)"; g.fillRect(-13, -h / 2 - 8, 26, 8); g.restore();
  }
  // 会話の文を，ゲームの字で折り返して書く
  function quote(t, x, y, n, c, max) { var words = t.replace(/\n/g, " ").split(/ +/), l = "", r = 0; words.concat([null]).forEach(function (w) { if (w === null || (l + (l ? " " : "") + w).length > n) { if (l && r < max) DS.text(l, x, y + r * 16, c); r++; l = w || ""; while (l.length > n) { if (r < max) DS.text(l.slice(0, n), x, y + r * 16, c); r++; l = l.slice(n); } } else l += (l ? " " : "") + w; }); return r; }
  function raw(f) { var l = DS.lang; DS.lang = "ja"; try { return f(); } finally { DS.lang = l; } }      // 証言は原文のまま（ゲームの中の文なので訳さない）

  // ---- 証言 ----
  var FU = ["#ffe066", "#ff9ab0", "#90d8a8", "#90c8f0"];
  var HINT = { 1: ["「いどう」で 地図に 出てみよう", "まだ 行っていない所は どこかな？"], 33: ["相手の話は さいごまで 聞こう", "落ちてくる物の話は ふせんを 貼っておくと 安心"], 0: ["いまの話と 証拠を くらべてみよう", "ほかの人の 言うことと 食いちがっていないかな？"] };
  function drawTalk(V) {
    desk(); header(V, "証言"); var L = EXT.s.notes, g = DS.g; view = Math.max(0, Math.min(view, L.length - 1)); var n = L[view];
    if (!n) { snapshot("none", 18, 40, 108, -0.05); DK.artb("sanma", 238, 154, 1.33); DK.bold("人の話は ぜんぶ 書きとめまっせ", 222, 162, 12, INK, "center"); DS.sys("会話が 始まると ここに 残ります", 222, 180, 10, "g", "center"); return; }
    snapshot("p" + n.place, 16, 36, 112, -0.035, sceneName(n.place));
    var nm = whoName(n.who); DK.tag(nm ? nm : "だれかの話", 142, 29, { z: 11, r: 1, bg: BLUE }); DS.sys((L.length - view) + " / " + L.length, 306, 32, 10, "g", "right");
    var tt = DK.t("note", 16); raw(function () { quote(n.text, 142, 60, 20, INK, 5); }); if (tt >= 0) DK.glint(300, 52, 10 * (1 - tt), "#f0a020");
    // ふせん：貼った証言は，手帳の右のふちに見出しが出る
    if (n.f) DK.fusen(282, 38, 24, 14, FU[n.f - 1], "", 8, 0.06);
    var k = 0; L.forEach(function (e, i) { if (e.f && k < 6) { var y = 34 + k * 17; k++; DK.fusen(i === view ? 306 : 309, y, 13, 14, FU[e.f - 1], "", 8, 0); DS.hit("go:" + i, 298, y - 1, 22, 17); } });
    DK.btn("older", 14, 156, 34, 24, "◀", false, { c: "#8a6a44", c2: "#6a4c2c" }); DK.btn("newer", 98, 156, 34, 24, "▶", false, { c: "#8a6a44", c2: "#6a4c2c" }); DK.btn("follow", 52, 156, 42, 24, "最新", follow && view === 0, { c: "#8a6a44", c2: "#6a4c2c" });
    DK.btn("fusen", 142, 156, 76, 24, n.f ? "ふせんの色" : "ふせんを貼る", !!n.f, { c: "#b08a28", c2: "#8a6814", on: FU[(n.f || 1) - 1], on2: FU[(n.f || 1) - 1] });
    // こまったら
    var h = HINT[V.place] || HINT[0]; DS.hit("hint", 224, 152, 86, 54); DK.fusen(226, hint ? 150 : 156, 82, hint ? 54 : 26, "#ffe98a", hint ? "" : "こまったら…", 11, 0.03); if (hint) DS.sysWrap(h[hint - 1], 231, 155, 73, 9, INK, 12);
    DS.sys("書きとめた話 " + L.length + "　ふせん " + L.filter(function (e) { return e.f; }).length, 16, 190, 10, "g");
  }
  // ---- 場所（会話が読めないとき） ----
  function placeList(V, x, y, w, max, col) {
    var list = []; for (var k in save.scenes) list.push([save.scenes[k].n, +k, save.scenes[k].c]); list.sort(function (a, b) { return a[0] - b[0]; });
    if (!list.length) { DS.sys("まだ どこにも 入っていません", x, y, 10, "g"); return; }
    list.slice(-max).forEach(function (e, i) { var X = x + (i % col) * (w / col), Y = y + (i / col | 0) * 16, cur = state(V) === 2 && e[1] === V.place; if (cur) DK.artc("lens", X + 5, Y + 6, 0.4); DS.sys(sceneName(e[1]), X + 13, Y, 11, cur ? RED : INK); DS.sys(e[2] + " 回", X + w / col - 8, Y + 1, 9, "g", "right"); });
  }
  function drawPlace(V) {
    desk(); header(V, "場所"); var st = state(V), nm = whoName(V.who); DK.artb("sanma", 48, 110, 1.33);
    DK.bold(!st ? "事件が わいを 呼んどる！" : st === 1 ? "つぎは どこへ 行こか" : st === 4 ? "ここは 勝負や！" : sceneName(V.place), 96, 40, 14, INK); if (st && nm) DS.sys("さいごに 話した人　" + nm, 96, 64, 11, BLUE);
    DK.tag("入った場所", 14, 118, { r: 1 }); placeList(V, 14, 138, 294, 8, 2);
  }
  // ---- 人物 ----
  function drawPeople(V) {
    desk(); header(V, "人物"); var list = [], g = DS.g; for (var k in save.people) list.push([save.people[k].n, k, save.people[k].s]); list.sort(function (a, b) { return a[0] - b[0]; });
    if (!list.length) { DK.artb("sanma", 160, 150, 1.67); DK.bold("まだ だれとも 話していません", 160, 160, 12, INK, "center"); return; }
    var per = 9, pages = Math.ceil(list.length / per); if (pg >= pages) pg = 0;
    list.slice(pg * per, pg * per + per).forEach(function (e, i) {
      var x = 13 + (i % 3) * 99, y = 28 + (i / 3 | 0) * 54, m = save.marks[e[1]] || 0; DK.card(x, y, 95, 50, { c: "#fffdf2", c2: "#f0e4c4", line: "#c8b48c", r: 2, key: "p" });
      var im = EXT.photo("p" + e[2]); DS.rect(x + 4, y + 4, 40, 36, "#d8c8a0"); if (im && im.width) { g.imageSmoothingEnabled = true; g.drawImage(im, x + 5, y + 5, 38, 34); g.imageSmoothingEnabled = false; } else DK.artc("face", x + 24, y + 22, 1);
      DK.fitx(sceneName(e[2]), x + 24, y + 41, 7, "g", "center", 42); DS.text(e[1], x + 48, y + 12, INK);
      if (m) DK.stamp(MARKS[m][0] === "シロ" ? "シロ" : MARKS[m][0] === "もう一度" ? "再" : "怪", x + 74, y + 33, 12, ["", RED, "#2c7c48", "#c07818"][m], -0.25, 11); else { g.globalAlpha = 0.4; g.setLineDash([2, 2]); g.strokeStyle = "#8a765c"; g.beginPath(); g.arc(x + 74, y + 33, 11, 0, 6.3); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
      DS.hit("mark:" + e[1], x, y, 95, 50);
    });
    DS.sys("さわると 判子：怪しい → シロ → 再調査", 16, 194, 9, "g"); if (pages > 1) DK.btn("pg", 244, 189, 64, 20, "つぎの人", false, { c: "#8a6a44", c2: "#6a4c2c" });
  }
  // ---- 証拠 ----
  function drawItems(V) {
    desk(); header(V, "証拠"); var st = state(V), n = save.items.length, g = DS.g;
    for (var i = 0; i < 16; i++) {
      var x = 13 + (i % 4) * 74, y = 28 + (i >> 2) * 39, e = save.items[i], now = e && (st ? has(V, e[0]) : true);
      if (!e) { g.strokeStyle = "#c8b48c"; g.setLineDash([3, 2]); g.lineWidth = 0.8; DK.rr(g, x + 2, y + 2, 66, 32, 3); g.stroke(); g.setLineDash([]); DS.sys("？", x + 35, y + 11, 13, "d", "center"); continue; }
      DK.card(x, y, 70, 36, { c: now ? "#dcecf4" : "#d8d2c4", c2: now ? "#b8d4e4" : "#c4bca8", line: "#7898a8", r: 3, key: "e" + now }); DS.rect(x + 2, y + 2, 66, 5, now ? "#d04838" : "#a89c88"); DS.sys("証拠 " + (i + 1), x + 4, y + 1.5, 5, "#fff");
      g.fillStyle = "#fff8"; g.beginPath(); g.moveTo(x + 48, y + 8); g.lineTo(x + 58, y + 8); g.lineTo(x + 44, y + 35); g.lineTo(x + 34, y + 35); g.fill();
      DK.fitx(ITEMS[e[0]], x + 35, y + 10, 11, now ? INK : "#8a765c", "center", 64, now); DK.fitx(now ? (e[1] ? sceneName(e[1]) + " で" : "") : "もう 手もとに ない", x + 35, y + 25, 7, now ? BLUE : RED, "center", 64);
    }
    var ev = EXT.s.events[0]; DS.sys(!n ? "まだ なにも 見つけていません" : ev && DS.ext ? "さいごの動き：" + ITEMS[ev.item] + (ev.got ? " を 手に入れた" : " を 手放した") : "見つけた物 " + n + " / 16", 16, 192, 10, "g");
  }
  // ---- 地図 ----
  var mapPg = 0, mapAt = -1, MXo = 13, MYo = 30, SC = 0.75, CELL = 24;
  function drawMap(V) {
    desk(); header(V, "地図"); var g = DS.g, st = state(V), vb = villa(V), grid = vb ? D.gridB : D.gridA, im = EXT.photo(vb ? "mapB" : "mapA"), L = [];
    g.save(); g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 7; g.shadowOffsetY = 4; g.fillStyle = "#fffef8"; g.fillRect(MXo - 3, MYo - 3, 198, 174); g.restore();
    if (im && im.width) { g.imageSmoothingEnabled = true; g.drawImage(im, MXo, MYo, 192, 168); g.imageSmoothingEnabled = false; } else DK.put("mapbg", MXo, MYo, 192, 168, function (q, w, h) { DK.paint.paper(q, w, h, { c: "#b8d088", c2: "#a0c070", stain: "#6a9040", flat: true }); });
    g.save(); g.beginPath(); g.rect(MXo, MYo, 192, 168); g.clip(); 
    for (var i = 0; i < 56; i++) {
      var n = grid[i]; if (n === undefined || n >= 0x3F || n === 0) continue;
      var cx = MXo + (i % 8) * CELL + 9, cy = MYo + (i >> 3) * CELL, cur = st === 2 && V.place === n, no; if (!save.scenes[n]) continue; no = L.push(n);      // 建物は話が進むと地図に現れるので，まだの場所にピンを立てると先を明かしてしまう（何も無い所に立って見える）
      g.fillStyle = "#0005"; g.beginPath(); g.ellipse(cx, cy + 9, 4, 1.6, 0, 0, 6.3); g.fill(); g.fillStyle = cur && blink() ? "#ffd040" : RED; g.beginPath(); g.arc(cx, cy, 6.5, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(cx - 5, cy + 3); g.lineTo(cx, cy + 10); g.lineTo(cx + 5, cy + 3); g.fill(); DS.sys(String(no), cx, cy - 5, 9, "#fff", "center");
    }
    if (st === 1) DK.sticker(blink() ? "walk" : "walk2", MXo + V.sx * SC + 6, MYo + V.sy * SC + 10, 0.67, { edge: 1.2 }); g.restore();
    var per = 9, np = Math.max(1, Math.ceil(L.length / per)), at = st === 2 ? L.indexOf(V.place) : -1; if (at !== mapAt) { mapAt = at; if (at >= 0) mapPg = at / per | 0; } mapPg %= np;
    DS.sys(vb ? "別荘の中" : "入った場所", 214, 30, 10, RED); L.slice(mapPg * per, mapPg * per + per).forEach(function (n, j) { DK.fitx((mapPg * per + j + 1) + "  " + sceneName(n), 214, 46 + j * 15, 10, st === 2 && V.place === n ? RED : INK, "left", 94); });
    if (!L.length) DS.sysWrap("入った場所に ピンが 立ちます", 214, 48, 92, 10, "g", 14); if (np > 1) DK.btn("mappg", 214, 184, 92, 20, "つづき " + (mapPg + 1) + "/" + np, false, { c: "#8a6a44", c2: "#6a4c2c", z: 10 });
  }
  // ---- 記録 ----
  function drawRecord(V) {
    desk(); header(V, "記録"); DK.artb("sanma", 52, 126, 1.67);
    [["足をはこんだ場所", count(save.scenes) + " か所"], ["話した人", count(save.people) + " 人"], ["見つけた証拠", save.items.length + " / 16"], ["勝負に いどんだ", save.mini.n + " 回"], ["いちばん長い勝負", save.mini.best ? save.mini.best + " 秒" : "-"], ["さいごの勝負", save.mini.last ? save.mini.last + " 秒" : "-"]].forEach(function (r, i) { DS.sys(r[0], 110, 42 + i * 16 - 13, 11, "g"); DK.bold(r[1], 304, 42 + i * 16 - 13, 11, INK, "right"); });
    if (DS.ext) { var L = EXT.s.notes; DS.sys("書きとめた話", 110, 126, 11, "g"); DK.bold(L.length + " 件", 304, 126, 11, INK, "right"); }
    DK.btn("reset", 196, 180, 112, 24, resetArm ? "本当に 消す？" : "手帳を 白紙に戻す", resetArm > 0, { c: "#8a3024", c2: "#6a1c14", on: "#ff8a70", on2: "#e05040" });
  }
  function pages() { return [DS.ext ? ["証言", drawTalk] : ["場所", drawPlace], ["人物", drawPeople], ["証拠", drawItems], ["地図", drawMap], ["記録", drawRecord]]; }

  var DEF = { bank: 0, place: 0, who: 0, sx: 0, sy: 0, inv1: 0, inv2: 0 };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" },
    font: { rows: ["あいうえおかきくけこさしすせそた", "ちつてとなにぬねのはひふへほまみ", "むめもやゆよらりるれろわをん\u0000\u0000", "っゃゅょ\u0000\u0000!?、。\u0000\u0000\u0000ー\u0000\u0000",
                   "アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフヘホマミ", "ムメモヤユヨラリルレロワヲン\u0000\u0000", "ッャュョ"], daku: "above", dakuIdx: 0x7E, handakuIdx: 0x7F, alias: { "！": "!", "？": "?" } },
    init: function (V) { for (var k in DEF) if (!(k in V)) V[k] = DEF[k]; },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      var p = pages(); if (!p[tab]) tab = 0; p[tab][1](V);
      DK.tabs(p.map(function (q) { return q[0]; }), tab, { bg: "#2c1a10", on: "#f8f2e0", on2: "#f0e6cc", off: "#b89a6c", off2: "#94764c", inkOn: RED, inkOff: "#33200f", line: "#22120a", z: 13 });
    },
    tap: function (id) {
      if (id !== "reset") resetArm = 0;
      if (!id) return;
      var L = EXT.s.notes;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); hint = 0; }
      else if (id.indexOf("mark:") === 0) { var v = id.slice(5); save.marks[v] = ((save.marks[v] || 0) + 1) % MARKS.length; persist(); }
      else if (id === "older") { view = Math.min(L.length - 1, view + 1); follow = false; }
      else if (id === "newer") { view = Math.max(0, view - 1); follow = view === 0; }
      else if (id === "follow") { follow = true; view = 0; }
      else if (id.indexOf("go:") === 0) { view = +id.slice(3); follow = false; }
      else if (id === "fusen" && L[view]) { L[view].f = ((L[view].f || 0) + 1) % (FU.length + 1); EXT.keep(); }
      else if (id === "hint") hint = (hint + 1) % 3;
      else if (id === "pg") pg++;
      else if (id === "mappg") mapPg++;
      else if (id === "reset") {
        if (resetArm > 0) { save = EMPTY(); resetArm = 0; prev = null; lastMap = null; lastInv = -1; persist(); EXT.clear(); view = 0; }
        else resetArm = 45;
      }
    }
  });
})();
