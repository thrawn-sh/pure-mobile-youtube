import { afterEach, describe, expect, it, vi } from "vitest";
import { buildInfo, versionOf } from "../scripts/build-info.mjs";

const at = (iso: string): number => Date.parse(iso) / 1000;

describe("version from the commit", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is the date of the commit and its number on that day", () => {
    const head = at("2026-12-28T09:00:00Z");
    const history = [head, at("2026-12-28T08:00:00Z"), at("2026-12-28T00:30:00Z"), at("2026-12-27T23:59:00Z")];
    expect(versionOf(head, history)).toBe("2026.12.28.3");
  });

  it("starts the number again on the next day, so that the version still rises", () => {
    const head = at("2027-01-05T10:00:00Z");
    expect(versionOf(head, [head, at("2026-12-31T22:00:00Z")])).toBe("2027.1.5.1");
  });

  it("goes by the date in UTC, wherever the commit was made", () => {
    // 00:30 in Berlin is still the day before in UTC
    const head = at("2026-12-28T00:30:00+01:00");
    expect(versionOf(head, [head])).toBe("2026.12.27.1");
  });

  it("is what the build of this commit uses", () => {
    expect(buildInfo().version).toMatch(/^\d{4}\.[1-9]\d?\.[1-9]\d?\.[1-9]\d*$/);
  });

  it("can be given for a build without git history", () => {
    vi.stubEnv("EXTENSION_VERSION", "2027.1.5.2");
    vi.stubEnv("SOURCE_DATE_EPOCH", "1800000000");
    expect(buildInfo()).toEqual({ version: "2027.1.5.2", epoch: 1800000000 });
  });

  it("refuses a version Firefox would not take", () => {
    vi.stubEnv("EXTENSION_VERSION", "2027.01.05.1");
    expect(() => buildInfo()).toThrow("without leading zeros");
  });
});
