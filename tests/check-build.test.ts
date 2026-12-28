import { describe, expect, it } from "vitest";
import { buildVerdict, type Task } from "../scripts/check-build.mjs";

const sha = "8116a221283044143788bb7d56a5cc8d42f52e34";
const task = (overrides: Partial<Task>): Task => ({
  workflow_id: "build.yml",
  head_sha: sha,
  run_number: 1,
  status: "success",
  url: "https://example.org/actions/runs/1",
  ...overrides,
});

describe("release only after a successful build", () => {
  it("lets the release through when the build of the commit succeeded", () => {
    expect(buildVerdict([task({})], sha).ok).toBe(true);
  });

  it("stops it when the commit was not built", () => {
    const verdict = buildVerdict([task({ head_sha: "0".repeat(40) }), task({ workflow_id: "release.yml" })], sha);
    expect(verdict).toEqual({ ok: false, reason: expect.stringMatching(/no build of 8116a22/) });
  });

  it("stops it when the build failed or still runs", () => {
    expect(buildVerdict([task({ status: "failure" })], sha).ok).toBe(false);
    expect(buildVerdict([task({ status: "running" })], sha).reason).toMatch(/is running/);
  });

  it("goes by the latest build of the commit, with all of its jobs", () => {
    expect(buildVerdict([task({ run_number: 2, status: "failure" }), task({ run_number: 1 })], sha).ok).toBe(false);
    expect(buildVerdict([task({ run_number: 2 }), task({ run_number: 1, status: "failure" })], sha).ok).toBe(true);
    expect(buildVerdict([task({ run_number: 2 }), task({ run_number: 2, status: "skipped" })], sha).ok).toBe(false);
  });
});
