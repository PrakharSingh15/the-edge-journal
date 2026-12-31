#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
export EDGE_LOCAL_PORT=47875 EDGE_BETA=1 EDGE_PLANS=0
export EDGE_DATA="$HOME/Library/Application Support/The Edge Journal Beta"
exec node desktop.mjs open
