import type { SettingKey } from "../shared/settings";
import { pageAttributeName, type PageType } from "./page";

interface HiddenElement {
  readonly selector: string;
  // Restricts the rule to one page type, for elements that m.youtube.com
  // reuses on other pages (the home feed grid also lists search results).
  readonly page?: PageType;
}

// Elements of m.youtube.com hidden per setting. The selectors follow the
// custom elements of the mobile site (ytm-*) and the classes of its player
// (ytp-*); verify them against the fixtures in tests/fixtures/ when YouTube
// changes its markup.
export const hiddenElements: Record<SettingKey, readonly HiddenElement[]> = {
  "disable-autoplay": [],
  "hide-recommendations": [
    // home feed
    { selector: "ytm-rich-grid-renderer", page: "home" },
    { selector: "ytm-section-list-renderer", page: "home" },
    // watch page: related videos below the video
    { selector: 'ytm-item-section-renderer[section-identifier="related-items"]', page: "watch" },
    // player: suggestions at the end of the video, end cards, "more videos" when paused
    { selector: ".html5-endscreen" },
    { selector: ".ytp-ce-element" },
    { selector: ".ytp-pause-overlay" },
  ],
  "disable-captions": [],
  "original-audio": [],
  "hide-comments": [
    // watch page: comments teaser below the video and its section
    { selector: 'ytm-item-section-renderer[section-identifier="comments-entry-point"]' },
    { selector: "ytm-comments-entry-point-header-renderer" },
    { selector: "ytm-comments-entry-point-teaser-renderer" },
    // the comments panel that opens over the video
    { selector: 'ytm-engagement-panel-section-list-renderer[panel-target-id="engagement-panel-comments-section"]' },
    { selector: "ytm-comment-section-renderer" },
  ],
};

export function attributeName(key: SettingKey): string {
  return `data-pure-mobile-youtube-${key}`;
}

// One rule per setting, active only while <html> carries the attribute of
// that setting (and of the page type, where given), so toggling a setting or
// navigating needs no new style sheet.
export function hiddenElementsStyleSheet(): string {
  const rules: string[] = [];
  for (const [key, elements] of Object.entries(hiddenElements) as [SettingKey, readonly HiddenElement[]][]) {
    if (elements.length === 0) {
      continue;
    }
    const scopedSelectors = elements.map((element) => {
      const pageCondition = element.page === undefined ? "" : `[${pageAttributeName}="${element.page}"]`;
      return `html[${attributeName(key)}]${pageCondition} ${element.selector}`;
    });
    rules.push(`${scopedSelectors.join(",\n")} {\n  display: none !important;\n}`);
  }
  return rules.join("\n\n");
}
