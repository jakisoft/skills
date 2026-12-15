#!/usr/bin/env bash
# Re-download the voice + word-timing models that .gitignore keeps out of the repo.
#   bash kit/fetch-models.sh              # download only what is missing or corrupt
#   bash kit/fetch-models.sh --verify     # checksums only, download nothing
#   bash kit/fetch-models.sh --force      # re-download everything
# Models land in kit/models/ and are NOT tracked by git on purpose (969 MB).
# Full voice setup incl. the Python venv:  bash kit/setup.sh --voice
set -euo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
M="$KIT/models"
KOKORO=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
PARA=sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8
PARA_URL=https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$PARA.tar.bz2

VERIFY=0; FORCE=0
for a in "$@"; do
  case "$a" in
    --verify) VERIFY=1 ;;
    --force)  FORCE=1 ;;
    -h|--help) sed -n '2,9p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $a" >&2; exit 2 ;;
  esac
done

say() { printf '\033[1m%s\033[0m\n' "$*"; }
die() { printf '\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

# sha256 of each expected file -- regenerate with:  cd kit/models && sha256sum <file>
declare -A SUM=(
  ["kokoro-v1.0.onnx"]="7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5"
  ["voices-v1.0.bin"]="bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"
  ["$PARA/encoder.int8.onnx"]="92a10bd9c23936ea0566c29f963bc57c2a5df4261b6a8921c39abea66557ca8b"
  ["$PARA/decoder.int8.onnx"]="4d097bae3bac5c96018d5293ba39f1b657296102b142affda40378f38b020f41"
  ["$PARA/joiner.int8.onnx"]="77a29f3e5ac7d37074e0af465391b80f314015d5b97f0f90c6c7767f1d56f428"
  ["$PARA/tokens.txt"]="ec182b70dd42113aff6c5372c75cac58c952443eb22322f57bbd7f53977d497d"
)

sha() { sha256sum "$1" 2>/dev/null | cut -d' ' -f1; }

ok() {  # ok <relpath> -- file present and checksum matches
  local f="$M/$1"
  [ -s "$f" ] || return 1
  [ "$(sha "$f")" = "${SUM[$1]}" ] || return 1
  return 0
}

if [ "$VERIFY" = 1 ]; then
  say "verifying kit/models"
  bad=0
  for rel in "${!SUM[@]}"; do
    if ok "$rel"; then printf '  ok       %s\n' "$rel"
    elif [ -s "$M/$rel" ]; then printf '  CORRUPT  %s\n' "$rel"; bad=1
    else printf '  missing  %s\n' "$rel"; bad=1; fi
  done
  [ "$bad" = 0 ] && { say "all models intact"; exit 0; } || die "models incomplete -- run: bash kit/fetch-models.sh"
fi

need() { [ "$FORCE" = 1 ] && return 0; ok "$1" && return 1 || return 0; }

# curl: fail on http error, follow redirects, retry, resume partial downloads
CURL=(curl -fL --retry 3 --connect-timeout 20 --retry-delay 2)
[ "${ANIM_IPV4:-}" = 1 ] && CURL+=(-4)

fetch() {  # fetch <abs-out> <url>...
  local out="$1"; shift
  local url
  for url in "$@"; do
    say "  downloading $(basename "$out")"
    if "${CURL[@]}" -C - -o "$out.part" "$url"; then mv "$out.part" "$out"; return 0; fi
    rm -f "$out.part"
  done
  die "download failed: $out"
}

mkdir -p "$M"

if need "kokoro-v1.0.onnx"; then fetch "$M/kokoro-v1.0.onnx" "$KOKORO/kokoro-v1.0.onnx"; fi
if need "voices-v1.0.bin";  then fetch "$M/voices-v1.0.bin"  "$KOKORO/voices-v1.0.bin";  fi

if need "$PARA/tokens.txt"; then
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  fetch "$TMP/p.tar.bz2" "$PARA_URL"
  say "  extracting $PARA"
  tar xjf "$TMP/p.tar.bz2" -C "$TMP"
  rm -rf "${M:?}/$PARA"
  mv "$TMP/$PARA" "$M/$PARA"
fi

say "verifying checksums"
fail=0
for rel in "${!SUM[@]}"; do ok "$rel" || { printf '  MISMATCH %s\n' "$rel"; fail=1; }; done
[ "$fail" = 0 ] || die "checksum mismatch -- rerun with --force"
say "models ready in $M"
