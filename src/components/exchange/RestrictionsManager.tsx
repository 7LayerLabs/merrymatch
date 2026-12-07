"use client";

import { AnimatePresence, motion } from "motion/react";
import { Eye, GripVertical, Lock, Search, ShieldBan, ShieldCheck, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  checkRuleFairness,
  groupExclusionRules,
  RULE_REASONS,
  type GroupedRule,
  type Rule,
} from "@/lib/draw";
import { Avatar, Pill } from "../ui";

export type RestrictionPerson = {
  id: string;
  name: string;
  avatar?: string | null;
};

export type RestrictionEdge = {
  id: string;
  fromId: string;
  toId: string;
  reason?: string | null;
};

type RestrictedTarget = {
  otherId: string;
  otherName: string;
  otherAvatar?: string | null;
  rule: GroupedRule;
};

function buildRestrictionsLookup(people: RestrictionPerson[], grouped: GroupedRule[]) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const map = new Map<string, RestrictedTarget[]>();
  for (const p of people) map.set(p.id, []);
  for (const r of grouped) {
    const a = byId.get(r.a);
    const b = byId.get(r.b);
    if (a && b) {
      map.get(r.a)?.push({ otherId: b.id, otherName: b.name, otherAvatar: b.avatar, rule: r });
      if (r.mutual) {
        map.get(r.b)?.push({ otherId: a.id, otherName: a.name, otherAvatar: a.avatar, rule: r });
      }
    }
  }
  for (const list of map.values()) {
    list.sort((x, y) => x.otherName.localeCompare(y.otherName));
  }
  return map;
}

export function RestrictionsManager({
  people,
  edges,
  locked,
  noSwapPairs,
  onAddPair,
  onRemoveRule,
  footer,
  embedded,
}: {
  people: RestrictionPerson[];
  edges: RestrictionEdge[];
  locked: boolean;
  noSwapPairs: boolean;
  onAddPair: (fromId: string, toId: string, reason?: string) => Promise<void> | void;
  onRemoveRule: (rule: GroupedRule) => Promise<void> | void;
  footer?: React.ReactNode;
  embedded?: boolean;
}) {
  const sortedPeople = useMemo(() => people.slice().sort((a, b) => a.name.localeCompare(b.name)), [people]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [overTargetId, setOverTargetId] = useState<string | null>(null);
  const [reason, setReason] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [onlyRestricted, setOnlyRestricted] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const activeIds = useMemo(() => new Set(sortedPeople.map((p) => p.id)), [sortedPeople]);
  const validEdges = useMemo(
    () => edges.filter((e) => activeIds.has(e.fromId) && activeIds.has(e.toId)),
    [edges, activeIds],
  );
  const grouped = useMemo(() => groupExclusionRules(validEdges), [validEdges]);
  const byPerson = useMemo(() => buildRestrictionsLookup(sortedPeople, grouped), [sortedPeople, grouped]);
  const nameOf = (id: string) => sortedPeople.find((p) => p.id === id)?.name ?? "Someone";

  const restrictedPeopleCount = useMemo(
    () => sortedPeople.filter((p) => (byPerson.get(p.id)?.length ?? 0) > 0).length,
    [sortedPeople, byPerson],
  );

  const fairness = useMemo(
    () =>
      checkRuleFairness(
        sortedPeople.map((p) => p.id),
        validEdges.map((e): Rule => ({ from: e.fromId, to: e.toId })),
        noSwapPairs,
        (id) => sortedPeople.find((p) => p.id === id)?.name ?? "Someone",
      ),
    [sortedPeople, validEdges, noSwapPairs],
  );

  const activeSourceId = draggingId ?? pickedId;

  const isAlreadyBlocked = (a: string, b: string) =>
    (byPerson.get(a) ?? []).some((x) => x.otherId === b);

  const dropOntoPerson = async (sourceId: string, targetId: string) => {
    if (locked || busyKey) return;
    if (!sourceId || !targetId || sourceId === targetId) return;
    if (isAlreadyBlocked(targetId, sourceId)) return;
    setBusyKey(`${targetId}:${sourceId}`);
    try {
      await onAddPair(targetId, sourceId, reason || undefined);
    } finally {
      setBusyKey(null);
      setDraggingId(null);
      setOverTargetId(null);
    }
  };

  const removeRule = async (rule: GroupedRule) => {
    if (locked || busyKey) return;
    setBusyKey(rule.key);
    try {
      await onRemoveRule(rule);
    } finally {
      setBusyKey(null);
    }
  };

  const visibleColumns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedPeople.filter((p) => {
      if (onlyRestricted && (byPerson.get(p.id)?.length ?? 0) === 0) return false;
      if (!q) return true;
      if (p.name.toLowerCase().includes(q)) return true;
      return (byPerson.get(p.id) ?? []).some((x) => x.otherName.toLowerCase().includes(q));
    });
  }, [sortedPeople, search, onlyRestricted, byPerson]);

  return (
    <div className={embedded ? "" : "card p-5"}>
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2">
        <ShieldBan className="h-4 w-4 text-coral-2" />
        <h3 className={`font-display font-bold text-pine ${embedded ? "text-[19px]" : "text-[22px]"}`}>Who can&apos;t draw who</h3>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {grouped.length > 0 ? (
            <Pill tone="gold">
              {grouped.length} {grouped.length === 1 ? "pair" : "pairs"}
            </Pill>
          ) : null}
          <Pill tone="teal">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" /> Visible to everyone
            </span>
          </Pill>
          {locked ? (
            <Pill>
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" /> Locked
              </span>
            </Pill>
          ) : null}
        </div>
      </div>

      <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-teal/20 px-3 py-2 text-[12.5px] text-pine ring-1 ring-teal/40">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
        <span>
          <strong>Drag any name</strong> underneath the person they can&apos;t draw (or tap a name, then tap a card on mobile). Every drop blocks{" "}
          <strong>both ways automatically</strong>, shows publicly to everyone on their Match tab, and prevents forced matches.
        </span>
      </div>

      {/* Draggable Roster Tray + Optional Tag + Filter */}
      {!locked ? (
        <div className="mt-4 rounded-2xl bg-paper p-3.5 ring-1 ring-[var(--line)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12px] font-bold uppercase tracking-wider text-pine">
              People — drag onto any card below
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] font-semibold text-muted">Optional tag:</span>
              <button
                type="button"
                onClick={() => setReason("")}
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                  reason === "" ? "bg-pine text-cream" : "bg-white text-muted ring-1 ring-[var(--line)] hover:text-pine"
                }`}
              >
                None
              </button>
              {RULE_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                    reason === r ? "bg-pine text-cream" : "bg-white text-muted ring-1 ring-[var(--line)] hover:text-pine"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Draggable / Tap-to-pick chips */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {sortedPeople.map((p) => {
              const isPicked = pickedId === p.id;
              const isDragging = draggingId === p.id;
              return (
                <div
                  key={p.id}
                  draggable={!locked}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", p.id);
                    e.dataTransfer.effectAllowed = "copy";
                    setDraggingId(p.id);
                    setPickedId(null);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setOverTargetId(null);
                  }}
                  onClick={() => setPickedId((cur) => (cur === p.id ? null : p.id))}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPickedId((cur) => (cur === p.id ? null : p.id));
                    }
                  }}
                  title={`Drag ${p.name} onto a card below, or click to select`}
                  className={`inline-flex select-none items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold transition ${
                    isPicked
                      ? "cursor-pointer bg-pine text-cream shadow-sm ring-2 ring-gold"
                      : isDragging
                        ? "cursor-grabbing bg-gold/30 text-pine opacity-65 ring-1 ring-gold"
                        : "cursor-grab bg-white text-pine shadow-xs ring-1 ring-[var(--line)] hover:-translate-y-0.5 hover:bg-[#fffdf8] hover:shadow-sm hover:ring-pine/30 active:cursor-grabbing"
                  }`}
                >
                  <GripVertical className={`h-3.5 w-3.5 shrink-0 ${isPicked ? "text-gold" : "text-muted/70"}`} />
                  <Avatar name={p.name} avatar={p.avatar} size={20} />
                  <span>{p.name}</span>
                </div>
              );
            })}
          </div>

          {pickedId ? (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gold/25 px-3 py-1.5 text-[12.5px] font-semibold text-pine ring-1 ring-gold/60">
              <span>
                Picked up <strong>{nameOf(pickedId)}</strong> — tap any person&apos;s card below so they can&apos;t draw each other.
              </span>
              <button
                type="button"
                onClick={() => setPickedId(null)}
                className="rounded-md px-2 py-0.5 text-[11.5px] font-bold text-pine underline hover:bg-white/40"
              >
                Cancel
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Board Filter Bar (handy for 10-25+ person groups) */}
      {(sortedPeople.length >= 10 || restrictedPeopleCount > 0) ? (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          {sortedPeople.length >= 10 ? (
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                className="input py-1.5 pl-8 text-[13px]"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Filter ${sortedPeople.length} people...`}
              />
            </div>
          ) : (
            <div className="text-[12px] font-bold uppercase tracking-wider text-muted">
              Everyone in the draw ({sortedPeople.length})
            </div>
          )}
          <div className="inline-flex rounded-lg bg-paper p-0.5 text-[11.5px] font-semibold ring-1 ring-[var(--line)]">
            <button
              type="button"
              onClick={() => setOnlyRestricted(false)}
              className={`rounded-md px-2.5 py-1 transition ${!onlyRestricted ? "bg-pine text-cream" : "text-muted hover:text-pine"}`}
            >
              All ({sortedPeople.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyRestricted(true)}
              className={`rounded-md px-2.5 py-1 transition ${onlyRestricted ? "bg-pine text-cream" : "text-muted hover:text-pine"}`}
            >
              Restricted ({restrictedPeopleCount})
            </button>
          </div>
        </div>
      ) : null}

      {/* Kanban Board Columns — 1 column card per person */}
      <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleColumns.map((person) => {
          const items = byPerson.get(person.id) ?? [];
          const canAccept =
            !locked &&
            !!activeSourceId &&
            activeSourceId !== person.id &&
            !isAlreadyBlocked(person.id, activeSourceId);
          const isDropTarget = overTargetId === person.id && canAccept;
          const isTapReady = !draggingId && !!pickedId && canAccept;

          return (
            <div
              key={person.id}
              onDragOver={(e) => {
                if (locked) return;
                const src = draggingId;
                if (src && src !== person.id && !isAlreadyBlocked(person.id, src)) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                  if (overTargetId !== person.id) setOverTargetId(person.id);
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  if (overTargetId === person.id) setOverTargetId(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const src = e.dataTransfer.getData("text/plain") || draggingId;
                setOverTargetId(null);
                if (src) void dropOntoPerson(src, person.id);
              }}
              onClick={() => {
                if (isTapReady && pickedId) {
                  void dropOntoPerson(pickedId, person.id);
                }
              }}
              className={`flex flex-col rounded-2xl border p-3 transition-all ${
                isDropTarget
                  ? "scale-[1.01] border-pine bg-teal/25 shadow-md ring-2 ring-gold"
                  : isTapReady
                    ? "cursor-pointer border-gold/80 bg-[#fffdf5] ring-1 ring-gold/60 hover:bg-teal/15"
                    : items.length > 0
                      ? "border-pine/20 bg-paper/90"
                      : "border-[var(--line)] bg-paper/55"
              }`}
            >
              {/* Column Header (also draggable onto other columns!) */}
              <div
                draggable={!locked}
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", person.id);
                  e.dataTransfer.effectAllowed = "copy";
                  setDraggingId(person.id);
                  setPickedId(null);
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setOverTargetId(null);
                }}
                className={`flex items-center gap-2 border-b border-[var(--line)] pb-2 ${!locked ? "cursor-grab active:cursor-grabbing" : ""}`}
              >
                <Avatar name={person.name} avatar={person.avatar} size={28} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-bold text-pine">{person.name}</div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Can&apos;t draw</div>
                </div>
                {items.length > 0 ? (
                  <span className="rounded-full bg-gold/30 px-2 py-0.5 text-[11px] font-bold text-pine">
                    {items.length}
                  </span>
                ) : (
                  <span className="rounded-full bg-pine/[0.06] px-2 py-0.5 text-[10.5px] font-semibold text-muted">
                    Open
                  </span>
                )}
              </div>

              {/* Stacked Kanban Cards inside this person's column */}
              <div className="mt-2.5 flex flex-1 flex-col gap-1.5">
                <AnimatePresence initial={false}>
                  {items.map(({ otherId, otherName, otherAvatar, rule }) => (
                    <motion.div
                      key={otherId}
                      layout
                      initial={{ opacity: 0, y: -6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.16 }}
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-2 shadow-xs ring-1 ring-[var(--line)]"
                    >
                      <Avatar name={otherName} avatar={otherAvatar} size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold text-ink">{otherName}</div>
                        {rule.reason ? (
                          <div className="truncate text-[10.5px] font-medium text-muted">{rule.reason}</div>
                        ) : null}
                      </div>
                      {!locked ? (
                        <button
                          type="button"
                          disabled={!!busyKey}
                          onClick={() => removeRule(rule)}
                          className="rounded-lg p-1 text-muted hover:bg-coral/15 hover:text-coral-2"
                          aria-label={`Remove restriction between ${person.name} and ${otherName}`}
                          title="Remove restriction (removes for both)"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </motion.div>
                  ))}
                </AnimatePresence>

                {/* Drop target placeholder slot */}
                {!locked ? (
                  <div
                    className={`mt-auto flex min-h-[38px] items-center justify-center rounded-xl border border-dashed px-2 py-1.5 text-center text-[11.5px] font-semibold transition ${
                      isDropTarget
                        ? "border-pine bg-white/80 text-pine"
                        : isTapReady && pickedId
                          ? "border-gold-2 bg-gold/15 text-pine"
                          : "border-[var(--line-2)] text-muted/80"
                    }`}
                  >
                    {isDropTarget && activeSourceId
                      ? `Drop ${nameOf(activeSourceId)} here`
                      : isTapReady && pickedId
                        ? `Tap to add ${nameOf(pickedId)}`
                        : items.length > 0
                          ? "+ Drop another name"
                          : "Drop a name here"}
                  </div>
                ) : items.length === 0 ? (
                  <div className="py-2 text-center text-[12px] italic text-muted">Can draw anyone</div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {!visibleColumns.length ? (
        <p className="mt-3 rounded-xl bg-paper px-3 py-3 text-center text-[13px] text-muted ring-1 ring-[var(--line)]">
          No matching people.
        </p>
      ) : null}

      {fairness.ok && sortedPeople.length >= 3 ? (
        <p className="mt-3.5 text-[12px] font-medium text-pine-2">
          Fairness check passed: every player has at least {fairness.minOptions} possible{" "}
          {fairness.minOptions === 1 ? "match" : "matches"}.
        </p>
      ) : null}

      {footer ? <div className="mt-3.5 border-t border-[var(--line)] pt-3">{footer}</div> : null}
    </div>
  );
}

/** Public transparency card displayed to EVERY member on their My Match tab. */
export function PublicRulesCard({
  people,
  edges,
  drawn,
  sealOpen,
  noSwapPairs,
  avoidLastYear,
}: {
  people: RestrictionPerson[];
  edges: RestrictionEdge[];
  drawn: boolean;
  sealOpen?: boolean;
  noSwapPairs: boolean;
  avoidLastYear?: boolean;
}) {
  const sortedPeople = useMemo(() => people.slice().sort((a, b) => a.name.localeCompare(b.name)), [people]);
  const [view, setView] = useState<"board" | "pairs">("board");
  const activeIds = useMemo(() => new Set(sortedPeople.map((p) => p.id)), [sortedPeople]);
  const validEdges = useMemo(
    () => edges.filter((e) => activeIds.has(e.fromId) && activeIds.has(e.toId)),
    [edges, activeIds],
  );
  const grouped = useMemo(() => groupExclusionRules(validEdges), [validEdges]);
  const byPerson = useMemo(() => buildRestrictionsLookup(sortedPeople, grouped), [sortedPeople, grouped]);
  const restrictedPeople = useMemo(
    () => sortedPeople.filter((p) => (byPerson.get(p.id)?.length ?? 0) > 0),
    [sortedPeople, byPerson],
  );
  const nameOf = (id: string) => sortedPeople.find((p) => p.id === id)?.name ?? "Someone";

  const fairness = useMemo(
    () =>
      checkRuleFairness(
        sortedPeople.map((p) => p.id),
        validEdges.map((e): Rule => ({ from: e.fromId, to: e.toId })),
        noSwapPairs,
        (id) => sortedPeople.find((p) => p.id === id)?.name ?? "Someone",
      ),
    [sortedPeople, validEdges, noSwapPairs],
  );

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-pine" />
        <h3 className="font-display text-[20px] font-bold text-pine">Draw rules &amp; fairness</h3>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Pill tone="teal">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" /> Visible to everyone
            </span>
          </Pill>
          {drawn ? (
            <Pill>
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" /> Locked
              </span>
            </Pill>
          ) : null}
        </div>
      </div>

      <p className="mt-1 text-[13px] text-muted">
        Every restriction is public so nobody can rig the draw or secretly block a specific person.
        {drawn && !sealOpen ? " The match list is sealed — not even the organizer can peek." : ""}
      </p>

      {grouped.length >= 2 ? (
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-muted">
            {grouped.length} restricted pairs · {restrictedPeople.length} people
          </span>
          <div className="inline-flex rounded-lg bg-paper p-0.5 text-[11.5px] font-semibold ring-1 ring-[var(--line)]">
            <button
              type="button"
              onClick={() => setView("board")}
              className={`rounded-md px-2 py-0.5 transition ${view === "board" ? "bg-pine text-cream" : "text-muted hover:text-pine"}`}
            >
              By person
            </button>
            <button
              type="button"
              onClick={() => setView("pairs")}
              className={`rounded-md px-2 py-0.5 transition ${view === "pairs" ? "bg-pine text-cream" : "text-muted hover:text-pine"}`}
            >
              Pairs
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-2.5">
        {grouped.length ? (
          view === "board" ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {restrictedPeople.map((person) => {
                const items = byPerson.get(person.id) ?? [];
                return (
                  <div
                    key={person.id}
                    className="rounded-xl bg-paper p-2.5 ring-1 ring-[var(--line)]"
                  >
                    <div className="flex items-center gap-2 border-b border-[var(--line)] pb-1.5">
                      <Avatar name={person.name} avatar={person.avatar} size={22} />
                      <span className="text-[13px] font-bold text-pine">{person.name}</span>
                      <span className="ml-auto text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                        Can&apos;t draw
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {items.map(({ otherId, otherName, rule }) => (
                        <span
                          key={otherId}
                          className="rounded-lg bg-white px-2 py-1 text-[12px] font-semibold text-ink ring-1 ring-[var(--line)]"
                        >
                          {otherName}
                          {rule.reason ? <span className="font-normal text-muted"> · {rule.reason}</span> : null}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {grouped.map((r) => (
                <span
                  key={r.key}
                  className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-[12.5px] ring-1 ring-[var(--line)]"
                >
                  <span className="font-semibold text-pine">{nameOf(r.a)}</span>
                  <span className="text-muted">{r.mutual ? "↔" : "can't draw"}</span>
                  <span className="font-semibold text-pine">{nameOf(r.b)}</span>
                  {r.reason ? (
                    <span className="rounded-full bg-gold/25 px-1.5 py-0.5 text-[10.5px] font-semibold text-pine">
                      {r.reason}
                    </span>
                  ) : null}
                </span>
              ))}
            </div>
          )
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-[12.5px] text-muted ring-1 ring-[var(--line)]">
            No person-to-person restrictions set — anyone can draw anyone.
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {noSwapPairs ? <Pill tone="teal">No swapping pairs</Pill> : null}
        {avoidLastYear ? <Pill tone="teal">Avoid last year&apos;s matches</Pill> : null}
        {fairness.ok && sortedPeople.length >= 3 ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal/20 px-2.5 py-1 text-[12px] font-semibold text-pine">
            <ShieldCheck className="h-3.5 w-3.5 text-pine" />
            Fairness verified · Every player has at least {fairness.minOptions} possible{" "}
            {fairness.minOptions === 1 ? "match" : "matches"}
          </span>
        ) : null}
      </div>
    </div>
  );
}
