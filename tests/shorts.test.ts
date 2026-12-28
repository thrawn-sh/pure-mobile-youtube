import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guardMilliseconds, maximumAttempts, retryMilliseconds } from "../src/content/redirect";
import { guardKey, ShortsRedirect, watchUrlOfShort } from "../src/content/shorts";

describe("watchUrlOfShort", () => {
  it("turns the address of a Short into the address of the normal player", () => {
    expect(watchUrlOfShort("/shorts/abcdefghijk")).toBe("/watch?v=abcdefghijk");
    expect(watchUrlOfShort("/shorts/a-c_efgh1jk/")).toBe("/watch?v=a-c_efgh1jk");
  });

  it("leaves other addresses alone", () => {
    expect(watchUrlOfShort("/watch")).toBeUndefined();
    expect(watchUrlOfShort("/shorts/")).toBeUndefined();
    expect(watchUrlOfShort("/shorts/too-short")).toBeUndefined();
    expect(watchUrlOfShort("/@channel/shorts")).toBeUndefined();
  });
});

describe("ShortsRedirect", () => {
  let visited: string[];
  const redirect = (): ShortsRedirect => new ShortsRedirect((url) => visited.push(url));

  beforeEach(() => {
    visited = [];
    sessionStorage.clear();
    history.replaceState(null, "", "/");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("opens a Short in the normal player", () => {
    const shorts = redirect();
    shorts.setEnabled(true);
    shorts.check("/shorts/abcdefghijk");
    expect(visited).toEqual(["/watch?v=abcdefghijk"]);
  });

  it("redirects the page it starts on once enabled", () => {
    history.replaceState(null, "", "/shorts/abcdefghijk");
    redirect().setEnabled(true);
    expect(visited).toEqual(["/watch?v=abcdefghijk"]);
  });

  it("tries again when the page stays on the Short", () => {
    vi.useFakeTimers();
    history.replaceState(null, "", "/shorts/abcdefghijk");
    const shorts = redirect();
    shorts.setEnabled(true);
    expect(visited).toHaveLength(1);
    vi.advanceTimersByTime(retryMilliseconds);
    expect(visited).toHaveLength(2);
  });

  it("does not try again once the page has left the Short", () => {
    vi.useFakeTimers();
    history.replaceState(null, "", "/shorts/abcdefghijk");
    const shorts = redirect();
    shorts.setEnabled(true);
    history.replaceState(null, "", "/watch?v=abcdefghijk");
    vi.advanceTimersByTime(retryMilliseconds);
    expect(visited).toHaveLength(1);
  });

  it("gives up on a Short after a few attempts, so that nothing loops", () => {
    vi.useFakeTimers();
    history.replaceState(null, "", "/shorts/abcdefghijk");
    const shorts = redirect();
    shorts.setEnabled(true);
    vi.advanceTimersByTime(retryMilliseconds * maximumAttempts);
    shorts.check("/shorts/abcdefghijk");
    expect(visited).toHaveLength(maximumAttempts);
    vi.advanceTimersByTime(guardMilliseconds);
    shorts.check("/shorts/abcdefghijk");
    expect(visited).toHaveLength(maximumAttempts + 1);
  });

  it("gives up after a few attempts without session storage too", () => {
    vi.useFakeTimers();
    // Firefox throws on reading sessionStorage when the site may not store
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
    history.replaceState(null, "", "/shorts/abcdefghijk");
    redirect().setEnabled(true);
    vi.advanceTimersByTime(retryMilliseconds * (maximumAttempts + 2));
    expect(visited).toHaveLength(maximumAttempts);
  });

  it("does not count attempts dated in the future", () => {
    const future = Date.now() + 60_000;
    sessionStorage.setItem(guardKey, JSON.stringify({ url: "/watch?v=abcdefghijk", times: [future, future, future] }));
    const shorts = redirect();
    shorts.setEnabled(true);
    shorts.check("/shorts/abcdefghijk");
    expect(visited).toEqual(["/watch?v=abcdefghijk"]);
  });

  it("does nothing while disabled", () => {
    const shorts = redirect();
    shorts.setEnabled(false);
    shorts.check("/shorts/abcdefghijk");
    expect(visited).toEqual([]);
  });
});
