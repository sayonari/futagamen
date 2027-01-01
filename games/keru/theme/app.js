/* ケルナグール 2画面目：武者修行の道中記（藍のれん・和紙・木札・朱印）
 *  地図     … ゲームの本物の地図を和紙の色に塗りかえた道中絵図．場所の名前と中身ははじめから全部出す（足あとや，行った・まだの色分けは出さない）．
 *             めざす所への矢印と，歩いて行ける いちばん短い道（点線と歩数），自分の印，うまや（馬車）の道，出る相手と体力の上がりやすさ
 *  お使い帳 … お使い（いまの持ち物を だれに とどけるか）／目標（ヒントは 3 段）／聞いた話／修行の絵巻
 *  技       … 26 の技．間合いと出し方（ゲームの判定の処理そのまま）と，型の絵
 *  相手     … 戦った相手の図鑑と勝ち負け
 *  強さ     … くらい・ちから・すばやさ・ジャンプ・レベル，育ちのグラフ，天下一武士までの残り
 *  合言葉   … いつでも「いまの合言葉」を計算して出す．日時つきの控え，入力画面での自動入力
 *  戦闘中は，両者の体力，間合いの帯の上に立つ 2 人（本物の絵），いま A・↑A・↓A・ジャンプで出る技，打撃の記録に切り替わる．ふたりで たいせん・かんせん では 2 人ぶんを出す
 * 表と絵は build.py が ROM から作る（assets/data.js の window.KERU，assets/art.js の window.ART）．飾りの部品は deco.js（ほかのゲームと共通）．guide.js は自分の言葉で書いた手引き．番地と仕組みは NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, K = window.DK, D = window.KERU, G = window.KG, st = G.st;
  var TABS = ["地図", "お使い帳", "技", "相手", "強さ", "合言葉"];
  var q = function (k, d) { var v = DS.q.get(k); return v === null || v === undefined ? d : +v; };
  var tab = q("tab", 0), zoom = q("zoom", 1), sub = q("sub", 0), page = q("page", 0), peek = false;
  var look = null, card = null, detail = DS.q.get("det") || null, note = q("note", -1), sel = DS.q.get("sel") ? +DS.q.get("sel") : null, pinPick = false;
  var S = DS.load("keru2", { v: 2, f: {}, foes: {}, opt: { mark: 2, line: 0 } }), F = null, fkey = -1, dirty = false, lastSave = 0; if (!S.opt.all) { S.opt.all = 1; S.opt.mark = 2; }      // 0.3.1 から，技・相手・ヒミツの名は はじめから見せる（前の記録も1度だけ切り替える）
  var msg = "", msgT = 0, battle = null, sceneWas = "", prev = null, cand = "", candN = 0, askNew = false, wait = 0;

  // ---- 小物 ----
  function T(s, x, y, c) { return DS.text(s, x, y, c || "w"); }
  function say(s) { msg = s; msgT = 60; }
  function bits(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
  function rect(x, y, w, h, c) { DS.rect(x, y, w, h, c); }
  function two(n) { return DS.pad(n, 2, "0"); }
  function when(t) { var d = new Date(t); return (d.getMonth() + 1) + "/" + d.getDate() + " " + two(d.getHours()) + ":" + two(d.getMinutes()); }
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
  var KIND = { v: "村", V: "町", h: "家", t: "寺", k: "洞窟", c: "城", m: "わがや", g: "立て札", s: "何かある所" };
  function been(k) { return F && F.pl[k]; }
  function pname(k) { var p = PK[k]; return !p ? "？" : p.t !== "s" || been(k) || S.opt.mark === 2 ? p.n : KIND[p.t] + "？"; }
  function gist(k) {        // その場所にある物
    var t = k[0], i = +k.slice(1);
    if (t === "h") return G.HOUSE[i][1]; if (t === "k") return G.CAVE[i][1]; if (t === "t") return G.TINFO[i] + "を 教わる"; if (t === "s") return (G.SPOT[i] || ["", ""])[1];
    if (t === "c") return been(k) && F.foe[castleFoe(i)] ? "相手は " + castleFoe(i) : "殿様に 会うには 門番を"; if (t === "m") return "合言葉を 聞ける";
    if (t === "v") return i < 26 ? join([G.SHOP[i], "ケンシ " + dojo(i)]) : join([G.SHOP[i], "おちゃや", "道場"]);
    return "";
  }
  function foeBy(cat, i) { for (var k = 0; k < D.foes.length; k++) if (D.foes[k][1] === cat && D.foes[k][2] === i) return D.foes[k]; }
  function dojo(i) { return foeBy("v", i)[0]; } function castleFoe(i) { return foeBy("c", i)[0]; }
  var FOE = {}; D.foes.forEach(function (f) { if (!FOE[f[0]]) FOE[f[0]] = f; });
  function foePlace(f) { return f[1] === "t" ? "t" + (f[2] / 3 | 0) : f[1] === "v" ? "v" + f[2] : f[1] === "c" ? "c" + f[2] : f[1] === "g" ? "m" : null; }

  // ---- 記録（主人公の名前ごと） ----
  function blank() { return { pl: {}, foe: {}, ev: [], log: [], grow: [], pins: [], pw: [], hint: {}, tgt: null, born: Date.now() }; }
  function anyFile() { if (F) return; if (S.last !== undefined && S.f[S.last]) openFile(S.last); else { F = blank(); fkey = -1; } }      // 修行の外で見るとき：最後に遊んだ主人公の記録
  function openFile(h) {
    fkey = h; F = S.f[h] || (S.f[h] = blank()); S.last = h; delete F.trail; delete S.old; delete S.opt.foot;      // 前の版の足あとは捨てる
  }
  function persist(now) {
    if (!dirty && !now) return; 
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
    if (l && !l.k && !kind && Date.now() - l.t < 90000) F.pw[0] = e; else F.pw.unshift(e); pwT = DS.tick;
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
    if (V.pos_x < 128 && V.pos_y < 256) last = { x: V.pos_x, y: V.pos_y };
    var here = AT[V.pos_y * 256 + V.pos_x], i;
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
        battle = { a: name(V, "n"), b: name(V, "e") || "あいて", ah: V.hp, bh: V.foe_hp, g: 0, r: 0, gn: 0, rn: 0, gm: 0, rm: 0, by: {}, t: Date.now(), hist: [[V.hp, V.foe_hp]], over: false, act: 0, fx: null }; peek = false;
      }
      var B = battle; if (B.over) return; B.b = name(V, "e") || B.b;
      if (V.aact && V.aact < 27) B.act = V.aact === 1 && V.ajmp ? 0 : V.aact; if (V.bact && V.bact < 27) B.bct = V.bact;
      if (V.foe_hp < B.bh) { var d = B.bh - V.foe_hp; B.g += d; B.gn++; B.gm = Math.max(B.gm, d); B.fx = { k: "g", d: d, t: DS.tick }; DS.buzz(20); if (B.act) { var m = B.by[B.act] || (B.by[B.act] = [0, 0]); m[0]++; m[1] += d; } B.hist.push([V.hp, V.foe_hp]); }
      if (V.hp < B.ah) { var e = B.ah - V.hp; B.r += e; B.rn++; B.rm = Math.max(B.rm, e); B.fx = { k: "r", d: e, t: DS.tick }; B.hist.push([V.hp, V.foe_hp]); }
      B.ah = V.hp; B.bh = V.foe_hp;
      if (V.res && !B.over) {
        DS.buzz(V.res < 128 ? 150 : 60); B.over = true; B.win = V.res < 128; B.end = Date.now();
        if (V.mode === 4 || V.demo) return; var r = rec(B.b); if (B.win) r.w++; else r.l++;
        r.g += B.g; r.r += B.r; r.gm = Math.max(r.gm, B.gm); r.rm = Math.max(r.rm, B.rm); r.t = Date.now(); r.c = V.colb; r.st = foeSt(V); var sec = Math.round((B.end - B.t) / 1000); if (B.win && (!r.q || sec < r.q)) r.q = sec;
        if (F && inQuestNow && B.win && FOE[B.b] && r.w === 1 && "vtc".indexOf(FOE[B.b][1]) >= 0) event("f", B.b + "に はじめて 勝った", foePlace(FOE[B.b]), 0);
        dirty = true;
      }
    } else if (battle && (battle.over || sc !== "menu")) { if (++wait > 3) { battle = null; wait = 0; peek = false; persist(); } } else wait = 0;
  }

  // ---- 色と字 ----
  var C = { ink: "#2a1a10", sub: "#80613c", pale: "#b89c70", shu: "#c2341c", ai: "#1f4270", navy: "#12233f", green: "#3a6a2c", gold: "#a86c08", cream: "#fff3d2", paper: "#f3e6c6", line: "#a88650", wood: "#8c5a2c" };
  var MIN = "px 'Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP','Hiragino Kaku Gothic ProN','Noto Sans CJK JP',serif";
  // 明朝の太い字．幅 mx に入らなければ，まず小さく，それでも入らなければ横に縮める
  function serif(s, x, y, z, c, al, mx, edge, ew) {
    var g = DS.g, t = DS.tr(s), w, q = z; mx = mx || 300; g.font = "900 " + z + MIN; w = g.measureText(t).width; if (w > mx) { q = Math.max(z * 0.74, z * mx / w); g.font = "900 " + q + MIN; y += (z - q) / 2; }
    g.textBaseline = "top"; g.textAlign = al || "left"; if (edge) { g.lineJoin = "round"; g.lineWidth = ew || q / 3.6; g.strokeStyle = edge; g.strokeText(t, x, y, mx); } g.fillStyle = c || C.ink; g.fillText(t, x, y, mx); g.textAlign = "left";
  }
  function serifW(s, z) { var g = DS.g; g.font = "900 " + z + MIN; return g.measureText(DS.tr(s)).width; }
  function tx(s, x, y, z, c, al, mx, b) { K.fitx(s, x, y, z, c || C.ink, al, mx || 300, b); }
  function rule(x, y, w, c) { rect(x, y, w, 0.67, c || "rgba(120,80,30,.45)"); }
  // ---- 地：藍染めの布に青海波．その上に和紙 ----
  function cover() {
    K.put("keru:cover", 0, 0, W, H, function (g, w, h) {
      g.fillStyle = K.grad(g, 0, 0, 0, h, ["#1c3a66", "#10213d"]); g.fillRect(0, 0, w, h); g.strokeStyle = "#8fb4dc"; g.lineWidth = 0.6; g.globalAlpha = 0.2;
      for (var y = 0, r = 0; y < h + 16; y += 7, r++) for (var x = r & 1 ? 0 : 14; x < w + 28; x += 28) for (var k = 4; k <= 13; k += 4.5) { g.beginPath(); g.arc(x - 14, y, k, Math.PI, 0); g.stroke(); } g.globalAlpha = 1;
    });
  }
  function sheet(x, y, w, h, key, o) { K.card(x, y, w, h, Object.assign({ kind: "paper", key: key || "s", r: 2, c: "#f6ead0", c2: "#ead8ae", line: "#8a6434", stain: "#c09858" }, o)); }
  // 木札のボタン（押せる所はすべてこの形）．kind 1＝朱塗り（いちばんの おすすめ）
  function fuda(id, x, y, w, h, s, kind, z) {
    if (kind) K.btn(id, x, y, w, h, s, false, { c: "#e0502c", c2: "#a8240e", line: "#5c1206", ink: "#fff6dc", z: z || 11.5 });
    else K.btn(id, x, y, w, h, s, false, { c: "#f0d49a", c2: "#cfa25c", line: "#6a4216", ink: "#3a200c", z: z || 11 });
  }
  function page_(title, subs, cur) {       // とじ本の 1 ページ
    cover(); sheet(4, 4, 312, 206, "page"); var g = DS.g, i; serif(title, 14, 9, 16, C.shu, "left", subs ? 78 : title === "技" ? 40 : 200); rule(12, 29.3, 296, "#8a6434"); rule(12, 31, 296);
    if (subs) { var w = subs.length > 4 ? 42 : 52, x0 = 308 - subs.length * (w + 2) + 2; subs.forEach(function (s, i) { var x = x0 + i * (w + 2); if (i === cur) { K.rr(g, x, 9, w, 18, 3); g.fillStyle = C.shu; g.fill(); tx(s, x + w / 2, 12.3, 10.5, C.cream, "center", w - 4, true); DS.hit("sub:" + i, x, 5, w, 25); } else { fuda("sub:" + i, x, 9, w, 18, s, 0, 10.5); } }); }
  }
  function back(title, c) { cover(); sheet(4, 4, 312, 206, "page"); fuda("back", 10, 8, 50, 20, "もどる"); serif(title, 68, 9, 16, c || C.shu, "left", 190); rule(12, 31, 296, "#8a6434"); }
  function pager(n, per, y) { var m = Math.max(1, Math.ceil(n / per)); page = Math.max(0, Math.min(page, m - 1)); if (m > 1) { fuda("pg:-1", 204, y, 32, 18, "◀"); K.num(page + 1 + "/" + m, 256, y + 5, 1, C.ink, { al: "center" }); fuda("pg:1", 276, y, 32, 18, "▶"); } }
  // 上から紙の札が下りて知らせる
  function notice() {
    if (msgT <= 0) return; msgT--; var a = Math.min(1, (60 - msgT) / 5, msgT / 5), w = Math.min(296, Math.max(130, K.fitw(msg, 14) * 1.12 + 40)), g = DS.g; g.save(); g.globalAlpha = Math.max(0, a); g.translate(0, -14 * (1 - a));
    sheet((W - w) / 2, 24, w, 28, "nt", { line: C.shu, lw: 1.4 }); serif(msg, W / 2, 30, 14, C.shu, "center", w - 24); g.restore();
  }

  // ---- 本物の絵 ----
  function person(n, x, y, s) { var a = window.ART && ART["p" + n]; if (a) K.art("p" + n, x + a[4] * s, y + a[5] * s, s); }                    // 48×64 の枠の左上に合わせる
  // 人物の絵を，額に入れて置く（足もとをそろえる）
  function portrait(n, x, y, w, h, s) { sheet(x, y, w, h, "pt", { c: "#cfdccb", c2: "#a9bfa4", line: "#5a3a18", lw: 1.4, flat: true, stain: "#e8e0b8" }); if (n < 0) return; DS.g.save(); DS.g.beginPath(); DS.g.rect(x + 2, y + 2, w - 4, h - 4); DS.g.clip(); K.sticker("p" + n, x + w / 2, y + h - 4 - K.size("p" + n)[1] * s / 2, s, { edge: 1.4, flat: true }); DS.g.restore(); }
  function cloth(col) { var c = window.DS_PAL && D.cloth ? DS_PAL[D.cloth[col < 17 ? col : 0] & 63] : null; return c ? "rgb(" + c.join() + ")" : "#888"; }
  var FIG = {};
  function figure(n, col, sil) {       // 対戦の絵（94 枚）に服の色を塗り，紙の色のふちを付ける
    var a = window.ART && ART["f" + n], im = DS.img.art; if (!a || !im || !im.width) return null; var k = n + ":" + (sil || col), c = FIG[k]; if (c) return c; var m = ART["c" + n], g, q, i;
    c = K.mk(a[2] + 2, a[3] + 2); g = c.getContext("2d"); if (sil) { q = K.sil("f" + n, sil); g.drawImage(q, 1, 1); return (FIG[k] = c); }
    q = K.sil("f" + n, "#fff6dc"); for (i = 0; i < 9; i++) if (i !== 4) g.drawImage(q, i % 3, i / 3 | 0); g.drawImage(im, a[0], a[1], a[2], a[3], 1, 1, a[2], a[3]); if (m) g.drawImage(K.sil("c" + n, cloth(col)), 1 + m[4] - a[4], 1 + m[5] - a[5]); return (FIG[k] = c);
  }
  // (x, by) は体の中心と足もと．右向きが元の絵
  function fig(n, col, x, by, s, left, sil) { var c = figure(n, col, sil), g = DS.g; if (!c) return; var a = ART["f" + n]; g.save(); g.translate(Math.round(x * 3) / 3, Math.round(by * 3) / 3); if (left) g.scale(-1, 1); g.imageSmoothingEnabled = false; g.drawImage(c, (a[4] - 33) * s, (a[5] - 61) * s, c.width * s, c.height * s); g.restore(); }
  function poseImg(c, x, by, s, sil) { if (c > 0 && D.pose[c - 1] !== undefined) fig(D.pose[c - 1], DS.V.cola || 0, x, by, s, false, sil); }
  var STAND = 0;
  function sun(x, y, r) { var g = DS.g; g.fillStyle = "#d8442a"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  function hpc(v, m) { var r = m ? v / m : 0; return r > .5 ? ["#8ccc4c", "#3c8a24"] : r > .25 ? ["#ffd860", "#d08a10"] : ["#ff8a60", "#c42a12"]; }
  function gauge(x, y, w, h, v, m, cs) { var g = DS.g, r = Math.max(0, Math.min(1, m ? v / m : 0)); K.well(x, y, w, h, "#4a3420", 2); if (r > 0) { g.fillStyle = K.grad(g, 0, y, 0, y + h, cs); g.fillRect(x + 1, y + 1, Math.max(1, (w - 2) * r), h - 2); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 1, y + 1.4, Math.max(1, (w - 2) * r), 0.9); } }
  function pips(n, m, x, y, c, r) { var g = DS.g; r = r || 3.6; for (var i = 0; i < m; i++) { g.beginPath(); g.arc(x + r + i * (r * 2 + 2), y + r, r, 0, 7); g.fillStyle = i < n ? c : "rgba(120,80,30,.18)"; g.fill(); g.strokeStyle = i < n ? "rgba(40,20,0,.55)" : "rgba(120,80,30,.45)"; g.lineWidth = 0.6; g.stroke(); } }
  // 縦書き（長い音の棒は寝かせる）
  function tate(s, x, y, z, c, lh) { var g = DS.g, a = Array.from(s); lh = lh || z * 1.06; g.font = "900 " + z + MIN; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = c; a.forEach(function (ch, j) { var Y = y + z / 2 + j * lh; if (ch === "ー" || ch === "〜") { g.save(); g.translate(x, Y); g.rotate(Math.PI / 2); g.scale(1, -1); g.fillText(ch, 0, 0); g.restore(); } else g.fillText(ch, x + (/[ゃゅょっャュョッァィゥェォ]/.test(ch) ? z * .1 : 0), Y - (/[ゃゅょっャュョッァィゥェォ]/.test(ch) ? z * .1 : 0)); }); g.textAlign = "left"; g.textBaseline = "top"; }

  // ---- 下の見出し：藍のれん ----
  function noren(cur) {
    var n = TABS.length, w = W / n, g = DS.g; K.put("keru:rod", 0, 211, W, 29, function (g, w, h) { g.fillStyle = "#0c1626"; g.fillRect(0, 0, w, h); });
    TABS.forEach(function (s, i) {
      var on = i === cur, x = i * w; K.put("keru:noren" + (on ? 1 : 0), x, 211, w, 29, function (g, w, h) {
        var b = on ? 28.5 : 26; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 5; g.shadowOffsetY = 2; g.beginPath(); g.moveTo(0.8, 2); g.lineTo(w - 0.8, 2); g.lineTo(w - 1, b - 1); g.quadraticCurveTo(w / 2, b + 1.6, 1, b - 1); g.closePath(); g.fillStyle = K.grad(g, 0, 0, 0, h, on ? ["#fff8e2", "#ecd9ac"] : ["#2f5c96", "#1c3c6c"]); g.fill(); g.shadowColor = "transparent"; g.save(); g.clip();
        g.globalAlpha = 0.1; g.fillStyle = on ? "#7a5020" : "#fff"; for (var k = 0; k < w; k += 1.4) g.fillRect(k, 0, 0.4, h); g.globalAlpha = on ? 0.16 : 0.3; g.fillStyle = "#000"; g.fillRect(0, 3, w, 1.6); g.globalAlpha = 1; if (on) { g.fillStyle = C.shu; g.fillRect(0, b - 4.4, w, 1.4); } g.restore();
      });
      serif(s, x + w / 2, 218, 13, on ? C.shu : "#fdf6e0", "center", w - 7); DS.hit("tab:" + i, x, 211, w, 29);
    });
    K.put("keru:bar", 0, 209, W, 5, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, 0, h, ["#c89050", "#7a4a1c", "#3c200a"]); g.fillRect(0, 0, w, h); });
  }

  // ---- 地図 ----
  var ICON = { v: "#7a4420", V: "#1f4a86", h: "#d07c14", t: "#c2341c", k: "#443a34", c: "#7a2c6c", m: "#2c7038", g: "#8a7440", s: "#1f86a4" };
  function icon(t, x, y, r) {        // 場所の種類を，色と形で
    var g = DS.g, c = ICON[t]; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.fillStyle = "#fff8e4"; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.save(); g.translate(x, y); g.scale(r / 6, r / 6); g.fillStyle = "#fff8e4"; g.beginPath();
    if (t === "h" || t === "m") { g.moveTo(-4, 0); g.lineTo(0, -4); g.lineTo(4, 0); g.lineTo(2.8, 0); g.lineTo(2.8, 3.4); g.lineTo(-2.8, 3.4); g.lineTo(-2.8, 0); g.fill(); if (t === "m") { g.fillStyle = c; g.fillRect(-0.9, 0.8, 1.8, 2.6); } }
    else if (t === "v") { [[-2, -0.4, 0.8], [2, 0.6, 0.8]].forEach(function (q) { g.moveTo(q[0] - 2.6, q[1]); g.lineTo(q[0], q[1] - 2.8); g.lineTo(q[0] + 2.6, q[1]); g.lineTo(q[0] + 1.8, q[1]); g.lineTo(q[0] + 1.8, q[1] + 2.8); g.lineTo(q[0] - 1.8, q[1] + 2.8); g.lineTo(q[0] - 1.8, q[1]); }); g.fill(); }
    else if (t === "V") { g.fillRect(-4, -1, 3, 4.4); g.fillRect(-0.6, -4, 2.6, 7.4); g.fillRect(2.4, -0.4, 1.8, 3.8); }
    else if (t === "t") { g.moveTo(-4.4, -0.6); g.quadraticCurveTo(-1, -1.4, 0, -4.2); g.quadraticCurveTo(1, -1.4, 4.4, -0.6); g.closePath(); g.fill(); g.fillRect(-2.8, 0, 1.4, 3.4); g.fillRect(1.4, 0, 1.4, 3.4); g.fillRect(-1, 0, 2, 1.2); }
    else if (t === "c") { g.fillRect(-3.8, -1.6, 7.6, 5); g.fillRect(-3.8, -3.6, 1.6, 2.4); g.fillRect(-0.8, -3.6, 1.6, 2.4); g.fillRect(2.2, -3.6, 1.6, 2.4); g.fillStyle = c; g.fillRect(-1, 0.8, 2, 2.6); }
    else if (t === "k") { g.arc(0, 1, 3.6, Math.PI, 0); g.lineTo(3.6, 3.2); g.lineTo(-3.6, 3.2); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(0, 1.8, 1.8, Math.PI, 0); g.lineTo(1.8, 3.2); g.lineTo(-1.8, 3.2); g.fill(); }
    else { g.arc(0, 0, 2.2, 0, 7); g.fill(); }
    g.restore();
  }
  function dirText(dx, dy) { var s = ""; if (DS.lang !== "ja") return ((dy ? (dy < 0 ? "N" : "S") + Math.abs(dy) : "") + (dx ? (dy ? " " : "") + (dx < 0 ? "W" : "E") + Math.abs(dx) : "")) || "Here"; if (dy) s += (dy < 0 ? "北" : "南") + Math.abs(dy); if (dx) s += (s ? "・" : "") + (dx < 0 ? "西" : "東") + Math.abs(dx); return s || "ここ"; }
  function arrow(cx, cy, dx, dy, r, c, e) { var a = Math.atan2(dy, dx), g = DS.g; g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); g.moveTo(r, 0); g.lineTo(0, -r * .8); g.lineTo(0, -r * .32); g.lineTo(-r * .9, -r * .32); g.lineTo(-r * .9, r * .32); g.lineTo(0, r * .32); g.lineTo(0, r * .8); g.closePath(); if (e) { g.strokeStyle = e; g.lineWidth = Math.max(2, r / 3.4); g.lineJoin = "round"; g.stroke(); } g.fillStyle = c; g.fill(); g.restore(); }
  // 立て札は絵で見えるので印を付けない（ふれれば読める）．ヒミツの地点は，見つけた物だけ（「ヒミツ みせる」で，中身のある物を全部）
  function shown(p) { if (p.t !== "s" || F && F.tgt === p.k || been(p.k)) return true; return S.opt.mark === 2 && (G.SPOT[+p.k.slice(1)] || ["", ""])[1] !== ""; }
  // ---- 道のり：地形の番号だけから，歩いて行けるいちばん短い道を探す（通れる地形は verify_route.py で確かめた）．村や家の戸口は，めざす所だけを通す ----
  var WALK = [1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1], DOOR = null, RT = { k: "" };
  function field_(k) {                // めざす所 k からの歩数の表
    if (RT.k === k) return RT.d; if (!DOOR) { DOOR = {}; PL.forEach(function (p) { if (p.t !== "g" && p.t !== "s") DOOR[p.y * 128 + p.x] = p.k; }); PL.forEach(function (p) { if (p.t === "V" || p.t === "m") DOOR[p.y * 128 + p.x + 1] = p.k; }); D.gate.forEach(function (p, i) { if (i < 8) DOOR[p[1] * 128 + p[0]] = i ? "c" + (i - 1) : "x"; }); }      // 門の前（通ると門番が出る）と，わがやの南の腕だめしの所も，よけて通る
    var p = PK[k], d = new Int16Array(16384).fill(-1), q = [], h = 0, i, n; if (p.y > 127 || p.x > 127) { RT = { k: k, d: null }; return null; }
    for (i in DOOR) if (DOOR[i] === k) { d[i] = 0; q.push(+i); } if (!q.length) { n = p.y * 128 + p.x; if (WALK[terr(p.x, p.y)]) { d[n] = 0; q.push(n); } else [[0, 1], [1, 0], [-1, 0], [0, -1]].forEach(function (v) { var x = p.x + v[0], y = p.y + v[1]; if (x >= 0 && y >= 0 && x < 128 && y < 128 && WALK[terr(x, y)] && !DOOR[y * 128 + x]) { d[y * 128 + x] = 0; q.push(y * 128 + x); } }); }
    while (h < q.length) { i = q[h++]; if (d[i] > 0 && DOOR[i]) continue; var x = i & 127, y = i >> 7; for (n = 0; n < 4; n++) { var X = x + (n === 0) - (n === 1), Y = y + (n === 2) - (n === 3), j = Y * 128 + X; if (X < 0 || Y < 0 || X > 127 || Y > 127 || d[j] >= 0 || !WALK[terr(X, Y)]) continue; d[j] = d[i] + 1; q.push(j); } }
    RT = { k: k, d: d }; return d;
  }
  function path(k, px, py) {          // [[x, y]…]．道が無ければ null
    var d = field_(k), i = py * 128 + px, L = [[px, py]], n; if (!d || px > 127 || py > 127) return null; if (d[i] < 0) return null;
    while (d[i] > 0) { var b = -1; for (n = 0; n < 4; n++) { var X = (i & 127) + (n === 0) - (n === 1), Y = (i >> 7) + (n === 2) - (n === 3), j = Y * 128 + X; if (X >= 0 && Y >= 0 && X < 128 && Y < 128 && d[j] === d[i] - 1 && (!DOOR[j] || d[j] === 0)) { if (b < 0) b = j; if (L.length > 1 && j - i === i - (L[L.length - 2][1] * 128 + L[L.length - 2][0])) b = j; } } if (b < 0) return null; i = b; L.push([i & 127, i >> 7]); } return L;
  }
  function wayText(k) { var p = PK[k], w = path(k, last.x, last.y); return (DS.V.kinto ? "" : w ? (w.length < 2 ? "" : "歩いて " + (w.length - 1) + "歩") : "") || dirText(p.x - last.x, p.y - last.y); }
  function route(L, pos, s) { if (!L || L.length < 2) return; var g = DS.g, i, c; g.lineCap = "round"; g.lineJoin = "round"; [["rgba(255,248,226,.9)", 5], [C.shu, 2.6]].forEach(function (q, k) { g.strokeStyle = q[0]; g.lineWidth = q[1]; if (k) { g.setLineDash([0.1, 5.2]); g.lineDashOffset = -(DS.tick * .4 % 5.3); } g.beginPath(); for (i = 0; i < L.length; i++) { c = pos(L[i][0], L[i][1]); if (i) g.lineTo(c[0], c[1]); else g.moveTo(c[0], c[1]); } g.stroke(); }); g.setLineDash([]); g.lineCap = "butt"; }
  function terr(x, y) { return y < 128 && x < 128 ? parseInt(D.terr[y * 128 + x], 16) : 3; }
  function landInfo(x, y) { var t = terr(x, y), L = G.LAND[t] || (t >= 4 && t <= 8 ? [-1, "やま"] : [-1, ""]), i = L[0]; if (t === 0 && D.obj[x + "," + y]) return { n: "入口", i: -1 }; if (x >= 41 && x < 45 && y >= 39 && y < 46) i = -1; return { n: L[1], i: i }; }
  var last = { x: 42, y: 42 }, cam = null, PRI = { m: 0, c: 1, V: 2, t: 3, k: 4, v: 5, h: 6, s: 7 }, ROW = { h19: 1, h20: 1, h22: 1, h24: 1 };
  function hit2(r, L) { for (var i = 0; i < L.length; i++) { var u = L[i]; if (r[0] < u[0] + u[2] && r[0] + r[2] > u[0] && r[1] < u[1] + u[3] && r[1] + r[3] > u[1]) return true; } return false; }
  // 名前の札を，ほかの札・印・主人公と重ならない所に置く．near のときは中身も 2 行目に書く
  function signs(L, used, near) {
    var g = DS.g, miss = [], put = [], marks = L.map(function (q) { return [q.x - 5, q.y - 5, 10, 10]; });
    L.forEach(function (q, n) {
      if (q.p.k in ROW) return; var nm = q.p.k === "h21" ? "やしきまち" : pname(q.p.k).replace(/（.*/, ""), z = near ? 10.5 : 9.5, sub2 = near && q.p.t !== "s" ? gist(q.p.k) : "", big = q.p.t === "c" || q.p.t === "V" || q.p.t === "m" || q.tg, w = Math.min(112, serifW(nm, z)) + 7, w2 = sub2 ? Math.min(150, K.fitw(sub2, 8.5)) + 8 : 0; if (w2 > w) w = w2;
      var h = sub2 ? 24 : 13, o = 6.5, best = null, two_ = null, c = [[-w / 2, o], [-w / 2, -h - o], [o + .5, -h / 2], [-w - o - .5, -h / 2], [-8, o], [-w + 8, o], [-8, -h - o], [-w + 8, -h - o], [o, 2], [o, -h - 2], [-w - o, 2], [-w - o, -h - 2], [-w / 2, 17], [-w / 2, -h - 17], [12, 8], [12, -h - 8], [-w - 12, 8], [-w - 12, -h - 8], [20, 14], [20, -h - 14], [-w - 20, 14], [-w - 20, -h - 14], [-w / 2, 28], [-w / 2, -h - 28], [24, -h / 2], [-w - 24, -h / 2]], others = marks.filter(function (_, i) { return i !== n; });
      for (var i = 0; i < c.length && !best; i++) { var x = Math.max(2, Math.min(W - 2 - w, q.x + c[i][0])), r = [x, q.y + c[i][1], w, h]; if (r[1] < 2 || r[1] + h > BOTM || Math.abs(x - q.x - c[i][0]) > w * .6) continue; if (!hit2(r, used) && !hit2(r, others)) best = r; }
      if (!best && sub2) { sub2 = ""; h = 13; w = Math.min(112, serifW(nm, z)) + 7; c = [[-w / 2, o], [-w / 2, -h - o], [o + .5, -h / 2], [-w - o - .5, -h / 2]]; for (i = 0; i < 4 && !best; i++) { r = [Math.max(2, Math.min(W - 2 - w, q.x + c[i][0])), q.y + c[i][1], w, h]; if (r[1] >= 2 && r[1] + h <= BOTM && !hit2(r, used) && !hit2(r, others)) best = r; } }
      function rings() { for (var R1 = 22; !best && R1 <= 46; R1 += 8) for (i = 0; i < 16 && !best; i++) { var an = (i & 1 ? -1 : 1) * (i + 1 >> 1) * .3927, rx = q.x + (q.x < 160 ? 1 : -1) * Math.cos(an) * (R1 + w / 3) - w / 2, ry = q.y + Math.sin(an) * R1 - h / 2; r = [Math.max(2, Math.min(W - 2 - w, rx)), ry, w, h]; if (r[1] >= 2 && r[1] + h <= BOTM && !hit2(r, used) && !hit2(r, marks)) best = r; } }
      rings(); if (!best && DS.tr(nm).length > 6) {          // それでも置けない長い名前は，2 行に折る
        var N = DS.tr(nm), cu = Math.ceil(N.length / 2); if (N.indexOf(" ") > 0) cu = N.split(" ").reduce(function (m, _, k, A) { var l = A.slice(0, k + 1).join(" ").length; return l < N.length && Math.abs(l - N.length / 2) < Math.abs(m - N.length / 2) ? l : m; }, 0) || cu; two_ = [N.slice(0, cu), N.slice(cu).trim()]; z = 9; h = 22; w = Math.max(serifW(two_[0], z), serifW(two_[1], z)) + 7; [[-w / 2, o], [-w / 2, -h - o], [o + .5, -h / 2], [-w - o - .5, -h / 2]].forEach(function (c) { var r = [Math.max(2, Math.min(W - 2 - w, q.x + c[0])), q.y + c[1], w, h]; if (!best && r[1] >= 2 && r[1] + h <= BOTM && !hit2(r, used) && !hit2(r, others)) best = r; }); rings();
      }
      if (!best) { miss.push(q.p.k); return; } used.push(best); r = best; put.push([q, r, nm, z, sub2, big, two_]);
    });
    put.forEach(function (u) { var q = u[0], r = u[1], ex = Math.max(r[0], Math.min(r[0] + r[2], q.x)), ey = Math.max(r[1], Math.min(r[1] + r[3], q.y)); if (Math.hypot(ex - q.x, ey - q.y) > 8) { g.strokeStyle = "#fff6dc"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(ex, ey); g.stroke(); g.strokeStyle = ICON[q.p.t]; g.lineWidth = 1.2; g.stroke(); } });
    L.slice().reverse().forEach(function (q) { icon(q.p.t, q.x, q.y, 4.6); });
    put.forEach(function (u) {
      var q = u[0], r = u[1], big = u[5]; K.rr(g, r[0], r[1] + 1, r[2], r[3], 2); g.fillStyle = "rgba(20,10,0,.4)"; g.fill(); K.rr(g, r[0], r[1], r[2], r[3], 2); g.fillStyle = q.tg ? C.shu : big ? ICON[q.p.t] : "#fff6dc"; g.fill(); if (!big) { g.strokeStyle = ICON[q.p.t]; g.lineWidth = 0.7; g.stroke(); }
      if (u[6]) u[6].forEach(function (l, k) { serif(l, r[0] + r[2] / 2, r[1] + 1 + k * 10, 9, big ? "#fff8e4" : C.ink, "center", r[2] - 5); }); else serif(u[2], r[0] + r[2] / 2, r[1] + 1.2, u[3], big ? "#fff8e4" : C.ink, "center", r[2] - 5); if (u[4]) tx(u[4], r[0] + r[2] / 2, r[1] + 13.4, 8.5, big ? "#ffeec4" : "#6a4a24", "center", r[2] - 5); DS.hit("p:" + q.p.k, r[0], r[1], r[2], r[3]);
    }); return miss;
  }
  var BOTM = 194, SC = [32 / 3, 16 / 3, 640 / 384];
  function drawMap(V) {
    var g = DS.g, im = DS.img.ezu; if (inQuest(V) && V.pos_x < 128 && V.pos_y < 256) last = { x: V.pos_x, y: V.pos_y }; var px = last.x, py = last.y; anyFile(); if (F.tgt && !PK[F.tgt]) F.tgt = null;
    if (zoom === 2) return whole(V, px, py);
    var s = SC[zoom], vh = 210, vw = W / s, vr = vh / s, cx = look ? look.x : px, cy = look ? look.y : py; if (!cam || cam.s !== s || Math.abs(cam.x - cx) + Math.abs(cam.y - cy) > 30) cam = { x: cx, y: cy, s: s, px: px, py: py };
    cam.x += (cx - cam.x) * .35; cam.y += (cy - cam.y) * .35; if (Math.abs(cam.px - px) + Math.abs(cam.py - py) > 4) { cam.px = px; cam.py = py; } cam.px += (px - cam.px) * .45; cam.py += (py - cam.py) * .45;
    var sx = Math.max(0, Math.min(128 - vw, cam.x + .5 - vw / 2)), sy = Math.max(0, Math.min(128 - vr, cam.y + .5 - vr / 2 + .4)); sx = Math.round(sx * s * 3) / s / 3; sy = Math.round(sy * s * 3) / s / 3;
    g.imageSmoothingEnabled = false; if (im && im.width) g.drawImage(im, sx * 16, sy * 16, vw * 16, vr * 16, 0, 0, W, vh); var pos = function (x, y) { return [(x + .5 - sx) * s, (y + .5 - sy) * s]; }; drawMap.v = { sx: sx, sy: sy, s: s }; DS.hit("map", 0, 0, W, 194);
    K.put("keru:vig", 0, 0, W, vh, function (g, w, h) { g.fillStyle = K.rad(g, w / 2, h / 2, 110, 205, ["rgba(90,50,10,0)", "rgba(70,36,6,.42)"]); g.fillRect(0, 0, w, h); });
    var way = F.tgt && !V.kinto ? path(F.tgt, px, py) : null, tp = F.tgt && PK[F.tgt], me = pos(cam.px, cam.py), used = [[me[0] - 10, me[1] - 13, 20, 21]], L = []; if (S.opt.line) coach(V, pos); if (way) route(way, pos, s);
    used.push([232, 0, 88, 25]); if (!card) used.push([0, 88, 12, 30], [308, 88, 12, 30], [185, 0, 30, 11], [185, 183, 30, 11]); if (look) used.push([262, 22, 58, 22]); if (tp && !card) used.push([0, 0, 182, 40]); if (tag(V, true)) used.push([0, 176, 172, 20]); if (msgT > 0) used.push([0, 22, W, 32]); if (card) used.push([0, 138, W, 72]);
    var ar = null; if (tp) { var tc = pos(tp.x, tp.y), out = tc[0] < 8 || tc[0] > W - 8 || tc[1] < 8 || tc[1] > 188; if (out && !look) { var a = Math.atan2(tc[1] - me[1], tc[0] - me[0]), kk = 34 + K.pulse(14) * 5; ar = [me[0] + Math.cos(a) * kk, me[1] + Math.sin(a) * kk, Math.cos(a), Math.sin(a)]; used.push([me[0] + ar[2] * 36 - 14, me[1] + ar[3] * 36 - 14, 28, 28]); } }
    PL.forEach(function (p) { if (!shown(p) || p.t === "g") return; var c = pos(p.x + (p.t === "V" || p.t === "m" ? .5 : 0), p.y); if (c[0] < 3 || c[1] < 3 || c[0] > W - 3 || c[1] > (card ? 134 : 190)) return; L.push({ p: p, x: c[0], y: c[1], tg: F.tgt === p.k, d: Math.abs(p.x - px) + Math.abs(p.y - py) }); });
    L.sort(function (a, b) { return (b.tg - a.tg) || (PRI[a.p.t] - PRI[b.p.t]) || a.d - b.d; }); drawMap.miss = signs(L, used, zoom === 0); drawMap.n = L.length;
    F.pins.forEach(function (p) { var c = pos(p.x, p.y); pin(p, c[0], c[1]); });
    if (card && !PK[card]) { var pc = card.split(","), cc = pos(+pc[0], +pc[1]); g.strokeStyle = "#fff8e4"; g.lineWidth = 3; g.strokeRect(cc[0] - s / 2 - 1, cc[1] - s / 2 - 1, s + 2, s + 2); g.strokeStyle = C.shu; g.lineWidth = 1.4; g.strokeRect(cc[0] - s / 2 - 1, cc[1] - s / 2 - 1, s + 2, s + 2); } else if (card) { cc = pos(PK[card].x, PK[card].y); ring(cc[0], cc[1], 10); }
    if (tp && !out) ring(tc[0], tc[1], 9 + K.pulse(18) * 4); if (ar) arrow(ar[0], ar[1], ar[2], ar[3], 13, C.shu, "#fff8e4");
    if (py > 127) me[1] = Math.min(me[1], 178);      // キントウンで出られる，地図の外の海（Y＝128〜255）：南の端に立たせ，端からの歩数を下の帯に出す
    hero(me[0], me[1], V, 1.3333);
    if (!card) [["pan:-1,0", 0, 88, 12, 30, -1, 0], ["pan:1,0", 308, 88, 12, 30, 1, 0], ["pan:0,-1", 185, 0, 30, 11, 0, -1], ["pan:0,1", 185, 183, 30, 11, 0, 1]].forEach(function (a) { K.rr(g, a[1], a[2], a[3], a[4], 4); g.fillStyle = "rgba(255,246,220,.82)"; g.fill(); arrow(a[1] + a[3] / 2 - a[5], a[2] + a[4] / 2 - a[6], a[5], a[6], 4.6, C.wood); DS.hit(a[0], a[1] - 6, a[2] - 6, a[3] + 12, a[4] + 12); });
    seg(); if (look) fuda("me", 264, 24, 53, 18, "ここへ", 1, 10.5); if (tp && !card) goalBox(V, tp, way, px, py); if (card) cardBox(V); else { tag(V); land(V, px, py); }
  }
  function ring(x, y, r) { var g = DS.g; g.strokeStyle = "#fff8e4"; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.strokeStyle = C.shu; g.lineWidth = 2; g.stroke(); }
  function hero(x, y, V, s) { var g = DS.g, n = "walk" + (V.face >> 3 & 3), p = K.pulse(24); g.strokeStyle = "rgba(255,248,226," + (.9 - p * .6) + ")"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y + 1, 10 + p * 7, 0, 7); g.stroke(); g.fillStyle = "rgba(20,10,0,.35)"; g.beginPath(); g.ellipse(x, y + 7, 8, 3, 0, 0, 7); g.fill(); K.sticker(n, x, y - 3, s, { edge: 1.4, flat: true }); }
  function seg() { ["ちかく", "ひろく", "全体"].forEach(function (s, i) { var x = 234 + i * 28, g = DS.g, on = i === zoom; K.card(x, 3, 27, 18, { c: on ? "#e0502c" : "#f0d49a", c2: on ? "#a8240e" : "#cfa25c", line: on ? "#5c1206" : "#6a4216", r: 3, key: "seg" }); tx(s, x + 13.5, 7.4, 9, on ? "#fff6dc" : "#3a200c", "center", 24, true); DS.hit("zm:" + i, x, 0, 28, 24); }); }
  // めざす所の札：矢印，名前，道のり
  function goalBox(V, p, way, px, py) {
    var g = DS.g, dx = p.x - px, dy = p.y - py; sheet(3, 3, 176, 35, "goal", { line: C.shu, lw: 1.4 }); g.fillStyle = C.shu; g.beginPath(); g.arc(20, 20.5, 13, 0, 7); g.fill(); var nx = dx, ny = dy; if (way && way.length > 1) { var q = way[Math.min(way.length - 1, 5)]; nx = q[0] - px; ny = q[1] - py; } if (nx || ny) arrow(20, 20.5, nx, ny, 9, "#fff8e4"); else serif("着", 20, 13, 13, "#fff8e4", "center", 22);
    serif(pname(p.k), 38, 6, 13, C.ink, "left", 118); if (way && way.length > 1) { tx("あと", 38, 23.5, 9.5, C.sub, "left", 22); K.num(way.length - 1, 62, 23, 1.333, C.shu); var w = String(way.length - 1).length * 10.7; tx("歩", 64 + w, 23, 10, C.ink, "left", 24, true); tx(dirText(dx, dy), 157, 24, 9, C.sub, "right", 78 - w); } else tx(dirText(dx, dy) + (dx || dy ? "　の 方角" : ""), 38, 23, 11, C.shu, "left", 108, true);
    DS.hit("p:" + p.k, 3, 3, 152, 35); K.btn("untgt", 160, 10, 16, 20, "×", false, { c: "#f0d49a", c2: "#cfa25c", line: "#6a4216", ink: "#3a200c", z: 12 }); DS.hit("untgt", 156, 3, 26, 35);
  }
  // 持ち物の札：届け先が分かる物なら，ふれるだけで そこを めざす
  function carry(it) { var U = it > 1 ? uses(it) : [], b = null, bd = 1e9; U.forEach(function (u) { var p = PK[u.at], d = Math.abs(p.x - last.x) + Math.abs(p.y - last.y) - (u.g < 0 ? 500 : 0); if (d < bd) { bd = d; b = u; } }); return b; }
  function tag(V, ask) {
    if (!inQuest(V) || !V.item || card) return false; var u = carry(V.item); if (ask) return true; var on = u && F.tgt !== u.at, w = on ? 168 : 100, g = DS.g; sheet(3, 178, w, 16, "tag", { line: "#6a4216" }); tx("持ち物", 8, 181, 9, C.sub, "left", 30); serif(item(V.item), 40, 180, 10.5, C.ink, "left", on ? 62 : 58); if (!on) { DS.hit("errand", 3, 175, w, 20); return true; }
    K.btn("goal:" + u.at, 105, 179.5, 63, 13, "届け先へ", false, { c: "#e0502c", c2: "#a8240e", line: "#5c1206", ink: "#fff6dc", z: 9.5 }); DS.hit("goal:" + u.at, 104, 174, 68, 22); DS.hit("errand", 3, 174, 100, 22); return true;
  }
  var PINS = ["#c2341c", "#3a8a34", "#1f86a4", "#d08a10"], PINN = ["！ きけん", "◎ また来る", "？ しらべる", "★ だいじ"];
  function pin(p, x, y) { var g = DS.g; x = Math.round(x); y = Math.round(y); g.fillStyle = "#fff8e4"; g.fillRect(x - 2, y - 15, 14, 11); g.fillRect(x - 2, y - 15, 4, 17); g.fillStyle = "#3a200c"; g.fillRect(x - 1, y - 14, 2, 15); g.fillStyle = PINS[p.c]; g.beginPath(); g.moveTo(x + 1, y - 14); g.lineTo(x + 11, y - 14); g.lineTo(x + 8, y - 10); g.lineTo(x + 11, y - 6); g.lineTo(x + 1, y - 6); g.fill(); }
  // うまや（馬車）の道：どこの村・町のうまやからでも，行ったことのある町と わがやへ 行ける．$75 のビット
  function coach(V, pos) {
    var g = DS.g, L = [PK.m]; for (var i = 0; i < 7; i++) if (V.towns >> i & 1) L.push(PK["v" + (26 + i)]);
    L.forEach(function (p) { var o = pos(last.x, last.y), r = pos(p.x, p.y); [["rgba(255,248,226,.85)", 3], [C.ai, 1.4]].forEach(function (q, k) { g.strokeStyle = q[0]; g.lineWidth = q[1]; if (k) g.setLineDash([5, 3]); g.beginPath(); g.moveTo(o[0], o[1]); g.quadraticCurveTo((o[0] + r[0]) / 2, (o[1] + r[1]) / 2 - 16, r[0], r[1]); g.stroke(); }); g.setLineDash([]); });
  }
  function land(V, x, y) {          // 下の帯：いまの地形，出る相手，体力の上がりやすさ
    var g = DS.g, L = landInfo(x, y); K.put("keru:land", 0, 193, W, 17, function (g, w, h) { K.paint.paper(g, w, h, { c: "#f6ead0", c2: "#ead8ae", flat: true, stain: "#c09858" }); g.fillStyle = "#6a4216"; g.fillRect(0, 0, w, 1); });
    if (inQuest(V)) { tx("体力", 6, 196.5, 10, C.sub, "left", 24); K.num(V.hp_max, 31, 197, 1.333, C.shu); } if (inQuest(V)) rect(68, 196, 0.7, 12, C.line); serif(L.n, inQuest(V) ? 74 : 8, 195.6, 11, C.ink, "left", 66);
    if (y > 127) { tx("地図の外の海　南の端から " + (y - 127) + " 歩", 312, 197, 10, C.shu, "right", 190); return; }
    if (L.i < 0) { tx("ここでは 相手は 出ない", 312, 197, 10, C.sub, "right", 160); return; }
    var up = 256 - D.enc[1][L.i], mx = V.hp_max >= 999, w = up > 200 ? "◎" : up > 90 ? "○" : "△"; tx(foeBy("f", L.i)[0].replace(/ /g, "") + "　" + (D.enc[0][L.i] + 1) + "歩に 1回", 144, 197, 10, C.ink, "left", 92, true); tx(mx ? "体力は いっぱい" : "勝つと体力 " + w, 314, 197, 10, mx ? C.sub : up > 200 ? C.shu : C.ink, "right", 74, up > 200);
  }
  function whole(V, px, py) {
    var g = DS.g, sm = DS.img.ezu_s, k = SC[2], x0 = 3, y0 = -1.7; cover(); if (sm && sm.width) { g.save(); g.beginPath(); g.rect(3, 0, 211, 210); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(sm, x0, y0, 213.334, 213.334); g.restore(); } K.put("keru:frame", 0, 0, 218, 210, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, w, 0, ["#7a4a1c", "#c89050"]); g.fillRect(0, 0, 3, h); g.fillRect(214, 0, 3, h); });
    var pos = function (x, y) { return [x0 + (x + .5) * k, y0 + (y + .5) * k]; }, way = F.tgt && !V.kinto ? path(F.tgt, px, py) : null, me = pos(px, py), used = [[me[0] - 9, me[1] - 10, 18, 18], [214, 0, 200, 240]], L = []; DS.hit("map", 0, 0, 214, 210); if (S.opt.line) coach(V, pos); if (way) route(way, pos, k); if (card) used.push([0, 138, W, 72]);
    PL.forEach(function (p) { if (!shown(p) || p.t === "g" || p.y > 127) return; var c = pos(p.x, p.y); L.push({ p: p, x: c[0], y: c[1], tg: F.tgt === p.k, d: 0 }); }); L.sort(function (a, b) { return (b.tg - a.tg) || PRI[a.p.t] - PRI[b.p.t]; });
    L.slice().reverse().forEach(function (q) { icon(q.p.t, q.x, q.y, "cVtm".indexOf(q.p.t) >= 0 ? 4.4 : 2.9); });
    var BIG = L.filter(function (q) { return q.tg || "cVtm".indexOf(q.p.t) >= 0; }), marks = BIG.map(function (q) { return [q.x - 4, q.y - 4, 8, 8]; });
    BIG.forEach(function (q, n) { var nm = pname(q.p.k), z = 9, w = Math.min(70, serifW(nm, z)) + 4, c = [[-w / 2, 4], [-w / 2, -14], [5, -5], [-w - 5, -5]], o = marks.filter(function (_, i) { return i !== n; }); for (var i = 0; i < 4; i++) { var r = [Math.max(4, Math.min(212 - w, q.x + c[i][0])), q.y + c[i][1], w, 10.5]; if (r[1] < 1 || r[1] > 198 || hit2(r, used) || hit2(r, o)) continue; used.push(r); serif(nm, r[0] + w / 2, r[1], z, q.tg ? C.shu : ICON[q.p.t], "center", w - 2, "#fff8e4", 2.8); break; } });
    F.pins.forEach(function (p) { var c = pos(p.x, p.y); pin(p, c[0], c[1]); }); if (F.tgt) { var t = pos(PK[F.tgt].x, PK[F.tgt].y); ring(t[0], t[1], 6 + K.pulse(18) * 4); } if (py > 127) me[1] = Math.min(me[1], 186); hero(me[0], me[1], V, 1);
    sheet(219, 24, 98, 184, "side"); seg(); serif("道中絵図", 268, 28, 14, C.shu, "center", 90); rule(225, 45, 86);
    ["v", "V", "h", "t", "k", "c", "m", "s"].forEach(function (c, i) { var lx = 230 + (i & 1) * 45, ly = 55 + (i >> 1) * 15; icon(c, lx, ly, 5); tx(c === "s" ? "ヒミツ" : KIND[c], lx + 8, ly - (DS.lang === "ja" ? 5.4 : 4.6), DS.lang === "ja" ? 10 : 8.6, C.ink, "left", 31); });
    rule(225, 112, 86); fuda("mark", 224, 117, 88, 19, S.opt.mark === 2 ? "ヒミツ みせる" : "ヒミツ かくす", 0, 10.5); fuda("line", 224, 139, 88, 19, "うまやの道 " + (S.opt.line ? "あり" : "なし"), 0, 10.5); rule(225, 163, 86);
    if (F.tgt) { tx("めざす", 225, 166, 9, C.sub, "left", 40); serif(pname(F.tgt), 268, 177, 12, C.ink, "center", 86); tx(wayText(F.tgt), 268, 192, 10.5, C.shu, "center", 86, true); } else DS.sysWrap("ふれた所を 大きく見る", 225, 168, 88, 10, C.sub, 13);
    if (card) cardBox(V);
  }
  function faceOf(k) { var t = k[0], i = +k.slice(1); return t === "h" ? D.face.h[i] : t === "k" ? D.face.k[i] : t === "v" ? D.face.p[i] : t === "t" ? 4 : t === "c" ? 18 : t === "m" ? 2 : -1; }
  function cardBox(V) {
    var y = 140, p = PK[card], x, yy, g = DS.g; sheet(3, y, 314, 68, "card", { line: "#6a4216", lw: 1.2 });
    if (p) {
      x = p.x; yy = p.y; var b = been(p.k), fc = faceOf(p.k); if (fc >= 0) portrait(fc, 8, y + 4, 44, 60, .8333); else { g.save(); K.rr(g, 8, y + 4, 44, 60, 2); g.clip(); g.imageSmoothingEnabled = false; if (DS.img.ezu && DS.img.ezu.width) g.drawImage(DS.img.ezu, x * 16 - 25, yy * 16 - 37, 66, 90, 8, y + 4, 44, 60); g.restore(); }
      icon(p.t, 63, y + 13, 6); serif(pname(p.k), 73, y + 5, 15, C.ink, "left", 150); tx(p.t === "s" && !b && S.opt.mark !== 2 ? KIND.s : gist(p.k), 58, y + 25, 11, C.ink, "left", 252); tx(wayText(p.k), 310, y + 8, 11, C.shu, "right", 84, true);
      fuda("goal:" + p.k, 58, y + 42, 96, 21, F.tgt === p.k ? "めざすのを やめる" : "ここを めざす", F.tgt === p.k ? 0 : 1); if (b && b.m.length) fuda("read:" + p.k, 158, y + 42, 80, 21, "聞いた話"); fuda("close", 256, y + 42, 54, 21, "とじる");
    } else { var c = card.split(","); x = +c[0]; yy = +c[1]; serif("印を おく", 12, y + 6, 14, C.shu, "left", 110); tx(landInfo(x, yy).n, 236, y + 9, 10, C.sub, "right", 80); tx(dirText(x - last.x, yy - last.y), 306, y + 9, 10, C.shu, "right", 66, true); PINN.forEach(function (n, i) { fuda("pin:" + i, 10 + i * 75, y + 25, 72, 17, "", 0); pin({ c: i }, 17 + i * 75, y + 40); tx(n.slice(2), 32 + i * 75, y + 28.5, 10, C.ink, "left", 46, true); }); if (pinAt(x, yy) >= 0) fuda("pin:-1", 196, y + 46, 56, 18, "けす"); fuda("close", 256, y + 46, 54, 18, "とじる"); }
  }
  function pinAt(x, y) { for (var i = 0; i < F.pins.length; i++) if (F.pins[i].x === x && F.pins[i].y === y) return i; return -1; }
  function newBox() { DS.g.fillStyle = "rgba(10,16,30,.6)"; DS.g.fillRect(0, 0, W, 210); sheet(20, 56, 280, 96, "new", { line: C.shu, lw: 1.6 }); serif("あたらしい 旅の はじまりですね", W / 2, 66, 16, C.shu, "center", 260); tx("前の旅の 記録（地図・手帳・図鑑）を どうしますか", W / 2, 90, 11, C.ink, "center", 260); fuda("new:1", 34, 114, 120, 26, "はじめから つける", 1); fuda("new:0", 166, 114, 120, 26, "つづけて つける"); }

  // ---- お使い帳 ----
  var SUB = [["お使い", "目標", "聞いた話", "絵巻"], ["いま", "育ち", "道のり"]], eU = 0;
  function ready(x, V) { return x.need.every(function (n) { return n[0](V); }); }
  function qlist(V) {
    var L = G.QUEST.slice(), sc = function (x) { return x.done(V) ? 2 : ready(x, V) ? 0 : 1; }; L.forEach(function (x, i) { x._i = i; }); return L.sort(function (a, b) { return sc(a) - sc(b) || a._i - b._i; });
  }
  function drawNote(V) {
    anyFile(); if (detail && detail[0] === "q") return questPage(V, quest_(detail.slice(1))); if (detail && detail[0] === "r") return readPage(detail.slice(1));
    if (sub === 3) return scroll(V); page_("お使い帳", SUB[0], sub); [errands, goals, talks][sub](V);
  }
  function row(i, y, h) { if (i & 1) rect(10, y, 300, h, "rgba(160,110,40,.12)"); rule(10, y + h - .5, 300); }
  function goals(V) {
    var L = qlist(V), per = 7, dn = L.filter(function (x) { return x.done(V); }).length, g = DS.g; page = Math.max(0, Math.min(page, Math.ceil(L.length / per) - 1)); L.slice(page * per, page * per + per).forEach(function (x, i) {
      var y = 33 + i * 21.5, d = x.done(V), r = ready(x, V); row(i, y, 21.5); K.rr(g, 13, y + 4, 34, 14, 2); g.fillStyle = { "てら": "#c2341c", "ワザ": "#1f4270", "しろ": "#7a2c6c", "ちから": "#a86c08", "からだ": "#3a6a2c" }[x.cat]; g.fill(); tx(x.cat, 30, y + 6, 9.5, C.cream, "center", 30, true);
      serif(known(x) ? x.name : "？？？", 54, y + 3.4, 13, d ? C.sub : r ? C.ink : C.pale, "left", 170); if (d) K.stamp("済", 270, y + 11, 9, C.shu, -.15, 9); else tx(r ? "いま できる" : "まだ はやい", 288, y + 5.4, 10.5, r ? C.shu : C.pale, "right", 70, r); tx("›", 302, y + 1, 16, C.wood, "center", 12, true); DS.hit("q:" + x.id, 10, y, 300, 21.5);
    });
    tx("できた", 14, 191, 11, C.sub, "left", 40); K.num(dn + "/" + L.length, 54, 189, 1.667, C.shu); pager(L.length, per, 187);
  }
  // 名前を出してよいか：できた・ヒントを見た・そこへ行った・ヒミツを見せる設定，寺と城は町の人も話すので はじめから
  function known(x) { return x.cat === "てら" || x.cat === "しろ" || x.cat === "からだ" && x.id !== "kin" || F.hint[x.id] || been(x.at) || S.opt.mark === 2 || x.done(DS.V); }
  function questPage(V, x) {
    var h = F.hint[x.id] || 0, d = x.done(V), r = ready(x, V), y = 38, open = h > 1 || been(x.at) || d; back(known(x) ? x.name : "？？？（" + x.cat + "）", d ? C.green : C.shu); if (d) K.stamp("済", 294, 20, 11, C.shu, -.15, 11); else tx(r ? "いま できる" : "まだ はやい", 306, 13, 11, r ? C.shu : C.sub, "right", 70, true);
    if (open) portrait(x.face, 244, 38, 64, 82, 1.1667); else { sheet(244, 38, 64, 82, "pt?", { c: "#d8c79c", c2: "#c4ae7c", flat: true }); serif("？", 276, 58, 34, C.pale, "center", 60); }
    if (x.need.length) { tx("いるもの", 14, y + 1, 10, C.sub, "left", 40); x.need.forEach(function (n, i) { var ok = n[0](V); tx((ok ? "○ " : "× ") + n[1], 58 + i % 2 * 92, y + (i >> 1) * 14, 10.5, ok ? C.green : C.shu, "left", 90, true); }); y += 5 + 14 * Math.ceil(x.need.length / 2); }
    for (var i = 0; i < 3; i++) { if (i < h || d) { K.tag("ヒント " + (i + 1), 14, y, { z: 9, w: 44, bg: C.ai }); y += 17; y += DS.sysWrap(x.h[i], 14, y, y < 118 ? 222 : 292, 11, C.ink, 14) * 14 + 4; } else { fuda("hint:" + x.id, 14, y + 1, 136, 21, i ? "ヒント " + (i + 1) + "を みる" : "ヒントを みる"); break; } }
    if (x.at) fuda("goal:" + x.at, 196, 184, 112, 21, F.tgt === x.at ? "めざすのを やめる" : open ? "地図で めざす" : "方角だけ きく", F.tgt === x.at ? 0 : 1);
  }
  function uses(it) { return G.TRADE.filter(function (t) { return t.n.indexOf(it) >= 0; }); }
  // 荷札
  function nifuda(x, y, w, h, s, head) {
    var g = DS.g; g.save(); g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 6; g.shadowOffsetY = 3; g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + w - 10, y); g.lineTo(x + w, y + 12); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x, y + 12); g.closePath(); g.fillStyle = K.grad(g, x, y, x, y + h, ["#e8bf7a", "#d09a4c"]); g.fill(); g.restore(); g.strokeStyle = "#6a4216"; g.lineWidth = 1; g.stroke();
    g.fillStyle = "#c2341c"; g.beginPath(); g.arc(x + w / 2, y + 10, 6.4, 0, 7); g.fill(); g.fillStyle = "#3a200c"; g.beginPath(); g.arc(x + w / 2, y + 10, 3, 0, 7); g.fill(); g.strokeStyle = "#f8efd8"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + w / 2, y + 10); g.quadraticCurveTo(x + w / 2 - 14, y - 6, x + w / 2 + 6, y - 8); g.stroke();
    tx(head, x + w / 2, y + 21, 10, "#5a3410", "center", w - 10); var long = DS.lang === "ja" && s.length > 7; if (long) { var c = Math.ceil(s.length / 2); [5, 6, 7, 8].forEach(function (k) { if ("とのオや".indexOf(s[k - 1]) >= 0 && Math.abs(k - s.length / 2) <= 2) c = k; }); serif(s.slice(0, c), x + w / 2, y + 36, 15, C.ink, "center", w - 10); serif(s.slice(c), x + w / 2, y + 53, 15, C.ink, "center", w - 10); } else serif(s, x + w / 2, y + 42, 20, C.ink, "center", w - 10);
  }
  function errands(V) {
    var it = V.item, g = DS.g, U = uses(it), hk = "i" + it, h = F.hint[hk] || 0, i, y; nifuda(14, 44, 100, 80, it ? item(it) : "からっぽ", "いまの 持ち物");
    if (U.length && it !== 1) {
      eU = eU % U.length; var u = U[eU], p = PK[u.at], fc = faceOf(p.k), by = u.by === "みせ" ? 1 : u.by === "もんばん" ? 15 : fc; arrow(127, 86, 1, 0, 11, C.shu); if (by >= 0) portrait(by, 142, 38, 62, 88, 1.1667); else { g.save(); sheet(142, 38, 62, 88, "ptm"); g.beginPath(); g.rect(144, 40, 58, 84); g.clip(); g.imageSmoothingEnabled = false; if (DS.img.ezu && DS.img.ezu.width) g.drawImage(DS.img.ezu, p.x * 16 - 21, p.y * 16 - 34, 58, 84, 144, 40, 58, 84); g.restore(); }
      tx("とどけ先", 212, 38, 9.5, C.sub, "left", 60); serif(p.n.replace(/（.*/, ""), 212, 49, 14, C.ink, "left", 96); tx(u.by === "みせ" && p.k[0] === "v" ? G.SHOP[+p.k.slice(1)] : DS.lang === "ja" ? gist(p.k).split("．")[0] : gist(p.k), 212, 66, 10, C.ink, "left", 96); tx(wayText(p.k), 212, 80, 11.5, C.shu, "left", 96, true); if (u.c) tx(u.c, 212, 94, 9, C.sub, "left", 96);
      fuda("goal:" + u.at, 212, 104, 96, 22, F.tgt === u.at ? "やめる" : "地図で めざす", F.tgt === u.at ? 0 : 1);
      tx("お礼", 14, 131, 10, C.sub, "left", 24); if (h > 1) serif(u.g > 0 ? item(u.g) : u.g < 0 && u.q ? quest_(u.q).name : "―", 40, 129, 13, C.shu, "left", U.length > 1 ? 160 : 260); else fuda("ihint:" + hk, 40, 128, 84, 17, "お礼を 見る", 0, 10); if (U.length > 1) fuda("use", 212, 129, 96, 17, "ほかの 使い道 " + (eU + 1) + "/" + U.length, 0, 9.5);
    } else {
      var a = it === 1 ? [1, "店で 買い物が 1回 できる．うまやで 馬車にも 乗れる．どの村が 何の店かは，地図の 名前に ふれると 分かる．"] : !it ? [9, "お金は，町の おちゃやの 頼みごとに 勝つと もらえる．いらない物は，どこの村でも 長者が 買いとってくれる．"] : [12, "ほしがる人は いないらしい．どこの村でも，長者の家で お金に かえてもらえる．"]; portrait(a[0], 128, 38, 62, 88, 1.1667); DS.sysWrap(a[1], 200, 42, 106, 11, C.ink, 15);
    }
    rule(12, 149, 296, "#8a6434"); serif("お使いの 記録", 14, 153, 12, C.shu, "left", 110); var L = F.log.slice().reverse(), per = 3; if (!L.length) tx("持ち物が かわると ここに のこる．", 14, 173, 11, C.sub, "left", 280); page = Math.max(0, Math.min(page, Math.ceil(L.length / per) - 1));
    L.slice(page * per, page * per + per).forEach(function (e, i) { y = 168 + i * 13; rule(12, y + 13, 296); tx(when(e.t), 14, y + 2, 9, C.sub, "left", 50); serif((e.a ? item(e.a) : "―"), 66, y + .4, 11, C.ink, "left", 76); arrow(150, y + 7, 1, 0, 5, C.shu); serif(e.b ? item(e.b) : "渡した", 160, y + .4, 11, e.b ? C.ink : C.shu, "left", 76); tx(e.at ? pname(e.at) : "", 308, y + 1.6, 10, C.ai, "right", 66); }); if (L.length > per) pager(L.length, per, 150);
  }
  function talks() {
    var L = Object.keys(F.pl).filter(function (k) { return PK[k] && F.pl[k].m.length; }).sort(function (a, b) { return (F.pl[b].u || 0) - (F.pl[a].u || 0); }), per = 7;
    if (!L.length) { portrait(8, 20, 46, 80, 112, 1.6667); DS.sysWrap("人と 話したり，立て札を 読んだりすると，その言葉が 場所ごとに ここへ 書きとめられる．", 116, 62, 180, 13, C.ink, 19); return; }
    page = Math.max(0, Math.min(page, Math.ceil(L.length / per) - 1)); L.slice(page * per, page * per + per).forEach(function (k, i) { var p = PK[k], y = 33 + i * 21.5; row(i, y, 21.5); icon(p.t, 20, y + 10.6, 6); serif(p.t === "g" ? "たてふだ " + dirText(p.x - 42, p.y - 42) : p.n.replace(/（.*/, ""), 32, y + 3.6, 12.5, C.ink, "left", 124); var m = F.pl[k].m, l = lines(m[m.length - 1].split("|")[1]); tx("「" + (l[0] || "").slice(0, 10) + "…", 162, y + 5.6, 10, C.sub, "left", 116); tx(F.pl[k].m.length, 292, y + 5, 11, C.shu, "right", 20, true); tx("›", 302, y + 1, 16, C.wood, "center", 12, true); DS.hit("read:" + k, 10, y, 300, 21.5); });
    pager(L.length, per, 187);
  }
  function lines(mk) { return (D.msg[mk] || []).map(function (s) { return s.replace(/◎/g, name(DS.V, "n") || "きみ").replace(/◇/g, "あいて").replace(/◆/g, "持ち物").replace(/★/g, "？"); }); }
  function readPage(k) {
    var p = PK[k], r = been(k); back(p ? p.n : ""); if (!p || !r) return; fuda("goal:" + k, 252, 8, 56, 20, F.tgt === k ? "やめる" : "めざす", F.tgt === k ? 0 : 1); tx(gist(k), 14, 34, 10.5, C.sub, "left", 290);
    var L = r.m.slice().reverse(), per = 2, i = +k.slice(1), fc = { h: D.face.h[i], k: D.face.k[i], g: -1, s: -1, t: 4, c: 18, m: 2 }[k[0]], g = DS.g; page = Math.max(0, Math.min(page, Math.ceil(L.length / per) - 1));
    L.slice(page * per, page * per + per).forEach(function (id, j) { var a = id.split("|"), sc = +a[0], y = 49 + j * 68, l = lines(a[1]); var f = k[0] === "v" ? { 0: 17, 1: 8, 2: D.face.p[i], 6: 0, 7: 12, 8: 1, 10: 13, 11: 5, 17: 9, 5: 28 }[sc] : k[0] === "c" && a[1][0] === "4" && parseInt(a[1].slice(2), 16) > 0x9920 ? 15 : fc; if (f >= 0) portrait(f, 12, y, 48, 64, .8333); else icon(p.t, 36, y + 32, 14); balloon(68, y + 1, 240, 62, y + 26); if (k[0] === "v") tx(G.SCENE[sc] || "", 302, y + 5, 9, C.ai, "right", 90); l.forEach(function (s, n) { var w = DS.textW(s), z = Math.min(1.2, 222 / Math.max(1, w)); g.save(); g.translate(78, y + 15 + n * 16.5); g.scale(z, z); T(s, 0, 0, C.ink); g.restore(); }); });
    pager(L.length, per, 187); tx(when(r.t) + " に はじめて きた", 14, 191, 10, C.sub, "left", 180);
  }
  function balloon(x, y, w, h, ty) { var g = DS.g; K.rr(g, x, y, w, h, 5); g.fillStyle = "#fffaec"; g.fill(); g.strokeStyle = "#6a4a24"; g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.moveTo(x + 1, ty); g.lineTo(x - 6, ty + 5); g.lineTo(x + 1, ty + 10); g.fill(); g.beginPath(); g.moveTo(x, ty); g.lineTo(x - 6, ty + 5); g.lineTo(x, ty + 10); g.stroke(); }
  // 修行の絵巻：出来事を，巻物に 4 場面ずつ
  function scroll(V) {
    var L = F.ev, per = 4, m = Math.max(1, Math.ceil(L.length / per)), g = DS.g; if (page === 0 && !scroll.init && L.length) { page = m - 1; scroll.init = 1; } page = Math.max(0, Math.min(page, m - 1)); cover();
    K.put("keru:maki", 0, 28, W, 154, function (g, w, h) {
      g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(8, 6, w - 16, h - 4); g.fillStyle = K.grad(g, 0, 0, 0, h, ["#7a2c2c", "#a8483c", "#6a2222"]); g.fillRect(10, 2, w - 20, h - 8); g.globalAlpha = .35; g.fillStyle = "#f8d878"; for (var i = 0; i < 40; i++) { g.fillRect(12 + i * 8, 5, 3, 1.4); g.fillRect(12 + i * 8, h - 11, 3, 1.4); } g.globalAlpha = 1; g.save(); g.translate(10, 10); g.beginPath(); g.rect(0, 0, w - 20, h - 24); g.clip(); K.paint.paper(g, w - 20, h - 24, { c: "#f6e8c4", c2: "#ecd8a4", flat: true, stain: "#c89a50" });
      g.fillStyle = "#e6b850"; g.globalAlpha = .5; [[0, 8, 120], [90, 16, 150], [210, 6, 100], [30, 104, 90], [180, 110, 120]].forEach(function (c) { K.rr(g, c[0], c[1], c[2], 7, 3.5); g.fill(); K.rr(g, c[0] + 16, c[1] + 5, c[2] - 24, 6, 3); g.fill(); }); g.globalAlpha = 1; g.fillStyle = "#a8bc7c"; g.beginPath(); g.moveTo(0, h - 40); for (i = 0; i <= 10; i++) g.quadraticCurveTo(i * 32 - 16, h - 46 - i % 2 * 4, i * 32, h - 40); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.restore();
      [4, w - 14].forEach(function (x) { g.fillStyle = K.grad(g, x, 0, x + 10, 0, ["#8a5a2c", "#e8c080", "#5a3010"]); g.fillRect(x, 0, 10, h - 3); g.fillStyle = "#2a1408"; g.fillRect(x + 1, -2, 8, 5); g.fillRect(x + 1, h - 6, 8, 5); });
    });
    serif("修行の 絵巻", 12, 7, 16, "#fff3d2", "left", 120, "#10213d"); SUB[0].forEach(function (s, i) { var x = 148 + i * 42; if (i === 3) { K.rr(g, x, 7, 40, 17, 3); g.fillStyle = C.shu; g.fill(); tx(s, x + 20, 10, 10, C.cream, "center", 36, true); } else fuda("sub:" + i, x, 7, 40, 17, s, 0, 10); });
    if (!L.length) { person(28, 20, 96, 1); DS.sysWrap("ワザを おぼえたり，城で 勝ったりすると，その場面が 絵巻に えがかれていく．", 90, 86, 190, 13, C.ink, 19); return; }
    L.slice(page * per, page * per + per).forEach(function (e, i) {
      var x = W - 90 - i * 73, j, by = 156; if (i) { g.fillStyle = "rgba(138,100,52,.35)"; g.fillRect(x + 73, 44, 0.8, 112); } g.fillStyle = "rgba(40,50,10,.28)"; g.beginPath(); g.ellipse(x + 34, by, 24, 4, 0, 0, 7); g.fill(); if (e.k === "w" || e.k === "t") { var c = moveOf(e.s); if (c) poseImg(c, x + 34, by, 1.3333); else K.artb("p4", x + 34, by, 1); } else if (e.f >= 0) K.artb("p" + e.f, x + 34, by, 1);
      // 縦書き 2 行
      if (DS.lang !== "ja") DS.sysWrap(e.s, x + 1, 54, 68, 9, C.ink, 11); else { var a = Array.from(e.s.replace(/ /g, "").replace(/\d/g, function (n) { return "〇一二三四五六七八九"[n]; })), nc = Math.max(1, Math.ceil(a.length / 7)), pc = Math.ceil(a.length / nc); for (j = 0; j < nc; j++) tate(a.slice(j * pc, j * pc + pc).join(""), x + 63 - j * 12, 42, 10.5, C.ink, Math.min(10.4, 68 / pc)); }
      tx(when(e.t).split(" ")[0], x + 2, 42, 8.5, C.shu, "left", 30, true); if (e.at && PK[e.at]) tx(PK[e.at].n.replace(/（.*/, "").slice(0, 9), x + 35, 159, 9, "#4a5a20", "center", 66, true);
    });
    fuda("pg:1", 6, 185, 70, 20, "◀ つぎへ"); K.num(page + 1 + "/" + m, W / 2, 190, 1.333, "#fff3d2", { al: "center" }); fuda("pg:-1", 244, 185, 70, 20, "まえへ ▶");
  }
  function moveOf(s) { for (var i = 1; i < 27; i++) if (s.indexOf(G.MOVE[i][1]) === 0) return i; for (i = 0; i < 14; i++) if (s.indexOf(G.WAZA[i][0]) === 0) return G.WAZA[i][3]; return 0; }

  // ---- 技 ----
  var HOW = ["Ａ", "↑＋Ａ", "↓＋Ａ", "とんで Ａ"], MC = ["", "#5a7a9c", "#b0482c", "#7c5a9c", "#3e7a5a", "#b07a1c", "#a0405c", "#2f6a94", "#7a6a2c", "#8a5030", "#4a5a8c", "#5c8038", "#c2341c", "#a84a78", "#2f7a7a", "#7a5a3c", "#8c3c3c", "#4c6a3c", "#a8641c", "#48689c", "#8a3c6c", "#b83c28", "#7a4ca0", "#a03c80", "#2c7a50", "#94702c", "#2c5ca0"];
  function seenMove(c, on) { var w = G.MOVE[c][3]; return on || !w || w[0] === "t" || S.opt.mark === 2 || F && F.hint[w]; }
  // 間合いの帯：x0＝自分の立つ所，s＝1 歩（ゲームの 1 画素）の幅，dir＝向いている方（1 右，-1 左）．相手の足もと d の所だけ明るくする
  function bandOf(o, how, a, b) { var out = [], s = a, c = pick(o, how, a), i, e; for (i = a + 1; i <= b; i++) { e = i === b ? -1 : pick(o, how, i); if (e !== c) { out.push([s, i, c]); s = i; c = e; } } return out; }
  function band(o, how, x0, y, h, s, dir, L, Rr, d) {
    var g = DS.g, a = -Math.ceil(dir > 0 ? (x0 - L) / s : (Rr - x0) / s) - 1, b = Math.ceil(dir > 0 ? (Rr - x0) / s : (x0 - L) / s) + 1, now = null; g.save(); g.beginPath(); g.rect(L, y - 3, Rr - L, h + 6); g.clip(); g.fillStyle = "#4a3018"; g.fillRect(L, y, Rr - L, h);
    bandOf(o, how, a, b).forEach(function (r) {
      var X = dir > 0 ? x0 + r[0] * s : x0 - r[1] * s, w = (r[1] - r[0]) * s, on = d !== null && d >= r[0] && d < r[1], c = r[2]; if (on) now = [X, w, c]; if (!c) { return; } g.globalAlpha = d === null || on ? 1 : .62; g.fillStyle = MC[c]; g.fillRect(X, y, w - .8, h); g.globalAlpha = 1; g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(X, y, w - .8, 1);
      var nm = G.MOVE[c][0].replace("（1発目）", ""), A = Math.max(L, X), B = Math.min(Rr, X + w), ww = B - A - 3; if (on && ww < 70) return; if (on) { var f0 = x0 + dir * d * s; if (f0 - 30 - A > B - f0 - 30) B = f0 - 31; else A = f0 + 31; ww = B - A - 3; if (ww < 30) return; } var z = Math.min(11, h - 4); if (ww >= serifW(nm, z) * .8) serif(nm, (A + B) / 2, y + (h - z) / 2 - 1, z, "#fff6dc", "center", ww); else if (DS.lang === "ja" && ww >= 7 && nm.length * 7.4 <= h - 1) tate(nm, (A + B) / 2, y + .6, 7.2, "#fff6dc", 7.4); else if (DS.lang === "ja" && ww >= 15 && nm.length <= 6) { var hf = Math.ceil(nm.length / 2); serif(nm.slice(0, hf), (A + B) / 2, y + .4, 8, "#fff6dc", "center", ww + 2); serif(nm.slice(hf), (A + B) / 2, y + h / 2 - .4, 8, "#fff6dc", "center", ww + 2); }
    });
    g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(L, y + h - 1.4, Rr - L, 1.4); g.fillStyle = "#2a1608"; g.fillRect(L, y - 1, Rr - L, 1);
    if (now) { var f = x0 + dir * d * s, A = Math.max(L + 1, now[0], f - 30), B = Math.min(Rr - 1, now[0] + now[1] - .8, f + 30), w = B - A, nm = now[2] ? G.MOVE[now[2]][0].replace("（1発目）", "") : "", z = Math.min(12, h - 4); if (w > 2) { g.fillStyle = now[2] ? "#ffb818" : "#8a7454"; g.fillRect(A - 1, y - 1.6, w + 2, h + 2); g.fillStyle = now[2] ? K.grad(g, 0, y, 0, y + h, ["#fff6c8", "#ffd85c"]) : "#5a4428"; g.fillRect(A, y, w, h - 1); if (nm && w >= serifW(nm, z) * .8) serif(nm, (A + B) / 2, y + (h - z) / 2 - 1, z, C.shu, "center", w - 2); else if (nm && DS.lang === "ja" && w >= 7 && nm.length * 5.4 <= h) tate(nm, (A + B) / 2, y + .6, Math.min(7.2, (h - 1) / nm.length), C.shu, (h - 1) / nm.length); } }
    g.restore(); return now;
  }
  function drawWaza(V) {
    anyFile(); var o = mine(V), have = {}; moves(o).forEach(function (c) { have[c] = 1; }); if (sel) return movePage(V, sel, have); page_("技", null); var g = DS.g, i;
    HOW.forEach(function (s, i) { var x = 58 + i * 63; if (i === sub) { K.rr(g, x, 8, 60, 19, 3); g.fillStyle = C.shu; g.fill(); tx(s, x + 30, 11.5, 11.5, C.cream, "center", 54, true); } else fuda("sub:" + i, x, 8, 60, 19, s, 0, 11.5); });
    if (sub > 3) sub = 0; poseImg(1, 98, 74, .8333); band(o, sub, 98, 74, 21, 2.7, 1, 10, 310, null); tx("◀ 背中がわ", 14, 60, 9, C.sub, "left", 60); tx("自分", 98, 96, 9, C.shu, "center", 30, true); tx("相手までの 間合い → 遠い", 308, 60, 9, C.sub, "right", 130); rect(97.4, 74, 1.2, 22, C.shu);
    var L = []; for (var c = 1; c < 27; c++) if (G.MOVE[c][2] === sub && c !== 22) L.push(c); var per = L.length > 6 ? 6 : L.length < 5 ? 5 : L.length, two_ = L.length > 6, cw = 300 / per, h = two_ ? 50 : 72;
    L.forEach(function (c, i) {
      var x = 10 + i % per * cw, y = 107 + (i / per | 0) * 51, on = have[c], m = G.MOVE[c], w = cw - 3, nm = seenMove(c, on) ? m[0].replace("（1発目）", "") : "？"; if (on) K.card(x, y, w, h - 2, { c: "#fbeccb", c2: "#e2bc78", line: "#6a4216", r: 3, key: "mv" }); else { K.card(x, y, w, h - 2, { c: "#8a7452", c2: "#6e5a3c", line: "#4a3418", r: 3, key: "mvo", dull: true }); }
      g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 16); g.clip(); poseImg(c, x + w / 2 + (c === 14 || c === 17 ? -2 : 0), y + h - 15.4, two_ ? .6667 : 1, on ? null : "#4a3a22"); g.restore(); g.fillStyle = on ? MC[c] : "#4a3a22"; g.fillRect(x + .8, y + h - 16, w - 1.6, 13); serif(nm, x + w / 2, y + h - 15.4, 10.5, on ? "#fff6dc" : "#d8c49a", "center", w - 4); if (on) K.num(D.pow[c], x + 4, y + 4, 1, C.shu); DS.hit("mv:" + c, x, y, w, h);
    });
    if (!two_) DS.sysWrap(["", "上段は 顔に 当たると 威力が 上がる．大技は サイリンじを 終えたあとの 仙人から．", "トウリンじで しゃがみを ならうまでは，下に 入れても ふつうの ワザに なる．", "B で ジャンプ．長く おすほど 高い．ナンリンじで ならう．左右を おしながら とぶと 前へ とぶ．"][sub], 14, 183, 292, 10.5, C.sub, 13);
  }
  function movePage(V, c, have) {
    var m = G.MOVE[c], on = have[c], o = mine(V), src = m[3], sn = seenMove(c, on), g = DS.g; cover(); sheet(4, 4, 312, 206, "page"); fuda("mv:0", 10, 8, 50, 20, "もどる"); serif(sn ? m[0] : "？？？", 68, 8, 17, on ? C.shu : C.sub, "left", 150); tx(sn ? m[1] : "", 306, 13, 10.5, C.sub, "right", 80); rule(12, 31, 296, "#8a6434");
    sheet(12, 38, 104, 112, "mvp", { c: "#fbe6b8", c2: "#eec888", line: "#5a3a18", flat: true }); g.save(); g.beginPath(); g.rect(14, 40, 100, 108); g.clip(); sun(74, 78, 30); g.fillStyle = "#8a5a2c"; g.fillRect(14, 138, 100, 10); poseImg(c, 62, 140, 2, on ? null : "#4a3a22"); g.restore(); if (on) K.stamp("得", 100, 54, 10, C.shu, -.2, 10);
    var y = 38, L = [["出し方", ["Ａ", "↑ ＋ Ａ", "↓ ＋ Ａ", c === 26 ? "B＋→ で とんで Ａ" : "B で とんで Ａ"][m[2]]], ["威力", D.pow[c] + (c === 23 ? "（1発目 " + D.pow[22] + "）" : "") + "　いまの力で " + power(c, o, 1) + "〜" + power(c, o, 4)], ["間合い", range(c, o, on)], ["おぼえた", on ? "はい" : "まだ"]]; L.forEach(function (r) { K.tag(r[0], 124, y, { w: 40, z: 9, bg: "#7a4a1c" }); tx(r[1], 170, y + 1.4, 11.5, C.ink, "left", 136, true); y += 19; }); DS.sysWrap(sn ? m[4] : "まだ 知らない ワザ", 124, y + 4, 182, 12, C.ink, 15);
    if (src) { var x = quest_(src); tx("教えてくれる所", 14, 161, 10, C.sub, "left", 70); serif(known(x) ? pname(x.at) : "？", 88, 158, 13, C.ink, "left", 110); fuda("q:" + src, 208, 156, 100, 21, on ? "ふりかえる" : "ヒントへ", on ? 0 : 1); }
    var r = F && F.foe, n = 0, t = 0; for (var k in r) if (r[k].by && r[k].by[c]) { n += r[k].by[c][0]; t += r[k].by[c][1]; } if (n) tx("当てた回数 " + n + "　へらした体力 " + t, 14, 186, 11, C.ink, "left", 290);
  }
  function range(c, o, on) { var f = { d: 255, e: 63, f: 255, s: 0 }, p = on ? o : f, a = null, b = null; for (var d = -36; d < 80; d++) if (pick(p, G.MOVE[c][2] === 3 && c === 26 ? 4 : G.MOVE[c][2], d) === (c === 22 ? 23 : c)) { if (a === null) a = d; b = d; } return a === null ? (on ? "いまは 別のワザが 先に出る" : "―") : a < 0 && b < 0 ? "背中がわ " + -b + "〜" + (a <= -36 ? "" : -a) : (a < 0 ? "すぐそば" : a) + "〜" + (b >= 79 ? "遠く" : b); }

  // ---- 相手 ----
  var FC = [["t", "寺"], ["v", "村"], ["c", "城"], ["e", "町"], ["f", "その他"]];
  function drawFoes(V) {
    anyFile(); if (sel !== null && D.foes[sel]) return foePage(V, D.foes[sel]); page_("相手", FC.map(function (c) { return c[1]; }), sub); var g = DS.g;
    var cat = FC[Math.min(4, sub)][0], L = []; D.foes.forEach(function (f, i) { if (f[1] === cat || cat === "f" && "ugf".indexOf(f[1]) >= 0) L.push(i); }); var per = 12; page = Math.max(0, Math.min(page, Math.ceil(L.length / per) - 1));
    L.slice(page * per, page * per + per).forEach(function (fi, i) {
      var f = D.foes[fi], r = F.foe[f[0]], x = 11 + i % 6 * 50, y = 36 + (i / 6 | 0) * 75; K.card(x, y, 47, 71, r ? { c: "#fdf0d2", c2: "#e8cf9a", line: "#6a4216", r: 2, key: "fo" } : { c: "#b8a27a", c2: "#9c8660", line: "#6a5430", r: 2, key: "fx", dull: true }); g.save(); g.beginPath(); g.rect(x + 1, y + 1, 45, 55); g.clip(); fig(STAND, r ? r.c : 0, x + 27, y + 48, 1, true, r ? null : "#7a6444"); g.restore();
      g.fillStyle = r ? "#3a2210" : "#6a5636"; g.fillRect(x + 1, y + 47, 45, 13.4); serif(r || S.opt.mark === 2 ? f[0].replace(/ /g, "") : "？？？", x + 23.5, y + 47.6, 10.5, r ? "#fff3d2" : "#cbb88c", "center", 42); if (r) { if (r.w) K.stamp("勝", x + 9.5, y + 10, 7.4, C.shu, -.2, 8.5); tx(r.w + "勝 " + r.l + "敗", x + 23.5, y + 61, 9, r.w >= r.l ? C.shu : C.ai, "center", 42, true); } DS.hit("foe:" + fi, x, y, 47, 71);
    });
    var n = 0, w = 0, l = 0; for (var k in F.foe) { n++; w += F.foe[k].w; l += F.foe[k].l; } tx("出会った", 14, 191, 10.5, C.sub, "left", 46); K.num(n, 88, 189, 1.667, C.ink, { al: "right" }); K.num(w, 126, 189, 1.667, C.shu, { al: "right" }); tx("勝", 128, 191, 11, C.shu, "left", 20, true); K.num(l, 170, 189, 1.667, C.ai, { al: "right" }); tx("敗", 172, 191, 11, C.ai, "left", 20, true); if (L.length > per) pager(L.length, per, 187);
  }
  function foePage(V, f) {
    var r = F.foe[f[0]], see = r || S.opt.mark === 2, o = r && r.st ? r.st : f.length > 3 ? rowSt(f) : null, pl = foePlace(f), g = DS.g; cover(); sheet(4, 4, 312, 206, "page"); fuda("foe:-1", 10, 8, 50, 20, "もどる"); serif(see ? f[0] : "？？？", 68, 8, 17, C.shu, "left", 130); if (r) tx(r.w + "勝 " + r.l + "敗", 306, 12, 13, C.ink, "right", 90, true); rule(12, 31, 296, "#8a6434");
    sheet(12, 38, 76, 104, "fop", { c: "#fbe6b8", c2: "#eec888", line: "#5a3a18", flat: true }); g.save(); g.beginPath(); g.rect(14, 40, 72, 100); g.clip(); sun(50, 78, 26); g.fillStyle = "#8a5a2c"; g.fillRect(14, 131, 72, 10); fig(STAND, r ? r.c : 0, 52, 134, 2, true, r ? null : "#6a5434"); g.restore(); if (r && r.w) K.stamp("勝", 76, 54, 10, C.shu, -.2, 11);
    if (!see) { DS.sysWrap("まだ 戦っていない相手．" + (pl ? "いる所：" + pname(pl) : ""), 98, 46, 206, 13, C.ink, 18); if (pl) fuda("goal:" + pl, 200, 184, 108, 21, F.tgt === pl ? "やめる" : "地図で めざす", F.tgt === pl ? 0 : 1); return; }
    if (o) { stats(o, 98, 39, V); var L = moves(o).filter(function (c) { return c !== 1 && c !== 22; }); tx("使う技", 98, 98, 10, C.sub, "left", 50); DS.sysWrap(L.length ? join(L.map(mname)) : "突きだけ", 98, 110, 210, 10, C.ink, 12.5); } else DS.sysWrap("強さは こちらに 合わせて かわる", 98, 50, 206, 13, C.ink, 18);
    var y = 148; if (r) { [["あたえた打撃", r.g + "（いちばん " + r.gm + "）"], ["うけた打撃", r.r + "（いちばん " + r.rm + "）"], ["いちばん早い勝ち", r.q ? r.q + "びょう" : "―"]].forEach(function (a) { tx(a[0], 14, y, 10, C.sub, "left", 78); tx(a[1], 96, y - .5, 11, C.ink, "left", 100, true); y += 14; }); }
    if (pl) tx("いる所　" + pname(pl), 14, 192, 11, C.ink, "left", 180, true); if (f[1] === "f" && f[2] < 6) tx(G.FOENOTE[f[2]], 14, 192, 10.5, C.ink, "left", 290); var sm = summon(f); if (sm !== null) fuda("call:" + sm, 200, 158, 108, 21, "れんしゅうで よぶ"); if (pl) fuda("goal:" + pl, 200, 184, 108, 21, F.tgt === pl ? "やめる" : "地図で めざす", F.tgt === pl ? 0 : 1);
    if (note === 1) { g.fillStyle = "rgba(10,16,30,.6)"; g.fillRect(0, 0, W, 210); sheet(16, 44, 288, 124, "call", { line: C.shu, lw: 1.6 }); DS.sysWrap("「ひとりで れんしゅう」か「ふたりで たいせん」で，選手に パスワードを えらぶと 入力画面に なる．そこで この ボタンを おすと，この相手を よびだせる．\n（最後の 1 文字だけを 入れる，ゲームに ある しかけ）", 28, 56, 264, 12, C.ink, 17); DS.hit("foe:-2", 0, 0, W, 210); }
  }
  // 相手を呼び出す番号：最後の 1 文字だけの合言葉（$AAEF）．表の並び＝寺 12・村 33・城 7・町 8・うまや・タオろうし
  function summon(f) { var b = { t: 0, v: 12, c: 45, e: 52, u: 60 }[f[1]]; return f[1] === "f" ? (f[2] === 6 ? (DS.V.kinto ? 61 : null) : null) : b === undefined ? null : b + f[2]; }
  var STC = ["#c2341c", "#3a7a34", "#1f6aa4", "#8a3c8c"];
  function stats(o, x, y, V) {
    tx("体力", x, y + 3, 10.5, C.sub, "left", 24); K.num(o.hp, x + 28, y + 1, 1.667, C.shu); tx("ワザ " + (wazaN(o) + basic(o.f)) + "/26", x + 208, y + 3, 11, C.ink, "right", 80, true); [["ちから", o.s >> 5, 7], ["まもり", o.s >> 2 & 7, 7], ["すばやさ", o.s & 3, 3], ["ジャンプ", o.j, 3]].forEach(function (a, i) { var X = x + (i & 1) * 110, Y = y + 21 + (i >> 1) * 17; tx(a[0], X, Y, 10, C.ink, "left", 38); pips(a[1], a[2], X + 40, Y + 2, STC[i], 3.2); });
  }

  // ---- 強さ ----
  function drawPower(V) {
    anyFile(); if (!inQuest(V)) { page_("強さ", null); person(28, 40, 60, 1.6667); DS.sysWrap("「しゅぎょう」を はじめると，ここに 強さが 出る．", 140, 90, 160, 13, C.ink, 19); return; }
    sub = Math.min(2, sub); page_("強さ", SUB[1], sub); [now, chart, road][sub](V);
  }
  function gaku(x, y, w) { K.put("keru:gaku" + w, x, y, w, 20, function (g, w, h) { g.fillStyle = "#6c0600"; g.fillRect(0, 0, w, h); g.fillStyle = "#ea9e22"; g.fillRect(1, 1, w - 2, h - 2); g.fillStyle = "#6c0600"; g.fillRect(1.7, 1.7, w - 3.4, h - 3.4); g.fillStyle = "#fffef4"; g.fillRect(2.6, 2.6, w - 5.2, h - 5.2); }); K.art("logo", x + (w - 80) / 2, y + 4.6667, 1, { sil: "#120a06" }); }      // ゲームの「わがや」に掛かっている額
  // 掛け軸：朝日を背にした主人公．上に看板の字（ゲームの「わがや」の額）
  function kakejiku(V) {
    var g = DS.g; K.put("keru:jiku", 10, 34, 92, 172, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, w, 0, ["#5a3010", "#c89050", "#5a3010"]); g.fillRect(0, 0, w, 5); g.fillRect(0, h - 6, w, 6); g.fillStyle = "#24507e"; g.fillRect(5, 4, w - 10, h - 9); g.globalAlpha = .25; g.fillStyle = "#e8d090"; for (var i = 0; i < 9; i++) for (var j = 0; j < 17; j++) if ((i + j) & 1) g.fillRect(7 + i * 9, 7 + j * 10, 3, 3); g.globalAlpha = 1; g.save(); g.translate(11, 13); g.beginPath(); g.rect(0, 0, w - 22, h - 28); g.clip(); K.paint.paper(g, w - 22, h - 28, { c: "#fbeccb", c2: "#f0d49c", flat: true, stain: "#d09a50" }); g.fillStyle = "#d8442a"; g.beginPath(); g.arc(40, 66, 27, 0, 7); g.fill(); g.fillStyle = "#6a8ca4"; g.globalAlpha = .55; g.beginPath(); g.moveTo(0, 116); g.lineTo(18, 88); g.lineTo(30, 102); g.lineTo(52, 80); g.lineTo(72, 112); g.lineTo(72, 124); g.lineTo(0, 124); g.fill(); g.globalAlpha = 1; g.fillStyle = "#8a9a5a"; g.fillRect(0, 118, 80, 40); g.restore(); });
    gaku(13, 33, 86); fig(STAND, V.cola || 0, 55, 164, 2); serif(name(V, "n"), 56, 172, 14, C.ink, "center", 66);
  }
  function now(V) {
    var o = mine(V), g = DS.g; kakejiku(V); tx("レベル", 110, 40, 10, C.sub, "left", 30); K.num(level(V), 190, 38, 2, C.shu, { al: "right" }); tx("体力", 204, 40, 11, C.sub, "left", 24); K.num(V.hp_max, 284, 38, 2, C.shu, { al: "right" }); tx("/999", 308, 45, 8.5, C.sub, "right", 20); gauge(110, 59, 198, 8, V.hp_max, 999, ["#e8b83c", "#b07a10"]);
    [["ちから", o.s >> 5, 7], ["まもり", o.s >> 2 & 7, 7], ["すばやさ", o.s & 3, 3], ["ジャンプ", V.jump, 3]].forEach(function (a, i) { var y = 72 + i * 16; serif(a[0], 110, y, 11.5, C.ink, "left", 50); pips(a[1], a[2], 164, y + 2.4, STC[i], 4.4); tx(["タオのミで 上がる", "くらい「" + G.RANK[o.s >> 2 & 7] + "」", "カメ・サカナ・トリの タネ", "ナシ・仙人・クモ"][i], 308, y + 1.4, 9.5, C.sub, "right", i < 2 ? 66 : 106); }); rule(110, 137, 198);
    G.TEMPLE.forEach(function (t, i) { var x = 110 + i * 50; tx(t, x, 140, 9, C.ink, "left", 47); pips(st.tmp(V, i), 3, x, 151, C.gold, 3.6); }); rule(110, 162, 198); serif("大技", 110, 165, 11, C.ink, "left", 26); tx(wazaN(o) + "/14", 110, 178.6, 10, C.shu, "left", 27, true);
    G.WAZA.forEach(function (w, i) { var on = V.w3d & w[1] || V.w3e & w[2], x = 140 + i % 7 * 24.2, y = 164 + (i / 7 | 0) * 13.6; K.rr(g, x, y, 22.6, 12.4, 2); g.fillStyle = on ? MC[w[3]] : "rgba(120,80,30,.16)"; g.fill(); if (on) { var nm = G.MOVE[w[3]][0].replace("後ろ", "").replace(/（.*/, ""); DS.lang === "ja" ? serif(nm.slice(0, 2), x + 11.3, y + .6, 9.5, "#fff6dc", "center", 21) : tx(w[0], x + 11.3, y + 2.4, 7.4, "#fff6dc", "center", 21); } });
    tx((V.kinto ? "◎ キントウン" : "・ キントウン なし"), 110, 194, 9.5, V.kinto ? C.shu : C.sub, "left", 72, !!V.kinto); tx((V.ticket ? "◎ うまやの フリーチケット" : "・ うまやの フリーチケット なし"), 308, 194, 9.5, V.ticket ? C.shu : C.sub, "right", 122, !!V.ticket);
  }
  function chart(V) {
    var L = F.grow, x = 34, y = 42, w = 252, h = 126, g = DS.g; if (L.length < 2) { DS.sysWrap("強くなるたびに 記録が ふえて，グラフに なる．", 20, 184, 280, 12, C.sub); if (!L.length) return; }
    var top = function (k) { return Math.max(50, Math.ceil(Math.max.apply(null, L.map(function (p) { return p[k]; })) / 50) * 50); }, M = top("hp"), N = top("lv"); g.fillStyle = "rgba(255,252,238,.7)"; g.fillRect(x, y, w, h); for (var i = 0; i <= 4; i++) { rule(x, y + h * i / 4, w); DS.sys(Math.round(M * (4 - i) / 4), x - 3, y + h * i / 4 - 5, 9, C.shu, "right"); DS.sys(Math.round(N * (4 - i) / 4), x + w + 3, y + h * i / 4 - 5, 9, C.ai); }
    [["hp", M, C.shu], ["lv", N, C.ai], ["w", 26, C.gold]].forEach(function (s) { g.strokeStyle = s[2]; g.lineWidth = 2.2; g.lineJoin = "round"; g.beginPath(); L.forEach(function (p, i) { var X = x + (L.length > 1 ? i / (L.length - 1) : 0) * w, Y = y + h - p[s[0]] / s[1] * h; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); });
    DS.sys(when(L[0].t), x, y + h + 3, 9, C.sub); DS.sys(when(L[L.length - 1].t), x + w, y + h + 3, 9, C.sub, "right"); var e = L[L.length - 1], b = L[0]; tx("― 体力 " + b.hp + " → " + e.hp, 14, 189, 11, C.shu, "left", 96, true); tx("― レベル " + b.lv + " → " + e.lv, 118, 189, 11, C.ai, "left", 100, true); tx("― ワザ " + b.w + " → " + e.w, 226, 189, 11, C.gold, "left", 84, true);
  }
  function road(V) {
    var o = mine(V), L = [["寺の 技", basic(V.w3f), 12], ["大技", wazaN(o), 14], ["くらい（城）", st.rank(V), 7], ["ちから（タオのミ）", st.pow(V), 7], ["すばやさ", st.spd(V), 3], ["ジャンプ力", V.jump, 3], ["体力", Math.min(999, V.hp_max), 999]], t = 0; L.forEach(function (a, i) { var y = 35 + i * 16.4, f = a[1] >= a[2]; t += a[1] / a[2]; serif(a[0], 14, y, 11.5, C.ink, "left", 96); gauge(114, y + 1.6, 140, 10, a[1], a[2], f ? ["#f0c848", "#b07a10"] : ["#7aa4cc", "#2c5c94"]); if (f) K.stamp("済", 304, y + 6.6, 7, C.shu, -.15, 8); tx(a[1] + "/" + a[2], 292, y + .6, 11, C.ink, "right", 36, true); });
    rule(12, 151, 296, "#8a6434"); var p = Math.floor(t / 7 * 100); gaku(13, 154, 86); tx("まで", 102, 161, 11, C.ink, "left", 24); gauge(128, 159, 118, 11, p, 100, ["#e0603c", "#a8240e"]); K.num(p + "%", 308, 154, 2.333, C.shu, { al: "right" });
    var n = st.rank(V); DS.sysWrap("城で 聞いた\n7つの字", 14, 181, 74, 10.5, C.sub, 13); for (var i = 0; i < 7; i++) { K.card(94 + i * 30.6, 179, 27, 27, { c: i < n ? "#fff6dc" : "#c4ae80", c2: i < n ? "#f0d49c" : "#ae9668", line: "#6a4216", r: 2, key: "wd" + (i < n) }); if (i < n) serif(G.WORD[i], 107.5 + i * 30.6, 182, 19, C.shu, "center", 26); else serif("？", 107.5 + i * 30.6, 184, 15, "#8a7046", "center", 26); }
  }

  // ---- 合言葉 ----
  var pwT = -999;
  function pwBig(s, cx, y, k, c, sh) { K.num(pwSpace(s), cx, y, k, c || C.ink, { al: "center", sh: sh }); }
  function drawPw(V) {
    var ent = sceneOf(V) === "entry", g = DS.g, i; anyFile();
    if (ent) {
      cover(); sheet(4, 4, 312, 206, "page", { line: C.shu, lw: 1.6 }); serif("合言葉を 選ぶと，ゲームに 入ります", W / 2, 10, 16, C.shu, "center", 296); rule(12, 31, 296, "#8a6434"); var A = []; for (var k in S.f) S.f[k].pw.forEach(function (e) { A.push(e); }); A.sort(function (a, b) { return b.t - a.t; });
      if (!A.length) { person(14, 30, 70, 1.6667); DS.sysWrap("まだ 控えが ありません．修行を はじめると，合言葉が 自動で ここに 残ります．", 130, 84, 170, 13, C.ink, 19); } list(A, 36, 3, true); pager(A.length, 3, 188); return;
    }
    page_("合言葉", null); var q_ = inQuest(V), y0 = 34;
    if (q_) {
      var s = pwText(password(V)); K.put("keru:pwb", 10, 33, 300, 72, function (g, w, h) { g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 7; g.shadowOffsetY = 3; K.rr(g, 2, 2, w - 4, h - 7, 4); g.fillStyle = "#6a3c14"; g.fill(); g.shadowColor = "transparent"; g.save(); g.clip(); g.translate(2, 2); K.paint.wood(g, w - 4, h - 7, { n: 2, c: ["#a86a30", "#9c6028"], line: "#5a2c0c" }); g.restore(); K.rr(g, 7, 7, w - 14, h - 17, 2); g.fillStyle = "#fdf3d8"; g.fill(); g.strokeStyle = "#c8932a"; g.lineWidth = 1.2; g.stroke(); });
      serif("いまの 合言葉", 24, 43, 12.5, C.shu, "left", 100); tx("つづきの 場所　" + (V.last < 7 ? G.TOWN[26 + V.last] : "わがや"), 296, 45, 10.5, C.sub, "right", 150); pwBig(s, 160, 69, 2.3333, C.ink); y0 = 109;
      var t = DS.tick - pwT; if (t >= 0 && t < 70) { var z = 1 + Math.max(0, 1 - t / 5) * 1.8; g.save(); g.globalAlpha = Math.min(1, t / 3, (70 - t) / 8); g.translate(284, 88); g.scale(z, z); K.stamp("控えた", 0, 0, 17, C.shu, -.22, 10); g.restore(); if (t < 14) for (i = 0; i < 6; i++) K.glint(284 + Math.cos(i * 1.05) * (18 + t), 88 + Math.sin(i * 1.05) * (14 + t * .7), 4 * (1 - t / 14), "#ffb818"); }
    } else { serif("控えた 合言葉", 104, 11, 13, C.ink, "left", 120); if (!F.pw.length) DS.sysWrap("修行を はじめると，強くなるたびに 合言葉が 自動で ここに 残る．", 20, 60, 280, 13, C.sub, 19); }
    var L = F.pw, per = q_ ? 3 : 6; list(L, y0, per, false); pager(L.length, per, 188); tx("聞＝ゲームで 聞いた　・＝自動の 控え", 14, 192, 10, C.sub, "left", 186);
  }
  function list(L, y0, per, ent) {
    var h = ent ? 50 : 25.4, g = DS.g; page = Math.max(0, Math.min(page, Math.ceil(L.length / per) - 1)); L.slice(page * per, page * per + per).forEach(function (e, i) {
      var y = y0 + i * h; if (ent) { var pl = i === 0 && page === 0; sheet(10, y, 300, h - 3, "pwe", { c: "#fffaea", c2: "#f4e4bc", line: pl ? C.shu : "#8a6434" }); if (e.k) K.stamp("聞", 23, y + 10, 7, C.shu, -.15, 8); tx(when(e.t), e.k ? 34 : 16, y + 5, 9.5, C.sub, "left", 60); tx("レベル " + e.lv + "　体力 " + e.hp, 238, y + 5, 10, C.ai, "right", 120, true); pwBig(e.s, 127, y + 28, 2, C.ink); K.btn("fill:" + e.s, 247, y + 8, 57, h - 20, "入れる", false, { c: pl && K.pulse(16) > .5 ? "#f06a40" : "#e0502c", c2: "#a8240e", line: "#5c1206", ink: "#fff6dc", z: 14 }); DS.hit("fill:" + e.s, 10, y, 300, h - 2); return; }
      row(i, y, h); if (e.k) K.stamp("聞", 23, y + 12.4, 8, C.shu, -.15, 9); else tx("・", 23, y + 6, 12, C.sub, "center", 12); K.num(pwSpace(e.s), 38, y + 9.5, 1.333, C.ink); tx(when(e.t), 306, y + 2.6, 9, C.sub, "right", 70); tx("レベル " + e.lv + "　体力 " + e.hp, 306, y + 13, 9.5, C.ai, "right", 110); DS.hit("fill:" + e.s, 10, y, 300, h);
    });
  }

  // ---- 戦い ----
  var bv = null, bh = 0, bl = false, FL = 129;
  function stage(ox) {
    K.put("keru:stage", 0, 40, W, 112, function (g, w, h) {
      g.fillStyle = K.grad(g, 0, 0, 0, h, ["#f9e9c0", "#f4cf90", "#eaa868"]); g.fillRect(0, 0, w, h); var R_ = K.rnd(4), i, x; g.fillStyle = K.rad(g, 160, 44, 20, 120, ["rgba(255,240,190,.95)", "rgba(255,220,140,0)"]); g.fillRect(0, 0, w, h); g.fillStyle = K.grad(g, 0, 2, 0, 90, ["#e8502c", "#c42a18"]); g.beginPath(); g.arc(160, 45, 43, 0, 7); g.fill();
      [["#8aa2b0", 62, 22, .75], ["#4f7088", 74, 16, .9]].forEach(function (m, k) { g.globalAlpha = m[3]; g.fillStyle = m[0]; g.beginPath(); g.moveTo(0, h); for (x = 0; x <= w; x += 20) { var d = Math.abs(x - 160) / 160; g.lineTo(x, m[1] - d * m[2] + (R_() - .5) * 12); } g.lineTo(w, h); g.fill(); }); g.globalAlpha = .9; g.fillStyle = "#fbeed0"; [[0, 14, 84], [40, 21, 70], [236, 10, 90], [214, 18, 70], [-10, 62, 70], [262, 58, 70], [96, 66, 60], [170, 71, 70]].forEach(function (c) { K.rr(g, c[0], c[1], c[2], 6, 3); g.fill(); }); g.globalAlpha = 1;
      g.fillStyle = K.grad(g, 0, 78, 0, h, ["#6a3c18", "#b87840"]); g.fillRect(0, 78, w, h - 78); g.strokeStyle = "rgba(40,18,4,.55)"; g.lineWidth = .8; for (x = -8; x <= 8; x++) { g.beginPath(); g.moveTo(160 + x * 22, 78); g.lineTo(160 + x * 44, h); g.stroke(); } g.fillStyle = "rgba(255,230,170,.35)"; g.fillRect(0, 78, w, 1);
    });
  }
  function burst(x, y, r, c, c2, a) { var g = DS.g, i; [[r, c], [r * .62, c2]].forEach(function (q, k) { g.fillStyle = q[1]; g.beginPath(); for (i = 0; i < 20; i++) { var t = i / 20 * 6.2832 + a, z = i & 1 ? q[0] * .5 : q[0] * (1 + (i % 3) * .14); g.lineTo(x + Math.cos(t) * z, y + Math.sin(t) * z); } g.closePath(); g.fill(); }); }
  function lifebar(V, B, i, st_) {       // 上の漆塗りの帯．左が自分，右が相手
    var g = DS.g, x = i ? 180 : 6, w = 134, v = i ? V.foe_hp : V.hp, m = i ? V.foe_hp_max : V.hp_max, tr_ = i ? "tb" : "ta", r = m ? Math.max(0, Math.min(1, v / m)) : 0; if (bv[tr_] === undefined || bv[tr_] < v) bv[tr_] = v; else bv[tr_] += (v - bv[tr_]) * .12;
    g.fillStyle = "#fff6dc"; g.fillRect(i ? 308 : 4.6, 3.6, 7.4, 11.4); g.fillStyle = cloth(i ? V.colb : V.cola); g.fillRect(i ? 309 : 5.6, 4.6, 5.4, 9.4); serif(i ? B.b : B.a, i ? 304 : 16, 2.5, 13, "#fff6dc", i ? "right" : "left", 58); var c = hpc(v, m); K.num(v, i ? 180 : 140, 1.5, 1.8, r > .25 ? "#fff6dc" : "#ff9070", { al: i ? "left" : "right" }); tx("／" + m, x + w - 1, 32.8, 9.5, "#b89c70", "right", 30);
    K.rr(g, x - 1.4, 17.6, w + 2.8, 13.8, 3); g.fillStyle = "#e8b850"; g.fill(); g.fillStyle = "#200c06"; g.fillRect(x, 19, w, 11); var W1 = w * r, W2 = w * Math.min(1, m ? bv[tr_] / m : 0); g.fillStyle = "#fff0c0"; g.fillRect(i ? x : x + w - W2, 19, W2, 11); if (W1 > 0) { g.fillStyle = K.grad(g, 0, 19, 0, 30, [c[0], c[1]]); g.fillRect(i ? x : x + w - W1, 19, W1, 11); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(i ? x : x + w - W1, 20, W1, 1.6); }
    ["力", "守", "速", "跳"].forEach(function (s, j) { var X = x + j * 27, val = [st_.s >> 5, st_.s >> 2 & 7, st_.s & 3, st_.j][j]; tx(s, X, 33, 8.5, "#d8b880", "left", 10); tx(val, X + 11, 32.4, 9.5, "#fff6dc", "left", 12, true); });
  }
  function drawBattle(V) {
    var B = battle, g = DS.g, me = mine(V), fo = foeSt(V), solo = V.mode === 2 || V.mode === 3, two2 = V.mode === 0 || V.mode === 4, i; if (!bv || bv.t !== B.t) { bv = { t: B.t, ax: V.ax, bx: V.bx, s: 1.6667 }; bl = false; } if (B.over) return result(V, B);
    bv.ax += (V.ax - bv.ax) * .6; bv.bx += (V.bx - bv.bx) * .6; var gap = Math.abs(bv.bx - bv.ax), air = V.ay < 140 || V.by < 140, ws = air ? Math.min(1.3333, 226 / Math.max(1, gap)) : gap * 1.6667 < 216 ? 1.6667 : gap * 1.3333 < 230 ? 1.3333 : 1.1; bv.s += (ws - bv.s) * .3; if (Math.abs(ws - bv.s) < .05) bv.s = ws; var s = bv.s, mid = (bv.ax + bv.bx) / 2, X = function (x) { return 160 + (x - mid) * s; };
    var d = V.aface ? V.bx - V.ax : V.ax - V.bx, e = V.bface ? V.ax - V.bx : V.bx - V.ax, fx = B.fx, t = fx ? DS.tick - fx.t : 99, sh = t < 5 ? (t & 1 ? 2.4 : -2.4) * (1 - t / 6) : 0; g.save(); g.beginPath(); g.rect(0, 40, W, 112); g.clip(); g.translate(sh, sh * .5); stage();
    var ax = X(bv.ax), bx = X(bv.bx), dir = V.aface ? 1 : -1, ps = Math.max(1, Math.round(s * 3) / 3), ya = FL - Math.max(0, 150 - V.ay) * .5, yb = FL - Math.max(0, 150 - V.by) * .5;
    band(me, bh, ax, FL + 1, 21, s, dir, 0, W, d); g.fillStyle = "rgba(20,8,0,.45)"; [ax, bx].forEach(function (x) { g.beginPath(); g.ellipse(x, FL, 20, 3.4, 0, 0, 7); g.fill(); });
    fig(V.bfrm < 94 ? V.bfrm : 0, V.colb, bx, yb, ps, !V.bface); fig(V.afrm < 94 ? V.afrm : 0, V.cola, ax, ya, ps, !V.aface);
    // 自分と相手のあいだの間合い
    if (Math.abs(bx - ax) > 44) { var L = Math.min(ax, bx) + 18, Q = Math.max(ax, bx) - 18, yy = 118; g.strokeStyle = "#fff6dc"; g.lineWidth = 1.2; g.setLineDash([3, 2.4]); g.beginPath(); g.moveTo(L, yy); g.lineTo(Q, yy); g.stroke(); g.setLineDash([]); }
    if (V.bact && V.bact < 27) serif(mname(V.bact) + "！", 314, 64, 15, "#ffe070", "right", 96, "#5c1206", 4); if (V.aact && V.aact < 27 && !(V.aact === 1 && V.ajmp)) serif(mname(V.aact) + "！", 6, 80, 15, "#fff6dc", "left", 96, "#10213d", 4);
    if (t < 16) { var own = fx.k === "g", hx = own ? bx : ax, hy = (own ? yb : ya) - 40 * ps * .8; if (t < 6) burst(hx, hy, 15 + t * 4, own ? "#ffd84a" : "#c8402a", own ? "#ffffff" : "#ffd0a0", t * .3); K.num(fx.d, Math.max(24, Math.min(296, hx)), hy - 14 - Math.min(10, t * 2), t < 3 ? 3.3333 : 2.6667, own ? "#ffe45c" : "#ffffff", { al: "center", edge: own ? "#a8240e" : "#5c1206" }); }
    g.restore(); K.put("keru:urushi", 0, 0, W, 45, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, 0, h, ["#3a1410", "#1a0806"]); g.fillRect(0, 0, w, h); g.fillStyle = "#c8932a"; g.fillRect(0, h - 1.4, w, 1.4); }); lifebar(V, B, 0, me); lifebar(V, B, 1, fo);
    g.fillStyle = "#c8932a"; g.beginPath(); g.arc(160, 22, 18, 0, 7); g.fill(); g.fillStyle = "#fdf0d0"; g.beginPath(); g.arc(160, 22, 16.4, 0, 7); g.fill(); tx("間合い", 160, 10, 8, C.sub, "center", 28, true); K.num(Math.abs(d), 160, 20, 1.6667, d < 0 ? C.ai : C.shu, { al: "center" });
    var r = solo ? (F ? F.foe[B.b] : null) : null; if (solo) wtag(r ? "これまで " + r.w + "勝 " + r.l + "敗" : "はじめての 相手", 317, 47, 1); else if (V.mode !== 4) { wtag(V.wina + " 勝", 3, 47, 0); wtag(V.winb + " 勝", 317, 47, 1); } if (B.g) wtag("あたえた " + B.g + "（" + B.gn + "）", 3, solo ? 47 : 62, 0); if (B.r) wtag("うけた " + B.r + "（" + B.rn + "）", 3, solo ? 62 : 77, 0); if (d < 0) wtag("背中がわ！", 160, 47, 2);
    g.fillStyle = "#1a0c06"; g.fillRect(0, 151, W, 60); if (two2) { half(V, me, d, 3, 0); half(V, fo, e, 162, 1); return; } if (bl) return foeMoves(V, fo, B);
    [[0, "Ａ"], [1, "↑Ａ"], [2, "↓Ａ"], [3, "とぶ"]].forEach(function (h, i) {
      var c = pick(me, h[0], d), b = h[0] === 3 ? (c ? 2 : 0) : reach(c, V.ax, V.ay, V.aface, V.bx, V.by, V.bface, V.bfrm), idle = !V.bact && !V.bjmp && V.bfrm !== 9, dm = c ? Math.max(0, power(c, me, b || 2) - (idle ? fo.s & 28 : 0)) : 0, far = c === 13 || c === 2 || c === 3, on = c && (b || far), x = 2 + i * 68, w = 66;
      if (on) { K.rr(g, x - 1, 152, w + 2, 57, 4); g.fillStyle = K.pulse(10) > .5 ? "#ffe070" : "#e8a828"; g.fill(); } K.card(x + 1, 153.4, w - 2, 54, on ? { c: "#fff8e0", c2: "#f2d490", line: C.shu, lw: 1.4, r: 3, key: "bon", flat: true } : c ? { c: "#cdb68a", c2: "#a88c5c", line: "#5a3a18", r: 3, key: "boff", flat: true } : { c: "#4a3420", c2: "#382616", line: "#5a4228", r: 3, key: "bno", flat: true, dull: true });
      if (c) { g.save(); g.beginPath(); g.rect(x + 2, 155, w - 4, 36); g.clip(); fig(D.pose[c - 1], V.cola, x + (i === 3 ? 34 : 30), 192, .8333, false); g.restore(); g.fillStyle = on ? C.shu : "#5a4024"; g.fillRect(x + 1.6, 192, w - 3.2, 14.6); serif(mname(c).replace("ジャンプ", "跳び"), x + w / 2, 192.8, 12.5, "#fff6dc", "center", w - 6); K.num(dm, x + w - 3.5, 157, dm > 99 ? 1 : 1.3333, on ? C.shu : "#6a5434", { al: "right", edge: on ? "#fff8e0" : null }); serif(h[0] === 3 ? "とぶ" : b ? "とどく" : far ? "つっこむ" : "とおい", x + w - 3, 180.4, 9, on ? C.shu : "#4a3418", "right", 34, on ? "#fff8e0" : "#cdb68a", 2.4); } else tx("出ない", x + w / 2, 182, 11, "#a08a64", "center", w - 8);
      var kw = i ? 23 : 15; K.rr(g, x + 3, 155, kw, 12.4, 6); g.fillStyle = h[0] === bh ? "#1f4a86" : c ? "#3a2210" : "#6a5434"; g.fill(); tx(h[1], x + 3 + kw / 2, 156.8, 9.5, "#fff6dc", "center", kw - 3, true); DS.hit("bh:" + h[0], x, 151, w + 2, 58);
    });
    K.btn("bl", 275, 153, 43, 55, "", false, { c: "#f0d49a", c2: "#cfa25c", line: "#6a4216" }); tx("相手の", 296.5, 160, 10.5, "#3a200c", "center", 38, true); tx("技", 296.5, 173, 14, C.shu, "center", 38, true); var LL = moves(fo).filter(function (c) { return c !== 1 && c !== 22; }); K.num(LL.length, 296.5, 191, 1.3333, "#3a200c", { al: "center" }); DS.hit("bl", 273, 151, 47, 58);
  }
  function wtag(s, x, y, al) { var w = K.fitw(s, 9.5) + 10; w = Math.min(120, w); if (al === 1) x -= w; if (al === 2) x -= w / 2; var g = DS.g; K.rr(g, x, y, w, 13, 2); g.fillStyle = "rgba(42,20,8,.82)"; g.fill(); tx(s, x + w / 2, y + 1.6, 9.5, "#fff3d2", "center", w - 6, true); }
  // 相手の技の一覧（いま出した技は朱）
  function foeMoves(V, fo, B) {
    var g = DS.g, L = moves(fo).filter(function (c) { return c !== 1 && c !== 22; }); sheet(3, 152, 268, 57, "bfl", { flat: true }); serif("相手の 技", 10, 155, 12, C.shu, "left", 60); tx("ワザ " + (wazaN(fo) + basic(fo.f)) + "/26", 264, 157, 9.5, C.sub, "right", 60); if (!L.length) tx("突きだけ", 10, 176, 12, C.ink, "left", 100, true);
    L.slice(0, 18).forEach(function (c, i) { var cur = V.bact === c, x = 8 + i % 6 * 43.4, y = 169.5 + (i / 6 | 0) * 13; if (cur) { g.fillStyle = C.shu; g.fillRect(x - 1, y - .6, 42.4, 12.4); } tx(mname(c).replace("ジャンプ", "跳び"), x + 20, y, 10, cur ? "#fff6dc" : D.pow[c] >= 7 ? C.shu : C.ink, "center", 40, D.pow[c] >= 7 || cur); });
    fuda("bl", 275, 153, 43, 55, "もどる", 0, 11);
  }
  function half(V, o, d, x, second) {
    var g = DS.g; sheet(x, 153, 155, 56, "hf" + second, { flat: true }); [["Ａ", 0], ["↑Ａ", 1], ["↓Ａ", 2], ["とぶ", 3]].forEach(function (h, i) { var m = pick(o, h[1], d), y = 155 + i * 13.2, b = !m || h[1] === 3 ? 0 : second ? reach(m, V.bx, V.by, V.bface, V.ax, V.ay, V.aface, V.afrm) : reach(m, V.ax, V.ay, V.aface, V.bx, V.by, V.bface, V.bfrm); if (b) { g.fillStyle = "#ffd85c"; g.fillRect(x + 2, y - .6, 151, 13); } K.rr(g, x + 4, y, 26, 11.4, 5); g.fillStyle = second ? "#a8501c" : C.ai; g.fill(); tx(h[0], x + 17, y + 1.2, 9, "#fff6dc", "center", 24, true); serif(m ? mname(m) : "―", x + 36, y - .4, 11, b ? C.shu : C.ink, "left", 84); if (m) K.num(power(m, o, b || 2), x + 150, y + 1.4, 1.2, b ? C.shu : C.sub, { al: "right" }); });
  }
  function result(V, B) {
    var g = DS.g, s = Math.round((B.end - B.t) / 1000), solo = V.mode === 1 || V.mode === 2 || V.mode === 3, good = B.win || !solo; if (B.tk === undefined) B.tk = DS.tick; var t = DS.tick - B.tk, i;
    K.put("keru:res" + (good ? 1 : 0), 0, 0, W, 211, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, 0, h, good ? ["#fbe9bc", "#f0b870"] : ["#c8ccc8", "#7c8a94"]); g.fillRect(0, 0, w, h); if (good) { g.save(); g.translate(76, 84); g.fillStyle = "rgba(216,68,42,.2)"; for (var i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(-26, -360); g.lineTo(26, -360); g.fill(); } g.restore(); g.fillStyle = "#d8442a"; g.beginPath(); g.arc(76, 84, 56, 0, 7); g.fill(); } g.fillStyle = K.grad(g, 0, 150, 0, h, ["#6a3c18", "#a86a38"]); g.fillRect(0, 152, w, h - 152); });
    var M = Object.keys(B.by).sort(function (a, b) { return B.by[b][1] - B.by[a][1]; }).slice(0, 4), wa = B.win, c = wa ? V.cola : V.colb; fig(wa && M.length ? D.pose[M[0] - 1] : STAND, wa ? V.cola : V.colb, 70, 168, 2.6667, !wa); serif(wa ? B.a : B.b, 70, 176, 15, "#fff3d2", "center", 120, "#2a1206", 4);
    var z = 1 + Math.max(0, 1 - t / 6) * 2.4, mark = solo ? (B.win ? "勝" : "負") : "勝"; if (t >= 0) { g.save(); g.globalAlpha = Math.min(1, t / 3 + .2); g.translate(118, 42); g.scale(z, z); g.rotate(-.14); K.rr(g, -27, -27, 54, 54, 6); g.fillStyle = good ? "#c22a14" : "#3c4c60"; g.fill(); g.strokeStyle = "#fff3d2"; g.lineWidth = 2; K.rr(g, -23, -23, 46, 46, 4); g.stroke(); serif(mark, 0, -21, 40, "#fff3d2", "center", 41); g.restore(); if (good && t > 4 && t < 26) for (i = 0; i < 8; i++) { var a = i * .785 + .3, q = 36 + (t - 4) * 1.6; K.glint(118 + Math.cos(a) * q, 42 + Math.sin(a) * q * .8, 7 * (1 - (t - 4) / 22), "#fff"); } }
    sheet(156, 6, 158, 198, "rs"); serif(solo ? (B.win ? "かち！" : "まけ…") : (B.win ? B.a : B.b) + "の かち", 164, 11, 19, good ? C.shu : C.ai, "left", 100); K.num(s, 292, 15, 1.6667, C.ink, { al: "right" }); tx("秒", 307, 17, 11, C.ink, "right", 13, true); rule(162, 35, 146, "#8a6434");
    [["あたえた打撃", B.g, B.gn, B.gm, C.shu], ["うけた打撃", B.r, B.rn, B.rm, C.ai]].forEach(function (r, i) { var y = 39 + i * 24; tx(r[0], 164, y, 10, C.sub, "left", 64); tx(r[2] + " 回，いちばん " + r[3], 164, y + 11, 9, C.sub, "left", 90); K.num(r[1], 307, y + 1, 2, r[4], { al: "right" }); rule(162, y + 22, 146); });
    // 体力の移り変わり
    var x = 164, w = 143, h = 38, yy = 99, L = B.hist.concat([[B.ah, B.bh]]); tx("体力の うつりかわり", x, 88, 9, C.sub, "left", 140); g.fillStyle = "rgba(255,252,238,.8)"; g.fillRect(x, yy, w, h); [[0, V.hp_max, C.ai], [1, V.foe_hp_max, "#d07c14"]].forEach(function (a) { g.strokeStyle = a[2]; g.lineWidth = 2; g.lineJoin = "round"; g.beginPath(); L.forEach(function (p, i) { var X = x + i / Math.max(1, L.length - 1) * w, Y = yy + h - 1 - Math.max(0, p[a[0]]) / a[1] * (h - 2); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); });
    if (M.length) serif("きいた 技", 164, 141, 11, C.shu, "left", 80); M.forEach(function (c, i) { serif(mname(c), 168, 155 + i * 11.8, 10.5, C.ink, "left", 100); K.num(B.by[c][1], 307, 156 + i * 11.8, 1.2, C.shu, { al: "right" }); });
  }

  // ---- 描画とタッチ ----
  function draw(g, V) {
    if (V.mode === undefined || !D) { cover(); sheet(60, 60, 200, 84, "wait"); K.art("logo", 100, 78, 1.5, { sil: C.ink }); tx("ゲームを 待っています", W / 2, 118, 11, C.sub, "center", 180); noren(-1); return; }
    var b = battle && !peek; if (b) drawBattle(V); else { [drawMap, drawNote, drawWaza, drawFoes, drawPower, drawPw][tab](V); notice(); if (askNew && tab === 0) newBox(); } noren(b ? -1 : tab);
  }
  function goTab(n) { if (n !== tab) { page = 0; sub = 0; detail = null; sel = null; card = null; note = -1; scroll.init = 0; } tab = n; }
  function tap(id, x, y) {
    if (!id) return; var i = id.indexOf(":"), c = i < 0 ? id : id.slice(0, i), a = i < 0 ? "" : id.slice(i + 1), p;
    if (askNew && c !== "new" && c !== "tab") return;
    switch (c) {
      case "tab": if (battle && !peek) { peek = true; goTab(+a); } else if (battle && +a === tab) peek = false; else if (+a === tab && (detail || sel || card)) { detail = null; sel = null; card = null; } else goTab(+a); return;
      case "sub": sub = +a; page = 0; sel = null; scroll.init = 0; return; case "pg": page = Math.max(0, page + +a); return; case "back": detail = null; page = 0; return;
      case "zoom": zoom = (zoom + 1) % 3; card = null; return; case "zm": zoom = +a; card = null; return; case "errand": goTab(1); return; case "use": eU++; return; case "bh": bh = +a; return; case "bl": bl = !bl; return; case "me": look = null; card = null; return; case "close": card = null; return;
      case "pan": p = a.split(","); look = look || { x: last.x, y: last.y }; var st2 = zoom ? 20 : 10; look = { x: Math.max(W / drawMap.v.s / 2, Math.min(128 - W / drawMap.v.s / 2, look.x + p[0] * st2)), y: Math.max(210 / drawMap.v.s / 2, Math.min(128 - 210 / drawMap.v.s / 2, look.y + p[1] * st2)) }; return;
      case "mark": S.opt.mark = S.opt.mark === 2 ? 1 : 2; dirty = true; return; case "line": S.opt.line ^= 1; dirty = true; return;
      case "map": mapTap(x, y); return; case "p": card = a; look = { x: PK[a].x, y: PK[a].y }; return; case "untgt": F.tgt = null; dirty = true; return;
      case "goal": F.tgt = F.tgt === a ? null : a; dirty = true; if (F.tgt && tab !== 0) { goTab(0); zoom = 1; look = null; say("地図に 道のりを 出しました"); } card = null; return;
      case "pin": p = card.split(",").map(Number); var k = pinAt(p[0], p[1]); if (k >= 0) F.pins.splice(k, 1); if (+a >= 0) F.pins.push({ x: p[0], y: p[1], c: +a }); dirty = true; card = null; return;
      case "read": goTab(1); detail = "r" + a; page = 0; return; case "q": if (tab !== 1) goTab(1); detail = "q" + a; return; case "hint": F.hint[a] = (F.hint[a] || 0) + 1; dirty = true; return; case "ihint": F.hint[a] = 2; dirty = true; return;
      case "mv": sel = +a || null; return; case "foe": if (a === "-2") note = -1; else sel = +a < 0 ? null : +a; return;
      case "call": if (sceneOf(DS.V) === "entry") { var n = []; for (k = 0; k < 11; k++) n.push(0x40); n.push(+a); fillPw(n); } else note = 1; return;
      case "fill": if (sceneOf(DS.V) === "entry") fillPw(pwIdx(a)); else say("つづける時の 入力画面で ふれると 入ります"); return;
      case "new": if (a === "1") { S.f["old" + Date.now()] = F; delete S.f[fkey]; openFile(fkey); prev = null; } askNew = false; F.grow = F.grow.length ? F.grow : []; persist(true); return;
    }
  }
  function mapTap(x, y) {
    var cx, cy, r, best = null, bd = 1e9; if (zoom === 2) { var k = SC[2]; cx = (x - 3) / k; cy = (y + 1.7) / k; r = 3; } else { var v = drawMap.v; cx = x / v.s + v.sx; cy = y / v.s + v.sy; r = zoom ? 1.8 : 1.1; }
    PL.forEach(function (p) { if (!shown(p)) return; var d = Math.hypot(p.x + .5 - cx, p.y + .5 - cy); if (d < bd) { bd = d; best = p; } });
    if (best && bd <= r) { card = card === best.k ? null : best.k; return; } if (zoom === 2) { look = { x: Math.max(30, Math.min(98, cx)), y: Math.max(20, Math.min(108, cy)) }; zoom = 1; card = null; return; }
    card = card ? null : Math.floor(cx) + "," + Math.floor(cy);
  }
  DS.dbg = function () { return { scene: DS.V.mode === undefined ? "" : sceneOf(DS.V), file: F, foes: S.foes, battle: battle, tab: tab, pw: DS.V.hero !== undefined ? pwText(password(DS.V)) : "", lv: DS.V.hero !== undefined ? level(DS.V) : 0, pick: battle ? [0, 1, 2, 3].map(function (h) { return pick(mine(DS.V), h, DS.V.aface ? DS.V.bx - DS.V.ax : DS.V.ax - DS.V.bx); }) : null, msg: msgT > 0 ? msg : "", miss: drawMap.miss, signs: drawMap.n, way: F && F.tgt ? path(F.tgt, last.x, last.y) : null, hit: battle ? [0, 1, 2].map(function (h) { var V = DS.V, m = mine(V), c = pick(m, h, V.aface ? V.bx - V.ax : V.ax - V.bx), b = reach(c, V.ax, V.ay, V.aface, V.bx, V.by, V.bface, V.bfrm); return [c, b, b ? Math.max(0, power(c, m, b) - (V.f39 & 28)) : 0]; }) : null }; };
  DS.test = { pick: pick, reach: reach, password: password, moves: moves, path: path, places: PL };

  DS.start({
    assets: { font: "assets/font.png", ezu: "assets/ezu.png", ezu_s: "assets/ezu_s.png", art: "assets/art.png" },
    font: { rows: ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ", "らりるれろわをんゃゅょっ\0\0ェ/", " \0\0\0アイウエオカキクケコサシ", "スセソタチツテトナニヌネノハヒフ", "ィホマミムメモヤユヨラリルレロワ", "ォンャュョッー", "ABCDEFGHIJKLMNOP", "QRSTUVWXYZ"], daku: "above", dakuIdx: 0x3C, handakuIdx: 0x3D, alias: { "ヘ": "へ", "ァ": "ア", "ゥ": "ウ", "ヲ": "ォ", "ぁ": "あ", "ぃ": "い", "ぅ": "う", "ぇ": "え", "ぉ": "お", "　": " " } },
    update: update, draw: draw, tap: tap, closed: function () { persist(true); }
  });
})();
