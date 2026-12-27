// Firefox provides the WebExtension API as the global `browser`; the
// polyfill package is used for its types only and is never bundled.
import type Browser from "webextension-polyfill";

declare global {
  const browser: Browser.Browser;

  // Firefox content scripts: copies an object into the page's scope, so
  // that page code (the player) can read it.
  function cloneInto<T>(object: T, targetScope: object): T;

  interface Element {
    // Firefox content scripts: the element as the page's own scripts see
    // it, including properties they added, such as the player API.
    readonly wrappedJSObject?: unknown;
  }
}
