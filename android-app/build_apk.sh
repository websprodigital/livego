#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$APP_DIR")"
BUILD_DIR="$APP_DIR/build"
SDK="/opt/android-sdk"
BT="$SDK/build-tools/35.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
OUT_APK="$ROOT_DIR/downloads/LIVEGO.apk"

rm -rf "$BUILD_DIR" "$APP_DIR/assets"
mkdir -p "$BUILD_DIR/gen" "$BUILD_DIR/obj" "$BUILD_DIR/dex" "$BUILD_DIR/res_compiled" \
         "$APP_DIR/assets/assets/img" "$ROOT_DIR/downloads"

# 1. Generate crisp LIVEGO launcher icons (rounded #FF3358 + bold LG)
python3 - <<PY
import os
from PIL import Image, ImageDraw, ImageFont

sizes = {
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
}
for folder, sz in sizes.items():
    d = os.path.join("$APP_DIR/res", folder)
    os.makedirs(d, exist_ok=True)
    img = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    r = int(sz * 0.24)
    draw.rounded_rectangle([0, 0, sz - 1, sz - 1], radius=r, fill=(255, 51, 88, 255))
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", int(sz * 0.44))
    except Exception:
        font = ImageFont.load_default()
    bbox = draw.textbbox((0, 0), "LG", font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((sz - tw) / 2 - bbox[0], (sz - th) / 2 - bbox[1]), "LG", fill=(255, 255, 255, 255), font=font)
    img.save(os.path.join(d, "ic_launcher.png"))
print("Generated LIVEGO Android launcher icons.")
PY

# 2. Bundle self-contained index.html and live thumbnails into APK assets/
cp "$ROOT_DIR/index.html" "$APP_DIR/assets/index.html"
cp "$ROOT_DIR/assets/img/"*.jpg "$APP_DIR/assets/assets/img/"

# 3. Compile resources & link base APK with aapt2
"$BT/aapt2" compile --dir "$APP_DIR/res" -o "$BUILD_DIR/res_compiled/res.zip"
"$BT/aapt2" link \
    -o "$BUILD_DIR/unsigned.apk" \
    -I "$PLATFORM" \
    --manifest "$APP_DIR/AndroidManifest.xml" \
    -A "$APP_DIR/assets" \
    --java "$BUILD_DIR/gen" \
    "$BUILD_DIR/res_compiled/res.zip"

# 4. Compile Java sources & convert to classes.dex with d8
javac --release 8 -classpath "$PLATFORM" -d "$BUILD_DIR/obj" \
    "$APP_DIR/src/com/livego/app/MainActivity.java" \
    "$BUILD_DIR/gen/com/livego/app/R.java"

"$BT/d8" --min-api 24 --lib "$PLATFORM" --output "$BUILD_DIR/dex" $(find "$BUILD_DIR/obj" -name '*.class')

# 5. Add classes.dex into APK, zipalign, and sign
python3 - <<PY
import zipfile
with zipfile.ZipFile("$BUILD_DIR/unsigned.apk", "a", zipfile.ZIP_DEFLATED) as zf:
    zf.write("$BUILD_DIR/dex/classes.dex", "classes.dex")
PY

"$BT/zipalign" -f -p 4 "$BUILD_DIR/unsigned.apk" "$BUILD_DIR/aligned.apk"

KEYSTORE="$APP_DIR/livego-release.keystore"
if [ ! -f "$KEYSTORE" ]; then
    keytool -genkeypair -v -keystore "$KEYSTORE" -alias livego \
        -keyalg RSA -keysize 2048 -validity 10000 \
        -storepass livego2026 -keypass livego2026 \
        -dname "CN=LIVEGO, OU=Mobile, O=LIVEGO Indonesia, L=Jakarta, S=DKI, C=ID"
fi

"$BT/apksigner" sign \
    --ks "$KEYSTORE" \
    --ks-key-alias livego \
    --ks-pass pass:livego2026 \
    --key-pass pass:livego2026 \
    --out "$OUT_APK" \
    "$BUILD_DIR/aligned.apk"

"$BT/apksigner" verify --verbose "$OUT_APK" | head -n 10
ls -lh "$OUT_APK"
rm -rf "$BUILD_DIR" "$APP_DIR/assets"
echo "SUCCESS: Built and signed $OUT_APK"
