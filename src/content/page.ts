export type PageType = "home" | "watch" | "shorts" | "other";

export const pageAttributeName = "data-pure-mobile-youtube-page";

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
    if (location.pathname !== currentPath) {
      currentPath = location.pathname;
      document.documentElement.setAttribute(pageAttributeName, pageType(currentPath));
      onNavigate?.(currentPath);
    }
  };
  check();
  new MutationObserver(check).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener("popstate", check);
}
