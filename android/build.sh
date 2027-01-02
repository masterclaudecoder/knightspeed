#!/bin/bash
set -eu
bash web.sh
B=${BUILD_TOOLS:-../scratch/android-15}
A=${ANDROID_JAR:-../scratch/android-35/android.jar}
mkdir -p out/classes
java -jar "${ECJ:-../scratch/ecj.jar}" -proc:none -8 -cp "$A" -d out/classes Main.java WideCamera.java
"$B/d8" --lib "$A" --min-api 26 --output out out/classes/app/astra/board/*.class
"$B/aapt" package -f -M AndroidManifest.xml -I "$A" -S res -A www -F out/raw.apk
(cd out && zip -q raw.apk classes.dex)
"$B/zipalign" -f 4 out/raw.apk out/aligned.apk
test -e out/debug.jks || keytool -genkeypair -keystore out/debug.jks -storepass android -alias astra -keyalg RSA -validity 10000 -dname CN=Astra
"$B/apksigner" sign --ks out/debug.jks --ks-pass pass:android --out Knightspeed.apk out/aligned.apk
"$B/apksigner" verify --verbose Knightspeed.apk
