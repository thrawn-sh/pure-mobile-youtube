# Fixtures

Reduced captures of the rendered DOM of m.youtube.com, written by
`e2e/capture.mjs` (`mise run e2e:capture`):

- `home.html` home page, not logged in and without history, so the feed
  grid is empty
- `watch.html` watch page after the ad, video paused
- `watch-endscreen.html` watch page at the end of the video, with the
  countdown to the next video (autoplay on)
- `watch-comments.html` watch page with the comments panel open
- `channel.html` channel page with the same grid as the home feed
- `search.html` first page of search results, with Shorts shelves

Which pages were loaded how, with which browser settings, and how the
captures are reduced so that no personal data of commenters and no content
of YouTube is stored: see [e2e/README.md](../../e2e/README.md).

Capture them again when YouTube changes its markup and check the selectors
in `src/content/hidden-elements.ts` against them.
