#!/bin/sh
# Startet ein Blender-Skript. Die Sperre gilt für alle Worktrees: höchstens ein Lauf gleichzeitig.
set -e
sperre="$(cd "$(git rev-parse --git-common-dir)" && pwd)/blender.lock"
exec lockf -k "$sperre" uv run --no-project --python 3.13 --with bpy==5.2.5 --with pillow python "$@"
