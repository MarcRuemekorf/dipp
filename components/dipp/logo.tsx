import Link from "next/link";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** The tag outline with its hole cut out, drawn in a 48×48 box starting at (8, 8). */
export const TAG_MARK_PATH =
  "M33.5 12 H48 a4 4 0 0 1 4 4 V30.5 a4 4 0 0 1 -1.2 2.8 L33.3 50.8 a4 4 0 0 1 -5.6 0 L13.2 36.3 a4 4 0 0 1 0 -5.6 L30.7 13.2 A4 4 0 0 1 33.5 12 Z M48.0 21.5 a5.5 5.5 0 1 0 -11.0 0 a5.5 5.5 0 1 0 11.0 0 Z";

const WORDMARK_PATH =
  "M260 1012Q192 1012 142.5 978.0Q93 944 66.0 881.5Q39 819 39 733Q39 648 66.5 585.0Q94 522 143.5 488.0Q193 454 260 454Q316 454 358.5 477.0Q401 500 423 542V290H551V1000H429L426 921Q404 964 360.0 988.0Q316 1012 260 1012ZM299 908Q358 908 390.5 862.5Q423 817 423 733Q423 648 391.0 603.0Q359 558 299 558Q241 558 206.5 604.5Q172 651 172 733Q172 813 206.5 860.5Q241 908 299 908Z M651 1000V466H779V1000ZM649 395V281H782V395Z M880 1150V466H1003L1005 546Q1028 501 1070.0 477.5Q1112 454 1165 454Q1241 454 1291.5 491.5Q1342 529 1367.0 592.5Q1392 656 1392 733Q1392 810 1366.5 873.0Q1341 936 1290.5 974.0Q1240 1012 1164 1012Q1113 1012 1071.5 989.5Q1030 967 1008 927V1150ZM1134 908Q1192 908 1225.5 861.5Q1259 815 1259 733Q1259 651 1225.5 604.5Q1192 558 1134 558Q1076 558 1042.0 602.0Q1008 646 1008 733Q1008 820 1041.5 864.0Q1075 908 1134 908Z M1461 1150V466H1584L1586 546Q1609 501 1651.0 477.5Q1693 454 1746 454Q1822 454 1872.5 491.5Q1923 529 1948.0 592.5Q1973 656 1973 733Q1973 810 1947.5 873.0Q1922 936 1871.5 974.0Q1821 1012 1745 1012Q1694 1012 1652.5 989.5Q1611 967 1589 927V1150ZM1715 908Q1773 908 1806.5 861.5Q1840 815 1840 733Q1840 651 1806.5 604.5Q1773 558 1715 558Q1657 558 1623.0 602.0Q1589 646 1589 733Q1589 820 1622.5 864.0Q1656 908 1715 908Z";

/** The gradient tag on its own: favicon, empty states. */
export function TagMark({ size = 30, className }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="8 8 48 48" aria-hidden className={cn("block flex-none", className)}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="14" y1="48" x2="52" y2="12">
          <stop offset="0" style={{ stopColor: "var(--color-brand-from)" }} />
          <stop offset="1" style={{ stopColor: "var(--color-brand-to)" }} />
        </linearGradient>
      </defs>
      <path fillRule="evenodd" d={TAG_MARK_PATH} fill={`url(#${id})`} />
    </svg>
  );
}

/** The tag on a soft coral tile, for empty states. */
export function TagTile() {
  return (
    <div aria-hidden className="flex size-16 items-center justify-center rounded-[16px] bg-brand-soft">
      <TagMark size={48} />
    </div>
  );
}

function Lockup() {
  return (
    <>
      <TagMark />
      <svg viewBox="39 290 1934 860" aria-hidden className="block h-[22px] w-[49.5px]">
        <path d={WORDMARK_PATH} fill="currentColor" />
      </svg>
    </>
  );
}

/** Tag mark plus the lowercase "dipp" wordmark. Links home unless `href` is null (the guest header). */
export function Logo({ href = "/" }: { href?: string | null }) {
  const className = "flex min-h-11 items-center gap-2.5 text-ink no-underline";
  if (href === null) {
    return (
      <span role="img" aria-label="Dipp" className={className}>
        <Lockup />
      </span>
    );
  }
  return (
    <Link href={href} aria-label="Dipp, go to your wishlists" className={className}>
      <Lockup />
    </Link>
  );
}
