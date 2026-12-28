import { loadSettings, settingDefinitions } from "../shared/settings";
import { attributeName, hiddenElements } from "./hidden-elements";
import { pageAttributeName, pageType } from "./page";

// A report of what the extension sees on the open page, saved as a file when
// the user picks the extension in Firefox's menu, for finding out why
// something does not work. The page's markup is reduced to its structure as
// in the test fixtures (e2e/capture.mjs): no texts, titles, names or links of
// the user or of YouTube. What remains of the user is the id of the open
// video.

export const debugReportMessage = "pure-mobile-youtube-debug-report";

const removedElements = "script, style, link, meta, noscript, iframe, template";
const removedAttributes = new Set(["style", "src", "srcset", "poster", "jsdata", "data-ved", "data-version"]);
const textAttributes = new Set(["aria-label", "title", "alt", "content", "placeholder", "data-title", "value"]);

function linkKind(href: string): string {
  if (href.startsWith("/watch")) return "/watch?v=video";
  if (href.startsWith("/shorts/")) return "/shorts/video";
  if (href.startsWith("/@") || href.startsWith("/channel/")) return "/@channel";
  if (href.startsWith("intent:")) return "intent://app";
  return href === "/" ? "/" : "#";
}

// The markup of the element, with the same reduction as the test fixtures.
export function reducedMarkup(root: Element): string {
  const copy = root.cloneNode(true) as Element;
  for (const element of copy.querySelectorAll(removedElements)) {
    element.remove();
  }
  for (const svg of copy.querySelectorAll("svg")) {
    svg.replaceChildren();
  }
  for (const element of copy.querySelectorAll("*")) {
    for (const { name } of [...element.attributes]) {
      if (removedAttributes.has(name) || name.startsWith("on")) {
        element.removeAttribute(name);
      } else if (textAttributes.has(name)) {
        element.setAttribute(name, "text");
      } else if (name === "itemid") {
        element.setAttribute(name, "");
      } else if (name === "href") {
        element.setAttribute(name, linkKind(element.getAttribute(name) ?? ""));
      }
    }
  }
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_COMMENT);
  const nodes: Node[] = [];
  while (walker.nextNode()) {
    nodes.push(walker.currentNode);
  }
  for (const node of nodes) {
    if (node.nodeType === Node.COMMENT_NODE) {
      node.parentNode?.removeChild(node);
    } else {
      node.textContent = node.textContent?.trim() === "" ? "" : "text";
    }
  }
  return copy.innerHTML.replace(/\n\s*\n/g, "\n");
}

function isVisible(element: Element): boolean {
  return element.getClientRects().length > 0 && getComputedStyle(element).display !== "none";
}

// The id of the open video, and nothing else of the address: a search
// address would carry what the user searched for.
function openVideoId(): string | null {
  const shortId = /^\/shorts\/([A-Za-z0-9_-]{11})/.exec(location.pathname)?.[1];
  return shortId ?? new URLSearchParams(location.search).get("v");
}

type PlayerApi = Record<string, ((...args: unknown[]) => unknown) | undefined>;

function ask(api: PlayerApi, method: string, ...args: unknown[]): unknown {
  try {
    const value = api[method]?.(...args);
    // a plain copy of what the page returned
    return value === undefined ? "missing" : (JSON.parse(JSON.stringify(value)) as unknown);
  } catch (error) {
    return `error: ${String(error)}`;
  }
}

function playerState(): object | null {
  const player = document.querySelector(".html5-video-player");
  const video = document.querySelector<HTMLVideoElement>(".html5-video-player video");
  if (player === null) {
    return null;
  }
  const api = (typeof player.wrappedJSObject === "object" && player.wrappedJSObject !== null ? player.wrappedJSObject : player) as PlayerApi;
  const videoData = ask(api, "getVideoData") as { video_id?: unknown } | string;
  const captions = ask(api, "getOption", "captions", "track") as { languageCode?: unknown; kind?: unknown } | string;
  const audioTrack = ask(api, "getAudioTrack") as { id?: unknown } | string;
  return {
    classes: [...player.classList].filter((name) => /^(ad-|playing-mode|paused-mode|ended-mode|unstarted-mode)/.test(name)),
    loadedVideoId: typeof videoData === "object" ? (videoData?.video_id ?? null) : videoData,
    quality: ask(api, "getPlaybackQuality"),
    availableQualities: ask(api, "getAvailableQualityLevels"),
    playbackRate: ask(api, "getPlaybackRate"),
    stableVolume: ask(api, "getDrcUserPreference"),
    captions: typeof captions === "object" ? { languageCode: captions?.languageCode ?? null, kind: captions?.kind ?? null } : captions,
    audioTrack: typeof audioTrack === "object" ? (audioTrack?.id ?? null) : audioTrack,
    video:
      video === null
        ? null
        : { currentTime: video.currentTime, duration: video.duration, paused: video.paused, playbackRate: video.playbackRate, ended: video.ended },
  };
}

export async function buildDebugReport(): Promise<object> {
  const html = document.documentElement;
  const settings = await loadSettings();
  let stored: Record<string, unknown> | string;
  try {
    stored = await browser.storage.local.get(null);
  } catch (error) {
    stored = `error: ${String(error)}`;
  }
  const hidden: Record<string, object[]> = {};
  for (const [key, elements] of Object.entries(hiddenElements)) {
    hidden[key] = elements.map(({ selector, page }) => {
      let matched: Element[] = [];
      try {
        matched = [...document.querySelectorAll(selector)];
      } catch (error) {
        return { selector, page, error: String(error) };
      }
      return { selector, page, matched: matched.length, visible: matched.filter(isVisible).length };
    });
  }
  const switchAttributes: Record<string, boolean> = {};
  for (const definition of settingDefinitions) {
    if (definition.kind === "switch") {
      switchAttributes[definition.key] = html.hasAttribute(attributeName(definition.key));
    }
  }
  return {
    report: "Pure Mobile for YouTube debug report",
    version: browser.runtime.getManifest().version,
    createdAt: new Date().toISOString(),
    browser: {
      userAgent: navigator.userAgent,
      language: navigator.language,
      viewport: { width: innerWidth, height: innerHeight },
      landscape: matchMedia("(orientation: landscape)").matches,
      touchScreen: matchMedia("(pointer: coarse)").matches,
    },
    page: {
      type: pageType(location.pathname),
      typeAttribute: html.getAttribute(pageAttributeName),
      videoId: openVideoId(),
    },
    settings,
    storedSettings: stored,
    styleSheets: document.querySelectorAll("style#pure-mobile-youtube").length,
    switchAttributes,
    hiddenElements: hidden,
    autoplaySwitch: document.querySelector("player-autonav-toggle button")?.getAttribute("aria-pressed") ?? null,
    player: playerState(),
    dom: reducedMarkup(document.body),
  };
}

// Saved through a link, as the page's own downloads are: the extension needs
// no permission for downloads. The link stays out of the page, where
// m.youtube.com would take the click for a navigation and open the file in
// place of the page.
function saveFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function saveDebugReport(): Promise<void> {
  const report = await buildDebugReport();
  const time = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  saveFile(`pure-mobile-for-youtube-debug-${time}.json`, JSON.stringify(report, null, 2));
}

export function listenForDebugReport(): void {
  browser.runtime.onMessage.addListener((message: unknown) => {
    if (message === debugReportMessage) {
      void saveDebugReport();
    }
  });
}
