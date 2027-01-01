"""海外版（米国版など）の ROM への読み替え．games/<id>/us.json の内容を，写しの game.json・profile.json・ds.js に重ねる．
番地も絵も日本版と同じゲームが多いので，プログラムは日本版と共用し，違う所だけを us.json に書く（形は tools/usroot.py の頭）．
Mac の作業場（usroot.py），端末（ondevice.py），ブラウザ（webbuild.py），梱包（pack_app.py）が同じこれを使う"""
import json, os, shutil

DS_HEAD = 'window.DS_TAG = "%s";\n'


# [multi] 日本版の別の版（1.0・Rev 1 など）は games/<id>/alt.json に書く：
#   {"label": "1.2版", "labelEn": "v1.2",          … game.json の ROM の版の名前
#    "alt": [{"tag": "v10", "crc": "3322EFFC", "label": "1.0版", "labelEn": "v1.0", "rom": "roms/ の中の名前", "points": {番地の id: "0x番地"（違う分だけ）}}]}
#   題名が「元の題名（版の名前）」で変になる本だけ，"title" と "titleEn" も書く
# 棚では us.json と同じく <id>_<tag> という別の1本になる（保存と記録を版ごとに分けるため）．tag は英小文字と数字だけ
# この印の間と「, tag=US」「, tag=tag」は，米国版の素材の版の計算（pack_app.py）から除く＝使う人の端末で，米国版の素材を作り直させない
US = "us"


def versions(games, gid):
    """(基準の版と別の版の名前, 別の版の一覧)．alt.json が無ければ ({}, [])"""
    p = os.path.join(games, gid, "alt.json")
    if not os.path.exists(p): return {}, []
    with open(p, encoding="utf-8") as h: d = json.load(h)
    return d, d["alt"]


def tags(games, gid):
    """そのゲームの，基準のほかの版の印：["us", "v10", …]"""
    return (["us"] if load(games, gid) else []) + [a["tag"] for a in versions(games, gid)[1]]


# [/multi]
def load(games, gid, tag=US):
    # [multi]
    if tag != US: return next((a for a in versions(games, gid)[1] if a["tag"] == tag), None)
    # [/multi]
    p = os.path.join(games, gid, "us.json")
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None


def profile(p, us):
    left = dict(us.get("points", {}))
    for q in p["dataPoints"] + p.get("extPoints", []):
        if q["id"] in left: q["addresses"]["default"] = left.pop(q["id"])
    assert not left, "us.json の points に，profile.json に無い id がある：%s" % left
    p["gameIds"] = [us["crc"]]; return p


def _edit(path, f):
    with open(path, encoding="utf-8") as h: d = f(json.load(h))
    with open(path, "w", encoding="utf-8") as h: json.dump(d, h, ensure_ascii=False, indent=1)


def apply(root, gid, tag=US):
    """root の中の games/<gid>/ と lib/ds.js を，その場で海外版用に書きかえる（写しにだけ使うこと）"""
    us = load(os.path.join(root, "games"), gid); d = os.path.join(root, "games", gid)
    # [multi]
    if tag != US: us = load(os.path.join(root, "games"), gid, tag)
    # [/multi]
    _edit(os.path.join(d, "game.json"), lambda j: {**j, "crc": us["crc"], "tag": us["tag"]}); _edit(os.path.join(d, "profile.json"), lambda p: profile(p, us))
    p = os.path.join(root, "lib", "ds.js"); s = open(p, encoding="utf-8").read(); h = DS_HEAD % us["tag"]
    if not s.startswith(h):
        with open(p, "w", encoding="utf-8") as f: f.write(h + s)


def workroot(root, gid, tag="us"):
    """root/<tag>/ に，そのゲームだけの作業場を写しで作り，その場所を返す．できていれば作り直さない（途中の素材 .cache は残す）"""
    w = os.path.join(root, tag); d = os.path.join(w, "games", gid)
    if not os.path.exists(os.path.join(d, ".done")):
        shutil.rmtree(os.path.join(w, "games"), ignore_errors=True)
        for k in ("tools", "lib"): shutil.rmtree(os.path.join(w, k), ignore_errors=True); shutil.copytree(os.path.join(root, k), os.path.join(w, k), ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copytree(os.path.join(root, "games", gid), d, ignore=shutil.ignore_patterns("__pycache__")); apply(w, gid, tag=tag); open(os.path.join(d, ".done"), "w").close()
    return w
