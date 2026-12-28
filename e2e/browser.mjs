// Starts Firefox headless with the extension from dist/ and a Firefox for
// Android user agent and viewport, so that YouTube serves m.youtube.com as
// it does on a phone.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const cache = join(import.meta.dirname, ".cache");
export const extensionDirectory = join(import.meta.dirname, "..", "dist");
export const mobileUserAgent = "Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0";
export const mobileViewport = { width: 412, height: 915 };

function firefoxDirectory() {
  const base = join(cache, "browsers", "firefox");
  const builds = existsSync(base) ? readdirSync(base).sort() : [];
  const build = builds.at(-1);
  if (build === undefined) {
    throw new Error("no Firefox in e2e/.cache, run e2e/setup.sh first");
  }
  return join(base, build, "firefox");
}

function environment(directory) {
  const sysroot = join(cache, "sysroot");
  if (!existsSync(sysroot)) {
    return process.env;
  }
  return {
    ...process.env,
    LD_LIBRARY_PATH: [directory, join(sysroot, "usr/lib/x86_64-linux-gnu"), join(sysroot, "lib/x86_64-linux-gnu")].join(":"),
    FONTCONFIG_FILE: join(cache, "fonts", "fonts.conf"),
    // Firefox's sandbox needs chroot, which a container without privileges
    // does not allow. Only in that setup is the sandbox switched off; the
    // browser loads nothing but m.youtube.com.
    MOZ_DISABLE_CONTENT_SANDBOX: "1",
    MOZ_DISABLE_RDD_SANDBOX: "1",
    MOZ_DISABLE_GMP_SANDBOX: "1",
    MOZ_DISABLE_SOCKET_PROCESS_SANDBOX: "1",
    MOZ_DISABLE_UTILITY_SANDBOX: "1",
  };
}

export async function launch({ withExtension = true } = {}) {
  const directory = firefoxDirectory();
  const browser = await puppeteer.launch({
    browser: "firefox",
    executablePath: join(directory, "firefox"),
    headless: true,
    dumpio: process.env.DUMPIO === "1",
    env: environment(directory),
    extraPrefsFirefox: {
      "general.useragent.override": mobileUserAgent,
      "intl.accept_languages": "de-DE,de",
      "media.autoplay.default": 0,
      "media.autoplay.blocking_policy": 0,
      // a touch screen as the only pointer, as on a phone: (pointer: coarse)
      "ui.primaryPointerCapabilities": 1,
      "ui.allPointerCapabilities": 1,
    },
    defaultViewport: null,
    args: [`--width=${mobileViewport.width}`, `--height=${mobileViewport.height}`],
  });
  if (withExtension) {
    await browser.installExtension(extensionDirectory);
  }
  // other extensions next to it, to check that they get along:
  // OTHER_EXTENSIONS=/path/to/ublock-origin.xpi (several separated by ":")
  for (const path of (process.env.OTHER_EXTENSIONS ?? "").split(":").filter(Boolean)) {
    await browser.installExtension(path);
  }
  return browser;
}
