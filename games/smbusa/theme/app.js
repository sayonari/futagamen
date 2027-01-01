/* スーパーマリオUSA 2画面目 ―― 夢の国の ぼうけん地図
 *  コース … いまの区画の本物の地図（自分を追って動く窓）．キノコ・薬・カギ・1UP の場所，敵，ゴールまでの道あんない（次の出口に印），4人のタッチ交代
 *  ちず   … いまのコースの全部の区画．つながる出口に 同じ文字．めざす物を選べる．ほかのコースも見られる
 *  4人    … ジャンプの高さ・持って走る速さ・ぬく速さ（ROM の表と，動かして測った値）
 *  きろく … コースごとのクリア（だれで クリアしたか）と やられた回数
 * 交代は，能力・色の控え・PPU・絵のバンクを同時に書く（NOTES.md）
 */
(function () {
  "use strict";
  var W = 320, H = 240, tab = Math.min(3, +(DS.q.get("tab") || 0)), resetArm = 0, big = -1, goal = null;
  // 並びは $008F の番号順
  var NAME = ["マリオ", "ピーチ", "キノピオ", "ルイージ"], COL = ["#e8302a", "#f070c0", "#2a8ae8", "#2aa84a"], ORDER = [0, 3, 2, 1];
  // 実測：その場ジャンプ・しゃがみジャンプの高さ（ドット），持って走る速さ（ROM の表），重い物をぬく時間（コマ）
  var JUMP = [52, 49, 50, 56], HIGH = [87, 88, 87, 96], CARRY = [24, 21, 29, 22], PULL = [25, 37, 13, 25];
  var NOTE = ["どれも ふつう．まよったら この人", "Aを おしつづけると 1秒 うかぶ", "ぬくのも はこぶのも いちばん 速い", "いちばん 高く とぶ．落ちるのが ゆっくり"];
  var save = DS.load("smbusa_ds", null) || {};
  var def = { clear: {}, deaths: {}, total: 0, byChar: [0, 0, 0, 0] };
  for (var k0 in def) if (!(k0 in save)) save[k0] = def[k0];
  var prev = null, msg = "", msgT = 0, off = 0, last = null;

  function persist() { DS.save("smbusa_ds", save); }
  function wl(l) { var w = Math.min(6, (l / 3) | 0); return (w + 1) + "-" + (l - w * 3 + 1); }
  function hearts(V) { return V.life === 0 ? 0 : (V.life >> 4) + 1; }

  function switchTo(c) {
    var V = DS.V, data = window.USA_SWITCH;
    if (!DS.ext || !data) return;
    if (c === V.chr) return;
    if (V.chr < 0 || V.chr > 3 || !data[V.chr]) return;
    if (!DS.connected || V.started !== 1 || V.render !== 192 || V.state !== 0 || !V.life ||
        V.lock || V.hurt || V.exit || V.door || V.subspace || V.star || (V.small !== 0 && V.small !== 1) ||
        V.charbank !== data[V.chr].banks[V.small]) {
      msg = "いまは こうたい できない"; msgT = 40; return;
    }
    var d = data[c], writes = [[0x8F, c], [0x6F9, d.banks[V.small]]];
    d.stats.forEach(function (v, i) { writes.push([0x546 + i, v]); });
    d.palette.forEach(function (v, i) { writes.push([0x637 + i, v], [DS.ppu(0x3F10 + i), v]); });
    DS.writes(writes); DS.buzz(20);
    msg = NAME[c] + "に こうたい！"; msgT = 40;
  }

  function update(V, first) {
    off = V.render !== undefined && V.render !== 192 ? off + 1 : 0;
    if (first) prev = null;
    if (msgT > 0) msgT--;
    if (prev) {
      // やられた：状態が 7 になった瞬間
      if (V.state === 7 && prev.state !== 7) { save.deaths[V.level] = (save.deaths[V.level] || 0) + 1; save.total++; save.byChar[V.chr & 3]++; persist(); }
      // クリア：コース番号が 1 つ進んだ（ワープで飛んだときは数えない）
      if (!DS.ext && V.level === prev.level + 1 && V.level < 20) {
        var c = save.clear[prev.level] || (save.clear[prev.level] = [0, 0, 0, 0]); c[prev.chr & 3]++; persist();
        msg = wl(prev.level) + " クリア！"; msgT = 60;
      }
    }
    // ゲーム自身が $E7A7 で増やすキャラ別クリア数．巻き戻し・新規開始では加算しない．
    if (DS.ext && prev && prev.clears && V.clears) {
      V.clears.forEach(function (n, c) {
        if (n === prev.clears[c] + 1 && prev.level >= 0 && prev.level < 20) {
          var rec = save.clear[prev.level] || (save.clear[prev.level] = [0, 0, 0, 0]);
          rec[c]++; persist(); msg = wl(prev.level) + " クリア！"; msgT = 60;
        }
      });
    }
    prev = { state: V.state, level: V.level, chr: V.chr, clears: V.clears && V.clears.slice() };
  }

  // ---- 地図と道 ----  区画 "コース_区画" {n:画面の数, h:横, ex:[出口 {x,y(マス), t:形, to:[コース,区画,画面], r:歩ける所, q:出る所}], it:[品,x,y,画面,所], boss, en:[種類,x,y], gate, g:歩ける所の番号}
  var D = window.USA || {}, LET = {}, imgs = {}, CHS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function img(k) { var e = imgs[k]; if (!e) { e = imgs[k] = new Image(); e.src = "assets/a" + k + ".png"; } return e.complete && e.naturalWidth ? e : null; }
  function keys(l) { var L = []; for (var a = 0; a < 10; a++) if (D[l + "_" + a]) L.push(l + "_" + a); return L; }
  function letters(l) {          // つながる 2 つの出口に 同じ文字
    if (LET[l]) return LET[l]; var R = LET[l] = {}, n = 0; keys(l).forEach(function (k) { D[k].ex.forEach(function (e) { var id = k + ":" + e.p; if (R[id] || e.to[0] !== l) return; var c = String.fromCharCode(65 + n++ % 26); R[id] = c; var k2 = l + "_" + e.to[1], b = (D[k2] || { ex: [] }).ex.filter(function (q) { return q.p === e.to[2] && q.to[0] + "_" + q.to[1] === k; })[0]; if (b && !R[k2 + ":" + b.p]) R[k2 + ":" + b.p] = c; }); }); return R;
  }
  function spot(A, x, y) { var d, i, O = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]], g = A.g; for (d = 0; d < 6; d++) for (i = 0; i < 5; i++) { var a = y + O[i][1] * d, b = x + O[i][0] * d; if (a >= 0 && a < g.length && b >= 0 && b < g[0].length && g[a][b] !== "#") return CHS.indexOf(g[a][b]); } return 0; }
  function live(V) { return V.started === 1 && off < 12; }          // 場面の切りかわりの 間だけは 地図を出したまま．人えらび・題名では 出さない
  function here(V) { if (V.subspace === 2 && last && last.l === V.level) return last; var k = V.level + "_" + V.area, A = D[k]; if (!A || !live(V)) return null; var x = A.h ? V.xh * 256 + V.xl : V.xl, y = A.h ? (V.yh > 127 ? 0 : V.yl) : (V.yh > 127 ? 0 : V.yh * 256 + V.yl); x = Math.max(0, Math.min((A.h ? A.n * 256 : 256) - 1, x)); y = Math.max(0, Math.min((A.h ? 240 : A.n * 240) - 1, y)); return last = { l: V.level, k: k, A: A, x: x + 8, y: y + 16, r: spot(A, Math.min(A.g[0].length - 1, (x + 8) >> 4), Math.min(A.g.length - 1, (y + 16) >> 4)) }; }
  // めざせる物
  function goals(l, V) {
    var L = [], K = keys(l), bo = null; K.forEach(function (k) { D[k].it.forEach(function (q) { if (!/^(m1|m2|potion|key|up)$/.test(q[0])) return; L.push({ k: q[0] + k + q[1], kind: q[0], a: k, x: q[1], y: q[2], r: q[4], done: V && V.level === l && (q[0] === "m1" ? V.mu1 : q[0] === "m2" ? V.mu2 : 0) }); }); D[k].boss.forEach(function (q) { if (!bo || q[0] !== 0x1C || bo.t === 0x1C) bo = { k: "boss", kind: "boss", a: k, x: q[1], y: q[2], r: q[4], t: q[0] }; }); });
    var g = null; K.forEach(function (k) { D[k].ex.forEach(function (e) { if (e.to[0] !== l && !g) g = { k: "goal", kind: "goal", a: k, x: e.x, y: e.y, r: e.r }; }); }); if (!g && bo) { g = { k: "goal", kind: "goal", a: bo.a, x: bo.x, y: bo.y, r: bo.r }; } if (!g) K.forEach(function (k) { D[k].gate.forEach(function (q) { g = { k: "goal", kind: "goal", a: k, x: q[0], y: q[1], r: 0 }; }); }); if (g) L.unshift(g); if (bo) L.push(bo); return L;
  }
  function route(l, k, r, t) {          // 出口を たどる道．かべで 分かれた所は 大回り（ばくだんで こわす所）として重くする
    var S = { }, Q = [[0, k, r]], P = {}, i; S[k + ":" + r] = 0; while (Q.length) { Q.sort(function (a, b) { return a[0] - b[0]; }); var u = Q.shift(), id = u[1] + ":" + u[2]; if (u[0] > S[id]) continue; if (u[1] === t.a && u[2] === t.r) { var R = []; while (P[id]) { if (P[id][1]) R.unshift({ k: P[id][2], e: P[id][1] }); id = P[id][0]; } return R; } var A = D[u[1]]; A.ex.forEach(function (e) { if (e.to[0] !== l) return; var k2 = l + "_" + e.to[1]; if (!D[k2]) return; var v = k2 + ":" + e.q, w = u[0] + 1 + (e.r === u[2] ? 0 : 60); if (!(v in S) || w < S[v]) { S[v] = w; P[v] = [id, e, u[1]]; Q.push([w, k2, e.q]); } }); if (t.a === u[1]) { var v2 = u[1] + ":" + t.r, w2 = u[0] + 60; if (!(v2 in S) || w2 < S[v2]) { S[v2] = w2; P[v2] = [id, null, u[1]]; Q.push([w2, u[1], t.r]); } } } return null;
  }
  function plan(V) { var h = here(V); if (!h) return null; var L = goals(V.level, V), t = null; if (goal && goal.l === V.level) t = L.filter(function (o) { return o.k === goal.k && !o.done; })[0]; t = t || L[0]; if (!t) return null; var R = route(V.level, h.k, h.r, t); return R ? { h: h, t: t, R: R } : { h: h, t: t, R: [], lost: 1 }; }

  // ---- 絵の部品 ----
  var ICON = { m1: "o3f", m2: "o3f", potion: "o3e", up: "o40", key: "o3d", pow: "o3a", bomb: "o37", rocket: "o38", shell: "o35" }, LAB = { m1: "キノコ 1", m2: "キノコ 2", potion: "薬", up: "1UP", key: "カギ", goal: "ゴール", boss: "ボス" };
  function bg() { K.draw(K.cache("bg", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240), i; q.addColorStop(0, "#58b0ff"); q.addColorStop(0.7, "#b8e4ff"); q.addColorStop(1, "#ffe9b0"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,255,255,.75)"; [[40, 30], [150, 118], [270, 60], [90, 190], [300, 170]].forEach(function (c) { for (i = 0; i < 4; i++) { g.beginPath(); g.ellipse(c[0] + i * 13 - 20, c[1] + (i & 1) * -5, 14, 10, 0, 0, 7); g.fill(); } }); g.fillStyle = "#48b038"; for (i = 0; i < 9; i++) { g.beginPath(); g.ellipse(i * 42, 238, 30, 18 + i % 3 * 7, 0, 0, 7); g.fill(); } g.fillStyle = "#2a8a28"; for (i = 0; i < 18; i++) { g.beginPath(); g.arc(i * 19 + 5, 226 + i % 4 * 4, 2, 0, 7); g.fill(); } }), 0, 0); }
  function card(x, y, w, h, fill, line) { K.box(x, y + 1.5, w, h, 7, "rgba(20,40,80,.35)"); K.box(x, y, w, h, 7, fill || "#fffdf4", line || "#e8302a", 1.8); }
  function heart(x, y, on, z) { var g = DS.g; z = z || 1; g.fillStyle = on ? "#f0302a" : "#d8c8c8"; g.strokeStyle = "#7a1020"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 4 * z); g.bezierCurveTo(x - 7 * z, y - 2 * z, x - 4 * z, y - 7 * z, x, y - 3 * z); g.bezierCurveTo(x + 4 * z, y - 7 * z, x + 7 * z, y - 2 * z, x, y + 4 * z); g.fill(); g.stroke(); }
  function key(x, y, z) { var g = DS.g; g.strokeStyle = "#7a4a00"; g.lineWidth = 4.4 * z; g.beginPath(); g.arc(x - 4 * z, y, 3.6 * z, 0, 7); g.moveTo(x, y); g.lineTo(x + 8 * z, y); g.moveTo(x + 6 * z, y); g.lineTo(x + 6 * z, y + 4 * z); g.stroke(); g.strokeStyle = "#ffd020"; g.lineWidth = 2.2 * z; g.stroke(); }
  function icon(t, x, y, z, al) { var n = ICON[t]; if (t === "key") key(x, y, z); else if (K.has(n)) K.spr(n, x, y, z, { c: 1, al: al === undefined ? 1 : al }); else if (t === "goal") K.t("★", x, y - 8 * z, 17 * z, "#ffe23c", { a: "c", o: "#c01a2a", ow: 3 }); else K.t("ボス", x, y - 6 * z, 11 * z, "#ffe23c", { a: "c", o: "#a01030", ow: 3 }); }
  function halo(x, y, r, c) { var g = DS.g; g.fillStyle = c || "rgba(255,255,255,.8)"; g.strokeStyle = "#e8302a"; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r + Math.sin(DS.tick * 0.35) * 0.8, 0, 7); g.fill(); g.stroke(); }
  function tag(c, x, y, hot) { var b = DS.tick >> 1 & 1; K.box(x - 8, y - 8, 16, 16, 4, hot ? b ? "#ffe23c" : "#f0301a" : "#fff", "#1a2a60", 1.6); K.t(c, x, y - 6.7, 13, hot ? b ? "#c01020" : "#fff" : "#1a2a60", { a: "c", w: 14 }); }

  // ---- コースの窓 ----
  function view(V, P, R) {
    var h = P ? P.h : here(V), A = h.A, g = DS.g, im = img(h.k), z = A.h ? R.h / 240 : R.w / 256, aw = A.h ? A.n * 256 : 256, ah = A.h ? 240 : A.n * 240, vw = R.w / z, vh = R.h / z, ox = aw <= vw ? (aw - vw) / 2 : Math.max(0, Math.min(aw - vw, h.x - vw / 2)), oy = ah <= vh ? (ah - vh) / 2 : Math.max(0, Math.min(ah - vh, h.y - vh / 2)), X = function (x) { return R.x + (x - ox) * z; }, Y = function (y) { return R.y + (y - oy) * z; }, next = P && P.R[0], L = letters(V.level), t = DS.tick, sub = V.subspace === 2;
    K.box(R.x - 2, R.y - 2, R.w + 4, R.h + 4, 6, "#000", "#e8302a", 2); g.save(); K.path(g, R.x, R.y, R.w, R.h, 5); g.clip(); if (im) { g.imageSmoothingEnabled = true; var a = Math.max(0, ox), b = Math.max(0, oy), w = Math.min(aw - a, vw), hh = Math.min(ah - b, vh); g.drawImage(im, a, b, w, hh, X(a), Y(b), w * z, hh * z); g.imageSmoothingEnabled = false; }
    function seen(x, y) { return x > R.x - 8 && x < R.x + R.w + 8 && y > R.y - 8 && y < R.y + R.h + 8; }
    A.en.forEach(function (e) { var n = "o" + (e[0] < 16 ? "0" : "") + e[0].toString(16), x = X(e[1] * 16 + 8), y = Y(e[2] * 16 + 8); if (seen(x, y) && K.has(n)) K.spr(n, x, y, z * 1.1, { c: 1, al: 0.9 }); });
    A.it.forEach(function (q) { var x = X(q[1] * 16 + 8), y = Y(q[2] * 16 + 8), m = q[0] === "m1" || q[0] === "m2", gone = q[0] === "m1" ? V.mu1 : q[0] === "m2" ? V.mu2 : 0; if (!seen(x, y)) return; if (gone) return; if (m || q[0] === "potion" || q[0] === "up" || q[0] === "key") { halo(x, y, 9.5, m ? "rgba(255,230,120,.9)" : undefined); icon(q[0], x, y, 0.85); } else icon(q[0], x, y, z * 1.2, 0.95); });
    A.boss.forEach(function (q) { var n = "o" + q[0].toString(16), x = X(q[1] * 16 + 8), y = Y(q[2] * 16); if (!seen(x, y)) return; if (K.has(n)) K.spr(n, x, y, z * 1.25, { c: 1 }); K.t("ボス", x, y - 26, 10.5, "#ffe23c", { a: "c", o: "#a01030", ow: 3 }); });
    A.ex.forEach(function (e) { var x = Math.max(R.x + 9, Math.min(R.x + R.w - 9, X(e.x * 16 + 8))), y = Math.max(R.y + 9, Math.min(R.y + R.h - 9, Y(e.y * 16))); if (!seen(X(e.x * 16 + 8), Y(e.y * 16))) return; if (e.to[0] !== V.level) { K.t("ゴール", x, y - 7, 12, "#ffe23c", { a: "c", o: "#c01a2a", ow: 3.4 }); return; } tag(L[h.k + ":" + e.p] || "?", x, y, next && next.e === e); });
    var px = X(h.x), py = Y(h.y); if (P && !sub) { var q = next ? next.e : P.t.a === h.k ? P.t : null; if (q) { var tx = X(q.x * 16 + 8), ty = Y(q.y * 16 + 8); g.strokeStyle = "#ffe23c"; g.lineWidth = 2.2; g.setLineDash([5, 4]); g.lineDashOffset = -t * 2; g.beginPath(); g.moveTo(px, py); g.lineTo(Math.max(R.x + 5, Math.min(R.x + R.w - 5, tx)), Math.max(R.y + 5, Math.min(R.y + R.h - 5, ty))); g.stroke(); g.setLineDash([]); var ar = tx < R.x ? [R.x + 11, py, Math.PI] : tx > R.x + R.w ? [R.x + R.w - 11, py, 0] : ty < R.y ? [px, R.y + 11, -1.57] : ty > R.y + R.h ? [px, R.y + R.h - 11, 1.57] : null; if (ar) { K.arrow(g, ar[0], ar[1], ar[2], 12, "#c01a2a"); K.arrow(g, ar[0], ar[1], ar[2], 9, "#ffe23c"); } } }
    if (sub) { g.fillStyle = "rgba(0,20,120,.45)"; g.fillRect(R.x, R.y, R.w, R.h); K.t("裏の 世界", R.x + R.w / 2, R.y + 6, 16, "#fff", { a: "c", o: "#102080", ow: 4, w: R.w - 8 }); }
    g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.arc(px, py, 11, 0, 7); g.fill(); K.spr("c" + (V.chr & 3), px, py - 2, 0.7, { c: 1 }); g.restore();
  }
  // ---- ひとこと ----
  function dir(h, x, y) { var dx = x - h.x, dy = y - h.y; return h.A.h ? Math.abs(dx) < 28 ? "ここ" : dx < 0 ? "左へ" : "右へ" : Math.abs(dy) < 40 ? "ここ" : dy < 0 ? "上へ" : "下へ"; }
  function pages(h, x, y) { return Math.round(Math.abs(h.A.h ? (x - h.x) / 256 : (y - h.y) / 240)); }
  var WAY = { door: "とびら", lock: "カギの とびら", cave: "白い 出口", rocket: "ロケットの 草", dark: "黒い 入り口", up: "上へ のぼる", down: "下へ おりる", jar: "つぼ", left: "左の はし", right: "右の はし", gate: "仮面の 口" };
  function advice(V, P) {
    var c = "c" + (V.chr & 3), h = P && P.h; if (msgT > 0) return [msg, "", "#1a8a9a", c]; if (!live(V)) return ["START で はじまる", "夢の国へ 出発", "#2a60d0", "c0"]; if (V.state === 7) return ["やられた…", "", "#6a5a8a", c]; if (!h) return [wl(V.level), "", "#2a60d0", c];
    var A = h.A, mu = A.it.filter(function (q) { return q[0] === "m1" && !V.mu1 || q[0] === "m2" && !V.mu2; }).sort(function (a, b) { return Math.abs(a[1] * 16 - h.x) + Math.abs(a[2] * 16 - h.y) - Math.abs(b[1] * 16 - h.x) - Math.abs(b[2] * 16 - h.y); })[0], mp = mu ? pages(h, mu[1] * 16, mu[2] * 16) : 9;
    if (V.subspace === 2) return mu && mp === 0 ? ["キノコに のって B", "ライフの 枠が ふえる", "#d06a00", "o3f"] : ["草を ぬくと コイン", "少しすると もとの 世界へ 帰る", "#2a50c0", "o36"];
    var hold = null, i; if (V.hold && V.ot) for (i = 0; i < 9; i++) if (V.os[i] && V.ot[i] === 0x3E) hold = 1;
    if (hold) { if (mu) return mp === 0 ? ["ここで 薬を なげろ！", "とびらに 入ると キノコが ある", DS.tick >> 1 & 1 ? "#f0401a" : "#d01a3a", "o3e"] : ["薬を 持って " + dir(h, mu[1] * 16, mu[2] * 16), "キノコの 所まで あと " + mp + "画面", "#a040c0", "o3e"]; return ["薬を なげると 裏へ", "草の 多い 所なら コインが とれる", "#a040c0", "o3e"]; }
    if (A.boss.length && pages(h, A.boss[0][1] * 16, A.boss[0][2] * 16) < 1) return ["ボスだ！", A.boss[0][0] === 0x1C ? "飛ぶ 卵に のって ぬき，なげ返す" : "物を ぶつけて たおす", "#d01a2a", K.has("o" + A.boss[0][0].toString(16)) ? "o" + A.boss[0][0].toString(16) : c];
    var po = A.it.filter(function (q) { return q[0] === "potion" && mu; }).sort(function (a, b) { return Math.abs(a[1] * 16 - h.x) + Math.abs(a[2] * 16 - h.y) - Math.abs(b[1] * 16 - h.x) - Math.abs(b[2] * 16 - h.y); })[0]; if (po && mu && pages(h, po[1] * 16, po[2] * 16) === 0) return ["近くに 薬の 草！", "キノコは 薬から " + dir({ A: A, x: po[1] * 16, y: po[2] * 16 }, mu[1] * 16, mu[2] * 16), "#a040c0", "o3e"];
    if (P.lost) return [LAB[P.t.kind] + "を めざす", "", "#2a60d0", c]; var ic = P.t.kind === "goal" || P.t.kind === "boss" ? c : P.t.kind === "key" ? c : ICON[P.t.kind], e;
    if (P.R.length) { e = P.R[0].e; if (e.t === "lock" && !V.hold) ic = "o17"; return [(letters(V.level)[h.k + ":" + e.p] || "") + " の " + (WAY[e.t] || "出口"), e.t === "lock" ? dir(h, e.x * 16, e.y * 16) + "．カギを 持って 入る" : dir(h, e.x * 16, e.y * 16) + "．" + LAB[P.t.kind] + "まで あと " + P.R.length, "#e06000", ic]; }
    return [LAB[P.t.kind] + "は " + dir(h, P.t.x * 16, P.t.y * 16), P.t.kind === "goal" ? "ボスの 玉を 取ると 口が 開く" : P.t.kind === "m1" || P.t.kind === "m2" ? "薬を ここまで 運んで なげる" : "この 区画に ある", "#e06000", ic];
  }
  function strip(q, x, y, w, h) { var a = q[3] && ART[q[3]], tall = h > 36; K.box(x, y + 1.5, w, h, 8, "rgba(20,40,80,.4)"); K.box(x, y, w, h, 8, q[2], "#fff", 2); if (a) { K.box(x + 4, y + h / 2 - 12, 25, 24, 5, "rgba(255,255,255,.9)"); K.spr(q[3], x + 16.5, y + h / 2, Math.min(1.2, 22 / a[3], 23 / a[2]), { c: 1 }); } var x1 = x + (a ? 35 : 9), ww = w - (a ? 41 : 16); if (tall) { K.t(q[0], x1, y + 5, 16, "#fff", { w: ww, o: "rgba(0,0,40,.4)", ow: 2.4 }); K.p(q[1], x1, y + 24, ww, 21, 12, "#fff", { v: "m", lh: 1.1 }); return; } var t = Math.min(q[1] ? 172 : ww, K.tw(q[0], 17)); K.t(q[0], x1, y + (h - 17) / 2, 17, "#fff", { w: t + 1, o: "rgba(0,0,40,.4)", ow: 2.4 }); if (q[1]) K.p(q[1], x1 + t + 9, y + 2, ww - t - 9, h - 4, 12.5, "#fff", { v: "m", lh: 1.1 }); }
  function person(V, c, x, y, w, h) { var on = (V.chr & 3) === c, ok = DS.ext; K.box(x, y + 1.5, w, h, 7, "rgba(20,40,80,.35)"); K.box(x, y, w, h, 7, on ? "#ffe23c" : "#fffdf4", on ? "#e8302a" : COL[c], on ? 2.8 : 1.8); K.spr("c" + c, x + 15, y + h / 2, Math.min(1.25, (h - 6) / 32), { c: 1 }); K.t(NAME[c], x + 29, y + 4, 12, on ? "#a01020" : "#2a3050", { w: w - 33 }); K.p(["ふつう", "うかぶ", "力もち", "高く とぶ"][c], x + 29, y + 19, w - 33, h - 22, 10.5, on ? "#a01020" : COL[c], { lh: 1.05 }); if (ok) DS.hit("char:" + c, x, y, w, h); }
  function info(V, x, y, w) {
    var i, k = V.cherry % 5, u; card(x, y, w, 27, "#fffdf4", "#2a8ae8"); for (i = 0; i < Math.max(V.maxl + 2, 2); i++) heart(x + 12 + i * 14, y + 14, i < hearts(V), 1.1); u = x + 72; if (w > 250) { for (i = 0; i < 5; i++) { var g = DS.g; g.fillStyle = i < k ? "#e8202a" : "#ead8d8"; g.strokeStyle = "#7a1020"; g.lineWidth = 1; g.beginPath(); g.arc(u + i * 12, y + 14, 4.4, 0, 7); g.fill(); g.stroke(); } K.t("スター まで " + (5 - k), u + 62, y + 8, 11, "#7a2030", { w: 62 }); u += 132; } K.spr("o36", u + 2, y + 13.5, 0.9, { c: 1 }); K.t("" + V.coin, u + 10, y + 7, 13, "#2a3050", { w: 20 }); [["m1", V.mu1], ["m2", V.mu2]].forEach(function (m, i) { var mx = u + 38 + i * 19; icon("m1", mx, y + 13.5, 0.85, m[1] ? 1 : 0.28); if (m[1]) K.t("✓", mx + 1, y + 9, 12, "#18a038", { o: "#fff", ow: 2.5 }); }); K.t("×" + V.lives, x + w - 6, y + 7, 13, "#2a3050", { a: "r", w: 26 });
  }
  function drawCourse(V) {
    var h = here(V), P = h ? plan(V) : null, i, v = h && !h.A.h, t = DS.tick;
    if (v) { view(V, P, { x: 3, y: 3, w: 112, h: 206 }); strip(advice(V, P), 120, 1.5, 198, 47); for (i = 0; i < 4; i++) person(V, ORDER[i], 120 + (i & 1) * 100, 53 + (i >> 1) * 48, 97, 45); info(V, 120, 149, 198); K.t(wl(V.level), 128, 183, 22, "#fff", { o: "#c01a2a", ow: 5 }); foes(V, h, 172, 181, 146); return; }
    if (h) view(V, P, { x: 2, y: 2, w: 316, h: 102 }); else { K.box(0, 0, 320, 106, 6, "#000", "#e8302a", 2); var g = DS.g, im = img("0_2"); g.save(); K.path(g, 2, 2, 316, 102, 5); g.clip(); if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, t * 1.5 % 1700, 0, 744, 240, 2, 2, 316, 102); g.imageSmoothingEnabled = false; } ORDER.forEach(function (c, i) { K.spr("c" + c, 66 + i * 62, 74 - Math.abs(Math.sin(t * 0.16 + i)) * 8, 1.2, { c: 1 }); }); g.restore(); K.t("スーパーマリオUSA", 160, 12, 30, "#ffe23c", { a: "c", o: "#d01a2a", ow: 7, w: 296, b: 900, f: "round" }); }
    strip(advice(V, P), 2, 108, 316, 29); for (i = 0; i < 4; i++) person(V, ORDER[i], 2 + i * 79.4, 141.5, 77, 40); info(V, 2, 185.5, 316); if (h) K.t(wl(V.level), 8, 5, 15, "#fff", { o: "#c01a2a", ow: 4 });
  }
  function foes(V, h, x, y, w) { var S = {}, n = 0; card(x, y, w, 30, "#fffdf4", "#2aa84a"); h.A.en.forEach(function (e) { S["o" + (e[0] < 16 ? "0" : "") + e[0].toString(16)] = 1; }); Object.keys(S).forEach(function (k) { if (!K.has(k) || n > 5) return; var a = ART[k]; K.spr(k, x + 14 + 23.5 * n++, y + 15, Math.min(1, 20 / a[2], 24 / a[3]), { c: 1 }); }); }
  // ---- ちず ----
  var LAY = {};
  function layout(l) { var L = LAY[l], z, x, y, row; if (L) return L; for (z = 0.3; z > 0.02; z -= 0.004) { L = {}; x = 0; y = 0; row = 0; keys(l).forEach(function (k) { var A = D[k], c = A.h ? 1 : Math.ceil(A.n / Math.max(1, Math.floor(150 / (240 * z + 1)))), w = (A.h ? A.n * 256 * z : A.n * (256 * z + 2)) + 5, hh = 240 * z + 5; if (x + w > 317) { x = 0; y += hh; } L[k] = [x + 2, y + 2, z]; x += w; }); if (y + 240 * z + 5 <= 148) break; } return LAY[l] = L; }          // 縦の区画は 画面ごとに 横へ 並べる（左＝上）
  function at(k, q, X, Y) { var A = D[k]; if (A.h) return [q[0] + X * 16 * q[2], 24 + q[1] + Y * 16 * q[2]]; var p = Math.min(A.n - 1, (Y / 15) | 0); return [q[0] + p * (256 * q[2] + 2) + X * 16 * q[2], 24 + q[1] + (Y - p * 15) * 16 * q[2]]; }
  function drawMap(V) {
    var h = here(V), l = big >= 0 ? big : V.level < 20 ? V.level : 0, P = h && V.level === l ? plan(V) : null, L = layout(l), g = DS.g, i, hot = {}, LT = letters(l), z;
    if (P) P.R.forEach(function (r) { hot[r.k + ":" + r.e.p] = 1; var b = D[l + "_" + r.e.to[1]].ex.filter(function (q) { return q.p === r.e.to[2]; })[0]; if (b) hot[l + "_" + r.e.to[1] + ":" + b.p] = 1; });
    K.btn("lv:-", 2, 2, 30, 20, "◀", "#2a60d0", "#fff", 12); K.btn("lv:+", 288, 2, 30, 20, "▶", "#2a60d0", "#fff", 12); K.t("コース " + wl(l), 160, 3, 17, "#fff", { a: "c", o: "#c01a2a", ow: 5 }); if (h && l === V.level) K.t("いま ここ", 226, 6, 11, "#c01a2a", { o: "#fff", ow: 3, w: 56 });
    K.box(0, 23.5, 320, 152, 4, "#12204a"); keys(l).forEach(function (k) { var A = D[k], q = L[k], im = img(k), me = h && h.k === k, p, c; z = q[2]; if (im) { g.imageSmoothingEnabled = true; if (A.h) g.drawImage(im, q[0], 24 + q[1], A.n * 256 * z, 240 * z); else for (p = 0; p < A.n; p++) { c = at(k, q, 0, p * 15); g.drawImage(im, 0, p * 240, 256, 240, c[0], c[1], 256 * z, 240 * z); } g.imageSmoothingEnabled = false; } g.strokeStyle = me ? "#ffe23c" : "#6a80c0"; g.lineWidth = me ? 2 : 1; g.strokeRect(q[0], 24 + q[1], (A.h ? A.n * 256 * z : A.n * (256 * z + 2) - 2), 240 * z); });
    keys(l).forEach(function (k) { var A = D[k], q = L[k]; A.it.forEach(function (e) { if (!/^(m1|m2|potion|key|up)$/.test(e[0])) return; var c = at(k, q, e[1] + 0.5, e[2] + 0.5); icon(e[0], c[0], c[1], 0.62, l === V.level && (e[0] === "m1" && V.mu1 || e[0] === "m2" && V.mu2) ? 0.3 : 1); }); A.boss.forEach(function (e) { var c = at(k, q, e[1], e[2]); K.t("ボス", c[0], c[1] - 7, 10, "#ffe23c", { a: "c", o: "#a01030", ow: 3 }); }); A.ex.forEach(function (e) { var c = at(k, q, e.x + 0.5, e.y), id = k + ":" + e.p; if (e.to[0] !== l) { K.t("★", c[0], c[1] - 8, 14, "#ffe23c", { a: "c", o: "#c01a2a", ow: 3 }); return; } K.t(LT[id] || "?", c[0], Math.max(24 + q[1] - 1, c[1] - 7), hot[id] ? 13 : 10.5, hot[id] ? DS.tick >> 1 & 1 ? "#ffe23c" : "#ff6a5a" : "#fff", { a: "c", o: hot[id] ? "#a00020" : "#12204a", ow: 3.2 }); }); });
    if (h && V.level === l) { var c = at(h.k, L[h.k], h.x / 16, h.y / 16); K.arrow(g, c[0], c[1] - 12 - (DS.tick >> 1 & 1) * 2, 1.57, 6.5, "#fff"); K.arrow(g, c[0], c[1] - 12 - (DS.tick >> 1 & 1) * 2, 1.57, 5, "#ff2a4a"); K.spr("c" + (V.chr & 3), c[0], c[1], 0.45, { c: 1 }); }
    var C = goals(l, V).filter(function (o) { return o.kind !== "boss"; }), w; C = C.slice(0, 9); w = 318 / Math.max(1, C.length); C.forEach(function (o, i) { var x = 1 + i * w, on = P && P.t.k === o.k; K.box(x + 1, 179, w - 2, 33, 5, on ? "#ffe23c" : o.done ? "#d0e0d0" : "#fffdf4", on ? "#e8302a" : "#8aa0d0", on ? 2.3 : 1.4); icon(o.kind, x + w / 2, 189.5, 0.85, o.done ? 0.4 : 1); K.t((o.done ? "✓" : "") + LAB[o.kind], x + w / 2, 200, 9.5, on ? "#a01020" : "#2a3a70", { a: "c", w: w - 5 }); if (l === V.level) DS.hit("go:" + o.k, x, 177, w, 36); });
  }
  // ---- 4人 ----
  function drawTeam(V) {
    var i; for (i = 0; i < 4; i++) { var c = ORDER[i], y = 2 + i * 53, on = (V.chr & 3) === c; card(2, y, 316, 50.5, on ? "#fff3b0" : "#fffdf4", on ? "#e8302a" : COL[c]); K.spr("c" + c, 24, y + 25, 1.3, { c: 1 }); K.t(NAME[c], 46, y + 5, 16, COL[c], { w: 66 }); K.p(NOTE[c], 46, y + 24, 92, 24, 10.5, "#3a4060", { lh: 1.1 });
      [["ジャンプ", (JUMP[c] - 40) / 18, JUMP[c]], ["しゃがんで ジャンプ", (HIGH[c] - 70) / 28, HIGH[c]], ["持って 走る", (CARRY[c] - 12) / 18, CARRY[c]], ["ぬく 速さ", (44 - PULL[c]) / 33, null]].forEach(function (q, k) { var yy = y + 5 + k * 11; K.t(q[0], 144, yy, 9.5, "#5a6080", { w: 62 }); K.bar(208, yy + 1, 84, 8, q[1], COL[c], "#e4e0d0"); if (q[2]) K.t("" + q[2], 312, yy, 10, "#2a3050", { a: "r" }); }); if (DS.ext) DS.hit("char:" + c, 2, y, 316, 51); }
  }
  // ---- きろく ----
  function drawRecord(V) {
    var l, i; card(2, 2, 316, 168); K.t("クリアした 人", 12, 6, 11.5, "#c01a2a", { w: 120 }); K.t("赤い 数字＝やられた 回数", 308, 7, 10, "#8a5a60", { a: "r", w: 170 });
    for (l = 0; l < 20; l++) { var w = Math.min(6, (l / 3) | 0), s = l - w * 3, x = 8 + s * 102, y = 22 + w * 21, cur = V.level === l && V.started === 1, c = save.clear[l] || [0, 0, 0, 0]; K.box(x, y, 99, 19, 5, cur ? "#ffe23c" : w & 1 ? "#eef4ff" : "#f8f0e0", cur ? "#e8302a" : null, 1.5); K.t(wl(l), x + 5, y + 3, 13, "#2a3050"); for (i = 0; i < 4; i++) { var ch = ORDER[i]; K.spr("c" + ch, x + 39 + i * 12, y + 9.5, 0.52, { c: 1, al: c[ch] ? 1 : 0.16 }); } if (save.deaths[l]) K.t("" + save.deaths[l], x + 95, y + 3, 12, "#e0202a", { a: "r", w: 14 }); }
    card(2, 174, 316, 38); K.t("やられた 回数 " + save.total, 12, 178, 12, "#c01a2a", { w: 130 }); ORDER.forEach(function (c, i) { K.spr("c" + c, 18 + i * 50, 200, 0.55, { c: 1 }); K.t("" + save.byChar[c], 30 + i * 50, 194, 13, "#2a3050"); }); K.btn("reset", 222, 186, 90, 18, resetArm > 0 ? "もう一度で 消える" : "記録を 消す", resetArm > 0 ? "#e0301a" : "#8a9ac0", "#fff", 10); if (resetArm > 0) resetArm--;
  }

  var TABV = [["コース", "c0"], ["ちず", "o3e"], ["4人", "c3"], ["きろく", "o40"]];
  DS.dbg = function () { var V = DS.V, P = V ? plan(V) : null; return { msg: msg, save: save, goal: P && P.t.k, lost: P && P.lost, here: P && [P.h.k, P.h.x, P.h.y, P.h.r], route: P && P.R.map(function (q) { return [q.k, q.e.p, q.e.x, q.e.y, q.e.t, q.e.to]; }) }; };
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) { var d = { chr: 0, life: 0x1F, maxl: 0, lives: 3, cherry: 0, coin: 0, level: 0, area: 0, world: 0, hold: 0, state: 0, started: DS.ext ? 0 : 1, subspace: 0, mu1: 0, mu2: 0, xh: 0, xl: 120, yh: 0, yl: 100 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) { K.begin(); bg(); TABV[0][1] = "c" + (V.chr & 3); [drawCourse, drawMap, drawTeam, drawRecord][tab](V); K.tabs(TABV, tab, { bg: "#a01020", on: "#ffe23c", onT: "#a01020", off: "#e8503a", offT: "#fff", line: "#fff" }); },
    tap: function (id) {
      if (!id) return; if (id !== "reset") resetArm = 0;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 1) big = -1; }
      else if (id.indexOf("char:") === 0) switchTo(+id.slice(5));
      else if (id.indexOf("lv:") === 0) { big = ((big >= 0 ? big : Math.min(19, DS.V.level)) + (id === "lv:+" ? 1 : 19)) % 20; }
      else if (id.indexOf("go:") === 0) goal = goal && goal.k === id.slice(3) ? null : { l: DS.V.level, k: id.slice(3) };
      else if (id === "reset") { if (resetArm > 0) { save.clear = {}; save.deaths = {}; save.total = 0; save.byChar = [0, 0, 0, 0]; resetArm = 0; persist(); } else resetArm = 45; }
    }
  });
})();
