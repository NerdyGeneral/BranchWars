#!/bin/sh
# Run from remastered/ under Git Bash or POSIX sh. Optional BW_48=1.
set -eu
node tests/tools/balance.cjs "$@"
