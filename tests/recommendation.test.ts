import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// without the stylesheet, which happy-dom would try to fetch
const markup = readFileSync("static/options.html", "utf8").replace(/<link rel="stylesheet"[^>]*>/, "");
const page = new DOMParser().parseFromString(markup, "text/html");

describe("recommendation on the options page", () => {
  it("recommends uBlock Origin below the settings", () => {
    const section = page.querySelector(".recommendation");
    expect(section?.previousElementSibling?.id).toBe("settings");
    expect(section?.querySelector(".setting-label")?.textContent).toBe("uBlock Origin");
  });

  it("links to its page on addons.mozilla.org, in a new tab", () => {
    const link = page.querySelector<HTMLAnchorElement>(".recommendation a.install");
    expect(link?.getAttribute("href")).toBe("https://addons.mozilla.org/firefox/addon/ublock-origin/");
    expect(link?.target).toBe("_blank");
    expect(link?.rel).toBe("noopener noreferrer");
  });
});
