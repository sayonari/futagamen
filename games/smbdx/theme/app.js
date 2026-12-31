/* スーパーマリオブラザーズDX：コースの全体図・アイテムの棚・チャレンジのメダル表
 * ゲームは，コース全体（512×16 マス．1 マス 16×16）を本体 RAM のバンク 6・7 に広げている（256 バイト＝16×16 マスのまとまりが横に並ぶ）．下画面は，それと VRAM の絵から，その場で全体図を組み立てる */
(function () {
  "use strict";
  var K = window.DK, W = 320, D = window.SMBDX || { cell: "", goal: [] }, TBL = b64(D.cell), MAP = 0x05006000, TABS = ["コース", "たな", "チャレンジ"], MAX = 8;
  // マスの番号 → 中身．k＝コイン m＝キノコかフラワー c＝コイン 10 枚 s＝スター u＝1UP v＝ツル h＝かくしコイン r＝赤コイン e＝タマゴ d＝入れる土管 a＝オノ
  var KIND = { 1: "k", 38: "m", 36: "c", 37: "s", 63: "u", 62: "h", 64: "m", 65: "u", 85: "v", 86: "r", 119: "r", 120: "r", 122: "r", 126: "e", 127: "e", 34: "d", 58: "a" }, HIDE = { 63: 1, 62: 1, 127: 1 };
  var NAME = { m: "キノコ・フラワー", c: "コイン 10まい", s: "スター", u: "1UP", v: "ツル", h: "かくしコイン", r: "赤コイン", e: "タマゴ" };
  var ITEM = { m: "キノコ", f: "ファイアフラワー", s: "スター" };
  var ART = { m: ["..kkkk..", ".krrwrk.", "krwwrrrk", "krwwrrwk", "krrrrwwk", ".kyyyyk.", ".kykykk.", "..kkkk.."], f: ["..kkkk..", ".koyyok.", "koykykok", ".koyyok.", "..kkkk..", "kk.gg.kk", "kggggggk", ".kkkkkk."], s: ["...kk...", "..kyyk..", "kkkyykkk", "kyykkyyk", ".kykkyk.", ".kyyyyk.", "kyykkyyk", "kkk..kkk"], u: ["..kkkk..", ".kggwgk.", "kgwwgggk", "kgwwggwk", "kggggwwk", ".kyyyyk.", ".kykykk.", "..kkkk.."], c: ["..kkkk..", ".kyyyyk.", "kyykkyyk", "kyykkyyk", "kyykkyyk", "kyykkyyk", ".kyyyyk.", "..kkkk.."], r: ["..kkkk..", ".krrrrk.", "krrkkrrk", "krrkkrrk", "krrkkrrk", "krrkkrrk", ".krrrrk.", "..kkkk.."], e: ["...kk...", "..kwwk..", ".kwggwk.", "kwwggwwk", "kwwwwwgk", "kgwwwwgk", ".kggwwk.", "..kkkk.."], v: ["kk...kkk", "kgk.kggk", ".kgkggk.", "..kggk..", ".kggk...", "kggkgk..", "kgk.kgk.", "kk...kk."] }, COL = { b: "#4878d8",  k: "#201018", r: "#e83020", w: "#ffffff", y: "#ffd038", o: "#f88828", g: "#30a040" };
  ART.p = ["kkkkkkkk", "kbwwwwbk", "kwwbbbbk", "kbwwwbbk", "kbbbwwbk", "kbbbwwbk", "kwwwwbbk", "kkkkkkkk"]; ART.k = ART.h = ART.c;
  var tab = +(DS.q.get("tab") || 0), cur = null, busy = false, wb = false, who = null, age = 0, msg = "", msgT = 0, stay = 0, last = null, cam = null, drag = null, sel = -1, fly = 0;
  var save = Object.assign({ bag: ["m", "s"], hint: true }, DS.load("smbdx_ds", {}));
  function persist() { DS.save("smbdx_ds", save); } function say(s) { msg = s; msgT = 45; }
  function b64(s) { var q = atob(s || ""), a = new Uint8Array(q.length); for (var i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
  function live(V) { return (V.sc === 11 || V.sc === 12) && TBL.length > 0; }
  function chal(V) { return V.mode === 1; }
  function world(V) { var l = V.lv & 31; return (l >> 2) + 1 + "-" + ((l & 3) + 1); }
  function camY(V) { return V.scy; }

  // ---- 全体図を組み立てる ----
  function idx(x, y) { return (x >> 4) * 256 + y * 16 + (x & 15); }
  function cell(p, o, n, x, y) { for (var j = 0; j < 4; j++) { var q = n * 8 + j * 2, a = TBL[q], t = TBL[q + 1]; VR.gb(p, o.v, (t > 127 ? t : t + 256) * 16 + (a & 8 ? 0x2000 : 0), o.pal.subarray((a & 7) * 4, (a & 7) * 4 + 4), x + (j & 1) * 8, y + (j >> 1) * 8, a & 32, a & 64); } }
  function read(V) {
    if (busy) return; busy = true; var key = V.lv + "/" + V.room + "/" + V.mode, first = !cur || cur.key !== key; VR.many([[MAP, 0x2000]].concat(first ? [[VR.VRAM, 0x4000], [VR.PAL, 64]] : []), function (a) {
      busy = false; if (!a || !live(DS.V)) return; var m = a[0], i, n = 0;
      if (!first) { for (i = 0; i < 0x2000; i++) if (m[i] !== cur.m[i]) n++; if (!n) return; if (n > 300) { cur = null; return; } }
      if (first) {
        cur = { key: key, m: m, v: a[1], pal: VR.rgb(a[2]) }; var w = 0, cnt = {}, bg = 3, x, y; for (i = 0; i < 0x2000; i++) cnt[m[i]] = (cnt[m[i]] || 0) + 1; for (i in cnt) if (cnt[i] > cnt[bg]) bg = +i; if (!cnt[bg]) { cur = null; return; }
        for (x = 0; x < 512; x++) for (y = 1; y < 16; y++) if (m[idx(x, y)] !== bg && m[idx(x, y)] !== m[idx(511, y)]) w = Math.max(w, x + 1); cur.w = Math.max(20, Math.min(512, w)); var p = VR.pic(cur.w * 16, 240); for (x = 0; x < cur.w; x++) for (y = 1; y < 16; y++) cell(p, cur, m[idx(x, y)], x * 16, y * 16 - 16); cur.c = p.done(); mark(cur); cur.all = cur.red; return;
      }
      var g = cur.c.getContext("2d"); for (i = 0; i < 0x2000; i++) if (m[i] !== cur.m[i]) { var cx = (i >> 8) * 16 + (i & 15), cy = i >> 4 & 15; if (cx < cur.w && cy) { var q = VR.pic(16, 16); cell(q, cur, m[i], 0, 0); g.drawImage(q.done(), cx * 16, cy * 16 - 16); } } cur.m = m; mark(cur);
    });
  }
  function mark(o) { o.box = []; o.red = 0; o.egg = null; for (var x = 0; x < o.w; x++) for (var y = 1; y < 16; y++) { var n = o.m[idx(x, y)], k = KIND[n]; if (!k) continue; o.box.push([x, y, k, !!HIDE[n]]); if (k === "r") o.red++; if (k === "e") o.egg = [x, y]; } }
  // いま画面にいる人物を，本物の絵で写す
  function people(V) {
    if (wb) return; wb = true; VR.many([[0xFE00, 160], [VR.VRAM, 0x4000], [VR.PAL, 128], [0xFF40, 1], [0xC1EE, 2], [0xFF42, 1]], function (a) {
      wb = false; if (!a || !live(DS.V)) return; var p = VR.pic(160, 144), o = a[0], pal = VR.rgb(a[2]).subarray(32), tall = a[3][0] & 4; for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, n = o[i * 4 + 2], f = o[i * 4 + 3], b = f & 8 ? 0x2000 : 0, c = pal.subarray((f & 7) * 4, (f & 7) * 4 + 4); if (y < 8 || y >= 144 || x <= -8 || x >= 160) continue; if (tall) { n &= 254; VR.gb(p, a[1], b + (n + (f & 64 ? 1 : 0)) * 16, c, x, y, f & 32, f & 64, true); VR.gb(p, a[1], b + (n + (f & 64 ? 0 : 1)) * 16, c, x, y + 8, f & 32, f & 64, true); } else VR.gb(p, a[1], b + n * 16, c, x, y, f & 32, f & 64, true); }
      who = { c: p.done(), x: a[4][0] | a[4][1] << 8, y: a[5][0] };
    });
  }
  function power(V) { return V.fire && V.big ? 2 : V.big ? 1 : 0; }
  function can(V) { return V.sc === 11 && V.act < 4; }
  function update(V, first) {
    age++; var on = live(V); stay = on && last && last.lv === V.lv && last.room === V.room ? stay + 1 : 0; if (!on) { who = null; if (V.sc !== 12) cur = null; } if (on && stay > 5 && V.sc === 11 && (!cur || age % 4 === 0)) read(V); if (on && tab === 0 && cur && V.sc === 11) people(V); last = { lv: V.lv, room: V.room };
  }

  // ---- 描く部品 ----
  var pics = {}; function pic(k) { if (pics[k]) return pics[k]; var c = K.mk(8, 8), g = c.getContext("2d"); ART[k].forEach(function (r, y) { for (var x = 0; x < 8; x++) if (COL[r[x]]) { g.fillStyle = COL[r[x]]; g.fillRect(x, y, 1, 1); } }); return (pics[k] = c); }
  function icon(k, cx, cy, s, a) { var g = DS.g; g.save(); if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false; g.drawImage(pic(k), Math.round((cx - 4 * s) * 3) / 3, Math.round((cy - 4 * s) * 3) / 3, 8 * s, 8 * s); g.restore(); }
  function brick(y, h, dark) { var g = DS.g; K.put("br" + h + dark, 0, y, W, h, function (g) { g.fillStyle = dark ? "#103c5c" : "#c84c0c"; g.fillRect(0, 0, W, h); for (var r = 0; r * 8 < h; r++) for (var x = r & 1 ? -8 : 0; x < W; x += 16) { g.fillStyle = dark ? "#2c80a8" : "#fcbcb0"; g.fillRect(x + 0.6, r * 8 + 0.4, 15, 0.8); g.fillStyle = "#000"; g.fillRect(x + 15.3, r * 8, 0.8, 8); g.fillRect(x, r * 8 + 7.3, 16, 0.8); } }); }
  function sky(night) { K.put("sky" + night, 0, 0, W, 240, function (g) { g.fillStyle = K.grad(g, 0, 0, 0, 214, night ? ["#101840", "#283878"] : ["#5c94fc", "#a8ccff"]); g.fillRect(0, 0, W, 240); [[40, 48, 1], [150, 36, 0.7], [262, 58, 1.1], [96, 180, 0.8], [220, 176, 0.9]].forEach(function (c) { g.fillStyle = night ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.75)"; [[0, 0, 12], [12, -7, 13], [25, 0, 12], [12, 4, 16]].forEach(function (p) { g.beginPath(); g.ellipse(c[0] + (p[0] - 12) * c[2], c[1] + p[1] * c[2], p[2] * c[2], p[2] * 0.6 * c[2], 0, 0, 7); g.fill(); }); }); }); }
  function box(x, y, w, h, c) { var g = DS.g; K.rr(g, x, y, w, h, 5); g.fillStyle = "rgba(0,0,0,.35)"; g.fill(); K.rr(g, x, y - 1.6, w, h, 5); g.fillStyle = c || "#fff8e0"; g.fill(); g.strokeStyle = "#301808"; g.lineWidth = 1.4; g.stroke(); }
  function btn(id, x, y, w, h, s, on, z) { var g = DS.g; K.rr(g, x, y + 1.6, w, h, 5); g.fillStyle = "#5c2408"; g.fill(); K.rr(g, x, y, w, h, 5); g.fillStyle = on ? K.grad(g, 0, y, 0, y + h, ["#ffe078", "#f0a020"]) : "#c8b8a0"; g.fill(); g.strokeStyle = "#301808"; g.lineWidth = 1.2; g.stroke(); K.fitx(s, x + w / 2, y + h / 2 - (z || 11) / 2 - 0.5, z || 11, on ? "#401808" : "#786858", "center", w - 6, true); DS.hit(id, x, y, w, h); }
  function head(V) {
    var on = live(V); brick(0, 24, false); var s = on ? "WORLD " + world(V) : "SUPER MARIO BROS. DELUXE"; K.txt(s, 8, 5, 14, "#fff", "left", "#301008", 3.4); if (on) { K.fitx(chal(V) ? "チャレンジ" : "オリジナル", 124, 6, 11, "#ffe8a0", "left", 64, true); }
    if (on && chal(V)) for (var i = 0; i < 5; i++) icon("r", 212 + i * 14, 12, 1.4, i < V.red ? 1 : 0.28); if (on) { box(286, 4, 28, 17, "#fff"); var p = power(V); if (V.star > 24) icon("s", 300, 11, 1.6); else if (p === 2) icon("f", 300, 11, 1.6); else if (p === 1) icon("m", 300, 11, 1.6); else K.fitx("ちび", 300, 6, 10, "#806040", "center", 24, true); }
  }
  function tabs() { K.tabs(TABS, tab, { on: "#fff4c8", on2: "#ffd060", off: "#2c80a8", off2: "#103c5c", inkOn: "#a02808", inkOff: "#e8f8ff", bg: "#0c2c44", line: "#0c2c44", z: 13 }); }

  // ---- コース ----
  var VX = 4, VY = 28, VW = 312, VH = 120, Z = 0.5;
  function dir(d) { return Math.abs(d) < 2 ? "この あたり" : (d > 0 ? "右へ " : "左へ ") + Math.abs(d) + " マス"; }
  function drawCourse(V) {
    var g = DS.g; sky(0); head(V); if (!live(V) || !cur || !cur.c) { box(30, 60, 260, 104); [["m", 90], ["r", 125], ["e", 160], ["s", 195], ["u", 230]].forEach(function (q, i) { icon(q[0], q[1], 90 - Math.abs(Math.sin(DS.tick * 0.12 + i)) * 6, 3); }); K.wrap(live(V) ? "コースを しらべています…" : "コースを はじめると，全体図と ブロックの 中身が ここに 出ます．チャレンジでは 赤コインと タマゴの 場所も．", 46, 116, 228, 11.5, "#503018", 15); return; }
    var hx = V.x + 8, cw = cur.w * 16, vw = VW / Z, want = drag !== null ? drag : hx - vw * 0.4; want = Math.max(0, Math.min(Math.max(0, cw - vw), want)); cam = cam === null || Math.abs(cam - want) > 900 ? want : cam + (want - cam) * (drag !== null ? 0.5 : 0.35); var ox = Math.round(cam * 1.5) / 1.5, sx = function (x) { return VX + (x - ox) * Z; }, sy = function (y) { return VY + (y - 16) * Z; };
    g.fillStyle = "#201008"; g.fillRect(VX - 2, VY - 2, VW + 4, VH + 4); g.save(); g.beginPath(); g.rect(VX, VY, VW, VH); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(cur.c, ox, 0, vw, 240, VX, VY, VW, VH); if (who) g.drawImage(who.c, sx(who.x), sy(who.y), 80, 72);
    // いまゲームの画面に映っている所
    g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 1; g.strokeRect(sx(V.cam) + 0.5, sy(camY(V)) + 0.5, 79, 71);
    if (save.hint) cur.box.forEach(function (b, i) {
      if (b[2] === "d" || b[2] === "a" || b[2] === "k") { if (b[2] === "d") { var dx = sx(b[0] * 16 + 16), dy = sy(b[1] * 16) - 6 + Math.sin(DS.tick * 0.2) * 1.4; if (dx > VX - 8 && dx < VX + VW + 8) { g.fillStyle = "#fff"; g.strokeStyle = "#104010"; g.lineWidth = 1; g.beginPath(); g.moveTo(dx - 4, dy - 3); g.lineTo(dx + 4, dy - 3); g.lineTo(dx, dy + 3); g.closePath(); g.fill(); g.stroke(); } } return; }
      var x = sx(b[0] * 16 + 8), y = sy(b[1] * 16 + 8); if (x < VX - 8 || x > VX + VW + 8) return; if (b[3]) { g.strokeStyle = K.pulse(16) > 0.5 ? "#fff" : "#ffe060"; g.lineWidth = 1; g.setLineDash && g.setLineDash([2, 1.4]); g.strokeRect(x - 4, y - 4, 8, 8); g.setLineDash && g.setLineDash([]); }
      if (b[2] === "h") { icon("c", x, y, 0.75, 0.85); return; } var big = b[2] === "r" || b[2] === "e", up = b[1] > 2 ? -1 : 1; icon(b[2], x, y + (big ? 0 : up * 8.5), big ? 1.2 + K.pulse(18) * 0.25 : 1);
    });
    g.restore(); DS.hit("map", VX, VY, VW, VH); if (drag !== null) btn("back", VX + VW - 62, VY + 4, 58, 15, "マリオへ", true, 10);
    // 下の細い全体図
    var s = Math.min(VW / cw, 0.13), mw = cw * s, mh = 240 * s, mx = VX + (VW - mw) / 2, my = 154; box(mx - 3, my, mw + 6, mh + 3, "#201008"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur.c, 0, 0, cw, 240, mx, my, mw, mh); if (save.hint) cur.box.forEach(function (b) { if ("rems u".indexOf(b[2]) < 0) return; var c = { r: "#ff2010", e: "#fff", m: "#ff9020", s: "#ffe020", u: "#40e050" }[b[2]]; g.fillStyle = "#000"; g.beginPath(); g.arc(mx + (b[0] * 16 + 8) * s, my + (b[1] * 16 - 8) * s, 2.7, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(mx + (b[0] * 16 + 8) * s, my + (b[1] * 16 - 8) * s, 1.9, 0, 7); g.fill(); });
    g.strokeStyle = "#fff"; g.lineWidth = 1; g.strokeRect(mx + ox * s, my, Math.min(mw, vw * s), mh); var px = mx + hx * s; g.fillStyle = "#ff3018"; g.strokeStyle = "#fff"; g.beginPath(); g.moveTo(px - 4, my - 6); g.lineTo(px + 4, my - 6); g.lineTo(px, my + 1); g.closePath(); g.fill(); g.stroke(); DS.hit("mini", mx, my - 4, mw, mh + 8); mini = [mx, s];
    var y1 = my + mh + 6, h1 = 211 - y1; box(4, y1, 312, h1); var ty = y1 + h1 / 2 - 7.5, tx = 12, hx2 = hx >> 4;
    if (chal(V) && save.hint) {
      icon("r", tx + 6, ty + 6, 1.5); K.fitx(cur.red ? "あと " + cur.red + " まい" : "ここには もう ない", tx + 17, ty, 11, "#503018", "left", cur.red ? 56 : 100, true); var nr = null; cur.box.forEach(function (b) { if (b[2] === "r" && (!nr || Math.abs(b[0] - hx2) < Math.abs(nr - hx2))) nr = b[0]; }); if (nr !== null) K.fitx(dir(nr - hx2), tx + 76, ty + 0.6, 10.5, "#c02810", "left", 70, true);
      icon("e", 180, ty + 6, 1.5); K.fitx(cur.egg ? dir(cur.egg[0] - hx2) : "ここには ない", 191, ty, 11, cur.egg ? "#107028" : "#806850", "left", 74, true);
    } else {
      var ks = { m: 0, s: 0, u: 0, v: 0, c: 0 }; cur.box.forEach(function (b) { if (b[2] in ks) ks[b[2]]++; }); if (save.hint) { K.fitx("のこり", tx, ty + 1, 10, "#806040", "left", 30); tx += 40; Object.keys(ks).forEach(function (k) { icon(k, tx, ty + 6, 1.4, ks[k] ? 1 : 0.3); DS.hit("k:" + k, tx - 8, y1, 40, h1); K.fitx("×" + ks[k], tx + 8, ty + 0.6, 11, ks[k] ? "#503018" : "#b0a080", "left", 24, true); tx += 42; }); } else K.fitx("しるしを かくしています", tx, ty + 1, 11, "#806040", "left", 200);
    }
    btn("hint", 268, y1 + 2, 44, h1 - 5.5, save.hint ? "しるし" : "かくす", save.hint, 9.5);
  }
  var mini = [0, 1];

  // ---- たな ----
  function drawShelf(V) {
    var g = DS.g, on = live(V) && !!DS.ext, p = power(V), ok = on && can(V), i; sky(0); head(V); K.put("shelf", 6, 32, 308, 92, function (g) { g.fillStyle = K.grad(g, 0, 0, 0, 92, ["#8c5428", "#5c3010"]); K.rr(g, 0, 0, 308, 92, 6); g.fill(); g.strokeStyle = "#301408"; g.lineWidth = 2; g.stroke(); });
    for (i = 0; i < MAX; i++) { var x = 14 + (i % 8) * 37, y = 42, it = save.bag[i]; box(x, y, 33, 50, it ? "#fff8e0" : "#a87848"); if (it) { icon(it, x + 16.5, y + 21 - (sel === i ? 3 : 0), 3); K.fitx(it === "f" ? "フラワー" : ITEM[it], x + 16.5, y + 37, 8, "#503018", "center", 30); } if (sel === i) { g.strokeStyle = "#ff4020"; g.lineWidth = 2.4; K.rr(g, x, y - 1.6, 33, 50, 5); g.stroke(); } DS.hit("s:" + i, x, y, 33, 50); }
    K.fitx("さわって えらぶ", 160, 104, 10, "#ffe8c0", "center", 200);
    box(6, 130, 150, 80); K.fitx("いまの マリオ", 14, 134, 10, "#806040", "left", 80); if (p) icon(p === 2 ? "f" : "m", 40, 166, 4); else K.fitx("ちび", 40, 158, 15, "#b09878", "center", 40, true); btn("put", 72, 150, 78, 30, "しまう", ok && p > 0 && save.bag.length < MAX, 13); K.fitx(p === 2 ? "しまうと スーパーマリオに もどる" : p ? "しまうと ちびマリオに もどる" : "しまう 物が ありません", 81, 192, 9.5, "#503018", "center", 140);
    box(162, 130, 152, 80); var it2 = save.bag[sel]; K.fitx(it2 ? ITEM[it2] : "たなから えらんでね", 170, 134, 10, "#806040", "left", 136); if (it2) icon(it2, 194, 166, 4); var no = it2 === "m" && p > 0 || it2 === "f" && p === 2; btn("use", 226, 150, 82, 30, "つかう", ok && it2 && !no, 13); K.fitx(!DS.ext ? "この環境では 使えません" : !live(V) ? "コースの中で 使えます" : V.sc === 12 ? "ポーズを とくと 使えます" : !can(V) ? "いまは 使えません" : no ? "いまは いりません" : it2 ? "ここを おすと すぐ 効きます" : "", 238, 192, 9.5, "#503018", "center", 144);
  }
  function put(V) { var p = power(V); if (!live(V) || !can(V) || !p || save.bag.length >= MAX) return; if (V.star > 24) { say("スターの 間は しまえません"); return; } if (p === 2) { save.bag.push("f"); DS.writes([[0xC1CF, 0], [0xC1DC, 0], [0xC1DB, 0x19]]); } else { save.bag.push("m"); DS.writes([[0xC1CF, 0], [0xC1C6, 0]]); } persist(); DS.buzz(30); say("たなに しまいました"); }
  function use(V) { var it = save.bag[sel], p = power(V); if (!it || !live(V) || !can(V) || it === "m" && p > 0 || it === "f" && p === 2) return; if (it === "f" && V.star > 24) { say("スターが 切れてから どうぞ"); return; } if (it === "m") DS.writes([[0xC1C6, 1]]); else if (it === "f") DS.writes([[0xC1C6, 1], [0xC1CF, 1], [0xC1DC, 0], [0xC1DB, 0x19]]); else DS.writes([[0xC1DB, 0x58], [0xC1DC, 2]]); save.bag.splice(sel, 1); sel = -1; persist(); DS.buzz(40); say(ITEM[it] + "を 使いました！"); }

  // ---- チャレンジの表 ----
  function drawMedal(V) {
    var g = DS.g, R = V.rec && V.rec[0xC0] === 1 ? V.rec : [], nr = 0, ns = 0, ne = 0, tot = 0, now = live(V) && chal(V) ? V.lv & 31 : -1; sky(1); head(V);
    for (var i = 0; i < 32; i++) {
      var x = 6 + (i & 3) * 77.5, y = 28 + (i >> 2) * 20, red = Math.min(5, R[0x60 + i] || 0), sc = R[0xA0 + i], eg = R[0x80 + i], hi = (R[i * 3] | R[i * 3 + 1] << 8 | R[i * 3 + 2] << 16) * 10 || 0, all = red === 5 && sc && eg; if (red === 5) nr++; if (sc) ns++; if (eg) ne++; tot += hi;
      box(x, y, 75, 17.6, now === i ? "#fff0a0" : all ? "#ffd860" : "#fff8e8"); K.fitx((i >> 2) + 1 + "-" + ((i & 3) + 1), x + 5, y + 1.6, 12, "#a02808", "left", 26, true); [["r", red === 5], ["p", sc], ["e", eg]].forEach(function (m, k) { icon(m[0], x + 37 + k * 14, y + 7, 1.35, m[1] ? 1 : 0.16); }); if (red && red < 5) K.fitx(String(red), x + 37, y + 1.6, 12, "#c01808", "center", 12, true); DS.hit("l:" + i, x, y, 75, 17.6);
    }
    box(6, 190, 308, 20); if (sel >= 100) { var l = sel - 100, h2 = (R[l * 3] | R[l * 3 + 1] << 8 | R[l * 3 + 2] << 16) * 10 || 0; K.fitx((l >> 2) + 1 + "-" + ((l & 3) + 1) + "　さいこう " + h2 + "　めざす 得点 " + (D.goal[l] || "?") + "　赤コイン " + Math.min(5, R[0x60 + l] || 0) + "/5", 160, 193, 11, "#503018", "center", 296, true); }
    else { [["r", nr, 60], ["p", ns, 120], ["e", ne, 180]].forEach(function (m) { icon(m[0], m[2] - 18, 198.4, 1.5); K.fitx(m[1] + "/32", m[2] - 8, 193, 11, "#503018", "left", 40, true); }); K.fitx("ごうけい " + tot, 306, 193, 11, "#a02808", "right", 100, true); }
  }

  DS.start({
    assets: {}, init: function (V) { ["sc", "lv", "room", "mode", "cam", "scy", "x", "y", "act", "big", "fire", "star", "red"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { [drawCourse, drawShelf, drawMedal][tab](V); tabs(); if (msgT > 0) { msgT--; var w = Math.min(280, K.fitw(msg, 12) + 26); var my = tab === 1 ? 98 : 176; box(160 - w / 2, my, w, 24, "#fff0a0"); K.fitx(msg, 160, my + 4, 12, "#a02808", "center", w - 10, true); } },
    tap: function (id, x) {
      var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); sel = -1; return; }
      if (id === "map" && cur) { drag = Math.max(0, (drag === null ? cam : drag) + (x - 160) / Z); } else if (id === "mini" && cur) drag = Math.max(0, (x - mini[0]) / mini[1] - VW / Z / 2); else if (id === "back") drag = null; else if (id === "hint") { save.hint = !save.hint; persist(); }
      else if (id.indexOf("k:") === 0) say(NAME[id.slice(2)]); else if (id.indexOf("s:") === 0) { var i = +id.slice(2); sel = save.bag[i] ? i : -1; } else if (id === "put") put(V); else if (id === "use") use(V); else if (id.indexOf("l:") === 0) { i = 100 + +id.slice(2); sel = sel === i ? -1 : i; }
    }
  });
})();
