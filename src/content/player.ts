import { qualityChoices, type Quality } from "../shared/settings";
import { networkKind } from "./network";

// Controls the player of m.youtube.com through the methods the page attaches
// to the player element. These methods are internal to YouTube and not
// documented, so every call is guarded: a missing method leaves the video as
// it is instead of breaking the page.

interface AudioTrack {
  readonly id?: unknown;
}

interface AdaptiveFormat {
  readonly audioTrack?: {
    readonly id?: unknown;
    readonly displayName?: unknown;
    readonly audioIsDefault?: unknown;
  };
}

interface PlayerApi {
  getOption?(module: string, option: string): unknown;
  setOption?(module: string, option: string, value: unknown): void;
  unloadModule?(module: string): void;
  getAvailableAudioTracks?(): readonly AudioTrack[];
  getAudioTrack?(): AudioTrack | undefined;
  setAudioTrack?(track: AudioTrack): void;
  getAvailableQualityLevels?(): readonly unknown[];
  getPlaybackQuality?(): unknown;
  setPlaybackQualityRange?(minimum: string, maximum: string): void;
  setPlaybackQuality?(quality: string): void;
  getPlaybackRate?(): unknown;
  setPlaybackRate?(rate: number): void;
  getPlayerResponse?(): { readonly streamingData?: { readonly adaptiveFormats?: readonly AdaptiveFormat[] } } | undefined;
  getVideoData?(): { readonly video_id?: unknown } | undefined;
  getDrcUserPreference?(): unknown;
  setDrcUserPreference?(preference: number): void;
}

export interface PlayerOptions {
  readonly disableCaptions: boolean;
  readonly originalAudio: boolean;
  readonly stableVolume: boolean;
  readonly playbackSpeed: number;
  readonly qualityOnWifi: Quality;
  readonly qualityOnCellular: Quality;
}

// The player picks subtitles, the audio track, the speed and the quality
// while a video starts and may load them a moment later. The settings are
// enforced during the first seconds of each video only, so the user can still
// change them afterwards. These are seconds played, wherever the video starts:
// a link with a time (&t=120) or a video resumed where the user left it
// starts far from 0.
export const enforcementSeconds = 5;

// The video element reports its time a few times a second while playing.
// Larger steps are seeks, or the time of the previous video the player still
// reports for a moment, and do not count as played.
const maximumPlaybackStep = 2;

// The player's settings (quality, speed, audio track, subtitles) and its
// subtitles button. Once the user taps one of them, the user decides for the
// rest of that video, even within its first seconds.
export const playerSettingsSelector = ".player-settings-icon, ytm-closed-captioning-button";

function playerApi(video: HTMLVideoElement): PlayerApi | undefined {
  const player = video.closest(".html5-video-player");
  const api = player?.wrappedJSObject;
  return typeof api === "object" && api !== null ? (api as PlayerApi) : undefined;
}

function currentVideoId(): string {
  return new URLSearchParams(location.search).get("v") ?? location.pathname;
}

// The video the player has loaded. The address changes as soon as the user
// opens another video, while the player still reports the time of the
// previous one for a moment; going by the address, that time would end the
// first seconds of the new video before it starts.
function loadedVideoId(api: PlayerApi | undefined): string {
  try {
    const id = api?.getVideoData?.()?.video_id;
    if (typeof id === "string" && id !== "") {
      return id;
    }
  } catch {
    // the player changed; fall back to the address
  }
  return currentVideoId();
}

function guarded(action: () => void): void {
  try {
    action();
  } catch {
    // The player changed; leave the video as it is.
  }
}

function hasCaptionTrack(track: unknown): boolean {
  if (typeof track !== "object" || track === null) {
    return false;
  }
  const languageCode = (track as { languageCode?: unknown }).languageCode;
  return typeof languageCode === "string" && languageCode !== "";
}

export function switchOffCaptions(api: PlayerApi): void {
  guarded(() => {
    if (!hasCaptionTrack(api.getOption?.("captions", "track"))) {
      return;
    }
    api.setOption?.("captions", "track", cloneInto({}, window));
    api.unloadModule?.("captions");
  });
}

// The original audio track is the one YouTube marks as default in the player
// response; dubbed tracks, automatic or not, are not.
function originalAudioTrackId(api: PlayerApi): string | undefined {
  const formats = api.getPlayerResponse?.()?.streamingData?.adaptiveFormats ?? [];
  for (const format of formats) {
    const track = format.audioTrack;
    if (track?.audioIsDefault === true && typeof track.id === "string") {
      return track.id;
    }
  }
  return undefined;
}

export function switchToOriginalAudio(api: PlayerApi): void {
  guarded(() => {
    const originalId = originalAudioTrackId(api);
    if (originalId === undefined || api.getAudioTrack?.()?.id === originalId) {
      return;
    }
    // A plain loop: passing a callback of the content script to a method of
    // the page's array (find) is not allowed across the scopes.
    for (const track of api.getAvailableAudioTracks?.() ?? []) {
      if (track.id === originalId) {
        api.setAudioTrack?.(track);
        return;
      }
    }
  });
}

// Stable volume is called DRC (dynamic range compression) in the player. Its
// own menu stores 1 for on and 0 for off (localStorage "yt-player-drc-pref")
// and treats anything but the number 1 as off; nothing stored means on. The
// player switches to the compressed audio by itself where the video has it.
export const stableVolumeOn = 1;

export function switchOnStableVolume(api: PlayerApi): void {
  guarded(() => {
    if (api.getDrcUserPreference?.() !== stableVolumeOn) {
      api.setDrcUserPreference?.(stableVolumeOn);
    }
  });
}

// The highest quality the video offers up to the wanted one, or its lowest
// when it offers nothing that low. "auto" leaves the choice to the player.
export function pickQuality(wanted: Quality, available: readonly string[]): string | undefined {
  if (wanted === "auto") {
    return undefined;
  }
  const ranks = qualityChoices.map((choice) => choice.value as string);
  const wantedRank = ranks.indexOf(wanted);
  let best: string | undefined;
  let lowest: string | undefined;
  for (const quality of available) {
    const rank = ranks.indexOf(quality);
    if (rank <= 0) {
      continue; // "auto" or a name this extension does not know
    }
    if (lowest === undefined || rank < ranks.indexOf(lowest)) {
      lowest = quality;
    }
    if (rank <= wantedRank && (best === undefined || rank > ranks.indexOf(best))) {
      best = quality;
    }
  }
  return best ?? lowest;
}

export function setQuality(api: PlayerApi, wanted: Quality): void {
  guarded(() => {
    // a plain loop over the page's array, see switchToOriginalAudio
    const available: string[] = [];
    for (const quality of api.getAvailableQualityLevels?.() ?? []) {
      if (typeof quality === "string") {
        available.push(quality);
      }
    }
    const quality = pickQuality(wanted, available);
    if (quality === undefined || api.getPlaybackQuality?.() === quality) {
      return;
    }
    if (api.setPlaybackQualityRange !== undefined) {
      api.setPlaybackQualityRange(quality, quality);
    } else {
      api.setPlaybackQuality?.(quality);
    }
  });
}

// Through the player, so that its speed menu shows the speed; directly on
// the video element where the player lacks the method.
export function setPlaybackSpeed(api: PlayerApi, video: HTMLVideoElement, speed: number): void {
  guarded(() => {
    if (api.setPlaybackRate === undefined) {
      if (video.playbackRate !== speed) {
        video.playbackRate = speed;
      }
      return;
    }
    if (api.getPlaybackRate?.() !== speed) {
      api.setPlaybackRate(speed);
    }
  });
}

export class PlayerControl {
  #options: PlayerOptions = {
    disableCaptions: false,
    originalAudio: false,
    stableVolume: false,
    playbackSpeed: 1,
    qualityOnWifi: "auto",
    qualityOnCellular: "auto",
  };
  #enforcedVideo: string | undefined;
  #enforcementEnded = false;
  #playedSeconds = 0;
  #lastTime: number | undefined;
  // A video in which the user opened the player settings themselves.
  #userChoiceVideo: string | undefined;

  constructor() {
    // Media events do not bubble, but they pass the document while capturing.
    const onMediaEvent = (event: Event): void => {
      if (event.target instanceof HTMLVideoElement) {
        this.#enforce(event.target, event.type);
      }
    };
    for (const type of ["loadeddata", "playing", "timeupdate"]) {
      document.addEventListener(type, onMediaEvent, { capture: true });
    }
    document.addEventListener(
      "click",
      (event) => {
        // a tap of the user, not a click of a script
        if (event.isTrusted && event.target instanceof Element && event.target.closest(playerSettingsSelector) !== null) {
          const video = document.querySelector<HTMLVideoElement>(".html5-video-player video");
          this.#userChoiceVideo = loadedVideoId(video === null ? undefined : playerApi(video));
        }
      },
      { capture: true },
    );
  }

  setOptions(options: PlayerOptions): void {
    this.#options = options;
  }

  #enforce(video: HTMLVideoElement, eventType: string): void {
    // After the first seconds, the frequent time updates end here without a
    // call into the page; a new video fires loadeddata and playing.
    if (this.#enforcementEnded && eventType === "timeupdate") {
      return;
    }
    const api = playerApi(video);
    const videoId = loadedVideoId(api);
    if (videoId !== this.#enforcedVideo) {
      this.#enforcedVideo = videoId;
      this.#enforcementEnded = false;
      this.#playedSeconds = 0;
      this.#lastTime = undefined;
    }
    if (this.#enforcementEnded || videoId === this.#userChoiceVideo) {
      return;
    }
    // Ads play in the same video element before the video; the first seconds
    // that count are those of the video itself.
    if (video.closest(".html5-video-player")?.classList.contains("ad-showing") === true) {
      this.#lastTime = undefined;
      return;
    }
    this.#countPlayback(video.currentTime);
    if (this.#playedSeconds > enforcementSeconds) {
      this.#enforcementEnded = true;
      return;
    }
    if (api === undefined) {
      return;
    }
    if (this.#options.disableCaptions) {
      switchOffCaptions(api);
    }
    if (this.#options.originalAudio) {
      switchToOriginalAudio(api);
    }
    if (this.#options.stableVolume) {
      switchOnStableVolume(api);
    }
    setPlaybackSpeed(api, video, this.#options.playbackSpeed);
    setQuality(api, networkKind() === "wifi" ? this.#options.qualityOnWifi : this.#options.qualityOnCellular);
  }

  #countPlayback(time: number): void {
    if (this.#lastTime !== undefined) {
      const step = time - this.#lastTime;
      if (step > 0 && step <= maximumPlaybackStep) {
        this.#playedSeconds += step;
      }
    }
    this.#lastTime = time;
  }
}
