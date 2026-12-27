import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { enable, loadFixture } from "./content-helpers";

const portrait = { width: 412, height: 915 };
const landscape = { width: 915, height: 412 };

function setViewport(size: { width: number; height: number }): void {
  (window as unknown as { happyDOM: { setViewport(size: object): void } }).happyDOM.setViewport(size);
}

// Touch points decide (pointer: coarse) in happy-dom.
function setTouchPoints(count: number): void {
  (window as unknown as { happyDOM: { settings: { navigator: { maxTouchPoints: number } } } }).happyDOM.settings.navigator.maxTouchPoints = count;
}

function playerContainer(): HTMLElement {
  const element = document.querySelector<HTMLElement>("#player-container-id");
  if (element === null) {
    throw new Error("fixture has no player container");
  }
  return element;
}

describe("video only when sideways", () => {
  beforeEach(() => setTouchPoints(5));
  afterEach(() => {
    setViewport(portrait);
    setTouchPoints(0);
  });

  it("lays the player over the whole page in landscape", () => {
    setViewport(landscape);
    loadFixture("watch.html", "/watch?v=video");
    enable("landscape-video-only");
    const style = getComputedStyle(playerContainer());
    expect(style.position).toBe("fixed");
    expect(style.zIndex).toBe("2147483646");
    expect(getComputedStyle(document.body).overflow).toBe("hidden");
    // the player leaves the video's container at height 0
    expect(getComputedStyle(document.querySelector(".html5-video-container") as Element).height).toBe("100%");
  });

  it("opens the player's menus above the video in landscape", () => {
    setViewport(landscape);
    loadFixture("watch.html", "/watch?v=video");
    enable("landscape-video-only");
    const sheet = document.querySelector("bottom-sheet-container") as Element;
    const sheetLayer = Number(getComputedStyle(sheet).zIndex);
    expect(sheetLayer).toBeGreaterThan(Number(getComputedStyle(playerContainer()).zIndex));
  });

  it("keeps the normal layout in portrait", () => {
    setViewport(portrait);
    loadFixture("watch.html", "/watch?v=video");
    enable("landscape-video-only");
    expect(getComputedStyle(playerContainer()).position).not.toBe("fixed");
  });

  it("keeps the normal layout in a wide window without a touch screen", () => {
    setTouchPoints(0);
    setViewport(landscape);
    loadFixture("watch.html", "/watch?v=video");
    enable("landscape-video-only");
    expect(getComputedStyle(playerContainer()).position).not.toBe("fixed");
  });

  it("keeps the normal layout while the setting is off", () => {
    setViewport(landscape);
    loadFixture("watch.html", "/watch?v=video");
    enable();
    expect(getComputedStyle(playerContainer()).position).not.toBe("fixed");
  });

  it("keeps other pages as they are", () => {
    setViewport(landscape);
    loadFixture("search.html", "/results?search_query=query");
    enable("landscape-video-only");
    expect(getComputedStyle(document.body).overflow).not.toBe("hidden");
  });
});
