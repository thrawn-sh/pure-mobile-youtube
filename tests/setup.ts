import { beforeEach, vi } from "vitest";
import { BrowserFake } from "./browser-fake";

beforeEach(() => {
  vi.stubGlobal("browser", new BrowserFake());
  // Content scripts and page share one scope in the tests.
  vi.stubGlobal("cloneInto", <T>(object: T): T => object);
  document.documentElement.innerHTML = "<head></head><body></body>";
  for (const name of document.documentElement.getAttributeNames()) {
    document.documentElement.removeAttribute(name);
  }
});
