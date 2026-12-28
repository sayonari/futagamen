/* サラダの国のトマト姫 2画面目 ―― 旅の絵本
 *  ちず     … 行った所の絵が，つるでつながっていく．「いどう」を開くと，まだ行っていない道も「？」で生える．さわると，そこまでの道順を かきっぱち が教えてくれる
 *  おはなし … 読んだ会話を絵といっしょに写しておく．しおりをはさめる（DS.ext のとき）
 *  もちもの … 持ち物とキンカ／ アルバム … 行った所の絵
 * 場所番号は章ごとに 0 から付け直されるので，「章×256＋場所番号」で区別する．メモリへの書き込みはしない．番地は NOTES.md */
(function () {
  "use strict";
  var VB = 214, INK = "#4a2010", RED = "#b01c10", GRN = "#2c7820", view = 0, follow = true, hint = 0, apg = 0, tab = +(DS.q.get("tab") || 0);
  // 章 0 の場所番号（$0534）→ 名前．ゲームの画面に出た文で確かめたものだけ．ほかは番号で出す
  var NAMES = { 0: "サラダロアの町の手前", 1: "セロリの森", 3: "ホウレン草原のよつかど", 4: "パセリの森", 6: "サラダロアの町の入口", 8: "オニオン湖", 14: "オニオン湖のおどう" };
  var SHORT = { 0: "町の手前", 1: "セロリの森", 3: "よつかど", 4: "パセリの森", 6: "町の入口", 8: "オニオン湖", 14: "湖のおどう" };
  // 「いどう」の向きの語の番号（$0537〜）→ [名前, 線に付ける 1 文字]．確かめたのはこの 4 つ
  var DIRS = { 2: ["すすむ", "進"], 5: ["ひだり", "左"], 9: ["みぎ", "右"], 10: ["もどる", "戻"] };
  // 持ち物の番号（$04EF〜）→ 名前．番号を 1 つずつ入れてゲームの「もちもの」に出た名前を読んだ（NOTES.md）
  var ITEMS = ["キンカ", "おかね", "ほうこうやさい", "マッチ", "かぎ", "ずつうやく", "ワイン", "サラダざけ", "うきわ", "ひだりのちず", "オニオンメダル", "もんしょう",
               "インゲンボム", "みぎのちず", "へんそう", "あおむし", "つうこうしょう"];
  var MARKS = [["", "g"], ["気になる", "y"], ["あとで", "c"], ["行き止まり", "r"], ["もう見た", "n"]];
  var EMPTY = function () { return { v: 2, seen: {}, ns: 0, edges: {}, exits: {}, marks: {} }; };
  var save = DS.load("tomato_ds", null);
  if (!save || save.v !== 2) save = EMPTY();          // 旧版（章を区別していなかった）の記録は作り直す
  var sel = DS.q.get("sel") ? +DS.q.get("sel") : -1, cur = -1, resetArm = 0, stable = 0, last = -1, lastMenu = "";

  function persist() { DS.save("tomato_ds", save); }
  function blink() { return (DS.tick >> 2) & 1; }
  function count(o) { var n = 0; for (var k in o) n++; return n; }
  function chapOf(n) { return n >> 8; }
  function name(n) { var c = chapOf(n), l = n & 255; return (c === 0 && NAMES[l]) || "名前の わからない所"; }
  function shortName(n) { var c = chapOf(n), l = n & 255; return (c === 0 && SHORT[l]) || "はじめての道"; }
  function dirName(w) { return DIRS[w] ? DIRS[w][0] : "べつの道"; }
  function dirOf(a, b) { var ex = save.exits[a] || []; for (var i = 0; i < ex.length; i++) if (ex[i][1] === b) return ex[i][0]; return 0; }
  function outs(n) {
    var o = [], k;
    (save.exits[n] || []).forEach(function (e) { if (o.indexOf(e[1]) < 0) o.push(e[1]); });
    for (k in save.edges) { var p = k.split(">"); if (+p[0] === n && o.indexOf(+p[1]) < 0) o.push(+p[1]); }
    return o;
  }
  function started(V) { return V.loc > 0 || V.chap > 0 || V.icnt > 0; }     // タイトルでは場所 0・持ち物 0 個（始まると キンカ が入って 1 個になる）
  // 「いどう」の一覧：$0536＝項目数，$0537〜＝向きの語，$0543＝項目数，$0544〜＝行き先．ほかの一覧（もちもの 等）も同じ入れ物を使うので，形で見分ける
  function menu(V) {
    var n = V.mcnt, out = [];
    if (n < 1 || n > 6 || V.dcnt !== n) return null;
    for (var i = 0; i < n; i++) { var w = V["mw" + i], d = V["md" + i]; if (!(w > 0 && w < 16) || d > 0x7F) return null; out.push([w, d]); }
    return out;
  }

  // 場所番号は切り替えの途中で一瞬ちがう値になることがあるので，同じ値が 3 回続いたら確定とする
  function update(V, first) {
    var ev = EXT.update(V, first); if (ev) { DK.kick(ev); DS.buzz(12); if (ev === "note" && follow) view = 0; }
    if (!started(V)) { cur = -1; last = -1; stable = 0; return; }
    var loc = V.chap * 256 + V.loc, dirty = false;
    var m = menu(V), ms = m ? JSON.stringify(m) : "";
    if (loc !== last) { last = loc; stable = 0; lastMenu = ms; return; }
    if (++stable < 3) { lastMenu = ms; return; }
    if (loc !== cur) {
      if (!save.seen[loc]) { save.seen[loc] = ++save.ns; dirty = true; }
      if (cur >= 0 && !first) { var k = cur + ">" + loc; save.edges[k] = (save.edges[k] || 0) + 1; dirty = true; }
      cur = loc; lastMenu = ms;                          // 着いた直後の一覧は前の場所のもの（古い）なので，変わるまで使わない
    } else if (ms !== lastMenu) {
      lastMenu = ms;
      if (m) { var c = V.chap * 256; save.exits[loc] = m.map(function (e) { return [e[0], c + e[1]]; }); dirty = true; }
    }
    if (dirty) persist();
  }
  function route(from, to) {
    if (from < 0 || to < 0) return null; if (from === to) return [from];
    var back = {}, q = [from]; back[from] = -1;
    while (q.length) {
      var a = q.shift(), o = outs(a);
      for (var i = 0; i < o.length; i++) {
        var b = o[i]; if (b in back) continue;
        back[b] = a; if (b === to) { var path = [b]; while (back[path[0]] >= 0) path.unshift(back[path[0]]); return path; }
        q.push(b);
      }
    }
    return null;
  }
  function links() {                       // [from, to, 向きの語（0＝不明）, 通ったか]
    var L = {}, k;
    for (k in save.exits) save.exits[k].forEach(function (e) { L[k + ">" + e[1]] = [+k, e[1], e[0], 0]; });
    for (k in save.edges) { var p = k.split(">"); if (L[k]) L[k][3] = 1; else L[k] = [+p[0], +p[1], 0, 1]; }
    var out = []; for (k in L) out.push(L[k]); return out;
  }
  // 図の並べ方：今いる章の場所を，最初に記録した場所からつながりをたどった段数で列に並べる（実際の方角とは関係ない）
  function layout(chap, ls) {
    var ids = [], k, has = {};
    for (k in save.seen) if (chapOf(+k) === chap) ids.push(+k);
    ids.sort(function (a, b) { return save.seen[a] - save.seen[b]; });
    ids.forEach(function (i) { has[i] = 1; });
    ls.forEach(function (l) { [l[0], l[1]].forEach(function (n) { if (chapOf(n) === chap && !has[n]) { has[n] = 1; ids.push(n); } }); });
    var adj = {}; ids.forEach(function (i) { adj[i] = []; });
    ls.forEach(function (l) { if (adj[l[0]] && adj[l[1]]) { adj[l[0]].push(l[1]); adj[l[1]].push(l[0]); } });
    var depth = {}, cols = [];
    ids.forEach(function (root) {
      if (root in depth) return;
      depth[root] = 0; var q = [root];
      while (q.length) { var a = q.shift(); (cols[depth[a]] = cols[depth[a]] || []).push(a); adj[a].forEach(function (b) { if (!(b in depth)) { depth[b] = depth[a] + 1; q.push(b); } }); }
    });
    var pos = {}, nc = cols.length, cw = Math.min(82, Math.floor(302 / Math.max(nc, 1)));
    cols.forEach(function (col, c) {
      var rh = Math.min(66, Math.floor(134 / col.length)), h = Math.min(rh - 13, (cw - 16) * 7 / 8, 46), w = h * 8 / 7;
      col.forEach(function (id, r) { pos[id] = [160 - nc * cw / 2 + c * cw + (cw - w) / 2, 10 + r * rh + (134 - col.length * rh) / 2, w, h]; });
    });
    return pos;
  }
  // ---- 絵本 ----
  DK.skin({ colors: { w: INK, y: RED, g: "#96785c", c: GRN, r: RED, n: GRN, o: "#b85c10", d: "#d8c4a0" } });
  function book() {
    DK.put("book", 0, 0, 320, 240, function (g, w, h) {
      DK.paint.cloth(g, w, h, { c: "#fff6e8", c2: "#58a838", z: 10, a: 0.4 }); g.save(); g.shadowColor = "rgba(30,20,0,.55)"; g.shadowBlur = 12; g.shadowOffsetY = 5; g.fillStyle = "#7c1408"; DK.rr(g, 3, 2, 314, 213, 7); g.fill(); g.restore();
      g.fillStyle = "#ffe0d0"; g.globalAlpha = 0.8; for (var i = 0; i < 52; i++) { g.fillRect(6 + i * 6, 3.4, 3, 1); } g.globalAlpha = 1;
      g.save(); DK.rr(g, 7, 6, 306, 207, 4); g.clip(); g.translate(7, 6); DK.paint.paper(g, 306, 207, { c: "#fffaea", c2: "#f6e8c8", stain: "#e0b060", edge: "rgba(150,90,20,.25)", seed: 12 }); g.restore();
    });
  }
  // ゲームの額ぶちふうの赤いふちに入った絵
  function scene(n, x, y, w, h, o) {
    var g = DS.g, im = EXT.photo(String(n)), e = w > 70 ? 4 : 2; o = o || {}; g.save(); g.shadowColor = "rgba(60,20,0,.45)"; g.shadowBlur = 6; g.shadowOffsetY = 3; g.fillStyle = o.edge || "#8c1c10"; DK.rr(g, x - e, y - e, w + e * 2, h + e * 2, e); g.fill(); g.restore(); g.fillStyle = "#ffb8a0"; g.fillRect(x - e + 1, y - e + 0.6, w + e * 2 - 2, 0.7);
    if (im && im.width) { g.imageSmoothingEnabled = true; g.drawImage(im, x, y, w, h); g.imageSmoothingEnabled = false; }
    else { DS.rect(x, y, w, h, o.unseen ? "#d8c8a0" : "#a8d088"); if (o.unseen) DK.bold("？", x + w / 2, y + h / 2 - Math.min(9, h * 0.35), Math.min(18, h * 0.7), "#8c6c3c", "center"); else { g.fillStyle = "#58a038"; g.beginPath(); g.arc(x + w * 0.3, y + h * 0.75, h * 0.3, 0, 6.3); g.arc(x + w * 0.7, y + h * 0.8, h * 0.25, 0, 6.3); g.fill(); g.fillStyle = "#c87848"; g.beginPath(); g.moveTo(x + w * 0.45, y + h * 0.45); g.lineTo(x + w * 0.55, y + h * 0.45); g.lineTo(x + w * 0.72, y + h); g.lineTo(x + w * 0.28, y + h); g.fill(); } }
  }
  function kaki(x, by, s, talk) { DK.artb(talk && (DS.tick >> 2) & 1 ? "kaki2" : "kaki", x, by, s); }
  function speak(t, x, y, w, h, z) { DK.say("", x, y, w, h, x - 6, y + h * 0.6, { line: "#7c1408", bg: "#fffef6" }); return DS.sysWrap(t, x + 8, y + 6, w - 14, z || 10, INK, (z || 10) + 3.5); }
  function vine(g, a, b, on, been) {
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - 7, i; g.lineCap = "round"; g.strokeStyle = on ? "#f0a818" : been ? "#3c8c28" : "#b8a880"; g.lineWidth = on ? 4 : 2.4; if (!been && !on) g.setLineDash([3, 4]); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(mx, my, b[0], b[1]); g.stroke(); g.setLineDash([]);
    if (been || on) for (i = 1; i < 4; i++) { var t = i / 4, x = (1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * mx + t * t * b[0], y = (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * my + t * t * b[1]; g.fillStyle = "#6cbc40"; g.beginPath(); g.ellipse(x, y + (i & 1 ? -3 : 3), 3.4, 1.7, i & 1 ? -0.7 : 0.7, 0, 6.3); g.fill(); }
  }
  function drawMap(V) {
    var g = DS.g, k; book();
    if (!count(save.seen)) { kaki(66, 176, 2.33, true); speak("トマト姫を さがす旅の はじまりです！ 行った所の絵を ここに つなげていきましょう", 118, 70, 180, 62, 12); return; }
    var chap = cur >= 0 ? chapOf(cur) : save.last || 0, ls = links(), pos = layout(chap, ls);
    var focus = sel >= 0 && pos[sel] ? sel : cur, path = (sel >= 0 && cur >= 0 && sel !== cur) ? route(cur, sel) : null, onPath = {};
    if (path) for (k = 0; k + 1 < path.length; k++) onPath[path[k] + ">" + path[k + 1]] = 1;
    function ctr(p) { return [p[0] + p[2] / 2, p[1] + p[3] / 2]; }
    DK.tag((chap + 1) + "章の旅", 12, 11, { z: 10 }); if (cur >= 0) { DK.star(254, 18, 5, "#e8a818"); DK.bold("キンカ " + (V.coins & 15), 306, 12, 11, INK, "right"); }
    ls.forEach(function (l) { var p = pos[l[0]], q = pos[l[1]]; if (p && q) vine(g, ctr(p), ctr(q), onPath[l[0] + ">" + l[1]], l[3]); });
    for (k in pos) {
      var n = +k, p = pos[n], m = save.marks[n] || 0, vis = !!save.seen[n]; scene(n, p[0], p[1], p[2], p[3], { unseen: !vis, edge: n === cur ? (blink() ? "#ffb818" : "#e08010") : n === sel ? "#2c7820" : "" });
      if (p[2] > 20 && vis) DK.fitx(shortName(n), p[0] + p[2] / 2, p[1] + p[3] + 3, 8.5, n === cur ? RED : INK, "center", Math.max(p[2] + 14, 40));
      if (m) DK.fusen(p[0] + p[2] - 5, p[1] - 6, 10, 10, ["", "#ffd840", "#80c8f0", "#ff8878", "#90d070"][m], "", 8, 0.1);
      if (n === cur) kaki(p[0] + p[2] - 1, p[1] + p[3] + 3, 0.4, false); DS.hit("n:" + n, p[0] - 4, p[1] - 4, p[2] + 8, p[3] + 16);
    }
    ls.forEach(function (l) {
      var p = pos[l[0]], q = pos[l[1]]; if (!p || !q || !DIRS[l[2]] || l[0] !== focus) return; var a = ctr(p), b = ctr(q), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy) || 1, t = Math.min(0.45, (Math.abs(dx) > Math.abs(dy) ? p[2] / 2 + 9 : p[3] / 2 + 9) / len), x = a[0] + dx * t, y = a[1] + dy * t - 3;
      g.fillStyle = "#fffef0"; g.strokeStyle = GRN; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 6.5, 0, 6.3); g.fill(); g.stroke(); DK.bold(DIRS[l[2]][1], x, y - 5, 9, GRN, "center");
    });
    // かきっぱちの道案内
    if (focus < 0) { kaki(32, 206, 1, false); speak("場所を さわると 道を おしえますよ", 60, 160, 240, 40, 11); return; }
    var ex = save.exits[focus], mk = save.marks[focus] || 0, txt;
    if (sel >= 0 && sel !== cur && cur >= 0) { txt = path ? "そこへは " : "そこへの道は まだ わかりません"; if (path) { for (k = 0; k + 1 < path.length; k++) { var w = dirOf(path[k], path[k + 1]); txt += (k ? " → " : "") + (w ? dirName(w) : "？"); } txt += " です！"; } }
    else if (ex) txt = "行けるのは " + ex.map(function (e) { return dirName(e[0]) + (save.seen[e[1]] ? "（" + shortName(e[1]) + "）" : "（？）"); }).join("，");
    else txt = save.seen[focus] ? "「いどう」を えらぶと 道が 見つかりますよ" : "まだ 行ったことが ない所ですね";
    kaki(30, 207, 1, true); speak(txt, 56, 160, 180, 48, 10); DK.fitx(save.seen[focus] ? name(focus) : "まだ 見ぬ所", 274, 157, 9.5, focus === cur ? RED : GRN, "center", 74, true);
    DK.btn("mark", 242, 172, 64, 32, MARKS[mk][0] || "ふせんを貼る", mk > 0, { z: 10, c: "#5c9c38", c2: "#3c7420", on: ["", "#ffd840", "#a0d8f8", "#ffa898", "#b0e090"][mk], on2: ["", "#f0b820", "#70b8e8", "#f07868", "#80c060"][mk] });
  }
  // ---- おはなし ----
  function glyphs(bits) { var key = "gl:" + bits; return DK.tex(key, 224 / 3, 48 / 3, function (g) { g.scale(1 / 3, 1 / 3); g.fillStyle = INK; for (var row = 0; row < 48; row++) for (var col = 0; col < 28; col++) { var b = parseInt(bits.slice((row * 28 + col) * 2, (row * 28 + col + 1) * 2), 16); for (var n = 0; n < 8; n++) if (b & (128 >> n)) g.fillRect(col * 8 + n, row, 1, 1); } }); }
  function at(tag) { var p = tag.split(":"); return p[0] * 256 + +p[1]; }
  var HINT = { 8: ["湖の水は「とる」で くめますよ", "水とうが あるなら いまのうち！"], 0: ["まずは「みる」で あたりを 見まわしましょう", "だれかに会ったら「はなす」ですよ"] };
  function drawTalk(V) {
    book(); var g = DS.g, L = EXT.s.notes; view = Math.max(0, Math.min(view, L.length - 1)); var n = L[view];
    if (!n) { kaki(66, 176, 2.33, true); speak("聞いた話は ぜんぶ おぼえておきますよ！", 118, 74, 180, 50, 12); return; }
    var p = at(n.tag); scene(p, 16, 16, 128, 112); DK.fitx(name(p), 234, 14, 13, RED, "center", 150, true); DS.sys((L.length - view) + " / " + L.length + " 話", 234, 33, 10, "g", "center");
    DK.btn("older", 160, 50, 36, 26, "◀", false, { c: "#5c9c38", c2: "#3c7420" }); DK.btn("follow", 200, 50, 66, 26, "いまの話", follow && view === 0, { c: "#5c9c38", c2: "#3c7420" }); DK.btn("newer", 270, 50, 36, 26, "▶", false, { c: "#5c9c38", c2: "#3c7420" });
    DK.btn("pin", 160, 82, 70, 22, n.f ? "しおり ✓" : "しおりを はさむ", !!n.f, { c: "#b83c28", c2: "#8c2014", on: "#ff9080", on2: "#e85848" }); var pins = L.filter(function (e) { return e.f; }).length; if (pins) DK.btn("pinned", 236, 82, 70, 22, "しおりへ " + pins, false, { c: "#b83c28", c2: "#8c2014" });
    if (n.f) { g.fillStyle = "#d82818"; g.beginPath(); g.moveTo(150, 4); g.lineTo(158, 4); g.lineTo(158, 40); g.lineTo(154, 35); g.lineTo(150, 40); g.fill(); }
    var h = HINT[n.tag === "0:8" ? 8 : 0]; kaki(172, 137, 0.6, hint > 0); DS.hit("hint", 158, 106, 150, 32); if (hint) DK.say(h[hint - 1], 188, 110, 120, 22, 183, 124, { z: 9 }); else DK.say("こまったら さわってね", 188, 110, 120, 22, 183, 124, { z: 9 });
    DK.card(11, 140, 298, 68, { c: "#fffdf4", c2: "#fff4d8", line: "#8c1c10", lw: 1.5, r: 5, key: "t" }); g.imageSmoothingEnabled = false; g.drawImage(glyphs(n.bits), 0, 0, 224, 48, 16, 144, 224 * 1.3, 48 * 1.3); var t = DK.t("note", 16); if (t >= 0) DK.glint(300, 146, 12 * (1 - t), "#f0a818");
  }
  // ---- もちもの ----
  function itemName(n) { return (DS.ext && n === 37 ? "みず" : ITEMS[n]) || "なぞの品"; }
  function drawItems(V) {
    book(); var g = DS.g, n = cur < 0 ? 0 : Math.min(V.icnt, 12), i; DK.tag("かごの中", 12, 11, { z: 11 }); DS.sys(n + " 個", 306, 13, 11, INK, "right");
    DK.put("kago", 12, 30, 296, 146, function (q, w, h) { q.fillStyle = "#b87830"; DK.rr(q, 0, 10, w, h - 10, 14); q.fill(); q.strokeStyle = "#7c4c14"; q.lineWidth = 1.6; for (var y = 14; y < h; y += 9) for (var x = (y / 9 | 0) & 1 ? 0 : 8; x < w; x += 16) { q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + 4, y - 4, x + 8, y); q.quadraticCurveTo(x + 12, y + 4, x + 16, y); q.stroke(); } q.fillStyle = "#d89848"; DK.rr(q, -0, 4, w, 10, 5); q.fill(); q.globalCompositeOperation = "destination-in"; DK.rr(q, 0, 4, w, h - 4, 12); q.fill(); });
    for (i = 0; i < 12; i++) {
      var x = 24 + (i % 3) * 94, y = 50 + (i / 3 | 0) * 30; if (i >= n) { g.globalAlpha = 0.25; DK.rr(g, x, y, 84, 24, 4); g.fillStyle = "#4a2010"; g.fill(); g.globalAlpha = 1; continue; }
      var id = V["it" + i], cnt = id === 0 ? V.coins & 15 : id === 1 ? V.money & 15 : 0, tt = i === n - 1 ? DK.t("item", 18) : -1; DK.card(x, y - (tt >= 0 ? Math.abs(Math.sin(tt * 9.4)) * 8 : 0), 84, 24, { c: "#fffdf4", c2: "#f4e4c0", line: "#c89858", r: 4, key: "i" }); g.fillStyle = "#7c4c14"; g.beginPath(); g.arc(x + 7, y + 12, 1.8, 0, 6.3); g.fill();
      DK.fitx(itemName(id) + (id < 2 ? " " + cnt + " まい" : ""), x + 46, y + 6, 11, INK, "center", 70, true);
    }
    var ev = EXT.s.events[0]; kaki(28, 208, 0.6, false); DS.sys(cur < 0 ? "旅に出ると ここに 入っていきますよ" : ev && DS.ext ? itemName(ev.item) + (ev.got ? " を 手に入れました！" : " は もう ありません") : "だいじに つかいましょう", 46, 188, 11, INK);
  }
  // ---- アルバム ----
  function drawAlbum(V) {
    book(); var ids = Object.keys(save.seen).map(Number).sort(function (a, b) { return save.seen[a] - save.seen[b]; }), per = 8, n = Math.max(1, Math.ceil(ids.length / per)); if (apg >= n) apg = 0; DK.tag("旅の アルバム", 12, 11, { z: 11 }); DS.sys(ids.length + " か所", 306, 13, 11, INK, "right");
    ids.slice(apg * per, apg * per + per).forEach(function (id, i) { var x = 20 + (i % 4) * 74, y = 36 + (i >> 2) * 70; scene(id, x, y, 58, 50.75); DK.fitx(shortName(id), x + 29, y + 55, 8.5, INK, "center", 70); });
    if (!ids.length) { kaki(160, 140, 2, false); DK.bold("最初の 1 枚は どこかな？", 160, 150, 12, INK, "center"); }
    if (n > 1) DK.btn("apg", 14, 184, 70, 22, "つぎの頁", false, { c: "#5c9c38", c2: "#3c7420" }); DK.btn("reset", 216, 184, 90, 22, resetArm ? "本当に 消す？" : "絵本を 白紙に", resetArm > 0, { c: "#8a3024", c2: "#6a1c14", on: "#ff8a70", on2: "#e05040" });
  }
  function pages() { return [["ちず", drawMap]].concat(DS.ext ? [["おはなし", drawTalk]] : [], [["もちもの", drawItems], ["アルバム", drawAlbum]]); }

  DS.dbg = function () { return save; };
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) {
      var d = { loc: 0, chap: 0, coins: 0, money: 0, icnt: 0, mcnt: 0, dcnt: 0 }, i;
      for (i = 0; i < 12; i++) d["it" + i] = 0;
      for (i = 0; i < 6; i++) { d["mw" + i] = 0; d["md" + i] = 0; }
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      var p = pages(); if (!p[tab]) tab = 0; p[tab][1](V);
      DK.tabs(p.map(function (q) { return q[0]; }), tab, { bg: "#3c7828", on: "#fffaea", on2: "#f6e8c8", off: "#8cc868", off2: "#64a444", inkOn: RED, inkOff: "#1c4010", line: "#285818", z: 13 });
    },
    tap: function (id) {
      if (id !== "reset") resetArm = 0;
      if (!id) { sel = -1; return; }
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("n:") === 0) { var n = +id.slice(2); sel = sel === n ? -1 : n; }
      else if (id === "older") { view = Math.min(EXT.s.notes.length - 1, view + 1); follow = false; }
      else if (id === "newer") { view = Math.max(0, view - 1); follow = view === 0; }
      else if (id === "follow") { view = 0; follow = true; }
      else if (id === "pin" && EXT.s.notes[view]) { EXT.s.notes[view].f = EXT.s.notes[view].f ? 0 : 1; EXT.keep(); }
      else if (id === "pinned") { for (var i = 1; i <= EXT.s.notes.length; i++) { var q = (view + i) % EXT.s.notes.length; if (EXT.s.notes[q].f) { view = q; follow = false; break; } } }
      else if (id === "hint") hint = (hint + 1) % 3;
      else if (id === "apg") apg++;
      else if (id === "mark") { var f = sel >= 0 ? sel : cur; if (f >= 0) { save.marks[f] = ((save.marks[f] || 0) + 1) % MARKS.length; persist(); } }
      else if (id === "reset") {
        if (resetArm > 0) { save = EMPTY(); resetArm = 0; sel = -1; cur = -1; last = -1; lastMenu = ""; persist(); EXT.clear(); view = 0; }
        else resetArm = 45;
      }
    }
  });
})();
