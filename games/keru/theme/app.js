/* ケルナグール 2画面目（決定版）
 *  ちず     … 本物の絵の全体マップ．行った所の名前と中身を自動で書きとめ，行き先の方角と距離，自分の印，うまや（馬車）の道，出る相手と体力の上がりやすさ
 *  てちょう … 目標（ヒントは 3 段）／おつかい（いまの持ち物を どこへ）／きいた話／修行の絵巻
 *  ワザ     … 26 の技．間合いと出し方（ゲームの判定の処理そのまま）と，型の絵
 *  あいて   … 戦った相手の図鑑と勝ち負け
 *  つよさ   … くらい・ちから・すばやさ・ジャンプ・レベル，育ちのグラフ，天下一武士までの残り
 *  ことば   … いつでも「いまの合言葉」を計算して出す．日時つきの控え，入力画面での自動入力
 *  戦闘中は，間合いと「いま出るワザ」，相手の強さとワザ，打撃の記録に切り替わる．ふたりで たいせん・かんせん では 2 人ぶんを出す
 * 表と絵は build.py が ROM から作る（assets/data.js の window.KERU）．guide.js は自分の言葉で書いた手引き．番地と仕組みは NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, HEAD = 20, BOT = H - DS.TAB_H, D = window.KERU, G = window.KG, st = G.st;
  var TABS = ["ちず", "てちょう", "ワザ", "あいて", "つよさ", "ことば"];
  var q = function (k, d) { var v = DS.q.get(k); return v === null || v === undefined ? d : +v; };
  var tab = q("tab", 0), zoom = q("zoom", 0), sub = q("sub", 0), page = q("page", 0), peek = false;
  var look = null, card = null, detail = DS.q.get("det") || null, note = q("note", -1), sel = DS.q.get("sel") ? +DS.q.get("sel") : null, pinPick = false;
  var S = DS.load("keru2", { v: 2, f: {}, foes: {}, opt: { mark: 1, foot: 1, line: 0 } }), F = null, fkey = -1, dirty = false, lastSave = 0;
  var msg = "", msgT = 0, battle = null, sceneWas = "", prev = null, cand = "", candN = 0, askNew = false, wait = 0;

  // ---- 小物 ----
  function T(s, x, y, c) { return DS.text(s, x, y, c || "w"); }
  function R(s, rx, y, c) { return DS.rtext(String(s), rx, y, c || "w"); }
  function C(s, cx, y, c) { return DS.ctext(String(s), cx, y, c || "w"); }
  function say(s) { msg = s; msgT = 60; }
  function bits(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
  function rect(x, y, w, h, c) { DS.rect(x, y, w, h, c); }
  function two(n) { return DS.pad(n, 2, "0"); }
  function when(t) { var d = new Date(t); return (d.getMonth() + 1) + "/" + d.getDate() + " " + two(d.getHours()) + ":" + two(d.getMinutes()); }
  function btn(id, x, y, w, label, on, c) { DS.frame(x, y, w, 20, on ? "y" : c || "w", on ? "#3a3420" : "#000"); var z = Math.min(11, (w - 8) / Math.max(1, DS.sysW(label, 11)) * 11); sys(label, x + w / 2, y + 4 + (11 - z) / 2, z, on ? "y" : c || "w", "center"); DS.hit(id, x, y, w, 20); }
  function sys(s, x, y, z, c, a) { DS.sys(s, x, y, z || 11, c || "w", a); }
  function chips(ids, x, y, w, cur) { var n = ids.length, cw = Math.floor(w / n); ids.forEach(function (s, i) { btn("sub:" + i, x + i * cw, y, cw - 2, s, i === cur, "c"); }); }
  function clear() { rect(0, HEAD, W, BOT - HEAD, "#000"); }
  function person(n, x, y, s) { var im = DS.img.people; if (im && im.width) DS.g.drawImage(im, n % 10 * 48, (n / 10 | 0) * 64, 48, 64, x, y, 48 * (s || 1), 64 * (s || 1)); }
  function poseImg(n, x, y, s, flip) {      // n は技の番号 1〜26
    var im = DS.img.poses, g = DS.g; if (!im || !im.width || n < 1) return; n--; s = s || 1;
    if (flip) { g.save(); g.translate(x + 64 * s, y); g.scale(-1, 1); g.drawImage(im, n % 9 * 64, (n / 9 | 0) * 64, 64, 64, 0, 0, 64 * s, 64 * s); g.restore(); }
    else g.drawImage(im, n % 9 * 64, (n / 9 | 0) * 64, 64, 64, x, y, 64 * s, 64 * s);
  }
  function foeImg(col, x, y, s, flip) {
    var im = DS.img.foes, g = DS.g; if (!im || !im.width) return; col = col < 17 ? col : 0; s = s || 1;
    g.save(); if (flip) { g.translate(x + 64 * s, y); g.scale(-1, 1); } else g.translate(x, y); g.drawImage(im, col % 9 * 64, (col / 9 | 0) * 64, 64, 64, 0, 0, 64 * s, 64 * s); g.restore();
  }
  function item(i) { return D.items[i] || "なし"; }
  var KANA = (function () { var m = []; "0123456789あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんゃゅょっ\0\0ェ/ \0\0\0アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフィホマミムメモヤユヨラリルレロワォンャュョッー".split("").forEach(function (c, i) { m[i] = c; }); m[0x77] = "B";
    "がぎぐげござじずぜぞだぢづでどぱぴぷぺぽばびぶべぼ".split("").forEach(function (c, i) { m[0x80 + i] = c; }); "ガギグゲゴザジズゼゾダヂヅデドパピプペポバビブベボ".split("").forEach(function (c, i) { m[0xBA + i] = c; }); return m; })();
  function name(V, p) { var s = "", n = Math.min(5, V[p + "0"] || 0); for (var i = 1; i <= n; i++) { var c = V[p + i]; if (c === 0xFF) break; s += KANA[c] || ""; } s = s.trim(); return /[ァ-ヶ]/.test(s) ? s.replace(/へ/g, "ヘ").replace(/べ/g, "ベ").replace(/ぺ/g, "ペ") : s; }

  function join(L) { return DS.lang === "ja" ? L.join("・") : L.map(DS.tr).join(", "); }
  function mname(c) { return G.MOVE[c][0].replace("（2発目）", ""); }

  // ---- 場所 ----
  var PL = [], AT = {}, PK = {};
  function addP(k, t, x, y, n) { var p = { k: k, t: t, x: x, y: y, n: n }; PL.push(p); PK[k] = p; if (!(y * 256 + x in AT)) AT[y * 256 + x] = p; return p; }
  D.town.forEach(function (p, i) { var o = addP("v" + i, i < 26 ? "v" : "V", p[0], p[1], G.TOWN[i]); if (i >= 26) AT[p[1] * 256 + p[0] + 1] = o; });
  D.house.forEach(function (p, i) { addP("h" + i, "h", p[0], p[1], G.HOUSE[i][0]); });
  [[59, 7], [86, 33], [12, 64], [73, 84]].forEach(function (p, i) { addP("t" + i, "t", p[0], p[1], G.TEMPLE[i]); });
  [[113, 40], [9, 43], [44, 70], [29, 79], [31, 110]].forEach(function (p, i) { addP("k" + i, "k", p[0], p[1], G.CAVE[i][0]); });
  [[38, 2], [92, 14], [24, 70], [104, 59], [93, 106], [52, 57], [6, 124]].forEach(function (p, i) { addP("c" + i, "c", p[0], p[1], G.CASTLE[i]); });
  addP("m", "m", 42, 42, "わがや"); AT[42 * 256 + 43] = PK.m;
  D.sign.forEach(function (p, i) { addP("g" + i, "g", p[0], p[1], "たてふだ"); });
  for (var si = 0; si < 69; si++) addP("s" + si, "s", D.spot[si][0], D.spot[si][1], G.SPOT[si] ? G.SPOT[si][0] : "ここ");
  var ICON = { v: "#f8f8f8", V: "#f8d878", h: "#fca044", t: "#f83800", k: "#bcbcbc", c: "#f878f8", m: "#58d854", g: "#a0c8ff", s: "#3cbcfc" };
  var KIND = { v: "むら", V: "まち", h: "いえ", t: "てら", k: "どうくつ", c: "しろ", m: "わがや", g: "たてふだ", s: "何かある所" };
  function been(k) { return F && F.pl[k]; }
  function pname(k) { var p = PK[k]; return !p ? "？" : been(k) || S.opt.mark === 2 ? p.n : KIND[p.t] + "？"; }
  function gist(k) {        // 訪ねたあとの覚え書き
    var t = k[0], i = +k.slice(1);
    if (t === "h") return G.HOUSE[i][1]; if (t === "k") return G.CAVE[i][1]; if (t === "t") return G.TINFO[i] + "を 教わる"; if (t === "s") return (G.SPOT[i] || ["", ""])[1];
    if (t === "c") return been(k) && F.foe[castleFoe(i)] ? "相手は " + castleFoe(i) : "殿様に 会うには 門番を"; if (t === "m") return "合言葉を 聞ける";
    if (t === "v") { var p = been(k), s = []; if (p && p.s) { if (p.s[8]) s.push(G.SHOP[i]); if (p.s[6] || p.s[11]) s.push("ケンシ " + dojo(i)); if (p.s[10]) s.push("合言葉の 長老"); if (p.s[17]) s.push("おちゃや"); } return join(s) || (i < 26 ? "店・ケンシ・長者・うまや" : "店・道場・おちゃや・合言葉の長老"); }
    return "";
  }
  function foeBy(cat, i) { for (var k = 0; k < D.foes.length; k++) if (D.foes[k][1] === cat && D.foes[k][2] === i) return D.foes[k]; }
  function dojo(i) { return foeBy("v", i)[0]; } function castleFoe(i) { return foeBy("c", i)[0]; }
  var FOE = {}; D.foes.forEach(function (f) { if (!FOE[f[0]]) FOE[f[0]] = f; });
  function foePlace(f) { return f[1] === "t" ? "t" + (f[2] / 3 | 0) : f[1] === "v" ? "v" + f[2] : f[1] === "c" ? "c" + f[2] : f[1] === "g" ? "m" : null; }

  // ---- 記録（主人公の名前ごと） ----
  function blank() { return { pl: {}, foe: {}, ev: [], log: [], grow: [], pins: [], pw: [], hint: {}, tgt: null, trail: "", born: Date.now() }; }
  var trail = new Uint8Array(16384), trailC = null;
  function anyFile() { if (F) return; if (S.last !== undefined && S.f[S.last]) openFile(S.last); else { F = blank(); fkey = -1; } }      // 修行の外で見るとき：最後に遊んだ主人公の記録
  function openFile(h) {
    fkey = h; F = S.f[h] || (S.f[h] = blank()); S.last = h; trail = new Uint8Array(16384); trailC = null;
    try { if (!F.trail && !S.old) { S.old = 1; var o = atob(localStorage.getItem("keru_trail") || ""); for (var j = 0; j < o.length && j < 16384; j++) trail[j] = o.charCodeAt(j) ? 1 : 0; } } catch (e) {}      // 前の版の足あとを引き継ぐ
    try { var b = F.trail ? atob(F.trail) : ""; for (var i = 0; i < b.length * 8 && i < 16384; i++) trail[i] = b.charCodeAt(i >> 3) >> (i & 7) & 1; } catch (e) {}
  }
  function persist(now) {
    if (!dirty && !now) return; if (F) { var s = ""; for (var i = 0; i < 16384; i += 8) { var b = 0; for (var k = 0; k < 8; k++) if (trail[i + k]) b |= 1 << k; s += String.fromCharCode(b); } F.trail = btoa(s); }
    DS.save("keru2", S); dirty = false;
  }
  setInterval(function () { persist(); }, 5000);
  function event(kind, text, at, face) { F.ev.push({ t: Date.now(), k: kind, s: text, at: at || "", f: face === undefined ? -1 : face }); if (F.ev.length > 200) F.ev.shift(); dirty = true; }
  function visit(k) { var p = F.pl[k]; if (!p) { p = F.pl[k] = { n: 0, t: Date.now(), m: [] }; if (k[0] !== "g") say(PK[k].n + "を 書きとめた"); } dirty = true; return p; }

  // ---- いまの場面 ----
  function inQuest(V) { return (V.mode === 2 || V.mode === 3) && V.hp_max >= 10 && V.hp_max <= 999 && !V.demo; }
  function sceneOf(V) {
    if (V.r21 === 6 && V.r25 === 0x3F) return "battle";
    if (V.r21 === 8 && V.curx >= 0x18 && V.curx <= 0xD8 && (V.curx & 15) === 8 && V.curx !== 0x54 && entryOk(V)) return "entry";
    if (!inQuest(V)) return "menu";
    if (V.r21 === 2 && V.r24 === 9) return "field";
    if (V.r21 === 0x0C) return "town";
    if (V.r21 >= 0x0E && V.r21 <= 0x1E) return "talk";
    return "menu";
  }
  function entryOk(V) { if (V.pwok) return false; for (var i = 0; i < 12; i++) if (V["pw" + i] === undefined || V["pw" + i] > 0x40) return false; return true; }
  // 話している場所（番号は座標から．野外で しらべた時は その地点か，向いている立て札）
  function hereKey(V) {
    var k = V.bank, p = AT[V.pos_y * 256 + V.pos_x];
    if (V.scene === 0x0D && sceneOf(V) === "talk") return V.d9 >= 2 && V.d9 < 16 ? "c" + (V.d9 / 2 - 1) : null;
    if (sceneOf(V) === "field") {
      if (k === 7) { for (var i = 0; i < 69; i++) if (D.spot[i][0] === V.pos_x && D.spot[i][1] === V.pos_y) return "s" + i; return null; }
      if (k === 1) { var d = { 0: [0, -1], 8: [1, 0], 16: [0, 1], 24: [-1, 0] }[V.face] || [0, 0], s = AT[(V.pos_y + d[1]) * 256 + V.pos_x + d[0]]; return s && s.t === "g" ? s.k : null; }
      return null;
    }
    return p ? p.k : null;
  }

  // ---- 合言葉（ゲームの $A43E〜$A3FC の計算と同じ） ----
  function password(V) {
    var z = [0, 0, 0, 0, 0, 0, 0, 0, 0], h = V.kinto ? 0 : V.hp_max, x = D.pwx, i;
    z[0] = V.hero & 63 | (V.last & 3) << 6; z[1] = V.towns & 127 | (V.last & 4) << 5; z[2] = V.w3f; z[3] = V.w3d ^ 255; z[4] = h & 255; z[5] = (h >> 8 & 3) << 6 | V.w3e; z[6] = V.s39 ^ 255; z[7] = (V.jump & 1) << 7 | V.item; z[8] = (V.jump >> 1 & 1) << 7;
    var sum = 0; for (i = 0; i < 8; i++) sum += z[i]; z[8] |= ~sum & 127;
    x.forEach(function (op) {
      var j, m, t;
      if (op < 9) z[op] = z[op] >> 1 | (z[op] & 1) << 7;
      else if (op < 18) { j = op - 9; z[j] = (z[j] << 1 | z[j] >> 7) & 255; }
      else if (op < 26) { m = 1 << op - 18; t = z.map(function (v) { return v & m; }); for (j = 0; j < 9; j++) z[j] = z[j] & ~m & 255 | t[(j + 1) % 9]; }
      else if (op < 34) { m = 1 << op - 26; t = z.map(function (v) { return v & m; }); for (j = 0; j < 9; j++) z[j] = z[j] & ~m & 255 | t[(j + 8) % 9]; }
    });
    var n = []; for (i = 0; i < 9; i += 3) n.push(z[i] & 63, (z[i + 1] << 2 & 60) | z[i] >> 6, z[i + 1] >> 4 | (z[i + 2] << 4 & 48), z[i + 2] >> 2 & 63);
    return n;
  }
  function pwText(n) { return n.map(function (i) { return i < 64 ? D.pwc[i] : "_"; }).join(""); }
  function pwIdx(s) { return Array.from(s).map(function (c) { return D.pwc.indexOf(c); }); }
  function pwSpace(s) { return s.slice(0, 4) + " " + s.slice(4, 8) + " " + s.slice(8); }
  // 入力画面の，字の並びの控え（$02B0〜＝番号，$0223〜＝字，$0233〜＝濁点）に書く．START を押すまでゲームは読まない
  function fillPw(n) {
    var w = []; n.forEach(function (i, k) { var c = i < 64 ? D.pwt[i] : 0x40, d = 0x40; if (c >= 0x80) { d = c >= 0x8F && c <= 0x93 ? 0x3D : 0x3C; c -= d === 0x3D ? 0x6C : 0x71; } w.push([0x223 + k, c], [0x233 + k, d], [0x2B0 + k, i]); });
    DS.writes(w); DS.buzz(30); say("入れました．ゲームで START を おす");
  }
  // 記録：同じ合言葉は重ねない．kind 1＝ゲームの中で聞いた，0＝自動
  function keepPw(V, kind) {
    var s = pwText(password(V)), l = F.pw[0], e = { s: s, t: Date.now(), k: kind, hp: V.hp_max, lv: level(V), i: V.item };
    for (var i = 0; i < F.pw.length; i++) if (F.pw[i].s === s) { if (kind) { F.pw[i].k = 1; dirty = true; } return; }
    if (l && !l.k && !kind && Date.now() - l.t < 90000) F.pw[0] = e; else F.pw.unshift(e);
    if (F.pw.length > 40) F.pw.length = 40; dirty = true;
  }

  // ---- 強さ ----
  function level(V, p) {      // ゲームの計算（$CDF4）
    var f = V.w3f, s = V.s39, q2 = D.sq, a = V.hp_max + 1 >> 3, i;
    a = a & 255; for (i = 0; i < 4; i++) a += q2[f >> i * 2 & 3] * 2;
    a += (f & 3) * 4 + q2[s >> 5] * 4 + q2[V.jump * 2] + q2[(s & 3) * 2] * 2 + (s & 28) * 2;
    for (i = 0; i < 8; i++) if (V.w3d >> i & 1) a += D.wl[i]; for (i = 0; i < 6; i++) if (V.w3e >> i & 1) a += D.wl[8 + i];
    return a;
  }
  function mine(V) { return { d: V.w3d, e: V.w3e, f: V.w3f, s: V.s39, j: V.jump, hp: V.hp_max }; }
  function foeSt(V) { return { d: V.f3d, e: V.f3e, f: V.f3f, s: V.f39, j: V.fjump, hp: V.foe_hp_max }; }
  function rowSt(r) { return { d: r[5], e: r[6], f: r[4], s: r[7], j: r[8], hp: r[3] }; }
  function wazaN(o) { return bits(o.d) + bits(o.e); }
  // いま出る技：ゲームの処理（バンク C の $A6C4〜$AA18）と同じ順で調べる．d＝相手までの横の距離（背中がわは負）
  function pick(o, how, d) {
    var c = o.f >> 6, w = o.f >> 4 & 3, u = o.f >> 2 & 3, a = o.f & 3, D8 = function (m) { return o.d & m; }, E8 = function (m) { return o.e & m; }, t, i, v;
    if (how === 2 && w) {
      v = d + 8 & 255; t = D.range.down; for (i = 0; i < 4 && v < t[i]; i++); if (i === 0 && d < 0) i = 5;
      if (i === 0) return D8(4) ? 13 : w === 3 ? 14 : w === 2 ? 15 : 0; if (i === 1) return w === 3 ? 14 : w >= 2 ? 15 : 0; if (i === 2) return w >= 2 ? 15 : 0; if (i === 3) return E8(4) ? 16 : w >= 2 ? 15 : 0; if (i === 5) return E8(32) ? 17 : 0; return 0;
    }
    if (how === 1) {
      v = d + 4 & 255; t = D.range.up; for (i = 0; i < 4 && v < t[i]; i++); if (i === 0 && d < 0) i = 5;
      if (i === 0) return !u ? 1 : u >= 2 ? 18 : 19; if (i === 1) return u ? 19 : 1; if (i === 2) return !u ? 1 : u === 3 ? 20 : 19;
      if (i === 5 && D8(2)) return 12; if (i === 4 || i === 5) { if (D8(32)) return 8; if (D8(16)) return i === 4 ? 20 : 21; } else { if (D8(16)) return 21; if (D8(32)) return 8; }
      return !u ? 1 : u === 3 && i !== 5 ? 20 : 19;
    }
    if (how === 3) {          // 真上に跳んだとき
      if (!a) return 0; if (d < 0) return 0; if (d >= 12 && D8(1)) return 23; if (d >= 8 && a === 3) return 24; return a >= 2 ? 25 : 0;
    }
    if (how === 4) { if (!a) return 0; if (E8(16)) return 26; if (d >= 12 && D8(1)) return 23; return a === 3 ? 24 : a >= 2 ? 25 : 0; }
    v = d + 28 & 255; t = D.range.mid; for (i = 0; i < 9 && v < t[i]; i++); if (i === 0 && d < 0) i = 10;
    var b = c === 3 ? 7 : 1;
    switch (i) {
      case 0: return D8(128) ? 2 : E8(8) ? 3 : c ? 4 : 1; case 1: return E8(8) ? 3 : D8(128) ? 2 : c ? 4 : 1; case 2: return c ? 4 : 1; case 3: return D8(64) ? 5 : 1; case 4: return c >= 2 ? 6 : 1; case 5: return b;
      case 6: return D8(32) ? 8 : b; case 7: return E8(1) ? 9 : D8(8) ? 11 : E8(2) ? 10 : b; case 8: return D8(8) ? 11 : E8(1) ? 9 : E8(2) ? 10 : b;
      case 9: return E8(2) ? 10 : D8(2) ? 12 : D8(8) ? 11 : E8(1) ? 9 : b; default: return D8(2) ? 12 : E8(2) ? 10 : D8(8) ? 11 : E8(1) ? 9 : b;
    }
  }
  // とどくか：当たりの点（$AB42）と 相手の体の 4 か所（$ABD6〜）．返り値は当たる所の割り増し（0＝とどかない）
  function reach(code, ax, ay, af, bx, by, bf, fr) {
    if (!code || code > 26 || fr >= 94) return 0; var hx = af ? ax - D.hitx[code] : ax + D.hitx[code], hy = ay + D.hity[code];
    for (var i = 0; i < 4; i++) { var px = bf ? bx - D.body[i * 2][fr] : bx + D.body[i * 2][fr], py = by + D.body[i * 2 + 1][fr]; if (Math.abs(hx - px) <= 4 && Math.abs(hy - py) <= 5) return D.bonus[i]; }
    return 0;
  }
  function power(code, o, bonus) { return D.pow[code] * ((o.s >> 5) + (bonus || 2)); }
  function moves(o) {      // その強さで出せる技の番号すべて
    var m = {}, h, d; for (h = 0; h < 5; h++) for (d = -36; d < 80; d++) { var c = pick(o, h, d); if (c) m[c] = 1; } if (m[23]) m[22] = 1; return Object.keys(m).map(Number).sort(function (a, b) { return a - b; });
  }

  // ---- 値が届くたび ----
  function update(V, first) {
    if (V.mode === undefined || V.hero === undefined) return;
    var sc = sceneOf(V); if (first) { prev = null; battle = null; cand = ""; }
    if (sc === "entry" && sceneWas !== "entry") { tab = 5; sub = 0; peek = false; }
    if (inQuest(V) && (sc === "field" || sc === "talk" || sc === "town")) {
      if (fkey !== V.hero || !S.f[fkey]) { openFile(V.hero); prev = null; }
      quest(V, sc);
    }
    fight(V, sc); sceneWas = sc;
  }
  function quest(V, sc) {
    var here = AT[V.pos_y * 256 + V.pos_x], i;
    if (sc === "field" && V.pos_x < 128 && V.pos_y < 128) { i = V.pos_y * 128 + V.pos_x; if (!trail[i]) { trail[i] = 1; dirty = true; if (trailC) { var g = trailC.getContext("2d"); g.fillStyle = "#f8d878"; g.fillRect(V.pos_x, V.pos_y, 1, 1); } } }
    if ((sc === "talk" || sc === "town") && here && here.t !== "g" && here.t !== "s" && V.scene !== 0x0D) {
      var p = F.pl[here.k] || visit(here.k); if (here.t === "v" || here.t === "V") { p.s = p.s || {}; if (sc === "talk" && G.SCENE[V.scene] && !p.s[V.scene]) { p.s[V.scene] = 1; dirty = true; } }
    }
    // せりふ：表示し終わると $04-$05 に最後の行の番地が残る．2 回つづけて同じなら書きとめる
    var mk = V.bank + ":" + ("000" + V.ptr.toString(16)).slice(-4);
    if (mk === cand) candN++; else { cand = mk; candN = 1; }
    if (candN === 2 && D.msg[mk] && (sc === "talk" || sc === "field")) hear(V, mk);
    if (!prev || prev.hero !== V.hero) { prev = snap(V); if (!F.grow.length) grow(V); keepPw(V, 0); newTrip(V); return; }
    diff(V, here); prev = snap(V);
    if (F.tgt) { var tp = PK[F.tgt]; if (tp && Math.abs(tp.x - V.pos_x) + Math.abs(tp.y - V.pos_y) <= 1) { say(pname(F.tgt) + "に ついた"); F.tgt = null; dirty = true; DS.buzz(60); } }
  }
  function snap(V) { var o = {}; ["hero", "hp_max", "w3d", "w3e", "w3f", "s39", "jump", "item", "towns", "kinto", "ticket", "last", "pos_x", "pos_y"].forEach(function (k) { o[k] = V[k]; }); return o; }
  function newTrip(V) { askNew = V.hp_max === 10 && !V.w3f && !V.w3d && !V.w3e && !V.s39 && F.grow.length > 0 && (F.grow[F.grow.length - 1].hp > 12 || F.ev.length > 0); }
  function hear(V, mk) {
    var k = hereKey(V); if (V.bank === 4 && V.scene === 10 && mk === cand) keepPw(V, 1); if (V.scene === 3 && V.bank === 4) keepPw(V, 1);
    if (!k) return; var p = visit(k); p.n++; var id = V.scene + "|" + mk; if (sceneOf(V) === "field") id = "0|" + mk;
    if (p.m.indexOf(id) < 0) { p.m.push(id); p.u = Date.now(); if (p.m.length > 24) p.m.shift(); dirty = true; }
  }
  function grow(V) {
    var g = { t: Date.now(), hp: V.hp_max, lv: level(V), w: wazaN(mine(V)) + basic(V.w3f) }, l = F.grow[F.grow.length - 1];
    if (l && l.hp === g.hp && l.lv === g.lv && l.w === g.w) return; F.grow.push(g); if (F.grow.length > 300) { var o = F.grow; F.grow = o.filter(function (_, i) { return i % 2 === 0 || i > 200; }); } dirty = true;
  }
  function basic(f) { return (f & 3) + (f >> 2 & 3) + (f >> 4 & 3) + (f >> 6); }
  function diff(V, here) {
    var a = prev, k = here ? here.k : "", i, n = false;
    if (a.item !== V.item) { var sk = k || hereKey(V) || ""; F.log.push({ t: Date.now(), a: a.item, b: V.item, at: sk }); if (F.log.length > 60) F.log.shift(); say(V.item ? item(V.item) + "を 手に入れた" : item(a.item) + "を 渡した"); n = true; }
    if (a.w3d !== V.w3d || a.w3e !== V.w3e) G.WAZA.forEach(function (w, j) { if (w[1] & V.w3d & ~a.w3d || w[2] & V.w3e & ~a.w3e) { var qs = quest_("w" + j); event("w", w[0] + "を おぼえた", qs.at, qs.face); say(w[0] + "を おぼえた！"); DS.buzz(120); n = true; } });
    if (a.w3f !== V.w3f) for (i = 0; i < 4; i++) { var x = st.tmp(a, i), y = st.tmp(V, i); if (y > x) { var c = [[4, 6, 7], [0, 15, 14], [19, 18, 20], [0, 25, 24]][i][y - 1]; event("t", c ? G.MOVE[c][1] + "を おぼえた" : i === 1 ? "しゃがめるように なった" : "ジャンプできるように なった", "t" + i, 4); say(c ? G.MOVE[c][1] + "を おぼえた！" : "うごきが ふえた！"); DS.buzz(120); n = true; } }
    if (st.rank(V) > st.rank(a)) { event("c", "くらいが「" + G.RANK[st.rank(V)] + "」に なった", "c" + (st.rank(V) - 1), 18); say("くらい " + G.RANK[st.rank(V)]); DS.buzz(200); n = true; }
    if (st.pow(V) > st.pow(a)) { event("p", "タオのミで ちからが " + st.pow(V) + "に なった", k, 2); say("ちから " + st.pow(V)); n = true; }
    if (st.spd(V) > st.spd(a)) { event("s", "すばやさが " + st.spd(V) + "に なった", k, 7); say("すばやさ " + st.spd(V)); n = true; }
    if (V.jump > a.jump) { event("j", "ジャンプりょくが " + V.jump + "に なった", k, 10); say("ジャンプりょく " + V.jump); n = true; }
    if (V.kinto && !a.kinto) { event("k", "キントウンを もらった", k, 22); say("キントウン！"); n = true; }
    if (V.ticket && !a.ticket) { event("m", "うまやの フリーチケットを もらった", k, 17); n = true; }
    for (i = 0; i < 7; i++) if (V.towns & ~a.towns & 1 << i) { event("v", G.TOWN[26 + i] + "の まちに ついた", "v" + (26 + i), 8); n = true; }
    if ((a.hp_max / 100 | 0) < (V.hp_max / 100 | 0)) { event("h", "たいりょくが " + (V.hp_max / 100 | 0) * 100 + "を こえた", "", 0); n = true; }
    if (n || a.hp_max !== V.hp_max || a.last !== V.last) { grow(V); keepPw(V, 0); dirty = true; }
  }
  function quest_(id) { for (var i = 0; i < G.QUEST.length; i++) if (G.QUEST[i].id === id) return G.QUEST[i]; }

  // ---- 戦闘の記録 ----
  function rec(nm) { var o = F && inQuestNow ? F.foe : S.foes; return o[nm] || (o[nm] = { w: 0, l: 0, g: 0, r: 0, gm: 0, rm: 0, c: 0, st: null, t: 0 }); }
  var inQuestNow = false;
  function fight(V, sc) {
    if (sc === "battle") {
      if (!battle || (battle.over && !V.res)) {
        if (V.res || !V.foe_hp_max || !V.foe_hp) return; inQuestNow = V.mode === 2 || V.mode === 3;
        battle = { a: name(V, "n"), b: name(V, "e") || "あいて", ah: V.hp, bh: V.foe_hp, g: 0, r: 0, gn: 0, rn: 0, gm: 0, rm: 0, by: {}, t: Date.now(), hist: [[V.hp, V.foe_hp]], over: false, act: 0, last: "" }; peek = false;
      }
      var B = battle; if (B.over) return; B.b = name(V, "e") || B.b;
      if (V.aact && V.aact < 27) B.act = V.aact === 1 && V.ajmp ? 0 : V.aact; if (V.bact && V.bact < 27) B.bct = V.bact;
      if (V.foe_hp < B.bh) { var d = B.bh - V.foe_hp; B.g += d; B.gn++; B.gm = Math.max(B.gm, d); B.last = "あたえた " + d; if (B.act) { var m = B.by[B.act] || (B.by[B.act] = [0, 0]); m[0]++; m[1] += d; } B.hist.push([V.hp, V.foe_hp]); }
      if (V.hp < B.ah) { var e = B.ah - V.hp; B.r += e; B.rn++; B.rm = Math.max(B.rm, e); B.last = "うけた " + e; B.hist.push([V.hp, V.foe_hp]); }
      B.ah = V.hp; B.bh = V.foe_hp;
      if (V.res && !B.over) {
        B.over = true; B.win = V.res < 128; B.end = Date.now();
        if (V.mode === 4 || V.demo) return; var r = rec(B.b); if (B.win) r.w++; else r.l++;
        r.g += B.g; r.r += B.r; r.gm = Math.max(r.gm, B.gm); r.rm = Math.max(r.rm, B.rm); r.t = Date.now(); r.c = V.colb; r.st = foeSt(V); var sec = Math.round((B.end - B.t) / 1000); if (B.win && (!r.q || sec < r.q)) r.q = sec;
        if (F && inQuestNow && B.win && FOE[B.b] && r.w === 1 && "vtc".indexOf(FOE[B.b][1]) >= 0) event("f", B.b + "に はじめて 勝った", foePlace(FOE[B.b]), 0);
        dirty = true;
      }
    } else if (battle && (battle.over || sc !== "menu")) { if (++wait > 3) { battle = null; wait = 0; peek = false; persist(); } } else wait = 0;
  }

  // ---- 上の帯 ----
  function header(V) {
    rect(0, 0, W, HEAD, "#000"); rect(0, HEAD - 1, W, 1, "#fff");
    if (msgT > 0) { msgT--; rect(0, 0, W, HEAD - 1, "#30280c"); var z = Math.min(12, 300 / Math.max(1, DS.sysW(msg, 12)) * 12); sys(msg, W / 2, 4, z, "y", "center"); return; }
    if (!inQuest(V)) { T("ケルナグール", 6, 9, "y"); R(["ふたりで たいせん", "ひとりで れんしゅう", "", "", "しあいを かんせん"][V.mode] || "", 314, 9, "c"); return; }
    T(name(V, "n"), 4, 9, "y"); T("HP", 50, 9, "c"); R(V.hp_max, 94, 9); T("もちもの", 104, 9, "c"); var nm = item(V.item); if (DS.textW(nm) > 176) sys(nm, 142, 5, 11, "w"); else T(nm, 142, 9, V.item ? "w" : "g");
  }

  // ---- ちず ----
  var mapC = null;
  function dirText(dx, dy) { var s = ""; if (DS.lang !== "ja") return ((dy ? (dy < 0 ? "N" : "S") + Math.abs(dy) : "") + (dx ? (dy ? " " : "") + (dx < 0 ? "W" : "E") + Math.abs(dx) : "")) || "Here"; if (dy) s += (dy < 0 ? "きた" : "みなみ") + Math.abs(dy); if (dx) s += (s ? " " : "") + (dx < 0 ? "にし" : "ひがし") + Math.abs(dx); return s || "ここ"; }
  function arrow(cx, cy, dx, dy, r, c) { var a = Math.atan2(dy, dx), g = DS.g; g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = "#000"; g.beginPath(); g.moveTo(r + 2, 0); g.lineTo(-r, -r); g.lineTo(-r, r); g.fill(); g.fillStyle = DS.COLORS[c] || c; g.beginPath(); g.moveTo(r, 0); g.lineTo(-r + 2, -r + 2); g.lineTo(-r + 2, r - 2); g.fill(); g.restore(); }
  function trailCanvas() { if (trailC) return trailC; trailC = document.createElement("canvas"); trailC.width = trailC.height = 128; var g = trailC.getContext("2d"); g.fillStyle = "#f8d878"; for (var i = 0; i < 16384; i++) if (trail[i]) g.fillRect(i & 127, i >> 7, 1, 1); return trailC; }
  function mark(p, x, y, big) {       // 場所の印
    var g = DS.g, b = been(p.k), c = ICON[p.t], r = big ? 4 : p.t === "g" || p.t === "s" ? 1.5 : 2.5; x = Math.round(x); y = Math.round(y);
    g.fillStyle = "#000"; g.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2); g.fillStyle = b ? c : "#5c5c5c"; g.fillRect(x - r, y - r, r * 2, r * 2); if (b && !big) return; if (b) { g.fillStyle = "#000"; g.fillRect(x - 1, y - 1, 2, 2); }
  }
  function shown(p) { if (been(p.k) || F && F.tgt === p.k) return true; if (S.opt.mark === 0) return false; if (S.opt.mark === 1) return p.t !== "s" && p.t !== "g"; return p.t !== "s" || (G.SPOT[+p.k.slice(1)] || ["", ""])[1] !== ""; }
  function label(s, cx, y, c, used) {
    var w = Math.ceil(DS.sysW(s, 9)) + 4, x = Math.max(0, Math.min(W - w, Math.round(cx - w / 2)));
    if (used) { for (var i = 0; i < used.length; i++) { var u = used[i]; if (x < u[0] + u[2] && x + w > u[0] && y < u[1] + 12 && y + 12 > u[1]) return; } used.push([x, y, w]); }
    DS.g.fillStyle = "rgba(0,0,0,.75)"; DS.g.fillRect(x, y, w, 12); sys(s, x + 2, y + 1, 9, c || "w");
  }
  var last = { x: 42, y: 42 };
  function drawMap(V) {
    var g = DS.g, im = DS.img.map, sm = DS.img.map_s, blink = DS.tick >> 3 & 1, y0 = HEAD, vh = BOT - HEAD, used = [];
    if (inQuest(V) && V.pos_x < 128 && V.pos_y < 256) last = { x: V.pos_x, y: V.pos_y }; var px = last.x, py = last.y; clear(); anyFile();
    if (zoom === 2) {
      var k = vh / 128; g.imageSmoothingEnabled = true; if (sm && sm.width) g.drawImage(sm, 0, y0, vh, vh); g.imageSmoothingEnabled = false;
      if (S.opt.foot) { g.globalAlpha = .8; g.drawImage(trailCanvas(), 0, y0, vh, vh); g.globalAlpha = 1; }
      if (S.opt.line) coach(V, function (x, y) { return [(x + .5) * k, y0 + (y + .5) * k]; });
      PL.forEach(function (p) { if (shown(p) && p.y < 128) mark(p, (p.x + .5) * k, y0 + (p.y + .5) * k); });
      F.pins.forEach(function (p) { pin(p, (p.x + .5) * k, y0 + (p.y + .5) * k); });
      if (F.tgt && blink) { var t = PK[F.tgt]; g.strokeStyle = "#fff"; g.lineWidth = 1; g.strokeRect((t.x + .5) * k - 5.5, y0 + (t.y + .5) * k - 5.5, 11, 11); }
      you((px + .5) * k, y0 + (py + .5) * k, blink); DS.hit("map", 0, y0, vh, vh); side(V, vh + 2); if (card) cardBox(V);
    } else {
      var s = zoom ? 8 : 16, vw = W / s, vr = vh / s, cx = look ? look.x : px, cy = look ? look.y : py, sx = Math.max(0, Math.min(128 - vw, cx + .5 - vw / 2)), sy = Math.max(0, Math.min(128 - vr, cy + .5 - vr / 2)); sx = Math.round(sx * s) / s; sy = Math.round(sy * s) / s;
      g.imageSmoothingEnabled = !!zoom; if (im && im.width) g.drawImage(im, sx * 16, sy * 16, vw * 16, vr * 16, 0, y0, W, vh); g.imageSmoothingEnabled = false;
      if (S.opt.foot) { var fx = Math.floor(sx), fy = Math.floor(sy); g.fillStyle = "rgba(248,216,120,.85)"; for (var ty = fy; ty <= sy + vr && ty < 128; ty++) for (var tx = fx; tx <= sx + vw && tx < 128; tx++) if (trail[ty * 128 + tx]) g.fillRect((tx + .5 - sx) * s - 1, y0 + (ty + .5 - sy) * s - 1, zoom ? 2 : 3, zoom ? 2 : 3); }
      g.save(); g.beginPath(); g.rect(0, y0, W, vh); g.clip(); var pos = function (x, y) { return [(x + .5 - sx) * s, y0 + (y + .5 - sy) * s]; };
      if (S.opt.line) coach(V, pos);
      PL.forEach(function (p) {
        if (!shown(p)) return; var c = pos(p.x, p.y); if (c[0] < -8 || c[1] < y0 - 8 || c[0] > W + 8 || c[1] > BOT + 8) return; var b = been(p.k);
        if (zoom || p.t === "s") mark(p, c[0], c[1], p.t === "s" ? 0 : 0);
        if (b && p.t !== "g" || S.opt.mark === 2 && p.t !== "g") label(p.n, c[0], c[1] + (zoom ? 4 : 9), b ? "w" : "#b0b0b0", used); else if (!b && p.t !== "g") label("？", c[0], c[1] + (zoom ? 3 : 8), "#b0b0b0", used);
      });
      F.pins.forEach(function (p) { var c = pos(p.x, p.y); pin(p, c[0], c[1]); });
      if (F.tgt) { var tp = PK[F.tgt], tc = pos(tp.x, tp.y); if (blink) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(tc[0] - s / 2 - 2, tc[1] - s / 2 - 2, s + 4, s + 4); } }
      if (card && !PK[card]) { var pc = card.split(","), cc = pos(+pc[0], +pc[1]); g.strokeStyle = "#3cbcfc"; g.lineWidth = 1; g.strokeRect(cc[0] - s / 2 - .5, cc[1] - s / 2 - .5, s + 1, s + 1); }
      var m = pos(px, py); g.strokeStyle = blink ? "#fff" : DS.COLORS.r; g.lineWidth = 2; g.strokeRect(m[0] - s / 2 - 1, m[1] - s / 2 - 1, s + 2, s + 2); g.restore();
      drawMap.v = { sx: sx, sy: sy, s: s }; DS.hit("map", 0, y0, W, vh);
      // 画面の端の矢印：見る場所を動かす
      [["pan:-1,0", 0, 98, 14, 40, -1, 0], ["pan:1,0", W - 14, 98, 14, 40, 1, 0], ["pan:0,-1", 140, y0, 40, 14, 0, -1]].concat(card ? [] : [["pan:0,1", 140, BOT - 30, 40, 13, 0, 1]]).forEach(function (a) { g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(a[1], a[2], a[3], a[4]); arrow(a[1] + a[3] / 2, a[2] + a[4] / 2, a[5], a[6], 4, "w"); DS.hit(a[0], a[1], a[2], a[3], a[4]); });
      if (F.tgt && !card) { var z = PK[F.tgt], dx = z.x - px, dy = z.y - py; g.fillStyle = "rgba(0,0,0,.8)"; g.fillRect(0, y0, 134, 27); arrow(13, y0 + 14, dx, dy, 8, "y"); sys(pname(F.tgt), 27, y0 + 2, 10, "y"); sys(dirText(dx, dy), 27, y0 + 14, 10, "w"); DS.hit("p:" + F.tgt, 0, y0, 118, 27); sys("×", 121, y0 + 6, 13, "g"); DS.hit("untgt", 116, y0, 20, 27); }
      btn("zoom", W - 58, y0 + 2, 56, zoom ? "ひろく" : "ちかく", false, "c"); if (look) btn("me", W - 58, y0 + 24, 56, "ここへ", false, "y");
      if (card) cardBox(V); else land(V, px, py);
    }
    if (askNew) newBox();
  }
  function you(x, y, b) { x = Math.round(x); y = Math.round(y); rect(x - 4, y - 4, 8, 8, "#000"); rect(x - 3, y - 3, 6, 6, b ? "#fff" : "#f83800"); rect(x - 1, y - 1, 2, 2, b ? "#f83800" : "#fff"); }
  var PINS = ["#f83800", "#58d854", "#3cbcfc", "#f8d878"], PINN = ["！ きけん", "◎ また来る", "？ しらべる", "★ だいじ"];
  function pin(p, x, y) { var g = DS.g; x = Math.round(x); y = Math.round(y); g.fillStyle = "#000"; g.fillRect(x - 1, y - 11, 9, 7); g.fillRect(x - 2, y - 11, 3, 12); g.fillStyle = "#fff"; g.fillRect(x - 1, y - 10, 1, 10); g.fillStyle = PINS[p.c]; g.fillRect(x, y - 10, 7, 5); }
  // うまや（馬車）の道：どこの村・町のうまやからでも，行ったことのある町と わがやへ 行ける．$75 のビット
  function coach(V, pos) {
    var g = DS.g, L = [PK.m]; for (var i = 0; i < 7; i++) if (V.towns >> i & 1) L.push(PK["v" + (26 + i)]);
    g.strokeStyle = "#fff"; g.lineWidth = 1; g.setLineDash([3, 3]); L.forEach(function (p) { var o = pos(last.x, last.y), r = pos(p.x, p.y); g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(r[0], r[1]); g.stroke(); }); g.setLineDash([]);
    L.forEach(function (p) { var c = pos(p.x, p.y); g.fillStyle = "#f8d878"; g.beginPath(); g.arc(c[0], c[1], 5, 0, 7); g.fill(); });
  }
  function terr(x, y) { return y < 128 && x < 128 ? parseInt(D.terr[y * 128 + x], 16) : 3; }
  function landInfo(x, y) { var t = terr(x, y), L = G.LAND[t] || (t >= 4 && t <= 8 ? [-1, "やま"] : [-1, ""]), i = L[0]; if (t === 0 && D.obj[x + "," + y]) return { n: "入口", i: -1 }; if (x >= 41 && x < 45 && y >= 39 && y < 46) i = -1; return { n: L[1], i: i }; }
  function land(V, x, y) {
    var g = DS.g, L = landInfo(x, y); g.fillStyle = "rgba(0,0,0,.82)"; g.fillRect(0, BOT - 17, W, 17); sys(L.n, 6, BOT - 14, 11, "w");
    if (L.i < 0) { sys("相手は 出ない", 96, BOT - 14, 11, "g"); return; }
    var up = 256 - D.enc[1][L.i], c = up > 200 ? "n" : up > 90 ? "y" : "g"; sys(foeBy("f", L.i)[0].replace(/ /g, "") + "  " + (D.enc[0][L.i] + 1) + "歩に 1回", 84, BOT - 14, 11, "w");
    sys(V.hp_max >= 999 ? "体力は いっぱい" : "勝つと体力 " + (up > 200 ? "◎" : up > 90 ? "○" : "×"), 314, BOT - 14, 11, V.hp_max >= 999 ? "g" : c, "right");
  }
  function side(V, x) {
    var w = W - x, n = 0, m = 0, sn = 0; PL.forEach(function (p) { if (p.t === "g") return; if (p.t === "s") { if (been(p.k)) sn++; return; } m++; if (been(p.k)) n++; });
    btn("zoom", x, HEAD + 2, w - 2, "ぜんたい", false, "c");
    T("いった所", x + 4, 54, "y"); R(n + "/" + m, W - 4, 54); T("ヒミツの地点", x + 4, 72, "y"); R(sn, W - 4, 72);
    var f = 0; for (var i = 0; i < 16384; i++) f += trail[i]; T("あしあと", x + 4, 90, "y"); R(f, W - 4, 90);
    btn("mark", x, 104, w - 2, ["まだの所 かくす", "まだの所 ？", "まだの所 みせる"][S.opt.mark], S.opt.mark > 0); btn("foot", x, 126, w - 2, "あしあと " + (S.opt.foot ? "あり" : "なし"), !!S.opt.foot); btn("line", x, 148, w - 2, "うまやの道 " + (S.opt.line ? "あり" : "なし"), !!S.opt.line);
    sys("ふれた所を 拡大．", x + 4, 172, 10, "g"); sys("印は 近くにふれると 名前", x + 4, 184, 10, "g");
    if (F.tgt) { var t = PK[F.tgt]; sys("めざす " + pname(F.tgt), x + 4, 197, 10, "y"); }
  }
  function cardBox(V) {
    var y = BOT - 62, p = PK[card]; DS.frame(0, y, W, 62, "w"); var x, yy;
    if (p) {
      x = p.x; yy = p.y; var b = been(p.k); rect(8, y + 9, 7, 7, b ? ICON[p.t] : "#5c5c5c"); sys(pname(p.k), 20, y + 6, 13, b ? "y" : "w"); sys(b ? gist(p.k) : KIND[p.t] + "．まだ 行っていない", 8, y + 24, 11, b ? "w" : "g");
      btn("goal:" + p.k, 150, y + 38, 54, F.tgt === p.k ? "やめる" : "めざす", F.tgt === p.k); if (b && b.m.length) btn("read:" + p.k, 206, y + 38, 54, "くわしく", false, "c");
    } else { var c = card.split(","); x = +c[0]; yy = +c[1]; var L = landInfo(x, yy); sys("しるしを おく（ふれて えらぶ）", 8, y + 6, 12, "y"); PINN.forEach(function (n, i) { rect(8 + i * 78, y + 24, 74, 13, "#202020"); rect(10 + i * 78, y + 27, 6, 6, PINS[i]); sys(n, 19 + i * 78, y + 25, 10); DS.hit("pin:" + i, 8 + i * 78, y + 20, 76, 20); }); if (pinAt(x, yy) >= 0) btn("pin:-1", 206, y + 38, 54, "けす", false, "r"); }
    sys(dirText(x - last.x, yy - last.y), 8, y + 43, 11, "c"); btn("close", 262, y + 38, 54, "とじる");
  }
  function pinAt(x, y) { for (var i = 0; i < F.pins.length; i++) if (F.pins[i].x === x && F.pins[i].y === y) return i; return -1; }
  function newBox() { DS.frame(30, 70, 260, 76, "y"); sys("あたらしい 旅の はじまりですね", W / 2, 80, 13, "y", "center"); sys("前の旅の 記録（地図・手帳・図鑑）を どうしますか", W / 2, 98, 10, "w", "center"); btn("new:1", 44, 118, 110, "はじめから つける"); btn("new:0", 166, 118, 110, "つづけて つける"); }

  // ---- てちょう ----
  var SUB = [["もくひょう", "おつかい", "きいた話", "えまき"], ["いま", "そだち", "みちのり"]];
  var CATS = ["てら", "ワザ", "しろ", "ちから", "からだ"];
  function ready(x, V) { return x.need.every(function (n) { return n[0](V); }); }
  function qlist(V) {
    var L = G.QUEST.slice(), sc = function (x) { return x.done(V) ? 2 : ready(x, V) ? 0 : 1; }; L.forEach(function (x, i) { x._i = i; }); return L.sort(function (a, b) { return sc(a) - sc(b) || a._i - b._i; });
  }
  function pager(n, per, y) { var m = Math.max(1, Math.ceil(n / per)); page = Math.max(0, Math.min(page, m - 1)); if (m > 1) { btn("pg:-1", 196, y, 30, "<", false, "c"); C(page + 1 + "/" + m, 253, y + 9, "c"); btn("pg:1", 280, y, 30, ">", false, "c"); } }
  function drawNote(V) {
    clear(); anyFile(); if (detail && detail[0] === "q") return questPage(V, quest_(detail.slice(1))); if (detail && detail[0] === "r") return readPage(detail.slice(1));
    chips(SUB[0], 4, HEAD + 3, 312, sub); [goals, errands, talks, scroll][sub](V);
  }
  function goals(V) {
    var L = qlist(V), per = 8; L.slice(page * per, page * per + per).forEach(function (x, i) {
      var y = 46 + i * 18, d = x.done(V), r = ready(x, V); rect(4, y, 312, 17, i & 1 ? "#101010" : "#181818"); rect(8, y + 5, 7, 7, d ? "#58d854" : r ? "#f8d878" : "#484848");
      sys(x.cat, 20, y + 3, 10, "c"); sys(known(x) ? x.name : "？？？（" + x.cat + "）", 58, y + 2, 12, d ? "g" : r ? "w" : "#909090"); sys(d ? "できた" : r ? "いま できる" : "まだ はやい", 312, y + 3, 10, d ? "n" : r ? "y" : "g", "right"); DS.hit("q:" + x.id, 4, y, 312, 17);
    });
    page = Math.min(page, Math.ceil(L.length / per) - 1); var dn = L.filter(function (x) { return x.done(V); }).length; T("できた", 8, 200, "y"); R(dn + "/" + L.length, 100, 200); pager(L.length, per, 191);
  }
  // 名前を出してよいか：できた・ヒントを見た・そこへ行った・まだの所を見せる設定，寺と城は町の人も話すので はじめから
  function known(x) { return x.cat === "てら" || x.cat === "しろ" || x.cat === "からだ" && x.id !== "kin" || F.hint[x.id] || been(x.at) || S.opt.mark === 2 || x.done(DS.V); }
  function questPage(V, x) {
    var h = F.hint[x.id] || 0, d = x.done(V), r = ready(x, V), y = 48; btn("back", 4, HEAD + 3, 50, "もどる", false, "c"); sys(known(x) ? x.name : "？？？（" + x.cat + "）", 62, HEAD + 6, 14, d ? "n" : "y"); sys(d ? "できた" : r ? "いま できる" : "まだ はやい", 314, HEAD + 8, 11, d ? "n" : r ? "y" : "g", "right");
    if (h > 1 || been(x.at) || d) person(x.face, 264, 44, 1); else { DS.frame(270, 48, 40, 56, "g"); C("？", 290, 74, "g"); }
    if (x.need.length) { sys("いるもの", 8, y, 10, "c"); x.need.forEach(function (n, i) { var ok = n[0](V); sys((ok ? "○ " : "× ") + n[1], 60 + i % 2 * 100, y + (i >> 1) * 13, 10, ok ? "n" : "r"); }); y += 6 + 13 * Math.ceil(x.need.length / 2); }
    for (var i = 0; i < 3; i++) { if (i < h || d) { sys("ヒント " + (i + 1), 8, y, 10, "y"); y += 13; y += DS.sysWrap(x.h[i], 8, y, i === 0 || y < 100 ? 250 : 304, 11, "w", 14) * 14 + 5; } else { btn("hint:" + x.id, 8, y + 2, 150, i ? "ヒント " + (i + 1) + "を みる" : "ヒントを みる", false, "y"); break; } }
    if (x.at) btn("goal:" + x.at, 214, BOT - 24, 100, F.tgt === x.at ? "めざすのを やめる" : h > 1 || been(x.at) || d ? "ちずで めざす" : "方角だけ きく", F.tgt === x.at);
  }
  function uses(it) { return G.TRADE.filter(function (t) { return t.n.indexOf(it) >= 0; }); }
  function errands(V) {
    var it = V.item, y = 48; DS.frame(4, 44, 312, 84, "y"); T(it ? item(it) : "なにも もっていない", 14, 60, it ? "w" : "g"); var hk = "i" + it, U = uses(it), h = F.hint[hk] || 0;
    if (it === 1) { sys("店で 買い物が 1 回 できる．うまやで 馬車にも 乗れる．", 14, 76, 11); sys("訪ねた店は，ちずの印に ふれると 何屋か わかる．", 14, 90, 11, "g"); }
    else if (!it) { sys("おかねは，まちの おちゃやの 頼みごとに 勝つと もらえる．", 14, 76, 11); sys("いらない物は，どこの村でも 長者が 買いとってくれる．", 14, 90, 11, "g"); }
    else if (!U.length) { DS.sysWrap("ほしがる人は いないらしい．どこの村でも，長者の家で おかねに かえてもらえる．", 14, 76, 292, 11, "w", 14); }
    else {
      var u = U[0], p = PK[u.at], dx = p.x - last.x, dy = p.y - last.y; sys("使い道が " + U.length + "つ ある", 14, 76, 11, "n"); sys("うらない：" + dirWord(dx, dy) + "の ほうがく", 120, 76, 11, "c"); arrow(296, 82, dx, dy, 7, "c");
      if (h) sys("渡す場所：" + (been(u.at) || h > 1 ? p.n : KIND[p.t]) + "　" + dirText(dx, dy), 14, 92, 11, "y"); if (h > 1) sys(u.g > 0 ? "もらえる物：" + item(u.g) + (u.c ? "（" + u.c + "）" : "") : u.g < 0 ? "これで「" + quest_(u.q).name + "」" : u.c || "", 14, 106, 11, "w");
      if (h < 2) btn("ihint:" + hk, 14, 108 - (h ? 0 : 6), 130, h ? "くわしい ヒント" : "ヒントを みる", false, "y"); if (h) btn("goal:" + u.at, 214, 108, 96, F.tgt === u.at ? "やめる" : "ちずで めざす", F.tgt === u.at);
    }
    sys("おつかいの 記録", 8, 131, 11, "y"); var L = F.log.slice().reverse(), per = 4; if (!L.length) sys("持ち物が かわると ここに のこる．", 8, 148, 11, "g");
    L.slice(page * per, page * per + per).forEach(function (e, i) { y = 145 + i * 12; sys(when(e.t), 8, y + 1, 9, "g"); sys((e.a ? item(e.a) : "―") + " → " + (e.b ? item(e.b) : "渡した"), 70, y, 10, "w"); sys(e.at ? pname(e.at) : "", 312, y, 10, "c", "right"); }); if (L.length > per) pager(L.length, per, 193);
  }
  function dirWord(dx, dy) { var a = Math.round(Math.atan2(dy, dx) / Math.PI * 4 + 8) % 8; return ["ヒガシ", "ナントウ", "ミナミ", "ナンセイ", "ニシ", "ホクセイ", "キタ", "ホクトウ"][a]; }
  function talks() {
    var L = Object.keys(F.pl).filter(function (k) { return PK[k] && F.pl[k].m.length; }).sort(function (a, b) { return (F.pl[b].u || 0) - (F.pl[a].u || 0); }), per = 8;
    if (!L.length) { DS.sysWrap("人と 話したり，立て札を 読んだりすると，その言葉が 場所ごとに ここへ 書きとめられる．", 10, 56, 300, 12, "g", 16); return; }
    L.slice(page * per, page * per + per).forEach(function (k, i) { var p = PK[k], y = 46 + i * 18; rect(4, y, 312, 17, i & 1 ? "#101010" : "#181818"); rect(8, y + 5, 7, 7, ICON[p.t]); sys(p.t === "g" ? "たてふだ " + dirText(p.x - 42, p.y - 42) : p.n, 20, y + 2, 12); var m = F.pl[k].m, l = lines(m[m.length - 1].split("|")[1]); sys((l[0] || "").slice(0, 11) + "…", 172, y + 3, 10, "g"); sys(F.pl[k].m.length, 312, y + 3, 10, "c", "right"); DS.hit("read:" + k, 4, y, 312, 17); });
    pager(L.length, per, 191);
  }
  function lines(mk) { return (D.msg[mk] || []).map(function (s) { return s.replace(/◎/g, name(DS.V, "n") || "きみ").replace(/◇/g, "あいて").replace(/◆/g, "持ち物").replace(/★/g, "？"); }); }
  function readPage(k) {
    var p = PK[k], r = been(k); btn("back", 4, HEAD + 3, 50, "もどる", false, "c"); if (!p || !r) return; sys(p.n, 62, HEAD + 6, 14, "y"); btn("goal:" + k, 262, HEAD + 3, 54, F.tgt === k ? "やめる" : "めざす", F.tgt === k);
    sys(gist(k), 62, HEAD + 24, 10, "c"); var L = r.m.slice().reverse(), per = 2, i = +k.slice(1), fc = { h: D.face.h[i], k: D.face.k[i], g: -1, s: -1, t: 4, c: 18, m: 2 }[k[0]];
    L.slice(page * per, page * per + per).forEach(function (id, j) { var a = id.split("|"), sc = +a[0], y = 60 + j * 64, l = lines(a[1]); DS.frame(4, y, 312, 60, "w"); var f = k[0] === "v" ? { 0: 17, 1: 8, 2: D.face.p[i], 6: 0, 7: 12, 8: 1, 10: 13, 11: 5, 17: 9, 5: 28 }[sc] : k[0] === "c" && a[1][0] === "4" && parseInt(a[1].slice(2), 16) > 0x9920 ? 15 : fc; if (f >= 0) { DS.g.save(); DS.g.beginPath(); DS.g.rect(6, y + 2, 48, 56); DS.g.clip(); person(f, 6, y - 2, 1); DS.g.restore(); } if (k[0] === "v") sys(G.SCENE[sc] || "", 312, y + 4, 9, "c", "right"); l.forEach(function (s, n) { T(s, 60, y + 14 + n * 16); }); });
    pager(L.length, per, 192); sys(when(r.t) + " に はじめて きた", 8, 196, 10, "g");
  }
  // 修行の絵巻：出来事を，巻物に 4 場面ずつ
  function scroll(V) {
    var L = F.ev, per = 4, m = Math.max(1, Math.ceil(L.length / per)), g = DS.g; if (page > m - 1) page = m - 1; g.fillStyle = "#4a2c10"; g.fillRect(0, 48, W, 6); g.fillRect(0, 180, W, 6); g.fillStyle = "#e8d8a8"; g.fillRect(0, 54, W, 126); g.fillStyle = "#d8c48c"; for (var i = 0; i < 40; i++) g.fillRect(i * 53 % 320, 56 + i * 37 % 120, 9, 1);
    if (!L.length) { DS.sysWrap("ワザを おぼえたり，城で 勝ったりすると，その場面が 絵巻に えがかれていく．", 60, 100, 200, 12, "#503010", 17); person(V.hp_max ? 28 : 28, 6, 110, 1); return; }
    if (page === 0 && !scroll.init) { page = m - 1; scroll.init = 1; }
    L.slice(page * per, page * per + per).forEach(function (e, i) {
      var x = W - 78 - i * 78, j; g.fillStyle = "#b09050"; g.fillRect(x - 2, 58, 1, 118); g.fillStyle = "#c8dca0"; g.fillRect(x + 4, 166, 66, 3); if (e.k === "w" || e.k === "t") { var c = moveOf(e.s); if (c) poseImg(c, x - 2, 106, 1); else person(4, x + 8, 106, 1); } else if (e.f >= 0) person(e.f, x + 8, 106, 1);
      // 縦書き 2 行
      if (DS.lang !== "ja") { DS.sysWrap(e.s, x + 2, 68, 72, 9, "#30180c", 11); } var s = DS.lang === "ja" ? e.s.replace(/ /g, "") : "", a = Array.from(s); var per2 = a.length > 10 ? Math.ceil(a.length / 2) : 8; for (j = 0; j < a.length && j < 20; j++) { var ch = a[j], X = x + 63 - (j / per2 | 0) * 13, Y = 57 + (j % per2) * 11; g.save(); if (ch === "ー") { g.translate(X + 5, Y + 5); g.rotate(Math.PI / 2); sys(ch, -5, -5, 11, "#30180c"); } else sys(ch, X, Y, 11, "#30180c"); g.restore(); }
      sys(when(e.t).split(" ")[0], x + 2, 57, 9, "#906030"); if (e.at) sys(PK[e.at].n.replace(/（.*/, "").slice(0, 9), x + 37, 169, 9, "#704018", "center");
    });
    btn("pg:1", 4, 190, 60, "< つぎへ", false, "c"); C(page + 1 + "/" + m, W / 2, 199, "c"); btn("pg:-1", 256, 190, 60, "まえへ >", false, "c");
  }
  function moveOf(s) { for (var i = 1; i < 27; i++) if (s.indexOf(G.MOVE[i][1]) === 0) return i; for (i = 0; i < 14; i++) if (s.indexOf(G.WAZA[i][0]) === 0) return G.WAZA[i][3]; return 0; }

  // ---- ワザ ----
  var HOW = ["そのまま A", "↑と A", "↓と A", "とびながら A"];
  function drawWaza(V) {
    clear(); anyFile(); var o = mine(V), have = {}; moves(o).forEach(function (c) { have[c] = 1; }); if (sel) return movePage(V, sel, have);
    HOW.forEach(function (s, i) { DS.frame(4 + i * 78, HEAD + 3, 76, 20, i === sub ? "y" : "c", i === sub ? "#3a3420" : "#000"); sys(s, 42 + i * 78, HEAD + 7, 11, i === sub ? "y" : "c", "center"); DS.hit("sub:" + i, 4 + i * 78, HEAD + 3, 76, 20); });
    bar(o, sub, 4, 48, 312, null); var L = []; for (var c = 1; c < 27; c++) if (G.MOVE[c][2] === sub && c !== 22) L.push(c); var cw = 312 / Math.ceil(L.length / 2 > 3 ? L.length / 2 : Math.max(3, L.length / 2)); if (L.length <= 5) cw = 312 / 5; var per = Math.floor(312 / cw + .01);
    L.forEach(function (c, i) { var x = 4 + i % per * cw, y = 88 + (i / per | 0) * 62, on = have[c], m = G.MOVE[c]; DS.frame(x, y, cw - 2, 60, on ? "w" : "#383838", on ? "#101828" : "#000"); DS.g.save(); DS.g.beginPath(); DS.g.rect(x + 3, y + 3, cw - 8, 54); DS.g.clip(); if (!on) DS.g.globalAlpha = .28; poseImg(c, x + cw / 2 - 33, y - 14, 1); DS.g.restore(); DS.g.fillStyle = "rgba(0,0,0,.7)"; DS.g.fillRect(x + 3, y + 44, cw - 8, 13); var nm = seenMove(c, on) ? m[0] : "？"; sys(nm, x + cw / 2 - 1, y + 45, Math.min(10, (cw - 8) / Math.max(1, nm.length)), on ? "w" : "g", "center"); if (on) { rect(x + 3, y + 3, D.pow[c] > 9 ? 18 : 10, 10, "#000"); T(D.pow[c], x + 4, y + 4, "y"); } DS.hit("mv:" + c, x, y, cw - 2, 60); });
    if (L.length <= 5) { sys("絵に ふれると くわしく．左上の 数字は 威力", 8, 160, 11, "g"); if (sub === 3) DS.sysWrap("B で ジャンプ．長く おすほど 高い．ナンリンじで ならう．左右を おしながら とぶと 前へ とぶ．", 8, 174, 304, 11, "g", 14); if (sub === 2) DS.sysWrap("トウリンじで しゃがみを ならうまでは，下に 入れても ふつうの ワザに なる．", 8, 174, 304, 11, "g", 14); if (sub === 1) DS.sysWrap("上段は 顔に 当たると 威力が 上がる．大技は サイリンじを 終えたあとの 仙人から．", 8, 174, 304, 11, "g", 14); }
  }
  function seenMove(c, on) { var w = G.MOVE[c][3]; return on || !w || w[0] === "t" || S.opt.mark === 2 || F && F.hint[w]; }
  // 間合いの帯：横は相手までの距離（左端が背中がわ）
  function bar(o, how, x, y, w, d) {
    var a = -36, b = 76, k = w / (b - a), i, s = a, c = pick(o, how, a), cols = ["#28486c", "#2c5a3c", "#6a3c28", "#5a3a6a", "#66602a", "#305868"], n = 0, g = DS.g; rect(x, y, w, 26, "#181818");
    var out = []; for (i = a + 1; i <= b; i++) { var e = i === b ? -1 : pick(o, how, i); if (e !== c) { out.push([s, i, c]); s = i; c = e; } }
    out.forEach(function (r) { var X = x + (r[0] - a) * k, ww = (r[1] - r[0]) * k; if (r[2]) rect(X, y + 1, ww - 1, 24, cols[n++ % 6]); if (!r[2]) return; var nm = G.MOVE[r[2]][0]; g.save(); g.beginPath(); g.rect(X, y, ww - 1, 26); g.clip(); if (ww >= DS.sysW(nm, 9)) sys(nm, X + ww / 2, y + 8, 9, "w", "center"); else if (DS.lang !== "ja") { if (ww > 14) sys(nm, X + 1, y + 8, 7, "w"); } else { var ch = Array.from(nm.replace("後ろ", "後")), hz = Math.max(1, Math.floor(ww / 9)), z = 8; for (var j = 0; j < ch.length && j < hz * 3; j++) sys(ch[j], X + 1 + j % hz * 9, y + 1 + (j / hz | 0) * 8, z, "w"); } g.restore(); });
    var zx = x + (0 - a) * k; rect(zx, y - 3, 1, 32, "#fff"); sys("背中がわ", x + 2, y + 27, 8, "g"); sys("自分", zx, y + 27, 8, "w", "center"); sys("遠い", x + w - 2, y + 27, 8, "g", "right"); if (d !== null && d !== undefined) { var dx = x + (Math.max(a, Math.min(b, d)) - a) * k; rect(dx - 1, y - 4, 3, 34, "#f83800"); }
  }
  function movePage(V, c, have) {
    var m = G.MOVE[c], on = have[c], o = mine(V), src = m[3], sn = seenMove(c, on); btn("mv:0", 4, HEAD + 3, 50, "もどる", false, "c"); sys(sn ? m[0] : "？？？", 62, HEAD + 5, 15, on ? "y" : "w"); sys(sn ? m[1] : "", 314, HEAD + 8, 10, "c", "right"); rect(8, 48, 104, 104, "#101828"); DS.g.save(); if (!on) DS.g.globalAlpha = .4; poseImg(c, -2, 34, 1.85); DS.g.restore();
    var y = 50, L = [["出し方", ["A", "↑ ＋ A", "↓ ＋ A", c === 26 ? "B＋→ で とんで A" : "B で とんで A"][m[2]]], ["威力", D.pow[c] + (c === 23 ? "（1発目 " + D.pow[22] + "）" : "") + "　いまの力で " + power(c, o, 1) + "〜" + power(c, o, 4)], ["間合い", range(c, o, on)], ["おぼえた", on ? "はい" : "まだ"]]; L.forEach(function (r) { sys(r[0], 120, y, 10, "c"); sys(r[1], 168, y, 11, "w"); y += 17; }); DS.sysWrap(sn ? m[4] : "まだ 知らない ワザ", 120, y + 2, 194, 11, "w", 14);
    if (src) { var x = quest_(src); sys("教えてくれる所", 8, 160, 10, "c"); sys(known(x) ? pname(x.at) : "？", 90, 159, 11, "y"); btn("q:" + src, 214, 156, 100, on ? "ふりかえる" : "ヒントへ", false, "y"); }
    var r = F && F.foe, n = 0, t = 0; for (var k in r) if (r[k].by && r[k].by[c]) { n += r[k].by[c][0]; t += r[k].by[c][1]; } if (n) sys("当てた回数 " + n + "　へらした体力 " + t, 8, 182, 11, "w");
  }
  function range(c, o, on) { var f = { d: 255, e: 63, f: 255, s: 0 }, p = on ? o : f, a = null, b = null; for (var d = -36; d < 80; d++) if (pick(p, G.MOVE[c][2] === 3 && c === 26 ? 4 : G.MOVE[c][2], d) === (c === 22 ? 23 : c)) { if (a === null) a = d; b = d; } return a === null ? (on ? "いまは 別のワザが 先に出る" : "―") : a < 0 && b < 0 ? "背中がわ " + -b + "〜" + (a <= -36 ? "" : -a) : (a < 0 ? "すぐそば" : a) + "〜" + (b >= 79 ? "遠く" : b); }

  // ---- あいて ----
  var FC = [["t", "てら"], ["v", "むら"], ["c", "しろ"], ["e", "まち"], ["f", "その他"]];
  function drawFoes(V) {
    clear(); anyFile(); if (sel !== null && D.foes[sel]) return foePage(V, D.foes[sel]);
    FC.forEach(function (c, i) { btn("sub:" + i, 4 + i * 62, HEAD + 3, 60, c[1], i === sub, "c"); });
    var cat = FC[Math.min(4, sub)][0], L = []; D.foes.forEach(function (f, i) { if (f[1] === cat || cat === "f" && "ugf".indexOf(f[1]) >= 0) L.push(i); }); var per = 12; page = Math.min(page, Math.ceil(L.length / per) - 1);
    L.slice(page * per, page * per + per).forEach(function (fi, i) { var f = D.foes[fi], r = F.foe[f[0]], x = 4 + i % 6 * 52, y = 46 + (i / 6 | 0) * 72; DS.frame(x, y, 50, 70, r ? "w" : "#383838", r ? "#182030" : "#000"); DS.g.save(); DS.g.beginPath(); DS.g.rect(x + 3, y + 3, 44, 64); DS.g.clip(); if (!r) DS.g.globalAlpha = .18; foeImg(r ? r.c : 0, x - 7, y - 12, 1, true); DS.g.restore(); DS.g.fillStyle = "rgba(0,0,0,.72)"; DS.g.fillRect(x + 3, y + 52, 44, 15); sys(r || S.opt.mark === 2 ? f[0].replace(/ /g, "") : "？？？", x + 25, y + 52, 8.5, r ? "w" : "g", "center"); if (r) { sys(r.w + "勝" + r.l + "敗", x + 25, y + 60, 7, r.w > r.l ? "n" : r.l ? "r" : "g", "center"); } DS.hit("foe:" + fi, x, y, 50, 70); });
    var n = 0, w = 0, l = 0; for (var k in F.foe) { n++; w += F.foe[k].w; l += F.foe[k].l; } T("であった", 8, 204, "y"); R(n, 84, 204); T(w + "しょう", 96, 204, "n"); T(l + "はい", 144, 204, "r"); if (L.length > per) pager(L.length, per, 192);
  }
  function foePage(V, f) {
    var r = F.foe[f[0]], see = r || S.opt.mark === 2, o = r && r.st ? r.st : f.length > 3 ? rowSt(f) : null, pl = foePlace(f); btn("foe:-1", 4, HEAD + 3, 50, "もどる", false, "c"); sys(see ? f[0] : "？？？", 62, HEAD + 5, 15, "y"); if (r) sys(r.w + "勝 " + r.l + "敗", 314, HEAD + 8, 12, "w", "right");
    rect(6, 48, 74, 92, "#182030"); DS.g.save(); if (!r) DS.g.globalAlpha = .2; foeImg(r ? r.c : 0, 2, 46, 1.3, true); DS.g.restore(); if (!see) { DS.sysWrap("まだ 戦っていない相手．" + (pl ? "いる所：" + pname(pl) : ""), 90, 56, 220, 12, "g", 16); if (pl) btn("goal:" + pl, 214, BOT - 24, 100, F.tgt === pl ? "やめる" : "ちずで めざす"); return; }
    if (o) { stats(o, 88, 48, V); var L = moves(o).filter(function (c) { return c !== 1 && c !== 22; }); sys("つかうワザ", 88, 104, 10, "c"); DS.sysWrap(L.length ? join(L.map(mname)) : "突きだけ", 88, 117, 226, 10, "w", 12); } else sys("強さは こちらに 合わせて かわる", 88, 60, 11, "w");
    var y = 150; if (r) { [["あたえた打撃", r.g + "（いちばん " + r.gm + "）"], ["うけた打撃", r.r + "（いちばん " + r.rm + "）"], ["いちばん早い勝ち", r.q ? r.q + "びょう" : "―"]].forEach(function (a) { sys(a[0], 8, y, 10, "c"); sys(a[1], 100, y, 11, "w"); y += 14; }); }
    if (pl) sys("いる所 " + pname(pl), 8, 194, 11, "y"); if (f[1] === "f" && f[2] < 6) sys(G.FOENOTE[f[2]], 8, 194, 11, "y"); var sm = summon(f); if (sm !== null) btn("call:" + sm, 206, 166, 108, "れんしゅうで よぶ", false, "n"); if (pl) btn("goal:" + pl, 206, BOT - 24, 108, F.tgt === pl ? "やめる" : "ちずで めざす", F.tgt === pl);
    if (note === 1) { DS.frame(20, 62, 280, 112, "y"); DS.sysWrap("「ひとりで れんしゅう」か「ふたりで たいせん」で，選手に パスワードを えらぶと 入力画面に なる．そこで この ボタンを おすと，この相手を よびだせる．\n（最後の 1 文字だけを 入れる，ゲームに ある しかけ）", 30, 72, 262, 12, "w", 16); DS.hit("foe:-2", 0, 0, W, BOT); }
  }
  // 相手を呼び出す番号：最後の 1 文字だけの合言葉（$AAEF）．表の並び＝寺 12・村 33・城 7・町 8・うまや・タオろうし
  function summon(f) { var b = { t: 0, v: 12, c: 45, e: 52, u: 60 }[f[1]]; return f[1] === "f" ? (f[2] === 6 ? (DS.V.kinto ? 61 : null) : null) : b === undefined ? null : b + f[2]; }
  function pips(n, m, x, y, c) { for (var i = 0; i < m; i++) { rect(x + i * 9, y, 7, 7, i < n ? DS.COLORS[c] : "#303030"); } }
  function stats(o, x, y, V) {
    sys("体力", x, y, 10, "c"); sys(o.hp, x + 56, y - 1, 13, "w", "right"); sys("ワザ " + (wazaN(o) + basic(o.f)) + "/26", x + 76, y, 10, "c"); [["ちから", o.s >> 5, 7, "r"], ["まもり", o.s >> 2 & 7, 7, "n"], ["すばやさ", o.s & 3, 3, "c"], ["ジャンプ", o.j, 3, "p"]].forEach(function (a, i) { var X = x + (i & 1) * 118, Y = y + 18 + (i >> 1) * 17; sys(a[0], X, Y, 10, "c"); pips(a[1], a[2], X + 46, Y + 2, a[3]); });
  }

  // ---- つよさ ----
  function drawPower(V) {
    clear(); anyFile(); if (!inQuest(V)) { DS.sysWrap("「しゅぎょう」を はじめると，ここに 強さが 出る．", 20, 100, 280, 12, "g"); return; }
    chips(SUB[1], 4, HEAD + 3, 234, Math.min(2, sub)); [now, chart, road][Math.min(2, sub)](V);
  }
  function now(V) {
    var o = mine(V); foeImg(0, 244, 22, 1.2, false); sys("レベル", 8, 50, 12, "y"); sys(level(V), 100, 45, 19, "w", "right"); sys("体力", 122, 50, 12, "y"); sys(V.hp_max, 204, 45, 19, "w", "right"); sys("/999", 206, 52, 10, "g"); DS.bar(8, 69, 232, 9, V.hp_max, 999, V.hp_max >= 999 ? "y" : "n");
    var L = [["ちから", o.s >> 5, 7, "r", "タオのミを 食べると 上がる"], ["まもり", o.s >> 2 & 7, 7, "n", "くらい「" + G.RANK[o.s >> 2 & 7] + "」　城で 勝つと 上がる"], ["すばやさ", o.s & 3, 3, "c", "カメ・サカナ・トリの タネ"], ["ジャンプ", V.jump, 3, "p", "ナシ・仙人・クモ"]]; L.forEach(function (a, i) { var y = 85 + i * 17; sys(a[0], 8, y, 11, "w"); pips(a[1], a[2], 62, y + 2, a[3]); sys(a[4], 134, y, 10, "g"); });
    rect(4, 155, 312, 1, "#303030"); sys("基本ワザ", 8, 162, 11, "w"); G.TEMPLE.forEach(function (t, i) { var x = 70 + i * 62; sys(t, x, 159, 9, "c"); pips(st.tmp(V, i), 3, x, 171, "y"); }); sys("大ワザ", 8, 183, 11, "w"); sys(wazaN(o) + "/14", 48, 183, 11, "y"); G.WAZA.forEach(function (w, i) { var on = V.w3d & w[1] || V.w3e & w[2]; rect(86 + i * 16, 182, 14, 14, on ? "#f8d878" : "#262626"); if (on) sys(DS.lang === "ja" ? G.MOVE[w[3]][0].replace("後ろ", "")[0] : DS.tr(w[0])[0], 86 + i * 16 + 7, 183, 11, "k", "center"); });
    sys(V.kinto ? "◎ キントウン" : "・ キントウン なし", 8, 200, 10, V.kinto ? "y" : "g"); sys(V.ticket ? "◎ うまやの フリーチケット" : "・ うまやの フリーチケット なし", 120, 200, 10, V.ticket ? "y" : "g");
  }
  function chart(V) {
    var L = F.grow, x = 30, y = 52, w = 262, h = 124, g = DS.g; if (L.length < 2) { DS.sysWrap("強くなるたびに 記録が ふえて，グラフに なる．", 20, 100, 280, 12, "g"); if (!L.length) return; }
    var M = Math.max(50, Math.ceil(L[L.length - 1].hp / 50) * 50), N = Math.max(50, Math.ceil(L[L.length - 1].lv / 50) * 50); rect(x, y, w, h, "#0c1420"); for (var i = 0; i <= 4; i++) { rect(x, y + h * i / 4, w, 1, "#26364c"); sys(Math.round(M * (4 - i) / 4), x - 3, y + h * i / 4 - 5, 9, "n", "right"); sys(Math.round(N * (4 - i) / 4), x + w + 3, y + h * i / 4 - 5, 9, "y"); }
    [["hp", M, "#58d854"], ["lv", N, "#f8d878"], ["w", 26, "#3cbcfc"]].forEach(function (s) { g.strokeStyle = s[2]; g.lineWidth = 2; g.beginPath(); L.forEach(function (p, i) { var X = x + (L.length > 1 ? i / (L.length - 1) : 0) * w, Y = y + h - p[s[0]] / s[1] * h; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); });
    sys(when(L[0].t), x, y + h + 3, 9, "g"); sys(when(L[L.length - 1].t), x + w, y + h + 3, 9, "g", "right"); var e = L[L.length - 1], b = L[0]; sys("― 体力 " + b.hp + " → " + e.hp, 8, 196, 11, "n"); sys("― レベル " + b.lv + " → " + e.lv, 116, 196, 11, "y"); sys("― ワザ " + b.w + " → " + e.w, 230, 196, 11, "c");
  }
  function road(V) {
    var o = mine(V), L = [["てらの ワザ", basic(V.w3f), 12], ["おおワザ", wazaN(o), 14], ["くらい（城）", st.rank(V), 7], ["ちから（タオのミ）", st.pow(V), 7], ["すばやさ", st.spd(V), 3], ["ジャンプりょく", V.jump, 3], ["たいりょく", Math.min(999, V.hp_max), 999]], t = 0; L.forEach(function (a, i) { var y = 47 + i * 17; t += a[1] / a[2]; sys(a[0], 8, y, 11, a[1] >= a[2] ? "n" : "w"); DS.bar(118, y + 1, 130, 11, a[1], a[2], a[1] >= a[2] ? "n" : "c"); sys(a[1] + "/" + a[2], 312, y, 11, "w", "right"); });
    var p = Math.floor(t / 7 * 100); sys("天下一武士まで", 8, 170, 12, "y"); sys(p + "%", 312, 164, 22, p >= 100 ? "y" : "w", "right"); DS.bar(118, 170, 140, 12, p, 100, "y"); words(V, 8, 188);
  }
  function words(V, x, y) { var n = st.rank(V); sys("城で 聞いた 7つの字", x, y + 4, 11, "c"); for (var i = 0; i < 7; i++) { rect(x + 118 + i * 20, y, 18, 20, i < n ? "#3a3420" : "#181818"); C(i < n ? G.WORD[i] : "？", x + 127 + i * 20, y + 9, i < n ? "y" : "g"); } }

  // ---- ことば ----
  function drawPw(V) {
    clear(); var ent = sceneOf(V) === "entry"; anyFile();
    if (ent) { DS.frame(4, HEAD + 3, 312, 24, "y", "#3a3420"); sys("入力画面です．ふれた 合言葉を ゲームに 入れます", W / 2, HEAD + 9, 11, "y", "center"); var A = []; for (var k in S.f) S.f[k].pw.forEach(function (e) { A.push(e); }); A.sort(function (a, b) { return b.t - a.t; }); if (!A.length) DS.sysWrap("まだ 控えが ありません．", 20, 80, 280, 12, "g"); list(A, 52, 5); pager(A.length, 5, 191); return; }
    if (inQuest(V)) { var s = pwText(password(V)); DS.frame(4, HEAD + 2, 312, 54, "y"); sys("いまの 合言葉", 12, HEAD + 6, 11, "y"); sys("つづきの 場所：" + (V.last < 7 ? G.TOWN[26 + V.last] : "わがや"), 308, HEAD + 7, 10, "c", "right"); big(pwSpace(s), 26, HEAD + 36, 2); } else sys("控えた 合言葉", 8, HEAD + 10, 12, "y");
    var L = F.pw, y0 = inQuest(V) ? 78 : 46, per = inQuest(V) ? 4 : 5; list(L, y0, per); pager(L.length, per, 191); sys("◆＝ゲームで 聞いた　・＝自動", 8, 196, 10, "g");
  }
  function big(s, x, y, k) { var g = DS.g; g.save(); g.translate(x, y); g.scale(k, k); T(s, 0, -2, "w"); g.restore(); }
  function list(L, y0, per) { L.slice(page * per, page * per + per).forEach(function (e, i) { var y = y0 + i * 27; rect(4, y, 312, 25, i & 1 ? "#101010" : "#181818"); T(pwSpace(e.s), 12, y + 13); sys((e.k ? "◆ " : "・ ") + when(e.t), 314, y + 2, 10, e.k ? "y" : "g", "right"); sys("レベル " + e.lv + "  体力 " + e.hp, 314, y + 13, 10, "c", "right"); DS.hit("fill:" + e.s, 4, y, 312, 25); }); }

  // ---- 戦闘 ----
  function hpCol(v, m) { var r = m ? v / m : 0; return r > .5 ? "n" : r > .25 ? "y" : "r"; }
  function drawBattle(V) {
    var B = battle, me = mine(V), fo = foeSt(V), solo = V.mode === 2 || V.mode === 3, two2 = V.mode === 0 || V.mode === 4; rect(0, 0, W, BOT, "#000");
    [[0, B.a, V.hp, V.hp_max, me, V.cola], [161, B.b, V.foe_hp, V.foe_hp_max, fo, V.colb]].forEach(function (p, i) {
      DS.frame(p[0], 0, 159, 62, i ? "#fca044" : "#3cbcfc"); T(p[1], p[0] + 8, 13, i ? "o" : "c"); sys(p[2] + "/" + p[3], p[0] + 151, 7, 12, "w", "right"); DS.bar(p[0] + 8, 23, 143, 9, p[2], p[3], hpCol(p[2], p[3]));
      [["力", p[4].s >> 5, "r"], ["守", p[4].s >> 2 & 7, "n"], ["速", p[4].s & 3, "c"], ["跳", p[4].j, "p"]].forEach(function (a, j) { sys(a[0], p[0] + 8 + j * 36, 35, 10, a[2]); sys(a[1], p[0] + 21 + j * 36, 35, 11, "w"); });
      if (V.mode === 0 || V.mode === 1) sys((i ? V.winb : V.wina) + " 勝", p[0] + 152, 48, 10, "y", "right"); var r = solo && i ? (F ? F.foe[B.b] : null) : null; if (solo && i) sys(r ? "これまで " + r.w + "勝 " + r.l + "敗" : "はじめての 相手", p[0] + 8, 48, 10, "g"); if (solo && !i) sys("持ち物 " + item(V.item), p[0] + 8, 48, 10, "g"); if (two2) sys("ワザ " + (wazaN(p[4]) + basic(p[4].f)) + "/26", p[0] + 8, 48, 10, "g");
    });
    var d = V.aface ? V.bx - V.ax : V.ax - V.bx, e = V.bface ? V.ax - V.bx : V.bx - V.ax;
    if (B.over) return result(V, B);
    if (two2 || V.mode === 1 && false) { sys("間合い " + Math.abs(V.bx - V.ax), W / 2, 64, 11, "w", "center"); list2(V, me, d, 4, "c", 0); list2(V, fo, e, 164, "o", 1); return; }
    sys("いま 出るワザ", 6, 65, 10, "y"); sys("間合い " + Math.abs(d) + (d < 0 ? "（背中がわ）" : ""), 200, 65, 10, "w", "right");
    [[0, "A"], [1, "↑A"], [2, "↓A"], [3, "B→A"]].forEach(function (h, i) {
      var c = pick(me, h[0], d), y = 78 + i * 22, b = h[0] === 3 ? (c ? 2 : 0) : reach(c, V.ax, V.ay, V.aface, V.bx, V.by, V.bface, V.bfrm), idle = !V.bact && !V.bjmp && V.bfrm !== 9, dm = c ? Math.max(0, power(c, me, b || 2) - (idle ? fo.s & 28 : 0)) : 0, far = c === 13 || c === 2 || c === 3; rect(4, y, 198, 20, c && (b || far) ? "#1c3a24" : "#161616"); DS.frame(6, y + 1, 36, 18, c ? "w" : "g"); sys(h[1], 24, y + 4, 11, c ? "w" : "g", "center");
      if (!c) { sys("出ない", 50, y + 4, 11, "g"); return; } sys(mname(c), 48, y + 3, 12, b || far ? "w" : "#a0a0a0"); sys(h[0] === 3 ? "とぶ" : b ? "とどく" : far ? "つっこむ" : "とおい", 146, y + 4, 10, b || far ? "n" : "g", "right"); sys(dm, 176, y + 3, 13, b || far ? "y" : "g", "right"); sys("点", 180, y + 5, 9, "g");
    });
    DS.frame(206, 66, 114, 100, "#fca044"); sys("相手の ワザ", 212, 70, 10, "o"); var L = moves(fo).filter(function (c) { return c !== 1 && c !== 22; }), nn = Math.min(12, L.length); if (!L.length) sys("突きだけ", 212, 84, 11); L.slice(0, 12).forEach(function (c, i) { var cur = V.bact === c; var nm = mname(c).replace("ジャンプ", "跳び"); sys(nm, 211 + (i % 2) * 53, 84 + (i >> 1) * 13, Math.min(10, 520 / Math.max(1, DS.sysW(nm, 10))), cur ? "r" : D.pow[c] >= 7 ? "y" : "w"); });
    bar(me, 0, 4, 167, 312, d); sys(B.last ? B.last : "", 314, 65, 10, B.last[0] === "う" ? "r" : "n", "right"); sys("あたえた " + B.g + "（" + B.gn + "）　うけた " + B.r + "（" + B.rn + "）", W / 2, 204, 10, "w", "center");
  }
  function list2(V, o, d, x, c, second) {
    [["A", 0], ["↑A", 1], ["↓A", 2], ["とぶ", 3]].forEach(function (h, i) { var m = pick(o, h[1], d), y = 80 + i * 22, b = !m || h[1] === 3 ? 0 : second ? reach(m, V.bx, V.by, V.bface, V.ax, V.ay, V.aface, V.afrm) : reach(m, V.ax, V.ay, V.aface, V.bx, V.by, V.bface, V.bfrm); rect(x, y, 152, 20, b ? "#1c3a24" : "#161616"); sys(h[0], x + 16, y + 4, 11, c, "center"); sys(m ? mname(m) : "―", x + 36, y + 3, 12, m ? "w" : "g"); if (m) sys(power(m, o, b || 2), x + 148, y + 3, 12, b ? "y" : "g", "right"); });
    var L = moves(o).filter(function (k) { return k > 1 && k !== 22; }), t = join(L.map(mname)); sys("使えるワザ", x, 170, 9, c); DS.sysWrap(t || "突きだけ", x, 180, 152, 8, "g", 9);
  }
  function result(V, B) {
    var s = Math.round((B.end - B.t) / 1000), y = 66; DS.frame(4, y, 312, 146, B.win ? "y" : "g"); var ttl = V.mode === 2 || V.mode === 3 || V.mode === 1 ? (B.win ? "かち！" : "まけ…") : (B.win ? B.a : B.b) + "の かち"; big(ttl, 14, y + 19, 2); sys(s + " 秒", 306, y + 10, 14, "w", "right"); [["あたえた打撃", B.g, B.gn, B.gm, "n"], ["うけた打撃", B.r, B.rn, B.rm, "r"]].forEach(function (r, i) { sys(r[0], 14, y + 36 + i * 16, 11, r[4]); sys(r[1] + "（" + r[2] + " 回，いちばん " + r[3] + "）", 92, y + 36 + i * 16, 11, "w"); });
    // 体力の移り変わり
    var g = DS.g, x = 14, w = 180, h = 50, yy = y + 78, L = B.hist.concat([[B.ah, B.bh]]); rect(x, yy, w, h, "#0c1420"); [[0, V.hp_max, "#3cbcfc"], [1, V.foe_hp_max, "#fca044"]].forEach(function (a) { g.strokeStyle = a[2]; g.lineWidth = 2; g.beginPath(); L.forEach(function (p, i) { var X = x + i / Math.max(1, L.length - 1) * w, Y = yy + h - p[a[0]] / a[1] * h; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); }); sys("体力の うつりかわり", x, yy + h + 2, 9, "g");
    var M = Object.keys(B.by).sort(function (a, b) { return B.by[b][1] - B.by[a][1]; }).slice(0, 4); if (M.length) sys("きいた ワザ", 204, yy - 2, 10, "y"); M.forEach(function (c, i) { sys(mname(c), 204, yy + 12 + i * 13, 10); sys(B.by[c][1], 308, yy + 12 + i * 13, 10, "n", "right"); });
  }

  // ---- 描画とタッチ ----
  function draw(g, V) {
    if (V.mode === undefined || !D) { rect(0, 0, W, H, "#000"); return; }
    var b = battle && !peek; if (b) drawBattle(V); else { [drawMap, drawNote, drawWaza, drawFoes, drawPower, drawPw][tab](V); header(V); } DS.tabs(TABS, b ? -1 : tab);
  }
  function goTab(n) { if (n !== tab) { page = 0; sub = 0; detail = null; sel = null; card = null; note = -1; scroll.init = 0; } tab = n; }
  function tap(id, x, y) {
    if (!id) return; var i = id.indexOf(":"), c = i < 0 ? id : id.slice(0, i), a = i < 0 ? "" : id.slice(i + 1), p;
    if (askNew && c !== "new" && c !== "tab") return;
    switch (c) {
      case "tab": if (battle && !peek) { peek = true; goTab(+a); } else if (battle && +a === tab) peek = false; else if (+a === tab && (detail || sel || card)) { detail = null; sel = null; card = null; } else goTab(+a); return;
      case "sub": sub = +a; page = 0; sel = null; scroll.init = 0; return; case "pg": page = Math.max(0, page + +a); return; case "back": detail = null; page = 0; return;
      case "zoom": zoom = (zoom + 1) % 3; card = null; return; case "me": look = null; card = null; return; case "close": card = null; return;
      case "pan": p = a.split(","); look = look || { x: last.x, y: last.y }; var st2 = zoom ? 16 : 8; look = { x: Math.max(W / drawMap.v.s / 2, Math.min(128 - W / drawMap.v.s / 2, look.x + p[0] * st2)), y: Math.max(6, Math.min(122, look.y + p[1] * st2)) }; return;
      case "mark": S.opt.mark = (S.opt.mark + 1) % 3; dirty = true; return; case "foot": S.opt.foot ^= 1; dirty = true; return; case "line": S.opt.line ^= 1; dirty = true; return;
      case "map": mapTap(x, y); return; case "p": card = a; look = { x: PK[a].x, y: PK[a].y }; return; case "untgt": F.tgt = null; dirty = true; return;
      case "goal": F.tgt = F.tgt === a ? null : a; dirty = true; if (F.tgt && tab !== 0) { goTab(0); zoom = 1; look = null; say("ちずに やじるしを 出しました"); } card = null; return;
      case "pin": p = card.split(",").map(Number); var k = pinAt(p[0], p[1]); if (k >= 0) F.pins.splice(k, 1); if (+a >= 0) F.pins.push({ x: p[0], y: p[1], c: +a }); dirty = true; card = null; return;
      case "read": goTab(1); detail = "r" + a; page = 0; return; case "q": if (tab !== 1) goTab(1); detail = "q" + a; return; case "hint": F.hint[a] = (F.hint[a] || 0) + 1; dirty = true; return; case "ihint": F.hint[a] = (F.hint[a] || 0) + 1; dirty = true; return;
      case "mv": sel = +a || null; return; case "foe": if (a === "-2") note = -1; else sel = +a < 0 ? null : +a; return;
      case "call": if (sceneOf(DS.V) === "entry") { var n = []; for (k = 0; k < 11; k++) n.push(0x40); n.push(+a); fillPw(n); } else note = 1; return;
      case "fill": if (sceneOf(DS.V) === "entry") fillPw(pwIdx(a)); else say("つづける時の 入力画面で ふれると 入ります"); return;
      case "new": if (a === "1") { S.f["old" + Date.now()] = F; delete S.f[fkey]; openFile(fkey); prev = null; } askNew = false; F.grow = F.grow.length ? F.grow : []; persist(true); return;
    }
  }
  function mapTap(x, y) {
    var cx, cy, r, best = null, bd = 1e9; if (zoom === 2) { var k = (BOT - HEAD) / 128; cx = x / k; cy = (y - HEAD) / k; r = 3; } else { var v = drawMap.v; cx = x / v.s + v.sx; cy = (y - HEAD) / v.s + v.sy; r = zoom ? 2 : 1.2; }
    PL.forEach(function (p) { if (!shown(p)) return; var d = Math.hypot(p.x + .5 - cx, p.y + .5 - cy); if (d < bd) { bd = d; best = p; } });
    if (best && bd <= r) { card = card === best.k ? null : best.k; return; } if (zoom === 2) { look = { x: Math.max(20, Math.min(108, cx)), y: Math.max(12, Math.min(115, cy)) }; zoom = 1; card = null; return; }
    card = card ? null : Math.floor(cx) + "," + Math.floor(cy);
  }
  DS.dbg = function () { return { scene: DS.V.mode === undefined ? "" : sceneOf(DS.V), file: F, foes: S.foes, battle: battle, tab: tab, pw: DS.V.hero !== undefined ? pwText(password(DS.V)) : "", lv: DS.V.hero !== undefined ? level(DS.V) : 0, pick: battle ? [0, 1, 2, 3].map(function (h) { return pick(mine(DS.V), h, DS.V.aface ? DS.V.bx - DS.V.ax : DS.V.ax - DS.V.bx); }) : null, msg: msgT > 0 ? msg : "", hit: battle ? [0, 1, 2].map(function (h) { var V = DS.V, m = mine(V), c = pick(m, h, V.aface ? V.bx - V.ax : V.ax - V.bx), b = reach(c, V.ax, V.ay, V.aface, V.bx, V.by, V.bface, V.bfrm); return [c, b, b ? Math.max(0, power(c, m, b) - (V.f39 & 28)) : 0]; }) : null }; };
  DS.test = { pick: pick, reach: reach, password: password, moves: moves };

  DS.start({
    assets: { font: "assets/font.png", map: "assets/map.png", map_s: "assets/map_s.png", people: "assets/people.png", poses: "assets/poses.png", foes: "assets/foes.png" },
    font: { rows: ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ", "らりるれろわをんゃゅょっ\0\0ェ/", " \0\0\0アイウエオカキクケコサシ", "スセソタチツテトナニヌネノハヒフ", "ィホマミムメモヤユヨラリルレロワ", "ォンャュョッー", "ABCDEFGHIJKLMNOP", "QRSTUVWXYZ"], daku: "above", dakuIdx: 0x3C, handakuIdx: 0x3D, alias: { "ヘ": "へ", "ァ": "ア", "ゥ": "ウ", "ヲ": "ォ", "ぁ": "あ", "ぃ": "い", "ぅ": "う", "ぇ": "え", "ぉ": "お", "　": " " } },
    update: update, draw: draw, tap: tap, closed: function () { persist(true); }
  });
})();
