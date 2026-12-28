// Sends the page from one address to another with location.replace (the
// address left is not kept in the history), guarded against loops and
// retried where the redirect does not take place.

// The redirects made recently, so that a page that sends the new address
// back (for whatever reason) cannot cause a loop: at most a few attempts per
// target within the guard time.
export const guardMilliseconds = 10_000;
export const maximumAttempts = 3;

// A redirect made while the page still loads did not always take place on
// the live site: the page stayed where it was. If it is still there after
// this time, the redirect is tried again. A redirect that takes place loads
// a new page, which ends the timer.
export const retryMilliseconds = 3_000;

interface Attempts {
  readonly url: string;
  readonly times: readonly number[];
}

export class PageRedirect {
  #enabled = false;
  readonly #target: (pathname: string) => string | undefined;
  readonly #guardKey: string;
  readonly #navigate: (url: string) => void;
  // The attempts are kept in the session storage, which outlives the page a
  // redirect replaces, and in memory for a browser that blocks the storage:
  // there the guard still covers the retries within the page.
  #attemptsInMemory: Attempts | undefined;

  // target: the address to send a path to, or undefined to leave it
  constructor(target: (pathname: string) => string | undefined, guardKey: string, navigate: (url: string) => void = (url) => location.replace(url)) {
    this.#target = target;
    this.#guardKey = guardKey;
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
    const url = this.#target(pathname);
    if (url === undefined) {
      return;
    }
    const now = Date.now();
    const times = this.#recentAttempts(url, now);
    if (times.length >= maximumAttempts) {
      return;
    }
    this.#attemptsInMemory = { url, times: [...times, now] };
    this.#storeAttempts(this.#attemptsInMemory);
    this.#navigate(url);
    setTimeout(() => {
      if (location.pathname === pathname) {
        this.check(pathname);
      }
    }, retryMilliseconds);
  }

  #storedAttempts(): Partial<Attempts> | null | undefined {
    try {
      return JSON.parse(sessionStorage.getItem(this.#guardKey) ?? "null") as Partial<Attempts> | null;
    } catch {
      return undefined; // blocked or not readable
    }
  }

  #storeAttempts(attempts: Attempts): void {
    try {
      sessionStorage.setItem(this.#guardKey, JSON.stringify(attempts));
    } catch {
      // the attempts in memory still guard this page
    }
  }

  #recentAttempts(url: string, now: number): number[] {
    const stored = this.#storedAttempts() ?? this.#attemptsInMemory;
    if (stored?.url !== url || !Array.isArray(stored.times)) {
      return [];
    }
    // a time ahead of now (a changed clock, a changed entry) does not count
    return stored.times.filter((time): time is number => typeof time === "number" && time <= now && now - time < guardMilliseconds);
  }
}
