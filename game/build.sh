#!/bin/sh
# Bundles the game to dist/game.js and writes site/ with a cache-busting script address.
set -e
cd "$(dirname "$0")"
npx esbuild src/main.js --bundle --minify --format=iife --loader:.glb=binary --loader:.jpg=dataurl --loader:.webp=dataurl --loader:.woff2=dataurl --loader:.css=text --outfile=dist/game.js
H=$(sha1sum dist/game.js | cut -c1-10)
rm -rf site && mkdir site && cp dist/game.js site/game.js
sed "s|<script src=\"game.js\"></script>|<script src=\"game.js?v=$H\"></script>|" index.html > site/index.html
touch site/.nojekyll
