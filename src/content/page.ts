import { watchPageChanges } from "./page-changes";

export type PageType = "home" | "watch" | "shorts" | "other";

export const pageAttributeName = "data-pure-mobile-youtube-page";
// On <html> while the page plays a playlist or a mix (list=…).
export const playlistAttributeName = "data-pure-mobile-youtube-playlist";

export function pageType(pathname: string): PageType {
  if (pathname === "/") {
    return "home";
  }
  if (pathname === "/watch") {
    return "watch";
  }
  if (pathname.startsWith("/shorts/")) {
    return "shorts";
  }
  return "other";
}

// m.youtube.com navigates without page loads. The content script cannot see
// the page's history calls, so it compares the location whenever the DOM
// changes, which every navigation does.
export function trackPage(onNavigate?: (pathname: string) => void): void {
  let currentPath: string | undefined;
  const check = (): void => {
    // without a change, toggleAttribute leaves the attribute alone, so the
    // check on every change of the page causes none itself
    document.documentElement.toggleAttribute(playlistAttributeName, new URLSearchParams(location.search).has("list"));
    if (location.pathname !== currentPath) {
      currentPath = location.pathname;
      document.documentElement.setAttribute(pageAttributeName, pageType(currentPath));
      onNavigate?.(currentPath);
    }
  };
  check();
  watchPageChanges(check);
  addEventListener("popstate", check);
}
