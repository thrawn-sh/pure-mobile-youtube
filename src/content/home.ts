import { PageRedirect } from "./redirect";

// Starts YouTube on the subscriptions instead of the home page, whose feed
// of recommendations is the distraction. The YouTube logo and the home tab
// lead there too. Without signing in, the subscriptions page stays empty.

export const subscriptionsPath = "/feed/subscriptions";
export const guardKey = "pure-mobile-youtube-home-redirect";

export function subscriptionsUrlOfHome(pathname: string): string | undefined {
  return pathname === "/" ? subscriptionsPath : undefined;
}

export class HomeRedirect extends PageRedirect {
  constructor(navigate?: (url: string) => void) {
    super(subscriptionsUrlOfHome, guardKey, navigate);
  }
}
