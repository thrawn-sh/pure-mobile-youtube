// Packs dist/ into artifacts/<package name>-<version>.xpi so that the same commit
// gives the same file, byte for byte, on any machine:
// - files in sorted order, permissions 0644, no directory entries
// - every file dated to SOURCE_DATE_EPOCH, or else to the time of the last
//   commit
// - compressed by fflate (pure JavaScript, pinned in package-lock.json),
//   independent of the zlib of the system
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { zipSync } from "fflate";

// Zip stores local date and time without a zone; UTC makes it the same
// everywhere. Set before any Date is created.
process.env.TZ = "UTC";

const sourceDirectory = "dist";
const outputDirectory = "artifacts";

function sourceDateEpoch() {
  const fromEnvironment = process.env.SOURCE_DATE_EPOCH;
  if (fromEnvironment !== undefined && fromEnvironment !== "") {
    if (!/^\d+$/.test(fromEnvironment)) {
      throw new Error(`SOURCE_DATE_EPOCH is not a number of seconds: ${fromEnvironment}`);
    }
    return Number(fromEnvironment);
  }
  try {
    return Number(execFileSync("git", ["log", "-1", "--format=%ct"], { encoding: "utf8" }).trim());
  } catch {
    throw new Error("no git history: set SOURCE_DATE_EPOCH to the build time in seconds");
  }
}

function filesBelow(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...filesBelow(path));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }
  return files;
}

const manifest = JSON.parse(readFileSync(join(sourceDirectory, "manifest.json"), "utf8"));
// the name of package.json: the name in the manifest is the display name,
// with spaces
const packageName = JSON.parse(readFileSync("package.json", "utf8")).name;
const epoch = sourceDateEpoch();
// zip dates start in 1980 and count in steps of two seconds
const modified = new Date(Math.max(epoch, 315532800) * 1000);

const paths = filesBelow(sourceDirectory)
  .map((path) => relative(sourceDirectory, path).split(sep).join("/"))
  .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
const entries = {};
for (const path of paths) {
  entries[path] = [readFileSync(join(sourceDirectory, path)), { mtime: modified, os: 3, attrs: 0o100644 << 16 }];
}
const archive = zipSync(entries, { level: 9 });

mkdirSync(outputDirectory, { recursive: true });
const output = join(outputDirectory, `${packageName}-${manifest.version}.xpi`);
writeFileSync(output, archive);
console.log(`${output}: ${paths.length} files, dated ${modified.toISOString()}`);
