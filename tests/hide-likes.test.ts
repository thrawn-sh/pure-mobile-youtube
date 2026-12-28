import { describe, expect, it } from "vitest";
import { enable, isHidden, loadFixture } from "./content-helpers";

const actionBar = "yt-compactify-video-action-bar-view-model";
const hidden = ["like-button-view-model", "dislike-button-view-model"];

describe("hide likes", () => {
  it("hides like and dislike below the video", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable("hide-likes");
    for (const button of hidden) {
      expect(isHidden(`${actionBar} ${button}`)).toBe(true);
    }
  });

  it("hides the number of likes below the title, and keeps channel, views and age", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable("hide-likes");
    // channel name, likes, views, age, as on the live site
    const parts = [...document.querySelectorAll("yt-video-subtitle-view-model .ytVideoSubtitleViewModelSubtitleContent > span")];
    expect(parts.map((part) => getComputedStyle(part).display === "none")).toEqual([false, true, false, false]);
  });

  it("keeps the channel avatar, subscribe, share and the overflow menu", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable("hide-likes");
    expect(isHidden(actionBar)).toBe(false);
    expect(isHidden(`${actionBar} yt-channel-bar-header-view-model`)).toBe(false);
    expect(isHidden(`${actionBar} yt-subscribe-button-view-model`)).toBe(false);
    expect(isHidden(`${actionBar} .ytCompactifyVideoActionBarViewModelActionButtons > button-view-model`)).toBe(false);
    expect(isHidden(`${actionBar} yt-overflow-menu-button-view-model`)).toBe(false);
    expect(isHidden("yt-video-metadata-view-model")).toBe(false);
  });

  // The action bar keeps its buttons invisible until it has measured all of
  // them, which it never finishes once like and dislike have no size. A new
  // fixture per state: happy-dom keeps a computed style after <html> changes.
  const waitingActionButtons = (): HTMLElement => {
    loadFixture("watch.html", "/watch?v=video");
    const youtubeStyle = document.createElement("style");
    youtubeStyle.textContent = ".ytCompactifyVideoActionBarViewModelUnmeasured { opacity: 0; pointer-events: none; }";
    document.body.append(youtubeStyle);
    const buttons = document.querySelector<HTMLElement>(`${actionBar} .ytCompactifyVideoActionBarViewModelActionButtons`);
    if (buttons === null) {
      throw new Error("fixture has no action buttons");
    }
    buttons.classList.add("ytCompactifyVideoActionBarViewModelUnmeasured");
    return buttons;
  };

  it("shows share and the overflow menu while the action bar waits to measure", () => {
    const buttons = waitingActionButtons();
    enable("hide-likes");
    expect(getComputedStyle(buttons).opacity).toBe("1");
    expect(getComputedStyle(buttons).pointerEvents).toBe("auto");
  });

  it("leaves the measuring of the action bar to YouTube while the setting is off", () => {
    const buttons = waitingActionButtons();
    enable();
    expect(getComputedStyle(buttons).opacity).toBe("0");
  });

  it("shows the buttons while the setting is off", () => {
    loadFixture("watch.html", "/watch?v=video");
    enable();
    for (const button of hidden) {
      expect(isHidden(`${actionBar} ${button}`)).toBe(false);
    }
  });
});
