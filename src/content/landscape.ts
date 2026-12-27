import { attributeName } from "./hidden-elements";
import { pageAttributeName } from "./page";

// Turned sideways on the watch page, the video takes the whole screen and
// everything else is covered: the player container is fixed over the page,
// the video keeps its aspect ratio inside it and black fills the rest. The
// video is sized by its container, which the player leaves at height 0.
// The player's own controls live inside the container and stay usable.

const landscapeQuery = "(orientation: landscape)";

export function landscapeStyleSheet(): string {
  const scope = `html[${attributeName("landscape-video-only")}][${pageAttributeName}="watch"]`;
  return `@media ${landscapeQuery} {
  ${scope},
  ${scope} body {
    overflow: hidden !important;
  }
  ${scope} #player-container-id {
    position: fixed !important;
    inset: 0 !important;
    width: auto !important;
    height: auto !important;
    margin: 0 !important;
    z-index: 2147483647 !important;
    background: #000 !important;
  }
  ${scope} #player-container-id #player,
  ${scope} #player-container-id .html5-video-player,
  ${scope} #player-container-id .html5-video-container {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    padding: 0 !important;
  }
  ${scope} #player-container-id video.html5-main-video {
    left: 0 !important;
    top: 0 !important;
    width: 100% !important;
    height: 100% !important;
    object-fit: contain !important;
  }
}`;
}

// Real fullscreen also hides the browser's toolbar and the system bars.
// Firefox grants it only right after a tap, and turning the phone is none;
// with full-screen-api.allow-trusted-requests-only = false in about:config
// it is granted all the same. Without it the request fails quietly and the
// page-filling layout above remains.
export class LandscapeFullscreen {
  #enabled = false;
  #requested = false;
  readonly #landscape = matchMedia(landscapeQuery);

  constructor() {
    this.#landscape.addEventListener("change", () => this.check());
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    this.check();
  }

  check(): void {
    const onWatchPage = document.documentElement.getAttribute(pageAttributeName) === "watch";
    if (this.#enabled && onWatchPage && this.#landscape.matches) {
      // not over a fullscreen the user started with the player's button
      if (!document.fullscreenElement && !this.#requested) {
        this.#requested = true;
        document.documentElement.requestFullscreen().catch(() => {
          // denied without a tap; the layout fills the page instead
        });
      }
      return;
    }
    if (this.#requested) {
      this.#requested = false;
      if (document.fullscreenElement === document.documentElement) {
        void document.exitFullscreen().catch(() => {
          // already left, e.g. with the back button
        });
      }
    }
  }
}
