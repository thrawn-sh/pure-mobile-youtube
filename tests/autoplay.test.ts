import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AutoplayBlocker, autoplayToggleSelector } from "../src/content/autoplay";
import { loadFixture } from "./content-helpers";

const toggleSelector = "button.ytm-autonav-toggle-button-container";

function toggle(): HTMLButtonElement {
  const element = document.querySelector<HTMLButtonElement>(toggleSelector);
  if (element === null) {
    throw new Error("fixture has no autoplay toggle");
  }
  return element;
}

// Stands in for the player: a click flips the switch.
function countClicks(): () => number {
  let clicks = 0;
  toggle().addEventListener("click", () => {
    clicks += 1;
    const pressed = toggle().getAttribute("aria-pressed") === "true";
    toggle().setAttribute("aria-pressed", String(!pressed));
  });
  return () => clicks;
}

// MutationObserver callbacks run as microtasks.
const observerRound = (): Promise<void> => new Promise((resolve) => queueMicrotask(resolve));

describe("autoplay", () => {
  const blockers: AutoplayBlocker[] = [];
  const createBlocker = (): AutoplayBlocker => {
    const blocker = new AutoplayBlocker();
    blockers.push(blocker);
    return blocker;
  };

  beforeEach(() => loadFixture("watch.html", "/watch?v=abc"));
  afterEach(() => {
    for (const blocker of blockers.splice(0)) {
      blocker.setEnabled(false);
    }
  });

  it("switches autoplay off when enabled", () => {
    const clicks = countClicks();
    createBlocker().setEnabled(true);
    expect(clicks()).toBe(1);
    expect(document.querySelector(autoplayToggleSelector)).toBeNull();
  });

  it("leaves autoplay alone while disabled", () => {
    const clicks = countClicks();
    createBlocker().setEnabled(false);
    expect(clicks()).toBe(0);
  });

  it("switches off a toggle that appears later", async () => {
    const button = toggle();
    button.remove();
    createBlocker().setEnabled(true);
    const clicks = countClicksOn(button);
    document.body.append(button);
    await observerRound();
    expect(clicks()).toBe(1);
  });

  it("respects the user switching autoplay back on for the same video", async () => {
    const clicks = countClicks();
    createBlocker().setEnabled(true);
    toggle().setAttribute("aria-pressed", "true");
    await observerRound();
    expect(clicks()).toBe(1);
  });

  it("switches autoplay off again for the next video", async () => {
    const clicks = countClicks();
    createBlocker().setEnabled(true);
    history.pushState(null, "", "/watch?v=next");
    toggle().setAttribute("aria-pressed", "true");
    await observerRound();
    expect(clicks()).toBe(2);
  });
});

function countClicksOn(button: HTMLButtonElement): () => number {
  let clicks = 0;
  button.addEventListener("click", () => {
    clicks += 1;
    button.setAttribute("aria-pressed", "false");
  });
  return () => clicks;
}
