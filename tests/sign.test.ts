import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { amoMetadata, approvalMilliseconds, approvalNotesFile, listingFile, signArguments } from "../scripts/sign.mjs";

const paths = { sourceArchive: "artifacts/x-source.zip", signedDirectory: "artifacts/signed-1", metadataFile: "/tmp/amo-metadata-1/metadata.json" };

const listing = JSON.parse(readFileSync(listingFile, "utf8")) as Record<string, unknown> & {
  default_locale: string;
  name: Record<string, string>;
  summary: Record<string, string>;
  description: Record<string, string>;
  categories: Record<string, string[]>;
  version: { license?: string; custom_license?: { name: Record<string, string>; text: Record<string, string> } };
};
const approvalNotes = readFileSync(approvalNotesFile, "utf8");
const manifest = JSON.parse(readFileSync("static/manifest.json", "utf8")) as {
  name: string;
  browser_specific_settings: Record<string, unknown>;
};

describe("signing on addons.mozilla.org", () => {
  it("submits dist/ with the source archive of the commit and its metadata and waits for the signed file", () => {
    const args = signArguments({ channel: "unlisted", ...paths });
    expect(args.slice(0, 2)).toEqual(["web-ext", "sign"]);
    const option = (name: string): string | undefined => args[args.indexOf(name) + 1];
    expect(option("--source-dir")).toBe("dist");
    expect(option("--upload-source-code")).toBe(paths.sourceArchive);
    expect(option("--amo-metadata")).toBe(paths.metadataFile);
    expect(option("--artifacts-dir")).toBe(paths.signedDirectory);
    expect(option("--channel")).toBe("unlisted");
    expect(option("--approval-timeout")).toBe(String(approvalMilliseconds));
  });

  it("accepts only the channels of addons.mozilla.org", () => {
    expect(signArguments({ channel: "listed", ...paths })).toContain("listed");
    expect(() => signArguments({ channel: "beta", ...paths })).toThrow(/unlisted or listed/);
    expect(() => amoMetadata({ channel: "beta", listing, approvalNotes })).toThrow(/unlisted or listed/);
  });
});

describe("metadata for addons.mozilla.org", () => {
  it("gives an unlisted version only the notes for the reviewers", () => {
    expect(amoMetadata({ channel: "unlisted", listing, approvalNotes })).toEqual({ version: { approval_notes: approvalNotes.trim() } });
  });

  it("gives a listed version the listing and the notes for the reviewers", () => {
    const metadata = amoMetadata({ channel: "listed", listing, approvalNotes });
    expect(metadata).toMatchObject({ name: listing.name, summary: listing.summary, categories: listing.categories });
    expect(metadata.version).toEqual({ ...listing.version, approval_notes: approvalNotes.trim() });
  });

  it("has what the first listed version needs: name, summary, licence and categories for each app", () => {
    const locale = listing.default_locale;
    expect(listing.name[locale]).toBe(manifest.name);
    expect(listing.summary[locale]?.length).toBeGreaterThan(0);
    expect(listing.description[locale]?.length).toBeGreaterThan(0);
    // either a licence of addons.mozilla.org or a custom one, not both
    expect(Boolean(listing.version.license) !== Boolean(listing.version.custom_license)).toBe(true);
    // the manifest makes the version compatible with Firefox and Firefox for Android
    expect(Object.keys(manifest.browser_specific_settings)).toEqual(["gecko", "gecko_android"]);
    expect(Object.keys(listing.categories).sort()).toEqual(["android", "firefox"]);
    for (const slugs of Object.values(listing.categories)) {
      expect(slugs.length).toBeGreaterThan(0);
      expect(slugs.length).toBeLessThanOrEqual(2);
    }
  });

  it("keeps the summary within the 250 characters of addons.mozilla.org", () => {
    for (const summary of Object.values(listing.summary)) {
      expect(summary.length).toBeLessThanOrEqual(250);
    }
  });
});
