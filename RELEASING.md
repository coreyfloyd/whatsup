# Releasing whatsup

## Release contract

The public repository is `coreyfloyd/whatsup`. Its initial commit contains only
the reviewed release-ready tree. The private source repository retains its full
history. Do not rename its remote, make it public, or push its branches or tags
to the public repository. Publication is a separate, human-confirmed action;
preparing a candidate does not authorize running the publication commands below.

The marketplace entry and plugin manifest both carry version `0.2.6`. Keep them
in sync for later releases. The plugin payload is `mod/`; the reader ships inside
it. A GitHub marketplace install requires no release archive or pip dependency.

## Prerequisites

Use Git, Python 3.10+ and Claude Code 2.1.302 with Mods support. Publishing also
requires authenticated GitHub CLI access as the repository owner. Complete review
and integration verification before publication. Use a clean committed candidate;
untracked files are excluded by `git archive` and must be reviewed separately.

## Verify the candidate

From the release-ready source checkout:

```bash
set -euo pipefail
test -z "$(git status --porcelain)"
git diff --check
PYTHONPATH=src python3 -m unittest discover -s tests -v
claude plugin test mod
claude plugin validate mod
claude plugin validate .claude-plugin/marketplace.json
```

Review every tracked file, including hidden manifests, workflows, fixture bodies,
recorded snapshots, URLs and image pixels. Confirm no private tools, hosts,
repository references, quotes or personal data remain; the author and public
package URL are intentional attribution. Confirm the README image and examples
match the current design. Confirm no planning history, design proposals,
verification records, render tooling or local Claude settings are in the tree.
The release tests check packaging and neutral replay identities, but cannot
replace this content review.

## Build an isolated initial commit

Run in Bash from the verified source root. This exports tracked bytes only,
without `.git`, then creates a separate repository. It leaves source history and
remotes intact. Retain the printed candidate directory for review.

```bash
set -euo pipefail
RELEASE_SOURCE="$PWD"
RELEASE_COMMIT="$(git rev-parse HEAD)"
RELEASE_TREE="$(git rev-parse 'HEAD^{tree}')"
RELEASE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/whatsup-release.XXXXXX")"
git archive --format=tar "$RELEASE_COMMIT" > "$RELEASE_DIR/source.tar"
mkdir "$RELEASE_DIR/whatsup"
tar -xf "$RELEASE_DIR/source.tar" -C "$RELEASE_DIR/whatsup"
(
  cd "$RELEASE_DIR/whatsup"
  git init -b main
  git add --all
  git commit -m 'Initial whatsup release'
  test "$(git rev-list --count HEAD)" = 1
  test "$(git rev-parse 'HEAD^{tree}')" = "$RELEASE_TREE"
  PYTHONPATH=src python3 -m unittest discover -s tests -v
  claude plugin test mod
  claude plugin validate mod
  claude plugin validate .claude-plugin/marketplace.json
)
printf 'Review isolated candidate: %s\nSource commit: %s\n' \
  "$RELEASE_DIR/whatsup" "$RELEASE_COMMIT"
```

Git needs the maintainer's normal author configuration. Do not copy source logs,
review reports or private issue references into the initial commit message.
Review the isolated `git log --all -p` as well as its tree: it must have exactly
one commit, no parents and no private history. The equality check above ensures
the initial commit has exactly the reviewed source tree. Do not run the export
again on an already published repository to replace its history.

## Publish (after human confirmation)

The maintainer explicitly approves the isolated candidate and creation of the
public repository. Then, in the same Bash shell with `RELEASE_DIR` still set:

```bash
set -euo pipefail
cd "$RELEASE_DIR/whatsup"
test "$(git rev-list --count HEAD)" = 1
test "$(git branch --show-current)" = main
# This must fail with repository-not-found. Authentication/network failure is
# not evidence of absence; resolve either before creating anything.
gh repo view coreyfloyd/whatsup
```

If that repository exists, stop and inspect it; never overwrite an existing
remote history. Once absence has been confirmed and publication authorized:

```bash
gh repo create coreyfloyd/whatsup --public --source . --remote origin --push
```

Only this newly initialized repository is pushed. Do not add the public remote
to the private source repository. Do not push any private branches or tags.

## Verify the published release

Confirm the public default branch has the initial commit and the `contracts`
workflow succeeds for the pushed commit. Then in a disposable directory:

```bash
VERIFY_DIR="$(mktemp -d "${TMPDIR:-/tmp}/whatsup-verify.XXXXXX")"
git clone https://github.com/coreyfloyd/whatsup.git "$VERIFY_DIR/whatsup"
test "$(git -C "$VERIFY_DIR/whatsup" rev-list --count HEAD)" = 1
claude plugin validate "$VERIFY_DIR/whatsup/mod"
claude plugin validate "$VERIFY_DIR/whatsup/.claude-plugin/marketplace.json"
claude plugin marketplace add coreyfloyd/whatsup
claude plugin install whatsup@whatsup
```

Use a disposable Claude configuration to avoid changing a live installation.
Start a new session, open `/whatsup`, report a scope and a text-only progress item,
and verify replacement, worker display and explicit destination opening. Check
that the installed plugin cache includes `reader/main.py` and its package.
[INSTALLATION.md](INSTALLATION.md) lists prerequisites and credential behavior.
A validation pass alone does not attest an end-to-end public install.

## Later releases

Maintain the public repository's history normally after the initial publication.
Build the transfer tree with `git archive` from the private source, never by
copying the checkout: `.gitattributes` marks the private-only paths (agent rules,
tool settings, the workflow module and the planning folders under `docs/`)
`export-ignore`, and `tests/test_release.py` fails if an archive contains one.
A new private-only path needs its own `export-ignore` line and a test entry.
Transfer only reviewed release-tree changes, synchronize both version fields,
run the same suites, and follow the public repository's review and branch policy.
Each published version then gets a signed GitHub release, below.

## Signed GitHub releases

A release is tagged in the public repository at the commit that carries the
version in `mod/.claude-plugin/plugin.json`, and publishes:

```text
tag and title: v<version>

whatsup-<version>.tar.gz
whatsup-<version>.tar.gz.sha256
whatsup-<version>.tar.gz.asc
whatsup-release.asc
verify-release.sh
```

The archive is the tracked tree at the tagged commit under a `whatsup/` root.
The checksum is signed, not the archive. `verify-release.sh` is published
unmodified from `scripts/`, so someone holding only the release assets can verify
the archive before extracting it. Commits are not signed; the signed checksum is
the release's proof of origin.

The signing key is the maintainer's release key, shared with the maintainer's
other plugin releases. Its fingerprint is in `RELEASE_SIGNING_FINGERPRINT` and its
public key is `keys/whatsup-release.asc`. `tests/test_release_signing.py` fails if
the two disagree. The key file carries the primary key and its dedicated signing
subkey. Releases from 0.2.6 on are signed by the subkey; earlier releases, signed
by the primary key, still verify with the same file. Never replace the key in a
routine release. Rotating it is a separate, reviewed change. Before the signing
subkey expires (2027-11-16), the key's owner renews it and the renewed public key
file is committed here; expiry stops new signing, not verification.

### Signing: maintainer approval, signing node signature

The maintainer approves each exact release by replying **SIGN** to its approval
summary. The summary freezes the version, commit, tag, archive and checksum
hashes and the exact upload list; a changed candidate needs a new summary and a
new SIGN. The maintainer is never asked to run signing commands, set `GPG_TTY`,
answer a pinentry prompt or provide a passphrase.

After SIGN, the configured signing node signs only the frozen checksum with the
release key's dedicated, expiring, signing-only subkey, held by its managed-secret
service. The primary secret key stays off that node. Key and passphrase bytes
never enter agent output, command arguments or logs. `verify-release.sh` checks
the primary fingerprint, so a subkey signature verifies against the published key
file, which carries the primary key and the signing subkey. Consumers holding an
older copy of the key file need the current one to verify subkey-signed releases.

### Tag the published commit

In a clone of the public repository whose `main` holds the published version:

```bash
set -euo pipefail
WHATSUP_SOURCE=/path/to/private/source/checkout
test -z "$(git status --short)"
git fetch origin main --tags
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"
VERSION_VALUE="$(python3 -c 'import json; print(json.load(open("mod/.claude-plugin/plugin.json"))["version"])')"
TAG="v$VERSION_VALUE"
FINGERPRINT="$(tr -d '[:space:]' < "$WHATSUP_SOURCE/RELEASE_SIGNING_FINGERPRINT")"
test -z "$(git ls-remote --tags origin "refs/tags/$TAG" "refs/tags/$TAG^{}")"
git tag -a "$TAG" HEAD -m "whatsup $VERSION_VALUE"
git push origin "$TAG"
test "$(git ls-remote origin "refs/tags/$TAG^{}" | awk '{print $1}')" = "$(git rev-parse HEAD)"
```

Never move or force-push a published tag. The signing node refuses a release
whose tag is absent or does not resolve to the approved commit.

### Build the unsigned candidate

In that clone, on the tagged commit. The build script archives the repository it
is run from, so the source checkout's copy also builds a published commit that
predates the script:

```bash
bash "$WHATSUP_SOURCE/scripts/build-release.sh" "$TMPDIR/whatsup-dist" --unsigned
cp "$WHATSUP_SOURCE/keys/whatsup-release.asc" "$WHATSUP_SOURCE/scripts/verify-release.sh" "$TMPDIR/whatsup-dist/"
```

This writes the archive and checksum without running GnuPG and removes any stale
signature. If the tag exists, the build refuses unless `HEAD` is the tagged
commit. Freeze these files; the approval summary names them. After SIGN, signing
adds only the detached checksum signature. Never rebuild an approved candidate,
and never run the build in signing mode for a release.

### Verify, publish and re-verify

The signing node publishes the release for `$TAG` with `$TAG` as its title and
reviewed release notes, attaching the archive, checksum, signature, public key and
verification script, then downloads all five assets afresh and runs the
downloaded `verify-release.sh` with the fingerprint above. Check it the same way:

```bash
DIST="$TMPDIR/whatsup-dist"
bash "$WHATSUP_SOURCE/scripts/verify-release.sh" \
  "$DIST/whatsup-$VERSION_VALUE.tar.gz" "$WHATSUP_SOURCE/keys/whatsup-release.asc" "$FINGERPRINT"
test -z "$(tar -tzf "$DIST/whatsup-$VERSION_VALUE.tar.gz" | grep -v '^whatsup/')"
```

Compare the downloaded key and script with the source copies using `cmp`. Stop
on any mismatch and inspect the remote tag, release, asset names and checksums
before changing anything remote; do not assume an upload with the same name
overwrites the old asset.

## Failure and recovery

A failed candidate check blocks publishing. Fix the source, commit it and export
a new isolated candidate. Before publication, a rejected candidate may be retained
for inspection; never rewrite the private source history. After publication,
correct mistakes with reviewed commits. Do not force-push or move published tags.
If private data is exposed, stop further publication, revoke any exposed credential
and have the maintainer handle repository/history remediation explicitly.
