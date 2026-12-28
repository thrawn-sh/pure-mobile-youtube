import { attributeName } from "./hidden-elements";
import { pageAttributeName } from "./page";

// While the video plays, the related videos below it (where they show, with
// "Hide recommendations" off) turn grey and pale, so that they do not draw
// the eye away from the video; paused or at its end they look as usual. They
// stay where they are and can be tapped.

// On <html> while the video of the player plays.
export const playingAttributeName = "data-pure-mobile-youtube-playing";

const relatedVideos = 'ytm-item-section-renderer[section-identifier="related-items"]';

export function dimStyleSheet(): string {
  const scope = `html[${attributeName("dim-recommendations")}][${pageAttributeName}="watch"]`;
  return `${scope} ${relatedVideos} {
  transition: opacity 0.3s, filter 0.3s;
}
${scope}[${playingAttributeName}] ${relatedVideos} {
  opacity: 0.4 !important;
  filter: grayscale(1) !important;
}`;
}

function isPlayerVideo(target: EventTarget | null): target is HTMLVideoElement {
  return target instanceof HTMLVideoElement && target.closest(".html5-video-player") !== null;
}

// Media events do not bubble; listeners on the document see them in the
// capture phase, for the video element the player creates later and for
// the next one after a navigation.
export function trackPlayback(): void {
  const update = (event: Event): void => {
    if (isPlayerVideo(event.target)) {
      document.documentElement.toggleAttribute(playingAttributeName, !event.target.paused && !event.target.ended);
    }
  };
  for (const type of ["playing", "pause", "ended", "emptied"]) {
    document.addEventListener(type, update, { capture: true });
  }
}
