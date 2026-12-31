#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v node >/dev/null; then echo "Install Node.js 24 or later to open the journal."; exit 1; fi
exec node desktop.mjs stop
