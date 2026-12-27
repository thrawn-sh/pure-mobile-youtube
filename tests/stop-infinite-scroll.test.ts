import { describe, expect, it } from "vitest";
import { enable, isHidden, loadFixture } from "./content-helpers";

const continuation = "ytm-continuation-item-renderer";

describe("stop endless scrolling", () => {
  it("hides the spinner that loads the next page of search results", () => {
    loadFixture("search.html", "/results?search_query=query");
    enable("stop-infinite-scroll");
    expect([...document.querySelectorAll(continuation)].every((element) => getComputedStyle(element).display === "none")).toBe(true);
    expect(isHidden("ytm-video-with-context-renderer")).toBe(false);
  });

  it("hides the spinner of a channel's list of videos", () => {
    loadFixture("channel.html", "/@channel/videos");
    enable("stop-infinite-scroll");
    expect(isHidden(continuation)).toBe(true);
  });

  it("keeps loading while the setting is off", () => {
    loadFixture("search.html", "/results?search_query=query");
    enable();
    expect(isHidden(continuation)).toBe(false);
  });
});
