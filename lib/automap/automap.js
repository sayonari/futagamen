/* 自動地図の下画面．C++ の automap::Map から届く「変わった所」だけを受け取り，紙を描く．GPLv3
 *   var am = AutoMap.start({ root: 要素, id: "ゲームの名前", pull: function (full) { return Uint8Array か null; }, command: function (op, id) {}, lang: "ja" });
 *   am.show(true/false)  … 見えているあいだだけ受け取る・描く（見えない間の変化は C++ 側にたまる）
 *   am.info()            … { verdict: 0 まだわからない | 1 地図が役に立つ | 2 固定画面 | 3 合わない描き方, maps: 枚数 }
 * 外部のファイルは使わない．印と手書きは localStorage（紙ごと．紙の画素の座標で覚える）． */
window.AutoMap = (function () {
  "use strict";
  var RGB = ("666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000 ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000 FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000 FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000").split(" ").map(function (h) { var n = parseInt(h, 16); return (255 << 24 | (n & 255) << 16 | n & 0xFF00 | n >> 16) >>> 0; });   // 画素（ABGR）
  var TXT = {
    ja: { here: "ここ", list: "紙", ink: "かく", mark: "しるし", undo: "もどす", move: "うごかす", wait: "歩くと，ここに地図ができます", one: "ここは1画面だけの場所です", last: "最後にいた地図", fixed: "このゲームは画面が動かないので，地図にはなりません", raster: "このゲームの画面の描き方は，地図にできません", trash: "捨てる", sure: "ほんとに？", back: "とじる", none: "まだ紙がありません", now: "いまここ" },
    en: { here: "Here", list: "Maps", ink: "Draw", mark: "Mark", undo: "Undo", move: "Move", wait: "Walk around and the map will appear here", one: "This place is a single screen", last: "Last map", fixed: "This game never scrolls, so there is no map", raster: "This game draws its screen in a way that cannot be mapped", trash: "Discard", sure: "Sure?", back: "Close", none: "No maps yet", now: "You are here" } };
  var STAMPS = ["★", "！", "？", "✕", "宝", "扉"], STCOL = ["#ffd23f", "#ff5a36", "#4cc9f0", "#f0f0f0", "#ffb000", "#b388ff"], INKS = ["#ff5a36", "#ffe45e", "#4cc9f0", "#ffffff"];
  var CSS = ".am{position:absolute;inset:0;background:#1b1e2b;color:#fff;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;font:700 calc(24*var(--u)) sans-serif}.am canvas.v{position:absolute;inset:0;top:0;width:100%;height:100%;background:none}.am .side{position:absolute;right:calc(10*var(--u));top:calc(10*var(--u));display:flex;flex-direction:column;gap:calc(8*var(--u))}.am .low{position:absolute;left:calc(10*var(--u));bottom:calc(10*var(--u));display:flex;gap:calc(8*var(--u))}" +
    ".am button{min-width:calc(76*var(--u));height:calc(68*var(--u));border:calc(3*var(--u)) solid #fff;background:rgba(18,20,32,.82);color:#fff;font:700 calc(23*var(--u)) sans-serif;padding:0 calc(12*var(--u))}.am button.on{background:#fff;color:#1b1e2b}.am button:active{background:#e4572e}.am .msg{position:absolute;left:0;right:0;top:42%;text-align:center;font-size:calc(28*var(--u));padding:0 calc(120*var(--u));pointer-events:none;text-shadow:0 2px 4px #000}.am .tag{position:absolute;left:calc(12*var(--u));top:calc(12*var(--u));font-size:calc(20*var(--u));background:rgba(18,20,32,.82);padding:calc(6*var(--u)) calc(12*var(--u));pointer-events:none}" +
    ".am .list{position:absolute;inset:0;background:#1b1e2b;overflow-y:auto;touch-action:pan-y;padding:calc(16*var(--u));display:none;grid-template-columns:repeat(3,1fr);gap:calc(14*var(--u));align-content:start}.am .list>div{border:calc(3*var(--u)) solid #55607a;padding:calc(8*var(--u));position:relative}.am .list>div.cur{border-color:#ffd23f}.am .list canvas{position:static;background:none;width:100%;height:calc(170*var(--u));object-fit:contain;display:block;image-rendering:auto}.am .list .r{display:flex;justify-content:space-between;align-items:center;font-size:calc(18*var(--u));margin-top:calc(6*var(--u))}.am .list .r button{height:calc(48*var(--u));font-size:calc(18*var(--u))}.am .list>.top{grid-column:1/-1;border:0;display:flex;justify-content:flex-end;padding:0}";

  function start(o) {
    var T = TXT[o.lang === "en" ? "en" : "ja"], root = o.root, key = "automap_" + o.id;
    var tiles = new Uint8Array(65536 * 16), pals = new Uint8Array(65536 * 4), papers = {}, meta = {}, S = { cur: 0, kind: 0, state: 0, px: 0, py: 0, sx: -1, sy: -1, top: 0, bot: 240, link: 0, ox: 0, oy: 0, hid: 0, hx: 0, hy: 0, verdict: 0, f: 0 };
    var MEM = { willReadFrequently: true };      // 普通のメモリに描く（GPU とのやり取りが詰まると，アプリの操作まで遅れるため）
    var notes = {}; try { notes = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) {}
    var visible = false, first = true, need = true, timer = 0, raf = 0, scale = 0, cx = 0, cy = 0, follow = true, look = 0, mode = "move", stamp = 0, ink = 0, tick = 0, cache = [];
    if (!document.getElementById("am-css")) { var st = document.createElement("style"); st.id = "am-css"; st.textContent = CSS; document.head.appendChild(st); }
    var box = el("div", "am"), cv = el("canvas", "v"), g = cv.getContext("2d", MEM), msg = el("div", "msg"), tag = el("div", "tag"), side = el("div", "side"), low = el("div", "low"), list = el("div", "list"); root.appendChild(box); [cv, msg, tag, side, low, list].forEach(function (e) { box.appendChild(e); });
    function el(t, c, s) { var e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; }
    function btn(p, s, f) { var b = el("button", "", s); b.onclick = f; p.appendChild(b); return b; }
    btn(side, "＋", function () { zoom(1.5); }); btn(side, "−", function () { zoom(1 / 1.5); }); var bHere = btn(side, T.here, function () { follow = true; look = 0; setMode("move"); need = true; }); btn(side, T.list, openList);
    var bInk = btn(low, T.ink, function () { if (mode === "ink") ink = (ink + 1) % INKS.length; setMode("ink"); }), bMark = btn(low, T.mark, function () { if (mode === "mark") stamp = (stamp + 1) % STAMPS.length; setMode("mark"); }), bUndo = btn(low, T.undo, undo), bMove = btn(low, T.move, function () { setMode("move"); });
    function setMode(m) { mode = m; bInk.classList.toggle("on", m === "ink"); bMark.classList.toggle("on", m === "mark"); bInk.style.color = m === "ink" ? "#1b1e2b" : ""; bInk.textContent = m === "ink" ? "● " + T.ink : T.ink; if (m === "ink") bInk.style.background = INKS[ink]; else bInk.style.background = ""; bMark.textContent = m === "mark" ? STAMPS[stamp] : T.mark; bUndo.style.display = bMove.style.display = m === "move" ? "none" : ""; need = true; }

    // ---- 受け取り（形は README.md） ----
    function read(d) {
      var v = new DataView(d.buffer, d.byteOffset, d.byteLength), p = 0, i, j, n; if (d.length < 60 || d[0] !== 65) return false;
      function u8() { return d[p++]; } function u16() { p += 2; return v.getUint16(p - 2, true); } function i16() { p += 2; return v.getInt16(p - 2, true); } function u32() { p += 4; return v.getUint32(p - 4, true); } function i32() { p += 4; return v.getInt32(p - 4, true); }
      p = 2; if (u8()) { papers = {}; cache = []; } S.verdict = u8(); S.f = u32(); S.cur = u16(); S.kind = u8(); S.state = u8(); S.px = i32(); S.py = i32(); S.sx = i16(); S.sy = i16(); S.top = u8(); S.bot = u8(); S.link = u16(); S.ox = i32(); S.oy = i32(); S.hid = u16(); S.hx = i32(); S.hy = i32();
      i = u16(); n = u16(); tiles.set(d.subarray(p, p + n * 16), i * 16); p += n * 16; i = u16(); n = u16(); pals.set(d.subarray(p, p + n * 4), i * 4); p += n * 4;
      for (n = u16(); n--;) { var ty = u8(), a = u16(), b = u16(), x = i32(), y = i32(); if (ty === 1) moveNotes(a, b, x * 8, y * 8); else if (notes[a]) { delete notes[a]; saveNotes(); } if (look === a) look = ty === 1 ? b : 0; delete papers[a]; }
      meta = {}; for (n = u16(); n--;) { i = u16(); meta[i] = { kind: u8(), z: u8(), cells: u32(), last: u32(), x0: i16(), y0: i16(), x1: i16(), y1: i16() }; }
      for (n = u16(); n--;) { i = u16(); var X = i16(), Y = i16(), k = u8(), P = papers[i] || (papers[i] = {}), c = null, ck = null; for (j = 0; j < k; j++) { var q = (X + j >> 5) + "," + (Y >> 5); if (q !== ck) { ck = q; c = P[q] || (P[q] = { x: X + j >> 5, y: Y >> 5, t: new Uint16Array(1024), p: new Uint16Array(1024), cv: null, mini: null, d: [], all: true }); } var at = (Y & 31) * 32 + (X + j & 31); c.t[at] = u16(); c.p[at] = u16(); if (!c.all) { if (c.d.length > 300) c.all = true; else c.d.push(at); } c.md = true; } }
      need = true; return !!u8();
    }
    function pullNow() { timer = 0; if (!visible) return; var more = false; try { var d = o.pull(first ? 1 : 0); if (d && d.length) { first = false; more = read(d); } } catch (e) { if (window.console) console.error(e); } timer = setTimeout(pullNow, more ? 25 : 90); }

    // ---- 描く ----
    var one = new ImageData(8, 8), one32 = new Uint32Array(one.data.buffer), full = null, full32;
    function cell(out, o0, w, t, p) { var a = t * 16, b = p * 4, c0 = RGB[pals[b] & 63], c1 = RGB[pals[b + 1] & 63], c2 = RGB[pals[b + 2] & 63], c3 = RGB[pals[b + 3] & 63]; for (var y = 0; y < 8; y++) { var l = tiles[a + y], h = tiles[a + 8 + y], q = o0 + y * w; for (var x = 7; x >= 0; x--) { var k = (l & 1) | (h & 1) << 1; out[q + x] = k === 0 ? c0 : k === 1 ? c1 : k === 2 ? c2 : c3; l >>= 1; h >>= 1; } } }
    function canvasOf(c) {
      if (!c.cv) { c.cv = document.createElement("canvas"); c.cv.width = c.cv.height = 256; c.g = c.cv.getContext("2d", MEM); c.all = true; cache.push(c); if (cache.length > 90) { var e = cache.shift(); e.cv = e.g = null; e.d = []; e.all = true; } }
      if (c.all) { if (!full) { full = new ImageData(256, 256); full32 = new Uint32Array(full.data.buffer); } full32.fill(0); for (var i = 0; i < 1024; i++) if (c.t[i]) cell(full32, (i >> 5) * 2048 + (i & 31) * 8, 256, c.t[i], c.p[i]); c.g.putImageData(full, 0, 0); c.all = false; c.d = []; }
      else if (c.d.length) { c.d.forEach(function (i) { if (c.t[i]) cell(one32, 0, 8, c.t[i], c.p[i]); else one32.fill(0); c.g.putImageData(one, (i & 31) * 8, (i >> 5) * 8); }); c.d = []; }
      return c.cv;
    }
    var tmp8 = new Uint32Array(64), mimg = new ImageData(64, 64), m32 = new Uint32Array(mimg.data.buffer);      // 縮小用：1マスを 2x2 画素に
    function miniOf(c) {
      if (c.mini && !c.md) return c.mini; if (!c.mini) { c.mini = document.createElement("canvas"); c.mini.width = c.mini.height = 64; }
      m32.fill(0); for (var i = 0; i < 1024; i++) if (c.t[i]) { cell(tmp8, 0, 8, c.t[i], c.p[i]); for (var q = 0; q < 4; q++) { var r = 0, G = 0, b = 0, s = (q >> 1) * 32 + (q & 1) * 4; for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) { var k = tmp8[s + y * 8 + x]; r += k & 255; G += k >> 8 & 255; b += k >> 16 & 255; } m32[((i >> 5) * 2 + (q >> 1)) * 64 + (i & 31) * 2 + (q & 1)] = (255 << 24 | b >> 4 << 16 | G >> 4 << 8 | r >> 4) >>> 0; } }
      c.mini.getContext("2d", MEM).putImageData(mimg, 0, 0); c.md = false; return c.mini;
    }
    function paint(id, dx, dy, W, H) { var P = papers[id]; if (!P) return; var sm = scale < 0.42; g.imageSmoothingEnabled = scale < 1; for (var k in P) { var c = P[k], x = (c.x * 256 + dx - cx) * scale + W / 2, y = (c.y * 256 + dy - cy) * scale + H / 2, s = 256 * scale; if (x > W || y > H || x + s < 0 || y + s < 0) continue; var x0 = Math.round(x), y0 = Math.round(y); g.drawImage(sm ? miniOf(c) : canvasOf(c), x0, y0, Math.round(x + s) - x0, Math.round(y + s) - y0); } }
    // いま見せる紙と，その上の現在地
    function where() {
      var px = S.sx >= 0 ? S.sx : 128, py = S.sy >= 0 ? S.sy : (S.top + S.bot) / 2;
      if (look && look !== S.cur && look !== S.link && papers[look]) return { id: look, x: null };
      if (S.kind === 1 || S.link) return S.link ? { id: S.link, up: S.cur, ux: S.ox * 8, uy: S.oy * 8, x: S.px + px + S.ox * 8, y: S.py + py + S.oy * 8, fx: S.px + S.ox * 8, fy: S.py + S.oy * 8 } : { id: S.cur, x: S.px + px, y: S.py + py, fx: S.px, fy: S.py };
      if (S.hid && papers[S.hid]) return { id: S.hid, x: S.hx + px, y: S.hy + py, old: true };
      return null;
    }
    var drawn = 0, cost = 0;
    function draw() { var t = performance.now(); draw1(); t = performance.now() - t; if (t > 1) cost = cost * .8 + t * .2; }
    function draw1() {
      raf = 0; if (!visible) return; raf = requestAnimationFrame(draw);
      // 画面が流れ続けるゲームで描きすぎないよう，ふだんは毎秒 15 回まで．さわっている間だけ 30 回．描くのに時間がかかる端末では，その 4 倍は間を空ける
      var now = performance.now(), busy = line || pinch || Object.keys(fing).length; if (now - drawn < Math.max(busy ? 32 : 66, cost * 4)) return; drawn = now; tick++;
      var w = where(), W = cv.width, H = cv.height; if (!W) return;
      if (w && follow && w.x !== null) { var ex = w.x - cx, ey = w.y - cy, fast = w.id !== draw.id || Math.abs(ex) + Math.abs(ey) > 400; if (fast) { cx = w.x; cy = w.y; need = true; } else if (Math.abs(ex) > .3 || Math.abs(ey) > .3) { cx += ex * .6; cy += ey * .6; need = true; } }
      draw.id = w && w.id; if (tick % 4 === 0) need = true; if (!need) return; need = false;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#1b1e2b"; g.fillRect(0, 0, W, H);
      var gs = 256 * scale; if (gs > 24) { g.strokeStyle = "#262b3d"; g.lineWidth = 1; g.beginPath(); for (var x = ((-cx * scale + W / 2) % gs + gs) % gs; x < W; x += gs) { g.moveTo(x, 0); g.lineTo(x, H); } for (var y = ((-cy * scale + H / 2) % gs + gs) % gs; y < H; y += gs) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); }
      msg.textContent = w ? "" : S.verdict === 2 ? T.fixed : S.verdict === 3 ? T.raster : S.cur && S.f > 600 ? T.one : T.wait; tag.style.display = w && (w.old || w.x === null) ? "" : "none"; tag.textContent = w && w.old ? T.last : T.list + " #" + (w ? w.id : "");
      if (!w) return;
      paint(w.id, 0, 0, W, H); if (w.up) paint(w.up, w.ux, w.uy, W, H);
      drawNotes(w.id, 0, 0, W, H); if (w.up) drawNotes(w.up, w.ux, w.uy, W, H);
      if (w.x !== null) {
        var X = (w.x - cx) * scale + W / 2, Y = (w.y - cy) * scale + H / 2, u = W / 960;
        if (!w.old && w.fx !== undefined) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2 * u; g.strokeRect((w.fx - cx) * scale + W / 2, (w.fy + S.top - cy) * scale + H / 2, 256 * scale, (S.bot - S.top) * scale); }
        g.beginPath(); g.arc(X, Y, 11 * u, 0, 7); g.fillStyle = w.old ? "#9aa4b8" : (tick >> 2) & 1 ? "#ff5a36" : "#ffd23f"; g.fill(); g.lineWidth = 4 * u; g.strokeStyle = "#fff"; g.stroke();
      }
    }
    function drawNotes(id, dx, dy, W, H) { var N = notes[id]; if (!N) return; var u = W / 960; g.lineCap = g.lineJoin = "round"; (N.ink || []).forEach(function (s) { g.strokeStyle = INKS[s.c]; g.lineWidth = Math.max(3 * u, 3 * scale); g.beginPath(); for (var i = 0; i < s.p.length; i += 2) { var x = (s.p[i] + dx - cx) * scale + W / 2, y = (s.p[i + 1] + dy - cy) * scale + H / 2; if (i) g.lineTo(x, y); else g.moveTo(x, y); } if (s.p.length === 2) g.lineTo(x + .1, y); g.stroke(); });
      g.font = "800 " + 26 * u + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; (N.mark || []).forEach(function (m) { var x = (m.x + dx - cx) * scale + W / 2, y = (m.y + dy - cy) * scale + H / 2; g.beginPath(); g.arc(x, y, 19 * u, 0, 7); g.fillStyle = "rgba(18,20,32,.85)"; g.fill(); g.lineWidth = 3 * u; g.strokeStyle = STCOL[m.t]; g.stroke(); g.fillStyle = STCOL[m.t]; g.fillText(STAMPS[m.t], x, y + u); }); }

    // ---- 印と手書き ----
    function saveNotes() { try { localStorage.setItem(key, JSON.stringify(notes)); } catch (e) {} }
    function moveNotes(a, b, x, y) { var n = notes[a]; if (!n) return; var t = notes[b] || (notes[b] = {}); (n.mark || []).forEach(function (m) { (t.mark = t.mark || []).push({ t: m.t, x: m.x + x, y: m.y + y }); }); (n.ink || []).forEach(function (s) { (t.ink = t.ink || []).push({ c: s.c, p: s.p.map(function (v, i) { return v + (i & 1 ? y : x); }) }); }); delete notes[a]; saveNotes(); }
    var history = [];
    function undo() { var h = history.pop(); if (!h) return; var n = notes[h[0]]; if (n && n[h[1]]) { n[h[1]].pop(); saveNotes(); need = true; } }
    // ---- 指 ----
    var fing = {}, pinch = null, line = null, tapMark = null;
    function at(e) { var r = cv.getBoundingClientRect(), k = cv.width / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; }
    function world(p) { return { x: Math.round((p.x - cv.width / 2) / scale + cx), y: Math.round((p.y - cv.height / 2) / scale + cy) }; }
    cv.onpointerdown = function (e) { cv.setPointerCapture(e.pointerId); fing[e.pointerId] = at(e); var k = Object.keys(fing), w = where(); if (k.length === 2) { if (line) { notes[line.id].ink.pop(); history.pop(); line = null; } tapMark = null; pinch = span(k); return; } if (k.length !== 1 || !w) return; var q = world(fing[e.pointerId]);
      if (mode === "ink") { var n = notes[w.id] || (notes[w.id] = {}); line = { id: w.id, s: { c: ink, p: [q.x, q.y] } }; (n.ink = n.ink || []).push(line.s); history.push([w.id, "ink"]); need = true; }
      else if (mode === "mark") tapMark = { id: w.id, x: q.x, y: q.y, p: fing[e.pointerId] }; };
    function putMark(w) { var q = w, m = notes[w.id] || (notes[w.id] = {}); m.mark = m.mark || []; var r = 24 * cv.width / 960 / scale, hit = -1; m.mark.forEach(function (a, i) { if (Math.abs(a.x - q.x) < r && Math.abs(a.y - q.y) < r) hit = i; }); if (hit >= 0) m.mark.splice(hit, 1); else { m.mark.push({ t: stamp, x: q.x, y: q.y }); history.push([w.id, "mark"]); } saveNotes(); need = true; }
    function span(k) { var a = fing[k[0]], b = fing[k[1]]; return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    cv.onpointermove = function (e) { var a = fing[e.pointerId]; if (!a) return; var b = at(e), k; fing[e.pointerId] = b; k = Object.keys(fing);
      if (k.length === 2 && pinch) { var s = span(k); follow = false; cx -= (s.x - pinch.x) / scale; cy -= (s.y - pinch.y) / scale; zoomAt(s.d / pinch.d, s.x, s.y); pinch = s; need = true; }
      else if (line) { var q = world(b), p = line.s.p, n = p.length; if (Math.abs(q.x - p[n - 2]) + Math.abs(q.y - p[n - 1]) >= 2 / Math.min(1, scale)) { p.push(q.x, q.y); need = true; } }
      else if (mode === "move" && k.length === 1) { if (follow && !fing.moved && Math.abs(b.x - a.x) + Math.abs(b.y - a.y) < 2) return; follow = false; cx -= (b.x - a.x) / scale; cy -= (b.y - a.y) / scale; need = true; } };
    cv.onpointerup = cv.onpointercancel = function (e) { if (tapMark && e.type === "pointerup") putMark(tapMark); tapMark = null; delete fing[e.pointerId]; pinch = null; if (line) { line = null; saveNotes(); } };
    function zoomAt(k, x, y) { var n = Math.max(.12, Math.min(8, scale * k)), W = cv.width / 2, H = cv.height / 2; cx += (x - W) / scale - (x - W) / n; cy += (y - H) / scale - (y - H) / n; scale = n; need = true; }
    function zoom(k) { zoomAt(k, cv.width / 2, cv.height / 2); try { localStorage.setItem(key + "_z", scale / cv.width); } catch (e) {} }
    // ---- 紙の一覧 ----
    function openList() {
      list.textContent = ""; var top = el("div", "top"); btn(top, T.back, function () { list.style.display = "none"; }); list.appendChild(top); list.style.display = "grid";
      var ids = Object.keys(papers).map(Number).filter(function (i) { return meta[i] && meta[i].kind === 1; }).sort(function (a, b) { return meta[b].last - meta[a].last; }); if (!ids.length) list.appendChild(el("p", "", T.none));
      ids.forEach(function (id) { var m = meta[id], d = el("div", id === S.cur || id === S.link ? "cur" : ""), c = el("canvas"), r = el("div", "r"); var w = (m.x1 - m.x0 + 1) * 2, h = (m.y1 - m.y0 + 1) * 2, k = Math.min(1, 900 / Math.max(w, h)); c.width = Math.max(1, w * k); c.height = Math.max(1, h * k); var q = c.getContext("2d", MEM); for (var i in papers[id]) { var t = papers[id][i]; q.drawImage(miniOf(t), (t.x * 64 - m.x0 * 2) * k, (t.y * 64 - m.y0 * 2) * k, 64 * k, 64 * k); }
        c.onclick = function () { var n = where(); if (n && n.id === id && n.x !== null) { look = 0; follow = true; } else { look = id; follow = false; cx = (m.x0 + m.x1 + 1) * 4; cy = (m.y0 + m.y1 + 1) * 4; scale = Math.min(cv.width / 960 * 3, Math.max(.12, .9 * Math.min(cv.width / ((m.x1 - m.x0 + 1) * 8), cv.height / ((m.y1 - m.y0 + 1) * 8)))); } list.style.display = "none"; need = true; };
        r.appendChild(el("span", "", "#" + id + (id === S.cur || id === S.link ? " " + T.now : ""))); var x = btn(r, T.trash, function () { if (x.textContent !== T.sure) { x.textContent = T.sure; setTimeout(function () { x.textContent = T.trash; }, 2000); return; } if (o.command) o.command(1, id); delete papers[id]; d.remove(); }); d.appendChild(c); d.appendChild(r); list.appendChild(d); });
    }
    function fit() { var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; if (!r.width) return; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); if (!scale) { var z = 0; try { z = +localStorage.getItem(key + "_z"); } catch (e) {} scale = cv.width * (z || 2 / 960); } need = true; }
    addEventListener("resize", fit); setMode("move");
    return { show: function (v) { visible = v; if (v) { fit(); if (!timer) pullNow(); if (!raf) raf = requestAnimationFrame(draw); } }, info: function () { return { verdict: S.verdict, maps: Object.keys(meta).filter(function (i) { return meta[i].kind === 1; }).length }; }, resync: function () { first = true; }, read: read, state: S, papers: papers };
  }
  return { start: start };
})();
