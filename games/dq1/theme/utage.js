/* 宴（うたげ）：配信むけのページ．冒険の日誌・きょうの冒険・冒険ビンゴ・お題ルーレット・見せかたの設定（ドラゴンクエスト 1〜4 が同じ物を使う．直すときは 4 本そろえる）
 * ゲームには何も書きこまない．作品ごとの違いは utage_data.js と app.js が渡す．
 *   UT.start({key 保存の名前, parts {cover, page, serif, plate, rule, C, kn}, read(V) いまの様子, foe(id) {n, spr, base}, item(id) 名前, boss {id:1}, slime {id:1}, cells, odai, pw じゅもんのある作品か, night 昼夜があるか})
 *   UT.update(V, first) 値が届くたび／ UT.draw() ページ／ UT.over(戦闘中か) お知らせ／ UT.tap(id) → 使ったら true／ UT.flush() 保存
 *   UT.hides(鍵) その場所を伏せるか／ UT.spoil() ネタバレ防止中か／ UT.pwShut() じゅもんを伏せるか
 * read(V) が返すもの（ok:false のときは，題字の画面など．何も数えない）：
 *   {ok, gold, g:[{id, nm, lv, ex, hp, mhp, mp, mmp, on 生きている, ps どく, cls, sp:[じゅもん名]}], pl:{key マップ, name 場所の名, v 伏せる・見せるの鍵, kind world|town|castle|cave|tower|hokora}, x, y,
 *    items:{番号:数}, eq 装備のしるし, bt:null|[{k 枠, id, hp}], msg 戦いの文（濁点なし．読めないときは undefined）, night, chap}
 * 時間の戻り（途中保存の読みこみ・リセット）：数は「区切り」ごとに控えてあり，戻った先と同じ様子の区切りへ数を戻す．戻った分の日誌は消さずに薄く残す．ビンゴの印は消えない． */
window.UT = (function () {
  "use strict";
  var K = window.DK, U = {}, O = null, P = null, C = null, st = null, prev = null, raw = null, B = null, ring = new Map(), lost = false, title = false, from = false, sub = 0, pageNo = 0;
  var dirty = false, urgent = false, savedAt = 0, lastNow = 0, mark = false, foeWait = {}, quiet = 0, since = {}, odd = 0, plWait = "", plN = 0;
  U.now = function () { return Date.now(); };
  function copy(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function hash(s) { var a = 5381, b = 52711, i; for (i = 0; i < s.length; i++) { a = (a * 33 ^ s.charCodeAt(i)) >>> 0; b = (b * 31 + s.charCodeAt(i)) >>> 0; } return a.toString(36) + b.toString(36); }
  // 濁点を外した字（戦いの文と名前を比べるため）．「り・へ」はゲームの字がひらがなとカタカナで同じ
  U.base = function (s) { return String(s || "").normalize("NFD").replace(/[\u3099\u309a \u3000]/g, "").replace(/リ/g, "り").replace(/ヘ/g, "へ").replace(/ウ/g, "う"); };
  var base = U.base;

  // ---- 記録 ----
  function fresh() { return { v: 1, clock: 0, c: {}, rew: 0, seq: 0, seg: 0, log: [], cps: [], once: {}, vis: {}, hard: null, today: { t: 0, d: 0, c: {}, r: 0, q: 0 }, bingo: null, odai: null, set: { spoil: false, pw: false, note: true, mode: 0 }, arr: "", ld: 0 }; }
  function n(k) { return st.c[k] || 0; }
  function add(k, v) { st.c[k] = n(k) + (v === undefined ? 1 : v); mark = true; }
  function save(now) { DS.save(O.key, st); savedAt = now; dirty = urgent = false; }
  U.flush = function () { if (st && dirty) save(U.now()); };
  // 日誌に1行書く．u を渡すと，同じ出来事は1度だけ
  function log(s, seal, u, big) {
    if (u) { if (st.once[u]) return false; st.once[u] = 1; }
    st.log.push({ i: ++st.seq, t: Math.round(st.clock / 1000), s: s, p: seal, u: u || 0, b: big ? 1 : 0 }); if (st.log.length > 240) st.log.shift(); mark = dirty = urgent = true; pageNo = 0; return true;
  }
  // ---- 区切り：ゲームの中身（経験値・ゴールド・持ち物・レベル）と，そのときの数．時間が戻ったときの戻り先 ----
  function weak(S) { return hash(S.g.map(function (m) { return [m.id, m.ex, m.lv].join(":"); }).join("|") + "/" + S.gold + "/" + JSON.stringify(S.items)); }
  function strong(S) { return hash(weak(S) + S.pl.key + "," + S.x + "," + S.y + "/" + S.g.map(function (m) { return m.hp + ":" + m.mp; }).join("|") + "/" + (S.bt ? S.bt.map(function (f) { return f.k + ":" + f.id + ":" + f.hp; }).join("|") : "-")); }
  function left(S) { return S.bt ? S.bt.filter(function (f) { return f.hp > 0; }).length : -1; }
  function checkpoint(S) {
    var w = weak(S), l = st.cps[st.cps.length - 1]; if (mark || !l || l.w !== w) { st.cps.push({ n: ++st.seg, w: w, b: left(S), c: copy(st.c), q: st.seq, h: st.hard, o: st.odai && copy(st.odai), a: st.arr }); if (st.cps.length > 150) st.cps.shift(); mark = false; dirty = true; }
    var h = strong(S); ring.delete(h); ring.set(h, st.seg); if (ring.size > 8000) ring.delete(ring.keys().next().value);
  }
  function restore(i) {
    var p = st.cps[i], gone = st.log.filter(function (e) { return e.i > p.q && !e.x; }), k, moved = gone.length > 0;
    for (k in st.c) if (k !== "step" && k !== "gap" && st.c[k] !== (p.c[k] || 0)) moved = true;
    gone.forEach(function (e) { e.x = 1; if (e.u) delete st.once[e.u]; });
    st.c = copy(p.c); st.hard = p.h; st.arr = p.a; st.cps.length = i + 1; st.seg = p.n;
    if (st.odai && st.odai.s === "run") { if (p.o && p.o.n === st.odai.n) st.odai = copy(p.o); else { st.odai.p = 0; st.odai.c = copy(st.c); } }
    [st.today.c, st.bingo && st.bingo.base].forEach(function (b) { if (b) for (var k in b) b[k] = Math.min(b[k], n(k)); });      // 数え始めより前へ戻ったら，そこから数え直す
    if (moved) { st.rew++; dirty = urgent = true; }
  }
  // 続きから・途中保存の読みこみ・リセットのあと：差を数えずに，いまの様子に合わせる
  function land(S, title) {
    var i, at = -1, ex = 0, h = ring.get(strong(S)), w = weak(S), b = left(S); S.g.forEach(function (m) { ex += m.ex; });
    if (h !== undefined) for (i = st.cps.length - 1; i >= 0; i--) if (st.cps[i].n === h) { at = i; break; }
    if (at < 0 && (ex > 0 || !title)) for (i = st.cps.length - 1; i >= 0 && at < 0; i--) if (st.cps[i].w === w && (b < 0) === (st.cps[i].b < 0) && (b < 0 || b === st.cps[i].b)) at = i;
    if (at < 0 && (ex > 0 || !title)) for (i = st.cps.length - 1; i >= 0 && at < 0; i--) if (st.cps[i].w === w) at = i;
    if (at >= 0) { if (at < st.cps.length - 1) restore(at); }
    else if (ex === 0 && st.cps.length) { st.once = {}; log("あたらしい 冒険を はじめた", "始"); }
    B = null; foeWait = {}; since = {}; down = 0; quiet = odd = 0; plWait = ""; if (S.bt) openBattle(S, true);
    var now = U.now(); if (!st.seq) log(ex ? "冒険の書を ひらいた" : "冒険の はじまり", "始"); else if (now - st.ld > 1800000 && at !== -1) log("つづきを はじめた", "始");
    if (S.pl.kind !== "world") { st.vis[S.pl.v] = 1; if (!st.arr) st.arr = S.pl.name; since.at = S.pl.name; } prev = raw = S; st.ld = now; mark = true; checkpoint(S);
  }

  // ---- 出来事：数えたあと，ビンゴとお題に知らせる ----
  function emit(k, d) { d = d || {}; dirty = true; bingoEvent(k, d); odaiEvent(k, d); }
  function names(f) { var by = {}, o = [], k; for (k in f) { if (!by[f[k].id]) { by[f[k].id] = [f[k].id, 0]; o.push(by[f[k].id]); } by[f[k].id][1]++; } return o; }
  function has(set) { for (var k in B.f) if (set[B.f[k].id]) return true; return false; }
  function sum(S, k) { return S.g.reduce(function (a, m) { return a + m[k]; }, 0); }
  function openBattle(S, mid) {
    B = { f: {}, dmg: 0, mp: 0, hits: 0, low: 9, crit: 0, seen: {}, mid: !!mid, wiped: false, dead: 0, ouch: 0, one: 0 }; quiet = 0;
    if (mid) { S.bt.forEach(function (f) { if (f.hp > 0) B.f[f.k] = { id: f.id, hp: f.hp, max: f.hp, n: 0 }; }); return; }
    add("enc"); emit("enc", { gap: n("gap") }); st.c.gap = 0;
  }
  function count(s, w) { var i = -1, k = 0; while ((i = s.indexOf(w, i + 1)) >= 0) k++; return k; }
  // 戦いの文に，その言葉が新しく出たか
  function said(S, w, fn) { var k = count(S.msg, w), o = B.seen[w] || 0; if (k > o) fn(); B.seen[w] = k; }
  function killed(e) {
    var f = O.foe(e.id); add("kill"); if (O.slime[e.id]) add("slm"); add("k" + e.id); emit("kill", { id: e.id, one: e.n === 1 && !B.mid });
    if (O.boss[e.id]) log("大物 " + f.n + "を たおした！", "m" + e.id, "boss" + e.id, true); else log("はじめて " + f.n + "を たおした", "m" + e.id, "k" + e.id);
  }
  function fight(S) {
    if (S.bt) {
      if (!B) openBattle(S); quiet = 0;
      S.bt.forEach(function (f) {
        var e = B.f[f.k];
        if (!e || e.dead && f.hp > 0 || e.id !== f.id && f.hp > 0) {      // 新しい敵：2 回つづけて同じに読めてから
          var w = f.id + ":"; if (f.hp <= 0) return; if (foeWait[f.k] !== w) { foeWait[f.k] = w; return; } delete foeWait[f.k];
          B.f[f.k] = { id: f.id, hp: f.hp, max: f.hp, n: 0 }; if (!st.once["s" + f.id]) { st.once["s" + f.id] = 1; add("kind"); } add("met"); emit("meet", { id: f.id }); return;
        }
        if (f.hp < e.hp) { e.n++; B.hits++; var d = e.hp - Math.max(0, f.hp); if (d > n("mxd")) st.c.mxd = d; emit("hit", { d: d }); }
        if (f.hp > e.max) e.max = f.hp; e.hp = f.hp; if (f.hp <= 0 && !e.dead) { e.dead = true; if (e.n === 1 && !B.mid) B.one++; killed(e); }
      });
      if (S.msg !== undefined) {
        said(S, "かいしんの", function () { B.crit++; add("crit"); emit("crit"); }); said(S, "まわりこまれ", function () { add("trap"); emit("trap"); }); said(S, "みをかわ", function () { add("dodge"); emit("dodge"); }); said(S, "となえ", function () { if (B.pend !== undefined && st.clock - B.pend < 8000) { B.pend = undefined; add("cast"); emit("cast"); } }); said(S, "ねむって", function () { emit("sleep"); }); said(S, "なかまを", function () { if (S.msg.indexOf("よんた") >= 0) emit("call"); });
        var q = S.msg.lastIndexOf("にけたした"); if (q >= 0) { var line = S.msg.slice(S.msg.lastIndexOf("\n", q) + 1, q); B.run = "me"; for (var k in B.f) if (line.indexOf(base(O.foe(B.f[k].id).n)) === 0) B.run = "foe"; }
      }
      var mh = sum(S, "mhp"), lo = mh ? sum(S, "hp") / mh : 1; if (lo < B.low && lo > 0) { B.low = lo; B.lowHp = sum(S, "hp"); B.mhp = mh; }
    } else if (B && ++quiet >= 2) closeBattle(S);
  }
  function closeBattle(S) {
    var all = true, some = false, any = 0, k, b = B, g = S.g.filter(function (m) { return m.on && m.hp > 0; }), hp = 9999; for (k in b.f) { any++; if (!b.f[k].dead) all = false; else some = true; } g.forEach(function (m) { hp = Math.min(hp, m.hp); }); since.end = st.clock; since.foes = names(b.f); B = null; foeWait = {}; quiet = 0; st.c.gap = 0;
    if (b.wiped || !any || !party1(S)) return; var d = { ids: names(b.f), size: any, hp: hp, dmg: b.dmg, mp: b.mp, hits: b.hits, low: b.low, crit: b.crit, one: b.one, dead: b.dead, mid: b.mid, full: g.every(function (m) { return m.hp >= m.mhp; }) };
    if (all || some && b.run === "foe") {      // 一部がにげても，残りを倒しきれば勝ち
      add("win"); add("strk"); st.c.fstr = 0; if (b.low < 9 && (!st.hard || b.low < st.hard.low)) st.hard = { low: b.low, hp: b.lowHp, mhp: b.mhp, f: d.ids.slice(0, 4), pl: S.pl.name }; d.win = 1; emit("win", d); emit("end", d);
    } else if (b.run === "foe") { d.ran = 1; emit("ran", d); emit("end", d); } else { add("flee"); add("fstr"); st.c.strk = 0; emit("flee", d); emit("end", d); }
  }
  // 歩いている人（w は馬車の人）が，だれか生きているか
  var down = 0; function party1(S) { return S.g.some(function (m) { return m.on && !m.w; }); }
  function party(S) {
    var old = {}; prev.g.forEach(function (m) { old[m.id] = m; });
    S.g.forEach(function (m) {
      var o = old[m.id]; if (!o) return;
      if (B && m.hp < o.hp) { B.dmg += o.hp - m.hp; if (m.hp > 0 && o.hp - m.hp >= m.mhp / 2 && m.mhp > 0) emit("ouch", { d: o.hp - m.hp }); }
      if (B && m.mp < o.mp) { B.mp += o.mp - m.mp; if (S.msg === undefined) { add("cast"); emit("cast"); } else B.pend = st.clock; }      // 文が読めるときは「となえた」と出てから数える（敵のおどりで減ったのと分ける）
      if (!B && m.mp < o.mp && m.lv === o.lv) { add("cast"); emit("cast", { mp: o.mp - m.mp, field: 1 }); }
      if (m.ps && !o.ps && m.on) { add("psn"); emit("poison"); }
      if (o.on && !m.on) { add("die"); if (B) B.dead++; emit("die", { slime: !!B && has(O.slime) }); if (S.g.length > 1) log(m.nm + "が たおれた", "倒"); }
    });
    if (party1(S)) down = 0;
    else if (++down === 4) {
      var f = B ? names(B.f) : since.foes || [], by = f.length ? O.foe(f[0][0]).n : ""; add("wipe"); st.c.strk = 0; since.wipe = true; if (B) B.wiped = true;
      emit("wipe", { slime: f.some(function (q) { return O.slime[q[0]]; }) }); log(by ? by + "に やられて 全滅した" : "全滅した", "滅", 0, true); note("全滅… 立てなおそう！", "滅");
    }
  }
  function miss(S) { return S.g.some(function (m) { return m.on && (m.hp < m.mhp || m.mp < m.mmp); }); }
  // ゴールドと持ち物．2 回つづけて同じに読めた値だけを使う．gold0・items0 は，最後に確かめた値
  var gold0 = 0, items0 = {}, sp0 = {}, lv0 = {}, eq0 = "";
  function settle(S) { gold0 = S.gold; items0 = S.items; eq0 = S.eq; sp0 = {}; lv0 = {}; S.g.forEach(function (m) { sp0[m.id] = m.sp || []; lv0[m.id] = m.lv; }); }
  function purse(S) {
    var same = raw && raw.gold === S.gold && JSON.stringify(raw.items) === JSON.stringify(S.items), t = st.clock, k, d, fight = B || since.end !== undefined && t - since.end < 6000; if (!same) return;
    d = S.gold - gold0; gold0 = S.gold;
    if (d && since.wipe) { since.wipe = false; d = 0; }
    if (d > 0) { if (fight) { add("gin", d); } else since.gain = { d: d, t: t }; }
    if (d < 0) { add("gout", -d); since.pay = { d: -d, step: n("step"), miss: miss(S) || miss(prev), t: t }; emit("pay", { d: -d }); }
    var up = [], down = []; for (k in S.items) if (S.items[k] > (items0[k] || 0)) up.push(+k); for (k in items0) if (items0[k] > (S.items[k] || 0)) down.push(+k); items0 = S.items;
    var pay = since.pay; if (pay && (n("step") - pay.step > 1 || t - pay.t > 40000)) pay = since.pay = null;
    if (up.length) {
      if (pay && !pay.used) { pay.used = true; add("buy"); emit("buy", { g: pay.d, id: up[0] }); if (O.gear(up[0])) log(O.item(up[0]) + "を 買った", "買", "b" + up[0]); }
      else if (!down.length) { add("find"); emit("find", { id: up[0] }); if (O.key_(up[0]) || O.gear(up[0])) log(O.item(up[0]) + "を 手に入れた", "得", "i" + up[0], O.key_(up[0])); }
    } else if (down.length) since.drop = { id: down[0], t: t };
    // 売った（ゴールドが増え，品が減った）／拾った／使った
    if (since.gain && since.drop && Math.abs(since.gain.t - since.drop.t) < 4000) { add("gin", since.gain.d); add("sell"); emit("sell", { g: since.gain.d }); since.gain = since.drop = null; }
    if (since.gain && t - since.gain.t > 4000) { add("gin", since.gain.d); add("box"); emit("box", { g: since.gain.d }); since.gain = null; }
    if (since.drop && (t - since.drop.t > 4000 || B)) { add("use"); emit("use", { id: since.drop.id, heal: O.heal === since.drop.id }); since.drop = null; }
    // 宿屋：ゴールドが減り，その場から動かないまま，みんなの HP と MP が満ちた
    if (pay && !pay.used && pay.miss && !miss(S) && S.pl.kind !== "world") { pay.used = true; add("inn"); emit("inn"); log("宿屋に 泊まった", "宿"); }
    if (S.eq !== eq0) { eq0 = S.eq; if (!B) emit("equip"); }
    if (d) emit("gold", {});
  }
  function growth(S) {
    var chap = S.chap !== prev.chap; if (chap && S.chapName) { log(S.chapName, "章", "ch" + S.chap, true); lv0 = {}; }
    S.g.forEach(function (m) {
      var r = raw && raw.g.filter(function (q) { return q.id === m.id; })[0]; if (!r || r.lv !== m.lv) return;
      if (lv0[m.id] === undefined) { lv0[m.id] = m.lv; sp0[m.id] = m.sp || []; if (!chap && !since.chap && log(m.nm + "が 仲間に なった！", "友", "j" + m.id, true)) { add("join"); emit("join"); } return; }
      if (m.lv > lv0[m.id]) { var up = 0; for (var l = lv0[m.id] + 1; l <= m.lv; l++) if (!st.once["l" + m.id + ":" + l]) { up++; if (l < m.lv) st.once["l" + m.id + ":" + l] = 1; } if (up) { add("lv", up); log((S.g.length > 1 ? m.nm + "が " : "") + "レベル" + m.lv + "に なった", "上", "l" + m.id + ":" + m.lv); emit("lv", { lv: m.lv }); } }
      lv0[m.id] = m.lv; var s = m.sp || [], o = sp0[m.id] || []; if (s.length > o.length && JSON.stringify(r.sp) === JSON.stringify(s)) { s.forEach(function (x) { if (o.indexOf(x) < 0 && log(P.kn(x) + "を おぼえた", "術", "sp" + m.id + x)) { add("learn"); emit("learn"); } }); sp0[m.id] = s; }
    });
    if (chap) since.chap = st.clock; else if (since.chap && st.clock - since.chap > 5000) since.chap = 0;
  }
  function walk(S) {
    if (S.pl.key === prev.pl.key) {
      var w = S.wrap || 9999, dx = Math.abs(S.x - prev.x), dy = Math.abs(S.y - prev.y), d = Math.min(dx, w - dx) + Math.min(dy, w - dy);
      if (d >= 1 && d <= 3) { if (since.wipe && party1(S)) since.wipe = false; st.c.step = n("step") + d; if (S.pl.kind === "world" || S.pl.kind === "cave" || S.pl.kind === "tower") st.c.gap = n("gap") + d; dirty = true; emit("step", { gap: n("gap") }); }
      else if (d > 3 && S.pl.kind === "world" && !S.bt && !since.wipe) { add("warp"); emit("warp"); }
    }
    if (S.pl.key === plWait) plN++; else { plWait = S.pl.key; plN = 0; }
    if (plN === 2 && S.pl.kind !== "world") {
      var fresh1 = !st.vis[S.pl.v]; st.vis[S.pl.v] = 1; if (fresh1) { add("plc"); emit("newplace", { kind: S.pl.kind }); }
      if (since.at !== S.pl.name) { add("arr"); emit("arr", { kind: S.pl.kind }); if (st.arr !== S.pl.name) { st.arr = S.pl.name; log(P.kn(S.pl.name) + "に 着いた", { town: "town", castle: "castle", cave: "cave", tower: "tower", hokora: "hokora" }[S.pl.kind] || "着"); } } since.at = S.pl.name;
    } else if (plN === 2) since.at = "";
    if (S.night !== undefined && S.night !== prev.night) { if (S.night) { add("night"); emit("night"); } else emit("morning"); }
  }
  // 経験値が減った・戦っていないのに増えた → 別の時へ飛んだ
  function jumped(S) {
    var bad = false, fight = B || S.bt || since.end !== undefined && st.clock - since.end < 8000; S.g.forEach(function (m) { prev.g.forEach(function (o) { if (o.id === m.id && o.cls === m.cls && o.nm === m.nm && (m.ex < o.ex || m.ex > o.ex && !fight)) bad = true; if (o.id === m.id && o.nm !== m.nm && S.chap === prev.chap && o.id === S.g[0].id) bad = true; }); });
    if (S.g.length && prev.g.length && S.chap === prev.chap && !S.g.some(function (m) { return prev.g.some(function (o) { return o.id === m.id; }); })) bad = true; return bad;
  }
  U.update = function (V, first) {
    if (!O) return; var S = O.read(V), now = U.now(); if (S.msg) S.msg = S.msg.split("\n").filter(function (l, i, a) { return l !== a[i - 1]; }).join("\n");      // 文が送られる途中は，同じ行が 2 つ見える
    var dt = lastNow ? Math.max(0, Math.min(1000, now - lastNow)) : 0; lastNow = now;
    if (first) from = true; if (!S.ok) { lost = title = true; return; }
    st.clock += dt; if (now - st.ld > 60000) { st.ld = now; dirty = true; }
    if (from || lost || !prev) { land(S, title); settle(S); lost = from = title = false; }      // title：題字や名前の画面を通ってきた（経験値 0 なら，新しい冒険）
    else if (jumped(S)) { if (++odd < 2) return; land(S); settle(S); }
    else { odd = 0; fight(S); party(S); purse(S); growth(S); walk(S); bingoState(S); odaiTick(S); raw = S; prev = S; checkpoint(S); }
    U.S = S; if (dirty && (urgent && now - savedAt > 400 || now - savedAt > 5000)) save(now);
  };

  // ---- ビンゴ ----
  // マス：{i, t 札の字, d 説明, l 0 はじめ／1 なかば／2 後半, g 印, e 出来事, f 条件}／{n 数の名, m いくつ}／{s 様子の条件}．msg:1 は，戦いの文が読めるときだけ
  var cellBy = {}, LINES = []; for (var a = 0; a < 5; a++) { LINES.push([0, 1, 2, 3, 4].map(function (k) { return a * 5 + k; }), [0, 1, 2, 3, 4].map(function (k) { return k * 5 + a; })); } LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  function shuffle(l) { for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
  function usable(c) { return (!c.msg || prev && prev.msg !== undefined) && !(c.s && prev && c.s(prev, st.c)); }
  U.deal = function (mode) {
    var by = [[], [], []], l, want = [[24, 0, 0], [12, 12, 0], [2, 12, 10]][mode]; O.cells.forEach(function (c) { if (usable(c)) by[c.l].push(c.i); }); by.forEach(shuffle);
    l = by[0].splice(0, want[0]).concat(by[1].splice(0, want[1]), by[2].splice(0, want[2])); [mode, 1, 0, 2].forEach(function (k) { if (k <= mode || mode === 0 && k < 2) while (l.length < 24 && by[k].length) l.push(by[k].shift()); }); shuffle(l); l.splice(12, 0, "free");
    st.bingo = { c: l, m: { 12: 1 }, base: copy(st.c), l: 0, mode: mode, n: (st.bingo ? st.bingo.n : 0) + 1 }; dirty = urgent = true;
  };
  function lines(m) { return LINES.filter(function (l) { return l.every(function (k) { return m[k]; }); }); }
  function stampCell(k) {
    var b = st.bingo, c = cellBy[b.c[k]]; if (b.m[k]) return; b.m[k] = 1; dirty = urgent = true; since.cell = k; K.kick("cell" + k); var l = lines(b.m).length, one = c.t.replace("\n", ""); DS.buzz(30);
    note("ビンゴ：" + one, "祝"); if (l > b.l) { b.l = l; cheer = { s: l >= 12 ? "全部 そろった！" : "ビンゴ！", n: l, t: 0 }; log("ビンゴが " + l + "列 そろった！", "祝", "g" + b.n + ":" + l, true); }
  }
  function bingoEvent(k, d) { var b = st.bingo; if (!b) return; b.c.forEach(function (id, i) { var c = cellBy[id]; if (!c || b.m[i]) return; if (c.e === k && (!c.f || c.f(d, prev, st.c)) || c.n && n(c.n) - (b.base[c.n] || 0) >= c.m) stampCell(i); }); }
  function bingoState(S) { var b = st.bingo; if (!b) { U.deal(st.set.mode); return; } if (!raw || raw.gold !== S.gold) return; b.c.forEach(function (id, i) { var c = cellBy[id]; if (c && !b.m[i] && c.s && c.s(S, st.c, b.base)) stampCell(i); }); }

  // ---- お題 ----
  // {i, t 札, d 説明, no:[してはいけない出来事], til 終わりの出来事, m 何回, f 満たすべき条件, step 歩数, min 分, man:1 自分で判定}
  var odaiBy = {}, spin = null;
  function odaiEvent(k, d) {
    var a = st.odai, o = a && odaiBy[a.i]; if (!o || a.s !== "run" || o.man) return; if (a.wait) { if (k === "end" || k === "wipe") a.wait = 0; return; } if (d.ran) return;
    if (k === "wipe" || (o.no || []).indexOf(k) >= 0) return finish(false);
    if (o.til === k) { var r = o.f ? o.f(d) : true; if (r === null || !r && o.soft) return; if (!r) return finish(false); a.p += o.sum ? d[o.sum] : 1; if (a.p >= (o.m || 1)) finish(true); }
  }
  function odaiTick(S) {
    var a = st.odai, o = a && odaiBy[a.i]; if (!o || a.s !== "run" || o.man) return; if (o.walk) { a.p = n("step") - (a.c.step || 0); if (a.p >= o.walk) return finish(true); }
    if (o.min && st.clock - a.t > o.min * 60000 || o.step && n("step") - (a.c.step || 0) > o.step) finish(false);
  }
  function finish(ok) { var a = st.odai, o = odaiBy[a.i], one = o.t.replace("\n", ""); a.s = ok ? "ok" : "ng"; add(ok ? "ook" : "ong"); K.kick("odai"); note(ok ? "お題 たっせい！" : "お題 しっぱい…", "題"); log((ok ? "お題 たっせい：" : "お題 しっぱい：") + one, "題"); }
  function turn() { var pool = shuffle(O.odai.filter(function (o) { return (!o.msg || prev && prev.msg !== undefined) && !(st.odai && st.odai.i === o.i); }).map(function (o) { return o.i; })).slice(0, 12); spin = { l: pool, w: Math.floor(Math.random() * 12), t: DS.tick, from: Math.random() * 6.28 }; }
  var SPIN = 56;
  function wheelAngle() { if (!spin) return 0; var q = Math.min(1, (DS.tick - spin.t) / SPIN), e = 1 - Math.pow(1 - q, 3), to = -(spin.w + 0.5) * Math.PI / 6 + Math.PI * 12; return spin.from + (to - spin.from) * e; }
  function spinning() { return !!spin && DS.tick - spin.t < SPIN; }
  function settleSpin() { if (!spin || spin.done || spinning()) return; spin.done = true; var o = odaiBy[spin.l[spin.w]]; st.odai = { i: o.i, n: (st.odai ? st.odai.n : 0) + 1, t: st.clock, p: 0, s: "run", c: copy(st.c), wait: B ? 1 : 0 }; mark = dirty = urgent = true; DS.buzz(60); K.kick("odai"); }

  // ---- お知らせ（下の細い帯）と，そろったときの祝い ----
  var notes = [], cheer = null; function note(s, seal) { if (st.set.note) notes.push({ s: s, p: seal, t: 0 }); if (notes.length > 4) notes.shift(); }
  U.over = function (inBattle) {
    var g = DS.g; settleSpin();
    if (cheer && !inBattle) {
      var c = cheer, t = c.t++, i, z = Math.min(1, t / 6), R = K.rnd(7); g.save(); g.beginPath(); g.rect(0, 0, 320, 214); g.clip(); g.fillStyle = "rgba(20,6,2,.72)"; g.fillRect(0, 0, 320, 214); g.translate(160, 100);
      for (i = 0; i < 16; i++) { g.save(); g.rotate(i * Math.PI / 8 + t * 0.02); g.fillStyle = i & 1 ? "rgba(255,216,90,.30)" : "rgba(255,120,60,.22)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(240, -34); g.lineTo(240, 34); g.fill(); g.restore(); }
      g.save(); g.scale(z, z); P.serif(c.s, 0, -44, c.s.length > 5 ? 38 : 58, "#fff2b0", "center", 300, "#a02008", 9); g.restore(); if (t > 5) P.serif(c.n + "列目！", 0, 26, 24, "#fff", "center", 280, "#5c1c08", 5);
      g.translate(-160, -100); for (i = 0; i < 60; i++) { var x = R() * 320, v = 1.4 + R() * 2.4, y = (R() * 240 + t * v) % 240 - 12; g.save(); g.translate(x + Math.sin(t * 0.1 + i) * 6, y); g.rotate(t * 0.12 + i); g.fillStyle = ["#ffd84a", "#ff6a4a", "#70c0ff", "#90e050", "#f8a0d8"][i % 5]; g.fillRect(-3, -1.8, 6, 3.6); g.restore(); }
      g.restore(); DS.hit("ut:cheer", 0, 0, 320, 214); if (t > 75) cheer = null;
    }
    if (notes.length && !cheer) { var q = notes[0], a = Math.min(1, q.t / 4, (42 - q.t) / 4), w; q.t++; w = Math.min(300, K.fitw(q.s, 13) + 46); g.save(); g.globalAlpha = Math.max(0, a); K.card(160 - w / 2, 189, w, 23, { c: "#fff4cc", c2: "#f0d488", line: "#8a5a1c", r: 11, key: "utn" }); seal(q.p, 160 - w / 2 + 15, 200.5, 8); K.fitx(q.s, 160 + 9, 193.4, 13, "#3a2210", "center", w - 40, true); g.restore(); if (q.t > 42) notes.shift(); }
  };
  // 丸い印（1 字）か，ゲームの絵
  var SEAL = { 始: "#1c6ca8", 上: "#c07800", 滅: "#7a1c40", 倒: "#6a5a54", 宿: "#4a58a8", 友: "#2f7a22", 得: "#b8860b", 買: "#8a5a28", 術: "#7034a0", 祝: "#c8281c", 題: "#0c7c74", 章: "#8c1c30", 着: "#2f7a22" };
  function seal(p, x, y, r, pale) {
    var g = DS.g; if (!SEAL[p]) { var z = K.size(p); if (z[0]) { var s = Math.min(r * 2.1 / z[0], r * 2.1 / z[1], 1); K.artc(p, x, y, s, pale ? { a: 0.4 } : null); return; } p = "着"; }
    g.save(); if (pale) g.globalAlpha = 0.45; g.fillStyle = SEAL[p]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = "rgba(255,240,200,.75)"; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, r - 1.4, 0, 7); g.stroke(); g.font = "900 " + r * 1.25 + "px 'Hiragino Mincho ProN','Noto Serif CJK JP',serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff6d8"; g.fillText(p, x, y + 0.4); g.restore(); g.textAlign = "left"; g.textBaseline = "top";
  }

  // ---- ページ ----
  function hm(ms, long) { var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return long ? (h ? h + "時間" : "") + m + "分" : h + ":" + DS.pad(m, 2, "0"); }
  // 札の字を 2 行に分ける（日本語は \n の所，訳したときは語の切れ目）
  function two(t) { var one = t.replace("\n", ""), e = DS.tr(one); if (DS.lang === "ja" || e === one) return t.split("\n"); var w = e.split(" "), a = w.shift(); while (w.length && a.length + w[0].length <= e.length * 0.55) a += " " + w.shift(); return w.length ? [a, w.join(" ")] : [a]; }
  var SUB = ["日誌", "きょう", "ビンゴ", "お題", "設定"], sure = "", sel = -1;
  function ask(k) { if (sure === k) { sure = ""; return true; } sure = k; return false; }
  U.draw = function () { P.cover(); SUB.forEach(function (s, i) { P.plate("ut:sub" + i, 3 + i * 63, 3, 61, 21, s, i === sub, 13); DS.hit("ut:sub" + i, i * 64, 0, 64, 26); }); if (!st) return; [drawLog, drawToday, drawBingo, drawOdai, drawSet][sub](); };
  function drawLog() {
    var l = st.log.slice().reverse(), per = 8, pages = Math.max(1, Math.ceil(l.length / per)); pageNo = Math.max(0, Math.min(pages - 1, pageNo)); P.page(4, 27, 312, 184, "utl", 27); P.serif("冒険の日誌", 12, 31, 15, C.red, "left", 100);
    K.fitx("遊んだ時間", 114, 34.5, 10, C.sub, "left", 52); K.num(hm(st.clock), 214, 33, 1.333, C.ink, { al: "right" }); P.plate("ut:lgp", 222, 30, 28, 18, "▲", false, 11); K.num(pageNo + 1 + "/" + pages, 267, 35, 1, C.ink, { al: "center" }); P.plate("ut:lgn", 284, 30, 28, 18, "▼", false, 11);
    if (!l.length) K.fitx("ゲームが始まると ここに 出来事を 書きとめます", 160, 110, 12, C.sub, "center", 290);
    l.slice(pageNo * per, pageNo * per + per).forEach(function (e, i) {
      var y = 51 + i * 19.8, c = e.x ? "#95866a" : e.b ? C.red : C.ink; if (e.b && !e.x) { K.rr(DS.g, 7, y, 306, 18.6, 3); DS.g.fillStyle = "rgba(255,214,90,.45)"; DS.g.fill(); } K.num(hm(e.t * 1000), 38, y + 6, 1, e.x ? c : C.sub, { al: "right" }); seal(e.p, 52, y + 9.4, 8, e.x); P.serif(e.s, 66, y + 2.4, 13.5, c, "left", e.x ? 180 : 244); if (e.x) K.fitx("↩ 時が もどった", 310, y + 5, 9, c, "right", 62); P.rule(9, y + 19, 302);
    });
  }
  // きょうの冒険（配信の終わりに見せる1枚）
  function since0(k) { return n(k) - (st.today.c[k] || 0); }
  function remark() {
    var w = since0("wipe"), k = since0("kill"), l = since0("lv"), h = st.hard; if (!k && !since0("step")) return "さあ，冒険に 出かけよう"; if (w >= 3) return "何度 たおれても 立ちあがった！"; if (h && h.low < 0.08) return "あと すこしで あぶなかった！"; if (l >= 5) return "ぐんぐん 強くなった 一日"; if (w) return "この くやしさは つぎに いかそう"; if (k >= 50) return "魔物たちが 道を あけはじめた"; if (since0("flee") >= 5) return "にげる勇気も 大事な 勇気"; if (l) return "すこし 強くなって 帰ってきた"; return "まずは よい 旅だち";
  }
  function drawToday() {
    var g = DS.g, d = new Date(st.today.d || U.now()), h = st.hard, i; P.page(4, 27, 312, 184, "utt", 41); g.strokeStyle = C.gold; g.lineWidth = 1; g.strokeRect(7.5, 30.5, 305, 177); P.serif("きょうの冒険", 14, 34, 20, C.red, "left", 150);
    K.num(d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(), 306, 34.4, 1, C.sub, { al: "right" }); K.fitx("遊んだ時間", 178, 46.4, 10, C.sub, "left", 52); P.serif(hm(st.clock - st.today.t, true), 306, 43.6, 14, C.ink, "right", 74); P.rule(12, 60.4, 296);
    [["たおした かず", since0("kill"), C.red], ["上がった レベル", since0("lv"), "#b06c00"], ["かせいだ ゴールド", since0("gin"), "#8a6000"], ["全滅", since0("wipe"), "#7a1c40"], ["にげた かず", since0("flee"), C.blue], ["あるいた ほすう", since0("step"), C.green]].forEach(function (r, i) { var x = 60 + i % 3 * 100, y = 64 + (i / 3 | 0) * 30; K.fitx(r[0], x, y, 10, C.sub, "center", 94); K.num(r[1], x, y + 12, r[1] > 99999 ? 1.333 : 1.667, r[2], { al: "center" }); if (i % 3) { g.fillStyle = C.line; g.fillRect(x - 50, y + 1, 0.7, 25); } }); P.rule(12, 124, 296);
    K.fitx("いちばん 苦しかった 戦い", 14, 127, 10.5, C.sub, "left", 140); K.well(12, 140, 74, 43, C.well || "#d2e4c0", 4);
    if (h) {
      var ms = h.f.slice(0, 2), w = 70 / ms.length; ms.forEach(function (q, i) { var f = O.foe(q[0]); K.artb(f.spr, 14 + w * (i + 0.5), 181, Math.min(K.fit(f.spr, w - 2, 39, 2), 2)); }); P.serif(P.kn(O.foe(h.f[0][0]).n) + (h.f[0][1] > 1 ? "×" + h.f[0][1] : "") + (h.f.length > 1 ? " ほか" : ""), 93, 141, 14, C.ink, "left", 212); K.fitx("のこり HP", 93, 163, 11, C.sub, "left", 54); K.num(h.hp + "/" + h.mhp, 152, 160.6, 1.667, C.red); K.fitx(P.kn(h.pl), 306, 163, 10, C.sub, "right", 88);
    } else { P.serif("？", 49, 149, 22, C.sub, "center", 40); K.fitx("戦いに 勝つと ここに 出ます", 93, 155, 12, C.sub, "left", 210); }
    P.serif(remark(), 14, 189, 13.5, "#8a1c0c", "left", 214); P.plate("ut:today", 238, 186, 72, 20, sure === "today" ? "もう一度 おす" : "数え直す", sure === "today", 11.5); i = st.rew - st.today.r; if (i > 0) K.fitx("時を もどした かず " + i, 306, 128, 9.5, C.sub, "right", 110);
  }
  function drawBingo() {
    var g = DS.g, b = st.bingo, done = {}, i; if (!b) { P.page(4, 27, 312, 184, "utb0", 9); K.fitx("ゲームが始まると カードを くばります", 160, 110, 13, C.sub, "center", 290); return; }
    lines(b.m).forEach(function (l) { l.forEach(function (k) { done[k] = 1; }); }); K.card(3, 27, 314, 153, { c: C.paper || "#ead9ae", c2: C.paper2 || "#dcc690", kind: "paper", r: 3, key: "utb" + (C.key || "") });
    for (i = 0; i < 25; i++) {
      var c = cellBy[b.c[i]], x = 5 + i % 5 * 62, y = 29 + (i / 5 | 0) * 30, m = b.m[i], t = c ? two(c.t) : ["", ""], z = t.length > 1 ? 11 : 13, k = K.t("cell" + i, 12); K.rr(g, x + 0.6, y + 0.6, 60.8, 28.6, 3); g.fillStyle = i === 12 ? "#c8281c" : m ? done[i] ? "#ffd24a" : "#ffe9a0" : "rgba(255,252,238,.72)"; g.fill(); g.strokeStyle = sel === i ? C.blue : m ? "#c07000" : C.line; g.lineWidth = sel === i ? 2 : m ? 1.3 : 0.8; g.stroke(); DS.hit("ut:cell" + i, x, y, 62, 30);
      if (i === 12) { P.serif("宴", x + 31, y + 3, 21, "#ffe9a0", "center", 50); continue; }
      if (m) { g.save(); g.translate(x + 31, y + 15); var s = k >= 0 ? 1 + (1 - k) * 1.5 : 1; g.scale(s, s); g.globalAlpha = 0.42; g.strokeStyle = "#d02010"; g.lineWidth = 2.6; g.beginPath(); g.ellipse(0, 0, 25, 12.6, -0.12, 0, 7); g.stroke(); g.restore(); }
      t.forEach(function (s, j) { K.fitx(s, x + 31, y + (t.length > 1 ? 3 + j * 12.2 : 8), z, m ? "#8a1c0c" : C.ink, "center", 58, true); });
    }
    var q = cellBy[b.c[sel]]; P.page(3, 182, 192, 30, "utbd", 15); if (q && sel !== 12) { K.wrap(q.d, 8, DS.sysW(q.d, 10) > 180 ? 184.4 : 190, 182, 10, C.ink, 12.6); if (q.n && !b.m[sel]) K.num(Math.max(0, n(q.n) - (b.base[q.n] || 0)) + "/" + q.m, 191, 202, 1, C.red, { al: "right" }); } else { K.fitx("そろった 列", 10, 191, 12, C.ink, "left", 66, true); K.num(lines(b.m).length, 98, 187.6, 2, C.red, { al: "right" }); K.fitx("マスを おすと 説明", 190, 192.6, 9.5, C.sub, "right", 84); }
    P.plate("ut:mode", 198, 183, 52, 28, ["はじめ", "なかば", "後半"][st.set.mode], false, 12); P.plate("ut:deal", 253, 183, 63, 28, sure === "deal" ? "もう一度 おす" : "くばる", sure === "deal", 13);
  }
  var WC = ["#c8402c", "#e8a020", "#2c7cc0", "#3c9440", "#8c48b0", "#d8682c"];
  function drawOdai() {
    var g = DS.g, sp = spinning(), a = st.odai, o = a && odaiBy[a.i], l = spin ? spin.l : O.odai.slice(0, 12).map(function (q) { return q.i; }), ang = wheelAngle(), cx = 88, cy = 120, i; settleSpin();
    K.put("utw", 0, 28, 176, 184, function (g) { g.fillStyle = K.rad(g, cx, cy - 28, 10, 96, ["rgba(255,220,130,.55)", "rgba(255,180,60,0)"]); g.fillRect(0, 0, 176, 184); g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = K.grad(g, 0, 10, 0, 180, ["#ffe9a0", "#b07818"]); g.beginPath(); g.arc(cx, cy - 28, 84, 0, 7); g.fill(); g.restore(); });
    g.save(); g.translate(cx, cy); g.rotate(ang); g.drawImage(K.tex("utwheel", 156, 156, function (g) {
      g.translate(78, 78); for (var i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); g.fillStyle = WC[i % 6]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 77, -Math.PI / 2, -Math.PI / 3); g.closePath(); g.fill(); g.strokeStyle = "#fff0c0"; g.lineWidth = 1.2; g.stroke(); g.rotate(Math.PI / 12); g.font = "900 19px 'Hiragino Mincho ProN','Noto Serif CJK JP',serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff8dc"; g.strokeStyle = "rgba(40,10,0,.6)"; g.lineWidth = 3; g.lineJoin = "round"; var s = "壱弐参四五六七八九拾宴運"[i]; g.strokeText(s, 0, -58); g.fillText(s, 0, -58); g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.arc(0, -36, 3, 0, 7); g.fill(); g.restore(); }
    }), -78, -78, 156, 156); g.restore();
    g.save(); g.translate(cx, cy); g.fillStyle = K.rad(g, -3, -4, 2, 20, ["#fff6c8", "#c88418"]); g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.strokeStyle = "#6a3408"; g.lineWidth = 1.4; g.stroke(); K.star(0, 0, 10, "#c8281c", ang); for (i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6 + ang); g.fillStyle = "#fff6d0"; g.beginPath(); g.arc(0, -80.4, 2.3, 0, 7); g.fill(); g.restore(); } g.restore();
    var tick = sp ? Math.abs(Math.sin(ang * 6)) * 0.35 : 0; g.save(); g.translate(cx, 34); g.rotate(-tick); g.fillStyle = "#e02818"; g.strokeStyle = "#fff6d0"; g.lineWidth = 1.8; g.lineJoin = "round"; g.beginPath(); g.moveTo(0, 17); g.lineTo(-8.6, -4); g.lineTo(8.6, -4); g.closePath(); g.fill(); g.stroke(); g.restore();
    // 右：いま矢印の下にあるお題（回っている間は次々に変わる）／決まったお題
    P.page(180, 28, 137, 140, "uto", 33); var now = l[((Math.floor(-ang / (Math.PI / 6)) % 12) + 12) % 12], v = sp ? odaiBy[now] : o, fl = K.t("odai", 10);
    if (sp || !o) { K.tag(sp ? "なにが 出るかな" : "お題ルーレット", 188, 34, { w: 121, z: 11, bg: C.btn || "#a02818" }); if (v || sp) two(v.t).forEach(function (s, i, l) { P.serif(s, 248, 74 + i * 26 + (l.length < 2 ? 12 : 0), 20, sp ? C.sub : C.ink, "center", 126); }); else { K.wrap("回すと 縛りの お題が 出ます．守れたかは できるだけ 自動で 見張ります．ゲームには 何も 書きこみません．", 188, 60, 122, 11.5, C.ink, 16); } }
    else {
      var ok = a.s === "ok", ng = a.s === "ng"; K.tag(ok ? "たっせい！" : ng ? "しっぱい…" : o.man ? "自分で 判定" : a.wait ? "つぎの 戦いから" : "見張り中", 188, 34, { w: 121, z: 12, bg: ok ? "#2f7a22" : ng ? "#6a5a54" : o.man ? "#7034a0" : "#0c7c74" }); two(v.t).forEach(function (s, i, l) { P.serif(s, 248, 56 + i * 24 + (l.length < 2 ? 12 : 0), 19 + (fl >= 0 ? (1 - fl) * 5 : 0), ng ? C.sub : C.red, "center", 126); }); P.rule(188, 107, 121); K.wrap(o.d, 188, 111, 122, 10.5, C.ink, 13.6);
      if (a.s === "run" && !o.man) { var mx = o.walk || (o.sum || (o.m || 1) > 1 ? o.m : 0), rest = o.min ? "のこり " + Math.max(0, Math.ceil(o.min - (st.clock - a.t) / 60000)) + "分" : o.step ? "のこり " + Math.max(0, o.step - (n("step") - (a.c.step || 0))) + "歩" : ""; if (mx) K.num(Math.min(a.p, mx) + "/" + mx, 309, 151, 1.333, C.red, { al: "right" }); if (rest) K.fitx(rest, 188, 152, 11, C.sub, "left", 74, true); }
    }
    if (o && a.s === "run" && o.man && !sp) { K.btn("ut:man1", 180, 173, 66, 38, "できた", true, { on: "#d8f0a0", on2: "#8cc040", line: "#2c5a10", z: 15 }); K.btn("ut:man0", 250, 173, 67, 38, "むり…", true, { on: "#e8dccc", on2: "#b8a890", line: "#5a4a38", z: 15 }); }
    else { var pl = !sp && (!o || a.s !== "run") && K.pulse(16) > 0.5; K.btn("ut:spin", 180, 173, 137, 38, sp ? "……" : o && a.s === "run" ? sure === "spin" ? "もう一度 おすと 回る" : "回し直す" : "まわす！", !sp, { on: pl ? "#fff0b0" : "#ffe08a", on2: "#e09a20", line: "#7a3a08", z: 19 }); }
  }
  function drawSet() {
    var l = [["spoil", "先の ことを ふせる", "まだ 行っていない場所の 名前，洞窟の 地図，出会っていない敵，攻略の手がかりを 出しません"], O.pw ? ["pw", "じゅもんを ふせる", "控えた じゅもんを かくし，紙に ふれている間だけ 見せます（上の画面の 文字は かくせません）"] : null, ["note", "お知らせを 出す", "ビンゴや お題が 進んだとき，下に 短い帯を 出します"]].filter(Boolean); P.page(4, 27, 312, 184, "uts", 51);
    l.forEach(function (r, i) { var y = 32 + i * 46, on = st.set[r[0]]; P.serif(r[1], 14, y + 1, 15, C.ink, "left", 190); K.wrap(r[2], 14, y + 19, 214, 9.6, C.sub, 12.2); toggle("ut:set:" + r[0], 238, y + 6, on); P.rule(12, y + 44.4, 296); });
    P.plate("ut:wipe", 206, 184, 104, 23, sure === "wipe" ? "もう一度 おすと 消える" : "日誌を 白紙に", sure === "wipe", 11.5); K.fitx("途中保存を 読むと 数も その時へ もどります", 14, 190, 10, C.sub, "left", 186);
  }
  function toggle(id, x, y, on) { var g = DS.g; K.rr(g, x, y, 68, 30, 15); g.fillStyle = on ? "#2f8f3c" : "#8a7c68"; g.fill(); g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; g.stroke(); g.fillStyle = "#fffdf0"; g.beginPath(); g.arc(on ? x + 53 : x + 15, y + 15, 12, 0, 7); g.fill(); K.fitx(on ? "オン" : "オフ", on ? x + 24 : x + 43, y + 8, 13, "#fff", "center", 34, true); DS.hit(id, x - 8, y - 6, 84, 42); }

  // ---- 押したとき ----
  U.tap = function (id) {
    if (!id || id.indexOf("ut:") !== 0) { sure = ""; return false; } id = id.slice(3); var was = sure; if (id === "cheer") { cheer = null; return true; } if (id === "peek") { U.open = U.now(); return true; }
    if (["today", "deal", "spin", "wipe"].indexOf(id) < 0) sure = "";
    if (id.indexOf("sub") === 0) { sub = +id.slice(3); sel = -1; } else if (id === "lgp") pageNo = Math.max(0, pageNo - 1); else if (id === "lgn") pageNo++;
    else if (id.indexOf("cell") === 0) sel = sel === +id.slice(4) ? -1 : +id.slice(4);
    else if (id === "mode") { st.set.mode = (st.set.mode + 1) % 3; dirty = urgent = true; note("つぎに くばる カードから 変わります", "祝"); }
    else if (id === "deal") { if (prev && (!st.bingo || Object.keys(st.bingo.m).length < 2 || ask("deal"))) { U.deal(st.set.mode); sel = -1; } }
    else if (id === "spin") { if (!spinning() && O.odai.length) { if (!st.odai || st.odai.s !== "run" || ask("spin")) turn(); } }
    else if (id === "man1" || id === "man0") { if (st.odai && st.odai.s === "run") finish(id === "man1"); }
    else if (id === "today") { if (ask("today")) { st.today = { t: st.clock, d: U.now(), c: copy(st.c), r: st.rew }; st.hard = null; mark = dirty = urgent = true; note("きょうの冒険を はじめから 数えます", "始"); } }
    else if (id === "wipe") { if (ask("wipe")) { var s = st.set, v = st.vis; st = fresh(); st.set = s; st.vis = v; st.today.d = U.now(); ring.clear(); notes = []; cheer = spin = null; if (prev) { lost = true; } dirty = urgent = true; } }
    else if (id.indexOf("set:") === 0) { var k = id.slice(4); st.set[k] = !st.set[k]; dirty = urgent = true; }
    if (was && sure === was && was !== id) sure = ""; if (dirty && urgent) save(U.now()); return true;
  };

  // ---- 伏せる ----
  U.open = 0; function shut() { U.open = 0; } ["pointerup", "pointercancel", "blur"].forEach(function (e) { addEventListener(e, shut); });
  U.seen = function (v) { if (st && !st.vis[v]) { st.vis[v] = 1; dirty = true; } };
  U.spoil = function () { return !!st && st.set.spoil; };
  U.hides = function (v) { return U.spoil() && !st.vis[v]; };
  U.pwShut = function () { return !!st && st.set.pw && !(U.open && U.now() - U.open < 20000); };
  // 伏せた紙：x, y, w, h に，とじたしるしと案内を描く．touch なら，ふれている間だけ開く
  U.lid = function (x, y, w, h, s, touch) { var g = DS.g; K.card(x, y, w, h, { kind: "cloth", c: "#8c2438", c2: "#6c1428", z: 9, a: 0.5, r: 4, key: "lid", line: "#e8c070" }); g.fillStyle = "rgba(255,240,200,.16)"; g.fillRect(x + w / 2 - 9, y + 1, 18, h - 2); g.fillStyle = K.rad(g, x + w / 2 - 3, y + h * 0.36 - 3, 1, 16, ["#ff7050", "#a01008"]); g.beginPath(); g.arc(x + w / 2, y + h * 0.36, Math.min(15, h * 0.24), 0, 7); g.fill(); P.serif("封", x + w / 2, y + h * 0.36 - 8.6, 16, "#ffe8c0", "center", 20); K.card(x + w / 2 - Math.min(w - 20, 250) / 2, y + h * 0.66, Math.min(w - 20, 250), 20, { c: "#fff4d8", c2: "#ecd6a4", r: 3, key: "lidt" }); K.fitx(s, x + w / 2, y + h * 0.66 + 4, 12, "#3a2210", "center", Math.min(w - 30, 240), true); if (touch) DS.hit("ut:peek", x, y, w, h); };

  U.start = function (o) {
    O = o; P = o.parts; C = P.C; O.boss = o.boss || {}; O.slime = o.slime || {}; O.gear = o.gear || function () { return false; }; O.key_ = o.keyItem || function () { return false; }; O.cells.forEach(function (c) { cellBy[c.i] = c; }); O.odai.forEach(function (q) { odaiBy[q.i] = q; });
    var d = DS.load(o.key, null), f = fresh(), k; st = d && d.v === 1 ? d : f; for (k in f) if (st[k] === undefined) st[k] = f[k]; for (k in f.set) if (st.set[k] === undefined) st.set[k] = f.set[k]; if (!st.today.d) st.today.d = U.now();
    if (st.bingo && st.bingo.c.some(function (i) { return i !== "free" && !cellBy[i]; })) st.bingo = null; if (st.odai && !odaiBy[st.odai.i]) st.odai = null; sub = +(DS.q.get("sub") || 0); sel = +(DS.q.get("cell") || -1);
  };
  U.dbg = function () { return { st: st, battle: B, prev: prev, notes: notes.map(function (q) { return q.s; }), cheer: cheer, spin: spin, sub: sub }; };
  U.play = function (k, d) { emit(k, d); };      // 試験用
  return U;
})();
