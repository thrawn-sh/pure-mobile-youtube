import { loadSettings, onSettingsChanged, settingDefinitions, type Settings } from "../shared/settings";
import { AutoplayBlocker } from "./autoplay";
import { PlayerControl } from "./player";
import { attributeName, hiddenElementsStyleSheet } from "./hidden-elements";
import { LandscapeFullscreen, landscapeStyleSheet } from "./landscape";
import { trackPage } from "./page";
import { ShortsRedirect } from "./shorts";

export function installStyleSheet(): void {
  const style = document.createElement("style");
  style.id = "pure-mobile-youtube";
  style.textContent = `${hiddenElementsStyleSheet()}\n\n${landscapeStyleSheet()}`;
  // At document_start <head> does not exist yet; <html> accepts the
  // <style> element and the browser applies it all the same.
  document.documentElement.append(style);
}

export interface Controls {
  readonly autoplayBlocker: AutoplayBlocker;
  readonly playerControl: PlayerControl;
  readonly shortsRedirect: ShortsRedirect;
  readonly landscapeFullscreen: LandscapeFullscreen;
}

export function applySettings(settings: Settings, controls?: Controls): void {
  for (const definition of settingDefinitions) {
    if (definition.kind === "switch") {
      document.documentElement.toggleAttribute(attributeName(definition.key), settings[definition.key]);
    }
  }
  controls?.autoplayBlocker.setEnabled(settings["disable-autoplay"]);
  controls?.shortsRedirect.setEnabled(settings["shorts-as-videos"]);
  controls?.landscapeFullscreen.setEnabled(settings["landscape-video-only"]);
  controls?.playerControl.setOptions({
    disableCaptions: settings["disable-captions"],
    originalAudio: settings["original-audio"],
    stableVolume: settings["stable-volume"],
    playbackSpeed: settings["playback-speed"],
    qualityOnWifi: settings["quality-wifi"],
    qualityOnCellular: settings["quality-cellular"],
  });
}

export function start(): void {
  const controls: Controls = {
    autoplayBlocker: new AutoplayBlocker(),
    playerControl: new PlayerControl(),
    shortsRedirect: new ShortsRedirect(),
    landscapeFullscreen: new LandscapeFullscreen(),
  };
  installStyleSheet();
  trackPage((pathname) => {
    controls.shortsRedirect.check(pathname);
    controls.landscapeFullscreen.check();
  });
  void loadSettings().then((settings) => applySettings(settings, controls));
  onSettingsChanged((settings) => applySettings(settings, controls));
}
