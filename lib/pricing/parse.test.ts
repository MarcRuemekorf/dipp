import { describe, expect, it } from "vitest";
import { parseProductHtml } from "./parse";

const page = (head: string) => `<!doctype html><html><head>${head}</head><body></body></html>`;
const jsonLd = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
const URL = "https://shop.example/products/chair";

describe("parseProductHtml", () => {
  it("reads a schema.org Product with an Offer", () => {
    const html = page(
      jsonLd({
        "@context": "https://schema.org",
        "@type": "Product",
        name: "Ergonomic desk chair",
        image: ["/img/chair.jpg"],
        offers: { "@type": "Offer", price: "329.00", priceCurrency: "EUR" },
      }),
    );
    expect(parseProductHtml(html, URL)).toEqual({
      name: "Ergonomic desk chair",
      price: 329,
      currency: "EUR",
      imageUrl: "https://shop.example/img/chair.jpg",
    });
  });

  it("finds the Product inside an @graph and takes the lowest offer", () => {
    const html = page(
      jsonLd({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "WebPage", name: "Shop" },
          {
            "@type": ["Product", "IndividualProduct"],
            name: "Espresso machine",
            image: { "@type": "ImageObject", url: "https://cdn.example/espresso.png" },
            offers: [
              { "@type": "Offer", price: 549, priceCurrency: "EUR" },
              { "@type": "Offer", price: 479, priceCurrency: "EUR" },
            ],
          },
        ],
      }),
    );
    expect(parseProductHtml(html, URL)).toMatchObject({ name: "Espresso machine", price: 479 });
  });

  it("uses lowPrice from an AggregateOffer", () => {
    const html = page(
      jsonLd({
        "@type": "Product",
        name: "Running shoes",
        offers: { "@type": "AggregateOffer", lowPrice: "128", priceCurrency: "EUR" },
      }),
    );
    expect(parseProductHtml(html, URL)?.price).toBe(128);
  });

  it("falls back to og/product meta tags", () => {
    const html = page(`
      <meta property="og:title" content="Desk lamp with dimmer">
      <meta property="og:image" content="https://cdn.example/lamp.jpg">
      <meta property="product:price:amount" content="69,00">
      <meta property="product:price:currency" content="EUR">`);
    expect(parseProductHtml(html, URL)).toEqual({
      name: "Desk lamp with dimmer",
      price: 69,
      currency: "EUR",
      imageUrl: "https://cdn.example/lamp.jpg",
    });
  });

  it("skips broken JSON-LD and still uses meta tags", () => {
    const html = page(`<script type="application/ld+json">{ not json</script>
      <meta property="og:title" content="Wireless mouse"><meta property="og:price:amount" content="59">`);
    expect(parseProductHtml(html, URL)).toMatchObject({ name: "Wireless mouse", price: 59, currency: "EUR" });
  });

  it("assumes EUR when no currency is given", () => {
    const html = page(jsonLd({ "@type": "Product", name: "Keyboard", offers: { price: 139 } }));
    expect(parseProductHtml(html, URL)?.currency).toBe("EUR");
  });

  it("rejects non-EUR prices", () => {
    const html = page(jsonLd({ "@type": "Product", name: "Monitor", offers: { price: 279, priceCurrency: "USD" } }));
    expect(parseProductHtml(html, URL)).toBeNull();
  });

  it("returns null when there is no price", () => {
    expect(parseProductHtml(page(`<title>Just a page</title>`), URL)).toBeNull();
  });
});
