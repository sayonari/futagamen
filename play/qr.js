// QR コードを作る（8ビットの文字だけ，版 1〜20）．JIS X 0510 / ISO/IEC 18004 の手順を自前で書いた物で，外部の部品は使っていない．GPLv3
//   matrix("文字") → {n, get(x, y)}　／　draw(canvas, "文字", 1マスの画素)
const EC = { L: [[7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28], [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8]], M: [[10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26], [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16]] };
const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = r << 1 ^ (r >> 7) * 0x11D; if (b >> i & 1) r ^= a; } return r & 255; };
const raw = (v) => { let r = (16 * v + 128) * v + 64; if (v > 1) { const a = (v / 7 | 0) + 2; r -= (25 * a - 10) * a - 55; if (v > 6) r -= 36; } return r; };      // データに使えるマスの数
const gen = (n) => { const g = Array(n).fill(0); g[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { g[j] = mul(g[j], root); if (j + 1 < n) g[j] ^= g[j + 1]; } root = mul(root, 2); } return g; };
const rem = (d, g) => { const r = Array(g.length).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); for (let i = 0; i < g.length; i++) r[i] ^= mul(g[i], f); } return r; };

export function matrix(text) {
  const data = new TextEncoder().encode(text); let v = 0, lv = "", cap = 0;
  pick: for (v = 1; v <= 20; v++) for (lv of v <= 9 ? ["M", "L"] : ["L"]) { cap = (raw(v) >> 3) - EC[lv][0][v - 1] * EC[lv][1][v - 1]; if (4 + (v < 10 ? 8 : 16) + data.length * 8 <= cap * 8) break pick; }      // 小さくできる方を優先し，同じ大きさなら誤りに強い M
  if (v > 20) throw new Error("QR: 長すぎる");
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >>> i & 1); }; put(4, 4); put(data.length, v < 10 ? 8 : 16); for (const b of data) put(b, 8); put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length & 7) bits.push(0); for (let p = 0xEC; bits.length < cap * 8; p ^= 0xEC ^ 0x11) put(p, 8);
  const bytes = []; for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  // 区切りごとに誤り訂正を付けて，たがいちがいに並べる
  const nb = EC[lv][1][v - 1], el = EC[lv][0][v - 1], tot = raw(v) >> 3, short = nb - tot % nb, sl = (tot / nb | 0) - el, g = gen(el), bl = []; for (let i = 0, k = 0; i < nb; i++) { const d = bytes.slice(k, k += sl + (i < short ? 0 : 1)); bl.push([d, rem(d, g)]); }
  const out = []; for (let i = 0; i <= sl; i++) for (const b of bl) if (i < b[0].length) out.push(b[0][i]); for (let i = 0; i < el; i++) for (const b of bl) out.push(b[1][i]);
  // 決まった模様
  const n = v * 4 + 17, M = Array.from({ length: n }, () => new Uint8Array(n)), F = Array.from({ length: n }, () => new Uint8Array(n)), set = (x, y, d) => { if (x < 0 || y < 0 || x >= n || y >= n) return; M[y][x] = d ? 1 : 0; F[y][x] = 1; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  if (v > 1) { const na = (v / 7 | 0) + 2, st = Math.floor((v * 8 + na * 3 + 5) / (na * 4 - 4)) * 2, at = [6]; for (let p = n - 7; at.length < na; p -= st) at.splice(1, 0, p); at.forEach((ax, i) => at.forEach((ay, j) => { if (i === 0 && j === 0 || i === 0 && j === na - 1 || i === na - 1 && j === 0) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(ax + x, ay + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); })); }
  const fmt = (m) => { const d = (lv === "L" ? 1 : 0) << 3 | m; let r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537; const b = (d << 10 | r) ^ 0x5412, q = (i) => b >>> i & 1; for (let i = 0; i <= 5; i++) set(8, i, q(i)); set(8, 7, q(6)); set(8, 8, q(7)); set(7, 8, q(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, q(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, q(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, q(i)); set(8, n - 8, 1); };
  fmt(0); if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1F25; const b = v << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = i / 3 | 0; set(a, c, b >>> i & 1); set(c, a, b >>> i & 1); } }
  let k = 0; for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let w = 0; w < n; w++) for (let j = 0; j < 2; j++) { const x = r - j, y = (r + 1 & 2) === 0 ? n - 1 - w : w; if (!F[y][x] && k < out.length * 8) { M[y][x] = out[k >>> 3] >>> 7 - (k & 7) & 1; k++; } } }
  // いちばん読みやすい模様（減点の少ないもの）を選ぶ
  const RULE = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2], flip = (m) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && RULE[m](x, y) === 0) M[y][x] ^= 1; };
  const bad = () => { let s = 0, dark = 0; const line = (f) => { let run = 0, c = -1, h = ""; for (let i = 0; i < n; i++) { const d = f(i); h += d; if (d === c) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { c = d; run = 1; } } for (const p of ["10111010000", "00001011101"]) for (let i = h.indexOf(p); i >= 0; i = h.indexOf(p, i + 1)) s += 40; }; for (let i = 0; i < n; i++) { line((x) => M[i][x]); line((y) => M[y][i]); } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) s += 3; } return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10; };
  let best = 0, low = 1e9; for (let m = 0; m < 8; m++) { flip(m); fmt(m); const s = bad(); if (s < low) { low = s; best = m; } flip(m); } flip(best); fmt(best);
  return { n, version: v, level: lv, get: (x, y) => M[y][x] === 1 };
}
export function draw(cv, text, k) { const q = matrix(text), w = q.n + 8; k = k || Math.max(3, Math.floor(420 / w)); cv.width = cv.height = w * k; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w * k, w * k); g.fillStyle = "#000"; for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) if (q.get(x, y)) g.fillRect((x + 4) * k, (y + 4) * k, k, k); return q; }
