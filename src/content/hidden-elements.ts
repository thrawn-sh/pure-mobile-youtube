import type { SwitchSettingKey } from "../shared/settings";
import { pageAttributeName, playlistAttributeName, type PageType } from "./page";

interface HiddenElement {
  readonly selector: string;
  // Restricts the rule to one page type, for elements that m.youtube.com
  // reuses on other pages (the home feed grid also lists search results).
  readonly page?: PageType;
  // Restricts the rule to pages that play no playlist or mix.
  readonly outsidePlaylists?: boolean;
}

// Elements of m.youtube.com hidden per setting. The fixtures in
// tests/fixtures/ are captures of the live site; capture them again and
// check the selectors when YouTube changes its markup. YouTube serves older
// markup next to the current one; selectors marked "older markup" come from
// other extensions and filter lists and were not seen on the live site.
export const hiddenElements: Record<SwitchSettingKey, readonly HiddenElement[]> = {
  "disable-autoplay": [],
  "hide-recommendations": [
    // home feed
    { selector: "ytm-rich-grid-renderer", page: "home" },
    { selector: "ytm-section-list-renderer", page: "home" },
    // watch page: related videos below the video
    { selector: 'ytm-item-section-renderer[section-identifier="related-items"]', page: "watch" },
    // the next video at the end of one (with autoplay on, during the
    // countdown): its thumbnail and title; the countdown and its cancel
    // button stay, so that autoplay can still be stopped
    { selector: "player-endscreen .ytwPlayerEndscreenCuedVideoContainer", page: "watch" },
    // the next video button in the player, which plays a recommended video
    // outside a playlist (the previous one, beside it, is disabled there)
    { selector: ".player-middle-controls-prev-next-button", page: "watch", outsidePlaylists: true },
    // older markup: end screen elements and cards of creators over the last
    // seconds of a video; from filter lists, not seen on m.youtube.com
    { selector: ".ytp-ce-element" },
    { selector: ".ytp-cards-teaser" },
    { selector: ".ytp-cards-button" },
  ],
  // greyed out, not hidden: dim.ts
  "dim-recommendations": [],
  "disable-captions": [],
  "original-audio": [],
  "stable-volume": [],
  "landscape-video-only": [],
  "shorts-as-videos": [],
  "start-on-subscriptions": [],
  "stop-infinite-scroll": [
    // the spinner at the end of a list; m.youtube.com loads the next page
    // when it scrolls into view, which a hidden element never does
    { selector: "ytm-continuation-item-renderer" },
  ],
  "hide-app-promos": [
    // "App öffnen" in the top bar, where a logged out user would otherwise
    // find nothing; hidden only while it links to the app
    { selector: '.mobile-topbar-header-sign-in-button:has(a[href^="intent:"])' },
    // banners for the app below the video and at the bottom of the page;
    // from the AdGuard and uBlock Origin lists, not seen on the live site
    // without login
    { selector: "ytm-watch-metadata-app-promo-renderer" },
    { selector: "ytm-mealbar.mealbar-promo-renderer" },
  ],
  "hide-shorts": [
    // the Shorts tab in the navigation bar at the bottom
    { selector: "ytm-pivot-bar-item-renderer:has(.pivot-shorts)" },
    // the same bar as m.youtube.com renders it at times while the page is
    // slow to start (seen next to DeArrow): fallback items, whose classes
    // lack the pivot- prefix
    { selector: "ytm-pivot-bar-item-renderer:has(.pivot-bar-fallback-item.shorts)" },
    // search results: shelves of Shorts, and single Shorts in the list
    { selector: "grid-shelf-view-model:has(ytm-shorts-lockup-view-model)" },
    { selector: 'ytm-video-with-context-renderer:has(a[href^="/shorts/"])' },
    // channel home and home feed: the Shorts shelf and Shorts sections
    { selector: "ytm-reel-shelf-renderer" },
    { selector: "ytm-rich-section-renderer:has(ytm-shorts-lockup-view-model)" },
    // any Shorts left elsewhere
    { selector: "ytm-shorts-lockup-view-model" },
    // older markup
    { selector: "grid-shelf-view-model:has(ytm-shorts-lockup-view-model-v2)" },
    { selector: "ytm-rich-section-renderer:has(ytm-shorts-lockup-view-model-v2)" },
    { selector: "ytm-shorts-lockup-view-model-v2" },
    // the Shorts tab of a channel; only its title tells it apart, and
    // "Shorts" is a name that YouTube does not translate in most languages
    { selector: 'yt-tab-shape[tab-title="Shorts"]' },
  ],
  "hide-likes": [
    // watch page: the action bar below the video; the channel avatar,
    // subscribe, share and the overflow menu stay
    { selector: "yt-compactify-video-action-bar-view-model like-button-view-model" },
    { selector: "yt-compactify-video-action-bar-view-model dislike-button-view-model" },
    // the number of likes below the title ("19 Mio. Likes"): the part right
    // after the channel name, before the views and the age
    { selector: "yt-video-subtitle-view-model .ytVideoSubtitleViewModelBoldSubstring + .ytVideoSubtitleViewModelSubstring" },
    // older markup: the action bar below the video
    { selector: "ytm-slim-video-action-bar-renderer like-button-view-model" },
    { selector: "ytm-slim-video-action-bar-renderer dislike-button-view-model" },
  ],
  "hide-comments": [
    // watch page: the box below the video with the number of comments
    // ("Kommentare 359") and the comments teaser in it
    { selector: "yt-video-metadata-carousel-view-model:has(yt-comment-teaser-carousel-item-view-model)" },
    { selector: "yt-carousel-item-view-model:has(> yt-comment-teaser-carousel-item-view-model)" },
    { selector: "comments-entry-point-teaser-view-model" },
    // the comments panel that opens over the video
    { selector: "ytm-engagement-panel-section-list-renderer.engagement-panel-comments-section" },
    // older markup: the comments entry below the video and its section
    { selector: "ytm-item-section-renderer:has(ytm-comments-entry-point-header-renderer)" },
    { selector: "ytm-comments-entry-point-header-renderer" },
    { selector: "ytm-comment-section-renderer" },
  ],
};

// Elements that m.youtube.com keeps invisible because of what a setting
// hides, shown again while the setting is on. The action bar below the video
// stays at opacity 0 ("Unmeasured") until it has measured all its buttons,
// which never happens once like and dislike have no size.
export const revealedElements: Partial<Record<SwitchSettingKey, readonly HiddenElement[]>> = {
  "hide-likes": [{ selector: "yt-compactify-video-action-bar-view-model .ytCompactifyVideoActionBarViewModelUnmeasured" }],
};

export function attributeName(key: SwitchSettingKey): string {
  return `data-pure-mobile-youtube-${key}`;
}

// One rule per setting, active only while <html> carries the attribute of
// that setting (and of the page type, where given), so toggling a setting or
// navigating needs no new style sheet.
function scopedRules(
  elementsPerSetting: Partial<Record<SwitchSettingKey, readonly HiddenElement[]>>,
  declarations: string,
): string[] {
  const rules: string[] = [];
  for (const [key, elements] of Object.entries(elementsPerSetting) as [SwitchSettingKey, readonly HiddenElement[]][]) {
    if (elements.length === 0) {
      continue;
    }
    const scopedSelectors = elements.map((element) => {
      const pageCondition = element.page === undefined ? "" : `[${pageAttributeName}="${element.page}"]`;
      const playlistCondition = element.outsidePlaylists === true ? `:not([${playlistAttributeName}])` : "";
      return `html[${attributeName(key)}]${pageCondition}${playlistCondition} ${element.selector}`;
    });
    rules.push(`${scopedSelectors.join(",\n")} {\n  ${declarations}\n}`);
  }
  return rules;
}

export function hiddenElementsStyleSheet(): string {
  return [
    ...scopedRules(hiddenElements, "display: none !important;"),
    ...scopedRules(revealedElements, "opacity: 1 !important;\n  pointer-events: auto !important;"),
  ].join("\n\n");
}
