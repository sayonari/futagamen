/* 旅のお話の控え：会話は絵として描かれるので，字の形をそのまま写して残す．場面の絵と，持ち物が増えた・減ったことも（自前アプリのとき．端末の中だけに保存） */
(function () {
  "use strict";
  var KEY = "tomato_ext_v1", s = DS.load(KEY, null), prev = null, candidate = "", stable = 0, pic = { sig: "", n: 0 }, shots = {};
  if (!s || s.version !== 1) s = { version: 1, notes: [], events: [], pin: null };
  if (!s.photo) s.photo = {};
  function keep() { DS.save(KEY, s); }
  function bag(v) { var a = []; for (var i = 0; i < Math.min(12, v.icnt); i++) if (Number.isInteger(v["it" + i])) a.push(v["it" + i]); return a; }
  function capture(v) {
    var tiles = v.exTextTiles, g = v.exGlyphs; if (!Array.isArray(tiles) || tiles.length !== 192 || !Array.isArray(g) || g.length !== 4096) return "";
    if (tiles[2] !== 0x34 || tiles[34] !== 0x36) return "";          // 会話の枠に決まって並ぶタイルのときだけ（メニューやタイトルを写さない）
    var t = "", ink = 0; for (var row = 0; row < 6; row++) for (var y = 0; y < 8; y++) for (var col = 2; col < 30; col++) { var a = tiles[row * 32 + col] * 16, b = g[a + y] | g[a + y + 8]; if (b) ink++; t += ("0" + b.toString(16)).slice(-2); }
    return ink > 20 ? t : "";
  }
  function photo(v) {                         // 額ぶちの中の絵（16×14 マス）．描き終わって落ち着いてから 1 枚
    if (!Array.isArray(v.exNT) || !Array.isArray(v.exCHR) || !(v.icnt > 0)) { pic.n = 0; return; }
    var a = v.exNT, h = 7, i, x, y, key = String(v.chap * 256 + v.loc); if (a[2 * 32 + 6] === a[10 * 32 + 12]) return;
    for (y = 4; y < 18; y++) for (x = 8; x < 24; x++) h = (h * 31 + a[y * 32 + x]) >>> 0; for (i = 0; i < 4096; i += 3) h = (h * 31 + v.exCHR[i]) >>> 0; for (i = 0; i < 16; i++) h = (h * 31 + (v.exPal || [])[i]) >>> 0;
    if (key + h !== pic.sig) { pic = { sig: key + h, n: 0 }; return; } if (++pic.n !== 6 || (s.photo[key] || {}).h === h) return;
    var c = DK.snap(a, v.exCHR, v.exPal, 8, 4, 16, 14); if (!c) return; shots[key] = c; if (c.toDataURL) { s.photo[key] = { h: h, u: c.toDataURL("image/png") }; keep(); }
  }
  window.EXT = {
    s: s, keep: keep,
    photo: function (k) { if (shots[k]) return shots[k]; var p = s.photo[k]; if (!p || !p.u) return null; var im = new Image(); im.src = p.u; return (shots[k] = im); },
    clear: function () { s.notes = []; s.events = []; s.pin = null; s.photo = {}; shots = {}; pic = { sig: "", n: 0 }; keep(); },
    // 返り値：新しい話を写したら "note"，持ち物が増えたら "item"
    update: function (v, first) {
      if (!DS.ext) { prev = null; return null; } if (first) prev = null; var p = prev, ev = null; if (!p) { candidate = ""; stable = 0; }
      var b = v.icnt > 0 ? capture(v) : "", tag = v.chap + ":" + v.loc;
      if (b) { var sig = tag + ":" + b; if (sig === candidate) stable++; else { candidate = sig; stable = 0; } if (stable === 4 && !s.notes.some(function (n) { return n.tag === tag && n.bits === b; })) { s.notes.unshift({ tag: tag, bits: b }); while (s.notes.length > 40) { for (var q = s.notes.length - 1; q > 0 && s.notes[q].f; q--); s.notes.splice(q || s.notes.length - 1, 1); } keep(); ev = "note"; } }
      else { candidate = ""; stable = 0; }
      if (p && v.icnt > 0 && p.icnt > 0 && v.chap === p.chap) {
        var now = bag(v), n0 = s.events.length; now.filter(function (i) { return p.bag.indexOf(i) < 0; }).forEach(function (i) { s.events.unshift({ item: i, at: v.chap * 256 + v.loc, got: true }); ev = "item"; }); p.bag.filter(function (i) { return now.indexOf(i) < 0; }).forEach(function (i) { s.events.unshift({ item: i, at: v.chap * 256 + v.loc, got: false }); });
        if (s.events.length !== n0) { s.events = s.events.slice(0, 24); keep(); }
      }
      photo(v); prev = { icnt: v.icnt, chap: v.chap, bag: bag(v) }; return ev;
    }
  };
})();
