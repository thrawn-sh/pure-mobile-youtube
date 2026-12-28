// Compares node and npm with the environment in which addons.mozilla.org
// rebuilds the source code of add-ons for review, as Mozilla documents it.
// Renovate follows the same line (renovate.json); this check notices when
// Mozilla words it differently and Renovate finds nothing any more. It
// needs the network, so it runs in CI and by hand, not in the git hooks.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const source =
  "https://raw.githubusercontent.com/mozilla/extension-workshop/master/src/content/documentation/publish/source-code-submission.md";
const page = "https://extensionworkshop.com/documentation/publish/source-code-submission/";

const response = await fetch(source);
if (!response.ok) {
  console.error(`cannot read Mozilla's documentation: HTTP ${response.status} for ${source}`);
  process.exit(1);
}
const documented = /^- Node (\d+\.\d+\.\d+) and npm (\d+\.\d+\.\d+)/m.exec(await response.text());
if (documented === null) {
  console.error(`the line "- Node <version> and npm <version>" is gone from ${page}; check the review environment there and update renovate.json`);
  process.exit(1);
}
const [, reviewNode, reviewNpm] = documented;

const pinnedNode = /^node = "([^"]+)"/m.exec(readFileSync("mise.toml", "utf8"))?.[1];
const npm = execFileSync("npm", ["--version"], { encoding: "utf8" }).trim();

const differences = [];
if (pinnedNode !== reviewNode) {
  differences.push(`mise.toml pins node ${pinnedNode}, addons.mozilla.org reviews with node ${reviewNode}`);
}
if (npm !== reviewNpm) {
  differences.push(`npm is ${npm}, addons.mozilla.org reviews with npm ${reviewNpm}`);
}
if (differences.length > 0) {
  console.error(`${differences.join("\n")}\nsee ${page}`);
  process.exit(1);
}
console.log(`node ${reviewNode} and npm ${reviewNpm}, as in the review environment of addons.mozilla.org`);
