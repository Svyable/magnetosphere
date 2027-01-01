#!/bin/sh
set -eu
cd "$(dirname "$0")"
lean -DwarningAsError=true -o Transit.olean Transit.lean
lean -DwarningAsError=true --run Replay.lean
export LEAN_PATH=.
lean -DwarningAsError=true --run Controls.lean > controls.tmp
diff -u controls.csv controls.tmp
rm controls.tmp
