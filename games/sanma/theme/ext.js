/* 証言の控え：上画面に出た会話の枠だけを読んで書きとめる（ゲームで見た文章のほかは手帳へ入れない）．持ち物の増減と，場面・地図の写真も（自前アプリのとき） */
(function () {
  "use strict";
  var H = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん", KEY = "sanma_ext_v1";
  var s = DS.load(KEY, null), prev = null, candidate = "", stable = 0, pic = { sig: "", n: 0 }, shots = {};
  if (!s || s.version !== 1) s = { version: 1, notes: [], events: [], pin: null };
  if (!s.photo) s.photo = {};
  function keep() { DS.save(KEY, s); }
  function decode(a) {
    if (!Array.isArray(a) || a.length !== 224) return "";
    var lines = [], extra = { 48: "っ", 49: "ゃ", 50: "ゅ", 51: "ょ", 54: "！", 55: "？", 56: "、", 57: "。", 61: "ー", 62: "…", 63: " ", 110: "ッ", 111: "ャ" };
    for (var row = 1; row <= 5; row += 2) {
      var line = ""; for (var x = 7; x < 30; x++) {
        var c = a[row * 32 + x], mark = a[(row - 1) * 32 + x], ch = extra[c];
        if (ch === undefined) ch = c < H.length ? H[c] : c >= 64 && c < 64 + H.length ? String.fromCharCode(H.charCodeAt(c - 64) + 96) : c >= 0xf0 && c <= 0xf9 ? String(c - 0xf0) : "□";
        if (mark === 46 || mark === 47) ch = (ch + (mark === 46 ? "゙" : "゚")).normalize("NFC"); line += ch;
      } lines.push(line.trim());
    } return lines.filter(Boolean).join("\n");
  }
  // 場面（18×16 マス）と地図（32×28 マス）の写真．絵が落ち着いてから 1 枚撮り，端末の中に残す
  function photo(v) {
    var key = v.bank === 4 && v.place ? "p" + v.place : v.bank === 1 ? ({ 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 35: 1 }[v.place] ? "mapB" : "mapA") : null; if (!key || !Array.isArray(v.exNT)) { pic.n = 0; return; }
    var a = v.exNT, h = 7, i, x, y, Y1 = key[0] === "p" ? 20 : 28, X0 = key[0] === "p" ? 2 : 0, X1 = key[0] === "p" ? 20 : 32, Y0 = key[0] === "p" ? 4 : 0;
    for (y = Y0; y < Y1; y++) for (x = X0; x < X1; x++) h = (h * 31 + a[y * 32 + x]) >>> 0; for (i = 0; i < 16; i++) h = (h * 31 + (v.exPal || [])[i]) >>> 0;
    var sig = key + h; if (sig !== pic.sig) { pic = { sig: sig, n: 0 }; return; } if (++pic.n !== 4 || (s.photo[key] || {}).h === h) return;
    var c = DK.snap(a, v.exCHR, v.exPal, X0, Y0, X1 - X0, Y1 - Y0); if (!c) return; shots[key] = c;
    if (c.toDataURL) { s.photo[key] = { h: h, u: c.toDataURL("image/png") }; keep(); }
  }
  window.EXT = {
    s: s, keep: keep,
    photo: function (key) { if (shots[key]) return shots[key]; var p = s.photo[key]; if (!p || !p.u) return null; var im = new Image(); im.src = p.u; shots[key] = im; return im; },
    clear: function () { s.notes = []; s.events = []; s.pin = null; s.photo = {}; shots = {}; pic = { sig: "", n: 0 }; keep(); },
    // 返り値：新しい証言を書きとめたら true
    update: function (v, first) {
      if (!DS.ext) { prev = null; return false; } if (first) prev = null; var p = prev, added = false;
      if (!p) { candidate = ""; stable = 0; }
      var t = v.bank === 4 ? decode(v.exText) : "", tag = v.place + ":" + v.who + ":" + v.exMsgBank + ":" + v.exMsg;
      if (t && t.indexOf("□") < 0) {
        var sig = tag + ":" + t; if (sig === candidate) stable++; else { candidate = sig; stable = 0; }
        if (stable === 3 && !s.notes.some(function (n) { return n.place === v.place && n.text === t; })) {
          var note = { place: v.place, who: v.who, text: t, tag: tag };
          if (s.notes[0] && s.notes[0].tag === tag && t.indexOf(s.notes[0].text) === 0) { note.f = s.notes[0].f; s.notes[0] = note; } else s.notes.unshift(note);
          while (s.notes.length > 60) { for (var q = s.notes.length - 1; q > 0 && s.notes[q].f; q--); s.notes.splice(q || s.notes.length - 1, 1); } keep(); added = true;      // あふれたら，ふせんの無い古いものから外す
        }
      } else { candidate = ""; stable = 0; }
      if (p && v.bank !== 0 && p.bank !== 0) { var before = p.inv1 | (p.inv2 << 8), now = v.inv1 | (v.inv2 << 8); for (var i = 0; i < 16; i++) if ((before ^ now) & (1 << i)) { s.events.unshift({ place: v.place, item: i, got: !!(now & (1 << i)) }); s.events = s.events.slice(0, 24); keep(); } }
      photo(v); prev = { bank: v.bank, inv1: v.inv1, inv2: v.inv2 }; return added;
    }
  };
})();
