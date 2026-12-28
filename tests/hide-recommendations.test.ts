import { describe, expect, it, vi } from "vitest";
import { pageAttributeName } from "../src/content/page";
import { enable, isHidden, loadFixture } from "./content-helpers";

const related = 'ytm-item-section-renderer[section-identifier="related-items"]';

describe("hide recommendations", () => {
  it("hides the home feed", () => {
    loadFixture("home.html", "/");
    enable("hide-recommendations");
    expect(isHidden("ytm-rich-grid-renderer")).toBe(true);
    expect(isHidden("ytm-mobile-topbar-renderer")).toBe(false);
  });

  it("keeps the same grid on a channel page", () => {
    loadFixture("channel.html", "/@channel/videos");
    enable("hide-recommendations");
    expect(isHidden("ytm-rich-grid-renderer")).toBe(false);
  });

  it("hides related videos on the watch page", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable("hide-recommendations");
    expect(isHidden(related)).toBe(true);
    expect(isHidden("ytm-slim-video-metadata-section-renderer")).toBe(false);
    expect(isHidden(".html5-video-player")).toBe(false);
  });

  it("follows navigation without a page load", async () => {
    loadFixture("home.html", "/@channel/videos");
    enable("hide-recommendations");
    // isHidden only after the page attribute changed: happy-dom caches computed
    // styles and does not recompute them when an attribute of <html> changes
    history.pushState(null, "", "/");
    document.body.append(document.createElement("div"));
    await vi.waitFor(() => expect(document.documentElement.getAttribute(pageAttributeName)).toBe("home"));
    expect(isHidden("ytm-rich-grid-renderer")).toBe(true);
  });

  it("hides the next video at the end, and keeps the countdown and its cancel button", () => {
    loadFixture("watch-endscreen.html", "/watch?v=video");
    enable("hide-recommendations");
    expect(isHidden("player-endscreen .ytwPlayerEndscreenCuedVideoContainer")).toBe(true);
    expect(isHidden("player-endscreen .ytwPlayerEndscreenHeader")).toBe(false);
    expect(isHidden("player-endscreen ytm-button-renderer.icon-remove")).toBe(false);
  });

  it("hides the next video button outside playlists, and keeps replay", () => {
    loadFixture("watch-endscreen.html", "/watch?v=video");
    enable("hide-recommendations");
    expect(isHidden(".player-middle-controls-prev-next-button:not(.icon-disable)")).toBe(true);
    expect(isHidden(".endscreen-replay-button")).toBe(false);
  });

  it("keeps the next video button in playlists and mixes", () => {
    loadFixture("watch-endscreen.html", "/watch?v=video&list=RDvideo");
    enable("hide-recommendations");
    expect(isHidden(".player-middle-controls-prev-next-button:not(.icon-disable)")).toBe(false);
  });

  it("hides end screen elements and cards of creators (older markup)", () => {
    loadFixture("watch.html", "/watch?v=video");
    const player = document.querySelector(".html5-video-player");
    for (const name of ["ytp-ce-element", "ytp-cards-teaser", "ytp-cards-button"]) {
      const element = document.createElement("div");
      element.className = name;
      player?.append(element);
    }
    enable("hide-recommendations");
    for (const name of ["ytp-ce-element", "ytp-cards-teaser", "ytp-cards-button"]) {
      expect(isHidden(`.${name}`)).toBe(true);
    }
  });

  it("shows everything while the setting is off", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable();
    expect(isHidden(related)).toBe(false);
  });
});
