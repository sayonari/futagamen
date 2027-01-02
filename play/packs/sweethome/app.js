/* スウィートホームの下画面．読み取りと計算は core.js，手引きの文は data.js，絵と地図と名前は build.py が手元の ROM から作る（window.SH，assets/） */
(function () {
  "use strict";
  var D = window.SH, C = window.CO, T = window.SHT, V = DS.V, g, tab = +(DS.q.get("tab") || 0), m = C.m, z = C.z;
  var P = { night: "#0c0807", wall: "#1d120d", wood: "#3b2317", wood2: "#5a3825", gold: "#c8a25c", gold2: "#8a6a34", paper: "#ecdcb4", paper2: "#d9c392", ink: "#2c1a12", ink2: "#76543a", blood: "#9c2420", candle: "#ffd488", green: "#4f7a3c", blue: "#44699a", grey: "#8d8272", cream: "#f3e6c8" };
  var GC = ["#c94f3d", "#4f86c0", "#5d9a4a", "#b08a2e", "#8a62a8"];      // 組の色
  function t(s, x, y, zz, c, o) { return K.t(s, x, y, zz, c || P.ink, o); }
  function p(s, x, y, w, h, zz, c, o) { return K.p(s, x, y, w, h, zz, c || P.ink, o); }
  function serif(o) { var r = { f: "serif", b: 800 }, k; for (k in o) r[k] = o[k]; return r; }
  function rnd(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
  // ---------------- 背景・紙・額 ----------------
  function wallpaper() {
    return K.cache("wall", 320, 240, function (g) {
      var i, x; g.fillStyle = P.wall; g.fillRect(0, 0, 320, 240);
      for (x = 0; x < 320; x += 16) { g.fillStyle = "rgba(120,60,36,.13)"; g.fillRect(x, 0, 8, 240); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + 8, 0, .7, 240); }
      for (i = 0; i < 26; i++) { var a = (i % 13) * 26 + (i > 12 ? 13 : 0), b = (i > 12 ? 1 : 0); for (var j = 0; j < 7; j++) { g.save(); g.translate(a, j * 36 + b * 18 + 6); g.fillStyle = "rgba(200,140,80,.07)"; g.beginPath(); for (var k = 0; k < 8; k++) { var q = k * Math.PI / 4, r = k % 2 ? 2.4 : 6; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.fill(); g.restore(); } }
      var v = g.createRadialGradient(160, 100, 60, 160, 110, 210); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.62)"); g.fillStyle = v; g.fillRect(0, 0, 320, 240);
    });
  }
  function paper(x, y, w, h, seed) {
    K.draw(K.cache("pp" + w + "x" + h + (seed || 0), w + 4, h + 4, function (g) {
      var s = (seed || 0) * 31 + w, i; g.fillStyle = "rgba(0,0,0,.45)"; K.path(g, 2, 3, w, h, 3); g.fill(); var l = g.createLinearGradient(0, 0, w * .3, h); l.addColorStop(0, "#f2e5c2"); l.addColorStop(1, "#dcc796"); K.path(g, 1, 1, w, h, 2.5); g.fillStyle = l; g.fill(); g.save(); g.clip();
      for (i = 0; i < w * h / 90; i++) { g.fillStyle = "rgba(120,80,30," + (rnd(s + i) * .1).toFixed(3) + ")"; g.fillRect(rnd(s + i * 3) * w, rnd(s + i * 7) * h, 1 + rnd(s + i) * 5, .4); }
      var v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .68); v.addColorStop(0, "rgba(120,70,20,0)"); v.addColorStop(1, "rgba(110,60,20,.3)"); g.fillStyle = v; g.fillRect(0, 0, w + 2, h + 2); g.restore();
      K.path(g, 1.4, 1.4, w - .8, h - .8, 2.5); g.strokeStyle = "rgba(90,50,20,.55)"; g.lineWidth = .7; g.stroke();
    }), x - 1, y - 1);
  }
  // 金の額縁
  function gilt(x, y, w, h, thin) {
    K.draw(K.cache("gf" + w + "x" + h + (thin ? "t" : ""), w + 2, h + 2, function (g) {
      var b = thin ? 2 : 4; g.translate(1, 1); [["#4a3314", 0], ["#d9b871", .7], ["#8d6a2e", b * .45], ["#e8cd8c", b * .62], ["#3a2710", b - .5]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1] === 0 ? 1 : thin ? .8 : 1.1; g.strokeRect(q[1], q[1], w - q[1] * 2, h - q[1] * 2); });
      if (!thin) [[0, 0], [w, 0], [0, h], [w, h]].forEach(function (c) { g.fillStyle = "#d9b871"; g.beginPath(); g.arc(Math.min(w - 3.5, Math.max(3.5, c[0])), Math.min(h - 3.5, Math.max(3.5, c[1])), 2.6, 0, 7); g.fill(); g.fillStyle = "#7a5a24"; g.beginPath(); g.arc(Math.min(w - 3.5, Math.max(3.5, c[0])), Math.min(h - 3.5, Math.max(3.5, c[1])), 1.1, 0, 7); g.fill(); });
    }), x - 1, y - 1);
  }
  function plate(x, y, w, h, s, zz, on) { K.box(x, y + 1, w, h, 2, "rgba(0,0,0,.5)"); var l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, on ? "#f0d493" : "#c19a52"); l.addColorStop(.5, on ? "#cfa656" : "#94703a"); l.addColorStop(1, on ? "#a47c36" : "#6b4e24"); K.box(x, y, w, h, 2, l, "#3a2710", .8); t(s, x + w / 2, y + h / 2 - (zz || 11) * .56, zz || 11, on === false ? "#3a2710" : "#2a1a08", serif({ a: "c", w: w - 6 })); }
  function btn(id, x, y, w, h, s, zz, on) { plate(x, y, w, h, s, zz, on); DS.hit(id, x - 2, y - 2, w + 4, h + 4); }
  function spr(n, x, y, s, o) { K.spr(n, x, y, s, o); }
  function icon(id, x, y, s, o) { o = o || {}; if (id > 4) { spr("i" + id, x, y, s, o); return; } var a = g.globalAlpha; if (o.al !== undefined) g.globalAlpha *= o.al; g.save(); g.translate(x, y); g.scale(s, s); own(id); g.restore(); g.globalAlpha = a; }
  // 固有の道具のうち，ゲームに絵の無い物は自作
  function own(id) {
    var R = function (c, x, y, w, h) { g.fillStyle = c; g.fillRect(x, y, w, h); };
    if (id === 1) { R("#15100e", 1, 4, 14, 10); R("#6d7787", 2, 5, 12, 8); R("#9aa6b8", 2, 5, 12, 2); R("#15100e", 5, 2, 5, 2); R("#15100e", 5, 6, 6, 6); R("#bfe0ff", 6, 7, 4, 4); R("#4f86c0", 7, 8, 3, 3); R("#ffd488", 12, 6, 1, 1); }
    if (id === 2) { R("#15100e", 9, 0, 2, 9); R("#8a8f9c", 10, 0, 1, 9); R("#15100e", 2, 8, 12, 6); R("#b0473f", 3, 9, 10, 4); R("#dc7a68", 3, 9, 10, 1); R("#15100e", 3, 13, 3, 3); R("#15100e", 10, 13, 3, 3); R("#15100e", 0, 13, 4, 2); }
    if (id === 3) { R("#15100e", 2, 2, 6, 7); R("#e0b64c", 3, 3, 4, 5); R("#15100e", 4, 4, 2, 2); R("#15100e", 7, 5, 8, 3); R("#e0b64c", 7, 6, 7, 1); R("#15100e", 11, 8, 2, 3); R("#15100e", 14, 8, 1, 2); R("#e0b64c", 11, 7, 1, 3); }
    if (id === 4) { R("#15100e", 1, 4, 14, 10); R("#f4f0e6", 2, 5, 12, 8); R("#15100e", 5, 2, 6, 2); R("#cf3a30", 7, 6, 2, 6); R("#cf3a30", 5, 8, 6, 2); R("#c9c2b2", 2, 12, 12, 1); }
  }
  // ろうそく（ゆらぐ）．size は高さ
  function candle(x, y, size, life) {
    var f = Math.sin(DS.tick * .55 + x) * .5 + Math.sin(DS.tick * .23 + 1) * .5, h = size * .5, gl = g.createRadialGradient(x, y + size * .2, 0, x, y + size * .2, size * 1.5); gl.addColorStop(0, "rgba(255,200,110," + (.3 + f * .06).toFixed(3) + ")"); gl.addColorStop(1, "rgba(255,180,90,0)"); g.fillStyle = gl; g.fillRect(x - size * 1.5, y - size * 1.3, size * 3, size * 3);
    g.fillStyle = "#e9dfc6"; g.fillRect(x - size * .13, y + size * .42, size * .26, h); g.fillStyle = "#b9a88a"; g.fillRect(x + size * .04, y + size * .42, size * .09, h); g.fillStyle = "#3a2a20"; g.fillRect(x - .3, y + size * .32, .7, size * .12);
    var w = size * .13 * (life || 1), q = f * size * .03; g.fillStyle = "#ff9a3c"; g.beginPath(); g.moveTo(x + q, y - size * .06 * (life || 1)); g.quadraticCurveTo(x + w * 1.3, y + size * .24, x, y + size * .37); g.quadraticCurveTo(x - w * 1.3, y + size * .24, x + q, y - size * .06 * (life || 1)); g.fill(); g.fillStyle = "#fff0b8"; g.beginPath(); g.ellipse(x, y + size * .26, w * .45, size * .09, 0, 0, 7); g.fill();
  }
  // 人の顔
  function face(i, x, y, s, a) {
    g.fillStyle = "#120c0a"; g.fillRect(x, y, s, s); var gl = g.createRadialGradient(x + s * .5, y + s * .35, 1, x + s * .5, y + s * .4, s * .7); gl.addColorStop(0, "rgba(150,100,60,.5)"); gl.addColorStop(1, "rgba(60,30,20,0)"); g.fillStyle = gl; g.fillRect(x, y, s, s);
    if (K.has("f" + i)) { var q = ART["f" + i], k = a && a.dead; g.save(); g.globalCompositeOperation = "lighten"; if (k) g.globalAlpha = .35; g.drawImage(DS.img.art, q[0], q[1], 64, 64, x, y, s, s); g.restore(); }
    if (a && !a.dead && a.hp <= a.mx * .3) { g.fillStyle = "rgba(160,20,16," + (.2 + .12 * Math.sin(DS.tick * .3)).toFixed(3) + ")"; g.fillRect(x, y, s, s); }
    gilt(x - 1.5, y - 1.5, s + 3, s + 3, 1);
  }
  function bar(x, y, w, h, r, col) { g.fillStyle = "#1a0f0a"; g.fillRect(x, y, w, h); g.fillStyle = "#5b4630"; g.fillRect(x + .7, y + .7, w - 1.4, h - 1.4); r = Math.max(0, Math.min(1, r)); if (r > 0) { g.fillStyle = col; g.fillRect(x + .7, y + .7, (w - 1.4) * r, h - 1.4); g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(x + .7, y + .7, (w - 1.4) * r, (h - 1.4) * .35); } }
  function hpc(a) { var r = a.hp / a.mx; return r <= .25 ? "#c43a2c" : r <= .5 ? "#cf8f2c" : "#6a9a46"; }

  // ---------------- タブ ----------------
  var TABS = [["いま", 38], ["館", 28], ["5人", -1], ["道具", 16], ["手帳", 51]];
  function tabs() {
    var w = 64, y = 214; g.fillStyle = "#170d09"; g.fillRect(0, y, 320, 26); g.fillStyle = "#6a4a22"; g.fillRect(0, y, 320, .8);
    TABS.forEach(function (q, i) { var on = i === tab, x = i * w; if (on) { var l = g.createLinearGradient(0, y, 0, 240); l.addColorStop(0, "#5a3a22"); l.addColorStop(1, "#3a2316"); g.fillStyle = l; g.fillRect(x + 1, y + 1, w - 2, 25); g.fillStyle = P.candle; g.fillRect(x + 8, y + .5, w - 16, 1.4); }
      var tw = K.tw(q[0], 12, serif({})), x0 = x + (w - Math.min(tw, 40) - 17) / 2, al = on ? 1 : .55; if (q[1] > 0) spr("i" + q[1], x0, y + 6.5, .9, { al: al }); else spr("p02", x0, y + 6, .95, { al: al }); t(q[0], x0 + 17, y + 7, 12, on ? P.cream : "#a08a6c", serif({ w: 40 })); DS.hit("tab:" + i, x, y - 3, w, 29); if (i) { g.fillStyle = "#3a2416"; g.fillRect(x, y + 4, .8, 18); } });
  }

  // ---------------- 道あんない ----------------
  var goal = null, route = null, rkey = "", rt = -99, arrived = 0;      // goal＝{k:"item"|"at"|"who"|"room", …, label}
  function setGoal(q) { goal = q; if (q && q.k === "item") q.held = heldN(q.id); route = null; rkey = ""; arrived = 0; DS.save("goal", q && q.k !== "step" ? q : q ? { k: "step", id: q.id } : null); }
  function heldN(id) { return C.ready ? C.items().filter(function (v) { return v.id === id && v.who !== undefined; }).length : 0; }
  function goalPos(q) {
    if (!q) return null; if (q.k === "at") return q.p; if (q.k === "who") { var a = C.who(q.i); return a.pos; } if (q.k === "step") { var s = T.step.filter(function (v) { return v.id === q.id; })[0]; return s && !s.done() ? s.to() : null; }
    if (q.k === "item") { var L = C.items().filter(function (v) { return v.id === q.id && (q.n === undefined || v.k === q.n) && v.who === undefined; }); return L.length ? [L[0].r, L[0].x, L[0].y, L] : null; } return null;
  }
  function goalName(q) { if (!q) return ""; if (q.k === "who") return C.name(q.i); if (q.k === "item") return D.item[q.id]; if (q.k === "step") { var s = T.step.filter(function (v) { return v.id === q.id; })[0]; return s ? s.name : ""; } return q.label; }
  function findRoute(pos, from, team, next) { var lv = C.who(team[0]).act & 2 ? 1 : 0;
    if (pos[3] && pos[3].length > 1) { var F2 = pos[3].map(function (v) { return C.near(v.r, v.x, v.y); }), rr = C.route(from, function (c) { return F2.some(function (f) { return f(c); }); }, team, { here: 1, lev: lv }); if (rr) { var e0 = C.at(rr.path[rr.path.length - 1]); rr.to = pos[3].filter(function (v) { return v.r === e0[0] && Math.abs(v.x - e0[1]) + Math.abs(v.y - e0[2]) === 1; }).map(function (v) { return [v.r, v.x, v.y]; })[0]; } return rr; } if (next) return C.route(from, C.near(pos[0], pos[1], pos[2]), team, { here: 1, lev: lv }); var c = C.cell(pos[0], pos[1], pos[2]), o = C.O(c), w = c >= 0 && C.walkable(c) && !(o && o[0] !== "item"); return C.route(from, w && !(o && o[0] === "item") ? C.onto(pos[0], pos[1], pos[2]) : C.near(pos[0], pos[1], pos[2]), team, { here: 1, lev: lv }) || (w ? null : C.route(from, C.onto(pos[0], pos[1], pos[2]), team, { here: 1, lev: lv })); }
  function guide() {
    if (!goal || !C.walking()) return; if (goal.k === "item" && goal.held !== undefined && heldN(goal.id) > goal.held) { say(D.item[goal.id] + "を 手に入れた"); setGoal(null); return; } var c = C.cur(), me = C.who(c).pos, q = goalPos(goal); if (!q) { if (goal.k !== "who") setGoal(null); return; }
    var k = me.join() + "|" + q.slice(0, 3).join() + (q[3] ? q[3].length : "") + "|" + C.gver + "|" + C.group(c).join() + "|" + (C.O(C.cell(q[0], q[1], q[2])) || [""])[0], pc = C.cell(me[0], me[1], me[2]); if (k === rkey) return;
    if (route && rkey.split("|").slice(1).join("|") === k.split("|").slice(1).join("|")) { var i = route.path.indexOf(pc); if (i >= 0) { route.path = route.path.slice(i); route.need = route.need.filter(function (n) { n.at -= i; return n.at > 0; }); rkey = k; arrived = route.path.length <= 1 ? DS.tick : 0; return; } }
    if (DS.tick - rt < 4) return; rt = DS.tick; rkey = k; route = findRoute(q, me, C.group(c), goal.k === "who"); arrived = route && route.path.length <= 1 ? DS.tick : 0;
  }
  function needText(n) {
    var nm = function (ids) { return D.item[ids.filter(function (v) { return C.has(C.group(C.cur()), [v]) >= 0; })[0] || ids[0]]; }, have = n.ids.length ? C.has(C.group(C.cur()), n.ids) : -2, any = n.ids.length ? C.has([0, 1, 2, 3, 4], n.ids) : -2, w = { door: "{}で扉を あける", rock: "{}で岩を くだく", mirror: "鏡を たおして {}で割る", gap: "{}を わたす", log: "{}を わたす", ladder: "{}を 掛ける", post: "{}で わたる", rope: "{}で ひもを焼く", ropev: "{}で ひもを焼く", glass: "{}で ガラスを どける", shade: "{}で 影を消す", logs: "{}で 木を切る", water: "{}で 像を くだく", flame: "{}で 火を しずめる", gate: "{}で 格子を あける", statueg: "{}で 像を とかす", boat: n.n > 2 ? "ボートは 2人まで．「なかま」で わかれて のる" : "ボートに のる（2人まで）", push: "像を おす", echo: "立ちふさがる霊を たおすと 先へ 行ける", flow: "流れに入ると 右へ 流される．組は はぐれる", stuck: "像が じゃま．部屋に 入りなおすと もどる", wear: "{}を つかって 身につける", slide: "流される床．{}を つけていれば 流されない", sticky: "5歩つづけて歩くと 動けなくなる床", weak: "板が 弱い（あと " + (n.n || 0) + "人ぶん）．人をへらすか 新しい板を", event: "いまは 通れない（話が進むと ひらく）" }[n.why] || "";
    if (n.why === "gap" && route) { var ng = route.need.filter(function (q) { return q.why === "gap"; }).length, hv = C.items().filter(function (q) { return (q.id === 11 || q.id === 12) && q.who !== undefined && C.group(C.cur()).indexOf(q.who) >= 0; }).length; if (ng > hv) return ["板が " + ng + "まい 要る（いま " + hv + "まい）", 2, any]; }
    var s = w.replace("{}", nm(n.ids)); return [s, n.why === "weak" || n.why === "stuck" || n.why === "boat" && n.n > 2 ? 2 : have >= 0 || have === -2 ? 0 : any >= 0 ? 1 : 2, any];
  }

  // ---------------- 地図 ----------------
  var RC = {}, RO = [], mapv = { x: 190, y: 235, s: 1.2, tx: null }, sel = null, show = DS.load("show", { it: 1, hint: 1 });
  function roomCanvas(r) {      // 部屋の絵（1マス 16 点）．印が変わったら作り直す
    var R = D.room[r], ver = R.d.map(function (d) { return d[2] !== undefined && C.bit(d[2]) ? "1" : ""; }).join(".") + (D.blood[r] && m(0x6105) & 0x80 ? "b" : ""), q = RC[r]; if (q && q.ver === ver) { RO.splice(RO.indexOf(r), 1); RO.push(r); return q.c; }
    var c = q ? q.c : document.createElement("canvas"); c.width = R.w * 16; c.height = R.h * 16; var h = c.getContext("2d"), im = DS.img.tile, i; for (i = 0; i < R.cc.length; i++) { var d = R.d[R.cc[i]], n = d[2] !== undefined && C.bit(d[2]) ? d[3] : d[0]; h.drawImage(im, n % 64 * 16, (n >> 6) * 16, 16, 16, i % R.w * 16, (i / R.w | 0) * 16, 16, 16); }
    if (D.blood[r] && m(0x6105) & 0x80) { var bd = h.getImageData(0, 0, c.width, c.height), px = bd.data; for (i = 0; i < px.length; i += 4) for (var b = 0; b < D.blood[r].length; b++) { var w = D.blood[r][b]; if (px[i] === w[0] && px[i + 1] === w[1] && px[i + 2] === w[2]) { px[i] = w[3]; px[i + 1] = w[4]; px[i + 2] = w[5]; break; } } h.putImageData(bd, 0, 0); }      // ふんすいの水が 血になったあとの色（ゲームと同じ色の入れかえ）
    RC[r] = { c: c, ver: ver }; if (!q) { RO.push(r); if (RO.length > 7) delete RC[RO.shift()]; } return c;
  }
  var OBS = { man: 1, butler: 1, ghost: 1, maid: 1, note: 1, bones: 1, blood: 1, paper: 1, doll: 1, diary: 1, yama: 1 }, BIGS = { boulder: 1, bigwisp: 1 };
  function sprAt(n, x, y, s, o) { var a = ART[n]; if (!a) return; o = o || {}; o.c = 1; spr(n, x, y, s, o); }
  // ox,oy＝部屋の左上の画面の場所（マスの大きさ u）
  function roomObjs(r, ox, oy, u, full) {
    var R = D.room[r], s = u / 16;
    var lv = C.liveIn(r) && full; R.o.forEach(function (e, i) { if (!e[0] || !C.there(R, e) || lv && C.LIVE[e[3]] || BIGS[e[0]] || e[0] === "wisp" || e[0] === "chaser" || e[0] === "bat" || e[0] === "lady") return; var x = e[1] - R.x, y = e[2] - R.y; if (x < 0 || y < 0 || x >= R.w || y >= R.h) return; if (!full && OBS[e[0]] === undefined && u < 7) return; sprAt(e[0], ox + (x + .5) * u, oy + (y + .5) * u, Math.max(s, .34), { al: e[0] === "shade" ? .85 : 1 }); if (show.hint && e[5] && OBS[e[0]] && u > 5 && !T.log[e[5]]) { var yy = oy + y * u - 2 + Math.sin(DS.tick * .2 + i) * .8; g.fillStyle = P.blood; g.beginPath(); g.arc(ox + (x + .9) * u, yy + 2, Math.max(1.6, u * .13), 0, 7); g.fill(); } });
    if (show.hint) R.f.forEach(function (f) { if (f[0] < 0x30) return; var x = f[1] + f[3] / 2 - R.x, y = f[2] - R.y; if (u > 5 && !T.log[D.fres[f[0] - 0x30]]) { g.fillStyle = P.blood; g.beginPath(); g.arc(ox + (x + .8) * u, oy + y * u, Math.max(1.6, u * .13), 0, 7); g.fill(); } });
  }
  function itemsIn(r) { return C.items().filter(function (q) { return q.r === r && q.who === undefined && !q.hid; }); }
  function hiddenName(q) { return T.big[q.id] && q.who === undefined && !seen[q.r] && !opened["i" + q.id]; }
  function drawItems(r, ox, oy, u) { if (!show.it) return; var R = D.room[r]; itemsIn(r).forEach(function (q) { var x = ox + (q.x - R.x + .5) * u, y = oy + (q.y - R.y + .5) * u; if (u < 5) { g.fillStyle = hiddenName(q) ? "#e9dfc6" : T.big[q.id] ? "#ffd24a" : "#e0a84a"; g.fillRect(x - 1, y - 1, 2, 2); return; } if (hiddenName(q)) { g.globalAlpha *= 1; K.box(x - u * .4, y - u * .4, u * .8, u * .8, u * .2, "rgba(40,20,10,.75)", P.gold, .8); t("？", x, y - u * .36, u * .62, P.candle, { a: "c" }); } else if (!q.set) icon(q.id, x - u * .45, y - u * .45, u * .9 / 16); g.globalAlpha = 1; }); }
  function drawPeople(f, u, ids) {      // f(部屋, x, y) → 画面の場所 か null
    var G = C.groups(), cu = C.cur(); G.forEach(function (q, gi) { q.forEach(function (i, k) { var a = C.who(i), pp = a.pos, w = f(pp[0], pp[1], pp[2]); if (!w || ids && ids.indexOf(i) < 0) return; var big = Math.max(u / 16, .62), on = q.indexOf(cu) >= 0; if (k && u < 9) { w = [w[0] + k * 5, w[1]]; }
      if (!k) { g.strokeStyle = a.dead ? "#888" : GC[gi % 5]; g.lineWidth = on ? 1.6 : 1.1; g.globalAlpha = on ? .6 + .4 * Math.sin(DS.tick * .25) : .9; g.beginPath(); g.arc(w[0], w[1], Math.max(5.5, u * .75) + (on ? Math.sin(DS.tick * .25) * .8 : 0), 0, 7); g.stroke(); g.globalAlpha = 1; }
      sprAt(a.dead || a.down ? "down" + i : "p" + i + (C.walking() && ob(0x55F + i) < 4 && a.room === C.who(cu).room ? ob(0x55F + i) : 2), w[0], w[1], big, { al: a.dead ? .6 : 1 }); }); });
  }
  function ob(a) { return C.ob(a); }
  function pathOn(f, u) {      // 道すじの点
    if (!route || !route.path.length) return; g.fillStyle = P.candle; var n = 0, ph = DS.tick >> 1; route.path.forEach(function (c, i) { var q = C.at(c), w = f(q[0], q[1], q[2]); if (!w) { return; } var st = u < 3 ? 1 : 1; n++; if (u < 5 && i % 2) return; var on = (i + 400 - ph) % 6 === 0; g.globalAlpha = on ? 1 : .75; g.fillStyle = on ? "#fff3cf" : "#ffb648"; var s = Math.max(1.3, u * (on ? .2 : .14)); g.beginPath(); g.arc(w[0], w[1], s, 0, 7); g.fill(); }); g.globalAlpha = 1;
    route.need.forEach(function (q) { var a = C.at(q.c), w = f(a[0], a[1], a[2]); if (!w || u < 5 || !q.ids.length) return; var x = needText(q), id = q.ids.filter(function (v) { return C.has(C.group(C.cur()), [v]) >= 0; })[0] || q.ids[0]; K.box(w[0] - 6, w[1] - 15, 12, 12, 3, x[1] ? "#5a1512" : "#3a2a16", x[1] ? "#e0705c" : P.gold, .8); icon(id, w[0] - 5, w[1] - 14, 10 / 16); });
    var e = route.path[route.path.length - 1], q = route.to || goalPos(goal), w = q && f(q[0], q[1], q[2]); if (w) { var b = Math.abs(Math.sin(DS.tick * .18)) * 3; g.fillStyle = P.blood; g.strokeStyle = "#ffe2b0"; g.lineWidth = .8; g.beginPath(); g.moveTo(w[0], w[1] - 3 - b); g.lineTo(w[0] - 4, w[1] - 11 - b); g.arc(w[0], w[1] - 12 - b, 4, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); }
  }
  // いまの部屋のまわり
  function local(x, y, w, h, u) {
    var me = C.who(C.cur()), r = me.pos[0], R = D.room[r]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = "#000"; g.fillRect(x, y, w, h); if (!R) { g.restore(); return; }
    var px = me.pos[1], py = me.pos[2]; if (C.walking() && C.ob(0x46C + C.cur())) { px = (C.ob(0x451 + C.cur()) * 256 + C.ob(0x46C + C.cur())) / 16 - .5; py = (C.ob(0x4A2 + C.cur()) * 256 + C.ob(0x4BD + C.cur())) / 16 - .5; }
    lx.x += (px - lx.x) * (Math.abs(px - lx.x) > 8 || lx.r !== r ? 1 : .35); lx.y += (py - lx.y) * (Math.abs(py - lx.y) > 8 || lx.r !== r ? 1 : .35); lx.r = r;
    var W = R.w * u, H = R.h * u, ox = W <= w ? x + (w - W) / 2 : Math.min(x, Math.max(x + w - W, x + w / 2 - (lx.x - R.x + .5) * u)), oy = H <= h ? y + (h - H) / 2 : Math.min(y, Math.max(y + h - H, y + h / 2 - (lx.y - R.y + .5) * u)), f = function (q, a, b) { return q === r ? [ox + (a - R.x + .5) * u, oy + (b - R.y + .5) * u] : null; };
    g.imageSmoothingEnabled = u < 16; g.drawImage(roomCanvas(r), ox, oy, W, H); g.imageSmoothingEnabled = false; doors(r, f, u); roomObjs(r, ox, oy, u, 1); drawItems(r, ox, oy, u); if (z(0xEE) && C.walking()) { var q0 = f(r, px, py), d = g.createRadialGradient(q0[0], q0[1], u * 1.5, q0[0], q0[1], u * 8); d.addColorStop(0, "rgba(6,4,10,.05)"); d.addColorStop(1, "rgba(6,4,10,.62)"); g.fillStyle = d; g.fillRect(x, y, w, h); } movers(r, f, u); pathOn(f, u); drawPeople(f, u); g.restore(); lx.f = [r, ox, oy, u];
  }
  // 動きまわる影・岩・こうもり（いまの場所をメモリから）
  var MV = { 0x16: "wisp", 0x19: "bigwisp", 0x1A: "boulder", 0x1B: "bat", 0x22: "chaser", 0x33: "armor", 0x34: "armor", 0x35: "armor", 0x36: "armor", 0x2F: "armor", 0x30: "armor", 0x31: "armor", 0x32: "armor" };
  function movers(r, f, u) { var md = z(0x51); if (C.liveIn(r)) C.liveObjs().forEach(function (v) { var w = f(r, v[1] - .5, v[2] - .5); if (w) sprAt(C.LIVE[v[0]], w[0], w[1], u / 16); }); if (z(0x50) !== 1 || (md !== 2 && md !== 4 && md !== 0x0A)) return; for (var k = 6; k < 27; k++) { var n = MV[ob(0x41B + k)]; if (!n || !ob(0x400 + k)) continue; var w = f(r, (ob(0x451 + k) * 256 + ob(0x46C + k)) / 16 - .5, (ob(0x4A2 + k) * 256 + ob(0x4BD + k)) / 16 - .5); if (!w) continue; sprAt(n, w[0], w[1], u / 16); if (n !== "bat") { g.strokeStyle = "rgba(230,70,50," + (.5 + .3 * Math.sin(DS.tick * .4)).toFixed(2) + ")"; g.lineWidth = 1.2; g.beginPath(); g.arc(w[0], w[1], u * (n === "wisp" || n === "chaser" ? .8 : 1.7), 0, 7); g.stroke(); } } }
  var lx = { x: 0, y: 0, r: -1 };
  var DK = { 0x11: [3, "#d9b04c"], 0x12: [34, "#9aa6b8"], 0x13: [26, "#d98a4c"], 0x15: [27, "#ffd24a"], 0x17: [28, "#8ac0d8"], 0x08: [16, "#b0a090"], 0x14: [16, "#a8d0e8"] };
  function doors(r, f, u) { var R = D.room[r]; if (u < 5) return; R.e.forEach(function (e) { var k = C.kindAt(r, e[0], e[1]), q = DK[k], w = f(r, e[0], e[1]); if (!w || !D.room[e[2]]) return; if (q && k !== 8) { K.box(w[0] - u * .42, w[1] - u * .42, u * .84, u * .84, u * .2, "rgba(20,10,6,.72)", q[1], .9); icon(q[0], w[0] - u * .36, w[1] - u * .36, u * .72 / 16); } }); }
  function world(x, y, w, h) {
    var s = mapv.s, u = s, ox = x + w / 2 - mapv.x * s, oy = y + h / 2 - mapv.y * s, im = DS.img.map; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); K.draw(wallpaper(), 0, 0); g.fillStyle = "rgba(8,4,3,.45)"; g.fillRect(x, y, w, h);
    var f = function (r, a, b) { var R = D.room[r]; return R ? [ox + (R.X + a - R.x + .5) * s, oy + (R.Y + b - R.y + .5) * s] : null; };
    Object.keys(D.room).forEach(function (r) { r = +r; var R = D.room[r], X = ox + R.X * s, Y = oy + R.Y * s, W = R.w * s, H = R.h * s; if (X > x + w || Y > y + h || X + W < x || Y + H < y) return; g.fillStyle = "#000"; g.fillRect(X - .8, Y - .8, W + 1.6, H + 1.6); if (s > 5.5) { g.imageSmoothingEnabled = s < 16; g.drawImage(roomCanvas(r), X, Y, W, H); } else { g.imageSmoothingEnabled = s < 4; g.drawImage(im, R.X * 4, R.Y * 4, R.w * 4, R.h * 4, X, Y, W, H); } g.imageSmoothingEnabled = false; g.strokeStyle = "rgba(200,162,92,.5)"; g.lineWidth = .6; g.strokeRect(X - .8, Y - .8, W + 1.6, H + 1.6); });
    links(f, s);
    Object.keys(D.room).forEach(function (r) { r = +r; var R = D.room[r], X = ox + R.X * s, Y = oy + R.Y * s; if (X > x + w || Y > y + h || X + R.w * s < x || Y + R.h * s < y) return; if (s >= 3) { doors(r, f, s); roomObjs(r, X, Y, s, s > 7); } drawItems(r, X, Y, s); if (s > 2.1) t(T.room[r], X + 1, Y + 1, Math.min(10, 5 + s * .8), P.cream, serif({ o: "#150c08", ow: 2.2, w: Math.max(30, R.w * s - 2) })); });
    pathOn(f, s); drawPeople(f, s);
    if (s <= 2.1) D.area.forEach(function (a, i) { var q = D.pos[i], X = ox + (q[0] + a[1] / 2) * s, Y = oy + q[1] * s - 11, W = K.tw(a[0], 10.5, serif({})) / 2 + 7; if ([0, 1, 2, 3, 4].some(function (k) { var v = C.who(k).pos, w = f(v[0], v[1], v[2]); return w && Math.abs(w[0] - X) < W && w[1] > Y - 6 && w[1] < Y + 18; })) Y -= 13; t(a[0], X, Y, 10.5, P.candle, serif({ a: "c", o: "#150c08", ow: 2.6 })); });
    g.restore();
  }
  // 部屋と部屋のつながり（同じ区域の中だけ細い線で．となりの区域へは小さな矢印）
  function links(f, s) { g.lineWidth = Math.max(.5, s * .14); g.strokeStyle = "rgba(255,212,136,.4)"; g.beginPath(); Object.keys(D.room).forEach(function (r) { r = +r; D.room[r].e.forEach(function (e) { if (!D.room[e[2]] || e[2] < r || C.exitOf(C.cell(r, e[0], e[1])) === undefined) return; var a = f(r, e[0], e[1]), b = f(e[2], e[3], e[4]); if (!a || !b) return; var d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); if (d < 3 || d > 70 * s) return; g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * .12, (a[1] + b[1]) / 2 - (b[0] - a[0]) * .12, b[0], b[1]); }); }); g.stroke(); }

  // ---------------- 見張り（知らせ） ----------------
  var seen = DS.load("seen", {}), opened = DS.load("opened", {}), log = DS.load("log", {}), run = DS.load("run", 0); T.log = log;
  function warns() {
    var o = [], cu = C.cur(), A = [0, 1, 2, 3, 4].map(C.who), G = C.groups(), me = A[cu];
    A.forEach(function (a) { if (a.dead) return; var n = C.name(a.i);

      if (a.hp <= Math.max(10, a.mx * .25)) o.push([0, n + "の体力が 残り" + a.hp, a.i]); else if (a.hp <= a.mx * .4) o.push([2, n + "の体力が へっている", a.i]);
      if (!a.st && a.down === 1 && a.i !== cu) o.push([1, n + "が 動けずに 助けを まっている", a.i]); });
    var I = A.filter(function (a) { return !a.dead && a.st; }); if (I.length) { var kit = A.filter(function (a) { return !a.dead && (a.slot.indexOf(4) >= 0 || a.slot.indexOf(9) >= 0); })[0], wst = I.some(function (a) { return a.st === 2 || a.st === 4; }), ks = I.every(function (a) { return a.st === I[0].st; }), near = kit && C.group(cu).indexOf(kit.i) >= 0, nn = I.length > 2 ? I.length + "人" : I.map(function (a) { return C.name(a.i); }).join("と"); o.push([wst || I.some(function (a) { return a.hp < 40; }) ? 0 : 1, nn + "が " + (ks ? T.st[I[0].st] : "ぐあいが悪い") + "．" + (kit ? near ? D.item[kit.slot.indexOf(4) >= 0 ? 4 : 9] + "を 使おう" : C.name(kit.i) + "の" + D.item[kit.slot.indexOf(4) >= 0 ? 4 : 9] + "で なおせる" : "クッキーで なおせる"), kit ? (near ? I[0].i : -2) : -1, kit ? (near ? 0 : kit.i) : 9]); }
    if (C.walking()) { var wn = 0, wd = 7; for (var k = 6; k < 27; k++) { var ty = ob(0x41B + k); if (!ob(0x400 + k) || ty !== 0x16 && ty !== 0x22) continue; var ds = Math.abs((ob(0x451 + k) << 8 | ob(0x46C + k)) / 16 - me.pos[1] - .5) + Math.abs((ob(0x4A2 + k) << 8 | ob(0x4BD + k)) / 16 - me.pos[2] - .5); if (ds < wd) { wd = ds; wn = ty; } } if (wn) o.push([1, wn === 0x16 ? "ひとだまに さわると 先頭の人が とばされる" : "影に さわると 先頭の人が とばされる", -1]); }
    if (me.down === 1 && !me.dead && !me.st) o.push([0, C.name(cu) + "は 動けない．「こうたい」で 助けよう", -1]);
    G.forEach(function (q) { if (q.length === 1 && q[0] !== cu && !A[q[0]].dead && A[q[0]].pos[0] !== me.pos[0] && !A[q[0]].down) o.push([2, C.name(q[0]) + "が ひとりで「" + T.room[A[q[0]].room] + "」に のこっている", q[0]]); });
    [0, 1, 2, 3, 4].forEach(function (i) { var b = T.sub[i]; if (A[i].dead && C.has([0, 1, 2, 3, 4].filter(function (k) { return !A[k].dead; }), [b[1]].concat(b[2])) < 0) o.push([3, D.item[b[1]] + "の代わりは " + D.item[b[2][0]], -1, b[2][0]]); });
    o.sort(function (a, b) { return a[0] - b[0]; }); return o;
  }
  function weather(me) {      // 敵の気配：次に出るまでの歩数（ゲームの数え）
    var z0 = C.zone(me.pos[0], me.pos[1], me.pos[2]); if (!z0) return null; var n = V.foot === undefined ? 99 : V.foot; if (n >= 128) n = 0; return { n: n + 1, list: z0 };
  }

  // ---------------- いま ----------------
  var zoom = DS.load("zoom", 10);
  function now() {
    if (C.battle() && F) return fight(); if (C.closeup()) return closeup(); var me = C.who(C.cur());
    gilt(3, 3, 314, 146); local(7, 7, 306, 138, zoom);
    // 部屋の名前
    var nm = T.room[me.pos[0]] || "", ar = D.room[me.pos[0]] ? D.area[D.room[me.pos[0]].a][0] : "", w = Math.min(150, K.tw(nm, 12, serif({})) + 16); K.box(7, 7, Math.max(w, K.tw(ar, 8) + 12), 27, 0, "rgba(16,8,5,.78)"); if (ar !== nm) t(ar, 12, 9, 8, P.gold, {}); t(nm, 12, ar === nm ? 14 : 18, 12, P.cream, serif({ w: w - 8 }));
    var q = weather(me); if (q) { var life = q.n > 30 ? 1 : q.n > 12 ? .75 : .45; K.box(247, 7, 66, 27, 0, "rgba(16,8,5,.78)"); candle(256, 12, 16, life); t("敵の けはい", 266, 9, 7.5, P.gold, { w: 45 }); t(q.n > 30 ? "まだ遠い" : q.n > 12 ? "近づく" : "すぐそこ", 266, 18, 10.5, q.n > 12 ? P.cream : "#ff9a7a", serif({ w: 45 })); DS.hit("sense", 247, 7, 66, 27); } else { K.box(262, 7, 51, 15, 0, "rgba(16,8,5,.78)"); t("敵は 出ない", 265, 10, 8, "#b8d09a", { w: 46 }); }
    btn("z+", 291, 104, 20, 18, "＋", 12); btn("z-", 291, 125, 20, 18, "−", 12);
    if (bubble && DS.tick - bubble.t < 110) { paper(40, 36, 240, 34, 5); p(bubble.s, 48, 40, 224, 28, 10, P.ink, { v: "m", a: "c" }); }
    // つぎの目当て・道
    strip(151); people(0, 176);
  }
  function strip(y) {
    var w = warns(), a = w.length && (w[0][0] < 2 || !goal) && (DS.tick >> 6) % (goal ? 2 : 1) === 0 ? w[0] : goal ? null : w[0];
    paper(4, y, 312, 22, 2);
    if (a) { g.fillStyle = a[0] ? "#a87a2c" : P.blood; g.beginPath(); g.moveTo(14, y + 5); g.lineTo(20, y + 16.5); g.lineTo(8, y + 16.5); g.fill(); t("！", 14, y + 6.5, 9, "#fff", { a: "c" }); t(a[1], 26, y + 5, 11, a[0] ? P.ink : P.blood, { w: 226 }); if (a[2] === -2) btn("gowho:" + a[3], 258, y + 3, 54, 15, "よびに行く", 9); else if (a[3]) btn("item:" + a[3], 258, y + 3, 54, 15, "どこに？", 9); else if (a[2] >= 0) btn("who:" + a[2], 258, y + 3, 54, 15, "ようす", 9); return; }
    if (goal) { var nd = route && route.need[0], nt = nd && needText(nd), n = route ? route.path.length - 1 : 0; sprAt("i28", 14, y + 11, .8); if (!route) { t(goalName(goal) + (rkey ? "：いまは 道が ひらいていない" : ""), 26, y + 5, 11, P.ink2, { w: 222 }); } else if (arrived) t(goalName(goal) + "：この近く", 26, y + 5, 11, P.green, { w: 222 }); else { t(goalName(goal) + " まで " + n + "歩", 26, y + (nt ? 2 : 5), nt ? 9.5 : 11, P.ink, { w: 222 }); if (nt) t("つぎ：" + DS.tr(nt[0]) + (nt[1] === 1 ? "（" + C.name(nt[2]) + "が 持っている）" : nt[1] === 2 && nd.ids.length ? "（まだ 持っていない）" : ""), 26, y + 11.5, 9, nt[1] ? P.blood : P.ink2, { w: 222 }); } btn("stop", 258, y + 3, 54, 15, "やめる", 9); return; }
    var s = T.now(); t("目当て", 9, y + 7, 8, P.ink2); t("「" + s.name + "」", 38, y + 5, 11.5, P.ink, serif({ w: 205 })); btn("tab:4", 258, y + 3, 54, 15, "手引き", 9);
  }
  function people(x, y) {      // 5人の帯
    var G = C.groups(), cu = C.cur(), i = 0, w = 62.4; G.slice().sort(function (a, b) { return (b.indexOf(cu) >= 0) - (a.indexOf(cu) >= 0); }).forEach(function (q) { var gi = G.indexOf(q), x0 = 4 + i * w; K.box(x0, y, q.length * w - 2, 36, 3, "rgba(30,16,10,.85)", a0(q, cu) ? GC[gi % 5] : "rgba(140,110,70,.45)", a0(q, cu) ? 1.4 : .8);
      q.forEach(function (k) { var a = C.who(k), X = 4 + i * w; face(k, X + 3.5, y + 4, 27, a); t(C.name(k), X + 32.5, y + 2.5, 8.5, a.dead ? "#8a7a6a" : P.cream, { w: 25 }); if (a.dead) t("倒れた", X + 34, y + 15, 8, "#a06a5a", { w: 27 }); else { t(a.hp, X + 57, y + 11.5, 10, a.hp <= a.mx * .3 ? "#ff8a70" : P.cream, { a: "r", w: 24 }); bar(X + 33, y + 23, 24, 3.6, a.hp / a.mx, hpc(a)); bar(X + 33, y + 28.5, 24, 3.2, a.mp / a.mm, "#6f8fd0"); if (a.st || a.down === 1) { var sx = a.st ? T.st[a.st] : "動けない"; K.box(X + 3.5, y + 23, 27, 9, 2, a.st ? "#6a2a7a" : "#8a5a1a"); t(sx, X + 17, y + 23.8, 7, "#fff", { a: "c", w: 25 }); } } DS.hit("who:" + k, X, y, w, 36); i++; }); });
  }
  function a0(q, cu) { return q.indexOf(cu) >= 0; }

  // ---------------- 戦い ----------------
  var F = null, fc = null, fkey = "", help = null, hkey = "", tipAct = 0;
  function fight() {
    var e = F.e, f = F.t, w = e > 23 && e < 29 ? 192 : 96; gilt(4, 4, 104, 104); g.fillStyle = "#000"; g.fillRect(8, 8, 96, 96); if (K.has("e" + e)) { var q = ART["e" + e]; if (w === 192) g.drawImage(DS.img.art, q[0] + 48, q[1] + 16, 96, 96, 8, 8, 96, 96); else g.drawImage(DS.img.art, q[0], q[1], 96, Math.min(96, q[3]), 8, 8, 96, 96); }
    paper(4, 111, 104, 100, 3); t(f[0], 56, 114, 11.5, P.ink, serif({ a: "c", w: 96 })); var eh = F.hp || (e > 28 ? 0 : z(0x52) < 3 ? F.mx : 0); bar(9, 129, 94, 7, eh / F.mx, "#a8342a"); t(eh + " / " + F.mx, 56, 138, 10, P.ink, { a: "c" }); K.box(9, 151, 45, 12, 2, f[6] ? "#5a4a86" : "#7a5a34"); t(f[6] ? "霊" : "ふつう", 31, 153, 8.5, "#fff", { a: "c", w: 42 }); t("経験 " + f[3], 100, 153, 8.5, P.ink2, { a: "r", w: 44 });
    // 気をつける技
    var A = C.acts(e), L = Object.keys(A).filter(function (k) { return +k > 0 && A[k] > .01; }).sort(function (a, b) { return A[b] - A[a]; }); if (L.length) { t("気をつける技", 9, 166, 8, P.ink2); L.slice(0, 3).forEach(function (k, i) { var y = 176 + i * 11.3; K.box(9, y, 94, 10.3, 2, tipAct === +k ? "#4a2a18" : T.act[k][1]); t(T.act[k][0], 13, y + 1.2, 8, "#fff", { w: 60 }); t(Math.round(A[k] * 100) + "%", 100, y + 1.2, 8, "#fff", { a: "r" }); DS.hit("act:" + k, 9, y - 1, 94, 12); }); } else t("変わった技は ない", 56, 178, 9, P.ink2, { a: "c" });
    // 見込み
    var X = 112, W = 204, r = fc; if (r) { var s, c, b; if (r.any >= .9) { s = "このまま戦うと だれかが倒れる"; c = P.blood; } else if (r.any >= .3 || r.lose > .3) { s = "このまま戦うと だれか倒れるかもしれない"; c = P.blood; } else if (r.any >= .05) { s = "あぶない人がいる．体力に 気をつけて"; c = "#8a5a14"; } else if (e > 28) { s = "長い戦いになる．体力を たもって"; c = "#8a5a14"; } else { s = "このまま いけそう"; c = P.green; } K.box(X, 4, W, 21, 3, c, "rgba(255,220,160,.6)", 1); t(s, X + W / 2, 7, 11, "#fff", { a: "c", w: W - 10 }); t(e > 28 ? "体力を 0 にしただけでは 終わらない" : "武器だけで 約" + (r.turns < 10 ? r.turns.toFixed(1) : Math.round(r.turns)) + "回．倒れる人が出る割合 " + pct(r.any), X + W / 2, 27, 8.5, "#d9c49a", { a: "c", w: W }); }
    var n = F.who.length, hh = Math.min(45, 137 / Math.max(1, n)), big = hh > 38;
    if (tipAct) { paper(X, 38, W, 64, 9); t(T.act[tipAct][0], X + 8, 42, 11, T.act[tipAct][1], serif()); p(T.actx[tipAct], X + 8, 57, W - 16, 42, 10, P.ink); DS.hit("act:0", X, 38, W, 64); } else
    F.who.forEach(function (i, k) { var a = C.who(i), y = 38 + k * hh, h = C.hit(a, e), pr = C.prayMax(a, e), tk = C.take(a, e), last = a.hp <= tk.hi, z1 = big ? 12 : 10, z2 = big ? 8.5 : 8, y2 = big ? 18 : 14; K.box(X, y, W, hh - 2, 3, a.dead ? "rgba(40,30,26,.8)" : "rgba(44,26,17,.92)", last ? "#d0503c" : "rgba(160,120,70,.55)", last ? 1.3 : .8); var fs = Math.min(34, hh - 6), y0 = big ? y + 4 : y; face(i, X + 3.5, y + (hh - 2 - fs) / 2, fs, a);
      var x = X + fs + 8; t(C.name(i), x, y0 + 1.5, 9, P.cream, { w: 34 }); t(a.hp + "", x, y0 + 12, big ? 12 : 10.5, last ? "#ff8a70" : P.cream, { w: 32 }); if (hh > 30) bar(x, y + hh - 11, 32, 4, a.hp / a.mx, hpc(a)); if (a.dead) return; x += 37;
      if (a.slot[3]) icon(a.slot[3], x - 1, y0 + 1.5, big ? .78 : .66); else t("手", x, y0 + 2.5, 8.5, "#c9a98a"); t(h.lo === h.hi ? h.lo : h.lo + "〜" + h.hi, x + 13, y0 + 2, z1, P.cream, { w: 38 }); var nn = Math.ceil(F.hp / h.av); F.hp > 0 && t("あと" + (nn > 99 ? "99+" : nn) + "発", x + 13, y0 + y2, z2, h.hi <= 1 ? "#ff8a70" : P.gold, { w: 38 });
      x += 53; if (pr) { t("心", x, y0 + 2.5, 9, "#9fb8f0", serif()); t(pr.d, x + 11, y0 + 2, z1, P.cream, { w: 24 }); t("つかう" + pr.use, x, y0 + y2, z2, "#9fb8f0", { w: 34 }); } var nx = Math.ceil(a.hp / tk.hi); t("受", x + 37, y0 + 2.5, 9, "#e09a80", serif()); t(tk.hi, x + 47.5, y0 + 2, z1, last ? "#ff8a70" : P.cream, { w: 22 }); t(last ? "次で危険" : "あと" + nx + "回", x + 37, y0 + y2, z2, last ? "#ff8a70" : "#c9a98a", { w: 33 }); });
    // 効く道具・呼ぶ
    var y = 178, U = tools(e); paper(X, y, W, 33, 4); if (e > 28) p(opened.sboss ? T.boss[Math.min(10, V.bs || 0)] : "たたかうだけでは 終わらない．段階ごとに 決まった品と こころが要る（手順は 手帳の「封」に）", X + 7, y + 3, W - 14, 26, 9.5, P.ink, { v: "m" }); else { if (U.length) { t("きく", X + 6, y + 5.5, 8.5, P.ink2); U.slice(0, 3).forEach(function (q, i) { var x = X + 27 + i * 59; icon(q.id, x, y + 2.5, .85); t(q.d, x + 15, y + 3.5, 11, P.ink, { w: 20 }); t(C.name(q.who), x + 36, y + 6, 7.5, P.ink2, { w: 22 }); }); } else t("とくに きく道具は 持っていない", X + 7, y + 4.5, 9, P.ink2, { w: W - 14 });
      if (help && help.length) { var q = help[0]; t("呼ぶなら " + C.name(q.i) + "の組：" + (q.n ? "ここまで 約" + q.n + "歩" : "すぐそば"), X + 7, y + 19, 9, q.n < 60 ? P.green : P.ink2, { w: W - 14 }); } else if (F.who.length < 5) t("呼べる仲間は 近くにいない", X + 7, y + 19, 9, P.ink2, { w: W - 14 }); }
  }
  function pct(v) { return v <= 0 ? "ほぼ0%" : v < .01 ? "1%未満" : Math.round(v * 100) + "%"; }
  function tools(e) { var o = []; F.who.forEach(function (i) { var a = C.who(i); if (a.dead) return; a.slot.slice(0, 3).forEach(function (id) { var d = C.toolHit(a, id, e), h = C.hit(a, e); if (d > h.hi) o.push({ id: id, who: i, d: d }); }); }); return o.sort(function (a, b) { return b.d - a.d; }); }

  // ---------------- 大写しの仕掛け・落ちてくる物 ----------------
  var NEED = { 0x0A: 0, 0x19: 1, 0x18: 2, 0x07: 3, 0x1A: 4, 0x17: 5 };
  function closeup() {
    var n = z(0x4A), a = C.who(C.cur()), i; paper(6, 6, 308, 168, 6);
    if (n >= 0x20 && n <= 0x25) { t("何かが 落ちてくる！", 160, 16, 17, P.blood, serif({ a: "c" })); p("「こころ」なら かならず 身を守れる．ひだり・みぎ・ふせるは どれも同じで，すぐ決めれば 4回に3回 よけられる．まようと 半分以下", 26, 44, 268, 62, 12, P.ink, { a: "c", lh: 1.4 }); t("いま " + C.name(a.i) + "の 体力 " + a.hp + "　こころのちから " + a.mp, 160, 112, 11.5, P.ink2, { a: "c", w: 280 }); t("当たると 体力が " + D.drop[n - 0x20] + " へる", 160, 132, 11.5, P.ink, { a: "c" }); people(0, 176); return; }
    var k = NEED[n], dn = C.shut(n); if (k !== undefined && !dn) {
      var need = D.need[k], mxu = D.pray[1][a.lv - 1] + 1; t("こころを しずめて", 160, 14, 14, P.ink, serif({ a: "c" })); candle(28, 16, 26, 1); candle(292, 16, 26, .9); t(C.name(a.i) + "が いちどに こめられる力", 40, 46, 10.5, P.ink2, { w: 160 }); var mu = Math.min(mxu, a.mp); t(mu, 262, 41, 17, P.ink, serif({ a: "r" })); t("まで", 268, 47, 10, P.ink2);
      if (!opened["n" + k]) { btn("open:n" + k, 70, 72, 180, 24, "どれくらい こめればいい？", 11.5); p("仕掛けの答えに ふれるので 封をしてある", 60, 102, 200, 20, 9, P.ink2, { a: "c" }); }
      else { var s, lim = 128; for (s = 0; s < 128; s++) if (C.pray(a, s).use >= need) { lim = s; break; } t("いる力", 40, 70, 10.5, P.ink2); t(need + " 以上", 262, 65, 17, mu >= need ? P.green : P.blood, serif({ a: "r" })); K.box(40, 92, 240, 16, 2, "#1a0f0a", P.gold2, 1); for (i = 0; i < 16; i++) { g.fillStyle = i * 8 >= lim - 7 ? "#c8a25c" : "#5b4630"; g.fillRect(42.5 + i * 14.8, 94.5, 13, 11); } if (mu < need) t(a.mp < need && mxu >= need ? "こころのちからが 足りない．かいふくしてから" : "レベルが まだ足りない．レベル" + (1 + D.pray[1].findIndex(function (v) { return v + 1 >= need; })) + "から", 160, 116, 11.5, P.blood, { a: "c", w: 270 }); else t("バーが 金色の所まで のびた時に 押す", 160, 116, 11.5, P.green, { a: "c", w: 270 }); }
    } else if (n === 0x0F) { var fr = D.fres[m(0x610F) - 0x30], got = fr && T.log[fr]; t("フレスコ画", 160, 18, 17, P.ink, serif({ a: "c" })); p(got ? D.text[fr][1].replace(/　/g, " ") : "カメラで うつすと 字が 浮かぶ．ほこりで くもっていたら，そうじきか ほうきを 先に", 30, 48, 260, 92, 13, P.ink, serif({ lh: 1.45, a: "c" })); }
    else if (n >= 0x80) { t("話が すすんでいる", 160, 66, 15, P.ink2, serif({ a: "c" })); }
    else { t("しらべている", 160, 20, 15, P.ink, serif({ a: "c" })); var h = { 0x06: "ふんすい．水は のめるらしい…", 0x12: "ひつぎが ならんでいる．どれかひとつに 大事な物．ほかは からっぽか，がいこつが 出てくる", 0x0E: "", 0x08: "" }[n] || "持っている道具を ためしてみよう．「しらべる」を くり返すと 新しく 気づくこともある"; p(h, 40, 54, 240, 80, 12.5, P.ink, { a: "c", lh: 1.4 }); }
    people(0, 176);
  }

  // ---------------- 館 ----------------
  function house() {
    world(0, 0, 320, 214); btn("m+", 294, 6, 21, 20, "＋", 13); btn("m-", 294, 30, 21, 20, "−", 13); btn("me", 294, 54, 21, 20, "◎", 12); btn("show:it", 4, 6, 40, 16, "道具", 9, !!show.it); btn("show:hint", 4, 26, 40, 16, "未読", 9, !!show.hint);
    if (!sel) { if (goal && route) { paper(40, 190, 240, 20, 2); var nd = route.need[0], nt = nd && needText(nd); t(goalName(goal) + " まで " + (route.path.length - 1) + "歩" + (nt ? "．" + DS.tr(nt[0]) : ""), 160, 194, 10, P.ink, { a: "c", w: 228 }); } else if (Date.now() - (mapv.t0 || 0) < 6000) { t("ゆびで動かす・さわって えらぶ", 160, 200, 9, "#c9b48a", { a: "c", o: "#150c08", ow: 2.5 }); } return; }
    paper(6, 158, 308, 52, 7); var q = sel, s = "", h = "", ic = null; if (q.k === "item") { var hn = q.q && hiddenName(q.q); s = hn ? "まだ見ていない 大事な品" : D.item[q.id] + (q.q && q.q.set ? "（わたしてある）" : ""); h = T.room[q.p[0]] + (q.q ? count(q.q) : ""); ic = hn ? null : q.id; } else if (q.k === "who") { var a = C.who(q.i); s = C.name(q.i) + "　体力 " + a.hp + "/" + a.mx; h = T.room[a.room] + (a.st ? "　" + T.st[a.st] : ""); } else if (q.k === "door") { s = T.room[q.to] + "へ"; h = q.lk ? D.item[q.lk] + "の扉" : "出入り口"; ic = q.lk || null; } else if (q.k === "note") { s = q.name; h = q.tx && T.log[q.tx] ? "読んだ．手帳の「手がかり」で 読み返せる" : q.tx ? "まだ読んでいない" : T.room[q.p[0]]; } else { s = T.room[q.p[0]]; h = D.area[D.room[q.p[0]].a][0] + (D.room[q.p[0]].z ? "　敵が出る" : "　敵は出ない"); }
    if (q.k === "who") face(q.i, 13, 166, 36, C.who(q.i)); else if (ic) { K.box(13, 166, 36, 36, 3, "#3a2316", P.gold2, 1); icon(ic, 17, 170, 1.75); } else { K.box(13, 166, 36, 36, 3, "#3a2316", P.gold2, 1); if (q.k === "note") sprAt(q.sp, 31, 184, 1.7); else t("？", 31, 173, 20, P.candle, serif({ a: "c" })); }
    t(s, 57, 166, 13, P.ink, serif({ w: 150 })); t(h, 57, 185, 10, P.ink2, { w: 150 }); btn("go", 214, 165, 66, 20, "道あんない", 10.5, true); btn("close", 284, 165, 24, 20, "×", 12); if (q.k === "item" && q.q && hiddenName(q.q)) btn("open:i" + q.id, 214, 188, 94, 17, "名前を見る", 9.5); else if (q.k === "item" && !(q.q && q.q.set)) btn("info:" + q.id, 214, 188, 94, 17, "使い道", 9.5); else if (q.k === "note" && q.tx && T.log[q.tx]) btn("read:" + q.tx, 214, 188, 94, 17, "読み返す", 9.5);
  }
  function count(q) { return q.id === 11 || q.id === 21 && 0 ? (q.n >= 0 && q.n < 128 ? "　あと" + q.n + "人ぶん" : "　割れた") : ""; }
  function pick(x, y) {      // 地図をさわった所の物
    var s = mapv.s, wx = mapv.x + (x - 160) / s, wy = mapv.y + (y - 107) / s, best = null, bd = Math.max(1.3, 11 / s), R, r; function tr(d, q) { if (d < bd) { bd = d; best = q; } }
    for (r in D.room) { R = D.room[r]; if (wx >= R.X && wy >= R.Y && wx < R.X + R.w && wy < R.Y + R.h) break; R = null; } var f = function (r, a, b) { var q = D.room[r]; return q ? Math.hypot(q.X + a - q.x + .5 - wx, q.Y + b - q.y + .5 - wy) : 99; };
    [0, 1, 2, 3, 4].forEach(function (i) { var a = C.who(i).pos; tr(f(a[0], a[1], a[2]) - .4, { k: "who", i: i }); }); if (R) { r = +r;
      if (show.it) itemsIn(r).forEach(function (q) { tr(f(r, q.x, q.y), { k: "item", id: q.id, n: q.k, q: q, p: [r, q.x, q.y] }); }); if (s > 3) R.o.forEach(function (e) { if (OBS[e[0]] && C.there(R, e)) tr(f(r, e[1], e[2]), { k: "note", sp: e[0], tx: e[5], name: { note: "かきおき", paper: "はり紙", blood: "カベの字", bones: "がいこつ", doll: "にんぎょう", diary: "にっき" }[e[0]] || "だれかが いる", p: [r, e[1], e[2]] }); }); R.f.forEach(function (e) { if (e[0] >= 0x30) tr(f(r, e[1] + .5, e[2]), { k: "note", sp: "paper", tx: D.fres[e[0] - 0x30], name: "フレスコ画", p: [r, e[1], e[2] + 1] }); });
      R.e.forEach(function (e) { if (!D.room[e[2]] || C.exitOf(C.cell(r, e[0], e[1])) === undefined) return; var q = DK[C.kindAt(r, e[0], e[1])]; tr(f(r, e[0], e[1]) + .2, { k: "door", to: e[2], lk: q && q[0], p: [r, e[0], e[1]] }); }); if (!best) best = { k: "room", p: [r, Math.floor(wx - R.X + R.x), Math.floor(wy - R.Y + R.y)] }; }
    return best;
  }
  function centre(pos, s) { var R = D.room[pos[0]]; if (!R) return; mapv.tx = [R.X + pos[1] - R.x + .5, R.Y + pos[2] - R.y + .5, s || mapv.s]; }

  // ---------------- 5人 ----------------
  var who = -1;
  function crew() {
    if (who >= 0) return one(C.who(who)); var G = C.groups(), cu = C.cur(), y = 4, n = 0; G.slice().sort(function (a, b) { return (b.indexOf(cu) >= 0) - (a.indexOf(cu) >= 0); }).forEach(function (q) { var gi = G.indexOf(q), h = q.length * 41.4; K.box(3, y, 314, h - 1.5, 4, "rgba(38,22,14,.92)", GC[gi % 5], q.indexOf(cu) >= 0 ? 1.8 : 1);
      q.forEach(function (i, k) { var a = C.who(i), Y = y + k * 41.4; if (k) { g.fillStyle = "rgba(200,162,92,.25)"; g.fillRect(8, Y - .6, 304, .7); } face(i, 9, Y + 5, 30, a); t(C.name(i), 46, Y + 4, 11.5, a.dead ? "#9a8a78" : P.cream, serif({ w: 46 })); t("レベル " + a.lv, 46, Y + 20, 9, P.gold, { w: 46 }); if (a.st || a.down === 1) { K.box(45, Y + 29.5, 46, 9.5, 2, a.st ? "#6a2a7a" : "#8a5a1a"); t(a.st ? T.st[a.st] : a.dead ? "倒れた" : "動けない", 68, Y + 30.3, 7.5, "#fff", { a: "c", w: 44 }); }
        if (a.dead) { t("倒れた", 98, Y + 6, 11, "#c0705c", serif()); t("持ち物は そばで 受けとれる", 98, Y + 22, 8.5, "#b09a80", { w: 96 }); } else { t("体", 97, Y + 5, 8.5, "#d8a890", { w: 9 }); bar(107, Y + 6.5, 46, 6, a.hp / a.mx, hpc(a)); t(a.hp + "/" + a.mx, 157, Y + 4.5, 9, P.cream, { w: 42 }); t("心", 97, Y + 16, 8.5, "#9fb8f0"); bar(107, Y + 17.5, 46, 6, a.mp / a.mm, "#6f8fd0"); t(a.mp + "/" + a.mm, 157, Y + 15.5, 9, P.cream, { w: 42 }); }
        t((q.indexOf(cu) >= 0 ? "" : "") + T.room[a.room], 97, Y + 27, 9, q.indexOf(cu) >= 0 ? P.candle : "#c9b48a", { w: 104 }); a.slot.forEach(function (id, s) { var x = 205 + s * 27; K.box(x, Y + 5, 25, 25, 2, s === 3 ? "#4a2a22" : s ? "#33221a" : "#2a2a24", a.eq && id === a.eq && s ? P.candle : "rgba(200,162,92,.45)", a.eq && id === a.eq && s ? 1.4 : .7); if (id) icon(id, x + 2.5, Y + 7.5, 1.25); if (id === 11 || id === 38 && 0) t(a.use[s], x + 23, Y + 21, 7.5, "#fff", { a: "r", o: "#000", ow: 2 }); }); t("固有", 217, Y + 31, 7, "#a08a6c", { a: "c" }); t("武器", 298, Y + 31, 7, "#a08a6c", { a: "c" }); DS.hit("who:" + i, 3, Y, 314, 41); n++; }); y += h + .6; });
  }
  function one(a) {
    paper(5, 5, 310, 205, 8); face(a.i, 14, 15, 64, a); t(C.name(a.i), 90, 14, 17, P.ink, serif({ w: 90 })); t("レベル " + a.lv, 90, 36, 11, P.ink2); t(a.lv >= 20 ? "これ以上は 上がらない" : "つぎまで けいけんち " + a.next, 90, 51, 10, P.ink2, { w: 130 }); t(a.dead ? "倒れた" : a.st ? T.st[a.st] + "：" + T.stx[a.st] : a.down ? "動けない．仲間が となりで「なかま」を えらぶ" : "かわりなし", 90, 66, 10, a.st || a.dead || a.down ? P.blood : P.green, { w: 215 });
    var h = [["体力", a.hp + " / " + a.mx], ["こころのちから", a.mp + " / " + a.mm], ["いちどに使える力", D.pray[1][a.lv - 1] + 1], ["武器の強さ（ふつう・霊）", C.atk(a, 0) + D.lv[1][a.lv - 1] + 1 + " ・ " + (C.atk(a, 1) + D.lv[1][a.lv - 1] + 1)]]; h.forEach(function (q, i) { var x = 14 + (i % 2) * 150, y = 86 + (i >> 1) * 17; t(q[0], x, y + 1, 9.5, P.ink2, { w: i === 3 ? 82 : 92 }); t(q[1], x + 142, y, 11, P.ink, { a: "r", w: 54 }); });
    a.slot.forEach(function (id, s) { var x = 13 + s * 74.5; K.box(x, 124, 71, 46, 3, "#3a2316", P.gold2, .9); t(["固有", "持ち物", "持ち物", "武器"][s], x + 5, 127, 7.5, P.gold); if (id) { icon(id, x + 4, 137, 1.25); p(D.item[id], x + 27, 136, 42, 22, 9, P.cream, { v: "m" }); t(s === 3 ? "強さ " + D.wp[0][id - 0x34] + "・" + D.wp[1][id - 0x34] : id === 11 ? "あと" + a.use[s] + "人ぶん" : a.eq === id ? "つけている" : "", x + 66, 160, 7.5, P.candle, { a: "r", w: 62 }); DS.hit("info:" + id, x, 124, 71, 46); } else t("なし", x + 36, 143, 10, "#8a7460", { a: "c" }); });
    t("「" + T.room[a.room] + "」に いる", 14, 181, 11, P.ink, serif({ w: 130 })); btn("gowho:" + a.i, 148, 177, 78, 24, "そこへ 道あんない", 9, true); btn("who:-1", 236, 177, 70, 24, "もどる", 10.5);
  }

  // ---------------- 道具 ----------------
  var cat = 0, itm = 0, page = 0;
  function bag() {
    if (itm) return about(itm); var all = C.items(), w = 320 / T.cat.length; T.cat.forEach(function (q, i) { btn("cat:" + i, i * w + 3, 4, w - 6, 17, q[0], 10, i === cat); }); var L = T.cat[cat][1], cols = 4, cw = 78, ch = L.length > 16 ? 37 : 46; if (ch === 46 && L.length <= 12) ch = 61;
    L.forEach(function (id, i) { var x = 4 + (i % cols) * cw, y = 25 + (i / cols | 0) * ch, H = all.filter(function (q) { return q.id === id; }), mine = H.filter(function (q) { return q.who !== undefined; }), fl = H.filter(function (q) { return q.who === undefined && !q.set; }), st = H.filter(function (q) { return q.set; }), un = !mine.length && fl.length && fl.every(hiddenName), no = !H.length; K.box(x, y, cw - 3, ch - 3, 3, no ? "rgba(34,22,16,.7)" : mine.length ? "rgba(84,54,30,.95)" : "rgba(48,30,20,.92)", mine.length ? P.gold : "rgba(200,162,92,.35)", mine.length ? 1.2 : .7);
      var s = ch > 40 ? 1.3 : 1.05; if (un) t("？", x + 13, y + 5, 15, P.candle, serif({ a: "c" })); else icon(id, x + 3, y + (ch - 3 - 16 * s) / 2 - (ch > 50 ? 8 : 0), s, { al: no ? .25 : mine.length ? 1 : .8 }); var X = x + 7 + 16 * s; p(un ? "まだ 見ていない品" : D.item[id], X, y + 3, cw - 12 - 16 * s, 17, 8.5, no ? "#7a6a5a" : P.cream, {}); var yy = y + ch - 14; if (mine.length) { mine.slice(0, 3).forEach(function (q, k) { K.box(x + 4 + k * 24 + (ch > 50 ? 0 : 16 * s), yy, 23, 9, 2, "#7a5a2c"); t(C.name(q.who), x + 15.5 + k * 24 + (ch > 50 ? 0 : 16 * s), yy + 1, 7, "#fff", { a: "c", w: 21 }); }); if (fl.length && ch > 50) t("床に " + fl.length, x + cw - 7, yy - 9, 7.5, "#c9b48a", { a: "r" }); } else t(no ? "使った・もう無い" : fl.length ? "床に " + fl.length + "こ" : "わたしてある", X, yy, 8, no ? "#6a5a4c" : P.gold, { w: cw - 12 - 16 * s }); DS.hit("info:" + id, x, y, cw - 3, ch - 3); });
    if (L.length <= 8) t(cat === 5 ? "" : "さわると いま ある所と 使い道", 160, 202, 8.5, "#a08a6c", { a: "c" });
  }
  function about(id) {
    var H = C.items().filter(function (q) { return q.id === id; }), un = H.length && H.every(hiddenName), L; paper(5, 5, 310, 205, 8); K.box(13, 13, 40, 40, 3, "#3a2316", P.gold2, 1); if (un) t("？", 33, 21, 24, P.candle, serif({ a: "c" })); else icon(id, 17, 17, 2); t(un ? "まだ見ていない 大事な品" : D.item[id], 62, 15, 15, P.ink, serif({ w: 160 })); btn("info:0", 240, 13, 66, 19, "もどる", 10);
    if (un) { btn("open:i" + id, 62, 34, 120, 18, "名前を見る", 10); } else if (id >= 0x34) { var w = id - 0x34; t("強さ　ふつうの敵 " + D.wp[0][w] + "　霊 " + D.wp[1][w], 62, 36, 11, P.ink2, { w: 240 }); if (id === 59 || id === 60) t("とりつかれにくくなる", 62, 50, 9, P.ink2); } else if (opened["u" + id] || id < 11) p(T.use[id] || "使い道は わかっていない", 62, 34, 244, 38, 10, P.ink, {}); else btn("open:u" + id, 62, 34, 120, 18, "何に使う？", 10);
    var y = 76, me = C.who(C.cur()).pos; L = H.slice(0, 40).sort(function (a, b) { return (a.who === undefined) - (b.who === undefined) || (dist(a) - dist(b)); }); t(L.length ? "いま ある所" : "もう どこにも無い（使った）", 14, y, 10, P.ink2); y += 14; var per = 4, pg = Math.min(page, Math.max(0, Math.ceil(L.length / per) - 1)); L.slice(pg * per, pg * per + per).forEach(function (q, i) { var Y = y + i * 21; g.fillStyle = i & 1 ? "rgba(120,80,30,.06)" : "rgba(120,80,30,.14)"; g.fillRect(12, Y, 296, 20); if (q.who !== undefined) { sprAt("p" + q.who + "2", 22, Y + 10, .95); t(C.name(q.who) + "が 持っている" + (q.s === 3 ? "（武器）" : "") + (id === 11 ? count(q) : ""), 34, Y + 4.5, 10.5, P.ink, { w: 200 }); if (q.who !== C.cur() && C.group(C.cur()).indexOf(q.who) < 0) btn("gowho:" + q.who, 246, Y + 2, 58, 15, "行く", 9); } else { sprAt(q.set ? "i12" : "i28", 22, Y + 10, .7); t(T.room[q.r] + (q.set ? "に わたしてある" : "") + count(q) + (q.hid && !un ? "の 仕掛けの中" : ""), 34, Y + 4.5, 10.5, P.ink, { w: 170 }); t(D.area[D.room[q.r].a][0], 242, Y + 6, 8, P.ink2, { a: "r", w: 50 }); btn("goitem:" + id + ":" + q.k, 246, Y + 2, 58, 15, "道あんない", 8.5, true); } });
    if (L.length > per) { btn("pg-", 200, 191, 30, 15, "▲", 9); t(pg + 1 + "/" + Math.ceil(L.length / per), 250, 193, 9, P.ink2, { a: "c" }); btn("pg+", 272, 191, 30, 15, "▼", 9); }
    function dist(q) { return q.who !== undefined ? 0 : (q.r === me[0] ? 0 : D.room[q.r] && D.room[me[0]] && D.room[q.r].a === D.room[me[0]].a ? 1000 : 2000) + Math.hypot(D.room[q.r].X + q.x - D.room[me[0]].X - me[1], D.room[q.r].Y + q.y - D.room[me[0]].Y - me[2]); }
  }

  // ---------------- 手帳 ----------------
  var bk = 0, lev = DS.load("lev", {}), rd = 0, lp = 0, sl = -1, TY = [["フレスコ", 0], ["かきおき・話", 1]];
  function book() {
    ["手引き", "手がかり", "封"].forEach(function (s, i) { btn("bk:" + i, 4 + i * 105, 4, 102, 18, s, 11, i === bk); }); paper(5, 26, 310, 184, 11); if (bk === 1) return clues(); if (bk === 2) return seals();
    var s = T.now(), k = T.step.indexOf(s), v = lev[s.id] || 0; t("いまの目当て", 16, 33, 9, P.ink2); t(s.name, 16, 44, 17, P.ink, serif({ w: 210 })); for (var i = 0; i < T.step.length; i++) { g.fillStyle = i < k ? "#8a6a34" : i === k ? P.blood : "rgba(120,80,40,.25)"; g.beginPath(); g.arc(18 + i * 284 / (T.step.length - 1), 70, i === k ? 3 : 1.8, 0, 7); g.fill(); }
    var yy = 78, HT = [0, 1, 2].map(function (j) { return j < v ? Math.ceil(K.tw(s.h[j], 10.2) / 226 + .15) * 13 + 8 : 21; }), sum = HT[0] + HT[1] + HT[2]; if (sum < 108) HT = HT.map(function (h) { return h + (108 - sum) / 3; }); else if (sum > 112) HT = HT.map(function (h, j) { return h > 21 ? h * (112 - 0) / sum : h * 112 / sum; });
    ["気づき", "場所", "やり方"].forEach(function (n, j) { var y = yy, h = HT[j] - 2.5; yy += HT[j]; K.box(13, y, 294, h, 3, j < v ? "rgba(255,250,230,.55)" : "rgba(90,50,20,.13)", "rgba(110,70,30,.4)", .7); K.box(17, y + Math.min(4, (h - 13) / 2), 40, 13, 2, j < v ? P.blood : "#8a7050"); t(n, 37, y + Math.min(4, (h - 13) / 2) + 1.5, 9, "#fff", { a: "c", w: 38 }); if (j < v) p(s.h[j], 62, y + 2, 243, h - 3, 10.2, P.ink, { v: "m" }); else if (j === v) { t("さわると ひらく", 183, y + h / 2 - 6, 11, P.ink2, serif({ a: "c" })); DS.hit("lev:" + (j + 1), 13, y, 294, h); } else t("・・・", 183, y + h / 2 - 6, 11, "#a88a60", { a: "c" }); });
    if (v >= 2) { btn("gostep", 14, 190, 110, 17, "ここへ 道あんない", 9.5, true); } var c = T.step[k + 1]; if (s.items && v >= 2) s.items.forEach(function (id, j) { var x = 150 + j * 38, q = C.items().some(function (z) { return z.who !== undefined && z.id === id; }); K.box(x, 190, 34, 17, 2, q ? "#4f7a3c" : "#3a2316"); icon(id, x + 2, 191, .9, { al: q ? 1 : .6 }); t(q ? "○" : "−", x + 26, 193, 9, "#fff", { a: "c" }); }); else t((k + 1) + " / " + T.step.length, 304, 193, 9, P.ink2, { a: "r" });
  }
  function clueList() { var o = []; D.fres.forEach(function (x, i) { o.push([x, 0, i]); }); Object.keys(D.room).forEach(function (r) { D.room[r].o.forEach(function (e) { if (e[5] && OBS[e[0]] && e[0] !== "doll" && !GEN[e[5]] && !o.some(function (q) { return q[0] === e[5]; })) o.push([e[5], 1, +r, e[0]]); }); }); [0x14B].forEach(function (x) { o.push([x, 1, 0x43, "diary"]); }); return o; }
  var GEN = { 0x69: 1, 0x65: 1, 0x180: 1, 0x47: 1, 0x6C: 1, 0x6D: 1, 0xBC: 1, 0xB8: 1, 0x87: 1, 0x88: 1, 0x188: 1, 0x14: 1, 0x78: 1, 0x97: 1 }, CL = null;
  function clues() {
    CL = CL || clueList(); var G = CL.filter(function (q) { return T.log[q[0]]; }).sort(function (a, b) { return a[1] - b[1] || (a[1] ? T.log[b[0]] - T.log[a[0]] : a[0] - b[0]); }), nf = D.fres.length;
    if (rd) { var tx = D.text[rd], q = CL.filter(function (v) { return v[0] === rd; })[0]; if (tx) { var s = tx[1].replace(/\{人\}|\{相手\}/g, "").replace(/▽/g, "").replace(/　/g, " ").replace(/ +\n/g, "\n").replace(/\n{2,}/g, "\n").trim().replace(/゛/g, ""); t(q && !q[1] ? "フレスコ画" : q ? T.room[q[2]] : "", 16, 33, 9.5, P.ink2); raw(s, 18, 47, 284, 140, 11.5); } btn("read:0", 236, 190, 70, 17, "とじる", 10); return; }
    t("フレスコ " + CL.filter(function (q) { return !q[1] && T.log[q[0]]; }).length + "/" + nf + "　書き置き・話 " + CL.filter(function (q) { return q[1] && T.log[q[0]]; }).length + "/" + (CL.length - nf), 16, 33, 9.5, P.ink2, { w: 280 }); if (!G.length) { p("読んだ手がかりが ここに ひとりでに たまっていく．フレスコ画は カメラで うつしたとき，書き置きは しらべたときに", 40, 82, 240, 70, 12, P.ink2, { a: "c", lh: 1.5 }); return; }
    var per = 7, n = Math.ceil(G.length / per); lp = Math.min(lp, n - 1); G.slice(lp * per, lp * per + per).forEach(function (q, i) { var y = 46 + i * 20.4; K.box(12, y, 296, 19, 2, i & 1 ? "rgba(120,80,30,.08)" : "rgba(120,80,30,.16)"); sprAt(q[1] ? q[3] : "paper", 24, y + 9.5, .8); var s = D.text[q[0]][1].replace(/[\n▽　 ]+/g, " ").replace(/^(また )?かきおきがある‥‥。 ?|^かきおきが ある‥‥。 ?|^カベに ちでかいた もじが‥‥！ ?|^カベに かみが はってある‥‥。 ?/, ""); raw1(s, 38, y + 4, 10.5, P.ink, 200); t(q[1] ? T.room[q[2]] : "絵", 303, y + 5.5, 8, P.ink2, { a: "r", w: 58 }); DS.hit("read:" + q[0], 12, y, 296, 19); });
    if (n > 1) { btn("lp-", 200, 191, 30, 15, "▲", 9); t(lp + 1 + "/" + n, 250, 193, 9, P.ink2, { a: "c" }); btn("lp+", 272, 191, 30, 15, "▼", 9); }
  }
  // ゲームの文は訳さずに出す
  function raw(s, x, y, w, h, zz) { var l = DS.lang; DS.lang = "ja"; p(s, x, y, w, h, zz, P.ink, serif({ b: 600, lh: 1.5 })); DS.lang = l; }
  function raw1(s, x, y, zz, c, w) { var l = DS.lang; DS.lang = "ja"; g.save(); g.beginPath(); g.rect(x, y - 2, w, zz * 1.6); g.clip(); if (K.tw(s, zz, {}) > w) { while (s.length > 4 && K.tw(s + "…", zz, {}) > w) s = s.slice(0, -1); s += "…"; } t(s, x, y, zz, c); g.restore(); DS.lang = l; }
  function seals() {
    if (sl >= 0) { var q = T.seal[sl]; t(q[1], 16, 35, 14, P.ink, serif({ w: 280 })); p(q[3], 18, 60, 284, q[0] === "boss" ? 126 : 92, q[0] === "boss" ? 11 : 12, P.ink, { lh: 1.5 }); if (q[0] === "sub") [0, 1, 2, 3, 4].forEach(function (i) { var b = T.sub[i], x = 15 + i * 58.5; K.box(x, 122, 56, 62, 3, "rgba(120,80,30,.14)", "rgba(110,70,30,.4)", .7); face(i, x + 4, 126, 20, C.who(i)); icon(b[1], x + 32, 128, 1); t("↓", x + 28, 147, 9, P.ink2, { a: "c" }); icon(b[2][0], x + 7, 156, 1.1); t(D.item[b[2][0]], x + 25, 161, 8, P.ink, { w: 29 }); DS.hit("info:" + b[2][0], x, 122, 56, 62); }); btn("seal:-1", 236, 190, 70, 17, "とじる", 10); return; }
    T.seal.forEach(function (q, i) { var y = 33 + i * 28.6, o = opened["s" + q[0]], dark = i > 3; K.box(13, y, 294, 26, 3, dark ? "rgba(140,30,24,.14)" : "rgba(120,80,30,.14)", dark ? "rgba(150,40,30,.5)" : "rgba(110,70,30,.4)", .8); g.fillStyle = o ? "#8a7050" : P.blood; g.beginPath(); for (var k = 0; k < 14; k++) { var a = k * Math.PI / 7, r = 8 + (k % 2 ? -.9 : .9) + rnd(i * 20 + k) * .9; g.lineTo(28 + Math.cos(a) * r, y + 13 + Math.sin(a) * r); } g.fill(); t(o ? "開" : "封", 28, y + 7.5, 9.5, "#f3dcc0", serif({ a: "c" })); t(q[1], 44, y + 2.5, 11.5, P.ink, serif({ w: 250 })); t(o ? "もういちど読む" : q[2], 44, y + 15, 8.5, P.ink2, { w: 250 }); DS.hit("seal:" + i, 13, y, 294, 26); });
  }

  // ---------------- 題名・はじまり・全滅 ----------------
  var sav = null, savT = -999;
  function saved() {      // 電池の記憶に残った記録（$7100〜）
    if (DS.tick - savT > 45) { savT = DS.tick; DS.read(0x7100, 0x200, function (b) { sav = b; }); DS.read(0x7FFB, 3, function (b) { savOK = !!b && b[0] === 0x39 && b[1] === 1 && b[2] === 0x23; }); } return savOK && sav && sav[0x7A + 0] !== undefined ? sav : null;
  }
  var savOK = false;
  function cover() {
    K.draw(wallpaper(), 0, 0); var q = ART.c27, over = z(0x50) === 2, nm = z(0x50) === 1 && z(0x51) === 0 || z(0x50) === 0 && z(0x51) === 3, end = z(0x50) === 3; gilt(50, 8, 220, 130); g.fillStyle = "#000"; g.fillRect(54, 12, 212, 122); g.drawImage(DS.img.art, q[0], q[1] + 2, 192, 110, 54, 12, 212, 122); var fl = g.createRadialGradient(160, 90, 5, 160, 90, 120); fl.addColorStop(0, "rgba(255,170,80," + (.07 + .03 * Math.sin(DS.tick * .3)).toFixed(3) + ")"); fl.addColorStop(1, "rgba(0,0,0,.25)"); g.fillStyle = fl; g.fillRect(54, 12, 212, 122); candle(28, 70, 40, 1); candle(292, 70, 40, .95);
    if (end) { t("館の夜が あける", 160, 30, 18, P.cream, serif({ a: "c", w: 205, o: "#150c08", ow: 3 })); } else t("まみや邸の 夜", 160, 24, 18, P.cream, serif({ a: "c", w: 205, o: "#150c08", ow: 3 }));
    paper(20, 148, 280, 84, 12); if (end) { var L = [0, 1, 2, 3, 4].filter(function (i) { return !C.S || !C.who(i).dead; }); t("おつかれさまでした", 160, 156, 14, P.ink, serif({ a: "c" })); L.forEach(function (i, k) { var x = 160 + (k - (L.length - 1) / 2) * 50; sprAt("p" + i + "2", x, 188, 1.5); t(C.S ? C.name(i) : "", x, 203, 9, P.ink2, { a: "c", w: 48 }); }); t("生きて館を出た " + L.length + "人", 160, 216, 10.5, P.ink2, { a: "c" }); return; }
    if (over) { t("5人とも 倒れてしまった", 160, 156, 14, P.blood, serif({ a: "c" })); p("「せーぶ」した所から もういちど はじめられる．道具のありかと 手がかりは 手帳に のこっている", 34, 178, 252, 44, 11, P.ink, { a: "c", lh: 1.4 }); return; }
    if (nm) { t("5人の名前", 160, 155, 14, P.ink, serif({ a: "c" })); for (var i = 0; i < 5; i++) sprAt("p" + i + "2", 56 + i * 52, 190, 1.6); t(["かずお：ライター", "あきこ：くすりばこ", "たぐち：カメラ", "あすか：そうじき", "えみ：カギ"][(DS.tick >> 5) % 5], 160, 210, 11.5, P.ink2, { a: "c" }); return; }
    var s = saved(); if (s) { var A = [0, 1, 2, 3, 4], c = Math.min(4, s[0x79]), al = A.filter(function (i) { return s[0x99 + i] < 128; }); t("のこっている記録", 160, 153, 10, P.ink2, { a: "c" }); t((T.room[s[0xFD + c]] || "") + "　レベル " + (Math.min(19, s[0xA8 + c]) + 1), 160, 166, 14, P.ink, serif({ a: "c", w: 260 })); A.forEach(function (i) { var d = s[0x99 + i] >= 128; sprAt(d ? "down" + i : "p" + i + "2", 56 + i * 52, 200, 1.5, { al: d ? .4 : 1 }); t(d ? "—" : (s[0x94 + i] | s[0x99 + i] << 8) + 1, 56 + i * 52, 215, 10, d ? "#9a8060" : P.ink, { a: "c" }); }); } else p("いまは だれも すんでいない 館．5人の しゅざい班が，まぼろしの フレスコ画を もとめて やってきた", 36, 160, 248, 60, 12.5, P.ink, { a: "c", v: "m", lh: 1.5 });
  }

  // ---------------- 受け取り ----------------
  var was = 0, bubble = null, addr = null, lastTalk = -1;
  function say(s) { bubble = { s: s, t: DS.tick }; }
  function update(v, first) {
    if (!v.zp) return; if (first) { C.forget(); route = null; rkey = ""; savT = -999; fkey = ""; C.poll(true); } C.poll(); C.live(); if (!C.ready) return; if (!addr) { addr = {}; Object.keys(D.text).forEach(function (k) { addr[D.text[k][0]] = addr[D.text[k][0]] || +k; }); }
    var on = z(0x50) === 1 && z(0x51) >= 1; if (!on) { was = z(0x50); return; }
    // はじめからの遊びなら，前の控えを しまう
    var fresh = m(0x61FD + C.cur()) === 0x55 && !m(0x61DA) && !m(0x61DB) && !m(0x61DC) && !m(0x6104) && [0, 1, 2, 3, 4].every(function (i) { return !m(0x625A + i) && !m(0x625F + i) && !m(0x6264 + i); }); if (fresh && !fr0 && Object.keys(seen).length > 1) { seen = {}; log = T.log = {}; opened = {}; lev = {}; setGoal(null); save(); } fr0 = fresh;
    if (C.walking()) { var r = C.who(C.cur()).pos[0]; if (D.room[r] && !seen[r]) { seen[r] = 1; DS.save("seen", seen); } C.grid(); guide(); if (bubble && bubble.r !== undefined && bubble.r !== r) bubble = null; }
    if (C.walking() || C.battle()) { var gp = C.group(C.cur()), md = z(0x51); if (gp0 && gp0.length > gp.length && gp0.indexOf(C.cur()) >= 0 && mn < DS.tick - 20) { var lost = gp0.filter(function (i) { return gp.indexOf(i) < 0 && !C.who(i).dead; }); if (lost.length && C.walking()) say(lost.map(function (i) { return C.name(i); }).join("と") + "が はぐれた．" + (C.who(lost[0]).room === C.who(C.cur()).room ? "まだ 近くにいる" : "いま「" + T.room[C.who(lost[0]).room] + "」")); } gp0 = gp; } if (z(0x51) === 4) mn = DS.tick;
    if (z(0xC8)) { var a = z(0xCC) | z(0xCD) << 8, x = addr[a]; if (x && !log[x]) { log[x] = Date.now(); DS.save("log", log); } }
    if (C.battle()) { F = C.foe(); if (F) { var k = F.e + "|" + F.hp + "|" + F.who.map(function (i) { var q = C.who(i); return q.hp + "." + q.lv + "." + q.slot[3]; }).join(); if (k !== fkey && z(0x52) > 1) { fkey = k; fc = C.forecast(F); } var h = F.who.join() + "|" + C.gver; if (h !== hkey) { hkey = h; help = callers(); } } } else { if (F) { F = null; fkey = ""; hkey = ""; help = null; fc = null; tipAct = 0; } }
    if (C.battle() && !inB) { inB = tab + 1; tab = 0; } else if (!C.battle() && inB) { tab = inB - 1; inB = 0; }
  }
  var fr0 = true, inB = 0, gp0 = null, mn = -99;
  function save() { DS.save("seen", seen); DS.save("log", log); DS.save("opened", opened); DS.save("lev", lev); }
  function callers() { C.grid(); var me = C.who(F.who[0]).pos, o = []; C.groups().forEach(function (q) { if (q.some(function (i) { return F.who.indexOf(i) >= 0; }) || C.who(q[0]).dead || C.who(q[0]).down) return; var p0 = C.who(q[0]).pos, r = C.route(p0, C.onto(me[0], me[1], me[2]), q, { strict: 1, lev: C.who(q[0]).act & 2 ? 1 : 0 }) || C.route(p0, C.near(me[0], me[1], me[2]), q, { strict: 1, lev: C.who(q[0]).act & 2 ? 1 : 0 }); if (r) o.push({ i: q[0], n: r.path.length - 1 }); }); return o.sort(function (a, b) { return a.n - b.n; }); }

  // ---------------- 描く ----------------
  function draw(gg, v, tick) {
    g = gg; K.begin(); if (!V.zp || !C.ready || z(0x50) !== 1 || z(0x51) === 0) { cover(); return; }
    if (mapv.tx) { var q = mapv.tx, e = .3; mapv.x += (q[0] - mapv.x) * e; mapv.y += (q[1] - mapv.y) * e; mapv.s += (q[2] - mapv.s) * e; if (q[2] < 1.2) lim(); if (Math.abs(q[0] - mapv.x) + Math.abs(q[1] - mapv.y) < .1 && Math.abs(q[2] - mapv.s) < .01) mapv.tx = null; }
    K.draw(wallpaper(), 0, 0); [now, house, crew, bag, book][tab](); tabs();
  }
  function tap(id, x, y) {
    if (!id) return; var a = id.split(":"), n = +a[1]; if (a[0] === "tab") { if (tab === n) { who = -1; itm = 0; rd = 0; sl = -1; } tab = n; inB = 0; if (n === 1) mapv.t0 = Date.now(); if (n === 1 && mapv.init !== z(0x4B) + 1) { mapv.init = z(0x4B) + 1; centre(C.who(C.cur()).pos, 3.4); } DS.buzz(8); return; }
    if (drag.moved) return;
    switch (a[0]) {
      case "z+": zoom = Math.min(16, zoom + 2); DS.save("zoom", zoom); break; case "z-": zoom = Math.max(4, zoom - 2); DS.save("zoom", zoom); break;
      case "m+": mapv.tx = [mapv.x, mapv.y, Math.min(16, (mapv.tx ? mapv.tx[2] : mapv.s) * 1.5)]; break; case "m-": mapv.tx = [mapv.x, mapv.y, Math.max(.5, (mapv.tx ? mapv.tx[2] : mapv.s) / 1.5)]; break; case "me": centre(C.who(C.cur()).pos, Math.max(3.4, mapv.s)); break;
      case "show": show[a[1]] = show[a[1]] ? 0 : 1; DS.save("show", show); break; case "close": sel = null; break;
      case "go": var q = sel; if (!q) break; setGoal(q.k === "who" ? { k: "who", i: q.i } : q.k === "item" && q.q && !q.q.set ? { k: "item", id: q.id, n: q.n } : { k: "at", p: q.p, label: q.k === "door" ? T.room[q.to] : q.k === "room" ? T.room[q.p[0]] : q.name || D.item[q.id] }); guide(); sel = null; break;
      case "stop": setGoal(null); break; case "who": who = n; tab = 2; break; case "gowho": setGoal({ k: "who", i: n }); tab = 0; who = -1; guide(); break; case "goitem": setGoal({ k: "item", id: n, n: +a[2] }); tab = 0; itm = 0; guide(); break; case "gostep": setGoal({ k: "step", id: T.now().id }); tab = 0; guide(); break;
      case "cat": cat = n; break; case "info": itm = n; page = 0; if (n) tab = 3; break; case "item": itm = n; page = 0; tab = 3; break; case "open": opened[a[1]] = 1; DS.save("opened", opened); break; case "pg+": page++; break; case "pg-": page = Math.max(0, page - 1); break;
      case "bk": bk = n; rd = 0; sl = -1; break; case "lev": lev[T.now().id] = n; DS.save("lev", lev); break; case "read": rd = n; if (n) { tab = 4; bk = 1; } break; case "lp+": lp++; break; case "lp-": lp = Math.max(0, lp - 1); break; case "seal": sl = n; if (n >= 0) { opened["s" + T.seal[n][0]] = 1; DS.save("opened", opened); } break; case "act": tipAct = tipAct === n ? 0 : n; break;
      case "sense": var w = weather(C.who(C.cur())); if (w) say("つぎの敵まで あと " + w.n + "歩くらい．出る敵：" + w.list.filter(function (v, i, L) { return L.indexOf(v) === i; }).map(function (e) { return D.foe[e][0]; }).join("・")); break;
    } DS.buzz(8);
  }
  // ---------------- 指で地図を動かす ----------------
  var drag = { on: 0, moved: 0, p: {} };
  function xy(e) { var r = document.getElementById("c").getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 240]; }
  function hook() {
    var c = document.getElementById("c"); if (!c || !c.addEventListener) return;
    c.addEventListener("pointerdown", function (e) { var q = xy(e); drag.p[e.pointerId] = q; drag.moved = 0; drag.st = q; drag.on = tab === 1 && q[1] < 214 && !K.hits.some(function (h) { return q[0] >= h[1] && q[0] < h[1] + h[3] && q[1] >= h[2] && q[1] < h[2] + h[4]; }) && !(sel && q[1] > 158); var k = Object.keys(drag.p); if (k.length === 2) drag.d = Math.hypot(drag.p[k[0]][0] - drag.p[k[1]][0], drag.p[k[0]][1] - drag.p[k[1]][1]); });
    addEventListener("pointermove", function (e) { var o = drag.p[e.pointerId]; if (!o || !drag.on || tab !== 1) return; var q = xy(e), k = Object.keys(drag.p); if (k.length === 1) { if (!drag.moved && Math.hypot(q[0] - drag.st[0], q[1] - drag.st[1]) < 4) return; drag.moved = 1; mapv.tx = null; mapv.x -= (q[0] - o[0]) / mapv.s; mapv.y -= (q[1] - o[1]) / mapv.s; } drag.p[e.pointerId] = q; if (k.length === 2) { drag.moved = 1; var d = Math.hypot(drag.p[k[0]][0] - drag.p[k[1]][0], drag.p[k[0]][1] - drag.p[k[1]][1]); if (drag.d > 4) zoomAt((drag.p[k[0]][0] + drag.p[k[1]][0]) / 2, (drag.p[k[0]][1] + drag.p[k[1]][1]) / 2, d / drag.d); drag.d = d; } lim(); DS.redraw(); });
    var up = function (e) { var q = drag.p[e.pointerId]; delete drag.p[e.pointerId]; if (q && drag.on && !drag.moved && e.type === "pointerup" && tab === 1) { sel = pick(q[0], q[1]); DS.redraw(); } if (!Object.keys(drag.p).length) { drag.on = 0; drag.moved = 0; } }; addEventListener("pointerup", up); addEventListener("pointercancel", up);
    c.addEventListener("wheel", function (e) { if (tab !== 1) return; var q = xy(e); zoomAt(q[0], q[1], e.deltaY < 0 ? 1.15 : 1 / 1.15); lim(); e.preventDefault(); DS.redraw(); }, { passive: false });
  }
  function zoomAt(x, y, k) { var s = Math.max(.5, Math.min(16, mapv.s * k)), wx = mapv.x + (x - 160) / mapv.s, wy = mapv.y + (y - 107) / mapv.s; mapv.tx = null; mapv.s = s; mapv.x = wx - (x - 160) / s; mapv.y = wy - (y - 107) / s; }
  function lim() { var a = 150 / mapv.s, b = 98 / mapv.s, c = function (v, h, W) { return h * 2 >= W ? W / 2 : Math.max(h - 8, Math.min(W - h + 8, v)); }; mapv.x = c(mapv.x, a, D.W); mapv.y = c(mapv.y + 9, b, D.H + 14) - 9; }
  goal = DS.load("goal", null);
  DS.path = function () { return route ? route.path.map(C.at) : []; };
  DS.dbg = function () { var a = C.ready ? C.who(C.cur()) : null; return { mode: C.mode().toString(16), tab: tab, pos: a && a.pos, step: C.ready ? T.now().id : null, goal: goal, route: route && route.path.length - 1, need: route && route.need.map(function (n) { return [n.why, n.ids, C.at(n.c)]; }), next: route && route.path.slice(0, 4).map(C.at), group: C.ready ? C.group(C.cur()) : [], foe: F && { e: F.e, hp: F.hp, who: F.who }, fc: fc, warn: C.ready ? warns().map(function (w) { return w[1]; }) : [], log: Object.keys(log).map(function (k) { return (+k).toString(16); }), map: [mapv.x, mapv.y, mapv.s], sel: sel }; };
  DS.goal = function (q) { setGoal(q); guide(); };
  DS.start({ w: 320, h: 240, assets: { art: "assets/art.png", tile: "assets/tile.png", map: "assets/map.png" }, init: function () { hook(); }, update: update, draw: draw, tap: tap });
})();
