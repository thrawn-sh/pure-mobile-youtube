import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("static/manifest.json", "utf8")) as {
  host_permissions: string[];
  content_scripts: { matches: string[] }[];
};

describe("manifest", () => {
  it("runs on m.youtube.com over HTTPS only", () => {
    const patterns = [...manifest.host_permissions, ...manifest.content_scripts.flatMap((script) => script.matches)];
    expect(new Set(patterns)).toEqual(new Set(["https://m.youtube.com/*"]));
  });
});
