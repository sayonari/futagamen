/* ドラゴンクエストIII 2画面目：昼と夜で色の変わる冒険の書
 *  ちず     … 描いた世界地図（町の名前・昼夜の空・4 人の HP と MP）→ ひろく → ちかく（ゲームの絵）．町や洞窟の中は，本体のメモリから描いた本物の地図（live.js）
 *  つよさ／もちもの／じゅもん … 4 人ぶん．どのページでも，上の帯に 4 人の HP と MP
 *  ずかん   … 敵の絵・出会った数・倒した数・強さ
 *  くわしく … こうげき力・しゅび力・次のレベルまで・状態（DS.ext だけ）
 *  宴       … 配信むけ：冒険の日誌・きょうの冒険・冒険ビンゴ・お題ルーレット・ネタバレ防止の切り替え（utage.js，utage_data.js）
 *  戦闘中は自動で「たたかい」画面（敵の絵・1 体ごとの HP・あと何回くらい）に切り替わる
 * 名前や強さの表，呪文の並び順，世界地図のデータは build.py が ROM から作る assets/data.js（window.DQ3）を使う．絵の部品は deco.js と book.js．
 */
(function () {
  "use strict";
  var W = 320, K = window.DK, B = window.BK, C = B.C;
  var D = window.DQ3 || { items: [], spells: [], mons: [], classes: [], order: [[], [], []], places: [], ntiles: 0, ids: "" };
  var TABS = ["ちず", "つよさ", "もちもの", "じゅもん", "ずかん", "くわしく", "宴"];
  var tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 2), page = +(DS.q.get("page") || 0), sel = +(DS.q.get("sel") || 0), who = +(DS.q.get("who") || 0), spPage = 0;
  var showWorld = DS.q.get("world") === "1", peek = false;
  var N = 256, IDS = new Uint8Array(N * N);
  try { var bin = atob(D.ids); for (var i = 0; i < bin.length && i < IDS.length; i++) IDS[i] = bin.charCodeAt(i); } catch (e) {}

  // 場所の種類の呼び名（世界地図の絵から分けたもの）と，実際に歩いて確かめたマップ番号の呼び名（NOTES.md）
  var KIND = { town: "まち", castle: "しろ", cave: "どうくつ", hokora: "ほこら", tower: "とう", pyramid: "ピラミッド", hole: "あな", oasis: "オアシス" };
  var HOME = D.home || "まち", MAPN = { 0: HOME, 65: HOME + " じたく 2かい", 70: HOME + "のしろ 1かい", 71: HOME + "のしろ 2かい" };      // 地名は build.py が ROM の地名の表から読む
  function placeLabel(p) { return p.map === 0 ? MAPN[0] : KIND[p.kind] || "？"; }

  // ---- 保存するもの ----
  var save = DS.load("dq3_ds", { seen: {}, kills: {}, maxhp: {}, lastWorld: { x: 169, y: 218 } });
  delete save.visited; try { localStorage.removeItem("dq3_trail_w"); } catch (e) {}      // 前の版の「行った所」と世界地図の足あとは捨てる
  // 町や洞窟の絵が読めない環境（DS.ext でない）だけ：通ったマスを並べて地図の代わりにする
  var trails = {}, trailDirty = false;
  function persist() { DS.save("dq3_ds", save); }
  function trail(key, n) {
    if (trails[key]) return trails[key];
    var t = new Uint8Array(n), s = DS.load("dq3_trail_" + key, null);
    if (s) { try { var b = atob(s); for (var i = 0; i < b.length && i < n; i++) t[i] = b.charCodeAt(i); } catch (e) {} }
    return (trails[key] = t);
  }
  function saveTrails() {
    if (!trailDirty) return; trailDirty = false;
    for (var k in trails) if (trails[k].dirty) {
      var s = "", t = trails[k]; for (var i = 0; i < t.length; i++) s += String.fromCharCode(t[i]);
      DS.save("dq3_trail_" + k, btoa(s)); t.dirty = false;
    }
  }
  setInterval(saveTrails, 10000);

  // ---- 見た目：革の表紙と紙の色は，ゲームの中の時刻で変わる（ひる＝緑青，ゆうがた＝あかね，よる＝月明かり，あけがた＝ふじ色） ----
  var SKIN = {
    day: { key: "day", cover: "#14524c", cover2: "#0a2c2c", grain: "#0c3c38", glow: "rgba(60,170,140,.45)", gold: "#e0b050", ink: "#3a2210", sub: "#80602f", red: "#b02a14", blue: "#1c5c9c", green: "#2f7a22", line: "rgba(110,70,30,.38)", paper: "#f0e2b8", paper2: "#e2cc98", stain: "#a87c3c", btn: "#1c7468", btn2: "#0c4440", btnInk: "#fff4d0", btnLine: "#06282a", tabOn: "#fff0c0", tabOn2: "#ecca88", tabOff: "#1c6860", tabOff2: "#0e403e", tabInk: "#0c4844", tabInk2: "#f4e8c0", bar: "#06201f", well: "#cfe4cc", label: "#4a1408", halo: "rgba(255,244,206,.95)" },
    dusk: { key: "dusk", cover: "#7c3420", cover2: "#3c1420", grain: "#5a2018", glow: "rgba(240,130,60,.5)", gold: "#f0b050", ink: "#40200c", sub: "#8c5a2c", red: "#b02a14", blue: "#24548c", green: "#3c7420", line: "rgba(130,60,30,.38)", paper: "#fadcac", paper2: "#ecb880", stain: "#b8682c", btn: "#a84820", btn2: "#6c2414", btnInk: "#fff0c8", btnLine: "#3c100c", tabOn: "#ffe4b0", tabOn2: "#f0b070", tabOff: "#94442a", tabOff2: "#5a2420", tabInk: "#8a2c0c", tabInk2: "#ffe2b4", bar: "#2c0c10", well: "#f0dcb0", label: "#581808", halo: "rgba(255,232,190,.95)" },
    night: { key: "night", cover: "#1c2458", cover2: "#0a0e2c", grain: "#10163c", glow: "rgba(110,140,230,.42)", gold: "#c8d0e8", ink: "#141c40", sub: "#4c5884", red: "#a01c3c", blue: "#1c4ca8", green: "#1c6448", line: "rgba(40,56,110,.36)", paper: "#d4dcf0", paper2: "#aebcdc", stain: "#7084b4", btn: "#3c4c9c", btn2: "#1c2660", btnInk: "#f0f4ff", btnLine: "#080c28", tabOn: "#e8eeff", tabOn2: "#b0bee4", tabOff: "#2c387c", tabOff2: "#161e4c", tabInk: "#1c2868", tabInk2: "#d4dcf8", bar: "#060820", well: "#c4d2ec", label: "#fff6cc", halo: "rgba(10,16,52,.92)" },
    dawn: { key: "dawn", cover: "#54406c", cover2: "#241c3c", grain: "#3c2c50", glow: "rgba(220,150,190,.42)", gold: "#ecc088", ink: "#30203c", sub: "#70587c", red: "#a8243c", blue: "#2c5498", green: "#2c6c40", line: "rgba(90,60,100,.36)", paper: "#f0dce0", paper2: "#d8bccc", stain: "#a87c94", btn: "#6c5090", btn2: "#3c2c58", btnInk: "#fff0f0", btnLine: "#1c1028", tabOn: "#fce8e8", tabOn2: "#dcc0d0", tabOff: "#5c4678", tabOff2: "#342848", tabInk: "#4c2c60", tabInk2: "#f4e0ec", bar: "#160e24", well: "#dcd0e0", label: "#3c1838", halo: "rgba(255,238,240,.95)" }
  };
  function phase(t) { return t <= 30 ? "あさ" : t <= 90 ? "ひる" : t <= 120 ? "ゆうがた" : t <= 180 ? "よる" : "よあけまえ"; }
  function skinOf(t) { return t <= 90 ? "day" : t <= 120 ? "dusk" : t <= 180 ? "night" : "dawn"; }
  function isNight(t) { return t > 120; }
  function hpColor(v, m) { if (!v) return "r"; var r = m > 0 ? v / m : 0; return r > 0.5 ? "n" : r > 0.25 ? "y" : "r"; }
  // 仲間 k（0〜3）．$07B1+k が $FF なら居ない
  function has(V, k) { return V["pt" + k] !== 0xFF && V["pt" + k] !== undefined; }
  function members(V) { var o = []; for (var k = 0; k < 4; k++) if (has(V, k)) o.push(k); return o; }
  function alive(V, k) { return ((V["st" + k] >> 8) & 0x80) !== 0; }
  function condition(V, k) {
    if (!alive(V,k)) return "しに";
    var st=V["st"+k]>>8, names=[];
    if(st&0x20) names.push("どく");
    if(st&0x40) names.push("まひ");
    return names.length?names.join("・"):"生存";
  }
  function nameGlyphs(V, k, x, y, c) {
    [V["nm" + k + "_0"] & 255, V["nm" + k + "_0"] >> 8, V["nm" + k + "_1"] & 255, V["nm" + k + "_1"] >> 8].forEach(function (b, i) { if (b > 0 && b < 0x90) DS.glyph(b, x + i * 8, y, c || "w"); });
  }
  function exp(V, k) { return V["ex" + k] + V["exh" + k] * 65536; }
  function gold(V) { return V.gold + V.goldh * 65536; }
  function itemsOf(V, k) {
    var o = [];
    for (var j = 0; j < 4; j++) { var v = V["it" + k + "_" + j]; [v & 255, v >> 8].forEach(function (b) { if (b !== 0xFF) o.push({ id: b & 0x7F, e: b >> 7 }); }); }
    return o;
  }
  // 覚えた呪文：1 人 8 バイト．勇者は表 0 の 32 個（戦闘 24＋移動中 8）を前半 4 バイトに，
  // ほかの職業は魔法使い系（表 1）を前半 4 バイト，僧侶系（表 2）を後半 4 バイトに持つ
  function spellsOf(V, k) {
    var bytes = [], o = [], seenId = {};
    for (var j = 0; j < 4; j++) { var v = V["sp" + k + "_" + j]; bytes.push(v & 255, v >> 8); }
    var hero = V["cls" + k] === 0, tabs = hero ? [[0, 0]] : [[1, 0], [2, 4]];
    tabs.forEach(function (tb) {
      for (var i = 0; i < 32; i++) if ((bytes[tb[1] + (i >> 3)] >> (i & 7)) & 1) {
        var id = D.order[tb[0]][i]; if (id === undefined || id === 0xFF) continue;
        if (seenId[id]) { if (i >= 24) seenId[id].f = 1; continue; }
        o.push(seenId[id] = { id: id, f: i >= 24 ? 1 : 0, b: i < 24 ? 1 : 0 });
      }
    });
    return o;
  }
  // 昼夜：$06DF は世界地図を 1 歩あるくごとに 1 増え，203 の次は 0．画面の色が変わる境目（31，61，91，121，151，181）は実測（phase，skinOf）
  // 部品（book.js）へ渡す仲間の形
  function party(V) {
    return members(V).map(function (k) {
      var st = condition(V, k); return { k: k, spr: "c" + (V["cls" + k] & 15), lv: V["lv" + k], cls: D.classes[V["cls" + k] & 7] || "？", hp: V["hp" + k], mhp: V["mhp" + k], mp: V["mp" + k], mmp: V["mmp" + k], alive: alive(V, k), bad: st === "生存" || st === "しに" ? "" : st,
        name: function (x, y, z, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); nameGlyphs(V, k, 0, 0, c); g.restore(); } };
    });
  }

  // ---- 戦闘 ----
  // $32 が $FD の間を戦闘中とする（実測．NOTES.md）．敵は最大 8 枠：HP は $0500+2k，生きている印は $0531+2k のビット 7．
  // グループ（最大 4）の敵の番号は $056D〜，出たときの数は $0571〜．枠はグループ順に前から詰めて割り当てられる
  function inBattle(V) { return V.bf === 0xFD; }
  var battle = null;
  function groupsOf(V) {
    var o = [], s = 0;
    for (var g = 0; g < 4; g++) { var id = V["gm" + g], n = V["gc" + g]; if (id === 0xFF || id === undefined || !n || id >= D.mons.length) continue; o.push({ id: id, n: n, s: s }); s += n; }
    return o;
  }
  function sig(gs) { return gs.map(function (g) { return g.id + ":" + g.n; }).join(","); }
  function update(V, first) { if (first) battle = null; track(V); UT.update(V, first); }
  function track(V) {
    if (!DS.ext && tab === 5) tab = 0;
    var bt = inBattle(V), world = V.area === 0;
    if (!bt && world) save.lastWorld = (V.under & 2) ? { x: V.wx, y: V.wy, u: 1 } : { x: V.wx, y: V.wy };
    else if (!bt && DS.ext) Live.update(V);
    else if (!bt && V.mw && V.mh && V.px < V.mw && V.py < V.mh) {
      var t2 = trail("m" + V.map + "_" + V.mw + "x" + V.mh, V.mw * V.mh), i2 = V.py * V.mw + V.px;
      if (!t2[i2]) { t2[i2] = 1; t2.dirty = true; trailDirty = true; }
    }
    // 戦闘：始まったらグループと HP を控え，終わったときに「出会った」「倒した」を数える
    if (bt) {
      var gs = groupsOf(V), any = false, k;
      for (k = 0; k < 8; k++) if (V["eh" + k] > 0 && (V["es" + k] & 0x80)) any = true;
      if (gs.length && (any || battle) && (!battle || (battle.sig !== sig(gs) && !battle.hit))) battle = { sig: sig(gs), gs: gs, max: [0, 0, 0, 0, 0, 0, 0, 0], hp: [0, 0, 0, 0, 0, 0, 0, 0], hit: false };
      if (battle) for (k = 0; k < 8; k++) {
        var hp = V["eh" + k];
        if (battle.max[k] && hp < battle.hp[k]) battle.hit = true;
        if (hp > battle.max[k]) battle.max[k] = hp;
        battle.hp[k] = hp;
      }
    } else if (battle) {
      battle.gs.forEach(function (g) {
        save.seen[g.id] = (save.seen[g.id] || 0) + 1;
        for (var k = g.s; k < g.s + g.n && k < 8; k++) {
          if (battle.max[k] > (save.maxhp[g.id] || 0)) save.maxhp[g.id] = battle.max[k];
          if (battle.max[k] && battle.hp[k] === 0) save.kills[g.id] = (save.kills[g.id] || 0) + 1;
        }
      });
      persist(); battle = null; peek = false; B.battleEnd();
    }
  }

  // ---- ちず ----
  // 名前：ルーラで行ける町は build.py が ROM の行き先の表から読む（places の n）．ほかは入って確かめたマップ番号ごとの呼び名，それも無ければ種類
  var SPOT = { 63: "シャンパーニのとう", 60: "ナジミのとう", 61: "ガルナのとう", 62: "アープのとう", 59: "ピラミッド", 21: "テドン", 22: "ムオル", 19: "ルザミ", 24: "かいぞくのいえ", 3: "バラモスのしろ", 37: "レイアムランド", 55: "ラーのどうくつ", 53: "ジパングのどうくつ" };
  function spotName(p) { return p.n !== undefined && D.names ? B.kn(D.names[p.n]) : SPOT[p.map] || ""; }
  // 名前を伏せるかどうかの鍵（場所の一覧の番号）と，伏せている名前の組（作り置きの絵の名前に足す）
  function placeKey(p) { return "p" + D.places.indexOf(p); }
  function lore() { var k = UT.spoil() ? "h" : "", i; if (k) for (i = 0; i < D.places.length; i++) k += UT.hides("p" + i) ? 0 : 1; return k; }
  function deep(p) { return !p || ["cave", "tower", "pyramid", "hole"].indexOf(p.kind) >= 0; }
  // いま入っている場所：世界地図の上の位置（中にいる間も残る）にいちばん近い印
  function placeAt(V) { var b = null, bd = 4; ((V.under & 2) ? D.low || [] : D.places).forEach(function (p) { var d = Math.abs(wrapD(p.x, V.wx)) + Math.abs(wrapD(p.y, V.wy)); if (d < bd) { bd = d; b = p; } }); return b; }
  function mapName(V) { if (MAPN[V.map] && !(V.under & 2)) return B.kn(MAPN[V.map]); for (var i = 0; i < D.places.length && !(V.under & 2); i++) if (D.places[i].map === V.map) return spotName(D.places[i]) || KIND[D.places[i].kind]; var q = placeAt(V); return q ? spotName(q) || KIND[q.kind] : "この場所の地図"; }
  function lead(V) { var ms = members(V); return "c" + (ms.length ? V["cls" + ms[0]] & 15 : 0); }
  function wrapD(a, b) { var d = ((a - b) % N + N) % N; return d > N / 2 ? d - N : d; }      // 地図は上下左右がつながっている
  var TINT = { day: null, dusk: "#ffc890", night: "#6c84d8", dawn: "#d0b4dc" };
  // 描いた世界地図（1 辺 side 画素の絵を，論理 w の大きさで）に，その時刻の色を重ねて作り置きする
  function atlas(im, key, w, sk, fn) {
    return K.tex("atlas" + key + sk + lore(), w, w, function (g) {
      var o = DS.g; if (im && im.width) g.drawImage(im, 0, 0, w, w); if (TINT[sk]) { g.globalCompositeOperation = "multiply"; g.fillStyle = TINT[sk]; g.fillRect(0, 0, w, w); g.globalCompositeOperation = "source-over"; }
      DS.g = g; try { fn(g); } finally { DS.g = o; }
    });
  }
  function icons(u, sk, big) {
    var g = DS.g, list = []; D.places.forEach(function (p) {
      var x = (p.x + p.w / 2) * u, y = (p.y + p.h / 2) * u, n = p.kind === "town" && p.w === 2 ? "town2" : p.kind, z = K.size(n), s = (big ? p.kind === "castle" || p.kind === "town" ? 13 : 11 : p.kind === "castle" || p.kind === "town" ? 9 : 7.4) / Math.max(1, z[0], z[1]), hid = UT.hides(placeKey(p)), nm = hid ? "" : spotName(p);
      if (sk === "night" && (p.kind === "town" || p.kind === "castle" || p.kind === "oasis")) { var r = big ? 15 : 10; g.fillStyle = K.rad(g, x, y, 1, r, ["rgba(255,214,110,.95)", "rgba(255,170,60,0)"]); g.fillRect(x - r, y - r, r * 2, r * 2); }
      if (p.kind === "hole") { g.fillStyle = "#1c0c20"; g.beginPath(); g.ellipse(x, y, big ? 5 : 3.4, big ? 3.6 : 2.5, 0, 0, 7); g.fill(); g.strokeStyle = "#e8d0a0"; g.lineWidth = 0.8; g.stroke(); }
      else if (p.kind === "oasis") { K.sticker("castle", x, y, 0.28 * (big ? 1.45 : 1), { edge: 1, color: "#3c1c08", flat: true }); } else K.sticker(n, x, y, s, { edge: big ? 1.3 : 1, color: sk === "night" ? "#0c1238" : "#3c1c08", flat: true });
      list.push({ x: x, y: y, s: nm || (big && !hid ? KIND[p.kind] : ""), dup: !nm, r: big ? 6.5 : 4.6, must: p.n !== undefined, z: big ? nm ? 10 : 8 : p.n !== undefined ? 8.6 : 7.6 });
    }); return list;
  }
  function rose(g, x, y, r) {      // 羅針盤（自作）
    g.save(); g.translate(x, y); g.globalAlpha = 0.85; g.strokeStyle = C.gold; g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, r * 0.62, 0, 7); g.stroke(); for (var i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); var q = i & 1 ? r * 0.55 : r; g.fillStyle = "#fff4d0"; g.beginPath(); g.moveTo(0, -q); g.lineTo(r * 0.13, -r * 0.16); g.lineTo(0, 0); g.fill(); g.fillStyle = i ? "#8a5a20" : "#c02818"; g.beginPath(); g.moveTo(0, -q); g.lineTo(-r * 0.13, -r * 0.16); g.lineTo(0, 0); g.fill(); g.restore(); } g.restore();
  }
  // 空の窓：太陽と月が，いまの時刻の所に出る
  function sky(V, x, y, w, h) {
    var g = DS.g, t = V.time, night = isNight(t), sk = skinOf(t), q = night ? (t - 121) / 83 : t / 121, left = t <= 120 ? 121 - t : 204 - t;
    K.put("sky" + sk + w, x, y, w, h, function (g) { var c = { day: ["#2c84e0", "#a0dcfc"], dusk: ["#6c3c8c", "#ffa050"], night: ["#060a28", "#2c3c80"], dawn: ["#2c3470", "#f0a4a0"] }[sk], R = K.rnd(5), i; K.rr(g, 0, 0, w, h, 4); g.save(); g.clip(); g.fillStyle = K.grad(g, 0, 0, 0, h, c); g.fillRect(0, 0, w, h); if (night) for (i = 0; i < 40; i++) { g.globalAlpha = 0.3 + R() * 0.7; g.fillStyle = "#fff"; g.fillRect(R() * w, R() * h * 0.7, 0.7, 0.7); } g.globalAlpha = 1; g.fillStyle = night ? "#0a1230" : sk === "dusk" ? "#4c2440" : "#2c7844"; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h - 8); for (i = 0; i <= w; i += 6) g.lineTo(i, h - 7 - Math.sin(i * 0.11) * 3); g.lineTo(w, h); g.fill(); g.restore(); g.strokeStyle = C.gold; g.lineWidth = 0.9; K.rr(g, 0.4, 0.4, w - 0.8, h - 0.8, 4); g.stroke(); });
    var sx = x + 9 + q * (w - 18), sy = y + h - 9 - Math.sin(q * Math.PI) * (h - 17); g.fillStyle = K.rad(g, sx, sy, 2, 13, [night ? "rgba(230,236,255,.8)" : "rgba(255,240,150,.95)", "rgba(255,220,120,0)"]); B.box(x + 1, y + 1, w - 2, h - 2, function () { g.fillRect(sx - 13, sy - 13, 26, 26); g.fillStyle = night ? "#fff8dc" : "#ffd83c"; g.beginPath(); g.arc(sx, sy, 5.4, 0, 7); g.fill(); if (night) { g.fillStyle = "#1c2860"; g.beginPath(); g.arc(sx + 2.6, sy - 1.6, 4.4, 0, 7); g.fill(); } });
    return left;
  }
  function drawBook(V, px, py) {      // ぜんたい：見開きの世界地図と，仲間のページ
    var g = DS.g, sk = skinOf(V.time), ms = party(V), here = V.area === 0, x = 214, w = 102, u = 200 / N; B.cover(); B.frame(6, 6, 200, 200);
    g.drawImage(atlas(DS.img.atlas, "s", 200, sk, function () { rose(DS.g, 94, 185, 11); B.labels(icons(u, sk, false), 0, 0, 200, 200); }), 6, 6, 200, 200); B.hero(6 + (px + 0.5) * u, 6 + (py + 0.5) * u, 1, lead(V)); DS.hit("zoom", 6, 6, 200, 200);
    B.page(x, 3, w, 206, "side", 11); var left = sky(V, x + 5, 7, w - 10, 27); B.serif(phase(V.time), x + 7, 35.6, 10, C.ink, "left", 44); K.fitx((isNight(V.time) ? "あさまで " : "よるまで ") + left + "歩", x + w - 6, 36.6, 8.6, C.sub, "right", 52);
    B.rule(x + 6, 48.4, w - 12); B.column(ms, x + 6, 51.4, w - 12, 32.4); if (!ms.length) K.fitx("冒険の はじまり", x + w / 2, 100, 10, C.sub, "center", 88);
    B.rule(x + 6, 180.4, w - 12); K.num("G", x + 7, 182.4, 1, C.sub); K.num(gold(V), x + w - 7, 182.4, 1, "#8a6000", { al: "right" }); if (here) B.plate("zoom", x + 6, 192.6, w - 12, 14, "ひろげて 見る"); else B.plate("here", x + 6, 192.6, w - 12, 14, "いまの 場所へ");
  }
  var MY = 42, MH = 172;
  function foot(V, s, btns) { var g = DS.g, x = W - 4, i; g.fillStyle = K.grad(g, 0, 195, 0, 214, [C.cover, C.cover2]); g.fillRect(0, 195, W, 19); g.fillStyle = C.gold; g.fillRect(0, 194.4, W, 0.9); for (i = btns.length - 1; i >= 0; i--) { x -= btns[i][2]; B.plate(btns[i][0], x, 196.6, btns[i][2] - 3, 15.4, btns[i][1]); } K.fitx(s, 7, 199, 11, C.btnInk, "left", x - 12, true); }
  // 下の世界（$2F のビット 1．町や洞窟の中ではビット 0 も立つ．ルーラの行き先が表の 15 番目からのとき，ゲームが 2 を入れる）：地形の絵は撮っていないので，町の位置と現在地だけの略図を出す（上の世界の地図に重ねない）
  function drawUnder(V, px, py) {
    var g = DS.g, x = 214, w = 102, u = 200 / 144, ms = party(V); B.cover(); B.frame(6, 6, 200, 200);
    K.put("under" + lore(), 6, 6, 200, 200, function (g) {
      g.fillStyle = K.rad(g, 100, 100, 20, 150, ["#2c3c5c", "#101830"]); g.fillRect(0, 0, 200, 200); g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 0.6; for (var i = 1; i < 9; i++) { g.beginPath(); g.moveTo(i * 22.2, 0); g.lineTo(i * 22.2, 200); g.moveTo(0, i * 22.2); g.lineTo(200, i * 22.2); g.stroke(); }
    });
    var list = []; (D.low || []).forEach(function (p) { var qx = (p.x + 0.5) * u, qy = (p.y - 0.5) * u; K.sticker("town", 6 + qx, 6 + qy, 9 / Math.max(1, K.size("town")[0]), { edge: 1, color: "#3c1c08", flat: true }); list.push({ x: 6 + qx, y: 6 + qy, s: B.kn(D.names[p.n]), r: 4.6, must: true, z: 9.6 }); });
    B.labels(list, 6, 6, 200, 200); B.box(6, 6, 200, 200, function () { B.hero(6 + (px + 0.5) * u, 6 + (py + 0.5) * u, 1, lead(V)); });
    B.page(x, 3, w, 206, "side", 11); B.serif("下の世界", x + w / 2, 10, 14, C.red, "center", w - 10); K.fitx("町の位置だけの略図", x + w / 2, 30, 8.6, C.sub, "center", w - 10); B.rule(x + 6, 48.4, w - 12); B.column(ms, x + 6, 51.4, w - 12, 32.4);
    B.rule(x + 6, 180.4, w - 12); K.num("G", x + 7, 182.4, 1, C.sub); K.num(gold(V), x + w - 7, 182.4, 1, "#8a6000", { al: "right" }); if (V.area !== 0) B.plate("here", x + 6, 192.6, w - 12, 14, "いまの 場所へ");
  }
  function drawWorld(V, px, py, here) {
    if (here ? (V.under & 2) : save.lastWorld.u) { drawUnder(V, px, py); return; }
    if (zoom === 2) { drawBook(V, px, py); return; }
    var g = DS.g, sk = skinOf(V.time), mh = 195 - MY, left = V.time <= 120 ? 121 - V.time : 204 - V.time;
    if (zoom === 1) {      // ひろく：描いた地図を画面いっぱいに．町の名前は全部
      var s = 1000 / 3, u = s / N, im = atlas(DS.img.atlasL, "l", s, sk, function () { B.labels(icons(u, sk, true), 0, 0, s, s); }), ox = Math.max(0, Math.min(s - W, (px + 0.5) * u - W / 2)), oy = Math.max(0, Math.min(s - mh, (py + 0.5) * u - mh / 2));
      ox = Math.round(ox * 3) / 3; oy = Math.round(oy * 3) / 3; B.box(0, MY, W, mh, function () { g.drawImage(im, -ox, MY - oy, s, s); B.hero((px + 0.5) * u - ox, MY + (py + 0.5) * u - oy, 1, lead(V)); });
    } else {               // ちかく：ゲームの絵そのまま（1 マス 16）
      var x0 = 152 - px * 16, y0 = MY + 72 - py * 16, tl = DS.img.tiles, y, x;
      B.box(0, MY, W, mh, function () {
        for (y = py - 5; y <= py + 6; y++) for (x = px - 10; x <= px + 11; x++) { var id = IDS[((y % N + N) % N) * N + (x % N + N) % N]; if (tl && tl.naturalWidth) g.drawImage(tl, (id & 15) * 16, (id >> 4) * 16, 16, 16, x0 + x * 16, y0 + y * 16, 16, 16); }
        if (TINT[sk]) { g.globalCompositeOperation = "multiply"; g.fillStyle = TINT[sk]; g.fillRect(0, MY, W, mh); g.globalCompositeOperation = "source-over"; }
        D.places.forEach(function (p) { if (UT.hides(placeKey(p))) return; var qx = x0 + (px + wrapD(p.x, px)) * 16, qy = y0 + (py + wrapD(p.y, py)) * 16; if (qx < -40 || qx > W + 8 || qy < MY - 20 || qy + p.h * 16 + 15 > 195) return; B.sign(spotName(p) || placeLabel(p), qx + p.w * 8, qy + p.h * 16 + 1, 10); });
        B.hero(x0 + px * 16 + 8, y0 + py * 16 + 13, 1.333, lead(V));
      });
    }
    foot(V, here ? phase(V.time) + "　" + (isNight(V.time) ? "あさまで " : "よるまで ") + left + "歩" : "せかいちず", (here ? [] : [["here", "いまの 場所へ", 84]]).concat([["zoom", zoom === 1 ? "ちかくを 見る" : "せかいを 見る", 88]])); DS.hit("zoom", 0, MY, W, mh); B.strip(party(V));
  }
  // 町・城・洞窟の中：本物の地図（屋根は描かないので，建物の中も見える）．タッチで ちかく（1 マス 16 画素）⇔ ぜんたい
  var inZoom = +(DS.q.get("in") || 0);
  function drawInside(V) {
    var g = DS.g, mw = V.mw, hh = V.mh, L = DS.ext ? Live.get() : null, mh = 195 - MY, x, y; B.cover();
    if (UT.spoil() && V.map > 0 && V.map !== 65 && V.map !== 70 && V.map !== 71 && deep(placeAt(V))) UT.lid(30, MY + 10, 260, 134, "この 地図は ふせてあります"); else if (L) {
      var pw = L.w * 16, ph = L.h * 16, sc = inZoom ? Math.min(1, (W - 8) / pw, (mh - 6) / ph) : 1, vw = W / sc, vh = mh / sc;
      var cx = pw <= vw ? (pw - vw) / 2 : Math.max(0, Math.min(pw - vw, V.px * 16 + 8 - vw / 2)), cy = ph <= vh ? (ph - vh) / 2 : Math.max(0, Math.min(ph - vh, V.py * 16 + 8 - vh / 2)), sx = Math.max(0, cx), sy = Math.max(0, cy), sw = Math.min(pw, vw), sh = Math.min(ph, vh);
      if (inZoom) B.frame((sx - cx) * sc, MY + (sy - cy) * sc, sw * sc, sh * sc);
      B.box(0, MY, W, mh, function () { g.imageSmoothingEnabled = sc < 1; if (g.imageSmoothingQuality) g.imageSmoothingQuality = "high"; g.drawImage(L.cv, sx, sy, sw, sh, (sx - cx) * sc, MY + (sy - cy) * sc, sw * sc, sh * sc); g.imageSmoothingEnabled = false; if (V.px < mw && V.py < hh) B.hero((V.px * 16 + 8 - cx) * sc, MY + (V.py * 16 + 13 - cy) * sc, sc < 1 ? 1 : 1.333, lead(V)); });
      DS.hit("inzoom", 0, MY, W, mh);
    } else if (mw && hh && !DS.ext) {
      var cs = Math.max(2, Math.min(8, Math.floor(Math.min(300 / mw, (mh - 14) / hh)))), ox = Math.round((W - mw * cs) / 2), oy = MY + Math.round((mh - hh * cs) / 2); B.page(ox - 6, oy - 5, mw * cs + 12, hh * cs + 10, "auto" + mw + hh, 5); g.fillStyle = "rgba(70,40,20,.75)"; g.fillRect(ox, oy, mw * cs, hh * cs);
      var t = trail("m" + V.map + "_" + mw + "x" + hh, mw * hh); g.fillStyle = "#e8c070"; for (var i = 0; i < t.length; i++) if (t[i]) g.fillRect(ox + (i % mw) * cs, oy + ((i / mw) | 0) * cs, cs, cs); if (V.px < mw && V.py < hh) B.hero(ox + (V.px + 0.5) * cs, oy + (V.py + 0.8) * cs, 1, lead(V));
    }
    foot(V, mapName(V), (L ? [["inzoom", inZoom ? "ちかくを 見る" : "ぜんたいを 見る", 88]] : []).concat([["world", "せかいちず", 76]])); B.strip(party(V));
  }
  function drawMap(V) {
    if (V.area === 0) drawWorld(V, V.wx, V.wy, true);
    else if (showWorld) drawWorld(V, save.lastWorld.x, save.lastWorld.y, false);
    else drawInside(V);
  }

  // ---- 4 人ならべたページ：1 人ぶんの紙は横 78 ----
  function sheets(V, key, fn) { B.cover(); var ms = party(V); B.strip(ms); ms.forEach(function (m, i) { var x = 2 + i * 79; B.page(x, 45, 78, 166, key + i % 2, 5 + i * 4); fn(m, m.k, x + 6, 66); }); if (!ms.length) { B.page(40, 90, 240, 60, "none", 3); K.fitx("仲間が まだいません", 160, 113, 13, C.ink, "center", 220); } }
  function drawStatus(V) {
    sheets(V, "st", function (m, k, x, w) {
      B.serif(m.cls, x + w / 2, 49, 12, C.red, "center", w); B.rule(x, 64, w);
      [["HP", m.mhp, C.green], ["MP", m.mmp, C.blue]].forEach(function (r, i) { K.fitx("さいだい" + r[0], x, 68 + i * 14, 9.5, C.sub, "left", 40); K.num(r[1], x + w, 68.6 + i * 14, 1, r[2], { al: "right" }); }); B.rule(x, 95, w);
      [["ちから", "str"], ["すばやさ", "agi"], ["たいりょく", "vit"], ["かしこさ", "int"], ["うんのよさ", "luk"]].forEach(function (r, i) { var y = 99 + i * 16.4; K.fitx(r[0], x, y, 10.5, C.ink, "left", V[r[1] + k] > 99 ? 33 : 45); K.num(V[r[1] + k], x + w, y + 0.6, 1.333, C.red, { al: "right" }); B.rule(x, y + 13, w); });
      K.fitx("けいけん", x, 183, 9.5, C.sub, "left", 44); K.num(exp(V, k), x + w, 194, 1, "#8a6000", { al: "right" });
    });
  }

  // $94AE/$951F と同じ計算．能力は現在の値，装備の係数は手元のROMから生成．
  function combatStats(V, k) {
    if (!D.equipPower) return null;
    var its = itemsOf(V,k).filter(function (it) { return it.e; }), eq = [null,null,null,null];
    its.forEach(function (it) {
      var n=it.id, slot=n<0x20 || n===0x4A ? 0 : n<0x38 ? 1 : n<0x3F ? 2 : n<0x47 ? 3 : -1;
      if (slot>=0 && eq[slot]===null) eq[slot]=n;
    });
    var str=V["str"+k], agi=V["agi"+k], cls=V["cls"+k]&7;
    if (its.some(function(it){return it.id===0x4B;})) agi=Math.min(255,agi*2);
    var attack=str, defense=agi>>1, weapon=eq[0];
    if (weapon!==null) {
      var p=D.equipPower[weapon];
      attack=cls!==6 || weapon===9 ? str+p : weapon===0x4A ? str+55 : Math.max(0,str-(p>>1));
    }
    for(var i=1;i<4;i++) if(eq[i]!==null) defense+=D.equipPower[eq[i]];
    return {attack:attack,defense:defense};
  }
  function drawDetails(V) {
    if (!DS.ext) { B.cover(); B.strip(party(V)); B.page(30, 90, 260, 60, "no", 3); K.fitx("自前アプリで使えます", 160, 113, 13, C.ink, "center", 240); return; }
    sheets(V, "dt", function (m, k, x, w) {
      var st = combatStats(V, k), next = V.nextExp, cn = condition(V, k), value = "--"; if (V["lv" + k] >= 99) value = "最大LV"; else if (Array.isArray(next) && next.length === 12) { var n = next[k * 3] + next[k * 3 + 1] * 256 + next[k * 3 + 2] * 65536; if (n >= exp(V, k) && n < 10000000) value = String(n - exp(V, k)); }
      K.fitx("こうげき", x, 50, 10, C.sub, "left", w); B.serif(st ? String(st.attack) : "--", x + w, 57, 27, C.red, "right", w); B.rule(x, 88, w);
      K.fitx("しゅび", x, 91, 10, C.sub, "left", w); B.serif(st ? String(st.defense) : "--", x + w, 98, 27, C.blue, "right", w); B.rule(x, 129, w);
      K.fitx("次のLVまで", x, 132, 10, C.sub, "left", w); B.serif(value, x + w, 144, 19, "#8a6000", "right", w); B.rule(x, 167, w);
      B.serif(cn, x + w / 2, 173, 14, cn === "生存" ? C.green : C.red, "center", w);
    });
    if (members(V).length) { DS.g.fillStyle = "rgba(0,0,0,.35)"; K.card(8, 193, 304, 15, { c: C.paper, c2: C.paper2, r: 3, key: "nt" + C.key }); K.fitx("装備込みの基本値．戦闘中の呪文補正は含みません", 160, 195.6, 9.5, C.sub, "center", 294); }
  }

  // ---- もちもの ----
  function drawItems(V) {
    var keys = 0, orbs = 0;
    sheets(V, "it", function (m, k, x, w) {
      var its = itemsOf(V, k); if (!its.length) K.fitx("なし", x, 52, 10.5, C.sub, "left", 40);
      its.forEach(function (it, j) {
        var y = 49 + j * 16.4, key = it.id >= 88 && it.id <= 90, orb = it.id >= 119 && it.id <= 124; if (key) keys++; if (orb) orbs++;
        if (it.e) { K.rr(DS.g, x - 3, y + 0.4, 9, 11, 2); DS.g.fillStyle = C.red; DS.g.fill(); K.num("E", x - 2.4, y + 2, 1, "#fff"); } K.fitx(B.kn(D.items[it.id]) || "？", x + 8, y + 0.6, 10, key || orb ? C.blue : C.ink, "left", w - 7, key || orb); B.rule(x - 3, y + 13.4, w + 5);
      });
    });
    K.card(5, 184, 310, 25, { c: C.paper, c2: C.paper2, r: 4, line: C.gold, key: "gold" + C.key }); K.fitx("ゴールド", 13, 190.4, 11, C.ink, "left", 50); K.num(gold(V), 130, gold(V) > 99999 ? 190.4 : 189, gold(V) > 99999 ? 1.333 : 1.667, "#8a6000", { al: "right" });
    K.fitx("かぎ", 144, 187, 10, C.sub, "left", 24); K.num(keys, 184, 187, 1.333, C.blue, { al: "right" }); if (orbs || !UT.spoil()) { K.fitx("オーブ", 200, 187, 10, C.sub, "left", 34); K.num(UT.spoil() ? orbs : orbs + "/6", 262, 187, 1.333, C.blue, { al: "right" }); } K.fitx("いま持っている数", 144, 199, 8, C.sub, "left", 118); K.fitx("E＝そうび", 308, 191, 9.5, C.red, "right", 44);
  }

  // ---- じゅもん：上の札を押して人を選ぶ ----
  function drawSpells(V) {
    var ms = party(V), ks = members(V), g = DS.g; if (ks.indexOf(who) < 0) who = ks[0] || 0; B.cover(); B.strip(ms, who); B.page(3, 45, 314, 166, "sp", 12);
    var me = ms.filter(function (m) { return m.k === who; })[0], sp = spellsOf(V, who), per = 27, pages = Math.max(1, Math.ceil(sp.length / per)); spPage = spPage % pages; if (!me) return;
    K.artc(me.spr, 18, 56, 1); me.name(30, 51, 1.333, C.ink); K.fitx(me.cls, 80, 51, 11, C.red, "left", 60, true); K.fitx("おぼえた じゅもん", 158, 51, 10.5, C.sub, "left", 90); K.num(sp.length, 270, 50.6, 1.333, C.red, { al: "right" }); if (pages > 1) B.plate("sppage", 276, 47, 36, 15, (spPage + 1) + "/" + pages + " ▶"); B.rule(9, 64.6, 302);
    if (!sp.length) K.fitx("じゅもんを おぼえていない", 160, 116, 13, C.sub, "center", 280);
    sp.slice(spPage * per, spPage * per + per).forEach(function (s, i) {
      var x = 11 + (i % 3) * 102, y = 67 + (i / 3 | 0) * 14.2; g.fillStyle = s.b ? C.red : C.blue; g.beginPath(); g.arc(x + 3, y + 6.4, 2.6, 0, 7); g.fill(); if (s.b && s.f) { g.fillStyle = C.blue; g.beginPath(); g.arc(x + 3, y + 6.4, 2.6, -1.57, 1.57); g.fill(); } K.fitx(B.kn(D.spells[s.id]) || "？", x + 9, y + 0.6, 11, C.ink, "left", 88); B.rule(x, y + 13, 96);
    });
    [["たたかい", C.red], ["いどう中", C.blue], ["どちらでも", null]].forEach(function (r, i) { var x = 62 + i * 76, y = 202; g.fillStyle = r[1] || C.red; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); if (!r[1]) { g.fillStyle = C.blue; g.beginPath(); g.arc(x, y, 3, -1.57, 1.57); g.fill(); } K.fitx(r[0], x + 6, y - 5.4, 9.5, C.sub, "left", 62); });
  }

  // ---- ずかん ----
  function drawBook2(V) {
    var pages = Math.ceil(D.mons.length / B.PER) || 1; page = Math.max(0, Math.min(pages - 1, page)); B.cover(); B.strip(party(V));
    B.bestiary({ hide: UT.spoil(), n: D.mons.length, page: page, sel: sel, name: function (i) { return D.mons[i]; }, spr: function (i) { return "m" + i; }, seen: function (i) { return save.seen[i] || 0; }, kills: function (i) { return save.kills[i] || 0; },
      rows: function (i) { var m = D.ms && D.ms[i] || {}; return [["HP", m.hp], ["こうげき", m.atk], ["しゅび", m.def], ["けいけん", m.exp], ["ゴールド", m.g]]; } });
  }

  // ---- たたかい ----
  // 1 回のダメージのめやす：（こうげき力−しゅび力÷2）の 0.39〜0.6 倍（verify_damage.py で実測．会心は別）
  function hitOf(V, k, mon) { var st = combatStats(V, k); if (!st || !mon) return 0; return Math.max(0.5, (st.attack - mon.def / 2) * 0.49); }
  function drawBattle(V) {
    var ms = party(V), able = ms.filter(function (m) { return m.alive; }), big = 0, first = 0, gs = battle ? battle.gs.map(function (q) {
      var mon = D.ms && D.ms[q.id], av = 0, list = []; able.forEach(function (m) { av += hitOf(V, m.k, mon); }); av = able.length ? av / able.length : 0;
      for (var k = q.s; k < q.s + q.n && k < 8; k++) { var hp = V["eh" + k], h = av > 0 && hp > 0 ? Math.max(1, Math.ceil(hp / av)) : 0; big += h; if (h && !first) first = h; list.push({ hp: hp, max: Math.max(battle.max[k], hp), hits: h }); } return { n: D.mons[q.id], spr: "m" + q.id, list: list };
    }) : [];
    B.battle({ groups: gs, members: ms, kind: V.area === 0 ? "field" : "cave", time: skinOf(V.time), big: big > 999 ? 999 : big, note: "ふつうの こうげき" });
  }

  // ---- 宴（utage.js）に渡す，いまの様子 ----
  var ROWS = ["\u00000123456789あいうえお", "かきくけこさしすせそたちつてとな", "にぬねのはひふへほまみむめもやゆ", "よらりるれろわをんっゃゅょアイオ",
              "カキクコサシスタテトナソヌハヒフ", "ホマミムメモラルレロンエニネノャ", "ッ\u0000\u0000LMPV×。.\u0000\u0000\u0000\u0000？！", "「＊▶▼：‥\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000ー",
              "\u0000\u0000\u0000\u0000→ABCDEFGH"];
  function letter(b) { var c = (ROWS[b >> 4] || "").charAt(b & 15); return c === "\u0000" ? "" : c; }
  function message(V) { if (!V.bm) return undefined; var o = [], r, i, s; for (r = 0; r < 11; r++) { for (s = "", i = 0; i < 32; i++) s += letter(V.bm[r * 32 + i]); s = s.replace(/[゛゜ ]/g, ""); if (s) o.push(s); } return UT.base(o.join("\n")); }      // 戦いの文（画面の並び $2220〜 の 11 行．濁点は別の行なので落とす）
  function nameOf(V, k) { var a = V["nm" + k + "_0"], b = V["nm" + k + "_1"]; return B.kn([a & 255, a >> 8, b & 255, b >> 8].map(function (q) { return q === 0x6A ? "\u3099" : q === 0x6B ? "\u309a" : letter(q); }).join("").normalize("NFC").trim()); }
  // 敵：出たときの組の数だけ前から．仲間を呼ばれると，そのうしろの枠に増える（種類は組の表に増えないので，最後の組と同じとみなす）
  function foesNow(V) { var o = [], s = 0, id = 0; battle.gs.forEach(function (q) { for (var i = 0; i < q.n && s < 8; i++, s++) o.push({ k: s, id: q.id, hp: V["eh" + s] }); id = q.id; }); for (; s < 8; s++) if ((V["es" + s] & 0x80) && V["eh" + s] > 0) { battle.more = Math.max(battle.more || 0, s + 1); } for (s = o.length; s < (battle.more || 0); s++) o.push({ k: s, id: id, hp: V["eh" + s] }); return o; }
  function scan(V) {
    var ks = members(V), its = {}, eq = "", full = false, p = V.area === 0 ? null : placeAt(V), home = !(V.under & 2) && (V.map === 0 || V.map === 65), cas = V.map === 70 || V.map === 71; if (!ks.length || !V.mhp0 || !(V.lv0 >= 1 && V.lv0 <= 99)) return { ok: false };
    ks.forEach(function (k) { var l = itemsOf(V, k); if (l.length >= 8) full = true; l.forEach(function (it) { its[it.id] = (its[it.id] || 0) + 1; if (it.e) eq += k + ":" + it.id + ","; }); });
    return { ok: true, gold: gold(V), x: V.area === 0 ? V.wx : V.px, y: V.area === 0 ? V.wy : V.py, wrap: V.area === 0 ? 256 : 0, items: its, eq: eq, full: full, msg: battle ? message(V) : V.bm && "", bt: inBattle(V) && battle ? foesNow(V) : null, night: isNight(V.time),
      g: ks.map(function (k) { var c = {}; spellsOf(V, k).forEach(function (s) { c[D.spells[s.id]] = 1; }); return { id: nameOf(V, k) || "k" + k, nm: nameOf(V, k), lv: V["lv" + k], ex: exp(V, k), hp: V["hp" + k], mhp: V["mhp" + k], mp: V["mp" + k], mmp: V["mmp" + k], on: alive(V, k), ps: alive(V, k) && !!(V["st" + k] >> 8 & 0x20), cls: V["cls" + k] & 7, sp: Object.keys(c) }; }),
      pl: V.area === 0 ? { key: (V.under & 2) ? "w2" : "w", name: (V.under & 2) ? "下の世界" : "せかいちず", v: "w", kind: "world" } : { key: "m" + V.map, name: home ? HOME : cas ? HOME + "のしろ" : mapName(V), v: cas ? "castle0" : (V.under & 2) ? "m" + V.map : p ? placeKey(p) : "m" + V.map, kind: home ? "town" : cas ? "castle" : !p ? "cave" : p.kind === "pyramid" || p.kind === "hole" ? "cave" : p.kind === "oasis" ? "town" : p.kind } };
  }
  var BOSS = { 101: 1, 111: 1, 130: 1, 131: 1, 132: 1, 133: 1, 134: 1, 136: 1, 137: 1 }, SLIME = { 0: 1, 6: 1, 9: 1, 43: 1, 49: 1, 57: 1, 63: 1, 104: 1, 108: 1 };
  function foeOf(i) { return { n: B.kn(D.mons[i] || "？"), spr: "m" + i }; }
  function short(l) { return l.map(function (q) { return [q[0], foeOf(q[0]).n, q[1]]; }); }
  UT.start({ key: "dq3_utage", read: scan, boss: BOSS, slime: SLIME, heal: 101, item: function (n) { return B.kn(D.items[n]) || "？"; }, gear: function (n) { return n < 76; }, keyItem: function (n) { return n >= 81 && n <= 84 || n >= 86 && n <= 94 || n >= 109 && n <= 124 && n !== 115 && n !== 116; }, foe: foeOf, parts: { cover: B.cover, page: B.page, serif: B.serif, rule: B.rule, C: C, kn: B.kn, plate: B.plate },
    cells: UTD.cells({ boss: BOSS, heal: true, party: true, night: true, poison: true, sleep: true, call: true, metal: [49, 108], foes: short([[1, 0], [2, 0], [5, 0], [6, 0], [9, 1], [7, 1], [22, 1], [31, 1], [83, 2], [112, 2], [124, 2]]) }), odai: UTD.odai({ slime: SLIME }) });

  DS.start({
    assets: { font: "assets/font.png", tiles: "assets/world_tiles.png", atlas: "assets/atlas.png", atlasL: "assets/atlas_l.png", art: "assets/art.png" },
    font: { rows: ROWS,
            daku: "above", dakuIdx: 0x6A, handakuIdx: 0x6B,
            alias: { "リ": "り", "ヘ": "へ", "?": "？", "!": "！", ":": "：", "　": " ", "…": "‥", "X": "×" } },
    init: function (V) {
      var d = { wx: 169, wy: 218, px: 0, py: 0, mw: 0, mh: 0, map: 0, area: 0, time: 0, night: 0, bf: 0, mus: 0, gold: 0, goldh: 0 }, k, j;
      for (k = 0; k < 4; k++) {
        d["pt" + k] = 0xFF;
        ["lv", "str", "agi", "int", "luk", "vit", "cls", "hp", "mhp", "mp", "mmp", "st", "ex", "exh"].forEach(function (n) { d[n + k] = 0; });
        d["nm" + k + "_0"] = 0; d["nm" + k + "_1"] = 0;
        for (j = 0; j < 4; j++) { d["it" + k + "_" + j] = 0xFFFF; d["sp" + k + "_" + j] = 0; }
        d["gm" + k] = 0xFF; d["gc" + k] = 0;
      }
      for (k = 0; k < 8; k++) { d["eh" + k] = 0; d["es" + k] = 0; }
      for (k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("demo")) {       // 画面確認用の仮の記録（?demo=1）
        save = { seen: { 0: 5, 1: 3, 2: 2, 4: 1, 9: 1 }, kills: { 0: 14, 1: 5, 2: 1 }, maxhp: { 0: 8, 1: 9, 2: 12 }, lastWorld: { x: 169, y: 218 } };
        persist = function () {};
      }
    },
    update: update,
    draw: function (g, V) {
      var bt = inBattle(V) && !peek;
      B.skin(SKIN[DS.q.get("skin") || skinOf(V.time)]);
      if (bt) drawBattle(V); else [drawMap, drawStatus, drawItems, drawSpells, drawBook2, drawDetails, UT.draw][tab](V);
      B.tabs(DS.ext ? TABS : TABS.slice(0, 5).concat(TABS[6]), bt ? -1 : !DS.ext && tab === 6 ? 5 : tab); UT.over(bt); B.toast();
    },
    tap: function (id) {
      var V = DS.V, bt = inBattle(V); if (UT.tap(id)) return;
      if (id && id.indexOf("tab:") === 0) { var t = +id.slice(4); if (!DS.ext && t === 5) t = 6; if (bt && peek && t === tab) peek = false; else { tab = t; if (bt) peek = true; } return; }
      if (bt && !peek) return;
      if (bt && peek && !id) { peek = false; return; }
      if (id === "inzoom") inZoom ^= 1;
      if (id === "zoom") zoom = (zoom + 2) % 3;
      else if (id === "world") { showWorld = true; zoom = 2; }
      else if (id === "here") { showWorld = false; zoom = 2; }
      else if (id === "pgprev" || id === "pgnext") { var pn = Math.max(1, Math.ceil(D.mons.length / B.PER)); page = (page + (id === "pgnext" ? 1 : pn - 1)) % pn; }
      else if (id === "sppage") spPage++;
      else if (id && id.indexOf("who:") === 0) { who = +id.slice(4); spPage = 0; }
      else if (id && id.indexOf("mon:") === 0) sel = +id.slice(4);
    },
    closed: function () { saveTrails(); UT.flush(); }
  });
})();
