"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  EyeOff,
  Lock,
  Mail,
  PartyPopper,
  Shuffle,
  SkipForward,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { firstName, formatMoney } from "@/lib/format";
import { playChime, playPop } from "@/lib/sound";
import { Snow, Starburst } from "../art";
import { EnvelopeReveal } from "../Envelope";
import { PolarAuroraSky } from "../motion/NorthPoleScenes";
import { Avatar, Button, Modal, Pill } from "../ui";

export type PartyPlayer = {
  id: string;
  name: string;
  avatar?: string | null;
  revealed?: boolean;
};

export type PartyRevealResult = {
  giverName: string;
  recipientId: string;
  recipientName: string;
  budgetCents: number | null;
};

type Stage = "setup" | "handoff" | "reveal" | "done";

export function PassPhonePartyModal({
  open,
  onClose,
  exchangeTitle,
  players,
  skippedEmailCount = 0,
  onRevealPlayer,
  hideSoundButton = false,
}: {
  open: boolean;
  onClose: () => void;
  exchangeTitle: string;
  players: PartyPlayer[];
  skippedEmailCount?: number;
  onRevealPlayer: (player: PartyPlayer) => Promise<PartyRevealResult>;
  hideSoundButton?: boolean;
}) {
  const [wasOpen, setWasOpen] = useState(open);
  const [stage, setStage] = useState<Stage>("setup");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [queue, setQueue] = useState<PartyPlayer[]>([]);
  const [index, setIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [currentMatch, setCurrentMatch] = useState<PartyRevealResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Reset cleanly whenever opened
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const unrevealed = players.filter((p) => !p.revealed).map((p) => p.id);
      setStage("setup");
      setSelectedIds(unrevealed.length > 0 ? unrevealed : players.map((p) => p.id));
      setQueue([]);
      setIndex(0);
      setCompletedIds([]);
      setCurrentMatch(null);
      setLoading(false);
      setError("");
    }
  }

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const current = queue[index] ?? null;
  const next = queue[index + 1] ?? null;

  const togglePlayer = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const startParty = (shuffled = false) => {
    const picked = players.filter((p) => selectedSet.has(p.id));
    if (!picked.length) return;
    const ordered = shuffled
      ? picked
          .slice()
          .sort(() => Math.random() - 0.5)
      : picked;
    setQueue(ordered);
    setIndex(0);
    setCompletedIds([]);
    setCurrentMatch(null);
    setError("");
    setStage("handoff");
    playPop();
  };

  const openCurrentEnvelope = async () => {
    if (!current || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await onRevealPlayer(current);
      setCurrentMatch(res);
      setStage("reveal");
    } catch (e) {
      setError((e as Error).message || "Couldn't open this envelope right now.");
    } finally {
      setLoading(false);
    }
  };

  const advanceAfterReveal = () => {
    if (!current) return;
    const nextDone = completedIds.includes(current.id) ? completedIds : [...completedIds, current.id];
    setCompletedIds(nextDone);
    // Immediately clear match BEFORE moving to next person so zero peeking is possible!
    setCurrentMatch(null);
    setError("");
    if (index + 1 < queue.length) {
      setIndex(index + 1);
      setStage("handoff");
      playPop();
    } else {
      setStage("done");
      playChime();
    }
  };

  const skipCurrent = () => {
    setCurrentMatch(null);
    setError("");
    if (index + 1 < queue.length) {
      setIndex(index + 1);
      setStage("handoff");
    } else {
      setStage(completedIds.length > 0 ? "done" : "setup");
    }
  };

  const emergencyHide = () => {
    setCurrentMatch(null);
    setStage("handoff");
  };

  const handleClose = () => {
    setCurrentMatch(null);
    setLoading(false);
    setError("");
    onClose();
  };

  const completedPlayers = useMemo(
    () => queue.filter((p) => completedIds.includes(p.id)),
    [queue, completedIds],
  );

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title={
        <span className="inline-flex items-center gap-2">
          <PartyPopper className="h-4.5 w-4.5 text-coral-2" />
          <span>Pass-the-Phone Party Mode</span>
        </span>
      }
    >
      <AnimatePresence mode="wait">
        {stage === "setup" ? (
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="grid gap-4"
          >
            <div className="relative overflow-hidden rounded-2xl bg-[#122b23] p-4 text-cream ring-1 ring-gold/25">
              <PolarAuroraSky intensity={0.75} />
              <div className="relative z-10 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/20 text-gold">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <div className="eyebrow text-gold">{exchangeTitle}</div>
                  <h3 className="mt-0.5 font-display text-[21px] font-bold leading-snug">
                    Hand one phone around the table!
                  </h3>
                  <p className="mt-1 text-[13px] text-cream/80">
                    Each person gets a private screen curtain before opening their envelope, then taps <strong>Hide &amp; pass</strong> before handing it to the next person.
                  </p>
                </div>
              </div>
            </div>

            {players.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--line-2)] bg-paper p-6 text-center">
                <Lock className="mx-auto h-6 w-6 text-pine" />
                <div className="mt-2 font-display text-[19px] font-bold text-pine">
                  Everyone has their own email login
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  Because every player signed in with email, their Secret Santa matches stay strictly private on their own devices. Party Mode works for kids and anyone added without email.
                </p>
                <div className="mt-4">
                  <Button variant="secondary" onClick={handleClose}>
                    Close
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[12.5px] font-bold uppercase tracking-wider text-muted">
                    Who&apos;s ready to open? ({selectedIds.length} selected)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedIds(players.map((p) => p.id))}
                      className="rounded-lg bg-pine/[0.06] px-2.5 py-1 text-[11.5px] font-semibold text-pine hover:bg-pine/[0.12]"
                    >
                      Select all
                    </button>
                    {players.some((p) => !p.revealed) && players.some((p) => p.revealed) ? (
                      <button
                        type="button"
                        onClick={() => setSelectedIds(players.filter((p) => !p.revealed).map((p) => p.id))}
                        className="rounded-lg bg-pine/[0.06] px-2.5 py-1 text-[11.5px] font-semibold text-pine hover:bg-pine/[0.12]"
                      >
                        Unopened only
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="grid max-h-[36vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {players.map((p) => {
                    const checked = selectedSet.has(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlayer(p.id)}
                        className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                          checked
                            ? "border-pine bg-pine/[0.05] ring-1 ring-pine/30"
                            : "border-[var(--line)] bg-white hover:bg-paper"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            checked
                              ? "border-pine bg-pine text-cream"
                              : "border-[var(--line-2)] bg-white"
                          }`}
                        >
                          {checked ? <Check className="h-3.5 w-3.5 text-gold" /> : null}
                        </span>
                        <Avatar name={p.name} avatar={p.avatar} size={32} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[14px] font-semibold text-pine">{p.name}</div>
                          <div className="text-[11.5px] text-muted">
                            {p.revealed ? "Opened earlier" : "Waiting to reveal"}
                          </div>
                        </div>
                        {p.revealed ? <Pill tone="teal">Opened</Pill> : <Pill tone="gold">Ready</Pill>}
                      </button>
                    );
                  })}
                </div>

                {skippedEmailCount > 0 ? (
                  <div className="flex items-start gap-2 rounded-xl bg-teal/20 px-3 py-2 text-[12.5px] text-pine ring-1 ring-teal/40">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      {skippedEmailCount} {skippedEmailCount === 1 ? "person has" : "people have"} their own email sign-in, so their matches stay private on their own phones.
                    </span>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-4">
                  <Button variant="ghost" onClick={handleClose}>
                    Cancel
                  </Button>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedIds.length >= 2 ? (
                      <Button
                        variant="secondary"
                        onClick={() => startParty(true)}
                        icon={<Shuffle className="h-4 w-4" />}
                      >
                        Shuffle order
                      </Button>
                    ) : null}
                    <Button
                      variant="gold"
                      disabled={selectedIds.length === 0}
                      onClick={() => startParty(false)}
                      icon={<PartyPopper className="h-4 w-4" />}
                    >
                      Start Party ({selectedIds.length})
                    </Button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        ) : null}

        {stage === "handoff" && current ? (
          <motion.div
            key={`handoff-${current.id}`}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="grid gap-4"
          >
            {/* Queue progress pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Pill tone="gold">
                Person {index + 1} of {queue.length}
              </Pill>
              <div className="flex flex-wrap items-center gap-1.5">
                {queue.map((p, i) => {
                  const done = completedIds.includes(p.id);
                  const active = i === index;
                  return (
                    <span
                      key={p.id}
                      title={p.name}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold transition ${
                        active
                          ? "bg-pine text-cream ring-2 ring-gold"
                          : done
                            ? "bg-teal/35 text-pine"
                            : "bg-pine/[0.06] text-muted"
                      }`}
                    >
                      {done ? <Check className="h-3 w-3 text-pine" /> : null}
                      <span>{firstName(p.name)}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Privacy Curtain */}
            <div className="relative overflow-hidden rounded-[26px] bg-[#0f221c] px-6 py-8 text-center text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/25">
              <PolarAuroraSky intensity={0.95} shootingStar />
              <Snow count={22} />
              <Starburst size={18} className="left-[10%] top-[14%]" />
              <Starburst size={14} color="#ce7e69" className="bottom-[16%] right-[12%]" delay={0.9} />

              <div className="relative z-10 flex flex-col items-center">
                <div className="eyebrow text-gold">Privacy shield active</div>
                <motion.div
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 18 }}
                  className="mt-4"
                >
                  <Avatar name={current.name} avatar={current.avatar} size={78} ring />
                </motion.div>
                <h3 className="mt-4 font-display text-[30px] font-bold leading-tight sm:text-[36px]">
                  Hand the phone to <em className="italic font-medium text-gold">{firstName(current.name)}</em>
                </h3>
                <p className="mt-2 max-w-sm text-[13.5px] leading-relaxed text-cream/80">
                  Make sure nobody else is peeking over your shoulder. When only <strong>{firstName(current.name)}</strong> is looking, tap below!
                </p>

                {error ? (
                  <div className="mt-3 rounded-xl bg-coral/25 px-3 py-2 text-[13px] font-medium text-cream ring-1 ring-coral/50">
                    {error}
                  </div>
                ) : null}

                <div className="mt-6 flex w-full max-w-sm flex-col gap-2">
                  <Button
                    variant="gold"
                    size="lg"
                    className="w-full"
                    loading={loading}
                    onClick={openCurrentEnvelope}
                    icon={<Mail className="h-4 w-4" />}
                  >
                    I&apos;m {firstName(current.name)} — open my envelope
                  </Button>
                  <div className="mt-1 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={skipCurrent}
                      className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-cream/65 hover:text-cream"
                    >
                      <SkipForward className="h-3.5 w-3.5" /> Skip {firstName(current.name)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStage("setup")}
                      className="text-[12.5px] font-semibold text-cream/65 hover:text-cream"
                    >
                      Change list
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {stage === "reveal" && current && currentMatch ? (
          <motion.div
            key={`reveal-${current.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <Pill tone="gold">
                {firstName(current.name)}&apos;s eyes only · {index + 1} of {queue.length}
              </Pill>
              <button
                type="button"
                onClick={emergencyHide}
                className="inline-flex items-center gap-1.5 rounded-full bg-pine/10 px-3 py-1 text-[12px] font-semibold text-pine hover:bg-pine/15"
              >
                <EyeOff className="h-3.5 w-3.5" /> Quick hide
              </button>
            </div>

            <EnvelopeReveal
              key={`party-env-${current.id}-${currentMatch.recipientId}`}
              forName={firstName(current.name)}
              name={currentMatch.recipientName}
              subtitle={
                currentMatch.budgetCents != null
                  ? `Spending limit ${formatMoney(currentMatch.budgetCents)}`
                  : "Keep it a secret!"
              }
              autoOpen
              hideReplay
              hideSoundButton={hideSoundButton}
            >
              <Button
                variant="gold"
                size="lg"
                onClick={advanceAfterReveal}
                icon={next ? <ArrowRight className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              >
                {next
                  ? `Got it! Hide & pass to ${firstName(next.name)}`
                  : "Got it! Hide & finish party"}
              </Button>
            </EnvelopeReveal>

            <Button variant="secondary" className="w-full" onClick={advanceAfterReveal} icon={<EyeOff className="h-4 w-4" />}>
              {next
                ? `Hide match now & pass to ${firstName(next.name)}`
                : "Hide match & finish"}
            </Button>
          </motion.div>
        ) : null}

        {stage === "done" ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="grid gap-4"
          >
            <div className="relative overflow-hidden rounded-[26px] bg-[#0f221c] px-6 py-8 text-center text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/25">
              <PolarAuroraSky intensity={1.1} shootingStar />
              <Snow count={26} />
              <Starburst size={20} className="left-[12%] top-[14%]" />
              <Starburst size={16} color="#ce7e69" className="bottom-[16%] right-[12%]" delay={0.6} />

              <div className="relative z-10 flex flex-col items-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold/20 text-gold">
                  <PartyPopper className="h-6 w-6" />
                </div>
                <div className="eyebrow mt-3 text-gold">Party reveal complete</div>
                <h3 className="mt-1 font-display text-[30px] font-bold leading-tight">
                  All {completedPlayers.length} {completedPlayers.length === 1 ? "match" : "matches"} revealed!
                </h3>
                <p className="mt-1.5 max-w-md text-[13.5px] text-cream/80">
                  Everyone in the room knows who they&apos;re shopping for — zero peeking, zero spoilers, and no emails required.
                </p>

                {completedPlayers.length > 0 ? (
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {completedPlayers.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-semibold text-cream ring-1 ring-white/15"
                      >
                        <Avatar name={p.name} avatar={p.avatar} size={22} />
                        <span>{firstName(p.name)}</span>
                        <Check className="h-3.5 w-3.5 text-gold" />
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  <Button variant="gold" size="lg" onClick={handleClose}>
                    Done — back to swap
                  </Button>
                  <Button variant="glass" size="lg" onClick={() => setStage("setup")}>
                    Reveal another group
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Modal>
  );
}
