#!/bin/sh
set -e
if node scripts/needs-seed.js; then
  node seed.js
fi
exec "$@"
