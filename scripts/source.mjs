// Packs the sources of the commit into
// artifacts/<package name>-<version>-source.zip, for the review on
// addons.mozilla.org, whose reviewers rebuild the .xpi from it. The archive
// has no git history, so it carries the version and the time of the commit
// in build-info.json (build-info.mjs reads it); built from it, the .xpi is
// the same, byte for byte. Uncommitted changes are not in it.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildInfo, buildInfoFile } from "./build-info.mjs";

const { epoch, version } = buildInfo();
const packageName = JSON.parse(readFileSync("package.json", "utf8")).name;
const directory = mkdtempSync(join(tmpdir(), "source-"));
try {
  writeFileSync(join(directory, buildInfoFile), `${JSON.stringify({ version, epoch }, null, 2)}\n`);
  mkdirSync("artifacts", { recursive: true });
  const output = join("artifacts", `${packageName}-${version}-source.zip`);
  execFileSync("git", ["archive", "--format=zip", `--add-file=${join(directory, buildInfoFile)}`, "-o", output, "HEAD"]);
  console.log(`${output}: the sources of ${execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim()}, version ${version}`);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
