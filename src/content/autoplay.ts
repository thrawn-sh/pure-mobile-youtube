// The autoplay switch in the player of m.youtube.com, and the one of its
// older markup that m.youtube.com still serves to some browsers (used by
// Remove YouTube Suggestions and Unhook, not seen on the live site).
const autoplayToggleHosts = "player-autonav-toggle, .ytm-autonav-toggle-button-container";
export const autoplayToggleSelector = 'player-autonav-toggle button[aria-pressed="true"], .ytm-autonav-toggle-button-container[aria-pressed="true"]';

// At the end of a video with autoplay on, the player counts down to the next
// video ("Nächstes Video in 10") and starts it. The cross in the countdown
// ("Autoplay für dieses Video abbrechen") cancels it; a safety net for when
// the switch could not be switched off in time.
export const countdownCancelSelector = 'player-endscreen [data-has-timer-countdown="true"] ytm-button-renderer.icon-remove button';

// Both in one query: it runs on every change of the page, and mostly finds
// nothing.
const switchOffSelector = `${autoplayToggleSelector}, ${countdownCancelSelector}`;

// The player renders the switch again when the video starts after an ad and
// restores its own state into it, so switching it off once is not enough: a
// video with one ad took four clicks on the live site, and every ad break
// within a longer video takes more. A cap per video ran out on such videos
// and left autoplay on. The cap per time window keeps a player that keeps
// switching back from causing a click loop, and switches off again once the
// window has passed.
export const maximumClicksPerWindow = 5;
export const clickWindowMilliseconds = 10_000;

function currentVideoId(): string {
  return new URLSearchParams(location.search).get("v") ?? location.pathname;
}

export class AutoplayBlocker {
  #enabled = false;
  #clicking = false;
  // times of the recent clicks of the extension, oldest first
  #clickTimes: number[] = [];
  #retryTimer: ReturnType<typeof setTimeout> | undefined;
  // A video for which the user switched autoplay on or off themselves.
  #userChoiceVideo: string | undefined;
  readonly #observer = new MutationObserver(() => this.#switchOff());

  constructor() {
    document.addEventListener(
      "click",
      (event) => {
        if (!this.#clicking && event.target instanceof Element && event.target.closest(autoplayToggleHosts) !== null) {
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
        attributeFilter: ["aria-pressed", "data-has-timer-countdown"],
      });
      this.#switchOff();
    } else {
      this.#observer.disconnect();
      clearTimeout(this.#retryTimer);
      this.#retryTimer = undefined;
    }
  }

  #switchOff(): void {
    if (!this.#enabled || currentVideoId() === this.#userChoiceVideo) {
      return;
    }
    let target = document.querySelector<HTMLButtonElement>(switchOffSelector);
    if (target === null) {
      return;
    }
    // The switch goes first: cancelling the countdown leaves autoplay on for
    // the next video.
    if (!target.matches(autoplayToggleSelector)) {
      target = document.querySelector<HTMLButtonElement>(autoplayToggleSelector) ?? target;
    }
    const now = Date.now();
    this.#clickTimes = this.#clickTimes.filter((time) => now - time < clickWindowMilliseconds);
    const oldest = this.#clickTimes[0];
    if (this.#clickTimes.length >= maximumClicksPerWindow && oldest !== undefined) {
      // No mutation may follow, so look again once the oldest click is out
      // of the window.
      if (this.#retryTimer === undefined) {
        this.#retryTimer = setTimeout(() => {
          this.#retryTimer = undefined;
          this.#switchOff();
        }, oldest + clickWindowMilliseconds - now);
      }
      return;
    }
    this.#clickTimes.push(now);
    this.#clicking = true;
    try {
      target.click();
    } finally {
      this.#clicking = false;
    }
  }
}
