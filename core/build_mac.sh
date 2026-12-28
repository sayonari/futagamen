#!/bin/bash
# Mac 用（tools/nesrun.py，tools/play.py が使う）→ .cache/core/mesen_ds.dylib
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$("$HERE/fetch.sh")"
make -C "$SRC/Libretro" -j8 platform=osx > "$HERE/../.cache/core_mac.log" 2>&1
mkdir -p "$HERE/../.cache/core"; cp "$SRC/Libretro/mesen_libretro.dylib" "$HERE/../.cache/core/.new.dylib"; mv "$HERE/../.cache/core/.new.dylib" "$HERE/../.cache/core/mesen_ds.dylib"   # 使用中の物を上書きしない（入れ替える）
nm -gU "$HERE/../.cache/core/mesen_ds.dylib" | grep retro_ds
