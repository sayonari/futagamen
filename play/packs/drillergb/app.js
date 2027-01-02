/* ミスタードリラー（ゲームボーイカラー）2画面目：ゲームの計器と同じ色の札と，たての穴．ブロック・カプセル・主人公の絵と色は，遊んでいるゲームの VRAM から写す
 *  ほる   … 上 11 段・下 8 段の たて長の図，カプセルまでの道，「ほると どうなる」（4 方向．消える数と，上から落ちてくるか），エアの残り時間，エアの ボンベ
 *  きろく … 遊び方ごとの いちばん深い所，100m ごとの いちばん速い時間，勲章
 * ブロックは本体 RAM の 2 枚め（$D000〜）に，列ごとに 256 バイト，1 マス 8 バイト，32 段の輪で入っている．1 バイトめの下 3 ビット：1〜4 色，5 カプセル，6 ×，7 まだ作られていない所か床．ビット 3・4＝ぐらぐら・落ちている途中 */
(function () {
  "use strict";
  var K = window.DK, TABS = ["ほる", "きろく"], tab = +(DS.q.get("tab") || 0), INK = "#1a1430", HUD = { dep: ["#ffb818", "#e07800"], sc: ["#ff5890", "#d02060"], air: ["#68e028", "#30a010"], lv: ["#30d0ff", "#0890d8"], rest: ["#20e0c0", "#08a090"] }, MODE = ["お試し500m", "本気で1000m", "とことん"], UP = 11, DN = 8, C = 32 / 3;
  var MEDAL = [["×なしで 50m", "×を 1 つも こわさずに 50m"], ["むきずで 100m", "ミスなしで 100m"], ["カプセル 5こ", "1 回で カプセル 5 こ"], ["はやほり", "100m を 1 分 30 秒より 早く"], ["ぎりぎり", "エア 10% 以下で カプセル"], ["500m ゴール", "お試し500m を クリア"], ["1000m ゴール", "本気で1000m を クリア"], ["ボンベいらず", "ボンベを つかわずに 300m"]];
  var save = Object.assign({ best: [0, 0, 0], score: [0, 0, 0], lap: [{}, {}, {}], medal: {}, caps: 0, runs: 0, x: 0 }, DS.load("drillergb_ds", {})), pick = -1;
  function persist() { DS.save("drillergb_ds", save); }
  var art = null, tiles = {}, asking = false, age = 0, sess = null, msg = "", msgT = 0, G = null, per = 870, lastAir = null, NAME = ["右", "左", "下", "上"];
  function say(s) { msg = s; msgT = 40; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function on(V) { return V.scene === 6 && V.cells && V.cells.length === 0x700 && V.lv > 0 && V.lv < 200; }
  // 100m ごとの床に着いた時（93m）に，レベルの数だけが先に増え，そのあとで深さが 0 に戻る．その間は前のレベルとして数える
  var raw = 0, early = false; function level(V) { return V.lv - (early ? 1 : 0); }
  function sync(V) { if (V.lv !== raw) { early = V.lv > 1 && V.dep >= (raw ? 80 : 93); raw = V.lv; } if (V.dep < 80) early = false; }
  function depth(V) { return (level(V) - 1) * 100 + V.dep; }
  function secs(V) { return bcd(V.tm[2]) * 60 + bcd(V.tm[1]); }
  function clock(s) { return (s / 60 | 0) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }

  // ---- 地面 ----
  // 自分のまわりの 20 段 → {v: 色など, raw: 絵の番号, mv: うごいている}．下は，まだ作られていない所で止まる
  function ground(V) {
    var y = V.py[0] | V.py[1] << 8, p = y >> 4 & 31, x = Math.max(0, Math.min(6, V.px >> 4)), v = [], t = [], mv = [], hid = [], end = DN + 1; for (var k = 1; k <= DN; k++) { var all = true; for (var c = 0; c < 7; c++) if ((V.cells[c * 256 + (p + k & 31) * 8] & 7) !== 7) all = false; if (all) { end = k; break; } }
    for (k = -UP; k <= DN; k++) for (c = 0; c < 7; c++) { var a = V.cells[c * 256 + (p + k & 31) * 8], b = V.cells[c * 256 + (p + k & 31) * 8 + 1], ok = k < end && (V.lv > 1 || V.dep + k > 0 || k > 0) && (V.dep + k > -4); v.push(ok ? a & 7 : k >= end ? 7 : 0); t.push(ok ? (a & 7) << 8 | b : 0); mv.push(ok && a & 0x18 && a & 7 ? 1 : 0); }
    return { v: v, t: t, mv: mv, x: x, end: end, sub: (y & 15) / 16, key: v.join("") + x };
  }
  function near(i) { var o = [], x = i % 7; if (i > 6) o.push(i - 7); if (i < (UP + DN) * 7) o.push(i + 7); if (x > 0) o.push(i - 1); if (x < 6) o.push(i + 1); return o; }
  function comps(v) { var lab = [], L = []; for (var i = 0; i < v.length; i++) { if (!v[i] || lab[i] !== undefined) continue; var st = [i], q = [], id = L.length; lab[i] = id; while (st.length) { var p = st.pop(); q.push(p); if (v[i] !== 5) near(p).forEach(function (e) { if (lab[e] === undefined && v[e] === v[i]) { lab[e] = id; st.push(e); } }); } L.push(q); } return { lab: lab, L: L }; }
  // ささえの無い かたまりの マス
  function loose(v, end) {
    var q = comps(v), ok = [], bottom = Math.min(UP + DN, UP + end), ch = true, i; q.L.forEach(function (l, k) { ok[k] = l.some(function (p) { return (p / 7 | 0) >= bottom || v[p] === 7; }); });
    while (ch) { ch = false; for (i = 0; i < q.L.length; i++) if (!ok[i]) for (var j = 0; j < q.L[i].length; j++) { var b = q.lab[q.L[i][j] + 7]; if (b !== undefined && b !== i && ok[b]) { ok[i] = true; ch = true; break; } } } var o = {}; q.L.forEach(function (l, k) { if (!ok[k]) l.forEach(function (p) { o[p] = 1; }); }); return o;
  }
  function look(n) {      // 4 方向に ほった時の見通し
    var me = UP * 7 + n.x, q = comps(n.v), base = loose(n.v, n.end), out = [];
    [n.x < 6 ? me + 1 : -1, n.x > 0 ? me - 1 : -1, me + 7, me - 7].forEach(function (p, k) {
      var c = p < 0 ? -1 : n.v[p]; if (c < 1 || c > 6) { out[k] = { c: c }; return; } if (c === 5) { out[k] = { c: 5, at: [p], n: 1 }; return; } var g = c === 6 ? [p] : q.L[q.lab[p]], w = n.v.slice(); g.forEach(function (e) { w[e] = 0; }); var u = loose(w, n.end), f = [], hit = false; for (var e in u) if (!base[e]) { f.push(+e); if (e % 7 === n.x && (e / 7 | 0) < UP) hit = true; }
      out[k] = { c: c, at: g, n: g.length, fall: f, hit: hit };
    }); return out;
  }
  // カプセルまでの道（こわす手間が いちばん少ない）．となりのブロックには 1 段だけ登れる．足もとが無い所では横へ進めない
  function route(n) {
    var me = UP * 7 + n.x, D = {}, from = {}, open = [me], done = {}, goal = -1; D[me] = 0; while (open.length) { open.sort(function (a, b) { return D[b] - D[a]; }); var p = open.pop(); if (done[p]) continue; done[p] = 1; if (n.v[p] === 5) { goal = p; break; } var x = p % 7, foot = p === me || !!n.v[p + 7]; [p + 7, foot && x > 0 ? p - 1 : -1, foot && x < 6 ? p + 1 : -1, p === me && !n.v[me - 7] && x > 0 && n.v[me - 1] ? me - 8 : -1, p === me && !n.v[me - 7] && x < 6 && n.v[me + 1] ? me - 6 : -1].forEach(function (e, k) { if (e < 0 || e >= n.v.length || n.v[e] === 7) return; var c = n.v[e], w = D[p] + (c === 0 ? 0.6 : c === 5 ? 0.5 : c === 6 ? 8 : 1.2) + (k > 2 ? 1 : 0); if (D[e] === undefined || w < D[e]) { D[e] = w; from[e] = p; open.push(e); } }); }
    if (goal < 0) return null; var path = [], q = goal, xs = 0; while (q !== me) { path.unshift(q); if (n.v[q] === 6) xs++; q = from[q]; } return { goal: goal, path: path, xs: xs, dx: goal % 7 - n.x, dy: (goal / 7 | 0) - UP };
  }

  // ---- 値が届くたび ----
  function readArt() { if (asking) return; asking = true; VR.many([[VR.VRAM, 0x4000], [VR.PAL, 128]], function (a) { asking = false; if (!a || !on(DS.V)) return; art = { v: a[0], pal: VR.rgb(a[1]) }; tiles = {}; }); }
  function medal(k) { if (save.medal[k]) return; save.medal[k] = 1; say("勲章「" + MEDAL[k][0] + "」！"); K.kick("medal"); persist(); }
  function update(V, first) {
    age++; if (first) { sess = null; lastAir = null; raw = 0; }
    if (!on(V)) { G = null; lastAir = null; raw = 0; if (sess && V.scene !== 6) { persist(); sess = null; } return; } if (!art && age % 4 === 0 || age % 50 === 0) readArt();
    sync(V); var n = ground(V); if (!G || G.n.key !== n.key) G = { n: n, look: look(n), way: route(n) }; else G.n = n;
    var d = depth(V), m = Math.min(2, V.mode); if (!sess || sess.mode !== m || d < sess.d - 3) { sess = { mode: m, d: d, from: d, x0: V.xb, caps: 0, miss: 0, lives: V.lives, tank: 0, used: 0, lv: level(V), t: secs(V) }; if (d < 3) save.runs++; lastAir = null; } var whole = sess.from < 3;
    if (V.pause) { lastAir = null; return; }
    if (V.lives < sess.lives) { sess.miss++; persist(); } sess.lives = V.lives;
    if (level(V) > sess.lv) { var s = secs(V) - sess.t; if (whole || sess.lv > (sess.from / 100 | 0) + 1) { var b = save.lap[m][sess.lv]; if (s > 0 && (!b || s < b)) { save.lap[m][sess.lv] = s; say(sess.lv * 100 + "m　" + clock(s) + "　さいそく！"); } else say(sess.lv * 100 + "m　" + clock(s)); if (s > 0 && s < 90) medal(3); } sess.lv = level(V); sess.t = secs(V); persist(); }
    if (d > sess.d) sess.d = d; if (d > save.best[m]) { save.best[m] = d; if (age % 10 === 0) persist(); } var sc = bcd(V.sc[2]) * 10000 + bcd(V.sc[1]) * 100 + bcd(V.sc[0]); if (sc > save.score[m]) save.score[m] = sc;
    if (lastAir) { var df = V.air - lastAir.v, now = Date.now(); if (df === -1) { if (lastAir.t && now - lastAir.t < 4000) per = per * 0.6 + (now - lastAir.t) * 0.4; lastAir.t = now; } else if (df > 1 && !lastAir.own && V.lv === lastAir.lv && V.anim < 60) { sess.caps++; save.caps++; if (sess.caps >= 5) medal(2); if (lastAir.v <= 10) medal(4); } if (df) lastAir = { v: V.air, t: df === -1 ? now : 0, lv: V.lv }; else lastAir.own = false; } else lastAir = { v: V.air, t: 0, lv: V.lv };
    if (whole) { if (d >= 50 && V.xb === 0) medal(0); if (d >= 100 && !sess.miss) medal(1); if (d >= 300 && !sess.used) medal(7); if (m === 0 && d >= 500) medal(5); if (m === 1 && d >= 1000) medal(6); }
  }
  // ---- エアの ボンベ ----  20% を ためて，あとで使う．書くのは $C686（エア）だけ
  function tank(put) {
    var V = DS.V; if (!on(V) || !sess) return say("ゲーム中に つかえます"); if (V.pause) return say("ポーズ中は できません"); if (V.air < 1 || V.anim >= 60) return say("いまは できません");
    if (put) { if (sess.tank > 2) return say("ボンベは 3 本まで"); if (V.air < 40) return say("エア 40% から ためられます"); sess.tank++; V.air -= 20; say("20% ためました"); } else { if (!sess.tank) return say("ボンベは からです"); if (V.air > 90) return say("いまは いっぱいです"); sess.tank--; sess.used++; V.air = Math.min(100, V.air + 20); say("20% もどしました"); } DS.write(0xC686, V.air); lastAir = { v: V.air, t: 0, lv: V.lv, own: true }; DS.buzz(20); K.kick("tank");
  }

  // ---- 絵 ----
  function block(t, x, y, s, a) {
    var c = t >> 8 & 7, g = DS.g; if (!c) return; if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false; var q = tiles[t];
    if (!q && art) { var p = VR.pic(16, 16), pal = art.pal.subarray(c * 4, c * 4 + 4); for (var i = 0; i < 4; i++) { var id = (t & 255) + i; VR.gb(p, art.v, (id < 128 ? id + 256 : id) * 16, pal, (i >> 1) * 8, (i & 1) * 8); } q = tiles[t] = p.done(); }
    if (q) g.drawImage(q, x, y, s, s); else { g.fillStyle = ["#000", "#f84080", "#50c820", "#20c0f8", "#f8a820", "#40d0b0", "#a03818", "#40a080"][c]; g.fillRect(x + 0.4, y + 0.4, s - 0.8, s - 0.8); } g.globalAlpha = 1;
  }
  function hero(V, x, y, s) { var g = DS.g; if (art && V.oam && V.oam.length === 8 && (V.oam[2] | V.oam[6])) { var k = "h" + V.oam[2] + "," + V.oam[3] + "," + V.oam[6] + "," + V.oam[7], q = tiles[k]; if (!q) { var p = VR.pic(16, 16); [0, 4].forEach(function (o) { var id = V.oam[o + 2] & 254, at = V.oam[o + 3], X = V.oam[o + 1] > V.oam[(o + 4 & 7) + 1] ? 8 : 0, pal = art.pal.subarray(32 + (at & 7) * 4, 36 + (at & 7) * 4); for (var i = 0; i < 2; i++) VR.gb(p, art.v, (id + (at & 64 ? 1 - i : i)) * 16 + (at & 8 ? 0x2000 : 0), pal, X, i * 8, at & 32, at & 64, true); }); q = tiles[k] = p.done(); } g.imageSmoothingEnabled = false; g.drawImage(q, x, y, s, s); } else { g.fillStyle = "#f04870"; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.45, 0, 7); g.fill(); g.fillStyle = "#ffe0c0"; g.beginPath(); g.arc(x + s / 2, y + s * 0.55, s * 0.28, 0, 7); g.fill(); } }
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { var x, y; g.fillStyle = K.grad(g, 0, 0, 0, h, ["#ffd860", "#ff9c60", "#f05890"]); g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.16)"; for (y = 0; y < 16; y++) for (x = 0; x < 21; x++) if ((x + y) % 2) { g.beginPath(); g.arc(x * 16, y * 16, 4.5, 0, 7); g.fill(); } }); }
  function plate(x, y, w, h, s, c) { K.card(x, y, w, h, { c: "#241c3c", c2: "#14102a", line: "#fff", lw: 1.4, r: 6, key: "p" }); if (s) { var g = DS.g, z = K.fitw(s, 9.5) + 14; K.rr(g, x + 5, y - 5, Math.min(w - 10, z), 13, 4); g.fillStyle = K.grad(g, 0, y - 5, 0, y + 8, c); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); K.fitx(s, x + 12, y - 3.4, 9.5, "#fff", "left", w - 24, true); } }
  function arrow(x, y, r, k, c) { var g = DS.g; g.save(); g.translate(x, y); g.rotate([0, Math.PI, Math.PI / 2, -Math.PI / 2][k]); g.fillStyle = c; g.beginPath(); g.moveTo(r, 0); g.lineTo(0, -r); g.lineTo(0, -r * 0.42); g.lineTo(-r, -r * 0.42); g.lineTo(-r, r * 0.42); g.lineTo(0, r * 0.42); g.lineTo(0, r); g.closePath(); g.fill(); g.restore(); }

  // ---- 1．ほる ----
  var MX = 7, MY = 5;
  function drawMap(V) {
    var g = DS.g, W = 7 * C, H = 19.5 * C, n = G && G.n, i; K.rr(g, MX - 3, MY - 3, W + 6, H + 6, 4); g.fillStyle = "#fff"; g.fill(); DS.rect(MX, MY, W, H, "#0a0818"); g.fillStyle = "#1a1830"; for (i = 0; i < 70; i++) { g.beginPath(); g.arc(MX + (i % 7 + 0.5) * C, MY + ((i / 7 | 0) * 2 + (i % 2) + 0.5) * C, 2.4, 0, 7); g.fill(); }
    if (!n) { K.fitx("まっています", MX + W / 2, MY + 90, 11, "#ffe8b0", "center", W - 8, true); return; } var far = null; if (G.way) far = G.way;
    g.save(); g.beginPath(); g.rect(MX, MY, W, H); g.clip(); for (i = 0; i < n.v.length; i++) { var c = n.v[i], x = MX + i % 7 * C, y = MY + (i / 7 | 0) * C; if (!c) continue; if (c === 7) { var floor = V.dep + (i / 7 | 0) - UP >= 92; if (floor) { g.fillStyle = (i % 2) ? "#48b890" : "#58c8a0"; g.fillRect(x, y, C, C); } else { g.fillStyle = "#241c3c"; g.fillRect(x, y, C, C); K.fitx("？", x + C / 2, y + 1.5, 7, "#5c5080", "center"); } continue; } var sh = n.mv[i] ? Math.sin(DS.tick * 2 + i) * 0.7 : 0; block(n.t[i], x + sh, y, C); if (n.mv[i] && DS.tick & 2) { g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x, y, C, C); } }
    var L = G.look[V.dir & 3]; if (L && L.at) { g.fillStyle = "rgba(255,255,255," + (0.18 + 0.22 * K.pulse(14)) + ")"; L.at.forEach(function (p) { g.fillRect(MX + p % 7 * C, MY + (p / 7 | 0) * C, C, C); }); if (L.fall) { g.fillStyle = L.hit ? "#ff3050" : "#ffd028"; L.fall.forEach(function (p) { var x = MX + (p % 7 + 0.5) * C, y = MY + ((p / 7 | 0) + 0.5) * C + K.pulse(12) * 2 - 1; g.beginPath(); g.moveTo(x - 3, y - 1.8); g.lineTo(x + 3, y - 1.8); g.lineTo(x, y + 2.6); g.closePath(); g.fill(); }); } }
    if (far) { g.fillStyle = "#fff"; far.path.slice(0, -1).forEach(function (p) { g.beginPath(); g.arc(MX + (p % 7 + 0.5) * C, MY + ((p / 7 | 0) + 0.5) * C, 1.7, 0, 7); g.fill(); }); g.strokeStyle = "#fff"; g.lineWidth = 1.4; g.beginPath(); g.arc(MX + (far.goal % 7 + 0.5) * C, MY + ((far.goal / 7 | 0) + 0.5) * C, C * 0.62 + K.pulse(12) * 2, 0, 7); g.stroke(); }
    hero(V, MX + (V.px / 16 - 0.5) * C, MY + (UP + Math.min(0.9, Math.max(-0.5, n.sub - 0.5))) * C, C); g.restore(); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 0.8; g.setLineDash([3, 2]); g.strokeRect(MX, MY + (UP - 4) * C, W, 9 * C); g.setLineDash([]);
  }
  function drawPlay(V) {
    back(); var g = DS.g, live = on(V) && G, i; drawMap(V); var d = live ? depth(V) : 0, m = Math.min(2, V.mode || 0);
    plate(90, 11, 108, 38, "ふかさ", HUD.dep); K.fitx(live ? d + "m" : "―", 192, 20, 20, "#fff", "right", 55, true); if (live) { K.fitx("レベル " + level(V), 97, 21, 9.5, "#ffd890", "left", 40, true); K.fitx("のこり " + V.lives, 97, 34, 9.5, "#ffb0c8", "left", 40, true); }
    plate(206, 11, 108, 38, live ? MODE[m] : "いちばん 深い", HUD.lv); K.fitx("さいこう", 213, 24, 9, "#a8e8ff", "left", 40, true); K.fitx((save.best[m] || 0) + "m", 307, 20, 16, live && d >= save.best[m] && d > 3 ? "#ffe838" : "#fff", "right", 62, true); if (live && sess) K.fitx("×" + V.xb + "　カプセル " + sess.caps, 307, 37, 8, "#a8e8ff", "right", 92, true);
    // エア
    plate(90, 60, 224, 40, "エア", HUD.air); var a = live ? V.air : 0, low = live && a <= 20; K.rr(g, 97, 72, 122, 12, 6); g.fillStyle = "#fff"; g.fill(); K.rr(g, 98.5, 73.5, 119, 9, 4.5); g.fillStyle = "#08060f"; g.fill(); if (a) { K.rr(g, 98.5, 73.5, Math.max(6, 119 * a / 100), 9, 4.5); g.fillStyle = low && DS.tick & 4 ? "#fff" : K.grad(g, 98, 0, 218, 0, ["#f83858", "#f8b020", "#30b8f8", "#2070f0"]); g.fill(); } K.fitx(live ? a + "%" : "", 98, 86, 10, low ? "#ff8098" : "#fff", "left", 30, true); K.fitx(live ? "やく " + Math.round(a * per / 1000) + " 秒" : "", 218, 86, 10, low ? "#ff8098" : "#c8ffa0", "right", 80, true);
    var tk = sess && live ? sess.tank : 0; K.btn("put", 224, 66, 41, 28, "ためる", false, { c: "#30a010", c2: "#187000", ink: "#fff", line: "#fff", z: 10.5 }); K.btn("use", 269, 66, 41, 28, "", tk > 0, { c: "#50486c", c2: "#342c50", on: "#fff2a0", on2: "#ffc030", ink: "#c8c0e0", inkOn: INK, line: "#fff", z: 10.5 }); K.fitx("つかう", 289.5, 69, 10, tk ? INK : "#c8c0e0", "center", 38, true); for (i = 0; i < 3; i++) { K.rr(g, 276 + i * 10, 82, 7, 9, 2.5); g.fillStyle = i < tk ? "#18b048" : "rgba(0,0,0,.3)"; g.fill(); if (i < tk) DS.rect(278 + i * 10, 80.5, 3, 2, "#18b048"); }
    // ほると どうなる
    plate(90, 111, 132, 99, "ほると どうなる", HUD.sc); var P = [[182, 148], [94, 148], [138, 176], [138, 119]]; P.forEach(function (q, k) {
      var L = live ? G.look[k] : null, x = q[0], y = q[1], act = live && (V.dir & 3) === k, some = L && L.c > 0 && L.c < 7; K.rr(g, x, y, 36, 26, 4); g.fillStyle = some ? L.hit ? "#701028" : L.fall && L.fall.length ? "#604808" : "#124a30" : "#2c2448"; g.fill(); g.strokeStyle = act ? "#fff" : "rgba(255,255,255,.25)"; g.lineWidth = act ? 1.8 : 0.8; g.stroke(); if (!some) { K.fitx(L && L.c === 7 ? "ゆか" : "―", x + 18, y + 8, 9, "#8078a8", "center"); return; }
      block(G.n.t[L.at[0]], x + 2, y + 2, 32 / 3); K.fitx(L.c === 5 ? "+20%" : L.c === 6 ? "×5回" : L.n + "こ", x + 34, y + 2.5, 9, "#fff", "right", 20, true); K.fitx(L.c === 5 ? "とれる" : L.hit ? "あたまの上！" : L.fall.length ? "くずれる" : "へいき", x + 18, y + 15.5, 8, L.hit ? "#ff90a8" : L.fall && L.fall.length ? "#ffe070" : "#90f0b0", "center", 33, true); });
    hero(V, 145, 148, 64 / 3); if (live && G.n.mv.some(function (q) { return q; })) K.fitx("ぐらぐら！", 114, 186, 9, DS.tick & 4 ? "#ff90a8" : "#fff", "center", 42, true);
    // カプセル
    plate(230, 111, 84, 99, "エアカプセル", HUD.rest); var w = live && G.way; if (w) { block(G.n.t[w.goal], 238, 122, 64 / 3); arrow(286, 133, 9 + K.pulse(14), w.path.length ? stepDir(w) : 2, "#20e0c0"); var S = []; if (w.dx) S.push((w.dx > 0 ? "右へ " : "左へ ") + Math.abs(w.dx)); if (w.dy) S.push((w.dy > 0 ? "下へ " : "上へ ") + Math.abs(w.dy)); S.forEach(function (s, k) { K.fitx(s, 272, 150 + k * 16, 13, "#fff", "center", 76, true); }); K.fitx(w.xs ? "×を " + w.xs + "こ こわす" : "×は よけられる", 272, 189, 9, w.xs ? "#ff90a8" : "#90f0b0", "center", 76, true); } else { K.fitx(live ? "この近くには" : "", 272, 146, 10, "#a8a0c8", "center", 76, true); K.fitx(live ? "ありません" : "―", 272, 160, 10, "#a8a0c8", "center", 76, true); }
    if (msgT > 0) { msgT--; K.rr(g, 98, 19, 208, 25, 12); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#f04080"; g.lineWidth = 2; g.stroke(); K.fitx(msg, 202, 25.5, 12, "#c01858", "center", 194, true); }
  }
  function stepDir(w) { var p = w.path[0], me = UP * 7 + G.n.x; return p === me + 1 || p === me - 6 ? 0 : p === me - 1 || p === me - 8 ? 1 : 2; }

  // ---- 2．きろく ----
  function drawRec(V) {
    back(); var g = DS.g, i, sel = pick >= 0 ? pick : on(V) ? Math.min(2, V.mode) : 0, ST = ["#a050c0", "#20b8f0", "#20b878", "#f0c818", "#f88020", "#f04870"];
    for (i = 0; i < 3; i++) { var x = 8 + i * 50, top = [500, 1000, 1000][i], b = save.best[i], on1 = i === sel; K.rr(g, x, 8, 46, 202, 6); g.fillStyle = on1 ? "#fff" : "#241c3c"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.stroke(); K.fitx(MODE[i], x + 23, 13, 9, on1 ? "#c01858" : "#fff", "center", 42, true); DS.rect(x + 12, 28, 22, 144, "#0a0818"); var H = 144 * Math.min(1, b / top), y = 0; for (var k = 0; k * 100 < b && k * 100 < top; k++) { var h = 144 * Math.min(100, b - k * 100) / top; DS.rect(x + 12, 28 + y, 22, h, ST[k % 6]); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 12, 28 + y, 22, 1); y += h; } if (H < 6) H = 0; hero(V, x + 14.5, 28 + Math.max(0, H - 16), 16); K.fitx(b + "m", x + 23, 176, 13, on1 ? INK : "#fff", "center", 42, true); K.fitx(String(save.score[i]), x + 23, 193, 9, on1 ? "#806888" : "#b8b0d8", "center", 42, true); DS.hit("m" + i, x, 8, 46, 202); }
    plate(162, 14, 152, 76, "100m ごとの さいそく", HUD.lv); for (i = 0; i < 10; i++) { var xx = 169 + (i / 5 | 0) * 74, yy = 25 + i % 5 * 12.6, t = save.lap[sel][i + 1]; if (sel === 0 && i > 4) break; DS.rect(xx, yy + 1, 7, 9, ST[i % 6]); K.fitx((i + 1) * 100 + "m", xx + 10, yy, 9.5, "#c8c0e8", "left", 30, true); K.fitx(t ? clock(t) : "―", xx + 68, yy, 10.5, t ? "#fff" : "#685f90", "right", 28, true); }
    plate(162, 102, 152, 108, "ちょうせんの 勲章", HUD.dep); MEDAL.forEach(function (q, k) { var x = 167 + k % 2 * 73, y = 112 + (k >> 1) * 20, ok = save.medal[k]; K.rr(g, x, y, 70, 18, 4); g.fillStyle = ok ? "#fff2a0" : "#342c50"; g.fill(); K.star(x + 9, y + 9, 6, ok ? "#f0a010" : "#5c5080"); K.fitx(q[0], x + 18, y + 4, 9.5, ok ? INK : "#b8b0d8", "left", 50, true); DS.hit("q" + k, x, y, 70, 18); }); K.fitx(info >= 0 ? MEDAL[info][1] : "カプセル ぜんぶで " + save.caps + "こ", 238, 195, 9.5, "#ffe8a0", "center", 144, true);
  }
  var info = -1;
  DS.dbg = function () { return { on: on(DS.V), sess: sess, per: per, save: save, look: G && G.look.map(function (q) { return q.c + ":" + (q.n || 0) + (q.hit ? "!" : "") + (q.fall ? "/" + q.fall.length : ""); }), way: G && G.way, end: G && G.n.end, d: on(DS.V) ? depth(DS.V) : -1 }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { "scene pause mode lives air dep lv xb px dir anim".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!V.sc) V.sc = [0, 0, 0]; if (!V.tm) V.tm = [0, 0, 0]; if (!V.py) V.py = [0, 0]; }, update: update, closed: persist,
    draw: function (g, V) { [drawPlay, drawRec][tab](V); K.tabs(TABS, tab, { bg: INK, on: "#fff", on2: "#ffe0ec", off: "#e03878", off2: "#a01850", inkOn: "#c01858", inkOff: "#fff", line: "#fff", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = -1; info = -1; } else if (id === "put" || id === "use") tank(id === "put"); else if (id[0] === "m") pick = +id[1]; else if (id[0] === "q") info = info === +id[1] ? -1 : +id[1]; }
  });
})();
