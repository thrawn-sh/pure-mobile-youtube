import { describe, expect, it } from "vitest";
import { enable, isHidden, loadFixture } from "./content-helpers";

const teaser = "comments-entry-point-teaser-view-model";
const teaserCarouselItem = "yt-carousel-item-view-model";
const commentsBox = "yt-video-metadata-carousel-view-model";
const panel = "ytm-engagement-panel-section-list-renderer.engagement-panel-comments-section";

describe("hide comments", () => {
  it("hides the comments teaser below the video", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable("hide-comments");
    expect(isHidden(teaserCarouselItem)).toBe(true);
    expect(isHidden(teaser)).toBe(true);
  });

  it("hides the box with the number of comments around the teaser", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable("hide-comments");
    expect(isHidden(commentsBox)).toBe(true);
  });

  it("hides the opened comments panel", () => {
    loadFixture("watch-comments.html", "/watch?v=video");
    enable("hide-comments");
    expect(isHidden(panel)).toBe(true);
  });

  it("keeps the rest of the watch page visible", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable("hide-comments");
    expect(isHidden("ytm-slim-video-metadata-section-renderer")).toBe(false);
    expect(isHidden(".html5-video-player")).toBe(false);
    expect(isHidden('ytm-item-section-renderer[section-identifier="related-items"]')).toBe(false);
  });

  it("shows the comments while the setting is off", () => {
    loadFixture("watch-comments.html", "/watch?v=video");
    enable();
    expect(isHidden(teaser)).toBe(false);
    expect(isHidden(commentsBox)).toBe(false);
    expect(isHidden(panel)).toBe(false);
  });
});
