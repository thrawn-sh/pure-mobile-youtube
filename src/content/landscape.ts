import { attributeName } from "./hidden-elements";
import { pageAttributeName } from "./page";

// Turned sideways on the watch page, the video takes the whole screen and
// everything else is covered: the player container is fixed over the page,
// the video keeps its aspect ratio inside it and black fills the rest. The
// video is sized by its container, which the player leaves at height 0.
// The player's own controls live inside the container and stay usable.
// Real fullscreen, without the browser's toolbar, is left to the player's
// fullscreen button: Firefox grants it to a page only right after a tap.

// Only on a touch screen: a desktop window or a laptop with a mouse is
// often wider than tall and keeps the normal page.
const landscapeQuery = "(orientation: landscape) and (pointer: coarse)";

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
    z-index: 2147483646 !important;
    background: #000 !important;
  }
  /* the player's menus (quality, speed, subtitles) open in a bottom sheet
     outside the player container, which has to stay above it */
  ${scope} bottom-sheet-container {
    z-index: 2147483647 !important;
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
