import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("static/manifest.json", "utf8")) as {
  host_permissions: string[];
  content_scripts: { matches: string[] }[];
  homepage_url: string;
  version: string;
  icons: Record<string, string>;
  action: { default_icon: string };
};

describe("manifest", () => {
  it("runs on m.youtube.com over HTTPS only", () => {
    const patterns = [...manifest.host_permissions, ...manifest.content_scripts.flatMap((script) => script.matches)];
    expect(new Set(patterns)).toEqual(new Set(["https://m.youtube.com/*"]));
  });

  it("points to the source code", () => {
    expect(manifest.homepage_url).toBe("https://code.shadowhunt.de/open-source/pure-mobile-youtube");
  });

  it("has the version of package.json", () => {
    const packageVersion = (JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version;
    expect(manifest.version).toBe(packageVersion);
  });

  it("has an icon for the add-on manager and for the menu entry", () => {
    for (const icon of [...Object.values(manifest.icons), manifest.action.default_icon]) {
      expect(existsSync(`static/${icon}`), icon).toBe(true);
    }
  });
});
