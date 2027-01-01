/* コナミ ワイワイワールド 2画面目 ―― わいわい たんけん手帳
 *  たんけん … いまの部屋の本物の地図（部屋の端から端まで動く窓），めざす所までの道あんない（次の出口に印），仲間 8 人の体力と タッチ交代
 *  ちず     … いまのステージの全部の部屋．つながる出口に 同じ文字．めざす物（仲間・武器・持ち物・カギ・帰り道）を選べる
 *  せかい   … 6 つのステージの 仲間・武器・持ち物・カギ と，持ち物の効き目
 *  きろく   … キャラごとの使った時間・受けたダメージ・やられた回数
 *
 * 交代の仕組み（くわしくは NOTES.md）
 *  ゲームの「上＋A」は，$07C8（選んだキャラ）を次の仲間に進めてから $0066（交代の合図）を 1 にする．
 *  次のコマで本体の処理（$E568→$E58F）が $07C8 を $07CA（今のキャラ）へ写し，絵・色・武器を入れ替えて合図を 0 に戻す．
 *  下画面は $07C8 に行き先を書き，最後に $0066＝1 を書く．入れ替えそのものはゲーム自身が行う．
 */
(function () {
  "use strict";
  var W = 320, H = 240, PLAY = 0x0A, HPMAX = 14, tab = Math.min(3, +(DS.q.get("tab") || 0));
  // 仲間（$07D0〜 の並び順）．s＝武器，c＝1 発で使う弾の数，d＝特徴（どれも動かして確かめた）
  var CH = [
    { n: "コナミマン", s: "ビームガン", c: 1, d: "マントが あれば 空を とべる" }, { n: "コナミレディ", s: "レーザーガン", c: 1, d: "マントが あれば 空を とべる" },
    { n: "ゴエモン", s: "小判", c: 1, d: "キセルで たたく" }, { n: "シモン", s: "十字架", c: 5, d: "ムチが 遠くまで とどく" },
    { n: "フウマ", s: "しゅりけん", c: 3, d: "剣で 白い ブロックを こわせる" }, { n: "マイキー", s: "パチンコ", c: 1, d: "体が 小さい" },
    { n: "モアイ", s: "イオンリング", c: 1, d: "頭つきで 白い ブロックを こわす．力は 2ばい" }, { n: "コング", s: "岩", c: 1, d: "ジャンプが 高い．力は 2ばい" }
  ];
  // ステージ（$0036 の値＝選択画面の左上から）．who＝助けられる仲間
  var ST = [{ n: "海", who: 5 }, { n: "江戸", who: 2 }, { n: "地獄", who: 4 }, { n: "城", who: 3 }, { n: "都市", who: 7 }, { n: "島", who: 6 }];
  var GEAR = { armor1: ["みがわり", "たおれたとき 1回だけ 全回復"], armor2: ["マント", "コナミマンと レディが とべる．Aを おしつづける"], armor4: ["よろい", "受ける ダメージが 半分"], armor8: ["力の 品", "こうげきの 力が 2ばい"] };
  var save = DS.load("waiwai_ds", { use: [0, 0, 0, 0, 0, 0, 0, 0], dmg: [0, 0, 0, 0, 0, 0, 0, 0], down: [0, 0, 0, 0, 0, 0, 0, 0], sw: 0, last: -1 });
  var prev = null, msg = "", msgT = 0, pend = null, dirty = 0, flashT = 0, mism = 0, goal = null, big = -1, bmax = 0;

  function persist() { DS.save("waiwai_ds", save); }
  function say(s, t) { msg = s; msgT = t || 36; }
  function hp(V, i) { return V["hp" + i] | 0; }
  function got(V, i) { return ((V.got >> i) & 1) === 1; }
  function started(V) { return V.got !== 0; }
  function inStage(V) { return V.mode === PLAY; }                 // $003B は 基地のほか，ボス戦の間も 1 になるので，ここでは見ない
  function bossNow(V) { return V.mode === PLAY && V.base === 1; }
  function bullets(V) { return V.bl | (V.bh << 8); }
  function alive(V, i) { return got(V, i) && hp(V, i) > 0; }

  // ---- 交代 ----
  function refuse(V, c) {
    if (!started(V)) return "ゲームが はじまると 使える";
    if (!got(V, c)) return "まだ 助けていない 仲間";
    if (hp(V, c) === 0) return CH[c].n + "は たおれている．きちで なおす";
    if (c === V.cur) return "いまは " + CH[c].n;
    if (!inStage(V)) return "こうたいは 面の中だけ";
    if (V.stage > 5) return "ここでは こうたい できない";      // 最後のステージ（シューティング）は未検証なので書かない
    if (V.pause) return "スタートの 画面を とじてから";
    if (hp(V, V.cur) === 0) return "いまは こうたい できない";
    if ((V.two & 4) && c === V.sel2) return "2人目が 使っている";
    if (V.req !== 0 || pend) return "こうたい中";
    return null;
  }
  function switchTo(V, c) {
    var no = refuse(V, c);
    if (no) { say(no); return false; }
    // 行き先 → 最後に合図．合図を見た本体が次のコマで絵と武器を入れ替える
    DS.writes([[0x7C8, c], [0x66, 1]]);
    pend = { c: c, from: V.cur, n: 12 };
    say(CH[c].n + "に こうたい！");
    return true;
  }
  function healthiest(V) {
    var best = -1;
    for (var i = 0; i < 8; i++) if (i !== V.cur && alive(V, i) && (best < 0 || hp(V, i) > hp(V, best))) best = i;
    return best;
  }

  function update(V, first) {
    var i;
    if (prev && started(V)) {
      if (inStage(V) && !V.pause && V.cur < 8) { save.use[V.cur]++; dirty++; }
      for (i = 0; i < 8; i++) {
        var a = prev.hp[i], b = hp(V, i);
        if (b < a && (V.base === 0 || inStage(V))) { save.dmg[i] += a - b; if (b === 0) save.down[i]++; dirty += 50; }
      }
      if (prev.cur !== V.cur && V.cur < 8 && prev.cur < 8) { save.last = prev.cur; save.sw++; dirty += 50; flashT = 10; }
    }
    if (pend) {
      if (V.cur === pend.c) pend = null;
      else if (--pend.n <= 0) pend = null;
    }
    // 合図が消えたのに替わっていない（書き込みが届く前に状態画面を開いたときなど）→ 選んだキャラの番地を今のキャラに戻して食い違いをなくす
    mism = (!pend && inStage(V) && !V.pause && V.req === 0 && V.sel !== V.cur && V.cur < 8 && hp(V, V.cur) > 0) ? mism + 1 : 0;
    if (mism >= 5) { DS.write(0x7C8, V.cur); mism = 0; say("こうたい できなかった"); }
    if (dirty >= 50) { dirty = 0; persist(); }
    prev = { cur: V.cur, hp: [0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { return hp(V, k); }) };
  }

  // ---- 地図と道 ----  部屋 {w, link:[画面,横,縦,種類,行き先の部屋,画面,横,縦], item:[画面,横,縦,種類,取った印], grid:12 行}
  var D = window.WW || { room: [[], [], [], [], [], []], jail: [], boss: {}, start: [] }, LET = [], imgs = {};
  function img(s) { var e = imgs[s]; if (!e) { e = imgs[s] = new Image(); e.src = "assets/r" + s + ".png"; } return e.complete && e.naturalWidth ? e : null; }
  function region(rm) {          // 歩いてつながる所に番号を付ける（白いブロックは こわせるので 通れる）
    if (rm.reg) return rm.reg; var g = rm.grid, w = g[0].length, R = [], n = 0, y, x; for (y = 0; y < 12; y++) { R.push([]); for (x = 0; x < w; x++) R[y].push(-1); }
    for (y = 0; y < 12; y++) for (x = 0; x < w; x++) { if (g[y][x] === "#" || R[y][x] >= 0) continue; var Q = [[y, x]]; R[y][x] = n; while (Q.length) { var q = Q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var a = q[0] + d[0], b = q[1] + d[1]; if (a >= 0 && a < 12 && b >= 0 && b < w && g[a][b] !== "#" && R[a][b] < 0) { R[a][b] = n; Q.push([a, b]); } }); } n++; }
    return rm.reg = R;
  }
  function spot(rm, x, y) { var R = region(rm), gx = x >> 4, gy = Math.max(0, (y - 48) >> 4), d, k, a, b; for (d = 0; d < 6; d++) for (k = 0; k < 6; k++) { a = gy + (k & 1 ? d : -d); b = gx + [0, -1, 1][k >> 1]; if (a >= 0 && a < 12 && b >= 0 && b < R[0].length && R[a][b] >= 0) return R[a][b]; } return 0; }
  function node(s, r, p, x, y) { return r + ":" + spot(D.room[s][r], p * 256 + x, y); }
  function graph(s) {
    var G = D["g" + s]; if (G) return G; G = D["g" + s] = { e: {}, L: [] }; var n = 0, seen = {};
    D.room[s].forEach(function (rm, r) { rm.link.forEach(function (l) { if (l[3] > 3) return; var a = node(s, r, l[0], l[1], l[2]), b = node(s, l[4], l[5], l[6], l[7]), k1 = [r, l[0], l[1]].join(), k2 = [l[4], l[5], l[6]].join(), c = ""; if (r !== l[4]) { c = seen[k1] || seen[k2]; if (!c) c = n < 26 ? String.fromCharCode(65 + n++) : "" + (n++ - 25); seen[k1] = seen[k2] = c; } var o = { r: r, x: l[0] * 256 + l[1], y: l[2], t: l[3], to: l[4], tx: l[5] * 256 + l[6], ty: l[7], a: a, b: b, c: c }; G.L.push(o); (G.e[a] = G.e[a] || []).push(o); }); });
    return G;
  }
  function route(s, from, to) { var G = graph(s), P = {}, Q = [from], i, n; P[from] = 0; for (i = 0; i < Q.length; i++) { n = Q[i]; if (n === to) { var R = []; while (P[n]) { R.unshift(P[n]); n = P[n].a; } return R; } (G.e[n] || []).forEach(function (l) { if (!(l.b in P)) { P[l.b] = l; Q.push(l.b); } }); } return null; }
  function flag(V, c) { return V.fl ? (V.fl[c >> 3] >> (c & 7) & 1) === 1 : false; }
  // めざせる物の一覧 {k:印, r, x, y, n:名前, a:絵, done}
  function goals(V, s) {
    var L = [], w = ST[s].who, j = D.jail[s], rescued = got(V, w), item = null; D.room[s].forEach(function (rm, r) { rm.item.forEach(function (q) { var k = q[3], o = { k: k + r, kind: k, r: r, x: q[0] * 256 + q[1], y: q[2], done: flag(V, q[4]) }; if (k === "key") { o.n = "カギ"; o.a = "key"; item = o; o.done = flag(V, s); } else if (k[0] === "w") { o.a = k; o.n = CH[+k[1]].s; o.done = V.wep >> +k[1] & 1; } else if (GEAR[k]) { o.a = k; o.n = GEAR[k][0]; o.done = V.eqp >> { armor1: 0, armor2: 1, armor4: 2, armor8: 3 }[k] & 1; } else { o.n = k === "ammo" ? "弾 100" : k === "full" ? "全回復" : "回復"; o.a = k === "ammo" ? "ammo" : ""; } L.push(o); }); });
    if (D.boss[s] !== undefined) { var r = D.boss[s], rm = D.room[s][r]; L.unshift({ k: "boss", kind: "boss", r: r, x: s === 4 ? 64 : rm.w - 60, y: 180, n: "ボス", a: "", done: flag(V, s) }); }
    if (j) L.unshift({ k: "jail", kind: "jail", r: j[0], x: j[1] * 256 + j[2], y: j[3], n: CH[w].n, a: "f" + w, done: rescued }); return L;
  }
  function autoGoal(V, s) { var L = goals(V, s), f = function (k) { return L.filter(function (o) { return o.kind === k; })[0]; }, j = f("jail"), b = f("boss"), k = f("key"); if (got(V, ST[s].who)) return null; if (!j) return b; if (flag(V, s) || V.keys) return j; return k || b; }
  function exits(s) { var L = []; D.room[s].forEach(function (rm, r) { rm.link.forEach(function (l) { if (l[3] === 4) L.push({ k: "home", kind: "home", r: r, x: l[0] * 256 + l[1], y: l[2], n: "きちへ 帰る", a: "" }); }); }); return L; }
  function here(V) { var s = V.stage, rm = D.room[s] && D.room[s][V.room]; if (!rm || !inStage(V)) return null; var x = V.page * 256 + V.sx + V.px; return { s: s, r: V.room, rm: rm, x: Math.min(rm.w - 8, x), y: V.py, n: V.room + ":" + spot(rm, Math.min(rm.w - 8, x), V.py) }; }
  function plan(V) {
    var h = here(V); if (!h) return null; var g = goal && goal.s === h.s ? goal : null, t, R, best = null; if (g && g.kind !== "home") { t = goals(V, h.s).filter(function (o) { return o.k === g.k; })[0]; if (!t || t.done) { goal = null; t = null; } } if (!t && !(g && g.kind === "home")) t = autoGoal(V, h.s);
    // 階段の とちゅうなど，どこにも つながらない 所に いるときは，近い 出入り口から 数える
    var st = [h.n].concat(graph(h.s).L.filter(function (l) { return l.r === h.r; }).sort(function (a, b) { return Math.abs(a.x - h.x) + Math.abs(a.y - h.y) - Math.abs(b.x - h.x) - Math.abs(b.y - h.y); }).slice(0, 3).map(function (l) { return l.a; }));
    st.some(function (n0) { find(n0); return best; });
    function find(n0) { (t ? [t] : exits(h.s)).forEach(function (o) { R = route(h.s, n0, o.r + ":" + spot(D.room[h.s][o.r], o.x, o.y)); if (R && (!best || R.length < best.R.length)) best = { g: o, R: R, h: h }; }); }
    return best;
  }

  // ---- 絵の部品 ----
  function bg() { K.draw(K.cache("bg", 320, 240, function (g) { var c = ["#ff5a5a", "#ffa02a", "#ffd83a", "#4ac85a", "#2ab0e8", "#9a6ae8"], i; for (i = 0; i < 12; i++) { g.save(); g.translate(160, 110); g.rotate(i * Math.PI / 6); g.fillStyle = c[i % 6]; g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, -330); g.lineTo(90, -330); g.fill(); g.restore(); } g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,255,255,.5)"; for (i = 0; i < 40; i++) { g.beginPath(); g.arc(i * 71 % 320, i * 43 % 240, 2.2, 0, 7); g.fill(); } }), 0, 0); }
  function card(x, y, w, h, fill, line) { K.box(x, y + 1.5, w, h, 7, "rgba(40,40,80,.35)"); K.box(x, y, w, h, 7, fill || "#fff", line || "#e03a4a", 1.8); }
  function face(i, x, y, z, dim) { K.box(x - 1, y - 1, 16 * z + 2, 16 * z + 2, 3, "#000"); K.spr("f" + i, x, y, z, dim ? { al: 0.35 } : null); }
  function tag(s, x, y, hot) { var w = 15; K.box(x - w / 2, y - 8, w, 16, 4, hot ? (DS.tick >> 1 & 1 ? "#ffe23c" : "#ff3a4a") : "#fff", "#1a2050", 1.6); K.t(s, x, y - 6.5, 12.5, hot ? (DS.tick >> 1 & 1 ? "#c01030" : "#fff") : "#1a2050", { a: "c", w: 13 }); }
  function room(s, r, x0, w, X, Y, z) { var im = img(s), g = DS.g, a = Math.max(0, x0), b = Math.min(D.room[s][r].w, x0 + w); g.fillStyle = "#000"; g.fillRect(X, Y, w * z, 192 * z); if (im && b > a) { g.imageSmoothingEnabled = true; g.drawImage(im, a, r * 192, b - a, 192, X + (a - x0) * z, Y, (b - a) * z, 192 * z); g.imageSmoothingEnabled = false; } }
  var SHOP = { 6: "スロット", 7: "トランプ", 8: "サイコロ" };
  function badge(o, x, y, z) { if (o.a) { K.box(x - 9 * z, y - 9 * z, 18 * z, 18 * z, 4, "#fff", "#e08a00", 1.4); K.spr(o.a, x, y, z, { c: 1 }); } else K.t(o.kind === "boss" ? "ボス" : o.kind === "full" ? "♥♥" : "♥", x, y - 6, 11, o.kind === "boss" ? "#ffe23c" : "#ff6a8a", { a: "c", o: o.kind === "boss" ? "#c01030" : "#fff", ow: 3 }); }

  // ---- たんけん ----
  function view(V, P) {
    var h = here(V), g = DS.g, z = 78 / 192, w = 316 / z, s = h.s, rm = h.rm, x0 = rm.w <= w ? (rm.w - w) / 2 : Math.max(0, Math.min(rm.w - w, h.x - w / 2)), X = function (x) { return 2 + (x - x0) * z; }, Y = function (y) { return 2 + (y - 32) * z; }, next = P && P.R[0], t = DS.tick;
    K.box(0, 0, 320, 82, 6, "#000", "#e03a4a", 2); g.save(); K.path(g, 2, 2, 316, 78, 5); g.clip(); room(s, h.r, x0, w, 2, 2, z);
    goals(V, s).forEach(function (o) { if (o.r === h.r && !o.done) badge(o, X(o.x), Math.max(12, Math.min(68, Y(o.y))), P && P.g.k === o.k ? 1 + (t >> 1 & 1) * 0.15 : 0.9); });
    rm.link.forEach(function (l) { var x = X(l[0] * 256 + l[1]), y = Y(l[2]); if (l[3] > 5) K.t(SHOP[l[3]], x, Math.min(64, y - 22), 10.5, "#ffe23c", { a: "c", o: "#3a1a6a", ow: 3 }); else if (l[3] === 4) K.t("帰る", x, Math.min(64, y - 22), 10.5, "#8affb0", { a: "c", o: "#0a4a2a", ow: 3 }); });
    graph(s).L.forEach(function (l) { if (l.r !== h.r) return; var on = next === l, x = X(l.x), y = Math.max(11, Math.min(70, Y(l.y))); if (x < -10 || x > 330) return; if (l.c) tag(l.c, x, y, on); else if (on) { K.arrow(g, x, y + (t & 3) * (l.t < 2 ? -1 : 1), l.t < 2 ? -1.57 : 1.57, 9, "#fff"); K.arrow(g, x, y + (t & 3) * (l.t < 2 ? -1 : 1), l.t < 2 ? -1.57 : 1.57, 7, "#ff3a4a"); } });
    var tx = next ? next.x : P ? P.g.x : null, px = X(h.x), py = Y(h.y); if (tx !== null) { g.strokeStyle = "#ffe23c"; g.lineWidth = 2.2; g.setLineDash([5, 4]); g.lineDashOffset = -t * 2; g.beginPath(); g.moveTo(px, py); g.lineTo(Math.max(6, Math.min(314, X(tx))), Math.max(10, Math.min(72, Y(next ? next.y : P.g.y)))); g.stroke(); g.setLineDash([]); if (X(tx) < 4) K.arrow(g, 12, 40, Math.PI, 11, "#ffe23c"); if (X(tx) > 316) K.arrow(g, 308, 40, 0, 11, "#ffe23c"); }
    g.fillStyle = "#fff"; g.beginPath(); g.arc(px, py, 10, 0, 7); g.fill(); if (V.cur < 8) K.spr("f" + V.cur, px, py, 1, { c: 1 }); g.restore(); K.t("面" + (s + 1) + " " + ST[s].n + "  部屋" + (h.r + 1), 7, 4, 11.5, "#fff", { o: "#1a2050", ow: 3 });
  }
  function coach(V, P) {
    var y = 84.5, a = "", b = "", col = "#2a60d0", ic = null, l, bar = -1; if (msgT > 0) { a = msg; col = "#1a8a9a"; ic = V.cur < 8 ? "f" + V.cur : null; }
    else if (!started(V)) { a = "START で はじまる"; b = "8人の 仲間を 助けだそう"; }
    else if (!inStage(V)) { a = V.base ? "きち" : V.stage > 5 ? "さいごの 戦い" : "面" + (V.stage + 1); b = V.base ? "1 回復と 話　2 行き先　3 さいごの 戦い" : ""; }
    else if (V.cur < 8 && hp(V, V.cur) > 0 && hp(V, V.cur) <= 3 && healthiest(V) >= 0) { a = "ピンチ！"; b = "顔を さわって こうたい"; col = DS.tick >> 1 & 1 ? "#f0301a" : "#b01030"; ic = "f" + healthiest(V); }
    else if (bossNow(V) && P && P.g.kind !== "jail") { a = "ボスだ！"; b = V.stage === 2 ? "たおすと フウマが 出てくる" : "たおすと カギを 落とす"; col = "#d02a2a"; if (V.bty && V.bhp > 0 && V.bhp < 100) { bmax = Math.max(bmax, V.bhp); bar = V.bhp / bmax; } else bmax = 0; }
    else if (P && !P.R.length) { ic = P.g.a || null; if (P.g.kind === "home") { var at = Math.abs(P.h.x - P.g.x) < 20; a = at ? "下を おす！" : "帰る 所は " + side(P); b = "下を おすと きちへ 帰る"; col = "#1a9a5a"; } else if (P.g.kind === "jail") { var near = Math.abs(P.h.x - P.g.x) < 40; a = near ? V.keys ? "下を おす！" : "カギが いる" : "ろうは " + side(P); b = V.keys ? "ろうを あけて " + P.g.n + "を 助ける" : ""; col = "#d02a5a"; } else if (P.g.kind === "boss") { a = P.g.done ? "フウマを 助ける" : "ボスは " + side(P); b = P.g.done ? "" : V.stage === 2 ? "たおすと フウマが 出てくる" : "たおすと カギを 落とす"; col = "#d02a2a"; } else { a = P.g.n + "は " + side(P); b = "この 部屋に ある"; col = "#d07800"; } }
    else if (P) { l = P.R[0]; ic = P.g.a || null; a = (l.c ? l.c + " の " : "中の ") + (l.t < 2 ? "のぼり" : "くだり"); b = side({ h: P.h, g: l }) + "．" + P.g.n + "まで かいだん " + P.R.length; col = P.g.kind === "home" ? "#1a9a5a" : "#d05a00"; }
    else a = "道を さがしている";
    K.box(2, y + 1.5, 316, 27, 7, "rgba(40,40,80,.4)"); K.box(2, y, 316, 27, 7, col, "#fff", 1.8); if (ic) { K.box(7, y + 3.5, 20, 20, 4, "#fff"); K.spr(ic, 17, y + 13.5, 1.1, { c: 1 }); } var x = ic ? 33 : 10, w = Math.min(b ? 150 : 280, K.tw(a, 17)); K.t(a, x, y + 5, 17, "#fff", { w: w + 1, o: "rgba(40,0,40,.45)", ow: 2.4 }); if (bar >= 0) { K.t("体力", x + w + 10, y + 7.5, 12, "#fff"); K.bar(x + w + 40, y + 7, 268 - x - w, 13, bar, "#ffe23c", "#4a0a1a", "#fff"); } else if (b) K.p(b, x + w + 9, y + 2, 304 - x - w, 23, 12.5, "#fff", { v: "m", lh: 1.1 });
  }
  function side(P) { var d = P.g.x - P.h.x; return Math.abs(d) < 24 ? "ここ" : d < 0 ? "左" : "右"; }
  function party(V) {
    var on = started(V), i, b = on ? healthiest(V) : -1;
    for (i = 0; i < 8; i++) {
      var x = 2 + (i & 3) * 79.4, y = 114 + (i >> 2) * 39, ok = on && got(V, i), cur = on && V.cur === i, v = ok ? hp(V, i) : 0, k, w = 77; K.box(x, y + 1.5, w, 36.5, 6, "rgba(40,40,80,.4)"); K.box(x, y, w, 36.5, 6, cur ? flashT > 0 && DS.tick & 1 ? "#fff" : "#ffe23c" : !ok ? "#c8ccd8" : v ? "#fff" : "#f8b8b8", cur ? "#e0203a" : ok ? "#4a80d8" : "#a0a8b8", cur ? 2.6 : 1.5); face(i, x + 4, y + 4, 1.72, !ok || !v);
      if (!ok) { K.t("？", x + 18, y + 7, 20, "#fff", { a: "c", o: "#3a4060", ow: 3 }); K.t(CH[i].n, x + 35, y + 6, 10.5, "#6a7088", { w: 39 }); K.t(i < 2 ? "" : "面" + (ST.map(function (q) { return q.who; }).indexOf(i) + 1), x + 35, y + 20, 11.5, "#6a7088"); }
      else { K.t(CH[i].n, x + 35, y + 4, 10.5, "#1a2050", { w: 39 }); K.t(v ? "" + v : "たおれた", x + 35, y + 15, v ? 12.5 : 9.5, v > 3 ? "#1a2050" : "#e0203a", { w: 39 }); if (V.wep >> i & 1) K.spr("w" + i, x + 60, y + 14.5, 0.85); for (k = 0; k < 7; k++) K.box(x + 35 + k * 5.7, y + 29, 5, 4.6, 1, v >= k * 2 + 2 ? v > 3 ? "#30b850" : "#f0301a" : v === k * 2 + 1 ? "#ffb020" : "#d8dce8"); }
      DS.hit("ch:" + i, x - 1, y - 1, w + 2, 39);
    }
    if (flashT > 0) flashT--; var l = on && save.last >= 0 && save.last !== V.cur && alive(V, save.last) ? save.last : -1;
    K.btn("best", 2, 192.5, 92, 19, "げんきな 人へ", b >= 0 ? "#20a050" : "#a0a8b8", "#fff", 12); K.btn("last", 97, 192.5, 80, 19, "ひとつ 前へ", l >= 0 ? "#2a60d0" : "#a0a8b8", "#fff", 12); card(180, 192.5, 138, 19, "#fff", "#4a80d8"); K.spr("key", 185, 195, 0.9); K.t("×" + (on ? V.keys : 0), 202, 196, 12, "#1a2050", { w: 26 }); K.spr("ammo", 232, 195, 0.9); K.t("" + (on ? bullets(V) : 0), 250, 196, 12, "#1a2050", { w: 34 }); if (on && V.cur < 8 && V.wep >> V.cur & 1) K.t(V.wsel ? "武器 中" : "下＋A", 314, 197, 10, V.wsel ? "#e0203a" : "#4a80d8", { a: "r", w: 30 });
  }
  function drawWalk(V) {
    var P = plan(V), i; if (here(V)) view(V, P); else { K.box(0, 0, 320, 82, 6, "#1a2050", "#e03a4a", 2); for (i = 0; i < 6; i++) { K.spr("s" + i, 5 + i * 52, 6, 0.77); K.t(ST[i].n, 30 + i * 52, 59, 13, "#fff", { a: "c", w: 46 }); if (started(V) && got(V, ST[i].who)) face(ST[i].who, 36 + i * 52, 38, 1); } if (!started(V)) K.t("ワイワイワールド", 160, 20, 33, "#ffe23c", { a: "c", o: "#d0203a", ow: 7, w: 300, b: 900, f: "round" }); }
    coach(V, P); party(V);
  }
  // ---- ちず ----
  function layout(s) { var L = D["l" + s], z, x, y; if (L) return L; for (z = 0.34; z > 0.04; z -= 0.004) { L = []; x = 0; y = 0; var h = 192 * z + 4; D.room[s].forEach(function (rm, r) { var w = rm.w * z + 4; if (x + w > 318) { x = 0; y += h; } L.push([x + 2, y + 2, z]); x += w; }); if (y + h <= 152) break; } return D["l" + s] = L; }
  function drawMap(V) {
    var h = here(V), P = plan(V), g = DS.g, s = big >= 0 ? big : h ? h.s : 0, L = layout(s), y0 = 23, hot = {}, i, Q = P && h.s === s ? P.R : []; Q.forEach(function (l) { hot[[l.r, l.x].join()] = 1; hot[[l.to, l.tx].join()] = 1; });
    for (i = 0; i < 6; i++) { var on = i === s; K.box(2 + i * 53, 1.5, 51, 20, 5, on ? "#ffe23c" : "#fff", on ? "#e0203a" : "#8a98c8", 1.6); K.t((i + 1) + " " + ST[i].n, 27.5 + i * 53, 5, 12, on ? "#c0102a" : "#3a4880", { a: "c", w: 47 }); DS.hit("wd:" + i, 1 + i * 53, 0, 53, 23); }
    K.box(0, y0, 320, 156, 4, "#1a2050"); D.room[s].forEach(function (rm, r) { var q = L[r], x = q[0], y = y0 + q[1], z = q[2], me = h && h.s === s && h.r === r; room(s, r, 0, rm.w, x, y, z); g.strokeStyle = me ? "#ffe23c" : "#7a8ad0"; g.lineWidth = me ? 2 : 1; g.strokeRect(x, y, rm.w * z, 192 * z); });
    D.room[s].forEach(function (rm, r) { var q = L[r], x = q[0], y = y0 + q[1], z = q[2]; rm.link.forEach(function (l) { if (l[3] === 4) K.t("帰", x + (l[0] * 256 + l[1]) * z, y + 2, 10, "#8affb0", { a: "c", o: "#0a4a2a", ow: 3 }); }); graph(s).L.forEach(function (l) { if (l.r === r && l.c) { var on = hot[[l.r, l.x].join()], lx = x + l.x * z, ly = y + Math.max(8, Math.min(192 * z - 3, (l.y - 32) * z)); K.t(l.c, lx, ly - 7, on ? 13 : 10.5, on ? (DS.tick >> 1 & 1 ? "#ffe23c" : "#ff5a5a") : "#fff", { a: "c", o: on ? "#a00020" : "#1a2050", ow: 3.4 }); } }); });
    var GL = goals(V, s); GL.forEach(function (o) { var q = L[o.r]; badge(o, q[0] + o.x * q[2], y0 + q[1] + Math.max(8, Math.min(192 * q[2] - 8, (o.y - 32) * q[2])), o.done ? 0.5 : 0.78); if (o.done) K.t("✓", q[0] + o.x * q[2] + 3, y0 + q[1] + Math.max(0, (o.y - 32) * q[2] - 10), 12, "#5aff8a", { o: "#0a4a2a", ow: 3 }); });
    if (h && h.s === s) { var q = L[h.r], mx = q[0] + h.x * q[2], my = y0 + q[1] + (h.y - 32) * q[2]; K.arrow(g, mx, my - 13 - (DS.tick >> 1 & 1) * 2, 1.57, 6, "#fff"); K.arrow(g, mx, my - 13 - (DS.tick >> 1 & 1) * 2, 1.57, 4.5, "#ff2a4a"); if (V.cur < 8) K.spr("f" + V.cur, mx, my, 0.7, { c: 1 }); }
    // めざす物
    var C = GL.filter(function (o) { return o.kind !== "heal"; }).concat([{ k: "home", kind: "home", n: "帰る", a: "" }]).slice(0, 9), w = 318 / C.length; C.forEach(function (o, i) { var x = 1 + i * w, on = P && h.s === s && (P.g.k === o.k); K.box(x + 1, 181, w - 2, 31, 5, on ? "#ffe23c" : o.done ? "#c8d8c8" : "#fff", on ? "#e0203a" : "#8a98c8", on ? 2.2 : 1.3); if (o.a) K.spr(o.a, x + w / 2, 191, 0.95, { c: 1, al: o.done ? 0.5 : 1 }); else K.t(o.kind === "home" ? "↩" : o.kind === "boss" ? "！" : "♥", x + w / 2, 183, 15, "#e0203a", { a: "c" }); K.t(o.done ? "✓" + o.n : o.n, x + w / 2, 200, 9.5, on ? "#a00020" : "#3a4880", { a: "c", w: w - 5 }); DS.hit("go:" + o.k, x, 179, w, 33); });
  }
  // ---- せかい ----
  function drawWorld(V) {
    var on = started(V), i; for (i = 0; i < 6; i++) {
      var x = 2 + (i % 3) * 106, y = 2 + (i / 3 | 0) * 62, w = ST[i].who, ok = on && got(V, w), me = on && inStage(V) && V.stage === i, k = 0; card(x, y, 104, 58, me ? "#ffe23c" : ok ? "#d8f8d8" : "#fff", me ? "#e0203a" : ok ? "#30a850" : "#4a80d8"); K.spr("s" + i, x + 4, y + 4, 0.78); K.t((i + 1) + " " + ST[i].n, x + 58, y + 3, 13, "#1a2050", { w: 44 }); face(w, x + 59, y + 19, 1.25, !ok); if (ok) K.t("✓", x + 82, y + 18, 20, "#20a040"); else K.t("まだ", x + 82, y + 25, 9.5, "#8a90a8", { w: 20 });
      goals(V, i).forEach(function (o) { if (/^(key|w\d|armor\d)$/.test(o.kind) && k < 3) { K.spr(o.a, x + 57 + k * 15.5, y + 41, 0.86, o.done ? null : { al: 0.28 }); k++; } }); DS.hit("wm:" + i, x, y, 104, 60);
    }
    ["armor1", "armor2", "armor4", "armor8"].forEach(function (k, i) { var x = 2 + (i & 1) * 159, y = 127 + (i >> 1) * 31, h = on && V.eqp >> i & 1, s = ["armor1", "armor2", "armor4", "armor8"].indexOf(k); card(x, y, 157, 28.5, h ? "#fff4c0" : "#fff", h ? "#e08a00" : "#a8b4d8"); K.spr(k, x + 5, y + 5, 1.15, h ? null : { al: 0.35 }); K.t(GEAR[k][0], x + 27, y + 3, 11.5, "#1a2050", { w: 62 }); K.t(h ? "持っている" : "面" + [6, 3, 4, 2][s], x + 151, y + 4, 10, h ? "#d06a00" : "#8a90a8", { a: "r", w: 56 }); K.p(GEAR[k][1], x + 27, y + 15.5, 126, 12, 9.5, "#4a5488", {}); });
    card(2, 189, 157, 23, on && V.viper ? "#fff4c0" : "#fff", "#a8b4d8"); K.spr("viper", 8, 192.5, 1, on && V.viper ? null : { al: 0.35 }); K.t("ビッグバイパー", 29, 195, 11.5, "#1a2050", { w: 120 }); card(161, 189, 157, 23, on && V.twin ? "#fff4c0" : "#fff", "#a8b4d8"); K.spr("twin", 167, 192.5, 1, on && V.twin ? null : { al: 0.35 }); K.t("ツインビー", 188, 195, 11.5, "#1a2050", { w: 120 });
  }
  // ---- きろく ----
  function time(n) { var s = Math.round(n / 10); return ((s / 60) | 0) + ":" + DS.pad(s % 60, 2, "0"); }
  function drawRecord(V) {
    var tot = 0, mx = 1, i; card(2, 2, 316, 210); K.t("使った 時間", 150, 7, 11, "#d0203a", { a: "c", w: 84 }); K.t("ダメージ", 225, 7, 11, "#d0203a", { a: "c", w: 54 }); K.t("やられた", 284, 7, 11, "#d0203a", { a: "c", w: 54 }); for (i = 0; i < 8; i++) { tot += save.use[i]; mx = Math.max(mx, save.use[i]); }
    for (i = 0; i < 8; i++) { var y = 22 + i * 20.5, cur = started(V) && V.cur === i; if (i & 1) K.box(6, y - 1, 308, 20, 4, "#eef2fc"); face(i, 11, y + 1, 1, !(started(V) && got(V, i))); K.t(CH[i].n, 32, y + 4, 12, cur ? "#d0203a" : "#1a2050", { w: 74 }); K.bar(112, y + 5, 52, 9, save.use[i] / mx, "#3a8af0", "#d8dff0"); K.t(time(save.use[i]), 198, y + 4, 12, "#1a2050", { a: "r", w: 32 }); K.t("" + save.dmg[i], 232, y + 4, 12.5, "#1a2050", { a: "r" }); K.t("" + save.down[i], 290, y + 4, 12.5, save.down[i] ? "#e0203a" : "#1a2050", { a: "r" }); }
    K.t("こうたい " + save.sw + "回", 12, 192, 12, "#3a4880", { w: 100 }); K.t("ぜんぶで " + time(tot), 120, 192, 12, "#3a4880", { w: 100 }); K.btn("reset", 230, 189, 82, 18, resetArm ? "もう一度で 消える" : "記録を 消す", resetArm ? "#e0301a" : "#8a98c8", "#fff", 10);
  }

  var resetArm = 0, TABV = [["たんけん", "f0"], ["ちず", "key"], ["せかい", "twin"], ["きろく", "ammo"]];
  DS.dbg = function () { var P = DS.V ? plan(DS.V) : null; return { pend: pend, msg: msg, last: save.last, sw: save.sw, use: save.use, dmg: save.dmg, down: save.down, goal: P && P.g.k, route: P && P.R.map(function (l) { return [l.r, l.x, l.y, l.t, l.to, l.tx, l.ty]; }) }; };
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) {
      var d = { mode: 0, base: 0, pause: 0, stage: 0, req: 0, two: 0, sel: 0, cur: 0, sel2: 0, got: 0, viper: 0, twin: 0, bl: 0, bh: 0, keys: 0, room: 255, page: 0, sx: 0, px: 0, py: 0, eqp: 0, wep: 0, wsel: 0, act: 0, bhp: 0, bty: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      for (var i = 0; i < 8; i++) if (!(("hp" + i) in V)) V["hp" + i] = 0;
      ["use", "dmg", "down"].forEach(function (k) { if (!save[k] || save[k].length !== 8) save[k] = [0, 0, 0, 0, 0, 0, 0, 0]; });
    },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; K.begin(); bg(); TABV[0][1] = "f" + (V.cur < 8 ? V.cur : 0); [drawWalk, drawMap, drawWorld, drawRecord][tab](V); K.tabs(TABV, tab, { bg: "#2a3a90", on: "#ffe23c", onT: "#a01030", off: "#5a78d8", offT: "#fff", line: "#fff" }); },
    tap: function (id) {
      var V = DS.V, c; if (!id) return; if (id !== "reset") resetArm = 0;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 1) big = -1; }
      else if (id.indexOf("ch:") === 0) switchTo(V, +id.slice(3));
      else if (id.indexOf("wd:") === 0) big = +id.slice(3);
      else if (id.indexOf("wm:") === 0) { big = +id.slice(3); tab = 1; }
      else if (id.indexOf("go:") === 0) { c = here(V); if (!c || big >= 0 && big !== c.s) return; goal = goal && goal.k === id.slice(3) ? null : { s: c.s, k: id.slice(3), kind: id === "go:home" ? "home" : "" }; }
      else if (id === "best") { c = started(V) ? healthiest(V) : -1; if (c < 0) say("こうたい できる 人が いない"); else switchTo(V, c); }
      else if (id === "last") { c = save.last; if (!started(V) || c < 0 || c === V.cur || !alive(V, c)) say("ひとつ 前の 人が いない"); else switchTo(V, c); }
      else if (id === "reset") { if (++resetArm >= 2) { save.use = [0, 0, 0, 0, 0, 0, 0, 0]; save.dmg = [0, 0, 0, 0, 0, 0, 0, 0]; save.down = [0, 0, 0, 0, 0, 0, 0, 0]; save.sw = 0; persist(); resetArm = 0; } }
    }
  });
})();
