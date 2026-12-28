import { PageRedirect } from "./redirect";

// Opens a Short in the normal player: /shorts/<id> becomes /watch?v=<id>,
// where the video plays on its own instead of in the feed of Shorts that
// moves on with every swipe.

const shortPath = /^\/shorts\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/;

export const guardKey = "pure-mobile-youtube-short-redirect";

export function watchUrlOfShort(pathname: string): string | undefined {
  const id = shortPath.exec(pathname)?.[1];
  return id === undefined ? undefined : `/watch?v=${id}`;
}

export class ShortsRedirect extends PageRedirect {
  constructor(navigate?: (url: string) => void) {
    super(watchUrlOfShort, guardKey, navigate);
  }
}
