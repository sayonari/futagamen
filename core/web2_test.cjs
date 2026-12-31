// スーパーファミコン・ゲームボーイのブラウザ用コアの試し：node core/web2_test.cjs <sfc|gb> <ROM> <コマ数> [絵の書き出し先.rgba]
//   1行の JSON を出す：速さ，絵・本体 RAM・音の指紋（core/web2_check.py が Mac 用のコアと比べる）
const fs = require("fs"), path = require("path"), [, , sys, file, n, out] = process.argv, zlib = require("zlib");
(async () => {
  const M = await require(path.join(__dirname, "../.cache/core/web/" + sys + ".js"))({ print() {}, printErr() {} }); M.FS.mkdir("/save"); M.FS.mkdir("/rom"); if (M._retro_ds_random) M._retro_ds_random(0);      // 乱数を毎回同じに
  let rom = fs.readFileSync(file); if (sys === "sfc" && rom.length % 1024 === 512) rom = rom.subarray(512);
  const p = M._malloc(rom.length); M.HEAPU8.set(rom, p); if (!M._w_load(M.stringToNewUTF8("/rom/game." + sys), p, rom.length, 1)) { console.log(JSON.stringify({ ok: false })); process.exit(1); }
  const crc = (b) => zlib.crc32(b) >>> 0, w = M._w_width(), h = M._w_height(), pic = () => { const a = M._w_frame(), o = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) o.set(M.HEAPU8.subarray(a + y * 1024, a + y * 1024 + w * 4), y * w * 4); return o; };
  const mem = (a, k) => { const q = M._malloc(k); M._retro_ds_peek32(a, q, k); const o = Buffer.from(M.HEAPU8.slice(q, q + k)); M._free(q); return o; }, R = sys === "sfc" ? [0x7E0000, 0x20000] : [0xC000, 0x2000];
  const N = +n, pics = [], ts = []; let snd = 0;
  for (let i = 1; i <= N; i++) { M._w_pad(0, i % 120 < 6 ? 8 : i % 120 >= 60 && i % 120 < 66 ? 256 : 0); const t = performance.now(); M._w_run(1, 0); ts.push(performance.now() - t); snd = zlib.crc32(M.HEAPU8.subarray(M._w_audio(), M._w_audio() + M._w_audio_len() * 4), snd) >>> 0; M._w_audio_clear(); if (i % 300 === 0) pics.push([crc(pic()), crc(mem(...R))]); }
  const s = M._retro_serialize_size(), q = M._malloc(s), sv = M._retro_serialize(q, s); M._w_run(30, 0); const a = crc(pic()); const ld = M._retro_unserialize(q, s); M._w_run(30, 0); const b = crc(pic());
  if (out) fs.writeFileSync(out, pic()); const o = ts.slice(60).sort((x, y) => x - y);
  console.log(JSON.stringify({ ok: true, fps: M._w_fps(), rate: M._w_rate(), ms: +(ts.reduce((x, y) => x + y) / N).toFixed(2), p99: +o[Math.floor(o.length * .99)].toFixed(2), max: +o[o.length - 1].toFixed(2), state: !!sv && !!ld && a === b, heapMB: M.HEAPU8.length / 1048576, snd, pics }));
})();
