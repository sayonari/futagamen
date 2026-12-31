"""スーパーマリオランドDX（色つきの改造版）の素材：コースの並びは元のゲーム（games/sml/build.py）と同じ形．足した物は，世界ごとの絵 384 枚×2（場所は recipe.json）と，コースごとの 絵→色の組の表（$3184C から $180 おき），色（その $78 前から 7 組）"""
import base64, importlib.util, json, os
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sml", "build.py"); s = importlib.util.spec_from_file_location("sml_build", S); B = importlib.util.module_from_spec(s); s.loader.exec_module(B)


def build(g, theme, rom):
    b64 = lambda b: base64.b64encode(bytes(b)).decode(); B.build(g, theme, rom); f = os.path.join(theme, "assets", "data.js"); D = json.loads(open(f, encoding="utf-8").read()[len("window.SML = "):-2]); art = []
    for l in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "recipe.json"))):
        a = bytearray(768 * 16)
        for t, n, p in l: a[t * 16:(t + n) * 16] = rom[p:p + n * 16]
        art.append(b64(a))
    D["art"] = art; D["key"] = "smldx_ds"; D["col"] = [{"a": b64(rom[q:q + 256]), "p": b64(rom[0x314CC:0x314D4] + rom[q - 0x78:q - 0x40])} for q in (0x3184C + 0x180 * i for i in range(12))]
    open(f, "w", encoding="utf-8").write("window.SML = " + json.dumps(D, separators=(",", ":")) + ";\n")
