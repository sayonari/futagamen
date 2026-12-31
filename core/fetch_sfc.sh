#!/bin/bash
# スーパーファミコンのコア Supafaust（Mednafen snes_faust の libretro 版・GPLv2 以降）を決まった版で取得し，core/sfc.patch を当てる
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$HERE/../.cache/src/supafaust"; REV=642d1d1b6684aa7e306a02a89885f3f5456a5157
if [ ! -d "$SRC/.git" ]; then mkdir -p "$SRC"; git -C "$SRC" init -q; git -C "$SRC" remote add origin https://github.com/libretro/supafaust.git; git -C "$SRC" fetch -q --depth 1 origin $REV; git -C "$SRC" checkout -q FETCH_HEAD; fi
[ "$(git -C "$SRC" rev-parse HEAD)" = $REV ] || { echo "Supafaust の版が違います．$SRC を消してやり直してください" >&2; exit 1; }
if ! git -C "$SRC" diff | cmp -s - "$HERE/sfc.patch"; then git -C "$SRC" checkout -q -- .; git -C "$SRC" apply --ignore-whitespace "$HERE/sfc.patch"; fi
echo "$SRC"
