import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { applySettings, installStyleSheet } from "../src/content/index";
import { hiddenElements } from "../src/content/hidden-elements";

const fixture = readFileSync("tests/fixtures/watch-comments.html", "utf8");

function isHidden(selector: string): boolean {
  const element = document.querySelector(selector);
  if (element === null) {
    throw new Error(`fixture has no element for ${selector}`);
  }
  return getComputedStyle(element).display === "none";
}

describe("hide comments", () => {
  beforeEach(() => {
    document.body.innerHTML = fixture;
    installStyleSheet();
  });

  it("hides every comment element while the setting is on", () => {
    applySettings({ "hide-comments": true });
    for (const selector of hiddenElements["hide-comments"]) {
      expect(isHidden(selector), selector).toBe(true);
    }
  });

  it("keeps the rest of the watch page visible", () => {
    applySettings({ "hide-comments": true });
    expect(isHidden("#metadata")).toBe(false);
    expect(isHidden("#related")).toBe(false);
  });

  it("shows the comments again when the setting is turned off", () => {
    applySettings({ "hide-comments": true });
    applySettings({ "hide-comments": false });
    for (const selector of hiddenElements["hide-comments"]) {
      expect(isHidden(selector), selector).toBe(false);
    }
  });
});
