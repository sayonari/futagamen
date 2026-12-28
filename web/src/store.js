// 保存の入れ物（IndexedDB）と，ROM の見分け・ZIP の読み出し・書き出しファイル．GPLv3
const CT = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; t[i] = c; } return t; })();
export function crc32(b, from = 0) { let c = -1; for (let i = from; i < b.length; i++) c = CT[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; }
export const hex8 = (n) => n.toString(16).toUpperCase().padStart(8, "0");
/** ROM の指紋．iNES の見出し 16 バイトを除いた CRC32（Library.java の crc と同じ） */
export const romCrc = (b) => hex8(crc32(b, 16));
export const MAX_ROM = 8 << 20;
/** iNES の印があり，プログラムの大きさが 0 でなく，中身がそれに足りている（Library.java の isNes と同じ） */
export function isNes(b) {
  if (!b || b.length <= 16 || b.length > MAX_ROM || b[0] !== 78 || b[1] !== 69 || b[2] !== 83 || b[3] !== 0x1A) return false;
  const v2 = (b[7] & 0x0C) === 8, lo = b[4], hi = v2 ? b[9] & 15 : 0; if (hi === 15 || v2 && (b[9] & 0xF0) === 0xF0) return false;
  const prg = (hi << 8 | lo) * 16384; return prg > 0 && b.length - 16 >= Math.min(prg, 16384);
}

// ---- IndexedDB．名前は同じ出どころのほかのページと重ならないようにする ----
let db = null; const mem = { kv: new Map(), roms: new Map(), data: new Map() };      // db が使えないとき（一部のプライベート窓）は，窓を閉じるまでの間だけ覚える
export let durable = true;
export function open() {
  return new Promise((ok) => {
    const no = () => { durable = false; ok(false); }; let r; try { r = indexedDB.open("futagamen", 1); } catch (e) { return no(); }
    r.onupgradeneeded = () => { for (const s of ["kv", "roms", "data"]) r.result.createObjectStore(s); };
    r.onerror = no; r.onblocked = no; r.onsuccess = () => { db = r.result; db.onversionchange = () => db.close(); ok(true); };
  });
}
function tx(store, mode, f) {
  if (!db) return Promise.resolve(f(null, mem[store]));
  return new Promise((ok, ng) => { let t; try { t = db.transaction(store, mode, { durability: "strict" }); } catch (e) { return ng(e); } const r = f(t.objectStore(store)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => ng(t.error || new Error("abort")); });
}
export const get = (s, k) => tx(s, "readonly", (o, m) => o ? o.get(k) : m.get(k));
export const put = (s, k, v) => tx(s, "readwrite", (o, m) => o ? void o.put(v, k) : void m.set(k, v));
export const del = (s, k) => tx(s, "readwrite", (o, m) => o ? void o.delete(k) : void m.delete(k));
export const keys = (s) => tx(s, "readonly", (o, m) => o ? o.getAllKeys() : [...m.keys()]);
export const all = (s) => tx(s, "readonly", (o, m) => o ? o.getAll() : [...m.values()]);

// ---- 保存データ：dir＝「ゲーム-ROM の指紋」ごと．中身の検算値と自分の置き場所を一緒に書き，合わない物は読まない ----
export const putFile = (dir, name, data, time = Date.now()) => put("data", dir + "/" + name, { dir, name, data, sum: crc32(data), time });
export async function getRec(dir, name) { const r = await get("data", dir + "/" + name).catch(() => null); return r && r.dir === dir && r.name === name && r.data instanceof Uint8Array && crc32(r.data) === r.sum ? r : null; }
export async function getFile(dir, name) { const r = await getRec(dir, name); return r && r.data; }
const blank = (b) => !b || b.every((x) => x === 0);
/** 始める前に，電池保存を1世代ぶん控えて，コアに渡す物を返す．壊れていたら控えから */
export async function batteries(dir) {
  const o = {}; for (const k of await keys("data")) {
    if (!k.startsWith(dir + "/game.") || /\.(old|bad)$/.test(k)) continue; const n = k.slice(dir.length + 1), b = await getFile(dir, n), p = await getFile(dir, n + ".old");
    if (blank(b) && !blank(p) || p && b && b.length < p.length) { if (b) await putFile(dir, n + ".bad", b); o[n] = p; continue; }
    if (!b) continue; o[n] = b; if (!blank(b)) await putFile(dir, n + ".old", b);
  } return o;
}
// 途中保存の形は Android 版と同じ：印 8 ＋ ROM の指紋 8 ＋ 検算値 8 ＋ 中身
const enc = (s) => new TextEncoder().encode(s), dec = (b) => new TextDecoder().decode(b);
export function packState(crc, s) { const b = new Uint8Array(24 + s.length); b.set(enc("FTGMST2 " + crc + hex8(crc32(s)))); b.set(s, 24); return b; }
export function openState(crc, b) { if (!b || b.length < 88 || dec(b.subarray(0, 24)) !== "FTGMST2 " + crc + hex8(crc32(b, 24))) return null; return b.slice(24); }

// ---- ZIP ----
async function inflate(b, max) {
  const r = new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), a = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel().catch(() => {}); throw new Error("too large"); } a.push(value); }
  const o = new Uint8Array(n); n = 0; for (const x of a) { o.set(x, n); n += x.length; } return o;
}
/** ZIP の中の .nes を取り出す．数・1つの大きさ・全部の量に上限を付ける */
export async function unzip(buf) {
  const d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), out = []; let e = buf.length - 22, total = 0; for (; e >= 0 && e > buf.length - 66000; e--) if (d.getUint32(e, true) === 0x06054B50) break;
  if (e < 0 || d.getUint32(e, true) !== 0x06054B50) throw new Error("not a zip"); let p = d.getUint32(e + 16, true);
  for (let i = Math.min(2000, d.getUint16(e + 10, true)); i--;) {
    if (p + 46 > buf.length || d.getUint32(p, true) !== 0x02014B50) break; const fl = d.getUint16(p + 8, true), how = d.getUint16(p + 10, true), cs = d.getUint32(p + 20, true), us = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), at = d.getUint32(p + 42, true), raw = buf.subarray(p + 46, p + 46 + nl);
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true); let name; try { name = new TextDecoder("utf-8", { fatal: true }).decode(raw); } catch (x) { name = new TextDecoder("shift_jis").decode(raw); }
    if (!/\.nes$/i.test(name) || fl & 1 || us > MAX_ROM || at + 30 > buf.length || d.getUint32(at, true) !== 0x04034B50) continue; if ((total += us) > 256 << 20) break;
    const s = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true), c = buf.subarray(s, s + cs); if (how !== 0 && how !== 8) continue; if (how === 8 && typeof DecompressionStream === "undefined") throw new Error("nozip");
    try { out.push([name.split("/").pop(), how ? await inflate(c, MAX_ROM) : c.slice()]); } catch (x) { console.warn("zip", name, x); }
  } return out;
}

// ---- 書き出し・読み込み：1つのファイルに保存データの全部（ROM は入れない） ----
//   "FTGBAK1\n" ＋ 見出しの長さ（u32，小さい桁が先）＋ 見出し（JSON）＋ 中身を続けて並べた物 ＋ 全体の CRC32
export async function exportAll(kv) {
  const list = (await all("data")).filter((r) => r.data instanceof Uint8Array && crc32(r.data) === r.sum), head = enc(JSON.stringify({ app: "futagamen", v: 1, time: Date.now(), kv, files: list.map((r) => ({ dir: r.dir, name: r.name, n: r.data.length, sum: r.sum, time: r.time })) }));
  const n = 12 + head.length + list.reduce((a, r) => a + r.data.length, 0), o = new Uint8Array(n + 4), v = new DataView(o.buffer); o.set(enc("FTGBAK1\n")); v.setUint32(8, head.length, true); o.set(head, 12); let p = 12 + head.length; for (const r of list) { o.set(r.data, p); p += r.data.length; } v.setUint32(n, crc32(o.subarray(0, n)), true); return o;
}
export function readBackup(b) {
  if (b.length < 20 || dec(b.subarray(0, 8)) !== "FTGBAK1\n") return null; const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = b.length - 4; if (v.getUint32(n, true) !== crc32(b.subarray(0, n))) return null;
  try { const hl = v.getUint32(8, true), h = JSON.parse(dec(b.subarray(12, 12 + hl))); let p = 12 + hl; const files = h.files.map((f) => { const data = b.slice(p, p += f.n); if (data.length !== f.n || crc32(data) !== f.sum || !/^[\w-]+$/.test(f.dir) || !/^[\w.]+$/.test(f.name)) throw 0; return { ...f, data }; }); return { kv: h.kv || {}, time: h.time, files }; } catch (e) { return null; }
}
