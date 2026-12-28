// The version of the extension and the time its files are dated to, both
// taken from the commit that is built, so that nobody sets a version by
// hand and the same commit gives the same .xpi:
// - version: the date of the commit in UTC and the number of the commit on
//   that day, year.month.day.number (2026.12.28.5), without leading zeros,
//   which Firefox does not allow; it rises with every commit
// - time: the time of the commit
// Without git history (the source archive for the review on
// addons.mozilla.org), both come from build-info.json, which
// `mise run source` puts into that archive. EXTENSION_VERSION and
// SOURCE_DATE_EPOCH override them.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

export const buildInfoFile = "build-info.json";
const versionFormat = /^\d{4}\.[1-9]\d?\.[1-9]\d?\.[1-9]\d*$/;

function utcDay(epoch) {
  const date = new Date(epoch * 1000);
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
}

// headEpoch: the time of the commit built; historyEpochs: the times of it
// and of all commits before it
export function versionOf(headEpoch, historyEpochs) {
  const day = utcDay(headEpoch).join(".");
  const number = historyEpochs.filter((epoch) => utcDay(epoch).join(".") === day).length;
  return `${day}.${Math.max(number, 1)}`;
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function fromGit() {
  let shallow;
  try {
    shallow = git("rev-parse", "--is-shallow-repository");
  } catch {
    return undefined; // no git repository
  }
  if (shallow === "true") {
    throw new Error("the git history is shallow, so the commits of the day cannot be counted: fetch the full history");
  }
  const epochs = git("log", "--format=%ct", "HEAD").split("\n").map(Number);
  const [head] = epochs;
  return { epoch: head, version: versionOf(head, epochs) };
}

function fromFile() {
  return existsSync(buildInfoFile) ? JSON.parse(readFileSync(buildInfoFile, "utf8")) : undefined;
}

export function buildInfo() {
  const found = fromFile() ?? fromGit();
  const epochText = process.env.SOURCE_DATE_EPOCH || String(found?.epoch ?? "");
  const version = process.env.EXTENSION_VERSION || found?.version;
  if (!/^\d+$/.test(epochText) || version === undefined) {
    throw new Error(`no git history and no ${buildInfoFile}: set SOURCE_DATE_EPOCH (seconds) and EXTENSION_VERSION`);
  }
  if (!versionFormat.test(version)) {
    throw new Error(`the version is not year.month.day.number without leading zeros: ${version}`);
  }
  return { epoch: Number(epochText), version };
}
