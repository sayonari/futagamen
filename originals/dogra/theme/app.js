/* 下画面の中心：場面を見分けて画面を替える．指の動き，本体への頼み事，覚えておく物 */
(function () {
  "use strict";
  var K = window.K, C = K.C, D = window.DGD, W = window.VIEWS, M = D.mode, V = null, A = window.App = { S: 3, far: 0, farOff: 0, have: {}, wi: null, room: "", scene: "off", view: null, pop: null, wait: null, V: {}, perf: { u: [], d: [], p: [] } };
  var back = null, old = null, dirty = true, trans = 0, fast = 0, raf = 0, ptr = null, cv, toast = null, tabs = { walk: "zu", talk: "hon" }, over = null, sceneAt = 0, cand = null, big = 0, prev = {}, saveAt = 0, keys = "", tabHit = [], popHit = [], popR = [22, 10, 276, 202];
  var NAMES = [["hon", "本"], ["techo", "手帳"], ["hito", "人"], ["ni", "荷"], ["zu", "図"], ["tatakai", "戦い"]], AUTO = { pick: "techo", battle: "tatakai", read: "hon", dark: "e", title: "hyoshi", off: "hyoshi" }, CAP = [3401, 205, 454, 742, 888, 919, 919, 1254, 1364, 1364, 1694, 2134, 2134, 2648, 3099, 3211, 3401];      // 物語の段（本体の step）ごとの，原文の終わりの行．これより先の行が話に出ても，封は解かない
  A.mark = function () { dirty = true; }; A.run = function (ms) { var t = performance.now() + ms; if (t > fast) fast = t; if (!raf) raf = requestAnimationFrame(loop); };
  var lastF = 0; function loop(t) { raf = 0; if (t - lastF > 24) { lastF = t; DS.redraw(); } if (performance.now() < fast) raf = requestAnimationFrame(loop); }
  K.onload = function () { W.hon.flush(); dirty = true; if (W.e) W.e.q = null; };
  var RO = {}; D.rooms.rooms.forEach(function (r) { RO[r.id] = r; }); D.rooms.sheets.forEach(function (s) { s.rooms.forEach(function (r) { r.sheet = s; RO[r.id] = r; }); }); A.RO = RO;
  A.text = function (t) { return D.text[t] || ""; }; A.roomName = function (id) { var r = RO[id]; if (!r) return "図に無い所"; var n = r.name; (r.names || []).forEach(function (q) { if (q[0] <= Math.max(A.far, 46)) n = q[1]; }); return n; };
  A.known = function (r) { return r.line && r.line <= Math.max(A.far, 46) || !!A.seen[r.id] || r.rm !== undefined && V && V.n_see && (V.n_see[r.rm >> 3] >> (r.rm & 7) & 1) === 1; }; A.seen = {};
  A.toast = function (s) { toast = { s: s, t: performance.now() }; dirty = true; }; A.popup = function (p) { A.pop = p; dirty = true; };
  A.save = function () { saveAt = performance.now() + 400; };
  function store() { var b = W.hon, m = W.techo; saveAt = 0; DS.save("dogra", { far: A.far, farOff: A.farOff, follow: b.follow, away: b.away, cur: b.cur, marks: b.marks, opened: b.opened, all: b.all, ties: m.ties, order: m.order, seen: A.seen, tabs: tabs }); }
  function restore() { var o = DS.load("dogra", null), b = W.hon, m = W.techo; if (!o) return; A.far = o.far || 0; A.farOff = o.farOff || 0; b.away = !!o.away; b.cur = o.cur || 0; b.marks = o.marks || []; b.opened = o.opened || {}; b.all = !!o.all; m.ties = (o.ties || []).filter(function (e) { return D.cards[e[0]] && D.cards[e[1]]; }); m.order = o.order || []; A.seen = o.seen || {}; tabs = o.tabs || tabs; }

  // ---- 本体へ書く：番地は data.js（layout.json から自動で作った表）だけを使う
  A.put16 = function (l) { var w = []; l.forEach(function (e) { var a = D.at[e[0]]; w.push([a, e[1] & 255], [a + 1, e[1] >> 8 & 255]); }); DS.writes(w); };
  A.free = function () { return A.scene === "walk" && V && V.fld_on && !V.talk_on && !V.ds_mode && !V.hero; };      // 歩いている時だけ，荷に手を出せる
  var seq = 1 + Math.floor(Math.random() * 60000);
  A.cmd = function (c, a, b) { if (A.wait || !A.free()) { A.toast("いまは，渡せない"); return false; } seq = seq % 65000 + 1; A.wait = { q: seq, c: c, t: performance.now() }; A.put16([["ds_a", a], ["ds_b", b], ["ds_seq", seq], ["ds_cmd", c]]); dirty = true; return true; };
  function ack() { var w = A.wait; if (!w) return; if (V.ds_ack === w.q) { A.wait = null; var ok = V.ds_res === M.DR_OK; if (ok) { DS.buzz(14); if (w.c === M.DC_USE) A.toast("使った"); if (w.c === M.DC_PUT) A.toast("足もとに置いた"); if (w.c === M.DC_TAKE) A.toast("拾った"); } else A.toast(V.ds_res === M.DR_NONEED ? "いまは，使わなくてよい" : "それは，できない"); big = 0; dirty = true; } else if (performance.now() - w.t > 900) { A.put16([["ds_cmd", 0]]); A.wait = null; A.toast("いまは，渡せない"); dirty = true; } }

  // ---- 大きな表は，要るときだけ読む
  function readBig(first) {
    DS.read(D.at.have, 512, function (a) { if (!a) return; var l = [], i; A.have = {}; for (i = 0; i < D.cards.length; i++) if (a[i]) { A.have[i] = a[i]; l.push(i); } W.techo.gain(l, first); if (A.view === W.tatakai) dirty = true; A.save(); });
    if (V.pk_use && A.scene === "pick") DS.read(D.at.pk_ok, 512, function (a) { var k = a ? Array.prototype.join.call(a, "") : ""; if (k !== A.pkK) { A.pkK = k; A.pk = a; dirty = true; } }); else if (A.pk) { A.pk = null; A.pkK = ""; dirty = true; }
    var ns = ["wi_it", "wi_rm", "wi_x", "wi_y"], lo = Math.min.apply(null, ns.map(function (n) { return D.at[n]; })), hi = Math.max.apply(null, ns.map(function (n) { return D.at[n] + 48 * D.len[n]; })); DS.read(lo, hi - lo, function (a) { if (!a) return; var o = [], i, k = ""; for (i = 0; i < 48; i++) o.push(ns.map(function (n) { var p = D.at[n] - lo + i * D.len[n]; return D.len[n] === 2 ? a[p] | a[p + 1] << 8 : a[p]; })); k = o.join(); if (k !== A.wiK) { A.wiK = k; A.wi = o; dirty = true; } });
  }
  function w16(a) { var o = []; for (var i = 0; i + 1 < a.length; i += 2) o.push(a[i] | a[i + 1] << 8); return o; }

  // ---- 場面を見分ける
  function look() { var m = V.ds_mode; if (m === M.DM_TITLE) return "title"; if (m >= 10) return window.SP[m] ? "sp" : "dark"; if (m === M.DM_DEMO) return V.talk_on ? "talk" : "dark"; if (m === M.DM_READ) return "read"; if (m === M.DM_PICK) return "pick"; if (m === M.DM_BATTLE) return "battle"; if (m === M.DM_MENU) return A.scene === "pick" ? "walk" : "stay"; if (V.talk_on) return A.scene === "talk" || D.hit[V.txt_id] || !V.fld_on ? "talk" : "stay";      /* 本作の言葉だけの時（拾った，など）は，画面を替えない */ if (V.fld_on) return "walk"; return V.chap || V.play_t ? "dark" : "title"; }
  function setScene(s) { if (s === A.scene && (s !== "sp" || A.spm === V.ds_mode)) return; if (A.scene === "title" && V) { var hb = W.hon; hb.away = false; hb.follow = true; A.far = A.farOff = 0; hb.opened = {}; hb.flush(); prev.src_line = -1; A.save(); } A.scene = s; A.spm = V.ds_mode; over = null; A.pop = null; show(); }
  function want() { if (A.scene === "sp") return window.SP[V.ds_mode]; if (over) return W[over]; return W[tabs[A.scene] || AUTO[A.scene] || "hon"] || W.hon; }
  function show() { var v = want(); if (!v || v === A.view) { dirty = true; return; } if (A.view && back) snap(); A.view = v; if (v.enter) v.enter(); dirty = true; if (v === W.ni || v === W.zu || v === W.techo) big = 0; }
  A.go = function (id) { if (tabs[A.scene]) { tabs[A.scene] = id; A.save(); } else over = id; A.pop = null; show(); dirty = true; };
  function snap() { if (!old) old = document.createElement("canvas"); if (old.width !== cv.width) { old.width = cv.width; old.height = cv.height; } old.getContext("2d").drawImage(cv, 0, 0); trans = performance.now(); A.run(420); }

  function near(list, off) { var b = null, i; for (i = 0; i < list.length; i += 2) { var d = list[i] - off; if (d < -1500 || d > 5000) continue; if (!b || Math.abs(d) < Math.abs(b[0] - off)) b = [list[i], list[i + 1]]; } if (!b) for (i = 0; i < list.length; i += 2) if (list[i + 1] >= 12 && list[i] <= W.hon.lineOff(A.far) && (!b || Math.abs(list[i] - off) < Math.abs(b[0] - off))) b = [list[i], list[i + 1]]; return b; }      // 近くに無ければ，前に読んだ所の同じ文（思い出しの台詞．12 字以上だけ）
  function chase() {      // いまの台詞と行 → 本の場所
    var b = W.hon, l = V.src_line, cap = CAP[V.step] || 3401, lo = V.step > 1 && V.step < 17 ? CAP[V.step - 1] : 0; if (l < 25 || l > 3401) return; if (V.loops) cap = 3401; if (lo > A.far && A.scene !== "read") { A.far = lo; A.save(); b.flush(); } var base = b.lineOff(l), hits = [], h = V.talk_on && A.scene !== "read" ? D.hit[V.txt_id] : null, last = base; if (h) h.forEach(function (f) { var q = near(f, last); if (q) { hits.push(q); last = q[0]; } });
    if (A.scene !== "read" && (V.talk_on || V.fld_on)) { var end = hits.length ? hits[hits.length - 1][0] : 0; if (Math.min(l, cap) > A.far) { A.far = Math.min(l, cap); A.save(); b.flush(); } if (end > A.farOff && b.offLine(end) <= cap) { A.farOff = end; A.save(); if (b.offLine(end) > A.far) A.far = b.offLine(end); } }
    if (!hits.length && b.target !== null && l === prev.src_line && A.scene !== "read") return;      // 原文に無い言葉（本作の言葉）の間は，頁を動かさない
    b.ahead = l > cap && !hits.length; if (b.ahead && b.sealed(b.spreadOf(base)) && A.scene !== "read") { dirty = true; return; }      // この場面のもとが，まだ先の頁にある
    b.setHit(hits); b.target = hits.length ? hits[0][0] : base; if (b.follow && (!b.away || A.scene === "read") && !ptr) b.goto(b.spreadOf(b.target)); dirty = true;
  }
  function update(v, first) {
    var t0 = performance.now(); V = A.V = {}; for (var k in v) V[k] = v[k]; ["ds_k", "me", "hp", "hpm", "nen", "nenm", "lv", "bag", "grp", "g_fn", "g_x", "g_y", "ob_x", "ob_y"].forEach(function (n) { V[n] = w16(v[n] || []); });
    if (first) { prev = {}; big = 0; A.wait = null; A.wiK = ""; } var r = V.fld_on ? D.art[V.fld_room] || "?" : A.room; if (r !== A.room) { A.room = r; if (!A.seen[r]) { A.seen[r] = 1; A.save(); } big = 0; dirty = true; }
    if (V.ncard !== prev.ncard || --big < 0) { if (V.ncard !== prev.ncard || A.view === W.ni || A.view === W.zu || big < 0) readBig(first || prev.ncard === undefined); big = A.view === W.ni || A.view === W.zu ? 15 : 60; }
    ack(); var s = look(); if (s !== "stay") { if (s !== cand) { cand = s; sceneAt = t0; } var d = s === "walk" && A.scene === "talk" ? 1300 : s === "dark" ? V.ds_mode === M.DM_DEMO ? 200 : A.scene === "walk" ? 2600 : 900 : s === "title" ? 400 : 0; if (first || t0 - sceneAt >= d) { if (!ptr || s === "battle" || s === "sp" || s === "pick") setScene(s); } }
    if (V.src_line !== prev.src_line || V.txt_id !== prev.txt_id || V.talk_on !== prev.talk_on || A.scene !== prev.scene) { if (V.talk_on || V.src_line !== prev.src_line || first) chase(); }
    var ck = V.ds_kn && V.ds_kn <= 8 ? [V.ds_kn, V.ds_kq, V.ds_k, V.ds_kf].join() : ""; if (ck !== A.ck) { A.ck = ck; A.ch = ck ? { n: V.ds_kn, q: V.ds_kq, k: V.ds_k.slice(), f: V.ds_kf } : null; if (ck) { A.pop = null; W.hon.finish(); } dirty = true; } if (A.ch && V.ds_kt) { A.ch.t = V.ds_kt; dirty = true; } if (V.cur_on) A.curT = t0;
    if (A.view === W.tatakai) W.tatakai.sync(V); if (A.view && A.view.update) A.view.update(V);
    var q = A.view === W.tatakai ? W.tatakai.key() : A.view === W.ni ? [A.free(), V.me, V.hp, V.hpm, V.nen, V.nenm, V.bag, V.grp, V.cur_grp, V.g_fn, A.scene, V.hero, W.ni.near()].join() : A.view === W.zu ? [V.me, V.grp, V.cur_grp, V.g_fn, V.g_x, V.hero, V.n_see, V.c8_hud && V.c8_min, V.c8_mitate].join() : A.view === W.hyoshi ? [V.ti_sel, V.loops].join() : A.view === W.techo ? [V.ds_p0, V.ds_q].join() : A.view === W.hito ? A.far : ""; if (q !== keys) { keys = q; dirty = true; }
    prev = { ncard: V.ncard, src_line: V.src_line, txt_id: V.txt_id, talk_on: V.talk_on, scene: A.scene }; if (saveAt && t0 > saveAt) store(); if (toast && t0 - toast.t > 1900) { toast = null; dirty = true; }
    log(A.perf.u, performance.now() - t0);
  }
  // 拍を合わせる画面むけ：まとめて届く値は少し古いので，1つの変数だけをその場で読む（cb(値, 読めた時刻)）．LEAD＝押してから本体に届くまで（ミリ秒）．絵をこれだけ先へ進めておく
  A.LEAD = /Android/.test(navigator.userAgent) ? 44 : 16; var fr = 0; A.fresh = function (n, cb) { var t = performance.now(); if (t - fr < 70) return; fr = t; DS.read(D.at[n], 2, function (a) { if (a) cb(a[0] | a[1] << 8, performance.now()); }); };
  function log(a, v) { a.push(v); if (a.length > 400) a.shift(); }

  // ---- 描く：止まっている物は裏の紙（back）に1回だけ描き，動く所だけを毎回写して重ねる
  var BC = {};
  function bar(g) {      // 見出しは，形ごとに1回だけ描いて覚えておく
    var k = [A.view.id, A.scene === "battle", A.S, K.img("note.jpg") ? 1 : 0].join(), e = BC[k]; if (!e) { e = BC[k] = { c: document.createElement("canvas") }; e.c.width = 320 * A.S; e.c.height = 26 * A.S; var q = e.c.getContext("2d"); q.scale(A.S, A.S); q.translate(0, -214); bar0(q); e.h = tabHit; } tabHit = e.h; g.drawImage(e.c, 0, 214, 320, 26);
  }
  function bar0(g) {
    tabHit = []; if (A.view === W.hyoshi) return; var L = NAMES.filter(function (n) { return n[0] !== "tatakai" || A.scene === "battle"; }), w = 312 / L.length; g.fillStyle = "#120a07"; g.fillRect(0, 218, 320, 22); g.fillStyle = "#4a2f1c"; g.fillRect(0, 218, 320, 0.8);
    L.forEach(function (n, i) { var x = 4 + i * w, on = A.view === W[n[0]]; K.slip(g, x + 1.5, on ? 216.5 : 220.5, w - 3, 30, { t: on ? "#f4e9ce" : "#b49f78", j: 0.4, s: on ? 2 : 0, seed: 60 + i }); K.h(g, n[1], x + w / 2, on ? 221.5 : 224.5, 12, on ? C.deep : "#3a2a1e", "center", 800); if (on) { g.fillStyle = C.red; g.fillRect(x + 6, 218, w - 12, 1.6); } tabHit.push([[x, 214, w, 26], n[0]]); });
  }
  function popup(g) {
    popHit = []; var p = A.pop; if (!p) return; g.fillStyle = "rgba(14,7,4,.55)"; g.fillRect(0, 0, 320, 240); var cols = K.wrap(p.body, Math.floor(142 / (11.2 * 1.1))).length, w = Math.max(p.pic ? 276 : 176, p.btns.length * 82 + 24, 84 + cols * 17.6 + (p.face ? 50 : 0)), x, y = 10, h = 202; w = Math.min(276, w); x = 160 - w / 2; popR = [x, y, w, h]; K.slip(g, x, y, w, h, { t: "#f2e7cb", seed: 77, j: 1.6, s: 4 }); g.strokeStyle = "rgba(124,29,18,.55)"; g.lineWidth = 0.7; g.strokeRect(x + 5, y + 5, w - 10, h - 10); var rx = x + w - 20, tl = K.cells(K.T(p.title)).length, z = tl > 11 ? 12 : 14.5; K.v(g, p.title, rx, y + 13, z, C.ink, { max: 146, w: 800 }); rx -= 17; if (p.who) { K.v(g, p.who, rx, y + 15, 8.6, p.wc || C.red, { max: 142, w: 700 }); rx -= 18; } else rx -= 4;
    var im = p.pic && K.img(p.pic + ".webp"); if (im) { var iw = 128, ih = iw * im.naturalHeight / im.naturalWidth, q = Math.min(96, ih); g.fillStyle = "#1a100a"; g.fillRect(x + 14, y + 16, iw + 4, q + 4); g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * q / ih, x + 16, y + 18, iw, q); }
    if (p.face) K.face(g, p.face, x + 36, y + 38, 20); K.vw(g, p.body, rx, y + 15, 11.2, 142, 17.6, C.ink, { cols: im ? 5 : p.face ? 9 : 12 }); if (p.note) K.hw(g, p.note, x + 16, y + 146, 8.2, 150, 10, C.red, 700, 2);
    var n = p.btns.length, bw = Math.min(84, (w - 24) / n - 6); p.btns.forEach(function (b, i) { var r = [x + w - 12 - (n - i) * (bw + 6) + 3, y + h - 34, bw, 24]; K.btn(g, b[0], r[0], r[1], r[2], r[3], { on: i === 0 && n > 1, z: 10.4, seed: i + 3 }); popHit.push([r, b[1]]); });
  }
  // ---- 選択：本体の ask・grab・tray が出ている間，どの画面の上にも紙で出す．触ると決まる
  var chHit = [];
  function choice(g) {
    chHit = []; var c = A.ch, q = A.text(c.q).replace(/[\n\f]/g, ""), L = [], i; if (c.f === 1) { (A.text(c.q).replace(/\n/g, "").match(/\[[^\]]*\]/g) || []).forEach(function (w, i) { L.push([w.slice(1, -1), c.k[0] >> i & 1]); }); q = "言葉を，一つつかむ"; } else for (i = 0; i < c.n; i++) L.push([A.text(c.k[i]).replace(/\n/g, ""), 0]); var n = L.length, two = c.f === 2 || n > 4, h = two ? 30 : 23, rows = two ? Math.ceil(n / 2) : n, H = rows * h + 24, y = 214 - H;
    g.fillStyle = "rgba(14,7,4,.42)"; g.fillRect(0, y - 8, 320, 226 - y); K.slip(g, 10, y - 4, 300, H + 4, { t: "#e6d6b2", seed: 88, j: 1.4, s: 3 }); K.hw(g, q, 20, y, 9.2, 282, 10.4, C.deep, 700, c.f === 2 ? 3 : 1); if (c.f === 2) { h = 24; }
    if (c.t) { g.fillStyle = "rgba(60,30,20,.25)"; g.fillRect(20, y + 13, 280, 2.6); g.fillStyle = C.red; g.fillRect(20, y + 13, 280 * Math.min(1, V.ds_kt / 170), 2.6); }
    L.forEach(function (o, i) { var r = two ? [16 + (i & 1) * 146, 214 - (rows - (i >> 1)) * h - 3, 142, h - 4] : [18, y + 17 + i * h, 284, h - 3]; K.slip(g, r[0], r[1], r[2], r[3], { t: o[1] ? "#a99a7c" : "#f6ecd2", seed: 90 + i, j: 0.6, s: 1.4 }); K.h(g, o[0], r[0] + r[2] / 2, r[1] + (r[3] - 10.6) / 2, 10.6, o[1] ? "#75674f" : C.ink, "center", 700, r[2] - 8); if (!o[1]) chHit.push([r, i]); });
  }
  function draw(g) {
    var now = performance.now(), v = A.view; if (!v) return; if (A.S !== cv.width / 320 || !back) { A.S = cv.width / 320; W.hon.flush(); back = document.createElement("canvas"); back.width = cv.width; back.height = cv.height; dirty = true; old = null; trans = 0; } g.imageSmoothingEnabled = true; var S = A.S;
    if (dirty) {
      dirty = false; var b = back.getContext("2d"); b.setTransform(S, 0, 0, S, 0, 0); b.imageSmoothingEnabled = true; v.paint(b); bar(b); if (A.pop || A.ch) { if (v.over) { v.q = null; v.over(b, now, true); } if (A.pop) popup(b); else choice(b); } if (toast) { K.font(b, 9.6, 700); var tw = b.measureText(K.T(toast.s)).width + 22; K.slip(b, 160 - tw / 2, 194, tw, 18, { t: "#3a2a20", seed: 15, tint: 0, tex: 0.12 }); K.h(b, toast.s, 160, 198, 9.6, "#f6e6c4", "center", 700); }
      if (!trans) { g.drawImage(back, 0, 0, 320, 240); if (!A.pop && !A.ch && v.over) { v.q = null; v.over(g, now, true); } } log(A.perf.p, performance.now() - now); if (!trans) return;
    }
    if (trans) {      // 墨がにじむように，前の画面から替わる
      var t = (now - trans) / 360; if (t >= 1) { trans = 0; g.drawImage(back, 0, 0, 320, 240); if (!A.pop && !A.ch && v.over) { v.q = null; v.over(g, now, true); } return; } g.drawImage(old, 0, 0, 320, 240); g.save(); g.beginPath(); BL.forEach(function (q) { var r = Math.max(0, t * 1.25 - q[2]) * q[3]; if (r <= 0) return; for (var i = 0; i <= 18; i++) { var a = i / 18 * Math.PI * 2, z = r * (1 + 0.10 * Math.sin(a * 5 + q[0]) + 0.06 * Math.sin(a * 11 + q[1])); if (i) g.lineTo(q[0] + z * Math.cos(a), q[1] + z * Math.sin(a)); else g.moveTo(q[0] + z, q[1]); } }); g.clip("nonzero"); g.drawImage(back, 0, 0, 320, 240); g.restore(); log(A.perf.d, performance.now() - now); return;
    }
    if (A.pop || A.ch) return; var r = v.live ? v.live(now) : []; if (dirty) return draw(g); if (!r.length) { if (v === W.hon && now > fast) W.hon.pre(); return; } g.save(); g.beginPath(); r.forEach(function (q) { g.rect(q[0], q[1], q[2], q[3]); }); g.clip(); r.forEach(function (q) { g.drawImage(back, q[0] * S, q[1] * S, q[2] * S, q[3] * S, q[0], q[1], q[2], q[3]); }); v.over(g, now, false); g.restore(); log(A.perf.d, performance.now() - now);
  }
  var BL = [[70, 60, 0, 330], [250, 170, 0.06, 330], [160, 120, 0.12, 330], [30, 200, 0.2, 300], [290, 30, 0.16, 300], [200, 20, 0.3, 300], [110, 220, 0.3, 300]];

  // ---- 指
  function xy(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 240]; }
  function inr(x, y, r) { return x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3]; }
  function click(x, y) {
    var i; if (A.pop) { var b = popHit.filter(function (q) { return inr(x, y, [q[0][0] - 2, q[0][1] - 5, q[0][2] + 4, q[0][3] + 12]); })[0]; if (b) { A.pop = null; dirty = true; if (b[1]) b[1](); } else if (!inr(x, y, popR)) { A.pop = null; dirty = true; } return; }
    if (A.ch) { var h = chHit.filter(function (q) { return inr(x, y, [q[0][0], q[0][1] - 1, q[0][2], q[0][3] + 3]); })[0]; if (h) { A.put16([["ds_kp", h[1] + 1]]); DS.buzz(12); A.ch = null; dirty = true; return; } if (y > 214 - (A.ch.n * 23 + 24) && y < 216) return; }
    for (i = 0; i < tabHit.length; i++) if (inr(x, y, tabHit[i][0])) { A.go(tabHit[i][1]); return; } if (A.view && A.view.tap) A.view.tap(x, y);
  }
  function down(e) { var p = xy(e), v = A.view; if (ptr) return; ptr = { id: e.pointerId, x: p[0], y: p[1], t: performance.now(), v: v, used: false }; if (!v) return; if (!A.pop && !A.ch && p[1] < 218) { if (v.press && v.press(p[0], p[1])) ptr.used = true; else if (v.down) v.down(p[0], p[1]); } }
  function move(e) { if (!ptr || ptr.id !== e.pointerId) return; var p = xy(e); if (Math.hypot(p[0] - ptr.x, p[1] - ptr.y) > 6) ptr.mv = true; if (!A.pop && ptr.v === A.view && ptr.v.move && !ptr.used) ptr.v.move(p[0], p[1]); }
  function up(e) { if (!ptr || ptr.id !== e.pointerId) return; var q = ptr, p = xy(e); ptr = null; if (q.used) return; var eaten = !A.pop && q.v && q.v === A.view && q.v.up ? q.v.up(p[0], p[1]) : false; if (!eaten && !q.mv && e.type !== "pointercancel") click(p[0], p[1]); DS.redraw(); }
  DS.start({
    w: 320, h: 240,
    init: function () { cv = document.getElementById("c"); restore(); A.view = W.hyoshi; cv.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up); ["book", "note", "scroll", "tray", "plan", "ink", "womb"].forEach(function (n, i) { setTimeout(function () { K.img(n + ".jpg"); if (!i) K.img("faces.jpg"); }, 200 + i * 120); }); addEventListener("resize", function () { back = null; dirty = true; }); },
    update: update, draw: draw, tap: function (id, x, y) { if (!ptr && !DS.connected || !ptr && DS.q.get("script")) { if (A.view && A.view.press && A.view.press(x, y)) return; click(x, y); } }, closed: function () { store(); }
  });
})();
