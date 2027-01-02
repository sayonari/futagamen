/* パックマン 2画面目 ―― ゲームセンターの筐体
 *  迷路     … 残りのエサつきの迷路の図に，モンスター4匹が「どこをねらい，どの道を通ってくるか」を描く．横に，追う／なわばりへ帰る の切り替わりまでの秒，
 *             パワーの残り時間と次の点数，フルーツが出るまでの数と残り時間
 *  モンスター … 4匹の性格とねらう場所
 *  ステージ … 面ごとのフルーツ・パワーの長さと，クリア・ミスの記録
 *  きろく   … 最高得点など
 * メモリへの書き込みはしない（読むだけ）．番地の意味と，道の予想のしかたは NOTES.md
 */
(function () {
  "use strict";
  var TABS = [["迷路", "pacr1"], ["モンスター", "grl0"], ["ステージ", "f0"], ["きろく", "blue0"]], tab = +(DS.q.get("tab") || 0), sel = +(DS.q.get("sel") || -1);
  var NEW = { r: {}, top: 0, hi: 0, miss: 0, eaten: 0, best4: 0, fruit: 0, by: [0, 0, 0, 0], last: null };
  var save = Object.assign({}, NEW, DS.load("pacman_ds", null) || {});
  var G = [["アカベエ", "r", "#ff3028", "まっすぐ追う", "いつも パックマンのいる所を めざす．エサが少なくなると 足が速くなる"],
           ["ピンキー", "p", "#ff8cd6", "先回りする", "口の向いている 3マス先を ねらう．向かっていくと よけることがある"],
           ["アオスケ", "c", "#28d6ff", "はさみうち", "パックマンをはさんで アカベエの 反対がわへ 回りこむ"],
           ["グズタ", "o", "#ff9e28", "きまぐれ", "遠くにいると追ってくるが，4マスより 近づくと でたらめに 動く"]];
  var FRUIT = [["チェリー", 100], ["ストロベリー", 300], ["オレンジ", 500], ["アップル", 700], ["メロン", 1000], ["ボス・ギャラクシアン", 2000], ["ベル", 3000], ["キー", 5000]];
  var CORNER = [[0xA8, 0x08], [0x18, 0x08], [0xA8, 0xD0], [0x18, 0xD0]], DX = [0, -1, 0, 1], DY = [-1, 0, 1, 0], D = "uldr";
  var prev = null, resetArm = 0, map = PAC.m.slice(), live = false, rn = 0, cur = null, pop = null, powTop = 1;

  function persist() { DS.save("pacman_ds", save); }
  function num(V, p) { var s = 0; for (var i = 5; i >= 0; i--) s = s * 10 + V[p + i] % 10; return s * 10; }
  function playing(V) { return V.demo === 0 && V.lives <= 20 && V.level < 60; }
  function inGame(V) { return playing(V) && V.st !== 0x0A; }
  function moving(V) { return V.st === 4 || V.st === 6; }
  function power(V) { return V.pow < 0x80 && V.fr ? V.pow * 60 + 60 - V.powf : 0; }            // のこりコマ数
  function scared(V, i) { return !!((V.fr >> i) & 1); }
  function phaseLeft(V) { return V.cf === 0xFF ? -1 : V.cf * 60 + 60 - V.cff; }                 // −1＝もう切り替わらない
  function chasing(V, i) { return !!((V.ch >> i) & 1); }
  function fruitOn(V) { return V.fx === 0x60 && V.fy === 0x80 && !V.fe; }
  function toFruit(V) { return V.dots > 0x86 ? V.dots - 0x86 : V.dots > 0x37 ? V.dots - 0x37 : 0; }
  function rec(n) { return save.r[n] || (save.r[n] = { c: 0, m: 0 }); }
  function pal(V) { return (V.two & 1) && (V.pl & 1); }

  function update(V, first) {
    var ok = inGame(V), sc = num(V, "s"), who = V.pl & 1; cur = V;
    if (ok && DS.ext && (++rn & 1)) DS.read((pal(V) ? 0x12800 : 0x12000) + 64, 27 * 32, function (a) { if (!a) return; for (var r = 0; r < 27; r++) for (var c = 0; c < 22; c++) map[r * 22 + c] = a[r * 32 + c]; live = true; });
    if (prev && !first && playing(V) && prev.ok) {
      var same = who === prev.who;
      if (same && V.st === 0x0C && prev.st !== 0x0C) { rec(V.level).c++; persist(); }
      if (V.st === 8 && prev.st !== 8) { rec(V.level).m++; save.miss++; persist(); }
      if (same && V.combo > prev.combo && V.combo <= 4) { save.eaten += V.combo - prev.combo; if (V.combo > save.best4) save.best4 = V.combo; persist(); pop = { t: 24, s: 100 << V.combo }; }
      if (same) for (var i = 0; i < 4; i++) if (V["g" + i + "s"] === 8 && prev.gs[i] !== 8) { save.by[i]++; persist(); }
      if (same && V.fe && !prev.fe) { save.fruit++; persist(); }
      if (V.st === 0x0A && prev.st !== 0x0A) { save.last = { s: sc, l: V.level }; persist(); }
    }
    if (ok) {
      if (V.pow < 0x80 && V.fr) powTop = Math.max(prev && prev.pw ? powTop : 1, power(V));
      if (V.level + 1 > save.top) { save.top = V.level + 1; persist(); }
      if (sc > save.hi) { save.hi = sc; if (!prev || prev.st !== V.st || DS.tick % 40 === 0) persist(); }
    }
    prev = { ok: ok || V.st === 0x0A && playing(V), st: V.st, combo: V.combo, fe: V.fe, who: who, pw: power(V), gs: [V.g0s, V.g1s, V.g2s, V.g3s] };
  }

  // ---- モンスターの道の予想（ゲームの $D5D9〜 と同じ決め方）----
  function target(V, i) {
    if (V["g" + i + "s"] === 6) return [0x60, 0x6F];
    if (scared(V, i)) return null;
    if (!chasing(V, i)) return CORNER[i];
    if (i === 0) return [V.px, V.py];
    if (i === 1) return [V.px + DX[V.pdir & 3] * 24, V.py + DY[V.pdir & 3] * 24];
    if (i === 2) return [V.px * 2 - V.g0x, V.py * 2 - V.g0y];
    return Math.abs(V.px - V.g3x) < 32 && Math.abs(V.py - V.g3y) < 32 ? null : [V.px, V.py];
  }
  function open(c, r, eyes) { if (c < 1 || c > 21) return true; var t = map[r * 22 + c]; return t < 8 || eyes && (t === 0x2C || t === 8); }
  function route(V, i, n) {
    var T = target(V, i), s = V["g" + i + "s"], eyes = s === 6; if (s !== 4 && !eyes) return null;
    var x = V["g" + i + "x"], y = V["g" + i + "y"], d = V["g" + i + "d"] & 3, out = [[x, y]], tx = T && T[0] & 255, ty = T && T[1] & 255;
    for (var k = 0; k < n * 8 + 8; k++) {
      if (!((x | y) & 7)) {
        if (k) out.push([x, y]); if (out.length > n || T && x === V.px && y === V.py) break;
        var c = (x >> 3) - 1, r = (y >> 3) - 1, can = []; if (x < 0x18 || x >= 0xA9) can = [d];
        else for (var q = 0; q < 4; q++) if (q !== (d + 2) % 4 && open(c + DX[q], r + DY[q], eyes)) can.push(q);
        if (!can.length) break;
        if (can.length === 1) d = can[0];
        else {
          if (!T) break;
          var ax = tx - x, ay = ty - y, o = (ax < 0 ? 4 : 0) + (ay < 0 ? 2 : 0) + (Math.abs(ax) < Math.abs(ay) ? 1 : 0), PR = [[3, 2], [2, 3], [3, 0], [0, 3], [1, 2], [2, 1], [1, 0], [0, 1]][o].concat([(d + 3) & 3, (d + 1) & 3]);
          for (q = 0; q < 4; q++) if (can.indexOf(PR[q]) >= 0) { d = PR[q]; break; }
        }
      }
      x += DX[d]; y += DY[d]; if (x === 0x0A) { x = 0xBF; out.push(null); } else if (x === 0xC0) { x = 0x0B; out.push(null); }
    }
    return out;
  }

  // ---- 絵 ----
  var Z = 0.97, MX = 4, MY = 2;
  function page() { K.draw(K.cache("page", 320, 240, function (g) {
    var b = g.createLinearGradient(0, 0, 0, 240); b.addColorStop(0, "#ffd92e"); b.addColorStop(1, "#ff9d1c"); g.fillStyle = b; g.fillRect(0, 0, 320, 240);
    g.fillStyle = "rgba(255,255,255,.28)"; for (var y = 0; y < 16; y++) for (var x = 0; x < 21; x++) { g.beginPath(); g.arc(x * 16 + (y & 1) * 8, y * 16 + 4, 2.2, 0, 7); g.fill(); }
  }), 0, 0); }
  function walls(w, h) { return K.cache("walls" + w, w, h, function (g) {
    var px = {}, W = 176, k, i; PAC.m.forEach(function (t, n) { var b = PAC.w[t]; if (!b || t < 16 || t === 45) return; for (var r = 0; r < 8; r++) for (var c = 0, v = parseInt(b.substr(r * 2, 2), 16); c < 8; c++) if (v >> (7 - c) & 1) px[((n / 22 | 0) * 8 + r) * W + n % 22 * 8 + c] = 1; });
    g.scale(w / 176, h / 216); g.beginPath();
    for (k in px) { k = +k; var x = k % W + 0.5, y = (k / W | 0) + 0.5, R = px[k + 1], B = px[k + W]; if (R) { g.moveTo(x, y); g.lineTo(x + 1, y); } if (B) { g.moveTo(x, y); g.lineTo(x, y + 1); }
      if (px[k + W + 1] && !R && !B) { g.moveTo(x, y); g.lineTo(x + 1, y + 1); } if (px[k + W - 1] && !px[k - 1] && !B) { g.moveTo(x, y); g.lineTo(x - 1, y + 1); } }
    g.lineCap = "round"; g.strokeStyle = "rgba(40,90,255,.3)"; g.lineWidth = 2.6; g.stroke(); g.strokeStyle = "#3b74ff"; g.lineWidth = 1.15; g.stroke();
  }); }
  function screen(x, y, w, h) { K.box(x - 1, y + 1, w + 2, h + 1, 7, "rgba(120,50,0,.45)"); K.box(x, y, w, h, 6, "#06061e", "#1c2fae", 1.5); }
  function sx(v) { return MX + (v - 4) * Z; } function sy(v) { return MY + (v - 4) * Z; }
  function dotsOf() {
    var g = DS.g, blink = DS.tick >> 2 & 1; g.fillStyle = "#ffd9a8"; g.beginPath();
    for (var n = 0; n < 594; n++) { var t = map[n]; if (t === 3) { var x = MX + (n % 22 * 8 + 4) * Z, y = MY + ((n / 22 | 0) * 8 + 4) * Z; g.rect(x - 1, y - 1, 2, 2); } } g.fill();
    for (n = 0; n < 594; n++) if (PAC.m[n] === 1) { var on = cur && inGame(cur) ? [2, 1, 7].indexOf(map[n]) >= 0 && powerPellet(n) : true; if (on) { g.fillStyle = blink ? "#fff2c0" : "#ffb84a"; g.beginPath(); g.arc(MX + (n % 22 * 8 + 4) * Z, MY + ((n / 22 | 0) * 8 + 4) * Z, blink ? 4 : 3.2, 0, 7); g.fill(); } }
  }
  function powerPellet(n) { var c = n % 22, up = n < 300; return cur["e" + (up ? (c > 11 ? 0 : 1) : (c > 11 ? 2 : 3))] !== 7; }
  function mazeMap(V) {
    var g = DS.g, i, t = DS.tick; screen(MX - 2, MY - 1, 175, 211); K.draw(walls(170.7, 209.5), MX, MY); dotsOf();
    if (fruitOn(V)) K.spr("f" + (V.fk & 7), sx(0x60), sy(0x80), 1, { c: 1 });
    var go = moving(V) || V.st === 2, danger = {};
    if (V.st === 4) for (i = 3; i >= 0; i--) {
      var T = target(V, i), R = route(V, i, 11), col = G[i][2]; if (!R || R.length < 2) continue;
      if (V["g" + i + "s"] === 6) col = "#c8d4ff"; else if (scared(V, i)) continue;
      var o = (i - 1.5) * 1.3; g.lineJoin = g.lineCap = "round"; g.strokeStyle = col; g.lineWidth = 2.6; g.globalAlpha = 0.8; g.setLineDash([4, 3.6]); g.lineDashOffset = -t * 0.9; g.beginPath(); var pen = 0, last = null, before = null;
      R.forEach(function (p) { if (!p) { pen = 0; return; } var X = sx(p[0]) + o, Y = sy(p[1]) + o; if (pen) g.lineTo(X, Y); else g.moveTo(X, Y); if (pen) before = last; pen = 1; last = [X, Y]; }); g.stroke(); g.setLineDash([]);
      if (last && before) K.arrow(g, last[0], last[1], Math.atan2(last[1] - before[1], last[0] - before[0]), 5, col); g.globalAlpha = 1;
      if (T && i && V["g" + i + "s"] === 4) { var ax = Math.max(8, Math.min(172, T[0])), ay = Math.max(10, Math.min(214, T[1])), s = 5 + (t >> 1 & 3) * 0.6; g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.arc(sx(ax), sy(ay), s, 0, 7); g.moveTo(sx(ax) - s - 2, sy(ay)); g.lineTo(sx(ax) + s + 2, sy(ay)); g.moveTo(sx(ax), sy(ay) - s - 2); g.lineTo(sx(ax), sy(ay) + s + 2); g.stroke(); }
    }
    if (V.st === 4 || V.st === 2 && V.px || V.st === 6 || V.st === 8) for (i = 3; i >= 0; i--) {
      var gx = V["g" + i + "x"], gy = V["g" + i + "y"], gs = V["g" + i + "s"]; if (!gx) continue;
      K.spr(ghostArt(V, i), sx(gx), sy(gy), 1, { c: 1 });
    }
    if (V.px && V.st !== 8) K.spr("pac" + (t >> 1 & 1 ? D[V.pdir & 3] + (t >> 2 & 1 ? "1" : "2") : "0"), sx(V.px), sy(V.py), 1, { c: 1 });
    if (V.st === 8 && V.px) K.spr("die" + (t >> 1) % 8, sx(V.px), sy(V.py), 1, { c: 1 });
    if (V.st === 2 || V.st === 0) { K.box(MX + 47, MY + 116, 78, 20, 6, "rgba(0,0,0,.75)"); K.t("READY!", MX + 86, MY + 118, 15, "#ffe23c", { a: "c", w: 74 }); }
    if (V.st === 0x0C) { K.box(MX + 25, MY + 92, 122, 26, 8, "#ffe23c", "#fff", 2); K.t("クリア！", MX + 86, MY + 96, 17, "#c02020", { a: "c", w: 116 }); }
  }
  function ghostArt(V, i) { var gs = V["g" + i + "s"], d = D[V["g" + i + "d"] & 3], f = DS.tick >> 2 & 1; if (gs === 6 || gs === 8) return "eye" + d; if (scared(V, i)) return power(V) < 120 && f ? "white" + (DS.tick >> 1 & 1) : "blue" + (DS.tick >> 1 & 1); return "g" + G[i][1] + d + (DS.tick >> 1 & 1); }

  // ---- 右の板 ----
  var PX = 180, PW = 137;
  function sec(f) { return (f / 60).toFixed(1); }
  function banner(V) {
    var y = 32, pw = power(V), left = phaseLeft(V), chase = (V.ch & 14) !== 0, g = DS.g, c, a, b, r, bc;
    if (pw) { c = "#1f49ff"; a = V.combo < 4 ? "つぎは " + (200 << V.combo) + " 点" : "ぜんぶ 食べた！"; b = sec(pw); r = pw / powTop; bc = pw < 120 ? "#ff5a4a" : "#7fd6ff"; }
    else if (V.st === 4 && chase) { c = "#e0241c"; a = "追いかけてくる"; b = left < 0 ? "" : sec(left); r = left < 0 ? 1 : left / (V["cd" + (V.cfi & 7)] * 60 + 60); bc = "#ffc13a"; }
    else if (V.st === 4) { c = "#0f9a54"; a = "なわばりへ 帰る"; b = left < 0 ? "" : sec(left); r = left < 0 ? 1 : left / (V["cd" + (V.cfi & 7)] * 60 + 60); bc = "#c8ff6a"; }
    else { c = "#3a3f7a"; a = V.st === 8 ? "つかまった！" : V.st === 6 ? (100 << V.combo) + " 点！" : V.st === 0x0C ? "クリア！" : V.st === 0x0A ? "GAME OVER" : "よーい…"; b = ""; r = 0; bc = "#fff"; }
    K.box(PX, y + 1.5, PW, 40, 7, "rgba(120,50,0,.45)"); K.box(PX, y, PW, 40, 7, c, "#fff", 1.6);
    if (b) { K.t(a, PX + 7, y + 7, 12.5, "#fff", { w: 78 }); K.t(b, PX + PW - 6, y + 4, 18, "#fff", { a: "r", w: 40 }); } else K.t(a, PX + PW / 2, y + 7, 16, "#fff", { a: "c", w: PW - 14 });
    if (r) K.bar(PX + 7, y + 28, PW - 14, 7, r, bc);
  }
  function dist(V, i) { return Math.round((Math.abs(V["g" + i + "x"] - V.px) + Math.abs(V["g" + i + "y"] - V.py)) / 8); }
  function ghosts(V) {
    var y = 76, i, H = 23.5, out = 0;
    for (i = 0; i < 4; i++) {
      var s = V["g" + i + "s"], sc = scared(V, i), d = dist(V, i), near = V.st === 4 && s === 4 && !sc && d <= 6, Y = y + i * H, tx, home = s < 4;
      K.box(PX, Y, PW, H - 2, 6, near && (DS.tick >> 2 & 1) ? "#ffd0c8" : "#fffdf2", G[i][2], near ? 2.6 : 1.6);
      K.box(PX + 3, Y + 2.2, 19, 17, 4, "#1a1040"); K.spr(ghostArt(V, i), PX + 12.5, Y + 10.7, 1, { c: 1 });
      if (s === 6 || s === 8) tx = "巣へ もどる"; else if (sc) tx = home ? "巣の中" : "食べられる！"; else if (s === 2) tx = "巣から 出る"; else if (home) { var n = V.rel && !out++ ? V.rel + V.dots - 0xC0 : 0; tx = n > 0 ? "巣　エサ あと " + n : "巣の中"; }
      else tx = !chasing(V, i) ? "なわばりへ" : i === 3 && !target(V, 3) ? "ふらふら" : G[i][3];
      if (V.st !== 4 && V.st !== 6) tx = G[i][3];
      K.t(G[i][0], PX + 24, Y + 1.8, 8, "#6a5a48", { w: 70 }); K.t(tx, PX + 24, Y + 9.6, 11, tx === "食べられる！" ? "#1f49ff" : "#22203a", { w: 76 });
      if (V.st === 4 && s === 4) { K.t("" + d, PX + PW - 17, Y + 3, 15, near ? "#e0241c" : sc ? "#1f49ff" : "#22203a", { a: "r" }); var a = Math.atan2(V["g" + i + "y"] - V.py, V["g" + i + "x"] - V.px); K.arrow(DS.g, PX + PW - 9, Y + 11, a, 5, near ? "#e0241c" : G[i][2]); }
    }
  }
  function fruitBox(V) {
    var y = 171, f = FRUIT[V.fk & 7], on = fruitOn(V), left = V.ft * 60 + V.ff, n = toFruit(V), bob = on ? Math.abs(Math.sin(DS.tick * 0.35)) * 3 : 0;
    K.box(PX, y + 1.5, PW, 40, 7, "rgba(120,50,0,.45)"); K.box(PX, y, PW, 40, 7, on ? (DS.tick >> 2 & 1 ? "#ff4c8c" : "#ff2f74") : "#fffdf2", on ? "#fff" : "#ff7a9e", 1.8);
    K.box(PX + 4, y + 4, 32, 32, 6, "#1a1040"); K.spr("f" + (V.fk & 7), PX + 20, y + 20 - bob, 1.75, { c: 1 });
    var c = on ? "#fff" : "#22203a"; K.t(f[0], PX + 41, y + 4, 9, on ? "#ffe0ea" : "#8a5a68", { w: 56 }); K.t("" + f[1], PX + PW - 6, y + 3.5, 11, on ? "#fff36a" : "#d0246a", { a: "r" });
    if (on) { K.t("いまだ！ " + sec(left) + " 秒", PX + 41, y + 14, 13, c, { w: 90 }); K.bar(PX + 41, y + 30, PW - 48, 6, left / 660, "#fff36a"); }
    else if (V.fe && V.ft === 0 && V.ff) K.t("食べた！", PX + 41, y + 18, 14, "#d0246a", { w: 90 });
    else if (n) { K.t("あと " + n + " 個で 出る", PX + 41, y + 15, 11, c, { w: 90 }); var from = V.dots > 0x86 ? 192 - 0x86 : 0x86 - 0x37; K.bar(PX + 41, y + 30, PW - 48, 6, 1 - n / from, "#ff7a9e", "#ecdcc8"); }
    else K.t("この面は もう出ない", PX + 41, y + 18, 11, "#8a7a78", { w: 90 });
  }
  function head(V) {
    K.box(PX, 2, PW, 27, 7, "#1a1040", "#fff", 1.4); var nw = K.t("" + (V.level > 21 ? "23+" : V.level + 1), PX + 8, 4.5, 20, "#ffe23c", { w: 30 }); K.t("面", PX + 10 + nw, 13, 10, "#ffe9a0", { w: 38 - nw });
    var n = Math.max(0, V.lives - (V.st >= 2 ? 1 : 0)), i; if (V.two & 1) K.t((V.pl & 1) + 1 + "P", PX + 51, 4, 9, "#8fd6ff"); for (i = 0; i < Math.min(n, 5); i++) K.spr("pacl1", PX + 50 + i * 10, 14, 0.7);
    K.t("" + num(V, "s"), PX + PW - 7, 3, 12, "#fff", { a: "r", w: 64 }); K.t("エサ " + V.dots, PX + PW - 7, 15.5, 11, V.dots <= 20 ? "#ff8a7a" : "#ffd9a8", { a: "r", w: 46 });
  }
  function drawMaze(V) { mazeMap(V); head(V); banner(V); ghosts(V); fruitBox(V); if (pop && --pop.t < 0) pop = null; if (pop) K.t("" + pop.s, sx(V.px || 90), Math.max(4, sy(V.py || 100) - 18 - (24 - pop.t) * 0.6), 17, "#7ff6ff", { a: "c", o: "#06103a", ow: 4 }); }

  // ---- はじまる前 ----
  function drawTitle(V) {
    screen(4, 4, 312, 204); var g = DS.g, t = DS.tick * 2.2 % 520, x = t - 60, i, back = (DS.tick * 2.2 / 520 | 0) & 1;
    for (i = 0; i < 18; i++) { var X = 18 + i * 17; if (back ? true : X > x + 6) { g.fillStyle = "#ffd9a8"; g.fillRect(X, 43, 3, 3); } }
    g.save(); g.beginPath(); g.rect(6, 6, 308, 200); g.clip();
    if (!back) { K.spr("pac" + (DS.tick >> 1 & 1 ? "r1" : "0"), x, 44, 1.7, { c: 1 }); "rpco".split("").forEach(function (c, i) { K.spr("g" + c + "r" + (DS.tick >> 1 & 1), x - 44 - i * 28, 44, 1.6, { c: 1 }); }); }
    else { x = 380 - t; for (i = 0; i < 4; i++) K.spr("blue" + (DS.tick >> 1 & 1), x + i * 28, 44, 1.6, { c: 1 }); K.spr("pac" + (DS.tick >> 1 & 1 ? "l1" : "0"), x + 140, 44, 1.7, { c: 1 }); }
    g.restore();
    K.t("PAC-MAN", 160, 10, 15, "#ffe23c", { a: "c", o: "#c02020", ow: 3 });
    G.forEach(function (q, i) { var y = 68 + i * 24; K.spr("g" + q[1] + "r" + (DS.tick >> 2 & 1), 20, y, 1.25); K.t(q[0], 48, y + 4, 13, q[2], { w: 84 }); K.t(q[3], 138, y + 4, 13, "#fff", { w: 90 }); });
    K.box(232, 68, 76, 90, 7, "#1c2470"); K.t("ハイスコア", 270, 72, 10, "#8fd6ff", { a: "c", w: 70 }); K.t("" + save.hi, 270, 85, 16, "#ffe23c", { a: "c", w: 70 }); K.t("いちばん先", 270, 112, 10, "#8fd6ff", { a: "c", w: 70 }); K.t(save.top ? save.top + " 面" : "-", 270, 125, 16, "#fff", { a: "c", w: 70 });
    K.box(12, 168, 296, 32, 7, save.last ? "#7a1c4e" : "#1c2470"); if (save.last) K.t("さっきのゲーム　" + save.last.s + " 点　" + (save.last.l + 1) + " 面", 160, 177, 14, "#fff", { a: "c", w: 280 }); else K.t("上の画面で START を押すと はじまる", 160, 177, 14, "#fff", { a: "c", w: 280 });
  }

  // ---- モンスター ----
  function drawGhosts(V) {
    G.forEach(function (q, i) {
      var x = 4 + (i & 1) * 158, y = 4 + (i >> 1) * 103, g = DS.g; K.box(x, y + 1.5, 154, 99, 8, "rgba(120,50,0,.45)"); K.box(x, y, 154, 99, 8, "#fffdf2", q[2], 2.5); K.path(g, x, y, 154, 24, 8); g.fillStyle = q[2]; g.fill(); g.fillRect(x, y + 14, 154, 10);
      K.box(x + 4, y + 2, 25, 22, 5, "#1a1040"); K.spr("g" + q[1] + "l" + (DS.tick >> 2 & 1), x + 16.5, y + 13, 1.3, { c: 1 }); K.t(q[0], x + 32, y + 5, 14, "#fff", { o: "rgba(0,0,0,.35)", ow: 2.5, w: 62 }); K.t(q[3], x + 148, y + 7, 10.5, "#fff", { a: "r", o: "rgba(0,0,0,.35)", ow: 2, w: 52 });
      K.box(x + 6, y + 29, 58, 46, 5, "#06061e"); diagram(i, x + 6, y + 29);
      K.p(q[4], x + 69, y + 30, 80, 62, 10, "#2a2440", { lh: 1.28 }); K.t("食べた " + save.by[i], x + 35, y + 80, 10.5, "#8a5a28", { a: "c", w: 58 });
    });
  }
  function diagram(i, x, y) {      // ねらう場所の説明の絵
    var g = DS.g, p = [[x + 38, y + 23], [x + 22, y + 32], [x + 30, y + 23], [x + 38, y + 23]][i], tg = [p, [p[0], p[1] - 21], [x + 48, y + 9], p][i], me = [[x + 11, y + 23], [x + 48, y + 34], [x + 47, y + 37], [x + 10, y + 23]][i], col = G[i][2];
    if (i === 2) { K.spr("grr0", x + 12, y + 37, 0.75, { c: 1 }); g.strokeStyle = "#ff3028"; g.lineWidth = 1; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(x + 12, y + 37); g.lineTo(tg[0], tg[1]); g.stroke(); g.setLineDash([]); }
    if (i === 3) { g.strokeStyle = "rgba(255,158,40,.8)"; g.lineWidth = 1.2; g.setLineDash([2, 2]); g.beginPath(); g.arc(p[0], p[1], 16, 0, 7); g.stroke(); g.setLineDash([]); }
    K.spr("pac" + (i === 1 ? "u" : "r") + (DS.tick >> 1 & 1 ? "1" : "2"), p[0], p[1], 0.8, { c: 1 }); K.spr("g" + G[i][1] + (i === 0 || i === 3 ? "r" : "l") + (DS.tick >> 2 & 1), me[0], me[1], 0.8, { c: 1 });
    var s = 5 + (DS.tick >> 1 & 3) * 0.5; if (i === 1 || i === 2) { g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); g.arc(tg[0], tg[1], s, 0, 7); g.moveTo(tg[0] - s - 2, tg[1]); g.lineTo(tg[0] + s + 2, tg[1]); g.moveTo(tg[0], tg[1] - s - 2); g.lineTo(tg[0], tg[1] + s + 2); g.stroke(); } else K.arrow(g, (me[0] + p[0]) / 2, p[1], 0, 4, col);
  }

  // ---- ステージ ----
  function drawStages(V) {
    var now = inGame(V) ? Math.min(21, V.level) : -1, s = sel >= 0 ? sel : Math.max(0, now), i;
    for (i = 0; i < 22; i++) {
      var x = 4 + i % 8 * 39.2, y = 4 + (i / 8 | 0) * 45, q = PAC.st[i], R = recOf(i), on = i === s; K.box(x, y, 37, 42, 6, R.c ? "#e2ffd0" : "#fffdf2", on ? "#e0241c" : i === now ? "#1f49ff" : "#e8a040", on ? 2.6 : 1.4);
      K.t(i === 21 ? "22+" : "" + (i + 1), x + 4, y + 2.5, 10.5, "#6a4a20"); K.spr("f" + q[4], x + 24, y + 19, 1.05, { c: 1 }); if (R.c) K.t("★" + (R.c > 1 ? R.c : ""), x + 4, y + 28.5, 10, "#e89a00", { w: 18 }); if (R.m) K.t("×" + R.m, x + 34, y + 28.5, 10, "#d02818", { a: "r", w: 16 });
      if (i === now) K.spr("pacl1", x + 27, y - 1, 0.75); DS.hit("st:" + i, x - 1, y - 1, 39, 45);
    }
    q = PAC.st[s]; R = recOf(s); K.box(4, 141, 312, 66, 8, "#1a1040", "#fff", 1.8); K.spr("f" + q[4], 34, 174, 2.6, { c: 1 });
    K.t((s === 21 ? "22 面から先" : s + 1 + " 面"), 66, 146, 16, "#ffe23c", { w: 90 }); K.t(FRUIT[q[4]][0], 158, 148, 13, "#ffb0c8", { w: 84 }); K.t(FRUIT[q[4]][1] + " 点", 308, 147, 14, "#fff", { a: "r", w: 60 });
    K.t("パワーえさ", 66, 168, 11, "#8fd6ff", { w: 60 }); var f = q[1] ? q[1] + 1 : 0.5; for (i = 0; i < 8; i++) K.box(130 + i * 13, 169, 11, 10, 2, i < f ? (f < 1 ? "#ff5a4a" : "#3f7dff") : "#33285e"); K.t(f < 1 ? "一瞬だけ" : "およそ " + f + " 秒", 308, 167, 12, "#fff", { a: "r", w: 66 });
    K.t("クリア " + R.c + " 回", 66, 187, 12, "#c8ff9a", { w: 80 }); K.t("ミス " + R.m + " 回", 160, 187, 12, "#ff9a8a", { w: 80 }); if (f < 3 && s) K.t("食べ時は短い", 308, 187, 11, "#ffd23c", { a: "r", w: 74 });
  }
  function recOf(i) { if (i < 21) return save.r[i] || { c: 0, m: 0 }; var a = { c: 0, m: 0 }; for (var k in save.r) if (+k >= 21) { a.c += save.r[k].c; a.m += save.r[k].m; } return a; }

  // ---- きろく ----
  function drawRecord() {
    K.box(4, 4, 312, 62, 9, "#1a1040", "#fff", 2); K.t("ハイスコア", 16, 10, 13, "#8fd6ff", { w: 100 }); K.t("" + save.hi, 16, 27, 30, "#ffe23c", { w: 190, o: "#a02818", ow: 4 }); K.t("いちばん先", 300, 10, 12, "#8fd6ff", { a: "r", w: 90 }); K.t(save.top + " 面", 300, 29, 24, "#fff", { a: "r", w: 90 });
    G.forEach(function (q, i) { var x = 4 + i * 78.7; K.box(x, 71, 76, 62, 8, "#fffdf2", q[2], 2); K.box(x + 5, 76, 27, 25, 5, "#1a1040"); K.spr("g" + q[1] + "l" + (DS.tick >> 2 & 1), x + 18.5, 88.5, 1.5, { c: 1 }); K.t(q[0], x + 71, 78, 10, "#6a5a48", { a: "r", w: 40 }); K.t("" + save.by[i], x + 71, 105, 20, "#22203a", { a: "r", w: 62 }); });
    var c = 0, k; for (k in save.r) c += save.r[k].c; [["食べた合計", save.eaten, "blue1"], ["いちどに", save.best4 + " 匹", "blue0"], ["フルーツ", save.fruit, "f0"], ["クリア", c, "pacr1"], ["ミス", save.miss, "die5"]].forEach(function (q, i) { var x = 4 + i % 3 * 105, y = 138 + (i / 3 | 0) * 35; K.box(x, y, 102, 32, 7, "#fffdf2", "#e8a040", 1.4); K.spr(q[2], x + 14, y + 16, 1.05, { c: 1 }); K.t(q[0], x + 27, y + 4, 9.5, "#6a5a48", { w: 70 }); K.t("" + q[1], x + 97, y + 12, 15, "#22203a", { a: "r", w: 68 }); });
    K.btn("reset", 214, 175, 100, 28, resetArm ? "もう一度で 消す" : "記録を消す", resetArm ? "#e0241c" : "#8a5a28");
  }

  DS.dbg = function () { var V = DS.V; return { ok: inGame(V), score: num(V, "s"), power: power(V), scared: [0, 1, 2, 3].map(function (i) { return scared(V, i); }), chain: V.combo, save: save, phase: phaseLeft(V), live: live, target: [0, 1, 2, 3].map(function (i) { return target(V, i); }), route: [0, 1, 2, 3].map(function (i) { return route(V, i, 12); }) }; };
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) {
      for (var i = 0; i < 6; i++) { V["s" + i] = V["s" + i] || 0; V["h" + i] = V["h" + i] || 0; }
      ["lives", "level", "dots", "fr", "px", "py", "st", "two", "pl", "ch", "powf", "combo", "pdir", "cfi", "cff", "fk", "fx", "fy", "fe", "ft", "ff", "rel"].forEach(function (k) { V[k] = V[k] || 0; }); if (V.demo === undefined) V.demo = 255; if (V.pow === undefined) V.pow = 255; if (V.cf === undefined) V.cf = 255;
      for (i = 0; i < 4; i++) { "xysd".split("").forEach(function (s) { V["g" + i + s] = V["g" + i + s] || 0; }); V["e" + i] = V["e" + i] || 1; } for (i = 0; i < 8; i++) V["cd" + i] = V["cd" + i] || 0; cur = V;
      if (DS.q.get("fresh")) save = JSON.parse(JSON.stringify(NEW)); if (!save.by) save.by = [0, 0, 0, 0];
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--; K.begin(); page();
      if (tab === 0) { if (playing(V)) drawMaze(V); else drawTitle(V); } else [0, drawGhosts, drawStages, drawRecord][tab](V);
      K.tabs(TABS, tab, { bg: "#c8400f", on: "#fff6d0", onT: "#b02408", off: "#8a1c10", offT: "#ffe0b0", line: "#ffd23c" });
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); sel = -1; }
      else if (id.indexOf("st:") === 0) sel = +id.slice(3);
      else if (id === "reset") { if (resetArm > 0) { save = JSON.parse(JSON.stringify(NEW)); resetArm = 0; persist(); } else resetArm = 45; }
    }
  });
})();
