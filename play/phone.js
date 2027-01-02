// 試験版：スマートフォンを下画面にする（スマホ側）．パソコンの QR から phone.html#〈券〉 で開く．GPLv3
//   下画面のプログラムは，この端末が公開元から読んだ物をそのまま使う．パソコンからは，値・記録・素材（絵と，値だけの表）しか受け取らない
//   link.js から見ると，ここが「親の窓」（window.FG）．Worker への口の代わりに，パソコンへの通信につながった MessagePort を渡す
import { hang, join, makeCert, pack, readTicket, unpack } from "./p2p.js"; import { draw } from "./qr.js";
const $ = (x) => document.getElementById(x); let en = !(navigator.language || "ja").startsWith("ja"); const t = (a, b) => en ? b : a;
const X = { q: null, ok: false, meta: null, frame: null, met: null, port: null, V: {}, mem: [], firstV: true, spare: [], cert: null, seen: 0, rtt: 0, gen: null, busy: false, over: false, recT: 0 }; window.FGphone = { X, stats: () => ({ rtt: X.rtt, ok: X.ok, id: X.meta && X.meta.id, any: X.meta && X.meta.any, vals: X.V._frame || 0, marks: X.marks }) }; X.marks = { start: performance.now() }; const mark = (k) => { X.marks[k] = X.marks[k] || performance.now(); };

// ---- 画面の文 ----
function say(h, p, more) { const s = $("say"); s.replaceChildren(); if (!h) { s.hidden = true; return; } s.hidden = false; const a = document.createElement("h1"); a.textContent = h; s.append(a); for (const x of [].concat(p || [])) { const e = document.createElement("p"); e.textContent = x; s.append(e); } if (more) s.append(...more); }
const node = (tag, cls, tx) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tx) e.textContent = tx; return e; }, press = (tx, f, cls = "bt") => { const b = node("button", cls, tx); b.onclick = f; return b; }, net = (s) => { $("net").hidden = !s; $("net").textContent = s || ""; document.body.classList.toggle("cut", !!s); };
/** 下（横向きでは左）の細い帯：終わる・パソコンへ・画面いっぱい */
function strip() { const f = $("full"), e = $("end"), m = $("move"), w = X.ok && !X.over; $("strip").hidden = !w; e.textContent = t("終わる", "End"); m.textContent = t("パソコンへ", "To computer"); m.hidden = !X.frame; f.textContent = t("全画面", "Full screen"); f.hidden = !document.documentElement.requestFullscreen || !!document.fullscreenElement; }
$("full").onclick = () => document.documentElement.requestFullscreen().catch(() => {}); document.addEventListener("fullscreenchange", strip); $("move").onclick = () => send({ t: "move", here: false });
$("end").onclick = () => { const s = $("quit"); s.replaceChildren(node("h1", "", t("スマホの下画面を終わりますか", "Stop using this phone?")), node("p", "", t("ゲームはそのまま続き，下画面はパソコンに戻ります．", "The game keeps running and the lower screen goes back to the computer.")), press(t("終わる", "End"), () => { s.hidden = true; send({ t: "bye" }); shut(); setTimeout(() => finish(t("終わりました", "Finished"), t("この画面は閉じてかまいません．", "You can close this page.")), 250); }, "bt pri"), press(t("つづける", "Keep playing"), () => { s.hidden = true; })); s.hidden = false; };

// ---- つなぎ直しの控え：画面を読み直しても（iPhone は裏の画面を捨てることがある）戻れるよう，証明書と券をこの端末の中に置く ----
const db = (f) => new Promise((ok) => { let r; try { r = indexedDB.open("futagamen-phone", 1); } catch (e) { return ok(null); } r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onerror = () => ok(null); r.onsuccess = () => { try { const x = r.result.transaction("kv", "readwrite"), q = f(x.objectStore("kv")); x.oncomplete = () => { ok(q && q.result); r.result.close(); }; x.onabort = x.onerror = () => ok(null); } catch (e) { ok(null); r.result.close(); } }; });
const keep = () => db((s) => s.put({ cert: X.cert, spare: X.spare, time: Date.now() }, "back")), forget = () => db((s) => s.delete("back"));

// ---- つなぐ ----
const DEV = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? "iphone" : /iPad/.test(u) || /Macintosh/.test(u) && navigator.maxTouchPoints > 1 ? "ipad" : /Android/.test(u) ? "android" : /Macintosh/.test(u) ? "mac" : /Windows/.test(u) ? "windows" : "other"; };
async function first(ticket) {
  X.cert = await makeCert(); let near = false, reply = "", slow = 0; const wait = () => say(t("パソコンにつないでいます…", "Connecting to the computer…"), t("このまま少しお待ちください．", "One moment.")); wait();
  const help = () => { const own = join.log && join.log.own, c = node("canvas"), k = node("code", "", reply), b = press(t("返事の文字をコピー", "Copy the reply"), () => navigator.clipboard && navigator.clipboard.writeText(reply).then(() => { b.textContent = t("コピーしました", "Copied"); }).catch(() => {}));
    if (near || quiet || own) { if (!reply) return; draw(c, reply, 5); return say(t("あと一歩です", "Almost there"), t("パソコンの「つながらないとき」を開き，下の返事の文字を入れてください（メールやメモで送るか，QR をパソコンのカメラに見せます）．", "On the computer, open “If it does not connect” and enter this reply (send it to yourself, or show the QR to the computer’s camera)."), [k, b, c]); }
    say(t("パソコンに届きません", "Cannot reach the computer"), [t("1. スマホの Wi-Fi は入っていますか．携帯の回線では，つながりません．パソコンと同じ名前の Wi-Fi を選んでください．", "1. Is Wi-Fi on? It does not work over mobile data. Join the same network as the computer."), t("2. パソコンに出ている QR を，もう一度カメラで読んでください（QR はときどき新しくなります）．", "2. Scan the QR on the computer again (it is renewed from time to time)."), t("3. 来客用の Wi-Fi や，学校・会社・ホテルの Wi-Fi では，端末どうしの通信が止められていることがあります．家の Wi-Fi か，このスマホのテザリングで試してください．", "3. Guest, school, office and hotel Wi-Fi often block devices from talking to each other. Use home Wi-Fi or this phone’s hotspot.")]); };
  let quiet = false; try { quiet = !readTicket(ticket).lanes; } catch (e) {} slow = setTimeout(help, quiet ? 1500 : 12000); let q; try { q = await join(ticket, { cert: X.cert, timeout: 170000, step: (k, v) => { if (k === "reach") { near = true; mark("reach"); } if (k === "replyText") { reply = v; if (join.log.own) { clearTimeout(slow); slow = setTimeout(help, 1200); } } } }); } catch (e) { clearTimeout(slow); console.warn("join", e); X.fail = e.message; return say(t("つながりませんでした", "Could not connect"), [t("パソコンに出ている QR を，もう一度カメラで読んでください．1つの QR は1回しか使えません．", "Scan the QR on the computer again. Each QR works only once."), t("スマホとパソコンが同じ Wi-Fi かも，見てください．", "Also check that both are on the same Wi-Fi.")]); } clearTimeout(slow);
  mark("link"); X.own = !!join.log.own; X.num = q.num; wire(q); const n = node("p", "phnum", q.num); say(t("パソコンで〔許す〕を押してください", "Press Allow on the computer"), t("パソコンに，これと同じ番号が出ています．", "The computer shows this same number."), [n]);
}
function wire(q) {
  const old = X.q; X.q = q; X.seen = Date.now(); if (old && old !== q) { old.live.onmessage = old.file.onmessage = null; hang(old); } q.live.onmessage = (e) => { if (X.q !== q) return; let m; try { m = unpack(e.data); } catch (x) { return; } X.seen = Date.now(); try { hear(m[0], m[1]); } catch (x) { console.warn("hear", m[0].t, x); } }; q.file.onmessage = (e) => { if (X.q === q) chunk(e.data); }; send({ t: "dev", d: DEV(), own: !!X.own });
}
function send(o) { const q = X.q; if (!q || q.live.readyState !== "open") return; try { q.live.send(pack(o)); } catch (e) {} }
/** 切れたら，前もってもらった券でつなぎ直す．人の手は要らない */
async function again() {
  if (X.busy || X.over) return; if (!X.spare.length) { net(t("切れました", "Disconnected")); if (Date.now() - X.seen > 7000) lost(); return; } X.busy = true; const t0 = performance.now(); net(t("つなぎ直しています…", "Reconnecting…")); for (let i = 0; !X.over && i < 24; i++) { const s = X.spare[i % X.spare.length]; try { const q = await join(s, { cert: X.cert, timeout: 7000 }); X.spare = X.spare.filter((x) => x !== s); wire(q); X.relinkMs = Math.round(performance.now() - t0); net(""); X.busy = false; return; } catch (e) { if (X.q && Date.now() - X.seen < 1500) { net(""); X.busy = false; return; } await new Promise((r) => setTimeout(r, 400)); } } X.busy = false; if (!X.over) lost();
}
const lost = () => finish(t("切れました", "Disconnected"), [t("ゲームはパソコンで続いています．", "The game is still running on the computer."), t("もう一度使うときは，パソコンで「スマホを下画面に」を押し，QR をカメラで読んでください．", "To use this phone again, choose “Phone as lower screen” on the computer and scan the QR.")]);
function finish(h, p) { X.over = true; X.ok = false; shut(); net(""); if (X.q) hang(X.q); X.q = null; if (lock) lock.release().catch(() => {}); forget(); wipe(); say(h, p); strip(); }
setInterval(() => { if (!X.ok || X.over) return; send({ t: "ping", at: Math.round(performance.now()), rtt: Math.round(X.rtt) }); if (Date.now() - X.seen > 3500 || X.q && /failed|closed/.test(X.q.pc.connectionState)) again(); }, 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && X.ok) { awake(); X.seen = Math.max(X.seen, Date.now() - 2500); } });
let lock = null; async function awake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request("screen"); lock.onrelease = () => lock = null; } } catch (e) {} }

// ---- パソコンから聞く ----
function hear(o, bins) {
  switch (o.t) {
    case "ok": X.ok = true; mark("ok"); en = o.lang === "en"; awake(); strip(); net(""); swReady.then(async (on) => { if (on && await (await fetch("t/-/check", { cache: "no-store" })).text() !== o.ver) stale(); }).catch(() => {}); break;
    case "spare": if (Array.isArray(o.list)) { X.spare = o.list.filter((s) => typeof s === "string" && s.length < 600).slice(0, 2); keep(); } break;
    case "pong": X.rtt = performance.now() - o.at; break;
    case "idle": en = o.lang === "en"; shut(); o.here === false ? say(t("下画面はパソコンに出ています", "The lower screen is on the computer"), t("つながったままです．いつでも，こちらに移せます．", "Still connected. You can move it here at any time."), [press(t("こちらに移す", "Move it here"), () => send({ t: "move", here: true }), "bt pri")]) : say(t("つながっています", "Connected"), t("パソコンでゲームを始めると，ここに下画面が出ます．", "Start a game on the computer and its lower screen appears here.")); strip(); break;
    case "open": open(o); break; case "shut": shut(); send({ t: "gone", n: o.n }); break; case "bye": finish(t("終わりました", "Finished"), t("この画面は閉じてかまいません．", "You can close this page.")); break;
    case "nogen": if (X.meta && o.n === X.meta.n) send({ t: "any", n: o.n }); break; case "gen": if (X.meta && o.n === X.meta.n) take(o); break;
    case "v": values(o, bins); break; case "rd": if (X.port && bins[0]) X.port.postMessage({ rd: o.id, b: bins[0] }); break; case "am": if (X.port && bins[0]) X.port.postMessage({ am: bins[0], full: !!o.full }); break;
  }
}
/** 違いだけで届く値を，全部そろった形に戻して下画面へ渡す */
function values(o, bins) {
  if (!X.port) return; let i = 0; if (o.first) { X.V = {}; X.mem = []; } Object.assign(X.V, o.v); for (const k of o.a) X.V[k] = Array.from(bins[i++]); for (const [at, len, off] of o.m) { const b = bins[i++]; let m = X.mem.find((x) => x[0] === at && x[1].length === len); if (!m) { if (len > 0x10000) return; X.mem.push(m = [at, new Uint8Array(len)]); } if (off + b.length <= len) m[1].set(b, off); }
  mark("value"); X.port.postMessage({ v: { ...X.V }, first: !!o.first, mem: X.mem });
}
const meta = (o) => typeof o.id === "string" && /^[\w-]{1,80}$/.test(o.id) && /^(nes|sfc|gb)$/.test(o.sys) && Number.isInteger(o.n) && typeof o.key === "string";
async function open(o) {
  shut(); if (!meta(o)) return; en = o.lang === "en"; const rec = Object.assign(Object.create(null), o.rec), m = X.meta = { ...o, rec }; if (!m.key) return panel(m); say(en ? m.titleEn : m.title, t("下画面の用意をしています…", "Preparing the lower screen…"));
  if (!await swReady) return send({ t: "any", n: m.n }); if (X.meta !== m) return; if (await FutaGen.hasGen("link_" + m.id, m.key)) panel(m); else send({ t: "need", n: m.n });
}
function panel(m) {
  if (X.meta !== m) return; const f = X.frame = document.createElement("iframe"); X.met = null; f.title = t("下画面", "Lower screen"); f.src = m.any ? (m.sys === "nes" ? "ui/any.html?id=" : "ui/sys.html?id=") + encodeURIComponent(m.id) : (m.key ? "t/link_" : "packs/") + m.id + "/index.html"; f.onload = () => { if (X.frame === f && !X.met) { if (!m.any) send({ t: "any", n: m.n }); } else mark("panel"); }; $("pbox").replaceChildren(f); say(""); strip();
}
function shut() { const f = X.frame; X.frame = null; X.gen = null; if (f) { try { if (f.contentWindow.onGameClosed) f.contentWindow.onGameClosed(); } catch (e) {} f.remove(); saveRec(); } if (X.port) X.port.close(); X.port = null; X.meta = null; }
function saveRec() { clearTimeout(X.recT); X.recT = 0; if (X.meta && X.meta.dirty) { X.meta.dirty = false; send({ t: "rec", n: X.meta.n, r: X.meta.rec }); } }
window.FG = {
  win: window, hello(w) { const m = X.meta; if (!X.frame || X.frame.contentWindow !== w || !m) return null; X.met = w; const c = new MessageChannel(); X.port = c.port1; c.port1.onmessage = (e) => { if (X.port === c.port1) { send({ t: "p", n: m.n, d: e.data }); } }; setTimeout(() => { w.postMessage({ fgPort: c.port2 }, location.origin, [c.port2]); send({ t: "ready", n: m.n }); }, 0); return { ses: m.ses, rec: m.rec, any: m.any, map: m.map, info: m.info, lang: m.lang }; },
  recChanged(ses) { const m = X.meta; if (!m || m.ses !== ses) return; m.dirty = true; if (!X.recT) X.recT = setTimeout(saveRec, 800); }, key: () => false, blur() {}, wake() { awake(); }, buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(Math.max(1, Math.min(300, ms | 0))); } catch (e) {} },
};

// ---- 素材 ----
const EXT = /^assets\/[\w./-]+\.(png|jpg|js|json|txt|css|wav|bin)$/;
function take(o) { let sum = 0; const m = X.meta, l = o.list; if (o.id !== m.id || o.key !== m.key || !Array.isArray(l) || l.length > 1000 || !l.every((x) => Array.isArray(x) && typeof x[0] === "string" && EXT.test(x[0]) && !x[0].includes("..") && Number.isInteger(x[1]) && x[1] >= 0 && (sum += x[1]) <= 64 << 20)) return send({ t: "any", n: m.n }); X.gen = { m, l, i: 0, buf: new Uint8Array(l[0] ? l[0][1] : 0), at: 0, out: {}, sum }; step(); }
function chunk(d) { const g = X.gen; if (!g || !(d instanceof ArrayBuffer)) return; const b = new Uint8Array(d); if (g.i >= g.l.length || g.at + b.length > g.buf.length) { X.gen = null; return send({ t: "any", n: g.m.n }); } g.buf.set(b, g.at); g.at += b.length; step(); }
async function step() {
  const g = X.gen; while (g.i < g.l.length && g.at === g.buf.length) { g.out[g.l[g.i][0]] = g.buf; g.i++; g.at = 0; if (g.i < g.l.length) g.buf = new Uint8Array(g.l[g.i][1]); } if (g.i < g.l.length) return; X.gen = null; X.genBytes = g.sum;
  const ng = Object.entries(g.out).filter(([p, b]) => !clean(p, b)).map((x) => x[0]); if (ng.length) { console.warn("受け取れない素材", ng); return send({ t: "any", n: g.m.n }); } try { await FutaGen.putGen("link_" + g.m.id, g.m.key, g.out); } catch (e) { console.warn(e); return send({ t: "any", n: g.m.n }); } mark("files"); panel(g.m);
}
/** 絵は頭の印，文字は形を調べる．.js は「大文字の名前 = 値」だけの表に限る（関数の呼び出しになる記号が1つでもあれば断る） */
function clean(p, b) {
  const x = p.slice(p.lastIndexOf(".") + 1); if (x === "png") return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47; if (x === "jpg") return b[0] === 0xFF && b[1] === 0xD8; if (x === "wav") return b[0] === 0x52 && b[1] === 0x49; if (x === "bin") return true; let s; try { s = new TextDecoder("utf-8", { fatal: true }).decode(b); } catch (e) { return false; }
  if (x === "json") try { JSON.parse(s); return true; } catch (e) { return false; } return x === "js" ? dataOnly(s) : true;
}
export function dataOnly(s) {
  const r = s.replace(/"(?:[^"\\\n]|\\[^\n])*"|'(?:[^'\\\n]|\\[^\n])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) => m[0] === "/" ? " " : "0"); if (/[`()\\'"]|=>|\.\.\.|\/|\+\+|--/.test(r)) return false;
  const u = r.replace(/(^|;|\n)\s*(?:(?:window|self)\.|var\s+|const\s+|let\s+)?[A-Z][A-Z0-9_]*\s*=(?!=)/g, "$1").replace(/([{,]\s*)[A-Za-z_$][\w$]*\s*:/g, "$1"); return !/=/.test(u) && !/[A-Za-z_$]/.test(u.replace(/\b(true|false|null)\b/g, "0").replace(/\b0x[0-9a-f]+\b/gi, "0").replace(/\b[\d.]+e[+-]?\d+\b/gi, "0"));
}
window.FGphone.dataOnly = dataOnly;
/** 借りた素材は，終わったら消す */
async function wipe() { if (window.caches) try { for (const g of await FutaGen.listGen()) if (g.id.startsWith("link_")) await FutaGen.removeGen(g.id, true); } catch (e) {} }

// ---- 始まり ----
const swReady = (async () => { const C = navigator.serviceWorker; if (!C || !window.caches) return false; try { const had = await C.getRegistration(), r = had && had.active && !/[?&]phone/.test(had.active.scriptURL) ? had : await C.register("sw.js?phone=1", { updateViaCache: "none" }); X.reg = r; for (let i = 0; i < 80; i++) { if (C.controller) try { if ((await fetch("t/-/check", { cache: "no-store" })).ok) return true; } catch (e) {} else if (r.active) r.active.postMessage("claim"); await new Promise((k) => setTimeout(k, 250)); } } catch (e) { console.warn("sw", e); } return false; })(); swReady.then(() => mark("sw"));
document.addEventListener("pointerdown", () => { if (X.ok) awake(); });
/** パソコンと版が違う：新しい版を取り込み，控えの券で戻ってくる（1回だけ） */
async function stale() { if (!X.reg || sessionStorage.fgold) return; sessionStorage.fgold = 1; const C = navigator.serviceWorker; C.addEventListener("controllerchange", () => { if (X.ok && X.spare.length) location.reload(); }); X.reg.update().catch(() => {}); }
addEventListener("hashchange", () => { if (location.hash.length > 1) location.reload(); }); addEventListener("contextmenu", (e) => e.preventDefault());
if (!window.RTCPeerConnection) say(t("このブラウザでは使えません", "This browser cannot do it"), t("Safari か Chrome で開いてください．", "Please use Safari or Chrome.")); else {
  const h = location.hash.slice(1); if (h) { history.replaceState(null, "", location.pathname + location.search); await wipe(); await forget(); first(h); }      // 合言葉はすぐ消し，履歴に残さない
  else { const b = await db((s) => s.get("back")); if (b && b.cert && b.spare && b.spare.length && Date.now() - b.time < 3600000) { X.cert = b.cert; X.spare = b.spare; X.ok = true; say(t("つなぎ直しています…", "Reconnecting…"), ""); again(); } else { await wipe(); say(t("パソコンの QR から開いてください", "Open this from the QR on your computer"), t("パソコンでフタガメンを開き，「スマホを下画面に」を押すと QR が出ます．", "Open Futagamen on the computer and choose “Use a phone as the lower screen”.")); } }
}
