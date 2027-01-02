#!/usr/bin/env bash
# Puts the saved check of the laptop into the empty folder.
set -eu
cp "$(dirname "$0")/files/machine.json" .
