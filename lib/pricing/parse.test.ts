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

  it("reads the barcode, brand, MPN and stock status", () => {
    const html = page(
      jsonLd({
        "@type": "Product",
        name: "Trail runner",
        gtin13: "4006381333931",
        mpn: "TR-42",
        brand: { "@type": "Brand", name: "Stride" },
        offers: { "@type": "Offer", price: 129, priceCurrency: "EUR", availability: "https://schema.org/InStock" },
      }),
    );
    expect(parseProductHtml(html, URL)).toEqual({
      name: "Trail runner",
      price: 129,
      currency: "EUR",
      gtin: "4006381333931",
      brand: "Stride",
      mpn: "TR-42",
      inStock: true,
    });
  });

  it("finds a barcode on the offer and normalises a UPC-A", () => {
    const html = page(
      jsonLd({
        "@type": "Product",
        name: "Kettle",
        brand: "Brew",
        offers: { "@type": "Offer", price: 40, priceCurrency: "EUR", gtin12: "036000291452" },
      }),
    );
    expect(parseProductHtml(html, URL)).toMatchObject({ gtin: "0036000291452", brand: "Brew" });
  });

  it("ignores a barcode with a wrong check digit", () => {
    const html = page(
      jsonLd({
        "@type": "Product",
        name: "Kettle",
        gtin: "4006381333932",
        offers: { price: 40, priceCurrency: "EUR" },
      }),
    );
    expect(parseProductHtml(html, URL)?.gtin).toBeUndefined();
  });

  it("treats out of stock and pre-order as not in stock", () => {
    for (const availability of ["https://schema.org/OutOfStock", "http://schema.org/PreOrder", "SoldOut"]) {
      const html = page(
        jsonLd({ "@type": "Product", name: "Kettle", offers: { price: 40, priceCurrency: "EUR", availability } }),
      );
      expect(parseProductHtml(html, URL)?.inStock).toBe(false);
    }
  });

  it("counts a product as in stock when any offer is", () => {
    const html = page(
      jsonLd({
        "@type": "Product",
        name: "Kettle",
        offers: [
          { price: 40, priceCurrency: "EUR", availability: "https://schema.org/OutOfStock" },
          { price: 45, priceCurrency: "EUR", availability: "https://schema.org/InStock" },
        ],
      }),
    );
    expect(parseProductHtml(html, URL)?.inStock).toBe(true);
  });

  it("leaves stock unknown when no offer says", () => {
    const html = page(jsonLd({ "@type": "Product", name: "Kettle", offers: { price: 40, priceCurrency: "EUR" } }));
    expect(parseProductHtml(html, URL)?.inStock).toBeUndefined();
  });
});
