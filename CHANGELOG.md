# Changelog

## 0.2.0 – 2026-12-28

### Added

- Stable volume is switched on when a video starts.
- Like and dislike below the video can be hidden; subscribe stays.
- YouTube starts on the subscriptions instead of the home page.
- The countdown to the next video at the end of a video is cancelled.
- Shorts can be hidden, and a Short opens in the normal player.
- Promotions for the YouTube app can be hidden.
- Endless scrolling can be stopped.
- Turned sideways on a phone or tablet, the video fills the screen and
  everything else is hidden.
- A setting picked in the player is kept for that video.
- The settings page links to the source code and says that nothing is
  collected.
- A debug report: picking the extension in Firefox's menu saves what it sees
  on the page to a file.

### Changed

- The extension is called Pure Mobile for YouTube.
- One video quality for every network, Auto by default: Firefox for Android
  no longer tells Wi-Fi from mobile data, so every network got the mobile
  data quality (144p).
- The extension runs on m.youtube.com over HTTPS only.
- The settings page explains each setting in a full sentence; the quality
  sits with the other playback settings.

### Fixed

- Hide comments also hides the box with the number of comments.
- Autoplay stays off through the ad breaks of long videos.
- A video that starts later (a link with a time, a resumed video) gets the
  settings too.
- The player's menus open above the video when sideways.
- A Short that stays on its page is redirected again, a few times at most,
  also when the browser blocks session storage.
- The default settings apply when the extension storage cannot be read, and
  the page is hidden as by default until the stored settings arrive.
- Only a tap of the user, not a script's click, counts as the user's choice.
- Less work on every change of the page: one observer and one query.

## 0.1.0 – 2026-12-27

First version: recommendations and comments can be hidden, the next video
does not start by itself, subtitles stay off, dubbed videos play their
original audio, the playback speed and the quality can be preset, a
settings page for phones, and a reproducible .xpi.
