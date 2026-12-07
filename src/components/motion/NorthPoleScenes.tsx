"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";
import { CameraStage, DepthLayer } from "./CameraRig";

/**
 * Undulating Northern Lights (Aurora Borealis) + twinkling polar starfield
 * for dark midnight-pine scenes. Pure GPU-composited gradients + crisp SVG stars.
 */
export function PolarAuroraSky({
  className = "",
  intensity = 1,
  shootingStar = false,
}: {
  className?: string;
  intensity?: number;
  shootingStar?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      {/* Aurora curtain #1 (luminous Polar emerald-teal ribbon) */}
      <div
        className={reduce ? "absolute -inset-x-20 -top-12 h-[74%] blur-2xl" : "aurora-wave absolute -inset-x-20 -top-12 h-[74%] blur-2xl"}
        style={{
          opacity: 0.62 * intensity,
          background:
            "radial-gradient(ellipse 68% 48% at 32% 32%, rgba(76, 224, 179, 0.62), transparent 70%), radial-gradient(ellipse 56% 46% at 74% 26%, rgba(126, 206, 188, 0.54), transparent 68%)",
        }}
      />
      {/* Aurora curtain #2 (warm North Star gold + polar teal-indigo wave) */}
      <div
        className={reduce ? "absolute -inset-x-16 -top-8 h-[64%] blur-2xl" : "aurora-wave absolute -inset-x-16 -top-8 h-[64%] blur-2xl"}
        style={{
          opacity: 0.48 * intensity,
          animationDelay: "-4.5s",
          animationDuration: "14s",
          background:
            "radial-gradient(ellipse 52% 45% at 62% 24%, rgba(237, 189, 98, 0.55), transparent 68%), radial-gradient(ellipse 46% 42% at 20% 48%, rgba(92, 186, 214, 0.45), transparent 68%)",
        }}
      />

      {/* Twinkling starfield dots */}
      {[
        [10, 16, 2.2, 0],
        [21, 9, 1.8, 0.6],
        [35, 22, 2.4, 1.3],
        [49, 11, 2.0, 2.1],
        [63, 18, 2.6, 0.4],
        [77, 10, 1.9, 1.7],
        [88, 24, 2.2, 1.1],
        [93, 13, 1.6, 2.5],
        [16, 36, 1.6, 1.9],
        [82, 34, 1.8, 0.9],
      ].map(([left, top, size, delay], idx) => (
        <motion.span
          key={idx}
          className="absolute rounded-full bg-cream"
          style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }}
          animate={reduce ? undefined : { opacity: [0.25, 0.95, 0.25], scale: [0.8, 1.25, 0.8] }}
          transition={{ duration: 2.8 + (idx % 3) * 0.9, delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}

      {/* Occasional polar shooting star */}
      {shootingStar && !reduce ? (
        <motion.span
          className="absolute left-[14%] top-[14%] h-[1.5px] w-24 rounded-full bg-gradient-to-r from-transparent via-gold to-cream shadow-[0_0_8px_#edbd62]"
          style={{ rotate: 16 }}
          initial={{ x: -80, y: -20, opacity: 0, scaleX: 0.4 }}
          animate={{ x: [0, 320], y: [0, 92], opacity: [0, 1, 0], scaleX: [0.4, 1.1, 0.2] }}
          transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 7.5, ease: "easeOut" }}
        />
      ) : null}
    </div>
  );
}

/**
 * Reusable compact Polar Express Steam Locomotive + glowing passenger coach.
 * Used in Hero snow-globe diorama & North Pole Waiting Station.
 */
function ExpressTrainSvg() {
  const reduce = useReducedMotion();
  const uid = useId();
  const beamId = `beam-${uid}`;
  const glowId = `win-${uid}`;

  return (
    <svg viewBox="0 0 360 110" className="h-full w-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={beamId} x1="0" y1="0.5" x2="1" y2="0.5">
          <stop offset="0%" stopColor="#fde6a4" stopOpacity="0.68" />
          <stop offset="55%" stopColor="#edbd62" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#edbd62" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={glowId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff4cf" />
          <stop offset="100%" stopColor="#edbd62" />
        </linearGradient>
      </defs>

      <g transform="translate(18, 22)">
        {/* Rising steam puffs from smokestack */}
        {!reduce
          ? [0, 0.75, 1.5].map((delay, i) => (
              <g key={i} className="steam-puff" style={{ animationDelay: `${delay}s` }}>
                <circle cx="242" cy="18" r={7 + i * 2} fill="#fdf6ea" fillOpacity="0.65" />
                <circle cx="235" cy="15" r={5 + i * 1.5} fill="#c9ddd5" fillOpacity="0.45" />
              </g>
            ))
          : null}

        {/* Sweeping golden headlamp cone */}
        <polygon points="262,40 358,12 358,68 262,50" fill={`url(#${beamId})`} />

        {/* Passenger coach */}
        <rect x="18" y="30" width="104" height="34" rx="4" fill="#173127" stroke="#edbd62" strokeWidth="1.4" />
        <rect x="15" y="26" width="110" height="5" rx="2.5" fill="#2d5a49" stroke="#edbd62" strokeWidth="1" />
        <rect x="18" y="56" width="104" height="3" fill="#b9604b" />
        {[28, 48, 68, 88, 104].map((x) => (
          <rect key={x} x={x} y="37" width="12" height="14" rx="2" fill={`url(#${glowId})`} />
        ))}

        {/* Coupling */}
        <rect x="122" y="54" width="10" height="4" fill="#d89136" />

        {/* Coal tender */}
        <path d="M132 36 L176 36 L176 64 L132 64 Z" fill="#132921" stroke="#edbd62" strokeWidth="1.3" />
        <path d="M135 36 Q154 26 173 36 Z" fill="#0c1a15" />
        <rect x="132" y="56" width="44" height="2.8" fill="#b9604b" />

        {/* Coupling */}
        <rect x="176" y="54" width="8" height="4" fill="#d89136" />

        {/* Steam Locomotive */}
        <rect x="184" y="24" width="32" height="40" rx="3" fill="#173127" stroke="#edbd62" strokeWidth="1.4" />
        <rect x="180" y="21" width="39" height="4.5" rx="2" fill="#b9604b" />
        <rect x="192" y="30" width="15" height="13" rx="2" fill={`url(#${glowId})`} />
        <rect x="216" y="33" width="46" height="26" rx="4" fill="#10241d" stroke="#edbd62" strokeWidth="1.3" />
        <line x1="229" y1="33" x2="229" y2="59" stroke="#edbd62" strokeWidth="1.4" />
        <line x1="244" y1="33" x2="244" y2="59" stroke="#edbd62" strokeWidth="1.4" />
        <path d="M224 33 C224 25 236 25 236 33 Z" fill="#edbd62" />
        <path d="M242 33 L239 16 L251 16 L248 33 Z" fill="#173127" stroke="#edbd62" strokeWidth="1.2" />
        <circle cx="263" cy="44" r="4.5" fill="#fff6d6" />
        <polygon points="262,53 276,65 262,65" fill="#b9604b" stroke="#edbd62" strokeWidth="1" />

        {/* Spinning wheels */}
        {[36, 52, 96, 110, 144, 164, 198, 224, 246].map((cx, idx) => {
          const big = idx >= 6;
          const r = big ? 8 : 5.5;
          return (
            <g key={cx} className={reduce ? undefined : "wheel-spin"}>
              <circle cx={cx} cy={66} r={r} fill="#173127" stroke="#edbd62" strokeWidth="1.8" />
              <line x1={cx - r + 2} y1={66} x2={cx + r - 2} y2={66} stroke="#edbd62" strokeWidth="1.1" />
              <line x1={cx} y1={66 - r + 2} x2={cx} y2={66 + r - 2} stroke="#edbd62" strokeWidth="1.1" />
            </g>
          );
        })}
        <line x1="196" y1="67" x2="248" y2="67" stroke="#f5d380" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * Gleaming perforated brass-and-gold Polar Express Ticket pill!
 */
export function GoldenTicketPill({
  label = "North Pole Express · Secret Santa & Wishlists",
  dark = false,
}: {
  label?: string;
  dark?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, delay: 0.08 }}
      className="font-engraved relative inline-flex max-w-full items-center gap-2 overflow-hidden rounded-lg border border-gold-2/75 bg-gradient-to-r from-[#fae4a7] via-[#f1c76b] to-[#fae4a7] px-3.5 py-1.5 text-[10px] font-bold uppercase text-pine-3 shadow-[0_6px_22px_-6px_rgba(237,189,98,0.55)] sm:text-[10.5px]"
    >
      <span
        className={`absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full ${dark ? "bg-[#0a1a1d]" : "bg-paper"}`}
        aria-hidden
      />
      <span
        className={`absolute -right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full ${dark ? "bg-[#0a1a1d]" : "bg-paper"}`}
        aria-hidden
      />
      {!reduce ? (
        <span className="foil-sweep pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/75 to-transparent" />
      ) : null}
      <svg viewBox="0 0 14 14" className="relative h-3.5 w-3.5 shrink-0 text-pine" aria-hidden>
        <path d="M7 1l1.7 3.8 4.1.5-3.1 2.8.9 4.1L7 10.1 3.4 12.2l.9-4.1L1.2 5.3l4.1-.5z" fill="currentColor" />
      </svg>
      <span className="relative truncate">{label}</span>
    </motion.div>
  );
}

/**
 * Interactive 3D Metallic Golden Polar Express Ticket.
 * Supports personalized guest/group invites on /join/[token] as well as the Hero pass!
 */
export function GoldenExpressTicket({
  className = "",
  guestName,
  groupName,
  year,
}: {
  className?: string;
  guestName?: string;
  groupName?: string;
  year?: number | null;
}) {
  const reduce = useReducedMotion();
  const title = guestName || "Polar Express";
  const subtitle = groupName
    ? `ADMIT ONE · ${groupName.toUpperCase()}`
    : "ADMIT ONE FAMILY · FREE FOREVER";
  const headerRight = year ? `Christmas ${year}` : "North Pole";

  return (
    <CameraStage className={`w-full max-w-[360px] ${className}`} perspective={950} drift={1.25} pointer={1.2}>
      <motion.div
        initial={{ opacity: 0, y: 24, rotate: -4 }}
        animate={{ opacity: 1, y: 0, rotate: -2 }}
        transition={{ duration: 0.85, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative"
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Warm golden lantern aura behind ticket */}
        <div
          className="pointer-events-none absolute -inset-6 rounded-3xl opacity-55 blur-2xl"
          style={{ background: "radial-gradient(circle, rgba(242,202,115,0.5) 0%, transparent 70%)" }}
          aria-hidden
        />

        {/* Metallic brass & gold ticket body */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-[#b47c28] bg-gradient-to-br from-[#fcebb7] via-[#edbd62] to-[#cf8c31] p-1.5 text-pine-3 shadow-[0_28px_60px_-16px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.75)]">
          {/* Ticket side punch notches */}
          <span className="absolute -left-2.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 rounded-full bg-[#0c2020] ring-2 ring-[#b47c28]" aria-hidden />
          <span className="absolute -right-2.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 rounded-full bg-[#0c2020] ring-2 ring-[#b47c28]" aria-hidden />

          {/* Sweeping gold foil shimmer */}
          {!reduce ? (
            <span className="foil-sweep pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-transparent via-white/65 to-transparent" />
          ) : null}

          {/* Inner engraved border */}
          <div className="relative rounded-xl border border-[#7c5015]/45 px-5 py-4">
            <div className="font-engraved flex items-center justify-between border-b border-[#7c5015]/30 pb-2 text-[9px] font-bold uppercase text-pine-3/85">
              <span>Round Trip · No. 1225</span>
              <span>{headerRight}</span>
            </div>

            <div className="my-3.5 text-center">
              <div className="font-engraved text-[9px] font-bold uppercase text-[#7c4d12]">
                {guestName ? "Personal Golden Invite" : "Official North Pole Pass"}
              </div>
              <div className="mt-1 truncate font-script text-[36px] leading-[1.08] text-pine-3">{title}</div>
              <div className="font-engraved mt-1.5 truncate text-[10px] font-bold text-pine-3/85">{subtitle}</div>
            </div>

            {/* Punched brass star holes (BELIEVE motif!) */}
            <div className="flex items-center justify-between border-t border-dashed border-[#7c5015]/40 pt-2.5">
              <div className="flex items-center gap-1.5" aria-hidden>
                {["B", "E", "L", "I", "E", "V", "E"].map((ch, idx) => (
                  <motion.span
                    key={idx}
                    animate={reduce ? undefined : { scale: [1, 1.14, 1] }}
                    transition={{ duration: 2.8, delay: idx * 0.25, repeat: Infinity, ease: "easeInOut" }}
                    className="font-engraved flex h-5 w-5 items-center justify-center rounded-full bg-[#132922] text-[8.5px] font-bold tracking-normal text-[#fae4a7] shadow-inner"
                  >
                    {ch}
                  </motion.span>
                ))}
              </div>
              <span className="font-engraved text-[9px] font-bold uppercase text-pine-3/85">Dec 25</span>
            </div>
          </div>
        </div>
      </motion.div>
    </CameraStage>
  );
}

/**
 * Compact Polar Express train silhouette for Hero diorama and Waiting room.
 */
export function MiniExpressTrain({ className = "" }: { className?: string }) {
  return (
    <div className={className} aria-hidden>
      <ExpressTrainSvg />
    </div>
  );
}

/**
 * North Pole Express Waiting Station diorama (shown before names are drawn on MatchTab).
 * Continuously moving camera over an aurora-lit snowy station, miniature passing express train,
 * warm glowing lamp post, and floating wax-sealed dispatch envelope.
 */
export function NorthPoleWaitingScene({ joined, total }: { joined: number; total: number }) {
  const reduce = useReducedMotion();
  const dots = Math.min(Math.max(total, 3), 10);
  return (
    <CameraStage className="mx-auto h-40 w-56" perspective={820} drift={1.2} pointer={0.85}>
      <div className="relative flex h-full w-full items-center justify-center" style={{ transformStyle: "preserve-3d" }} aria-hidden>
        {/* Back plane: North Pole star compass + passenger readiness dots */}
        <DepthLayer z={-36} className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <motion.svg
            viewBox="0 0 210 140"
            className="h-full w-full overflow-visible"
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          >
            <ellipse cx="105" cy="70" rx="88" ry="52" fill="none" stroke="#edbd62" strokeOpacity="0.34" strokeWidth="1.5" strokeDasharray="4 6" />
            {Array.from({ length: dots }, (_, i) => {
              const a = (i / dots) * Math.PI * 2;
              const isJoined = i < joined;
              return (
                <circle
                  key={i}
                  cx={105 + Math.cos(a) * 88}
                  cy={70 + Math.sin(a) * 52}
                  r={isJoined ? 4.2 : 3}
                  fill={isJoined ? "#edbd62" : "#fdf6ea"}
                  fillOpacity={isJoined ? 0.95 : 0.25}
                />
              );
            })}
          </motion.svg>
        </DepthLayer>

        {/* Mid-back: miniature express silhouette gliding underneath */}
        <DepthLayer z={-8} className="pointer-events-none absolute inset-x-0 bottom-0 h-14 opacity-80">
          <ExpressTrainSvg />
        </DepthLayer>

        {/* Mid plane: Official North Pole Post wax-sealed envelope */}
        <DepthLayer z={22} className="relative -mt-4">
          <motion.div
            className="relative overflow-hidden rounded-[10px] shadow-[0_18px_36px_-10px_rgba(0,0,0,0.65)] ring-1 ring-gold/30"
            animate={reduce ? undefined : { y: [0, -7, 0], rotate: [-1.8, 1.8, -1.8] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <svg viewBox="0 0 160 104" className="block h-[88px] w-[136px]">
              <rect x="2" y="2" width="156" height="100" rx="8" fill="#f8e9ce" />
              <path d="M2 10 L80 60 L158 10" stroke="#d9be8c" strokeWidth="2" fill="none" />
              <path d="M6 4 L80 54 L154 4" fill="#f1dcb5" />
              <path d="M2 102 L68 56 Q80 48 92 56 L158 102 Z" fill="#f2deb9" />
              <circle cx="132" cy="24" r="10" fill="none" stroke="#b9604b" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2 2" />
            </svg>
            {!reduce ? (
              <span className="foil-sweep pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
            ) : null}
          </motion.div>
        </DepthLayer>

        {/* Front plane: floating golden wax seal */}
        <DepthLayer z={48} className="pointer-events-none absolute -mt-4 flex items-center justify-center">
          <motion.div
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#a24d3a] bg-coral font-serif text-[13px] font-bold text-paper shadow-md"
            animate={reduce ? undefined : { scale: [1, 1.12, 1] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          >
            M
          </motion.div>
        </DepthLayer>
      </div>
    </CameraStage>
  );
}
