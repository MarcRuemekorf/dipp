import type { ScrapedProduct } from "@/lib/validation";
import { parseProductHtml } from "./parse";
import { isAllowedByRobots } from "./robots";

export const USER_AGENT = "DippPriceBot/0.1 (+https://github.com/MarcRuemekorf/dipp)";

/** Minimum gap between two requests to the same shop. */
const MIN_INTERVAL_MS = 5_000;
const TIMEOUT_MS = 15_000;

export class FetchBlockedError extends Error {}

export type FetchResult = { product: ScrapedProduct; layer: "html" | "headless" };

// Per-process state. Trigger.dev runs a check batch in one process, which is
// exactly the scope where politeness matters.
const robotsCache = new Map<string, Promise<string>>();
const nextSlot = new Map<string, number>();

async function robotsFor(origin: string): Promise<string> {
  let cached = robotsCache.get(origin);
  if (!cached) {
    cached = fetch(`${origin}/robots.txt`, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
      .then((res) => (res.ok ? res.text() : ""))
      .catch(() => "");
    robotsCache.set(origin, cached);
  }
  return cached;
}

/** Wait for this host's turn, keeping MIN_INTERVAL_MS between requests. */
async function rateLimit(host: string): Promise<void> {
  const now = Date.now();
  const slot = Math.max(now, nextSlot.get(host) ?? 0);
  nextSlot.set(host, slot + MIN_INTERVAL_MS);
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));
}

async function fetchHtml(url: URL): Promise<string> {
  const res = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "text/html", "accept-language": "nl,en;q=0.8" },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${url.hostname} answered ${res.status}`);
  return res.text();
}

/**
 * Layer 2: a hosted headless browser for JS-rendered shops. Only used when
 * BROWSERLESS_TOKEN is set and layer 1 found nothing, since it costs money.
 */
async function fetchRenderedHtml(url: URL): Promise<string | null> {
  const token = process.env.BROWSERLESS_TOKEN;
  if (!token) return null;
  const endpoint = process.env.BROWSERLESS_URL ?? "https://production-sfo.browserless.io";
  const res = await fetch(`${endpoint}/content?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: url.toString(), gotoOptions: { waitUntil: "networkidle2" } }),
    signal: AbortSignal.timeout(TIMEOUT_MS * 3),
  });
  if (!res.ok) throw new Error(`Headless render failed with ${res.status}`);
  return res.text();
}

/**
 * Fetch a product page and extract name, price and image, politely:
 * robots.txt is honoured and each shop is rate-limited.
 * Layer 3 (affiliate feeds) will slot in before layer 1 for partner shops.
 */
export async function fetchProduct(rawUrl: string): Promise<FetchResult | null> {
  const url = new URL(rawUrl);
  const robots = await robotsFor(url.origin);
  if (!isAllowedByRobots(robots, USER_AGENT, url.pathname + url.search)) {
    throw new FetchBlockedError(`${url.hostname} does not allow automated price checks for this page`);
  }

  await rateLimit(url.hostname);
  const product = parseProductHtml(await fetchHtml(url), url.toString());
  if (product) return { product, layer: "html" };

  const rendered = await fetchRenderedHtml(url);
  if (rendered) {
    const fromBrowser = parseProductHtml(rendered, url.toString());
    if (fromBrowser) return { product: fromBrowser, layer: "headless" };
  }
  return null;
}
