import { describe, expect, it } from "vitest";
import { approvalMilliseconds, signArguments } from "../scripts/sign.mjs";

const paths = { sourceArchive: "artifacts/x-source.zip", signedDirectory: "artifacts/signed-1" };

describe("signing on addons.mozilla.org", () => {
  it("submits dist/ with the source archive of the commit and waits for the signed file", () => {
    const args = signArguments({ channel: "unlisted", ...paths });
    expect(args.slice(0, 2)).toEqual(["web-ext", "sign"]);
    const option = (name: string): string | undefined => args[args.indexOf(name) + 1];
    expect(option("--source-dir")).toBe("dist");
    expect(option("--upload-source-code")).toBe(paths.sourceArchive);
    expect(option("--artifacts-dir")).toBe(paths.signedDirectory);
    expect(option("--channel")).toBe("unlisted");
    expect(option("--approval-timeout")).toBe(String(approvalMilliseconds));
  });

  it("accepts only the channels of addons.mozilla.org", () => {
    expect(signArguments({ channel: "listed", ...paths })).toContain("listed");
    expect(() => signArguments({ channel: "beta", ...paths })).toThrow(/unlisted or listed/);
  });
});
