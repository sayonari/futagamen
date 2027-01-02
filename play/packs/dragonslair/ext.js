/* しくじり帳のもと：場面（$05A9），その中の位置，金貨，武器，場面の写真（自前アプリのとき） */
(function () {
  "use strict";
  var KEY = "dragonslair_ext_v1", s = DS.load(KEY, null), last = null, pic = { sig: "", n: 0 }, shots = {};
  if (!s || s.version !== 1) s = { version: 1, stages: {}, trail: [] };
  function keep() { DS.save(KEY, s); }
  function lives(v) { return v.l1 >= 246 && v.l1 <= 255 && v.l0 >= 246 && v.l0 <= 255 ? (v.l1 - 246) * 10 + v.l0 - 246 : -1; }
  function active(v) { return lives(v) >= 0 && v.en > 0 && v.en <= 39 && v.exStage >= 0 && v.exStage < 9; }
  function x(v) { return Array.isArray(v.exWorldX) ? v.exWorldX[0] + v.exWorldX[1] * 256 : v.x; }
  function gold(v) { var h = v.exHud; if (!Array.isArray(h) || h.length !== 256) return null; var a = h.slice(184, 187); return a.every(function (n) { return n >= 10 && n <= 19; }) ? (a[0] - 10) * 100 + (a[1] - 10) * 10 + a[2] - 10 : null; }
  function photo(v, k) {
    var a = v.exNT, n = 0, h = k, i; if (!Array.isArray(a) || !Array.isArray(v.exCHR)) return; for (i = 256; i < 960; i++) if (a[i] !== a[256]) n++; for (i = 0; i < 16; i++) h += "," + (v.exPal || [])[i];      // 水面や火が動くので，並びの変化は見ない．絵が十分に出ていて配色が落ち着いたら撮る
    if (n < 160 || h !== pic.sig) { pic = { sig: h, n: 0 }; return; } if (++pic.n !== 6 && pic.n % 100) return; var c = DK.snap(a, v.exCHR, v.exPal, 0, 8, 32, 22); if (!c) return; shots[k] = c; if (c.toDataURL) DS.save("dragonslair_ph_" + k, c.toDataURL("image/png"));
  }
  window.EXT = {
    s: s, keep: keep, active: active, x: x, gold: gold, last: function () { return last; },
    photo: function (k) { if (k in shots) return shots[k]; var u = DS.load("dragonslair_ph_" + k, null); if (!u) return (shots[k] = null); var im = new Image(); im.src = u; return (shots[k] = im); },
    update: function (v, first) {
      if (!DS.ext) { last = null; return; } if (first) last = null;
      if (last && lives(v) >= 0 && lives(v) === last.lives - 1) { var r = s.stages[last.k]; if (r) { r.deaths++; r.spots.unshift({ x: last.x, energy: last.en <= 2 }); r.spots = r.spots.slice(0, 40); last.lives = lives(v); keep(); } }
      if (active(v)) {
        var k = "" + v.exStage, g = gold(v); if (!s.stages[k]) { s.stages[k] = { deaths: 0, spots: [], marks: [], maxX: 0, maxGold: 0 }; keep(); }
        r = s.stages[k]; if (x(v) > r.maxX) { r.maxX = x(v); keep(); } if (g !== null && g > r.maxGold) { r.maxGold = g; keep(); }
        if (!s.trail.length || s.trail[0] !== k) { s.trail.unshift(k); s.trail = s.trail.slice(0, 24); keep(); }
        last = { k: k, x: x(v), en: v.en, lives: lives(v) }; photo(v, k + "." + (x(v) >> 8));
      }
    },
    mark: function (v) { if (!active(v)) return false; var r = s.stages["" + v.exStage]; if (!r) return false; var X = x(v), n = r.marks.filter(function (a) { return Math.abs(a - X) > 8; }); if (n.length === r.marks.length) n.push(X); r.marks = n.slice(-24); keep(); return true; }
  };
})();
