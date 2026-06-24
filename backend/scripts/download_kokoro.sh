#!/usr/bin/env bash
# Download the Kokoro-82M ONNX model + voices into backend/models/kokoro/.
set -euo pipefail

DIR="$(cd "$(dirname "$0")/.." && pwd)/models/kokoro"
BASE="https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"

mkdir -p "$DIR"
echo "Downloading Kokoro model (~310MB) + voices into $DIR"
curl -fL "$BASE/kokoro-v1.0.onnx" -o "$DIR/kokoro-v1.0.onnx"
curl -fL "$BASE/voices-v1.0.bin" -o "$DIR/voices-v1.0.bin"
echo "Done."
