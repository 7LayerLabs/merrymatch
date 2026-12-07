"use client";

import { Printer } from "lucide-react";
import { Button, Modal } from "../ui";

export type PrintableTag = {
  id: string;
  recipientName: string;
  giftTitle: string;
  isSecretMatch: boolean;
};

/**
 * 1-click Printable North Pole Express Gift Tags modal.
 * Uses `@media print` in globals.css so tapping Print outputs crisp cutout holiday gift tags
 * in Cormorant Garamond, Cinzel, and Pinyon Script with dashed scissors borders!
 */
export function PrintTagsModal({
  open,
  onClose,
  tags,
  buyerName,
  year,
}: {
  open: boolean;
  onClose: () => void;
  tags: PrintableTag[];
  buyerName: string;
  year: number;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Print North Pole gift tags" wide>
      <div className="print-hide mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-muted">
          Secret Santa match gifts are signed <span className="font-semibold text-pine">Your Secret Santa</span>; extra gifts are signed{" "}
          <span className="font-semibold text-pine">{buyerName}</span>. Cut along the dashed brass border.
        </p>
        <Button onClick={() => window.print()} icon={<Printer className="h-4 w-4" />}>
          Print {tags.length} {tags.length === 1 ? "tag" : "tags"}
        </Button>
      </div>

      <div id="print-gift-tags" className="grid gap-3.5 sm:grid-cols-2">
        {tags.map((tag) => (
          <div
            key={tag.id}
            className="relative overflow-hidden rounded-2xl border-2 border-dashed border-[#b9832f]/60 bg-card p-4 text-center shadow-sm"
          >
            {/* Punch-hole circle for ribbon string */}
            <span className="mx-auto mb-2 block h-3 w-3 rounded-full border border-[#b9832f] bg-paper" aria-hidden />
            <div className="font-engraved text-[9px] font-bold uppercase text-coral-2">
              North Pole Express · Dec 25, {year}
            </div>
            <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted">To</div>
            <div className="font-script text-[34px] leading-[1.1] text-pine">{tag.recipientName}</div>
            <div className="mx-auto my-2 h-px w-20 bg-gold/60" />
            <div className="text-[11px] text-muted">
              From:{" "}
              <span className="font-display text-[15px] font-semibold italic text-pine">
                {tag.isSecretMatch ? "Your Secret Santa" : buyerName}
              </span>
            </div>
            <div className="mt-2 truncate text-[10.5px] text-muted/75">{tag.giftTitle}</div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
