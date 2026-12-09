"use client";

import { motion } from "motion/react";
import { ArrowRight, BellRing, Clock, Gift, Mail, MailQuestion, Send, Smartphone, Users } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { firstName, formatMoney } from "@/lib/format";
import { Snow, Starburst, WaitingEnvelopeScene } from "../art";
import { PolarAuroraSky } from "../motion/NorthPoleScenes";
import { EnvelopeReveal } from "../Envelope";
import { Avatar, Button, CandyBar, Modal, Pill, useToast } from "../ui";
import { Thumb } from "./gifts";
import { PublicRulesCard } from "./RestrictionsManager";
import type { Model, Person } from "./useExchange";

export function MatchTab({
  m,
  go,
  autoOpenEnvelope,
  onEnvelopeOpened,
}: {
  m: Model;
  go: (tab: string, person?: string) => void;
  autoOpenEnvelope?: boolean;
  onEnvelopeOpened?: () => void;
}) {
  const toast = useToast();
  const [nudging, setNudging] = useState(false);
  const { ex, myAssignment, myMatch, drawn } = m;
  const budget = ex.budgetCents != null ? `Spending limit ${formatMoney(ex.budgetCents)}` : undefined;
  const matchGifts = myMatch ? m.giftsByOwner.get(myMatch.id) ?? [] : [];
  const drawEligible = m.people.filter((p) => !p.wishlistOnly);
  const joined = drawEligible.filter((p) => p.joinedAt).length;

  const sendNudge = async () => {
    setNudging(true);
    try {
      await api("nudgeWishlist", { exchangeId: ex.id });
      toast.ok(`Sent ${firstName(myMatch!.name)} an anonymous North Pole nudge!`);
    } catch (e) {
      toast.err(e);
    } finally {
      setNudging(false);
    }
  };

  return (
    <div className="grid gap-5">
      {drawn && myAssignment && myMatch ? (
        <>
          {myAssignment.changedAt && !myAssignment.revealedAt ? (
            <div className="card flex items-start gap-3 border-gold/60 bg-gold/15 p-4 text-[14px]">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold-2" />
              <div>
                <span className="font-semibold text-pine">You have a new match.</span> Someone joined or left the exchange, so your envelope was
                re-sealed with a new name. Anything you already bought still shows on My Shopping.
              </div>
            </div>
          ) : null}
          <EnvelopeReveal
            key={myAssignment.id + (myAssignment.changedAt ?? "")}
            forName={m.me ? firstName(m.me.name) : undefined}
            name={myMatch.name}
            subtitle={budget}
            startOpen={!!myAssignment.revealedAt}
            autoOpen={!!autoOpenEnvelope && !myAssignment.revealedAt}
            onOpened={() => {
              onEnvelopeOpened?.();
              api("markRevealed", { assignmentId: myAssignment.id }).catch(() => {});
            }}
          >
            <Button variant="gold" size="lg" onClick={() => go("family", myMatch.id)} icon={<Gift className="h-4 w-4" />}>
              See {firstName(myMatch.name)}&apos;s wishlist
            </Button>
          </EnvelopeReveal>

          <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="card p-5"
            >
              <div className="flex items-center gap-3">
                <Avatar name={myMatch.name} avatar={myMatch.avatar} size={44} ring />
                <div>
                  <div className="eyebrow text-coral-2">Your match</div>
                  <div className="font-script text-[36px] leading-none text-pine">{myMatch.name}</div>
                </div>
                <Pill tone="teal" className="ml-auto">
                  {matchGifts.length} {matchGifts.length === 1 ? "idea" : "ideas"}
                </Pill>
              </div>
              {myMatch.notes ? (
                <div className="mt-4 whitespace-pre-line rounded-xl bg-paper p-3 text-[13.5px] text-ink/80 ring-1 ring-[var(--line)]">
                  <div className="eyebrow mb-1 text-muted">Sizes and notes</div>
                  {myMatch.notes}
                </div>
              ) : null}
              <div className="mt-4 grid gap-2">
                {matchGifts.slice(0, 3).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => go("family", myMatch.id)}
                    className="flex items-center gap-3 rounded-xl p-1.5 text-left text-[14px] transition hover:bg-pine/[0.04]"
                  >
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--line)] bg-white">
                      <Thumb gift={g} compact />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{g.title}</span>
                      {g.store ? <span className="block truncate text-[12px] text-muted">{g.store}</span> : null}
                    </span>
                    {g.priceCents != null ? <span className="shrink-0 font-display text-[16px] font-bold text-pine">{formatMoney(g.priceCents)}</span> : null}
                  </button>
                ))}
                {!matchGifts.length ? (
                  <p className="text-[13.5px] text-muted">{firstName(myMatch.name)} hasn&apos;t added any ideas yet.</p>
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => go("family", myMatch.id)} icon={<ArrowRight className="h-4 w-4" />}>
                  Open the full list
                </Button>
                {matchGifts.length <= 1 ? (
                  <Button variant="ghost" size="md" loading={nudging} onClick={sendNudge} icon={<BellRing className="h-4 w-4 text-coral-2" />}>
                    Send anonymous nudge
                  </Button>
                ) : null}
              </div>
            </motion.div>
            <BudgetCard m={m} go={go} />
          </div>

          <PostboxAskCard m={m} />
        </>
      ) : drawn && !myAssignment ? (
        <div className="card p-6 text-[14px] text-muted">
          Names were drawn before you were added, so you don&apos;t have a match this year. You can still add your wishlist and shop for anyone.
        </div>
      ) : (
        <WaitingCard m={m} joined={joined} total={drawEligible.length} />
      )}
      {drawn ? <HouseholdEnvelopesCard m={m} go={go} /> : null}
      <RulesCard m={m} />
    </div>
  );
}

/** Lets a spouse/parent (e.g. Mom for John) hand their phone over to reveal a no-email family member's private envelope. */
function HouseholdEnvelopesCard({ m, go }: { m: Model; go: (tab: string, person?: string) => void }) {
  const [active, setActive] = useState<Person | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [match, setMatch] = useState<{ recipientId: string; recipientName: string; budgetCents: number | null } | null>(null);

  const managedDrawPeople = m.me
    ? m.people.filter((p) => !p.joinedAt && !p.wishlistOnly && p.managedByMemberId === m.me!.id)
    : [];

  if (!managedDrawPeople.length) return null;

  const close = () => {
    setActive(null);
    setMatch(null);
    setError("");
    setLoading(false);
  };

  const reveal = async () => {
    if (!active) return;
    setLoading(true);
    setError("");
    try {
      const r = await api<{ recipientId: string; recipientName: string; budgetCents: number | null }>("revealNoEmailMatch", {
        exchangeId: m.ex.id,
        memberId: active.id,
      });
      setMatch(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card border-gold/45 bg-gold/10 p-5">
      <div className="flex items-center gap-2">
        <Smartphone className="h-4 w-4 text-coral-2" />
        <div className="font-display text-[20px] font-bold text-pine">
          {managedDrawPeople.length === 1 ? `${firstName(managedDrawPeople[0].name)}'s envelope (on your phone)` : "Household envelopes (on your phone)"}
        </div>
      </div>
      <p className="mt-1 text-[13.5px] text-muted">
        No email needed! Hand your phone over so they can privately open their own Secret Santa envelope, or manage their wishlist anytime under{" "}
        <button type="button" onClick={() => go("list")} className="font-semibold text-pine underline underline-offset-2">
          My List
        </button>
        .
      </p>
      <div className="mt-3.5 grid gap-2">
        {managedDrawPeople.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-card px-3.5 py-2.5 ring-1 ring-[var(--line)]">
            <Avatar name={p.name} avatar={p.avatar} size={34} />
            <div className="min-w-0 flex-1">
              <div className="text-[14.5px] font-semibold text-pine">{p.name}</div>
              <div className="text-[12px] text-muted">Private pass-the-phone envelope</div>
            </div>
            <Button variant="gold" size="sm" onClick={() => setActive(p)} icon={<Mail className="h-3.5 w-3.5" />}>
              Reveal for {firstName(p.name)}
            </Button>
          </div>
        ))}
      </div>

      <Modal
        open={!!active}
        onClose={close}
        title={active ? (match ? `${firstName(active.name)}'s Secret Santa envelope` : `Hand phone to ${firstName(active.name)}`) : ""}
      >
        {active && !match ? (
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/25 text-pine">
              <Smartphone className="h-7 w-7" />
            </div>
            <h3 className="mt-3 font-display text-[24px] font-bold text-pine">Hand the phone to {firstName(active.name)}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
              Make sure nobody else is peeking, then let <strong>{firstName(active.name)}</strong> tap below to open their private envelope.
            </p>
            {error ? <p className="mt-3 text-[13px] font-medium text-coral-2">{error}</p> : null}
            <div className="mt-5 flex flex-col gap-2">
              <Button variant="gold" size="lg" className="w-full" loading={loading} onClick={reveal} icon={<Mail className="h-4 w-4" />}>
                I&apos;m {firstName(active.name)} — open my envelope
              </Button>
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
            </div>
          </div>
        ) : active && match ? (
          <div className="grid gap-4">
            <EnvelopeReveal
              forName={firstName(active.name)}
              name={match.recipientName}
              subtitle={match.budgetCents != null ? `Spending limit ${formatMoney(match.budgetCents)}` : undefined}
              autoOpen
              hideReplay
            >
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  variant="gold"
                  onClick={() => {
                    const rid = match.recipientId;
                    close();
                    go("family", rid);
                  }}
                  icon={<Gift className="h-4 w-4" />}
                >
                  See {firstName(match.recipientName)}&apos;s wishlist
                </Button>
                <Button variant="glass" onClick={close}>
                  Hide &amp; hand phone back
                </Button>
              </div>
            </EnvelopeReveal>
            <Button variant="secondary" className="w-full" onClick={close}>
              Hide match &amp; hand phone back
            </Button>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

/** Anonymous North Pole Postbox — ask your match a clarifying question without revealing your identity! */
function PostboxAskCard({ m }: { m: Model }) {
  const toast = useToast();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const name = firstName(m.myMatch?.name ?? "your match");
  const rows = m.questionsFromMe ?? [];

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setBusy(true);
    try {
      await api("askSecretQuestion", { exchangeId: m.ex.id, question });
      setQuestion("");
      toast.ok(`Sent anonymously to ${name}'s North Pole Postbox.`);
    } catch (err) {
      toast.err(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <MailQuestion className="h-4 w-4 text-coral-2" />
        <div className="font-display text-[20px] font-bold text-pine">Anonymous North Pole Postbox</div>
        <Pill tone="gold" className="ml-auto">
          100% Secret
        </Pill>
      </div>
      <p className="mt-1 text-[13px] text-muted">
        Need to ask {name} a quick question (like size, color, or whether they already own something)? They&apos;ll only see &ldquo;From your Secret Santa.&rdquo;
      </p>

      {rows.length ? (
        <div className="mt-3.5 grid gap-2">
          {rows.map((q) => (
            <div key={q.id} className="rounded-xl bg-paper p-3 text-[13.5px] ring-1 ring-[var(--line)]">
              <div className="font-semibold text-pine">You asked: {q.question}</div>
              {q.answer ? (
                <div className="mt-1.5 rounded-lg bg-white px-3 py-2 text-ink ring-1 ring-teal/40">
                  <span className="font-semibold text-pine">{name} replied:</span> {q.answer}
                </div>
              ) : (
                <div className="mt-1 text-[12px] text-muted">Waiting for {name} to reply on their list...</div>
              )}
            </div>
          ))}
        </div>
      ) : null}

      <form onSubmit={send} className="mt-3.5 flex flex-wrap gap-2">
        <input
          className="input min-w-[220px] flex-1 text-[13.5px]"
          value={question}
          maxLength={240}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={`Ask ${name} anonymously: "Do you prefer gold or silver?"`}
        />
        <Button type="submit" variant="secondary" loading={busy} disabled={!question.trim()} icon={<Send className="h-3.5 w-3.5" />}>
          Ask anonymously
        </Button>
      </form>
    </div>
  );
}

function BudgetCard({ m, go }: { m: Model; go: (tab: string) => void }) {
  const forMatch = m.myRows.filter((r) => r.recipientId === m.myMatch?.id && !r.status.includes("removed"));
  const spent = forMatch.reduce((s, r) => s + (r.priceCents ?? 0), 0);
  const cap = m.ex.budgetCents;
  const pct = cap ? Math.min(100, (spent / cap) * 100) : 0;
  const over = cap != null && spent > cap;
  return (
    <div className="card p-5">
      <div className="eyebrow text-muted">Your budget</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="font-display text-[32px] font-bold text-pine">{formatMoney(spent) || "$0"}</span>
        {cap != null ? <span className="text-[14px] text-muted">of {formatMoney(cap)}</span> : null}
      </div>
      {cap != null ? (
        <div className="mt-3">
          <CandyBar pct={pct} over={over} />
        </div>
      ) : null}
      <p className="mt-3 text-[13px] text-muted">
        {over
          ? `You're ${formatMoney(spent - cap!)} over the limit.`
          : cap != null
            ? `${formatMoney(cap - spent)} left for ${firstName(m.myMatch?.name ?? "your match")}.`
            : "No spending limit is set."}
      </p>
      <Button variant="ghost" size="sm" className="mt-2 -ml-2" onClick={() => go("shopping")}>
        Go to My Shopping
      </Button>
    </div>
  );
}

function WaitingCard({ m, joined, total }: { m: Model; joined: number; total: number }) {
  const org = m.organizers[0]?.name;
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[#0f221c] p-6 text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/20 sm:p-8">
      <PolarAuroraSky intensity={0.95} shootingStar />
      <Snow count={24} />
      <Starburst size={18} className="right-[8%] top-[14%]" />
      <Starburst size={12} color="#ce7e69" className="bottom-[16%] left-[6%]" delay={1.1} />
      <div className="relative z-10 grid items-center gap-6 sm:grid-cols-[1fr_auto]">
        <div>
          <div className="eyebrow text-gold">Christmas {m.ex.year}</div>
          <h2 className="mt-1 font-display text-[clamp(30px,4.8vw,40px)] font-semibold leading-tight">Names haven&apos;t been drawn yet</h2>
          <p className="mt-2 max-w-md text-[14px] text-cream/75">
            {org ? `${org} will draw names` : "The organizer will draw names"} once everyone&apos;s in. Your envelope shows up right here. In the
            meantime, start your wishlist so your Secret Santa has ideas.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-semibold ring-1 ring-white/10">
              <Users className="h-3.5 w-3.5 text-gold" /> {joined} of {total} joined
            </span>
            {m.ex.budgetCents != null ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-semibold ring-1 ring-white/10">
                Limit {formatMoney(m.ex.budgetCents)} per person
              </span>
            ) : null}
          </div>
        </div>
        <WaitingEnvelopeScene joined={joined} total={total} />
      </div>
    </div>
  );
}

function RulesCard({ m }: { m: Model }) {
  const drawPeople = m.people.filter((p) => !p.wishlistOnly);
  const edges = (m.ex.exclusions ?? [])
    .filter((e) => e.from && e.to)
    .map((e) => ({ id: e.id, fromId: e.from!.id, toId: e.to!.id, reason: e.reason }));
  return (
    <PublicRulesCard
      people={drawPeople}
      edges={edges}
      drawn={m.drawn}
      sealOpen={!!m.ex.sealOpen}
      noSwapPairs={!!m.ex.noSwapPairs}
      avoidLastYear={!!m.ex.avoidLastYear}
    />
  );
}
