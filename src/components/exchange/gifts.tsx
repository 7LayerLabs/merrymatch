"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowUpDown,
  BedDouble,
  BookOpen,
  Camera,
  Check,
  ClipboardPaste,
  Coffee,
  CreditCard,
  Dumbbell,
  ExternalLink,
  FileUp,
  Footprints,
  Gamepad2,
  Gem,
  Gift,
  Headphones,
  ImagePlus,
  Laptop,
  Link2,
  Loader2,
  Music,
  Pencil,
  Puzzle,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Undo2,
  Utensils,
  Wand2,
  Watch,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { api } from "@/lib/api";
import { formatMoney, parseMoney, MAX_IMPORT } from "@/lib/format";
import { htmlToListText, parseList, storeFromUrl, type ParsedGift } from "@/lib/parseList";
import { playPop } from "@/lib/sound";
import { SparkleBurst } from "../motion/CameraRig";
import { Button, Confirm, Field, Modal, Pill, avatarColors, useToast } from "../ui";
import type { GiftT } from "./useExchange";

export type ClaimView = "none" | "mine-reserved" | "mine-purchased" | "other-reserved" | "other-purchased";

export type GiftSort = "featured" | "az" | "price-asc" | "price-desc";

export function sortGifts<T extends { title: string; priceCents?: number | null; starred?: boolean | null; createdAt: number }>(
  items: T[],
  sort: GiftSort,
  isTaken?: (item: T) => boolean,
): T[] {
  return items.slice().sort((a, b) => {
    if (isTaken) {
      const aTaken = isTaken(a) ? 1 : 0;
      const bTaken = isTaken(b) ? 1 : 0;
      if (aTaken !== bTaken) return aTaken - bTaken;
    }
    if (sort === "az") {
      return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
    }
    if (sort === "price-asc") {
      const ap = a.priceCents ?? Number.POSITIVE_INFINITY;
      const bp = b.priceCents ?? Number.POSITIVE_INFINITY;
      if (ap !== bp) return ap - bp;
      return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
    }
    if (sort === "price-desc") {
      const ap = a.priceCents ?? -1;
      const bp = b.priceCents ?? -1;
      if (ap !== bp) return bp - ap;
      return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
    }
    // "featured": Top wishes first, then order added
    return Number(!!b.starred) - Number(!!a.starred) || a.createdAt - b.createdAt;
  });
}

export function GiftSortControl({ value, onChange }: { value: GiftSort; onChange: (v: GiftSort) => void }) {
  return (
    <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-card px-2.5 py-1 text-[12px] font-semibold text-pine shadow-xs">
      <ArrowUpDown className="h-3.5 w-3.5 text-muted" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as GiftSort)}
        aria-label="Sort wishlist items"
        className="cursor-pointer bg-transparent pr-1 text-[12px] font-semibold text-pine outline-none"
      >
        <option value="featured">Top wishes first</option>
        <option value="az">Name: A → Z</option>
        <option value="price-asc">Price: Low → High</option>
        <option value="price-desc">Price: High → Low</option>
      </select>
    </label>
  );
}

export function claimView(gift: GiftT, myClaimIds: Set<string>): ClaimView {
  const c = gift.claim;
  if (!c) return "none";
  const mine = myClaimIds.has(c.id);
  if (c.status === "purchased") return mine ? "mine-purchased" : "other-purchased";
  return mine ? "mine-reserved" : "other-reserved";
}

type IconComp = ComponentType<{ className?: string }>;

const ITEM_CATEGORIES: Array<{ re: RegExp; Icon: IconComp; bg: string; fg: string; label: string }> = [
  { re: /\b(stanley|yeti|owala|hydro\s?flask|tumbler|mug|cup|bottle|coffee|espresso|kettle|pour.?over|matcha|tea)\b/i, Icon: Coffee, bg: "#f6ebd4", fg: "#8f5b22", label: "Drinkware" },
  { re: /\b(shoe|sneaker|boot|ugg|croc|birkenstock|slipper|sock|running|nike|adidas|jordan|hoka|vans|converse)\b/i, Icon: Footprints, bg: "#e4efe9", fg: "#214337", label: "Footwear" },
  { re: /\b(headphone|airpod|earbud|speaker|sonos|bose|jbl|beats|vinyl|record|turntable|guitar|music)\b/i, Icon: Headphones, bg: "#e7eaf5", fg: "#2d3b66", label: "Audio" },
  { re: /\b(nintendo|playstation|ps5|xbox|switch|steam|controller|video\s?game|gaming|eshop|roblox|vbucks)\b/i, Icon: Gamepad2, bg: "#ece6f6", fg: "#4a3272", label: "Gaming" },
  { re: /\b(lego|puzzle|board\s?game|wingspan|catan|toy|doll|tracing|craft|drawing|marker|art\s?set|sticker|playset)\b/i, Icon: Puzzle, bg: "#f9e8df", fg: "#a84a36", label: "Games & Toys" },
  { re: /\b(book|novel|hardcover|paperback|kindle|journal|diary|notebook|cookbook|manga|comic)\b/i, Icon: BookOpen, bg: "#f3ecd8", fg: "#5e4622", label: "Books" },
  { re: /\b(shirt|hoodie|sweater|jacket|coat|flannel|pullover|fleece|vest|pajama|leotard|legging|jogger|pant|jeans|hat|beanie|scarf|glove)\b/i, Icon: Shirt, bg: "#e3eee8", fg: "#1f4d3d", label: "Apparel" },
  { re: /\b(bag|purse|tote|backpack|duffel|luggage|wallet|belt\s?bag|lululemon|beis|clutch|pouch)\b/i, Icon: ShoppingBag, bg: "#f5e6e1", fg: "#8c4637", label: "Bags" },
  { re: /\b(watch|apple\s?watch|garmin|oura|fitbit|clock)\b/i, Icon: Watch, bg: "#e6ecee", fg: "#244048", label: "Wearable" },
  { re: /\b(ring|necklace|bracelet|earring|jewelry|pendant|gold|silver|diamond|pandora|kendra|mejuri)\b/i, Icon: Gem, bg: "#faf0d7", fg: "#9a6b19", label: "Jewelry" },
  { re: /\b(skincare|lip|mask|perfume|cologne|makeup|serum|lotion|moisturizer|sephora|ulta|laneige|glossier|sol\s?de|scent|beauty|hair)\b/i, Icon: Sparkles, bg: "#f9e7ee", fg: "#8e3a5c", label: "Beauty" },
  { re: /\b(blanket|throw|pillow|sheet|towel|candle|robe|bedding|lamp|frame|decor|vase)\b/i, Icon: BedDouble, bg: "#f4ece2", fg: "#6e4e35", label: "Cozy Home" },
  { re: /\b(grill|skillet|cast\s?iron|thermometer|knife|pan|pot|mixer|blender|air\s?fryer|kitchen|baking|apron|le\s?creuset|ninja|breville)\b/i, Icon: Utensils, bg: "#f7e8dc", fg: "#964b25", label: "Kitchen" },
  { re: /\b(golf|ball|club|dumbbell|pilates|yoga|gym|fitness|pickleball|tennis|bike|camp|tent|fishing|hiking)\b/i, Icon: Dumbbell, bg: "#e2eee5", fg: "#1e5138", label: "Sports" },
  { re: /\b(ipad|laptop|macbook|iphone|charger|anker|cable|mouse|keyboard|monitor|tablet|smart\s?home|gadget|tech)\b/i, Icon: Laptop, bg: "#e5edf4", fg: "#24435f", label: "Tech" },
  { re: /\b(camera|polaroid|instax|lens|tripod|gopro)\b/i, Icon: Camera, bg: "#eaebef", fg: "#343b4a", label: "Photo" },
  { re: /\b(gift\s?card|certificate|voucher)\b/i, Icon: CreditCard, bg: "#f7eed6", fg: "#8d6218", label: "Gift Card" },
  { re: /\b(concert|ticket|album|spotify)\b/i, Icon: Music, bg: "#ece7f5", fg: "#4d3575", label: "Music" },
];

function classifyItem(title: string) {
  for (const cat of ITEM_CATEGORIES) {
    if (cat.re.test(title)) return cat;
  }
  const [bg, fg] = avatarColors(title);
  return { Icon: Gift, bg, fg, label: "" };
}

function shortItemBadge(title: string): string {
  const words = title
    .replace(/[^a-z0-9\s'-]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
  return words.slice(0, 2).join(" ") || title.slice(0, 12);
}

export function Thumb({ gift, compact }: { gift: Pick<GiftT, "imageUrl" | "store" | "title" | "url">; compact?: boolean }) {
  const [broken, setBroken] = useState(false);
  const [lastUrl, setLastUrl] = useState(gift.imageUrl);
  if (gift.imageUrl !== lastUrl) {
    setLastUrl(gift.imageUrl);
    setBroken(false);
  }
  if (gift.imageUrl && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={gift.imageUrl}
        alt={gift.title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`h-full w-full object-contain transition-transform duration-300 group-hover:scale-105 ${compact ? "p-1" : "p-1.5"}`}
      />
    );
  }
  const cat = classifyItem(gift.title);
  const Icon = cat.Icon;
  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-center gap-1 px-1.5 text-center"
      style={{ background: cat.bg, color: cat.fg }}
    >
      <Icon className={compact ? "h-5 w-5" : "h-7 w-7"} />
      {!compact ? (
        <span className="max-w-full truncate rounded-full bg-white/75 px-1.5 py-[1px] text-[9.5px] font-bold leading-tight text-ink/80">
          {cat.label || shortItemBadge(gift.title)}
        </span>
      ) : null}
    </div>
  );
}

export function OverBudgetSummaryBanner({
  count,
  budgetCents,
  isMine = false,
}: {
  count: number;
  budgetCents?: number | null;
  isMine?: boolean;
}) {
  if (!count || budgetCents == null) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-[13.5px] text-red-900 shadow-sm"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
      <div>
        <span className="font-bold">
          {count} {count === 1 ? "item is" : "items are"} over the {formatMoney(budgetCents)} spending limit.
        </span>{" "}
        {isMine
          ? "Items highlighted in red exceed the group budget — you can keep them as stretch ideas or edit/swap them."
          : "Items highlighted in red exceed the group budget — double-check before reserving or buying."}
      </div>
    </div>
  );
}

export type DealOption = {
  store: string;
  title: string;
  priceCents: number | null;
  savingsCents: number | null;
  url: string;
  note: string | null;
};

type DealLookupState = {
  summary: string;
  deals: DealOption[];
  googleShoppingUrl: string;
};

export function GiftCard({
  gift,
  budgetCents,
  mode,
  claim = "none",
  buyerName,
  onEdit,
  onToggleStar,
  onApplyDeal,
  onShop,
  busy,
}: {
  gift: GiftT;
  budgetCents?: number | null;
  mode: "mine" | "shop";
  claim?: ClaimView;
  buyerName?: string | null;
  onEdit?: () => void;
  onToggleStar?: () => void;
  onApplyDeal?: (deal: DealOption) => Promise<void> | void;
  onShop?: (action: "reserve" | "purchase" | "release", priceCents?: number | null) => void;
  busy?: boolean;
}) {
  const over = budgetCents != null && gift.priceCents != null && gift.priceCents > budgetCents;
  const overBy = over ? gift.priceCents! - budgetCents! : 0;
  const safeClaim: ClaimView = mode === "mine" ? "none" : claim;
  const safeBuyer = mode === "mine" ? null : buyerName || null;
  const taken = safeClaim === "other-reserved" || safeClaim === "other-purchased";
  const [burst, setBurst] = useState(0);
  const [dealsOpen, setDealsOpen] = useState(false);
  const [dealsLoading, setDealsLoading] = useState(false);
  const [dealsError, setDealsError] = useState("");
  const [dealsData, setDealsData] = useState<DealLookupState | null>(null);
  const [applyingIdx, setApplyingIdx] = useState<number | null>(null);
  const [appliedIdx, setAppliedIdx] = useState<number | null>(null);

  const fetchDeals = async () => {
    setDealsOpen(true);
    setDealsLoading(true);
    setDealsError("");
    try {
      const res = await api<DealLookupState>("findDeals", {
        title: gift.title,
        priceCents: gift.priceCents ?? null,
        store: gift.store ?? null,
        size: gift.size ?? null,
        color: gift.color ?? null,
      });
      setDealsData(res);
    } catch (err) {
      setDealsError((err as Error).message || "Couldn't check store prices right now.");
    } finally {
      setDealsLoading(false);
    }
  };

  const handleFindDeals = () => {
    if (dealsOpen && !dealsLoading) {
      setDealsOpen(false);
      return;
    }
    if (dealsData) {
      setDealsOpen(true);
      return;
    }
    void fetchDeals();
  };

  const handleShop = (action: "reserve" | "purchase" | "release", dealPriceCents?: number | null) => {
    if (action === "reserve" || action === "purchase") {
      setBurst((b) => b + 1);
      playPop();
    }
    onShop?.(action, dealPriceCents);
  };

  const handleApplyDeal = async (deal: DealOption, idx: number) => {
    if (!onApplyDeal || applyingIdx !== null) return;
    setApplyingIdx(idx);
    try {
      await onApplyDeal(deal);
      setBurst((b) => b + 1);
      playPop();
      setAppliedIdx(idx);
    } finally {
      setApplyingIdx(null);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.25 }}
      className={`card group relative overflow-hidden transition-shadow hover:shadow-[var(--shadow-lg)] ${
        over && !taken
          ? "border-red-300 bg-[#fff8f7] ring-1 ring-red-400/75"
          : gift.starred && !taken
            ? "ring-1 ring-gold/65"
            : ""
      } ${taken ? "bg-paper/80 opacity-80" : ""}`}
    >
      <SparkleBurst burstKey={burst} />
      {safeClaim === "other-purchased" ? (
        <div className="flex items-center gap-2 bg-pine px-3 py-1.5 text-[12px] font-semibold text-cream">
          <Check className="h-3.5 w-3.5 shrink-0 text-gold" />
          <span>
            Already bought {safeBuyer ? `by ${safeBuyer}` : "by someone"} — pick another gift so nobody doubles up
          </span>
        </div>
      ) : safeClaim === "other-reserved" ? (
        <div className="flex items-center gap-2 bg-amber-100 px-3 py-1.5 text-[12px] font-semibold text-amber-950">
          <ShoppingBag className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          <span>
            Reserved {safeBuyer ? `by ${safeBuyer}` : "by someone"} — pick another gift so nobody doubles up
          </span>
        </div>
      ) : over ? (
        <div className="flex items-center gap-2 bg-red-600 px-3 py-1.5 text-[12px] font-semibold text-white">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            Over the {formatMoney(budgetCents)} limit by {formatMoney(overBy)}
            {mode === "shop" ? " — heads up before you buy" : " — over group spending limit"}
          </span>
        </div>
      ) : null}
      <div className="flex gap-3 p-3">
        {gift.url ? (
          <a
            href={gift.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            aria-label={`View ${gift.title}`}
            className="h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl border border-[var(--line)] bg-white transition hover:border-pine/40 hover:ring-2 hover:ring-gold/70"
          >
            <Thumb gift={gift} />
          </a>
        ) : (
          <div className="h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl border border-[var(--line)] bg-white">
            <Thumb gift={gift} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {gift.url ? (
                <a
                  href={gift.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={`line-clamp-2 block text-[14.5px] font-semibold leading-snug transition hover:text-pine hover:underline decoration-gold/80 underline-offset-2 ${
                    taken ? "text-ink/55 line-through" : "text-ink"
                  }`}
                >
                  {gift.title}
                </a>
              ) : (
                <div className={`line-clamp-2 text-[14.5px] font-semibold leading-snug ${taken ? "text-ink/55 line-through" : "text-ink"}`}>
                  {gift.title}
                </div>
              )}
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
                {gift.store ? <span>{gift.store}</span> : null}
                {gift.size ? <span>Size {gift.size}</span> : null}
                {gift.color ? <span>{gift.color}</span> : null}
              </div>
            </div>
            {gift.priceCents != null ? (
              <div className={`shrink-0 font-display text-[18px] font-bold ${taken ? "text-muted line-through" : over ? "text-red-700" : "text-pine"}`}>
                {formatMoney(gift.priceCents)}
              </div>
            ) : null}
          </div>
          {gift.note ? <div className="mt-1 line-clamp-2 text-[12.5px] italic text-ink/70">{gift.note}</div> : null}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {gift.starred ? (
              <Pill tone="gold">
                <Star className="h-3 w-3 fill-current" /> Top wish
              </Pill>
            ) : null}
            {safeClaim === "mine-reserved" ? <Pill tone="gold">You reserved this</Pill> : null}
            {safeClaim === "mine-purchased" ? (
              <Pill tone="pine">
                <Check className="h-3 w-3" /> You bought this
              </Pill>
            ) : null}
            {safeClaim === "other-reserved" ? (
              <Pill tone="gold">Someone reserved this</Pill>
            ) : null}
            {safeClaim === "other-purchased" ? (
              <Pill tone="pine">
                <Check className="h-3 w-3" /> Already bought
              </Pill>
            ) : null}
            <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
              {!taken ? (
                <button
                  type="button"
                  onClick={handleFindDeals}
                  title="Search online stores on demand for a better price"
                  className={`inline-flex h-8 items-center gap-1 rounded-[10px] px-2.5 text-[12.5px] font-semibold transition ${
                    dealsOpen
                      ? "bg-teal/35 text-pine ring-1 ring-pine/20"
                      : "bg-pine/[0.05] text-pine hover:bg-teal/30"
                  }`}
                >
                  {dealsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Tag className="h-3.5 w-3.5 text-coral-2" />}
                  <span>{dealsOpen ? "Hide deals" : "Find deal"}</span>
                </button>
              ) : null}
              {gift.url ? (
                <a
                  href={gift.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex h-8 items-center gap-1 rounded-[10px] px-2.5 text-[13px] font-semibold text-pine hover:bg-pine/[0.06]"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View
                </a>
              ) : null}
              {mode === "mine" && onToggleStar ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!gift.starred) {
                      setBurst((b) => b + 1);
                      playPop();
                    }
                    onToggleStar();
                  }}
                  aria-label={gift.starred ? "Remove top wish star" : "Mark as top wish"}
                  title={gift.starred ? "Top wish" : "Mark as top wish"}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition ${
                    gift.starred ? "bg-gold/25 text-[#9b6918]" : "text-muted hover:bg-pine/[0.06] hover:text-pine"
                  }`}
                >
                  <Star className={`h-4 w-4 ${gift.starred ? "fill-current" : ""}`} />
                </button>
              ) : null}
              {mode === "mine" && onEdit ? (
                <Button size="sm" variant="ghost" onClick={onEdit} icon={<Pencil className="h-3.5 w-3.5" />}>
                  Edit
                </Button>
              ) : null}
              {mode === "shop" && onShop ? (
                safeClaim === "none" ? (
                  <>
                    <Button size="sm" variant="secondary" loading={busy} onClick={() => handleShop("reserve")}>
                      Reserve
                    </Button>
                    <Button size="sm" variant="primary" disabled={busy} onClick={() => handleShop("purchase")} icon={<ShoppingBag className="h-3.5 w-3.5" />}>
                      Bought it
                    </Button>
                  </>
                ) : safeClaim === "mine-reserved" ? (
                  <>
                    <Button size="sm" variant="ghost" loading={busy} onClick={() => handleShop("release")}>
                      Release
                    </Button>
                    <Button size="sm" variant="primary" disabled={busy} onClick={() => handleShop("purchase")} icon={<ShoppingBag className="h-3.5 w-3.5" />}>
                      Bought it
                    </Button>
                  </>
                ) : safeClaim === "mine-purchased" ? (
                  <Button size="sm" variant="ghost" loading={busy} onClick={() => handleShop("release")} icon={<Undo2 className="h-3.5 w-3.5" />}>
                    Undo
                  </Button>
                ) : null
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {dealsOpen && !taken ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-[var(--line)] bg-[#f9f6ee]"
          >
            <div className="p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-pine">
                  <Sparkles className="h-3.5 w-3.5 text-gold-2" />
                  Live deal check
                </div>
                <button
                  type="button"
                  onClick={() => setDealsOpen(false)}
                  className="rounded-md p-1 text-muted hover:bg-pine/[0.06] hover:text-pine"
                  aria-label="Close deal finder"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {dealsLoading ? (
                <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-white px-3 py-3 text-[13px] text-muted ring-1 ring-[var(--line)]">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-pine" />
                  <span>Searching stores online for lower prices and active sales...</span>
                </div>
              ) : dealsError ? (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13px] text-coral-2 ring-1 ring-coral/30">
                  <span>{dealsError}</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setDealsData(null);
                      void fetchDeals();
                    }}
                  >
                    Try again
                  </Button>
                </div>
              ) : dealsData ? (
                <>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/80">{dealsData.summary}</p>
                  {dealsData.deals.length ? (
                    <div className="mt-2.5 grid gap-1.5">
                      {dealsData.deals.map((d, idx) => {
                        const bringsUnderBudget = over && budgetCents != null && d.priceCents != null && d.priceCents <= budgetCents;
                        const isApplied = appliedIdx === idx;
                        const isMineClaimed = safeClaim === "mine-reserved" || safeClaim === "mine-purchased";
                        return (
                          <div
                            key={`${d.store}-${idx}`}
                            className={`rounded-xl bg-white px-3 py-2.5 text-left ring-1 transition ${
                              isApplied ? "ring-emerald-400 bg-emerald-50/40" : "ring-[var(--line)] hover:ring-pine/30"
                            }`}
                          >
                            <a
                              href={d.url}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              className="flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[13px] font-bold text-pine">{d.store}</span>
                                  {d.savingsCents != null && d.savingsCents >= 100 ? (
                                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                      Save {formatMoney(d.savingsCents)}
                                    </span>
                                  ) : null}
                                  {bringsUnderBudget ? (
                                    <span className="rounded-full bg-gold/30 px-2 py-0.5 text-[11px] font-bold text-pine">
                                      Fits {formatMoney(budgetCents)} limit
                                    </span>
                                  ) : null}
                                </div>
                                <div className="truncate text-[12.5px] text-ink/85 hover:text-pine hover:underline">{d.title}</div>
                                {d.note ? <div className="mt-0.5 text-[11.5px] text-muted">{d.note}</div> : null}
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                                {d.priceCents != null ? (
                                  <span className="font-display text-[16px] font-bold text-pine">{formatMoney(d.priceCents)}</span>
                                ) : (
                                  <span className="text-[11.5px] font-semibold text-muted">Check price</span>
                                )}
                                <ExternalLink className="h-3.5 w-3.5 text-muted" />
                              </div>
                            </a>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-2">
                              <a
                                href={d.url}
                                target="_blank"
                                rel="noopener noreferrer nofollow"
                                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-muted hover:text-pine"
                              >
                                Open at {d.store} <ExternalLink className="h-3 w-3" />
                              </a>
                              {mode === "mine" && onApplyDeal ? (
                                <button
                                  type="button"
                                  disabled={applyingIdx !== null || isApplied}
                                  onClick={() => void handleApplyDeal(d, idx)}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition ${
                                    isApplied
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-pine text-cream hover:bg-pine-2 disabled:opacity-50"
                                  }`}
                                >
                                  {applyingIdx === idx ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : isApplied ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <Sparkles className="h-3 w-3 text-gold" />
                                  )}
                                  {isApplied
                                    ? "Applied to list"
                                    : d.priceCents != null
                                      ? `Use this deal (${formatMoney(d.priceCents)})`
                                      : "Use this link"}
                                </button>
                              ) : mode === "shop" && onShop && !taken ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    handleShop(
                                      isMineClaimed && safeClaim === "mine-purchased" ? "purchase" : "reserve",
                                      d.priceCents ?? undefined,
                                    );
                                    setAppliedIdx(idx);
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition ${
                                    isApplied
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-gold/30 text-pine ring-1 ring-gold/60 hover:bg-gold/50 disabled:opacity-50"
                                  }`}
                                >
                                  {isApplied ? <Check className="h-3 w-3" /> : <ShoppingBag className="h-3 w-3" />}
                                  {isApplied
                                    ? "Saved to My Shopping"
                                    : isMineClaimed
                                      ? d.priceCents != null
                                        ? `Update to ${formatMoney(d.priceCents)}`
                                        : "Reserved"
                                      : d.priceCents != null
                                        ? `Reserve at ${formatMoney(d.priceCents)}`
                                        : "Reserve this deal"}
                                </button>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
                    <span>Prices spotted via live Google Search — verify at checkout.</span>
                    <a
                      href={dealsData.googleShoppingUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1 font-semibold text-pine hover:underline"
                    >
                      Google Shopping <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

/* ---------------- Add / edit ---------------- */

type Draft = {
  title: string;
  url: string;
  price: string;
  store: string;
  size: string;
  color: string;
  imageUrl: string;
  note: string;
  starred: boolean;
};
const blank: Draft = { title: "", url: "", price: "", store: "", size: "", color: "", imageUrl: "", note: "", starred: false };

export type SavedGiftDraft = {
  title: string;
  url: string | null;
  priceCents: number | null;
  store: string | null;
  size: string | null;
  color: string | null;
  imageUrl: string | null;
  note: string | null;
  starred: boolean;
};

export function GiftForm({
  open,
  onClose,
  exchangeId,
  gift,
  budgetCents,
  targetMemberId,
  onDemoSave,
  onDemoDelete,
}: {
  open: boolean;
  onClose: () => void;
  exchangeId: string;
  gift?: GiftT | null;
  budgetCents?: number | null;
  targetMemberId?: string;
  onDemoSave?: (fields: SavedGiftDraft, giftId?: string) => void;
  onDemoDelete?: (giftId: string) => void;
}) {
  const toast = useToast();
  const [d, setD] = useState<Draft>(blank);
  const [busy, setBusy] = useState(false);
  const [filling, setFilling] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [lastOpen, setLastOpen] = useState<string | null>(null);

  const key = open ? gift?.id ?? "new" : null;
  if (key !== lastOpen) {
    setLastOpen(key);
    if (open) {
      setError("");
      setD(
        gift
          ? {
              title: gift.title,
              url: gift.url ?? "",
              price: gift.priceCents != null ? String(gift.priceCents / 100) : "",
              store: gift.store ?? "",
              size: gift.size ?? "",
              color: gift.color ?? "",
              imageUrl: gift.imageUrl ?? "",
              note: gift.note ?? "",
              starred: !!gift.starred,
            }
          : blank,
      );
    }
  }

  const set = (k: Exclude<keyof Draft, "starred">) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setD((x) => ({ ...x, [k]: e.target.value }));
  const priceCents = parseMoney(d.price);
  const over = budgetCents != null && typeof priceCents === "number" && !Number.isNaN(priceCents) && priceCents > budgetCents;

  const fill = async () => {
    if (!d.url.trim()) return setError("Paste a product link first.");
    setFilling(true);
    setError("");
    try {
      const p = await api<{ title?: string; imageUrl?: string; priceCents?: number | null; store?: string | null; size?: string; color?: string; fetched: boolean }>(
        "preview",
        { url: d.url },
      );
      setD((x) => ({
        ...x,
        title: x.title || p.title || "",
        imageUrl: p.imageUrl || x.imageUrl,
        price: x.price || (p.priceCents != null ? String(p.priceCents / 100) : ""),
        store: x.store || p.store || "",
        size: x.size || p.size || "",
        color: x.color || p.color || "",
      }));
      if (!p.fetched || (!p.title && !p.imageUrl)) {
        toast.ok("That store didn't share a preview photo. You can still upload or paste an image link below.");
      } else {
        toast.ok(p.imageUrl ? "Grabbed the product photo & details!" : "Filled in details from the link.");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setFilling(false);
    }
  };

  const attachThumbFile = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360);
      setD((x) => ({ ...x, imageUrl: `data:${compressed.mime};base64,${compressed.base64}` }));
      URL.revokeObjectURL(compressed.previewUrl);
      toast.ok("Item photo added!");
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!d.title.trim()) return setError("Give the gift a name.");
    if (Number.isNaN(priceCents)) return setError("Price should be a number, like 24.99");
    if (onDemoSave) {
      onDemoSave(
        {
          title: d.title.trim(),
          url: d.url.trim() || null,
          priceCents: priceCents ?? null,
          store: d.store.trim() || (d.url ? storeFromUrl(d.url) : null),
          size: d.size.trim() || null,
          color: d.color.trim() || null,
          imageUrl: d.imageUrl.trim() || null,
          note: d.note.trim() || null,
          starred: d.starred,
        },
        gift?.id,
      );
      toast.ok(gift ? "Saved." : "Added to your list.");
      onClose();
      return;
    }
    setBusy(true);
    try {
      await api("saveGift", {
        exchangeId,
        targetMemberId,
        giftId: gift?.id,
        title: d.title,
        url: d.url,
        priceCents,
        store: d.store || (d.url ? storeFromUrl(d.url) : ""),
        size: d.size,
        color: d.color,
        imageUrl: d.imageUrl,
        note: d.note,
        starred: d.starred,
      });
      toast.ok(gift ? "Saved." : "Added to your list.");
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal open={open} onClose={() => !busy && onClose()} title={gift ? "Edit gift" : "Add a gift"}>
        <form onSubmit={save} className="grid gap-3.5">
          <Field label="Link (optional)" hint="Paste a product link and tap Fill in to grab the name, photo and price.">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input className="input pl-9" value={d.url} onChange={set("url")} placeholder="https://..." inputMode="url" />
              </div>
              <Button type="button" variant="secondary" onClick={fill} loading={filling} icon={<Wand2 className="h-4 w-4" />}>
                Fill in
              </Button>
            </div>
          </Field>
          <Field label="What is it?">
            <input className="input" value={d.title} onChange={set("title")} placeholder="Cozy wool socks" maxLength={140} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
                <input className="input pl-7" value={d.price} onChange={set("price")} inputMode="decimal" placeholder="0.00" />
              </div>
            </Field>
            <Field label="Store">
              <input className="input" value={d.store} onChange={set("store")} placeholder="Target" maxLength={60} />
            </Field>
            <Field label="Size">
              <input className="input" value={d.size} onChange={set("size")} placeholder="M, 10, etc." maxLength={40} />
            </Field>
            <Field label="Color">
              <input className="input" value={d.color} onChange={set("color")} placeholder="Navy" maxLength={40} />
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-gold/15 px-3 py-2 text-[13.5px] font-semibold text-pine ring-1 ring-gold/40">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#214337]"
              checked={d.starred}
              onChange={(e) => setD((x) => ({ ...x, starred: e.target.checked }))}
            />
            <Star className={`h-4 w-4 text-gold-2 ${d.starred ? "fill-current" : ""}`} />
            Mark as a Top Wish (highlights it for your Secret Santa)
          </label>
          <Field label="Note (optional)">
            <textarea className="input min-h-[64px] resize-y" value={d.note} onChange={set("note")} placeholder="Any color but yellow" maxLength={400} />
          </Field>
          <Field label="Item photo (optional)" hint="Auto-filled from links, or paste an image address / upload a screenshot.">
            {d.imageUrl ? (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.imageUrl} alt="" referrerPolicy="no-referrer" className="h-14 w-14 rounded-lg object-contain" />
                <span className="flex-1 text-[12.5px] font-medium text-pine">Item photo ready</span>
                <button type="button" className="text-[12.5px] font-semibold text-muted hover:text-coral-2" onClick={() => setD((x) => ({ ...x, imageUrl: "" }))}>
                  Remove
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  className="input flex-1 text-[13px]"
                  value={d.imageUrl}
                  onChange={set("imageUrl")}
                  placeholder="https://... (direct image link)"
                  inputMode="url"
                />
                {onDemoSave ? (
                  <>
                    <Button type="button" variant="secondary" size="sm" onClick={() => photoInputRef.current?.click()} icon={<ImagePlus className="h-4 w-4" />}>
                      Photo
                    </Button>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void attachThumbFile(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </>
                ) : null}
              </div>
            )}
          </Field>
          {over ? (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-[12.5px] font-medium text-red-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>
                <strong>
                  Over the {formatMoney(budgetCents)} limit by {formatMoney((priceCents as number) - budgetCents!)}.
                </strong>{" "}
                It can still stay on your list, and everyone will see a red budget warning banner on this item.
              </span>
            </div>
          ) : null}
          {error ? <p className="text-[13px] font-medium text-coral-2">{error}</p> : null}
          <div className="sticky bottom-0 -mx-5 -mb-5 mt-2 flex items-center gap-2 border-t border-[var(--line)] bg-card/95 px-5 py-3 backdrop-blur">
            {gift ? (
              <Button type="button" variant="ghost" className="text-coral-2" onClick={() => setConfirmDelete(true)} icon={<Trash2 className="h-4 w-4" />}>
                Delete
              </Button>
            ) : null}
            <div className="ml-auto flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" loading={busy}>
                {gift ? "Save" : "Add gift"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Remove this gift?"
        body={<>&ldquo;{gift?.title}&rdquo; will come off your list. If someone already bought it, they&apos;ll get a heads-up on their shopping list.</>}
        confirmLabel="Remove"
        danger
        onConfirm={async () => {
          if (onDemoDelete && gift) {
            onDemoDelete(gift.id);
            toast.ok("Removed from your list.");
            onClose();
            return;
          }
          try {
            await api("deleteGift", { giftId: gift!.id });
            toast.ok("Removed from your list.");
            onClose();
          } catch (e) {
            toast.err(e);
          }
        }}
      />
    </>
  );
}

/* ---------------- Import (iPhone, iPad, Apple Notes & Samsung Notes) ---------------- */

export type ImportedGiftPayload = {
  title: string;
  url: string | null;
  priceCents: number | null;
  store: string | null;
  size: string | null;
  color: string | null;
  note: string | null;
  imageUrl: string | null;
};

type Row = ParsedGift & { note?: string | null; keep: boolean; price: string; imageUrl?: string; looking?: boolean };
type PreviewResult = { title?: string; imageUrl?: string; priceCents?: number | null; store?: string | null; fetched: boolean };
type AttachedImage = { id: string; previewUrl: string; base64: string; mime: string; name: string };

const MAX_IMAGES = 4;

const SAMPLE_APPLE_NOTE = `Amy's Christmas Wishlist 2026
○ Stanley Quencher 40 oz
target.com
https://www.target.com/p/stanley-quencher-40oz/-/A-8824
Size 40oz, Color Rose Quartz $45
○ Lululemon Everywhere Belt Bag $38 https://shop.lululemon.com/p/bags/everywhere-belt-bag
○ Barefoot Dreams cozy throw blanket ~$48
○ Silk pillowcase https://www.amazon.com/dp/B07P39L2N1 $29

Avoid:
Strong scented candles, anything wool (itchy)`;

const SAMPLE_SAMSUNG_NOTE = `[ ] YETI Rambler 20 oz Tumbler $35 https://www.yeti.com/drinkware/rambler-20
[ ] Kindle Paperwhite Fabric Cover around $29
[ ] Nike Everyday Cushioned Socks size L $22
1) LEGO Botanicals Mini Orchid https://www.lego.com/en-us/product/mini-orchid-10343 $29.99

Please avoid:
Coffee mugs (we have 30!)`;

async function compressImageFile(file: File, maxSide = 1400): Promise<AttachedImage> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that photo. On iPhone, try taking a screenshot or choosing JPG/PNG."));
    };
    el.src = url;
  });
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxSide || h > maxSide) {
    const scale = maxSide / Math.max(w, h);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    URL.revokeObjectURL(url);
    throw new Error("Couldn't process that image.");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  const comma = dataUrl.indexOf(",");
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    previewUrl: url,
    base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
    mime: "image/jpeg",
    name: file.name || "screenshot.jpg",
  };
}

export function ImportDialog({
  open,
  onClose,
  exchangeId,
  room,
  budgetCents,
  initialText,
  targetMemberId,
  targetName,
  onDemoCommit,
}: {
  open: boolean;
  onClose: () => void;
  exchangeId: string;
  room: number;
  budgetCents?: number | null;
  initialText?: string;
  targetMemberId?: string;
  targetName?: string;
  onDemoCommit?: (gifts: ImportedGiftPayload[], avoid: string) => void;
}) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [images, setImages] = useState<AttachedImage[]>([]);
  const [deviceTab, setDeviceTab] = useState<"ios" | "samsung">("ios");
  const [showGuide, setShowGuide] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [avoid, setAvoid] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const run = useRef(0);
  const [lookup, setLookup] = useState<{ done: number; total: number } | null>(null);

  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && initialText && !text) {
      setText(initialText.slice(0, MAX_IMPORT));
    }
  }

  const imagesRef = useRef<AttachedImage[]>([]);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  useEffect(() => {
    return () => {
      imagesRef.current.forEach((im) => URL.revokeObjectURL(im.previewUrl));
    };
  }, []);

  const clearImages = () => {
    imagesRef.current.forEach((im) => URL.revokeObjectURL(im.previewUrl));
    imagesRef.current = [];
    setImages([]);
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const hit = prev.find((p) => p.id === id);
      if (hit) URL.revokeObjectURL(hit.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  // Look up every link (three at a time) and fill in the real product photo, name, and price.
  const fillFromLinks = async (list: Row[]) => {
    const mine = ++run.current;
    const todo = list.map((r, i) => (r.url ? i : -1)).filter((i) => i >= 0);
    if (!todo.length) return;
    let done = 0;
    setLookup({ done: 0, total: todo.length });
    const patch = (i: number, fn: (r: Row) => Row) => {
      if (run.current === mine) setRows((x) => (x ? x.map((y, j) => (j === i ? fn(y) : y)) : x));
    };
    const worker = async () => {
      while (todo.length && run.current === mine) {
        const i = todo.shift()!;
        patch(i, (r) => ({ ...r, looking: true }));
        let p: PreviewResult | null = null;
        try {
          p = await api<PreviewResult>("preview", { url: list[i].url });
        } catch {
          p = null;
        }
        patch(i, (r) => ({
          ...r,
          looking: false,
          title: p?.title && r.titleFromLink ? p.title : r.title,
          titleFromLink: p?.title && r.titleFromLink ? false : r.titleFromLink,
          price: !r.price && p?.priceCents != null ? String(p.priceCents / 100) : r.price,
          imageUrl: p?.imageUrl ?? r.imageUrl,
          store: r.store ?? p?.store ?? null,
        }));
        done++;
        if (run.current === mine) setLookup({ done, total: list.filter((r) => r.url).length });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (run.current === mine) setLookup(null);
  };

  const reset = () => {
    run.current++;
    setLookup(null);
    setText("");
    clearImages();
    setAiBusy(false);
    setRows(null);
    setAvoid("");
    setError("");
    setDragging(false);
  };

  const close = () => {
    if (busy || aiBusy) return;
    reset();
    onClose();
  };

  const attachImages = async (fileList: FileList | File[] | null | undefined) => {
    if (!fileList) return;
    const files = Array.from(fileList);
    if (!files.length) return;
    setError("");
    const slots = MAX_IMAGES - imagesRef.current.length;
    if (slots <= 0) {
      setError(`You can attach up to ${MAX_IMAGES} screenshots at once.`);
      return;
    }
    const chosen = files.slice(0, slots);
    const added: AttachedImage[] = [];
    for (const f of chosen) {
      if (!f.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)) {
        setError("Choose screenshots or photos from your Camera Roll (JPG, PNG, WebP).");
        continue;
      }
      if (f.size > 18_000_000) {
        setError("One of those photos is too big. Try a regular screenshot.");
        continue;
      }
      try {
        added.push(await compressImageFile(f));
      } catch (e) {
        setError((e as Error).message);
      }
    }
    if (added.length) {
      setImages((prev) => [...prev, ...added].slice(0, MAX_IMAGES));
      toast.ok(`Added ${added.length} ${added.length === 1 ? "screenshot" : "screenshots"}.`);
    }
  };

  /**
   * One-tap paste tailored for iPhone / iPad Apple Notes & Samsung Notes!
   * Reads rich HTML links AND clipboard images when supported, falling back to readText().
   */
  const pasteFromClipboard = async () => {
    setError("");
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.read === "function") {
        const items = await navigator.clipboard.read();
        let grabbedText = "";
        const grabbedImgs: File[] = [];
        for (const item of items) {
          if (item.types.includes("text/html")) {
            const blob = await item.getType("text/html");
            const html = await blob.text();
            if (/<a\s/i.test(html)) {
              const converted = htmlToListText(html).trim();
              if (converted) grabbedText = grabbedText ? `${grabbedText}\n${converted}` : converted;
            }
          }
          if (!grabbedText && item.types.includes("text/plain")) {
            const blob = await item.getType("text/plain");
            const plain = (await blob.text()).trim();
            if (plain) grabbedText = plain;
          }
          const imgType = item.types.find((t) => t.startsWith("image/"));
          if (imgType) {
            const blob = await item.getType(imgType);
            grabbedImgs.push(new File([blob], "clipboard-screenshot.png", { type: imgType }));
          }
        }
        if (grabbedImgs.length) await attachImages(grabbedImgs);
        if (grabbedText) {
          setText((prev) => (prev.trim() ? `${prev.trim()}\n${grabbedText}` : grabbedText).slice(0, MAX_IMPORT));
          toast.ok("Pasted from your clipboard! Tap Read my list.");
          return;
        }
        if (grabbedImgs.length) return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.readText === "function") {
        const clip = (await navigator.clipboard.readText()).trim();
        if (clip) {
          setText((prev) => (prev.trim() ? `${prev.trim()}\n${clip}` : clip).slice(0, MAX_IMPORT));
          toast.ok("Pasted from your clipboard! Tap Read my list.");
          return;
        }
      }
      textRef.current?.focus();
      setError("Nothing was on your clipboard yet — copy your Apple Note or Samsung Note first, or tap the box below and hit Paste.");
    } catch {
      // iOS Safari may block programmatic clipboard read without direct paste gesture in the box.
      textRef.current?.focus();
      toast.ok("Tap inside the box below and choose Paste (iPhone keeps rich Apple Notes links!).");
    }
  };

  const aiReview = async () => {
    setError("");
    if (!text.trim() && !images.length) return setError("Paste a list or add a screenshot first.");
    if (onDemoCommit) {
      // Offline demo fallback: parse text or synthesize sample items from attached screenshot
      const parsed = text.trim()
        ? parseList(text)
        : parseList(SAMPLE_APPLE_NOTE);
      const next: Row[] = parsed.gifts.map((g) => ({
        ...g,
        keep: true,
        price: g.priceCents != null ? String(g.priceCents / 100) : "",
      }));
      setRows(next);
      setAvoid(parsed.avoid);
      void fillFromLinks(next);
      return;
    }
    setAiBusy(true);
    try {
      const parsed = await api<{ gifts: Array<ParsedGift & { note?: string | null }>; avoid: string }>("aiParseList", {
        text,
        images: images.map((im) => ({ base64: im.base64, mime: im.mime })),
      });
      if (!parsed.gifts.length && !parsed.avoid) {
        return setError("Couldn't spot any gift items in that. Try a clearer screenshot or put one item per line.");
      }
      const next: Row[] = parsed.gifts.map((g) => ({
        ...g,
        keep: true,
        price: g.priceCents != null ? String(g.priceCents / 100) : "",
      }));
      setRows(next);
      setAvoid(parsed.avoid);
      void fillFromLinks(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAiBusy(false);
    }
  };

  const review = () => {
    setError("");
    if (images.length) {
      void aiReview();
      return;
    }
    if (/^\s*https:\/\/(www\.)?icloud\.com\/notes\//i.test(text.trim()) && text.trim().split(/\s+/).length === 1) {
      return setError("That's an iCloud Note link — open the note on your iPhone/iPad, tap Select All → Copy, then tap 'Paste from Apple Notes' above.");
    }
    const parsed = parseList(text);
    if (!parsed.gifts.length && !parsed.avoid) {
      void aiReview();
      return;
    }
    const next = parsed.gifts.map((g) => ({ ...g, keep: true, price: g.priceCents != null ? String(g.priceCents / 100) : "" }));
    setRows(next);
    setAvoid(parsed.avoid);
    void fillFromLinks(next);
  };

  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items || []);
    const imgFiles = items
      .filter((it) => it.type.startsWith("image/"))
      .map((it) => it.getAsFile())
      .filter((f): f is File => !!f);
    if (imgFiles.length) {
      e.preventDefault();
      void attachImages(imgFiles);
      return;
    }
    const html = e.clipboardData.getData("text/html");
    if (html && /<a\s/i.test(html)) {
      const converted = htmlToListText(html);
      if (converted.trim()) {
        e.preventDefault();
        const el = e.currentTarget;
        const next = text.slice(0, el.selectionStart) + converted + text.slice(el.selectionEnd);
        setText(next.slice(0, MAX_IMPORT));
      }
    }
  };

  const onFile = async (fileList: FileList | null | undefined) => {
    if (!fileList || !fileList.length) return;
    const files = Array.from(fileList);
    const imgFiles = files.filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
    if (imgFiles.length) await attachImages(imgFiles);
    const docFile = files.find((f) => !imgFiles.includes(f));
    if (!docFile) return;
    if (docFile.size > 300_000) return setError("That file is too big. Try a shorter note.");
    if (/\.(html?|htm)$/i.test(docFile.name) || docFile.type === "text/html") {
      const converted = htmlToListText(await docFile.text());
      setText((prev) => (prev.trim() ? `${prev.trim()}\n${converted}` : converted).slice(0, MAX_IMPORT));
      return;
    }
    if (!/\.(txt|md|markdown|text)$/i.test(docFile.name) && !docFile.type.startsWith("text/")) {
      return setError("Choose screenshots, .txt, .md, or exported .html note files.");
    }
    const raw = await docFile.text();
    setText((prev) => (prev.trim() ? `${prev.trim()}\n${raw}` : raw).slice(0, MAX_IMPORT));
  };

  const onDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      await onFile(e.dataTransfer.files);
      return;
    }
    const html = e.dataTransfer.getData("text/html");
    const plain = e.dataTransfer.getData("text/plain") || e.dataTransfer.getData("text/uri-list");
    const incoming = html && /<a\s/i.test(html) ? htmlToListText(html) : plain;
    if (incoming.trim()) {
      setText((prev) => (prev.trim() ? `${prev.trim()}\n${incoming.trim()}` : incoming.trim()).slice(0, MAX_IMPORT));
      toast.ok("Dropped right into your wishlist!");
    }
  };

  const kept = rows?.filter((r) => r.keep && r.title.trim()) ?? [];

  const save = async () => {
    setError("");
    const bad = kept.find((r) => Number.isNaN(parseMoney(r.price)));
    if (bad) return setError(`Check the price on "${bad.title}".`);
    if (kept.length > room) return setError(`You have room for ${room} more. Untick a few.`);
    const payload: ImportedGiftPayload[] = kept.map((x) => ({
      title: x.title.trim(),
      url: x.url,
      priceCents: parseMoney(x.price),
      store: x.store,
      size: x.size,
      color: x.color,
      note: x.note ?? null,
      imageUrl: x.imageUrl?.startsWith("https://") || x.imageUrl?.startsWith("data:image/") ? x.imageUrl : null,
    }));
    if (onDemoCommit) {
      onDemoCommit(payload, avoid);
      toast.ok(`Added ${payload.length} ${payload.length === 1 ? "gift" : "gifts"} to ${targetName ? `${targetName}'s` : "your"} list.`);
      reset();
      onClose();
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ added: number }>("importGifts", {
        exchangeId,
        targetMemberId,
        gifts: payload,
        avoid,
      });
      toast.ok(`Added ${r.added} ${r.added === 1 ? "gift" : "gifts"} to ${targetName ? `${targetName}'s` : "your"} list.`);
      reset();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={rows ? "Review your gifts" : targetName ? `Import into ${targetName}'s list` : "Import from Apple Notes or phone"}
      wide
    >
      <AnimatePresence mode="wait">
        {!rows ? (
          <motion.div
            key="paste"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`rounded-2xl transition ${dragging ? "ring-2 ring-gold ring-offset-4 ring-offset-card" : ""}`}
          >
            {/* Big thumb-friendly iPhone / iPad / Samsung action bar */}
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={pasteFromClipboard}
                disabled={aiBusy}
                icon={<ClipboardPaste className="h-4 w-4 text-gold" />}
                className="w-full"
              >
                Paste from Apple Notes
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => imgRef.current?.click()}
                disabled={aiBusy || images.length >= MAX_IMAGES}
                icon={<Camera className="h-4 w-4 text-coral-2" />}
                className="w-full"
              >
                {images.length ? `Add more screenshots (${images.length}/${MAX_IMAGES})` : "Snap / pick screenshots (up to 4)"}
              </Button>
            </div>

            {/* Phone-specific quick guide (iPhone/iPad first, Samsung second) */}
            <div className="mt-3 rounded-xl bg-paper px-3.5 py-2.5 ring-1 ring-[var(--line)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowGuide((s) => !s)}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-pine hover:text-pine-2"
                >
                  <Smartphone className="h-3.5 w-3.5 text-coral-2" />
                  {showGuide ? "Hide phone import tips" : "How to import from iPhone, iPad, or Samsung"}
                </button>
                <div className="flex items-center gap-1 rounded-lg bg-pine/[0.06] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setDeviceTab("ios");
                      setShowGuide(true);
                    }}
                    className={`rounded-md px-2 py-0.5 transition ${deviceTab === "ios" ? "bg-pine text-cream" : "text-pine"}`}
                  >
                    iPhone / iPad
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeviceTab("samsung");
                      setShowGuide(true);
                    }}
                    className={`rounded-md px-2 py-0.5 transition ${deviceTab === "samsung" ? "bg-pine text-cream" : "text-pine"}`}
                  >
                    Samsung / Android
                  </button>
                </div>
              </div>
              {showGuide ? (
                <div className="mt-2.5 border-t border-[var(--line)] pt-2.5 text-[12.5px] leading-relaxed text-ink/80">
                  {deviceTab === "ios" ? (
                    <ol className="list-decimal space-y-1 pl-4">
                      <li>
                        <span className="font-semibold text-pine">Fastest (Apple Notes):</span> Open your wishlist note, press &amp; hold any word →{" "}
                        <span className="font-semibold">Select All → Copy</span>, then tap <span className="font-semibold">Paste from Apple Notes</span> above. Rich links &amp; checklists come right through!
                      </li>
                      <li>
                        <span className="font-semibold text-pine">Long list or Amazon cart?</span> Take up to 4 screenshots and tap{" "}
                        <span className="font-semibold">Snap / pick screenshots</span> — AI reads and merges every page automatically.
                      </li>
                      <li>
                        <span className="font-semibold text-pine">iPad Split View:</span> Drag text, links, or photos straight from Apple Notes or Safari onto this window.
                      </li>
                    </ol>
                  ) : (
                    <ol className="list-decimal space-y-1 pl-4">
                      <li>
                        <span className="font-semibold text-pine">Fastest (Samsung Notes):</span> Tap <span className="font-semibold">Select All → Copy</span>, then tap{" "}
                        <span className="font-semibold">Paste from Apple Notes</span> above (checklists like <code className="text-[11px]">[ ]</code> and <code className="text-[11px]">□</code> parse cleanly).
                      </li>
                      <li>
                        <span className="font-semibold text-pine">One-tap Share Sheet:</span> Add Sealed Santa to your Home Screen, then tap{" "}
                        <span className="font-semibold">Share → Sealed Santa</span> directly from Samsung Notes, Chrome, or Amazon!
                      </li>
                      <li>
                        <span className="font-semibold text-pine">Screenshots:</span> Select up to 4 Samsung Notes or cart screenshots at once and AI will pull every item.
                      </li>
                    </ol>
                  )}
                </div>
              ) : null}
            </div>

            <textarea
              ref={textRef}
              className="input mt-3 min-h-[168px] resize-y font-mono text-[13px]"
              value={text}
              onPaste={onPaste}
              onChange={(e) => setText(e.target.value.slice(0, MAX_IMPORT))}
              placeholder={
                "Paste from Apple Notes, Samsung Notes, or iMessage here...\n\n○ Stanley Quencher 40 oz $45 https://www.target.com/...\n○ Wool socks, size L $18\n\nAvoid:\nScented candles"
              }
            />

            {/* Multi-screenshot gallery strip */}
            {images.length ? (
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {images.map((im, idx) => (
                  <div key={im.id} className="flex items-center gap-2.5 rounded-xl border border-[var(--line)] bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={im.previewUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-[var(--line)] object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-semibold text-pine">
                        Page {idx + 1}: {im.name}
                      </div>
                      <div className="text-[11.5px] text-muted">Ready for AI scan</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeImage(im.id)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-coral/10 hover:text-coral-2"
                      aria-label={`Remove screenshot ${idx + 1}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
              <div className="flex flex-wrap items-center gap-2">
                {onDemoCommit ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setText(SAMPLE_APPLE_NOTE)}
                      className="font-semibold text-pine underline decoration-gold underline-offset-2 hover:text-coral-2"
                    >
                      Load sample Apple Note
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => setText(SAMPLE_SAMSUNG_NOTE)}
                      className="font-semibold text-pine underline decoration-gold underline-offset-2 hover:text-coral-2"
                    >
                      Load sample Samsung Note
                    </button>
                  </>
                ) : (
                  <span>Tip: Rich links pasted from Apple Notes stay intact automatically.</span>
                )}
              </div>
              <span>
                {text.length.toLocaleString()} / {MAX_IMPORT.toLocaleString()}
              </span>
            </div>

            {error ? <p className="mt-1.5 text-[13px] font-medium text-coral-2">{error}</p> : null}

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <input
                ref={imgRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void attachImages(e.target.files);
                  e.target.value = "";
                }}
              />
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html,image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void onFile(e.target.files);
                  e.target.value = "";
                }}
              />
              <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()} disabled={aiBusy} icon={<FileUp className="h-4 w-4" />}>
                .txt / .html file
              </Button>
              <div className="ml-auto flex flex-wrap gap-2">
                <Button variant="ghost" onClick={close} disabled={aiBusy}>
                  Cancel
                </Button>
                {!images.length && text.trim() && !onDemoCommit ? (
                  <Button variant="secondary" onClick={aiReview} loading={aiBusy} icon={<Wand2 className="h-4 w-4" />}>
                    Smart AI read
                  </Button>
                ) : null}
                <Button onClick={review} loading={aiBusy} disabled={!text.trim() && !images.length} icon={<Sparkles className="h-4 w-4 text-gold" />}>
                  {images.length
                    ? `Read ${images.length} ${images.length === 1 ? "screenshot" : "screenshots"} with AI`
                    : "Read my list"}
                </Button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <p className="text-[13.5px] text-muted">
              Found {rows.length} {rows.length === 1 ? "item" : "items"}
              {rows.some((r) => r.url) ? ` and ${rows.filter((r) => r.url).length} ${rows.filter((r) => r.url).length === 1 ? "link" : "links"}` : ""}.
              Fix anything that looks off and untick what you don&apos;t want.
            </p>
            {lookup ? (
              <div className="mt-2 rounded-xl bg-teal/20 px-3 py-2 text-[12.5px] font-semibold text-pine">
                <div className="flex items-center gap-2">
                  <Wand2 className="h-3.5 w-3.5 animate-pulse" />
                  Getting names, prices and pictures from your links... {lookup.done} of {lookup.total}
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/70">
                  <motion.div className="h-full rounded-full bg-pine" animate={{ width: `${(lookup.done / lookup.total) * 100}%` }} />
                </div>
              </div>
            ) : null}
            {(() => {
              const overCount =
                budgetCents != null
                  ? kept.filter((r) => {
                      const pc = parseMoney(r.price);
                      return typeof pc === "number" && pc > budgetCents;
                    }).length
                  : 0;
              if (!overCount) return null;
              return (
                <div
                  role="alert"
                  className="mt-2.5 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-[12.5px] text-red-900"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>
                    <strong>
                      {overCount} {overCount === 1 ? "item is" : "items are"} over the {formatMoney(budgetCents)} spending limit.
                    </strong>{" "}
                    Untick them below, or keep them with a red budget warning banner.
                  </span>
                </div>
              );
            })()}
            <div className="mt-3 grid max-h-[46dvh] gap-2 overflow-y-auto pr-1">
              {rows.map((r, i) => {
                const pc = parseMoney(r.price);
                const over = budgetCents != null && typeof pc === "number" && pc > budgetCents;
                const overBy = over ? (pc as number) - budgetCents! : 0;
                return (
                  <div
                    key={i}
                    className={`flex items-start gap-2 rounded-xl border p-2.5 ${
                      over && r.keep ? "border-red-300 bg-red-50/70" : "border-[var(--line)] bg-white"
                    } ${r.keep ? "" : "opacity-50"}`}
                  >
                    <input
                      type="checkbox"
                      className="mt-2.5 h-4 w-4 accent-[#214337]"
                      checked={r.keep}
                      onChange={(e) => setRows((x) => x!.map((y, j) => (j === i ? { ...y, keep: e.target.checked } : y)))}
                      aria-label="Keep this item"
                    />
                    <div className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-lg border border-[var(--line)] bg-paper">
                      {r.looking ? (
                        <div className="skeleton h-full w-full rounded-none" />
                      ) : r.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.imageUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-contain p-1" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted">
                          {r.url ? <Link2 className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
                        </div>
                      )}
                    </div>
                    <div className="grid min-w-0 flex-1 gap-1.5">
                      <input
                        className="input py-1.5 text-[14px]"
                        value={r.title}
                        onChange={(e) => setRows((x) => x!.map((y, j) => (j === i ? { ...y, title: e.target.value, titleFromLink: false } : y)))}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                        <div className="relative w-24">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2">$</span>
                          <input
                            className={`input py-1 pl-5 text-[13px] ${over ? "border-red-400 font-semibold text-red-700" : ""}`}
                            value={r.price}
                            placeholder="Price"
                            inputMode="decimal"
                            onChange={(e) => setRows((x) => x!.map((y, j) => (j === i ? { ...y, price: e.target.value } : y)))}
                          />
                        </div>
                        {r.store ? <Pill>{r.store}</Pill> : null}
                        {r.size ? <Pill>Size {r.size}</Pill> : null}
                        {r.color ? <Pill>{r.color}</Pill> : null}
                        {r.url ? <Pill tone="teal">Link</Pill> : null}
                        {over ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                            <AlertTriangle className="h-3 w-3" /> +{formatMoney(overBy)} over {formatMoney(budgetCents)} limit
                          </span>
                        ) : null}
                      </div>
                      {r.note ? <div className="text-[12px] italic text-ink/70">{r.note}</div> : null}
                    </div>
                  </div>
                );
              })}
            </div>
            {avoid ? (
              <Field label="Added to your notes / please-avoids" className="mt-3">
                <textarea className="input min-h-[60px] text-[13px]" value={avoid} onChange={(e) => setAvoid(e.target.value)} />
              </Field>
            ) : null}
            {error ? <p className="mt-2 text-[13px] font-medium text-coral-2">{error}</p> : null}
            <div className="mt-4 flex items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  run.current++;
                  setLookup(null);
                  setRows(null);
                }}
              >
                Back
              </Button>
              <Button className="ml-auto" loading={busy} disabled={!kept.length && !avoid.trim()} onClick={save}>
                Add {kept.length} to {targetName ? `${targetName}'s` : "my"} list
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}
