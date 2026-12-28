#!/bin/bash
# ブラウザ用（WebAssembly）→ .cache/core/web/mesen.js, mesen.wasm ．要：emscripten（brew install emscripten）
# Mac 用と途中のファイルが混ざらないよう，ソースを写した別の場所で組み立てる
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$("$HERE/fetch.sh")"; W="$HERE/../.cache/src/MesenWeb"; O="$HERE/../.cache/core/web"; mkdir -p "$W" "$O"
rsync -a --delete --exclude '*.o' --exclude '.git' --exclude '*.dylib' --exclude 'obj' --exclude 'libs' "$SRC/" "$W/"
cd "$W/Libretro"; F="-O3 -fexceptions -DLIBRETRO"
make -j8 platform=emscripten CC=emcc CXX=em++ AR=emar fpic= CPPFLAGS="$F" TARGET=ignore $(make -pn platform=emscripten 2>/dev/null | sed -n 's/^OBJECTS := //p' | head -1) > "$HERE/../.cache/core_web.log" 2>&1
E=$(for f in init deinit run reset load_game unload_game get_system_av_info set_environment set_video_refresh set_audio_sample set_audio_sample_batch set_input_poll set_input_state serialize_size serialize unserialize get_memory_data get_memory_size set_controller_port_device ds_peek ds_poke ds_vpeek ds_vpoke ds_battery ds_save_batteries ds_bg ds_bg_begin ds_bg_end; do printf '_retro_%s,' $f; done)
em++ -O3 -std=c++17 -I"$HERE/../lib/automap" "$HERE/../lib/automap/automap.cpp" "$HERE/web_glue.cpp" $(find "$W" -name '*.o') -fexceptions -o "$O/mesen.js" \
  -sMODULARIZE=1 -sEXPORT_NAME=createMesen -sALLOW_MEMORY_GROWTH=1 -sALLOW_TABLE_GROWTH=1 -sINITIAL_MEMORY=100663296 -sSTACK_SIZE=1048576 -sENVIRONMENT=web,worker,node -sFORCE_FILESYSTEM=1 \
  -sEXPORTED_RUNTIME_METHODS=FS,HEAPU8,HEAP16,HEAPU32,HEAP32,addFunction,UTF8ToString,stringToNewUTF8 -sEXPORTED_FUNCTIONS=${E}_malloc,_free >> "$HERE/../.cache/core_web.log" 2>&1
ls -la "$O"
