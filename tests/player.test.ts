import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { enforcementSeconds, pickQuality, PlayerControl } from "../src/content/player";
import type { Quality } from "../src/shared/settings";
import { loadFixture, userClick } from "./content-helpers";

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
  quality = "hd1080";
  // 0 as stored by the player's menu after the user switched stable volume off
  drcPreference: unknown = 0;
  drcPreferenceChanges = 0;
  qualityLevels: readonly string[] = ["hd1080", "hd720", "large", "medium", "small", "tiny", "auto"];
  // the video the player has loaded, undefined where the player lacks the method
  loadedVideo: string | undefined = undefined;
  videoDataCalls = 0;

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
  getAvailableQualityLevels(): readonly string[] {
    return this.qualityLevels;
  }
  getPlaybackQuality(): string {
    return this.quality;
  }
  setPlaybackQualityRange(minimum: string, maximum: string): void {
    if (minimum === maximum) {
      this.quality = maximum;
    }
  }
  getPlaybackRate(): number {
    return this.playbackRate;
  }
  setPlaybackRate(rate: number): void {
    this.playbackRate = rate;
    this.playbackRateChanges += 1;
  }
  getVideoData(): object | undefined {
    this.videoDataCalls += 1;
    return this.loadedVideo === undefined ? undefined : { video_id: this.loadedVideo };
  }
  getDrcUserPreference(): unknown {
    return this.drcPreference;
  }
  setDrcUserPreference(preference: unknown): void {
    this.drcPreference = preference;
    this.drcPreferenceChanges += 1;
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

// navigator.connection as in Firefox for Android; undefined removes it, as
// in Firefox for desktop.
function setNetwork(type: string | undefined): void {
  if (type === undefined) {
    Reflect.deleteProperty(navigator, "connection");
  } else {
    Object.defineProperty(navigator, "connection", { value: { type }, configurable: true });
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

// Plays from the given time on, with the time updates of a playing video.
function playFor(seconds: number, from = 0): void {
  play(from);
  for (let played = 0.25; played <= seconds; played += 0.25) {
    Object.defineProperty(video(), "currentTime", { value: from + played, configurable: true });
    video().dispatchEvent(new Event("timeupdate"));
  }
}

describe("player", () => {
  // Every PlayerControl listens on the document; the tests use one at a time.
  let control: PlayerControl | undefined;
  const createControl = (
    disableCaptions: boolean,
    originalAudio: boolean,
    playbackSpeed = 1,
    more: { qualityOnWifi?: Quality; qualityOnCellular?: Quality; stableVolume?: boolean } = {},
  ): void => {
    control = new PlayerControl();
    control.setOptions({
      disableCaptions,
      originalAudio,
      playbackSpeed,
      stableVolume: more.stableVolume ?? false,
      qualityOnWifi: more.qualityOnWifi ?? "auto",
      qualityOnCellular: more.qualityOnCellular ?? "auto",
    });
  };

  beforeEach(() => loadFixture("watch.html", "/watch?v=abc"));
  afterEach(() => {
    control?.setOptions({ disableCaptions: false, originalAudio: false, stableVolume: false, playbackSpeed: 1, qualityOnWifi: "auto", qualityOnCellular: "auto" });
    setNetwork(undefined);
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
    playFor(enforcementSeconds + 1);
    api.captionTrack = { languageCode: "de", kind: "asr" };
    api.captionsModuleLoaded = true; // the user switches subtitles on
    api.audioTrack = { id: "de.10" }; // and the dubbed audio
    play(0);
    expect(api.captionsModuleLoaded).toBe(true);
    expect(api.audioTrack.id).toBe("de.10");
  });

  it("enforces the settings again for the next video", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(true, false);
    playFor(enforcementSeconds + 1);
    api.captionTrack = { languageCode: "de", kind: "asr" };
    api.captionsModuleLoaded = true;
    history.pushState(null, "", "/watch?v=next");
    play(0);
    expect(api.captionsModuleLoaded).toBe(false);
  });

  it("enforces the settings in a video that starts later, as with a link with a time", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(true, false, 2);
    play(120);
    expect(api.captionsModuleLoaded).toBe(false);
    expect(api.playbackRate).toBe(2);
  });

  it("ends the first seconds after five seconds played from where the video starts", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 2);
    playFor(enforcementSeconds - 1, 120);
    api.playbackRate = 1;
    playFor(0.25, 120 + enforcementSeconds - 1);
    expect(api.playbackRate).toBe(2); // still within the first seconds
    playFor(1, 120 + enforcementSeconds - 0.75);
    api.playbackRate = 1; // picked by the user
    playFor(0.25, 120 + enforcementSeconds + 0.25);
    expect(api.playbackRate).toBe(1);
  });

  it("does not call into the player on time updates after the first seconds", () => {
    const api = new PlayerApiFake();
    api.loadedVideo = "abc";
    attachPlayer(api);
    createControl(true, false);
    playFor(enforcementSeconds + 1);
    const calls = api.videoDataCalls;
    video().dispatchEvent(new Event("timeupdate"));
    expect(api.videoDataCalls).toBe(calls);
  });

  it("does not count a seek as played", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 2);
    play(0);
    play(60); // the user jumps ahead within the first seconds
    api.playbackRate = 1;
    play(60.25);
    expect(api.playbackRate).toBe(2);
  });

  it("follows the video the player has loaded, not the address", () => {
    const api = new PlayerApiFake();
    api.loadedVideo = "abc";
    attachPlayer(api);
    createControl(true, false);
    play(enforcementSeconds + 60);
    // the user opens the next video: the address changes first, the player
    // still reports the time of the previous video
    history.pushState(null, "", "/watch?v=next");
    play(enforcementSeconds + 61);
    // then the player loads the next video, with subtitles on
    api.loadedVideo = "next";
    api.captionTrack = { languageCode: "de", kind: "asr" };
    api.captionsModuleLoaded = true;
    play(0);
    expect(api.captionsModuleLoaded).toBe(false);
  });

  it("leaves the player alone once the user opens its settings", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 2);
    play();
    expect(api.playbackRate).toBe(2);
    userClick(document.querySelector(".player-settings-icon"));
    api.playbackRate = 1; // picked in the settings
    play(1);
    expect(api.playbackRate).toBe(1);
  });

  it("keeps enforcing after a script, not the user, opens the settings", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 2);
    play();
    document.querySelector<HTMLElement>(".player-settings-icon")?.click(); // a script of the page
    api.playbackRate = 1;
    play(0.25);
    expect(api.playbackRate).toBe(2);
  });

  it("leaves subtitles alone once the user taps the subtitles button", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(true, false);
    userClick(document.querySelector("ytm-closed-captioning-button"));
    play();
    expect(api.captionsModuleLoaded).toBe(true);
  });

  it("enforces the settings again for the next video after the user opened the settings", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(true, false);
    userClick(document.querySelector(".player-settings-icon"));
    history.pushState(null, "", "/watch?v=next");
    play();
    expect(api.captionsModuleLoaded).toBe(false);
  });

  it("does nothing while the settings are off", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false);
    play();
    expect(api.captionsModuleLoaded).toBe(true);
    expect(api.audioTrack.id).toBe("de.10");
    expect(api.drcPreference).toBe(0);
  });

  it("switches stable volume on when a video starts", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 1, { stableVolume: true });
    play();
    // the number 1, as the player's menu sets it; true would count as off
    expect(api.drcPreference).toBe(1);
  });

  it("leaves stable volume alone when it is already on", () => {
    const api = new PlayerApiFake();
    api.drcPreference = 1;
    attachPlayer(api);
    createControl(false, false, 1, { stableVolume: true });
    play();
    play(1);
    expect(api.drcPreferenceChanges).toBe(0);
  });

  it("leaves stable volume the user switches off after the first seconds alone", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    createControl(false, false, 1, { stableVolume: true });
    playFor(enforcementSeconds + 1);
    api.drcPreference = 0;
    play(enforcementSeconds + 2);
    expect(api.drcPreference).toBe(0);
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
    playFor(enforcementSeconds + 1);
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

  it("uses the Wi-Fi quality on Wi-Fi", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    setNetwork("wifi");
    createControl(false, false, 1, { qualityOnWifi: "hd720", qualityOnCellular: "tiny" });
    play();
    expect(api.quality).toBe("hd720");
  });

  it("uses the mobile data quality on mobile data", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    setNetwork("cellular");
    createControl(false, false, 1, { qualityOnWifi: "hd720", qualityOnCellular: "tiny" });
    play();
    expect(api.quality).toBe("tiny");
  });

  it("uses the mobile data quality when the network is unknown", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    setNetwork(undefined);
    createControl(false, false, 1, { qualityOnWifi: "hd720", qualityOnCellular: "tiny" });
    play();
    expect(api.quality).toBe("tiny");
  });

  it("leaves the quality to the player on auto", () => {
    const api = new PlayerApiFake();
    attachPlayer(api);
    setNetwork("wifi");
    createControl(false, false, 1, { qualityOnWifi: "auto" });
    play();
    expect(api.quality).toBe("hd1080");
  });

  it("survives a player without these methods", () => {
    attachPlayer({});
    createControl(true, true, 1, { stableVolume: true });
    expect(() => play()).not.toThrow();
  });

  it("survives a player whose methods throw", () => {
    const api = new PlayerApiFake();
    api.getOption = () => {
      throw new Error("changed");
    };
    attachPlayer(api);
    createControl(true, true, 1, { stableVolume: true });
    expect(() => play()).not.toThrow();
    expect(api.audioTrack.id).toBe("en.4");
  });
});

describe("pickQuality", () => {
  const levels = ["hd1080", "hd720", "medium", "tiny", "auto"];

  it("takes the wanted quality when the video offers it", () => {
    expect(pickQuality("hd720", levels)).toBe("hd720");
  });

  it("takes the next lower quality when the wanted one is missing", () => {
    expect(pickQuality("large", levels)).toBe("medium");
  });

  it("takes the lowest quality when the video offers nothing that low", () => {
    expect(pickQuality("tiny", ["hd720", "large"])).toBe("large");
  });

  it("ignores names it does not know", () => {
    expect(pickQuality("hd1080", ["hd2160", "highres", "hd720"])).toBe("hd720");
  });

  it("picks nothing on auto or without qualities", () => {
    expect(pickQuality("auto", levels)).toBeUndefined();
    expect(pickQuality("hd720", [])).toBeUndefined();
  });
});
