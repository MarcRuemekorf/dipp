import { describe, expect, it } from "vitest";
import { normalizeProductUrl, shopFromUrl } from "./normalize-url";
import { isAllowedByRobots } from "./robots";

describe("normalizeProductUrl", () => {
  it("drops tracking params, fragments and trailing slashes", () => {
    expect(normalizeProductUrl("http://WWW.Shop.example/p/chair/?utm_source=x&gclid=1&color=black#reviews")).toBe(
      "http://www.shop.example/p/chair?color=black",
    );
  });

  it("gives the same URL regardless of param order", () => {
    expect(normalizeProductUrl("https://shop.example/p?b=2&a=1")).toBe(
      normalizeProductUrl("https://shop.example/p?a=1&b=2"),
    );
  });

  it("derives a shop label", () => {
    expect(shopFromUrl("https://www.coolblue.nl/product/1")).toBe("coolblue.nl");
  });
});

describe("isAllowedByRobots", () => {
  const ua = "DippPriceBot/0.1";
  const robots = `
User-agent: *
Disallow: /checkout
Disallow: /*?sort=
Allow: /checkout/help

User-agent: DippPriceBot
Disallow: /private
`;

  it("allows everything when robots.txt is empty", () => {
    expect(isAllowedByRobots("", ua, "/anything")).toBe(true);
  });

  it("uses the group that names our bot over the wildcard group", () => {
    expect(isAllowedByRobots(robots, ua, "/private/x")).toBe(false);
    expect(isAllowedByRobots(robots, ua, "/checkout")).toBe(true);
  });

  it("applies wildcard rules to other bots, longest match wins", () => {
    expect(isAllowedByRobots(robots, "OtherBot", "/checkout/cart")).toBe(false);
    expect(isAllowedByRobots(robots, "OtherBot", "/checkout/help")).toBe(true);
    expect(isAllowedByRobots(robots, "OtherBot", "/list?sort=price")).toBe(false);
  });

  it("treats an empty Disallow as allow-all", () => {
    expect(isAllowedByRobots("User-agent: *\nDisallow:", ua, "/p/1")).toBe(true);
  });
});
