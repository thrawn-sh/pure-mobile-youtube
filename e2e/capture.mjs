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
// --only=search.html,watch-endscreen.html writes only these fixtures; the
// pages are loaded all the same, since later steps build on earlier ones
const only = process.argv.find((argument) => argument.startsWith("--only="))?.slice("--only=".length).split(",");

function linkKind(href) {
  if (href.startsWith("/watch")) return "/watch?v=video";
  if (href.startsWith("/shorts/")) return "/shorts/video";
  if (href.startsWith("/@") || href.startsWith("/channel/")) return "/@channel";
  if (href.startsWith("intent:")) return "intent://app";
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
  if (only !== undefined && !only.includes(name)) {
    return;
  }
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

  // the end of the video with autoplay on: the countdown to the next video
  await page.evaluate(() => {
    const player = document.querySelector(".html5-video-player");
    player.seekTo(player.getDuration() - 1, true);
    player.playVideo();
  });
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (await page.evaluate(() => document.querySelector("player-endscreen .ytwPlayerEndscreenCountdownNumber") !== null)) break;
    await wait(500);
  }
  await wait(1000);
  await capture("watch-endscreen.html", "Watch page at the end of the video, countdown to the next video.");
  await page.evaluate(() => document.querySelector("player-endscreen ytm-button-renderer.icon-remove button")?.click());
  await wait(1000);

  await page.evaluate(() => document.querySelector("comments-entry-point-teaser-view-model")?.click());
  await wait(4000);
  await capture("watch-comments.html", "Watch page with the comments panel open.");

  await page.goto(`${origin}/${testChannel}/videos`, { waitUntil: "load", timeout: 60000 });
  await wait(5000);
  await capture("channel.html", "Channel page (/@channel/videos).");

  await page.goto(`${origin}/results?search_query=katzen`, { waitUntil: "load", timeout: 60000 });
  await wait(4000);
  await capture("search.html", "Search results (/results?search_query=katzen), first page.");
} finally {
  await browser.close();
}
