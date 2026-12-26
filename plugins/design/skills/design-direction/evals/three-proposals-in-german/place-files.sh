#!/usr/bin/env bash
# Puts the user's files into the empty project folder.
set -eu
cp -R "$(dirname "$0")/files/." .
