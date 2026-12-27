import { describe, expect, it } from "vitest";
import { loadSettings, onSettingsChanged, saveSetting, type SettingDefinition, type Settings } from "../src/shared/settings";

const definitions: readonly SettingDefinition[] = [
  { key: "first", label: "First", defaultValue: true },
  { key: "second", label: "Second", defaultValue: false },
];

describe("settings", () => {
  it("uses the defaults when nothing is stored", async () => {
    expect(await loadSettings(definitions)).toEqual({ first: true, second: false });
  });

  it("prefers stored values over the defaults", async () => {
    await saveSetting("second", true);
    expect(await loadSettings(definitions)).toEqual({ first: true, second: true });
  });

  it("ignores stored values that are not booleans or not defined", async () => {
    await browser.storage.local.set({ first: "no", unknown: true });
    expect(await loadSettings(definitions)).toEqual({ first: true, second: false });
  });

  it("notifies listeners with the full settings after a change", async () => {
    const received = new Promise<Settings>((resolve) => onSettingsChanged(resolve, definitions));
    await saveSetting("first", false);
    expect(await received).toEqual({ first: false, second: false });
  });
});
