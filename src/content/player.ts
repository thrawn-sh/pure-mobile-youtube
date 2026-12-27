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
  getPlaybackRate?(): unknown;
  setPlaybackRate?(rate: number): void;
  getPlayerResponse?(): { readonly streamingData?: { readonly adaptiveFormats?: readonly AdaptiveFormat[] } } | undefined;
}

export interface PlayerOptions {
  readonly disableCaptions: boolean;
  readonly originalAudio: boolean;
  readonly playbackSpeed: number;
}

// The player picks subtitles, the audio track and the speed while a video
// starts and may load them a moment later. The settings are enforced during
// the first seconds of each video only, so the user can still change them
// afterwards.
export const enforcementSeconds = 5;

function playerApi(video: HTMLVideoElement): PlayerApi | undefined {
  const player = video.closest(".html5-video-player");
  const api = player?.wrappedJSObject;
  return typeof api === "object" && api !== null ? (api as PlayerApi) : undefined;
}

function currentVideoId(): string {
  return new URLSearchParams(location.search).get("v") ?? location.pathname;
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
  #options: PlayerOptions = { disableCaptions: false, originalAudio: false, playbackSpeed: 1 };
  #enforcedVideo: string | undefined;
  #enforcementEnded = false;

  constructor() {
    // Media events do not bubble, but they pass the document while capturing.
    const onMediaEvent = (event: Event): void => {
      if (event.target instanceof HTMLVideoElement) {
        this.#enforce(event.target);
      }
    };
    for (const type of ["loadeddata", "playing", "timeupdate"]) {
      document.addEventListener(type, onMediaEvent, { capture: true });
    }
  }

  setOptions(options: PlayerOptions): void {
    this.#options = options;
  }

  #enforce(video: HTMLVideoElement): void {
    const videoId = currentVideoId();
    if (videoId !== this.#enforcedVideo) {
      this.#enforcedVideo = videoId;
      this.#enforcementEnded = false;
    }
    if (this.#enforcementEnded) {
      return;
    }
    // Ads play in the same video element before the video; the first seconds
    // that count are those of the video itself.
    if (video.closest(".html5-video-player")?.classList.contains("ad-showing") === true) {
      return;
    }
    if (video.currentTime > enforcementSeconds) {
      this.#enforcementEnded = true;
      return;
    }
    const api = playerApi(video);
    if (api === undefined) {
      return;
    }
    if (this.#options.disableCaptions) {
      switchOffCaptions(api);
    }
    if (this.#options.originalAudio) {
      switchToOriginalAudio(api);
    }
    setPlaybackSpeed(api, video, this.#options.playbackSpeed);
  }
}
