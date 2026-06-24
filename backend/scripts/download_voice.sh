#!/usr/bin/env bash
# Download a Piper voice into backend/models/piper/.
# Usage: ./scripts/download_voice.sh [voice]   (default: en_US-amy-medium)
set -euo pipefail

VOICE="${1:-en_US-amy-medium}"
# Parse "en_US-amy-medium" -> lang=en_US, name=amy, quality=medium
LANG_CODE="${VOICE%%-*}"          # en_US
REST="${VOICE#*-}"                # amy-medium
NAME="${REST%%-*}"                # amy
QUALITY="${REST#*-}"              # medium
LANG_GROUP="${LANG_CODE%%_*}"     # en

DIR="$(cd "$(dirname "$0")/.." && pwd)/models/piper"
BASE="https://huggingface.co/rhasspy/piper-voices/resolve/main/${LANG_GROUP}/${LANG_CODE}/${NAME}/${QUALITY}"

mkdir -p "$DIR"
echo "Downloading $VOICE -> $DIR"
curl -fL "$BASE/${VOICE}.onnx"      -o "$DIR/${VOICE}.onnx"
curl -fL "$BASE/${VOICE}.onnx.json" -o "$DIR/${VOICE}.onnx.json"
echo "Done."
