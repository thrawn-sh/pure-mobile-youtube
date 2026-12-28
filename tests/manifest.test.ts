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

  // the date of the release: year.month.day, and a fourth number for a
  // further release on the same day; Firefox allows no leading zeros
  it("has the date of the release as its version", () => {
    const parts = /^(\d{4})\.([1-9]\d?)\.([1-9]\d?)(?:\.[1-9]\d*)?$/.exec(manifest.version);
    expect(parts, manifest.version).not.toBeNull();
    const [, year, month, day] = parts?.map(Number) ?? [];
    const date = new Date(Date.UTC(year ?? 0, (month ?? 0) - 1, day ?? 0));
    expect(date.getUTCMonth() + 1, "month").toBe(month);
    expect(date.getUTCDate(), "day").toBe(day);
  });

  it("is the only place of the version", () => {
    expect(JSON.parse(readFileSync("package.json", "utf8"))).not.toHaveProperty("version");
  });

  it("has an icon for the add-on manager and for the menu entry", () => {
    for (const icon of [...Object.values(manifest.icons), manifest.action.default_icon]) {
      expect(existsSync(`static/${icon}`), icon).toBe(true);
    }
  });
});
