# メニュー曲（タイトル・選曲）: オリジナルの短いループ
SONG = dict(menu=True, name='menu', title='MENU', bpm=112, seq='a',
    sections={'a': dict(bars=8,
        p1a="@pluck o4 l8 q6 a >e a e< a >e a e< | f >c f c< f >c f c< | g >d g d< g >d g d< | e b >e< b e b >e< b |"
            "a >e a e< a >e a e< | f >c f c< f >c f c< | g >d g d< g >d b d< | >e d c< b a2 ",
        tri="o2 l2 a a | f f | g g | e e | a a | f f | g g | l4 e e a2 ",
        noi="h...h...h...h.h." * 8,
        dmc="k.......k......." * 7 + "k.......k...s.s.")})
