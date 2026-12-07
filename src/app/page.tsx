"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowRight, Check, Gift, Lock, MessageCircle, Plus, ShoppingBag, Sparkles, Users } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { db } from "@/lib/db";
import { Logo, Snow, Starburst, StepMotionGraphic } from "@/components/art";
import { EnvelopeReveal } from "@/components/Envelope";
import { CameraStage, DepthLayer, ScrollCameraBand, ScrollProgressRibbon } from "@/components/motion/CameraRig";
import { GoldenExpressTicket, GoldenTicketPill, PolarAuroraSky } from "@/components/motion/NorthPoleScenes";
import { PolarExpressCanvas } from "@/components/motion/PolarExpressCanvas";
import { Splash } from "@/components/Shells";
import { Avatar, Button, CandyBar } from "@/components/ui";

export default function Home() {
  const { isLoading, user } = db.useAuth();
  if (isLoading) return <Splash />;
  return user ? (
    <Suspense fallback={<Splash label="Opening your swaps" />}>
      <MyGroups userId={user.id} />
    </Suspense>
  ) : (
    <Landing />
  );
}

function MyGroups({ userId }: { userId: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const stayOnHub = search.get("all") === "1";
  const { isLoading, data, error } = db.useQuery({
    members: { $: { where: { "user.id": userId } }, group: { exchanges: {} }, exchanges: {} },
  });
  const members = data?.members ?? [];
  const groups = members
    .filter((m) => m.group)
    .map((m) => {
      const mine = (m.exchanges ?? []).slice().sort((a, b) => b.year - a.year || b.createdAt - a.createdAt);
      const latest = mine[0] ?? (m.group!.exchanges ?? []).slice().sort((a, b) => b.year - a.year || b.createdAt - a.createdAt)[0];
      return { id: m.group!.id, name: m.group!.name, latest, me: m, totalExchanges: mine.length || (m.group!.exchanges ?? []).length };
    });

  useEffect(() => {
    if (!stayOnHub && !isLoading && groups.length === 1 && groups[0].latest) router.replace(`/x/${groups[0].latest.id}`);
  }, [stayOnHub, isLoading, groups, router]);

  if (isLoading || (!stayOnHub && groups.length === 1 && groups[0].latest)) return <Splash label="Opening your swap" />;

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-6">
      <header className="flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2">
          <Link href="/new">
            <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />}>
              New swap
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={() => db.auth.signOut()}>
            Sign out
          </Button>
        </div>
      </header>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-10">
        <h1 className="font-display text-[40px] font-semibold leading-tight text-pine">Your swaps &amp; gift lists</h1>
        <p className="mt-1.5 text-[14px] text-muted">
          Join or host as many separate swaps as you want (like a Family Swap, Adults-Only Swap, or Kids Gift Lists) — all under one sign-in.
        </p>
      </motion.div>
      {error ? <p className="mt-2 text-coral-2">We couldn&apos;t load your swaps. Refresh to try again.</p> : null}
      <div className="mt-5 grid gap-3">
        {groups.map((g, i) => {
          const isListOnly = g.latest?.mode === "wishlist-only";
          const isDrawn = g.latest?.status === "drawn";
          return (
            <motion.div
              key={g.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <Link
                href={g.latest ? `/x/${g.latest.id}` : "/"}
                className="card group flex items-center justify-between gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lg)]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[21px] font-semibold text-pine">{g.name}</span>
                    {g.me.role === "organizer" ? (
                      <span className="rounded-full bg-gold/25 px-2 py-0.5 text-[11px] font-bold text-pine">Organizer</span>
                    ) : null}
                    <span className="rounded-full bg-teal/30 px-2 py-0.5 text-[11px] font-semibold text-pine">
                      {isListOnly ? "Gift Lists Only" : isDrawn ? "Names Drawn" : "Secret Santa"}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[13px] text-muted">
                    {g.latest ? `Christmas ${g.latest.year}` : "No swap yet"} · Signed in as {g.me.name}
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-pine transition-transform group-hover:translate-x-1" />
              </Link>
            </motion.div>
          );
        })}
        {!groups.length ? (
          <div className="card p-6 text-[14px] text-muted">
            You&apos;re signed in, but not in a swap yet. Open the invite link someone sent you, or start a new swap below.
          </div>
        ) : null}
      </div>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <Link href="/new?mode=secret-santa">
          <Button variant="primary" icon={<Sparkles className="h-4 w-4 text-gold" />}>
            Start a new Secret Santa swap
          </Button>
        </Link>
        <Link href="/new?mode=wishlist-only">
          <Button variant="secondary" icon={<Gift className="h-4 w-4" />}>
            Start Gift Lists Only
          </Button>
        </Link>
      </div>
    </div>
  );
}

const POINTS = [
  {
    icon: Lock,
    title: "Surprises stay secret",
    body: "List owners never see what's been bought or read their gift chat — and Secret Santa matches stay sealed from everyone, even the organizer.",
  },
  {
    icon: ShoppingBag,
    title: "Zero duplicate gifts",
    body: "Mark an item as bought or reserved and the rest of the family sees it right away, so nobody buys the same gift twice.",
  },
  {
    icon: Users,
    title: "Built for real families",
    body: "Add parent-managed kids' lists, set spouse or no-repeat rules, and let anyone join just for wishlists without entering the draw.",
  },
];

const PEEK_ROWS: [string, string, string, string, string][] = [
  ["Stanley Quencher 40 oz", "Target", "$45", "#214337", "Deal: $33"],
  ["Lululemon belt bag", "lululemon", "$38", "#edbd62", ""],
  ["Mulberry silk pillowcase", "Amazon", "$29", "#96bdb0", "Save $8"],
];

/** Live cycling wishlist card demo — spacious and zero clipping at any pane width. */
function ListPeek() {
  const reduce = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setActiveIdx((i) => (i + 1) % PEEK_ROWS.length), 2900);
    return () => clearInterval(id);
  }, [reduce]);

  return (
    <CameraStage className="w-full" perspective={900} drift={0.5} pointer={0.6}>
      <div className="grid gap-2.5" style={{ transformStyle: "preserve-3d" }}>
        <DepthLayer z={8} className="mb-1 flex items-center gap-2">
          <Avatar name="Amy" avatar="reindeer" size={28} />
          <span className="text-[13.5px] font-semibold text-pine">Amy&apos;s wishlist</span>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-teal/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-pine">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pine" /> Live sync
          </span>
        </DepthLayer>
        {PEEK_ROWS.map(([t, store, price, color, deal], idx) => {
          const reserved = idx === activeIdx;
          return (
            <motion.div
              key={t}
              animate={reserved ? { y: -1 } : { y: 0 }}
              transition={{ type: "spring", stiffness: 280, damping: 24 }}
              className={`flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${
                reserved ? "border-pine/25 bg-white shadow-sm" : "border-[var(--line)] bg-white/80"
              }`}
            >
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg" style={{ background: color }}>
                <span className="absolute inset-y-0 left-1/2 w-[14%] -translate-x-1/2 bg-white/40" />
                <span className="absolute inset-x-0 top-1/2 h-[14%] -translate-y-1/2 bg-white/40" />
                <Gift className="relative h-4.5 w-4.5 text-white drop-shadow-xs" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[13px] font-semibold text-ink">{t}</span>
                  {deal ? (
                    <span className="hidden shrink-0 rounded-full bg-emerald-100 px-1.5 py-[1px] text-[10px] font-bold text-emerald-800 sm:inline-block">
                      {deal}
                    </span>
                  ) : null}
                </span>
                <AnimatePresence mode="wait">
                  {reserved ? (
                    <motion.span
                      key="res"
                      initial={{ opacity: 0, y: 4, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.22 }}
                      className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-pine px-2 py-[1px] text-[10px] font-semibold text-cream"
                    >
                      <Check className="h-2.5 w-2.5 text-gold" /> Someone reserved this
                    </motion.span>
                  ) : (
                    <motion.span
                      key="store"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="block text-[11px] text-muted"
                    >
                      {store}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              <span className="shrink-0 font-display text-[14px] font-semibold text-pine">{price}</span>
            </motion.div>
          );
        })}
      </div>
    </CameraStage>
  );
}

const PEEK_FACES = ["snowman", "gingerbread", "penguin", "elf", "santa", "star"];
const PEEK_RULES = ["Mike can't draw Lisa", "No swapping pairs", "Avoid last year's matches"];
const BUDGET_STEPS = [
  { spent: 18, pct: 36, note: "$32 left for Amy." },
  { spent: 38, pct: 76, note: "$12 left for Amy." },
  { spent: 48, pct: 96, note: "$2 left — right on budget!" },
];

/** Live animated budget gauge + bobbing family avatar parade — zero text clipping. */
function BudgetPeek() {
  const reduce = useReducedMotion();
  const [stepIdx, setStepIdx] = useState(1);
  const [spotIdx, setSpotIdx] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const t1 = window.setInterval(() => setStepIdx((i) => (i + 1) % BUDGET_STEPS.length), 3200);
    const t2 = window.setInterval(() => setSpotIdx((i) => (i + 1) % PEEK_FACES.length), 1400);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, [reduce]);

  const cur = BUDGET_STEPS[stepIdx];

  return (
    <CameraStage className="w-full" perspective={900} drift={0.5} pointer={0.6}>
      <div style={{ transformStyle: "preserve-3d" }}>
        <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">Your budget</div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <AnimatePresence mode="wait">
            <motion.span
              key={cur.spent}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="font-display text-[32px] font-semibold leading-none text-pine"
            >
              ${cur.spent}
            </motion.span>
          </AnimatePresence>
          <span className="text-[13.5px] text-muted">of $50</span>
        </div>
        <div className="mt-3">
          <CandyBar pct={cur.pct} />
        </div>
        <div className="mt-2 text-[12.5px] text-muted">{cur.note}</div>
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {PEEK_RULES.map((r) => (
            <span key={r} className="rounded-full bg-teal/35 px-2.5 py-1 text-[11.5px] font-semibold text-pine">
              {r}
            </span>
          ))}
        </div>
        <DepthLayer z={14} className="mt-4 flex flex-wrap -space-x-2">
          {PEEK_FACES.map((a, idx) => {
            const active = !reduce && idx === spotIdx;
            return (
              <motion.span
                key={a}
                animate={{ y: active ? -5 : 0, scale: active ? 1.12 : 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 18 }}
                className={`relative rounded-full ring-2 ${active ? "z-10 ring-gold" : "ring-card"}`}
              >
                <Avatar name={a} avatar={a} size={32} />
              </motion.span>
            );
          })}
        </DepthLayer>
      </div>
    </CameraStage>
  );
}

const JOURNEY_STOPS = [
  {
    n: 1 as const,
    stop: "Step 01",
    title: "Invite the family",
    body: "Add family members and kids, then share each person's personal invite link — no passwords or app downloads.",
  },
  {
    n: 2 as const,
    stop: "Step 02",
    title: "Build your wishlists",
    body: "Paste from Apple Notes or Samsung Notes, drop in links, or upload a screenshot. Product photos, prices, and notes pull in automatically.",
  },
  {
    n: 3 as const,
    stop: "Step 03",
    title: "Draw names — or shop",
    body: "Run a fair Secret Santa draw with private match envelopes, or jump straight into family wishlists to claim gifts and coordinate secretly.",
  },
];

function Landing() {
  const reduce = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const copyY = useTransform(heroScroll, [0, 1], reduce ? [0, 0] : [0, -34]);

  return (
    <div className="relative flex-1 overflow-x-clip">
      <ScrollProgressRibbon />

      {/* ===================================================================== */}
      {/* FULL-BLEED CINEMATIC POLAR EXPRESS HERO THEATER                       */}
      {/* ===================================================================== */}
      <section ref={heroRef} className="relative overflow-hidden bg-[#071419] text-cream">
        {/* Live 60fps Moving-Camera Polar Express Canvas (Aurora, Steam Locomotive, Frozen Lake Viaduct, 3D Snowstorm) */}
        <div className="absolute inset-0">
          <PolarExpressCanvas mode="express" />
        </div>

        {/* Soft atmospheric readability gradient (keeps the glowing train & headlight vivid below!) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(105deg, rgba(6,18,22,0.82) 0%, rgba(6,18,22,0.52) 48%, rgba(6,18,22,0.16) 100%), linear-gradient(180deg, rgba(6,18,22,0.45) 0%, transparent 28%, transparent 72%, rgba(6,18,22,0.35) 100%)",
          }}
          aria-hidden
        />

        {/* Top navigation over midnight sky */}
        <header className="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-5">
          <Logo light />
          <div className="flex items-center gap-2">
            <Link href="/demo">
              <Button variant="ghostLight" size="sm">
                Live demo
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="ghostLight" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/new" className="hidden sm:block">
              <Button variant="gold" size="sm">
                Get started
              </Button>
            </Link>
          </div>
        </header>

        {/* Hero foreground content — positioned cleanly in the upper starry sky ABOVE the moving Polar Express */}
        <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-44 pt-6 sm:pb-52 sm:pt-10 lg:grid-cols-[1.15fr_0.85fr] lg:pb-60 lg:pt-12">
          <motion.div
            style={{ y: copyY }}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0"
          >
            <GoldenTicketPill dark label="Secret Santa & Family Wishlists" />
            <h1 className="mt-4 font-display text-[clamp(46px,7vw,76px)] font-semibold leading-[1.02] tracking-[-0.02em] text-cream drop-shadow-[0_6px_26px_rgba(0,0,0,0.65)]">
              Secret Santa &amp; family wishlists, made{" "}
              <span className="relative inline-block whitespace-nowrap">
                <em className="italic font-medium text-gold">simple</em>
                <svg viewBox="0 0 180 18" className="pointer-events-none absolute -bottom-1.5 left-0 w-full overflow-visible" aria-hidden>
                  <motion.path
                    d="M4 12 Q90 2 176 11"
                    fill="none"
                    stroke="#ce7e69"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.9, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  />
                </svg>
              </span>
            </h1>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.16 }}
              className="mt-5 max-w-xl text-[16px] leading-relaxed text-cream/85 drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]"
            >
              Draw Secret Santa names with sealed envelopes, or simply organize Christmas wishlists for adults and kids. Share gift ideas,
              avoid duplicate gifts, and coordinate privately behind the scenes.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.26 }}
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              <Link href="/new">
                <Button variant="gold" size="lg" icon={<Sparkles className="h-4 w-4" />}>
                  Create your group
                </Button>
              </Link>
              <Link href="/demo">
                <Button size="lg" variant="glass">
                  Try live demo
                </Button>
              </Link>
            </motion.div>
            <p className="mt-4 text-[12.5px] text-cream/70">
              Free for families · No app download needed ·{" "}
              <Link href="/login" className="font-semibold text-gold underline decoration-gold/40 underline-offset-4 hover:decoration-gold">
                Invited to a swap? Sign in
              </Link>
            </p>
          </motion.div>

          {/* Interactive 3D Metallic Golden Ticket floating beside the Polar Express sky (visible on lg+) */}
          <div className="hidden justify-self-end lg:block">
            <GoldenExpressTicket />
          </div>
        </div>

        {/* Smooth snowy ridge transition into the warm parchment page below */}
        <svg
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -bottom-px inset-x-0 z-20 h-10 w-full sm:h-14"
          aria-hidden
        >
          <path d="M0 44 Q360 4 720 34 T1440 24 L1440 72 L0 72 Z" fill="#fdf6ea" />
        </svg>
      </section>

      {/* ===================================================================== */}
      {/* TWO WAYS TO USE SEALED SANTA — SECRET SANTA OR GIFT LISTS ONLY       */}
      {/* ===================================================================== */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-6 pt-10 sm:pt-14">
        <div className="mb-6 text-center">
          <div className="eyebrow text-coral-2">Two ways to celebrate</div>
          <h2 className="mt-1.5 font-display text-[clamp(34px,5vw,50px)] font-semibold leading-[1.06] text-pine">
            Secret Santa <em className="italic font-medium text-coral-2">or</em> family gift lists
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-[14.5px] text-muted">
            Run a classic Secret Santa draw, keep it strictly to shared family wishlists, or mix both — anyone can share their list
            without entering the draw.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="card flex flex-col justify-between p-6 ring-1 ring-pine/10 transition hover:shadow-[var(--shadow-lg)]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-gold/25 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-pine">
                <Sparkles className="h-3.5 w-3.5 text-gold-2" /> Option 1 · Full Exchange
              </div>
              <h3 className="mt-3 font-display text-[28px] font-bold leading-tight text-pine">Secret Santa + Family Lists</h3>
              <p className="mt-1.5 text-[14px] text-muted">
                Draw names fairly with spouse and no-repeat rules, reveal each match in a private envelope, and still browse
                everyone&apos;s adult &amp; kid wishlists.
              </p>
              <ul className="mt-4 space-y-2 text-[13.5px] text-ink/85">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                  <span>Private match reveal envelopes &amp; Pass-the-Phone Party Mode for kids</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                  <span>Anonymous Q&amp;A Postbox + optional &ldquo;Lists only&rdquo; family members</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                  <span>Spending limits, live deal finder &amp; printable gift tags</span>
                </li>
              </ul>
            </div>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link href="/new?mode=secret-santa">
                <Button variant="primary" icon={<Sparkles className="h-4 w-4 text-gold" />}>
                  Start Secret Santa
                </Button>
              </Link>
            </div>
          </div>

          <div className="card flex flex-col justify-between border-gold/40 bg-[#fffbf2] p-6 ring-1 ring-gold/40 transition hover:shadow-[var(--shadow-lg)]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-teal/35 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-pine">
                <Gift className="h-3.5 w-3.5 text-pine" /> Option 2 · No Draw Needed
              </div>
              <h3 className="mt-3 font-display text-[28px] font-bold leading-tight text-pine">Family Gift Idea Exchange</h3>
              <p className="mt-1.5 text-[14px] text-muted">
                Use just <strong>My List</strong> and <strong>Family Lists</strong> for adults &amp; kids — no Secret Santa needed. Share
                ideas, mark gifts as bought, and coordinate behind the scenes.
              </p>
              <ul className="mt-4 space-y-2 text-[13.5px] text-ink/85">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                  <span>Import from Apple Notes, Samsung Notes, or product links</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                  <span>
                    List creators <strong>never</strong> see what&apos;s bought or who bought it
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral-2" />
                  <span>Secret Family Chat per person — completely hidden from the recipient</span>
                </li>
              </ul>
            </div>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link href="/new?mode=wishlist-only">
                <Button variant="gold" icon={<Gift className="h-4 w-4" />}>
                  Start Gift Lists Only
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* INTERACTIVE LIVE ENVELOPE REVEAL DEMO — TRY IT RIGHT ON THE HOMEPAGE  */}
      {/* ===================================================================== */}
      <section className="mx-auto w-full max-w-5xl px-5 pb-16 pt-10 sm:pt-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
          className="mb-6 text-center"
        >
          <div className="eyebrow text-coral-2">Interactive preview</div>
          <h2 className="mt-1.5 font-display text-[clamp(34px,5vw,52px)] font-semibold leading-[1.06] text-pine">
            See how the Secret Santa <em className="italic font-medium text-coral-2">reveal</em> works
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-[14.5px] text-muted">
            Tap the envelope below to preview what each family member sees when names are drawn.
          </p>
        </motion.div>
        <EnvelopeReveal forName="Sarah" name="Amy" subtitle="Spending limit $50">
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/demo">
              <Button variant="gold" size="lg" icon={<Sparkles className="h-4 w-4" />}>
                Explore full interactive demo
              </Button>
            </Link>
            <Link href="/new">
              <Button variant="glass" size="lg">
                Create your own group
              </Button>
            </Link>
          </div>
        </EnvelopeReveal>
      </section>

      {/* ===================================================================== */}
      {/* THREE STOPS TO CHRISTMAS MORNING — ZERO-CUTOFF RESPONSIVE GRID        */}
      {/* ===================================================================== */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-16">
        <ScrollCameraBand>
          <div className="relative overflow-hidden rounded-[32px] bg-[#0f241d] px-5 py-10 text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/20 sm:px-10 sm:py-12">
            <PolarAuroraSky intensity={0.9} />
            <Snow count={28} />
            <Starburst size={22} className="right-[6%] top-[8%] hidden sm:block" />
            <div className="relative">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5 }}
              >
                <div className="eyebrow text-gold">How it works</div>
                <h2 className="mt-2 font-display text-[clamp(34px,5vw,50px)] font-semibold leading-[1.08]">
                  Ready in three <em className="italic font-medium text-gold">easy</em> steps
                </h2>
              </motion.div>

              {/* lg:grid-cols-3 ensures split-screen & tablet panes never crush or cut off text! */}
              <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
                {JOURNEY_STOPS.map((item, i) => (
                  <motion.div
                    key={item.n}
                    initial={{ opacity: 0, y: 22 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.18 }}
                    whileHover={reduce ? undefined : { y: -4 }}
                    transition={{ duration: 0.55, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                    className="min-w-0 rounded-2xl bg-white/[0.06] p-5 ring-1 ring-white/10 backdrop-blur-[2px] transition-colors hover:bg-white/[0.09] hover:ring-gold/35"
                  >
                    <StepMotionGraphic step={item.n} />
                    <div className="font-engraved text-[10px] font-bold uppercase text-gold/90">{item.stop}</div>
                    <div className="mt-1.5 flex items-center gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold font-display text-[16px] font-bold text-pine-3">
                        {item.n}
                      </div>
                      <div className="font-display text-[23px] font-semibold leading-snug">{item.title}</div>
                    </div>
                    <div className="mt-2 text-[14px] leading-relaxed text-cream/80">{item.body}</div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </ScrollCameraBand>
      </section>

      {/* ===================================================================== */}
      {/* EVERYTHING IN ONE COZY PLACE — SPACIOUS 2-UP LIVE SHOWCASE CARDS      */}
      {/* ===================================================================== */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
        >
          <div className="eyebrow text-coral-2">Built for Christmas</div>
          <h2 className="mt-1.5 font-display text-[clamp(34px,5vw,50px)] font-semibold leading-[1.08] text-pine">
            Everything in one <em className="italic font-medium text-coral-2">cozy</em> place
          </h2>
        </motion.div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.55 }}
            className="flex min-w-0 flex-col"
          >
            <div className="card relative flex min-h-[268px] flex-col justify-center p-5 transition-shadow duration-300 hover:shadow-[var(--shadow-lg)]">
              <ListPeek />
            </div>
            <div className="mt-3.5 px-1">
              <div className="font-display text-[23px] font-bold text-pine">Smart wishlists with live deal alerts</div>
              <div className="mt-1 text-[14px] text-muted">
                Import straight from Apple Notes, Samsung Notes, or screenshots. Sort by price, hunt live deals across stores, and never spoil the surprise.
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="flex min-w-0 flex-col"
          >
            <div className="card relative flex min-h-[268px] flex-col justify-center p-5 transition-shadow duration-300 hover:shadow-[var(--shadow-lg)]">
              <BudgetPeek />
            </div>
            <div className="mt-3.5 px-1">
              <div className="font-display text-[23px] font-bold text-pine">Stay on budget with zero guesswork</div>
              <div className="mt-1 text-[14px] text-muted">
                Set a spending limit with automatic over-budget alerts, live running totals, and clear draw rules everyone in the family can see.
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Trust pillars */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-16">
        <div className="grid grid-cols-1 gap-6 border-t border-[var(--line)] pt-10 sm:grid-cols-3">
          {POINTS.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="group flex min-w-0 gap-3.5"
            >
              <motion.div
                whileHover={reduce ? undefined : { rotate: -6, scale: 1.08 }}
                transition={{ type: "spring", stiffness: 320, damping: 16 }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal/35 text-pine shadow-sm"
              >
                <f.icon className="h-5 w-5" />
              </motion.div>
              <div className="min-w-0">
                <div className="font-display text-[21px] font-bold text-pine">{f.title}</div>
                <div className="mt-0.5 text-[13.5px] text-muted">{f.body}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CLOSING NORTH POLE SQUARE — LIVE 60FPS VILLAGE CANVAS THEATER         */}
      {/* ===================================================================== */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-20">
        <ScrollCameraBand>
          <div className="relative overflow-hidden rounded-[32px] bg-[#071419] px-6 pb-40 pt-12 text-center text-cream shadow-[var(--shadow-lg)] ring-1 ring-gold/25 sm:px-12 sm:pb-48 sm:pt-14">
            <div className="absolute inset-0">
              <PolarExpressCanvas mode="village" />
            </div>
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(6,18,22,0.72) 0%, rgba(6,18,22,0.42) 55%, rgba(6,18,22,0.12) 100%)",
              }}
              aria-hidden
            />
            <div className="relative z-10 mx-auto max-w-xl">
              <div className="eyebrow text-gold">Free for families</div>
              <h2 className="mt-2 font-display text-[clamp(34px,5vw,52px)] font-semibold leading-[1.06] drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
                One cozy home for every <em className="italic font-medium text-gold">Christmas</em> wish
              </h2>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/new">
                  <Button variant="gold" size="lg" icon={<Sparkles className="h-4 w-4" />}>
                    Create your group
                  </Button>
                </Link>
                <Link href="/demo">
                  <Button variant="glass" size="lg">
                    Try interactive demo
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </ScrollCameraBand>
      </section>

      <footer className="border-t border-[var(--line)] px-5 py-8 text-center text-[12.5px] text-muted">
        <Logo className="mb-2 scale-90" />
        <div>Made for families — Secret Santa, kids&apos; lists, and joyful Christmas shopping.</div>
      </footer>
    </div>
  );
}
