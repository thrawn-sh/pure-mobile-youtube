import { loadSettings, onSettingsChanged, type SettingKey, type Settings } from "../shared/settings";
import { attributeName, hiddenElementsStyleSheet } from "./hidden-elements";

export function installStyleSheet(): void {
  const style = document.createElement("style");
  style.id = "pure-mobile-youtube";
  style.textContent = hiddenElementsStyleSheet();
  // At document_start <head> does not exist yet; <html> accepts the
  // <style> element and the browser applies it all the same.
  document.documentElement.append(style);
}

export function applySettings(settings: Settings): void {
  for (const [key, enabled] of Object.entries(settings) as [SettingKey, boolean][]) {
    document.documentElement.toggleAttribute(attributeName(key), enabled);
  }
}

export function start(): void {
  installStyleSheet();
  void loadSettings().then(applySettings);
  onSettingsChanged(applySettings);
}
