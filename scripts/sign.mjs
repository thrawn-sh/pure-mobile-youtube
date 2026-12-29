// Submits the build of the commit to addons.mozilla.org for signing, with
// its source archive for the review, and waits for the signed package:
// artifacts/<package name>-<version>-signed.xpi. Run it after `mise run
// reproducible`, which leaves dist/ and the source archive of the commit.
// Every submission carries the notes for the reviewers
// (amo/approval-notes.txt); a listed one also the listing
// (amo/listing.json): name, summary, description, categories, homepage and
// licence, which it sets on addons.mozilla.org, over changes made there.
// The API key comes from WEB_EXT_API_KEY and WEB_EXT_API_SECRET
// (addons.mozilla.org, Developer Hub, Manage API Keys).
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildInfo } from "./build-info.mjs";

export const channels = ["unlisted", "listed"];
// signing takes minutes as a rule, up to 24 hours at worst; the submission
// stays when the wait ends, and the signed file is on addons.mozilla.org
export const approvalMilliseconds = 15 * 60 * 1000;

export const listingFile = "amo/listing.json";
export const approvalNotesFile = "amo/approval-notes.txt";

// The metadata for the API of addons.mozilla.org (web-ext sign
// --amo-metadata): the listing only for the listed channel, where the first
// version needs it; an unlisted add-on has no page in the catalogue.
export function amoMetadata({ channel, listing, approvalNotes }) {
  if (!channels.includes(channel)) {
    throw new Error(`the channel is ${channels.join(" or ")}, not ${channel}`);
  }
  const notes = { approval_notes: approvalNotes.trim() };
  if (channel === "unlisted") {
    return { version: notes };
  }
  return { ...listing, version: { ...listing.version, ...notes } };
}

export function signArguments({ channel, sourceArchive, signedDirectory, metadataFile }) {
  if (!channels.includes(channel)) {
    throw new Error(`the channel is ${channels.join(" or ")}, not ${channel}`);
  }
  return [
    "web-ext",
    "sign",
    "--source-dir",
    "dist",
    "--artifacts-dir",
    signedDirectory,
    "--channel",
    channel,
    "--upload-source-code",
    sourceArchive,
    "--amo-metadata",
    metadataFile,
    "--approval-timeout",
    String(approvalMilliseconds),
  ];
}

function main() {
  const channel = process.argv[2] || "unlisted";
  if (!channels.includes(channel)) {
    throw new Error(`the channel is ${channels.join(" or ")}, not ${channel}`);
  }
  const { version } = buildInfo();
  const packageName = JSON.parse(readFileSync("package.json", "utf8")).name;
  const sourceArchive = join("artifacts", `${packageName}-${version}-source.zip`);
  if (!existsSync("dist/manifest.json") || !existsSync(sourceArchive)) {
    throw new Error(`dist/ or ${sourceArchive} is missing: run \`mise run reproducible\` first`);
  }
  const built = JSON.parse(readFileSync("dist/manifest.json", "utf8")).version;
  if (built !== version) {
    throw new Error(`dist/ holds version ${built}, the commit is ${version}: run \`mise run reproducible\` again`);
  }
  if (!process.env.WEB_EXT_API_KEY || !process.env.WEB_EXT_API_SECRET) {
    throw new Error("WEB_EXT_API_KEY and WEB_EXT_API_SECRET are not set: the API key of addons.mozilla.org");
  }

  const metadata = amoMetadata({
    channel,
    listing: JSON.parse(readFileSync(listingFile, "utf8")),
    approvalNotes: readFileSync(approvalNotesFile, "utf8"),
  });
  const metadataDirectory = mkdtempSync(join(tmpdir(), "amo-metadata-"));
  const metadataFile = join(metadataDirectory, "metadata.json");
  writeFileSync(metadataFile, JSON.stringify(metadata));

  const signedDirectory = mkdtempSync(join("artifacts", "signed-"));
  try {
    const result = spawnSync("npx", signArguments({ channel, sourceArchive, signedDirectory, metadataFile }), { stdio: "inherit" });
    if (result.status !== 0) {
      throw new Error("web-ext sign failed (see above)");
    }
    const signed = readdirSync(signedDirectory).filter((name) => name.endsWith(".xpi"));
    if (signed.length !== 1) {
      throw new Error(`expected one signed .xpi from web-ext, found ${signed.length}`);
    }
    const output = join("artifacts", `${packageName}-${version}-signed.xpi`);
    renameSync(join(signedDirectory, signed[0]), output);
    console.log(`${output}: version ${version}, signed for the ${channel} channel`);
  } finally {
    rmSync(signedDirectory, { recursive: true, force: true });
    rmSync(metadataDirectory, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
