import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from "@react-email/components";
import { formatPercent } from "@/lib/money";
import { alertSentence } from "./price-alert";
import { tokens } from "@/lib/design-tokens";

export type DigestEntry = {
  productName: string;
  listName: string;
  kind: "target" | "drop";
  /** Set for items with 2 or more shops. */
  shop?: string;
  price: number;
  pct: number;
};

export type DailyDigestEmailProps = { entries: DigestEntry[]; alertsUrl: string };

export default function DailyDigestEmail({ entries, alertsUrl }: DailyDigestEmailProps) {
  const title =
    entries.length === 1 ? "1 price change since yesterday" : `${entries.length} price changes since yesterday`;

  return (
    <Html lang="en">
      <Head />
      <Preview>{title}</Preview>
      <Body style={{ backgroundColor: tokens.canvas, fontFamily: tokens.font, color: tokens.ink, margin: 0 }}>
        <Container style={{ maxWidth: 520, padding: "32px 16px" }}>
          <Text style={{ fontSize: 20, fontWeight: 600, margin: "0 0 24px" }}>Dipp</Text>
          <Heading as="h1" style={{ fontSize: 28, letterSpacing: "-0.02em", margin: "0 0 16px" }}>
            {title}
          </Heading>
          <Section style={{ backgroundColor: tokens.surface, borderRadius: 20, padding: "8px 24px" }}>
            {entries.map((entry, i) => (
              <Text
                key={i}
                style={{
                  fontSize: 15,
                  lineHeight: 1.4,
                  margin: 0,
                  padding: "14px 0",
                  borderBottom: i < entries.length - 1 ? `1px solid ${tokens.hairline}` : undefined,
                }}
              >
                <strong>{entry.productName}</strong> {alertSentence(entry)}{" "}
                <span style={{ color: entry.kind === "target" ? tokens.target : tokens.drop, fontWeight: 600 }}>
                  {formatPercent(entry.pct)}
                </span>
                <br />
                <span style={{ fontSize: 13, color: tokens.muted }}>{entry.listName}</span>
              </Text>
            ))}
          </Section>
          <Button
            href={alertsUrl}
            style={{
              backgroundColor: tokens.ink,
              color: tokens.surface,
              borderRadius: 9999,
              padding: "14px 20px",
              fontWeight: 600,
              fontSize: 15,
              marginTop: 24,
            }}
          >
            See all alerts
          </Button>
        </Container>
      </Body>
    </Html>
  );
}

DailyDigestEmail.PreviewProps = {
  alertsUrl: "http://localhost:3100/alerts",
  entries: [
    { productName: "Ergonomic desk chair", listName: "Home office", kind: "target", price: 329, pct: -15 },
    { productName: "Trail running shoes", listName: "Running gear", kind: "drop", price: 128, pct: -20 },
  ],
} satisfies DailyDigestEmailProps;
