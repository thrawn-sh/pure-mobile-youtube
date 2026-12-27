// Captures the rendered DOM of m.youtube.com pages, without the extension,
// into tests/fixtures/. The captures are reduced to structure (see reduce())
// so that no names or texts of commenters and no content of YouTube end up
// in the repository.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { Window } from "happy-dom";
import { openSession, openTestVideo, origin, testChannel, wait } from "./session.mjs";

const fixtures = join(import.meta.dirname, "..", "tests", "fixtures");
const today = new Date().toISOString().slice(0, 10);

function linkKind(href) {
  if (href.startsWith("/watch")) return "/watch?v=video";
  if (href.startsWith("/shorts/")) return "/shorts/video";
  if (href.startsWith("/@") || href.startsWith("/channel/")) return "/@channel";
  return href === "/" ? "/" : "#";
}

async function reduce(html) {
  const window = new Window();
  const container = window.document.createElement("div");
  container.innerHTML = html;
  for (const element of container.querySelectorAll("script, style, link, meta, noscript, iframe, template")) element.remove();
  for (const svg of container.querySelectorAll("svg")) svg.replaceChildren();
  for (const element of container.querySelectorAll("*")) {
    for (const { name } of [...element.attributes]) {
      if (["style", "src", "srcset", "poster", "jsdata", "data-ved", "data-version"].includes(name) || name.startsWith("on")) {
        element.removeAttribute(name);
      } else if (["aria-label", "title", "alt", "content", "placeholder", "data-title"].includes(name)) {
        element.setAttribute(name, "text");
      } else if (name === "itemid") {
        element.setAttribute(name, "");
      } else if (name === "href") {
        element.setAttribute(name, linkKind(element.getAttribute(name)));
      }
    }
  }
  const walker = window.document.createTreeWalker(container, 0x84); // text and comment nodes
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (node.nodeType === 8) node.remove();
    else node.textContent = node.textContent.trim() === "" ? "" : "text";
  }
  const reduced = container.innerHTML.replace(/\n\s*\n/g, "\n");
  await window.happyDOM.close();
  return reduced;
}

const { browser, page } = await openSession({ withExtension: false });

async function capture(name, description) {
  const html = await page.evaluate(() => document.body.innerHTML);
  const header = `<!-- ${description}\n     Captured from m.youtube.com on ${today} by e2e/capture.mjs and reduced to\n     structure (see e2e/README.md). -->\n`;
  const reduced = await reduce(html);
  writeFileSync(join(fixtures, name), `${header}${reduced}\n`);
  console.log(`${name} ${Math.round(reduced.length / 1024)} KiB`);
}

try {
  await capture("home.html", "Home page (/), not logged in, without history.");

  await openTestVideo(page);
  await page.evaluate(() => document.querySelector(".html5-video-player").pauseVideo());
  await wait(1500);
  await capture("watch.html", "Watch page (/watch?v=...) after the ad, video paused.");

  await page.evaluate(() => document.querySelector("comments-entry-point-teaser-view-model")?.click());
  await wait(4000);
  await capture("watch-comments.html", "Watch page with the comments panel open.");

  await page.goto(`${origin}/${testChannel}/videos`, { waitUntil: "load", timeout: 60000 });
  await wait(5000);
  await capture("channel.html", "Channel page (/@channel/videos).");
} finally {
  await browser.close();
}
