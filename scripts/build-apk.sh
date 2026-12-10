#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

# Build the same React app with relative URLs so it can run from the APK.
APP_BUILD=1 ./node_modules/.bin/vite build --outDir dist-app

# Native assets need neither a recursive APK nor GitHub Pages' hidden marker.
rm -f dist-app/ps5-emulator.apk dist-app/.nojekyll

# Ship the whole UI, fonts, artwork and opening capture inside the APK.
rm -rf android/app/src/main/assets/www
mkdir -p android/app/src/main/assets
cp -R dist-app android/app/src/main/assets/www

jdk="${JAVA_HOME:-/opt/tools/jdk-17.0.21+9}"
gradle_bin="${GRADLE_BIN:-/opt/tools/gradle-8.10.2/bin/gradle}"
if [[ ! -x "$gradle_bin" ]]; then
  gradle_bin="$(command -v gradle)"
fi

cd android
JAVA_HOME="$jdk" "$gradle_bin" --offline --no-daemon -Pandroid.builder.sdkDownload=false assembleDebug

apk="$root/android/app/build/outputs/apk/debug/app-debug.apk"
cp "$apk" "$root/public/ps5-emulator.apk"
echo
echo "APK: $apk"
ls -lh "$apk" "$root/public/ps5-emulator.apk"
sha256sum "$apk"
