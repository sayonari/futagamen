#!/bin/bash
# スーパーファミコンのコアを組み立てる：core/build_sfc.sh [mac|android]
#   mac → .cache/core/sfc_ds.dylib（tools/ が使う）　　android → .cache/core/android/<abi>/libcore_sfc.so（arm64-v8a．仮想端末用に ABIS="arm64-v8a x86_64" も可）
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$("$HERE/fetch_sfc.sh")"; C="$HERE/../.cache"; mkdir -p "$C/core" "$C/obj"; SRC="$(cd "$SRC" && pwd)"; C="$(cd "$C" && pwd)"
run() { make -j8 -f "$HERE/sfc.mk" SRC="$SRC" EXT="$HERE/sfc_ext.cpp" "$@" > "$C/core_sfc.log" 2>&1 || { tail -30 "$C/core_sfc.log"; exit 1; }; }
case "${1:-mac}" in
  mac) run O="$C/obj/sfc-mac" OUT="$C/core/.sfc.new" CXX=clang++ LINK="-dynamiclib"; mv "$C/core/.sfc.new" "$C/core/sfc_ds.dylib"; nm -gU "$C/core/sfc_ds.dylib" | grep retro_ds;;
  android) NDK="${ANDROID_NDK:-/opt/homebrew/share/android-commandlinetools/ndk/28.2.13676358}"; B="$(echo "$NDK"/toolchains/llvm/prebuilt/*/bin)"
    for a in ${ABIS:-arm64-v8a}; do case $a in arm64-v8a) T=aarch64-linux-android28; F="-DANDROID -mtune=cortex-a55";; x86_64) T=x86_64-linux-android28; F="-DANDROID";; esac
      mkdir -p "$C/core/android/$a"; run O="$C/obj/sfc-$a" OUT="$C/core/android/$a/libcore_sfc.so" CXX="$B/clang++ --target=$T" ARCHFLAGS="$F -ffile-prefix-map=$SRC=." LINK="-shared -static-libstdc++ -Wl,--no-undefined -Wl,-z,max-page-size=16384 -Wl,--version-script=$SRC/link.T -Wl,-s"; done
    ls -la "$C"/core/android/*/libcore_sfc.so;;
esac
