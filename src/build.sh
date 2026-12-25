#!/bin/sh
# Baut race3d.js (3D-Rennansicht inklusive three.js, MIT-Lizenz). Einmalig vorher: npm i --no-save three@0.188.0 esbuild
cd "$(dirname "$0")" && npx esbuild race3d.mjs --bundle --minify --format=iife --global-name=BFRace3D --target=es2020 --legal-comments=eof --outfile=../race3d.js
