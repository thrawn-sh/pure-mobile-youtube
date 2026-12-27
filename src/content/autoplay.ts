// The autoplay switch in the player of m.youtube.com. YouTube remembers its
// state itself, so switching it off once is enough until the user switches
// it on again.
export const autoplayToggleSelector = 'button.ytm-autonav-toggle-button-container[aria-pressed="true"]';

export class AutoplayBlocker {
  #enabled = false;
  // The switch is clicked at most once per video, so a user who switches
  // autoplay back on for a video is not overruled, and a switch that does
  // not react cannot cause a click loop.
  #handledVideo: string | undefined;
  readonly #observer = new MutationObserver(() => this.#switchOff());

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
    const video = new URLSearchParams(location.search).get("v") ?? location.pathname;
    if (video === this.#handledVideo) {
      return;
    }
    const toggle = document.querySelector<HTMLButtonElement>(autoplayToggleSelector);
    if (toggle !== null) {
      this.#handledVideo = video;
      toggle.click();
    }
  }
}
