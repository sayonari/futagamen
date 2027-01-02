/* MOTHER（ファミコン） 2画面目：ロードマップ・道路標識・絵はがき・五線紙（絵の部品は deco.js と book.js）
 *  ちず     … 世界全体（256×256 区画＝建物の中や洞窟も同じ 1 枚の上にある）の本物の絵と現在地．タッチで 4 段階に拡大縮小．
 *             町の名前（行った・まだの区別は出さない）
 *  なかま   … つよさ画面（B ボタン）を開いた人の LV・HP・PP・EX・つよさ・そうび・グッズ・PSI．戦闘中は HP・PP が生の値に変わる
 *  ばしょ   … 町や山の一覧と，いまの場所からの方角・遠さ
 *  ずかん   … 出会った敵（出会った数，倒した数，HP・オフェンス・ディフェンス・もらえる EX とお金）
 *  メロディ … 8 つのメロディーの入手状況（つよさ画面を開いたときに更新）と，さがす手がかり
 *  （戦闘中）… 敵の名前と HP，味方の HP・PP・状態．自動で切り替わる
 *
 * 自前アプリ（DS.ext）では電池バックアップ側（$7400〜）の正本を直接読み，なかま・お金・メロディーをいつも今の値で出す（live()）．
 * 従来の環境で読めるのは CPU RAM $0000〜$07FF だけ．仲間のデータ・お金・メロディーの正本（$7400〜）は読めない．
 * ただしゲームは「つよさ画面を開いた人のデータ 64 バイト」を $0600〜 に写し，戦闘中は全員ぶんの枠を $0600〜 に作るので，それを読む．
 */
(function () {
  "use strict";
  var D = window.MOTHER_DATA || { enemies: [], items: [], psi: [], dest: [], ch: [], z2: [], area: "" };
  var W = 320, K = window.DK, B = window.BK, C = B.C;
  var TABS = ["ちず", "なかま", "ばしょ", "ずかん", "メロディ"], tab = +(DS.q.get("tab") || 0);
  var zoom = +(DS.q.get("zoom") || 3);
  var selChar = DS.q.get("who") !== null ? +DS.q.get("who") : -1, sub = +(DS.q.get("sub") || 0), zpage = +(DS.q.get("page") || 0);
  var battleView = false, wasBattle = false, offN = 0, confirmReset = 0, dirty = false, msg = "", msgT = 0, curFoes = {};
  function blank() { return { v: 1, chars: {}, mel: null, melT: 0, zukan: {}, last: null, out: null }; }
  var store = DS.load("mother_ds", null) || blank();
  delete store.seen; delete store.places;      // 前の版の「行った所」の記録は捨てる
  var AREA = new Uint8Array(4096);
  (function () { for (var i = 0; i < 4096; i++) AREA[i] = parseInt(D.area.substr(i * 2, 2), 16) || 0; })();

  // 役わりの呼び名（名前入力画面の聞き方にならった）．つよさ画面を開けば，付けた名前に置き換わる
  var ROLE = ["ぼく", "おんなのこ", "ともだち", "もうひとりのともだち", "ピッピ", "イヴ", "フライングマン"];
  // 外（地上）にあたる区域：1＝地上，2＝雪の町，$12＝山，$16＝マジカント
  var OUTDOOR = { 1: 1, 2: 1, 18: 1, 22: 1 };
  // 8つの町（マイホーム〜バレンタイン）の場所は，テレポーテーションの行き先の表と，実際に飛んで着いた所で確かめた（teleport_test.py）．
  // 場所の表（自分で書いた）：[名前, 区画の左, 上, 右, 下, 区域]．名前はゲームの立て札・行き先の表の呼び方
  var PLACES = [
    ["マザーズデイ", 38, 96, 57, 117, 1], ["シュークリームどうぶつえん", 22, 51, 57, 65, 1], ["マイホーム", 38, 76, 52, 83, 1],
    ["はかば", 34, 128, 66, 143, 1], ["サンクスギビング", 76, 100, 99, 127, 1], ["アドベントさばく", 104, 58, 172, 84, 1],
    ["ハロウィーン", 158, 196, 192, 226, 1], ["レインディア", 100, 206, 130, 246, 1], ["イースター", 166, 98, 190, 128, 1],
    ["しっちたい", 191, 90, 226, 134, 1], ["バレンタイン", 186, 52, 216, 80, 1], ["スノーマン", 200, 226, 256, 256, 2],
    ["ホーリーローリーマウンテン", 208, 144, 251, 228, 18], ["マジカント", 144, 144, 188, 177, 22], ["カナリアむら", 18, 74, 34, 86, 1]
  ];
  var MELODY = ["キューピーにんぎょう", "カナリア", "サル", "ピアノ", "サボテン", "ドラゴン", "イヴ", "さいごのメロディー"];
  var MELHINT = ["じぶんの いえの にんぎょう", "カナリアむらの おやこ", "どうぶつえんの うたうサル", "おばけやしきの ピアノ",
                 "さばくの うたうサボテン", "マジカントの ちかの ドラゴン", "やまの うえの ロボット イヴ", "やまの いただきの おはか"];

  function say(s) { msg = s; msgT = 40; }
  function persist() { DS.save("mother_ds", store); dirty = false; }
  function hx(o) { return (o < 16 ? "0" : "") + o.toString(16).toUpperCase(); }
  function M(V, o) { return V["m" + hx(o)] | 0; }
  function M2(V, o) { return M(V, o) | M(V, o + 1) << 8; }
  function name(codes) { var s = ""; for (var i = 0; i < codes.length; i++) { if (!codes[i]) break; s += D.ch[codes[i]] || "?"; } return s; }
  function cname(k) { var c = store.chars[k]; return (c && c.name) || ROLE[k] || "?"; }

  // ---- いまの状態を読む ----
  function pos(V) {            // 主人公の位置（世界の画素）．$18〜$1B は画面の左上なので，画面の中の立ち位置を足す
    return { x: (V.x >> 2) + 136, y: (V.y >> 2) + 112 };
  }
  function valid(V) { return V.area > 0 && V.x !== undefined; }
  function inBattle(V) {
    if (V.chr0 !== 0x78 || V.chr2 !== 0x7C) return false;
    var p = M2(V, 0x18);
    return p >= 0x7440 && p <= 0x75C0 && (p & 0x3F) === 0;
  }
  function slot(V, i) {        // 戦闘中の味方の枠 i（0〜3）
    var g = function (o) { return i < 2 ? M(V, i * 32 + o) : V["p" + i + "_" + hx(o)] | 0; };
    var p = g(0x18) | g(0x19) << 8;
    if (p < 0x7440 || p > 0x75C0 || (p & 0x3F)) return null;
    return { k: (p - 0x7440) >> 6, st: g(1), hp: g(3) | g(4) << 8, pp: g(5) | g(6) << 8 };
  }
  function enemy(V, i) {
    var g = function (o) { return V["e" + i + "_" + hx(o)] | 0; };
    var p = g(0x18) | g(0x19) << 8;
    if (p < 0x8000 || p >= 0x9000 || (p & 0x1F)) return null;
    var id = (p - 0x8000) >> 5, e = D.enemies[id];
    if (!e) return null;
    // ＋0 が 0 の枠は「いない」．はじめから使われていない枠にも前の敵の番号が入っていることがあるので，一度でも居た枠だけを敵とみなす（update の curFoes）
    var hp = g(3) | g(4) << 8, on = g(0) !== 0;
    return { id: id, name: e[0], max: e[1], hp: hp, df: e[3], on: on, dead: !!(g(1) & 0x80) || (!on && hp === 0), gone: !on && hp > 0 && !(g(1) & 0x80) };
  }
  // 自前アプリ：電池側 $7400〜$761F の写し（V.sv）．読めない・まだゲームが始まっていないときは null
  function live(V) {
    var s = V.sv;
    if (!DS.ext || !s || s.length < 0x220 || !valid(V)) return null;
    if (s[0x58] !== 0x78 || s[0x59] !== 0x74 || s[8] < 1 || s[8] > 7) return null;      // 主人公の名前の番地が入っているか，先頭の仲間がいるか
    return s;
  }
  function parse(g, k) {       // その人のデータ 64 バイト（g(位置)）を読む．おかしければ null
    var w = function (o) { return g(o) | g(o + 1) << 8; }, lv = g(0x10), i;
    if (lv < 1 || lv > 99 || w(3) < 1 || w(3) > 999) return null;
    var c = { k: k, st: g(1), lv: lv, mhp: w(3), hp: w(0x14), mpp: w(5), pp: w(0x16), ex: g(0x11) | g(0x12) << 8 | g(0x13) << 16,
              s: [w(7), w(9), g(0x0B), g(0x0C), g(0x0D), g(0x0E), g(0x0F)], it: [], eq: [], psi: [], name: "" }, nm = [];
    for (i = 0; i < 8; i++) { c.it.push(g(0x20 + i)); c.psi.push(g(0x30 + i)); nm.push(g(0x38 + i)); }
    for (i = 0; i < 4; i++) c.eq.push(g(0x28 + i));
    c.name = name(nm);
    return c;
  }
  // 自前アプリ：仲間・お金・メロディーを今の値にする
  function readLive(V, b) {
    var s = live(V), i;
    if (!s) return false;
    var party = [];
    for (i = 0; i < 4; i++) if (s[8 + i] >= 1 && s[8 + i] <= 7) party.push(s[8 + i] - 1);
    var money = s[0x10] | s[0x11] << 8, bank = s[0x12] | s[0x13] << 8 | s[0x14] << 16;
    if (money !== store.money || bank !== store.bank || String(party) !== String(store.party)) { store.money = money; store.bank = bank; store.party = party; dirty = true; }
    party.forEach(function (k) {
      var c = parse(function (o) { return s[0x40 + k * 0x40 + o]; }, k);
      if (!c) return;
      var old = store.chars[k];
      if (b && old && old.bt) { c.hp = old.hp; c.pp = old.pp; c.st = old.st; c.bt = old.bt; }       // 戦闘中の HP・PP・状態は戦闘の枠が正しい
      c.t = 1; if (JSON.stringify(old) !== JSON.stringify(c)) { store.chars[k] = c; dirty = true; }
    });
    if (selChar < 0) selChar = party[0];
    var mel = []; for (i = 0; i < 8; i++) mel.push(V.melb >> i & 1);
    if (String(mel) !== String(store.mel)) { store.mel = mel; store.melT = Date.now(); dirty = true; }
    return true;
  }
  function stateCopy(V) {      // つよさ画面を開いたあとに残っている「その人のデータの写し」
    var p = M2(V, 0x18);
    if (p < 0x7478 || p > 0x75F8 || (p & 0x3F) !== 0x38) return null;
    var lv = M(V, 0x10), mh = M2(V, 3), hp = M2(V, 0x14), mp = M2(V, 5), pp = M2(V, 0x16);
    if (lv < 1 || lv > 99 || mh < 1 || mh > 999 || hp > mh || pp > mp) return null;
    var c = { k: (p - 0x7478) >> 6, st: M(V, 1), lv: lv, mhp: mh, hp: hp, mpp: mp, pp: pp, ex: M(V, 0x11) | M(V, 0x12) << 8 | M(V, 0x13) << 16,
              s: [M2(V, 7), M2(V, 9), M(V, 0x0B), M(V, 0x0C), M(V, 0x0D), M(V, 0x0E), M(V, 0x0F)], it: [], eq: [], psi: [], name: "" };
    var nm = [], i;
    for (i = 0; i < 8; i++) { c.it.push(M(V, 0x20 + i)); c.psi.push(M(V, 0x30 + i)); nm.push(M(V, 0x38 + i)); }
    for (i = 0; i < 4; i++) c.eq.push(M(V, 0x28 + i));
    for (i = 0; i < nm.length && nm[i]; i++) if (nm[i] < 0x40) return null;
    c.name = name(nm);
    return c;
  }
  function statusText(st) {
    if (st & 0x80) return ["きぜつ", "r"];
    if (st & 0x60) return ["うごけない", "r"];
    if (st & 0x10) return ["ねむり", "p"];
    if (st & 0x0C) return ["こんらん", "p"];
    if (st & 0x03) return ["ぐあいがわるい", "p"];
    return ["", "w"];
  }

  // ---- 記録 ----
  function countFoe(id) { var z = store.zukan[id] || (store.zukan[id] = [0, 0]); z[0]++; dirty = true; }
  function update(V, first) {
    if (!valid(V)) return;
    var b = inBattle(V), P = pos(V), cx = P.x >> 6, cy = P.y >> 6, i, e;
    if (!b && cx >= 0 && cx < 256 && cy >= 32 && cy < 256) {
      var si = (cy >> 2) * 64 + (cx >> 2);
      if (AREA[si] === V.area) {                    // 区域の番号が地図と合うときだけ記録する（場面の切り替え中の値を拾わないため）
        store.last = { x: P.x >> 4, y: P.y >> 4 };
        if (OUTDOOR[V.area]) store.out = { x: P.x, y: P.y };
      }
    }
    var lv = readLive(V, b);
    if (b) {
      offN = 0;
      if (!wasBattle) { wasBattle = true; battleView = true; curFoes = {}; }
      for (i = 0; i < 4; i++) {
        e = enemy(V, i);
        if (e && e.on && !curFoes[i] && !e.dead) { countFoe(e.id); curFoes[i] = { id: e.id, dead: false }; }        // 出会った（途中で呼ばれた仲間も数える）
        if (e && curFoes[i] && curFoes[i].id === e.id && e.dead && !curFoes[i].dead) { curFoes[i].dead = true; store.zukan[e.id][1]++; dirty = true; }
      }
      for (i = 0; i < 4; i++) {                     // 味方の HP・PP は戦闘中の値で上書きする
        var s = slot(V, i); if (!s) continue;
        var c = store.chars[s.k] || (store.chars[s.k] = { k: s.k });
        if (c.hp !== s.hp || c.pp !== s.pp || c.st !== s.st) { c.hp = s.hp; c.pp = s.pp; c.st = s.st; c.bt = Date.now(); dirty = true; }
      }
    } else {
      if (wasBattle && ++offN >= 3) { wasBattle = false; battleView = false; B.battleEnd(); }
      if (!wasBattle && !lv) {
        var sc = stateCopy(V);
        if (sc) {
          var old = store.chars[sc.k], key = function (o) { return JSON.stringify([o.lv, o.mhp, o.hp, o.mpp, o.pp, o.ex, o.it, o.psi, o.eq, o.name, o.s, o.st]); };
          if (!(old && old.t && key(old) === key(sc))) { sc.t = Date.now(); store.chars[sc.k] = sc; dirty = true; if (selChar < 0) selChar = sc.k; }
          var mel = [], ok = true;
          for (i = 0; i < 8; i++) { var mv = V["mel" + i]; if (mv !== 0x70 && mv !== 0x77) ok = false; mel.push(mv === 0x77 ? 1 : 0); }
          if (ok && JSON.stringify(mel) !== JSON.stringify(store.mel)) { store.mel = mel; store.melT = Date.now(); dirty = true; }
        }
      }
    }
    if (first && dirty) persist();
  }

  // ---- 見た目：80年代のアメリカの旅．ギンガムの卓布の上に，ロードマップ・絵はがき・道路標識・五線紙を広げる ----
  B.skin({ face: "'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif", key: "usa", cover: "#2c8f94", cover2: "#1c6a72", grain: "#1c6a72", glow: "rgba(255,255,255,.2)", gold: "#ffd23c", ink: "#2c2a3c", sub: "#766c62", red: "#d8392a", blue: "#1b74b4", green: "#23824a", line: "rgba(70,60,60,.24)", paper: "#fffaf0", paper2: "#f6ecd6", stain: "#d8b878", btn: "#e2482e", btn2: "#b42c1c", btnInk: "#fffaf0", btnLine: "#7c1c10",
    tabOn: "#fffaf0", tabOn2: "#f6ecd6", tabOff: "#f0b428", tabOff2: "#d89414", tabInk: "#d8392a", tabInk2: "#4a2c08", bar: "#1c5a62", well: "#d6ecd8", label: "#24304c", halo: "rgba(255,252,240,.96)", mp: "PP" });
  function cloth() { K.bg("cloth", { key: "usa", c: "#f4fbf8", c2: "#38b0ac", z: 10, a: 0.34 }); }
  function T(s, x, y, z, c, al, mx, bold) { K.fitx(s, x, y, z, c || C.ink, al, mx || 300, bold); }
  function tape(x, y, w, rot, c) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(rot || 0); g.fillStyle = c || "rgba(255,226,130,.82)"; g.fillRect(-w / 2, -4, w, 8); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(-w / 2, -4, w, 1.4); g.restore(); }
  // 道路標識（緑の板に白い字）
  function road(x, y, w, h, c) { K.card(x, y, w, h, { c: c || "#1f8a54", c2: c ? c : "#17704a", r: 4, key: "road" + (c || "") }); var g = DS.g; g.strokeStyle = "#fff"; g.lineWidth = 1; K.rr(g, x + 1.8, y + 1.8, w - 3.6, h - 3.6, 3); g.stroke(); }
  function arrow(x, y, r, dx, dy, c) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(Math.atan2(dy, dx)); g.fillStyle = c || "#fff"; g.beginPath(); g.moveTo(r, 0); g.lineTo(r * 0.1, -r * 0.78); g.lineTo(r * 0.1, -r * 0.3); g.lineTo(-r, -r * 0.3); g.lineTo(-r, r * 0.3); g.lineTo(r * 0.1, r * 0.3); g.lineTo(r * 0.1, r * 0.78); g.closePath(); g.fill(); g.restore(); }
  function face(k, x, y, s, dim) { if (!K.artc("h" + k, x, y, s, dim ? { sil: "#a8a098" } : null)) { K.rr(DS.g, x - 7 * s, y - 7 * s, 14 * s, 14 * s, 7 * s); DS.g.fillStyle = dim ? "#a8a098" : ["#e2482e", "#e878a8", "#5c9cd8", "#4c8c4c", "#e878a8", "#9c9cb4", "#c8402c"][k] || "#888"; DS.g.fill(); B.serif(Array.from(cname(k))[0], x, y - 5 * s, 9 * s, "#fff", "center", 14 * s); } }
  function crew(V) { return (live(V) ? store.party || [] : known()).filter(function (k) { return store.chars[k]; }).slice(0, 4); }
  // 部品（book.js）へ渡す仲間の形
  function member(k, hp, pp, stv) { var c = store.chars[k] || {}, st = statusText((stv === undefined ? c.st : stv) | 0), h = hp === undefined ? c.hp : hp, m = pp === undefined ? c.pp : pp; return { k: k, spr: "h" + k, lv: c.lv || "", hp: h || 0, mhp: c.mhp || h || 1, mp: m || 0, mmp: c.mpp || m || 0, alive: !((stv === undefined ? c.st : stv) & 0x80), bad: st[0], name: function (x, y, z, col) { B.serif(cname(k), x, y - 0.6, 9.4 * z, col, "left", 46 * z); } }; }
  // 上の帯：いっしょにいる人の HP・PP と，お金．いつも見える
  function top(V) {
    var g = DS.g, ks = crew(V), n = Math.max(ks.length, 1), money = live(V) && store.money !== undefined, w = Math.min(100, (money ? 238 : 316) / n), x = 2; g.fillStyle = K.grad(g, 0, 0, 0, 41, ["#30a0a4", "#1c747c"]); g.fillRect(0, 0, W, 41); g.fillStyle = "#ffd23c"; g.fillRect(0, 40, W, 1.2);
    ks.forEach(function (k) {
      var m = member(k), q = w - 2, low = m.hp * 4 <= m.mhp; K.card(x, 2, q, 36, { c: m.alive ? "#fffaf0" : "#c8c0b8", c2: m.alive ? "#f6ecd6" : "#aca49c", r: 4, key: "chip" }); if (low && DS.tick & 8) { g.strokeStyle = "#e2482e"; g.lineWidth = 2; K.rr(g, x + 1, 3, q - 2, 34, 4); g.stroke(); } DS.hit("chip:" + k, x, 2, q, 36);
      face(k, x + 10, 12, 1, !m.alive); B.serif(cname(k), x + 20, 5, 9.4, C.ink, "left", q - (m.bad ? 22 : 42)); if (m.bad) T(m.bad, x + q - 3, 14, 8, C.red, "right", 40, true); else T("LV" + m.lv, x + q - 3, 6, 7.6, C.sub, "right", 22);
      T(String(m.hp), x + 23, 16.6, 9.4, B.hpInk(m.hp, m.mhp), "right", 21, true); B.hpGauge(x + 26, 18.6, q - 29, 6.4, m.hp, m.mhp); T(String(m.mp), x + 23, 26.4, 9.4, C.blue, "right", 21, true); B.mpGauge(x + 26, 28.4, q - 29, 6.4, m.mp, m.mmp); x += w;
    });
    if (!ks.length) { T("つよさ画面（B ボタン）を ひらくと，なかまが ここに でます", 160, 14, 10, "#fff", "center", 300, true); return; }
    if (money) { K.card(244, 2, 73, 36, { c: "#e4f4dc", c2: "#c4e4bc", line: "#5c9c5c", r: 4, key: "cash" }); T("てもち", 249, 5.6, 8, "#3c6c3c", "left", 26); T("$" + store.money, 313, 4, 11, "#1c5c2c", "right", 40, true); T("よきん", 249, 22.6, 8, "#3c6c3c", "left", 26); T("$" + store.bank, 313, 21, 11, "#1c5c2c", "right", 40, true); }
  }
  function ago(t) {
    if (!t) return "";
    var s = Math.max(0, (Date.now() - t) / 1000 | 0);
    return s < 60 ? "いま" : s < 3600 ? (s / 60 | 0) + "ふんまえ" : s < 86400 ? (s / 3600 | 0) + "じかんまえ" : (s / 86400 | 0) + "にちまえ";
  }
  function placeAt(V) {
    if (!valid(V)) return "";
    var P = pos(V), cx = P.x >> 6, cy = P.y >> 6;
    if (OUTDOOR[V.area]) {
      for (var i = 0; i < PLACES.length; i++) { var p = PLACES[i]; if (p[5] === V.area && cx >= p[1] && cx < p[3] && cy >= p[2] && cy < p[4]) return p[0]; }
      return "そと";
    }
    return V.area === 0x1E ? "マイホーム" : "たてもの・どうくつの なか";
  }
  // ---- 地図 ----
  var imgs = {}, order = [];
  function tile(src) {
    var im = imgs[src];
    if (!im) {
      im = imgs[src] = new Image(); im.src = src; order.push(src);
      if (order.length > 14) { var o = order.shift(); delete imgs[o]; }
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  // 段階：0 と 1 はゲームの絵（1/2・1/4），2 は 1/16 くらいの広い絵，3 は折りたたみのロードマップ
  var ZS = [0.5, 0.25, 0.0625, 0.8333 / 64], NEXT = ["せかいちず", "もっと ちかく", "もっと ちかく", "ちかくを 見る"];
  // 町は赤い丸，自然の中は緑の三角，マジカントは星．名前の置き場所は，込み合う所だけ決めておく
  var KINDP = { "シュークリームどうぶつえん": 1, "はかば": 1, "アドベントさばく": 1, "しっちたい": 1, "ホーリーローリーマウンテン": 1, "マジカント": 2, "マイホーム": 3 }, SHORT = { "シュークリームどうぶつえん": "どうぶつえん", "ホーリーローリーマウンテン": "ホーリーローリー" };
  function pin(x, y, name, s) {
    var g = DS.g, k = KINDP[name]; g.lineJoin = "round"; g.lineWidth = 1.4 * s; g.strokeStyle = "#fff"; g.fillStyle = k === 1 ? "#2c8c4c" : k === 2 ? "#e05ca0" : "#d8392a"; g.beginPath();
    if (k === 1) { g.moveTo(x, y - 5 * s); g.lineTo(x + 5 * s, y + 4 * s); g.lineTo(x - 5 * s, y + 4 * s); g.closePath(); } else if (k === 3) { g.moveTo(x, y - 5.6 * s); g.lineTo(x + 5.4 * s, y - 0.4 * s); g.lineTo(x + 3.8 * s, y - 0.4 * s); g.lineTo(x + 3.8 * s, y + 4.4 * s); g.lineTo(x - 3.8 * s, y + 4.4 * s); g.lineTo(x - 3.8 * s, y - 0.4 * s); g.lineTo(x - 5.4 * s, y - 0.4 * s); g.closePath(); } else g.arc(x, y, 4 * s, 0, 7);
    g.stroke(); g.fill(); if (k === 2) K.star(x, y, 3.6 * s, "#fff"); else if (!k) { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 1.5 * s, 0, 7); g.fill(); }
  }
  function mid(p) { return [(p[1] + p[3]) / 2, (p[2] + p[4]) / 2]; }
  function me(x, y, s) { B.hero(x, y, s, "h" + (store.party && store.party.length ? store.party[0] : 0)); }
  function where(V) { return valid(V) ? pos(V) : store.last ? { x: store.last.x << 4, y: store.last.y << 4 } : { x: 47 * 64, y: 106 * 64 }; }
  function toBattle(V, x, y, w) { if ((inBattle(V) || wasBattle) && !battleView) { K.btn("battle", x, y, w, 15, "せんとうへ", true, { on: "#ffe070", on2: "#f0a820", z: 10 }); return true; } }
  // 近い町から順に，向きの矢印と遠さ
  function near(V, n) { if (!valid(V) || !OUTDOOR[V.area]) return []; var P = pos(V), a = []; PLACES.forEach(function (p) { if (p[5] !== V.area || placeAt(V) === p[0]) return; var m = mid(p), dx = Math.round(m[0] - P.x / 64), dy = Math.round(m[1] - P.y / 64); a.push([p[0], dx, dy, Math.sqrt(dx * dx + dy * dy)]); }); a.sort(function (x, y) { return x[3] - y[3]; }); return a.slice(0, n); }
  function drawAtlas(V) {
    var g = DS.g, ok = valid(V), P = where(V), u = 200 / 240, X = 6, Y = 8, W2 = 200, H2 = 180, i; cloth(); K.card(2, 3, 208, 207, { c: "#fffdf4", c2: "#f8f0dc", r: 2, key: "map" });
    if (DS.img.atlas && DS.img.atlas.width) g.drawImage(DS.img.atlas, X, Y, W2, H2);
    B.layer("roadmap", X, Y, W2, H2, function (g) {
      for (i = 1; i < 6; i++) { g.strokeStyle = "rgba(70,100,140,.16)"; g.lineWidth = 0.5; g.beginPath(); g.moveTo(i * W2 / 6, 0); g.lineTo(i * W2 / 6, H2); g.stroke(); if (i < 5) { g.beginPath(); g.moveTo(0, i * H2 / 5); g.lineTo(W2, i * H2 / 5); g.stroke(); } }
      [W2 / 3, W2 * 2 / 3].forEach(function (x) { g.fillStyle = K.grad(g, x - 4, 0, x + 4, 0, ["rgba(60,40,20,0)", "rgba(60,40,20,.16)", "rgba(255,255,255,.4)", "rgba(255,255,255,0)"]); g.fillRect(x - 4, 0, 8, H2); }); g.fillStyle = K.grad(g, 0, H2 / 2 - 4, 0, H2 / 2 + 4, ["rgba(60,40,20,0)", "rgba(60,40,20,.14)", "rgba(255,255,255,.4)", "rgba(255,255,255,0)"]); g.fillRect(0, H2 / 2 - 4, W2, 8);
      var L = []; PLACES.forEach(function (p) { var m = mid(p), x = (m[0] - 16) * u, y = (m[1] - 40) * u; pin(x, y, p[0], 0.95); L.push({ x: x, y: y, s: DS.lang === "ja" ? SHORT[p[0]] || p[0] : p[0], r: 5, z: 8.6, mx: 72, must: true }); }); B.labels(L, 0, 0, W2, H2);
      B.serif("ROAD", 31, 126, 17, "#d8392a", "center", 60); B.serif("MAP", 31, 142, 17, "#1b74b4", "center", 60); K.star(13, 165, 4, "#f0b428"); K.star(31, 165, 5.4, "#d8392a"); K.star(49, 165, 4, "#1b74b4");
    });
    g.strokeStyle = "#8c98a4"; g.lineWidth = 0.8; g.strokeRect(X, Y, W2, H2);
    if (ok && !OUTDOOR[V.area]) { if (store.out) me(X + (store.out.x / 64 - 16) * u, Y + (store.out.y / 64 - 40) * u, 1); } else me(X + (P.x / 64 - 16) * u, Y + (P.y / 64 - 40) * u, 1);
    B.serif(placeAt(V) || "MOTHER", 9, 192, 13, "#d8392a", "left", 130); T("X" + (P.x >> 6) + " Y" + (P.y >> 6), 203, 194.6, 9, C.sub, "right", 60); DS.hit("zoom", 2, 3, 208, 207);
    // 右：なかま，お金，メロディー，近くの町
    var x = 214, w = 103, ks = crew(V), y = 7; K.card(x, 3, w, 206, { c: "#fffaf0", c2: "#f6ecd6", r: 3, key: "note" }); tape(x + 14, 4, 26, -0.5); tape(x + w - 14, 4, 26, 0.5);
    if (!ks.length) { K.wrap("つよさ画面（B ボタン）を ひらくと，なかまが ここに でます", x + 7, 16, w - 14, 9.4, C.sub, 13); y = 62; }
    ks.forEach(function (k) { var m = member(k), q = ks.length > 3 ? 23 : 27; face(k, x + 13, y + 10, 1.333, !m.alive); B.serif(cname(k), x + 25, y - 0.4, 9.2, C.ink, "left", 44); T("LV" + m.lv, x + w - 6, y + 0.4, 8, C.sub, "right", 24); if (m.bad) T(m.bad, x + 13, y + 19, 7.4, C.red, "center", 22, true); T(String(m.hp), x + 45, y + 8.6, 8.6, B.hpInk(m.hp, m.mhp), "right", 20, true); B.hpGauge(x + 48, y + 10.4, w - 54, 5.6, m.hp, m.mhp); T(String(m.mp), x + 45, y + 15.8, 8.6, C.blue, "right", 20, true); B.mpGauge(x + 48, y + 17.6, w - 54, 5.6, m.mp, m.mmp); y += q; });
    B.rule(x + 6, y + 1, w - 12); y += 3; if (live(V)) { T("てもち", x + 7, y + 1, 8.6, C.sub, "left", 28); T("$" + store.money, x + w - 7, y, 10.4, "#1c6c34", "right", 58, true); T("よきん", x + 7, y + 13, 8.6, C.sub, "left", 28); T("$" + store.bank, x + w - 7, y + 12, 10.4, "#1c6c34", "right", 58, true); y += 26; }
    var ml = store.mel, nn = 0; for (i = 0; i < 8; i++) { var on = ml && ml[i]; if (on) nn++; note(x + 10 + i * 9.2, y + 11, 0.55, on ? NOTEC[i] : null); } T(nn + "/8", x + w - 6, y + 4, 9, C.red, "right", 18, true); y += 19;
    var ns = near(V, y < 118 ? 4 : y < 140 ? 3 : 2); ns.forEach(function (q) { road(x + 5, y, w - 10, 16.4); arrow(x + 15, y + 8.2, 5.4, q[1], q[2]); T(DS.lang === "ja" ? SHORT[q[0]] || q[0] : q[0], x + 24, y + 3.4, 8.8, "#fff", "left", 50, true); T(String(Math.round(q[3])), x + w - 9, y + 3.4, 8.8, "#ffe890", "right", 20, true); y += 18; });
    if (!toBattle(V, x + 5, 191, w - 10)) B.plate("zoom", x + 5, 191, w - 10, 15, NEXT[3], false, 10.4);
  }
  function drawMap(g, V) {
    if (zoom === 3) { drawAtlas(V); return; }
    var ok = valid(V), P = where(V), s = ZS[zoom], MY = 41, MB = 195, mh = MB - MY, ox, oy, i, out = !ok || OUTDOOR[V.area]; g.fillStyle = "#e9dfc2"; g.fillRect(0, 0, W, 214);
    ox = Math.round((W / 2 - P.x * s) * 3) / 3; oy = Math.round((MY + mh / 2 - P.y * s) * 3) / 3;
    B.box(0, MY, W, mh, function () {
      var n = zoom === 0 ? 8 : 4, dir = zoom === 0 ? "assets/z2/" : "assets/z4/", z = zoom === 2 ? 256 : 1024; if (zoom === 2) { g.imageSmoothingEnabled = true; if (g.imageSmoothingQuality) g.imageSmoothingQuality = "high"; }
      for (var ty = 0; ty < n; ty++) for (var tx = 0; tx < n; tx++) {
        var x = ox + tx * z, y = oy + ty * z; if (x >= W || y >= MB || x + z <= 0 || y + z <= MY) continue; if (zoom === 0 && D.z2.indexOf(ty * 8 + tx) < 0) continue;
        var im = tile(dir + ty + "_" + tx + ".png"); if (im) g.drawImage(im, x, y, z, z);
      }
      g.imageSmoothingEnabled = false;
      if (out && zoom >= 1) { var q = 256 * s; for (var ay = Math.max(0, Math.floor((MY - oy) / q)); ay <= Math.min(63, Math.floor((MB - oy) / q)); ay++) for (var ax = Math.max(0, Math.floor(-ox / q)); ax <= Math.min(63, Math.floor((W - ox) / q)); ax++) if (!OUTDOOR[AREA[ay * 64 + ax]]) { g.fillStyle = "#f2e8cc"; g.fillRect(ox + ax * q, oy + ay * q, q + 0.4, q + 0.4); } }      // 外にいるときは，となりに並ぶ建物の中の絵を紙で隠す
      if (zoom >= 1) { var L = []; PLACES.forEach(function (p) { var m = mid(p), lx = ox + m[0] * 64 * s, ly = oy + m[1] * 64 * s; if (lx < -40 || lx > W + 40 || ly < MY - 10 || ly > MB + 10) return; if (zoom === 2) { pin(lx, ly, p[0], 1.2); B.sign(p[0], lx, Math.min(MB - 16, ly + 8), 9.4); } else if (p[0] !== placeAt(V)) B.sign(p[0], lx, Math.max(MY + 2, Math.min(MB - 16, ly - 6)), 10); }); }
      if (ok && !out && store.out && zoom === 2) pin(ox + store.out.x * s, oy + store.out.y * s, "マイホーム", 1.3);
      me(ox + P.x * s, oy + P.y * s, 1.333);
    });
    DS.hit("zoom", 0, MY, W, mh);
    g.fillStyle = "#17704a"; g.fillRect(0, MB, W, 19); g.fillStyle = "#fff"; g.fillRect(0, MB + 1.6, W, 0.9); B.serif(ok ? placeAt(V) : "ゲームを はじめると げんざいちが でます", 8, 199, 11.6, "#fff", "left", 150); var bx = 232; B.plate("zoom", bx, 197.4, 85, 15, NEXT[zoom], false, 10.4); if (!toBattle(V, 162, 197.4, 66) && zoom) B.plate("zall", 152, 197.4, 76, 15, "せかいちず", false, 10.4); else if (!zoom) T("X" + (P.x >> 6) + " Y" + (P.y >> 6), 224, 200, 10, "#d4f0dc", "right", 60);
    top(V);
  }

  // ---- なかま ----
  var SN = ["オフェンス", "ディフェンス", "ファイト", "スピード", "かしこさ", "たいりょく", "フォース"];
  function known() { var a = []; for (var k = 0; k < 7; k++) if (store.chars[k]) a.push(k); return a; }
  function drawParty(g, V) {
    var lv = !!live(V), ks = lv ? (store.party || []).slice().concat(known().filter(function (k) { return store.party.indexOf(k) < 0; })) : known(), i; cloth(); top(V);
    if (!ks.length) { K.card(8, 50, 304, 156, { c: "#fffaf0", c2: "#f6ecd6", r: 3, key: "help" }); tape(160, 51, 44, 0.04); K.wrap("まだ よめて いません。\nゲームで B ボタンを おして「つよさ」の がめん（STATE）を ひらくと、その ひとの LV・HP・PP・EX・もちもの・PSI が ここに うつります。\nなかまが いるときは、なまえの ところで ひとりずつ きりかえて ください。\nせんとう中は、HP と PP が いまの あたいに かわります。", 20, 66, 280, 11, C.ink, 17); return; }
    if (ks.indexOf(selChar) < 0) selChar = ks[0]; var bw = 316 / Math.max(ks.length, 3);
    ks.forEach(function (k, i) { var on = k === selChar, x = 2 + i * bw, off = lv && store.party.indexOf(k) < 0; K.card(x + 1, on ? 45 : 47, bw - 2, on ? 24 : 20, { c: on ? "#ffe070" : "#fffaf0", c2: on ? "#f8c838" : "#ece0c8", r: 4, key: "who" }); face(k, x + 12, on ? 56 : 57, 1, off); B.serif(cname(k), x + 22, on ? 50.6 : 51.6, 10, off ? C.sub : C.ink, "left", bw - 26); DS.hit("who:" + k, x, 44, bw, 25); });
    var c = store.chars[selChar]; if (!c) return; var st = statusText(c.st | 0), inB = inBattle(V) && c.bt, here = lv && store.party.indexOf(selChar) >= 0, m = member(selChar);
    // 左：写真（ポラロイド），右：HP・PP と 3 つのページ
    K.card(5, 73, 84, 138, { c: "#ffffff", c2: "#f4f0e8", r: 1, key: "polaroid" }); tape(47, 73, 30, -0.08); g.fillStyle = K.grad(g, 0, 80, 0, 142, ["#7cc8f0", "#d8f0f8", "#8ccc6c"]); g.fillRect(10, 80, 74, 60); g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(47, 135, 20, 3.4, 0, 0, 7); g.fill(); face(selChar, 47, 113, 2.667, !m.alive); B.serif(cname(selChar), 47, 143, 12, C.ink, "center", 76);
    T(c.lv ? "LV " + c.lv : "", 12, 160, 11, C.red, "left", 40, true); if (st[0]) T(st[0], 82, 161, 9.6, C.red, "right", 38, true); if (c.ex !== undefined) { T("EX", 12, 175, 9.4, C.sub, "left", 14); T(String(c.ex), 82, 174, 11, C.ink, "right", 54, true); }
    K.wrap(lv ? here ? "いまの あたい" : "いまは いっしょに いない" : inB ? "せんとう中の あたい" : c.t ? "つよさ画面を みたとき（" + ago(c.t) + "）" : "せんとうで よめた あたい", 12, 189, 72, 7.6, inB || here ? C.green : C.sub, 9.4);
    K.card(93, 73, 224, 138, { c: "#fffaf0", c2: "#f8eed8", r: 3, key: "sheet" }); T("HP", 100, 78, 11, C.ink, "left", 20, true); B.hpGauge(120, 79, 116, 10, c.hp, c.mhp || c.hp); T(c.hp + (c.mhp ? " / " + c.mhp : ""), 311, 77, 12, B.hpInk(c.hp, c.mhp || c.hp), "right", 72, true); T("PP", 100, 93, 11, C.ink, "left", 20, true); B.mpGauge(120, 94, 116, 10, c.pp, c.mpp || c.pp || 1); T(c.pp + (c.mpp !== undefined ? " / " + c.mpp : ""), 311, 92, 12, C.blue, "right", 72, true);
    if (!c.t) { K.wrap("B ボタンの「つよさ」がめんで この ひとを ひらくと、LV・もちもの・PSI も よめます。", 100, 124, 208, 10.4, C.sub, 16); return; }
    ["つよさ", "グッズ", "PSI"].forEach(function (s, i) { K.btn("sub:" + i, 99 + i * 71, 109, 69, 17, s, sub === i, { on: "#ffe070", on2: "#f4b830", inkOn: "#5c2c08", c: "#48a8ac", c2: "#2c8088", ink: "#fff", z: 11 }); }); var y = 130;
    if (sub === 0) for (i = 0; i < 7; i++) { var xx = 100 + (i % 2) * 108, yy = y + (i >> 1) * 19.6, big = i < 2; T(SN[i], xx, yy + 3, big ? 10.6 : 10, big ? C.ink : C.sub, "left", 60, big); B.serif(String(c.s[i]), xx + 98, yy, big ? 15 : 13, i === 0 ? C.red : i === 1 ? C.blue : C.ink, "right", 36); B.rule(xx, yy + 16.6, 100); }
    else if (sub === 1) {
      var eq = c.eq.filter(function (v) { return v; }), it = c.it.filter(function (v) { return v; }); T("そうび", 100, y + 0.6, 9.4, C.red, "left", 32, true); if (!eq.length) T("なし", 134, y, 10, C.sub, "left", 40);
      eq.forEach(function (v, i) { T(D.items[v] || "?" + v, 134 + (i % 2) * 90, y + (i >> 1) * 13, 10, C.ink, "left", 86, true); }); B.rule(99, y + 26.6, 211); y += 29; T("グッズ", 100, y + 0.6, 9.4, C.blue, "left", 32, true); T(it.length + "/8", 100, y + 13, 9, it.length >= 8 ? C.red : C.sub, "left", 30, true); if (!it.length) T("なし", 134, y, 10, C.sub, "left", 40); it.forEach(function (v, i) { T(D.items[v] || "?" + v, 134 + (i % 2) * 90, y + (i >> 1) * 12.6, 10, C.ink, "left", 86); });
    } else {
      var ps = []; for (i = 0; i < 64; i++) if (c.psi[i >> 3] & (0x80 >> (i & 7)) && D.psi[i]) ps.push(D.psi[i]); if (!ps.length) T("PSI は おぼえて いない", 205, 160, 12, C.sub, "center", 200);
      var per = 7, pages = Math.max(1, Math.ceil(ps.length / 14)); psp = psp % pages; ps.slice(psp * 14, psp * 14 + 14).forEach(function (p, i) { var x = 100 + (i / per | 0) * 107, yy = y + (i % per) * 9.8; g.fillStyle = ["#e2482e", "#f0a020", "#2c8c4c", "#1b74b4"][i % 4]; g.beginPath(); g.arc(x + 2.6, yy + 4.4, 2.2, 0, 7); g.fill(); T(p, x + 7, yy - 0.6, 9.2, C.ink, "left", 92); }); if (pages > 1) { B.plate("psi", 262, 197, 50, 12, (psp + 1) + "/" + pages + " ▶", false, 8.6); }
    }
  }
  var psp = 0;

  // ---- ばしょ：道路標識 ----
  function drawPlaces(g, V) {
    var i, cur = placeAt(V), P = valid(V) && OUTDOOR[V.area] ? pos(V) : null; cloth(); top(V); B.serif("まちや やま", 6, 44, 13, C.red, "left", 80); T(P ? "いまの ばしょからの むきと とおさ" : "そとに でると むきと とおさが でます", 90, 47, 9.4, C.ink, "left", 150);
    PLACES.forEach(function (p, i) {
      var x = 4 + (i % 2) * 157, y = 60 + (i >> 1) * 18.9, w = 155, here = cur === p[0], far = !(P && p[5] === V.area); road(x, y, w, 17.6, here ? "#d8392a" : KINDP[p[0]] === 1 ? "#8a5c2c" : KINDP[p[0]] === 2 ? "#b84c8c" : null); if (here) K.star(x + 11, y + 8.8, 6, "#ffe070"); else pin(x + 11, y + 9, p[0], 0.8); T(p[0], x + 21, y + 3.4, 10, "#fff", "left", here || far ? 96 : 70, true);
      if (here) T("いま ここ", x + w - 6, y + 4, 9, "#ffe890", "right", 40, true); else if (!far) { var m = mid(p), dx = Math.round(m[0] - P.x / 64), dy = Math.round(m[1] - P.y / 64); arrow(x + 98, y + 8.8, 5.4, dx, dy, "#ffe890"); T(dirText(dx, dy), x + w - 5, y + 4, 9, "#fff", "right", 46, true); }
    });
    K.btn("reset", 161, 193, 155, 17, confirmReset > 0 ? "もういちどで けす" : "きろくを けす", confirmReset > 0, { c: "#b8ac98", c2: "#948874", on: "#ff8060", on2: "#d83820", inkOn: "#fff", z: 10 });
  }
  function dirText(dx, dy) { return [dy ? (dy < 0 ? "北" : "南") + Math.abs(dy) : "", dx ? (dx < 0 ? "西" : "東") + Math.abs(dx) : ""].filter(String).join(" "); }

  // ---- ずかん：トレーディングカード ----
  var IDS = []; D.enemies.forEach(function (e, i) { if (e && (!window.ART || ART["m" + i])) IDS.push(i); }); var zsel = 0;
  function drawZukan(g, V) {
    var pages = Math.ceil(IDS.length / B.PER) || 1; zpage = Math.max(0, Math.min(pages - 1, zpage)); cloth(); top(V);
    B.bestiary({ title: "てきの カード", n: IDS.length, page: zpage, sel: zsel, name: function (i) { return D.enemies[IDS[i]][0]; }, spr: function (i) { return "m" + IDS[i]; }, seen: function (i) { return (store.zukan[IDS[i]] || [0])[0]; }, kills: function (i) { return (store.zukan[IDS[i]] || [0, 0])[1]; },
      rows: function (i) { var e = D.enemies[IDS[i]]; return [["HP", e[1]], ["オフェンス", e[2]], ["ディフェンス", e[3]], ["EX", e[4]], ["おかね", e[5]]]; } });
  }

  // ---- メロディ：五線紙 ----
  var NOTEC = ["#e2482e", "#f08020", "#e8b010", "#48a83c", "#20a0a0", "#2878d0", "#7850c8", "#d84c98"], NOTEY = [5, 3, 1, 3, 2, 4, 6, 1];
  function note(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 1.8; g.strokeStyle = c || "#b8b0a0"; g.fillStyle = c || "rgba(200,190,170,.25)"; if (!c && g.setLineDash) g.setLineDash([2.4, 2]); g.beginPath(); g.ellipse(0, 0, 5.6, 4.2, -0.35, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(5.2, -1.4); g.lineTo(5.2, -20); g.stroke(); if (c) { g.beginPath(); g.moveTo(5.2, -20); g.quadraticCurveTo(6, -14, 12, -11); g.quadraticCurveTo(13, -7, 10, -3); g.quadraticCurveTo(11.4, -9, 5.2, -12); g.fill(); } g.restore(); if (c && s > 0.8) { g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.ellipse(x - 1.6 * s, y - 1.4 * s, 1.7 * s, 1 * s, -0.35, 0, 7); g.fill(); } }
  function drawMelody(g, V) {
    var m = store.mel, n = 0, i; cloth(); top(V); if (m) for (i = 0; i < 8; i++) n += m[i]; K.card(4, 45, 312, 74, { c: "#fffef8", c2: "#f8f2e2", r: 2, key: "score" }); tape(24, 46, 30, -0.4); tape(296, 46, 30, 0.4); B.serif("8つの メロディー", 46, 48, 12, C.red, "left", 110); B.serif(m ? n + " / 8" : "？ / 8", 274, 47.4, 13, C.blue, "right", 50);
    if (!live(V)) T(m ? "つよさ画面を みたとき（" + ago(store.melT) + "）" : "B ボタンの「つよさ」がめんを ひらくと よめます", 160, 109, 8, C.sub, "center", 290);
    g.fillStyle = "#4c4854"; for (i = 0; i < 5; i++) g.fillRect(12, 72 + i * 7, 296, 0.7); g.fillRect(12, 72, 0.9, 28.7); g.fillRect(304.6, 72, 0.9, 28.7); g.fillRect(306.4, 72, 1.8, 28.7);
    g.save(); g.strokeStyle = "#2c2a3c"; g.lineWidth = 1.9; g.lineCap = "round"; g.beginPath(); g.arc(24, 91, 3.6, 0.6, 5.6); g.bezierCurveTo(33, 86, 32, 98, 24, 98); g.bezierCurveTo(13, 98, 14, 84, 22, 79); g.bezierCurveTo(29, 73, 27, 64, 24, 67); g.bezierCurveTo(20, 72, 25, 92, 26, 102); g.arc(23, 103, 3, 0, 3); g.stroke(); g.restore();
    for (i = 0; i < 8; i++) { var on = m && m[i], x = 56 + i * 32, y = 72 + NOTEY[i] * 3.5 + 7; note(x, y + (on ? Math.sin(DS.tick * 0.14 + i * 0.8) * 1.2 : 0), 1.05, on ? NOTEC[i] : null); if (on && (DS.tick + i * 11) % 80 < 7) K.glint(x + 7, y - 16, 5, "#ffd23c"); }
    B.page(4, 122, 312, 90, "clue", 9); T("さがす てがかり（うたの じゅんばん．まどの ならびと おなじとは かぎりません）", 160, 124.6, 8.4, C.sub, "center", 298);
    for (i = 0; i < 8; i++) { var cx = 9 + (i % 2) * 153, cy = 136 + (i >> 1) * 18.8; g.fillStyle = NOTEC[i]; g.beginPath(); g.arc(cx + 6, cy + 8, 6, 0, 7); g.fill(); T(String(i + 1), cx + 6, cy + 2.6, 9.4, "#fff", "center", 10, true); B.serif(MELODY[i], cx + 15, cy - 0.6, 9.6, C.ink, "left", 134); T(MELHINT[i], cx + 15, cy + 9, 8.4, C.sub, "left", 134); }
  }

  // ---- 戦闘 ----
  function scene(kind, h) {      // 戦いの場面（自作の絵）：街道・砂漠・雪・部屋
    K.put("mscene" + kind, 0, 0, 320, h, function (g, w, h) {
      var R = K.rnd(8), i, x, y, hz = h - 56;
      if (kind === "room") {
        g.fillStyle = "#f8dcb0"; g.fillRect(0, 0, w, h); for (x = 0; x < w; x += 20) { g.fillStyle = "#f4cc94"; g.fillRect(x, 0, 10, hz); } for (x = 10; x < w; x += 40) for (y = 12; y < hz; y += 26) { g.fillStyle = "rgba(216,96,72,.35)"; for (i = 0; i < 5; i++) { g.beginPath(); g.arc(x + 5 + Math.cos(i * 1.257) * 3, y + Math.sin(i * 1.257) * 3, 2, 0, 7); g.fill(); } }
        g.fillStyle = "#fff"; g.fillRect(14, 26, 48, 44); g.fillStyle = K.grad(g, 0, 28, 0, 68, ["#5cb0f0", "#d0f0fc"]); g.fillRect(17, 29, 42, 38); g.fillStyle = "#fff"; g.fillRect(37, 29, 2, 38); g.fillRect(17, 47, 42, 2); g.fillStyle = "#fffaf0"; g.fillRect(0, hz - 7, w, 7); g.fillStyle = K.grad(g, 0, hz, 0, h, ["#b8743c", "#8c5024"]); g.fillRect(0, hz, w, h); g.strokeStyle = "rgba(60,30,10,.35)"; g.lineWidth = 0.8; for (i = -10; i < 16; i++) { g.beginPath(); g.moveTo(110 + i * 24, hz); g.lineTo(110 + i * 54, h); g.stroke(); } return;
      }
      var snow = kind === "snow", des = kind === "desert"; g.fillStyle = K.grad(g, 0, 0, 0, hz, des ? ["#f08848", "#ffd070", "#fff0b8"] : ["#38a8e8", "#a8e0f8", "#fff6d8"]); g.fillRect(0, 0, w, h);
      g.save(); g.translate(60, hz); for (i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.fillStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -280); g.lineTo(22, -280); g.fill(); } g.restore(); if (des) { g.fillStyle = "#fff4c0"; g.beginPath(); g.arc(60, hz - 26, 17, 0, 7); g.fill(); }
      else [[36, 24, 1], [160, 16, 0.7], [250, 34, 1.1]].forEach(function (c) { g.fillStyle = "rgba(255,255,255,.94)"; [[0, 0, 12], [12, -5, 13], [25, 0, 11], [12, 3, 15]].forEach(function (q) { g.beginPath(); g.ellipse(c[0] + (q[0] - 12) * c[2], c[1] + q[1] * c[2], q[2] * c[2], q[2] * 0.55 * c[2], 0, 0, 7); g.fill(); }); });
      if (des) [[8, 34, 50], [66, 20, 30], [120, 40, 64], [214, 28, 46], [270, 44, 60]].forEach(function (m) { g.fillStyle = "#c86c44"; g.fillRect(m[0], hz - m[1], m[2], m[1]); g.fillStyle = "#e08c58"; g.fillRect(m[0], hz - m[1], m[2] * 0.55, m[1]); g.fillStyle = "rgba(120,50,30,.3)"; g.fillRect(m[0], hz - m[1] * 0.6, m[2], 3); });
      else { var K1 = K.rnd(4); for (x = -20; x < w + 30; x += 44) { var ph = 24 + K1() * 26; g.fillStyle = snow ? "#b8cce0" : "#6cb87c"; g.beginPath(); g.ellipse(x, hz + 4, 46, ph, 0, 0, 7); g.fill(); } }
      g.fillStyle = K.grad(g, 0, hz, 0, h, des ? ["#f0c878", "#d89c4c"] : snow ? ["#ffffff", "#c8dcec"] : ["#a4dc6c", "#58ac44"]); g.fillRect(0, hz, w, h);
      g.fillStyle = "#6c7078"; g.beginPath(); g.moveTo(148, hz); g.lineTo(156, hz); g.lineTo(286, h); g.lineTo(150, h); g.fill(); g.fillStyle = "#ffe060"; for (i = 0; i < 5; i++) { var a = i / 5, q = a + 0.1; g.beginPath(); g.moveTo(152 + a * a * 64, hz + a * a * 56); g.lineTo(153 + a * a * 68, hz + a * a * 56); g.lineTo(154 + q * q * 68, hz + q * q * 56); g.lineTo(152 + q * q * 63, hz + q * q * 56); g.fill(); }
      if (!des) for (i = 0; i < 9; i++) { x = i * 15 - 6; g.fillStyle = "#fffaf0"; g.fillRect(x, hz - 4, 3.4, 15); g.beginPath(); g.moveTo(x, hz - 4); g.lineTo(x + 1.7, hz - 7); g.lineTo(x + 3.4, hz - 4); g.fill(); g.fillRect(x - 6, hz, 16, 2.4); g.fillRect(x - 6, hz + 6, 16, 2.4); }
      else [[16, 26], [226, 20]].forEach(function (c) { g.strokeStyle = "#3c8c4c"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(c[0], hz + 14); g.lineTo(c[0], hz + 14 - c[1]); g.moveTo(c[0], hz + 4); g.lineTo(c[0] + 9, hz + 4); g.lineTo(c[0] + 9, hz - 6); g.stroke(); });
      for (i = 0; i < 90; i++) { x = R() * w; y = hz + 6 + R() * 48; g.fillStyle = snow ? "rgba(255,255,255,.9)" : des ? "rgba(160,100,40,.4)" : R() < 0.2 ? "#ff90b0" : "rgba(40,120,40,.4)"; g.fillRect(x, y, 1.6, 1.6); }
    });
  }
  B.scene = function (kind, t, h) { scene(kind, h || 150); };
  function drawBattle(g, V) {
    var i, gs = [], by = {}, ms = [], big = 0, offs = [], a = V.area, pl = store.out ? placeAt(V) : ""; for (i = 0; i < 4; i++) { var s = slot(V, i); if (!s) continue; ms.push(member(s.k, s.hp, s.pp, s.st)); var c = store.chars[s.k]; if (c && c.s && !(s.st & 0x80)) offs.push(c.s[0]); }
    for (i = 0; i < 4; i++) { var e = enemy(V, i); if (!e || !curFoes[i]) continue; var q = by[e.id]; if (!q) { q = by[e.id] = { n: e.name, spr: "m" + e.id, list: [] }; gs.push(q); } var hp = e.dead || e.gone ? 0 : e.hp, av = 0; offs.forEach(function (o) { av += Math.max(1, (o - e.df / 2) * 0.9); }); av = offs.length ? av / offs.length : 0; var h = hp > 0 && av > 0 ? Math.ceil(hp / av) : 0; big += h; q.list.push({ hp: hp, max: Math.max(e.max, hp), hits: h }); }
    B.battle({ groups: gs, members: ms, kind: a === 2 ? "snow" : !OUTDOOR[a] ? "room" : pl === "アドベントさばく" || a === 18 ? "desert" : "field", big: big, note: "ふつうの こうげき" });
  }

  function draw(g, V) {
    var b = battleView && (inBattle(V) || wasBattle);
    if (b) drawBattle(g, V); else [drawMap, drawParty, drawPlaces, drawZukan, drawMelody][tab](g, V);
    B.tabs(TABS, b ? -1 : tab);
    if (msgT > 0) { msgT = 0; B.say(msg); } B.toast();
    if (confirmReset > 0) confirmReset--;
    if (dirty && (DS.tick % 30) === 0) persist();
  }
  function tap(id) {
    if (!id) return;
    if (id.indexOf("tab:") === 0) { tab = +id.substr(4); battleView = false; return; }
    if (id === "battle") { battleView = true; return; }
    if (id === "zoom") { zoom = (zoom + 3) % 4; return; }
    if (id === "zall") { zoom = 3; return; }
    if (id.indexOf("chip:") === 0) { selChar = +id.substr(5); if (tab !== 1) { tab = 1; } return; }
    if (id === "psi") { psp++; return; }
    if (id.indexOf("who:") === 0) { selChar = +id.substr(4); return; }
    if (id.indexOf("sub:") === 0) { sub = +id.substr(4); return; }
    if (id === "pgprev" || id === "pgnext") { var pn = Math.max(1, Math.ceil(IDS.length / B.PER)); zpage = (zpage + (id === "pgnext" ? 1 : pn - 1)) % pn; return; }
    if (id.indexOf("mon:") === 0) { zsel = +id.substr(4); return; }
    if (id === "reset") {
      if (confirmReset > 0) { var o = store; store = blank(); store.party = o.party; store.money = o.money; store.bank = o.bank; persist(); confirmReset = 0; say("きろくを けしました"); }
      else confirmReset = 45;
    }
  }

  DS.dbg = function () { return { store: store, battle: battleView, place: placeAt(DS.V) }; };      // 自動試験（tools/harness.js）用
  var rows = [];
  (function () { for (var r = 0; r < 16; r++) { var s = ""; for (var c = 0; c < 16; c++) { var i = r * 16 + c, ch = i >= 0x40 ? D.ch[i] : ""; s += ch && ch !== " " ? ch : "\u0000"; } rows.push(s); } })();
  DS.start({
    assets: { font: "assets/font.png", atlas: "assets/atlas.png", art: "assets/art.png" },
    font: { rows: rows, daku: "above", dakuIdx: 0xFE, handakuIdx: 0xFF },
    update: update, draw: draw, tap: tap
  });
})();
