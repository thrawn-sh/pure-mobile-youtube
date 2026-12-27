import { loadSettings, onSettingsChanged, type Settings } from "../shared/settings";

function applySettings(settings: Settings): void {
  // Each feature toggles a data attribute on <html>; the matching CSS rules
  // and DOM handlers follow once the features are decided.
  for (const [key, enabled] of Object.entries(settings)) {
    document.documentElement.toggleAttribute(`data-pure-mobile-youtube-${key}`, enabled);
  }
}

void loadSettings().then(applySettings);
onSettingsChanged(applySettings);
