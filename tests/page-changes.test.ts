import { afterEach, describe, expect, it, vi } from "vitest";
import { watchedAttributes, watchPageChanges } from "../src/content/page-changes";

// MutationObserver callbacks run as microtasks.
const observerRound = (): Promise<void> => new Promise((resolve) => queueMicrotask(resolve));

describe("page changes", () => {
  const stops: (() => void)[] = [];
  const watch = (listener: () => void): void => {
    stops.push(watchPageChanges(listener));
  };
  afterEach(() => {
    for (const stop of stops.splice(0)) {
      stop();
    }
    vi.restoreAllMocks();
  });

  it("tells every listener of a change through one observer", async () => {
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    const first = vi.fn();
    const second = vi.fn();
    watch(first);
    watch(second);
    document.body.append(document.createElement("div"));
    await observerRound();
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
    expect(new Set(observe.mock.contexts).size).toBe(1);
  });

  it("tells of changes of the watched attributes only", async () => {
    const listener = vi.fn();
    watch(listener);
    document.body.setAttribute(watchedAttributes[0] as string, "true");
    await observerRound();
    expect(listener).toHaveBeenCalledOnce();
    document.body.setAttribute("title", "other");
    await observerRound();
    expect(listener).toHaveBeenCalledOnce();
  });

  it("stops telling a listener once stopped", async () => {
    const listener = vi.fn();
    const stop = watchPageChanges(listener);
    stop();
    document.body.append(document.createElement("div"));
    await observerRound();
    expect(listener).not.toHaveBeenCalled();
  });

  it("keeps telling the other listeners when one fails", async () => {
    const reported = new Promise<unknown>((resolve) => {
      vi.spyOn(globalThis, "queueMicrotask").mockImplementation((callback) => {
        try {
          callback();
        } catch (error) {
          resolve(error);
        }
      });
    });
    const listener = vi.fn();
    watch(() => {
      throw new Error("broken");
    });
    watch(listener);
    document.body.append(document.createElement("div"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(listener).toHaveBeenCalledOnce();
    expect(await reported).toEqual(new Error("broken"));
  });
});
