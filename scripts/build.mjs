// Bundles every entry point into one classic script in dist/ (content scripts
// cannot be ES modules) and copies the static files. The output is not
// minified so that it stays readable for the addons.mozilla.org review.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import * as esbuild from "esbuild";
import { buildInfo } from "./build-info.mjs";

const watch = process.argv.includes("--watch");
const outputDirectory = "dist";

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
await cp("static", outputDirectory, { recursive: true });

// the version comes from the commit (build-info.mjs), right after the name
const manifestPath = `${outputDirectory}/manifest.json`;
const { name, ...rest } = JSON.parse(await readFile(manifestPath, "utf8"));
await writeFile(manifestPath, `${JSON.stringify({ manifest_version: rest.manifest_version, name, version: buildInfo().version, ...rest }, null, 2)}\n`);

const options = {
  entryPoints: {
    background: "src/background/main.ts",
    content: "src/content/main.ts",
    options: "src/options/main.ts",
  },
  outdir: outputDirectory,
  bundle: true,
  format: "iife",
  target: "firefox142",
  minify: false,
  sourcemap: watch ? "inline" : false,
  legalComments: "inline",
  logLevel: "info",
};

if (watch) {
  const context = await esbuild.context(options);
  await context.watch();
} else {
  await esbuild.build(options);
}
