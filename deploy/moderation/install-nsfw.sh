#!/usr/bin/env bash
# Installs the picture check (run by deploy.sh as root): the model, checked by its sha256, and the
# ONNX runtime into /var/lib/kurdtik/nsfw, plus the worker script from this version of the app.
# Usage: bash install-nsfw.sh /var/www/kurdtik
set -euo pipefail
APP_DIR="$1"
NSFW_DIR="${KT_NSFW_DIR:-/var/lib/kurdtik/nsfw}"
SHA=d25aa73fe1eec78459e35ff911e2af98f652ee919b48d9c54316c86d5ff435fa
URL="https://huggingface.co/AdamCodd/vit-base-nsfw-detector/resolve/8587de998f441aac03fdd57a85d2e4cb808c7d64/onnx/model_int8.onnx"
ORT=1.31.1
mkdir -p "$NSFW_DIR"
cd "$NSFW_DIR"
if [ ! -f model.onnx ] || ! echo "$SHA  model.onnx" | sha256sum -c --status; then
  echo "downloading the picture check model (88 MB, once)..."
  curl -fsSL --retry 3 -o model.onnx.part "$URL"
  echo "$SHA  model.onnx.part" | sha256sum -c --status
  mv model.onnx.part model.onnx
fi
if [ ! -f node_modules/onnxruntime-node/package.json ] ||
  ! grep -q "\"version\": \"$ORT\"" node_modules/onnxruntime-node/package.json; then
  echo "installing the picture check runtime (once)..."
  printf '{"name":"kurdtik-nsfw","private":true,"type":"module","dependencies":{"onnxruntime-node":"%s"}}\n' "$ORT" > package.json
  rm -rf node_modules bun.lock
  # bun runs no install scripts of packages, so onnxruntime-node fetches no GPU parts.
  bun install --silent
  # Only this server's own build is kept (no Windows, macOS or ARM copies).
  for d in node_modules/onnxruntime-node/bin/napi-v*/*/*; do
    case "$d" in */linux/x64) ;; *) rm -rf "$d" ;; esac
  done
  for d in node_modules/onnxruntime-node/bin/napi-v*/*; do
    case "$d" in */linux) ;; *) rm -rf "$d" ;; esac
  done
fi
cp "$APP_DIR/deploy/moderation/nsfw-worker.mjs" nsfw-worker.mjs
chown -R www-data:www-data "$NSFW_DIR"
