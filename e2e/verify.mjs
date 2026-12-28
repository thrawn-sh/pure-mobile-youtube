// Checks the extension against the live m.youtube.com. With
// --without-extension the same checks run against the plain site and are
// expected to fail, which shows that each check can tell the difference.
import { mobileViewport } from "./browser.mjs";
import { openSession, openTestVideo, origin, playerState, testVideo, wait } from "./session.mjs";

const withExtension = !process.argv.includes("--without-extension");
const { browser, page } = await openSession({ withExtension });
const results = [];
const check = (name, passed, detail = "") => results.push({ name, passed, detail });

// The autoplay switch of the player: m.youtube.com renders it late, at times
// only once the controls of the player were shown. Waits for it, and taps the
// player once (as a user would to see the switch) where it does not come.
async function autoplaySwitch(page) {
  const pressed = () => page.evaluate(() => document.querySelector("player-autonav-toggle button")?.getAttribute("aria-pressed") ?? null);
  for (const tapped of [false, true]) {
    if (tapped) {
      // left of the middle: not on the play button in the centre
      const point = await page.evaluate(() => {
        const box = document.querySelector(".html5-video-player").getBoundingClientRect();
        return { x: box.x + box.width / 4, y: box.y + box.height / 2 };
      });
      await page.mouse.click(point.x, point.y);
    }
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const value = await pressed();
      if (value !== null) {
        return { value, detail: `aria-pressed=${value}${tapped ? ", after a tap on the player" : ""}` };
      }
      await wait(500);
    }
  }
  return { value: "missing", detail: "no switch, even after a tap on the player" };
}
const visibleCount = (selector) =>
  page.evaluate((selector) => [...document.querySelectorAll(selector)].filter((element) => element.getClientRects().length > 0 && getComputedStyle(element).display !== "none").length, selector);

try {
  // the home page opens the subscriptions (empty without login)
  const startPath = new URL(page.url()).pathname;
  check("home: opens the subscriptions", startPath === "/feed/subscriptions", startPath);
  check("home: top bar visible", (await visibleCount("ytm-mobile-topbar-renderer")) > 0);

  // search results, first page
  await page.goto(`${origin}/results?search_query=katzen`, { waitUntil: "load", timeout: 60000 });
  await wait(4000);
  check("search: Shorts hidden", (await visibleCount("ytm-shorts-lockup-view-model")) === 0, `${await page.evaluate(() => document.querySelectorAll("ytm-shorts-lockup-view-model").length)} in the page`);
  check("search: videos visible", (await visibleCount("ytm-video-with-context-renderer")) > 0);
  check("navigation: Shorts tab hidden", (await visibleCount("ytm-pivot-bar-item-renderer:has(.pivot-shorts, .pivot-bar-fallback-item.shorts)")) === 0);

  // scrolling to the end of the results loads no further page
  const resultCount = () => page.evaluate(() => document.querySelectorAll("ytm-search ytm-video-with-context-renderer").length);
  const firstPage = await resultCount();
  for (let round = 0; round < 3; round += 1) {
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await wait(2500);
  }
  const afterScrolling = await resultCount();
  check("search: no further page when scrolling", afterScrolling === firstPage, `${firstPage} results, ${afterScrolling} after scrolling`);

  // the home tab navigates within the page, without loading it; it leads to
  // the subscriptions as well
  await page.evaluate(() => scrollTo(0, 0));
  await page.click("ytm-pivot-bar-item-renderer :is(.pivot-w2w, .pivot-bar-fallback-item.w2w)");
  let homeTabPath = "";
  for (let attempt = 0; attempt < 20 && homeTabPath !== "/feed/subscriptions"; attempt += 1) {
    await wait(500);
    homeTabPath = new URL(page.url()).pathname;
  }
  check("navigation: home tab opens the subscriptions", homeTabPath === "/feed/subscriptions", homeTabPath);
  await page.goto(`${origin}/results?search_query=katzen`, { waitUntil: "load", timeout: 60000 });
  await wait(4000);

  // a Short from the search results opens in the normal player
  const shortPath = await page.evaluate(() => document.querySelector('a[href^="/shorts/"]')?.getAttribute("href") ?? null);
  if (shortPath === null) {
    check("shorts: open as normal videos", false, "no Short in the search results");
  } else {
    const shortId = shortPath.split("/")[2]?.slice(0, 11);
    await page.goto(`${origin}${shortPath}`, { waitUntil: "load", timeout: 60000 });
    // the redirect follows once the settings are read, which once took
    // longer than 3 s
    for (let attempt = 0; attempt < 20 && !page.url().includes("/watch"); attempt += 1) {
      await wait(500);
    }
    const landed = page.url().replace(origin, "");
    check("shorts: open as normal videos", landed === `/watch?v=${shortId}`, landed.replace(shortId, "<id>"));
  }

  // stable volume switched off as the player's own menu stores it, so that
  // the check can tell the extension from YouTube's default (on)
  await page.evaluate(() => {
    const now = Date.now();
    localStorage.setItem("yt-player-drc-pref", JSON.stringify({ data: "0", expiration: now + 31536e6, creation: now }));
  });

  // watch page, after the ad
  const { adSeen } = await openTestVideo(page);
  await wait(4000);
  const state = await page.evaluate(() => ({
    captionLanguage: document.querySelector(".html5-video-player").getOption("captions", "track")?.languageCode ?? null,
    stableVolume: document.querySelector(".html5-video-player").getDrcUserPreference?.() ?? "missing",
  }));
  check("watch: subtitles off", state.captionLanguage === null, `track ${state.captionLanguage}`);
  check("watch: stable volume on", state.stableVolume === 1, `getDrcUserPreference() ${JSON.stringify(state.stableVolume)}`);
  check("watch: related videos hidden", (await visibleCount('ytm-item-section-renderer[section-identifier="related-items"] ytm-video-with-context-renderer')) === 0);
  check("watch: comments teaser hidden", (await visibleCount("comments-entry-point-teaser-view-model")) === 0);
  check("watch: comments box hidden", (await visibleCount("yt-video-metadata-carousel-view-model")) === 0);
  for (const button of ["like-button-view-model", "dislike-button-view-model"]) {
    check(`watch: ${button} hidden`, (await visibleCount(`yt-compactify-video-action-bar-view-model ${button}`)) === 0);
  }
  check(
    "watch: number of likes hidden",
    (await visibleCount("yt-video-subtitle-view-model .ytVideoSubtitleViewModelBoldSubstring + .ytVideoSubtitleViewModelSubstring")) === 0,
    await page.evaluate(() => document.querySelector("yt-video-subtitle-view-model")?.innerText.replace(/\s+/g, " ") ?? "no subtitle"),
  );
  check("watch: subscribe button visible", (await visibleCount("yt-compactify-video-action-bar-view-model yt-subscribe-button-view-model")) > 0);
  // the action bar hides its buttons with opacity until it has measured them
  const actionButtonsOpacity = await page.evaluate(() => {
    const buttons = document.querySelector(".ytCompactifyVideoActionBarViewModelActionButtons");
    return buttons === null ? "missing" : getComputedStyle(buttons).opacity;
  });
  check(
    "watch: share button visible",
    (await visibleCount(".ytCompactifyVideoActionBarViewModelActionButtons > button-view-model")) > 0 && actionButtonsOpacity === "1",
    `opacity ${actionButtonsOpacity}`,
  );
  if (process.env.E2E_SCREENSHOT) {
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: process.env.E2E_SCREENSHOT });
  }
  check("watch: open app button hidden", (await visibleCount(".mobile-topbar-header-sign-in-button")) === 0);
  check("watch: video metadata visible", (await visibleCount("ytm-slim-video-metadata-section-renderer")) > 0);
  // after the checks of the page: the tap it may take shows the player's
  // controls over it
  const autoplay = await autoplaySwitch(page);
  check("watch: autoplay off", autoplay.value === "false", autoplay.detail);

  // the extension tells videos apart by the id the player reports
  const loadedVideo = await page.evaluate(() => document.querySelector(".html5-video-player").getVideoData?.()?.video_id ?? "missing");
  check("player: getVideoData reports the video", loadedVideo === testVideo, loadedVideo === testVideo ? "" : loadedVideo);

  // the speed setting defaults to 1x and then changes nothing; this checks
  // that the player method it relies on works on m.youtube.com
  const speed = await page.evaluate(async () => {
    const player = document.querySelector(".html5-video-player");
    const video = document.querySelector(".html5-video-player video");
    if (typeof player.setPlaybackRate !== "function") return "missing";
    player.setPlaybackRate(1.5);
    await new Promise((resolve) => setTimeout(resolve, 500));
    const result = `player ${player.getPlaybackRate()}, video ${video.playbackRate}`;
    player.setPlaybackRate(1);
    return result;
  });
  check("player: setPlaybackRate sets the speed", speed === "player 1.5, video 1.5", speed);

  // the quality defaults to Auto: the player picks it, as without the
  // extension (360p here)
  const quality = await page.evaluate(() => {
    const player = document.querySelector(".html5-video-player");
    return { current: player.getPlaybackQuality?.(), available: [...(player.getAvailableQualityLevels?.() ?? [])].join(",") };
  });
  check("watch: quality left to the player", quality.current !== "tiny", `${quality.current} of ${quality.available}`);

  // turned sideways: the video fills the screen, nothing else shows
  await page.setViewport({ width: mobileViewport.height, height: mobileViewport.width });
  await wait(2000);
  const sideways = await page.evaluate(() => {
    const rect = (element) => {
      const box = element?.getBoundingClientRect();
      return box === undefined ? null : { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
    };
    const container = document.querySelector("#player-container-id");
    const covered = [[20, 20], [innerWidth - 20, 20], [20, innerHeight - 20], [innerWidth - 20, innerHeight - 20]].every(([x, y]) => container?.contains(document.elementFromPoint(x, y)));
    return { viewport: { width: innerWidth, height: innerHeight }, container: rect(container), video: rect(document.querySelector("video.html5-main-video")), covered };
  });
  if (process.env.E2E_SCREENSHOT) {
    await page.screenshot({ path: process.env.E2E_SCREENSHOT.replace(/\.png$/, "-sideways.png") });
  }
  const { viewport, container, video } = sideways;
  const fills = container?.x === 0 && container.y === 0 && container.width === viewport.width && container.height === viewport.height;
  const videoFits =
    video !== null && video.width > 0 && video.height > 0 && video.x >= 0 && video.y >= 0 && video.x + video.width <= viewport.width && video.y + video.height <= viewport.height && (video.width === viewport.width || video.height === viewport.height);
  check("sideways: player covers the screen", fills && sideways.covered, JSON.stringify(container));
  check("sideways: whole video visible, as large as fits", videoFits, JSON.stringify(video));
  // the player's menu opens in a bottom sheet outside the player container
  await page.mouse.click(Math.round(viewport.width / 2), Math.round(viewport.height / 4));
  await wait(700);
  await page.evaluate(() => document.querySelector(".player-settings-icon")?.click());
  await wait(1500);
  const menu = await page.evaluate(() => {
    const sheet = document.querySelector("bottom-sheet-container bottom-sheet-layout div, bottom-sheet-container .ytSpecBottomSheetLayoutHost");
    const box = sheet?.getBoundingClientRect();
    if (!box?.width) {
      return { onTop: false, detail: "menu did not open" };
    }
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + 30);
    return { onTop: top?.closest("bottom-sheet-container") !== null, detail: top?.tagName.toLowerCase() ?? "nothing" };
  });
  check("sideways: player menu above the video", menu.onTop, menu.detail);
  await page.setViewport(mobileViewport);

  // end of the video: without autoplay the page stays on this video. On a
  // freshly opened page: the menu above ignores Escape and, left open, keeps
  // the video paused; going back to close it reloads the video.
  await openTestVideo(page);
  await page.evaluate(() => {
    const video = document.querySelector(".html5-video-player video");
    video.currentTime = video.duration - 2;
    void video.play();
  });
  await wait(20000);
  const end = await page.evaluate(() => {
    const video = document.querySelector(".html5-video-player video");
    return { ended: video?.ended ?? false, at: video ? `${video.currentTime.toFixed(1)} of ${video.duration.toFixed(1)} s` : "no video" };
  });
  check("watch: the video reached its end", end.ended, end.at);
  const path = page.url().replace(origin, "");
  check("watch: no next video after the end", path.includes(testVideo), path);
  // the player offers replay at the end; its next video button would play a
  // recommended video
  check("watch: next video button hidden", (await visibleCount(".player-middle-controls-prev-next-button:not(.icon-disable)")) === 0);
  check("watch: replay button visible", (await visibleCount(".endscreen-replay-button")) > 0);
  if (process.env.E2E_SCREENSHOT) {
    await page.screenshot({ path: process.env.E2E_SCREENSHOT.replace(/\.png$/, "-end.png") });
  }

  // a mix: YouTube goes on to its next video whether autoplay is on or not;
  // the extension pauses the video shortly before its end
  await page.goto(`${origin}/watch?v=${testVideo}&list=RD${testVideo}`, { waitUntil: "load", timeout: 60000 });
  await wait(5000);
  await page.evaluate(() => document.querySelector(".html5-video-player").playVideo());
  for (let attempt = 0; attempt < 45; attempt += 1) {
    await wait(1000);
    const state = await playerState(page);
    if (!state.ad && state.time > 3) {
      break;
    }
  }
  await page.evaluate(() => {
    const video = document.querySelector(".html5-video-player video");
    video.currentTime = video.duration - 5;
    void video.play();
  });
  await wait(12000);
  const mix = await page.evaluate(() => {
    const video = document.querySelector(".html5-video-player video");
    return { search: location.search, left: Number.isFinite(video.duration) ? (video.duration - video.currentTime).toFixed(2) : "none" };
  });
  // the player shows its controls while paused
  check("mix: next video button visible", (await visibleCount(".player-middle-controls-prev-next-button:not(.icon-disable)")) > 0);
  check("mix: stops before the next video", new URLSearchParams(mix.search).get("v") === testVideo, `${mix.search.replaceAll(testVideo, "<id>")}, ${mix.left} s left`);
  console.log(`ad before the video: ${adSeen}`);
} catch (error) {
  // the checks so far still count, and the run fails
  check("run completed", false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close();
}

console.log(`m.youtube.com ${withExtension ? "with" : "without"} the extension, ${new Date().toISOString().slice(0, 10)}`);
for (const { name, passed, detail } of results) {
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
}
process.exitCode = withExtension && results.some(({ passed }) => !passed) ? 1 : 0;
