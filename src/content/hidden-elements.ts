import type { SwitchSettingKey } from "../shared/settings";
import { pageAttributeName, type PageType } from "./page";

interface HiddenElement {
  readonly selector: string;
  // Restricts the rule to one page type, for elements that m.youtube.com
  // reuses on other pages (the home feed grid also lists search results).
  readonly page?: PageType;
}

// Elements of m.youtube.com hidden per setting. The fixtures in
// tests/fixtures/ are captures of the live site; capture them again and
// check the selectors when YouTube changes its markup.
export const hiddenElements: Record<SwitchSettingKey, readonly HiddenElement[]> = {
  "disable-autoplay": [],
  "hide-recommendations": [
    // home feed
    { selector: "ytm-rich-grid-renderer", page: "home" },
    { selector: "ytm-section-list-renderer", page: "home" },
    // watch page: related videos below the video
    { selector: 'ytm-item-section-renderer[section-identifier="related-items"]', page: "watch" },
  ],
  "disable-captions": [],
  "original-audio": [],
  "stable-volume": [],
  "hide-comments": [
    // watch page: the box below the video with the number of comments
    // ("Kommentare 359") and the comments teaser in it
    { selector: "yt-video-metadata-carousel-view-model:has(yt-comment-teaser-carousel-item-view-model)" },
    { selector: "yt-carousel-item-view-model:has(> yt-comment-teaser-carousel-item-view-model)" },
    { selector: "comments-entry-point-teaser-view-model" },
    // the comments panel that opens over the video
    { selector: "ytm-engagement-panel-section-list-renderer.engagement-panel-comments-section" },
  ],
};

export function attributeName(key: SwitchSettingKey): string {
  return `data-pure-mobile-youtube-${key}`;
}

// One rule per setting, active only while <html> carries the attribute of
// that setting (and of the page type, where given), so toggling a setting or
// navigating needs no new style sheet.
export function hiddenElementsStyleSheet(): string {
  const rules: string[] = [];
  for (const [key, elements] of Object.entries(hiddenElements) as [SwitchSettingKey, readonly HiddenElement[]][]) {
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
