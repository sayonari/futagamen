/* ドルアーガの塔 2画面目 ―― 石の塔と，巻物の攻略書
 *  宝箱 … 今いる階の宝箱の出し方・効果（ヒントは「見せる／少しだけ／見せない」），あといくつで出るか，取りのがしの警告
 *  宝物 … 持っている宝の一覧（60階ぶんのマス．タッチで説明）
 *  迷路 … 今の階の迷路の全体図と，自分・鍵・とびら・宝箱の位置，通る場所の印
 *  記録 … 階ごとの最高記録（クリア時の残りタイム），やられた回数
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var HINTS = window.DRUAGA_HINTS, NEEDS = window.DRUAGA_NEEDS;
  var TABS = ["宝箱", "宝物", "迷路", "記録"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("druaga_ds", null) || { hide: false, best: {}, deaths: {}, chest: {}, total: 0, top: 0 };
  var reveal = {}, sel = +(DS.q.get("sel") || 0), got = null, prev = null, lastTime = 0, playFloor = 0, resetArm = 0, mazeCache = {};
  var KIND = { must: ["かならず取る", "r"], good: ["取ると楽", "n"], opt: ["どちらでも", "g"], trap: ["取ると損", "p"], none: ["宝箱なし", "g"] };
  var ROWS = 7, COLS = 16;

  function persist() { DS.save("druaga_ds", save); }
  function has(V, n) { return V["i" + n] > 0; }
  function hint(f) { return HINTS[f] || { n: "", h: "", e: "", k: "none" }; }
  function timeOf(V) {
    var s = "";
    for (var i = 0; i < 5; i++) { var d = V["t" + i] - 0x60; s += (d >= 0 && d <= 9) ? d : (s ? "0" : ""); }
    return +s || 0;
  }
  function inGame(V) { return V.floor >= 1 && V.floor <= 60; }
  // 宝箱の状態：0=まだ 1=出た 2=取った 3=この階には無い
  function chestState(V) {
    var f = V.floor;
    if (hint(f).k === "none") return 3;
    if (V.taken || has(V, f)) return 2;
    return V.chest ? 1 : 0;
  }
  // ヒントの見せ方：0 見せる 1 少しだけ 2 見せない．前の版の記録（hide）も読む
  function level() { return save.lv === undefined ? (save.hide ? 2 : 0) : save.lv; }
  function lvOf(f) { return reveal[f] ? 0 : level(); }
  function hidden(f) { return lvOf(f) > 0; }

  // ---- 迷路：階数だけから作る（PRG $C668〜 と同じ手順．games/druaga/mazegen.py と同じ内容）----
  function mazeGen(floor) {
    if (mazeCache[floor]) return mazeCache[floor];
    var s54 = (floor * 3 + 3) & 255, s53 = (s54 + 2) & 255, m = [], i;
    for (i = 0; i < 128; i++) m.push(0);
    function rng() {
      s53 = (s53 * 5 + 1) & 255;
      var carry = s54 >> 7; s54 = (s54 << 1) & 255;
      if (carry === ((s54 >> 5) & 1)) s54 = (s54 + 1) & 255;
      return s54 ^ s53;
    }
    var DIRS = [[0x11, 0x14, -16], [0x14, 0x11, 16], [0x18, 0x12, -1], [0x12, 0x18, 1]], ND = [-16, 16, -1, 1];
    for (var start = 0x10; start !== 0x70; start++) {
      for (i = 0; i < 128; i++) m[i] &= 15;
      var cur = start;
      if (m[cur] !== 0) continue;
      for (;;) {
        if ((cur & 15) === 15) break;
        var free = false;
        for (i = 0; i < 4; i++) if (!(m[(cur + ND[i]) & 127] & 0xF0)) free = true;
        if (!free) break;
        var d, nx;
        do { d = DIRS[rng() & 3]; nx = (cur + d[2]) & 127; } while (m[nx] & 0xF0);
        var old = m[nx]; m[nx] |= d[1]; m[cur] |= d[0]; cur = nx;
        if (old || (cur & 15) === 15 || cur >= 0x70 || cur < 0x10) break;
      }
    }
    if (floor === 60) {
      for (i = 0; i < 128; i++) m[i] = 0x0A;
      for (var x = 0x0E, k = 0; k < 7; k++, x += 0x10) { m[x] = 8; m[x + 1] = 2; }
    }
    for (i = 0; i < 128; i++) m[i] &= 15;
    return (mazeCache[floor] = m);
  }
  function wallRight(m, r, c) { return c === COLS - 1 || !!(m[r * 16 + c] & 4) || !!(m[(r + 1) * 16 + c] & 1); }
  function wallDown(m, r, c) { return r === ROWS - 1 || (c > 0 && !!(m[(r + 1) * 16 + c - 1] & 2)) || !!(m[(r + 1) * 16 + c] & 8); }

  // ---- 取りのがしの警告 ----
  function warnings(V) {
    var f = V.floor, h = hint(f), out = [], cs = chestState(V), hid = hidden(f);
    if (h.bal && !has(V, h.bal) && cs !== 2) out.push(["r", h.bal + "階のバランスが無い！ この階の宝は呪いの品になる．取らないこと"]);
    if (h.lock && !has(V, h.lock) && cs !== 2) out.push(["o", "この階は鍵つきの宝箱．" + h.lock + "階のアンロックが無いと開かない"]);
    if (h.k === "trap" && cs !== 2 && !hid) out.push(["p", "この階の宝は取ると損．出ても取らないほうがよい"]);
    if (h.k === "must" && cs !== 2 && !(h.bal && !has(V, h.bal))) {
      out.push([V.key ? "r" : "y", V.key ? "まだ宝を取っていない！ とびらに入る前に取ること" : "この階の宝は先で必要になる．取ってから上へ"]);
    }
    var seen = {};
    NEEDS.forEach(function (n) {
      var a = n[0], b = n[1];
      if (a >= f || has(V, a) || seen[a] || (b === f && (a === h.bal || a === h.lock))) return;
      if (b < 59 && (has(V, b) || b < f)) return;      // もう使い終わった／相手の階を過ぎた（その階自体の警告が別に出る）
      seen[a] = 1;
      out.push(["r", a + "階の" + (level() ? "宝" : hint(a).n) + "を取っていない → " + n[2]]);
    });
    return out;
  }

  // ---- 記録 ----
  // やられた直後は階数（$C0）が一瞬だけ 1 つ下がってから戻る（実測）．その間は直前に遊んでいた階として扱う
  function fixFloor(V) {
    if (!V.play && playFloor && V.floor === playFloor - 1) V.floor = playFloor;
  }
  function update(V, first) {
    fixFloor(V);
    var f = V.floor, t = timeOf(V), now = { f: f, lives: V.lives, chest: V.chest, taken: V.taken, key: V.key, play: V.play };
    if (prev && !first) {
      if (playFloor >= 1 && f === playFloor + 1 && prev.f === playFloor) {     // 遊んでいた階の 1 つ上へ進んだ＝クリア
        if (!(save.best[playFloor] >= lastTime)) save.best[playFloor] = lastTime;
        persist();
      }
      if (inGame(V) && prev.f >= 1 && V.lives < prev.lives) death(f);
      if (f === 0 && prev.f >= 1 && prev.lives === 0) death(prev.f);   // 最後の1人がやられてタイトルへ
      if (inGame(V) && f === prev.f && !prev.chest && V.chest && !(save.chest[f] >= t)) { save.chest[f] = t; persist(); }
      if (inGame(V) && f === prev.f && !prev.chest && V.chest) { DK.kick("out"); DS.buzz(60); }
      if (inGame(V) && f === prev.f && !prev.taken && V.taken) { DK.kick("got"); DS.buzz(40); }
      if (inGame(V) && f === prev.f && !prev.key && V.key) DK.kick("key");
    }
    if (inGame(V)) {
      if (V.play) { lastTime = t; playFloor = f; }
      if (f > save.top) { save.top = f; persist(); }
      if (!prev || prev.f !== f) sel = f;
    }
    if (f === 0) playFloor = 0;
    prev = now;
  }
  function death(f) { save.deaths[f] = (save.deaths[f] || 0) + 1; save.total++; persist(); }

  // ---- あといくつで宝箱が出るか（自前アプリのとき．PRG $8A89〜 の判定と同じ値を見る）----
  var CORNER = [8, 4, 2, 1];                 // 左上 右上 左下 右下
  function prog(V) {
    if (!DS.ext || V.kn === undefined || V.ura) return null;
    var f = V.floor, L = [], i, n = Math.min(8, V.kn);
    for (i = 0; i < n; i++) L.push(V["k" + i]);
    function kills(t) { return L.filter(function (k) { return k === t; }).length; }
    function order(ic, ty) { for (var q = 0; q < ty.length && q < L.length && L[q] === ty[q]; q++); return { ic: ic, m: ty.length, n: q, bad: L.length > q, u: "匹", seq: 1 }; }
    function corners(mask) { var c = 0; for (var q = 0; q < 4; q++) if (V.cor & mask & 1 << q) c++; return { ic: null, m: mask === 15 ? 4 : 2, n: c, u: "か所", cor: mask }; }
    switch (f) {
      case 1: return { ic: ["sg"], m: 3, n: kills(0x21), u: "匹" };
      case 2: return { ic: ["sk"], m: 2, n: kills(0x29), u: "匹" };
      case 5: return { ic: ["mage"], m: 3, n: V.bw, u: "回" };
      case 13: return { ic: ["black"], m: 7, n: V.kn, u: "匹" };
      case 17: return { ic: ["ghost"], m: 5, n: V.mg, u: "回" };
      case 18: case 21: case 51: return { m: 10, n: V.sec, u: "秒", bar: 1 };
      case 23: return order(["wizard", "wizard", "wizard"], [0x18, 0x18, 0x18]);
      case 30: return { ic: ["gil"], m: 3, n: V.st, u: "回" };
      case 43: return order(["sg", "sk", "sr", "sb", "sd", "sy"], [0x21, 0x29, 0x01, 0x11, 0x19, 0x31]);
      case 44: return order(["druid", "mage", "sorc", "wizard"], [0x10, 0x00, 0x08, 0x18]);
      case 45: return has(V, 18) ? order(["lizard", "hyper", "mirror", "black", "knight"], [0x22, 0x2A, 0x02, 0x0A, 0x12]) : null;
      case 48: return corners(15);
      case 50: return corners(6);
      case 52: return { m: 4, n: V.br, u: "枚", wall: 1 };
      case 58: return { ic: ["gil"], m: 3, n: V.st, u: "か所" };
    }
    return null;
  }
  // 出し方にかかわる敵の絵（数えられない階でも，何をさがすかが分かるように）
  var WHO = { 3: ["knight", "knight"], 10: ["sr"], 12: ["druid"], 15: ["knight"], 26: ["druid"], 27: ["wispb"], 33: ["dragon"], 34: ["mirror", "mirror"], 35: ["roper", "roper"], 37: ["roperb"], 38: ["wizard"], 40: ["roper"], 41: ["quox"], 42: ["wispr"], 47: ["roperb"], 49: ["wizard"], 57: ["ishtar", "lizard"], 59: ["hyper", "wizard", "quox", "druaga"], 60: ["ishtar"], 20: ["druid"] };
  // 通る場所：[[行, 列], …]（左上から数えて 0 始まり）
  var SPOT = { 9: [[0, 7.5]], 30: [[1, 11]], 48: [[0, 0], [0, 15], [6, 0], [6, 15]], 50: [[0, 15], [6, 0]], 53: [[5, 8]], 54: [[1, 8]], 58: [[5, 8], [1, 8], [3, 8]], 46: [[0, 0], [0, 15], [6, 0], [6, 15]] };
  var CLUE = { E: ["敵を たおすこと", ""], D: ["とびら", ""], S: ["じゅもん", ""], W: ["外わくの壁", ""], M: ["マトック", ""], K: ["剣の ふりかた", "gils"], P: ["通る場所", "gil"], T: ["待つこと", ""], X: ["敵との すれちがい", ""], B: ["ボタンの おしかた", ""], N: ["鍵を 取るとき", ""], F: ["炎", ""] };

  // ---- 部品 ----
  var INK = "#3c2212", SOFT = "#80603a", RED = "#a4281c", GOLD = "#e8b040", CREAM = "#f2dfb0";
  var SERIF = "px 'Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP','Hiragino Kaku Gothic ProN','Noto Sans CJK JP',serif";
  function serif(s, x, y, z, c, al, mx, edge) {
    var g = DS.g, t = DS.tr(s); g.font = "900 " + z + SERIF; var w = g.measureText(t).width; mx = mx || 300;
    if (w > mx) { z = Math.max(z * 0.62, z * mx / w); g.font = "900 " + z + SERIF; }
    g.textBaseline = "top"; g.textAlign = al || "left"; if (edge) { g.lineJoin = "round"; g.strokeStyle = edge; g.lineWidth = 3; g.strokeText(t, x, y, mx); } g.fillStyle = c || INK; g.fillText(t, x, y, mx); g.textAlign = "left"; return Math.min(w, mx);
  }
  // 明朝の文を，幅 w・高さ h に収まる大きさで折り返す（日本語は「，」「．」が行の頭に来ないように）
  function swrap(s, x, y, w, h, z, c, mid) {
    var g = DS.g, t = DS.tr(s), en = !/[぀-ヿ一-鿿]/.test(t), out;
    for (; ; z -= 0.5) {
      g.font = "900 " + z + SERIF; out = []; var l = "";
      (en ? t.split(" ") : Array.from(t)).forEach(function (p) {
        var q = en ? (l ? l + " " + p : p) : l + p;
        if (l && g.measureText(q).width > w && (en || !/[，．）」！？ー]/.test(p))) { out.push(l); l = p.replace(/^\s+/, ""); } else l = q;
      });
      if (l) out.push(l); if (out.length * z * 1.24 <= h || z < 8) break;
    }
    if (mid) y += Math.max(0, (h - out.length * z * 1.24) / 2);
    g.textBaseline = "top"; g.textAlign = "left"; g.fillStyle = c || INK; out.forEach(function (l, i) { g.fillText(l.trim(), x, y + i * z * 1.24, w + z * 0.9); }); return out.length * z * 1.24;
  }
  // 折り返し：日本語は「，」「．」などが行の頭に来ないようにする（英語は共通の折り返し）
  function wrap(s, x, y, w, z, c, lh) {
    if (DS.tr(s) !== String(s)) return DS.sysWrap(s, x, y, w, z, c, lh); var L = [], l = ""; Array.from(String(s)).forEach(function (ch) { if (l && DS.sysW(l + ch, z) > w && !/[，．、。）」！？ーっッ]/.test(ch)) { L.push(l); l = ch.trim(); } else l += ch; }); if (l) L.push(l);
    L.forEach(function (t, i) { DS.sys(t, x, y + i * lh, z, c); }); return L.length;
  }
  function icon(f, x, y, s, a) {
    var im = DS.img.items; if (!im || !im.naturalWidth) return; var g = DS.g; g.save(); g.imageSmoothingEnabled = false; if (a !== undefined) g.globalAlpha = a;
    g.drawImage(im, ((f - 1) % 10) * 16, Math.floor((f - 1) / 10) * 16, 16, 16, x, y, 16 * (s || 1), 16 * (s || 1)); g.restore();
  }
  function box(x, y, w, h, c, lw) { var g = DS.g; g.strokeStyle = DS.COLORS[c] || c; g.lineWidth = lw || 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
  function sysButton(id, x, y, w, h, label, on) { DK.btn(id, x, y, w, h, label, on, { c: "#8c6a3c", c2: "#5c401e", line: "#e0b860" }); }
  function keyPic(x, y, s, c, rot) {
    var g = DS.g; g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s); g.fillStyle = "#3a1c04"; g.beginPath(); g.arc(-6, 0, 5.4, 0, 6.3); g.fill(); g.fillRect(-2, -2.2, 14, 4.4); g.fillRect(5, 0, 7.4, 6); g.fillStyle = c || "#f8b830"; g.beginPath(); g.arc(-6, 0, 4.3, 0, 6.3); g.fill(); g.fillRect(-2, -1.2, 13, 2.4); g.fillRect(6, 0, 2, 4.8); g.fillRect(9.2, 0, 2, 4.2); g.fillStyle = "#3a1c04"; g.beginPath(); g.arc(-6, 0, 1.9, 0, 6.3); g.fill(); g.fillStyle = "#fff8"; g.fillRect(-1, -0.9, 11, 0.7); g.restore();
  }
  function doorPic(x, y, s, lit) {                  // 石のとびら（中央下が x, y）
    var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#1c1410"; g.beginPath(); g.moveTo(-9, 0); g.lineTo(-9, -12); g.arc(0, -12, 9, 3.1416, 0); g.lineTo(9, 0); g.closePath(); g.fill(); g.fillStyle = lit ? "#ffe080" : "#b8bcc8"; g.beginPath(); g.moveTo(-7.4, 0); g.lineTo(-7.4, -12); g.arc(0, -12, 7.4, 3.1416, 0); g.lineTo(7.4, 0); g.closePath(); g.fill();
    g.fillStyle = lit ? "#b06a10" : "#6c7080"; g.fillRect(-0.6, -19, 1.2, 19); [-14, -9, -4].forEach(function (q) { g.fillRect(-7, q, 14, 1); }); g.fillStyle = "#1c1410"; g.fillRect(-2.8, -8, 1.4, 2.4); g.fillRect(1.4, -8, 1.4, 2.4); g.restore();
  }
  // 宝箱（中央下が x, y．o＝ふたの開き 0〜1）
  function chestPic(x, y, s, o, ghost) {
    var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); if (ghost) g.globalAlpha = ghost; var W = "#8a4c1c", D = "#4a240c", G = "#f0c048", H = "#a8641f";
    function lid(y0, h) { g.fillStyle = "#1c0c04"; DK.rr(g, -17, y0 - 1, 34, h + 2, 4); g.fill(); g.fillStyle = DK.grad(g, 0, y0, 0, y0 + h, [H, D]); DK.rr(g, -16, y0, 32, h, 3.4); g.fill(); g.fillStyle = G; g.fillRect(-16, y0 + h - 2.4, 32, 2); g.fillRect(-11, y0, 3, h); g.fillRect(8, y0, 3, h); g.fillStyle = "#fff6"; g.fillRect(-14, y0 + 0.8, 28, 0.9); }
    if (o > 0) { g.fillStyle = "#1c0c04"; g.fillRect(-15, -20, 30, 8); lid(-15 - 8 * o - 4, 7); g.fillStyle = DK.grad(g, 0, -17, 0, -10, ["#fff8c0", "#f0a020"]); g.fillRect(-14.5, -16.5, 29, 6); }
    g.fillStyle = "#1c0c04"; DK.rr(g, -17, -13, 34, 14, 2); g.fill(); g.fillStyle = DK.grad(g, 0, -12, 0, 0, [W, D]); g.fillRect(-16, -12, 32, 12); g.fillStyle = "#0003"; g.fillRect(-16, -6, 32, 0.8); g.fillStyle = G; g.fillRect(-16, -12, 32, 1.8); g.fillRect(-11, -12, 3, 12); g.fillRect(8, -12, 3, 12); g.fillRect(-16, -1.6, 32, 1.6); g.fillStyle = "#fff6"; g.fillRect(-16, -12, 32, 0.6);
    if (!(o > 0)) lid(-21, 9); g.fillStyle = "#1c0c04"; DK.rr(g, -4, -14.5, 8, 8, 1.6); g.fill(); g.fillStyle = "#ffdc70"; DK.rr(g, -3.1, -13.6, 6.2, 6.2, 1.2); g.fill(); g.fillStyle = "#3a1c04"; g.fillRect(-0.8, -12.4, 1.6, 3.6); g.restore();
  }
  function rays(cx, cy, r, c, n, sp) { var g = DS.g, a0 = DS.tick * (sp || 0.012), i; g.save(); g.fillStyle = DK.rad(g, cx, cy, 2, r, [c, "rgba(255,220,120,0)"]); for (i = 0; i < n; i++) { var a = a0 + i * 6.2832 / n; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a + 3.1416 / n) * r, cy + Math.sin(a + 3.1416 / n) * r); g.closePath(); g.fill(); } g.restore(); }
  function clip(x, y, w, h, fn) { var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(g); g.restore(); }

  // ---- 地：塔の石壁と，たいまつ ----
  function back() {
    DK.bg("stone", { key: "dr", c: "#574a4c", gap: "#1a1112", bh: 20, bw: 40, seed: 21, more: function (g, w, h) { g.globalCompositeOperation = "multiply"; g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#ffc090", "#b88890"]); g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; } });
    var g = DS.g, p = 0.75 + 0.25 * Math.sin(DS.tick * 0.9) * Math.sin(DS.tick * 0.37); g.save(); g.globalAlpha = 0.3 * p; g.fillStyle = DK.rad(g, 310, 20, 0, 130, ["#ffb040", "rgba(255,150,40,0)"]); g.fillRect(170, 0, 150, 150); g.restore();
  }
  // 巻物：上下に軸
  function scroll(x, y, w, h, key) {
    DK.put("scr" + key, x - 6, y - 6, w + 12, h + 14, function (g) {
      g.translate(6, 6); var R = DK.rnd(w + h), i; g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 14; g.shadowOffsetY = 8; g.beginPath(); g.moveTo(5, 6);
      g.lineTo(w - 5, 6); for (i = 1; i < 24; i++) g.lineTo(w - 5 + R() * 1.6 - 0.8, 6 + i * (h - 12) / 24); g.lineTo(w - 5, h - 6); g.lineTo(5, h - 6); for (i = 23; i > 0; i--) g.lineTo(5 + R() * 1.6 - 0.8, 6 + i * (h - 12) / 24); g.closePath(); g.fillStyle = CREAM; g.fill(); g.restore();
      g.save(); g.clip(); g.translate(4, 4); DK.paint.paper(g, w - 8, h - 8, { c: "#f6e6bc", c2: "#e6cd94", seed: 13, edge: "rgba(120,70,20,.32)" }); g.restore();
      g.fillStyle = DK.grad(g, 0, 8, 0, 20, ["rgba(60,30,0,.55)", "rgba(60,30,0,0)"]); g.fillRect(6, 8, w - 12, 12); g.fillStyle = DK.grad(g, 0, h - 18, 0, h - 8, ["rgba(60,30,0,0)", "rgba(60,30,0,.4)"]); g.fillRect(6, h - 18, w - 12, 10);
      [0, h - 10].forEach(function (yy) { g.fillStyle = "#2a1206"; DK.rr(g, -2, yy - 0.8, w + 4, 11.6, 4); g.fill(); g.fillStyle = DK.grad(g, 0, yy, 0, yy + 10, ["#c0703a", "#e8a868", "#7a3818", "#4a1e0a"]); DK.rr(g, 4, yy, w - 8, 10, 2); g.fill(); [[-1, 0], [w - 6, 0]].forEach(function (p) { g.fillStyle = DK.grad(g, 0, yy, 0, yy + 10, ["#fff0a8", "#e8b038", "#8c5410"]); DK.rr(g, p[0], yy - 0.4, 7, 10.8, 2.5); g.fill(); }); });
    });
  }
  // 石の札
  function slab(x, y, w, h, key, c) { DK.card(x, y, w, h, { c: c || "#a39a92", c2: "#6c625e", kind: "steel", line: "#3a3030", r: 3, key: "sl" + (key || ""), more: function (g, w, h) { g.strokeStyle = "#ffffff50"; g.lineWidth = 0.8; DK.rr(g, 2.4, 2.4, w - 4.8, h - 4.8, 2); g.stroke(); } }); }

  // ---- 左：60階の塔．いまの階に灯がともる ----
  var TX = 3, TW = 64, TH = 205;
  function floorY(f) { return 170 - (f - 1) * 2.45; }
  function tower(V) {
    DK.put("tower", TX, 3, TW, TH, function (g, w, h) {
      DK.rr(g, 0, 0, w, h, 4); g.save(); g.clip(); g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#141036", "#3c2462", "#b0505c", "#f0a050"]); g.fillRect(0, 0, w, h); var R = DK.rnd(4), i;
      for (i = 0; i < 40; i++) { g.globalAlpha = 0.3 + R() * 0.7; g.fillStyle = "#fff"; g.fillRect(R() * w, R() * 90, 0.7, 0.7); } g.globalAlpha = 1; g.fillStyle = "#fff0c0"; g.beginPath(); g.arc(12, 24, 6.4, 0, 6.3); g.fill(); g.fillStyle = "#1c143e"; g.beginPath(); g.arc(14.6, 22.4, 5.8, 0, 6.3); g.fill();
      g.fillStyle = "#5c2c44"; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 158); g.lineTo(14, 146); g.lineTo(28, 160); g.lineTo(48, 142); g.lineTo(w, 156); g.lineTo(w, h); g.fill();
      function hw(y) { return 10.5 + (y - 22) * 0.082; }            // 塔の半分の幅
      var cx = w / 2; g.fillStyle = "#1a0c18"; g.beginPath(); g.moveTo(cx - hw(20) - 1.5, 20); g.lineTo(cx + hw(20) + 1.5, 20); g.lineTo(cx + hw(h) + 1.5, h); g.lineTo(cx - hw(h) - 1.5, h); g.fill();
      for (i = 0; i < 60; i++) { var y = floorY(i + 1) - 3, a = hw(y); g.fillStyle = DK.grad(g, cx - a, 0, cx + a, 0, i % 10 === 9 ? ["#b88a58", "#f0cc90", "#9a6a44", "#5c3430"] : i & 1 ? ["#94685a", "#c89c78", "#84543e", "#48282c"] : ["#a07464", "#d8ac84", "#8e5c44", "#50302e"]); g.fillRect(cx - a, y - 1.2, a * 2, 2.5); if (i % 10 !== 9) { g.fillStyle = "#2a1420"; for (var k = -2; k <= 2; k++) if ((i + k) & 1) g.fillRect(cx + k * a * 0.36 - 0.7, y - 0.6, 1.4, 1.5); } }
      g.fillStyle = "#d8ac84"; [-9, -3, 3, 9].forEach(function (q) { g.fillRect(cx + q - 2, 15, 4, 6); }); g.fillStyle = "#1a0c18"; g.fillRect(cx - 11, 19, 22, 0.8); g.fillStyle = "#d02c2c"; g.beginPath(); g.moveTo(cx, 4); g.lineTo(cx + 10, 7.5); g.lineTo(cx, 11); g.fill(); g.fillStyle = "#f0d8a0"; g.fillRect(cx - 0.7, 4, 1.3, 12);
      g.restore(); g.strokeStyle = "#e0b058"; g.lineWidth = 1.6; DK.rr(g, 0.8, 0.8, w - 1.6, h - 1.6, 4); g.stroke(); g.strokeStyle = "#3a1c10"; g.lineWidth = 0.8; DK.rr(g, 2.2, 2.2, w - 4.4, h - 4.4, 3); g.stroke();
    });
    var g = DS.g, cx = TX + TW / 2, i;
    if (!inGame(V)) { slab(TX + 3, 174, TW - 6, 32, "fl", "#c4b8a8"); serif("全60階", cx, 182, 14, "#401c10", "center", 52); return; }
    var f = V.floor, y = floorY(f), p = DK.pulse(20), a = 14 + (y - 25) * 0.082;
    [10, 20, 30, 40, 50, 60].forEach(function (q) { DS.sys("" + q, TX + TW - 4, floorY(q) - 4, 7, "#ffe8c0", "right"); });
    g.fillStyle = DK.rad(g, cx, y, 0, 26, ["rgba(255,220,90," + (0.5 + 0.35 * p) + ")", "rgba(255,180,40,0)"]); g.fillRect(cx - 26, y - 26, 52, 52); g.fillStyle = "#fff4a8"; g.fillRect(cx - a, y - 1.6, a * 2, 3.2); g.fillStyle = "#ff9020"; g.fillRect(cx - a, y + 1, a * 2, 0.7);
    DK.sticker((DS.tick >> 3) & 1 ? "gilr" : "gilr2", TX + 9, y, 0.85, { edge: 1.1, flat: 1 });
    // 階の札
    slab(TX + 3, 174, TW - 6, 32, "fl", "#c4b8a8"); var s = "" + f, k = s.length > 1 ? 2.33 : 3, w = s.length * 8 * k; DK.num(s, cx - w / 2 - 7, 190 - 4 * k, k, "#401c10", { sh: "#fff6" }); serif("階", cx + w / 2 - 6, 184, 13, "#401c10", "left", 14);
  }
  // 右上：タイム・残り・鍵・宝箱
  function status(V, x, w) {
    slab(x, 3, w, 23, "st" + w, "#8c8078"); var g = DS.g, t = timeOf(V), cs = chestState(V), i, low = t <= 5000;
    DK.num(DS.pad(t, 5), x + 24, 8, 1.67, low ? "#ffb0a0" : "#fff8e0", { sh: "#201410" }); g.strokeStyle = "#fff0c0"; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 13, 14.5, 6, 0, 6.3); g.moveTo(x + 13, 10.8); g.lineTo(x + 13, 14.5); g.lineTo(x + 16, 16); g.stroke();
    for (i = 0; i < Math.min(3, V.lives); i++) DK.artc("gil", x + 104 + i * 13, 14.5, 0.85); if (V.lives > 3) DK.num("+" + (V.lives - 3), x + 140, 11, 1, "#fff"); if (!V.lives) DS.sys("さいごの1人", x + 98, 9.5, 9, "#ffc0a0");
    var kx = x + w - 84; DK.well(kx - 14, 5.5, 30, 18, "#0006"); if (V.key) { keyPic(kx + 0.5, 14, 0.95); } else { g.globalAlpha = 0.3; keyPic(kx + 0.5, 14, 0.95, "#c0b8b0"); g.globalAlpha = 1; }
    DK.well(kx + 20, 5.5, 58, 18, cs === 1 ? "#c06810" : "#0006"); if (cs !== 3) chestPic(kx + 32, 21.5, 0.56, cs === 2 ? 1 : 0, cs === 0 ? 0.55 : 1); DK.fitx(["まだ", "出た！", "取った", "なし"][cs], kx + (cs === 3 ? 49 : 60), 9.5, 10, ["#d8ccc0", (DS.tick >> 2) & 1 ? "#fff" : "#ffe070", "#a0f090", "#c0b4a8"][cs], "center", 33, true);
  }

  // ---- 宝箱（出し方）----
  var LV = ["見せる", "少しだけ", "見せない"], SX = 74, SW = 240;
  function lvSwitch(x, y) {
    var g = DS.g, w = 34, i, L = level(); DK.rr(g, x, y, w * 3 + 2, 16, 8); g.fillStyle = "#8c6434"; g.fill(); DK.rr(g, x + 1 + L * w, y + 1, w, 14, 7); g.fillStyle = DK.grad(g, 0, y, 0, y + 16, ["#c84030", "#8c2018"]); g.fill();
    for (i = 0; i < 3; i++) { DK.fitx(LV[i], x + 1 + w * (i + 0.5), y + 3.6, 8, i === L ? "#fff4d0" : "#f0d8a0", "center", w - 5, i === L); DS.hit("lv:" + i, x + i * w, y - 5, w + 1, 26); }
  }
  function drawHint(V) {
    back(); tower(V);
    if (!inGame(V)) { cover(); return; }
    status(V, SX - 2, 246); scroll(SX, 30, SW, 180, "h"); var g = DS.g, f = V.floor, h = hint(f), cs = chestState(V), lv = lvOf(f), K = KIND[h.k], none = h.k === "none", X = 84, R = 304;
    if (cs === 1) { drawOut(V, h, f, lv); return; }
    // 1段め：この階の宝／見せ方
    var KC = { must: "#a8281c", good: "#3c7a30", opt: "#7c6440", trap: "#6c3888", none: "#7c6440" }[h.k]; if (lv < 2 || none) DK.tag(K[0], X, 41, { bg: KC, z: 9, w: 68 }); else DK.tag("ひみつ", X, 41, { bg: "#7c6440", z: 9, w: 68 }); lvSwitch(R - 104, 41);
    if (lv === 2 && !none) { sealed(); warn(V, 182, 1); return; }
    // 2段め：宝の絵と名前
    if (!none) {
      DK.card(X, 61, 38, 36, { c: "#4a2418", c2: "#1c0c0a", line: "#d8a440", lw: 1.4, r: 3, key: "nic" }); clip(X + 1, 62, 36, 34, function () { rays(X + 19, 79, 30, "rgba(255,200,90,.55)", 9); }); icon(f, X + 3, 63, 2);
      serif(h.n, X + 44, 61, 17, INK, "left", R - X - 44); wrap(h.e, X + 44, 82, R - X - 46, 8, SOFT, 9.5);
    }
    g.fillStyle = "#a8783c"; g.fillRect(X, 101.5, R - X, 0.7);
    // 3段め：出し方
    if (none) { serif("この階に 宝箱はない", 194, 66, 18, INK, "center", 210); if (h.h) swrap(h.h.replace("宝箱なし．", ""), X, 106, R - X, 50, 13, INK, 1); else serif("鍵を取って とびらへ いそごう", 194, 122, 14, RED, "center", 210); }
    else if (V.ura) { swrap("裏の塔では 出し方が ちがう．この巻物は 表の塔のもの", X, 108, R - X, 44, 15, RED, 1); }
    else {
      g.fillStyle = RED; DK.rr(g, X, 106, 19, 47, 2); g.fill(); g.strokeStyle = "#f0c878"; g.lineWidth = 0.6; DK.rr(g, X + 1.6, 107.6, 15.8, 43.8, 1); g.stroke();
      if (DS.lang === "ja") ["出", "し", "方"].forEach(function (c, i) { serif(c, X + 9.5, 108.5 + i * 14, 13, "#fff0c8", "center", 18); }); else { g.save(); g.translate(X + 9.5, 129.5); g.rotate(-1.5708); serif("出し方", 0, -6, 12, "#fff0c8", "center", 42); g.restore(); }
      if (lv === 1) { var C = CLUE[h.c]; serif("手がかり", X + 26, 106, 10, SOFT); serif(C[0], X + 26, 119, 21, INK, "left", 150); serif("に ひみつがある", X + 26, 142, 10, SOFT); if (C[1]) DK.sticker(C[1], R - 24, 128, 2, { edge: 1.6 }); else serif("？", R - 20, 106, 38, "#c89c60", "center", 40); }
      else swrap(h.h, X + 25, 105, R - X - 25, 49, 18, INK, 1);
    }
    // 4段め：あと いくつ
    if (cs === 2) { DK.stamp("手に\n入れた", R - 26, 134, 24, "#c02818", -0.2, 12); if (!none) serif(V.key ? "とびらへ いそごう" : "つぎは 鍵を取って とびらへ", X, 160, 15, "#3c7a30", "left", 190); }
    else if (!none && !V.ura) band(V, f, h, lv);
    warn(V, 182, 1);
  }
  function band(V, f, h, lv) {
    var g = DS.g, X = 84, R = 304, y = warnings(V).length ? 155 : 163, P = lv === 0 ? prog(V) : null, i, who = lv === 0 && WHO[f];
    if (f === 14) { var t = timeOf(V) - 5000; if (t > 0) P = { m: 15000, n: 15000 - t, u: "", bar: 1, left: t }; }
    if (P) {
      var left = Math.max(0, P.left || P.m - P.n), one = left === 1 && !P.bar, w = P.bar ? 118 : Math.min(130, P.m * 26), q = w / P.m;
      if (P.bar) { DK.well(X, y + 6, w, 12, "#6c4a24"); DK.rr(g, X + 1, y + 7, Math.max(4, (w - 2) * Math.min(1, P.n / P.m)), 10, 3); g.fillStyle = DK.grad(g, 0, y + 6, 0, y + 18, ["#ffd860", "#d08018"]); g.fill(); }
      else for (i = 0; i < P.m; i++) {
        var on = i < P.n, cx = X + q * (i + 0.5), cy = y + 12, now = i === P.n && DK.pulse(12) > 0.4; DK.rr(g, cx - q / 2 + 1.5, y, q - 3, 24, 3); g.fillStyle = on ? "#b89058" : now ? "#fff0a0" : "#d8bc84"; g.fill(); g.strokeStyle = now ? RED : "#8c6434"; g.lineWidth = now ? 1.4 : 0.7; g.stroke();
        if (P.wall) { g.fillStyle = "#8c3820"; g.fillRect(cx - 7, cy - 6, 14, 12); g.fillStyle = "#d8a080"; g.fillRect(cx - 7, cy - 2.4, 14, 0.8); g.fillRect(cx - 7, cy + 1.8, 14, 0.8); g.fillRect(cx, cy - 6, 0.8, 4); g.fillRect(cx - 4, cy - 2, 0.8, 4); g.fillRect(cx + 3, cy + 2, 0.8, 4); }
        else if (P.ic) { var s = Math.min(1.33, (q - 6) / DK.size(P.ic[i % P.ic.length])[0]); DK.artc(P.ic[i % P.ic.length], cx, cy, s, { a: on ? 0.35 : 1 }); } else serif("" + (i + 1), cx, cy - 7, 13, on ? "#8c6434" : INK, "center", q);
        if (on) { g.strokeStyle = RED; g.lineWidth = 2.6; g.beginPath(); g.moveTo(cx - 6, cy - 6); g.lineTo(cx + 6, cy + 6); g.moveTo(cx + 6, cy - 6); g.lineTo(cx - 6, cy + 6); g.stroke(); }
      }
      if (P.bad) serif("順番が ちがう！", R, y + 5, 14, RED, "right", R - X - w - 6);
      else if (left > 0) { var nx = R - 2; if (P.u) { var uw = serif(P.u, nx, y + 8, 13, one ? RED : INK, "right", 34); nx -= uw + 3; } var ns = "" + left, k = ns.length > 3 ? 1.67 : one ? 3 + DK.pulse(12) * 0.3 : 2.67; DK.num(ns, nx, y + 12 - 4 * k, k, one ? "#d82818" : INK, { al: "right", edge: "#fff4cc" }); nx -= ns.length * 8 * k + 4; serif("あと", nx, y + 8, 12, one ? RED : INK, "right", 30); }
      return;
    }
    if (lv === 0 && SPOT[f]) { mini(V, X, y - 1, 118, 26, f); serif("この場所", X + 126, y + 4, 14, RED, "left", 90); return; }
    if (who) { who.forEach(function (n, i) { DK.sticker(n, X + 16 + i * 32, y + 11, 1.5, { edge: 1.3 }); }); serif(f === 20 ? "を たおさない" : "を さがせ", X + 8 + who.length * 32, y + 4, 14, INK, "left", R - X - who.length * 32 - 8); return; }
    chestPic(X + 20, y + 24, 1, 0); serif("宝箱は まだ 出ていない", X + 46, y + 5, 14, SOFT, "left", R - X - 46);
  }
  function mini(V, x, y, w, h, f) {
    var g = DS.g, s = Math.min(w / 16, h / 7) , ww = 16 * s, i; s = 118 / 16; h = 26; DS.rect(x, y, 118, h, "#5c1810"); box(x, y, 118, h, "#c8a068"); (SPOT[f] || []).forEach(function (p, i) { var cx = x + (p[1] + 0.5) * s, cy = y + (p[0] + 0.5) * h / 7, q = DK.pulse(16); g.fillStyle = "rgba(255,230,90," + (0.4 + q * 0.5) + ")"; g.beginPath(); g.arc(cx, cy, 5, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(cx, cy, 2.2, 0, 6.3); g.fill(); if (f === 58) DS.sys("" + (i + 1), cx + 6, cy - 4.5, 8, "#fff"); });
  }
  function warn(V, y, one) {                 // 取りのがしの警告（赤い帯）
    var ws = warnings(V), g = DS.g, X = 81, w = 226, h = 21; if (!ws.length) return; y -= 2; var a = ws[0], hot = a[0] === "r" || a[0] === "p", more = ws.length > 1 ? 30 : 0, mw = w - 16 - more, t = DS.tr(a[1]);
    g.fillStyle = hot ? "#a8281c" : "#8a5a20"; g.beginPath(); g.moveTo(X, y); g.lineTo(X + w, y); g.lineTo(X + w - 4, y + h / 2); g.lineTo(X + w, y + h); g.lineTo(X, y + h); g.lineTo(X + 4, y + h / 2); g.closePath(); g.fill(); g.fillStyle = "#ffe08050"; g.fillRect(X + 4, y + 1, w - 8, 0.6); g.fillRect(X + 4, y + h - 1.6, w - 8, 0.6);
    if (DK.fitw(a[1], 9.5) <= mw) DK.fitx(a[1], X + 9, y + 5, 9.5, "#fff6d8", "left", mw, true);
    else { var sp = DS.lang === "ja" ? "" : " ", ps = sp ? t.split(" ") : t.split(/(?<=[！．→])/), l1 = "", l2 = ""; ps.forEach(function (q) { if (!l2 && (!l1 || DK.fitw(l1 + sp + q, 8.5) <= mw * 0.93)) l1 += (l1 ? sp : "") + q; else l2 += (l2 ? sp : "") + q; }); raw(l1, X + 9, y + 2, 8.5, mw); raw(l2.trim(), X + 9, y + 11, 8.5, mw); }
    if (more) { DK.rr(g, X + w - 37, y + 4.5, 30, 12, 6); g.fillStyle = "#ffe080"; g.fill(); DK.fitx("ほか" + (ws.length - 1), X + w - 22, y + 6, 8, "#5a1808", "center", 27, true); DS.hit("tab:1", X + w - 48, y - 4, 50, 28); }
  }
  function raw(t, x, y, z, w) { var g = DS.g; g.font = "bold " + z + "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textBaseline = "top"; g.textAlign = "left"; g.fillStyle = "#fff6d8"; g.fillText(t, x, y, w); }
  function sealed() {                        // 見せない：封をした巻物
    var g = DS.g; DK.put("seal", 90, 64, 208, 74, function (g, w, h) {
      g.save(); g.shadowColor = "rgba(60,30,0,.5)"; g.shadowBlur = 8; g.shadowOffsetY = 4; g.fillStyle = DK.grad(g, 0, 14, 0, 60, ["#c8a468", "#f6e4b4", "#d0ac6c", "#8c6434"]); DK.rr(g, 14, 14, w - 28, 46, 6); g.fill(); g.restore();
      [6, w - 20].forEach(function (x) { g.fillStyle = DK.grad(g, 0, 8, 0, 66, ["#c0703a", "#e8a868", "#7a3818"]); DK.rr(g, x, 9, 14, 56, 4); g.fill(); }); g.fillStyle = "#a8281c"; g.fillRect(w / 2 - 6, 12, 12, 50); g.fillStyle = "#c83828"; g.beginPath(); g.arc(w / 2, 37, 17, 0, 6.3); g.fill(); g.strokeStyle = "#7c1810"; g.lineWidth = 1.6; g.beginPath(); g.arc(w / 2, 37, 13, 0, 6.3); g.stroke();
    });
    serif("封", 194, 91, 18, "#ffe0a0", "center", 30); sysButton("reveal", 122, 142, 144, 26, "この階だけ 開く");
  }
  function drawOut(V, h, f, lv) {             // 宝箱が出た！
    var g = DS.g, cx = 134, cy = 158, t = DK.t("out", 14), o = t < 0 ? 1 : Math.min(1, t * 1.6), up = t < 0 ? 1 : t; clip(80, 41, 228, 158, function () { g.fillStyle = "rgba(255,214,90,.35)"; g.fillRect(80, 41, 228, 158); rays(cx, cy - 32, 210, "rgba(255,150,20,.85)", 14, 0.03); });
    chestPic(cx, cy + 24, 2.6, o); g.fillStyle = DK.rad(g, cx, cy - 50, 0, 40, ["rgba(255,255,220,.95)", "rgba(255,240,150,0)"]); g.fillRect(cx - 40, cy - 90, 80, 80); if (lv < 2) icon(f, cx - 24, cy - 76 + (1 - up) * 40 + Math.sin(DS.tick * 0.2) * 2, 3); else serif("？", cx, cy - 74, 40, RED, "center", 60);
    for (var i = 0; i < 5; i++) if ((DS.tick + i * 9) % 40 < 10) DK.glint(cx - 44 + i * 22, cy - 60 + (i * 37 % 50), 6, "#fff");
    var s = 1 + 0.03 * DK.pulse(12); g.save(); g.translate(244, 70); g.scale(s, s); serif("宝箱が", 0, -22, 21, RED, "center", 116, "#fff8dc"); serif("出た！", 0, 2, 27, RED, "center", 116, "#fff8dc"); g.restore();
    if (lv < 2) swrap(h.n, 196, 106, 104, 34, 13, INK, 1); g.fillStyle = "#3c2212"; DK.rr(g, 192, 143, 112, 44, 4); g.fill(); var bad = warnings(V).filter(function (w) { return w[0] === "p" || w[1].indexOf("バランス") > 0; })[0]; if (bad && lv < 2) swrap(bad[1], 197, 145, 98, 40, 9, "#ffc0a0", 1); else { serif("スタート地点へ", 248, 147, 13, "#ffe9a8", "center", 104); serif("もどって 取ろう", 248, 165, 13, "#ffe9a8", "center", 104); }
  }
  function cover() {                         // 表紙（タイトル画面のとき）
    scroll(SX, 12, SW, 196, "c"); var g = DS.g; serif("ドルアーガの塔", 194, 34, 27, RED, "center", 210); serif("宝箱の 書", 194, 68, 15, INK, "center", 200); [1, 18, 33, 45, 52].forEach(function (f, i) { icon(f, 102 + i * 38, 86 + Math.abs(i - 2) * 5, 2); }); chestPic(194, 168, 1.7, 1); DK.sticker("gilr", 122, 148, 2, { edge: 1.6 }); DK.sticker("druaga", 266, 148, 2, { edge: 1.6 }); serif("階に 入ると 出し方が ひらく", 194, 177, 13, INK, "center", 200);
  }

  // ---- 宝物 ----
  var GX = 7, GY = 7, CW = 30.6, CH = 23;
  function grid(V, cell) {
    for (var f = 1; f <= 60; f++) {
      var x = GX + ((f - 1) % 10) * CW, y = GY + Math.floor((f - 1) / 10) * CH; cell(f, x, y);
      if (inGame(V) && f === V.floor) { DS.g.lineJoin = "round"; box(x, y, CW - 1, CH - 1, DK.pulse(16) > 0.5 ? "#ffe060" : "#ff9020", 2); }
      if (f === sel) box(x + 0.5, y + 0.5, CW - 2, CH - 2, "#fff", 1.6); DS.hit("f:" + f, x, y, CW, CH);
    }
  }
  function drawItems(V) {
    back(); var cur = inGame(V) ? V.floor : 0, n = 0, g = DS.g; DK.card(3, 3, 314, 145, { c: "#3a2420", c2: "#1c1010", line: "#d8a440", lw: 1.4, r: 4, key: "shelf" });
    grid(V, function (f, x, y) {
      var h = hint(f), own = has(V, f), miss = h.k === "must" && !own && f < cur; DK.rr(g, x + 0.7, y + 0.7, CW - 2.4, CH - 2.4, 2); g.fillStyle = own ? DK.rad(g, x + 18, y + 11, 1, 17, ["#f0b850", "#7a4420"]) : miss ? "#7c1c18" : h.k === "none" ? "#241816" : "#4c3830"; g.fill(); g.fillStyle = "#ffffff22"; g.fillRect(x + 2, y + 1, CW - 5, 0.7);
      DS.sys("" + f, x + 3, y + 1.5, 7.5, own ? "#fff8d8" : miss ? "#ffc0a0" : "#b09c8c");
      if (own) { icon(f, x + 11.5, y + 4, 1); n++; } else if (h.k !== "none") chestPic(x + 19, y + 19, 0.44, 0, miss ? 0.9 : 0.4);
      if (miss) { g.strokeStyle = "#ff6040"; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + 13, y + 8); g.lineTo(x + 25, y + 19); g.moveTo(x + 25, y + 8); g.lineTo(x + 13, y + 19); g.stroke(); }
    });
    scroll(4, 149, 312, 62, "i"); var h = hint(sel);
    if (sel >= 1 && sel <= 60) {
      var own = has(V, sel), secret = level() && !own && !reveal[sel]; if (h.k !== "none") { DK.card(16, 162, 38, 36, { c: "#4a2418", c2: "#1c0c0a", line: "#d8a440", r: 3, key: "nic2" }); if (secret) serif("？", 35, 167, 24, GOLD, "center", 30); else icon(sel, 19, 164, 2, own ? 1 : 0.45); }
      serif(sel + "階", 62, 161, 13, RED, "left", 36); serif(h.k === "none" ? "宝箱なし" : secret ? "？？？" : h.n, 98, 161, 14, INK, "left", 130); if (h.k !== "none") DK.tag(own ? "持っている" : "持っていない", 236, 160, { bg: own ? "#3c7a30" : sel < cur ? "#a8281c" : "#7c6440", z: 8.5, w: 66 });
      if (h.k !== "none" && !secret) wrap(h.e, 62, 180, 240, 9.5, INK, 11.5);
    } else { serif("持っている宝", 62, 164, 13, INK, "left", 110); DK.num(n, 178, 161, 2.33, RED); DS.sys("マスを さわると 説明が 出ます", 62, 184, 10, SOFT); chestPic(36, 196, 1, 1); }
  }

  // ---- 迷路 ----
  var MS = 19, MX = 8, MY = 34;
  function mazePic(f) {
    var m = mazeGen(f); DK.put("mz" + f, MX - 5, MY - 5, COLS * MS + 10, ROWS * MS + 10, function (g, w, h) {
      var R = DK.rnd(f + 3), r, c, i; g.fillStyle = "#120808"; DK.rr(g, 0, 0, w, h, 3); g.fill();
      for (i = 0; i < 32; i++) { g.fillStyle = DK.grad(g, 0, 0.6, 0, 5, ["#d8d0cc", "#8c8480"]); DK.rr(g, i * w / 32 + 0.4, 0.5, w / 32 - 0.8, 4.4, 1.6); g.fill(); DK.rr(g, i * w / 32 + 0.4, h - 4.9, w / 32 - 0.8, 4.4, 1.6); g.fill(); } for (i = 0; i < 15; i++) { DK.rr(g, 0.5, 5 + i * (h - 10) / 15, 4.4, (h - 10) / 15 - 0.6, 1.6); g.fill(); DK.rr(g, w - 4.9, 5 + i * (h - 10) / 15, 4.4, (h - 10) / 15 - 0.6, 1.6); g.fill(); }
      g.save(); g.translate(5, 5); g.beginPath(); g.rect(0, 0, COLS * MS, ROWS * MS); g.clip(); g.fillStyle = "#3c100c"; g.fillRect(0, 0, w, h); for (r = 0; r * 4.75 < ROWS * MS; r++) for (c = -1; c * 9.5 < COLS * MS; c++) { g.fillStyle = ["#8c2c1c", "#7c2418", "#983424"][R() * 3 | 0]; g.fillRect(c * 9.5 + (r & 1) * 4.75 + 0.35, r * 4.75 + 0.35, 8.8, 4.05); }
      function wall(x, y, ww, hh) { g.fillStyle = "#0009"; g.fillRect(x + 1.4, y + 2, ww, hh); } function face(x, y, ww, hh) { g.fillStyle = "#4c4648"; g.fillRect(x - 0.5, y - 0.5, ww + 1, hh + 1); g.fillStyle = "#d8d4d0"; g.fillRect(x, y, ww, hh); g.fillStyle = "#fff"; g.fillRect(x, y, ww, 0.8); g.fillStyle = "#9c9490"; g.fillRect(x, y + hh - 0.9, ww, 0.9); }
      [wall, face].forEach(function (fn) { for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) { if (r < ROWS - 1 && wallDown(m, r, c)) fn(c * MS - 1.6, (r + 1) * MS - 1.6, MS + 3.2, 3.2); if (c < COLS - 1 && wallRight(m, r, c)) fn((c + 1) * MS - 1.6, r * MS - 1.6, 3.2, MS + 3.2); } });
      g.restore();
    });
  }
  function route(m, a, b) {
    var q = [a], pre = {}, k = function (p) { return p[0] * 16 + p[1]; }; pre[k(a)] = -1;
    while (q.length) { var p = q.shift(); if (p[0] === b[0] && p[1] === b[1]) { var out = [p]; while (pre[k(p)] !== -1) { p = pre[k(p)]; out.push(p); } return out.reverse(); } [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { var r = p[0] + d[0], c = p[1] + d[1], n = [r, c]; if (r < 0 || c < 0 || r >= ROWS || c >= COLS || k(n) in pre) return; if (d[1] === 1 && wallRight(m, p[0], p[1]) || d[1] === -1 && wallRight(m, r, c) || d[0] === 1 && wallDown(m, p[0], p[1]) || d[0] === -1 && wallDown(m, r, c)) return; pre[k(n)] = p; q.push(n); }); }
    return [];
  }
  function cellX(px) { return (px - 9) / 24; } function cellY(py) { return (py - 0x20) / 24; }
  function drawMap(V) {
    back(); if (!inGame(V)) { scroll(30, 60, 260, 90, "m0"); serif("ゲームが始まると，階の迷路が出ます", 160, 94, 15, INK, "center", 230); return; }
    var g = DS.g, f = V.floor, m = mazeGen(f), cs = chestState(V), lv = lvOf(f); slab(3, 3, 66, 23, "mf", "#c4b8a8"); var s = "" + f; DK.num(s, 43, 6.5, 2, "#401c10", { al: "right", sh: "#fff6" }); serif("階", 47, 8, 13, "#401c10", "left", 16); status(V, 72, 245); mazePic(f);
    function X(c) { return MX + (c + 0.5) * MS; } function Y(r) { return MY + (r + 0.5) * MS; }
    var mc = cellX(((V.xh * 256 + V.xl) - 0x21) & 0xFFFF), mr = cellY(V.y), kc = cellX(V.kxh * 256 + V.kxl - 24), kr = cellY(V.ky), sc = cellX(V.sxh * 256 + V.sxl - 24), sr = cellY(V.sy), p = DK.pulse(18);
    clip(MX, MY, COLS * MS, ROWS * MS, function () {
      // つぎの目あてへの道（宝箱が出ていれば宝箱，つぎに鍵，とびら）
      var to = cs === 1 ? [sr, sc] : !V.key ? [kr, kc] : [V.dr, V.dc], in01 = function (r, c) { return r >= 0 && c >= 0 && r < ROWS && c < COLS; }, a = [Math.round(mr), Math.round(mc)], b = [Math.round(to[0]), Math.round(to[1])];
      if (!save.noway && V.play && in01(a[0], a[1]) && in01(b[0], b[1])) { var L = route(m, a, b), i, n = (DS.tick >> 1) % 4; if (L.length > 1) for (i = 0; i < L.length - 1; i++) for (var k = 0; k < 2; k++) { var t = k / 2; if (i + t < 0.6) continue; g.fillStyle = (i * 2 + k + 400 - n) % 4 === 0 ? "#fff" : "#ffd040"; g.beginPath(); g.arc(X(L[i][1] + (L[i + 1][1] - L[i][1]) * t), Y(L[i][0] + (L[i + 1][0] - L[i][0]) * t), 1.7, 0, 6.3); g.fill(); } }
      if (lv === 0 && cs === 0 && SPOT[f] && !V.ura) SPOT[f].forEach(function (q, i) { var x = X(q[1]), y = Y(q[0]); g.fillStyle = "rgba(90,255,220," + (0.3 + 0.35 * p) + ")"; g.fillRect(x - 9, y - 9, 18, 18); box(x - 9, y - 9, 18, 18, "#b0fff0", 1.4); if (f === 58) DK.txt("" + (i + 1), x, y - 6, 12, "#fff", "center", "#104038"); });
      doorPic(X(V.dc), Y(V.dr) + 8, 0.85, V.key);
      if (cs !== 3 && cs !== 2) { if (cs === 1) { rays(X(sc), Y(sr), 26, "rgba(255,230,110,.9)", 8, 0.05); chestPic(X(sc), Y(sr) + 7, 0.62, p); } else { g.setLineDash([2.5, 2]); box(X(sc) - 8, Y(sr) - 8, 16, 16, "#ffe090", 1.2); g.setLineDash([]); chestPic(X(sc), Y(sr) + 6, 0.42, 0, 0.6); } }
      if (!V.key) { g.fillStyle = DK.rad(g, X(kc), Y(kr), 0, 13, ["rgba(255,230,110,.7)", "rgba(255,230,110,0)"]); g.fillRect(X(kc) - 13, Y(kr) - 13, 26, 26); keyPic(X(kc) - 1.5, Y(kr), 0.8, null, -0.5); }
      g.strokeStyle = "rgba(255,255,255," + (1 - p * 0.7) + ")"; g.lineWidth = 1.4; g.beginPath(); g.arc(X(mc), Y(mr), 9 + p * 4, 0, 6.3); g.stroke(); DK.sticker((DS.tick >> 2) & 1 ? "gil" : "gil2", X(mc), Y(mr), 1, { edge: 1.1, flat: 1 });
    });
    // 下の巻物：出し方をひとこと
    var y = MY + ROWS * MS + 6; DK.card(4, y, 312, 208 - y, { kind: "paper", c: "#f6e6bc", c2: "#e6cd94", line: "#a87838", r: 4, key: "mb" }); var h = hint(f), left = has(V, 29) ? "何回でも" : has(V, 7) ? "あと " + Math.max(0, 4 - V.mat) + " 回" : has(V, 1) ? "あと " + Math.max(0, 2 - V.mat) + " 回" : "";
    if (h.k !== "none" && lv < 2) icon(f, 10, y + 8, 1.33); else chestPic(21, y + 27, 0.7, 0, 0.7);
    var tx = cs === 1 ? "宝箱が 出た！ スタート地点へ もどろう" : cs === 2 ? (V.key ? "とびらへ いそごう" : "つぎは 鍵を取って とびらへ") : h.k === "none" ? "この階に宝箱はありません" : lv === 0 && !V.ura ? h.h : "ヒントは かくしてあります"; swrap(tx, 38, y + 3, left ? 160 : 196, 31, 12.5, cs === 1 ? RED : INK, 1);
    if (left) { g.fillStyle = "#c8a468"; g.fillRect(204, y + 5, 0.8, 26); DS.sys("マトック", 222, y + 5, 8, SOFT, "center"); DK.fitx(left, 222, y + 17, 9, INK, "center", 34, true); }
    DK.btn("way", 243, y + 5, 68, 25, save.noway ? "道を 見せる" : "道を かくす", !save.noway, { c: "#8c6a3c", c2: "#5c401e", line: "#e0b860", on: "#f0b838", on2: "#c07818", z: 10 });
  }

  // ---- 記録 ----
  function drawRecord(V) {
    back(); var cleared = 0, f, g = DS.g; for (f = 1; f <= 60; f++) if (save.best[f] !== undefined) cleared++;
    DK.card(3, 3, 314, 145, { kind: "paper", c: "#f2e0b0", c2: "#dcc084", line: "#a87838", lw: 1.4, r: 4, key: "led" });
    grid(V, function (f, x, y) {
      var b = save.best[f], d = save.deaths[f] || 0; DK.rr(g, x + 0.7, y + 0.7, CW - 2.4, CH - 2.4, 2); g.fillStyle = b !== undefined ? "#e8b84c" : f <= save.top ? "#d8bc84" : "#c8ac7850"; g.fill(); DS.sys("" + f, x + 3, y + 1.5, 7.5, b !== undefined ? "#5a2c08" : "#8c6c44");
      if (d) { g.fillStyle = "#a8281c"; DK.rr(g, x + CW - 14, y + 1.6, 11.5, 8, 3); g.fill(); DS.sys("" + Math.min(d, 99), x + CW - 8, y + 2, 7, "#fff", "center"); }
      if (b !== undefined) DK.bold("" + Math.floor(b / 100), x + CW - 4, y + 10.5, 10, INK, "right");
    });
    scroll(4, 149, 312, 62, "r"); [["最高", save.top, "階"], ["クリア", cleared, "階"], ["やられた", save.total, "回"]].forEach(function (a, i) { var x = 18 + i * 68; DS.sys(a[0], x, 164, 8, SOFT); DK.num(a[1], x, 173, 1.67, i === 2 ? RED : INK); DS.sys(a[2], x + 3 + ("" + a[1]).length * 13.4, 177, 9, SOFT); });
    if (sel >= 1 && sel <= 60 && save.best[sel] !== undefined) DS.sys(sel + "階の最高 " + save.best[sel], 18, 191, 9, RED); else DS.sys("数字＝クリアしたときの残りタイム÷100　赤＝やられた回数", 18, 191, 8, SOFT); sysButton("reset", 226, 164, 80, 24, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
  }

  var DEF = { floor: 0, lives: 2, t0: 0x62, t1: 0x60, t2: 0x60, t3: 0x60, t4: 0x60, key: 0, chest: 0, taken: 0, play: 0, xh: 1, xl: 2, y: 0xB0,
              sxh: 0, sxl: 0xF9, sy: 0xB0, kxh: 0, kxl: 0xB1, ky: 0x98, dc: 5, dr: 6, mat: 0 };
  DS.start({
    assets: { font: "assets/font.png", items: "assets/items.png", art: "assets/art.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOP\u0000RSTUV", "WXYZ\u0000."], daku: "none" },
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (var i = 1; i <= 58; i++) if (!(("i" + i) in V)) V["i" + i] = 0;
      if (DS.q.get("hide")) save.lv = DS.q.get("hide") === "1" ? 2 : 0; if (DS.q.get("lv")) save.lv = +DS.q.get("lv");
      if (DS.q.get("rec")) { try { var r = JSON.parse(DS.q.get("rec")); for (var j in r) save[j] = r[j]; } catch (e) {} }
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      [drawHint, drawItems, drawMap, drawRecord][tab](V);
      DK.tabs(TABS, tab, { bg: "#1c1010", on: "#f6e4b4", on2: "#dcc084", off: "#7a6c68", off2: "#4c4244", inkOn: "#5a1c10", inkOff: "#f0e4d8", line: "#d8a440", z: 13 });
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("lv:") === 0) { save.lv = +id.slice(3); save.hide = save.lv > 0; reveal = {}; persist(); }
      else if (id === "way") { save.noway = !save.noway; persist(); }
      else if (id === "reveal") reveal[DS.V.floor] = true;
      else if (id.indexOf("f:") === 0) { var f = +id.slice(2); sel = sel === f ? 0 : f; }
      else if (id === "reset") {
        if (resetArm > 0) { save.best = {}; save.deaths = {}; save.chest = {}; save.total = 0; save.top = 0; resetArm = 0; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
