// A tiny "shop" for e2e tests: one product page with schema.org JSON-LD.
// POST /price {"price": 299} changes the price the next check will see.
// /products/<anything>?name=Desk%20lamp names the product (default: the chair).
import { createServer } from "node:http";

const port = Number(process.env.FIXTURE_SHOP_PORT ?? 4010);
let price = 389;

const page = (name = "Ergonomic desk chair") => `<!doctype html>
<html><head>
<title>${name}</title>
<meta property="og:image" content="/chair.svg">
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Product",
  name,
  offers: { "@type": "Offer", price: price.toFixed(2), priceCurrency: "EUR" },
})}</script>
</head><body><h1>${name}</h1><p>€${price}</p></body></html>`;

createServer((req, res) => {
  if (req.method === "POST" && req.url === "/price") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      price = Number(JSON.parse(body).price);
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
    const name = new URL(req.url, "http://shop").searchParams.get("name") ?? undefined;
    return res.writeHead(200, { "content-type": "text/html" }).end(page(name));
  }
  res.writeHead(404).end();
}).listen(port, "127.0.0.1", () => console.log(`fixture shop on http://127.0.0.1:${port}`));
