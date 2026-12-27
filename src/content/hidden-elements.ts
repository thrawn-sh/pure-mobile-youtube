import type { SettingKey } from "../shared/settings";

// Elements of m.youtube.com hidden per setting. The selectors follow the
// custom elements of the mobile site (ytm-*); verify them against the
// fixtures in tests/fixtures/ when YouTube changes its markup.
export const hiddenElements: Record<SettingKey, readonly string[]> = {
  "hide-comments": [
    // watch page: comments teaser below the video and its section
    'ytm-item-section-renderer[section-identifier="comments-entry-point"]',
    "ytm-comments-entry-point-header-renderer",
    "ytm-comments-entry-point-teaser-renderer",
    // the comments panel that opens over the video
    'ytm-engagement-panel-section-list-renderer[panel-target-id="engagement-panel-comments-section"]',
    "ytm-comment-section-renderer",
  ],
};

export function attributeName(key: SettingKey): string {
  return `data-pure-mobile-youtube-${key}`;
}

// One rule per setting, active only while <html> carries the attribute of
// that setting, so toggling a setting needs no new style sheet.
export function hiddenElementsStyleSheet(): string {
  const rules: string[] = [];
  for (const [key, selectors] of Object.entries(hiddenElements) as [SettingKey, readonly string[]][]) {
    const scopedSelectors = selectors.map((selector) => `html[${attributeName(key)}] ${selector}`);
    rules.push(`${scopedSelectors.join(",\n")} {\n  display: none !important;\n}`);
  }
  return rules.join("\n\n");
}
