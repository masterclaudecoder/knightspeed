#!/bin/bash
set -eu
mkdir -p www
bash voice-assets.sh
cp src/*.css www
node branding.mjs
cp -u node_modules/stockfish/bin/stockfish-19-{lite-single,single}.{js,wasm} www/
cp src/pieces/*.png www/
cp node_modules/@fontsource-variable/nunito-sans/files/*-latin-wght-normal.woff2 www/font.woff2
node_modules/.bin/esbuild src/app.js --bundle --target=chrome100 --loader:.bin=binary --loader:.wav=binary --minify --outfile=www/app.js
cp LICENSE NOTICE www/
