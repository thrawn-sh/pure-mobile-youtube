import { describe, expect, it } from "vitest";
import { enable, isHidden, loadFixture } from "./content-helpers";

describe("hide recommendations", () => {
  it("hides the home feed", () => {
    loadFixture("home.html", "/");
    enable("hide-recommendations");
    expect(isHidden("ytm-rich-grid-renderer")).toBe(true);
    expect(isHidden("#header")).toBe(false);
  });

  it("keeps the same grid on other pages, such as a channel", () => {
    loadFixture("home.html", "/@channel/videos");
    enable("hide-recommendations");
    expect(isHidden("ytm-rich-grid-renderer")).toBe(false);
  });

  it("hides related videos and the player's suggestions on the watch page", () => {
    loadFixture("watch.html", "/watch?v=abc");
    enable("hide-recommendations");
    expect(isHidden("#related")).toBe(true);
    expect(isHidden(".html5-endscreen")).toBe(true);
    expect(isHidden(".ytp-ce-element")).toBe(true);
    expect(isHidden(".ytp-pause-overlay")).toBe(true);
    expect(isHidden("#metadata")).toBe(false);
    expect(isHidden("video")).toBe(false);
  });

  it("follows navigation without a page load", async () => {
    loadFixture("home.html", "/@channel/videos");
    enable("hide-recommendations");
    history.pushState(null, "", "/");
    document.body.append(document.createElement("div"));
    await Promise.resolve();
    expect(isHidden("ytm-rich-grid-renderer")).toBe(true);
  });

  it("shows everything while the setting is off", () => {
    loadFixture("watch.html", "/watch?v=abc");
    enable();
    expect(isHidden("#related")).toBe(false);
    expect(isHidden(".html5-endscreen")).toBe(false);
  });
});
