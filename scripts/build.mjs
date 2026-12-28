// Bundles every entry point into one classic script in dist/ (content scripts
// cannot be ES modules) and copies the static files. The output is not
// minified so that it stays readable for the addons.mozilla.org review.
import { cp, mkdir, rm } from "node:fs/promises";
import * as esbuild from "esbuild";

const watch = process.argv.includes("--watch");
const outputDirectory = "dist";

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
await cp("static", outputDirectory, { recursive: true });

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
