window.DS_TAG = "v11";
/* 2画面目の共通ライブラリ（各ゲームのテーマが読み込む）
 *
 *   DS.start({
 *     w: 320, h: 240,                       // 論理解像度（画面いっぱいに整数倍で拡大する）
 *     assets: { font: "assets/font.png" },  // 画像．DS.img.font で参照
 *     font: { rows: ["0123…", …], daku: "above"|"after"|"none", dakuIdx: 0x3C, handakuIdx: 0x3D },
 *     init: function (V) {},                // 最初に1回
 *     update: function (V, first) {},       // ゲームのメモリの値が届くたび（約 0.1 秒ごと）
 *     draw: function (g, V, tick) {},       // 描画（約 15 回/秒）
 *     tap: function (id, x, y) {}           // タッチ．id は DS.hit() で登録した領域の名前（無ければ null）
 *   });
 *
 *   DS.V            … profile.json の dataPoints の id をキーにした値（数値，bytes 型は数値の配列）
 *   DS.tag          … 海外版の ROM なら "us" など，ふつうは ""（tools/usver.py が入れる）．記録（DS.load / DS.save）も版ごとに分かれる
 *   DS.connected    … ゲームとつながっているか
 *   DS.write(番地, 値)            … ゲームのメモリへ1バイト書く
 *   DS.writes([[番地, 値], …])    … 順に書く（最後の1つで効果が出る順に並べること）
 *   DS.ext          … 自前アプリ（全メモリの読み書きができる環境）か．profile.json の "extPoints" の値はこのときだけ届く
 *   DS.ppu(番地)     … PPU 側へ書くときの番地／ DS.press("a right", コマ数) … ゲームのボタンを押す（どちらも DS.ext のときだけ）
 *   DS.read(番地, 長さ, 関数(バイト列)) … 大きなまとまり（地図，VRAM など）を，要るときにだけ1回読む（DS.ext のときだけ．スーパーファミコン・ゲームボーイの番地の書き方は docs/ADD_GAME.md）．読めなければ null が渡る
 *   DS.text(文字列, x, y, 色)     … ゲームのフォントで描く（無い文字は本体フォント）
 *   DS.sys(文字列, x, y, 大きさ, 色) … 本体フォントで描く（漢字など）
 *   DS.frame / DS.bar / DS.tabs / DS.button / DS.hit / DS.load / DS.save / DS.pad
 *
 * データの受け口：実機は EmuLnk が window.updateData(base64, isInitial) を呼ぶ．
 * PC では tools/play.py の /ram.json を読みに行く．?script=[…] で仮の値とタッチを順に流せる（tools/shot.py 用）．
 */
window.DS = (function () {
  "use strict";
  // 絵はすべて普通のメモリに描く．GPU 側に置くと，作り置きした小さな絵の中身が失われ，画面の一部が抜けることがあった（WebView 133 の仮想端末で実際に起きた．トマト姫）
  if (window.HTMLCanvasElement) { var get0 = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, op) { return get0.call(this, k, k === "2d" ? Object.assign({ willReadFrequently: true }, op) : op); }; }
  var DS = { tag: window.DS_TAG || "", V: {}, connected: false, img: {}, W: 320, H: 240, tick: 0, q: new URLSearchParams(location.search), log: [] };
  var cv, g, S = 1, o, hits = [], ready = false, first = true;
  var COLORS = DS.COLORS = { w: "#ffffff", y: "#f8d878", g: "#7c7c7c", r: "#f83800", c: "#3cbcfc", n: "#58d854", k: "#000000",
                             o: "#fca044", p: "#f878f8", b: "#0058f8", d: "#404040" };
  function col(c) { return COLORS[c] || c || "#fff"; }

  // ---- フォント ----
  var GLYPH = {}, fopt = { daku: "none", lineH: 8 }, tintCache = {};
  function setFont(f) {
    fopt = f; GLYPH = {};
    (f.rows || []).forEach(function (row, r) {
      var chars = Array.from(row);
      for (var i = 0; i < chars.length; i++) if (!(chars[i] in GLYPH) && chars[i] !== "\u0000") GLYPH[chars[i]] = r * 16 + i;
    });
    if (f.alias) for (var k in f.alias) if (f.alias[k] in GLYPH && !(k in GLYPH)) GLYPH[k] = GLYPH[f.alias[k]];
  }
  // 途中で字を差し替える（ゲームの VRAM から字の絵を作ったときなど）．im＝8×8 を 16 列に並べた絵か canvas
  DS.font = function (im, f) { DS.img.font = im; tintCache = {}; setFont(f); };
  function tinted(c) {
    c = col(c);
    if (tintCache[c]) return tintCache[c];
    var im = DS.img.font, t = document.createElement("canvas"); t.width = im.width; t.height = im.height;
    var x = t.getContext("2d"); x.drawImage(im, 0, 0);
    x.globalCompositeOperation = "source-in"; x.fillStyle = c; x.fillRect(0, 0, t.width, t.height);
    return (tintCache[c] = t);
  }
  function glyph(idx, x, y, c) { g.drawImage(tinted(c), (idx & 15) * 8, (idx >> 4) * 8, 8, 8, x, y, 8, 8); }
  DS.glyph = glyph;
  // ---- 言葉の切り替え：下画面のプログラムは日本語で書き，英語は辞書 en.js（window.DS_EN = {"日本語": "English"}）で差し替える ----
  //   辞書のキーは，数字を # にした形も使える（"残り # 個": "# left"）．{} はどんな語にも合う（"{}を しまった！": "Stored {}!"）．{} の中身も辞書で引く
  DS.lang = "ja"; DS.missing = {};
  var trCache = {}, trPat = null;
  function trRaw(s) {
    var D = window.DS_EN; if (!D) return null;
    if (s in D) return D[s];
    var m = s.match(/^(\s*)([\s\S]*?)(\s*)$/); if (m[1] || m[3]) { var t = trRaw(m[2]); return t === null ? null : m[1] + t + m[3]; }
    var nums = s.match(/\d+(?:[.,:]\d+)*/g);
    if (nums) { var k = s.replace(/\d+(?:[.,:]\d+)*/g, "#"); if (k in D) { var i = 0; return D[k].replace(/#(\d)?/g, function (_, n) { return n ? nums[n - 1] : nums[i++]; }); } }
    if (!trPat) trPat = Object.keys(D).filter(function (k) { return k.indexOf("{}") >= 0; }).sort(function (a, b) { return b.length - a.length; }).map(function (k) { return [new RegExp("^" + k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/#/g, "(\\d+(?:[.,:]\\d+)*)").replace(/\{\}/g, "([\\s\\S]+?)") + "$"), D[k]]; });
    for (var j = 0; j < trPat.length; j++) { var q = s.match(trPat[j][0]); if (q) { var n = 1; return trPat[j][1].replace(/\{\}|#/g, function () { var v = q[n++], w = /^[\d.,:]+$/.test(v) ? v : trRaw(v); return w === null ? v : w; }); } }
    return null;
  }
  DS.tr = function (str) {
    str = String(str); if (DS.lang === "ja" || !/[\u3040-\u30ff\u3400-\u9fff]/.test(str)) return str;
    if (str in trCache) return trCache[str];
    var t = trRaw(str); if (t === null) { DS.missing[str.replace(/\d+(?:[.,:]\d+)*/g, "#")] = 1; t = str; }
    var n = 0; for (var k in trCache) n++; if (n > 3000) trCache = {};
    return (trCache[str] = t);
  };
  var FACE = "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif";
  function sysChar(ch, x, y, c) {
    g.font = "8px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif";
    g.textBaseline = "top"; g.textAlign = "center"; g.fillStyle = col(c); g.fillText(ch, x + 4, y); g.textAlign = "left";
  }
  // 文字列を「マス」の並びにする．daku:"above" は濁点を上の段へ，"after" は次のマスへ置く
  function cells(str) {
    var out = [], chars = Array.from(String(str).normalize("NFC"));
    chars.forEach(function (ch) {
      if (ch in GLYPH) { out.push({ i: GLYPH[ch] }); return; }
      var d = ch.normalize("NFD");
      if (d.length === 2 && (d[1] === "゙" || d[1] === "゚") && d[0] in GLYPH && fopt.daku !== "none") {
        var mark = d[1] === "゙" ? fopt.dakuIdx : fopt.handakuIdx;
        if (fopt.daku === "above") out.push({ i: GLYPH[d[0]], top: mark });
        else { out.push({ i: GLYPH[d[0]] }); out.push({ i: mark }); }
        return;
      }
      out.push({ ch: ch });
    });
    return out;
  }
  // y は文字のマスの上端．daku:"above" のときは濁点が y-8 に出る
  DS.text = function (str, x, y, c) {
    var t = DS.tr(str);
    if (t !== str && String(t) !== String(str)) {      // 訳したもの：ゲームの字に小文字が無ければ大文字で．元より長くなるなら，本体フォントで元の幅に収める
      if (!("a" in GLYPH) && "A" in GLYPH) t = t.toUpperCase();
      var ow = cells(str).length * 8; if (cells(t).length * 8 > ow + 4) { g.font = "8" + FACE; g.textBaseline = "top"; g.textAlign = "left"; g.fillStyle = col(c); var fw = g.measureText(t).width; g.fillText(t, x, y, Math.max(8, ow)); return x + Math.min(fw, ow); }
    }
    var cs = cells(t), cx = x;
    for (var k = 0; k < cs.length; k++) {
      var e = cs[k];
      if (e.ch !== undefined) { if (e.ch !== " " && e.ch !== "　") sysChar(e.ch, cx, y, c); }
      else { glyph(e.i, cx, y, c); if (e.top !== undefined) glyph(e.top, cx, y - 8, c); }
      cx += 8;
    }
    return cx;
  };
  DS.textW = function (str) { var n = cells(str).length * 8, t = DS.tr(str); return t === String(str) ? n : Math.min(n, cells(t).length * 8); };
  DS.ctext = function (str, cx, y, c) { return DS.text(str, Math.round(cx - DS.textW(str) / 2), y, c); };
  DS.rtext = function (str, rx, y, c) { return DS.text(str, rx - DS.textW(str), y, c); };
  DS.sys = function (str, x, y, size, c, align) {
    var t = DS.tr(str), lim = align === "center" ? 2 * Math.min(x, DS.W - x) : align === "right" ? x : DS.W - x; g.font = (size || 10) + FACE;      // 画面の端を越える文は横に縮める
    if (t !== String(str)) lim = Math.min(lim, Math.max(15, g.measureText(str).width * 1.12));                                                          // 訳したものは元の文の幅に収める
    g.textBaseline = "top"; g.textAlign = align || "left"; g.fillStyle = col(c); if (lim > 8 && g.measureText(t).width > lim) g.fillText(t, x, y, lim); else g.fillText(t, x, y); g.textAlign = "left";
  };
  DS.sysW = function (str, size) { g.font = (size || 10) + FACE; var t = DS.tr(str), w = g.measureText(t).width; return t === String(str) ? w : Math.min(w, g.measureText(str).width * 1.12); };
  // 本体フォントで幅 w に収まるよう折り返して描く．描いた行数を返す
  DS.sysWrap = function (str, x, y, w, size, c, lh) {
    size = size || 10; lh = lh || size + 3;
    var lines = [], line = "", t = DS.tr(str), en = t !== String(str);
    if (en) {            // 英文は語の切れ目で折り返し，日本語のときの行数に収まるまで字を小さくする
      var jl = Math.max(1, Math.ceil((g.font = size + FACE, g.measureText(str).width) / w)), wrap = function (z) { var out = [], l = ""; g.font = z + FACE; String(t).split("\n").forEach(function (p) { p.split(" ").forEach(function (word) { var q = l ? l + " " + word : word; if (g.measureText(q).width > w && l) { out.push(l); l = word; } else l = q; }); out.push(l); l = ""; }); return out; };
      var z = size, out = wrap(z); while (out.length > jl && z > size * 0.72) { z -= 0.5; out = wrap(z); }
      out.forEach(function (l, i) { g.font = z + FACE; g.textBaseline = "top"; g.textAlign = "left"; g.fillStyle = col(c); g.fillText(l, x, y + i * lh * (z / size)); });
      return Math.min(out.length, Math.max(jl, Math.ceil(out.length * z / size)));
    }
    Array.from(String(str)).forEach(function (ch) {
      if (ch === "\n") { lines.push(line); line = ""; return; }
      if (DS.sysW(line + ch, size) > w && line) { lines.push(line); line = ""; }
      line += ch;
    });
    if (line) lines.push(line);
    lines.forEach(function (l, i) { DS.sys(l, x, y + i * lh, size, c); });
    return lines.length;
  };
  DS.pad = function (n, w, ch) { n = String(n); while (n.length < w) n = (ch || " ") + n; return n; };

  // ---- 部品 ----
  DS.rect = function (x, y, w, h, c) { g.fillStyle = col(c); g.fillRect(x, y, w, h); };
  DS.frame = function (x, y, w, h, c, bg) {
    g.fillStyle = bg || "#000"; g.fillRect(x, y, w, h);
    g.fillStyle = col(c);
    g.fillRect(x + 3, y + 1, w - 6, 2); g.fillRect(x + 3, y + h - 3, w - 6, 2);
    g.fillRect(x + 1, y + 3, 2, h - 6); g.fillRect(x + w - 3, y + 3, 2, h - 6);
    g.fillRect(x + 2, y + 2, 1, 1); g.fillRect(x + w - 3, y + 2, 1, 1); g.fillRect(x + 2, y + h - 3, 1, 1); g.fillRect(x + w - 3, y + h - 3, 1, 1);
  };
  DS.bar = function (x, y, w, h, val, max, c) {
    g.fillStyle = "#fff"; g.fillRect(x, y, w, h); g.fillStyle = "#000"; g.fillRect(x + 1, y + 1, w - 2, h - 2);
    var r = max > 0 ? Math.max(0, Math.min(1, val / max)) : 0;
    g.fillStyle = col(c); g.fillRect(x + 2, y + 2, Math.round((w - 4) * r), h - 4);
  };
  DS.hit = function (id, x, y, w, h) { hits.push([id, x, y, w, h]); };
  // タッチできるボタン．label はゲームのフォントで中央に描く
  DS.button = function (id, x, y, w, h, label, on, c) {
    DS.frame(x, y, w, h, on ? "y" : (c || "w"), on ? "#303030" : "#000");
    if (label) DS.ctext(label, x + w / 2, y + ((h - 8) >> 1), on ? "y" : (c || "w"));
    DS.hit(id, x, y, w, h);
  };
  // 下端のタブ帯（高さ 26）．押すと tap("tab:番号") が来る
  DS.TAB_H = 26;
  DS.tabs = function (names, cur) {
    var n = names.length, w = DS.W / n, y = DS.H - DS.TAB_H;
    for (var i = 0; i < n; i++) {
      var x = Math.round(i * w), x2 = Math.round((i + 1) * w), on = i === cur;
      g.fillStyle = on ? "#fff" : "#000"; g.fillRect(x, y, x2 - x, DS.TAB_H);
      g.fillStyle = "#fff"; g.fillRect(x, y, x2 - x, 1); g.fillRect(x, y, 1, DS.TAB_H); g.fillRect(x2 - 1, y, 1, DS.TAB_H);
      var yy = y + (fopt.daku === "above" ? 12 : 9);
      DS.ctext(names[i], (x + x2) / 2, yy, on ? "k" : "w");
      DS.hit("tab:" + i, x, y, x2 - x, DS.TAB_H);
    }
  };
  // ?store={"キー":値} を付けると，保存データを差し替えて表示できる（確認用の撮影むけ）
  var storeOverride = null; try { storeOverride = JSON.parse(DS.q.get("store") || "null"); } catch (e) {}
  DS.load = function (key, def) { if (storeOverride && key in storeOverride) return storeOverride[key]; try { var s = localStorage.getItem(DS.tag ? DS.tag + ":" + key : key); return s ? JSON.parse(s) : def; } catch (e) { return def; } };
  DS.save = function (key, val) { try { localStorage.setItem(DS.tag ? DS.tag + ":" + key : key, JSON.stringify(val)); } catch (e) {} };

  // ---- ゲームのメモリへ書く ----
  var mockMode = false;
  // 自前アプリ「フタガメン」と Mac の試し遊び（改造版コア）では true．全メモリ（カートリッジ RAM $6000〜，PPU）を読み書きでき，まとめ書きは必ず同じコマに入る
  DS.ext = false;
  function trimLog() { if (!mockMode && DS.log.length > 2000) DS.log.splice(0, DS.log.length - 1000); }
  DS.writes = function (list) {
    list = list.map(function (w) { return [w[0], w[1] & 255]; });
    if (!DS.ext) list = list.filter(function (w) { return w[0] < 0x800; });
    list.forEach(function (w) { DS.log.push(w); }); trimLog();
    if (mockMode || !list.length) return;
    if (window.emulink && emulink.writes) { emulink.writes(JSON.stringify(list)); return; }
    if (window.emulink && emulink.write) { list.forEach(function (w) { try { emulink.write(w[0], 1, w[1]); } catch (e) {} }); return; }
    fetch("/_write?w=" + list.map(function (w) { return w[0].toString(16) + ":" + w[1].toString(16); }).join(","), { cache: "no-store" }).catch(function () {});
  };
  // PPU 側へ書くときの番地（DS.ext のときだけ効く）： DS.write(DS.ppu(0x3F00), 0x0F)
  DS.ppu = function (addr) { return 0x10000 | (addr & 0x3FFF); };
  // ゲームのボタンを押す（DS.ext のときだけ）．names は "a b select start up down left right"（スーパーファミコンは x y l r も）から．例：DS.press("a right", 6)
  var BTN = { b: 1, y: 2, x: 512, l: 1024, r: 2048, select: 4, start: 8, up: 16, down: 32, left: 64, right: 128, a: 256 };
  DS.press = function (names, frames) {
    var m = 0; String(names).split(/[ +]+/).forEach(function (n) { m |= BTN[n] || 0; });
    DS.log.push(["press " + names, frames || 4]); trimLog();
    if (mockMode || !DS.ext) return;
    if (window.emulink && emulink.press) emulink.press(m, frames || 4); else fetch("/_press?m=" + m + "&f=" + (frames || 4)).catch(function () {});
  };
  // 端末をふるわせる（対応していれば）
  DS.buzz = function (ms) { if (window.emulink && emulink.buzz) emulink.buzz(ms || 20); };
  function unb64(t) { var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  DS.read = function (addr, len, cb) {
    var got = function (a) { try { cb(a && a.length === len ? a : null); } catch (e) { err(e); } };
    if (window.emulink && emulink.read) { emulink.read(addr, len, got); return; }      // ブラウザ版：少しあとに届く
    if (window.emulink) {      // アプリの中：その場で読める．1回は 64KB まで
      if (!emulink.peek) return got(null); var out = new Uint8Array(len), o = 0;
      while (o < len) { var n = Math.min(0x10000, len - o), t = emulink.peek(addr + o, n); if (!t) return got(null); out.set(unb64(t), o); o += n; } return got(out);
    }
    fetch("/_peek?a=" + addr.toString(16) + "&n=" + len, { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) { got(t ? unb64(t) : null); }, function () { got(null); });
  };
  DS.write = function (addr, val) { DS.writes([[addr, val]]); };

  // ---- データ受け取り ----
  function norm(v) {
    if (typeof v === "string") {
      if (/^([0-9a-fA-F]{2})+$/.test(v)) { var a = []; for (var i = 0; i < v.length; i += 2) a.push(parseInt(v.substr(i, 2), 16)); return a; }
      try { var b = atob(v), r = []; for (var j = 0; j < b.length; j++) r.push(b.charCodeAt(j)); return r; } catch (e) { return v; }
    }
    return v;
  }
  function apply(vals, isConn, again) {
    if (again) first = true;             // 始まりと，状態を読みこんだ直後．前回との差で出来事を数えないように
    DS.connected = isConn !== false;
    if (vals._ext !== undefined) DS.ext = !!vals._ext;
    for (var k in vals) if (k !== "_ext") DS.V[k] = norm(vals[k]);
    if (ready && o.update) { try { o.update(DS.V, first); } catch (e) { err(e); } first = false; }
  }
  function err(e) { DS.err = String(e && e.stack || e); if (window.emulink && emulink.log) emulink.log(DS.err); if (window.console) console.error(e); }
  window.updateData = function (b64, isInitial) {
    try {
      var bin = atob(b64), bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var d = JSON.parse(new TextDecoder().decode(bytes));
      apply(d.values || {}, d.isConnected, isInitial === true);
    } catch (e) { err(e); }
  };
  window.onGameClosed = function () { DS.connected = false; if (!o || !ready) return; if (o.closed) { o.closed(); return; }
    // 記録を「しばらくしてから」書く下画面が多いので，閉じる前に描画の回数だけ進めて，書かせてから終わる
    for (var i = 0, t = Date.now(); i < 120 && Date.now() - t < 250; i++) { DS.tick++; try { o.draw(g, DS.V, DS.tick); } catch (e) { break; } } };

  // ---- 描画と入力 ----
  function draw() {
    DS.tick++; hits = [];
    g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
    try { o.draw(g, DS.V, DS.tick); } catch (e) { err(e); }
    if (!DS.connected && (DS.tick >> 4) & 1) { g.fillStyle = COLORS.r; g.fillRect(DS.W - 6, 2, 4, 4); }
    if (DS.err) { g.fillStyle = "rgba(0,0,0,.8)"; g.fillRect(0, 0, DS.W, 40); DS.sysWrap(DS.err, 2, 2, DS.W - 4, 8, "r"); }
  }
  DS.redraw = function () { if (ready) draw(); };
  function tapAt(x, y) {
    var id = null;
    for (var i = hits.length - 1; i >= 0; i--) { var h = hits[i]; if (x >= h[1] && x < h[1] + h[3] && y >= h[2] && y < h[2] + h[4]) { id = h[0]; break; } }
    if (o.tap) { try { o.tap(id, x, y); } catch (e) { err(e); } }
    draw();
  }
  function resize() {
    var dpr = window.devicePixelRatio || 1;      // 端末の実際の画素で整数倍にする（RG DDS の下画面 960x720 ならちょうど 3 倍）
    S = Math.max(1, Math.floor(Math.min(innerWidth * dpr / DS.W, innerHeight * dpr / DS.H) + 0.01));
    cv.width = DS.W * S; cv.height = DS.H * S;
    var k = Math.min(innerWidth / cv.width, innerHeight / cv.height);
    cv.style.width = cv.width * k + "px"; cv.style.height = cv.height * k + "px";
  }

  DS.start = function (opts) {
    // 言葉を決める：?lang= → アプリの設定 → 端末の言語．日本語以外なら辞書を読んでから始める
    var want = DS.q.get("lang") || (window.emulink && emulink.lang ? emulink.lang() : "") || "ja";
    if (want !== "ja" && !DS._langDone && document.head) {
      DS._langDone = true; DS.lang = want; var sc = document.createElement("script"); sc.src = "en.js"; sc.onload = sc.onerror = function () { DS.start(opts); }; document.head.appendChild(sc); return;
    }
    o = opts; DS.W = o.w || 320; DS.H = o.h || 240;
    cv = document.getElementById("c"); g = DS.g = cv.getContext("2d");
    if (o.font) setFont(o.font);
    var names = Object.keys(o.assets || {}), left = names.length;
    function go() {
      ready = true;
      if (o.init) { try { o.init(DS.V); } catch (e) { err(e); } }
      cv.addEventListener("pointerdown", function (e) {
        var r = cv.getBoundingClientRect(); tapAt((e.clientX - r.left) / r.width * DS.W, (e.clientY - r.top) / r.height * DS.H); e.preventDefault();
      });
      addEventListener("resize", resize); resize();
      run();
    }
    function run() {
      var script = DS.q.get("script"), mock = DS.q.get("mock");
      // 長い値の列は URL に載らないので，?data=URL でファイルから受け取れる（配列なら script，それ以外は mock）
      if (DS.q.get("data") && !DS._data) {
        fetch(DS.q.get("data")).then(function (r) { return r.text(); }).then(function (t) { DS._data = t; run(); });
        return;
      }
      if (DS._data) { if (DS._data.replace(/^\s+/, "")[0] === "[") script = DS._data; else mock = DS._data; }
      if (script) {            // 仮の値とタッチを順に流す：[{"v":{…}}, {"tap":[x,y]}, {"wait":n}, …]
        mockMode = true; var steps = JSON.parse(script), i = 0;
        (function next() {
          if (i >= steps.length) { draw(); window.__done = true; return; }
          var s = steps[i++];
          if (s.v) apply(s.v, true);
          draw();
          if (s.tap) tapAt(s.tap[0], s.tap[1]);
          setTimeout(next, s.wait || 20);
        })();
      } else if (mock) { mockMode = true; apply(JSON.parse(mock), true); draw(); window.__done = true; setInterval(draw, 66); }
      else {
        if (!window.emulink) setInterval(function () {
          fetch("/ram.json", { cache: "no-store" }).then(function (r) { return r.json(); })
            .then(function (d) { if (d._error) DS.connected = false; else apply(d, true); }).catch(function () { DS.connected = false; });
        }, 100);
        setInterval(draw, 66);
      }
    }
    if (!left) return go();
    names.forEach(function (n) {
      var im = new Image(); DS.img[n] = im;
      im.onload = im.onerror = function () { if (--left === 0) go(); };
      im.src = o.assets[n];
    });
  };
  return DS;
})();
