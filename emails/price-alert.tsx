import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from "@react-email/components";
import { formatPercent, formatPrice } from "@/lib/money";
import { tokens } from "@/lib/design-tokens";

export type PriceAlertEmailProps = {
  productName: string;
  listName: string;
  kind: "target" | "drop";
  price: number;
  addedPrice: number;
  pct: number;
  itemUrl: string;
  /** Named when the item has 2 or more shops: "dropped to €128 at Stride Sports". */
  shop?: string;
  shopUrl: string;
};

export function alertSentence({ kind, price, shop }: Pick<PriceAlertEmailProps, "kind" | "price" | "shop">) {
  const sentence =
    kind === "target" ? `hit your target and is now ${formatPrice(price)}` : `dropped to ${formatPrice(price)}`;
  return shop ? `${sentence} at ${shop}` : sentence;
}

export default function PriceAlertEmail(props: PriceAlertEmailProps) {
  const { productName, listName, price, addedPrice, pct, itemUrl, shopUrl } = props;
  const tagColor = props.kind === "target" ? tokens.target : tokens.drop;

  return (
    <Html lang="en">
      <Head />
      <Preview>{`${productName} ${alertSentence(props)}`}</Preview>
      <Body style={{ backgroundColor: tokens.canvas, fontFamily: tokens.font, color: tokens.ink, margin: 0 }}>
        <Container style={{ maxWidth: 520, padding: "32px 16px" }}>
          <Text style={{ fontSize: 20, fontWeight: 600, margin: "0 0 24px" }}>Dipp</Text>
          <Section style={{ backgroundColor: tokens.surface, borderRadius: 20, padding: 24 }}>
            <Text style={{ fontSize: 13, color: tokens.muted, margin: 0 }}>{listName}</Text>
            <Heading as="h1" style={{ fontSize: 20, lineHeight: 1.3, margin: "4px 0 16px" }}>
              {productName} {alertSentence(props)}
            </Heading>
            <Text
              style={{
                fontSize: 40,
                fontWeight: 600,
                letterSpacing: "-0.03em",
                margin: 0,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatPrice(price)}{" "}
              <span style={{ fontSize: 15, color: tagColor, verticalAlign: "middle" }}>{formatPercent(pct)}</span>
            </Text>
            <Text style={{ fontSize: 15, color: tokens.muted, margin: "8px 0 24px" }}>
              You added it at {formatPrice(addedPrice)}.
            </Text>
            <Button
              href={shopUrl}
              style={{
                backgroundColor: tokens.ink,
                color: tokens.surface,
                borderRadius: 9999,
                padding: "14px 20px",
                fontWeight: 600,
                fontSize: 15,
              }}
            >
              Go to shop
            </Button>
          </Section>
          <Text style={{ fontSize: 13, color: tokens.muted, marginTop: 24 }}>
            <a href={itemUrl} style={{ color: tokens.ink }}>
              Change or turn off this alert
            </a>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

PriceAlertEmail.PreviewProps = {
  productName: "Ergonomic desk chair",
  listName: "Home office",
  kind: "target",
  price: 329,
  addedPrice: 389,
  pct: -15,
  itemUrl: "http://localhost:3100/items/preview",
  shop: "Stride Sports",
  shopUrl: "https://example.com",
} satisfies PriceAlertEmailProps;
