import { beforeEach, vi } from "vitest";
import { BrowserFake } from "./browser-fake";

beforeEach(() => {
  vi.stubGlobal("browser", new BrowserFake());
  document.documentElement.innerHTML = "<head></head><body></body>";
  for (const name of document.documentElement.getAttributeNames()) {
    document.documentElement.removeAttribute(name);
  }
});
