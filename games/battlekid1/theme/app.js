/* Battle Kid - Fortress of Peril 2画面目 ―― とりでの見取り図
 *  見取り図 … 歩いた部屋の写真が，本当の位置につながっていく．やられた部屋にはドクロがたまる．さわって「あとで挑む」の旗
 *  難所     … たくさんやられた部屋の番付
 *  合言葉   … ゲームオーバーで出たパスワードの控え
 *  たいりょく … 部屋の位置が読めない環境（DS.ext なし）での画面
 * 読むだけ（書き込みなし）．番地は games/battlekid1/NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), save = DS.load("battlekid1_ds", null) || { rooms: {} }, sel = null, ox = 0, oy = 0, big = DS.q.get("big") === "1";
  if (!save.rooms) save.rooms = {};
  var LINE = "#6ab0f0", RED = "#ff5a58", YEL = "#ffd848";
  function on(V) { return V.hpmax >= 1 && V.hpmax <= 9 && V.hp <= V.hpmax; }
  function pages() { return DS.ext ? [["見取り図", drawMap], ["難所", drawHard], ["合言葉", drawPw]] : [["たいりょく", drawHp]]; }
  function update(V, first) {
    var e = EXT.update(V, first); if (e) { DK.kick(e); if (e === "dead") DS.buzz(60); }
    if (on(V) && !save.rooms[V.room]) { save.rooms[V.room] = 1; DS.save("battlekid1_ds", save); }
  }
  // ---- 絵 ----
  function wall() { DK.put("bp", 0, 0, 320, 240, function (g, w, h) { DK.paint.steel(g, w, h, { c: "#5a6478", c2: "#2c3444" }); g.strokeStyle = "#1c2230"; g.lineWidth = 1; [107, 214].forEach(function (x) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 240); g.stroke(); }); for (var x = 6; x < 320; x += 26) { g.fillStyle = "#1c2230"; g.beginPath(); g.arc(x, 211, 1.6, 0, 6.3); g.fill(); g.fillStyle = "#a8b4c8"; g.beginPath(); g.arc(x - 0.3, 210.6, 1.2, 0, 6.3); g.fill(); } }); }
  function screen(x, y, w, h) { DK.card(x, y, w, h, { kind: "grid", c: "#0e2c50", c2: "#071a34", line: "#9cb0c8", lw: 1.5, r: 5, key: "scr" }); }
  function skull(g, x, y, s, c) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c || "#fff"; g.beginPath(); g.arc(0, -1, 5, 0, 6.3); g.fill(); g.fillRect(-3, 2, 6, 4); g.fillStyle = "#200810"; g.beginPath(); g.arc(-2, -0.6, 1.5, 0, 6.3); g.arc(2, -0.6, 1.5, 0, 6.3); g.fill(); g.fillRect(-1.6, 4, 0.7, 2); g.fillRect(0.8, 4, 0.7, 2); g.fillRect(-0.5, 1.4, 1, 1.2); g.restore(); }
  function hp(V, x, y, r) { var g = DS.g, o = on(V); for (var i = 0; i < (o ? V.hpmax : 3); i++) { var l = o && i < V.hp, b = l && V.hp === 1 && DS.tick & 4; g.fillStyle = "#fff"; g.beginPath(); g.arc(x + i * r * 2.5, y, r, 0, 6.3); g.fill(); g.fillStyle = l ? (b ? "#801818" : "#e02828") : "#141c2c"; g.beginPath(); g.arc(x + i * r * 2.5, y, r - 1.4, 0, 6.3); g.fill(); if (l) { g.fillStyle = "#ff9890"; g.beginPath(); g.arc(x + i * r * 2.5 - r * 0.3, y - r * 0.35, r * 0.25, 0, 6.3); g.fill(); } } }
  function flag(g, x, y) { g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 11); g.stroke(); g.fillStyle = YEL; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 8, y - 8); g.lineTo(x, y - 5); g.fill(); }
  function roomPic(k, x, y, w, h) {
    var g = DS.g, im = EXT.photo(k); if (im && im.width) { g.imageSmoothingEnabled = true; g.drawImage(im, x, y, w, h); g.imageSmoothingEnabled = false; } else { DS.rect(x, y, w, h, "#1c4c78"); g.strokeStyle = "#3c7cb0"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y); g.stroke(); }
  }
  // ---- 見取り図 ----
  function drawMap(V) {
    var g = DS.g, s = EXT.s, ids = Object.keys(s.rooms), cur = EXT.room(), k, t; wall(); screen(5, 24, 310, 150);
    DK.bold("とりでの見取り図", 8, 6, 12, "#fff"); hp(V, 134, 12, 5.5); skull(g, 196, 11, 1); DK.bold("× " + EXT.dc(V), 205, 5, 12, "#fff"); DS.sys("歩いた部屋 " + ids.length, 313, 7, 10, "#bcd0e8", "right");
    if (!ids.length) { DK.artb("kid", 100, 108, 3); DK.artb("blob", 220, 108, 3); DK.bold("とりでに 踏みこむと 部屋の写真が ならんでいく", 160, 124, 11, "#d8ecff", "center"); DS.sys("やられても だいじょうぶ．地図は のこる", 160, 144, 10, LINE, "center"); }
    else {
      var CW = big ? 100 : 60, CH = CW * 0.75, f = (cur || ids[0]).split(","), tx = +f[0], ty = +f[1] / 2;      // 今いる部屋がいつも真ん中に来るよう，ゆっくり動く
      if (Math.abs(ox - tx) + Math.abs(oy - ty) > 6) { ox = tx; oy = ty; } ox += (tx - ox) * 0.3; oy += (ty - oy) * 0.3;
      g.save(); g.beginPath(); g.rect(7, 26, 306, 146); g.clip();
      var at = function (q) { var a = q.split(","); return [160 + (+a[0] - ox) * (CW + 6) - CW / 2, 99 + (+a[1] / 2 - oy) * (CH + 6) - CH / 2]; };
      Object.keys(s.links).forEach(function (q) { var a = q.split(">"), p = at(a[0]), r = at(a[1]); g.strokeStyle = LINE; g.lineWidth = 5; g.beginPath(); g.moveTo(p[0] + CW / 2, p[1] + CH / 2); g.lineTo(r[0] + CW / 2, r[1] + CH / 2); g.stroke(); });
      ids.forEach(function (q) {
        var p = at(q), r = s.rooms[q], me = q === cur; if (p[0] > 320 || p[0] < -CW || p[1] > 180 || p[1] < 20 - CH) return;
        g.fillStyle = me ? (DS.tick & 8 ? YEL : "#ffb020") : q === sel ? "#fff" : LINE; g.fillRect(p[0] - 1.6, p[1] - 1.6, CW + 3.2, CH + 3.2); roomPic(q, p[0], p[1], CW, CH);
        if (r.d) { g.fillStyle = "rgba(200,20,30," + Math.min(0.45, 0.1 + r.d * 0.04) + ")"; g.fillRect(p[0], p[1], CW, CH); g.fillStyle = "rgba(20,0,10,.75)"; DK.rr(g, p[0] + 2, p[1] + 2, 24, 13, 3); g.fill(); skull(g, p[0] + 9, p[1] + 8, 0.8); DK.bold(r.d, p[0] + 20, p[1] + 3, 10, "#fff", "center"); }
        if (r.mark) flag(g, p[0] + CW - 10, p[1] + CH - 2); if (me) DK.artb(DS.tick & 4 ? "kid2" : "kid3", p[0] + CW / 2, p[1] + CH - 1, 1);
        DS.hit("room:" + q, p[0], p[1], CW, CH);
      });
      if ((t = DK.t("dead", 26)) >= 0) { g.fillStyle = "rgba(220,20,30," + 0.5 * (1 - t) + ")"; g.fillRect(5, 24, 310, 150); skull(g, 160, 99, 3 + t * 5, "rgba(255,255,255," + (1 - t) + ")"); }
      g.restore();
    }
    var target = sel && s.rooms[sel] ? sel : cur, d = target && s.rooms[target] ? s.rooms[target] : null;
    DK.card(5, 178, 310, 32, { c: "#1c2638", c2: "#101828", line: "#6a7c94", r: 4, key: "b" });
    if (d) { roomPic(target, 10, 182, 32, 24); DK.bold(target === cur ? "いまの部屋" : "えらんだ部屋", 50, 182, 11, target === cur ? YEL : "#fff"); DS.sys(d.d ? d.d + " 回 やられた" : "まだ 無傷！", 50, 196, 10, d.d ? RED : "#80e0a0"); DK.btn("mark", 218, 181, 92, 25, d.mark ? "旗を おろす" : "あとで 挑む", !!d.mark, { c: "#3c5c88", c2: "#243c60" }); DK.btn("zoom", 160, 181, 52, 25, big ? "ひろく" : "大きく", false, { c: "#3c5c88", c2: "#243c60" }); }
    else DS.sys("部屋を さわると くわしく見られます", 160, 188, 10, "#bcd0e8", "center");
  }
  // ---- 難所の番付 ----
  function drawHard(V) {
    var g = DS.g, s = EXT.s, L = Object.keys(s.rooms).filter(function (k) { return s.rooms[k].d > 0; }).sort(function (a, b) { return s.rooms[b].d - s.rooms[a].d; }); wall(); screen(5, 24, 310, 186); DK.bold("難所の番付", 8, 6, 12, "#fff"); skull(g, 226, 11, 1); DK.bold("ぜんぶで " + EXT.dc(V), 313, 5, 12, "#fff", "right");
    if (!L.length) { DK.artb("kid", 160, 120, 4); DK.bold("まだ どの部屋でも やられていない！", 160, 134, 12, "#80e0a0", "center"); return; }
    L.slice(0, 5).forEach(function (k, i) { var y = 30 + i * 36, n = s.rooms[k].d, mx = s.rooms[L[0]].d; DK.num(i + 1, 22, y + 9, 1.67, i ? "#9cc8f0" : YEL, { al: "center" }); DS.rect(35, y - 1, 42.6, 32, i ? LINE : YEL); roomPic(k, 36, y, 40.6, 30); g.fillStyle = "#071a34"; g.fillRect(88, y + 17, 170, 8); g.fillStyle = DK.grad(g, 88, 0, 258, 0, ["#ff9030", "#e01830"]); g.fillRect(88, y + 17, 170 * n / mx, 8); for (var j = 0; j < Math.min(n, 10); j++) skull(g, 94 + j * 13, y + 8, 0.9); DK.bold(n + " 回", 306, y + 10, 13, "#fff", "right"); if (s.rooms[k].mark) flag(g, 268, y + 26); });
  }
  // ---- 合言葉 ----
  function drawPw(V) {
    var g = DS.g, L = EXT.s.pw; wall(); DK.bold("合言葉の控え", 8, 6, 12, "#fff"); DS.sys("ゲームオーバーで 自動で 書きとめます", 313, 7, 9, "#bcd0e8", "right");
    if (!L.length) { screen(5, 24, 310, 186); DK.artb("blob", 160, 120, 4); DK.bold("まだ 1 枚も ありません", 160, 134, 12, "#d8ecff", "center"); return; }
    L.slice(0, 5).forEach(function (p, i) { var y = i ? 78 + (i - 1) * 33 : 26, h = i ? 29 : 46; DK.card(8, y, 304, h, { kind: "paper", c: i ? "#d8ccb0" : "#fff4d0", c2: i ? "#c0b498" : "#f0dca0", r: 2, key: "pw", seed: 3 + i }); g.fillStyle = "rgba(200,40,40,.8)"; g.fillRect(8, y, 4, h); g.font = "bold " + (i ? 17 : 27) + "px Menlo,'Roboto Mono',monospace"; g.textBaseline = "middle"; g.fillStyle = "#2c1c10"; g.fillText(p.word, 20, y + h / 2 + 1); skull(g, 262, y + h / 2, 0.9, "#8a3028"); DK.bold(p.deaths + " 回め", 306, y + h / 2 - 6, 11, "#6a3a20", "right"); if (!i) DK.tag("いちばん新しい", 218, y - 3, { z: 8, bg: "#c83028" }); });
  }
  // ---- 体力（部屋の位置が読めないとき） ----
  function drawHp(V) {
    var o = on(V), n = Object.keys(save.rooms).length; wall(); screen(8, 12, 304, 194); DK.artb("kid", 74, 120, 4); hp(V, 134, 72, 14);
    DK.bold(!o ? "とりでが 待っている" : V.hp === 1 ? "あと ひとつ！ 気をつけろ" : V.hp === V.hpmax ? "元気 いっぱい！" : "まだまだ いける", 124, 98, 13, o && V.hp === 1 ? RED : "#fff");
    DS.rect(24, 140, 272, 1, LINE); DS.sys("足を ふみいれた部屋", 28, 156, 12, "#bcd0e8"); DK.bold(n, 290, 150, 22, YEL, "right"); for (var i = 0; i < Math.min(n, 20); i++) DS.rect(28 + i * 13, 184, 10, 8, "#6ab0f0");
  }
  DS.dbg = function () { return { save: save }; };
  DS.start({
    assets: { art: "assets/art.png" }, font: { rows: [], daku: "none" },
    init: function (V) { ["hp", "hpmax", "room"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { var p = pages(); if (!p[tab]) tab = 0; p[tab][1](V); DK.tabs(p.map(function (q) { return q[0]; }), tab, { bg: "#141a26", on: "#ffd848", on2: "#e0a020", off: "#46546c", off2: "#2c384c", inkOn: "#2c1800", inkOff: "#d0dcec", line: "#0c1018", icons: ["kid", "blob", null] }); },
    tap: function (id) {
      if (!id) { sel = null; return; }
      if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id.indexOf("room:") === 0) sel = sel === id.slice(5) ? null : id.slice(5); else if (id === "zoom") big = !big;
      else if (id === "mark") { var k = sel || EXT.room(), r = EXT.s.rooms[k]; if (r) { r.mark = r.mark ? 0 : 1; EXT.keep(); } }
    }
  });
})();
