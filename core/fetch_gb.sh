#!/bin/bash
# ゲームボーイのコア SameBoy（MIT）を決まった版で取得し，core/gb.patch を当てる．起動 ROM は SameBoy の自作品を rgbds（MIT．これも決まった版をソースから）で組み立てる
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; S="$HERE/../.cache/src"; mkdir -p "$S"; S="$(cd "$S" && pwd)"
get() { [ -d "$S/$1/.git" ] || { mkdir -p "$S/$1"; git -C "$S/$1" init -q; git -C "$S/$1" remote add origin "$2"; git -C "$S/$1" fetch -q --depth 1 origin $3; git -C "$S/$1" checkout -q FETCH_HEAD; }
  [ "$(git -C "$S/$1" rev-parse HEAD)" = $3 ] || { echo "$1 の版が違います．$S/$1 を消してやり直してください" >&2; exit 1; }; }
get SameBoy https://github.com/LIJI32/SameBoy.git ea667ad79aa28409f034b1fd6da7304e1844750d      # v1.0.5
get rgbds https://github.com/gbdev/rgbds.git ab8a81ce4f2698207204908ab3592670f6e2c940            # v1.0.5
if ! git -C "$S/SameBoy" diff | cmp -s - "$HERE/gb.patch"; then git -C "$S/SameBoy" checkout -q -- .; git -C "$S/SameBoy" apply --ignore-whitespace "$HERE/gb.patch"; fi
B="$S/SameBoy/build/bin/BootROMs"
if [ ! -f "$B/sgb2_boot.bin" ] || [ ! -f "$B/cgb_boot.bin" ]; then
  [ -x "$S/rgbds/rgbgfx" ] || (export PATH="/opt/homebrew/opt/bison/bin:$PATH"; make -C "$S/rgbds" -j8 rgbasm rgblink rgbgfx) > "$S/../core_rgbds.log" 2>&1      # bison 3 以降が要る
  make -C "$S/SameBoy" bootroms RGBDS="$S/rgbds/" > "$S/../core_bootrom.log" 2>&1
fi
echo "$S/SameBoy"
