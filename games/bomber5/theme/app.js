/* スーパーボンバーマン5：火の届く範囲の地図・かくれたアイテムの虫めがね・力の控え・アイテム図鑑．絵は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var GO = "#ffd23a", NV = "#142a6a", WH = "#fff", TABS = ["ちず", "そうび", "ずかん"], tab = +(DS.q.get("tab") || 0), msg = "", msgT = 0, lens = false, reach = true, pick = 1;
  var IT = [null, ["ファイヤー", "火が 1マス のびる"], ["ボムアップ", "置ける 爆弾が 1つ ふえる"], ["スケート", "足が 速くなる"], ["リモコン", "Bボタンで 好きな時に 爆発"], ["ボムすりぬけ", "爆弾の 上を 歩ける"], ["ブロックすりぬけ", "こわせる ブロックの 中を 歩ける"], ["ファイヤースーツ", "しばらく 無敵"], ["時計", "敵の 動きが 止まる"], ["1UP", "残り人数が 1人 ふえる"], ["はこ", "？"], ["ボムキック", "爆弾を けとばせる"], ["パワーグローブ", "爆弾を 持ち上げて 投げる"], ["貫通ボム", "火が ブロックを つきぬける"], ["フルファイヤー", "火が 一気に のびる"], ["ひらたい 爆弾", "？"], ["あるく 爆弾", "置くと 自分で 動きだす"], ["パンチ", "爆弾を なぐって とばす"], ["ドクロ", "病気に なってしまう"], ["ドクロ", "病気に なってしまう"], ["ハート", "1回 当たっても だいじょうぶ"], ["たまご", "なかまが 生まれる"]];
  var ABL = [[1, 4], [2, 11], [4, 12], [8, 17], [16, 13], [32, 15], [64, 16]], save = Object.assign({ icon: {}, got: {}, abl: 0, pass: 0 }, DS.load("bomber5_ds", {})), dirty = 0, prev = null, last = null;
  Object.keys(save.icon).forEach(function (k) { var im = new Image(); im.onload = function () { if (!BM.icon[k]) BM.icon[k] = im; }; im.src = save.icon[k]; });
  BM.got = function (n, c) { try { save.icon[n] = c.toDataURL(); dirty = 1; } catch (e) {} }; function persist() { DS.save("bomber5_ds", save); dirty = 0; } function say(s, t) { msg = s; msgT = t || 45; }
  function passOf(V) { return (V.pass & 0x40 ? 0 : 1) | (V.pass & 0x20 ? 0 : 2); }
  function cell() { var V = DS.V, c = Math.round((V.px - 32) / 16), r = Math.round((V.py - 44) / 16); return [Math.max(0, Math.min(10, r)), Math.max(0, Math.min(12, c))]; }
  function left(V) { var L = [], r, c; for (r = 0; r < 11; r++) for (c = 0; c < 13; c++) { var i = BM.at(r, c), k = V.item[i]; if (k && k <= 21 && V.map[i] & 0x20) L.push([r, c, k]); } return L; }
  function foes(V) { var n = 0; for (var i = 0; i < 192; i++) if (V.who[i] & 0x10) n++; return n; }
  function blast(V, r, c, f) {      // 火の届くマス．かたいブロックの手前まで，こわせるブロックは そのマスまで（貫通なら つきぬける）
    var out = [[r, c, 0]]; [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) { for (var k = 1; k <= f; k++) { var y = r + d[0] * k, x = c + d[1] * k; if (y < 0 || x < 0 || y > 10 || x > 12) break; var m = V.map[BM.at(y, x)]; if (m & 0x80) break; out.push([y, x, m & 0x20 ? 1 : 0]); if (m & 0x20 && !(V.abl & 16)) break; } }); return out;
  }
  function update(V, first) {
    BM.tick(V); if (!BM.on(V)) return; var a = V.abl, p = passOf(V); if (prev && !first && (prev.a && !a || prev.p && !p)) { if (prev.a) save.abl = prev.a; if (prev.p) save.pass = prev.p; dirty = 1; say("ちからを 控えに のこしました"); }      // ミスをすると 残り人数がへる前に 0 になる
    prev = { a: a, p: p };
    // 出てきた アイテムを 図鑑に
    V.item.forEach(function (k, i) { if (k && k <= 21 && (V.map[i] & 0x30) === 0x10 && !save.got[k]) { save.got[k] = 1; dirty = 1; } });
  }
  function restore() { var V = DS.V; if (!BM.on(V)) return say("盤の 上に いる ときに さわってね"); if (!save.abl && !save.pass) return say("まだ 控えが ありません"); var w = [[0x7E4ED5, V.abl | save.abl]]; if (save.pass & ~passOf(V)) w.push([0x7E167A, V.pass & ~(save.pass & 1 ? 0x40 : 0) & ~(save.pass & 2 ? 0x20 : 0)]); if ((V.abl | save.abl) === V.abl && w.length === 1) return say("もう ぜんぶ 持っています"); DS.writes(w); say("なくした 力が もどった！"); DS.buzz(20); }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || WH, a || "left", max || 300, true); }
  function back() { DK.put("bk", 0, 0, 320, 240, function (g, w, h) { var i, j; for (j = 0; j < 8; j++) for (i = 0; i < 11; i++) { g.fillStyle = (i + j) & 1 ? "#4a3420" : "#5c4228"; g.fillRect(i * 32, j * 32, 32, 32); g.globalAlpha = 0.35; if ((i + j) & 1) { g.fillStyle = "#2a1c10"; g.beginPath(); g.arc(i * 32 + 16, j * 32 + 17, 8, 0, 6.3); g.fill(); g.fillRect(i * 32 + 15, j * 32 + 5, 2, 5); g.fillStyle = "#c8a870"; g.fillRect(i * 32 + 17, j * 32 + 4, 2, 2); } g.globalAlpha = 1; } }); }
  function panel(x, y, w, h, c) { DK.card(x, y, w, h, { c: c || "#1c3c9c", c2: c ? undefined : "#0c1c5c", line: GO, lw: 2, r: 5, key: "p" + (c || "") }); }
  function icon(k, x, y, z, a) { var g = DS.g, im = BM.icon[k]; if (a !== undefined) g.globalAlpha = a; if (k === 21) { g.fillStyle = "#fff"; g.strokeStyle = "#30205a"; g.lineWidth = 1; g.beginPath(); g.ellipse(x + 8 * z, y + 8.5 * z, 5.6 * z, 7 * z, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#58c8a0"; [[5, 6, 2], [10, 9, 2.2], [7, 12, 1.6]].forEach(function (q) { g.beginPath(); g.arc(x + q[0] * z, y + q[1] * z, q[2] * z, 0, 6.3); g.fill(); }); } else if (im && im.width) { g.imageSmoothingEnabled = false; g.drawImage(im, x, y, 16 * z, 16 * z); } else { g.fillStyle = "#0006"; g.fillRect(x + 1, y + 1, 16 * z - 2, 16 * z - 2); txt("?", x + 8 * z, y + 3 * z, 9 * z, GO, "center"); } g.globalAlpha = 1; }
  function note() { if (msgT <= 0) return false; DK.rr(DS.g, 6, 192, 308, 19, 5); DS.g.fillStyle = GO; DS.g.fill(); txt(msg, 160, 195.5, 11.5, NV, "center", 296); return true; }
  function sw(id, x, y, w, h, s, s2, on) { DK.card(x, y, w, h, { c: on ? "#ffd84a" : "#d8382c", c2: on ? "#ff9a1c" : "#8a1410", line: "#fff", lw: 1.4, r: 6, key: "s" + on }); txt(s, x + w / 2, y + 5, 11, on ? "#5a1800" : WH, "center", w - 6); txt(s2, x + w / 2, y + h - 14, 8.5, on ? "#7a3000" : "#ffd8c8", "center", w - 6); DS.hit(id, x, y, w, h); }

  // ---- 1．ちず ----
  var X0 = 5, Y0 = 4, CX = 16, CY = 28, FW = 224, FH = 185;      // 上の画面の (16, 28) から 224×185 を写す
  function sx(c) { return X0 + 24 + c * 16 - CX; } function sy(r) { return Y0 + 36 + r * 16 - CY; }
  function drawMap(V) {
    var g = DS.g, on = BM.on(V); back(); if (!on || !BM.view) return title(V, on); g.fillStyle = "#000"; g.fillRect(X0 - 2, Y0 - 2, FW + 4, FH + 4); g.imageSmoothingEnabled = false; g.drawImage(BM.view, CX, CY, FW, FH, X0, Y0, FW, FH); g.save(); g.beginPath(); g.rect(X0, Y0, FW, FH); g.clip();
    var hot = {}, r, c, me = cell(), p = DK.pulse(8), H = left(V); for (r = 0; r < 11; r++) for (c = 0; c < 13; c++) if ((V.map[BM.at(r, c)] & 0x70) === 0x50) blast(V, r, c, V.fire).forEach(function (q) { hot[q[0] * 13 + q[1]] = 1; });
    Object.keys(hot).forEach(function (k) { var y = sy(k / 13 | 0), x = sx(k % 13); g.globalAlpha = 0.34 + p * 0.24; g.fillStyle = "#ff2a10"; g.fillRect(x, y, 16, 16); g.globalAlpha = 1; });
    if (reach) { var B = blast(V, me[0], me[1], V.fire), n = 0; B.forEach(function (q) { var x = sx(q[1]), y = sy(q[0]); g.fillStyle = q[2] ? "#ffe04a90" : "#ffe04a40"; g.fillRect(x + 1, y + 1, 14, 14); g.strokeStyle = "#ffe04a"; g.lineWidth = q[2] ? 2 : 0.8; g.strokeRect(x + 1.5, y + 1.5, 13, 13); if (q[2]) n++; }); last = n; }
    if (lens) H.forEach(function (h, i) { var x = sx(h[1]), y = sy(h[0]), b = Math.sin(DS.tick * 0.25 + i) * 1.2; g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 8, y + 8, 11 + p, 0, 6.3); g.fill(); g.strokeStyle = GO; g.lineWidth = 2; g.stroke(); icon(h[2], x, y + b * 0.4, 1); }); g.restore(); g.strokeStyle = GO; g.lineWidth = 2; g.strokeRect(X0 - 1, Y0 - 1, FW + 2, FH + 2);
    var x = 235; panel(x, 3, 82, 43); txt("かくれた アイテム", x + 41, 7, 8.5, GO, "center", 76); txt(String(H.length), x + 34, 17, 23, WH, "center"); txt("こ", x + 54, 28, 11, WH);
    sw("lens", x, 50, 82, 38, lens ? "かくす" : "虫めがね", lens ? "場所を けす" : "場所を 見る", lens); sw("reach", x, 92, 82, 38, "火の とどく所", reach ? "見せている" : "かくしている", reach);
    panel(x, 134, 82, 55); icon(1, x + 6, 139, 1); txt("×" + V.fire, x + 25, 141, 12); icon(2, x + 44, 139, 1); txt("×" + V.bomb, x + 63, 141, 12, WH, "left", 18); icon(3, x + 6, 156, 1); txt("×" + V.spd, x + 25, 158, 12); if (V.heart) icon(20, x + 44, 156, 1); txt("敵 " + foes(V), x + 41, 174, 11, "#ff9a8a", "center", 74);
    if (!note()) { panel(4, 192, 312, 19); if (V.sick) txt("ドクロの 病気に かかっています", 160, 195.5, 10.5, "#ff9a8a", "center"); else txt(reach && last ? "いま 置くと ブロックが " + last + "つ こわれます" : "赤い所は 火が とどきます", 160, 195.5, 10.5, WH, "center", 300); }
  }
  function title(V, on) {
    var g = DS.g, i; DK.card(10, 12, 300, 140, { c: "#28508c", c2: "#101c50", line: GO, lw: 3, r: 8, key: "tt" }); DK.txt("2画面 ボンバー地図", 160, 24, 22, GO, "center", "#8a1410", 5); for (i = 0; i < 20; i++) { var x = 32 + (i % 10) * 26, y = 62 + (i / 10 | 0) * 34 + Math.sin(DS.tick * 0.12 + i) * 2.5; icon(i + 1, x, y, 1.3); } txt("火の とどく所と，かくれた アイテムの 数が 分かります", 160, 134, 10.5, WH, "center", 284); panel(10, 160, 300, 44); txt("場所が 知りたい ときだけ「虫めがね」を どうぞ", 160, 168, 11, WH, "center", 286); txt("盤が はじまると ここに 地図が 出ます", 160, 186, 10, GO, "center", 286);
  }

  // ---- 2．そうび ----
  function drawGear(V) {
    var g = DS.g, on = BM.on(V); back(); panel(4, 4, 312, 60); txt("いまの ちから", 14, 8, 10.5, GO); [[1, "火", on ? V.fire : 0], [2, "爆弾", on ? V.bomb : 0], [3, "速さ", on ? V.spd : 0]].forEach(function (q, i) { var x = 14 + i * 100, k, m = q[0] === 3 ? 6 : 8; icon(q[0], x, 24, 1.8); txt("×" + q[2], x + 34, 24, 17); for (k = 0; k < m; k++) { g.fillStyle = k < q[2] ? ["", "#ff7a1c", "#7ac0ff", "#5ae07a"][q[0]] : "#ffffff20"; g.fillRect(x + 34 + k * 6.6, 46, 5.4, 6); } });
    panel(4, 68, 312, 62); txt("とくべつな ちから", 14, 72, 10.5, GO); var L = ABL.map(function (q) { return [q[1], on && V.abl & q[0], save.abl & q[0]]; }).concat([[5, on && passOf(V) & 1, save.pass & 1], [6, on && passOf(V) & 2, save.pass & 2]]); L.forEach(function (q, i) { var x = 13 + i * 33.6; DK.rr(g, x, 86, 30, 38, 4); g.fillStyle = q[1] ? "#fff4c0" : "#00000050"; g.fill(); icon(q[0], x + 3, 89, 1.5, q[1] ? 1 : 0.28); txt(IT[q[0]][0], x + 15, 114, 7, q[1] ? NV : "#8a9ac8", "center", 28); });
    panel(4, 134, 312, 54); txt("ミスで なくした ちからの 控え", 14, 138, 10.5, GO); var S = L.filter(function (q) { return q[2]; }); if (S.length) S.forEach(function (q, i) { icon(q[0], 14 + i * 24, 157, 1.35); }); else txt("ミスを すると ここに のこります", 14, 160, 10, "#b8c8f0", "left", 190); sw("back", 236, 143, 72, 38, "もどす！", S.length ? "さわると もどる" : "まだ 無い", !!S.length && on); if (!note()) txt("火・爆弾・速さは ミスを しても へりません", 160, 196, 10, "#e8d8b0", "center");
  }

  // ---- 3．ずかん ----
  function drawBook(V) {
    var g = DS.g, i; back(); panel(4, 4, 312, 146); for (i = 1; i <= 21; i++) { if (i === 19) continue; var n = i > 19 ? i - 2 : i - 1, x = 12 + n % 7 * 43, y = 11 + (n / 7 | 0) * 45, on = pick === i, s = save.got[i]; DK.rr(g, x, y, 39, 40, 5); g.fillStyle = on ? GO : "#00000045"; g.fill(); g.strokeStyle = on ? WH : "#ffffff30"; g.lineWidth = 1.2; g.stroke(); icon(i, x + 5.5, y + 6, 1.75); if (s) DK.star(x + 34, y + 6, 5, "#5aff8a"); DS.hit("i:" + i, x - 1, y - 1, 42, 43); }
    panel(4, 154, 312, 56); icon(pick, 14, 162, 2.4); txt(IT[pick][0], 62, 161, 15, GO, "left", 200); txt(IT[pick][1] === "？" ? "どんな 力かは とって たしかめよう" : IT[pick][1], 62, 183, 11, WH, "left", 244); if (save.got[pick]) txt("見つけた ★", 306, 164, 9, "#5aff8a", "right", 60);
  }

  DS.dbg = function () { var V = DS.V; return { on: BM.on(V), me: cell(), hid: left(V), foes: foes(V), fire: V.fire, bomb: V.bomb, spd: V.spd, abl: V.abl, pass: passOf(V), life: V.life, sv: [save.abl, save.pass], got: save.got, msg: msg, reg: BM.reg, view: !!BM.view }; };
  function zero(n) { var a = []; while (a.length < n) a.push(0); return a; }
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["map", "who", "item"].forEach(function (k) { V[k] = V[k] || zero(192); }); ["me", "px", "py", "spd", "pass", "heart", "sick", "fire", "life", "bomb", "abl"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update, closed: function () { persist(); },
    draw: function (g, V) { if (msgT > 0) msgT--; if (dirty && DS.tick % 60 === 0) persist(); [drawMap, drawGear, drawBook][tab](V); DK.tabs(TABS, tab, { bg: "#0c1438", on: "#ffe04a", on2: "#ff9a1c", off: "#2c50b0", off2: "#162c70", inkOn: "#5a1800", inkOff: "#e0ecff", line: "#0c1438", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "lens") lens = !lens; else if (id === "reach") reach = !reach; else if (id === "back") restore(); else if (id.indexOf("i:") === 0) pick = +id.slice(2); }
  });
})();
