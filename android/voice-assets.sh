#!/bin/bash
# Included from web.sh. The model is cached locally and never fetched by the app.
set -eu
mkdir -p out www
model=out/northern.onnx
source_url=https://huggingface.co/rhasspy/piper-voices/resolve/8d2c956a41f53fda9e69322732b123196795ab29/en/en_GB/northern_english_male/medium/en_GB-northern_english_male-medium.onnx
if ! test -s "$model"; then
  curl -fsSL --retry 3 "$source_url" -o "$model.new"
  mv "$model.new" "$model"
fi
echo "41199d55776c142c151e018cf77bea80ca5f01b7b834f81cd781df5b751bf2fb  $model" | sha256sum --check --quiet
cp -u "$model" www/instructor.onnx
cp -u src/instructor.js node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.* node_modules/onnxruntime-web/dist/{ort.wasm.min.js,ort-wasm-simd.wasm} www/
