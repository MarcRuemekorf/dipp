// A tiny "shop" for e2e tests: product pages with schema.org JSON-LD.
// POST /price {"price": 299} changes the price the next check will see on every
// page; add "path": "/products/x" to change one page only.
// /products/<anything>?name=Desk%20lamp names the product (default: the chair),
// ?gtin=4006381333931 adds a barcode and ?stock=out marks it out of stock.
// It answers on 127.0.0.1 and localhost, which Dipp sees as two shops.
import { createServer } from "node:http";

const port = Number(process.env.FIXTURE_SHOP_PORT ?? 4010);
let price = 389;
/** Per-page prices by pathname; pages without one use `price`. */
const prices = new Map();

const page = (name = "Ergonomic desk chair", price, gtin, outOfStock) => `<!doctype html>
<html><head>
<title>${name}</title>
<meta property="og:image" content="/chair.svg">
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Product",
  name,
  ...(gtin ? { gtin13: gtin } : {}),
  offers: {
    "@type": "Offer",
    price: price.toFixed(2),
    priceCurrency: "EUR",
    ...(outOfStock ? { availability: "https://schema.org/OutOfStock" } : {}),
  },
})}</script>
</head><body><h1>${name}</h1><p>€${price}</p></body></html>`;

createServer((req, res) => {
  if (req.method === "POST" && req.url === "/price") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const update = JSON.parse(body);
      if (update.path) prices.set(update.path, Number(update.price));
      else {
        price = Number(update.price);
        prices.clear();
      }
      res.writeHead(204).end();
    });
    return;
  }
  if (req.url === "/robots.txt")
    return res.writeHead(200, { "content-type": "text/plain" }).end("User-agent: *\nDisallow: /cart\n");
  if (req.url === "/chair.svg") {
    return res
      .writeHead(200, { "content-type": "image/svg+xml" })
      .end(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#ddd"/></svg>',
      );
  }
  if (req.url?.startsWith("/products/")) {
    const url = new URL(req.url, "http://shop");
    const query = url.searchParams;
    const html = page(
      query.get("name") ?? undefined,
      prices.get(url.pathname) ?? price,
      query.get("gtin"),
      query.get("stock") === "out",
    );
    return res.writeHead(200, { "content-type": "text/html" }).end(html);
  }
  res.writeHead(404).end();
  // No host: dual-stack, so both 127.0.0.1 and localhost (::1) reach it.
}).listen(port, () => console.log(`fixture shop on http://127.0.0.1:${port} and http://localhost:${port}`));
