import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandscapeFullscreen } from "../src/content/landscape";
import { enable, loadFixture } from "./content-helpers";

const portrait = { width: 412, height: 915 };
const landscape = { width: 915, height: 412 };

function setViewport(size: { width: number; height: number }): void {
  (window as unknown as { happyDOM: { setViewport(size: object): void } }).happyDOM.setViewport(size);
}

function playerContainer(): HTMLElement {
  const element = document.querySelector<HTMLElement>("#player-container-id");
  if (element === null) {
    throw new Error("fixture has no player container");
  }
  return element;
}

describe("video only when sideways", () => {
  afterEach(() => setViewport(portrait));

  it("lays the player over the whole page in landscape", () => {
    setViewport(landscape);
    loadFixture("watch.html", "/watch?v=video");
    enable("landscape-video-only");
    const style = getComputedStyle(playerContainer());
    expect(style.position).toBe("fixed");
    expect(style.zIndex).toBe("2147483647");
    expect(getComputedStyle(document.body).overflow).toBe("hidden");
    // the player leaves the video's container at height 0
    expect(getComputedStyle(document.querySelector(".html5-video-container") as Element).height).toBe("100%");
  });

  it("keeps the normal layout in portrait", () => {
    setViewport(portrait);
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

describe("LandscapeFullscreen", () => {
  let request: ReturnType<typeof vi.fn>;
  // every instance listens to the orientation; the tests use one at a time
  const instances: LandscapeFullscreen[] = [];
  const create = (): LandscapeFullscreen => {
    const instance = new LandscapeFullscreen();
    instances.push(instance);
    return instance;
  };

  beforeEach(() => {
    setViewport(portrait);
    loadFixture("watch.html", "/watch?v=video");
    request = vi.fn(() => Promise.reject(new TypeError("Fullscreen request denied")));
    document.documentElement.requestFullscreen = request as unknown as typeof document.documentElement.requestFullscreen;
  });
  afterEach(() => {
    for (const instance of instances.splice(0)) {
      instance.setEnabled(false);
    }
    setViewport(portrait);
  });

  it("asks for fullscreen when the phone turns sideways on the watch page", () => {
    const fullscreen = create();
    fullscreen.setEnabled(true);
    expect(request).not.toHaveBeenCalled();
    setViewport(landscape);
    fullscreen.check();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("asks only once while the phone stays sideways", () => {
    setViewport(landscape);
    const fullscreen = create();
    fullscreen.setEnabled(true);
    fullscreen.check();
    fullscreen.check();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("asks again after the phone was turned back upright", () => {
    setViewport(landscape);
    const fullscreen = create();
    fullscreen.setEnabled(true);
    setViewport(portrait);
    fullscreen.check();
    setViewport(landscape);
    fullscreen.check();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not ask on other pages or while disabled", () => {
    setViewport(landscape);
    loadFixture("search.html", "/results?search_query=query");
    const fullscreen = create();
    fullscreen.setEnabled(true);
    loadFixture("watch.html", "/watch?v=video");
    const disabled = create();
    disabled.setEnabled(false);
    expect(request).not.toHaveBeenCalled();
  });
});
