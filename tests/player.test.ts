import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { enforcementSeconds, PlayerControl } from "../src/content/player";
import { loadFixture } from "./content-helpers";

interface Track {
  readonly id: string;
}

// Stands in for the methods YouTube attaches to the player element.
class PlayerApiFake {
  captionTrack: object = { languageCode: "de", kind: "asr" };
  captionsModuleLoaded = true;
  audioTrack: Track;
  readonly audioTracks: readonly Track[] = [{ id: "en.4" }, { id: "de.10" }];
  playbackRate = 1;
  playbackRateChanges = 0;

  constructor(audioTrackId = "de.10") {
    this.audioTrack = this.audioTracks.find((track) => track.id === audioTrackId) ?? { id: audioTrackId };
  }

  getOption(module: string, option: string): unknown {
    return module === "captions" && option === "track" ? this.captionTrack : undefined;
  }
  setOption(module: string, option: string, value: object): void {
    if (module === "captions" && option === "track") {
      this.captionTrack = value;
    }
  }
  unloadModule(module: string): void {
    if (module === "captions") {
      this.captionsModuleLoaded = false;
    }
  }
  getAvailableAudioTracks(): readonly Track[] {
    return this.audioTracks;
  }
  getAudioTrack(): Track {
    return this.audioTrack;
  }
  setAudioTrack(track: Track): void {
    this.audioTrack = track;
  }
  getPlaybackRate(): number {
    return this.playbackRate;
  }
  setPlaybackRate(rate: number): void {
    this.playbackRate = rate;
    this.playbackRateChanges += 1;
  }
  getPlayerResponse(): object {
    return {
      streamingData: {
        adaptiveFormats: [
          { mimeType: "video/mp4" },
          { audioTrack: { id: "de.10", displayName: "German (dubbed)", audioIsDefault: false } },
          { audioTrack: { id: "en.4", displayName: "English original", audioIsDefault: true } },
        ],
      },
    };
  }
}

function video(): HTMLVideoElement {
  const element = document.querySelector("video");
  if (element === null) {
    throw new Error("fixture has no video");
  }
  return element;
}

function attachPlayer(api: object): void {
  const player = document.querySelector(".html5-video-player");
  if (player === null) {
    throw new Error("fixture has no player");
  }
  Object.defineProperty(player, "wrappedJSObject", { value: api, configurable: true });
}

function play(at = 0): void {
  Object.defineProperty(video(), "currentTime", { value: at, configurable: true });
  video().dispatchEvent(new Event("playing"));
}

describe("player", () => {
  // Every PlayerControl listens on the document; the tests use one at a time.
  let control: PlayerControl | undefined;
  const createControl = (disableCaptions: boolean, originalAudio: boolean, playbackSpeed = 1): void => {
    control = new PlayerControl();
    control.setOptions({ disableCaptions, originalAudio, playbackSpeed });
  };

  beforeEach(() => loadFixture("watch.html", "/watch?v=abc"));
  afterEach(() => {
    control?.setOptions({ disableCaptions: false, originalAudio: false, playbackSpeed: 1 });
    control = undefined;
  });

  it("switches subtitles off when a video starts", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(true, false);
    play();
    expect(api.captionTrack).toEqual({});
    expect(api.captionsModuleLoaded).toBe(false);
    expect(api.audioTrack.id).toBe("de.10");
  });

  it("switches from the dubbed to the original audio track", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, true);
    play();
    expect(api.audioTrack.id).toBe("en.4");
    expect(api.captionsModuleLoaded).toBe(true);
  });

  it("leaves a video that already plays the original audio alone", () => {
    const api = new PlayerApiFake("en.4");
    let switched = false;
    api.setAudioTrack = () => {
      switched = true;
    };
    attachPlayer(api);
    createControl(false, true);
    play();
    expect(switched).toBe(false);
  });

  it("waits for the ads before the video to end", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(true, false);
    const player = document.querySelector(".html5-video-player");
    player?.classList.add("ad-showing");
    play(enforcementSeconds + 10);
    expect(api.captionsModuleLoaded).toBe(true);
    player?.classList.remove("ad-showing");
    play(0);
    expect(api.captionsModuleLoaded).toBe(false);
  });

  it("leaves subtitles and audio alone after the first seconds", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(true, true);
    play(enforcementSeconds + 1);
    play(0);
    expect(api.captionsModuleLoaded).toBe(true);
    expect(api.audioTrack.id).toBe("de.10");
  });

  it("enforces the settings again for the next video", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(true, false);
    play(enforcementSeconds + 1);
    history.pushState(null, "", "/watch?v=next");
    play(0);
    expect(api.captionsModuleLoaded).toBe(false);
  });

  it("does nothing while the settings are off", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false);
    play();
    expect(api.captionsModuleLoaded).toBe(true);
    expect(api.audioTrack.id).toBe("de.10");
  });

  it("sets the playback speed when a video starts", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 1.5);
    play();
    expect(api.playbackRate).toBe(1.5);
  });

  it("does not touch a speed that already matches", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 1);
    play();
    play(1);
    expect(api.playbackRateChanges).toBe(0);
  });

  it("leaves a speed the user picks after the first seconds alone", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 2);
    play();
    expect(api.playbackRate).toBe(2);
    play(enforcementSeconds + 1);
    api.playbackRate = 1;
    play(enforcementSeconds + 2);
    expect(api.playbackRate).toBe(1);
  });

  it("keeps ads at their speed", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 2);
    document.querySelector(".html5-video-player")?.classList.add("ad-showing");
    play();
    expect(api.playbackRate).toBe(1);
  });

  it("sets the speed on the video element where the player lacks the method", () => {
    attachPlayer({});
    createControl(false, false, 1.5);
    play();
    expect(video().playbackRate).toBe(1.5);
  });

  it("survives a player without these methods", () => {
    attachPlayer({});
    createControl(true, true);
    expect(() => play()).not.toThrow();
  });

  it("survives a player whose methods throw", () => {
    const api = new PlayerApiFake();
    api.getOption = () => {
      throw new Error("changed");
    };
    attachPlayer(api);
    createControl(true, true);
    expect(() => play()).not.toThrow();
    expect(api.audioTrack.id).toBe("en.4");
  });
});
