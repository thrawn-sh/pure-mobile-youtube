import { beforeEach, describe, expect, it, vi } from "vitest";
import { HomeRedirect, subscriptionsUrlOfHome } from "../src/content/home";
import { maximumAttempts, retryMilliseconds } from "../src/content/redirect";

describe("start on subscriptions", () => {
  let visited: string[];
  const redirect = (): HomeRedirect => new HomeRedirect((url) => visited.push(url));

  beforeEach(() => {
    visited = [];
    sessionStorage.clear();
    history.replaceState(null, "", "/");
  });

  it("sends the home page to the subscriptions", () => {
    expect(subscriptionsUrlOfHome("/")).toBe("/feed/subscriptions");
  });

  it("leaves every other page alone", () => {
    for (const path of ["/feed/subscriptions", "/watch", "/results", "/@channel", "/shorts/abcdefghijk", "/feed/library"]) {
      expect(subscriptionsUrlOfHome(path)).toBeUndefined();
    }
  });

  it("opens the subscriptions when YouTube starts on the home page", () => {
    redirect().setEnabled(true);
    expect(visited).toEqual(["/feed/subscriptions"]);
  });

  it("opens the subscriptions when the user goes to the home page later", () => {
    history.replaceState(null, "", "/watch?v=abcdefghijk");
    const home = redirect();
    home.setEnabled(true);
    expect(visited).toEqual([]);
    home.check("/");
    expect(visited).toEqual(["/feed/subscriptions"]);
  });

  it("gives up after a few attempts, so that nothing loops", () => {
    vi.useFakeTimers();
    redirect().setEnabled(true);
    vi.advanceTimersByTime(retryMilliseconds * (maximumAttempts + 2));
    expect(visited).toHaveLength(maximumAttempts);
    vi.useRealTimers();
  });

  it("does nothing while the setting is off", () => {
    const home = redirect();
    home.setEnabled(false);
    home.check("/");
    expect(visited).toEqual([]);
  });
});
