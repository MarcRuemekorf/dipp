"use client";

import { ArrowUpRight, Ellipsis } from "lucide-react";
import { useActionState, useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { addShop, confirmShop, removeShop, restoreShop, type AddShopState, type ShopPreview } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ShopView } from "@/lib/data";
import { formatPrice } from "@/lib/money";
import { cn } from "@/lib/utils";
import { AddItemError } from "./add-item-form";
import { Field, FieldHint } from "./field";
import { Panel, SectionTitle } from "./panel";
import { Tag } from "./tag";

/** Rows shown before "Show all {n} shops". */
const VISIBLE_SHOPS = 3;

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const relativeDay = (date: string) => rtf.format(-Math.round((Date.now() - Date.parse(date)) / 86_400_000), "day");

type SubPanel =
  | { kind: "closed" }
  | { kind: "form" }
  | { kind: "confirm"; preview: ShopPreview; missing: "page" | "item" }
  | { kind: "mismatch"; preview: ShopPreview };

/** Every shop for this item, with "Add another shop" and a ⋯ menu per row. */
export function PricesOverview({ itemId, shops }: { itemId: string; shops: ShopView[] }) {
  const [panel, setPanel] = useState<SubPanel>({ kind: "closed" });
  const [message, setMessage] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  // Rows taken out but not yet gone from the server render, so they leave at once.
  const [removing, setRemoving] = useState<string[]>([]);
  const [, startTransition] = useTransition();

  const listed = shops.filter((shop) => !removing.includes(shop.productId));
  const visible = showAll ? listed : listed.slice(0, VISIBLE_SHOPS);
  const lowestId = listed.length > 1 && listed[0]?.counted ? listed[0].productId : null;

  function open(next: SubPanel) {
    setMessage(null);
    setPanel(next);
  }

  function remove(shop: ShopView) {
    setRemoving((ids) => [...ids, shop.productId]);
    startTransition(async () => {
      const result = await removeShop(itemId, shop.productId);
      if (!result.ok) {
        setRemoving((ids) => ids.filter((id) => id !== shop.productId));
        toast.error(result.error);
        return;
      }
      toast.success(`${result.removed.was === "confirmed" ? "Removed" : "Hid"} ${shop.shop}`, {
        action: {
          label: "Undo",
          onClick: () =>
            startTransition(async () => {
              try {
                await restoreShop(result.removed);
                setRemoving((ids) => ids.filter((id) => id !== shop.productId));
              } catch {
                toast.error("Couldn't undo that.");
              }
            }),
        },
      });
    });
  }

  return (
    <Panel aria-labelledby="prices-h" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <SectionTitle id="prices-h">Prices overview</SectionTitle>
          <span className="text-caption text-muted">Prices exclude shipping.</span>
        </div>
        <Button
          variant="secondary"
          aria-expanded={panel.kind !== "closed"}
          onClick={() => open(panel.kind === "closed" ? { kind: "form" } : { kind: "closed" })}
        >
          Add another shop
        </Button>
      </div>

      <ul className="flex flex-col">
        {visible.map((shop) => (
          <ShopRow
            key={shop.productId}
            shop={shop}
            lowest={shop.productId === lowestId}
            onlyShop={listed.length < 2}
            onRemove={() => remove(shop)}
          />
        ))}
      </ul>

      {listed.length > VISIBLE_SHOPS && (
        <Button
          variant="secondary"
          className="self-start"
          aria-expanded={showAll}
          onClick={() => setShowAll((all) => !all)}
        >
          {showAll ? "Show fewer shops" : `Show all ${listed.length} shops`}
        </Button>
      )}

      {panel.kind === "form" && (
        <AddShopForm
          itemId={itemId}
          onCancel={() => open({ kind: "closed" })}
          onResult={(state) => {
            if (state?.status === "added") {
              setPanel({ kind: "closed" });
              setMessage(state.message);
            } else if (state?.status === "confirm") {
              setPanel({ kind: "confirm", preview: state.preview, missing: state.missing });
            } else if (state?.status === "mismatch") {
              setPanel({ kind: "mismatch", preview: state.preview });
            }
          }}
        />
      )}
      {panel.kind === "confirm" && (
        <ConfirmShop
          itemId={itemId}
          preview={panel.preview}
          missing={panel.missing}
          onDone={(done) => {
            setPanel({ kind: "closed" });
            setMessage(done);
          }}
        />
      )}
      {panel.kind === "mismatch" && (
        <SubPanelDialog
          title="This looks like a different product"
          subline="The barcode on this page belongs to another product, so we can't add it here. Check that the link goes to the same model and colour."
          preview={panel.preview}
        >
          <Button size="md" onClick={() => open({ kind: "form" })}>
            Try another link
          </Button>
          <Button size="md" variant="secondary" onClick={() => open({ kind: "closed" })}>
            Cancel
          </Button>
        </SubPanelDialog>
      )}
      {panel.kind === "closed" && message && (
        <p role="status" className="text-caption font-semibold text-drop">
          {message}
        </p>
      )}

      <p className="border-t border-hairline pt-3 text-caption leading-[1.45] text-muted">
        Shops with the same barcode are shared by everyone who tracks this product. Shops you confirm yourself are only
        visible to you. Out-of-stock shops and shops we couldn&apos;t check don&apos;t count towards the lowest price.
      </p>
    </Panel>
  );
}

function ShopRow({
  shop,
  lowest,
  onlyShop,
  onRemove,
}: {
  shop: ShopView;
  lowest: boolean;
  onlyShop: boolean;
  onRemove: () => void;
}) {
  const detail = [
    shop.source === "confirmed" && "Confirmed by you, only you see this",
    shop.status === "stale" && shop.lastCheckedAt && `Last price from ${relativeDay(shop.lastCheckedAt)}`,
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline py-3.5">
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("text-body font-semibold", shop.counted ? "text-ink" : "text-muted")}>{shop.shop}</span>
          {lowest && (
            <Tag tone="drop" size="sm">
              Lowest
            </Tag>
          )}
          {shop.status === "out-of-stock" && (
            <Tag tone="neutral" size="sm">
              Out of stock
            </Tag>
          )}
          {shop.status === "stale" && (
            <Tag tone="neutral" size="sm">
              Couldn&apos;t check
            </Tag>
          )}
        </div>
        {detail.length > 0 && (
          <span className="text-caption text-muted" suppressHydrationWarning>
            {detail.join(". ")}
          </span>
        )}
      </div>
      <span
        className={cn(
          "w-[120px] text-right text-title font-semibold tracking-[-0.03em] tabular-nums",
          shop.counted ? "text-ink" : "text-placeholder",
        )}
      >
        {shop.price === null ? "–" : formatPrice(shop.price)}
      </span>
      <Button asChild variant="secondary">
        <a
          href={shop.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={`View at ${shop.shop}`}
          className="no-underline"
        >
          View
          <ArrowUpRight aria-hidden className="size-3.5" />
        </a>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Options for ${shop.shop}`}>
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          {/* An item keeps at least one shop. */}
          <DropdownMenuItem variant="destructive" disabled={onlyShop} onSelect={onRemove}>
            {shop.source === "confirmed" ? "Remove shop" : "Hide shop"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function AddShopForm({
  itemId,
  onCancel,
  onResult,
}: {
  itemId: string;
  onCancel: () => void;
  onResult: (state: AddShopState) => void;
}) {
  const [state, action, pending] = useActionState<AddShopState, FormData>(async (prev, formData) => {
    const result = await addShop(prev, formData);
    onResult(result);
    return result;
  }, null);
  const error = !pending && state?.status === "error" ? state : null;
  const inputId = useId();

  return (
    <form action={action} className="flex flex-col gap-3 rounded-inner bg-canvas p-4">
      <input type="hidden" name="itemId" value={itemId} />
      <label htmlFor={inputId} className="text-body font-semibold">
        Link to the same product at another shop
      </label>
      <Field className="h-12 bg-surface px-[18px]">
        <input
          id={inputId}
          name="url"
          type="url"
          inputMode="url"
          required
          autoFocus
          placeholder="https://"
          aria-invalid={error ? true : undefined}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="md" disabled={pending}>
          {pending ? "Checking…" : "Check link"}
        </Button>
        <Button type="button" size="md" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <div aria-live="polite">
        {pending ? (
          <p role="status" className="flex items-center gap-2 text-caption text-muted">
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="size-4 spin text-ink"
            >
              <path d="M21 12a9 9 0 1 1-6.2-8.6" />
            </svg>
            Reading the page and its barcode.
          </p>
        ) : error ? (
          <AddItemError title={error.errorTitle ?? error.error} detail={error.errorTitle ? error.error : undefined} />
        ) : (
          <FieldHint>If the barcode matches, we link the shop right away.</FieldHint>
        )}
      </div>
    </form>
  );
}

function ConfirmShop({
  itemId,
  preview,
  missing,
  onDone,
}: {
  itemId: string;
  preview: ShopPreview;
  missing: "page" | "item";
  onDone: (message: string | null) => void;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <SubPanelDialog
      title="Is this the same product?"
      subline={
        missing === "page"
          ? "This page has no barcode, so we can't match it ourselves."
          : "Your shops have no barcode, so we can't match this page ourselves."
      }
      preview={preview}
    >
      <Button
        size="md"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await confirmShop(itemId, preview.productId);
            if (result?.error) toast.error(result.error);
            else onDone(result?.message ?? null);
          })
        }
      >
        Yes, same product
      </Button>
      <Button size="md" variant="secondary" disabled={pending} onClick={() => onDone(null)}>
        No, don&apos;t add it
      </Button>
    </SubPanelDialog>
  );
}

/** The confirm and mismatch questions: a title, why we ask, the page we read, and the answers. */
function SubPanelDialog({
  title,
  subline,
  preview,
  children,
}: {
  title: string;
  subline: string;
  preview: ShopPreview;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-sub`}
      className="flex flex-col gap-3 rounded-inner bg-canvas p-4"
    >
      <div className="flex flex-col gap-0.5">
        <strong id={`${id}-title`} className="text-body font-semibold">
          {title}
        </strong>
        <span id={`${id}-sub`} className="text-caption text-muted">
          {subline}
        </span>
      </div>
      <div className="flex items-center gap-3.5 rounded-inner bg-surface p-3">
        <div className="flex size-14 flex-none items-center justify-center overflow-hidden rounded-inner bg-[#F1F3F6]">
          {preview.imageUrl && (
            // Shop images come from arbitrary hosts, so next/image would need an open allow-list.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.imageUrl} alt="" className="size-full object-contain" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body font-semibold">{preview.name}</span>
          <span className="text-caption text-muted">{preview.shop}</span>
        </div>
        <span className="text-title font-semibold tracking-[-0.03em] tabular-nums">{formatPrice(preview.price)}</span>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
