import { beforeEach, describe, expect, it } from "vitest";
import { playingAttributeName, trackPlayback } from "../src/content/dim";
import { enable, isHidden, loadFixture } from "./content-helpers";

const related = 'ytm-item-section-renderer[section-identifier="related-items"]';

function video(): HTMLVideoElement {
  const element = document.querySelector<HTMLVideoElement>(".html5-video-player video");
  if (element === null) {
    throw new Error("fixture has no video in the player");
  }
  return element;
}

// as the browser does: the state first, then the event
function playback(type: "playing" | "pause" | "ended", element = video()): void {
  Object.defineProperty(element, "paused", { configurable: true, value: type !== "playing" });
  Object.defineProperty(element, "ended", { configurable: true, value: type === "ended" });
  element.dispatchEvent(new Event(type));
}

function dimmed(): boolean {
  const style = getComputedStyle(document.querySelector(related) as Element);
  return style.opacity === "0.4" && style.filter === "grayscale(1)";
}

describe("dim related videos while playing", () => {
  beforeEach(() => {
    loadFixture("watch.html", "/watch?v=video");
    trackPlayback();
  });

  it("greys out the related videos while the video plays", () => {
    enable("dim-recommendations");
    playback("playing");
    expect(document.documentElement.hasAttribute(playingAttributeName)).toBe(true);
    expect(dimmed()).toBe(true);
    expect(isHidden(related)).toBe(false);
  });

  it("shows them as usual when the video is paused or has ended", () => {
    enable("dim-recommendations");
    playback("playing");
    playback("pause");
    expect(document.documentElement.hasAttribute(playingAttributeName)).toBe(false);
    playback("playing");
    playback("ended");
    expect(document.documentElement.hasAttribute(playingAttributeName)).toBe(false);
  });

  it("goes by the player's video only", () => {
    const other = document.createElement("video");
    document.body.append(other);
    playback("playing", other);
    expect(document.documentElement.hasAttribute(playingAttributeName)).toBe(false);
  });

  it("leaves them alone while the setting is off", () => {
    enable();
    playback("playing");
    expect(dimmed()).toBe(false);
  });

  it("leaves hiding to Hide recommendations", () => {
    enable("dim-recommendations", "hide-recommendations");
    playback("playing");
    expect(isHidden(related)).toBe(true);
  });
});
