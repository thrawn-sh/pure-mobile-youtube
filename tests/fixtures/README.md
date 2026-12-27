# Fixtures

Captures of the rendered DOM of m.youtube.com, one file per page:

- `home.html` home page, not logged in and without history, so the feed
  grid is empty
- `watch.html` watch page after the ad, video paused
- `watch-comments.html` watch page with the comments panel open
- `channel.html` channel page with the same grid as the home feed

They were taken with Firefox for desktop, headless, with a Firefox for
Android user agent, not logged in and with cookies declined. Scripts,
styles, `<meta>`, SVG paths and image URLs are removed; every text and every
`aria-label`, `title`, `alt` and `content` is replaced by a placeholder, and
links keep their kind only (`/watch?v=video`, `/@channel`, `#`), so that no
names or texts of commenters and no content of YouTube are stored here.

Capture them again when YouTube changes its markup, with the same reduction.
