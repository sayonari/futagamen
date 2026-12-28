"""profile.json を作る．番地は，作者のソース（v0.04＝コミット ccd27cc）を ca65 / ld65（nrom128.x）で組み立てて出したラベル．
作者の変換プログラムが作る文章と音の表は，同じ名前の空の札で代えた（変数の番地には関わらない）．組んだ命令と公開 ROM の命令を，番地の読み書きまで含めて突き合わせて一致を確かめた"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = dict(nmis=0x30, st=0x3C, np=0x3D, pr=0x53, side=0x54, left=0x305, day=0x3DB, hour=0x3DC, s100=0x3D9, s1=0x3DA, tip=0x3E2, tipt=0x3E3, lost=0x3D8)
Y = dict(silo=(0x3E4, 2), houses=(0x3CC, 12), mx=(0x3E8, 20), mxl=(0x3FC, 20), my=(0x410, 20), myl=(0x424, 20), dxh=(0x438, 20), dxl=(0x44C, 20), dyh=(0x460, 20), dyl=(0x474, 20), mtype=(0x49C, 20), mtgt=(0x4B0, 20), mtime=(0x4C4, 4), dsty=(0x4D8, 4), cx=(0x4DE, 2), cy=(0x4E2, 2), ex=(0x4EE, 8), ey=(0x4F6, 8), et=(0x4FE, 8), oam=(0x200, 2))
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in U.items()] + [f(k, a, n, "bytes") for k, (a, n) in Y.items()]
x = [f("page", 0x12000, 1, "u8"), f("tick", 0x1224B, 1, "u8")]
json.dump({"id": "THWT", "name": "Thwaite", "platform": "NES", "gameIds": ["%08X" % zlib.crc32(open(R + "/thwaite.nes", "rb").read()[16:])], "dataPoints": d, "extPoints": x}, open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)
