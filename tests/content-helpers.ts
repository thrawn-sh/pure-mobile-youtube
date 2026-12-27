import { readFileSync } from "node:fs";
import { applySettings, installStyleSheet } from "../src/content/index";
import { trackPage } from "../src/content/page";
import { settingDefinitions, type SettingKey, type Settings } from "../src/shared/settings";

export function loadFixture(name: string, path: string): void {
  history.replaceState(null, "", path);
  document.body.innerHTML = readFileSync(`tests/fixtures/${name}`, "utf8");
  installStyleSheet();
  trackPage();
}

// All settings off except the given ones.
export function settingsWith(...enabled: SettingKey[]): Settings {
  const settings = {} as Settings;
  for (const definition of settingDefinitions) {
    settings[definition.key] = enabled.includes(definition.key);
  }
  return settings;
}

export function enable(...keys: SettingKey[]): void {
  applySettings(settingsWith(...keys));
}

export function isHidden(selector: string): boolean {
  const element = document.querySelector(selector);
  if (element === null) {
    throw new Error(`fixture has no element for ${selector}`);
  }
  return getComputedStyle(element).display === "none";
}
