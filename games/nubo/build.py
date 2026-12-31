"""ぬ～ぼ～の素材．手元の ROM から assets/data.js（画面 186 枚の並びと，マスの組み立て表）だけを作る．絵は，遊んでいるゲームの VRAM から下画面が描く
  画面：バンク 3 の $4002 から 2 バイトずつの番地．世界は横 10×縦 19 画面で，1画面は 10×9 マス（90 バイト．マス＝16×16）
  マス：バンク 7 の $4000＋面×2 の番地から，4 バイトずつ（左上・右上・左下・右下の絵の番号）"""
import base64, json, os


def owner(x, y):
    """世界のどこが，どの面か（面の番号 0〜7＝島，りす 1・2，もぐら 1・2，とり 1・2，さいご）"""
    if y in (2, 3): return 6
    if 4 <= y <= 7: return 2 if x <= (5 if y == 4 else 6) else 4
    if y == 8: return 0 if x <= 4 else 2 if x <= 6 else 4
    if y == 9: return 0 if x <= 6 else 4
    if 10 <= y <= 12: return 3 if x <= 4 else 5
    return (7 if x <= 5 else 1) if y >= 13 else -1


def build(g, theme, rom):
    p = lambda b, a: rom[b * 0x4000 + (a & 0x3FFF)] | rom[b * 0x4000 + (a & 0x3FFF) + 1] << 8; none = p(3, 0x4002); b64 = lambda b: base64.b64encode(bytes(b)).decode(); S, W = [], []
    for i in range(186):
        q = p(3, 0x4000 + i * 2); o = owner(i % 10, i // 10); ok = q != none and o >= 0; W.append(o if ok else -1); S.append(b64(rom[3 * 0x4000 + (q & 0x3FFF):][:90]) if ok else "")
    M = [b64(rom[7 * 0x4000 + (p(7, 0x4000 + k * 2) & 0x3FFF):][:1024]) for k in range(8)]
    open(os.path.join(theme, "assets", "data.js"), "w").write("window.NB = " + json.dumps({"s": S, "w": W, "m": M}, separators=(",", ":")) + ";\n")
