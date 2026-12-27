import { loadSettings, onSettingsChanged, type SettingKey, type Settings } from "../shared/settings";
import { AutoplayBlocker } from "./autoplay";
import { attributeName, hiddenElementsStyleSheet } from "./hidden-elements";
import { trackPage } from "./page";

export function installStyleSheet(): void {
  const style = document.createElement("style");
  style.id = "pure-mobile-youtube";
  style.textContent = hiddenElementsStyleSheet();
  // At document_start <head> does not exist yet; <html> accepts the
  // <style> element and the browser applies it all the same.
  document.documentElement.append(style);
}

export function applySettings(settings: Settings, autoplayBlocker?: AutoplayBlocker): void {
  for (const [key, enabled] of Object.entries(settings) as [SettingKey, boolean][]) {
    document.documentElement.toggleAttribute(attributeName(key), enabled);
  }
  autoplayBlocker?.setEnabled(settings["disable-autoplay"]);
}

export function start(): void {
  const autoplayBlocker = new AutoplayBlocker();
  installStyleSheet();
  trackPage();
  void loadSettings().then((settings) => applySettings(settings, autoplayBlocker));
  onSettingsChanged((settings) => applySettings(settings, autoplayBlocker));
}
