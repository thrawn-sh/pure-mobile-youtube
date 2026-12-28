# e2e: checks against the live m.youtube.com

Two scripts drive a headless Firefox with a Firefox for Android user agent
and a touch screen as its only pointer (`ui.primaryPointerCapabilities`)
against the real m.youtube.com:

- `verify.mjs` loads the extension from `dist/` and checks what it does
- `capture.mjs` loads the pages without the extension and stores reduced
  captures of their DOM as unit test fixtures in `tests/fixtures/`

Neither runs in the git hooks or in CI. YouTube asks data center addresses
to log in ("confirm you're not a bot") for many videos, and asks more often
the more pages an address loads, so the results depend on the network and
cannot be repeated at will.

## Running

```sh
mise run e2e:setup                     # once: Firefox (and libraries, see below) into e2e/.cache/
mise run e2e:verify                    # build, then check the extension
mise run e2e:verify -- --without-extension   # the same checks against the plain site
mise run e2e:capture                   # write tests/fixtures/*.html
mise run e2e:capture -- --only=search.html   # write only the named fixtures
```

`OTHER_EXTENSIONS` installs further extensions next to it, to check that
they get along, e.g. the signed `.xpi` of uBlock Origin from
addons.mozilla.org (several paths separated by `:`):

```sh
OTHER_EXTENSIONS=/path/to/ublock-origin.xpi mise run e2e:verify
```

On 2026-12-28, with uBlock Origin 1.78.2, the checks gave the same results
as without it: uBlock Origin removed the ad before the video, and both runs
missed only the autoplay switch, which m.youtube.com had not rendered yet
when the check looked (see the findings below).

With DeArrow 2.3.13 the same day, m.youtube.com started so slowly in this
headless browser, with and without this extension, that most checks ran
before the page was there: the player's video had no duration yet after
45 s. With 20 s of waiting DeArrow worked (its titles and thumbnails were
in the search results), and the navigation bar was the fallback that
m.youtube.com renders while it starts (`pivot-bar-fallback-item`, classes
without the `pivot-` prefix), whose Shorts tab the extension now hides as
well. Whether the two get along on a phone is open.

`setup.sh` downloads the current Firefox release with `@puppeteer/browsers`.
Where Firefox's system libraries (GTK, NSS, ALSA, X11) are missing and there
is no root, as in the development container, it downloads the Debian
packages with `apt-get download` and unpacks them into `e2e/.cache/sysroot/`
without installing them; `browser.mjs` then points `LD_LIBRARY_PATH` there.
In that setup Firefox's sandbox is switched off, because it needs `chroot`,
which an unprivileged container does not allow. The browser loads nothing
but m.youtube.com.

## Browser

| Setting | Value |
|---|---|
| Browser | Firefox 162.0.2 for Linux, headless, driven by Puppeteer over WebDriver BiDi |
| Extension | `dist/`, installed as a temporary add-on |
| User agent | `Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0` |
| Viewport | 412 × 915 |
| Language | `de-DE, de` |
| Autoplay of media | allowed (`media.autoplay.default = 0`) |
| Login | none, a fresh profile per run |
| Cookies | consent declined ("Alle ablehnen" in `ytm-consent-bump-v2-renderer`) |

## Pages and steps

Both scripts start the same way (`session.mjs`):

1. `https://m.youtube.com/`, wait 3 s, decline the cookie consent, wait 3 s.

`verify.mjs` then:

2. Home page: checks that it opened the subscriptions (`/feed/subscriptions`,
   empty without login) and that the top bar is visible.
3. `https://m.youtube.com/results?search_query=katzen`, wait 4 s: checks
   that the Shorts (`ytm-shorts-lockup-view-model`) and the Shorts tab of the
   navigation bar are hidden and the videos visible. Scrolls to the end of
   the results three times, 2.5 s each, and checks that no further results
   load. Taps the home tab of the navigation bar, which navigates without
   loading the page, and checks that the page becomes `/feed/subscriptions`
   within 10 s; then loads the results again. Opens the first Short
   of the results (`/shorts/<id>`) and checks that the page becomes
   `/watch?v=<id>` within 10 s.
4. Stores stable volume as switched off (`yt-player-drc-pref` = 0 in
   `localStorage`, as the player's menu does), then
   `https://m.youtube.com/watch?v=dQw4w9WgXcQ`, wait 5 s, stop if the player
   response is not playable (bot check). The test video plays without login,
   has an ad before it, comments, related videos, and subtitles that YouTube
   switches on by itself for a German browser.
5. Starts the video with the player's `playVideo()` (m.youtube.com waits for
   a tap), waits up to 45 s until no ad shows (`ad-showing`) and the video is
   past 3 s, then 4 s more.
6. Checks subtitles (`getOption("captions", "track")`), the autoplay switch
   (`player-autonav-toggle button[aria-pressed]`, waited for up to 5 s, and
   up to 5 s more after a tap on the player where it does not come), stable volume
   (`getDrcUserPreference()` is 1), the comments box
   (`yt-video-metadata-carousel-view-model`), like and dislike in the action
   bar below the video, and that subscribe and share stay visible (the action
   buttons at opacity 1), the "App öffnen" button in the top bar, related videos, the
   comments teaser and the video metadata. Reads the video id from the
   player's `getVideoData()`. Sets the speed to 1.5 with
   the player's `setPlaybackRate()` and reads it back from the player and the
   `<video>` element, then sets it back to 1. Reads the quality
   (`getPlaybackQuality()`): the setting defaults to Auto, so the player
   picks it as without the extension, not 144p (`tiny`).
7. Turns the viewport sideways (915 × 412), waits 2 s and checks
   that the player container covers the whole screen (`elementFromPoint` in
   all four corners) and that the video is fully visible and as large as
   fits; taps the video, opens the player's settings and checks that the
   menu is on top (`elementFromPoint`); then turns it back.
8. Seeks to 2 s before the end, waits 20 s and checks that the page is still
   on the test video.

`capture.mjs` then, without the extension:

2. Home page → `home.html`.
3. Test video as in steps 4 and 5 above, paused → `watch.html`.
4. Seeks to 1 s before the end with the player's `seekTo()` and plays until
   the countdown to the next video shows → `watch-endscreen.html`, then
   cancels the countdown.
5. Taps `comments-entry-point-teaser-view-model`, waits 4 s →
   `watch-comments.html`.
6. `https://m.youtube.com/@RickAstleyYT/videos`, wait 5 s → `channel.html`.
7. `https://m.youtube.com/results?search_query=katzen`, wait 4 s →
   `search.html` (first page, with Shorts shelves).

Each capture is `document.body` after rendering, reduced in `reduce()`:
scripts, styles, `<meta>`, `<link>`, iframes, SVG paths, image URLs and
inline styles are removed; every text and every `aria-label`, `title`, `alt`,
`content` and `placeholder` becomes a placeholder; links keep their kind only
(`/watch?v=video`, `/shorts/video`, `/@channel`, `intent://app` for links
that open the YouTube app, `#`). No names or texts of
commenters, no channel handles and no video ids remain.

## Results on 2026-12-27

| Check | With the extension | Without |
|---|---|---|
| Home: opens the subscriptions | pass | fail, stays on `/` |
| Navigation: home tab opens the subscriptions | pass | fail, stays on `/` |
| Home: top bar visible | pass | pass |
| Search: Shorts hidden | pass | fail, 40 visible |
| Search: videos visible | pass | pass |
| Search: no further page when scrolling | pass | fail, 17 results became 29 |
| Navigation: Shorts tab hidden | pass | fail |
| Shorts: open as normal videos | pass | fail, stays on `/shorts/<id>` |
| Watch: subtitles off | pass | fail, `de-DE` switched on |
| Watch: autoplay off | pass | fail, `aria-pressed=true` |
| Watch: stable volume on | pass | fail, stays 0 |
| Watch: related videos hidden | pass | fail |
| Watch: comments teaser hidden | pass | fail |
| Watch: comments box hidden | pass | fail |
| Watch: like, dislike hidden | pass | fail |
| Watch: subscribe button visible | pass | pass |
| Watch: share button visible | pass | pass |
| Watch: open app button hidden | pass | fail |
| Watch: video metadata visible | pass | pass |
| Player: `setPlaybackRate` sets the speed | pass | pass |
| Player: `getVideoData` reports the video | pass | pass |
| Watch: quality left to the player | pass | pass, `medium` (360p) |
| Sideways: player covers the screen | pass | fail |
| Sideways: whole video visible, as large as fits | pass | fail, cut off at the bottom |
| Sideways: player menu above the video | pass | pass |
| Watch: no next video after the end | pass | fail, next video opened |

Not covered:

- **Original audio instead of dubbing**: no video with several audio tracks
  played from the container; YouTube asked for a login for every candidate
  (eight videos from a search for "MrBeast"). The player methods the
  extension uses (`getAudioTrack`, `setAudioTrack`, `getAvailableAudioTracks`,
  `getPlayerResponse`) exist on m.youtube.com.
- **Stable volume audio**: the test video has no compressed audio track
  (`hasDrcAudioTrack()` is false), so only the preference is checked, not
  the switch to that track. Eight other videos from a search asked for a
  login. The player switches the track by itself when the preference changes
  (`setDrcUserPreference` in `base.js`).
- **Playback speed through the extension**: the setting defaults to 1×, and
  the scripts cannot change the extension's storage, so only the player
  method it relies on is checked, not a run with 1.5× or 2× selected.
- **A chosen quality**: the setting defaults to Auto, and the scripts cannot
  change the extension's storage, so a run with a chosen quality is not
  checked; the unit tests cover it.
- **Debug report**: Firefox does not let the scripts tap the extension's
  menu entry or open its pages. A build that saved the report by itself on
  the watch page saved it as a file of 86 KiB, with the page left as it was;
  the path from the menu entry to the content script is covered by unit
  tests. m.youtube.com takes a click on a link in the page for a navigation,
  so the link for the download stays out of the page.
- **Player settings opened by the user**: the extension stops enforcing for
  that video once `.player-settings-icon` or `ytm-closed-captioning-button`
  is tapped; seen on the live site, covered by unit tests only.
- **App banners** (`ytm-watch-metadata-app-promo-renderer`,
  `ytm-mealbar.mealbar-promo-renderer`, from the AdGuard and uBlock Origin
  lists): not shown to the browser of the scripts.
- **Home feed hidden**: the home page opens the subscriptions, and the
  scripts cannot switch that setting off, so the hidden feed
  (`ytm-rich-grid-renderer`) is covered by unit tests only.
- **Subscriptions with login**: the scripts run without login, where the
  subscriptions page stays empty; seen with login: not yet.
- **Shorts on the channel home and in the home feed** (`ytm-reel-shelf-renderer`,
  `ytm-rich-section-renderer`): seen on the channel home by hand, not
  checked by the script; the home feed without login is empty.
- **End screen suggestions**: m.youtube.com shows none at the end of a video
  with autoplay off; the desktop player's classes (`.html5-endscreen`,
  `.ytp-ce-element`, `.ytp-pause-overlay`) do not occur.

## Findings that changed the extension

- Turned sideways, the plain site keeps the top bar and cuts the video off at
  the bottom. The extension fixes `#player-container-id` (a child of
  `<body>`) over the page; the video is sized by `.html5-video-container`,
  which the player leaves at height 0, so that container needs a size too.
  The player's controls live in the same container and work across the
  screen. Its menus (quality, speed, subtitles) do not: they open in
  `bottom-sheet-container` under `ytm-app`, which the extension lifts above
  the fixed player.
- With autoplay on, the end of a video shows a countdown
  (`player-endscreen`, `[data-has-timer-countdown="true"]`) and the next
  video starts after about 10 s. A click on its cross
  (`ytm-button-renderer.icon-remove button`, "Autoplay für dieses Video
  abbrechen") cancels it and the page stays on the video; checked once by
  hand, since with the extension the switch is off and no countdown shows.
- The box with the number of comments below the video
  (`yt-video-metadata-carousel-view-model`) is the carousel around the
  comments teaser; hiding only the teaser left the box with its title.
- The action bar below the video (`yt-compactify-video-action-bar-view-model`)
  keeps its buttons at opacity 0 (`ytCompactifyVideoActionBarViewModelUnmeasured`)
  until it has measured all of them. With like and dislike hidden it never
  finishes, so share and the overflow menu stayed invisible; the extension
  shows them again.
- Stable volume is `setDrcUserPreference` / `getDrcUserPreference` on the
  player. Its menu passes the number 1 (on) or 0 (off), and the player
  treats anything but 1 as off, `true` included; nothing stored means on.
- The comments teaser is a carousel item (`yt-comment-teaser-carousel-item-view-model`),
  the comments panel has the class `engagement-panel-comments-section`.
- The autoplay switch is `player-autonav-toggle button`. The player renders
  it again when the video starts after the ad and restores autoplay to on,
  so the extension switches it off again each time. A video with one ad
  took four clicks (three when the switch first appears, one after the ad),
  so the former cap of five clicks per video ran out on longer videos with
  ad breaks and left autoplay on; the cap is now five clicks per ten seconds.
- On 2026-12-28 the switch was at times not in the page 4 s after the video
  started (with and without the extension, with and without uBlock Origin),
  at other times it was; it came once the player's controls were shown.
  The extension switches it off whenever it appears (it watches the page),
  and the next video did not start at the end in any run with the
  extension; without it, the next video started. The check waits for the
  switch now instead of reading it once.
- A mix (`list=RD…`) goes on to its next video at the end whether autoplay
  is on or not, and stopping the `ended` event does not keep it from doing
  so. The player also takes a pause in about the last second for the end:
  paused 0.74 s before it, the mix went on; paused 1.74 s before, it stayed,
  and a tap on play let it end and go on. The extension pauses a video of a
  mix between 1.75 and 2 s before its end (`src/content/mix.ts`).
- The line below the title reads channel, likes, views and age
  ("@RickAstleyYT 19 Mio. Likes 1,8 Mrd. Aufrufe vor 17 Jahren"); the
  number of likes is the part right after the channel name, which "Hide
  likes" hides.
- The player's menu (opened in the sideways check) ignores Escape and keeps
  the video paused while open; going back to close it (`#bottom-sheet`)
  reloads the video. Until 2026-12-28 the check of the end of the video ran
  with the menu open and never reached the end; it opens the video afresh
  now and checks that it ended.
- At the end of a video the player offers replay and a next video button,
  which outside a playlist plays a recommended video; "Hide recommendations"
  hides it there and keeps it in playlists and mixes.
- Not on m.youtube.com without login (2026-12-28): suggestions in the player
  at the end of a video (it offers replay and the next video button only),
  the end screen elements and cards of creators, shelves of recommendations
  between search results (three searches).
- Ads play in the same `<video>` element before the video; the first seconds
  in which the extension switches subtitles and audio count from the video
  itself.
