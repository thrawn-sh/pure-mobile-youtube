# pure-mobile-youtube

Firefox extension for a distraction-free mobile YouTube (`m.youtube.com`),
primarily for Firefox for Android.

## Development

Requirements: [mise](https://mise.jdx.dev/).

```sh
mise install          # node, betterleaks, git hooks
mise run install      # npm dependencies from package-lock.json
mise run build        # bundle into dist/
mise run lint         # tsc type check and web-ext lint
mise run test         # unit tests against DOM fixtures
mise run package      # unsigned .xpi in artifacts/
```

Checks against the live m.youtube.com and the capture of the test fixtures
are described in [e2e/README.md](e2e/README.md).

Run the extension:

```sh
npm run start:desktop   # Firefox desktop, opens m.youtube.com
npm run start:android   # Firefox for Android via adb, see web-ext docs
```

For Android, enable USB debugging on the device and remote debugging in
Firefox for Android, then pass `--android-device=<id>` (from `adb devices`).

## Layout

- `src/content/` content script on m.youtube.com
- `src/options/` options page
- `src/shared/` settings shared by both
- `tests/` vitest unit tests (happy-dom) with a fake of the WebExtension API
- `tests/fixtures/` reduced captures of m.youtube.com for the tests
- `e2e/` checks against the live m.youtube.com, capture of the fixtures
- `static/` manifest, HTML and CSS, copied to `dist/` unchanged
- `scripts/build.mjs` esbuild bundling, not minified (readable for the
  addons.mozilla.org source review)

## License

GPL-3.0-or-later, see [LICENSE](LICENSE).
