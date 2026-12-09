"use client";

import { motion } from "motion/react";
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  Gift,
  KeyRound,
  Lock,
  LockOpen,
  Mail,
  MoreHorizontal,
  PartyPopper,
  Pencil,
  RotateCcw,
  Send,
  Settings2,
  Shuffle,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  Wand2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { firstName, formatMoney, isEmail, isSyntheticEmail } from "@/lib/format";
import { Snow, Starburst } from "../art";
import { EnvelopeReveal } from "../Envelope";
import { DrawCeremony } from "../motion/DrawCeremony";
import { PolarAuroraSky } from "../motion/NorthPoleScenes";
import { Avatar, Button, Confirm, Field, Modal, Pill, Toggle, copyText, useToast } from "../ui";
import { RestrictionsManager } from "./RestrictionsManager";
import { PassPhonePartyModal } from "./PassPhonePartyModal";
import { SetupWizardModal } from "./SetupWizardModal";
import type { Model, Person } from "./useExchange";

export function OrganizeTab({
  m,
  go,
  autoOpenWizard,
  onDrawComplete,
}: {
  m: Model;
  go?: (tab: string, person?: string) => void;
  autoOpenWizard?: boolean;
  onDrawComplete?: () => void;
}) {
  const toast = useToast();
  const [wizardOpen, setWizardOpen] = useState(!!autoOpenWizard);
  const [partyOpen, setPartyOpen] = useState(false);
  const [wizardCeremony, setWizardCeremony] = useState(false);
  const drawPeople = m.people.filter((p) => !p.wishlistOnly);
  const noEmailDrawPeople = drawPeople.filter((p) => !p.joinedAt);
  const emailDrawCount = drawPeople.length - noEmailDrawPeople.length;
  const joined = drawPeople.filter((p) => p.joinedAt).length;
  const withLists = m.people.filter((p) => (m.giftsByOwner.get(p.id) ?? []).length > 0).length;
  const restrictionEdges = (m.ex.exclusions ?? [])
    .filter((e) => e.from && e.to)
    .map((e) => ({ id: e.id, fromId: e.from!.id, toId: e.to!.id, reason: e.reason }));
  const steps = [
    { label: "Add people", done: drawPeople.length >= 3 },
    { label: "Everyone joined", done: joined === drawPeople.length && drawPeople.length >= 3 },
    { label: "Names drawn", done: m.drawn },
  ];
  const finishDrawCeremony = () => {
    setWizardCeremony(false);
    if (onDrawComplete) onDrawComplete();
    else go?.("match");
  };
  return (
    <div className="grid gap-5">
      <div className="card overflow-hidden">
        <div className="checker-band h-2 opacity-70" />
        <div className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <div className="eyebrow text-coral-2">Organizer</div>
            <h2 className="font-display text-[24px] font-semibold text-pine">{m.ex.title}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {steps.map((s, i) => (
                <span
                  key={s.label}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-semibold ${
                    s.done ? "bg-pine text-cream" : "bg-pine/[0.06] text-pine"
                  }`}
                >
                  {s.done ? <Check className="h-3.5 w-3.5 text-gold" /> : <span className="text-muted">{i + 1}</span>}
                  {s.label}
                </span>
              ))}
              <button
                type="button"
                onClick={() => setWizardOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-gold/25 px-3 py-1 text-[12.5px] font-semibold text-pine ring-1 ring-gold/55 transition hover:bg-gold/40"
              >
                <Wand2 className="h-3.5 w-3.5 text-coral-2" /> Setup wizard
              </button>
              {m.drawn && !m.isWishlistOnlyMode && noEmailDrawPeople.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setPartyOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-pine px-3 py-1 text-[12.5px] font-semibold text-cream shadow-xs transition hover:bg-pine-2"
                >
                  <PartyPopper className="h-3.5 w-3.5 text-gold" /> Party Mode ({noEmailDrawPeople.length})
                </button>
              ) : null}
            </div>
          </div>
          <div className="flex gap-6 text-center">
            <Big n={m.people.length} label="people" />
            <Big n={joined} label="joined" />
            <Big n={withLists} label="have lists" />
          </div>
        </div>
      </div>

      <PassPhonePartyModal
        open={partyOpen}
        onClose={() => setPartyOpen(false)}
        exchangeTitle={m.ex.title}
        players={noEmailDrawPeople.map((p) => ({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          revealed: !!m.assignments.find((a) => a.giver?.id === p.id)?.revealedAt,
        }))}
        skippedEmailCount={emailDrawCount}
        onRevealPlayer={async (player) =>
          api<{ giverName: string; recipientId: string; recipientName: string; budgetCents: number | null }>(
            "revealNoEmailMatch",
            { exchangeId: m.ex.id, memberId: player.id },
          )
        }
      />

      <SetupWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        exchangeTitle={m.ex.title}
        isWishlistOnlyMode={m.isWishlistOnlyMode}
        drawn={m.drawn}
        people={m.people}
        budgetCents={m.ex.budgetCents ?? null}
        noSwapPairs={!!m.ex.noSwapPairs}
        avoidLastYear={!!m.ex.avoidLastYear}
        supportsAvoidLastYear
        edges={restrictionEdges}
        onAddMembers={async (members) => {
          const r = await api<{ added: number }>("addMembersBulk", { exchangeId: m.ex.id, members });
          if (r.added > 0) {
            toast.ok(`Added ${r.added} ${r.added === 1 ? "person" : "people"} to the swap!`);
          }
        }}
        onSaveSettings={async ({ budget, noSwapPairs, avoidLastYear }) => {
          await api("updateSettings", {
            exchangeId: m.ex.id,
            budget,
            ...(m.drawn ? {} : { noSwapPairs, avoidLastYear }),
          });
          toast.ok("Price limit & rules saved.");
        }}
        onAddRestriction={async (from, to, reason) => {
          try {
            await api("addExclusion", { exchangeId: m.ex.id, from, to, reason });
            toast.ok("Restriction saved — visible to everyone.");
          } catch (err) {
            toast.err(err);
          }
        }}
        onRemoveRestriction={async (rule) => {
          try {
            await api("removeExclusion", { exchangeId: m.ex.id, from: rule.a, to: rule.b });
          } catch (err) {
            toast.err(err);
          }
        }}
        onDrawNow={async () => {
          const r = await api<{ avoidedLastYear: boolean; hadLastYear: boolean }>("draw", { exchangeId: m.ex.id });
          setWizardCeremony(true);
          if (r.hadLastYear && !r.avoidedLastYear) {
            toast.ok("Names drawn! The rules didn't allow avoiding every repeat from last year.");
          }
        }}
      />
      <DrawCeremony
        open={wizardCeremony}
        people={drawPeople}
        onDone={finishDrawCeremony}
      />

      {!m.isWishlistOnlyMode ? (
        <div className="lg:hidden">
          <DrawCard m={m} go={go} onDrawComplete={onDrawComplete} onOpenParty={() => setPartyOpen(true)} noEmailCount={noEmailDrawPeople.length} />
        </div>
      ) : null}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="grid content-start gap-5">
          <PeopleCard m={m} go={go} />
        </div>
        <div className="grid content-start gap-5">
          {!m.isWishlistOnlyMode ? (
            <div className="hidden lg:block">
              <DrawCard m={m} go={go} onDrawComplete={onDrawComplete} onOpenParty={() => setPartyOpen(true)} noEmailCount={noEmailDrawPeople.length} />
            </div>
          ) : (
            <div className="card bg-pine p-5 text-cream">
              <div className="eyebrow text-gold">Family Christmas List Organizer</div>
              <div className="mt-1 font-display text-[22px] font-bold">No Secret Santa draw needed</div>
              <p className="mt-1.5 text-[13px] text-cream/80">
                Everyone shares adult &amp; kid wishlists, claims gifts so nobody buys twice, and coordinates privately in each person&apos;s Secret Gift Chat (hidden from the list owner).
              </p>
            </div>
          )}
          <SettingsCard m={m} />
          <ToolsCard m={m} />
        </div>
      </div>

      {!m.isWishlistOnlyMode ? <RulesEditor m={m} /> : null}
    </div>
  );
}

function Big({ n, label }: { n: number; label: string }) {
  return (
    <div>
      <div className="font-display text-[28px] font-semibold leading-none text-pine">{n}</div>
      <div className="mt-1 text-[11.5px] font-semibold uppercase tracking-wider text-muted">{label}</div>
    </div>
  );
}

function SectionTitle({ icon, title, right }: { icon: React.ReactNode; title: string; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="text-coral-2">{icon}</span>
      <h3 className="font-display text-[18px] font-semibold text-pine">{title}</h3>
      {right ? <div className="ml-auto">{right}</div> : null}
    </div>
  );
}

/* ---------------- People ---------------- */

function inviteMessage(name: string, group: string, year: number, url: string, code: string) {
  return `Hi ${firstName(name)}! You're in the ${group} Secret Santa for Christmas ${year}. Tap this link to open your envelope right away (no email or password needed):\n\n${url}\n\nOr go to sealedsanta.com/login and enter your secret code: ${code}`;
}

function signInCodeMessage(name: string, group: string, code: string, url: string) {
  return `Hi ${firstName(name)}! Here's your secret sign-in code for ${group} on Sealed Santa:\n\nCode: ${code}\n\nTap to sign right in (no email code needed): ${url}`;
}

function PeopleCard({ m, go }: { m: Model; go?: (tab: string, person?: string) => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [memberKind, setMemberKind] = useState<"draw" | "draw-no-email" | "lists-only" | "kid">(
    m.isWishlistOnlyMode ? "lists-only" : "draw",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showEmail, setShowEmail] = useState(false);
  const returning = (m.group.members ?? []).filter((gm) => !m.people.some((p) => p.id === gm.id));

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Enter a name.");
    const isNoEmail = memberKind === "kid" || memberKind === "draw-no-email";
    const skipDraw = m.isWishlistOnlyMode || memberKind === "lists-only" || memberKind === "kid";
    if (!isNoEmail && email && !isEmail(email)) return setError("That email doesn't look right.");
    setBusy(true);
    try {
      const r = await api<{ rewired: boolean }>("addMember", {
        exchangeId: m.ex.id,
        name,
        email: isNoEmail ? undefined : email || undefined,
        wishlistOnly: skipDraw,
        managed: isNoEmail,
      });
      toast.ok(
        memberKind === "draw-no-email"
          ? `${name.trim()} added to the draw (no email needed)! Manage their list under My List & hand them your phone to reveal their match.`
          : memberKind === "kid"
            ? `${name.trim()}'s kid list added! Manage it anytime from My List.`
            : skipDraw
              ? `${name.trim()} added for Wishlists & Family Shopping (skips Secret Santa). Send their invite!`
              : r.rewired
                ? `${name.trim()} is in, and slotted into the draw.`
                : `${name.trim()} added. Now send their invite.`,
      );
      setName("");
      setEmail("");
      setMemberKind(m.isWishlistOnlyMode ? "lists-only" : "draw");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card p-5">
      <SectionTitle icon={<Users className="h-4 w-4" />} title="People" right={<Pill>{m.people.length}</Pill>} />
      <div className="grid gap-1">
        {m.people.map((p) => (
          <PersonRow key={p.id} p={p} m={m} go={go} />
        ))}
      </div>

      <form onSubmit={add} className="mt-4 rounded-2xl bg-paper p-3 ring-1 ring-[var(--line)]">
        <div className="flex gap-2">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a name, like Aunt Linda or Leo" maxLength={40} />
          <Button type="submit" loading={busy} icon={<UserPlus className="h-4 w-4" />}>
            Add
          </Button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {!m.isWishlistOnlyMode ? (
            <>
              <button
                type="button"
                onClick={() => setMemberKind("draw")}
                className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                  memberKind === "draw" ? "bg-pine text-cream" : "bg-white text-pine ring-1 ring-[var(--line)] hover:bg-pine/[0.05]"
                }`}
              >
                In Secret Santa (email)
              </button>
              <button
                type="button"
                onClick={() => setMemberKind("draw-no-email")}
                className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                  memberKind === "draw-no-email" ? "bg-pine text-cream" : "bg-white text-pine ring-1 ring-[var(--line)] hover:bg-pine/[0.05]"
                }`}
              >
                In Secret Santa — no email (kid / parent-managed)
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => setMemberKind("lists-only")}
            className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
              memberKind === "lists-only" ? "bg-pine text-cream" : "bg-white text-pine ring-1 ring-[var(--line)] hover:bg-pine/[0.05]"
            }`}
          >
            {m.isWishlistOnlyMode ? "Adult / Teen (own login)" : "Lists only (skips draw)"}
          </button>
          <button
            type="button"
            onClick={() => setMemberKind("kid")}
            className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
              memberKind === "kid" ? "bg-pine text-cream" : "bg-white text-pine ring-1 ring-[var(--line)] hover:bg-pine/[0.05]"
            }`}
          >
            Kid list only (no draw)
          </button>
        </div>
        {memberKind !== "kid" && memberKind !== "draw-no-email" ? (
          showEmail ? (
            <input
              className="input mt-2"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Their email (optional)"
              inputMode="email"
              autoComplete="off"
            />
          ) : (
            <button type="button" onClick={() => setShowEmail(true)} className="mt-2 text-[12.5px] font-semibold text-muted hover:text-pine">
              + Lock their invite to an email address
            </button>
          )
        ) : (
          <p className="mt-2 text-[12px] text-muted">
            {memberKind === "draw-no-email"
              ? "No email required — they draw a name and get drawn! Manage their wishlist from My List, and after drawing, tap Reveal to hand them your phone."
              : "No email required — manage their wishlist anytime from My List (won't draw a Secret Santa name)."}
          </p>
        )}
        {error ? <p className="mt-2 text-[13px] font-medium text-coral-2">{error}</p> : null}
        {m.drawn && (memberKind === "draw" || memberKind === "draw-no-email") && !m.isWishlistOnlyMode ? (
          <p className="mt-2 text-[12px] text-muted">Names are already drawn. New Secret Santa players get slotted in, and one person gets a new match (or use Reset pool).</p>
        ) : null}
      </form>

      {returning.length ? (
        <div className="mt-4">
          <div className="eyebrow mb-2 text-muted">From past years</div>
          <div className="flex flex-wrap gap-2">
            {returning.map((r) => (
              <button
                key={r.id}
                onClick={async () => {
                  try {
                    await api("addMember", { exchangeId: m.ex.id, memberId: r.id });
                    toast.ok(`${r.name} is back for ${m.ex.year}.`);
                  } catch (e) {
                    toast.err(e);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-[13px] font-semibold text-pine ring-1 ring-[var(--line-2)] hover:bg-white"
              >
                <UserPlus className="h-3.5 w-3.5" /> {r.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PersonRow({ p, m, go }: { p: Person; m: Model; go?: (tab: string, person?: string) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [edit, setEdit] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);
  const [confirm, setConfirm] = useState<"remove" | "reset" | null>(null);
  const [link, setLink] = useState<{ url: string; code: string; message: string; recovery?: boolean } | null>(null);
  const isMe = p.id === m.me?.id;
  const giftCount = (m.giftsByOwner.get(p.id) ?? []).length;
  const menuRef = useRef<HTMLDivElement>(null);
  const manager = p.managedByMemberId ? m.people.find((x) => x.id === p.managedByMemberId) ?? null : null;
  const canPassPhoneReveal = m.drawn && !m.isWishlistOnlyMode && !p.joinedAt && !p.wishlistOnly;

  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menu]);

  const invite = async () => {
    setBusy(true);
    try {
      const r = await api<{ url: string; code: string; name: string; groupName: string; year: number }>("createInvite", {
        exchangeId: m.ex.id,
        memberId: p.id,
      });
      const message = inviteMessage(r.name, r.groupName, r.year, r.url, r.code);
      const ok = await copyText(message);
      setLink({ url: r.url, code: r.code, message });
      if (ok) toast.ok(`Invite & code (${r.code}) for ${firstName(p.name)} copied.`);
    } catch (e) {
      toast.err(e);
    } finally {
      setBusy(false);
    }
  };

  const makeSignInCode = async () => {
    setBusy(true);
    try {
      const r = await api<{ url: string; code: string; name: string; groupName: string }>("createSignInCode", {
        exchangeId: m.ex.id,
        memberId: p.id,
      });
      const message = signInCodeMessage(r.name, r.groupName, r.code, r.url);
      const ok = await copyText(message);
      setLink({ url: r.url, code: r.code, message, recovery: true });
      if (ok) toast.ok(`Secret sign-in code (${r.code}) for ${firstName(p.name)} copied.`);
    } catch (e) {
      toast.err(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 border-b border-[var(--line)]/60 px-2 py-2.5 last:border-b-0 hover:bg-pine/[0.03] sm:flex-row sm:items-center sm:gap-3 sm:rounded-xl sm:border-b-0">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={p.name} avatar={p.avatar} size={34} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[14.5px] font-semibold">
            {p.name}
            {p.role === "organizer" ? <Pill tone="gold">Organizer</Pill> : null}
            {p.managedByMemberId && !p.wishlistOnly ? (
              <Pill tone="gold">{manager ? `Via ${firstName(manager.name)}` : "No email · In draw"}</Pill>
            ) : p.managedByMemberId ? (
              <Pill tone="teal">{manager ? `Via ${firstName(manager.name)}` : "Kid list"}</Pill>
            ) : p.wishlistOnly && !m.isWishlistOnlyMode ? (
              <Pill tone="teal">Lists only</Pill>
            ) : null}
            {isMe ? <span className="text-[12px] font-normal text-muted">(you)</span> : null}
          </div>
          <div className="truncate text-[12.5px] text-muted">
            {p.managedByMemberId && !p.wishlistOnly ? (
              <>
                {manager ? `Managed on ${firstName(manager.name)}'s phone` : "No email needed"} · In draw · {giftCount}{" "}
                {giftCount === 1 ? "idea" : "ideas"}
              </>
            ) : p.managedByMemberId ? (
              <>
                {manager ? `Managed by ${firstName(manager.name)}` : "Managed kid wishlist"} · {giftCount} {giftCount === 1 ? "idea" : "ideas"}
              </>
            ) : p.joinedAt ? (
              <>
                <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#3f8a5a] align-middle" />
                <span className="font-semibold text-pine-2">Joined</span>
                {p.wishlistOnly && !m.isWishlistOnlyMode ? " · Skips draw" : ""}
                {` · ${giftCount} ${giftCount === 1 ? "idea" : "ideas"}`}
              </>
            ) : (
              <>
                <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-gold-2 align-middle" />
                No email yet{p.wishlistOnly && !m.isWishlistOnlyMode ? " · Skips Secret Santa" : " · Still in draw"}
              </>
            )}
          </div>
        </div>
      </div>

      {!isMe ? (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {!p.joinedAt && !p.managedByMemberId ? (
            <Button size="sm" variant="secondary" loading={busy} onClick={invite} icon={<Copy className="h-3.5 w-3.5" />}>
              Copy invite
            </Button>
          ) : null}
          {canPassPhoneReveal ? (
            <Button size="sm" variant="gold" onClick={() => setRevealOpen(true)} icon={<Mail className="h-3.5 w-3.5" />}>
              Reveal
            </Button>
          ) : null}
          <div className={`relative shrink-0 ${menu ? "z-30" : ""}`} ref={menuRef}>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--line-2)] bg-white text-pine shadow-xs transition hover:bg-pine/[0.06]"
              onClick={() => setMenu((x) => !x)}
              aria-label={`More options for ${p.name}`}
              aria-expanded={menu}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {menu ? (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="absolute right-0 top-10 z-30 w-60 overflow-hidden rounded-xl border border-[var(--line)] bg-card py-1 shadow-[var(--shadow-lg)]"
              >
              {p.email && !isSyntheticEmail(p.email) ? (
                <div className="border-b border-[var(--line)] px-3 pb-2 pt-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Email</div>
                  <div className="truncate text-[13px] text-ink">{p.email}</div>
                </div>
              ) : null}
              <MenuItem icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => (setMenu(false), setEdit(true))}>
                Edit name{p.joinedAt ? "" : " or email"}
              </MenuItem>
              {!p.joinedAt ? (
                <MenuItem
                  icon={<Smartphone className="h-3.5 w-3.5" />}
                  onClick={async () => {
                    setMenu(false);
                    try {
                      await api("updateMember", { exchangeId: m.ex.id, memberId: p.id, managed: !p.managedByMemberId });
                      toast.ok(
                        p.managedByMemberId
                          ? `${p.name} can now join with their own email invite.`
                          : `${p.name} doesn't need an email — manage their wishlist under My List and hand them your phone to reveal their match!`,
                      );
                    } catch (e) {
                      toast.err(e);
                    }
                  }}
                >
                  {p.managedByMemberId ? "Use email invite instead" : "No email needed (manage for them)"}
                </MenuItem>
              ) : null}
              {!m.isWishlistOnlyMode && !m.drawn ? (
                <MenuItem
                  icon={<Shuffle className="h-3.5 w-3.5" />}
                  onClick={async () => {
                    setMenu(false);
                    try {
                      await api("updateMember", { exchangeId: m.ex.id, memberId: p.id, wishlistOnly: !p.wishlistOnly });
                      toast.ok(
                        p.wishlistOnly
                          ? `${p.name} is now included in the Secret Santa draw.`
                          : `${p.name} will skip Secret Santa (Lists & Family Shopping only).`,
                      );
                    } catch (e) {
                      toast.err(e);
                    }
                  }}
                >
                  {p.wishlistOnly ? "Include in Secret Santa draw" : "Lists only (skip Secret Santa)"}
                </MenuItem>
              ) : null}
              {p.joinedAt ? (
                <>
                  <MenuItem icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => (setMenu(false), void makeSignInCode())}>
                    Secret sign-in code
                  </MenuItem>
                  <MenuItem icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => (setMenu(false), setConfirm("reset"))}>
                    Reset their sign-in
                  </MenuItem>
                </>
              ) : (
                <MenuItem icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => (setMenu(false), void invite())}>
                  Copy invite &amp; secret code
                </MenuItem>
              )}
              <MenuItem danger icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => (setMenu(false), setConfirm("remove"))}>
                Remove from {m.ex.year}
              </MenuItem>
              </motion.div>
            ) : null}
          </div>
        </div>
      ) : (
        <span className="hidden w-8 sm:block" />
      )}

      <InviteModal link={link} name={p.name} onClose={() => setLink(null)} />
      <EditPerson open={edit} onClose={() => setEdit(false)} p={p} m={m} />
      <NoEmailRevealModal open={revealOpen} onClose={() => setRevealOpen(false)} p={p} m={m} go={go} />
      <Confirm
        open={confirm === "remove"}
        onClose={() => setConfirm(null)}
        title={`Remove ${p.name}?`}
        danger
        confirmLabel="Remove"
        body={
          m.drawn ? (
            <>
              Names are already drawn. We&apos;ll quietly close the gap: whoever had {firstName(p.name)} gets {firstName(p.name)}&apos;s match instead.
              Nobody&apos;s secret gets revealed, and only that one person sees a change. Their wishlist for {m.ex.year} goes away.
            </>
          ) : (
            <>
              {firstName(p.name)} and their {m.ex.year} wishlist will be removed from this exchange. Any rules that include them go too.
            </>
          )
        }
        onConfirm={async () => {
          try {
            const r = await api<{ rewired: boolean; changedCount: number }>("removeMember", { exchangeId: m.ex.id, memberId: p.id });
            toast.ok(
              r.rewired
                ? `${p.name} removed. ${r.changedCount === 1 ? "One person has" : `${r.changedCount} people have`} a new envelope to open.`
                : `${p.name} removed.`,
            );
          } catch (e) {
            toast.err(e);
          }
        }}
      />
      <Confirm
        open={confirm === "reset"}
        onClose={() => setConfirm(null)}
        title={`Reset ${firstName(p.name)}'s sign-in?`}
        confirmLabel="Reset"
        body={
          <>
            Use this if {firstName(p.name)} lost access to their email or joined with the wrong one. They&apos;ll be signed out everywhere. Then send them a
            new invite link. Their wishlist and shopping stay put.
          </>
        }
        onConfirm={async () => {
          try {
            await api("resetLogin", { exchangeId: m.ex.id, memberId: p.id });
            toast.ok("Reset. Send them a new invite.");
          } catch (e) {
            toast.err(e);
          }
        }}
      />
    </div>
  );
}

function NoEmailRevealModal({
  open,
  onClose,
  p,
  m,
  go,
}: {
  open: boolean;
  onClose: () => void;
  p: Person;
  m: Model;
  go?: (tab: string, person?: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [match, setMatch] = useState<{ recipientId: string; recipientName: string; budgetCents: number | null } | null>(null);

  const handleClose = () => {
    setMatch(null);
    setError("");
    setLoading(false);
    onClose();
  };

  const reveal = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await api<{ recipientId: string; recipientName: string; budgetCents: number | null }>("revealNoEmailMatch", {
        exchangeId: m.ex.id,
        memberId: p.id,
      });
      setMatch(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title={match ? `${firstName(p.name)}'s Secret Santa envelope` : `Hand screen to ${firstName(p.name)}`}>
      {!match ? (
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/25 text-pine">
            <Smartphone className="h-7 w-7" />
          </div>
          <h3 className="mt-3 font-display text-[24px] font-bold text-pine">
            Hand the phone or screen to {firstName(p.name)}
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
            No email needed! Make sure nobody else is peeking, then let <strong>{firstName(p.name)}</strong> tap below to open their private
            envelope. Nobody else&apos;s match is shown.
          </p>
          {error ? <p className="mt-3 text-[13px] font-medium text-coral-2">{error}</p> : null}
          <div className="mt-5 flex flex-col gap-2">
            <Button variant="gold" size="lg" className="w-full" loading={loading} onClick={reveal} icon={<Mail className="h-4 w-4" />}>
              I&apos;m {firstName(p.name)} — open my envelope
            </Button>
            <Button variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          <EnvelopeReveal
            forName={firstName(p.name)}
            name={match.recipientName}
            subtitle={match.budgetCents != null ? `Spending limit ${formatMoney(match.budgetCents)}` : undefined}
          >
            <div className="flex flex-wrap justify-center gap-2">
              {go ? (
                <Button
                  variant="gold"
                  onClick={() => {
                    const rid = match.recipientId;
                    handleClose();
                    go("family", rid);
                  }}
                  icon={<Gift className="h-4 w-4" />}
                >
                  See {firstName(match.recipientName)}&apos;s wishlist
                </Button>
              ) : null}
              <Button variant="glass" onClick={handleClose}>
                Hide &amp; hand phone back
              </Button>
            </div>
          </EnvelopeReveal>
          <Button variant="secondary" className="w-full" onClick={handleClose}>
            Hide match &amp; hand phone back
          </Button>
        </div>
      )}
    </Modal>
  );
}

function MenuItem({ icon, children, onClick, danger }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[13.5px] font-medium hover:bg-pine/[0.05] ${danger ? "text-coral-2" : "text-ink"}`}
    >
      {icon}
      {children}
    </button>
  );
}

function InviteModal({
  link,
  name,
  onClose,
}: {
  link: { url: string; code: string; message: string; recovery?: boolean } | null;
  name: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <Modal open={!!link} onClose={onClose} title={link?.recovery ? `Secret sign-in code for ${firstName(name)}` : `Invite ${firstName(name)}`}>
      {link?.code ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-gold/55 bg-gold/20 px-4 py-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7c4d12]">Secret code (no email needed)</div>
            <div className="font-display text-[26px] font-bold tracking-[0.14em] text-pine">{link.code}</div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            icon={<Copy className="h-3.5 w-3.5" />}
            onClick={async () => ((await copyText(link.code)) ? toast.ok(`Copied code ${link.code}.`) : toast.err("Couldn't copy code."))}
          >
            Copy code
          </Button>
        </div>
      ) : null}
      <p className="text-[13.5px] text-muted">
        Copied to your clipboard. Paste into a text to {firstName(name)} — they can tap the link or enter the secret code at{" "}
        <span className="font-semibold text-pine">sealedsanta.com/login</span>.
      </p>
      <div className="mt-3 overflow-hidden whitespace-pre-line break-words rounded-2xl bg-teal/20 p-4 text-[14px] leading-relaxed text-ink ring-1 ring-teal/50 [overflow-wrap:anywhere]">
        {link?.message}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={<Copy className="h-4 w-4" />}
          onClick={async () => ((await copyText(link!.message)) ? toast.ok("Copied message.") : toast.err("Couldn't copy. Press and hold the text to copy it."))}
        >
          Copy message
        </Button>
        <Button
          variant="ghost"
          onClick={async () => ((await copyText(link!.url)) ? toast.ok("Copied link only.") : toast.err("Couldn't copy link."))}
        >
          Copy link only
        </Button>
        {canShare ? (
          <Button
            icon={<Send className="h-4 w-4" />}
            onClick={() => navigator.share({ text: link!.message }).catch(() => {})}
          >
            Share
          </Button>
        ) : null}
        <a href={`sms:?&body=${encodeURIComponent(link?.message ?? "")}`} className="sm:hidden">
          <Button variant="secondary">Text it</Button>
        </a>
        <Button variant="ghost" className="ml-auto" onClick={onClose}>
          Done
        </Button>
      </div>
      <p className="mt-3 text-[12px] text-muted">
        {link?.recovery
          ? "Works once within 24 hours and signs them straight into their account without an email code."
          : "Works once. Making a new one cancels the old link and code."}
      </p>
    </Modal>
  );
}

function EditPerson({ open, onClose, p, m }: { open: boolean; onClose: () => void; p: Person; m: Model }) {
  const toast = useToast();
  const [name, setName] = useState(p.name);
  const [email, setEmail] = useState(isSyntheticEmail(p.email) ? "" : p.email ?? "");
  const [managedBy, setManagedBy] = useState(p.managedByMemberId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wasOpen, setWasOpen] = useState(open);
  const joinedManagers = m.people.filter((x) => x.id !== p.id && !!x.joinedAt);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName(p.name);
      setEmail(isSyntheticEmail(p.email) ? "" : p.email ?? "");
      setManagedBy(p.managedByMemberId ?? "");
      setError("");
    }
  }
  return (
    <Modal open={open} onClose={onClose} title={`Edit ${firstName(p.name)}`}>
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api("updateMember", {
              exchangeId: m.ex.id,
              memberId: p.id,
              name,
              ...(p.joinedAt ? {} : { email, managedByMemberId: managedBy || null }),
            });
            toast.ok("Saved.");
            onClose();
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </Field>
        {!p.joinedAt ? (
          <>
            <Field
              label="No email? Share through someone's phone"
              hint="That person will see a pass-the-phone envelope for them on My Match and can help with their wishlist."
            >
              <select className="input" value={managedBy} onChange={(e) => setManagedBy(e.target.value)}>
                <option value="">None — joins on their own (link or secret code)</option>
                {joinedManagers.map((mgr) => (
                  <option key={mgr.id} value={mgr.id}>
                    Manage through {mgr.name}
                  </option>
                ))}
              </select>
            </Field>
            {!managedBy ? (
              <Field label="Email (optional)" hint="Leave blank so they can join with any email or a secret code.">
                <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" />
              </Field>
            ) : null}
          </>
        ) : null}
        {error ? <p className="text-[13px] font-medium text-coral-2">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Rules ---------------- */

function RulesEditor({ m }: { m: Model }) {
  const toast = useToast();
  const drawPeople = m.people.filter((p) => !p.wishlistOnly);
  const edges = (m.ex.exclusions ?? [])
    .filter((e) => e.from && e.to)
    .map((e) => ({ id: e.id, fromId: e.from!.id, toId: e.to!.id, reason: e.reason }));

  return (
    <RestrictionsManager
      people={drawPeople}
      edges={edges}
      locked={m.drawn}
      noSwapPairs={!!m.ex.noSwapPairs}
      onAddPair={async (from, to, reason) => {
        try {
          await api("addExclusion", { exchangeId: m.ex.id, from, to, reason });
          toast.ok("Restriction saved — visible to everyone.");
        } catch (err) {
          toast.err(err);
        }
      }}
      onRemoveRule={async (rule) => {
        try {
          await api("removeExclusion", { exchangeId: m.ex.id, from: rule.a, to: rule.b });
        } catch (err) {
          toast.err(err);
        }
      }}
    />
  );
}

/* ---------------- Draw + seal ---------------- */

function DrawCard({
  m,
  go,
  onDrawComplete,
  onOpenParty,
  noEmailCount = 0,
}: {
  m: Model;
  go?: (tab: string) => void;
  onDrawComplete?: () => void;
  onOpenParty?: () => void;
  noEmailCount?: number;
}) {
  const toast = useToast();
  const [confirmDraw, setConfirmDraw] = useState(false);
  const [ceremony, setCeremony] = useState(false);
  const [confirmSeal, setConfirmSeal] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const drawPeople = m.people.filter((p) => !p.wishlistOnly);
  const notJoined = drawPeople.filter((p) => !p.joinedAt);
  const name = (id?: string) => m.people.find((p) => p.id === id)?.name ?? "Someone";

  if (!m.drawn) {
    return (
      <div className="relative overflow-hidden rounded-[22px] bg-[#122b23] p-5 text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/20">
        <PolarAuroraSky intensity={0.85} />
        <Snow count={16} />
        <Starburst size={15} className="right-4 top-4" />
        <div className="relative z-10">
          <div className="flex items-center gap-2">
            <Shuffle className="h-4 w-4 text-gold" />
            <h3 className="font-display text-[21px] font-bold">Draw names</h3>
          </div>
          <p className="mt-1 text-[13.5px] text-cream/75">
            One tap matches everyone and follows every rule. Each person sees only their own envelope. Not even you can see the list.
          </p>
          {notJoined.length ? (
            <p className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-[12.5px] text-cream/85">
              {notJoined.length} {notJoined.length === 1 ? "person hasn't" : "people haven't"} signed in by email — you can still draw right now!
              Kids or anyone without email can open their envelope right on your phone using the <strong>Reveal</strong> button next to their name.
            </p>
          ) : null}
          <Button variant="gold" size="lg" className="mt-4 w-full" disabled={drawPeople.length < 3} onClick={() => setConfirmDraw(true)} icon={<Shuffle className="h-4 w-4" />}>
            {drawPeople.length < 3 ? "Add at least 3 people" : `Draw names for ${drawPeople.length}`}
          </Button>
        </div>
        <Confirm
          open={confirmDraw}
          onClose={() => setConfirmDraw(false)}
          title="Ready to draw?"
          confirmLabel="Draw names"
          body={
            <>
              This locks the rules. You can still add or remove people afterward, and we&apos;ll patch the draw without revealing anyone&apos;s match.
              {m.ex.avoidLastYear ? " We'll also try to avoid last year's pairs." : ""}
            </>
          }
          onConfirm={async () => {
            try {
              const r = await api<{ avoidedLastYear: boolean; hadLastYear: boolean }>("draw", { exchangeId: m.ex.id });
              setCeremony(true);
              if (r.hadLastYear && !r.avoidedLastYear) {
                toast.ok("Names drawn! The rules didn't allow avoiding every repeat from last year.");
              }
            } catch (e) {
              toast.err(e);
            }
          }}
        />
        <DrawCeremony
          open={ceremony}
          people={drawPeople}
          onDone={() => {
            setCeremony(false);
            if (onDrawComplete) onDrawComplete();
            else go?.("match");
          }}
        />
      </div>
    );
  }

  return (
    <div className="card p-5">
      <SectionTitle
        icon={m.ex.sealOpen ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
        title={m.ex.sealOpen ? "Match list (unsealed)" : "Match list is sealed"}
      />
      <p className="text-[13px] text-muted">
        Drawn {m.ex.drawnAt ? new Date(m.ex.drawnAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}.{" "}
        {m.ex.sealOpen
          ? `Opened by ${m.ex.sealOpenedBy ?? "the organizer"} on ${new Date(m.ex.sealOpenedAt!).toLocaleDateString(undefined, { month: "short", day: "numeric" })}. Everyone was told.`
          : "Nobody can see the full list, including you. Removing or adding someone fixes the draw automatically, so you shouldn't need to open it."}
      </p>
      {m.ex.sealOpen ? (
        <div className="mt-3 grid gap-1.5">
          {m.assignments
            .slice()
            .sort((a, b) => name(a.giver?.id).localeCompare(name(b.giver?.id)))
            .map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2 text-[13.5px] ring-1 ring-[var(--line)]">
                <span className="font-semibold">{name(a.giver?.id)}</span>
                <span className="text-muted">shops for</span>
                <span className="font-semibold">{name(a.recipient?.id)}</span>
                {a.revealedAt ? <Pill tone="teal" className="ml-auto">Opened</Pill> : <Pill className="ml-auto">Not opened</Pill>}
              </div>
            ))}
        </div>
      ) : null}
      <div className="mt-4 grid gap-2">
        {noEmailCount > 0 && onOpenParty ? (
          <Button variant="gold" className="w-full" onClick={onOpenParty} icon={<PartyPopper className="h-4 w-4" />}>
            Pass-the-Phone Party Mode ({noEmailCount})
          </Button>
        ) : null}
        <Button variant="secondary" className="w-full" onClick={() => setConfirmReset(true)} icon={<RotateCcw className="h-4 w-4" />}>
          Reset pool &amp; unlock draw
        </Button>
        {!m.ex.sealOpen ? (
          <Button variant="ghost" className="w-full" onClick={() => setConfirmSeal(true)} icon={<LockOpen className="h-4 w-4" />}>
            Reveal match list (emergency only)
          </Button>
        ) : null}
      </div>
      <Confirm
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset the draw pool?"
        danger
        confirmLabel="Reset draw"
        body={
          <>
            Clears everyone&apos;s current Secret Santa match and unlocks the restrictions board so you can add or remove people, adjust rules, and
            draw fresh names. <span className="font-semibold">Everyone&apos;s accounts, sign-ins, wishlists, and gift chats stay intact</span> —
            nobody needs to sign up again.
          </>
        }
        onConfirm={async () => {
          try {
            await api("resetDraw", { exchangeId: m.ex.id });
            toast.ok("Pool reset — everyone's accounts and wishlists are safe, and you can edit people or rules before redrawing.");
          } catch (e) {
            toast.err(e);
          }
        }}
      />
      <Confirm
        open={confirmSeal}
        onClose={() => setConfirmSeal(false)}
        title="Reveal the match list?"
        danger
        confirmLabel="Yes, open the list"
        body={
          <>
            You&apos;ll see who has who, <span className="font-semibold">including who has you</span>. A notice goes up for everyone in the exchange
            saying you opened it and when. This can&apos;t be undone.
          </>
        }
        onConfirm={async () => {
          try {
            await api("openSeal", { exchangeId: m.ex.id });
          } catch (e) {
            toast.err(e);
          }
        }}
      />
    </div>
  );
}

/* ---------------- Settings ---------------- */

function SettingsCard({ m }: { m: Model }) {
  const toast = useToast();
  const [title, setTitle] = useState(m.ex.title);
  const [budget, setBudget] = useState(m.ex.budgetCents != null ? String(m.ex.budgetCents / 100) : "");
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState({ t: m.ex.title, b: m.ex.budgetCents });
  if (seen.t !== m.ex.title || seen.b !== m.ex.budgetCents) {
    setSeen({ t: m.ex.title, b: m.ex.budgetCents });
    setTitle(m.ex.title);
    setBudget(m.ex.budgetCents != null ? String(m.ex.budgetCents / 100) : "");
  }
  const dirty = title !== m.ex.title || budget !== (m.ex.budgetCents != null ? String(m.ex.budgetCents / 100) : "");

  const toggle = async (k: "noSwapPairs" | "avoidLastYear", v: boolean) => {
    try {
      await api("updateSettings", { exchangeId: m.ex.id, [k]: v });
    } catch (e) {
      toast.err(e);
    }
  };

  return (
    <div className="card p-5">
      <SectionTitle icon={<Settings2 className="h-4 w-4" />} title="Settings" />
      {!m.drawn ? (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => api("updateSettings", { exchangeId: m.ex.id, mode: "secret-santa" }).then(() => toast.ok("Switched to Secret Santa + Lists.")).catch(toast.err)}
            className={`rounded-xl border px-3 py-2 text-left text-[12px] transition ${
              !m.isWishlistOnlyMode ? "border-pine bg-pine/[0.06] font-bold text-pine ring-1 ring-pine" : "border-[var(--line)] text-muted hover:bg-paper"
            }`}
          >
            Secret Santa + Lists
          </button>
          <button
            type="button"
            onClick={() => api("updateSettings", { exchangeId: m.ex.id, mode: "wishlist-only" }).then(() => toast.ok("Switched to Family List Organizer (no draw).")).catch(toast.err)}
            className={`rounded-xl border px-3 py-2 text-left text-[12px] transition ${
              m.isWishlistOnlyMode ? "border-pine bg-pine/[0.06] font-bold text-pine ring-1 ring-pine" : "border-[var(--line)] text-muted hover:bg-paper"
            }`}
          >
            Family List Organizer
          </button>
        </div>
      ) : null}
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api("updateSettings", { exchangeId: m.ex.id, title, budget: budget || null });
            toast.ok("Settings saved.");
          } catch (err) {
            toast.err(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Exchange name">
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
        </Field>
        <Field label="Spending limit per person" hint="Total each person spends on their match. Leave blank for no limit.">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
            <input className="input pl-7" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder="No limit" />
          </div>
        </Field>
        <Button type="submit" variant="secondary" disabled={!dirty} loading={busy}>
          {dirty ? "Save changes" : "Saved"}
        </Button>
      </form>
      <div className="mt-4 grid gap-1 border-t border-[var(--line)] pt-3">
        <Toggle
          checked={!!m.ex.noSwapPairs}
          disabled={m.drawn}
          onChange={(v) => toggle("noSwapPairs", v)}
          label="No swapping pairs"
          hint="If Mom has Dad, Dad can't have Mom."
        />
        <Toggle
          checked={!!m.ex.avoidLastYear}
          disabled={m.drawn}
          onChange={(v) => toggle("avoidLastYear", v)}
          label="Avoid last year's matches"
          hint="Nobody gets the same person two years running, when the rules allow it."
        />
      </div>
    </div>
  );
}

/* ---------------- Tools ---------------- */

function ToolsCard({ m }: { m: Model }) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmYear, setConfirmYear] = useState(false);
  const nextYear = m.ex.year + 1;
  const nextExists = m.years.some((y) => y.year === nextYear);

  const download = async () => {
    setBusy("backup");
    try {
      const data = await api<Record<string, unknown>>("backup", { exchangeId: m.ex.id });
      delete (data as { ok?: unknown }).ok;
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `sealed-santa-${m.group.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast.ok("Backup downloaded.");
    } catch (e) {
      toast.err(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <details className="card group p-5">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-display text-[18px] font-semibold text-pine [&::-webkit-details-marker]:hidden">
        <span className="text-coral-2">
          <Download className="h-4 w-4" />
        </span>
        <span>Backups &amp; next Christmas</span>
        <span className="ml-auto text-[12px] font-semibold text-muted group-open:hidden">Show</span>
        <span className="ml-auto hidden text-[12px] font-semibold text-muted group-open:inline">Hide</span>
      </summary>
      <div className="mt-3 grid gap-2">
        <Button variant="secondary" loading={busy === "backup"} onClick={download} icon={<Download className="h-4 w-4" />}>
          Download a backup
        </Button>
        <p className="text-[12px] text-muted">
          People, rules and every wishlist across all years. Matches stay out unless the seal was broken, and who-bought-what is never included.
        </p>
        {nextExists ? (
          <Button variant="ghost" onClick={() => router.push(`/x/${m.years.find((y) => y.year === nextYear)!.id}?tab=organize`)} icon={<CalendarPlus className="h-4 w-4" />}>
            Go to Christmas {nextYear}
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => setConfirmYear(true)} icon={<CalendarPlus className="h-4 w-4" />}>
            Start Christmas {nextYear}
          </Button>
        )}
      </div>
      <Confirm
        open={confirmYear}
        onClose={() => setConfirmYear(false)}
        title={`Start Christmas ${nextYear}?`}
        confirmLabel={`Start ${nextYear}`}
        body={
          <>
            Everyone from {m.ex.year} carries over, along with your rules. Wishlists start fresh, and people can bring theirs over in one tap.
            {m.ex.budgetCents != null ? ` The ${formatMoney(m.ex.budgetCents)} limit carries over too.` : ""} {m.ex.year} stays here to look back on.
          </>
        }
        onConfirm={async () => {
          try {
            const r = await api<{ exchangeId: string }>("newYear", { fromExchangeId: m.ex.id, year: nextYear });
            toast.ok(`Christmas ${nextYear} is ready.`);
            router.push(`/x/${r.exchangeId}?tab=organize`);
          } catch (e) {
            toast.err(e);
          }
        }}
      />
    </details>
  );
}
