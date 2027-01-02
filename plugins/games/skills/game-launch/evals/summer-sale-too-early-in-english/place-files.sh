#!/usr/bin/env bash
# Puts the user's project into the empty folder.
set -eu
cp -R "$(dirname "$0")/files/." .
