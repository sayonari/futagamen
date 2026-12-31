#!/bin/bash
# スーパーファミコン・ゲームボーイのコアをブラウザ用（WebAssembly）に組み立てる：core/build_web2.sh [sfc|gb] ．何も書かなければ両方
#   → .cache/core/web/sfc.js・sfc.wasm，gb.js・gb.wasm ．要：emscripten
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; C="$(cd "$HERE/../.cache" && pwd)"; O="$C/core/web"; mkdir -p "$O" "$C/obj"
exports() { X=$1; E=$(for f in reset serialize_size serialize unserialize get_memory_data get_memory_size ds_peek32 ds_poke32 $X; do printf '_retro_%s,' $f; done); }
link() {      # link <名前> <出口の名前> <コアの部品> <横> <縦> [追加の指定…]
  local n=$1 e=$2 a=$3 w=$4 h=$5; shift 5
  em++ -O3 -std=c++17 -DVIEW_W=$w -DVIEW_H=$h -I"$HERE/../android/app/src/main/cpp" "$HERE/web_glue2.cpp" "$a" "$@" -o "$O/$n.js" \
    -sMODULARIZE=1 -sEXPORT_NAME=$e -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=67108864 -sSTACK_SIZE=1048576 -sENVIRONMENT=web,worker,node -sFORCE_FILESYSTEM=1 \
    -sEXPORTED_RUNTIME_METHODS=FS,HEAPU8,HEAP16,HEAPU32,HEAP32,UTF8ToString,stringToNewUTF8 -sEXPORTED_FUNCTIONS=${E}_malloc,_free >> "$C/core_web2.log" 2>&1 || { tail -30 "$C/core_web2.log"; exit 1; }
}
: > "$C/core_web2.log"
for k in ${@:-sfc gb}; do case $k in
  sfc) SRC="$(cd "$("$HERE/fetch_sfc.sh")" && pwd)"
    make -j8 -f "$HERE/sfc.mk" SRC="$SRC" EXT="$HERE/sfc_ext.cpp" O="$C/obj/sfc-web" OUT="$C/obj/sfc-web.o" CXX=em++ ARCHFLAGS="-fexceptions -ffile-prefix-map=$SRC=." LINK="-r" >> "$C/core_web2.log" 2>&1 || { tail -30 "$C/core_web2.log"; exit 1; }
    exports ""; link sfc createSfc "$C/obj/sfc-web.o" 256 240 -fexceptions -DNO_THREADS;;
  gb) SRC="$("$HERE/fetch_gb.sh")"
    make -j8 -f "$HERE/gb.mk" SRC="$SRC" EXT="$HERE/gb_ext.c" O="$C/obj/gb-web" OUT="$C/obj/gb-web.o" CC=emcc ARCHFLAGS="-ffile-prefix-map=$SRC=." LINK="-r" >> "$C/core_web2.log" 2>&1 || { tail -30 "$C/core_web2.log"; exit 1; }
    exports ds_random; link gb createGb "$C/obj/gb-web.o" 160 144;;
esac; done
ls -la "$O"
