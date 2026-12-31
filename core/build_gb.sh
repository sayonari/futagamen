#!/bin/bash
# ゲームボーイのコアを組み立てる：core/build_gb.sh [mac|android]
#   mac → .cache/core/gb_ds.dylib（tools/ が使う）　　android → .cache/core/android/<abi>/libcore_gb.so
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$("$HERE/fetch_gb.sh")"; C="$(cd "$HERE/../.cache" && pwd)"; mkdir -p "$C/core" "$C/obj"
run() { make -j8 -f "$HERE/gb.mk" SRC="$SRC" EXT="$HERE/gb_ext.c" "$@" > "$C/core_gb.log" 2>&1 || { tail -30 "$C/core_gb.log"; exit 1; }; }
case "${1:-mac}" in
  mac) run O="$C/obj/gb-mac" OUT="$C/core/.gb.new" CC=clang LINK="-dynamiclib"; mv "$C/core/.gb.new" "$C/core/gb_ds.dylib"; nm -gU "$C/core/gb_ds.dylib" | grep retro_ds;;
  android) NDK="${ANDROID_NDK:-/opt/homebrew/share/android-commandlinetools/ndk/28.2.13676358}"; B="$(echo "$NDK"/toolchains/llvm/prebuilt/*/bin)"
    for a in ${ABIS:-arm64-v8a}; do case $a in arm64-v8a) T=aarch64-linux-android28; F="-mtune=cortex-a55";; x86_64) T=x86_64-linux-android28; F="";; esac
      mkdir -p "$C/core/android/$a"; run O="$C/obj/gb-$a" OUT="$C/core/android/$a/libcore_gb.so" CC="$B/clang --target=$T" ARCHFLAGS="$F -ffile-prefix-map=$SRC=." LINK="-shared -Wl,--no-undefined -Wl,-z,max-page-size=16384 -Wl,--version-script=$SRC/libretro/link.T -Wl,-s -lm"; done
    ls -la "$C"/core/android/*/libcore_gb.so;;
esac
