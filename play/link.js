// 下画面のプログラム（lib/ds.js，any.html）が使う口 window.emulink のブラウザ版．各ページのいちばん先に読み込む．GPLv3
//   書き込み・ボタン・値の受け取りは，Worker と MessagePort で直接やりとりする．親の窓とは，始まりのあいさつと記録（localStorage の代わり）だけ．
(function () {
  "use strict";
  var host = null; try { host = parent !== window && parent.FG || null; } catch (e) {}
  if (!host) return;
  var me = host.hello(window); if (!me) return;
  var port = null, wait = [], last = null, up = false, isFirst = true, mem = [], subs = [], full = null, askFull = false, q = [], asked = false, reads = {}, rid = 0;
  // ---- 記録：ゲームごとに分け，親の窓が IndexedDB へ書く ----
  var rec = me.rec, ls = { getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(rec, k) ? rec[k] : null; }, setItem: function (k, v) { rec[String(k)] = String(v); host.recChanged(me.ses); }, removeItem: function (k) { delete rec[String(k)]; host.recChanged(me.ses); }, clear: function () { for (var k in rec) delete rec[k]; host.recChanged(me.ses); }, key: function (i) { var a = Object.keys(rec); return i < a.length ? a[i] : null; } };
  Object.defineProperty(ls, "length", { get: function () { return Object.keys(rec).length; } });
  try { Object.defineProperty(window, "localStorage", { configurable: true, get: function () { return ls; } }); } catch (e) {}
  try { Object.defineProperty(navigator, "language", { configurable: true, get: function () { return me.lang === "ja" ? "ja" : "en"; } }); } catch (e) {}      // any.html は端末の言語を見る．設定のことばに合わせる
  function post(m) { if (port) port.postMessage(m); else wait.push(m); }
  function b64(a) { var s = ""; for (var i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }
  function deliver(v, f) { if (window.updateData) window.updateData(b64(new TextEncoder().encode(JSON.stringify({ isConnected: true, values: v }))), f); }
  function got(d) {
    if (d.v) { if (d.mem && d.mem.length) mem = d.mem; if (!up) { last = d.v; return; } deliver(d.v, isFirst || d.first); isFirst = false; }
    else if (d.rd) { var f = reads[d.rd]; delete reads[d.rd]; if (f) f(d.b); }
    else if (d.am) { asked = false; if (d.full) { full = d.am; askFull = false; } else if (!askFull && !full) q.push(d.am); }
  }
  addEventListener("message", function (e) { if (e.source !== host.win && e.origin !== location.origin || !e.data || !e.data.fgPort) return; port = e.data.fgPort; port.onmessage = function (m) { got(m.data); }; wait.splice(0).forEach(function (m) { port.postMessage(m); }); if (subs.length) port.postMessage({ subs: subs }); });
  addEventListener("load", function () { up = true; if (last) { deliver(last, true); isFirst = false; } });      // 読み終わるまでは最新の値だけ控える（Android の onPageFinished と同じ）
  // peek はその場で値を返す約束．使う範囲を届けておいてもらい，その写しから返す（はじめて頼まれた範囲は，次から届く）
  function sub(a, n) { for (var i = 0; i < subs.length; i++) if (a >= subs[i][0] && a + n <= subs[i][0] + subs[i][1]) return; subs.push([a, n]); if (port) port.postMessage({ subs: subs }); }
  if (me.map) { sub(0, 0x800); sub(0x6000, 0x2000); }
  function poke(list) { list.forEach(function (w) { mem.forEach(function (m) { var i = w[0] - m[0]; if (i >= 0 && i < m[1].length) m[1][i] = w[1]; }); }); }
  window.emulink = {
    write: function (addr, size, val) { if (size < 1 || size > 4) return; var l = []; for (var i = 0; i < size; i++) l.push([addr + i, val >> 8 * i & 255]); poke(l); post({ w: l }); },
    writes: function (json) { if (!json || json.length > 1 << 20) return; var a; try { a = JSON.parse(json); } catch (e) { return; } a = a.map(function (w) { return [w[0] | 0, w[1] & 255]; }); poke(a); post({ w: a }); },      // 1回ぶんは1通で送る＝必ず同じコマの頭に入る
    press: function (mask, frames) { post({ press: [mask, frames] }); },
    pad: function (mask) { post({ pad: mask }); },
    peek: function (addr, len) { len = Math.max(1, Math.min(0x4000, len | 0)); sub(addr, len); for (var i = 0; i < mem.length; i++) { var m = mem[i], o = addr - m[0]; if (o >= 0 && o + len <= m[1].length) return b64(m[1].subarray(o, o + len)); } return b64(new Uint8Array(len)); },
    read: function (addr, len, cb) { reads[++rid] = cb; post({ rd: [rid, addr, len] }); },      // 1回だけ読む．答えは少しあとに届く（ds.js の DS.read が使う）
    info: function () { return JSON.stringify(me.info || {}); },
    automap: function (f) {
      if (!me.map) return "";
      if (f) { if (full) { var d = full; full = null; q = []; return b64(d); } if (!askFull) { askFull = true; q = []; post({ am: 1 }); } return ""; }
      if (!asked) { asked = true; post({ am: 0 }); } return q.length ? b64(q.shift()) : "";
    },
    automapDo: function (op, id) { post({ do: [op, id] }); },
    lang: function () { return me.lang; }, buzz: function (ms) { host.buzz(ms); }, log: function (s) { console.log("[下画面] " + s); }
  };
  if (!me.map) delete window.emulink.automap;
  // ---- 操作：下画面に焦点があっても，キーはゲームへ ----
  function key(e) { var t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return; if (host.key(e, e.type === "keydown")) e.preventDefault(); }
  addEventListener("keydown", key, true); addEventListener("keyup", key, true); addEventListener("blur", function () { host.blur(); });
  addEventListener("pointerdown", function () { host.wake(); }, true); addEventListener("contextmenu", function (e) { e.preventDefault(); });
})();
