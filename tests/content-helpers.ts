import { readFileSync } from "node:fs";
import { applySettings, installStyleSheet } from "../src/content/index";
import { trackPage } from "../src/content/page";
import { settingDefinitions, type Settings, type SwitchSettingKey } from "../src/shared/settings";

export function loadFixture(name: string, path: string): void {
  history.replaceState(null, "", path);
  document.body.innerHTML = readFileSync(`tests/fixtures/${name}`, "utf8");
  installStyleSheet();
  trackPage();
}

// All switches off except the given ones, choices at their defaults.
export function settingsWith(...enabled: SwitchSettingKey[]): Settings {
  const settings: Record<string, boolean | number | string> = {};
  for (const definition of settingDefinitions) {
    settings[definition.key] = definition.kind === "switch" ? enabled.includes(definition.key) : definition.defaultValue;
  }
  return settings as Settings;
}

// A tap of the user, as the browser marks it; clicks of scripts are not
// trusted. happy-dom marks no event.
export function userClick(element: Element | null): void {
  if (element === null) {
    throw new Error("fixture has no element to tap");
  }
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "isTrusted", { value: true });
  element.dispatchEvent(event);
}

export function enable(...keys: SwitchSettingKey[]): void {
  applySettings(settingsWith(...keys));
}

export function isHidden(selector: string): boolean {
  const element = document.querySelector(selector);
  if (element === null) {
    throw new Error(`fixture has no element for ${selector}`);
  }
  return getComputedStyle(element).display === "none";
}
