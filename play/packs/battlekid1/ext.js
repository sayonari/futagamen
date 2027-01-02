/* とりでの地図のもと：部屋の位置（$39＝縦．1 部屋で 2 進む，$3A＝横），やられた回数，ゲームオーバー画面の合言葉，部屋の写真（自前アプリのとき） */
(function () {
  "use strict";
  var KEY = "battlekid1_ext_v1", s = DS.load(KEY, null), prev = null, lastRoom = null, lastDeaths = 0, pic = { sig: "", n: 0 }, shots = {};
  if (!s || s.version !== 1) s = { version: 1, rooms: {}, links: {}, pw: [] };
  function keep() { DS.save(KEY, s); }
  function play(v) { return v.exMode === 0x24 && v.hp > 0 && v.hp <= v.hpmax && v.exX < 128 && v.exY < 128; }
  function key(v) { return v.exX + "," + v.exY; }
  function dc(v) { return Array.isArray(v.exDeaths) ? v.exDeaths[0] + v.exDeaths[1] * 256 : 0; }
  function room(k) { return s.rooms[k] || (s.rooms[k] = { d: 0, mark: 0 }); }
  function photo(v, k) {                       // 部屋に入って絵が落ち着いたら 1 枚．部屋ごとに分けて端末の中に残す
    var a = v.exNT, h = 7, i; if (!Array.isArray(a) || !Array.isArray(v.exCHR)) return;
    for (i = 192; i < 1024; i++) h = (h * 31 + a[i]) >>> 0; for (i = 0; i < 16; i++) h = (h * 31 + (v.exPal || [])[i]) >>> 0;
    if (k + h !== pic.sig) { pic = { sig: k + h, n: 0 }; return; } if (++pic.n !== 5) return;
    var c = DK.snap(a, v.exCHR, v.exPal, 0, 6, 32, 24); if (!c) return; var t = DK.mk(128, 96), g = t.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, 128, 96); shots[k] = t; if (t.toDataURL) DS.save("battlekid1_ph_" + k, t.toDataURL("image/png"));
  }
  window.EXT = {
    s: s, keep: keep, play: play, dc: dc, room: function () { return lastRoom; },
    photo: function (k) { if (k in shots) return shots[k]; var u = DS.load("battlekid1_ph_" + k, null); if (!u) return (shots[k] = null); var im = new Image(); im.src = u; return (shots[k] = im); },
    // 返り値："room"（新しい部屋）・"dead"・"pw"
    update: function (v, first) {
      if (!DS.ext) { prev = null; return null; } if (first || !prev) lastRoom = first || !prev ? null : lastRoom;
      var ev = null, dirty = false, k = key(v), on = play(v), p = first ? null : prev;
      if (p && dc(v) === p.dc + 1 && lastRoom) { room(lastRoom).d++; dirty = true; ev = "dead"; }
      if (on) {
        if (!s.rooms[k]) { room(k); dirty = true; ev = "room"; }
        if (lastRoom && lastRoom !== k && dc(v) === lastDeaths) { var a = lastRoom.split(","), dx = Math.abs(v.exX - (+a[0])), dy = Math.abs(v.exY - (+a[1])) / 2; if (dx + dy === 1) { s.links[lastRoom + ">" + k] = 1; dirty = true; } }
        lastRoom = k; lastDeaths = dc(v); photo(v, k);
      }
      if (v.exMode === 0x26 && Array.isArray(v.exPassword) && v.exPassword.length === 10) {
        var chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.#!?", word = ""; v.exPassword.forEach(function (b) { word += chars[b - 16] || ""; });
        if (word.length === 10 && (!s.pw.length || s.pw[0].word !== word)) { s.pw.unshift({ word: word, deaths: dc(v), at: lastRoom }); s.pw = s.pw.slice(0, 8); dirty = true; ev = "pw"; }
      }
      if (dirty) keep(); prev = { dc: dc(v) }; return ev;
    }
  };
})();
