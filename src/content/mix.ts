// A mix ("Mix – …", a playlist that YouTube puts together from what it
// recommends) goes on to its next video at the end of each one, whether
// autoplay is on or not. With autoplay turned off, the video is paused
// shortly before its end instead, once per video: a tap on play lets it end
// and the mix go on, as the user's choice. Playlists the user opened stay as
// they are. The player notices the end of a video by more than the "ended" event,
// so stopping that event does not keep it from going on (tried on the live
// site); pausing before the end does.

// list=RD… are mixes; RDCLAK… are albums and curated playlists of YouTube
// Music, which a user opens on purpose.
export function isMix(search: string): boolean {
  const list = new URLSearchParams(search).get("list") ?? "";
  return list.startsWith("RD") && !list.startsWith("RDCLAK");
}

// The player takes a pause in the last second or so for the end and goes on
// all the same: paused 0.74 s before the end, the mix went on; paused 1.74 s
// before, it stayed (live site, 2026-12-28). timeupdate comes every 250 ms
// or so, so the video is paused between 1.75 and 2 s before its end.
export const endMarginSeconds = 2;

function currentVideoId(): string {
  return new URLSearchParams(location.search).get("v") ?? location.pathname;
}

export class MixStop {
  #enabled = false;
  // the video paused before its end, so that it is paused once only
  #pausedVideo: string | undefined;

  constructor() {
    // media events do not bubble; the capture phase sees them all
    document.addEventListener("timeupdate", (event) => this.#check(event.target), { capture: true });
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
  }

  #check(target: EventTarget | null): void {
    if (!this.#enabled || !(target instanceof HTMLVideoElement) || !isMix(location.search)) {
      return;
    }
    const player = target.closest(".html5-video-player");
    // ads play in the same video element before the video
    if (player === null || player.classList.contains("ad-showing")) {
      return;
    }
    const { currentTime, duration } = target;
    if (!Number.isFinite(duration) || duration <= 0 || duration - currentTime > endMarginSeconds || target.paused) {
      return;
    }
    const video = currentVideoId();
    if (this.#pausedVideo === video) {
      return;
    }
    this.#pausedVideo = video;
    target.pause();
  }
}
