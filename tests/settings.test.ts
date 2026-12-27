import { describe, expect, it, vi } from "vitest";
import { readSettings, saveSetting, watchSettings, type SettingDefinition } from "../src/shared/settings";

const definitions = [
  { kind: "switch", section: "test", key: "first", label: "First", defaultValue: true },
  { kind: "switch", section: "test", key: "second", label: "Second", defaultValue: false },
  {
    kind: "choice",
    section: "test",
    key: "speed",
    label: "Speed",
    choices: [
      { value: 1, label: "1×" },
      { value: 2, label: "2×" },
    ],
    defaultValue: 1,
  },
] as const satisfies readonly SettingDefinition[];

describe("settings", () => {
  it("uses the defaults when nothing is stored", async () => {
    expect(await readSettings(definitions)).toEqual({ first: true, second: false, speed: 1 });
  });

  it("prefers stored values over the defaults", async () => {
    await saveSetting("second", true);
    await saveSetting("speed", 2);
    expect(await readSettings(definitions)).toEqual({ first: true, second: true, speed: 2 });
  });

  it("uses the defaults when the storage cannot be read", async () => {
    vi.spyOn(browser.storage.local, "get").mockRejectedValue(new Error("storage unavailable"));
    expect(await readSettings(definitions)).toEqual({ first: true, second: false, speed: 1 });
  });

  it("ignores stored values of the wrong type, outside the choices or not defined", async () => {
    await browser.storage.local.set({ first: "no", speed: 3, unknown: true });
    expect(await readSettings(definitions)).toEqual({ first: true, second: false, speed: 1 });
  });

  it("notifies listeners with the full settings after a change", async () => {
    const received = new Promise<object>((resolve) => watchSettings(definitions, resolve));
    await saveSetting("first", false);
    expect(await received).toEqual({ first: false, second: false, speed: 1 });
  });
});
