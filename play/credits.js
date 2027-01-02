// 作者と権利の表示．自作・ほかの作者の作品・使う人の ROM の3通り．文はここだけに書く．GPLv3
import { L } from "./lib.js";
export const OWN = { ja: ["作 大学教員 西村良太／さよなりω（制作：Claude Code ほか AI）", "GPLv3"], en: ["By Ryota Nishimura, university faculty / さよなりω (Sayonari ω), made with Claude Code and other AI", "GPLv3"] };
const X = {
  free: ["無料です．お金を求めることはありません．", "Free of charge. You will never be asked for money."],
  own: ["絵・音・文・プログラムのすべてを，このために作ったオリジナル作品です．GNU GPL バージョン 3（またはそれ以降）のもとで，だれでも遊び，調べ，直し，配ることができます．保証はありません．", "An original work: art, music, text and code were all made for this project. Under the GNU GPL version 3 or later, anyone may play, study, change and share it. It comes with no warranty."],
  romS: ["ROM はあなたの物．このソフトの権利は各社にあります", "The ROM is yours. Rights to this game belong to their owners"], romL: ["下画面は非公式", "Unofficial lower screen"],
  rom: ["ROM は，あなたが用意してこのブラウザに入れた物です．このソフトの著作権・商標などの権利は，それぞれの会社にあります．", "You supplied this ROM and it stays in this browser. Copyright, trademarks and other rights in the game belong to their respective owners."],
  panel: ["下画面はフタガメン（大学教員 西村良太／さよなりω，GPLv3）が作った物で，ゲーム会社の公式の物ではありません．地図や絵は，あなたの ROM からこのブラウザの中で作ります．", "The lower screen was made by Futagamen (Ryota Nishimura, university faculty / さよなりω, GPLv3). It is not an official product of any game company. Its maps and pictures are made from your ROM, inside this browser."],
  gpanel: ["下画面はフタガメンが作った物で，作品の作者が作った物ではありません．", "The lower screen was made by Futagamen, not by the author of the game."],
  nc: ["営利目的では使えない条件の作品です．", "This work may not be used commercially."], nd: ["手を加えた物を配れない条件の作品です．ここでは，作者が公開した ROM をそのまま使っています．", "Modified versions may not be distributed. The ROM is used here exactly as published."],
  author: ["作者", "Author"], lic: ["条件", "License"], home: ["作者のページ", "Author's page"], src: ["ソース", "Source"], full: ["条件の全文", "Full license text"], more: ["作者と権利", "Credits & rights"], used: ["使っている物と条件", "Software used & licenses"], role: ["役目", "Used for"], name: ["名前", "Name"], who: ["作者", "Author"],
  mine: ["フタガメン（下画面のプログラム，画面，つなぎの部分）", "Futagamen (lower screens, interface, glue code)"], fonts: ["書体", "Fonts"], fontsW: ["画面の字は，お使いの機械に入っている書体で表示します．書体のファイルは配っていません．自作ゲームの中の字体は自作です．", "Text uses the fonts already on your device. No font files are distributed. Lettering inside the original games was drawn for them."],
  emu: ["ファミコンを動かす部分（改造版）", "Runs Famicom / NES games (modified version)"], emuS: ["スーパーファミコンを動かす部分（改造版）", "Runs Super Famicom games (modified version)"], emuG: ["ゲームボーイを動かす部分（改造版）", "Runs Game Boy games (modified version)"], run: ["ブラウザで動かすための土台", "Runtime for running in the browser"], py: ["あなたの ROM から下画面の絵を作る部分", "Makes lower-screen pictures from your ROM"], guest: ["同梱している，ほかの作者の作品", "Included works by other authors"], textL: ["条件の全文を開く", "Open the full texts"], tMain: ["Mesen，Supafaust，SameBoy などと，フタガメン自身（GPLv3）", "Mesen, Supafaust, SameBoy and others, and Futagamen itself (GPLv3)"], tPy: ["Pyodide，Python，NumPy，Pillow", "Pyodide, Python, NumPy, Pillow"],
};
const i = () => en() ? 1 : 0, t = (k) => X[k][i()], pick = (v) => v && typeof v === "object" && !Array.isArray(v) ? v[en() ? "en" : "ja"] || v.ja || v.en || "" : Array.isArray(v) ? v[i()] || v[0] || "" : v || "";
export const word = t;
const link = (u, s) => /^https?:\/\//.test(u || "") ? `<a class="lk" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s)}</a>` : "";
export const isGuest = (g) => !!g.guest;
const apart = (g) => !g.guest && !!(g.credit && g.credit.creditJa);      // 自作のうち，フタガメンとは条件の違う別の作品
/** いつも見える短い1行：[だれの物か, 条件] */
export function short(g) {
  if (g.guest || apart(g)) { const c = g.credit || {}; const a = en() ? c.creditEn : c.creditJa; return a ? [a, ""] : [(en() ? "By " : "作 ") + pick(c.author), pick(c.license)]; }      // creditJa／creditEn には条件も書いてある
  return g.original ? OWN[en() ? "en" : "ja"] : [t("romS"), t("romL")];
}
const texts = (g) => g.credit.texts.map((f) => `<button class="lk" data-f data-text="credits/${esc(g.id)}/${esc(f)}">${esc(f)}</button>`).join("");
/** 遊ぶ前の案内（点滅など） */
export const warn = (g) => (g.credit && (en() ? g.credit.warnEn : g.credit.warnJa)) || "";
/** くわしい表示 */
export function long(g) {
  const c = g.credit || {}, p = (s) => s ? `<p>${esc(s)}</p>` : ""; if (g.guest || apart(g)) return `<dl><dt>${t("author")}</dt><dd>${esc(pick(c.author))}</dd><dt>${t("lic")}</dt><dd>${esc(pick(c.license))}</dd></dl>${p(en() ? c.creditLongEn || pick(c.creditLong) : pick(c.creditLong))}${c.nc ? p(t("nc")) : ""}${c.nd ? p(t("nd")) : ""}${g.guest && g.theme ? p(t("gpanel")) : ""}<div class="row">${link(c.homeUrl, t("home"))}${link(c.sourceUrl, t("src"))}${link(c.licenseUrl, t("lic"))}</div>${c.texts ? `<p>${t("full")}</p><div class="row">${texts(g)}</div>` : ""}<p>${t("free")}</p>`;
  if (g.original) return `<p><b>${esc(OWN[en() ? "en" : "ja"][0])}</b></p>${p(t("own"))}<div class="row">${link(L.src, t("src"))}<button class="lk" data-f data-text="licenses.txt">${t("full")}</button></div><p>${t("free")}</p>`;
  return p(t("rom")) + p(t("panel")) + `<div class="row">${link(L.src, t("src"))}<button class="lk" data-f data-text="licenses.txt">${t("full")}</button></div><p>${t("free")}</p>`;
}
/** 使っている物の一覧 */
export function used(builder) {
  const row = (a) => `<tr>${a.map((x, k) => `<${k ? "td" : "th"}>${x}</${k ? "td" : "th"}>`).join("")}</tr>`, G = L.games.filter((g) => g.guest);
  return `<h2>${t("used")}</h2><p><b>${t("free")}</b></p><p>${esc(OWN[en() ? "en" : "ja"][0])}</p><table>${row([t("name"), t("role"), t("who"), t("lic")])}${[[t("mine"), "", en() ? "Ryota Nishimura / さよなりω" : "西村良太／さよなりω", "GPLv3+"], ["Mesen（libretro）", t("emu"), "M. Bibaud", "GPLv3"], ["Supafaust（Mednafen）", t("emuS"), "Mednafen Team", "GPLv2+"], ["SameBoy", t("emuG"), "Lior Halphon", "Expat (MIT)"], ["Emscripten, musl, libc++", t("run"), "The Emscripten authors, Rich Felker, LLVM", "MIT / Apache 2.0"], ...(builder ? [["Pyodide", t("py"), "The Pyodide contributors", "MPL 2.0"], ["Python", t("py"), "Python Software Foundation", "PSF"], ["NumPy", t("py"), "NumPy Developers", "BSD 3-Clause"], ["Pillow", t("py"), "Jeffrey A. Clark and contributors", "MIT-CMU"]] : [])].map(row).join("")}</table><p>${t("fonts")}：${t("fontsW")}</p>${G.length ? `<h3>${t("guest")}</h3><table>${G.map((g) => row([esc(en() ? g.titleEn || g.title : g.title), esc(short(g)[0]), esc(pick(g.credit.license))])).join("")}</table>${G.some((g) => g.credit && g.credit.nc) ? `<p>${esc(T("ab4"))}</p>` : ""}` : ""}<h3>${t("textL")}</h3><div class="row"><button class="bt sm" data-f data-text="licenses.txt">${t("tMain")}</button>${builder ? `<button class="bt sm" data-f data-text="builder/vendor/pyodide/LICENSES.txt">${t("tPy")}</button>` : ""}</div>${[...G, ...L.games.filter(apart)].filter((g) => g.credit.texts).map((g) => `<p><b>${esc(en() ? g.titleEn || g.title : g.title)}</b>　${texts(g)}</p>`).join("")}`;
}
