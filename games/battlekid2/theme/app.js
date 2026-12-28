/* Battle Kid 2 - Mountain of Torment 2画面目（土台は kit.js）
 * 部屋の位置（横 rx，縦 ry）を読んで，歩いた部屋を自動で地図にする．やられた回数はゲーム自身の数（dc）が増えたときに，直前にいた部屋へ足す． */
window.BK_CFG = {
  key: "battlekid2_ds", title: "Battle Kid 2", world: "マウンテン全体",
  defaults: { rx: 0, ry: 0, hp: 0, dc: 0, p0: 0, p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0, p8: 0, p9: 0 },
  // 体力 0 で，パスワードの字が入っている＝ゲームオーバー画面（タイトルでは字が入っていない）
  over: function (V) { return V.hp === 0 && V.p0 >= 16; },
  maxHp: function (V) { return 1; },
  // 部屋の呼び名：メモリの値そのまま（横-縦）．ゲーム画面右上の座標表示との対応は確かめられていない
  label: function (x, y) { return "部屋 " + x + "-" + y; }
};
(function () {
  "use strict";
  var K = KIT, CFG = window.BK_CFG, VB;
  var GRID = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.#!?";
  function playing(V) { return V.hp > 0 && V.hp <= 9 && !over(V); }
  function over(V) { return CFG.over(V); }
  function rid(V) { return V.rx + "," + V.ry; }
  function deaths(V) { return V.dc; }
  function pw(V) {
    var s = "";
    for (var i = 0; i < 10; i++) { var c = V["p" + i] - 16; if (c < 0 || c >= GRID.length) return ""; s += GRID[c]; }
    return s;
  }
  function room(id) { return K.save.rooms[id] || (K.save.rooms[id] = { d: 0, c: 0 }); }
  function heat(d) { return d === 0 ? "#285828" : d < 3 ? "#806800" : d < 8 ? "#a04000" : "#c01010"; }
  function ranking() {
    return Object.keys(K.save.rooms).map(function (id) { return [id, K.save.rooms[id].d]; }).filter(function (e) { return e[1] > 0; })
      .sort(function (a, b) { return b[1] - a[1]; });
  }
  var YS = 2;   // 縦位置の値の刻み（1 部屋ぶん）
  var lastRoom = null, sel = null, prevDc = -1, lastPlay = null;
  var mapTab = {
    name: "ちず",
    update: function (V) {
      if (!playing(V)) { lastRoom = null; return; }
      var id = rid(V), r = room(id), dirty = false;
      if (!r.s) { r.s = 1; dirty = true; }
      if (lastRoom && lastRoom.id !== id) {
        var dx = V.rx - lastRoom.x, dy = V.ry - lastRoom.y;
        dy = dy / YS;   // 縦位置の値は 1 部屋で 2 ずつ変わる（実プレイで判明．2026-12-27）
        if (Math.abs(dx) + Math.abs(dy) === 1) {
          var b = dx === 1 ? 2 : dx === -1 ? 4 : dy === 1 ? 8 : 16, p = room(lastRoom.id);
          if (!(p.c & b)) { p.c |= b; dirty = true; }
        }
      }
      lastRoom = { id: id, x: V.rx, y: V.ry };
      if (dirty) K.persist();
    },
    draw: function (V) {
      var ids = Object.keys(K.save.rooms), cur = playing(V) ? rid(V) : null, total = 0;
      ids.forEach(function (id) { total += K.save.rooms[id].d; });
      K.panel(2, 24, 316, VB - 26, "歩いた部屋 " + ids.length + "　　地図の上でやられた回数 " + total);
      if (!ids.length) { DS.sys("歩いた部屋が ここに描かれていきます", 160, 110, 11, "g", "center"); return; }
      var x0 = 999, x1 = -999, y0 = 999, y1 = -999, pts = ids.map(function (s) { var p = s.split(","); return [+p[0], +p[1], K.save.rooms[s], s]; });
      pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      var nx = x1 - x0 + 1, ny = (y1 - y0) / YS + 1, cw = Math.max(5, Math.min(26, Math.floor(304 / nx))), ch = Math.max(5, Math.min(20, Math.floor((VB - 74) / ny)));
      var ox = 160 - (nx * cw >> 1), oy = 42 + ((VB - 74 - ny * ch) >> 1);
      pts.forEach(function (p) {
        var x = ox + (p[0] - x0) * cw, y = oy + Math.round((p[1] - y0) / YS * ch), here = p[3] === cur, r = p[2];
        DS.rect(x, y, cw - 1, ch - 1, heat(r.d));
        if (here) { DS.rect(x, y, cw - 1, ch - 1, K.blink() ? "y" : "w"); DS.rect(x + 1, y + 1, cw - 3, ch - 3, heat(r.d)); }
        if (p[3] === sel) DS.frame(x - 1, y - 1, cw + 1, ch + 1, "c", "rgba(0,0,0,0)");
        if (r.c & 2) DS.rect(x + cw - 1, y + (ch >> 1) - 1, 1, 2, "n");
        if (r.c & 4) DS.rect(x - 1, y + (ch >> 1) - 1, 1, 2, "n");
        if (r.c & 8) DS.rect(x + (cw >> 1) - 1, y + ch - 1, 2, 1, "n");
        if (r.c & 16) DS.rect(x + (cw >> 1) - 1, y - 1, 2, 1, "n");
        if (r.d && cw >= 14 && ch >= 11) DS.sys(r.d > 99 ? "99+" : r.d + "", x + (cw >> 1), y + ((ch - 10) >> 1), 9, "w", "center");
        DS.hit("room:" + p[3], x, y, cw, ch);
      });
      var s = sel && K.save.rooms[sel] ? sel : cur, y2 = VB - 30;
      if (s) { var q = s.split(","); DS.sys((s === cur ? "いまの部屋 " : "えらんだ部屋 ") + CFG.label(+q[0], +q[1]) + "　やられた回数 " + K.save.rooms[s].d, 10, y2, 10, "y"); }
      DS.rect(10, VB - 15, 8, 8, heat(0)); DS.sys("0", 21, VB - 16, 9, "g"); DS.rect(34, VB - 15, 8, 8, heat(1)); DS.sys("1〜2", 45, VB - 16, 9, "g");
      DS.rect(74, VB - 15, 8, 8, heat(3)); DS.sys("3〜7", 85, VB - 16, 9, "g"); DS.rect(114, VB - 15, 8, 8, heat(8)); DS.sys("8回〜", 125, VB - 16, 9, "g");
      DS.sys("部屋をタッチで回数を見る", 312, VB - 16, 9, "g", "right");
    },
    tap: function (id) { if (id.indexOf("room:") === 0) { var k = id.slice(5); sel = sel === k ? null : k; } }
  };
  var statTab = {
    name: "じょうたい",
    draw: function (V) {
      var on = playing(V), hp = on ? V.hp : 0;
      K.panel(2, 24, 156, 44, "体力");
      K.hearts(12, 44, hp, Math.max(hp, CFG.maxHp(V)), hp <= 1 && K.blink() ? "y" : "r", 2);
      K.panel(162, 24, 156, 44, "総やられ回数（ゲームの数え）");
      DS.sys(deaths(V) + "", 310, 42, 18, "w", "right");
      K.panel(2, 70, 316, 40, "いまの部屋");
      DS.sys(on ? CFG.label(V.rx, V.ry) : "――", 12, 88, 14, "y");
      var r = on ? K.save.rooms[rid(V)] : null;
      DS.sys("この部屋でやられた回数  " + (r ? r.d : 0), 310, 90, 11, r && r.d ? "o" : "g", "right");
      K.panel(2, 112, 316, 56, "あぶない部屋（やられた回数の多い順）");
      var rk = ranking().slice(0, 6);
      if (!rk.length) DS.sys("まだ やられていません", 12, 134, 11, "g");
      rk.forEach(function (e, i) {
        var q = e[0].split(","), x = 12 + (i % 3) * 102, y = 130 + (i / 3 | 0) * 17;
        DS.rect(x, y + 2, 8, 8, heat(e[1])); DS.sys(CFG.label(+q[0], +q[1]) + "  " + e[1] + "回", x + 12, y, 10, "w");
      });
      K.panel(2, 170, 316, VB - 172, "パスワードの控え（ゲームオーバー画面で自動で写す）");
      var ps = K.save.pw;
      if (!ps.length) DS.sys("まだありません", 12, 190, 11, "g");
      ps.slice(0, 2).forEach(function (p, i) { DS.sys(p.p, 12, 187 + i * 13, 12, i ? "g" : "y"); DS.sys("やられ " + p.d + " 回目", 310, 188 + i * 13, 10, "g", "right"); });
    }
  };
  K.start({
    key: CFG.key, stageWord: "場所",
    defaults: CFG.defaults,
    stages: [CFG.world],
    stage: function () { return 0; },
    playing: playing,
    lives: null,
    died: function (V, last) { return deaths(V) === deaths(last) + 1; },
    fresh: function () { return { rooms: {}, pw: [] }; },
    head: function (V) {
      if (!playing(V)) return [[CFG.title, "y"], over(V) ? ["ゲームオーバー", "r"] : ["", "w"]];
      return [[CFG.label(V.rx, V.ry), "c"], ["体力 " + V.hp, V.hp <= 1 ? "r" : "w"], ["やられ " + deaths(V), "y"]];
    },
    update: function (V, first, K) {
      VB = K.VB;
      // やられた回数（ゲームの数え）が 1 増えたら，直前にプレイしていた部屋へ足す（ゲームオーバー画面の間に増えるので，その場で数える）
      if (!first && prevDc >= 0 && V.dc === prevDc + 1 && lastPlay) { room(lastPlay.id).d++; K.persist(); K.say("やられた！ " + CFG.label(lastPlay.x, lastPlay.y), 60); }
      prevDc = V.dc; if (playing(V)) lastPlay = { id: rid(V), x: V.rx, y: V.ry };
      var p = pw(V);        // ゲームオーバー画面で作られ，コンティニュー後もメモリに残る
      if (p && (!K.save.pw.length || K.save.pw[0].p !== p)) { K.save.pw.unshift({ p: p, d: deaths(V) }); K.save.pw = K.save.pw.slice(0, 5); K.persist(); }
    },
    record: function (K) {
      var n = Object.keys(K.save.rooms).length, rk = ranking(), out = [["歩いた部屋", n]];
      if (rk.length) { var q = rk[0][0].split(","); out.push(["いちばん あぶない部屋", CFG.label(+q[0], +q[1]) + "（" + rk[0][1] + "回）"]); }
      return out;
    },
    tabs: [mapTab, statTab]
  });
  VB = K.VB;
  DS.dbg = function () { return { save: K.save }; };
})();
