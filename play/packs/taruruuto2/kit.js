/* キャラクターものアクション 12 本で共通の土台（各ゲームの theme/ に同じ中身を置いている．直すときは全部同じにする）．
 *   KIT.start({
 *     key: "保存キー", defaults: {値の既定},
 *     stages: ["面の名前", …],              // やられた回数を数える単位
 *     stage: function (V) { return 番号; },   // いまの面（分からないときは -1）
 *     playing: function (V) { return bool; }, // プレイ中か
 *     lives: function (V) { return 残機; },   // 1 減ったら「やられた」と数える（null なら数えない）
 *     died: function (V, last) {},            // 残機で数えられないゲーム用（true を返したら 1 回）
 *     head: function (V) { return [[文, 色], …]; },  // 上端の帯（左から並べる）
 *     fresh: function () { return {…}; },     // ゲーム独自の保存データの初期値
 *     tabs: [{ name: "…", draw: function (V, K) {}, tap: function (id, V, K) {} }, …],   // 「きろく」は自動で最後に付く
 *     update: function (V, first, K) {},
 *     record: function (K) { return [["見出し", "値"], …]; }   // 「きろく」に足す行
 *     recordIdx: function (K) { return [面の番号, …]; }, recordTitle: function (K) { return "見出し"; }   // 「きろく」に出す面をしぼる（タルるート用に追加）
 *   });
 * K（＝KIT）: save, persist(), say(文), cells(), hearts(), panel(), line(), hintTab(), mapTab()
 */
window.KIT = (function () {
  "use strict";
  var K = { save: null }, W = 320, H = 240, TAB_H = 26, VB = H - TAB_H, cfg, tab = 0, msg = "", msgT = 0, last = null, confirmReset = 0;
  K.W = W; K.VB = VB; K.TOP = 22;
  K.persist = function () { DS.save(cfg.key, K.save); };
  K.say = function (s, t) { msg = s; msgT = t || 45; };
  K.playing = function () { return cfg.playing(DS.V); };
  K.stage = function () { var s = cfg.stage(DS.V); return s >= 0 && s < cfg.stages.length ? s : -1; };
  K.blink = function (n) { return (DS.tick >> (n || 2)) & 1; };
  function fresh() {
    var s = cfg.fresh ? cfg.fresh() : {}, d = [];
    for (var i = 0; i < cfg.stages.length; i++) d.push(0);
    s.deaths = d; s.reached = 0; s.open = {}; s.seen = {};
    return s;
  }
  // ---- 部品 ----
  K.panel = function (x, y, w, h, title, c) { DS.frame(x, y, w, h, c || "w"); if (title) DS.sys(title, x + 8, y + 5, 10, "c"); };
  K.cells = function (x, y, val, max, c, cw, ch) {
    cw = cw || 7; ch = ch || 10;
    for (var i = 0; i < max; i++) DS.rect(x + i * cw, y, cw - 2, ch, i < val ? c : "#402030");
  };
  var HEART = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
  K.heart = function (x, y, c, s) {
    s = s || 2;
    for (var r = 0; r < 6; r++) for (var q = 0; q < 7; q++) if (HEART[r][q] === "1") DS.rect(x + q * s, y + r * s, s, s, c);
  };
  K.hearts = function (x, y, val, max, c, s) {
    s = s || 2;
    for (var i = 0; i < max; i++) K.heart(x + i * (8 * s), y, i < val ? (c || "r") : "#402030", s);
  };
  K.line = function (label, value, x, y, c, w) { DS.sys(label, x, y, 10, "g"); DS.sys(String(value), x + (w || 150), y, 10, c || "w", "right"); };
  K.button = function (id, x, y, w, h, label, on, c) {
    DS.frame(x, y, w, h, on ? "y" : (c || "w"), on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + ((h - 12) >> 1), 11, on ? "y" : (c || "w"), "center"); DS.hit(id, x, y, w, h);
  };
  // ---- ヒント（かくす／見せる）．groups: [{ name: "面の名前", stage: 番号, hints: [{ t: "見出し", h: "中身" }] }] ----
  K.hintTab = function (name, groups, note) {
    var gi = -1, follow = true;
    return {
      name: name,
      draw: function (V) {
        var s = K.stage();
        if (follow || gi < 0) { gi = 0; for (var i = 0; i < groups.length; i++) if (groups[i].stage === s) gi = i; }
        var G = groups[gi];
        K.button("h:prev", 4, 25, 30, 20, "◀"); K.button("h:next", 286, 25, 30, 20, "▶");
        DS.sys(G.name, 160, 28, 12, G.stage === s ? "y" : "w", "center");
        var y = 49, any = false;
        G.hints.forEach(function (h, i) {
          var id = gi + ":" + i, open = !!K.save.open[id], hh = open ? 36 : 22;
          if (y + hh > VB - 14) return;
          DS.frame(4, y, 312, hh, open ? "y" : "g", open ? "#201800" : "#000");
          DS.sys((open ? "▼ " : "▶ ") + h.t, 10, y + 5, 10, open ? "y" : "w");
          if (open) { DS.sysWrap(h.h, 20, y + 19, 290, 9, "w", 11); any = true; }
          else DS.sys("タッチで見る", 310, y + 6, 8, "g", "right");
          DS.hit("h:" + id, 4, y, 312, hh); y += hh + 2;
        });
        DS.sys(note || "ヒントは かくしてあります．見たいものだけタッチ", 8, VB - 13, 9, "g");
        if (any) { DS.sys("ぜんぶ かくす", 312, VB - 13, 9, "c", "right"); DS.hit("h:hide", 240, VB - 16, 80, 16); }
      },
      tap: function (id) {
        if (id === "h:prev") { gi = (gi + groups.length - 1) % groups.length; follow = false; }
        else if (id === "h:next") { gi = (gi + 1) % groups.length; follow = false; }
        else if (id === "h:hide") { K.save.open = {}; K.persist(); }
        else if (id.indexOf("h:") === 0) { var k = id.slice(2); if (K.save.open[k]) delete K.save.open[k]; else K.save.open[k] = 1; K.persist(); }
      }
    };
  };
  // ---- 歩いた画面の自動地図．o.key(V) → 面のキー，o.cell(V) → [x, y]（画面単位．数えないときは null） ----
  K.mapTab = function (name, o) {
    var lastCell = null;
    return {
      name: name,
      update: function (V) {
        if (!K.playing()) { lastCell = null; return; }
        var c = o.cell(V); if (!c) return;
        var k = o.key(V), m = K.save.seen[k] || (K.save.seen[k] = {}), id = c[0] + "," + c[1];
        // 1 画面ぶんより遠くへ飛んだときは「つながっていない移動」として線を引かない
        if (!m[id]) { m[id] = 1; K.persist(); }
        if (lastCell && lastCell.k === k && lastCell.id !== id) {
          var dx = c[0] - lastCell.c[0], dy = c[1] - lastCell.c[1];
          if (Math.abs(dx) + Math.abs(dy) === 1) { var b = dx === 1 ? 2 : dx === -1 ? 4 : dy === 1 ? 8 : 16; if (!(m[lastCell.id] & b)) { m[lastCell.id] |= b; K.persist(); } }
        }
        lastCell = { k: k, id: id, c: c };
      },
      draw: function (V) {
        var k = o.key(V), m = K.save.seen[k] || {}, ids = Object.keys(m), cur = K.playing() ? o.cell(V) : null;
        K.panel(2, 24, 316, VB - 26, (o.title ? o.title(V) : "") + "  歩いた画面 " + ids.length + (o.total && o.total(V) ? " / " + o.total(V) : ""));
        if (!ids.length) { DS.sys("歩いた画面が ここに描かれていきます", 160, 110, 11, "g", "center"); return; }
        var x0 = 99, x1 = -99, y0 = 99, y1 = -99, pts = ids.map(function (s) { var p = s.split(","); return [+p[0], +p[1], m[s]]; });
        pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
        var nx = x1 - x0 + 1, ny = y1 - y0 + 1, cw = Math.max(6, Math.min(28, Math.floor(300 / nx))), ch = Math.max(6, Math.min(24, Math.floor((VB - 62) / ny)));
        var ox = 160 - (nx * cw >> 1), oy = 42 + ((VB - 62 - ny * ch) >> 1);
        pts.forEach(function (p) {
          var x = ox + (p[0] - x0) * cw, y = oy + (p[1] - y0) * ch, here = cur && cur[0] === p[0] && cur[1] === p[1];
          DS.rect(x, y, cw - 1, ch - 1, here ? (K.blink() ? "y" : "o") : "#285828");
          if (p[2] & 2) DS.rect(x + cw - 1, y + (ch >> 1) - 1, 1, 2, "n");
          if (p[2] & 4) DS.rect(x - 1, y + (ch >> 1) - 1, 1, 2, "n");
          if (p[2] & 8) DS.rect(x + (cw >> 1) - 1, y + ch - 1, 2, 1, "n");
          if (p[2] & 16) DS.rect(x + (cw >> 1) - 1, y - 1, 2, 1, "n");
        });
        if (o.marks) o.marks(V, function (cx, cy, c) { DS.rect(ox + (cx - x0) * cw + (cw >> 1) - 2, oy + (cy - y0) * ch + (ch >> 1) - 2, 4, 4, c); });
        DS.sys("黄色＝いまいる画面　緑＝歩いた画面", 10, VB - 16, 9, "g");
      }
    };
  };
  // ---- きろく ----
  function drawRecord(V) {
    var idx = cfg.recordIdx ? cfg.recordIdx(K) : null, n = idx ? idx.length : cfg.stages.length, two = n > 8, rh = two ? 13 : Math.min(15, Math.floor(104 / n)), rows = two ? Math.ceil(n / 2) : n, total = 0, cur = K.stage();
    var ph = 24 + rows * rh;
    K.panel(4, 25, 312, ph, (cfg.recordTitle ? cfg.recordTitle(K) + "  " : "") + (cfg.stageWord || "面") + "ごとの やられた回数");
    for (var t = 0; t < cfg.stages.length; t++) total += K.save.deaths[t] || 0;
    for (var j0 = 0; j0 < n; j0++) {
      var i = idx ? idx[j0] : j0, col = two ? (j0 >= rows ? 1 : 0) : 0, r = two ? j0 % rows : j0, x = 12 + col * 154, y = 42 + r * rh, d = K.save.deaths[i] || 0, bw = two ? 40 : 110;
      DS.sys(cfg.stages[i], x, y, 10, i === cur ? "y" : i <= K.save.reached ? "w" : "g");
      DS.rect(x + (two ? 84 : 140), y + 3, Math.min(bw, d * 5), 6, "r");
      DS.sys(d + "", x + (two ? 144 : 294), y, 10, d ? "w" : "g", "right");
    }
    var y2 = 27 + ph, extra = [["やられた回数の合計", total]].concat(cfg.record ? cfg.record(K) : []);
    K.panel(4, y2, 312, VB - y2 - 2);
    extra.forEach(function (e, j) { var cx = j % 2, cy = j >> 1; if (y2 + 5 + cy * 13 < VB - 28 || cx === 0) DS.sys(e[0] + "  " + e[1], 12 + cx * 150, y2 + 5 + cy * 13, 10, "w"); });
    DS.frame(232, VB - 26, 82, 22, confirmReset ? "r" : "g");
    DS.sys(confirmReset ? "もう一度で消去" : "記録を消す", 273, VB - 21, 10, confirmReset ? "r" : "g", "center"); DS.hit("reset", 232, VB - 26, 82, 22);
  }
  function update(V, first) {
    var on = cfg.playing(V), s = K.stage();
    if (on) {
      var lv = cfg.lives ? cfg.lives(V) : null, hit = false;
      if (last && lv !== null && (lv === last.lives - 1 || (last.lives === 0 && lv > 0 && last.off))) hit = true;
      if (last && cfg.died && cfg.died(V, last.V)) hit = true;
      if (hit && last.stage >= 0) { K.save.deaths[last.stage]++; K.persist(); if (cfg.onDeath) cfg.onDeath(last.V, K); }
      if (s > K.save.reached) { K.save.reached = s; K.persist(); }
      last = { lives: lv, stage: s >= 0 ? s : (last ? last.stage : -1), off: false, V: JSON.parse(JSON.stringify(V)) };
    } else if (last) last.off = true;
    cfg.tabs.forEach(function (t) { if (t.update) t.update(V, first, K); });
    if (cfg.update) cfg.update(V, first, K);
  }
  K.start = function (c) {
    cfg = c; tab = +(DS.q.get("tab") || 0);
    K.save = DS.load(cfg.key, null) || fresh();
    var f0 = fresh(); for (var k in f0) if (!(k in K.save)) K.save[k] = f0[k];
    var tabs = cfg.tabs.concat([{ name: "きろく", draw: drawRecord }]);
    DS.dbg = function () { return { save: K.save, msg: msg }; };
    DS.start({
      assets: cfg.assets || {}, font: { rows: [], daku: "none" },
      init: function (V) { for (var k in cfg.defaults) if (!(k in V)) V[k] = cfg.defaults[k]; },
      update: update,
      draw: function (g, V) {
        DS.rect(0, 0, W, H, "#000");
        tabs[tab].draw(V, K);
        if (msgT > 0) { msgT--; DS.rect(0, VB - 18, W, 18, "#000"); DS.rect(0, VB - 18, W, 1, "y"); DS.sys(msg, 160, VB - 14, 11, "y", "center"); }
        DS.rect(0, 0, W, 22, "#000"); DS.rect(0, 21, W, 1, "g");
        var x = 6; (cfg.head ? cfg.head(V) : []).forEach(function (h) { DS.sys(h[0], x, 5, 11, h[1] || "w"); x += DS.sysW(h[0], 11) + 12; });
        var n = tabs.length, w = W / n;
        for (var i = 0; i < n; i++) {
          var tx = Math.round(i * w), x2 = Math.round((i + 1) * w), on = i === tab;
          DS.rect(tx, VB, x2 - tx, TAB_H, on ? "#fff" : "#000"); DS.rect(tx, VB, x2 - tx, 1, "#fff"); DS.rect(tx, VB, 1, TAB_H, "#fff"); DS.rect(x2 - 1, VB, 1, TAB_H, "#fff");
          DS.sys(tabs[i].name, (tx + x2) / 2, VB + 7, n > 4 ? 10 : 12, on ? "k" : "w", "center"); DS.hit("tab:" + i, tx, VB, x2 - tx, TAB_H);
        }
      },
      tap: function (id) {
        if (id !== "reset") confirmReset = 0;
        if (!id) return;
        if (id.indexOf("tab:") === 0) tab = +id.slice(4);
        else if (id === "reset") { if (confirmReset) { K.save = fresh(); K.persist(); confirmReset = 0; } else confirmReset = 1; }
        else if (tabs[tab].tap) tabs[tab].tap(id, DS.V, K);
      }
    });
  };
  return K;
})();
