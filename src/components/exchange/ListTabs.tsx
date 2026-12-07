"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Baby,
  BellRing,
  ClipboardPaste,
  ExternalLink,
  Gift,
  History,
  MailQuestion,
  MessageCircle,
  NotebookPen,
  Plus,
  Printer,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  Wand2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { firstName, formatMoney, MAX_GIFTS, MAX_NOTES, parseMoney } from "@/lib/format";
import { clearPendingShare, readPendingShare } from "@/lib/shareBuffer";
import { playPop } from "@/lib/sound";
import { Snow, Starburst } from "../art";
import { SparkleBurst } from "../motion/CameraRig";
import { PolarAuroraSky } from "../motion/NorthPoleScenes";
import { Avatar, Button, CandyBar, Empty, Pill, useToast } from "../ui";
import { Character, CHARACTERS, characterFor } from "../avatars";
import {
  claimView,
  GiftCard,
  GiftForm,
  GiftSortControl,
  ImportDialog,
  OverBudgetSummaryBanner,
  sortGifts,
  Thumb,
  type DealOption,
  type GiftSort,
} from "./gifts";
import { PrintTagsModal, type PrintableTag } from "./PrintTagsModal";
import { SecretGiftChat } from "./SecretGiftChat";
import type { GiftT, Model, Person } from "./useExchange";

/* ---------------- My List (+ Managed Kid Wishlists & Anonymous Postbox Replies) ---------------- */

export function MyListTab({ m, openImportInitially }: { m: Model; openImportInitially?: boolean }) {
  const toast = useToast();
  const me = m.me!;
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>(me.id);
  const activeOwner =
    selectedOwnerId === me.id ? me : m.managedKids.find((k) => k.id === selectedOwnerId) ?? me;
  const isManagingKid = activeOwner.id !== me.id;

  const [sort, setSort] = useState<GiftSort>("featured");
  const rawList = m.giftsByOwner.get(activeOwner.id) ?? [];
  const mine = sortGifts(rawList, sort);

  const [editing, setEditing] = useState<GiftT | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importSeed, setImportSeed] = useState<string | undefined>(undefined);
  const [quickInput, setQuickInput] = useState("");
  const [quickBusy, setQuickBusy] = useState(false);
  const [copying, setCopying] = useState(false);
  const hasEarlier = !isManagingKid && m.years.some((y) => y.year < m.ex.year);

  // Pick up shared text from /share (Samsung Share Sheet / iOS Shortcut)
  useEffect(() => {
    const shared = readPendingShare();
    if (!shared && !openImportInitially) return;
    const t = window.setTimeout(() => {
      if (shared) {
        setImportSeed(shared);
        clearPendingShare();
      }
      setImporting(true);
    }, 0);
    return () => clearTimeout(t);
  }, [openImportInitially]);

  const [mountTime] = useState(() => Date.now());
  const nudgeVisible =
    !isManagingKid &&
    !!me.nudgedAt &&
    mountTime - me.nudgedAt < 7 * 24 * 60 * 60 * 1000 &&
    mine.length <= 2;

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickInput.trim();
    if (!raw) return;
    // Multi-line Apple Notes / Samsung Notes paste -> open full Review Importer pre-loaded!
    if (raw.includes("\n") || raw.length > 140) {
      setImportSeed(raw);
      setQuickInput("");
      setImporting(true);
      return;
    }
    setQuickBusy(true);
    try {
      const isUrl = /^(https?:\/\/|www\.)/i.test(raw);
      let title = raw;
      let url = "";
      let priceCents: number | null = null;
      let store = "";
      let imageUrl = "";
      if (isUrl) {
        url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        const prev = await api<{ title?: string; priceCents?: number | null; store?: string | null; imageUrl?: string }>("preview", { url }).catch(
          () => null,
        );
        title = prev?.title || `Item from ${prev?.store || "link"}`;
        priceCents = prev?.priceCents ?? null;
        store = prev?.store ?? "";
        imageUrl = prev?.imageUrl ?? "";
      }
      await api("saveGift", {
        exchangeId: m.ex.id,
        targetMemberId: isManagingKid ? activeOwner.id : undefined,
        title,
        url,
        priceCents,
        store,
        imageUrl,
      });
      setQuickInput("");
      playPop();
      toast.ok(`Added "${title}" to ${isManagingKid ? `${firstName(activeOwner.name)}'s` : "your"} list.`);
    } catch (err) {
      toast.err(err);
    } finally {
      setQuickBusy(false);
    }
  };

  const toggleStar = async (g: GiftT) => {
    try {
      await api("toggleGiftStar", {
        exchangeId: m.ex.id,
        giftId: g.id,
        targetMemberId: isManagingKid ? activeOwner.id : undefined,
      });
    } catch (e) {
      toast.err(e);
    }
  };

  const applyDeal = async (g: GiftT, deal: DealOption) => {
    try {
      await api("saveGift", {
        exchangeId: m.ex.id,
        targetMemberId: isManagingKid ? activeOwner.id : undefined,
        giftId: g.id,
        title: g.title,
        url: deal.url || g.url || "",
        priceCents: deal.priceCents ?? g.priceCents ?? null,
        store: deal.store || g.store || "",
        size: g.size ?? "",
        color: g.color ?? "",
        imageUrl: g.imageUrl ?? "",
        note: g.note ?? "",
        starred: !!g.starred,
      });
      toast.ok(
        deal.priceCents != null
          ? `Updated to ${deal.store} (${formatMoney(deal.priceCents)}) — price & link saved!`
          : `Updated link to ${deal.store}!`,
      );
    } catch (e) {
      toast.err(e);
      throw e;
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div>
        {/* Managed Kid Wishlist Switcher */}
        {m.managedKids.length ? (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-pine/[0.05] p-1.5">
            <button
              type="button"
              onClick={() => setSelectedOwnerId(me.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-semibold transition ${
                !isManagingKid ? "bg-pine text-cream shadow-sm" : "text-pine hover:bg-white/70"
              }`}
            >
              <Avatar name={me.name} avatar={me.avatar} size={20} />
              My list
            </button>
            {m.managedKids.map((kid) => {
              const active = activeOwner.id === kid.id;
              return (
                <button
                  key={kid.id}
                  type="button"
                  onClick={() => setSelectedOwnerId(kid.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-semibold transition ${
                    active ? "bg-pine text-cream shadow-sm" : "text-pine hover:bg-white/70"
                  }`}
                >
                  <Avatar name={kid.name} avatar={kid.avatar} size={20} />
                  {firstName(kid.name)}&apos;s list
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-gold/25 text-gold" : "bg-teal/40 text-pine"}`}>
                    Kid
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Gentle anonymous wishlist nudge banner */}
        {nudgeVisible ? (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 flex items-start gap-3 rounded-2xl bg-gold/20 p-3.5 text-[13.5px] text-pine ring-1 ring-gold/50"
          >
            <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-gold-2" />
            <div>
              <span className="font-semibold">Psst! Your Secret Santa peeked at your list</span> and is hoping for a few ideas. Paste an Apple Note or add a couple links below!
            </div>
          </motion.div>
        ) : null}

        {/* Incoming Anonymous North Pole Postbox Questions */}
        {!isManagingKid && m.questionsForMe.length ? <IncomingPostboxCard questions={m.questionsForMe} /> : null}

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="font-display text-[26px] font-bold text-pine">
            {isManagingKid ? `${activeOwner.name}'s wishlist` : "My wishlist"}
          </h2>
          <Pill>
            {mine.length} / {MAX_GIFTS}
          </Pill>
          {mine.length > 1 ? <GiftSortControl value={sort} onChange={setSort} /> : null}
          <div className="ml-auto flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setImportSeed(undefined);
                setImporting(true);
              }}
              icon={<ClipboardPaste className="h-3.5 w-3.5" />}
            >
              Import Apple / Samsung Notes
            </Button>
            <Button size="sm" onClick={() => setAdding(true)} icon={<Plus className="h-3.5 w-3.5" />}>
              Add gift
            </Button>
          </div>
        </div>

        <p className="mb-3 text-[13px] text-muted">
          {isManagingKid
            ? `Managed wishlist for ${firstName(activeOwner.name)}. Family members can reserve and buy items here without double-buying.`
            : "Your family can see this list. You'll never see who reserved or bought anything, so the surprise stays a surprise."}
        </p>

        {/* Fast single-link or Apple Note quick-paste bar */}
        <form onSubmit={handleQuickAdd} className="mb-4 flex gap-2 rounded-2xl bg-card p-2 shadow-sm ring-1 ring-[var(--line)]">
          <input
            className="min-w-0 flex-1 bg-transparent px-2.5 text-[14px] text-ink outline-none placeholder:text-muted/70"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text/plain");
              if (pasted && pasted.includes("\n")) {
                e.preventDefault();
                setImportSeed(pasted);
                setImporting(true);
              }
            }}
            placeholder="Quick add: paste an Amazon/Target link, an item name, or a whole Apple Note..."
          />
          <Button type="submit" size="sm" loading={quickBusy} disabled={!quickInput.trim()} icon={<Sparkles className="h-3.5 w-3.5 text-gold" />}>
            Quick add
          </Button>
        </form>

        {mine.length ? (
          <>
            {!isManagingKid && m.ex.budgetCents != null ? (
              <OverBudgetSummaryBanner
                count={mine.filter((g) => g.priceCents != null && g.priceCents > m.ex.budgetCents!).length}
                budgetCents={m.ex.budgetCents}
                isMine
              />
            ) : null}
            <div className="grid gap-2.5">
              <AnimatePresence initial={false}>
                {mine.map((g) => (
                  <GiftCard
                    key={g.id}
                    gift={g}
                    mode="mine"
                    budgetCents={isManagingKid ? null : m.ex.budgetCents}
                    onEdit={() => setEditing(g)}
                    onToggleStar={() => toggleStar(g)}
                    onApplyDeal={(deal) => applyDeal(g, deal)}
                  />
                ))}
              </AnimatePresence>
            </div>
          </>
        ) : (
          <Empty
            icon={<Gift className="h-6 w-6" />}
            title={isManagingKid ? `${firstName(activeOwner.name)}'s list is empty` : "Your list is empty"}
            body="Copy your Apple Note or Samsung Note, upload up to 4 screenshots of a list or cart, or paste a link above."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setImporting(true)} icon={<ClipboardPaste className="h-4 w-4 text-gold" />}>
                  Import from Apple Notes / phone
                </Button>
                <Button variant="secondary" onClick={() => setAdding(true)} icon={<Plus className="h-4 w-4" />}>
                  Add one gift
                </Button>
              </div>
            }
          />
        )}
        {hasEarlier ? (
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            loading={copying}
            icon={<History className="h-3.5 w-3.5" />}
            onClick={async () => {
              setCopying(true);
              try {
                const r = await api<{ added: number; year: number }>("copyLastYearGifts", { exchangeId: m.ex.id });
                toast.ok(r.added ? `Brought over ${r.added} from ${r.year}.` : `Everything from ${r.year} is already here.`);
              } catch (e) {
                toast.err(e);
              } finally {
                setCopying(false);
              }
            }}
          >
            Bring over last year&apos;s list
          </Button>
        ) : null}
      </div>
      <div className="grid content-start gap-4 lg:sticky lg:top-24">
        <CharacterCard m={m} owner={activeOwner} />
        <NotesCard m={m} owner={activeOwner} />
      </div>
      <GiftForm
        open={adding}
        onClose={() => setAdding(false)}
        exchangeId={m.ex.id}
        targetMemberId={isManagingKid ? activeOwner.id : undefined}
        budgetCents={m.ex.budgetCents}
      />
      <GiftForm
        open={!!editing}
        onClose={() => setEditing(null)}
        exchangeId={m.ex.id}
        targetMemberId={isManagingKid ? activeOwner.id : undefined}
        gift={editing}
        budgetCents={m.ex.budgetCents}
      />
      <ImportDialog
        open={importing}
        onClose={() => {
          setImporting(false);
          setImportSeed(undefined);
        }}
        exchangeId={m.ex.id}
        targetMemberId={isManagingKid ? activeOwner.id : undefined}
        targetName={isManagingKid ? firstName(activeOwner.name) : undefined}
        initialText={importSeed}
        room={MAX_GIFTS - mine.length}
        budgetCents={m.ex.budgetCents}
      />
    </div>
  );
}

function IncomingPostboxCard({ questions }: { questions: Model["questionsForMe"] }) {
  const toast = useToast();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const reply = async (qid: string) => {
    const answer = (drafts[qid] || "").trim();
    if (!answer) return;
    setBusyId(qid);
    try {
      await api("answerSecretQuestion", { questionId: qid, answer });
      setDrafts((d) => ({ ...d, [qid]: "" }));
      toast.ok("Reply sent to your Secret Santa!");
    } catch (e) {
      toast.err(e);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="card mb-5 border-gold/50 bg-[#fffaf0] p-4">
      <div className="flex items-center gap-2">
        <MailQuestion className="h-4 w-4 text-coral-2" />
        <div className="font-display text-[19px] font-bold text-pine">North Pole Postbox</div>
        <Pill tone="gold" className="ml-auto">
          From your Secret Santa
        </Pill>
      </div>
      <div className="mt-3 grid gap-2.5">
        {questions.map((q) => (
          <div key={q.id} className="rounded-xl bg-white p-3 text-[13.5px] ring-1 ring-[var(--line)]">
            <div className="font-semibold text-pine">&ldquo;{q.question}&rdquo;</div>
            {q.answer ? (
              <div className="mt-1.5 text-[13px] text-muted">
                <span className="font-semibold text-pine">Your reply:</span> {q.answer}
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                <input
                  className="input py-1.5 text-[13.5px]"
                  value={drafts[q.id] ?? ""}
                  maxLength={320}
                  onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value }))}
                  placeholder="Write a quick reply..."
                />
                <Button
                  size="sm"
                  loading={busyId === q.id}
                  disabled={!(drafts[q.id] || "").trim()}
                  onClick={() => reply(q.id)}
                  icon={<Send className="h-3.5 w-3.5" />}
                >
                  Reply
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CharacterCard({ m, owner }: { m: Model; owner: Person }) {
  const toast = useToast();
  const isKid = owner.id !== m.me?.id;
  const current = characterFor(owner.name, owner.avatar).key;
  const [saving, setSaving] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const pick = async (key: string) => {
    if (key === current) return;
    setSaving(key);
    try {
      await api("setAvatar", { exchangeId: m.ex.id, targetMemberId: isKid ? owner.id : undefined, avatar: key });
      setBurst((b) => b + 1);
      playPop();
    } catch (e) {
      toast.err(e);
    } finally {
      setSaving(null);
    }
  };
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <div className="relative">
          <SparkleBurst burstKey={burst} />
          <motion.span key={current} className="block" initial={{ scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 14 }}>
            <Avatar name={owner.name} avatar={owner.avatar} size={46} />
          </motion.span>
        </div>
        <div>
          <div className="font-display text-[19px] font-bold text-pine">
            {isKid ? `${firstName(owner.name)}'s character` : "Your character"}
          </div>
          <p className="text-[12.5px] text-muted">Everyone sees it next to {isKid ? "their" : "your"} name.</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2">
        {CHARACTERS.map((c) => {
          const on = c.key === current;
          return (
            <motion.button
              key={c.key}
              type="button"
              title={c.label}
              aria-label={c.label}
              aria-pressed={on}
              onClick={() => pick(c.key)}
              whileHover={{ y: -2, rotate: -4 }}
              whileTap={{ scale: 0.9 }}
              className={`relative mx-auto rounded-full transition ${on ? "ring-2 ring-coral ring-offset-2 ring-offset-card" : "opacity-80 hover:opacity-100"} ${
                saving === c.key ? "animate-pulse" : ""
              }`}
            >
              <Character name={owner.name} avatar={c.key} size={40} />
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function NotesCard({ m, owner }: { m: Model; owner: Person }) {
  const toast = useToast();
  const isKid = owner.id !== m.me?.id;
  const saved = owner.notes ?? "";
  const [notes, setNotes] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastKey, setLastKey] = useState(`${owner.id}:${saved}`);
  const curKey = `${owner.id}:${saved}`;
  if (curKey !== lastKey) {
    setLastKey(curKey);
    if (!dirty || !lastKey.startsWith(`${owner.id}:`)) {
      setNotes(saved);
      setDirty(false);
    }
  }
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2">
        <NotebookPen className="h-4 w-4 text-coral-2" />
        <div className="font-display text-[19px] font-bold text-pine">Sizes, likes and please-avoids</div>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">Shirt size, favorite stores, allergies, or anything to skip.</p>
      <textarea
        className="input mt-3 min-h-[140px] resize-y text-[14px]"
        value={notes}
        maxLength={MAX_NOTES}
        onChange={(e) => {
          setNotes(e.target.value);
          setDirty(e.target.value !== saved);
        }}
        placeholder={"Shirt: L, shoes: 10.5\nLoves: Dunkin, LEGO, golf\nAvoid: candles, anything scented"}
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-[11.5px] text-muted">
          {notes.length} / {MAX_NOTES}
        </span>
        <Button
          size="sm"
          disabled={!dirty}
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api("saveNotes", { exchangeId: m.ex.id, targetMemberId: isKid ? owner.id : undefined, notes });
              setDirty(false);
              toast.ok("Notes saved.");
            } catch (e) {
              toast.err(e);
            } finally {
              setBusy(false);
            }
          }}
        >
          {dirty ? "Save notes" : "Saved"}
        </Button>
      </div>
    </div>
  );
}

/* ---------------- Family ---------------- */

export function FamilyTab({ m, person, setPerson }: { m: Model; person: string | null; setPerson: (id: string | null) => void }) {
  const others = m.people.filter((p) => p.id !== m.me?.id);
  const sorted = m.myMatch ? [...others.filter((p) => p.id === m.myMatch!.id), ...others.filter((p) => p.id !== m.myMatch!.id)] : others;
  const selected = person ? others.find((p) => p.id === person) : null;

  if (selected) return <PersonList m={m} p={selected} back={() => setPerson(null)} />;

  return (
    <div>
      <h2 className="font-display text-[26px] font-bold text-pine">Family wishlists</h2>
      <p className="mb-4 mt-1 text-[13px] text-muted">Shop for your match, or pick up something extra for anyone (including the kids!). Reserve an item so nobody doubles up.</p>
      {sorted.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((p, i) => {
            const gifts = m.giftsByOwner.get(p.id) ?? [];
            const open = gifts.filter((g) => !g.claim).length;
            const chatCount = (m.giftChatsByRecipient.get(p.id) ?? []).length;
            const isMatch = !m.isWishlistOnlyMode && m.myMatch?.id === p.id;
            return (
              <motion.button
                key={p.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.04, 0.4) }}
                onClick={() => setPerson(p.id)}
                className={`card relative flex items-center gap-3 overflow-hidden p-4 text-left transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lg)] ${
                  isMatch ? "ring-2 ring-gold" : ""
                }`}
              >
                {isMatch ? (
                  <span className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-bl-xl bg-gold px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-pine-3">
                    <Star className="h-3 w-3" /> Your match
                  </span>
                ) : p.managedByMemberId ? (
                  <span className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-bl-xl bg-teal/45 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-pine-3">
                    <Baby className="h-3 w-3" /> Kid list
                  </span>
                ) : p.wishlistOnly && !m.isWishlistOnlyMode ? (
                  <span className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-bl-xl bg-teal/35 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-pine-3">
                    Lists only
                  </span>
                ) : null}
                <Avatar name={p.name} avatar={p.avatar} size={44} />
                <div className="min-w-0">
                  <div className="truncate font-display text-[19px] font-bold text-pine">{p.name}</div>
                  <div className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
                    <span>{gifts.length ? `${gifts.length} ${gifts.length === 1 ? "idea" : "ideas"}, ${open} still open` : "No ideas yet"}</span>
                    {chatCount > 0 ? (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-pine">
                        <MessageCircle className="h-3 w-3 text-coral-2" /> {chatCount}
                      </span>
                    ) : null}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      ) : (
        <Empty icon={<Gift className="h-6 w-6" />} title="Nobody else is here yet" body="Once your family joins, their lists show up here." />
      )}
    </div>
  );
}

function PersonList({ m, p, back }: { m: Model; p: Person; back: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [sort, setSort] = useState<GiftSort>("featured");
  const raw = m.giftsByOwner.get(p.id) ?? [];
  const gifts = sortGifts(raw, sort, (g) => !!g.claim && !m.myClaimIds.has(g.claim.id));
  const isMatch = !m.isWishlistOnlyMode && m.myMatch?.id === p.id;

  const shop = async (g: GiftT, action: "reserve" | "purchase" | "release", priceCents?: number | null) => {
    setBusy(g.id);
    try {
      await api("shop", {
        giftId: g.id,
        action,
        ...(priceCents !== undefined ? { priceCents } : {}),
      });
      toast.ok(
        action === "reserve"
          ? priceCents != null
            ? `Reserved at ${formatMoney(priceCents)} on My Shopping!`
            : "Reserved. It's on your shopping list."
          : action === "purchase"
            ? priceCents != null
              ? `Updated to ${formatMoney(priceCents)} on My Shopping!`
              : "Marked as bought. Nice work."
            : "Released. Someone else can grab it now.",
      );
    } catch (e) {
      toast.err(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <button onClick={back} className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-pine">
        <ArrowLeft className="h-4 w-4" /> Everyone
      </button>
      <div className="card mb-4 flex flex-wrap items-center gap-4 p-5">
        <Avatar name={p.name} avatar={p.avatar} size={56} ring={isMatch} />
        <div className="min-w-0 flex-1">
          {isMatch ? <div className="eyebrow text-coral-2">Your match</div> : p.wishlistOnly ? <div className="eyebrow text-pine-2">Kid&apos;s wishlist</div> : null}
          <div className="font-display text-[28px] font-bold leading-tight text-pine">{p.name}</div>
          <div className="text-[13px] text-muted">
            {gifts.length} {gifts.length === 1 ? "idea" : "ideas"}
            {m.ex.budgetCents != null && !p.managedByMemberId ? `, limit ${formatMoney(m.ex.budgetCents)}` : ""}
          </div>
        </div>
        {gifts.length > 1 ? <GiftSortControl value={sort} onChange={setSort} /> : null}
        {p.notes ? (
          <div className="w-full whitespace-pre-line rounded-xl bg-paper p-3 text-[13.5px] text-ink/80 ring-1 ring-[var(--line)]">
            <div className="eyebrow mb-1 text-muted">Sizes, likes and please-avoids</div>
            {p.notes}
          </div>
        ) : null}
      </div>
      {gifts.length ? (
        <>
          {!p.wishlistOnly && m.ex.budgetCents != null ? (
            <OverBudgetSummaryBanner
              count={gifts.filter((g) => g.priceCents != null && g.priceCents > m.ex.budgetCents!).length}
              budgetCents={m.ex.budgetCents}
            />
          ) : null}
          <div className={gifts.length === 1 ? "grid gap-2.5" : "grid gap-2.5 md:grid-cols-2"}>
            {gifts.map((g) => (
              <GiftCard
                key={g.id}
                gift={g}
                mode="shop"
                budgetCents={p.wishlistOnly ? null : m.ex.budgetCents}
                claim={claimView(g, m.myClaimIds)}
                buyerName={m.isWishlistOnlyMode ? g.claim?.buyerName : undefined}
                busy={busy === g.id}
                onShop={(a, priceCents) => shop(g, a, priceCents)}
              />
            ))}
          </div>
        </>
      ) : (
        <Empty
          icon={<Gift className="h-6 w-6" />}
          title={`${firstName(p.name)} hasn't added ideas yet`}
          body="Their list updates live, so check back. You can also brainstorm ideas or coordinate with the family below."
        />
      )}
      <SecretGiftChat
        recipientName={p.name}
        currentMemberId={m.me!.id}
        messages={m.giftChatsByRecipient.get(p.id) ?? []}
        onSend={async (body) => {
          try {
            await api("postGiftChat", { exchangeId: m.ex.id, recipientId: p.id, body });
          } catch (e) {
            toast.err(e);
          }
        }}
      />
      <GiftIdeaScout exchangeId={m.ex.id} person={p} budgetCents={p.wishlistOnly ? null : m.ex.budgetCents} />
    </div>
  );
}

type IdeaRow = { title: string; priceCents: number; store: string; why: string; searchUrl: string };

function GiftIdeaScout({ exchangeId, person, budgetCents }: { exchangeId: string; person: Person; budgetCents?: number | null }) {
  const toast = useToast();
  const [hint, setHint] = useState("");
  const [ideas, setIdeas] = useState<IdeaRow[] | null>(null);
  const [loading, setLoading] = useState(false);

  const generate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const r = await api<{ ideas: IdeaRow[] }>("aiSuggestGifts", {
        exchangeId,
        recipientId: person.id,
        hint,
      });
      setIdeas(r.ideas ?? []);
    } catch (err) {
      toast.err(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card mt-5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Wand2 className="h-4 w-4 text-coral-2" />
        <div className="font-display text-[20px] font-bold text-pine">Need gift ideas for {firstName(person.name)}?</div>
        <Pill tone="gold" className="ml-auto">
          Private to you
        </Pill>
      </div>
      <p className="mt-1 text-[13px] text-muted">
        Brainstorms 4 specific gift ideas using {firstName(person.name)}&apos;s wishlist, sizes and please-avoids
        {budgetCents != null ? `, staying within the ${formatMoney(budgetCents)} limit` : ""}. Nobody else sees what you search here.
      </p>
      <form onSubmit={generate} className="mt-3 flex flex-wrap gap-2">
        <input
          className="input min-w-[220px] flex-1 text-[13.5px]"
          value={hint}
          maxLength={200}
          onChange={(e) => setHint(e.target.value)}
          placeholder={`Optional hint about ${firstName(person.name)}: coffee, golf, mysteries, cooking...`}
        />
        <Button type="submit" variant="secondary" loading={loading} icon={<Sparkles className="h-4 w-4 text-gold-2" />}>
          {ideas ? "Try 4 new ideas" : "Get 4 ideas"}
        </Button>
      </form>
      {ideas && ideas.length ? (
        <div className="mt-4 grid gap-2.5 md:grid-cols-2">
          {ideas.map((item, idx) => (
            <div key={idx} className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-white p-3.5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[14.5px] font-semibold leading-snug text-ink">{item.title}</div>
                  <div className="shrink-0 font-display text-[17px] font-bold text-pine">~{formatMoney(item.priceCents)}</div>
                </div>
                <div className="mt-0.5 text-[12px] font-medium text-muted">{item.store}</div>
                <p className="mt-1.5 text-[12.5px] text-ink/80">{item.why}</p>
              </div>
              <div className="mt-3 flex justify-end">
                <a
                  href={item.searchUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex h-8 items-center gap-1 rounded-[10px] px-2.5 text-[13px] font-semibold text-pine hover:bg-pine/[0.06]"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Find at {item.store}
                </a>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- My Shopping (+ Ordered/Arrived/Wrapped Pipeline & Printable Gift Tags) ---------------- */

const STAGES = [
  { key: "reserved", label: "Reserved" },
  { key: "ordered", label: "Ordered" },
  { key: "arrived", label: "Arrived" },
  { key: "wrapped", label: "Wrapped" },
] as const;

export function ShoppingTab({ m, go }: { m: Model; go: (tab: string, person?: string) => void }) {
  const [printOpen, setPrintOpen] = useState(false);
  const [livePrices, setLivePrices] = useState<Record<string, number | null>>({});
  const rows = m.myRows;
  const cap = m.ex.budgetCents;
  const matchId = m.myMatch?.id;
  const forMatch = rows.filter((r) => r.recipientId === matchId);
  const extras = rows.filter((r) => r.recipientId !== matchId);
  const live = (r: (typeof rows)[number]) => r.status !== "removed";
  const priceOf = (r: (typeof rows)[number]) => (r.id in livePrices ? livePrices[r.id] : r.priceCents) ?? 0;
  const spentMatch = forMatch.filter(live).reduce((s, r) => s + priceOf(r), 0);
  const spentAll = rows.filter(live).reduce((s, r) => s + priceOf(r), 0);
  const wrapped = rows.filter((r) => r.stage === "wrapped").length;
  const bought = rows.filter((r) => r.status.startsWith("purchased")).length;
  const pct = cap ? Math.min(100, (spentMatch / cap) * 100) : 0;
  const over = cap != null && spentMatch > cap;

  const setLivePrice = (rowId: string, cents: number | null | undefined) => {
    setLivePrices((prev) => {
      if (cents === undefined) {
        if (!(rowId in prev)) return prev;
        const copy = { ...prev };
        delete copy[rowId];
        return copy;
      }
      return { ...prev, [rowId]: cents };
    });
  };

  const printableTags: PrintableTag[] = rows
    .filter((r) => r.status !== "removed")
    .map((r) => ({
      id: r.id,
      recipientName: r.recipientName,
      giftTitle: r.giftTitle,
      isSecretMatch: !m.isWishlistOnlyMode && r.recipientId === matchId,
    }));

  return (
    <div className="grid gap-5">
      <div className="relative overflow-hidden rounded-[28px] bg-[#122b23] p-6 text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/15 sm:p-7">
        <PolarAuroraSky intensity={0.8} />
        <Snow count={20} />
        <Starburst size={16} className="right-6 top-5" />
        <div className="relative z-10 grid gap-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <div className="eyebrow text-gold">{m.myMatch ? `For ${m.myMatch.name}` : "Your shopping so far"}</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-[42px] font-bold leading-none">{formatMoney(m.myMatch ? spentMatch : spentAll) || "$0"}</span>
              {cap != null && m.myMatch ? <span className="text-[15px] text-cream/70">of {formatMoney(cap)}</span> : null}
            </div>
            {cap != null && m.myMatch ? (
              <div className="mt-4">
                <CandyBar pct={pct} over={over} dark />
              </div>
            ) : null}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] text-cream/75">
                {!m.myMatch
                  ? "Names haven't been drawn yet. Anything you reserve now counts as an extra gift."
                  : over
                    ? `${formatMoney(spentMatch - cap!)} over the limit.`
                    : cap != null
                      ? `${formatMoney(cap - spentMatch)} left to spend.`
                      : "No spending limit set."}
              </span>
              {printableTags.length ? (
                <Button variant="glass" size="sm" onClick={() => setPrintOpen(true)} icon={<Printer className="h-3.5 w-3.5 text-gold" />}>
                  Print gift tags
                </Button>
              ) : null}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-1">
            <Stat label="Items" value={String(rows.filter(live).length)} />
            <Stat label="Bought" value={String(bought)} />
            <Stat label="Wrapped" value={String(wrapped)} />
          </div>
        </div>
      </div>

      {!rows.length ? (
        <Empty
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Nothing on your shopping list yet"
          body="When you reserve or buy something from someone's wishlist, it shows up here with a running total and wrapping tracker."
          action={
            m.myMatch ? (
              <Button onClick={() => go("family", m.myMatch!.id)}>Shop {firstName(m.myMatch.name)}&apos;s list</Button>
            ) : (
              <Button onClick={() => go("family")}>Browse wishlists</Button>
            )
          }
        />
      ) : (
        <>
          {forMatch.length ? <RowGroup title={`For ${m.myMatch?.name ?? "your match"}`} rows={forMatch} m={m} onLivePrice={setLivePrice} /> : null}
          {extras.length ? <RowGroup title={m.myMatch ? "Extras for others" : "Reserved and bought"} rows={extras} m={m} onLivePrice={setLivePrice} /> : null}
        </>
      )}

      <PrintTagsModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        tags={printableTags}
        buyerName={m.me?.name ?? "You"}
        year={m.ex.year}
      />
    </div>
  );
}

function Stat({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className={`rounded-2xl bg-white/[0.07] px-3.5 py-2.5 ring-1 ring-white/10 ${className}`}>
      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-cream/65">{label}</div>
      <div className="font-display text-[24px] font-bold leading-tight">{value}</div>
    </div>
  );
}

function RowGroup({
  title,
  rows,
  m,
  onLivePrice,
}: {
  title: string;
  rows: Model["myRows"];
  m: Model;
  onLivePrice: (rowId: string, cents: number | null | undefined) => void;
}) {
  return (
    <div>
      <h3 className="mb-2 font-display text-[21px] font-bold text-pine">{title}</h3>
      <div className="card divide-y divide-[var(--line)] overflow-hidden">
        {rows.map((r) => (
          <ShopRow key={r.id} r={r} m={m} onLivePrice={(c) => onLivePrice(r.id, c)} />
        ))}
      </div>
    </div>
  );
}

function ShopRow({
  r,
  m,
  onLivePrice,
}: {
  r: Model["myRows"][number];
  m: Model;
  onLivePrice: (cents: number | null | undefined) => void;
}) {
  const gift = r.giftId ? m.giftsByOwner.get(r.recipientId ?? "")?.find((g) => g.id === r.giftId) : undefined;
  const who = m.people.find((x) => x.id === r.recipientId);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState(r.priceCents != null ? String(r.priceCents / 100) : "");
  const [lastPrice, setLastPrice] = useState(r.priceCents);
  if (r.priceCents !== lastPrice) {
    setLastPrice(r.priceCents);
    setPrice(r.priceCents != null ? String(r.priceCents / 100) : "");
  }
  const removed = r.status === "removed" || r.status === "purchased-removed";
  const bought = r.status.startsWith("purchased");
  const currentStage = r.stage || (bought ? "ordered" : "reserved");

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast.ok(ok);
    } catch (e) {
      toast.err(e);
    } finally {
      setBusy(false);
    }
  };

  const handlePriceInput = (raw: string) => {
    setPrice(raw);
    const c = parseMoney(raw);
    if (!Number.isNaN(c)) onLivePrice(c);
  };

  const savePrice = () => {
    const c = parseMoney(price);
    if (Number.isNaN(c)) {
      onLivePrice(undefined);
      return toast.err("Price should be a number, like 24.99");
    }
    onLivePrice(undefined);
    if (c === (r.priceCents ?? null)) return;
    act(() => api("shop", { giftId: r.giftId, action: "price", priceCents: c }), "Price updated.");
  };

  return (
    <div className="px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="relative shrink-0">
            {gift?.url ? (
              <a
                href={gift.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                aria-label={`View ${r.giftTitle}`}
                className="block h-14 w-14 overflow-hidden rounded-xl border border-[var(--line)] bg-white transition hover:border-pine/40 hover:ring-2 hover:ring-gold/70"
              >
                <Thumb gift={gift} compact />
              </a>
            ) : (
              <div className="h-14 w-14 overflow-hidden rounded-xl border border-[var(--line)] bg-white">
                {gift ? <Thumb gift={gift} compact /> : <Avatar name={r.recipientName} avatar={who?.avatar} size={56} />}
              </div>
            )}
            {gift ? (
              <span className="pointer-events-none absolute -bottom-1.5 -right-1.5 rounded-full ring-2 ring-card">
                <Avatar name={r.recipientName} avatar={who?.avatar} size={22} />
              </span>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            {gift?.url ? (
              <a
                href={gift.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink hover:text-pine hover:underline decoration-gold/80 underline-offset-2 sm:truncate"
              >
                {r.giftTitle}
              </a>
            ) : (
              <div className="line-clamp-2 text-[14px] font-semibold leading-snug sm:truncate">{r.giftTitle}</div>
            )}
            <div className="text-[12.5px] text-muted">
              for {r.recipientName}
              {removed ? <span className="ml-2 font-semibold text-coral-2">Removed from their list</span> : null}
            </div>
          </div>
        </div>
        <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
          {!removed ? (
            <div className="relative w-24">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">$</span>
              <input
                className="input py-1.5 pl-6 text-[13.5px]"
                value={price}
                inputMode="decimal"
                aria-label="Price paid"
                onChange={(e) => handlePriceInput(e.target.value)}
                onBlur={savePrice}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              />
            </div>
          ) : (
            <span className="w-24 text-right font-display text-[15px] font-bold text-pine">{formatMoney(r.priceCents)}</span>
          )}
          <div className="flex gap-1">
            {!removed ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => act(() => api("shop", { giftId: r.giftId, action: "release" }), bought ? "Purchase undone." : "Released.")}
              >
                {bought ? "Undo" : "Release"}
              </Button>
            ) : (
              <Button size="sm" variant="ghost" loading={busy} onClick={() => act(() => api("clearShoppingRow", { rowId: r.id }), "Cleared.")}>
                Clear
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Reserved -> Ordered -> Arrived -> Wrapped progress pills */}
      {!removed ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-0 sm:pl-[68px]">
          {STAGES.map((st) => {
            const active = currentStage === st.key;
            return (
              <button
                key={st.key}
                type="button"
                disabled={busy}
                onClick={() => {
                  if (active) return;
                  playPop();
                  void act(() => api("shop", { giftId: r.giftId, action: "stage", stage: st.key }), `Marked as ${st.label.toLowerCase()}.`);
                }}
                className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold transition ${
                  active
                    ? st.key === "wrapped"
                      ? "bg-gold text-pine-3 shadow-sm"
                      : "bg-pine text-cream"
                    : "bg-pine/[0.06] text-muted hover:bg-pine/[0.12] hover:text-pine"
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
