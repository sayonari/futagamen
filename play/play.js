// 遊ぶ画面：コアの Worker，音，下画面，2つの窓，保存．GPLv3
import * as S from "./store.js"; import * as B from "./lib.js"; import { Video, png } from "./video.js"; import { Input } from "./input.js"; import { Recorder, kind } from "./rec.js";
const { L } = B, $id = (x) => document.getElementById(x);
const P = { g: null, crc: "", dir: "", ses: 0, mode: "home", paused: false, st: [0, 0, 0, 0, 0, 0, 0, 0], rec: {}, any: false, w: 256, h: 240, low: null, frame: null, hid: false };
export { P };
let W = null, rq = 0, wait = {}, ready = null, video = null, ctx = null, node = null, gain = null, ui = null, busy = false, unlock = null, playAt = 0, recT = 0, wake = null, lastFast = false;
/** 巻き戻しの控えに使うメモリの上限（輪の大きさ）．状態の小さい機種は 3MB で足りる．スーパーファミコンはスマートフォンで 8MB，パソコンで 16MB */
const phone = () => !matchMedia("(any-pointer:fine)").matches || (navigator.deviceMemory || 8) <= 3, rewCap = (sys) => L.set["web.rewind"] === "0" ? 0 : (sys !== "sfc" ? 3 : phone() ? 8 : 16) << 20;

// ---- Worker ----
function spawn() {
  const w = new Worker("worker.js"); let ok; ready = new Promise((r) => ok = r); W = w; wait = {};
  w.onmessage = (e) => { const m = e.data; if (w !== W) return; if (m.rq) { const f = wait[m.rq]; delete wait[m.rq]; if (f) f(m.r); return; } if (m.t === "ready") ok(true); else if (m.t === "pic") { P.st = m.st; video.put(m.b); rec.frame(m.b); w.postMessage({ t: "back", b: m.b }, [m.b.buffer]); beat(); } else if (m.t === "st") { P.st = m.st; beat(); } else if (m.t === "bat") keepBat(m.files); else if (m.t === "auto") keepAuto(m); else if (m.t === "crash") crash(m.e); };
  w.onerror = (e) => { if (w === W) { ok(false); if (P.g) crash(e.message); } };
}
const send = (m, x) => W && W.postMessage(m, x || []);
const ask = (m, x) => new Promise((ok) => { const id = ++rq, my = W; wait[id] = ok; setTimeout(() => { if (wait[id] && my === W) { delete wait[id]; ok({ ok: false, err: "timeout" }); } }, 20000); W.postMessage({ ...m, rq: id }, x || []); });
function crash(e) { console.error("core", e); const g = P.g; if (!g) return; P.g = null; rec.stop().then((r) => { end(true); ui.toast("crash"); if (r) ui.recorded(r, g); }); }

// ---- 保存 ----
const bad = (e) => { console.warn("save", e); ui.toast("nosaveW"); return false; };
async function keepBat(files, d = P.dir) { if (files) for (const f in files) await S.putFile(d, f, files[f]).catch(bad); }
/** ほとんど1色の絵（暗転中など）は，棚の写真に使わない */
function blank(px, w, h) { const v = new Uint32Array(px.slice().buffer), n = new Map(); let m = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = v[y * 256 + x], k = (n.get(c) || 0) + 1; n.set(c, k); if (k > m) m = k; } return m > w * h * 0.985; }
async function keepAuto(m) { const g = P.g, d = P.dir, crc = P.crc; if (!g) return false; let ok = true; if (m.files) await keepBat(m.files, d); if (m.map) await S.putFile(d, "automap.bin", m.map).catch(bad); if (m.data) { try { await S.putFile(d, "s0.st", S.packState(crc, m.data)); await S.putFile(d, "s0.png", await png(m.px, P.w, P.h)); B.markSaved(g); } catch (e) { ok = bad(e); } } else ok = false; const t = Date.now(); B.note(g, { played: (g.played || 0) + (P.paused ? 0 : (t - playAt) / 1000) }); playAt = t; return ok; }
async function saveAll() { if (!P.g) return; keepRec(); const r = await ask({ t: "all" }); return keepAuto(r); }
export async function saveSlot(n) { const g = P.g; const r = await ask({ t: "save" }); if (!r.data || P.g !== g) { ui.toast("nosaveW"); return false; } try { await S.putFile(P.dir, "s" + n + ".st", S.packState(P.crc, r.data)); await S.putFile(P.dir, "s" + n + ".png", await png(r.px, P.w, P.h)); return true; } catch (e) { return bad(e); } }
export async function loadSlot(n) { const s = S.openState(P.crc, await S.getFile(P.dir, "s" + n + ".st")); const r = s && await ask({ t: "state", data: s }); if (!r || !r.ok) { ui.toast("badstateW"); return false; } return true; }
/** 設定で巻き戻しを入れた・切ったとき */
export function rewindSet() { if (P.g) send({ t: "keep", rewind: rewCap(P.g.sys) }); }
export async function reset() { await ask({ t: "reset" }); }
function keepRec() { clearTimeout(recT); recT = 0; if (P.g && P.recDirty) { P.recDirty = false; S.putFile(P.dir, "rec.json", new TextEncoder().encode(JSON.stringify(P.rec))).catch(bad); } }

// ---- 音：最初の操作で始める ----
function audioOn() {      // 押した瞬間（await の前）に呼ぶ
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ctx = new A({ sampleRate: 48000, latencyHint: "interactive" }); } catch (e) { return; } gain = ctx.createGain(); gain.connect(ctx.destination); volume(); ctx.onstatechange = () => ui.sound(ctx.state === "running"); unlock = ctx.audioWorklet ? ctx.audioWorklet.addModule("worklet.js").then(() => { node = new AudioWorkletNode(ctx, "fg-out", { numberOfInputs: 0, outputChannelCount: [2] }); node.connect(gain); }).catch((e) => console.warn("audio", e)) : Promise.resolve(); }
  if (ctx.state !== "running") ctx.resume().then(() => { if (P.g) plug(); }).catch(() => {});
}
async function plug() { if (!ctx) return; await unlock; if (!node || ctx.state !== "running" || !W || P.plugged === W) return; const c = new MessageChannel(); P.plugged = W; node.port.postMessage({ port: c.port2 }, [c.port2]); send({ t: "audio", port: c.port1 }, [c.port1]); }
export function volume() { const v = Math.max(0, Math.min(100, +(L.set.volume ?? 100))); if (gain) gain.gain.value = v * v / 10000; }
export const soundOn = () => !!ctx && ctx.state === "running";

// ---- 録画（rec.js） ----
export const rec = new Recorder({ panel: () => P.frame, away: () => P.phone ? T("recAway") : "", view: () => ({ w: P.w, h: P.h, tv: L.set.aspect === "tv" && P.w === 256, soft: L.set.look === "soft" }), audio: () => ctx && node ? { ctx, node } : null, name: () => ui.recName(P.g), tick: (s) => ui.recTick(s), full: () => recStop(true) });
export const canRec = !!kind();
export function recStart() { if (!P.g || rec.on) return; audioOn(); if (!rec.start(phone())) return ui.toast("recNg"); if (P.paused || document.hidden) rec.pause(true); ui.bar(); ui.recTick(0); }
export async function recStop(full) { const g = P.g; if (!rec.on) return; const r = await rec.stop(); ui.bar(); if (full) ui.toast("recFull"); if (r) ui.recorded(r, g); else ui.toast("recNg"); }

// ---- 始めと終わり ----
export async function launch(g, cont) {
  if (busy) return; busy = true; audioOn(); let done = null, was = P.g; const ses = ++P.ses; try {
    if (P.g) done = await stop(); if (!W) spawn();
    P.free = await lock(g); if (!P.free) return ui.toast("busyTab");
    let rom; try { rom = await B.romOf(g); } catch (e) { free(); return ui.toast("offline"); } if (!rom) { free(); return ui.toast("badromW"); }
    const crc = g.crc, d = B.dir(g), files = await S.batteries(d), raw = cont ? await S.getFile(d, "s0.st") : null, state = cont ? S.openState(crc, raw) : null, open = B.ready(g) && (!g.builds || L.sw), nes = g.sys === "nes", map = open || !nes ? null : await S.getFile(d, "automap.bin");
    try { P.rec = JSON.parse(new TextDecoder().decode(await S.getFile(d, "rec.json") || new Uint8Array(0)) || "{}"); } catch (e) { P.rec = {}; } P.rec = Object.assign(Object.create(null), P.rec);
    if (!await ready) { spawn(); free(); return ui.toast("offline"); } const r = await ask({ t: "load", sys: g.sys, rom, files, state, map, automap: !open, points: g.points, interval: g.interval, rewind: rewCap(g.sys) }); if (!r.ok) { console.warn(r.err); free(); W.terminate(); spawn(); return ui.toast("cantrunW"); }
    let lost = cont && !(state && r.stateOk); if (lost) { const x = raw || (await S.get("data", d + "/s0.st"))?.data; if (x) S.putFile(d, "s0.st.bad", x).catch(() => {}); }
    Object.assign(P, { g, crc, dir: d, mode: "play", paused: false, hid: false, any: !open, plugged: null, recDirty: false }); playAt = Date.now(); B.note(g, { last: playAt }); [P.w, P.h] = g.sys === "gb" ? [160, 144] : [256, 240]; input.sys = g.sys; video.view(P.w, P.h); video.clear(); ui.show(); look(); layout(); openPanel(); await plug(); await ask({ t: "run", on: true }); seen(); stayAwake(); input.clear(); $id("game").focus({ preventScroll: true });
    if (lost) ui.toast("lostW"); if (!soundOn()) ui.toast("noSound"); if (!g.shot && !await S.getFile(d, "shot.png")) { const snap = async () => { if (P.ses !== ses || !P.g) return; const s = await ask({ t: "shot" }); if (s.px && blank(s.px, P.w, P.h)) return void setTimeout(snap, 5000); if (s.px) S.putFile(d, "shot.png", await png(s.px, P.w, P.h)).catch(() => {}); }; setTimeout(snap, 12000); }
  } catch (e) { console.error(e); free(); if (!P.g) ui.toast("cantrunW"); } finally { busy = false; if (done) ui.recorded(done, was); }
}
async function stop() { const r = await rec.stop(); clearPanel(); await ask({ t: "run", on: false }); await saveAll(); P.g = null; end(false); return r; }
function end(crashed) { clearPanel(); P.ses++; clearTimeout(recT); if (W) W.terminate(); spawn(); free(); P.mode = "home"; P.plugged = null; if (wake) { wake.release().catch(() => {}); wake = null; } if (crashed) ui.home(); }
export async function quit() { if (!P.g || busy) return; busy = true; let r = null; const g = P.g; try { r = await stop(); } finally { busy = false; } ui.home(); if (r) ui.recorded(r, g); lowerWait(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (P.newVersion && !r && !(P.ph && P.ph.state !== "off")) location.reload(); }
function free() { if (P.free) { P.free(); P.free = null; } }
/** 同じゲームを2つのタブで遊ぶと保存がぶつかるので，1つだけにする */
function lock(g) { if (!navigator.locks) return Promise.resolve(() => {}); return new Promise((ok) => navigator.locks.request("futagamen-" + g.id, { ifAvailable: true }, (l) => { if (!l) { ok(null); return; } return new Promise((done) => ok(done)); }).catch(() => ok(() => {}))); }
async function stayAwake() { try { if (navigator.wakeLock && !wake && !document.hidden) { wake = await navigator.wakeLock.request("screen"); wake.onrelease = () => wake = null; } } catch (e) {} }
export async function pause(on) { if (!P.g || P.paused === on) return; if (!on) audioOn(); else { const t = Date.now(); B.note(P.g, { played: (P.g.played || 0) + (t - playAt) / 1000 }); playAt = t; } P.paused = on; rec.pause(on || document.hidden); input.clear(); run(); if (on) { fastLock(false); await saveAll(); } else { playAt = Date.now(); stayAwake(); } }
const run = () => send({ t: "run", on: !!P.g && !P.paused && !P.hid });
/** 両方の窓が見えなくなったら止める．片方でも見えていれば続ける */
export function seen() { let low = null; try { low = P.low && !P.low.closed ? P.low.document.hidden : null; } catch (e) {} const hid = document.hidden && low !== false; send({ t: "video", on: !document.hidden }); rec.pause(document.hidden || P.paused); if (hid !== P.hid) { P.hid = hid; run(); input.clear(); if (P.g) { if (hid) saveAll(); else { playAt = Date.now(); stayAwake(); } } } }
export function fastLock(on) { P.ff = on; send({ t: "fast", on: on || lastFast }); ui.fast(on || lastFast); }

// ---- 下画面 ----
function clearPanel() { const f = P.frame; P.frame = null; send({ t: "panel", port: null }); if (P.phone) P.phone.shut(); if (!f) return; try { if (f.contentWindow.onGameClosed) f.contentWindow.onGameClosed(); } catch (e) {} f.remove(); keepRec(); }
const host = () => P.low ? P.low.document.getElementById("pbox") : $id("pbox");
export function openPanel(any) {
  clearPanel(); const g = P.g; if (!g) return; if (any) P.any = true; if (P.phone) return P.phone.open(); const h = host(), f = h.ownerDocument.createElement("iframe"), my = P.frame = f; P.met = null; f.setAttribute("title", "下画面");
  f.src = new URL(P.any ? (g.sys === "nes" ? "ui/any.html?id=" : "ui/sys.html?id=") + encodeURIComponent(g.id) : (L.sw ? "t/" : "packs/") + g.id + "/index.html", location.href).href; h.prepend(f);
  if (P.low) P.low.document.getElementById("wait").hidden = true; light();
  f.onload = () => { if (P.frame === my && P.met !== f.contentWindow && !P.any) { console.warn("panel did not start"); send({ t: "mapOn" }); openPanel(true); } };      // 下画面のプログラムが読めないときは，共通の下画面で続ける
}
export function light() { const v = Math.max(10, Math.min(100, +(L.set.light ?? 100))), a = (100 - v) * .9 / 100; for (const h of [$id("pbox"), P.low && P.low.document.getElementById("pbox")]) if (h) h.style.setProperty("--dim", a); }

// ---- 2つの窓 ----
export function split() {
  if (P.low && !P.low.closed) { P.low.close(); return; }
  let w = null, pos = "", X = window.screenX, Y = window.screenY; const sw = screen.availWidth, sh = screen.availHeight, W0 = Math.min(960, Math.round(sw * .5)), H0 = Math.min(720, Math.round(W0 * .75)); pos = `,left=${Math.round((screen.availLeft || 0) + sw - W0 - 10)},top=${Math.round((screen.availTop || 0) + sh - H0 - 40)}`;
  const go = (p, wd, ht) => { try { w = window.open("lower.html", "futagamen-lower", `popup=yes,width=${wd},height=${ht}${p}`); } catch (e) { w = null; } return w; };
  const other = (d) => d.screens.find((s) => s !== d.currentScreen); const near = P.screens && other(P.screens);      // 前に許可をもらっていれば，はじめからもう1枚の画面へ
  if (near) go(`,left=${near.availLeft},top=${near.availTop}`, near.availWidth, near.availHeight); else go(pos, W0, H0);
  if (!w || w.closed) { ui.blocked(); return; } P.opening = w; setTimeout(() => { if (P.opening === w) { P.opening = null; if (P.low !== w) { try { w.close(); } catch (e) {} ui.blocked(); } } }, 8000);
  if (!near && "getScreenDetails" in window && screen.isExtended) window.getScreenDetails().then((d) => { P.screens = d; const s = other(d); if (s && !w.closed) { w.moveTo(s.availLeft, s.availTop); w.resizeTo(s.availWidth, s.availHeight); } }).catch(() => {});
}
function lowerReady(w) { P.opening = null; P.low = w; w.document.documentElement.lang = en() ? "en" : "ja"; w.document.getElementById("fs").textContent = T("fullscreen"); light(); if (P.g) openPanel(); else lowerWait(); layout(); ui.bar(); }
function lowerWait() { if (P.low && !P.low.closed) try { P.low.document.getElementById("wait").hidden = false; P.low.lost(T("lowerWait"), T("lowerWaitP")); } catch (e) {} }
function lowerClosed(w) { if (P.low !== w) return; P.low = null; keepRec(); if (P.g && !P.phone) { openPanel(); ui.toast("lowerBack"); } layout(); ui.bar(); seen(); }

// ---- 並べ方 ----
export const arrange = () => { const a = L.set["web.arrange"] || "auto"; if (a !== "auto") return a; const r = $id("area").getBoundingClientRect(); return r.width / Math.max(1, r.height) > 1.22 ? "side" : "stack"; };
export function layout() {
  const area = $id("area"), one = !P.low && !P.phone, how = one ? arrange() : "game", R = area.getBoundingClientRect(), side = how === "side", q = Math.max(.2, Math.min(.8, +(L.set["web.ratio." + how]) || (side ? .5 : .54))), gb = $id("gbox"), pb = $id("pbox"), gr = $id("grip"); area.dataset.how = how; const G = 14;
  let w = R.width, h = R.height; const only = how === "game"; pb.hidden = gr.hidden = only; if (side) { w = Math.round((w - G) * q); pb.style.cssText = `left:${w + G}px;top:0;width:${R.width - w - G}px;height:${h}px`; gr.style.cssText = `left:${w}px;top:0;width:${G}px;height:${h}px`; } else if (!only) { h = Math.round((h - G) * q); pb.style.cssText = `left:0;top:${h + G}px;width:${w}px;height:${R.height - h - G}px`; gr.style.cssText = `left:0;top:${h}px;width:${w}px;height:${G}px`; } gb.style.cssText = `left:0;top:0;width:${w}px;height:${h}px`; light();
  // 画素の数で計算し，整数倍ならドットの大きさがきっちりそろう
  const dpr = window.devicePixelRatio || 1, par = L.set.aspect === "tv" && P.w === 256 ? 8 / 7 : 1, fit = Math.min(w * dpr / (P.w * par), h * dpr / P.h), k = Math.floor(fit), s = L.set.scale === "int" && k >= 1 ? k : fit, cw = Math.max(1, Math.round(P.w * par * s)), ch = Math.max(1, Math.round(P.h * s)), cv = $id("game"); video.size(cw, ch); cv.style.width = cw / dpr + "px"; cv.style.height = ch / dpr + "px"; cv.style.left = Math.floor((w * dpr - cw) / 2) / dpr + "px"; cv.style.top = Math.floor((h * dpr - ch) / 2) / dpr + "px";
}
export function look() { video.look = { crt: 1, soft: 2 }[L.set.look] || 0; video.ask(); }

// ---- 操作 ----
export const input = new Input({
  get: (k) => L.set[k], set: (k, v) => B.setting(k, v), playing: () => P.mode === "play" && !P.paused && !ui.modal(), pad: (p, v) => send({ t: "pad", p, v }), fast: (on) => { lastFast = on; if (P.g) { send({ t: "fast", on: on || !!P.ff }); ui.fast(on || !!P.ff); } }, rewind: (on) => { if (P.g && L.set["web.rewind"] !== "0") { send({ t: "rewind", on }); ui.rewind(on); } }, menu: () => ui.menu(), nav: (k) => ui.nav(k),
});
let polled = 0; function beat() { const t = performance.now(); if (t - polled < 6) return; polled = t; const n = [navigator]; if (P.low) try { n.push(P.low.navigator); } catch (e) {} input.poll(n); }

// ---- 下画面のページと，下画面の窓が使う口 ----
window.FG = {
  win: window, P, stats: () => ({ frames: P.st[0], busyMs: P.st[1], fillMs: P.st[2], underruns: P.st[3], targetMs: P.st[4], writes: P.st[5], heap: P.st[6], slipMs: P.st[7], rewSec: P.st[8], rewBytes: P.st[9], rewEvery: P.st[10], rewOn: !!P.st[11], drawn: video.drawn, latencyMs: ctx ? (ctx.baseLatency || 0) * 1000 + (ctx.outputLatency || 0) * 1000 : null, sound: ctx && ctx.state, rec: rec.on ? rec.sec : -1, ses: P.ses, mode: P.mode, paused: P.paused, hid: P.hid, two: !!P.low, id: P.g && P.g.id, any: P.any, sw: L.sw }),
  peek: async (a, n) => Array.from((await ask({ t: "peek", a, n })).data), launch: (id, c) => launch(L.by[id], c),
  hello(w) { if (!P.frame || P.frame.contentWindow !== w) return null; P.met = w; const p = FG.panelPort(); setTimeout(() => w.postMessage({ fgPort: p }, location.origin, [p]), 0); return FG.meta(); },
  panelPort() { const c = new MessageChannel(); send({ t: "panel", port: c.port1 }, [c.port1]); return c.port2; },
  // 下画面を別の端末に出す（phonehost.js）．h = {open() 下画面を開く, shut() 閉じる}．null で元に戻す
  phone(h) { if (!h && P.phone) P.phone.shut(); P.phone = h; if (P.g) { openPanel(); layout(); } if (h) lowerWait(); }, recLate: (d, r) => { if (!P.g || P.dir !== d) S.putFile(d, "rec.json", new TextEncoder().encode(JSON.stringify(r))).catch(bad); }, mapOn: () => send({ t: "mapOn" }),
  meta() { return { ses: P.ses, rec: P.rec, any: P.any, map: P.any && P.g.sys === "nes", info: P.g.sys === "nes" ? null : { ...P.g.facts, sys: P.g.sys, name: P.g.title, crc: P.crc, soon: !!P.g.theme, web: true }, lang: L.set.lang === "en" ? "en" : "ja" }; },
  recChanged(ses) { if (ses !== P.ses || !P.g) return; P.recDirty = true; if (!recT) recT = setTimeout(keepRec, 800); },
  key: (e, on) => { if (on) FG.wake(); return input.key(e, on); }, blur: () => input.clear(), wake: () => { if (P.g && !soundOn()) audioOn(); }, buzz: (ms) => { if (L.set.vibe !== "0" && navigator.vibrate) try { navigator.vibrate(Math.max(1, Math.min(300, ms | 0))); } catch (e) {} },
  lowerReady, lowerClosed, seen,
};
export function init(u) {
  ui = u; video = new Video($id("game")); spawn(); setInterval(() => { if (P.low && P.low.closed) lowerClosed(P.low); if (P.mode !== "play" || P.paused) beat(); }, 100); document.addEventListener("visibilitychange", seen); addEventListener("resize", () => { if (P.g) layout(); });
  addEventListener("beforeunload", (e) => { if (rec.on) e.preventDefault(); }); addEventListener("pagehide", () => { if (P.g) { keepRec(); saveAll(); } if (P.low) try { P.low.close(); } catch (e) {} }); addEventListener("blur", () => input.clear());
  const key = (e) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (FG.key(e, e.type === "keydown")) e.preventDefault(); }; addEventListener("keydown", key); addEventListener("keyup", key); $id("play").addEventListener("pointerdown", () => FG.wake());
  const gr = $id("grip"); gr.onpointerdown = (e) => { gr.setPointerCapture(e.pointerId); document.body.classList.add("drag"); const how = arrange(), R = $id("area").getBoundingClientRect(); gr.onpointermove = (m) => { const r = how === "side" ? (m.clientX - R.left) / R.width : (m.clientY - R.top) / R.height; L.set["web.ratio." + how] = String(Math.max(.2, Math.min(.8, r))); layout(); }; gr.onpointerup = gr.onpointercancel = () => { gr.onpointermove = null; document.body.classList.remove("drag"); B.setting("web.ratio." + how, L.set["web.ratio." + how]); }; }; gr.ondblclick = () => { B.setting("web.ratio." + arrange(), ""); layout(); };
  try { const c = new BroadcastChannel(FutaGen.NAME); c.onmessage = async (e) => { await B.genScan(); ui.gen(e.data); if (P.g && P.any && B.ready(P.g) && L.sw) { P.any = false; openPanel(); ui.toast("genReady"); } }; } catch (e) {}
}
