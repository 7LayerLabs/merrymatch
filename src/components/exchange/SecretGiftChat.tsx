"use client";

import { Lock, MessageCircle, Send } from "lucide-react";
import { useState } from "react";
import { firstName } from "@/lib/format";
import { playPop } from "@/lib/sound";
import { Avatar, Button, Pill } from "../ui";

export type GiftChatMessage = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string | null;
  body: string;
  createdAt: number;
};

const QUICK_PROMPTS = [
  "Anyone want to split a bigger gift?",
  "Does anyone know what size or color they prefer?",
  "I grabbed one of their top wishes!",
];

function formatShortTime(ts: number) {
  try {
    return new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

/**
 * Secret Family Gift Chat ("Behind-the-Scenes Huddle") attached to another person's wishlist.
 * Completely hidden from the person who owns the wishlist (enforced at both UI and InstantDB perms!).
 */
export function SecretGiftChat({
  recipientName,
  currentMemberId,
  messages,
  onSend,
}: {
  recipientName: string;
  currentMemberId: string;
  messages: GiftChatMessage[];
  onSend: (text: string) => Promise<void> | void;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const short = firstName(recipientName);

  const submit = async (textToSend?: string) => {
    const clean = (textToSend ?? draft).trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      await onSend(clean);
      if (!textToSend) setDraft("");
      playPop();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card mt-5 overflow-hidden border-pine/15">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] bg-pine/[0.04] px-5 py-3.5">
        <MessageCircle className="h-4 w-4 text-coral-2" />
        <h3 className="font-display text-[21px] font-bold text-pine">Secret family chat about {short}</h3>
        <Pill tone="pine" className="ml-auto">
          <Lock className="h-3 w-3 text-gold" /> Hidden from {short}
        </Pill>
      </div>

      <div className="p-5">
        <p className="text-[13px] text-muted">
          Coordinate ideas, check sizes, or team up on a group gift.{" "}
          <span className="font-semibold text-pine">{short} can never see this chat</span> — everyone else in the family can.
        </p>

        {messages.length ? (
          <div className="mt-4 grid max-h-[300px] gap-2.5 overflow-y-auto pr-1">
            {messages.map((msg) => {
              const mine = msg.authorId === currentMemberId;
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 rounded-2xl p-3 text-[13.5px] ${
                    mine ? "bg-pine/[0.08] ring-1 ring-pine/15" : "bg-paper ring-1 ring-[var(--line)]"
                  }`}
                >
                  <Avatar name={msg.authorName} avatar={msg.authorAvatar} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-pine">{mine ? `${msg.authorName} (You)` : msg.authorName}</span>
                      <span className="text-[11px] text-muted">{formatShortTime(msg.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-ink/90">{msg.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-paper p-3.5 ring-1 ring-[var(--line)]">
            <div className="text-[12.5px] font-medium text-muted">No messages yet — start the behind-the-scenes chat:</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={busy}
                  onClick={() => setDraft(prompt)}
                  className="rounded-full bg-white px-2.5 py-1 text-[12px] font-medium text-pine ring-1 ring-[var(--line)] transition hover:bg-gold/20"
                >
                  &ldquo;{prompt}&rdquo;
                </button>
              ))}
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="mt-4 flex gap-2"
        >
          <input
            className="input flex-1 text-[13.5px]"
            value={draft}
            maxLength={400}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Talk privately about ${short}'s gifts...`}
          />
          <Button type="submit" loading={busy} disabled={!draft.trim()} icon={<Send className="h-4 w-4" />}>
            Send
          </Button>
        </form>
      </div>
    </div>
  );
}
