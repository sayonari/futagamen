"""場所の呼び名（自分で付けた短い名前）と，マスの材質（色を付けるため）"""
WORLD = ["とう", "たいりくの せかい", "うみの せかい", "そらの せかい", "とかいの せかい", "とびらの むこう", "とうの そと", "らくえん"]
FLOORS = 23
P = {}
def _s(w, n, *ids):
    for i in ids: P[i] = (w, n)
_s(1, "たいりく", 0x58); _s(1, "えいゆうの まち", 0x4F, 0xC5); _s(1, "まちの いえ", 0x57, 0x5A); _s(1, "たての しろ", 0x5B); _s(1, "よろいの しろ", 0x5C); _s(1, "みなみの むら", 0x5D); _s(1, "とうぞくの どうくつ", *range(0x5E, 0x63)); _s(1, "つるぎの しろ", 0x63, 0x64, 0x65)
_s(2, "うみ", 0x66); _s(2, "みなとの まち", 0x67); _s(2, "うみの どうくつ", 0x68, 0x69); _s(2, "ひがしの しまの まち", 0x6A); _s(2, "ヤシの しま", 0x6B); _s(2, "うみの そこ", 0x6C, 0x70, 0x71); _s(2, "うみの そこの まち", 0x6D); _s(2, "かいていの どうくつ", 0x6E, 0x6F); _s(2, "りゅうぐうじょう", *range(0x72, 0x76)); _s(2, "なぞなぞの こや", 0x76, 0xC3); _s(2, "しろの たからべや", 0x77, 0x78, 0x79)
_s(3, "そら", 0x7A); _s(3, "そらの まち", 0x7B); _s(3, "もりの アジト", 0x7C); _s(3, "ふゆうじょうの なか", 0x7D, 0x7E, 0x80, 0x87, 0x7F, 0x81); _s(3, "くもの なかの まち", 0x82); _s(3, "ふゆうじょう", 0x83, 0x84, 0x85, 0x86, 0xC2)
_s(4, "とかい", 0x88, 0x18); _s(4, "ちかてつ", 0x89, 0x8A, 0x8B, 0x91, 0x92, 0x9C, 0x9D, *range(0xB6, 0xBD)); _s(4, "なんせいの まち", 0x8C, 0x8F, 0xA4); _s(4, "まちの なか", 0x8D, 0x8E, 0x90, 0xA5, 0xBF); _s(4, "としょかん", 0x93, 0x94); _s(4, "あきば", *range(0x95, 0x9A)); _s(4, "アメヨコ", 0x9A); _s(4, "ちかの ぬけみち", 0x9E, 0x9F); _s(4, "げんぱつ", *range(0xA0, 0xA4)); _s(4, "こうそうビル", 0x9B, *range(0xA6, 0xB6), 0xBD); _s(4, "でんしゃ", 0xC1, 0xC4)
_s(5, "とびらの むこう", 0x00, 0x47, 0x48, 0x49, 0x4B, 0x4C, 0x4D, 0x4E, 0x50, 0x51, 0x52, 0x53, 0x54, 0x55, 0x56, 0x59, 0xC0); _s(5, "らくえんの まち", 0x46, 0x4A, 0xBE)
_s(0, "とう", *range(1, 24)); _s(0, "とうの かいだん", *range(0x30, 0x46)); _s(6, "とうの そとの かいだん", *range(0x19, 0x2F)); _s(7, "かみの にわ", 0x2F); _s(0, "とう", 0xC6)
# 絵の組ごとに，マス 32 個の材質（build.py の TONE の字）
MAT = ["sgkkkrryyykkkbbbbbbknncknkkycwkg", "wwkkkkkkkkkkkrrrrrbyyknngfrgfsbg", "wgkggrsbbbkrfkwfwfrrbbbbbbbbbfwg", "ccccccbkrcrcskkfbkkkkggwcccbfwwn", "kkykkkkkrrrrrrrrrrrkkbnnnkwsbkgk", "gbbpykwlkpbsskbgwwskyrrbbbbbbygb", "ybkpyksssbbbbbccccccbbcfnsgwwkwn"[:7] + "sbbbbbbccccccbbcfnsgwwkwn", "bpbbbbbwbbbbkkkkkkkbbbkkywsnkskk",
       "kkkkkkkkkkkkkkwwkwkwwwwkkkkkkknn", "fffgygkpbbbwwkwrrbbbbbbpbrnyssck", "skkgkgkkywwwkwssyssssssbbbbbbknn", "bbssssssssssssbbwbbbkknsbkkskknk", "wkbbrrkkkkkkbbkkybbkkbykbksnnkkk", "bkbbkkgknyykbbbbbbbbbbbbbbknkkcn", "rrrfffssbyybyyyybykkkkbffcwnwwcn", "rrffsbybrryyyyyywckkbynbgbkggkcr"]
assert all(len(m) == 32 for m in MAT), [len(m) for m in MAT]
