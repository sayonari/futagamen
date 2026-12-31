/* ロックマンワールド 1〜5（5 本で共通）：面の全体図・武器の持ち替えとボスに効く武器・ボスの一覧・パスワードの控え．
 * 面の部屋，置いてある物，効き目の表は手元の ROM から（assets/data.js）．作品ごとの違いは，そこの RMW.v（1〜5）と profile.json の番地，下の SKIN だけ */
(function () {
  "use strict";
  var D = window.RMW, v = D.v, W = D.w, FULL = 0x98, INKD = "#10141c";
  // 作品ごとの見た目：地の種類，地の色，札，見出し，差し色
  var SKIN = {
    1: { bg: "grid", o: { c: "#0d3a6c", c2: "#082244", line: "#78b8f0" }, card: ["#1c5490", "#103460"], line: "#8cc8ff", acc: "#ffd838", head: ["#2a78c8", "#174c8c"], ink: "#eaf6ff", sub: "#a8d4ff", well: "#061a34" },
    2: { bg: "steel", o: { c: "#4c6470", c2: "#243038" }, card: ["#5c7a86", "#34484f"], line: "#c8e0e4", acc: "#ff9830", head: ["#d86020", "#94380c"], ink: "#fffaf0", sub: "#c8e4e8", well: "#121c20" },
    3: { bg: "stone", o: { c: "#46305c", gap: "#1c1028", bh: 26, bw: 52 }, card: ["#6c4890", "#3c2458"], line: "#d8b0ff", acc: "#a8f048", head: ["#8848c0", "#502478"], ink: "#fcf4ff", sub: "#dcc0f8", well: "#180c24" },
    4: { bg: "grid", o: { c: "#0c4438", c2: "#062420", line: "#58e0a0" }, card: ["#1c7058", "#0c4032"], line: "#80f0c0", acc: "#ffe048", head: ["#189068", "#0c5440"], ink: "#effff8", sub: "#a0ecc8", well: "#041814" },
    5: { bg: "stars", o: { c: "#0a0820", c2: "#281848", neb: ["#5038b0", "#a03878"] }, card: ["#443880", "#241c50"], line: "#b8a8ff", acc: "#ffc850", head: ["#6048b8", "#342470"], ink: "#f8f4ff", sub: "#c8bcff", well: "#0a0618" }
  }[v];
  var TITLE = { 1: "ロックマンワールド", 2: "ロックマンワールド2", 3: "ロックマンワールド3", 4: "ロックマンワールド4", 5: "ロックマンワールド5" }[v];
  var IT = v === 2 ? { 1: "up", 2: "L", 3: "W", 4: "w", 5: "l", 6: "E" } : { 1: "up", 2: "L", 3: "l", 4: "W", 5: "w", 6: "E", 8: "pl", 9: "p", 10: "P", 11: "e", 12: "cr", 13: "cr", 14: "cr", 15: "cr" };
  var INAME = { E: "E缶", e: "ミニE缶", up: "1UP", L: "大ライフ", W: "大エネルギー", pl: "プレート", cr: "クリスタル", P: "大Pチップ" };
  var PWSUM = { 1: 94954597, 2: 805610133, 3: 1972247439, 4: 2756698233, 5: 2652938639 }[v], PWROW = { 1: [0, 1, 2, 3], 2: [0, 1, 2, 3], 3: [0, 1, 2, 3], 4: [0, 1, 2, 17], 5: [0, 13, 17] }[v], PWMODE = "mode", PWVAL = v === 2 ? 0xC3 : 3;
  var TABS = ["マップ", "ぶき", "ボス", "パスワード"];
  var tab = +(DS.q.get("tab") || 0), near = DS.q.get("near") === "1", msg = "", msgT = 0, age = 0, last = null, sw = null, look = null, lookT = 0, top = 0, topHold = 0, sel = -1, askE = 0, cam = null, who = null, wb = false, wasLive = false, pwB = false, pwIx = 0, hurt = 0, rAge = 0;
  var save = Object.assign({ pw: [], miss: {}, best: {} }, DS.load("rmw_ds" + v, {})), pics = {};
  function persist() { DS.save("rmw_ds" + v, save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function b64(s) { var q = atob(s), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function mixc(a, b, t) { var p = hex(a), q = hex(b); return "#" + [0, 1, 2].map(function (i) { return ("0" + Math.round(p[i] + (q[i] - p[i]) * t).toString(16)).slice(-2); }).join(""); }
  function u32(h) { var c = hex(h); return (0xFF000000 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; }

  // ---- いまの様子 ----
  function menu(V) { return v === 1 || v === 3 ? V.menu === 0xFF : v === 2 ? V.menu === 0 && V.menu2 === 0 : V.menu === 1; }
  // 4・5 は，面をえらぶ画面などでも mode が 1 のままなので，画面の設定（下の帯の並び＝$E9）でも見分ける．切り替わりの一瞬は，少しの間そのままとみなす
  var on45 = false, on45t = 0;
  function sense(V) { if (V.mode !== 1) on45 = false; else if (V.lcdc === 0xE9 || on45 && menu(V)) { on45 = true; on45t = age; } else if (age - on45t > 5) on45 = false; }
  function live(V) { return v === 2 ? V.mode === 0xE1 && V.col > 0 : v < 4 ? V.mode === 1 : on45; }
  function stageNo(V) { return v === 1 ? V.stage + (V.sel ? 4 : 0) : V.stage; }
  function own(V, i) { if (!i) return true; if (v !== 2) return !!((i < 8 ? V.own0 >> i : V.own1 >> (i - 8)) & 1); return i < 4 ? !!(V.own1 >> (i - 1) & 1) : i === 12 ? !!(V.own1 >> 3 & 1) : !!(V.own0 >> (i - 4) & 1); }
  function en(V, i) { return i ? V["en" + i] : V.hp; }
  function tanks(V) { return v === 1 ? 0 : v < 4 ? V.etank : V.etank >> 2; }
  function stageOf(s) { for (var i = 0; i < D.st.length; i++) if (D.st[i].s === s) return D.st[i]; return null; }
  function cur(V) { return live(V) ? stageOf(stageNo(V)) : null; }
  function boss(V) {      // 戦っているボス → {hp, kind, name, dmg}
    if (!live(V)) return null; var k;
    if (v === 2) { k = V.bon & 0x7F; if (!(V.bon & 0x80) || !D.kind[k] || k < 0x68 || !V.bhp || V.bhp > 0x20) return null; return { hp: V.bhp, k: k, n: D.kind[k][0], d: D.kind[k][1] }; }
    if (V.bon !== 1 && V.bon !== 2 || !V.bhp || V.bhp > FULL) return null; k = V.kind; var st = cur(V), q = D.kind[k]; if (!q && st) D.boss.forEach(function (b) { if (b[0] === st.s) q = D.kind[b[2]]; }); return { hp: Math.ceil(V.bhp / 8), k: k, n: q && q[0] || "", d: q ? q[1] : null };
  }
  function where(V) {      // {r: 部屋, x, y}
    var s = cur(V); if (!s) return null; if (v === 2) { var c = V.col * 16 + (V.sx & 15) + V.x0 - 8; for (var i = 0; i < s.r.length; i++) { var q = s.r[i]; if (c >= q.id * 16 && c < (q.id + q.w) * 16) return { r: q, x: c - q.id * 16, y: V.y0 - 20 }; } return null; }
    var id = V.r0 | V.r1 << 8; for (var j = 0; j < s.r.length; j++) if (s.r[j].id === id) return { r: s.r[j], x: V.x0 | V.x1 << 8, y: V.y0 }; return null;
  }

  // ---- 面の図 ----
  function tone(st) { var c = st.c; return [mixc(c, "#ffffff", .86), mixc(c, "#ffffff", .42), mixc(c, "#000000", .38), mixc(c, "#000000", .86)].map(u32); }
  function pack(st) { if (!st.G) { st.G = b64(st.g); st.Q = b64(st.q); st.r.forEach(function (r) { r.M = b64(r.m); }); st.pal = VR.shade(st.bgp, tone(st)); } return st; }
  function roomPic(st, r) {
    if (r.c) return r.c; pack(st); var w = r.w, p = VR.pic(w * 16, 128), G = r.live || st.G, Q = st.Q; for (var i = 0; i < w * 8; i++) for (var k = 0; k < 4; k++) VR.gb(p, G, Q[r.M[i] * 4 + k] * 16, st.pal, (i % w) * 16 + (k >> 1) * 8, (i / w | 0) * 16 + (k & 1) * 8); return (r.c = p.done());
  }
  // 途中で絵が入れ替わる部屋があるので，いまいる部屋だけ，ゲームの絵と比べて違えば描き直す
  function fresh(V) {
    var w = where(V), st = cur(V); if (!w || !st.G || rAge < 6 || menu(V)) return;
    VR.many([[VR.VRAM + 0x800, 0x1000], [0xFF40, 8]], function (a) {
      if (!a || !live(DS.V) || cur(DS.V) !== st || menu(DS.V)) return; var W2 = where(DS.V); if (!W2 || W2.r !== w.r || !a[1][7] || a[1][7] === 0xFF) return; var r = w.r, G = new Uint8Array(0x1000), used = {}, ch = false, old = r.live || st.G, i, k; G.set(a[0].subarray(0x800, 0x1000), 0); G.set(a[0].subarray(0, 0x800), 0x800);
      for (i = 0; i < r.M.length; i++) used[r.M[i]] = 1; for (var m in used) for (k = 0; k < 4; k++) { var t = st.Q[m * 4 + k] * 16; for (i = 0; i < 16; i++) if (G[t + i] !== old[t + i]) { ch = true; break; } }
      if (ch) { r.live = G; r.c = null; ribbons = {}; }
    });
  }
  function people(V) {      // いまの画面の人物
    if (wb || V.lcdc === 0) return; wb = true; VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xFF40, 1]], function (a) {
      wb = false; if (!a || !live(DS.V) || menu(DS.V)) return; var p = VR.pic(160, 128), o = a[0], tall = a[3][0] & 4, gr = ["#ffffff", "#b8c8e0", "#5868a0", "#0c1020"].map(u32), pal = [VR.shade(a[2][0], gr), VR.shade(a[2][1], gr)];
      for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, n = o[i * 4 + 2], f = o[i * 4 + 3]; if (y <= -16 || y >= 128 || x <= -8 || x >= 160) continue; if (tall) { n &= 254; VR.gb(p, a[1], (n + (f & 64 ? 1 : 0)) * 16, pal[f >> 4 & 1], x, y, f & 32, f & 64, true); VR.gb(p, a[1], (n + (f & 64 ? 0 : 1)) * 16, pal[f >> 4 & 1], x, y + 8, f & 32, f & 64, true); } else VR.gb(p, a[1], n * 16, pal[f >> 4 & 1], x, y, f & 32, f & 64, true); }
      who = { c: p.done(), t: age };
    });
  }
  // 道のりの順に部屋をつなげ，折り返して並べた帯にする
  var ribbons = {}, BW = 304, BH = 150;
  function ribbon(st) {
    if (ribbons[st.s]) return ribbons[st.s]; pack(st); var tot = 0, g = 5, i; st.r.forEach(function (r) { tot += r.w; });
    function lay(s, BW) { var x = 0, row = 0, out = []; st.r.forEach(function (r, k) { var c = 0; if (k) { x += g; } while (c < r.w) { var n = Math.floor((BW - x) / s + 0.01); if (n < 3 || (n < r.w && r.w <= 11 && x > 0)) { x = 0; row++; continue; } n = Math.min(n, r.w - c); out.push({ r: r, c: c, n: n, x: x, row: row, k: k }); x += n * s; c += n; if (c < r.w) { x = 0; row++; } } }); return { s: s, seg: out, rows: row + 1 }; }
    var best = null, sc; for (sc = 6.4; sc >= 3.25; sc -= 0.05) { var L = lay(sc, BW); if (L.rows * (sc * 8 + 4) <= BH + 2) { best = L; break; } } if (!best) best = lay(4.2, BW - 24);
    best.rh = best.s * 8 + 4; best.vis = Math.max(1, Math.floor((BH + 3) / best.rh)); best.vis = Math.min(best.vis, best.rows); var H = best.rows * best.rh, c = DK.mk(BW * 3, H * 3), q = c.getContext("2d"); q.scale(3, 3); q.imageSmoothingEnabled = true;
    best.seg.forEach(function (e) { var y = e.row * best.rh; q.fillStyle = "#00000090"; q.fillRect(e.x - 1, y - 1 + 1, e.n * best.s + 2, best.s * 8 + 2); q.drawImage(roomPic(st, e.r), e.c * 16, 0, e.n * 16, 128, e.x, y + 1, e.n * best.s, best.s * 8); });
    best.seg.forEach(function (e) { if (e.c || !e.k) return; var y = e.row * best.rh + 1 + best.s * 4, x = e.x - g / 2, d = e.r.go; if (e.x < 4) x = 3; q.fillStyle = SKIN.acc; q.strokeStyle = "#000"; q.lineWidth = 0.8; q.beginPath(); if (d === 2) { q.moveTo(x - 3.4, y - 2.4); q.lineTo(x + 3.4, y - 2.4); q.lineTo(x, y + 3.4); } else if (d === 1) { q.moveTo(x - 3.4, y + 2.4); q.lineTo(x + 3.4, y + 2.4); q.lineTo(x, y - 3.4); } else { q.moveTo(x - 2.4, y - 3.4); q.lineTo(x - 2.4, y + 3.4); q.lineTo(x + 3.4, y); } q.closePath(); q.fill(); q.stroke(); });
    best.c = c; best.H = H; return (ribbons[st.s] = best);
  }

  // ---- 値が届くたび ----
  function update(V, first) {
    age++; if (v > 3) sense(V); var on = live(V), st = cur(V), w = on ? where(V) : null, id = w ? w.r.id : -1; rAge = last && last.id === id && on ? rAge + 1 : 0; if (on && !rAge) who = null;
    if (on && st) { if (look === null || lookT <= 0) look = st.s; if (last && last.on && last.st !== st.s) { look = st.s; lookT = 0; topHold = 0; } if (last && last.id !== id) { topHold = 0; if (look !== st.s && lookT < 60) look = st.s; } }
    if (lookT > 0) lookT--;
    if (on && w && tab === 0) { if (age % 10 === 3) fresh(V); if (near && age % 2 === 0) people(V); }
    if (last && !first) {
      if (on && last.on && st && V.hp === 0 && last.hp > 0) { save.miss[st.s] = (save.miss[st.s] || 0) + 1; persist(); }
      if (on && last.on && V.hp < last.hp) hurt = 6;
    }
    if (on) wasLive = true;
    if (!on && wasLive && V[PWMODE] === PWVAL && age % 5 === 0) password();
    if (sw) step(V);
    last = { on: on, st: st ? st.s : -1, id: id, hp: V.hp };
  }

  // ---- 武器の持ち替え：ゲーム自身のメニューを開き，カーソルをその武器に合わせて閉じる（絵の読みこみもゲームがする） ----
  function change(V, i) {
    if (!live(V) || !cur(V)) return say("面の中で さわってね"); if (!own(V, i)) return say("まだ 持っていません"); if (V.wid === i) return say("いま つかっている 武器です"); if (V.hp === 0 || sw) return;
    sw = { w: i, t: 0, ok: 0, ph: menu(V) ? 1 : 0 }; if (!sw.ph) DS.press("start", 4); DS.buzz(12);
  }
  function step(V) {
    sw.t++; if (sw.t > 34) { if (sw.ph === 3 && V.wid === sw.w) say(W[sw.w][1] + "！"); else say("いまは かえられません"); sw = null; return; } if (!live(V) && !menu(V)) return;
    if (sw.ph === 0 || sw.ph === 1) { if (menu(V)) { sw.ok++; if (sw.ok >= 5) { DS.write(v === 2 ? 0xCFDF : v === 1 ? 0xC300 : v === 3 ? 0xD980 : 0xD1ED, sw.w); sw.ph = 2; sw.t = 0; } } else { sw.ok = 0; if (sw.t > 14) { sw = null; say("いまは かえられません"); } } return; }
    if (sw.ph === 2) { if (sw.t < 2) return; DS.press("start", 4); sw.ph = 3; sw.t = 0; return; }
    if (sw.ph === 3) { if (!menu(V) && V.wid === sw.w) { say(W[sw.w][1] + "！"); sw = null; } else if (sw.t === 12 && menu(V)) DS.press("start", 4); }
  }
  function etank(V) {
    if (!live(V) || !cur(V)) return say("面の中で さわってね"); if (tanks(V) < 1) return say("E缶が ありません"); if (V.hp >= FULL) return say("体力は まんたんです"); if (!V.hp || menu(V) || sw) return say("いまは つかえません");
    if (askE <= 0) { askE = 45; return say("もう一度 さわると E缶を つかいます"); } askE = 0;
    if (v < 4) DS.writes([[v === 2 ? 0xCFE9 : 0xDF05, V.etank - 1], [v === 2 ? 0xCFD0 : 0xDE9C, FULL]]); else DS.writes([[0xDF38, V.etank - 4], [0xDF39, (V.etank - 4) >> 2], [v === 4 ? 0xDEAE : 0xDE9E, FULL]]);
    V.hp = FULL; V.etank -= v < 4 ? 1 : 4; DS.buzz(30); DK.kick("heal"); say("E缶で かいふく！");
  }

  // ---- パスワードの画面を写しておく ----
  function password() {
    if (pwB) return; pwB = true;
    VR.many([[VR.VRAM, 0x2000], [0xFE00, 160], [0xFF40, 12]], function (a) {
      pwB = false; if (!a || !wasLive) return; var m = a[0], s = 7, x, y, i, lc = a[2][0], b = a[2][7]; PWROW.forEach(function (y) { for (x = 0; x < 20; x++) s = (Math.imul(s, 31) + m[0x1800 + y * 32 + x]) >>> 0; }); if (s !== PWSUM || !b || b === 0xFF) return;
      var p = VR.pic(160, 144), pal = VR.shade(b), tall = lc & 4, op = [VR.shade(a[2][8]), VR.shade(a[2][9])];
      for (y = 0; y < 18; y++) for (x = 0; x < 20; x++) { var n = m[0x1800 + y * 32 + x]; VR.gb(p, m, (lc & 16 || n > 127 ? n : n + 256) * 16, pal, x * 8, y * 8); }
      var o = a[1], cnt = 0; for (i = 39; i >= 0; i--) { y = o[i * 4] - 16; x = o[i * 4 + 1] - 8; var t = o[i * 4 + 2], f = o[i * 4 + 3]; if (y <= -16 || y >= 144 || x <= -8 || x >= 160) continue; cnt++; if (tall) { t &= 254; VR.gb(p, m, (t + (f & 64 ? 1 : 0)) * 16, op[f >> 4 & 1], x, y, f & 32, f & 64, true); VR.gb(p, m, (t + (f & 64 ? 0 : 1)) * 16, op[f >> 4 & 1], x, y + 8, f & 32, f & 64, true); } else VR.gb(p, m, t * 16, op[f >> 4 & 1], x, y, f & 32, f & 64, true); }
      if (!cnt && (v === 1 || v === 3)) return; var c = p.done(), u = c.toDataURL ? c.toDataURL("image/png") : ""; if (!u || save.pw[0] && save.pw[0].u === u) return;
      var V = DS.V, d = new Date(), got = D.boss.filter(function (q) { return own(V, q[3]); }).length, at = d.getMonth() + 1 + "/" + d.getDate() + " " + d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2);
      if (save.pw[0] && age - (save.pw[0].a || -999) < 40 && save.pw[0].a <= age) save.pw.shift();      // 映り始めの途中を写したときは，置き換える
      save.pw.unshift({ u: u, at: at, n: got, a: age }); save.pw.length = Math.min(4, save.pw.length); pwIx = 0; persist(); if (!DK.kick) return; say("パスワードを ひかえました", 90);
    });
  }

  // ---- 部品 ----
  function backdrop() {
    var o = Object.assign({ key: "m" + v }, SKIN.o); o.more = function (g) {
      var i; if (v === 2) { g.save(); g.fillStyle = "#e0a020"; for (i = -1; i < 22; i++) { g.beginPath(); g.moveTo(i * 16, 214); g.lineTo(i * 16 + 8, 214); g.lineTo(i * 16 + 12, 209); g.lineTo(i * 16 + 4, 209); g.fill(); } g.restore(); }
      if (v === 4) { g.strokeStyle = "#58e0a030"; g.lineWidth = 2; for (i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 40, 0); g.lineTo(i * 40, 60 + i * 13); g.lineTo(i * 40 + 22, 82 + i * 13); g.lineTo(i * 40 + 22, 214); g.stroke(); g.beginPath(); g.arc(i * 40, 60 + i * 13, 3, 0, 6.3); g.fillStyle = "#58e0a040"; g.fill(); } }
      if (v === 5) { g.fillStyle = DK.rad(g, 268, 196, 10, 80, ["#b888ff70", "#4830a050", "#00000000"]); g.beginPath(); g.arc(268, 196, 80, 0, 6.3); g.fill(); }
      if (v === 1) { g.strokeStyle = "#78b8f028"; g.lineWidth = 5; g.beginPath(); g.arc(300, 196, 46, 0, 6.3); g.stroke(); g.beginPath(); g.arc(300, 196, 22, 0, 6.3); g.stroke(); }
    }; DK.bg(SKIN.bg, o);
  }
  function card(x, y, w, h, o) { DK.card(x, y, w, h, Object.assign({ c: SKIN.card[0], c2: SKIN.card[1], line: SKIN.line, r: v === 2 ? 2 : v === 5 ? 8 : 5, key: "c" }, o)); }
  function well(x, y, w, h) { DK.well(x, y, w, h, SKIN.well, 3); }
  function bar(x, y, w, h, val, max, c) { var g = DS.g, n = 19, q = w / n; g.fillStyle = "#0a0c10"; g.fillRect(x - 1, y - 1, w + 2, h + 2); var k = Math.ceil(val / max * n - 0.001); for (var i = 0; i < n; i++) { g.fillStyle = i < k ? c : "#ffffff18"; g.fillRect(x + i * q + 0.2, y, q - 0.55, h); if (i < k) { g.fillStyle = "#ffffff70"; g.fillRect(x + i * q + 0.2, y, q - 0.55, h * 0.3); } } }
  function icon(k, x, y, s) {      // 置いてある物の印
    var g = DS.g; s = s || 1; g.save(); g.translate(x, y); g.scale(s, s);
    if (k === "E" || k === "e") { var z = k === "E" ? 1 : .72; g.scale(z, z); g.fillStyle = INKD; DK.rr(g, -5, -6, 10, 12, 2); g.fill(); g.fillStyle = "#38a0f8"; DK.rr(g, -4, -5, 8, 10, 1.4); g.fill(); g.fillStyle = "#fff"; g.fillRect(-2.4, -3.4, 4.8, 1.5); g.fillRect(-2.4, -.7, 4, 1.4); g.fillRect(-2.4, 2, 4.8, 1.5); g.fillRect(-2.4, -3.4, 1.6, 6.8); }
    else if (k === "up") { if (DK.has("me")) { var a = ART.me; g.fillStyle = INKD; g.beginPath(); g.arc(0, 0, 6.6, 0, 6.3); g.fill(); g.fillStyle = "#ffe070"; g.beginPath(); g.arc(0, 0, 5.8, 0, 6.3); g.fill(); g.imageSmoothingEnabled = false; g.drawImage(DS.img.art, a[0] + Math.max(0, (a[2] - 13) >> 1), a[1], 13, 12, -5.2, -5.2, 10.4, 9.6); } }
    else if (k === "L" || k === "l") { g.scale(k === "L" ? 1 : .7, k === "L" ? 1 : .7); g.fillStyle = INKD; DK.rr(g, -6.5, -4.4, 13, 8.8, 3); g.fill(); g.fillStyle = "#ff5868"; DK.rr(g, -5.4, -3.3, 10.8, 6.6, 2.2); g.fill(); g.fillStyle = "#fff"; g.fillRect(-2.2, -3.3, 4.4, 6.6); }
    else if (k === "W" || k === "w") { g.scale(k === "W" ? 1 : .7, k === "W" ? 1 : .7); g.fillStyle = INKD; DK.rr(g, -5.5, -5.5, 11, 11, 2.4); g.fill(); g.fillStyle = "#48c060"; DK.rr(g, -4.4, -4.4, 8.8, 8.8, 1.6); g.fill(); g.fillStyle = "#fff"; g.fillRect(-4.4, -1.2, 8.8, 2.4); }
    else if (k === "P" || k === "p") { g.scale(k === "P" ? 1 : .72, k === "P" ? 1 : .72); g.fillStyle = INKD; DK.rr(g, -5.6, -4.8, 11.2, 9.6, 3); g.fill(); g.fillStyle = "#f8f8f8"; DK.rr(g, -4.6, -3.8, 9.2, 7.6, 2.2); g.fill(); g.fillStyle = "#e05018"; g.fillRect(-1.8, -2.6, 1.5, 5.4); g.fillRect(-1.8, -2.6, 3.6, 1.2); g.fillRect(-1.8, .1, 3.6, 1.2); g.fillRect(1, -2.6, 1.3, 3.6); }
    else { DK.star(0, 0, 7.4, INKD, 0); DK.star(0, 0, 5.8, k === "cr" ? "#70f0ff" : "#ffd020", 0); }
    g.restore();
  }
  function arrow(id, x, y, w, h, t, on) { DK.btn(id, x, y, w, h, t, on, { c: SKIN.head[0], c2: SKIN.head[1], on: SKIN.acc, on2: mixc(SKIN.acc, "#000000", .16), ink: "#fff", inkOn: INKD, line: SKIN.line, z: 10 }); }
  function head(V) {
    var g = DS.g, st = cur(V), b = boss(V); DK.card(4, 3, 312, 22, { c: SKIN.head[0], c2: SKIN.head[1], line: SKIN.line, r: v === 2 ? 2 : 7, key: "h" });
    if (!live(V)) { DK.fitx(TITLE, 13, 7.5, 12.5, "#fff", "left", 190, true); DK.fitx("面に 入ると いまの様子が 出ます", 308, 8.5, 9.5, SKIN.sub, "right", 150); return; }
    var x = 9; if (st) { var a = "b" + st.s; if (DK.has(a)) { DK.artc(a, 19, 13.5, 0.5); x = 32; } DK.fitx(st.n, x, 8, 11.5, "#fff", "left", 110 - x, true); } else DK.fitx(TITLE, x + 4, 8, 11.5, "#fff", "left", 96, true);
    bar(116, 9.5, 74, 8, V.hp, FULL, hurt > 0 ? "#ff5040" : V.hp <= 0x30 ? (DS.tick >> 2 & 1 ? "#ff5040" : "#ffb030") : "#ffe060"); if (hurt > 0) hurt--; icon("up", 203, 14, .95); DK.fitx("×" + Math.max(0, V.lives - (v === 2 ? 0 : 1)), 211, 8.5, 11, "#fff", "left", 20, true);
    if (v > 1) { icon("E", 239, 14, .95); DK.fitx(v < 4 ? "×" + V.etank : "×" + (V.etank >> 2) + (V.etank & 3 ? " + " + (V.etank & 3) + "/4" : ""), 247, 8.5, 11, "#fff", "left", v < 4 ? 30 : 38, true); }
    if (v > 3) { icon("P", 294, 14, .8); DK.fitx(String(V.pc0 | V.pc1 << 8), 301, 9, 10, "#fff", "left", 14, true); }
  }
  function note(y) { if (msgT <= 0) return false; DK.rr(DS.g, 20, y, 280, 18, 9); DS.g.fillStyle = "#000000d0"; DS.g.fill(); DK.fitx(msg, 160, y + 3, 11.5, SKIN.acc, "center", 268, true); return true; }

  // ---- 1．マップ ----
  function drawMap(V) {
    backdrop(); head(V); var g = DS.g, st = stageOf(look) || D.st[0], X = 8, Y = 46, w = where(V), here = cur(V) === st && w, on = near && here;
    if (!DS.connected && 0) return; arrow("st:-1", 7, 28, 18, 15, "◀"); arrow("st:1", 295, 28, 18, 15, "▶"); card(28, 28, 128, 15, { key: "n", r: 4 }); var ic = "b" + st.s; DK.fitx(st.n + (here ? "" : "の 地図"), 92, 30.5, 10, here ? "#fff" : SKIN.sub, "center", 118, true);
    arrow("near:0", 160, 28, 64, 15, "みちのり", !on); arrow("near:1", 227, 28, 64, 15, "ちかく", on); DK.card(X - 3, Y - 2, 310, 153, { c: SKIN.well, line: SKIN.line, r: 4, key: "m" });
    if (on) {
      var s = 2 / 3, vw = BW / s, vh = 148 / s, px = w.r.x * 16 + w.x, py = w.r.y * 16 + w.y, B = bounds(st), tx = Math.max(B[0] - 8, Math.min(B[2] + 8 - vw, px - vw / 2)), ty = py - vh / 2; if (B[2] - B[0] < vw) tx = (B[0] + B[2] - vw) / 2; ty = Math.max(B[1] - 8, Math.min(B[3] + 8 - vh, ty)); if (B[3] - B[1] < vh) ty = (B[1] + B[3] - vh) / 2; if (!cam || Math.abs(cam[0] - tx) > 420 || cam[2] !== st.s) cam = [tx, ty, st.s]; cam[0] += (tx - cam[0]) * .4; cam[1] += (ty - cam[1]) * .3; var ox = cam[0], oy = cam[1];
      g.save(); g.beginPath(); g.rect(X, Y, BW, 149); g.clip(); g.imageSmoothingEnabled = false; st.r.forEach(function (r) { var x = X + (r.x * 16 - ox) * s, y = Y + (r.y * 16 - oy) * s; if (x > 320 || x + r.w * 16 * s < 0 || y > 200 || y + 86 < Y) return; var P = Math.round(x * 3) / 3, Q = Math.round(y * 3) / 3; if (r !== w.r) g.globalAlpha = .8; g.drawImage(roomPic(st, r), P, Q, r.w * 16 * s, 128 * s); g.globalAlpha = 1; r.it.forEach(function (i) { put(i[2], P + (i[0] * 16 + 8) * s, Q + (i[1] * 16 + 8) * s, 1.15); }); if (r.b && DK.has(ic)) DK.artc(ic, P + 130 * s, Q + 76 * s, s, { a: .9 }); });
      var cx = Math.max(0, Math.min(w.r.w * 16 - 160, w.x - 80)); if (who && age - who.t < 6 && rAge > 3) g.drawImage(who.c, X + (w.r.x * 16 + cx - ox) * s, Y + (w.r.y * 16 - oy) * s, 160 * s, 128 * s); var q = 9 + DK.pulse(14) * 2; ring(X + (px - ox) * s, Y + (py - oy) * s, q); g.restore();
    } else {
      var R = ribbon(st), seg = null, fx = 0, fy = 0; if (here) R.seg.forEach(function (e) { if (e.r === w.r && w.x >= e.c * 16 && w.x < (e.c + e.n) * 16) seg = e; }); if (here && !seg) R.seg.forEach(function (e) { if (e.r === w.r) seg = e; });
      var mx = Math.max(0, R.rows - R.vis); if (seg && !topHold) { if (seg.row < top) top = seg.row; if (seg.row > top + R.vis - 1) top = seg.row - R.vis + 1; if (mx) top = Math.max(0, Math.min(mx, seg.row - (R.vis >> 1))); } top = Math.max(0, Math.min(mx, top)); if (topHold > 0) topHold--;
      var hh = Math.min(R.vis * R.rh, R.H), oy2 = Y + Math.max(0, (148 - hh) / 2); g.imageSmoothingEnabled = true; g.drawImage(R.c, 0, top * R.rh * 3, BW * 3, hh * 3, X, oy2, BW, hh);
      R.seg.forEach(function (e) { if (e.row < top || e.row >= top + R.vis) return; var y0 = oy2 + (e.row - top) * R.rh + 1; e.r.it.forEach(function (i) { if (i[0] >= e.c && i[0] < e.c + e.n) put(i[2], X + e.x + (i[0] - e.c + .5) * R.s, y0 + (i[1] + .5) * R.s, small(i[2]) ? .62 : .78); }); if ((e.r.b || (v === 2 && e.r === st.r[st.r.length - 1])) && e.c + e.n === e.r.w && DK.has(ic)) DK.artc(ic, X + e.x + (e.n - 3) * R.s, y0 + R.s * 4.4, Math.max(.5, R.s / 9)); });
      if (seg) { fx = X + seg.x + (Math.min(seg.n, Math.max(0, w.x / 16 - seg.c))) * R.s; fy = oy2 + (seg.row - top) * R.rh + 1 + Math.max(4, Math.min(R.s * 8 - 2, w.y / 16 * R.s)); if (seg.row >= top && seg.row < top + R.vis) ring(fx, fy, 6 + DK.pulse(14) * 2); }
      if (mx) { arrow("top:-1", 292, Y + 2, 20, 18, "▲"); arrow("top:1", 292, Y + 128, 20, 18, "▼"); }
    }
    if (note(196)) return; legend(st, V);
  }
  function bounds(st) { if (!st.B) { var x0 = 1e6, x1 = -1e6, y0 = 1e6, y1 = -1e6; st.r.forEach(function (r) { x0 = Math.min(x0, r.x * 16); x1 = Math.max(x1, (r.x + r.w) * 16); y0 = Math.min(y0, r.y * 16); y1 = Math.max(y1, r.y * 16 + 128); }); st.B = [x0, y0, x1, y1]; } return st.B; }
  // 一度きりの宝（4 のプレート，5 のクリスタル）は，取った印がゲームに残る
  function kindOf(t) { return IT[t & (v > 3 && (t & 7) === 0 ? 8 : 15)] || "p"; }
  function taken(t) { if (v < 4) return false; var k = kindOf(t); return k === "pl" ? !!(DS.V.plate >> (t >> 4 & 7) & 1) : k === "cr" ? !!(DS.V.plate >> (t - 12 & 3) & 1) : false; }
  function put(t, x, y, s) { if (taken(t)) { var g = DS.g; g.globalAlpha = .4; icon(kindOf(t), x, y, s); g.globalAlpha = 1; DK.fitx("✓", x, y - 6, 10, "#fff", "center", 12, true); } else icon(kindOf(t), x, y, s); }
  function small(t) { var k = kindOf(t); return k === "l" || k === "w" || k === "p" || k === "e"; }
  function ring(x, y, r) { var g = DS.g; g.strokeStyle = "#fff"; g.lineWidth = 3.2; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); g.strokeStyle = "#f02040"; g.lineWidth = 1.7; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); }
  function legend(st, V) {
    var n = {}, x = 10, uq = {}; st.r.forEach(function (r) { r.it.forEach(function (i) { var k = kindOf(i[2]); if (k === "pl" || k === "cr") { if (uq[i[2]]) return; uq[i[2]] = 1; } n[k] = (n[k] || 0) + 1; }); }); var L = ["E", "e", "up", "pl", "cr", "L", "W", "P"].filter(function (k) { return n[k]; });
    if (!L.length) { DK.fitx("この面に 置いてある アイテムは ありません", 160, 199, 10.5, SKIN.sub, "center", 280); return; } var w = Math.min(76, 300 / L.length); L.forEach(function (k, i) { x = 12 + i * w; icon(k, x + 5, 204.5, .95); DK.fitx(L.length > 5 ? "×" + n[k] : INAME[k] + " " + n[k], x + 14, 199, 10, "#fff", "left", w - 17, true); });
  }

  // ---- 2．ぶき ----
  function sprite(i, x, y, box, dark) {      // 武器の弾の絵．無い武器はボスの絵
    var n = "w" + i, z, s, o = dark ? { sil: "#00000070" } : null; if (!DK.has(n)) { n = ""; D.boss.forEach(function (b) { if (b[3] === i) n = "b" + b[0]; }); } if (!n || !DK.has(n)) { DK.fitx(W[i][0], x, y - 6, 12, dark ? "#00000080" : "#fff", "center", box, true); return; } z = DK.size(n); s = Math.min(1.34, box / z[0], box / z[1]); DK.artc(n, x, y, s, o);
  }
  function drawWeapon(V) {
    backdrop(); head(V); var g = DS.g, on = live(V), b = boss(V), st = cur(V), cols = 4, rows = Math.ceil(W.length / 4), cw = 76, ch = rows > 3 ? 37 : 46, y0 = 29, gap = 2.6, aim = b && b.d, pre = null; if (!aim && st) D.boss.forEach(function (q) { if (q[0] === st.s) pre = q[4]; });
    W.forEach(function (w, i) {
      var x = 5 + i % cols * (cw + 2), y = y0 + (i / cols | 0) * (ch + gap), has = !on || own(V, i), cu = on && V.wid === i, d = aim ? aim[i] : pre ? pre[i] : 0, hot = d > 1, dead = aim && !d && has, e = on ? en(V, i) : FULL, c = has ? w[2] : "#39404c";
      DK.card(x, y, cw, ch, { c: mixc(c, "#000000", cu ? .05 : .28), c2: mixc(c, "#000000", cu ? .4 : .62), line: cu ? "#ffffff" : hot && has ? SKIN.acc : mixc(c, "#ffffff", .2), lw: cu || hot && has ? 2 : 1, r: v === 2 ? 2 : 5, key: "w" + (cu ? 1 : 0) + (hot ? 1 : 0) + has });
      if (aim && hot && has) { g.save(); g.globalAlpha = .25 + DK.pulse(12) * .3; DK.rr(g, x, y, cw, ch, 5); g.fillStyle = SKIN.acc; g.fill(); g.restore(); }
      well(x + 3, y + 3, 24, ch - 14); sprite(i, x + 15, y + 3 + (ch - 14) / 2, 22, !has); DK.fitx(w[1], x + 30, y + 4, 9.5, has ? "#fff" : "#8890a0", "left", cw - 33, true); if (!dead) DK.fitx(w[0], x + 30, y + 15, 8.5, has ? mixc(w[2], "#ffffff", .62) : "#707888", "left", 20, true);
      if (has) { if (!(on && i && !e)) bar(x + 4, y + ch - 8, cw - 8, 4.6, e, FULL, "#fff0b0"); else { bar(x + 4, y + ch - 8, cw - 8, 4.6, 0, FULL, "#fff"); DK.fitx("から", x + cw - 5, y + ch - 20, 8, "#ff9080", "right", 20, true); } } else DK.fitx("まだ", x + cw - 6, y + ch - 12, 8.5, "#8890a0", "right", 30);
      if (hot && has && !(on && i && !e)) DK.tag("×" + d, x + cw - 23, y + 13, { bg: d > 3 ? "#e02818" : "#d86810", c: "#fff", z: 9, w: 21, r: 6 }); else if (dead) DK.tag("きかない", x + cw - 34, y + 13.5, { bg: "#404858", c: "#c8d0e0", z: 7, w: 32, r: 5 });
      if (sw && sw.w === i) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(x + 15, y + ch / 2 - 4, 12, DS.tick / 3, DS.tick / 3 + 4); g.stroke(); } DS.hit("w:" + i, x, y, cw + 1, ch + 2);
    });
    // 下の段：ボスとの体力くらべ／E缶
    var yy = y0 + rows * (ch + gap) + 1, hh = 212 - yy, bw = v === 1 ? 310 : 236; card(5, yy, bw, hh, { key: "b" });
    if (b) {
      var bn = null; D.boss.forEach(function (q) { if (q[2] === b.k) bn = "b" + q[0]; }); if (bn) DK.artc(bn, 22, yy + hh / 2, Math.min(1, (hh - 3) / 32)); DK.fitx(b.n || "ボス", 42, yy + 2, 10.5, "#fff", "left", 64, true); bar(42, yy + hh - 9, bw - 46, 5.4, b.hp, 19, "#ff6858"); var dm = b.d ? b.d[V.wid] : 0, k = 0; if (b.d) b.d.forEach(function (d, i) { if (own(V, i) && (!i || en(V, i)) && d > (b.d[k] || 0)) k = i; });
      DK.fitx(!b.d ? "のこり " + b.hp : dm ? "いまの武器で あと " + Math.ceil(b.hp / dm) + "発" : "いまの武器は ききません", bw, yy + 2.5, 10, dm ? "#fff" : "#ffb0a0", "right", bw - 114, true);
    } else { var tip = !on ? "面の中で さわると その武器に 持ちかえます" : pre ? "「×」は この面の ボスに よく効く 武器" : "さわると その武器に 持ちかえます"; if (msgT > 0) DK.fitx(msg, 5 + bw / 2, yy + hh / 2 - 6.5, 11, SKIN.acc, "center", bw - 10, true); else DK.fitx(tip, 5 + bw / 2, yy + hh / 2 - 6, 10.5, SKIN.ink, "center", bw - 12, true); }
    if (b && msgT > 0) note(yy - 21);
    if (v > 1) { var t = tanks(V), can = on && t > 0 && V.hp < FULL; DK.card(245, yy, 70, hh, { c: can ? "#2880e0" : "#48586c", c2: can ? "#104890" : "#283444", line: askE > 0 ? SKIN.acc : "#fff", lw: askE > 0 ? 2 : 1, r: 6, key: "e" + (askE > 0) }); icon("E", 258, yy + hh / 2, 1.25); DK.fitx(askE > 0 ? "つかう？" : "E缶 ×" + t, 270, yy + hh / 2 - 6, 11, "#fff", "left", 42, true); DS.hit("etank", 245, yy, 70, hh); }
    var hl = DK.t("heal", 18); if (hl >= 0) { g.save(); g.globalAlpha = 1 - hl; g.strokeStyle = "#70d0ff"; g.lineWidth = 6; g.beginPath(); g.arc(152, 14, 10 + hl * 90, 0, 6.3); g.stroke(); g.restore(); }
  }

  // ---- 3．ボス ----
  function drawBoss(V) {
    backdrop(); head(V); var g = DS.g, on = live(V), n = D.boss.length, L = D.order ? D.order.map(function (s) { return D.boss.filter(function (b) { return b[0] === s; })[0]; }) : D.boss, big = n < 5, cw = big ? 76 : 76, ch = big ? 84 : 62, st = cur(V); if (sel < 0 && st) L.forEach(function (b, i) { if (b[0] === st.s) sel = i; });
    var y2 = 29 + Math.ceil(n / 4) * (ch + 3);
    L.forEach(function (b, i) {
      var x = 5 + i % 4 * (cw + 2), y = 29 + (i / 4 | 0) * (ch + 3), c = W[b[3]][2], won = own(V, b[3]) && (on || wasLive), pick = sel === i, a = "b" + b[0]; DK.card(x, y, cw, ch, { c: mixc(c, "#000000", won ? .55 : .22), c2: mixc(c, "#000000", .74), line: pick ? "#fff" : mixc(c, "#ffffff", .3), lw: pick ? 2.2 : 1, r: v === 2 ? 2 : 6, key: "b" + pick + won });
      well(x + 5, y + 4, cw - 10, ch - 20); if (DK.has(a)) { var z = DK.size(a), s = Math.min(big ? 2 : 1.34, (cw - 14) / z[0], (ch - 23) / z[1]); DK.artc(a, x + cw / 2, y + 4 + (ch - 20) / 2, s, won ? { a: .45 } : null); } DK.fitx(b[1], x + cw / 2, y + ch - 14, 10.5, won ? "#a8b0c0" : "#fff", "center", cw - 6, true); if (won) DK.stamp("CLEAR", x + cw / 2, y + ch / 2 - 6, 17, "#ff5040", -.25, 8.5); DS.hit("bs:" + i, x, y, cw + 1, ch + 2);
    });
    card(5, y2, 310, 212 - y2, { key: "d" }); if (note(y2 + 8)) return; if (sel < 0) { DK.fitx("ボスを さわると 効く武器が 出ます", 160, y2 + (212 - y2) / 2 - 7, 12, SKIN.ink, "center", 290, true); return; }
    var B = L[sel], best = B[4].map(function (d, i) { return [d, i]; }).filter(function (q) { return q[0] > 1; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 3), yy = y2 + 5, roomy = 212 - y2 > 60;
    DK.fitx(B[1] + "に 効く 武器", 13, yy, 11.5, SKIN.acc, "left", 150, true); DK.fitx("やられた " + (save.miss[B[0]] || 0) + "回", 306, yy + 1, 10, SKIN.sub, "right", 74, true); DK.fitx("バスターで " + 19 + "発", 230, yy + 1, 10, SKIN.sub, "right", 66);
    best.forEach(function (q, i) { var x = 11 + i * 101, y = yy + 16, h = 212 - y - 4, c = W[q[1]][2]; DK.card(x, y, 98, h, { c: mixc(c, "#000000", .2), c2: mixc(c, "#000000", .55), line: "#ffffff80", r: 4, key: "k" }); sprite(q[1], x + 15, y + h / 2, Math.min(24, h - 3)); DK.fitx(W[q[1]][1], x + 29, y + h / 2 - 11, 9, "#fff", "left", 66, true); DK.fitx("×" + q[0] + "・" + Math.ceil(19 / q[0]) + "発", x + 29, y + h / 2 + 1, 9.5, "#fff0a0", "left", 66, true); }); if (!best.length) DK.fitx("とくに よく効く 武器は ありません", 160, yy + 22, 11, "#fff", "center", 280);
  }

  // ---- 4．パスワード ----
  function shot(i) { var p = save.pw[i]; if (!p) return null; var q = pics[p.u.length + p.at]; if (!q) { q = pics[p.u.length + p.at] = new Image(); q.src = p.u; } return q.width ? q : null; }
  function drawPass(V) {
    backdrop(); head(V); var g = DS.g, n = save.pw.length, i, p = save.pw[pwIx], im = p && shot(pwIx); DK.card(8, 30, 196, 180, { c: SKIN.well, line: SKIN.line, r: 5, key: "p" });
    if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, 12, 37, 188, 169.2); } else { DK.wrap("パスワードの 画面が 出たら\nここに 自動で 写します．\n次に 遊ぶとき 見ながら\n入れられます．", 24, 62, 172, 12, SKIN.ink, 19); if (DK.has("me")) DK.artc("me", 106, 172, 1.67); }
    DK.fitx("ひかえ", 263, 30, 12, SKIN.acc, "center", 96, true);
    for (i = 0; i < 4; i++) { var q = save.pw[i], y = 48 + i * 41, on = i === pwIx && q; DK.card(210, y, 104, 37, { c: on ? SKIN.acc : q ? SKIN.card[0] : "#00000050", c2: on ? mixc(SKIN.acc, "#000000", .2) : q ? SKIN.card[1] : "#00000050", line: q ? "#fff" : "#ffffff30", r: 5, key: "q" + on + !!q }); if (!q) { DK.fitx("―", 262, y + 12, 11, "#ffffff50", "center"); continue; } DK.fitx(i ? i + "つ まえ" : "いちばん 新しい", 262, y + 4, 10.5, on ? INKD : "#fff", "center", 96, true); DK.fitx(q.at + "・ボス " + q.n + "/" + D.boss.length, 262, y + 20, 9.5, on ? "#30281c" : SKIN.sub, "center", 96); DS.hit("pw:" + i, 210, y, 104, 39); }
    note(188);
  }

  DS.dbg = function () { var w = where(DS.V), b = boss(DS.V); return { live: live(DS.V), menu: menu(DS.V), st: look, room: w ? [w.r.id, w.x, w.y] : null, wid: DS.V.wid, sw: sw, boss: b && [b.hp, b.k, b.n], pw: save.pw.length, msg: msg, re: D.st.map(function (s) { return s.r.filter(function (r) { return r.live; }).length; }) }; };
  DS.start({
    assets: { art: "assets/art.png" }, font: { rows: [], daku: "none" },
    init: function (V) { ["mode", "stage", "sel", "r0", "r1", "x0", "x1", "y0", "hp", "own0", "own1", "wid", "menu", "menu2", "lives", "etank", "bon", "bhp", "kind", "col", "sx", "pw", "pc0", "pc1", "plate", "lcdc", "bgp"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); for (var i = 1; i < 14; i++) if (!("en" + i in V)) V["en" + i] = FULL; look = D.order ? D.order[0] : D.st[0].s; if (DS.q.get("look")) { look = +DS.q.get("look"); lookT = 9999; } if (DS.q.get("sel")) sel = +DS.q.get("sel"); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (askE > 0) askE--; [drawMap, drawWeapon, drawBoss, drawPass][tab](V); DK.tabs(TABS, tab, { bg: INKD, on: SKIN.acc, on2: mixc(SKIN.acc, "#000000", .15), off: SKIN.head[0], off2: SKIN.head[1], inkOn: INKD, inkOff: "#fff", line: SKIN.line, z: 12.5 }); },
    tap: function (id) {
      var V = DS.V; if (!id) return; var q = id.split(":"), k = +q[1];
      if (q[0] === "tab") { tab = k; askE = 0; } else if (q[0] === "near") { if (k && !(cur(V) && cur(V).s === look)) { if (cur(V)) { look = cur(V).s; lookT = 0; } else return say("面の中で 見られます"); } near = !!k; cam = null; }
      else if (q[0] === "st") { var L = D.order ? D.order.concat(D.st.filter(function (s) { return D.order.indexOf(s.s) < 0; }).map(function (s) { return s.s; })) : D.st.map(function (s) { return s.s; }), i = L.indexOf(look); look = L[(i + k + L.length) % L.length]; lookT = 200; top = 0; near = false; }
      else if (q[0] === "top") { top += k; topHold = 120; } else if (q[0] === "w") change(V, k); else if (q[0] === "etank") etank(V); else if (q[0] === "bs") sel = sel === k ? -1 : k; else if (q[0] === "pw") pwIx = k;
    }
  });
})();
