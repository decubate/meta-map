#!/bin/sh
# Copies site/ to dist/ and stamps the offline worker with a version and the list of files.
set -e
cd "$(dirname "$0")/.."
rm -rf dist && cp -r site dist && cd dist
files=$(find . -type f ! -name sw.js ! -name LICENSE | sed "s|^\./||" | sort | sed "s/.*/'&'/" | paste -sd, -)
version=$(find . -type f | sort | xargs cat | sha256sum | cut -c1-12)
sed -i.bak "s|VERSION='dev',FILES=\[\]|VERSION='$version',FILES=['./',$files]|" sw.js && rm sw.js.bak
grep -q "VERSION='$version'" sw.js
echo "built $version"
