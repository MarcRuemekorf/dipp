const TRACKING_PARAMS =
  /^(utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|mc_[ce]id|_ga|ref|ref_|referrer|source|tag|affiliate\w*)$/i;

/**
 * Canonical form of a product URL, so two users pasting the same product
 * (with different tracking junk) share one products row and its history.
 */
export function normalizeProductUrl(input: string): string {
  const url = new URL(input.trim());
  url.hostname = url.hostname.toLowerCase();
  url.hash = "";
  url.username = "";
  url.password = "";

  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();

  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString();
}

/** "www.coolblue.nl" → "coolblue.nl": the shop label shown in the UI. */
export function shopFromUrl(input: string): string {
  return new URL(input).hostname.replace(/^www\./, "");
}
