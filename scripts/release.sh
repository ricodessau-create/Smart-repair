#!/bin/bash
# Baut das Windows-Setup nach release/ und veröffentlicht es optional auf der Homepage.
# Aufruf: scripts/release.sh [Ordner public/downloads der Homepage]
# Braucht: makensis, 7z, python3 mit Pillow.
set -euo pipefail
cd "$(dirname "$0")/.."
NAME="RicoDessau-Smart-Repair-Windows-Setup.exe"
WORK="$(mktemp -d)"
rm -rf release
npm run build
# Ohne wine lässt sich die .exe nicht bearbeiten, deshalb bleibt ihr Electron-Symbol.
npx electron-builder --win dir --x64 --publish never -c.win.signAndEditExecutable=false
W=release/win-unpacked
find $W/locales -type f ! -name de.pak ! -name en-US.pak -delete
(cd $W && 7z a -t7z -m0=BCJ2 -m1=LZMA2:d=256m:fb=273 -m2=LZMA:d=64m -m3=LZMA:d=64m -mb0s0:1 -mb0s1:2 -mb0s2:3 -mx=9 -ms=on "$WORK/app.7z" . >/dev/null)
RES="$(find "$HOME/.cache/electron-builder" -name 'nsis-resources-*.7z' | head -n 1)"
if [ -n "$RES" ]; then 7z x -o"$WORK/nsis" "$RES" >/dev/null; PLUGINS="$WORK/nsis/plugins/x86-unicode"
else PLUGINS="$(dirname "$(find "$HOME/.cache/electron-builder" -name nsis7z.dll -path '*x86-unicode*' | head -n 1)")"; fi
python3 -I -c "from PIL import Image; Image.open('build/icon.png').save('$WORK/app.ico',sizes=[(16,16),(32,32),(48,48),(256,256)])"
cp scripts/setup.nsi "$WORK/"
(cd "$WORK" && makensis -V2 -DPLUGINS="$PLUGINS" setup.nsi)
cp "$WORK/$NAME" release/
ls -l "release/$NAME"

if [ -n "${1:-}" ]; then
  SITE="$(realpath "$1")"
  VERSION="$(node -p 'require("./package.json").version')"
  size=$(stat -c%s "release/$NAME")
  [ "$size" -lt 104857600 ] || { echo "Zu groß für GitHub: release/$NAME ($size Byte)"; exit 1; }
  cp "release/$NAME" "$SITE/"
  node scripts/liste.mjs "$SITE" "$VERSION"
fi
