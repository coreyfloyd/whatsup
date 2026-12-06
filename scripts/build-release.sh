#!/bin/bash
# Build a release archive and checksum, and sign the checksum unless --unsigned.
# Releases are built --unsigned; the configured signing node signs the frozen
# checksum after the maintainer's SIGN approval (RELEASING.md).
# It archives the repository the caller is in, so it can sign a public release
# commit that predates this script.
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
VERSION="$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["version"])' "$ROOT/mod/.claude-plugin/plugin.json")"
OUT="${1:-$ROOT/dist}"
UNSIGNED=false
if [ "$#" -gt 2 ]; then
  echo "usage: $0 [output-directory] [--unsigned]" >&2; exit 2
fi
case "${2:-}" in
  --unsigned) UNSIGNED=true ;;
  "") : ;;
  *) echo "usage: $0 [output-directory] [--unsigned]" >&2; exit 2 ;;
esac
if [ "$UNSIGNED" = false ]; then
  KEY="${WHATSUP_GPG_KEY:?set WHATSUP_GPG_KEY to the signing key fingerprint}"
fi

# Only tracked-file changes count as dirty: git archive below never packages
# untracked files, so an in-tree output directory cannot leak into the archive.
if [ -n "$(cd "$ROOT" && git status --porcelain --untracked-files=no)" ]; then
  echo "refusing to build: working tree is dirty" >&2
  exit 1
fi

# If the release tag exists, HEAD must be the commit it points at.
TAG="v$VERSION"
if (cd "$ROOT" && git rev-parse --verify --quiet "refs/tags/$TAG") >/dev/null 2>&1; then
  HEAD_COMMIT="$(cd "$ROOT" && git rev-parse HEAD)"
  TAG_COMMIT="$(cd "$ROOT" && git rev-parse "refs/tags/$TAG^{commit}")"
  if [ "$HEAD_COMMIT" != "$TAG_COMMIT" ]; then
    echo "refusing to build: HEAD ($HEAD_COMMIT) is not tag $TAG ($TAG_COMMIT)" >&2
    exit 1
  fi
fi

mkdir -p "$OUT"
# Absolute, so a relative argument means the caller's directory, not $ROOT.
OUT="$(cd "$OUT" && pwd)"
ARCHIVE="$OUT/whatsup-$VERSION.tar.gz"
# The archive is the tracked tree at HEAD under a literal whatsup/ root,
# whatever the checkout directory is called.
(cd "$ROOT" && git archive --format=tar.gz --prefix=whatsup/ -o "$ARCHIVE" HEAD)
(cd "$OUT" && shasum -a 256 "$(basename "$ARCHIVE")") > "$ARCHIVE.sha256"
if [ "$UNSIGNED" = true ]; then
  # Never leave an older signature beside a freshly rebuilt candidate.
  rm -f "$ARCHIVE.asc"
  echo "Unsigned candidate only; it must be signed before publication."
  exit 0
fi
gpg --batch --yes --local-user "$KEY" --detach-sign --armor --output "$ARCHIVE.asc" "$ARCHIVE.sha256"
