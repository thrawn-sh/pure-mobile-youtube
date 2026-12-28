import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { endMarginSeconds, isMix, MixStop } from "../src/content/mix";
import { loadFixture } from "./content-helpers";

function video(): HTMLVideoElement {
  const element = document.querySelector<HTMLVideoElement>(".html5-video-player video");
  if (element === null) {
    throw new Error("fixture has no video in the player");
  }
  return element;
}

// a video of 200 s that plays at the given time; returns how often it was paused
function playAt(currentTime: number, element = video()): () => number {
  let pauses = 0;
  Object.defineProperty(element, "duration", { configurable: true, value: 200 });
  Object.defineProperty(element, "currentTime", { configurable: true, value: currentTime });
  Object.defineProperty(element, "paused", { configurable: true, value: false });
  element.pause = () => {
    pauses += 1;
  };
  element.dispatchEvent(new Event("timeupdate"));
  return () => pauses;
}

describe("mixes", () => {
  it("are the lists that start with RD, not the albums of YouTube Music", () => {
    expect(isMix("?v=a&list=RDdQw4w9WgXcQ")).toBe(true);
    expect(isMix("?v=a&list=RDMMdQw4w9WgXcQ&index=2")).toBe(true);
    expect(isMix("?v=a&list=RDCLAK5uy_abc")).toBe(false);
    expect(isMix("?v=a&list=PLabc")).toBe(false);
    expect(isMix("?v=a")).toBe(false);
  });
});

describe("mix stop", () => {
  let stop: MixStop;

  beforeEach(() => {
    loadFixture("watch.html", "/watch?v=one&list=RDone");
    stop = new MixStop();
    stop.setEnabled(true);
  });

  // the document stays for the next test, and with it the listener
  afterEach(() => stop.setEnabled(false));

  it("pauses a video of a mix just before its end", () => {
    expect(playAt(200 - endMarginSeconds / 2)()).toBe(1);
  });

  it("lets it play before that", () => {
    expect(playAt(150)()).toBe(0);
  });

  it("pauses each video once, so that play lets the mix go on", () => {
    const pauses = playAt(199.8);
    playAt(199.9);
    expect(pauses()).toBe(1);
    history.replaceState(null, "", "/watch?v=two&list=RDone&index=2");
    expect(playAt(199.8)()).toBe(1);
  });

  it("leaves playlists the user opened alone", () => {
    history.replaceState(null, "", "/watch?v=one&list=PLmine");
    expect(playAt(199.8)()).toBe(0);
  });

  it("leaves ads alone, which play in the same video element", () => {
    document.querySelector(".html5-video-player")?.classList.add("ad-showing");
    expect(playAt(199.8)()).toBe(0);
  });

  it("does nothing while autoplay may stay on", () => {
    stop.setEnabled(false);
    expect(playAt(199.8)()).toBe(0);
  });
});
