import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AutoplayBlocker,
  autoplayToggleSelector,
  clickWindowMilliseconds,
  countdownCancelSelector,
  maximumClicksPerWindow,
} from "../src/content/autoplay";
import { loadFixture, userClick } from "./content-helpers";

const toggleSelector = "player-autonav-toggle button";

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
    vi.useRealTimers();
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
    const host = button.parentElement as HTMLElement;
    host.remove();
    createBlocker().setEnabled(true);
    const clicks = countClicksOn(button);
    document.body.append(host);
    await observerRound();
    expect(clicks()).toBe(1);
  });

  it("switches autoplay off again when the player turns it back on", async () => {
    const clicks = countClicks();
    createBlocker().setEnabled(true);
    toggle().setAttribute("aria-pressed", "true");
    await observerRound();
    expect(clicks()).toBe(2);
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
  });

  it("switches autoplay off again after a script, not the user, turned it on", async () => {
    const clicks = countClicks();
    createBlocker().setEnabled(true);
    toggle().click(); // a script of the page
    await observerRound();
    expect(clicks()).toBe(3);
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
  });

  it("respects the user switching autoplay back on for the same video", async () => {
    const clicks = countClicks();
    createBlocker().setEnabled(true);
    userClick(toggle());
    await observerRound();
    expect(clicks()).toBe(2);
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
  });

  it("pauses on a player that keeps switching autoplay back on", async () => {
    vi.useFakeTimers();
    let clicks = 0;
    toggle().addEventListener("click", () => {
      clicks += 1;
    });
    createBlocker().setEnabled(true);
    for (let round = 0; round < maximumClicksPerWindow + 3; round += 1) {
      toggle().setAttribute("aria-pressed", "true");
      await observerRound();
    }
    expect(clicks).toBe(maximumClicksPerWindow);
  });

  it("switches off again once the pause is over, without another change", async () => {
    vi.useFakeTimers();
    let clicks = 0;
    toggle().addEventListener("click", () => {
      clicks += 1;
    });
    createBlocker().setEnabled(true);
    for (let round = 0; round < maximumClicksPerWindow; round += 1) {
      toggle().setAttribute("aria-pressed", "true");
      await observerRound();
    }
    expect(clicks).toBe(maximumClicksPerWindow);
    vi.advanceTimersByTime(clickWindowMilliseconds);
    expect(clicks).toBe(maximumClicksPerWindow + 1);
  });

  // A long video: the player renders the switch again after every ad break
  // and turns autoplay back on, three times in a row on the live site.
  it("keeps autoplay off through many ad breaks of one video", async () => {
    vi.useFakeTimers();
    const clicks = countClicks();
    createBlocker().setEnabled(true);
    for (let adBreak = 0; adBreak < 6; adBreak += 1) {
      vi.advanceTimersByTime(5 * 60_000);
      for (let render = 0; render < 3; render += 1) {
        toggle().setAttribute("aria-pressed", "true");
        await observerRound();
      }
      expect(toggle().getAttribute("aria-pressed")).toBe("false");
    }
    expect(clicks()).toBe(1 + 6 * 3);
  });

  it("looks for the switch and the countdown in one query per change of the page", async () => {
    countClicks();
    createBlocker().setEnabled(true);
    const queries = vi.spyOn(document, "querySelector");
    document.body.append(document.createElement("div"));
    await observerRound();
    expect(queries).toHaveBeenCalledTimes(1);
    queries.mockRestore();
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

describe("autoplay countdown at the end of a video", () => {
  const blockers: AutoplayBlocker[] = [];
  const createBlocker = (): AutoplayBlocker => {
    const blocker = new AutoplayBlocker();
    blockers.push(blocker);
    return blocker;
  };

  // The countdown with the switch already off, as when the player turned
  // autoplay back on too late to be switched off before the end.
  beforeEach(() => {
    loadFixture("watch-endscreen.html", "/watch?v=abc");
    document.querySelector(toggleSelector)?.setAttribute("aria-pressed", "false");
  });
  afterEach(() => {
    for (const blocker of blockers.splice(0)) {
      blocker.setEnabled(false);
    }
  });

  function countCancelClicks(): () => number {
    const cancel = document.querySelector<HTMLButtonElement>(countdownCancelSelector);
    if (cancel === null) {
      throw new Error("fixture has no countdown");
    }
    let clicks = 0;
    cancel.addEventListener("click", () => {
      clicks += 1;
      cancel.closest("[data-has-timer-countdown]")?.removeAttribute("data-has-timer-countdown");
    });
    return () => clicks;
  }

  it("cancels the countdown to the next video", () => {
    const clicks = countCancelClicks();
    createBlocker().setEnabled(true);
    expect(clicks()).toBe(1);
  });

  it("cancels a countdown that appears later", async () => {
    const clicks = countCancelClicks();
    const countdown = document.querySelector("[data-has-timer-countdown]");
    countdown?.removeAttribute("data-has-timer-countdown");
    createBlocker().setEnabled(true);
    expect(clicks()).toBe(0);
    countdown?.setAttribute("data-has-timer-countdown", "true");
    await observerRound();
    expect(clicks()).toBe(1);
  });

  it("switches autoplay off rather than cancel the countdown when both show", () => {
    const cancelClicks = countCancelClicks();
    // the countdown comes first in the page
    document.body.prepend(document.querySelector("player-endscreen") as Element);
    toggle().setAttribute("aria-pressed", "true");
    const toggleClicks = countClicksOn(toggle());
    createBlocker().setEnabled(true);
    expect(toggleClicks()).toBe(1);
    expect(cancelClicks()).toBe(0);
  });

  it("leaves the countdown alone when the user switched autoplay on for this video", () => {
    const clicks = countCancelClicks();
    const blocker = createBlocker();
    userClick(toggle());
    blocker.setEnabled(true);
    expect(clicks()).toBe(0);
  });

  it("leaves the countdown alone while disabled", () => {
    const clicks = countCancelClicks();
    createBlocker().setEnabled(false);
    expect(clicks()).toBe(0);
  });
});
