import { loadSettings, onSettingsChanged, type SettingKey, type Settings } from "../shared/settings";
import { AutoplayBlocker } from "./autoplay";
import { PlayerControl } from "./player";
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

export interface Controls {
  readonly autoplayBlocker: AutoplayBlocker;
  readonly playerControl: PlayerControl;
}

export function applySettings(settings: Settings, controls?: Controls): void {
  for (const [key, enabled] of Object.entries(settings) as [SettingKey, boolean][]) {
    document.documentElement.toggleAttribute(attributeName(key), enabled);
  }
  controls?.autoplayBlocker.setEnabled(settings["disable-autoplay"]);
  controls?.playerControl.setOptions({
    disableCaptions: settings["disable-captions"],
    originalAudio: settings["original-audio"],
  });
}

export function start(): void {
  const controls: Controls = { autoplayBlocker: new AutoplayBlocker(), playerControl: new PlayerControl() };
  installStyleSheet();
  trackPage();
  void loadSettings().then((settings) => applySettings(settings, controls));
  onSettingsChanged((settings) => applySettings(settings, controls));
}
