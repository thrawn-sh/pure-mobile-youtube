# Pure Mobile for YouTube

Firefox extension for a distraction-free mobile YouTube (`m.youtube.com`),
primarily for Firefox for Android. Not affiliated with or endorsed by
YouTube or Google; YouTube is a trademark of Google LLC.

## Repository

Developed on a private Gitea; every push to `main`, and only `main`, goes
on to the public mirror https://github.com/thrawn-sh/pure-mobile-youtube
(`.gitea/workflows/mirror.yml`, which gitea-configurator writes and keeps,
with the secret `MIRROR_TOKEN` of the organization). Problems and
questions go to the issues there (“Report a problem” on the options page
links to them).

## Development

Requirements: [mise](https://mise.jdx.dev/).

```sh
mise install          # node, betterleaks, git hooks
mise run install      # npm dependencies from package-lock.json
mise run build        # bundle into dist/
mise run lint         # tsc type check and web-ext lint
mise run test         # unit tests against DOM fixtures
mise run package      # unsigned .xpi in artifacts/
mise run source       # source archive for the review on addons.mozilla.org
mise run reproducible # build three times, compare the checksums
mise run sign         # submit to addons.mozilla.org for signing (see Releasing)
```

Checks against the live m.youtube.com and the capture of the test fixtures
are described in [e2e/README.md](e2e/README.md).

CI (`.gitea/workflows/build.yml`, Gitea Actions) scans the history for
secrets and runs the linters, the unit tests and the reproducibility check
on every push and pull request. The e2e checks stay local: YouTube asks
data center addresses to log in.

## Reproducible build

The same commit gives the same `.xpi`, byte for byte:

- node is pinned in `mise.toml`, to the version of the environment in which
  addons.mozilla.org rebuilds the source code of an add-on for review
  (Node 24.14.0 with npm 11.9.0, see [source code
  submission](https://extensionworkshop.com/documentation/publish/source-code-submission/));
  `renovate.json` makes Renovate take the node version from that page
  instead of from the node releases, and `mise run review-environment`
  (also in CI, as a warning) notices when the page changes; every npm
  package is pinned exactly in `package-lock.json` (`npm ci`)
- the version is not written anywhere: the build takes it from the commit
  (`scripts/build-info.mjs`), as the date of the commit in UTC and its
  number on that day (`2026.12.28.5`, without leading zeros, which Firefox
  does not allow)
- esbuild bundles without minifying and gives the same `dist/` for the same
  sources
- `scripts/package.mjs` packs `dist/` with fflate (pure JavaScript, so the
  system's zlib does not matter): files in sorted order, permissions 0644, no
  directory entries, every file dated to the time of the commit
- without git history, as in the source archive of `mise run source`, the
  version and the time come from the `build-info.json` in it;
  `EXTENSION_VERSION` and `SOURCE_DATE_EPOCH` override them

To check a published `.xpi` against the sources:

```sh
git clone https://github.com/thrawn-sh/pure-mobile-youtube.git
cd pure-mobile-youtube
git checkout <commit>
mise install
mise run install
mise run package
sha256sum artifacts/*.xpi
```

`mise run reproducible` builds three times from scratch: twice from the
checkout, the second time with a different umask, time zone and fresh file
times, and once from the source archive, without git history; it fails if
the checksums differ.

Run the extension:

```sh
npm run start:desktop   # Firefox desktop, opens m.youtube.com
npm run start:android   # Firefox for Android via adb, see web-ext docs
```

For Android, enable USB debugging on the device and remote debugging in
Firefox for Android, then pass `--android-device=<id>` (from `adb devices`).

## Debug report

When something does not work on m.youtube.com, pick the extension in
Firefox's menu (on Android: ⋮ → Extensions → “Pure Mobile for YouTube:
save a debug report”). It saves `pure-mobile-for-youtube-debug-<time>.json` to the downloads, with:

- the extension's version, the browser and its window
- the settings, as applied and as stored
- what the extension found on the page: the attributes on `<html>`, and per
  setting how many elements each selector matches and how many of them show
- the player: the loaded video, quality, speed, stable volume, subtitles,
  audio track, ads
- the markup of the page, reduced to its structure as in the test fixtures

The report contains no texts, titles, names or links from the page and not
what was searched for; of the user it contains only the id of the open
video. Nothing is sent: the file stays on the device until it is shared,
for example with a report at
https://github.com/thrawn-sh/pure-mobile-youtube/issues.

## Releasing

A release is the `.xpi` of a commit, with the version the build takes from
that commit, and its source archive (`mise run source`) for the review. The
release notes on addons.mozilla.org are written from the commits since the last
release. Firefox installs only signed packages, so the `.xpi` is signed
through addons.mozilla.org.

The upload is a manual step: the workflow `.gitea/workflows/release.yml`
runs only when started by hand (Actions, `release.yml`, Run workflow), only
on `main` and only once the CI build of its last commit succeeded
(`scripts/check-build.mjs` asks the Gitea API; a commit pushed together with
later ones was not built on its own). It builds that commit again, submits
it with its source archive for signing (`mise run sign`, through
`web-ext sign`), waits up to 15 minutes for the signed `.xpi` and
attaches it and the source archive to a Gitea release named after the
version. Its input chooses the channel:

- `unlisted` (default): signed without a place in the catalogue, installed
  from the release; Mozilla may still review it later
- `listed`: in the catalogue after its review

Every submission carries the notes for the reviewers in
`amo/approval-notes.txt` (how to rebuild the `.xpi` from the source
archive). A listed one also carries the listing in `amo/listing.json`:
name, summary, description (some Markdown), categories for Firefox and
Firefox for Android, homepage and licence, which the first listed version
needs. Each listed submission sets them on addons.mozilla.org again, over
changes made in the Developer Hub, so they are changed in the file. The
licence is a custom one there: addons.mozilla.org offers GPL 3.0 only as
`GPL-3.0-only`. Screenshots, the support site and the privacy policy are
not part of the API; they are kept in the Developer Hub.

The workflow needs the API key of addons.mozilla.org (Developer Hub, Manage
API Keys) as the repository secrets `AMO_API_KEY` (JWT issuer) and
`AMO_API_SECRET` (JWT secret). addons.mozilla.org takes at most 24 new
versions a day per account, and each version only once.

## Privacy

The extension keeps its settings in Firefox's extension storage on the
device and nothing else. It collects no data, sends nothing anywhere and
loads no remote code; its only permissions are that storage and
`m.youtube.com`.

## Known limitations

- **After an update of the extension**, tabs that were open keep the
  stylesheet and the attributes on `<html>` of the previous version next to
  those of the new one until they are reloaded. Something the previous
  version hid and the new one shows stays hidden in such a tab.
- **Stable volume** is the player's own setting, which it keeps in the
  page's storage (`yt-player-drc-pref`). The extension switches it on while
  a video starts; switching the extension's setting off leaves the player's
  setting as it is. Stable volume stays on until it is switched off in the
  player's settings.

## Layout

- `src/content/` content script on m.youtube.com
- `src/options/` options page
- `src/shared/` settings shared by both
- `tests/` vitest unit tests (happy-dom) with a fake of the WebExtension API
- `tests/fixtures/` reduced captures of m.youtube.com for the tests
- `e2e/` checks against the live m.youtube.com, capture of the fixtures
- `static/` manifest, HTML and CSS, copied to `dist/` unchanged
- `scripts/check-build.mjs` release only after a successful build
- `scripts/sign.mjs` submission to addons.mozilla.org for signing
- `amo/` listing on addons.mozilla.org and notes for its reviewers
- `scripts/build.mjs` esbuild bundling, not minified (readable for the
  addons.mozilla.org source review)

## License

GPL-3.0-or-later, see [LICENSE](LICENSE).
