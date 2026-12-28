import { describe, expect, it, vi } from "vitest";
import { start } from "../src/content/index";
import { attributeName } from "../src/content/hidden-elements";

const hideRecommendations = attributeName("hide-recommendations");

describe("start", () => {
  it("hides as by default before the stored settings arrive", async () => {
    history.replaceState(null, "", "/results?search_query=query");
    await browser.storage.local.set({ "hide-recommendations": false });
    start();
    expect(document.documentElement.hasAttribute(hideRecommendations)).toBe(true);
    await vi.waitFor(() => expect(document.documentElement.hasAttribute(hideRecommendations)).toBe(false));
  });

  it("keeps the defaults when the storage cannot be read", async () => {
    history.replaceState(null, "", "/results?search_query=query");
    const read = vi.spyOn(browser.storage.local, "get").mockRejectedValue(new Error("storage unavailable"));
    start();
    await vi.waitFor(() => expect(read).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.documentElement.hasAttribute(hideRecommendations)).toBe(true);
  });
});
