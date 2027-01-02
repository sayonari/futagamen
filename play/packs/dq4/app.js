/* ドラゴンクエストIV 2画面目：章ごとに革の色が変わる冒険の書（絵の部品は deco.js と book.js）
 *  全メモリが読める環境（DS.ext．自前アプリと Mac の試し遊び）：
 *   ちず     … 世界地図（本物の絵）と現在地・町の名前（足あとや，行った・まだの区別は出さない）．町や洞窟の中は，本体のメモリから描いた本物の地図（屋根の中も見える）
 *   つよさ   … 全員（馬車の中も）のレベル・HP・MP・能力・経験値
 *   もちもの … 全員の持ち物（E＝装備中）とゴールド
 *   じゅもん … 覚えた呪文（タッチで人を切り替え）
 *   ずかん   … 出会った敵・倒した数・見た最大 HP
 *   きろく／しるし … 章・歩数／自分で付ける目印
 *   宴       … 配信むけ：冒険の日誌・きょうの冒険・冒険ビンゴ・お題ルーレット・ネタバレ防止の切り替え（utage.js，utage_data.js）
 *   戦闘中は自動で「たたかい」画面（敵の絵と 1 体ごとの HP，あと何回くらい，味方の HP・MP）に切り替わる
 *  従来の環境（$0000〜$07FF だけ）：つよさ等は $6000〜 にあって読めないので，ちず・きろく・しるし・せつめい だけ
 * 名前の表・世界地図の絵・入口の一覧は build.py が ROM から作る assets/（atlas.png，tiles.png，art.png，data.js＝window.DQ4）を使う．
 */
(function () {
  "use strict";
  var W = 320, K = window.DK, B = window.BK, C = B.C;
  var D = window.DQ4 || { world: [256, 256], places: [] };
  var IDS = new Uint8Array(65536); try { var bin = atob(D.ids); for (var i0 = 0; i0 < bin.length; i0++) IDS[i0] = bin.charCodeAt(i0); } catch (e) {}      // 世界地図の各マスの絵の番号
  var TABS = ["ちず", "きろく", "しるし", "せつめい"], TABSX = ["ちず", "つよさ", "もちもの", "じゅもん", "ずかん", "きろく", "しるし", "宴"];
  var tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 2), pinSel = +(DS.q.get("pin") || 0), pinPage = 0;
  var showWorld = DS.q.get("world") === "1";

  // 場所の呼び名（マップ番号 → 名前）．実際に入って確かめたものだけ（NOTES.md）．無いものは番号で出す
  var MAPN = D.mapn || { 2: "バトランド" };
  function mapKey(V) { return V.map + "_" + V.sub; }
  function mapLabel(m, s) { return (MAPN[m] ? MAPN[m] + " " : "") + "マップ" + m + "‥" + s; }

  // ---- 保存するもの ----
  var save = DS.load("dq4_ds", { pins: [], stepsW: 0, stepsS: 0, nights: 0 });
  delete save.visited; try { localStorage.removeItem("dq4_trail_w"); } catch (e) {}      // 前の版の「行った所」と世界地図の足あとは捨てる
  ["seen", "kills", "maxhp"].forEach(function (k) { if (!save[k]) save[k] = {}; });
  function persist() { DS.save("dq4_ds", save); }
  // 町・洞窟の絵が読めない環境（DS.ext でない）だけ：歩いたマスの一覧（y*256+x）をマップごとに持ち，地図の代わりにする
  var strails = {}, sdirty = {};
  function subTrail(key) {
    if (strails[key]) return strails[key];
    var t = { set: {}, list: DS.load("dq4_trail_" + key, []) };
    t.list.forEach(function (v) { t.set[v] = 1; });
    return (strails[key] = t);
  }
  function saveTrails() {
    for (var k in sdirty) { DS.save("dq4_trail_" + k, strails[k].list); }
    sdirty = {};
  }
  setInterval(saveTrails, 5000);

  // ---- 見た目：革の色が章ごとに変わる（1 えんじ＝王宮の戦士，2 だいだい＝おてんば姫，3 からし＝武器屋，4 むらさき＝姉妹，5 深い緑＝導かれし者たち）．分からないときは紺 ----
  var BASE = { ink: "#33231a", sub: "#7c6248", red: "#b02a1c", blue: "#24589c", green: "#2c7430", line: "rgba(90,60,40,.36)", paper: "#f2e4c4", paper2: "#e2cca0", stain: "#b08850", btnInk: "#fff2d0", tabOn: "#fff0c8", tabOn2: "#ecca90", tabInk2: "#fbe8c4", label: "#3c1810", halo: "rgba(255,246,216,.95)" };
  var LEATHER = [
    { cover: "#7c2234", cover2: "#340c18", grain: "#541422", glow: "rgba(220,90,100,.42)", gold: "#e8c070", btn: "#a8344c", btn2: "#641828", btnLine: "#2c0812", tabOff: "#8c2c40", tabOff2: "#501420", tabInk: "#8c1c30", bar: "#22060e", well: "#ead4c8" },
    { cover: "#a85418", cover2: "#4c200a", grain: "#7c3a10", glow: "rgba(255,180,80,.42)", gold: "#ffd470", btn: "#c86424", btn2: "#84380e", btnLine: "#3c1804", tabOff: "#b4602c", tabOff2: "#743410", tabInk: "#94420c", bar: "#2c1206", well: "#f4dcb0" },
    { cover: "#6c641c", cover2: "#2c2808", grain: "#4c4610", glow: "rgba(220,210,90,.36)", gold: "#f0d468", btn: "#847a24", btn2: "#504a10", btnLine: "#242004", tabOff: "#746c24", tabOff2: "#444010", tabInk: "#5c5410", bar: "#1a1804", well: "#e4e0b0" },
    { cover: "#54247c", cover2: "#200c38", grain: "#3a1658", glow: "rgba(190,110,240,.42)", gold: "#f0b8d8", btn: "#7c3cac", btn2: "#481c6c", btnLine: "#1c082c", tabOff: "#64308c", tabOff2: "#3a1854", tabInk: "#5c2484", bar: "#140620", well: "#e4d4ec" },
    { cover: "#135240", cover2: "#06241c", grain: "#0c3a2c", glow: "rgba(90,220,160,.4)", gold: "#ffdc70", btn: "#1c7c5c", btn2: "#0c4834", btnLine: "#042018", tabOff: "#1c6850", tabOff2: "#0c3c2c", tabInk: "#0c5840", bar: "#04180f", well: "#cce4cc" },
    { cover: "#2c3c6c", cover2: "#101830", grain: "#1c284c", glow: "rgba(120,150,230,.4)", gold: "#e0c888", btn: "#40589c", btn2: "#243464", btnLine: "#0c1228", tabOff: "#384c84", tabOff2: "#1e2a4c", tabInk: "#24386c", bar: "#0a0e1c", well: "#d0d8ec" }];
  B.skin(BASE);
  var SKY = ["day", "dusk", "night", "dawn", "dusk"], TINT = { day: null, dusk: "#ffc890", night: "#6c84d8", dawn: "#d0b4dc" };
  function sky() { return phase < 0 ? "day" : SKY[phase]; }
  function chapterNo(V) { return DS.ext && playing(V) ? misc(V, 0x615A) : DS.q.get("ch") !== null ? +DS.q.get("ch") : 5; }
  function skin(V) { var c = DS.q.get("ch") !== null ? +DS.q.get("ch") : chapterNo(V); c = c >= 0 && c < 5 ? c : 5; if (C.key !== "ch" + c) { B.skin(LEATHER[c]); C.key = "ch" + c; } }
  function say(s) { B.say(s); }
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
    if (r.name) { DS.text(r.name, x, y, c); return; }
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

  // こうげき力＝ちから＋武器，しゅび力＝すばやさの半分＋防具（ゲームの「つよさ」の画面と一致．特別な効き目の武器は入っていない）
  function power(r) { if (r.guest || !D.power) return null; var a = r.ab[0], d = r.ab[1] >> 1; r.items.forEach(function (it) { if (!it.e || it.id >= 80) return; if (it.id < 36) a += D.power[it.id]; else d += D.power[it.id]; }); return { a: a, d: d }; }
  // 部品（book.js）へ渡す仲間の形
  function card(V, r) {
    return { r: r, k: r.id, spr: r.guest ? r.name === "ホイミン" ? "p8" : "none" : "p" + r.id, initial: r.name ? r.name.charAt(0) : "", lv: r.guest ? "" : r.lv, cls: r.cls, hp: r.hp, mhp: r.mhp || r.hp || 1, mp: r.mp, mmp: r.mmp || r.mp || 1, alive: alive(r), bad: !alive(r) ? "" : r.st & 0x20 ? "どく" : r.st & 0x40 ? "まひ" : "", note: r.guest ? "おとも" : "",
      name: function (x, y, z, c) { if (r.name) { B.serif(r.name, x, y - 0.8, 9.2 * z, c, "left", 44 * z); return; } var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); drawName(V, r, 0, 0, c); g.restore(); } };
  }
  function cards(V, l) { return l.map(function (r) { return card(V, r); }); }
  function walkers(V) { return DS.ext && playing(V) ? cards(V, party(V)) : []; }

  // ---- 戦闘（DS.ext） ----
  // この場所は，戦闘のあいだだけ戦闘の記録になる（ふだんは地図の絵の表）．$7200 倒した数−1（始まりは $FF），$7201 ゴールドの合計，$7203 経験値の合計，
  // 始まり＝$7200 が $FF で生きた敵がいる．終わり＝$7205 が 0 でなくなる（地図の表に戻る．NOTES.md）．敵のグループの種類は $7206〜 4 つ，
  // 敵は $7274〜 14 バイトずつ 8 体：6 状態（$80 居る），10 HP，13 の下位 2 ビット＝グループ
  // デスピサロ（174）は，姿が変わるたびに種類が 205〜210 になる（名前の表では空き．ゲームの画面にはずっと「デスピサロ」と出る）．名前・絵・図鑑は 174 として扱う
  function okId(id) { return id <= 0xC2 || id >= 205 && id <= 210; }
  function base(id) { return id >= 205 && id <= 210 ? 174 : id; }
  // 地図の絵の表は「0 p 1 p 2 p 3 p …」．p が 0 の場面があり，$7205 だけでは戦いの終わりを見落とす（第五章の荷物で，戦いのあと地図に戻らなかった）
  function isTable(b) { return b[0] === 0 && b[2] === 1 && b[4] === 2 && b[1] === b[3] && b[3] === b[5] && b[5] === b[7]; }
  function foes(V) {
    var b = V.bat, o = [], k; if (!b || isTable(b) || b[5] !== 0 || !okId(b[6]) || b[0] !== 0xFF && (!battle || b[0] > 7)) return null;
    for (k = 7; k < 10; k++) if (!okId(b[k]) && b[k] !== 0xFF) return null;
    for (var i = 0; i < 8; i++) { var p = 0x74 + 14 * i, g = b[p + 13] & 3, id = b[6 + g]; if (!(b[p + 6] & 0x80) && !b16(b, p + 10)) continue; if (!okId(id)) return null; o.push({ slot: i, g: g, id: id, hp: b16(b, p + 10) || (base(id) === 174 && id !== 210 ? 1 : 0) }); }      // 最後の姿のほかは，HP が 0 でも倒れずに次の姿へ
    if (!battle && !o.some(function (e) { return e.hp > 0; })) return null;
    return o.length ? o : null;
  }
  function inBattle(V) { return !!battle; }
  var battle = null, peek = false, who = 0, spPage = 0, page = +(DS.q.get("page") || 0), sel = +(DS.q.get("sel") || 0), grp = +(DS.q.get("grp") || 0);
  // 1 体ぶんの記録：見た最大 HP と，HP が 0 なら倒した数
  function tally(s) { var id = base(battle.id[s]); if (battle.max[s] > (save.maxhp[id] || 0)) save.maxhp[id] = battle.max[s]; if (!battle.hp[s]) save.kills[id] = (save.kills[id] || 0) + 1; }
  function updateBattle(V) {
    var f = foes(V);
    if (f) {
      if (!battle) battle = { max: {}, hp: {}, id: {}, g: {}, ex: 0, gold: 0 };
      if (V.bat[0] !== 0xFF) { battle.gold = b16(V.bat, 1); battle.ex = b16(V.bat, 3); }
      f.forEach(function (e) {
        if (battle.id[e.slot] !== e.id && base(e.id) === 174) battle.max[e.slot] = 0;      // 姿が変わった：HP の上限を数え直す
        if (e.hp > 0 && battle.max[e.slot] && !battle.hp[e.slot]) { tally(e.slot); battle.max[e.slot] = 0; }      // 倒した敵の枠に，呼ばれた敵が入った
        battle.id[e.slot] = e.id; battle.g[e.slot] = e.g; battle.hp[e.slot] = e.hp; if (e.hp > (battle.max[e.slot] || 0)) battle.max[e.slot] = e.hp; });
      for (var k in battle.hp) if (!f.some(function (e) { return e.slot === +k; })) battle.hp[k] = 0;
    } else if (battle) {
      var met = {};
      for (var s in battle.id) if (battle.max[s]) { met[base(battle.id[s])] = 1; tally(s); }
      for (var m in met) save.seen[m] = (save.seen[m] || 0) + 1;
      persist(); battle = null; peek = false; B.battleEnd();
    }
  }
  // $62ED：世界地図を 1 歩あるくごとに 1 進み，204 で 0 に戻る
  function phaseOf(t) { return t < 120 ? 0 : t < 132 ? 1 : t < 192 ? 2 : 3; }

  // ---- 値が届くたび ----
  // 位置の値（$42〜$45）は 1 歩の始めに変わり，画面の左上（$EC,$ED）は歩き終わりに変わる．歩き続けている間は locate() が
  // どちらとも言えないので，一度はっきり分かったあとは，マップ番号が変わるまでその判定のまま位置を記録する
  var last = null, settled = false, lastKey = "";
  function update(V, first) { if (first) battle = null; track(V); if (DS.ext) UT.update(V, first); }
  function track(V) {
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
      if (last && last.loc === "world" && Math.abs(sgnd(V.wx - last.x)) + Math.abs(sgnd(V.wy - last.y)) === 1) save.stepsW++;
      last = { loc: "world", x: V.wx, y: V.wy };
      var p = l === "world" && !DS.ext ? readPhase(V) : "";
      if (p && p === phCand) phCount++; else { phCand = p; phCount = p ? 1 : 0; }
      if (p && phCount === 3) setPhase(p);
    } else {
      if (!DS.ext) { var st = subTrail(key), v = (V.py << 8) | V.px; if (!st.set[v]) { st.set[v] = 1; st.list.push(v); sdirty[key] = 1; } }
      if (last && last.loc === key && Math.abs(sgnd(V.px - last.x)) + Math.abs(sgnd(V.py - last.y)) === 1) save.stepsS++;
      last = { loc: key, x: V.px, y: V.py };
      phCand = ""; phCount = 0;
    }
  }
  function sgnd(d) { d &= 255; return d >= 128 ? d - 256 : d; }

  function bearing(fx, fy, tx, ty) {
    var dx = sgnd(tx - fx), dy = sgnd(ty - fy), s = "";
    if (!dx && !dy) return "ここ";
    if (dy) s += (dy < 0 ? "きた" : "みなみ") + Math.abs(dy);
    if (dx) s += (s ? " " : "") + (dx < 0 ? "にし" : "ひがし") + Math.abs(dx);
    return s;
  }
  // ---- ちず ----
  var KN = { "しろ": "castle", "まち": "town", "とう": "tower", "どうくつ": "cave", "ほこら": "hokora" }, MY = 42;
  function lead(V) { var a = DS.ext && playing(V) ? party(V) : []; return a.length && !a[0].guest ? "p" + a[0].id : "none"; }
  // 伏せている名前の組（作り置きの絵の名前に足す）
  function lore() { var k = UT.spoil() ? "h" : ""; if (k) PL.forEach(function (p) { k += UT.hides("m" + p.m) ? 0 : 1; }); return k; }
  // 別の世界（$65＝1 ゴットサイドの島，3 地底）．PL は いま見せている世界の場所
  var OW = D.other || {}, PL = D.places, ONAME = {}, WK = ""; Object.keys(OW).forEach(function (w) { var a = new Uint8Array(4096), b = "", i; try { b = atob(OW[w].ids); } catch (e) {} for (i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); OW[w].a = a; OW[w].pl.forEach(function (p) { ONAME[p.m] = p.s; }); });
  function allPlaces() { return Object.keys(OW).reduce(function (a, w) { return a.concat(OW[w].pl); }, D.places); }
  function kindAt(m) { return (allPlaces().filter(function (p) { return p.m === m; })[0] || {}).k; }
  function deep(m) { var k = kindAt(m); return !MAPN[m] && k !== "しろ" && k !== "まち" && k !== "ほこら"; }
  function atlas(im, key, w, sk, fn) {
    return K.tex("atlas" + WK + key + sk + lore(), w, w, function (g) {
      var o = DS.g; if (im && im.width) g.drawImage(im, 0, 0, w, w); if (TINT[sk]) { g.globalCompositeOperation = "multiply"; g.fillStyle = TINT[sk]; g.fillRect(0, 0, w, w); g.globalCompositeOperation = "source-over"; }
      DS.g = g; try { fn(g); } finally { DS.g = o; }
    });
  }
  function tinted(sk, fn) { var c = [C.label, C.halo]; if (sk === "night") { C.label = "#fff6cc"; C.halo = "rgba(10,16,52,.92)"; } try { return fn(); } finally { C.label = c[0]; C.halo = c[1]; } }
  function icons(u, sk, big) {
    var g = DS.g, list = [], done = {}; PL.forEach(function (p) {
      var n = KN[p.k], hid = UT.hides("m" + p.m), nm = hid ? "" : MAPN[p.m] || p.s || "", key = p.x + "," + p.y; if (!n && !MAPN[p.m] || done[key]) return; done[key] = 1; var cs = n === "castle", x = (p.x + (cs ? 1 : 0.5)) * u, y = (p.y + (cs ? 0 : 0.5)) * u, z = K.size(n || "town"), s = (big ? cs ? 14 : 12 : cs ? 9.6 : 7.6) / Math.max(1, z[0], z[1]);
      if (sk === "night" && (n === "town" || cs)) { var r = big ? 15 : 10; g.fillStyle = K.rad(g, x, y, 1, r, ["rgba(255,214,110,.95)", "rgba(255,170,60,0)"]); g.fillRect(x - r, y - r, r * 2, r * 2); }
      K.sticker(n || "town", x, y, s, { edge: big ? 1.3 : 1, color: sk === "night" ? "#0c1238" : "#3c1c08", flat: true }); list.push({ x: x, y: y, s: nm || (big && !hid ? p.k : ""), dup: !nm, r: big ? 6.5 : 4.6, must: !!nm && (cs || n === "town"), z: big ? nm ? 10 : 8 : 8.4 });
    }); return list;
  }
  // しるし（旗）．選んでいるものは赤，ほかは水色
  function flag(x, y, s, on) { var g = DS.g; g.strokeStyle = "#1c1008"; g.lineWidth = 2.6 * s; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 12 * s); g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 1.2 * s; g.stroke(); g.fillStyle = on ? "#e8301c" : "#2c9ce0"; g.strokeStyle = "#fff"; g.lineWidth = 0.8 * s; g.beginPath(); g.moveTo(x + 0.6 * s, y - 12 * s); g.lineTo(x + 9 * s, y - 9 * s); g.lineTo(x + 0.6 * s, y - 5.6 * s); g.closePath(); g.fill(); g.stroke(); }
  // 空の窓：太陽と月が，いまの時刻の所に出る（従来の環境では時間帯だけ）
  function skyBox(V, x, y, w, h) {
    var g = DS.g, sk = sky(), night = sk === "night" || sk === "dawn", t = DS.ext ? V.time : [60, 126, 160, 198, 126][Math.max(0, phase)], q = t < 132 ? t / 132 : (t - 132) / 72;
    K.put("sky" + sk + w + h, x, y, w, h, function (g) { var c = { day: ["#2c84e0", "#a0dcfc"], dusk: ["#6c3c8c", "#ffa050"], night: ["#060a28", "#2c3c80"], dawn: ["#2c3470", "#f0a4a0"] }[sk], R = K.rnd(5), i; K.rr(g, 0, 0, w, h, 4); g.save(); g.clip(); g.fillStyle = K.grad(g, 0, 0, 0, h, c); g.fillRect(0, 0, w, h); if (night) for (i = 0; i < 40; i++) { g.globalAlpha = 0.3 + R() * 0.7; g.fillStyle = "#fff"; g.fillRect(R() * w, R() * h * 0.7, 0.7, 0.7); } g.globalAlpha = 1; g.fillStyle = night ? "#0a1230" : sk === "dusk" ? "#4c2440" : "#2c7844"; g.beginPath(); g.moveTo(0, h); for (i = 0; i <= w; i += 6) g.lineTo(i, h - 5 - Math.sin(i * 0.11) * 2.4); g.lineTo(w, h); g.fill(); g.restore(); g.strokeStyle = C.gold; g.lineWidth = 0.9; K.rr(g, 0.4, 0.4, w - 0.8, h - 0.8, 4); g.stroke(); });
    var sx = x + 9 + q * (w - 18), sy = y + h - 7 - Math.sin(q * Math.PI) * (h - 14); B.box(x + 1, y + 1, w - 2, h - 2, function () { g.fillStyle = K.rad(g, sx, sy, 2, 13, [t >= 132 ? "rgba(230,236,255,.8)" : "rgba(255,240,150,.95)", "rgba(255,220,120,0)"]); g.fillRect(sx - 13, sy - 13, 26, 26); g.fillStyle = t >= 132 ? "#fff8dc" : "#ffd83c"; g.beginPath(); g.arc(sx, sy, 4.8, 0, 7); g.fill(); if (t >= 132) { g.fillStyle = "#1c2860"; g.beginPath(); g.arc(sx + 2.4, sy - 1.4, 3.9, 0, 7); g.fill(); } });
  }
  function untilDawn(V) { var t = V.time; return t < 132 ? ["よるまで ", 132 - t] : ["あさまで ", 204 - t]; }
  function pinLine(V) { var p = save.pins[pinSel]; return p ? "しるし" + (pinSel + 1) + "まで " + bearing(V.wx, V.wy, p.x, p.y) : ""; }
  function drawBook1(V) {      // ぜんたい：見開きの世界地図と，仲間のページ
    var g = DS.g, sk = sky(), x = 214, w = 102, u = 200 / 256, ext = DS.ext && playing(V), i; B.cover(); B.frame(6, 6, 200, 200);
    g.drawImage(tinted(sk, function () { return atlas(DS.img.atlas, "s", 200, sk, function () { B.labels(icons(u, sk, false), 0, 0, 200, 200); }); }), 6, 6, 200, 200); save.pins.forEach(function (p, i) { flag(6 + (p.x + 0.5) * u, 6 + (p.y + 0.5) * u, 0.8, i === pinSel); }); B.hero(6 + (V.wx + 0.5) * u, 6 + (V.wy + 0.5) * u, 1, lead(V)); var pl = pinLine(V); if (pl) B.sign(pl, 60, 191, 9); DS.hit("zoom", 6, 6, 200, 200);
    B.page(x, 3, w, 206, "side", 11); if (ext) K.tag(CHAPTER[chapterNo(V)].slice(0, 3), x + 5, 6.4, { w: 38, z: 8.4, bg: C.btn }); else K.fitx("せかいちず", x + 6, 7.4, 9.6, C.red, "left", 50, true); if (phase >= 0) B.serif(PHASE_N[phase], x + w - 6, 6.6, 10.4, C.ink, "right", 50); skyBox(V, x + 5, 22, w - 10, 19);
    if (ext) {
      var a = walkers(V), b = cards(V, wagon(V)), y = 44, h = b.length ? 28 : 31.5; B.column(a, x + 6, y, w - 12, h); y += a.length * h; if (b.length) { B.rule(x + 6, y - 1, w - 12); b.slice(0, 6).forEach(function (m, i) { var q = x + 6 + (i % 3) * 30.4, z = y + 1 + (i / 3 | 0) * 10.6; B.face(m, q + 5, z + 5, 0.62, m.alive ? null : "#8a7a70"); K.num(m.hp, q + 29, z + 1.4, 1, B.hpInk(m.hp, m.mhp), { al: "right" }); }); }
      else if (a.length < 4) { var ud = untilDawn(V); K.fitx(ud[0] + ud[1] + "歩", x + w / 2, y + 3, 9, C.sub, "center", w - 12); }
      B.rule(x + 6, 178, w - 12); K.num("G", x + 7, 180.6, 1, C.sub); K.num(gold(V), x + w - 7, 180.6, 1, "#8a6000", { al: "right" });
    } else {
      [["よこ", V.wx], ["たて", V.wy]].forEach(function (r, i) { K.fitx(r[0], x + 8, 50 + i * 16, 10, C.sub, "left", 40); K.num(r[1], x + w - 8, 49 + i * 16, 1.333, C.ink, { al: "right" }); B.rule(x + 7, 62 + i * 16, w - 14); });
      [["歩いた歩数", save.stepsW + save.stepsS], ["しるし", save.pins.length]].forEach(function (r, i) { K.fitx(r[0], x + 8, 88 + i * 16, 10, C.sub, "left", 52); K.num(r[1], x + w - 8, 87 + i * 16, 1.333, C.ink, { al: "right" }); B.rule(x + 7, 100 + i * 16, w - 14); }); K.wrap("仲間の HP などは，自前アプリで使えます", x + 8, 126, w - 16, 9, C.sub, 12);
    }
    if (loc !== "world" && showWorld) B.plate("here", x + 6, 191, w - 12, 15.4, "いまの 場所へ"); else B.plate("zoom", x + 6, 191, w - 12, 15.4, "ひろげて 見る");
  }
  function foot(s, btns) { var g = DS.g, x = W - 4, i; g.fillStyle = K.grad(g, 0, 195, 0, 214, [C.cover, C.cover2]); g.fillRect(0, 195, W, 19); g.fillStyle = C.gold; g.fillRect(0, 194.4, W, 0.9); for (i = btns.length - 1; i >= 0; i--) { x -= btns[i][2]; B.plate(btns[i][0], x, 196.6, btns[i][2] - 3, 15.4, btns[i][1]); } K.fitx(s, 7, 199, 11, C.btnInk, "left", x - 12, true); }
  // 上の帯：歩いている人（従来の環境では，いまの場所と時間帯）
  function strip(V) {
    if (DS.ext) { B.strip(walkers(V)); return; }
    var g = DS.g; g.fillStyle = K.grad(g, 0, 0, 0, 42, [C.cover, C.cover2]); g.fillRect(0, 0, W, 42); g.fillStyle = C.gold; g.fillRect(0, 41, W, 0.9); K.card(4, 3, 312, 34, { c: C.paper, c2: C.paper2, r: 4, key: "hd" + C.key }); if (!loc) { B.serif("‥‥", 14, 12, 14, C.sub, "left", 60); return; }
    skyBox(V, 262, 5, 50, 30); if (phase >= 0) B.serif(PHASE_N[phase], 256, 13, 13, C.ink, "right", 60); B.serif(loc === "world" ? "せかいちず" : MAPN[V.map] || "まち・どうくつ など", 12, 8, 13, C.red, "left", 130); K.fitx("よこ", 12, 24, 9, C.sub, "left", 20); K.num(loc === "world" ? V.wx : sgn(V.px), 56, 24, 1, C.ink, { al: "right" }); K.fitx("たて", 66, 24, 9, C.sub, "left", 20); K.num(loc === "world" ? V.wy : sgn(V.py), 110, 24, 1, C.ink, { al: "right" });
  }
  // 別の世界（$65≠0）：地上とは別の地図．1 と 3 は本物の地図，ほか（地図が無い番号）は位置だけを出す
  function drawOther(V) {
    var g = DS.g, x = 214, w = 102, a = DS.ext && playing(V) ? walkers(V) : [], O = OW[V.wld], im = DS.img["other" + V.wld], up = V.wld === 1, sk = up ? sky() : "day", name = up ? "ゴットサイドの島" : O ? "地底の世界" : "別の世界", away = loc !== "world", px = V.wx, py = V.wy, mh = 195 - MY, i;
    if (O && zoom !== 2) {
      PL = O.pl; WK = "o" + V.wld; try {
        if (zoom === 1) {
          var s = 1000 / 3, u = s / 64, tx = tinted(sk, function () { return atlas(im, "l", s, sk, function () { B.labels(icons(u, sk, true), 0, 0, s, s); }); }), ox = Math.round(Math.max(0, Math.min(s - W, (px + 0.5) * u - W / 2)) * 3) / 3, oy = Math.round(Math.max(0, Math.min(s - mh, (py + 0.5) * u - mh / 2)) * 3) / 3;
          B.box(0, MY, W, mh, function () { g.drawImage(tx, -ox, MY - oy, s, s); B.hero((px + 0.5) * u - ox, MY + (py + 0.5) * u - oy, 1, lead(V)); });
        } else {
          var x0 = 152 - px * 16, y0 = MY + 72 - py * 16, tl = DS.img.tiles; B.box(0, MY, W, mh, function () {
            for (var y = py - 5; y <= py + 6; y++) for (var q = px - 10; q <= px + 11; q++) { var id = y < 0 || y > 63 || up && (q < 0 || q > 63) ? O.a[0] : O.a[y * 64 + (q & 63)]; if (id === 255) { g.fillStyle = "#000"; g.fillRect(x0 + q * 16, y0 + y * 16, 16, 16); } else if (tl && tl.naturalWidth) g.drawImage(tl, (id & 15) * 16, (id >> 4) * 16, 16, 16, x0 + q * 16, y0 + y * 16, 16, 16); }
            if (TINT[sk]) { g.globalCompositeOperation = "multiply"; g.fillStyle = TINT[sk]; g.fillRect(0, MY, W, mh); g.globalCompositeOperation = "source-over"; }
            var done = {}; O.pl.forEach(function (p) { if (UT.hides("m" + p.m) || done[p.m]) return; done[p.m] = 1; var qx = x0 + p.x * 16, qy = y0 + p.y * 16; if (qx < -40 || qx > W + 8 || qy < MY - 20 || qy + 31 > 195) return; B.sign(p.s || p.k, qx + 8, qy + 17, 10); });
            B.hero(x0 + px * 16 + 8, y0 + py * 16 + 13, 1.333, lead(V));
          });
        }
      } finally { PL = D.places; WK = ""; }
      DS.hit("zoom", 0, MY, W, mh); foot(name, (away ? [["here", "いまの 場所へ", 84]] : []).concat([["zoom", zoom === 1 ? "ちかくを 見る" : "せかいを 見る", 88]])); strip(V); return;
    }
    B.cover(); B.frame(6, 6, 200, 200);
    if (O) { PL = O.pl; WK = "o" + V.wld; try { g.drawImage(tinted(sk, function () { return atlas(im, "s", 200, sk, function () { B.labels(icons(200 / 64, sk, true), 0, 0, 200, 200); }); }), 6, 6, 200, 200); } finally { PL = D.places; WK = ""; } if (px < 64 && py < 64) B.hero(6 + (px + 0.5) * 200 / 64, 6 + (py + 0.5) * 200 / 64, 1, lead(V)); DS.hit("zoom", 6, 6, 200, 200); }
    else {
      K.put("other", 6, 6, 200, 200, function (g) { g.fillStyle = K.rad(g, 100, 100, 20, 150, ["#2c3c5c", "#101830"]); g.fillRect(0, 0, 200, 200); });
      B.serif("別の世界", 106, 60, 18, "#ffe9b0", "center", 180); K.fitx("ここは 地上の地図には のっていません", 106, 92, 10.5, "#dfe6f4", "center", 180); K.fitx("いまの位置　よこ " + V.wx + "　たて " + V.wy, 106, 112, 11, "#ffd860", "center", 180, true);
    }
    B.page(x, 3, w, 206, "side", 11); B.serif(name, x + w / 2, 8, 12, C.red, "center", w - 10); if (a.length) B.column(a, x + 6, 28, w - 12, 31.5); if (DS.ext && playing(V)) { B.rule(x + 6, 178, w - 12); K.num("G", x + 7, 180.6, 1, C.sub); K.num(gold(V), x + w - 7, 180.6, 1, "#8a6000", { al: "right" }); }
    if (away && showWorld) B.plate("here", x + 6, 191, w - 12, 15.4, "いまの 場所へ"); else if (O) B.plate("zoom", x + 6, 191, w - 12, 15.4, "ひろげて 見る");
  }
  function drawWorld(V) {
    if (V.wld) { drawOther(V); return; }
    if (zoom === 2) { drawBook1(V); return; }
    var g = DS.g, sk = sky(), mh = 195 - MY, px = V.wx, py = V.wy, N = 256, x, y;
    if (zoom === 1) {
      var s = 1000 / 3, u = s / N, im = tinted(sk, function () { return atlas(DS.img.atlasL, "l", s, sk, function () { B.labels(icons(u, sk, true), 0, 0, s, s); }); }), ox = Math.round(Math.max(0, Math.min(s - W, (px + 0.5) * u - W / 2)) * 3) / 3, oy = Math.round(Math.max(0, Math.min(s - mh, (py + 0.5) * u - mh / 2)) * 3) / 3;
      B.box(0, MY, W, mh, function () { g.drawImage(im, -ox, MY - oy, s, s); save.pins.forEach(function (p, i) { flag((p.x + 0.5) * u - ox, MY + (p.y + 0.5) * u - oy, 1, i === pinSel); }); B.hero((px + 0.5) * u - ox, MY + (py + 0.5) * u - oy, 1, lead(V)); });
    } else {
      var x0 = 152 - px * 16, y0 = MY + 72 - py * 16, tl = DS.img.tiles; B.box(0, MY, W, mh, function () {
        for (y = py - 5; y <= py + 6; y++) for (x = px - 10; x <= px + 11; x++) { var id = IDS[((y % N + N) % N) * N + (x % N + N) % N]; if (tl && tl.naturalWidth) g.drawImage(tl, (id & 15) * 16, (id >> 4) * 16, 16, 16, x0 + x * 16, y0 + y * 16, 16, 16); }
        if (TINT[sk]) { g.globalCompositeOperation = "multiply"; g.fillStyle = TINT[sk]; g.fillRect(0, MY, W, mh); g.globalCompositeOperation = "source-over"; }
        D.places.forEach(function (p) { if (UT.hides("m" + p.m)) return; var nm = MAPN[p.m] || p.k, cs = p.k === "しろ", qx = x0 + (px + sgnd(p.x - px)) * 16, qy = y0 + (py + sgnd(p.y - py)) * 16; if (!nm || qx < -40 || qx > W + 8 || qy < MY - 20 || qy + 31 > 195) return; B.sign(nm, qx + (cs ? 16 : 8), qy + 17, 10); });
        save.pins.forEach(function (p, i) { flag(x0 + (px + sgnd(p.x - px)) * 16 + 8, y0 + (py + sgnd(p.y - py)) * 16 + 12, 1.4, i === pinSel); }); B.hero(x0 + px * 16 + 8, y0 + py * 16 + 13, 1.333, lead(V));
      });
    }
    DS.hit("zoom", 0, MY, W, mh); var away = loc !== "world", ud = DS.ext ? untilDawn(V) : null; foot(away ? "せかいちず" : pinLine(V) || (phase >= 0 ? PHASE_N[phase] : "") + (ud ? "　" + ud[0] + ud[1] + "歩" : ""), (away ? [["here", "いまの 場所へ", 84]] : []).concat([["zoom", zoom === 1 ? "ちかくを 見る" : "せかいを 見る", 88]])); strip(V);
  }
  // 町・洞窟の中（従来の環境）：歩いたマスだけを並べた見取り図（地形の絵は読めないので，通った所だけが分かる）
  function drawSub(V) {
    var g = DS.g, key = mapKey(V), st = subTrail(key), mh = 195 - MY, px = sgn(V.px), py = sgn(V.py), x0 = px, x1 = px, y0 = py, y1 = py;
    st.list.forEach(function (v) { var x = sgn(v & 255), y = sgn(v >> 8); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; });
    var bw = x1 - x0 + 3, bh = y1 - y0 + 3, cs = Math.max(2, Math.min(10, Math.floor(Math.min((W - 20) / bw, (mh - 16) / bh)))), ox = Math.round((W - bw * cs) / 2) + cs, oy = MY + Math.round((mh - bh * cs) / 2) + cs;
    if (bw * cs > W) ox = Math.round(W / 2 - (px - x0 + 0.5) * cs); if (bh * cs > mh) oy = MY + Math.round(mh / 2 - (py - y0 + 0.5) * cs);          // 入りきらないときは現在地を中央に
    B.cover(); B.page(6, MY + 4, W - 12, mh - 8, "sub", 8); B.box(8, MY + 6, W - 16, mh - 12, function () { var gap = cs >= 6 ? 0.6 : 0; g.fillStyle = "#c89858"; st.list.forEach(function (v) { var x = sgn(v & 255), y = sgn(v >> 8); g.fillRect(ox + (x - x0) * cs, oy + (y - y0) * cs, cs - gap, cs - gap); }); B.hero(ox + (px - x0 + 0.5) * cs, oy + (py - y0 + 0.8) * cs, 1, "none"); });
    foot("あるいた ところ " + st.list.length, [["world", "せかいちず", 76]]); strip(V);
  }
  // 町・洞窟の中（ext）：本物の地図．タッチで ちかく（1 マス 16 画素）⇔ ぜんたい
  var inZoom = +(DS.q.get("in") || 0);
  function placeName(V) { return MAPN[V.map] || ONAME[V.map] || kindAt(V.map) || "この場所の地図"; }
  function drawInside(V) {
    var g = DS.g, L = Live.get(), mh = 195 - MY, px = sgn(V.px), py = sgn(V.py); B.cover();
    if (UT.spoil() && deep(V.map)) UT.lid(30, MY + 10, 260, 134, "この 地図は ふせてあります"); else if (L) {
      var pw = L.w * 16, ph = L.h * 16, sc = inZoom ? Math.min(1, (W - 8) / pw, (mh - 6) / ph) : 1, vw = W / sc, vh = mh / sc;
      var cx = pw <= vw ? (pw - vw) / 2 : Math.max(0, Math.min(pw - vw, px * 16 + 8 - vw / 2)), cy = ph <= vh ? (ph - vh) / 2 : Math.max(0, Math.min(ph - vh, py * 16 + 8 - vh / 2)), sx = Math.max(0, cx), sy = Math.max(0, cy), sw = Math.min(pw, vw), sh = Math.min(ph, vh);
      if (inZoom) B.frame((sx - cx) * sc, MY + (sy - cy) * sc, sw * sc, sh * sc);
      B.box(0, MY, W, mh, function () { g.imageSmoothingEnabled = sc < 1; if (g.imageSmoothingQuality) g.imageSmoothingQuality = "high"; g.drawImage(L.cv, sx, sy, sw, sh, (sx - cx) * sc, MY + (sy - cy) * sc, sw * sc, sh * sc); g.imageSmoothingEnabled = false; B.hero((px * 16 + 8 - cx) * sc, MY + (py * 16 + 13 - cy) * sc, sc < 1 ? 1 : 1.333, lead(V)); });
    }
    DS.hit("inzoom", 0, MY, W, mh); foot(placeName(V), [["inzoom", inZoom ? "ちかくを 見る" : "ぜんたいを 見る", 88], ["world", "せかいちず", 76]]); strip(V);
  }
  function notYet(V, s) { B.cover(); strip(V); B.page(20, 80, 280, 70, "wait", 4); K.wrap(s, 40, 104, 240, 12, C.ink, 17); }
  function drawMap(V) {
    if (!loc) { notYet(V, "ゲームが始まると，ここに地図を表示します．"); return; }
    if (loc === "world" || showWorld) drawWorld(V); else if (DS.ext) drawInside(V); else drawSub(V);
  }

  // ---- つよさ・もちもの・じゅもん・ずかん・たたかい（ext） ----
  // 4 人ずつの組に分ける：先頭が歩いている人，あとは馬車の人
  function groups(V) { var a = party(V), w = wagon(V), o = [a]; for (var i = 0; i < w.length; i += 4) o.push(w.slice(i, i + 4)); return o; }
  // 1 人ずつの紙．上に姿・名前・HP・MP．馬車があれば，下のボタンで組を切り替える
  function sheets(V, key, fn) {
    var gs = groups(V), many = gs.length > 1, g = DS.g; if (grp >= gs.length) grp = 0; B.cover(); var h = many ? 187 : 207;
    (gs[grp] || []).forEach(function (r, i) {
      var m = card(V, r), x = 2 + i * 79, w = 66; B.page(x, 3, 78, h, key + i % 2, 5 + i * 4); x += 6; B.face(m, x + 7, 15, 1.333, m.alive ? null : "#8a7a70"); m.name(x + 20, 7, 1, C.ink); if (!m.alive || m.bad) K.fitx(m.alive ? m.bad : "しに", x + 21, 17, 9, C.red, "left", 28, true); else if (!r.guest) { K.fitx("Lv", x + 21, 17, 8, C.sub, "left", 10); K.num(r.lv, x + 48, 17, 1, C.ink, { al: "right" }); }
      K.num(m.hp, x + 25, 28, 1, B.hpInk(m.hp, m.mhp), { al: "right" }); B.hpGauge(x + 28, 28.6, w - 28, 7, m.hp, m.mhp); K.num(m.mp, x + 25, 38, 1, C.blue, { al: "right" }); B.mpGauge(x + 28, 38.6, w - 28, 7, m.mp, m.mmp); B.rule(x, 49, w); fn(r, m, x, w, many);
    });
    if (many) { var bw = 316 / gs.length; gs.forEach(function (_, i) { B.plate("grp:" + i, 2 + i * bw, 193, bw - 2, 18, i ? "ばしゃ" + (gs.length > 2 ? i : "") : "あるいている ひと", i === grp); }); }
  }
  function drawStatus(V) {
    sheets(V, "st", function (r, m, x, w, many) {
      var y = 52, lh = many ? 12.6 : 14.2; if (r.guest) { K.wrap(r.cls, x, y, w, 10.5, C.red, 13); K.fitx("いっしょに 歩く人", x, y + 30, 8.6, C.sub, "left", w); return; }
      B.serif(r.cls, x + w / 2, y - 1, 11, C.red, "center", w); y += 13; [["さいだいHP", r.mhp, C.green], ["さいだいMP", r.mmp, C.blue]].forEach(function (q) { K.fitx(q[0], x, y, 9, C.sub, "left", q[1] > 99 ? w - 26 : 44); K.num(q[1], x + w, y + 0.8, 1, q[2], { al: "right" }); y += 11; }); B.rule(x, y, w); y += 2;
      ["ちから", "すばやさ", "たいりょく", "かしこさ", "うんのよさ"].forEach(function (n, k) { K.fitx(n, x, y, 9.6, C.ink, "left", 44); K.num(r.ab[k], x + w, y + 1, 1, C.ink, { al: "right" }); y += lh - 2; }); B.rule(x, y, w); y += 2;
      var p = power(r); if (p) [["こうげき", p.a, C.red], ["しゅび", p.d, C.blue]].forEach(function (q) { K.fitx(q[0], x, y + 1.6, 9.6, q[2], "left", 36, true); K.num(q[1], x + w, y + 0.6, 1.333, q[2], { al: "right" }); y += lh; }); if (y < (many ? 176 : 192)) { K.fitx("けいけん", x, y + 1.6, 9, C.sub, "left", many ? Math.min(34, w - DS.textW(String(r.ex)) - 2) : 34); K.num(r.ex, x + w, y + (many ? 1.6 : 11), 1, "#8a6000", { al: "right" }); }
    });
  }
  function drawItems(V) {
    sheets(V, "it", function (r, m, x, w, many) {
      if (r.guest) { K.fitx("いっしょに 歩く人", x, 54, 8.6, C.sub, "left", w); return; } var lh = many ? 14.4 : 14.8;
      r.items.forEach(function (it, j) { var y = 52 + j * lh; if (it.e) { K.rr(DS.g, x - 3, y + 0.4, 9, 11, 2); DS.g.fillStyle = C.red; DS.g.fill(); K.num("E", x - 2.4, y + 2, 1, "#fff"); } K.fitx(D.items[it.id] || "？", x + 8, y + 0.6, 10, it.id >= 0x71 && it.id <= 0x73 ? C.blue : C.ink, "left", w - 7, it.e); B.rule(x - 3, y + 12.6, w + 5); }); if (!r.items.length) K.fitx("なし", x, 54, 10.5, C.sub, "left", 40);
    });
    var medal = 0, many = groups(V).length > 1, y1 = many ? 171 : 183; everyone(V).forEach(function (r) { (r.items || []).forEach(function (it) { if (it.id === 0x69) medal++; }); });
    K.card(5, y1, 310, 19, { c: C.paper, c2: C.paper2, r: 4, line: C.gold, key: "gold" + C.key }); K.fitx("ゴールド", 12, y1 + 4, 10.5, C.ink, "left", 46); K.num(gold(V), 118, y1 + 4.4, 1.333, "#8a6000", { al: "right" }); K.fitx("小さなメダル", 130, y1 + 4, 10, C.sub, "left", 60); K.num(medal, 208, y1 + 4.4, 1.333, C.blue, { al: "right" }); K.fitx("E＝そうび", 308, y1 + 4, 9.5, C.red, "right", 50); K.fitx("カギ", 254, y1 + 4, 9.5, C.blue, "right", 26);
  }
  function drawSpells(V) {
    var g = DS.g, all = cards(V, everyone(V).filter(function (r) { return !r.guest && D.battle[r.id]; })); B.cover(); if (!all.length) { strip(V); B.page(30, 90, 260, 60, "none", 4); K.fitx("じゅもんを つかえる ひとが いない", 160, 113, 13, C.ink, "center", 240); return; }
    if (!all.some(function (m) { return m.k === who; })) who = all[0].k; B.strip(all, who); B.page(3, 45, 314, 166, "sp", 12); var me = all.filter(function (m) { return m.k === who; })[0], sp = spellsOf(me.r), per = 27, pages = Math.max(1, Math.ceil(sp.length / per)); spPage = spPage % pages;
    B.face(me, 18, 56, 1); me.name(30, 51, 1.333, C.ink); K.fitx(me.cls, 84, 51, 11, C.red, "left", 62, true); K.fitx("おぼえた じゅもん", 158, 51, 10.5, C.sub, "left", 90); K.num(sp.length, 270, 50.6, 1.333, C.red, { al: "right" }); if (pages > 1) B.plate("sppage", 276, 47, 36, 15, (spPage + 1) + "/" + pages + " ▶"); B.rule(9, 64.6, 302); if (!sp.length) K.fitx("じゅもんを おぼえていない", 160, 116, 13, C.sub, "center", 280);
    function mark(x, y, b, f) { g.fillStyle = b ? C.red : C.blue; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); if (b && f) { g.fillStyle = C.blue; g.beginPath(); g.arc(x, y, 2.6, -1.57, 1.57); g.fill(); } }
    sp.slice(spPage * per, spPage * per + per).forEach(function (s, i) { var x = 11 + (i % 3) * 102, y = 67 + (i / 3 | 0) * 14.2; mark(x + 3, y + 6.4, s.b, s.f); K.fitx(D.spells[s.id] || "？", x + 9, y + 0.6, 11, C.ink, "left", 88); B.rule(x, y + 13, 96); });
    [["たたかい", 1, 0], ["いどう中", 0, 1], ["どちらでも", 1, 1]].forEach(function (r, i) { var x = 62 + i * 76, y = 202; mark(x, y, r[1], r[2]); K.fitx(r[0], x + 6, y - 5.4, 9.5, C.sub, "left", 62); });
  }
  function drawBook(V) {
    var n = 0xC3, pages = Math.ceil(n / B.PER); page = Math.max(0, Math.min(pages - 1, page)); B.cover(); strip(V);
    B.bestiary({ hide: UT.spoil(), n: n, page: page, sel: sel, name: function (i) { return D.mons[i]; }, spr: function (i) { return "m" + i; }, seen: function (i) { return save.seen[i] || 0; }, kills: function (i) { return save.kills[i] || 0; }, rows: function (i) { var m = D.ms && D.ms[i] || {}; return [["HP", m.hp], ["こうげき", m.atk], ["しゅび", m.def], ["けいけん", m.exp], ["ゴールド", m.g]]; } });
  }
  // 1 回のダメージのめやす：（こうげき力−しゅび力÷2）の 0.4〜0.6 倍（verify_damage.py で実測．会心は別）
  function drawBattle(V) {
    var gs = [[], [], [], []], out = [], big = 0, able = party(V).filter(function (r) { return alive(r) && !r.guest; }).map(power); for (var s in battle.id) gs[battle.g[s]].push(+s);
    gs.forEach(function (l) {
      if (!l.length) return; var id = battle.id[l[0]], mn = D.ms && D.ms[id], av = 0; able.forEach(function (p) { if (p && mn) av += Math.max(0.5, (p.a - mn.def / 2) * 0.49); }); av = able.length ? av / able.length : 0;
      out.push({ n: D.mons[base(id)], spr: "m" + base(id), list: l.map(function (k) { var hp = battle.hp[k], h = hp > 0 && av > 0 ? Math.max(1, Math.ceil(hp / av)) : 0; big += h; return { hp: hp, max: Math.max(battle.max[k] || 0, hp), hits: h }; }) });
    });
    B.battle({ groups: out, members: walkers(V), kind: (loc || locate(V)) === "sub" ? "cave" : "field", time: sky(), big: big, note: battle.ex ? "けいけん " + battle.ex + " G " + battle.gold : "ふつうの こうげき" });
  }
  var CHAPTER = ["第一章 王宮の戦士たち", "第二章 おてんば姫の冒険", "第三章 武器屋トルネコ", "第四章 モンバーバラの姉妹", "第五章 導かれし者たち"];

  // ---- きろく：章のとびらと，導かれし者たち ----
  function drawRecord(V) {
    var g = DS.g, ext = DS.ext && playing(V), ch = ext ? chapterNo(V) : -1, i; B.cover(); B.page(4, 4, 312, 70, "chap", 21); g.strokeStyle = C.gold; g.lineWidth = 0.9; g.strokeRect(8.5, 8.5, 303, 61);
    B.serif(ext ? CHAPTER[ch] || "" : "冒険の記録", 160, 13, 17, C.red, "center", 290); var here = ext ? everyone(V).map(function (r) { return r.id; }) : [];
    for (i = 0; i < 8; i++) { var k = [6, 7, 1, 4, 5, 2, 3, 0][i], x = 30 + i * 37, on = here.indexOf(k) >= 0; g.fillStyle = on ? "rgba(255,216,90,.75)" : "rgba(90,60,30,.16)"; g.beginPath(); g.arc(x, 50, 14.6, 0, 7); g.fill(); g.strokeStyle = on ? C.gold : "rgba(90,60,30,.35)"; g.lineWidth = 1.2; g.stroke(); if (!on && UT.hides("who" + k)) B.serif("？", x, 40, 18, C.sub, "center", 20); else K.artc("p" + k, x, 50, 1.333, on || !ext ? null : { sil: "rgba(90,64,40,.62)" }); }      // いっしょにいる人は色つき
    B.page(4, 78, 154, 132, "rcL", 6); B.serif("あるいた ほすう", 13, 83, 12, C.red, "left", 130); [["せかいちず", save.stepsW], ["まち・どうくつ", save.stepsS], ["あわせて", save.stepsW + save.stepsS], ["よるに なった かず", save.nights], ["しるし", save.pins.length]].forEach(function (r, i) { var y = 102 + i * 20.6; K.fitx(r[0], 13, y, 11, C.ink, "left", 84); K.num(r[1], 150, y, 1.333, i === 2 ? C.red : C.ink, { al: "right" }); B.rule(13, y + 14.6, 137); });
    B.page(162, 78, 154, 132, "rcR", 14); B.serif("いま", 171, 83, 12, C.red, "left", 60); if (!loc) { K.fitx("‥‥", 171, 106, 12, C.sub, "left", 60); return; }
    skyBox(V, 171, 100, 136, 34); if (phase >= 0) B.serif(PHASE_N[phase], 308, 83, 12, C.ink, "right", 60); B.serif(loc === "world" ? "せかいちず" : ext ? placeName(V) : mapLabel(V.map, V.sub), 171, 139, 12.5, C.ink, "left", 136); B.rule(171, 155, 136);
    K.fitx("せかいちずの いち", 171, 160, 10, C.sub, "left", 80); K.num(V.wx + "," + V.wy, 308, 160, 1, C.ink, { al: "right" }); K.fitx("むき", 171, 176, 10, C.sub, "left", 40); B.serif(["きた", "ひがし", "みなみ", "にし"][V.dir & 3], 308, 174.6, 12, C.ink, "right", 60); if (ext) { var ud = untilDawn(V); K.fitx(ud[0].trim(), 171, 192, 10, C.sub, "left", 60); K.fitx(ud[1] + "歩", 308, 191, 12, C.red, "right", 60, true); }
  }

  // ---- しるし ----
  var PER = 5;
  function drawPins(V) {
    var g = DS.g, n = save.pins.length, pages = Math.max(1, Math.ceil(n / PER)); pinPage = Math.max(0, Math.min(pages - 1, pinPage)); B.cover(); strip(V); B.page(3, 45, 314, 118, "pins", 13); B.serif("しるし", 11, 48.6, 13, C.red, "left", 60); K.fitx("今いる場所の目印（方角と距離が分かる）", 308, 51, 9, C.sub, "right", 220);
    if (!n) K.wrap("まだありません．下の「しるしを つける」を押すと，世界地図の今の位置（町や洞窟の中なら，その入口の位置）を控えます．", 14, 78, 290, 11.5, C.ink, 17);
    for (var i = 0; i < PER; i++) {
      var k = pinPage * PER + i; if (k >= n) break; var p = save.pins[k], y = 66 + i * 19, on = k === pinSel; if (on) { K.rr(g, 7, y, 306, 18, 3); g.fillStyle = "rgba(255,210,80,.85)"; g.fill(); } flag(16, y + 15, 1, on); K.num(k + 1, 40, y + 5, 1, on ? C.red : C.sub, { al: "right" });
      DS.sys(stamp(p.t), 46, y + 4, 9.5, on ? C.ink : C.sub); B.serif(p.m >= 0 ? MAPN[p.m] || "マップ" + p.m : "せかいちず", 108, y + 3, 11, C.ink, "left", 88); if (loc) K.fitx(bearing(V.wx, V.wy, p.x, p.y), 308, y + 3.6, 11, on ? C.red : C.ink, "right", 106, on); DS.hit("pin:" + k, 7, y, 306, 19);
    }
    K.btn("pinadd", 4, 167, 142, 43, "しるしを つける", !!loc && n < 30, { on: "#ffe08a", on2: "#e09a20", line: "#7a3a08", c: "#9c9080", c2: "#7c7060", z: 15 }); B.plate("pinshow", 150, 167, 82, 20, "ちずで みる"); B.plate("pindel", 150, 190, 82, 20, "けす"); B.plate("pinpage", 236, 167, 80, 43, (pinPage + 1) + " / " + pages + " ▶", false, 14);
  }

  // ---- せつめい ----
  function drawHelp(V) {
    B.cover(); strip(V); B.page(3, 45, 314, 166, "help", 9); B.serif("この画面で出せるもの", 11, 49, 12, C.red, "left", 200);
    var y = 66 + K.wrap("世界地図と現在地，昼夜（世界地図にいるとき），町や洞窟の中で歩いた所の見取り図，歩数，自分で付ける「しるし」．", 11, 66, 298, 9.6, C.ink, 13) + 4; B.serif("出せないもの", 11, y, 12, C.red, "left", 200);
    K.wrap("つよさ（レベル・HP・MP・装備・持ち物・呪文），ゴールド，章，戦闘中の敵の名前や HP．\nこのゲームはこれらを電池バックアップ用のメモリに置いていて，2画面目から読める範囲（本体のメモリ 2KB）には入っていません．読めない値を推測で表示することはしていません．\n町や洞窟の絵も読めないため，中の地図は「歩いた所」だけを並べた見取り図です．", 11, y + 16, 298, 9.4, C.ink, 12.6);
  }

  // ---- 宴（utage.js）に渡す，いまの様子 ----
  var ROWS = ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ", "らりるれろわをんっゃゅょ\u0000\u0000。ア", "イエオカキクコサシスソタテトナニ", "ヌネノハヒフホマミムメモラルレロ",
              "ンャッドーじだどぶ\u0000\u0000．？！「＊", "：‥\u0000\u0000MP\u0000ABCDEFGH▼", "▶→"];
  function letter(b) { b--; var c = b < 0 ? "" : (ROWS[b >> 4] || "").charAt(b & 15); return c === "\u0000" ? "" : c; }      // 画面の字の番号は，フォントの並び＋1
  function message(V) { if (!V.bm) return undefined; var o = [], r, i, s; for (r = 0; r < 11; r++) { for (s = "", i = 0; i < 32; i++) s += letter(V.bm[r * 32 + i]); if (s) o.push(s); } return UT.base(o.join("\n").replace(/ /g, "")); }      // 戦いの文（画面の並び $2220〜 の 11 行．濁点は別の行なので落とす）
  function nameOf(V, r) { if (r.name) return r.name; var s = "", i; for (i = 0; i < 4; i++) { var b = misc(V, 0x615D + i); s += b === 0x6B ? "\u3099" : b === 0x6A ? "\u309a" : letter(b); } return s.normalize("NFC").trim() || "ゆうしゃ"; }
  function scan(V) {
    if (!DS.ext || !playing(V) || !loc && !battle) return { ok: false }; var a = party(V), its = {}, eq = "", full = false, w = loc === "world" || !loc, k = kindAt(V.map), nm = MAPN[V.map] || k || "ふしぎな場所";
    a.concat(wagon(V)).forEach(function (r) { UT.seen("who" + r.id); if (r.guest) return; if (r.items.length >= 8) full = true; r.items.forEach(function (it) { its[it.id] = (its[it.id] || 0) + 1; if (it.e) eq += r.id + ":" + it.id + ","; }); });
    return { ok: true, gold: gold(V), x: w ? V.wx : V.px, y: w ? V.wy : V.py, wrap: 256, items: its, eq: eq, full: full, msg: battle ? message(V) : V.bm && "", night: V.time >= 132 && V.time < 192, chap: misc(V, 0x615A), chapName: CHAPTER[misc(V, 0x615A)],
      bt: battle ? Object.keys(battle.id).map(function (s) { return { k: +s, id: base(battle.id[s]), hp: battle.hp[s] }; }) : null,
      g: a.map(function (r) { return [r, 0]; }).concat(wagon(V).map(function (r) { return [r, 1]; })).map(function (q) { var r = q[0], n = nameOf(V, r); return { id: r.guest ? "g" + n : r.id, nm: n, lv: r.guest ? 1 : r.lv, ex: r.ex || 0, hp: r.hp, mhp: r.mhp || r.hp, mp: r.mp, mmp: r.mmp || r.mp, on: alive(r), ps: alive(r) && !!(r.st & 0x20), cls: 0, w: q[1], sp: r.guest ? [] : spellsOf(r).map(function (s) { return D.spells[s.id]; }) }; }),
      pl: w ? { key: V.wld ? "w" + V.wld : "w", name: V.wld ? "別の世界" : "せかいちず", v: "w", kind: "world" } : { key: mapKey(V), name: nm, v: "m" + V.map, kind: { "しろ": "castle", "まち": "town", "とう": "tower", "ほこら": "hokora" }[k] || (MAPN[V.map] ? "town" : "cave") } };
  }
  var BOSS = { 174: 1, 175: 1, 176: 1, 177: 1, 178: 1, 179: 1, 180: 1, 181: 1, 182: 1, 183: 1, 184: 1, 185: 1, 186: 1, 187: 1, 188: 1, 190: 1, 191: 1, 193: 1, 194: 1 }, SLIME = { 0: 1, 4: 1, 5: 1, 10: 1, 20: 1, 48: 1, 92: 1, 94: 1, 117: 1, 151: 1, 168: 1, 171: 1 };
  function foeOf(i) { i = base(i); return { n: B.kn((D.mons || [])[i] || "？"), spr: "m" + i }; }
  function short(l) { return l.map(function (q) { return [q[0], foeOf(q[0]).n, q[1]]; }); }
  UT.start({ key: "dq4_utage", read: scan, boss: BOSS, slime: SLIME, heal: 83, item: function (n) { return B.kn((D.items || [])[n]) || "？"; }, gear: function (n) { return n < 81; }, keyItem: function (n) { return n >= 102 && n <= 126 && n !== 105 && n !== 116 && n !== 121; }, foe: foeOf, parts: { cover: B.cover, page: B.page, serif: B.serif, rule: B.rule, C: C, kn: B.kn, plate: B.plate },
    cells: UTD.cells({ boss: BOSS, heal: true, party: true, night: true, poison: true, sleep: true, call: true, metal: [92, 117, 168], foes: short([[6, 0], [7, 0], [9, 0], [10, 0], [3, 0], [13, 1], [20, 1], [32, 1], [36, 1], [80, 2], [116, 2], [103, 2]]) }), odai: UTD.odai({ slime: SLIME }) });

  DS.dbg = function () { return { loc: loc, battle: battle, save: save, phase: phase, party: DS.ext && DS.V.chars ? everyone(DS.V) : null, live: Live.get() ? [Live.get().w, Live.get().h] : null }; };
  DS.start({
    assets: { font: "assets/font.png", tiles: "assets/tiles.png", atlas: "assets/atlas.png", atlasL: "assets/atlas_l.png", other1: "assets/atlas_o1.png", other3: "assets/atlas_o3.png", art: "assets/art.png" },
    font: { rows: ROWS,
            daku: "above", dakuIdx: 0x6A, handakuIdx: 0x69,
            alias: { "リ": "り", "ヘ": "へ", "ウ": "う", "?": "？", "!": "！", ":": "：", "　": " ", "…": "‥", ".": "．" } },
    init: function (V) {
      var d = { map: 0, sub: 0, wx: 0, wy: 0, px: 0, py: 0, cx: 0, cy: 0, dir: 2, pal0: 0, pal1: 0, pal4: 0, pal5: 0, pal6: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("demo")) {       // 画面確認用の仮の記録（?demo=1）
        save = { stepsW: 312, stepsS: 148, nights: 2, seen: { 0: 5, 1: 3, 3: 2, 5: 1, 7: 1 }, kills: { 0: 9, 1: 4, 3: 1 }, maxhp: { 0: 7 },
                 pins: [{ x: 164, y: 46, m: 2, s: 0, t: 1798300800000 }, { x: 150, y: 60, m: -1, s: 0, t: 1798304400000 }, { x: 100, y: 100, m: -1, s: 0, t: 1798308000000 }] };
        persist = function () {};
        var st = (strails["2_0"] = { set: {}, list: [] });
        for (var yy = 10; yy <= 29; yy++) st.list.push((yy << 8) | 19); for (var xx = 14; xx <= 18; xx++) st.list.push((29 << 8) | xx); for (yy = 30; yy <= 41; yy++) st.list.push((yy << 8) | 14);
        saveTrails = function () {};
      }
    },
    update: update,
    draw: function (g, V) {
      var pages = DS.ext ? [drawMap, drawStatus, drawItems, drawSpells, drawBook, drawRecord, drawPins, UT.draw] : [drawMap, drawRecord, drawPins, drawHelp], bt = DS.ext && battle && !peek;
      if (tab >= pages.length) tab = 0;
      skin(V);
      if (DS.ext && !playing(V) && tab < 5) notYet(V, "ぼうけんが始まると，ここに表示します．");
      else if (bt) drawBattle(V); else pages[tab](V);
      B.tabs(DS.ext ? TABSX : TABS, bt ? -1 : tab); if (DS.ext) UT.over(bt); B.toast();
    },
    tap: function (id) {
      var V = DS.V, n = save.pins.length; if (UT.tap(id)) return;
      if (id && id.indexOf("tab:") === 0) { var nt = +id.slice(4); if (battle && peek && nt === tab) peek = false; else { tab = nt; if (battle) peek = true; } return; }      // 戦闘中にタブを押すとその画面，もう一度押すと戦闘画面へ
      if (battle && !peek) return;
      if (id === "zoom") zoom = (zoom + 2) % 3;
      else if (id === "inzoom") inZoom = 1 - inZoom;
      else if (id === "pgnext" || id === "pgprev") { var pn = Math.ceil(0xC3 / B.PER); page = (page + (id === "pgnext" ? 1 : pn - 1)) % pn; } else if (id === "sppage") spPage++;
      else if (id && id.indexOf("grp:") === 0) grp = +id.slice(4);
      else if (id && id.indexOf("who:") === 0) who = +id.slice(4);
      else if (id && id.indexOf("mon:") === 0) sel = +id.slice(4);
      else if (id === "world") { showWorld = true; zoom = 2; }
      else if (id === "here") { showWorld = false; }
      else if (id === "pinadd") {
        if (!loc) return;
        if (n >= 30) { say("しるしは 30こ まで"); return; }
        if (V.wld) { say("別の世界では しるしを 付けられません"); return; }
        save.pins.push({ x: V.wx, y: V.wy, m: loc === "world" ? -1 : V.map, s: loc === "world" ? 0 : V.sub, t: Date.now() });
        pinSel = n; pinPage = Math.floor(n / PER); persist(); say("しるしを つけました");
      }
      else if (id === "pindel") { if (n) { save.pins.splice(pinSel, 1); pinSel = Math.max(0, Math.min(save.pins.length - 1, pinSel)); persist(); } }
      else if (id === "pinshow") { if (n) { tab = 0; showWorld = true; zoom = 2; } }
      else if (id === "pinpage") pinPage = (pinPage + 1) % Math.max(1, Math.ceil(n / PER));
      else if (id && id.indexOf("pin:") === 0) pinSel = +id.slice(4);
    },
    closed: function () { persist(); saveTrails(); UT.flush(); }
  });
})();
