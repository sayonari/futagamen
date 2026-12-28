"""下画面が使う表（data.js）：文字の並び，品名，説明文"""
import json
from pathlib import Path
import font,text
DESC=[("うみが あった ころの かい.\nみみに あてると なみの おと.","A shell from a lost sea.\nHold it close: waves."),("こはくに ねむる ちいさな むし.\n1おくねんの おひるね.","A tiny bug in amber, asleep\nfor 100 million years."),("こうふが くびに さげた すず.\nいまも すこし だけ なる.","A miner's neck bell.\nIt still rings, barely."),("だれかが ていねいに わった いし.\nはは まだ するどい.","Someone chipped this stone\nwith care. Still sharp."),("いしに なった どんぐり.\nめを だす ゆめを みている.","An acorn turned to stone,\ndreaming of leaves."),("むかしの こどもの コマ.\nまわすと うなりごえが する.","A child's spinning top.\nIt hums when it turns."),
("あみに ついていた うきだま.\nどうやって ちていに?","A fishing float of glass.\nHow did it get down here?"),("ほねまで きれいな さかな.\nおよいだ ままで とまった.","Every bone in place,\nstopped in mid-swim."),("あおい うわぐすりの つぼ.\nそこに すこし しおが のこる.","A jar in blue glaze.\nA little salt inside."),("おもい しんちゅうの かぎ.\nとびらは まだ みつからない.","A heavy brass key.\nIts door is still missing."),("くもらない まるい かがみ.\nうつるのは すこし むかしの かお.","A mirror that never fogs.\nIt shows a younger you."),("しんじゅを ならべた くし.\nながい かみの ひとが いた.","A comb set with pearls.\nSomeone had long hair."),
("ひっくりかえすと きっかり 3ぷん.\nラーメンに ちょうど いい.","Exactly three minutes.\nPerfect for noodles."),("ゆびに とまる サソリ.\nあかい いしは どくの しるし.","A scorpion for your finger.\nThe red gem means poison."),("たびの おまもりの ラクダ.\nにもつは あかい ぬの.","A traveler's charm.\nIt carries a red cloth."),("はしの かけた おおきな コイン.\nうらは つるつる.","A big coin, bitten once.\nThe back is worn smooth."),("ほしの ならびを うった ばん.\nいまの そらと すこし ちがう.","A disk of stars.\nNot quite our sky."),("のぞくと のぞきかえす いし.\nまばたきは しない.","Look in and it looks back.\nIt never blinks."),
("くらやみで あたたかい たね.\nうえるのは もうすこし あとで.","A seed warm in the dark.\nPlant it a little later."),("コケに つつまれた つめ.\nもちぬしは おおきかった はず.","A claw wrapped in moss.\nIts owner was large."),("ほねの ふえ. あなは 5つ.\nふくと コウモリが あつまる.","A bone flute, five holes.\nBats gather when you play."),("つきと おなじ いろの いし.\nよるだけ すこし かるい.","A stone the color of the\nmoon. Lighter at night."),("かさの うらが ひかる ランプ.\nむしは よって こない.","The cap glows underneath.\nBugs keep away."),("いしに のこった ちょうの はね.\nいろまで そのまま.","Wings kept in stone,\ncolors and all."),
("ようがんから うまれた ガラスの は.\nかみのけも きれる.","A blade of volcanic glass.\nIt can split a hair."),("なかで ひが ゆれる ルビー.\nさわっても あつくない.","A flame moves inside.\nCool to the touch."),("たたかいの ための かめん.\nうらに ちいさく にがおえが ある.","A mask for battle, with\na doodle on the inside."),("つめたい ひの ろうそく.\nいつまでも みじかく ならない.","A candle with a cold flame.\nIt never gets shorter."),("かじやが てばなさなかった つち.\nえに なまえが ほってある.","A smith never let this go.\nA name is on the handle."),("ときどき なかから ノックが する.\nあたためすぎに ちゅうい.","Sometimes it knocks.\nDo not overheat."),
("ぜんまいで うたう とり.\nねじは はねの した.","A clockwork songbird.\nThe key is under a wing."),("いしに ほった この あなの ちず.\nあかい ほしは どこだろう.","This very pit, in stone.\nWhere is the red star?"),("ちていの おうの かんむり.\nこどもの あたまの おおきさ.","Crown of the deep king.\nIt fits a child."),("ふたを あけると あの メロディ.\nむらの こもりうたと おなじ.","Open the lid: that melody,\nthe village lullaby."),("てのひらに のる まもりがみ.\nねると めが きえる.","A guardian for your palm.\nIts eyes dim at night."),("そらを くんだ うつわ.\nほしが 3つ しずんでいる.","A bowl of scooped sky.\nThree stars sank in it.")]
RD=[("つちの なかで もえつづけた ひ.","A flame kept by the earth."),("みずの そこでも きえない ひ.","A flame no water can kill."),("すなが まもった しずかな ひ.","A quiet flame in the sand."),("コケの ひかりを あつめた ひ.","Light gathered by the moss."),("いちばん あつい,いちばん ふるい うた.","The hottest, oldest song."),("すべての あかりの はじまり.","Where every light began.")]
def main():
    o=Path(__file__).resolve().parents[1]/'theme'/'data.js'
    rows=[''.join(font.ORDER[i:i+16]) for i in range(0,len(font.ORDER),16)]
    for a,b in DESC+RD:
        for l in a.split('\n'):
            font.code(l);assert len(l)<=29,(l,len(l))
        for l in b.split('\n'):font.code(l);assert len(l)<=29,(l,len(l))
    d=dict(rows=rows,daku=font.IDX['゛'],han=font.IDX['゜'],items=[[a,b.upper()] for a,b in text.ITEMS+text.RELIC],desc=[[a,b.upper()] for a,b in DESC+RD],layers=[[a,b] for a,b in text.L[text.N['LAYER']:text.N['LAYER']+6]])
    o.write_text('/* tools/gendata.py が作る */\nwindow.HD='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n')
if __name__=='__main__':main()
