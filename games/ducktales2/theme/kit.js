/* キャラクターものアクションの土台（面ごとの やられた回数・ヒント・記録）．見た目は各ゲームの skin で変える．
 *   KIT.start({
 *     key, defaults, stages:[面の名前…], stage(V), playing(V), lives(V) または null, died(V, last), fresh(), update(V, first, K), record(K)→[[見出し, 値]…],
 *     tabs:[{name, draw(V, K), tap(id, V, K, x, y), update(V, first, K), ext:true＝自前アプリだけ／ noext:true＝それ以外だけ}…],   //「きろく」は最後に付く
 *     assets, font, onDeath(V, K), recordIdx(K), recordTitle(K), stageWord,
 *     skin:{ bg(), card(x, y, w, h, 見出し), ink, sub, hot, acc, tabs:{DK.tabs の設定}, record:"きろくの名前", face:"記録の絵", dead:"やられた印の絵", none:"文" }
 *   }) */
window.KIT = (function () {
  "use strict";
  var K = { save: null, W: 320, VB: 214, TOP: 4 }, cfg, SK, tab = 0, msg = "", msgT = 0, last = null, arm = 0, rp = 0;
  K.persist = function () { DS.save(cfg.key, K.save); };
  K.say = function (s, t) { msg = s; msgT = t || 45; };
  K.playing = function () { return cfg.playing(DS.V); };
  K.stage = function () { var s = cfg.stage(DS.V); return s >= 0 && s < cfg.stages.length ? s : -1; };
  K.blink = function (n) { return (DS.tick >> (n || 2)) & 1; };
  K.go = function (i) { tab = i; };
  function fresh() { var s = cfg.fresh ? cfg.fresh() : {}, d = []; for (var i = 0; i < cfg.stages.length; i++) d.push(0); s.deaths = d; s.reached = 0; s.open = {}; s.seen = {}; return s; }
  K.card = function (x, y, w, h, t) { SK.card(x, y, w, h, t); };
  K.row = function (a, b, x, y, w, c) { DS.sys(a, x, y, 10, SK.sub); DK.bold(b, x + w, y, 11, c || SK.ink, "right"); };
  // ---- ヒント：めくるまで中身を見せない ----
  K.hintTab = function (name, groups, lead) {
    var gi = -1, follow = true;
    return { name: name,
      draw: function () {
        var s = K.stage(); if (follow || gi < 0) { gi = 0; groups.forEach(function (q, i) { if (q.stage === s) gi = i; }); }
        SK.bg(); var G = groups[gi], y = 34; SK.card(5, 5, 310, 205); if (groups.length > 1) { DK.btn("h:prev", 10, 9, 30, 20, "◀", false, SK.btn); DK.btn("h:next", 280, 9, 30, 20, "▶", false, SK.btn); }
        DK.bold(G.name, 160, 11, 13, G.stage === s ? SK.hot : SK.ink, "center");
        G.hints.forEach(function (h, i) { var id = gi + ":" + i, open = !!K.save.open[id], hh = open ? 47 : 24; if (y + hh > 200) return; DK.btn("h:" + id, 12, y, 296, hh, "", open, Object.assign({}, SK.hint || {}, { z: 11 })); DK.fitx(h.t, 22, y + 5, 11, open ? (SK.hintInk || "#3a2000") : (SK.hintOff || "#fff"), "left", 230, true); if (open) DS.sysWrap(h.h, 30, y + 20, 270, 9.5, SK.hintInk || "#3a2000", 12); else DS.sys("めくる", 300, y + 7, 9, SK.hintOff || "#fff", "right"); y += hh + 4; });
        DS.sys(lead || "見たいものだけ めくってね", 160, 196, 9, SK.sub, "center");
      },
      tap: function (id) { if (id === "h:prev" || id === "h:next") { gi = (gi + (id === "h:next" ? 1 : groups.length - 1)) % groups.length; follow = false; } else if (id.indexOf("h:") === 0) { var k = id.slice(2); if (K.save.open[k]) delete K.save.open[k]; else K.save.open[k] = 1; K.persist(); } } };
  };
  // ---- 歩いた画面の覚え（K.save.seen）：o.key(V)＝面，o.cell(V)＝[x, y]（画面単位．数えないときは null） ----
  K.walk = function (o) {
    var lc = null; return { update: function (V) {
      if (!K.playing()) { lc = null; return; } var c = o.cell(V); if (!c) return; var k = o.key(V), m = K.save.seen[k] || (K.save.seen[k] = {}), id = c[0] + "," + c[1]; if (!m[id]) { m[id] = 1; K.persist(); }
      if (lc && lc.k === k && lc.id !== id) { var dx = c[0] - lc.c[0], dy = c[1] - lc.c[1]; if (Math.abs(dx) + Math.abs(dy) === 1) { var b = dx === 1 ? 2 : dx === -1 ? 4 : dy === 1 ? 8 : 16; if (!(m[lc.id] & b)) { m[lc.id] |= b; K.persist(); } } } lc = { k: k, id: id, c: c };
    },
    // 升を o.tile(x, y, w, h, いまここ, 番号) で描く．x,y,w,h の箱の中に収める
    draw: function (V, x, y, w, h, tile, maxw, maxh) {
      var m = K.save.seen[o.key(V)] || {}, ids = Object.keys(m), cur = K.playing() ? o.cell(V) : null; if (!ids.length) return 0; var P = ids.map(function (s) { var p = s.split(","); return [+p[0], +p[1], m[s]]; }), xs = P.map(function (p) { return p[0]; }), ys = P.map(function (p) { return p[1]; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var cw = Math.min(maxw || 40, w / (x1 - x0 + 1)), ch = Math.min(maxh || 34, h / (y1 - y0 + 1)), ox = x + (w - cw * (x1 - x0 + 1)) / 2, oy = y + (h - ch * (y1 - y0 + 1)) / 2, g = DS.g; P.forEach(function (p) { var X = ox + (p[0] - x0) * cw, Y = oy + (p[1] - y0) * ch; tile(X, Y, cw, ch, !!cur && cur[0] === p[0] && cur[1] === p[1], p); }); return ids.length;
    } };
  };
  // ---- きろく ----
  function drawRecord() {
    SK.bg(); var g = DS.g, idx = cfg.recordIdx ? cfg.recordIdx(K) : cfg.stages.map(function (_, i) { return i; }), per = 10, pages = Math.ceil(idx.length / per), total = 0, cur = K.stage(), two = idx.length > 5; if (rp >= pages) rp = 0; K.save.deaths.forEach(function (d) { total += d || 0; });
    var L = idx.slice(rp * per, rp * per + per), rows = two ? Math.ceil(L.length / 2) : L.length, rh = two ? 21 : 25, h = 26 + rows * rh; SK.card(5, 5, 310, h + 2); DK.bold((cfg.recordTitle ? cfg.recordTitle(K) + "　" : "") + "やられた数", 14 + (SK.indent || 0), 10, 11, SK.hot); DS.sys("ぜんぶで " + total, pages > 1 ? 238 : 306 - (SK.indent || 0), 11, 10, SK.ink, "right"); if (pages > 1) DK.btn("rp", 246, 7, 62, 18, "つぎ " + (rp + 1) + "/" + pages, false, SK.btn);
    L.forEach(function (i, j) { var x = two && j >= rows ? 164 : 14, y = 29 + (two ? j % rows : j) * rh, w = two ? 142 : 292, d = K.save.deaths[i] || 0, been = i <= K.save.reached || d, z = Math.min(11, (two ? 84 : 150) / Math.max(1, DK.fitw(cfg.stages[i], 11)) * 11); if (i === cur) { g.fillStyle = SK.acc; g.globalAlpha = 0.28; DK.rr(g, x - 5, y - 2, w + 8, rh - 3, 4); g.fill(); g.globalAlpha = 1; } DK.fitx(cfg.stages[i], x, y + 2, z, i === cur ? SK.hot : been ? SK.ink : SK.sub, "left", two ? 84 : 150); var n = Math.min(d, two ? 3 : 9), bx = x + (two ? 90 : 160); for (var q = 0; q < n; q++) { if (!DK.artc(SK.dead, bx + q * (two ? 11 : 15), y + 8, DK.fit(SK.dead, two ? 14 : 20, 18, 1))) DK.star(bx + q * 11, y + 8, 5, SK.hot); } DK.bold(d, x + w, y + 1, 12, d ? SK.ink : SK.sub, "right"); });
    var y2 = 11 + h, ex = cfg.record ? cfg.record(K) : [], hh = 210 - y2; SK.card(5, y2, 310, hh); var fz = SK.face ? DK.fit(SK.face, 60, hh - 12, 2) : 0; if (fz) DK.artb(SK.face, 40, y2 + hh - 5, fz); ex.slice(0, Math.max(1, Math.floor((hh - 14) / 15))).forEach(function (e, j) { K.row(e[0], e[1], 80, y2 + 8 + j * 15, 150); });
    if (!total && !ex.length) DS.sys(SK.none || "まだ 一度も やられていない！", 80, y2 + 10, 11, SK.ink); DK.btn("reset", 238, y2 + hh - 27, 70, 21, arm ? "本当に？" : "記録を消す", arm > 0, Object.assign({}, SK.btn, { z: 9.5, on: "#ff8a70", on2: "#e05040" }));
  }
  function update(V, first) {
    var on = cfg.playing(V), s = K.stage(); if (first) last = null;
    if (on) {
      var lv = cfg.lives ? cfg.lives(V) : null, hit = false;
      if (last && lv !== null && (lv === last.lives - 1 || (last.lives === 0 && lv > 0 && last.off))) hit = true;
      if (last && cfg.died && cfg.died(V, last.V)) hit = true;
      if (hit && last.stage >= 0) { K.save.deaths[last.stage]++; K.persist(); DK.kick("dead"); DS.buzz(50); if (cfg.onDeath) cfg.onDeath(last.V, K); }
      if (s > K.save.reached) { K.save.reached = s; K.persist(); }
      last = { lives: lv, stage: s >= 0 ? s : (last ? last.stage : -1), off: false, V: JSON.parse(JSON.stringify(V, function (k, v) { return Array.isArray(v) && v.length > 64 ? undefined : v; })) };
    } else if (last) last.off = true;
    if (window.EXT) EXT.update(V, first);
    cfg.tabs.forEach(function (t) { if (t.update) t.update(V, first, K); }); if (cfg.update) cfg.update(V, first, K);
  }
  K.tabsNow = function () { return cfg.tabs.concat([{ name: SK.record || "きろく", draw: drawRecord }]).filter(function (t) { return (!t.ext || DS.ext) && (!t.noext || !DS.ext); }); };
  K.start = function (c) {
    cfg = c; SK = c.skin; tab = +(DS.q.get("tab") || 0); DK.skin({ colors: Object.assign({ w: SK.ink, g: SK.sub, y: SK.hot }, SK.colors || {}) });
    K.save = DS.load(cfg.key, null) || fresh(); var f0 = fresh(); for (var k in f0) if (!(k in K.save)) K.save[k] = f0[k];
    DS.dbg = function () { var d = { save: K.save, msg: msg }; if (window.EXT) d.ext = EXT.debug(); return d; };
    DS.start({
      assets: cfg.assets || { art: "assets/art.png" }, font: cfg.font || { rows: [], daku: "none" }, init: function (V) { for (var k in cfg.defaults) if (!(k in V)) V[k] = cfg.defaults[k]; }, update: update,
      draw: function (g, V) {
        if (arm > 0) arm--; var T = K.tabsNow(); if (!T[tab]) tab = 0; T[tab].draw(V, K);
        if (msgT > 0) { msgT--; DK.tag(msg, 160 - Math.max(120, DK.fitw(msg, 12) + 20) / 2, 186, { z: 12, w: Math.max(120, DK.fitw(msg, 12) + 20), bg: SK.say || "#c03018" }); }
        DK.tabs(T.map(function (t) { return t.name; }), tab, SK.tabs);
      },
      tap: function (id, x, y) { if (id !== "reset") arm = 0; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "rp") rp++; else if (id === "reset") { if (arm) { K.save = fresh(); K.persist(); arm = 0; if (cfg.onReset) cfg.onReset(K); } else arm = 45; } else { var t = K.tabsNow()[tab]; if (t && t.tap) t.tap(id, DS.V, K, x, y); } }
    });
  };
  return K;
})();
