// ゲームを動かす係（Worker）．コア（Mesen，WebAssembly）はここだけが触る．GPLv3
//   ・進む速さは時計を基準に，音のたまり具合で微調整する（android/app/src/main/cpp/frontend.cpp と同じ考え）
//   ・下画面からの書き込みはためて，コマの頭でまとめて入れる
//   ・下画面・音とは MessagePort で直接つながる（親の窓が隠れて遅くなっても影響を受けない）
"use strict";
importScripts("core/mesen.js");
const ready = createMesen({ locateFile: (f) => "core/" + f }).then((m) => { M = m; m.FS.mkdir("/save"); m.FS.mkdir("/rom"); pathP = m.stringToNewUTF8("/rom/game.nes"); buf = m._malloc(BUF); postMessage({ t: "ready" }); });
const BUF = 0x10000; let M = null, pathP = 0, buf = 0;
let loaded = false, running = false, fast = false, frames = 0, fps = 60.0988, rate = 48000, busy = 0;
let pads = [0, 0], touch = 0, autoMask = 0, autoLeft = 0, writes = [];
let points = [], interval = 6, first = true, sentAt = 0, subs = [], mapOn = false;
let panel = null, aud = null, video = true, spare = [];
let next = 0, timer = 0, lastBat = 0, lastState = 0, batSum = {}, mapSum = 0;
// 音のたまり具合
let sent = 0, seen = 0, seenAt = 0, under = 0, BASE = /Chrome\//.test(navigator.userAgent) ? 1900 : 2600, target = BASE, primed = false, calmAt = 0, slipped = 0, wrote = 0;
const now = () => performance.now();

// ---- 小道具 ----
const CT = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; t[i] = c; } return t; })();
const crc = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CT[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; };
function peek(addr, len) { (addr & 0x10000 ? M._retro_ds_vpeek : M._retro_ds_peek)(addr & 0xFFFF, buf, len); return M.HEAPU8.slice(buf, buf + len); }
function bytes(p) { return M.HEAPU8.slice(p, p + M._w_out_len()); }
const pic = () => { const p = M._w_frame(); return M.HEAPU8.slice(p, p + 256 * 240 * 4); };
function saveState() { const n = M._retro_serialize_size(), p = M._malloc(n), ok = M._retro_serialize(p, n), b = ok ? M.HEAPU8.slice(p, p + n) : null; M._free(p); return b; }
function loadState(b) { if (!b || b.length < 64) return false; const p = M._malloc(b.length); M.HEAPU8.set(b, p); const ok = !!M._retro_unserialize(p, b.length); M._free(p); flush(); if (mapOn) M._w_map_jumped(); first = true; return ok; }
function flush() { writes = []; autoMask = autoLeft = 0; }
/** 変わった電池保存だけを返す */
function batteries(all) {
  const o = {}; let n = 0; if (!loaded || !M._retro_ds_save_batteries()) return null;
  for (const f of M.FS.readdir("/save")) { if (!f.startsWith("game.") || f.endsWith(".tmp")) continue; const b = M.FS.readFile("/save/" + f), s = crc(b); if (all || batSum[f] !== s) { batSum[f] = s; o[f] = b; n++; } }
  return n ? o : null;
}
function mapSave(force) { if (!mapOn) return null; const p = M._w_map_save(), n = M._w_out_len(); if (!n || !force && n > 6 << 20) return null; const b = M.HEAPU8.slice(p, p + n), s = crc(b); if (s === mapSum) return null; mapSum = s; return b; }

// ---- 1コマ ----
function step() {
  const t0 = now(), W = writes; if (W.length) { writes = []; wrote += W.length; for (const w of W) (w[0] & 0x10000 ? M._retro_ds_vpoke : M._retro_ds_poke)(w[0] & 0xFFFF, w[1] & 255); }
  M._w_pad(0, pads[0] | touch | (autoLeft > 0 ? autoMask : 0)); M._w_pad(1, pads[1]);
  M._w_run(1, 0); if (autoLeft > 0) autoLeft--; frames++;
  const n = M._w_audio_len();
  if (n && aud && !fast) { const p = M._w_audio() >> 1; if (fill() < rate * .12) { const a = M.HEAP16.slice(p, p + n * 2); aud.postMessage(a, [a.buffer]); sent += n; } }
  M._w_audio_clear();
  if (panel && (first || frames - sentAt >= interval)) tell();
  busy += (now() - t0 - busy) / 32;
  if (video && (!fast || frames % 4 === 0)) { const b = spare.pop() || new Uint8Array(256 * 240 * 4), p = M._w_frame(); b.set(M.HEAPU8.subarray(p, p + b.length)); postMessage({ t: "pic", b, st: [frames, busy, fill() / rate * 1000, under, target / rate * 1000, wrote, M.HEAPU8.length, slipped] }, [b.buffer]); }
  else if (frames % 30 === 0) postMessage({ t: "st", st: [frames, busy, fill() / rate * 1000, under, target / rate * 1000, wrote, M.HEAPU8.length, slipped] });
}
/** 下画面へ値を渡す（docs/APP.md：6コマごと．theme.json の interval で変わる） */
function tell() {
  sentAt = frames; const v = { _ext: 1, _frame: frames };
  for (const [id, addr, size, type] of points) { const b = peek(addr, size); if (type === "bytes") v[id] = Array.from(b); else { let x = 0; const be = type.endsWith("_be"); for (let i = 0; i < size; i++) x += b[be ? size - 1 - i : i] * 2 ** (8 * i); v[id] = x; } }
  const mem = subs.map(([a, l]) => [a, peek(a, l)]); panel.postMessage({ v, first, mem }); first = false;
}
function fill() { return aud ? Math.max(0, sent - seen - (primed && running ? (now() - seenAt) * rate / 1000 : 0)) : 0; }

// ---- 進む速さ ----
function pump() {
  if (!running) return; const t = now();
  try {
    if (fast) { const end = t + 13; for (let i = 0; i < 10; i++) { step(); if (now() > end) break; } next = now(); }
    else {
      if (next < t - 100) { slipped += t - next; next = t; }                       // 大きく遅れたら追いかけない
      for (let i = 0; i < 4 && next <= now(); i++) {
        step(); let adj = 0; if (aud) { adj = (fill() - target) / target; adj = Math.max(-1, Math.min(1, adj)) * .006; } next += 1000 / fps * (1 + adj);
      }
      if (aud && primed && fill() < rate * .009) { step(); }                        // 時計より音のほうが先に尽きそうなとき
      if (target > BASE && t - calmAt > 20000) { target = Math.max(BASE, target - 240); calmAt = t; }      // しばらく途切れていなければ，ためる量を戻して遅れを縮める
    }
    house(t);
  } catch (e) { running = false; postMessage({ t: "crash", e: String(e && e.stack || e) }); return; }
  clearTimeout(timer); timer = setTimeout(pump, fast ? 0 : Math.max(0, next - now()));
}
function house(t) {      // 遊んでいる間の自動の保存
  if (t - lastBat > 5000) { lastBat = t; const b = batteries(); if (b) postMessage({ t: "bat", files: b }); }
  if (t - lastState > 20000 && !fast) { lastState = t; const s = saveState(); if (s) postMessage({ t: "auto", data: s, px: pic(), map: mapSave() }); }
}
function setRun(on) {
  if (on === running || !loaded) return; running = on; clearTimeout(timer);
  if (aud) { sent = seen; seenAt = now(); primed = false; aud.postMessage({ on, prime: Math.round(target * .7) }); }
  if (on) { next = now(); lastBat = next; lastState = next; calmAt = next; pump(); }
}
function heard(d) { seen = d[0]; seenAt = now(); primed = !!d[3]; if (d[1] !== under) { if (d[1] > under && !fast) { target = Math.min(3600, target + 480); calmAt = now(); } under = d[1]; } if (running && !fast && next <= now()) pump(); }      // Worker の時計が遅らされていても，音のほうから起こされる

// ---- 下画面のプログラムから（ds.js の window.emulink．link.js が中継） ----
function fromPanel(d) {
  if (d.w) { if (writes.length < 65536) for (const w of d.w) if (Array.isArray(w)) writes.push([w[0] | 0, w[1] | 0]); }
  else if (d.press) { autoMask = d.press[0] | 0; autoLeft = Math.max(1, Math.min(600, d.press[1] | 0)); }
  else if (d.pad !== undefined) touch = d.pad | 0;
  else if (d.subs) subs = d.subs.filter((s) => s[1] > 0 && s[1] <= 0x4000).slice(0, 16);
  else if (d.am !== undefined) { if (!loaded) return; const p = M._w_map_poll(d.am ? 1 : 0); const b = mapOn ? bytes(p) : new Uint8Array(0); panel.postMessage({ am: b, full: !!d.am }, [b.buffer]); }
  else if (d.do && mapOn) M._w_map_do(d.do[0] | 0, d.do[1] | 0);
}
function setPanel(p) { if (panel) { panel.onmessage = null; panel.close(); } panel = p; subs = []; touch = 0; first = true; if (p) p.onmessage = (e) => { if (panel === p) fromPanel(e.data); }; }

// ---- 親の窓から ----
const DO = {
  async load(m) {
    await ready; for (const f of M.FS.readdir("/save")) if (f[0] !== ".") M.FS.unlink("/save/" + f);
    batSum = {}; for (const f in m.files) { M.FS.writeFile("/save/" + f, m.files[f]); batSum[f] = crc(m.files[f]); }
    M.FS.writeFile("/rom/game.nes", m.rom); const p = M._malloc(m.rom.length); M.HEAPU8.set(m.rom, p);
    loaded = !!M._w_load(pathP, p, m.rom.length, 1); if (!loaded) return { ok: false }; fps = M._w_fps() || fps; rate = M._w_rate() || rate;
    points = m.points || []; interval = m.interval || 6; frames = 0; first = true; flush(); mapOn = false; mapSum = 0;
    if (m.automap) { M._w_map_on(); mapOn = true; if (m.map) { const q = M._malloc(m.map.length); M.HEAPU8.set(m.map, q); if (M._w_map_load(q, m.map.length)) mapSum = crc(m.map); M._free(q); } }
    let stateOk = null; if (m.state) stateOk = loadState(m.state); return { ok: true, fps, rate, stateOk };
  },
  run(m) { setRun(m.on); return {}; },
  fast(m) { if (fast === m.on) return; fast = m.on; next = now(); if (aud && running) { sent = seen; primed = false; aud.postMessage({ on: !fast, prime: Math.round(target * .7) }); } if (running) pump(); },
  pad(m) { pads[m.p] = m.v; }, video(m) { video = m.on; }, back(m) { if (spare.length < 4) spare.push(m.b); },
  panel(m) { setPanel(m.port || null); },
  audio(m) { if (aud) aud.close(); aud = m.port || null; sent = seen = 0; under = 0; primed = false; seenAt = now(); if (aud) { aud.onmessage = (e) => heard(e.data); if (running) aud.postMessage({ on: true, prime: Math.round(target * .7) }); } },
  save() { return { data: saveState(), px: pic() }; },
  all() { return { data: saveState(), px: pic(), files: batteries(), map: mapSave(true) }; },
  state(m) { return { ok: loadState(m.data) }; },
  reset() { flush(); M._retro_reset(); if (mapOn) M._w_map_jumped(); first = true; return {}; },
  shot() { return { px: pic() }; },
  peek(m) { return { data: peek(m.a, m.n) }; },
  mapOn(m) { if (!mapOn && loaded) { M._w_map_on(); mapOn = true; if (m.map) { const q = M._malloc(m.map.length); M.HEAPU8.set(m.map, q); M._w_map_load(q, m.map.length); M._free(q); } } return {}; },
};
onmessage = async (e) => { const m = e.data; try { const r = await DO[m.t](m); if (m.rq) postMessage({ rq: m.rq, r: r || {} }); } catch (x) { if (m.rq) postMessage({ rq: m.rq, r: { ok: false, err: String(x && x.stack || x) } }); else postMessage({ t: "crash", e: String(x && x.stack || x) }); } };
