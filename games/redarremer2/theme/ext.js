/* 旅の記憶のもと：通った場所，飛んで着地したときの翼の残り，ゲームが教えてくれた「あくまのすうじ」（自前アプリのとき） */
(function () {
  "use strict";
  var KEY = "redarremer2_ext_v1", s = DS.load(KEY, null), prev = null, air = false, lowest = 95, current = null;
  if (!s || s.version !== 1) s = { version: 1, landings: [], route: [], pw: [] };
  function keep() { DS.save(KEY, s); }
  function active(v) { return v.hpmax >= 3 && v.hpmax <= 16 && v.magic < 5; }
  function label(v) { return v.room === 0 ? "フィールド" : v.room === 1 ? "町" : v.room === 2 ? "建物" : v.room === 25 ? "石の塔" : v.room === 26 ? "荒野" : "魔境"; }      // 面の名前はゲームに出ないので，見た目で付けた呼び名
  window.EXT = {
    s: s, label: label,
    update: function (v, first) {
      if (!DS.ext) { prev = null; return null; } var p = first ? null : prev, ev = null; if (!p) { air = false; lowest = 95; }
      if (active(v)) {
        var k = v.room + ":" + (Array.isArray(v.exMap) ? v.exMap.join("-") : ""); if (current !== k) { current = k; air = false; lowest = 95; }
        if (v.exExit === 0 && (!s.route.length || s.route[0].key !== k)) { s.route.unshift({ key: k, name: label(v), room: v.room }); s.route = s.route.slice(0, 32); keep(); }
        if (v.room >= 3 && v.hp > 0) { if (v.fly < 95) { air = true; lowest = Math.min(lowest, v.fly); } if (p && air && v.fly === 95 && p.fly < 95) { s.landings.unshift({ room: v.room, left: lowest }); s.landings = s.landings.slice(0, 6); air = false; lowest = 95; keep(); ev = "land"; } } else { air = false; lowest = 95; }
      }
      var pw = v.exPassword; if (active(v) && Array.isArray(pw) && pw.length === 16 && pw[15] === 255 && pw.slice(0, 15).every(function (n) { return n <= 9; })) { var w = pw.slice(0, 8).join("") + "-" + pw.slice(8, 15).join(""); if (!s.pw.length || s.pw[0] !== w) { s.pw.unshift(w); s.pw = s.pw.slice(0, 6); keep(); } }
      prev = { fly: v.fly }; return ev;
    }
  };
})();
