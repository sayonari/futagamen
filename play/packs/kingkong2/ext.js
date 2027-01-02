/* 大地図のもと：部屋（$4B．上位 4 ビットが縦，下位が横），くぐった扉，鍵の数，部屋の写真（自前アプリのとき） */
(function () {
  "use strict";
  var KEY = "kingkong2_ext_v1", s = DS.load(KEY, null), prev = null, last = null, candidate = "", stable = 0, pic = { sig: "", n: 0 }, shots = {};
  if (!s || s.version !== 1) s = { version: 1, rooms: {}, links: [], keys: [], boss: {} };
  function keep() { DS.save(KEY, s); }
  function valid(v) { return v.world <= 9 && v.lives <= 9 && (v.lh > 0 || v.ll > 0) && Number.isInteger(v.exRoom); }
  function key(v) { return v.world + ":" + v.exRoom; }
  function photo(v, k) {
    var a = v.exNT, h = 7, i; if (!Array.isArray(a) || !Array.isArray(v.exCHR)) return; for (i = 0; i < 1024; i++) h = (h * 31 + a[i]) >>> 0; for (i = 0; i < 16; i++) h = (h * 31 + (v.exPal || [])[i]) >>> 0;
    if (k + h !== pic.sig) { pic = { sig: k + h, n: 0 }; return; } if (++pic.n !== 5) return;
    var c = DK.snap(a, v.exCHR, v.exPal, 0, 0, 32, 28); if (!c) return; var t = DK.mk(128, 112), g = t.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, 128, 112); shots[k] = t; if (t.toDataURL) DS.save("kingkong2_ph_" + k, t.toDataURL("image/png"));
  }
  window.EXT = {
    s: s, keep: keep, valid: valid, key: key,
    photo: function (k) { if (k in shots) return shots[k]; var u = DS.load("kingkong2_ph_" + k, null); if (!u) return (shots[k] = null); var im = new Image(); im.src = u; return (shots[k] = im); },
    // 返り値："door"・"key"・"room"
    update: function (v, first) {
      if (!DS.ext) { prev = null; return null; } var p = first ? null : prev, ev = null;
      if (!p) { last = null; candidate = ""; stable = 0; }
      if (!valid(v)) { candidate = ""; stable = 0; prev = { keys: v.exKeys }; return null; }
      var k = key(v); if (candidate === k) stable++; else { candidate = k; stable = 0; }
      if (stable >= 2) {
        if (!s.rooms[k]) { s.rooms[k] = 1; keep(); ev = "room"; }
        if (last && last.k !== k && last.lives === v.lives && last.world !== v.world) { var edge = last.k + ">" + k; if (!s.links.some(function (a) { return a.edge === edge; })) { s.links.unshift({ edge: edge, from: last.k, to: k, x: last.x, y: last.y }); s.links = s.links.slice(0, 80); keep(); ev = "door"; } }
        last = { k: k, world: v.world, lives: v.lives, x: v.exX, y: v.exY }; photo(v, k);
      }
      if (p && v.exKeys === p.keys + 1) { s.keys.unshift({ place: k, count: v.exKeys }); s.keys = s.keys.slice(0, 16); keep(); ev = "key"; }
      prev = { keys: v.exKeys }; return ev;
    }
  };
})();
