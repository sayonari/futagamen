/* ドラゴンクエストIV 2画面目
 *  全メモリが読める環境（DS.ext．自前アプリと Mac の試し遊び）：
 *   ちず     … 世界地図（本物の絵）と現在地・足あと・町の名前．町や洞窟の中は，本体のメモリから描いた本物の地図（屋根の中も見える）
 *   つよさ   … 全員（馬車の中も）のレベル・HP・MP・能力・経験値
 *   もちもの … 全員の持ち物（E＝装備中）とゴールド
 *   じゅもん … 覚えた呪文（タッチで人を切り替え）
 *   ずかん   … 出会った敵・倒した数・見た最大 HP
 *   きろく／しるし … 章・歩数・足あと／自分で付ける目印
 *   戦闘中は自動で「たたかい」画面（敵の名前と 1 体ごとの HP，味方の HP・MP）に切り替わる
 *  従来の環境（$0000〜$07FF だけ）：つよさ等は $6000〜 にあって読めないので，ちず・きろく・しるし・せつめい だけ
 * 名前の表・世界地図の絵・入口の一覧は build.py が ROM から作る assets/（world.png，data.js＝window.DQ4）を使う．
 */
(function () {
  "use strict";
  var W = 320, H = 240, HEAD = 20, VIEW_Y = HEAD, VIEW_H = H - DS.TAB_H - HEAD;   // 表示域 y=20〜214（高さ 194）
  var D = window.DQ4 || { world: [256, 256], places: [] };
  var TS = 8;                       // world.png の 1 マスの画素数
  var TABS = ["ちず", "きろく", "しるし", "せつめい"], TABSX = ["ちず", "つよさ", "もちもの", "じゅもん", "ずかん", "きろく", "しるし"];
  var tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 0), pinSel = +(DS.q.get("pin") || 0), pinPage = 0;
  var showWorld = DS.q.get("world") === "1";

  // 場所の呼び名（マップ番号 → 名前）．実際に入って確かめたものだけ（NOTES.md）．無いものは番号で出す
  var MAPN = D.mapn || { 2: "バトランド" };
  function mapKey(V) { return V.map + "_" + V.sub; }
  function mapLabel(m, s) { return (MAPN[m] ? MAPN[m] + " " : "") + "マップ" + m + "‥" + s; }

  // ---- 保存するもの ----
  var save = DS.load("dq4_ds", { visited: {}, pins: [], stepsW: 0, stepsS: 0, nights: 0 });
  ["seen", "kills", "maxhp"].forEach(function (k) { if (!save[k]) save[k] = {}; });
  function persist() { DS.save("dq4_ds", save); }
  var wtrail = null, wdirty = false, wcount = 0;
  function worldTrail() {
    if (wtrail) return wtrail;
    wtrail = new Uint8Array(D.world[0] * D.world[1]);
    var s = DS.load("dq4_trail_w", null);
    if (s) { try { var bin = atob(s); for (var i = 0; i < bin.length && i < wtrail.length; i++) { wtrail[i] = bin.charCodeAt(i); wcount += wtrail[i] ? 1 : 0; } } catch (e) {} }
    return wtrail;
  }
  // 町・洞窟の中：歩いたマスの一覧（y*256+x）をマップごとに持つ
  var strails = {}, sdirty = {};
  function subTrail(key) {
    if (strails[key]) return strails[key];
    var t = { set: {}, list: DS.load("dq4_trail_" + key, []) };
    t.list.forEach(function (v) { t.set[v] = 1; });
    return (strails[key] = t);
  }
  function saveTrails() {
    if (wdirty) { wdirty = false; var s = "", t = wtrail; for (var i = 0; i < t.length; i++) s += String.fromCharCode(t[i]); DS.save("dq4_trail_w", btoa(s)); }
    for (var k in sdirty) { DS.save("dq4_trail_" + k, strails[k].list); }
    sdirty = {};
  }
  setInterval(saveTrails, 5000);

  // ---- 小物 ----
  var msg = "", msgT = 0;
  function say(s) { msg = s; msgT = 75; }
  function T(s, x, y, c) { return DS.text(s, x, y, c || "w"); }
  function R(s, rx, y, c) { return DS.rtext(String(s), rx, y, c || "w"); }
  function sgn(v) { return v >= 224 ? v - 256 : v; }      // 町の外周は −1（255）になる
  function stamp(t) {
    var d = new Date(t), p = function (n) { return DS.pad(n, 2, "0"); };
    return p(d.getMonth() + 1) + "." + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  // ---- 今いるのは世界地図か，町・洞窟の中か ----
  // 画面の左上のマス（$EC,$ED）＋（8,7）が，世界地図上の位置（$42,$43）と合えば世界地図，中での位置（$44,$45）と合えば中．
  // 歩いている途中や戦闘中はどちらとも合わないことがあるので，そのときは前の判定のまま
  var loc = null;
  function locate(V) {
    var hx = (V.cx + 8) & 255, hy = (V.cy + 7) & 255;
    var w = hx === V.wx && hy === V.wy, s = hx === V.px && hy === V.py;
    if (w && !s) return "world";
    if (s && !w) return "sub";
    return null;
  }

  // ---- 昼夜：世界地図にいるときの，画面のパレットの控え（$05FD,$0600〜$0602）で見分ける（第一章で実測．NOTES.md） ----
  // 昼と夜は 1 通りずつ．その間の 3 通りは夕方と夜明けで同じ色なので，直前が昼なら夕方，夜なら夜明けとする
  var PAL = { "48,0,58,42": "day", "33,12,28,12": "night", "48,0,16,26": "twi", "60,27,16,27": "twi", "33,12,0,11": "twi" };
  var PHASE_N = ["ひる", "ゆうがた", "よる", "よあけ", "うすぐらい"];
  var phase = -1, phCand = "", phCount = 0, lastMain = "";
  function readPhase(V) { return PAL[[V.pal1, V.pal4, V.pal5, V.pal6].join(",")] || ""; }
  function setPhase(k) {
    var p = k === "day" ? 0 : k === "night" ? 2 : lastMain === "day" ? 1 : lastMain === "night" ? 3 : 4;
    if (p === 2 && phase >= 0 && phase !== 2) { save.nights++; persist(); }
    if (k !== "twi") lastMain = k;
    phase = p;
  }

  // ---- 本体の記録（DS.ext のときだけ） ----
  // 1 人 30 バイト（$6001〜）：0 状態（$80 生きている，$40 まひ，$20 どく），1 HP，3 MP，5 レベル，6 ちから，7 すばやさ，8 たいりょく，9 かしこさ，10 うんのよさ，
  //   12 最大HP，14 最大MP，16 経験値(3)，19 持ち物 8 個（$80＝装備中），27 呪文 3 バイト．順番は 勇者，クリフト，ミネア，マーニャ，ブライ，トルネコ，ライアン，アリーナ
  // 9・10 番は一緒に歩く人（$610F〜，6 バイト：状態，HP，MP，だれか）
  function b16(a, i) { return a[i] | a[i + 1] << 8; }
  function person(V, id) {
    var c = V.chars, o = id * 30, r = { id: id };
    if (id >= 9) { o = 0x10E + (id - 9) * 6; r.guest = true; r.st = c[o]; r.hp = b16(c, o + 1); r.mp = b16(c, o + 3); r.name = D.guest[c[o + 5] - 0xC5] || "おとも"; r.cls = D.classes[8 + c[o + 5] - 0xC5] || ""; return r; }
    r.st = c[o]; r.hp = b16(c, o + 1); r.mp = b16(c, o + 3); r.lv = c[o + 5]; r.ab = [c[o + 6], c[o + 7], c[o + 8], c[o + 9], c[o + 10]]; r.mhp = b16(c, o + 12); r.mmp = b16(c, o + 14);
    r.ex = b16(c, o + 16) + c[o + 18] * 65536; r.items = [];
    for (var i = 0; i < 8; i++) { var t = c[o + 19 + i]; if (t !== 0xFF && (t & 0x7F) < 0x7E) r.items.push({ id: t & 0x7F, e: t >> 7 }); }
    r.sp = [c[o + 27], c[o + 28], c[o + 29]]; r.cls = D.classes[id]; r.name = id ? D.who[id - 1] : null;
    return r;
  }
  var MISC = 0x6157;
  function misc(V, a) { return V.misc[a - MISC]; }
  // 歩いている人（$616A〜 4 人）と馬車の人（$6172〜 6 人）．$80 が立っていれば居る．ばしゃ（$618E の $20）が無ければ後ろは空
  function party(V) { var o = [], v, i; for (i = 0; i < 4; i++) { v = misc(V, 0x616A + i); if (v & 0x80 && (v & 15) < 11) o.push(person(V, v & 15)); } return o; }
  function wagon(V) { var o = [], v, i; for (i = 0; i < 6; i++) { v = misc(V, 0x6172 + i); if (v & 0x80 && (v & 15) < 11) o.push(person(V, v & 15)); } return o; }
  function everyone(V) { return party(V).concat(wagon(V)); }
  function gold(V) { return misc(V, 0x6157) + misc(V, 0x6158) * 256 + misc(V, 0x6159) * 65536; }
  function drawName(V, r, x, y, c) {
    if (r.name) { T(r.name, x, y, c); return; }
    for (var i = 0; i < 4; i++) { var b = misc(V, 0x615D + i); if (b > 0 && b <= 0x90) DS.glyph(b - 1, x + i * 8, y, c || "w"); }      // 勇者の名前（ここが空の章もある）
  }
  function playing(V) { return !!(V.chars && V.chars.length && party(V).length && misc(V, 0x615A) < 5); }
  function alive(r) { return (r.st & 0x80) !== 0; }
  function spellsOf(r) {
    var o = [], seen = {}, k = r.id, bits = r.sp ? r.sp[0] | r.sp[1] << 8 | r.sp[2] << 16 : 0, bt = D.battle[k], fd = D.field[k]; if (!bt) return o;
    bt.forEach(function (id, i) { if (bits >> i & 1) o.push(seen[id] = { id: id, b: 1, f: 0 }); });
    fd.forEach(function (id, i) { if (bits >> ((k ? 16 : 18) + i) & 1) { if (seen[id]) seen[id].f = 1; else o.push({ id: id, b: 0, f: 1 }); } });
    return o;
  }

  // ---- 戦闘（DS.ext） ----
  // この場所は，戦闘のあいだだけ戦闘の記録になる（ふだんは地図の絵の表）．$7200 倒した数−1（始まりは $FF），$7201 ゴールドの合計，$7203 経験値の合計，
  // 始まり＝$7200 が $FF で生きた敵がいる．終わり＝$7205 が 0 でなくなる（地図の表に戻る．NOTES.md）．敵のグループの種類は $7206〜 4 つ，
  // 敵は $7274〜 14 バイトずつ 8 体：6 状態（$80 居る），10 HP，13 の下位 2 ビット＝グループ
  function foes(V) {
    var b = V.bat, o = [], k; if (!b || b[5] !== 0 || b[6] > 0xC2 || b[0] !== 0xFF && (!battle || b[0] > 7)) return null;
    for (k = 7; k < 10; k++) if (b[k] > 0xC2 && b[k] !== 0xFF) return null;
    for (var i = 0; i < 8; i++) { var p = 0x74 + 14 * i, g = b[p + 13] & 3, id = b[6 + g]; if (!(b[p + 6] & 0x80) && !b16(b, p + 10)) continue; if (id > 0xC2) return null; o.push({ slot: i, g: g, id: id, hp: b16(b, p + 10) }); }
    if (!battle && !o.some(function (e) { return e.hp > 0; })) return null;
    return o.length ? o : null;
  }
  function inBattle(V) { return !!battle; }
  var battle = null, peek = false, who = 0, spPage = 0, page = +(DS.q.get("page") || 0), sel = +(DS.q.get("sel") || 0), grp = +(DS.q.get("grp") || 0);
  // 1 体ぶんの記録：見た最大 HP と，HP が 0 なら倒した数
  function tally(s) { var id = battle.id[s]; if (battle.max[s] > (save.maxhp[id] || 0)) save.maxhp[id] = battle.max[s]; if (!battle.hp[s]) save.kills[id] = (save.kills[id] || 0) + 1; }
  function updateBattle(V) {
    var f = foes(V);
    if (f) {
      if (!battle) battle = { max: {}, hp: {}, id: {}, g: {}, ex: 0, gold: 0 };
      if (V.bat[0] !== 0xFF) { battle.gold = b16(V.bat, 1); battle.ex = b16(V.bat, 3); }
      f.forEach(function (e) {
        if (e.hp > 0 && battle.max[e.slot] && !battle.hp[e.slot]) { tally(e.slot); battle.max[e.slot] = 0; }      // 倒した敵の枠に，呼ばれた敵が入った
        battle.id[e.slot] = e.id; battle.g[e.slot] = e.g; battle.hp[e.slot] = e.hp; if (e.hp > (battle.max[e.slot] || 0)) battle.max[e.slot] = e.hp; });
      for (var k in battle.hp) if (!f.some(function (e) { return e.slot === +k; })) battle.hp[k] = 0;
    } else if (battle) {
      var met = {};
      for (var s in battle.id) if (battle.max[s]) { met[battle.id[s]] = 1; tally(s); }
      for (var m in met) save.seen[m] = (save.seen[m] || 0) + 1;
      persist(); battle = null; peek = false;
    }
  }
  // $62ED：世界地図を 1 歩あるくごとに 1 進み，204 で 0 に戻る
  function phaseOf(t) { return t < 120 ? 0 : t < 132 ? 1 : t < 192 ? 2 : 3; }

  // ---- 値が届くたび ----
  // 位置の値（$42〜$45）は 1 歩の始めに変わり，画面の左上（$EC,$ED）は歩き終わりに変わる．歩き続けている間は locate() が
  // どちらとも言えないので，一度はっきり分かったあとは，マップ番号が変わるまでその判定のまま位置を記録する
  var last = null, settled = false, lastKey = "";
  function update(V, first) {
    if (DS.ext) {
      if (!playing(V)) { loc = null; settled = false; lastKey = ""; battle = null; Live.clear(); return; }
      updateBattle(V); if (battle) return;
      var ph = phaseOf(V.time); if (ph === 2 && phase >= 0 && phase !== 2) { save.nights++; persist(); } phase = ph;
    }
    var l = locate(V), key = mapKey(V);
    if (key !== lastKey) { settled = false; lastKey = key; }
    if (l) { loc = l; settled = true; }
    if (!loc || !settled) return;
    if (DS.ext && loc !== "world") Live.update(V);
    if (loc === "world") {
      var t = worldTrail(), i = V.wy * D.world[0] + V.wx;
      if (!t[i]) { t[i] = 1; wdirty = true; wcount++; }
      if (last && last.loc === "world" && Math.abs(sgnd(V.wx - last.x)) + Math.abs(sgnd(V.wy - last.y)) === 1) save.stepsW++;
      last = { loc: "world", x: V.wx, y: V.wy };
      var p = l === "world" && !DS.ext ? readPhase(V) : "";
      if (p && p === phCand) phCount++; else { phCand = p; phCount = p ? 1 : 0; }
      if (p && phCount === 3) setPhase(p);
    } else {
      var st = subTrail(key), v = (V.py << 8) | V.px;
      if (!st.set[v]) { st.set[v] = 1; st.list.push(v); sdirty[key] = 1; }
      if (!save.visited[key]) { save.visited[key] = 1; persist(); }
      if (last && last.loc === key && Math.abs(sgnd(V.px - last.x)) + Math.abs(sgnd(V.py - last.y)) === 1) save.stepsS++;
      last = { loc: key, x: V.px, y: V.py };
      phCand = ""; phCount = 0;
    }
  }
  function sgnd(d) { d &= 255; return d >= 128 ? d - 256 : d; }

  // ---- 上の帯 ----
  function phaseIcon(x, y, p) {
    var g = DS.g;
    if (p === 0) { g.fillStyle = "#f8d878"; g.fillRect(x + 2, y + 1, 4, 6); g.fillRect(x + 1, y + 2, 6, 4); }                       // 太陽
    else if (p === 1 || p === 3 || p === 4) { g.fillStyle = "#fca044"; g.fillRect(x + 2, y + 3, 4, 4); g.fillRect(x + 1, y + 4, 6, 3); g.fillStyle = "#7c7c7c"; g.fillRect(x, y + 7, 8, 1); }   // 地平線の太陽
    else if (p === 2) { g.fillStyle = "#bcbcbc"; g.fillRect(x + 2, y + 1, 4, 6); g.fillRect(x + 1, y + 2, 6, 4); g.fillStyle = "#000"; g.fillRect(x + 4, y + 1, 3, 4); g.fillRect(x + 3, y + 2, 4, 2); }   // 三日月
  }
  function hpColor(r) { var m = r.mhp || r.hp; if (!r.hp) return "r"; var k = r.hp / m; return k > 0.5 ? "n" : k > 0.25 ? "y" : "r"; }
  function header(V) {
    DS.rect(0, 0, W, HEAD, "#000"); DS.rect(0, HEAD - 1, W, 1, "#fff");
    var y = 9;
    if (DS.ext && playing(V)) {                    // 歩いている 4 人の HP，ゴールド，時間帯
      party(V).forEach(function (r, i) {
        var x = 4 + i * 54, n = r.name ? r.name.charAt(0) : "";
        if (n) T(n, x, y, "y"); else { var b = misc(V, 0x615D); if (b > 0 && b <= 0x90) DS.glyph(b - 1, x, y, "y"); }
        if (alive(r)) R(r.hp, x + 44, y, hpColor(r)); else R("しに", x + 44, y, "r");
      });
      T("G", 222, y, "c"); R(gold(V), 290, y); if (phase >= 0) phaseIcon(302, y, phase); return;
    }
    if (!loc) { T("‥‥", 4, y, "g"); return; }
    if (loc === "world") {
      T("せかいちず", 4, y, "y");
      var x = T("よこ", 100, y, "c"); R(V.wx, x + 28, y); x = T("たて", 168, y, "c"); R(V.wy, x + 28, y);
      if (phase >= 0) { phaseIcon(240, y, phase); T(PHASE_N[phase], 252, y, phase === 2 ? "c" : "w"); }
    } else {
      var x2 = T(MAPN[V.map] || "まち・どうくつ など", 4, y, "y");
      R(V.map + "‥" + V.sub, 232, y, "g");
      x2 = T("よこ", 240, y, "c"); R(sgn(V.px), 292, y); R(sgn(V.py), 318, y);
    }
  }

  // ---- ちず ----
  function marker(x, y, s) {
    var b = (DS.tick >> 2) & 1, g = DS.g; x = Math.round(x); y = Math.round(y);
    if (s >= 12) {
      g.fillStyle = "#000"; g.fillRect(x - 3, y - 3, s + 6, 1); g.fillRect(x - 3, y + s + 2, s + 6, 1); g.fillRect(x - 3, y - 3, 1, s + 6); g.fillRect(x + s + 2, y - 3, 1, s + 6);
      g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(x - 2, y - 2, s + 4, 2); g.fillRect(x - 2, y + s, s + 4, 2); g.fillRect(x - 2, y - 2, 2, s + 4); g.fillRect(x + s, y - 2, 2, s + 4);
      return;
    }
    var o = s < 5 ? Math.floor((5 - s) / 2) : 0; s = Math.max(5, s); x -= o; y -= o;
    g.fillStyle = "#000"; g.fillRect(x - 1, y - 1, s + 2, s + 2);
    g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(x, y, s, s);
    g.fillStyle = b ? "#f83800" : "#fff"; g.fillRect(x + 1, y + 1, s - 2, s - 2);
  }
  // しるし（旗）．選んでいるものは赤，ほかは水色
  function flag(x, y, s, on) {
    var g = DS.g; x = Math.round(x + s / 2); y = Math.round(y + s / 2);
    g.fillStyle = "#000"; g.fillRect(x - 2, y - 9, 9, 11);
    g.fillStyle = "#fff"; g.fillRect(x - 1, y - 8, 1, 9);
    g.fillStyle = on ? "#f83800" : "#3cbcfc"; g.fillRect(x, y - 8, 6, 4);
  }
  function dot(x, y, s, vis) {
    var g = DS.g; x = Math.round(x); y = Math.round(y);
    if (s >= 7) { g.fillStyle = vis ? "#f8d878" : "#fff"; g.fillRect(x - 1, y - 1, s + 2, 1); g.fillRect(x - 1, y + s, s + 2, 1); g.fillRect(x - 1, y - 1, 1, s + 2); g.fillRect(x + s, y - 1, 1, s + 2); return; }
    g.fillStyle = "#000"; g.fillRect(x - 1, y - 1, 5, 5); g.fillStyle = vis ? "#f8d878" : "#fff"; g.fillRect(x, y, 3, 3);
  }
  function btn(id, x, y, w, label, c) {
    DS.frame(x, y, w, 20, c || "w", "#000"); DS.ctext(label, x + w / 2, y + 9, c || "w"); DS.hit(id, x, y, w, 20);
  }
  function label(s, cx, y) {
    var w = DS.textW(s) + 4, x = Math.max(0, Math.min(W - w, Math.round(cx - w / 2)));
    DS.g.fillStyle = "rgba(0,0,0,.72)"; DS.g.fillRect(x, y, w, 17); T(s, x + 2, y + 8, "w");
  }
  // 世界地図を表示域（0, VIEW_Y, areaW, mh）に描く．1 マスの大きさ cs：ちかく 16，ひろく 4，ぜんたい＝全体が入る大きさ
  function drawWorldImage(px, py, areaW) {
    var g = DS.g, n = D.world[0], mh = VIEW_H - 17, img = DS.img.world;
    var fit = Math.min(areaW / n, mh / n), cs = zoom === 0 ? 16 : zoom === 1 ? 4 : fit;
    var vw = Math.min(n, areaW / cs), vh = Math.min(n, mh / cs);                    // 見えるマス数
    var sx = Math.max(0, Math.min(n - vw, px + 0.5 - vw / 2)), sy = Math.max(0, Math.min(n - vh, py + 0.5 - vh / 2));
    var ox = Math.round((areaW - vw * cs) / 2), oy = VIEW_Y + Math.round((mh - vh * cs) / 2);
    if (img && img.naturalWidth) { g.imageSmoothingEnabled = cs < TS; g.drawImage(img, sx * TS, sy * TS, vw * TS, vh * TS, ox, oy, vw * cs, vh * cs); g.imageSmoothingEnabled = false; }
    var f = function (tx, ty) { return [ox + (tx - sx) * cs, oy + (ty - sy) * cs]; };
    f.cs = cs; f.x0 = Math.floor(sx); f.y0 = Math.floor(sy); f.x1 = Math.min(n - 1, Math.ceil(sx + vw)); f.y1 = Math.min(n - 1, Math.ceil(sy + vh));
    f.inside = function (q) { return q[0] >= ox && q[1] >= oy && q[0] < ox + vw * cs && q[1] < oy + vh * cs; };
    var t = worldTrail(), d = Math.max(1, cs / 4);
    g.fillStyle = "rgba(248,56,0,.9)";
    for (var ty = f.y0; ty <= f.y1; ty++) for (var tx = f.x0; tx <= f.x1; tx++) if (t[ty * n + tx]) {
      var p = f(tx, ty), qx = p[0] + (cs - d) / 2, qy = p[1] + (cs - d) / 2;
      if (f.inside([qx, qy])) g.fillRect(qx, qy, d, d);
    }
    return f;
  }
  function bearing(fx, fy, tx, ty) {
    var dx = sgnd(tx - fx), dy = sgnd(ty - fy), s = "";
    if (!dx && !dy) return "ここ";
    if (dy) s += (dy < 0 ? "きた" : "みなみ") + Math.abs(dy);
    if (dx) s += (s ? " " : "") + (dx < 0 ? "にし" : "ひがし") + Math.abs(dx);
    return s;
  }
  function been(m) { for (var k in save.visited) if (+k.split("_")[0] === m) return true; return false; }
  function drawWorld(V) {
    var px = V.wx, py = V.wy, infoY = H - DS.TAB_H - 17;
    var side = zoom === 2, f = drawWorldImage(px, py, side ? 180 : W), cs = f.cs;
    D.places.forEach(function (p) {
      if (p.x < f.x0 || p.x > f.x1 || p.y < f.y0 || p.y > f.y1) return;
      var q = f(p.x, p.y), vis = been(p.m);
      if (!f.inside(q)) return;
      if (zoom === 0) { if (q[1] + 16 < infoY - 16) label(vis ? (MAPN[p.m] || p.k || "マップ" + p.m) : "？", q[0] + 8, q[1] + 16); }
      else if (zoom === 1) dot(q[0], q[1], Math.round(cs), vis);
      else if (vis) dot(q[0] - 1, q[1] - 1, 3, vis);
    });
    save.pins.forEach(function (p, i) { var q = f(p.x, p.y); if (f.inside(q)) flag(q[0], q[1], cs, i === pinSel); });
    var q0 = f(px, py); marker(q0[0], q0[1], Math.round(cs));
    if (side) {
      var x = 184; DS.frame(x, VIEW_Y + 1, W - x - 2, VIEW_H - 19, "w");
      T("げんざいち", x + 8, VIEW_Y + 12, "y");
      T("よこ", x + 8, VIEW_Y + 30, "c"); R(px, x + 96, VIEW_Y + 30); T("たて", x + 8, VIEW_Y + 46, "c"); R(py, x + 96, VIEW_Y + 46);
      T("あしあと", x + 8, VIEW_Y + 70, "y"); R(wcount, x + 96, VIEW_Y + 86);
      T("しるし", x + 8, VIEW_Y + 110, "y");
      var pn = save.pins[pinSel];
      if (pn) { DS.sys((pinSel + 1) + " 番まで", x + 60, VIEW_Y + 104, 10, "g"); var b = bearing(px, py, pn.x, pn.y).split(" "); T(b[0], x + 8, VIEW_Y + 128); if (b[1]) T(b[1], x + 8, VIEW_Y + 144); }
      else T("なし", x + 8, VIEW_Y + 128, "g");
    }
    DS.rect(0, infoY, W, 17, "#000");
    if (loc !== "world") { T("せかいちず", 4, infoY + 8, "y"); btn("here", W - 64, infoY - 3, 64, "もどる", "c"); }
    else {
      var pn2 = save.pins[pinSel];
      if (pn2 && !side) { var xx = T("しるし" + (pinSel + 1) + "まで ", 4, infoY + 8, "c"); T(bearing(px, py, pn2.x, pn2.y), xx, infoY + 8); }
      else if (!side) T("タッチで ひろさを かえる", 4, infoY + 8, "g");
      T(["ちかく", "ひろく", "ぜんたい"][zoom], W - 68, infoY + 8, "y");
    }
    DS.hit("zoom", 0, VIEW_Y, W, VIEW_H - 18);
  }
  // 町・洞窟の中：歩いたマスだけを並べた見取り図（地形の絵は読めないので，通った所だけが分かる）
  function drawSub(V) {
    var g = DS.g, key = mapKey(V), st = subTrail(key), infoY = H - DS.TAB_H - 17, mh = VIEW_H - 17;
    var px = sgn(V.px), py = sgn(V.py), x0 = px, x1 = px, y0 = py, y1 = py;
    st.list.forEach(function (v) { var x = sgn(v & 255), y = sgn(v >> 8); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; });
    var bw = x1 - x0 + 3, bh = y1 - y0 + 3, cs = Math.max(2, Math.min(10, Math.floor(Math.min(W / bw, mh / bh))));
    var ox = Math.round((W - bw * cs) / 2) + cs, oy = VIEW_Y + Math.round((mh - bh * cs) / 2) + cs;
    if (bw * cs > W) ox = Math.round(W / 2 - (px - x0 + 0.5) * cs);          // 入りきらないときは現在地を中央に
    if (bh * cs > mh) oy = VIEW_Y + Math.round(mh / 2 - (py - y0 + 0.5) * cs);
    g.save(); g.beginPath(); g.rect(0, VIEW_Y, W, mh); g.clip();
    var gap = cs >= 6 ? 1 : 0;
    g.fillStyle = "#3c5ca0";
    st.list.forEach(function (v) { var x = sgn(v & 255), y = sgn(v >> 8); g.fillRect(ox + (x - x0) * cs, oy + (y - y0) * cs, cs - gap, cs - gap); });
    marker(ox + (px - x0) * cs, oy + (py - y0) * cs, cs - gap);
    g.restore();
    DS.rect(0, infoY, W, 17, "#000");
    T("あるいた ところ", 4, infoY + 8, "c"); R(st.list.length, 164, infoY + 8);
    btn("world", W - 92, infoY - 3, 92, "せかいちず", "c");
  }
  // 町・洞窟の中（ext）：本物の地図．タッチで ちかく（1 マス 16 画素）⇔ ぜんたい
  var inZoom = +(DS.q.get("in") || 0);
  function drawInside(V) {
    var g = DS.g, L = Live.get(), infoY = H - DS.TAB_H - 17, mh = VIEW_H - 17, px = sgn(V.px), py = sgn(V.py);
    if (L) {
      var pw = L.w * 16, ph = L.h * 16, sc = inZoom ? Math.min(1, W / pw, mh / ph) : 1, vw = W / sc, vh = mh / sc;
      var cx = pw <= vw ? (pw - vw) / 2 : Math.max(0, Math.min(pw - vw, px * 16 + 8 - vw / 2)), cy = ph <= vh ? (ph - vh) / 2 : Math.max(0, Math.min(ph - vh, py * 16 + 8 - vh / 2));
      var sx = Math.max(0, cx), sy = Math.max(0, cy), sw = Math.min(pw, vw), sh = Math.min(ph, vh);
      g.save(); g.beginPath(); g.rect(0, VIEW_Y, W, mh); g.clip();
      g.imageSmoothingEnabled = sc < 1; g.drawImage(L.cv, sx, sy, sw, sh, (sx - cx) * sc, VIEW_Y + (sy - cy) * sc, sw * sc, sh * sc); g.imageSmoothingEnabled = false;
      marker((px * 16 - cx) * sc, VIEW_Y + (py * 16 - cy) * sc, Math.round(16 * sc)); g.restore();
    }
    DS.rect(0, infoY, W, 17, "#000");
    var x = T(MAPN[V.map] || (D.places.filter(function (p) { return p.m === V.map; })[0] || {}).k || "マップ" + V.map, 4, infoY + 8, "y");
    if (V.sub) T("‥" + V.sub, x + 4, infoY + 8, "g");
    T(inZoom ? "ぜんたい" : "ちかく", 150, infoY + 8, "g"); DS.hit("inzoom", 0, VIEW_Y, W, mh);
    btn("world", W - 92, infoY - 3, 92, "せかいちず", "c");
  }
  function drawMap(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    if (!loc) { DS.sysWrap("ゲームが始まると，ここに地図を表示します．", 14, VIEW_Y + 30, 290, 11, "w", 15); return; }
    if (loc === "world" || showWorld) drawWorld(V); else if (DS.ext) drawInside(V); else drawSub(V);
  }

  // ---- つよさ・もちもの・じゅもん・ずかん・たたかい（ext） ----
  // 4 人ずつの組に分ける：先頭が歩いている人，あとは馬車の人
  function groups(V) { var a = party(V), w = wagon(V), o = [a]; for (var i = 0; i < w.length; i += 4) o.push(w.slice(i, i + 4)); return o; }
  function col(i) { return 4 + i * 78; }
  function groupBar(V, gs, y) {
    if (gs.length < 2) return;
    grp = grp % gs.length; var w = Math.floor(312 / gs.length);
    gs.forEach(function (_, i) { DS.button("grp:" + i, 4 + i * w, y, w, 20, "", i === grp); DS.ctext(i ? "ばしゃ" + (gs.length > 2 ? i : "") : "あるいている ひと", 4 + i * w + w / 2, y + 8, i === grp ? "y" : "w"); });
  }
  function drawStatus(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var gs = groups(V), many = gs.length > 1; if (grp >= gs.length) grp = 0;
    var fh = VIEW_H - (many ? 23 : 2), y0 = VIEW_Y + 11, lh = many ? 13.4 : 15;
    (gs[grp] || []).forEach(function (r, i) {
      var x = col(i), y = y0; function ln() { y += lh; return Math.round(y); }
      DS.frame(x, VIEW_Y + 1, 78, fh, alive(r) ? "w" : "r");
      drawName(V, r, x + 8, y, "y");
      if (!alive(r)) R("しに", x + 72, y, "r"); else if (r.st & 0x20) R("どく", x + 72, y, "p"); else if (r.st & 0x40) R("まひ", x + 72, y, "o");
      if (!r.guest) { T(r.cls || "", x + 8, ln(), "c"); y = ln(); T("LV", x + 8, y, "c"); R(r.lv, x + 72, y); } else DS.sysWrap(r.cls, x + 7, ln() - 2, 66, 10, "c", 12), ln();
      var y1 = ln(); T("H", x + 8, y1, "c"); R(r.hp, x + 44, y1, hpColor(r)); if (!r.guest) R(r.mhp, x + 72, y1, "g");
      y1 = ln(); T("M", x + 8, y1, "c"); R(r.mp, x + 44, y1); if (!r.guest) R(r.mmp, x + 72, y1, "g");
      if (r.guest) return;
      ["ちから", "すばやさ", "たいりょく", "かしこさ", "うんのよさ"].forEach(function (n, k) { var yy = ln(); T(n, x + 8, yy, "c"); R(r.ab[k], x + 72, yy); });
      y1 = ln(); T("E", x + 8, y1, "c"); R(r.ex, x + 72, y1);
    });
    if (!gs[0].length) T("‥‥", 14, y0, "g");
    groupBar(V, gs, VIEW_Y + VIEW_H - 21);
  }
  // 9 マスより長い名前は，本体フォントで幅に収めて描く
  function itemName(s, x, y, c) { if (DS.textW(s) <= 62) T(s, x, y, c); else { var z = 10; while (z > 6 && DS.sysW(s, z) > 63) z -= 0.5; DS.sys(s, x, y - 1, z, c || "w"); } }
  function drawItems(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var gs = groups(V), y0 = VIEW_Y + 11; if (grp >= gs.length) grp = 0;
    (gs[grp] || []).forEach(function (r, i) {
      var x = col(i); DS.frame(x, VIEW_Y + 1, 78, 146, "w");
      drawName(V, r, x + 8, y0, "y"); if (r.guest) return;
      r.items.forEach(function (it, j) { var y = y0 + 16 + j * 15; if (it.e) T("E", x + 4, y, "y"); itemName(D.items[it.id] || "？", x + 13, y, it.id >= 0x71 && it.id <= 0x73 ? "c" : "w"); });
      if (!r.items.length) T("なし", x + 14, y0 + 16, "g");
    });
    var y1 = VIEW_Y + 148; DS.frame(4, y1, 312, 24, "w"); T("G", 14, y1 + 9, "c"); R(gold(V), 90, y1 + 9);
    var medal = 0; everyone(V).forEach(function (r) { (r.items || []).forEach(function (it) { if (it.id === 0x69) medal++; }); });
    DS.sys("E＝装備中　青＝カギ" + (medal ? "　小さなメダル " + medal : ""), 306, y1 + 7, 10, "g", "right");
    groupBar(V, gs, VIEW_Y + VIEW_H - 21);
  }
  function drawSpells(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var all = everyone(V).filter(function (r) { return !r.guest && D.battle[r.id]; }), y0 = VIEW_Y + 2;
    if (!all.length) { DS.frame(4, y0, 312, 60, "w"); T("じゅもんを つかえる ひとが いない", 14, y0 + 26, "g"); return; }
    if (!all.some(function (r) { return r.id === who; })) who = all[0].id;
    var w = Math.min(78, Math.floor(312 / all.length)), me = null;
    all.forEach(function (r, i) { var x = 4 + i * w, on = r.id === who; if (on) me = r; DS.frame(x, y0, w, 26, on ? "y" : "w", on ? "#303030" : "#000"); drawName(V, r, x + 6, y0 + 11, on ? "y" : "w"); DS.hit("who:" + r.id, x, y0, w, 26); });
    var sp = spellsOf(me); DS.frame(4, y0 + 28, 312, 164, "w"); T("MP", 230, y0 + 40, "c"); R(me.mp, 280, y0 + 40); R(me.mmp, 308, y0 + 40, "g");
    if (!sp.length) T("じゅもんを おぼえていない", 14, y0 + 44, "g");
    sp.forEach(function (s, i) { var x = 16 + ((i / 9) | 0) * 100, y = y0 + 42 + (i % 9) * 15; if (x > 200) y += 16; T(D.spells[s.id] || "？", x, y, s.b ? "w" : "c"); if (s.f && s.b) DS.rect(x - 5, y + 2, 3, 3, "c"); });
    DS.sys("白＝戦闘で使える　青＝移動中だけ　青い点＝どちらでも", 14, y0 + 179, 9, "g");
  }
  function drawBook(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, per = 14, n = 0xC3, pages = Math.ceil(n / per); page = Math.max(0, Math.min(pages - 1, page));
    var seen = 0, kills = 0, i; for (i = 0; i < n; i++) { if (save.seen[i]) seen++; kills += save.kills[i] || 0; }
    T("であった", 8, y0 + 10, "y"); R(seen, 96, y0 + 10); T("たおした", 112, y0 + 10, "y"); R(kills, 200, y0 + 10);
    btn("pageb", 208, y0, 24, "＜", "c"); btn("page", 232, y0, 84, (page + 1) + "‥" + pages + " ▶", "c");
    for (i = 0; i < per; i++) {
      var id = page * per + i; if (id >= n) break;
      var x = 4 + ((i / 7) | 0) * 158, y = y0 + 24 + (i % 7) * 16, s = save.seen[id], on = id === sel;
      if (on) DS.rect(x, y + 1, 154, 16, "#203060");
      T(s ? D.mons[id] : "？？？", x + 4, y + 9, s ? (on ? "y" : "w") : "d"); if (save.kills[id]) R(save.kills[id], x + 150, y + 9, "c");
      DS.hit("mon:" + id, x, y, 154, 16);
    }
    var y1 = y0 + 140; DS.frame(4, y1, 312, 52, "w");
    if (save.seen[sel]) {
      T(D.mons[sel], 12, y1 + 14, "y");
      var x2 = T("であった", 12, y1 + 34, "c"); R(save.seen[sel], x2 + 28, y1 + 34); x2 = T("たおした", 112, y1 + 34, "c"); R(save.kills[sel] || 0, x2 + 28, y1 + 34);
      T("みた さいだいHP", 196, y1 + 34, "c"); R(save.maxhp[sel] || 0, 312, y1 + 34);
    } else DS.sys("出会った敵をタッチすると記録を表示します", 12, y1 + 19, 11, "g");
  }
  function drawBattle(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, gs = [[], [], [], []], n = 0; DS.frame(4, y0, 312, 112, "w");
    for (var s in battle.id) gs[battle.g[s]].push(+s);
    gs.forEach(function (g) {
      if (!g.length) return;
      var y = y0 + 14 + n++ * 25, left = 0, id = battle.id[g[0]]; g.forEach(function (k) { if (battle.hp[k] > 0) left++; });
      T(D.mons[id], 14, y, left ? "y" : "g"); R(left, 142, y, left ? "w" : "g"); T("ひき", 144, y, "g");
      var sw = Math.min(34, Math.floor(134 / g.length));
      g.forEach(function (k, i) {
        var hp = battle.hp[k], mx = battle.max[k] || hp, x = 176 + i * sw, c = hpColor({ hp: hp, mhp: mx });
        if (hp <= 0) R("‥", x + sw - 2, y, "d"); else if (sw >= 26 || hp < 100) R(hp, x + sw - 2, y, c);
        DS.rect(x + 2, y + 10, sw - 4, 3, "#404040"); if (hp > 0) DS.rect(x + 2, y + 10, Math.max(1, Math.round((sw - 4) * hp / Math.max(1, mx))), 3, c);
      });
    });
    if (battle.ex) { DS.rect(176, y0 + 98, 134, 11, "#000"); DS.sys("ここまで 経験値 " + battle.ex + "　" + battle.gold + " G", 306, y0 + 99, 9, "c", "right"); }
    var y1 = y0 + 114; DS.frame(4, y1, 312, 78, "w");
    party(V).forEach(function (r, i) {
      var x = 10 + i * 76, a = alive(r); drawName(V, r, x, y1 + 12, "y");
      if (a && r.st & 0x20) DS.sys("毒", x + 66, y1 + 11, 9, "p", "center"); else if (a && r.st & 0x40) DS.sys("麻", x + 66, y1 + 11, 9, "o", "center");
      T("H", x, y1 + 30, "c"); if (a) R(r.hp, x + 44, y1 + 30, hpColor(r)); else R("しに", x + 44, y1 + 30, "r"); if (!r.guest) R(r.mhp, x + 70, y1 + 30, "g");
      T("M", x, y1 + 46, "c"); R(r.mp, x + 44, y1 + 46); if (!r.guest) { R(r.mmp, x + 70, y1 + 46, "g"); DS.bar(x, y1 + 60, 70, 8, r.hp, r.mhp, hpColor(r)); }
    });
  }
  var CHAPTER = ["第一章 王宮の戦士たち", "第二章 おてんば姫の冒険", "第三章 武器屋トルネコ", "第四章 モンバーバラの姉妹", "第五章 導かれし者たち"];

  // ---- きろく ----
  function drawRecord(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, n = 0; for (var k in save.visited) n++;
    DS.frame(4, y0, 312, 74, "w"); T("あるいた ほすう", 14, y0 + 12, "y");
    T("せかいちず", 14, y0 + 30, "c"); R(save.stepsW, 150, y0 + 30); T("まち・どうくつ", 166, y0 + 30, "c"); R(save.stepsS, 306, y0 + 30);
    T("あわせて", 14, y0 + 50, "c"); R(save.stepsW + save.stepsS, 150, y0 + 50);
    T("よるに なった かず", 166, y0 + 50, "c"); R(save.nights, 306, y0 + 50);
    var y1 = y0 + 78; DS.frame(4, y1, 312, 58, "w"); T("あしあと", 14, y1 + 12, "y");
    var all = D.world[0] * D.world[1];
    T("せかいちずの マス", 14, y1 + 30, "c"); R(wcount, 200, y1 + 30); DS.bar(208, y1 + 29, 98, 10, wcount, all / 8, "o");
    T("はいった ばしょ", 14, y1 + 46, "c"); R(n, 200, y1 + 46); T("しるし", 228, y1 + 46, "c"); R(save.pins.length, 306, y1 + 46);
    var y2 = y1 + 62; DS.frame(4, y2, 312, 52, "w"); T("いま", 14, y2 + 12, "y");
    if (DS.ext && V.misc) DS.sys(CHAPTER[misc(V, 0x615A)] || "", 306, y1 + 9, 10, "o", "right");
    if (!loc) T("‥‥", 60, y2 + 12, "g");
    else {
      T(loc === "world" ? "せかいちず" : mapLabel(V.map, V.sub), 60, y2 + 12);
      var x = T("せかいちずの いち", 14, y2 + 32, "c"); R(V.wx, x + 36, y2 + 32); R(V.wy, x + 68, y2 + 32);
      x = T("むき", 236, y2 + 32, "c"); T(["きた", "ひがし", "みなみ", "にし"][V.dir & 3], x + 8, y2 + 32);
      if (phase >= 0) { phaseIcon(236, y2 + 12, phase); T(PHASE_N[phase], 248, y2 + 12); }
    }
  }

  // ---- しるし ----
  var PER = 5;
  function drawPins(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, n = save.pins.length, pages = Math.max(1, Math.ceil(n / PER));
    pinPage = Math.max(0, Math.min(pages - 1, pinPage));
    DS.frame(4, y0, 312, 134, "w"); T("しるし", 14, y0 + 12, "y");
    DS.sys("今いる場所の目印（方角と距離が分かる）", 306, y0 + 9, 9, "g", "right");
    if (!n) DS.sysWrap("まだありません．下の「しるしを つける」を押すと，世界地図の今の位置（町や洞窟の中なら，その入口の位置）を控えます．", 14, y0 + 34, 290, 11, "w", 15);
    for (var i = 0; i < PER; i++) {
      var k = pinPage * PER + i; if (k >= n) break;
      var p = save.pins[k], y = y0 + 24 + i * 21, on = k === pinSel;
      if (on) DS.rect(8, y, 304, 20, "#203060");
      R(k + 1, 26, y + 9, on ? "y" : "c");
      DS.sys(stamp(p.t), 32, y + 5, 10, on ? "w" : "g");
      T(p.m >= 0 ? (MAPN[p.m] || "マップ" + p.m) : "せかいちず", 100, y + 9, on ? "w" : "g");
      if (loc) R(bearing(V.wx, V.wy, p.x, p.y), 308, y + 9, on ? "y" : "g");
      DS.hit("pin:" + k, 8, y, 304, 20);
    }
    var y1 = y0 + 138;
    DS.button("pinadd", 4, y1, 140, 52, "しるしを つける", false, loc && n < 30 ? "y" : "d");
    DS.button("pinshow", 148, y1, 80, 24, "ちずで みる", false, n ? "c" : "d");
    DS.button("pindel", 148, y1 + 28, 80, 24, "けす", false, n ? "r" : "d");
    DS.button("pinpage", 232, y1, 84, 52, (pinPage + 1) + "‥" + pages + " ▶", false, pages > 1 ? "w" : "d");
  }

  // ---- せつめい ----
  function drawHelp() {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2;
    DS.frame(4, y0, 312, 190, "w");
    DS.sys("この画面で出せるもの", 14, y0 + 8, 11, "y");
    var n = DS.sysWrap("世界地図と現在地，足あと，昼夜（世界地図にいるとき），町や洞窟の中で歩いた所の見取り図，歩数，自分で付ける「しるし」．", 14, y0 + 24, 292, 10, "w", 14);
    var y = y0 + 30 + n * 14;
    DS.sys("出せないもの", 14, y, 11, "y");
    DS.sysWrap("つよさ（レベル・HP・MP・装備・持ち物・呪文），ゴールド，章，戦闘中の敵の名前や HP．\nこのゲームはこれらを電池バックアップ用のメモリに置いていて，2画面目から読める範囲（本体のメモリ 2KB）には入っていません．読めない値を推測で表示することはしていません．\n町や洞窟の絵も読めないため，中の地図は「歩いた所」だけを並べた見取り図です．", 14, y + 16, 292, 10, "w", 14);
  }

  function toast() {
    if (msgT <= 0) return; msgT--;
    var w = DS.textW(msg) + 16, x = (W - w) >> 1, y = H - DS.TAB_H - 26;
    DS.frame(x, y, w, 24, "y", "#000"); T(msg, x + 8, y + 11, "y");
  }

  DS.dbg = function () { return { loc: loc, battle: battle, save: save, phase: phase, party: DS.ext && DS.V.chars ? everyone(DS.V) : null, live: Live.get() ? [Live.get().w, Live.get().h] : null }; };
  DS.start({
    assets: { font: "assets/font.png", world: "assets/world.png" },
    font: { rows: ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ",
                   "らりるれろわをんっゃゅょ\u0000\u0000。ア", "イエオカキクコサシスソタテトナニ", "ヌネノハヒフホマミムメモラルレロ",
                   "ンャッドーじだどぶ\u0000\u0000．？！「＊", "：‥\u0000\u0000MP\u0000ABCDEFGH▼", "▶→"],
            daku: "above", dakuIdx: 0x6A, handakuIdx: 0x69,
            alias: { "リ": "り", "ヘ": "へ", "ウ": "う", "?": "？", "!": "！", ":": "：", "　": " ", "…": "‥", ".": "．" } },
    init: function (V) {
      var d = { map: 0, sub: 0, wx: 0, wy: 0, px: 0, py: 0, cx: 0, cy: 0, dir: 2, pal0: 0, pal1: 0, pal4: 0, pal5: 0, pal6: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      worldTrail();
      if (DS.q.get("demo")) {       // 画面確認用の仮の記録（?demo=1）
        save = { visited: { "2_0": 1, "2_1": 1 }, stepsW: 312, stepsS: 148, nights: 2,
                 pins: [{ x: 164, y: 46, m: 2, s: 0, t: 1798300800000 }, { x: 150, y: 60, m: -1, s: 0, t: 1798304400000 }, { x: 100, y: 100, m: -1, s: 0, t: 1798308000000 }] };
        persist = function () {}; wdirty = false; wcount = 0;
        wtrail = new Uint8Array(D.world[0] * D.world[1]);
        for (var x = 150; x <= 164; x++) { wtrail[46 * 256 + x] = 1; wcount++; } for (var y = 47; y <= 60; y++) { wtrail[y * 256 + 150] = 1; wcount++; }
        var st = (strails["2_0"] = { set: {}, list: [] });
        for (var yy = 10; yy <= 29; yy++) st.list.push((yy << 8) | 19); for (var xx = 14; xx <= 18; xx++) st.list.push((29 << 8) | xx); for (yy = 30; yy <= 41; yy++) st.list.push((yy << 8) | 14);
        saveTrails = function () {};
      }
    },
    update: update,
    draw: function (g, V) {
      var pages = DS.ext ? [drawMap, drawStatus, drawItems, drawSpells, drawBook, drawRecord, drawPins] : [drawMap, drawRecord, drawPins, drawHelp], bt = DS.ext && battle && !peek;
      if (tab >= pages.length) tab = 0;
      if (DS.ext && !playing(V) && tab < 4) { DS.rect(0, VIEW_Y, W, VIEW_H, "#000"); DS.sysWrap("ぼうけんが始まると，ここに表示します．", 14, VIEW_Y + 30, 290, 11, "w", 15); }
      else if (bt) drawBattle(V); else pages[tab](V);
      header(V);
      DS.tabs(DS.ext ? TABSX : TABS, bt ? -1 : tab);
      toast();
    },
    tap: function (id) {
      var V = DS.V, n = save.pins.length;
      if (id && id.indexOf("tab:") === 0) { var nt = +id.slice(4); if (battle && peek && nt === tab) peek = false; else { tab = nt; if (battle) peek = true; } return; }      // 戦闘中にタブを押すとその画面，もう一度押すと戦闘画面へ
      if (battle && !peek) return;
      if (id === "zoom") zoom = (zoom + 1) % 3;
      else if (id === "inzoom") inZoom = 1 - inZoom;
      else if (id === "page") page = (page + 1) % 14; else if (id === "pageb") page = (page + 13) % 14;
      else if (id && id.indexOf("grp:") === 0) grp = +id.slice(4);
      else if (id && id.indexOf("who:") === 0) who = +id.slice(4);
      else if (id && id.indexOf("mon:") === 0) sel = +id.slice(4);
      else if (id === "world") { showWorld = true; zoom = 1; }
      else if (id === "here") { showWorld = false; }
      else if (id === "pinadd") {
        if (!loc) return;
        if (n >= 30) { say("しるしは 30こ まで"); return; }
        save.pins.push({ x: V.wx, y: V.wy, m: loc === "world" ? -1 : V.map, s: loc === "world" ? 0 : V.sub, t: Date.now() });
        pinSel = n; pinPage = Math.floor(n / PER); persist(); say("しるしを つけました");
      }
      else if (id === "pindel") { if (n) { save.pins.splice(pinSel, 1); pinSel = Math.max(0, Math.min(save.pins.length - 1, pinSel)); persist(); } }
      else if (id === "pinshow") { if (n) { tab = 0; showWorld = true; zoom = 2; } }
      else if (id === "pinpage") pinPage = (pinPage + 1) % Math.max(1, Math.ceil(n / PER));
      else if (id && id.indexOf("pin:") === 0) pinSel = +id.slice(4);
    },
    closed: saveTrails
  });
})();
