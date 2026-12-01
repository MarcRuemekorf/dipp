import * as cheerio from "cheerio";
import { scrapedProductSchema, type ScrapedProduct } from "@/lib/validation";
import { parsePrice } from "./parse-price";

type JsonObject = Record<string, unknown>;
// Unvalidated fields as found on the page; Zod decides what we trust.
type RawProduct = { name?: string; imageUrl?: string; price?: number; currency?: string };

const isObject = (v: unknown): v is JsonObject => typeof v === "object" && v !== null && !Array.isArray(v);

function hasType(node: JsonObject, type: string): boolean {
  const t = node["@type"];
  return t === type || (Array.isArray(t) && t.includes(type));
}

/** Walk a JSON-LD document (arrays, @graph, nesting) and yield every object. */
function* walk(node: unknown): Generator<JsonObject> {
  if (Array.isArray(node)) {
    for (const child of node) yield* walk(child);
  } else if (isObject(node)) {
    yield node;
    for (const value of Object.values(node)) {
      if (typeof value === "object") yield* walk(value);
    }
  }
}

function firstString(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return firstString(value[0]);
  if (isObject(value)) return firstString(value.url ?? value.contentUrl);
  return undefined;
}

function offerPrice(offers: unknown): { price: number; currency?: string } | null {
  const candidates: { price: number; currency?: string }[] = [];
  for (const offer of walk(offers)) {
    const currency = typeof offer.priceCurrency === "string" ? offer.priceCurrency : undefined;
    // AggregateOffer exposes lowPrice; PriceSpecification nests price one level down.
    const price = parsePrice(offer.price ?? offer.lowPrice);
    if (price !== null) candidates.push({ price, currency });
  }
  if (candidates.length === 0) return null;
  return candidates.reduce((low, c) => (c.price < low.price ? c : low));
}

function fromJsonLd($: cheerio.CheerioAPI): RawProduct {
  for (const el of $('script[type="application/ld+json"]').toArray()) {
    let doc: unknown;
    try {
      doc = JSON.parse($(el).text());
    } catch {
      continue; // Shops ship broken JSON-LD more often than you'd think.
    }
    for (const node of walk(doc)) {
      if (!hasType(node, "Product")) continue;
      const offer = offerPrice(node.offers);
      return {
        name: typeof node.name === "string" ? node.name : undefined,
        imageUrl: firstString(node.image),
        price: offer?.price,
        currency: offer?.currency,
      };
    }
  }
  return {};
}

function fromMeta($: cheerio.CheerioAPI): RawProduct {
  const meta = (...names: string[]) => {
    for (const name of names) {
      const content = $(`meta[property="${name}"], meta[name="${name}"]`).attr("content");
      if (content) return content.trim();
    }
    return undefined;
  };
  const price = parsePrice(meta("product:price:amount", "og:price:amount", "product:price", "og:price"));
  return {
    name: meta("og:title", "twitter:title") ?? ($("title").first().text().trim() || undefined),
    imageUrl: meta("og:image", "twitter:image"),
    price: price ?? undefined,
    currency: meta("product:price:currency", "og:price:currency"),
  };
}

/**
 * Layer 1: read price data the shop publishes for machines.
 * JSON-LD wins; meta tags fill whatever it leaves out.
 */
export function parseProductHtml(html: string, pageUrl: string): ScrapedProduct | null {
  const $ = cheerio.load(html);
  const ld = fromJsonLd($);
  const meta = fromMeta($);

  const imageUrl = ld.imageUrl ?? meta.imageUrl;
  const result = scrapedProductSchema.safeParse({
    name: ld.name ?? meta.name,
    price: ld.price ?? meta.price,
    currency: (ld.currency ?? meta.currency ?? "EUR").toUpperCase(),
    imageUrl: imageUrl ? new URL(imageUrl, pageUrl).toString() : undefined,
  });
  return result.success ? result.data : null;
}
