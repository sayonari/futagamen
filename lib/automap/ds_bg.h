// 1コマのあいだに PPU が実際に取り込んだ背景（コアが書き，automap.cpp が読む）．GPLv3
//   走査線ごとに，スクロール・色・34 枚ぶんの絵の行を持つ．途中で変わるスクロールや CHR バンクも，そのまま記録される．
#pragma once
#include <stdint.h>
struct DsBgLine {
	uint16_t v;          // その線の左端の番地（loopy の v：yyyNNYYYYYXXXXX）
	uint8_t fx;          // 横の細かいずれ（0〜7）
	uint8_t flags;       // 1＝記録あり（描画中だった） 2＝背景が出ている 4＝左端の 8 画素を隠している
	uint8_t pal[16];     // その線での背景の色
	uint8_t lo[34], hi[34], at[34];   // 取り込んだ絵の行と，色の組（0〜3）．左から順に
};
struct DsBg {
	DsBgLine line[240];
	uint8_t oam[256];    // 人物（スプライト）の表．人物は地図に入れず，現在地の推定にだけ使う
	uint8_t big;         // 1＝8x16 の人物
	uint8_t pad_[7];
};
