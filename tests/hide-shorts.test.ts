import { describe, expect, it } from "vitest";
import { enable, isHidden, loadFixture } from "./content-helpers";

const shortsShelf = "grid-shelf-view-model:has(ytm-shorts-lockup-view-model)";
const video = 'ytm-video-with-context-renderer:has(a[href^="/watch"])';
const shortsTab = "ytm-pivot-bar-item-renderer:has(.pivot-shorts)";
const homeTab = "ytm-pivot-bar-item-renderer:has(.pivot-w2w)";

function allHidden(selector: string): boolean {
  const elements = [...document.querySelectorAll(selector)];
  if (elements.length === 0) {
    throw new Error(`fixture has no element for ${selector}`);
  }
  return elements.every((element) => getComputedStyle(element).display === "none");
}

describe("hide Shorts", () => {
  it("hides the Shorts shelves in search results and keeps the videos", () => {
    loadFixture("search.html", "/results?search_query=query");
    enable("hide-shorts");
    expect(allHidden(shortsShelf)).toBe(true);
    expect(isHidden(video)).toBe(false);
    expect(isHidden("ytm-search")).toBe(false);
  });

  it("hides the Shorts tab in the navigation bar and keeps the others", () => {
    loadFixture("search.html", "/results?search_query=query");
    enable("hide-shorts");
    expect(isHidden(shortsTab)).toBe(true);
    expect(isHidden(homeTab)).toBe(false);
  });

  it("hides the Shorts tab of the fallback navigation bar as well", () => {
    loadFixture("search.html", "/results?search_query=query");
    // as m.youtube.com renders the bar while the page is slow to start
    for (const tab of document.querySelectorAll(".pivot-bar-item-tab")) {
      tab.className = tab.className.replace(/\bpivot-(w2w|shorts|you)\b/, "$1 pivot-bar-fallback-item");
    }
    enable("hide-shorts");
    expect(isHidden("ytm-pivot-bar-item-renderer:has(.shorts)")).toBe(true);
    expect(isHidden("ytm-pivot-bar-item-renderer:has(.w2w)")).toBe(false);
  });

  it("hides the Shorts tab of a channel and keeps the others", () => {
    loadFixture("channel.html", "/@channel/videos");
    enable("hide-shorts");
    expect(isHidden('yt-tab-shape[tab-title="Shorts"]')).toBe(true);
    expect(isHidden('yt-tab-shape[tab-title="Videos"]')).toBe(false);
  });

  it("hides a single Short in a list of videos", () => {
    loadFixture("search.html", "/results?search_query=query");
    const item = document.querySelector<HTMLAnchorElement>(`${video} a[href^="/watch"]`);
    if (item === null) {
      throw new Error("fixture has no video");
    }
    item.setAttribute("href", "/shorts/video");
    enable("hide-shorts");
    expect(getComputedStyle(item.closest("ytm-video-with-context-renderer") as Element).display).toBe("none");
  });

  it("shows Shorts while the setting is off", () => {
    loadFixture("search.html", "/results?search_query=query");
    enable();
    expect(allHidden(shortsShelf)).toBe(false);
    expect(isHidden(shortsTab)).toBe(false);
  });
});
