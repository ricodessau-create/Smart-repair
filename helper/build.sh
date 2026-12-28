#!/bin/bash
# Baut helper/smart-repair-reset.apk. Braucht: javac, aapt, dalvik-exchange, zipalign, apksigner, android-23.
set -euo pipefail
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
W="$(mktemp -d)"; mkdir "$W/classes"
aapt package -f -M AndroidManifest.xml -S res -I "$JAR" -F "$W/app.apk"
javac --release 8 -cp "$JAR" -d "$W/classes" src/de/ricodessau/reset/*.java
dalvik-exchange --dex --output="$W/classes.dex" "$W/classes"
(cd "$W" && zip -q app.apk classes.dex)
zipalign -f 4 "$W/app.apk" "$W/aligned.apk"
# Wegwerf-Schlüssel: Die App wird nach Gebrauch wieder entfernt, nichts davon gehört ins Repo.
keytool -genkeypair -keystore "$W/key.jks" -storepass smartrepair -keypass smartrepair -alias k -keyalg RSA -keysize 2048 -validity 10000 -dname CN=RicoDessau >/dev/null 2>&1
apksigner sign --ks "$W/key.jks" --ks-pass pass:smartrepair --out smart-repair-reset.apk "$W/aligned.apk"
rm -f smart-repair-reset.apk.idsig
apksigner verify smart-repair-reset.apk
