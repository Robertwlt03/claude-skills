#!/usr/bin/env bash
# Puts the log, the saved check and the broken project into the empty folder.
set -eu
files="$(dirname "$0")/files"
mkdir lantern
cp "$files/godot.log" "$files/machine.json" .
cp "$files/project.godot" "$files/main.tscn" "$files/player.gd" lantern/
