import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guardMilliseconds, ShortsRedirect, watchUrlOfShort } from "../src/content/shorts";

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
  afterEach(() => vi.useRealTimers());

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

  it("does not redirect the same Short twice in a row", () => {
    vi.useFakeTimers();
    const shorts = redirect();
    shorts.setEnabled(true);
    shorts.check("/shorts/abcdefghijk");
    shorts.check("/shorts/abcdefghijk");
    expect(visited).toHaveLength(1);
    vi.advanceTimersByTime(guardMilliseconds);
    shorts.check("/shorts/abcdefghijk");
    expect(visited).toHaveLength(2);
  });

  it("does nothing while disabled", () => {
    const shorts = redirect();
    shorts.setEnabled(false);
    shorts.check("/shorts/abcdefghijk");
    expect(visited).toEqual([]);
  });
});
