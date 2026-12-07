"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardPaste,
  DollarSign,
  Minus,
  Plus,
  ShieldBan,
  Shuffle,
  Sparkles,
  Users,
  Wand2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { groupExclusionRules, type GroupedRule } from "@/lib/draw";
import { formatMoney, MAX_PEOPLE } from "@/lib/format";
import { Avatar, Button, Modal, Pill, Toggle } from "../ui";
import { RestrictionsManager, type RestrictionEdge } from "./RestrictionsManager";

export type WizardNewMember = {
  name: string;
  wishlistOnly: boolean;
  managed: boolean;
};

export type WizardPerson = {
  id: string;
  name: string;
  avatar?: string | null;
  role?: string;
  wishlistOnly?: boolean;
  managedByMemberId?: string | null;
};

type MemberKind = "draw" | "draw-no-email" | "lists-only" | "kid";

type DraftRow = {
  key: number;
  name: string;
  kind: MemberKind;
};

type StepId = "size" | "names" | "rules" | "restrictions" | "ready";

const SIZE_PRESETS = [4, 6, 8, 10, 12, 16, 20];

const BUDGET_PRESETS = [
  { label: "Under $25", value: "25" },
  { label: "Up to $30", value: "30" },
  { label: "Up to $50", value: "50" },
  { label: "Up to $75", value: "75" },
  { label: "Up to $100", value: "100" },
  { label: "No limit", value: "" },
];

const PLACEHOLDERS = ["Alex", "Jordan", "Taylor", "Morgan", "Casey", "Riley", "Jamie", "Avery", "Quinn", "Parker", "Sam", "Drew"];

function parsePastedNames(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((s) =>
      s
        .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, "")
        .trim()
        .replace(/\s+/g, " "),
    )
    .filter(Boolean);
}

export function SetupWizardModal({
  open,
  onClose,
  exchangeTitle,
  isWishlistOnlyMode,
  drawn,
  people,
  budgetCents,
  noSwapPairs,
  avoidLastYear = true,
  supportsAvoidLastYear = false,
  edges,
  onAddMembers,
  onSaveSettings,
  onAddRestriction,
  onRemoveRestriction,
  onDrawNow,
}: {
  open: boolean;
  onClose: () => void;
  exchangeTitle: string;
  isWishlistOnlyMode: boolean;
  drawn: boolean;
  people: WizardPerson[];
  budgetCents: number | null;
  noSwapPairs: boolean;
  avoidLastYear?: boolean;
  supportsAvoidLastYear?: boolean;
  edges: RestrictionEdge[];
  onAddMembers: (members: WizardNewMember[]) => Promise<void> | void;
  onSaveSettings: (settings: {
    budget: string | null;
    noSwapPairs: boolean;
    avoidLastYear?: boolean;
  }) => Promise<void> | void;
  onAddRestriction: (fromId: string, toId: string, reason?: string) => Promise<void> | void;
  onRemoveRestriction: (rule: GroupedRule) => Promise<void> | void;
  onDrawNow?: () => Promise<void> | void;
}) {
  const steps: { id: StepId; label: string }[] = useMemo(
    () =>
      isWishlistOnlyMode
        ? [
            { id: "size", label: "People" },
            { id: "names", label: "Names" },
            { id: "rules", label: "Price limit" },
            { id: "ready", label: "Ready" },
          ]
        : [
            { id: "size", label: "People" },
            { id: "names", label: "Names" },
            { id: "rules", label: "Price & rules" },
            { id: "restrictions", label: "Restrictions" },
            { id: "ready", label: "Ready" },
          ],
    [isWishlistOnlyMode],
  );

  const defaultKind: MemberKind = isWishlistOnlyMode ? "lists-only" : "draw";
  const minCount = Math.max(3, people.length);
  const initialCount = people.length <= 1 ? 6 : Math.min(MAX_PEOPLE, Math.max(people.length, 4));

  const [wasOpen, setWasOpen] = useState(open);
  const [step, setStep] = useState<StepId>("size");
  const [targetCount, setTargetCount] = useState<number>(initialCount);
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [nextRowKey, setNextRowKey] = useState(1);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [budgetStr, setBudgetStr] = useState(budgetCents != null ? String(budgetCents / 100) : "");
  const [noSwapDraft, setNoSwapDraft] = useState(noSwapPairs);
  const [avoidLastYearDraft, setAvoidLastYearDraft] = useState(avoidLastYear);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Reset wizard state cleanly whenever opened
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const startTarget = people.length <= 1 ? 6 : Math.min(MAX_PEOPLE, Math.max(people.length, 4));
      setStep("size");
      setTargetCount(startTarget);
      setRows([]);
      setNextRowKey(1);
      setPasteOpen(false);
      setPasteText("");
      setBudgetStr(budgetCents != null ? String(budgetCents / 100) : "");
      setNoSwapDraft(noSwapPairs);
      setAvoidLastYearDraft(avoidLastYear);
      setBusy(false);
      setError("");
    }
  }

  const drawPeople = useMemo(() => people.filter((p) => !p.wishlistOnly), [people]);
  const groupedRules = useMemo(() => groupExclusionRules(edges), [edges]);
  const stepIndex = Math.max(0, steps.findIndex((s) => s.id === step));

  const syncRowsForTarget = (desiredTotal: number) => {
    const needed = Math.max(0, Math.min(MAX_PEOPLE, desiredTotal) - people.length);
    setRows((prev) => {
      if (prev.length === needed) return prev;
      if (prev.length > needed) {
        // Trim only trailing empty rows first, then excess if needed
        const trimmed = prev.slice();
        while (trimmed.length > needed && !trimmed[trimmed.length - 1].name.trim()) {
          trimmed.pop();
        }
        return trimmed.length > needed ? trimmed.slice(0, needed) : trimmed;
      }
      const next = prev.slice();
      let k = nextRowKey;
      while (next.length < needed) {
        next.push({ key: k++, name: "", kind: defaultKind });
      }
      setNextRowKey(k);
      return next;
    });
  };

  const goToNames = () => {
    setError("");
    syncRowsForTarget(targetCount);
    setStep("names");
  };

  const addBlankRow = () => {
    if (people.length + rows.length >= MAX_PEOPLE) return;
    const k = nextRowKey;
    setNextRowKey(k + 1);
    setRows((prev) => [...prev, { key: k, name: "", kind: defaultKind }]);
    setTargetCount((c) => Math.max(c, people.length + rows.length + 1));
  };

  const handleApplyPaste = () => {
    const parsed = parsePastedNames(pasteText);
    if (!parsed.length) return;
    const existingLower = new Set(people.map((p) => p.name.toLowerCase()));
    const alreadyTyped = new Set(rows.map((r) => r.name.trim().toLowerCase()).filter(Boolean));
    const fresh: string[] = [];
    for (const n of parsed) {
      const l = n.toLowerCase();
      if (existingLower.has(l) || alreadyTyped.has(l)) continue;
      alreadyTyped.add(l);
      fresh.push(n.slice(0, 40));
    }
    if (!fresh.length) {
      setError("Everyone in that pasted list is already added.");
      return;
    }
    setError("");
    let k = nextRowKey;
    const nextRows = rows.slice();
    for (const name of fresh) {
      const emptyIdx = nextRows.findIndex((r) => !r.name.trim());
      if (emptyIdx >= 0) {
        nextRows[emptyIdx] = { ...nextRows[emptyIdx], name };
      } else if (people.length + nextRows.length < MAX_PEOPLE) {
        nextRows.push({ key: k++, name, kind: defaultKind });
      }
    }
    setNextRowKey(k);
    setRows(nextRows);
    setTargetCount(Math.min(MAX_PEOPLE, Math.max(targetCount, people.length + nextRows.length)));
    setPasteText("");
    setPasteOpen(false);
  };

  const handleSaveNames = async () => {
    setError("");
    const nonEmpty = rows.filter((r) => r.name.trim());
    if (nonEmpty.length === 0) {
      setStep("rules");
      return;
    }
    const existingLower = new Set(people.map((p) => p.name.toLowerCase()));
    const seen = new Set<string>();
    const payload: WizardNewMember[] = [];
    for (const r of nonEmpty) {
      const clean = r.name.trim().replace(/\s+/g, " ");
      const lower = clean.toLowerCase();
      if (existingLower.has(lower)) {
        setError(`"${clean}" is already in this swap. Add a last initial or remove the duplicate row.`);
        return;
      }
      if (seen.has(lower)) {
        setError(`You entered "${clean}" twice — add a last initial so people can tell them apart.`);
        return;
      }
      seen.add(lower);
      const isNoEmail = r.kind === "draw-no-email" || r.kind === "kid";
      const wishlistOnly = isWishlistOnlyMode || r.kind === "lists-only" || r.kind === "kid";
      payload.push({ name: clean, wishlistOnly, managed: isNoEmail });
    }

    setBusy(true);
    try {
      await onAddMembers(payload);
      setRows([]);
      setStep("rules");
    } catch (e) {
      setError((e as Error).message || "Couldn't add those people. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRules = async () => {
    setError("");
    const trimmed = budgetStr.trim();
    if (trimmed) {
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n < 0 || n > 100000) {
        setError("Enter a valid dollar amount, or leave blank for no limit.");
        return;
      }
    }
    const currentBudgetStr = budgetCents != null ? String(budgetCents / 100) : "";
    const budgetChanged = trimmed !== currentBudgetStr;
    const rulesChanged =
      !drawn &&
      (noSwapDraft !== noSwapPairs || (supportsAvoidLastYear && avoidLastYearDraft !== avoidLastYear));

    if (!budgetChanged && !rulesChanged) {
      setStep(isWishlistOnlyMode ? "ready" : "restrictions");
      return;
    }

    setBusy(true);
    try {
      await onSaveSettings({
        budget: trimmed ? trimmed : null,
        noSwapPairs: noSwapDraft,
        ...(supportsAvoidLastYear ? { avoidLastYear: avoidLastYearDraft } : {}),
      });
      setStep(isWishlistOnlyMode ? "ready" : "restrictions");
    } catch (e) {
      setError((e as Error).message || "Couldn't save those settings. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleDrawFromSummary = async () => {
    if (!onDrawNow) return;
    setBusy(true);
    setError("");
    try {
      await onDrawNow();
      onClose();
    } catch (e) {
      setError((e as Error).message || "Couldn't draw names right now.");
    } finally {
      setBusy(false);
    }
  };

  const newSlotsCount = Math.max(0, targetCount - people.length);

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      size={step === "restrictions" ? "xl" : "lg"}
      title={
        <span className="inline-flex items-center gap-2">
          <Wand2 className="h-4.5 w-4.5 text-coral-2" />
          <span>Quick swap setup</span>
        </span>
      }
    >
      {/* Progress Stepper */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-1.5">
          {steps.map((s, idx) => {
            const done = idx < stepIndex;
            const active = idx === stepIndex;
            const clickable = !busy && (idx < stepIndex || (s.id !== "names" && s.id !== "restrictions") || people.length >= 2);
            return (
              <div key={s.id} className="flex flex-1 items-center gap-1.5">
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (!clickable) return;
                    setError("");
                    if (s.id === "names") syncRowsForTarget(targetCount);
                    setStep(s.id);
                  }}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold transition ${
                    active
                      ? "bg-pine text-cream shadow-xs"
                      : done
                        ? "bg-teal/35 text-pine hover:bg-teal/50"
                        : "bg-pine/[0.05] text-muted hover:bg-pine/[0.09] hover:text-pine"
                  } ${!clickable ? "cursor-default" : "cursor-pointer"}`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold ${
                      active ? "bg-gold text-pine-3" : done ? "bg-pine text-cream" : "bg-pine/10 text-muted"
                    }`}
                  >
                    {done ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                  </span>
                  <span className="hidden whitespace-nowrap sm:inline">{s.label}</span>
                </button>
                {idx < steps.length - 1 ? (
                  <div className={`h-[2px] flex-1 rounded-full ${done ? "bg-pine/40" : "bg-[var(--line)]"}`} />
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 text-[12px] text-muted sm:hidden">
          Step {stepIndex + 1} of {steps.length} · <span className="font-semibold text-pine">{steps[stepIndex]?.label}</span>
        </div>
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        {step === "size" ? (
          <motion.div
            key="size"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.16 }}
            className="grid gap-4"
          >
            <div>
              <div className="eyebrow text-coral-2">{exchangeTitle}</div>
              <h3 className="mt-1 font-display text-[25px] font-bold leading-tight text-pine">
                How many people are in this swap?
              </h3>
              <p className="mt-1 text-[13.5px] text-muted">
                Include yourself! You can always add or remove people later.
              </p>
            </div>

            {/* Number Stepper */}
            <div className="flex flex-col items-center justify-center rounded-2xl bg-paper p-5 ring-1 ring-[var(--line)]">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setTargetCount((c) => Math.max(minCount, c - 1))}
                  disabled={targetCount <= minCount}
                  aria-label="Fewer people"
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--line-2)] bg-white text-pine shadow-xs transition hover:bg-pine/[0.05] disabled:opacity-35"
                >
                  <Minus className="h-5 w-5" />
                </button>
                <div className="min-w-[84px] text-center">
                  <input
                    type="number"
                    min={minCount}
                    max={MAX_PEOPLE}
                    value={targetCount}
                    aria-label="Total number of people"
                    onChange={(e) => {
                      const n = parseInt(e.target.value, 10);
                      if (!Number.isNaN(n)) setTargetCount(Math.max(minCount, Math.min(MAX_PEOPLE, n)));
                    }}
                    className="w-20 bg-transparent text-center font-display text-[44px] font-bold leading-none text-pine outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <div className="mt-0.5 text-[12px] font-semibold uppercase tracking-wider text-muted">people</div>
                </div>
                <button
                  type="button"
                  onClick={() => setTargetCount((c) => Math.min(MAX_PEOPLE, c + 1))}
                  disabled={targetCount >= MAX_PEOPLE}
                  aria-label="More people"
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--line-2)] bg-white text-pine shadow-xs transition hover:bg-pine/[0.05] disabled:opacity-35"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>

              {/* Quick size chips */}
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {SIZE_PRESETS.filter((n) => n >= minCount).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setTargetCount(n)}
                    className={`rounded-full px-3 py-1 text-[12.5px] font-semibold transition ${
                      targetCount === n
                        ? "bg-pine text-cream shadow-xs"
                        : "bg-white text-pine ring-1 ring-[var(--line)] hover:bg-pine/[0.05]"
                    }`}
                  >
                    {n} people
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-teal/20 px-3.5 py-2.5 text-[13px] text-pine ring-1 ring-teal/40">
              <Users className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                {people.length <= 1 ? (
                  <>
                    You&apos;re already #1 (<strong>{people[0]?.name ?? "Organizer"}</strong>) — next we&apos;ll ask for{" "}
                    <strong>{newSlotsCount} more {newSlotsCount === 1 ? "name" : "names"}</strong>.
                  </>
                ) : newSlotsCount > 0 ? (
                  <>
                    <strong>{people.length} people</strong> are already in this swap — next we&apos;ll add{" "}
                    <strong>{newSlotsCount} more</strong>.
                  </>
                ) : (
                  <>
                    <strong>{people.length} people</strong> are already in this swap. Bump the number up to add more, or hit Next to review names, price limit, and draw rules.
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] pt-4">
              <Button variant="ghost" onClick={onClose}>
                Skip setup
              </Button>
              <Button onClick={goToNames} icon={<ArrowRight className="h-4 w-4" />}>
                {newSlotsCount > 0 ? `Next: Add ${newSlotsCount} names` : "Next: Names"}
              </Button>
            </div>
          </motion.div>
        ) : null}

        {step === "names" ? (
          <motion.div
            key="names"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.16 }}
            className="grid gap-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-[24px] font-bold leading-tight text-pine">Who&apos;s joining?</h3>
                <p className="mt-0.5 text-[13px] text-muted">
                  Type first names below (press Enter to jump to the next line) — no emails needed to get started.
                </p>
              </div>
              {!drawn ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setPasteOpen((x) => !x)}
                  icon={<ClipboardPaste className="h-3.5 w-3.5" />}
                >
                  {pasteOpen ? "Hide paste" : "Paste names"}
                </Button>
              ) : null}
            </div>

            {/* Already in swap */}
            {people.length > 0 ? (
              <div className="rounded-2xl bg-paper px-3.5 py-2.5 ring-1 ring-[var(--line)]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Already in swap ({people.length})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {people.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[12.5px] font-semibold text-pine ring-1 ring-[var(--line)]"
                    >
                      <Avatar name={p.name} avatar={p.avatar} size={18} />
                      <span>{p.name}</span>
                      {p.role === "organizer" ? <span className="text-[10.5px] text-gold-2">Organizer</span> : null}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Paste names helper */}
            {pasteOpen ? (
              <div className="rounded-2xl bg-gold/15 p-3.5 ring-1 ring-gold/40">
                <label className="text-[12.5px] font-bold text-pine">Paste names (one per line or comma-separated)</label>
                <textarea
                  className="input mt-1.5 min-h-[84px] resize-y bg-white text-[13.5px]"
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={"Alex, Jordan, Taylor, Morgan\nCasey\nRiley"}
                />
                <div className="mt-2 flex justify-end gap-2">
                  <Button type="button" size="sm" variant="ghost" onClick={() => setPasteOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="button" size="sm" onClick={handleApplyPaste} disabled={!pasteText.trim()}>
                    Fill name slots
                  </Button>
                </div>
              </div>
            ) : null}

            {drawn ? (
              <div className="rounded-xl bg-gold/20 px-3.5 py-2.5 text-[13px] text-pine ring-1 ring-gold/45">
                Names are already drawn. To add more draw players in bulk, reset the pool from Organize — or skip ahead to review your price limit.
              </div>
            ) : (
              <>
                <div className="grid max-h-[38vh] gap-2 overflow-y-auto pr-1">
                  {rows.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--line-2)] px-4 py-5 text-center text-[13.5px] text-muted">
                      All {people.length} people are already added! Tap <strong>+ Add another person</strong> below if you forgot someone, or continue to Price &amp; rules.
                    </div>
                  ) : (
                    rows.map((row, idx) => (
                      <div key={row.key} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                        <span className="w-7 shrink-0 text-right text-[12px] font-bold text-muted">
                          #{people.length + idx + 1}
                        </span>
                        <input
                          ref={(el) => {
                            inputRefs.current[idx] = el;
                          }}
                          className="input min-w-[140px] flex-1 py-2 text-[14px]"
                          value={row.name}
                          maxLength={40}
                          autoFocus={idx === 0 && rows.length > 0}
                          placeholder={`Person ${people.length + idx + 1} (e.g. ${PLACEHOLDERS[idx % PLACEHOLDERS.length]})`}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, name: val } : r)));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (idx < rows.length - 1) {
                                inputRefs.current[idx + 1]?.focus();
                              } else if (row.name.trim() && people.length + rows.length < MAX_PEOPLE) {
                                addBlankRow();
                                window.setTimeout(() => inputRefs.current[idx + 1]?.focus(), 20);
                              }
                            }
                          }}
                        />
                        <select
                          aria-label={`Participation type for person ${people.length + idx + 1}`}
                          value={row.kind}
                          onChange={(e) => {
                            const kind = e.target.value as MemberKind;
                            setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, kind } : r)));
                          }}
                          className="input w-auto shrink-0 py-2 text-[12.5px] font-semibold text-pine"
                        >
                          {!isWishlistOnlyMode ? (
                            <>
                              <option value="draw">In draw (email invite)</option>
                              <option value="draw-no-email">In draw — no email (kid)</option>
                              <option value="lists-only">Lists only (no draw)</option>
                              <option value="kid">Kid list only (no draw)</option>
                            </>
                          ) : (
                            <>
                              <option value="lists-only">Own login</option>
                              <option value="kid">Kid list (managed)</option>
                            </>
                          )}
                        </select>
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                          aria-label="Remove row"
                          className="rounded-lg p-1.5 text-muted hover:bg-coral/10 hover:text-coral-2"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {people.length + rows.length < MAX_PEOPLE ? (
                  <div>
                    <button
                      type="button"
                      onClick={addBlankRow}
                      className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold text-pine hover:bg-pine/[0.06]"
                    >
                      <Plus className="h-4 w-4 text-coral-2" /> Add another person
                    </button>
                  </div>
                ) : null}
              </>
            )}

            {error ? <p className="text-[13px] font-medium text-coral-2">{error}</p> : null}

            <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] pt-4">
              <Button variant="ghost" disabled={busy} onClick={() => (setError(""), setStep("size"))} icon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button loading={busy} onClick={handleSaveNames} icon={<ArrowRight className="h-4 w-4" />}>
                {rows.some((r) => r.name.trim()) ? "Save names & continue" : "Next: Price & rules"}
              </Button>
            </div>
          </motion.div>
        ) : null}

        {step === "rules" ? (
          <motion.div
            key="rules"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.16 }}
            className="grid gap-5"
          >
            <div>
              <h3 className="font-display text-[24px] font-bold leading-tight text-pine">
                {isWishlistOnlyMode ? "Set a price limit" : "Price range & draw rules"}
              </h3>
              <p className="mt-0.5 text-[13px] text-muted">
                Everyone sees the spending cap on their wishlist, and over-budget items get a gentle red warning.
              </p>
            </div>

            {/* Price $ range presets + custom input */}
            <div className="rounded-2xl bg-paper p-4 ring-1 ring-[var(--line)]">
              <div className="flex items-center gap-2 text-[13px] font-bold text-pine">
                <DollarSign className="h-4 w-4 text-coral-2" />
                <span>Spending limit per person</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {BUDGET_PRESETS.map((p) => {
                  const selected = budgetStr.trim() === p.value;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setBudgetStr(p.value)}
                      className={`rounded-xl px-3 py-1.5 text-[13px] font-semibold transition ${
                        selected
                          ? "bg-pine text-cream shadow-xs"
                          : "bg-white text-pine ring-1 ring-[var(--line)] hover:bg-pine/[0.05]"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="relative max-w-[190px] flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-muted">$</span>
                  <input
                    className="input bg-white pl-7 font-semibold"
                    value={budgetStr}
                    inputMode="decimal"
                    onChange={(e) => setBudgetStr(e.target.value.replace(/[^\d.]/g, ""))}
                    placeholder="No limit"
                    aria-label="Custom spending limit in dollars"
                  />
                </div>
                <span className="text-[12.5px] text-muted">
                  {budgetStr.trim() ? `Cap set to $${budgetStr.trim()} per person` : "No spending cap"}
                </span>
              </div>
            </div>

            {/* Draw rules */}
            {!isWishlistOnlyMode ? (
              <div className="rounded-2xl bg-paper p-4 ring-1 ring-[var(--line)]">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-pine">
                    <Shuffle className="h-4 w-4 text-coral-2" />
                    <span>Draw rules</span>
                  </div>
                  {drawn ? <Pill>Locked after draw</Pill> : null}
                </div>
                <Toggle
                  checked={noSwapDraft}
                  disabled={drawn}
                  onChange={setNoSwapDraft}
                  label="No swapping pairs"
                  hint="If Mom draws Dad, Dad can't draw Mom."
                />
                {supportsAvoidLastYear ? (
                  <Toggle
                    checked={avoidLastYearDraft}
                    disabled={drawn}
                    onChange={setAvoidLastYearDraft}
                    label="Avoid last year's matches"
                    hint="Nobody gets the same person two years in a row when rules allow it."
                  />
                ) : null}
              </div>
            ) : null}

            {error ? <p className="text-[13px] font-medium text-coral-2">{error}</p> : null}

            <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] pt-4">
              <Button variant="ghost" disabled={busy} onClick={() => (setError(""), setStep("names"))} icon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button loading={busy} onClick={handleSaveRules} icon={<ArrowRight className="h-4 w-4" />}>
                {isWishlistOnlyMode ? "Save & finish" : "Next: Restrictions board"}
              </Button>
            </div>
          </motion.div>
        ) : null}

        {step === "restrictions" ? (
          <motion.div
            key="restrictions"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.16 }}
            className="grid gap-4"
          >
            {drawPeople.length < 3 ? (
              <div className="rounded-2xl border border-dashed border-[var(--line-2)] bg-paper p-6 text-center">
                <ShieldBan className="mx-auto h-7 w-7 text-coral-2" />
                <h4 className="mt-2 font-display text-[20px] font-bold text-pine">Need at least 3 players in the draw</h4>
                <p className="mt-1 text-[13px] text-muted">
                  You currently have {drawPeople.length} {drawPeople.length === 1 ? "person" : "people"} in the Secret Santa draw. Go back to add a couple more names, or skip this step for now.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button variant="secondary" onClick={goToNames}>
                    Back to add names
                  </Button>
                </div>
              </div>
            ) : (
              <RestrictionsManager
                embedded
                people={drawPeople}
                edges={edges}
                locked={drawn}
                noSwapPairs={noSwapDraft}
                onAddPair={onAddRestriction}
                onRemoveRule={onRemoveRestriction}
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-4">
              <Button variant="ghost" onClick={() => setStep("rules")} icon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <div className="flex items-center gap-2">
                {groupedRules.length === 0 ? (
                  <Button variant="secondary" onClick={() => setStep("ready")}>
                    No restrictions needed
                  </Button>
                ) : null}
                <Button onClick={() => setStep("ready")} icon={<ArrowRight className="h-4 w-4" />}>
                  {groupedRules.length > 0 ? `Next: Finish (${groupedRules.length} ${groupedRules.length === 1 ? "pair" : "pairs"})` : "Next: Finish"}
                </Button>
              </div>
            </div>
          </motion.div>
        ) : null}

        {step === "ready" ? (
          <motion.div
            key="ready"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.16 }}
            className="grid gap-4"
          >
            <div className="rounded-2xl bg-pine p-5 text-center text-cream">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gold/20 text-gold">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mt-3 font-display text-[26px] font-bold leading-tight">Your swap is all set!</h3>
              <p className="mx-auto mt-1 max-w-md text-[13.5px] text-cream/80">
                Everything is saved. Next, send invite links from Organize — or draw names right now (kids &amp; people without email can still draw and reveal on your phone!).
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 text-left">
                <div className="rounded-xl bg-white/10 px-3 py-2.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-gold">People</div>
                  <div className="mt-0.5 font-display text-[20px] font-bold">{people.length}</div>
                  <div className="text-[11.5px] text-cream/70">
                    {isWishlistOnlyMode ? "Family lists" : `${drawPeople.length} in draw`}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 px-3 py-2.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-gold">Price cap</div>
                  <div className="mt-0.5 font-display text-[20px] font-bold">
                    {budgetCents != null ? formatMoney(budgetCents) : "No limit"}
                  </div>
                  <div className="text-[11.5px] text-cream/70">per person</div>
                </div>
                <div className="rounded-xl bg-white/10 px-3 py-2.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-gold">
                    {isWishlistOnlyMode ? "Mode" : "Restrictions"}
                  </div>
                  <div className="mt-0.5 font-display text-[20px] font-bold">
                    {isWishlistOnlyMode ? "Lists" : groupedRules.length}
                  </div>
                  <div className="text-[11.5px] text-cream/70">
                    {isWishlistOnlyMode ? "No draw" : groupedRules.length === 1 ? "blocked pair" : "blocked pairs"}
                  </div>
                </div>
              </div>
            </div>

            {error ? <p className="text-[13px] font-medium text-coral-2">{error}</p> : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-4">
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => setStep(isWishlistOnlyMode ? "rules" : "restrictions")}
                icon={<ArrowLeft className="h-4 w-4" />}
              >
                Back
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                {!isWishlistOnlyMode && !drawn && drawPeople.length >= 3 && onDrawNow ? (
                  <Button
                    variant="gold"
                    loading={busy}
                    onClick={handleDrawFromSummary}
                    icon={<Shuffle className="h-4 w-4" />}
                  >
                    Draw names for {drawPeople.length} now
                  </Button>
                ) : null}
                <Button variant={!isWishlistOnlyMode && !drawn && drawPeople.length >= 3 && onDrawNow ? "secondary" : "primary"} onClick={onClose} disabled={busy}>
                  Done — go to Organize
                </Button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Modal>
  );
}
