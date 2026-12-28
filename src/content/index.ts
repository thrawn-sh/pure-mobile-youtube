import { defaultSettings, loadSettings, onSettingsChanged, settingDefinitions, type Settings } from "../shared/settings";
import { AutoplayBlocker } from "./autoplay";
import { listenForDebugReport } from "./debug-report";
import { dimStyleSheet, trackPlayback } from "./dim";
import { PlayerControl } from "./player";
import { attributeName, hiddenElementsStyleSheet } from "./hidden-elements";
import { landscapeStyleSheet } from "./landscape";
import { HomeRedirect } from "./home";
import { MixStop } from "./mix";
import { trackPage } from "./page";
import { ShortsRedirect } from "./shorts";

export function installStyleSheet(): void {
  const style = document.createElement("style");
  style.id = "pure-mobile-youtube";
  style.textContent = `${hiddenElementsStyleSheet()}\n\n${dimStyleSheet()}\n\n${landscapeStyleSheet()}`;
  // At document_start <head> does not exist yet; <html> accepts the
  // <style> element and the browser applies it all the same.
  document.documentElement.append(style);
}

export interface Controls {
  readonly autoplayBlocker: AutoplayBlocker;
  readonly playerControl: PlayerControl;
  readonly shortsRedirect: ShortsRedirect;
  readonly homeRedirect: HomeRedirect;
  readonly mixStop: MixStop;
}

export function applySettings(settings: Settings, controls?: Controls): void {
  for (const definition of settingDefinitions) {
    if (definition.kind === "switch") {
      document.documentElement.toggleAttribute(attributeName(definition.key), settings[definition.key]);
    }
  }
  controls?.autoplayBlocker.setEnabled(settings["disable-autoplay"]);
  controls?.mixStop.setEnabled(settings["disable-autoplay"]);
  controls?.shortsRedirect.setEnabled(settings["shorts-as-videos"]);
  controls?.homeRedirect.setEnabled(settings["start-on-subscriptions"]);
  controls?.playerControl.setOptions({
    disableCaptions: settings["disable-captions"],
    originalAudio: settings["original-audio"],
    stableVolume: settings["stable-volume"],
    playbackSpeed: settings["playback-speed"],
    quality: settings.quality,
  });
}

export function start(): void {
  const controls: Controls = {
    autoplayBlocker: new AutoplayBlocker(),
    playerControl: new PlayerControl(),
    shortsRedirect: new ShortsRedirect(),
    homeRedirect: new HomeRedirect(),
    mixStop: new MixStop(),
  };
  installStyleSheet();
  // Until the stored settings arrive, the page is hidden as by default, so
  // that the feed and the like do not show for a moment. The controls wait
  // for the stored settings: a Short is not redirected nor the autoplay
  // switched off against the user's choice.
  applySettings(defaultSettings());
  trackPage((pathname) => {
    controls.shortsRedirect.check(pathname);
    controls.homeRedirect.check(pathname);
  });
  trackPlayback();
  void loadSettings().then((settings) => applySettings(settings, controls));
  onSettingsChanged((settings) => applySettings(settings, controls));
  listenForDebugReport();
}
