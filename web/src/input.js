// 操作：キーボード（1P・2P），ゲームパッド．割り当ては設定に入れる．GPLv3
// キーは event.code（キーの場所）で見るので，日本語配列・英語配列・かな入力のどれでも同じ場所が効く
export const BIT = { b: 1, select: 4, start: 8, up: 16, down: 32, left: 64, right: 128, a: 256, y: 2, x: 512, l: 1024, r: 2048 };
export const NAMES = ["up", "down", "left", "right", "a", "b", "start", "select"], EXTRA = ["rew", "fast", "menu"], MORE = ["x", "y", "l", "r"];      // MORE はスーパーファミコンだけ
const KEYS = { up: ["ArrowUp"], down: ["ArrowDown"], left: ["ArrowLeft"], right: ["ArrowRight"], a: ["KeyX"], b: ["KeyZ"], start: ["Enter"], select: ["Backspace", "ShiftRight"], x: ["KeyS"], y: ["KeyA"], l: ["KeyC"], r: ["KeyV"], fast: ["Tab"], menu: ["Escape", "KeyP"],
  "2up": ["KeyR"], "2down": ["KeyF"], "2left": ["KeyD"], "2right": ["KeyG"], "2a": ["KeyW"], "2b": ["KeyQ"], "2start": ["Digit1"], "2select": ["Digit2"], rew: ["KeyE"] };      // rew＝巻き戻し．あとから足したので最後に置く（同じキーを自分でほかに割り当てている人は，そちらが勝つ）
const PAD = { up: [12], down: [13], left: [14], right: [15], a: [1, 3], b: [0, 2], start: [9], select: [8], rew: [4, 6], fast: [5, 7], menu: [16, 10],
  "s.a": [1], "s.b": [0], "s.x": [3], "s.y": [2], "s.l": [4], "s.r": [5], "s.start": [9], "s.select": [8], "s.rew": [6], "s.fast": [7] };      // 頭に s. の付く物はスーパーファミコン用（ボタンが多いので別に持つ）
export class Input {
  /** h = {get(k), set(k,v), pad(port, mask), fast(on), rewind(on), menu(), nav(k), playing()} */
  constructor(h) { this.h = h; this.down = new Set(); this.k = [0, 0]; this.g = [0, 0]; this.t = 0; this.sent = [0, 0]; this.was = {}; this.fastK = this.fastG = this.rewK = this.rewG = this.rewT = false; this.learn = null; this.names = {}; this.sys = "nes"; }
  keysOf(n) { const v = this.h.get("web.key." + n); return v ? v.split(",") : n === "rew" ? KEYS.rew.filter((c) => !Object.keys(KEYS).some((m) => m !== n && this.keysOf(m).includes(c))) : KEYS[n]; }
  /** いまの機種で使う割り当て */
  now(n) { return this.padOf(this.sys === "sfc" && "s." + n in PAD ? "s." + n : n); }
  padOf(n) { const v = this.h.get("web.pad." + n); return v ? v.split(",").map(Number) : /rew$/.test(n) ? PAD[n].filter((i) => !Object.keys(PAD).some((m) => m !== n && m.startsWith("s.") === n.startsWith("s.") && this.padOf(m).includes(i))) : PAD[n]; }
  actionOf(code) { for (const n in KEYS) if (this.keysOf(n).includes(code)) return n; return null; }
  /** 割り当てる．ほかで使っていた所からは外す */
  bind(n, code) { const old = this.keysOf(n)[0] || KEYS[n][0]; for (const m in KEYS) if (m !== n && this.keysOf(m).includes(code)) { const r = this.keysOf(m).filter((c) => c !== code); this.h.set("web.key." + m, (r.length ? r : [old]).join(",")); } this.h.set("web.key." + n, code); }
  bindPad(n, i) { const old = this.padOf(n)[0] ?? PAD[n][0]; for (const m in PAD) if (m !== n && m !== "menu" && n !== "menu" && m.startsWith("s.") === n.startsWith("s.") && this.padOf(m).includes(i)) { const r = this.padOf(m).filter((c) => c !== i); this.h.set("web.pad." + m, (r.length ? r : [old]).join(",")); } this.h.set("web.pad." + n, String(i)); }
  reset() { for (const n in KEYS) this.h.set("web.key." + n, ""); for (const n in PAD) this.h.set("web.pad." + n, ""); }
  /** true なら，ブラウザにはその操作をさせない */
  key(e, on) {
    if (this.learn && on) { if (this.learn.key) { const f = this.learn; this.learn = null; f.key(e.code === "Escape" ? null : e.code); } return true; }
    const n = this.actionOf(e.code); if (e.metaKey || e.altKey || e.ctrlKey && !/^Control/.test(e.code)) { if (!on) this.drop(e.code); return false; }
    if (!n) return false; if (!this.h.playing()) { if (!on || e.repeat && !/up|down|left|right/.test(n)) return false; const m = n.replace("2", ""); if (n[0] === "2" || !/^(up|down|left|right|start|menu)$/.test(m)) return false; return this.h.nav(m === "menu" ? "b" : m === "start" ? "a" : m); }
    if (n === "menu") { if (on && !e.repeat) this.h.menu(); return true; } if (n === "fast") { this.fastK = on; this.go(); return true; } if (n === "rew") { this.rewK = on; this.go(); return true; }
    if (on) this.down.add(e.code); else this.down.delete(e.code); this.go(); return true;
  }
  drop(code) { this.down.delete(code); this.go(); }
  clear() { this.down.clear(); this.fastK = this.fastG = this.rewK = this.rewG = this.rewT = false; this.t = 0; this.g = [0, 0]; this.go(); }
  /** 画面の巻き戻しボタン（帯と，スマートフォンのボタン） */
  rew(on) { this.rewT = on; this.go(); }
  touch(mask) { this.t = mask; this.go(); }
  go() {
    const m = [0, 0]; for (const c of this.down) { const n = this.actionOf(c); if (!n) continue; n[0] === "2" ? m[1] |= BIT[n.slice(1)] : m[0] |= BIT[n] || 0; } m[0] |= this.g[0] | this.t; m[1] |= this.g[1]; if (this.sys !== "sfc") { m[0] &= ~0xE02; m[1] &= ~0xE02; }
    for (let p = 0; p < 2; p++) { if ((m[p] & 192) === 192) m[p] &= ~192; if ((m[p] & 48) === 48) m[p] &= ~48; if (m[p] !== this.sent[p]) { this.sent[p] = m[p]; this.h.pad(p, m[p]); } }      // 左右・上下の同時押しは，実機の十字キーでは起きない
    const f = this.fastK || this.fastG; if (f !== this.f) { this.f = f; this.h.fast(f); } const r = this.rewK || this.rewG || this.rewT; if (r !== this.r) { this.r = r; this.h.rewind(r); }
  }
  /** パッドを読む．navs＝見えている窓の navigator（隠れた窓ではパッドの値が止まるため，両方から読む） */
  poll(navs) {
    const by = new Map(); for (const n of navs) { let l = []; try { l = n.getGamepads ? n.getGamepads() : []; } catch (e) {} for (const p of l || []) if (p && p.connected) { const o = by.get(p.index); if (!o || p.timestamp > o.timestamp) by.set(p.index, p); } }
    const list = [...by.values()].sort((a, b) => a.index - b.index), flip = this.h.get("web.padfirst") === "2" ? 1 : 0; this.count = list.length; this.fastG = this.rewG = false; const g = [0, 0];
    list.slice(0, 2).forEach((p, i) => {
      const on = (j) => p.buttons[j] && (p.buttons[j].pressed || p.buttons[j].value > .5), was = this.was[p.index] || (this.was[p.index] = new Set()), nowOn = new Set(); p.buttons.forEach((_, j) => { if (on(j)) nowOn.add(j); });
      if (this.learn && this.learn.pad) { for (const j of nowOn) if (!was.has(j)) { const f = this.learn; this.learn = null; f.pad(j); break; } this.was[p.index] = nowOn; return; }
      let m = 0; for (const n of this.sys === "sfc" ? [...NAMES, ...MORE] : NAMES) if (this.now(n).some(on)) m |= BIT[n]; const x = p.axes[0] || 0, y = p.axes[1] || 0; if (x < -.45) m |= 64; if (x > .45) m |= 128; if (y < -.45) m |= 16; if (y > .45) m |= 32;
      if (p.mapping !== "standard" && p.axes.length > 9) { const h = Math.round((p.axes[9] + 1) * 3.5); if (h >= 0 && h < 8 && Math.abs(p.axes[9]) <= 1.01) m |= [16, 144, 128, 160, 32, 96, 64, 80][h]; }      // 十字キーが1本の軸で届くパッド
      const o = this.was["m" + p.index] || 0, add = m & ~o; this.was["m" + p.index] = m; if (this.now("menu").some((j) => nowOn.has(j) && !was.has(j)) || (m & 12) === 12 && (o & 12) !== 12) { this.was[p.index] = nowOn; if (this.h.playing()) this.h.menu(); else this.h.nav("b"); return; }
      this.was[p.index] = nowOn; if (!this.h.playing()) { for (const [b, k] of [[16, "up"], [32, "down"], [64, "left"], [128, "right"], [256, "a"], [1, "b"], [8, "a"]]) if (add & b) { this.h.nav(k); break; } return; }
      if (this.now("fast").some(on)) this.fastG = true; if (this.now("rew").some(on)) this.rewG = true; g[(i + flip) % 2] |= m;
    }); this.g = this.h.playing() ? g : [0, 0]; this.go();
  }
}
const KN = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Space: "Space", Enter: "Enter", Backspace: "Back space", ShiftRight: "右 Shift", ShiftLeft: "左 Shift", ControlLeft: "左 Ctrl", ControlRight: "右 Ctrl", Escape: "Esc", Tab: "Tab" };
/** キーの場所の名前．使っている配列の字が分かるブラウザでは，その字で出す */
export function keyName(c, map, en) { if (KN[c]) return en ? KN[c].replace("右", "Right").replace("左", "Left") : KN[c]; const m = map && map.get(c); return m ? m.toUpperCase() : c.replace(/^(Key|Digit)/, "").replace("Numpad", "10key "); }
