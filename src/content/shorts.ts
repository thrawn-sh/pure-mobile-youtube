// Opens a Short in the normal player: /shorts/<id> becomes /watch?v=<id>,
// where the video plays on its own instead of in the feed of Shorts that
// moves on with every swipe.

const shortPath = /^\/shorts\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/;

// Where the redirect was last made, so that a page that sends the watch
// address back to the Short (for whatever reason) cannot cause a loop.
const guardKey = "pure-mobile-youtube-short-redirect";
export const guardMilliseconds = 10_000;

export function watchUrlOfShort(pathname: string): string | undefined {
  const id = shortPath.exec(pathname)?.[1];
  return id === undefined ? undefined : `/watch?v=${id}`;
}

function redirectedRecently(url: string, now: number): boolean {
  try {
    const last = JSON.parse(sessionStorage.getItem(guardKey) ?? "null") as { url?: unknown; time?: unknown } | null;
    return last?.url === url && typeof last.time === "number" && now - last.time < guardMilliseconds;
  } catch {
    return false;
  }
}

function rememberRedirect(url: string, now: number): void {
  try {
    sessionStorage.setItem(guardKey, JSON.stringify({ url, time: now }));
  } catch {
    // without storage there is no guard, but the redirect still works
  }
}

export class ShortsRedirect {
  #enabled = false;
  readonly #navigate: (url: string) => void;

  constructor(navigate: (url: string) => void = (url) => location.replace(url)) {
    this.#navigate = navigate;
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    if (enabled) {
      this.check(location.pathname);
    }
  }

  check(pathname: string): void {
    if (!this.#enabled) {
      return;
    }
    const url = watchUrlOfShort(pathname);
    const now = Date.now();
    if (url === undefined || redirectedRecently(url, now)) {
      return;
    }
    rememberRedirect(url, now);
    this.#navigate(url);
  }
}
