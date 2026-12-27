import { describe, expect, it } from "vitest";
import { enable, isHidden, loadFixture } from "./content-helpers";

const openApp = ".mobile-topbar-header-sign-in-button";

describe("hide app promotions", () => {
  // the capture keeps the kind of the link, intent://app for the app
  it("hides the button that opens the YouTube app", () => {
    loadFixture("watch-endscreen.html", "/watch?v=video");
    enable("hide-app-promos");
    expect(isHidden(openApp)).toBe(true);
  });

  it("keeps the rest of the top bar", () => {
    loadFixture("watch-endscreen.html", "/watch?v=video");
    enable("hide-app-promos");
    expect(isHidden("ytm-mobile-topbar-renderer")).toBe(false);
    expect(isHidden(".topbar-button-search-button, .ytSearchboxComponentSearchButton")).toBe(false);
  });

  it("keeps the button when it links somewhere else than the app", () => {
    loadFixture("watch-endscreen.html", "/watch?v=video");
    document.querySelector(`${openApp} a`)?.setAttribute("href", "/signin");
    enable("hide-app-promos");
    expect(isHidden(openApp)).toBe(false);
  });

  it("shows the button while the setting is off", () => {
    loadFixture("watch-endscreen.html", "/watch?v=video");
    enable();
    expect(isHidden(openApp)).toBe(false);
  });
});
