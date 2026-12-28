import { describe, expect, it, vi } from "vitest";
import { buildDebugReport, listenForDebugReport, reducedMarkup } from "../src/content/debug-report";
import type { BrowserFake } from "./browser-fake";
import { enable, loadFixture } from "./content-helpers";

const fake = (): BrowserFake => browser as unknown as BrowserFake;

describe("debug report", () => {
  it("reports the settings, the page and what the extension finds on it", async () => {
    loadFixture("watch.html", "/watch?v=abcdefghijk&t=5");
    enable("hide-recommendations");
    await browser.storage.local.set({ "hide-comments": false });
    const report = (await buildDebugReport()) as Record<string, any>;
    expect(report.version).toBe("0.0.0-test");
    expect(report.page).toEqual({ type: "watch", typeAttribute: "watch", videoId: "abcdefghijk" });
    expect(report.settings["hide-comments"]).toBe(false);
    expect(report.storedSettings).toEqual({ "hide-comments": false });
    expect(report.switchAttributes["hide-recommendations"]).toBe(true);
    expect(report.switchAttributes["hide-comments"]).toBe(false);
    expect(report.styleSheets).toBe(1);
    const related = report.hiddenElements["hide-recommendations"].find((entry: { page?: string }) => entry.page === "watch");
    expect(related.matched).toBe(document.querySelectorAll(related.selector).length);
    expect(related.matched).toBeGreaterThan(0);
    expect(report.player).not.toBeNull();
    expect(report.dom).toContain("ytm-item-section-renderer");
  });

  it("leaves out what the user searched for, read or wrote", async () => {
    loadFixture("search.html", "/results?search_query=private+words");
    document.body.insertAdjacentHTML(
      "beforeend",
      '<a href="/results?search_query=private+words" aria-label="private words">private words</a><input value="private words">',
    );
    const report = JSON.stringify(await buildDebugReport());
    expect(report).not.toContain("private");
    expect(JSON.parse(report).page.videoId).toBeNull();
  });

  it("reduces the markup to its structure", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<ytm-x class="kept" title="Name" style="color: red" onclick="x()"><a href="/watch?v=abcdefghijk&amp;list=private">Title</a><!-- note --><script>secret()</script><svg><path d="M0"></path></svg></ytm-x>';
    expect(reducedMarkup(root)).toBe('<ytm-x class="kept" title="text"><a href="/watch?v=video">text</a><svg></svg></ytm-x>');
    // the page itself stays as it is
    expect(root.querySelector("script")).not.toBeNull();
  });

  it("saves the report as a file when the user picks the extension in the menu", async () => {
    loadFixture("watch.html", "/watch?v=abcdefghijk");
    listenForDebugReport();
    vi.resetModules();
    await import("../src/background/main");
    let saved: Blob | undefined;
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      saved = blob as Blob;
      return "blob:report";
    });
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      // in the page, m.youtube.com would take the click for a navigation
      downloads.push(`${this.download} ${this.getAttribute("href")} in page: ${this.isConnected}`);
    });
    fake().clickAction({ id: fake().contentScriptTab });
    await vi.waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0]).toMatch(/^pure-mobile-for-youtube-debug-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.json blob:report in page: false$/);
    expect(JSON.parse((await saved?.text()) ?? "{}").page.videoId).toBe("abcdefghijk");
  });

  it("does nothing on a tab other than m.youtube.com", async () => {
    vi.resetModules();
    await import("../src/background/main");
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
    fake().clickAction({ id: fake().contentScriptTab + 1 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(click).not.toHaveBeenCalled();
  });
});
