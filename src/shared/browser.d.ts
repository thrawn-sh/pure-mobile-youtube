// Firefox provides the WebExtension API as the global `browser`; the
// polyfill package is used for its types only and is never bundled.
import type Browser from "webextension-polyfill";

declare global {
  const browser: Browser.Browser;
}
