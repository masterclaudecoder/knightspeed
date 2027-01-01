#!/bin/bash
set -eu
mkdir -p dist/{server,.openai}
cp .openai/hosting.json dist/.openai/
cp -r drizzle dist/
node scripts/build.mjs
node scripts/validate-artifact.mjs
