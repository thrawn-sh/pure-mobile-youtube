export type NetworkKind = "wifi" | "cellular";

// navigator.connection (Network Information API) is available in Firefox for
// Android only. Wi-Fi and Ethernet count as Wi-Fi; anything else, including
// an unknown network or a browser without the API, counts as mobile data,
// which saves data volume where in doubt.
export function networkKind(): NetworkKind {
  const type = (navigator as Navigator & { readonly connection?: { readonly type?: unknown } }).connection?.type;
  return type === "wifi" || type === "ethernet" ? "wifi" : "cellular";
}
