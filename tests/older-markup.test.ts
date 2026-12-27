import { describe, expect, it } from "vitest";
import { AutoplayBlocker } from "../src/content/autoplay";
import { enable, isHidden, loadFixture } from "./content-helpers";

// YouTube serves older markup next to the current one. These selectors come
// from other extensions and filter lists; the snippets below stand in for
// the older markup, which the fixtures (current markup) do not contain.
function addMarkup(html: string): void {
  const container = document.createElement("div");
  container.innerHTML = html;
  (document.querySelector(".watch-below-the-player") ?? document.body).append(container);
}

describe("older markup", () => {
  it("hides like, dislike and subscribe of the older action bar and channel row", () => {
    loadFixture("watch.html", "/watch?v=video");
    addMarkup(
      "<ytm-slim-owner-renderer><ytm-subscribe-button-renderer></ytm-subscribe-button-renderer></ytm-slim-owner-renderer>" +
        "<ytm-slim-video-action-bar-renderer><like-button-view-model></like-button-view-model>" +
        "<dislike-button-view-model></dislike-button-view-model><button-view-model id=\"share\"></button-view-model>" +
        "</ytm-slim-video-action-bar-renderer>",
    );
    enable("hide-like-subscribe");
    expect(isHidden("ytm-slim-video-action-bar-renderer like-button-view-model")).toBe(true);
    expect(isHidden("ytm-slim-video-action-bar-renderer dislike-button-view-model")).toBe(true);
    expect(isHidden("ytm-subscribe-button-renderer")).toBe(true);
    expect(isHidden("#share")).toBe(false);
  });

  it("hides the older comments entry and its section", () => {
    loadFixture("watch.html", "/watch?v=video");
    addMarkup(
      '<ytm-item-section-renderer id="comments-section"><ytm-comments-entry-point-header-renderer></ytm-comments-entry-point-header-renderer></ytm-item-section-renderer>' +
        "<ytm-comment-section-renderer></ytm-comment-section-renderer>",
    );
    enable("hide-comments");
    expect(isHidden("#comments-section")).toBe(true);
    expect(isHidden("ytm-comment-section-renderer")).toBe(true);
    expect(isHidden("ytm-slim-video-metadata-section-renderer")).toBe(false);
  });

  it("hides the older Shorts shelves", () => {
    loadFixture("search.html", "/results?search_query=query");
    addMarkup('<grid-shelf-view-model id="older-shelf"><ytm-shorts-lockup-view-model-v2></ytm-shorts-lockup-view-model-v2></grid-shelf-view-model>');
    enable("hide-shorts");
    expect(isHidden("#older-shelf")).toBe(true);
  });

  it("switches off the older autoplay switch", () => {
    loadFixture("watch.html", "/watch?v=abc");
    document.querySelector("player-autonav-toggle")?.remove();
    addMarkup('<div class="ytm-autonav-toggle-button-container" role="button" aria-pressed="true"></div>');
    const toggle = document.querySelector<HTMLElement>(".ytm-autonav-toggle-button-container");
    let clicks = 0;
    toggle?.addEventListener("click", () => {
      clicks += 1;
      toggle.setAttribute("aria-pressed", "false");
    });
    const blocker = new AutoplayBlocker();
    blocker.setEnabled(true);
    expect(clicks).toBe(1);
    blocker.setEnabled(false);
  });
});
