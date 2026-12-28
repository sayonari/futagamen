#!/bin/bash
# Android 用（arm64-v8a と，念のため x86_64）→ android/app/src/main/jniLibs は使わず，.cache/core/android/<abi>/libmesen.so に置く
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$("$HERE/fetch.sh")"
NDK="${ANDROID_NDK:-${ANDROID_HOME:-$HOME/Library/Android/sdk}/ndk/28.2.13676358}"
cd "$SRC/Libretro/jni"
"$NDK/ndk-build" -j8 NDK_PROJECT_PATH="$SRC/Libretro" APP_BUILD_SCRIPT=Android.mk NDK_APPLICATION_MK=Application.mk APP_ABI="${ABIS:-arm64-v8a}" APP_PLATFORM=android-28 APP_OPTIM=release > "$HERE/../.cache/core_android.log" 2>&1
for a in ${ABIS:-arm64-v8a}; do mkdir -p "$HERE/../.cache/core/android/$a"; cp "$SRC/Libretro/libs/$a/libretro.so" "$HERE/../.cache/core/android/$a/libmesen.so"; done
ls -la "$HERE/../.cache/core/android/"*
