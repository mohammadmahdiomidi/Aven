#!/usr/bin/env bash
# Build a self-contained release: Next.js standalone server + static files + migrations +
# CLI scripts + the Node.js binary itself (the server does not need internet, npm or nodejs.org).
#   bash scripts/package.sh            -> release/aven-web-<version>.tar.gz
# Must run on Linux x64 (native modules: sharp, argon2) - same as the server (Ubuntu 24.04 x64).
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="$(node -p "require('./package.json').version")"
COMMIT="$(git rev-parse --short HEAD 2>/dev/null || echo local)"
NAME="aven-web-${VERSION}"
OUT="release/${NAME}"
NODE_VERSION="${NODE_VERSION:-v$(node -p 'process.versions.node')}"

[ "$(uname -s)-$(uname -m)" = "Linux-x86_64" ] || { echo "Build on Linux x86_64"; exit 1; }

rm -rf release && mkdir -p "$OUT"
DATABASE_URL="pglite:memory" npx next build

cp -a .next/standalone/. "$OUT/"
mkdir -p "$OUT/.next" && cp -a .next/static "$OUT/.next/static"
cp -a public "$OUT/public"
cp -a drizzle "$OUT/drizzle"
mkdir -p "$OUT/scripts" && cp scripts/*.mjs "$OUT/scripts/"
cp -a ../scripts/server "$OUT/server-scripts"
# CLI scripts need these as real packages (Next bundles them into chunks)
for p in drizzle-orm postgres @node-rs/argon2 @node-rs/argon2-linux-x64-gnu; do
  mkdir -p "$OUT/node_modules/$(dirname "$p")"
  rm -rf "$OUT/node_modules/$p"
  cp -a "node_modules/$p" "$OUT/node_modules/$p"
done
# Development-only data never ships
rm -rf "$OUT/data" "$OUT/uploads" "$OUT/.env"* "$OUT/node_modules/@img/sharp-linuxmusl-x64" "$OUT/node_modules/@img/sharp-libvips-linuxmusl-x64" "$OUT/node_modules/@img/sharp-wasm32"

# Node.js runtime (official build)
mkdir -p "$OUT/node/bin"
if [ -n "${NODE_TARBALL:-}" ]; then
  tar -xJf "$NODE_TARBALL" -C /tmp && cp "/tmp/node-${NODE_VERSION}-linux-x64/bin/node" "$OUT/node/bin/node"
else
  curl -fsSL "https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-linux-x64.tar.xz" | tar -xJ -C /tmp
  cp "/tmp/node-${NODE_VERSION}-linux-x64/bin/node" "$OUT/node/bin/node"
fi

cat > "$OUT/RELEASE" <<INFO
version=${VERSION}
commit=${COMMIT}
node=${NODE_VERSION}
built=$(date -u +%Y-%m-%dT%H:%M:%SZ)
INFO

tar -C release -czf "release/${NAME}.tar.gz" "$NAME"
( cd release && sha256sum "${NAME}.tar.gz" > "${NAME}.tar.gz.sha256" )
du -h "release/${NAME}.tar.gz"
cat "release/${NAME}.tar.gz.sha256"
