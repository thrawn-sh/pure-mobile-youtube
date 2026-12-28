import { launch, mobileViewport } from "./browser.mjs";

export const origin = "https://m.youtube.com";
// A video that plays without login from data center addresses, has an ad
// before it, subtitles that YouTube switches on by itself for a German
// browser, comments, and related videos.
export const testVideo = "dQw4w9WgXcQ";
export const testChannel = "@RickAstleyYT";

// Fixed waits instead of conditions where m.youtube.com gives no signal that
// it finished rendering.
export const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// Opens the home page and declines the cookie consent (EU), which YouTube
// shows on the first visit: as an overlay on the home page, or as a page of
// its own (consent.youtube.com) on the subscriptions, where the extension
// sends the home page.
export async function openSession({ withExtension = true } = {}) {
  const browser = await launch({ withExtension });
  const page = await browser.newPage();
  await page.setViewport(mobileViewport);
  await page.goto(`${origin}/`, { waitUntil: "load", timeout: 60000 });
  await wait(3000);
  const declined = await page.evaluate(() => {
    const buttons = location.hostname === "consent.youtube.com" ? "form button" : "ytm-consent-bump-v2-renderer button";
    const button = [...document.querySelectorAll(buttons)].find((candidate) => candidate.textContent.trim() === "Alle ablehnen");
    button?.click();
    return button !== undefined;
  });
  if (declined) {
    await wait(3000);
  }
  return { browser, page };
}

export function playerState(page) {
  return page.evaluate(() => {
    const player = document.querySelector(".html5-video-player");
    return {
      ad: player?.classList.contains("ad-showing") ?? false,
      time: document.querySelector(".html5-video-player video")?.currentTime ?? 0,
      playability: player?.getPlayerResponse?.()?.playabilityStatus?.status,
    };
  });
}

// Opens the test video, starts it (m.youtube.com waits for a tap) and waits
// until the ad before it is over and the video itself plays.
export async function openTestVideo(page) {
  await page.goto(`${origin}/watch?v=${testVideo}`, { waitUntil: "load", timeout: 60000 });
  await wait(5000);
  const { playability } = await playerState(page);
  if (playability !== "OK") {
    throw new Error(`YouTube refuses to play the test video: ${playability} (usually the bot check for this address)`);
  }
  // page.evaluate runs in the page, where the player element carries the
  // player API directly (the extension needs wrappedJSObject for it)
  await page.evaluate(() => document.querySelector(".html5-video-player").playVideo());
  let adSeen = false;
  for (let attempt = 0; attempt < 45; attempt += 1) {
    await wait(1000);
    const state = await playerState(page);
    adSeen ||= state.ad;
    if (!state.ad && state.time > 3) {
      break;
    }
  }
  return { adSeen };
}
