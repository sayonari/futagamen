// 試験版：下画面をスマートフォンに出す（パソコン側）．「スマホを下画面に」を押したときに，はじめて読み込む．つなぎ方は p2p.js，スマホ側は phone.js．GPLv3
//   ・つなぐ相手は，画面で〔許す〕を押した1台だけ．許す前には，ゲームの名前も値も送らない．外のサーバーは使わない
//   ・送る物：下画面が受け取る値，記録（下画面のメモ），素材（使う人の ROM から作った絵・地図）．ROM のファイル，保存データ，ゲームの画面は送らない
//   ・受け取る物：下画面の口（window.emulink）で許している操作だけ．形・範囲・多さを調べ，外れた物は捨てる
//   ・下画面の置き場（パソコン／スマホ）は，つないだまま，ゲームを止めずに替えられる（U.here）
import { L } from "./lib.js"; import { Ticket, makeCert, hang, pack, unpack } from "./p2p.js"; import { draw } from "./qr.js";
const ja = () => L.set.lang !== "en", t = (a, b) => ja() ? a : b, Q = new URLSearchParams(location.search), VER = document.querySelector('meta[name="fg-version"]').content, dq = (l, s) => l.el.querySelector(s);
const BASE = (() => { const h = Q.get("host"), u = new URL("phone.html", location.href); u.search = u.hash = ""; if (h) try { const x = new URL(h); u.protocol = x.protocol; u.host = x.host; } catch (e) {} return u.href; })();      // host＝家の中での試し用に，QR の行き先だけを替える
const T0 = window.FGphoneTime || {}, RENEW = T0.renew || 75000, KEEP = T0.keep || 40000, GIVEUP = T0.giveup || 900000, SPARE = T0.spare || 45000, CHUNK = 16384;      // FGphoneTime は試験用
const U = { state: "off", here: true, tks: [], q: null, spare: [], old: [], seen: 0, n: 0, port: null, sent: {}, mem: [], first: true, on: false, away: false, cert: null, own: false, stat: { down: 0, up: 0, msgs: 0, drop: 0, skip: 0, bad: 0, file: 0, rtt: 0, relink: 0, open: 0, renew: 0 } };
let H = null, dlg = null;
window.FGphone = { stats: () => ({ ...U.stat, state: U.state, on: U.on, here: U.here, away: U.away, spare: U.spare.length, tickets: U.tks.length }), url: () => U.tks.length ? BASE + "#" + U.tks[U.tks.length - 1].text : "", U };
/** h = {dialog, bar() 入口の文を書き直す, say(文)}（main.js） */
export function init(h) { H = h; }
function paint() { FG.P.ph = { state: U.state, here: U.here && !U.away }; H.bar(); }

// ---- 画面 ----
const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "phone.css"; document.head.append(css);
const TAG = () => `<span class="trial">${t("試験版", "Beta")}</span>`, shutBox = () => { const l = dlg; dlg = null; if (l) l.close(); };
function open(cls, html, click, gone) { shutBox(); const l = dlg = H.dialog("msg phd " + cls, html, { click: (b) => click && click(b, l), onclose() { if (dlg === l) dlg = null; if (gone) gone(); } }); return l; }
/** 入口のボタン．遊んでいて，つながっているときは，押すたびに下画面の置き場を替える */
export function press(bar) { if (U.state === "on" && bar) return move(!U.here); if (U.state === "on" || U.state === "lost") return panelOf(); if (U.state === "ask") return; show(); }
function panelOf() {
  open("", `<h2>${t("スマホとつながっています", "Your phone is connected")}</h2><p>${t("下画面の置き場は，ゲームを止めずに替えられます．", "You can move the lower screen at any time without stopping the game.")}</p><div class="row"><button class="bt" data-f data-a="end">${t("つなぐのをやめる", "Disconnect")}</button><button class="bt pri" data-f data-first data-a="move">${U.here ? t("下画面をパソコンに戻す", "Move it to this computer") : t("下画面をスマホに移す", "Move it to the phone")}</button></div>`, (b) => { const a = b.dataset.a; shutBox(); if (a === "end") end(); else if (U.state === "on") move(!U.here); });
}
const li = (a) => a.map((x) => `<li>${x}</li>`).join("");
async function show() {
  drop(); const my = U.my = {}, l = open("phq", `<h2>${t("スマホを下画面に", "Use your phone as the lower screen")}${TAG()}</h2><div class="g"><div class="qb"><canvas class="phqr" aria-label="QR"></canvas></div><div><ol>${li([t("スマホを，このパソコンと<b>同じ Wi-Fi</b> につなぐ", "Put the phone on the <b>same Wi-Fi</b> as this computer"), t("スマホのカメラで QR を読み，出てきたページを開く", "Scan the QR with the phone camera and open the page"), t("両方に同じ番号が出たら，ここで〔許す〕を押す", "When both show the same number, press Allow here")])}</ol><p class="phst" role="status">${t("準備しています…", "Getting ready…")}</p><p class="small">${t("下画面の情報は，2台の間だけを暗号になって流れます．ほかのサーバーは通らず，外へは送りません．ROM のファイルも送りません．", "The lower screen data travels encrypted, directly between your two devices. It passes through no server and is never sent elsewhere. The ROM file is not sent.")}</p></div></div>
<details><summary data-f>${t("つながらないとき", "If it does not connect")}</summary><ul>${li([t("スマホが携帯の回線になっていませんか．Wi-Fi を入れ，パソコンと同じ名前の物につないでください．", "Is the phone on mobile data? Turn on Wi-Fi and join the same network as this computer."), t("来客用（ゲスト）の Wi-Fi や，学校・会社・ホテルの Wi-Fi は，端末どうしの通信を止めていることがあります．家の Wi-Fi か，スマホのテザリングにパソコンをつないで試してください．", "Guest, school, office and hotel Wi-Fi often block devices from talking to each other. Use your home Wi-Fi, or connect this computer to the phone’s hotspot."), t("パソコンのファイアウォールや VPN が止めていることもあります．VPN は切ってみてください．", "A firewall or a VPN on this computer can also block it. Try turning the VPN off.")])}</ul><p>${t("それでも届かないときは，マイクの使用を1回だけ許すと，このパソコンの家の中での番地を QR に入れられます（音は使わず，すぐ止めます）．", "If it still cannot reach, allow the microphone once so the QR can carry this computer’s local address. No sound is used and it stops at once.")}</p><button class="bt sm" data-f data-a="addr">${t("番地を入れた QR にする", "Put the address in the QR")}</button><p>${t("スマホに「返事の文字」が出たら，ここに貼り付けてください．", "If the phone shows a reply text, paste it here.")}</p><div class="rp"><input data-f aria-label="${t("返事の文字", "Reply text")}" autocomplete="off" spellcheck="false"><button class="bt sm" data-f data-a="reply">${t("入れる", "Enter")}</button></div>${window.BarcodeDetector && navigator.mediaDevices ? `<button class="bt sm" data-f data-a="cam">${t("返事の QR をカメラで読む", "Scan the reply QR with the camera")}</button>` : ""}</details>`,
    async (b) => { const a = b.dataset.a; if (a === "again") show(); else if (a === "reply") give(dq(l, "input").value); else if (a === "cam") camera(b); else if (a === "addr") try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((x) => x.stop()); show(); } catch (e) { st.textContent = t("マイクが許可されませんでした．", "The microphone was not allowed."); } }, () => { if (U.my === my && U.state === "wait") { drop(); U.state = "off"; paint(); } });
  const st = dq(l, ".phst"), cv = dq(l, ".phqr"), born = Date.now(), alive = () => U.my === my && U.state === "wait"; let hit = false; U.state = "wait"; paint(); if (/^(localhost|127\.)/.test(new URL(BASE).hostname)) st.insertAdjacentHTML("afterend", `<p class="phwarn">${t("いまの行き先は localhost なので，スマホからは開けません（試すときは &host= を付ける）．", "This address is localhost, so a phone cannot open it (add &host= for testing).")}</p>`);
  const more = (s) => { dq(l, "details").open = true; if (s) st.textContent = s; dq(l, ".rp").scrollIntoView({ block: "nearest" }); };
  /** QR を新しくする．前の QR も，読みかけの人のためにしばらく生かす */
  const renew = async () => {
    let k; try { U.cert = U.cert || await makeCert(); k = await Ticket.create({ cert: U.cert }); } catch (e) { console.warn("ticket", e); if (alive() && !U.tks.length) more(t("つなぐ準備ができませんでした．パソコンがネットワークにつながっているか，見てください．", "Could not get ready. Check that this computer is on a network.")); return; } if (!alive() || hit) return k.close();
    const was = U.tks.slice(); setTimeout(() => { if (!hit) { was.forEach((x) => { if (!x.first && !x.fpS) x.close(); }); U.tks = U.tks.filter((x) => !x.dead); } }, KEEP); U.tks.push(k); draw(cv, BASE + "#" + k.text); if (was.length) U.stat.renew++; else st.textContent = t("スマホで読むのを待っています", "Waiting for the phone"); if (!k.lanes.length) more(t("スマホで QR を読み，出てきた返事の文字を下の欄に入れてください．", "Scan the QR, then enter the reply shown on the phone below."));
    k.hit = () => { if (alive()) { hit = true; st.textContent = t("スマホが見つかりました．つないでいます…", "Phone found. Connecting…"); setTimeout(() => { if (alive() && hit) more(t("時間がかかっています．スマホに返事の文字が出ていたら，下の欄に入れてください．", "This is taking a while. If the phone shows a reply text, enter it below.")); }, 16000); } }; k.failed = () => { if (alive()) { hit = false; more(t("つながりませんでした．いまの QR を，もう一度読んでください．", "Could not connect. Please scan the current QR again.")); k.close(); renew(); } };
    k.opened.then((q) => { if (alive()) asked(q); else hang(q); }, (e) => { if (alive() && e.message !== "closed") { console.warn("link", e); k.failed(); } });
  };
  await renew(); while (alive()) { await new Promise((r) => setTimeout(r, RENEW)); if (!alive() || hit) continue; if (Date.now() - born > GIVEUP) { drop(); cv.classList.add("old"); st.innerHTML = `${t("しばらく使われなかったので，QR を止めました．", "The QR was stopped because nobody used it.")} <button class="bt sm" data-f data-a="again">${t("もう一度出す", "Show it again")}</button>`; break; } await renew(); }
  async function give(s) { for (const k of U.tks.slice().reverse()) try { if (await k.reply(s)) { hit = true; st.textContent = t("返事を受け取りました．つないでいます…", "Got the reply. Connecting…"); return true; } } catch (e) {} st.textContent = t("この文字では，つなげませんでした．いまの QR をもう一度読んでください．", "That text did not work. Please scan the current QR again."); return false; }
  async function camera(bt) { let s; try { s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280 } }); } catch (e) { st.textContent = t("カメラが許可されませんでした．", "The camera was not allowed."); return; } const v = document.createElement("video"); v.className = "phcam"; v.muted = true; v.playsInline = true; v.srcObject = s; bt.after(v); try { await v.play(); const d = new BarcodeDetector({ formats: ["qr_code"] }); for (let ok = false; v.isConnected && alive() && !ok;) { for (const r of await d.detect(v).catch(() => [])) if (/^[\w-]{50,400}$/.test(r.rawValue)) ok = await give(r.rawValue); await new Promise((r) => setTimeout(r, 200)); } } catch (e) { console.warn("camera", e); } s.getTracks().forEach((x) => x.stop()); v.remove(); }
}
const NAME = { iphone: "iPhone", ipad: "iPad", android: "Android", mac: "Mac", windows: "Windows", other: "" };
/** つながったが，まだ何も許していない状態 */
function asked(q) {
  drop(q); U.q = q; U.state = "ask"; U.own = false; paint(); wire(q, false); let yes = false; const l = open("pha", `<h2>${t("このスマホを下画面にしますか", "Use this phone as the lower screen?")}</h2><p class="phnum">${q.num}</p><p class="phdev"></p><p>${t("スマホにも同じ番号が出ていれば，あなたのスマホです．", "If the phone shows the same number, it is yours.")}</p><div class="row"><button class="bt" data-f data-a="no">${t("断る", "Refuse")}</button><button class="bt pri phok" data-f data-first data-a="yes">${t("許す", "Allow")}</button></div>`, (b) => { yes = b.dataset.a === "yes"; shutBox(); }, () => { if (U.q !== q || U.state !== "ask") return; if (yes) allow(q); else end(); }); q.dev = (d) => { dq(l, ".phdev").textContent = NAME[d] || ""; };
}

// ---- つなぐ・切る・移す ----
function drop(but) { U.tks.forEach((k) => { if (!but || k.main.pc !== but.pc) k.close(); }); U.tks = []; }
const hello = (o) => send({ t: "ok", ver: VER, lang: ja() ? "ja" : "en", ...o });
function allow(q) { q.allowed = true; U.state = "on"; U.on = U.here = true; U.away = false; hello(); idle(); FG.phone(face); paint(); H.say(FG.P.g ? t("下画面をスマホに出しました", "The lower screen is on your phone") : t("つながりました．ゲームを始めると，スマホに下画面が出ます", "Connected. Start a game and its lower screen appears on the phone")); spares(); }
function idle() { if (!U.meta) send({ t: "idle", here: U.here, play: !!FG.P.g, lang: ja() ? "ja" : "en" }); }
/** 下画面の置き場を替える．スマホから戻すときは，下画面のメモを受け取ってから開く */
async function move(here) { if (!U.on || U.here === here || U.moving) return; U.moving = true; try { U.here = here; if (!here && U.meta && U.state === "on") { const m = U.meta; await new Promise((ok) => { U.gone = ok; send({ t: "shut", n: m.n }); setTimeout(ok, 600); }); U.gone = null; } if (!U.on) return; if (!U.away) FG.phone(here ? face : null); idle(); paint(); H.say(here ? t("下画面をスマホに移しました", "Moved to the phone") : t("下画面をパソコンに戻しました．スマホとは，つながったままです", "Moved to this computer. The phone stays connected")); } finally { U.moving = false; } }
/** つなぎ直しの券を，いつも2枚渡しておく（許したスマホの証明書でしか使えない）．名前の告知が2分で忘れられるので，古い方から新しい物に替える */
async function spares() {
  const q = U.q; if (!U.on || U.own || U.making || U.state !== "on") return; U.making = true; try { while (U.on && U.q === q && !U.own && (U.spare.length < 2 || Date.now() - U.spare[1].born > SPARE)) { let k; try { k = await Ticket.create({ cert: U.cert, known: q.fpS }); } catch (e) { return; } if (!U.on || U.q !== q || k.own) { k.close(); if (k.own) U.own = true; return; } U.spare.push(k); k.opened.then((q) => adopt(k, q), () => { U.spare = U.spare.filter((x) => x !== k); U.old = U.old.filter((x) => x !== k); }); while (U.spare.length > 2) U.old.push(U.spare.shift()); while (U.old.length > 2) U.old.shift().close(); }
    if (U.spare.length) send({ t: "spare", list: U.spare.map((k) => k.text) }); } finally { U.making = false; }
}
function adopt(k, q) { U.spare = U.spare.filter((x) => x !== k); if (!U.on) return hang(q); const old = U.q; U.q = q; if (old) { old.live.onmessage = null; old.pc.onconnectionstatechange = null; hang(old); } wire(q, true); U.stat.relink++; U.state = "on"; hello({ again: true }); const away = U.away; U.away = false; if (!U.here) idle(); else if (away) { FG.phone(face); H.say(t("スマホがつながり直しました", "The phone is back")); } else if (FG.P.g) face.open(); if (U.here) idle(); paint(); spares(); }
function wire(q, ok) { U.seen = Date.now(); q.allowed = ok; q.live.onmessage = (e) => got(q, e.data); q.file.bufferedAmountLowThreshold = CHUNK * 8; q.pc.onconnectionstatechange = () => { if (U.q !== q || !/failed|closed/.test(q.pc.connectionState)) return; U.seen = 0; if (U.state === "ask") { shutBox(); end(); } }; }
function end(quiet) { const q = U.q; send({ t: "bye" }); U.q = null; U.on = U.away = false; [...U.spare, ...U.old].forEach((k) => k.close()); U.spare = []; U.old = []; U.state = "off"; if (FG.P.phone) FG.phone(null); U.meta = null; paint(); if (q) setTimeout(() => hang(q), 200); if (q && q.allowed && !quiet) H.say(t("スマホとのつながりを終えました", "The phone is disconnected")); }
setInterval(() => {      // 切れたかを見る：1秒ごとの便りが 3.5 秒来なければ，つなぎ直しを待つ．10 秒で下画面をパソコンに戻し，3 分であきらめる
  if (!U.on) return; const d = Date.now() - U.seen; if (d > 3500 && U.state === "on") { U.state = "lost"; U.lostAt = Date.now(); if (U.port) U.port.postMessage({ pad: 0 }); paint(); } else if (d < 2000 && U.state === "lost") { U.state = "on"; if (U.away) { U.away = false; if (U.here) FG.phone(face); } paint(); }
  const x = Date.now() - U.lostAt; if (U.state === "lost" && !U.away && x > (U.own ? 4000 : 10000)) { U.away = true; if (U.here) { FG.phone(null); H.say(t("スマホとの通信が切れたので，下画面をパソコンに戻しました", "The phone dropped out, so the lower screen is back on this computer")); } paint(); } if (U.state === "lost" && x > (U.own ? 6000 : 180000)) return end(true); if (U.state === "on") spares();
}, 500);

// ---- 送る ----
function send(o, bins) { const q = U.q; if (!q || q.live.readyState !== "open") return false; const b = pack(o, bins); try { q.live.send(b); } catch (e) { return false; } U.stat.down += b.length; U.stat.msgs++; return true; }
const face = {
  open() { const g = FG.P.g; if (!g) return; this.shut(); const m = FG.meta(), gen = !m.any && !!g.builds; U.meta = { ...m, n: ++U.n, id: g.id, sys: g.sys, title: g.title, titleEn: g.titleEn || g.title, key: gen ? FutaGen.buildKey(g, g.crc) : "" }; send({ t: "open", ...U.meta }); },
  shut() { if (U.port) { U.port.onmessage = null; U.port.close(); U.port = null; } if (U.meta) { const m = U.meta; U.past = { n: m.n, ses: m.ses, dir: FG.P.dir }; U.meta = null; send({ t: "shut", n: m.n }); setTimeout(() => { if (U.on) idle(); }, 50); } },
};
function plug() { if (U.port) U.port.close(); U.sent = {}; U.mem = []; U.first = true; const p = U.port = FG.panelPort(); p.onmessage = (e) => { if (U.port === p) down(e.data); }; U.stat.open = Date.now(); }
const eq = (a, b) => { if (a === b) return true; if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
/** 値の便：前に送った物と違う所だけを送る．詰まっているときは1回とばす（次の便に，とばした分の違いも入る） */
function down(d) {
  if (d.rd) return send({ t: "rd", id: d.rd }, [d.b]); if (d.am) return send({ t: "am", full: d.full ? 1 : 0 }, [d.am]); if (!d.v) return; if (d.first) U.first = true; if (!U.q || U.q.live.bufferedAmount > 131072) { U.stat.skip++; return; }
  const v = {}, a = [], bins = [], f = U.first; if (f) { U.sent = {}; U.mem = []; } for (const k in d.v) { const x = d.v[k]; if (!f && eq(U.sent[k], x)) continue; if (Array.isArray(x)) { a.push(k); bins.push(Uint8Array.from(x)); } else v[k] = x; } U.sent = d.v;
  const m = []; (d.mem || []).forEach(([at, b]) => { const o = U.mem.find((x) => x[0] === at && x[1].length === b.length); if (!o) { m.push([at, b.length, 0]); bins.push(b); return; } for (let i = 0; i < b.length; i += 64) { let e = i, far = i; while (e < b.length) { let c = false; for (let j = e; j < Math.min(b.length, e + 64); j++) if (b[j] !== o[1][j]) { c = true; break; } if (!c) break; e += 64; far = Math.min(e, b.length); } if (far > i) { m.push([at, b.length, i]); bins.push(b.slice(i, far)); i = far - 64 + (far % 64 ? 64 - far % 64 : 0); } } });
  if (bins.length > 32) { m.length = 0; bins.length = a.length; (d.mem || []).forEach(([at, b]) => { m.push([at, b.length, 0]); bins.push(b); }); } U.mem = d.mem || []; if (send({ t: "v", v, a, m, first: f ? 1 : 0 }, bins)) U.first = false;
}
/** 素材（assets/ の中だけ）を送る．中身は使う人の ROM から作った物で，外には出ない */
async function files(n) {
  const m = U.meta, q = U.q; if (!m || !m.key || m.n !== n) return; const c = await caches.open(FutaGen.NAME), mark = (await FutaGen.listGen()).find((x) => x.id === m.id && x.key === m.key); if (!mark) return send({ t: "nogen", n }); const list = [], body = [];
  for (const p of mark.files) { if (!/^assets\/[\w./-]+\.(png|jpg|js|json|txt|css|wav|bin)$/.test(p) || p.includes("..")) continue; const r = await c.match(FutaGen.url(m.id, p)); if (!r) return send({ t: "nogen", n }); const b = await r.arrayBuffer(); list.push([p, b.byteLength]); body.push(b); }
  if (!send({ t: "gen", n, id: m.id, key: m.key, list })) return; for (const b of body) for (let i = 0; i < b.byteLength; i += CHUNK) { if (U.q !== q || q.file.readyState !== "open") return; if (q.file.bufferedAmount > CHUNK * 32) await new Promise((ok) => { q.file.onbufferedamountlow = ok; setTimeout(ok, 3000); }); try { q.file.send(b.slice(i, i + CHUNK)); } catch (e) { return; } U.stat.file += Math.min(CHUNK, b.byteLength - i); }
}

// ---- 受け取る ----
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, nes = () => FG.P.g && FG.P.g.sys === "nes", top = () => nes() ? 0x1FFFF : 0xFFFFFFFF; let bank = 400, bankAt = 0, vol = 0, volAt = 0;
/** 下画面の口（link.js の emulink）にある操作だけを通す．通した形を作り直して返し，外れた物は null */
export function permit(d) {
  if (!d || typeof d !== "object") return null; const k = Object.keys(d); if (k.length !== 1) return null; const x = d[k[0]], T = top();
  switch (k[0]) {
    case "w": return Array.isArray(x) && x.length > 0 && x.length <= 4096 && x.every((w) => Array.isArray(w) && w.length === 2 && int(w[0], 0, T) && int(w[1], 0, 255)) ? { w: x.map((w) => [w[0], w[1]]) } : null;
    case "press": return Array.isArray(x) && x.length === 2 && int(x[0], 0, 0xFFF) && int(x[1], 0, 600) ? { press: [x[0], x[1]] } : null;
    case "pad": return int(x, 0, 0xFFF) ? { pad: x } : null;
    case "subs": return Array.isArray(x) && x.length <= 16 && x.every((s) => Array.isArray(s) && s.length === 2 && int(s[0], 0, T) && int(s[1], 1, 0x4000)) && x.reduce((n, s) => n + s[1], 0) <= 0x10000 ? { subs: x.map((s) => [s[0], s[1]]) } : null;
    case "rd": { if (!(Array.isArray(x) && x.length === 3 && int(x[0], 1, 2 ** 31) && int(x[1], 0, T) && int(x[2], 1, 0x20000))) return null; const n = Date.now(); if (n - volAt > 60000) { vol = 0; volAt = n; } vol += x[2]; return vol > 16 << 20 ? null : { rd: [x[0], x[1], x[2]] }; }
    case "am": return x === 0 || x === 1 ? { am: x } : null;
    case "do": return Array.isArray(x) && x.length === 2 && int(x[0], 0, 255) && int(x[1], -1, 2 ** 31) ? { do: [x[0], x[1]] } : null;
  } return null;
}
function got(q, data) {
  if (U.q !== q) return; const now = Date.now(), size = data.byteLength || 0; bank = Math.min(400, bank + (now - bankAt) * .4); bankAt = now; if (bank < 1 || size > 1 << 20) { U.stat.drop++; return; } bank--; U.stat.up += size; let o; try { [o] = unpack(data); } catch (e) { U.stat.bad++; return; }
  if (o.t === "dev") { if (o.own) U.own = true; if (q.dev && typeof o.d === "string") q.dev(o.d); return; } if (!q.allowed) return;      // 許すまでは，機種の名前のほかは何も聞かない
  U.seen = now; if (o.t === "ping") return void send({ t: "pong", at: +o.at || 0, rtt: U.stat.rtt = int(o.rtt, 0, 60000) ? o.rtt : 0 }); if (o.t === "bye") return end(); if (o.t === "move") return void move(o.here === true); if (o.t === "rec") return notes(o); if (o.t === "gone") { if (U.gone) U.gone(); return; } const m = U.meta; if (!m || o.n !== m.n) return;
  if (o.t === "p") { const d = permit(o.d); if (!d) U.stat.bad++; else if (U.port) U.port.postMessage(d); }
  else if (o.t === "ready") plug(); else if (o.t === "need") files(m.n).catch((e) => console.warn("files", e)); else if (o.t === "any") { if (!FG.P.any) { if (nes()) FG.mapOn(); FG.P.any = true; face.open(); } }
  else U.stat.bad++;
}
/** 下画面のメモ．閉じたあとに届いた分も，そのゲームの物としてしまう */
function notes(o) {
  const r = o.r, m = U.meta && U.meta.n === o.n ? { ses: U.meta.ses, dir: FG.P.dir } : U.past && U.past.n === o.n ? U.past : null; if (!m) return; if (!r || typeof r !== "object" || Array.isArray(r) || Object.keys(r).length > 500 || !Object.values(r).every((x) => typeof x === "string")) { U.stat.bad++; return; }
  const P = FG.P; if (P.g && P.ses === m.ses) { for (const k in P.rec) delete P.rec[k]; for (const k of Object.keys(r)) P.rec[k] = r[k]; FG.recChanged(P.ses); } else FG.recLate(m.dir, r);
}
addEventListener("pagehide", () => { if (U.q) send({ t: "bye" }); });
