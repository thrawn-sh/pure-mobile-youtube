// Opens a Short in the normal player: /shorts/<id> becomes /watch?v=<id>,
// where the video plays on its own instead of in the feed of Shorts that
// moves on with every swipe.

const shortPath = /^\/shorts\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/;

// The redirects made recently, so that a page that sends the watch address
// back to the Short (for whatever reason) cannot cause a loop: at most a few
// attempts per Short within the guard time.
export const guardKey = "pure-mobile-youtube-short-redirect";
export const guardMilliseconds = 10_000;
export const maximumAttempts = 3;

// A redirect made while the page still loads did not always take place on
// the live site: the page stayed on the Short. If it is still there after
// this time, the redirect is tried again. A redirect that takes place loads
// a new page, which ends the timer.
export const retryMilliseconds = 3_000;

export function watchUrlOfShort(pathname: string): string | undefined {
  const id = shortPath.exec(pathname)?.[1];
  return id === undefined ? undefined : `/watch?v=${id}`;
}

interface Attempts {
  readonly url: string;
  readonly times: readonly number[];
}

function storedAttempts(): Partial<Attempts> | null | undefined {
  try {
    return JSON.parse(sessionStorage.getItem(guardKey) ?? "null") as Partial<Attempts> | null;
  } catch {
    return undefined; // blocked or not readable
  }
}

function storeAttempts(attempts: Attempts): void {
  try {
    sessionStorage.setItem(guardKey, JSON.stringify(attempts));
  } catch {
    // the attempts in memory still guard this page
  }
}

export class ShortsRedirect {
  #enabled = false;
  readonly #navigate: (url: string) => void;
  // The attempts are kept in the session storage, which outlives the page a
  // redirect replaces, and in memory for a browser that blocks the storage:
  // there the guard still covers the retries within the page.
  #attemptsInMemory: Attempts | undefined;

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
    if (url === undefined) {
      return;
    }
    const now = Date.now();
    const times = this.#recentAttempts(url, now);
    if (times.length >= maximumAttempts) {
      return;
    }
    this.#attemptsInMemory = { url, times: [...times, now] };
    storeAttempts(this.#attemptsInMemory);
    this.#navigate(url);
    setTimeout(() => {
      if (location.pathname === pathname) {
        this.check(pathname);
      }
    }, retryMilliseconds);
  }

  #recentAttempts(url: string, now: number): number[] {
    const stored = storedAttempts() ?? this.#attemptsInMemory;
    if (stored?.url !== url || !Array.isArray(stored.times)) {
      return [];
    }
    // a time ahead of now (a changed clock, a changed entry) does not count
    return stored.times.filter((time): time is number => typeof time === "number" && time <= now && now - time < guardMilliseconds);
  }
}
