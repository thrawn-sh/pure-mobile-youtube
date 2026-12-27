import { beforeEach, describe, expect, it } from "vitest";
import { hiddenElements } from "../src/content/hidden-elements";
import { enable, isHidden, loadFixture } from "./content-helpers";

describe("hide comments", () => {
  beforeEach(() => loadFixture("watch.html", "/watch?v=abc"));

  it("hides every comment element while the setting is on", () => {
    enable("hide-comments");
    for (const { selector } of hiddenElements["hide-comments"]) {
      expect(isHidden(selector), selector).toBe(true);
    }
  });

  it("keeps the rest of the watch page visible", () => {
    enable("hide-comments");
    expect(isHidden("#other-carousel-item")).toBe(false);
    expect(isHidden("#metadata")).toBe(false);
    expect(isHidden("#related")).toBe(false);
  });

  it("shows the comments again when the setting is turned off", () => {
    enable("hide-comments");
    enable();
    for (const { selector } of hiddenElements["hide-comments"]) {
      expect(isHidden(selector), selector).toBe(false);
    }
  });
});
