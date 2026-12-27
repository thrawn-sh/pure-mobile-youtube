// The autoplay switch in the player of m.youtube.com.
export const autoplayToggleSelector = 'player-autonav-toggle button[aria-pressed="true"]';

// The player renders the switch again when the video starts after an ad and
// restores its own state into it, so switching it off once is not enough.
// The cap keeps a player that keeps switching back from causing a click loop.
export const maximumClicksPerVideo = 5;

function currentVideoId(): string {
  return new URLSearchParams(location.search).get("v") ?? location.pathname;
}

export class AutoplayBlocker {
  #enabled = false;
  #clicking = false;
  #countedVideo: string | undefined;
  #clicks = 0;
  // A video for which the user switched autoplay on or off themselves.
  #userChoiceVideo: string | undefined;
  readonly #observer = new MutationObserver(() => this.#switchOff());

  constructor() {
    document.addEventListener(
      "click",
      (event) => {
        if (!this.#clicking && event.target instanceof Element && event.target.closest("player-autonav-toggle") !== null) {
          this.#userChoiceVideo = currentVideoId();
        }
      },
      { capture: true },
    );
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.#enabled) {
      return;
    }
    this.#enabled = enabled;
    if (enabled) {
      this.#observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-pressed"],
      });
      this.#switchOff();
    } else {
      this.#observer.disconnect();
    }
  }

  #switchOff(): void {
    const video = currentVideoId();
    if (video !== this.#countedVideo) {
      this.#countedVideo = video;
      this.#clicks = 0;
    }
    if (video === this.#userChoiceVideo || this.#clicks >= maximumClicksPerVideo) {
      return;
    }
    const toggle = document.querySelector<HTMLButtonElement>(autoplayToggleSelector);
    if (toggle === null) {
      return;
    }
    this.#clicks += 1;
    this.#clicking = true;
    try {
      toggle.click();
    } finally {
      this.#clicking = false;
    }
  }
}
